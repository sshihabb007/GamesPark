const CACHE_PREFIX = 'gamespark-pwa-skyfront-tomcat-';
const CACHE_NAME = 'gamespark-pwa-skyfront-tomcat-v1';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  '../../css/landscape-mode.css',
  '../../js/landscape-mode.js',
  '../../js/pwa-install.js',
  '../../js/three-cinema.js',
  '../../js/three-realism.js',
  '../../js/three-realism-suite.js',
  '../../js/vendor/three.module.min.mjs',
  './css/style.css',
  './js/audio.js',
  './js/storage.js',
  './js/aircraft.js',
  './js/archipelago-world.js',
  './js/flight-physics.js',
  './js/main.js',
  './assets/icon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-maskable-512.png',
];

const MEDIA_EXT_RE = /\.(png|jpe?g|webp|gif|svg|ico|woff2?|ttf|mp3|ogg|wav)$/i;
const IMMUTABLE_VENDOR_RE = /(?:^|\/)three\.module\.min\.mjs$/i;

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

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function isCacheableResponse(response) {
  return Boolean(response && response.ok && response.status === 200 && response.type === 'basic');
}

function fetchWithTimeout(request, timeoutMs) {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  let timerId = null;

  const init = controller
    ? { cache: 'no-cache', signal: controller.signal }
    : { cache: 'no-cache' };

  const fetchPromise = fetch(request, init).finally(() => {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  });

  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      timerId = null;
      if (controller) {
        try {
          controller.abort();
        } catch {}
      }
      reject(new Error('Network timeout'));
    }, timeoutMs);
  });

  fetchPromise.catch(() => {});

  return Promise.race([fetchPromise, timeoutPromise]);
}

async function networkFirstNavigation(request) {
  const cache = await caches.open(CACHE_NAME);
  let networkRes = null;
  try {
    networkRes = await fetchWithTimeout(request, 3000);
    if (isCacheableResponse(networkRes)) {
      cache.put(request, networkRes.clone()).catch(() => {});
      return networkRes;
    }
    if (networkRes && networkRes.status < 500) {
      return networkRes;
    }
  } catch {}

  const cached =
    (await cache.match(request, { ignoreSearch: true })) ||
    (await cache.match('./index.html')) ||
    (await cache.match('./'));
  return cached || networkRes || Response.error();
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached =
    (await cache.match(request)) ||
    (await cache.match(request, { ignoreSearch: true }));
  if (cached) return cached;

  try {
    const networkRes = await fetch(request);
    if (isCacheableResponse(networkRes)) {
      cache.put(request, networkRes.clone()).catch(() => {});
    }
    return networkRes;
  } catch {
    return Response.error();
  }
}

async function networkFirstAsset(request, timeoutMs = 3000) {
  const cache = await caches.open(CACHE_NAME);
  let networkRes = null;
  try {
    networkRes = await fetchWithTimeout(request, timeoutMs);
    if (isCacheableResponse(networkRes)) {
      cache.put(request, networkRes.clone()).catch(() => {});
      return networkRes;
    }
    if (networkRes && networkRes.status < 500) {
      return networkRes;
    }
  } catch {}

  const cached =
    (await cache.match(request)) ||
    (await cache.match(request, { ignoreSearch: true }));
  if (cached) return cached;

  return networkRes || Response.error();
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
  if (url.pathname.endsWith('/sw.js')) return;

  if (request.mode === 'navigate' || request.destination === 'document') {
    event.respondWith(networkFirstNavigation(request));
  } else if (MEDIA_EXT_RE.test(url.pathname) || IMMUTABLE_VENDOR_RE.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
  } else {
    event.respondWith(networkFirstAsset(request, 3000));
  }
});
