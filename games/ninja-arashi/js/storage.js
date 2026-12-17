// Standalone Multi-Layer Persistence for GamesPark Browser + Android APK WebView
// Layer 1: localStorage (sync)
// Layer 2: IndexedDB mirror (`gamespark_cache_v1` / store `saves`, keyPath `key`)
// Layer 3: Optional Android APK WebView bridge (`window.AndroidStorage` / `window.GamesParkStorage`)
// Layer 4: Hub iframe postMessage sync (`GAMESPARK_STATS_UPDATE`)

const IDB_NAME = 'gamespark_cache_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'saves';

let sharedDbPromise = null;
let sharedIdbGlobal = null;

function parseTimestamp(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const ts = Date.parse(value);
    if (Number.isFinite(ts)) return ts;
  }
  return 0;
}

function readLocalRaw(key) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return { exists: false, data: null };
    const raw = window.localStorage.getItem(key);
    if (raw === null || raw === '') return { exists: false, data: null };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return { exists: true, data: parsed };
    }
    return { exists: false, data: null };
  } catch {
    return { exists: false, data: null };
  }
}

function writeLocalRaw(key, serialized) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, serialized);
      return true;
    }
  } catch {
    // ignore quota / privacy errors
  }
  return false;
}

function getNativeBridges() {
  if (typeof window === 'undefined') return [];
  const list = [];
  const seen = new Set();
  for (const bridge of [window.GamesParkStorage, window.AndroidStorage]) {
    if (!bridge || seen.has(bridge)) continue;
    if (typeof bridge.getItem === 'function' || typeof bridge.setItem === 'function') {
      seen.add(bridge);
      list.push(bridge);
    }
  }
  return list;
}

function readNativeRaw(key) {
  for (const bridge of getNativeBridges()) {
    if (typeof bridge.getItem !== 'function') continue;
    try {
      const raw = bridge.getItem(key);
      if (raw === null || raw === undefined || raw === '') continue;
      if (typeof raw === 'string') {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return { exists: true, data: parsed };
      } else if (typeof raw === 'object') {
        return { exists: true, data: raw };
      }
    } catch {
      // ignore bridge read failures
    }
  }
  return { exists: false, data: null };
}

function writeNativeRaw(key, serialized) {
  for (const bridge of getNativeBridges()) {
    if (typeof bridge.setItem !== 'function') continue;
    try {
      bridge.setItem(key, serialized);
    } catch {
      // ignore bridge write failures
    }
  }
}

function openCacheDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (sharedIdbGlobal !== indexedDB) {
    sharedIdbGlobal = indexedDB;
    sharedDbPromise = null;
  }
  if (sharedDbPromise) return sharedDbPromise;
  sharedDbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        try {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE, { keyPath: 'key' });
          }
        } catch {
          // ignore store creation race
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          try { db.close(); } catch {}
          sharedDbPromise = null;
        };
        db.onclose = () => {
          sharedDbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        sharedDbPromise = null;
        resolve(null);
      };
      req.onblocked = () => {
        sharedDbPromise = null;
        resolve(null);
      };
    } catch {
      sharedDbPromise = null;
      resolve(null);
    }
  });
  return sharedDbPromise;
}

function idbGetRecord(key) {
  return openCacheDb().then((db) => {
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
        tx.onabort = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  });
}

function idbPutRecord(record) {
  return openCacheDb().then((db) => {
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        store.put(record);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  });
}

function hasAnyProgress(data) {
  if (!data || typeof data !== 'object') return false;
  return (
    (Number(data.bestScore) || 0) > 0 ||
    (Number(data.stage) || 1) > 1 ||
    (Number(data.currentStage) || 1) > 1 ||
    (Number(data.clearedCount) || 0) > 0 ||
    data.cleared === true ||
    (Number(data.plays) || 0) > 0 ||
    (Number(data.lastScore) || 0) > 0 ||
    Boolean(data.inProgress)
  );
}

function hasHigherProgress(cand, base) {
  const cClearedCount = Number(cand.clearedCount) || 0;
  const bClearedCount = Number(base.clearedCount) || 0;
  return (
    (Number(cand.bestScore) || 0) > (Number(base.bestScore) || 0) ||
    cClearedCount > bClearedCount ||
    (cand.cleared === true && base.cleared !== true) ||
    (Number(cand.stage) || 1) > (Number(base.stage) || 1) ||
    (Number(cand.plays) || 0) > (Number(base.plays) || 0) ||
    ((Number(cand.currentStage) || 1) > (Number(base.currentStage) || 1) && !base.cleared) ||
    (Boolean(cand.inProgress) && !hasAnyProgress(base))
  );
}

function progressRank(data) {
  const clearedBonus = data.cleared === true ? 10000 : 0;
  const clearedCount = (Number(data.clearedCount) || 0) * 1000;
  const stage = (Number(data.stage) || 1) * 100;
  const curStage = (Number(data.currentStage) || 1) * 10;
  return clearedBonus + clearedCount + stage + curStage;
}

function mergeHighWater(primary, secondary, applyNormalize) {
  const merged = {
    ...primary,
    bestScore: Math.max(Number(primary.bestScore) || 0, Number(secondary.bestScore) || 0),
    stage: Math.max(Number(primary.stage) || 1, Number(secondary.stage) || 1),
    clearedCount: Math.max(Number(primary.clearedCount) || 0, Number(secondary.clearedCount) || 0),
    cleared: primary.cleared === true || secondary.cleared === true,
    plays: Math.max(Number(primary.plays) || 0, Number(secondary.plays) || 0),
  };
  return applyNormalize(merged);
}

export function createGameStorage({ gameId, key, defaults = {}, normalize } = {}) {
  const applyNormalize = (raw) => {
    if (typeof normalize === 'function') {
      return normalize(raw && typeof raw === 'object' ? raw : {});
    }
    return { ...defaults, ...(raw && typeof raw === 'object' ? raw : {}) };
  };

  let hadLocalOnBoot = false;
  let hasLocalMutation = false;
  let lastSavedAt = 0;
  let cachedData = applyNormalize(defaults);

  function notifyHub(data) {
    try {
      if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
        window.parent.postMessage(
          {
            type: 'GAMESPARK_STATS_UPDATE',
            gameId,
            key,
            stats: data,
          },
          '*'
        );
      }
    } catch {
      // ignore cross-origin postMessage restrictions
    }
  }

  function writeSyncLayers(data) {
    const serialized = JSON.stringify(data);
    writeLocalRaw(key, serialized);
    writeNativeRaw(key, serialized);
  }

  function load() {
    const localRes = readLocalRaw(key);
    const nativeRes = readNativeRaw(key);

    hadLocalOnBoot = localRes.exists;

    if (!localRes.exists && !nativeRes.exists) {
      cachedData = applyNormalize(defaults);
      return { ...cachedData };
    }

    if (localRes.exists && !nativeRes.exists) {
      cachedData = applyNormalize(localRes.data);
      return { ...cachedData };
    }

    if (!localRes.exists && nativeRes.exists) {
      cachedData = applyNormalize(nativeRes.data);
      writeLocalRaw(key, JSON.stringify(cachedData));
      hadLocalOnBoot = true;
      return { ...cachedData };
    }

    // Both localStorage and native Android bridge have data: reconcile freshest + highest
    const localNorm = applyNormalize(localRes.data);
    const nativeNorm = applyNormalize(nativeRes.data);
    const localTs = parseTimestamp(localNorm.lastPlayed);
    const nativeTs = parseTimestamp(nativeNorm.lastPlayed);

    let chosen;
    if (nativeTs > localTs) {
      chosen = mergeHighWater(nativeNorm, localNorm, applyNormalize);
    } else if (localTs > nativeTs) {
      chosen = mergeHighWater(localNorm, nativeNorm, applyNormalize);
    } else if (hasHigherProgress(nativeNorm, localNorm) && !hasHigherProgress(localNorm, nativeNorm)) {
      chosen = mergeHighWater(nativeNorm, localNorm, applyNormalize);
    } else {
      chosen = mergeHighWater(localNorm, nativeNorm, applyNormalize);
    }

    cachedData = chosen;
    if (JSON.stringify(chosen) !== JSON.stringify(localNorm)) {
      writeLocalRaw(key, JSON.stringify(chosen));
    }
    return { ...cachedData };
  }

  function save(data) {
    const normalized = applyNormalize(data);
    const updatedAt = Date.now();
    cachedData = normalized;
    hasLocalMutation = true;
    lastSavedAt = updatedAt;

    writeSyncLayers(normalized);
    void idbPutRecord({
      key,
      gameId,
      data: normalized,
      updatedAt,
    });
    notifyHub(normalized);

    return { ...normalized };
  }

  async function hydrate(onRecovered) {
    const record = await idbGetRecord(key);
    if (!record || !record.data || typeof record.data !== 'object') {
      // Backfill IndexedDB if localStorage already had progress
      if (hadLocalOnBoot && hasAnyProgress(cachedData)) {
        void idbPutRecord({
          key,
          gameId,
          data: cachedData,
          updatedAt: parseTimestamp(cachedData.lastPlayed) || Date.now(),
        });
      }
      return { ...cachedData };
    }

    const idbNorm = applyNormalize(record.data);
    const idbTs = Math.max(Number(record.updatedAt) || 0, parseTimestamp(idbNorm.lastPlayed));
    const curNorm = cachedData;
    const curTs = Math.max(lastSavedAt, parseTimestamp(curNorm.lastPlayed));

    let recovered = null;

    if (!hadLocalOnBoot && !hasLocalMutation) {
      // localStorage was cleared/empty on boot — full recovery from IndexedDB
      recovered = idbNorm;
    } else if (hasLocalMutation) {
      // Player already acted locally during boot: merge monotonic high-water marks only
      if (hasHigherProgress(idbNorm, curNorm)) {
        recovered = mergeHighWater(curNorm, idbNorm, applyNormalize);
      }
    } else {
      const idbAhead = hasHigherProgress(idbNorm, curNorm);
      const curAhead = hasHigherProgress(curNorm, idbNorm);

      if (curTs > 0 && idbTs > curTs) {
        recovered = mergeHighWater(idbNorm, curNorm, applyNormalize);
      } else if (idbAhead && !curAhead) {
        recovered = mergeHighWater(idbNorm, curNorm, applyNormalize);
      } else if (idbAhead && curAhead) {
        const useIdbPrimary =
          curTs > 0 && idbTs > 0
            ? idbTs > curTs
            : progressRank(idbNorm) > progressRank(curNorm) ||
              (progressRank(idbNorm) === progressRank(curNorm) &&
                (Number(idbNorm.bestScore) || 0) > (Number(curNorm.bestScore) || 0));
        recovered = useIdbPrimary
          ? mergeHighWater(idbNorm, curNorm, applyNormalize)
          : mergeHighWater(curNorm, idbNorm, applyNormalize);
      } else if (!hasAnyProgress(curNorm) && hasAnyProgress(idbNorm)) {
        recovered = idbNorm;
      }
    }

    if (recovered && (!hadLocalOnBoot || JSON.stringify(recovered) !== JSON.stringify(curNorm))) {
      cachedData = recovered;
      hadLocalOnBoot = true;
      writeSyncLayers(recovered);
      notifyHub(recovered);
      if (typeof onRecovered === 'function') {
        try {
          onRecovered({ ...recovered });
        } catch {
          // ignore callback errors
        }
      }
      return { ...recovered };
    }

    // If local data is ahead of IDB, refresh the IDB mirror
    if (hasAnyProgress(curNorm) && JSON.stringify(curNorm) !== JSON.stringify(idbNorm)) {
      void idbPutRecord({
        key,
        gameId,
        data: curNorm,
        updatedAt: curTs || Date.now(),
      });
    }

    return { ...cachedData };
  }

  function attachLifecycleFlush(getLatestData) {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return () => {};
    }

    const flush = () => {
      try {
        const latest = typeof getLatestData === 'function' ? getLatestData() : null;
        if (latest && typeof latest === 'object') {
          save(latest);
        }
      } catch {
        // never throw inside unload/visibility handlers
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) flush();
    };
    const onPageHide = () => flush();
    const onBeforeUnload = () => flush();

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }

  return {
    load,
    save,
    hydrate,
    attachLifecycleFlush,
    notifyHub,
  };
}
