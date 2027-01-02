export const SAVE_KEY = 'gamespark_ladakh_rider_save_v1';
export const GAME_ID = 'ladakh-rider';

export const VALID_BIKES = Object.freeze([
  'himalayan-450',
  'classic-350',
  'interceptor-650',
  'adv-390',
  'scrambler-400x',
  'ladakh-800gt',
]);

export const VALID_SECTORS = Object.freeze([
  'solang',
  'atal-tunnel',
  'keylong',
  'pangong',
  'khardung-la',
]);

export const VALID_QUALITY_TIERS = Object.freeze([
  'eco',
  'standard',
  'high',
  'ultra',
]);

export const VALID_CAMS = Object.freeze(['chase', 'cockpit', 'cinematic']);

const IDB_NAME = 'gamespark_cache_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'saves';
const CACHE_VAULT_NAME = 'gamespark-save-vault-v1';
const CACHE_VAULT_PATH = `./__save_vault__/${SAVE_KEY}.json`;

const DEFAULT_SAVE = Object.freeze({
  bestDistanceKm: 0,
  totalDistanceKm: 0,
  totalKm: 0,
  highestAltitudeM: 2052,
  landmarksDiscovered: [],
  expeditionsCompleted: 0,
  wins: 0,
  plays: 0,
  bestTimeMs: 0,
  bestScore: 0,
  cleared: false,
  selectedBike: 'himalayan-450',
  selectedSector: 'solang',
  qualityTier: 'high',
  camMode: 'chase',
  muted: false,
  lastPlayed: 0,
});

function nonNegInt(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
}

function nonNegFloat(value, decimals = 2) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round(num * factor) / factor;
}

function normalizeLandmarks(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = typeof raw[i] === 'string' ? raw[i].trim() : '';
    if (item && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

function normalizeSave(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};

  const bestDistanceKm = nonNegFloat(src.bestDistanceKm, 2);
  const totalDistanceKm = Math.max(
    bestDistanceKm,
    nonNegFloat(src.totalDistanceKm !== undefined ? src.totalDistanceKm : src.totalKm, 2)
  );
  const highestAltitudeM = Math.max(2052, nonNegInt(src.highestAltitudeM));
  const landmarksDiscovered = normalizeLandmarks(src.landmarksDiscovered);
  const expeditionsCompleted = nonNegInt(src.expeditionsCompleted);
  const plays = nonNegInt(src.plays);
  const bestTimeMs = nonNegInt(src.bestTimeMs);

  const selectedBike =
    typeof src.selectedBike === 'string' && VALID_BIKES.includes(src.selectedBike)
      ? src.selectedBike
      : DEFAULT_SAVE.selectedBike;

  const selectedSector =
    typeof src.selectedSector === 'string' && VALID_SECTORS.includes(src.selectedSector)
      ? src.selectedSector
      : DEFAULT_SAVE.selectedSector;

  const qualityTier =
    typeof src.qualityTier === 'string' && VALID_QUALITY_TIERS.includes(src.qualityTier)
      ? src.qualityTier
      : DEFAULT_SAVE.qualityTier;

  const camMode =
    typeof src.camMode === 'string' && VALID_CAMS.includes(src.camMode)
      ? src.camMode
      : DEFAULT_SAVE.camMode;

  const derivedScore = Math.round(
    bestDistanceKm * 100 + landmarksDiscovered.length * 250 + expeditionsCompleted * 1000
  );
  const bestScore = Math.max(nonNegInt(src.bestScore), derivedScore);
  const cleared = Boolean(src.cleared || expeditionsCompleted > 0);

  return {
    bestDistanceKm,
    totalDistanceKm,
    totalKm: totalDistanceKm,
    highestAltitudeM,
    landmarksDiscovered,
    expeditionsCompleted,
    wins: expeditionsCompleted,
    plays,
    bestTimeMs,
    bestScore,
    cleared,
    selectedBike,
    selectedSector,
    qualityTier,
    camMode,
    muted: Boolean(src.muted),
    lastPlayed: nonNegInt(src.lastPlayed),
  };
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

function readLocalRaw() {
  try {
    if (typeof localStorage === 'undefined') return null;
    return safeParseJson(localStorage.getItem(SAVE_KEY));
  } catch {
    return null;
  }
}

function writeLocalRaw(json) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(SAVE_KEY, json);
    return true;
  } catch {
    return false;
  }
}

function readBridgeRaw() {
  if (typeof window === 'undefined') return null;
  const bridges = [window.GamesParkStorage, window.AndroidStorage];
  for (let i = 0; i < bridges.length; i += 1) {
    const bridge = bridges[i];
    if (!bridge || typeof bridge.getItem !== 'function') continue;
    try {
      const parsed = safeParseJson(bridge.getItem(SAVE_KEY));
      if (parsed) return parsed;
    } catch {
      continue;
    }
  }
  return null;
}

function writeBridgeRaw(json) {
  if (typeof window === 'undefined') return;
  const bridges = [window.GamesParkStorage, window.AndroidStorage];
  for (let i = 0; i < bridges.length; i += 1) {
    const bridge = bridges[i];
    if (!bridge || typeof bridge.setItem !== 'function') continue;
    try {
      bridge.setItem(SAVE_KEY, json);
    } catch {
      continue;
    }
  }
}

function mirrorToIndexedDb(json, updatedAt) {
  if (typeof indexedDB === 'undefined') return;
  try {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      try {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      } catch {}
    };
    req.onsuccess = () => {
      const db = req.result;
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        const inlineKeyPath =
          typeof store.keyPath === 'string'
            ? store.keyPath
            : Array.isArray(store.keyPath)
              ? store.keyPath[0]
              : null;
        const envelope = {
          key: SAVE_KEY,
          value: json,
          raw: json,
          updatedAt: updatedAt || Date.now(),
        };
        if (inlineKeyPath) {
          envelope[inlineKeyPath] = SAVE_KEY;
          store.put(envelope);
        } else {
          store.put(envelope, SAVE_KEY);
        }
      } catch {}
    };
  } catch {}
}

function readIndexedDbRaw() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        try {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        } catch {}
      };
      req.onerror = () => resolve(null);
      req.onsuccess = () => {
        const db = req.result;
        try {
          const tx = db.transaction(IDB_STORE, 'readonly');
          const store = tx.objectStore(IDB_STORE);
          const getReq = store.get(SAVE_KEY);
          getReq.onerror = () => resolve(null);
          getReq.onsuccess = () => {
            const rec = getReq.result;
            const raw = rec && typeof rec === 'object' ? rec.value || rec.raw || rec : rec;
            resolve(safeParseJson(raw));
          };
        } catch {
          resolve(null);
        }
      };
    } catch {
      resolve(null);
    }
  });
}

function mirrorToCacheStorage(json) {
  if (typeof caches === 'undefined' || typeof Response === 'undefined') return;
  try {
    caches
      .open(CACHE_VAULT_NAME)
      .then((cache) =>
        cache.put(
          CACHE_VAULT_PATH,
          new Response(json, {
            headers: { 'Content-Type': 'application/json; charset=utf-8' },
          })
        )
      )
      .catch(() => {});
  } catch {}
}

async function readCacheStorageRaw() {
  if (typeof caches === 'undefined') return null;
  try {
    const cache = await caches.open(CACHE_VAULT_NAME);
    const res = await cache.match(CACHE_VAULT_PATH);
    if (!res) return null;
    const text = await res.text();
    return safeParseJson(text);
  } catch {
    return null;
  }
}

function notifyParentHub(stats) {
  if (typeof window === 'undefined') return;
  try {
    if (
      window.parent &&
      window.parent !== window &&
      typeof window.parent.postMessage === 'function'
    ) {
      window.parent.postMessage(
        {
          type: 'GAMESPARK_STATS_UPDATE',
          gameId: GAME_ID,
          saveKey: SAVE_KEY,
          key: SAVE_KEY,
          stats,
        },
        '*'
      );
      window.parent.postMessage(
        {
          type: 'GAMESPARK_SAVE_UPDATED',
          gameId: GAME_ID,
          saveKey: SAVE_KEY,
          key: SAVE_KEY,
          save: stats,
          stats,
        },
        '*'
      );
    }
  } catch {}
}

function persistSave(data, broadcast = false) {
  const normalized = normalizeSave(data);
  const json = JSON.stringify(normalized);
  writeLocalRaw(json);
  writeBridgeRaw(json);
  mirrorToIndexedDb(json, normalized.lastPlayed || Date.now());
  mirrorToCacheStorage(json);
  if (broadcast) {
    notifyParentHub(normalized);
  }
  return normalized;
}

function mergeSaves(a, b) {
  const left = normalizeSave(a);
  const right = normalizeSave(b);
  const newer = right.lastPlayed >= left.lastPlayed ? right : left;
  const landmarks = normalizeLandmarks([
    ...left.landmarksDiscovered,
    ...right.landmarksDiscovered,
  ]);
  let bestTimeMs = 0;
  if (left.bestTimeMs > 0 && right.bestTimeMs > 0) {
    bestTimeMs = Math.min(left.bestTimeMs, right.bestTimeMs);
  } else {
    bestTimeMs = left.bestTimeMs || right.bestTimeMs;
  }
  return normalizeSave({
    ...newer,
    bestDistanceKm: Math.max(left.bestDistanceKm, right.bestDistanceKm),
    totalDistanceKm: Math.max(left.totalDistanceKm, right.totalDistanceKm),
    highestAltitudeM: Math.max(left.highestAltitudeM, right.highestAltitudeM),
    landmarksDiscovered: landmarks,
    expeditionsCompleted: Math.max(left.expeditionsCompleted, right.expeditionsCompleted),
    plays: Math.max(left.plays, right.plays),
    bestTimeMs,
    bestScore: Math.max(left.bestScore, right.bestScore),
    cleared: Boolean(left.cleared || right.cleared),
  });
}

export function loadSave() {
  const localRaw = readLocalRaw();
  if (localRaw) {
    return normalizeSave(localRaw);
  }
  const bridgeRaw = readBridgeRaw();
  if (bridgeRaw) {
    const normalized = normalizeSave(bridgeRaw);
    writeLocalRaw(JSON.stringify(normalized));
    return normalized;
  }
  return normalizeSave(DEFAULT_SAVE);
}

export function savePrefs(partial) {
  const current = loadSave();
  if (!partial || typeof partial !== 'object') {
    return current;
  }
  const next = { ...current };
  if ('selectedBike' in partial) next.selectedBike = partial.selectedBike;
  if ('bikeId' in partial && !('selectedBike' in partial)) next.selectedBike = partial.bikeId;
  if ('selectedSector' in partial) next.selectedSector = partial.selectedSector;
  if ('sectorId' in partial && !('selectedSector' in partial)) next.selectedSector = partial.sectorId;
  if ('qualityTier' in partial) next.qualityTier = partial.qualityTier;
  if ('camMode' in partial) next.camMode = partial.camMode;
  if ('muted' in partial) next.muted = Boolean(partial.muted);
  return persistSave(next, false);
}

export function discoverLandmark(landmarkId) {
  const clean = typeof landmarkId === 'string' ? landmarkId.trim() : '';
  const prev = loadSave();
  if (!clean) {
    return { added: false, landmarksDiscovered: prev.landmarksDiscovered, save: prev };
  }
  if (prev.landmarksDiscovered.includes(clean)) {
    return { added: false, landmarksDiscovered: prev.landmarksDiscovered, save: prev };
  }
  const nextLandmarks = [...prev.landmarksDiscovered, clean];
  const saved = persistSave(
    {
      ...prev,
      landmarksDiscovered: nextLandmarks,
      lastPlayed: Date.now(),
    },
    true
  );
  return { added: true, landmarksDiscovered: saved.landmarksDiscovered, save: saved };
}

export function recordExpedition({
  distanceKm = 0,
  maxAltitudeM = 2052,
  landmarks = [],
  completed = false,
  timeMs = 0,
  selectedBike,
  selectedSector,
  bikeId,
  sectorId,
} = {}) {
  const prev = loadSave();
  const runDist = nonNegFloat(distanceKm, 2);
  const runAlt = Math.max(2052, nonNegInt(maxAltitudeM));
  const runTime = nonNegInt(timeMs);
  const mergedLandmarks = normalizeLandmarks([
    ...prev.landmarksDiscovered,
    ...(Array.isArray(landmarks) ? landmarks : []),
  ]);

  let bestTimeMs = prev.bestTimeMs;
  if (completed && runTime > 0) {
    bestTimeMs = bestTimeMs > 0 ? Math.min(bestTimeMs, runTime) : runTime;
  }

  const nextBike = selectedBike || bikeId || prev.selectedBike;
  const nextSector = selectedSector || sectorId || prev.selectedSector;
  const nextCompleted = prev.expeditionsCompleted + (completed ? 1 : 0);

  return persistSave(
    {
      ...prev,
      bestDistanceKm: Math.max(prev.bestDistanceKm, runDist),
      totalDistanceKm: nonNegFloat(prev.totalDistanceKm + runDist, 2),
      highestAltitudeM: Math.max(prev.highestAltitudeM, runAlt),
      landmarksDiscovered: mergedLandmarks,
      expeditionsCompleted: nextCompleted,
      plays: prev.plays + 1,
      bestTimeMs,
      cleared: Boolean(prev.cleared || completed),
      selectedBike: nextBike,
      selectedSector: nextSector,
      lastPlayed: Date.now(),
    },
    true
  );
}

export class LadakhStorage {
  constructor() {
    this.saveKey = SAVE_KEY;
    this.gameId = GAME_ID;
    this.data = loadSave();
  }

  load() {
    this.data = loadSave();
    return this.data;
  }

  async hydrate() {
    const base = loadSave();
    const [idbRaw, cacheRaw] = await Promise.all([
      readIndexedDbRaw(),
      readCacheStorageRaw(),
    ]);
    let merged = base;
    if (idbRaw) merged = mergeSaves(merged, idbRaw);
    if (cacheRaw) merged = mergeSaves(merged, cacheRaw);
    this.data = persistSave(merged, false);
    return this.data;
  }

  getSnapshot() {
    return normalizeSave(this.data || loadSave());
  }

  save(partial = {}, { broadcast = false } = {}) {
    const prev = loadSave();
    this.data = persistSave({ ...prev, ...(partial && typeof partial === 'object' ? partial : {}) }, broadcast);
    return this.data;
  }

  savePrefs(partial) {
    this.data = savePrefs(partial);
    return this.data;
  }

  discoverLandmark(landmarkId) {
    const res = discoverLandmark(landmarkId);
    this.data = res.save;
    return res;
  }

  recordExpedition(summary) {
    this.data = recordExpedition(summary);
    return this.data;
  }

  reset() {
    this.data = persistSave({ ...DEFAULT_SAVE }, true);
    return this.data;
  }

  static load() {
    return loadSave();
  }

  static savePrefs(partial) {
    return savePrefs(partial);
  }

  static discoverLandmark(landmarkId) {
    return discoverLandmark(landmarkId);
  }

  static recordExpedition(summary) {
    return recordExpedition(summary);
  }
}

export default LadakhStorage;
