// Standalone 4-Layer Persistence Module for GamesPark HTML5 + Android APK WebView Bundles
// Layer 1: Synchronous localStorage
// Layer 2: Asynchronous durable IndexedDB mirror (gamespark_cache_v1 / saves)
// Layer 3: Optional native Android WebView bridge (window.GamesParkStorage / window.AndroidStorage)
// Layer 4: Hub iframe postMessage stats sync (GAMESPARK_STATS_UPDATE)
// Plus automatic lifecycle flushing on visibilitychange (hidden), pagehide, and beforeunload.

const IDB_NAME = 'gamespark_cache_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'saves';

let sharedDbPromise = null;

function safeParseJson(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function cloneData(obj) {
  if (!obj || typeof obj !== 'object') return {};
  const copy = { ...obj };
  if (Array.isArray(obj.clearedStages)) copy.clearedStages = [...obj.clearedStages];
  if (Array.isArray(obj.clearedPages)) copy.clearedPages = [...obj.clearedPages];
  return copy;
}

function toFiniteNum(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function readLocalRaw(key) {
  try {
    if (typeof localStorage === 'undefined') return null;
    return safeParseJson(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function writeLocalRaw(key, serialized) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, serialized);
    return true;
  } catch {
    return false;
  }
}

function getNativeBridges() {
  if (typeof window === 'undefined') return [];
  const bridges = [];
  try {
    if (window.GamesParkStorage && typeof window.GamesParkStorage === 'object') {
      bridges.push(window.GamesParkStorage);
    }
    if (
      window.AndroidStorage &&
      typeof window.AndroidStorage === 'object' &&
      window.AndroidStorage !== window.GamesParkStorage
    ) {
      bridges.push(window.AndroidStorage);
    }
  } catch {
    // ignore restricted host object access
  }
  return bridges;
}

function readNativeRaw(key) {
  for (const bridge of getNativeBridges()) {
    try {
      if (typeof bridge.getItem === 'function') {
        const parsed = safeParseJson(bridge.getItem(key));
        if (parsed) return parsed;
      }
    } catch {
      // ignore native bridge read error
    }
  }
  return null;
}

function writeNativeRaw(key, serialized) {
  let wrote = false;
  for (const bridge of getNativeBridges()) {
    try {
      if (typeof bridge.setItem === 'function') {
        bridge.setItem(key, serialized);
        wrote = true;
      }
    } catch {
      // ignore native bridge write error
    }
  }
  return wrote;
}

function openDatabase() {
  if (typeof indexedDB === 'undefined' || !indexedDB) {
    return Promise.resolve(null);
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
          // ignore upgrade errors
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          try {
            db.close();
          } catch {
            // ignore
          }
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
        resolve(null);
      };
    } catch {
      sharedDbPromise = null;
      resolve(null);
    }
  });

  return sharedDbPromise;
}

async function idbGet(key) {
  const db = await openDatabase();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut(record) {
  const db = await openDatabase();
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
}

function hasMeaningfulProgress(data) {
  if (!data || typeof data !== 'object') return false;
  return Boolean(
    toFiniteNum(data.bestScore) > 0 ||
    toFiniteNum(data.stage, 1) > 1 ||
    toFiniteNum(data.currentStage, 1) > 1 ||
    data.cleared ||
    toFiniteNum(data.clearedCount) > 0 ||
    toFiniteNum(data.plays) > 0 ||
    toFiniteNum(data.lastScore) > 0 ||
    data.inProgress ||
    toFiniteNum(data.lastPlayed) > 0 ||
    (Array.isArray(data.clearedStages) && data.clearedStages.length > 0) ||
    (Array.isArray(data.clearedPages) && data.clearedPages.length > 0)
  );
}

function mergeMonotonic(current, incoming, currentTs, incomingTs) {
  const incomingIsFresher = incomingTs > currentTs;
  const base = incomingIsFresher ? { ...current, ...incoming } : { ...incoming, ...current };

  base.bestScore = Math.max(toFiniteNum(current.bestScore), toFiniteNum(incoming.bestScore));
  base.stage = Math.max(toFiniteNum(current.stage, 1), toFiniteNum(incoming.stage, 1));
  base.cleared = Boolean(current.cleared || incoming.cleared);
  base.clearedCount = Math.max(toFiniteNum(current.clearedCount), toFiniteNum(incoming.clearedCount));
  base.plays = Math.max(toFiniteNum(current.plays), toFiniteNum(incoming.plays));

  const latestTs = Math.max(toFiniteNum(current.lastPlayed), toFiniteNum(incoming.lastPlayed));
  base.lastPlayed = latestTs > 0 ? latestTs : null;

  if (Array.isArray(current.clearedStages) || Array.isArray(incoming.clearedStages)) {
    const combined = [
      ...(Array.isArray(current.clearedStages) ? current.clearedStages : []),
      ...(Array.isArray(incoming.clearedStages) ? incoming.clearedStages : []),
    ];
    base.clearedStages = [...new Set(combined)].sort((a, b) => a - b);
  }

  if (Array.isArray(current.clearedPages) || Array.isArray(incoming.clearedPages)) {
    const combined = [
      ...(Array.isArray(current.clearedPages) ? current.clearedPages : []),
      ...(Array.isArray(incoming.clearedPages) ? incoming.clearedPages : []),
    ];
    base.clearedPages = [...new Set(combined)].sort((a, b) => a - b);
  }

  return base;
}

export function createGameStorage({ gameId, key, defaults = {}, normalize } = {}) {
  function applyNormalize(raw) {
    const input = raw && typeof raw === 'object' ? raw : {};
    if (typeof normalize === 'function') {
      return cloneData(normalize(input));
    }
    return cloneData({ ...defaults, ...input });
  }

  let currentData = applyNormalize(null);
  let hasStoredRecord = false;
  let lastLocalWriteAt = 0;
  let lastMirroredJson = '';

  function notifyParent(data) {
    try {
      if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
        window.parent.postMessage(
          {
            type: 'GAMESPARK_STATS_UPDATE',
            gameId,
            key,
            stats: cloneData(data),
          },
          '*'
        );
      }
    } catch {
      // ignore cross-origin or detached parent errors
    }
  }

  function load() {
    const localRaw = readLocalRaw(key);
    const nativeRaw = readNativeRaw(key);

    if (!localRaw && !nativeRaw) {
      hasStoredRecord = false;
      currentData = applyNormalize(null);
      return cloneData(currentData);
    }

    hasStoredRecord = true;

    if (localRaw && !nativeRaw) {
      currentData = applyNormalize(localRaw);
      lastLocalWriteAt = toFiniteNum(currentData.lastPlayed);
      return cloneData(currentData);
    }

    if (!localRaw && nativeRaw) {
      currentData = applyNormalize(nativeRaw);
      lastLocalWriteAt = toFiniteNum(currentData.lastPlayed);
      const serialized = JSON.stringify(currentData);
      writeLocalRaw(key, serialized);
      return cloneData(currentData);
    }

    const normLocal = applyNormalize(localRaw);
    const normNative = applyNormalize(nativeRaw);
    const merged = applyNormalize(
      mergeMonotonic(
        normLocal,
        normNative,
        toFiniteNum(normLocal.lastPlayed),
        toFiniteNum(normNative.lastPlayed)
      )
    );
    currentData = merged;
    lastLocalWriteAt = toFiniteNum(merged.lastPlayed);

    const mergedJson = JSON.stringify(merged);
    if (mergedJson !== JSON.stringify(normLocal)) {
      writeLocalRaw(key, mergedJson);
    }
    return cloneData(currentData);
  }

  function save(data, { mirrorIdb = true, notify = true } = {}) {
    const normalized = applyNormalize(data);
    const serialized = JSON.stringify(normalized);
    const updatedAt = Math.max(Date.now(), toFiniteNum(normalized.lastPlayed));

    currentData = cloneData(normalized);
    hasStoredRecord = true;
    lastLocalWriteAt = updatedAt;

    writeLocalRaw(key, serialized);
    writeNativeRaw(key, serialized);

    if (serialized !== lastMirroredJson) {
      lastMirroredJson = serialized;
      if (notify) notifyParent(normalized);
      if (mirrorIdb) {
        void idbPut({
          key,
          gameId,
          data: normalized,
          updatedAt,
        });
      }
    }

    return cloneData(normalized);
  }

  async function hydrate(onRecovered) {
    const [idbRecord] = await Promise.all([idbGet(key)]);
    const nativeRaw = readNativeRaw(key);

    let candidateRaw = null;
    let candidateTs = 0;

    if (idbRecord && idbRecord.data && typeof idbRecord.data === 'object') {
      candidateRaw = idbRecord.data;
      candidateTs = Math.max(
        toFiniteNum(idbRecord.updatedAt),
        toFiniteNum(idbRecord.data.lastPlayed)
      );
    }

    if (nativeRaw) {
      const nativeTs = toFiniteNum(nativeRaw.lastPlayed);
      if (!candidateRaw) {
        candidateRaw = nativeRaw;
        candidateTs = nativeTs;
      } else {
        candidateRaw = mergeMonotonic(
          applyNormalize(candidateRaw),
          applyNormalize(nativeRaw),
          candidateTs,
          nativeTs
        );
        candidateTs = Math.max(candidateTs, nativeTs);
      }
    }

    if (!candidateRaw) {
      if (hasStoredRecord && hasMeaningfulProgress(currentData)) {
        const serialized = JSON.stringify(currentData);
        lastMirroredJson = serialized;
        notifyParent(currentData);
        void idbPut({
          key,
          gameId,
          data: cloneData(currentData),
          updatedAt: Math.max(lastLocalWriteAt, toFiniteNum(currentData.lastPlayed), Date.now()),
        });
      }
      return { recovered: false, data: cloneData(currentData) };
    }

    const normalizedCandidate = applyNormalize(candidateRaw);
    const candidateJson = JSON.stringify(normalizedCandidate);

    if (!hasStoredRecord) {
      currentData = cloneData(normalizedCandidate);
      hasStoredRecord = true;
      lastLocalWriteAt = Math.max(candidateTs, toFiniteNum(normalizedCandidate.lastPlayed));
      lastMirroredJson = candidateJson;
      writeLocalRaw(key, candidateJson);
      writeNativeRaw(key, candidateJson);
      notifyParent(normalizedCandidate);
      if (typeof onRecovered === 'function') {
        try {
          onRecovered(cloneData(normalizedCandidate));
        } catch {
          // ignore callback errors
        }
      }
      return { recovered: true, data: cloneData(normalizedCandidate) };
    }

    const currentTs = Math.max(lastLocalWriteAt, toFiniteNum(currentData.lastPlayed));
    const currentJson = JSON.stringify(currentData);
    const merged = applyNormalize(
      mergeMonotonic(currentData, normalizedCandidate, currentTs, candidateTs)
    );
    const mergedJson = JSON.stringify(merged);

    if (mergedJson !== currentJson) {
      currentData = cloneData(merged);
      lastLocalWriteAt = Math.max(currentTs, candidateTs, toFiniteNum(merged.lastPlayed));
      lastMirroredJson = mergedJson;
      writeLocalRaw(key, mergedJson);
      writeNativeRaw(key, mergedJson);
      notifyParent(merged);
      if (mergedJson !== candidateJson) {
        void idbPut({
          key,
          gameId,
          data: cloneData(merged),
          updatedAt: Math.max(lastLocalWriteAt, Date.now()),
        });
      }
      if (typeof onRecovered === 'function') {
        try {
          onRecovered(cloneData(merged));
        } catch {
          // ignore callback errors
        }
      }
      return { recovered: true, data: cloneData(merged) };
    }

    if (currentJson !== candidateJson && hasMeaningfulProgress(currentData)) {
      lastMirroredJson = currentJson;
      void idbPut({
        key,
        gameId,
        data: cloneData(currentData),
        updatedAt: Math.max(lastLocalWriteAt, Date.now()),
      });
    } else if (hasMeaningfulProgress(currentData) && lastMirroredJson !== currentJson) {
      lastMirroredJson = currentJson;
      notifyParent(currentData);
    }

    return { recovered: false, data: cloneData(currentData) };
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
        // ignore lifecycle flush errors
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) flush();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', flush);
    };
  }

  return {
    gameId,
    key,
    load,
    save,
    hydrate,
    notifyParent,
    attachLifecycleFlush,
  };
}
