// Pure deterministic SpaceShootMath game rules & simulation kernel.
// Zero DOM, zero Date.now(), zero Math.random() — 100% reproducible from seed & actions.

import { initRngSeed, randFloat, randInt } from './rng.js';
import { DIFFICULTIES, generateEquation } from './math-gen.js';

export const ATMOSPHERE_Y = 0.835; // Earth limb shield impact line (normalized 0..1)
export const DANGER_Y = 0.62;      // Red warning pulse threshold
export const LOCK_FLIGHT_MS = 115; // Brief laser flight & "= Answer" lock flash
export const CAMPAIGN_WAVES = 5;
export const WAVE_TARGETS = [8, 10, 12, 14, 16];

export function waveTargetFor(wave) {
  if (wave <= WAVE_TARGETS.length) return WAVE_TARGETS[wave - 1];
  return 16 + (wave - WAVE_TARGETS.length) * 2;
}

export function createInitialState(seed = 1042, options = {}) {
  const difficulty = DIFFICULTIES[options.difficulty] ? options.difficulty : 'pilot';
  const opMode = options.opMode || 'mix';
  const mode = options.mode === 'endless' ? 'endless' : 'campaign';
  const cfg = DIFFICULTIES[difficulty];
  const rawStartWave = Math.floor(Number(options.startWave) || 1);
  const startWave = mode === 'campaign'
    ? Math.max(1, Math.min(CAMPAIGN_WAVES, rawStartWave))
    : Math.max(1, rawStartWave);

  const S = {
    _rng: initRngSeed(seed),
    seed: (Number(seed) >>> 0) || 1,
    turn: 0,
    timeMs: 0,
    status: 'playing', // 'playing' | 'won' | 'lost'
    endReason: null,
    mode,
    difficulty,
    opMode,
    wave: startWave,
    totalWaves: mode === 'campaign' ? CAMPAIGN_WAVES : 0,
    waveKills: 0,
    waveTarget: waveTargetFor(startWave),
    waveSpawned: 0,
    waveGoldenSpawned: false,
    totalKills: 0,
    goldenKills: 0,
    wrongSubmits: 0,
    score: 0,
    shields: 4,
    maxShields: 4,
    combo: 1,
    streak: 0,
    maxStreak: 0,
    comboTimerMs: 0,
    comboDurationMs: cfg.comboDurationMs,
    cryoTimerMs: 0,
    waveBannerMs: 1400,
    spawnCooldownMs: 320,
    nextAsteroidId: 1,
    ship: {
      angle: 0,
      targetAngle: 0,
      recoil: 0,
    },
    asteroids: [],
    events: [],
    lastImpactCause: '',
  };

  // Spawn an immediate opening meteor so frame 1 is unmistakably alive and playable!
  spawnAsteroid(S, { yOverride: 0.08, xBias: 0.34, forceKind: 'standard' });
  const initWaveFactor = Math.max(0.55, 1 - (startWave - 1) * 0.08);
  S.spawnCooldownMs = startWave === 1
    ? 1150
    : Math.max(cfg.spawnMinMs, Math.round(1150 * initWaveFactor));
  return S;
}

function chooseSpawnX(state) {
  const active = state.asteroids.filter((a) => a.state === 'active' && a.y < 0.45);
  let bestX = 0.5;
  let bestDist = -1;
  for (let i = 0; i < 10; i++) {
    const candidate = 0.14 + randFloat(state) * 0.72;
    let minD = 1;
    for (const a of active) {
      const dx = Math.abs(a.x - candidate);
      if (dx < minD) minD = dx;
    }
    if (minD > bestDist) {
      bestDist = minD;
      bestX = candidate;
    }
  }
  return bestX;
}

export function spawnAsteroid(S, opts = {}) {
  const cfg = DIFFICULTIES[S.difficulty] || DIFFICULTIES.pilot;
  const forbidden = new Set(S.asteroids.map((a) => a.answer));

  let isGolden = false;
  if (opts.forceKind === 'golden') {
    isGolden = true;
  } else if (opts.forceKind !== 'standard') {
    const remainingToGuarantee = S.waveTarget - S.waveSpawned;
    if (!S.waveGoldenSpawned && (remainingToGuarantee <= 2 || (S.waveSpawned >= 2 && randFloat(S) < 0.22))) {
      isGolden = true;
    }
  }

  const eq = generateEquation(S, {
    difficulty: S.difficulty,
    opMode: S.opMode,
    wave: S.wave,
    isGolden,
    forbiddenAnswers: forbidden,
  });

  const x = typeof opts.xBias === 'number' ? opts.xBias : chooseSpawnX(S);
  const y = typeof opts.yOverride === 'number' ? opts.yOverride : -0.05;
  const speedJitter = 0.88 + randFloat(S) * 0.26;
  const goldenSpeedFactor = isGolden ? 1.12 : 1.0;
  const vy = (cfg.baseSpeed + (S.wave - 1) * cfg.speedPerWave) * speedJitter * goldenSpeedFactor;
  // Gentle horizontal drift toward center so outer meteors never clip off-screen
  const driftBias = (0.5 - x) * 0.015;
  const vx = driftBias + (randFloat(S) - 0.5) * 0.012;

  const asteroid = {
    id: S.nextAsteroidId++,
    expression: eq.expression,
    answer: eq.answer,
    op: eq.op,
    basePoints: eq.basePoints,
    kind: isGolden ? 'golden' : 'standard',
    x,
    y,
    vx,
    vy, // normalized height units per second
    radius: isGolden ? 34 : 28 + randInt(S, 0, 8),
    rot: randFloat(S) * Math.PI * 2,
    rotSpeed: (randFloat(S) - 0.5) * 0.85,
    variant: randInt(S, 0, 3),
    danger: false,
    state: 'active', // 'active' | 'locked'
    lockTimerMs: 0,
  };

  S.asteroids.push(asteroid);
  S.waveSpawned += 1;
  if (isGolden) S.waveGoldenSpawned = true;
  return asteroid;
}

export function getActiveAsteroids(S) {
  return S.asteroids.filter((a) => a.state === 'active');
}

export function computePointsForKill(S, asteroid) {
  const cfg = DIFFICULTIES[S.difficulty] || DIFFICULTIES.pilot;
  // Higher altitude = slightly larger altitude speed bonus (gives crisp arcade numbers like +507, +597!)
  const altitudeBonus = Math.round(Math.max(0, 1 - asteroid.y / ATMOSPHERE_Y) * 65);
  const raw = (asteroid.basePoints + altitudeBonus) * S.combo * cfg.scoreMult;
  return Math.max(50, Math.round(raw));
}

export function resolveWaveProgression(S) {
  if (S.status !== 'playing') return;
  if (S.waveKills >= S.waveTarget) {
    if (S.mode === 'campaign' && S.wave >= S.totalWaves) {
      S.status = 'won';
      S.endReason = 'campaign_cleared';
      S.asteroids = [];
      S.events.push({ kind: 'victory', score: S.score, wave: S.wave });
      return;
    }
    S.wave += 1;
    S.waveKills = 0;
    S.waveSpawned = 0;
    S.waveGoldenSpawned = false;
    S.waveTarget = waveTargetFor(S.wave);
    S.waveBannerMs = 1800;
    S.spawnCooldownMs = Math.min(S.spawnCooldownMs, 650);
    S.events.push({ kind: 'wave_clear', wave: S.wave });
  }
}

export function tryAnswer(S, rawValue, { manualSubmit = false } = {}) {
  S.events = [];
  if (S.status !== 'playing') return { matched: false };

  const num = typeof rawValue === 'number' ? rawValue : parseInt(String(rawValue).trim(), 10);
  if (!Number.isFinite(num)) return { matched: false };

  // Prioritize the lowest (most dangerous) matching active asteroid
  const candidates = S.asteroids
    .filter((a) => a.state === 'active' && a.answer === num)
    .sort((a, b) => b.y - a.y);

  if (!candidates.length) {
    if (manualSubmit) {
      S.wrongSubmits += 1;
      S.events.push({ kind: 'miss', attempted: num });
    }
    return { matched: false };
  }

  const target = candidates[0];
  target.state = 'locked';
  target.lockTimerMs = LOCK_FLIGHT_MS;

  // Compute aim angle from bottom-center ship (0.5, 0.87) to target
  const dx = target.x - 0.5;
  const dy = 0.87 - target.y;
  const aimAngle = Math.atan2(dx, Math.max(0.05, dy));
  S.ship.targetAngle = Math.max(-1.05, Math.min(1.05, aimAngle));
  S.ship.angle = S.ship.targetAngle;
  S.ship.recoil = 1.0;

  // Streak, combo, and score
  S.streak += 1;
  if (S.streak > S.maxStreak) S.maxStreak = S.streak;
  S.combo = Math.min(8, 1 + Math.floor(S.streak / 2));
  S.comboTimerMs = S.comboDurationMs;

  const points = computePointsForKill(S, target);
  S.score += points;
  S.totalKills += 1;
  S.waveKills += 1;
  S.turn += 1;

  S.events.push({
    kind: 'laser',
    id: target.id,
    x: target.x,
    y: target.y,
    angle: S.ship.targetAngle,
    expression: target.expression,
    answer: target.answer,
    asteroidKind: target.kind,
    points,
    combo: S.combo,
  });

  if (target.kind === 'golden') {
    S.goldenKills += 1;
    if (S.shields < S.maxShields) {
      S.shields += 1;
      S.events.push({ kind: 'shield_repair', x: target.x, y: target.y, shields: S.shields });
    } else {
      S.cryoTimerMs = 2600;
      S.events.push({ kind: 'cryo', x: target.x, y: target.y, durationMs: 2600 });
    }
  }

  resolveWaveProgression(S);
  return { matched: true, target, points, combo: S.combo };
}

export function tickState(S, dtMs, { preserveEvents = false } = {}) {
  if (!preserveEvents) S.events = [];
  if (S.status !== 'playing') return S.events;

  const dt = Math.max(0, Math.min(dtMs, 100));
  const dtSec = dt / 1000;
  S.timeMs += dt;

  // Decay ship recoil and gently return ship nose toward upright when idle
  S.ship.recoil = Math.max(0, S.ship.recoil - dtSec * 5.2);
  S.ship.targetAngle *= Math.max(0, 1 - dtSec * 1.4);
  S.ship.angle += (S.ship.targetAngle - S.ship.angle) * Math.min(1, dtSec * 11);

  if (S.waveBannerMs > 0) S.waveBannerMs = Math.max(0, S.waveBannerMs - dt);
  if (S.cryoTimerMs > 0) S.cryoTimerMs = Math.max(0, S.cryoTimerMs - dt);

  // Decay combo ring timer
  if (S.comboTimerMs > 0) {
    S.comboTimerMs = Math.max(0, S.comboTimerMs - dt);
    if (S.comboTimerMs === 0) {
      S.combo = 1;
      S.streak = 0;
    }
  }

  const speedScale = S.cryoTimerMs > 0 ? 0.44 : 1.0;

  // Advance asteroids & resolve locked explosions / Earth impacts
  const survivors = [];
  for (const a of S.asteroids) {
    if (a.state === 'locked') {
      a.lockTimerMs -= dt;
      if (a.lockTimerMs <= 0) {
        S.events.push({
          kind: 'explode',
          id: a.id,
          x: a.x,
          y: a.y,
          radius: a.radius,
          asteroidKind: a.kind,
          points: computePointsForKill(S, a),
        });
        continue; // destroyed!
      }
      survivors.push(a);
      continue;
    }

    a.y += a.vy * speedScale * dtSec;
    a.x = Math.max(0.11, Math.min(0.89, a.x + a.vx * speedScale * dtSec));
    a.rot += a.rotSpeed * dtSec;
    a.danger = a.y >= DANGER_Y;

    if (a.y >= ATMOSPHERE_Y) {
      S.shields = Math.max(0, S.shields - 1);
      S.combo = 1;
      S.streak = 0;
      S.comboTimerMs = 0;
      S.lastImpactCause = `Meteor (${a.expression} = ${a.answer}) breached Earth's upper atmosphere.`;
      S.events.push({
        kind: 'impact',
        id: a.id,
        x: a.x,
        y: ATMOSPHERE_Y,
        shields: S.shields,
        expression: a.expression,
        answer: a.answer,
      });
      if (S.shields <= 0) {
        S.status = 'lost';
        S.endReason = 'shields_depleted';
        S.events.push({ kind: 'defeat', score: S.score, wave: S.wave });
      }
      continue;
    }

    survivors.push(a);
  }
  S.asteroids = survivors;

  if (S.status !== 'playing') return S.events;

  // Spawn logic
  const cfg = DIFFICULTIES[S.difficulty] || DIFFICULTIES.pilot;
  const maxActive = Math.min(6, cfg.maxActive + Math.floor((S.wave - 1) / 2));
  const activeCount = getActiveAsteroids(S).length;
  const neededInWave = Math.max(0, S.waveTarget - S.waveKills - activeCount);

  S.spawnCooldownMs -= dt;
  const mustSpawn = activeCount === 0 && neededInWave > 0;
  const canSpawn = activeCount < maxActive && neededInWave > 0 && S.spawnCooldownMs <= 0;

  if (mustSpawn || canSpawn) {
    spawnAsteroid(S);
    const waveFactor = Math.max(0.45, 1 - (S.wave - 1) * 0.11);
    const nextMs = Math.max(cfg.spawnMinMs, Math.round(cfg.spawnBaseMs * waveFactor * (0.85 + randFloat(S) * 0.3)));
    S.spawnCooldownMs = nextMs;
  }

  return S.events;
}

export function computeProgress(S) {
  if (S.status === 'won') return 1;
  if (S.mode === 'endless') {
    return Math.min(0.99, (S.wave - 1 + S.waveKills / Math.max(1, S.waveTarget)) / 10);
  }
  const completedWaves = (S.wave - 1) / Math.max(1, S.totalWaves);
  const currentFrac = (S.waveKills / Math.max(1, S.waveTarget)) / Math.max(1, S.totalWaves);
  return Math.max(0, Math.min(1, completedWaves + currentFrac));
}

export function legalActionsForState(S) {
  if (S.status !== 'playing') return [];
  const acts = getActiveAsteroids(S)
    .slice()
    .sort((a, b) => b.y - a.y)
    .map((a) => ({
      id: `solve-${a.id}`,
      type: 'solve',
      label: `Fire ${a.answer} at ${a.expression}`,
    }));
  acts.push({
    id: 'wait',
    type: 'wait',
    label: 'Hold fire (advance 400ms)',
    idle: true,
    input: { kind: 'time', everyMs: 400 },
  });
  return acts;
}

export function applyAction(S, action) {
  const id = typeof action === 'string' ? action : action?.id;
  if (!id || S.status !== 'playing') return false;
  if (id === 'wait') {
    tickState(S, 400);
    S.turn += 1;
    return true;
  }
  if (id.startsWith('solve-')) {
    const targetId = parseInt(id.slice(6), 10);
    const asteroid = S.asteroids.find((a) => a.id === targetId && a.state === 'active');
    if (!asteroid) return false;
    const res = tryAnswer(S, asteroid.answer, { manualSubmit: false });
    if (res.matched) {
      // Finish lock flight deterministically during stepped API calls so state stays crisp
      tickState(S, LOCK_FLIGHT_MS + 10, { preserveEvents: true });
    }
    return res.matched;
  }
  return false;
}

export function actionTagsForState(S, action) {
  const id = typeof action === 'string' ? action : action?.id;
  if (!id) return [];
  if (id === 'wait') {
    const anyDanger = getActiveAsteroids(S).some((a) => a.y >= DANGER_Y);
    return anyDanger ? ['K2:violate'] : [];
  }
  if (id.startsWith('solve-')) {
    const targetId = parseInt(id.slice(6), 10);
    const active = getActiveAsteroids(S).slice().sort((a, b) => b.y - a.y);
    const chosen = active.find((a) => a.id === targetId);
    if (!chosen) return [];
    const tags = ['K1:follow'];
    if (active.length > 1 && chosen.id === active[0].id) tags.push('K2:follow');
    if (chosen.kind === 'golden') tags.push('K3:follow');
    return tags;
  }
  return [];
}
