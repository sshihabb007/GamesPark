// Color Arrow Escape — Pure Headless Game State Machine & Rule Engine
// Zero DOM dependencies so it runs identically in browser and Node tests.

import { generateLevel } from './generator.js';

export const MAX_HEARTS = 3;
export const BONK_DURATION = 0.36;
export const BLOCKER_PULSE_DURATION = 0.65;
export const HINT_DURATION = 6.0;

export function getStreakMultiplier(streak) {
  if (streak <= 0) return 1;
  return Math.min(8, 1 + Math.floor((streak - 1) / 2));
}

export function computeAccuracy(state) {
  if (!state.taps) return 100;
  const good = Math.max(0, state.taps - state.mistakes);
  return Math.round((good / state.taps) * 100);
}

export function computeStars(state) {
  if (state.zenMode) {
    if (state.mistakes === 0 && state.hintsUsed <= 1) return 3;
    if (state.mistakes <= 2) return 2;
    return 1;
  }
  if (state.hearts >= MAX_HEARTS && state.mistakes === 0) return 3;
  if (state.hearts >= 2) return 2;
  return 1;
}

function distToBoardEdge(head, dir, cols, rows) {
  if (dir.dx > 0) return cols - 1 - head.x;
  if (dir.dx < 0) return head.x;
  if (dir.dy > 0) return rows - 1 - head.y;
  return head.y;
}

export function createGameState(options = {}) {
  const {
    level = 1,
    tier = null,
    mode = 'campaign',
    zenMode = false,
    seed = null,
    carryScore = 0,
    autoStart = false,
  } = options;

  const board = generateLevel({ level, tier: mode === 'quick' ? (tier || 'medium') : tier, seed });
  const { cols, rows } = board;
  const occ = new Int16Array(cols * rows);
  occ.fill(-1);

  const arrows = board.arrows.map((raw) => {
    for (let i = 0; i < raw.points.length; i++) {
      const pt = raw.points[i];
      occ[pt.y * cols + pt.x] = raw.id;
    }
    return {
      id: raw.id,
      points: raw.points.map((p) => ({ x: p.x, y: p.y })),
      head: { x: raw.head.x, y: raw.head.y },
      dir: { dx: raw.dir.dx, dy: raw.dir.dy },
      pathLength: raw.pathLength,
      color: raw.color,
      darkColor: raw.darkColor,
      colorIndex: raw.colorIndex,
      colorName: raw.colorName,
      state: 'active', // 'active' | 'escaping' | 'escaped'
      escapeProgress: 0,
      escapeSpeed: 0,
      escapeMaxDist: 0,
      bonkTimer: 0,
      bonkDuration: BONK_DURATION,
      bonkDist: 0.28,
      blockerPulseTimer: 0,
      hintTimer: 0,
    };
  });

  return {
    status: autoStart ? 'playing' : 'ready', // 'ready' | 'playing' | 'won' | 'lost'
    mode,
    zenMode: Boolean(zenMode),
    level: board.level,
    tier: board.tier,
    tierLabel: board.tierLabel,
    tierBadge: board.tierBadge,
    seed: board.seed,
    cols,
    rows,
    occ,
    arrows,
    totalArrows: arrows.length,
    remainingArrows: arrows.length,
    clearedArrows: 0,
    hearts: MAX_HEARTS,
    maxHearts: MAX_HEARTS,
    score: Math.max(0, Math.floor(carryScore || 0)),
    levelScore: 0,
    streak: 0,
    bestStreak: 0,
    multiplier: 1,
    taps: 0,
    mistakes: 0,
    hintsUsed: 0,
    elapsedMs: 0,
    activeHintId: null,
    metrics: board.metrics,
    events: [],
  };
}

export function startGame(state) {
  if (state.status === 'ready') {
    state.status = 'playing';
  }
  return state;
}

export function drainEvents(state) {
  if (!state.events.length) return [];
  const out = state.events.slice();
  state.events.length = 0;
  return out;
}

export function checkArrowPath(state, arrowId) {
  const arrow = state.arrows[arrowId];
  if (!arrow || arrow.state !== 'active') {
    return {
      clear: false,
      blockerId: null,
      blockerCell: null,
      distanceCells: 0,
      distToBorder: 0,
    };
  }

  const { cols, rows, occ } = state;
  const { head, dir } = arrow;
  const distToBorder = distToBoardEdge(head, dir, cols, rows);

  let step = 1;
  let rx = head.x + dir.dx;
  let ry = head.y + dir.dy;
  while (rx >= 0 && rx < cols && ry >= 0 && ry < rows) {
    const occupant = occ[ry * cols + rx];
    if (occupant !== -1 && occupant !== arrowId) {
      return {
        clear: false,
        blockerId: occupant,
        blockerCell: { x: rx, y: ry },
        distanceCells: step,
        distToBorder,
      };
    }
    rx += dir.dx;
    ry += dir.dy;
    step++;
  }

  return {
    clear: true,
    blockerId: null,
    blockerCell: null,
    distanceCells: distToBorder + 1,
    distToBorder,
  };
}

export function tapArrow(state, arrowId) {
  if (state.status !== 'playing') {
    return { ok: false, reason: 'not_playing' };
  }

  const arrow = state.arrows[arrowId];
  if (!arrow || arrow.state !== 'active') {
    return { ok: false, reason: 'inactive' };
  }

  state.taps++;
  const check = checkArrowPath(state, arrowId);

  if (check.clear) {
    // Immediately release grid cells so fast players can chain rapid moves without waiting!
    const { cols, occ } = state;
    for (let i = 0; i < arrow.points.length; i++) {
      const pt = arrow.points[i];
      if (occ[pt.y * cols + pt.x] === arrow.id) {
        occ[pt.y * cols + pt.x] = -1;
      }
    }

    arrow.state = 'escaping';
    arrow.escapeProgress = 0;
    arrow.escapeSpeed = 16;
    arrow.escapeMaxDist = arrow.pathLength + check.distToBorder + 6.5;
    arrow.bonkTimer = 0;
    arrow.hintTimer = 0;

    if (state.activeHintId === arrow.id) {
      state.activeHintId = null;
    }

    state.remainingArrows--;
    state.clearedArrows++;
    state.streak++;
    if (state.streak > state.bestStreak) state.bestStreak = state.streak;
    const mult = getStreakMultiplier(state.streak);
    state.multiplier = mult;
    const points = 10 * mult;
    state.score += points;
    state.levelScore += points;

    state.events.push({
      type: 'arrow_escaped',
      arrowId: arrow.id,
      points,
      streak: state.streak,
      multiplier: mult,
      color: arrow.color,
      darkColor: arrow.darkColor,
      head: { ...arrow.head },
      dir: { ...arrow.dir },
    });

    let won = false;
    if (state.remainingArrows === 0) {
      const heartBonus = state.zenMode ? 50 : state.hearts * 50;
      const cleanBonus = state.mistakes === 0 ? 100 : 0;
      const totalBonus = heartBonus + cleanBonus;
      state.score += totalBonus;
      state.levelScore += totalBonus;
      state.status = 'won';
      won = true;

      state.events.push({
        type: 'level_won',
        level: state.level,
        tier: state.tier,
        score: state.score,
        levelScore: state.levelScore,
        bonus: totalBonus,
        elapsedMs: state.elapsedMs,
        hearts: state.hearts,
        mistakes: state.mistakes,
        accuracy: computeAccuracy(state),
        bestStreak: state.bestStreak,
        stars: computeStars(state),
      });
    }

    return {
      ok: true,
      result: 'escaped',
      arrowId: arrow.id,
      points,
      streak: state.streak,
      multiplier: mult,
      remainingArrows: state.remainingArrows,
      won,
    };
  }

  // Blocked path: lunge, bonk & rebound, pulse blocker, deduct 1 heart (unless Zen Mode)
  arrow.bonkTimer = BONK_DURATION;
  arrow.bonkDuration = BONK_DURATION;
  arrow.bonkDist = Math.min(0.46, Math.max(0.22, (check.distanceCells - 0.5) * 0.42));

  const blocker = check.blockerId !== null ? state.arrows[check.blockerId] : null;
  if (blocker) {
    blocker.blockerPulseTimer = BLOCKER_PULSE_DURATION;
  }

  state.streak = 0;
  state.multiplier = 1;
  state.mistakes++;

  if (!state.zenMode) {
    state.hearts = Math.max(0, state.hearts - 1);
    state.events.push({
      type: 'heart_lost',
      hearts: state.hearts,
      maxHearts: state.maxHearts,
    });
  }

  state.events.push({
    type: 'arrow_blocked',
    arrowId: arrow.id,
    blockerId: check.blockerId,
    blockerCell: check.blockerCell ? { ...check.blockerCell } : null,
    head: { ...arrow.head },
    dir: { ...arrow.dir },
    zenMode: state.zenMode,
  });

  let lost = false;
  if (!state.zenMode && state.hearts <= 0) {
    state.status = 'lost';
    lost = true;
    state.events.push({
      type: 'level_lost',
      level: state.level,
      tier: state.tier,
      score: state.score,
      remainingArrows: state.remainingArrows,
      clearedArrows: state.clearedArrows,
    });
  }

  return {
    ok: true,
    result: 'blocked',
    arrowId: arrow.id,
    blockerId: check.blockerId,
    hearts: state.hearts,
    lost,
  };
}

export function getClearArrows(state) {
  const free = [];
  for (let i = 0; i < state.arrows.length; i++) {
    const a = state.arrows[i];
    if (a.state !== 'active') continue;
    if (checkArrowPath(state, a.id).clear) {
      free.push(a.id);
    }
  }
  return free;
}

/**
 * Live solver hint: finds a guaranteed-clear active arrow, preferring the one
 * that unlocks the most downstream arrows (prioritizing newly freed moves).
 */
export function getHint(state) {
  if (state.status !== 'playing' || state.remainingArrows <= 0) return null;

  const freeIds = getClearArrows(state);
  if (freeIds.length === 0) return null;

  const { cols, rows, occ, arrows } = state;

  // Precompute which active arrows each cell blocks? Even simpler & super fast:
  // For each active blocked arrow, find the set of distinct blockers on its ray.
  const blockerCounts = new Int16Array(arrows.length); // total arrows partially unblocked
  const directUnlockCounts = new Int16Array(arrows.length); // arrows that become 100% free!

  for (let i = 0; i < arrows.length; i++) {
    const a = arrows[i];
    if (a.state !== 'active') continue;
    const { head, dir } = a;
    let firstBlocker = -1;
    let uniqueCount = 0;
    const seen = new Set();

    let rx = head.x + dir.dx;
    let ry = head.y + dir.dy;
    while (rx >= 0 && rx < cols && ry >= 0 && ry < rows) {
      const occId = occ[ry * cols + rx];
      if (occId !== -1 && occId !== a.id && !seen.has(occId)) {
        seen.add(occId);
        if (uniqueCount === 0) firstBlocker = occId;
        uniqueCount++;
        blockerCounts[occId]++;
      }
      rx += dir.dx;
      ry += dir.dy;
    }

    if (uniqueCount === 1 && firstBlocker !== -1) {
      directUnlockCounts[firstBlocker]++;
    }
  }

  let bestId = freeIds[0];
  let bestScore = -Infinity;

  for (let i = 0; i < freeIds.length; i++) {
    const id = freeIds[i];
    const arrow = arrows[id];
    const score =
      directUnlockCounts[id] * 10 +
      blockerCounts[id] * 2.5 +
      arrow.pathLength * 0.25 +
      (id === state.activeHintId ? -0.5 : 0);

    if (score > bestScore) {
      bestScore = score;
      bestId = id;
    }
  }

  // Clear previous hint highlight
  if (state.activeHintId !== null && arrows[state.activeHintId]) {
    arrows[state.activeHintId].hintTimer = 0;
  }

  const chosen = arrows[bestId];
  state.activeHintId = bestId;
  chosen.hintTimer = HINT_DURATION;
  state.hintsUsed++;

  state.events.push({
    type: 'hint_shown',
    arrowId: bestId,
    head: { ...chosen.head },
    dir: { ...chosen.dir },
    unlocksDirect: directUnlockCounts[bestId],
    unlocksTotal: blockerCounts[bestId],
  });

  return {
    arrowId: bestId,
    arrow: chosen,
    unlocksDirect: directUnlockCounts[bestId],
    unlocksTotal: blockerCounts[bestId],
  };
}

export function restoreHearts(state) {
  state.hearts = state.maxHearts;
  if (state.status === 'lost') {
    state.status = 'playing';
  }
  state.events.push({
    type: 'hearts_restored',
    hearts: state.hearts,
  });
  return state;
}

export function tickState(state, dtSec) {
  const dt = Math.min(0.06, Math.max(0, dtSec || 0));

  if (state.status === 'playing') {
    state.elapsedMs += dt * 1000;
  }

  for (let i = 0; i < state.arrows.length; i++) {
    const a = state.arrows[i];

    if (a.state === 'escaping') {
      // Smooth snappy acceleration along the arrow's own rail path and out past the border
      a.escapeSpeed = Math.min(62, a.escapeSpeed + 96 * dt);
      a.escapeProgress += a.escapeSpeed * dt;
      if (a.escapeProgress >= a.escapeMaxDist) {
        a.state = 'escaped';
      }
    }

    if (a.bonkTimer > 0) {
      a.bonkTimer = Math.max(0, a.bonkTimer - dt);
    }

    if (a.blockerPulseTimer > 0) {
      a.blockerPulseTimer = Math.max(0, a.blockerPulseTimer - dt);
    }

    if (a.hintTimer > 0) {
      a.hintTimer = Math.max(0, a.hintTimer - dt);
      if (a.hintTimer === 0 && state.activeHintId === a.id) {
        state.activeHintId = null;
      }
    }
  }

  return state;
}

export function computeProgress(state) {
  if (!state.totalArrows) return 0;
  return state.clearedArrows / state.totalArrows;
}

export function serializeState(state) {
  return {
    status: state.status,
    mode: state.mode,
    zenMode: state.zenMode,
    level: state.level,
    tier: state.tier,
    tierLabel: state.tierLabel,
    seed: state.seed,
    cols: state.cols,
    rows: state.rows,
    totalArrows: state.totalArrows,
    remainingArrows: state.remainingArrows,
    clearedArrows: state.clearedArrows,
    progress: computeProgress(state),
    hearts: state.hearts,
    maxHearts: state.maxHearts,
    score: state.score,
    levelScore: state.levelScore,
    streak: state.streak,
    bestStreak: state.bestStreak,
    multiplier: state.multiplier,
    taps: state.taps,
    mistakes: state.mistakes,
    accuracy: computeAccuracy(state),
    hintsUsed: state.hintsUsed,
    elapsedMs: Math.round(state.elapsedMs),
    activeHintId: state.activeHintId,
  };
}

export function serializeResumeState(state) {
  if (!state || state.status === 'won' || state.status === 'lost') return null;
  if (state.remainingArrows <= 0) return null;
  const escapedIds = [];
  for (let i = 0; i < state.arrows.length; i++) {
    const a = state.arrows[i];
    if (a.state === 'escaped' || a.state === 'escaping') {
      escapedIds.push(a.id);
    }
  }
  return {
    level: state.level,
    tier: state.tier,
    tierLabel: state.tierLabel,
    seed: state.seed,
    mode: state.mode === 'quick' ? 'quick' : 'campaign',
    zenMode: Boolean(state.zenMode),
    escapedIds,
    totalArrows: state.totalArrows,
    remainingArrows: state.remainingArrows,
    hearts: Math.max(0, Math.min(state.maxHearts, Math.floor(state.hearts))),
    score: Math.max(0, Math.floor(state.score || 0)),
    levelScore: Math.max(0, Math.floor(state.levelScore || 0)),
    streak: Math.max(0, Math.floor(state.streak || 0)),
    bestStreak: Math.max(0, Math.floor(state.bestStreak || 0)),
    taps: Math.max(0, Math.floor(state.taps || 0)),
    mistakes: Math.max(0, Math.floor(state.mistakes || 0)),
    hintsUsed: Math.max(0, Math.floor(state.hintsUsed || 0)),
    elapsedMs: Math.max(0, Math.round(state.elapsedMs || 0)),
  };
}

export function restoreResumeState(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return null;
  const mode = snapshot.mode === 'quick' ? 'quick' : 'campaign';
  const level = Math.max(1, Math.floor(Number(snapshot.level) || 1));
  const tier = typeof snapshot.tier === 'string' && snapshot.tier ? snapshot.tier : null;
  const seed = Number.isFinite(Number(snapshot.seed)) ? Number(snapshot.seed) : null;
  const zenMode = Boolean(snapshot.zenMode);

  const state = createGameState({
    level,
    tier: mode === 'quick' ? (tier || 'medium') : null,
    mode,
    zenMode,
    seed,
    carryScore: 0,
    autoStart: true,
  });

  const escapedSet = new Set(
    Array.isArray(snapshot.escapedIds)
      ? snapshot.escapedIds
          .map((id) => Math.floor(Number(id)))
          .filter((id) => Number.isFinite(id) && id >= 0 && id < state.arrows.length)
      : []
  );

  const { cols, occ } = state;
  for (const id of escapedSet) {
    const arrow = state.arrows[id];
    if (!arrow || arrow.state !== 'active') continue;
    for (let i = 0; i < arrow.points.length; i++) {
      const pt = arrow.points[i];
      if (occ[pt.y * cols + pt.x] === arrow.id) {
        occ[pt.y * cols + pt.x] = -1;
      }
    }
    arrow.state = 'escaped';
    arrow.escapeProgress = arrow.pathLength + 10;
    state.remainingArrows--;
    state.clearedArrows++;
  }

  const rawHearts =
    snapshot.hearts !== undefined && snapshot.hearts !== null && Number.isFinite(Number(snapshot.hearts))
      ? Math.floor(Number(snapshot.hearts))
      : MAX_HEARTS;
  state.hearts = Math.max(0, Math.min(state.maxHearts, rawHearts));
  state.score = Math.max(0, Math.floor(Number(snapshot.score) || 0));
  state.levelScore = Math.max(0, Math.floor(Number(snapshot.levelScore) || 0));
  state.streak = Math.max(0, Math.floor(Number(snapshot.streak) || 0));
  state.bestStreak = Math.max(state.streak, Math.floor(Number(snapshot.bestStreak) || 0));
  state.multiplier = getStreakMultiplier(state.streak);
  state.taps = Math.max(state.clearedArrows, Math.floor(Number(snapshot.taps) || 0));
  state.mistakes = Math.max(0, Math.floor(Number(snapshot.mistakes) || 0));
  state.hintsUsed = Math.max(0, Math.floor(Number(snapshot.hintsUsed) || 0));
  state.elapsedMs = Math.max(0, Math.floor(Number(snapshot.elapsedMs) || 0));

  if (state.remainingArrows <= 0 || (!state.zenMode && state.hearts <= 0)) {
    return null;
  }

  return state;
}
