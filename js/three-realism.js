// GamesPark 3D Visual Realism Engine (Three.js r170, 100% Offline ES Module)
// Zero-build, zero-hot-loop-allocation toolkit covering REQ-01 through REQ-25.
// Includes MIT-licensed physics/simulation adaptations from Game-Anything (GameAny):
//   - RallySuspension4W (adapted from rally-rig/index.mjs)
//   - solveTwoBoneIK (adapted from ridge-walker/index.mjs)
//   - createWindScarf (adapted from silk-lab/index.mjs)
//   - WaterRippleGrid (adapted from space.mjs `pool`)
// See ./vendor/GAMEANY-MIT-LICENSE.txt for the full MIT license notice.

import {
  THREE,
  getQualityProfile,
  createProceduralPBR,
} from './three-cinema.js';

export { THREE, getQualityProfile };

// =========================================================================
// Internal Deterministic Utilities & Safe Clone Helpers
// =========================================================================
const SQRT2 = Math.SQRT2;
const INV_PHI = (Math.sqrt(5) - 1) * 0.5;
const UNASSIGNED_CHUNK = -2147483648;
let windShaderIdCounter = 0;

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

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

function isReducedTier(profile) {
  const tier = profile && profile.tier ? String(profile.tier).toLowerCase() : 'high';
  return tier === 'eco' || tier === 'med' || tier === 'medium';
}

function cloneColorSafe(input, fallbackHex = 0x0e1d24) {
  if (input && input.isColor) return new THREE.Color().copy(input);
  if (input !== undefined && input !== null) return new THREE.Color(input);
  return new THREE.Color(fallbackHex);
}

function cloneVec3Safe(input, fx = 0, fy = 0, fz = 0) {
  if (input && typeof input === 'object') {
    if (Array.isArray(input)) {
      return new THREE.Vector3(Number(input[0]) || 0, Number(input[1]) || 0, Number(input[2]) || 0);
    }
    return new THREE.Vector3(
      Number.isFinite(input.x) ? input.x : fx,
      Number.isFinite(input.y) ? input.y : fy,
      Number.isFinite(input.z) ? input.z : fz
    );
  }
  return new THREE.Vector3(fx, fy, fz);
}

let cachedFallbackWhiteTex = null;
let cachedFallbackFlatNormalTex = null;
let cachedFallbackRoughTex = null;
let cachedFallbackBlackTex = null;

function createSolidDataTexture(r, g, b, a = 255, isColor = false) {
  const data = new Uint8Array([r, g, b, a]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function getFallbackTextures() {
  if (!cachedFallbackWhiteTex) {
    cachedFallbackWhiteTex = createSolidDataTexture(180, 180, 180, 255, true);
    cachedFallbackFlatNormalTex = createSolidDataTexture(128, 128, 255, 255, false);
    cachedFallbackRoughTex = createSolidDataTexture(168, 168, 168, 255, false);
    cachedFallbackBlackTex = createSolidDataTexture(14, 26, 36, 255, false);
  }
  return {
    albedo: cachedFallbackWhiteTex,
    normal: cachedFallbackFlatNormalTex,
    roughness: cachedFallbackRoughTex,
    black: cachedFallbackBlackTex,
  };
}

// =========================================================================
// 1. Seeded 2D Gradient Perlin Noise & fBm (REQ-05)
// =========================================================================
const PERLIN_GRAD_X = new Float32Array(16);
const PERLIN_GRAD_Z = new Float32Array(16);
for (let i = 0; i < 16; i += 1) {
  const a = (i / 16) * Math.PI * 2;
  PERLIN_GRAD_X[i] = Math.cos(a);
  PERLIN_GRAD_Z[i] = Math.sin(a);
}

export class PerlinNoise2D {
  constructor(seed = 1337) {
    this.seed = seed >>> 0;
    const perm = new Uint8Array(512);
    const base = new Uint8Array(256);
    for (let i = 0; i < 256; i += 1) base[i] = i;
    const rand = mulberry32(this.seed);
    for (let i = 255; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = base[i];
      base[i] = base[j];
      base[j] = tmp;
    }
    for (let i = 0; i < 512; i += 1) {
      perm[i] = base[i & 255];
    }
    this._perm = perm;
  }

  noise2D(x, z) {
    const p = this._perm;
    const xi = Math.floor(x);
    const zi = Math.floor(z);
    const xf = x - xi;
    const zf = z - zi;

    const X = xi & 255;
    const Z = zi & 255;

    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
    const v = zf * zf * zf * (zf * (zf * 6 - 15) + 10);

    const pX = p[X];
    const pX1 = p[X + 1];
    const aa = p[pX + Z] & 15;
    const ab = p[pX + Z + 1] & 15;
    const ba = p[pX1 + Z] & 15;
    const bb = p[pX1 + Z + 1] & 15;

    const gAA = PERLIN_GRAD_X[aa] * xf + PERLIN_GRAD_Z[aa] * zf;
    const gBA = PERLIN_GRAD_X[ba] * (xf - 1) + PERLIN_GRAD_Z[ba] * zf;
    const gAB = PERLIN_GRAD_X[ab] * xf + PERLIN_GRAD_Z[ab] * (zf - 1);
    const gBB = PERLIN_GRAD_X[bb] * (xf - 1) + PERLIN_GRAD_Z[bb] * (zf - 1);

    const x1 = gAA + (gBA - gAA) * u;
    const x2 = gAB + (gBB - gAB) * u;
    const val = (x1 + (x2 - x1) * v) * SQRT2;
    return clamp(val, -1, 1);
  }

  fbm2D(x, z, octaves = 4, lacunarity = 2.0, gain = 0.5) {
    let sum = 0;
    let norm = 0;
    let amp = 1;
    let freq = 1;
    const count = Math.max(1, octaves | 0);
    for (let i = 0; i < count; i += 1) {
      sum += amp * this.noise2D(x * freq, z * freq);
      norm += amp;
      freq *= lacunarity;
      amp *= gain;
    }
    return norm > 0 ? sum / norm : 0;
  }

  ridge2D(x, z, octaves = 4, lacunarity = 2.0, gain = 0.5) {
    let sum = 0;
    let norm = 0;
    let amp = 1;
    let freq = 1;
    const count = Math.max(1, octaves | 0);
    for (let i = 0; i < count; i += 1) {
      const n = 1 - Math.abs(this.noise2D(x * freq, z * freq));
      sum += amp * n * n;
      norm += amp;
      freq *= lacunarity;
      amp *= gain;
    }
    return norm > 0 ? sum / norm : 0;
  }
}

// =========================================================================
// 2. Smooth World-Space Winding 3D SplineRoad (REQ-06)
// =========================================================================
function catmullRom1D(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

export class SplineRoad {
  constructor(opts = {}) {
    this.seed = (opts.seed !== undefined ? opts.seed : 2026) >>> 0;
    this.width = opts.width !== undefined ? opts.width : 10.5;
    this.halfWidth = this.width * 0.5;
    this.curveAmp = opts.curveAmp !== undefined ? opts.curveAmp : 1.0;
    this.elevAmp = opts.elevAmp !== undefined ? opts.elevAmp : 1.0;
    this.searchRadius = opts.searchRadius !== undefined ? opts.searchRadius : 64;
    this.closed = Boolean(opts.closed);
    this._xFn = typeof opts.xFn === 'function' ? opts.xFn : null;
    this._yFn = typeof opts.yFn === 'function' ? opts.yFn : null;
    this._zFn = typeof opts.zFn === 'function' ? opts.zFn : null;
    this._eps = opts.derivativeStep || 0.2;

    const rand = mulberry32(this.seed);
    this._p1 = opts.phase1 !== undefined ? opts.phase1 : rand() * Math.PI * 2;
    this._p2 = opts.phase2 !== undefined ? opts.phase2 : rand() * Math.PI * 2;
    this._p3 = opts.phase3 !== undefined ? opts.phase3 : rand() * Math.PI * 2;
    this._py1 = rand() * Math.PI * 2;
    this._py2 = rand() * Math.PI * 2;
    this._originX = 0;
    this._originY = 0;

    this._points = null;
    this._arcDist = null;
    this._totalLength = Infinity;
    this._posScratch = { x: 0, y: 0, z: 0 };
    this._posPrev = { x: 0, y: 0, z: 0 };
    this._posNext = { x: 0, y: 0, z: 0 };
    this._sampleScratch = {
      x: 0,
      y: 0,
      z: 0,
      tx: 0,
      ty: 0,
      tz: -1,
      rx: 1,
      rz: 0,
      yaw: 0,
      slope: 0,
      curvature: 0,
    };

    if (Array.isArray(opts.points) && opts.points.length >= 2) {
      this._initControlPoints(opts.points, opts.lutSamplesPerSeg || 24);
    } else if (!this._xFn && !this._yFn && opts.startAtOrigin !== false) {
      this._originX = this._evalProceduralX(0);
      this._originY = this._evalProceduralY(0);
    }
  }

  _initControlPoints(rawPoints, samplesPerSeg) {
    const pts = rawPoints.map((pt) =>
      Array.isArray(pt)
        ? { x: Number(pt[0]) || 0, y: Number(pt[1]) || 0, z: Number(pt[2]) || 0 }
        : { x: Number(pt.x) || 0, y: Number(pt.y) || 0, z: Number(pt.z) || 0 }
    );
    this._points = pts;
    const segCount = this.closed ? pts.length : pts.length - 1;
    const totalSamples = segCount * samplesPerSeg + 1;
    const arc = new Float64Array(totalSamples);
    this._lutSegs = segCount;
    this._lutSamplesPerSeg = samplesPerSeg;

    let acc = 0;
    let prevX = pts[0].x;
    let prevY = pts[0].y;
    let prevZ = pts[0].z;
    arc[0] = 0;

    for (let i = 1; i < totalSamples; i += 1) {
      const u = i / samplesPerSeg;
      this._evalSplineParam(u, this._posScratch);
      acc += Math.hypot(
        this._posScratch.x - prevX,
        this._posScratch.y - prevY,
        this._posScratch.z - prevZ
      );
      arc[i] = acc;
      prevX = this._posScratch.x;
      prevY = this._posScratch.y;
      prevZ = this._posScratch.z;
    }
    this._arcDist = arc;
    this._totalLength = acc;
  }

  _evalSplineParam(u, out) {
    const pts = this._points;
    const n = pts.length;
    const segCount = this._lutSegs;
    let clampedU = u;
    if (this.closed) {
      clampedU = ((u % segCount) + segCount) % segCount;
    } else {
      clampedU = clamp(u, 0, segCount);
    }
    const seg = Math.min(segCount - 1, Math.floor(clampedU));
    const t = clampedU - seg;

    const getPt = (idx) => {
      if (this.closed) return pts[((idx % n) + n) % n];
      return pts[clamp(idx, 0, n - 1)];
    };
    const p0 = getPt(seg - 1);
    const p1 = getPt(seg);
    const p2 = getPt(seg + 1);
    const p3 = getPt(seg + 2);

    out.x = catmullRom1D(p0.x, p1.x, p2.x, p3.x, t);
    out.y = catmullRom1D(p0.y, p1.y, p2.y, p3.y, t);
    out.z = catmullRom1D(p0.z, p1.z, p2.z, p3.z, t);
    return out;
  }

  _distToParam(dist) {
    const arc = this._arcDist;
    const total = this._totalLength;
    if (total <= 1e-6) return 0;
    let d = dist;
    if (this.closed) {
      d = ((d % total) + total) % total;
    } else {
      d = clamp(d, 0, total);
    }
    let lo = 0;
    let hi = arc.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (arc[mid] <= d) lo = mid;
      else hi = mid;
    }
    const span = arc[hi] - arc[lo];
    const frac = span > 1e-9 ? (d - arc[lo]) / span : 0;
    return (lo + frac) / this._lutSamplesPerSeg;
  }

  _evalProceduralX(d) {
    const a = this.curveAmp;
    return (
      (Math.sin(d * 0.0108 + this._p1) * 16.5 +
        Math.sin(d * 0.0255 + this._p2) * 6.8 +
        Math.cos(d * 0.0051 + this._p3) * 10.5) *
      a
    );
  }

  _evalProceduralY(d) {
    const e = this.elevAmp;
    return (
      (Math.sin(d * 0.0155 + this._py1) * 1.9 +
        Math.cos(d * 0.034 + this._py2) * 0.72 +
        Math.sin(d * 0.0044) * 3.1) *
      e
    );
  }

  _evalPosition(dist, out) {
    if (this._points) {
      return this._evalSplineParam(this._distToParam(dist), out);
    }
    out.x = this._xFn ? this._xFn(dist) : this._evalProceduralX(dist) - this._originX;
    out.y = this._yFn ? this._yFn(dist) : this._evalProceduralY(dist) - this._originY;
    out.z = this._zFn ? this._zFn(dist) : -dist;
    return out;
  }

  sampleAt(dist, out = null) {
    const res = out || {
      x: 0,
      y: 0,
      z: 0,
      tx: 0,
      ty: 0,
      tz: -1,
      rx: 1,
      rz: 0,
      yaw: 0,
      slope: 0,
      curvature: 0,
    };

    const h = this._eps;
    const pC = this._evalPosition(dist, this._posScratch);
    const pP = this._evalPosition(dist - h, this._posPrev);
    const pN = this._evalPosition(dist + h, this._posNext);

    const inv2h = 0.5 / h;
    const invH2 = 1 / (h * h);

    const dx = (pN.x - pP.x) * inv2h;
    const dy = (pN.y - pP.y) * inv2h;
    const dz = (pN.z - pP.z) * inv2h;

    const ddx = (pN.x - 2 * pC.x + pP.x) * invH2;
    const ddz = (pN.z - 2 * pC.z + pP.z) * invH2;

    const horizLen = Math.hypot(dx, dz) || 1e-6;
    const tx = dx / horizLen;
    const tz = dz / horizLen;

    const slope = dy / horizLen;
    const ty = slope / Math.hypot(1, slope);

    // Right vector = forward(tx, 0, tz) x up(0, 1, 0) = (-tz, 0, tx)
    const rx = -tz;
    const rz = tx;

    // Heading in Three.js Y-up (-Z forward): car forward (-sin(yaw), -cos(yaw)) === (tx, tz)
    const yaw = Math.atan2(-tx, -tz);

    // Signed horizontal curvature kappa = (x' z'' - z' x'') / (x'^2 + z'^2)^(3/2)
    // Positive when curving right (+right), negative when curving left (-right)
    const curvature = (dx * ddz - dz * ddx) / (horizLen * horizLen * horizLen);

    res.x = pC.x;
    res.y = pC.y;
    res.z = pC.z;
    res.tx = tx;
    res.ty = ty;
    res.tz = tz;
    res.rx = rx;
    res.rz = rz;
    res.yaw = yaw;
    res.slope = slope;
    res.curvature = curvature;
    return res;
  }

  _distSqXZ(d, wx, wz) {
    const p = this._evalPosition(d, this._posScratch);
    const dx = p.x - wx;
    const dz = p.z - wz;
    return dx * dx + dz * dz;
  }

  nearestSample(wx, wz, hintDist = undefined, out = null) {
    const center = Number.isFinite(hintDist)
      ? hintDist
      : this._points
      ? 0
      : -wz;

    let halfWin = this.searchRadius;
    if (this._points && !this.closed && Number.isFinite(this._totalLength)) {
      halfWin = Math.min(halfWin, this._totalLength * 0.5 + 4);
    }

    const step = 2.5;
    let bestD = center;
    let bestD2 = this._distSqXZ(center, wx, wz);

    let loWin = center - halfWin;
    let hiWin = center + halfWin;
    if (this._points && !this.closed) {
      loWin = Math.max(0, loWin);
      hiWin = Math.min(this._totalLength, hiWin);
    }

    for (let d = loWin; d <= hiWin + 1e-6; d += step) {
      const d2 = this._distSqXZ(d, wx, wz);
      if (d2 < bestD2) {
        bestD2 = d2;
        bestD = d;
      }
    }

    // If coarse minimum hit a window edge, expand search once to handle stale hints
    if (
      (!this._points || this.closed) &&
      (Math.abs(bestD - loWin) <= step * 1.1 || Math.abs(bestD - hiWin) <= step * 1.1)
    ) {
      const expHalf = halfWin * 3;
      const expStep = 5.0;
      for (let d = center - expHalf; d <= center + expHalf; d += expStep) {
        const d2 = this._distSqXZ(d, wx, wz);
        if (d2 < bestD2) {
          bestD2 = d2;
          bestD = d;
        }
      }
    }

    // Golden-section search on local bracket [a, b]
    let a = bestD - step * 1.5;
    let b = bestD + step * 1.5;
    if (this._points && !this.closed) {
      a = Math.max(0, a);
      b = Math.min(this._totalLength, b);
    }

    let c = b - INV_PHI * (b - a);
    let d = a + INV_PHI * (b - a);
    let fc = this._distSqXZ(c, wx, wz);
    let fd = this._distSqXZ(d, wx, wz);

    for (let iter = 0; iter < 14; iter += 1) {
      if (fc < fd) {
        b = d;
        d = c;
        fd = fc;
        c = b - INV_PHI * (b - a);
        fc = this._distSqXZ(c, wx, wz);
      } else {
        a = c;
        c = d;
        fc = fd;
        d = a + INV_PHI * (b - a);
        fd = this._distSqXZ(d, wx, wz);
      }
    }

    let best = 0.5 * (a + b);
    let bestErr = this._distSqXZ(best, wx, wz);

    // 2 safeguarded Newton refinement steps on g(s) = (p(s) - w) . p'(s) = 0
    const h = 0.08;
    const inv2h = 0.5 / h;
    const invH2 = 1 / (h * h);
    for (let iter = 0; iter < 2; iter += 1) {
      const pC = this._evalPosition(best, this._posScratch);
      const pP = this._evalPosition(best - h, this._posPrev);
      const pN = this._evalPosition(best + h, this._posNext);
      const ex = pC.x - wx;
      const ez = pC.z - wz;
      const dx = (pN.x - pP.x) * inv2h;
      const dz = (pN.z - pP.z) * inv2h;
      const ddx = (pN.x - 2 * pC.x + pP.x) * invH2;
      const ddz = (pN.z - 2 * pC.z + pP.z) * invH2;

      const grad = ex * dx + ez * dz;
      const hess = dx * dx + dz * dz + ex * ddx + ez * ddz;
      if (hess > 1e-6) {
        let cand = best - grad / hess;
        if (this._points && !this.closed) cand = clamp(cand, 0, this._totalLength);
        const candErr = this._distSqXZ(cand, wx, wz);
        if (candErr < bestErr) {
          best = cand;
          bestErr = candErr;
        }
      }
    }

    const res = out || {
      dist: 0,
      lateral: 0,
      x: 0,
      y: 0,
      z: 0,
      tx: 0,
      ty: 0,
      tz: -1,
      rx: 1,
      rz: 0,
      yaw: 0,
      slope: 0,
      curvature: 0,
    };

    this.sampleAt(best, res);
    res.dist = best;
    res.lateral = (wx - res.x) * res.rx + (wz - res.z) * res.rz;
    return res;
  }
}

// =========================================================================
// 3. Deterministic Seeded Bridson Poisson-Disk 2D Scatter (REQ-04)
// =========================================================================
export class PoissonDisk2D {
  constructor(opts = {}) {
    this.minX = opts.minX !== undefined ? opts.minX : -50;
    this.maxX = opts.maxX !== undefined ? opts.maxX : 50;
    this.minZ = opts.minZ !== undefined ? opts.minZ : -50;
    this.maxZ = opts.maxZ !== undefined ? opts.maxZ : 50;
    this.minDist = opts.minDist !== undefined ? opts.minDist : 4.0;
    this.seed = (opts.seed !== undefined ? opts.seed : 7331) >>> 0;
    this.maxAttempts = opts.maxAttempts !== undefined ? opts.maxAttempts : 24;
    this.maxPoints = opts.maxPoints !== undefined ? opts.maxPoints : 4096;
    this.filterFn = typeof opts.filterFn === 'function' ? opts.filterFn : null;
  }

  static sample(opts = {}) {
    return new PoissonDisk2D(opts).generate();
  }

  generate(overrideOpts = null) {
    const cfg = overrideOpts || this;
    const minX = cfg.minX !== undefined ? cfg.minX : this.minX;
    const maxX = cfg.maxX !== undefined ? cfg.maxX : this.maxX;
    const minZ = cfg.minZ !== undefined ? cfg.minZ : this.minZ;
    const maxZ = cfg.maxZ !== undefined ? cfg.maxZ : this.maxZ;
    const minDist = cfg.minDist !== undefined ? cfg.minDist : this.minDist;
    const seed = (cfg.seed !== undefined ? cfg.seed : this.seed) >>> 0;
    const k = Math.max(4, (cfg.maxAttempts !== undefined ? cfg.maxAttempts : this.maxAttempts) | 0);
    const maxPts = Math.max(1, (cfg.maxPoints !== undefined ? cfg.maxPoints : this.maxPoints) | 0);
    const filterFn = cfg.filterFn !== undefined ? cfg.filterFn : this.filterFn;
    const out = Array.isArray(cfg.out) ? cfg.out : [];
    out.length = 0;

    const width = maxX - minX;
    const depth = maxZ - minZ;
    if (!(width > 0 && depth > 0 && minDist > 0)) return out;

    const cellSize = minDist / SQRT2;
    const cols = Math.max(1, Math.ceil(width / cellSize));
    const rows = Math.max(1, Math.ceil(depth / cellSize));
    const totalCells = cols * rows;
    const grid = new Int32Array(totalCells);
    grid.fill(-1);

    const minDistSq = minDist * minDist;
    const rand = mulberry32(seed);

    const cap = Math.min(maxPts, totalCells + 16);
    const px = new Float32Array(cap);
    const pz = new Float32Array(cap);
    const active = new Int32Array(cap);
    let count = 0;
    let activeCount = 0;

    const fits = (x, z) => {
      if (x < minX || x > maxX || z < minZ || z > maxZ) return false;
      const cx = Math.min(cols - 1, Math.floor((x - minX) / cellSize));
      const cz = Math.min(rows - 1, Math.floor((z - minZ) / cellSize));
      const x0 = Math.max(0, cx - 2);
      const x1 = Math.min(cols - 1, cx + 2);
      const z0 = Math.max(0, cz - 2);
      const z1 = Math.min(rows - 1, cz + 2);
      for (let gz = z0; gz <= z1; gz += 1) {
        const rowOff = gz * cols;
        for (let gx = x0; gx <= x1; gx += 1) {
          const idx = grid[rowOff + gx];
          if (idx !== -1) {
            const dx = px[idx] - x;
            const dz = pz[idx] - z;
            if (dx * dx + dz * dz < minDistSq) return false;
          }
        }
      }
      if (filterFn && !filterFn(x, z)) return false;
      return true;
    };

    const insertPoint = (x, z) => {
      const id = count;
      px[id] = x;
      pz[id] = z;
      const cx = Math.min(cols - 1, Math.floor((x - minX) / cellSize));
      const cz = Math.min(rows - 1, Math.floor((z - minZ) / cellSize));
      grid[cz * cols + cx] = id;
      active[activeCount] = id;
      activeCount += 1;
      count += 1;
      out.push({ x, z });
    };

    const runBridson = () => {
      while (activeCount > 0 && count < maxPts) {
        const pick = Math.floor(rand() * activeCount);
        const idx = active[pick];
        const bx = px[idx];
        const bz = pz[idx];
        let placed = false;
        for (let attempt = 0; attempt < k; attempt += 1) {
          const ang = rand() * Math.PI * 2;
          const rad = minDist * (1 + rand());
          const cx = bx + Math.cos(ang) * rad;
          const cz = bz + Math.sin(ang) * rad;
          if (fits(cx, cz)) {
            insertPoint(cx, cz);
            placed = true;
            break;
          }
        }
        if (!placed) {
          activeCount -= 1;
          active[pick] = active[activeCount];
        }
      }
    };

    // Multi-seed Bridson pass so disconnected valid regions (e.g. both sides of a road)
    // are always populated cleanly without leaving one side empty.
    const stride = totalCells > 1 ? 1 + (Math.floor(rand() * (totalCells - 1)) | 1) : 1;
    let coprimeStride = stride;
    while (coprimeStride > 1 && totalCells % coprimeStride === 0) coprimeStride += 1;
    if (coprimeStride >= totalCells) coprimeStride = 1;

    const startCell = Math.floor(rand() * totalCells);
    const maxSeedProbes = Math.min(totalCells, Math.max(64, Math.ceil(totalCells * 0.5)));

    for (let probe = 0; probe < maxSeedProbes && count < maxPts; probe += 1) {
      const cellIdx = (startCell + probe * coprimeStride) % totalCells;
      if (grid[cellIdx] !== -1) continue;
      const gx = cellIdx % cols;
      const gz = Math.floor(cellIdx / cols);
      const sx = minX + (gx + rand()) * cellSize;
      const sz = minZ + (gz + rand()) * cellSize;
      if (fits(sx, sz)) {
        insertPoint(sx, sz);
        runBridson();
      }
    }

    return out;
  }
}

// =========================================================================
// 4. Procedural Terrain Layer PBR Textures & Splat-Mapping Material (REQ-07..09)
// =========================================================================
function buildTerrainCanvasSet(kind, size = 256) {
  if (typeof document === 'undefined') {
    const fb = getFallbackTextures();
    return { map: fb.albedo, normalMap: fb.normal, roughnessMap: fb.roughness };
  }
  if (kind === 'mud') {
    return createProceduralPBR('mud-trail', size, 1, 1);
  }
  const albedo = document.createElement('canvas');
  const height = document.createElement('canvas');
  const rough = document.createElement('canvas');
  albedo.width = height.width = rough.width = size;
  albedo.height = height.height = rough.height = size;
  const actx = albedo.getContext('2d');
  const hctx = height.getContext('2d');
  const rctx = rough.getContext('2d');
  const rand = mulberry32(kind === 'grass' ? 5109 : 8821);

  if (kind === 'grass') {
    actx.fillStyle = '#1f341b';
    actx.fillRect(0, 0, size, size);
    hctx.fillStyle = '#7e7e7e';
    hctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#c4c4c4';
    rctx.fillRect(0, 0, size, size);

    for (let i = 0; i < size * 14; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const w = 1.5 + rand() * 3.5;
      const h = 3 + rand() * 8;
      const g = Math.floor(42 + rand() * 44);
      const r = Math.floor(20 + rand() * 26);
      const b = Math.floor(14 + rand() * 18);
      actx.fillStyle = `rgb(${r},${g},${b})`;
      actx.fillRect(x, y, w, h);
      const hv = Math.floor(82 + rand() * 110);
      hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hctx.fillRect(x, y, w, h);
    }
    for (let p = 0; p < 24; p += 1) {
      const px = rand() * size;
      const py = rand() * size;
      const rad = 10 + rand() * 24;
      const grad = actx.createRadialGradient(px, py, 2, px, py, rad);
      grad.addColorStop(0, 'rgba(38,66,28,0.45)');
      grad.addColorStop(1, 'rgba(38,66,28,0)');
      actx.fillStyle = grad;
      actx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
      rctx.fillStyle = 'rgba(84,84,84,0.35)';
      rctx.fillRect(px - rad * 0.5, py - rad * 0.5, rad, rad);
    }
  } else {
    // Exposed wet cliff rock
    actx.fillStyle = '#2d333b';
    actx.fillRect(0, 0, size, size);
    hctx.fillStyle = '#808080';
    hctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#787878';
    rctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 68; i += 1) {
      const y = rand() * size;
      const h = 4 + rand() * 16;
      const v = Math.floor(38 + rand() * 44);
      actx.fillStyle = `rgba(${v},${v + 4},${v + 10},0.65)`;
      actx.fillRect(0, y, size, h);
      const hv = Math.floor(52 + rand() * 155);
      hctx.fillStyle = `rgba(${hv},${hv},${hv},0.72)`;
      hctx.fillRect(0, y, size, h);
    }
    actx.strokeStyle = 'rgba(12,15,20,0.75)';
    hctx.strokeStyle = '#1a1a1a';
    actx.lineWidth = 1.6;
    hctx.lineWidth = 2.4;
    for (let c = 0; c < 18; c += 1) {
      let cx = rand() * size;
      let cy = rand() * size;
      actx.beginPath();
      hctx.beginPath();
      actx.moveTo(cx, cy);
      hctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s += 1) {
        cx += (rand() - 0.5) * 44;
        cy += (rand() - 0.2) * 28;
        actx.lineTo(cx, cy);
        hctx.lineTo(cx, cy);
      }
      actx.stroke();
      hctx.stroke();
    }
    // Wet cliff streaks
    for (let s = 0; s < 14; s += 1) {
      const sx = rand() * size;
      rctx.fillStyle = 'rgba(26,26,26,0.62)';
      rctx.fillRect(sx, 0, 5 + rand() * 12, size);
    }
  }

  // Sobel height-to-normal conversion
  const hdata = hctx.getImageData(0, 0, size, size).data;
  const nCanvas = document.createElement('canvas');
  nCanvas.width = nCanvas.height = size;
  const nctx = nCanvas.getContext('2d');
  const nImg = nctx.createImageData(size, size);
  const dst = nImg.data;
  const strength = kind === 'rock' ? 3.2 : 2.1;
  const sampleH = (x, y) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return hdata[(wy * size + wx) * 4] / 255;
  };
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const idx = (y * size + x) * 4;
      dst[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  nctx.putImageData(nImg, 0, 0);

  const wrap = (el, isColor) => {
    const tex = new THREE.CanvasTexture(el);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: wrap(albedo, true),
    normalMap: wrap(nCanvas, false),
    roughnessMap: wrap(rough, false),
  };
}

export function createTerrainLayerTextures(size = 256) {
  return {
    mud: buildTerrainCanvasSet('mud', size),
    grass: buildTerrainCanvasSet('grass', size),
    rock: buildTerrainCanvasSet('rock', size),
  };
}

export function createSplatTerrainMaterial(textures = {}, opts = {}) {
  const fb = getFallbackTextures();
  const mud = textures.mud || {};
  const grass = textures.grass || {};
  const rock = textures.rock || {};

  const sunDir = cloneVec3Safe(opts.sunDir, 0.42, 0.78, -0.46).normalize();
  const carPos = cloneVec3Safe(opts.carPos, 0, 0, 0);
  const carFwd = cloneVec3Safe(opts.carFwd, 0, 0, -1).normalize();

  const uniforms = {
    uMudMap: { value: mud.map || fb.albedo },
    uMudNormal: { value: mud.normalMap || fb.normal },
    uMudRough: { value: mud.roughnessMap || fb.roughness },

    uGrassMap: { value: grass.map || fb.albedo },
    uGrassNormal: { value: grass.normalMap || fb.normal },
    uGrassRough: { value: grass.roughnessMap || fb.roughness },

    uRockMap: { value: rock.map || fb.albedo },
    uRockNormal: { value: rock.normalMap || fb.normal },
    uRockRough: { value: rock.roughnessMap || fb.roughness },

    uUvScaleMud: { value: opts.uvScaleMud !== undefined ? opts.uvScaleMud : 1.0 },
    uUvScaleGrass: { value: opts.uvScaleGrass !== undefined ? opts.uvScaleGrass : 0.14 },
    uUvScaleRock: { value: opts.uvScaleRock !== undefined ? opts.uvScaleRock : 0.11 },
    uNormalStrength: { value: opts.normalStrength !== undefined ? opts.normalStrength : 1.0 },
    uRockSlopeStart: { value: opts.rockSlopeStart !== undefined ? opts.rockSlopeStart : 0.22 },
    uRockSlopeEnd: { value: opts.rockSlopeEnd !== undefined ? opts.rockSlopeEnd : 0.56 },
    uRockHeightStart: { value: opts.rockHeightStart !== undefined ? opts.rockHeightStart : 8.5 },
    uRockHeightEnd: { value: opts.rockHeightEnd !== undefined ? opts.rockHeightEnd : 21.0 },

    uSunDir: { value: sunDir },
    uSunColor: { value: cloneColorSafe(opts.sunColor, 0xbcdff0) },
    uSunIntensity: { value: opts.sunIntensity !== undefined ? opts.sunIntensity : 1.15 },
    uHemiSkyColor: { value: cloneColorSafe(opts.hemiSkyColor, 0x6ca4ba) },
    uHemiGroundColor: { value: cloneColorSafe(opts.hemiGroundColor, 0x16241a) },
    uHemiIntensity: { value: opts.hemiIntensity !== undefined ? opts.hemiIntensity : 0.92 },

    uCarPos: { value: carPos },
    uCarFwd: { value: carFwd },
    uHeadlightOn: { value: opts.headlightOn !== undefined ? Number(opts.headlightOn) : 1.0 },
    uHeadlightColor: { value: cloneColorSafe(opts.headlightColor, 0xfff0cc) },
    uHeadlightRange: { value: opts.headlightRange !== undefined ? opts.headlightRange : 46.0 },
    uHeadlightCone: { value: opts.headlightCone !== undefined ? opts.headlightCone : 0.68 },
    uTailColor: { value: cloneColorSafe(opts.tailColor, 0xff2238) },
    uBrakeBoost: { value: 0.0 },

    uFogColor: { value: cloneColorSafe(opts.fogColor, 0x0e1d24) },
    uFogDensity: { value: opts.fogDensity !== undefined ? opts.fogDensity : 0.0155 },

    uPbrOn: { value: opts.pbrOn !== undefined ? Number(opts.pbrOn) : 1.0 },
    uSplatOn: { value: opts.splatOn !== undefined ? Number(opts.splatOn) : 1.0 },
    uBloomOn: { value: opts.bloomOn !== undefined ? Number(opts.bloomOn) : 1.0 },
    uTime: { value: 0.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute float aRoadMask;
      attribute vec3 color;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      varying float vRoadMask;
      varying float vMudRut;
      varying float vWetness;

      void main() {
        vUv = uv;
        vRoadMask = max(aRoadMask, color.r);
        vMudRut = color.g;
        vWetness = color.b;

        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMudMap;
      uniform sampler2D uMudNormal;
      uniform sampler2D uMudRough;

      uniform sampler2D uGrassMap;
      uniform sampler2D uGrassNormal;
      uniform sampler2D uGrassRough;

      uniform sampler2D uRockMap;
      uniform sampler2D uRockNormal;
      uniform sampler2D uRockRough;

      uniform float uUvScaleMud;
      uniform float uUvScaleGrass;
      uniform float uUvScaleRock;
      uniform float uNormalStrength;
      uniform float uRockSlopeStart;
      uniform float uRockSlopeEnd;
      uniform float uRockHeightStart;
      uniform float uRockHeightEnd;

      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunIntensity;
      uniform vec3 uHemiSkyColor;
      uniform vec3 uHemiGroundColor;
      uniform float uHemiIntensity;

      uniform vec3 uCarPos;
      uniform vec3 uCarFwd;
      uniform float uHeadlightOn;
      uniform vec3 uHeadlightColor;
      uniform float uHeadlightRange;
      uniform float uHeadlightCone;
      uniform vec3 uTailColor;
      uniform float uBrakeBoost;

      uniform vec3 uFogColor;
      uniform float uFogDensity;

      uniform float uPbrOn;
      uniform float uSplatOn;
      uniform float uBloomOn;
      uniform float uTime;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      varying float vRoadMask;
      varying float vMudRut;
      varying float vWetness;

      float ggxSpec(vec3 N, vec3 V, vec3 L, float rough) {
        vec3 H = normalize(V + L);
        float ndh = max(dot(N, H), 0.0);
        float ndl = max(dot(N, L), 0.0);
        float ndv = max(dot(N, V), 0.001);
        float a = max(0.08, rough * rough);
        float a2 = a * a;
        float denom = ndh * ndh * (a2 - 1.0) + 1.0;
        float D = a2 / (3.14159265 * denom * denom + 0.0001);
        float F = 0.04 + 0.96 * pow(max(0.0001, 1.0 - max(dot(H, V), 0.0)), 5.0);
        float k = (rough + 1.0) * (rough + 1.0) * 0.125;
        float G = (ndv / (ndv * (1.0 - k) + k)) * (ndl / (ndl * (1.0 - k) + k));
        return min(1.6, (D * F * G) / (4.0 * ndv * ndl + 0.001));
      }

      void main() {
        vec3 geoN = normalize(vWorldNormal);
        float slope = 1.0 - clamp(geoN.y, 0.0, 1.0);

        float rockSlope = smoothstep(uRockSlopeStart, uRockSlopeEnd, slope);
        float rockHeight = smoothstep(uRockHeightStart, uRockHeightEnd, vWorldPos.y) * 0.78;
        float rockMask = clamp(max(rockSlope, rockHeight), 0.0, 1.0);
        float mudMask = clamp(vRoadMask, 0.0, 1.0);

        float wMud = mudMask;
        float wRock = (1.0 - mudMask) * rockMask;
        float wGrass = (1.0 - mudMask) * (1.0 - rockMask);

        vec2 mudUv = vec2(clamp(vUv.x, 0.02, 0.98), vUv.y * uUvScaleMud);
        vec2 grassUv = vWorldPos.xz * uUvScaleGrass;

        // Triplanar world-space weights for steep cliff rock (eliminates X/Z slope stretching)
        vec3 triW = abs(geoN);
        triW = max(triW - 0.12, 0.001);
        triW = triW * triW;
        triW /= (triW.x + triW.y + triW.z);
        vec2 rockUvX = vWorldPos.zy * uUvScaleRock;
        vec2 rockUvY = vWorldPos.xz * uUvScaleRock;
        vec2 rockUvZ = vWorldPos.xy * uUvScaleRock;

        vec3 albedo;
        vec3 tangentN = vec3(0.0, 0.0, 1.0);
        float rough = 0.86;

        if (uSplatOn > 0.5) {
          vec3 mudCol = texture2D(uMudMap, mudUv).rgb;
          vec3 grassCol = texture2D(uGrassMap, grassUv).rgb;
          vec3 rockCol = texture2D(uRockMap, rockUvX).rgb * triW.x
                       + texture2D(uRockMap, rockUvY).rgb * triW.y
                       + texture2D(uRockMap, rockUvZ).rgb * triW.z;

          // Darken flooded wheel ruts slightly for tactile depth
          mudCol *= mix(1.0, 0.62, clamp(vMudRut, 0.0, 1.0));
          albedo = mudCol * wMud + grassCol * wGrass + rockCol * wRock;

          if (uPbrOn > 0.5) {
            vec3 nMud = texture2D(uMudNormal, mudUv).xyz * 2.0 - 1.0;
            nMud.xy *= 0.45;
            vec3 nGrass = texture2D(uGrassNormal, grassUv).xyz * 2.0 - 1.0;
            nGrass.xy *= 0.65;
            vec3 nRockX = texture2D(uRockNormal, rockUvX).xyz * 2.0 - 1.0;
            vec3 nRockY = texture2D(uRockNormal, rockUvY).xyz * 2.0 - 1.0;
            vec3 nRockZ = texture2D(uRockNormal, rockUvZ).xyz * 2.0 - 1.0;
            vec3 nRock = normalize(nRockX * triW.x + nRockY * triW.y + nRockZ * triW.z);
            tangentN = normalize(nMud * wMud + nGrass * wGrass + nRock * wRock);

            float rMud = max(0.34, texture2D(uMudRough, mudUv).r);
            float rGrass = max(0.55, texture2D(uGrassRough, grassUv).r);
            float rRock = texture2D(uRockRough, rockUvX).r * triW.x
                        + texture2D(uRockRough, rockUvY).r * triW.y
                        + texture2D(uRockRough, rockUvZ).r * triW.z;
            rRock = max(0.38, rRock);
            rough = rMud * wMud + rGrass * wGrass + rRock * wRock;

            float wet = clamp(vWetness + vMudRut * 0.45 * wMud, 0.0, 1.0);
            rough = clamp(mix(rough, 0.28, wet * 0.48), 0.26, 0.96);
            albedo *= mix(1.0, 0.78, wet * 0.42);
          }
        } else {
          // Flat blocky fallback when Splat Mapping is toggled OFF
          vec3 flatMud = vec3(0.11, 0.075, 0.048);
          vec3 flatGrass = vec3(0.065, 0.12, 0.055);
          albedo = mix(flatGrass, flatMud, step(0.5, mudMask));
          rough = 0.92;
        }

        // Analytical heightfield tangent basis (zero dFdx/dFdy quad artifacts)
        vec3 refAxis = abs(geoN.z) < 0.99 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
        vec3 T = normalize(cross(refAxis, geoN));
        vec3 B = normalize(cross(geoN, T));
        vec3 pertN = normalize(T * (tangentN.x * uNormalStrength) + B * (tangentN.y * uNormalStrength) + geoN * max(0.22, tangentN.z));
        vec3 N = mix(geoN, pertN, uPbrOn * uSplatOn);

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 Lsun = normalize(uSunDir);
        float ndlSun = max(dot(N, Lsun), 0.0);

        // Hemisphere ambient + directional moonlight/sunlight
        float hemiBlend = N.y * 0.5 + 0.5;
        vec3 ambient = mix(uHemiGroundColor, uHemiSkyColor, hemiBlend) * uHemiIntensity;
        vec3 direct = uSunColor * uSunIntensity * ndlSun;
        vec3 spec = vec3(0.0);

        if (uPbrOn > 0.5) {
          float sunSpec = ggxSpec(N, V, Lsun, rough);
          spec += uSunColor * uSunIntensity * sunSpec * ndlSun * (0.22 + uBloomOn * 0.12);

          // Grazing wet-ground sky Fresnel reflection sheen
          float fresnel = pow(max(0.0001, 1.0 - max(dot(N, V), 0.0)), 4.5);
          float sheen = (1.0 - rough) * (1.0 - rough) * fresnel;
          spec += uHemiSkyColor * sheen * (0.18 + vWetness * 0.24);
        }

        // Projected vehicle headlight spotlight cone
        if (uHeadlightOn > 0.5) {
          vec3 lampOrigin = uCarPos + vec3(0.0, 1.05, 0.0) + uCarFwd * 1.65;
          vec3 toFrag = vWorldPos - lampOrigin;
          float dLamp = length(toFrag);
          if (dLamp < uHeadlightRange) {
            vec3 rayDir = toFrag / max(dLamp, 0.001);
            vec3 fwd = normalize(uCarFwd);
            float cosAng = dot(rayDir, fwd);
            float cone = smoothstep(uHeadlightCone, min(0.995, uHeadlightCone + 0.24), cosAng);
            float atten = 1.0 - smoothstep(2.0, uHeadlightRange, dLamp);
            atten = atten * atten;
            vec3 Lhead = -rayDir;
            float ndlHead = max(dot(N, Lhead), 0.12);
            float beamPower = cone * atten * (2.15 + uBloomOn * 0.55);
            direct += uHeadlightColor * beamPower * ndlHead;
            if (uPbrOn > 0.5) {
              float headSpec = ggxSpec(N, V, Lhead, max(0.22, rough));
              spec += uHeadlightColor * beamPower * headSpec * (0.38 + vMudRut * 0.36);
            }
          }

          // Subtle crimson taillight ground spill behind vehicle
          vec3 tailOrigin = uCarPos + vec3(0.0, 0.85, 0.0) - uCarFwd * 2.1;
          vec3 toTail = vWorldPos - tailOrigin;
          float dTail = length(toTail);
          if (dTail < 8.5) {
            float behind = smoothstep(0.15, 0.82, dot(toTail / max(dTail, 0.001), -normalize(uCarFwd)));
            float tailAtten = (1.0 - dTail / 8.5);
            tailAtten *= tailAtten * behind * (0.55 + uBrakeBoost * 0.75) * (0.60 + uBloomOn * 0.40);
            direct += uTailColor * tailAtten * 0.26;
            if (uPbrOn > 0.5) {
              spec += uTailColor * tailAtten * (1.0 - rough) * 0.35;
            }
          }
        }

        vec3 col = albedo * (ambient + direct) + spec;

        // World-space exponential-squared fog
        float camDist = length(cameraPosition - vWorldPos);
        float fogD = camDist * uFogDensity;
        float fogFactor = 1.0 - exp(-fogD * fogD);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    side: THREE.FrontSide,
    vertexColors: false,
  });

  material.syncFog = function syncFog(fog) {
    if (fog && fog.color && fog.color.isColor) {
      uniforms.uFogColor.value.copy(fog.color);
    }
    if (fog && Number.isFinite(fog.density)) {
      uniforms.uFogDensity.value = fog.density;
    }
  };

  return material;
}

const chunkSampleScratch = {
  x: 0,
  y: 0,
  z: 0,
  tx: 0,
  ty: 0,
  tz: -1,
  rx: 1,
  rz: 0,
  yaw: 0,
  slope: 0,
  curvature: 0,
};

function buildDefaultLateralTable(segsX, roadHalfWidth, halfWidth) {
  const cols = segsX + 1;
  const arr = new Float32Array(cols);
  const half = segsX * 0.5;
  for (let c = 0; c < cols; c += 1) {
    const s = (c - half) / half; // -1..1
    const sign = s < 0 ? -1 : 1;
    const mag = Math.abs(s);
    // Higher vertex density on the trail & shoulders, stretching smoothly to outer cliffs
    if (mag <= 0.36) {
      arr[c] = sign * (mag / 0.36) * (roadHalfWidth + 1.4);
    } else {
      const t = (mag - 0.36) / 0.64;
      const eased = t * t * 0.65 + t * 0.35;
      arr[c] = sign * (roadHalfWidth + 1.4 + eased * Math.max(2, halfWidth - roadHalfWidth - 1.4));
    }
  }
  return arr;
}

export function buildSplatChunkGeometry(opts = {}) {
  const startDist = opts.startDist !== undefined ? opts.startDist : 0;
  const chunkLen = opts.chunkLen !== undefined ? opts.chunkLen : 60;
  const road = opts.road || null;
  const roadHalfWidth =
    opts.roadHalfWidth !== undefined ? opts.roadHalfWidth : road ? road.halfWidth : 5.2;
  const halfWidth = opts.halfWidth !== undefined ? opts.halfWidth : Math.max(46, roadHalfWidth * 7);
  const segsZ = Math.max(2, (opts.segsZ !== undefined ? opts.segsZ : 24) | 0);
  const customCols = Array.isArray(opts.lateralOffsets) || opts.lateralOffsets instanceof Float32Array
    ? opts.lateralOffsets
    : null;
  const segsX = customCols ? customCols.length - 1 : Math.max(4, (opts.segsX !== undefined ? opts.segsX : 32) | 0);

  const cols = segsX + 1;
  const rows = segsZ + 1;
  const vertCount = rows * cols;
  const noise = opts.noise || null;
  const heightFn = typeof opts.heightFn === 'function' ? opts.heightFn : null;
  const wetnessFn = typeof opts.wetnessFn === 'function' ? opts.wetnessFn : null;
  const rutProfile = opts.rutProfile !== false;
  const uvRepeatDist = opts.uvRepeatDist || 14.0;

  let geo = opts.geometry || null;
  let latTable = null;

  if (!geo) {
    geo = new THREE.BufferGeometry();
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const roadMask = new Float32Array(vertCount);
    const colors = new Float32Array(vertCount * 3);
    const indices = new (vertCount > 65535 ? Uint32Array : Uint16Array)(segsZ * segsX * 6);

    let ptr = 0;
    for (let r = 0; r < segsZ; r += 1) {
      for (let c = 0; c < segsX; c += 1) {
        const a = r * cols + c;
        const b = a + 1;
        const d = (r + 1) * cols + c;
        const e = d + 1;
        // Winding faces +Y when advancing along -Z (road forward) and +X (right)
        indices[ptr++] = a;
        indices[ptr++] = b;
        indices[ptr++] = d;
        indices[ptr++] = b;
        indices[ptr++] = e;
        indices[ptr++] = d;
      }
    }

    geo.setIndex(new THREE.BufferAttribute(indices, 1));
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setAttribute('aRoadMask', new THREE.BufferAttribute(roadMask, 1));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    latTable = customCols || buildDefaultLateralTable(segsX, roadHalfWidth, halfWidth);
    geo.userData._splatMeta = { rows, cols, segsZ, segsX, latTable };
    geo.boundingBox = new THREE.Box3();
    geo.boundingSphere = new THREE.Sphere();
  } else {
    const meta = geo.userData._splatMeta;
    latTable = customCols || (meta && meta.latTable) || buildDefaultLateralTable(segsX, roadHalfWidth, halfWidth);
  }

  const posAttr = geo.attributes.position;
  const normAttr = geo.attributes.normal;
  const uvAttr = geo.attributes.uv;
  const maskAttr = geo.attributes.aRoadMask;
  const colAttr = geo.attributes.color;

  const posArr = posAttr.array;
  const normArr = normAttr.array;
  const uvArr = uvAttr.array;
  const maskArr = maskAttr.array;
  const colArr = colAttr.array;

  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;

  const rutCenter = roadHalfWidth * 0.46;
  const rutInvSigma2 = 1 / Math.max(0.35, roadHalfWidth * 0.24 * (roadHalfWidth * 0.24));

  for (let r = 0; r < rows; r += 1) {
    const dist = startDist + (r / segsZ) * chunkLen;
    if (road) {
      road.sampleAt(dist, chunkSampleScratch);
    } else {
      chunkSampleScratch.x = 0;
      chunkSampleScratch.y = 0;
      chunkSampleScratch.z = -dist;
      chunkSampleScratch.rx = 1;
      chunkSampleScratch.rz = 0;
      chunkSampleScratch.tx = 0;
      chunkSampleScratch.tz = -1;
      chunkSampleScratch.ty = 0;
      chunkSampleScratch.yaw = 0;
      chunkSampleScratch.slope = 0;
      chunkSampleScratch.curvature = 0;
    }

    const cx = chunkSampleScratch.x;
    const cy = chunkSampleScratch.y;
    const cz = chunkSampleScratch.z;
    const rx = chunkSampleScratch.rx;
    const rz = chunkSampleScratch.rz;
    const vCoord = dist / uvRepeatDist;

    for (let c = 0; c < cols; c += 1) {
      const lat = latTable[c];
      const absLat = Math.abs(lat);
      const wx = cx + rx * lat;
      const wz = cz + rz * lat;

      const rMask = 1 - smoothstep(roadHalfWidth * 0.78, roadHalfWidth * 1.24, absLat);
      const rutL = Math.exp(-((lat + rutCenter) * (lat + rutCenter)) * rutInvSigma2);
      const rutR = Math.exp(-((lat - rutCenter) * (lat - rutCenter)) * rutInvSigma2);
      const mudRut = clamp((rutL + rutR) * rMask, 0, 1);

      let wy;
      if (heightFn) {
        wy = heightFn(wx, wz, chunkSampleScratch, lat, rMask);
      } else {
        const offRoad = smoothstep(roadHalfWidth * 0.92, roadHalfWidth * 2.5, absLat);
        const nVal = noise
          ? noise.fbm2D(wx * 0.022, wz * 0.022, 4, 2.05, 0.5) * 10.5 +
            noise.ridge2D(wx * 0.011, wz * 0.011, 3, 2.1, 0.48) * 13.5
          : Math.sin(wx * 0.07) * Math.cos(wz * 0.05) * 5.2 + Math.abs(lat) * 0.24;
        const shoulderLip = smoothstep(roadHalfWidth * 0.75, roadHalfWidth * 1.15, absLat) * (1 - offRoad) * 0.28;
        const rutDip = rutProfile ? -mudRut * 0.13 + rMask * 0.035 : 0;
        const sideSlope = offRoad * (1.2 + Math.max(0, absLat - roadHalfWidth) * 0.18 + nVal);
        wy = cy + rutDip + shoulderLip + sideSlope;
      }

      const wet = wetnessFn
        ? clamp(wetnessFn(wx, wz, lat, rMask), 0, 1)
        : clamp(rMask * 0.65 + mudRut * 0.35 + (noise ? Math.max(0, noise.noise2D(wx * 0.08, wz * 0.08)) * 0.22 : 0.1), 0, 1);

      const idx = r * cols + c;
      const p3 = idx * 3;
      const u2 = idx * 2;

      posArr[p3] = wx;
      posArr[p3 + 1] = wy;
      posArr[p3 + 2] = wz;

      uvArr[u2] = lat / (roadHalfWidth * 2) + 0.5;
      uvArr[u2 + 1] = vCoord;

      maskArr[idx] = rMask;
      colArr[p3] = rMask;
      colArr[p3 + 1] = mudRut;
      colArr[p3 + 2] = wet;

      if (wx < minX) minX = wx;
      if (wy < minY) minY = wy;
      if (wz < minZ) minZ = wz;
      if (wx > maxX) maxX = wx;
      if (wy > maxY) maxY = wy;
      if (wz > maxZ) maxZ = wz;
    }
  }

  // Fast in-place smooth grid vertex normals (zero allocations)
  for (let r = 0; r < rows; r += 1) {
    const r0 = r > 0 ? r - 1 : 0;
    const r1 = r < rows - 1 ? r + 1 : rows - 1;
    for (let c = 0; c < cols; c += 1) {
      const c0 = c > 0 ? c - 1 : 0;
      const c1 = c < cols - 1 ? c + 1 : cols - 1;

      const iL = (r * cols + c0) * 3;
      const iR = (r * cols + c1) * 3;
      const iB = (r0 * cols + c) * 3;
      const iF = (r1 * cols + c) * 3;

      // Right tangent dU = p(c1) - p(c0), Forward tangent dV = p(r1) - p(r0)
      const ux = posArr[iR] - posArr[iL];
      const uy = posArr[iR + 1] - posArr[iL + 1];
      const uz = posArr[iR + 2] - posArr[iL + 2];

      const vx = posArr[iF] - posArr[iB];
      const vy = posArr[iF + 1] - posArr[iB + 1];
      const vz = posArr[iF + 2] - posArr[iB + 2];

      // Up normal = dV x dU (since dV points ~ -Z and dU points ~ +X, (-Z) x (+X) = +Y)
      let nx = vy * uz - vz * uy;
      let ny = vz * ux - vx * uz;
      let nz = vx * uy - vy * ux;
      const len = Math.hypot(nx, ny, nz) || 1;
      if (ny < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }

      const o = (r * cols + c) * 3;
      normArr[o] = nx / len;
      normArr[o + 1] = ny / len;
      normArr[o + 2] = nz / len;
    }
  }

  posAttr.needsUpdate = true;
  normAttr.needsUpdate = true;
  uvAttr.needsUpdate = true;
  maskAttr.needsUpdate = true;
  colAttr.needsUpdate = true;

  if (!geo.boundingBox) geo.boundingBox = new THREE.Box3();
  if (!geo.boundingSphere) geo.boundingSphere = new THREE.Sphere();
  geo.boundingBox.min.set(minX, minY, minZ);
  geo.boundingBox.max.set(maxX, maxY, maxZ);
  geo.boundingBox.getBoundingSphere(geo.boundingSphere);

  return geo;
}

// =========================================================================
// 5. Real Half-Res Mirrored Planar Reflector (REQ-11)
// =========================================================================
export function createPlanarReflector(renderer, opts = {}) {
  let reflectY = opts.reflectY !== undefined ? opts.reflectY : 0;
  let enabled = opts.enabled !== false;
  const forceEnable = Boolean(opts.forceEnable);
  const clipBias = opts.clipBias !== undefined ? opts.clipBias : 0.02;
  const resolutionScale = opts.resolutionScale !== undefined ? opts.resolutionScale : 0.5;
  const maxSize = opts.maxSize || 1024;
  const initialSize = opts.size || 512;

  const rt = new THREE.WebGLRenderTarget(initialSize, initialSize, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    depthBuffer: true,
    stencilBuffer: false,
  });
  rt.texture.generateMipmaps = false;

  const virtualCamera = new THREE.PerspectiveCamera();
  const textureMatrix = new THREE.Matrix4();
  const biasMatrix = new THREE.Matrix4().set(
    0.5, 0, 0, 0.5,
    0, 0.5, 0, 0.5,
    0, 0, 0.5, 0.5,
    0, 0, 0, 1
  );

  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();
  const camUp = new THREE.Vector3();
  const mirPos = new THREE.Vector3();
  const mirTarget = new THREE.Vector3();
  const mirUp = new THREE.Vector3();
  const clipPlane = new THREE.Plane();
  const clipVec = new THREE.Vector4();
  const qVec = new THREE.Vector4();
  const savedVisibility = [];
  let disposed = false;

  function resize(width, height) {
    if (disposed || !(width > 0 && height > 0)) return;
    const rw = clamp(Math.floor(width * resolutionScale), 128, maxSize);
    const rh = clamp(Math.floor(height * resolutionScale), 128, maxSize);
    if (rt.width !== rw || rt.height !== rh) {
      rt.setSize(rw, rh);
    }
  }

  function setEnabled(v) {
    enabled = Boolean(v);
  }

  function setReflectY(y) {
    if (Number.isFinite(y)) reflectY = y;
  }

  function update(scene, mainCamera, hideObjects = null, overrideReflectY = undefined) {
    if (disposed || !enabled || !renderer || !scene || !mainCamera) return false;
    if (!forceEnable && isReducedTier(getQualityProfile())) return false;

    const planeY = Number.isFinite(overrideReflectY) ? overrideReflectY : reflectY;
    mainCamera.updateMatrixWorld();

    camPos.setFromMatrixPosition(mainCamera.matrixWorld);
    if (camPos.y <= planeY + 0.03) return false;

    camTarget.set(0, 0, -1).applyMatrix4(mainCamera.matrixWorld);
    camUp.set(0, 1, 0).transformDirection(mainCamera.matrixWorld);

    mirPos.set(camPos.x, 2 * planeY - camPos.y, camPos.z);
    mirTarget.set(camTarget.x, 2 * planeY - camTarget.y, camTarget.z);
    mirUp.set(-camUp.x, camUp.y, -camUp.z);
    if (mirUp.lengthSq() < 1e-5) mirUp.set(0, 1, 0);
    else mirUp.normalize();

    virtualCamera.fov = mainCamera.fov;
    virtualCamera.aspect = mainCamera.aspect;
    virtualCamera.near = mainCamera.near;
    virtualCamera.far = mainCamera.far;
    virtualCamera.position.copy(mirPos);
    virtualCamera.up.copy(mirUp);
    virtualCamera.lookAt(mirTarget);
    virtualCamera.updateMatrixWorld();
    virtualCamera.updateProjectionMatrix();

    // Projective texture matrix mapping world pos -> reflected RT UV
    textureMatrix.copy(biasMatrix);
    textureMatrix.multiply(virtualCamera.projectionMatrix);
    textureMatrix.multiply(virtualCamera.matrixWorldInverse);

    // Oblique near-clip plane at y = planeY so below-water geometry never occludes reflections
    clipPlane.set(THREE.Object3D.DEFAULT_UP, -planeY);
    clipPlane.applyMatrix4(virtualCamera.matrixWorldInverse);
    clipVec.set(clipPlane.normal.x, clipPlane.normal.y, clipPlane.normal.z, clipPlane.constant);

    const proj = virtualCamera.projectionMatrix.elements;
    qVec.x = (Math.sign(clipVec.x) + proj[8]) / proj[0];
    qVec.y = (Math.sign(clipVec.y) + proj[9]) / proj[5];
    qVec.z = -1.0;
    qVec.w = (1.0 + proj[10]) / proj[14];

    const dotCQ = clipVec.dot(qVec);
    if (Math.abs(dotCQ) > 1e-5) {
      const scale = 2.0 / dotCQ;
      proj[2] = clipVec.x * scale;
      proj[6] = clipVec.y * scale;
      proj[10] = clipVec.z * scale + 1.0 - clipBias;
      proj[14] = clipVec.w * scale;
    }

    savedVisibility.length = 0;
    if (hideObjects) {
      for (let i = 0; i < hideObjects.length; i += 1) {
        const obj = hideObjects[i];
        if (obj) {
          savedVisibility.push(obj.visible);
          obj.visible = false;
        } else {
          savedVisibility.push(false);
        }
      }
    }

    const prevTarget = renderer.getRenderTarget();
    const prevXr = renderer.xr ? renderer.xr.enabled : false;
    const prevShadowAuto = renderer.shadowMap ? renderer.shadowMap.autoUpdate : false;

    try {
      if (renderer.xr) renderer.xr.enabled = false;
      if (renderer.shadowMap) renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(rt);
      renderer.clear(true, true, false);
      renderer.render(scene, virtualCamera);
    } finally {
      if (hideObjects) {
        for (let i = 0; i < hideObjects.length; i += 1) {
          const obj = hideObjects[i];
          if (obj) obj.visible = savedVisibility[i];
        }
      }
      if (renderer.shadowMap) renderer.shadowMap.autoUpdate = prevShadowAuto;
      if (renderer.xr) renderer.xr.enabled = prevXr;
      renderer.setRenderTarget(prevTarget);
    }

    return true;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    rt.dispose();
  }

  return {
    texture: rt.texture,
    matrix: textureMatrix,
    update,
    setEnabled,
    setReflectY,
    resize,
    dispose,
  };
}

// =========================================================================
// 6. WaterRippleGrid (GameAny MIT `space.mjs` pool) + Water Shader (REQ-11, REQ-12)
// =========================================================================
export class WaterRippleGrid {
  constructor(opts = {}) {
    const n = clamp(Math.floor(opts.cells !== undefined ? opts.cells : 48), 4, 256);
    const spacing = Math.max(0.05, Number(opts.spacing !== undefined ? opts.spacing : 0.35));
    const speed = Math.max(0.1, Number(opts.speed !== undefined ? opts.speed : 2.6));
    const damping = Math.max(0, Number(opts.damping !== undefined ? opts.damping : 1.35));
    const maxSafeDt = (0.55 * spacing) / speed;
    const requestedDt = Number(opts.step || 1 / 60);

    this.cells = n;
    this.spacing = spacing;
    this.speed = speed;
    this.damping = damping;
    this.dt = Math.min(requestedDt, maxSafeDt);
    this.origin = {
      x: Number(opts.origin && opts.origin.x) || 0,
      y: Number(opts.origin && opts.origin.y) || 0,
      z: Number(opts.origin && opts.origin.z) || 0,
    };

    this.height = new Float32Array(n * n);
    this.velocity = new Float32Array(n * n);
    this._acc = 0;
    this._c2 = (speed / spacing) * (speed / spacing);
    this._decay = Math.exp(-damping * this.dt);
  }

  _index(wx, wz) {
    const n = this.cells;
    const i = Math.round((wx - this.origin.x) / this.spacing);
    const j = Math.round((wz - this.origin.z) / this.spacing);
    return i > 0 && i < n - 1 && j > 0 && j < n - 1 ? j * n + i : -1;
  }

  setOrigin(x, y, z) {
    this.origin.x = x;
    this.origin.y = y;
    this.origin.z = z;
  }

  reset() {
    this.height.fill(0);
    this.velocity.fill(0);
    this._acc = 0;
  }

  surface(wx, wz) {
    const k = this._index(wx, wz);
    return k < 0 ? null : this.origin.y + this.height[k];
  }

  heightAt(wx, wz) {
    const k = this._index(wx, wz);
    return k < 0 ? 0 : this.height[k];
  }

  splash(wx, wz, value = 1.6, radiusCells = 0) {
    if (!Number.isFinite(value)) return false;
    const n = this.cells;
    const ci = Math.round((wx - this.origin.x) / this.spacing);
    const cj = Math.round((wz - this.origin.z) / this.spacing);
    if (ci <= 0 || ci >= n - 1 || cj <= 0 || cj >= n - 1) return false;

    const r = Math.max(0, radiusCells | 0);
    if (r === 0) {
      const k = cj * n + ci;
      this.velocity[k] = clamp((this.velocity[k] + value) / 8, -1, 1) * 8;
      return true;
    }

    const r2 = r * r + 0.5;
    for (let dj = -r; dj <= r; dj += 1) {
      const j = cj + dj;
      if (j <= 0 || j >= n - 1) continue;
      for (let di = -r; di <= r; di += 1) {
        const i = ci + di;
        if (i <= 0 || i >= n - 1) continue;
        const w = Math.exp(-(di * di + dj * dj) / r2);
        const k = j * n + i;
        this.velocity[k] = clamp((this.velocity[k] + value * w) / 8, -1, 1) * 8;
      }
    }
    return true;
  }

  step(dtSec = this.dt) {
    const n = this.cells;
    const dt = this.dt;
    const c2 = this._c2;
    const decay = this._decay;
    const h = this.height;
    const v = this.velocity;

    this._acc += Math.min(0.08, Math.max(0, dtSec));
    let substeps = 0;
    while (this._acc >= dt && substeps < 6) {
      this._acc -= dt;
      substeps += 1;
      for (let j = 1; j < n - 1; j += 1) {
        for (let i = 1, k = j * n + 1; i < n - 1; i += 1, k += 1) {
          const lap = h[k - 1] + h[k + 1] + h[k - n] + h[k + n] - 4 * h[k];
          v[k] = (v[k] + dt * c2 * lap) * decay;
        }
      }
      for (let k = 0, len = n * n; k < len; k += 1) {
        h[k] += v[k] * dt;
      }
    }
    return substeps;
  }

  writeHeightTexture(dataTexture) {
    if (!dataTexture || !dataTexture.image || !dataTexture.image.data) return;
    const dst = dataTexture.image.data;
    const h = this.height;
    const len = Math.min(h.length, dst.length >> 2);
    for (let i = 0; i < len; i += 1) {
      const val = clamp(Math.round((h[i] * 2.5 + 0.5) * 255), 0, 255);
      const o = i << 2;
      dst[o] = val;
      dst[o + 1] = val;
      dst[o + 2] = val;
      dst[o + 3] = 255;
    }
    dataTexture.needsUpdate = true;
  }
}

export function createWaterShaderMaterial(opts = {}) {
  const fb = getFallbackTextures();
  const uniforms = {
    uTime: { value: 0.0 },
    uReflectTex: { value: opts.reflectTex || fb.black },
    uReflectMatrix: { value: opts.reflectMatrix || new THREE.Matrix4() },
    uRealPlanar: { value: opts.realPlanar ? 1.0 : 0.0 },
    uReflectOn: { value: opts.reflectOn !== false ? 1.0 : 0.0 },
    uRainOn: { value: opts.rainOn !== false ? 1.0 : 0.0 },
    uBloomOn: { value: opts.bloomOn !== false ? 1.0 : 0.0 },

    uCarPos: { value: cloneVec3Safe(opts.carPos, 0, 0, 0) },
    uCarFwd: { value: cloneVec3Safe(opts.carFwd, 0, 0, -1).normalize() },
    uBrakeBoost: { value: 0.0 },

    uSplashPos: { value: cloneVec3Safe(opts.splashPos, 0, -999, 0) },
    uSplashTime: { value: opts.splashTime !== undefined ? opts.splashTime : 99.0 },

    uFogColor: { value: cloneColorSafe(opts.fogColor, 0x0e1d24) },
    uFogDensity: { value: opts.fogDensity !== undefined ? opts.fogDensity : 0.0155 },

    uWaterColor: { value: cloneColorSafe(opts.waterColor, 0x0a1c22) },
    uSkyHorizonColor: { value: cloneColorSafe(opts.skyHorizonColor, 0x355c6a) },
    uSkyZenithColor: { value: cloneColorSafe(opts.skyZenithColor, 0x0c1e2e) },
    uDistortion: { value: opts.distortion !== undefined ? opts.distortion : 0.026 },
    uOpacity: { value: opts.opacity !== undefined ? opts.opacity : 0.92 },
    uPuddleMask: { value: opts.puddleShape ? 1.0 : 0.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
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
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform sampler2D uReflectTex;
      uniform float uRealPlanar;
      uniform float uReflectOn;
      uniform float uRainOn;
      uniform float uBloomOn;

      uniform vec3 uCarPos;
      uniform vec3 uCarFwd;
      uniform float uBrakeBoost;

      uniform vec3 uSplashPos;
      uniform float uSplashTime;

      uniform vec3 uFogColor;
      uniform float uFogDensity;

      uniform vec3 uWaterColor;
      uniform vec3 uSkyHorizonColor;
      uniform vec3 uSkyZenithColor;
      uniform float uDistortion;
      uniform float uOpacity;
      uniform float uPuddleMask;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec4 vReflectCoord;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float waveHeight(vec2 p, float t) {
        float w1 = sin(p.x * 1.85 + t * 1.45 + sin(p.y * 1.15 - t * 0.9) * 0.65);
        float w2 = cos(p.y * 2.45 - t * 1.85 + cos(p.x * 1.65 + t * 1.1) * 0.55);
        float w3 = sin((p.x + p.y) * 3.9 + t * 2.6) * 0.35;
        return (w1 + w2) * 0.28 + w3 * 0.14;
      }

      void main() {
        float alphaMask = 1.0;
        if (uPuddleMask > 0.5) {
          vec2 c = vUv * 2.0 - 1.0;
          float ang = atan(c.y, c.x);
          float wobble = 0.08 * sin(ang * 3.0 + 1.1) + 0.055 * cos(ang * 5.0 - 0.7);
          float r = length(c) + wobble;
          alphaMask = 1.0 - smoothstep(0.68, 0.98, r);
          if (alphaMask < 0.02) discard;
        }

        if (uReflectOn < 0.5) {
          float distFlat = length(cameraPosition - vWorldPos);
          float fogFlatD = distFlat * uFogDensity;
          float fogFlat = 1.0 - exp(-fogFlatD * fogFlatD);
          vec3 colFlat = mix(uWaterColor * 1.35, uFogColor, clamp(fogFlat, 0.0, 1.0));
          gl_FragColor = vec4(colFlat, alphaMask * uOpacity * 0.92);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return;
        }

        // Dual-scroll animated wave normal
        vec2 wp = vWorldPos.xz;
        float e = 0.14;
        float hC = waveHeight(wp * 0.65 + vec2(uTime * 0.18, -uTime * 0.24), uTime)
                 + waveHeight(wp * 1.35 + vec2(-uTime * 0.26, uTime * 0.21), uTime * 1.2) * 0.55;
        float hX = waveHeight((wp + vec2(e, 0.0)) * 0.65 + vec2(uTime * 0.18, -uTime * 0.24), uTime)
                 + waveHeight((wp + vec2(e, 0.0)) * 1.35 + vec2(-uTime * 0.26, uTime * 0.21), uTime * 1.2) * 0.55;
        float hZ = waveHeight((wp + vec2(0.0, e)) * 0.65 + vec2(uTime * 0.18, -uTime * 0.24), uTime)
                 + waveHeight((wp + vec2(0.0, e)) * 1.35 + vec2(-uTime * 0.26, uTime * 0.21), uTime * 1.2) * 0.55;
        vec2 waveGrad = vec2(hX - hC, hZ - hC) / e;

        // Animated raindrop concentric ripple rings
        float rainRing = 0.0;
        if (uRainOn > 0.5) {
          for (int layer = 0; layer < 2; layer++) {
            float sc = layer == 0 ? 0.85 : 1.45;
            vec2 cell = floor(wp * sc);
            vec2 f = fract(wp * sc) - 0.5;
            float rnd = hash21(cell + float(layer) * 37.0);
            float phase = fract(uTime * (1.25 + float(layer) * 0.35) + rnd);
            float d = length(f);
            float ring = smoothstep(0.06, 0.0, abs(d - phase * 0.44)) * (1.0 - phase);
            rainRing += ring * (layer == 0 ? 0.45 : 0.28);
            waveGrad += normalize(f + vec2(0.0001)) * ring * 0.55;
          }
        }

        // Interactive splash impulse ring
        float splashFoam = 0.0;
        if (uSplashTime >= 0.0 && uSplashTime < 2.4) {
          vec2 dSplash = wp - uSplashPos.xz;
          float rSplash = length(dSplash);
          float ringRadius = uSplashTime * 4.2;
          float env = exp(-uSplashTime * 1.95) * exp(-abs(rSplash - ringRadius) * 2.15);
          float wave = sin((rSplash - ringRadius) * 6.8) * env;
          waveGrad += normalize(dSplash + vec2(0.0001)) * wave * 0.95;
          splashFoam = max(0.0, wave) * 0.32;
        }

        vec3 N = normalize(vec3(-waveGrad.x * 0.16, 1.0, -waveGrad.y * 0.16));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = max(dot(N, V), 0.0);
        float fresnel = clamp(0.24 + 0.76 * pow(max(0.0001, 1.0 - ndv), 3.2), 0.0, 1.0);

        // Procedural sky + swaying canopy reflection fallback
        vec3 R = reflect(-V, N);
        float skyBand = smoothstep(-0.08, 0.58, R.y);
        vec3 procRef = mix(uSkyHorizonColor, uSkyZenithColor, skyBand);
        float canopyWave = sin(wp.x * 1.15 + uTime * 0.55 + rainRing * 3.0) * 0.5
                         + cos(wp.y * 0.42 - wp.x * 0.85) * 0.35;
        float canopyMask = smoothstep(0.05, 0.42, 0.34 - R.y) * (0.48 + 0.36 * canopyWave);
        procRef = mix(procRef, uWaterColor * 0.55, clamp(canopyMask, 0.0, 0.72));

        // Sample real planar reflection RenderTarget when active
        vec3 reflCol = procRef;
        if (uRealPlanar > 0.5 && vReflectCoord.w > 0.001) {
          vec2 projUv = vReflectCoord.xy / vReflectCoord.w;
          projUv += N.xz * uDistortion;
          float edgeFade = smoothstep(0.0, 0.05, projUv.x) * smoothstep(1.0, 0.95, projUv.x)
                         * smoothstep(0.0, 0.05, projUv.y) * smoothstep(1.0, 0.95, projUv.y);
          vec2 safeUv = clamp(projUv, 0.002, 0.998);
          vec3 planarCol = texture2D(uReflectTex, safeUv).rgb;
          reflCol = mix(procRef, planarCol, edgeFade * 0.88);
        }

        // Vehicle taillight crimson streaks & warm headlight shimmer aligned to uCarFwd
        vec2 fwd2 = normalize(vec2(uCarFwd.x, uCarFwd.z) + vec2(0.0, -0.0001));
        vec2 right2 = vec2(-fwd2.y, fwd2.x);
        vec2 rel = wp - uCarPos.xz;
        float along = dot(rel, fwd2);
        float across = dot(rel, right2);

        float behindDist = -along - 1.8;
        float behindMask = smoothstep(-0.25, 1.35, behindDist) * exp(-max(0.0, behindDist) * 0.17);
        float dTailL = across + 0.84;
        float dTailR = across - 0.84;
        float tailL = exp(-dTailL * dTailL * 2.2);
        float tailR = exp(-dTailR * dTailR * 2.2);
        float shimmer = 0.76 + 0.24 * sin(along * 6.8 + uTime * 8.5 + waveGrad.x * 3.2);
        float tailPower = (0.42 + uBrakeBoost * 0.48) * (0.60 + uBloomOn * 0.40);
        vec3 tailGlow = vec3(1.0, 0.14, 0.20) * (tailL + tailR) * behindMask * shimmer * tailPower;

        float aheadDist = along - 1.9;
        float aheadMask = smoothstep(0.0, 2.0, aheadDist) * exp(-max(0.0, aheadDist) * 0.085);
        float headPool = exp(-across * across * 0.15) * aheadMask * (0.38 + uBloomOn * 0.30);
        vec3 headGlow = vec3(1.0, 0.86, 0.56) * headPool * shimmer;

        vec3 col = mix(uWaterColor, reflCol, fresnel);
        col += uSkyHorizonColor * rainRing * fresnel * 0.55;
        col += vec3(0.75, 0.88, 0.95) * splashFoam * 0.45;
        col += tailGlow + headGlow;

        float dist = length(cameraPosition - vWorldPos);
        float fogD = dist * uFogDensity;
        float fogFactor = 1.0 - exp(-fogD * fogD);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, alphaMask * uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  material.triggerSplash = function triggerSplash(wx, wy, wz) {
    uniforms.uSplashPos.value.set(wx, wy, wz);
    uniforms.uSplashTime.value = 0.0;
  };

  material.syncFog = function syncFog(fog) {
    if (fog && fog.color && fog.color.isColor) {
      uniforms.uFogColor.value.copy(fog.color);
    }
    if (fog && Number.isFinite(fog.density)) {
      uniforms.uFogDensity.value = fog.density;
    }
  };

  return material;
}

// =========================================================================
// 7. GPU Vertex-Displacement Wind Shader for MeshStandardMaterial (REQ-13)
// =========================================================================
export function applyWindShader(material, opts = {}) {
  if (!material) throw new TypeError('applyWindShader requires a Three.js material');
  const shared = opts.sharedUniforms || null;
  const uniforms = {
    uTime: (shared && shared.uTime) || { value: 0.0 },
    uWindStrength: (shared && shared.uWindStrength) || {
      value: opts.windStrength !== undefined ? opts.windStrength : 0.32,
    },
    uWindBaseY: { value: opts.baseY !== undefined ? opts.baseY : 0.0 },
    uWindFreq: { value: opts.frequency !== undefined ? opts.frequency : 1.65 },
    uWindDir: {
      value: new THREE.Vector2(
        opts.dirX !== undefined ? opts.dirX : 0.86,
        opts.dirZ !== undefined ? opts.dirZ : 0.51
      ).normalize(),
    },
  };

  const prevOnBeforeCompile = material.onBeforeCompile;
  const cacheId = `gp-wind-${(windShaderIdCounter += 1)}`;
  material.customProgramCacheKey = () => cacheId;

  material.onBeforeCompile = (shader, renderer) => {
    if (typeof prevOnBeforeCompile === 'function') {
      prevOnBeforeCompile(shader, renderer);
    }
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWindStrength = uniforms.uWindStrength;
    shader.uniforms.uWindBaseY = uniforms.uWindBaseY;
    shader.uniforms.uWindFreq = uniforms.uWindFreq;
    shader.uniforms.uWindDir = uniforms.uWindDir;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uWindStrength;
        uniform float uWindBaseY;
        uniform float uWindFreq;
        uniform vec2 uWindDir;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        {
          vec3 gpWindOrig = vec3(modelMatrix[3][0], modelMatrix[3][1], modelMatrix[3][2]);
          #ifdef USE_INSTANCING
            gpWindOrig += vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
          #endif
          float gpH = max(0.0, transformed.y - uWindBaseY);
          float gpBendScale = gpH * (0.26 + 0.075 * gpH);
          float gpPhase = dot(gpWindOrig.xz, vec2(0.17, 0.13)) + transformed.x * 0.35 + transformed.z * 0.35;
          float gpWave = sin(uTime * uWindFreq + gpPhase) * 0.65
                       + sin(uTime * (uWindFreq * 2.13) + gpPhase * 1.68) * 0.35;
          float gpGust = 0.64 + 0.36 * sin(uTime * 0.52 + gpWindOrig.x * 0.042 - gpWindOrig.z * 0.042);
          float gpFlutter = sin(uTime * (uWindFreq * 3.6) + transformed.y * 2.2 + gpPhase * 2.7) * 0.11;
          float gpDisp = (gpWave * gpGust + gpFlutter) * uWindStrength * gpBendScale;
          transformed.x += uWindDir.x * gpDisp;
          transformed.z += uWindDir.y * gpDisp;
          transformed.y -= abs(gpDisp) * 0.06;
        }`
      );
  };

  material.needsUpdate = true;
  return { uniforms, material };
}

// =========================================================================
// 8. Physical Rayleigh + Mie Atmospheric Sky Dome & PMREM EnvMap (REQ-14, REQ-15)
// =========================================================================
const SKY_PRESETS = {
  'rainy-forest': {
    sunDir: [0.35, 0.32, -0.88],
    rayleigh: [0.14, 0.28, 0.36],
    mieColor: [0.62, 0.82, 0.88],
    mieCoeff: 0.22,
    mieG: 0.72,
    zenith: '#07111a',
    horizon: '#27424d',
    ground: '#0a1411',
    stars: 0.18,
    sunDisk: 0.18,
    hazePower: 2.3,
  },
  'night-highway': {
    sunDir: [0.46, 0.42, -0.78],
    rayleigh: [0.09, 0.20, 0.46],
    mieColor: [0.76, 0.88, 1.0],
    mieCoeff: 0.30,
    mieG: 0.78,
    zenith: '#030612',
    horizon: '#1f365c',
    ground: '#070a14',
    stars: 0.92,
    sunDisk: 0.55,
    hazePower: 2.8,
  },
  'dhaka-monsoon': {
    sunDir: [-0.28, 0.26, -0.92],
    rayleigh: [0.18, 0.16, 0.34],
    mieColor: [1.0, 0.66, 0.34],
    mieCoeff: 0.38,
    mieG: 0.74,
    zenith: '#080c1c',
    horizon: '#48342e',
    ground: '#0b0e16',
    stars: 0.12,
    sunDisk: 0.15,
    hazePower: 2.1,
  },
  'sunset-mountain': {
    sunDir: [0.22, 0.125, -0.967],
    rayleigh: [0.24, 0.42, 0.84],
    mieColor: [1.0, 0.56, 0.22],
    mieCoeff: 0.75,
    mieG: 0.86,
    zenith: '#10244e',
    horizon: '#ee7c3e',
    ground: '#1b1418',
    stars: 0.15,
    sunDisk: 1.45,
    hazePower: 3.1,
  },
};

function buildSkyEnvTextures(renderer, presetName) {
  const cfg = SKY_PRESETS[presetName] || SKY_PRESETS['rainy-forest'];
  if (typeof document === 'undefined') {
    const fb = getFallbackTextures();
    return { envRT: null, envMap: fb.black, skyTexture: fb.black };
  }

  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, cfg.zenith);
  grad.addColorStop(0.42, cfg.horizon);
  grad.addColorStop(0.52, cfg.horizon);
  grad.addColorStop(0.62, cfg.ground);
  grad.addColorStop(1.0, '#05080c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Mie solar/lunar hotspot & horizon glow for realistic metallic/wet reflections
  const sDir = new THREE.Vector3(...cfg.sunDir).normalize();
  const az = Math.atan2(sDir.x, -sDir.z);
  const el = Math.asin(clamp(sDir.y, -1, 1));
  const sx = ((az / (Math.PI * 2)) + 0.5) * w;
  const sy = (0.5 - el / Math.PI) * h;
  const r = presetName === 'sunset-mountain' ? 92 : 52;
  const mc = cfg.mieColor;
  const rg = ctx.createRadialGradient(sx, sy, 2, sx, sy, r);
  rg.addColorStop(0, `rgba(${Math.round(mc[0] * 255)},${Math.round(mc[1] * 255)},${Math.round(mc[2] * 255)},0.95)`);
  rg.addColorStop(0.35, `rgba(${Math.round(mc[0] * 255)},${Math.round(mc[1] * 255)},${Math.round(mc[2] * 255)},0.42)`);
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(sx - r, sy - r, r * 2, r * 2);

  if (presetName === 'dhaka-monsoon' || presetName === 'night-highway') {
    const accents =
      presetName === 'dhaka-monsoon'
        ? [
            [0.2, 'rgba(255,176,72,0.58)'],
            [0.5, 'rgba(52,211,185,0.48)'],
            [0.78, 'rgba(255,108,86,0.52)'],
          ]
        : [
            [0.25, 'rgba(56,189,248,0.46)'],
            [0.52, 'rgba(255,174,82,0.42)'],
            [0.82, 'rgba(244,114,182,0.42)'],
          ];
    for (const [fx, colorStr] of accents) {
      const ax = fx * w;
      const ay = h * 0.49;
      const ar = 58;
      const ag = ctx.createRadialGradient(ax, ay, 2, ax, ay, ar);
      ag.addColorStop(0, colorStr);
      ag.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ag;
      ctx.fillRect(ax - ar, ay - ar, ar * 2, ar * 2);
    }
  }

  const skyTex = new THREE.CanvasTexture(c);
  skyTex.mapping = THREE.EquirectangularReflectionMapping;
  skyTex.colorSpace = THREE.SRGBColorSpace;
  skyTex.needsUpdate = true;

  let envRT = null;
  if (renderer && typeof renderer.getContext === 'function') {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    envRT = pmrem.fromEquirectangular(skyTex);
    pmrem.dispose();
  }

  return {
    envRT,
    envMap: envRT ? envRT.texture : skyTex,
    skyTexture: skyTex,
  };
}

export function createAtmosphericSkyDome(renderer, preset = 'rainy-forest', opts = {}) {
  let activePreset = SKY_PRESETS[preset] ? preset : 'rainy-forest';
  const cfg = SKY_PRESETS[activePreset];

  const uniforms = {
    uTime: { value: 0.0 },
    uSunDir: { value: new THREE.Vector3(...cfg.sunDir).normalize() },
    uRayleigh: { value: new THREE.Vector3(...cfg.rayleigh) },
    uMieColor: { value: new THREE.Vector3(...cfg.mieColor) },
    uMieCoeff: { value: cfg.mieCoeff },
    uMieG: { value: cfg.mieG },
    uZenithColor: { value: new THREE.Color(cfg.zenith) },
    uHorizonColor: { value: new THREE.Color(cfg.horizon) },
    uGroundColor: { value: new THREE.Color(cfg.ground) },
    uStars: { value: cfg.stars },
    uSunDisk: { value: cfg.sunDisk },
    uHazePower: { value: cfg.hazePower },
    uLightning: { value: 0.0 },
  };

  const geo = new THREE.SphereGeometry(opts.radius || 140, 32, 20);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vec4 clipPos = projectionMatrix * mvPos;
        gl_Position = vec4(clipPos.xy, clipPos.w * 0.9999, clipPos.w);
      }
    `,
    fragmentShader: /* glsl */ `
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
      uniform float uLightning;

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

        // Rayleigh optical depth & phase function
        float zen = max(0.0, elev);
        float opticalDepth = 1.0 / (zen + 0.14);
        float rayleighPhase = 0.75 * (1.0 + mu * mu);
        vec3 rayleighScatter = uRayleigh * rayleighPhase * (1.0 - exp(-opticalDepth * 0.35));

        // Henyey-Greenstein Mie forward scattering aureole
        float g = uMieG;
        float g2 = g * g;
        float miePhase = (1.0 - g2) / (4.0 * 3.14159265 * pow(max(0.001, 1.0 + g2 - 2.0 * g * mu), 1.5));
        float horizonBoost = pow(max(0.0001, 1.0 - zen), uHazePower);
        vec3 mieScatter = uMieColor * uMieCoeff * (miePhase * 0.22 + horizonBoost * 0.55);

        // Base sky gradient blended with physical Rayleigh + Mie terms
        vec3 sky = mix(uHorizonColor, uZenithColor, pow(max(0.0001, zen), 0.52));
        sky += rayleighScatter * 0.48 + mieScatter;

        // Solar / lunar disk
        float disk = smoothstep(0.9985, 0.9996, mu) * uSunDisk;
        sky += uMieColor * disk * 2.2;

        // Procedural twinkling stars in upper night hemisphere
        if (uStars > 0.02 && elev > 0.04) {
          vec3 grid = floor(dir * 260.0);
          float rnd = hash31(grid);
          if (rnd > 0.9955) {
            float twinkle = 0.65 + 0.35 * sin(uTime * 2.6 + rnd * 900.0);
            sky += vec3(0.82, 0.90, 1.0) * twinkle * uStars * smoothstep(0.04, 0.28, elev);
          }
        }

        // Subtle animated high-altitude veil clouds
        float veil = sin(dir.x * 6.0 + uTime * 0.04) * cos(dir.z * 5.0 - uTime * 0.03) * 0.5 + 0.5;
        sky += uHorizonColor * veil * smoothstep(0.0, 0.22, elev) * (1.0 - smoothstep(0.25, 0.72, elev)) * 0.14;

        // Lightning storm sky illumination
        sky += vec3(0.62, 0.76, 1.0) * uLightning * (0.35 + 0.65 * horizonBoost);

        // Below-horizon ground blend
        vec3 col = mix(uGroundColor, sky, smoothstep(-0.08, 0.02, elev));

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
  });

  const skyMesh = new THREE.Mesh(geo, mat);
  skyMesh.frustumCulled = false;
  skyMesh.renderOrder = -10;

  let envBundle = buildSkyEnvTextures(renderer, activePreset);

  function setPreset(nextPreset) {
    const key = SKY_PRESETS[nextPreset] ? nextPreset : 'rainy-forest';
    activePreset = key;
    const next = SKY_PRESETS[key];
    uniforms.uSunDir.value.set(...next.sunDir).normalize();
    uniforms.uRayleigh.value.set(...next.rayleigh);
    uniforms.uMieColor.value.set(...next.mieColor);
    uniforms.uMieCoeff.value = next.mieCoeff;
    uniforms.uMieG.value = next.mieG;
    uniforms.uZenithColor.value.set(next.zenith);
    uniforms.uHorizonColor.value.set(next.horizon);
    uniforms.uGroundColor.value.set(next.ground);
    uniforms.uStars.value = next.stars;
    uniforms.uSunDisk.value = next.sunDisk;
    uniforms.uHazePower.value = next.hazePower;

    const prev = envBundle;
    envBundle = buildSkyEnvTextures(renderer, key);
    if (prev.envRT) prev.envRT.dispose();
    if (prev.skyTexture && prev.skyTexture !== getFallbackTextures().black) {
      prev.skyTexture.dispose();
    }
    return { envMap: envBundle.envMap, skyTexture: envBundle.skyTexture };
  }

  function update(cameraPos, time = 0, extraOpts = null) {
    if (cameraPos) {
      skyMesh.position.set(cameraPos.x, cameraPos.y, cameraPos.z);
    }
    uniforms.uTime.value = time;
    if (extraOpts) {
      if (extraOpts.lightningFlash !== undefined) {
        uniforms.uLightning.value = clamp(extraOpts.lightningFlash, 0, 2);
      }
      if (extraOpts.sunDir) {
        uniforms.uSunDir.value.copy(extraOpts.sunDir).normalize();
      }
    }
  }

  function dispose() {
    geo.dispose();
    mat.dispose();
    if (envBundle.envRT) envBundle.envRT.dispose();
    if (envBundle.skyTexture && envBundle.skyTexture !== getFallbackTextures().black) {
      envBundle.skyTexture.dispose();
    }
  }

  return {
    skyMesh,
    uniforms,
    get preset() {
      return activePreset;
    },
    get envMap() {
      return envBundle.envMap;
    },
    get skyTexture() {
      return envBundle.skyTexture;
    },
    update,
    setPreset,
    dispose,
  };
}

// =========================================================================
// 9. Multi-Altitude 3D Volumetric Cloud Deck (REQ-19)
// =========================================================================
export function createVolumetricCloudLayer(opts = {}) {
  const profile = getQualityProfile();
  const baseCount = opts.count !== undefined ? opts.count : 64;
  const count = Math.max(12, Math.round(baseCount * (profile.instanceScale || 1)));
  const minY = opts.minY !== undefined ? opts.minY : 20;
  const maxY = opts.maxY !== undefined ? opts.maxY : 52;
  const spread = opts.spread !== undefined ? opts.spread : 175;
  const windX = opts.windX !== undefined ? opts.windX : 3.2;
  const windZ = opts.windZ !== undefined ? opts.windZ : 1.4;
  const rand = mulberry32((opts.seed !== undefined ? opts.seed : 4099) >>> 0);

  const geo = new THREE.PlaneGeometry(1, 1, 1, 1);
  const seeds = new Float32Array(count * 4);
  const cloudX = new Float32Array(count);
  const cloudY = new Float32Array(count);
  const cloudZ = new Float32Array(count);
  const cloudSx = new Float32Array(count);
  const cloudSy = new Float32Array(count);
  const cloudRotY = new Float32Array(count);
  const cloudTiltX = new Float32Array(count);
  const cloudDriftMul = new Float32Array(count);

  for (let i = 0; i < count; i += 1) {
    const band = i % 3;
    const altNorm = (band + rand() * 0.85) / 3;
    cloudX[i] = (rand() - 0.5) * spread * 2;
    cloudY[i] = minY + altNorm * (maxY - minY);
    cloudZ[i] = (rand() - 0.5) * spread * 2;
    const w = 28 + rand() * 44;
    const h = 11 + rand() * 18;
    cloudSx[i] = w;
    cloudSy[i] = h;
    cloudRotY[i] = rand() * Math.PI * 2;
    // Gently pitched layered cards wrap ridges naturally from every camera angle
    cloudTiltX[i] = -Math.PI * 0.5 + (rand() - 0.5) * 0.52;
    cloudDriftMul[i] = 0.65 + altNorm * 0.75;

    const o = i * 4;
    seeds[o] = rand() * 100.0;
    seeds[o + 1] = altNorm;
    seeds[o + 2] = 0.55 + rand() * 0.45;
    seeds[o + 3] = 0.85 + rand() * 0.4;
  }

  geo.setAttribute('aCloudSeed', new THREE.InstancedBufferAttribute(seeds, 4));

  const uniforms = {
    uTime: { value: 0.0 },
    uLightning: { value: 0.0 },
    uTopColor: { value: cloneColorSafe(opts.topColor, 0x8fb2c9) },
    uBaseColor: { value: cloneColorSafe(opts.baseColor, 0x152330) },
    uSunDir: { value: cloneVec3Safe(opts.sunDir, 0.35, 0.45, -0.82).normalize() },
    uFadeDist: { value: spread * 0.92 },
    uOpacity: { value: opts.opacity !== undefined ? opts.opacity : 0.66 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec4 aCloudSeed;
      varying vec2 vUv;
      varying vec4 vSeed;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vSeed = aCloudSeed;
        vec4 lp = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          lp = instanceMatrix * lp;
        #endif
        vec4 wp = modelMatrix * lp;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uLightning;
      uniform vec3 uTopColor;
      uniform vec3 uBaseColor;
      uniform vec3 uSunDir;
      uniform float uFadeDist;
      uniform float uOpacity;

      varying vec2 vUv;
      varying vec4 vSeed;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * vnoise(p);
          p = p * 2.04 + vec2(17.1, 31.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 centered = vUv * 2.0 - 1.0;
        float radial = length(centered * vec2(0.95, 1.15));
        float edgeMask = 1.0 - smoothstep(0.28, 0.98, radial);
        if (edgeMask < 0.01) discard;

        vec2 p = vUv * (2.6 * vSeed.w) + vec2(vSeed.x + uTime * 0.03, vSeed.x * 0.37);
        float billow = fbm(p);
        float billowTop = fbm(p + vec2(0.18, 0.24));
        float density = smoothstep(0.32, 0.78, billow * edgeMask * 1.45) * vSeed.z;
        if (density < 0.015) discard;

        // Volumetric self-shadowing + top silver lining
        float lightScatter = clamp((billow - billowTop) * 2.2 + 0.55 + vSeed.y * 0.35, 0.0, 1.0);
        vec3 col = mix(uBaseColor, uTopColor, lightScatter);

        // Internal storm lightning scatter
        col += vec3(0.68, 0.84, 1.0) * uLightning * (0.45 + 0.55 * (1.0 - lightScatter));

        float camDist = length(cameraPosition - vWorldPos);
        float farFade = 1.0 - smoothstep(uFadeDist * 0.52, uFadeDist * 1.12, camDist);
        float nearFade = smoothstep(6.0, 18.0, camDist);
        float alpha = density * uOpacity * farFade * nearFade;
        if (alpha < 0.008) discard;

        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;

  const group = new THREE.Group();
  group.add(mesh);

  const dummy = new THREE.Object3D();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');

  function syncMatrices(ax, az) {
    const span = spread * 2;
    for (let i = 0; i < count; i += 1) {
      let x = cloudX[i];
      let z = cloudZ[i];
      if (x - ax > spread) x -= span;
      else if (x - ax < -spread) x += span;
      if (z - az > spread) z -= span;
      else if (z - az < -spread) z += span;
      cloudX[i] = x;
      cloudZ[i] = z;

      dummy.position.set(x, cloudY[i], z);
      euler.set(cloudTiltX[i], cloudRotY[i], 0, 'YXZ');
      dummy.quaternion.setFromEuler(euler);
      dummy.scale.set(cloudSx[i], cloudSy[i], 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  syncMatrices(0, 0);

  function update(dt, anchorPos = null, lightningFlash = 0) {
    if (!group.visible) return;
    const cdt = Math.min(0.1, Math.max(0, dt || 0));
    uniforms.uTime.value += cdt;
    uniforms.uLightning.value = clamp(lightningFlash || 0, 0, 2);

    const ax = anchorPos ? anchorPos.x : 0;
    const az = anchorPos ? anchorPos.z : 0;
    for (let i = 0; i < count; i += 1) {
      const m = cloudDriftMul[i];
      cloudX[i] += windX * m * cdt;
      cloudZ[i] += windZ * m * cdt;
    }
    syncMatrices(ax, az);
  }

  function setVisible(v) {
    group.visible = Boolean(v);
  }

  function setPreset(preset) {
    if (preset === 'sunset-mountain') {
      uniforms.uTopColor.value.set(0xffb878);
      uniforms.uBaseColor.value.set(0x3a2638);
    } else if (preset === 'dhaka-monsoon') {
      uniforms.uTopColor.value.set(0x7c748a);
      uniforms.uBaseColor.value.set(0x161928);
    } else if (preset === 'night-highway') {
      uniforms.uTopColor.value.set(0x5a7ba8);
      uniforms.uBaseColor.value.set(0x0b1224);
    } else {
      uniforms.uTopColor.value.set(0x8fb2c9);
      uniforms.uBaseColor.value.set(0x152330);
    }
  }

  function dispose() {
    geo.dispose();
    mat.dispose();
  }

  return {
    group,
    mesh,
    uniforms,
    update,
    setVisible,
    setPreset,
    dispose,
  };
}

// =========================================================================
// 10. Lightweight 2-Pass Kawase Selective Emissive Bloom Pass (REQ-16, REQ-25)
// =========================================================================
function supportsHalfFloatRT(renderer) {
  if (!renderer || !renderer.capabilities || !renderer.capabilities.isWebGL2) return false;
  try {
    const gl = renderer.getContext();
    return Boolean(
      gl && (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))
    );
  } catch {
    return false;
  }
}

export function createSelectiveBloomPass(renderer, opts = {}) {
  let enabled = opts.enabled !== false;
  const forceEnable = Boolean(opts.forceEnable);
  const scale = clamp(opts.scale !== undefined ? opts.scale : 0.3, 0.15, 0.5);
  const isHdr = opts.preferHalfFloat !== false && supportsHalfFloatRT(renderer);
  const rtType = isHdr ? THREE.HalfFloatType : THREE.UnsignedByteType;

  let curW = 1;
  let curH = 1;
  let disposed = false;

  if (renderer && typeof renderer.getDrawingBufferSize === 'function') {
    const sz = new THREE.Vector2();
    renderer.getDrawingBufferSize(sz);
    curW = Math.max(2, Math.floor(sz.x) || 640);
    curH = Math.max(2, Math.floor(sz.y) || 360);
  } else {
    curW = Math.max(2, opts.width || 640);
    curH = Math.max(2, opts.height || 360);
  }

  const bw = Math.max(2, Math.floor(curW * scale));
  const bh = Math.max(2, Math.floor(curH * scale));

  const rtOpts = {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: rtType,
    depthBuffer: false,
    stencilBuffer: false,
  };

  const sceneRT = new THREE.WebGLRenderTarget(curW, curH, {
    ...rtOpts,
    depthBuffer: true,
  });
  const bloomA = new THREE.WebGLRenderTarget(bw, bh, rtOpts);
  const bloomB = new THREE.WebGLRenderTarget(bw, bh, rtOpts);
  sceneRT.texture.generateMipmaps = false;
  bloomA.texture.generateMipmaps = false;
  bloomB.texture.generateMipmaps = false;

  // Fullscreen single-triangle geometry (zero diagonal seam)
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

  const defaultThreshold = opts.threshold !== undefined ? opts.threshold : isHdr ? 0.88 : 0.72;
  const defaultStrength = opts.strength !== undefined ? opts.strength : 0.65;

  const extractMat = new THREE.ShaderMaterial({
    uniforms: {
      tInput: { value: sceneRT.texture },
      uTexel: { value: new THREE.Vector2(1 / curW, 1 / curH) },
      uThreshold: { value: defaultThreshold },
      uKnee: { value: opts.knee !== undefined ? opts.knee : 0.35 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tInput;
      uniform vec2 uTexel;
      uniform float uThreshold;
      uniform float uKnee;
      varying vec2 vUv;

      void main() {
        vec2 o = uTexel * 1.5;
        vec3 c = (
          texture2D(tInput, vUv + vec2(-o.x, -o.y)).rgb +
          texture2D(tInput, vUv + vec2( o.x, -o.y)).rgb +
          texture2D(tInput, vUv + vec2(-o.x,  o.y)).rgb +
          texture2D(tInput, vUv + vec2( o.x,  o.y)).rgb
        ) * 0.25;
        float br = max(c.r, max(c.g, c.b));
        float soft = clamp((br - uThreshold + uKnee) / max(0.0001, 2.0 * uKnee), 0.0, 1.0);
        float contrib = max(br - uThreshold, soft * soft * uKnee) / max(br, 0.0001);
        gl_FragColor = vec4(c * contrib, 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
  });

  const kawaseMat = new THREE.ShaderMaterial({
    uniforms: {
      tInput: { value: bloomA.texture },
      uTexel: { value: new THREE.Vector2(1 / bw, 1 / bh) },
      uOffset: { value: 1.25 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tInput;
      uniform vec2 uTexel;
      uniform float uOffset;
      varying vec2 vUv;

      void main() {
        vec2 d = uTexel * uOffset;
        vec3 sum = texture2D(tInput, vUv).rgb * 0.2;
        sum += texture2D(tInput, vUv + vec2(-d.x, -d.y)).rgb * 0.2;
        sum += texture2D(tInput, vUv + vec2( d.x, -d.y)).rgb * 0.2;
        sum += texture2D(tInput, vUv + vec2(-d.x,  d.y)).rgb * 0.2;
        sum += texture2D(tInput, vUv + vec2( d.x,  d.y)).rgb * 0.2;
        gl_FragColor = vec4(sum, 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
  });

  const compositeMat = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: sceneRT.texture },
      tBloom: { value: bloomA.texture },
      uStrength: { value: defaultStrength },
      uExposure: { value: renderer && renderer.toneMappingExposure ? renderer.toneMappingExposure : 1.15 },
      uIsHdr: { value: isHdr ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tScene;
      uniform sampler2D tBloom;
      uniform float uStrength;
      uniform float uExposure;
      uniform float uIsHdr;
      varying vec2 vUv;

      vec3 acesFilm(vec3 x) {
        const float a = 2.51;
        const float b = 0.03;
        const float c = 2.43;
        const float d = 0.59;
        const float e = 0.14;
        return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
      }

      void main() {
        vec3 base = texture2D(tScene, vUv).rgb;
        vec3 glow = texture2D(tBloom, vUv).rgb * uStrength;
        vec3 col = base + glow;
        if (uIsHdr > 0.5) {
          col = acesFilm(col * uExposure);
          col = pow(max(col, vec3(0.00001)), vec3(1.0 / 2.2));
        } else {
          col = clamp(col, 0.0, 1.0);
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
  });

  const fsMesh = new THREE.Mesh(fsGeo, extractMat);
  fsMesh.frustumCulled = false;
  fsScene.add(fsMesh);

  const lastSceneStats = { calls: 0, triangles: 0, geometries: 0, textures: 0 };

  function captureSceneStats() {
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

  function isActive() {
    if (disposed || !enabled) return false;
    if (!forceEnable && isReducedTier(getQualityProfile())) return false;
    return true;
  }

  function resize(width, height) {
    if (disposed || !(width > 0 && height > 0)) return;
    const dpr = renderer && typeof renderer.getPixelRatio === 'function' ? renderer.getPixelRatio() : 1;
    const rw = Math.max(2, Math.floor(width * dpr));
    const rh = Math.max(2, Math.floor(height * dpr));
    if (rw === curW && rh === curH) return;
    curW = rw;
    curH = rh;
    const nbw = Math.max(2, Math.floor(rw * scale));
    const nbh = Math.max(2, Math.floor(rh * scale));

    sceneRT.setSize(rw, rh);
    bloomA.setSize(nbw, nbh);
    bloomB.setSize(nbw, nbh);
    extractMat.uniforms.uTexel.value.set(1 / rw, 1 / rh);
    kawaseMat.uniforms.uTexel.value.set(1 / nbw, 1 / nbh);
  }

  function render(scene, camera) {
    if (!renderer || !scene || !camera) return false;
    if (!isActive()) {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      captureSceneStats();
      return false;
    }

    const prevToneMapping = renderer.toneMapping;
    const prevAutoClear = renderer.autoClear;
    compositeMat.uniforms.uExposure.value = renderer.toneMappingExposure || 1.15;

    try {
      // 0. Render scene into offscreen RT
      if (isHdr) renderer.toneMapping = THREE.NoToneMapping;
      renderer.setRenderTarget(sceneRT);
      renderer.clear(true, true, false);
      renderer.render(scene, camera);
      captureSceneStats();
      if (isHdr) renderer.toneMapping = prevToneMapping;

      renderer.autoClear = false;

      // 1. Bright-extract + downsample -> bloomA
      fsMesh.material = extractMat;
      extractMat.uniforms.tInput.value = sceneRT.texture;
      renderer.setRenderTarget(bloomA);
      renderer.render(fsScene, fsCam);

      // 2. Kawase blur pass 1 (bloomA -> bloomB)
      fsMesh.material = kawaseMat;
      kawaseMat.uniforms.tInput.value = bloomA.texture;
      kawaseMat.uniforms.uOffset.value = 1.25;
      renderer.setRenderTarget(bloomB);
      renderer.render(fsScene, fsCam);

      // 3. Kawase blur pass 2 (bloomB -> bloomA)
      kawaseMat.uniforms.tInput.value = bloomB.texture;
      kawaseMat.uniforms.uOffset.value = 2.75;
      renderer.setRenderTarget(bloomA);
      renderer.render(fsScene, fsCam);

      // 4. Additive screen composite -> default framebuffer
      fsMesh.material = compositeMat;
      compositeMat.uniforms.tScene.value = sceneRT.texture;
      compositeMat.uniforms.tBloom.value = bloomA.texture;
      renderer.setRenderTarget(null);
      renderer.render(fsScene, fsCam);
    } finally {
      renderer.toneMapping = prevToneMapping;
      renderer.autoClear = prevAutoClear;
      renderer.setRenderTarget(null);
    }

    return true;
  }

  function getLastSceneStats() {
    return {
      calls: lastSceneStats.calls,
      triangles: lastSceneStats.triangles,
      geometries: lastSceneStats.geometries,
      textures: lastSceneStats.textures,
    };
  }

  function setEnabled(v) {
    enabled = Boolean(v);
  }

  function setStrength(v) {
    compositeMat.uniforms.uStrength.value = Math.max(0, Number(v) || 0);
  }

  function setThreshold(v) {
    extractMat.uniforms.uThreshold.value = Math.max(0, Number(v) || 0);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    sceneRT.dispose();
    bloomA.dispose();
    bloomB.dispose();
    fsGeo.dispose();
    extractMat.dispose();
    kawaseMat.dispose();
    compositeMat.dispose();
  }

  return {
    render,
    resize,
    setEnabled,
    setStrength,
    setThreshold,
    isEnabled: isActive,
    getLastSceneStats,
    dispose,
  };
}

// =========================================================================
// 11. 4-Wheel Independent Rally Suspension (GameAny MIT `rally-rig`) (REQ-22)
// =========================================================================
export class RallySuspension4W {
  constructor(opts = {}) {
    const rawOffsets = opts.wheelOffsets || [
      [-0.95, -1.45], // FL
      [0.95, -1.45],  // FR
      [-0.95, 1.45],  // RL
      [0.95, 1.45],   // RR
    ];
    this.wheelOffsets = rawOffsets.slice(0, 4).map((w) =>
      Array.isArray(w) ? [Number(w[0]) || 0, Number(w[1]) || 0] : [Number(w.x) || 0, Number(w.z) || 0]
    );

    this.mass = opts.mass !== undefined ? opts.mass : 1450;
    this.wheelMass = opts.wheelMass !== undefined ? opts.wheelMass : 34;
    this.gravity = opts.gravity !== undefined ? opts.gravity : 9.81;
    this.wheelRadius = opts.wheelRadius !== undefined ? opts.wheelRadius : 0.42;
    this.restLength = opts.restLength !== undefined ? opts.restLength : 0.48;
    this.springStiffness = opts.springStiffness !== undefined ? opts.springStiffness : 28000;
    this.damping = opts.damping !== undefined ? opts.damping : 3600;
    this.tireStiffness = opts.tireStiffness !== undefined ? opts.tireStiffness : 165000;
    this.tireDamping = opts.tireDamping !== undefined ? opts.tireDamping : 1650;
    this.bumpStopStiffness = opts.bumpStopStiffness !== undefined ? opts.bumpStopStiffness : 140000;
    this.maxTravel = opts.maxTravel !== undefined ? opts.maxTravel : 0.24;
    this.maxPitch = opts.maxPitch !== undefined ? opts.maxPitch : 0.16;
    this.maxRoll = opts.maxRoll !== undefined ? opts.maxRoll : 0.19;
    this.brakeDiveGain = opts.brakeDiveGain !== undefined ? opts.brakeDiveGain : 0.095;
    this.accelSquatGain = opts.accelSquatGain !== undefined ? opts.accelSquatGain : 0.06;
    this.cornerRollGain = opts.cornerRollGain !== undefined ? opts.cornerRollGain : 0.135;
    this.substepDt = opts.substepDt || 1 / 240;

    // Moments of inertia derived from wheelbase & track width
    const avgLx2 =
      this.wheelOffsets.reduce((acc, w) => acc + w[0] * w[0], 0) / 4 || 0.9;
    const avgLz2 =
      this.wheelOffsets.reduce((acc, w) => acc + w[1] * w[1], 0) / 4 || 2.1;
    this.pitchInertia = opts.pitchInertia || this.mass * avgLz2 * 1.15;
    this.rollInertia = opts.rollInertia || this.mass * avgLx2 * 1.05;
    this._pitchSpringRef = 4 * this.springStiffness * avgLz2;
    this._rollSpringRef = 4 * this.springStiffness * avgLx2;
    this._staticSag = (this.mass * this.gravity) / (4 * this.springStiffness);
    this._staticTireSag = ((this.mass * 0.25 + this.wheelMass) * this.gravity) / this.tireStiffness;

    this.chassisY = this.wheelRadius - this._staticTireSag + this.restLength;
    this.chassisVy = 0;
    this.pitch = 0;
    this.pitchVel = 0;
    this.roll = 0;
    this.rollVel = 0;
    this.heave = 0;
    this.heaveVel = 0;
    this.groundedCount = 4;

    this.wheelY = new Float32Array(4);
    this.wheelVy = new Float32Array(4);
    this.groundY = new Float32Array(4);
    this.compression = new Float32Array(4);
    this.wheelLoads = new Float32Array(4);
    this.wheelBounces = [0, 0, 0, 0];

    this._acc = 0;
    this._initialized = false;
    this.reset(0, 0, 0, null);
  }

  reset(wx = 0, wz = 0, yaw = 0, sampleGroundY = null) {
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    let sumG = 0;
    for (let i = 0; i < 4; i += 1) {
      const lx = this.wheelOffsets[i][0];
      const lz = this.wheelOffsets[i][1];
      const gx = wx + lx * cosY + lz * sinY;
      const gz = wz - lx * sinY + lz * cosY;
      const gy = typeof sampleGroundY === 'function' ? sampleGroundY(gx, gz) : 0;
      this.groundY[i] = gy;
      this.wheelY[i] = gy + this.wheelRadius - this._staticTireSag;
      this.wheelVy[i] = 0;
      this.compression[i] = 0.5;
      this.wheelLoads[i] = (this.mass * this.gravity) * 0.25;
      this.wheelBounces[i] = 0;
      sumG += gy;
    }
    const avgG = sumG * 0.25;
    this.chassisY = avgG + this.wheelRadius - this._staticTireSag + this.restLength;
    this.chassisVy = 0;
    const frontG = (this.groundY[0] + this.groundY[1]) * 0.5;
    const rearG = (this.groundY[2] + this.groundY[3]) * 0.5;
    const leftG = (this.groundY[0] + this.groundY[2]) * 0.5;
    const rightG = (this.groundY[1] + this.groundY[3]) * 0.5;
    const wb = Math.max(0.5, Math.abs(this.wheelOffsets[2][1] - this.wheelOffsets[0][1]));
    const tw = Math.max(0.5, Math.abs(this.wheelOffsets[1][0] - this.wheelOffsets[0][0]));
    this.pitch = clamp(Math.atan2(frontG - rearG, wb), -this.maxPitch, this.maxPitch);
    this.roll = clamp(Math.atan2(rightG - leftG, tw), -this.maxRoll, this.maxRoll);
    this.pitchVel = 0;
    this.rollVel = 0;
    this.heave = 0;
    this.heaveVel = 0;
    this.groundedCount = 4;
    this._acc = 0;
    this._initialized = Boolean(sampleGroundY);
    return this;
  }

  applyImpulse(heaveVelImpulse = 0, pitchVelImpulse = 0, rollVelImpulse = 0) {
    this.chassisVy += heaveVelImpulse;
    this.heaveVel += heaveVelImpulse;
    this.pitchVel += pitchVelImpulse;
    this.rollVel += rollVelImpulse;
  }

  update(dt, input = {}) {
    const wx = Number(input.wx) || 0;
    const wz = Number(input.wz) || 0;
    const yaw = Number(input.yaw) || 0;
    const steer = clamp(Number(input.steer) || 0, -2, 2);
    const accel = clamp(Number(input.accel) || 0, 0, 2);
    const brake = clamp(Number(input.brake) || 0, 0, 2);
    const speed = Number.isFinite(input.speed) ? input.speed : 12;
    const sampleGroundY = typeof input.sampleGroundY === 'function' ? input.sampleGroundY : null;
    const enabled = input.enabled !== false;

    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    let sumG = 0;
    for (let i = 0; i < 4; i += 1) {
      const lx = this.wheelOffsets[i][0];
      const lz = this.wheelOffsets[i][1];
      const gx = wx + lx * cosY + lz * sinY;
      const gz = wz - lx * sinY + lz * cosY;
      const gy = sampleGroundY ? sampleGroundY(gx, gz) : 0;
      this.groundY[i] = gy;
      sumG += gy;
    }
    const avgG = sumG * 0.25;

    if (!this._initialized) {
      this.reset(wx, wz, yaw, sampleGroundY);
      this._initialized = true;
    }

    if (!enabled) {
      const targetY = avgG + this.wheelRadius - this._staticTireSag + this.restLength;
      this.chassisY += (targetY - this.chassisY) * 0.25;
      this.pitch *= 0.85;
      this.roll *= 0.85;
      this.heave *= 0.85;
      for (let i = 0; i < 4; i += 1) {
        this.wheelBounces[i] *= 0.85;
        this.compression[i] = 0.5;
      }
      return this;
    }

    const h = this.substepDt;
    const minStroke = Math.max(0.12, this.restLength - this.maxTravel);
    const maxStroke = this.restLength + this.maxTravel;
    const speedScale = clamp(Math.abs(speed) / 14, 0.25, 1.35);

    // Inertial weight-transfer moments:
    // Braking dives nose down (negative X-rotation in -Z forward), accel squats rear (positive X-rotation)
    const extPitchTorque = (-brake * this.brakeDiveGain + accel * this.accelSquatGain) * this._pitchSpringRef;
    // Steering right (+steer) produces leftward body roll (positive Z-rotation)
    const extRollTorque = steer * speedScale * this.cornerRollGain * this._rollSpringRef;

    this._acc += Math.min(0.05, Math.max(0, dt || 0));
    let substeps = 0;
    while (this._acc >= h && substeps < 16) {
      this._acc -= h;
      substeps += 1;

      let fy = -this.mass * this.gravity;
      let tauPitch = extPitchTorque - this.pitchVel * this.pitchInertia * 2.4;
      let tauRoll = extRollTorque - this.rollVel * this.rollInertia * 2.8;
      let grounded = 0;

      const sinP = Math.sin(this.pitch);
      const sinR = Math.sin(this.roll);

      for (let i = 0; i < 4; i += 1) {
        const lx = this.wheelOffsets[i][0];
        const lz = this.wheelOffsets[i][1];

        const mountY = this.chassisY - lz * sinP + lx * sinR;
        const mountVy = this.chassisVy - lz * this.pitchVel + lx * this.rollVel;

        const stroke = mountY - this.wheelY[i];
        const rebound = mountVy - this.wheelVy[i];

        let springF =
          this.springStiffness * (this.restLength + this._staticSag - stroke) -
          this.damping * rebound;
        if (stroke < minStroke) {
          springF += (minStroke - stroke) * this.bumpStopStiffness;
        } else if (stroke > maxStroke) {
          springF -= (stroke - maxStroke) * this.bumpStopStiffness * 0.85;
        }

        const tireComp = this.wheelRadius - (this.wheelY[i] - this.groundY[i]);
        let normalF = 0;
        if (tireComp > 0) {
          normalF = Math.max(0, tireComp * this.tireStiffness - this.wheelVy[i] * this.tireDamping);
          grounded += 1;
        }
        this.wheelLoads[i] = normalF;

        const wheelAy = (normalF - springF) / this.wheelMass - this.gravity;
        this.wheelVy[i] += wheelAy * h;
        this.wheelY[i] += this.wheelVy[i] * h;

        const floorMinY = this.groundY[i] + this.wheelRadius * 0.55;
        if (this.wheelY[i] < floorMinY) {
          this.wheelY[i] = floorMinY;
          if (this.wheelVy[i] < 0) this.wheelVy[i] *= -0.15;
        }

        fy += springF;
        tauPitch += -lz * springF;
        tauRoll += lx * springF;
      }

      this.chassisVy += (fy / this.mass) * h;
      this.chassisY += this.chassisVy * h;

      this.pitchVel += (tauPitch / this.pitchInertia) * h;
      this.pitch += this.pitchVel * h;
      if (Math.abs(this.pitch) > this.maxPitch) {
        this.pitch = Math.sign(this.pitch) * this.maxPitch;
        this.pitchVel *= -0.18;
      }

      this.rollVel += (tauRoll / this.rollInertia) * h;
      this.roll += this.rollVel * h;
      if (Math.abs(this.roll) > this.maxRoll) {
        this.roll = Math.sign(this.roll) * this.maxRoll;
        this.rollVel *= -0.18;
      }

      this.groundedCount = grounded;
    }

    const rideHeight = avgG + this.wheelRadius - this._staticTireSag + this.restLength;
    this.heave = clamp(this.chassisY - rideHeight, -this.maxTravel * 1.4, this.maxTravel * 1.4);
    this.heaveVel = this.chassisVy;

    const sinP = Math.sin(this.pitch);
    const sinR = Math.sin(this.roll);
    for (let i = 0; i < 4; i += 1) {
      const lx = this.wheelOffsets[i][0];
      const lz = this.wheelOffsets[i][1];
      const mountY = this.chassisY - lz * sinP + lx * sinR;
      const stroke = mountY - this.wheelY[i];
      const bounce = clamp(this.restLength - stroke, -this.maxTravel, this.maxTravel);
      this.wheelBounces[i] = bounce;
      this.compression[i] = clamp(
        (maxStroke - stroke) / Math.max(0.001, maxStroke - minStroke),
        0,
        1
      );
    }

    return this;
  }
}

// =========================================================================
// 12a. 3D Analytic Two-Bone IK Solver (GameAny MIT `ridge-walker`) (REQ-21)
// =========================================================================
const ikDirScratch = new THREE.Vector3();
const ikPoleScratch = new THREE.Vector3();
const ikPerpScratch = new THREE.Vector3();
const ikRootScratch = new THREE.Vector3();
const ikTargetScratch = new THREE.Vector3();

export function solveTwoBoneIK(rootPos, targetPos, poleVec, len1, len2, out = null) {
  const upper = Math.max(1e-4, Number(len1) || 0.35);
  const lower = Math.max(1e-4, Number(len2) || 0.35);

  ikRootScratch.set(rootPos.x, rootPos.y, rootPos.z);
  ikTargetScratch.set(targetPos.x, targetPos.y, targetPos.z);

  ikDirScratch.subVectors(ikTargetScratch, ikRootScratch);
  const dist = ikDirScratch.length();
  if (dist < 1e-6) {
    ikDirScratch.set(0, -1, 0);
  } else {
    ikDirScratch.multiplyScalar(1 / dist);
  }

  const maxReach = upper + lower;
  const minReach = Math.abs(upper - lower) + 1e-4;
  const reach = clamp(dist, minReach, maxReach - 1e-4);
  const overextended = dist > maxReach;

  const along = (upper * upper - lower * lower + reach * reach) / (2 * reach);
  const bend = Math.sqrt(Math.max(0, upper * upper - along * along));

  if (poleVec) {
    ikPoleScratch.set(poleVec.x, poleVec.y, poleVec.z);
  } else {
    ikPoleScratch.set(0, 0, 1);
  }

  const proj = ikPoleScratch.dot(ikDirScratch);
  ikPerpScratch.copy(ikPoleScratch).addScaledVector(ikDirScratch, -proj);

  if (ikPerpScratch.lengthSq() < 1e-8) {
    // Pole vector collinear with limb axis — pick deterministic orthogonal fallback
    if (Math.abs(ikDirScratch.y) < 0.9) {
      ikPerpScratch.set(0, 1, 0).cross(ikDirScratch);
    } else {
      ikPerpScratch.set(1, 0, 0).cross(ikDirScratch);
    }
  }
  ikPerpScratch.normalize();

  const res = out || {
    root: new THREE.Vector3(),
    joint: new THREE.Vector3(),
    end: new THREE.Vector3(),
    overextended: false,
    reach: 0,
  };

  res.root.copy(ikRootScratch);
  res.joint
    .copy(ikRootScratch)
    .addScaledVector(ikDirScratch, along)
    .addScaledVector(ikPerpScratch, bend);

  const clampedDist = Math.min(dist, maxReach);
  res.end.copy(ikRootScratch).addScaledVector(ikDirScratch, clampedDist);
  res.overextended = overextended;
  res.reach = clampedDist;
  return res;
}

// =========================================================================
// 12b. Lightweight Verlet Wind Scarf Ribbon (GameAny MIT `silk-lab`) (REQ-13)
// =========================================================================
export function createWindScarf(opts = {}) {
  const segments = Math.max(3, (opts.segments !== undefined ? opts.segments : 12) | 0);
  const length = opts.length !== undefined ? opts.length : 1.15;
  const width = opts.width !== undefined ? opts.width : 0.16;
  const segLen = length / segments;
  const gravity = opts.gravity !== undefined ? opts.gravity : 9.81;
  const damping = opts.damping !== undefined ? opts.damping : 0.982;
  const windGain = opts.windGain !== undefined ? opts.windGain : 2.2;
  const iterations = Math.max(1, (opts.iterations !== undefined ? opts.iterations : 5) | 0);
  const dt = opts.substepDt || 1 / 90;
  const origin = cloneVec3Safe(opts.origin, 0, 0, 0);

  const nodeCount = segments + 1;
  const nodes = [];
  for (let i = 0; i < nodeCount; i += 1) {
    const x = origin.x;
    const y = origin.y;
    const z = origin.z + i * segLen;
    nodes.push({
      x,
      y,
      z,
      px: x,
      py: y,
      pz: z,
      weight: i === 0 ? 0 : 1,
    });
  }

  // Build ribbon BufferGeometry (2 vertices per spine node)
  const vertCount = nodeCount * 2;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = new Uint16Array(segments * 6);

  for (let i = 0; i < nodeCount; i += 1) {
    const v = i / segments;
    uvs[i * 4] = 0;
    uvs[i * 4 + 1] = v;
    uvs[i * 4 + 2] = 1;
    uvs[i * 4 + 3] = v;
  }
  for (let i = 0; i < segments; i += 1) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    const o = i * 6;
    indices[o] = a;
    indices[o + 1] = c;
    indices[o + 2] = b;
    indices[o + 3] = b;
    indices[o + 4] = c;
    indices[o + 5] = d;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  const posAttr = new THREE.BufferAttribute(positions, 3);
  const normAttr = new THREE.BufferAttribute(normals, 3);
  geometry.setAttribute('position', posAttr);
  geometry.setAttribute('normal', normAttr);
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

  const material = new THREE.MeshStandardMaterial({
    color: opts.color !== undefined ? opts.color : 0xe11d48,
    roughness: opts.roughness !== undefined ? opts.roughness : 0.72,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  let time = 0;
  let acc = 0;

  function syncRibbonGeometry() {
    for (let i = 0; i < nodeCount; i += 1) {
      const cur = nodes[i];
      const prev = nodes[i > 0 ? i - 1 : 0];
      const next = nodes[i < nodeCount - 1 ? i + 1 : nodeCount - 1];

      let tx = next.x - prev.x;
      let ty = next.y - prev.y;
      let tz = next.z - prev.z;
      const tLen = Math.hypot(tx, ty, tz) || 1;
      tx /= tLen;
      ty /= tLen;
      tz /= tLen;

      // Lateral ribbon vector orthogonal to spine tangent with subtle aero twist
      const twist = Math.sin(time * 7.2 + i * 0.65) * 0.28 * (i / segments);
      const upX = Math.sin(twist);
      const upY = Math.cos(twist);
      const upZ = 0;

      let sx = ty * upZ - tz * upY;
      let sy = tz * upX - tx * upZ;
      let sz = tx * upY - ty * upX;
      let sLen = Math.hypot(sx, sy, sz);
      if (sLen < 1e-4) {
        sx = 1;
        sy = 0;
        sz = 0;
        sLen = 1;
      }
      sx /= sLen;
      sy /= sLen;
      sz /= sLen;

      // Surface normal = tangent x side
      let nx = ty * sz - tz * sy;
      let ny = tz * sx - tx * sz;
      let nz = tx * sy - ty * sx;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;

      const taper = 1 - 0.32 * (i / segments);
      const hw = width * 0.5 * taper;
      const o0 = i * 6;
      const o1 = o0 + 3;

      positions[o0] = cur.x - sx * hw;
      positions[o0 + 1] = cur.y - sy * hw;
      positions[o0 + 2] = cur.z - sz * hw;
      positions[o1] = cur.x + sx * hw;
      positions[o1 + 1] = cur.y + sy * hw;
      positions[o1 + 2] = cur.z + sz * hw;

      normals[o0] = nx;
      normals[o0 + 1] = ny;
      normals[o0 + 2] = nz;
      normals[o1] = nx;
      normals[o1 + 1] = ny;
      normals[o1 + 2] = nz;
    }
    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
  }

  function reset(anchorPos = origin) {
    const ax = anchorPos ? anchorPos.x : 0;
    const ay = anchorPos ? anchorPos.y : 0;
    const az = anchorPos ? anchorPos.z : 0;
    for (let i = 0; i < nodeCount; i += 1) {
      const p = nodes[i];
      p.x = p.px = ax;
      p.y = p.py = ay;
      p.z = p.pz = az + i * segLen;
    }
    acc = 0;
    syncRibbonGeometry();
  }

  function update(seconds, anchorPos = null, windVec = null) {
    const wx = windVec ? Number(windVec.x) || 0 : 0;
    const wy = windVec ? Number(windVec.y) || 0 : 0;
    const wz = windVec ? Number(windVec.z) || 0 : 6.0;
    const windMag = Math.hypot(wx, wy, wz);
    const dt2 = dt * dt;

    if (anchorPos) {
      const root = nodes[0];
      root.x = root.px = anchorPos.x;
      root.y = root.py = anchorPos.y;
      root.z = root.pz = anchorPos.z;
    }

    acc += Math.min(0.06, Math.max(0, seconds || 0));
    let steps = 0;
    while (acc >= dt && steps < 6) {
      acc -= dt;
      time += dt;
      steps += 1;

      // Verlet integration with silk-lab style harmonic wind flutter
      for (let i = 1; i < nodeCount; i += 1) {
        const p = nodes[i];
        const x = p.x;
        const y = p.y;
        const z = p.z;
        const flutter = 1.0 + Math.sin(3.6 * time + i * 0.95) * 0.34 + Math.sin(8.4 * time + i * 1.85) * 0.16;
        const sideOsc = Math.sin(2.8 * time + i * 0.78) * 0.24 * windMag;
        const liftOsc = Math.cos(5.2 * time + i * 1.15) * 0.16 * windMag;

        p.x += damping * (x - p.px) + dt2 * (wx * windGain * flutter + sideOsc);
        p.y += damping * (y - p.py) + dt2 * (wy * windGain * flutter + liftOsc - gravity);
        p.z += damping * (z - p.pz) + dt2 * (wz * windGain * flutter);
        p.px = x;
        p.py = y;
        p.pz = z;
      }

      // Multi-pass structural + soft bend distance constraints
      for (let pass = 0; pass < iterations; pass += 1) {
        for (let i = 0; i < segments; i += 1) {
          const a = nodes[i];
          const b = nodes[i + 1];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dz = b.z - a.z;
          const d = Math.hypot(dx, dy, dz) || 1e-8;
          const wSum = a.weight + b.weight;
          const corr = (1 - segLen / d) / (wSum || 1);
          const u = a.weight * corr;
          const v = b.weight * corr;
          a.x += u * dx;
          a.y += u * dy;
          a.z += u * dz;
          b.x -= v * dx;
          b.y -= v * dy;
          b.z -= v * dz;
        }
        // Soft bend links (i -> i + 2)
        const bendRest = segLen * 2;
        for (let i = 0; i < segments - 1; i += 1) {
          const a = nodes[i];
          const b = nodes[i + 2];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dz = b.z - a.z;
          const d = Math.hypot(dx, dy, dz) || 1e-8;
          const wSum = a.weight + b.weight;
          const corr = (1 - bendRest / d) * 0.16 / (wSum || 1);
          const u = a.weight * corr;
          const v = b.weight * corr;
          a.x += u * dx;
          a.y += u * dy;
          a.z += u * dz;
          b.x -= v * dx;
          b.y -= v * dy;
          b.z -= v * dz;
        }
      }

      // Forward chain inextensibility pass so fast rider motion never over-stretches the root
      for (let i = 0; i < segments; i += 1) {
        const a = nodes[i];
        const b = nodes[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dy, dz) || 1e-8;
        if (d > segLen * 1.02) {
          const s = segLen / d;
          b.x = a.x + dx * s;
          b.y = a.y + dy * s;
          b.z = a.z + dz * s;
        }
      }
    }

    syncRibbonGeometry();
    return nodes;
  }

  function setColor(hex) {
    material.color.set(hex);
  }

  function dispose() {
    geometry.dispose();
    material.dispose();
  }

  syncRibbonGeometry();

  return {
    mesh,
    geometry,
    material,
    nodes,
    update,
    reset,
    setColor,
    dispose,
  };
}

// =========================================================================
// 13. Zero-Allocation Fixed-Slot World Chunk Streamer Ring Buffer (REQ-24, REQ-25)
// =========================================================================
export class WorldChunkStreamer {
  constructor(opts = {}) {
    this.slotCount = Math.max(2, (opts.slotCount !== undefined ? opts.slotCount : 7) | 0);
    this.chunkLen = Math.max(1, Number(opts.chunkLen !== undefined ? opts.chunkLen : 60));
    this.behindSlots = Math.max(0, Math.min(this.slotCount - 1, (opts.behindSlots !== undefined ? opts.behindSlots : 1) | 0));
    this._buildChunk = typeof opts.buildChunk === 'function' ? opts.buildChunk : null;
    this._onRecycle = typeof opts.onRecycle === 'function' ? opts.onRecycle : null;

    this.slots = new Array(this.slotCount);
    this._slotChunk = new Int32Array(this.slotCount);
    this._slotChunk.fill(UNASSIGNED_CHUNK);

    const createSlot = typeof opts.createSlot === 'function' ? opts.createSlot : null;
    for (let i = 0; i < this.slotCount; i += 1) {
      const slot = createSlot
        ? createSlot(i)
        : { slotIndex: i, chunkIndex: UNASSIGNED_CHUNK, startDist: 0, endDist: 0, userData: {} };
      if (slot && typeof slot === 'object') {
        slot.slotIndex = i;
        slot.chunkIndex = UNASSIGNED_CHUNK;
      }
      this.slots[i] = slot;
    }

    this.currentChunkIndex = 0;
    this.minChunkIndex = 0;
    this.maxChunkIndex = -1;
    this.totalBuilt = 0;
    this._initialized = false;
  }

  _ringSlotIndex(chunkIndex) {
    const n = this.slotCount;
    return ((chunkIndex % n) + n) % n;
  }

  reset(playerDist = 0) {
    this._slotChunk.fill(UNASSIGNED_CHUNK);
    for (let i = 0; i < this.slotCount; i += 1) {
      if (this.slots[i] && typeof this.slots[i] === 'object') {
        this.slots[i].chunkIndex = UNASSIGNED_CHUNK;
      }
    }
    this._initialized = false;
    return this.update(playerDist);
  }

  update(playerDist) {
    const curChunk = Math.floor(playerDist / this.chunkLen);
    const baseIndex = curChunk - this.behindSlots;
    this.currentChunkIndex = curChunk;

    if (this._initialized && baseIndex === this.minChunkIndex) {
      return 0;
    }

    let built = 0;
    const n = this.slotCount;
    const len = this.chunkLen;

    for (let offset = 0; offset < n; offset += 1) {
      const ci = baseIndex + offset;
      const si = this._ringSlotIndex(ci);
      const prevCi = this._slotChunk[si];
      if (prevCi !== ci) {
        const slot = this.slots[si];
        if (this._onRecycle && prevCi !== UNASSIGNED_CHUNK) {
          this._onRecycle(slot, prevCi, ci);
        }
        const startDist = ci * len;
        const endDist = startDist + len;
        this._slotChunk[si] = ci;
        if (slot && typeof slot === 'object') {
          slot.chunkIndex = ci;
          slot.startDist = startDist;
          slot.endDist = endDist;
        }
        if (this._buildChunk) {
          this._buildChunk(slot, ci, startDist, endDist);
        }
        built += 1;
        this.totalBuilt += 1;
      }
    }

    this.minChunkIndex = baseIndex;
    this.maxChunkIndex = baseIndex + n - 1;
    this._initialized = true;
    return built;
  }

  getSlotForChunk(chunkIndex) {
    const si = this._ringSlotIndex(chunkIndex);
    return this._slotChunk[si] === chunkIndex ? this.slots[si] : null;
  }

  getSlotAtDist(dist) {
    return this.getSlotForChunk(Math.floor(dist / this.chunkLen));
  }

  forEachSlot(fn) {
    for (let i = 0; i < this.slotCount; i += 1) {
      if (this._slotChunk[i] !== UNASSIGNED_CHUNK) {
        fn(this.slots[i], this._slotChunk[i], i);
      }
    }
  }
}
