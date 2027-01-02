export const SAVE_KEY = 'gamespark_skyfront_tomcat_save_v1';
export const GAME_ID = 'skyfront-tomcat';

export const VALID_JETS = Object.freeze([
  'f14-tomcat',
  'f22-raptor',
  'su35-flanker',
  'a10-warthog',
]);

export const VALID_MODES = Object.freeze([
  'dogfight',
  'patrol',
  'rings',
]);

export const VALID_QUALITIES = Object.freeze([
  'ultra',
  'high',
  'medium',
  'eco',
]);

const IDB_NAME = 'gamespark_cache_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'saves';
const CACHE_VAULT_NAME = 'gamespark-save-vault-v1';

const DEFAULT_SAVE = Object.freeze({
  bestScore: 0,
  totalKills: 0,
  highestWave: 0,
  ringsCleared: 0,
  bestRings: 0,
  plays: 0,
  cleared: false,
  clearedModes: [],
  selectedJet: 'f14-tomcat',
  selectedMode: 'dogfight',
  retroPixel: false,
  qualityTier: 'high',
  muted: false,
  lastPlayed: 0,
});

function nonNegInt(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
}

function normalizeSave(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};

  const clearedModes = Array.isArray(src.clearedModes)
    ? Array.from(
        new Set(
          src.clearedModes.filter((m) => typeof m === 'string' && VALID_MODES.includes(m))
        )
      )
    : [];

  const selectedJet =
    typeof src.selectedJet === 'string' && VALID_JETS.includes(src.selectedJet)
      ? src.selectedJet
      : DEFAULT_SAVE.selectedJet;

  const selectedMode =
    typeof src.selectedMode === 'string' && VALID_MODES.includes(src.selectedMode)
      ? src.selectedMode
      : DEFAULT_SAVE.selectedMode;

  const rawTier = typeof src.qualityTier === 'string' ? src.qualityTier.toLowerCase() : '';
  const qualityTier = VALID_QUALITIES.includes(rawTier)
    ? rawTier
    : DEFAULT_SAVE.qualityTier;

  const bestScore = nonNegInt(src.bestScore);
  const totalKills = nonNegInt(src.totalKills);
  const highestWave = nonNegInt(src.highestWave);
  const ringsCleared = nonNegInt(src.ringsCleared);
  const bestRings = Math.max(nonNegInt(src.bestRings), ringsCleared);
  const plays = nonNegInt(src.plays);

  return {
    bestScore,
    totalKills,
    highestWave,
    ringsCleared,
    bestRings,
    plays,
    cleared: Boolean(src.cleared || clearedModes.length > 0 || highestWave >= 3 || ringsCleared >= 8),
    clearedModes,
    selectedJet,
    selectedMode,
    retroPixel: Boolean(src.retroPixel),
    qualityTier,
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
      } catch {
        return;
      }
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
      } catch {
        return;
      }
    };
  } catch {
    return;
  }
}

function mirrorToCacheStorage(json) {
  if (typeof caches === 'undefined' || typeof Response === 'undefined') return;
  try {
    const url = `https://gamespark.local/save-vault/${encodeURIComponent(SAVE_KEY)}`;
    caches
      .open(CACHE_VAULT_NAME)
      .then((cache) =>
        cache.put(
          url,
          new Response(json, {
            headers: { 'Content-Type': 'application/json' },
          })
        )
      )
      .catch(() => {});
  } catch {
    return;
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
  } catch {
    return;
  }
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
  if ('selectedJet' in partial) next.selectedJet = partial.selectedJet;
  if ('selectedMode' in partial) next.selectedMode = partial.selectedMode;
  if ('retroPixel' in partial) next.retroPixel = Boolean(partial.retroPixel);
  if ('qualityTier' in partial) next.qualityTier = partial.qualityTier;
  if ('muted' in partial) next.muted = Boolean(partial.muted);
  return persistSave(next, false);
}

export function recordSortie({
  score = 0,
  kills = 0,
  wave = 0,
  rings = 0,
  completed = false,
  selectedJet,
  selectedMode,
} = {}) {
  const prev = loadSave();
  const runScore = nonNegInt(score);
  const runKills = nonNegInt(kills);
  const runWave = nonNegInt(wave);
  const runRings = nonNegInt(rings);
  const jet =
    typeof selectedJet === 'string' && VALID_JETS.includes(selectedJet)
      ? selectedJet
      : prev.selectedJet;
  const mode =
    typeof selectedMode === 'string' && VALID_MODES.includes(selectedMode)
      ? selectedMode
      : prev.selectedMode;

  const clearedModes = new Set(prev.clearedModes);
  if (completed || runWave >= 3 || runRings >= 8) {
    clearedModes.add(mode);
  }

  const nextTotalKills = prev.totalKills + runKills;
  const nextRingsCleared = prev.ringsCleared + runRings;
  const nextBestScore = Math.max(prev.bestScore, runScore);
  const nextHighestWave = Math.max(prev.highestWave, runWave);
  const nextBestRings = Math.max(prev.bestRings, runRings);

  return persistSave(
    {
      ...prev,
      bestScore: nextBestScore,
      totalKills: nextTotalKills,
      highestWave: nextHighestWave,
      ringsCleared: nextRingsCleared,
      bestRings: nextBestRings,
      plays: prev.plays + 1,
      cleared: Boolean(prev.cleared || completed || clearedModes.size > 0),
      clearedModes: Array.from(clearedModes),
      selectedJet: jet,
      selectedMode: mode,
      lastPlayed: Date.now(),
    },
    true
  );
}

export class TomcatStorage {
  constructor() {
    this.saveKey = SAVE_KEY;
    this.gameId = GAME_ID;
    this.data = loadSave();
  }

  load() {
    this.data = loadSave();
    return { ...this.data, clearedModes: [...this.data.clearedModes] };
  }

  get() {
    return { ...this.data, clearedModes: [...this.data.clearedModes] };
  }

  save(partial = {}, broadcast = false) {
    const merged = {
      ...loadSave(),
      ...(partial && typeof partial === 'object' ? partial : {}),
    };
    this.data = persistSave(merged, Boolean(broadcast));
    return this.get();
  }

  savePrefs(partial = {}) {
    this.data = savePrefs(partial);
    return this.get();
  }

  recordSortie(result = {}) {
    this.data = recordSortie(result);
    return this.get();
  }

  syncHub() {
    const current = this.load();
    notifyParentHub(current);
    return current;
  }

  reset() {
    this.data = persistSave(DEFAULT_SAVE, true);
    return this.get();
  }

  static load() {
    return loadSave();
  }

  static save(partial = {}, broadcast = false) {
    const merged = {
      ...loadSave(),
      ...(partial && typeof partial === 'object' ? partial : {}),
    };
    return persistSave(merged, Boolean(broadcast));
  }

  static savePrefs(partial = {}) {
    return savePrefs(partial);
  }

  static recordSortie(result = {}) {
    return recordSortie(result);
  }
}

TomcatStorage.SAVE_KEY = SAVE_KEY;
TomcatStorage.GAME_ID = GAME_ID;
TomcatStorage.VALID_JETS = VALID_JETS;
TomcatStorage.VALID_MODES = VALID_MODES;
TomcatStorage.VALID_QUALITIES = VALID_QUALITIES;

export default TomcatStorage;
