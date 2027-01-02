// GamesPark — MHS Arcade Hub Offline-First Service Worker
// Scope: Hub shell & cover media only.
// Never hijacks individual game SW scopes (./games/*), cross-origin requests, or .apk downloads.

const CACHE_PREFIX = 'gamespark-hub-static-';
const CACHE_NAME = `${CACHE_PREFIX}v3.15.0`;

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './css/landscape-mode.css',
  './js/app.js',
  './js/catalog.js',
  './js/save-vault.js',
  './js/pwa-install.js',
  './js/landscape-mode.js',
  './js/gfx-2d.js',
  './js/gfx-2d-realism.js',
  './js/folio-fx.js',
  './js/three-cinema.js',
  './js/three-realism.js',
  './js/three-realism-suite.js',
  './js/vendor/three.module.min.mjs',
  './assets/hub-icon.png',
  './assets/hub-icon.svg',
  './assets/hub-icon-192.png',
  './assets/hub-icon-512.png',
  './assets/hub-icon-maskable-512.png',
  './assets/covers/alpine-moto-sim.jpg',
  './assets/covers/altos-adventure.jpg',
  './assets/covers/apex-climb-3d.jpg',
  './assets/covers/apex-gp-superbike.jpg',
  './assets/covers/bicycle-kicks.jpg',
  './assets/covers/block-buster.jpg',
  './assets/covers/cannoli-fury.jpg',
  './assets/covers/color-arrow-escape.jpg',
  './assets/covers/dead-cells-crypt.jpg',
  './assets/covers/dead-rain.jpg',
  './assets/covers/dhaka-999.jpg',
  './assets/covers/dhaka-rain-moto.jpg',
  './assets/covers/ebenezer-ghosts.jpg',
  './assets/covers/fury-gauntlet.jpg',
  './assets/covers/grayland-flight.jpg',
  './assets/covers/grimvalor-souls.jpg',
  './assets/covers/gris-bloom.jpg',
  './assets/covers/haak-wasteland.jpg',
  './assets/covers/horizon-autumn-gt.jpg',
  './assets/covers/huntdown-cyber.jpg',
  './assets/covers/kiro-chosen-soul.jpg',
  './assets/covers/ladakh-rider.jpg',
  './assets/covers/leos-fortune.jpg',
  './assets/covers/little-nightmares.jpg',
  './assets/covers/little-orpheus.jpg',
  './assets/covers/lost-crown.jpg',
  './assets/covers/lost-words.jpg',
  './assets/covers/micro-turbo-gp.jpg',
  './assets/covers/neon-rage.jpg',
  './assets/covers/never-alone.jpg',
  './assets/covers/night-highway-racing.jpg',
  './assets/covers/ninja-arashi.jpg',
  './assets/covers/nyxquest-wings.jpg',
  './assets/covers/oddmar-viking.jpg',
  './assets/covers/rainy-forest-offroad.jpg',
  './assets/covers/road-rash-outlaws.jpg',
  './assets/covers/ruckade-killhouse.jpg',
  './assets/covers/shank-fury.jpg',
  './assets/covers/skybreakers-armada.jpg',
  './assets/covers/skyfront-tomcat.jpg',
  './assets/covers/space-shoot-math.jpg',
  './assets/covers/super-mario.jpg',
  './assets/covers/teslagrad-spark.jpg',
  './assets/covers/typoman-words.jpg',
  './assets/covers/unruly-heroes.jpg',
  './assets/covers/yomi-blade.jpg',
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
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
            .map((name) => caches.delete(name))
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

function offlineFallbackResponse() {
  return new Response('Offline — cached copy unavailable.', {
    status: 503,
    statusText: 'Service Unavailable',
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

async function networkFirstNavigation(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const networkRes = await fetch(request);
    if (isCacheableResponse(networkRes)) {
      cache.put(request, networkRes.clone()).catch(() => {});
    }
    return networkRes;
  } catch {
    const exact = await cache.match(request, { ignoreSearch: true });
    if (exact) return exact;
    const indexFallback = await cache.match('./index.html');
    if (indexFallback) return indexFallback;
    const rootFallback = await cache.match('./');
    if (rootFallback) return rootFallback;
    return offlineFallbackResponse();
  }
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
    return offlineFallbackResponse();
  }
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

  return networkRes || offlineFallbackResponse();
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

  const scopePath = new URL(self.registration.scope).pathname;
  if (!url.pathname.startsWith(scopePath)) return;

  const relPath = url.pathname.slice(scopePath.length);

  // Never hijack individual standalone game SW scopes, SW scripts, or binary APK downloads
  if (relPath.startsWith('games/')) return;
  if (relPath === 'sw.js' || relPath.endsWith('/sw.js')) return;
  if (url.pathname.toLowerCase().endsWith('.apk')) return;

  if (request.mode === 'navigate' || request.destination === 'document') {
    event.respondWith(networkFirstNavigation(request));
  } else if (MEDIA_EXT_RE.test(url.pathname) || IMMUTABLE_VENDOR_RE.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
  } else {
    event.respondWith(networkFirstAsset(request));
  }
});
