/* ==========================================================================
   Specs.typing — Service Worker (Single-File App + Safe Offline Caching)
   ========================================================================== */

const CACHE_NAME = "specs-typing-v1";

// Required core files (install fails only if index.html cannot be fetched)
const CORE_ASSETS = [
  "./",
  "./index.html"
];

// Optional local assets (cached safely so a missing/renamed image never breaks SW install)
const OPTIONAL_LOCAL_ASSETS = [
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./creator.jpg"
];

// External hosts cached for fast/offline font, styling & document-parser loading
const CACHEABLE_CDN_HOSTS = [
  "cdn.tailwindcss.com",
  "fonts.googleapis.com",
  "fonts.gstatic.com",
  "cdnjs.cloudflare.com"
];

// Live APIs & streams that must ALWAYS go straight to the network
const NETWORK_ONLY_HOSTS = [
  "script.google.com",
  "script.googleusercontent.com",
  "open.spotify.com"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(CORE_ASSETS);
      await Promise.allSettled(
        OPTIONAL_LOCAL_ASSETS.map((asset) => cache.add(asset))
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Never intercept POST requests (e.g., Guestbook comment submissions)
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Bypass live audio streams, Radio Browser API, Spotify, and Google Apps Script comments
  if (
    request.destination === "audio" ||
    url.hostname.includes("radio-browser.info") ||
    NETWORK_ONLY_HOSTS.some((host) => url.hostname.includes(host))
  ) {
    return;
  }

  // 1. Page Navigations: Network-first so updates to index.html appear right away, with offline fallback
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy));
          }
          return response;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  // 2. Same-origin files & approved CDNs (Tailwind, Google Fonts, Material Symbols, Mammoth, PDF.js)
  const isSameOrigin = url.origin === self.location.origin;
  const isCacheableCdn = CACHEABLE_CDN_HOSTS.some((host) => url.hostname.includes(host));

  if (isSameOrigin || isCacheableCdn) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && (response.status === 200 || response.type === "opaque")) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached);

        return cached || networkFetch;
      })
    );
  }
});
