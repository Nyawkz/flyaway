const APP_VERSION = "2";
const CACHE = `flyaway-shell-v${APP_VERSION}`;
const CORE = [
  "./", "./index.html", "./manifest.json", "./version.json", "./icon.svg",
  "./src/main.js", "./src/fly/model.js", "./src/brain/lif.js", "./src/ui/styles.css",
  "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js"
];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(async cache => {
    for (const asset of CORE) {
      try { await cache.add(new Request(asset, {mode:"cors",cache:"reload"})); }
      catch (error) { if (asset.startsWith("./")) throw error; }
    }
  }).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("flyaway-shell-") && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("message", event => {
  if (event.data?.type === "GET_APP_VERSION") event.ports?.[0]?.postMessage({version:APP_VERSION});
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  const isThree = url.href === "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
  if (url.origin !== self.location.origin && !isThree) return;
  event.respondWith(caches.match(event.request).then(cached => {
    if (cached) return cached;
    return fetch(event.request).then(response => {
      if (response.ok) caches.open(CACHE).then(cache => cache.put(event.request,response.clone()));
      return response;
    });
  }));
});