export const SAVE_KEY = 'gamespark_ruckade_killhouse_save_v1';
export const GAME_ID = 'ruckade-killhouse';

export const VALID_WEAPONS = Object.freeze(['as-val', 'm4a1', 'spas12', 'mp7']);
export const VALID_MODES = Object.freeze(['waves', 'raid', 'sandbox']);
export const VALID_QUALITIES = Object.freeze(['auto', 'ultra', 'high', 'medium', 'eco']);

const IDB_NAME = 'gamespark_cache_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'saves';

const DEFAULT_SAVE = Object.freeze({
  bestScore: 0,
  highestWave: 0,
  totalKills: 0,
  barrelKills: 0,
  sectorsCleared: 0,
  plays: 0,
  cleared: false,
  selectedWeapon: 'as-val',
  selectedMode: 'waves',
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

  const selectedWeapon =
    typeof src.selectedWeapon === 'string' && VALID_WEAPONS.includes(src.selectedWeapon)
      ? src.selectedWeapon
      : DEFAULT_SAVE.selectedWeapon;

  const selectedMode =
    typeof src.selectedMode === 'string' && VALID_MODES.includes(src.selectedMode)
      ? src.selectedMode
      : DEFAULT_SAVE.selectedMode;

  const qualityTier =
    typeof src.qualityTier === 'string' && VALID_QUALITIES.includes(src.qualityTier)
      ? src.qualityTier
      : DEFAULT_SAVE.qualityTier;

  const bestScore = nonNegInt(src.bestScore);
  const highestWave = nonNegInt(src.highestWave);
  const totalKills = nonNegInt(src.totalKills);
  const barrelKills = nonNegInt(src.barrelKills);
  const sectorsCleared = nonNegInt(src.sectorsCleared);
  const plays = nonNegInt(src.plays);

  return {
    bestScore,
    highestWave,
    totalKills,
    barrelKills,
    sectorsCleared,
    plays,
    cleared: Boolean(src.cleared || sectorsCleared > 0),
    selectedWeapon,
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
  if ('selectedWeapon' in partial) next.selectedWeapon = partial.selectedWeapon;
  if ('selectedMode' in partial) next.selectedMode = partial.selectedMode;
  if ('qualityTier' in partial) next.qualityTier = partial.qualityTier;
  if ('muted' in partial) next.muted = Boolean(partial.muted);
  return persistSave(next, Boolean(broadcast));
}

export function recordRun(run = {}) {
  const src = run && typeof run === 'object' ? run : {};
  const prev = loadSave();

  const runScore = nonNegInt(src.score);
  const runWave = nonNegInt(src.wave !== undefined ? src.wave : src.highestWave);
  const runKills = nonNegInt(src.kills !== undefined ? src.kills : src.totalKills);
  const runBarrelKills = nonNegInt(src.barrelKills);
  const runSectors = nonNegInt(
    src.sectorsCleared !== undefined
      ? src.sectorsCleared
      : src.sectorCleared || src.completed
        ? 1
        : 0
  );
  const runCleared = Boolean(src.cleared || src.completed || src.sectorCleared || runSectors > 0);

  const rawWeapon = src.weapon !== undefined ? src.weapon : src.selectedWeapon;
  const selectedWeapon =
    typeof rawWeapon === 'string' && VALID_WEAPONS.includes(rawWeapon)
      ? rawWeapon
      : prev.selectedWeapon;

  const rawMode = src.mode !== undefined ? src.mode : src.selectedMode;
  const selectedMode =
    typeof rawMode === 'string' && VALID_MODES.includes(rawMode)
      ? rawMode
      : prev.selectedMode;

  const nextSectors = prev.sectorsCleared + runSectors;

  return persistSave(
    {
      ...prev,
      bestScore: Math.max(prev.bestScore, runScore),
      highestWave: Math.max(prev.highestWave, runWave),
      totalKills: prev.totalKills + runKills,
      barrelKills: prev.barrelKills + runBarrelKills,
      sectorsCleared: nextSectors,
      plays: prev.plays + 1,
      cleared: Boolean(prev.cleared || runCleared || nextSectors > 0),
      selectedWeapon,
      selectedMode,
      lastPlayed: Date.now(),
    },
    true
  );
}

export class RuckadeStorage {
  constructor() {
    this.data = loadSave();
  }

  static get SAVE_KEY() {
    return SAVE_KEY;
  }

  static get GAME_ID() {
    return GAME_ID;
  }

  static get VALID_WEAPONS() {
    return VALID_WEAPONS;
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

  static recordRun(run) {
    return recordRun(run);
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

  recordRun(run) {
    this.data = recordRun(run);
    return this.data;
  }

  reset() {
    this.data = persistSave(DEFAULT_SAVE, true);
    return this.data;
  }
}

export default RuckadeStorage;
