/* =========================================================================
   SPECS.TYPING — SERVICE WORKER (GitHub Pages PWA)
   Bump CACHE_NAME (e.g. v3, v4) whenever you push major file updates.
   ========================================================================= */
const CACHE_NAME = "specs-typing-v2";

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./content.js",
  "./app.js",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png"
];

// Cached opportunistically so a missing photo never blocks install
const OPTIONAL_ASSETS = [
  "./creator.jpg"
];

// 1. INSTALL — Precache core files fresh from network & activate immediately
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.all(
        CORE_ASSETS.map(async (url) => {
          const response = await fetch(new Request(url, { cache: "reload" }));
          if (response.ok) {
            await cache.put(url, response);
          }
        })
      );

      await Promise.allSettled(
        OPTIONAL_ASSETS.map(async (url) => {
          const response = await fetch(new Request(url, { cache: "reload" }));
          if (response.ok) {
            await cache.put(url, response);
          }
        })
      );
    }).then(() => self.skipWaiting())
  );
});

// 2. ACTIVATE — Remove all older Specs.typing caches & take control cleanly
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

// 3. FETCH — Smart strategy split for GitHub Pages static files
self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Skip POST/PUT requests (such as Google Sheets comment submissions)
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Skip cross-origin traffic (Radio Browser streams, Spotify, Comments API, CDNs)
  if (url.origin !== self.location.origin) return;

  // Cache-First for static images & icons (rarely change)
  if (/\.(png|jpg|jpeg|webp|svg|ico)$/i.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
    return;
  }

  // Network-First for HTML, CSS, JS & manifest (fresh updates when online, offline fallback)
  event.respondWith(networkFirst(request));
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch (err) {
    return Response.error();
  }
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch (err) {
    const cached = await cache.match(request);
    if (cached) return cached;

    if (request.mode === "navigate") {
      const fallback = await cache.match("./index.html");
      if (fallback) return fallback;
    }

    return Response.error();
  }
}
