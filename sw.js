const CACHE_NAME = "quran-quest-shell-v13";
const BASE_URL = new URL("./", self.registration.scope).href;
const appUrl = path => new URL(path, BASE_URL).href;
const INDEX_URL = appUrl("index.html");
const APP_FILES = [
  INDEX_URL,
  appUrl("manifest.webmanifest"),
  appUrl("icons/icon-192.png"),
  appUrl("icons/icon-512.png"),
  appUrl("vendor/supabase.js"),
  appUrl("vendor/fonts.css"),
  appUrl("vendor/amiri-arabic-400-normal.woff2"),
  appUrl("vendor/amiri-latin-400-normal.woff2"),
  appUrl("vendor/amiri-arabic-700-normal.woff2"),
  appUrl("vendor/amiri-latin-700-normal.woff2"),
  appUrl("vendor/cairo-arabic-400-normal.woff2"),
  appUrl("vendor/cairo-latin-400-normal.woff2"),
  appUrl("vendor/cairo-arabic-600-normal.woff2"),
  appUrl("vendor/cairo-latin-600-normal.woff2"),
  appUrl("vendor/cairo-arabic-700-normal.woff2"),
  appUrl("vendor/cairo-latin-700-normal.woff2"),
  appUrl("vendor/cairo-arabic-800-normal.woff2"),
  appUrl("vendor/cairo-latin-800-normal.woff2")
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME && key !== "qq-audio").map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(BASE_URL)) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok && (url.pathname === new URL(INDEX_URL).pathname || url.pathname === new URL(BASE_URL).pathname)) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(INDEX_URL, copy));
          }
          return response;
        })
        .catch(() => caches.match(request).then(r => r || caches.match(INDEX_URL)))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;
      return fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});