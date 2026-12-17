// MHS Arcade · GamesPark — Offline-First Static Asset Service Worker
// Uses Cache-First for media/images and Stale-While-Revalidate for Hub & game code assets.
// Never intercepts localStorage, IndexedDB, POST requests, cross-origin URLs, or .apk downloads.

const CACHE_PREFIX = 'gamespark-hub-static-';
const CACHE_NAME = `${CACHE_PREFIX}v2.1.0`;

const CORE_SHELL_ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/app.js',
  './js/catalog.js',
  './js/save-vault.js',
  './manifest.webmanifest',
  './assets/hub-icon.png',
];

const MEDIA_EXT_RE = /\.(png|jpe?g|webp|gif|svg|ico|woff2?|ttf|mp3|ogg|wav)$/i;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        CORE_SHELL_ASSETS.map(async (assetUrl) => {
          try {
            const req = new Request(assetUrl, { cache: 'reload' });
            const res = await fetch(req);
            if (res && res.ok) {
              await cache.put(assetUrl, res);
            }
          } catch {
            // Skip individual precache failure without blocking SW installation
          }
        })
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(
        names
          .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      )
    ).then(() => self.clients.claim())
  );
});

function isCacheableResponse(response) {
  return Boolean(response && response.ok && response.type === 'basic');
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;

  const networkRes = await fetch(request);
  if (isCacheableResponse(networkRes)) {
    cache.put(request, networkRes.clone()).catch(() => {});
  }
  return networkRes;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);

  const networkPromise = fetch(request)
    .then((networkRes) => {
      if (isCacheableResponse(networkRes)) {
        cache.put(request, networkRes.clone()).catch(() => {});
      }
      return networkRes;
    })
    .catch(() => null);

  if (cached) {
    return cached;
  }

  const fresh = await networkPromise;
  if (fresh) return fresh;

  if (request.mode === 'navigate') {
    const fallback = await cache.match('./index.html');
    if (fallback) return fallback;
  }

  return new Response('Offline — cached copy unavailable.', {
    status: 503,
    statusText: 'Service Unavailable',
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (url.origin !== self.location.origin) return;
  if (url.pathname.toLowerCase().endsWith('.apk')) return;

  if (MEDIA_EXT_RE.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
  } else {
    event.respondWith(staleWhileRevalidate(request));
  }
});
