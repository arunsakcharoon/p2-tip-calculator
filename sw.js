/* ═══════════════════════════════════════════════════════════════════════
   SERVICE WORKER — Cache-First Strategy
   ───────────────────────────────────────────────────────────────────────
   When you update any cached file, increment CACHE_NAME (e.g. 'tip-calc-v2').
   The activate event will automatically purge the old cache version.
   ═══════════════════════════════════════════════════════════════════════ */

const CACHE_NAME = 'tip-calc-v1';

const PRECACHE_URLS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './sw.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

/* ── Install: precache all assets ──────────────────────────────────── */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
      .catch((err) => console.error('[SW] Precache failed:', err))
  );
});

/* ── Activate: purge stale caches ──────────────────────────────────── */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => {
              console.log('[SW] Deleting old cache:', key);
              return caches.delete(key);
            })
        )
      )
      .then(() => self.clients.claim())
  );
});

/* ── Fetch: cache-first, fall back to network ──────────────────────── */
self.addEventListener('fetch', (event) => {
  // Only handle GET requests
  if (event.request.method !== 'GET') return;

  // Only handle http/https
  const url = new URL(event.request.url);
  if (!['http:', 'https:'].includes(url.protocol)) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      // Return cached response immediately if available
      if (cached) return cached;

      // Otherwise fetch from network
      return fetch(event.request)
        .then((response) => {
          // Don't cache bad responses or opaque responses
          if (
            !response ||
            response.status !== 200 ||
            response.type === 'opaque' ||
            response.type === 'error'
          ) {
            return response;
          }

          // Cache a clone of the response for future use
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) =>
            cache.put(event.request, responseClone)
          );

          return response;
        })
        .catch(() => {
          // Offline fallback: return index.html for document requests
          if (event.request.destination === 'document') {
            return caches.match('./index.html');
          }
        });
    })
  );
});
