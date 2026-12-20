/* Wordfire offline shell - keeps local pass-and-play working without a connection. */
const CACHE = "wordfire-shell-v3";

/** Pages needed to set up, play, finish and re-read a story on one device. */
const SHELL_PAGES = ["/", "/circle", "/play", "/done", "/archive", "/settings", "/how"];

const STATIC_FILES = [
  "/manifest.webmanifest",
  "/apple-touch-icon.png",
  "/favicon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

const ASSET_IN_HTML = /\/assets\/[\w.-]+\.(?:js|css|woff2)/g;
const CHUNK_IN_SCRIPT = /["'`]\.\/([\w.-]+\.js)["'`]/g;

async function fetchOk(url) {
  try {
    const res = await fetch(url, { credentials: "same-origin" });
    return res.ok ? res : null;
  } catch {
    return null;
  }
}

/** Caches one build file plus any other script files it loads later on demand. */
async function cacheAsset(cache, url, seen) {
  if (seen.has(url)) return;
  seen.add(url);
  let res = await cache.match(url);
  if (!res) {
    res = await fetchOk(url);
    if (!res) return;
    await cache.put(url, res.clone());
  }
  if (!url.endsWith(".js")) return;
  const source = await res.text();
  const chunks = [...source.matchAll(CHUNK_IN_SCRIPT)].map((m) => `/assets/${m[1]}`);
  await Promise.all(chunks.map((chunk) => cacheAsset(cache, chunk, seen)));
}

/** Caches a page and every script, stylesheet and font it refers to. */
async function cachePage(cache, path, seen) {
  const res = await fetchOk(path);
  if (!res) return;
  const html = await res.clone().text();
  await cache.put(path, res);
  const assets = [...new Set(html.match(ASSET_IN_HTML) || [])];
  await Promise.all(assets.map((url) => cacheAsset(cache, url, seen)));
}

async function cacheShell() {
  const cache = await caches.open(CACHE);
  const seen = new Set();
  await Promise.all([
    ...SHELL_PAGES.map((path) => cachePage(cache, path, seen)),
    ...STATIC_FILES.map(async (url) => {
      const res = await fetchOk(url);
      if (res) await cache.put(url, res);
    }),
  ]);
}

self.addEventListener("install", (event) => {
  event.waitUntil(cacheShell().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Network first, so an online visitor always gets the current page. */
async function handleNavigation(event, url) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(event.request);
    if (res.ok) {
      const copy = res.clone();
      event.waitUntil(
        (async () => {
          const html = await copy.clone().text();
          await cache.put(url.pathname, copy);
          // A new release names its files differently: refresh the offline copy when that happens.
          const assets = html.match(ASSET_IN_HTML) || [];
          const known = await Promise.all(assets.map((asset) => cache.match(asset)));
          if (known.some((hit) => !hit)) await cacheShell();
        })().catch(() => {}),
      );
    }
    return res;
  } catch {
    const saved = await cache.match(url.pathname);
    if (saved) return saved;
    // Nothing saved for this address: send the visitor home, which works offline.
    if (url.pathname !== "/" && (await cache.match("/"))) return Response.redirect("/", 302);
    return Response.error();
  }
}

/** Build files never change once published, so the saved copy is always right. */
async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request);
  if (saved) return saved;
  const res = await fetch(request);
  if (res.ok) await cache.put(request, res.clone());
  return res;
}

/** Answer from the saved copy right away and refresh it in the background. */
async function staleWhileRevalidate(event) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(event.request);
  const fresh = fetch(event.request).then(async (res) => {
    if (res.ok) await cache.put(event.request, res.clone());
    return res;
  });
  if (!saved) return fresh;
  event.waitUntil(fresh.catch(() => {}));
  return saved;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Room signalling and AI replies must always be live; never answer them from a saved copy.
  if (url.pathname.startsWith("/api/")) return;
  if (url.pathname === "/sw.js" || url.pathname === "/VERSION") return;

  if (req.mode === "navigate") {
    event.respondWith(handleNavigation(event, url));
    return;
  }
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(cacheFirst(req));
    return;
  }
  event.respondWith(staleWhileRevalidate(event));
});
