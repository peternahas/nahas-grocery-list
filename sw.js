// Service worker: lets the app open with no signal (e.g. in the back of Costco).
// - The page itself: network first, so updates show up right away; cached copy when offline.
// - Firebase SDK (versioned URLs that never change) and icons: cache first.
// - Firestore traffic is NOT touched here; Firestore's own offline cache handles list data.
// Bump VERSION when the list of SHELL files changes.
const VERSION = "v1";
const CACHE = "groceries-" + VERSION;
const SDK = "https://www.gstatic.com/firebasejs/10.12.2/";
const SHELL = [
  "/", "/manifest.webmanifest",
  "/icons/icon-192.png", "/icons/icon-512.png", "/icons/apple-touch-icon.png", "/icons/favicon-32.png"
];
const SDK_FILES = [SDK + "firebase-app.js", SDK + "firebase-firestore.js"];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(SHELL).then(() => Promise.all(SDK_FILES.map(u => c.add(u).catch(() => {})))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith("groceries-") && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put("/", copy)); return res; })
        .catch(() => caches.match("/"))
    );
    return;
  }

  const sameOrigin = url.origin === self.location.origin;
  if (req.url.startsWith(SDK) || (sameOrigin && url.pathname !== "/sw.js")) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }))
    );
  }
});
