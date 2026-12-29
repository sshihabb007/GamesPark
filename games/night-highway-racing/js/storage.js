const IDB_NAME = 'gamespark_cache_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'saves';

export const SAVE_KEY = 'gamespark_night_highway_racing_save_v1';
export const GAME_ID = 'night-highway-racing';

const VALID_KITS = ['apex', 'cyber', 'phantom'];
const VALID_NEONS = ['cyan', 'magenta', 'emerald', 'amber'];
const VALID_PLATES = ['MEGH 07', 'TEZ 24', 'RAAT 11'];

let sharedDbPromise = null;

function openCacheDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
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
          return;
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onclose = () => {
          sharedDbPromise = null;
        };
        db.onversionchange = () => {
          try {
            db.close();
          } catch {
            sharedDbPromise = null;
          }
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

async function idbRead(key) {
  const db = await openCacheDb();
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

async function idbWrite(record) {
  const db = await openCacheDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const inlineKeyPath =
        typeof store.keyPath === 'string'
          ? store.keyPath
          : Array.isArray(store.keyPath)
            ? store.keyPath[0]
            : null;
      const payload = inlineKeyPath ? { ...record, [inlineKeyPath]: record.key } : record;
      const req = inlineKeyPath ? store.put(payload) : store.put(payload, record.key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

function safeParseJson(raw) {
  if (raw == null || raw === '') return null;
  if (typeof raw === 'object') return raw;
  if (typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function extractIdbPayload(record) {
  if (record == null) return null;
  if (typeof record === 'string') {
    const parsed = safeParseJson(record);
    return parsed ? { data: parsed, updatedAt: Number(parsed.lastPlayed) || 0 } : null;
  }
  if (typeof record !== 'object') return null;
  const updatedAt = Math.max(0, Number(record.updatedAt || record.timestamp || 0) || 0);
  if (record.data !== undefined && record.data !== null) {
    const parsed = safeParseJson(record.data);
    if (parsed) return { data: parsed, updatedAt: Math.max(updatedAt, Number(parsed.lastPlayed) || 0) };
  }
  if (record.raw !== undefined && record.raw !== null) {
    const parsed = safeParseJson(record.raw);
    if (parsed) return { data: parsed, updatedAt: Math.max(updatedAt, Number(parsed.lastPlayed) || 0) };
  }
  if (record.value !== undefined && record.value !== null) {
    const parsed = safeParseJson(record.value);
    if (parsed) return { data: parsed, updatedAt: Math.max(updatedAt, Number(parsed.lastPlayed) || 0) };
  }
  return { data: record, updatedAt: Math.max(updatedAt, Number(record.lastPlayed) || 0) };
}

function readLocalRaw(key) {
  try {
    if (typeof localStorage === 'undefined') return null;
    return safeParseJson(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function writeLocalRaw(key, json) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, json);
    return true;
  } catch {
    return false;
  }
}

function readNativeRaw(key) {
  if (typeof window === 'undefined') return null;
  const bridges = [window.GamesParkStorage, window.AndroidStorage];
  for (const bridge of bridges) {
    if (!bridge || typeof bridge.getItem !== 'function') continue;
    try {
      const parsed = safeParseJson(bridge.getItem(key));
      if (parsed) return parsed;
    } catch {
      continue;
    }
  }
  return null;
}

function writeNativeRaw(key, json) {
  if (typeof window === 'undefined') return;
  const bridges = [window.GamesParkStorage, window.AndroidStorage];
  for (const bridge of bridges) {
    if (!bridge || typeof bridge.setItem !== 'function') continue;
    try {
      bridge.setItem(key, json);
    } catch {
      continue;
    }
  }
}

function postStatsToParent(gameId, key, stats) {
  if (typeof window === 'undefined') return;
  try {
    if (window.parent && window.parent !== window && typeof window.parent.postMessage === 'function') {
      window.parent.postMessage(
        {
          type: 'GAMESPARK_STATS_UPDATE',
          gameId,
          key,
          stats,
        },
        '*'
      );
    }
  } catch {
    return;
  }
}

function hasHigherProgress(candidate, baseline) {
  if (!candidate || !baseline) return false;
  if ((Number(candidate.bestScore) || 0) > (Number(baseline.bestScore) || 0)) return true;
  if ((Number(candidate.stage) || 1) > (Number(baseline.stage) || 1)) return true;
  if (Boolean(candidate.cleared) && !Boolean(baseline.cleared)) return true;
  if ((Number(candidate.clearedCount) || 0) > (Number(baseline.clearedCount) || 0)) return true;
  if ((Number(candidate.plays) || 0) > (Number(baseline.plays) || 0)) return true;
  if ((Number(candidate.bestSpeedKmh) || 0) > (Number(baseline.bestSpeedKmh) || 0)) return true;
  if ((Number(candidate.bestDistanceM) || 0) > (Number(baseline.bestDistanceM) || 0)) return true;
  return false;
}

function isNewerRecord(candidate, candidateUpdatedAt, baseline, baselineUpdatedAt) {
  const cTime = Math.max(Number(candidateUpdatedAt) || 0, Number(candidate?.lastPlayed) || 0);
  const bTime = Math.max(Number(baselineUpdatedAt) || 0, Number(baseline?.lastPlayed) || 0);
  if (cTime > bTime) return true;
  if (cTime === bTime && hasHigherProgress(candidate, baseline)) return true;
  return false;
}

function mergeNormalized(base, incoming, normalizeFn, preferIncomingSession) {
  const sessionSrc = preferIncomingSession ? incoming : base;
  const baseCircuits = Array.isArray(base.circuitsCleared) ? base.circuitsCleared : [];
  const inCircuits = Array.isArray(incoming.circuitsCleared) ? incoming.circuitsCleared : [];
  const circuitsSet = new Set([...baseCircuits, ...inCircuits]);
  const merged = {
    ...base,
    ...sessionSrc,
    bestScore: Math.max(Number(base.bestScore) || 0, Number(incoming.bestScore) || 0),
    stage: Math.max(Number(base.stage) || 1, Number(incoming.stage) || 1),
    cleared: Boolean(base.cleared || incoming.cleared),
    clearedCount: Math.max(
      Number(base.clearedCount) || 0,
      Number(incoming.clearedCount) || 0,
      circuitsSet.size
    ),
    circuitsCleared: Array.from(circuitsSet),
    plays: Math.max(Number(base.plays) || 0, Number(incoming.plays) || 0),
    bestSpeedKmh: Math.max(Number(base.bestSpeedKmh) || 0, Number(incoming.bestSpeedKmh) || 0),
    bestDistanceM: Math.max(Number(base.bestDistanceM) || 0, Number(incoming.bestDistanceM) || 0),
    bestCombo: Math.max(Number(base.bestCombo) || 0, Number(incoming.bestCombo) || 0),
    totalNearMisses: Math.max(Number(base.totalNearMisses) || 0, Number(incoming.totalNearMisses) || 0),
    lastPlayed: Math.max(Number(base.lastPlayed) || 0, Number(incoming.lastPlayed) || 0),
  };
  return normalizeFn(merged);
}

export function createGameStorage({ gameId = GAME_ID, key = SAVE_KEY, defaults = {}, normalize } = {}) {
  const applyNormalize = (raw) => {
    const input = raw && typeof raw === 'object' ? raw : {};
    if (typeof normalize === 'function') {
      return normalize(input);
    }
    return { ...defaults, ...input };
  };

  let currentData = applyNormalize(defaults);
  let hasSavedInSession = false;
  let lastLocalUpdatedAt = 0;
  let hadLocalAtBoot = false;
  let detachLifecycle = null;

  function load() {
    const localRaw = readLocalRaw(key);
    const nativeRaw = readNativeRaw(key);
    hadLocalAtBoot = Boolean(localRaw);

    let resolved;
    if (localRaw && nativeRaw) {
      const localNorm = applyNormalize(localRaw);
      const nativeNorm = applyNormalize(nativeRaw);
      const preferNative = isNewerRecord(nativeNorm, nativeNorm.lastPlayed, localNorm, localNorm.lastPlayed);
      resolved = mergeNormalized(localNorm, nativeNorm, applyNormalize, preferNative);
      if (JSON.stringify(resolved) !== JSON.stringify(localNorm)) {
        writeLocalRaw(key, JSON.stringify(resolved));
      }
    } else if (localRaw) {
      resolved = applyNormalize(localRaw);
    } else if (nativeRaw) {
      resolved = applyNormalize(nativeRaw);
      writeLocalRaw(key, JSON.stringify(resolved));
    } else {
      resolved = applyNormalize(defaults);
    }

    currentData = resolved;
    lastLocalUpdatedAt = Number(resolved.lastPlayed) || 0;
    return { ...resolved };
  }

  function save(data) {
    const normalized = applyNormalize(data);
    currentData = normalized;
    hasSavedInSession = true;
    const updatedAt = Math.max(Date.now(), Number(normalized.lastPlayed) || 0);
    lastLocalUpdatedAt = updatedAt;

    const json = JSON.stringify(normalized);
    writeLocalRaw(key, json);
    writeNativeRaw(key, json);
    postStatsToParent(gameId, key, normalized);

    void idbWrite({
      key,
      gameId,
      data: normalized,
      updatedAt,
    });

    return { ...normalized };
  }

  async function hydrate(onRecovered) {
    const localRaw = readLocalRaw(key);
    const hadLocalNow = Boolean(localRaw);
    const baseline = localRaw ? applyNormalize(localRaw) : currentData;
    const baseUpdatedAt = Math.max(lastLocalUpdatedAt, Number(baseline.lastPlayed) || 0);

    const record = await idbRead(key);
    const extracted = extractIdbPayload(record);
    const idbRaw = extracted ? extracted.data : null;

    if (!idbRaw) {
      const hasMeaningful =
        hadLocalNow ||
        (Number(baseline.bestScore) || 0) > 0 ||
        (Number(baseline.plays) || 0) > 0 ||
        (Number(baseline.stage) || 1) > 1 ||
        Boolean(baseline.cleared);
      if (hasMeaningful) {
        const json = JSON.stringify(baseline);
        writeNativeRaw(key, json);
        postStatsToParent(gameId, key, baseline);
        void idbWrite({
          key,
          gameId,
          data: baseline,
          updatedAt: Math.max(Date.now(), baseUpdatedAt),
        });
      }
      return { ...baseline };
    }

    const idbNorm = applyNormalize(idbRaw);
    const idbUpdatedAt = Math.max(Number(extracted.updatedAt) || 0, Number(idbNorm.lastPlayed) || 0);

    const localMissing = !hadLocalNow && !hadLocalAtBoot && !hasSavedInSession;
    const idbIsNewer = !hasSavedInSession && isNewerRecord(idbNorm, idbUpdatedAt, baseline, baseUpdatedAt);
    const idbIsHigher = hasHigherProgress(idbNorm, baseline);

    if (localMissing || idbIsNewer || idbIsHigher) {
      const recovered = localMissing
        ? idbNorm
        : mergeNormalized(baseline, idbNorm, applyNormalize, idbIsNewer);
      const changed = localMissing || JSON.stringify(recovered) !== JSON.stringify(baseline);

      currentData = recovered;
      lastLocalUpdatedAt = Math.max(baseUpdatedAt, idbUpdatedAt);

      const json = JSON.stringify(recovered);
      writeLocalRaw(key, json);
      writeNativeRaw(key, json);
      postStatsToParent(gameId, key, recovered);

      if (changed && typeof onRecovered === 'function') {
        try {
          onRecovered({ ...recovered });
        } catch {
          return { ...recovered };
        }
      }
      return { ...recovered };
    }

    if (baseUpdatedAt > idbUpdatedAt || hasHigherProgress(baseline, idbNorm)) {
      void idbWrite({
        key,
        gameId,
        data: baseline,
        updatedAt: Math.max(Date.now(), baseUpdatedAt),
      });
    }
    if (hadLocalNow) {
      postStatsToParent(gameId, key, baseline);
    }
    return { ...baseline };
  }

  function attachLifecycleFlush(getLatestData) {
    if (typeof detachLifecycle === 'function') {
      detachLifecycle();
      detachLifecycle = null;
    }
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
        return;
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

    detachLifecycle = () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
    return detachLifecycle;
  }

  return {
    gameId,
    key,
    normalize: applyNormalize,
    load,
    save,
    hydrate,
    attachLifecycleFlush,
  };
}

export const DEFAULT_SAVE = Object.freeze({
  bestScore: 0,
  stage: 1,
  cleared: false,
  clearedCount: 0,
  circuitsCleared: [],
  plays: 0,
  bestSpeedKmh: 0,
  bestDistanceM: 0,
  bestCombo: 0,
  totalNearMisses: 0,
  selectedKit: 'apex',
  selectedNeon: 'cyan',
  selectedPlate: 'MEGH 07',
  selectedCircuit: 1,
  muted: false,
  lastPlayed: 0,
});

export function normalizeRacingSave(raw = {}) {
  const circuitsCleared = Array.isArray(raw.circuitsCleared)
    ? Array.from(new Set(raw.circuitsCleared.map((n) => Math.max(1, Math.min(3, Math.floor(Number(n) || 0)))).filter((n) => n >= 1 && n <= 3))).sort((a, b) => a - b)
    : [];
  const clearedCount = Math.max(
    circuitsCleared.length,
    Math.min(3, Math.max(0, Math.floor(Number(raw.clearedCount) || 0)))
  );
  const stage = Math.max(1, Math.min(3, Math.floor(Number(raw.stage) || 1), clearedCount + 1));
  const selectedKit = VALID_KITS.includes(raw.selectedKit) ? raw.selectedKit : DEFAULT_SAVE.selectedKit;
  const selectedNeon = VALID_NEONS.includes(raw.selectedNeon) ? raw.selectedNeon : DEFAULT_SAVE.selectedNeon;
  const selectedPlate = VALID_PLATES.includes(raw.selectedPlate) ? raw.selectedPlate : DEFAULT_SAVE.selectedPlate;
  const selectedCircuit =
    raw.selectedCircuit === 'endless'
      ? 'endless'
      : Math.max(1, Math.min(3, Math.floor(Number(raw.selectedCircuit) || 1)));

  return {
    bestScore: Math.max(0, Math.floor(Number(raw.bestScore) || 0)),
    stage,
    cleared: Boolean(raw.cleared || clearedCount >= 3),
    clearedCount,
    circuitsCleared,
    plays: Math.max(0, Math.floor(Number(raw.plays) || 0)),
    bestSpeedKmh: Math.max(0, Math.min(299, Math.round(Number(raw.bestSpeedKmh) || 0))),
    bestDistanceM: Math.max(0, Math.floor(Number(raw.bestDistanceM) || 0)),
    bestCombo: Math.max(0, Math.floor(Number(raw.bestCombo) || 0)),
    totalNearMisses: Math.max(0, Math.floor(Number(raw.totalNearMisses) || 0)),
    selectedKit,
    selectedNeon,
    selectedPlate,
    selectedCircuit,
    muted: Boolean(raw.muted),
    lastPlayed: Math.max(0, Math.floor(Number(raw.lastPlayed) || 0)),
  };
}

export function createNightHighwayStorage() {
  return createGameStorage({
    gameId: GAME_ID,
    key: SAVE_KEY,
    defaults: DEFAULT_SAVE,
    normalize: normalizeRacingSave,
  });
}
