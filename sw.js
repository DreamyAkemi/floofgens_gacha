// FloofQuest's service worker: lets the game install as an app, and keeps it playable offline.
// Network first, always: online you get the newest version straight away (no stale game after an update);
// whatever was fetched is also kept, and used only when the network can't be reached.
// Once the game has loaded, the page sends its scripts and styles here, and every image (studio/asset-manifest.js)
// and font is downloaded once in the background, so a fight plays offline even if its art was never shown.
const CACHE = "floofquest-v1";
self.FG = {};
try { importScripts("studio/asset-manifest.js"); } catch (e) { /* no list: only what was played gets kept */ }
const FONTS = ["assets/fonts/AlegreyaSC-400.woff2", "assets/fonts/AlegreyaSC-700.woff2", "assets/fonts/AlegreyaSC-800.woff2"];

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || Response.error()))
  );
});

// { type: "precache", urls }: download what isn't kept yet, a few at a time
self.addEventListener("message", e => {
  if (!e.data || e.data.type !== "precache") return;
  const list = [...new Set([...(e.data.urls || []), ...FONTS, ...((self.FG.ASSET_MANIFEST || []).map(a => a.path))])]
    .map(u => new URL(u, self.registration.scope).href).filter(u => u.startsWith(self.registration.scope));
  e.waitUntil(caches.open(CACHE).then(async cache => {
    const todo = [];
    for (const u of list) if (!(await cache.match(u, { ignoreSearch: true }))) todo.push(u);
    for (let i = 0; i < todo.length; i += 6)
      await Promise.all(todo.slice(i, i + 6).map(u => fetch(u).then(r => r.ok && cache.put(u, r)).catch(() => {})));
  }));
});
