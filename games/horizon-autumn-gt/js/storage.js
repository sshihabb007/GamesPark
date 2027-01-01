export const SAVE_KEY = 'gamespark_horizon_autumn_save_v1';
export const GAME_ID = 'horizon-autumn-gt';

export const VALID_CARS = Object.freeze([
  'rs6-avant',
  'apex-gtr',
  'v10-huracan',
  'rally-evo',
  'highland-4x4',
]);

export const VALID_PLATES = Object.freeze([
  'SHIHAB 07',
  'MHS 007',
  'HORIZON',
]);

export const VALID_MODES = Object.freeze([
  'free-roam',
  'drift-zone',
  'street-race',
]);

export const VALID_CAMS = Object.freeze(['chase', 'hood', 'orbit']);

const IDB_NAME = 'gamespark_cache_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'saves';

const DEFAULT_SAVE = Object.freeze({
  bestSkillChain: 0,
  bestDriftScore: 0,
  topSpeedKmh: 0,
  bestScore: 0,
  bestRaceTimeMs: 0,
  bestTimeMs: 0,
  totalKm: 0,
  bestDistanceKm: 0,
  totalWaterSplashes: 0,
  raceWins: 0,
  wins: 0,
  plays: 0,
  cleared: false,
  clearedModes: [],
  favoriteCar: 'rs6-avant',
  carId: 'rs6-avant',
  carCounts: {},
  favoritePlate: 'SHIHAB 07',
  plate: 'SHIHAB 07',
  plateCounts: {},
  mode: 'free-roam',
  camMode: 'chase',
  headlights: false,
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

function computeTopChoice(counts, validList, fallbackValue, defaultValue) {
  let winner = validList.includes(fallbackValue) ? fallbackValue : defaultValue;
  let maxCount = 0;
  for (let i = 0; i < validList.length; i += 1) {
    const id = validList[i];
    const count = nonNegInt(counts[id]);
    if (count > maxCount) {
      maxCount = count;
      winner = id;
    }
  }
  return winner;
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

  const carCounts = {};
  if (src.carCounts && typeof src.carCounts === 'object') {
    for (let i = 0; i < VALID_CARS.length; i += 1) {
      const id = VALID_CARS[i];
      const count = nonNegInt(src.carCounts[id]);
      if (count > 0) carCounts[id] = count;
    }
  }

  const plateCounts = {};
  if (src.plateCounts && typeof src.plateCounts === 'object') {
    for (let i = 0; i < VALID_PLATES.length; i += 1) {
      const p = VALID_PLATES[i];
      const count = nonNegInt(src.plateCounts[p]);
      if (count > 0) plateCounts[p] = count;
    }
  }

  const carId =
    typeof src.carId === 'string' && VALID_CARS.includes(src.carId)
      ? src.carId
      : DEFAULT_SAVE.carId;

  const favoriteCar =
    Object.keys(carCounts).length > 0
      ? computeTopChoice(carCounts, VALID_CARS, carId, DEFAULT_SAVE.favoriteCar)
      : typeof src.favoriteCar === 'string' && VALID_CARS.includes(src.favoriteCar)
        ? src.favoriteCar
        : carId;

  const plate =
    typeof src.plate === 'string' && VALID_PLATES.includes(src.plate)
      ? src.plate
      : DEFAULT_SAVE.plate;

  const favoritePlate =
    Object.keys(plateCounts).length > 0
      ? computeTopChoice(plateCounts, VALID_PLATES, plate, DEFAULT_SAVE.favoritePlate)
      : typeof src.favoritePlate === 'string' && VALID_PLATES.includes(src.favoritePlate)
        ? src.favoritePlate
        : plate;

  const mode =
    typeof src.mode === 'string' && VALID_MODES.includes(src.mode)
      ? src.mode
      : DEFAULT_SAVE.mode;

  const camMode =
    typeof src.camMode === 'string' && VALID_CAMS.includes(src.camMode)
      ? src.camMode
      : DEFAULT_SAVE.camMode;

  const bestSkillChain = nonNegInt(src.bestSkillChain);
  const bestDriftScore = nonNegInt(src.bestDriftScore);
  const topSpeedKmh = nonNegInt(src.topSpeedKmh);
  const bestScore = Math.max(nonNegInt(src.bestScore), bestSkillChain, bestDriftScore);
  const bestRaceTimeMs = nonNegInt(src.bestRaceTimeMs || src.bestTimeMs);
  const raceWins = Math.max(nonNegInt(src.raceWins), nonNegInt(src.wins));

  return {
    bestSkillChain,
    bestDriftScore,
    topSpeedKmh,
    bestScore,
    bestRaceTimeMs,
    bestTimeMs: bestRaceTimeMs,
    totalKm: nonNegFloat(src.totalKm, 2),
    bestDistanceKm: nonNegFloat(src.bestDistanceKm, 2),
    totalWaterSplashes: nonNegInt(src.totalWaterSplashes),
    raceWins,
    wins: raceWins,
    plays: nonNegInt(src.plays),
    cleared: Boolean(src.cleared || raceWins > 0 || clearedModes.length > 0),
    clearedModes,
    favoriteCar,
    carId,
    carCounts,
    favoritePlate,
    plate,
    plateCounts,
    mode,
    camMode,
    headlights: Boolean(src.headlights),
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
  const next = { ...current };
  if ('carId' in partial) next.carId = partial.carId;
  if ('favoriteCar' in partial) next.favoriteCar = partial.favoriteCar;
  if ('plate' in partial) next.plate = partial.plate;
  if ('favoritePlate' in partial) next.favoritePlate = partial.favoritePlate;
  if ('mode' in partial) next.mode = partial.mode;
  if ('camMode' in partial) next.camMode = partial.camMode;
  if ('headlights' in partial) next.headlights = Boolean(partial.headlights);
  if ('muted' in partial) next.muted = Boolean(partial.muted);
  return persistSave(next, false);
}

export function recordDrive({
  skillChain = 0,
  driftScore = 0,
  topSpeedKmh = 0,
  speedTrapKmh = 0,
  score = 0,
  raceTimeMs = 0,
  timeMs = 0,
  distanceKm = 0,
  waterSplashes = 0,
  won = false,
  position = 0,
  completed = false,
  carId,
  plate,
  mode,
} = {}) {
  const prev = loadSave();
  const runChain = nonNegInt(skillChain);
  const runDrift = nonNegInt(driftScore);
  const runSpeed = Math.max(nonNegInt(topSpeedKmh), nonNegInt(speedTrapKmh));
  const runScore = Math.max(nonNegInt(score), runChain, runDrift);
  const runTimeMs = nonNegInt(raceTimeMs || timeMs);
  const runDistKm = nonNegFloat(distanceKm, 2);
  const runSplashes = nonNegInt(waterSplashes);
  const runMode =
    typeof mode === 'string' && VALID_MODES.includes(mode) ? mode : prev.mode;
  const runCar =
    typeof carId === 'string' && VALID_CARS.includes(carId) ? carId : prev.carId;
  const runPlate =
    typeof plate === 'string' && VALID_PLATES.includes(plate) ? plate : prev.plate;
  const isWin = Boolean(won || (runMode === 'street-race' && Number(position) === 1));

  const carCounts = { ...prev.carCounts };
  carCounts[runCar] = nonNegInt(carCounts[runCar]) + 1;

  const plateCounts = { ...prev.plateCounts };
  plateCounts[runPlate] = nonNegInt(plateCounts[runPlate]) + 1;

  const clearedModes = new Set(prev.clearedModes);
  if (completed || isWin || (runMode === 'drift-zone' && runDrift >= 5000)) {
    clearedModes.add(runMode);
  }

  let bestRaceTimeMs = prev.bestRaceTimeMs;
  if (runMode === 'street-race' && (completed || isWin) && runTimeMs > 0) {
    bestRaceTimeMs = bestRaceTimeMs > 0 ? Math.min(bestRaceTimeMs, runTimeMs) : runTimeMs;
  }

  const nextBestChain = Math.max(prev.bestSkillChain, runChain);
  const nextBestDrift = Math.max(prev.bestDriftScore, runDrift);
  const nextTopSpeed = Math.max(prev.topSpeedKmh, runSpeed);
  const nextBestScore = Math.max(prev.bestScore, runScore, nextBestChain, nextBestDrift);
  const nextRaceWins = prev.raceWins + (isWin ? 1 : 0);

  return persistSave(
    {
      ...prev,
      bestSkillChain: nextBestChain,
      bestDriftScore: nextBestDrift,
      topSpeedKmh: nextTopSpeed,
      bestScore: nextBestScore,
      bestRaceTimeMs,
      bestTimeMs: bestRaceTimeMs,
      totalKm: nonNegFloat(prev.totalKm + runDistKm, 2),
      bestDistanceKm: Math.max(prev.bestDistanceKm, runDistKm),
      totalWaterSplashes: prev.totalWaterSplashes + runSplashes,
      raceWins: nextRaceWins,
      wins: nextRaceWins,
      plays: prev.plays + 1,
      cleared: Boolean(prev.cleared || isWin || clearedModes.length > 0),
      clearedModes: Array.from(clearedModes),
      carId: runCar,
      carCounts,
      favoriteCar: computeTopChoice(carCounts, VALID_CARS, runCar, DEFAULT_SAVE.favoriteCar),
      plate: runPlate,
      plateCounts,
      favoritePlate: computeTopChoice(plateCounts, VALID_PLATES, runPlate, DEFAULT_SAVE.favoritePlate),
      mode: runMode,
      lastPlayed: Date.now(),
    },
    true
  );
}

export const recordRun = recordDrive;
