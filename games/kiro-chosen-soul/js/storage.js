export const SAVE_KEY = 'gamespark_kiro_soul_save_v1';
export const GAME_ID = 'kiro-chosen-soul';

export const VALID_ASPECTS = Object.freeze(['azure', 'solar', 'void']);
export const VALID_MODES = Object.freeze(['journey', 'sanctuary', 'boss-rush']);
export const VALID_QUALITY_TIERS = Object.freeze(['auto', 'ultra', 'high', 'medium', 'eco']);

const IDB_NAME = 'gamespark_cache_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'saves';

const DEFAULT_SAVE = Object.freeze({
  bestScore: 0,
  bossesDefeated: 0,
  wraithsSlain: 0,
  bestCombo: 0,
  fastestBossSec: 0,
  bestTimeMs: 0,
  plays: 0,
  wins: 0,
  cleared: false,
  clearedModes: [],
  selectedAspect: 'azure',
  selectedMode: 'journey',
  qualityTier: 'high',
  muted: false,
  lastPlayed: 0,
});

function nonNegInt(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
}

function nonNegFloat(value, decimals = 1) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round(num * factor) / factor;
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

  const selectedAspect =
    typeof src.selectedAspect === 'string' && VALID_ASPECTS.includes(src.selectedAspect)
      ? src.selectedAspect
      : DEFAULT_SAVE.selectedAspect;

  const selectedMode =
    typeof src.selectedMode === 'string' && VALID_MODES.includes(src.selectedMode)
      ? src.selectedMode
      : DEFAULT_SAVE.selectedMode;

  const qualityTier =
    typeof src.qualityTier === 'string' && VALID_QUALITY_TIERS.includes(src.qualityTier)
      ? src.qualityTier
      : DEFAULT_SAVE.qualityTier;

  const bestScore = nonNegInt(src.bestScore);
  const bossesDefeated = nonNegInt(src.bossesDefeated);
  const wraithsSlain = nonNegInt(src.wraithsSlain);
  const bestCombo = nonNegInt(src.bestCombo);
  const fastestBossSec = nonNegFloat(
    src.fastestBossSec !== undefined ? src.fastestBossSec : Number(src.bestTimeMs) / 1000,
    1
  );
  const bestTimeMs =
    fastestBossSec > 0 ? Math.round(fastestBossSec * 1000) : nonNegInt(src.bestTimeMs);
  const wins = Math.max(nonNegInt(src.wins), bossesDefeated);

  return {
    bestScore,
    bossesDefeated,
    wraithsSlain,
    bestCombo,
    fastestBossSec,
    bestTimeMs,
    plays: nonNegInt(src.plays),
    wins,
    cleared: Boolean(src.cleared || bossesDefeated > 0 || clearedModes.length > 0),
    clearedModes,
    selectedAspect,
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
  if ('selectedAspect' in partial) next.selectedAspect = partial.selectedAspect;
  if ('selectedMode' in partial) next.selectedMode = partial.selectedMode;
  if ('qualityTier' in partial) next.qualityTier = partial.qualityTier;
  if ('muted' in partial) next.muted = Boolean(partial.muted);
  return persistSave(next, Boolean(broadcast));
}

export function recordRun({
  score = 0,
  wraithsSlain = 0,
  maxCombo = 0,
  bossDefeated = false,
  bossTimeSec = 0,
  completed = false,
  aspect,
  mode,
} = {}) {
  const prev = loadSave();
  const runScore = nonNegInt(score);
  const runWraiths = nonNegInt(wraithsSlain);
  const runCombo = nonNegInt(maxCombo);
  const defeatedBoss = Boolean(bossDefeated);
  const runBossSec = defeatedBoss ? nonNegFloat(bossTimeSec, 1) : 0;

  const selectedAspect =
    typeof aspect === 'string' && VALID_ASPECTS.includes(aspect)
      ? aspect
      : prev.selectedAspect;

  const selectedMode =
    typeof mode === 'string' && VALID_MODES.includes(mode)
      ? mode
      : prev.selectedMode;

  const clearedModes = new Set(prev.clearedModes);
  if (completed || defeatedBoss) {
    clearedModes.add(selectedMode);
  }

  let fastestBossSec = prev.fastestBossSec;
  if (runBossSec > 0) {
    fastestBossSec =
      fastestBossSec > 0 ? Math.min(fastestBossSec, runBossSec) : runBossSec;
  }

  const nextBosses = prev.bossesDefeated + (defeatedBoss ? 1 : 0);

  return persistSave(
    {
      ...prev,
      bestScore: Math.max(prev.bestScore, runScore),
      bossesDefeated: nextBosses,
      wraithsSlain: prev.wraithsSlain + runWraiths,
      bestCombo: Math.max(prev.bestCombo, runCombo),
      fastestBossSec,
      bestTimeMs: fastestBossSec > 0 ? Math.round(fastestBossSec * 1000) : prev.bestTimeMs,
      plays: prev.plays + 1,
      wins: prev.wins + (completed || defeatedBoss ? 1 : 0),
      cleared: Boolean(prev.cleared || completed || defeatedBoss || nextBosses > 0),
      clearedModes: Array.from(clearedModes),
      selectedAspect,
      selectedMode,
      lastPlayed: Date.now(),
    },
    true
  );
}

export class KiroStorage {
  constructor() {
    this.data = loadSave();
  }

  static get SAVE_KEY() {
    return SAVE_KEY;
  }

  static get GAME_ID() {
    return GAME_ID;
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

export default KiroStorage;
