export const SAVE_KEY = 'gamespark_alpine_moto_save_v1';
export const GAME_ID = 'alpine-moto-sim';

export const VALID_BIKES = Object.freeze([
  'bonneville-1200',
  'himalaya-450',
  'thruxton-rs',
  'alpen-900',
]);

export const VALID_MODES = Object.freeze([
  'cruise',
  'time-trial',
  'pack-race',
]);

export const VALID_GEARBOXES = Object.freeze(['auto', 'manual']);
export const VALID_CAMS = Object.freeze(['chase', 'cockpit']);

const IDB_NAME = 'gamespark_cache_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'saves';

const DEFAULT_SAVE = Object.freeze({
  bestLapMs: 0,
  bestTimeMs: 0,
  totalKm: 0,
  bestDistanceKm: 0,
  bestStuntScore: 0,
  bestScore: 0,
  bestWheelieSec: 0,
  wins: 0,
  plays: 0,
  cleared: false,
  clearedModes: [],
  favoriteBike: 'bonneville-1200',
  bikeId: 'bonneville-1200',
  bikeCounts: {},
  mode: 'cruise',
  gearbox: 'auto',
  camMode: 'chase',
  assists: {
    abs: true,
    tcs: true,
    wheelie: true,
    headlight: false,
  },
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

function computeFavoriteBike(bikeCounts, fallbackBike) {
  let topBike = VALID_BIKES.includes(fallbackBike) ? fallbackBike : DEFAULT_SAVE.favoriteBike;
  let topCount = 0;
  for (let i = 0; i < VALID_BIKES.length; i += 1) {
    const id = VALID_BIKES[i];
    const c = nonNegInt(bikeCounts[id]);
    if (c > topCount) {
      topCount = c;
      topBike = id;
    }
  }
  return topBike;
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

  const bikeCounts = {};
  if (src.bikeCounts && typeof src.bikeCounts === 'object') {
    for (let i = 0; i < VALID_BIKES.length; i += 1) {
      const id = VALID_BIKES[i];
      const count = nonNegInt(src.bikeCounts[id]);
      if (count > 0) bikeCounts[id] = count;
    }
  }

  const bikeId =
    typeof src.bikeId === 'string' && VALID_BIKES.includes(src.bikeId)
      ? src.bikeId
      : DEFAULT_SAVE.bikeId;

  const favoriteBike =
    Object.keys(bikeCounts).length > 0
      ? computeFavoriteBike(bikeCounts, bikeId)
      : typeof src.favoriteBike === 'string' && VALID_BIKES.includes(src.favoriteBike)
        ? src.favoriteBike
        : bikeId;

  const mode =
    typeof src.mode === 'string' && VALID_MODES.includes(src.mode)
      ? src.mode
      : DEFAULT_SAVE.mode;

  const gearbox =
    typeof src.gearbox === 'string' && VALID_GEARBOXES.includes(src.gearbox)
      ? src.gearbox
      : DEFAULT_SAVE.gearbox;

  const camMode =
    typeof src.camMode === 'string' && VALID_CAMS.includes(src.camMode)
      ? src.camMode
      : DEFAULT_SAVE.camMode;

  const rawAssists = src.assists && typeof src.assists === 'object' ? src.assists : {};
  const assists = {
    abs: rawAssists.abs === undefined ? true : Boolean(rawAssists.abs),
    tcs: rawAssists.tcs === undefined ? true : Boolean(rawAssists.tcs),
    wheelie: rawAssists.wheelie === undefined ? true : Boolean(rawAssists.wheelie),
    headlight: rawAssists.headlight === undefined ? false : Boolean(rawAssists.headlight),
  };

  const bestLapMs = nonNegInt(src.bestLapMs || src.bestTimeMs);
  const bestStuntScore = nonNegInt(src.bestStuntScore);
  const bestScore = Math.max(nonNegInt(src.bestScore), bestStuntScore);
  const wins = nonNegInt(src.wins);

  return {
    bestLapMs,
    bestTimeMs: bestLapMs,
    totalKm: nonNegFloat(src.totalKm, 2),
    bestDistanceKm: nonNegFloat(src.bestDistanceKm, 2),
    bestStuntScore,
    bestScore,
    bestWheelieSec: nonNegFloat(src.bestWheelieSec, 1),
    wins,
    plays: nonNegInt(src.plays),
    cleared: Boolean(src.cleared || wins > 0 || clearedModes.length > 0 || bestLapMs > 0),
    clearedModes,
    favoriteBike,
    bikeId,
    bikeCounts,
    mode,
    gearbox,
    camMode,
    assists,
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
    assists: { ...current.assists },
  };
  if ('bikeId' in partial) next.bikeId = partial.bikeId;
  if ('favoriteBike' in partial) next.favoriteBike = partial.favoriteBike;
  if ('mode' in partial) next.mode = partial.mode;
  if ('gearbox' in partial) next.gearbox = partial.gearbox;
  if ('camMode' in partial) next.camMode = partial.camMode;
  if ('muted' in partial) next.muted = partial.muted;
  if (partial.assists && typeof partial.assists === 'object') {
    if ('abs' in partial.assists) next.assists.abs = Boolean(partial.assists.abs);
    if ('tcs' in partial.assists) next.assists.tcs = Boolean(partial.assists.tcs);
    if ('wheelie' in partial.assists) next.assists.wheelie = Boolean(partial.assists.wheelie);
    if ('headlight' in partial.assists) next.assists.headlight = Boolean(partial.assists.headlight);
  }
  return persistSave(next, false);
}

export function recordRide({
  lapTimeMs = 0,
  distanceKm = 0,
  stuntScore = 0,
  score = 0,
  wheelieSec = 0,
  won = false,
  position = 0,
  completed = false,
  bikeId,
  mode,
  gearbox,
} = {}) {
  const prev = loadSave();
  const runLapMs = nonNegInt(lapTimeMs);
  const runDistKm = nonNegFloat(distanceKm, 2);
  const runStunt = Math.max(nonNegInt(stuntScore), nonNegInt(score));
  const runWheelie = nonNegFloat(wheelieSec, 1);
  const isWin = Boolean(won || (mode === 'pack-race' && Number(position) === 1));
  const runBike =
    typeof bikeId === 'string' && VALID_BIKES.includes(bikeId) ? bikeId : prev.bikeId;
  const runMode =
    typeof mode === 'string' && VALID_MODES.includes(mode) ? mode : prev.mode;
  const runGearbox =
    typeof gearbox === 'string' && VALID_GEARBOXES.includes(gearbox)
      ? gearbox
      : prev.gearbox;

  const bikeCounts = { ...prev.bikeCounts };
  bikeCounts[runBike] = nonNegInt(bikeCounts[runBike]) + 1;

  const clearedModes = new Set(prev.clearedModes);
  if (completed || isWin || runLapMs > 0) {
    clearedModes.add(runMode);
  }

  let bestLapMs = prev.bestLapMs;
  if (runLapMs > 0) {
    bestLapMs = bestLapMs > 0 ? Math.min(bestLapMs, runLapMs) : runLapMs;
  }

  const nextTotalKm = nonNegFloat(prev.totalKm + runDistKm, 2);
  const nextBestStunt = Math.max(prev.bestStuntScore, runStunt);
  const nextBestScore = Math.max(prev.bestScore, nextBestStunt, Math.round(nextTotalKm * 100));

  return persistSave(
    {
      ...prev,
      bestLapMs,
      bestTimeMs: bestLapMs,
      totalKm: nextTotalKm,
      bestDistanceKm: Math.max(prev.bestDistanceKm, runDistKm),
      bestStuntScore: nextBestStunt,
      bestScore: nextBestScore,
      bestWheelieSec: Math.max(prev.bestWheelieSec, runWheelie),
      wins: prev.wins + (isWin ? 1 : 0),
      plays: prev.plays + 1,
      cleared: Boolean(prev.cleared || completed || isWin || bestLapMs > 0),
      clearedModes: Array.from(clearedModes),
      bikeId: runBike,
      bikeCounts,
      favoriteBike: computeFavoriteBike(bikeCounts, runBike),
      mode: runMode,
      gearbox: runGearbox,
      lastPlayed: Date.now(),
    },
    true
  );
}
