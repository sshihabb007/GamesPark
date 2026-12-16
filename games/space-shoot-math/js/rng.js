// Deterministic Mulberry32 PRNG whose state lives inside the serializable game state object.

export function initRngSeed(seed) {
  const s = (Number(seed) >>> 0) || 1;
  return Math.imul(s, 2654435761) >>> 0;
}

export function randFloat(state) {
  state._rng = (state._rng + 0x6d2b79f5) >>> 0;
  let t = state._rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function randInt(state, min, max) {
  if (max <= min) return min;
  return min + Math.floor(randFloat(state) * (max - min + 1));
}

export function randPick(state, arr) {
  return arr[Math.floor(randFloat(state) * arr.length)];
}
