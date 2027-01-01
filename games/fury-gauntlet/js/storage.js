export const SAVE_KEY = 'gamespark_fury_gauntlet_save_v1';

const GAME_ID = 'fury-gauntlet';

const VALID_RIGS = Object.freeze([
  'red-viper',
  'kostolom',
  'blue-thunder',
  'bastion',
  'pilorez',
  'toxic-crusher',
  'scorch',
  'reaper',
]);

const VALID_MODES = Object.freeze(['gauntlet', 'circuit', 'endless']);

const DEFAULT_SAVE = Object.freeze({
  bestScore: 0,
  bestTimeMs: 0,
  totalKos: 0,
  bestKos: 0,
  wins: 0,
  plays: 0,
  cleared: false,
  clearedModes: [],
  rigId: 'red-viper',
  mode: 'gauntlet',
  autoGas: null,
  camMode: 'chase',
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

  const wins = nonNegInt(src.wins);
  const bestKos = nonNegInt(src.bestKos);
  const totalKos = Math.max(nonNegInt(src.totalKos), bestKos);
  const rigId =
    typeof src.rigId === 'string' && VALID_RIGS.includes(src.rigId)
      ? src.rigId
      : DEFAULT_SAVE.rigId;
  const mode =
    typeof src.mode === 'string' && VALID_MODES.includes(src.mode)
      ? src.mode
      : DEFAULT_SAVE.mode;
  const autoGas =
    src.autoGas === null || src.autoGas === undefined ? null : Boolean(src.autoGas);
  const camMode =
    typeof src.camMode === 'string' && src.camMode.trim().length > 0
      ? src.camMode.trim()
      : DEFAULT_SAVE.camMode;

  return {
    bestScore: nonNegInt(src.bestScore),
    bestTimeMs: nonNegInt(src.bestTimeMs),
    totalKos,
    bestKos,
    wins,
    plays: nonNegInt(src.plays),
    cleared: Boolean(src.cleared || wins > 0 || clearedModes.length > 0),
    clearedModes,
    rigId,
    mode,
    autoGas,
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

function persistSave(data) {
  const normalized = normalizeSave(data);
  const json = JSON.stringify(normalized);
  writeLocalRaw(json);
  writeBridgeRaw(json);
  return normalized;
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
          stats,
        },
        '*'
      );
    }
  } catch {
    return;
  }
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
  if ('rigId' in partial) next.rigId = partial.rigId;
  if ('mode' in partial) next.mode = partial.mode;
  if ('autoGas' in partial) next.autoGas = partial.autoGas;
  if ('camMode' in partial) next.camMode = partial.camMode;
  if ('muted' in partial) next.muted = partial.muted;
  return persistSave(next);
}

export function recordRun({
  won = false,
  position = 0,
  timeMs = 0,
  kos = 0,
  score = 0,
  rigId,
  mode,
  completed,
  wrecked,
} = {}) {
  const prev = loadSave();
  const isWin = Boolean(won);
  const runScore = nonNegInt(score);
  const runKos = nonNegInt(kos);
  const runTimeMs = nonNegInt(timeMs);
  const runPos = nonNegInt(position);
  const runMode =
    typeof mode === 'string' && VALID_MODES.includes(mode) ? mode : prev.mode;
  const runRig =
    typeof rigId === 'string' && VALID_RIGS.includes(rigId) ? rigId : prev.rigId;

  const clearedModes = new Set(prev.clearedModes);
  if (isWin && VALID_MODES.includes(runMode)) {
    clearedModes.add(runMode);
  }

  const raceCompleted =
    completed !== undefined
      ? Boolean(completed)
      : wrecked
        ? false
        : isWin || (runMode !== 'endless' && runTimeMs > 0 && runPos >= 1 && runPos <= 8);

  let bestTimeMs = prev.bestTimeMs;
  if (raceCompleted && runTimeMs > 0) {
    bestTimeMs = bestTimeMs > 0 ? Math.min(bestTimeMs, runTimeMs) : runTimeMs;
  }

  const saved = persistSave({
    ...prev,
    bestScore: Math.max(prev.bestScore, runScore),
    bestTimeMs,
    totalKos: prev.totalKos + runKos,
    bestKos: Math.max(prev.bestKos, runKos),
    wins: prev.wins + (isWin ? 1 : 0),
    plays: prev.plays + 1,
    cleared: Boolean(prev.cleared || isWin),
    clearedModes: Array.from(clearedModes),
    rigId: runRig,
    mode: runMode,
    lastPlayed: Date.now(),
  });

  notifyParentHub(saved);
  return saved;
}
