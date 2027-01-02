import {
  THREE,
  getQualityProfile,
  PerlinNoise2D,
  SplineRoad,
  RallySuspension4W,
  createPlanarReflector,
  createAtmosphericSkyDome,
  createVolumetricCloudLayer,
  createWindScarf,
  applyWindShader,
} from './three-realism.js';

import {
  createCinemaRenderer,
  bindWebGLRecovery,
  getRendererStats,
  createContactShadowDecal,
  createEmissiveHalo,
  createVolumetricBeam,
  createFxToggleHud,
  createLicensePlateTexture,
} from './three-cinema.js';

export {
  THREE,
  getQualityProfile,
  PerlinNoise2D,
  SplineRoad,
  RallySuspension4W,
  createPlanarReflector,
  createAtmosphericSkyDome,
  createVolumetricCloudLayer,
  createWindScarf,
  applyWindShader,
  createCinemaRenderer,
  bindWebGLRecovery,
  getRendererStats,
  createContactShadowDecal,
  createEmissiveHalo,
  createVolumetricBeam,
  createFxToggleHud,
  createLicensePlateTexture,
};

const HAS_DOM = typeof document !== 'undefined' && typeof document.createElement === 'function';
const TAU = Math.PI * 2;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const denom = edge1 - edge0;
  const t = clamp(Math.abs(denom) > 1e-8 ? (x - edge0) / denom : 0, 0, 1);
  return t * t * (3 - 2 * t);
}

function fract(x) {
  return x - Math.floor(x);
}

function resolveTier(input) {
  const raw =
    typeof input === 'string'
      ? input
      : input && typeof input.tier === 'string'
        ? input.tier
        : 'high';
  const key = raw.toLowerCase();
  if (key === 'ultra') return 'ultra';
  if (key === 'med' || key === 'medium') return 'medium';
  if (key === 'eco' || key === 'low') return 'eco';
  return 'high';
}

function mulberry32(seed) {
  let a = (seed >>> 0) || 1;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2Int(ix, iy, seed) {
  let h = (Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function tileValueNoise(u, v, freqX, freqY, seed) {
  const fx = Math.max(1, Math.round(freqX));
  const fy = Math.max(1, Math.round(freqY));
  const gx = u * fx;
  const gy = v * fy;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const tx = gx - x0;
  const ty = gy - y0;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const ix0 = ((x0 % fx) + fx) % fx;
  const iy0 = ((y0 % fy) + fy) % fy;
  const ix1 = (ix0 + 1) % fx;
  const iy1 = (iy0 + 1) % fy;
  const n00 = hash2Int(ix0, iy0, seed);
  const n10 = hash2Int(ix1, iy0, seed);
  const n01 = hash2Int(ix0, iy1, seed);
  const n11 = hash2Int(ix1, iy1, seed);
  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function tileFbm(u, v, freqX, freqY, octaves, seed) {
  let sum = 0;
  let norm = 0;
  let amp = 1;
  let fx = Math.max(1, Math.round(freqX));
  let fy = Math.max(1, Math.round(freqY));
  for (let o = 0; o < octaves; o += 1) {
    sum += amp * tileValueNoise(u, v, fx, fy, seed + o * 1013);
    norm += amp;
    fx *= 2;
    fy *= 2;
    amp *= 0.5;
  }
  return norm > 0 ? sum / norm : 0.5;
}

function isValidWebGLRenderer(r) {
  if (
    !r ||
    typeof r.render !== 'function' ||
    typeof r.setRenderTarget !== 'function' ||
    typeof r.getRenderTarget !== 'function'
  ) {
    return false;
  }
  if (typeof r.getContext === 'function') {
    try {
      const gl = r.getContext();
      if (!gl || (typeof gl.isContextLost === 'function' && gl.isContextLost())) {
        return false;
      }
    } catch {
      return false;
    }
  }
  return true;
}

function parseColorSafe(input, fallbackHex = 0xffffff, out = null) {
  const c = out || new THREE.Color();
  if (input && input.isColor) return c.copy(input);
  if (Array.isArray(input) && input.length >= 3) {
    return c.setRGB(Number(input[0]) || 0, Number(input[1]) || 0, Number(input[2]) || 0);
  }
  if (input !== undefined && input !== null) return c.set(input);
  return c.setHex(fallbackHex);
}

function parseVec3Safe(input, fx = 0, fy = 1, fz = 0, out = null) {
  const v = out || new THREE.Vector3();
  if (input && input.isVector3) return v.copy(input);
  if (Array.isArray(input) && input.length >= 3) {
    return v.set(Number(input[0]) || 0, Number(input[1]) || 0, Number(input[2]) || 0);
  }
  if (input && typeof input === 'object') {
    return v.set(
      Number.isFinite(input.x) ? input.x : fx,
      Number.isFinite(input.y) ? input.y : fy,
      Number.isFinite(input.z) ? input.z : fz
    );
  }
  return v.set(fx, fy, fz);
}

function createNoopCanvasContext() {
  const noopGrad = { addColorStop() {} };
  return {
    fillStyle: '#808080',
    strokeStyle: '#808080',
    lineWidth: 1,
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    fillRect() {},
    strokeRect() {},
    clearRect() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    ellipse() {},
    fill() {},
    stroke() {},
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    createLinearGradient: () => noopGrad,
    createRadialGradient: () => noopGrad,
  };
}

// =========================================================================
// 1. Gaussian-Smoothed Sobel PBR Texture Generator (15 Built-in Presets)
// =========================================================================
export const PBR_PRESET_NAMES = Object.freeze([
  'asphalt-worn',
  'asphalt-gp',
  'dirt-ruts',
  'wood-counter',
  'wood-polished',
  'sandstone',
  'brick-wall',
  'cobble-wet',
  'clearcoat-paint',
  'chrome-metal',
  'carbon-weave',
  'rubber-tire',
  'rubber-slick',
  'plush-fabric',
  'terracotta',
]);

const PBR_PRESET_DEFAULTS = Object.freeze({
  'asphalt-worn': Object.freeze({ smoothPasses: 1, normalStrength: 1.85, metal: false, seed: 101 }),
  'asphalt-gp': Object.freeze({ smoothPasses: 1, normalStrength: 1.35, metal: false, seed: 107 }),
  'dirt-ruts': Object.freeze({ smoothPasses: 1, normalStrength: 2.35, metal: false, seed: 113 }),
  'wood-counter': Object.freeze({ smoothPasses: 1, normalStrength: 1.25, metal: false, seed: 127 }),
  'wood-polished': Object.freeze({ smoothPasses: 2, normalStrength: 0.85, metal: false, seed: 131 }),
  'sandstone': Object.freeze({ smoothPasses: 1, normalStrength: 2.15, metal: false, seed: 137 }),
  'brick-wall': Object.freeze({ smoothPasses: 1, normalStrength: 2.4, metal: false, seed: 139 }),
  'cobble-wet': Object.freeze({ smoothPasses: 2, normalStrength: 2.5, metal: false, seed: 149 }),
  'clearcoat-paint': Object.freeze({ smoothPasses: 2, normalStrength: 0.72, metal: true, seed: 151 }),
  'chrome-metal': Object.freeze({ smoothPasses: 2, normalStrength: 0.52, metal: true, seed: 157 }),
  'carbon-weave': Object.freeze({ smoothPasses: 1, normalStrength: 1.45, metal: true, seed: 163 }),
  'rubber-tire': Object.freeze({ smoothPasses: 1, normalStrength: 2.65, metal: false, seed: 167 }),
  'rubber-slick': Object.freeze({ smoothPasses: 2, normalStrength: 1.05, metal: false, seed: 173 }),
  'plush-fabric': Object.freeze({ smoothPasses: 1, normalStrength: 1.55, metal: false, seed: 179 }),
  'terracotta': Object.freeze({ smoothPasses: 1, normalStrength: 1.5, metal: false, seed: 181 }),
});

function gaussianSmoothField3x3(src, w, h, passes) {
  let cur = src;
  const count = Math.max(0, Math.min(8, Math.round(passes || 0)));
  if (count === 0) return cur;
  let next = new Float32Array(w * h);
  for (let p = 0; p < count; p += 1) {
    for (let y = 0; y < h; y += 1) {
      const ym = (y - 1 + h) % h;
      const yp = (y + 1) % h;
      const r0 = ym * w;
      const r1 = y * w;
      const r2 = yp * w;
      for (let x = 0; x < w; x += 1) {
        const xm = (x - 1 + w) % w;
        const xp = (x + 1) % w;
        const sum =
          cur[r0 + xm] +
          2 * cur[r0 + x] +
          cur[r0 + xp] +
          2 * cur[r1 + xm] +
          4 * cur[r1 + x] +
          2 * cur[r1 + xp] +
          cur[r2 + xm] +
          2 * cur[r2 + x] +
          cur[r2 + xp];
        next[r1 + x] = sum * 0.0625;
      }
    }
    const swap = cur;
    cur = next;
    next = swap === src ? new Float32Array(w * h) : swap;
  }
  return cur;
}

function buildSobelNormalBytes(heightField, w, h, strength) {
  const dst = new Uint8Array(w * h * 4);
  const s = Number.isFinite(strength) ? strength : 1.4;
  for (let y = 0; y < h; y += 1) {
    const ym = (y - 1 + h) % h;
    const yp = (y + 1) % h;
    const r0 = ym * w;
    const r1 = y * w;
    const r2 = yp * w;
    for (let x = 0; x < w; x += 1) {
      const xm = (x - 1 + w) % w;
      const xp = (x + 1) % w;
      const tl = heightField[r0 + xm];
      const t = heightField[r0 + x];
      const tr = heightField[r0 + xp];
      const l = heightField[r1 + xm];
      const r = heightField[r1 + xp];
      const bl = heightField[r2 + xm];
      const b = heightField[r2 + x];
      const br = heightField[r2 + xp];

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * s;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * s;
      const dz = 1.0;
      const inv = 1 / Math.hypot(dx, dy, dz);

      const o = (r1 + x) * 4;
      dst[o] = clamp(Math.round((-dx * inv * 0.5 + 0.5) * 255), 0, 255);
      dst[o + 1] = clamp(Math.round((dy * inv * 0.5 + 0.5) * 255), 0, 255);
      dst[o + 2] = clamp(Math.round((dz * inv * 0.5 + 0.5) * 255), 128, 255);
      dst[o + 3] = 255;
    }
  }
  return dst;
}

function scalarFieldToRgbaBytes(field, w, h) {
  const dst = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i += 1) {
    const raw = field[i];
    const v = clamp(Math.round((Number.isFinite(raw) ? raw : 0.5) * 255), 0, 255);
    const o = i * 4;
    dst[o] = v;
    dst[o + 1] = v;
    dst[o + 2] = v;
    dst[o + 3] = 255;
  }
  return dst;
}

function bytesToTexture(bytes, w, h, isColor, repeatX, repeatY, anisotropy) {
  if (HAS_DOM) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(w, h);
    img.data.set(bytes);
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = anisotropy;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const tex = new THREE.DataTexture(bytes, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function canvasToTexture(canvas, isColor, repeatX, repeatY, anisotropy) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function generatePresetFields(preset, w, h, seed, tintColor, albedoBytes, heightField, roughField, metalField) {
  const hasTint = Boolean(tintColor);
  const tr = hasTint ? tintColor.r : 1;
  const tg = hasTint ? tintColor.g : 1;
  const tb = hasTint ? tintColor.b : 1;

  for (let y = 0; y < h; y += 1) {
    const v = y / h;
    const rowOff = y * w;
    for (let x = 0; x < w; x += 1) {
      const u = x / w;
      const idx = rowOff + x;
      const o = idx * 4;

      let r = 128;
      let g = 128;
      let b = 128;
      let hv = 0.5;
      let rv = 0.6;
      let mv = 0.0;

      if (preset === 'asphalt-worn') {
        const macro = tileFbm(u, v, 4, 4, 3, seed);
        const grain = tileFbm(u, v, 24, 24, 2, seed + 41);
        const crackN = Math.abs(tileFbm(u + macro * 0.06, v + macro * 0.04, 6, 6, 3, seed + 97) - 0.5);
        const crack = 1 - smoothstep(0.012, 0.036, crackN);
        const rutL = Math.exp(-Math.pow((u - 0.28) / 0.11, 2));
        const rutR = Math.exp(-Math.pow((u - 0.72) / 0.11, 2));
        const rut = Math.max(rutL, rutR);
        const base = 42 + macro * 22 + (grain - 0.5) * 26 - rut * 12 - crack * 26;
        r = base;
        g = base + 3;
        b = base + 8;
        hv = 0.54 + (grain - 0.5) * 0.32 + (macro - 0.5) * 0.12 - rut * 0.07 - crack * 0.38;
        rv = 0.82 - rut * 0.34 + (grain - 0.5) * 0.16 + crack * 0.12;
      } else if (preset === 'asphalt-gp') {
        const macro = tileFbm(u, v, 4, 4, 3, seed);
        const fine = tileFbm(u, v, 32, 32, 2, seed + 53);
        const rubberLine = Math.exp(-Math.pow((u - 0.5) / 0.24, 2)) * (0.65 + 0.35 * macro);
        const seam = 1 - smoothstep(0.004, 0.016, Math.abs(fract(v * 2) - 0.5));
        const base = 36 + (fine - 0.5) * 18 + macro * 12 - rubberLine * 9 - seam * 12;
        r = base;
        g = base + 2;
        b = base + 6;
        hv = 0.52 + (fine - 0.5) * 0.22 - seam * 0.18;
        rv = 0.72 - rubberLine * 0.26 + (fine - 0.5) * 0.12;
      } else if (preset === 'dirt-ruts') {
        const macro = tileFbm(u, v, 4, 4, 3, seed);
        const grit = tileFbm(u, v, 20, 20, 2, seed + 71);
        const rut1 = Math.exp(-Math.pow((u - 0.28) / 0.095, 2));
        const rut2 = Math.exp(-Math.pow((u - 0.72) / 0.095, 2));
        const berm1 = Math.exp(-Math.pow((u - 0.16) / 0.06, 2)) + Math.exp(-Math.pow((u - 0.4) / 0.06, 2));
        const berm2 = Math.exp(-Math.pow((u - 0.6) / 0.06, 2)) + Math.exp(-Math.pow((u - 0.84) / 0.06, 2));
        const rut = Math.max(rut1, rut2);
        const berm = Math.min(1, berm1 + berm2);
        const wash = Math.sin(v * TAU * 12 + macro * 2.4) * 0.05;
        const wetSpot = smoothstep(0.58, 0.82, tileValueNoise(u, v, 3, 6, seed + 131)) * rut;
        const shade = (macro - 0.5) * 34 + (grit - 0.5) * 28 - rut * 28 - wetSpot * 24;
        r = 148 + shade;
        g = 102 + shade * 0.74;
        b = 64 + shade * 0.52;
        hv = 0.52 + berm * 0.22 - rut * 0.32 + (grit - 0.5) * 0.26 + wash;
        rv = 0.90 - rut * 0.12 - wetSpot * 0.46 + (grit - 0.5) * 0.08;
      } else if (preset === 'wood-counter' || preset === 'wood-polished') {
        const isPolished = preset === 'wood-polished';
        const planks = isPolished ? 6 : 8;
        const plankIdx = Math.floor(u * planks);
        const plankU = fract(u * planks);
        const plankOff = hash2Int(plankIdx, 7, seed);
        const warp = tileFbm(u * 0.7 + plankOff, v * 0.5, 4, 4, 3, seed + 29) * 0.28;
        const ring = Math.sin((plankU * 9.5 + warp * 8.0 + Math.sin(v * TAU * 2 + plankOff * TAU) * 0.45) * Math.PI);
        const grain = 0.5 + 0.5 * ring;
        const fineFiber = tileValueNoise(u, v, 48, 8, seed + 83);
        const seam = 1 - smoothstep(0.015, 0.048, Math.min(plankU, 1 - plankU));
        const endJoint = 1 - smoothstep(0.008, 0.024, Math.abs(fract(v * 2 + plankOff) - 0.5));
        const joint = Math.max(seam, endJoint * 0.75);
        const tone = (plankOff - 0.5) * 24 + (grain - 0.5) * 26 + (fineFiber - 0.5) * 10 - joint * 52;
        if (isPolished) {
          r = 122 + tone;
          g = 68 + tone * 0.68;
          b = 38 + tone * 0.46;
          hv = 0.54 + (grain - 0.5) * 0.08 - joint * 0.28;
          rv = 0.18 + (1 - grain) * 0.08 + joint * 0.36;
        } else {
          r = 186 + tone;
          g = 132 + tone * 0.78;
          b = 80 + tone * 0.56;
          hv = 0.54 + (grain - 0.5) * 0.14 + (fineFiber - 0.5) * 0.06 - joint * 0.34;
          rv = 0.42 + (1 - grain) * 0.14 + joint * 0.32;
        }
      } else if (preset === 'sandstone') {
        const warp = tileFbm(u, v, 4, 4, 3, seed + 17) * 0.18;
        const strata = Math.sin((v * 14 + warp * 5) * TAU) * 0.5 + 0.5;
        const strata2 = Math.cos((v * 28 - warp * 3) * TAU) * 0.5 + 0.5;
        const grain = tileFbm(u, v, 20, 20, 2, seed + 61);
        const blend = strata * 0.65 + strata2 * 0.35;
        r = 166 + blend * 46 + (grain - 0.5) * 26;
        g = 104 + blend * 38 + (grain - 0.5) * 20;
        b = 64 + blend * 26 + (grain - 0.5) * 16;
        hv = 0.45 + blend * 0.32 + (grain - 0.5) * 0.22;
        rv = 0.88 - blend * 0.08 + (grain - 0.5) * 0.1;
      } else if (preset === 'brick-wall') {
        const rows = 8;
        const cols = 4;
        const rowI = Math.floor(v * rows);
        const rowV = fract(v * rows);
        const colCoord = u * cols + (rowI % 2) * 0.5;
        const colI = Math.floor(colCoord) % cols;
        const colU = fract(colCoord);
        const brickRnd = hash2Int(colI, rowI, seed);
        const roughN = tileFbm(u, v, 16, 16, 3, seed + 37);
        const edgeX = smoothstep(0.03, 0.08, colU) * smoothstep(0.03, 0.08, 1 - colU);
        const edgeY = smoothstep(0.05, 0.13, rowV) * smoothstep(0.05, 0.13, 1 - rowV);
        const brickMask = edgeX * edgeY;
        const brR = 148 + (brickRnd - 0.5) * 44 + (roughN - 0.5) * 26;
        const brG = 68 + (brickRnd - 0.5) * 24 + (roughN - 0.5) * 18;
        const brB = 50 + (brickRnd - 0.5) * 18 + (roughN - 0.5) * 14;
        const moR = 176 + (roughN - 0.5) * 20;
        const moG = 168 + (roughN - 0.5) * 20;
        const moB = 156 + (roughN - 0.5) * 18;
        r = lerp(moR, brR, brickMask);
        g = lerp(moG, brG, brickMask);
        b = lerp(moB, brB, brickMask);
        hv = lerp(0.18, 0.72 + (roughN - 0.5) * 0.18 + (brickRnd - 0.5) * 0.08, brickMask);
        rv = lerp(0.95, 0.80 + (roughN - 0.5) * 0.12, brickMask);
      } else if (preset === 'cobble-wet') {
        const rows = 8;
        const cols = 6;
        const rowI = Math.floor(v * rows);
        const rowV = fract(v * rows);
        const shift = (rowI % 2) * 0.5;
        const colCoord = u * cols + shift;
        const colI = ((Math.floor(colCoord) % cols) + cols) % cols;
        const colU = fract(colCoord);
        const stoneRnd = hash2Int(colI, rowI, seed);
        const stoneN = tileFbm(u, v, 18, 18, 2, seed + 59);
        const dx = (colU - 0.5) * 2;
        const dy = (rowV - 0.5) * 2;
        const domeDist = Math.hypot(dx * 1.04, dy * 1.08);
        const stoneMask = 1 - smoothstep(0.74, 0.96, domeDist);
        const crown = clamp(1 - domeDist * domeDist, 0, 1);
        const stBase = 84 + (stoneRnd - 0.5) * 32 + (stoneN - 0.5) * 18;
        const gapBase = 26 + stoneN * 14;
        r = lerp(gapBase, stBase, stoneMask);
        g = lerp(gapBase + 4, stBase + 5, stoneMask);
        b = lerp(gapBase + 8, stBase + 11, stoneMask);
        hv = lerp(0.14, 0.42 + crown * 0.48 + (stoneN - 0.5) * 0.06, stoneMask);
        rv = lerp(0.52, 0.15 + (1 - crown) * 0.18 + (stoneN - 0.5) * 0.06, stoneMask);
      } else if (preset === 'clearcoat-paint') {
        const peel = tileFbm(u, v, 12, 12, 2, seed + 19);
        const flake = tileValueNoise(u, v, 64, 64, seed + 89);
        const seamU = 1 - smoothstep(0.004, 0.012, Math.abs(u - 0.5));
        const seamV = 1 - smoothstep(0.004, 0.012, Math.abs(v - 0.5));
        const seam = Math.max(seamU, seamV);
        const base = 232 + (peel - 0.5) * 8 + (flake - 0.5) * 6 - seam * 130;
        r = base;
        g = base + 2;
        b = base + 5;
        hv = 0.52 + (peel - 0.5) * 0.035 - seam * 0.24;
        rv = 0.18 + (peel - 0.5) * 0.05 + seam * 0.65;
        mv = 0.84 - seam * 0.58 + (flake - 0.5) * 0.06;
      } else if (preset === 'chrome-metal') {
        const brush = tileFbm(u, v, 6, 48, 2, seed + 23);
        const sheen = Math.sin(v * TAU * 4 + brush * 1.2) * 0.5 + 0.5;
        const base = 234 + (brush - 0.5) * 14 + sheen * 8;
        r = base;
        g = base + 2;
        b = Math.min(255, base + 5);
        hv = 0.5 + (brush - 0.5) * 0.04;
        rv = 0.10 + (brush - 0.5) * 0.06;
        mv = 0.96 + (brush - 0.5) * 0.04;
      } else if (preset === 'carbon-weave') {
        const cells = 16;
        const cx = Math.floor(u * cells);
        const cy = Math.floor(v * cells);
        const fx = fract(u * cells);
        const fy = fract(v * cells);
        const twill = ((cx + cy) & 3) < 2;
        const strand = twill ? Math.sin(fx * Math.PI) : Math.sin(fy * Math.PI);
        const cross = twill ? Math.sin(fy * Math.PI) : Math.sin(fx * Math.PI);
        const profile = strand * (0.45 + 0.55 * cross);
        const base = (twill ? 32 : 44) + profile * 28;
        r = base;
        g = base + 3;
        b = base + 8;
        hv = 0.34 + profile * 0.42;
        rv = 0.24 + (1 - profile) * 0.16;
        mv = 0.26 + profile * 0.16;
      } else if (preset === 'rubber-tire') {
        const micro = tileFbm(u, v, 24, 24, 2, seed + 31);
        const centerDist = Math.abs(u - 0.5);
        const chevV = fract(v * 8 + centerDist * 1.75);
        const centerRib = 1 - smoothstep(0.05, 0.09, centerDist);
        const groove = smoothstep(0.09, 0.14, centerDist) * (1 - smoothstep(0.15, 0.19, centerDist));
        const lug = smoothstep(0.16, 0.28, chevV) * (1 - smoothstep(0.76, 0.88, chevV)) * (1 - groove);
        const shoulderBlock = smoothstep(0.32, 0.38, centerDist) * smoothstep(0.22, 0.34, fract(v * 10));
        const relief = clamp(Math.max(lug, centerRib * 0.9, shoulderBlock * 0.95), 0, 1);
        const dusty = (1 - relief) * 0.45;
        r = 30 + relief * 10 + dusty * 36 + (micro - 0.5) * 10;
        g = 30 + relief * 9 + dusty * 28 + (micro - 0.5) * 10;
        b = 32 + relief * 9 + dusty * 20 + (micro - 0.5) * 10;
        hv = 0.20 + relief * 0.66 + (micro - 0.5) * 0.08;
        rv = 0.84 + (1 - relief) * 0.12 + (micro - 0.5) * 0.06;
      } else if (preset === 'rubber-slick') {
        const grain = tileFbm(u, v, 6, 36, 3, seed + 43);
        const marble = tileFbm(u, v, 14, 14, 2, seed + 91);
        const base = 30 + (grain - 0.5) * 14 + (marble - 0.5) * 10;
        r = base;
        g = base + 1;
        b = base + 3;
        hv = 0.5 + (grain - 0.5) * 0.12 + (marble - 0.5) * 0.08;
        rv = 0.62 + (marble - 0.5) * 0.16 + (grain - 0.5) * 0.08;
      } else if (preset === 'plush-fabric') {
        const weaveX = Math.sin(u * TAU * 28) * 0.5 + 0.5;
        const weaveY = Math.sin(v * TAU * 28) * 0.5 + 0.5;
        const checker = ((Math.floor(u * 28) + Math.floor(v * 28)) & 1) === 0;
        const yarn = checker ? weaveX : weaveY;
        const fuzz = tileFbm(u, v, 24, 24, 3, seed + 67);
        const base = 202 + (yarn - 0.5) * 26 + (fuzz - 0.5) * 24;
        r = base;
        g = base - 4;
        b = base - 10;
        hv = 0.36 + yarn * 0.34 + (fuzz - 0.5) * 0.22;
        rv = 0.90 + (1 - yarn) * 0.06 + (fuzz - 0.5) * 0.06;
      } else {
        const clay = tileFbm(u, v, 10, 10, 3, seed + 79);
        const pores = tileValueNoise(u, v, 40, 40, seed + 123);
        const wheel = Math.sin(v * TAU * 10 + clay * 1.6) * 0.5 + 0.5;
        const pit = smoothstep(0.84, 0.97, pores);
        r = 188 + (clay - 0.5) * 30 + (wheel - 0.5) * 12 - pit * 34;
        g = 96 + (clay - 0.5) * 22 + (wheel - 0.5) * 8 - pit * 22;
        b = 64 + (clay - 0.5) * 16 + (wheel - 0.5) * 6 - pit * 16;
        hv = 0.54 + (wheel - 0.5) * 0.14 + (clay - 0.5) * 0.18 - pit * 0.34;
        rv = 0.78 + (clay - 0.5) * 0.12 + pit * 0.14;
      }

      if (hasTint) {
        r *= tr;
        g *= tg;
        b *= tb;
      }

      albedoBytes[o] = clamp(Math.round(r), 0, 255);
      albedoBytes[o + 1] = clamp(Math.round(g), 0, 255);
      albedoBytes[o + 2] = clamp(Math.round(b), 0, 255);
      albedoBytes[o + 3] = 255;

      heightField[idx] = clamp(hv, 0, 1);
      roughField[idx] = clamp(rv, 0.02, 1);
      if (metalField) {
        metalField[idx] = clamp(mv, 0, 1);
      }
    }
  }
}

export function createGaussianSobelPBR(opts = {}) {
  const cfg = typeof opts === 'string' ? { preset: opts } : (opts || {});
  const presetName = typeof cfg.preset === 'string' && PBR_PRESET_DEFAULTS[cfg.preset]
    ? cfg.preset
    : typeof cfg.draw === 'function'
      ? null
      : 'asphalt-worn';
  const presetDefaults = presetName ? PBR_PRESET_DEFAULTS[presetName] : null;

  const requestedSize = Math.max(16, Math.round(Number(cfg.size) || 512));
  const w = HAS_DOM ? requestedSize : 32;
  const h = HAS_DOM ? requestedSize : 32;
  const repeatX = Number.isFinite(cfg.repeatX) ? cfg.repeatX : 1;
  const repeatY = Number.isFinite(cfg.repeatY) ? cfg.repeatY : 1;
  const anisotropy = Number.isFinite(cfg.anisotropy) ? cfg.anisotropy : 8;
  const smoothPasses =
    cfg.smoothPasses !== undefined
      ? Math.max(0, Math.round(Number(cfg.smoothPasses) || 0))
      : presetDefaults
        ? presetDefaults.smoothPasses
        : 1;
  const normalStrength =
    cfg.normalStrength !== undefined
      ? Number(cfg.normalStrength)
      : presetDefaults
        ? presetDefaults.normalStrength
        : 1.4;
  const seed = (cfg.seed !== undefined ? cfg.seed : presetDefaults ? presetDefaults.seed : 2027) >>> 0;

  let heightField = new Float32Array(w * h);
  let roughField = new Float32Array(w * h);
  heightField.fill(0.5);
  roughField.fill(0.55);

  let metalField =
    cfg.metalnessMap || (presetDefaults && presetDefaults.metal)
      ? new Float32Array(w * h)
      : null;

  let mapTex = null;

  if (typeof cfg.draw === 'function') {
    const rand = mulberry32(seed);
    const noise = new PerlinNoise2D(seed);
    let canvas = null;
    let ctx = null;
    const albedoBytes = HAS_DOM ? null : new Uint8Array(w * h * 4);
    if (HAS_DOM) {
      canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      ctx = canvas.getContext('2d');
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
    } else {
      for (let i = 0; i < w * h; i += 1) {
        const o = i * 4;
        albedoBytes[o] = 140;
        albedoBytes[o + 1] = 140;
        albedoBytes[o + 2] = 140;
        albedoBytes[o + 3] = 255;
      }
      ctx = createNoopCanvasContext();
    }

    const helpers = {
      height: heightField,
      roughness: roughField,
      get metalness() {
        return metalField;
      },
      ensureMetalness(defaultVal = 0) {
        if (!metalField) {
          metalField = new Float32Array(w * h);
          if (defaultVal !== 0) metalField.fill(clamp(defaultVal, 0, 1));
        }
        return metalField;
      },
      rand,
      noise,
      tileNoise: (u, v, fx, fy, s = seed) => tileValueNoise(u, v, fx, fy, s),
      tileFbm: (u, v, fx, fy, oct = 3, s = seed) => tileFbm(u, v, fx, fy, oct, s),
      clamp,
      lerp,
      smoothstep,
      setField(buf, x, y, val) {
        const wx = ((Math.floor(x) % w) + w) % w;
        const wy = ((Math.floor(y) % h) + h) % h;
        buf[wy * w + wx] = clamp(val, 0, 1);
      },
      fillFieldRect(buf, rx, ry, rw, rh, val) {
        const x0 = Math.floor(rx);
        const y0 = Math.floor(ry);
        const x1 = Math.ceil(rx + rw);
        const y1 = Math.ceil(ry + rh);
        const cv = clamp(val, 0, 1);
        for (let py = y0; py < y1; py += 1) {
          const wy = ((py % h) + h) % h;
          const row = wy * w;
          for (let px = x0; px < x1; px += 1) {
            const wx = ((px % w) + w) % w;
            buf[row + wx] = cv;
          }
        }
      },
    };

    const ret = cfg.draw(ctx, w, h, helpers);
    if (ret && typeof ret === 'object') {
      const rh = ret.height || ret.heightField;
      const rr = ret.roughness || ret.roughnessField;
      const rm = ret.metalness || ret.metalnessField;
      if (rh instanceof Float32Array && rh.length === w * h) {
        heightField = rh;
      }
      if (rr instanceof Float32Array && rr.length === w * h) {
        roughField = rr;
      }
      if (rm instanceof Float32Array && rm.length === w * h) {
        metalField = rm;
      }
    }

    if (HAS_DOM) {
      mapTex = canvasToTexture(canvas, true, repeatX, repeatY, anisotropy);
    } else {
      for (let i = 0; i < w * h; i += 1) {
        const v = clamp(Math.round(heightField[i] * 200 + 35), 0, 255);
        const o = i * 4;
        albedoBytes[o] = v;
        albedoBytes[o + 1] = v;
        albedoBytes[o + 2] = v;
        albedoBytes[o + 3] = 255;
      }
      mapTex = bytesToTexture(albedoBytes, w, h, true, repeatX, repeatY, anisotropy);
    }
  } else {
    const tintColor = cfg.color !== undefined ? parseColorSafe(cfg.color) : null;
    const albedoBytes = new Uint8Array(w * h * 4);
    generatePresetFields(
      presetName,
      w,
      h,
      seed,
      tintColor,
      albedoBytes,
      heightField,
      roughField,
      metalField
    );
    mapTex = bytesToTexture(albedoBytes, w, h, true, repeatX, repeatY, anisotropy);
  }

  const smoothedHeight = gaussianSmoothField3x3(heightField, w, h, smoothPasses);
  const normalBytes = buildSobelNormalBytes(smoothedHeight, w, h, normalStrength);
  const roughBytes = scalarFieldToRgbaBytes(roughField, w, h);

  const normalMap = bytesToTexture(normalBytes, w, h, false, repeatX, repeatY, anisotropy);
  const roughnessMap = bytesToTexture(roughBytes, w, h, false, repeatX, repeatY, anisotropy);
  let metalnessMap = null;
  if (metalField) {
    const metalBytes = scalarFieldToRgbaBytes(metalField, w, h);
    metalnessMap = bytesToTexture(metalBytes, w, h, false, repeatX, repeatY, anisotropy);
  }

  const result = {
    map: mapTex,
    normalMap,
    roughnessMap,
    preset: presetName || 'custom',
    size: w,
    dispose() {
      mapTex.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
      if (metalnessMap) metalnessMap.dispose();
    },
  };
  if (metalnessMap) {
    result.metalnessMap = metalnessMap;
  }
  return result;
}

// =========================================================================
// 2. Biome HDRI Procedural Sky & IBL Environment (10 Presets)
// =========================================================================
export const BIOME_PRESET_NAMES = Object.freeze([
  'alpine-gold',
  'toy-morning',
  'toy-garden',
  'toy-midnight',
  'autumn-uk',
  'california-sunset',
  'tuscan-gp',
  'wet-twilight',
  'ladakh-pass',
  'abyss-sanctum',
]);

const BIOME_PRESETS = Object.freeze({
  'alpine-gold': Object.freeze({
    sunDir: [-0.46, 0.28, -0.84],
    envIntensity: 1.22,
    zenith: [0.11, 0.24, 0.52],
    midSky: [0.58, 0.52, 0.44],
    horizon: [1.85, 1.22, 0.62],
    ground: [0.14, 0.16, 0.12],
    horizonBand: [1.15, 0.68, 0.28],
    mieColor: [2.4, 1.55, 0.78],
    sunCore: [6.4, 4.9, 2.8],
    oppositeRim: [0.42, 0.55, 0.85],
    accentHotspots: 0.0,
    skyZenithHex: 0x1e3f78,
    skyHorizonHex: 0xeeab63,
    skyGroundHex: 0x263124,
    rayleigh: [0.22, 0.45, 0.86],
    mieCoeff: 0.58,
    mieG: 0.76,
    sunDisk: 1.8,
    stars: 0.0,
    hazePower: 4.0,
    cloudTop: 0xffe0b2,
    cloudBase: 0x5c5360,
    cloudOpacity: 0.52,
    windX: 3.4,
    windZ: 1.2,
  }),
  'toy-morning': Object.freeze({
    sunDir: [0.42, 0.66, -0.62],
    envIntensity: 1.28,
    zenith: [0.42, 0.68, 0.96],
    midSky: [0.82, 0.90, 0.98],
    horizon: [1.65, 1.58, 1.42],
    ground: [0.46, 0.36, 0.26],
    horizonBand: [0.85, 0.78, 0.64],
    mieColor: [2.1, 1.92, 1.52],
    sunCore: [6.2, 5.8, 4.8],
    oppositeRim: [0.72, 0.82, 0.96],
    accentHotspots: 1.0,
    skyZenithHex: 0x62a8eb,
    skyHorizonHex: 0xfff0d4,
    skyGroundHex: 0x8a6c4e,
    rayleigh: [0.34, 0.58, 0.92],
    mieCoeff: 0.42,
    mieG: 0.68,
    sunDisk: 1.5,
    stars: 0.0,
    hazePower: 3.4,
    cloudTop: 0xffffff,
    cloudBase: 0xc2d4e8,
    cloudOpacity: 0.34,
    windX: 2.0,
    windZ: 0.8,
  }),
  'toy-garden': Object.freeze({
    sunDir: [0.36, 0.58, -0.73],
    envIntensity: 1.24,
    zenith: [0.20, 0.52, 0.94],
    midSky: [0.58, 0.82, 0.98],
    horizon: [1.45, 1.56, 1.42],
    ground: [0.18, 0.36, 0.14],
    horizonBand: [0.65, 0.78, 0.56],
    mieColor: [2.2, 1.95, 1.35],
    sunCore: [6.5, 5.9, 4.3],
    oppositeRim: [0.42, 0.74, 0.48],
    accentHotspots: 0.0,
    skyZenithHex: 0x2e7ee0,
    skyHorizonHex: 0xdff2e2,
    skyGroundHex: 0x2f5e28,
    rayleigh: [0.26, 0.56, 0.95],
    mieCoeff: 0.44,
    mieG: 0.72,
    sunDisk: 1.75,
    stars: 0.0,
    hazePower: 3.6,
    cloudTop: 0xffffff,
    cloudBase: 0x99b8d4,
    cloudOpacity: 0.54,
    windX: 2.6,
    windZ: 1.4,
  }),
  'toy-midnight': Object.freeze({
    sunDir: [-0.28, 0.52, -0.81],
    envIntensity: 1.08,
    zenith: [0.04, 0.06, 0.18],
    midSky: [0.10, 0.13, 0.32],
    horizon: [0.36, 0.28, 0.52],
    ground: [0.09, 0.07, 0.14],
    horizonBand: [0.58, 0.38, 0.26],
    mieColor: [1.25, 1.10, 1.45],
    sunCore: [4.2, 4.4, 5.4],
    oppositeRim: [0.95, 0.58, 0.28],
    accentHotspots: 2.0,
    skyZenithHex: 0x0b112c,
    skyHorizonHex: 0x3b2d5c,
    skyGroundHex: 0x161224,
    rayleigh: [0.14, 0.20, 0.52],
    mieCoeff: 0.46,
    mieG: 0.72,
    sunDisk: 1.25,
    stars: 0.95,
    hazePower: 4.4,
    cloudTop: 0x7c75b0,
    cloudBase: 0x1b1a36,
    cloudOpacity: 0.36,
    windX: 1.6,
    windZ: 0.6,
  }),
  'autumn-uk': Object.freeze({
    sunDir: [-0.52, 0.24, -0.82],
    envIntensity: 1.12,
    zenith: [0.18, 0.24, 0.32],
    midSky: [0.52, 0.44, 0.38],
    horizon: [1.28, 0.92, 0.58],
    ground: [0.22, 0.14, 0.08],
    horizonBand: [0.78, 0.48, 0.22],
    mieColor: [1.65, 1.15, 0.68],
    sunCore: [4.6, 3.5, 2.1],
    oppositeRim: [0.36, 0.44, 0.52],
    accentHotspots: 0.0,
    skyZenithHex: 0x33404f,
    skyHorizonHex: 0xc99362,
    skyGroundHex: 0x3b2616,
    rayleigh: [0.28, 0.34, 0.44],
    mieCoeff: 0.62,
    mieG: 0.68,
    sunDisk: 0.95,
    stars: 0.0,
    hazePower: 3.2,
    cloudTop: 0xd9b38c,
    cloudBase: 0x3a404a,
    cloudOpacity: 0.72,
    windX: 4.5,
    windZ: 2.2,
  }),
  'california-sunset': Object.freeze({
    sunDir: [-0.56, 0.17, -0.81],
    envIntensity: 1.26,
    zenith: [0.14, 0.14, 0.38],
    midSky: [0.74, 0.34, 0.42],
    horizon: [2.25, 0.96, 0.44],
    ground: [0.16, 0.10, 0.14],
    horizonBand: [1.35, 0.52, 0.32],
    mieColor: [2.8, 1.32, 0.68],
    sunCore: [6.7, 4.4, 2.2],
    oppositeRim: [0.46, 0.26, 0.66],
    accentHotspots: 0.0,
    skyZenithHex: 0x26245e,
    skyHorizonHex: 0xf47a4c,
    skyGroundHex: 0x2c1b28,
    rayleigh: [0.34, 0.26, 0.68],
    mieCoeff: 0.74,
    mieG: 0.80,
    sunDisk: 2.1,
    stars: 0.12,
    hazePower: 4.8,
    cloudTop: 0xffa870,
    cloudBase: 0x4b294c,
    cloudOpacity: 0.58,
    windX: 3.2,
    windZ: 1.8,
  }),
  'tuscan-gp': Object.freeze({
    sunDir: [0.48, 0.36, -0.80],
    envIntensity: 1.24,
    zenith: [0.12, 0.32, 0.68],
    midSky: [0.48, 0.62, 0.78],
    horizon: [1.68, 1.28, 0.82],
    ground: [0.24, 0.22, 0.14],
    horizonBand: [0.95, 0.68, 0.34],
    mieColor: [2.35, 1.72, 0.98],
    sunCore: [6.5, 5.3, 3.4],
    oppositeRim: [0.36, 0.54, 0.82],
    accentHotspots: 0.0,
    skyZenithHex: 0x1e53a4,
    skyHorizonHex: 0xf0c284,
    skyGroundHex: 0x403b25,
    rayleigh: [0.22, 0.48, 0.88],
    mieCoeff: 0.52,
    mieG: 0.76,
    sunDisk: 1.85,
    stars: 0.0,
    hazePower: 3.9,
    cloudTop: 0xfff0d4,
    cloudBase: 0x6c7c94,
    cloudOpacity: 0.46,
    windX: 2.8,
    windZ: 1.0,
  }),
  'wet-twilight': Object.freeze({
    sunDir: [-0.38, 0.14, -0.91],
    envIntensity: 1.14,
    zenith: [0.04, 0.09, 0.18],
    midSky: [0.14, 0.24, 0.38],
    horizon: [0.68, 0.52, 0.58],
    ground: [0.06, 0.09, 0.12],
    horizonBand: [0.54, 0.38, 0.34],
    mieColor: [1.15, 0.88, 0.82],
    sunCore: [3.8, 2.9, 2.4],
    oppositeRim: [0.22, 0.44, 0.64],
    accentHotspots: 0.0,
    skyZenithHex: 0x0c1930,
    skyHorizonHex: 0x5c5368,
    skyGroundHex: 0x101820,
    rayleigh: [0.14, 0.26, 0.48],
    mieCoeff: 0.52,
    mieG: 0.70,
    sunDisk: 0.65,
    stars: 0.24,
    hazePower: 3.8,
    cloudTop: 0x6b7e96,
    cloudBase: 0x15202e,
    cloudOpacity: 0.76,
    windX: 5.2,
    windZ: 2.6,
  }),
  'ladakh-pass': Object.freeze({
    sunDir: [-0.39, 0.59, -0.71],
    envIntensity: 1.26,
    zenith: [0.04, 0.14, 0.48],
    midSky: [0.34, 0.58, 0.90],
    horizon: [1.58, 1.82, 2.12],
    ground: [0.16, 0.18, 0.21],
    horizonBand: [0.68, 0.84, 1.08],
    mieColor: [2.25, 2.18, 1.98],
    sunCore: [6.7, 6.5, 5.9],
    oppositeRim: [0.46, 0.66, 0.96],
    accentHotspots: 0.0,
    skyZenithHex: 0x0b2e75,
    skyHorizonHex: 0xd9ecfa,
    skyGroundHex: 0x3b444f,
    rayleigh: [0.16, 0.42, 0.94],
    mieCoeff: 0.34,
    mieG: 0.78,
    sunDisk: 2.15,
    stars: 0.0,
    hazePower: 4.8,
    cloudTop: 0xffffff,
    cloudBase: 0x8ea8c6,
    cloudOpacity: 0.44,
    windX: 4.2,
    windZ: 1.6,
    fogColor: 0xb9d2ec,
    fogDensity: 0.00115,
    ambientColor: 0x8ca9c9,
    ambientIntensity: 0.12,
    sunColor: 0xfff8ed,
    sunIntensity: 2.55,
    hemiSky: 0x9ec6f7,
    hemiGround: 0x4a4e54,
    hemiIntensity: 0.58,
  }),
  'abyss-sanctum': Object.freeze({
    sunDir: [-0.30, 0.58, -0.76],
    envIntensity: 1.16,
    zenith: [0.035, 0.11, 0.19],
    midSky: [0.08, 0.24, 0.34],
    horizon: [0.22, 0.58, 0.68],
    ground: [0.05, 0.11, 0.14],
    horizonBand: [0.18, 0.56, 0.58],
    mieColor: [0.36, 1.18, 1.12],
    sunCore: [2.4, 4.6, 4.2],
    oppositeRim: [0.18, 0.62, 0.58],
    accentHotspots: 0.0,
    skyZenithHex: 0x071422,
    skyHorizonHex: 0x0e2b3d,
    skyGroundHex: 0x05101a,
    rayleigh: [0.018, 0.075, 0.115],
    mieCoeff: 0.16,
    mieG: 0.64,
    sunDisk: 0.30,
    stars: 0.18,
    hazePower: 3.4,
    cloudTop: 0x267486,
    cloudBase: 0x091b29,
    cloudOpacity: 0.38,
    windX: 1.2,
    windZ: 0.5,
    fogColor: 0x0b2435,
    fogDensity: 0.0042,
    ambientColor: 0x164458,
    ambientIntensity: 0.13,
    sunColor: 0x7ef2e2,
    sunIntensity: 1.75,
    hemiSky: 0x1e6b7c,
    hemiGround: 0x0b1f2c,
    hemiIntensity: 0.62,
  }),
});

const BIOME_PMREM_VERT = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BIOME_PMREM_FRAG = `
  uniform vec3 uSunDir;
  uniform vec3 uZenith;
  uniform vec3 uMidSky;
  uniform vec3 uHorizon;
  uniform vec3 uGround;
  uniform vec3 uHorizonBand;
  uniform vec3 uMieColor;
  uniform vec3 uSunCore;
  uniform vec3 uOppositeRim;
  uniform float uHotspots;
  varying vec3 vDir;

  void main() {
    vec3 d = normalize(vDir);
    vec3 sDir = normalize(uSunDir);
    float elev = d.y;
    float zen = max(0.0, elev);
    float mu = max(0.0, dot(d, sDir));

    vec3 sky = mix(uHorizon, uMidSky, smoothstep(0.0, 0.28, zen));
    sky = mix(sky, uZenith, smoothstep(0.20, 0.86, zen));

    float hBand = exp(-abs(elev) * 8.5);
    sky += uHorizonBand * hBand * 0.62;

    float mieGlow = pow(max(0.0001, mu), 12.0);
    float sunCore = smoothstep(0.984, 0.9985, dot(d, sDir));
    sky += uMieColor * mieGlow * 0.85;
    sky += uSunCore * sunCore;

    vec3 oppDir = normalize(vec3(-sDir.x, 0.14, -sDir.z));
    float oppRim = pow(max(0.0001, dot(d, oppDir)), 4.5);
    sky += uOppositeRim * oppRim * 0.48;

    if (uHotspots > 0.5 && uHotspots < 1.5) {
      float winPanel = smoothstep(0.84, 0.95, dot(d, normalize(vec3(0.65, 0.45, -0.60))));
      float softPanel = smoothstep(0.80, 0.94, dot(d, normalize(vec3(-0.72, 0.52, 0.44))));
      sky += vec3(3.4, 3.2, 2.8) * winPanel + vec3(1.8, 2.0, 2.3) * softPanel;
    } else if (uHotspots >= 1.5) {
      float f1 = pow(max(0.0001, dot(d, normalize(vec3(0.82, 0.24, -0.52)))), 18.0);
      float f2 = pow(max(0.0001, dot(d, normalize(vec3(-0.76, 0.30, -0.58)))), 18.0);
      float f3 = pow(max(0.0001, dot(d, normalize(vec3(0.20, 0.26, 0.94)))), 16.0);
      float f4 = pow(max(0.0001, dot(d, normalize(vec3(-0.55, 0.22, 0.80)))), 16.0);
      sky += vec3(3.6, 2.2, 0.9) * (f1 + f3) + vec3(1.4, 2.4, 3.6) * f2 + vec3(2.8, 1.4, 2.6) * f4;
    }

    vec3 col = mix(uGround, sky, smoothstep(-0.07, 0.04, elev));
    col = min(col, vec3(6.8));
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  }
`;

const BIOME_SKYDOME_VERT = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vec4 clipPos = projectionMatrix * mvPos;
    gl_Position = vec4(clipPos.xy, clipPos.w * 0.9999, clipPos.w);
  }
`;

const BIOME_SKYDOME_FRAG = `
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform vec3 uRayleigh;
  uniform vec3 uMieColor;
  uniform float uMieCoeff;
  uniform float uMieG;
  uniform vec3 uZenithColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uGroundColor;
  uniform float uStars;
  uniform float uSunDisk;
  uniform float uHazePower;
  varying vec3 vDir;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  void main() {
    vec3 dir = normalize(vDir);
    vec3 sunDir = normalize(uSunDir);
    float mu = dot(dir, sunDir);
    float elev = dir.y;
    float zen = max(0.0, elev);

    float opticalDepth = 1.0 / (zen + 0.14);
    float rayleighPhase = 0.75 * (1.0 + mu * mu);
    vec3 rayleighScatter = uRayleigh * rayleighPhase * (1.0 - exp(-opticalDepth * 0.34));

    float g = uMieG;
    float g2 = g * g;
    float miePhase = (1.0 - g2) / (4.0 * 3.14159265 * pow(max(0.001, 1.0 + g2 - 2.0 * g * mu), 1.5));
    float horizonBoost = pow(max(0.0001, 1.0 - zen), uHazePower);
    vec3 mieScatter = uMieColor * uMieCoeff * (miePhase * 0.20 + horizonBoost * 0.50);

    vec3 sky = mix(uHorizonColor, uZenithColor, pow(max(0.0001, zen), 0.52));
    sky += rayleighScatter * 0.44 + mieScatter;

    float disk = smoothstep(0.9982, 0.9996, mu) * uSunDisk;
    sky += uMieColor * disk * 2.0;

    if (uStars > 0.02 && elev > 0.04) {
      vec3 grid = floor(dir * 260.0);
      float rnd = hash31(grid);
      if (rnd > 0.9952) {
        float twinkle = 0.65 + 0.35 * sin(uTime * 2.4 + rnd * 900.0);
        sky += vec3(0.86, 0.92, 1.0) * twinkle * uStars * smoothstep(0.04, 0.28, elev);
      }
    }

    float veil = sin(dir.x * 6.0 + uTime * 0.035) * cos(dir.z * 5.0 - uTime * 0.028) * 0.5 + 0.5;
    sky += uHorizonColor * veil * smoothstep(0.0, 0.22, elev) * (1.0 - smoothstep(0.25, 0.72, elev)) * 0.12;

    vec3 col = mix(uGroundColor, sky, smoothstep(-0.08, 0.02, elev));
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function bakeBiomeEquirectFallback(renderer, cfg) {
  if (!HAS_DOM || !isValidWebGLRenderer(renderer)) {
    const w = 32;
    const h = 16;
    const data = new Uint8Array(w * h * 4);
    const zen = new THREE.Color(cfg.skyZenithHex);
    const hor = new THREE.Color(cfg.skyHorizonHex);
    const gnd = new THREE.Color(cfg.skyGroundHex);
    const tmp = new THREE.Color();
    for (let y = 0; y < h; y += 1) {
      const v = y / (h - 1);
      if (v < 0.5) tmp.copy(zen).lerp(hor, v * 2);
      else tmp.copy(hor).lerp(gnd, (v - 0.5) * 2);
      const cr = clamp(Math.round(tmp.r * 255), 0, 255);
      const cg = clamp(Math.round(tmp.g * 255), 0, 255);
      const cb = clamp(Math.round(tmp.b * 255), 0, 255);
      for (let x = 0; x < w; x += 1) {
        const o = (y * w + x) * 4;
        data[o] = cr;
        data[o + 1] = cg;
        data[o + 2] = cb;
        data[o + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return {
      envMap: tex,
      isHdrEnvironment: true,
      dispose() {
        tex.dispose();
      },
    };
  }

  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const zenCol = `#${new THREE.Color(cfg.skyZenithHex).getHexString()}`;
  const horCol = `#${new THREE.Color(cfg.skyHorizonHex).getHexString()}`;
  const gndCol = `#${new THREE.Color(cfg.skyGroundHex).getHexString()}`;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, zenCol);
  grad.addColorStop(0.46, horCol);
  grad.addColorStop(0.56, horCol);
  grad.addColorStop(1.0, gndCol);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const sDir = new THREE.Vector3(...cfg.sunDir).normalize();
  const sunU = (Math.atan2(sDir.x, -sDir.z) / TAU + 1) % 1;
  const sunV = clamp(0.5 - Math.asin(clamp(sDir.y, -1, 1)) / Math.PI, 0.08, 0.48);
  const sx = sunU * w;
  const sy = sunV * h;
  const sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, 86);
  sg.addColorStop(0, 'rgba(255,248,220,0.96)');
  sg.addColorStop(0.4, 'rgba(255,200,130,0.42)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(sx - 86, sy - 86, 172, 172);

  const eqTex = new THREE.CanvasTexture(c);
  eqTex.mapping = THREE.EquirectangularReflectionMapping;
  eqTex.colorSpace = THREE.SRGBColorSpace;
  eqTex.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(eqTex);
  pmrem.dispose();
  eqTex.dispose();

  return {
    envMap: envRT.texture,
    isHdrEnvironment: true,
    dispose() {
      envRT.dispose();
    },
  };
}

function bakeBiomeHdriPmrem(renderer, cfg) {
  if (!isValidWebGLRenderer(renderer)) {
    return bakeBiomeEquirectFallback(renderer, cfg);
  }
  try {
    const envScene = new THREE.Scene();
    const envGeo = new THREE.SphereGeometry(40, 32, 20);
    const sDir = new THREE.Vector3(...cfg.sunDir).normalize();
    const envMat = new THREE.ShaderMaterial({
      uniforms: {
        uSunDir: { value: sDir },
        uZenith: { value: new THREE.Vector3(...cfg.zenith) },
        uMidSky: { value: new THREE.Vector3(...cfg.midSky) },
        uHorizon: { value: new THREE.Vector3(...cfg.horizon) },
        uGround: { value: new THREE.Vector3(...cfg.ground) },
        uHorizonBand: { value: new THREE.Vector3(...cfg.horizonBand) },
        uMieColor: { value: new THREE.Vector3(...cfg.mieColor) },
        uSunCore: {
          value: new THREE.Vector3(
            Math.min(6.8, cfg.sunCore[0]),
            Math.min(6.8, cfg.sunCore[1]),
            Math.min(6.8, cfg.sunCore[2])
          ),
        },
        uOppositeRim: { value: new THREE.Vector3(...cfg.oppositeRim) },
        uHotspots: { value: cfg.accentHotspots || 0.0 },
      },
      vertexShader: BIOME_PMREM_VERT,
      fragmentShader: BIOME_PMREM_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      toneMapped: false,
    });
    const dome = new THREE.Mesh(envGeo, envMat);
    envScene.add(dome);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(envScene, 0.04, 0.1, 100);
    pmrem.dispose();
    envGeo.dispose();
    envMat.dispose();

    return {
      envMap: envRT.texture,
      isHdrEnvironment: true,
      dispose() {
        envRT.dispose();
      },
    };
  } catch {
    return bakeBiomeEquirectFallback(renderer, cfg);
  }
}

export function buildBiomeHdriEnvironment(renderer, scene, preset = 'alpine-gold', opts = {}) {
  let activePreset = BIOME_PRESETS[preset] ? preset : 'alpine-gold';
  let bakedPreset = activePreset;
  let cfg = BIOME_PRESETS[activePreset];
  let skyVisible = opts.skyVisible !== false;
  let envIntensity = Number.isFinite(opts.intensity) ? opts.intensity : cfg.envIntensity;
  let elapsed = 0;
  let disposed = false;

  const sunDir = new THREE.Vector3(...cfg.sunDir).normalize();
  const skyUniforms = {
    uTime: { value: 0.0 },
    uSunDir: { value: sunDir.clone() },
    uRayleigh: { value: new THREE.Vector3(...cfg.rayleigh) },
    uMieColor: { value: new THREE.Vector3(...cfg.mieColor).multiplyScalar(0.45) },
    uMieCoeff: { value: cfg.mieCoeff },
    uMieG: { value: cfg.mieG },
    uZenithColor: { value: new THREE.Color(cfg.skyZenithHex) },
    uHorizonColor: { value: new THREE.Color(cfg.skyHorizonHex) },
    uGroundColor: { value: new THREE.Color(cfg.skyGroundHex) },
    uStars: { value: cfg.stars },
    uSunDisk: { value: cfg.sunDisk },
    uHazePower: { value: cfg.hazePower },
  };

  const skyGeo = new THREE.SphereGeometry(opts.radius || 220, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: BIOME_SKYDOME_VERT,
    fragmentShader: BIOME_SKYDOME_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.name = 'biome-sky-dome';
  skyMesh.frustumCulled = false;
  skyMesh.renderOrder = -10;
  skyMesh.visible = skyVisible;

  let envBundle = bakeBiomeHdriPmrem(renderer, cfg);
  if (scene) {
    scene.add(skyMesh);
    scene.environment = envBundle.envMap;
    scene.environmentIntensity = skyVisible ? envIntensity : 0;
  }

  const includeClouds = opts.clouds !== false;
  const cloudLayer = includeClouds
    ? createVolumetricCloudLayer({
        count: opts.cloudCount !== undefined ? opts.cloudCount : 48,
        minY: opts.cloudMinY !== undefined ? opts.cloudMinY : 44,
        maxY: opts.cloudMaxY !== undefined ? opts.cloudMaxY : 82,
        spread: opts.cloudSpread !== undefined ? opts.cloudSpread : 220,
        windX: opts.windX !== undefined ? opts.windX : cfg.windX,
        windZ: opts.windZ !== undefined ? opts.windZ : cfg.windZ,
        topColor: cfg.cloudTop,
        baseColor: cfg.cloudBase,
        sunDir,
        opacity: cfg.cloudOpacity,
        seed: opts.seed !== undefined ? opts.seed : 2027,
      })
    : null;
  if (cloudLayer && scene) {
    cloudLayer.setVisible(skyVisible);
    scene.add(cloudLayer.group);
  }

  const _tmpSun = new THREE.Vector3();
  const _tmpRay = new THREE.Vector3();
  const _tmpMie = new THREE.Vector3();
  const _tmpZen = new THREE.Color();
  const _tmpHor = new THREE.Color();
  const _tmpGnd = new THREE.Color();
  const _tmpCTop = new THREE.Color();
  const _tmpCBase = new THREE.Color();

  function setPreset(name, blend = 1) {
    if (disposed) return activePreset;
    const key = BIOME_PRESETS[name] ? name : 'alpine-gold';
    const next = BIOME_PRESETS[key];
    const t = clamp(Number.isFinite(blend) ? blend : 1, 0, 1);

    _tmpSun.set(...next.sunDir).normalize();
    _tmpRay.set(...next.rayleigh);
    _tmpMie.set(...next.mieColor).multiplyScalar(0.45);
    _tmpZen.setHex(next.skyZenithHex);
    _tmpHor.setHex(next.skyHorizonHex);
    _tmpGnd.setHex(next.skyGroundHex);

    if (t >= 0.999) {
      sunDir.copy(_tmpSun);
      skyUniforms.uSunDir.value.copy(sunDir);
      skyUniforms.uRayleigh.value.copy(_tmpRay);
      skyUniforms.uMieColor.value.copy(_tmpMie);
      skyUniforms.uMieCoeff.value = next.mieCoeff;
      skyUniforms.uMieG.value = next.mieG;
      skyUniforms.uZenithColor.value.copy(_tmpZen);
      skyUniforms.uHorizonColor.value.copy(_tmpHor);
      skyUniforms.uGroundColor.value.copy(_tmpGnd);
      skyUniforms.uStars.value = next.stars;
      skyUniforms.uSunDisk.value = next.sunDisk;
      skyUniforms.uHazePower.value = next.hazePower;
      envIntensity = next.envIntensity;

      if (cloudLayer) {
        cloudLayer.uniforms.uTopColor.value.setHex(next.cloudTop);
        cloudLayer.uniforms.uBaseColor.value.setHex(next.cloudBase);
        cloudLayer.uniforms.uSunDir.value.copy(sunDir);
        cloudLayer.uniforms.uOpacity.value = next.cloudOpacity;
      }

      activePreset = key;
      cfg = next;
      if (bakedPreset !== key) {
        const prev = envBundle;
        envBundle = bakeBiomeHdriPmrem(renderer, next);
        bakedPreset = key;
        if (scene) {
          scene.environment = envBundle.envMap;
          scene.environmentIntensity = skyVisible ? envIntensity : 0;
        }
        prev.dispose();
      } else if (scene) {
        scene.environmentIntensity = skyVisible ? envIntensity : 0;
      }
    } else if (t > 0) {
      sunDir.lerp(_tmpSun, t).normalize();
      skyUniforms.uSunDir.value.copy(sunDir);
      skyUniforms.uRayleigh.value.lerp(_tmpRay, t);
      skyUniforms.uMieColor.value.lerp(_tmpMie, t);
      skyUniforms.uMieCoeff.value = lerp(skyUniforms.uMieCoeff.value, next.mieCoeff, t);
      skyUniforms.uMieG.value = lerp(skyUniforms.uMieG.value, next.mieG, t);
      skyUniforms.uZenithColor.value.lerp(_tmpZen, t);
      skyUniforms.uHorizonColor.value.lerp(_tmpHor, t);
      skyUniforms.uGroundColor.value.lerp(_tmpGnd, t);
      skyUniforms.uStars.value = lerp(skyUniforms.uStars.value, next.stars, t);
      skyUniforms.uSunDisk.value = lerp(skyUniforms.uSunDisk.value, next.sunDisk, t);
      skyUniforms.uHazePower.value = lerp(skyUniforms.uHazePower.value, next.hazePower, t);
      envIntensity = lerp(envIntensity, next.envIntensity, t);
      if (scene && skyVisible) {
        scene.environmentIntensity = envIntensity;
      }
      if (cloudLayer) {
        _tmpCTop.setHex(next.cloudTop);
        _tmpCBase.setHex(next.cloudBase);
        cloudLayer.uniforms.uTopColor.value.lerp(_tmpCTop, t);
        cloudLayer.uniforms.uBaseColor.value.lerp(_tmpCBase, t);
        cloudLayer.uniforms.uSunDir.value.copy(sunDir);
        cloudLayer.uniforms.uOpacity.value = lerp(cloudLayer.uniforms.uOpacity.value, next.cloudOpacity, t);
      }
      activePreset = key;
    }

    return activePreset;
  }

  function setIntensity(v) {
    if (!Number.isFinite(v)) return envIntensity;
    envIntensity = Math.max(0, v);
    if (scene && skyVisible) {
      scene.environmentIntensity = envIntensity;
    }
    return envIntensity;
  }

  function setSkyVisible(on) {
    skyVisible = Boolean(on);
    skyMesh.visible = skyVisible;
    if (cloudLayer) cloudLayer.setVisible(skyVisible);
    if (scene) {
      scene.environmentIntensity = skyVisible ? envIntensity : 0;
    }
  }

  function update(dt, camPos = null) {
    if (disposed) return;
    const cdt = clamp(Number(dt) || 0, 0, 0.1);
    elapsed += cdt;
    skyUniforms.uTime.value = elapsed;
    if (camPos) {
      skyMesh.position.set(
        Number.isFinite(camPos.x) ? camPos.x : 0,
        Number.isFinite(camPos.y) ? camPos.y : 0,
        Number.isFinite(camPos.z) ? camPos.z : 0
      );
    }
    if (cloudLayer) {
      cloudLayer.update(cdt, camPos, 0);
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (skyMesh.parent) skyMesh.parent.remove(skyMesh);
    skyGeo.dispose();
    skyMat.dispose();
    if (cloudLayer) {
      if (cloudLayer.group.parent) cloudLayer.group.parent.remove(cloudLayer.group);
      cloudLayer.dispose();
    }
    if (scene && scene.environment === envBundle.envMap) {
      scene.environment = null;
    }
    envBundle.dispose();
  }

  return {
    skyDome: { mesh: skyMesh, skyMesh, uniforms: skyUniforms },
    cloudLayer,
    sunDir,
    get preset() {
      return activePreset;
    },
    get envMap() {
      return envBundle.envMap;
    },
    get isHdrEnvironment() {
      return Boolean(envBundle.isHdrEnvironment);
    },
    get fogColor() {
      return cfg.fogColor !== undefined ? cfg.fogColor : cfg.skyHorizonHex;
    },
    get fogDensity() {
      return Number.isFinite(cfg.fogDensity) ? cfg.fogDensity : 0.0014;
    },
    setPreset,
    setIntensity,
    setSkyVisible,
    update,
    dispose,
  };
}

// =========================================================================
// 3. Texel-Snapped Soft Shadow Sun Rig
// =========================================================================
function getShadowSizeForTier(tier) {
  const t = resolveTier(tier);
  if (t === 'ultra' || t === 'high') return 2048;
  if (t === 'medium') return 1024;
  return 512;
}

export function createShadowSunRig(scene, qualityTier = 'high', opts = {}) {
  let tier = resolveTier(qualityTier);
  let mapSize = getShadowSizeForTier(tier);
  let enabled = opts.enabled !== false;
  let currentRadius = Number.isFinite(opts.frustumRadius) ? opts.frustumRadius : 40;
  const lightDistance = Number.isFinite(opts.lightDistance) ? opts.lightDistance : 76;
  const lookAhead = Number.isFinite(opts.lookAhead) ? opts.lookAhead : 8.0;
  const minSunY = Number.isFinite(opts.minSunY) ? opts.minSunY : 0.52;
  const renderer = opts.renderer || null;
  const presetKey = typeof opts.preset === 'string'
    ? opts.preset
    : typeof opts.biome === 'string'
      ? opts.biome
      : null;
  const biomeDefaults = presetKey && BIOME_PRESETS[presetKey] ? BIOME_PRESETS[presetKey] : null;

  const sunDir = parseVec3Safe(
    opts.sunDir !== undefined ? opts.sunDir : biomeDefaults?.sunDir,
    -0.34,
    0.62,
    -0.71
  ).normalize();
  if (sunDir.y < minSunY) {
    sunDir.y = minSunY;
    sunDir.normalize();
  }

  const hemiLight = new THREE.HemisphereLight(
    opts.hemiSky !== undefined ? opts.hemiSky : (biomeDefaults?.hemiSky ?? 0xd2e4ff),
    opts.hemiGround !== undefined ? opts.hemiGround : (biomeDefaults?.hemiGround ?? 0x4b3828),
    Number.isFinite(opts.hemiIntensity) ? opts.hemiIntensity : (biomeDefaults?.hemiIntensity ?? 0.84)
  );

  const ambientLight = new THREE.AmbientLight(
    opts.ambientColor !== undefined ? opts.ambientColor : (biomeDefaults?.ambientColor ?? 0x8f7e6e),
    Number.isFinite(opts.ambientIntensity) ? opts.ambientIntensity : (biomeDefaults?.ambientIntensity ?? 0.34)
  );

  const dirLight = new THREE.DirectionalLight(
    opts.sunColor !== undefined ? opts.sunColor : (biomeDefaults?.sunColor ?? 0xffe0b2),
    Number.isFinite(opts.sunIntensity) ? opts.sunIntensity : (biomeDefaults?.sunIntensity ?? 2.35)
  );
  dirLight.position.copy(sunDir).multiplyScalar(lightDistance);
  dirLight.target.position.set(0, 0, 0);
  dirLight.castShadow = enabled;
  dirLight.shadow.mapSize.set(mapSize, mapSize);
  dirLight.shadow.camera.near = Number.isFinite(opts.near) ? opts.near : 4;
  dirLight.shadow.camera.far = Number.isFinite(opts.far) ? opts.far : 185;
  dirLight.shadow.camera.left = -currentRadius;
  dirLight.shadow.camera.right = currentRadius;
  dirLight.shadow.camera.top = currentRadius;
  dirLight.shadow.camera.bottom = -currentRadius;
  dirLight.shadow.bias = Number.isFinite(opts.bias) ? opts.bias : -0.0004;
  dirLight.shadow.normalBias = Number.isFinite(opts.normalBias) ? opts.normalBias : 0.035;
  dirLight.shadow.radius = Number.isFinite(opts.radius) ? opts.radius : 2.4;
  dirLight.shadow.camera.updateProjectionMatrix();

  if (renderer && renderer.shadowMap) {
    renderer.shadowMap.enabled = enabled;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }
  if (scene) {
    scene.add(hemiLight, ambientLight, dirLight, dirLight.target);
  }

  const _worldUp = new THREE.Vector3(0, 1, 0);
  const _lightDir = new THREE.Vector3();
  const _lightRight = new THREE.Vector3();
  const _lightUp = new THREE.Vector3();
  const _rawTarget = new THREE.Vector3();

  function updateTarget(worldPos, forwardVec = null, frustumRadius = currentRadius) {
    if (!worldPos) return;
    const rad = Number.isFinite(frustumRadius) && frustumRadius > 1 ? frustumRadius : currentRadius;
    if (Math.abs(rad - currentRadius) > 0.01) {
      currentRadius = rad;
      dirLight.shadow.camera.left = -rad;
      dirLight.shadow.camera.right = rad;
      dirLight.shadow.camera.top = rad;
      dirLight.shadow.camera.bottom = -rad;
      dirLight.shadow.camera.updateProjectionMatrix();
    }

    _lightDir.copy(sunDir);
    if (_lightDir.y < minSunY) _lightDir.y = minSunY;
    _lightDir.normalize();

    _lightRight.crossVectors(_worldUp, _lightDir);
    if (_lightRight.lengthSq() < 1e-5) _lightRight.set(1, 0, 0);
    _lightRight.normalize();
    _lightUp.crossVectors(_lightDir, _lightRight).normalize();

    _rawTarget.set(
      Number.isFinite(worldPos.x) ? worldPos.x : 0,
      Number.isFinite(worldPos.y) ? worldPos.y : 0,
      Number.isFinite(worldPos.z) ? worldPos.z : 0
    );
    if (forwardVec) {
      const fx = Number.isFinite(forwardVec.x) ? forwardVec.x : 0;
      const fy = Number.isFinite(forwardVec.y) ? forwardVec.y : 0;
      const fz = Number.isFinite(forwardVec.z) ? forwardVec.z : 0;
      _rawTarget.x += fx * lookAhead;
      _rawTarget.y += fy * lookAhead;
      _rawTarget.z += fz * lookAhead;
    }

    const texelSize = (currentRadius * 2) / Math.max(256, mapSize);
    const uSnap = Math.round(_rawTarget.dot(_lightRight) / texelSize) * texelSize;
    const vSnap = Math.round(_rawTarget.dot(_lightUp) / texelSize) * texelSize;
    const wSnap = Math.round(_rawTarget.dot(_lightDir) / texelSize) * texelSize;

    dirLight.target.position
      .set(0, 0, 0)
      .addScaledVector(_lightRight, uSnap)
      .addScaledVector(_lightUp, vSnap)
      .addScaledVector(_lightDir, wSnap);
    dirLight.position.copy(dirLight.target.position).addScaledVector(_lightDir, lightDistance);
    dirLight.target.updateMatrixWorld();
  }

  function setEnabled(on) {
    enabled = Boolean(on);
    dirLight.castShadow = enabled;
    if (renderer && renderer.shadowMap) {
      renderer.shadowMap.enabled = enabled;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
  }

  function setQuality(nextTier) {
    tier = resolveTier(nextTier);
    const nextSize = getShadowSizeForTier(tier);
    if (nextSize !== mapSize) {
      mapSize = nextSize;
      dirLight.shadow.mapSize.set(mapSize, mapSize);
      if (dirLight.shadow.map) {
        dirLight.shadow.map.dispose();
        dirLight.shadow.map = null;
      }
      dirLight.shadow.needsUpdate = true;
    }
  }

  function setSunDir(dir) {
    parseVec3Safe(dir, sunDir.x, sunDir.y, sunDir.z, sunDir);
    if (sunDir.lengthSq() < 1e-6) sunDir.set(-0.34, 0.62, -0.71);
    sunDir.normalize();
    if (sunDir.y < minSunY) {
      sunDir.y = minSunY;
      sunDir.normalize();
    }
  }

  function setColors(cfg = {}) {
    if (!cfg || typeof cfg !== 'object') return;
    if (cfg.sun !== undefined) parseColorSafe(cfg.sun, 0xffe0b2, dirLight.color);
    if (cfg.hemiSky !== undefined) parseColorSafe(cfg.hemiSky, 0xd2e4ff, hemiLight.color);
    if (cfg.hemiGround !== undefined) parseColorSafe(cfg.hemiGround, 0x4b3828, hemiLight.groundColor);
    if (cfg.ambient !== undefined) parseColorSafe(cfg.ambient, 0x8f7e6e, ambientLight.color);
    if (Number.isFinite(cfg.sunIntensity)) dirLight.intensity = Math.max(0, cfg.sunIntensity);
    if (Number.isFinite(cfg.hemiIntensity)) hemiLight.intensity = Math.max(0, cfg.hemiIntensity);
    if (Number.isFinite(cfg.ambientIntensity)) ambientLight.intensity = Math.max(0, cfg.ambientIntensity);
  }

  function dispose() {
    if (dirLight.shadow.map) {
      dirLight.shadow.map.dispose();
      dirLight.shadow.map = null;
    }
    if (hemiLight.parent) hemiLight.parent.remove(hemiLight);
    if (ambientLight.parent) ambientLight.parent.remove(ambientLight);
    if (dirLight.parent) dirLight.parent.remove(dirLight);
    if (dirLight.target.parent) dirLight.target.parent.remove(dirLight.target);
  }

  return {
    dirLight,
    hemiLight,
    ambientLight,
    sunDir,
    updateTarget,
    setEnabled,
    setQuality,
    setColors,
    setSunDir,
    getShadowMapSize: () => mapSize,
    getShadowType: () => 'PCFSoftShadowMap',
    isEnabled: () => enabled,
    dispose,
  };
}

// =========================================================================
// 4. Directional Culled Planar Reflections Manager
// =========================================================================
let sharedPlanarFallbackTex = null;
function getPlanarFallbackTexture() {
  if (!sharedPlanarFallbackTex) {
    sharedPlanarFallbackTex = new THREE.DataTexture(new Uint8Array([24, 38, 52, 255]), 1, 1, THREE.RGBAFormat);
    sharedPlanarFallbackTex.needsUpdate = true;
  }
  return sharedPlanarFallbackTex;
}

const PLANAR_REFLECT_VERT = `
  uniform mat4 uReflectMatrix;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec4 vReflectCoord;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vReflectCoord = uReflectMatrix * wp;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const PLANAR_REFLECT_FRAG = `
  uniform float uTime;
  uniform sampler2D uReflectTex;
  uniform float uRealPlanar;
  uniform vec3 uColor;
  uniform float uTintOpacity;
  uniform float uOpacity;
  uniform float uPuddleMask;
  uniform float uDistortion;
  uniform vec3 uSkyHorizon;
  uniform vec3 uSkyZenith;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec4 vReflectCoord;

  void main() {
    float edgeAlpha = 1.0;
    if (uPuddleMask > 0.5) {
      vec2 c = vUv * 2.0 - 1.0;
      float ang = atan(c.y, c.x);
      float wobble = 0.08 * sin(ang * 3.0 + 1.1) + 0.05 * cos(ang * 5.0 - 0.7);
      float r = length(c) + wobble;
      edgeAlpha = 1.0 - smoothstep(0.66, 0.98, r);
      if (edgeAlpha < 0.02) discard;
    }

    vec2 p = vWorldPos.xz;
    float w1 = sin(p.x * 1.45 + uTime * 1.35 + cos(p.y * 1.1 - uTime * 0.9) * 0.5);
    float w2 = cos(p.y * 1.85 - uTime * 1.55 + sin(p.x * 1.3 + uTime * 1.1) * 0.5);
    vec2 ripple = vec2(w1, w2) * uDistortion;

    vec3 N = normalize(vec3(-ripple.x * 6.0, 1.0, -ripple.y * 6.0));
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = clamp(0.28 + 0.72 * pow(max(0.0001, 1.0 - ndv), 3.0), 0.0, 1.0);

    vec3 R = reflect(-V, N);
    vec3 fallbackRef = mix(uSkyHorizon, uSkyZenith, smoothstep(-0.08, 0.62, R.y));
    vec3 reflCol = fallbackRef;

    if (uRealPlanar > 0.5) {
      float invW = 1.0 / max(0.0001, vReflectCoord.w);
      vec2 projUv = vReflectCoord.xy * invW + ripple;
      projUv = clamp(projUv, vec2(0.002), vec2(0.998));
      vec3 realSample = texture2D(uReflectTex, projUv).rgb;
      reflCol = mix(fallbackRef, realSample, 0.92);
    }

    float reflectWeight = clamp(fresnel * (1.0 - uTintOpacity * 0.55) + (1.0 - uTintOpacity) * 0.45, 0.15, 0.96);
    vec3 finalCol = mix(uColor, reflCol, reflectWeight);
    gl_FragColor = vec4(finalCol, edgeAlpha * uOpacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function createDefaultPlanarMaterial(opts = {}) {
  const isLargeWater = Boolean(opts.isLargeWater);
  const puddleMask = opts.puddleShape !== undefined ? Boolean(opts.puddleShape) : !isLargeWater;
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uReflectTex: { value: getPlanarFallbackTexture() },
      uReflectMatrix: { value: new THREE.Matrix4() },
      uRealPlanar: { value: 0.0 },
      uColor: { value: parseColorSafe(opts.color, isLargeWater ? 0x163848 : 0x1d252e) },
      uTintOpacity: { value: clamp(opts.tintOpacity !== undefined ? opts.tintOpacity : 0.32, 0, 1) },
      uOpacity: { value: clamp(opts.opacity !== undefined ? opts.opacity : 0.9, 0.05, 1) },
      uPuddleMask: { value: puddleMask ? 1.0 : 0.0 },
      uDistortion: { value: opts.distortion !== undefined ? opts.distortion : (isLargeWater ? 0.014 : 0.008) },
      uSkyHorizon: { value: parseColorSafe(opts.skyHorizon, 0xc8d8e6) },
      uSkyZenith: { value: parseColorSafe(opts.skyZenith, 0x2d4f78) },
    },
    vertexShader: PLANAR_REFLECT_VERT,
    fragmentShader: PLANAR_REFLECT_FRAG,
    transparent: true,
    depthWrite: isLargeWater,
    polygonOffset: !isLargeWater,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}

function getReflectorSize(tier, isLargeWater) {
  const t = resolveTier(tier);
  if (t === 'eco') return 0;
  if (t === 'medium') return isLargeWater ? 256 : 192;
  return isLargeWater ? 384 : 256;
}

export function createDirectionalPlanarManager(renderer, qualityTier = 'high') {
  let tier = resolveTier(qualityTier);
  let enabled = true;
  let lastRenderedCount = 0;
  let elapsed = 0;
  let disposed = false;

  const entries = [];
  const hideList = [];
  const _camPos = new THREE.Vector3();
  const _camFwd = new THREE.Vector3();
  const _worldPos = new THREE.Vector3();
  const _projScreen = new THREE.Matrix4();
  const _frustum = new THREE.Frustum();
  const _sphere = new THREE.Sphere();

  function buildReflectorForEntry(entry) {
    if (!isValidWebGLRenderer(renderer)) return null;
    const rtSize = getReflectorSize(tier, entry.isLargeWater);
    if (rtSize <= 0) return null;
    try {
      const refl = createPlanarReflector(renderer, {
        reflectY: entry.planeY,
        size: rtSize,
        maxSize: rtSize,
        resolutionScale: tier === 'medium' ? 0.32 : 0.42,
        clipBias: entry.clipBias,
        enabled,
        forceEnable: true,
      });
      if (entry.material && entry.material.uniforms) {
        if (entry.material.uniforms.uReflectTex) entry.material.uniforms.uReflectTex.value = refl.texture;
        if (entry.material.uniforms.uReflectMatrix) entry.material.uniforms.uReflectMatrix.value = refl.matrix;
        if (entry.material.uniforms.uRealPlanar) entry.material.uniforms.uRealPlanar.value = 0.0;
      }
      return refl;
    } catch {
      return null;
    }
  }

  function addReflector(opts = {}) {
    const id = opts.id || `planar-${entries.length}`;
    const width = Number.isFinite(opts.width) ? opts.width : 10;
    const height = Number.isFinite(opts.height) ? opts.height : 10;
    const isLargeWater = Boolean(opts.isLargeWater);
    const clipBias = Number.isFinite(opts.clipBias) ? opts.clipBias : 0.025;
    const forwardRange = Number.isFinite(opts.forwardRange) ? opts.forwardRange : 135;
    const backRange = Number.isFinite(opts.backRange) ? opts.backRange : 40;

    let mesh = null;
    let material = null;
    let ownedGeo = null;
    let ownedMat = null;

    if (opts.meshOrGeo && opts.meshOrGeo.isMesh) {
      mesh = opts.meshOrGeo;
      if (mesh.material && mesh.material.uniforms && mesh.material.uniforms.uReflectTex) {
        material = mesh.material;
      } else {
        material = createDefaultPlanarMaterial(opts);
        ownedMat = material;
        mesh.material = material;
      }
    } else if (opts.meshOrGeo && opts.meshOrGeo.isBufferGeometry) {
      material = createDefaultPlanarMaterial(opts);
      ownedMat = material;
      mesh = new THREE.Mesh(opts.meshOrGeo, material);
    } else {
      const geo = new THREE.PlaneGeometry(width, height, 1, 1);
      let preRotateFlat = true;
      if (opts.rotation) {
        const rx = Array.isArray(opts.rotation) ? Number(opts.rotation[0]) || 0 : Number(opts.rotation.x) || 0;
        if (Math.abs(rx + Math.PI * 0.5) < 0.35 || Math.abs(rx - Math.PI * 0.5) < 0.35) {
          preRotateFlat = false;
        }
      }
      if (preRotateFlat) geo.rotateX(-Math.PI * 0.5);
      ownedGeo = geo;
      material = createDefaultPlanarMaterial(opts);
      ownedMat = material;
      mesh = new THREE.Mesh(geo, material);
    }

    mesh.name = id;
    mesh.renderOrder = opts.renderOrder !== undefined ? opts.renderOrder : 2;
    mesh.castShadow = false;

    if (opts.position) {
      parseVec3Safe(opts.position, 0, 0, 0, mesh.position);
    }
    if (opts.rotation !== undefined && opts.rotation !== null) {
      if (typeof opts.rotation === 'number') {
        mesh.rotation.y = opts.rotation;
      } else if (Array.isArray(opts.rotation)) {
        mesh.rotation.order = 'YXZ';
        mesh.rotation.set(
          Number(opts.rotation[0]) || 0,
          Number(opts.rotation[1]) || 0,
          Number(opts.rotation[2]) || 0
        );
      } else if (opts.rotation.isEuler) {
        mesh.rotation.copy(opts.rotation);
      } else if (typeof opts.rotation === 'object') {
        mesh.rotation.order = 'YXZ';
        mesh.rotation.set(
          Number(opts.rotation.x) || 0,
          Number(opts.rotation.y) || 0,
          Number(opts.rotation.z) || 0
        );
      }
    }

    const localCenter = new THREE.Vector3();
    let geoRadius = Math.hypot(width * 0.5, height * 0.5);
    if (mesh.geometry && typeof mesh.geometry.computeBoundingSphere === 'function') {
      mesh.geometry.computeBoundingSphere();
      if (mesh.geometry.boundingSphere) {
        localCenter.copy(mesh.geometry.boundingSphere.center);
        if (Number.isFinite(mesh.geometry.boundingSphere.radius) && mesh.geometry.boundingSphere.radius > geoRadius) {
          geoRadius = mesh.geometry.boundingSphere.radius;
        }
      }
    }

    const planeY = Number.isFinite(opts.planeY) ? opts.planeY : mesh.position.y + localCenter.y;
    const boundRadius = geoRadius + 4.0;

    const entry = {
      id,
      mesh,
      material,
      planeY,
      width,
      height,
      localCenter,
      boundRadius,
      clipBias,
      trackS: Number.isFinite(opts.trackS) ? opts.trackS : undefined,
      forwardRange,
      backRange,
      isLargeWater,
      activePredicate: typeof opts.activePredicate === 'function' ? opts.activePredicate : null,
      reflector: null,
      ownedGeo,
      ownedMat,
    };

    entry.reflector = buildReflectorForEntry(entry);
    entries.push(entry);
    hideList.push(mesh);

    if (opts.scene && typeof opts.scene.add === 'function' && !mesh.parent) {
      opts.scene.add(mesh);
    }

    return {
      id,
      mesh,
      material,
      get reflector() {
        return entry.reflector;
      },
      setPlaneY(y) {
        if (Number.isFinite(y)) {
          entry.planeY = y;
          if (entry.reflector) entry.reflector.setReflectY(y);
        }
      },
    };
  }

  function update(scene, camera, playerPosOrS = null, signedDeltaFn = null, dt = 0.016) {
    const totalCount = entries.length;
    if (disposed || totalCount === 0) {
      lastRenderedCount = 0;
      return { renderedCount: 0, totalCount };
    }

    elapsed += clamp(Number(dt) || 0.016, 0, 0.1);
    for (let i = 0; i < totalCount; i += 1) {
      const m = entries[i].material;
      if (m && m.uniforms && m.uniforms.uTime) {
        m.uniforms.uTime.value = elapsed;
      }
    }

    if (!enabled || tier === 'eco' || !isValidWebGLRenderer(renderer) || !scene || !camera) {
      for (let i = 0; i < totalCount; i += 1) {
        const m = entries[i].material;
        if (m && m.uniforms && m.uniforms.uRealPlanar) {
          m.uniforms.uRealPlanar.value = 0.0;
        }
      }
      lastRenderedCount = 0;
      return { renderedCount: 0, totalCount };
    }

    camera.updateMatrixWorld();
    _camPos.setFromMatrixPosition(camera.matrixWorld);
    camera.getWorldDirection(_camFwd);
    const hLen = Math.hypot(_camFwd.x, _camFwd.z) || 1;
    const fwdX = _camFwd.x / hLen;
    const fwdZ = _camFwd.z / hLen;

    let hasFrustum = false;
    if (camera.projectionMatrix && camera.matrixWorldInverse) {
      _projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      _frustum.setFromProjectionMatrix(_projScreen);
      hasFrustum = true;
    }

    const isTrackNumber = typeof playerPosOrS === 'number' && Number.isFinite(playerPosOrS);
    const refX = !isTrackNumber && playerPosOrS && Number.isFinite(playerPosOrS.x) ? playerPosOrS.x : _camPos.x;
    const refZ = !isTrackNumber && playerPosOrS && Number.isFinite(playerPosOrS.z) ? playerPosOrS.z : _camPos.z;

    let renderedCount = 0;
    for (let i = 0; i < totalCount; i += 1) {
      const entry = entries[i];
      const mat = entry.material;
      if (!entry.reflector || !entry.mesh.visible) {
        if (mat && mat.uniforms && mat.uniforms.uRealPlanar) mat.uniforms.uRealPlanar.value = 0.0;
        continue;
      }

      if (entry.activePredicate && !entry.activePredicate(playerPosOrS, camera, entry)) {
        if (mat && mat.uniforms && mat.uniforms.uRealPlanar) mat.uniforms.uRealPlanar.value = 0.0;
        continue;
      }

      entry.mesh.updateMatrixWorld();
      _worldPos.copy(entry.localCenter).applyMatrix4(entry.mesh.matrixWorld);
      const planeY = Number.isFinite(entry.planeY) ? entry.planeY : _worldPos.y;
      if (_camPos.y <= planeY + 0.03) {
        if (mat && mat.uniforms && mat.uniforms.uRealPlanar) mat.uniforms.uRealPlanar.value = 0.0;
        continue;
      }

      let inRange = true;
      if (isTrackNumber && entry.trackS !== undefined) {
        const ds =
          typeof signedDeltaFn === 'function'
            ? signedDeltaFn(entry.trackS, playerPosOrS)
            : entry.trackS - playerPosOrS;
        inRange = ds >= -entry.backRange && ds <= entry.forwardRange;
      } else {
        const dx = _worldPos.x - refX;
        const dz = _worldPos.z - refZ;
        const dist = Math.hypot(dx, dz);
        const along = dx * fwdX + dz * fwdZ;
        const maxDist = Math.max(entry.forwardRange, entry.backRange) + entry.boundRadius;
        inRange =
          dist <= maxDist &&
          along >= -(entry.backRange + entry.boundRadius) &&
          along <= entry.forwardRange + entry.boundRadius;
      }

      if (inRange && hasFrustum) {
        _sphere.center.copy(_worldPos);
        _sphere.radius = entry.boundRadius * 1.35;
        if (!_frustum.intersectsSphere(_sphere)) {
          inRange = false;
        }
      }

      if (!inRange) {
        if (mat && mat.uniforms && mat.uniforms.uRealPlanar) mat.uniforms.uRealPlanar.value = 0.0;
        continue;
      }

      let ok = false;
      try {
        ok = entry.reflector.update(scene, camera, hideList, planeY);
      } catch {
        ok = false;
      }
      if (mat && mat.uniforms && mat.uniforms.uRealPlanar) {
        mat.uniforms.uRealPlanar.value = ok ? 1.0 : 0.0;
      }
      if (ok) renderedCount += 1;
    }

    lastRenderedCount = renderedCount;
    return { renderedCount, totalCount };
  }

  function setEnabled(on) {
    enabled = Boolean(on);
    for (let i = 0; i < entries.length; i += 1) {
      const e = entries[i];
      if (e.reflector) e.reflector.setEnabled(enabled);
      if (!enabled && e.material && e.material.uniforms && e.material.uniforms.uRealPlanar) {
        e.material.uniforms.uRealPlanar.value = 0.0;
      }
    }
    if (!enabled) lastRenderedCount = 0;
  }

  function setQuality(nextTier) {
    const resolved = resolveTier(nextTier);
    if (resolved === tier) return;
    tier = resolved;
    for (let i = 0; i < entries.length; i += 1) {
      const e = entries[i];
      if (e.reflector) {
        e.reflector.dispose();
        e.reflector = null;
      }
      e.reflector = buildReflectorForEntry(e);
      if (!e.reflector && e.material && e.material.uniforms && e.material.uniforms.uRealPlanar) {
        e.material.uniforms.uRealPlanar.value = 0.0;
      }
    }
    if (tier === 'eco') lastRenderedCount = 0;
  }

  function resize(width, height) {
    let w = width;
    let h = height;
    if (!(w > 0 && h > 0) && renderer && typeof renderer.getDrawingBufferSize === 'function') {
      const sz = new THREE.Vector2();
      renderer.getDrawingBufferSize(sz);
      w = sz.x;
      h = sz.y;
    }
    if (!(w > 0 && h > 0)) return;
    for (let i = 0; i < entries.length; i += 1) {
      if (entries[i].reflector) entries[i].reflector.resize(w, h);
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < entries.length; i += 1) {
      const e = entries[i];
      if (e.reflector) e.reflector.dispose();
      if (e.ownedGeo) e.ownedGeo.dispose();
      if (e.ownedMat) e.ownedMat.dispose();
    }
    entries.length = 0;
    hideList.length = 0;
    lastRenderedCount = 0;
  }

  return {
    addReflector,
    update,
    setEnabled,
    setQuality,
    resize,
    getCount: () => entries.length,
    getActiveCount: () => lastRenderedCount,
    isEnabled: () => enabled && tier !== 'eco',
    dispose,
  };
}

// =========================================================================
// 5. Zero-GC Multi-Surface Tire Plume & Skidmark Pool
// =========================================================================
const TIRE_VFX_TIERS = Object.freeze({
  ultra: Object.freeze({ capScale: 1.0, spawnScale: 1.0 }),
  high: Object.freeze({ capScale: 0.82, spawnScale: 0.88 }),
  medium: Object.freeze({ capScale: 0.56, spawnScale: 0.62 }),
  eco: Object.freeze({ capScale: 0.30, spawnScale: 0.36 }),
});

const PLUME_SURFACES = Object.freeze({
  dirt: Object.freeze({
    hex0: [0xd99a5d, 0xc47d42, 0xe3b176],
    hex1: [0xe6c190, 0xcf945e],
    skidHex: 0x462814,
    skidLife: 16.0,
    s0: 0.36,
    s1: 1.75,
    lifeMin: 0.54,
    lifeSpan: 0.42,
    alpha: 0.64,
    drag: 2.2,
    rise: 1.7,
    stretchY: 0.94,
    additive: false,
  }),
  wet: Object.freeze({
    hex0: [0xeafcff, 0xb4f2f8, 0x8ae4f2],
    hex1: [0xd2f7fb, 0x8adce8],
    skidHex: 0x1b363e,
    skidLife: 11.0,
    s0: 0.28,
    s1: 1.4,
    lifeMin: 0.34,
    lifeSpan: 0.26,
    alpha: 0.72,
    drag: 1.9,
    rise: -4.8,
    stretchY: 1.36,
    additive: false,
  }),
  smoke: Object.freeze({
    hex0: [0xf2f5f8, 0xdbe2ea, 0xc6cfd9],
    hex1: [0xb4bec9, 0x9aa4b0],
    skidHex: 0x16181c,
    skidLife: 20.0,
    s0: 0.42,
    s1: 2.35,
    lifeMin: 0.68,
    lifeSpan: 0.52,
    alpha: 0.58,
    drag: 1.75,
    rise: 1.95,
    stretchY: 1.04,
    additive: false,
  }),
  gravel: Object.freeze({
    hex0: [0xb4aa9c, 0x988e80, 0xc6beb2],
    hex1: [0xcbc4b8, 0xa89f92],
    skidHex: 0x3b342c,
    skidLife: 14.0,
    s0: 0.26,
    s1: 1.32,
    lifeMin: 0.42,
    lifeSpan: 0.32,
    alpha: 0.62,
    drag: 2.1,
    rise: -3.2,
    stretchY: 0.98,
    additive: false,
  }),
  sparks: Object.freeze({
    hex0: [0xfff2a8, 0xffd268, 0xffe484],
    hex1: [0xff6a14, 0xff3b08],
    skidHex: 0x24201e,
    skidLife: 14.0,
    s0: 0.16,
    s1: 0.26,
    lifeMin: 0.22,
    lifeSpan: 0.22,
    alpha: 0.96,
    drag: 0.85,
    rise: -16.5,
    stretchY: 2.1,
    additive: true,
  }),
  flour: Object.freeze({
    hex0: [0xfffefb, 0xf8f4ea, 0xf2ece0],
    hex1: [0xede7db, 0xe4ddd0],
    skidHex: 0xf4eee2,
    skidLife: 16.0,
    s0: 0.34,
    s1: 1.85,
    lifeMin: 0.58,
    lifeSpan: 0.46,
    alpha: 0.72,
    drag: 3.0,
    rise: 0.85,
    stretchY: 0.9,
    additive: false,
  }),
  petals: Object.freeze({
    hex0: [0xff8cb8, 0xffd262, 0xff7090, 0xc49eff],
    hex1: [0xffb4d0, 0xffe298],
    skidHex: 0x3b5826,
    skidLife: 12.0,
    s0: 0.22,
    s1: 0.48,
    lifeMin: 0.64,
    lifeSpan: 0.52,
    alpha: 0.88,
    drag: 1.6,
    rise: -1.65,
    stretchY: 0.62,
    additive: false,
  }),
  stars: Object.freeze({
    hex0: [0xfff08a, 0x8beeff, 0xf7a8ff],
    hex1: [0xa6d8ff, 0xffc4ec],
    skidHex: 0x30245c,
    skidLife: 14.0,
    s0: 0.24,
    s1: 0.64,
    lifeMin: 0.52,
    lifeSpan: 0.44,
    alpha: 0.94,
    drag: 1.8,
    rise: 1.45,
    stretchY: 1.0,
    additive: true,
  }),
});

function createOrthoStarGeo(size = 1.0) {
  const h = size * 0.5;
  const positions = new Float32Array([
    -h, -h, 0, h, -h, 0, h, h, 0, -h, h, 0,
    0, -h, -h, 0, -h, h, 0, h, h, 0, h, -h,
    -h, 0, -h, h, 0, -h, h, 0, h, -h, 0, h,
  ]);
  const uvs = new Float32Array([
    0, 0, 1, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 1,
  ]);
  const indices = [
    0, 1, 2, 0, 2, 3,
    4, 5, 6, 4, 6, 7,
    8, 9, 10, 8, 10, 11,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createCrossedSparkGeo(width = 0.14, len = 1.0) {
  const hw = width * 0.5;
  const hl = len * 0.5;
  const positions = new Float32Array([
    -hw, 0, -hl, hw, 0, -hl, hw, 0, hl, -hw, 0, hl,
    0, -hw, -hl, 0, hw, -hl, 0, hw, hl, 0, -hw, hl,
  ]);
  const uvs = new Float32Array([
    0, 0, 1, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 1,
  ]);
  const indices = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createSoftPlumeTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const lobes = [
    [64, 62, 46, 0.78, 255],
    [45, 56, 33, 0.62, 248],
    [83, 55, 31, 0.58, 244],
    [52, 77, 32, 0.58, 234],
    [77, 76, 30, 0.54, 230],
    [63, 44, 27, 0.52, 255],
    [64, 70, 38, 0.44, 224],
  ];
  for (let i = 0; i < lobes.length; i += 1) {
    const [cx, cy, r, alpha, lum] = lobes[i];
    const g = ctx.createRadialGradient(cx, cy, r * 0.06, cx, cy, r);
    g.addColorStop(0, `rgba(${lum},${lum},${lum},${alpha})`);
    g.addColorStop(0.52, `rgba(${lum - 12},${lum - 12},${lum - 12},${(alpha * 0.56).toFixed(3)})`);
    g.addColorStop(0.84, `rgba(${lum - 24},${lum - 24},${lum - 24},${(alpha * 0.16).toFixed(3)})`);
    g.addColorStop(1, 'rgba(200,200,200,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createSparkGlowTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  const vg = ctx.createLinearGradient(0, 0, 0, 128);
  vg.addColorStop(0, 'rgba(255,255,255,0)');
  vg.addColorStop(0.2, 'rgba(255,255,255,1)');
  vg.addColorStop(0.8, 'rgba(255,255,255,0.85)');
  vg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, 64, 128);
  ctx.globalCompositeOperation = 'destination-in';
  const hg = ctx.createLinearGradient(0, 0, 64, 0);
  hg.addColorStop(0, 'rgba(255,255,255,0)');
  hg.addColorStop(0.5, 'rgba(255,255,255,1)');
  hg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hg;
  ctx.fillRect(0, 0, 64, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createSkidDecalTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 64, 0);
  bg.addColorStop(0, 'rgba(255,255,255,0)');
  bg.addColorStop(0.12, 'rgba(235,235,235,0.58)');
  bg.addColorStop(0.28, 'rgba(255,255,255,0.90)');
  bg.addColorStop(0.45, 'rgba(210,210,210,0.42)');
  bg.addColorStop(0.55, 'rgba(210,210,210,0.42)');
  bg.addColorStop(0.72, 'rgba(255,255,255,0.90)');
  bg.addColorStop(0.88, 'rgba(235,235,235,0.58)');
  bg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 64, 128);

  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  for (let y = 8; y < 120; y += 14) {
    ctx.fillRect(8, y, 18, 7);
    ctx.fillRect(38, y + 6, 18, 7);
  }

  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createLinearGradient(0, 0, 0, 128);
  mask.addColorStop(0, 'rgba(255,255,255,0)');
  mask.addColorStop(0.16, 'rgba(255,255,255,0.92)');
  mask.addColorStop(0.5, 'rgba(255,255,255,1)');
  mask.addColorStop(0.84, 'rgba(255,255,255,0.92)');
  mask.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, 64, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

const INSTANCED_TINT_VERT = `
  attribute vec4 aTint;
  varying vec2 vUv;
  varying vec4 vTint;
  void main() {
    vUv = uv;
    vTint = aTint;
    vec4 lp = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      lp = instanceMatrix * lp;
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * lp;
  }
`;

const INSTANCED_TINT_FRAG = `
  uniform sampler2D uMap;
  varying vec2 vUv;
  varying vec4 vTint;
  void main() {
    vec4 tex = texture2D(uMap, vUv);
    float alpha = tex.a * vTint.a;
    if (alpha < 0.008) discard;
    gl_FragColor = vec4(tex.rgb * vTint.rgb, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createTireVfxPool(scene, qualityTier = 'high') {
  const MAX_PLUMES = 360;
  const MAX_ADDITIVE = 144;
  const MAX_SKIDS = 320;

  let tier = resolveTier(qualityTier);
  let tierCfg = TIRE_VFX_TIERS[tier];
  let enabled = true;
  let disposed = false;

  const root = new THREE.Group();
  root.name = 'realism-tire-vfx-pool';
  if (scene && typeof scene.add === 'function') {
    scene.add(root);
  }

  const plumeTex = createSoftPlumeTexture();
  const sparkTex = createSparkGlowTexture();
  const skidTex = createSkidDecalTexture();

  const _zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  const _vPos = new THREE.Vector3();
  const _vScale = new THREE.Vector3();
  const _vDir = new THREE.Vector3();
  const _zAxis = new THREE.Vector3(0, 0, 1);
  const _qRot = new THREE.Quaternion();
  const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const _m4 = new THREE.Matrix4();
  const _cTmp = new THREE.Color();

  function buildDynamicParticlePool(maxCount, geo, tex, additive, renderOrder) {
    const tints = new Float32Array(maxCount * 4);
    const tintAttr = new THREE.InstancedBufferAttribute(tints, 4);
    tintAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aTint', tintAttr);

    const mat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: tex } },
      vertexShader: INSTANCED_TINT_VERT,
      fragmentShader: INSTANCED_TINT_FRAG,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.InstancedMesh(geo, mat, maxCount);
    mesh.frustumCulled = false;
    mesh.renderOrder = renderOrder;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < maxCount; i += 1) {
      mesh.setMatrixAt(i, _zeroMatrix);
    }
    mesh.count = 0;
    mesh.visible = false;
    mesh.instanceMatrix.needsUpdate = true;
    root.add(mesh);

    return {
      mesh,
      geo,
      mat,
      tints,
      tintAttr,
      additive,
      max: maxCount,
      cap: Math.max(8, Math.round(maxCount * tierCfg.capScale)),
      active: 0,
      evict: 0,
      x: new Float32Array(maxCount),
      y: new Float32Array(maxCount),
      z: new Float32Array(maxCount),
      vx: new Float32Array(maxCount),
      vy: new Float32Array(maxCount),
      vz: new Float32Array(maxCount),
      drag: new Float32Array(maxCount),
      rise: new Float32Array(maxCount),
      floorY: new Float32Array(maxCount),
      s0: new Float32Array(maxCount),
      s1: new Float32Array(maxCount),
      stretchY: new Float32Array(maxCount),
      rot: new Float32Array(maxCount),
      vrot: new Float32Array(maxCount),
      r0: new Float32Array(maxCount),
      g0: new Float32Array(maxCount),
      b0: new Float32Array(maxCount),
      r1: new Float32Array(maxCount),
      g1: new Float32Array(maxCount),
      b1: new Float32Array(maxCount),
      alpha: new Float32Array(maxCount),
      age: new Float32Array(maxCount),
      life: new Float32Array(maxCount),
      alignVel: new Uint8Array(maxCount),
    };
  }

  const plumePool = buildDynamicParticlePool(MAX_PLUMES, createOrthoStarGeo(1.0), plumeTex, false, 4);
  const sparkPool = buildDynamicParticlePool(MAX_ADDITIVE, createCrossedSparkGeo(0.18, 1.0), sparkTex, true, 5);

  const skidGeo = new THREE.PlaneGeometry(1.0, 1.0);
  skidGeo.rotateX(-Math.PI * 0.5);
  const skidTints = new Float32Array(MAX_SKIDS * 4);
  const skidTintAttr = new THREE.InstancedBufferAttribute(skidTints, 4);
  skidTintAttr.setUsage(THREE.DynamicDrawUsage);
  skidGeo.setAttribute('aTint', skidTintAttr);

  const skidMat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: skidTex } },
    vertexShader: INSTANCED_TINT_VERT,
    fragmentShader: INSTANCED_TINT_FRAG,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    side: THREE.DoubleSide,
  });

  const skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, MAX_SKIDS);
  skidMesh.frustumCulled = false;
  skidMesh.renderOrder = 3;
  skidMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < MAX_SKIDS; i += 1) {
    skidMesh.setMatrixAt(i, _zeroMatrix);
  }
  skidMesh.count = 0;
  skidMesh.visible = false;
  skidMesh.instanceMatrix.needsUpdate = true;
  root.add(skidMesh);

  const skidPool = {
    mesh: skidMesh,
    tints: skidTints,
    tintAttr: skidTintAttr,
    max: MAX_SKIDS,
    cap: Math.max(16, Math.round(MAX_SKIDS * tierCfg.capScale)),
    active: 0,
    ringHead: 0,
    highWater: 0,
    dirtyMatrix: false,
    dirtyTint: false,
    alive: new Uint8Array(MAX_SKIDS),
    baseAlpha: new Float32Array(MAX_SKIDS),
    age: new Float32Array(MAX_SKIDS),
    life: new Float32Array(MAX_SKIDS),
  };

  function allocParticleSlot(pool) {
    if (pool.cap <= 0) return -1;
    if (pool.active < pool.cap) {
      const idx = pool.active;
      pool.active += 1;
      return idx;
    }
    const idx = pool.evict % pool.cap;
    pool.evict = (pool.evict + 1) % pool.cap;
    return idx;
  }

  function emitPlume(x, y, z, vx = 0, vy = 0, vz = 0, surfaceType = 'dirt', intensity = 1.0) {
    if (disposed || !enabled) return;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;

    const surf = PLUME_SURFACES[surfaceType] || PLUME_SURFACES.dirt;
    const k = clamp(Number.isFinite(intensity) ? intensity : 1.0, 0.1, 2.5);
    const sqrtK = Math.sqrt(k);
    const pool = surf.additive ? sparkPool : plumePool;
    const count = surf.additive ? (k > 1.2 && tier !== 'eco' ? 3 : 2) : (k > 1.35 && tier !== 'eco' ? 2 : 1);

    for (let n = 0; n < count; n += 1) {
      const idx = allocParticleSlot(pool);
      if (idx < 0) break;

      const h0Arr = surf.hex0;
      const h1Arr = surf.hex1;
      const hex0 = h0Arr[Math.floor(Math.random() * h0Arr.length)];
      const hex1 = h1Arr[Math.floor(Math.random() * h1Arr.length)];
      _cTmp.setHex(hex0);
      pool.r0[idx] = _cTmp.r;
      pool.g0[idx] = _cTmp.g;
      pool.b0[idx] = _cTmp.b;
      _cTmp.setHex(hex1);
      pool.r1[idx] = _cTmp.r;
      pool.g1[idx] = _cTmp.g;
      pool.b1[idx] = _cTmp.b;

      const jitter = surf.additive ? 0.22 : 0.36;
      const px = x + (Math.random() - 0.5) * jitter;
      const py = y + 0.08 + Math.random() * 0.14;
      const pz = z + (Math.random() - 0.5) * jitter;
      const spreadV = (surf.additive ? 3.8 : 2.1) * sqrtK;
      const pvx = (Number.isFinite(vx) ? vx : 0) + (Math.random() - 0.5) * spreadV;
      const pvy = (Number.isFinite(vy) ? vy : 0) + (surf.additive ? 1.8 + Math.random() * 3.2 : 1.0 + Math.random() * 1.6) * sqrtK;
      const pvz = (Number.isFinite(vz) ? vz : 0) + (Math.random() - 0.5) * spreadV;

      const s0 = surf.s0 * (0.82 + Math.random() * 0.36) * sqrtK;
      const s1 = surf.s1 * (0.82 + Math.random() * 0.38) * sqrtK;
      const life = surf.lifeMin + Math.random() * surf.lifeSpan;
      const alpha = clamp(surf.alpha * (0.68 + k * 0.24), 0.15, 0.98);

      pool.x[idx] = px;
      pool.y[idx] = py;
      pool.z[idx] = pz;
      pool.vx[idx] = pvx;
      pool.vy[idx] = pvy;
      pool.vz[idx] = pvz;
      pool.drag[idx] = surf.drag;
      pool.rise[idx] = surf.rise;
      pool.floorY[idx] = y + 0.03;
      pool.s0[idx] = s0;
      pool.s1[idx] = s1;
      pool.stretchY[idx] = surf.stretchY;
      pool.rot[idx] = Math.random() * TAU;
      pool.vrot[idx] = (Math.random() - 0.5) * 3.6;
      pool.alpha[idx] = alpha;
      pool.age[idx] = 0;
      pool.life[idx] = life;
      pool.alignVel[idx] = surfaceType === 'sparks' ? 1 : 0;

      _vPos.set(px, py, pz);
      _euler.set(pool.rot[idx] * 0.32, pool.rot[idx], pool.rot[idx] * 0.45, 'YXZ');
      _qRot.setFromEuler(_euler);
      _vScale.set(s0, s0 * surf.stretchY, s0);
      _m4.compose(_vPos, _qRot, _vScale);
      pool.mesh.setMatrixAt(idx, _m4);

      const o = idx * 4;
      pool.tints[o] = pool.r0[idx];
      pool.tints[o + 1] = pool.g0[idx];
      pool.tints[o + 2] = pool.b0[idx];
      pool.tints[o + 3] = alpha * 0.65;
    }

    pool.mesh.count = pool.active;
    pool.mesh.visible = enabled && pool.active > 0;
    pool.mesh.instanceMatrix.needsUpdate = true;
    pool.tintAttr.needsUpdate = true;
  }

  function emitSkid(x, y, z, yaw = 0, width = 0.5, opacity = 0.62, surfaceType = 'dirt', length = 0.9) {
    if (disposed || !enabled || skidPool.cap <= 0) return;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;

    const idx = skidPool.ringHead;
    skidPool.ringHead = (skidPool.ringHead + 1) % skidPool.cap;
    if (!skidPool.alive[idx]) {
      skidPool.alive[idx] = 1;
      skidPool.active += 1;
    }
    if (idx + 1 > skidPool.highWater) {
      skidPool.highWater = idx + 1;
    }

    const surf = PLUME_SURFACES[surfaceType] || PLUME_SURFACES.dirt;
    const w = clamp(Number.isFinite(width) ? width : 0.5, 0.14, 1.8);
    const len = clamp(Number.isFinite(length) && length > 0.1 ? length : 0.9, 0.2, 3.6);
    const baseA = clamp(Number.isFinite(opacity) ? opacity : 0.62, 0.06, 0.95);

    _cTmp.setHex(surf.skidHex);
    skidPool.baseAlpha[idx] = baseA;
    skidPool.age[idx] = 0;
    skidPool.life[idx] = surf.skidLife;

    _vPos.set(x, y + 0.042, z);
    _euler.set(0, Number.isFinite(yaw) ? yaw : 0, 0, 'YXZ');
    _qRot.setFromEuler(_euler);
    _vScale.set(w, 1.0, len);
    _m4.compose(_vPos, _qRot, _vScale);
    skidPool.mesh.setMatrixAt(idx, _m4);

    const o = idx * 4;
    skidPool.tints[o] = _cTmp.r;
    skidPool.tints[o + 1] = _cTmp.g;
    skidPool.tints[o + 2] = _cTmp.b;
    skidPool.tints[o + 3] = baseA;

    skidPool.dirtyMatrix = true;
    skidPool.dirtyTint = true;
    skidPool.mesh.count = Math.min(skidPool.highWater, skidPool.cap);
    skidPool.mesh.visible = enabled && skidPool.active > 0;
    skidPool.mesh.instanceMatrix.needsUpdate = true;
    skidPool.tintAttr.needsUpdate = true;
  }

  function updateParticlePool(p, dt) {
    let i = 0;
    while (i < p.active) {
      p.age[i] += dt;
      if (p.age[i] >= p.life[i]) {
        const last = p.active - 1;
        if (i !== last) {
          p.x[i] = p.x[last]; p.y[i] = p.y[last]; p.z[i] = p.z[last];
          p.vx[i] = p.vx[last]; p.vy[i] = p.vy[last]; p.vz[i] = p.vz[last];
          p.drag[i] = p.drag[last]; p.rise[i] = p.rise[last]; p.floorY[i] = p.floorY[last];
          p.s0[i] = p.s0[last]; p.s1[i] = p.s1[last]; p.stretchY[i] = p.stretchY[last];
          p.rot[i] = p.rot[last]; p.vrot[i] = p.vrot[last];
          p.r0[i] = p.r0[last]; p.g0[i] = p.g0[last]; p.b0[i] = p.b0[last];
          p.r1[i] = p.r1[last]; p.g1[i] = p.g1[last]; p.b1[i] = p.b1[last];
          p.alpha[i] = p.alpha[last]; p.age[i] = p.age[last]; p.life[i] = p.life[last];
          p.alignVel[i] = p.alignVel[last];
        }
        p.active = last;
        continue;
      }

      const damp = Math.exp(-p.drag[i] * dt);
      p.vx[i] *= damp;
      p.vz[i] *= damp;
      p.vy[i] = p.vy[i] * damp + p.rise[i] * dt;
      p.x[i] += p.vx[i] * dt;
      p.y[i] += p.vy[i] * dt;
      p.z[i] += p.vz[i] * dt;
      p.rot[i] += p.vrot[i] * dt;

      if (p.alignVel[i] && p.y[i] < p.floorY[i]) {
        p.y[i] = p.floorY[i];
        p.vy[i] = Math.abs(p.vy[i]) * 0.45;
        p.vx[i] *= 0.78;
        p.vz[i] *= 0.78;
      }

      const t = p.age[i] / p.life[i];
      const grow = Math.min(1, t / 0.14);
      const easeOut = 1 - (1 - t) * (1 - t);
      const sc = p.s0[i] + (p.s1[i] - p.s0[i]) * easeOut;
      const fadeOut = Math.pow(Math.max(0.0001, 1 - t), 1.35);
      const alpha = p.alpha[i] * (0.45 + 0.55 * grow) * fadeOut;

      _vPos.set(p.x[i], p.y[i], p.z[i]);
      if (p.alignVel[i]) {
        const spd = Math.hypot(p.vx[i], p.vy[i], p.vz[i]);
        if (spd > 1e-4) _vDir.set(p.vx[i] / spd, p.vy[i] / spd, p.vz[i] / spd);
        else _vDir.set(0, 1, 0);
        _qRot.setFromUnitVectors(_zAxis, _vDir);
        const streakLen = clamp(spd * 0.065, 0.25, 1.45);
        _vScale.set(sc * 2.2, sc * 2.2, streakLen);
      } else {
        _euler.set(p.rot[i] * 0.32, p.rot[i], p.rot[i] * 0.48, 'YXZ');
        _qRot.setFromEuler(_euler);
        _vScale.set(sc, sc * p.stretchY[i], sc);
      }
      _m4.compose(_vPos, _qRot, _vScale);
      p.mesh.setMatrixAt(i, _m4);

      const boost = p.additive ? 1.35 : 1.0;
      const o = i * 4;
      p.tints[o] = (p.r0[i] + (p.r1[i] - p.r0[i]) * t) * boost;
      p.tints[o + 1] = (p.g0[i] + (p.g1[i] - p.g0[i]) * t) * boost;
      p.tints[o + 2] = (p.b0[i] + (p.b1[i] - p.b0[i]) * t) * boost;
      p.tints[o + 3] = alpha;
      i += 1;
    }

    p.mesh.count = p.active;
    p.mesh.visible = enabled && p.active > 0;
    if (p.active > 0) {
      p.mesh.instanceMatrix.needsUpdate = true;
      p.tintAttr.needsUpdate = true;
    }
  }

  function updateSkids(dt) {
    const p = skidPool;
    if (p.active <= 0) {
      p.mesh.count = 0;
      p.mesh.visible = false;
      return;
    }
    let anyMatrix = p.dirtyMatrix;
    let anyTint = p.dirtyTint;
    const limit = Math.min(p.highWater, p.cap);

    for (let i = 0; i < limit; i += 1) {
      if (!p.alive[i]) continue;
      p.age[i] += dt;
      if (p.age[i] >= p.life[i]) {
        p.alive[i] = 0;
        p.active = Math.max(0, p.active - 1);
        p.tints[i * 4 + 3] = 0;
        p.mesh.setMatrixAt(i, _zeroMatrix);
        anyMatrix = true;
        anyTint = true;
        continue;
      }
      const t = p.age[i] / p.life[i];
      if (t > 0.72) {
        const fade = Math.max(0, 1 - (t - 0.72) / 0.28);
        p.tints[i * 4 + 3] = p.baseAlpha[i] * fade;
        anyTint = true;
      }
    }

    p.dirtyMatrix = false;
    p.dirtyTint = false;
    p.mesh.count = p.active > 0 ? limit : 0;
    p.mesh.visible = enabled && p.active > 0;
    if (anyMatrix) p.mesh.instanceMatrix.needsUpdate = true;
    if (anyTint) p.tintAttr.needsUpdate = true;
  }

  function update(dt) {
    if (disposed || !enabled) return;
    const cdt = clamp(Number(dt) || 0, 0, 0.06);
    if (cdt <= 0) return;
    updateParticlePool(plumePool, cdt);
    updateParticlePool(sparkPool, cdt);
    updateSkids(cdt);
  }

  function setEnabled(on) {
    enabled = Boolean(on);
    root.visible = enabled;
    plumePool.mesh.visible = enabled && plumePool.active > 0;
    sparkPool.mesh.visible = enabled && sparkPool.active > 0;
    skidPool.mesh.visible = enabled && skidPool.active > 0;
  }

  function setQuality(nextTier) {
    tier = resolveTier(nextTier);
    tierCfg = TIRE_VFX_TIERS[tier];
    plumePool.cap = Math.max(8, Math.round(plumePool.max * tierCfg.capScale));
    sparkPool.cap = Math.max(8, Math.round(sparkPool.max * tierCfg.capScale));
    skidPool.cap = Math.max(16, Math.round(skidPool.max * tierCfg.capScale));
    if (plumePool.active > plumePool.cap) plumePool.active = plumePool.cap;
    if (sparkPool.active > sparkPool.cap) sparkPool.active = sparkPool.cap;
  }

  function clear() {
    plumePool.active = 0;
    plumePool.evict = 0;
    plumePool.mesh.count = 0;
    plumePool.mesh.visible = false;

    sparkPool.active = 0;
    sparkPool.evict = 0;
    sparkPool.mesh.count = 0;
    sparkPool.mesh.visible = false;

    skidPool.alive.fill(0);
    skidPool.tints.fill(0);
    skidPool.active = 0;
    skidPool.ringHead = 0;
    skidPool.highWater = 0;
    skidPool.dirtyMatrix = false;
    skidPool.dirtyTint = false;
    skidPool.mesh.count = 0;
    skidPool.mesh.visible = false;
    skidPool.tintAttr.needsUpdate = true;
  }

  function getStats() {
    return {
      dustActive: plumePool.active + sparkPool.active,
      skidMarksActive: skidPool.active,
      enabled,
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    clear();
    if (root.parent) root.parent.remove(root);
    plumePool.geo.dispose();
    plumePool.mat.dispose();
    sparkPool.geo.dispose();
    sparkPool.mat.dispose();
    skidGeo.dispose();
    skidMat.dispose();
    plumeTex.dispose();
    sparkTex.dispose();
    skidTex.dispose();
  }

  return {
    group: root,
    emitPlume,
    emitSkid,
    update,
    setEnabled,
    setQuality,
    clear,
    getStats,
    dispose,
  };
}

// =========================================================================
// 6. Grazing-Safe Volumetric Headlight Rig
// =========================================================================
const HEADLIGHT_CONE_VERT = `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const HEADLIGHT_CONE_FRAG = `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uPower;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    float distT = clamp(1.0 - vUv.y, 0.0, 1.0);
    float nearFade = smoothstep(0.0, 0.05, distT);
    float farFade = pow(max(0.0001, 1.0 - distT), uPower);
    float ndv = abs(dot(normalize(vNormal), normalize(vViewDir)));
    float edge = mix(0.45, 1.0, pow(max(0.0001, ndv), 1.05));
    float dustBand = 0.90 + 0.10 * sin(vUv.x * 18.849555 + distT * 9.0);
    float alpha = nearFade * farFade * edge * dustBand * uOpacity;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

const HEADLIGHT_SPILL_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const HEADLIGHT_SPILL_FRAG = `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float distT = clamp(1.0 - vUv.y, 0.0, 1.0);
    float nearFade = smoothstep(0.0, 0.09, distT);
    float farFade = pow(max(0.0001, 1.0 - distT), 1.4);
    float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
    float edgeSoft = pow(clamp(across, 0.0001, 1.0), 1.85);
    float alpha = nearFade * farFade * edgeSoft * uOpacity;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

function createTaperedFloorSpillGeo(nearW, farW, length) {
  const g = new THREE.PlaneGeometry(1, length, 2, 1);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i);
    const t = clamp(0.5 - y / Math.max(0.001, length), 0, 1);
    const w = nearW + (farW - nearW) * t;
    pos.setX(i, pos.getX(i) * w);
  }
  g.translate(0, -length * 0.5, 0);
  g.rotateX(Math.PI * 0.5);
  g.computeVertexNormals();
  return g;
}

export function createVolumetricHeadlightRig(opts = {}) {
  const single = Boolean(opts.single);
  const beamCount = single ? 1 : 2;
  const offsetX = Number.isFinite(opts.offsetX)
    ? opts.offsetX
    : Number.isFinite(opts.spacing)
      ? opts.spacing * 0.5
      : 0.62;
  const lampY = Number.isFinite(opts.height) ? opts.height : Number.isFinite(opts.offsetY) ? opts.offsetY : 0.88;
  const lampZ = Number.isFinite(opts.z) ? opts.z : Number.isFinite(opts.offsetZ) ? opts.offsetZ : -2.1;
  const pitch = Number.isFinite(opts.pitch) ? opts.pitch : -0.048;
  const toeIn = Number.isFinite(opts.toeIn) ? opts.toeIn : 0.026;
  const floorOffset = Number.isFinite(opts.floorOffset) ? opts.floorOffset : 0.12;

  const length = Number.isFinite(opts.length) ? opts.length : 20.5;
  const coreLength = Number.isFinite(opts.coreLength) ? opts.coreLength : length * 0.68;
  const spillLength = Number.isFinite(opts.spillLength) ? opts.spillLength : length * 0.94;
  const nearR = Number.isFinite(opts.nearRadius) ? opts.nearRadius : 0.14;
  const farR = Number.isFinite(opts.farRadius) ? opts.farRadius : 2.85;
  const coreNearR = Number.isFinite(opts.coreNearRadius) ? opts.coreNearRadius : 0.095;
  const coreFarR = Number.isFinite(opts.coreFarRadius) ? opts.coreFarRadius : 1.24;
  const spillNearW = Number.isFinite(opts.spillNearWidth) ? opts.spillNearWidth : 0.52;
  const spillFarW = Number.isFinite(opts.spillFarWidth) ? opts.spillFarWidth : 4.4;

  const outerColor = parseColorSafe(opts.color, 0xffe4a8);
  const coreColor = parseColorSafe(opts.coreColor, 0xfff5d6);
  const spillColor = parseColorSafe(opts.spillColor, 0xffe2a2);

  const outerGeo = new THREE.CylinderGeometry(nearR, farR, length, 18, 1, true);
  outerGeo.translate(0, -length * 0.5, 0);
  outerGeo.rotateX(Math.PI * 0.5);

  const coreGeo = new THREE.CylinderGeometry(coreNearR, coreFarR, coreLength, 16, 1, true);
  coreGeo.translate(0, -coreLength * 0.5, 0);
  coreGeo.rotateX(Math.PI * 0.5);

  const spillGeo = createTaperedFloorSpillGeo(spillNearW, spillFarW, spillLength);

  const group = new THREE.Group();
  group.name = 'volumetric-headlight-rig';

  const beams = [];
  const sides = single ? [0] : [-1, 1];
  for (let i = 0; i < sides.length; i += 1) {
    const s = sides[i];
    const beamGroup = new THREE.Group();
    beamGroup.name = single ? 'headlight-beam-center' : s < 0 ? 'headlight-beam-left' : 'headlight-beam-right';
    beamGroup.position.set(s * offsetX, lampY, lampZ);
    beamGroup.rotation.set(pitch, s * -toeIn, 0);

    const outerMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: outerColor.clone() },
        uOpacity: { value: 0.16 },
        uPower: { value: 1.25 },
      },
      vertexShader: HEADLIGHT_CONE_VERT,
      fragmentShader: HEADLIGHT_CONE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const outerCone = new THREE.Mesh(outerGeo, outerMat);
    outerCone.castShadow = false;
    outerCone.receiveShadow = false;
    outerCone.renderOrder = 5;

    const coreMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: coreColor.clone() },
        uOpacity: { value: 0.22 },
        uPower: { value: 1.65 },
      },
      vertexShader: HEADLIGHT_CONE_VERT,
      fragmentShader: HEADLIGHT_CONE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const coreCone = new THREE.Mesh(coreGeo, coreMat);
    coreCone.castShadow = false;
    coreCone.receiveShadow = false;
    coreCone.renderOrder = 6;

    const spillMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: spillColor.clone() },
        uOpacity: { value: 0.16 },
      },
      vertexShader: HEADLIGHT_SPILL_VERT,
      fragmentShader: HEADLIGHT_SPILL_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const floorSpill = new THREE.Mesh(spillGeo, spillMat);
    floorSpill.position.set(0, -lampY + floorOffset, -0.22);
    floorSpill.rotation.x = -pitch;
    floorSpill.castShadow = false;
    floorSpill.receiveShadow = false;
    floorSpill.renderOrder = 4;

    beamGroup.add(outerCone, coreCone, floorSpill);
    group.add(beamGroup);
    beams.push({ group: beamGroup, outerCone, coreCone, floorSpill });
  }

  let currentIntensity = Number.isFinite(opts.intensity) ? opts.intensity : 0.65;

  function setIntensity(val) {
    const eff = Number.isFinite(val) ? clamp(val, 0, 2.0) : 0;
    currentIntensity = eff;
    const visible = eff > 0.002;
    group.visible = visible;
    const outerOp = visible ? clamp(0.24 * eff + 0.05 * eff * eff, 0, 0.42) : 0;
    const coreOp = visible ? clamp(0.32 * eff + 0.06 * eff * eff, 0, 0.52) : 0;
    const spillOp = visible ? clamp(0.20 * eff + 0.08 * eff * eff, 0, 0.45) : 0;
    for (let i = 0; i < beams.length; i += 1) {
      const b = beams[i];
      b.group.visible = visible;
      b.outerCone.visible = visible;
      b.coreCone.visible = visible;
      b.floorSpill.visible = visible;
      b.outerCone.material.uniforms.uOpacity.value = outerOp;
      b.coreCone.material.uniforms.uOpacity.value = coreOp;
      b.floorSpill.material.uniforms.uOpacity.value = spillOp;
    }
    return currentIntensity;
  }

  function setColors(cfg = {}) {
    if (!cfg || typeof cfg !== 'object') return;
    for (let i = 0; i < beams.length; i += 1) {
      const b = beams[i];
      if (cfg.color !== undefined) parseColorSafe(cfg.color, 0xffe4a8, b.outerCone.material.uniforms.uColor.value);
      if (cfg.coreColor !== undefined) parseColorSafe(cfg.coreColor, 0xfff5d6, b.coreCone.material.uniforms.uColor.value);
      if (cfg.spillColor !== undefined) parseColorSafe(cfg.spillColor, 0xffe2a2, b.floorSpill.material.uniforms.uColor.value);
    }
  }

  function dispose() {
    if (group.parent) group.parent.remove(group);
    outerGeo.dispose();
    coreGeo.dispose();
    spillGeo.dispose();
    for (let i = 0; i < beams.length; i += 1) {
      beams[i].outerCone.material.dispose();
      beams[i].coreCone.material.dispose();
      beams[i].floorSpill.material.dispose();
    }
  }

  setIntensity(currentIntensity);

  return {
    group,
    beams,
    beamCount,
    setIntensity,
    setColors,
    getIntensity: () => currentIntensity,
    dispose,
  };
}

// =========================================================================
// 7. Grounded Contact AO Decal Rig (Undercarriage + 2 or 4 Tire Footprints)
// =========================================================================
let sharedChassisAoTex = null;
let sharedTireFootprintAoTex = null;

function createRadialAoDataTexture(size = 32, coreAlpha = 0.94) {
  const data = new Uint8Array(size * size * 4);
  const half = (size - 1) * 0.5;
  for (let y = 0; y < size; y += 1) {
    const ny = (y - half) / half;
    for (let x = 0; x < size; x += 1) {
      const nx = (x - half) / half;
      const r = Math.hypot(nx, ny);
      const a = (1 - smoothstep(0.18, 0.98, r)) * coreAlpha;
      const o = (y * size + x) * 4;
      data[o] = 4;
      data[o + 1] = 4;
      data[o + 2] = 6;
      data[o + 3] = clamp(Math.round(a * 255), 0, 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function getSharedChassisAoTexture() {
  if (sharedChassisAoTex) return sharedChassisAoTex;
  if (!HAS_DOM) {
    sharedChassisAoTex = createRadialAoDataTexture(32, 0.92);
    return sharedChassisAoTex;
  }
  const w = 128;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.scale(1, h / w);
  const g = ctx.createRadialGradient(0, 0, w * 0.14, 0, 0, w * 0.49);
  g.addColorStop(0, 'rgba(3,2,2,0.95)');
  g.addColorStop(0.55, 'rgba(5,4,4,0.78)');
  g.addColorStop(0.84, 'rgba(8,6,6,0.30)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-w * 0.5, -w * 0.5, w, w);
  ctx.restore();
  sharedChassisAoTex = new THREE.CanvasTexture(c);
  sharedChassisAoTex.needsUpdate = true;
  return sharedChassisAoTex;
}

function getSharedTireAoTexture() {
  if (sharedTireFootprintAoTex) return sharedTireFootprintAoTex;
  if (!HAS_DOM) {
    sharedTireFootprintAoTex = createRadialAoDataTexture(32, 0.96);
    return sharedTireFootprintAoTex;
  }
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s * 0.5, s * 0.5, s * 0.12, s * 0.5, s * 0.5, s * 0.49);
  g.addColorStop(0, 'rgba(0,0,0,0.98)');
  g.addColorStop(0.46, 'rgba(2,2,2,0.86)');
  g.addColorStop(0.76, 'rgba(4,4,4,0.36)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  sharedTireFootprintAoTex = new THREE.CanvasTexture(c);
  sharedTireFootprintAoTex.needsUpdate = true;
  return sharedTireFootprintAoTex;
}

export function createGroundedContactAo(opts = {}) {
  const wheelCount = opts.motorcycle || opts.wheels === 2 ? 2 : 4;
  const width = Number.isFinite(opts.width) ? opts.width : (wheelCount === 2 ? 0.95 : 2.25);
  const length = Number.isFinite(opts.length) ? opts.length : (wheelCount === 2 ? 2.45 : 4.45);
  const wheelBase = Number.isFinite(opts.wheelBase) ? opts.wheelBase : (wheelCount === 2 ? 1.55 : 2.7);
  const trackWidth = Number.isFinite(opts.trackWidth) ? opts.trackWidth : 1.65;
  const tireWidth = Number.isFinite(opts.tireWidth) ? opts.tireWidth : (wheelCount === 2 ? 0.34 : 0.56);
  const tireLength = Number.isFinite(opts.tireLength) ? opts.tireLength : (wheelCount === 2 ? 0.82 : 0.98);
  const baseOpacity = clamp(Number.isFinite(opts.opacity) ? opts.opacity : 0.88, 0.05, 1);
  const tireOpacity = clamp(Number.isFinite(opts.tireOpacity) ? opts.tireOpacity : 0.92, 0.05, 1);
  const groundOffset = Number.isFinite(opts.groundOffset) ? opts.groundOffset : 0.032;
  const centerZ = Number.isFinite(opts.centerZ) ? opts.centerZ : 0;

  const group = new THREE.Group();
  group.name = 'grounded-contact-ao';
  group.position.set(0, groundOffset, 0);
  group.rotation.order = 'ZXY';

  const chassisGeo = new THREE.PlaneGeometry(width, length);
  chassisGeo.rotateX(-Math.PI * 0.5);
  const chassisMat = new THREE.MeshBasicMaterial({
    map: getSharedChassisAoTexture(),
    transparent: true,
    opacity: baseOpacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const chassisDecal = new THREE.Mesh(chassisGeo, chassisMat);
  chassisDecal.position.set(0, 0, centerZ);
  chassisDecal.renderOrder = 1;
  chassisDecal.castShadow = false;
  chassisDecal.receiveShadow = false;
  chassisDecal.userData._contactAo = true;
  group.add(chassisDecal);

  const halfWb = wheelBase * 0.5;
  const halfTrack = trackWidth * 0.5;
  const defaultCoords =
    wheelCount === 2
      ? [
          { x: 0, z: centerZ - halfWb, front: true },
          { x: 0, z: centerZ + halfWb, front: false },
        ]
      : [
          { x: -halfTrack, z: centerZ - halfWb, front: true },
          { x: halfTrack, z: centerZ - halfWb, front: true },
          { x: -halfTrack, z: centerZ + halfWb, front: false },
          { x: halfTrack, z: centerZ + halfWb, front: false },
        ];

  const coords = Array.isArray(opts.wheelPositions) && opts.wheelPositions.length > 0
    ? opts.wheelPositions.map((p, idx) =>
        Array.isArray(p)
          ? { x: Number(p[0]) || 0, z: Number(p[1]) || 0, front: idx < (opts.wheelPositions.length === 2 ? 1 : 2) }
          : {
              x: Number(p.x) || 0,
              z: Number(p.z) || 0,
              width: Number.isFinite(p.width) ? p.width : tireWidth,
              length: Number.isFinite(p.length) ? p.length : tireLength,
              front: p.front !== undefined ? Boolean(p.front) : idx < (opts.wheelPositions.length === 2 ? 1 : 2),
            }
      )
    : defaultCoords;

  const tireTex = getSharedTireAoTexture();
  const tireDecals = [];
  for (let i = 0; i < coords.length; i += 1) {
    const c = coords[i];
    const tw = Number.isFinite(c.width) ? c.width : tireWidth;
    const tl = Number.isFinite(c.length) ? c.length : tireLength;
    const geo = new THREE.PlaneGeometry(tw, tl);
    geo.rotateX(-Math.PI * 0.5);
    const mat = new THREE.MeshBasicMaterial({
      map: tireTex,
      transparent: true,
      opacity: tireOpacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(c.x, 0.004, c.z);
    mesh.renderOrder = 2;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.userData._contactAo = true;
    mesh.userData._isFrontTire = Boolean(c.front);
    group.add(mesh);
    tireDecals.push(mesh);
  }

  function updateGrounded(worldY = 0, pitch = 0, roll = 0, steerAngle = 0) {
    const p = Number.isFinite(pitch) ? pitch : 0;
    const r = Number.isFinite(roll) ? roll : 0;
    const st = Number.isFinite(steerAngle) ? steerAngle : 0;
    const parentY = group.parent && !group.parent.isScene && group.parent.position ? group.parent.position.y : 0;
    const targetGroundY = Number.isFinite(worldY) ? worldY : parentY;
    const deltaY = clamp(targetGroundY - parentY, -4.0, 2.0);
    const lift = Math.max(0, parentY - targetGroundY);

    group.position.set(0, deltaY + groundOffset, 0);
    group.rotation.set(-p, 0, -r);

    const fade = clamp(1 - lift * 0.34, 0.25, 1.0);
    chassisMat.opacity = baseOpacity * fade;
    const scaleBoost = 1 + Math.min(0.35, lift * 0.14);
    chassisDecal.scale.set(scaleBoost, 1, scaleBoost);

    for (let i = 0; i < tireDecals.length; i += 1) {
      const td = tireDecals[i];
      td.material.opacity = tireOpacity * fade;
      if (td.userData._isFrontTire) {
        td.rotation.y = st * 0.85;
      }
    }
  }

  function setVisible(on) {
    const v = Boolean(on);
    group.visible = v;
    chassisDecal.visible = v;
    for (let i = 0; i < tireDecals.length; i += 1) {
      tireDecals[i].visible = v;
    }
  }

  function dispose() {
    if (group.parent) group.parent.remove(group);
    chassisGeo.dispose();
    chassisMat.dispose();
    for (let i = 0; i < tireDecals.length; i += 1) {
      tireDecals[i].geometry.dispose();
      tireDecals[i].material.dispose();
    }
  }

  return {
    group,
    chassisDecal,
    tireDecals,
    decalCount: 1 + tireDecals.length,
    updateGrounded,
    setVisible,
    dispose,
  };
}

// =========================================================================
// 8. Unified WebGL2 4x MSAA HDR + Bloom + Motion Blur + Sun Shafts + ACES Grade
// =========================================================================
const GRADE_PRESETS = Object.freeze({
  'alpine-gold': Object.freeze({
    exposure: 1.14,
    temperature: 0.08,
    tint: 0.01,
    shadowTint: [0.95, 0.97, 1.03],
    highlightTint: [1.06, 1.02, 0.94],
    shadowLift: 0.005,
    contrast: 0.15,
    saturation: 1.12,
    recessAo: 0.13,
    vignette: 0.19,
    aerialStrength: 0.34,
    aerialColor: [0.46, 0.50, 0.58],
    aerialStart: 52.0,
    aerialEnd: 280.0,
  }),
  'toy-morning': Object.freeze({
    exposure: 1.18,
    temperature: 0.05,
    tint: 0.0,
    shadowTint: [0.98, 0.99, 1.02],
    highlightTint: [1.03, 1.02, 0.98],
    shadowLift: 0.007,
    contrast: 0.11,
    saturation: 1.16,
    recessAo: 0.10,
    vignette: 0.12,
    aerialStrength: 0.14,
    aerialColor: [0.64, 0.68, 0.74],
    aerialStart: 42.0,
    aerialEnd: 195.0,
  }),
  'toy-garden': Object.freeze({
    exposure: 1.16,
    temperature: 0.06,
    tint: -0.02,
    shadowTint: [0.96, 1.00, 0.98],
    highlightTint: [1.05, 1.03, 0.95],
    shadowLift: 0.006,
    contrast: 0.12,
    saturation: 1.18,
    recessAo: 0.11,
    vignette: 0.14,
    aerialStrength: 0.18,
    aerialColor: [0.54, 0.64, 0.66],
    aerialStart: 44.0,
    aerialEnd: 210.0,
  }),
  'toy-midnight': Object.freeze({
    exposure: 1.15,
    temperature: -0.04,
    tint: 0.04,
    shadowTint: [0.93, 0.94, 1.07],
    highlightTint: [1.08, 1.00, 0.92],
    shadowLift: 0.009,
    contrast: 0.16,
    saturation: 1.14,
    recessAo: 0.14,
    vignette: 0.24,
    aerialStrength: 0.22,
    aerialColor: [0.09, 0.11, 0.20],
    aerialStart: 36.0,
    aerialEnd: 185.0,
  }),
  'autumn-uk': Object.freeze({
    exposure: 1.12,
    temperature: 0.06,
    tint: 0.02,
    shadowTint: [0.94, 0.97, 1.02],
    highlightTint: [1.06, 1.00, 0.91],
    shadowLift: 0.006,
    contrast: 0.17,
    saturation: 1.10,
    recessAo: 0.14,
    vignette: 0.23,
    aerialStrength: 0.42,
    aerialColor: [0.42, 0.45, 0.48],
    aerialStart: 40.0,
    aerialEnd: 235.0,
  }),
  'california-sunset': Object.freeze({
    exposure: 1.15,
    temperature: 0.10,
    tint: 0.05,
    shadowTint: [0.96, 0.93, 1.05],
    highlightTint: [1.08, 0.99, 0.91],
    shadowLift: 0.006,
    contrast: 0.16,
    saturation: 1.18,
    recessAo: 0.13,
    vignette: 0.22,
    aerialStrength: 0.38,
    aerialColor: [0.58, 0.38, 0.30],
    aerialStart: 48.0,
    aerialEnd: 265.0,
  }),
  'tuscan-gp': Object.freeze({
    exposure: 1.14,
    temperature: 0.07,
    tint: 0.0,
    shadowTint: [0.95, 0.97, 1.02],
    highlightTint: [1.05, 1.02, 0.95],
    shadowLift: 0.005,
    contrast: 0.16,
    saturation: 1.14,
    recessAo: 0.13,
    vignette: 0.18,
    aerialStrength: 0.32,
    aerialColor: [0.46, 0.54, 0.64],
    aerialStart: 58.0,
    aerialEnd: 300.0,
  }),
  'wet-twilight': Object.freeze({
    exposure: 1.16,
    temperature: -0.09,
    tint: 0.01,
    shadowTint: [0.91, 0.97, 1.06],
    highlightTint: [1.04, 1.00, 0.96],
    shadowLift: 0.008,
    contrast: 0.19,
    saturation: 1.06,
    recessAo: 0.15,
    vignette: 0.26,
    aerialStrength: 0.45,
    aerialColor: [0.14, 0.19, 0.28],
    aerialStart: 34.0,
    aerialEnd: 205.0,
  }),
  'ladakh-pass': Object.freeze({
    exposure: 1.15,
    temperature: -0.04,
    tint: -0.01,
    shadowTint: [0.91, 0.96, 1.07],
    highlightTint: [1.03, 1.02, 0.99],
    shadowLift: 0.015,
    contrast: 0.15,
    saturation: 1.13,
    recessAo: 0.12,
    vignette: 0.17,
    aerialStrength: 0.30,
    aerialColor: [0.48515, 0.64448, 0.8388],
    aerialStart: 64.0,
    aerialEnd: 340.0,
  }),
  'abyss-sanctum': Object.freeze({
    exposure: 1.18,
    temperature: -0.07,
    tint: -0.04,
    shadowTint: [0.89, 1.01, 1.07],
    highlightTint: [0.95, 1.05, 1.06],
    shadowLift: 0.028,
    contrast: 0.14,
    saturation: 1.14,
    recessAo: 0.10,
    vignette: 0.22,
    aerialStrength: 0.44,
    aerialColor: [0.00335, 0.01764, 0.0356],
    aerialStart: 22.0,
    aerialEnd: 155.0,
  }),
  neutral: Object.freeze({
    exposure: 1.12,
    temperature: 0.0,
    tint: 0.0,
    shadowTint: [1.0, 1.0, 1.0],
    highlightTint: [1.0, 1.0, 1.0],
    shadowLift: 0.004,
    contrast: 0.12,
    saturation: 1.08,
    recessAo: 0.10,
    vignette: 0.16,
    aerialStrength: 0.24,
    aerialColor: [0.45, 0.50, 0.58],
    aerialStart: 54.0,
    aerialEnd: 270.0,
  }),
});

const POST_FS_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const POST_EXTRACT_FRAG = `
  uniform sampler2D tInput;
  uniform vec2 uTexel;
  uniform float uThreshold;
  uniform float uKnee;
  varying vec2 vUv;
  void main() {
    vec2 o = uTexel * 1.5;
    vec3 c = (
      min(texture2D(tInput, clamp(vUv + vec2(-o.x, -o.y), vec2(0.001), vec2(0.999))).rgb, vec3(6.0)) +
      min(texture2D(tInput, clamp(vUv + vec2( o.x, -o.y), vec2(0.001), vec2(0.999))).rgb, vec3(6.0)) +
      min(texture2D(tInput, clamp(vUv + vec2(-o.x,  o.y), vec2(0.001), vec2(0.999))).rgb, vec3(6.0)) +
      min(texture2D(tInput, clamp(vUv + vec2( o.x,  o.y), vec2(0.001), vec2(0.999))).rgb, vec3(6.0))
    ) * 0.25;
    float br = max(c.r, max(c.g, c.b));
    float soft = clamp((br - uThreshold + uKnee) / max(0.0001, 2.0 * uKnee), 0.0, 1.0);
    float contrib = max(br - uThreshold, soft * soft * uKnee) / max(br, 0.0001);
    gl_FragColor = vec4(c * contrib, 1.0);
  }
`;

const POST_KAWASE_FRAG = `
  uniform sampler2D tInput;
  uniform vec2 uTexel;
  uniform float uOffset;
  varying vec2 vUv;
  void main() {
    vec2 d = uTexel * uOffset;
    vec3 sum = texture2D(tInput, vUv).rgb * 0.2;
    sum += texture2D(tInput, clamp(vUv + vec2(-d.x, -d.y), vec2(0.001), vec2(0.999))).rgb * 0.2;
    sum += texture2D(tInput, clamp(vUv + vec2( d.x, -d.y), vec2(0.001), vec2(0.999))).rgb * 0.2;
    sum += texture2D(tInput, clamp(vUv + vec2(-d.x,  d.y), vec2(0.001), vec2(0.999))).rgb * 0.2;
    sum += texture2D(tInput, clamp(vUv + vec2( d.x,  d.y), vec2(0.001), vec2(0.999))).rgb * 0.2;
    gl_FragColor = vec4(sum, 1.0);
  }
`;

const POST_COMPOSITE_FRAG = `
  uniform sampler2D tScene;
  uniform sampler2D tBloom;
  #ifdef USE_DEPTH_SSAO
    uniform sampler2D tDepth;
    uniform float uSsaoStrength;
    uniform float uSsaoRadius;
    uniform float uSsaoTaps;
    uniform float uCameraNear;
    uniform float uCameraFar;
    uniform vec2 uProjScale;
    uniform vec2 uViewRayScale;
    uniform float uAerialStrength;
    uniform vec3 uAerialColor;
    uniform float uAerialStart;
    uniform float uAerialEnd;
  #endif
  uniform float uBloomStrength;
  uniform float uExposure;
  uniform float uMotionStrength;
  uniform float uBoost;
  uniform float uDriftShear;
  uniform float uBlurTaps;
  uniform vec2 uBlurCenter;
  uniform vec2 uSunScreenPos;
  uniform float uSunShaftStrength;
  uniform vec3 uSunShaftColor;
  uniform float uGradeEnabled;
  uniform float uTemperature;
  uniform float uTint;
  uniform vec3 uShadowTint;
  uniform vec3 uHighlightTint;
  uniform float uShadowLift;
  uniform float uContrast;
  uniform float uSaturation;
  uniform float uRecessAo;
  uniform float uVignette;
  uniform float uOutputLumaAlpha;
  varying vec2 vUv;

  vec3 acesFilm(vec3 x) {
    const float a = 2.51;
    const float b = 0.03;
    const float c = 2.43;
    const float d = 0.59;
    const float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  vec3 linearToSrgb(vec3 c) {
    vec3 clamped = max(c, vec3(0.00001));
    return pow(clamped, vec3(1.0 / 2.2));
  }

  #ifdef USE_DEPTH_SSAO
    float linearizeViewZ(float rawDepth) {
      float denom = max(0.00001, uCameraFar - rawDepth * (uCameraFar - uCameraNear));
      return (uCameraNear * uCameraFar) / denom;
    }

    vec3 reconstructViewPos(vec2 uv, float viewZ) {
      vec2 ndc = uv * 2.0 - 1.0;
      return vec3(ndc * uViewRayScale * viewZ, -viewZ);
    }

    float computeDepthSsao(vec2 uv, float viewZ, vec3 pos, vec3 normal) {
      if (uSsaoStrength <= 0.001 || uSsaoTaps < 0.5 || viewZ > 118.0) return 1.0;
      float distFade = 1.0 - smoothstep(72.0, 114.0, viewZ);
      if (distFade <= 0.001) return 1.0;

      float R = max(0.15, uSsaoRadius);
      vec2 uvRad = clamp((R * uProjScale) / max(viewZ, 0.55), vec2(0.0022), vec2(0.052));
      float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      float baseAng = ign * 6.2831853;
      float bias = 0.13 + viewZ * 0.0016;
      float occSum = 0.0;
      float tapDenom = max(1.0, uSsaoTaps);

      for (int i = 0; i < 8; i++) {
        float fi = float(i);
        if (fi >= uSsaoTaps) break;
        float ang = baseAng + fi * 2.39996323;
        float rFrac = (fi + 0.55) / tapDenom;
        vec2 suv = clamp(uv + vec2(cos(ang), sin(ang)) * (uvRad * rFrac), vec2(0.002), vec2(0.998));
        float sd = texture2D(tDepth, suv).r;
        if (sd >= 0.9994) continue;
        float sZ = linearizeViewZ(sd);
        vec3 sPos = reconstructViewPos(suv, sZ);
        vec3 diff = sPos - pos;
        float dLen = length(diff);
        if (dLen < 0.001) continue;
        float ndotv = dot(normal, diff / dLen);
        float zDelta = abs(viewZ - sZ);
        float rangeCheck = smoothstep(R * 1.75, R * 0.22, dLen) * smoothstep(R * 2.15, 0.0, zDelta);
        float atten = 1.0 / (1.0 + dLen * dLen * 0.85);
        occSum += max(0.0, ndotv - bias) * atten * rangeCheck;
      }

      float rawOcc = (occSum / tapDenom) * uSsaoStrength * 2.35 * distFade;
      return 1.0 - clamp(rawOcc, 0.0, 0.68);
    }
  #endif

  void main() {
    vec2 toCenter = vUv - uBlurCenter;
    float dist = length(toCenter * vec2(1.0, 0.84));
    float blurMask = smoothstep(0.22, 0.86, dist);

    vec3 sceneCol = texture2D(tScene, vUv).rgb;

    if (uMotionStrength > 0.002 && blurMask > 0.001) {
      vec2 tang = vec2(-toCenter.y, toCenter.x) * (uDriftShear * 0.22);
      vec2 shear = vec2(-uDriftShear * 0.14 * (vUv.y - 0.36), 0.0);
      vec2 blurDir = (toCenter + tang + shear) * (uMotionStrength * blurMask * 0.056);
      vec3 accum = sceneCol;
      float totalW = 1.0;
      float maxStep = max(1.0, uBlurTaps - 1.0);
      for (int i = 1; i < 8; i++) {
        float fi = float(i);
        if (fi >= uBlurTaps) break;
        float t = fi / maxStep;
        float w = 1.0 - t * 0.52;
        vec2 suv = clamp(vUv - blurDir * t, vec2(0.001), vec2(0.999));
        accum += texture2D(tScene, suv).rgb * w;
        totalW += w;
      }
      sceneCol = accum / totalW;

      if (uBoost > 0.02) {
        vec2 caOff = toCenter * (uBoost * blurMask * 0.0036);
        float rCh = texture2D(tScene, clamp(vUv + caOff, vec2(0.001), vec2(0.999))).r;
        float bCh = texture2D(tScene, clamp(vUv - caOff, vec2(0.001), vec2(0.999))).b;
        sceneCol.r = mix(sceneCol.r, rCh, 0.44);
        sceneCol.b = mix(sceneCol.b, bCh, 0.44);
      }
    }

    #ifdef USE_DEPTH_SSAO
      float rawDepth = texture2D(tDepth, vUv).r;
      if (rawDepth < 0.9994) {
        float viewZ = linearizeViewZ(rawDepth);
        vec3 viewPos = reconstructViewPos(vUv, viewZ);
        vec3 dpx = dFdx(viewPos);
        vec3 dpy = dFdy(viewPos);
        vec3 crossN = cross(dpx, dpy);
        float nLen = length(crossN);
        vec3 viewNormal = nLen > 0.000001 ? (crossN / nLen) : vec3(0.0, 0.0, 1.0);

        float ao = computeDepthSsao(vUv, viewZ, viewPos, viewNormal);
        float peakLum = max(sceneCol.r, max(sceneCol.g, sceneCol.b));
        float emissiveProtect = smoothstep(1.15, 2.85, peakLum);
        sceneCol *= mix(ao, 1.0, emissiveProtect);

        if (uAerialStrength > 0.001) {
          float aerialT = smoothstep(uAerialStart, uAerialEnd, viewZ);
          float heightAtten = clamp(1.0 - max(0.0, vUv.y - 0.50) * 0.42, 0.58, 1.0);
          float haze = clamp(aerialT * aerialT * uAerialStrength * heightAtten, 0.0, 0.74);
          sceneCol = mix(sceneCol, uAerialColor, haze);
        }
      }
    #endif

    if (uBloomStrength > 0.001) {
      sceneCol += texture2D(tBloom, vUv).rgb * uBloomStrength;
    }

    if (uSunShaftStrength > 0.001) {
      vec2 deltaUv = (uSunScreenPos - vUv) * 0.15;
      vec2 rayUv = vUv;
      float shaftAcc = 0.0;
      float decay = 1.0;
      for (int s = 0; s < 5; s++) {
        rayUv += deltaUv;
        vec2 cuv = clamp(rayUv, vec2(0.001), vec2(0.999));
        vec3 smp = min(texture2D(tScene, cuv).rgb, vec3(6.0));
        float hi = smoothstep(0.75, 1.85, max(smp.r, max(smp.g, smp.b)));
        shaftAcc += hi * decay;
        decay *= 0.80;
      }
      float sunFade = 1.0 - smoothstep(0.08, 0.92, length(vUv - uSunScreenPos));
      sceneCol += uSunShaftColor * (shaftAcc * 0.11 * uSunShaftStrength * (0.35 + 0.65 * sunFade));
    }

    vec3 mapped = acesFilm(max(sceneCol, vec3(0.0)) * uExposure);
    vec3 col = linearToSrgb(mapped);

    if (uGradeEnabled > 0.5) {
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float recessMask = (1.0 - smoothstep(0.04, 0.24, luma)) * smoothstep(0.0, 0.055, luma);
      col *= (1.0 - uRecessAo * recessMask);

      col += vec3(uShadowLift) * (1.0 - smoothstep(0.0, 0.45, luma));

      vec3 sCurve = col * col * (3.0 - 2.0 * col);
      col = mix(col, sCurve, uContrast);

      col.r *= (1.0 + uTemperature * 0.14 + uTint * 0.06);
      col.g *= (1.0 - uTint * 0.06);
      col.b *= (1.0 - uTemperature * 0.14 + uTint * 0.06);

      float splitW = smoothstep(0.18, 0.82, luma);
      vec3 splitTint = mix(uShadowTint, uHighlightTint, splitW);
      col *= splitTint;

      float gLuma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(gLuma), col, uSaturation);

      float vigDist = length((vUv - vec2(0.5, 0.48)) * vec2(1.14, 0.94));
      float vig = 1.0 - smoothstep(0.46, 1.08, vigDist) * uVignette;
      col *= vig;
    }

    col = clamp(col, 0.0, 1.0);
    float outAlpha = uOutputLumaAlpha > 0.5 ? dot(col, vec3(0.299, 0.587, 0.114)) : 1.0;
    gl_FragColor = vec4(col, outAlpha);
  }
`;

const POST_FXAA_FRAG = `
  uniform sampler2D tInput;
  uniform vec2 uTexel;
  uniform vec2 uResolution;
  uniform float uFxaaEnabled;
  uniform float uPixelScale;
  varying vec2 vUv;

  float sampleLuma(vec2 uv) {
    vec4 s = texture2D(tInput, clamp(uv, vec2(0.0005), vec2(0.9995)));
    return s.a;
  }

  void main() {
    if (uPixelScale > 0.5) {
      vec2 res = max(uResolution, vec2(1.0));
      vec2 blockUv = (floor(vUv * res / uPixelScale) + vec2(0.5)) * uPixelScale / res;
      vec3 pixCol = texture2D(tInput, clamp(blockUv, vec2(0.0005), vec2(0.9995))).rgb;
      gl_FragColor = vec4(pixCol, 1.0);
      return;
    }

    vec4 centerSample = texture2D(tInput, vUv);
    if (uFxaaEnabled < 0.5) {
      gl_FragColor = vec4(centerSample.rgb, 1.0);
      return;
    }

    float lumaM = centerSample.a;
    float lumaN = sampleLuma(vUv + vec2(0.0, uTexel.y));
    float lumaS = sampleLuma(vUv - vec2(0.0, uTexel.y));
    float lumaE = sampleLuma(vUv + vec2(uTexel.x, 0.0));
    float lumaW = sampleLuma(vUv - vec2(uTexel.x, 0.0));

    float rangeMin = min(lumaM, min(min(lumaN, lumaS), min(lumaE, lumaW)));
    float rangeMax = max(lumaM, max(max(lumaN, lumaS), max(lumaE, lumaW)));
    float range = rangeMax - rangeMin;

    if (range < max(0.0312, rangeMax * 0.125)) {
      gl_FragColor = vec4(centerSample.rgb, 1.0);
      return;
    }

    float lumaNW = sampleLuma(vUv + vec2(-uTexel.x, uTexel.y));
    float lumaNE = sampleLuma(vUv + vec2( uTexel.x, uTexel.y));
    float lumaSW = sampleLuma(vUv + vec2(-uTexel.x, -uTexel.y));
    float lumaSE = sampleLuma(vUv + vec2( uTexel.x, -uTexel.y));

    float lumaNS = lumaN + lumaS;
    float lumaWE = lumaW + lumaE;
    float lumaSubpix = (2.0 * (lumaNS + lumaWE) + (lumaNW + lumaNE + lumaSW + lumaSE)) * (1.0 / 12.0);
    float subpixFrac = clamp(abs(lumaSubpix - lumaM) / max(range, 0.0001), 0.0, 1.0);
    float subpixSmooth = (-2.0 * subpixFrac + 3.0) * subpixFrac * subpixFrac;
    float subpixOffset = subpixSmooth * subpixSmooth * 0.75;

    float edgeHorz =
      abs(-2.0 * lumaW + lumaNW + lumaSW) +
      abs(-2.0 * lumaM + lumaN + lumaS) * 2.0 +
      abs(-2.0 * lumaE + lumaNE + lumaSE);
    float edgeVert =
      abs(-2.0 * lumaN + lumaNW + lumaNE) +
      abs(-2.0 * lumaM + lumaW + lumaE) * 2.0 +
      abs(-2.0 * lumaS + lumaSW + lumaSE);
    bool isHorz = edgeHorz >= edgeVert;

    float luma1 = isHorz ? lumaS : lumaW;
    float luma2 = isHorz ? lumaN : lumaE;
    float grad1 = abs(luma1 - lumaM);
    float grad2 = abs(luma2 - lumaM);
    bool is1Steepest = grad1 >= grad2;
    float gradScaled = 0.25 * max(grad1, grad2);

    float stepLen = isHorz ? uTexel.y : uTexel.x;
    float lumaLocalAvg = 0.0;
    if (is1Steepest) {
      stepLen = -stepLen;
      lumaLocalAvg = 0.5 * (luma1 + lumaM);
    } else {
      lumaLocalAvg = 0.5 * (luma2 + lumaM);
    }

    vec2 curUv = vUv;
    if (isHorz) curUv.y += stepLen * 0.5;
    else curUv.x += stepLen * 0.5;

    vec2 edgeStep = isHorz ? vec2(uTexel.x, 0.0) : vec2(0.0, uTexel.y);
    vec2 uv1 = curUv - edgeStep;
    vec2 uv2 = curUv + edgeStep;
    float end1 = sampleLuma(uv1) - lumaLocalAvg;
    float end2 = sampleLuma(uv2) - lumaLocalAvg;
    bool reached1 = abs(end1) >= gradScaled;
    bool reached2 = abs(end2) >= gradScaled;

    for (int i = 0; i < 5; i++) {
      float mult = i < 2 ? 1.5 : (i < 4 ? 2.0 : 4.0);
      if (!reached1) {
        uv1 -= edgeStep * mult;
        end1 = sampleLuma(uv1) - lumaLocalAvg;
        reached1 = abs(end1) >= gradScaled;
      }
      if (!reached2) {
        uv2 += edgeStep * mult;
        end2 = sampleLuma(uv2) - lumaLocalAvg;
        reached2 = abs(end2) >= gradScaled;
      }
      if (reached1 && reached2) break;
    }

    float dist1 = isHorz ? (vUv.x - uv1.x) : (vUv.y - uv1.y);
    float dist2 = isHorz ? (uv2.x - vUv.x) : (uv2.y - vUv.y);
    bool dir1Closer = dist1 < dist2;
    float distMin = min(dist1, dist2);
    float spanLen = max(dist1 + dist2, 0.0001);
    float pixelOff = -distMin / spanLen + 0.5;

    bool mSmaller = lumaM < lumaLocalAvg;
    bool goodSpan = ((dir1Closer ? end1 : end2) < 0.0) != mSmaller;
    float edgeOffset = goodSpan ? pixelOff : 0.0;
    float finalOffset = max(edgeOffset, subpixOffset);

    vec2 finalUv = vUv;
    if (isHorz) finalUv.y += finalOffset * stepLen;
    else finalUv.x += finalOffset * stepLen;

    vec3 finalCol = texture2D(tInput, clamp(finalUv, vec2(0.0005), vec2(0.9995))).rgb;
    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

function detectPostCapabilities(renderer) {
  if (!renderer || !renderer.capabilities || !renderer.capabilities.isWebGL2) {
    return { isHdr: false, canMsaa: false, maxSamples: 0, hasDepthTexture: false };
  }
  const rawMaxSamples = Number.isFinite(renderer.capabilities.maxSamples)
    ? renderer.capabilities.maxSamples
    : 4;
  const maxSamples = Math.min(4, Math.max(0, rawMaxSamples));
  try {
    const gl = typeof renderer.getContext === 'function' ? renderer.getContext() : null;
    const hasFloat = Boolean(gl && gl.getExtension('EXT_color_buffer_float'));
    const hasHalfFloat = Boolean(gl && gl.getExtension('EXT_color_buffer_half_float'));
    const isHdr = hasFloat || hasHalfFloat;
    const canMsaa = maxSamples >= 2 && (!isHdr || hasFloat);
    return { isHdr, canMsaa, maxSamples, hasDepthTexture: true };
  } catch {
    return { isHdr: false, canMsaa: false, maxSamples: 0, hasDepthTexture: true };
  }
}

export function createRealismPostPipeline(renderer, scene, camera, opts = {}) {
  let boundScene = scene || null;
  let boundCamera = camera || null;
  let tier = resolveTier(opts.tier || opts.qualityTier || getQualityProfile().tier);
  let bloomEnabled = opts.bloomEnabled !== false;
  let motionEnabled = opts.motionEnabled !== false;
  let colorGradingEnabled = opts.colorGradingEnabled !== false;
  let sunShaftsEnabled = opts.sunShaftsEnabled !== false;
  let ssaoEnabled = opts.ssaoEnabled !== false;
  let fxaaEnabled = opts.fxaaEnabled !== false;
  const initPixelScale = Number(opts.pixelScale);
  let pixelScale = Number.isFinite(initPixelScale) && initPixelScale > 0 ? clamp(initPixelScale, 0, 16) : 0.0;
  let activeGradePreset = typeof opts.gradePreset === 'string' && GRADE_PRESETS[opts.gradePreset]
    ? opts.gradePreset
    : 'alpine-gold';
  let disposed = false;
  let lastMotionStrength = 0;
  let lastSunShaftStrength = 0;

  const caps = detectPostCapabilities(renderer);
  const isHdr = caps.isHdr;
  const rtType = isHdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const depthTextureActive = Boolean(caps.hasDepthTexture);

  const getBloomScale = (t) => (t === 'ultra' || t === 'high' ? 0.30 : t === 'medium' ? 0.24 : 0.20);
  const getBlurTaps = (t) => (t === 'ultra' || t === 'high' ? 8 : 5);
  const getSsaoTaps = (t) => (t === 'ultra' || t === 'high' ? 8 : t === 'medium' ? 5 : 0);
  const getSamples = (t) => (depthTextureActive ? 0 : !caps.canMsaa || t === 'eco' ? 0 : caps.maxSamples);

  let bloomScale = getBloomScale(tier);
  let blurTaps = getBlurTaps(tier);
  let ssaoTaps = getSsaoTaps(tier);
  let curSamples = getSamples(tier);

  const initSize = new THREE.Vector2(640, 360);
  if (renderer && typeof renderer.getDrawingBufferSize === 'function') {
    renderer.getDrawingBufferSize(initSize);
  }
  let curW = Math.max(2, Math.floor(initSize.x) || 640);
  let curH = Math.max(2, Math.floor(initSize.y) || 360);
  let bw = Math.max(2, Math.floor(curW * bloomScale));
  let bh = Math.max(2, Math.floor(curH * bloomScale));

  const baseRtOpts = {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: rtType,
    depthBuffer: false,
    stencilBuffer: false,
  };

  const ldrRtOpts = {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    depthBuffer: false,
    stencilBuffer: false,
  };

  function allocateSceneTarget(w, h) {
    let depthTex = null;
    if (depthTextureActive) {
      depthTex = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
      depthTex.format = THREE.DepthFormat;
      depthTex.minFilter = THREE.NearestFilter;
      depthTex.magFilter = THREE.NearestFilter;
      depthTex.generateMipmaps = false;
    }
    const rt = new THREE.WebGLRenderTarget(w, h, {
      ...baseRtOpts,
      depthBuffer: true,
      samples: curSamples,
      depthTexture: depthTex,
    });
    rt.texture.generateMipmaps = false;
    return rt;
  }

  let sceneRT = allocateSceneTarget(curW, curH);
  let ldrRT = new THREE.WebGLRenderTarget(curW, curH, ldrRtOpts);
  let bloomA = new THREE.WebGLRenderTarget(bw, bh, baseRtOpts);
  let bloomB = new THREE.WebGLRenderTarget(bw, bh, baseRtOpts);
  ldrRT.texture.generateMipmaps = false;
  bloomA.texture.generateMipmaps = false;
  bloomB.texture.generateMipmaps = false;

  const fsGeo = new THREE.BufferGeometry();
  fsGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)
  );
  fsGeo.setAttribute(
    'uv',
    new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2)
  );
  const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const fsScene = new THREE.Scene();

  const extractMat = new THREE.ShaderMaterial({
    uniforms: {
      tInput: { value: sceneRT.texture },
      uTexel: { value: new THREE.Vector2(1 / curW, 1 / curH) },
      uThreshold: { value: opts.threshold !== undefined ? opts.threshold : isHdr ? 0.90 : 0.76 },
      uKnee: { value: 0.36 },
    },
    vertexShader: POST_FS_VERT,
    fragmentShader: POST_EXTRACT_FRAG,
    depthTest: false,
    depthWrite: false,
  });

  const kawaseMat = new THREE.ShaderMaterial({
    uniforms: {
      tInput: { value: bloomA.texture },
      uTexel: { value: new THREE.Vector2(1 / bw, 1 / bh) },
      uOffset: { value: 1.25 },
    },
    vertexShader: POST_FS_VERT,
    fragmentShader: POST_KAWASE_FRAG,
    depthTest: false,
    depthWrite: false,
  });

  const initGrade = GRADE_PRESETS[activeGradePreset];
  const ssaoDefaultStrength = Number.isFinite(opts.ssaoStrength) ? clamp(opts.ssaoStrength, 0, 2.0) : 0.64;
  const ssaoDefaultRadius = Number.isFinite(opts.ssaoRadius) ? clamp(opts.ssaoRadius, 0.2, 3.0) : 0.85;
  const aerialOverrideStrength = Number.isFinite(opts.aerialStrength) ? clamp(opts.aerialStrength, 0, 1.5) : null;
  const aerialOverrideColor = opts.aerialColor !== undefined ? parseColorSafe(opts.aerialColor) : null;
  const aerialOverrideStart = Number.isFinite(opts.aerialStart) ? opts.aerialStart : null;
  const aerialOverrideEnd = Number.isFinite(opts.aerialEnd) ? opts.aerialEnd : null;

  const compositeUniforms = {
    tScene: { value: sceneRT.texture },
    tBloom: { value: bloomA.texture },
    uBloomStrength: { value: opts.bloomStrength !== undefined ? opts.bloomStrength : 0.52 },
    uExposure: { value: initGrade.exposure },
    uMotionStrength: { value: 0.0 },
    uBoost: { value: 0.0 },
    uDriftShear: { value: 0.0 },
    uBlurTaps: { value: blurTaps },
    uBlurCenter: { value: new THREE.Vector2(0.5, 0.47) },
    uSunScreenPos: { value: new THREE.Vector2(0.5, 0.8) },
    uSunShaftStrength: { value: 0.0 },
    uSunShaftColor: { value: new THREE.Color(0xffcf82) },
    uGradeEnabled: { value: colorGradingEnabled ? 1.0 : 0.0 },
    uTemperature: { value: initGrade.temperature },
    uTint: { value: initGrade.tint },
    uShadowTint: { value: new THREE.Vector3(...initGrade.shadowTint) },
    uHighlightTint: { value: new THREE.Vector3(...initGrade.highlightTint) },
    uShadowLift: { value: initGrade.shadowLift },
    uContrast: { value: initGrade.contrast },
    uSaturation: { value: initGrade.saturation },
    uRecessAo: { value: initGrade.recessAo },
    uVignette: { value: initGrade.vignette },
    uOutputLumaAlpha: { value: fxaaEnabled ? 1.0 : 0.0 },
  };

  if (depthTextureActive) {
    compositeUniforms.tDepth = { value: sceneRT.depthTexture };
    compositeUniforms.uSsaoStrength = { value: ssaoDefaultStrength };
    compositeUniforms.uSsaoRadius = { value: ssaoDefaultRadius };
    compositeUniforms.uSsaoTaps = { value: ssaoTaps };
    compositeUniforms.uCameraNear = { value: 0.1 };
    compositeUniforms.uCameraFar = { value: 500.0 };
    compositeUniforms.uProjScale = { value: new THREE.Vector2(0.5, 0.866) };
    compositeUniforms.uViewRayScale = { value: new THREE.Vector2(1.0, 0.577) };
    compositeUniforms.uAerialStrength = {
      value: aerialOverrideStrength !== null ? aerialOverrideStrength : initGrade.aerialStrength,
    };
    compositeUniforms.uAerialColor = {
      value: aerialOverrideColor
        ? aerialOverrideColor.clone()
        : new THREE.Color().setRGB(...initGrade.aerialColor),
    };
    compositeUniforms.uAerialStart = {
      value: aerialOverrideStart !== null ? aerialOverrideStart : initGrade.aerialStart,
    };
    compositeUniforms.uAerialEnd = {
      value: aerialOverrideEnd !== null ? aerialOverrideEnd : initGrade.aerialEnd,
    };
  }

  const compositeMat = new THREE.ShaderMaterial({
    defines: depthTextureActive ? { USE_DEPTH_SSAO: 1 } : {},
    uniforms: compositeUniforms,
    vertexShader: POST_FS_VERT,
    fragmentShader: POST_COMPOSITE_FRAG,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });

  const fxaaMat = new THREE.ShaderMaterial({
    uniforms: {
      tInput: { value: ldrRT.texture },
      uTexel: { value: new THREE.Vector2(1 / curW, 1 / curH) },
      uResolution: { value: new THREE.Vector2(curW, curH) },
      uFxaaEnabled: { value: fxaaEnabled ? 1.0 : 0.0 },
      uPixelScale: { value: pixelScale },
    },
    vertexShader: POST_FS_VERT,
    fragmentShader: POST_FXAA_FRAG,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });

  const fsMesh = new THREE.Mesh(fsGeo, extractMat);
  fsMesh.frustumCulled = false;
  fsScene.add(fsMesh);

  const lastSceneStats = { calls: 0, triangles: 0, geometries: 0, textures: 0 };
  const _sunProj = new THREE.Vector3();
  const _camFwd = new THREE.Vector3();
  const _sunNorm = new THREE.Vector3();
  const _gradeState = {
    exposure: initGrade.exposure,
    temperature: initGrade.temperature,
    tint: initGrade.tint,
    shadowTint: new THREE.Vector3(...initGrade.shadowTint),
    highlightTint: new THREE.Vector3(...initGrade.highlightTint),
    shadowLift: initGrade.shadowLift,
    contrast: initGrade.contrast,
    saturation: initGrade.saturation,
    recessAo: initGrade.recessAo,
    vignette: initGrade.vignette,
    aerialStrength: aerialOverrideStrength !== null ? aerialOverrideStrength : initGrade.aerialStrength,
    aerialColor: aerialOverrideColor
      ? aerialOverrideColor.clone()
      : new THREE.Color().setRGB(...initGrade.aerialColor),
    aerialStart: aerialOverrideStart !== null ? aerialOverrideStart : initGrade.aerialStart,
    aerialEnd: aerialOverrideEnd !== null ? aerialOverrideEnd : initGrade.aerialEnd,
  };

  function captureStats() {
    if (!renderer || !renderer.info) return;
    if (renderer.info.render) {
      lastSceneStats.calls = renderer.info.render.calls || 0;
      lastSceneStats.triangles = renderer.info.render.triangles || 0;
    }
    if (renderer.info.memory) {
      lastSceneStats.geometries = renderer.info.memory.geometries || 0;
      lastSceneStats.textures = renderer.info.memory.textures || 0;
    }
  }

  function recreateTargets() {
    if (disposed) return;
    if (sceneRT.depthTexture) {
      sceneRT.depthTexture.dispose();
    }
    sceneRT.dispose();
    ldrRT.dispose();
    bloomA.dispose();
    bloomB.dispose();
    sceneRT = allocateSceneTarget(curW, curH);
    ldrRT = new THREE.WebGLRenderTarget(curW, curH, ldrRtOpts);
    bloomA = new THREE.WebGLRenderTarget(bw, bh, baseRtOpts);
    bloomB = new THREE.WebGLRenderTarget(bw, bh, baseRtOpts);
    ldrRT.texture.generateMipmaps = false;
    bloomA.texture.generateMipmaps = false;
    bloomB.texture.generateMipmaps = false;
    extractMat.uniforms.tInput.value = sceneRT.texture;
    extractMat.uniforms.uTexel.value.set(1 / curW, 1 / curH);
    kawaseMat.uniforms.tInput.value = bloomA.texture;
    kawaseMat.uniforms.uTexel.value.set(1 / bw, 1 / bh);
    compositeMat.uniforms.tScene.value = sceneRT.texture;
    compositeMat.uniforms.tBloom.value = bloomA.texture;
    if (depthTextureActive && compositeMat.uniforms.tDepth) {
      compositeMat.uniforms.tDepth.value = sceneRT.depthTexture;
    }
    fxaaMat.uniforms.tInput.value = ldrRT.texture;
    fxaaMat.uniforms.uTexel.value.set(1 / curW, 1 / curH);
    fxaaMat.uniforms.uResolution.value.set(curW, curH);
  }

  function setSize(w, h, dpr) {
    if (disposed || !(w > 0 && h > 0)) return;
    const ratio = Number.isFinite(dpr) && dpr > 0
      ? dpr
      : renderer && typeof renderer.getPixelRatio === 'function'
        ? renderer.getPixelRatio()
        : 1;
    const rw = Math.max(2, Math.floor(w * ratio));
    const rh = Math.max(2, Math.floor(h * ratio));
    const nbw = Math.max(2, Math.floor(rw * bloomScale));
    const nbh = Math.max(2, Math.floor(rh * bloomScale));
    if (rw === curW && rh === curH && nbw === bw && nbh === bh) return;
    curW = rw;
    curH = rh;
    bw = nbw;
    bh = nbh;
    if (depthTextureActive) {
      recreateTargets();
      return;
    }
    sceneRT.setSize(rw, rh);
    ldrRT.setSize(rw, rh);
    bloomA.setSize(nbw, nbh);
    bloomB.setSize(nbw, nbh);
    extractMat.uniforms.uTexel.value.set(1 / rw, 1 / rh);
    kawaseMat.uniforms.uTexel.value.set(1 / nbw, 1 / nbh);
    fxaaMat.uniforms.uTexel.value.set(1 / rw, 1 / rh);
    fxaaMat.uniforms.uResolution.value.set(rw, rh);
  }

  function setQuality(nextTier) {
    tier = resolveTier(nextTier);
    bloomScale = getBloomScale(tier);
    blurTaps = getBlurTaps(tier);
    ssaoTaps = getSsaoTaps(tier);
    compositeMat.uniforms.uBlurTaps.value = blurTaps;
    if (depthTextureActive && compositeMat.uniforms.uSsaoTaps) {
      compositeMat.uniforms.uSsaoTaps.value = ssaoTaps;
    }
    const nextSamples = getSamples(tier);
    const nbw = Math.max(2, Math.floor(curW * bloomScale));
    const nbh = Math.max(2, Math.floor(curH * bloomScale));
    if (nextSamples !== curSamples) {
      curSamples = nextSamples;
      bw = nbw;
      bh = nbh;
      recreateTargets();
    } else if (nbw !== bw || nbh !== bh) {
      bw = nbw;
      bh = nbh;
      bloomA.setSize(nbw, nbh);
      bloomB.setSize(nbw, nbh);
      kawaseMat.uniforms.uTexel.value.set(1 / nbw, 1 / nbh);
    }
  }

  function setGradePreset(preset) {
    if (typeof preset === 'string') {
      const key = GRADE_PRESETS[preset] ? preset : 'neutral';
      activeGradePreset = key;
      const g = GRADE_PRESETS[key];
      _gradeState.exposure = g.exposure;
      _gradeState.temperature = g.temperature;
      _gradeState.tint = g.tint;
      _gradeState.shadowTint.set(...g.shadowTint);
      _gradeState.highlightTint.set(...g.highlightTint);
      _gradeState.shadowLift = g.shadowLift;
      _gradeState.contrast = g.contrast;
      _gradeState.saturation = g.saturation;
      _gradeState.recessAo = g.recessAo;
      _gradeState.vignette = g.vignette;
      _gradeState.aerialStrength = g.aerialStrength;
      _gradeState.aerialColor.setRGB(...g.aerialColor);
      _gradeState.aerialStart = g.aerialStart;
      _gradeState.aerialEnd = g.aerialEnd;
    } else if (preset && typeof preset === 'object') {
      if (Number.isFinite(preset.exposure)) _gradeState.exposure = preset.exposure;
      if (Number.isFinite(preset.temperature)) _gradeState.temperature = preset.temperature;
      if (Number.isFinite(preset.tint)) _gradeState.tint = preset.tint;
      if (preset.shadowTint) parseVec3Safe(preset.shadowTint, 1, 1, 1, _gradeState.shadowTint);
      if (preset.highlightTint) parseVec3Safe(preset.highlightTint, 1, 1, 1, _gradeState.highlightTint);
      if (Number.isFinite(preset.shadowLift)) _gradeState.shadowLift = preset.shadowLift;
      if (Number.isFinite(preset.contrast)) _gradeState.contrast = preset.contrast;
      if (Number.isFinite(preset.saturation)) _gradeState.saturation = preset.saturation;
      if (Number.isFinite(preset.recessAo)) _gradeState.recessAo = preset.recessAo;
      if (Number.isFinite(preset.vignette)) _gradeState.vignette = preset.vignette;
      if (Number.isFinite(preset.aerialStrength)) _gradeState.aerialStrength = clamp(preset.aerialStrength, 0, 1.5);
      if (preset.aerialColor !== undefined) parseColorSafe(preset.aerialColor, 0x738294, _gradeState.aerialColor);
      if (Number.isFinite(preset.aerialStart)) _gradeState.aerialStart = preset.aerialStart;
      if (Number.isFinite(preset.aerialEnd)) _gradeState.aerialEnd = preset.aerialEnd;
      activeGradePreset = 'custom';
    }
    return activeGradePreset;
  }

  function setAerialPerspective(cfg = {}) {
    if (!cfg || typeof cfg !== 'object') return;
    if (Number.isFinite(cfg.strength)) _gradeState.aerialStrength = clamp(cfg.strength, 0, 1.5);
    if (cfg.color !== undefined) parseColorSafe(cfg.color, 0x738294, _gradeState.aerialColor);
    if (Number.isFinite(cfg.start)) _gradeState.aerialStart = cfg.start;
    if (Number.isFinite(cfg.end)) _gradeState.aerialEnd = cfg.end;
  }

  function setPixelScale(scale) {
    const n = Number(scale);
    pixelScale = Number.isFinite(n) && n > 0 ? clamp(n, 0, 16) : 0.0;
    fxaaMat.uniforms.uPixelScale.value = pixelScale;
    return pixelScale;
  }

  function isSsaoActive() {
    return Boolean(!disposed && ssaoEnabled && depthTextureActive && ssaoTaps > 0);
  }

  function isFxaaActive() {
    return Boolean(!disposed && fxaaEnabled);
  }

  function render(arg1, arg2, arg3) {
    if (disposed) return false;
    let targetScene = boundScene;
    let targetCamera = boundCamera;
    let params = {};
    if (arg1 && arg1.isScene) {
      targetScene = arg1;
      targetCamera = arg2 || boundCamera;
      params = arg3 || {};
    } else if (arg1 && typeof arg1 === 'object') {
      params = arg1;
      if (params.scene) targetScene = params.scene;
      if (params.camera) targetCamera = params.camera;
    }
    if (!targetScene || !targetCamera) return false;

    const u = compositeMat.uniforms;
    const speedRatio = clamp(Number(params.speedRatio) || 0, 0, 1);
    const boostVal = clamp(Number(params.boost ?? params.nitroBoost) || 0, 0, 1);
    const driftVal = clamp(Number(params.drift ?? params.driftShear) || 0, -1, 1);
    const rawMotion =
      params.motionStrength !== undefined
        ? clamp(Number(params.motionStrength) || 0, 0, 1)
        : clamp(speedRatio * 0.62 + boostVal * 0.36 + Math.abs(driftVal) * 0.32, 0, 1);

    lastMotionStrength = motionEnabled ? rawMotion : 0;
    u.uExposure.value = Number.isFinite(params.exposure) ? params.exposure : _gradeState.exposure;
    u.uBloomStrength.value = bloomEnabled
      ? (Number.isFinite(params.bloomStrength) ? params.bloomStrength : 0.52)
      : 0.0;
    u.uMotionStrength.value = lastMotionStrength;
    u.uBoost.value = motionEnabled ? boostVal : 0.0;
    u.uDriftShear.value = motionEnabled ? driftVal : 0.0;
    u.uBlurCenter.value.set(
      Number.isFinite(params.blurCenterX) ? params.blurCenterX : clamp(0.5 - driftVal * 0.10, 0.42, 0.58),
      Number.isFinite(params.blurCenterY) ? params.blurCenterY : 0.47
    );

    if (depthTextureActive) {
      const camNear = Number.isFinite(targetCamera.near) && targetCamera.near > 0 ? targetCamera.near : 0.1;
      const camFar = Number.isFinite(targetCamera.far) && targetCamera.far > camNear ? targetCamera.far : 500.0;
      const camFov = Number.isFinite(targetCamera.fov) && targetCamera.fov > 1 ? targetCamera.fov : 60.0;
      const camAspect =
        Number.isFinite(targetCamera.aspect) && targetCamera.aspect > 0.05
          ? targetCamera.aspect
          : curW / Math.max(1, curH);
      const tanHalfFov = Math.tan((camFov * Math.PI) / 360.0);
      const safeTan = Math.max(0.05, tanHalfFov);

      u.uCameraNear.value = camNear;
      u.uCameraFar.value = camFar;
      u.uViewRayScale.value.set(safeTan * camAspect, safeTan);
      u.uProjScale.value.set(0.5 / (safeTan * camAspect), 0.5 / safeTan);

      const activeSsao = isSsaoActive();
      const baseSsao = Number.isFinite(params.ssaoStrength)
        ? clamp(params.ssaoStrength, 0, 2.0)
        : ssaoDefaultStrength * (tier === 'medium' ? 0.84 : 1.0);
      u.uSsaoStrength.value = activeSsao ? baseSsao : 0.0;
      u.uSsaoRadius.value = Number.isFinite(params.ssaoRadius)
        ? clamp(params.ssaoRadius, 0.2, 3.0)
        : ssaoDefaultRadius;
      u.uSsaoTaps.value = activeSsao ? ssaoTaps : 0;

      u.uAerialStrength.value = Number.isFinite(params.aerialStrength)
        ? clamp(params.aerialStrength, 0, 1.5)
        : _gradeState.aerialStrength;
      if (params.aerialColor !== undefined) {
        parseColorSafe(params.aerialColor, 0x738294, u.uAerialColor.value);
      } else {
        u.uAerialColor.value.copy(_gradeState.aerialColor);
      }
      u.uAerialStart.value = Number.isFinite(params.aerialStart) ? params.aerialStart : _gradeState.aerialStart;
      u.uAerialEnd.value = Number.isFinite(params.aerialEnd) ? params.aerialEnd : _gradeState.aerialEnd;
    }

    let shaftStr = 0;
    let sunX = Number.isFinite(params.sunScreenX) ? params.sunScreenX : 0.5;
    let sunY = Number.isFinite(params.sunScreenY) ? params.sunScreenY : 0.8;
    if (sunShaftsEnabled && params.sunShafts !== false) {
      if (Number.isFinite(params.sunShaftStrength)) {
        shaftStr = clamp(params.sunShaftStrength, 0, 1.5);
      } else if (params.sunDir) {
        parseVec3Safe(params.sunDir, 0, 0.5, -1, _sunNorm).normalize();
        targetCamera.updateMatrixWorld();
        targetCamera.getWorldDirection(_camFwd);
        const align = clamp(_camFwd.dot(_sunNorm), 0, 1);
        if (align > 0.12) {
          _sunProj.copy(targetCamera.position).addScaledVector(_sunNorm, 220).project(targetCamera);
          if (_sunProj.z >= -1 && _sunProj.z <= 1) {
            sunX = clamp(_sunProj.x * 0.5 + 0.5, -0.35, 1.35);
            sunY = clamp(_sunProj.y * 0.5 + 0.5, -0.35, 1.35);
            const offFade = 1 - smoothstep(0.65, 1.4, Math.hypot(sunX - 0.5, sunY - 0.5));
            const weight = Number.isFinite(params.sunShaftWeight) ? params.sunShaftWeight : 0.72;
            shaftStr = Math.pow(align, 2.0) * offFade * weight;
          }
        }
      }
    }
    lastSunShaftStrength = shaftStr;
    u.uSunScreenPos.value.set(sunX, sunY);
    u.uSunShaftStrength.value = shaftStr;
    if (params.sunShaftColor !== undefined) {
      parseColorSafe(params.sunShaftColor, 0xffcf82, u.uSunShaftColor.value);
    }

    u.uGradeEnabled.value = colorGradingEnabled ? 1.0 : 0.0;
    u.uTemperature.value = Number.isFinite(params.temperature) ? params.temperature : _gradeState.temperature;
    u.uTint.value = Number.isFinite(params.tint) ? params.tint : _gradeState.tint;
    if (params.shadowTint) parseVec3Safe(params.shadowTint, 1, 1, 1, u.uShadowTint.value);
    else u.uShadowTint.value.copy(_gradeState.shadowTint);
    if (params.highlightTint) parseVec3Safe(params.highlightTint, 1, 1, 1, u.uHighlightTint.value);
    else u.uHighlightTint.value.copy(_gradeState.highlightTint);
    u.uShadowLift.value = Number.isFinite(params.shadowLift) ? params.shadowLift : _gradeState.shadowLift;
    u.uContrast.value = Number.isFinite(params.contrast) ? params.contrast : _gradeState.contrast;
    u.uSaturation.value = Number.isFinite(params.saturation) ? params.saturation : _gradeState.saturation;
    u.uRecessAo.value = Number.isFinite(params.recessAo) ? params.recessAo : _gradeState.recessAo;
    u.uVignette.value =
      (Number.isFinite(params.vignette) ? params.vignette : _gradeState.vignette) +
      (motionEnabled ? boostVal * 0.07 : 0);

    const activePixelScale =
      params.pixelScale !== undefined
        ? (Number.isFinite(Number(params.pixelScale)) && Number(params.pixelScale) > 0
            ? clamp(Number(params.pixelScale), 0, 16)
            : 0.0)
        : pixelScale;
    const runFxaa = isFxaaActive();
    const runFinalPass = runFxaa || activePixelScale > 0.5;
    u.uOutputLumaAlpha.value = runFxaa ? 1.0 : 0.0;
    fxaaMat.uniforms.uFxaaEnabled.value = runFxaa ? 1.0 : 0.0;
    fxaaMat.uniforms.uPixelScale.value = activePixelScale;

    if (!isValidWebGLRenderer(renderer)) {
      return false;
    }

    const prevToneMapping = renderer.toneMapping;
    const prevAutoClear = renderer.autoClear;
    try {
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.setRenderTarget(sceneRT);
      renderer.clear(true, true, false);
      renderer.render(targetScene, targetCamera);
      captureStats();

      renderer.autoClear = false;
      if (bloomEnabled) {
        fsMesh.material = extractMat;
        extractMat.uniforms.tInput.value = sceneRT.texture;
        renderer.setRenderTarget(bloomA);
        renderer.render(fsScene, fsCam);

        fsMesh.material = kawaseMat;
        kawaseMat.uniforms.tInput.value = bloomA.texture;
        kawaseMat.uniforms.uOffset.value = 1.25;
        renderer.setRenderTarget(bloomB);
        renderer.render(fsScene, fsCam);

        kawaseMat.uniforms.tInput.value = bloomB.texture;
        kawaseMat.uniforms.uOffset.value = 2.75;
        renderer.setRenderTarget(bloomA);
        renderer.render(fsScene, fsCam);
      }

      fsMesh.material = compositeMat;
      u.tScene.value = sceneRT.texture;
      u.tBloom.value = bloomA.texture;
      if (depthTextureActive && u.tDepth) {
        u.tDepth.value = sceneRT.depthTexture;
      }

      if (runFinalPass) {
        renderer.setRenderTarget(ldrRT);
        renderer.render(fsScene, fsCam);

        fsMesh.material = fxaaMat;
        fxaaMat.uniforms.tInput.value = ldrRT.texture;
        renderer.setRenderTarget(null);
        renderer.render(fsScene, fsCam);
      } else {
        renderer.setRenderTarget(null);
        renderer.render(fsScene, fsCam);
      }
    } finally {
      renderer.toneMapping = prevToneMapping;
      renderer.autoClear = prevAutoClear;
      renderer.setRenderTarget(null);
    }

    return true;
  }

  function getState() {
    return {
      active: !disposed,
      tier,
      isHdr,
      msaaSamples: curSamples,
      blurTaps,
      bloomEnabled,
      motionEnabled,
      colorGradingEnabled,
      sunShaftsEnabled,
      ssaoEnabled,
      ssaoActive: isSsaoActive(),
      ssaoTaps: isSsaoActive() ? ssaoTaps : 0,
      fxaaEnabled,
      fxaaActive: isFxaaActive(),
      depthTextureActive: Boolean(!disposed && depthTextureActive && sceneRT.depthTexture),
      aerialStrength: Number(_gradeState.aerialStrength.toFixed(3)),
      gradePreset: activeGradePreset,
      pixelScale,
      width: curW,
      height: curH,
      lastMotionStrength: Number(lastMotionStrength.toFixed(4)),
      lastSunShaftStrength: Number(lastSunShaftStrength.toFixed(4)),
      lastSceneStats: { ...lastSceneStats },
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (sceneRT.depthTexture) {
      sceneRT.depthTexture.dispose();
    }
    sceneRT.dispose();
    ldrRT.dispose();
    bloomA.dispose();
    bloomB.dispose();
    fsGeo.dispose();
    extractMat.dispose();
    kawaseMat.dispose();
    compositeMat.dispose();
    fxaaMat.dispose();
  }

  return {
    render,
    setSize,
    resize: setSize,
    setQuality,
    setBloomEnabled(on) {
      bloomEnabled = Boolean(on);
    },
    setMotionEnabled(on) {
      motionEnabled = Boolean(on);
    },
    setMotionBlurEnabled(on) {
      motionEnabled = Boolean(on);
    },
    setColorGradingEnabled(on) {
      colorGradingEnabled = Boolean(on);
    },
    setSunShaftsEnabled(on) {
      sunShaftsEnabled = Boolean(on);
    },
    setSsaoEnabled(on) {
      ssaoEnabled = Boolean(on);
    },
    setFxaaEnabled(on) {
      fxaaEnabled = Boolean(on);
    },
    setPixelScale,
    setAerialPerspective,
    setGradePreset,
    recreateTargets,
    getState,
    getStatus: getState,
    dispose,
  };
}

// =========================================================================
// 9. Standardized 10-Point Realism Audit Report Helper (+ v2 Telemetry)
// =========================================================================
function scanRealismSceneTelemetry(roots) {
  const normalSet = new Set();
  const roughSet = new Set();
  let physicalClearcoat = false;
  let botanicalFoliage = false;
  let splatTerrain = false;

  for (let r = 0; r < roots.length; r += 1) {
    const root = roots[r];
    if (!root || typeof root.traverse !== 'function') continue;
    root.traverse((obj) => {
      if (!obj || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (let i = 0; i < mats.length; i += 1) {
        const m = mats[i];
        if (!m) continue;
        if (m.normalMap && m.normalMap.isTexture) normalSet.add(m.normalMap.uuid);
        if (m.roughnessMap && m.roughnessMap.isTexture) roughSet.add(m.roughnessMap.uuid);
        if (m.userData && m.userData._splatTerrain) {
          splatTerrain = true;
          const layers = m.userData.layers;
          if (layers) {
            if (layers.groundNormal && layers.groundNormal.isTexture) normalSet.add(layers.groundNormal.uuid);
            if (layers.cliffNormal && layers.cliffNormal.isTexture) normalSet.add(layers.cliffNormal.uuid);
          }
        }
        if (m.uniforms && (m.uniforms.uSplatOn || m.uniforms.uLayer0Map)) {
          splatTerrain = true;
        }
        if (
          (m.isMeshPhysicalMaterial && Number(m.clearcoat) > 0.05) ||
          (m.userData && m.userData._physicalAutoMaterial === 'clearcoat')
        ) {
          physicalClearcoat = true;
        }
        if (m.userData && m.userData._botanicalFoliage) {
          botanicalFoliage = true;
        }
      }
    });
  }
  return {
    normalMaps: normalSet.size,
    roughnessMaps: roughSet.size,
    physicalClearcoat,
    botanicalFoliage,
    splatTerrain,
  };
}

export function buildRealismAuditReport(ctx = {}) {
  const c = ctx || {};
  const fx = c.fx || {};
  const pbrOn = fx.pbr !== false;
  const skyOn = fx.sky !== false;
  const shadowsOn = fx.shadows !== false;
  const waterOn = fx.water !== false;
  const dustOn = fx.dust !== false;
  const volumetricOn = fx.volumetric !== false;
  const motionOn = fx.motion !== false;

  const hasNoiseFn = typeof c.getSurfaceBump === 'function';
  let sampleBump = 0;
  if (Number.isFinite(c.sampleBump)) {
    sampleBump = c.sampleBump;
  } else if (hasNoiseFn) {
    try {
      const val = Number(c.getSurfaceBump(0, 0));
      sampleBump = Number.isFinite(val) ? val : 0;
    } catch {
      sampleBump = 0;
    }
  }
  const proceduralNoiseOk = Boolean(
    c.proceduralNoise === true ||
      c.noise ||
      hasNoiseFn ||
      c.trackStats?.proceduralNoise === true
  );

  const roots = Array.isArray(c.sceneRoots) ? c.sceneRoots : c.scene ? [c.scene] : [];
  const sceneScan = scanRealismSceneTelemetry(roots);

  let pbrSetNormals = 0;
  let pbrSetRough = 0;
  if (Array.isArray(c.pbrSets)) {
    for (let i = 0; i < c.pbrSets.length; i += 1) {
      const set = c.pbrSets[i];
      if (set && set.normalMap && set.normalMap.isTexture) pbrSetNormals += 1;
      if (set && set.roughnessMap && set.roughnessMap.isTexture) pbrSetRough += 1;
    }
  }

  const normalMapsTotal = Number.isFinite(c.normalMaps)
    ? c.normalMaps
    : Math.max(
        sceneScan.normalMaps,
        pbrSetNormals,
        (Number(c.trackNormalMaps) || 0) + (Number(c.vehicleNormalMaps) || 0)
      );
  const roughnessMapsTotal = Number.isFinite(c.roughnessMaps)
    ? c.roughnessMaps
    : Math.max(
        sceneScan.roughnessMaps,
        pbrSetRough,
        (Number(c.trackRoughnessMaps) || 0) + (Number(c.vehicleRoughnessMaps) || 0)
      );

  const normalMapsOk = Boolean(pbrOn && normalMapsTotal > 0);
  const roughnessMapsOk = Boolean(pbrOn && roughnessMapsTotal > 0);

  const hasEnvironment = Boolean(
    c.hasEnvironment ||
      (c.scene && c.scene.environment && c.scene.environment.isTexture) ||
      (c.env && c.env.envMap && c.env.envMap.isTexture)
  );
  const hasSkyDome = Boolean(
    c.hasSkyDome ||
      (c.env && c.env.skyDome && c.env.skyDome.mesh && c.env.skyDome.mesh.visible) ||
      (c.skyDome && c.skyDome.skyMesh && c.skyDome.skyMesh.visible)
  );
  const hasClouds = Boolean(
    c.hasClouds ||
      (c.env && c.env.cloudLayer && c.env.cloudLayer.group && c.env.cloudLayer.group.visible) ||
      (c.cloudLayer && c.cloudLayer.group && c.cloudLayer.group.visible)
  );
  const cloudsSatisfied = c.env && c.env.cloudLayer ? hasClouds || Boolean(c.cloudsOptional) : true;
  const isHdrEnvironment = Boolean(c.env ? c.env.isHdrEnvironment : c.isHdrEnvironment);
  const environmentIntensity = Number(
    (c.scene && Number.isFinite(c.scene.environmentIntensity)
      ? c.scene.environmentIntensity
      : Number(c.environmentIntensity) || 0
    ).toFixed(3)
  );
  const hdriSkyIblOk = Boolean(skyOn && hasEnvironment && hasSkyDome && cloudsSatisfied);

  const shadowMapEnabled = Boolean(
    c.shadowMapEnabled !== undefined
      ? c.shadowMapEnabled
      : c.shadowRig
        ? c.shadowRig.isEnabled() &&
          (!c.renderer || !c.renderer.shadowMap || c.renderer.shadowMap.enabled)
        : c.renderer && c.renderer.shadowMap && c.renderer.shadowMap.enabled
  );
  const shadowType =
    c.renderer && c.renderer.shadowMap
      ? c.renderer.shadowMap.type === THREE.PCFSoftShadowMap
        ? 'PCFSoftShadowMap'
        : String(c.renderer.shadowMap.type)
      : c.shadowRig
        ? c.shadowRig.getShadowType()
        : String(c.shadowType || 'PCFSoftShadowMap');
  const shadowMapSize = Number(
    c.shadowMapSize ??
      (c.shadowRig ? c.shadowRig.getShadowMapSize() : c.dirLight?.shadow?.mapSize?.x ?? 0)
  );
  const contactAoActive = Boolean(
    shadowsOn &&
      (c.contactAoActive ||
        (c.contactAo && c.contactAo.group && c.contactAo.group.visible) ||
        Number(c.contactAoCount) > 0)
  );
  const softShadowsAndAoOk = Boolean(
    shadowsOn && shadowMapEnabled && shadowType === 'PCFSoftShadowMap' && contactAoActive
  );

  const reflectorCount = Number(
    c.reflectorCount ?? (c.planarManager ? c.planarManager.getCount() : 0)
  );
  const renderedReflectors = Number(
    c.renderedReflectors ?? (c.planarManager ? c.planarManager.getActiveCount() : 0)
  );
  const planarActive = Boolean(
    waterOn &&
      reflectorCount > 0 &&
      (c.planarActive !== undefined
        ? c.planarActive
        : c.planarManager
          ? c.planarManager.isEnabled()
          : true)
  );
  const planarReflectionsOk = Boolean(planarActive && reflectorCount > 0);

  const vfxStats = c.tireVfx && typeof c.tireVfx.getStats === 'function' ? c.tireVfx.getStats() : c.vfxStats || null;
  const dustActive = Number(c.dustActive ?? vfxStats?.dustActive ?? vfxStats?.tireDustActive ?? 0);
  const skidMarksActive = Number(c.skidMarksActive ?? vfxStats?.skidMarksActive ?? 0);
  const dustSystemEnabled = Boolean(
    dustOn && (vfxStats ? vfxStats.enabled !== false : c.dustEnabled !== false)
  );
  const hasDustSystem = Boolean(c.tireVfx || vfxStats || c.hasTireVfx || dustActive > 0 || skidMarksActive > 0);
  const dynamicDustParticlesOk = Boolean(dustSystemEnabled && hasDustSystem);

  const susp = c.suspension || null;
  const suspHeave = Number(
    Number(c.suspHeave ?? susp?.heave ?? susp?.chassisHeave ?? 0).toFixed(4)
  );
  const suspRoll = Number(
    Number(c.suspRoll ?? susp?.roll ?? susp?.chassisRoll ?? 0).toFixed(4)
  );
  const suspPitch = Number(
    Number(c.suspPitch ?? susp?.pitch ?? susp?.chassisPitch ?? 0).toFixed(4)
  );
  const slipAngle = Number(
    Number(c.slipAngle ?? susp?.slipAngle ?? susp?.driftAngle ?? 0).toFixed(4)
  );
  const isDrifting = Boolean(c.isDrifting ?? susp?.isDrifting ?? Math.abs(slipAngle) > 0.14);
  const wheelCompression = Array.isArray(c.wheelCompression)
    ? c.wheelCompression.map((v) => Number(Number(v || 0).toFixed(4)))
    : Array.isArray(susp?.compressions)
      ? susp.compressions.map((v) => Number(Number(v || 0).toFixed(4)))
      : [0, 0, 0, 0];
  const hasSuspension = Boolean(
    susp ||
      c.suspensionAndDrift === true ||
      c.hasSuspension === true ||
      Number.isFinite(c.suspHeave) ||
      Number.isFinite(c.slipAngle)
  );
  const suspensionAndDriftOk = Boolean(
    hasSuspension &&
      Number.isFinite(suspHeave) &&
      Number.isFinite(suspRoll) &&
      Number.isFinite(suspPitch) &&
      Number.isFinite(slipAngle)
  );

  const vehicleBeams = Number(
    c.vehicleBeams ?? (c.headlightRig ? c.headlightRig.beamCount : 0)
  );
  const trackShafts = Number(c.trackShafts ?? c.volumetricShafts ?? 0);
  const headlightIntensity = Number(
    Number(c.headlightIntensity ?? (c.headlightRig ? c.headlightRig.getIntensity() : 0)).toFixed(3)
  );
  const postState =
    c.postPipeline && typeof c.postPipeline.getState === 'function'
      ? c.postPipeline.getState()
      : null;
  const sunShaftStrength = Number(
    Number(c.sunShaftStrength ?? postState?.lastSunShaftStrength ?? 0).toFixed(3)
  );
  const volumetricLightingOk = Boolean(
    volumetricOn && (vehicleBeams > 0 || trackShafts > 0 || sunShaftStrength > 0.001)
  );

  const postPassActive = Boolean(
    postState ? postState.active : c.postPassActive
  );
  const colorGradeActive = Boolean(
    postState ? postState.colorGradingEnabled : c.colorGradeActive
  );
  const motionBlurEnabled = Boolean(
    motionOn && (postState ? postState.motionEnabled : c.motionBlurEnabled !== false)
  );
  const motionBlurStrength = Number(
    Number(c.motionBlurStrength ?? postState?.lastMotionStrength ?? 0).toFixed(4)
  );
  const blurTaps = Number(postState ? postState.blurTaps : (c.blurTaps ?? 8));
  const msaaSamples = Number(postState ? postState.msaaSamples : (c.msaaSamples ?? 0));
  const hdrTarget = Boolean(postState ? postState.isHdr : c.hdrTarget);
  const ssaoActive = Boolean(c.ssaoActive !== undefined ? c.ssaoActive : postState?.ssaoActive);
  const fxaaActive = Boolean(c.fxaaActive !== undefined ? c.fxaaActive : postState?.fxaaActive);
  const depthTextureActive = Boolean(
    c.depthTextureActive !== undefined ? c.depthTextureActive : postState?.depthTextureActive
  );
  const physicalClearcoat = Boolean(
    c.physicalClearcoat !== undefined ? c.physicalClearcoat : sceneScan.physicalClearcoat
  );
  const botanicalFoliage = Boolean(
    c.botanicalFoliage !== undefined ? c.botanicalFoliage : sceneScan.botanicalFoliage
  );
  const splatTerrain = Boolean(
    c.splatTerrain !== undefined ? c.splatTerrain : sceneScan.splatTerrain
  );
  const motionBlurAndColorGradingOk = Boolean(postPassActive && colorGradeActive);

  const checks = {
    proceduralNoise: {
      ok: proceduralNoiseOk,
      hasSurfaceBumpFn: hasNoiseFn,
      sampleBump: Number(sampleBump.toFixed(4)),
    },
    normalMaps: {
      ok: normalMapsOk,
      total: normalMapsTotal,
    },
    roughnessMaps: {
      ok: roughnessMapsOk,
      total: roughnessMapsTotal,
    },
    hdriSkyIbl: {
      ok: hdriSkyIblOk,
      hasEnvironment,
      hasSkyDome,
      hasClouds,
      isHdrEnvironment,
      environmentIntensity,
    },
    softShadowsAndAo: {
      ok: softShadowsAndAoOk,
      shadowMapEnabled,
      shadowType,
      shadowMapSize,
      contactAoActive,
      ssaoActive,
      depthTextureActive,
    },
    planarReflections: {
      ok: planarReflectionsOk,
      reflectorCount,
      renderedReflectors,
      active: planarActive,
    },
    dynamicDustParticles: {
      ok: dynamicDustParticlesOk,
      dustActive,
      skidMarksActive,
      enabled: dustSystemEnabled,
    },
    suspensionAndDrift: {
      ok: suspensionAndDriftOk,
      suspHeave,
      suspRoll,
      suspPitch,
      slipAngle,
      isDrifting,
      wheelCompression,
      surfaceType: c.surfaceType || 'asphalt',
    },
    volumetricLighting: {
      ok: volumetricLightingOk,
      vehicleBeams,
      trackShafts,
      headlightIntensity,
      sunShaftStrength,
      active: volumetricLightingOk,
    },
    motionBlurAndColorGrading: {
      ok: motionBlurAndColorGradingOk,
      postPassActive,
      motionBlurEnabled,
      motionBlurStrength,
      blurTaps,
      msaaSamples,
      colorGradeActive,
      toneMapping: 'ACESFilmic',
      hdrTarget,
      ssaoActive,
      fxaaActive,
      depthTextureActive,
    },
  };

  let score = 0;
  const keys = Object.keys(checks);
  for (let i = 0; i < keys.length; i += 1) {
    if (checks[keys[i]].ok) score += 1;
  }

  return {
    engine: 'Three.js',
    score,
    checks,
    ssaoActive,
    fxaaActive,
    depthTextureActive,
    physicalClearcoat,
    botanicalFoliage,
    splatTerrain,
  };
}


// =========================================================================
// 10. v2 Shared Geometry & Procedural Texture Helpers
// =========================================================================
let biomeTerrainShaderCounter = 0;

function mergeIndexedGeometries(geos, disposeInputs = false) {
  let totalVerts = 0;
  let totalIdx = 0;
  const normalized = [];

  for (let i = 0; i < geos.length; i += 1) {
    const g = geos[i];
    if (!g || !g.attributes || !g.attributes.position) continue;
    const pos = g.attributes.position;
    if (!g.attributes.normal) {
      g.computeVertexNormals();
    }
    const vCount = pos.count;
    if (vCount === 0) continue;
    const idx = g.index;
    const iCount = idx ? idx.count : vCount;
    normalized.push({ g, vCount, iCount });
    totalVerts += vCount;
    totalIdx += iCount;
  }

  const out = new THREE.BufferGeometry();
  if (totalVerts === 0) {
    out.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3));
    out.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(0), 3));
    out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(0), 2));
    return out;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new (totalVerts > 65535 ? Uint32Array : Uint16Array)(totalIdx);

  let vOffset = 0;
  let iOffset = 0;

  for (let k = 0; k < normalized.length; k += 1) {
    const { g, vCount, iCount } = normalized[k];
    const posAttr = g.attributes.position;
    const normAttr = g.attributes.normal;
    const uvAttr = g.attributes.uv;

    for (let v = 0; v < vCount; v += 1) {
      const p3 = (vOffset + v) * 3;
      const u2 = (vOffset + v) * 2;
      const px = posAttr.getX(v);
      const py = posAttr.getY(v);
      const pz = posAttr.getZ(v);
      positions[p3] = Number.isFinite(px) ? px : 0;
      positions[p3 + 1] = Number.isFinite(py) ? py : 0;
      positions[p3 + 2] = Number.isFinite(pz) ? pz : 0;

      if (normAttr) {
        const nx = normAttr.getX(v);
        const ny = normAttr.getY(v);
        const nz = normAttr.getZ(v);
        const len = Math.hypot(nx, ny, nz);
        if (Number.isFinite(len) && len > 1e-6) {
          normals[p3] = nx / len;
          normals[p3 + 1] = ny / len;
          normals[p3 + 2] = nz / len;
        } else {
          normals[p3] = 0;
          normals[p3 + 1] = 1;
          normals[p3 + 2] = 0;
        }
      } else {
        normals[p3] = 0;
        normals[p3 + 1] = 1;
        normals[p3 + 2] = 0;
      }

      if (uvAttr) {
        const ux = uvAttr.getX(v);
        const uy = uvAttr.getY(v);
        uvs[u2] = Number.isFinite(ux) ? ux : 0;
        uvs[u2 + 1] = Number.isFinite(uy) ? uy : 0;
      } else {
        uvs[u2] = 0;
        uvs[u2 + 1] = 0;
      }
    }

    if (g.index) {
      const arr = g.index.array;
      for (let j = 0; j < iCount; j += 1) {
        indices[iOffset + j] = arr[j] + vOffset;
      }
    } else {
      for (let j = 0; j < iCount; j += 1) {
        indices[iOffset + j] = vOffset + j;
      }
    }

    vOffset += vCount;
    iOffset += iCount;
    if (disposeInputs) g.dispose();
  }

  out.setIndex(new THREE.BufferAttribute(indices, 1));
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

function dilateTransparentRgb(bytes, w, h, fallbackRgb) {
  const total = w * h;
  const filled = new Uint8Array(total);
  for (let i = 0; i < total; i += 1) {
    if (bytes[i * 4 + 3] > 28) filled[i] = 1;
  }

  const nextRgb = new Uint8Array(total * 3);
  for (let i = 0; i < total; i += 1) {
    nextRgb[i * 3] = bytes[i * 4];
    nextRgb[i * 3 + 1] = bytes[i * 4 + 1];
    nextRgb[i * 3 + 2] = bytes[i * 4 + 2];
  }

  for (let pass = 0; pass < 3; pass += 1) {
    const nextFilled = new Uint8Array(filled);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const idx = y * w + x;
        if (filled[idx]) continue;
        let sr = 0;
        let sg = 0;
        let sb = 0;
        let cnt = 0;
        for (let dy = -1; dy <= 1; dy += 1) {
          const ny = y + dy;
          if (ny < 0 || ny >= h) continue;
          for (let dx = -1; dx <= 1; dx += 1) {
            const nx = x + dx;
            if (nx < 0 || nx >= w) continue;
            const nIdx = ny * w + nx;
            if (filled[nIdx]) {
              sr += bytes[nIdx * 4];
              sg += bytes[nIdx * 4 + 1];
              sb += bytes[nIdx * 4 + 2];
              cnt += 1;
            }
          }
        }
        if (cnt > 0) {
          nextRgb[idx * 3] = Math.round(sr / cnt);
          nextRgb[idx * 3 + 1] = Math.round(sg / cnt);
          nextRgb[idx * 3 + 2] = Math.round(sb / cnt);
          nextFilled[idx] = 1;
        }
      }
    }
    for (let i = 0; i < total; i += 1) {
      if (nextFilled[i] && !filled[i]) {
        bytes[i * 4] = nextRgb[i * 3];
        bytes[i * 4 + 1] = nextRgb[i * 3 + 1];
        bytes[i * 4 + 2] = nextRgb[i * 3 + 2];
        filled[i] = 1;
      }
    }
  }

  const fr = fallbackRgb[0];
  const fg = fallbackRgb[1];
  const fb = fallbackRgb[2];
  for (let i = 0; i < total; i += 1) {
    if (!filled[i]) {
      bytes[i * 4] = fr;
      bytes[i * 4 + 1] = fg;
      bytes[i * 4 + 2] = fb;
    }
  }
}

function buildAlphaPbrTexturesFromRgba(rgbaBytes, w, h, opts = {}) {
  const fallbackRgb = opts.fallbackRgb || [34, 54, 32];
  const roughMin = Number.isFinite(opts.roughMin) ? opts.roughMin : 0.78;
  const roughMax = Number.isFinite(opts.roughMax) ? opts.roughMax : 0.92;
  const normalStrength = Number.isFinite(opts.normalStrength) ? opts.normalStrength : 2.1;
  const smoothPasses = opts.smoothPasses !== undefined ? opts.smoothPasses : 1;
  const wrap = opts.clampToEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  const anisotropy = Number.isFinite(opts.anisotropy) ? opts.anisotropy : 4;
  const seed = (opts.seed || 701) >>> 0;

  dilateTransparentRgb(rgbaBytes, w, h, fallbackRgb);

  const heightField = new Float32Array(w * h);
  const roughField = new Float32Array(w * h);
  for (let y = 0; y < h; y += 1) {
    const v = y / h;
    for (let x = 0; x < w; x += 1) {
      const u = x / w;
      const idx = y * w + x;
      const o = idx * 4;
      const a = rgbaBytes[o + 3] / 255;
      const lum = (rgbaBytes[o] * 0.299 + rgbaBytes[o + 1] * 0.587 + rgbaBytes[o + 2] * 0.114) / 255;
      const micro = tileValueNoise(u, v, 32, 32, seed);
      heightField[idx] = clamp(a * (0.35 + lum * 0.52 + micro * 0.13), 0, 1);
      roughField[idx] = clamp(lerp(roughMax, roughMin, lum * 0.75 + micro * 0.25), roughMin, roughMax);
    }
  }

  const smoothed = gaussianSmoothField3x3(heightField, w, h, smoothPasses);
  const normalBytes = buildSobelNormalBytes(smoothed, w, h, normalStrength);
  const roughBytes = scalarFieldToRgbaBytes(roughField, w, h);

  const makeTex = (bytes, isColor) => {
    const tex = bytesToTexture(bytes, w, h, isColor, 1, 1, anisotropy);
    tex.wrapS = wrap;
    tex.wrapT = wrap;
    tex.needsUpdate = true;
    return tex;
  };

  const map = makeTex(rgbaBytes, true);
  const normalMap = makeTex(normalBytes, false);
  const roughnessMap = makeTex(roughBytes, false);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose() {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

function createCurvedPatchGeometry(width, height, segsX = 3, segsY = 2, camber = 0.22, droop = 0.18) {
  const geo = new THREE.PlaneGeometry(width, height, segsX, segsY);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = width > 1e-5 ? (x / (width * 0.5)) : 0;
    const ny = height > 1e-5 ? (y / (height * 0.5)) : 0;
    const zCurve = -(nx * nx) * camber - Math.max(0, ny) * ny * droop;
    const yDroop = -(nx * nx) * droop * 0.35;
    pos.setY(i, y + yDroop);
    pos.setZ(i, zCurve);
  }
  geo.computeVertexNormals();
  return geo;
}

// =========================================================================
// 11. Botanical Foliage Factory (5 Photorealistic Species + 3 Bark PBRs)
// =========================================================================
export const BOTANICAL_SPECIES_NAMES = Object.freeze([
  'alpine-pine',
  'autumn-birch',
  'autumn-oak',
  'tuscan-cypress',
  'street-maple',
]);

const BOTANICAL_SPECIES_CONFIG = Object.freeze({
  'alpine-pine': Object.freeze({
    bark: 'pine-bark',
    height: 9.2,
    trunkRadiusBottom: 0.28,
    trunkRadiusTop: 0.045,
    trunkLean: 0.18,
    forkCount: 3,
    forkStart: 0.42,
    contactAoRadius: 2.35,
    fallbackRgb: [30, 52, 32],
    windStrength: 0.16,
    windBaseY: 1.4,
    windFreq: 1.35,
    seed: 1201,
  }),
  'autumn-birch': Object.freeze({
    bark: 'birch-bark',
    height: 8.6,
    trunkRadiusBottom: 0.19,
    trunkRadiusTop: 0.04,
    trunkLean: 0.34,
    forkCount: 3,
    forkStart: 0.48,
    contactAoRadius: 2.15,
    fallbackRgb: [168, 122, 42],
    windStrength: 0.24,
    windBaseY: 2.2,
    windFreq: 1.75,
    seed: 1307,
  }),
  'autumn-oak': Object.freeze({
    bark: 'oak-bark',
    height: 8.0,
    trunkRadiusBottom: 0.36,
    trunkRadiusTop: 0.09,
    trunkLean: 0.24,
    forkCount: 3,
    forkStart: 0.40,
    contactAoRadius: 2.95,
    fallbackRgb: [138, 62, 30],
    windStrength: 0.18,
    windBaseY: 2.1,
    windFreq: 1.45,
    seed: 1409,
  }),
  'tuscan-cypress': Object.freeze({
    bark: 'pine-bark',
    height: 9.6,
    trunkRadiusBottom: 0.17,
    trunkRadiusTop: 0.035,
    trunkLean: 0.08,
    forkCount: 2,
    forkStart: 0.38,
    contactAoRadius: 1.25,
    fallbackRgb: [36, 56, 33],
    windStrength: 0.14,
    windBaseY: 1.2,
    windFreq: 1.25,
    seed: 1511,
  }),
  'street-maple': Object.freeze({
    bark: 'oak-bark',
    height: 7.8,
    trunkRadiusBottom: 0.29,
    trunkRadiusTop: 0.075,
    trunkLean: 0.20,
    forkCount: 3,
    forkStart: 0.42,
    contactAoRadius: 2.65,
    fallbackRgb: [52, 74, 42],
    windStrength: 0.20,
    windBaseY: 2.0,
    windFreq: 1.55,
    seed: 1613,
  }),
});

function generateBarkPbrSet(barkType, size, anisotropy) {
  const w = HAS_DOM ? size : 32;
  const h = HAS_DOM ? size : 32;
  const seed = barkType === 'birch-bark' ? 3109 : barkType === 'oak-bark' ? 3217 : 3001;
  const albedoBytes = new Uint8Array(w * h * 4);
  const heightField = new Float32Array(w * h);
  const roughField = new Float32Array(w * h);

  for (let y = 0; y < h; y += 1) {
    const v = y / h;
    for (let x = 0; x < w; x += 1) {
      const u = x / w;
      const idx = y * w + x;
      const o = idx * 4;

      if (barkType === 'birch-bark') {
        const paper = tileFbm(u, v, 4, 8, 3, seed);
        const horizBand = tileFbm(u * 0.5, v * 2.5, 4, 24, 3, seed + 29);
        const lenticel = smoothstep(0.68, 0.86, tileFbm(u, v, 6, 44, 2, seed + 61));
        const darkCrack = smoothstep(0.77, 0.91, tileValueNoise(u, v, 4, 14, seed + 113)) * smoothstep(0.55, 0.8, horizBand);
        const knot = smoothstep(0.84, 0.95, tileValueNoise(u, v, 3, 5, seed + 197));
        const mask = clamp(lenticel * 0.72 + darkCrack * 0.9 + knot * 0.95, 0, 1);
        const basePaper = 212 + (paper - 0.5) * 26;
        const r = lerp(basePaper + 5, 44 + paper * 22, mask);
        const g = lerp(basePaper + 1, 39 + paper * 18, mask);
        const b = lerp(basePaper - 9, 34 + paper * 16, mask);
        albedoBytes[o] = clamp(Math.round(r), 0, 255);
        albedoBytes[o + 1] = clamp(Math.round(g), 0, 255);
        albedoBytes[o + 2] = clamp(Math.round(b), 0, 255);
        albedoBytes[o + 3] = 255;
        heightField[idx] = clamp(0.62 + (paper - 0.5) * 0.16 - lenticel * 0.28 - darkCrack * 0.36 - knot * 0.32, 0, 1);
        roughField[idx] = clamp(0.80 + mask * 0.12 + (paper - 0.5) * 0.06, 0.76, 0.94);
      } else if (barkType === 'oak-bark') {
        const warp = tileFbm(u, v, 5, 3, 3, seed + 13) * 0.12;
        const ridge = Math.sin((u * 14 + warp * 12) * TAU) * 0.5 + 0.5;
        const cross = tileFbm(u, v, 18, 8, 3, seed + 47);
        const fissure = 1 - smoothstep(0.18, 0.52, ridge * 0.72 + cross * 0.28);
        const moss = smoothstep(0.66, 0.86, tileFbm(u, v, 4, 4, 2, seed + 89)) * (1 - fissure * 0.5);
        const base = 68 + ridge * 32 + (cross - 0.5) * 22 - fissure * 38;
        const r = lerp(base + 6, 48, moss * 0.35);
        const g = lerp(base, 62, moss * 0.4);
        const b = lerp(base - 8, 36, moss * 0.35);
        albedoBytes[o] = clamp(Math.round(r), 0, 255);
        albedoBytes[o + 1] = clamp(Math.round(g), 0, 255);
        albedoBytes[o + 2] = clamp(Math.round(b), 0, 255);
        albedoBytes[o + 3] = 255;
        heightField[idx] = clamp(0.22 + ridge * 0.54 + (cross - 0.5) * 0.22 - fissure * 0.28, 0, 1);
        roughField[idx] = clamp(0.88 + fissure * 0.08 + (cross - 0.5) * 0.05, 0.84, 0.97);
      } else {
        const warp = tileFbm(u, v, 6, 4, 3, seed + 17) * 0.09;
        const plateU = tileFbm(u + warp, v * 0.65, 12, 6, 3, seed + 41);
        const scaly = Math.sin((u * 16 + warp * 8) * TAU) * 0.5 + 0.5;
        const crack = 1 - smoothstep(0.24, 0.55, scaly * 0.58 + plateU * 0.42);
        const base = 58 + plateU * 30 + scaly * 16 - crack * 34;
        albedoBytes[o] = clamp(Math.round(base + 11), 0, 255);
        albedoBytes[o + 1] = clamp(Math.round(base + 1), 0, 255);
        albedoBytes[o + 2] = clamp(Math.round(base - 8), 0, 255);
        albedoBytes[o + 3] = 255;
        heightField[idx] = clamp(0.24 + scaly * 0.42 + plateU * 0.30 - crack * 0.32, 0, 1);
        roughField[idx] = clamp(0.87 + crack * 0.08 + (plateU - 0.5) * 0.05, 0.84, 0.97);
      }
    }
  }

  const smoothed = gaussianSmoothField3x3(heightField, w, h, 1);
  const normalStrength = barkType === 'birch-bark' ? 1.75 : barkType === 'oak-bark' ? 2.65 : 2.45;
  const normalBytes = buildSobelNormalBytes(smoothed, w, h, normalStrength);
  const roughBytes = scalarFieldToRgbaBytes(roughField, w, h);

  const map = bytesToTexture(albedoBytes, w, h, true, 1, 3, anisotropy);
  const normalMap = bytesToTexture(normalBytes, w, h, false, 1, 3, anisotropy);
  const roughnessMap = bytesToTexture(roughBytes, w, h, false, 1, 3, anisotropy);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose() {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

function buildHeadlessFoliageRgba(species, w, h, seed) {
  const bytes = new Uint8Array(w * h * 4);
  const cfg = BOTANICAL_SPECIES_CONFIG[species] || BOTANICAL_SPECIES_CONFIG['alpine-pine'];
  const [br, bg, bb] = cfg.fallbackRgb;
  const rand = mulberry32(seed);
  for (let y = 0; y < h; y += 1) {
    const ny = (y / (h - 1)) * 2 - 1;
    for (let x = 0; x < w; x += 1) {
      const nx = (x / (w - 1)) * 2 - 1;
      const dist = Math.hypot(nx * 1.08, (ny + 0.05) * 1.04);
      const n = tileFbm(x / w, y / h, 6, 6, 3, seed);
      const serrate = Math.sin(Math.atan2(ny, nx) * 11) * 0.14;
      const alphaMask = dist + serrate + (n - 0.5) * 0.42 < 0.86 ? 255 : 0;
      const shade = 0.72 + n * 0.52 + (rand() - 0.5) * 0.08;
      const o = (y * w + x) * 4;
      bytes[o] = clamp(Math.round(br * shade), 0, 255);
      bytes[o + 1] = clamp(Math.round(bg * shade), 0, 255);
      bytes[o + 2] = clamp(Math.round(bb * shade), 0, 255);
      bytes[o + 3] = alphaMask;
    }
  }
  return bytes;
}

function paintBotanicalClusterPbr(species, size, anisotropy) {
  const cfg = BOTANICAL_SPECIES_CONFIG[species] || BOTANICAL_SPECIES_CONFIG['alpine-pine'];
  const w = HAS_DOM ? size : 32;
  const h = HAS_DOM ? size : 32;
  const seed = cfg.seed;

  if (!HAS_DOM) {
    const bytes = buildHeadlessFoliageRgba(species, w, h, seed);
    return buildAlphaPbrTexturesFromRgba(bytes, w, h, {
      fallbackRgb: cfg.fallbackRgb,
      roughMin: 0.78,
      roughMax: 0.92,
      normalStrength: 2.0,
      clampToEdge: true,
      anisotropy,
      seed,
    });
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  const rand = mulberry32(seed);
  const s = w / 512;

  const drawTwig = (x0, y0, x1, y1, w0, w1, col) => {
    ctx.strokeStyle = col;
    ctx.lineCap = 'round';
    ctx.lineWidth = (w0 + w1) * 0.5 * s;
    ctx.beginPath();
    const mx = (x0 + x1) * 0.5 + (rand() - 0.5) * 18 * s;
    const my = (y0 + y1) * 0.5 + (rand() - 0.5) * 14 * s;
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(mx, my, x1, y1);
    ctx.stroke();
  };

  if (species === 'alpine-pine') {
    const cx = 256 * s;
    const baseY = 488 * s;
    const mainBoughs = [
      [cx, baseY, 254 * s, 38 * s, 9.5, 2.0],
      [cx, 434 * s, 60 * s, 302 * s, 6.2, 1.8],
      [cx, 418 * s, 452 * s, 284 * s, 6.0, 1.8],
      [cx, 344 * s, 68 * s, 206 * s, 5.4, 1.6],
      [cx, 326 * s, 444 * s, 188 * s, 5.2, 1.6],
      [cx, 254 * s, 98 * s, 128 * s, 4.6, 1.5],
      [cx, 236 * s, 414 * s, 118 * s, 4.4, 1.5],
      [cx, 166 * s, 154 * s, 72 * s, 3.6, 1.3],
      [cx, 152 * s, 360 * s, 68 * s, 3.6, 1.3],
      [cx, 102 * s, 206 * s, 44 * s, 2.8, 1.1],
      [cx, 96 * s, 308 * s, 42 * s, 2.8, 1.1],
    ];
    for (let i = 0; i < mainBoughs.length; i += 1) {
      const [x0, y0, x1, y1, w0, w1] = mainBoughs[i];
      drawTwig(x0, y0, x1, y1, w0, w1, '#473424');
      const ang = Math.atan2(y1 - y0, x1 - x0);
      const len = Math.hypot(x1 - x0, y1 - y0);
      const clusterCount = Math.max(7, Math.round(len / (25 * s)));
      for (let c = 0; c < clusterCount; c += 1) {
        const ct = 0.12 + (c / Math.max(1, clusterCount - 1)) * 0.86;
        const bx = lerp(x0, x1, ct);
        const by = lerp(y0, y1, ct);
        for (let side = -1; side <= 1; side += 2) {
          if (i === 0 && c === 0 && side === 1) continue;
          const subAng = ang + side * (0.48 + rand() * 0.36);
          const subLen = (1 - ct * 0.28) * (30 + rand() * 24) * s;
          const sx1 = bx + Math.cos(subAng) * subLen;
          const sy1 = by + Math.sin(subAng) * subLen;
          drawTwig(bx, by, sx1, sy1, 2.3, 1.0, '#4f3a28');
          const needles = 16 + Math.floor(rand() * 7);
          for (let n = 0; n < needles; n += 1) {
            const nt = 0.10 + (n / needles) * 0.90;
            const nx = lerp(bx, sx1, nt);
            const ny = lerp(by, sy1, nt);
            const nSide = (n % 2 === 0 ? 1 : -1);
            const nAng = subAng + nSide * (0.36 + rand() * 0.66) + (rand() - 0.5) * 0.26;
            const nLen = (16 + rand() * 24) * (1 - nt * 0.24) * s;
            const tipX = nx + Math.cos(nAng) * nLen;
            const tipY = ny + Math.sin(nAng) * nLen;
            const sunTip = nt * 0.46 + (1 - ny / h) * 0.36 + rand() * 0.26;
            const oliveBoost = sunTip > 0.70 ? (sunTip - 0.70) * 36 : 0;
            const r = clamp(Math.round(lerp(20, 48, clamp(sunTip, 0, 1)) + oliveBoost), 0, 255);
            const g = clamp(Math.round(lerp(39, 76, clamp(sunTip, 0, 1)) + oliveBoost * 0.9), 0, 255);
            const b = clamp(Math.round(lerp(24, 42, clamp(sunTip, 0, 1)) + oliveBoost * 0.2), 0, 255);
            ctx.strokeStyle = `rgb(${r},${g},${b})`;
            ctx.lineWidth = (1.7 + rand() * 1.1) * s;
            ctx.beginPath();
            ctx.moveTo(nx, ny);
            ctx.lineTo(tipX, tipY);
            ctx.stroke();
          }
        }
      }
    }
  } else if (species === 'autumn-birch') {
    const cx = 256 * s;
    const baseY = 478 * s;
    const twigs = [
      [cx, baseY, 252 * s, 56 * s],
      [cx, 410 * s, 96 * s, 198 * s],
      [cx, 404 * s, 418 * s, 186 * s],
      [cx, 314 * s, 74 * s, 294 * s],
      [cx, 312 * s, 438 * s, 286 * s],
      [cx, 232 * s, 146 * s, 96 * s],
      [cx, 230 * s, 368 * s, 102 * s],
    ];
    for (let i = 0; i < twigs.length; i += 1) {
      drawTwig(twigs[i][0], twigs[i][1], twigs[i][2], twigs[i][3], 6.5, 1.8, '#3b2e26');
    }
    const palette = [
      [182, 134, 42],
      [204, 152, 52],
      [162, 110, 32],
      [216, 168, 64],
      [134, 118, 42],
      [176, 102, 34],
    ];
    for (let i = 0; i < 210; i += 1) {
      const tw = twigs[i % twigs.length];
      const t = 0.14 + rand() * 0.88;
      const lx = lerp(tw[0], tw[2], t) + (rand() - 0.5) * 96 * s;
      const ly = lerp(tw[1], tw[3], t) + (rand() - 0.5) * 86 * s;
      if (Math.hypot((lx - cx) / (228 * s), (ly - 252 * s) / (224 * s)) > 1.02) continue;
      const col = palette[Math.floor(rand() * palette.length)];
      const shade = 0.82 + rand() * 0.30;
      const r = clamp(Math.round(col[0] * shade), 0, 255);
      const g = clamp(Math.round(col[1] * shade), 0, 255);
      const b = clamp(Math.round(col[2] * shade), 0, 255);
      const ang = rand() * TAU;
      const lr = (16 + rand() * 14) * s;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.moveTo(0, -lr);
      ctx.bezierCurveTo(lr * 0.72, -lr * 0.42, lr * 0.68, lr * 0.48, 0, lr * 0.88);
      ctx.bezierCurveTo(-lr * 0.68, lr * 0.48, -lr * 0.72, -lr * 0.42, 0, -lr);
      ctx.fill();
      ctx.strokeStyle = `rgba(${Math.round(r * 0.65)},${Math.round(g * 0.6)},${Math.round(b * 0.55)},0.75)`;
      ctx.lineWidth = 1.1 * s;
      ctx.beginPath();
      ctx.moveTo(0, lr * 0.8);
      ctx.lineTo(0, -lr * 0.75);
      ctx.stroke();
      ctx.restore();
    }
  } else if (species === 'autumn-oak') {
    const cx = 256 * s;
    const baseY = 478 * s;
    const twigs = [
      [cx, baseY, 256 * s, 68 * s],
      [cx, 400 * s, 92 * s, 194 * s],
      [cx, 396 * s, 422 * s, 200 * s],
      [cx, 304 * s, 74 * s, 306 * s],
      [cx, 304 * s, 438 * s, 300 * s],
      [cx, 218 * s, 140 * s, 98 * s],
      [cx, 216 * s, 372 * s, 98 * s],
    ];
    for (let i = 0; i < twigs.length; i += 1) {
      drawTwig(twigs[i][0], twigs[i][1], twigs[i][2], twigs[i][3], 8.5, 2.2, '#3c2b22');
    }
    const palette = [
      [142, 62, 28],
      [168, 82, 34],
      [118, 38, 28],
      [184, 108, 40],
      [128, 52, 26],
      [152, 74, 30],
    ];
    for (let i = 0; i < 165; i += 1) {
      const tw = twigs[i % twigs.length];
      const t = 0.14 + rand() * 0.88;
      const lx = lerp(tw[0], tw[2], t) + (rand() - 0.5) * 104 * s;
      const ly = lerp(tw[1], tw[3], t) + (rand() - 0.5) * 92 * s;
      if (Math.hypot((lx - cx) / (230 * s), (ly - 256 * s) / (222 * s)) > 1.02) continue;
      const col = palette[Math.floor(rand() * palette.length)];
      const shade = 0.78 + rand() * 0.34;
      const r = clamp(Math.round(col[0] * shade), 0, 255);
      const g = clamp(Math.round(col[1] * shade), 0, 255);
      const b = clamp(Math.round(col[2] * shade), 0, 255);
      const ang = rand() * TAU;
      const lr = (20 + rand() * 16) * s;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.moveTo(0, lr * 0.85);
      const lobes = 5;
      for (let k = 0; k < lobes; k += 1) {
        const a0 = -Math.PI * 0.82 + (k / (lobes - 1)) * Math.PI * 1.64;
        const tipR = lr * (k === 2 ? 1.06 : k === 1 || k === 3 ? 0.92 : 0.72);
        const midR = lr * 0.42;
        ctx.lineTo(Math.sin(a0 - 0.24) * midR, -Math.cos(a0 - 0.24) * midR);
        ctx.lineTo(Math.sin(a0) * tipR, -Math.cos(a0) * tipR);
        ctx.lineTo(Math.sin(a0 + 0.24) * midR, -Math.cos(a0 + 0.24) * midR);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = `rgba(${Math.round(r * 0.6)},${Math.round(g * 0.55)},${Math.round(b * 0.5)},0.7)`;
      ctx.lineWidth = 1.2 * s;
      ctx.beginPath();
      ctx.moveTo(0, lr * 0.72);
      ctx.lineTo(0, -lr * 0.78);
      ctx.stroke();
      ctx.restore();
    }
  } else if (species === 'tuscan-cypress') {
    const cx = 256 * s;
    const baseY = 486 * s;
    drawTwig(cx, baseY, cx, 42 * s, 9.5, 2.5, '#413328');
    for (let i = 0; i < 240; i += 1) {
      const t = rand();
      const widthEnv = Math.sin(Math.pow(t, 0.75) * Math.PI) * 145 * s + 18 * s;
      const py = lerp(472 * s, 44 * s, t);
      const px = cx + (rand() - 0.5) * widthEnv * 1.85;
      const ang = -Math.PI * 0.5 + ((px - cx) / Math.max(1, widthEnv)) * 0.58 + (rand() - 0.5) * 0.35;
      const pl = (22 + rand() * 24) * s;
      const pw = (8 + rand() * 7) * s;
      const sun = clamp((1 - t * 0.35) * 0.5 + (px < cx ? 0.35 : 0.1) + rand() * 0.35, 0, 1);
      const r = Math.round(lerp(28, 54, sun));
      const g = Math.round(lerp(46, 78, sun));
      const b = Math.round(lerp(26, 46, sun));
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.ellipse(pl * 0.35, 0, pl * 0.55, pw * 0.45, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = `rgb(${clamp(r + 12, 0, 255)},${clamp(g + 16, 0, 255)},${clamp(b + 8, 0, 255)})`;
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(pl * 0.9, 0);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    const cx = 256 * s;
    const baseY = 478 * s;
    const twigs = [
      [cx, baseY, 256 * s, 60 * s],
      [cx, 396 * s, 88 * s, 194 * s],
      [cx, 396 * s, 424 * s, 194 * s],
      [cx, 308 * s, 72 * s, 304 * s],
      [cx, 308 * s, 440 * s, 304 * s],
      [cx, 224 * s, 138 * s, 96 * s],
      [cx, 224 * s, 374 * s, 96 * s],
    ];
    for (let i = 0; i < twigs.length; i += 1) {
      drawTwig(twigs[i][0], twigs[i][1], twigs[i][2], twigs[i][3], 7.5, 2.0, '#44372c');
    }
    const palette = [
      [42, 68, 37],
      [54, 79, 43],
      [68, 92, 50],
      [48, 72, 39],
      [78, 98, 55],
    ];
    for (let i = 0; i < 185; i += 1) {
      const tw = twigs[i % twigs.length];
      const t = 0.14 + rand() * 0.88;
      const lx = lerp(tw[0], tw[2], t) + (rand() - 0.5) * 102 * s;
      const ly = lerp(tw[1], tw[3], t) + (rand() - 0.5) * 90 * s;
      if (Math.hypot((lx - cx) / (230 * s), (ly - 252 * s) / (222 * s)) > 1.02) continue;
      const col = palette[Math.floor(rand() * palette.length)];
      const shade = 0.80 + rand() * 0.34;
      const r = clamp(Math.round(col[0] * shade), 0, 255);
      const g = clamp(Math.round(col[1] * shade), 0, 255);
      const b = clamp(Math.round(col[2] * shade), 0, 255);
      const ang = rand() * TAU;
      const lr = (18 + rand() * 15) * s;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.moveTo(0, lr * 0.72);
      for (let k = 0; k < 5; k += 1) {
        const a0 = -Math.PI * 0.76 + (k / 4) * Math.PI * 1.52;
        const tipR = lr * (k === 2 ? 1.05 : k === 1 || k === 3 ? 0.90 : 0.68);
        const valleyR = lr * 0.44;
        ctx.lineTo(Math.sin(a0 - 0.25) * valleyR, -Math.cos(a0 - 0.25) * valleyR);
        ctx.lineTo(Math.sin(a0) * tipR, -Math.cos(a0) * tipR);
        ctx.lineTo(Math.sin(a0 + 0.25) * valleyR, -Math.cos(a0 + 0.25) * valleyR);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = `rgba(${Math.round(r * 0.68)},${Math.round(g * 0.72)},${Math.round(b * 0.62)},0.7)`;
      ctx.lineWidth = 1.1 * s;
      ctx.beginPath();
      ctx.moveTo(0, lr * 0.65);
      ctx.lineTo(0, -lr * 0.74);
      ctx.stroke();
      ctx.restore();
    }
  }

  const imgData = ctx.getImageData(0, 0, w, h);
  const rgbaBytes = new Uint8Array(imgData.data);
  return buildAlphaPbrTexturesFromRgba(rgbaBytes, w, h, {
    fallbackRgb: cfg.fallbackRgb,
    roughMin: 0.78,
    roughMax: 0.92,
    normalStrength: 2.2,
    clampToEdge: true,
    anisotropy,
    seed,
  });
}

function buildGnarledTrunkGeometry(cfg, rand) {
  const H = cfg.height;
  const rBot = cfg.trunkRadiusBottom;
  const rTop = cfg.trunkRadiusTop;
  const parts = [];

  const mainSegsY = 9;
  const mainSegsR = 8;
  const trunk = new THREE.CylinderGeometry(rTop, rBot, H * 0.86, mainSegsR, mainSegsY, false);
  trunk.translate(0, H * 0.43, 0);
  const pos = trunk.attributes.position;
  const bendAngle = rand() * TAU;
  const bendCos = Math.cos(bendAngle);
  const bendSin = Math.sin(bendAngle);
  const rootLobes = 4 + (Math.floor(rand() * 2) | 0);

  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const t = clamp(y / Math.max(0.1, H * 0.86), 0, 1);
    const ang = Math.atan2(z, x);
    const rad = Math.hypot(x, z);

    const flare = Math.pow(Math.max(0, 1 - t / 0.22), 2.1);
    const buttress = 1 + flare * (0.58 + 0.32 * Math.sin(ang * rootLobes + cfg.seed));
    const gnarl = 1 + Math.sin(t * 14.0 + ang * 2.0 + cfg.seed) * 0.065 * (1 - t * 0.4);
    const newRad = rad * buttress * gnarl;
    if (rad > 1e-5) {
      x = (x / rad) * newRad;
      z = (z / rad) * newRad;
    }

    const sCurve = Math.sin(t * Math.PI * 1.15) * cfg.trunkLean * t;
    x += bendCos * sCurve;
    z += bendSin * sCurve;
    pos.setXYZ(i, x, y, z);
  }
  trunk.computeVertexNormals();
  parts.push(trunk);

  const forkCount = cfg.forkCount || 3;
  const isConifer = cfg.bark === 'pine-bark';
  for (let f = 0; f < forkCount; f += 1) {
    const startT = clamp(cfg.forkStart + (f / Math.max(1, forkCount)) * 0.28 + (rand() - 0.5) * 0.05, 0.34, 0.78);
    const attachY = H * 0.86 * startT;
    const attachR = lerp(rBot, rTop, startT);
    const bLen = isConifer ? H * (0.11 + rand() * 0.06) : H * (0.20 + rand() * 0.14);
    const bRadBot = attachR * 0.62;
    const bRadTop = Math.max(0.022, bRadBot * 0.34);
    const branch = new THREE.CylinderGeometry(bRadTop, bRadBot, bLen, 6, 3, false);
    branch.translate(0, bLen * 0.5, 0);

    const yaw = (f / forkCount) * TAU + (rand() - 0.5) * 0.65;
    const pitch = cfg.bark === 'birch-bark' ? 0.52 + rand() * 0.22 : 0.68 + rand() * 0.30;
    const m = new THREE.Matrix4();
    const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const qPitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), pitch);
    qYaw.multiply(qPitch);
    const sCurve = Math.sin(startT * Math.PI * 1.15) * cfg.trunkLean * startT;
    m.compose(
      new THREE.Vector3(bendCos * sCurve, attachY, bendSin * sCurve),
      qYaw,
      new THREE.Vector3(1, 1, 1)
    );
    branch.applyMatrix4(m);
    parts.push(branch);
  }

  return mergeIndexedGeometries(parts, true);
}

function buildCanopyBranchCardsGeometry(species, cfg, rand) {
  const H = cfg.height;
  const cards = [];
  const upAxis = new THREE.Vector3(0, 1, 0);
  const xAxis = new THREE.Vector3(1, 0, 0);
  const zAxis = new THREE.Vector3(0, 0, 1);

  const addCard = (w, h, px, py, pz, yaw, pitch, roll, camber = 0.24, droop = 0.20) => {
    const patch = createCurvedPatchGeometry(w, h, 3, 2, camber, droop);
    const q = new THREE.Quaternion()
      .setFromAxisAngle(upAxis, yaw)
      .multiply(new THREE.Quaternion().setFromAxisAngle(xAxis, pitch))
      .multiply(new THREE.Quaternion().setFromAxisAngle(zAxis, roll));
    const mat = new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), q, new THREE.Vector3(1, 1, 1));
    patch.applyMatrix4(mat);
    cards.push(patch);
  };

  if (species === 'alpine-pine') {
    const boughCount = 13;
    const goldenAngle = 2.39996323;
    const startAngle = rand() * TAU;
    for (let i = 0; i < boughCount; i += 1) {
      const t = i / (boughCount - 1);
      const y = lerp(H * 0.21, H * 0.81, Math.pow(t, 0.94)) + (rand() - 0.5) * H * 0.045;
      const asym = 0.78 + rand() * 0.46;
      const env = Math.pow(1 - t * 0.74, 0.92);
      const rad = (0.34 + env * 1.24) * asym;
      const cardW = (1.55 + env * 1.95) * (0.86 + rand() * 0.30);
      const cardH = (1.70 + env * 1.15) * (0.86 + rand() * 0.28);
      const a = startAngle + i * goldenAngle + (rand() - 0.5) * 0.42;
      const pitch = lerp(-0.68, -0.26, t) + (rand() - 0.5) * 0.26;
      const roll = (rand() - 0.5) * 0.34;
      addCard(
        cardW,
        cardH,
        Math.cos(a) * rad,
        y,
        Math.sin(a) * rad,
        -a + Math.PI * 0.5,
        pitch,
        roll,
        0.22 + rand() * 0.14,
        0.16 + rand() * 0.14
      );
    }
    addCard(1.38, 2.25, 0.08, H * 0.86, -0.05, 0.42, -0.10, 0.09, 0.14, 0.08);
    addCard(1.24, 2.15, -0.06, H * 0.89, 0.07, 2.08, 0.08, -0.11, 0.14, 0.08);
  } else if (species === 'tuscan-cypress') {
    const layers = 5;
    for (let l = 0; l < layers; l += 1) {
      const t = l / (layers - 1);
      const y = lerp(H * 0.22, H * 0.82, t);
      const env = Math.sin(Math.pow(0.18 + t * 0.78, 0.72) * Math.PI);
      const cnt = l < 4 ? 2 : 2;
      for (let i = 0; i < cnt; i += 1) {
        const a = l * 0.95 + (i / cnt) * TAU + (rand() - 0.5) * 0.25;
        const r = (0.28 + env * 0.42);
        addCard(
          1.35 + env * 0.75,
          2.45 + (1 - t * 0.35) * 0.75,
          Math.cos(a) * r,
          y,
          Math.sin(a) * r,
          -a + Math.PI * 0.5,
          -0.24 - (1 - t) * 0.14,
          (rand() - 0.5) * 0.12,
          0.24,
          0.10
        );
      }
    }
    addCard(1.05, 2.35, 0, H * 0.91, 0, 0.2, 0.04, 0.03, 0.18, 0.06);
    addCard(1.05, 2.35, 0, H * 0.91, 0, 1.77, -0.04, -0.03, 0.18, 0.06);
  } else {
    const isOak = species === 'autumn-oak';
    const isBirch = species === 'autumn-birch';
    const spread = isOak ? 2.15 : isBirch ? 1.48 : 1.82;
    const baseY = isOak ? H * 0.46 : isBirch ? H * 0.48 : H * 0.45;
    const crownH = isOak ? H * 0.44 : isBirch ? H * 0.46 : H * 0.44;
    const lowerCount = isOak ? 5 : 4;
    const upperCount = isOak ? 5 : 4;

    for (let i = 0; i < lowerCount; i += 1) {
      const a = (i / lowerCount) * TAU + (rand() - 0.5) * 0.32;
      const r = spread * (0.72 + rand() * 0.24);
      addCard(
        spread * (1.35 + rand() * 0.24),
        crownH * (0.68 + rand() * 0.16),
        Math.cos(a) * r,
        baseY + (rand() - 0.5) * 0.45,
        Math.sin(a) * r,
        -a + Math.PI * 0.5,
        -0.58 - rand() * 0.28,
        (rand() - 0.5) * 0.26,
        0.28,
        0.22
      );
    }
    for (let i = 0; i < upperCount; i += 1) {
      const a = 0.55 + (i / upperCount) * TAU + (rand() - 0.5) * 0.34;
      const r = spread * (0.44 + rand() * 0.22);
      addCard(
        spread * (1.22 + rand() * 0.24),
        crownH * (0.64 + rand() * 0.16),
        Math.cos(a) * r,
        baseY + crownH * 0.46 + (rand() - 0.5) * 0.35,
        Math.sin(a) * r,
        -a + Math.PI * 0.5,
        -0.36 - rand() * 0.24,
        (rand() - 0.5) * 0.24,
        0.26,
        0.18
      );
    }
    const coreCount = isOak ? 4 : isBirch ? 4 : 5;
    for (let c = 0; c < coreCount; c += 1) {
      const a = (c / coreCount) * Math.PI + rand() * 0.35;
      const yOff = c < 2 ? crownH * 0.38 : crownH * 0.72;
      addCard(
        spread * (1.18 + rand() * 0.22),
        crownH * (0.62 + rand() * 0.18),
        (rand() - 0.5) * 0.45,
        baseY + yOff,
        (rand() - 0.5) * 0.45,
        a,
        (c % 2 === 0 ? -0.22 : -0.92) + (rand() - 0.5) * 0.16,
        (rand() - 0.5) * 0.22,
        0.24,
        0.16
      );
    }
  }

  return mergeIndexedGeometries(cards, true);
}

export function createBotanicalFoliageFactory(opts = {}) {
  const size = Math.max(64, Math.round(Number(opts.size) || 512));
  const anisotropy = Number.isFinite(opts.anisotropy) ? opts.anisotropy : 4;
  const sharedWindUniforms = opts.sharedWindUniforms || {
    uTime: { value: 0.0 },
    uWindStrength: { value: Number.isFinite(opts.windStrength) ? opts.windStrength : 0.22 },
  };

  const barkCache = new Map();
  const foliageCache = new Map();
  const createdSpecs = new Set();
  let disposed = false;

  function getBarkPBR(barkType = 'pine-bark') {
    const key = barkType === 'birch-bark' || barkType === 'oak-bark' ? barkType : 'pine-bark';
    if (!barkCache.has(key)) {
      barkCache.set(key, generateBarkPbrSet(key, size, anisotropy));
    }
    return barkCache.get(key);
  }

  function getFoliagePBR(species = 'alpine-pine') {
    const key = BOTANICAL_SPECIES_CONFIG[species] ? species : 'alpine-pine';
    if (!foliageCache.has(key)) {
      foliageCache.set(key, paintBotanicalClusterPbr(key, size, anisotropy));
    }
    return foliageCache.get(key);
  }

  function buildTreeSpec(species = 'alpine-pine', specOpts = {}) {
    const key = BOTANICAL_SPECIES_CONFIG[species] ? species : 'alpine-pine';
    const baseCfg = BOTANICAL_SPECIES_CONFIG[key];
    const scale = Number.isFinite(specOpts.scale) && specOpts.scale > 0.1 ? specOpts.scale : 1.0;
    const cfg = scale === 1.0
      ? baseCfg
      : {
          ...baseCfg,
          height: baseCfg.height * scale,
          trunkRadiusBottom: baseCfg.trunkRadiusBottom * scale,
          trunkRadiusTop: baseCfg.trunkRadiusTop * scale,
          trunkLean: baseCfg.trunkLean * scale,
          contactAoRadius: baseCfg.contactAoRadius * scale,
          windBaseY: baseCfg.windBaseY * scale,
        };
    const rand = mulberry32(((specOpts.seed !== undefined ? specOpts.seed : cfg.seed) >>> 0) + 17);

    const barkPbr = getBarkPBR(cfg.bark);
    const foliagePbr = getFoliagePBR(key);

    const trunkGeo = buildGnarledTrunkGeometry(cfg, rand);
    const canopyGeo = buildCanopyBranchCardsGeometry(key, cfg, rand);

    const trunkMat = new THREE.MeshStandardMaterial({
      map: barkPbr.map,
      normalMap: barkPbr.normalMap,
      roughnessMap: barkPbr.roughnessMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughness: 1.0,
      metalness: 0.0,
    });
    trunkMat.userData._botanicalTrunk = key;

    const canopyMat = new THREE.MeshStandardMaterial({
      map: foliagePbr.map,
      normalMap: foliagePbr.normalMap,
      roughnessMap: foliagePbr.roughnessMap,
      normalScale: new THREE.Vector2(0.78, 0.78),
      roughness: 1.0,
      metalness: 0.0,
      alphaTest: 0.44,
      transparent: false,
      side: THREE.DoubleSide,
    });
    canopyMat.userData._botanicalFoliage = key;

    const windHook = applyWindShader(canopyMat, {
      sharedUniforms: sharedWindUniforms,
      windStrength: specOpts.windStrength !== undefined ? specOpts.windStrength : cfg.windStrength,
      baseY: cfg.windBaseY,
      frequency: cfg.windFreq,
    });

    let specDisposed = false;
    const spec = {
      species: key,
      barkType: cfg.bark,
      height: cfg.height,
      trunkGeo,
      trunkMat,
      canopyGeo,
      canopyMat,
      windUniforms: windHook.uniforms,
      contactAoRadius: cfg.contactAoRadius,
      dispose() {
        if (specDisposed) return;
        specDisposed = true;
        trunkGeo.dispose();
        trunkMat.dispose();
        canopyGeo.dispose();
        canopyMat.dispose();
        createdSpecs.delete(spec);
      },
    };
    createdSpecs.add(spec);
    return spec;
  }

  function updateWind(dt) {
    if (disposed) return;
    const cdt = clamp(Number(dt) || 0, 0, 0.1);
    sharedWindUniforms.uTime.value += cdt;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const s of Array.from(createdSpecs)) {
      s.dispose();
    }
    for (const b of barkCache.values()) b.dispose();
    for (const f of foliageCache.values()) f.dispose();
    barkCache.clear();
    foliageCache.clear();
  }

  return {
    speciesNames: BOTANICAL_SPECIES_NAMES,
    windUniforms: sharedWindUniforms,
    getBarkPBR,
    getFoliagePBR,
    buildTreeSpec,
    updateWind,
    dispose,
  };
}

// =========================================================================
// 12. Roadside Undergrowth Assets (Grass/Ferns + Ground Scatter + Craggy Rocks)
// =========================================================================
const UNDERGROWTH_BIOMES = Object.freeze({
  alpine: Object.freeze({
    grassFallback: [52, 68, 38],
    grassPalette: [
      [48, 66, 36],
      [62, 78, 42],
      [74, 84, 46],
      [42, 58, 32],
    ],
    fernColor: [54, 74, 38],
    scatterMode: 'needles',
    scatterFallback: [66, 54, 40],
    rockBase: [96, 100, 106],
    rockMoss: [62, 74, 52],
    seed: 4101,
  }),
  'autumn-uk': Object.freeze({
    grassFallback: [68, 72, 36],
    grassPalette: [
      [62, 74, 36],
      [82, 82, 38],
      [108, 78, 34],
      [72, 62, 32],
    ],
    fernColor: [118, 74, 32],
    scatterMode: 'leaves',
    scatterFallback: [132, 74, 32],
    rockBase: [114, 108, 96],
    rockMoss: [58, 72, 42],
    seed: 4207,
  }),
  california: Object.freeze({
    grassFallback: [122, 106, 68],
    grassPalette: [
      [118, 104, 66],
      [138, 120, 76],
      [104, 92, 58],
      [94, 96, 64],
    ],
    fernColor: [110, 98, 60],
    scatterMode: 'pebbles',
    scatterFallback: [112, 98, 80],
    rockBase: [148, 122, 92],
    rockMoss: [98, 96, 68],
    seed: 4313,
  }),
  'tuscan-gp': Object.freeze({
    grassFallback: [82, 88, 52],
    grassPalette: [
      [78, 86, 48],
      [98, 100, 58],
      [118, 110, 68],
      [68, 78, 44],
    ],
    fernColor: [84, 92, 52],
    scatterMode: 'pebbles',
    scatterFallback: [136, 126, 108],
    rockBase: [142, 134, 118],
    rockMoss: [78, 86, 54],
    seed: 4421,
  }),
  'ladakh-pass': Object.freeze({
    grassFallback: [98, 94, 62],
    grassPalette: [
      [92, 92, 58],
      [114, 106, 68],
      [76, 84, 54],
      [128, 114, 74],
    ],
    fernColor: [74, 86, 56],
    scatterMode: 'pebbles',
    scatterFallback: [106, 102, 96],
    rockBase: [94, 96, 104],
    rockMoss: [78, 86, 72],
    seed: 4523,
  }),
  'abyss-sanctum': Object.freeze({
    grassFallback: [34, 84, 88],
    grassPalette: [
      [28, 76, 84],
      [42, 104, 108],
      [24, 62, 74],
      [52, 122, 122],
    ],
    fernColor: [36, 94, 98],
    scatterMode: 'pebbles',
    scatterFallback: [44, 66, 78],
    rockBase: [38, 54, 68],
    rockMoss: [36, 96, 102],
    seed: 4637,
  }),
});

function buildGrassTuftPbr(cfg, size, anisotropy) {
  const w = HAS_DOM ? size : 32;
  const h = HAS_DOM ? size : 32;
  const rand = mulberry32(cfg.seed);

  if (!HAS_DOM) {
    const bytes = new Uint8Array(w * h * 4);
    const [br, bg, bb] = cfg.grassFallback;
    for (let y = 0; y < h; y += 1) {
      const v = y / (h - 1);
      for (let x = 0; x < w; x += 1) {
        const u = x / (w - 1);
        const blade = Math.sin(u * Math.PI * 12) * 0.5 + 0.5;
        const heightCut = 0.2 + blade * 0.72;
        const a = v > (1 - heightCut) && Math.abs(u - 0.5) < 0.46 ? 255 : 0;
        const o = (y * w + x) * 4;
        const shade = 0.72 + (1 - v) * 0.42;
        bytes[o] = clamp(Math.round(br * shade), 0, 255);
        bytes[o + 1] = clamp(Math.round(bg * shade), 0, 255);
        bytes[o + 2] = clamp(Math.round(bb * shade), 0, 255);
        bytes[o + 3] = a;
      }
    }
    return buildAlphaPbrTexturesFromRgba(bytes, w, h, {
      fallbackRgb: cfg.grassFallback,
      roughMin: 0.82,
      roughMax: 0.94,
      normalStrength: 1.9,
      clampToEdge: true,
      anisotropy,
      seed: cfg.seed,
    });
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  const s = w / 512;

  for (let f = 0; f < 5; f += 1) {
    const fx = (110 + f * 72 + (rand() - 0.5) * 34) * s;
    const baseY = 504 * s;
    const lean = ((f - 2) * 0.26 + (rand() - 0.5) * 0.16);
    const frondH = (230 + rand() * 130) * s;
    const [fr, fg, fb] = cfg.fernColor;
    ctx.strokeStyle = `rgb(${Math.round(fr * 0.72)},${Math.round(fg * 0.72)},${Math.round(fb * 0.68)})`;
    ctx.lineWidth = 3.2 * s;
    ctx.beginPath();
    ctx.moveTo(fx, baseY);
    const tipX = fx + Math.sin(lean) * frondH;
    const tipY = baseY - Math.cos(lean) * frondH;
    ctx.quadraticCurveTo(fx + lean * 40 * s, baseY - frondH * 0.52, tipX, tipY);
    ctx.stroke();

    const pinnae = 11;
    for (let p = 1; p < pinnae; p += 1) {
      const t = p / pinnae;
      const px = lerp(fx, tipX, t) + lean * 22 * s * t * (1 - t);
      const py = lerp(baseY, tipY, t);
      const pLen = (1 - t * 0.72) * 38 * s;
      const shade = 0.8 + t * 0.34;
      ctx.fillStyle = `rgb(${clamp(Math.round(fr * shade), 0, 255)},${clamp(Math.round(fg * shade), 0, 255)},${clamp(Math.round(fb * shade), 0, 255)})`;
      for (let side = -1; side <= 1; side += 2) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(lean + side * 1.05);
        ctx.beginPath();
        ctx.ellipse(pLen * 0.45, 0, pLen * 0.52, 5.2 * s * (1 - t * 0.4), 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  for (let i = 0; i < 115; i += 1) {
    const bx = (46 + rand() * 420) * s;
    const baseY = 508 * s;
    const bladeH = (165 + rand() * 285) * s;
    const curve = ((bx / w - 0.5) * 1.15 + (rand() - 0.5) * 0.9) * 130 * s;
    const bw = (4.5 + rand() * 5.5) * s;
    const pal = cfg.grassPalette[Math.floor(rand() * cfg.grassPalette.length)];
    const grad = ctx.createLinearGradient(bx, baseY, bx + curve, baseY - bladeH);
    grad.addColorStop(0, `rgb(${Math.round(pal[0] * 0.55)},${Math.round(pal[1] * 0.55)},${Math.round(pal[2] * 0.52)})`);
    grad.addColorStop(0.55, `rgb(${pal[0]},${pal[1]},${pal[2]})`);
    grad.addColorStop(
      1,
      `rgb(${clamp(Math.round(pal[0] * 1.24), 0, 255)},${clamp(Math.round(pal[1] * 1.22), 0, 255)},${clamp(Math.round(pal[2] * 1.15), 0, 255)})`
    );
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(bx - bw, baseY);
    ctx.quadraticCurveTo(bx + curve * 0.35 - bw * 0.35, baseY - bladeH * 0.55, bx + curve, baseY - bladeH);
    ctx.quadraticCurveTo(bx + curve * 0.35 + bw * 0.35, baseY - bladeH * 0.55, bx + bw, baseY);
    ctx.closePath();
    ctx.fill();
  }

  const rgbaBytes = new Uint8Array(ctx.getImageData(0, 0, w, h).data);
  return buildAlphaPbrTexturesFromRgba(rgbaBytes, w, h, {
    fallbackRgb: cfg.grassFallback,
    roughMin: 0.82,
    roughMax: 0.94,
    normalStrength: 2.0,
    clampToEdge: true,
    anisotropy,
    seed: cfg.seed + 19,
  });
}

function buildGroundScatterPbr(cfg, size, anisotropy) {
  const w = HAS_DOM ? size : 32;
  const h = HAS_DOM ? size : 32;
  const rand = mulberry32(cfg.seed + 101);

  if (!HAS_DOM) {
    const bytes = new Uint8Array(w * h * 4);
    const [br, bg, bb] = cfg.scatterFallback;
    for (let y = 0; y < h; y += 1) {
      const ny = (y / (h - 1)) * 2 - 1;
      for (let x = 0; x < w; x += 1) {
        const nx = (x / (w - 1)) * 2 - 1;
        const r = Math.hypot(nx, ny);
        const n = tileValueNoise(x / w, y / h, 10, 10, cfg.seed + 7);
        const a = r < 0.88 && n > 0.48 ? Math.round((1 - r) * 235) : 0;
        const o = (y * w + x) * 4;
        bytes[o] = br;
        bytes[o + 1] = bg;
        bytes[o + 2] = bb;
        bytes[o + 3] = clamp(a, 0, 255);
      }
    }
    return buildAlphaPbrTexturesFromRgba(bytes, w, h, {
      fallbackRgb: cfg.scatterFallback,
      roughMin: 0.84,
      roughMax: 0.96,
      normalStrength: 1.8,
      clampToEdge: true,
      anisotropy,
      seed: cfg.seed + 107,
    });
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  const s = w / 512;

  if (cfg.scatterMode === 'leaves') {
    const leafCols = [
      [176, 118, 36],
      [148, 64, 28],
      [194, 142, 46],
      [114, 48, 24],
      [126, 84, 34],
    ];
    for (let i = 0; i < 160; i += 1) {
      const ang = rand() * TAU;
      const rad = Math.sqrt(rand()) * 212 * s;
      const lx = 256 * s + Math.cos(ang) * rad;
      const ly = 256 * s + Math.sin(ang) * rad;
      const col = leafCols[Math.floor(rand() * leafCols.length)];
      const shade = 0.78 + rand() * 0.32;
      const lr = (10 + rand() * 13) * s;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rand() * TAU);
      ctx.fillStyle = `rgba(${clamp(Math.round(col[0] * shade), 0, 255)},${clamp(Math.round(col[1] * shade), 0, 255)},${clamp(Math.round(col[2] * shade), 0, 255)},0.92)`;
      ctx.beginPath();
      ctx.ellipse(0, 0, lr * 0.56, lr, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  } else if (cfg.scatterMode === 'needles') {
    for (let i = 0; i < 290; i += 1) {
      const ang = rand() * TAU;
      const rad = Math.sqrt(rand()) * 218 * s;
      const px = 256 * s + Math.cos(ang) * rad;
      const py = 256 * s + Math.sin(ang) * rad;
      const nAng = rand() * TAU;
      const len = (12 + rand() * 18) * s;
      const warm = rand();
      const r = Math.round(lerp(64, 118, warm));
      const g = Math.round(lerp(56, 86, warm));
      const b = Math.round(lerp(36, 54, warm));
      ctx.strokeStyle = `rgba(${r},${g},${b},0.88)`;
      ctx.lineWidth = (2.1 + rand() * 1.4) * s;
      ctx.beginPath();
      ctx.moveTo(px - Math.cos(nAng) * len * 0.5, py - Math.sin(nAng) * len * 0.5);
      ctx.lineTo(px + Math.cos(nAng) * len * 0.5, py + Math.sin(nAng) * len * 0.5);
      ctx.stroke();
    }
    for (let p = 0; p < 46; p += 1) {
      const ang = rand() * TAU;
      const rad = Math.sqrt(rand()) * 204 * s;
      const px = 256 * s + Math.cos(ang) * rad;
      const py = 256 * s + Math.sin(ang) * rad;
      const v = Math.round(88 + rand() * 58);
      ctx.fillStyle = `rgba(${v},${v - 2},${v - 6},0.90)`;
      ctx.beginPath();
      ctx.ellipse(px, py, (5 + rand() * 8) * s, (4 + rand() * 6) * s, rand() * TAU, 0, TAU);
      ctx.fill();
    }
  } else {
    for (let p = 0; p < 180; p += 1) {
      const ang = rand() * TAU;
      const rad = Math.sqrt(rand()) * 214 * s;
      const px = 256 * s + Math.cos(ang) * rad;
      const py = 256 * s + Math.sin(ang) * rad;
      const [br, bg, bb] = cfg.scatterFallback;
      const sh = 0.72 + rand() * 0.48;
      ctx.fillStyle = `rgba(${clamp(Math.round(br * sh), 0, 255)},${clamp(Math.round(bg * sh), 0, 255)},${clamp(Math.round(bb * sh), 0, 255)},0.90)`;
      ctx.beginPath();
      ctx.ellipse(px, py, (5 + rand() * 10) * s, (4 + rand() * 7) * s, rand() * TAU, 0, TAU);
      ctx.fill();
    }
  }

  const rgbaBytes = new Uint8Array(ctx.getImageData(0, 0, w, h).data);
  return buildAlphaPbrTexturesFromRgba(rgbaBytes, w, h, {
    fallbackRgb: cfg.scatterFallback,
    roughMin: 0.85,
    roughMax: 0.96,
    normalStrength: 1.9,
    clampToEdge: true,
    anisotropy,
    seed: cfg.seed + 131,
  });
}

function buildCraggyRockAssets(cfg, size, anisotropy) {
  const rand = mulberry32(cfg.seed + 211);
  const noise = new PerlinNoise2D(cfg.seed + 223);
  const baseGeo = new THREE.IcosahedronGeometry(0.82, 2);
  const pos = baseGeo.attributes.position;

  const planes = [];
  for (let p = 0; p < 7; p += 1) {
    const theta = rand() * TAU;
    const phi = Math.acos(clamp(rand() * 2 - 1, -1, 1));
    planes.push({
      nx: Math.sin(phi) * Math.cos(theta),
      ny: Math.cos(phi),
      nz: Math.sin(phi) * Math.sin(theta),
      cut: 0.56 + rand() * 0.24,
    });
  }

  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const ux = x / len;
    const uy = y / len;
    const uz = z / len;

    const ridge = noise.ridge2D(ux * 2.1 + uz * 0.8, uz * 2.1 + uy * 1.1, 3, 2.0, 0.52);
    const fbm = noise.fbm2D(ux * 3.2 - uy * 0.9, uz * 3.2 + uy * 1.2, 3, 2.0, 0.5);
    let r = len * (0.76 + ridge * 0.34 + fbm * 0.16);
    x = ux * r * 1.18;
    y = uy * r * 0.84;
    z = uz * r * 1.06;

    for (let p = 0; p < planes.length; p += 1) {
      const pl = planes[p];
      const d = x * pl.nx + y * pl.ny + z * pl.nz;
      if (d > pl.cut) {
        const excess = (d - pl.cut) * 0.72;
        x -= pl.nx * excess;
        y -= pl.ny * excess;
        z -= pl.nz * excess;
      }
    }

    if (y < -0.14) y = -0.14 + (y + 0.14) * 0.18;
    pos.setXYZ(i, x, y + 0.14, z);
  }

  const rockGeo = baseGeo.index ? baseGeo.toNonIndexed() : baseGeo;
  if (rockGeo !== baseGeo) baseGeo.dispose();
  rockGeo.computeVertexNormals();
  rockGeo.computeBoundingBox();
  rockGeo.computeBoundingSphere();

  const w = HAS_DOM ? size : 32;
  const h = HAS_DOM ? size : 32;
  const albedoBytes = new Uint8Array(w * h * 4);
  const heightField = new Float32Array(w * h);
  const roughField = new Float32Array(w * h);
  const [rbR, rbG, rbB] = cfg.rockBase;
  const [rmR, rmG, rmB] = cfg.rockMoss;

  for (let y = 0; y < h; y += 1) {
    const v = y / h;
    for (let x = 0; x < w; x += 1) {
      const u = x / w;
      const idx = y * w + x;
      const o = idx * 4;
      const strata = tileFbm(u, v * 1.8, 5, 10, 3, cfg.seed + 301);
      const grit = tileFbm(u, v, 24, 24, 2, cfg.seed + 331);
      const crackN = Math.abs(tileFbm(u + strata * 0.08, v, 8, 8, 3, cfg.seed + 353) - 0.5);
      const crack = 1 - smoothstep(0.015, 0.055, crackN);
      const moss = smoothstep(0.56, 0.80, tileFbm(u, v, 5, 5, 3, cfg.seed + 389)) * (1 - crack * 0.6);
      const tone = 0.72 + strata * 0.36 + (grit - 0.5) * 0.24 - crack * 0.42;
      const r = lerp(rbR * tone, rmR * (0.8 + grit * 0.32), moss * 0.68);
      const g = lerp(rbG * tone, rmG * (0.8 + grit * 0.32), moss * 0.68);
      const b = lerp(rbB * tone, rmB * (0.8 + grit * 0.32), moss * 0.68);
      albedoBytes[o] = clamp(Math.round(r), 0, 255);
      albedoBytes[o + 1] = clamp(Math.round(g), 0, 255);
      albedoBytes[o + 2] = clamp(Math.round(b), 0, 255);
      albedoBytes[o + 3] = 255;
      heightField[idx] = clamp(0.45 + strata * 0.34 + (grit - 0.5) * 0.24 - crack * 0.38, 0, 1);
      roughField[idx] = clamp(0.86 + crack * 0.09 + moss * 0.04 + (grit - 0.5) * 0.05, 0.84, 0.97);
    }
  }

  const smoothed = gaussianSmoothField3x3(heightField, w, h, 1);
  const normalBytes = buildSobelNormalBytes(smoothed, w, h, 2.75);
  const roughBytes = scalarFieldToRgbaBytes(roughField, w, h);

  const map = bytesToTexture(albedoBytes, w, h, true, 1, 1, anisotropy);
  const normalMap = bytesToTexture(normalBytes, w, h, false, 1, 1, anisotropy);
  const roughnessMap = bytesToTexture(roughBytes, w, h, false, 1, 1, anisotropy);

  const rockMat = new THREE.MeshStandardMaterial({
    map,
    normalMap,
    roughnessMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 1.0,
    metalness: 0.0,
  });

  return {
    rockGeo,
    rockMat,
    disposeTextures() {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

export function createRoadsideUndergrowthAssets(biome = 'alpine', opts = {}) {
  const key = UNDERGROWTH_BIOMES[biome] ? biome : 'alpine';
  const cfg = UNDERGROWTH_BIOMES[key];
  const size = Math.max(64, Math.round(Number(opts.size) || 512));
  const anisotropy = Number.isFinite(opts.anisotropy) ? opts.anisotropy : 4;
  const sharedWindUniforms = opts.sharedWindUniforms || {
    uTime: { value: 0.0 },
    uWindStrength: { value: Number.isFinite(opts.windStrength) ? opts.windStrength : 0.24 },
  };

  const grassCards = [];
  const tuftW = Number.isFinite(opts.grassWidth) ? opts.grassWidth : 0.86;
  const tuftH = Number.isFinite(opts.grassHeight) ? opts.grassHeight : 0.68;
  for (let i = 0; i < 3; i += 1) {
    const patch = createCurvedPatchGeometry(tuftW, tuftH, 2, 2, 0.12, 0.10);
    patch.translate(0, tuftH * 0.5, 0);
    patch.rotateY((i * Math.PI) / 3);
    grassCards.push(patch);
  }
  const grassGeo = mergeIndexedGeometries(grassCards, true);
  const grassPbr = buildGrassTuftPbr(cfg, size, anisotropy);
  const grassMat = new THREE.MeshStandardMaterial({
    map: grassPbr.map,
    normalMap: grassPbr.normalMap,
    roughnessMap: grassPbr.roughnessMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 1.0,
    metalness: 0.0,
    alphaTest: 0.42,
    transparent: false,
    side: THREE.DoubleSide,
  });
  grassMat.userData._botanicalFoliage = `${key}-grass`;
  const windHook = applyWindShader(grassMat, {
    sharedUniforms: sharedWindUniforms,
    windStrength: Number.isFinite(opts.windStrength) ? opts.windStrength : 0.24,
    baseY: 0.0,
    frequency: 2.1,
  });

  const scatterSize = Number.isFinite(opts.scatterSize) ? opts.scatterSize : 2.25;
  const scatterGeo = new THREE.PlaneGeometry(scatterSize, scatterSize, 1, 1);
  scatterGeo.rotateX(-Math.PI * 0.5);
  scatterGeo.translate(0, 0.016, 0);
  const scatterPbr = buildGroundScatterPbr(cfg, size, anisotropy);
  const scatterMat = new THREE.MeshStandardMaterial({
    map: scatterPbr.map,
    normalMap: scatterPbr.normalMap,
    roughnessMap: scatterPbr.roughnessMap,
    roughness: 1.0,
    metalness: 0.0,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const rockBundle = buildCraggyRockAssets(cfg, size, anisotropy);

  let disposed = false;
  return {
    biome: key,
    grassGeo,
    grassMat,
    scatterGeo,
    scatterMat,
    rockGeo: rockBundle.rockGeo,
    rockMat: rockBundle.rockMat,
    windUniforms: windHook.uniforms,
    dispose() {
      if (disposed) return;
      disposed = true;
      grassGeo.dispose();
      grassMat.dispose();
      grassPbr.dispose();
      scatterGeo.dispose();
      scatterMat.dispose();
      scatterPbr.dispose();
      rockBundle.rockGeo.dispose();
      rockBundle.rockMat.dispose();
      rockBundle.disposeTextures();
    },
  };
}

// =========================================================================
// 13. Photorealistic Road PBR Generator (5 Styles)
// =========================================================================
export const PHOTOREAL_ROAD_STYLES = Object.freeze([
  'alpine-asphalt',
  'uk-autumn-tarmac',
  'sf-city-asphalt',
  'gp-circuit-tarmac',
  'wet-gp-tarmac',
]);

const ROAD_STYLE_CONFIGS = Object.freeze({
  'alpine-asphalt': Object.freeze({
    baseLum: 48,
    tint: [0, 2, 6],
    aggregateContrast: 30,
    roughDry: 0.88,
    roughTrack: 0.67,
    crackStrength: 0.85,
    shoulderRgb: [96, 90, 78],
    marking: 'dashed-white-and-edges',
    wet: false,
    seed: 6101,
  }),
  'uk-autumn-tarmac': Object.freeze({
    baseLum: 42,
    tint: [-1, 2, 4],
    aggregateContrast: 34,
    roughDry: 0.86,
    roughTrack: 0.62,
    crackStrength: 0.95,
    shoulderRgb: [72, 64, 44],
    marking: 'uk-worn-dashed',
    wet: false,
    seed: 6203,
  }),
  'sf-city-asphalt': Object.freeze({
    baseLum: 58,
    tint: [2, 2, 3],
    aggregateContrast: 26,
    roughDry: 0.90,
    roughTrack: 0.70,
    crackStrength: 1.0,
    shoulderRgb: [122, 118, 110],
    marking: 'double-yellow-and-edges',
    wet: false,
    seed: 6307,
  }),
  'gp-circuit-tarmac': Object.freeze({
    baseLum: 38,
    tint: [0, 1, 5],
    aggregateContrast: 24,
    roughDry: 0.84,
    roughTrack: 0.63,
    crackStrength: 0.35,
    shoulderRgb: [64, 62, 60],
    marking: 'gp-edges-only',
    wet: false,
    seed: 6411,
  }),
  'wet-gp-tarmac': Object.freeze({
    baseLum: 25,
    tint: [-2, 1, 6],
    aggregateContrast: 20,
    roughDry: 0.27,
    roughTrack: 0.16,
    crackStrength: 0.35,
    shoulderRgb: [38, 42, 46],
    marking: 'gp-edges-only',
    wet: true,
    seed: 6521,
  }),
});

export function createPhotorealRoadPBR(style = 'alpine-asphalt', opts = {}) {
  const key = ROAD_STYLE_CONFIGS[style] ? style : 'alpine-asphalt';
  const cfg = ROAD_STYLE_CONFIGS[key];
  const requestedSize = Math.max(64, Math.round(Number(opts.size) || 512));
  const w = HAS_DOM ? requestedSize : 32;
  const h = HAS_DOM ? requestedSize : 32;
  const repeatX = Number.isFinite(opts.repeatX) ? opts.repeatX : 1;
  const repeatY = Number.isFinite(opts.repeatY) ? opts.repeatY : 1;
  const anisotropy = Number.isFinite(opts.anisotropy) ? opts.anisotropy : 8;
  const showMarkings = opts.markings !== false;
  const seed = (opts.seed !== undefined ? opts.seed : cfg.seed) >>> 0;

  const albedoBytes = new Uint8Array(w * h * 4);
  const heightField = new Float32Array(w * h);
  const roughField = new Float32Array(w * h);

  for (let y = 0; y < h; y += 1) {
    const v = y / h;
    const rowOff = y * w;
    for (let x = 0; x < w; x += 1) {
      const u = x / w;
      const idx = rowOff + x;
      const o = idx * 4;

      const macro = tileFbm(u, v, 4, 4, 3, seed);
      const medStone = tileFbm(u, v, 28, 28, 2, seed + 31);
      const fineSpeck = hash2Int(x, y, seed + 67);
      const coarseStone = tileValueNoise(u, v, 72, 72, seed + 109);
      const stoneMix = (medStone - 0.5) * 0.45 + (coarseStone - 0.5) * 0.35 + (fineSpeck - 0.5) * 0.48;

      const trackL = Math.exp(-Math.pow((u - 0.28) / 0.115, 2));
      const trackR = Math.exp(-Math.pow((u - 0.72) / 0.115, 2));
      const gpGroove = Math.exp(-Math.pow((u - 0.50) / 0.26, 2)) * (0.62 + 0.38 * macro);
      const wheelWear = key.includes('gp') ? Math.max(gpGroove, Math.max(trackL, trackR) * 0.65) : Math.max(trackL, trackR);

      const warpX = (macro - 0.5) * 0.08;
      const warpY = (tileFbm(u, v, 5, 5, 2, seed + 149) - 0.5) * 0.08;
      const crackField1 = Math.abs(tileFbm(u + warpX, v + warpY, 5, 7, 3, seed + 193) - 0.5);
      const crackField2 = Math.abs(tileFbm(u * 1.4 - warpY, v * 1.2 + warpX, 7, 6, 2, seed + 251) - 0.5);
      const tarCrack =
        (1 - smoothstep(0.0025, 0.009, crackField1)) * cfg.crackStrength * 0.82 +
        (1 - smoothstep(0.002, 0.007, crackField2)) * cfg.crackStrength * 0.42;
      const crackAmt = clamp(tarCrack, 0, 1);

      const shoulderMask =
        (1 - smoothstep(0.015, 0.075, u)) + (1 - smoothstep(0.015, 0.075, 1 - u));
      const shoulderFeather = clamp(shoulderMask * (0.72 + medStone * 0.45), 0, 1);

      let lum =
        cfg.baseLum +
        (macro - 0.5) * 14 +
        stoneMix * cfg.aggregateContrast -
        wheelWear * (cfg.wet ? 6 : 11) -
        crackAmt * 20;

      if (key === 'gp-circuit-tarmac') {
        const marbleBand = smoothstep(0.82, 0.94, Math.abs(u - 0.5) * 2.0);
        const marbleDot = smoothstep(0.84, 0.96, coarseStone) * marbleBand;
        lum -= marbleDot * 16;
      }

      let r = lum + cfg.tint[0];
      let g = lum + cfg.tint[1];
      let b = lum + cfg.tint[2];

      const heightStoneMix =
        (medStone - 0.5) * 0.14 + (coarseStone - 0.5) * 0.36 + (fineSpeck - 0.5) * 0.50;
      let hv = 0.52 + heightStoneMix * 0.28 + (macro - 0.5) * 0.015 - wheelWear * 0.025 - crackAmt * 0.12;
      let rv = lerp(cfg.roughDry, cfg.roughTrack, wheelWear) + stoneMix * (cfg.wet ? 0.07 : 0.11);

      if (cfg.wet) {
        const puddlePatch = smoothstep(0.38, 0.72, tileFbm(u, v, 3, 5, 3, seed + 307));
        rv = clamp(lerp(rv, 0.15, puddlePatch * 0.65), 0.15, 0.28);
        r *= lerp(1.0, 0.84, puddlePatch * 0.5);
        g *= lerp(1.0, 0.86, puddlePatch * 0.5);
        b *= lerp(1.0, 0.90, puddlePatch * 0.5);
      } else {
        rv = clamp(lerp(rv, 0.56, crackAmt * 0.58), 0.52, 0.96);
      }

      if (shoulderFeather > 0.01) {
        const [sr, sg, sb] = cfg.shoulderRgb;
        const shNoise = 0.82 + coarseStone * 0.36;
        r = lerp(r, sr * shNoise, shoulderFeather);
        g = lerp(g, sg * shNoise, shoulderFeather);
        b = lerp(b, sb * shNoise, shoulderFeather);
        hv = lerp(hv, 0.50 + (coarseStone - 0.5) * 0.22, shoulderFeather);
        rv = lerp(rv, cfg.wet ? 0.36 : 0.95, shoulderFeather);
      }

      if (showMarkings) {
        let paintMask = 0;
        let paintRgb = [218, 216, 208];
        const edgeL = 1 - smoothstep(0.010, 0.016, Math.abs(u - 0.088));
        const edgeR = 1 - smoothstep(0.010, 0.016, Math.abs(u - 0.912));
        const edges = Math.max(edgeL, edgeR);

        if (cfg.marking === 'dashed-white-and-edges') {
          const dashV = fract(v * 2.0);
          const dash = smoothstep(0.06, 0.09, dashV) * (1 - smoothstep(0.56, 0.59, dashV));
          const centerLine = (1 - smoothstep(0.009, 0.015, Math.abs(u - 0.5))) * dash;
          paintMask = Math.max(centerLine * 0.92, edges * 0.86);
        } else if (cfg.marking === 'uk-worn-dashed') {
          const dashV = fract(v * 2.0);
          const dash = smoothstep(0.08, 0.11, dashV) * (1 - smoothstep(0.52, 0.55, dashV));
          const centerLine = (1 - smoothstep(0.009, 0.015, Math.abs(u - 0.5))) * dash;
          paintMask = Math.max(centerLine * 0.80, edges * 0.62);
          paintRgb = [204, 200, 188];
        } else if (cfg.marking === 'double-yellow-and-edges') {
          const yL = 1 - smoothstep(0.007, 0.012, Math.abs(u - 0.483));
          const yR = 1 - smoothstep(0.007, 0.012, Math.abs(u - 0.517));
          const yellow = Math.max(yL, yR);
          if (yellow > edges) {
            paintMask = yellow * 0.90;
            paintRgb = [214, 166, 46];
          } else {
            paintMask = edges * 0.84;
          }
        } else if (cfg.marking === 'gp-edges-only') {
          paintMask = edges * 0.94;
          paintRgb = [226, 226, 224];
        }

        if (paintMask > 0.02) {
          const chipNoise = tileFbm(u, v, 36, 36, 2, seed + 401);
          const chip = smoothstep(0.24, 0.62, chipNoise + (1 - crackAmt) * 0.18);
          const effPaint = clamp(paintMask * chip * (1 - crackAmt * 0.75), 0, 0.94);
          const wetDim = cfg.wet ? 0.78 : 1.0;
          r = lerp(r, paintRgb[0] * wetDim, effPaint);
          g = lerp(g, paintRgb[1] * wetDim, effPaint);
          b = lerp(b, paintRgb[2] * wetDim, effPaint);
          hv += effPaint * 0.035;
          rv = lerp(rv, cfg.wet ? 0.22 : 0.76, effPaint * 0.7);
        }
      }

      albedoBytes[o] = clamp(Math.round(r), 0, 255);
      albedoBytes[o + 1] = clamp(Math.round(g), 0, 255);
      albedoBytes[o + 2] = clamp(Math.round(b), 0, 255);
      albedoBytes[o + 3] = 255;
      heightField[idx] = clamp(hv, 0, 1);
      roughField[idx] = clamp(rv, cfg.wet ? 0.15 : 0.42, 0.96);
    }
  }

  const smoothed = gaussianSmoothField3x3(heightField, w, h, 1);
  const normalBytes = buildSobelNormalBytes(smoothed, w, h, cfg.wet ? 0.55 : 0.95);
  const roughBytes = scalarFieldToRgbaBytes(roughField, w, h);

  const map = bytesToTexture(albedoBytes, w, h, true, repeatX, repeatY, anisotropy);
  const normalMap = bytesToTexture(normalBytes, w, h, false, repeatX, repeatY, anisotropy);
  const roughnessMap = bytesToTexture(roughBytes, w, h, false, repeatX, repeatY, anisotropy);

  return {
    map,
    normalMap,
    roughnessMap,
    style: key,
    size: w,
    dispose() {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

// =========================================================================
// 14. 4-Layer Procedural Biome Splat Terrain MeshStandardMaterial
// =========================================================================
export const TERRAIN_BIOME_NAMES = Object.freeze([
  'alpine',
  'autumn-uk',
  'california',
  'tuscan-gp',
  'ladakh-pass',
  'abyss-sanctum',
]);

const TERRAIN_BIOME_CONFIGS = Object.freeze({
  alpine: Object.freeze({
    l0: { base: [44, 62, 36], accent: [62, 78, 44], mode: 'meadow' },
    l1: { base: [56, 46, 36], accent: [74, 60, 44], mode: 'soil' },
    l2: { base: [92, 96, 102], accent: [122, 126, 132], mode: 'granite' },
    l3: { base: [204, 212, 220], accent: [164, 170, 176], mode: 'snow' },
    slopeStart: 0.20,
    slopeEnd: 0.48,
    peakStart: 15.0,
    peakEnd: 34.0,
    layer3Mode: 0.0,
    baseRoughness: 0.94,
    seed: 7101,
  }),
  'autumn-uk': Object.freeze({
    l0: { base: [52, 68, 36], accent: [74, 86, 44], mode: 'meadow' },
    l1: { base: [48, 38, 28], accent: [68, 54, 38], mode: 'soil' },
    l2: { base: [108, 104, 92], accent: [64, 78, 46], mode: 'limestone' },
    l3: { base: [132, 72, 32], accent: [176, 114, 42], mode: 'leaflitter' },
    slopeStart: 0.22,
    slopeEnd: 0.50,
    peakStart: 0.0,
    peakEnd: 12.0,
    layer3Mode: 1.0,
    baseRoughness: 0.94,
    seed: 7207,
  }),
  california: Object.freeze({
    l0: { base: [126, 110, 68], accent: [152, 134, 84], mode: 'drygrass' },
    l1: { base: [78, 62, 46], accent: [102, 82, 60], mode: 'soil' },
    l2: { base: [144, 116, 86], accent: [176, 146, 112], mode: 'sandstone' },
    l3: { base: [142, 134, 120], accent: [172, 162, 146], mode: 'gravel' },
    slopeStart: 0.19,
    slopeEnd: 0.46,
    peakStart: 6.0,
    peakEnd: 24.0,
    layer3Mode: 2.0,
    baseRoughness: 0.95,
    seed: 7313,
  }),
  'tuscan-gp': Object.freeze({
    l0: { base: [78, 88, 52], accent: [104, 110, 66], mode: 'meadow' },
    l1: { base: [116, 84, 58], accent: [144, 108, 76], mode: 'soil' },
    l2: { base: [138, 130, 114], accent: [168, 160, 142], mode: 'limestone' },
    l3: { base: [154, 146, 130], accent: [182, 174, 158], mode: 'gravel' },
    slopeStart: 0.21,
    slopeEnd: 0.49,
    peakStart: 5.0,
    peakEnd: 22.0,
    layer3Mode: 2.0,
    baseRoughness: 0.95,
    seed: 7421,
  }),
  'ladakh-pass': Object.freeze({
    l0: { base: [108, 96, 78], accent: [134, 118, 94], mode: 'gravel' },
    l1: { base: [74, 68, 62], accent: [96, 86, 74], mode: 'soil' },
    l2: { base: [86, 88, 96], accent: [122, 118, 114], mode: 'granite' },
    l3: { base: [220, 228, 238], accent: [176, 188, 202], mode: 'snow' },
    slopeStart: 0.18,
    slopeEnd: 0.44,
    peakStart: 14.0,
    peakEnd: 32.0,
    layer3Mode: 0.0,
    baseRoughness: 0.95,
    seed: 7529,
  }),
  'abyss-sanctum': Object.freeze({
    l0: { base: [34, 48, 58], accent: [48, 68, 80], mode: 'limestone' },
    l1: { base: [24, 38, 46], accent: [38, 56, 66], mode: 'soil' },
    l2: { base: [28, 42, 54], accent: [52, 76, 90], mode: 'granite' },
    l3: { base: [36, 96, 102], accent: [54, 134, 138], mode: 'gravel' },
    slopeStart: 0.18,
    slopeEnd: 0.45,
    peakStart: 0.0,
    peakEnd: 14.0,
    layer3Mode: 1.0,
    baseRoughness: 0.93,
    seed: 7639,
  }),
});

function buildBiomeLayerTexture(layerCfg, w, h, seed, anisotropy, buildNormal = false) {
  const albedoBytes = new Uint8Array(w * h * 4);
  const heightField = buildNormal ? new Float32Array(w * h) : null;
  const [r0, g0, b0] = layerCfg.base;
  const [r1, g1, b1] = layerCfg.accent;
  const mode = layerCfg.mode;

  for (let y = 0; y < h; y += 1) {
    const v = y / h;
    const row = y * w;
    for (let x = 0; x < w; x += 1) {
      const u = x / w;
      const idx = row + x;
      const o = idx * 4;

      const macro = tileFbm(u, v, 5, 5, 3, seed);
      const med = tileFbm(u, v, 18, 18, 3, seed + 37);
      const fine = hash2Int(x, y, seed + 89);

      let mixT = clamp(macro * 0.55 + med * 0.45, 0, 1);
      let shade = 0.84 + (fine - 0.5) * 0.18 + (med - 0.5) * 0.22;
      let hv = 0.5 + (med - 0.5) * 0.32 + (fine - 0.5) * 0.16;

      if (mode === 'granite' || mode === 'limestone' || mode === 'sandstone') {
        const warp = (macro - 0.5) * 0.14;
        const strataFreq = mode === 'sandstone' ? 14 : 9;
        const strata = Math.sin((v * strataFreq + warp * 5.0) * TAU) * 0.5 + 0.5;
        const crackN = Math.abs(tileFbm(u + warp, v + warp * 0.5, 8, 8, 3, seed + 131) - 0.5);
        const crack = 1 - smoothstep(0.014, 0.048, crackN);
        mixT = clamp(strata * 0.65 + med * 0.35, 0, 1);
        shade = 0.80 + strata * 0.24 + (fine - 0.5) * 0.16 - crack * 0.44;
        hv = clamp(0.32 + strata * 0.42 + (med - 0.5) * 0.24 - crack * 0.38, 0, 1);
      } else if (mode === 'leaflitter') {
        const leafFlecks = smoothstep(0.54, 0.86, tileValueNoise(u, v, 36, 36, seed + 173));
        mixT = clamp(leafFlecks * 0.72 + macro * 0.28, 0, 1);
        shade = 0.74 + med * 0.40 + (fine - 0.5) * 0.18;
        hv = clamp(0.42 + leafFlecks * 0.36 + (med - 0.5) * 0.20, 0, 1);
      } else if (mode === 'gravel') {
        const pebble = tileValueNoise(u, v, 52, 52, seed + 191);
        mixT = clamp(pebble * 0.7 + macro * 0.3, 0, 1);
        shade = 0.78 + pebble * 0.34 + (fine - 0.5) * 0.20;
        hv = clamp(0.28 + pebble * 0.56, 0, 1);
      } else if (mode === 'snow') {
        const drift = Math.sin((u * 4 + v * 2 + macro * 1.4) * TAU) * 0.5 + 0.5;
        const scree = smoothstep(0.68, 0.90, med) * 0.45;
        mixT = clamp(scree, 0, 1);
        shade = 0.90 + drift * 0.12 + (fine - 0.5) * 0.06;
        hv = clamp(0.46 + drift * 0.24 - scree * 0.20, 0, 1);
      }

      const r = lerp(r0, r1, mixT) * shade;
      const g = lerp(g0, g1, mixT) * shade;
      const b = lerp(b0, b1, mixT) * shade;
      albedoBytes[o] = clamp(Math.round(r), 0, 255);
      albedoBytes[o + 1] = clamp(Math.round(g), 0, 255);
      albedoBytes[o + 2] = clamp(Math.round(b), 0, 255);
      albedoBytes[o + 3] = 255;
      if (heightField) heightField[idx] = clamp(hv, 0, 1);
    }
  }

  const map = bytesToTexture(albedoBytes, w, h, true, 1, 1, anisotropy);
  let normalMap = null;
  if (buildNormal && heightField) {
    const smoothed = gaussianSmoothField3x3(heightField, w, h, 1);
    const normalBytes = buildSobelNormalBytes(smoothed, w, h, mode === 'granite' || mode === 'sandstone' || mode === 'limestone' ? 2.5 : 1.75);
    normalMap = bytesToTexture(normalBytes, w, h, false, 1, 1, anisotropy);
  }
  return { map, normalMap };
}

export function createBiomeSplatTerrain(biome = 'alpine', opts = {}) {
  const key = TERRAIN_BIOME_CONFIGS[biome] ? biome : 'alpine';
  const cfg = TERRAIN_BIOME_CONFIGS[key];
  const requestedSize = Math.max(64, Math.round(Number(opts.size) || 512));
  const w = HAS_DOM ? requestedSize : 32;
  const h = HAS_DOM ? requestedSize : 32;
  const anisotropy = Number.isFinite(opts.anisotropy) ? opts.anisotropy : 4;
  const seed = (opts.seed !== undefined ? opts.seed : cfg.seed) >>> 0;

  const l0 = buildBiomeLayerTexture(cfg.l0, w, h, seed + 1, anisotropy, true);
  const l1 = buildBiomeLayerTexture(cfg.l1, w, h, seed + 29, anisotropy, false);
  const l2 = buildBiomeLayerTexture(cfg.l2, w, h, seed + 61, anisotropy, true);
  const l3 = buildBiomeLayerTexture(cfg.l3, w, h, seed + 107, anisotropy, false);

  const splatUniforms = {
    uLayer0Map: { value: l0.map },
    uLayer1Map: { value: l1.map },
    uLayer2Map: { value: l2.map },
    uLayer3Map: { value: l3.map },
    uGroundNormalMap: { value: l0.normalMap },
    uCliffNormalMap: { value: l2.normalMap },
    uUvScale: { value: Number.isFinite(opts.uvScale) ? opts.uvScale : 0.135 },
    uCliffUvScale: { value: Number.isFinite(opts.cliffUvScale) ? opts.cliffUvScale : 0.105 },
    uSlopeStart: { value: Number.isFinite(opts.slopeStart) ? opts.slopeStart : cfg.slopeStart },
    uSlopeEnd: { value: Number.isFinite(opts.slopeEnd) ? opts.slopeEnd : cfg.slopeEnd },
    uPeakStart: { value: Number.isFinite(opts.peakHeightStart) ? opts.peakHeightStart : cfg.peakStart },
    uPeakEnd: { value: Number.isFinite(opts.peakHeightEnd) ? opts.peakHeightEnd : cfg.peakEnd },
    uLayer3Mode: { value: cfg.layer3Mode },
    uNormalStrength: { value: Number.isFinite(opts.normalStrength) ? opts.normalStrength : 0.85 },
    uBaseRoughness: { value: clamp(Number.isFinite(opts.roughness) ? opts.roughness : cfg.baseRoughness, 0.92, 0.98) },
  };

  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: splatUniforms.uBaseRoughness.value,
    metalness: 0.0,
    vertexColors: Boolean(opts.vertexColors),
    side: opts.side !== undefined ? opts.side : THREE.FrontSide,
    shadowSide: THREE.FrontSide,
  });

  const cacheId = `gp-biome-splat-${key}-${(biomeTerrainShaderCounter += 1)}`;
  material.customProgramCacheKey = () => cacheId;

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, splatUniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vBiomeWorldPos;
        varying vec3 vBiomeWorldNormal;`
      )
      .replace(
        '#include <project_vertex>',
        `vec4 gpBiomeWp = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          gpBiomeWp = instanceMatrix * gpBiomeWp;
        #endif
        gpBiomeWp = modelMatrix * gpBiomeWp;
        vBiomeWorldPos = gpBiomeWp.xyz;
        vec3 gpBiomeObjN = objectNormal;
        #ifdef USE_INSTANCING
          gpBiomeObjN = mat3( instanceMatrix ) * gpBiomeObjN;
        #endif
        vBiomeWorldNormal = normalize( mat3( modelMatrix ) * gpBiomeObjN );
        #include <project_vertex>`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uLayer0Map;
        uniform sampler2D uLayer1Map;
        uniform sampler2D uLayer2Map;
        uniform sampler2D uLayer3Map;
        uniform sampler2D uGroundNormalMap;
        uniform sampler2D uCliffNormalMap;
        uniform float uUvScale;
        uniform float uCliffUvScale;
        uniform float uSlopeStart;
        uniform float uSlopeEnd;
        uniform float uPeakStart;
        uniform float uPeakEnd;
        uniform float uLayer3Mode;
        uniform float uNormalStrength;
        uniform float uBaseRoughness;
        varying vec3 vBiomeWorldPos;
        varying vec3 vBiomeWorldNormal;

        float gpBiomeHash(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.53);
          return fract(p.x * p.y);
        }

        float gpBiomeVNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          float a = gpBiomeHash(i);
          float b = gpBiomeHash(i + vec2(1.0, 0.0));
          float c = gpBiomeHash(i + vec2(0.0, 1.0));
          float d = gpBiomeHash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        float gpBiomeFbm(vec2 p) {
          float s = 0.0;
          s += 0.55 * gpBiomeVNoise(p);
          s += 0.30 * gpBiomeVNoise(p * 2.13 + vec2(13.7, 7.3));
          s += 0.15 * gpBiomeVNoise(p * 4.41 + vec2(29.1, 19.4));
          return s;
        }`
      )
      .replace(
        '#include <map_fragment>',
        `vec3 gpGeoN = normalize( vBiomeWorldNormal );
        float gpSlope = 1.0 - clamp( gpGeoN.y, 0.0, 1.0 );
        float gpMacroN = gpBiomeFbm( vBiomeWorldPos.xz * 0.018 );
        float gpDetailN = gpBiomeFbm( vBiomeWorldPos.xz * 0.068 + vec2(4.2, -3.1) );

        float gpSoilMask = smoothstep( 0.42, 0.68, gpMacroN * 0.72 + gpDetailN * 0.28 );
        float gpCliffMask = smoothstep( uSlopeStart, uSlopeEnd, gpSlope + (gpDetailN - 0.5) * 0.14 );

        float gpL3Mask = 0.0;
        if ( uLayer3Mode < 0.5 ) {
          float gpAlt = smoothstep( uPeakStart, uPeakEnd, vBiomeWorldPos.y + (gpMacroN - 0.5) * 11.5 + (gpDetailN - 0.5) * 5.5 );
          float gpUpFace = smoothstep( 0.44, 0.78, gpGeoN.y );
          gpL3Mask = gpAlt * gpUpFace;
        } else if ( uLayer3Mode < 1.5 ) {
          float gpDrift = smoothstep( 0.46, 0.74, gpBiomeFbm( vBiomeWorldPos.xz * 0.032 + vec2(11.3, 5.7) ) );
          gpL3Mask = gpDrift * ( 1.0 - gpCliffMask ) * 0.85;
        } else {
          float gpRidge = smoothstep( uPeakStart, uPeakEnd, vBiomeWorldPos.y + (gpMacroN - 0.5) * 6.0 );
          float gpPatch = smoothstep( 0.52, 0.78, gpDetailN );
          gpL3Mask = max( gpRidge * 0.62, gpPatch * 0.55 ) * ( 1.0 - gpCliffMask * 0.85 );
        }

        float gpW2 = clamp( gpCliffMask, 0.0, 1.0 );
        float gpRem = 1.0 - gpW2;
        float gpW3 = gpRem * clamp( gpL3Mask, 0.0, 1.0 );
        float gpBaseRem = gpRem - gpW3;
        float gpW1 = gpBaseRem * gpSoilMask;
        float gpW0 = gpBaseRem * ( 1.0 - gpSoilMask );

        vec2 gpUvGround = vBiomeWorldPos.xz * uUvScale;
        vec3 gpTriW = abs( gpGeoN );
        gpTriW = max( gpTriW - 0.14, 0.001 );
        gpTriW = gpTriW * gpTriW;
        gpTriW /= ( gpTriW.x + gpTriW.y + gpTriW.z );
        vec2 gpCliffUvX = vBiomeWorldPos.zy * uCliffUvScale;
        vec2 gpCliffUvY = vBiomeWorldPos.xz * uCliffUvScale;
        vec2 gpCliffUvZ = vBiomeWorldPos.xy * uCliffUvScale;

        vec3 gpCol0 = texture2D( uLayer0Map, gpUvGround ).rgb;
        vec3 gpCol1 = texture2D( uLayer1Map, gpUvGround * 1.18 + vec2(0.37, 0.19) ).rgb;
        vec3 gpCol2 = texture2D( uLayer2Map, gpCliffUvX ).rgb * gpTriW.x
                    + texture2D( uLayer2Map, gpCliffUvY ).rgb * gpTriW.y
                    + texture2D( uLayer2Map, gpCliffUvZ ).rgb * gpTriW.z;
        vec3 gpCol3 = texture2D( uLayer3Map, gpUvGround * 1.32 ).rgb;

        vec3 gpSplatCol = gpCol0 * gpW0 + gpCol1 * gpW1 + gpCol2 * gpW2 + gpCol3 * gpW3;
        float gpMacroShade = mix( 0.86, 1.12, gpMacroN );
        diffuseColor.rgb *= gpSplatCol * gpMacroShade;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = clamp( uBaseRoughness + (1.0 - gpDetailN) * 0.04 + gpW2 * 0.02 - gpW3 * 0.01, 0.92, 0.98 );`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `vec3 gpNGround = texture2D( uGroundNormalMap, gpUvGround ).xyz * 2.0 - 1.0;
        vec3 gpNCliffX = texture2D( uCliffNormalMap, gpCliffUvX ).xyz * 2.0 - 1.0;
        vec3 gpNCliffY = texture2D( uCliffNormalMap, gpCliffUvY ).xyz * 2.0 - 1.0;
        vec3 gpNCliffZ = texture2D( uCliffNormalMap, gpCliffUvZ ).xyz * 2.0 - 1.0;
        vec3 gpNCliff = normalize( gpNCliffX * gpTriW.x + gpNCliffY * gpTriW.y + gpNCliffZ * gpTriW.z );
        vec3 gpTanN = normalize( mix( gpNGround, gpNCliff, gpW2 ) );
        vec3 gpRefAxis = abs( gpGeoN.z ) < 0.99 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
        vec3 gpT = normalize( cross( gpRefAxis, gpGeoN ) );
        vec3 gpB = normalize( cross( gpGeoN, gpT ) );
        vec3 gpWorldPertN = normalize( gpT * (gpTanN.x * uNormalStrength) + gpB * (gpTanN.y * uNormalStrength) + gpGeoN * max(0.25, gpTanN.z) );
        vec3 gpViewPertN = normalize( ( viewMatrix * vec4( gpWorldPertN, 0.0 ) ).xyz );
        normal = normalize( mix( normal, gpViewPertN, 0.80 ) );`
      );
  };

  material.userData._splatTerrain = true;
  material.userData.biome = key;
  material.userData.layers = {
    layer0: l0.map,
    layer1: l1.map,
    layer2: l2.map,
    layer3: l3.map,
    groundNormal: l0.normalMap,
    cliffNormal: l2.normalMap,
  };
  material.splatUniforms = splatUniforms;
  material.applyToMesh = function applyToMesh(mesh) {
    if (mesh) {
      mesh.material = material;
      mesh.receiveShadow = true;
    }
    return mesh;
  };

  const baseDispose = material.dispose.bind(material);
  let texturesDisposed = false;
  material.dispose = function disposeWithTextures() {
    if (!texturesDisposed) {
      texturesDisposed = true;
      l0.map.dispose();
      l1.map.dispose();
      l2.map.dispose();
      l3.map.dispose();
      if (l0.normalMap) l0.normalMap.dispose();
      if (l2.normalMap) l2.normalMap.dispose();
    }
    baseDispose();
  };

  return material;
}

// =========================================================================
// 15. Physical Automotive Material Factory (MeshPhysicalMaterial)
// =========================================================================
export const PHYSICAL_AUTO_KINDS = Object.freeze([
  'clearcoat',
  'glass',
  'carbon',
  'chrome',
  'leather',
]);

const sharedAutoPbrCache = {
  flake: null,
  carbon: null,
  chrome: null,
  leather: null,
};

function getSharedLeatherPbr() {
  if (sharedAutoPbrCache.leather) return sharedAutoPbrCache.leather;
  const w = HAS_DOM ? 256 : 32;
  const h = HAS_DOM ? 256 : 32;
  const heightField = new Float32Array(w * h);
  const roughField = new Float32Array(w * h);
  const seed = 8209;

  for (let y = 0; y < h; y += 1) {
    const v = y / h;
    for (let x = 0; x < w; x += 1) {
      const u = x / w;
      const idx = y * w + x;
      const cells = 22;
      const cx = Math.floor(u * cells);
      const cy = Math.floor(v * cells);
      const fx = fract(u * cells) - 0.5;
      const fy = fract(v * cells) - 0.5;
      const jx = (hash2Int(cx, cy, seed) - 0.5) * 0.42;
      const jy = (hash2Int(cx, cy, seed + 53) - 0.5) * 0.42;
      const d = Math.hypot(fx - jx, fy - jy);
      const pebble = 1 - smoothstep(0.18, 0.56, d);
      const crease = tileFbm(u, v, 8, 8, 2, seed + 97);
      heightField[idx] = clamp(0.28 + pebble * 0.52 + (crease - 0.5) * 0.16, 0, 1);
      roughField[idx] = clamp(0.76 - pebble * 0.08 + (crease - 0.5) * 0.06, 0.64, 0.84);
    }
  }

  const smoothed = gaussianSmoothField3x3(heightField, w, h, 1);
  const normalMap = bytesToTexture(buildSobelNormalBytes(smoothed, w, h, 1.45), w, h, false, 3, 3, 4);
  const roughnessMap = bytesToTexture(scalarFieldToRgbaBytes(roughField, w, h), w, h, false, 3, 3, 4);
  sharedAutoPbrCache.leather = { normalMap, roughnessMap };
  return sharedAutoPbrCache.leather;
}

function getSharedAutoSurfaceMaps(kind) {
  if (kind === 'clearcoat') {
    if (!sharedAutoPbrCache.flake) {
      sharedAutoPbrCache.flake = createGaussianSobelPBR({
        preset: 'clearcoat-paint',
        size: 256,
        smoothPasses: 2,
        normalStrength: 0.48,
        repeatX: 4,
        repeatY: 4,
        anisotropy: 4,
      });
    }
    return sharedAutoPbrCache.flake;
  }
  if (kind === 'carbon') {
    if (!sharedAutoPbrCache.carbon) {
      sharedAutoPbrCache.carbon = createGaussianSobelPBR({
        preset: 'carbon-weave',
        size: 256,
        smoothPasses: 1,
        normalStrength: 1.35,
        repeatX: 4,
        repeatY: 4,
        anisotropy: 4,
      });
    }
    return sharedAutoPbrCache.carbon;
  }
  if (kind === 'chrome') {
    if (!sharedAutoPbrCache.chrome) {
      sharedAutoPbrCache.chrome = createGaussianSobelPBR({
        preset: 'chrome-metal',
        size: 256,
        smoothPasses: 2,
        normalStrength: 0.36,
        repeatX: 2,
        repeatY: 2,
        anisotropy: 4,
      });
    }
    return sharedAutoPbrCache.chrome;
  }
  if (kind === 'leather') {
    return getSharedLeatherPbr();
  }
  return null;
}

export function createPhysicalAutoMaterial(opts = {}) {
  const cfg = typeof opts === 'string' ? { kind: opts } : (opts || {});
  const kind = PHYSICAL_AUTO_KINDS.includes(cfg.kind) ? cfg.kind : 'clearcoat';
  const side = cfg.side !== undefined ? cfg.side : THREE.FrontSide;

  let mat;
  if (kind === 'glass') {
    mat = new THREE.MeshPhysicalMaterial({
      color: parseColorSafe(cfg.color, 0x0a1118),
      roughness: Number.isFinite(cfg.roughness) ? cfg.roughness : 0.04,
      metalness: Number.isFinite(cfg.metalness) ? cfg.metalness : 0.12,
      clearcoat: Number.isFinite(cfg.clearcoat) ? cfg.clearcoat : 1.0,
      clearcoatRoughness: Number.isFinite(cfg.clearcoatRoughness) ? cfg.clearcoatRoughness : 0.04,
      envMapIntensity: Number.isFinite(cfg.envMapIntensity) ? cfg.envMapIntensity : 2.1,
      ior: Number.isFinite(cfg.ior) ? cfg.ior : 1.52,
      reflectivity: 1.0,
      transparent: cfg.transparent !== undefined ? Boolean(cfg.transparent) : true,
      opacity: Number.isFinite(cfg.opacity) ? clamp(cfg.opacity, 0.05, 1) : 0.84,
      depthWrite: cfg.depthWrite !== undefined ? Boolean(cfg.depthWrite) : false,
      side,
    });
  } else if (kind === 'carbon') {
    const maps = getSharedAutoSurfaceMaps('carbon');
    mat = new THREE.MeshPhysicalMaterial({
      color: parseColorSafe(cfg.color, 0xdce2ea),
      map: cfg.map !== undefined ? cfg.map : maps.map,
      normalMap: cfg.normalMap !== undefined ? cfg.normalMap : maps.normalMap,
      roughnessMap: cfg.roughnessMap !== undefined ? cfg.roughnessMap : maps.roughnessMap,
      normalScale: cfg.normalScale || new THREE.Vector2(0.55, 0.55),
      roughness: Number.isFinite(cfg.roughness) ? cfg.roughness : 0.44,
      metalness: Number.isFinite(cfg.metalness) ? cfg.metalness : 0.24,
      clearcoat: Number.isFinite(cfg.clearcoat) ? cfg.clearcoat : 0.45,
      clearcoatRoughness: Number.isFinite(cfg.clearcoatRoughness) ? cfg.clearcoatRoughness : 0.24,
      envMapIntensity: Number.isFinite(cfg.envMapIntensity) ? cfg.envMapIntensity : 1.25,
      side,
    });
  } else if (kind === 'chrome') {
    const maps = getSharedAutoSurfaceMaps('chrome');
    mat = new THREE.MeshPhysicalMaterial({
      color: parseColorSafe(cfg.color, 0xe8edf2),
      normalMap: cfg.normalMap !== undefined ? cfg.normalMap : maps.normalMap,
      roughnessMap: cfg.roughnessMap !== undefined ? cfg.roughnessMap : maps.roughnessMap,
      normalScale: cfg.normalScale || new THREE.Vector2(0.12, 0.12),
      metalness: Number.isFinite(cfg.metalness) ? cfg.metalness : 0.95,
      roughness: Number.isFinite(cfg.roughness) ? cfg.roughness : 0.12,
      clearcoat: Number.isFinite(cfg.clearcoat) ? cfg.clearcoat : 0.5,
      clearcoatRoughness: Number.isFinite(cfg.clearcoatRoughness) ? cfg.clearcoatRoughness : 0.08,
      envMapIntensity: Number.isFinite(cfg.envMapIntensity) ? cfg.envMapIntensity : 1.75,
      side,
    });
  } else if (kind === 'leather') {
    const maps = getSharedAutoSurfaceMaps('leather');
    mat = new THREE.MeshPhysicalMaterial({
      color: parseColorSafe(cfg.color, 0x1e1d20),
      map: cfg.map || null,
      normalMap: cfg.normalMap !== undefined ? cfg.normalMap : maps.normalMap,
      roughnessMap: cfg.roughnessMap !== undefined ? cfg.roughnessMap : maps.roughnessMap,
      normalScale: cfg.normalScale || new THREE.Vector2(0.42, 0.42),
      roughness: Number.isFinite(cfg.roughness) ? cfg.roughness : 0.72,
      metalness: Number.isFinite(cfg.metalness) ? cfg.metalness : 0.04,
      clearcoat: Number.isFinite(cfg.clearcoat) ? cfg.clearcoat : 0.06,
      clearcoatRoughness: Number.isFinite(cfg.clearcoatRoughness) ? cfg.clearcoatRoughness : 0.65,
      envMapIntensity: Number.isFinite(cfg.envMapIntensity) ? cfg.envMapIntensity : 0.65,
      side,
    });
  } else {
    const maps = getSharedAutoSurfaceMaps('clearcoat');
    mat = new THREE.MeshPhysicalMaterial({
      color: parseColorSafe(cfg.color, 0xb81c24),
      map: cfg.map || null,
      normalMap: cfg.normalMap !== undefined ? cfg.normalMap : maps.normalMap,
      roughnessMap: cfg.roughnessMap !== undefined ? cfg.roughnessMap : maps.roughnessMap,
      normalScale: cfg.normalScale || new THREE.Vector2(0.14, 0.14),
      clearcoat: Number.isFinite(cfg.clearcoat) ? cfg.clearcoat : 1.0,
      clearcoatRoughness: Number.isFinite(cfg.clearcoatRoughness) ? cfg.clearcoatRoughness : 0.085,
      metalness: Number.isFinite(cfg.metalness) ? cfg.metalness : 0.64,
      roughness: Number.isFinite(cfg.roughness) ? cfg.roughness : 0.26,
      envMapIntensity: Number.isFinite(cfg.envMapIntensity) ? cfg.envMapIntensity : 1.45,
      side,
    });
  }

  if (cfg.emissive !== undefined) {
    mat.emissive = parseColorSafe(cfg.emissive, 0x000000);
    if (Number.isFinite(cfg.emissiveIntensity)) mat.emissiveIntensity = cfg.emissiveIntensity;
  }

  mat.userData._physicalAutoMaterial = kind;
  return mat;
}

// =========================================================================
// 16. Detailed Wheel Assembly (Lathe Tire + Concave Rim + Rotor + Fixed Caliper)
// =========================================================================
const sharedWheelPbrCache = {
  street: null,
  slick: null,
  knobby: null,
  rotor: null,
};

function getSharedTirePbr(tireStyle) {
  const key = tireStyle === 'slick' || tireStyle === 'knobby' ? tireStyle : 'street';
  if (!sharedWheelPbrCache[key]) {
    const preset = key === 'slick' ? 'rubber-slick' : 'rubber-tire';
    sharedWheelPbrCache[key] = createGaussianSobelPBR({
      preset,
      size: 256,
      smoothPasses: key === 'slick' ? 2 : 1,
      normalStrength: key === 'knobby' ? 3.1 : key === 'slick' ? 0.95 : 2.5,
      repeatX: 1,
      repeatY: 1,
      anisotropy: 4,
    });
  }
  return sharedWheelPbrCache[key];
}

function getSharedBrakeRotorPbr() {
  if (sharedWheelPbrCache.rotor) return sharedWheelPbrCache.rotor;
  const w = HAS_DOM ? 256 : 32;
  const h = HAS_DOM ? 256 : 32;
  const albedoBytes = new Uint8Array(w * h * 4);
  const heightField = new Float32Array(w * h);
  const roughField = new Float32Array(w * h);
  const half = (w - 1) * 0.5;

  for (let y = 0; y < h; y += 1) {
    const dy = (y - half) / half;
    for (let x = 0; x < w; x += 1) {
      const dx = (x - half) / half;
      const idx = y * w + x;
      const o = idx * 4;
      const r = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);

      const groove = Math.sin(r * 92.0) * 0.5 + 0.5;
      const brushed = Math.sin(r * 210.0 + ang * 2.0) * 0.5 + 0.5;
      const slotWave = Math.abs(fract((ang / TAU + r * 0.22) * 10.0) - 0.5);
      const inDiscBand = r > 0.44 && r < 0.93;
      const slot = inDiscBand && slotWave < 0.045 ? 1 : 0;

      const drillR = Math.abs(fract(r * 7.5) - 0.5);
      const drillA = Math.abs(fract((ang / TAU) * 18.0 + r * 0.35) - 0.5);
      const hole = inDiscBand && drillR < 0.14 && drillA < 0.12 ? 1 : 0;
      const cutout = Math.max(slot, hole);

      let lum = r < 0.42 ? 54 : 178 + groove * 22 + brushed * 10 - cutout * 138;
      albedoBytes[o] = clamp(Math.round(lum), 0, 255);
      albedoBytes[o + 1] = clamp(Math.round(lum + 3), 0, 255);
      albedoBytes[o + 2] = clamp(Math.round(lum + 8), 0, 255);
      albedoBytes[o + 3] = 255;
      heightField[idx] = clamp(r < 0.42 ? 0.35 : 0.68 + groove * 0.08 - cutout * 0.52, 0, 1);
      roughField[idx] = clamp(r < 0.42 ? 0.56 : 0.22 + (1 - groove) * 0.10 + cutout * 0.55, 0.18, 0.85);
    }
  }

  const smoothed = gaussianSmoothField3x3(heightField, w, h, 1);
  const map = bytesToTexture(albedoBytes, w, h, true, 1, 1, 4);
  const normalMap = bytesToTexture(buildSobelNormalBytes(smoothed, w, h, 1.85), w, h, false, 1, 1, 4);
  const roughnessMap = bytesToTexture(scalarFieldToRgbaBytes(roughField, w, h), w, h, false, 1, 1, 4);
  sharedWheelPbrCache.rotor = { map, normalMap, roughnessMap };
  return sharedWheelPbrCache.rotor;
}

function buildLatheTireGeometry(radius, width, tireStyle) {
  const rimR = radius * 0.62;
  const hw = width * 0.5;
  const isMotoProfile = width / Math.max(0.05, radius) < 0.68;
  const profile = [];

  if (isMotoProfile) {
    profile.push(
      new THREE.Vector2(rimR * 0.98, -hw * 0.82),
      new THREE.Vector2(rimR + (radius - rimR) * 0.26, -hw * 0.98),
      new THREE.Vector2(rimR + (radius - rimR) * 0.58, -hw * 1.04),
      new THREE.Vector2(rimR + (radius - rimR) * 0.82, -hw * 0.86),
      new THREE.Vector2(rimR + (radius - rimR) * 0.95, -hw * 0.46),
      new THREE.Vector2(radius, 0),
      new THREE.Vector2(rimR + (radius - rimR) * 0.95, hw * 0.46),
      new THREE.Vector2(rimR + (radius - rimR) * 0.82, hw * 0.86),
      new THREE.Vector2(rimR + (radius - rimR) * 0.58, hw * 1.04),
      new THREE.Vector2(rimR + (radius - rimR) * 0.26, hw * 0.98),
      new THREE.Vector2(rimR * 0.98, hw * 0.82)
    );
  } else {
    profile.push(
      new THREE.Vector2(rimR * 0.98, -hw * 0.90),
      new THREE.Vector2(rimR + (radius - rimR) * 0.34, -hw * 1.02),
      new THREE.Vector2(rimR + (radius - rimR) * 0.78, -hw * 1.03),
      new THREE.Vector2(radius * 0.975, -hw * 0.88),
      new THREE.Vector2(radius * 0.996, -hw * 0.56),
      new THREE.Vector2(radius, 0),
      new THREE.Vector2(radius * 0.996, hw * 0.56),
      new THREE.Vector2(radius * 0.975, hw * 0.88),
      new THREE.Vector2(rimR + (radius - rimR) * 0.78, hw * 1.03),
      new THREE.Vector2(rimR + (radius - rimR) * 0.34, hw * 1.02),
      new THREE.Vector2(rimR * 0.98, hw * 0.90)
    );
  }

  const radialSegs = 28;
  const lathe = new THREE.LatheGeometry(profile, radialSegs);
  const uvAttr = lathe.attributes.uv;
  const circRepeat = Math.max(2, Math.round((TAU * radius) / Math.max(0.18, width * 1.15)));
  for (let i = 0; i < uvAttr.count; i += 1) {
    const origU = uvAttr.getX(i);
    const origV = uvAttr.getY(i);
    uvAttr.setXY(i, origV, origU * circRepeat);
  }
  lathe.rotateZ(Math.PI * 0.5);
  lathe.computeVertexNormals();

  if (tireStyle !== 'knobby') {
    return lathe;
  }

  const parts = [lathe];
  const lugCount = 20;
  const lugH = Math.max(0.012, radius * 0.045);
  const lugW = width * 0.28;
  const lugLen = (TAU * radius) / (lugCount * 2.2);
  for (let i = 0; i < lugCount; i += 1) {
    const a = (i / lugCount) * TAU;
    const sideOff = (i % 2 === 0 ? -1 : 1) * width * 0.24;
    const lug = new THREE.BoxGeometry(lugW, lugH, lugLen);
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a);
    const y = Math.cos(a) * (radius - lugH * 0.15);
    const z = Math.sin(a) * (radius - lugH * 0.15);
    lug.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(sideOff, y, z), q, new THREE.Vector3(1, 1, 1)));
    parts.push(lug);
  }
  return mergeIndexedGeometries(parts, true);
}

export function createDetailedWheelAssembly(opts = {}) {
  const radius = Number.isFinite(opts.radius) && opts.radius > 0.04 ? opts.radius : 0.34;
  const width = Number.isFinite(opts.width) && opts.width > 0.03 ? opts.width : radius * 0.62;
  const spokes = clamp(Math.round(Number(opts.spokes) || 5), 3, 24);
  const tireStyle = opts.tireStyle === 'slick' || opts.tireStyle === 'knobby' ? opts.tireStyle : 'street';
  const rimColor = opts.rimColor !== undefined ? opts.rimColor : 0xcfd6de;
  const caliperColor = opts.caliperColor !== undefined ? opts.caliperColor : 0xcc2222;
  const hasRotor = opts.hasRotor !== false;
  const caliperSide = opts.side === 'left' ? -1 : 1;
  const rimR = radius * 0.63;
  const hw = width * 0.5;

  const wheelGroup = new THREE.Group();
  wheelGroup.name = 'detailed-wheel-assembly';
  const spinGroup = new THREE.Group();
  spinGroup.name = 'wheel-spin-group';
  wheelGroup.add(spinGroup);

  const ownedGeos = [];
  const ownedMats = [];

  const tirePbr = getSharedTirePbr(tireStyle);
  const tireGeo = buildLatheTireGeometry(radius, width, tireStyle);
  ownedGeos.push(tireGeo);
  const tireMat = new THREE.MeshStandardMaterial({
    map: tirePbr.map,
    normalMap: tirePbr.normalMap,
    roughnessMap: tirePbr.roughnessMap,
    normalScale: new THREE.Vector2(tireStyle === 'slick' ? 0.5 : 1.0, tireStyle === 'slick' ? 0.5 : 1.0),
    roughness: tireStyle === 'slick' ? 0.72 : 0.88,
    metalness: 0.02,
  });
  ownedMats.push(tireMat);
  const tireMesh = new THREE.Mesh(tireGeo, tireMat);
  tireMesh.name = 'wheel-tire';
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  spinGroup.add(tireMesh);

  const barrelPts = [
    new THREE.Vector2(rimR * 1.01, -hw * 0.86),
    new THREE.Vector2(rimR * 0.92, -hw * 0.82),
    new THREE.Vector2(rimR * 0.88, -hw * 0.35),
    new THREE.Vector2(rimR * 0.88, hw * 0.35),
    new THREE.Vector2(rimR * 0.92, hw * 0.82),
    new THREE.Vector2(rimR * 1.01, hw * 0.86),
  ];
  const barrelGeo = new THREE.LatheGeometry(barrelPts, 24);
  barrelGeo.rotateZ(Math.PI * 0.5);
  barrelGeo.computeVertexNormals();
  ownedGeos.push(barrelGeo);
  const barrelMat = new THREE.MeshStandardMaterial({
    color: 0x1e222a,
    metalness: 0.82,
    roughness: 0.32,
  });
  ownedMats.push(barrelMat);
  const barrelMesh = new THREE.Mesh(barrelGeo, barrelMat);
  barrelMesh.name = 'wheel-barrel';
  spinGroup.add(barrelMesh);

  const rimParts = [];
  const outerLipGeo = new THREE.TorusGeometry(rimR * 0.96, Math.max(0.008, radius * 0.032), 8, 28);
  outerLipGeo.rotateY(Math.PI * 0.5);
  outerLipGeo.translate(caliperSide * hw * 0.76, 0, 0);
  rimParts.push(outerLipGeo);

  const innerLipGeo = new THREE.TorusGeometry(rimR * 0.96, Math.max(0.007, radius * 0.028), 8, 24);
  innerLipGeo.rotateY(Math.PI * 0.5);
  innerLipGeo.translate(-caliperSide * hw * 0.76, 0, 0);
  rimParts.push(innerLipGeo);

  const hubGeo = new THREE.CylinderGeometry(rimR * 0.25, rimR * 0.28, width * 0.58, 16);
  hubGeo.rotateZ(Math.PI * 0.5);
  rimParts.push(hubGeo);

  const dishOffset = caliperSide * hw * 0.34;
  const hubX = caliperSide * hw * 0.14;
  const isWireSpoke = spokes >= 12;

  for (let i = 0; i < spokes; i += 1) {
    const a = (i / spokes) * TAU;
    const spokeLen = rimR * 0.76;
    const spokeW = isWireSpoke ? Math.max(0.005, rimR * 0.03) : Math.max(0.014, rimR * (0.165 - Math.min(spokes, 10) * 0.007));
    const spokeDepth = isWireSpoke ? spokeW : Math.max(0.012, width * 0.13);
    const spokeGeo = isWireSpoke
      ? new THREE.CylinderGeometry(spokeW * 0.5, spokeW * 0.5, spokeLen, 5)
      : new THREE.BoxGeometry(spokeDepth, spokeLen, spokeW);

    const midR = rimR * 0.54;
    const midY = Math.cos(a) * midR;
    const midZ = Math.sin(a) * midR;
    const concaveTilt = Math.atan2(dishOffset - hubX, spokeLen) * (isWireSpoke ? (i % 2 === 0 ? 1 : -1) : 1);
    const q = new THREE.Quaternion()
      .setFromAxisAngle(new THREE.Vector3(1, 0, 0), a)
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -concaveTilt));
    const sx = isWireSpoke ? (i % 2 === 0 ? 1 : -1) * hw * 0.22 : (dishOffset + hubX) * 0.5;
    spokeGeo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(sx, midY, midZ), q, new THREE.Vector3(1, 1, 1)));
    rimParts.push(spokeGeo);
  }

  for (let b = 0; b < 5; b += 1) {
    const ba = (b / 5) * TAU;
    const lug = new THREE.CylinderGeometry(rimR * 0.034, rimR * 0.034, width * 0.12, 6);
    lug.rotateZ(Math.PI * 0.5);
    lug.translate(caliperSide * hw * 0.30, Math.cos(ba) * rimR * 0.155, Math.sin(ba) * rimR * 0.155);
    rimParts.push(lug);
  }

  const rimGeo = mergeIndexedGeometries(rimParts, true);
  ownedGeos.push(rimGeo);
  const rimMat = createPhysicalAutoMaterial({
    kind: 'chrome',
    color: rimColor,
    metalness: 0.88,
    roughness: 0.18,
    clearcoat: 0.45,
  });
  ownedMats.push(rimMat);
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.name = 'wheel-rim';
  rimMesh.castShadow = true;
  spinGroup.add(rimMesh);

  let rotorMesh = null;
  let caliperMesh = null;

  if (hasRotor) {
    const rotorR = rimR * 0.78;
    const rotorThick = Math.max(0.012, width * 0.075);
    const rotorX = caliperSide * hw * 0.18;
    const rotorGeo = new THREE.CylinderGeometry(rotorR, rotorR, rotorThick, 24);
    rotorGeo.rotateZ(Math.PI * 0.5);
    ownedGeos.push(rotorGeo);

    const rotorPbr = getSharedBrakeRotorPbr();
    const rotorMat = new THREE.MeshStandardMaterial({
      map: rotorPbr.map,
      normalMap: rotorPbr.normalMap,
      roughnessMap: rotorPbr.roughnessMap,
      metalness: 0.88,
      roughness: 0.32,
    });
    ownedMats.push(rotorMat);
    rotorMesh = new THREE.Mesh(rotorGeo, rotorMat);
    rotorMesh.name = 'wheel-brake-rotor';
    rotorMesh.position.set(rotorX, 0, 0);
    spinGroup.add(rotorMesh);

    const calParts = [];
    const calR = rotorR * 0.86;
    const calBody = new THREE.BoxGeometry(rotorThick * 3.1, rotorR * 0.34, rotorR * 0.52);
    calBody.translate(rotorX, calR * 0.62, -calR * 0.68);
    calParts.push(calBody);
    const calBridge = new THREE.BoxGeometry(rotorThick * 3.5, rotorR * 0.18, rotorR * 0.36);
    calBridge.translate(rotorX + caliperSide * rotorThick * 0.35, calR * 0.62, -calR * 0.68);
    calParts.push(calBridge);

    const calGeo = mergeIndexedGeometries(calParts, true);
    ownedGeos.push(calGeo);
    const calMat = createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: caliperColor,
      clearcoat: 1.0,
      clearcoatRoughness: 0.10,
      metalness: 0.48,
      roughness: 0.24,
    });
    ownedMats.push(calMat);
    caliperMesh = new THREE.Mesh(calGeo, calMat);
    caliperMesh.name = 'wheel-brake-caliper';
    wheelGroup.add(caliperMesh);
  }

  let disposed = false;
  return {
    wheelGroup,
    spinGroup,
    caliperMesh,
    rotorMesh,
    tireMesh,
    rimMesh,
    radius,
    width,
    setSpin(angleRad) {
      if (Number.isFinite(angleRad)) {
        spinGroup.rotation.x = angleRad;
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (wheelGroup.parent) wheelGroup.parent.remove(wheelGroup);
      for (let i = 0; i < ownedGeos.length; i += 1) ownedGeos[i].dispose();
      for (let i = 0; i < ownedMats.length; i += 1) ownedMats[i].dispose();
    },
  };
}

// =========================================================================
// 17. Anatomical Sculpted Photorealistic Rider Rig (Classic / Outlaw / GP)
// =========================================================================
function createSculptedLimbGeo(length, rStart, rMid, rEnd, radialSegs = 12) {
  const pts = [
    new THREE.Vector2(0.002, 0),
    new THREE.Vector2(rStart * 0.88, -length * 0.04),
    new THREE.Vector2(rStart, -length * 0.16),
    new THREE.Vector2(rMid, -length * 0.46),
    new THREE.Vector2(lerp(rMid, rEnd, 0.55), -length * 0.78),
    new THREE.Vector2(rEnd, -length * 0.94),
    new THREE.Vector2(rEnd * 0.75, -length),
    new THREE.Vector2(0.002, -length),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.computeVertexNormals();
  return geo;
}

function createSculptedTorsoGeo(style) {
  const isGp = style === 'gp';
  const isOutlaw = style === 'outlaw';
  const rings = 9;
  const segs = 16;
  const H = 0.50;

  const verts = [];
  const uvs = [];
  const indices = [];

  for (let r = 0; r <= rings; r += 1) {
    const t = r / rings;
    const y = t * H;
    let rx;
    let rz;
    let zOff;
    if (t < 0.15) {
      rx = lerp(0.145, 0.158, t / 0.15);
      rz = lerp(0.105, 0.112, t / 0.15);
      zOff = 0.01;
    } else if (t < 0.76) {
      const k = (t - 0.15) / 0.61;
      const shoulderGain = isOutlaw ? 0.235 : isGp ? 0.215 : 0.210;
      rx = lerp(0.156, shoulderGain, Math.pow(k, 0.78));
      rz = lerp(0.112, 0.132, Math.sin(k * Math.PI * 0.75));
      zOff = -Math.sin(k * Math.PI) * 0.024;
    } else {
      const k = (t - 0.76) / 0.24;
      rx = lerp(isOutlaw ? 0.232 : 0.212, 0.088, Math.pow(k, 1.35));
      rz = lerp(0.125, 0.082, Math.pow(k, 1.25));
      zOff = lerp(-0.012, -0.018, k);
    }

    for (let s = 0; s <= segs; s += 1) {
      const u = s / segs;
      const a = u * TAU;
      const cx = Math.cos(a);
      const sz = Math.sin(a);
      const chestPec = sz < 0 ? 1 + Math.abs(sz) * Math.sin(t * Math.PI) * 0.14 : 1;
      const spineDip = sz > 0.65 ? 1 - (sz - 0.65) * 0.12 : 1;
      verts.push(cx * rx, y, sz * rz * chestPec * spineDip + zOff);
      uvs.push(u, t);
    }
  }

  const stride = segs + 1;
  for (let r = 0; r < rings; r += 1) {
    for (let s = 0; s < segs; s += 1) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function createAerodynamicHelmetGeo(isGp) {
  const geo = new THREE.SphereGeometry(0.138, 22, 16);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    x *= 0.90;
    y *= 1.04;
    if (z < 0) {
      const frontT = clamp(-z / 0.138, 0, 1);
      const chinDrop = y < 0.02 ? (0.02 - y) * 0.45 * frontT : 0;
      z -= frontT * 0.026 + chinDrop;
      x *= 1 - frontT * 0.14;
    } else {
      const rearT = clamp(z / 0.138, 0, 1);
      const spoiler = isGp && y > -0.02 && y < 0.09 ? rearT * 0.044 * (1 - Math.abs(x) / 0.14) : rearT * 0.016;
      z += spoiler;
    }
    if (y < -0.085) {
      y = -0.085 + (y + 0.085) * 0.45;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createNumberBadgeTexture(numberStr, bgHex, fgHex) {
  const text = String(numberStr || '').trim().slice(0, 3);
  if (!text) return null;
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([240, 240, 240, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = `#${new THREE.Color(bgHex).getHexString()}`;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 112, 112);
  ctx.fillStyle = `#${new THREE.Color(fgHex).getHexString()}`;
  ctx.font = 'italic 900 66px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function mergeColoredGeometries(parts, disposeInputs = true) {
  const valid = [];
  let totalVerts = 0;
  let totalIdx = 0;
  const tmpColor = new THREE.Color();

  for (let i = 0; i < parts.length; i += 1) {
    const entry = parts[i];
    if (!entry || !entry.geo || !entry.geo.attributes || !entry.geo.attributes.position) continue;
    const g = entry.geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    const vCount = g.attributes.position.count;
    if (vCount === 0) continue;
    const iCount = g.index ? g.index.count : vCount;
    parseColorSafe(entry.color, 0xffffff, tmpColor);
    valid.push({ g, vCount, iCount, r: tmpColor.r, gr: tmpColor.g, b: tmpColor.b });
    totalVerts += vCount;
    totalIdx += iCount;
  }

  const out = new THREE.BufferGeometry();
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = new Float32Array(totalVerts * 3);
  const indices = new (totalVerts > 65535 ? Uint32Array : Uint16Array)(totalIdx);

  let vOffset = 0;
  let iOffset = 0;
  for (let k = 0; k < valid.length; k += 1) {
    const { g, vCount, iCount, r, gr, b } = valid[k];
    const posAttr = g.attributes.position;
    const normAttr = g.attributes.normal;
    const uvAttr = g.attributes.uv;

    for (let v = 0; v < vCount; v += 1) {
      const p3 = (vOffset + v) * 3;
      const u2 = (vOffset + v) * 2;
      const px = posAttr.getX(v);
      const py = posAttr.getY(v);
      const pz = posAttr.getZ(v);
      positions[p3] = Number.isFinite(px) ? px : 0;
      positions[p3 + 1] = Number.isFinite(py) ? py : 0;
      positions[p3 + 2] = Number.isFinite(pz) ? pz : 0;

      const nx = normAttr ? normAttr.getX(v) : 0;
      const ny = normAttr ? normAttr.getY(v) : 1;
      const nz = normAttr ? normAttr.getZ(v) : 0;
      const len = Math.hypot(nx, ny, nz);
      if (Number.isFinite(len) && len > 1e-6) {
        normals[p3] = nx / len;
        normals[p3 + 1] = ny / len;
        normals[p3 + 2] = nz / len;
      } else {
        normals[p3] = 0;
        normals[p3 + 1] = 1;
        normals[p3 + 2] = 0;
      }

      uvs[u2] = uvAttr && Number.isFinite(uvAttr.getX(v)) ? uvAttr.getX(v) : 0;
      uvs[u2 + 1] = uvAttr && Number.isFinite(uvAttr.getY(v)) ? uvAttr.getY(v) : 0;

      colors[p3] = r;
      colors[p3 + 1] = gr;
      colors[p3 + 2] = b;
    }

    if (g.index) {
      const arr = g.index.array;
      for (let j = 0; j < iCount; j += 1) {
        indices[iOffset + j] = arr[j] + vOffset;
      }
    } else {
      for (let j = 0; j < iCount; j += 1) {
        indices[iOffset + j] = vOffset + j;
      }
    }

    vOffset += vCount;
    iOffset += iCount;
    if (disposeInputs) g.dispose();
  }

  out.setIndex(new THREE.BufferAttribute(indices, 1));
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

export function createPhotorealRiderRig(opts = {}) {
  const style = opts.style === 'outlaw' || opts.style === 'gp' ? opts.style : 'classic';
  const suitColor = opts.suitColor !== undefined ? opts.suitColor : (style === 'gp' ? 0x101828 : 0x1b1918);
  const accentColor = opts.accentColor !== undefined ? opts.accentColor : 0xdc2626;
  const helmetColor = opts.helmetColor !== undefined ? opts.helmetColor : 0xf4f7fa;
  const visorColor = opts.visorColor !== undefined ? opts.visorColor : 0x0a1118;
  const bootColor = opts.bootColor !== undefined ? opts.bootColor : 0x141519;
  const gloveColor = opts.gloveColor !== undefined ? opts.gloveColor : 0x16181d;
  const padColor = 0x1a1d22;
  const armorColor = 0x2b303a;
  const number = opts.number !== undefined ? String(opts.number) : '';

  const ownedGeos = [];
  const ownedMats = [];
  const ownedTex = [];

  const suitMat = createPhysicalAutoMaterial({
    kind: 'leather',
    color: 0xffffff,
    roughness: style === 'gp' ? 0.62 : 0.72,
  });
  suitMat.vertexColors = true;
  const helmetMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: helmetColor,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    metalness: 0.34,
    roughness: 0.18,
  });
  const stripeMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: accentColor,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    metalness: 0.45,
    roughness: 0.22,
  });
  const visorMat = createPhysicalAutoMaterial({
    kind: 'glass',
    color: visorColor,
    roughness: 0.04,
    metalness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 2.2,
    opacity: 0.88,
    depthWrite: true,
  });
  const ventMat = new THREE.MeshStandardMaterial({ color: 0x141820, roughness: 0.55, metalness: 0.35 });
  ownedMats.push(suitMat, helmetMat, stripeMat, visorMat, ventMat);

  const group = new THREE.Group();
  group.name = `photoreal-rider-${style}`;

  const pelvisGroup = new THREE.Group();
  pelvisGroup.name = 'rider-pelvis';
  group.add(pelvisGroup);

  const pelvisRaw = new THREE.SphereGeometry(0.155, 14, 10);
  pelvisRaw.scale(1.12, 0.72, 0.94);
  pelvisRaw.translate(0, 0.04, 0.02);
  const pelvisGeo = mergeColoredGeometries([{ geo: pelvisRaw, color: suitColor }], true);
  ownedGeos.push(pelvisGeo);
  const pelvisMesh = new THREE.Mesh(pelvisGeo, suitMat);
  pelvisMesh.castShadow = false;
  pelvisGroup.add(pelvisMesh);

  const torsoGroup = new THREE.Group();
  torsoGroup.name = 'rider-torso';
  torsoGroup.position.set(0, 0.06, 0.01);
  pelvisGroup.add(torsoGroup);

  const torsoParts = [{ geo: createSculptedTorsoGeo(style), color: suitColor }];
  const chestPanelRaw = new THREE.BoxGeometry(0.24, 0.22, 0.035);
  chestPanelRaw.translate(0, 0.30, -0.118);
  torsoParts.push({ geo: chestPanelRaw, color: accentColor });

  if (style === 'gp') {
    const humpRaw = new THREE.SphereGeometry(0.105, 14, 10);
    humpRaw.scale(0.86, 1.55, 0.78);
    humpRaw.rotateX(0.26);
    humpRaw.translate(0, 0.37, 0.132);
    torsoParts.push({ geo: humpRaw, color: accentColor });
  } else if (style === 'outlaw') {
    const spineRaw = new THREE.BoxGeometry(0.14, 0.32, 0.04);
    spineRaw.translate(0, 0.28, 0.118);
    torsoParts.push({ geo: spineRaw, color: armorColor });
  } else {
    const beltRaw = new THREE.CylinderGeometry(0.158, 0.154, 0.065, 14);
    beltRaw.scale(1.0, 1.0, 0.74);
    beltRaw.translate(0, 0.08, 0.01);
    torsoParts.push({ geo: beltRaw, color: accentColor });
  }

  const torsoGeo = mergeColoredGeometries(torsoParts, true);
  ownedGeos.push(torsoGeo);
  const torsoMesh = new THREE.Mesh(torsoGeo, suitMat);
  torsoMesh.castShadow = true;
  torsoGroup.add(torsoMesh);

  if (number) {
    const badgeTex = createNumberBadgeTexture(number, accentColor, 0xf8fafc);
    if (badgeTex) {
      ownedTex.push(badgeTex);
      const badgeMat = new THREE.MeshStandardMaterial({ map: badgeTex, roughness: 0.55, metalness: 0.05 });
      ownedMats.push(badgeMat);
      const badgeGeo = new THREE.PlaneGeometry(0.16, 0.16);
      ownedGeos.push(badgeGeo);
      const badgeMesh = new THREE.Mesh(badgeGeo, badgeMat);
      badgeMesh.position.set(0, style === 'gp' ? 0.24 : 0.28, style === 'gp' ? 0.148 : 0.140);
      torsoGroup.add(badgeMesh);
    }
  }

  const headGroup = new THREE.Group();
  headGroup.name = 'rider-head';
  headGroup.position.set(0, 0.535, -0.02);
  torsoGroup.add(headGroup);

  const neckRaw = new THREE.CylinderGeometry(0.058, 0.068, 0.085, 12);
  neckRaw.translate(0, -0.015, 0);
  const chinVentRaw = new THREE.BoxGeometry(0.056, 0.024, 0.026);
  chinVentRaw.translate(0, 0.022, -0.146);
  const browVentRaw = new THREE.BoxGeometry(0.068, 0.014, 0.032);
  browVentRaw.rotateX(-0.35);
  browVentRaw.translate(0, 0.168, -0.096);
  const headTrimGeo = mergeIndexedGeometries([neckRaw, chinVentRaw, browVentRaw], true);
  ownedGeos.push(headTrimGeo);
  const headTrimMesh = new THREE.Mesh(headTrimGeo, ventMat);
  headGroup.add(headTrimMesh);

  const helmetGeo = createAerodynamicHelmetGeo(style === 'gp');
  ownedGeos.push(helmetGeo);
  const helmetMesh = new THREE.Mesh(helmetGeo, helmetMat);
  helmetMesh.name = 'rider-helmet';
  helmetMesh.position.set(0, 0.085, 0);
  helmetMesh.castShadow = true;
  headGroup.add(helmetMesh);

  const stripeGeo = new THREE.TorusGeometry(0.132, 0.014, 8, 22, Math.PI * 1.15);
  stripeGeo.rotateY(Math.PI * 0.5);
  stripeGeo.rotateX(-Math.PI * 0.08);
  ownedGeos.push(stripeGeo);
  const stripeMesh = new THREE.Mesh(stripeGeo, stripeMat);
  stripeMesh.position.set(0, 0.092, 0.004);
  headGroup.add(stripeMesh);

  const visorGeo = new THREE.CylinderGeometry(0.132, 0.128, 0.072, 18, 1, true, Math.PI * 0.64, Math.PI * 0.72);
  ownedGeos.push(visorGeo);
  const visorMesh = new THREE.Mesh(visorGeo, visorMat);
  visorMesh.name = 'rider-visor';
  visorMesh.position.set(0, 0.088, -0.022);
  visorMesh.rotation.x = 0.08;
  headGroup.add(visorMesh);

  const buildArm = (sideSign, name) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.name = name;
    shoulderPivot.position.set(sideSign * 0.200, 0.425, -0.012);
    torsoGroup.add(shoulderPivot);

    const deltoidRaw = new THREE.SphereGeometry(0.056, 12, 8);
    deltoidRaw.scale(0.95, 1.04, 0.92);
    deltoidRaw.translate(sideSign * -0.008, -0.006, 0.002);
    const padRaw = new THREE.SphereGeometry(0.046, 10, 8);
    padRaw.scale(0.46, 0.82, 0.78);
    padRaw.translate(sideSign * 0.028, -0.012, 0.004);
    const upperArmGeo = mergeColoredGeometries(
      [
        { geo: deltoidRaw, color: suitColor },
        { geo: padRaw, color: padColor },
        { geo: createSculptedLimbGeo(0.28, 0.058, 0.052, 0.042, 10), color: suitColor },
      ],
      true
    );
    ownedGeos.push(upperArmGeo);
    const upperArm = new THREE.Mesh(upperArmGeo, suitMat);
    upperArm.castShadow = false;
    shoulderPivot.add(upperArm);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.272, 0);
    shoulderPivot.add(elbowPivot);

    const elbowBlendRaw = new THREE.SphereGeometry(0.040, 10, 8);
    const elbowPadRaw = new THREE.SphereGeometry(0.038, 10, 8);
    elbowPadRaw.scale(0.76, 0.92, 0.44);
    elbowPadRaw.translate(0, -0.004, 0.022);
    const gloveRaw = new THREE.SphereGeometry(0.044, 10, 8);
    gloveRaw.scale(0.88, 0.76, 1.24);
    gloveRaw.translate(0, -0.265, -0.012);
    const forearmParts = [
      { geo: elbowBlendRaw, color: suitColor },
      { geo: elbowPadRaw, color: padColor },
      { geo: createSculptedLimbGeo(0.26, 0.043, 0.040, 0.033, 10), color: suitColor },
      { geo: gloveRaw, color: gloveColor },
    ];
    if (style === 'gp') {
      const cuffRaw = new THREE.CylinderGeometry(0.036, 0.035, 0.045, 10);
      cuffRaw.translate(0, -0.205, 0);
      forearmParts.push({ geo: cuffRaw, color: accentColor });
    }
    const forearmGeo = mergeColoredGeometries(forearmParts, true);
    ownedGeos.push(forearmGeo);
    const forearm = new THREE.Mesh(forearmGeo, suitMat);
    forearm.castShadow = false;
    elbowPivot.add(forearm);

    const hand = new THREE.Object3D();
    hand.name = `${name}-hand`;
    hand.position.set(0, -0.265, -0.012);
    elbowPivot.add(hand);

    return { group: shoulderPivot, shoulderPivot, upperArm, elbowPivot, forearm, hand };
  };

  const leftArm = buildArm(-1, 'rider-left-arm');
  const rightArm = buildArm(1, 'rider-right-arm');

  const thighGeo = mergeColoredGeometries(
    [{ geo: createSculptedLimbGeo(0.39, 0.088, 0.078, 0.058, 12), color: suitColor }],
    true
  );
  ownedGeos.push(thighGeo);

  const buildLeg = (sideSign, name) => {
    const hipPivot = new THREE.Group();
    hipPivot.name = name;
    hipPivot.position.set(sideSign * 0.135, 0.02, 0.015);
    pelvisGroup.add(hipPivot);

    const thigh = new THREE.Mesh(thighGeo, suitMat);
    thigh.castShadow = true;
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.385, 0);
    hipPivot.add(kneePivot);

    const kneeCapRaw = new THREE.SphereGeometry(0.052, 10, 8);
    kneeCapRaw.scale(0.92, 1.0, 0.88);
    kneeCapRaw.translate(0, 0, -0.012);

    const sliderRaw = new THREE.BoxGeometry(0.032, 0.095, 0.072);
    sliderRaw.rotateY(sideSign * 0.35);
    sliderRaw.translate(sideSign * 0.044, -0.01, -0.024);

    const bootCuffRaw = new THREE.CylinderGeometry(0.050, 0.048, 0.13, 10);
    bootCuffRaw.translate(0, -0.320, 0);

    const bootFootRaw = new THREE.BoxGeometry(0.086, 0.068, 0.215);
    bootFootRaw.rotateX(0.16);
    bootFootRaw.translate(0, -0.390, -0.068);

    const toeSliderRaw = new THREE.BoxGeometry(0.076, 0.032, 0.052);
    toeSliderRaw.translate(sideSign * 0.014, -0.401, -0.162);

    const shinGeo = mergeColoredGeometries(
      [
        { geo: kneeCapRaw, color: suitColor },
        { geo: sliderRaw, color: style === 'gp' ? padColor : armorColor },
        { geo: createSculptedLimbGeo(0.38, 0.058, 0.054, 0.042, 10), color: suitColor },
        { geo: bootCuffRaw, color: bootColor },
        { geo: bootFootRaw, color: bootColor },
        { geo: toeSliderRaw, color: armorColor },
      ],
      true
    );
    ownedGeos.push(shinGeo);
    const shin = new THREE.Mesh(shinGeo, suitMat);
    shin.castShadow = false;
    kneePivot.add(shin);

    const kneeSlider = new THREE.Object3D();
    kneeSlider.name = `${name}-knee-slider`;
    kneeSlider.position.set(sideSign * 0.044, -0.01, -0.024);
    kneePivot.add(kneeSlider);

    const boot = new THREE.Object3D();
    boot.name = `${name}-boot`;
    boot.position.set(0, -0.365, 0);
    kneePivot.add(boot);

    return { group: hipPivot, hipPivot, thigh, kneePivot, shin, kneeSlider, boot };
  };

  const leftLeg = buildLeg(-1, 'rider-left-leg');
  const rightLeg = buildLeg(1, 'rider-right-leg');

  const baseTuck = style === 'gp' ? 0.56 : style === 'outlaw' ? 0.28 : 0.14;

  function setPose(pose = {}) {
    const p = pose || {};
    const lean = clamp(Number(p.lean) || 0, -1.25, 1.25);
    const tuck = clamp(p.tuck !== undefined ? Number(p.tuck) : baseTuck, 0, 1);
    const steer = clamp(Number(p.steer) || 0, -1, 1);
    const punchSide = p.punchSide < 0 ? -1 : p.punchSide > 0 ? 1 : 0;
    const punchAmt = clamp(Number(p.punchAmt) || 0, 0, 1);
    const kickSide = p.kickSide < 0 ? -1 : p.kickSide > 0 ? 1 : 0;
    const kickAmt = clamp(Number(p.kickAmt) || 0, 0, 1);
    const rawKneeOut = Number(p.kneeOut) || 0;
    const kneeSign = rawKneeOut !== 0 ? Math.sign(rawKneeOut) : Math.sign(lean);
    const kneeAmt = clamp(Math.abs(rawKneeOut), 0, 1);

    const hipShift = lean * (style === 'gp' ? 0.12 : 0.065);
    pelvisGroup.position.set(hipShift, -tuck * 0.045, tuck * 0.03);
    pelvisGroup.rotation.set(0, -lean * 0.12, -lean * 0.18);

    const torsoPitch = -(0.22 + tuck * 0.72);
    const torsoTwist = punchSide * punchAmt * 0.42 - kickSide * kickAmt * 0.22;
    torsoGroup.rotation.set(torsoPitch, torsoTwist, -lean * 0.28);

    headGroup.rotation.set(
      clamp(-torsoPitch * 0.82 - 0.06, -0.1, 0.85),
      -torsoTwist * 0.65 - steer * 0.22,
      lean * 0.42
    );

    const baseShoulderX = 0.64 + tuck * 0.34;
    const baseElbowX = 0.68 + tuck * 0.38;

    leftArm.shoulderPivot.rotation.set(
      baseShoulderX - steer * 0.18,
      0.16 + steer * 0.12,
      -0.28 - tuck * 0.12
    );
    leftArm.elbowPivot.rotation.set(baseElbowX + steer * 0.14, 0, 0.24);

    rightArm.shoulderPivot.rotation.set(
      baseShoulderX + steer * 0.18,
      -0.16 + steer * 0.12,
      0.28 + tuck * 0.12
    );
    rightArm.elbowPivot.rotation.set(baseElbowX - steer * 0.14, 0, -0.24);

    if (punchSide !== 0 && punchAmt > 0.001) {
      const atkArm = punchSide < 0 ? leftArm : rightArm;
      const s = punchSide;
      atkArm.shoulderPivot.rotation.set(
        lerp(atkArm.shoulderPivot.rotation.x, 1.38, punchAmt),
        lerp(atkArm.shoulderPivot.rotation.y, -s * 0.82, punchAmt),
        lerp(atkArm.shoulderPivot.rotation.z, s * 1.18, punchAmt)
      );
      atkArm.elbowPivot.rotation.set(lerp(atkArm.elbowPivot.rotation.x, 0.18, punchAmt), 0, 0);
    }

    const baseHipX = style === 'gp' ? 1.18 : 0.92;
    const baseKneeX = style === 'gp' ? -1.48 : -1.16;

    const lKneeFactor = kneeSign < 0 ? kneeAmt : 0;
    const rKneeFactor = kneeSign > 0 ? kneeAmt : 0;

    leftLeg.hipPivot.rotation.set(
      baseHipX + tuck * 0.14,
      0.14 + lKneeFactor * 0.56,
      -0.18 - lKneeFactor * 0.52
    );
    leftLeg.kneePivot.rotation.set(baseKneeX - tuck * 0.12 + lKneeFactor * 0.18, 0, 0);

    rightLeg.hipPivot.rotation.set(
      baseHipX + tuck * 0.14,
      -0.14 - rKneeFactor * 0.56,
      0.18 + rKneeFactor * 0.52
    );
    rightLeg.kneePivot.rotation.set(baseKneeX - tuck * 0.12 + rKneeFactor * 0.18, 0, 0);

    if (kickSide !== 0 && kickAmt > 0.001) {
      const atkLeg = kickSide < 0 ? leftLeg : rightLeg;
      const s = kickSide;
      atkLeg.hipPivot.rotation.set(
        lerp(atkLeg.hipPivot.rotation.x, 0.62, kickAmt),
        lerp(atkLeg.hipPivot.rotation.y, -s * 0.58, kickAmt),
        lerp(atkLeg.hipPivot.rotation.z, s * 1.18, kickAmt)
      );
      atkLeg.kneePivot.rotation.set(lerp(atkLeg.kneePivot.rotation.x, -0.18, kickAmt), 0, 0);
    }
  }

  setPose({});

  let disposed = false;
  return {
    group,
    pelvisGroup,
    torsoGroup,
    headGroup,
    helmetMesh,
    visorMesh,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    style,
    setPose,
    dispose() {
      if (disposed) return;
      disposed = true;
      if (group.parent) group.parent.remove(group);
      for (let i = 0; i < ownedGeos.length; i += 1) ownedGeos[i].dispose();
      for (let i = 0; i < ownedMats.length; i += 1) ownedMats[i].dispose();
      for (let i = 0; i < ownedTex.length; i += 1) ownedTex[i].dispose();
    },
  };
}
