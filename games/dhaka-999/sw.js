// Offline Service Worker for GamesPark Standalone PWA: dhaka-999
const CACHE_PREFIX = 'gamespark-pwa-dhaka-999-';
const CACHE_NAME = 'gamespark-pwa-dhaka-999-v5';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  '../../js/pwa-install.js',
  '../../js/gfx-2d.js',
  '../../css/landscape-mode.css',
  '../../js/landscape-mode.js',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-maskable-512.png',
  './src/audio/soundEngine.js',
  './src/config/constants.js',
  './src/config/i18n.js',
  './src/config/stages.js',
  './src/core/engine.js',
  './src/core/gaBridge.js',
  './src/core/rng.js',
  './src/core/storage.js',
  './src/main.js',
  './src/render/effectsRenderer.js',
  './src/render/vehicleRenderer.js',
  './src/render/worldRenderer.js',
  './src/ui/hudController.js',
  './src/ui/inputController.js',
  './styles/main.css',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const cached =
            (await caches.match(request, { ignoreSearch: true })) ||
            (await caches.match('./index.html')) ||
            (await caches.match('./'));
          return cached || Response.error();
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(networkFetch);
        return cached;
      }

      return networkFetch.then((res) => res || Response.error());
    })
  );
});
