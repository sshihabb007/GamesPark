// Standalone multi-layer persistence for browser + Android APK WebView + Hub iframe
// Layer 1: localStorage (sync)
// Layer 2: IndexedDB mirror (gamespark_cache_v1 / saves)
// Layer 3: Optional native Android APK storage bridge (AndroidStorage / GamesParkStorage)
// Layer 4: Parent Hub iframe postMessage sync (GAMESPARK_STATS_UPDATE)

const IDB_NAME = 'gamespark_cache_v1';
const IDB_STORE = 'saves';
const IDB_VERSION = 1;

const MONOTONIC_NUMERIC_FIELDS = [
  'bestScore',
  'stage',
  'clearedCount',
  'plays',
  'bestDistance',
  'totalLlamas',
  'totalBackflips',
];

function cloneObject(obj) {
  if (!obj || typeof obj !== 'object') return {};
  try {
    return JSON.parse(JSON.stringify(obj));
  } catch {
    return Object.assign({}, obj);
  }
}

function parseTimestamp(val) {
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) return val;
  if (typeof val === 'string' && val) {
    const parsed = Date.parse(val);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return 0;
}

function safeJsonParse(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function getNativeBridges() {
  const bridges = [];
  if (typeof window === 'undefined') return bridges;
  try {
    if (
      window.AndroidStorage &&
      typeof window.AndroidStorage.getItem === 'function' &&
      typeof window.AndroidStorage.setItem === 'function'
    ) {
      bridges.push(window.AndroidStorage);
    }
  } catch {
    // ignore restricted host bridge access
  }
  try {
    if (
      window.GamesParkStorage &&
      window.GamesParkStorage !== window.AndroidStorage &&
      typeof window.GamesParkStorage.getItem === 'function' &&
      typeof window.GamesParkStorage.setItem === 'function'
    ) {
      bridges.push(window.GamesParkStorage);
    }
  } catch {
    // ignore restricted host bridge access
  }
  return bridges;
}

function openCacheDb() {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined' || !indexedDB || typeof indexedDB.open !== 'function') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        try {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE, { keyPath: 'key' });
          }
        } catch {
          // ignore schema upgrade issues
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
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
        tx.oncomplete = () => {
          try { db.close(); } catch {}
        };
        tx.onabort = () => {
          try { db.close(); } catch {}
          resolve(null);
        };
      } catch {
        try { db.close(); } catch {}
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
        if (store.keyPath) {
          store.put(record);
        } else {
          store.put(record, record.key);
        }
        tx.oncomplete = () => {
          try { db.close(); } catch {}
          resolve(true);
        };
        tx.onerror = () => {
          try { db.close(); } catch {}
          resolve(false);
        };
        tx.onabort = () => {
          try { db.close(); } catch {}
          resolve(false);
        };
      } catch {
        try { db.close(); } catch {}
        resolve(false);
      }
    });
  });
}

function extractIdbData(record) {
  if (!record) return null;
  if (typeof record === 'string') return safeJsonParse(record);
  if (typeof record !== 'object') return null;
  if (record.data && typeof record.data === 'object') return record.data;
  if (typeof record.data === 'string') return safeJsonParse(record.data);
  if (typeof record.raw === 'string') return safeJsonParse(record.raw);
  if (typeof record.value === 'string') return safeJsonParse(record.value);
  if (record.value && typeof record.value === 'object') return record.value;
  return record;
}

function hasHigherProgress(candidate, current) {
  if (!candidate || typeof candidate !== 'object') return false;
  if (!current || typeof current !== 'object') return true;
  if (Boolean(candidate.cleared) && !Boolean(current.cleared)) return true;
  for (let i = 0; i < MONOTONIC_NUMERIC_FIELDS.length; i++) {
    const field = MONOTONIC_NUMERIC_FIELDS[i];
    const cVal = Number(candidate[field]);
    const curVal = Number(current[field]);
    if (Number.isFinite(cVal) && (!Number.isFinite(curVal) || cVal > curVal)) {
      return true;
    }
  }
  return false;
}

function hasMeaningfulData(data) {
  if (!data || typeof data !== 'object') return false;
  return Boolean(
    data.cleared ||
    (Number(data.bestScore) || 0) > 0 ||
    (Number(data.stage) || 1) > 1 ||
    (Number(data.currentStage) || 1) > 1 ||
    (Number(data.plays) || 0) > 0 ||
    (Number(data.bestDistance) || 0) > 0 ||
    Boolean(data.lastPlayed)
  );
}

function mergeRecords(primary, secondary) {
  const merged = Object.assign({}, secondary || {}, primary || {});
  merged.cleared = Boolean((primary && primary.cleared) || (secondary && secondary.cleared));
  for (let i = 0; i < MONOTONIC_NUMERIC_FIELDS.length; i++) {
    const field = MONOTONIC_NUMERIC_FIELDS[i];
    const hasP = primary && Object.prototype.hasOwnProperty.call(primary, field) && Number.isFinite(Number(primary[field]));
    const hasS = secondary && Object.prototype.hasOwnProperty.call(secondary, field) && Number.isFinite(Number(secondary[field]));
    if (hasP || hasS) {
      merged[field] = Math.max(hasP ? Number(primary[field]) : 0, hasS ? Number(secondary[field]) : 0);
    }
  }
  return merged;
}

export function createGameStorage({ gameId, key, defaults = {}, normalize } = {}) {
  const baseDefaults = cloneObject(defaults);
  let hadLocalOnBoot = false;
  let savedThisSession = false;
  let localUpdatedAt = 0;
  let cached = null;

  function normalizeSafe(raw) {
    const fallback = cloneObject(baseDefaults);
    if (!raw || typeof raw !== 'object') {
      return typeof normalize === 'function' ? normalize(fallback, fallback) : fallback;
    }
    if (typeof normalize === 'function') {
      try {
        return normalize(raw, fallback);
      } catch {
        return fallback;
      }
    }
    return Object.assign(fallback, raw);
  }

  function readLocalRaw() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch {
      // ignore restricted localStorage
    }
    return null;
  }

  function writeLocalRaw(serialized) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, serialized);
        return true;
      }
    } catch {
      // ignore quota or private mode failures
    }
    return false;
  }

  function readNativeRaw() {
    const bridges = getNativeBridges();
    for (let i = 0; i < bridges.length; i++) {
      try {
        const val = bridges[i].getItem(key);
        if (typeof val === 'string' && val.trim()) return val;
      } catch {
        // ignore native bridge read failures
      }
    }
    return null;
  }

  function writeNativeRaw(serialized) {
    const bridges = getNativeBridges();
    for (let i = 0; i < bridges.length; i++) {
      try {
        bridges[i].setItem(key, serialized);
      } catch {
        // ignore native bridge write failures
      }
    }
  }

  function postParentSync(data) {
    try {
      if (
        typeof window !== 'undefined' &&
        window.parent &&
        window.parent !== window &&
        typeof window.parent.postMessage === 'function'
      ) {
        window.parent.postMessage(
          {
            type: 'GAMESPARK_STATS_UPDATE',
            gameId,
            key,
            stats: cloneObject(data),
          },
          '*',
        );
      }
    } catch {
      // ignore cross-origin postMessage restrictions
    }
  }

  function load() {
    const localRaw = readLocalRaw();
    const localParsed = safeJsonParse(localRaw);
    hadLocalOnBoot = Boolean(localParsed);

    const nativeRaw = readNativeRaw();
    const nativeParsed = safeJsonParse(nativeRaw);

    let chosen = null;
    let shouldRestoreLocal = false;

    if (localParsed && nativeParsed) {
      const lNorm = normalizeSafe(localParsed);
      const nNorm = normalizeSafe(nativeParsed);
      const lTime = parseTimestamp(lNorm.lastPlayed);
      const nTime = parseTimestamp(nNorm.lastPlayed);
      if (nTime > lTime || hasHigherProgress(nNorm, lNorm)) {
        chosen = normalizeSafe(nTime >= lTime ? mergeRecords(nNorm, lNorm) : mergeRecords(lNorm, nNorm));
        shouldRestoreLocal = true;
      } else {
        chosen = lNorm;
      }
    } else if (localParsed) {
      chosen = normalizeSafe(localParsed);
    } else if (nativeParsed) {
      chosen = normalizeSafe(nativeParsed);
      shouldRestoreLocal = true;
    } else {
      chosen = normalizeSafe(null);
    }

    cached = chosen;
    localUpdatedAt = parseTimestamp(chosen.lastPlayed);

    if (shouldRestoreLocal) {
      const serialized = JSON.stringify(chosen);
      writeLocalRaw(serialized);
    }

    return cloneObject(chosen);
  }

  function save(data, opts = {}) {
    const normalized = normalizeSafe(data);
    cached = cloneObject(normalized);
    savedThisSession = true;
    const now = Date.now();
    localUpdatedAt = Math.max(now, parseTimestamp(normalized.lastPlayed));

    const serialized = JSON.stringify(normalized);
    writeLocalRaw(serialized);
    writeNativeRaw(serialized);
    postParentSync(normalized);

    if (!opts.skipIdb) {
      idbPutRecord({
        key,
        gameId,
        data: cloneObject(normalized),
        updatedAt: localUpdatedAt,
      });
    }

    return cloneObject(normalized);
  }

  function patch(partialOrFn) {
    const base = cached ? cloneObject(cached) : load();
    const next = typeof partialOrFn === 'function'
      ? partialOrFn(base)
      : Object.assign(base, partialOrFn || {});
    return save(next);
  }

  function getCached() {
    if (!cached) return load();
    return cloneObject(cached);
  }

  function hydrate(onRecovered) {
    const currentBefore = cached ? cloneObject(cached) : load();

    return idbGetRecord(key).then((record) => {
      const current = cached ? cloneObject(cached) : currentBefore;

      const extracted = extractIdbData(record);
      if (!extracted || typeof extracted !== 'object') {
        // Mirror existing local/native save into IndexedDB for future durability
        if (hasMeaningfulData(current)) {
          idbPutRecord({
            key,
            gameId,
            data: cloneObject(current),
            updatedAt: localUpdatedAt || Date.now(),
          });
          postParentSync(current);
        }
        return current;
      }

      const idbData = normalizeSafe(extracted);
      const idbTime = Math.max(
        parseTimestamp(record && typeof record === 'object' ? record.updatedAt : 0),
        parseTimestamp(idbData.lastPlayed),
      );
      const curTime = Math.max(localUpdatedAt, parseTimestamp(current.lastPlayed));
      const idbHasHigher = hasHigherProgress(idbData, current);
      const idbIsFresher = idbTime > curTime;
      const localWasEmpty = !hadLocalOnBoot && !savedThisSession && hasMeaningfulData(idbData);

      if (localWasEmpty || idbIsFresher || idbHasHigher) {
        const merged = (localWasEmpty || (idbIsFresher && !savedThisSession))
          ? normalizeSafe(mergeRecords(idbData, current))
          : normalizeSafe(mergeRecords(current, idbData));

        const changed = JSON.stringify(merged) !== JSON.stringify(current) || localWasEmpty;
        cached = cloneObject(merged);
        localUpdatedAt = Math.max(curTime, idbTime, Date.now());

        const serialized = JSON.stringify(merged);
        writeLocalRaw(serialized);
        writeNativeRaw(serialized);
        postParentSync(merged);

        if (changed && typeof onRecovered === 'function') {
          try {
            onRecovered(cloneObject(merged));
          } catch {
            // ignore caller recovery callback errors
          }
        }
        return cloneObject(merged);
      }

      // Local is strictly newer or higher; keep IndexedDB mirrored up to date
      if (hasMeaningfulData(current)) {
        if (curTime > idbTime || hasHigherProgress(current, idbData)) {
          idbPutRecord({
            key,
            gameId,
            data: cloneObject(current),
            updatedAt: curTime || Date.now(),
          });
        }
        postParentSync(current);
      }
      return current;
    });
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
        // ignore flush errors during teardown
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
    gameId,
    key,
    load,
    save,
    patch,
    getCached,
    hydrate,
    attachLifecycleFlush,
  };
}
