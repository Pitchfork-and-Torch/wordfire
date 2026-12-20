#!/usr/bin/env node
/**
 * Headless walk of every screen at several viewport sizes.
 *
 *   node scripts/browser-check.mjs [baseUrl] [screenshotDir]
 *
 * For each viewport it loads the public pages, plays a short local story
 * through to the archive, opens an unknown address, and reloads with damaged
 * saved data. It then opens a remote room in two browsers, plays a turn each,
 * and reloads one of them mid-story. It fails on any console error, uncaught
 * exception, failed request, sideways scrolling, or a missing page heading.
 *
 * When the address serves the production build (it sends the site's security
 * headers), two more checks run: the headers are present on pages, errors and
 * static files, and a full local story can be played with the network off.
 *
 * The visit counter script is answered locally so test runs never add to the
 * public count.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const base = (process.argv[2] || "http://127.0.0.1:8080").replace(/\/$/, "");
const outDir = process.argv[3] || "screenshots/check";
const timeout = Number(process.env.BROWSER_CHECK_TIMEOUT_MS || 30000);

const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile-390", width: 390, height: 844, mobile: true },
  { name: "mobile-320", width: 320, height: 568, mobile: true },
  { name: "landscape", width: 844, height: 390, mobile: true },
];

const PAGES = [
  { path: "/", name: "home", heading: "Wordfire" },
  { path: "/how", name: "how", heading: "How it works" },
  { path: "/circle", name: "circle", heading: "The circle" },
  { path: "/remote", name: "remote", heading: "Remote circle" },
  { path: "/settings", name: "settings", heading: "Settings" },
  { path: "/archive", name: "archive", heading: "Archive" },
];

const DAMAGED_STATES = [
  { name: "not-json", value: "{not json" },
  { name: "wrong-shape", value: JSON.stringify({ state: "nope", version: 0 }) },
  {
    name: "wrong-types",
    value: JSON.stringify({
      state: {
        players: "x",
        words: 7,
        archive: { a: 1 },
        rules: null,
        settings: { immersion: { theme: "lava", soundVolume: "loud" }, accessibility: 3 },
        phase: "flying",
        turnIndex: "NaN",
      },
      version: 0,
    }),
  },
  {
    name: "half-session",
    value: JSON.stringify({
      state: { phase: "playing", players: [{ id: "a", name: "Solo" }], words: [null, { text: 5 }] },
      version: 0,
    }),
  },
];

mkdirSync(outDir, { recursive: true });

const problems = [];
let checks = 0;

function fail(where, message) {
  problems.push(`${where}: ${message}`);
}

function watch(page, where) {
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    // The browser logs the 404 this script asks for on purpose.
    if (msg.location().url.includes("/no-such-page")) return;
    fail(where(), `console error: ${msg.text()}`);
  });
  page.on("pageerror", (err) => fail(where(), `uncaught: ${err?.message || err}`));
  page.on("requestfailed", (req) => {
    const reason = req.failure()?.errorText || "";
    if (reason.includes("ERR_ABORTED")) return;
    fail(where(), `request failed: ${req.url()} ${reason}`);
  });
  page.on("response", (res) => {
    const url = res.url();
    if (res.status() >= 400 && !url.includes("/no-such-page")) {
      fail(where(), `HTTP ${res.status()} ${url}`);
    }
  });
}

async function settle(page) {
  await page.waitForLoadState("domcontentloaded");
  await page.waitForFunction(() => document.fonts.status === "loaded", null, { timeout });
  await page.waitForTimeout(350);
}

async function expectNoSidewaysScroll(page, where) {
  checks += 1;
  const { scroll, client } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  if (scroll > client + 1) fail(where, `content is ${scroll}px wide in a ${client}px window`);
}

async function expectHeading(page, where, text) {
  checks += 1;
  // Some screens show a short "loading" state while saved data is read.
  const found = await page
    .getByRole("heading", { level: 1, name: text, exact: false })
    .first()
    .waitFor({ state: "visible", timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  if (!found) fail(where, `no visible h1 containing "${text}"`);
}

async function shot(page, viewport, name) {
  await page.screenshot({ path: join(outDir, `${viewport.name}-${name}.png`) });
}

async function newContext(browser, viewport, { serviceWorkers = "block" } = {}) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: viewport.mobile ? 2 : 1,
    isMobile: Boolean(viewport.mobile),
    hasTouch: Boolean(viewport.mobile),
    serviceWorkers,
  });
  await context.route(/hits\.jonbailey\.xyz/, (route) =>
    route.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
  );
  context.setDefaultTimeout(timeout);
  return context;
}

async function checkPages(browser, viewport) {
  const context = await newContext(browser, viewport);
  const page = await context.newPage();
  let where = viewport.name;
  watch(page, () => where);

  for (const target of PAGES) {
    where = `${viewport.name} ${target.path}`;
    await page.goto(base + target.path);
    await settle(page);
    await expectHeading(page, where, target.heading);
    await expectNoSidewaysScroll(page, where);
    await shot(page, viewport, target.name);
  }

  where = `${viewport.name} unknown address`;
  const missing = await page.goto(`${base}/no-such-page`);
  await settle(page);
  checks += 1;
  if (missing?.status() !== 404) fail(where, `expected HTTP 404, got ${missing?.status()}`);
  await expectHeading(page, where, "trail");
  await expectNoSidewaysScroll(page, where);
  await shot(page, viewport, "not-found");

  where = `${viewport.name} unknown story`;
  await page.goto(`${base}/archive/missing-story`);
  await settle(page);
  await expectHeading(page, where, "not on this device");
  await shot(page, viewport, "story-missing");

  where = `${viewport.name} bad room code`;
  await page.goto(`${base}/room/${encodeURIComponent("bad code!")}`);
  await settle(page);
  await expectHeading(page, where, "room code");
  await shot(page, viewport, "room-invalid");

  await context.close();
}

async function checkLocalStory(browser, viewport) {
  const context = await newContext(browser, viewport);
  const page = await context.newPage();
  let where = `${viewport.name} local story`;
  watch(page, () => where);

  await page.goto(`${base}/circle`);
  await settle(page);

  for (const name of ["Ada", "Grace"]) {
    await page.getByLabel("Player name").fill(name);
    await page.getByRole("button", { name: "Add player" }).click();
  }
  await page.getByRole("button", { name: "Circle rules" }).click();
  await expectNoSidewaysScroll(page, `${where} (setup)`);
  await shot(page, viewport, "circle-filled");

  await page.getByRole("button", { name: "Light the fire" }).click();
  await page.waitForURL("**/play");
  await settle(page);
  where = `${viewport.name} /play`;
  await expectHeading(page, where, "Campfire");

  for (const word of ["Once", "upon", "a", "midnight", "ember"]) {
    const input = page.getByRole("textbox");
    await input.fill(word);
    await input.press("Enter");
    await page.waitForTimeout(120);
  }
  checks += 1;
  const story = await page.getByRole("region", { name: "Story" }).innerText();
  if (!story.includes("Once upon a midnight ember"))
    fail(where, "typed words are not in the story");
  await expectNoSidewaysScroll(page, where);
  await shot(page, viewport, "play");

  await page.reload();
  await settle(page);
  checks += 1;
  const restored = await page.getByRole("region", { name: "Story" }).innerText();
  if (!restored.includes("Once upon a midnight ember")) {
    fail(where, "story did not survive a reload");
  }

  await page.getByRole("button", { name: "Finish" }).click();
  await page.waitForURL("**/done");
  await settle(page);
  where = `${viewport.name} /done`;
  await expectHeading(page, where, "Story finished");
  await expectNoSidewaysScroll(page, where);
  await shot(page, viewport, "done");

  await page.getByRole("link", { name: "Open in archive" }).click();
  await page.waitForURL("**/archive/**");
  await settle(page);
  where = `${viewport.name} /archive/story`;
  await expectNoSidewaysScroll(page, where);
  await shot(page, viewport, "archive-story");

  await page.goto(`${base}/archive`);
  await settle(page);
  where = `${viewport.name} /archive (one story)`;
  checks += 1;
  if ((await page.getByRole("listitem").count()) < 1) fail(where, "saved story is not listed");
  await shot(page, viewport, "archive-list");

  await context.close();
}

async function checkKeyboard(browser, viewport) {
  const context = await newContext(browser, viewport);
  const page = await context.newPage();
  const where = `${viewport.name} keyboard`;
  watch(page, () => where);

  await page.goto(`${base}/`);
  await settle(page);
  await page.keyboard.press("Tab");
  checks += 1;
  const first = await page.evaluate(() => document.activeElement?.textContent?.trim());
  if (first !== "Skip to content") fail(where, `first Tab stop is "${first}", not the skip link`);
  await page.keyboard.press("Enter");
  checks += 1;
  const target = await page.evaluate(() => document.activeElement?.id);
  if (target !== "main") fail(where, "skip link did not move focus to the main region");

  await page.getByRole("link", { name: "How it works" }).click();
  await page.waitForURL("**/how");
  await settle(page);
  checks += 1;
  const afterNav = await page.evaluate(() => document.activeElement?.id);
  if (afterNav !== "main") fail(where, "focus did not move to the new page after navigation");

  await context.close();
}

async function checkDamagedStorage(browser, viewport) {
  for (const damaged of DAMAGED_STATES) {
    const context = await newContext(browser, viewport);
    await context.addInitScript((value) => {
      if (!sessionStorage.getItem("seeded")) {
        localStorage.setItem("wordfire-v2", value);
        sessionStorage.setItem("seeded", "1");
      }
    }, damaged.value);
    const page = await context.newPage();
    let where = `${viewport.name} damaged storage (${damaged.name})`;
    watch(page, () => where);

    await page.goto(`${base}/`);
    await settle(page);
    await expectHeading(page, `${where} /`, "Wordfire");

    await page.goto(`${base}/settings`);
    await settle(page);
    await expectHeading(page, `${where} /settings`, "Settings");

    where = `${viewport.name} damaged storage (${damaged.name}) /play`;
    await page.goto(`${base}/play`);
    await page.waitForURL("**/circle");
    await settle(page);
    await expectHeading(page, where, "The circle");

    await page.goto(`${base}/archive`);
    await settle(page);
    await expectHeading(page, `${where} /archive`, "Archive");
    await shot(page, viewport, `damaged-${damaged.name}`);

    await context.close();
  }
}

/** Polls until the story on a page contains the text, or the time runs out. */
async function storyShows(page, text, ms = 15000) {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    const story = await page
      .getByRole("region", { name: "Story" })
      .innerText()
      .catch(() => "");
    if (story.includes(text)) return true;
    await page.waitForTimeout(250);
  }
  return false;
}

async function checkRemoteRoom(browser) {
  const hostView = VIEWPORTS[1];
  const guestView = VIEWPORTS[3];
  const hostContext = await newContext(browser, hostView);
  const guestContext = await newContext(browser, guestView);
  const host = await hostContext.newPage();
  const guest = await guestContext.newPage();
  let where = "remote room";
  watch(host, () => `${where} (host)`);
  watch(guest, () => `${where} (guest)`);

  await host.goto(`${base}/remote`);
  await settle(host);
  await host.getByLabel("Your nickname").fill("Ada");
  await host.getByRole("button", { name: "Create room" }).click();
  await host.waitForURL("**/room/**");
  await settle(host);
  const roomUrl = host.url().split("?")[0];

  where = "remote room join";
  await guest.goto(roomUrl);
  await settle(guest);
  await guest.getByPlaceholder("Nickname").fill("Grace");
  await guest.getByRole("button", { name: "Enter the circle" }).click();

  const light = host.getByRole("button", { name: "Light the fire" });
  checks += 1;
  const linked = await light
    .and(host.locator(":enabled"))
    .waitFor({ state: "visible", timeout: 20000 })
    .then(() => true)
    .catch(() => false);
  if (!linked) {
    fail(where, "the second browser never linked up with the host");
    await hostContext.close();
    await guestContext.close();
    return;
  }
  await shot(host, hostView, "room-lobby");
  await expectNoSidewaysScroll(host, `${where} (host lobby)`);
  await expectNoSidewaysScroll(guest, `${where} (guest lobby)`);

  where = "remote room play";
  await light.click();
  const hostBox = host.getByRole("textbox");
  await hostBox.and(host.locator(":enabled")).waitFor({ state: "visible" });
  await hostBox.fill("Once");
  await hostBox.press("Enter");
  checks += 1;
  if (!(await storyShows(guest, "Once"))) fail(where, "the host's word never reached the guest");

  const guestBox = guest.getByRole("textbox");
  await guestBox.and(guest.locator(":enabled")).waitFor({ state: "visible" });
  await guestBox.fill("upon");
  await guestBox.press("Enter");
  checks += 1;
  if (!(await storyShows(host, "Once upon")))
    fail(where, "the guest's word never reached the host");
  await expectNoSidewaysScroll(host, `${where} (host)`);
  await expectNoSidewaysScroll(guest, `${where} (guest)`);
  await shot(host, hostView, "room-play");
  await shot(guest, guestView, "room-play");

  where = "remote room reload";
  await guest.reload();
  await settle(guest);
  checks += 1;
  if (!(await storyShows(guest, "Once upon"))) {
    fail(where, "a guest who reloads mid-story does not get the story back");
  }
  checks += 1;
  const hostCanGoOn = await hostBox
    .and(host.locator(":enabled"))
    .waitFor({ state: "visible", timeout: 15000 })
    .then(() => true)
    .catch(() => false);
  if (!hostCanGoOn) fail(where, "the host is left waiting on the guest who reloaded");
  await shot(guest, guestView, "room-spectator");

  await hostContext.close();
  await guestContext.close();
}

const REQUIRED_HEADERS = [
  "content-security-policy",
  "strict-transport-security",
  "x-content-type-options",
  "referrer-policy",
  "permissions-policy",
];

async function isProductionBuild() {
  const res = await fetch(`${base}/`);
  return res.headers.has("content-security-policy");
}

// Remote rooms find each other through the site's database. A local preview
// of the production build has none, so the room check is skipped there.
async function canHostRooms() {
  const res = await fetch(`${base}/api/rtc?room=EMBER-TEST&peer=p-check&name=Check&since=0`);
  return res.ok;
}

async function checkSecurityHeaders() {
  const targets = ["/", "/play", "/no-such-page", "/api/ice", "/manifest.webmanifest", "/sw.js"];
  for (const path of targets) {
    const res = await fetch(base + path);
    for (const name of REQUIRED_HEADERS) {
      checks += 1;
      if (!res.headers.has(name)) fail(`headers ${path}`, `missing ${name}`);
    }
    checks += 1;
    const value = res.headers.get("x-content-type-options") || "";
    if (value && value !== "nosniff") fail(`headers ${path}`, `nosniff sent as "${value}"`);
  }
}

async function checkOffline(browser, viewport) {
  const context = await newContext(browser, viewport, { serviceWorkers: "allow" });
  const page = await context.newPage();
  let where = `${viewport.name} offline`;
  watch(page, () => where);

  await page.goto(`${base}/`);
  await settle(page);
  // Wait for the offline copy of the play screens to be saved.
  const deadline = Date.now() + timeout;
  let ready = false;
  while (!ready && Date.now() < deadline) {
    ready = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg?.active || !navigator.serviceWorker.controller) return false;
      const pages = ["/circle", "/play", "/done", "/archive"];
      const hits = await Promise.all(pages.map((path) => caches.match(path)));
      return hits.every(Boolean);
    });
    if (!ready) await page.waitForTimeout(250);
  }
  checks += 1;
  if (!ready) fail(where, "the offline copy was not saved in time");

  await context.setOffline(true);

  where = `${viewport.name} offline /circle`;
  await page.goto(`${base}/circle`);
  await settle(page);
  await expectHeading(page, where, "The circle");
  for (const name of ["Ada", "Grace"]) {
    await page.getByLabel("Player name").fill(name);
    await page.getByRole("button", { name: "Add player" }).click();
  }
  await page.getByRole("button", { name: "Light the fire" }).click();
  await page.waitForURL("**/play");
  await settle(page);

  where = `${viewport.name} offline /play`;
  for (const word of ["No", "signal", "needed"]) {
    const input = page.getByRole("textbox");
    await input.fill(word);
    await input.press("Enter");
    await page.waitForTimeout(120);
  }
  await page.reload();
  await settle(page);
  checks += 1;
  const story = await page.getByRole("region", { name: "Story" }).innerText();
  if (!story.includes("No signal needed")) fail(where, "story did not survive an offline reload");

  await page.getByRole("button", { name: "Finish" }).click();
  await page.waitForURL("**/done");
  await settle(page);
  where = `${viewport.name} offline /done`;
  await expectHeading(page, where, "Story finished");

  where = `${viewport.name} offline /archive`;
  await page.goto(`${base}/archive`);
  await settle(page);
  await expectHeading(page, where, "Archive");
  checks += 1;
  if ((await page.getByRole("listitem").count()) < 1) fail(where, "saved story is not listed");

  where = `${viewport.name} offline unsaved address`;
  await page.goto(`${base}/room/EMBER-ABCD`);
  await settle(page);
  await expectHeading(page, where, "Wordfire");
  await shot(page, viewport, "offline-home");

  await context.close();
}

const production = await isProductionBuild();

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

try {
  for (const viewport of VIEWPORTS) {
    const steps = [checkPages, checkLocalStory, checkKeyboard];
    if (viewport.name === "desktop" || viewport.name === "mobile-390") {
      steps.push(checkDamagedStorage);
    }
    for (const step of steps) {
      try {
        await step(browser, viewport);
      } catch (err) {
        fail(`${viewport.name} ${step.name}`, String(err?.message || err).split("\n")[0]);
      }
    }
    console.log(`checked ${viewport.name} (${viewport.width}x${viewport.height})`);
  }
  if (await canHostRooms()) {
    try {
      await checkRemoteRoom(browser);
      console.log("checked remote room (two browsers)");
    } catch (err) {
      fail("remote room", String(err?.message || err).split("\n")[0]);
    }
  } else {
    console.log("skipped remote room check (this server has no database for rooms)");
  }
  if (production) {
    await checkSecurityHeaders();
    for (const viewport of [VIEWPORTS[0], VIEWPORTS[1]]) {
      try {
        await checkOffline(browser, viewport);
      } catch (err) {
        fail(`${viewport.name} checkOffline`, String(err?.message || err).split("\n")[0]);
      }
    }
    console.log("checked security headers and offline play (production build)");
  } else {
    console.log("skipped security header and offline checks (not a production build)");
  }
} finally {
  await browser.close();
}

if (problems.length) {
  console.log(`\nFAIL ${problems.length} problem(s) after ${checks} checks`);
  for (const problem of problems) console.log(` - ${problem}`);
  process.exit(1);
}
console.log(`\nbrowser check ok: ${checks} checks, 0 console or runtime errors`);
console.log(`screenshots: ${outDir}`);
