import type { AiPersonaId } from "../ai/personas";
import { computeStoryStats, MAX_PLAYERS, MIN_PLAYERS } from "./engine";
import { STORY_SEEDS } from "./seeds";
import {
  DEFAULT_RULES,
  DEFAULT_SETTINGS,
  type AppSettings,
  type AtmosphereTheme,
  type FinishedStory,
  type GameRules,
  type Player,
  type SessionPhase,
  type StoryStats,
  type StoryWord,
} from "./types";

/**
 * Everything the browser keeps between visits. Saved data can be edited,
 * truncated, or written by an older build, so nothing read back is trusted:
 * each field is checked and anything unusable falls back to a safe default.
 */
export interface PersistedState {
  archive: FinishedStory[];
  players: Player[];
  rules: GameRules;
  settings: AppSettings;
  phase: SessionPhase;
  words: StoryWord[];
  turnIndex: number;
  pendingTitle: string;
  lastFinished: FinishedStory | null;
  seedId: string;
}

export const STORAGE_KEY = "wordfire-v2";
export const MAX_ARCHIVE = 100;

const THEMES: AtmosphereTheme[] = ["night", "forest", "cabin", "space", "minimal"];
const PERSONAS: AiPersonaId[] = ["ember", "trickster", "poet", "noir", "sage", "spark"];
const TIMER_CHOICES = [0, 15, 30, 45, 60];
const MAX_STORY_WORDS = 5000;
const MAX_STORY_PLAYERS = 24;

type Dict = Record<string, unknown>;

function isDict(value: unknown): value is Dict {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, max: number, fallback = ""): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim().slice(0, max);
  return trimmed || fallback;
}

function flag(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function wholeNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function timestamp(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback;
}

export function isTheme(value: unknown): value is AtmosphereTheme {
  return typeof value === "string" && (THEMES as string[]).includes(value);
}

function cleanPlayers(value: unknown, limit: number): Player[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const players: Player[] = [];
  for (const entry of value) {
    if (players.length >= limit) break;
    if (!isDict(entry)) continue;
    const id = text(entry.id, 64);
    const name = text(entry.name, 24);
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    const kind = entry.kind === "ai" ? "ai" : "human";
    const player: Player = {
      id,
      name,
      colorIndex: wholeNumber(entry.colorIndex, 0, 7, players.length % 8),
      kind,
    };
    if (kind === "ai") {
      player.aiPersona = (PERSONAS as unknown[]).includes(entry.aiPersona)
        ? (entry.aiPersona as AiPersonaId)
        : "ember";
    }
    players.push(player);
  }
  return players;
}

function cleanWords(value: unknown): StoryWord[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const words: StoryWord[] = [];
  for (const entry of value) {
    if (words.length >= MAX_STORY_WORDS) break;
    if (!isDict(entry)) continue;
    const body = text(entry.text, 120);
    if (!body) continue;
    let id = text(entry.id, 64, `w-${words.length}`);
    while (seen.has(id)) id = `${id}-${words.length}`;
    seen.add(id);
    words.push({
      id,
      text: body,
      playerId: text(entry.playerId, 64, "unknown"),
      playerName: text(entry.playerName, 24, "Someone"),
      colorIndex: wholeNumber(entry.colorIndex, 0, 7, 0),
      endsSentence: flag(entry.endsSentence, false),
      createdAt: timestamp(entry.createdAt, 0),
    });
  }
  return words;
}

export function cleanRules(value: unknown): GameRules {
  const raw = isDict(value) ? value : {};
  const timer = wholeNumber(raw.turnTimerSeconds, 0, 600, DEFAULT_RULES.turnTimerSeconds);
  const banned = Array.isArray(raw.bannedWords)
    ? raw.bannedWords
        .filter((w): w is string => typeof w === "string")
        .map((w) => w.trim().toLowerCase().slice(0, 32))
        .filter(Boolean)
        .slice(0, 64)
    : [];
  return {
    mode: raw.mode === "phrase" ? "phrase" : "word",
    maxTokens: wholeNumber(raw.maxTokens, 2, 5, DEFAULT_RULES.maxTokens),
    maxLength: wholeNumber(raw.maxLength, 8, 80, DEFAULT_RULES.maxLength),
    allowPunctuation: flag(raw.allowPunctuation, DEFAULT_RULES.allowPunctuation),
    kidsMode: flag(raw.kidsMode, DEFAULT_RULES.kidsMode),
    bannedWords: banned,
    turnTimerSeconds: TIMER_CHOICES.includes(timer) ? timer : DEFAULT_RULES.turnTimerSeconds,
    noRepeatedWords: flag(raw.noRepeatedWords, DEFAULT_RULES.noRepeatedWords),
  };
}

export function cleanSettings(value: unknown): AppSettings {
  const raw = isDict(value) ? value : {};
  const a11y = isDict(raw.accessibility) ? raw.accessibility : {};
  const immersion = isDict(raw.immersion) ? raw.immersion : {};
  const defaults = DEFAULT_SETTINGS;
  const volume =
    typeof immersion.soundVolume === "number" && Number.isFinite(immersion.soundVolume)
      ? Math.min(1, Math.max(0, immersion.soundVolume))
      : defaults.immersion.soundVolume;
  return {
    seenOnboarding: flag(raw.seenOnboarding, defaults.seenOnboarding),
    accessibility: {
      largeText: flag(a11y.largeText, defaults.accessibility.largeText),
      highContrast: flag(a11y.highContrast, defaults.accessibility.highContrast),
      reducedMotion: flag(a11y.reducedMotion, defaults.accessibility.reducedMotion),
    },
    immersion: {
      theme: isTheme(immersion.theme) ? immersion.theme : defaults.immersion.theme,
      soundEnabled: flag(immersion.soundEnabled, defaults.immersion.soundEnabled),
      soundVolume: volume,
      dismissedInstallHint: flag(
        immersion.dismissedInstallHint,
        defaults.immersion.dismissedInstallHint,
      ),
    },
  };
}

function cleanStats(value: unknown, words: StoryWord[], finishedAt: number): StoryStats {
  const computed = computeStoryStats(words, finishedAt);
  if (!isDict(value)) return computed;
  return {
    wordCount: words.length,
    uniqueContributors: wholeNumber(value.uniqueContributors, 0, 999, computed.uniqueContributors),
    durationMs: timestamp(value.durationMs, computed.durationMs),
    sentenceCount: wholeNumber(value.sentenceCount, 0, words.length, computed.sentenceCount),
  };
}

function cleanStory(value: unknown): FinishedStory | null {
  if (!isDict(value)) return null;
  const id = text(value.id, 96);
  const words = cleanWords(value.words);
  if (!id || words.length === 0) return null;
  const firstAt = words[0]?.createdAt ?? 0;
  const lastAt = words[words.length - 1]?.createdAt ?? firstAt;
  const finishedAt = timestamp(value.finishedAt, lastAt);
  const story: FinishedStory = {
    id,
    title: text(value.title, 80, "Untitled campfire"),
    words,
    players: cleanPlayers(value.players, MAX_STORY_PLAYERS),
    createdAt: timestamp(value.createdAt, firstAt),
    finishedAt,
    wordCount: words.length,
    favorite: flag(value.favorite, false),
    stats: cleanStats(value.stats, words, finishedAt),
  };
  if (isDict(value.rules)) {
    const rules = cleanRules(value.rules);
    story.rules = { mode: rules.mode, maxTokens: rules.maxTokens };
  }
  if (isTheme(value.theme)) story.theme = value.theme;
  const seedId = text(value.seedId, 32);
  const seedLabel = text(value.seedLabel, 48);
  if (seedId) story.seedId = seedId;
  if (seedLabel) story.seedLabel = seedLabel;
  return story;
}

function cleanArchive(value: unknown): FinishedStory[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const stories: FinishedStory[] = [];
  for (const entry of value) {
    if (stories.length >= MAX_ARCHIVE) break;
    const story = cleanStory(entry);
    if (!story || seen.has(story.id)) continue;
    seen.add(story.id);
    stories.push(story);
  }
  return stories;
}

function canPlay(players: Player[]): boolean {
  return players.length >= MIN_PLAYERS && players.some((p) => p.kind !== "ai");
}

/** Turn whatever was saved into a complete, playable state. Never throws. */
export function sanitizePersisted(saved: unknown): PersistedState {
  const raw = isDict(saved) ? saved : {};
  const players = cleanPlayers(raw.players, MAX_PLAYERS);
  const lastFinished = cleanStory(raw.lastFinished);
  let words = cleanWords(raw.words);
  let phase: SessionPhase =
    raw.phase === "playing" || raw.phase === "finished" ? raw.phase : "idle";

  if (phase === "playing" && !canPlay(players)) phase = "idle";
  if (phase === "finished" && words.length === 0 && !lastFinished) phase = "idle";
  if (phase === "idle") words = [];

  const seat = wholeNumber(raw.turnIndex, 0, Number.MAX_SAFE_INTEGER, 0);
  const seedId = text(raw.seedId, 32, "none");

  return {
    archive: cleanArchive(raw.archive),
    players,
    rules: cleanRules(raw.rules),
    settings: cleanSettings(raw.settings),
    phase,
    words,
    turnIndex: phase === "playing" && players.length > 0 ? seat % players.length : 0,
    pendingTitle: typeof raw.pendingTitle === "string" ? raw.pendingTitle.slice(0, 80) : "",
    lastFinished,
    seedId: STORY_SEEDS.some((s) => s.id === seedId) ? seedId : "none",
  };
}

type TextStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/**
 * Storage that never throws. Reads that fail or are not valid JSON count as
 * "nothing saved". Writes that fail (storage full, blocked, private mode) are
 * dropped so the circle keeps playing in memory.
 */
export function createSafeStorage(getStore: () => TextStore): TextStore {
  return {
    getItem(name) {
      try {
        const value = getStore().getItem(name);
        if (value === null) return null;
        JSON.parse(value);
        return value;
      } catch {
        return null;
      }
    },
    setItem(name, value) {
      try {
        getStore().setItem(name, value);
      } catch {
        /* keep playing in memory */
      }
    },
    removeItem(name) {
      try {
        getStore().removeItem(name);
      } catch {
        /* nothing to remove */
      }
    },
  };
}
