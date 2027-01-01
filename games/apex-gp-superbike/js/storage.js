export const SAVE_KEY = 'gamespark_apex_gp_save_v1';
export const GAME_ID = 'apex-gp-superbike';

export const PLAYER_RIDER = Object.freeze({
  number: '07',
  name: 'M. Shihab',
  shortCode: 'SHI',
  team: 'MHS Factory Racing',
});

export const VALID_LIVERIES = Object.freeze([
  'mhs-07',
  'rossa-93',
  'blu-46',
  'verde-20',
  'arancio-88',
  'nero-01',
]);

export const VALID_CIRCUITS = Object.freeze([
  'mugello-tuscany',
  'silverstone-dusk',
  'sepang-wet',
]);

export const VALID_RACE_LENGTHS = Object.freeze([
  '3',
  '5',
  'time-attack',
]);

export const VALID_TCS_LEVELS = Object.freeze([0, 1, 2, 3, 4]);
export const VALID_CAMS = Object.freeze(['chase', 'visor', 'tank']);

const IDB_NAME = 'gamespark_cache_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'saves';

const DEFAULT_SAVE = Object.freeze({
  bestLapByCircuit: {},
  bestLapMs: 0,
  bestTimeMs: 0,
  podiums: 0,
  wins: 0,
  topSpeedKmh: 0,
  bestScore: 0,
  totalOvertakes: 0,
  plays: 0,
  cleared: false,
  clearedCircuits: [],
  liveryId: 'mhs-07',
  favoriteLivery: 'mhs-07',
  liveryCounts: {},
  circuitId: 'mugello-tuscany',
  favoriteCircuit: 'mugello-tuscany',
  circuitCounts: {},
  tcsLevel: 2,
  racingLine: true,
  raceLength: '3',
  camMode: 'chase',
  muted: false,
  lastPlayed: 0,
});

function nonNegInt(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
}

function normalizeTcsLevel(value, fallback = DEFAULT_SAVE.tcsLevel) {
  if (value === 'off' || value === 'OFF' || value === false) return 0;
  const num = Number(value);
  if (Number.isFinite(num)) {
    const clamped = Math.max(0, Math.min(4, Math.round(num)));
    return clamped;
  }
  return fallback;
}

function normalizeRaceLength(value, fallback = DEFAULT_SAVE.raceLength) {
  const key = String(value ?? '').toLowerCase();
  if (VALID_RACE_LENGTHS.includes(key)) return key;
  return fallback;
}

function computeTopKey(counts, validKeys, fallback) {
  let best = validKeys.includes(fallback) ? fallback : validKeys[0];
  let bestCount = 0;
  for (let i = 0; i < validKeys.length; i += 1) {
    const id = validKeys[i];
    const c = nonNegInt(counts[id]);
    if (c > bestCount) {
      bestCount = c;
      best = id;
    }
  }
  return best;
}

function normalizeSave(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};

  const bestLapByCircuit = {};
  if (src.bestLapByCircuit && typeof src.bestLapByCircuit === 'object') {
    for (let i = 0; i < VALID_CIRCUITS.length; i += 1) {
      const id = VALID_CIRCUITS[i];
      const ms = nonNegInt(src.bestLapByCircuit[id]);
      if (ms > 0) bestLapByCircuit[id] = ms;
    }
  }

  let overallBestLapMs = nonNegInt(src.bestLapMs || src.bestTimeMs);
  const circuitLapValues = Object.values(bestLapByCircuit);
  for (let i = 0; i < circuitLapValues.length; i += 1) {
    const ms = circuitLapValues[i];
    if (ms > 0 && (overallBestLapMs === 0 || ms < overallBestLapMs)) {
      overallBestLapMs = ms;
    }
  }

  const clearedCircuits = Array.isArray(src.clearedCircuits)
    ? Array.from(
        new Set(
          src.clearedCircuits.filter(
            (c) => typeof c === 'string' && VALID_CIRCUITS.includes(c)
          )
        )
      )
    : [];

  const liveryCounts = {};
  if (src.liveryCounts && typeof src.liveryCounts === 'object') {
    for (let i = 0; i < VALID_LIVERIES.length; i += 1) {
      const id = VALID_LIVERIES[i];
      const c = nonNegInt(src.liveryCounts[id]);
      if (c > 0) liveryCounts[id] = c;
    }
  }

  const circuitCounts = {};
  if (src.circuitCounts && typeof src.circuitCounts === 'object') {
    for (let i = 0; i < VALID_CIRCUITS.length; i += 1) {
      const id = VALID_CIRCUITS[i];
      const c = nonNegInt(src.circuitCounts[id]);
      if (c > 0) circuitCounts[id] = c;
    }
  }

  const liveryId =
    typeof src.liveryId === 'string' && VALID_LIVERIES.includes(src.liveryId)
      ? src.liveryId
      : DEFAULT_SAVE.liveryId;

  const favoriteLivery =
    Object.keys(liveryCounts).length > 0
      ? computeTopKey(liveryCounts, VALID_LIVERIES, liveryId)
      : typeof src.favoriteLivery === 'string' && VALID_LIVERIES.includes(src.favoriteLivery)
        ? src.favoriteLivery
        : liveryId;

  const circuitId =
    typeof src.circuitId === 'string' && VALID_CIRCUITS.includes(src.circuitId)
      ? src.circuitId
      : DEFAULT_SAVE.circuitId;

  const favoriteCircuit =
    Object.keys(circuitCounts).length > 0
      ? computeTopKey(circuitCounts, VALID_CIRCUITS, circuitId)
      : typeof src.favoriteCircuit === 'string' && VALID_CIRCUITS.includes(src.favoriteCircuit)
        ? src.favoriteCircuit
        : circuitId;

  const camMode =
    typeof src.camMode === 'string' && VALID_CAMS.includes(src.camMode)
      ? src.camMode
      : DEFAULT_SAVE.camMode;

  const wins = nonNegInt(src.wins);
  const podiums = Math.max(wins, nonNegInt(src.podiums));
  const topSpeedKmh = Math.min(420, nonNegInt(src.topSpeedKmh));
  const bestScore = nonNegInt(src.bestScore);

  return {
    bestLapByCircuit,
    bestLapMs: overallBestLapMs,
    bestTimeMs: overallBestLapMs,
    podiums,
    wins,
    topSpeedKmh,
    bestScore,
    totalOvertakes: nonNegInt(src.totalOvertakes),
    plays: nonNegInt(src.plays),
    cleared: Boolean(
      src.cleared || wins > 0 || podiums > 0 || clearedCircuits.length > 0 || overallBestLapMs > 0
    ),
    clearedCircuits,
    liveryId,
    favoriteLivery,
    liveryCounts,
    circuitId,
    favoriteCircuit,
    circuitCounts,
    tcsLevel: normalizeTcsLevel(src.tcsLevel, DEFAULT_SAVE.tcsLevel),
    racingLine: src.racingLine === undefined ? DEFAULT_SAVE.racingLine : Boolean(src.racingLine),
    raceLength: normalizeRaceLength(src.raceLength, DEFAULT_SAVE.raceLength),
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

export function savePrefs(partial) {
  const current = loadSave();
  if (!partial || typeof partial !== 'object') {
    return current;
  }
  const next = {
    ...current,
    bestLapByCircuit: { ...current.bestLapByCircuit },
    liveryCounts: { ...current.liveryCounts },
    circuitCounts: { ...current.circuitCounts },
  };
  if ('liveryId' in partial) next.liveryId = partial.liveryId;
  if ('favoriteLivery' in partial) next.favoriteLivery = partial.favoriteLivery;
  if ('circuitId' in partial) next.circuitId = partial.circuitId;
  if ('favoriteCircuit' in partial) next.favoriteCircuit = partial.favoriteCircuit;
  if ('tcsLevel' in partial) next.tcsLevel = normalizeTcsLevel(partial.tcsLevel, current.tcsLevel);
  if ('racingLine' in partial) next.racingLine = Boolean(partial.racingLine);
  if ('raceLength' in partial) {
    next.raceLength = normalizeRaceLength(partial.raceLength, current.raceLength);
  }
  if ('camMode' in partial) next.camMode = partial.camMode;
  if ('muted' in partial) next.muted = Boolean(partial.muted);
  return persistSave(next, false);
}

export function getCircuitBestLap(save, circuitId) {
  const src = save && typeof save === 'object' ? save : loadSave();
  const id = VALID_CIRCUITS.includes(circuitId) ? circuitId : src.circuitId;
  return nonNegInt(src.bestLapByCircuit && src.bestLapByCircuit[id]);
}

export function formatLapTime(ms) {
  const val = nonNegInt(ms);
  if (!val) return '--:--.---';
  const totalSec = Math.floor(val / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const millis = val % 1000;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

export function recordRace({
  circuitId,
  liveryId,
  lapTimeMs = 0,
  bestLapMs = 0,
  topSpeedKmh = 0,
  position = 0,
  score = 0,
  overtakes = 0,
  won = false,
  podium = false,
  completed = false,
  raceLength,
} = {}) {
  const prev = loadSave();
  const runCircuit =
    typeof circuitId === 'string' && VALID_CIRCUITS.includes(circuitId)
      ? circuitId
      : prev.circuitId;
  const runLivery =
    typeof liveryId === 'string' && VALID_LIVERIES.includes(liveryId)
      ? liveryId
      : prev.liveryId;
  const runLength =
    raceLength !== undefined
      ? normalizeRaceLength(raceLength, prev.raceLength)
      : prev.raceLength;

  const candidateLap = nonNegInt(bestLapMs) || nonNegInt(lapTimeMs);
  const bestLapByCircuit = { ...prev.bestLapByCircuit };
  if (candidateLap > 0) {
    const prevCircuitBest = nonNegInt(bestLapByCircuit[runCircuit]);
    bestLapByCircuit[runCircuit] =
      prevCircuitBest > 0 ? Math.min(prevCircuitBest, candidateLap) : candidateLap;
  }

  let overallBestLapMs = prev.bestLapMs;
  if (candidateLap > 0) {
    overallBestLapMs = overallBestLapMs > 0 ? Math.min(overallBestLapMs, candidateLap) : candidateLap;
  }

  const posInt = nonNegInt(position);
  const isTimeAttack = runLength === 'time-attack';
  const isWin = Boolean(won || (!isTimeAttack && posInt === 1));
  const isPodium = Boolean(podium || isWin || (!isTimeAttack && posInt >= 1 && posInt <= 3));
  const runTopSpeed = Math.min(420, nonNegInt(topSpeedKmh));
  const runScore = nonNegInt(score);
  const runOvertakes = nonNegInt(overtakes);

  const liveryCounts = { ...prev.liveryCounts };
  liveryCounts[runLivery] = nonNegInt(liveryCounts[runLivery]) + 1;

  const circuitCounts = { ...prev.circuitCounts };
  circuitCounts[runCircuit] = nonNegInt(circuitCounts[runCircuit]) + 1;

  const clearedCircuits = new Set(prev.clearedCircuits);
  if (completed || isPodium || candidateLap > 0) {
    clearedCircuits.add(runCircuit);
  }

  const nextBestScore = Math.max(prev.bestScore, runScore, runTopSpeed * 10);

  return persistSave(
    {
      ...prev,
      bestLapByCircuit,
      bestLapMs: overallBestLapMs,
      bestTimeMs: overallBestLapMs,
      podiums: prev.podiums + (isPodium ? 1 : 0),
      wins: prev.wins + (isWin ? 1 : 0),
      topSpeedKmh: Math.max(prev.topSpeedKmh, runTopSpeed),
      bestScore: nextBestScore,
      totalOvertakes: prev.totalOvertakes + runOvertakes,
      plays: prev.plays + 1,
      cleared: Boolean(prev.cleared || completed || isPodium || overallBestLapMs > 0),
      clearedCircuits: Array.from(clearedCircuits),
      liveryId: runLivery,
      liveryCounts,
      favoriteLivery: computeTopKey(liveryCounts, VALID_LIVERIES, runLivery),
      circuitId: runCircuit,
      circuitCounts,
      favoriteCircuit: computeTopKey(circuitCounts, VALID_CIRCUITS, runCircuit),
      raceLength: runLength,
      lastPlayed: Date.now(),
    },
    true
  );
}
