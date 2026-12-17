// Block Buster: Hex & Square — Pure Deterministic Game Engine
// Handles Square (10x10) & Hex (61-cell 3-axis), 2-stage Ice Blocks,
// Bombs (3x3 / 7-hex), Smart Dealer, Level/XP progression, Revive & Game Over.

import {
  SQUARE_SIZE,
  HEX_RADIUS,
  HEX_DIRECTIONS,
  PALETTE,
  SKINS,
  cellKey,
  isValidSquare,
  isValidHex,
  getShapesForMode,
  getAllRotations,
  createPieceFromShape,
  rotatePieceObject,
} from './pieces.js';

export const INITIAL_BOMBS = 3;
export const MAX_BOMBS = 5;

// ==========================================================================
// Deterministic PRNG (Mulberry32 step stored in state.rngState)
// ==========================================================================
export function nextRand(state) {
  let t = (state.rngState + 0x6d2b79f5) | 0;
  state.rngState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function randInt(state, maxExclusive) {
  return Math.floor(nextRand(state) * maxExclusive);
}

// ==========================================================================
// Precomputed Board Topologies (Square 10x10 & Hex 61-Cell 3-Axis)
// ==========================================================================
const TOPOLOGY_CACHE = new Map();

function buildSquareTopology() {
  const coords = [];
  const keys = [];
  const keySet = new Set();

  for (let r = 0; r < SQUARE_SIZE; r++) {
    for (let c = 0; c < SQUARE_SIZE; c++) {
      const k = cellKey(c, r);
      coords.push([c, r]);
      keys.push(k);
      keySet.add(k);
    }
  }

  const lines = [];
  // 10 Horizontal Rows
  for (let r = 0; r < SQUARE_SIZE; r++) {
    const lineCoords = [];
    const lineKeys = [];
    for (let c = 0; c < SQUARE_SIZE; c++) {
      lineCoords.push([c, r]);
      lineKeys.push(cellKey(c, r));
    }
    lines.push({ id: `row:${r}`, type: 'row', index: r, coords: lineCoords, keys: lineKeys });
  }
  // 10 Vertical Columns
  for (let c = 0; c < SQUARE_SIZE; c++) {
    const lineCoords = [];
    const lineKeys = [];
    for (let r = 0; r < SQUARE_SIZE; r++) {
      lineCoords.push([c, r]);
      lineKeys.push(cellKey(c, r));
    }
    lines.push({ id: `col:${c}`, type: 'col', index: c, coords: lineCoords, keys: lineKeys });
  }

  return { mode: 'square', coords, keys, keySet, lines, cellCount: coords.length };
}

function buildHexTopology() {
  const coords = [];
  const keys = [];
  const keySet = new Set();

  for (let r = -HEX_RADIUS; r <= HEX_RADIUS; r++) {
    const qMin = Math.max(-HEX_RADIUS, -r - HEX_RADIUS);
    const qMax = Math.min(HEX_RADIUS, -r + HEX_RADIUS);
    for (let q = qMin; q <= qMax; q++) {
      const k = cellKey(q, r);
      coords.push([q, r]);
      keys.push(k);
      keySet.add(k);
    }
  }

  const lines = [];
  // Axis 1: constant r (9 horizontal rows: lengths 5-6-7-8-9-8-7-6-5)
  for (let r = -HEX_RADIUS; r <= HEX_RADIUS; r++) {
    const lineCoords = [];
    const lineKeys = [];
    const qMin = Math.max(-HEX_RADIUS, -r - HEX_RADIUS);
    const qMax = Math.min(HEX_RADIUS, -r + HEX_RADIUS);
    for (let q = qMin; q <= qMax; q++) {
      lineCoords.push([q, r]);
      lineKeys.push(cellKey(q, r));
    }
    lines.push({ id: `r:${r}`, type: 'r', index: r, coords: lineCoords, keys: lineKeys });
  }

  // Axis 2: constant q (9 diagonal lines NW -> SE)
  for (let q = -HEX_RADIUS; q <= HEX_RADIUS; q++) {
    const lineCoords = [];
    const lineKeys = [];
    const rMin = Math.max(-HEX_RADIUS, -q - HEX_RADIUS);
    const rMax = Math.min(HEX_RADIUS, -q + HEX_RADIUS);
    for (let r = rMin; r <= rMax; r++) {
      lineCoords.push([q, r]);
      lineKeys.push(cellKey(q, r));
    }
    lines.push({ id: `q:${q}`, type: 'q', index: q, coords: lineCoords, keys: lineKeys });
  }

  // Axis 3: constant s = -q - r (9 diagonal lines NE -> SW)
  for (let s = -HEX_RADIUS; s <= HEX_RADIUS; s++) {
    const lineCoords = [];
    const lineKeys = [];
    const qMin = Math.max(-HEX_RADIUS, -s - HEX_RADIUS);
    const qMax = Math.min(HEX_RADIUS, -s + HEX_RADIUS);
    for (let q = qMin; q <= qMax; q++) {
      const r = -q - s;
      lineCoords.push([q, r]);
      lineKeys.push(cellKey(q, r));
    }
    lines.push({ id: `s:${s}`, type: 's', index: s, coords: lineCoords, keys: lineKeys });
  }

  return { mode: 'hex', coords, keys, keySet, lines, cellCount: coords.length };
}

export function getBoardTopology(mode) {
  const key = mode === 'hex' ? 'hex' : 'square';
  if (!TOPOLOGY_CACHE.has(key)) {
    TOPOLOGY_CACHE.set(key, key === 'hex' ? buildHexTopology() : buildSquareTopology());
  }
  return TOPOLOGY_CACHE.get(key);
}

// ==========================================================================
// Leveling & XP Progression Curve
// ==========================================================================
export function getLevelThreshold(level) {
  if (level <= 1) return 0;
  let total = 0;
  for (let l = 2; l <= level; l++) {
    total += l === 2 ? 250 : 200 + (l - 1) * 100;
  }
  return total;
}

export function getLevelProgress(score) {
  const safeScore = Math.max(0, Math.floor(score || 0));
  let level = 1;
  while (safeScore >= getLevelThreshold(level + 1)) {
    level++;
  }
  const currentFloor = getLevelThreshold(level);
  const nextThreshold = getLevelThreshold(level + 1);
  const xpInLevel = safeScore - currentFloor;
  const xpNeeded = nextThreshold - currentFloor;
  return {
    level,
    currentFloor,
    nextThreshold,
    xpInLevel,
    xpNeeded,
    progress01: xpNeeded > 0 ? Math.min(1, Math.max(0, xpInLevel / xpNeeded)) : 1,
  };
}

export function computeSkinUnlocks(currentUnlocked, level, bestScore) {
  const unlockedSet = new Set(Array.isArray(currentUnlocked) ? currentUnlocked : []);
  const newlyUnlocked = [];
  for (const skin of SKINS) {
    if (unlockedSet.has(skin.id)) continue;
    if (skin.unlockedByDefault || level >= skin.unlockLevel || bestScore >= skin.unlockScore) {
      unlockedSet.add(skin.id);
      if (!skin.unlockedByDefault) {
        newlyUnlocked.push(skin);
      }
    }
  }
  return {
    unlockedSkins: Array.from(unlockedSet),
    newlyUnlocked,
  };
}

// ==========================================================================
// Placement Validation & Line Preview
// ==========================================================================
export function isValidCoord(mode, a, b) {
  return mode === 'hex' ? isValidHex(a, b) : isValidSquare(a, b);
}

export function canPlaceCellsAt(state, cells, origin) {
  const topo = getBoardTopology(state.mode);
  const [ox, oy] = origin;
  for (let i = 0; i < cells.length; i++) {
    const cx = ox + cells[i][0];
    const cy = oy + cells[i][1];
    const k = cellKey(cx, cy);
    if (!topo.keySet.has(k) || state.board[k] != null) {
      return false;
    }
  }
  return true;
}

export function canPlacePieceAt(state, piece, origin) {
  if (!piece) return false;
  return canPlaceCellsAt(state, piece.cells, origin);
}

export function findPlacementForCells(state, cells) {
  const topo = getBoardTopology(state.mode);
  for (let i = 0; i < topo.coords.length; i++) {
    const origin = topo.coords[i];
    if (canPlaceCellsAt(state, cells, origin)) {
      return origin;
    }
  }
  return null;
}

export function canPieceFitAnywhere(state, piece, allowRotation = true) {
  if (!piece) return false;
  if (!allowRotation || !piece.rotatable) {
    return findPlacementForCells(state, piece.cells) !== null;
  }
  const rots = getAllRotations(state.mode, piece.cells);
  for (let i = 0; i < rots.length; i++) {
    if (findPlacementForCells(state, rots[i]) !== null) {
      return true;
    }
  }
  return false;
}

export function canPlaceAnyTrayPiece(state, allowRotation = true) {
  for (let i = 0; i < state.tray.length; i++) {
    const p = state.tray[i];
    if (p && canPieceFitAnywhere(state, p, allowRotation)) {
      return true;
    }
  }
  return false;
}

export function previewPlacement(state, slotIndex, origin) {
  const piece = state.tray[slotIndex];
  if (!piece || !origin) {
    return { valid: false, coords: [], clearingLines: [], clearingKeys: new Set(), iceHitKeys: new Set() };
  }

  const valid = canPlacePieceAt(state, piece, origin);
  const [ox, oy] = origin;
  const coords = piece.cells.map(([a, b]) => [ox + a, oy + b]);

  if (!valid) {
    return { valid: false, coords, clearingLines: [], clearingKeys: new Set(), iceHitKeys: new Set() };
  }

  const placedKeySet = new Set(coords.map(([a, b]) => cellKey(a, b)));
  const topo = getBoardTopology(state.mode);
  const clearingLines = [];
  const clearingKeys = new Set();
  const iceHitKeys = new Set();

  for (let i = 0; i < topo.lines.length; i++) {
    const line = topo.lines[i];
    let full = true;
    for (let j = 0; j < line.keys.length; j++) {
      const k = line.keys[j];
      if (state.board[k] == null && !placedKeySet.has(k)) {
        full = false;
        break;
      }
    }
    if (full) {
      clearingLines.push(line);
      for (let j = 0; j < line.keys.length; j++) {
        const k = line.keys[j];
        clearingKeys.add(k);
        const existing = state.board[k];
        if (existing && existing.ice > 0) {
          iceHitKeys.add(k);
        }
      }
    }
  }

  return { valid: true, coords, clearingLines, clearingKeys, iceHitKeys };
}

// ==========================================================================
// Ice Block Spawning
// ==========================================================================
function countIceTiles(state) {
  let count = 0;
  for (const k in state.board) {
    if (state.board[k] && state.board[k].ice > 0) count++;
  }
  return count;
}

function wouldCompleteAnyLine(state, key) {
  const topo = getBoardTopology(state.mode);
  for (let i = 0; i < topo.lines.length; i++) {
    const line = topo.lines[i];
    if (!line.keys.includes(key)) continue;
    let full = true;
    for (let j = 0; j < line.keys.length; j++) {
      const lk = line.keys[j];
      if (lk !== key && state.board[lk] == null) {
        full = false;
        break;
      }
    }
    if (full) return true;
  }
  return false;
}

export function spawnIceBlocks(state, desiredCount) {
  const maxAllowed = state.mode === 'hex' ? 6 : 8;
  const currentIce = countIceTiles(state);
  const budget = Math.min(desiredCount, Math.max(0, maxAllowed - currentIce));
  if (budget <= 0) return [];

  const topo = getBoardTopology(state.mode);
  const candidates = [];
  for (let i = 0; i < topo.coords.length; i++) {
    const [a, b] = topo.coords[i];
    const k = cellKey(a, b);
    if (state.board[k] == null) {
      candidates.push([a, b, k]);
    }
  }

  // Shuffle candidates deterministically
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = randInt(state, i + 1);
    const tmp = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = tmp;
  }

  const spawned = [];
  for (let i = 0; i < candidates.length && spawned.length < budget; i++) {
    const [a, b, k] = candidates[i];
    if (wouldCompleteAnyLine(state, k)) continue;
    const color = randInt(state, PALETTE.length);
    state.board[k] = { color, ice: 2 };
    spawned.push({ key: k, coord: [a, b], color, ice: 2 });
  }

  return spawned;
}

// ==========================================================================
// Smart Anti-Frustration 3-Piece Tray Dealer
// ==========================================================================
function pickWeightedShape(state, shapes, excludedIds) {
  let totalWeight = 0;
  for (let i = 0; i < shapes.length; i++) {
    const w = excludedIds && excludedIds.has(shapes[i].id) ? shapes[i].weight * 0.25 : shapes[i].weight;
    totalWeight += w;
  }
  let roll = nextRand(state) * totalWeight;
  for (let i = 0; i < shapes.length; i++) {
    const w = excludedIds && excludedIds.has(shapes[i].id) ? shapes[i].weight * 0.25 : shapes[i].weight;
    roll -= w;
    if (roll <= 0) return shapes[i];
  }
  return shapes[shapes.length - 1];
}

export function dealTray(state) {
  const shapes = getShapesForMode(state.mode);
  const usedIds = new Set();
  const usedColors = new Set();
  const tray = [];

  for (let i = 0; i < 3; i++) {
    const shape = pickWeightedShape(state, shapes, usedIds);
    usedIds.add(shape.id);

    let color = randInt(state, PALETTE.length);
    if (usedColors.size < PALETTE.length && usedColors.has(color)) {
      color = (color + 1 + randInt(state, PALETTE.length - 1)) % PALETTE.length;
    }
    usedColors.add(color);

    const rot = randInt(state, shape.rotations.length);
    tray.push(createPieceFromShape(state.mode, shape, color, rot, ++state.nextPieceId));
  }

  // Smart anti-frustration guarantee: if none of the 3 pieces can fit (even with rotation),
  // search for shapes that DO fit on the current board and swap slot 0 with a fitting piece.
  let anyFits = tray.some((p) => canPieceFitAnywhere(state, p, true));
  if (!anyFits) {
    const fittingOptions = [];
    for (let s = 0; s < shapes.length; s++) {
      const sh = shapes[s];
      for (let r = 0; r < sh.rotations.length; r++) {
        if (findPlacementForCells(state, sh.rotations[r]) !== null) {
          fittingOptions.push({ shape: sh, rot: r, weight: sh.cells.length >= 2 ? sh.weight : sh.weight * 0.45 });
          break;
        }
      }
    }
    if (fittingOptions.length > 0) {
      let total = 0;
      for (const opt of fittingOptions) total += opt.weight;
      let roll = nextRand(state) * total;
      let chosen = fittingOptions[0];
      for (const opt of fittingOptions) {
        roll -= opt.weight;
        if (roll <= 0) {
          chosen = opt;
          break;
        }
      }
      const color = randInt(state, PALETTE.length);
      tray[0] = createPieceFromShape(state.mode, chosen.shape, color, chosen.rot, ++state.nextPieceId);
    }
  }

  state.tray = tray;
  state.traysDealt += 1;
  return tray;
}

// ==========================================================================
// Game State Factory & Playability Evaluation
// ==========================================================================
export function createGameState({
  mode = 'square',
  seed = Date.now(),
  iceChallenge = false,
} = {}) {
  const safeMode = mode === 'hex' ? 'hex' : 'square';
  const topo = getBoardTopology(safeMode);
  const board = {};
  for (let i = 0; i < topo.keys.length; i++) {
    board[topo.keys[i]] = null;
  }

  const state = {
    mode: safeMode,
    status: 'playing', // 'playing' | 'gameover'
    iceChallenge: Boolean(iceChallenge),
    rngState: (Number(seed) || 1337) | 0,
    board,
    tray: [null, null, null],
    nextPieceId: 0,
    traysDealt: 0,
    score: 0,
    level: 1,
    bombs: INITIAL_BOMBS,
    bombArmed: false,
    streak: 0,
    maxStreak: 0,
    moves: 0,
    linesCleared: 0,
    iceCracked: 0,
    iceShattered: 0,
    reviveUsed: false,
    noPieceMoves: false,
  };

  if (state.iceChallenge) {
    spawnIceBlocks(state, 3);
  }

  dealTray(state);
  evaluatePlayability(state);
  return state;
}

export function evaluatePlayability(state) {
  if (state.status === 'gameover') return state.status;
  const anyPieceFits = canPlaceAnyTrayPiece(state, true);
  state.noPieceMoves = !anyPieceFits;
  if (state.noPieceMoves && state.bombs <= 0) {
    state.status = 'gameover';
    state.bombArmed = false;
  }
  return state.status;
}

export function forceGameOver(state) {
  state.status = 'gameover';
  state.bombArmed = false;
  return state;
}

// ==========================================================================
// Rotate Tray Piece
// ==========================================================================
export function rotateTrayPiece(state, slotIndex, steps = 1) {
  if (state.status !== 'playing') return { ok: false, reason: 'not_playing' };
  const piece = state.tray[slotIndex];
  if (!piece) return { ok: false, reason: 'empty_slot' };
  if (!piece.rotatable) return { ok: false, reason: 'not_rotatable' };

  const rotated = rotatePieceObject(piece, steps);
  state.tray[slotIndex] = rotated;
  return { ok: true, piece: rotated, slotIndex };
}

// ==========================================================================
// Level-Up Helper
// ==========================================================================
function applyLevelProgression(state) {
  const prog = getLevelProgress(state.score);
  if (prog.level <= state.level) {
    return { leveledUp: false, oldLevel: state.level, newLevel: state.level, bombsAdded: 0, spawnedIce: [] };
  }

  const oldLevel = state.level;
  const levelsGained = prog.level - oldLevel;
  state.level = prog.level;

  const prevBombs = state.bombs;
  state.bombs = Math.min(MAX_BOMBS, state.bombs + levelsGained);
  const bombsAdded = state.bombs - prevBombs;

  // Spawn frozen Ice Blocks starting from Level 2
  let spawnedIce = [];
  if (state.level >= 2) {
    const baseCount = state.level === 2 ? 2 : 3;
    const bonusIce = state.iceChallenge ? 1 : 0;
    spawnedIce = spawnIceBlocks(state, baseCount + bonusIce);
  }

  return {
    leveledUp: true,
    oldLevel,
    newLevel: state.level,
    bombsAdded,
    spawnedIce,
  };
}

// ==========================================================================
// Place Piece & Resolve Clears / Ice / Combos / Level Up
// ==========================================================================
export function placePiece(state, slotIndex, origin) {
  if (state.status !== 'playing') return { ok: false, reason: 'not_playing' };
  const piece = state.tray[slotIndex];
  if (!piece) return { ok: false, reason: 'empty_slot' };
  if (!origin || !canPlacePieceAt(state, piece, origin)) {
    return { ok: false, reason: 'invalid_placement' };
  }

  const [ox, oy] = origin;
  const placedCoords = [];
  const placedKeys = [];
  for (let i = 0; i < piece.cells.length; i++) {
    const cx = ox + piece.cells[i][0];
    const cy = oy + piece.cells[i][1];
    const k = cellKey(cx, cy);
    state.board[k] = { color: piece.color, ice: 0 };
    placedCoords.push([cx, cy]);
    placedKeys.push(k);
  }

  state.tray[slotIndex] = null;
  state.moves += 1;
  state.bombArmed = false;

  // Detect all completed lines across all mode axes simultaneously
  const topo = getBoardTopology(state.mode);
  const completedLines = [];
  const clearingKeys = new Set();

  for (let i = 0; i < topo.lines.length; i++) {
    const line = topo.lines[i];
    let full = true;
    for (let j = 0; j < line.keys.length; j++) {
      if (state.board[line.keys[j]] == null) {
        full = false;
        break;
      }
    }
    if (full) {
      completedLines.push(line);
      for (let j = 0; j < line.keys.length; j++) {
        clearingKeys.add(line.keys[j]);
      }
    }
  }

  const clearedNormal = [];
  const crackedIce = [];
  const shatteredIce = [];

  if (completedLines.length > 0) {
    for (const key of clearingKeys) {
      const tile = state.board[key];
      if (!tile) continue;
      const idx = key.indexOf(',');
      const coord = [Number(key.slice(0, idx)), Number(key.slice(idx + 1))];

      if (tile.ice === 2) {
        // First line clear cracks ice (2 -> 1), stays on board
        tile.ice = 1;
        crackedIce.push({ key, coord, color: tile.color });
      } else if (tile.ice === 1) {
        // Second line clear shatters ice (1 -> 0) and removes tile
        shatteredIce.push({ key, coord, color: tile.color });
        state.board[key] = null;
      } else {
        clearedNormal.push({ key, coord, color: tile.color });
        state.board[key] = null;
      }
    }
  }

  // Score calculation
  const placePoints = piece.cells.length;
  let clearPoints = 0;
  let multiLineBonus = 0;
  let streakBonus = 0;
  let iceBonus = 0;

  if (completedLines.length > 0) {
    state.streak += 1;
    if (state.streak > state.maxStreak) state.maxStreak = state.streak;
    state.linesCleared += completedLines.length;
    state.iceCracked += crackedIce.length;
    state.iceShattered += shatteredIce.length;

    clearPoints = clearingKeys.size * 2;
    multiLineBonus = completedLines.length > 1 ? completedLines.length * 10 : 0;
    streakBonus = state.streak > 1 ? (state.streak - 1) * 12 : 0;
    iceBonus = crackedIce.length * 10 + shatteredIce.length * 25;
  } else {
    state.streak = 0;
  }

  const points = placePoints + clearPoints + multiLineBonus + streakBonus + iceBonus;
  state.score += points;

  const levelResult = applyLevelProgression(state);
  let periodicIce = [];

  // Refresh tray when all 3 slots have been placed
  let trayRefreshed = false;
  if (state.tray.every((p) => p === null)) {
    // Keep ice present on higher levels if player cleared all ice blocks
    if (state.level >= 2 && !levelResult.leveledUp && countIceTiles(state) === 0 && state.traysDealt % 3 === 0) {
      periodicIce = spawnIceBlocks(state, 2);
    }
    dealTray(state);
    trayRefreshed = true;
  }

  evaluatePlayability(state);

  return {
    ok: true,
    piece,
    origin,
    placedCoords,
    placedKeys,
    linesCleared: completedLines.length,
    completedLines,
    clearedNormal,
    crackedIce,
    shatteredIce,
    points,
    streak: state.streak,
    comboCount: Math.max(completedLines.length, state.streak),
    trayRefreshed,
    leveledUp: levelResult.leveledUp,
    newLevel: levelResult.newLevel,
    bombsAdded: levelResult.bombsAdded,
    spawnedIce: levelResult.spawnedIce.concat(periodicIce),
    status: state.status,
    noPieceMoves: state.noPieceMoves,
  };
}

// ==========================================================================
// Bomb Blast Mechanic (3x3 Square / 7-Hex Cluster)
// ==========================================================================
export function getBombBlastCoords(mode, origin) {
  if (!origin) return [];
  const [ox, oy] = origin;
  if (!isValidCoord(mode, ox, oy)) return [];

  const coords = [];
  if (mode === 'hex') {
    coords.push([ox, oy]);
    for (let i = 0; i < HEX_DIRECTIONS.length; i++) {
      const nq = ox + HEX_DIRECTIONS[i][0];
      const nr = oy + HEX_DIRECTIONS[i][1];
      if (isValidHex(nq, nr)) {
        coords.push([nq, nr]);
      }
    }
  } else {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nc = ox + dc;
        const nr = oy + dr;
        if (isValidSquare(nc, nr)) {
          coords.push([nc, nr]);
        }
      }
    }
  }
  return coords;
}

export function previewBomb(state, origin) {
  const blastCoords = getBombBlastCoords(state.mode, origin);
  const hitCells = [];
  for (let i = 0; i < blastCoords.length; i++) {
    const [a, b] = blastCoords[i];
    const k = cellKey(a, b);
    if (state.board[k] != null) {
      hitCells.push({ key: k, coord: [a, b], tile: state.board[k] });
    }
  }
  return {
    valid: state.bombs > 0 && blastCoords.length > 0 && hitCells.length > 0,
    onBoard: blastCoords.length > 0,
    blastCoords,
    hitCells,
    potentialPoints: hitCells.length * 2,
  };
}

export function setBombArmed(state, armed) {
  if (armed && (state.bombs <= 0 || state.status !== 'playing')) {
    state.bombArmed = false;
    return false;
  }
  state.bombArmed = Boolean(armed);
  return state.bombArmed;
}

export function detonateBomb(state, origin) {
  if (state.status !== 'playing') return { ok: false, reason: 'not_playing' };
  if (state.bombs <= 0) return { ok: false, reason: 'no_bombs' };

  const blastCoords = getBombBlastCoords(state.mode, origin);
  if (blastCoords.length === 0) return { ok: false, reason: 'off_board' };

  const destroyed = [];
  for (let i = 0; i < blastCoords.length; i++) {
    const [a, b] = blastCoords[i];
    const k = cellKey(a, b);
    const tile = state.board[k];
    if (tile != null) {
      destroyed.push({ key: k, coord: [a, b], color: tile.color, ice: tile.ice });
      if (tile.ice > 0) state.iceShattered += 1;
      state.board[k] = null;
    }
  }

  if (destroyed.length === 0) {
    return { ok: false, reason: 'empty_blast', blastCoords };
  }

  state.bombs -= 1;
  state.bombArmed = false;

  const points = destroyed.length * 2;
  state.score += points;

  const levelResult = applyLevelProgression(state);
  evaluatePlayability(state);

  return {
    ok: true,
    origin,
    blastCoords,
    destroyed,
    points,
    leveledUp: levelResult.leveledUp,
    newLevel: levelResult.newLevel,
    bombsAdded: levelResult.bombsAdded,
    spawnedIce: levelResult.spawnedIce,
    status: state.status,
    noPieceMoves: state.noPieceMoves,
  };
}

// ==========================================================================
// One-Time Per-Run Revive (Center Blast Clear)
// ==========================================================================
export function reviveGame(state) {
  if (state.reviveUsed) return { ok: false, reason: 'already_used' };

  // Prefer center clearing (3x3 around center in Square, 7-hex around (0,0) in Hex).
  // If center has zero occupied cells, pick the densest blast center on the board.
  const preferredCenters = state.mode === 'hex'
    ? [[0, 0]]
    : [[4, 4], [5, 5], [4, 5], [5, 4]];

  let bestOrigin = preferredCenters[0];
  let bestCount = -1;

  for (const cand of preferredCenters) {
    const coords = getBombBlastCoords(state.mode, cand);
    let cnt = 0;
    for (const [a, b] of coords) {
      if (state.board[cellKey(a, b)] != null) cnt++;
    }
    if (cnt > bestCount) {
      bestCount = cnt;
      bestOrigin = cand;
    }
  }

  if (bestCount <= 0) {
    const topo = getBoardTopology(state.mode);
    for (const cand of topo.coords) {
      const coords = getBombBlastCoords(state.mode, cand);
      let cnt = 0;
      for (const [a, b] of coords) {
        if (state.board[cellKey(a, b)] != null) cnt++;
      }
      if (cnt > bestCount) {
        bestCount = cnt;
        bestOrigin = cand;
      }
    }
  }

  const blastCoords = getBombBlastCoords(state.mode, bestOrigin);
  const destroyed = [];
  for (const [a, b] of blastCoords) {
    const k = cellKey(a, b);
    const tile = state.board[k];
    if (tile != null) {
      destroyed.push({ key: k, coord: [a, b], color: tile.color, ice: tile.ice });
      state.board[k] = null;
    }
  }

  state.reviveUsed = true;
  state.status = 'playing';
  state.bombArmed = false;

  // Guarantee the revived player has at least one legal piece move
  let trayRefreshed = false;
  if (!canPlaceAnyTrayPiece(state, true)) {
    dealTray(state);
    trayRefreshed = true;
  }

  evaluatePlayability(state);

  return {
    ok: true,
    origin: bestOrigin,
    blastCoords,
    destroyed,
    trayRefreshed,
    status: state.status,
  };
}

// ==========================================================================
// Compact Mid-Run Resume Snapshot Serialization & Restoration
// ==========================================================================
export function hasResumableBoardProgress(state) {
  if (!state || state.status === 'gameover') return false;
  if ((state.score || 0) > 0 || (state.moves || 0) > 0) return true;
  if (!state.iceChallenge && state.board) {
    for (const k in state.board) {
      if (state.board[k] != null) return true;
    }
  }
  return false;
}

export function serializeResumeState(state) {
  if (!state || state.status === 'gameover') return null;
  const cells = {};
  for (const k in state.board) {
    const tile = state.board[k];
    if (tile != null) {
      cells[k] = [
        Math.max(0, Math.min(PALETTE.length - 1, Math.floor(Number(tile.color) || 0))),
        Math.max(0, Math.min(2, Math.floor(Number(tile.ice) || 0))),
      ];
    }
  }

  const tray = [0, 1, 2].map((idx) => {
    const p = state.tray && state.tray[idx];
    if (!p) return null;
    return {
      id: Math.max(1, Math.floor(Number(p.id) || (idx + 1))),
      shapeId: String(p.shapeId || ''),
      color: Math.max(0, Math.min(PALETTE.length - 1, Math.floor(Number(p.color) || 0))),
      rotation: Math.max(0, Math.floor(Number(p.rotation) || 0)),
      cells: Array.isArray(p.cells) ? p.cells.map(([a, b]) => [Math.floor(Number(a) || 0), Math.floor(Number(b) || 0)]) : [],
    };
  });

  const prog = getLevelProgress(state.score);
  return {
    mode: state.mode === 'hex' ? 'hex' : 'square',
    iceChallenge: Boolean(state.iceChallenge),
    rngState: (Number(state.rngState) || 1337) | 0,
    cells,
    tray,
    nextPieceId: Math.max(0, Math.floor(Number(state.nextPieceId) || 0)),
    traysDealt: Math.max(1, Math.floor(Number(state.traysDealt) || 1)),
    score: Math.max(0, Math.floor(Number(state.score) || 0)),
    level: Math.max(1, Math.floor(Number(state.level) || prog.level || 1)),
    levelXp: prog.xpInLevel,
    bombs: Math.max(0, Math.min(MAX_BOMBS, Math.floor(Number(state.bombs) || 0))),
    streak: Math.max(0, Math.floor(Number(state.streak) || 0)),
    maxStreak: Math.max(0, Math.floor(Number(state.maxStreak) || 0)),
    moves: Math.max(0, Math.floor(Number(state.moves) || 0)),
    linesCleared: Math.max(0, Math.floor(Number(state.linesCleared) || 0)),
    iceCracked: Math.max(0, Math.floor(Number(state.iceCracked) || 0)),
    iceShattered: Math.max(0, Math.floor(Number(state.iceShattered) || 0)),
    reviveUsed: Boolean(state.reviveUsed),
  };
}

export function restoreResumeState(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return null;
  const safeMode = snapshot.mode === 'hex' ? 'hex' : 'square';
  const topo = getBoardTopology(safeMode);
  const shapes = getShapesForMode(safeMode);
  const shapeById = new Map(shapes.map((sh) => [sh.id, sh]));

  const board = {};
  for (let i = 0; i < topo.keys.length; i++) {
    board[topo.keys[i]] = null;
  }

  const rawCells = snapshot.cells && typeof snapshot.cells === 'object' ? snapshot.cells : {};
  for (const [k, val] of Object.entries(rawCells)) {
    if (!topo.keySet.has(k) || val == null) continue;
    let color = 0;
    let ice = 0;
    if (Array.isArray(val)) {
      color = Math.max(0, Math.min(PALETTE.length - 1, Math.floor(Number(val[0]) || 0)));
      ice = Math.max(0, Math.min(2, Math.floor(Number(val[1]) || 0)));
    } else if (typeof val === 'object') {
      color = Math.max(0, Math.min(PALETTE.length - 1, Math.floor(Number(val.color) || 0)));
      ice = Math.max(0, Math.min(2, Math.floor(Number(val.ice) || 0)));
    }
    board[k] = { color, ice };
  }

  let maxUid = Math.max(0, Math.floor(Number(snapshot.nextPieceId) || 0));
  const rawTray = Array.isArray(snapshot.tray) ? snapshot.tray : [];
  const tray = [0, 1, 2].map((idx) => {
    const item = rawTray[idx];
    if (!item || typeof item !== 'object') return null;
    const shape = shapeById.get(item.shapeId);
    if (!shape) return null;
    const uid = Math.max(1, Math.floor(Number(item.id) || (++maxUid)));
    if (uid > maxUid) maxUid = uid;
    const piece = createPieceFromShape(safeMode, shape, Number(item.color) || 0, Number(item.rotation) || 0, uid);
    if (
      Array.isArray(item.cells) &&
      item.cells.length === shape.cells.length &&
      item.cells.every((c) => Array.isArray(c) && c.length === 2 && Number.isFinite(Number(c[0])) && Number.isFinite(Number(c[1])))
    ) {
      piece.cells = item.cells.map(([a, b]) => [Math.floor(Number(a)), Math.floor(Number(b))]);
    }
    return piece;
  });

  const score = Math.max(0, Math.floor(Number(snapshot.score) || 0));
  const prog = getLevelProgress(score);
  const level = Math.max(1, prog.level, Math.floor(Number(snapshot.level) || 1));
  const rawBombs = snapshot.bombs !== undefined && snapshot.bombs !== null && Number.isFinite(Number(snapshot.bombs))
    ? Math.floor(Number(snapshot.bombs))
    : INITIAL_BOMBS;

  const state = {
    mode: safeMode,
    status: 'playing',
    iceChallenge: Boolean(snapshot.iceChallenge),
    rngState: (Number(snapshot.rngState) || 1337) | 0,
    board,
    tray,
    nextPieceId: maxUid,
    traysDealt: Math.max(1, Math.floor(Number(snapshot.traysDealt) || 1)),
    score,
    level,
    bombs: Math.max(0, Math.min(MAX_BOMBS, rawBombs)),
    bombArmed: false,
    streak: Math.max(0, Math.floor(Number(snapshot.streak) || 0)),
    maxStreak: Math.max(0, Math.floor(Number(snapshot.maxStreak) || 0)),
    moves: Math.max(0, Math.floor(Number(snapshot.moves) || 0)),
    linesCleared: Math.max(0, Math.floor(Number(snapshot.linesCleared) || 0)),
    iceCracked: Math.max(0, Math.floor(Number(snapshot.iceCracked) || 0)),
    iceShattered: Math.max(0, Math.floor(Number(snapshot.iceShattered) || 0)),
    reviveUsed: Boolean(snapshot.reviveUsed),
    noPieceMoves: false,
  };

  if (state.tray.every((p) => p === null)) {
    dealTray(state);
  }
  evaluatePlayability(state);
  if (state.status === 'gameover') return null;
  return state;
}
