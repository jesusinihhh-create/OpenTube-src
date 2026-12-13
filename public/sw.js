const C = "opentube-v10";
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(C).then((c) => c.addAll(["/", "/style.css", "/app.js", "/ui.js", "/settings.js", "/extras.js", "/v7.js", "/v8.js", "/v9.js", "/brand.css", "/brand.js", "/guard.js", "/tools.js", "/dbfull.js", "/icon.svg", "/icon-192.png", "/icon-512.png"])).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== C).map((x) => caches.delete(x)))).then(() => self.clients.claim()));
});
// Network first for the app shell, cache as offline fallback. API and video streams are never cached.
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(C).then((x) => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request).then((r) => r || caches.match("/"))));
});
