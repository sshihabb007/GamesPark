/* Standalone Durable Game Storage Module (localStorage + IndexedDB + Native APK Bridge + Hub iframe sync) */
/* Zero external dependencies and zero parent-path references. */
(function (global) {
  'use strict';

  const IDB_NAME = 'gamespark_cache_v1';
  const IDB_VERSION = 1;
  const IDB_STORE = 'saves';

  function safeJsonParse(raw) {
    if (typeof raw !== 'string' || !raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (_) {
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
    const bridges = [];
    const candidates = [global.AndroidStorage, global.GamesParkStorage];
    for (let i = 0; i < candidates.length; i++) {
      const bridge = candidates[i];
      if (
        bridge &&
        typeof bridge === 'object' &&
        bridges.indexOf(bridge) === -1 &&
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
    if (!global.indexedDB) return Promise.resolve(null);
    if (sharedDbPromise) return sharedDbPromise;

    sharedDbPromise = new Promise(function (resolve) {
      try {
        const req = global.indexedDB.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = function () {
          try {
            const db = req.result;
            if (!db.objectStoreNames.contains(IDB_STORE)) {
              db.createObjectStore(IDB_STORE, { keyPath: 'key' });
            }
          } catch (_) {
            // Ignore upgrade errors in restricted WebViews
          }
        };
        req.onsuccess = function () {
          const db = req.result;
          db.onversionchange = function () {
            try {
              db.close();
            } catch (_) {}
            sharedDbPromise = null;
          };
          db.onclose = function () {
            sharedDbPromise = null;
          };
          resolve(db);
        };
        req.onerror = function () {
          sharedDbPromise = null;
          resolve(null);
        };
        req.onblocked = function () {
          sharedDbPromise = null;
          resolve(null);
        };
      } catch (_) {
        sharedDbPromise = null;
        resolve(null);
      }
    });

    return sharedDbPromise;
  }

  function readIdbRecord(key) {
    return openCacheDb().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve) {
        try {
          const tx = db.transaction(IDB_STORE, 'readonly');
          const store = tx.objectStore(IDB_STORE);
          const req = store.get(key);
          req.onsuccess = function () {
            resolve(req.result || null);
          };
          req.onerror = function () {
            resolve(null);
          };
        } catch (_) {
          resolve(null);
        }
      });
    });
  }

  function writeIdbRecord(record) {
    return openCacheDb().then(function (db) {
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          const tx = db.transaction(IDB_STORE, 'readwrite');
          const store = tx.objectStore(IDB_STORE);
          store.put(record);
          tx.oncomplete = function () {
            resolve(true);
          };
          tx.onerror = function () {
            resolve(false);
          };
          tx.onabort = function () {
            resolve(false);
          };
        } catch (_) {
          resolve(false);
        }
      });
    });
  }

  function createGameStorage(config) {
    const opts = config || {};
    const safeGameId = String(opts.gameId || opts.key || 'game');
    const safeKey = String(opts.key || 'gamespark_' + safeGameId + '_save_v1');
    const baseDefaults = Object.assign({}, opts.defaults || {});
    const normalize = opts.normalize;

    let latestData = null;
    let hadLocalAtBoot = false;
    let writeSeq = 0;
    let lastSavedAt = 0;
    let detachLifecycle = null;

    function normalizeSafe(raw) {
      const fallback = Object.assign({}, baseDefaults);
      const source = raw && typeof raw === 'object' ? raw : {};
      if (typeof normalize === 'function') {
        try {
          return normalize(source, fallback);
        } catch (_) {
          return fallback;
        }
      }
      return Object.assign({}, fallback, source);
    }

    function readLocalRaw() {
      try {
        if (!global.localStorage) return null;
        return safeJsonParse(global.localStorage.getItem(safeKey));
      } catch (_) {
        return null;
      }
    }

    function writeLocalSync(data) {
      try {
        if (!global.localStorage) return false;
        global.localStorage.setItem(safeKey, JSON.stringify(data));
        return true;
      } catch (_) {
        return false;
      }
    }

    function readNativeRaw() {
      const bridges = getNativeBridges();
      for (let i = 0; i < bridges.length; i++) {
        const bridge = bridges[i];
        if (typeof bridge.getItem !== 'function') continue;
        try {
          const raw = bridge.getItem(safeKey);
          const parsed =
            typeof raw === 'string'
              ? safeJsonParse(raw)
              : raw && typeof raw === 'object'
                ? raw
                : null;
          if (parsed) return parsed;
        } catch (_) {}
      }
      return null;
    }

    function writeNativeSync(data) {
      const bridges = getNativeBridges();
      if (!bridges.length) return;
      let serialized = null;
      for (let i = 0; i < bridges.length; i++) {
        const bridge = bridges[i];
        if (typeof bridge.setItem !== 'function') continue;
        try {
          if (serialized === null) serialized = JSON.stringify(data);
          bridge.setItem(safeKey, serialized);
        } catch (_) {}
      }
    }

    function postHubUpdate(data) {
      try {
        if (global.parent && global.parent !== global && typeof global.parent.postMessage === 'function') {
          global.parent.postMessage(
            {
              type: 'GAMESPARK_STATS_UPDATE',
              gameId: safeGameId,
              key: safeKey,
              stats: data,
            },
            '*'
          );
        }
      } catch (_) {}
    }

    function mergeCandidate(current, candidate, preferCandidateSession) {
      const merged = Object.assign({}, preferCandidateSession ? candidate : current, {
        bestScore: Math.max(Number(current.bestScore) || 0, Number(candidate.bestScore) || 0),
        stage: Math.max(Number(current.stage) || 1, Number(candidate.stage) || 1),
        cleared: Boolean(current.cleared || candidate.cleared),
        clearedCount: Math.max(Number(current.clearedCount) || 0, Number(candidate.clearedCount) || 0),
        plays: Math.max(Number(current.plays) || 0, Number(candidate.plays) || 0),
      });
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
          resolved = mergeCandidate(localNorm, nativeNorm, nativeTs >= localTs);
          writeLocalSync(resolved);
        } else {
          resolved = localNorm;
        }
      } else {
        resolved = normalizeSafe(localRaw);
      }

      latestData = resolved;
      return Object.assign({}, resolved);
    }

    function save(data, saveOpts) {
      const cfg = saveOpts || {};
      const mirrorIdb = cfg.mirrorIdb !== false;
      const postHub = cfg.postHub !== false;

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
        writeIdbRecord({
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

      return Object.assign({}, normalized);
    }

    function saveThrottled(data, minIntervalMs) {
      const interval = typeof minIntervalMs === 'number' ? minIntervalMs : 2500;
      const now = Date.now();
      if (now - lastSavedAt < interval) {
        latestData = normalizeSafe(data);
        return Object.assign({}, latestData);
      }
      return save(data);
    }

    function hydrate(onRecovered) {
      const seqAtStart = writeSeq;
      const localAtCall = readLocalRaw();
      const hadLocal = Boolean(localAtCall);

      return readIdbRecord(safeKey)
        .then(function (record) {
          const current = latestData ? normalizeSafe(latestData) : load();
          const recordData = extractIdbRecordData(record);

          if (!recordData) {
            if (hadLocal || hadLocalAtBoot) {
              writeIdbRecord({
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
            if (differs && (curTs > idbTs || hasHigherProgress(current, idbNorm))) {
              writeIdbRecord({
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
              : mergeCandidate(current, idbNorm, preferIdbSession);

          latestData = recovered;
          writeLocalSync(recovered);
          writeNativeSync(recovered);
          postHubUpdate(recovered);

          if (typeof onRecovered === 'function') {
            try {
              onRecovered(Object.assign({}, recovered));
            } catch (_) {}
          }
          return Object.assign({}, recovered);
        })
        .catch(function () {
          return null;
        });
    }

    function attachLifecycleFlush(getLatestData) {
      if (detachLifecycle) {
        detachLifecycle();
        detachLifecycle = null;
      }

      const flush = function () {
        try {
          const snapshot = typeof getLatestData === 'function' ? getLatestData() : latestData;
          if (snapshot) {
            save(snapshot);
          }
        } catch (_) {}
      };

      const onVisibilityChange = function () {
        if (typeof document !== 'undefined' && document.hidden) {
          flush();
        }
      };

      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', onVisibilityChange);
      }
      if (global.addEventListener) {
        global.addEventListener('pagehide', flush);
        global.addEventListener('beforeunload', flush);
      }

      detachLifecycle = function () {
        if (typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', onVisibilityChange);
        }
        if (global.removeEventListener) {
          global.removeEventListener('pagehide', flush);
          global.removeEventListener('beforeunload', flush);
        }
      };

      return detachLifecycle;
    }

    return {
      gameId: safeGameId,
      key: safeKey,
      load: load,
      save: save,
      saveThrottled: saveThrottled,
      hydrate: hydrate,
      attachLifecycleFlush: attachLifecycleFlush,
      flush: function (data) {
        return save(data || latestData || load());
      },
      getLatest: function () {
        return latestData ? Object.assign({}, latestData) : load();
      },
    };
  }

  global.createGameStorage = createGameStorage;
  global.GamesParkGameStorage = { createGameStorage: createGameStorage };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createGameStorage: createGameStorage };
  }
})(typeof window !== 'undefined' ? window : globalThis);
