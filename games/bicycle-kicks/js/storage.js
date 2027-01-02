export const SAVE_KEY = 'gamespark_bicycle_kicks_save_v1';
export const GAME_ID = 'bicycle-kicks';

export const VALID_FORMATS = Object.freeze(['3v3', '4v4']);
export const VALID_TIMES = Object.freeze(['afternoon', 'sunset', 'night']);
export const VALID_CAMS = Object.freeze(['side', 'action', 'pro']);
export const VALID_QUALITIES = Object.freeze(['auto', 'ultra', 'high', 'medium', 'eco']);

const IDB_NAME = 'gamespark_cache_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'saves';

const DEFAULT_SAVE = Object.freeze({
  bestScore: 0,
  goalsScored: 0,
  bicycleGoals: 0,
  goldShots: 0,
  matchesWon: 0,
  cupsWon: 0,
  plays: 0,
  cleared: false,
  selectedFormat: '3v3',
  selectedTime: 'afternoon',
  selectedCam: 'side',
  qualityTier: 'ultra',
  muted: false,
  lastPlayed: 0,
});

function nonNegInt(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
}

function normalizeChoice(value, validList, fallback) {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim().toLowerCase();
  if (trimmed === 'day') return validList.includes('afternoon') ? 'afternoon' : fallback;
  return validList.includes(trimmed) ? trimmed : fallback;
}

function normalizeSave(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};

  const bestScore = nonNegInt(src.bestScore);
  const goalsScored = nonNegInt(src.goalsScored);
  const bicycleGoals = nonNegInt(src.bicycleGoals);
  const goldShots = nonNegInt(src.goldShots);
  const matchesWon = nonNegInt(src.matchesWon);
  const cupsWon = nonNegInt(src.cupsWon);
  const plays = nonNegInt(src.plays);

  return {
    bestScore,
    goalsScored,
    bicycleGoals,
    goldShots,
    matchesWon,
    cupsWon,
    plays,
    cleared: Boolean(src.cleared || matchesWon > 0 || cupsWon > 0),
    selectedFormat: normalizeChoice(src.selectedFormat, VALID_FORMATS, DEFAULT_SAVE.selectedFormat),
    selectedTime: normalizeChoice(src.selectedTime, VALID_TIMES, DEFAULT_SAVE.selectedTime),
    selectedCam: normalizeChoice(src.selectedCam, VALID_CAMS, DEFAULT_SAVE.selectedCam),
    qualityTier: normalizeChoice(src.qualityTier, VALID_QUALITIES, DEFAULT_SAVE.qualityTier),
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
  if ('selectedFormat' in partial) next.selectedFormat = partial.selectedFormat;
  else if ('format' in partial) next.selectedFormat = partial.format;

  if ('selectedTime' in partial) next.selectedTime = partial.selectedTime;
  else if ('time' in partial) next.selectedTime = partial.time;
  else if ('tod' in partial) next.selectedTime = partial.tod;

  if ('selectedCam' in partial) next.selectedCam = partial.selectedCam;
  else if ('cam' in partial) next.selectedCam = partial.cam;
  else if ('camera' in partial) next.selectedCam = partial.camera;

  if ('qualityTier' in partial) next.qualityTier = partial.qualityTier;
  else if ('quality' in partial) next.qualityTier = partial.quality;

  if ('muted' in partial) next.muted = Boolean(partial.muted);
  return persistSave(next, Boolean(broadcast));
}

export function recordMatch({
  score,
  goals,
  goalsScored = 0,
  bicycleGoals = 0,
  bicycles,
  goldShots = 0,
  won = false,
  cupWon = false,
  cleared = false,
  format,
  selectedFormat,
  time,
  tod,
  selectedTime,
  cam,
  selectedCam,
  qualityTier,
} = {}) {
  const prev = loadSave();
  const matchGoals = nonNegInt(goals !== undefined ? goals : goalsScored);
  const matchBicycles = nonNegInt(bicycles !== undefined ? bicycles : bicycleGoals);
  const matchGoldShots = nonNegInt(goldShots);
  const didWin = Boolean(won);
  const didWinCup = Boolean(cupWon);

  const computedScore =
    matchGoals * 120 +
    matchBicycles * 280 +
    matchGoldShots * 75 +
    (didWin ? 300 : 0) +
    (didWinCup ? 600 : 0);
  const matchScore = score !== undefined ? nonNegInt(score) : computedScore;

  const nextMatchesWon = prev.matchesWon + (didWin ? 1 : 0);
  const nextCupsWon = prev.cupsWon + (didWinCup ? 1 : 0);

  return persistSave(
    {
      ...prev,
      bestScore: Math.max(prev.bestScore, matchScore),
      goalsScored: prev.goalsScored + matchGoals,
      bicycleGoals: prev.bicycleGoals + matchBicycles,
      goldShots: prev.goldShots + matchGoldShots,
      matchesWon: nextMatchesWon,
      cupsWon: nextCupsWon,
      plays: prev.plays + 1,
      cleared: Boolean(prev.cleared || cleared || didWin || didWinCup || nextMatchesWon > 0 || nextCupsWon > 0),
      selectedFormat: normalizeChoice(
        selectedFormat !== undefined ? selectedFormat : format,
        VALID_FORMATS,
        prev.selectedFormat
      ),
      selectedTime: normalizeChoice(
        selectedTime !== undefined ? selectedTime : (time !== undefined ? time : tod),
        VALID_TIMES,
        prev.selectedTime
      ),
      selectedCam: normalizeChoice(
        selectedCam !== undefined ? selectedCam : cam,
        VALID_CAMS,
        prev.selectedCam
      ),
      qualityTier: normalizeChoice(qualityTier, VALID_QUALITIES, prev.qualityTier),
      lastPlayed: Date.now(),
    },
    true
  );
}

export class BicycleKicksStorage {
  constructor() {
    this.data = loadSave();
  }

  static get SAVE_KEY() {
    return SAVE_KEY;
  }

  static get GAME_ID() {
    return GAME_ID;
  }

  static get VALID_FORMATS() {
    return VALID_FORMATS;
  }

  static get VALID_TIMES() {
    return VALID_TIMES;
  }

  static get VALID_CAMS() {
    return VALID_CAMS;
  }

  static get VALID_QUALITIES() {
    return VALID_QUALITIES;
  }

  static load() {
    return loadSave();
  }

  static loadSave() {
    return loadSave();
  }

  static save(data, broadcast = true) {
    return persistSave(data, broadcast);
  }

  static savePrefs(partial, broadcast = false) {
    return savePrefs(partial, broadcast);
  }

  static recordMatch(match) {
    return recordMatch(match);
  }

  static reset() {
    return persistSave(DEFAULT_SAVE, true);
  }

  load() {
    this.data = loadSave();
    return this.data;
  }

  loadSave() {
    return this.load();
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

  recordMatch(match) {
    this.data = recordMatch(match);
    return this.data;
  }

  reset() {
    this.data = persistSave(DEFAULT_SAVE, true);
    return this.data;
  }
}

export default BicycleKicksStorage;
