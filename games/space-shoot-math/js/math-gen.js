// Wave-scaled mental arithmetic equation generator with guaranteed whole-number results
// and zero duplicate active answers on screen.

import { randFloat, randInt, randPick } from './rng.js';

export const DIFFICULTIES = {
  cadet: {
    label: 'Cadet',
    maxActive: 3,
    baseSpeed: 0.044,
    speedPerWave: 0.006,
    spawnBaseMs: 2850,
    spawnMinMs: 1450,
    comboDurationMs: 7800,
    scoreMult: 0.85,
  },
  pilot: {
    label: 'Pilot',
    maxActive: 4,
    baseSpeed: 0.056,
    speedPerWave: 0.0085,
    spawnBaseMs: 2400,
    spawnMinMs: 1120,
    comboDurationMs: 6500,
    scoreMult: 1.0,
  },
  ace: {
    label: 'Ace',
    maxActive: 5,
    baseSpeed: 0.071,
    speedPerWave: 0.0105,
    spawnBaseMs: 1950,
    spawnMinMs: 880,
    comboDurationMs: 5400,
    scoreMult: 1.35,
  },
};

export const OP_MODES = {
  mix: { label: 'Mix (+ − × ÷)', ops: ['add', 'sub', 'mul', 'div'] },
  addsub: { label: 'Add & Sub (+ −)', ops: ['add', 'sub'] },
  mul: { label: 'Multiply (×)', ops: ['mul'] },
  div: { label: 'Divide (÷)', ops: ['div'] },
};

function chooseOperation(state, opMode, wave) {
  const pool = (OP_MODES[opMode] || OP_MODES.mix).ops;
  if (pool.length === 1) return pool[0];
  if (opMode === 'mix') {
    const r = randFloat(state);
    if (wave <= 1) {
      if (r < 0.36) return 'add';
      if (r < 0.62) return 'sub';
      if (r < 0.92) return 'mul';
      return 'div';
    }
    if (r < 0.28) return 'add';
    if (r < 0.52) return 'sub';
    if (r < 0.80) return 'mul';
    return 'div';
  }
  return randPick(state, pool);
}

function buildEquation(state, op, difficulty, wave, isGolden) {
  const w = Math.min(wave, 8);
  const boost = isGolden ? 1 : 0;

  if (op === 'add') {
    if (difficulty === 'cadet') {
      const a = randInt(state, 3, 14 + w * 3 + boost * 6);
      const b = randInt(state, 2, 12 + w * 2 + boost * 5);
      return { expression: `${a} + ${b}`, answer: a + b, op: 'add' };
    }
    if (difficulty === 'pilot') {
      const a = randInt(state, 11 + w * 3, 44 + w * 7 + boost * 15);
      const b = randInt(state, 8 + w * 2, 38 + w * 6 + boost * 12);
      return { expression: `${a} + ${b}`, answer: a + b, op: 'add' };
    }
    const a = randInt(state, 24 + w * 5, 76 + w * 9 + boost * 18);
    const b = randInt(state, 17 + w * 4, 68 + w * 8 + boost * 16);
    return { expression: `${a} + ${b}`, answer: a + b, op: 'add' };
  }

  if (op === 'sub') {
    if (difficulty === 'cadet') {
      const ans = randInt(state, 2, 14 + w * 2);
      const b = randInt(state, 2, 11 + w * 2 + boost * 4);
      const a = ans + b;
      return { expression: `${a} − ${b}`, answer: ans, op: 'sub' };
    }
    if (difficulty === 'pilot') {
      const ans = randInt(state, 6, 36 + w * 6 + boost * 10);
      const b = randInt(state, 7, 29 + w * 5 + boost * 8);
      const a = ans + b;
      return { expression: `${a} − ${b}`, answer: ans, op: 'sub' };
    }
    const ans = randInt(state, 14, 62 + w * 8 + boost * 14);
    const b = randInt(state, 13, 54 + w * 7 + boost * 12);
    const a = ans + b;
    return { expression: `${a} − ${b}`, answer: ans, op: 'sub' };
  }

  if (op === 'mul') {
    if (difficulty === 'cadet') {
      const a = randInt(state, 2, Math.min(9, 5 + w + boost));
      const b = randInt(state, 2, Math.min(9, 6 + Math.floor(w / 2)));
      return { expression: `${a} × ${b}`, answer: a * b, op: 'mul' };
    }
    if (difficulty === 'pilot') {
      const a = randInt(state, 3, Math.min(13, 8 + w + boost));
      const b = randInt(state, 3, Math.min(12, 7 + w));
      return { expression: `${a} × ${b}`, answer: a * b, op: 'mul' };
    }
    const a = randInt(state, 6, Math.min(16, 11 + w + boost));
    const b = randInt(state, 4, Math.min(14, 9 + w));
    return { expression: `${a} × ${b}`, answer: a * b, op: 'mul' };
  }

  // Exact whole-number division (constructed from integer factors)
  if (difficulty === 'cadet') {
    const divisor = randInt(state, 2, Math.min(7, 4 + Math.floor(w / 2)));
    const quotient = randInt(state, 2, Math.min(10, 6 + w));
    return { expression: `${divisor * quotient} ÷ ${divisor}`, answer: quotient, op: 'div' };
  }
  if (difficulty === 'pilot') {
    const divisor = randInt(state, 2, Math.min(12, 6 + w + boost));
    const quotient = randInt(state, 3, Math.min(14, 8 + w));
    return { expression: `${divisor * quotient} ÷ ${divisor}`, answer: quotient, op: 'div' };
  }
  const divisor = randInt(state, 3, Math.min(15, 8 + w + boost));
  const quotient = randInt(state, 4, Math.min(18, 10 + w + boost));
  return { expression: `${divisor * quotient} ÷ ${divisor}`, answer: quotient, op: 'div' };
}

export function generateEquation(state, { difficulty = 'pilot', opMode = 'mix', wave = 1, isGolden = false, forbiddenAnswers = new Set() } = {}) {
  for (let attempt = 0; attempt < 48; attempt++) {
    const op = chooseOperation(state, opMode, wave);
    const eq = buildEquation(state, op, difficulty, wave, isGolden);
    if (eq.answer >= 1 && eq.answer <= 999 && !forbiddenAnswers.has(eq.answer)) {
      return {
        ...eq,
        basePoints: isGolden ? 320 : (op === 'mul' || op === 'div' ? 185 : 155),
      };
    }
  }
  // Deterministic non-colliding fallback if all random tries collided
  let ans = 11;
  while (forbiddenAnswers.has(ans)) ans += 1;
  const a = Math.max(2, Math.floor(ans / 2));
  const b = ans - a;
  return {
    expression: `${a} + ${b}`,
    answer: ans,
    op: 'add',
    basePoints: isGolden ? 320 : 155,
  };
}
