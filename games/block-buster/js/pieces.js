// Block Buster: Hex & Square — Pure Geometry, Palette, Skins & Shape Catalog
// Zero DOM dependencies so browser and Node verification import it identically.

export const SQRT3 = Math.sqrt(3);
export const SQUARE_SIZE = 10;
export const HEX_RADIUS = 4; // Axial radius 4 -> rows 5-6-7-8-9-8-7-6-5 = 61 cells

export const HEX_DIRECTIONS = [
  [1, 0],   // East (0 deg)
  [0, 1],   // Southeast (60 deg CW)
  [-1, 1],  // Southwest (120 deg CW)
  [-1, 0],  // West (180 deg)
  [0, -1],  // Northwest (240 deg CW)
  [1, -1],  // Northeast (300 deg CW)
];

// Vibrant candy-jewel 6-color palette
export const PALETTE = [
  {
    id: 'coral',
    name: 'Coral Red',
    hex: '#ff5268',
    light: '#ff8ea0',
    dark: '#b81d38',
    rim: '#ffb7c3',
    glow: 'rgba(255, 82, 104, 0.58)',
  },
  {
    id: 'tangerine',
    name: 'Tangerine',
    hex: '#ff8b2b',
    light: '#ffbd7a',
    dark: '#bd5200',
    rim: '#ffd9b0',
    glow: 'rgba(255, 139, 43, 0.58)',
  },
  {
    id: 'gold',
    name: 'Sunny Gold',
    hex: '#ffd426',
    light: '#ffee88',
    dark: '#bd8d00',
    rim: '#fff5b8',
    glow: 'rgba(255, 212, 38, 0.58)',
  },
  {
    id: 'emerald',
    name: 'Mint Emerald',
    hex: '#38d97c',
    light: '#86f5b4',
    dark: '#158f48',
    rim: '#bcfad5',
    glow: 'rgba(56, 217, 124, 0.58)',
  },
  {
    id: 'cyan',
    name: 'Sky Cyan',
    hex: '#2bb8ff',
    light: '#84dcff',
    dark: '#0875b8',
    rim: '#c2eeff',
    glow: 'rgba(43, 184, 255, 0.58)',
  },
  {
    id: 'violet',
    name: 'Vivid Violet',
    hex: '#a86bff',
    light: '#d4b3ff',
    dark: '#692dc7',
    rim: '#ead9ff',
    glow: 'rgba(168, 107, 255, 0.58)',
  },
];

// 6 Procedural Canvas Block Skins
export const SKINS = [
  {
    id: 'classic',
    name: 'Classic Matte',
    subtitle: 'Crisp beveled arcade tiles',
    unlockLevel: 1,
    unlockScore: 0,
    unlockedByDefault: true,
  },
  {
    id: 'gem',
    name: '3D Faceted Gem',
    subtitle: 'Crystal facets & specular gloss',
    unlockLevel: 1,
    unlockScore: 0,
    unlockedByDefault: true,
  },
  {
    id: 'neon',
    name: 'Neon Wireframe',
    subtitle: 'Hollow electric glowing rims',
    unlockLevel: 1,
    unlockScore: 0,
    unlockedByDefault: true,
  },
  {
    id: 'ceramic',
    name: 'Glossy Ceramic',
    subtitle: 'Pillowed enamel shine',
    unlockLevel: 2,
    unlockScore: 300,
    unlockedByDefault: false,
  },
  {
    id: 'prism',
    name: 'Holo Prism',
    subtitle: 'Iridescent holographic foil',
    unlockLevel: 3,
    unlockScore: 750,
    unlockedByDefault: false,
  },
  {
    id: 'pixel',
    name: 'Retro Arcade',
    subtitle: 'Chunky 8-bit beveled pixel',
    unlockLevel: 4,
    unlockScore: 1200,
    unlockedByDefault: false,
  },
];

export const DEFAULT_UNLOCKED_SKINS = SKINS
  .filter((s) => s.unlockedByDefault)
  .map((s) => s.id);

export function getSkinMeta(skinId) {
  return SKINS.find((s) => s.id === skinId) || SKINS[0];
}

// ==========================================================================
// Coordinate & Rounding Math
// ==========================================================================

export function cellKey(a, b) {
  return `${a},${b}`;
}

export function parseCellKey(key) {
  const idx = key.indexOf(',');
  return [Number(key.slice(0, idx)), Number(key.slice(idx + 1))];
}

export function isValidSquare(c, r) {
  return c >= 0 && c < SQUARE_SIZE && r >= 0 && r < SQUARE_SIZE;
}

export function hexDistance(q, r) {
  const s = -q - r;
  return Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
}

export function isValidHex(q, r) {
  return hexDistance(q, r) <= HEX_RADIUS;
}

// Pointy-Top Hex Axial <-> Pixel
export function axialToPixel(q, r, radius) {
  return {
    x: radius * SQRT3 * (q + r * 0.5),
    y: radius * 1.5 * r,
  };
}

export function pixelToAxial(x, y, radius) {
  const q = ((SQRT3 / 3) * x - (1 / 3) * y) / radius;
  const r = ((2 / 3) * y) / radius;
  return { q, r };
}

export function cubeRound(fq, fr) {
  const fs = -fq - fr;
  let rq = Math.round(fq);
  let rr = Math.round(fr);
  let rs = Math.round(fs);

  const dq = Math.abs(rq - fq);
  const dr = Math.abs(rr - fr);
  const ds = Math.abs(rs - fs);

  if (dq > dr && dq > ds) {
    rq = -rr - rs;
  } else if (dr > ds) {
    rr = -rq - rs;
  } else {
    rs = -rq - rr;
  }
  // Avoid -0
  return [rq === 0 ? 0 : rq, rr === 0 ? 0 : rr];
}

// ==========================================================================
// Cell Normalization & Exact CW Rotations
// ==========================================================================

function compareCells(a, b) {
  return a[1] !== b[1] ? a[1] - b[1] : a[0] - b[0];
}

export function cellsSignature(cells) {
  return cells.map(([a, b]) => `${a},${b}`).join(';');
}

export function normalizeSquareCells(cells) {
  let minC = Infinity;
  let minR = Infinity;
  for (let i = 0; i < cells.length; i++) {
    if (cells[i][0] < minC) minC = cells[i][0];
    if (cells[i][1] < minR) minR = cells[i][1];
  }
  return cells
    .map(([c, r]) => [c - minC, r - minR])
    .sort(compareCells);
}

// 90 deg Clockwise in screen coords (+x right, +y down): (c, r) -> (-r, c)
export function rotateSquareCW(cells, steps = 1) {
  const turns = ((steps % 4) + 4) % 4;
  let cur = cells.map(([c, r]) => [c, r]);
  for (let t = 0; t < turns; t++) {
    cur = cur.map(([c, r]) => [-r, c]);
  }
  return normalizeSquareCells(cur);
}

// Normalize hex cells by anchoring the lexicographically smallest (r, q) cell to (0, 0).
// Translation preserves shape and commutes cleanly with 60 deg CW rotation.
export function normalizeHexCells(cells) {
  const sorted = cells.map(([q, r]) => [q, r]).sort(compareCells);
  const [baseQ, baseR] = sorted[0];
  return sorted.map(([q, r]) => {
    const nq = q - baseQ;
    const nr = r - baseR;
    return [nq === 0 ? 0 : nq, nr === 0 ? 0 : nr];
  });
}

// 60 deg Clockwise in Pointy-Top axial coords (q, r, s=-q-r):
// (q', r', s') = (-r, -s, -q) => (q', r') = (-r, q + r)
export function rotateHexCW(cells, steps = 1) {
  const turns = ((steps % 6) + 6) % 6;
  let cur = cells.map(([q, r]) => [q, r]);
  for (let t = 0; t < turns; t++) {
    cur = cur.map(([q, r]) => [-r, q + r]);
  }
  return normalizeHexCells(cur);
}

export function normalizeCells(mode, cells) {
  return mode === 'hex' ? normalizeHexCells(cells) : normalizeSquareCells(cells);
}

export function rotateCellsCW(mode, cells, steps = 1) {
  return mode === 'hex' ? rotateHexCW(cells, steps) : rotateSquareCW(cells, steps);
}

export function getAllRotations(mode, cells) {
  const maxSteps = mode === 'hex' ? 6 : 4;
  const seen = new Set();
  const unique = [];
  for (let s = 0; s < maxSteps; s++) {
    const rotated = rotateCellsCW(mode, cells, s);
    const sig = cellsSignature(rotated);
    if (!seen.has(sig)) {
      seen.add(sig);
      unique.push(rotated);
    }
  }
  return unique;
}

export function isShapeRotatable(mode, cells) {
  return getAllRotations(mode, cells).length > 1;
}

// Pixel bounds & centroid of a piece relative to origin cell (0,0) center
export function getPiecePixelMetrics(mode, cells, unit) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let sumX = 0;
  let sumY = 0;

  if (mode === 'hex') {
    const halfW = (SQRT3 * unit) * 0.5;
    const halfH = unit;
    for (const [q, r] of cells) {
      const { x, y } = axialToPixel(q, r, unit);
      sumX += x;
      sumY += y;
      if (x - halfW < minX) minX = x - halfW;
      if (x + halfW > maxX) maxX = x + halfW;
      if (y - halfH < minY) minY = y - halfH;
      if (y + halfH > maxY) maxY = y + halfH;
    }
  } else {
    const half = unit * 0.5;
    for (const [c, r] of cells) {
      const x = c * unit;
      const y = r * unit;
      sumX += x;
      sumY += y;
      if (x - half < minX) minX = x - half;
      if (x + half > maxX) maxX = x + half;
      if (y - half < minY) minY = y - half;
      if (y + half > maxY) maxY = y + half;
    }
  }

  const midX = (minX + maxX) * 0.5;
  const midY = (minY + maxY) * 0.5;
  return {
    minX,
    maxX,
    minY,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
    midX,
    midY,
    centroidX: sumX / cells.length,
    centroidY: sumY / cells.length,
  };
}

// ==========================================================================
// Square Mode Polyomino Catalog (17 distinct shapes)
// ==========================================================================
const RAW_SQUARE_SHAPES = [
  { id: 'sq_1', name: 'Dot', weight: 6, cells: [[0, 0]] },
  { id: 'sq_1x2', name: 'Domino', weight: 10, cells: [[0, 0], [1, 0]] },
  { id: 'sq_1x3', name: 'Bar 3', weight: 10, cells: [[0, 0], [1, 0], [2, 0]] },
  { id: 'sq_1x4', name: 'Bar 4', weight: 8, cells: [[0, 0], [1, 0], [2, 0], [3, 0]] },
  { id: 'sq_1x5', name: 'Bar 5', weight: 5, cells: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]] },
  { id: 'sq_2x2', name: 'Block 2×2', weight: 11, cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  {
    id: 'sq_3x3',
    name: 'Mega 3×3',
    weight: 4,
    cells: [
      [0, 0], [1, 0], [2, 0],
      [0, 1], [1, 1], [2, 1],
      [0, 2], [1, 2], [2, 2],
    ],
  },
  {
    id: 'sq_2x3',
    name: 'Rect 2×3',
    weight: 5,
    cells: [
      [0, 0], [1, 0], [2, 0],
      [0, 1], [1, 1], [2, 1],
    ],
  },
  { id: 'sq_corner', name: 'Mini Corner', weight: 10, cells: [[0, 0], [1, 0], [0, 1]] },
  { id: 'sq_L', name: 'L-Piece', weight: 9, cells: [[0, 0], [0, 1], [0, 2], [1, 2]] },
  { id: 'sq_J', name: 'J-Piece', weight: 9, cells: [[1, 0], [1, 1], [1, 2], [0, 2]] },
  { id: 'sq_bigL', name: 'Big L', weight: 6, cells: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]] },
  { id: 'sq_T', name: 'T-Piece', weight: 9, cells: [[0, 0], [1, 0], [2, 0], [1, 1]] },
  { id: 'sq_S', name: 'S-Wave', weight: 7, cells: [[1, 0], [2, 0], [0, 1], [1, 1]] },
  { id: 'sq_Z', name: 'Z-Wave', weight: 7, cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },
  { id: 'sq_diag2', name: 'Diag 2', weight: 5, cells: [[0, 0], [1, 1]] },
  { id: 'sq_diag3', name: 'Diag 3', weight: 4, cells: [[0, 0], [1, 1], [2, 2]] },
];

export const SQUARE_SHAPES = RAW_SQUARE_SHAPES.map((s) => {
  const cells = normalizeSquareCells(s.cells);
  const rotations = getAllRotations('square', cells);
  return {
    ...s,
    mode: 'square',
    cells,
    rotations,
    rotatable: rotations.length > 1,
  };
});

// ==========================================================================
// Hexagon Mode Polyhex Catalog (14 distinct connected shapes)
// ==========================================================================
const RAW_HEX_SHAPES = [
  { id: 'hex_1', name: 'Hex Gem', weight: 7, cells: [[0, 0]] },
  { id: 'hex_2', name: 'Duo Bar', weight: 10, cells: [[0, 0], [1, 0]] },
  { id: 'hex_3_bar', name: 'Tri Bar', weight: 10, cells: [[0, 0], [1, 0], [2, 0]] },
  { id: 'hex_3_tri', name: 'Tri Cluster', weight: 10, cells: [[0, 0], [1, 0], [0, 1]] },
  { id: 'hex_3_curve', name: 'Tri Curve', weight: 9, cells: [[0, 0], [1, 0], [1, 1]] },
  { id: 'hex_4_bar', name: 'Quad Bar', weight: 8, cells: [[0, 0], [1, 0], [2, 0], [3, 0]] },
  { id: 'hex_4_diamond', name: 'Diamond', weight: 9, cells: [[0, 0], [1, 0], [0, 1], [1, -1]] },
  { id: 'hex_4_hookL', name: 'Hook SE', weight: 8, cells: [[0, 0], [1, 0], [2, 0], [2, 1]] },
  { id: 'hex_4_hookR', name: 'Hook NE', weight: 8, cells: [[0, 0], [1, 0], [2, 0], [2, -1]] },
  { id: 'hex_4_pistol', name: 'Crown', weight: 7, cells: [[0, 0], [1, 0], [2, 0], [1, 1]] },
  { id: 'hex_4_arch', name: 'C-Arch', weight: 7, cells: [[0, 0], [1, 0], [1, 1], [0, 2]] },
  { id: 'hex_4_S', name: 'S-Glide', weight: 7, cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },
  { id: 'hex_4_Z', name: 'Z-Glide', weight: 7, cells: [[0, 0], [1, 0], [2, -1], [3, -1]] },
  { id: 'hex_4_Y', name: 'Y-Star', weight: 6, cells: [[0, 0], [1, 0], [0, -1], [-1, 1]] },
];

export const HEX_SHAPES = RAW_HEX_SHAPES.map((s) => {
  const cells = normalizeHexCells(s.cells);
  const rotations = getAllRotations('hex', cells);
  return {
    ...s,
    mode: 'hex',
    cells,
    rotations,
    rotatable: rotations.length > 1,
  };
});

export function getShapesForMode(mode) {
  return mode === 'hex' ? HEX_SHAPES : SQUARE_SHAPES;
}

export function createPieceFromShape(mode, shape, colorIndex, rotationStep = 0, uid = 0) {
  const rots = shape.rotations;
  const idx = ((rotationStep % rots.length) + rots.length) % rots.length;
  return {
    id: uid,
    shapeId: shape.id,
    name: shape.name,
    mode,
    color: ((colorIndex % PALETTE.length) + PALETTE.length) % PALETTE.length,
    cells: rots[idx].map(([a, b]) => [a, b]),
    rotatable: shape.rotatable,
    rotation: idx,
  };
}

export function rotatePieceObject(piece, steps = 1) {
  if (!piece || !piece.rotatable) return piece;
  const rotated = rotateCellsCW(piece.mode, piece.cells, steps);
  const maxRot = piece.mode === 'hex' ? 6 : 4;
  return {
    ...piece,
    cells: rotated,
    rotation: (((piece.rotation || 0) + steps) % maxRot + maxRot) % maxRot,
  };
}
