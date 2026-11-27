const prefix = "emergency-sos-practice-";
const cacheName = `${prefix}2`;
const shell = new URL("./index.html", self.location);
const assets = new Set(
  ["index.html", "app.js", "styles.css", "manifest.webmanifest", "icon-192.png", "icon-512.png"]
    .map((path) => new URL(path, self.location).href)
);

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll([...assets])));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith(prefix) && name !== cacheName)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  const url = new URL(request.url);
  const isAppNavigation = request.mode === "navigate"
    && [new URL("./", shell).pathname, shell.pathname].includes(url.pathname);
  if (!isAppNavigation && !assets.has(request.url)) return;

  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(isAppNavigation ? shell.href : request);
    return cached || fetch(request);
  })());
});
