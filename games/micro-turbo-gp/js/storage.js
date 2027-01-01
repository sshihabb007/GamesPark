export const SAVE_KEY = 'gamespark_micro_turbo_save_v1';

const GAME_ID = 'micro-turbo-gp';

export const VALID_RACERS = Object.freeze(['pip', 'clover', 'mochi', 'bramble']);

export const VALID_TRACKS = Object.freeze([
  'breakfast-bash',
  'petal-park',
  'midnight-express',
  'grand-prix',
]);

export const VALID_MODES = Object.freeze(['sprint', 'stunt']);

function emptyTrackMap() {
  return {
    'breakfast-bash': 0,
    'petal-park': 0,
    'midnight-express': 0,
    'grand-prix': 0,
  };
}

function emptyRacerCounts() {
  return {
    pip: 0,
    clover: 0,
    mochi: 0,
    bramble: 0,
  };
}

const DEFAULT_SAVE = Object.freeze({
  bestScore: 0,
  bestScoresByTrack: Object.freeze(emptyTrackMap()),
  bestTimesByTrack: Object.freeze(emptyTrackMap()),
  bestStuntCombo: 0,
  bestStuntChain: 0,
  totalStars: 0,
  bestStars: 0,
  cupsWon: 0,
  wins: 0,
  plays: 0,
  cleared: false,
  clearedTracks: Object.freeze([]),
  racerPlayCounts: Object.freeze(emptyRacerCounts()),
  favoriteRacer: 'pip',
  racerId: 'pip',
  trackId: 'breakfast-bash',
  mode: 'sprint',
  camMode: 'chase',
  muted: false,
  lastPlayed: 0,
});

function nonNegInt(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
}

function normalizeTrackMap(rawMap) {
  const out = emptyTrackMap();
  if (!rawMap || typeof rawMap !== 'object') return out;
  for (let i = 0; i < VALID_TRACKS.length; i += 1) {
    const key = VALID_TRACKS[i];
    out[key] = nonNegInt(rawMap[key]);
  }
  return out;
}

function normalizeRacerCounts(rawCounts) {
  const out = emptyRacerCounts();
  if (!rawCounts || typeof rawCounts !== 'object') return out;
  for (let i = 0; i < VALID_RACERS.length; i += 1) {
    const key = VALID_RACERS[i];
    out[key] = nonNegInt(rawCounts[key]);
  }
  return out;
}

function computeFavoriteRacer(counts, fallbackRacer) {
  let best = VALID_RACERS.includes(fallbackRacer) ? fallbackRacer : 'pip';
  let bestCount = -1;
  for (let i = 0; i < VALID_RACERS.length; i += 1) {
    const id = VALID_RACERS[i];
    const count = nonNegInt(counts[id]);
    if (count > bestCount && count > 0) {
      bestCount = count;
      best = id;
    }
  }
  return best;
}

function normalizeSave(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const bestScoresByTrack = normalizeTrackMap(src.bestScoresByTrack);
  const bestTimesByTrack = normalizeTrackMap(src.bestTimesByTrack);
  const racerPlayCounts = normalizeRacerCounts(src.racerPlayCounts);

  const trackMaxScore = Math.max(
    bestScoresByTrack['breakfast-bash'],
    bestScoresByTrack['petal-park'],
    bestScoresByTrack['midnight-express'],
    bestScoresByTrack['grand-prix']
  );

  const clearedTracks = Array.isArray(src.clearedTracks)
    ? Array.from(
        new Set(
          src.clearedTracks.filter((t) => typeof t === 'string' && VALID_TRACKS.includes(t))
        )
      )
    : [];

  const racerId =
    typeof src.racerId === 'string' && VALID_RACERS.includes(src.racerId)
      ? src.racerId
      : DEFAULT_SAVE.racerId;
  const trackId =
    typeof src.trackId === 'string' && VALID_TRACKS.includes(src.trackId)
      ? src.trackId
      : DEFAULT_SAVE.trackId;
  const mode =
    typeof src.mode === 'string' && VALID_MODES.includes(src.mode)
      ? src.mode
      : DEFAULT_SAVE.mode;
  const camMode =
    typeof src.camMode === 'string' && src.camMode.trim().length > 0
      ? src.camMode.trim()
      : DEFAULT_SAVE.camMode;

  const bestStars = nonNegInt(src.bestStars);
  const totalStars = Math.max(nonNegInt(src.totalStars), bestStars);
  const cupsWon = nonNegInt(src.cupsWon);
  const wins = Math.max(nonNegInt(src.wins), cupsWon);
  const favoriteRacer =
    typeof src.favoriteRacer === 'string' && VALID_RACERS.includes(src.favoriteRacer)
      ? computeFavoriteRacer(racerPlayCounts, src.favoriteRacer)
      : computeFavoriteRacer(racerPlayCounts, racerId);

  return {
    bestScore: Math.max(nonNegInt(src.bestScore), trackMaxScore),
    bestScoresByTrack,
    bestTimesByTrack,
    bestStuntCombo: nonNegInt(src.bestStuntCombo),
    bestStuntChain: nonNegInt(src.bestStuntChain),
    totalStars,
    bestStars,
    cupsWon,
    wins,
    plays: nonNegInt(src.plays),
    cleared: Boolean(src.cleared || cupsWon > 0 || wins > 0 || clearedTracks.length > 0),
    clearedTracks,
    racerPlayCounts,
    favoriteRacer,
    racerId,
    trackId,
    mode,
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
      window.parent.postMessage(
        {
          type: 'GAMESPARK_SAVE_UPDATED',
          gameId: GAME_ID,
          saveKey: SAVE_KEY,
          save: stats,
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
  if ('racerId' in partial) next.racerId = partial.racerId;
  if ('trackId' in partial) next.trackId = partial.trackId;
  if ('mode' in partial) next.mode = partial.mode;
  if ('camMode' in partial) next.camMode = partial.camMode;
  if ('muted' in partial) next.muted = partial.muted;
  const saved = persistSave(next);
  notifyParentHub(saved);
  return saved;
}

export function recordRun({
  trackId,
  racerId,
  mode,
  score = 0,
  timeMs = 0,
  stars = 0,
  stuntCombo = 0,
  stuntChain = 0,
  position = 0,
  won = false,
  cupWon = false,
  completed,
} = {}) {
  const prev = loadSave();
  const runTrack =
    typeof trackId === 'string' && VALID_TRACKS.includes(trackId)
      ? trackId
      : prev.trackId;
  const runRacer =
    typeof racerId === 'string' && VALID_RACERS.includes(racerId)
      ? racerId
      : prev.racerId;
  const runMode =
    typeof mode === 'string' && VALID_MODES.includes(mode) ? mode : prev.mode;

  const runScore = nonNegInt(score);
  const runTimeMs = nonNegInt(timeMs);
  const runStars = nonNegInt(stars);
  const runCombo = nonNegInt(stuntCombo);
  const runChain = nonNegInt(stuntChain);
  const runPos = nonNegInt(position);
  const isWin = Boolean(won || runPos === 1);
  const isCupWin = Boolean(cupWon || (runTrack === 'grand-prix' && isWin));
  const isCompleted = completed !== undefined ? Boolean(completed) : isWin || runTimeMs > 0;

  const bestScoresByTrack = { ...prev.bestScoresByTrack };
  bestScoresByTrack[runTrack] = Math.max(bestScoresByTrack[runTrack] || 0, runScore);

  const bestTimesByTrack = { ...prev.bestTimesByTrack };
  if (isCompleted && runTimeMs > 0) {
    const prevBestTime = bestTimesByTrack[runTrack] || 0;
    bestTimesByTrack[runTrack] =
      prevBestTime > 0 ? Math.min(prevBestTime, runTimeMs) : runTimeMs;
  }

  const clearedTracks = new Set(prev.clearedTracks);
  if (isWin || (isCompleted && runPos >= 1 && runPos <= 3)) {
    clearedTracks.add(runTrack);
  }

  const racerPlayCounts = { ...prev.racerPlayCounts };
  racerPlayCounts[runRacer] = (racerPlayCounts[runRacer] || 0) + 1;

  const saved = persistSave({
    ...prev,
    bestScore: Math.max(prev.bestScore, runScore),
    bestScoresByTrack,
    bestTimesByTrack,
    bestStuntCombo: Math.max(prev.bestStuntCombo, runCombo),
    bestStuntChain: Math.max(prev.bestStuntChain, runChain),
    totalStars: prev.totalStars + runStars,
    bestStars: Math.max(prev.bestStars, runStars),
    cupsWon: prev.cupsWon + (isCupWin ? 1 : 0),
    wins: prev.wins + (isWin ? 1 : 0),
    plays: prev.plays + 1,
    cleared: Boolean(prev.cleared || isWin || isCupWin),
    clearedTracks: Array.from(clearedTracks),
    racerPlayCounts,
    favoriteRacer: computeFavoriteRacer(racerPlayCounts, runRacer),
    racerId: runRacer,
    trackId: runTrack,
    mode: runMode,
    lastPlayed: Date.now(),
  });

  notifyParentHub(saved);
  return saved;
}
