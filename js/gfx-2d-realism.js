/*
 * GamesPark Shared 2.5D Canvas Realism Toolkit (REQ-01..REQ-25)
 * Zero-dependency, offline ES module re-exporting ./gfx-2d.js.
 *
 * Analytical 2D two-bone IK and Verlet cloth ribbon routines adapted from
 * Game-Anything (ridge-walker, silk-lab) under the MIT License:
 * Copyright (c) 2026 Game-Anything contributors.
 */

export * from './gfx-2d.js';

import {
  getQualityProfile,
  getGlowSprite,
  drawContactShadow,
} from './gfx-2d.js';

export const MATERIAL_KINDS = Object.freeze([
  'stone',
  'brick',
  'wood',
  'bark',
  'metal',
  'wet-asphalt',
  'snow',
  'sand',
  'moss',
]);

export const SKY_PRESETS = Object.freeze([
  'sunset',
  'twilight',
  'storm',
  'noir',
  'arctic',
]);

function mulberry32(seed) {
  let a = (Number(seed) | 0) >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashInt1D(ix, seed) {
  let h = ((ix | 0) + 0x9e3779b9) | 0;
  h ^= Math.imul((seed | 0) + 0x85ebca6b, 0x27d4eb2d);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

function grad1D(ix, seed) {
  return (hashInt1D(ix, seed) / 2147483647.5) - 1;
}

function fadeQuintic(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function perlin1D(x, seed = 1337) {
  const fx = Number(x);
  if (!Number.isFinite(fx)) return 0;
  const s = (Number(seed) | 0) || 1337;
  const x0 = Math.floor(fx);
  const t = fx - x0;
  const g0 = grad1D(x0, s);
  const g1 = grad1D(x0 + 1, s);
  const u = fadeQuintic(t);
  const n0 = g0 * t;
  const n1 = g1 * (t - 1);
  return clamp(2 * (n0 + u * (n1 - n0)), -1, 1);
}

export function fbm1D(x, octaves = 4, seed = 1337, lacunarity = 2.0, gain = 0.5) {
  const fx = Number(x);
  if (!Number.isFinite(fx)) return 0;
  const count = Math.max(1, Math.min(12, Math.floor(Number(octaves) || 4)));
  const baseSeed = (Number(seed) | 0) || 1337;
  const lac = Number.isFinite(lacunarity) && lacunarity > 0 ? lacunarity : 2.0;
  const g = Number.isFinite(gain) && gain > 0 ? gain : 0.5;
  let freq = 1;
  let amp = 1;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < count; i += 1) {
    sum += amp * perlin1D(fx * freq + i * 17.31, baseSeed + i * 1013);
    norm += amp;
    freq *= lac;
    amp *= g;
  }
  return norm > 0 ? clamp(sum / norm, -1, 1) : 0;
}

export function poissonScatter1D(minX, maxX, minDist, seed = 1337) {
  const lo = Number(minX);
  const hi = Number(maxX);
  const spacing = Number(minDist);
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || !Number.isFinite(spacing)) return [];
  if (hi <= lo || spacing <= 0) return [];
  const rand = mulberry32(seed);
  const points = [];
  let cursor = lo + rand() * Math.min(spacing * 0.75, hi - lo);
  while (cursor <= hi) {
    points.push(cursor);
    cursor += spacing * (1 + rand() * 0.85);
  }
  return points;
}

const tileCanvasCache = new Map();
const contextPatternCache = new WeakMap();

function drawBeveledRect(tctx, x, y, w, h, topRim, bottomShadow) {
  tctx.fillStyle = topRim;
  tctx.fillRect(x, y, w, 1.5);
  tctx.fillRect(x, y, 1.5, h);
  tctx.fillStyle = bottomShadow;
  tctx.fillRect(x, y + h - 1.5, w, 1.5);
  tctx.fillRect(x + w - 1.5, y, 1.5, h);
}

function buildMaterialTile(kind, size = 128) {
  const normalized = MATERIAL_KINDS.includes(kind) ? kind : 'stone';
  const key = `${normalized}|${size}`;
  if (tileCanvasCache.has(key)) return tileCanvasCache.get(key);
  if (tileCanvasCache.size >= 48) {
    const oldest = tileCanvasCache.keys().next().value;
    if (oldest !== undefined) tileCanvasCache.delete(oldest);
  }

  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const tctx = tile.getContext('2d');
  if (!tctx) return tile;

  const seed = normalized.split('').reduce((acc, ch) => (Math.imul(acc, 31) + ch.charCodeAt(0)) | 0, 7919);
  const rand = mulberry32(seed);

  if (normalized === 'stone') {
    tctx.fillStyle = '#383f4a';
    tctx.fillRect(0, 0, size, size);
    const rows = 4;
    const rowH = size / rows;
    for (let r = 0; r < rows; r += 1) {
      const y = r * rowH;
      const cols = r % 2 === 0 ? 3 : 4;
      const colW = size / cols;
      const shift = (r % 2) * (colW * 0.45);
      for (let c = -1; c <= cols; c += 1) {
        const bx = c * colW + shift;
        const bw = colW;
        const shade = Math.floor((rand() - 0.5) * 26);
        const cr = clamp(82 + shade, 44, 130);
        const cg = clamp(90 + shade, 48, 136);
        const cb = clamp(102 + shade, 56, 148);
        tctx.fillStyle = `rgb(${cr},${cg},${cb})`;
        tctx.fillRect(bx + 2, y + 2, bw - 4, rowH - 4);
        drawBeveledRect(
          tctx,
          bx + 2,
          y + 2,
          bw - 4,
          rowH - 4,
          'rgba(220,235,255,0.22)',
          'rgba(8,12,20,0.44)'
        );
      }
      tctx.fillStyle = 'rgba(12,16,24,0.68)';
      tctx.fillRect(0, y, size, 2);
    }
    for (let i = 0; i < 340; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      tctx.fillStyle = rand() > 0.5 ? 'rgba(235,245,255,0.09)' : 'rgba(6,10,16,0.18)';
      tctx.fillRect(x, y, 2, 2);
    }
  } else if (normalized === 'brick') {
    tctx.fillStyle = '#3c3432';
    tctx.fillRect(0, 0, size, size);
    const rows = 8;
    const cols = 4;
    const bh = size / rows;
    const bw = size / cols;
    for (let r = 0; r < rows; r += 1) {
      const offset = (r % 2) * (bw * 0.5);
      for (let c = -1; c <= cols; c += 1) {
        const bx = c * bw + offset;
        const by = r * bh;
        const v = Math.floor((rand() - 0.5) * 32);
        const cr = clamp(146 + v, 96, 186);
        const cg = clamp(66 + Math.floor(v * 0.5), 42, 102);
        const cb = clamp(50 + Math.floor(v * 0.4), 32, 82);
        tctx.fillStyle = `rgb(${cr},${cg},${cb})`;
        tctx.fillRect(bx + 1.5, by + 1.5, bw - 3, bh - 3);
        drawBeveledRect(
          tctx,
          bx + 1.5,
          by + 1.5,
          bw - 3,
          bh - 3,
          'rgba(255,216,184,0.22)',
          'rgba(24,10,8,0.42)'
        );
      }
      tctx.fillStyle = 'rgba(28,24,24,0.72)';
      tctx.fillRect(0, r * bh, size, 1.5);
    }
    for (let i = 0; i < 240; i += 1) {
      tctx.fillStyle = rand() > 0.5 ? 'rgba(255,230,205,0.06)' : 'rgba(18,10,8,0.16)';
      tctx.fillRect(rand() * size, rand() * size, 2, 1.5);
    }
  } else if (normalized === 'wood') {
    tctx.fillStyle = '#5a3a22';
    tctx.fillRect(0, 0, size, size);
    const planks = 4;
    const ph = size / planks;
    for (let p = 0; p < planks; p += 1) {
      const py = p * ph;
      const tone = Math.floor((rand() - 0.5) * 20);
      tctx.fillStyle = `rgb(${112 + tone},${72 + Math.floor(tone * 0.7)},${42 + Math.floor(tone * 0.5)})`;
      tctx.fillRect(0, py + 1, size, ph - 2);
      for (let g = 0; g < 14; g += 1) {
        const gy = py + 2 + (g / 14) * (ph - 4);
        tctx.strokeStyle = g % 2 === 0 ? 'rgba(54,28,12,0.24)' : 'rgba(210,158,104,0.14)';
        tctx.lineWidth = 1;
        tctx.beginPath();
        tctx.moveTo(0, gy);
        for (let x = 0; x <= size; x += 16) {
          tctx.lineTo(x, gy + Math.sin(x * 0.08 + p * 2.1 + g) * 1.4);
        }
        tctx.stroke();
      }
      tctx.fillStyle = 'rgba(255,214,162,0.18)';
      tctx.fillRect(0, py + 1, size, 1.5);
      tctx.fillStyle = 'rgba(22,12,6,0.58)';
      tctx.fillRect(0, py + ph - 1.5, size, 2);
    }
    const knotX = 34 + rand() * 58;
    const knotY = 18 + rand() * 88;
    tctx.strokeStyle = 'rgba(38,20,10,0.42)';
    tctx.lineWidth = 1.4;
    tctx.beginPath();
    tctx.ellipse(knotX, knotY, 7, 3.5, 0.1, 0, Math.PI * 2);
    tctx.stroke();
  } else if (normalized === 'bark') {
    tctx.fillStyle = '#332419';
    tctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 42; i += 1) {
      const rx = (i / 42) * size + (rand() - 0.5) * 4;
      const rw = 2 + rand() * 5;
      tctx.fillStyle = i % 3 === 0 ? 'rgba(84,62,44,0.68)' : 'rgba(20,13,9,0.62)';
      tctx.fillRect(rx, 0, rw, size);
      tctx.fillStyle = 'rgba(182,148,112,0.18)';
      tctx.fillRect(rx, 0, 1.2, size);
      tctx.fillStyle = 'rgba(8,5,3,0.45)';
      tctx.fillRect(rx + rw - 1, 0, 1.2, size);
    }
    for (let f = 0; f < 18; f += 1) {
      const fx = rand() * size;
      const fy = rand() * size;
      tctx.strokeStyle = 'rgba(12,8,5,0.6)';
      tctx.lineWidth = 1.2;
      tctx.beginPath();
      tctx.moveTo(fx, fy);
      tctx.lineTo(fx + (rand() - 0.5) * 6, fy + 16 + rand() * 26);
      tctx.stroke();
    }
    for (let m = 0; m < 8; m += 1) {
      tctx.fillStyle = 'rgba(54,96,46,0.28)';
      tctx.fillRect(rand() * size, rand() * size, 6 + rand() * 14, 10 + rand() * 18);
    }
  } else if (normalized === 'metal') {
    const grad = tctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#5a6676');
    grad.addColorStop(0.45, '#424c5a');
    grad.addColorStop(0.55, '#647284');
    grad.addColorStop(1, '#39424f');
    tctx.fillStyle = grad;
    tctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 2) {
      tctx.fillStyle = rand() > 0.5 ? 'rgba(230,242,255,0.06)' : 'rgba(10,16,24,0.09)';
      tctx.fillRect(0, y, size, 1);
    }
    drawBeveledRect(tctx, 1, 1, size - 2, size - 2, 'rgba(225,240,255,0.28)', 'rgba(8,12,20,0.48)');
    const rivets = [
      [10, 10],
      [size - 10, 10],
      [10, size - 10],
      [size - 10, size - 10],
    ];
    for (let i = 0; i < rivets.length; i += 1) {
      const [rx, ry] = rivets[i];
      tctx.fillStyle = 'rgba(6,10,18,0.55)';
      tctx.beginPath();
      tctx.arc(rx + 1, ry + 1, 3.2, 0, Math.PI * 2);
      tctx.fill();
      tctx.fillStyle = '#738296';
      tctx.beginPath();
      tctx.arc(rx, ry, 3, 0, Math.PI * 2);
      tctx.fill();
      tctx.fillStyle = 'rgba(240,248,255,0.75)';
      tctx.beginPath();
      tctx.arc(rx - 1, ry - 1, 1.1, 0, Math.PI * 2);
      tctx.fill();
    }
    for (let s = 0; s < 16; s += 1) {
      const sx = rand() * size;
      const sy = rand() * size;
      const ang = (rand() - 0.5) * 0.5;
      const len = 10 + rand() * 24;
      tctx.strokeStyle = 'rgba(220,236,255,0.16)';
      tctx.lineWidth = 1;
      tctx.beginPath();
      tctx.moveTo(sx, sy);
      tctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
      tctx.stroke();
    }
  } else if (normalized === 'wet-asphalt') {
    tctx.fillStyle = '#1b202a';
    tctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 480; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      tctx.fillStyle = rand() > 0.45 ? 'rgba(138,176,225,0.1)' : 'rgba(4,6,10,0.28)';
      tctx.fillRect(x, y, 2, 2);
    }
    tctx.fillStyle = 'rgba(108,168,236,0.08)';
    tctx.fillRect(size * 0.16, 0, size * 0.14, size);
    tctx.fillRect(size * 0.7, 0, size * 0.14, size);
    for (let c = 0; c < 4; c += 1) {
      let cx = rand() * size;
      let cy = rand() * size;
      tctx.strokeStyle = 'rgba(4,6,12,0.72)';
      tctx.lineWidth = 1.4;
      tctx.beginPath();
      tctx.moveTo(cx, cy);
      for (let k = 0; k < 4; k += 1) {
        cx += (rand() - 0.5) * 24;
        cy += 8 + rand() * 18;
        tctx.lineTo(cx, cy);
      }
      tctx.stroke();
      tctx.strokeStyle = 'rgba(165,212,255,0.14)';
      tctx.lineWidth = 0.8;
      tctx.stroke();
    }
    const px = size * 0.5;
    const py = size * 0.54;
    const pg = tctx.createRadialGradient(px, py, 3, px, py, size * 0.28);
    pg.addColorStop(0, 'rgba(92,158,232,0.2)');
    pg.addColorStop(0.7, 'rgba(22,42,74,0.12)');
    pg.addColorStop(1, 'rgba(0,0,0,0)');
    tctx.fillStyle = pg;
    tctx.fillRect(0, 0, size, size);
  } else if (normalized === 'snow') {
    const grad = tctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, '#eef6ff');
    grad.addColorStop(0.55, '#dceaf8');
    grad.addColorStop(1, '#c8dcee');
    tctx.fillStyle = grad;
    tctx.fillRect(0, 0, size, size);
    for (let d = 0; d < 6; d += 1) {
      const dy = (d / 6) * size + 10;
      tctx.strokeStyle = 'rgba(130,164,204,0.26)';
      tctx.lineWidth = 4;
      tctx.beginPath();
      tctx.moveTo(0, dy);
      for (let x = 0; x <= size; x += 16) {
        tctx.lineTo(x, dy + Math.sin(x * 0.05 + d * 1.6) * 4);
      }
      tctx.stroke();
      tctx.strokeStyle = 'rgba(255,255,255,0.72)';
      tctx.lineWidth = 1.6;
      tctx.beginPath();
      tctx.moveTo(0, dy - 2.2);
      for (let x = 0; x <= size; x += 16) {
        tctx.lineTo(x, dy - 2.2 + Math.sin(x * 0.05 + d * 1.6) * 4);
      }
      tctx.stroke();
    }
    for (let s = 0; s < 55; s += 1) {
      tctx.fillStyle = rand() > 0.3 ? 'rgba(255,255,255,0.85)' : 'rgba(165,214,255,0.65)';
      tctx.fillRect(rand() * size, rand() * size, 1.5, 1.5);
    }
  } else if (normalized === 'sand') {
    tctx.fillStyle = '#c9a36a';
    tctx.fillRect(0, 0, size, size);
    for (let r = 0; r < 8; r += 1) {
      const ry = (r / 8) * size + 6;
      tctx.strokeStyle = 'rgba(128,88,42,0.3)';
      tctx.lineWidth = 4.5;
      tctx.beginPath();
      tctx.moveTo(0, ry + 2);
      for (let x = 0; x <= size; x += 16) {
        tctx.lineTo(x, ry + 2 + Math.sin(x * 0.05 + r * 1.4) * 3.5);
      }
      tctx.stroke();
      tctx.strokeStyle = 'rgba(255,232,182,0.44)';
      tctx.lineWidth = 1.8;
      tctx.beginPath();
      tctx.moveTo(0, ry - 1.5);
      for (let x = 0; x <= size; x += 16) {
        tctx.lineTo(x, ry - 1.5 + Math.sin(x * 0.05 + r * 1.4) * 3.5);
      }
      tctx.stroke();
    }
    for (let i = 0; i < 360; i += 1) {
      tctx.fillStyle = rand() > 0.5 ? 'rgba(255,238,195,0.18)' : 'rgba(110,76,36,0.18)';
      tctx.fillRect(rand() * size, rand() * size, 1.5, 1.5);
    }
  } else if (normalized === 'moss') {
    tctx.fillStyle = '#244122';
    tctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 64; i += 1) {
      const mx = rand() * size;
      const my = rand() * size;
      const mr = 5 + rand() * 11;
      tctx.fillStyle = 'rgba(10,20,10,0.42)';
      tctx.beginPath();
      tctx.arc(mx + 1.5, my + 2, mr, 0, Math.PI * 2);
      tctx.fill();
      const tone = Math.floor(rand() * 34);
      tctx.fillStyle = `rgb(${38 + Math.floor(tone * 0.6)},${86 + tone},${34 + Math.floor(tone * 0.4)})`;
      tctx.beginPath();
      tctx.arc(mx, my, mr, 0, Math.PI * 2);
      tctx.fill();
      tctx.fillStyle = 'rgba(168,236,118,0.22)';
      tctx.beginPath();
      tctx.arc(mx - mr * 0.25, my - mr * 0.28, mr * 0.52, 0, Math.PI * 2);
      tctx.fill();
    }
    for (let d = 0; d < 24; d += 1) {
      tctx.fillStyle = 'rgba(220,255,212,0.52)';
      tctx.fillRect(rand() * size, rand() * size, 1.5, 1.5);
    }
  }

  tileCanvasCache.set(key, tile);
  return tile;
}

export function createMaterialPattern(ctx, kind = 'stone', opts = {}) {
  if (!ctx || typeof ctx.createPattern !== 'function' || typeof document === 'undefined') {
    return null;
  }
  const size = Math.max(32, Math.min(256, Math.floor(Number(opts.size) || 128)));
  const normalized = MATERIAL_KINDS.includes(kind) ? kind : 'stone';
  const key = `${normalized}|${size}`;
  let perCtx = contextPatternCache.get(ctx);
  if (!perCtx) {
    perCtx = new Map();
    contextPatternCache.set(ctx, perCtx);
  }
  if (perCtx.has(key)) return perCtx.get(key);
  const tile = buildMaterialTile(normalized, size);
  const pat = ctx.createPattern(tile, 'repeat');
  if (pat) perCtx.set(key, pat);
  return pat;
}

const MOUNTAIN_PALETTES = {
  alpine: {
    peak: ['#e4eef8', '#b8cde0', '#96adc2'],
    rock: ['#5c6d82', '#475569', '#334155'],
    valley: ['#365842', '#284934', '#1d3828'],
    haze: 'rgba(176,204,232,0.55)',
    rim: 'rgba(240,248,255,0.42)',
    shadow: 'rgba(14,24,42,0.34)',
  },
  sunset: {
    peak: ['#ffd3a8', '#e59a7a', '#b66f68'],
    rock: ['#6e485c', '#54354a', '#3b2538'],
    valley: ['#3d3340', '#2b2633', '#1c1a26'],
    haze: 'rgba(255,154,104,0.46)',
    rim: 'rgba(255,216,158,0.46)',
    shadow: 'rgba(26,12,28,0.38)',
  },
  twilight: {
    peak: ['#9fb4dc', '#7689b8', '#566796'],
    rock: ['#444e78', '#333b60', '#242a48'],
    valley: ['#222c46', '#182038', '#101628'],
    haze: 'rgba(128,144,210,0.42)',
    rim: 'rgba(196,214,255,0.32)',
    shadow: 'rgba(8,12,28,0.42)',
  },
  storm: {
    peak: ['#8da4b4', '#6d8292', '#526574'],
    rock: ['#3f505c', '#303f4a', '#23303a'],
    valley: ['#223632', '#192a27', '#111e1d'],
    haze: 'rgba(118,146,164,0.48)',
    rim: 'rgba(186,212,226,0.26)',
    shadow: 'rgba(8,16,22,0.45)',
  },
  noir: {
    peak: ['#64748b', '#475569', '#334155'],
    rock: ['#273242', '#1d2634', '#141c28'],
    valley: ['#141a24', '#0e131b', '#080c12'],
    haze: 'rgba(82,118,156,0.36)',
    rim: 'rgba(148,196,238,0.28)',
    shadow: 'rgba(2,5,10,0.52)',
  },
  arctic: {
    peak: ['#f4faff', '#d8ecfc', '#b6d8f2'],
    rock: ['#6c8eaa', '#4f718f', '#385774'],
    valley: ['#456982', '#33546c', '#243f55'],
    haze: 'rgba(182,226,255,0.5)',
    rim: 'rgba(255,255,255,0.52)',
    shadow: 'rgba(16,38,64,0.34)',
  },
};

let mountainSampleBuf = new Float32Array(256);

function ensureSampleBuf(count) {
  if (mountainSampleBuf.length < count) {
    mountainSampleBuf = new Float32Array(Math.max(count, mountainSampleBuf.length * 2));
  }
  return mountainSampleBuf;
}

export function drawPerlinSplatMountains(ctx, w, h, scrollX = 0, opts = {}) {
  if (!ctx || w <= 0 || h <= 0) return;
  const prof = getQualityProfile();
  const isEco = prof.tier === 'eco';
  const presetKey = opts.theme || opts.preset || 'alpine';
  const palette = MOUNTAIN_PALETTES[presetKey] || MOUNTAIN_PALETTES.alpine;
  const requestedLayers = Math.max(1, Math.min(4, Math.floor(Number(opts.layers) || 3)));
  const layerCount = isEco ? Math.min(2, requestedLayers) : requestedLayers;
  const baseHorizon = opts.horizonY !== undefined ? Number(opts.horizonY) : h * 0.74;
  const maxHeight = opts.maxHeight !== undefined ? Number(opts.maxHeight) : h * 0.42;
  const seed = (Number(opts.seed) | 0) || 404;
  const step = Math.max(4, Math.floor(Number(opts.step) || (isEco ? 14 : prof.tier === 'medium' ? 10 : 7)));
  const snowLine = opts.snowLine !== undefined ? clamp(Number(opts.snowLine), 0.25, 0.9) : 0.62;
  const cliffSlope = opts.cliffSlope !== undefined ? Number(opts.cliffSlope) : 0.42;
  const hazeStrength = opts.hazeStrength !== undefined ? clamp(Number(opts.hazeStrength), 0, 1) : 0.62;
  const parallaxFactors = Array.isArray(opts.parallaxFactors)
    ? opts.parallaxFactors
    : [0.12, 0.28, 0.5, 0.74];

  const cols = Math.ceil(w / step) + 2;
  const heights = ensureSampleBuf(cols);

  ctx.save();
  for (let li = 0; li < layerCount; li += 1) {
    const depth = layerCount === 1 ? 1 : li / (layerCount - 1);
    const parallax = parallaxFactors[li] !== undefined ? parallaxFactors[li] : 0.14 + depth * 0.44;
    const layerBaseY = baseHorizon + (depth - 0.35) * h * 0.12;
    const layerAmp = maxHeight * lerp(1.0, 0.56, depth);
    const freq = lerp(0.0022, 0.0046, depth);
    const octaves = isEco ? 3 : 4;
    const layerSeed = seed + li * 733;
    const palIdx = Math.min(2, li);

    let minY = layerBaseY;
    for (let i = 0; i < cols; i += 1) {
      const x = i * step;
      const wx = (x + scrollX * parallax) * freq;
      const baseN = fbm1D(wx, octaves, layerSeed);
      const ridge = 1 - Math.abs(perlin1D(wx * 1.45 + 9.2, layerSeed + 97));
      const elev = clamp(0.18 + (baseN * 0.5 + 0.5) * 0.46 + ridge * ridge * 0.44, 0.04, 1.0);
      const py = layerBaseY - elev * layerAmp;
      heights[i] = py;
      if (py < minY) minY = py;
    }

    const peakColor = opts.peakColor || palette.peak[palIdx];
    const rockColor = opts.rockColor || palette.rock[palIdx];
    const valleyColor = opts.valleyColor || palette.valley[palIdx];

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, heights[0]);
    for (let i = 1; i < cols; i += 1) {
      ctx.lineTo(i * step, heights[i]);
    }
    ctx.lineTo(w, h);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, minY, 0, Math.min(h, layerBaseY + h * 0.14));
    grad.addColorStop(0, peakColor);
    grad.addColorStop(clamp(1 - snowLine, 0.12, 0.48), rockColor);
    grad.addColorStop(0.76, rockColor);
    grad.addColorStop(1, valleyColor);
    ctx.fillStyle = grad;
    ctx.fill();

    if (!isEco) {
      ctx.clip();
      const snowThresholdY = layerBaseY - layerAmp * snowLine;
      ctx.fillStyle = palette.shadow;
      ctx.beginPath();
      for (let i = 1; i < cols; i += 1) {
        const slope = (heights[i] - heights[i - 1]) / step;
        if (slope > cliffSlope) {
          const x0 = (i - 1) * step;
          const x1 = i * step;
          ctx.moveTo(x0, heights[i - 1]);
          ctx.lineTo(x1, heights[i]);
          ctx.lineTo(x1 + step * 1.6, Math.min(h, heights[i] + layerAmp * 0.42));
          ctx.lineTo(x0 + step * 0.6, Math.min(h, heights[i - 1] + layerAmp * 0.36));
          ctx.closePath();
        }
      }
      ctx.fill();

      ctx.strokeStyle = palette.rim;
      ctx.lineWidth = lerp(1.2, 2.2, depth);
      ctx.beginPath();
      let penDown = false;
      for (let i = 1; i < cols; i += 1) {
        const y0 = heights[i - 1];
        const y1 = heights[i];
        const slope = (y1 - y0) / step;
        if (y1 <= snowThresholdY && slope < 0.15) {
          if (!penDown) {
            ctx.moveTo((i - 1) * step, y0 + 1);
            penDown = true;
          }
          ctx.lineTo(i * step, y1 + 1);
        } else {
          penDown = false;
        }
      }
      ctx.stroke();
    }
    ctx.restore();

    if (hazeStrength > 0.02) {
      const hazeTop = layerBaseY - layerAmp * 0.34;
      const hazeBot = Math.min(h, layerBaseY + h * 0.12);
      const hazeAlpha = hazeStrength * lerp(0.72, 0.24, depth);
      const hg = ctx.createLinearGradient(0, hazeTop, 0, hazeBot);
      hg.addColorStop(0, 'rgba(0,0,0,0)');
      hg.addColorStop(1, opts.hazeColor || palette.haze);
      ctx.save();
      ctx.globalAlpha = hazeAlpha;
      ctx.fillStyle = hg;
      ctx.fillRect(0, hazeTop, w, Math.max(1, hazeBot - hazeTop));
      ctx.restore();
    }
  }
  ctx.restore();
}

const SKY_CONFIGS = {
  sunset: {
    stops: [
      [0, '#121b46'],
      [0.34, '#3a2d6b'],
      [0.64, '#b84b58'],
      [0.86, '#f28e48'],
      [1, '#ffd285'],
    ],
    sunX: 0.72,
    sunY: 0.56,
    sunR: 0.048,
    sunCore: '#fff6d6',
    mieInner: 'rgba(255,204,112,0.58)',
    mieOuter: 'rgba(255,112,64,0.22)',
    cloudTop: 'rgba(255,212,158,0.68)',
    cloudMid: 'rgba(196,104,118,0.44)',
    cloudBase: 'rgba(64,38,76,0.48)',
    rayColor: 'rgba(255,214,140,0.46)',
    stars: 0.18,
    aurora: false,
  },
  twilight: {
    stops: [
      [0, '#070b22'],
      [0.38, '#171d48'],
      [0.72, '#3d2c68'],
      [0.9, '#854672'],
      [1, '#d67872'],
    ],
    sunX: 0.28,
    sunY: 0.26,
    sunR: 0.032,
    sunCore: '#e8f1ff',
    mieInner: 'rgba(164,196,255,0.42)',
    mieOuter: 'rgba(138,104,218,0.18)',
    cloudTop: 'rgba(198,162,216,0.44)',
    cloudMid: 'rgba(84,66,126,0.42)',
    cloudBase: 'rgba(28,24,56,0.52)',
    rayColor: 'rgba(176,196,255,0.26)',
    stars: 0.72,
    aurora: false,
  },
  storm: {
    stops: [
      [0, '#0c1620'],
      [0.36, '#1b2c3a'],
      [0.7, '#314656'],
      [0.92, '#4a606e'],
      [1, '#687e88'],
    ],
    sunX: 0.62,
    sunY: 0.28,
    sunR: 0.036,
    sunCore: 'rgba(210,232,245,0.65)',
    mieInner: 'rgba(156,194,214,0.34)',
    mieOuter: 'rgba(92,126,148,0.16)',
    cloudTop: 'rgba(146,174,192,0.52)',
    cloudMid: 'rgba(64,84,102,0.62)',
    cloudBase: 'rgba(26,38,48,0.72)',
    rayColor: 'rgba(182,216,235,0.24)',
    stars: 0,
    aurora: false,
  },
  noir: {
    stops: [
      [0, '#04060c'],
      [0.42, '#0b1220'],
      [0.78, '#172538'],
      [1, '#294058'],
    ],
    sunX: 0.78,
    sunY: 0.22,
    sunR: 0.03,
    sunCore: '#dbeafe',
    mieInner: 'rgba(148,196,248,0.36)',
    mieOuter: 'rgba(56,130,204,0.14)',
    cloudTop: 'rgba(128,162,196,0.32)',
    cloudMid: 'rgba(42,58,82,0.46)',
    cloudBase: 'rgba(12,18,28,0.62)',
    rayColor: 'rgba(164,210,255,0.22)',
    stars: 0.55,
    aurora: false,
  },
  arctic: {
    stops: [
      [0, '#081834'],
      [0.34, '#143860'],
      [0.68, '#3d7da4'],
      [0.88, '#8ec7de'],
      [1, '#d8ecf6'],
    ],
    sunX: 0.34,
    sunY: 0.42,
    sunR: 0.038,
    sunCore: '#f6fbff',
    mieInner: 'rgba(196,238,255,0.52)',
    mieOuter: 'rgba(112,202,240,0.2)',
    cloudTop: 'rgba(242,250,255,0.66)',
    cloudMid: 'rgba(164,206,232,0.44)',
    cloudBase: 'rgba(72,112,146,0.4)',
    rayColor: 'rgba(210,244,255,0.36)',
    stars: 0.42,
    aurora: true,
  },
};

export function drawGodRays(ctx, w, h, sunX, sunY, opts = {}) {
  if (!ctx || w <= 0 || h <= 0) return;
  const prof = getQualityProfile();
  if (!prof.volumetricCones && !opts.force) return;
  const time = Number(opts.time) || 0;
  const count = Math.max(2, Math.round((Number(opts.count) || 5) * (prof.tier === 'medium' ? 0.7 : 1)));
  const color = opts.color || 'rgba(255,222,158,0.42)';
  const baseAlpha = opts.alpha !== undefined ? clamp(Number(opts.alpha), 0, 1) : 0.24;
  const rayLen = Number(opts.length) || Math.hypot(w, h) * 0.92;
  const baseAngle = opts.angle !== undefined ? Number(opts.angle) : Math.PI * 0.56;
  const spread = opts.spread !== undefined ? Number(opts.spread) : 0.95;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < count; i += 1) {
    const frac = count === 1 ? 0.5 : i / (count - 1);
    const sway = Math.sin(time * 0.42 + i * 1.9) * 0.045;
    const ang = baseAngle + (frac - 0.5) * spread + sway;
    const widthEnd = (0.045 + 0.035 * ((i * 7) % 3)) * Math.max(w, h);
    const widthStart = widthEnd * 0.14;
    const shimmer = 0.68 + 0.32 * Math.sin(time * 0.85 + i * 2.3);
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const nx = -dy;
    const ny = dx;
    const ex = sunX + dx * rayLen;
    const ey = sunY + dy * rayLen;

    const grad = ctx.createLinearGradient(sunX, sunY, ex, ey);
    grad.addColorStop(0, color);
    grad.addColorStop(0.55, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.globalAlpha = baseAlpha * shimmer;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(sunX + nx * widthStart, sunY + ny * widthStart);
    ctx.lineTo(ex + nx * widthEnd, ey + ny * widthEnd);
    ctx.lineTo(ex - nx * widthEnd, ey - ny * widthEnd);
    ctx.lineTo(sunX - nx * widthStart, sunY - ny * widthStart);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawVolumetricCloudBank(ctx, w, h, cfg, time, isEco) {
  const bankCount = isEco ? 4 : 7;
  const speed = 10;
  for (let i = 0; i < bankCount; i += 1) {
    const h1 = hashInt1D(i * 19 + 3, 911) / 4294967296;
    const h2 = hashInt1D(i * 37 + 11, 911) / 4294967296;
    const depth = (i % 2 === 0 ? 0.55 : 1.0);
    const span = w + 320;
    const cx = (((h1 * span + time * speed * depth) % span) + span) % span - 160;
    const cy = h * (0.14 + h2 * 0.34);
    const cw = (110 + h1 * 120) * (0.75 + depth * 0.35);
    const ch = cw * (0.24 + h2 * 0.09);

    ctx.save();
    ctx.fillStyle = cfg.cloudBase;
    ctx.beginPath();
    ctx.ellipse(cx, cy + ch * 0.2, cw * 0.52, ch * 0.42, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - cw * 0.26, cy + ch * 0.24, cw * 0.34, ch * 0.34, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + cw * 0.28, cy + ch * 0.22, cw * 0.32, ch * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = cfg.cloudMid;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw * 0.48, ch * 0.46, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - cw * 0.24, cy + ch * 0.06, cw * 0.32, ch * 0.38, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + cw * 0.24, cy + ch * 0.04, cw * 0.3, ch * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = cfg.cloudTop;
    ctx.beginPath();
    ctx.ellipse(cx - cw * 0.04, cy - ch * 0.16, cw * 0.38, ch * 0.28, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + cw * 0.18, cy - ch * 0.1, cw * 0.22, ch * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawAtmosphericSky(ctx, w, h, preset = 'sunset', time = 0, opts = {}) {
  if (!ctx || w <= 0 || h <= 0) return;
  const prof = getQualityProfile();
  const isEco = prof.tier === 'eco';
  const key = SKY_CONFIGS[preset] ? preset : 'sunset';
  const cfg = SKY_CONFIGS[key];
  const t = Number(time) || 0;

  ctx.save();
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
  for (let i = 0; i < cfg.stops.length; i += 1) {
    skyGrad.addColorStop(cfg.stops[i][0], cfg.stops[i][1]);
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  if (cfg.stars > 0 && opts.stars !== false) {
    const starCount = Math.round((isEco ? 24 : 58) * cfg.stars);
    for (let i = 0; i < starCount; i += 1) {
      const sx = (hashInt1D(i * 13 + 1, 517) / 4294967296) * w;
      const sy = (hashInt1D(i * 29 + 7, 517) / 4294967296) * h * 0.56;
      const twinkle = 0.45 + 0.55 * Math.sin(t * 2.2 + i * 1.73);
      const sz = i % 5 === 0 ? 2 : 1.2;
      ctx.fillStyle = `rgba(225,240,255,${(twinkle * cfg.stars).toFixed(2)})`;
      ctx.fillRect(sx, sy, sz, sz);
    }
  }

  if (cfg.aurora && !isEco && opts.aurora !== false) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let band = 0; band < 2; band += 1) {
      const ag = ctx.createLinearGradient(0, h * 0.06, 0, h * 0.42);
      ag.addColorStop(0, 'rgba(30,230,170,0)');
      ag.addColorStop(0.45, band === 0 ? 'rgba(34,235,175,0.22)' : 'rgba(130,96,245,0.16)');
      ag.addColorStop(1, 'rgba(30,230,170,0)');
      ctx.fillStyle = ag;
      ctx.beginPath();
      const baseY = h * (0.16 + band * 0.07);
      ctx.moveTo(0, baseY + 50);
      for (let x = 0; x <= w; x += 28) {
        const wave = Math.sin(x * 0.008 + t * (0.45 + band * 0.2) + band * 2.1) * 24;
        ctx.lineTo(x, baseY + wave);
      }
      ctx.lineTo(w, baseY + 70);
      ctx.lineTo(0, baseY + 70);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  const sunX = opts.sunX !== undefined ? Number(opts.sunX) : w * cfg.sunX;
  const sunY = opts.sunY !== undefined ? Number(opts.sunY) : h * cfg.sunY;
  const sunR = Math.max(10, Math.min(w, h) * (Number(opts.sunScale) || cfg.sunR));

  const mieOuterR = sunR * 9.5;
  const mieGrad = ctx.createRadialGradient(sunX, sunY, sunR * 0.3, sunX, sunY, mieOuterR);
  mieGrad.addColorStop(0, cfg.mieInner);
  mieGrad.addColorStop(0.32, cfg.mieOuter);
  mieGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = mieGrad;
  ctx.fillRect(sunX - mieOuterR, sunY - mieOuterR, mieOuterR * 2, mieOuterR * 2);

  ctx.fillStyle = cfg.sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (opts.clouds !== false) {
    drawVolumetricCloudBank(ctx, w, h, cfg, t, isEco);
  }

  if (opts.godRays !== false) {
    drawGodRays(ctx, w, h, sunX, sunY, {
      time: t,
      color: opts.rayColor || cfg.rayColor,
      alpha: opts.rayAlpha !== undefined ? opts.rayAlpha : 0.22,
      count: opts.rayCount || 5,
      angle: opts.rayAngle !== undefined ? opts.rayAngle : Math.atan2(h * 0.85 - sunY, w * 0.5 - sunX),
      spread: opts.raySpread || 0.82,
    });
  }

  ctx.restore();
}

export function drawWindFoliage(ctx, items, time = 0, windStrength = 1) {
  if (!ctx || !Array.isArray(items) || items.length === 0) return;
  const prof = getQualityProfile();
  const isEco = prof.tier === 'eco';
  const t = Number(time) || 0;
  const wind = Number.isFinite(windStrength) ? windStrength : 1;

  ctx.save();
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (!item) continue;
    const x = Number(item.x) || 0;
    const y = Number(item.y) || 0;
    const type = item.type || 'grass';
    const height = Math.max(8, Number(item.height) || (type === 'tree' ? 96 : type === 'banner' ? 72 : 34));
    const phase = Number(item.phase) || (x * 0.017 + i * 0.91);
    const stiffness = Math.max(0.2, Number(item.stiffness) || 1);
    const gust =
      (Math.sin(t * 2.1 + phase) + 0.45 * Math.sin(t * 4.6 + phase * 1.8) + 0.2 * Math.cos(t * 0.9 + x * 0.005)) *
      wind;
    const sway = (gust * height * 0.14) / stiffness;

    if (type === 'grass') {
      const blades = isEco ? 3 : Math.max(3, Math.min(9, Math.floor(Number(item.blades) || 5)));
      const spread = Number(item.width) || height * 0.5;
      const baseColor = item.color || '#2e6b3b';
      const tipColor = item.accentColor || '#68b65c';
      if (!isEco) drawContactShadow(ctx, x, y + 1, spread * 0.55, 3, 0.26);
      ctx.lineCap = 'round';
      for (let b = 0; b < blades; b += 1) {
        const frac = blades === 1 ? 0 : (b / (blades - 1)) * 2 - 1;
        const bx = x + frac * spread * 0.45;
        const bh = height * (0.72 + 0.28 * (1 - Math.abs(frac) * 0.6));
        const bSway = sway * (0.85 + b * 0.08) + frac * spread * 0.22;
        ctx.strokeStyle = b % 2 === 0 ? baseColor : tipColor;
        ctx.lineWidth = Math.max(1.4, bh * 0.075);
        ctx.beginPath();
        ctx.moveTo(bx, y);
        ctx.quadraticCurveTo(bx + bSway * 0.42, y - bh * 0.56, bx + bSway, y - bh);
        ctx.stroke();
      }
    } else if (type === 'reed') {
      const stems = isEco ? 2 : Math.max(2, Math.min(6, Math.floor(Number(item.blades) || 4)));
      const spread = Number(item.width) || height * 0.35;
      const stemColor = item.color || '#3e7346';
      const headColor = item.accentColor || '#5c3a21';
      ctx.lineCap = 'round';
      for (let s = 0; s < stems; s += 1) {
        const frac = stems === 1 ? 0 : (s / (stems - 1)) * 2 - 1;
        const bx = x + frac * spread * 0.5;
        const sh = height * (0.8 + (s % 2) * 0.2);
        const sSway = sway * 1.15 + frac * 6;
        const tipX = bx + sSway;
        const tipY = y - sh;
        ctx.strokeStyle = stemColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx, y);
        ctx.quadraticCurveTo(bx + sSway * 0.36, y - sh * 0.55, tipX, tipY);
        ctx.stroke();
        if (s % 2 === 0) {
          ctx.strokeStyle = headColor;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(tipX - sSway * 0.06, tipY + 6);
          ctx.lineTo(tipX + sSway * 0.04, tipY - 5);
          ctx.stroke();
        }
      }
    } else if (type === 'tree') {
      const trunkW = Math.max(6, Number(item.width) || height * 0.13);
      const canopyR = height * 0.36;
      const trunkSway = sway * 0.22;
      const topX = x + trunkSway;
      const topY = y - height * 0.62;
      drawContactShadow(ctx, x, y + 2, canopyR * 0.9, Math.max(4, canopyR * 0.22), 0.32);

      ctx.strokeStyle = item.trunkColor || '#4a3222';
      ctx.lineWidth = trunkW;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + trunkSway * 0.35, y - height * 0.32, topX, topY);
      ctx.stroke();

      const foliageColor = item.color || '#255c38';
      const rimColor = item.accentColor || '#53a25e';
      const crownSway = sway * 0.65;
      const clusters = isEco
        ? [[0, 0, canopyR]]
        : [
            [-canopyR * 0.52, canopyR * 0.14, canopyR * 0.72],
            [canopyR * 0.54, canopyR * 0.16, canopyR * 0.68],
            [0, -canopyR * 0.22, canopyR * 0.88],
          ];
      for (let c = 0; c < clusters.length; c += 1) {
        const [ox, oy, cr] = clusters[c];
        const cx = topX + ox + crownSway * (0.7 + c * 0.15);
        const cy = topY + oy;
        ctx.fillStyle = foliageColor;
        ctx.beginPath();
        ctx.arc(cx, cy, cr, 0, Math.PI * 2);
        ctx.fill();
        if (!isEco) {
          ctx.fillStyle = rimColor;
          ctx.beginPath();
          ctx.arc(cx - cr * 0.18, cy - cr * 0.22, cr * 0.58, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (type === 'banner') {
      const poleW = 3.5;
      const flagW = Math.max(24, Number(item.width) || height * 0.62);
      const flagH = Math.max(12, height * 0.28);
      const topY = y - height;
      ctx.strokeStyle = item.poleColor || '#94a3b8';
      ctx.lineWidth = poleW;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, topY);
      ctx.stroke();

      const dir = wind >= 0 ? 1 : -1;
      const flutter1 = Math.sin(t * 5.2 + phase) * (4 + Math.abs(wind) * 4);
      const flutter2 = Math.cos(t * 6.4 + phase + 1.2) * (5 + Math.abs(wind) * 5);
      const endX = x + dir * flagW;
      ctx.fillStyle = item.color || '#dc2626';
      ctx.beginPath();
      ctx.moveTo(x, topY + 2);
      ctx.quadraticCurveTo(x + dir * flagW * 0.5, topY + flutter1, endX, topY + 4 + flutter2);
      ctx.lineTo(endX - dir * flagW * 0.18, topY + flagH * 0.5 + flutter2 * 0.8);
      ctx.lineTo(endX, topY + flagH + flutter2);
      ctx.quadraticCurveTo(x + dir * flagW * 0.5, topY + flagH + flutter1, x, topY + flagH + 2);
      ctx.closePath();
      ctx.fill();

      if (!isEco) {
        ctx.strokeStyle = item.accentColor || 'rgba(255,236,178,0.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x + dir * 2, topY + 4);
        ctx.quadraticCurveTo(x + dir * flagW * 0.5, topY + 2 + flutter1, endX - dir * 3, topY + 5 + flutter2);
        ctx.stroke();
      }
    } else {
      const rx = Number(item.width) || height * 0.9;
      const ry = height * 0.55;
      drawContactShadow(ctx, x, y + 2, rx * 0.85, 4, 0.28);
      ctx.fillStyle = item.color || '#2b6138';
      ctx.beginPath();
      ctx.ellipse(x + sway * 0.25, y - ry * 0.65, rx * 0.68, ry * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
      if (!isEco) {
        ctx.fillStyle = item.accentColor || '#579e59';
        ctx.beginPath();
        ctx.ellipse(x - rx * 0.12 + sway * 0.35, y - ry * 0.85, rx * 0.44, ry * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

let reflectionScratchCanvas = null;

function getReflectionScratch(w, h) {
  if (typeof document === 'undefined') return null;
  if (!reflectionScratchCanvas) {
    reflectionScratchCanvas = document.createElement('canvas');
  }
  const tw = Math.max(1, Math.ceil(w));
  const th = Math.max(1, Math.ceil(h));
  if (reflectionScratchCanvas.width < tw || reflectionScratchCanvas.height < th) {
    reflectionScratchCanvas.width = Math.max(reflectionScratchCanvas.width, tw);
    reflectionScratchCanvas.height = Math.max(reflectionScratchCanvas.height, th);
  }
  return reflectionScratchCanvas;
}

export function drawLiveWaterReflection(ctx, sourceCanvas, waterY, waterH, time = 0, opts = {}) {
  if (!ctx || waterH <= 0) return;
  const prof = getQualityProfile();
  const t = Number(time) || 0;
  const x = Number(opts.x) || 0;
  const transform = typeof ctx.getTransform === 'function' ? ctx.getTransform() : null;
  const scaleX = Number(opts.dpr) || (transform ? Math.hypot(transform.a, transform.b) : 1) || 1;
  const scaleY = Number(opts.dpr) || (transform ? Math.hypot(transform.c, transform.d) : 1) || 1;
  const logicalW =
    Number(opts.width) ||
    (ctx.canvas ? ctx.canvas.width / scaleX : sourceCanvas ? sourceCanvas.width / scaleX : 0);
  if (logicalW <= 0) return;

  const skyTint = opts.skyTint || opts.skyColor || 'rgba(72,136,196,0.42)';
  const deepTint = opts.deepColor || 'rgba(8,22,42,0.72)';
  const shimmerColor = opts.shimmerColor || 'rgba(215,240,255,0.46)';
  const reflectionAlpha = opts.reflectionAlpha !== undefined ? clamp(Number(opts.reflectionAlpha), 0, 1) : 0.68;
  const waveAmp = opts.waveAmp !== undefined ? Number(opts.waveAmp) : 5.5;
  const waveFreq = opts.waveFreq !== undefined ? Number(opts.waveFreq) : 0.16;
  const waveSpeed = opts.waveSpeed !== undefined ? Number(opts.waveSpeed) : 3.4;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, waterY, logicalW, waterH);
  ctx.clip();

  const baseGrad = ctx.createLinearGradient(0, waterY, 0, waterY + waterH);
  baseGrad.addColorStop(0, skyTint);
  baseGrad.addColorStop(0.52, 'rgba(18,44,74,0.68)');
  baseGrad.addColorStop(1, deepTint);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(x, waterY, logicalW, waterH);

  const allowSliceCopy =
    prof.tier !== 'eco' &&
    prof.planarMode !== 'specular' &&
    opts.disableCopy !== true &&
    sourceCanvas &&
    sourceCanvas.width > 0 &&
    sourceCanvas.height > 0;

  if (allowSliceCopy) {
    const srcX = clamp(Math.floor(x * scaleX), 0, sourceCanvas.width - 1);
    const srcW = clamp(Math.floor(logicalW * scaleX), 1, sourceCanvas.width - srcX);
    const srcWaterY = clamp(Math.floor(waterY * scaleY), 0, sourceCanvas.height);
    const sampleH = Math.min(srcWaterY, Math.max(1, Math.floor(waterH * scaleY)));

    if (sampleH > 2 && srcW > 2) {
      const scratch = getReflectionScratch(srcW, sampleH);
      const sctx = scratch ? scratch.getContext('2d') : null;
      if (sctx) {
        sctx.save();
        sctx.clearRect(0, 0, srcW, sampleH);
        sctx.translate(0, sampleH);
        sctx.scale(1, -1);
        sctx.drawImage(
          sourceCanvas,
          srcX,
          srcWaterY - sampleH,
          srcW,
          sampleH,
          0,
          0,
          srcW,
          sampleH
        );
        sctx.restore();

        const sliceH = Math.max(
          2,
          Math.floor(Number(opts.sliceHeight) || (prof.tier === 'medium' ? 6 : 3))
        );
        const slices = Math.ceil(waterH / sliceH);
        for (let i = 0; i < slices; i += 1) {
          const dy = i * sliceH;
          const depth = dy / waterH;
          const sy = clamp(Math.floor(depth * sampleH), 0, Math.max(0, sampleH - 1));
          const sh = Math.max(1, Math.min(sampleH - sy, Math.ceil((sliceH / waterH) * sampleH)));
          const offset =
            Math.sin(dy * waveFreq + t * waveSpeed) * waveAmp * (0.25 + depth * 0.95) +
            Math.cos(dy * waveFreq * 0.52 - t * waveSpeed * 0.7) * (waveAmp * 0.35);
          ctx.globalAlpha = reflectionAlpha * (1 - depth * 0.55);
          ctx.drawImage(
            scratch,
            0,
            sy,
            srcW,
            sh,
            x + offset,
            waterY + dy,
            logicalW,
            sliceH + 0.5
          );
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  const fresnel = ctx.createLinearGradient(0, waterY, 0, waterY + waterH);
  fresnel.addColorStop(0, skyTint);
  fresnel.addColorStop(0.35, 'rgba(20,56,96,0.22)');
  fresnel.addColorStop(1, deepTint);
  ctx.fillStyle = fresnel;
  ctx.fillRect(x, waterY, logicalW, waterH);

  const rippleLines = prof.tier === 'eco' ? 6 : prof.tier === 'medium' ? 10 : 16;
  ctx.fillStyle = shimmerColor;
  for (let i = 0; i < rippleLines; i += 1) {
    const frac = (i + 0.5) / rippleLines;
    const ry = waterY + frac * frac * waterH;
    const drift = Math.sin(t * 2.1 + i * 1.9) * 28;
    const rw = logicalW * (0.08 + 0.16 * (1 - frac));
    const rx = x + (((i * 137.5) % Math.max(1, logicalW)) + drift + logicalW) % logicalW - rw * 0.5;
    ctx.globalAlpha = (1 - frac * 0.75) * (prof.tier === 'eco' ? 0.28 : 0.36);
    ctx.fillRect(rx, ry, rw, 1 + frac * 1.4);
  }

  ctx.globalAlpha = 0.62;
  const shoreGrad = ctx.createLinearGradient(0, waterY, 0, waterY + Math.min(8, waterH * 0.25));
  shoreGrad.addColorStop(0, shimmerColor);
  shoreGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = shoreGrad;
  ctx.fillRect(x, waterY, logicalW, Math.min(8, waterH * 0.25));

  ctx.restore();
}

export function solve2DLimbIK(hipX, hipY, footX, footY, upperLen, lowerLen, bendDir = 1) {
  const hx = Number(hipX) || 0;
  const hy = Number(hipY) || 0;
  const fx = Number(footX) || 0;
  const fy = Number(footY) || 0;
  const u = Math.max(1e-4, Math.abs(Number(upperLen) || 1));
  const l = Math.max(1e-4, Math.abs(Number(lowerLen) || 1));
  const dx = fx - hx;
  const dy = fy - hy;
  const rawDist = Math.hypot(dx, dy);
  const dist = rawDist > 1e-6 ? rawDist : 1e-6;
  const ux = rawDist > 1e-6 ? dx / dist : 0;
  const uy = rawDist > 1e-6 ? dy / dist : 1;

  const maxReach = u + l - 1e-4;
  const minReach = Math.abs(u - l) + 1e-4;
  const reach = clamp(dist, minReach, maxReach);
  const along = (u * u - l * l + reach * reach) / (2 * reach);
  const bendMag = Math.sqrt(Math.max(0, u * u - along * along));
  const dir = bendDir < 0 ? -1 : 1;
  const bend = dir * bendMag;

  const kneeX = hx + along * ux + bend * uy;
  const kneeY = hy + along * uy - bend * ux;
  const endX = hx + ux * reach;
  const endY = hy + uy * reach;

  return {
    hipX: hx,
    hipY: hy,
    kneeX,
    kneeY,
    footX: endX,
    footY: endY,
    targetX: fx,
    targetY: fy,
    upperAngle: Math.atan2(kneeY - hy, kneeX - hx),
    lowerAngle: Math.atan2(endY - kneeY, endX - kneeX),
    dist: rawDist,
    overextended: rawDist > u + l,
    underextended: rawDist < Math.abs(u - l),
  };
}

export function create2DClothRibbon(segments = 8, segLen = 10, opts = {}) {
  const count = Math.max(2, Math.min(48, Math.floor(Number(segments) || 8)));
  const restLen = Math.max(1, Number(segLen) || 10);
  const damping = opts.damping !== undefined ? clamp(Number(opts.damping), 0.7, 0.995) : 0.93;
  const iterations = Math.max(1, Math.min(10, Math.floor(Number(opts.iterations) || 4)));
  const flutterAmp = opts.flutter !== undefined ? Number(opts.flutter) : 0.35;

  const nodes = Array.from({ length: count + 1 }, (_, i) => ({
    x: -i * restLen,
    y: 0,
    px: -i * restLen,
    py: 0,
  }));

  let initialized = false;
  let simTime = 0;

  function reset(anchorX = 0, anchorY = 0, dirX = -1, dirY = 0) {
    const dLen = Math.hypot(dirX, dirY) || 1;
    const nx = dirX / dLen;
    const ny = dirY / dLen;
    for (let i = 0; i < nodes.length; i += 1) {
      const x = anchorX + nx * i * restLen;
      const y = anchorY + ny * i * restLen;
      nodes[i].x = x;
      nodes[i].y = y;
      nodes[i].px = x;
      nodes[i].py = y;
    }
    initialized = true;
    return nodes;
  }

  function update(dt, anchorX, anchorY, windX = -140, gravity = 180, stepOpts = {}) {
    const ax = Number(anchorX) || 0;
    const ay = Number(anchorY) || 0;
    if (!initialized) {
      reset(ax, ay, windX < 0 ? -1 : 1, 0.15);
    }

    const cdt = clamp(Number(dt) || 0, 0, 0.05);
    nodes[0].x = ax;
    nodes[0].y = ay;
    nodes[0].px = ax;
    nodes[0].py = ay;

    if (cdt <= 0) return nodes;

    simTime += cdt;
    const dt2 = cdt * cdt;
    const wx = Number.isFinite(windX) ? windX : -140;
    const wy = Number.isFinite(stepOpts.windY) ? stepOpts.windY : 0;
    const grav = Number.isFinite(gravity) ? gravity : 180;

    for (let i = 1; i < nodes.length; i += 1) {
      const n = nodes[i];
      const vx = (n.x - n.px) * damping;
      const vy = (n.y - n.py) * damping;
      n.px = n.x;
      n.py = n.y;
      const wave = Math.sin(simTime * 11 - i * 0.85) * flutterAmp;
      const gustX = wx * (1 + wave * 0.45);
      const gustY = grav + wy + Math.cos(simTime * 9.5 - i * 0.72) * Math.abs(wx) * flutterAmp * 0.55;
      n.x += vx + gustX * dt2;
      n.y += vy + gustY * dt2;
    }

    for (let pass = 0; pass < iterations; pass += 1) {
      nodes[0].x = ax;
      nodes[0].y = ay;
      for (let i = 1; i < nodes.length; i += 1) {
        const a = nodes[i - 1];
        const b = nodes[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1e-6;
        const diff = (dist - restLen) / dist;
        if (i === 1) {
          b.x -= dx * diff;
          b.y -= dy * diff;
        } else {
          a.x += dx * diff * 0.45;
          a.y += dy * diff * 0.45;
          b.x -= dx * diff * 0.55;
          b.y -= dy * diff * 0.55;
        }
      }
    }

    return nodes;
  }

  function draw(ctx, style = {}) {
    if (!ctx || nodes.length < 2) return;
    const baseW = Math.max(2, Number(style.width) || 9);
    const tipW = style.tipWidth !== undefined ? Math.max(0.5, Number(style.tipWidth)) : baseW * 0.28;
    const color = style.color || '#ef4444';
    const tipColor = style.tipColor || null;
    const alpha = style.alpha !== undefined ? clamp(Number(style.alpha), 0, 1) : 0.95;

    ctx.save();
    ctx.globalAlpha = alpha;
    if (tipColor) {
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const grad = ctx.createLinearGradient(first.x, first.y, last.x, last.y);
      grad.addColorStop(0, color);
      grad.addColorStop(1, tipColor);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = color;
    }

    ctx.beginPath();
    for (let i = 0; i < nodes.length; i += 1) {
      const curr = nodes[i];
      const prev = nodes[Math.max(0, i - 1)];
      const next = nodes[Math.min(nodes.length - 1, i + 1)];
      const tx = next.x - prev.x;
      const ty = next.y - prev.y;
      const tl = Math.hypot(tx, ty) || 1;
      const nx = -ty / tl;
      const ny = tx / tl;
      const half = lerp(baseW, tipW, i / (nodes.length - 1)) * 0.5;
      const px = curr.x + nx * half;
      const py = curr.y + ny * half;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    for (let i = nodes.length - 1; i >= 0; i -= 1) {
      const curr = nodes[i];
      const prev = nodes[Math.max(0, i - 1)];
      const next = nodes[Math.min(nodes.length - 1, i + 1)];
      const tx = next.x - prev.x;
      const ty = next.y - prev.y;
      const tl = Math.hypot(tx, ty) || 1;
      const nx = -ty / tl;
      const ny = tx / tl;
      const half = lerp(baseW, tipW, i / (nodes.length - 1)) * 0.5;
      ctx.lineTo(curr.x - nx * half, curr.y - ny * half);
    }
    ctx.closePath();
    ctx.fill();

    if (style.outlineColor) {
      ctx.strokeStyle = style.outlineColor;
      ctx.lineWidth = Number(style.outlineWidth) || 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  return {
    nodes,
    segments: count,
    segLen: restLen,
    reset,
    update,
    draw,
  };
}

export function drawMotionAfterimage(ctx, drawFn, trail, opts = {}) {
  if (!ctx || typeof drawFn !== 'function' || !Array.isArray(trail) || trail.length === 0) return;
  const prof = getQualityProfile();
  if (!prof.motionBlur && !opts.force) return;

  const baseAlpha = opts.alpha !== undefined ? clamp(Number(opts.alpha), 0, 1) : 0.42;
  const additive = opts.additive === true;
  const step = prof.tier === 'medium' && trail.length > 5 ? 2 : 1;
  const len = trail.length;

  ctx.save();
  if (additive) ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < len; i += step) {
    const sample = trail[i];
    if (!sample) continue;
    const t = (i + 1) / len;
    ctx.save();
    ctx.globalAlpha = baseAlpha * t * Math.sqrt(t);
    drawFn(ctx, sample, t, i);
    ctx.restore();
  }
  ctx.restore();
}

export function drawUnderglowPool(ctx, x, y, rx, ry, color = '#00e5ff', alpha = 0.55) {
  if (!ctx || rx <= 0 || ry <= 0 || alpha <= 0) return;
  const prof = getQualityProfile();
  const a = clamp(Number(alpha), 0, 1);
  if (prof.bloomMode === 'minimal' && a < 0.2) return;

  const spriteRadius = Math.min(64, Math.max(12, Math.max(rx, ry)));
  const sprite = getGlowSprite(color, spriteRadius);
  const prevComp = ctx.globalCompositeOperation;
  const prevAlpha = ctx.globalAlpha;

  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = a * (prof.tier === 'eco' ? 0.65 : 0.85);
  ctx.drawImage(sprite, x - rx, y - ry, rx * 2, ry * 2);

  if (prof.tier !== 'eco') {
    ctx.globalAlpha = a * 0.48;
    ctx.drawImage(sprite, x - rx * 0.55, y - ry * 0.48, rx * 1.1, ry * 0.96);
  }

  ctx.globalCompositeOperation = prevComp;
  ctx.globalAlpha = prevAlpha;
}

const DEFAULT_2D_FX_LAYERS = [
  { id: 'sky', label: 'Atmospheric Sky & Rays', defaultOn: true },
  { id: 'parallax', label: 'Perlin Splat Mountains', defaultOn: true },
  { id: 'materials', label: 'Procedural PBR Tiles', defaultOn: true },
  { id: 'water', label: 'Live Water Reflections', defaultOn: true },
  { id: 'wind', label: 'Wind Foliage & Cloth', defaultOn: true },
  { id: 'glow', label: 'Bloom & Underglow', defaultOn: true },
  { id: 'folio', label: 'Folio WebGL Overlay', defaultOn: true },
];

export function create2DFxDrawer(container, layers, onToggle, opts = {}) {
  const list = Array.isArray(layers) && layers.length > 0 ? layers : DEFAULT_2D_FX_LAYERS;
  const state = {};
  for (let i = 0; i < list.length; i += 1) {
    state[list[i].id] = list[i].defaultOn !== false;
  }

  if (typeof document === 'undefined' || !container) {
    return {
      state,
      setLayer(id, val) {
        if (Object.prototype.hasOwnProperty.call(state, id)) {
          state[id] = Boolean(val);
          if (typeof onToggle === 'function') onToggle({ ...state }, id);
        }
      },
      setAll(val) {
        const next = Boolean(val);
        for (let i = 0; i < list.length; i += 1) state[list[i].id] = next;
        if (typeof onToggle === 'function') onToggle({ ...state }, next ? 'all-on' : 'all-off');
      },
      getState: () => ({ ...state }),
      setOpen() {},
      dispose() {},
    };
  }

  if (!document.getElementById('gp-cinema-fx-css')) {
    const style = document.createElement('style');
    style.id = 'gp-cinema-fx-css';
    style.textContent = `
      .gp-fx-wrap{position:absolute;top:max(58px,env(safe-area-inset-top,0px) + 52px);left:12px;z-index:20;display:flex;flex-direction:column;align-items:flex-start;gap:6px;pointer-events:auto;font-family:Inter,system-ui,sans-serif;}
      .gp-fx-toggle-btn{display:inline-flex;align-items:center;gap:6px;padding:6px 11px;border-radius:999px;border:1px solid rgba(56,189,248,.48);background:rgba(9,14,26,.82);color:#e2f2ff;font-size:11.5px;font-weight:700;letter-spacing:.03em;cursor:pointer;backdrop-filter:blur(8px);box-shadow:0 4px 16px rgba(0,0,0,.35);touch-action:manipulation;}
      .gp-fx-toggle-btn:hover{border-color:#38bdf8;background:rgba(14,24,44,.92);}
      .gp-fx-dot{width:7px;height:7px;border-radius:50%;background:#38bdf8;box-shadow:0 0 8px #38bdf8;}
      .gp-fx-drawer{display:flex;flex-direction:column;gap:5px;max-width:236px;padding:8px;border-radius:12px;border:1px solid rgba(148,163,184,.25);background:rgba(7,11,22,.88);backdrop-filter:blur(10px);box-shadow:0 10px 28px rgba(0,0,0,.48);}
      .gp-fx-drawer[hidden]{display:none !important;}
      .gp-fx-actions{display:flex;gap:5px;margin-bottom:2px;}
      .gp-fx-mini{flex:1;padding:4px 6px;border-radius:7px;border:1px solid rgba(148,163,184,.3);background:rgba(30,41,59,.65);color:#cbd5e1;font-size:10.5px;font-weight:700;cursor:pointer;}
      .gp-fx-mini:hover{border-color:#38bdf8;color:#fff;}
      .gp-fx-pill{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:5px 9px;border-radius:8px;border:1px solid rgba(148,163,184,.22);background:rgba(15,23,42,.72);color:#94a3b8;font-size:11px;font-weight:700;cursor:pointer;text-align:left;transition:all 120ms ease;}
      .gp-fx-pill.is-on{border-color:rgba(56,189,248,.65);background:rgba(14,116,144,.28);color:#f0f9ff;box-shadow:0 0 12px rgba(56,189,248,.22);}
      .gp-fx-pill-state{font-size:9.5px;padding:2px 5px;border-radius:4px;background:rgba(15,23,42,.8);color:#64748b;}
      .gp-fx-pill.is-on .gp-fx-pill-state{background:#38bdf8;color:#06121f;}
      @media (max-width:740px){.gp-fx-wrap{top:max(50px,env(safe-area-inset-top,0px) + 46px);left:8px;}.gp-fx-drawer{max-height:52vh;overflow-y:auto;}}
    `;
    document.head.appendChild(style);
  }

  const wrap = document.createElement('div');
  wrap.className = 'gp-fx-wrap';
  if (opts.position === 'right') {
    wrap.style.left = 'auto';
    wrap.style.right = '12px';
    wrap.style.alignItems = 'flex-end';
  }

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'gp-fx-toggle-btn';
  btn.setAttribute('data-gp-fx-toggle', 'drawer');
  btn.setAttribute('aria-expanded', 'false');

  const drawer = document.createElement('div');
  drawer.className = 'gp-fx-drawer';
  drawer.hidden = true;

  const pills = new Map();

  function updateHeaderCount() {
    let active = 0;
    for (let i = 0; i < list.length; i += 1) {
      if (state[list[i].id]) active += 1;
    }
    btn.innerHTML = `<span class="gp-fx-dot"></span><span>${opts.title || 'FX Layers'} (${active}/${list.length})</span>`;
  }

  const actions = document.createElement('div');
  actions.className = 'gp-fx-actions';
  const btnAll = document.createElement('button');
  btnAll.type = 'button';
  btnAll.className = 'gp-fx-mini';
  btnAll.textContent = opts.allOnLabel || 'All ON (After)';
  btnAll.setAttribute('data-gp-fx-toggle', 'all-on');
  const btnNone = document.createElement('button');
  btnNone.type = 'button';
  btnNone.className = 'gp-fx-mini';
  btnNone.textContent = opts.allOffLabel || 'Classic (Before)';
  btnNone.setAttribute('data-gp-fx-toggle', 'all-off');
  actions.append(btnAll, btnNone);
  drawer.appendChild(actions);

  function syncPill(id, val) {
    const pill = pills.get(id);
    if (!pill) return;
    pill.classList.toggle('is-on', val);
    const badge = pill.querySelector('.gp-fx-pill-state');
    if (badge) badge.textContent = val ? 'ON' : 'OFF';
  }

  function setLayer(id, val) {
    if (!Object.prototype.hasOwnProperty.call(state, id)) return;
    const next = Boolean(val);
    state[id] = next;
    syncPill(id, next);
    updateHeaderCount();
    if (typeof onToggle === 'function') onToggle({ ...state }, id);
  }

  function setAll(val) {
    const next = Boolean(val);
    for (let i = 0; i < list.length; i += 1) {
      const id = list[i].id;
      state[id] = next;
      syncPill(id, next);
    }
    updateHeaderCount();
    if (typeof onToggle === 'function') onToggle({ ...state }, next ? 'all-on' : 'all-off');
  }

  for (let i = 0; i < list.length; i += 1) {
    const layer = list[i];
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = `gp-fx-pill${state[layer.id] ? ' is-on' : ''}`;
    pill.setAttribute('data-gp-fx-toggle', layer.id);
    const labelSpan = document.createElement('span');
    labelSpan.textContent = layer.label || layer.id;
    const stateSpan = document.createElement('span');
    stateSpan.className = 'gp-fx-pill-state';
    stateSpan.textContent = state[layer.id] ? 'ON' : 'OFF';
    pill.append(labelSpan, stateSpan);
    pill.addEventListener('click', (e) => {
      e.stopPropagation();
      setLayer(layer.id, !state[layer.id]);
    });
    pills.set(layer.id, pill);
    drawer.appendChild(pill);
  }

  btnAll.addEventListener('click', (e) => {
    e.stopPropagation();
    setAll(true);
  });
  btnNone.addEventListener('click', (e) => {
    e.stopPropagation();
    setAll(false);
  });
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    drawer.hidden = !drawer.hidden;
    btn.setAttribute('aria-expanded', String(!drawer.hidden));
  });

  const stop = (e) => e.stopPropagation();
  wrap.addEventListener('pointerdown', stop);
  wrap.addEventListener('touchstart', stop, { passive: true });

  updateHeaderCount();
  wrap.append(btn, drawer);
  container.appendChild(wrap);

  return {
    state,
    element: wrap,
    setLayer,
    setAll,
    getState: () => ({ ...state }),
    setOpen(open) {
      drawer.hidden = !open;
      btn.setAttribute('aria-expanded', String(Boolean(open)));
    },
    dispose() {
      wrap.remove();
    },
  };
}
