// GamesPark Self-Contained Multi-Layer Persistence Helper
// Layer 1 (sync): localStorage under `key`
// Layer 2 (async durable mirror): IndexedDB `gamespark_cache_v1` / store `saves`
// Layer 3 (optional native Android APK bridge): window.GamesParkStorage / window.AndroidStorage
// Layer 4 (real-time Hub iframe sync): window.parent.postMessage('GAMESPARK_STATS_UPDATE')

const IDB_NAME = 'gamespark_cache_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'saves';

function cloneJson(value) {
  if (value === null || value === undefined) return value;
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return value;
  }
}

function safeParseJson(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function getLocalStorageSafe() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Restricted WebView / sandboxed iframe
  }
  return null;
}

function getWindowSafe() {
  return typeof window !== 'undefined' ? window : null;
}

function getDocumentSafe() {
  return typeof document !== 'undefined' ? document : null;
}

function getIndexedDbSafe() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.indexedDB) {
      return globalThis.indexedDB;
    }
  } catch {
    // Restricted WebView / private mode
  }
  return null;
}

function readLocalRaw(storageKey) {
  const ls = getLocalStorageSafe();
  if (!ls) return null;
  try {
    return ls.getItem(storageKey);
  } catch {
    return null;
  }
}

function writeLocalRaw(storageKey, serialized) {
  const ls = getLocalStorageSafe();
  if (!ls) return false;
  try {
    ls.setItem(storageKey, serialized);
    return true;
  } catch {
    return false;
  }
}

function getNativeBridges() {
  const win = getWindowSafe();
  if (!win) return [];
  const bridges = [];
  try {
    if (win.GamesParkStorage && typeof win.GamesParkStorage === 'object') {
      bridges.push(win.GamesParkStorage);
    }
  } catch {
    // ignore
  }
  try {
    if (
      win.AndroidStorage &&
      typeof win.AndroidStorage === 'object' &&
      !bridges.includes(win.AndroidStorage)
    ) {
      bridges.push(win.AndroidStorage);
    }
  } catch {
    // ignore
  }
  return bridges;
}

function readNativeRaw(storageKey) {
  const bridges = getNativeBridges();
  for (let i = 0; i < bridges.length; i++) {
    try {
      if (typeof bridges[i].getItem === 'function') {
        const val = bridges[i].getItem(storageKey);
        if (typeof val === 'string' && val.length > 0) {
          return val;
        }
      }
    } catch {
      // ignore bridge errors
    }
  }
  return null;
}

function writeNativeRaw(storageKey, serialized) {
  const bridges = getNativeBridges();
  let wrote = false;
  for (let i = 0; i < bridges.length; i++) {
    try {
      if (typeof bridges[i].setItem === 'function') {
        bridges[i].setItem(storageKey, serialized);
        wrote = true;
      }
    } catch {
      // ignore bridge errors
    }
  }
  return wrote;
}

let cachedDbPromise = null;
let cachedIdbRef = null;

function openCacheDb() {
  const idb = getIndexedDbSafe();
  if (!idb) return Promise.resolve(null);
  if (cachedDbPromise && cachedIdbRef === idb) return cachedDbPromise;

  cachedIdbRef = idb;
  cachedDbPromise = new Promise((resolve) => {
    try {
      const req = idb.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        try {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE, { keyPath: 'key' });
          }
        } catch {
          // ignore
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          try { db.close(); } catch {}
          cachedDbPromise = null;
        };
        db.onclose = () => {
          cachedDbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        cachedDbPromise = null;
        resolve(null);
      };
      req.onblocked = () => {
        cachedDbPromise = null;
        resolve(null);
      };
    } catch {
      cachedDbPromise = null;
      resolve(null);
    }
  });

  return cachedDbPromise;
}

async function idbGetRecord(storageKey) {
  const db = await openCacheDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(storageKey);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPutRecord(record) {
  const db = await openCacheDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.keyPath ? store.put(record) : store.put(record, record.key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

function extractRecordPayload(record) {
  if (record === null || record === undefined) return null;
  if (typeof record === 'string') {
    const parsed = safeParseJson(record);
    return parsed ? { data: parsed, updatedAt: Math.max(0, Number(parsed.lastPlayed) || 0) } : null;
  }
  if (typeof record === 'object') {
    const updatedAt = Math.max(0, Number(record.updatedAt || record.ts || record.timestamp || 0) || 0);
    if (record.data && typeof record.data === 'object') {
      return { data: record.data, updatedAt };
    }
    if (typeof record.raw === 'string') {
      const parsed = safeParseJson(record.raw);
      if (parsed) return { data: parsed, updatedAt: Math.max(updatedAt, Number(parsed.lastPlayed) || 0) };
    }
    if (typeof record.value === 'string') {
      const parsed = safeParseJson(record.value);
      if (parsed) return { data: parsed, updatedAt: Math.max(updatedAt, Number(parsed.lastPlayed) || 0) };
    }
    if (record.value && typeof record.value === 'object') {
      return { data: record.value, updatedAt };
    }
  }
  return null;
}

function extractProgressMetrics(d) {
  if (!d || typeof d !== 'object') {
    return {
      bestScore: 0,
      plays: 0,
      clearedCount: 0,
      stage: 0,
      lastPlayed: 0,
      inProgress: false,
      extras: 0,
    };
  }
  const bestScore = Math.max(
    0,
    Number(d.bestScore) || 0,
    Number(d.bestSquare) || 0,
    Number(d.bestHex) || 0,
    Number(d.endlessBest) || 0
  );
  const plays = Math.max(0, Number(d.plays) || 0, Number(d.gamesPlayed) || 0);
  const clearedArrLen = Array.isArray(d.cleared)
    ? d.cleared.length
    : Array.isArray(d.clearedLevels)
      ? d.clearedLevels.length
      : 0;
  const clearedCount = Math.max(0, Number(d.clearedCount) || 0, clearedArrLen);
  const stage = Math.max(
    0,
    Number(d.stage) || 0,
    Number(d.bestWave) || 0,
    Number(d.maxLevel) || 0,
    Number(d.level) || 0,
    Number(d.currentStage) || 0
  );
  const lastPlayed = Math.max(0, Number(d.lastPlayed) || 0);
  const inProgress = Boolean(d.inProgress);
  const extras = Math.max(
    0,
    Number(d.totalArrows) || 0,
    Number(d.totalDestroyed) || 0
  );
  return { bestScore, plays, clearedCount, stage, lastPlayed, inProgress, extras };
}

function isCandidateRicherOrFresher(candidate, current, { hadLocal, hasExplicitSave, candidateUpdatedAt = 0 }) {
  if (!candidate || typeof candidate !== 'object') return false;
  if (!hadLocal && !hasExplicitSave) return true;

  const c = extractProgressMetrics(candidate);
  const cur = extractProgressMetrics(current);

  if (c.bestScore > cur.bestScore) return true;
  if (c.clearedCount > cur.clearedCount) return true;
  if (c.plays > cur.plays) return true;
  if (c.stage > cur.stage) return true;
  if (c.extras > cur.extras) return true;
  if (c.lastPlayed > cur.lastPlayed) return true;
  if (cur.lastPlayed > 0 && candidateUpdatedAt > cur.lastPlayed) return true;
  if (!hasExplicitSave && c.inProgress && !cur.inProgress) return true;
  return false;
}

function defaultMergeSaves(current, candidate, { hadLocal, hasExplicitSave, candidateUpdatedAt = 0 }) {
  const c = extractProgressMetrics(candidate);
  const cur = extractProgressMetrics(current);
  const candTs = Math.max(c.lastPlayed, Number(candidateUpdatedAt) || 0);
  const curTs = cur.lastPlayed;

  const preferCandidate =
    (!hadLocal && !hasExplicitSave) ||
    c.lastPlayed > cur.lastPlayed ||
    (curTs > 0 && candTs > curTs && !hasExplicitSave) ||
    (cur.lastPlayed === 0 && (c.bestScore > cur.bestScore || c.plays > cur.plays || c.clearedCount > cur.clearedCount || c.inProgress));

  const base = cloneJson(preferCandidate ? candidate : current);
  const other = preferCandidate ? current : candidate;

  if (!base || typeof base !== 'object' || !other || typeof other !== 'object') {
    return base || other;
  }

  // Monotonic numeric high-water marks
  const maxFields = [
    'bestScore',
    'bestSquare',
    'bestHex',
    'endlessBest',
    'plays',
    'gamesPlayed',
    'stage',
    'bestWave',
    'maxLevel',
    'level',
    'clearedCount',
    'totalArrows',
    'totalDestroyed',
    'bestStreak',
    'lastPlayed',
  ];
  for (let i = 0; i < maxFields.length; i++) {
    const f = maxFields[i];
    if (typeof base[f] === 'number' && typeof other[f] === 'number') {
      base[f] = Math.max(base[f], other[f]);
    }
  }

  // Boolean OR for permanent clear flags
  if (typeof base.cleared === 'boolean' && typeof other.cleared === 'boolean') {
    base.cleared = base.cleared || other.cleared;
  }

  // Array unions for cleared stage lists & unlocked skins
  if (Array.isArray(base.cleared) && Array.isArray(other.cleared)) {
    base.cleared = Array.from(new Set([...base.cleared, ...other.cleared])).sort((a, b) => a - b);
  }
  if (Array.isArray(base.clearedLevels) && Array.isArray(other.clearedLevels)) {
    base.clearedLevels = Array.from(new Set([...base.clearedLevels, ...other.clearedLevels])).sort((a, b) => a - b);
  }
  if (Array.isArray(base.unlockedSkins) && Array.isArray(other.unlockedSkins)) {
    base.unlockedSkins = Array.from(new Set([...base.unlockedSkins, ...other.unlockedSkins]));
  }

  // Map high-water marks (stars & per-stage bestScores)
  if (base.stars && typeof base.stars === 'object' && other.stars && typeof other.stars === 'object') {
    for (const [k, v] of Object.entries(other.stars)) {
      base.stars[k] = Math.max(Number(base.stars[k]) || 0, Number(v) || 0);
    }
  }
  if (base.bestScores && typeof base.bestScores === 'object' && other.bestScores && typeof other.bestScores === 'object') {
    for (const [k, v] of Object.entries(other.bestScores)) {
      base.bestScores[k] = Math.max(Number(base.bestScores[k]) || 0, Number(v) || 0);
    }
  }

  return base;
}

export function createGameStorage({ gameId, key, defaults, normalize, merge } = {}) {
  const defaultObj = cloneJson(defaults || {});
  const normalizeFn = (raw) => {
    const base = raw && typeof raw === 'object' ? raw : {};
    const out = typeof normalize === 'function' ? normalize(base, cloneJson(defaultObj)) : { ...cloneJson(defaultObj), ...base };
    return cloneJson(out);
  };

  let hadLocalAtBoot = false;
  let hasExplicitSave = false;
  let memoryCache = null;
  let throttleTimer = null;
  let pendingGetter = null;

  function notifyParent(data) {
    const win = getWindowSafe();
    if (!win) return;
    try {
      if (win.parent && win.parent !== win && typeof win.parent.postMessage === 'function') {
        win.parent.postMessage(
          {
            type: 'GAMESPARK_STATS_UPDATE',
            gameId,
            key,
            stats: cloneJson(data),
          },
          '*'
        );
      }
    } catch {
      // ignore cross-origin postMessage restrictions
    }
  }

  function persistAllLayers(normalized, { mirrorIdb = true, emitParent = true } = {}) {
    memoryCache = cloneJson(normalized);
    let serialized = '';
    try {
      serialized = JSON.stringify(memoryCache);
    } catch {
      return memoryCache;
    }

    // Layer 1 (sync): localStorage
    writeLocalRaw(key, serialized);

    // Layer 3 (sync optional): Native Android APK WebView bridge
    writeNativeRaw(key, serialized);

    // Layer 2 (async durable mirror): IndexedDB
    if (mirrorIdb) {
      const updatedAt = Math.max(Date.now(), Number(memoryCache?.lastPlayed) || 0);
      idbPutRecord({
        key,
        gameId,
        data: cloneJson(memoryCache),
        updatedAt,
      }).catch(() => {});
    }

    // Layer 4 (real-time Hub iframe sync)
    if (emitParent) {
      notifyParent(memoryCache);
    }

    return cloneJson(memoryCache);
  }

  function load() {
    const localRaw = readLocalRaw(key);
    const localParsed = safeParseJson(localRaw);
    const nativeRaw = readNativeRaw(key);
    const nativeParsed = safeParseJson(nativeRaw);

    hadLocalAtBoot = Boolean(localParsed);

    let chosen = null;
    if (localParsed && nativeParsed) {
      const normLocal = normalizeFn(localParsed);
      const normNative = normalizeFn(nativeParsed);
      if (isCandidateRicherOrFresher(normNative, normLocal, { hadLocal: true, hasExplicitSave: false })) {
        const merged = typeof merge === 'function'
          ? normalizeFn(merge(normLocal, normNative))
          : normalizeFn(defaultMergeSaves(normLocal, normNative, { hadLocal: true, hasExplicitSave: false }));
        chosen = merged;
        // Repair stale localStorage immediately from richer native bridge
        try {
          writeLocalRaw(key, JSON.stringify(chosen));
        } catch {
          // ignore
        }
      } else {
        chosen = normLocal;
      }
    } else if (localParsed) {
      chosen = normalizeFn(localParsed);
    } else if (nativeParsed) {
      chosen = normalizeFn(nativeParsed);
      try {
        writeLocalRaw(key, JSON.stringify(chosen));
      } catch {
        // ignore
      }
    } else if (memoryCache) {
      chosen = normalizeFn(memoryCache);
    } else {
      chosen = normalizeFn(defaultObj);
    }

    memoryCache = cloneJson(chosen);
    return cloneJson(chosen);
  }

  function save(data) {
    if (throttleTimer) {
      clearTimeout(throttleTimer);
      throttleTimer = null;
    }
    pendingGetter = null;
    hasExplicitSave = true;
    const normalized = normalizeFn(data);
    return persistAllLayers(normalized, { mirrorIdb: true, emitParent: true });
  }

  function saveThrottled(dataOrGetter, intervalMs = 1500) {
    pendingGetter = typeof dataOrGetter === 'function' ? dataOrGetter : () => dataOrGetter;
    if (throttleTimer) return;
    throttleTimer = setTimeout(() => {
      throttleTimer = null;
      const getter = pendingGetter;
      pendingGetter = null;
      if (getter) {
        const next = getter();
        if (next != null) save(next);
      }
    }, Math.max(150, Number(intervalMs) || 1500));
  }

  async function hydrate(onRecovered) {
    try {
      const record = await idbGetRecord(key);
      const extracted = extractRecordPayload(record);
      if (!extracted || !extracted.data || typeof extracted.data !== 'object') {
        return { recovered: false, data: cloneJson(memoryCache || load()) };
      }

      const current = memoryCache ? cloneJson(memoryCache) : load();
      const candidate = normalizeFn(extracted.data);
      const candidateUpdatedAt = Number(extracted.updatedAt) || 0;

      if (
        !isCandidateRicherOrFresher(candidate, current, {
          hadLocal: hadLocalAtBoot,
          hasExplicitSave,
          candidateUpdatedAt,
        })
      ) {
        return { recovered: false, data: current };
      }

      const recoveredData = typeof merge === 'function'
        ? normalizeFn(merge(current, candidate))
        : normalizeFn(
            defaultMergeSaves(current, candidate, {
              hadLocal: hadLocalAtBoot,
              hasExplicitSave,
              candidateUpdatedAt,
            })
          );

      persistAllLayers(recoveredData, { mirrorIdb: hadLocalAtBoot || hasExplicitSave, emitParent: true });
      if (typeof onRecovered === 'function') {
        try {
          onRecovered(cloneJson(recoveredData));
        } catch {
          // ignore UI callback errors
        }
      }
      return { recovered: true, data: cloneJson(recoveredData) };
    } catch {
      return { recovered: false, data: cloneJson(memoryCache || normalizeFn(defaultObj)) };
    }
  }

  function attachLifecycleFlush(getLatestData) {
    const win = getWindowSafe();
    const doc = getDocumentSafe();
    if (!win && !doc) return () => {};

    const flush = () => {
      try {
        if (throttleTimer) {
          clearTimeout(throttleTimer);
          throttleTimer = null;
        }
        pendingGetter = null;
        const latest = typeof getLatestData === 'function' ? getLatestData() : null;
        if (latest != null) {
          save(latest);
        }
      } catch {
        // ignore flush errors during teardown
      }
    };

    const onVisibility = () => {
      if (doc && doc.hidden) {
        flush();
      }
    };

    if (doc && typeof doc.addEventListener === 'function') {
      doc.addEventListener('visibilitychange', onVisibility);
    }
    if (win && typeof win.addEventListener === 'function') {
      win.addEventListener('pagehide', flush);
      win.addEventListener('beforeunload', flush);
    }

    return () => {
      if (doc && typeof doc.removeEventListener === 'function') {
        doc.removeEventListener('visibilitychange', onVisibility);
      }
      if (win && typeof win.removeEventListener === 'function') {
        win.removeEventListener('pagehide', flush);
        win.removeEventListener('beforeunload', flush);
      }
    };
  }

  function readRaw(extraKey) {
    const localVal = readLocalRaw(extraKey);
    if (typeof localVal === 'string' && localVal.length > 0) return localVal;
    return readNativeRaw(extraKey);
  }

  function writeRaw(extraKey, value) {
    const str = String(value);
    writeLocalRaw(extraKey, str);
    writeNativeRaw(extraKey, str);
  }

  return {
    load,
    save,
    saveThrottled,
    hydrate,
    attachLifecycleFlush,
    readRaw,
    writeRaw,
    getKey: () => key,
    getGameId: () => gameId,
  };
}
