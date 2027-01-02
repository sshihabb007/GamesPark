export const SAVE_KEY = 'gamespark_skybreakers_armada_save_v1';
export const GAME_ID = 'skybreakers-armada';

export const VALID_PLANES = Object.freeze(['wasp-07', 'ironclad', 'zephyr']);
export const VALID_MODES = Object.freeze(['patrol', 'boss', 'siege', 'endless']);
export const VALID_QUALITIES = Object.freeze(['auto', 'ultra', 'high', 'medium', 'eco']);

const IDB_NAME = 'gamespark_cache_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'saves';

const DEFAULT_SAVE = Object.freeze({
  bestScore: 0,
  totalKills: 0,
  structuresDestroyed: 0,
  bossesSunk: 0,
  highestCombo: 0,
  plays: 0,
  cleared: false,
  selectedPlane: 'wasp-07',
  selectedMode: 'patrol',
  qualityTier: 'ultra',
  muted: false,
  lastPlayed: 0,
});

function nonNegInt(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
}

function normalizeSave(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};

  const selectedPlane =
    typeof src.selectedPlane === 'string' && VALID_PLANES.includes(src.selectedPlane)
      ? src.selectedPlane
      : DEFAULT_SAVE.selectedPlane;

  const selectedMode =
    typeof src.selectedMode === 'string' && VALID_MODES.includes(src.selectedMode)
      ? src.selectedMode
      : DEFAULT_SAVE.selectedMode;

  const qualityTier =
    typeof src.qualityTier === 'string' && VALID_QUALITIES.includes(src.qualityTier)
      ? src.qualityTier
      : DEFAULT_SAVE.qualityTier;

  const bestScore = nonNegInt(src.bestScore);
  const totalKills = nonNegInt(src.totalKills);
  const structuresDestroyed = nonNegInt(src.structuresDestroyed);
  const bossesSunk = nonNegInt(src.bossesSunk);
  const highestCombo = nonNegInt(src.highestCombo);
  const plays = nonNegInt(src.plays);

  return {
    bestScore,
    totalKills,
    structuresDestroyed,
    bossesSunk,
    highestCombo,
    plays,
    cleared: Boolean(src.cleared || bossesSunk > 0),
    selectedPlane,
    selectedMode,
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

export function savePrefs(partial, broadcast = false) {
  const current = loadSave();
  if (!partial || typeof partial !== 'object') {
    return current;
  }
  const next = { ...current };
  if ('selectedPlane' in partial) next.selectedPlane = partial.selectedPlane;
  if ('selectedMode' in partial) next.selectedMode = partial.selectedMode;
  if ('qualityTier' in partial) next.qualityTier = partial.qualityTier;
  if ('muted' in partial) next.muted = Boolean(partial.muted);
  return persistSave(next, Boolean(broadcast));
}

export function recordSortie(sortie = {}) {
  const src = sortie && typeof sortie === 'object' ? sortie : {};
  const prev = loadSave();

  const runScore = nonNegInt(src.score);
  const runKills = nonNegInt(src.kills !== undefined ? src.kills : src.totalKills);
  const runStructures = nonNegInt(
    src.structuresDestroyed !== undefined ? src.structuresDestroyed : src.structures
  );
  const runBosses = nonNegInt(
    src.bossesSunk !== undefined
      ? src.bossesSunk
      : src.bosses !== undefined
        ? src.bosses
        : src.bossDefeated
          ? 1
          : 0
  );
  const runCombo = nonNegInt(
    src.highestCombo !== undefined
      ? src.highestCombo
      : src.maxCombo !== undefined
        ? src.maxCombo
        : src.combo
  );
  const runCleared = Boolean(
    src.cleared || src.victory || src.completed || runBosses > 0
  );

  const rawPlane = src.plane !== undefined ? src.plane : src.selectedPlane;
  const selectedPlane =
    typeof rawPlane === 'string' && VALID_PLANES.includes(rawPlane)
      ? rawPlane
      : prev.selectedPlane;

  const rawMode = src.mode !== undefined ? src.mode : src.selectedMode;
  const selectedMode =
    typeof rawMode === 'string' && VALID_MODES.includes(rawMode)
      ? rawMode
      : prev.selectedMode;

  const nextBosses = prev.bossesSunk + runBosses;

  return persistSave(
    {
      ...prev,
      bestScore: Math.max(prev.bestScore, runScore),
      totalKills: prev.totalKills + runKills,
      structuresDestroyed: prev.structuresDestroyed + runStructures,
      bossesSunk: nextBosses,
      highestCombo: Math.max(prev.highestCombo, runCombo),
      plays: prev.plays + 1,
      cleared: Boolean(prev.cleared || runCleared || nextBosses > 0),
      selectedPlane,
      selectedMode,
      lastPlayed: Date.now(),
    },
    true
  );
}

export class SkybreakersStorage {
  constructor() {
    this.data = loadSave();
  }

  static get SAVE_KEY() {
    return SAVE_KEY;
  }

  static get GAME_ID() {
    return GAME_ID;
  }

  static get VALID_PLANES() {
    return VALID_PLANES;
  }

  static get VALID_MODES() {
    return VALID_MODES;
  }

  static get VALID_QUALITIES() {
    return VALID_QUALITIES;
  }

  static load() {
    return loadSave();
  }

  static save(data, broadcast = true) {
    return persistSave(data, broadcast);
  }

  static savePrefs(partial, broadcast = false) {
    return savePrefs(partial, broadcast);
  }

  static recordSortie(sortie) {
    return recordSortie(sortie);
  }

  static reset() {
    return persistSave(DEFAULT_SAVE, true);
  }

  load() {
    this.data = loadSave();
    return this.data;
  }

  get() {
    if (!this.data) {
      this.data = loadSave();
    }
    return { ...this.data };
  }

  save(partial, broadcast = true) {
    const merged =
      partial && typeof partial === 'object'
        ? { ...this.load(), ...partial }
        : this.load();
    this.data = persistSave(merged, broadcast);
    return this.data;
  }

  savePrefs(partial, broadcast = false) {
    this.data = savePrefs(partial, broadcast);
    return this.data;
  }

  recordSortie(sortie) {
    this.data = recordSortie(sortie);
    return this.data;
  }

  reset() {
    this.data = persistSave(DEFAULT_SAVE, true);
    return this.data;
  }
}

export default SkybreakersStorage;
