/* Standalone Durable Game Storage Module (localStorage + IndexedDB + Native APK Bridge + Hub iframe sync) */
/* Zero external dependencies and zero parent-path references. */
(function (global) {
  'use strict';

  var IDB_NAME = 'gamespark_cache_v1';
  var IDB_VERSION = 1;
  var IDB_STORE = 'saves';

  function safeJsonParse(raw) {
    if (typeof raw !== 'string' || !raw) return null;
    try {
      var parsed = JSON.parse(raw);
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
      var parsed = Date.parse(value);
      if (Number.isFinite(parsed)) return parsed;
    }
    return 0;
  }

  function getNativeBridges() {
    var bridges = [];
    var candidates = [global.AndroidStorage, global.GamesParkStorage];
    for (var i = 0; i < candidates.length; i++) {
      var bridge = candidates[i];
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

  var sharedDbPromise = null;

  function openCacheDb() {
    if (!global.indexedDB) return Promise.resolve(null);
    if (sharedDbPromise) return sharedDbPromise;

    sharedDbPromise = new Promise(function (resolve) {
      try {
        var req = global.indexedDB.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = function () {
          try {
            var db = req.result;
            if (!db.objectStoreNames.contains(IDB_STORE)) {
              db.createObjectStore(IDB_STORE, { keyPath: 'key' });
            }
          } catch (_) {}
        };
        req.onsuccess = function () {
          var db = req.result;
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
          var tx = db.transaction(IDB_STORE, 'readonly');
          var store = tx.objectStore(IDB_STORE);
          var req = store.get(key);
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
          var tx = db.transaction(IDB_STORE, 'readwrite');
          var store = tx.objectStore(IDB_STORE);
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
    var opts = config || {};
    var safeGameId = String(opts.gameId || opts.key || 'game');
    var safeKey = String(opts.key || 'gamespark_' + safeGameId + '_save_v1');
    var baseDefaults = Object.assign({}, opts.defaults || {});
    var normalize = opts.normalize;

    var latestData = null;
    var hadLocalAtBoot = false;
    var writeSeq = 0;
    var lastSavedAt = 0;
    var detachLifecycle = null;

    function normalizeSafe(raw) {
      var fallback = Object.assign({}, baseDefaults);
      var source = raw && typeof raw === 'object' ? raw : {};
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
      var bridges = getNativeBridges();
      for (var i = 0; i < bridges.length; i++) {
        var bridge = bridges[i];
        if (typeof bridge.getItem !== 'function') continue;
        try {
          var raw = bridge.getItem(safeKey);
          var parsed =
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
      var bridges = getNativeBridges();
      if (!bridges.length) return;
      var serialized = null;
      for (var i = 0; i < bridges.length; i++) {
        var bridge = bridges[i];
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
      var merged = Object.assign({}, preferCandidateSession ? candidate : current, {
        bestScore: Math.max(Number(current.bestScore) || 0, Number(candidate.bestScore) || 0),
        stage: Math.max(Number(current.stage) || 1, Number(candidate.stage) || 1),
        cleared: Boolean(current.cleared || candidate.cleared),
        clearedCount: Math.max(Number(current.clearedCount) || 0, Number(candidate.clearedCount) || 0),
        plays: Math.max(Number(current.plays) || 0, Number(candidate.plays) || 0),
      });
      return normalizeSafe(merged);
    }

    function load() {
      var localRaw = readLocalRaw();
      hadLocalAtBoot = Boolean(localRaw);
      var nativeRaw = readNativeRaw();

      var resolved;
      if (!localRaw && nativeRaw) {
        resolved = normalizeSafe(nativeRaw);
        writeLocalSync(resolved);
      } else if (localRaw && nativeRaw) {
        var localNorm = normalizeSafe(localRaw);
        var nativeNorm = normalizeSafe(nativeRaw);
        var localTs = parseTimestamp(localNorm.lastPlayed);
        var nativeTs = parseTimestamp(nativeNorm.lastPlayed);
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
      var cfg = saveOpts || {};
      var mirrorIdb = cfg.mirrorIdb !== false;
      var postHub = cfg.postHub !== false;

      var normalized = normalizeSafe(data);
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
      var interval = typeof minIntervalMs === 'number' ? minIntervalMs : 2500;
      var now = Date.now();
      if (now - lastSavedAt < interval) {
        latestData = normalizeSafe(data);
        return Object.assign({}, latestData);
      }
      return save(data);
    }

    function hydrate(onRecovered) {
      var seqAtStart = writeSeq;
      var localAtCall = readLocalRaw();
      var hadLocal = Boolean(localAtCall);

      return readIdbRecord(safeKey)
        .then(function (record) {
          var current = latestData ? normalizeSafe(latestData) : load();
          var recordData = extractIdbRecordData(record);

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

          var idbNorm = normalizeSafe(recordData);
          var idbTs = Math.max(parseTimestamp(record.updatedAt), parseTimestamp(idbNorm.lastPlayed));
          var curTs = Math.max(lastSavedAt, parseTimestamp(current.lastPlayed));
          var noWritesSinceBoot = writeSeq === seqAtStart;
          var idbIsFresher = idbTs > curTs;
          var idbIsHigher = hasHigherProgress(idbNorm, current);
          var differs = JSON.stringify(idbNorm) !== JSON.stringify(current);

          var shouldRecover =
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

          var preferIdbSession = noWritesSinceBoot && (!hadLocal || idbIsFresher);
          var recovered =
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

      var flush = function () {
        try {
          var snapshot = typeof getLatestData === 'function' ? getLatestData() : latestData;
          if (snapshot) {
            save(snapshot);
          }
        } catch (_) {}
      };

      var onVisibilityChange = function () {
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
