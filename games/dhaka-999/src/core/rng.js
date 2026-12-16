// Mulberry32 deterministic PRNG with full state snapshot/restore support.

export function createRng(seed = 1337) {
  let state = Number.isFinite(Number(seed)) ? (Math.trunc(Number(seed)) >>> 0) : 1337;

  function next() {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function range(min, max) {
    return min + (max - min) * next();
  }

  function int(min, max) {
    const lo = Math.ceil(min);
    const hi = Math.floor(max);
    if (hi <= lo) return lo;
    return lo + Math.floor(next() * (hi - lo + 1));
  }

  function pick(arr) {
    if (!Array.isArray(arr) || arr.length === 0) return undefined;
    return arr[Math.floor(next() * arr.length)];
  }

  function weighted(weightMap) {
    if (!weightMap || typeof weightMap !== 'object') return undefined;
    const entries = Array.isArray(weightMap)
      ? weightMap
      : Object.entries(weightMap);

    let total = 0;
    for (let i = 0; i < entries.length; i += 1) {
      const w = Number(entries[i][1]);
      if (w > 0) total += w;
    }
    if (total <= 0) return entries.length > 0 ? entries[0][0] : undefined;

    let roll = next() * total;
    for (let i = 0; i < entries.length; i += 1) {
      const [key, rawW] = entries[i];
      const w = Number(rawW);
      if (w <= 0) continue;
      roll -= w;
      if (roll <= 0) return key;
    }
    return entries[entries.length - 1][0];
  }

  function getState() {
    return state >>> 0;
  }

  function setState(nextState) {
    state = (Math.trunc(Number(nextState)) >>> 0);
  }

  return {
    next,
    range,
    int,
    pick,
    weighted,
    getState,
    setState,
  };
}
