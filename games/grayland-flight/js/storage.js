/* Standalone multi-layer persistence for browser + Android APK WebView + Hub iframe */
/* Layer 1: localStorage (sync) */
/* Layer 2: IndexedDB mirror (gamespark_cache_v1 / saves) */
/* Layer 3: Optional native Android APK storage bridge (AndroidStorage / GamesParkStorage) */
/* Layer 4: Parent Hub iframe postMessage sync (GAMESPARK_STATS_UPDATE) */
(function (global) {
  'use strict';

  var IDB_NAME = 'gamespark_cache_v1';
  var IDB_STORE = 'saves';
  var IDB_VERSION = 1;

  var MONOTONIC_NUMERIC_FIELDS = [
    'bestScore',
    'stage',
    'clearedCount',
    'plays',
    'bestDistance',
    'totalLlamas',
    'totalBackflips'
  ];

  function cloneObject(obj) {
    if (!obj || typeof obj !== 'object') return {};
    try {
      return JSON.parse(JSON.stringify(obj));
    } catch (_err) {
      return Object.assign({}, obj);
    }
  }

  function parseTimestamp(val) {
    if (typeof val === 'number' && isFinite(val) && val > 0) return val;
    if (typeof val === 'string' && val) {
      var parsed = Date.parse(val);
      if (isFinite(parsed) && parsed > 0) return parsed;
    }
    return 0;
  }

  function safeJsonParse(raw) {
    if (typeof raw !== 'string' || !raw.trim()) return null;
    try {
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (_err) {
      return null;
    }
  }

  function getNativeBridges() {
    var bridges = [];
    if (!global) return bridges;
    try {
      if (
        global.AndroidStorage &&
        typeof global.AndroidStorage.getItem === 'function' &&
        typeof global.AndroidStorage.setItem === 'function'
      ) {
        bridges.push(global.AndroidStorage);
      }
    } catch (_err) {
      /* ignore restricted host bridge access */
    }
    try {
      if (
        global.GamesParkStorage &&
        global.GamesParkStorage !== global.AndroidStorage &&
        typeof global.GamesParkStorage.getItem === 'function' &&
        typeof global.GamesParkStorage.setItem === 'function'
      ) {
        bridges.push(global.GamesParkStorage);
      }
    } catch (_err) {
      /* ignore restricted host bridge access */
    }
    return bridges;
  }

  function openCacheDb() {
    return new Promise(function (resolve) {
      try {
        var idb = global && global.indexedDB;
        if (!idb || typeof idb.open !== 'function') {
          resolve(null);
          return;
        }
        var req = idb.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = function () {
          try {
            var db = req.result;
            if (!db.objectStoreNames.contains(IDB_STORE)) {
              db.createObjectStore(IDB_STORE, { keyPath: 'key' });
            }
          } catch (_err) {
            /* ignore schema upgrade issues */
          }
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
        req.onblocked = function () { resolve(null); };
      } catch (_err) {
        resolve(null);
      }
    });
  }

  function idbGetRecord(key) {
    return openCacheDb().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(IDB_STORE, 'readonly');
          var store = tx.objectStore(IDB_STORE);
          var req = store.get(key);
          req.onsuccess = function () { resolve(req.result || null); };
          req.onerror = function () { resolve(null); };
          tx.oncomplete = function () {
            try { db.close(); } catch (_err) {}
          };
          tx.onabort = function () {
            try { db.close(); } catch (_err) {}
            resolve(null);
          };
        } catch (_err) {
          try { db.close(); } catch (_e) {}
          resolve(null);
        }
      });
    });
  }

  function idbPutRecord(record) {
    return openCacheDb().then(function (db) {
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(IDB_STORE, 'readwrite');
          var store = tx.objectStore(IDB_STORE);
          if (store.keyPath) {
            store.put(record);
          } else {
            store.put(record, record.key);
          }
          tx.oncomplete = function () {
            try { db.close(); } catch (_err) {}
            resolve(true);
          };
          tx.onerror = function () {
            try { db.close(); } catch (_err) {}
            resolve(false);
          };
          tx.onabort = function () {
            try { db.close(); } catch (_err) {}
            resolve(false);
          };
        } catch (_err) {
          try { db.close(); } catch (_e) {}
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
    for (var i = 0; i < MONOTONIC_NUMERIC_FIELDS.length; i++) {
      var field = MONOTONIC_NUMERIC_FIELDS[i];
      var cVal = Number(candidate[field]);
      var curVal = Number(current[field]);
      if (isFinite(cVal) && (!isFinite(curVal) || cVal > curVal)) {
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
    var merged = Object.assign({}, secondary || {}, primary || {});
    merged.cleared = Boolean((primary && primary.cleared) || (secondary && secondary.cleared));
    for (var i = 0; i < MONOTONIC_NUMERIC_FIELDS.length; i++) {
      var field = MONOTONIC_NUMERIC_FIELDS[i];
      var hasP = primary && Object.prototype.hasOwnProperty.call(primary, field) && isFinite(Number(primary[field]));
      var hasS = secondary && Object.prototype.hasOwnProperty.call(secondary, field) && isFinite(Number(secondary[field]));
      if (hasP || hasS) {
        merged[field] = Math.max(hasP ? Number(primary[field]) : 0, hasS ? Number(secondary[field]) : 0);
      }
    }
    return merged;
  }

  function createGameStorage(options) {
    var cfg = options || {};
    var gameId = cfg.gameId || 'game';
    var key = cfg.key || ('gamespark_' + gameId + '_save_v1');
    var baseDefaults = cloneObject(cfg.defaults || {});
    var normalize = typeof cfg.normalize === 'function' ? cfg.normalize : null;

    var hadLocalOnBoot = false;
    var savedThisSession = false;
    var localUpdatedAt = 0;
    var cached = null;

    function normalizeSafe(raw) {
      var fallback = cloneObject(baseDefaults);
      if (!raw || typeof raw !== 'object') {
        return normalize ? normalize(fallback, fallback) : fallback;
      }
      if (normalize) {
        try {
          return normalize(raw, fallback);
        } catch (_err) {
          return fallback;
        }
      }
      return Object.assign(fallback, raw);
    }

    function readLocalRaw() {
      try {
        if (global && global.localStorage) {
          return global.localStorage.getItem(key);
        }
      } catch (_err) {
        /* ignore restricted localStorage */
      }
      return null;
    }

    function writeLocalRaw(serialized) {
      try {
        if (global && global.localStorage) {
          global.localStorage.setItem(key, serialized);
          return true;
        }
      } catch (_err) {
        /* ignore quota / private mode failures */
      }
      return false;
    }

    function readNativeRaw() {
      var bridges = getNativeBridges();
      for (var i = 0; i < bridges.length; i++) {
        try {
          var val = bridges[i].getItem(key);
          if (typeof val === 'string' && val.trim()) return val;
        } catch (_err) {
          /* ignore native bridge read failures */
        }
      }
      return null;
    }

    function writeNativeRaw(serialized) {
      var bridges = getNativeBridges();
      for (var i = 0; i < bridges.length; i++) {
        try {
          bridges[i].setItem(key, serialized);
        } catch (_err) {
          /* ignore native bridge write failures */
        }
      }
    }

    function postParentSync(data) {
      try {
        if (
          global &&
          global.parent &&
          global.parent !== global &&
          typeof global.parent.postMessage === 'function'
        ) {
          global.parent.postMessage(
            {
              type: 'GAMESPARK_STATS_UPDATE',
              gameId: gameId,
              key: key,
              stats: cloneObject(data)
            },
            '*'
          );
        }
      } catch (_err) {
        /* ignore cross-origin postMessage restrictions */
      }
    }

    function load() {
      var localRaw = readLocalRaw();
      var localParsed = safeJsonParse(localRaw);
      hadLocalOnBoot = Boolean(localParsed);

      var nativeRaw = readNativeRaw();
      var nativeParsed = safeJsonParse(nativeRaw);

      var chosen = null;
      var shouldRestoreLocal = false;

      if (localParsed && nativeParsed) {
        var lNorm = normalizeSafe(localParsed);
        var nNorm = normalizeSafe(nativeParsed);
        var lTime = parseTimestamp(lNorm.lastPlayed);
        var nTime = parseTimestamp(nNorm.lastPlayed);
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
        writeLocalRaw(JSON.stringify(chosen));
      }

      return cloneObject(chosen);
    }

    function save(data, opts) {
      var o = opts || {};
      var normalized = normalizeSafe(data);
      cached = cloneObject(normalized);
      savedThisSession = true;
      var now = Date.now();
      localUpdatedAt = Math.max(now, parseTimestamp(normalized.lastPlayed));

      var serialized = JSON.stringify(normalized);
      writeLocalRaw(serialized);
      writeNativeRaw(serialized);
      postParentSync(normalized);

      if (!o.skipIdb) {
        idbPutRecord({
          key: key,
          gameId: gameId,
          data: cloneObject(normalized),
          updatedAt: localUpdatedAt
        });
      }

      return cloneObject(normalized);
    }

    function patch(partialOrFn) {
      var base = cached ? cloneObject(cached) : load();
      var next = typeof partialOrFn === 'function'
        ? partialOrFn(base)
        : Object.assign(base, partialOrFn || {});
      return save(next);
    }

    function getCached() {
      if (!cached) return load();
      return cloneObject(cached);
    }

    function hydrate(onRecovered) {
      var currentBefore = cached ? cloneObject(cached) : load();

      return idbGetRecord(key).then(function (record) {
        var current = cached ? cloneObject(cached) : currentBefore;

        var extracted = extractIdbData(record);
        if (!extracted || typeof extracted !== 'object') {
          if (hasMeaningfulData(current)) {
            idbPutRecord({
              key: key,
              gameId: gameId,
              data: cloneObject(current),
              updatedAt: localUpdatedAt || Date.now()
            });
            postParentSync(current);
          }
          return current;
        }

        var idbData = normalizeSafe(extracted);
        var idbTime = Math.max(
          parseTimestamp(record && typeof record === 'object' ? record.updatedAt : 0),
          parseTimestamp(idbData.lastPlayed)
        );
        var curTime = Math.max(localUpdatedAt, parseTimestamp(current.lastPlayed));
        var idbHasHigher = hasHigherProgress(idbData, current);
        var idbIsFresher = idbTime > curTime;
        var localWasEmpty = !hadLocalOnBoot && !savedThisSession && hasMeaningfulData(idbData);

        if (localWasEmpty || idbIsFresher || idbHasHigher) {
          var merged = (localWasEmpty || (idbIsFresher && !savedThisSession))
            ? normalizeSafe(mergeRecords(idbData, current))
            : normalizeSafe(mergeRecords(current, idbData));

          var changed = JSON.stringify(merged) !== JSON.stringify(current) || localWasEmpty;
          cached = cloneObject(merged);
          localUpdatedAt = Math.max(curTime, idbTime, Date.now());

          var serialized = JSON.stringify(merged);
          writeLocalRaw(serialized);
          writeNativeRaw(serialized);
          postParentSync(merged);

          if (changed && typeof onRecovered === 'function') {
            try {
              onRecovered(cloneObject(merged));
            } catch (_err) {
              /* ignore recovery callback errors */
            }
          }
          return cloneObject(merged);
        }

        if (hasMeaningfulData(current)) {
          if (curTime > idbTime || hasHigherProgress(current, idbData)) {
            idbPutRecord({
              key: key,
              gameId: gameId,
              data: cloneObject(current),
              updatedAt: curTime || Date.now()
            });
          }
          postParentSync(current);
        }
        return current;
      });
    }

    function attachLifecycleFlush(getLatestData) {
      if (!global || typeof document === 'undefined') {
        return function () {};
      }

      function flush() {
        try {
          var latest = typeof getLatestData === 'function' ? getLatestData() : null;
          if (latest && typeof latest === 'object') {
            save(latest);
          }
        } catch (_err) {
          /* ignore flush errors during teardown */
        }
      }

      function onVisibilityChange() {
        if (document.hidden) flush();
      }
      function onPageHide() { flush(); }
      function onBeforeUnload() { flush(); }

      document.addEventListener('visibilitychange', onVisibilityChange);
      global.addEventListener('pagehide', onPageHide);
      global.addEventListener('beforeunload', onBeforeUnload);

      return function detach() {
        document.removeEventListener('visibilitychange', onVisibilityChange);
        global.removeEventListener('pagehide', onPageHide);
        global.removeEventListener('beforeunload', onBeforeUnload);
      };
    }

    return {
      gameId: gameId,
      key: key,
      load: load,
      save: save,
      patch: patch,
      getCached: getCached,
      hydrate: hydrate,
      attachLifecycleFlush: attachLifecycleFlush
    };
  }

  global.createGameStorage = createGameStorage;
  global.GameStorage = { createGameStorage: createGameStorage };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createGameStorage: createGameStorage };
  }
})(typeof window !== 'undefined' ? window : globalThis);
