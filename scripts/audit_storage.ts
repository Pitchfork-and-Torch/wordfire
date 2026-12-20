/**
 * Saved data must never be able to break the app. Run:
 *   npx --yes tsx scripts/audit_storage.ts
 */
import {
  cleanRules,
  cleanSettings,
  createSafeStorage,
  sanitizePersisted,
} from "../src/lib/game/persisted.ts";
import { DEFAULT_RULES, DEFAULT_SETTINGS } from "../src/lib/game/types.ts";

let failed = 0;

function check(name: string, ok: boolean, detail = ""): void {
  if (ok) {
    console.log("ok ", name);
    return;
  }
  failed += 1;
  console.log("FAIL", name, detail);
}

/** Deep equality that ignores key order. */
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  return keysA.every((key) =>
    same((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]),
  );
}

const word = (id: string, text: string, playerId = "a") => ({
  id,
  text,
  playerId,
  playerName: playerId === "a" ? "Ada" : "Grace",
  colorIndex: playerId === "a" ? 0 : 1,
  endsSentence: false,
  createdAt: 1000,
});

const ada = { id: "a", name: "Ada", colorIndex: 0, kind: "human" };
const grace = { id: "b", name: "Grace", colorIndex: 1, kind: "human" };

// Junk in, defaults out.
for (const junk of [undefined, null, 7, "text", [], [1, 2], true, {}, { state: 1 }]) {
  const clean = sanitizePersisted(junk);
  check(
    `junk ${JSON.stringify(junk) ?? "undefined"} gives an empty idle state`,
    clean.phase === "idle" &&
      clean.players.length === 0 &&
      clean.words.length === 0 &&
      clean.archive.length === 0 &&
      clean.lastFinished === null &&
      clean.seedId === "none" &&
      clean.turnIndex === 0 &&
      same(clean.rules, DEFAULT_RULES) &&
      same(clean.settings, DEFAULT_SETTINGS),
  );
}

// A healthy save comes back unchanged.
const healthy = {
  archive: [
    {
      id: "story-1",
      title: "A tale",
      words: [word("w1", "Once"), word("w2", "upon.", "b")],
      players: [ada, grace],
      createdAt: 1000,
      finishedAt: 5000,
      wordCount: 2,
      rules: { mode: "word", maxTokens: 3 },
      favorite: true,
      theme: "forest",
      seedId: "fantasy",
      seedLabel: "Fantasy",
      stats: { wordCount: 2, uniqueContributors: 2, durationMs: 4000, sentenceCount: 1 },
    },
  ],
  players: [
    ada,
    grace,
    { id: "ai-1", name: "Ember", colorIndex: 2, kind: "ai", aiPersona: "poet" },
  ],
  rules: {
    mode: "phrase",
    maxTokens: 4,
    maxLength: 48,
    allowPunctuation: false,
    kidsMode: true,
    bannedWords: ["moist"],
    turnTimerSeconds: 30,
    noRepeatedWords: true,
  },
  settings: {
    seenOnboarding: true,
    accessibility: { largeText: true, highContrast: true, reducedMotion: true },
    immersion: { theme: "space", soundEnabled: true, soundVolume: 0.6, dismissedInstallHint: true },
  },
  phase: "playing",
  words: [word("w1", "Once"), word("w2", "more", "b")],
  turnIndex: 2,
  pendingTitle: "Draft",
  lastFinished: null,
  seedId: "horror",
};
check("healthy save is kept as is", same(sanitizePersisted(healthy), healthy));

// Wrong types everywhere.
const mangled = sanitizePersisted({
  archive: { a: 1 },
  players: "x",
  words: 7,
  rules: null,
  settings: { immersion: { theme: "lava", soundVolume: "loud" }, accessibility: 3 },
  phase: "flying",
  turnIndex: "NaN",
  pendingTitle: 12,
  lastFinished: "yesterday",
  seedId: { id: 1 },
});
check("wrong types: archive empty", mangled.archive.length === 0);
check("wrong types: players empty", mangled.players.length === 0);
check("wrong types: phase idle", mangled.phase === "idle");
check("wrong types: theme falls back", mangled.settings.immersion.theme === "night");
check("wrong types: volume falls back", mangled.settings.immersion.soundVolume === 0.35);
check("wrong types: rules default", same(mangled.rules, DEFAULT_RULES));
check("wrong types: title empty", mangled.pendingTitle === "");
check("wrong types: seed none", mangled.seedId === "none");

// A session that cannot be played drops back to setup.
const alone = sanitizePersisted({ phase: "playing", players: [ada], words: [word("w1", "Hi")] });
check("one player cannot be mid-game", alone.phase === "idle" && alone.words.length === 0);
check("one player keeps their seat for setup", alone.players.length === 1);

const onlyAi = sanitizePersisted({
  phase: "playing",
  players: [
    { id: "ai-1", name: "Ember", kind: "ai" },
    { id: "ai-2", name: "Puck", kind: "ai", aiPersona: "trickster" },
  ],
  words: [word("w1", "Hi")],
});
check("a circle with no human cannot be mid-game", onlyAi.phase === "idle");
check("unknown AI voice falls back to Ember", onlyAi.players[0]?.aiPersona === "ember");
check("known AI voice is kept", onlyAi.players[1]?.aiPersona === "trickster");

const finishedEmpty = sanitizePersisted({ phase: "finished", players: [ada, grace], words: [] });
check("finished with no story is idle", finishedEmpty.phase === "idle");

// Turn pointer always lands on a seat.
const wrapped = sanitizePersisted({ ...healthy, turnIndex: 8 });
check("turn pointer wraps onto a seat", wrapped.turnIndex === 2, String(wrapped.turnIndex));
const negative = sanitizePersisted({ ...healthy, turnIndex: -4 });
check("negative turn pointer resets", negative.turnIndex === 0);
const fractional = sanitizePersisted({ ...healthy, turnIndex: 1.4 });
check("fractional turn pointer rounds", fractional.turnIndex === 1);

// Bad entries are dropped one by one, good neighbours survive.
const mixed = sanitizePersisted({
  ...healthy,
  players: [
    ada,
    null,
    { id: "a", name: "Copy" },
    { name: "No id" },
    { id: "c", name: "   " },
    grace,
  ],
  words: [null, word("w1", "Once"), { text: 5 }, word("w1", "twice", "b"), { text: "bare" }],
});
check(
  "bad players dropped, duplicates removed",
  mixed.players.map((p) => p.id).join() === "a,b",
  mixed.players.map((p) => p.id).join(),
);
check("bad words dropped", mixed.words.map((w) => w.text).join(" ") === "Once twice bare");
check("word ids stay unique", new Set(mixed.words.map((w) => w.id)).size === mixed.words.length);
check(
  "bare word gets safe fields",
  mixed.words[2]?.playerName === "Someone" && mixed.words[2]?.endsSentence === false,
);

const crowded = sanitizePersisted({
  players: Array.from({ length: 40 }, (_, i) => ({ id: `p${i}`, name: `P${i}` })),
});
check("seats are capped at twelve", crowded.players.length === 12);
check(
  "missing colors are assigned in order",
  crowded.players.every((p, i) => p.colorIndex === i % 8),
);

const longName = sanitizePersisted({ players: [{ id: "a", name: "x".repeat(200) }] });
check("names are cut to 24 characters", longName.players[0]?.name.length === 24);

// Archive.
const archive = sanitizePersisted({
  archive: [
    healthy.archive[0],
    healthy.archive[0],
    { id: "empty", title: "No words", words: [] },
    { title: "No id", words: [word("w1", "Hi")] },
    { id: "bare", words: [word("w1", "Hi")], finishedAt: "never", favorite: "yes" },
    "story",
  ],
});
check("archive drops duplicates and unusable stories", archive.archive.length === 2);
const bare = archive.archive[1];
check("bare story gets a title", bare?.title === "Untitled campfire");
check("bare story gets a finish time", bare?.finishedAt === 1000);
check("bare story gets stats", bare?.stats?.wordCount === 1 && bare?.wordCount === 1);
check("bare story is not a favorite", bare?.favorite === false);

const stale = sanitizePersisted({
  archive: [{ id: "s", words: [word("w1", "Hi"), word("w2", "there")], wordCount: 99 }],
});
check("word count is recounted", stale.archive[0]?.wordCount === 2);

const big = sanitizePersisted({
  archive: Array.from({ length: 150 }, (_, i) => ({ id: `s${i}`, words: [word("w1", "Hi")] })),
});
check("archive is capped at 100", big.archive.length === 100);

// Rules and settings.
const rules = cleanRules({
  mode: "essay",
  maxTokens: 50,
  maxLength: -1,
  turnTimerSeconds: 17,
  bannedWords: ["  Moist ", 4, "", "x".repeat(99)],
  kidsMode: "yes",
});
check("unknown mode is one word", rules.mode === "word");
check("max words clamps to 5", rules.maxTokens === 5);
check("max length clamps to 8", rules.maxLength === 8);
check("odd timer turns off", rules.turnTimerSeconds === 0);
check(
  "banned words are cleaned",
  rules.bannedWords.length === 2 &&
    rules.bannedWords[0] === "moist" &&
    rules.bannedWords[1]?.length === 32,
);
check("non-boolean switch falls back", rules.kidsMode === false);

const settings = cleanSettings({
  immersion: { theme: "cabin", soundVolume: 9, soundEnabled: 1 },
  accessibility: { largeText: true, highContrast: "no" },
});
check("known theme is kept", settings.immersion.theme === "cabin");
check("volume clamps to 1", settings.immersion.soundVolume === 1);
check("non-boolean sound switch is off", settings.immersion.soundEnabled === false);
check("valid switch is kept", settings.accessibility.largeText === true);
check("invalid switch is off", settings.accessibility.highContrast === false);

// Storage wrapper.
const broken = createSafeStorage(() => {
  throw new Error("blocked");
});
check("blocked storage reads as empty", broken.getItem("k") === null);
let threw = false;
try {
  broken.setItem("k", "v");
  broken.removeItem("k");
} catch {
  threw = true;
}
check("blocked storage never throws on write", !threw);

const memory = new Map<string, string>();
const full = createSafeStorage(() => ({
  getItem: (k) => memory.get(k) ?? null,
  setItem: () => {
    throw new Error("QuotaExceededError");
  },
  removeItem: (k) => void memory.delete(k),
}));
threw = false;
try {
  full.setItem("k", "v");
} catch {
  threw = true;
}
check("full storage never throws on write", !threw);

memory.set("bad", "{not json");
memory.set("good", '{"state":{},"version":0}');
check("unreadable text reads as empty", full.getItem("bad") === null);
check("readable text is returned", full.getItem("good") === '{"state":{},"version":0}');
check("missing key reads as empty", full.getItem("none") === null);

if (failed) {
  console.log(`FAIL ${failed}`);
  process.exit(1);
}
console.log("AUDIT_STORAGE ok");
