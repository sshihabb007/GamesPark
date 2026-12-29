// MHS Arcade · GamesPark — Durable Save Vault & Multi-Layer Cache Engine
// Mirrors Hub preferences + all 30 game saves across localStorage, IndexedDB (gamespark_cache_v1 / saves),
// and optional native Android APK WebView bridges (window.GamesParkStorage / window.AndroidStorage).

export const HUB_PREF_KEYS = Object.freeze([
  'mhs_arcade_theme_v1',
  'mhs_arcade_haptics_v1',
  'mhs_arcade_quality_v1',
  'mhs_arcade_favs_v1',
  'mhs_arcade_recent_v1',
]);

const IDB_NAME = 'gamespark_cache_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'saves';
const BACKUP_SCHEMA = 'mhs-arcade-saves-v1';

let dbPromise = null;
let idbAvailable = false;
let idbChecked = false;

// ============================================================================
// Low-Level Storage Adapters (localStorage, IndexedDB, Native APK Bridge)
// ============================================================================

export function isLocalStorageAvailable() {
  try {
    const probe = '__gamespark_ls_probe__';
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

export function getAndroidBridge() {
  try {
    const bridge = window.GamesParkStorage || window.AndroidStorage || null;
    if (!bridge || (typeof bridge !== 'object' && typeof bridge !== 'function')) {
      return null;
    }
    const canRead =
      typeof bridge.getItem === 'function' ||
      typeof bridge.get === 'function' ||
      typeof bridge.load === 'function';
    const canWrite =
      typeof bridge.setItem === 'function' ||
      typeof bridge.set === 'function' ||
      typeof bridge.save === 'function';
    return canRead || canWrite ? bridge : null;
  } catch {
    return null;
  }
}

function readLocalRaw(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLocalRaw(key, raw) {
  try {
    localStorage.setItem(key, String(raw));
    return true;
  } catch {
    return false;
  }
}

function readBridgeRaw(key) {
  const bridge = getAndroidBridge();
  if (!bridge) return null;
  try {
    let val = null;
    if (typeof bridge.getItem === 'function') val = bridge.getItem(key);
    else if (typeof bridge.get === 'function') val = bridge.get(key);
    else if (typeof bridge.load === 'function') val = bridge.load(key);

    if (val === null || val === undefined || val === '' || val === 'null' || val === 'undefined') {
      return null;
    }
    return typeof val === 'string' ? val : JSON.stringify(val);
  } catch {
    return null;
  }
}

function writeBridgeRaw(key, raw) {
  const bridge = getAndroidBridge();
  if (!bridge) return false;
  try {
    const str = String(raw);
    if (typeof bridge.setItem === 'function') {
      bridge.setItem(key, str);
      return true;
    }
    if (typeof bridge.set === 'function') {
      bridge.set(key, str);
      return true;
    }
    if (typeof bridge.save === 'function') {
      bridge.save(key, str);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function openCacheDb() {
  if (dbPromise) return dbPromise;
  if (typeof indexedDB === 'undefined') {
    idbChecked = true;
    idbAvailable = false;
    return Promise.resolve(null);
  }

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        try {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        } catch {
          // Ignore schema upgrade failures on restricted storage
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        idbChecked = true;
        idbAvailable = true;
        db.onversionchange = () => {
          try { db.close(); } catch {}
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        idbChecked = true;
        idbAvailable = false;
        dbPromise = null;
        resolve(null);
      };
      req.onblocked = () => {
        idbChecked = true;
        resolve(null);
      };
    } catch {
      idbChecked = true;
      idbAvailable = false;
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

function parseTimestampValue(val) {
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number') return Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
  if (typeof val === 'string') {
    const t = val.trim();
    if (!t) return 0;
    const n = /^\d+$/.test(t) ? Number(t) : Date.parse(t);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }
  return 0;
}

function extractTimestampFromParsed(parsed) {
  if (!parsed || typeof parsed !== 'object') return 0;
  return Math.max(
    parseTimestampValue(parsed.updatedAt),
    parseTimestampValue(parsed.lastPlayed),
    parseTimestampValue(parsed.timestamp)
  );
}

function extractIdbEntry(record) {
  if (record === null || record === undefined) return null;
  if (typeof record === 'string') {
    return { raw: record, updatedAt: extractTimestampFromRaw(record) };
  }
  if (typeof record === 'number' || typeof record === 'boolean') {
    return { raw: String(record), updatedAt: 0 };
  }
  if (typeof record === 'object') {
    const metaTs = Math.max(0, Number(record.updatedAt || record.ts || record.timestamp || 0) || 0);
    if (typeof record.raw === 'string') {
      return { raw: record.raw, updatedAt: Math.max(metaTs, extractTimestampFromRaw(record.raw)) };
    }
    if (typeof record.value === 'string') {
      return { raw: record.value, updatedAt: Math.max(metaTs, extractTimestampFromRaw(record.value)) };
    }
    if (record.value !== undefined && record.value !== null) {
      const raw = JSON.stringify(record.value);
      return { raw, updatedAt: Math.max(metaTs, extractTimestampFromParsed(record.value)) };
    }
    if (record.data !== undefined && record.data !== null) {
      const raw = typeof record.data === 'string' ? record.data : JSON.stringify(record.data);
      return { raw, updatedAt: Math.max(metaTs, extractTimestampFromRaw(raw)) };
    }
    // Direct save object stored without envelope
    const raw = JSON.stringify(record);
    return { raw, updatedAt: Math.max(metaTs, extractTimestampFromParsed(record)) };
  }
  return null;
}

function extractTimestampFromRaw(raw) {
  if (typeof raw !== 'string') return 0;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('{')) return 0;
  try {
    return extractTimestampFromParsed(JSON.parse(trimmed));
  } catch {
    return 0;
  }
}

async function readIdbKeys(keys) {
  const db = await openCacheDb();
  const out = new Map();
  if (!db || !keys.length) return out;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      for (const key of keys) {
        const req = store.get(key);
        req.onsuccess = () => {
          const entry = extractIdbEntry(req.result);
          if (entry && entry.raw !== null && entry.raw !== undefined) {
            out.set(key, entry);
          }
        };
      }
      tx.oncomplete = () => resolve(out);
      tx.onerror = () => resolve(out);
      tx.onabort = () => resolve(out);
    } catch {
      resolve(out);
    }
  });
}

async function writeIdbEntries(entries) {
  if (!entries.length) return false;
  const db = await openCacheDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const inlineKeyPath = typeof store.keyPath === 'string'
        ? store.keyPath
        : Array.isArray(store.keyPath)
          ? store.keyPath[0]
          : null;

      for (const { key, raw, updatedAt } of entries) {
        const ts = updatedAt || Date.now();
        const envelope = {
          key,
          value: String(raw),
          raw: String(raw),
          updatedAt: ts,
        };
        if (inlineKeyPath) {
          envelope[inlineKeyPath] = key;
          store.put(envelope);
        } else {
          store.put(envelope, key);
        }
      }
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

// ============================================================================
// Intelligent Non-Destructive Save Merging
// ============================================================================

function tryParseJson(raw) {
  if (typeof raw !== 'string') return { ok: false, value: null };
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch {
    return { ok: false, value: null };
  }
}

function isPlainObject(v) {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function scoreOfSave(obj) {
  if (!isPlainObject(obj)) return 0;
  let best = Math.max(
    0,
    Number(obj.bestScore) || 0,
    Number(obj.highScore) || 0,
    Number(obj.score) || 0,
    Number(obj.bestSquare) || 0,
    Number(obj.bestHex) || 0,
    Number(obj.endlessBest) || 0
  );
  if (isPlainObject(obj.bestScores)) {
    for (const v of Object.values(obj.bestScores)) {
      best = Math.max(best, Number(v) || 0);
    }
  }
  return best;
}

function clearedCountOf(obj) {
  if (!isPlainObject(obj)) return 0;
  if (Array.isArray(obj.cleared)) return obj.cleared.length;
  if (Array.isArray(obj.clearedLevels)) return obj.clearedLevels.length;
  if (Array.isArray(obj.clearedPages)) return obj.clearedPages.length;
  if (Array.isArray(obj.clearedStages)) return obj.clearedStages.length;
  if (isPlainObject(obj.stars)) {
    return Object.values(obj.stars).filter((v) => Number(v) > 0).length;
  }
  if (typeof obj.cleared === 'number') return Math.max(0, Math.floor(obj.cleared));
  if (obj.cleared === true) return 1;
  return 0;
}

function stageOfSave(obj) {
  if (!isPlainObject(obj)) return 1;
  return Math.max(
    1,
    Number(obj.currentStage) || 0,
    Number(obj.stage) || 0,
    Number(obj.level) || 0,
    Number(obj.maxLevel) || 0,
    Number(obj.bestStage) || 0,
    Number(obj.wave) || 0,
    Number(obj.bestWave) || 0
  );
}

function playsOfSave(obj) {
  if (!isPlainObject(obj)) return 0;
  return Math.max(0, Number(obj.plays ?? obj.gamesPlayed) || 0);
}

function hasAnyProgress(obj) {
  if (!isPlainObject(obj)) return false;
  return (
    scoreOfSave(obj) > 0 ||
    clearedCountOf(obj) > 0 ||
    stageOfSave(obj) > 1 ||
    playsOfSave(obj) > 0 ||
    Boolean(obj.inProgress) ||
    Number(obj.totalArrows || 0) > 0
  );
}

function unionNumericArray(a, b) {
  const nums = new Set();
  for (const arr of [a, b]) {
    if (!Array.isArray(arr)) continue;
    for (const item of arr) {
      const n = Number(item);
      if (Number.isFinite(n)) nums.add(n);
    }
  }
  return [...nums].sort((x, y) => x - y);
}

function unionStringArray(a, b) {
  const out = [];
  const seen = new Set();
  for (const arr of [a, b]) {
    if (!Array.isArray(arr)) continue;
    for (const item of arr) {
      if (typeof item === 'string' && !seen.has(item)) {
        seen.add(item);
        out.push(item);
      }
    }
  }
  return out;
}

function mergeNumberMap(a, b) {
  const out = {};
  const keys = new Set([
    ...(isPlainObject(a) ? Object.keys(a) : []),
    ...(isPlainObject(b) ? Object.keys(b) : []),
  ]);
  for (const k of keys) {
    out[k] = Math.max(Number(a?.[k]) || 0, Number(b?.[k]) || 0);
  }
  return out;
}

function mergeGameObjects(localObj, incomingObj, localTs = 0, incomingTs = 0) {
  const localProg = hasAnyProgress(localObj);
  const incomingProg = hasAnyProgress(incomingObj);

  if (!localProg && incomingProg) return { ...localObj, ...incomingObj };
  if (localProg && !incomingProg) return { ...incomingObj, ...localObj };

  const effLocalTs = Math.max(localTs, extractTimestampFromParsed(localObj));
  const effIncomingTs = Math.max(incomingTs, extractTimestampFromParsed(incomingObj));
  const incomingIsNewer =
    effIncomingTs > effLocalTs ||
    (effIncomingTs === effLocalTs &&
      (playsOfSave(incomingObj) > playsOfSave(localObj) ||
        scoreOfSave(incomingObj) > scoreOfSave(localObj)));

  const older = incomingIsNewer ? localObj : incomingObj;
  const newer = incomingIsNewer ? incomingObj : localObj;
  const merged = { ...older, ...newer };

  // Preserve monotonic numeric high-water marks
  const maxNumericFields = [
    'bestScore',
    'highScore',
    'bestSquare',
    'bestHex',
    'endlessBest',
    'level',
    'maxLevel',
    'stage',
    'bestStage',
    'bestWave',
    'plays',
    'gamesPlayed',
    'totalArrows',
    'bestStreak',
    'lastPlayed',
    'updatedAt',
  ];
  for (const field of maxNumericFields) {
    if (localObj[field] !== undefined || incomingObj[field] !== undefined) {
      const va = Number(localObj[field]);
      const vb = Number(incomingObj[field]);
      const validA = Number.isFinite(va) ? va : 0;
      const validB = Number.isFinite(vb) ? vb : 0;
      merged[field] = Math.max(validA, validB);
    }
  }

  // Merge cleared fields safely according to their native type
  if (Array.isArray(localObj.cleared) || Array.isArray(incomingObj.cleared)) {
    merged.cleared = unionNumericArray(localObj.cleared, incomingObj.cleared);
  } else if (typeof localObj.cleared === 'boolean' || typeof incomingObj.cleared === 'boolean') {
    merged.cleared = Boolean(localObj.cleared || incomingObj.cleared);
  } else if (typeof localObj.cleared === 'number' || typeof incomingObj.cleared === 'number') {
    merged.cleared = Math.max(Number(localObj.cleared) || 0, Number(incomingObj.cleared) || 0);
  }

  if (Array.isArray(localObj.clearedLevels) || Array.isArray(incomingObj.clearedLevels)) {
    merged.clearedLevels = unionNumericArray(localObj.clearedLevels, incomingObj.clearedLevels);
  }
  if (Array.isArray(localObj.clearedPages) || Array.isArray(incomingObj.clearedPages)) {
    merged.clearedPages = unionNumericArray(localObj.clearedPages, incomingObj.clearedPages);
  }
  if (Array.isArray(localObj.clearedStages) || Array.isArray(incomingObj.clearedStages)) {
    merged.clearedStages = unionNumericArray(localObj.clearedStages, incomingObj.clearedStages);
  }
  if (Array.isArray(localObj.unlockedSkins) || Array.isArray(incomingObj.unlockedSkins)) {
    merged.unlockedSkins = unionStringArray(localObj.unlockedSkins, incomingObj.unlockedSkins);
  }
  if (isPlainObject(localObj.bestScores) || isPlainObject(incomingObj.bestScores)) {
    merged.bestScores = mergeNumberMap(localObj.bestScores, incomingObj.bestScores);
  }
  if (isPlainObject(localObj.stars) || isPlainObject(incomingObj.stars)) {
    merged.stars = mergeNumberMap(localObj.stars, incomingObj.stars);
  }

  return merged;
}

/**
 * Reconciles two serialized values for a given storage key without losing progress.
 * Returns { raw, changedLocal, changedRemote }.
 */
export function reconcileKeyValues(key, localRaw, remoteRaw, localTs = 0, remoteTs = 0, mode = 'hydrate') {
  if (localRaw === null && remoteRaw === null) {
    return { raw: null, changedLocal: false, changedRemote: false };
  }
  if (localRaw === null && remoteRaw !== null) {
    return { raw: remoteRaw, changedLocal: true, changedRemote: false };
  }
  if (localRaw !== null && remoteRaw === null) {
    return { raw: localRaw, changedLocal: false, changedRemote: true };
  }
  if (localRaw === remoteRaw) {
    return { raw: localRaw, changedLocal: false, changedRemote: false };
  }

  // Hub preferences
  if (key === 'mhs_arcade_theme_v1') {
    const validLocal = localRaw === 'light' || localRaw === 'dark';
    const validRemote = remoteRaw === 'light' || remoteRaw === 'dark';
    if (!validLocal && validRemote) return { raw: remoteRaw, changedLocal: true, changedRemote: false };
    if (validLocal && !validRemote) return { raw: localRaw, changedLocal: false, changedRemote: true };
    if (mode === 'import' || remoteTs > localTs) {
      return { raw: remoteRaw, changedLocal: true, changedRemote: false };
    }
    return { raw: localRaw, changedLocal: false, changedRemote: true };
  }

  if (key === 'mhs_arcade_haptics_v1') {
    const validLocal = localRaw === 'on' || localRaw === 'off';
    const validRemote = remoteRaw === 'on' || remoteRaw === 'off';
    if (!validLocal && validRemote) return { raw: remoteRaw, changedLocal: true, changedRemote: false };
    if (validLocal && !validRemote) return { raw: localRaw, changedLocal: false, changedRemote: true };
    if (mode === 'import' || remoteTs > localTs) {
      return { raw: remoteRaw, changedLocal: true, changedRemote: false };
    }
    return { raw: localRaw, changedLocal: false, changedRemote: true };
  }

  if (key === 'mhs_arcade_quality_v1') {
    const allowed = new Set(['auto', 'ultra', 'high', 'medium', 'eco']);
    const validLocal = allowed.has(localRaw);
    const validRemote = allowed.has(remoteRaw);
    if (!validLocal && validRemote) return { raw: remoteRaw, changedLocal: true, changedRemote: false };
    if (validLocal && !validRemote) return { raw: localRaw, changedLocal: false, changedRemote: true };
    if (mode === 'import' || remoteTs > localTs) {
      return { raw: remoteRaw, changedLocal: true, changedRemote: false };
    }
    return { raw: localRaw, changedLocal: false, changedRemote: true };
  }

  if (key === 'mhs_arcade_favs_v1' || key === 'mhs_arcade_recent_v1') {
    const pLocal = tryParseJson(localRaw);
    const pRemote = tryParseJson(remoteRaw);
    const arrLocal = Array.isArray(pLocal.value) ? pLocal.value.filter((x) => typeof x === 'string') : [];
    const arrRemote = Array.isArray(pRemote.value) ? pRemote.value.filter((x) => typeof x === 'string') : [];

    if (mode === 'import') {
      const combined = unionStringArray(arrRemote, arrLocal);
      const finalArr = key === 'mhs_arcade_recent_v1' ? combined.slice(0, 16) : combined;
      const serialized = JSON.stringify(finalArr);
      return {
        raw: serialized,
        changedLocal: serialized !== localRaw,
        changedRemote: serialized !== remoteRaw,
      };
    }

    if (arrLocal.length === 0 && arrRemote.length > 0) {
      const serialized = JSON.stringify(arrRemote);
      return { raw: serialized, changedLocal: true, changedRemote: serialized !== remoteRaw };
    }
    if (remoteTs > localTs && arrRemote.length > 0) {
      const serialized = JSON.stringify(arrRemote);
      return { raw: serialized, changedLocal: true, changedRemote: serialized !== remoteRaw };
    }
    return { raw: localRaw, changedLocal: false, changedRemote: true };
  }

  // Legacy numeric score (e.g. spaceshootmath_best_v1)
  if (/^\d+$/.test(localRaw.trim()) && /^\d+$/.test(remoteRaw.trim())) {
    const a = parseInt(localRaw, 10) || 0;
    const b = parseInt(remoteRaw, 10) || 0;
    const best = String(Math.max(a, b));
    return {
      raw: best,
      changedLocal: best !== localRaw.trim(),
      changedRemote: best !== remoteRaw.trim(),
    };
  }

  // JSON game save objects
  const pLocal = tryParseJson(localRaw);
  const pRemote = tryParseJson(remoteRaw);
  if (pLocal.ok && pRemote.ok && isPlainObject(pLocal.value) && isPlainObject(pRemote.value)) {
    const merged = mergeGameObjects(pLocal.value, pRemote.value, localTs, remoteTs);
    const serialized = JSON.stringify(merged);
    return {
      raw: serialized,
      changedLocal: serialized !== localRaw,
      changedRemote: serialized !== remoteRaw,
    };
  }

  // Fallback: prefer valid JSON over malformed data
  if (!pLocal.ok && pRemote.ok) {
    return { raw: remoteRaw, changedLocal: true, changedRemote: false };
  }
  if (remoteTs > localTs) {
    return { raw: remoteRaw, changedLocal: true, changedRemote: false };
  }
  return { raw: localRaw, changedLocal: false, changedRemote: true };
}

// ============================================================================
// Public Save Vault Operations
// ============================================================================

function normalizeKeyList(keys) {
  const unique = new Set(HUB_PREF_KEYS);
  if (Array.isArray(keys)) {
    for (const k of keys) {
      if (typeof k === 'string' && k.trim()) unique.add(k.trim());
    }
  }
  return [...unique];
}

/**
 * Mirrors a single key's raw value to IndexedDB and the optional Android bridge.
 * If rawValue is omitted, reads the current value from localStorage.
 */
export async function mirrorKeyToCache(key, rawValue) {
  if (!key) return false;
  const raw = rawValue !== undefined && rawValue !== null ? String(rawValue) : readLocalRaw(key);
  if (raw === null || raw === undefined) return false;
  const updatedAt = Math.max(Date.now(), extractTimestampFromRaw(raw));
  writeBridgeRaw(key, raw);
  return writeIdbEntries([{ key, raw, updatedAt }]);
}

/**
 * Writes a value to localStorage and mirrors it to IndexedDB + Android bridge.
 */
export function persistDurableValue(key, rawValue) {
  if (!key || rawValue === null || rawValue === undefined) return;
  const str = String(rawValue);
  writeLocalRaw(key, str);
  writeBridgeRaw(key, str);
  writeIdbEntries([{ key, raw: str, updatedAt: Date.now() }]).catch(() => {});
}

/**
 * Mirrors all present localStorage keys in `keys` up into IndexedDB + Android bridge.
 */
export async function mirrorAllToCache(keys) {
  const allKeys = normalizeKeyList(keys);
  const toWrite = [];
  for (const key of allKeys) {
    const raw = readLocalRaw(key);
    if (raw !== null) {
      writeBridgeRaw(key, raw);
      toWrite.push({ key, raw, updatedAt: Math.max(Date.now(), extractTimestampFromRaw(raw)) });
    }
  }
  if (!toWrite.length) return 0;
  await writeIdbEntries(toWrite);
  return toWrite.length;
}

/**
 * On Hub boot / resume, reconciles localStorage against IndexedDB and any native Android APK bridge.
 * Recovers cleared or older localStorage entries from cache AND mirrors newer localStorage entries back to cache.
 */
export async function hydrateAllFromCache(keys) {
  const allKeys = normalizeKeyList(keys);
  const idbMap = await readIdbKeys(allKeys);
  const hasBridge = Boolean(getAndroidBridge());

  const restoredKeys = [];
  const mirroredKeys = [];
  const idbBatch = [];

  for (const key of allKeys) {
    let localRaw = readLocalRaw(key);
    const localTs = extractTimestampFromRaw(localRaw);

    // Step 1: Reconcile IndexedDB entry
    const idbEntry = idbMap.get(key) || null;
    let effectiveRaw = localRaw;
    let effectiveTs = localTs;
    let localDirty = false;
    let idbDirty = false;
    let bridgeDirty = false;

    if (idbEntry) {
      const rec = reconcileKeyValues(key, effectiveRaw, idbEntry.raw, effectiveTs, idbEntry.updatedAt, 'hydrate');
      if (rec.changedLocal && rec.raw !== null) {
        effectiveRaw = rec.raw;
        effectiveTs = Math.max(effectiveTs, idbEntry.updatedAt, extractTimestampFromRaw(rec.raw));
        localDirty = true;
      }
      if (rec.changedRemote && rec.raw !== null) {
        idbDirty = true;
      }
    } else if (effectiveRaw !== null) {
      idbDirty = true;
    }

    // Step 2: Reconcile Android APK bridge entry (if present)
    if (hasBridge) {
      const bridgeRaw = readBridgeRaw(key);
      if (bridgeRaw !== null) {
        const bridgeTs = extractTimestampFromRaw(bridgeRaw);
        const rec = reconcileKeyValues(key, effectiveRaw, bridgeRaw, effectiveTs, bridgeTs, 'hydrate');
        if (rec.changedLocal && rec.raw !== null) {
          effectiveRaw = rec.raw;
          effectiveTs = Math.max(effectiveTs, bridgeTs, extractTimestampFromRaw(rec.raw));
          localDirty = true;
          idbDirty = true;
        }
        if (rec.changedRemote && rec.raw !== null) {
          bridgeDirty = true;
        }
      } else if (effectiveRaw !== null) {
        bridgeDirty = true;
      }
    }

    if (localDirty && effectiveRaw !== null) {
      if (writeLocalRaw(key, effectiveRaw)) {
        restoredKeys.push(key);
      }
      localRaw = effectiveRaw;
    }

    if (bridgeDirty && effectiveRaw !== null) {
      writeBridgeRaw(key, effectiveRaw);
    }

    if (idbDirty && effectiveRaw !== null) {
      idbBatch.push({
        key,
        raw: effectiveRaw,
        updatedAt: Math.max(Date.now(), effectiveTs),
      });
      mirroredKeys.push(key);
    }
  }

  if (idbBatch.length) {
    await writeIdbEntries(idbBatch);
  }

  return {
    changed: restoredKeys.length > 0,
    restoredKeys,
    mirroredKeys,
    indexedDbOk: idbAvailable,
    androidBridgeOk: hasBridge,
  };
}

/**
 * Synchronizes a live update received from an embedded iframe (GAMESPARK_STATS_UPDATE).
 */
export async function syncLiveUpdate(key, incomingValue) {
  if (!key) return false;
  let incomingRaw = null;
  if (typeof incomingValue === 'string') {
    incomingRaw = incomingValue;
  } else if (incomingValue !== null && incomingValue !== undefined) {
    try {
      incomingRaw = JSON.stringify(incomingValue);
    } catch {
      incomingRaw = null;
    }
  }

  const localRaw = readLocalRaw(key);
  let finalRaw = localRaw;

  if (incomingRaw !== null) {
    const rec = reconcileKeyValues(
      key,
      localRaw,
      incomingRaw,
      extractTimestampFromRaw(localRaw),
      Math.max(Date.now(), extractTimestampFromRaw(incomingRaw)),
      'hydrate'
    );
    if (rec.raw !== null) {
      finalRaw = rec.raw;
      if (rec.changedLocal) {
        writeLocalRaw(key, finalRaw);
      }
    }
  }

  if (finalRaw !== null) {
    writeBridgeRaw(key, finalRaw);
    await writeIdbEntries([{ key, raw: finalRaw, updatedAt: Date.now() }]);
    return true;
  }
  return false;
}

/**
 * Exports all Hub preferences + all 30 game saves into a downloadable JSON backup file:
 * `MHS-Arcade-Saves-YYYY-MM-DD.json`.
 */
export async function exportAllSaves(gameKeys = []) {
  const allKeys = normalizeKeyList(gameKeys);
  const idbMap = await readIdbKeys(allKeys);
  const hubSet = new Set(HUB_PREF_KEYS);

  const hub = {};
  const games = {};
  const rawMap = {};
  let savedEntriesCount = 0;

  for (const key of allKeys) {
    const raw = readLocalRaw(key) ?? idbMap.get(key)?.raw ?? readBridgeRaw(key);
    if (raw === null || raw === undefined) continue;
    rawMap[key] = raw;

    const parsed = tryParseJson(raw);
    const structured = parsed.ok ? parsed.value : raw;
    if (hubSet.has(key)) {
      hub[key] = structured;
    } else {
      games[key] = structured;
      savedEntriesCount += 1;
    }
  }

  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const filename = `MHS-Arcade-Saves-${yyyy}-${mm}-${dd}.json`;

  const payload = {
    schema: BACKUP_SCHEMA,
    app: 'MHS Arcade · GamesPark',
    exportedAt: now.toISOString(),
    hub,
    games,
    raw: rawMap,
  };

  const jsonStr = JSON.stringify(payload, null, 2);
  try {
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch {
    // Allow callers in non-DOM test environments to still inspect the payload
  }

  return { filename, savedEntriesCount, totalKeys: Object.keys(rawMap).length, payload };
}

/**
 * Validates and safely merges an imported JSON backup into BOTH localStorage and IndexedDB
 * (plus Android APK bridge if available).
 */
export async function importAllSaves(jsonText, allowedGameKeys = []) {
  if (typeof jsonText !== 'string' || !jsonText.trim()) {
    return { ok: false, error: 'Backup file is empty.' };
  }

  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'Invalid JSON file. Please choose a valid MHS Arcade backup (.json).' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'Backup root must be a JSON object.' };
  }

  const allowSet = new Set(normalizeKeyList(allowedGameKeys));
  const candidateMap = new Map();

  const collectFrom = (obj) => {
    if (!isPlainObject(obj)) return;
    for (const [key, val] of Object.entries(obj)) {
      if (!allowSet.has(key) || val === null || val === undefined) continue;
      const raw = typeof val === 'string' ? val : JSON.stringify(val);
      candidateMap.set(key, raw);
    }
  };

  // Support structured backup schema (raw, hub, games) and flat key-value maps
  collectFrom(parsed.raw);
  collectFrom(parsed.hub);
  collectFrom(parsed.games);
  if (candidateMap.size === 0) {
    collectFrom(parsed);
  }

  if (candidateMap.size === 0) {
    return {
      ok: false,
      error: 'No recognized MHS Arcade or GamesPark save keys were found in this file.',
    };
  }

  const idbBatch = [];
  const updatedKeys = [];
  let gameSavesMerged = 0;
  const hubSet = new Set(HUB_PREF_KEYS);

  for (const [key, incomingRaw] of candidateMap.entries()) {
    const localRaw = readLocalRaw(key);
    const rec = reconcileKeyValues(
      key,
      localRaw,
      incomingRaw,
      extractTimestampFromRaw(localRaw),
      Math.max(Date.now(), extractTimestampFromRaw(incomingRaw)),
      'import'
    );
    const finalRaw = rec.raw ?? incomingRaw;

    writeLocalRaw(key, finalRaw);
    writeBridgeRaw(key, finalRaw);
    idbBatch.push({ key, raw: finalRaw, updatedAt: Date.now() });
    updatedKeys.push(key);
    if (!hubSet.has(key)) gameSavesMerged += 1;
  }

  await writeIdbEntries(idbBatch);

  return {
    ok: true,
    importedCount: updatedKeys.length,
    gameSavesMerged,
    updatedKeys,
  };
}

/**
 * Reports live multi-layer cache health and aggregated play telemetry across the catalog.
 */
export function getStorageHealth(catalog = []) {
  const localStorageOk = isLocalStorageAvailable();
  const indexedDbOk = idbChecked ? idbAvailable : typeof indexedDB !== 'undefined';
  const androidBridgeOk = Boolean(getAndroidBridge());

  let savedGamesCount = 0;
  let totalPlays = 0;
  let combinedBestScore = 0;

  if (Array.isArray(catalog)) {
    for (const game of catalog) {
      if (typeof game?.readProgress !== 'function') continue;
      const prog = game.readProgress();
      if (prog.hasProgress) savedGamesCount += 1;
      totalPlays += Math.max(0, Number(prog.plays) || 0);
      combinedBestScore += Math.max(0, Number(prog.bestScore) || 0);
    }
  }

  return {
    localStorageOk,
    indexedDbOk,
    androidBridgeOk,
    savedGamesCount,
    totalPlays,
    combinedBestScore,
  };
}
