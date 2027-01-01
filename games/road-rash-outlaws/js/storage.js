export const SAVE_KEY = 'gamespark_road_rash_save_v1';
export const GAME_ID = 'road-rash-outlaws';

export const VALID_TRACKS = Object.freeze([
  'the-city',
  'the-peninsula',
  'pacific-highway',
  'napa-valley',
  'sierra-nevada',
]);

export const VALID_BIKES = Object.freeze([
  'shuriken-400',
  'diablo-750',
  'kamikaze-1000',
  'viper-gt-nitro',
]);

export const BIKE_PRICES = Object.freeze({
  'shuriken-400': 0,
  'diablo-750': 1200,
  'kamikaze-1000': 2800,
  'viper-gt-nitro': 5000,
});

export const VALID_CAMS = Object.freeze(['chase', 'fairing', 'helmet']);

const IDB_NAME = 'gamespark_cache_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'saves';

const DEFAULT_SAVE = Object.freeze({
  cash: 500,
  ownedBikes: ['shuriken-400'],
  clearedTracks: [],
  bestFinishes: {},
  bestTimesMs: {},
  bestFinishPos: 0,
  bestTimeMs: 0,
  totalKOs: 0,
  bestKOs: 0,
  bestScore: 0,
  wins: 0,
  busts: 0,
  wrecks: 0,
  plays: 0,
  cleared: false,
  bikeId: 'shuriken-400',
  favoriteBike: 'shuriken-400',
  bikeCounts: {},
  bikeDamage: {},
  trackId: 'the-city',
  camMode: 'chase',
  autoGas: false,
  muted: false,
  lastPlayed: 0,
});

function nonNegInt(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? Math.floor(num) : fallback;
}

function posInt(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
}

function clampDamage(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(100, Math.round(num));
}

function computeFavoriteBike(bikeCounts, fallbackBike) {
  let topBike = VALID_BIKES.includes(fallbackBike) ? fallbackBike : DEFAULT_SAVE.favoriteBike;
  let topCount = 0;
  for (let i = 0; i < VALID_BIKES.length; i += 1) {
    const id = VALID_BIKES[i];
    const c = posInt(bikeCounts[id]);
    if (c > topCount) {
      topCount = c;
      topBike = id;
    }
  }
  return topBike;
}

function normalizeSave(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};

  const ownedSet = new Set(['shuriken-400']);
  if (Array.isArray(src.ownedBikes)) {
    for (let i = 0; i < src.ownedBikes.length; i += 1) {
      const id = src.ownedBikes[i];
      if (typeof id === 'string' && VALID_BIKES.includes(id)) {
        ownedSet.add(id);
      }
    }
  }
  const ownedBikes = VALID_BIKES.filter((id) => ownedSet.has(id));

  const clearedTracks = Array.isArray(src.clearedTracks)
    ? VALID_TRACKS.filter((t) => src.clearedTracks.includes(t))
    : [];

  const bestFinishes = {};
  let overallBestPos = posInt(src.bestFinishPos);
  if (src.bestFinishes && typeof src.bestFinishes === 'object') {
    for (let i = 0; i < VALID_TRACKS.length; i += 1) {
      const tid = VALID_TRACKS[i];
      const pos = posInt(src.bestFinishes[tid]);
      if (pos >= 1 && pos <= 12) {
        bestFinishes[tid] = pos;
        overallBestPos = overallBestPos > 0 ? Math.min(overallBestPos, pos) : pos;
      }
    }
  }

  const bestTimesMs = {};
  let overallBestTime = posInt(src.bestTimeMs);
  if (src.bestTimesMs && typeof src.bestTimesMs === 'object') {
    for (let i = 0; i < VALID_TRACKS.length; i += 1) {
      const tid = VALID_TRACKS[i];
      const ms = posInt(src.bestTimesMs[tid]);
      if (ms > 0) {
        bestTimesMs[tid] = ms;
        overallBestTime = overallBestTime > 0 ? Math.min(overallBestTime, ms) : ms;
      }
    }
  }

  const bikeCounts = {};
  if (src.bikeCounts && typeof src.bikeCounts === 'object') {
    for (let i = 0; i < VALID_BIKES.length; i += 1) {
      const id = VALID_BIKES[i];
      const c = posInt(src.bikeCounts[id]);
      if (c > 0) bikeCounts[id] = c;
    }
  }

  const bikeDamage = {};
  if (src.bikeDamage && typeof src.bikeDamage === 'object') {
    for (let i = 0; i < VALID_BIKES.length; i += 1) {
      const id = VALID_BIKES[i];
      const dmg = clampDamage(src.bikeDamage[id]);
      if (dmg > 0) bikeDamage[id] = dmg;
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

  const trackId =
    typeof src.trackId === 'string' && VALID_TRACKS.includes(src.trackId)
      ? src.trackId
      : DEFAULT_SAVE.trackId;

  const camMode =
    typeof src.camMode === 'string' && VALID_CAMS.includes(src.camMode)
      ? src.camMode
      : DEFAULT_SAVE.camMode;

  const cash =
    src.cash === undefined || src.cash === null
      ? DEFAULT_SAVE.cash
      : nonNegInt(src.cash, DEFAULT_SAVE.cash);

  const totalKOs = nonNegInt(src.totalKOs, 0);
  const bestKOs = Math.max(nonNegInt(src.bestKOs, 0), 0);
  const bestScore = nonNegInt(src.bestScore, 0);
  const wins = nonNegInt(src.wins, 0);

  return {
    cash,
    ownedBikes,
    clearedTracks,
    bestFinishes,
    bestTimesMs,
    bestFinishPos: overallBestPos,
    bestTimeMs: overallBestTime,
    totalKOs,
    bestKOs,
    bestScore,
    wins,
    busts: nonNegInt(src.busts, 0),
    wrecks: nonNegInt(src.wrecks, 0),
    plays: nonNegInt(src.plays, 0),
    cleared: Boolean(src.cleared || wins > 0 || clearedTracks.length > 0),
    bikeId,
    favoriteBike,
    bikeCounts,
    bikeDamage,
    trackId,
    camMode,
    autoGas: Boolean(src.autoGas),
    muted: Boolean(src.muted),
    lastPlayed: posInt(src.lastPlayed),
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
  if ('bikeId' in partial) next.bikeId = partial.bikeId;
  if ('favoriteBike' in partial) next.favoriteBike = partial.favoriteBike;
  if ('trackId' in partial) next.trackId = partial.trackId;
  if ('camMode' in partial) next.camMode = partial.camMode;
  if ('autoGas' in partial) next.autoGas = Boolean(partial.autoGas);
  if ('muted' in partial) next.muted = Boolean(partial.muted);
  return persistSave(next, false);
}

export function buyBike(bikeId, costOverride) {
  const current = loadSave();
  if (typeof bikeId !== 'string' || !VALID_BIKES.includes(bikeId)) {
    return { ok: false, reason: 'invalid-bike', save: current };
  }
  if (current.ownedBikes.includes(bikeId)) {
    const save = persistSave({ ...current, bikeId }, false);
    return { ok: true, reason: 'already-owned', save };
  }
  const price =
    costOverride !== undefined ? nonNegInt(costOverride, BIKE_PRICES[bikeId]) : BIKE_PRICES[bikeId];
  if (current.cash < price) {
    return { ok: false, reason: 'insufficient-funds', save: current };
  }
  const save = persistSave(
    {
      ...current,
      cash: current.cash - price,
      ownedBikes: [...current.ownedBikes, bikeId],
      bikeId,
      lastPlayed: Date.now(),
    },
    true
  );
  return { ok: true, reason: 'purchased', save };
}

export function repairBike(bikeId, cost = 150) {
  const current = loadSave();
  const targetBike =
    typeof bikeId === 'string' && VALID_BIKES.includes(bikeId) ? bikeId : current.bikeId;
  const currentDmg = clampDamage(current.bikeDamage[targetBike]);
  if (currentDmg <= 0) {
    return { ok: false, reason: 'already-repaired', save: current };
  }
  const fee = nonNegInt(cost, 150);
  if (current.cash < fee) {
    return { ok: false, reason: 'insufficient-funds', save: current };
  }
  const nextDamage = { ...current.bikeDamage };
  delete nextDamage[targetBike];
  const save = persistSave(
    {
      ...current,
      cash: current.cash - fee,
      bikeDamage: nextDamage,
      lastPlayed: Date.now(),
    },
    true
  );
  return { ok: true, reason: 'repaired', save };
}

export function recordRace({
  trackId,
  bikeId,
  position = 0,
  timeMs = 0,
  prizeCash = 0,
  kos = 0,
  score = 0,
  busted = false,
  wrecked = false,
  bikeHealthPct,
  qualified,
} = {}) {
  const prev = loadSave();
  const runTrack =
    typeof trackId === 'string' && VALID_TRACKS.includes(trackId) ? trackId : prev.trackId;
  const runBike =
    typeof bikeId === 'string' && VALID_BIKES.includes(bikeId) ? bikeId : prev.bikeId;
  const runPos = posInt(position);
  const runTimeMs = posInt(timeMs);
  const runKos = nonNegInt(kos, 0);
  const runScore = nonNegInt(score, 0);
  const cashDelta = Math.trunc(Number(prizeCash) || 0);
  const isBusted = Boolean(busted);
  const isWrecked = Boolean(wrecked);
  const isQualified =
    qualified !== undefined
      ? Boolean(qualified)
      : !isBusted && !isWrecked && runPos >= 1 && runPos <= 3;
  const isWin = !isBusted && !isWrecked && runPos === 1;

  const clearedSet = new Set(prev.clearedTracks);
  if (isQualified) {
    clearedSet.add(runTrack);
  }

  const bestFinishes = { ...prev.bestFinishes };
  if (!isBusted && !isWrecked && runPos >= 1 && runPos <= 12) {
    const prevTrackPos = posInt(bestFinishes[runTrack]);
    bestFinishes[runTrack] = prevTrackPos > 0 ? Math.min(prevTrackPos, runPos) : runPos;
  }

  const bestTimesMs = { ...prev.bestTimesMs };
  if (!isBusted && !isWrecked && runTimeMs > 0) {
    const prevTrackTime = posInt(bestTimesMs[runTrack]);
    bestTimesMs[runTrack] = prevTrackTime > 0 ? Math.min(prevTrackTime, runTimeMs) : runTimeMs;
  }

  const bikeCounts = { ...prev.bikeCounts };
  bikeCounts[runBike] = posInt(bikeCounts[runBike]) + 1;

  const bikeDamage = { ...prev.bikeDamage };
  if (isWrecked) {
    bikeDamage[runBike] = 100;
  } else if (bikeHealthPct !== undefined && Number.isFinite(Number(bikeHealthPct))) {
    const dmg = clampDamage(100 - Number(bikeHealthPct));
    if (dmg > 0) bikeDamage[runBike] = dmg;
    else delete bikeDamage[runBike];
  }

  const nextCash = Math.max(0, prev.cash + cashDelta);
  const nextTotalKOs = prev.totalKOs + runKos;
  const nextBestKOs = Math.max(prev.bestKOs, runKos);
  const nextBestScore = Math.max(prev.bestScore, runScore, runKos * 400 + Math.max(0, cashDelta));
  const nextBestPos =
    !isBusted && !isWrecked && runPos >= 1 && runPos <= 12
      ? prev.bestFinishPos > 0
        ? Math.min(prev.bestFinishPos, runPos)
        : runPos
      : prev.bestFinishPos;
  const nextBestTime =
    !isBusted && !isWrecked && runTimeMs > 0
      ? prev.bestTimeMs > 0
        ? Math.min(prev.bestTimeMs, runTimeMs)
        : runTimeMs
      : prev.bestTimeMs;

  return persistSave(
    {
      ...prev,
      cash: nextCash,
      clearedTracks: VALID_TRACKS.filter((t) => clearedSet.has(t)),
      bestFinishes,
      bestTimesMs,
      bestFinishPos: nextBestPos,
      bestTimeMs: nextBestTime,
      totalKOs: nextTotalKOs,
      bestKOs: nextBestKOs,
      bestScore: nextBestScore,
      wins: prev.wins + (isWin ? 1 : 0),
      busts: prev.busts + (isBusted ? 1 : 0),
      wrecks: prev.wrecks + (isWrecked ? 1 : 0),
      plays: prev.plays + 1,
      cleared: Boolean(prev.cleared || isQualified || isWin || clearedSet.size > 0),
      bikeId: runBike,
      bikeCounts,
      bikeDamage,
      favoriteBike: computeFavoriteBike(bikeCounts, runBike),
      trackId: runTrack,
      lastPlayed: Date.now(),
    },
    true
  );
}
