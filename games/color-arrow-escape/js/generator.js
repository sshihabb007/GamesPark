// Color Arrow Escape — Deterministic 100% Solvable Interlocked Arrow Maze Generator
// Uses incremental ray-watcher DAG maintenance + greedy graph coloring + independent peeling proof.

export const ARROW_PALETTE = [
  { name: 'Crimson', light: '#e11d48', dark: '#f43f5e' },
  { name: 'Emerald', light: '#16a34a', dark: '#22c55e' },
  { name: 'Bright Green', light: '#22c55e', dark: '#4ade80' },
  { name: 'Cobalt', light: '#2563eb', dark: '#3b82f6' },
  { name: 'Sky', light: '#0ea5e9', dark: '#38bdf8' },
  { name: 'Orange', light: '#f97316', dark: '#fb923c' },
  { name: 'Amber', light: '#d97706', dark: '#f59e0b' },
  { name: 'Magenta', light: '#d946ef', dark: '#e879f9' },
  { name: 'Purple', light: '#7c3aed', dark: '#a78bfa' },
  { name: 'Chocolate', light: '#854d0e', dark: '#ca8a04' },
  { name: 'Slate', light: '#64748b', dark: '#94a3b8' },
  { name: 'Teal', light: '#0d9488', dark: '#2dd4bf' },
];

export const DIFFICULTY_TIERS = {
  easy: {
    id: 'easy',
    label: 'Warmup',
    badge: 'Easy',
    cols: 9,
    rows: 10,
    minLen: 3,
    maxLen: 7,
    longChance: 0.14,
    longMax: 9,
    turnBias: 0.56,
    hugWeight: 1.5,
    tangleBias: 0.55,
    baseSeed: 1001,
  },
  medium: {
    id: 'medium',
    label: 'Classic',
    badge: 'Medium',
    cols: 13,
    rows: 15,
    minLen: 3,
    maxLen: 8,
    longChance: 0.15,
    longMax: 12,
    turnBias: 0.62,
    hugWeight: 1.85,
    tangleBias: 0.78,
    baseSeed: 2001,
  },
  hard: {
    id: 'hard',
    label: 'Tangled',
    badge: 'Hard',
    cols: 17,
    rows: 20,
    minLen: 3,
    maxLen: 8,
    longChance: 0.14,
    longMax: 13,
    turnBias: 0.66,
    hugWeight: 2.0,
    tangleBias: 0.88,
    baseSeed: 3001,
  },
  expert: {
    id: 'expert',
    label: 'Labyrinth',
    badge: 'Expert',
    cols: 20,
    rows: 24,
    minLen: 3,
    maxLen: 7,
    longChance: 0.12,
    longMax: 12,
    turnBias: 0.68,
    hugWeight: 2.15,
    tangleBias: 0.92,
    baseSeed: 4001,
  },
  viral: {
    id: 'viral',
    label: 'Viral Master',
    badge: 'Master',
    cols: 24,
    rows: 28,
    minLen: 3,
    maxLen: 7,
    longChance: 0.12,
    longMax: 13,
    turnBias: 0.72,
    hugWeight: 2.25,
    tangleBias: 0.95,
    baseSeed: 5001,
  },
};

export function createRng(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getCampaignConfig(level) {
  const lv = Math.max(1, Math.floor(Number(level) || 1));

  if (lv <= 3) {
    const dims = [
      [8, 9],
      [9, 10],
      [10, 11],
    ][lv - 1];
    return {
      ...DIFFICULTY_TIERS.easy,
      level: lv,
      cols: dims[0],
      rows: dims[1],
      minLen: 3,
      maxLen: 6 + lv,
      longMax: 8 + lv,
      tangleBias: 0.48 + lv * 0.08,
    };
  }

  if (lv <= 7) {
    const dims = [
      [12, 14],
      [13, 14],
      [13, 15],
      [14, 16],
    ][lv - 4];
    return {
      ...DIFFICULTY_TIERS.medium,
      level: lv,
      cols: dims[0],
      rows: dims[1],
      tangleBias: 0.74 + (lv - 4) * 0.03,
    };
  }

  if (lv <= 12) {
    const dims = [
      [16, 18],
      [16, 19],
      [17, 19],
      [17, 20],
      [18, 21],
    ][lv - 8];
    return {
      ...DIFFICULTY_TIERS.hard,
      level: lv,
      cols: dims[0],
      rows: dims[1],
      tangleBias: 0.84 + (lv - 8) * 0.02,
    };
  }

  if (lv <= 18) {
    return {
      ...DIFFICULTY_TIERS.expert,
      level: lv,
      cols: 20,
      rows: 24,
      tangleBias: 0.9 + Math.min(0.06, (lv - 13) * 0.012),
    };
  }

  return {
    ...DIFFICULTY_TIERS.viral,
    level: lv,
    cols: 24,
    rows: 28,
    tangleBias: 0.96,
  };
}

export function getTierConfig(tierId, level = 1) {
  const base = DIFFICULTY_TIERS[tierId] || DIFFICULTY_TIERS.medium;
  return {
    ...base,
    level: Math.max(1, Math.floor(Number(level) || 1)),
  };
}

const DIRS = [
  { dx: 1, dy: 0 },
  { dx: -1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: 0, dy: -1 },
];

function shuffleInPlace(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
}

function buildOnce(config, seed) {
  const { cols, rows, minLen, maxLen, longChance, longMax, turnBias, hugWeight, tangleBias } = config;
  const totalCells = cols * rows;
  const maxPossibleArrows = Math.ceil(totalCells / 2) + 16;
  const rng = createRng(seed);

  const occ = new Int16Array(totalCells);
  occ.fill(-1);

  const cellWatchers = new Array(totalCells);
  for (let i = 0; i < totalCells; i++) cellWatchers[i] = [];

  const blocks = [];
  const rawArrows = [];

  const cellStamp = new Int32Array(totalCells);
  let cellStampSeq = 0;

  const pathStamp = new Int32Array(totalCells);
  let pathStampSeq = 0;

  const outStamp = new Int32Array(maxPossibleArrows);
  const inStamp = new Int32Array(maxPossibleArrows);
  const visitStamp = new Int32Array(maxPossibleArrows);
  const bfsQueue = new Int16Array(maxPossibleArrows);
  let depStampSeq = 0;

  let occupiedCount = 0;
  let initialFreeBudget = 0;

  function countWallNeighbors(x, y) {
    let w = 0;
    if (x === 0 || occ[y * cols + (x - 1)] !== -1) w++;
    if (x === cols - 1 || occ[y * cols + (x + 1)] !== -1) w++;
    if (y === 0 || occ[(y - 1) * cols + x] !== -1) w++;
    if (y === rows - 1 || occ[(y + 1) * cols + x] !== -1) w++;
    return w;
  }

  function countFreeNeighbors(idx, activePathStamp) {
    const x = idx % cols;
    const y = (idx / cols) | 0;
    let f = 0;
    if (x > 0) {
      const ni = idx - 1;
      if (occ[ni] === -1 && pathStamp[ni] !== activePathStamp) f++;
    }
    if (x < cols - 1) {
      const ni = idx + 1;
      if (occ[ni] === -1 && pathStamp[ni] !== activePathStamp) f++;
    }
    if (y > 0) {
      const ni = idx - cols;
      if (occ[ni] === -1 && pathStamp[ni] !== activePathStamp) f++;
    }
    if (y < rows - 1) {
      const ni = idx + cols;
      if (occ[ni] === -1 && pathStamp[ni] !== activePathStamp) f++;
    }
    return f;
  }

  function evaluateOrientation(pathCells, len, reversed) {
    const headIdx = reversed ? pathCells[0] : pathCells[len - 1];
    const prevIdx = reversed ? pathCells[1] : pathCells[len - 2];
    const hx = headIdx % cols;
    const hy = (headIdx / cols) | 0;
    const px = prevIdx % cols;
    const py = (prevIdx / cols) | 0;
    const dx = hx - px;
    const dy = hy - py;

    cellStampSeq++;
    const cStamp = cellStampSeq;
    for (let i = 0; i < len; i++) {
      cellStamp[pathCells[i]] = cStamp;
    }

    depStampSeq++;
    const dStamp = depStampSeq;

    const outDeps = [];
    let rayLen = 0;
    let rx = hx + dx;
    let ry = hy + dy;
    while (rx >= 0 && rx < cols && ry >= 0 && ry < rows) {
      const rIdx = ry * cols + rx;
      if (cellStamp[rIdx] === cStamp) {
        return null; // Self-blocking
      }
      const occupant = occ[rIdx];
      if (occupant !== -1 && outStamp[occupant] !== dStamp) {
        outStamp[occupant] = dStamp;
        outDeps.push(occupant);
      }
      rayLen++;
      rx += dx;
      ry += dy;
    }

    const inDeps = [];
    for (let i = 0; i < len; i++) {
      const watchers = cellWatchers[pathCells[i]];
      for (let k = 0; k < watchers.length; k++) {
        const w = watchers[k];
        if (outStamp[w] === dStamp) {
          return null; // Direct 2-cycle
        }
        if (inStamp[w] !== dStamp) {
          inStamp[w] = dStamp;
          inDeps.push(w);
        }
      }
    }

    // Cycle check: is any node in inDeps reachable from outDeps along existing `blocks` edges?
    if (outDeps.length > 0 && inDeps.length > 0) {
      let qHead = 0;
      let qTail = 0;
      for (let i = 0; i < outDeps.length; i++) {
        const u = outDeps[i];
        visitStamp[u] = dStamp;
        bfsQueue[qTail++] = u;
      }
      while (qHead < qTail) {
        const cur = bfsQueue[qHead++];
        const adj = blocks[cur];
        for (let j = 0; j < adj.length; j++) {
          const nxt = adj[j];
          if (inStamp[nxt] === dStamp) {
            return null; // Cycle detected!
          }
          if (visitStamp[nxt] !== dStamp) {
            visitStamp[nxt] = dStamp;
            bfsQueue[qTail++] = nxt;
          }
        }
      }
    }

    // Score orientation to create crisp, rewarding multi-layer tangles
    let score = rng() * 0.65;
    if (outDeps.length > 0) {
      score += tangleBias * (2.2 + Math.min(3, outDeps.length) * 0.55);
    } else if (rawArrows.length >= 2) {
      // Avoid making too many trivial free perimeter exits
      score -= tangleBias * (rayLen === 0 ? 1.8 : 0.75);
      if (initialFreeBudget > 0) score += 0.4;
    }

    if (inDeps.length > 0) {
      score += tangleBias * (1.2 + Math.min(3, inDeps.length) * 0.35);
    }

    // Slight preference for pointing inward rather than immediately off an edge cell
    if (rayLen >= 2) score += 0.45;
    if (rayLen === 0) score -= 0.55;

    return { reversed, hx, hy, dx, dy, outDeps, inDeps, rayLen, score };
  }

  function commitArrow(pathCells, len, evalRes) {
    const id = rawArrows.length;
    const points = new Array(len);
    if (evalRes.reversed) {
      for (let i = 0; i < len; i++) {
        const idx = pathCells[len - 1 - i];
        points[i] = { x: idx % cols, y: (idx / cols) | 0 };
        occ[idx] = id;
      }
    } else {
      for (let i = 0; i < len; i++) {
        const idx = pathCells[i];
        points[i] = { x: idx % cols, y: (idx / cols) | 0 };
        occ[idx] = id;
      }
    }

    occupiedCount += len;

    // Register forward ray watchers
    let rx = evalRes.hx + evalRes.dx;
    let ry = evalRes.hy + evalRes.dy;
    while (rx >= 0 && rx < cols && ry >= 0 && ry < rows) {
      cellWatchers[ry * cols + rx].push(id);
      rx += evalRes.dx;
      ry += evalRes.dy;
    }

    // Update DAG adjacency (`blocks[a]` = arrows that block `a`)
    blocks.push(evalRes.outDeps.slice());
    for (let i = 0; i < evalRes.inDeps.length; i++) {
      blocks[evalRes.inDeps[i]].push(id);
    }

    if (evalRes.outDeps.length === 0 && initialFreeBudget > 0) {
      initialFreeBudget--;
    }

    rawArrows.push({
      id,
      points,
      head: points[len - 1],
      dir: { dx: evalRes.dx, dy: evalRes.dy },
      pathLength: len - 1,
    });
  }

  function tryGrowFrom(startIdx, targetLen, minAcceptLen, localTurnBias) {
    if (occ[startIdx] !== -1) return false;

    pathStampSeq++;
    const pStamp = pathStampSeq;
    const pathCells = [startIdx];
    pathStamp[startIdx] = pStamp;

    let prevDx = 0;
    let prevDy = 0;

    while (pathCells.length < targetLen) {
      const cur = pathCells[pathCells.length - 1];
      const cx = cur % cols;
      const cy = (cur / cols) | 0;

      let bestIdx = -1;
      let bestScore = -1e9;

      for (let d = 0; d < 4; d++) {
        const nx = cx + DIRS[d].dx;
        const ny = cy + DIRS[d].dy;
        if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
        const nIdx = ny * cols + nx;
        if (occ[nIdx] !== -1 || pathStamp[nIdx] === pStamp) continue;

        let s = rng() * 1.45;

        // Encourage hugging borders & existing arrows for dense tight packing
        const wallAdj = countWallNeighbors(nx, ny);
        s += wallAdj * hugWeight;

        // Warnsdorff-style bonus for absorbing degree-1 dead ends so we don't leave stranded singletons
        const deg = countFreeNeighbors(nIdx, pStamp);
        if (deg === 0 && pathCells.length + 1 < targetLen) {
          s -= 0.7;
        } else if (deg === 1) {
          s += 1.35;
        }

        // Encourage crisp 90° turns for winding hooks, zigzags, U-bends, and S-bends
        if (pathCells.length >= 2) {
          const isTurn = DIRS[d].dx !== prevDx || DIRS[d].dy !== prevDy;
          if (isTurn) {
            s += localTurnBias * 2.1;
          } else {
            s += (1 - localTurnBias) * 1.6;
          }
        }

        if (s > bestScore) {
          bestScore = s;
          bestIdx = nIdx;
        }
      }

      if (bestIdx === -1) break;
      const bx = bestIdx % cols;
      const by = (bestIdx / cols) | 0;
      prevDx = bx - cx;
      prevDy = by - cy;
      pathCells.push(bestIdx);
      pathStamp[bestIdx] = pStamp;
    }

    if (pathCells.length < minAcceptLen) return false;

    // Try full path, trimming back one cell at a time if tip direction causes self-block or cycle
    for (let len = pathCells.length; len >= minAcceptLen; len--) {
      const fwd = evaluateOrientation(pathCells, len, false);
      const rev = evaluateOrientation(pathCells, len, true);
      if (fwd && rev) {
        commitArrow(pathCells, len, fwd.score >= rev.score ? fwd : rev);
        return true;
      }
      if (fwd) {
        commitArrow(pathCells, len, fwd);
        return true;
      }
      if (rev) {
        commitArrow(pathCells, len, rev);
        return true;
      }
    }

    return false;
  }

  function pickTargetLen() {
    const r = rng();
    if (r < longChance) {
      return maxLen + 1 + Math.floor(rng() * Math.max(1, longMax - maxLen));
    }
    // Skew slightly toward 4..6 medium winding shapes while keeping variety
    const span = maxLen - minLen + 1;
    const t = (rng() + rng()) * 0.5;
    return minLen + Math.floor(t * span);
  }

  // Allow a natural handful of opening arrows early
  initialFreeBudget = Math.max(3, Math.round(Math.sqrt(totalCells) * 0.55));

  // PASS 1: Main winding serpent & hook generation
  const allIndices = new Int32Array(totalCells);
  for (let i = 0; i < totalCells; i++) allIndices[i] = i;

  const order = Array.from(allIndices);
  shuffleInPlace(order, rng);

  // Seed a few interior/edge anchors first, then prefer frontier cells that touch occupied regions
  let stalledPasses = 0;
  for (let round = 0; round < 4 && occupiedCount / totalCells < 0.84; round++) {
    let placedThisRound = 0;
    shuffleInPlace(order, rng);

    for (let i = 0; i < order.length; i++) {
      const idx = order[i];
      if (occ[idx] !== -1) continue;

      const x = idx % cols;
      const y = (idx / cols) | 0;
      const wallN = countWallNeighbors(x, y);

      // In rounds 0..1 prefer starting next to borders or existing arrows (tight crystal growth)
      if (round === 0 && rawArrows.length >= 3 && wallN === 0 && rng() < 0.65) continue;

      const targetLen = pickTargetLen();
      const localMin = round < 2 ? Math.max(3, minLen) : 2;
      const localTurn = Math.min(0.86, Math.max(0.35, turnBias + (rng() - 0.5) * 0.24));

      if (tryGrowFrom(idx, targetLen, localMin, localTurn)) {
        placedThisRound++;
      }
    }

    if (placedThisRound === 0) {
      stalledPasses++;
      if (stalledPasses >= 2) break;
    }
  }

  // PASS 2: Dense corridor pack — prioritize degree-1 dead-end cells first, then degree-2..4
  for (let packRound = 0; packRound < 3; packRound++) {
    const empties = [];
    for (let idx = 0; idx < totalCells; idx++) {
      if (occ[idx] !== -1) continue;
      const x = idx % cols;
      const y = (idx / cols) | 0;
      const freeDeg = 4 - countWallNeighbors(x, y);
      if (freeDeg >= 1) {
        empties.push({ idx, freeDeg, jitter: rng() });
      }
    }
    if (empties.length === 0) break;

    empties.sort((a, b) => a.freeDeg - b.freeDeg || a.jitter - b.jitter);

    let added = 0;
    for (let i = 0; i < empties.length; i++) {
      const { idx } = empties[i];
      if (occ[idx] !== -1) continue;
      const targetLen = 2 + Math.floor(rng() * 6);
      if (tryGrowFrom(idx, targetLen, 2, turnBias + 0.08)) {
        added++;
      }
    }
    if (added === 0) break;
  }

  // PASS 3: Greedy Graph Coloring so neighboring arrows are always crisp & visually distinct
  assignDistinctColors(rawArrows, occ, cols, rows, rng);

  return {
    cols,
    rows,
    arrows: rawArrows,
    occupiedCount,
    occupancy: occupiedCount / totalCells,
  };
}

function assignDistinctColors(arrows, occ, cols, rows, rng) {
  const n = arrows.length;
  const paletteLen = ARROW_PALETTE.length;
  const adjMaps = Array.from({ length: n }, () => new Map());

  function addEdge(a, b, weight) {
    if (a === b || a < 0 || b < 0) return;
    const prev = adjMaps[a].get(b) || 0;
    if (weight > prev) adjMaps[a].set(b, weight);
  }

  for (let i = 0; i < n; i++) {
    const arrow = arrows[i];
    const pts = arrow.points;
    for (let p = 0; p < pts.length; p++) {
      const { x, y } = pts[p];
      // 4-neighbors (strongest visual contrast priority)
      if (x > 0) addEdge(i, occ[y * cols + (x - 1)], 12);
      if (x < cols - 1) addEdge(i, occ[y * cols + (x + 1)], 12);
      if (y > 0) addEdge(i, occ[(y - 1) * cols + x], 12);
      if (y < rows - 1) addEdge(i, occ[(y + 1) * cols + x], 12);
      // 8-neighbors (diagonal visual separation)
      if (x > 0 && y > 0) addEdge(i, occ[(y - 1) * cols + (x - 1)], 2.5);
      if (x < cols - 1 && y > 0) addEdge(i, occ[(y - 1) * cols + (x + 1)], 2.5);
      if (x > 0 && y < rows - 1) addEdge(i, occ[(y + 1) * cols + (x - 1)], 2.5);
      if (x < cols - 1 && y < rows - 1) addEdge(i, occ[(y + 1) * cols + (x + 1)], 2.5);
    }

    // Immediate blocker right ahead of the arrowhead also gets extra contrast weight
    const nx = arrow.head.x + arrow.dir.dx;
    const ny = arrow.head.y + arrow.dir.dy;
    if (nx >= 0 && nx < cols && ny >= 0 && ny < rows) {
      const frontId = occ[ny * cols + nx];
      if (frontId !== -1 && frontId !== i) {
        addEdge(i, frontId, 16);
        addEdge(frontId, i, 16);
      }
    }
  }

  // Welsh-Powell ordering: color highest-degree tangled arrows first
  const order = Array.from({ length: n }, (_, i) => i);
  order.sort((a, b) => adjMaps[b].size - adjMaps[a].size || (rng() - 0.5));

  const assigned = new Int8Array(n);
  assigned.fill(-1);
  const usage = new Int32Array(paletteLen);

  for (let k = 0; k < n; k++) {
    const id = order[k];
    const neighbors = adjMaps[id];

    let bestColor = 0;
    let bestPenalty = Infinity;

    for (let c = 0; c < paletteLen; c++) {
      let penalty = usage[c] * 0.42 + rng() * 0.18;
      for (const [nbId, w] of neighbors.entries()) {
        if (assigned[nbId] === c) {
          penalty += w;
        }
      }
      if (penalty < bestPenalty) {
        bestPenalty = penalty;
        bestColor = c;
      }
    }

    assigned[id] = bestColor;
    usage[bestColor]++;
    const swatch = ARROW_PALETTE[bestColor];
    arrows[id].colorIndex = bestColor;
    arrows[id].color = swatch.light;
    arrows[id].darkColor = swatch.dark;
    arrows[id].colorName = swatch.name;
  }
}

/**
 * Independent mathematical verification proof:
 * Checks zero overlaps, valid unit-step geometry, zero self-blocking,
 * and simulates full topological peeling until every arrow exits cleanly.
 */
export function verifySolvable(arrows, cols, rows) {
  const errors = [];
  const totalCells = cols * rows;
  const grid = new Int16Array(totalCells);
  grid.fill(-1);

  for (let i = 0; i < arrows.length; i++) {
    const a = arrows[i];
    if (!a.points || a.points.length < 2) {
      errors.push(`Arrow ${a.id} has < 2 points`);
      continue;
    }

    const selfSet = new Set();
    for (let p = 0; p < a.points.length; p++) {
      const pt = a.points[p];
      if (!Number.isInteger(pt.x) || !Number.isInteger(pt.y) || pt.x < 0 || pt.x >= cols || pt.y < 0 || pt.y >= rows) {
        errors.push(`Arrow ${a.id} point out of bounds (${pt.x},${pt.y})`);
        continue;
      }
      const idx = pt.y * cols + pt.x;
      if (selfSet.has(idx)) {
        errors.push(`Arrow ${a.id} intersects itself at (${pt.x},${pt.y})`);
      }
      selfSet.add(idx);
      if (grid[idx] !== -1) {
        errors.push(`Overlap at (${pt.x},${pt.y}) between arrows ${grid[idx]} and ${a.id}`);
      } else {
        grid[idx] = i;
      }
      if (p > 0) {
        const prev = a.points[p - 1];
        const dist = Math.abs(pt.x - prev.x) + Math.abs(pt.y - prev.y);
        if (dist !== 1) {
          errors.push(`Arrow ${a.id} non-adjacent step at index ${p}`);
        }
      }
    }

    const head = a.points[a.points.length - 1];
    const prev = a.points[a.points.length - 2];
    const dx = head.x - prev.x;
    const dy = head.y - prev.y;

    // Self-blocking check along forward ray
    let rx = head.x + dx;
    let ry = head.y + dy;
    while (rx >= 0 && rx < cols && ry >= 0 && ry < rows) {
      if (selfSet.has(ry * cols + rx)) {
        errors.push(`Arrow ${a.id} self-blocks at (${rx},${ry})`);
        break;
      }
      rx += dx;
      ry += dy;
    }
  }

  // Exact iterative wave peeling simulation
  const alive = new Uint8Array(arrows.length);
  alive.fill(1);
  let remaining = arrows.length;
  let wave = 0;
  let initialFreeCount = 0;

  while (remaining > 0) {
    const freeThisWave = [];
    for (let i = 0; i < arrows.length; i++) {
      if (!alive[i]) continue;
      const a = arrows[i];
      const head = a.points[a.points.length - 1];
      const prev = a.points[a.points.length - 2];
      const dx = head.x - prev.x;
      const dy = head.y - prev.y;

      let blocked = false;
      let rx = head.x + dx;
      let ry = head.y + dy;
      while (rx >= 0 && rx < cols && ry >= 0 && ry < rows) {
        if (grid[ry * cols + rx] !== -1) {
          blocked = true;
          break;
        }
        rx += dx;
        ry += dy;
      }
      if (!blocked) {
        freeThisWave.push(i);
      }
    }

    if (freeThisWave.length === 0) {
      errors.push(`Deadlock reached with ${remaining} arrows remaining`);
      break;
    }

    if (wave === 0) initialFreeCount = freeThisWave.length;
    wave++;

    for (let k = 0; k < freeThisWave.length; k++) {
      const idx = freeThisWave[k];
      alive[idx] = 0;
      const pts = arrows[idx].points;
      for (let p = 0; p < pts.length; p++) {
        grid[pts[p].y * cols + pts[p].x] = -1;
      }
      remaining--;
    }
  }

  let occupied = 0;
  for (let i = 0; i < arrows.length; i++) occupied += arrows[i].points.length;

  return {
    solvable: errors.length === 0 && remaining === 0,
    removedCount: arrows.length - remaining,
    total: arrows.length,
    maxDepth: wave,
    initialFreeCount,
    occupancy: totalCells > 0 ? occupied / totalCells : 0,
    errors,
  };
}

/**
 * Generates a verified 100%-solvable puzzle board.
 * Supports either campaign level progression (`level`) or explicit tier (`tier`: easy|medium|hard|expert|viral).
 */
export function generateLevel(options = {}) {
  const { level = 1, tier = null, seed = null } = options;
  const config = tier ? getTierConfig(tier, level) : getCampaignConfig(level);
  const resolvedSeed =
    seed !== null && seed !== undefined && Number.isFinite(Number(seed))
      ? (Number(seed) >>> 0)
      : ((config.baseSeed * 2654435761 + config.level * 1013904223) >>> 0);

  const maxAttempts = 6;
  let bestCandidate = null;
  let bestScore = -Infinity;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const attemptSeed = (resolvedSeed + attempt * 7919) >>> 0;
    const built = buildOnce(config, attemptSeed);
    const proof = verifySolvable(built.arrows, built.cols, built.rows);
    if (!proof.solvable) continue;

    // Quality score: high occupancy + rich multi-layer peel depth + sane initial free count
    const quality = proof.occupancy * 100 + Math.min(proof.maxDepth, 16) * 2.2;
    if (quality > bestScore) {
      bestScore = quality;
      bestCandidate = { built, proof, attemptSeed };
    }

    // Accept immediately once we hit rich density and nice layering
    if (proof.occupancy >= 0.78 && proof.maxDepth >= (config.cols >= 16 ? 5 : 3)) {
      break;
    }
  }

  if (!bestCandidate) {
    throw new Error(`Failed to generate solvable board for ${config.cols}x${config.rows}`);
  }

  const { built, proof, attemptSeed } = bestCandidate;
  return {
    level: config.level,
    tier: config.id,
    tierLabel: config.label,
    tierBadge: config.badge,
    seed: attemptSeed,
    cols: built.cols,
    rows: built.rows,
    arrows: built.arrows,
    metrics: {
      totalArrows: built.arrows.length,
      occupancy: proof.occupancy,
      maxDepth: proof.maxDepth,
      initialFreeCount: proof.initialFreeCount,
    },
  };
}
