export const SAVE_KEY = 'gamespark_apex_climb_save_v1';
export const GAME_ID = 'apex-climb-3d';

export const VALID_VEHICLES = Object.freeze([
  'crimson-jeep',
  'baja-buggy',
  'dirt-moto',
  'monster-6x6',
  'arctic-cat',
]);

export const VALID_BIOMES = Object.freeze([
  'alpine-hills',
  'canyon-gorge',
  'arctic-ridge',
  'sunset-dunes',
]);

export const VALID_QUALITY_TIERS = Object.freeze(['ultra', 'high', 'eco']);

export const UPGRADE_STATS = Object.freeze(['engine', 'suspension', 'tires', 'fuel']);
export const UPGRADE_MAX_LEVEL = 5;
export const UPGRADE_COSTS = Object.freeze({
  1: 100,
  2: 250,
  3: 500,
  4: 900,
});

export const STARTER_COINS = 250;

const IDB_NAME = 'gamespark_cache_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'saves';

const DEFAULT_SAVE = Object.freeze({
  coins: STARTER_COINS,
  bestDistanceByBiome: Object.freeze({
    'alpine-hills': 0,
    'canyon-gorge': 0,
    'arctic-ridge': 0,
    'sunset-dunes': 0,
  }),
  bestDistanceOverall: 0,
  bestScore: 0,
  totalDistanceM: 0,
  totalFlips: 0,
  bestFlipsInRun: 0,
  plays: 0,
  cleared: false,
  selectedVehicle: 'crimson-jeep',
  selectedBiome: 'alpine-hills',
  upgrades: Object.freeze({
    engine: 1,
    suspension: 1,
    tires: 1,
    fuel: 1,
  }),
  qualityTier: 'high',
  muted: false,
  lastPlayed: 0,
});

function nonNegInt(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
}

function clampUpgradeLevel(value) {
  const num = Math.floor(Number(value));
  if (!Number.isFinite(num) || num < 1) return 1;
  return Math.min(UPGRADE_MAX_LEVEL, num);
}

export function getUpgradeCost(currentLevel) {
  const lvl = clampUpgradeLevel(currentLevel);
  if (lvl >= UPGRADE_MAX_LEVEL) return 0;
  return UPGRADE_COSTS[lvl] || 0;
}

function normalizeSave(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};

  const coins = src.coins === undefined ? STARTER_COINS : nonNegInt(src.coins);

  const rawByBiome =
    src.bestDistanceByBiome && typeof src.bestDistanceByBiome === 'object'
      ? src.bestDistanceByBiome
      : {};
  const bestDistanceByBiome = {};
  let maxBiomeDist = 0;
  for (let i = 0; i < VALID_BIOMES.length; i += 1) {
    const biomeId = VALID_BIOMES[i];
    const dist = nonNegInt(rawByBiome[biomeId]);
    bestDistanceByBiome[biomeId] = dist;
    if (dist > maxBiomeDist) maxBiomeDist = dist;
  }

  const bestDistanceOverall = Math.max(nonNegInt(src.bestDistanceOverall), maxBiomeDist);
  const totalDistanceM = Math.max(nonNegInt(src.totalDistanceM), bestDistanceOverall);
  const totalFlips = nonNegInt(src.totalFlips);
  const bestFlipsInRun = Math.min(totalFlips || nonNegInt(src.bestFlipsInRun), nonNegInt(src.bestFlipsInRun));
  const bestScore = Math.max(nonNegInt(src.bestScore), bestDistanceOverall);

  const selectedVehicle =
    typeof src.selectedVehicle === 'string' && VALID_VEHICLES.includes(src.selectedVehicle)
      ? src.selectedVehicle
      : DEFAULT_SAVE.selectedVehicle;

  const selectedBiome =
    typeof src.selectedBiome === 'string' && VALID_BIOMES.includes(src.selectedBiome)
      ? src.selectedBiome
      : DEFAULT_SAVE.selectedBiome;

  const rawUpgrades = src.upgrades && typeof src.upgrades === 'object' ? src.upgrades : {};
  const upgrades = {
    engine: clampUpgradeLevel(rawUpgrades.engine),
    suspension: clampUpgradeLevel(rawUpgrades.suspension),
    tires: clampUpgradeLevel(rawUpgrades.tires),
    fuel: clampUpgradeLevel(rawUpgrades.fuel),
  };

  const qualityTier =
    typeof src.qualityTier === 'string' && VALID_QUALITY_TIERS.includes(src.qualityTier)
      ? src.qualityTier
      : DEFAULT_SAVE.qualityTier;

  return {
    coins,
    bestDistanceByBiome,
    bestDistanceOverall,
    bestScore,
    totalDistanceM,
    totalFlips,
    bestFlipsInRun,
    plays: nonNegInt(src.plays),
    cleared: Boolean(src.cleared || bestDistanceOverall >= 500),
    selectedVehicle,
    selectedBiome,
    upgrades,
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

export function savePrefs(partial) {
  const current = loadSave();
  if (!partial || typeof partial !== 'object') {
    return current;
  }
  const next = {
    ...current,
    bestDistanceByBiome: { ...current.bestDistanceByBiome },
    upgrades: { ...current.upgrades },
  };
  if ('selectedVehicle' in partial) next.selectedVehicle = partial.selectedVehicle;
  if ('selectedBiome' in partial) next.selectedBiome = partial.selectedBiome;
  if ('qualityTier' in partial) next.qualityTier = partial.qualityTier;
  if ('muted' in partial) next.muted = Boolean(partial.muted);
  if ('coins' in partial) next.coins = nonNegInt(partial.coins);
  if (partial.upgrades && typeof partial.upgrades === 'object') {
    for (let i = 0; i < UPGRADE_STATS.length; i += 1) {
      const stat = UPGRADE_STATS[i];
      if (stat in partial.upgrades) {
        next.upgrades[stat] = clampUpgradeLevel(partial.upgrades[stat]);
      }
    }
  }
  return persistSave(next, false);
}

export function addCoins(delta) {
  const amount = nonNegInt(delta);
  const current = loadSave();
  if (amount <= 0) return current;
  return persistSave(
    {
      ...current,
      coins: current.coins + amount,
      lastPlayed: Date.now(),
    },
    true
  );
}

export function buyUpgrade(stat) {
  const current = loadSave();
  if (typeof stat !== 'string' || !UPGRADE_STATS.includes(stat)) {
    return {
      ok: false,
      reason: 'invalid-stat',
      stat,
      level: 0,
      cost: 0,
      nextCost: 0,
      coins: current.coins,
      upgrades: { ...current.upgrades },
      save: current,
    };
  }

  const level = clampUpgradeLevel(current.upgrades[stat]);
  if (level >= UPGRADE_MAX_LEVEL) {
    return {
      ok: false,
      reason: 'maxed',
      stat,
      level: UPGRADE_MAX_LEVEL,
      cost: 0,
      nextCost: 0,
      coins: current.coins,
      upgrades: { ...current.upgrades },
      save: current,
    };
  }

  const cost = getUpgradeCost(level);
  if (current.coins < cost) {
    return {
      ok: false,
      reason: 'insufficient-coins',
      stat,
      level,
      cost,
      nextCost: cost,
      coins: current.coins,
      upgrades: { ...current.upgrades },
      save: current,
    };
  }

  const nextLevel = level + 1;
  const nextUpgrades = {
    ...current.upgrades,
    [stat]: nextLevel,
  };
  const saved = persistSave(
    {
      ...current,
      coins: current.coins - cost,
      upgrades: nextUpgrades,
      lastPlayed: Date.now(),
    },
    true
  );

  return {
    ok: true,
    stat,
    level: nextLevel,
    cost,
    nextCost: getUpgradeCost(nextLevel),
    coins: saved.coins,
    upgrades: { ...saved.upgrades },
    save: saved,
  };
}

export function recordRun({
  distanceM = 0,
  coinsEarned = 0,
  flips = 0,
  biome,
  vehicle,
} = {}) {
  const prev = loadSave();
  const runDist = nonNegInt(distanceM);
  const runCoins = nonNegInt(coinsEarned);
  const runFlips = nonNegInt(flips);
  const runBiome =
    typeof biome === 'string' && VALID_BIOMES.includes(biome) ? biome : prev.selectedBiome;
  const runVehicle =
    typeof vehicle === 'string' && VALID_VEHICLES.includes(vehicle)
      ? vehicle
      : prev.selectedVehicle;

  const bestDistanceByBiome = { ...prev.bestDistanceByBiome };
  bestDistanceByBiome[runBiome] = Math.max(nonNegInt(bestDistanceByBiome[runBiome]), runDist);
  const bestDistanceOverall = Math.max(prev.bestDistanceOverall, bestDistanceByBiome[runBiome]);

  return persistSave(
    {
      ...prev,
      coins: prev.coins + runCoins,
      bestDistanceByBiome,
      bestDistanceOverall,
      bestScore: Math.max(prev.bestScore, bestDistanceOverall),
      totalDistanceM: prev.totalDistanceM + runDist,
      totalFlips: prev.totalFlips + runFlips,
      bestFlipsInRun: Math.max(prev.bestFlipsInRun, runFlips),
      plays: prev.plays + 1,
      cleared: Boolean(prev.cleared || bestDistanceOverall >= 500),
      selectedBiome: runBiome,
      selectedVehicle: runVehicle,
      lastPlayed: Date.now(),
    },
    true
  );
}

export class ApexClimbStorage {
  static SAVE_KEY = SAVE_KEY;
  static GAME_ID = GAME_ID;
  static VALID_VEHICLES = VALID_VEHICLES;
  static VALID_BIOMES = VALID_BIOMES;
  static VALID_QUALITY_TIERS = VALID_QUALITY_TIERS;
  static UPGRADE_STATS = UPGRADE_STATS;
  static UPGRADE_MAX_LEVEL = UPGRADE_MAX_LEVEL;
  static UPGRADE_COSTS = UPGRADE_COSTS;
  static STARTER_COINS = STARTER_COINS;

  static load() {
    return loadSave();
  }

  static save(data, broadcast = true) {
    return persistSave(data, broadcast);
  }

  static savePrefs(partial) {
    return savePrefs(partial);
  }

  static addCoins(delta) {
    return addCoins(delta);
  }

  static getUpgradeCost(statOrLevel, levelOverride) {
    if (typeof statOrLevel === 'string' && UPGRADE_STATS.includes(statOrLevel)) {
      const lvl =
        levelOverride !== undefined ? levelOverride : loadSave().upgrades[statOrLevel];
      return getUpgradeCost(lvl);
    }
    return getUpgradeCost(statOrLevel);
  }

  static buyUpgrade(stat) {
    return buyUpgrade(stat);
  }

  static recordRun(runData) {
    return recordRun(runData);
  }

  static reset() {
    return persistSave(DEFAULT_SAVE, true);
  }

  load() {
    return ApexClimbStorage.load();
  }

  save(data, broadcast = true) {
    return ApexClimbStorage.save(data, broadcast);
  }

  savePrefs(partial) {
    return ApexClimbStorage.savePrefs(partial);
  }

  addCoins(delta) {
    return ApexClimbStorage.addCoins(delta);
  }

  getUpgradeCost(statOrLevel, levelOverride) {
    return ApexClimbStorage.getUpgradeCost(statOrLevel, levelOverride);
  }

  buyUpgrade(stat) {
    return ApexClimbStorage.buyUpgrade(stat);
  }

  recordRun(runData) {
    return ApexClimbStorage.recordRun(runData);
  }

  reset() {
    return ApexClimbStorage.reset();
  }
}

export default ApexClimbStorage;
