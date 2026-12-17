// Standalone Durable Game Storage Module (localStorage + IndexedDB + Native APK Bridge + Hub iframe sync)
// Zero external dependencies and zero parent-path references.

const IDB_NAME = 'gamespark_cache_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'saves';

function safeJsonParse(raw) {
  if (typeof raw !== 'string' || !raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function extractIdbRecordData(record) {
  if (!record || typeof record !== 'object') return null;
  if (record.data && typeof record.data === 'object') return record.data;
  if (typeof record.data === 'string') return safeJsonParse(record.data);
  if (record.value && typeof record.value === 'object') return record.value;
  if (typeof record.value === 'string') return safeJsonParse(record.value);
  if (typeof record.raw === 'string') return safeJsonParse(record.raw);
  return null;
}

function parseTimestamp(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value) {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function getNativeBridges() {
  if (typeof window === 'undefined') return [];
  const bridges = [];
  const candidates = [window.AndroidStorage, window.GamesParkStorage];
  for (const bridge of candidates) {
    if (
      bridge &&
      typeof bridge === 'object' &&
      !bridges.includes(bridge) &&
      (typeof bridge.getItem === 'function' || typeof bridge.setItem === 'function')
    ) {
      bridges.push(bridge);
    }
  }
  return bridges;
}

function hasHigherProgress(candidate, current) {
  if (!candidate || !current) return Boolean(candidate && !current);
  return (
    (Number(candidate.bestScore) || 0) > (Number(current.bestScore) || 0) ||
    (Number(candidate.stage) || 1) > (Number(current.stage) || 1) ||
    (Number(candidate.clearedCount) || 0) > (Number(current.clearedCount) || 0) ||
    (Boolean(candidate.cleared) && !Boolean(current.cleared)) ||
    (Number(candidate.plays) || 0) > (Number(current.plays) || 0)
  );
}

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
          // Ignore upgrade errors in restricted WebViews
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

function readIdbRecord(key) {
  return openCacheDb().then((db) => {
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
  });
}

function writeIdbRecord(record) {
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

export function createGameStorage({ gameId, key, defaults = {}, normalize } = {}) {
  const safeGameId = String(gameId || key || 'game');
  const safeKey = String(key || `gamespark_${safeGameId}_save_v1`);
  const baseDefaults = { ...defaults };

  let latestData = null;
  let hadLocalAtBoot = false;
  let writeSeq = 0;
  let lastSavedAt = 0;
  let detachLifecycle = null;

  function normalizeSafe(raw) {
    const fallback = { ...baseDefaults };
    const source = raw && typeof raw === 'object' ? raw : {};
    if (typeof normalize === 'function') {
      try {
        return normalize(source, fallback);
      } catch {
        return fallback;
      }
    }
    return { ...fallback, ...source };
  }

  function readLocalRaw() {
    try {
      if (typeof localStorage === 'undefined') return null;
      return safeJsonParse(localStorage.getItem(safeKey));
    } catch {
      return null;
    }
  }

  function writeLocalSync(data) {
    try {
      if (typeof localStorage === 'undefined') return false;
      localStorage.setItem(safeKey, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }

  function readNativeRaw() {
    const bridges = getNativeBridges();
    for (const bridge of bridges) {
      if (typeof bridge.getItem !== 'function') continue;
      try {
        const raw = bridge.getItem(safeKey);
        const parsed = typeof raw === 'string' ? safeJsonParse(raw) : raw && typeof raw === 'object' ? raw : null;
        if (parsed) return parsed;
      } catch {
        // Ignore bridge failure
      }
    }
    return null;
  }

  function writeNativeSync(data) {
    const bridges = getNativeBridges();
    if (!bridges.length) return;
    let serialized = null;
    for (const bridge of bridges) {
      if (typeof bridge.setItem !== 'function') continue;
      try {
        if (serialized === null) serialized = JSON.stringify(data);
        bridge.setItem(safeKey, serialized);
      } catch {
        // Ignore bridge failure
      }
    }
  }

  function postHubUpdate(data) {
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
            gameId: safeGameId,
            key: safeKey,
            stats: data,
          },
          '*'
        );
      }
    } catch {
      // Ignore cross-origin / sandbox postMessage restrictions
    }
  }

  function mergeCandidate(current, candidate, { preferCandidateSession = false } = {}) {
    const merged = {
      ...(preferCandidateSession ? candidate : current),
      bestScore: Math.max(Number(current.bestScore) || 0, Number(candidate.bestScore) || 0),
      stage: Math.max(Number(current.stage) || 1, Number(candidate.stage) || 1),
      cleared: Boolean(current.cleared || candidate.cleared),
      clearedCount: Math.max(Number(current.clearedCount) || 0, Number(candidate.clearedCount) || 0),
      plays: Math.max(Number(current.plays) || 0, Number(candidate.plays) || 0),
    };
    return normalizeSafe(merged);
  }

  function load() {
    const localRaw = readLocalRaw();
    hadLocalAtBoot = Boolean(localRaw);
    const nativeRaw = readNativeRaw();

    let resolved;
    if (!localRaw && nativeRaw) {
      resolved = normalizeSafe(nativeRaw);
      writeLocalSync(resolved);
    } else if (localRaw && nativeRaw) {
      const localNorm = normalizeSafe(localRaw);
      const nativeNorm = normalizeSafe(nativeRaw);
      const localTs = parseTimestamp(localNorm.lastPlayed);
      const nativeTs = parseTimestamp(nativeNorm.lastPlayed);
      if (hasHigherProgress(nativeNorm, localNorm) || nativeTs > localTs) {
        resolved = mergeCandidate(localNorm, nativeNorm, {
          preferCandidateSession: nativeTs >= localTs,
        });
        writeLocalSync(resolved);
      } else {
        resolved = localNorm;
      }
    } else {
      resolved = normalizeSafe(localRaw);
    }

    latestData = resolved;
    return { ...resolved };
  }

  function save(data, { mirrorIdb = true, postHub = true } = {}) {
    const normalized = normalizeSafe(data);
    latestData = normalized;
    writeSeq += 1;
    lastSavedAt = Date.now();

    // Layer 1: Synchronous localStorage
    writeLocalSync(normalized);

    // Layer 3: Optional synchronous Android APK native bridge
    writeNativeSync(normalized);

    // Layer 2: Async durable IndexedDB mirror
    if (mirrorIdb) {
      void writeIdbRecord({
        key: safeKey,
        gameId: safeGameId,
        data: normalized,
        updatedAt: lastSavedAt,
      });
    }

    // Layer 4: Hub iframe postMessage sync
    if (postHub) {
      postHubUpdate(normalized);
    }

    return { ...normalized };
  }

  function saveThrottled(data, minIntervalMs = 2500) {
    const now = Date.now();
    if (now - lastSavedAt < minIntervalMs) {
      latestData = normalizeSafe(data);
      return { ...latestData };
    }
    return save(data);
  }

  function hydrate(onRecovered) {
    const seqAtStart = writeSeq;
    const localAtCall = readLocalRaw();
    const hadLocal = Boolean(localAtCall);

    return readIdbRecord(safeKey)
      .then((record) => {
        const current = latestData ? normalizeSafe(latestData) : load();
        const recordData = extractIdbRecordData(record);

        if (!recordData) {
          // Seed durable IndexedDB mirror from existing localStorage save on first upgrade
          if (hadLocal || hadLocalAtBoot) {
            void writeIdbRecord({
              key: safeKey,
              gameId: safeGameId,
              data: current,
              updatedAt: parseTimestamp(current.lastPlayed) || Date.now(),
            });
            postHubUpdate(current);
          }
          return null;
        }

        const idbNorm = normalizeSafe(recordData);
        const idbTs = Math.max(parseTimestamp(record.updatedAt), parseTimestamp(idbNorm.lastPlayed));
        const curTs = Math.max(lastSavedAt, parseTimestamp(current.lastPlayed));
        const noWritesSinceBoot = writeSeq === seqAtStart;
        const idbIsFresher = idbTs > curTs;
        const idbIsHigher = hasHigherProgress(idbNorm, current);
        const differs = JSON.stringify(idbNorm) !== JSON.stringify(current);

        const shouldRecover =
          !hadLocal ||
          idbIsHigher ||
          (noWritesSinceBoot && idbIsFresher && differs);

        if (!shouldRecover) {
          // If local is newer/higher than IndexedDB, refresh the IDB mirror silently
          if (differs && (curTs > idbTs || hasHigherProgress(current, idbNorm))) {
            void writeIdbRecord({
              key: safeKey,
              gameId: safeGameId,
              data: current,
              updatedAt: curTs || Date.now(),
            });
          }
          return null;
        }

        const preferIdbSession = noWritesSinceBoot && (!hadLocal || idbIsFresher);
        const recovered =
          !hadLocal && noWritesSinceBoot
            ? idbNorm
            : mergeCandidate(current, idbNorm, { preferCandidateSession: preferIdbSession });

        latestData = recovered;
        writeLocalSync(recovered);
        writeNativeSync(recovered);
        postHubUpdate(recovered);

        if (typeof onRecovered === 'function') {
          try {
            onRecovered({ ...recovered });
          } catch {
            // Ignore UI recovery callback errors
          }
        }
        return { ...recovered };
      })
      .catch(() => null);
  }

  function attachLifecycleFlush(getLatestData) {
    if (detachLifecycle) {
      detachLifecycle();
      detachLifecycle = null;
    }

    const flush = () => {
      try {
        const snapshot = typeof getLatestData === 'function' ? getLatestData() : latestData;
        if (snapshot) {
          save(snapshot);
        }
      } catch {
        // Ignore lifecycle flush errors
      }
    };

    const onVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        flush();
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', flush);
      window.addEventListener('beforeunload', flush);
    }

    detachLifecycle = () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('pagehide', flush);
        window.removeEventListener('beforeunload', flush);
      }
    };

    return detachLifecycle;
  }

  return {
    gameId: safeGameId,
    key: safeKey,
    load,
    save,
    saveThrottled,
    hydrate,
    attachLifecycleFlush,
    flush(data) {
      return save(data || latestData || load());
    },
    getLatest() {
      return latestData ? { ...latestData } : load();
    },
  };
}
