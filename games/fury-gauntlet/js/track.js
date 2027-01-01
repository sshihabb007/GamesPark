import {
  THREE,
  createProceduralPBR,
  createVolumetricBeam,
  createEmissiveHalo,
  getGlowSpriteTexture,
  getQualityProfile,
} from '../../../js/three-cinema.js';
import {
  PerlinNoise2D,
  createPlanarReflector,
  createWaterShaderMaterial,
  createAtmosphericSkyDome,
} from '../../../js/three-realism.js';

export const TRACK_LENGTH = 1559;
export const ROAD_HALF_WIDTH = 10.5;

export const TRACK_ZONES = Object.freeze([
  Object.freeze({
    id: 'jaw-gate',
    name: 'JAW GATE · ROTOR RIDGE',
    shortName: 'ROTOR RIDGE',
    startS: 0,
    endS: 240,
    surface: 'dirt',
    fogColor: 0x5c361f,
    fogDensity: 0.0046,
    sunColor: 0xffc882,
    sunIntensity: 2.35,
    ambientColor: 0x9c6c4a,
    ambientIntensity: 0.62,
    hemiSky: 0xffd7a1,
    hemiGround: 0x4a2a18,
  }),
  Object.freeze({
    id: 'rivet-bridge',
    name: 'RIVET BRIDGE',
    shortName: 'RIVET BRIDGE',
    startS: 240,
    endS: 530,
    surface: 'bridge',
    fogColor: 0x48515c,
    fogDensity: 0.0038,
    sunColor: 0xffd59c,
    sunIntensity: 2.45,
    ambientColor: 0x7b8d9e,
    ambientIntensity: 0.68,
    hemiSky: 0xb7d4e8,
    hemiGround: 0x26484d,
  }),
  Object.freeze({
    id: 'foundry-09',
    name: 'FOUNDRY 09',
    shortName: 'FOUNDRY 09',
    startS: 530,
    endS: 880,
    surface: 'foundry',
    fogColor: 0x33160c,
    fogDensity: 0.0068,
    sunColor: 0xff8a3d,
    sunIntensity: 1.65,
    ambientColor: 0x8a4224,
    ambientIntensity: 0.92,
    hemiSky: 0xff8c48,
    hemiGround: 0x441c0e,
  }),
  Object.freeze({
    id: 'chain-gorge',
    name: 'CHAIN GORGE',
    shortName: 'CHAIN GORGE',
    startS: 880,
    endS: 1220,
    surface: 'dirt',
    fogColor: 0x6e3a20,
    fogDensity: 0.0048,
    sunColor: 0xffb86c,
    sunIntensity: 2.5,
    ambientColor: 0xa6623d,
    ambientIntensity: 0.64,
    hemiSky: 0xffc98e,
    hemiGround: 0x522614,
  }),
  Object.freeze({
    id: 'rockfall',
    name: 'ROCKFALL PASS',
    shortName: 'ROCKFALL PASS',
    startS: 1220,
    endS: 1559,
    surface: 'dirt',
    fogColor: 0x4b2117,
    fogDensity: 0.0056,
    sunColor: 0xff925c,
    sunIntensity: 2.15,
    ambientColor: 0x874534,
    ambientIntensity: 0.58,
    hemiSky: 0xffa77a,
    hemiGround: 0x3b1810,
  }),
]);

const ZONE_BLEND_HALF = 20;
const LUT_STEPS = TRACK_LENGTH;
const RIVER_Y = -2.5;

const WET_PUDDLE_SPECS = Object.freeze([
  Object.freeze({
    id: 'puddle-rotor-ridge',
    s: 62,
    lat: 0.8,
    width: 10.6,
    length: 24.0,
    waterColor: 0x26180f,
    skyHorizonColor: 0xe69f63,
    skyZenithColor: 0x3a485c,
    opacity: 0.86,
    distortion: 0.011,
    maxDist: 240,
  }),
  Object.freeze({
    id: 'puddle-rivet-bridge',
    s: 380,
    lat: -1.6,
    width: 13.4,
    length: 30.0,
    waterColor: 0x133840,
    skyHorizonColor: 0xb6e8f0,
    skyZenithColor: 0x32586c,
    opacity: 0.88,
    distortion: 0.013,
    maxDist: 260,
  }),
  Object.freeze({
    id: 'puddle-chain-gorge',
    s: 1084,
    lat: 0.4,
    width: 10.8,
    length: 24.0,
    waterColor: 0x2c170e,
    skyHorizonColor: 0xe89254,
    skyZenithColor: 0x4b332c,
    opacity: 0.85,
    distortion: 0.011,
    maxDist: 240,
  }),
]);

function evaluatePuddleWeight(ws, lat, puddle) {
  const ds = signedDeltaS(ws, puddle.s) / (puddle.length * 0.5);
  const dl = (lat - puddle.lat) / (puddle.width * 0.5);
  const r = Math.hypot(ds, dl);
  return 1 - smoothstep(0.56, 1.04, r);
}

const RAW_CIRCUIT_XZ = [
  [0, 0],
  [0, -100],
  [4, -198],
  [38, -296],
  [108, -380],
  [206, -428],
  [316, -430],
  [412, -374],
  [456, -274],
  [448, -166],
  [388, -76],
  [340, 24],
  [276, 118],
  [172, 166],
  [66, 152],
  [8, 86],
];

const BARREL_LAYOUT = [
  [54, -7.2],
  [58, -8.4],
  [92, 7.6],
  [124, 8.2],
  [188, -7.5],
  [222, 6.8],
  [312, -7.8],
  [428, 7.8],
  [554, -6.8],
  [558, -8.0],
  [561, -6.5],
  [616, 4.2],
  [620, 5.4],
  [678, -4.6],
  [682, -5.8],
  [738, 6.4],
  [742, 7.5],
  [745, 5.8],
  [788, -7.6],
  [848, 6.6],
  [934, -7.4],
  [986, 6.2],
  [1042, -5.5],
  [1046, -6.8],
  [1128, 7.4],
  [1192, -6.4],
  [1276, 7.2],
  [1454, -6.8],
];

const NITRO_LAYOUT = [
  [74, 0.0],
  [146, 5.8],
  [264, -3.2],
  [384, 0.0],
  [504, 3.8],
  [602, 2.4],
  [696, -2.6],
  [814, -5.6],
  [948, 3.6],
  [1066, -3.4],
  [1176, 2.8],
  [1296, 4.2],
  [1366, 6.2],
  [1492, -2.4],
];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

function wrapS(s) {
  const r = s % TRACK_LENGTH;
  return r < 0 ? r + TRACK_LENGTH : r;
}

function signedDeltaS(a, b) {
  let d = wrapS(a) - wrapS(b);
  if (d > TRACK_LENGTH * 0.5) d -= TRACK_LENGTH;
  else if (d < -TRACK_LENGTH * 0.5) d += TRACK_LENGTH;
  return d;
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

function hasCanvasDOM() {
  return typeof document !== 'undefined' && typeof document.createElement === 'function';
}

function createSolidTexture(r, g, b, a = 255, isColor = true) {
  const tex = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createProceduralDataNormal(seed = 101) {
  const size = 8;
  const data = new Uint8Array(size * size * 4);
  const rand = mulberry32(seed);
  for (let i = 0; i < size * size; i += 1) {
    const nx = (rand() - 0.5) * 0.32;
    const ny = (rand() - 0.5) * 0.32;
    const nz = Math.sqrt(Math.max(0.2, 1 - nx * nx - ny * ny));
    const o = i * 4;
    data[o] = Math.round((nx * 0.5 + 0.5) * 255);
    data[o + 1] = Math.round((ny * 0.5 + 0.5) * 255);
    data[o + 2] = Math.round((nz * 0.5 + 0.5) * 255);
    data[o + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createProceduralDataRoughness(minVal = 190, maxVal = 242, seed = 202) {
  const size = 8;
  const data = new Uint8Array(size * size * 4);
  const rand = mulberry32(seed);
  for (let i = 0; i < size * size; i += 1) {
    const v = Math.round(minVal + rand() * (maxVal - minVal));
    const o = i * 4;
    data[o] = v;
    data[o + 1] = v;
    data[o + 2] = v;
    data[o + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createCanvasTexture(w, h, drawFn, opts = {}) {
  if (!hasCanvasDOM()) {
    const c = new THREE.Color(opts.fallbackColor ?? 0x7a5c44);
    return createSolidTexture(
      Math.round(c.r * 255),
      Math.round(c.g * 255),
      Math.round(c.b * 255),
      255,
      opts.isColor !== false
    );
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = opts.wrapS ?? THREE.RepeatWrapping;
  tex.wrapT = opts.wrapT ?? THREE.RepeatWrapping;
  if (opts.repeatX !== undefined || opts.repeatY !== undefined) {
    tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  }
  tex.anisotropy = opts.anisotropy ?? 4;
  tex.colorSpace = opts.isColor !== false ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createNormalMapFromHeight(w, h, drawHeightFn, opts = {}) {
  if (!hasCanvasDOM()) {
    return createProceduralDataNormal(opts.seed ?? 303);
  }
  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = w;
  heightCanvas.height = h;
  const hctx = heightCanvas.getContext('2d');
  drawHeightFn(hctx, w, h);

  const src = hctx.getImageData(0, 0, w, h).data;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const octx = outCanvas.getContext('2d');
  const img = octx.createImageData(w, h);
  const dst = img.data;
  const strength = opts.strength ?? 2.8;

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const inv = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * inv * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = opts.wrapS ?? THREE.RepeatWrapping;
  tex.wrapT = opts.wrapT ?? THREE.RepeatWrapping;
  if (opts.repeatX !== undefined || opts.repeatY !== undefined) {
    tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  }
  tex.anisotropy = opts.anisotropy ?? 4;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createRoughnessMap(w, h, drawFn, opts = {}) {
  if (!hasCanvasDOM()) {
    return createProceduralDataRoughness(opts.minVal ?? 180, opts.maxVal ?? 240, opts.seed ?? 404);
  }
  return createCanvasTexture(w, h, drawFn, {
    ...opts,
    isColor: false,
  });
}

function safeProceduralPBR(kind, size, rx, ry) {
  if (!hasCanvasDOM()) {
    return {
      map: createSolidTexture(90, 96, 104, 255, true),
      normalMap: createSolidTexture(128, 128, 255, 255, false),
      roughnessMap: createSolidTexture(150, 150, 150, 255, false),
    };
  }
  return createProceduralPBR(kind, size, rx, ry);
}

function safeEmissiveHalo(color, scale, opacity) {
  if (!hasCanvasDOM()) {
    const mat = new THREE.SpriteMaterial({
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(scale, scale, 1);
    return sp;
  }
  return createEmissiveHalo(color, scale, opacity);
}

function mergeIndexedGeometries(geos) {
  let totalVerts = 0;
  let totalIndices = 0;
  for (let i = 0; i < geos.length; i += 1) {
    const g = geos[i];
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIndices);

  let vOff = 0;
  let iOff = 0;
  for (let i = 0; i < geos.length; i += 1) {
    const g = geos[i];
    const pArr = g.attributes.position.array;
    const nArr = g.attributes.normal ? g.attributes.normal.array : null;
    const uArr = g.attributes.uv ? g.attributes.uv.array : null;
    const vCount = g.attributes.position.count;

    positions.set(pArr, vOff * 3);
    if (nArr) normals.set(nArr, vOff * 3);
    if (uArr) uvs.set(uArr, vOff * 2);

    if (g.index) {
      const idxArr = g.index.array;
      for (let k = 0; k < idxArr.length; k += 1) {
        indices[iOff + k] = idxArr[k] + vOff;
      }
      iOff += idxArr.length;
    } else {
      for (let k = 0; k < vCount; k += 1) {
        indices[iOff + k] = k + vOff;
      }
      iOff += vCount;
    }
    vOff += vCount;
    g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  return out;
}

function buildElevationAtS(s) {
  let y = 0;
  y += 8.0 * smoothstep(142, 236, s);
  const bU = clamp((s - 240) / 290, 0, 1);
  if (s > 240 && s < 530) {
    y += 1.4 * Math.sin(Math.PI * bU);
  }
  y -= 4.0 * smoothstep(535, 865, s);
  y -= 2.2 * smoothstep(890, 1060, s);
  y += 1.6 * smoothstep(1080, 1225, s);
  y -= 3.4 * smoothstep(1360, 1505, s);
  return y;
}

function buildClosedCircuitCurve() {
  const chords = [0];
  for (let i = 1; i <= RAW_CIRCUIT_XZ.length; i += 1) {
    const a = RAW_CIRCUIT_XZ[i - 1];
    const b = RAW_CIRCUIT_XZ[i % RAW_CIRCUIT_XZ.length];
    chords.push(chords[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const totalChord = chords[chords.length - 1];

  let scale = 1.0;
  let curve = null;
  for (let iter = 0; iter < 6; iter += 1) {
    const pts = RAW_CIRCUIT_XZ.map(([x, z], idx) => {
      const approxS = (chords[idx] / totalChord) * TRACK_LENGTH;
      return new THREE.Vector3(x * scale, buildElevationAtS(approxS), z * scale);
    });
    curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5);
    curve.arcLengthDivisions = 4000;
    const len = curve.getLength();
    scale *= TRACK_LENGTH / len;
  }
  return curve;
}

function buildTrackLUT(curve) {
  const n = LUT_STEPS;
  const posX = new Float32Array(n);
  const posY = new Float32Array(n);
  const posZ = new Float32Array(n);
  const tanX = new Float32Array(n);
  const tanY = new Float32Array(n);
  const tanZ = new Float32Array(n);
  const rightX = new Float32Array(n);
  const rightY = new Float32Array(n);
  const rightZ = new Float32Array(n);
  const upX = new Float32Array(n);
  const upY = new Float32Array(n);
  const upZ = new Float32Array(n);
  const bankArr = new Float32Array(n);
  const curvArr = new Float32Array(n);

  const tmpP = new THREE.Vector3();
  const tmpT = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const r0 = new THREE.Vector3();
  const u0 = new THREE.Vector3();

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < n; i += 1) {
    const u = i / n;
    curve.getPointAt(u, tmpP);
    curve.getTangentAt(u, tmpT).normalize();
    posX[i] = tmpP.x;
    posY[i] = tmpP.y;
    posZ[i] = tmpP.z;
    tanX[i] = tmpT.x;
    tanY[i] = tmpT.y;
    tanZ[i] = tmpT.z;
    if (tmpP.x < minX) minX = tmpP.x;
    if (tmpP.x > maxX) maxX = tmpP.x;
    if (tmpP.z < minZ) minZ = tmpP.z;
    if (tmpP.z > maxZ) maxZ = tmpP.z;
  }

  for (let i = 0; i < n; i += 1) {
    const prev = (i - 3 + n) % n;
    const next = (i + 3) % n;
    const dtx = tanX[next] - tanX[prev];
    const dtz = tanZ[next] - tanZ[prev];
    const rx = -tanZ[i];
    const rz = tanX[i];
    const rLen = Math.hypot(rx, rz) || 1;
    const signedCurv = (dtx * (rx / rLen) + dtz * (rz / rLen)) / 6.0;
    curvArr[i] = signedCurv;

    const s = i;
    const bridgeMask = smoothstep(225, 250, s) * (1 - smoothstep(520, 545, s));
    const foundryMask = smoothstep(525, 550, s) * (1 - smoothstep(870, 895, s));
    const startMask = smoothstep(0, 35, s) * (1 - smoothstep(1524, 1559, s));
    const bankWeight = (1 - bridgeMask) * (1 - foundryMask) * startMask;
    const bank = clamp(signedCurv * 5.2, -0.075, 0.075) * bankWeight;
    bankArr[i] = bank;

    tmpT.set(tanX[i], tanY[i], tanZ[i]).normalize();
    r0.crossVectors(tmpT, worldUp).normalize();
    u0.crossVectors(r0, tmpT).normalize();

    const cb = Math.cos(bank);
    const sb = Math.sin(bank);
    rightX[i] = r0.x * cb - u0.x * sb;
    rightY[i] = r0.y * cb - u0.y * sb;
    rightZ[i] = r0.z * cb - u0.z * sb;

    upX[i] = u0.x * cb + r0.x * sb;
    upY[i] = u0.y * cb + r0.y * sb;
    upZ[i] = u0.z * cb + r0.z * sb;
  }

  return {
    n,
    posX,
    posY,
    posZ,
    tanX,
    tanY,
    tanZ,
    rightX,
    rightY,
    rightZ,
    upX,
    upY,
    upZ,
    bankArr,
    curvArr,
    bounds: { minX, maxX, minZ, maxZ },
  };
}

function getZoneForWrappedS(s) {
  for (let i = 0; i < TRACK_ZONES.length; i += 1) {
    const z = TRACK_ZONES[i];
    if (s >= z.startS && s < z.endS) return z;
  }
  return TRACK_ZONES[0];
}

function createTrackTextures() {
  const dirtAlbedo = createCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      const rand = mulberry32(1017);
      ctx.fillStyle = '#8b5d3b';
      ctx.fillRect(0, 0, w, h);

      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0.0, '#6a4329');
      grad.addColorStop(0.12, '#9a6a42');
      grad.addColorStop(0.5, '#a8774d');
      grad.addColorStop(0.88, '#9a6a42');
      grad.addColorStop(1.0, '#6a4329');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 4200; i += 1) {
        const x = rand() * w;
        const y = rand() * h;
        const sz = 1 + rand() * 3.8;
        const v = Math.floor((rand() - 0.5) * 44);
        ctx.fillStyle = `rgb(${144 + v},${96 + Math.floor(v * 0.7)},${62 + Math.floor(v * 0.5)})`;
        ctx.fillRect(x, y, sz, sz);
      }

      const ruts = [w * 0.24, w * 0.36, w * 0.64, w * 0.76];
      for (const rx of ruts) {
        const rg = ctx.createLinearGradient(rx - 30, 0, rx + 30, 0);
        rg.addColorStop(0, 'rgba(64,38,22,0)');
        rg.addColorStop(0.5, 'rgba(54,31,17,0.55)');
        rg.addColorStop(1, 'rgba(64,38,22,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(rx - 30, 0, 60, h);
      }

      ctx.strokeStyle = 'rgba(55,32,18,0.36)';
      ctx.lineWidth = 1.6;
      for (let c = 0; c < 18; c += 1) {
        let cx = rand() * w;
        let cy = rand() * h;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        for (let k = 0; k < 5; k += 1) {
          cx += (rand() - 0.5) * 34;
          cy += 10 + rand() * 28;
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(230,192,135,0.22)';
      ctx.fillRect(w * 0.04, 0, 10, h);
      ctx.fillRect(w * 0.96 - 10, 0, 10, h);
    },
    { fallbackColor: 0x946540 }
  );

  const dirtNormal = createNormalMapFromHeight(
    512,
    512,
    (ctx, w, h) => {
      const rand = mulberry32(2029);
      ctx.fillStyle = '#828282';
      ctx.fillRect(0, 0, w, h);

      for (let y = 0; y < h; y += 6) {
        const wave = Math.sin((y / h) * Math.PI * 16) * 16 + Math.cos((y / h) * Math.PI * 30) * 8;
        const g = Math.round(clamp(128 + wave, 86, 172));
        ctx.fillStyle = `rgba(${g},${g},${g},0.42)`;
        ctx.fillRect(0, y, w, 5);
      }

      for (let i = 0; i < 6400; i += 1) {
        const g = Math.floor(62 + rand() * 138);
        const sz = 1.5 + rand() * 3.8;
        ctx.fillStyle = `rgb(${g},${g},${g})`;
        ctx.fillRect(rand() * w, rand() * h, sz, sz);
      }

      const ruts = [w * 0.24, w * 0.36, w * 0.64, w * 0.76];
      for (const rx of ruts) {
        const rg = ctx.createLinearGradient(rx - 30, 0, rx + 30, 0);
        rg.addColorStop(0.0, 'rgba(130,130,130,0)');
        rg.addColorStop(0.22, 'rgba(218,218,218,0.85)');
        rg.addColorStop(0.5, 'rgba(28,28,28,0.92)');
        rg.addColorStop(0.78, 'rgba(218,218,218,0.85)');
        rg.addColorStop(1.0, 'rgba(130,130,130,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(rx - 30, 0, 60, h);

        ctx.fillStyle = 'rgba(155,155,155,0.28)';
        for (let y = 0; y < h; y += 16) {
          ctx.fillRect(rx - 10, y, 8, 4);
          ctx.fillRect(rx + 2, y + 8, 8, 4);
        }
      }

      ctx.strokeStyle = '#202020';
      ctx.lineWidth = 2.0;
      for (let c = 0; c < 22; c += 1) {
        let cx = rand() * w;
        let cy = rand() * h;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        for (let k = 0; k < 5; k += 1) {
          cx += (rand() - 0.5) * 32;
          cy += 12 + rand() * 24;
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }
    },
    { strength: 3.1, seed: 2029 }
  );

  const dirtRoughness = createRoughnessMap(
    512,
    512,
    (ctx, w, h) => {
      const rand = mulberry32(2113);
      ctx.fillStyle = 'rgb(232,232,232)';
      ctx.fillRect(0, 0, w, h);

      const shoulderGrad = ctx.createLinearGradient(0, 0, w, 0);
      shoulderGrad.addColorStop(0.0, 'rgb(245,245,245)');
      shoulderGrad.addColorStop(0.12, 'rgb(228,228,228)');
      shoulderGrad.addColorStop(0.5, 'rgb(220,220,220)');
      shoulderGrad.addColorStop(0.88, 'rgb(228,228,228)');
      shoulderGrad.addColorStop(1.0, 'rgb(245,245,245)');
      ctx.fillStyle = shoulderGrad;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 4200; i += 1) {
        const v = Math.floor(214 + rand() * 31);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 4, 2 + rand() * 4);
      }

      const ruts = [w * 0.24, w * 0.36, w * 0.64, w * 0.76];
      for (const rx of ruts) {
        for (let p = 0; p < 3; p += 1) {
          const py = rand() * h;
          const ry = 28 + rand() * 52;
          const rg = ctx.createRadialGradient(rx, py, 3, rx, py, ry);
          rg.addColorStop(0.0, 'rgba(54,54,54,0.88)');
          rg.addColorStop(0.55, 'rgba(84,84,84,0.55)');
          rg.addColorStop(1.0, 'rgba(224,224,224,0)');
          ctx.fillStyle = rg;
          ctx.fillRect(rx - 28, py - ry, 56, ry * 2);
        }
      }
    },
    { minVal: 214, maxVal: 245, seed: 2113 }
  );

  const bridgeAlbedo = createCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      const rand = mulberry32(3037);
      ctx.fillStyle = '#3c434d';
      ctx.fillRect(0, 0, w, h);

      const cols = 4;
      const rows = 4;
      const pw = w / cols;
      const ph = h / rows;
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const v = Math.floor(54 + rand() * 18);
          ctx.fillStyle = `rgb(${v},${v + 5},${v + 11})`;
          ctx.fillRect(c * pw + 3, r * ph + 3, pw - 6, ph - 6);
          ctx.strokeStyle = '#1b1f25';
          ctx.lineWidth = 3;
          ctx.strokeRect(c * pw + 2, r * ph + 2, pw - 4, ph - 4);

          ctx.fillStyle = '#737f8e';
          for (let rx = 12; rx < pw - 8; rx += 22) {
            ctx.beginPath();
            ctx.arc(c * pw + rx, r * ph + 10, 2.5, 0, Math.PI * 2);
            ctx.arc(c * pw + rx, (r + 1) * ph - 10, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      for (let i = 0; i < 160; i += 1) {
        ctx.fillStyle = `rgba(132,68,32,${(0.08 + rand() * 0.16).toFixed(2)})`;
        ctx.fillRect(rand() * w, rand() * h, 10 + rand() * 34, 8 + rand() * 28);
      }

      ctx.fillStyle = 'rgba(20,24,28,0.34)';
      ctx.fillRect(w * 0.23, 0, w * 0.12, h);
      ctx.fillRect(w * 0.65, 0, w * 0.12, h);

      ctx.fillStyle = 'rgba(240,185,55,0.72)';
      for (let y = 12; y < h; y += 64) {
        ctx.fillRect(w * 0.494, y, w * 0.012, 34);
      }

      const drawHazardEdge = (x0, bw) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x0, 0, bw, h);
        ctx.clip();
        ctx.fillStyle = '#e8b322';
        ctx.fillRect(x0, 0, bw, h);
        ctx.fillStyle = '#14171c';
        for (let y = -bw; y < h + bw; y += 36) {
          ctx.beginPath();
          ctx.moveTo(x0, y);
          ctx.lineTo(x0 + bw, y + 20);
          ctx.lineTo(x0 + bw, y + 38);
          ctx.lineTo(x0, y + 18);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      };
      drawHazardEdge(0, 34);
      drawHazardEdge(w - 34, 34);
    },
    { fallbackColor: 0x454e59 }
  );

  const bridgeNormal = createNormalMapFromHeight(
    512,
    512,
    (ctx, w, h) => {
      const rand = mulberry32(3191);
      ctx.fillStyle = '#8c8c8c';
      ctx.fillRect(0, 0, w, h);

      const cols = 4;
      const rows = 4;
      const pw = w / cols;
      const ph = h / rows;

      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const x0 = c * pw;
          const y0 = r * ph;
          ctx.strokeStyle = '#181818';
          ctx.lineWidth = 4;
          ctx.strokeRect(x0 + 2, y0 + 2, pw - 4, ph - 4);

          ctx.strokeStyle = '#b6b6b6';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x0 + 5, y0 + 5, pw - 10, ph - 10);

          ctx.fillStyle = '#ececec';
          for (let rx = 12; rx < pw - 8; rx += 22) {
            ctx.beginPath();
            ctx.arc(x0 + rx, y0 + 10, 3.2, 0, Math.PI * 2);
            ctx.arc(x0 + rx, y0 + ph - 10, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
          for (let ry = 24; ry < ph - 16; ry += 22) {
            ctx.beginPath();
            ctx.arc(x0 + 10, y0 + ry, 3.0, 0, Math.PI * 2);
            ctx.arc(x0 + pw - 10, y0 + ry, 3.0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      ctx.fillStyle = '#d8d8d8';
      for (let y = 16; y < h - 12; y += 16) {
        for (let x = 16; x < w - 12; x += 16) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(((x + y) % 32 === 0 ? 1 : -1) * Math.PI * 0.25);
          ctx.fillRect(-4.5, -1.4, 9.0, 2.8);
          ctx.restore();
        }
      }

      for (let i = 0; i < 650; i += 1) {
        const g = Math.floor(110 + rand() * 48);
        ctx.fillStyle = `rgba(${g},${g},${g},0.35)`;
        ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 6 + rand() * 18);
      }
    },
    { strength: 2.85, seed: 3191 }
  );

  const bridgeRoughness = createRoughnessMap(
    512,
    512,
    (ctx, w, h) => {
      const rand = mulberry32(3259);
      ctx.fillStyle = 'rgb(112,112,112)';
      ctx.fillRect(0, 0, w, h);

      for (const tx of [w * 0.29, w * 0.71]) {
        const tg = ctx.createLinearGradient(tx - 44, 0, tx + 44, 0);
        tg.addColorStop(0.0, 'rgba(112,112,112,0)');
        tg.addColorStop(0.5, 'rgba(54,54,54,0.88)');
        tg.addColorStop(1.0, 'rgba(112,112,112,0)');
        ctx.fillStyle = tg;
        ctx.fillRect(tx - 44, 0, 88, h);
      }

      for (let p = 0; p < 14; p += 1) {
        const px = 42 + rand() * (w - 84);
        const py = rand() * h;
        const rad = 22 + rand() * 58;
        const pg = ctx.createRadialGradient(px, py, 3, px, py, rad);
        pg.addColorStop(0.0, 'rgba(40,40,40,0.92)');
        pg.addColorStop(0.6, 'rgba(66,66,66,0.62)');
        pg.addColorStop(1.0, 'rgba(112,112,112,0)');
        ctx.fillStyle = pg;
        ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
      }

      for (let i = 0; i < 110; i += 1) {
        const v = Math.floor(196 + rand() * 38);
        ctx.fillStyle = `rgba(${v},${v},${v},0.48)`;
        ctx.fillRect(rand() * w, rand() * h, 10 + rand() * 32, 8 + rand() * 26);
      }

      ctx.fillStyle = 'rgb(218,218,218)';
      ctx.fillRect(0, 0, 34, h);
      ctx.fillRect(w - 34, 0, 34, h);
    },
    { minVal: 42, maxVal: 190, seed: 3259 }
  );

  const foundryAlbedo = createCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      const rand = mulberry32(4049);
      ctx.fillStyle = '#231c1a';
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 2000; i += 1) {
        const v = Math.floor(24 + rand() * 34);
        ctx.fillStyle = `rgb(${v + 8},${v + 2},${v})`;
        ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 5, 2 + rand() * 5);
      }

      ctx.strokeStyle = '#120d0c';
      ctx.lineWidth = 4;
      for (let y = 0; y < h; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      ctx.fillStyle = '#332926';
      ctx.fillRect(w * 0.42, 0, w * 0.16, h);
      ctx.strokeStyle = '#1a1311';
      ctx.lineWidth = 3;
      for (let y = 8; y < h; y += 20) {
        ctx.beginPath();
        ctx.moveTo(w * 0.43, y);
        ctx.lineTo(w * 0.57, y);
        ctx.stroke();
      }

      const drawEmberEdge = (x0, bw) => {
        const eg = ctx.createLinearGradient(x0, 0, x0 + bw, 0);
        eg.addColorStop(0, '#ff641a');
        eg.addColorStop(0.4, '#b83c10');
        eg.addColorStop(1, '#261a17');
        ctx.fillStyle = eg;
        ctx.fillRect(x0, 0, bw, h);
        ctx.fillStyle = '#140e0d';
        for (let y = 0; y < h; y += 24) {
          ctx.fillRect(x0, y, bw, 8);
        }
      };
      drawEmberEdge(0, 30);
      drawEmberEdge(w - 30, 30);
    },
    { fallbackColor: 0x2a201d }
  );

  const foundryNormal = createNormalMapFromHeight(
    512,
    512,
    (ctx, w, h) => {
      const rand = mulberry32(4177);
      ctx.fillStyle = '#8e8e8e';
      ctx.fillRect(0, 0, w, h);

      for (let y = 0; y < h; y += 64) {
        ctx.fillStyle = '#1c1c1c';
        ctx.fillRect(0, y, w, 4);
        ctx.fillStyle = '#c4c4c4';
        ctx.fillRect(0, y + 4, w, 2);
        for (let x = 16; x < w; x += 64) {
          ctx.fillStyle = '#ececec';
          ctx.beginPath();
          ctx.arc(x, y + 12, 3.4, 0, Math.PI * 2);
          ctx.arc(x + 32, y + 52, 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      for (let x = 64; x < w; x += 128) {
        ctx.fillStyle = '#202020';
        ctx.fillRect(x, 0, 3, h);
      }

      ctx.fillStyle = '#222222';
      ctx.fillRect(w * 0.42, 0, w * 0.16, h);
      ctx.fillStyle = '#d4d4d4';
      for (let y = 6; y < h; y += 16) {
        ctx.fillRect(w * 0.425, y, w * 0.15, 6);
      }
      ctx.fillRect(w * 0.494, 0, w * 0.012, h);

      for (const gx of [0, w - 30]) {
        ctx.fillStyle = '#303030';
        ctx.fillRect(gx, 0, 30, h);
        ctx.fillStyle = '#c8c8c8';
        for (let y = 0; y < h; y += 24) {
          ctx.fillRect(gx, y, 30, 8);
        }
      }

      for (let i = 0; i < 1600; i += 1) {
        const g = Math.floor(110 + rand() * 54);
        ctx.fillStyle = `rgba(${g},${g},${g},0.35)`;
        ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 4, 2 + rand() * 4);
      }
    },
    { strength: 2.95, seed: 4177 }
  );

  const foundryRoughness = createRoughnessMap(
    512,
    512,
    (ctx, w, h) => {
      const rand = mulberry32(4337);
      ctx.fillStyle = 'rgb(144,144,144)';
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 1400; i += 1) {
        const v = Math.floor(185 + rand() * 46);
        ctx.fillStyle = `rgba(${v},${v},${v},0.42)`;
        ctx.fillRect(rand() * w, rand() * h, 3 + rand() * 8, 3 + rand() * 8);
      }

      for (let p = 0; p < 16; p += 1) {
        const px = 38 + rand() * (w - 76);
        const py = rand() * h;
        const rad = 24 + rand() * 56;
        const og = ctx.createRadialGradient(px, py, 2, px, py, rad);
        og.addColorStop(0.0, 'rgba(36,36,36,0.94)');
        og.addColorStop(0.55, 'rgba(58,58,58,0.72)');
        og.addColorStop(1.0, 'rgba(144,144,144,0)');
        ctx.fillStyle = og;
        ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
      }

      ctx.fillStyle = 'rgba(72,72,72,0.55)';
      ctx.fillRect(w * 0.42, 0, w * 0.16, h);
    },
    { minVal: 38, maxVal: 224, seed: 4337 }
  );

  const foundryWallNormal = createNormalMapFromHeight(
    512,
    512,
    (ctx, w, h) => {
      const rand = mulberry32(4651);
      ctx.fillStyle = '#848484';
      ctx.fillRect(0, 0, w, h);

      const cols = 4;
      const rows = 8;
      const pw = w / cols;
      const ph = h / rows;
      for (let r = 0; r < rows; r += 1) {
        const shift = (r % 2) * (pw * 0.5);
        for (let c = -1; c <= cols; c += 1) {
          const x0 = c * pw + shift;
          const y0 = r * ph;
          ctx.strokeStyle = '#181818';
          ctx.lineWidth = 4;
          ctx.strokeRect(x0 + 2, y0 + 2, pw - 4, ph - 4);
          ctx.fillStyle = '#e8e8e8';
          for (let bx = 12; bx < pw - 8; bx += 26) {
            ctx.beginPath();
            ctx.arc(x0 + bx, y0 + 9, 2.8, 0, Math.PI * 2);
            ctx.arc(x0 + bx, y0 + ph - 9, 2.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      ctx.fillStyle = '#b4b4b4';
      for (let x = 0; x < w; x += 128) {
        ctx.fillRect(x + 56, 0, 14, h);
      }

      for (let i = 0; i < 1200; i += 1) {
        const g = Math.floor(96 + rand() * 64);
        ctx.fillStyle = `rgba(${g},${g},${g},0.34)`;
        ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 5, 2 + rand() * 5);
      }
    },
    { strength: 2.75, seed: 4651 }
  );

  const foundryWallRoughness = createRoughnessMap(
    512,
    512,
    (ctx, w, h) => {
      const rand = mulberry32(4783);
      ctx.fillStyle = 'rgb(156,156,156)';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 42; i += 1) {
        const v = Math.floor(68 + rand() * 140);
        ctx.fillStyle = `rgba(${v},${v},${v},0.42)`;
        ctx.fillRect(rand() * w, rand() * h, 18 + rand() * 64, 14 + rand() * 48);
      }
      for (let s = 0; s < 24; s += 1) {
        ctx.fillStyle = 'rgba(46,46,46,0.52)';
        ctx.fillRect(rand() * w, rand() * h, 6 + rand() * 14, 34 + rand() * 96);
      }
    },
    { minVal: 66, maxVal: 215, seed: 4783 }
  );

  const sandstoneAlbedo = createCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      const rand = mulberry32(5051);
      ctx.fillStyle = '#9a5836';
      ctx.fillRect(0, 0, w, h);

      for (let y = 0; y < h; y += 10) {
        const bh = 8 + rand() * 18;
        const r = Math.floor(132 + rand() * 64);
        const g = Math.floor(68 + rand() * 44);
        const b = Math.floor(40 + rand() * 28);
        ctx.fillStyle = `rgba(${r},${g},${b},0.72)`;
        ctx.fillRect(0, y, w, bh);
      }

      for (let i = 0; i < 2400; i += 1) {
        const v = Math.floor((rand() - 0.5) * 50);
        ctx.fillStyle = `rgba(${145 + v},${84 + Math.floor(v * 0.6)},${52 + Math.floor(v * 0.5)},0.45)`;
        ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 7, 2 + rand() * 4);
      }

      ctx.strokeStyle = 'rgba(38,18,10,0.52)';
      ctx.lineWidth = 2.2;
      for (let c = 0; c < 22; c += 1) {
        let cx = rand() * w;
        let cy = rand() * h;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        for (let k = 0; k < 5; k += 1) {
          cx += (rand() - 0.5) * 40;
          cy += 12 + rand() * 26;
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }
    },
    { fallbackColor: 0x995735 }
  );

  const sandstoneNormal = createNormalMapFromHeight(
    512,
    512,
    (ctx, w, h) => {
      const rand = mulberry32(6067);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);

      let y = 0;
      while (y < h) {
        const bh = 8 + rand() * 20;
        const g = Math.floor(46 + rand() * 164);
        ctx.fillStyle = `rgb(${g},${g},${g})`;
        ctx.fillRect(0, y, w, bh);
        ctx.fillStyle = '#1e1e1e';
        ctx.fillRect(0, y + bh - 2, w, 2);
        y += bh;
      }

      for (let i = 0; i < 4600; i += 1) {
        const g = Math.floor(54 + rand() * 148);
        ctx.fillStyle = `rgba(${g},${g},${g},0.45)`;
        ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 8, 1.5 + rand() * 3.5);
      }

      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 2.6;
      for (let c = 0; c < 28; c += 1) {
        let cx = rand() * w;
        let cy = rand() * h;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        for (let k = 0; k < 5; k += 1) {
          cx += (rand() - 0.5) * 34;
          cy += 14 + rand() * 28;
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }
    },
    { strength: 3.2, seed: 6067 }
  );

  const sandstoneRoughness = createRoughnessMap(
    512,
    512,
    (ctx, w, h) => {
      const rand = mulberry32(6203);
      ctx.fillStyle = 'rgb(236,236,236)';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 12) {
        const v = Math.floor(216 + rand() * 29);
        ctx.fillStyle = `rgba(${v},${v},${v},0.72)`;
        ctx.fillRect(0, y, w, 8 + rand() * 14);
      }
      for (let i = 0; i < 2400; i += 1) {
        const v = Math.floor(214 + rand() * 32);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 6, 2 + rand() * 4);
      }
    },
    { minVal: 216, maxVal: 246, seed: 6203 }
  );

  const contactAoTex = createCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const g = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.1, w * 0.5, h * 0.5, w * 0.49);
      g.addColorStop(0.0, 'rgba(10,6,4,0.92)');
      g.addColorStop(0.45, 'rgba(14,9,6,0.68)');
      g.addColorStop(0.76, 'rgba(18,11,7,0.26)');
      g.addColorStop(1.0, 'rgba(18,11,7,0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, isColor: true, fallbackColor: 0x0a0604 }
  );

  const finishLineTex = createCanvasTexture(
    512,
    128,
    (ctx, w, h) => {
      const sq = 32;
      for (let r = 0; r < h / sq; r += 1) {
        for (let c = 0; c < w / sq; c += 1) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#f3efe6' : '#181412';
          ctx.fillRect(c * sq, r * sq, sq, sq);
        }
      }
      ctx.fillStyle = 'rgba(130,86,52,0.28)';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(20,14,10,0.26)';
      ctx.fillRect(w * 0.22, 0, w * 0.14, h);
      ctx.fillRect(w * 0.64, 0, w * 0.14, h);
    },
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, fallbackColor: 0xd9d2c7 }
  );

  const barrierTex = createCanvasTexture(
    256,
    128,
    (ctx, w, h) => {
      const sq = 32;
      for (let r = 0; r < h / sq; r += 1) {
        for (let c = 0; c < w / sq; c += 1) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#c92a24' : '#e6ddd0';
          ctx.fillRect(c * sq, r * sq, sq, sq);
        }
      }
      ctx.fillStyle = 'rgba(72,44,26,0.26)';
      ctx.fillRect(0, h * 0.62, w, h * 0.38);
      ctx.strokeStyle = '#241a16';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, h - 4);
    },
    { fallbackColor: 0xb9352b }
  );

  const warBannerTex = createCanvasTexture(
    256,
    512,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#8b1414';
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(w - 14, 0);
      ctx.lineTo(w - 14, h - 68);
      ctx.lineTo(w * 0.5, h - 10);
      ctx.lineTo(14, h - 68);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#1b1412';
      ctx.lineWidth = 10;
      ctx.stroke();

      const sq = 28;
      for (let r = 0; r < 2; r += 1) {
        for (let c = 0; c < Math.ceil((w - 28) / sq); c += 1) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#f0e6d2' : '#161211';
          ctx.fillRect(14 + c * sq, r * sq, Math.min(sq, w - 14 - (14 + c * sq)), sq);
        }
      }

      ctx.fillStyle = '#181110';
      ctx.fillRect(28, 76, w - 56, 260);
      ctx.strokeStyle = '#d99a3a';
      ctx.lineWidth = 5;
      ctx.strokeRect(32, 80, w - 64, 252);

      ctx.fillStyle = '#e7dcc8';
      ctx.beginPath();
      ctx.arc(w * 0.5, 198, 48, Math.PI * 0.85, Math.PI * 2.15);
      ctx.lineTo(w * 0.5 + 32, 262);
      ctx.lineTo(w * 0.5 - 32, 262);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#181110';
      ctx.beginPath();
      ctx.arc(w * 0.5 - 18, 200, 12, 0, Math.PI * 2);
      ctx.arc(w * 0.5 + 18, 200, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(w * 0.5, 214);
      ctx.lineTo(w * 0.5 - 8, 232);
      ctx.lineTo(w * 0.5 + 8, 232);
      ctx.closePath();
      ctx.fill();
      for (let t = -22; t <= 22; t += 11) {
        ctx.fillRect(w * 0.5 + t - 2, 244, 4, 18);
      }

      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.moveTo(w * 0.5 - 46, 152);
      ctx.lineTo(w * 0.5 - 36, 108);
      ctx.lineTo(w * 0.5 - 14, 134);
      ctx.lineTo(w * 0.5, 98);
      ctx.lineTo(w * 0.5 + 14, 134);
      ctx.lineTo(w * 0.5 + 36, 108);
      ctx.lineTo(w * 0.5 + 46, 152);
      ctx.closePath();
      ctx.fill();
    },
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, fallbackColor: 0x8b1414 }
  );

  const barrelTex = createCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, h * 0.34, w, h * 0.32);

      ctx.fillStyle = '#18181b';
      for (let x = -40; x < w + 40; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, h * 0.34);
        ctx.lineTo(x + 16, h * 0.34);
        ctx.lineTo(x + 32, h * 0.44);
        ctx.lineTo(x + 16, h * 0.44);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(x, h * 0.56);
        ctx.lineTo(x + 16, h * 0.56);
        ctx.lineTo(x + 32, h * 0.66);
        ctx.lineTo(x + 16, h * 0.66);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = '#27272a';
      ctx.fillRect(0, 0, w, 14);
      ctx.fillRect(0, h * 0.28, w, 10);
      ctx.fillRect(0, h * 0.72, w, 10);
      ctx.fillRect(0, h - 14, w, 14);

      ctx.fillStyle = '#18181b';
      ctx.font = '900 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('FUEL · DANGER', w * 0.5, h * 0.5);
    },
    { fallbackColor: 0xc92a24 }
  );

  const chevronRightTex = createCanvasTexture(
    256,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#161412';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = '#fbbf24';
      for (let i = 0; i < 3; i += 1) {
        const ox = 28 + i * 74;
        ctx.beginPath();
        ctx.moveTo(ox, 18);
        ctx.lineTo(ox + 34, 18);
        ctx.lineTo(ox + 68, h * 0.5);
        ctx.lineTo(ox + 34, h - 18);
        ctx.lineTo(ox, h - 18);
        ctx.lineTo(ox + 34, h * 0.5);
        ctx.closePath();
        ctx.fill();
      }
    },
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, fallbackColor: 0xfbbf24 }
  );

  const hazardChevronTex = createCanvasTexture(
    256,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#1c0c08';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#ff5722';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = '#ff8c24';
      for (let i = 0; i < 3; i += 1) {
        const ox = 24 + i * 74;
        ctx.beginPath();
        ctx.moveTo(ox, 16);
        ctx.lineTo(ox + 36, 16);
        ctx.lineTo(ox + 70, h * 0.5);
        ctx.lineTo(ox + 36, h - 16);
        ctx.lineTo(ox, h - 16);
        ctx.lineTo(ox + 34, h * 0.5);
        ctx.closePath();
        ctx.fill();
      }
    },
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, fallbackColor: 0xff6a1a }
  );

  const moltenTex = createCanvasTexture(
    128,
    256,
    (ctx, w, h) => {
      const rand = mulberry32(7711);
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0.0, '#b82a08');
      grad.addColorStop(0.18, '#ff6412');
      grad.addColorStop(0.45, '#fff9d6');
      grad.addColorStop(0.55, '#fff9d6');
      grad.addColorStop(0.82, '#ff6c16');
      grad.addColorStop(1.0, '#b82a08');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 48; i += 1) {
        const sx = rand() * w;
        const sy = rand() * h;
        const sw = 3 + rand() * 8;
        const sh = 38 + rand() * 92;
        const sg = ctx.createLinearGradient(sx, sy, sx, sy + sh);
        const core = rand() > 0.32 ? '255,248,196' : '255,112,24';
        sg.addColorStop(0, `rgba(${core},0)`);
        sg.addColorStop(0.5, `rgba(${core},0.55)`);
        sg.addColorStop(1, `rgba(${core},0)`);
        ctx.fillStyle = sg;
        ctx.fillRect(sx, sy, sw, sh);
      }
    },
    { fallbackColor: 0xff8822 }
  );

  const waterfallTex = createCanvasTexture(
    256,
    512,
    (ctx, w, h) => {
      const rand = mulberry32(8831);
      ctx.clearRect(0, 0, w, h);
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0.0, 'rgba(18,124,142,0.0)');
      grad.addColorStop(0.14, 'rgba(26,144,164,0.68)');
      grad.addColorStop(0.5, 'rgba(66,188,204,0.78)');
      grad.addColorStop(0.86, 'rgba(26,144,164,0.68)');
      grad.addColorStop(1.0, 'rgba(18,124,142,0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 95; i += 1) {
        const sx = 16 + rand() * (w - 32);
        const sy = rand() * h;
        const sw = 3 + rand() * 9;
        const sh = 42 + rand() * 120;
        ctx.fillStyle = rand() > 0.45 ? 'rgba(12,92,114,0.52)' : 'rgba(92,216,228,0.46)';
        ctx.fillRect(sx, sy, sw, sh);
      }

      for (let i = 0; i < 85; i += 1) {
        const sx = 24 + rand() * (w - 48);
        const sy = rand() * h;
        const sw = 1.5 + rand() * 3.5;
        const sh = 32 + rand() * 105;
        const sg = ctx.createLinearGradient(sx, sy, sx, sy + sh);
        sg.addColorStop(0.0, 'rgba(232,252,255,0)');
        sg.addColorStop(0.5, 'rgba(232,252,255,0.62)');
        sg.addColorStop(1.0, 'rgba(232,252,255,0)');
        ctx.fillStyle = sg;
        ctx.fillRect(sx, sy, sw, sh);
      }
    },
    { fallbackColor: 0x3eb8c8 }
  );

  const cloudPuffTex = createCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const lobes = [
        [0.5, 0.5, 0.46, 0.48],
        [0.36, 0.46, 0.34, 0.38],
        [0.64, 0.48, 0.34, 0.36],
        [0.48, 0.36, 0.32, 0.34],
        [0.52, 0.62, 0.3, 0.3],
      ];
      for (let i = 0; i < lobes.length; i += 1) {
        const [lx, ly, lr, la] = lobes[i];
        const cx = lx * w;
        const cy = ly * h;
        const rad = lr * w;
        const g = ctx.createRadialGradient(cx, cy, rad * 0.08, cx, cy, rad);
        g.addColorStop(0.0, `rgba(255,255,255,${la.toFixed(2)})`);
        g.addColorStop(0.52, `rgba(244,250,255,${(la * 0.48).toFixed(2)})`);
        g.addColorStop(1.0, 'rgba(240,248,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
    },
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, fallbackColor: 0xeaf6ff }
  );

  const nitroTex = createCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#fff7cc');
      grad.addColorStop(0.35, '#fbbf24');
      grad.addColorStop(0.75, '#f97316');
      grad.addColorStop(1, '#7c2d12');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#1c120c';
      ctx.fillRect(0, h * 0.34, w, h * 0.32);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 6;
      ctx.strokeRect(4, h * 0.34 + 3, w - 8, h * 0.32 - 6);

      ctx.fillStyle = '#fef08a';
      ctx.font = '900 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+ NITRO', w * 0.5, h * 0.5);
    },
    { fallbackColor: 0xf59e0b }
  );

  const metalPBR = safeProceduralPBR('metal-weathered', 256, 2, 2);
  if (metalPBR.normalMap) metalPBR.normalMap.colorSpace = THREE.NoColorSpace;
  if (metalPBR.roughnessMap) metalPBR.roughnessMap.colorSpace = THREE.NoColorSpace;

  return {
    dirtAlbedo,
    dirtNormal,
    dirtRoughness,
    bridgeAlbedo,
    bridgeNormal,
    bridgeRoughness,
    foundryAlbedo,
    foundryNormal,
    foundryRoughness,
    foundryWallNormal,
    foundryWallRoughness,
    sandstoneAlbedo,
    sandstoneNormal,
    sandstoneRoughness,
    contactAoTex,
    finishLineTex,
    barrierTex,
    warBannerTex,
    barrelTex,
    chevronRightTex,
    hazardChevronTex,
    moltenTex,
    waterfallTex,
    cloudPuffTex,
    nitroTex,
    metalPBR,
  };
}

function createGantrySignTexture(title, sub, opts = {}) {
  const bg = opts.bg ?? '#241b17';
  const accent = opts.accent ?? '#f59e0b';
  const textColor = opts.textColor ?? '#f6efe4';
  const checkeredTop = opts.checkeredTop ?? false;
  return createCanvasTexture(
    512,
    160,
    (ctx, w, h) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const rand = mulberry32(title.length * 733 + 19);
      for (let i = 0; i < 180; i += 1) {
        ctx.fillStyle = `rgba(120,56,22,${(0.06 + rand() * 0.14).toFixed(2)})`;
        ctx.fillRect(rand() * w, rand() * h, 8 + rand() * 34, 6 + rand() * 20);
      }

      if (checkeredTop) {
        const sq = 22;
        for (let c = 0; c < Math.ceil(w / sq); c += 1) {
          ctx.fillStyle = c % 2 === 0 ? '#f4ede1' : '#181412';
          ctx.fillRect(c * sq, 0, sq, 20);
          ctx.fillStyle = c % 2 === 1 ? '#f4ede1' : '#181412';
          ctx.fillRect(c * sq, 20, sq, 14);
        }
      }

      ctx.strokeStyle = accent;
      ctx.lineWidth = 7;
      ctx.strokeRect(8, checkeredTop ? 36 : 8, w - 16, checkeredTop ? h - 44 : h - 16);

      ctx.fillStyle = textColor;
      ctx.font = '900 54px Impact, "Arial Black", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, w * 0.5, sub ? (checkeredTop ? 88 : 66) : checkeredTop ? 98 : 82);

      if (sub) {
        ctx.fillStyle = accent;
        ctx.font = '800 24px system-ui, sans-serif';
        ctx.fillText(sub, w * 0.5, checkeredTop ? 132 : 122);
      }
    },
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, fallbackColor: 0x3b281c }
  );
}

function createGpuHaloCloud(entries) {
  const count = entries.length;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const c = new THREE.Color();

  for (let i = 0; i < count; i += 1) {
    const e = entries[i];
    positions[i * 3] = e.pos.x;
    positions[i * 3 + 1] = e.pos.y;
    positions[i * 3 + 2] = e.pos.z;
    c.set(e.color);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
    sizes[i] = e.size;
    phases[i] = e.pulseKind;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aPulse', new THREE.BufferAttribute(phases, 1));

  const glowTex = hasCanvasDOM()
    ? getGlowSpriteTexture()
    : createSolidTexture(255, 220, 160, 200, true);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMap: { value: glowTex },
      uOpacity: { value: 0.78 },
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aPulse;
      uniform float uTime;
      varying vec3 vColor;
      varying float vGain;
      void main() {
        vColor = aColor;
        float wave = aPulse > 1.5
          ? (0.55 + 0.65 * (0.5 + 0.5 * sin(uTime * 6.8 + position.x * 0.2)))
          : aPulse > 0.5
          ? (0.85 + 0.2 * sin(uTime * 10.5 + position.z * 0.3))
          : (0.9 + 0.1 * sin(uTime * 5.2 + position.x * 0.1));
        vGain = wave;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        float dist = max(6.0, -mvPos.z);
        gl_PointSize = clamp((aSize * wave * 420.0) / dist, 3.0, 150.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vGain;
      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        float a = tex.a * uOpacity * clamp(vGain, 0.35, 1.25);
        if (a < 0.02) discard;
        gl_FragColor = vec4(vColor * tex.rgb, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 4;
  return { points, uniforms: mat.uniforms };
}

function buildCrossedPuffGeometry(size = 3.2) {
  const p1 = new THREE.PlaneGeometry(size, size);
  const p2 = new THREE.PlaneGeometry(size, size);
  p2.rotateY(Math.PI * 0.5);
  const p3 = new THREE.PlaneGeometry(size * 0.92, size * 0.92);
  p3.rotateY(Math.PI * 0.25);
  p3.rotateX(0.45);
  return mergeIndexedGeometries([p1, p2, p3]);
}

function createInstancedVolumetricShafts(shaftSpecs) {
  const count = shaftSpecs.length;
  const geo = new THREE.CylinderGeometry(0.18, 1.0, 1.0, 16, 1, true);
  geo.translate(0, -0.5, 0);

  const colors = new Float32Array(count * 3);
  const opacities = new Float32Array(count);
  const phases = new Float32Array(count);
  const c = new THREE.Color();

  for (let i = 0; i < count; i += 1) {
    const sp = shaftSpecs[i];
    c.set(sp.color);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
    opacities[i] = sp.opacity;
    phases[i] = sp.phase;
  }

  geo.setAttribute('aColor', new THREE.InstancedBufferAttribute(colors, 3));
  geo.setAttribute('aOpacity', new THREE.InstancedBufferAttribute(opacities, 1));
  geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aOpacity;
      attribute float aPhase;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vColor;
      varying float vOpacity;
      varying float vPhase;
      void main() {
        vUv = uv;
        vColor = aColor;
        vOpacity = aOpacity;
        vPhase = aPhase;
        vec4 lp = vec4(position, 1.0);
        vec3 ln = normal;
        #ifdef USE_INSTANCING
          lp = instanceMatrix * lp;
          ln = mat3(instanceMatrix) * ln;
        #endif
        vec4 mvPos = modelViewMatrix * lp;
        vNormal = normalize(normalMatrix * ln);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vColor;
      varying float vOpacity;
      varying float vPhase;
      void main() {
        float axial = smoothstep(0.0, 0.24, vUv.y) * smoothstep(1.0, 0.90, vUv.y) * pow(max(0.0001, vUv.y), 0.52);
        float ndv = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float edge = smoothstep(0.03, 0.40, ndv) * pow(ndv, 1.05);
        float mote = 0.86 + 0.14 * sin(vUv.y * 12.0 - uTime * 1.35 + vPhase * 6.2831)
                           * cos(vUv.x * 12.566 + uTime * 0.6 + vPhase * 3.1415);
        float alpha = axial * edge * vOpacity * uIntensity * mote;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(vColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return { mesh, uniforms: mat.uniforms };
}

function buildMatrixFromTrackFrame(sample, lat, yOffset, outPos, outMat, extraRotY = 0, sx = 1, sy = 1, sz = 1, extraRotZ = 0, extraRotX = 0) {
  outPos.copy(sample.pos).addScaledVector(sample.right, lat).addScaledVector(sample.up, yOffset);
  const basis = new THREE.Matrix4().makeBasis(sample.right, sample.up, sample.tangent.clone().negate());
  if (extraRotY !== 0) {
    basis.multiply(new THREE.Matrix4().makeRotationY(extraRotY));
  }
  if (extraRotX !== 0) {
    basis.multiply(new THREE.Matrix4().makeRotationX(extraRotX));
  }
  if (extraRotZ !== 0) {
    basis.multiply(new THREE.Matrix4().makeRotationZ(extraRotZ));
  }
  if (sx !== 1 || sy !== 1 || sz !== 1) {
    basis.multiply(new THREE.Matrix4().makeScale(sx, sy, sz));
  }
  outMat.identity().setPosition(outPos).multiply(basis);
}

function buildRoadRibbonGeometry(sampleFn, bumpFn, noise, puddlePlanes) {
  const rings = 560;
  const latOffsets = [
    -ROAD_HALF_WIDTH - 1.8,
    -ROAD_HALF_WIDTH,
    -7.2,
    -4.8,
    -2.4,
    0.0,
    2.4,
    4.8,
    7.2,
    ROAD_HALF_WIDTH,
    ROAD_HALF_WIDTH + 1.8,
  ];
  const cols = latOffsets.length;
  const uCoords = latOffsets.map((lat) => {
    if (lat <= -ROAD_HALF_WIDTH - 1.7) return 0;
    if (lat >= ROAD_HALF_WIDTH + 1.7) return 1;
    return 0.06 + ((lat + ROAD_HALF_WIDTH) / (ROAD_HALF_WIDTH * 2)) * 0.88;
  });
  const baseDrops = [-0.24, 0, 0.012, -0.024, 0.028, 0.042, 0.028, -0.024, 0.012, 0, -0.24];

  const vertCount = (rings + 1) * cols;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  const scratch = {
    s: 0,
    pos: new THREE.Vector3(),
    tangent: new THREE.Vector3(),
    right: new THREE.Vector3(),
    up: new THREE.Vector3(),
    bank: 0,
    roadHalfWidth: ROAD_HALF_WIDTH,
    zone: TRACK_ZONES[0],
  };

  for (let r = 0; r <= rings; r += 1) {
    const s = (r / rings) * TRACK_LENGTH;
    const ws = r === rings ? 0 : s;
    sampleFn(ws, scratch);
    const vCoord = s / 16.0;
    const bridgeMask = smoothstep(232, 248, ws) * (1 - smoothstep(522, 538, ws));
    const foundryMask = smoothstep(522, 538, ws) * (1 - smoothstep(872, 888, ws));
    const dirtMask = clamp(1 - bridgeMask - foundryMask, 0, 1);

    for (let c = 0; c < cols; c += 1) {
      const idx = r * cols + c;
      const lat = latOffsets[c];
      const wx = scratch.pos.x + scratch.right.x * lat;
      const wz = scratch.pos.z + scratch.right.z * lat;

      const isOuter = c === 0 || c === cols - 1;
      const microBump = bumpFn ? bumpFn(ws, lat) : 0;
      const shoulderNoise =
        isOuter && dirtMask > 0.01
          ? (noise.fbm2D(wx * 0.08, wz * 0.08, 3, 2.0, 0.5) * 0.24 + 0.08) * dirtMask
          : 0;
      const drop = baseDrops[c] * (isOuter ? 1.0 : dirtMask * 0.85 + 0.15) + microBump * 0.68 + shoulderNoise;

      let px = wx + scratch.up.x * drop;
      let py = scratch.pos.y + scratch.right.y * lat + scratch.up.y * drop;
      let pz = wz + scratch.up.z * drop;

      if (puddlePlanes) {
        for (let p = 0; p < puddlePlanes.length; p += 1) {
          const pp = puddlePlanes[p];
          const w = evaluatePuddleWeight(ws, lat, pp.spec);
          if (w > 0.001) {
            const targetY = pp.planeY - 0.048;
            py = py * (1 - w) + targetY * w;
          }
        }
      }

      positions[idx * 3] = px;
      positions[idx * 3 + 1] = py;
      positions[idx * 3 + 2] = pz;

      normals[idx * 3] = scratch.up.x;
      normals[idx * 3 + 1] = scratch.up.y;
      normals[idx * 3 + 2] = scratch.up.z;

      uvs[idx * 2] = uCoords[c];
      uvs[idx * 2 + 1] = vCoord;
    }
  }

  const dirtIndices = [];
  const bridgeIndices = [];
  const foundryIndices = [];

  for (let r = 0; r < rings; r += 1) {
    const midS = ((r + 0.5) / rings) * TRACK_LENGTH;
    const zone = getZoneForWrappedS(midS);
    const target =
      zone.surface === 'bridge'
        ? bridgeIndices
        : zone.surface === 'foundry'
        ? foundryIndices
        : dirtIndices;

    for (let c = 0; c < cols - 1; c += 1) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      target.push(a, b, d, b, e, d);
    }
  }

  const allIndices = new Uint32Array(dirtIndices.length + bridgeIndices.length + foundryIndices.length);
  let offset = 0;
  allIndices.set(dirtIndices, offset);
  const g0Start = offset;
  const g0Count = dirtIndices.length;
  offset += g0Count;

  allIndices.set(bridgeIndices, offset);
  const g1Start = offset;
  const g1Count = bridgeIndices.length;
  offset += g1Count;

  allIndices.set(foundryIndices, offset);
  const g2Start = offset;
  const g2Count = foundryIndices.length;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(allIndices, 1));
  geo.addGroup(g0Start, g0Count, 0);
  geo.addGroup(g1Start, g1Count, 1);
  geo.addGroup(g2Start, g2Count, 2);
  geo.computeVertexNormals();
  return geo;
}

function buildCanyonWallSideGeometry(sampleFn, sideSign, noise) {
  const rings = 420;
  const profileOffsets = [11.4, 14.2, 18.2, 23.0, 32.5, 46.0, 68.0, 102.0, 140.0];
  const cols = profileOffsets.length;
  const vertCount = (rings + 1) * cols;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);

  const scratch = {
    s: 0,
    pos: new THREE.Vector3(),
    tangent: new THREE.Vector3(),
    right: new THREE.Vector3(),
    up: new THREE.Vector3(),
    bank: 0,
    roadHalfWidth: ROAD_HALF_WIDTH,
    zone: TRACK_ZONES[0],
  };

  const cOchre = new THREE.Color(0xc27b48);
  const cBridgeRock = new THREE.Color(0xb47f5a);
  const cFoundryRock = new THREE.Color(0x3a2b26);
  const cTerracotta = new THREE.Color(0xc85e32);
  const cRedRock = new THREE.Color(0x9e3b28);
  const cTmp = new THREE.Color();

  for (let r = 0; r <= rings; r += 1) {
    const s = (r / rings) * TRACK_LENGTH;
    sampleFn(r === rings ? 0 : s, scratch);

    const bridgeMask = smoothstep(232, 258, s) * (1 - smoothstep(512, 538, s));
    const wfAlcove =
      sideSign < 0 ? smoothstep(260, 295, s) * (1 - smoothstep(438, 466, s)) : 0;
    const foundryMask = smoothstep(524, 548, s) * (1 - smoothstep(868, 892, s));
    const chainMask = smoothstep(875, 915, s) * (1 - smoothstep(1200, 1240, s));
    const rockMask = smoothstep(1205, 1245, s) * (1 - smoothstep(1535, 1559, s));
    const rockfallOverhang =
      sideSign < 0 ? smoothstep(1320, 1352, s) * (1 - smoothstep(1382, 1412, s)) : 0;

    cTmp.copy(cOchre);
    cTmp.lerp(cBridgeRock, bridgeMask);
    cTmp.lerp(cFoundryRock, foundryMask);
    cTmp.lerp(cTerracotta, chainMask);
    cTmp.lerp(cRedRock, rockMask);

    for (let c = 0; c < cols; c += 1) {
      const baseDistOut = profileOffsets[c];
      const baseLat = sideSign * baseDistOut;
      const sampleWx = scratch.pos.x + scratch.right.x * baseLat;
      const sampleWz = scratch.pos.z + scratch.right.z * baseLat;

      const fbm = noise.fbm2D(sampleWx * 0.018, sampleWz * 0.018, 4, 2.05, 0.5);
      const ridge = noise.ridge2D(sampleWx * 0.012, sampleWz * 0.012, 3, 2.0, 0.52);
      const detail = noise.fbm2D(sampleWx * 0.052, sampleWz * 0.052, 3, 2.1, 0.48);

      const allowLatJitter = c >= 2 && c <= 6 ? (1 - wfAlcove * (c <= 3 ? 1 : 0.4)) : 0;
      const latJitter = allowLatJitter * (fbm * 2.1 + detail * 0.85) * (1 - foundryMask * 0.75);
      const distOut = Math.max(11.4, baseDistOut + latJitter);
      const lat = sideSign * distOut;
      const wx = scratch.pos.x + scratch.right.x * lat;
      const wz = scratch.pos.z + scratch.right.z * lat;

      const strataStep = Math.sin(distOut * 0.34 + fbm * 2.4) * 1.15 + detail * 1.45;

      let wy = scratch.pos.y - 0.35;
      if (c === 0) {
        const shoulderLip = (detail * 0.28 + 0.06) * (1 - bridgeMask) * (1 - foundryMask);
        wy = scratch.pos.y - 0.34 + shoulderLip - bridgeMask * 18.0;
      } else if (c === 1) {
        const canyonRise = 1.9 + ridge * 4.2 + fbm * 1.9 + detail * 0.9;
        const gorgeDrop = -9.4 + fbm * 1.3 - scratch.pos.y;
        wy = scratch.pos.y + canyonRise * (1 - bridgeMask) + gorgeDrop * bridgeMask;
      } else if (c === 2) {
        const canyonRise = 6.2 + ridge * 8.2 + fbm * 3.1 + strataStep * 0.8 + foundryMask * 5.0;
        const gorgeDrop = -9.2 + fbm * 1.4 - scratch.pos.y;
        wy = scratch.pos.y + canyonRise * (1 - bridgeMask) + gorgeDrop * bridgeMask;
      } else if (c === 3) {
        const wallH = 13.5 + ridge * 12.2 + fbm * 4.8 + strataStep + foundryMask * 8.5 + rockfallOverhang * 10.0;
        const leftBridgeH = (11.5 + ridge * 8.5 + strataStep) * (1 - wfAlcove) + (-8.8 + fbm * 1.1 - scratch.pos.y) * wfAlcove;
        const bridgeSideH = sideSign < 0 ? leftBridgeH : -8.9 + fbm * 1.5 - scratch.pos.y;
        wy = scratch.pos.y + wallH * (1 - bridgeMask) + bridgeSideH * bridgeMask;
      } else if (c === 4) {
        const wallH = 22.8 + ridge * 18.4 + fbm * 6.8 + strataStep * 1.2 + foundryMask * 12.0 + rockfallOverhang * 12.0;
        const bridgeSideH = sideSign < 0 ? 27.5 + ridge * 9.5 + strataStep : -8.4 + fbm * 1.8 - scratch.pos.y;
        wy = scratch.pos.y + wallH * (1 - bridgeMask) + bridgeSideH * bridgeMask;
      } else if (c === 5) {
        const wallH = 31.5 + ridge * 23.0 + fbm * 8.2 + strataStep * 1.3;
        const rightBankH = -4.2 + ridge * 3.2 + fbm * 2.2 - scratch.pos.y;
        const bridgeSideH = sideSign < 0 ? 35.5 + ridge * 11.5 + strataStep : rightBankH;
        wy = scratch.pos.y + wallH * (1 - bridgeMask) + bridgeSideH * bridgeMask;
      } else if (c === 6) {
        const wallH = 26.0 + ridge * 19.0 + fbm * 7.5;
        const rightBankH = -0.6 + ridge * 5.2 + fbm * 2.8 - scratch.pos.y;
        const bridgeSideH = sideSign < 0 ? 31.0 + ridge * 9.0 : rightBankH;
        wy = scratch.pos.y + wallH * (1 - bridgeMask) + bridgeSideH * bridgeMask;
      } else if (c === 7) {
        const farBankH = sideSign > 0 ? 3.2 + ridge * 6.8 + fbm * 3.2 - scratch.pos.y : -15.5 + fbm * 2.6 - scratch.pos.y;
        wy = (-15.5 + fbm * 2.4) * (1 - bridgeMask) + (scratch.pos.y + farBankH) * bridgeMask;
      } else {
        const farRimH = sideSign > 0 ? 7.2 + ridge * 8.4 + fbm * 3.6 - scratch.pos.y : -16.8 + fbm * 2.5 - scratch.pos.y;
        wy = (-16.8 + fbm * 2.4) * (1 - bridgeMask) + (scratch.pos.y + farRimH) * bridgeMask;
      }

      const idx = r * cols + c;
      positions[idx * 3] = wx;
      positions[idx * 3 + 1] = wy;
      positions[idx * 3 + 2] = wz;

      uvs[idx * 2] = distOut * 0.045;
      uvs[idx * 2 + 1] = s * 0.035;

      const strataTint = 1.0 + Math.sin(wy * 0.55 + fbm * 2.0) * 0.08;
      const shade = clamp((0.74 + (c / (cols - 1)) * 0.34 + fbm * 0.16) * strataTint, 0.52, 1.22);
      colors[idx * 3] = cTmp.r * shade;
      colors[idx * 3 + 1] = cTmp.g * shade;
      colors[idx * 3 + 2] = cTmp.b * shade;
    }
  }

  const indices = new Uint32Array(rings * (cols - 1) * 6);
  let ptr = 0;
  for (let r = 0; r < rings; r += 1) {
    for (let c = 0; c < cols - 1; c += 1) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      if (sideSign > 0) {
        indices[ptr++] = a;
        indices[ptr++] = b;
        indices[ptr++] = d;
        indices[ptr++] = b;
        indices[ptr++] = e;
        indices[ptr++] = d;
      } else {
        indices[ptr++] = a;
        indices[ptr++] = d;
        indices[ptr++] = b;
        indices[ptr++] = b;
        indices[ptr++] = d;
        indices[ptr++] = e;
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  return geo;
}

function buildDesertBasinGeometry(lut, noise) {
  const geo = new THREE.PlaneGeometry(1800, 1800, 64, 64);
  geo.rotateX(-Math.PI * 0.5);
  const cx = (lut.bounds.minX + lut.bounds.maxX) * 0.5;
  const cz = (lut.bounds.minZ + lut.bounds.maxZ) * 0.5;
  const spanX = (lut.bounds.maxX - lut.bounds.minX) * 0.5 + 145;
  const spanZ = (lut.bounds.maxZ - lut.bounds.minZ) * 0.5 + 145;
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  for (let i = 0; i < pos.count; i += 1) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    const wx = cx + lx;
    const wz = cz + lz;
    const rx = Math.abs(lx) / spanX;
    const rz = Math.abs(lz) / spanZ;
    const outsideMask = smoothstep(0.92, 1.48, Math.max(rx, rz));
    const dunes = noise.fbm2D(wx * 0.0045, wz * 0.0045, 4, 2.05, 0.5) * 14.0;
    const mesas = noise.ridge2D(wx * 0.0028, wz * 0.0028, 3, 2.0, 0.52) * 26.0;
    const ripple = noise.noise2D(wx * 0.022, wz * 0.022) * 2.2;
    const wy = -17.8 + ripple * 0.35 + outsideMask * (dunes + mesas + 6.5);
    pos.setY(i, wy);
    uv.setXY(i, wx * 0.015, wz * 0.015);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildFoundryTunnelGeometry(sampleFn) {
  const sStart = 531;
  const sEnd = 875;
  const rings = 96;
  const profilePts = [
    [-12.6, -0.5],
    [-12.6, 5.8],
    [-11.2, 10.6],
    [-6.2, 13.4],
    [0.0, 14.2],
    [6.2, 13.4],
    [11.2, 10.6],
    [12.6, 5.8],
    [12.6, -0.5],
  ];
  const cols = profilePts.length;
  const vertCount = (rings + 1) * cols;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  const scratch = {
    s: 0,
    pos: new THREE.Vector3(),
    tangent: new THREE.Vector3(),
    right: new THREE.Vector3(),
    up: new THREE.Vector3(),
    bank: 0,
    roadHalfWidth: ROAD_HALF_WIDTH,
    zone: TRACK_ZONES[2],
  };

  for (let r = 0; r <= rings; r += 1) {
    const s = sStart + (r / rings) * (sEnd - sStart);
    sampleFn(s, scratch);
    for (let c = 0; c < cols; c += 1) {
      const [lat, h] = profilePts[c];
      const idx = r * cols + c;
      positions[idx * 3] = scratch.pos.x + scratch.right.x * lat + scratch.up.x * h;
      positions[idx * 3 + 1] = scratch.pos.y + scratch.right.y * lat + scratch.up.y * h;
      positions[idx * 3 + 2] = scratch.pos.z + scratch.right.z * lat + scratch.up.z * h;
      uvs[idx * 2] = (c / (cols - 1)) * 4.0;
      uvs[idx * 2 + 1] = (s - sStart) * 0.12;
    }
  }

  const indices = new Uint32Array(rings * (cols - 1) * 6);
  let ptr = 0;
  for (let r = 0; r < rings; r += 1) {
    for (let c = 0; c < cols - 1; c += 1) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices[ptr++] = a;
      indices[ptr++] = d;
      indices[ptr++] = b;
      indices[ptr++] = b;
      indices[ptr++] = d;
      indices[ptr++] = e;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  return geo;
}

function buildBridgeDeckUnderGeometry(sampleFn) {
  const sStart = 240;
  const sEnd = 530;
  const rings = 72;
  const beamProfile = [
    [-11.8, -0.35],
    [-11.8, -2.4],
    [11.8, -2.4],
    [11.8, -0.35],
  ];
  const cols = beamProfile.length;
  const vertCount = (rings + 1) * cols;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const scratch = {
    s: 0,
    pos: new THREE.Vector3(),
    tangent: new THREE.Vector3(),
    right: new THREE.Vector3(),
    up: new THREE.Vector3(),
    bank: 0,
    roadHalfWidth: ROAD_HALF_WIDTH,
    zone: TRACK_ZONES[1],
  };

  for (let r = 0; r <= rings; r += 1) {
    const s = sStart + (r / rings) * (sEnd - sStart);
    sampleFn(s, scratch);
    for (let c = 0; c < cols; c += 1) {
      const [lat, h] = beamProfile[c];
      const idx = r * cols + c;
      positions[idx * 3] = scratch.pos.x + scratch.right.x * lat + scratch.up.x * h;
      positions[idx * 3 + 1] = scratch.pos.y + scratch.right.y * lat + scratch.up.y * h;
      positions[idx * 3 + 2] = scratch.pos.z + scratch.right.z * lat + scratch.up.z * h;
      uvs[idx * 2] = c / (cols - 1);
      uvs[idx * 2 + 1] = (s - sStart) * 0.1;
    }
  }

  const indices = new Uint32Array(rings * (cols - 1) * 6);
  let ptr = 0;
  for (let r = 0; r < rings; r += 1) {
    for (let c = 0; c < cols - 1; c += 1) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices[ptr++] = a;
      indices[ptr++] = d;
      indices[ptr++] = b;
      indices[ptr++] = b;
      indices[ptr++] = d;
      indices[ptr++] = e;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  return geo;
}

function buildBridgeGuardrailRibbon(sampleFn, sideSign, yBottom = 0.0, yTop = 0.38) {
  const sStart = 240;
  const sEnd = 530;
  const rings = 72;
  const railProfile = [
    [sideSign * 10.9, yBottom],
    [sideSign * 10.9, yTop],
    [sideSign * 11.42, yTop],
    [sideSign * 11.42, yBottom],
  ];
  const cols = railProfile.length;
  const vertCount = (rings + 1) * cols;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const scratch = {
    s: 0,
    pos: new THREE.Vector3(),
    tangent: new THREE.Vector3(),
    right: new THREE.Vector3(),
    up: new THREE.Vector3(),
    bank: 0,
    roadHalfWidth: ROAD_HALF_WIDTH,
    zone: TRACK_ZONES[1],
  };

  for (let r = 0; r <= rings; r += 1) {
    const s = sStart + (r / rings) * (sEnd - sStart);
    sampleFn(s, scratch);
    for (let c = 0; c < cols; c += 1) {
      const [lat, h] = railProfile[c];
      const idx = r * cols + c;
      positions[idx * 3] = scratch.pos.x + scratch.right.x * lat + scratch.up.x * h;
      positions[idx * 3 + 1] = scratch.pos.y + scratch.right.y * lat + scratch.up.y * h;
      positions[idx * 3 + 2] = scratch.pos.z + scratch.right.z * lat + scratch.up.z * h;
      uvs[idx * 2] = c / (cols - 1);
      uvs[idx * 2 + 1] = (s - sStart) * 0.25;
    }
  }

  const indices = new Uint32Array(rings * (cols - 1) * 6);
  let ptr = 0;
  for (let r = 0; r < rings; r += 1) {
    for (let c = 0; c < cols - 1; c += 1) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      if (sideSign > 0) {
        indices[ptr++] = a;
        indices[ptr++] = b;
        indices[ptr++] = d;
        indices[ptr++] = b;
        indices[ptr++] = e;
        indices[ptr++] = d;
      } else {
        indices[ptr++] = a;
        indices[ptr++] = d;
        indices[ptr++] = b;
        indices[ptr++] = b;
        indices[ptr++] = d;
        indices[ptr++] = e;
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  return geo;
}

function buildCatenaryTube(pA, pB, sag, radius, tubularSegments = 20) {
  const pts = [];
  const count = 9;
  for (let i = 0; i <= count; i += 1) {
    const t = i / count;
    const p = new THREE.Vector3().lerpVectors(pA, pB, t);
    p.y -= 4 * sag * t * (1 - t);
    pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, tubularSegments, radius, 6, false);
}

function orientObjectOnTrack(obj, sample, lat = 0, yOffset = 0, extraRotY = 0) {
  obj.position.copy(sample.pos).addScaledVector(sample.right, lat).addScaledVector(sample.up, yOffset);
  const m = new THREE.Matrix4().makeBasis(sample.right, sample.up, sample.tangent.clone().negate());
  if (extraRotY !== 0) {
    m.multiply(new THREE.Matrix4().makeRotationY(extraRotY));
  }
  obj.quaternion.setFromRotationMatrix(m);
}

export function createWastelandTrack(scene, renderer, options = {}) {
  const quality = getQualityProfile();
  const group = new THREE.Group();
  group.name = 'FuryGauntletTrack';

  const noise = new PerlinNoise2D(options.seed ?? 2027);
  const curve = buildClosedCircuitCurve();
  const lut = buildTrackLUT(curve);

  function sampleAtS(s, out = null) {
    const ws = wrapS(s);
    const fIdx = ws;
    const i0 = Math.floor(fIdx) % lut.n;
    const i1 = (i0 + 1) % lut.n;
    const t = fIdx - Math.floor(fIdx);

    const res = out || {
      s: ws,
      pos: new THREE.Vector3(),
      tangent: new THREE.Vector3(),
      right: new THREE.Vector3(),
      up: new THREE.Vector3(),
      bank: 0,
      roadHalfWidth: ROAD_HALF_WIDTH,
      zone: TRACK_ZONES[0],
    };

    res.s = ws;
    res.pos.set(
      lut.posX[i0] + (lut.posX[i1] - lut.posX[i0]) * t,
      lut.posY[i0] + (lut.posY[i1] - lut.posY[i0]) * t,
      lut.posZ[i0] + (lut.posZ[i1] - lut.posZ[i0]) * t
    );
    res.tangent
      .set(
        lut.tanX[i0] + (lut.tanX[i1] - lut.tanX[i0]) * t,
        lut.tanY[i0] + (lut.tanY[i1] - lut.tanY[i0]) * t,
        lut.tanZ[i0] + (lut.tanZ[i1] - lut.tanZ[i0]) * t
      )
      .normalize();
    res.right
      .set(
        lut.rightX[i0] + (lut.rightX[i1] - lut.rightX[i0]) * t,
        lut.rightY[i0] + (lut.rightY[i1] - lut.rightY[i0]) * t,
        lut.rightZ[i0] + (lut.rightZ[i1] - lut.rightZ[i0]) * t
      )
      .normalize();
    res.up.crossVectors(res.right, res.tangent).normalize();
    res.right.crossVectors(res.tangent, res.up).normalize();
    res.bank = lut.bankArr[i0] + (lut.bankArr[i1] - lut.bankArr[i0]) * t;
    res.roadHalfWidth = ROAD_HALF_WIDTH;
    res.zone = getZoneForWrappedS(ws);
    return res;
  }

  function getZoneAtS(s) {
    return getZoneForWrappedS(wrapS(s));
  }

  const wttScratch = {
    s: 0,
    pos: new THREE.Vector3(),
    tangent: new THREE.Vector3(),
    right: new THREE.Vector3(),
    up: new THREE.Vector3(),
    bank: 0,
    roadHalfWidth: ROAD_HALF_WIDTH,
    zone: TRACK_ZONES[0],
  };

  function worldToTrack(x, z, hintS = 0) {
    const n = lut.n;
    const hintIdx = Math.floor(wrapS(Number.isFinite(hintS) ? hintS : 0)) % n;
    const halfWin = 64;

    let bestIdx = hintIdx;
    let bestD2 = Infinity;
    let bestOffset = 0;

    for (let off = -halfWin; off <= halfWin; off += 2) {
      const idx = ((hintIdx + off) % n + n) % n;
      const dx = x - lut.posX[idx];
      const dz = z - lut.posZ[idx];
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = idx;
        bestOffset = off;
      }
    }

    if (bestD2 > 900 || Math.abs(bestOffset) >= halfWin - 4) {
      for (let idx = 0; idx < n; idx += 6) {
        const dx = x - lut.posX[idx];
        const dz = z - lut.posZ[idx];
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestIdx = idx;
        }
      }
    }

    let fineIdx = bestIdx;
    let fineD2 = bestD2;
    for (let off = -6; off <= 6; off += 1) {
      const idx = ((bestIdx + off) % n + n) % n;
      const dx = x - lut.posX[idx];
      const dz = z - lut.posZ[idx];
      const d2 = dx * dx + dz * dz;
      if (d2 < fineD2) {
        fineD2 = d2;
        fineIdx = idx;
      }
    }

    const dx0 = x - lut.posX[fineIdx];
    const dz0 = z - lut.posZ[fineIdx];
    const tx = lut.tanX[fineIdx];
    const tz = lut.tanZ[fineIdx];
    const tXZ2 = tx * tx + tz * tz || 1;
    const ds = clamp((dx0 * tx + dz0 * tz) / tXZ2, -1.5, 1.5);
    const refinedS = wrapS(fineIdx + ds);

    sampleAtS(refinedS, wttScratch);
    const ex = x - wttScratch.pos.x;
    const ez = z - wttScratch.pos.z;
    const rLenXZ = Math.hypot(wttScratch.right.x, wttScratch.right.z) || 1;
    const lateral = (ex * wttScratch.right.x + ez * wttScratch.right.z) / rLenXZ;
    const clampedLat = clamp(lateral, -ROAD_HALF_WIDTH, ROAD_HALF_WIDTH);
    const y = wttScratch.pos.y + wttScratch.right.y * clampedLat;
    const distSq = ex * ex + ez * ez;

    return { s: refinedS, lateral, y, distSq };
  }

  function getAtmosphereAtS(s) {
    const ws = wrapS(s);
    const zones = TRACK_ZONES;
    const count = zones.length;
    let idx = 0;
    for (let i = 0; i < count; i += 1) {
      if (ws >= zones[i].startS && ws < zones[i].endS) {
        idx = i;
        break;
      }
    }

    const cur = zones[idx];
    const prev = zones[(idx - 1 + count) % count];
    const next = zones[(idx + 1) % count];

    let zA = cur;
    let zB = cur;
    let blend = 0;

    const distFromStart = ws - cur.startS;
    const distToEnd = cur.endS - ws;

    if (distFromStart < ZONE_BLEND_HALF) {
      zA = prev;
      zB = cur;
      blend = smoothstep(-ZONE_BLEND_HALF, ZONE_BLEND_HALF, distFromStart);
    } else if (distToEnd < ZONE_BLEND_HALF) {
      zA = cur;
      zB = next;
      blend = smoothstep(-ZONE_BLEND_HALF, ZONE_BLEND_HALF, -distToEnd);
    }

    const lerpColor = (cA, cB) => new THREE.Color(cA).lerp(new THREE.Color(cB), blend);
    const lerpNum = (a, b) => a + (b - a) * blend;

    return {
      fogColor: lerpColor(zA.fogColor, zB.fogColor),
      fogDensity: lerpNum(zA.fogDensity, zB.fogDensity),
      sunColor: lerpColor(zA.sunColor, zB.sunColor),
      sunIntensity: lerpNum(zA.sunIntensity, zB.sunIntensity),
      ambientColor: lerpColor(zA.ambientColor, zB.ambientColor),
      ambientIntensity: lerpNum(zA.ambientIntensity, zB.ambientIntensity),
      hemiSky: lerpColor(zA.hemiSky, zB.hemiSky),
      hemiGround: lerpColor(zA.hemiGround, zB.hemiGround),
    };
  }

  function getSurfaceType(s, lat = 0) {
    const ws = wrapS(Number.isFinite(s) ? s : 0);
    const clat = Number.isFinite(lat) ? lat : 0;

    for (let i = 0; i < WET_PUDDLE_SPECS.length; i += 1) {
      const p = WET_PUDDLE_SPECS[i];
      const ds = signedDeltaS(ws, p.s) / (p.length * 0.52);
      const dl = (clat - p.lat) / (p.width * 0.52);
      if (ds * ds + dl * dl <= 1.04) return 'wet';
    }

    if (ws >= 352 && ws <= 424) return 'wet';

    const zone = getZoneForWrappedS(ws);
    if (zone.surface === 'bridge') return 'steel';
    if (zone.surface === 'foundry') return 'foundry';
    return 'dirt';
  }

  function getSurfaceBump(s, lat = 0) {
    const ws = wrapS(Number.isFinite(s) ? s : 0);
    const clat = clamp(Number.isFinite(lat) ? lat : 0, -ROAD_HALF_WIDTH - 4, ROAD_HALF_WIDTH + 4);
    const absLat = Math.abs(clat);

    const i0 = Math.floor(ws) % lut.n;
    const i1 = (i0 + 1) % lut.n;
    const frac = ws - Math.floor(ws);
    const cx = lut.posX[i0] + (lut.posX[i1] - lut.posX[i0]) * frac;
    const cz = lut.posZ[i0] + (lut.posZ[i1] - lut.posZ[i0]) * frac;
    const rx = lut.rightX[i0] + (lut.rightX[i1] - lut.rightX[i0]) * frac;
    const rz = lut.rightZ[i0] + (lut.rightZ[i1] - lut.rightZ[i0]) * frac;
    const wx = cx + rx * clat;
    const wz = cz + rz * clat;

    const bridgeMask = smoothstep(232, 248, ws) * (1 - smoothstep(522, 538, ws));
    const foundryMask = smoothstep(522, 538, ws) * (1 - smoothstep(872, 888, ws));
    const rockfallMask = smoothstep(1210, 1235, ws) * (1 - smoothstep(1545, 1559, ws));
    const dirtMask = clamp(1 - bridgeMask - foundryMask, 0, 1);

    let bump = 0;

    if (dirtMask > 0.001) {
      const rutDelta = absLat - 4.6;
      const rutGroove = -0.056 * Math.exp(-(rutDelta * rutDelta) / 2.2);
      const innerBerm = 0.024 * Math.exp(-Math.pow(absLat - 2.3, 2) / 1.5);
      const outerBerm = 0.026 * Math.exp(-Math.pow(absLat - 7.1, 2) / 1.9);
      const nMacro = noise.fbm2D(wx * 0.068, wz * 0.068, 3, 2.05, 0.5) * 0.068;
      const nWashboard = noise.noise2D(wx * 0.24, wz * 0.24) * 0.032;
      const shoulderMask = smoothstep(6.8, 10.6, absLat);
      const shoulderRough = shoulderMask * (0.042 + 0.052 * noise.fbm2D(wx * 0.14, wz * 0.14, 2));
      const zoneRoughness = 1.0 + rockfallMask * 0.28;
      const dirtBump = rutGroove + innerBerm + outerBerm + (nMacro + nWashboard) * zoneRoughness + shoulderRough;
      bump += dirtBump * dirtMask;
    }

    if (bridgeMask > 0.001) {
      const jointPhase = (((ws - 240) % 18) + 18) % 18;
      const jointClick = -0.02 * Math.exp(-Math.pow((jointPhase - 9.0) * 2.2, 2));
      const plateRipple = noise.noise2D(wx * 0.18, wz * 0.18) * 0.015;
      bump += (jointClick + plateRipple) * bridgeMask;
    }

    if (foundryMask > 0.001) {
      const grateMask = 1 - smoothstep(1.3, 2.3, absLat);
      const grateHum = Math.sin(ws * 3.4) * 0.026 * grateMask;
      const ironPlate = noise.fbm2D(wx * 0.16, wz * 0.16, 2, 2.0, 0.5) * 0.028;
      bump += (grateHum + ironPlate) * foundryMask;
    }

    for (let i = 0; i < WET_PUDDLE_SPECS.length; i += 1) {
      const pw = evaluatePuddleWeight(ws, clat, WET_PUDDLE_SPECS[i]);
      if (pw > 0.001) {
        bump = bump * (1 - pw * 0.72) - 0.026 * pw;
      }
    }

    return clamp(Number.isFinite(bump) ? bump : 0, -0.16, 0.2);
  }

  const textures = createTrackTextures();
  const skyDome = createAtmosphericSkyDome(renderer, 'sunset-mountain', { radius: 180 });
  skyDome.uniforms.uZenithColor.value.set(0x283548);
  skyDome.uniforms.uHorizonColor.value.set(0xd8874b);
  skyDome.uniforms.uGroundColor.value.set(0x4a2918);
  skyDome.uniforms.uSunDir.value.set(-0.32, 0.24, -0.91).normalize();
  skyDome.uniforms.uMieColor.value.set(1.0, 0.68, 0.34);
  skyDome.uniforms.uSunDisk.value = 1.65;
  skyDome.uniforms.uStars.value = 0.0;

  if (scene) {
    scene.add(skyDome.skyMesh);
    if (renderer && skyDome.envMap) {
      scene.environment = skyDome.envMap;
    }
  }

  const sunLightHint = {
    direction: skyDome.uniforms.uSunDir.value.clone(),
    position: skyDome.uniforms.uSunDir.value.clone().multiplyScalar(140),
    color: new THREE.Color(TRACK_ZONES[0].sunColor),
    intensity: TRACK_ZONES[0].sunIntensity,
  };

  const dirtRoadMat = new THREE.MeshStandardMaterial({
    map: textures.dirtAlbedo,
    normalMap: textures.dirtNormal,
    normalScale: new THREE.Vector2(1.35, 1.35),
    roughnessMap: textures.dirtRoughness,
    roughness: 1.0,
    metalness: 0.05,
    envMapIntensity: 0.9,
  });
  const bridgeRoadMat = new THREE.MeshStandardMaterial({
    map: textures.bridgeAlbedo,
    normalMap: textures.bridgeNormal,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: textures.bridgeRoughness,
    roughness: 1.0,
    metalness: 0.68,
    envMapIntensity: 1.25,
  });
  const foundryRoadMat = new THREE.MeshStandardMaterial({
    map: textures.foundryAlbedo,
    normalMap: textures.foundryNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: textures.foundryRoughness,
    roughness: 1.0,
    metalness: 0.54,
    emissive: new THREE.Color(0x3a1406),
    emissiveIntensity: 0.38,
    envMapIntensity: 1.15,
  });
  const canyonMat = new THREE.MeshStandardMaterial({
    map: textures.sandstoneAlbedo,
    normalMap: textures.sandstoneNormal,
    normalScale: new THREE.Vector2(1.3, 1.3),
    roughnessMap: textures.sandstoneRoughness,
    vertexColors: true,
    roughness: 1.0,
    metalness: 0.03,
    envMapIntensity: 0.72,
  });
  const rustSteelMat = new THREE.MeshStandardMaterial({
    map: textures.metalPBR.map,
    normalMap: textures.metalPBR.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: textures.metalPBR.roughnessMap,
    color: 0x8a6149,
    roughness: 0.92,
    metalness: 0.65,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    map: textures.metalPBR.map,
    normalMap: textures.metalPBR.normalMap,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: textures.metalPBR.roughnessMap,
    color: 0x454c56,
    roughness: 0.88,
    metalness: 0.64,
  });
  const bridgeTrussMat = new THREE.MeshStandardMaterial({
    map: textures.metalPBR.map,
    normalMap: textures.metalPBR.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: textures.metalPBR.roughnessMap,
    color: 0x67707b,
    roughness: 0.84,
    metalness: 0.58,
  });
  const foundryMetalMat = new THREE.MeshStandardMaterial({
    map: textures.metalPBR.map,
    normalMap: textures.foundryWallNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: textures.foundryWallRoughness,
    color: 0x664e44,
    emissive: new THREE.Color(0x451707),
    emissiveIntensity: 0.48,
    roughness: 0.92,
    metalness: 0.5,
  });
  const brightToothMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4ad,
    roughness: 0.42,
    metalness: 0.86,
  });
  const hazardStripeMat = new THREE.MeshStandardMaterial({
    map: textures.barrierTex,
    roughness: 0.76,
    metalness: 0.14,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x6a5c54,
    normalMap: textures.sandstoneNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: textures.sandstoneRoughness,
    roughness: 0.96,
    metalness: 0.05,
  });
  const amberGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffb347,
    emissive: new THREE.Color(0xff8c1a),
    emissiveIntensity: 2.2,
    roughness: 0.25,
    metalness: 0.1,
  });
  const furnaceGlowMat = new THREE.MeshStandardMaterial({
    color: 0xff6b1a,
    emissive: new THREE.Color(0xff4a0a),
    emissiveIntensity: 2.8,
    roughness: 0.22,
    metalness: 0.1,
  });
  const crimsonGlowMat = new THREE.MeshStandardMaterial({
    color: 0xff2b2b,
    emissive: new THREE.Color(0xff1414),
    emissiveIntensity: 2.6,
    roughness: 0.24,
    metalness: 0.15,
  });

  const volumetricBeams = [];
  const heroHalos = [];
  const gpuHaloEntries = [];
  const shadowCasters = [];
  const staticContactAoTransforms = [];

  const registerShadowCaster = (mesh) => {
    mesh.castShadow = true;
    shadowCasters.push(mesh);
  };

  const pushStaticContactAo = (sample, lat, yOffset, width, length, extraRotY = 0) => {
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    buildMatrixFromTrackFrame(sample, lat, yOffset, p, m, extraRotY, width, 1, length);
    staticContactAoTransforms.push(m);
  };

  const puddlePlanes = WET_PUDDLE_SPECS.map((spec) => {
    const sp = sampleAtS(spec.s);
    const planeY = sp.pos.y + 0.036;
    const yaw = Math.atan2(-sp.tangent.x, -sp.tangent.z);
    const zone = getZoneForWrappedS(spec.s);
    const mat = createWaterShaderMaterial({
      waterColor: spec.waterColor,
      skyHorizonColor: spec.skyHorizonColor,
      skyZenithColor: spec.skyZenithColor,
      fogColor: zone.fogColor,
      fogDensity: zone.fogDensity,
      opacity: spec.opacity,
      distortion: spec.distortion,
      rainOn: false,
      reflectOn: true,
      realPlanar: false,
      puddleShape: true,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(spec.width, spec.length, 1, 1), mat);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.set(-Math.PI * 0.5, yaw, 0);
    mesh.position.set(
      sp.pos.x + sp.right.x * spec.lat,
      planeY,
      sp.pos.z + sp.right.z * spec.lat
    );
    mesh.renderOrder = 2;
    group.add(mesh);
    return { spec, planeY, mesh, mat };
  });

  const roadMesh = new THREE.Mesh(
    buildRoadRibbonGeometry(sampleAtS, getSurfaceBump, noise, puddlePlanes),
    [dirtRoadMat, bridgeRoadMat, foundryRoadMat]
  );
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  const startSample = sampleAtS(0);
  const finishLineMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 1.94, 4.4),
    new THREE.MeshStandardMaterial({
      map: textures.finishLineTex,
      roughness: 0.84,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  finishLineMesh.rotation.x = -Math.PI * 0.5;
  finishLineMesh.receiveShadow = true;
  const finishAnchor = new THREE.Group();
  finishAnchor.add(finishLineMesh);
  orientObjectOnTrack(finishAnchor, startSample, 0, 0.07);
  group.add(finishAnchor);

  const canyonLeftMesh = new THREE.Mesh(buildCanyonWallSideGeometry(sampleAtS, -1, noise), canyonMat);
  const canyonRightMesh = new THREE.Mesh(buildCanyonWallSideGeometry(sampleAtS, 1, noise), canyonMat);
  canyonLeftMesh.receiveShadow = true;
  canyonRightMesh.receiveShadow = true;
  group.add(canyonLeftMesh, canyonRightMesh);

  const desertFloorMat = new THREE.MeshStandardMaterial({
    map: textures.sandstoneAlbedo,
    normalMap: textures.sandstoneNormal,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: textures.sandstoneRoughness,
    color: 0x9c6240,
    roughness: 1.0,
    metalness: 0.02,
  });
  const desertFloor = new THREE.Mesh(buildDesertBasinGeometry(lut, noise), desertFloorMat);
  desertFloor.receiveShadow = true;
  desertFloor.position.set(
    (lut.bounds.minX + lut.bounds.maxX) * 0.5,
    0,
    (lut.bounds.minZ + lut.bounds.maxZ) * 0.5
  );
  group.add(desertFloor);

  // =========================================================================
  // 5 ICONIC ZONE GANTRY ARCHWAYS (Instanced Steel Frames + Unique Signs!)
  // =========================================================================
  const gantrySpecs = [
    {
      s: 0,
      width: 24.4,
      height: 12.2,
      title: '01 ROTOR RIDGE',
      sub: 'JAW GATE · START / FINISH',
      bg: '#231712',
      accent: '#f59e0b',
      checkeredTop: true,
      signW: 16.5,
      signH: 3.4,
    },
    {
      s: 248,
      width: 23.2,
      height: 11.0,
      title: 'RIVET BRIDGE',
      sub: 'GORGE CROSSING',
      bg: '#1c242c',
      accent: '#f59e0b',
      checkeredTop: true,
      signW: 14.8,
      signH: 3.1,
    },
    {
      s: 530,
      width: 24.4,
      height: 12.6,
      title: 'FOUNDRY 09',
      sub: 'SMELTING SECTOR · EXTREME HEAT',
      bg: '#1c0f0a',
      accent: '#ff6a1a',
      checkeredTop: false,
      signW: 16.0,
      signH: 3.4,
    },
    {
      s: 892,
      width: 24.0,
      height: 11.6,
      title: 'CHAIN GORGE',
      sub: 'TERRACOTTA CANYON',
      bg: '#2b160d',
      accent: '#fb923c',
      checkeredTop: false,
      signW: 15.0,
      signH: 3.1,
    },
    {
      s: 1228,
      width: 24.0,
      height: 11.4,
      title: 'ROCKFALL PASS',
      sub: 'DANGER · FINAL SPRINT',
      bg: '#2b0f0a',
      accent: '#ef4444',
      checkeredTop: false,
      signW: 15.0,
      signH: 3.1,
    },
  ];

  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const gantryRustInst = new THREE.InstancedMesh(unitBoxGeo, rustSteelMat, gantrySpecs.length * 3);
  const gantryDarkInst = new THREE.InstancedMesh(unitBoxGeo, darkIronMat, gantrySpecs.length * 3);
  registerShadowCaster(gantryRustInst);
  registerShadowCaster(gantryDarkInst);

  const tmpPos = new THREE.Vector3();
  const tmpMat = new THREE.Matrix4();
  let grIdx = 0;
  let gdIdx = 0;

  for (const gs of gantrySpecs) {
    const sp = sampleAtS(gs.s);
    const hw = gs.width * 0.5;
    buildMatrixFromTrackFrame(sp, -hw, gs.height * 0.5, tmpPos, tmpMat, 0, 1.45, gs.height, 1.45);
    gantryRustInst.setMatrixAt(grIdx++, tmpMat);
    buildMatrixFromTrackFrame(sp, hw, gs.height * 0.5, tmpPos, tmpMat, 0, 1.45, gs.height, 1.45);
    gantryRustInst.setMatrixAt(grIdx++, tmpMat);
    pushStaticContactAo(sp, -hw, 0.05, 3.6, 3.6);
    pushStaticContactAo(sp, hw, 0.05, 3.6, 3.6);
    buildMatrixFromTrackFrame(sp, 0, gs.height, tmpPos, tmpMat, 0, gs.width + 2.4, 1.35, 1.55);
    gantryRustInst.setMatrixAt(grIdx++, tmpMat);

    buildMatrixFromTrackFrame(sp, -hw + 1.5, gs.height - 2.2, tmpPos, tmpMat, 0, 0.65, 5.0, 0.75, -0.64);
    gantryDarkInst.setMatrixAt(gdIdx++, tmpMat);
    buildMatrixFromTrackFrame(sp, hw - 1.5, gs.height - 2.2, tmpPos, tmpMat, 0, 0.65, 5.0, 0.75, 0.64);
    gantryDarkInst.setMatrixAt(gdIdx++, tmpMat);
    buildMatrixFromTrackFrame(sp, 0, gs.height - 1.25, tmpPos, tmpMat, 0, gs.width + 1.0, 0.45, 0.9);
    gantryDarkInst.setMatrixAt(gdIdx++, tmpMat);

    const signTex = createGantrySignTexture(gs.title, gs.sub, {
      bg: gs.bg,
      accent: gs.accent,
      checkeredTop: gs.checkeredTop,
    });
    const signMesh = new THREE.Mesh(
      new THREE.BoxGeometry(gs.signW, gs.signH, 0.42),
      new THREE.MeshStandardMaterial({
        map: signTex,
        roughness: 0.56,
        metalness: 0.35,
        emissive: new THREE.Color(0x281408),
        emissiveMap: signTex,
        emissiveIntensity: 0.36,
      })
    );
    orientObjectOnTrack(signMesh, sp, 0, gs.height + gs.signH * 0.42);
    group.add(signMesh);
  }
  gantryRustInst.instanceMatrix.needsUpdate = true;
  gantryDarkInst.instanceMatrix.needsUpdate = true;
  group.add(gantryRustInst, gantryDarkInst);

  // JAW GATE jagged steel teeth (1 InstancedMesh for all 19 teeth!) + volumetric spotlights + hero halos
  const jawTeethInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.58, 2.25, 4), brightToothMat, 19);
  const jawDummy = new THREE.Object3D();
  let jtIdx = 0;
  for (let i = -5; i <= 5; i += 1) {
    jawDummy.position.set(i * 1.9, 10.25, 0);
    jawDummy.rotation.set(Math.PI, Math.PI * 0.25, 0);
    jawDummy.updateMatrix();
    jawTeethInst.setMatrixAt(jtIdx++, jawDummy.matrix);
  }
  for (let k = 0; k < 4; k += 1) {
    const ty = 2.6 + k * 2.0;
    jawDummy.position.set(-11.0, ty, 0);
    jawDummy.rotation.set(0, 0, -Math.PI * 0.5);
    jawDummy.updateMatrix();
    jawTeethInst.setMatrixAt(jtIdx++, jawDummy.matrix);
    jawDummy.position.set(11.0, ty, 0);
    jawDummy.rotation.set(0, 0, Math.PI * 0.5);
    jawDummy.updateMatrix();
    jawTeethInst.setMatrixAt(jtIdx++, jawDummy.matrix);
  }
  jawTeethInst.instanceMatrix.needsUpdate = true;
  const jawFxGroup = new THREE.Group();
  jawFxGroup.add(jawTeethInst);
  for (const sx of [-9.5, 9.5]) {
    const beam = createVolumetricBeam(0xffb454, 15, 3.8, 0.16);
    beam.position.set(sx, 11.4, 0.2);
    beam.rotation.x = -Math.PI * 0.42;
    jawFxGroup.add(beam);
    volumetricBeams.push(beam);

    const halo = safeEmissiveHalo(0xff9d3b, 4.4, 0.72);
    halo.position.set(sx, 11.8, 0.6);
    jawFxGroup.add(halo);
    heroHalos.push(halo);
  }
  orientObjectOnTrack(jawFxGroup, startSample, 0, 0);
  group.add(jawFxGroup);

  // Foundry 09 side "09" portal badges (1 InstancedMesh = 1 draw call)
  const badge09Tex = createGantrySignTexture('09', '', { bg: '#21100a', accent: '#ff7a2f' });
  const badge09Inst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(3.2, 2.2, 0.35),
    new THREE.MeshStandardMaterial({
      map: badge09Tex,
      emissive: new THREE.Color(0xff5a14),
      emissiveMap: badge09Tex,
      emissiveIntensity: 0.6,
      roughness: 0.45,
      metalness: 0.4,
    }),
    2
  );
  const fEntryS = sampleAtS(530);
  buildMatrixFromTrackFrame(fEntryS, -12.2, 6.2, tmpPos, tmpMat);
  badge09Inst.setMatrixAt(0, tmpMat);
  buildMatrixFromTrackFrame(fEntryS, 12.2, 6.2, tmpPos, tmpMat);
  badge09Inst.setMatrixAt(1, tmpMat);
  badge09Inst.instanceMatrix.needsUpdate = true;
  group.add(badge09Inst);

  // Giant Distant Spinning Silhouette Mining Rotor Wheel (6 draw calls total!)
  const rotorSample = sampleAtS(190);
  const miningRotorGroup = new THREE.Group();
  const rotorWorldPos = rotorSample.pos
    .clone()
    .addScaledVector(rotorSample.right, -74)
    .add(new THREE.Vector3(0, 6, 0));
  miningRotorGroup.position.copy(rotorWorldPos);
  miningRotorGroup.rotation.y = 0.55;

  const rotorTowerMat = new THREE.MeshStandardMaterial({
    color: 0x3a2a24,
    roughness: 0.85,
    metalness: 0.58,
  });
  const towerBase = new THREE.Mesh(new THREE.BoxGeometry(11, 44, 11), rotorTowerMat);
  towerBase.position.set(0, 18, 0);
  const boomArm = new THREE.Mesh(new THREE.BoxGeometry(46, 4.5, 4.5), rotorTowerMat);
  boomArm.position.set(16, 40, 0);
  boomArm.rotation.z = 0.24;
  miningRotorGroup.add(towerBase, boomArm);

  const rotorWheelGroup = new THREE.Group();
  rotorWheelGroup.position.set(36, 46, 0);
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(21, 1.4, 8, 28), rotorTowerMat);
  const wheelInner = new THREE.Mesh(new THREE.TorusGeometry(12, 0.9, 6, 20), rotorTowerMat);
  const spokesInst = new THREE.InstancedMesh(new THREE.BoxGeometry(42, 1.15, 1.15), rotorTowerMat, 6);
  for (let i = 0; i < 6; i += 1) {
    jawDummy.position.set(0, 0, 0);
    jawDummy.rotation.set(0, 0, (i / 6) * Math.PI);
    jawDummy.scale.set(1, 1, 1);
    jawDummy.updateMatrix();
    spokesInst.setMatrixAt(i, jawDummy.matrix);
  }
  spokesInst.instanceMatrix.needsUpdate = true;

  const bucketsInst = new THREE.InstancedMesh(new THREE.BoxGeometry(3.4, 2.8, 3.6), rustSteelMat, 14);
  for (let i = 0; i < 14; i += 1) {
    const ang = (i / 14) * Math.PI * 2;
    jawDummy.position.set(Math.cos(ang) * 22.6, Math.sin(ang) * 22.6, 0);
    jawDummy.rotation.set(0, 0, ang);
    jawDummy.scale.set(1, 1, 1);
    jawDummy.updateMatrix();
    bucketsInst.setMatrixAt(i, jawDummy.matrix);
  }
  bucketsInst.instanceMatrix.needsUpdate = true;
  rotorWheelGroup.add(wheelRim, wheelInner, spokesInst, bucketsInst);
  miningRotorGroup.add(rotorWheelGroup);
  group.add(miningRotorGroup);

  const rotorHubWorld = rotorWheelGroup.position
    .clone()
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.55)
    .add(rotorWorldPos);
  gpuHaloEntries.push({ pos: rotorHubWorld, color: 0xff4220, size: 11.0, pulseKind: 2 });

  // =========================================================================
  // TRAP 1: SAW-GEAR CRUSHER (s = 148m, left lane) — 7 draw calls!
  // =========================================================================
  const trap1Sample = sampleAtS(148);
  const sawTrapGroup = new THREE.Group();
  orientObjectOnTrack(sawTrapGroup, trap1Sample, 0, 0);

  const sawFrameInst = new THREE.InstancedMesh(unitBoxGeo, darkIronMat, 3);
  jawDummy.position.set(-12.2, 5.75, 0);
  jawDummy.rotation.set(0, 0, 0);
  jawDummy.scale.set(2.4, 11.5, 2.8);
  jawDummy.updateMatrix();
  sawFrameInst.setMatrixAt(0, jawDummy.matrix);
  jawDummy.position.set(-7.6, 8.8, 0);
  jawDummy.scale.set(10.5, 1.5, 1.9);
  jawDummy.updateMatrix();
  sawFrameInst.setMatrixAt(1, jawDummy.matrix);
  jawDummy.position.set(-4.6, 6.2, 0);
  jawDummy.scale.set(1.4, 4.8, 2.2);
  jawDummy.updateMatrix();
  sawFrameInst.setMatrixAt(2, jawDummy.matrix);
  sawFrameInst.instanceMatrix.needsUpdate = true;
  registerShadowCaster(sawFrameInst);

  const sawSignTex = createGantrySignTexture('CRUSHER', 'KEEP RIGHT >>>', {
    bg: '#2c0f08',
    accent: '#ff6b1a',
  });
  const sawSign = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 1.6, 0.32),
    new THREE.MeshStandardMaterial({
      map: sawSignTex,
      roughness: 0.5,
      metalness: 0.3,
      emissive: new THREE.Color(0x521808),
      emissiveMap: sawSignTex,
      emissiveIntensity: 0.55,
    })
  );
  sawSign.position.set(-6.5, 10.6, 0.5);
  sawTrapGroup.add(sawFrameInst, sawSign);

  const sawWheelGroup = new THREE.Group();
  sawWheelGroup.position.set(-4.6, 4.15, 0);
  const sawDisk = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.52, 24), rustSteelMat);
  sawDisk.rotation.x = Math.PI * 0.5;
  registerShadowCaster(sawDisk);
  const sawHub = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 1.35, 16), darkIronMat);
  sawHub.rotation.x = Math.PI * 0.5;
  const sawRing = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.16, 8, 24), amberGlowMat);
  const sawTeethInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.48, 1.15, 4), brightToothMat, 18);
  for (let i = 0; i < 18; i += 1) {
    const a = (i / 18) * Math.PI * 2;
    jawDummy.position.set(Math.cos(a) * 3.72, Math.sin(a) * 3.72, 0);
    jawDummy.rotation.set(0, 0, a - Math.PI * 0.5 - 0.32);
    jawDummy.scale.set(1, 1, 1);
    jawDummy.updateMatrix();
    sawTeethInst.setMatrixAt(i, jawDummy.matrix);
  }
  sawTeethInst.instanceMatrix.needsUpdate = true;
  registerShadowCaster(sawTeethInst);
  sawWheelGroup.add(sawDisk, sawHub, sawRing, sawTeethInst);
  sawTrapGroup.add(sawWheelGroup);
  group.add(sawTrapGroup);

  gpuHaloEntries.push({
    pos: trap1Sample.pos.clone().addScaledVector(trap1Sample.right, -4.6).addScaledVector(trap1Sample.up, 0.9),
    color: 0xff7722,
    size: 5.5,
    pulseKind: 1,
  });
  pushStaticContactAo(trap1Sample, -12.2, 0.05, 4.8, 5.2);

  // =========================================================================
  // ZONE 1: RIVET BRIDGE + TURQUOISE RIVER + CLIFF WATERFALL
  // =========================================================================
  const bridgeDeckUnder = new THREE.Mesh(buildBridgeDeckUnderGeometry(sampleAtS), bridgeTrussMat);
  bridgeDeckUnder.receiveShadow = true;
  const railCurbLeft = new THREE.Mesh(buildBridgeGuardrailRibbon(sampleAtS, -1, 0.0, 0.3), rustSteelMat);
  const railCurbRight = new THREE.Mesh(buildBridgeGuardrailRibbon(sampleAtS, 1, 0.0, 0.3), rustSteelMat);
  const railTopLeft = new THREE.Mesh(buildBridgeGuardrailRibbon(sampleAtS, -1, 0.78, 0.92), bridgeTrussMat);
  const railTopRight = new THREE.Mesh(buildBridgeGuardrailRibbon(sampleAtS, 1, 0.78, 0.92), bridgeTrussMat);
  group.add(bridgeDeckUnder, railCurbLeft, railCurbRight, railTopLeft, railTopRight);

  const railPostS = [];
  for (let s = 244; s <= 526; s += 8) railPostS.push(s);
  const railPostsInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.24, 0.94, 0.24),
    bridgeTrussMat,
    railPostS.length * 2
  );
  let rpIdx = 0;
  for (const s of railPostS) {
    const sp = sampleAtS(s);
    buildMatrixFromTrackFrame(sp, -11.16, 0.47, tmpPos, tmpMat);
    railPostsInst.setMatrixAt(rpIdx++, tmpMat);
    buildMatrixFromTrackFrame(sp, 11.16, 0.47, tmpPos, tmpMat);
    railPostsInst.setMatrixAt(rpIdx++, tmpMat);
  }
  railPostsInst.instanceMatrix.needsUpdate = true;
  group.add(railPostsInst);

  // Bridge piers (1 InstancedMesh = 1 draw call)
  const pierStops = [276, 322, 385, 448, 496];
  const piersInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 24, 3.2), concreteMat, pierStops.length * 2);
  piersInst.receiveShadow = true;
  let pIdx = 0;
  for (const sPier of pierStops) {
    const sp = sampleAtS(sPier);
    buildMatrixFromTrackFrame(sp, -9.4, -13.5, tmpPos, tmpMat);
    piersInst.setMatrixAt(pIdx++, tmpMat);
    buildMatrixFromTrackFrame(sp, 9.4, -13.5, tmpPos, tmpMat);
    piersInst.setMatrixAt(pIdx++, tmpMat);

    const waterYOffset = RIVER_Y - sp.pos.y + 0.09;
    pushStaticContactAo(sp, -9.4, waterYOffset, 5.4, 6.2);
    pushStaticContactAo(sp, 9.4, waterYOffset, 5.4, 6.2);
  }
  piersInst.instanceMatrix.needsUpdate = true;
  group.add(piersInst);

  // Suspension Towers (2 InstancedMeshes = 2 draw calls) + Merged Catenary Cables (1 draw call)
  const towerPositionsS = [322, 448];
  const towerColsInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, 34, 2.2), rustSteelMat, 4);
  const towerCrossInst = new THREE.InstancedMesh(new THREE.BoxGeometry(24.8, 1.8, 1.6), bridgeTrussMat, 6);
  registerShadowCaster(towerColsInst);
  const towerTopLeft = [];
  const towerTopRight = [];
  let tcCol = 0;
  let tcCross = 0;

  for (const sTow of towerPositionsS) {
    const sp = sampleAtS(sTow);
    buildMatrixFromTrackFrame(sp, -11.8, 15.5, tmpPos, tmpMat);
    towerColsInst.setMatrixAt(tcCol++, tmpMat);
    buildMatrixFromTrackFrame(sp, 11.8, 15.5, tmpPos, tmpMat);
    towerColsInst.setMatrixAt(tcCol++, tmpMat);

    for (const h of [12.0, 22.0, 31.2]) {
      buildMatrixFromTrackFrame(sp, 0, h, tmpPos, tmpMat);
      towerCrossInst.setMatrixAt(tcCross++, tmpMat);
    }

    const topL = sp.pos.clone().addScaledVector(sp.right, -11.8).addScaledVector(sp.up, 31.2);
    const topR = sp.pos.clone().addScaledVector(sp.right, 11.8).addScaledVector(sp.up, 31.2);
    towerTopLeft.push(topL);
    towerTopRight.push(topR);
    gpuHaloEntries.push({ pos: topL.clone().add(new THREE.Vector3(0, 2, 0)), color: 0xff6b24, size: 5.5, pulseKind: 2 });
    gpuHaloEntries.push({ pos: topR.clone().add(new THREE.Vector3(0, 2, 0)), color: 0xff6b24, size: 5.5, pulseKind: 2 });
  }
  towerColsInst.instanceMatrix.needsUpdate = true;
  towerCrossInst.instanceMatrix.needsUpdate = true;
  group.add(towerColsInst, towerCrossInst);

  const s244 = sampleAtS(244);
  const s524 = sampleAtS(524);
  const cableStartL = s244.pos.clone().addScaledVector(s244.right, -11.6).add(new THREE.Vector3(0, 4.5, 0));
  const cableStartR = s244.pos.clone().addScaledVector(s244.right, 11.6).add(new THREE.Vector3(0, 4.5, 0));
  const cableEndL = s524.pos.clone().addScaledVector(s524.right, -11.6).add(new THREE.Vector3(0, 4.5, 0));
  const cableEndR = s524.pos.clone().addScaledVector(s524.right, 11.6).add(new THREE.Vector3(0, 4.5, 0));

  const bridgeCableGeo = mergeIndexedGeometries([
    buildCatenaryTube(cableStartL, towerTopLeft[0], 6.5, 0.34, 18),
    buildCatenaryTube(towerTopLeft[0], towerTopLeft[1], 16.5, 0.34, 22),
    buildCatenaryTube(towerTopLeft[1], cableEndL, 6.5, 0.34, 18),
    buildCatenaryTube(cableStartR, towerTopRight[0], 6.5, 0.34, 18),
    buildCatenaryTube(towerTopRight[0], towerTopRight[1], 16.5, 0.34, 22),
    buildCatenaryTube(towerTopRight[1], cableEndR, 6.5, 0.34, 18),
  ]);
  group.add(new THREE.Mesh(bridgeCableGeo, bridgeTrussMat));

  // Full supported steel truss portal frames across Rivet Bridge (top beam + 2 vertical columns + 2 diagonal gussets)
  const trussStops = [278, 355, 385, 415, 488];
  const trussInst = new THREE.InstancedMesh(unitBoxGeo, bridgeTrussMat, trussStops.length * 5);
  let trIdx = 0;
  for (let i = 0; i < trussStops.length; i += 1) {
    const sp = sampleAtS(trussStops[i]);
    buildMatrixFromTrackFrame(sp, 0, 10.6, tmpPos, tmpMat, 0, 24.4, 0.9, 0.95);
    trussInst.setMatrixAt(trIdx++, tmpMat);
    buildMatrixFromTrackFrame(sp, -11.65, 5.2, tmpPos, tmpMat, 0, 1.05, 11.2, 1.05);
    trussInst.setMatrixAt(trIdx++, tmpMat);
    buildMatrixFromTrackFrame(sp, 11.65, 5.2, tmpPos, tmpMat, 0, 1.05, 11.2, 1.05);
    trussInst.setMatrixAt(trIdx++, tmpMat);
    buildMatrixFromTrackFrame(sp, -10.1, 8.9, tmpPos, tmpMat, 0, 0.55, 4.2, 0.65, -0.68);
    trussInst.setMatrixAt(trIdx++, tmpMat);
    buildMatrixFromTrackFrame(sp, 10.1, 8.9, tmpPos, tmpMat, 0, 0.55, 4.2, 0.65, 0.68);
    trussInst.setMatrixAt(trIdx++, tmpMat);
  }
  trussInst.instanceMatrix.needsUpdate = true;
  registerShadowCaster(trussInst);
  group.add(trussInst);

  // Turquoise-Teal Canyon River under & beside Rivet Bridge
  const bridgeMidSample = sampleAtS(385);
  const waterMat = createWaterShaderMaterial({
    waterColor: 0x0f8a98,
    skyHorizonColor: 0xaaf2f6,
    skyZenithColor: 0x2692a6,
    fogColor: TRACK_ZONES[1].fogColor,
    fogDensity: TRACK_ZONES[1].fogDensity,
    opacity: 0.97,
    rainOn: false,
    reflectOn: true,
    realPlanar: false,
  });
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(440, 350, 1, 1), waterMat);
  waterMesh.rotation.x = -Math.PI * 0.5;
  waterMesh.position.set(bridgeMidSample.pos.x + 28, RIVER_Y, bridgeMidSample.pos.z + 36);
  group.add(waterMesh);

  // Animated Twin Cliffside Waterfall cascading down the sculpted left sandstone alcove cliff
  const wfSample = sampleAtS(392);
  const waterfallGroup = new THREE.Group();
  orientObjectOnTrack(waterfallGroup, wfSample, -23.5, 0, Math.PI * 0.34);

  const wfOuterMat = new THREE.MeshBasicMaterial({
    map: textures.waterfallTex,
    color: 0x96ebf4,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const wfCoreMat = new THREE.MeshBasicMaterial({
    map: textures.waterfallTex,
    color: 0xdafaff,
    transparent: true,
    opacity: 0.29,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const wfTopY = 33.5;
  const wfHeight = wfTopY - RIVER_Y;
  const wfMidY = (wfTopY + RIVER_Y) * 0.5 - wfSample.pos.y;

  const waterfallSheet = new THREE.Mesh(new THREE.PlaneGeometry(26, wfHeight, 4, 8), wfOuterMat);
  waterfallSheet.position.set(0, wfMidY, 0);
  waterfallSheet.rotation.x = -0.14;

  const waterfallCore = new THREE.Mesh(new THREE.PlaneGeometry(15, wfHeight), wfCoreMat);
  waterfallCore.position.set(0, wfMidY, 0.55);
  waterfallCore.rotation.x = -0.14;

  const waterfallSide = new THREE.Mesh(new THREE.PlaneGeometry(15, wfHeight * 0.88), wfOuterMat);
  waterfallSide.position.set(-19.0, wfMidY - 2.0, 3.2);
  waterfallSide.rotation.set(-0.12, 0.24, 0);

  const plungeFoam = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 26),
    new THREE.MeshBasicMaterial({
      map: textures.cloudPuffTex,
      color: 0xd8f8ff,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  plungeFoam.rotation.x = -Math.PI * 0.5;
  plungeFoam.position.set(-4.0, RIVER_Y - wfSample.pos.y + 0.22, 4.2);
  waterfallGroup.add(waterfallSheet, waterfallCore, waterfallSide, plungeFoam);
  group.add(waterfallGroup);

  const mistCount = quality.tier === 'eco' ? 14 : 24;
  const waterfallMistMesh = new THREE.InstancedMesh(
    buildCrossedPuffGeometry(4.2),
    new THREE.MeshBasicMaterial({
      map: textures.cloudPuffTex,
      color: 0xdff8ff,
      transparent: true,
      opacity: 0.27,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    mistCount
  );
  waterfallMistMesh.renderOrder = 3;
  const mistSeeds = [];
  const mistBaseWorld = wfSample.pos.clone().addScaledVector(wfSample.right, -26.5).setY(RIVER_Y + 0.6);
  const mistRand = mulberry32(31415);
  for (let i = 0; i < mistCount; i += 1) {
    mistSeeds.push({
      ox: (mistRand() - 0.5) * 10.5,
      oz: (mistRand() - 0.5) * 9.5,
      phase: mistRand(),
      speed: 0.22 + mistRand() * 0.2,
      scale: 0.58 + mistRand() * 0.55,
    });
  }
  group.add(waterfallMistMesh);

  // =========================================================================
  // ZONE 2: FOUNDRY 09 SMELTING TUNNEL + 4 MOLTEN SLAG CHUTES + TRAP 2
  // =========================================================================
  const foundryTunnelMat = new THREE.MeshStandardMaterial({
    map: textures.metalPBR.map,
    normalMap: textures.foundryWallNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: textures.foundryWallRoughness,
    color: 0x5c463e,
    emissive: new THREE.Color(0x471908),
    emissiveMap: textures.metalPBR.map,
    emissiveIntensity: 0.58,
    roughness: 0.94,
    metalness: 0.48,
    side: THREE.DoubleSide,
  });
  const foundryTunnelMesh = new THREE.Mesh(
    buildFoundryTunnelGeometry(sampleAtS),
    foundryTunnelMat
  );
  foundryTunnelMesh.receiveShadow = true;
  group.add(foundryTunnelMesh);

  const foundryRibS = [];
  for (let s = 540; s <= 870; s += 10) foundryRibS.push(s);
  const foundryRibsMesh = new THREE.InstancedMesh(
    unitBoxGeo,
    foundryMetalMat,
    foundryRibS.length * 3
  );
  let frIdx = 0;
  for (let i = 0; i < foundryRibS.length; i += 1) {
    const sp = sampleAtS(foundryRibS[i]);
    buildMatrixFromTrackFrame(sp, 0, 13.4, tmpPos, tmpMat, 0, 24.4, 1.0, 1.15);
    foundryRibsMesh.setMatrixAt(frIdx++, tmpMat);
    buildMatrixFromTrackFrame(sp, -12.1, 6.4, tmpPos, tmpMat, 0, 0.9, 13.0, 1.1);
    foundryRibsMesh.setMatrixAt(frIdx++, tmpMat);
    buildMatrixFromTrackFrame(sp, 12.1, 6.4, tmpPos, tmpMat, 0, 0.9, 13.0, 1.1);
    foundryRibsMesh.setMatrixAt(frIdx++, tmpMat);
  }
  foundryRibsMesh.instanceMatrix.needsUpdate = true;
  group.add(foundryRibsMesh);

  const stripS = [];
  for (let s = 544; s <= 866; s += 12) stripS.push(s);
  const foundryStripsMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.45, 7.2, 0.55),
    furnaceGlowMat,
    stripS.length * 2
  );
  let stripIdx = 0;
  for (const s of stripS) {
    const sp = sampleAtS(s);
    buildMatrixFromTrackFrame(sp, -11.95, 4.4, tmpPos, tmpMat);
    foundryStripsMesh.setMatrixAt(stripIdx++, tmpMat);
    buildMatrixFromTrackFrame(sp, 11.95, 4.4, tmpPos, tmpMat);
    foundryStripsMesh.setMatrixAt(stripIdx++, tmpMat);
  }
  foundryStripsMesh.instanceMatrix.needsUpdate = true;
  group.add(foundryStripsMesh);

  // 4 Pouring Molten Lava/Steel Slag Chutes (Forge-lit crucibles, glowing mouths, streams, vats + volumetric beams)
  const moltenVatMat = new THREE.MeshStandardMaterial({
    color: 0xffa638,
    emissive: new THREE.Color(0xff6210),
    emissiveIntensity: 3.4,
    roughness: 0.18,
    metalness: 0.08,
  });
  const chuteSpecs = [
    { s: 588, side: -1 },
    { s: 652, side: 1 },
    { s: 716, side: -1 },
    { s: 772, side: 1 },
  ];
  const cruciblesInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(1.75, 1.32, 3.0, 12),
    foundryMetalMat,
    chuteSpecs.length
  );
  const crucibleMouthsInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(1.42, 1.42, 0.45, 12),
    moltenVatMat,
    chuteSpecs.length
  );
  const streamsInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.46, 0.68, 8.8, 10, 1, true),
    new THREE.MeshBasicMaterial({ map: textures.moltenTex, color: 0xffc864 }),
    chuteSpecs.length
  );
  const vatShellsInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(3.8, 1.6, 5.2),
    foundryMetalMat,
    chuteSpecs.length
  );
  const vatGlowsInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(3.25, 0.18, 4.55),
    moltenVatMat,
    chuteSpecs.length
  );

  for (let i = 0; i < chuteSpecs.length; i += 1) {
    const spec = chuteSpecs[i];
    const sp = sampleAtS(spec.s);
    const baseLat = spec.side * 10.7;

    buildMatrixFromTrackFrame(sp, baseLat + spec.side * 0.9, 9.6, tmpPos, tmpMat, 0, 1, 1, 1, spec.side * 0.58);
    cruciblesInst.setMatrixAt(i, tmpMat);
    buildMatrixFromTrackFrame(sp, baseLat + spec.side * 0.15, 9.5, tmpPos, tmpMat, 0, 1, 1, 1, spec.side * 0.58);
    crucibleMouthsInst.setMatrixAt(i, tmpMat);
    buildMatrixFromTrackFrame(sp, baseLat - spec.side * 0.15, 5.2, tmpPos, tmpMat, 0, 1, 1, 1, spec.side * 0.08);
    streamsInst.setMatrixAt(i, tmpMat);
    buildMatrixFromTrackFrame(sp, baseLat - spec.side * 0.2, 0.8, tmpPos, tmpMat);
    vatShellsInst.setMatrixAt(i, tmpMat);
    buildMatrixFromTrackFrame(sp, baseLat - spec.side * 0.2, 1.64, tmpPos, tmpMat);
    vatGlowsInst.setMatrixAt(i, tmpMat);
    pushStaticContactAo(sp, baseLat - spec.side * 0.2, 0.05, 5.4, 6.8);

    const beam = createVolumetricBeam(0xff9238, 11.6, 4.4, 0.34);
    orientObjectOnTrack(beam, sp, baseLat - spec.side * 0.2, 9.6);
    beam.rotateX(-Math.PI * 0.5);
    group.add(beam);
    volumetricBeams.push(beam);

    gpuHaloEntries.push({
      pos: sp.pos.clone().addScaledVector(sp.right, baseLat - spec.side * 0.2).addScaledVector(sp.up, 2.5),
      color: 0xff7a1a,
      size: 9.2,
      pulseKind: 1,
    });
    gpuHaloEntries.push({
      pos: sp.pos.clone().addScaledVector(sp.right, baseLat + spec.side * 0.1).addScaledVector(sp.up, 9.5),
      color: 0xffaa38,
      size: 7.4,
      pulseKind: 1,
    });
  }
  cruciblesInst.instanceMatrix.needsUpdate = true;
  crucibleMouthsInst.instanceMatrix.needsUpdate = true;
  streamsInst.instanceMatrix.needsUpdate = true;
  vatShellsInst.instanceMatrix.needsUpdate = true;
  vatGlowsInst.instanceMatrix.needsUpdate = true;
  group.add(cruciblesInst, crucibleMouthsInst, streamsInst, vatShellsInst, vatGlowsInst);

  // TRAP 2: Vertical Rotating Spike Crusher Drum (s = 815m, right lane) — 7 draw calls!
  const trap2Sample = sampleAtS(815);
  const spikeDrumTrapGroup = new THREE.Group();
  orientObjectOnTrack(spikeDrumTrapGroup, trap2Sample, 0, 0);

  const drumFrameInst = new THREE.InstancedMesh(unitBoxGeo, foundryMetalMat, 2);
  jawDummy.position.set(6.2, 8.9, 0);
  jawDummy.rotation.set(0, 0, 0);
  jawDummy.scale.set(10.8, 1.2, 2.4);
  jawDummy.updateMatrix();
  drumFrameInst.setMatrixAt(0, jawDummy.matrix);
  jawDummy.position.set(11.4, 4.75, 0);
  jawDummy.scale.set(2.0, 9.5, 2.8);
  jawDummy.updateMatrix();
  drumFrameInst.setMatrixAt(1, jawDummy.matrix);
  drumFrameInst.instanceMatrix.needsUpdate = true;
  registerShadowCaster(drumFrameInst);

  const drumSignTex = createGantrySignTexture('CRUSHER', '<<< KEEP LEFT', {
    bg: '#2c0f08',
    accent: '#ff6b1a',
  });
  const drumSign = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 1.6, 0.32),
    new THREE.MeshStandardMaterial({
      map: drumSignTex,
      roughness: 0.5,
      metalness: 0.3,
      emissive: new THREE.Color(0x521808),
      emissiveMap: drumSignTex,
      emissiveIntensity: 0.58,
    })
  );
  drumSign.position.set(5.4, 10.6, 0.5);
  spikeDrumTrapGroup.add(drumFrameInst, drumSign);

  const spikeDrumRotor = new THREE.Group();
  spikeDrumRotor.position.set(5.1, 4.3, 0);
  const drumCore = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.55, 8.4, 20), rustSteelMat);
  registerShadowCaster(drumCore);
  const drumCollarsInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(2.85, 2.85, 0.85, 20),
    hazardStripeMat,
    2
  );
  jawDummy.position.set(0, 3.85, 0);
  jawDummy.rotation.set(0, 0, 0);
  jawDummy.scale.set(1, 1, 1);
  jawDummy.updateMatrix();
  drumCollarsInst.setMatrixAt(0, jawDummy.matrix);
  jawDummy.position.set(0, -3.85, 0);
  jawDummy.updateMatrix();
  drumCollarsInst.setMatrixAt(1, jawDummy.matrix);
  drumCollarsInst.instanceMatrix.needsUpdate = true;

  const drumEmberRing = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.16, 8, 24), furnaceGlowMat);
  drumEmberRing.rotation.x = Math.PI * 0.5;
  drumEmberRing.position.y = -3.9;

  const drumSpikesInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.42, 1.85, 5), brightToothMat, 32);
  const tiers = [-2.6, -0.9, 0.9, 2.6];
  let dsIdx = 0;
  for (let tIdx = 0; tIdx < tiers.length; tIdx += 1) {
    const ty = tiers[tIdx];
    const phase = (tIdx % 2) * (Math.PI / 8);
    for (let k = 0; k < 8; k += 1) {
      const ang = phase + (k / 8) * Math.PI * 2;
      jawDummy.position.set(Math.cos(ang) * 3.15, ty, Math.sin(ang) * 3.15);
      jawDummy.rotation.set(0, -ang, -Math.PI * 0.5);
      jawDummy.scale.set(1, 1, 1);
      jawDummy.updateMatrix();
      drumSpikesInst.setMatrixAt(dsIdx++, jawDummy.matrix);
    }
  }
  drumSpikesInst.instanceMatrix.needsUpdate = true;
  registerShadowCaster(drumSpikesInst);

  spikeDrumRotor.add(drumCore, drumCollarsInst, drumEmberRing, drumSpikesInst);
  spikeDrumTrapGroup.add(spikeDrumRotor);
  group.add(spikeDrumTrapGroup);

  gpuHaloEntries.push({
    pos: trap2Sample.pos.clone().addScaledVector(trap2Sample.right, 5.1).addScaledVector(trap2Sample.up, 1.2),
    color: 0xff5e1a,
    size: 6.8,
    pulseKind: 1,
  });
  pushStaticContactAo(trap2Sample, 11.4, 0.05, 4.4, 4.8);

  // =========================================================================
  // ZONE 3: CHAIN GORGE DRAPED CATENARY CHAINS & EXHAUST STEAM PIPES
  // =========================================================================
  const chainSpanS = [930, 976, 1024, 1072, 1126, 1178];
  const chainLinksInst = new THREE.InstancedMesh(
    new THREE.TorusGeometry(0.68, 0.24, 6, 10),
    rustSteelMat,
    chainSpanS.length * 18
  );
  const chainTubeGeos = [];
  let clIdx = 0;
  const cDummy = new THREE.Object3D();

  for (let c = 0; c < chainSpanS.length; c += 1) {
    const sp = sampleAtS(chainSpanS[c]);
    const pL = sp.pos.clone().addScaledVector(sp.right, -25).addScaledVector(sp.up, 20 + (c % 2) * 3.5);
    const pR = sp.pos.clone().addScaledVector(sp.right, 25).addScaledVector(sp.up, 21 - (c % 2) * 2.5);
    const sag = 5.4 + (c % 3) * 1.1;
    chainTubeGeos.push(buildCatenaryTube(pL, pR, sag, 0.22, 16));

    for (let k = 0; k < 18; k += 1) {
      const t = (k + 0.5) / 18;
      cDummy.position.lerpVectors(pL, pR, t);
      cDummy.position.y -= 4 * sag * t * (1 - t);
      cDummy.lookAt(pR);
      cDummy.rotateZ((k % 2) * (Math.PI * 0.5));
      cDummy.scale.set(1.2, 0.85, 1.0);
      cDummy.updateMatrix();
      chainLinksInst.setMatrixAt(clIdx++, cDummy.matrix);
    }
  }
  chainLinksInst.instanceMatrix.needsUpdate = true;
  group.add(new THREE.Mesh(mergeIndexedGeometries(chainTubeGeos), darkIronMat), chainLinksInst);

  // Industrial Overhead Exhaust Pipes + Billowing Steam Puffs
  const pipeSpanS = [956, 1044, 1110, 1164];
  const pipeInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.95, 0.95, 36, 10),
    darkIronMat,
    pipeSpanS.length
  );
  const steamEmitters = [];

  for (let i = 0; i < pipeSpanS.length; i += 1) {
    const sp = sampleAtS(pipeSpanS[i]);
    buildMatrixFromTrackFrame(sp, 0, 11.4, tmpPos, tmpMat, 0, 1, 1, 1, Math.PI * 0.5);
    pipeInst.setMatrixAt(i, tmpMat);

    const side = i % 2 === 0 ? -7.5 : 7.5;
    steamEmitters.push(sp.pos.clone().addScaledVector(sp.right, side).addScaledVector(sp.up, 11.6));
  }
  pipeInst.instanceMatrix.needsUpdate = true;
  group.add(pipeInst);

  const steamCount = steamEmitters.length * (quality.tier === 'eco' ? 5 : 8);
  const steamPuffsMesh = new THREE.InstancedMesh(
    buildCrossedPuffGeometry(3.4),
    new THREE.MeshBasicMaterial({
      map: textures.cloudPuffTex,
      color: 0xf6dfc2,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    steamCount
  );
  steamPuffsMesh.renderOrder = 3;
  const steamSeeds = [];
  const steamRand = mulberry32(9911);
  for (let i = 0; i < steamCount; i += 1) {
    steamSeeds.push({
      emitterIdx: i % steamEmitters.length,
      phase: steamRand(),
      speed: 0.28 + steamRand() * 0.2,
      driftX: (steamRand() - 0.5) * 4.5,
      driftZ: (steamRand() - 0.5) * 4.5,
      baseScale: 0.65 + steamRand() * 0.85,
    });
  }
  group.add(steamPuffsMesh);

  // =========================================================================
  // ZONE 4: ROCKFALL PASS BLAST WALLS, CRIMSON LAMPS & TRAP 3 BOULDERS
  // =========================================================================
  const blastWallS = [];
  for (let s = 1248; s <= 1500; s += 24) blastWallS.push(s);
  const blastWallsInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.6, 3.6, 12.0),
    concreteMat,
    blastWallS.length * 2
  );
  const crimsonPostsInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.14, 0.18, 2.2, 6),
    darkIronMat,
    blastWallS.length * 2
  );
  const crimsonDomesInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.45, 8, 8),
    crimsonGlowMat,
    blastWallS.length * 2
  );

  let bwIdx = 0;
  for (let i = 0; i < blastWallS.length; i += 1) {
    const sp = sampleAtS(blastWallS[i]);
    for (const side of [-1, 1]) {
      buildMatrixFromTrackFrame(sp, side * 12.2, 1.8, tmpPos, tmpMat);
      blastWallsInst.setMatrixAt(bwIdx, tmpMat);
      buildMatrixFromTrackFrame(sp, side * 12.2, 4.4, tmpPos, tmpMat);
      crimsonPostsInst.setMatrixAt(bwIdx, tmpMat);
      buildMatrixFromTrackFrame(sp, side * 12.2, 5.65, tmpPos, tmpMat);
      crimsonDomesInst.setMatrixAt(bwIdx, tmpMat);

      if (i % 2 === 0) {
        gpuHaloEntries.push({
          pos: sp.pos.clone().addScaledVector(sp.right, side * 12.2).addScaledVector(sp.up, 5.75),
          color: 0xff1e1e,
          size: 4.5,
          pulseKind: 2,
        });
      }
      bwIdx += 1;
    }
  }
  blastWallsInst.instanceMatrix.needsUpdate = true;
  blastWallsInst.receiveShadow = true;
  registerShadowCaster(blastWallsInst);
  crimsonPostsInst.instanceMatrix.needsUpdate = true;
  crimsonDomesInst.instanceMatrix.needsUpdate = true;
  group.add(blastWallsInst, crimsonPostsInst, crimsonDomesInst);

  for (let i = 0; i < blastWallS.length; i += 1) {
    const sp = sampleAtS(blastWallS[i]);
    pushStaticContactAo(sp, -12.2, 0.05, 3.2, 13.4);
    pushStaticContactAo(sp, 12.2, 0.05, 3.2, 13.4);
  }

  const boulderMat = new THREE.MeshStandardMaterial({
    map: textures.sandstoneAlbedo,
    normalMap: textures.sandstoneNormal,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: textures.sandstoneRoughness,
    color: 0xb84c32,
    roughness: 1.0,
    metalness: 0.04,
  });
  const rockfallCount = 6;
  const rockfallBouldersInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1.9, 0),
    boulderMat,
    rockfallCount
  );
  registerShadowCaster(rockfallBouldersInst);
  const rockfallDustInst = new THREE.InstancedMesh(
    buildCrossedPuffGeometry(4.4),
    new THREE.MeshBasicMaterial({
      map: textures.cloudPuffTex,
      color: 0xd98f56,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    rockfallCount
  );
  rockfallDustInst.renderOrder = 3;
  group.add(rockfallBouldersInst, rockfallDustInst);

  const rockfallBoulders = [];
  const rfRand = mulberry32(1365);
  for (let i = 0; i < rockfallCount; i += 1) {
    const sPos = 1353 + i * 4.8;
    const sp = sampleAtS(sPos);
    const scale = 0.85 + rfRand() * 0.42;
    rockfallBoulders.push({
      sample: sp,
      scaleX: scale * (0.9 + rfRand() * 0.25),
      scaleY: scale * (0.85 + rfRand() * 0.25),
      scaleZ: scale,
      radius: 1.9 * scale,
      phase: i / rockfallCount,
      cycleSec: 2.8 + (i % 3) * 0.35,
      targetLat: -8.6 + (i % 4) * 2.4,
      rotAxis: new THREE.Vector3(rfRand() - 0.5, rfRand() - 0.5, rfRand() - 0.5).normalize(),
    });
  }

  // =========================================================================
  // INSTANCED ROADSIDE PROPS ACROSS ALL 5 ZONES
  // =========================================================================
  // 1. Spiked Red/White Checkered Jersey Barriers
  const barrierPlacements = [];
  for (let s = 18; s <= 226; s += 16) {
    if (Math.abs(s - 148) > 14) barrierPlacements.push([s, -11.3]);
    barrierPlacements.push([s, 11.3]);
  }
  for (let s = 910; s <= 1205; s += 20) {
    barrierPlacements.push([s, -11.4]);
    barrierPlacements.push([s, 11.4]);
  }
  for (let s = 1410; s <= 1540; s += 18) {
    barrierPlacements.push([s, -11.3]);
    barrierPlacements.push([s, 11.3]);
  }
  const barriersBodyInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.95, 1.35, 6.2),
    hazardStripeMat,
    barrierPlacements.length
  );
  const barriersSpikesInst = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.16, 0.95, 4),
    brightToothMat,
    barrierPlacements.length * 3
  );
  let spkIdx = 0;
  for (let i = 0; i < barrierPlacements.length; i += 1) {
    const [bs, blat] = barrierPlacements[i];
    const sp = sampleAtS(bs);
    buildMatrixFromTrackFrame(sp, blat, 0.68, tmpPos, tmpMat);
    barriersBodyInst.setMatrixAt(i, tmpMat);
    pushStaticContactAo(sp, blat, 0.045, 2.35, 7.5);

    for (const dz of [-2.1, 0, 2.1]) {
      const sp2 = sampleAtS(bs + dz);
      buildMatrixFromTrackFrame(sp2, blat, 1.78, tmpPos, tmpMat);
      barriersSpikesInst.setMatrixAt(spkIdx++, tmpMat);
    }
  }
  barriersBodyInst.instanceMatrix.needsUpdate = true;
  barriersBodyInst.receiveShadow = true;
  registerShadowCaster(barriersBodyInst);
  barriersSpikesInst.instanceMatrix.needsUpdate = true;
  group.add(barriersBodyInst, barriersSpikesInst);

  // 2. Warm Amber Glowing Industrial Lanterns
  const lanternS = [];
  for (let s = 24; s <= 220; s += 32) lanternS.push(s);
  for (let s = 262; s <= 512; s += 26) lanternS.push(s);
  for (let s = 920; s <= 1190; s += 45) lanternS.push(s);
  const lanternPostsInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.16, 0.24, 5.8, 6),
    darkIronMat,
    lanternS.length * 2
  );
  const lanternHeadsInst = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.55, 0),
    amberGlowMat,
    lanternS.length * 2
  );
  let lanIdx = 0;
  for (let i = 0; i < lanternS.length; i += 1) {
    const sp = sampleAtS(lanternS[i]);
    for (const side of [-1, 1]) {
      buildMatrixFromTrackFrame(sp, side * 11.75, 2.9, tmpPos, tmpMat);
      lanternPostsInst.setMatrixAt(lanIdx, tmpMat);
      pushStaticContactAo(sp, side * 11.75, 0.045, 1.5, 1.5);
      buildMatrixFromTrackFrame(sp, side * 11.25, 5.95, tmpPos, tmpMat);
      lanternHeadsInst.setMatrixAt(lanIdx, tmpMat);

      gpuHaloEntries.push({
        pos: sp.pos.clone().addScaledVector(sp.right, side * 11.25).addScaledVector(sp.up, 5.95),
        color: 0xffa438,
        size: 4.8,
        pulseKind: 0,
      });
      lanIdx += 1;
    }
  }
  lanternPostsInst.instanceMatrix.needsUpdate = true;
  lanternHeadsInst.instanceMatrix.needsUpdate = true;
  group.add(lanternPostsInst, lanternHeadsInst);

  // 3. Red/Black Skull-Crown Hanging War-Banners
  const bannerS = [30, 62, 94, 126, 178, 210, 916, 972, 1028, 1084, 1140, 1196];
  const bannerPolesInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.14, 0.2, 8.6, 6),
    darkIronMat,
    bannerS.length * 2
  );
  const bannerClothsInst = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(2.3, 4.6),
    new THREE.MeshStandardMaterial({
      map: textures.warBannerTex,
      transparent: true,
      alphaTest: 0.2,
      roughness: 0.82,
      metalness: 0.05,
      side: THREE.DoubleSide,
    }),
    bannerS.length * 2
  );
  let banIdx = 0;
  for (const s of bannerS) {
    const sp = sampleAtS(s);
    for (const side of [-1, 1]) {
      buildMatrixFromTrackFrame(sp, side * 12.6, 4.3, tmpPos, tmpMat);
      bannerPolesInst.setMatrixAt(banIdx, tmpMat);
      pushStaticContactAo(sp, side * 12.6, 0.045, 1.6, 1.6);
      buildMatrixFromTrackFrame(sp, side * 11.4, 5.8, tmpPos, tmpMat, side > 0 ? Math.PI * 0.16 : -Math.PI * 0.16);
      bannerClothsInst.setMatrixAt(banIdx, tmpMat);
      banIdx += 1;
    }
  }
  bannerPolesInst.instanceMatrix.needsUpdate = true;
  bannerClothsInst.instanceMatrix.needsUpdate = true;
  group.add(bannerPolesInst, bannerClothsInst);

  // 4. Glowing Chevron Turn & Trap-Approach Boards (Z-rotation flips >>> cleanly into <<<)
  const chevronSpecs = [
    [88, -10.8, 0, true],
    [106, -10.8, 0, true],
    [124, -10.8, 0, true],
    [758, 10.8, Math.PI, true],
    [776, 10.8, Math.PI, true],
    [794, 10.8, Math.PI, true],
    [1300, -10.8, 0, true],
    [1320, -10.8, 0, true],
    [1340, -10.8, 0, true],
    [962, 11.4, Math.PI, false],
    [982, 11.4, Math.PI, false],
    [1002, 11.4, Math.PI, false],
    [1088, -11.4, 0, false],
    [1108, -11.4, 0, false],
    [1128, -11.4, 0, false],
    [1428, -11.4, 0, false],
    [1446, -11.4, 0, false],
    [1464, -11.4, 0, false],
    [1482, -11.4, 0, false],
    [1500, -11.4, 0, false],
    [1518, -11.4, 0, false],
  ];
  const turnChevrons = chevronSpecs.filter((c) => !c[3]);
  const hazardChevrons = chevronSpecs.filter((c) => c[3]);

  const chevSignGeo = new THREE.BoxGeometry(3.6, 1.75, 0.18);
  const turnChevMat = new THREE.MeshStandardMaterial({
    map: textures.chevronRightTex,
    emissive: new THREE.Color(0xf59e0b),
    emissiveMap: textures.chevronRightTex,
    emissiveIntensity: 0.72,
    roughness: 0.45,
    metalness: 0.2,
  });
  const hazardChevMat = new THREE.MeshStandardMaterial({
    map: textures.hazardChevronTex,
    emissive: new THREE.Color(0xff5a14),
    emissiveMap: textures.hazardChevronTex,
    emissiveIntensity: 1.35,
    roughness: 0.35,
    metalness: 0.2,
  });

  const chevPostsInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.24, 2.8, 0.24),
    darkIronMat,
    chevronSpecs.length
  );
  const turnChevInst = new THREE.InstancedMesh(chevSignGeo, turnChevMat, turnChevrons.length);
  const hazChevInst = new THREE.InstancedMesh(chevSignGeo, hazardChevMat, hazardChevrons.length);

  let cpIdx = 0;
  let tcIdx = 0;
  let hcIdx = 0;
  for (const [cs, clat, rotZ, isHazard] of chevronSpecs) {
    const sp = sampleAtS(cs);
    buildMatrixFromTrackFrame(sp, clat, 1.4, tmpPos, tmpMat);
    chevPostsInst.setMatrixAt(cpIdx++, tmpMat);
    pushStaticContactAo(sp, clat, 0.045, 1.5, 1.5);

    buildMatrixFromTrackFrame(sp, clat, 2.65, tmpPos, tmpMat, 0, 1, 1, 1, rotZ);
    if (isHazard) hazChevInst.setMatrixAt(hcIdx++, tmpMat);
    else turnChevInst.setMatrixAt(tcIdx++, tmpMat);
  }
  chevPostsInst.instanceMatrix.needsUpdate = true;
  turnChevInst.instanceMatrix.needsUpdate = true;
  hazChevInst.instanceMatrix.needsUpdate = true;
  group.add(chevPostsInst, turnChevInst, hazChevInst);

  // 5. Instanced Canyon Boulders & Rock Spires
  const rockCount = quality.tier === 'eco' ? 95 : 165;
  const canyonRocksMat = new THREE.MeshStandardMaterial({
    map: textures.sandstoneAlbedo,
    normalMap: textures.sandstoneNormal,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: textures.sandstoneRoughness,
    color: 0xa65c3a,
    roughness: 1.0,
    metalness: 0.03,
  });
  const canyonRocksInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(2.4, 0),
    canyonRocksMat,
    rockCount
  );
  const rockRand = mulberry32(4242);
  let rPlaced = 0;
  let rAttempts = 0;
  while (rPlaced < rockCount && rAttempts < rockCount * 6) {
    rAttempts += 1;
    const s = rockRand() * TRACK_LENGTH;
    if (s > 522 && s < 886) continue;
    const side = rockRand() > 0.5 ? 1 : -1;
    if (s > 236 && s < 532 && side > 0) continue;
    if (s > 335 && s < 445 && side < 0) continue;
    const sp = sampleAtS(s);
    const lat = side * (14.5 + rockRand() * 24.0);
    const elevBoost = s > 236 && s < 532 ? 10 + rockRand() * 16 : 0.8 + rockRand() * 12.0;
    cDummy.position.copy(sp.pos).addScaledVector(sp.right, lat).add(new THREE.Vector3(0, elevBoost, 0));
    cDummy.rotation.set(rockRand() * Math.PI, rockRand() * Math.PI, rockRand() * Math.PI);
    const sc = 0.75 + rockRand() * 2.4;
    cDummy.scale.set(
      sc * (0.8 + rockRand() * 0.6),
      sc * (0.65 + rockRand() * 0.9),
      sc * (0.8 + rockRand() * 0.6)
    );
    cDummy.updateMatrix();
    canyonRocksInst.setMatrixAt(rPlaced++, cDummy.matrix);
  }
  canyonRocksInst.count = rPlaced;
  canyonRocksInst.instanceMatrix.needsUpdate = true;
  group.add(canyonRocksInst);

  const trackShaftSpecs = [];
  const foundryVentS = [556, 594, 632, 672, 712, 752, 784, 818, 856];
  for (let i = 0; i < foundryVentS.length; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    trackShaftSpecs.push({
      kind: 'foundry',
      s: foundryVentS[i],
      lat: side * 3.4,
      yOffset: 13.45,
      radius: 4.1,
      length: 13.4,
      rotZ: -side * 0.24,
      rotX: 0.1,
      color: i % 2 === 0 ? 0xffaa48 : 0xff9236,
      opacity: 0.38,
      phase: i * 0.19,
    });
  }
  const rotorFloodS = [36, 98, 136, 162, 192, 224];
  for (let i = 0; i < rotorFloodS.length; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    trackShaftSpecs.push({
      kind: 'flood',
      s: rotorFloodS[i],
      lat: side * 11.1,
      yOffset: 9.1,
      radius: 3.7,
      length: 12.2,
      rotZ: -side * 0.56,
      rotX: 0.14,
      color: 0xffc670,
      opacity: 0.15,
      phase: 0.5 + i * 0.23,
    });
  }

  const volumetricShafts = createInstancedVolumetricShafts(trackShaftSpecs);
  const foundryVentInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(2.8, 0.32, 3.2),
    furnaceGlowMat,
    foundryVentS.length
  );
  const floodMastInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.16, 0.26, 9.4, 6),
    darkIronMat,
    rotorFloodS.length
  );
  const floodHeadInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.15, 0.55, 0.85),
    amberGlowMat,
    rotorFloodS.length
  );

  let fvIdx = 0;
  let flIdx = 0;
  for (let i = 0; i < trackShaftSpecs.length; i += 1) {
    const sh = trackShaftSpecs[i];
    const sp = sampleAtS(sh.s);
    buildMatrixFromTrackFrame(
      sp,
      sh.lat,
      sh.yOffset,
      tmpPos,
      tmpMat,
      0,
      sh.radius,
      sh.length,
      sh.radius,
      sh.rotZ,
      sh.rotX
    );
    volumetricShafts.mesh.setMatrixAt(i, tmpMat);

    if (sh.kind === 'foundry') {
      buildMatrixFromTrackFrame(sp, sh.lat, sh.yOffset + 0.08, tmpPos, tmpMat);
      foundryVentInst.setMatrixAt(fvIdx++, tmpMat);
      gpuHaloEntries.push({
        pos: sp.pos.clone().addScaledVector(sp.right, sh.lat).addScaledVector(sp.up, sh.yOffset - 0.15),
        color: 0xff8c2b,
        size: 6.2,
        pulseKind: 1,
      });
    } else {
      const mastLat = Math.sign(sh.lat) * 11.7;
      buildMatrixFromTrackFrame(sp, mastLat, 4.7, tmpPos, tmpMat);
      floodMastInst.setMatrixAt(flIdx, tmpMat);
      buildMatrixFromTrackFrame(sp, sh.lat, sh.yOffset + 0.15, tmpPos, tmpMat, 0, 1, 1, 1, sh.rotZ * 0.6);
      floodHeadInst.setMatrixAt(flIdx, tmpMat);
      pushStaticContactAo(sp, mastLat, 0.045, 1.7, 1.7);
      gpuHaloEntries.push({
        pos: sp.pos.clone().addScaledVector(sp.right, sh.lat).addScaledVector(sp.up, sh.yOffset + 0.1),
        color: 0xffba5c,
        size: 5.4,
        pulseKind: 0,
      });
      flIdx += 1;
    }
  }
  volumetricShafts.mesh.instanceMatrix.needsUpdate = true;
  foundryVentInst.instanceMatrix.needsUpdate = true;
  floodMastInst.instanceMatrix.needsUpdate = true;
  floodHeadInst.instanceMatrix.needsUpdate = true;
  group.add(volumetricShafts.mesh, foundryVentInst, floodMastInst, floodHeadInst);

  const haloCloud = createGpuHaloCloud(gpuHaloEntries);
  group.add(haloCloud.points);

  const contactAoGeo = new THREE.PlaneGeometry(1, 1);
  contactAoGeo.rotateX(-Math.PI * 0.5);
  const contactAoMat = new THREE.MeshBasicMaterial({
    map: textures.contactAoTex,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const staticContactAoInst = new THREE.InstancedMesh(
    contactAoGeo,
    contactAoMat,
    Math.max(1, staticContactAoTransforms.length)
  );
  staticContactAoInst.renderOrder = 1;
  for (let i = 0; i < staticContactAoTransforms.length; i += 1) {
    staticContactAoInst.setMatrixAt(i, staticContactAoTransforms[i]);
  }
  staticContactAoInst.count = staticContactAoTransforms.length;
  staticContactAoInst.instanceMatrix.needsUpdate = true;
  group.add(staticContactAoInst);

  const barrelContactAoInst = new THREE.InstancedMesh(
    contactAoGeo,
    contactAoMat,
    BARREL_LAYOUT.length
  );
  barrelContactAoInst.renderOrder = 1;
  const zeroScaleMat = new THREE.Matrix4().makeScale(0, 0, 0);

  const barrelGeo = new THREE.CylinderGeometry(0.48, 0.48, 1.32, 12);
  barrelGeo.translate(0, 0.66, 0);
  const barrelMat = new THREE.MeshStandardMaterial({
    map: textures.barrelTex,
    normalMap: textures.metalPBR.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: textures.metalPBR.roughnessMap,
    roughness: 0.72,
    metalness: 0.46,
  });

  const barrels = BARREL_LAYOUT.map(([bs, blat], idx) => {
    const sp = sampleAtS(bs);
    const pos = sp.pos.clone().addScaledVector(sp.right, blat);
    const mesh = new THREE.Mesh(barrelGeo, barrelMat);
    orientObjectOnTrack(mesh, sp, blat, 0, (idx * 1.17) % (Math.PI * 2));
    registerShadowCaster(mesh);
    group.add(mesh);

    const aoMatrix = new THREE.Matrix4();
    buildMatrixFromTrackFrame(sp, blat, 0.04, tmpPos, aoMatrix, 0, 1.85, 1, 1.85);
    barrelContactAoInst.setMatrixAt(idx, aoMatrix);

    const entry = {
      id: `barrel-${String(idx + 1).padStart(2, '0')}`,
      s: bs,
      lateral: blat,
      pos,
      alive: true,
      mesh,
      explode() {
        if (!entry.alive) return false;
        entry.alive = false;
        entry.mesh.visible = false;
        barrelContactAoInst.setMatrixAt(idx, zeroScaleMat);
        barrelContactAoInst.instanceMatrix.needsUpdate = true;
        return true;
      },
      reset() {
        entry.alive = true;
        entry.mesh.visible = true;
        barrelContactAoInst.setMatrixAt(idx, aoMatrix);
        barrelContactAoInst.instanceMatrix.needsUpdate = true;
      },
    };
    return entry;
  });
  barrelContactAoInst.instanceMatrix.needsUpdate = true;
  group.add(barrelContactAoInst);

  // =========================================================================
  // 14 GLOWING AMBER-GOLD "+ NITRO" BOOST PICKUPS
  // =========================================================================
  const nitroCanGeo = new THREE.OctahedronGeometry(0.88, 0);
  nitroCanGeo.scale(1.1, 1.35, 0.55);
  const nitroMat = new THREE.MeshStandardMaterial({
    map: textures.nitroTex,
    color: 0xffd166,
    emissive: new THREE.Color(0xff9800),
    emissiveIntensity: 1.65,
    roughness: 0.25,
    metalness: 0.45,
  });

  const nitroPickups = NITRO_LAYOUT.map(([ns, nlat], idx) => {
    const sp = sampleAtS(ns);
    const pos = sp.pos.clone().addScaledVector(sp.right, nlat);
    const mesh = new THREE.Mesh(nitroCanGeo, nitroMat);
    mesh.position.copy(pos).addScaledVector(sp.up, 1.15);
    group.add(mesh);

    const basePos = pos.clone();
    const upDir = sp.up.clone();
    let bobTime = idx * 0.72;

    const entry = {
      id: `nitro-${String(idx + 1).padStart(2, '0')}`,
      s: ns,
      lateral: nlat,
      pos: basePos,
      cooldown: 0,
      mesh,
      collect(respawnSec = 10) {
        if (entry.cooldown > 0) return false;
        entry.cooldown = respawnSec;
        entry.mesh.visible = false;
        return true;
      },
      reset() {
        entry.cooldown = 0;
        entry.mesh.visible = true;
      },
      update(dt) {
        const cdt = Math.min(0.1, Math.max(0, dt || 0));
        if (entry.cooldown > 0) {
          entry.cooldown = Math.max(0, entry.cooldown - cdt);
          entry.mesh.visible = entry.cooldown <= 0;
          if (entry.cooldown > 0) return;
        }
        entry.mesh.visible = true;
        bobTime += cdt;
        entry.mesh.rotation.y += cdt * 2.4;
        const hover = 1.15 + Math.sin(bobTime * 3.2) * 0.22;
        entry.mesh.position.copy(basePos).addScaledVector(upDir, hover);
      },
    };
    return entry;
  });

  // =========================================================================
  // TRAPS & HAZARD QUERY SYSTEM
  // =========================================================================
  function makeTrapHitCheck(trap) {
    return function checkHit(s, lateral, radius = 1.35) {
      const ds = Math.abs(signedDeltaS(s, trap.s));
      if (ds > trap.halfLength + radius) return false;
      return lateral + radius >= trap.dangerLateralMin && lateral - radius <= trap.dangerLateralMax;
    };
  }

  const traps = [
    {
      id: 'saw-crusher',
      s: 148,
      side: 'left',
      dangerLateralMin: -ROAD_HALF_WIDTH,
      dangerLateralMax: 1.0,
      halfLength: 5.5,
      label: 'CRUSHER',
      instruction: 'KEEP RIGHT',
    },
    {
      id: 'spike-drum',
      s: 815,
      side: 'right',
      dangerLateralMin: -0.8,
      dangerLateralMax: ROAD_HALF_WIDTH,
      halfLength: 5.8,
      label: 'CRUSHER',
      instruction: 'KEEP LEFT',
    },
    {
      id: 'rockfall-zone',
      s: 1365,
      side: 'left',
      dangerLateralMin: -ROAD_HALF_WIDTH,
      dangerLateralMax: 1.2,
      halfLength: 14.0,
      label: 'ROCKFALL',
      instruction: 'KEEP RIGHT',
    },
  ];
  for (const t of traps) {
    t.checkHit = makeTrapHitCheck(t);
  }

  function getUpcomingHazard(s) {
    const ws = wrapS(s);
    let closest = null;
    let bestDist = Infinity;
    for (let i = 0; i < traps.length; i += 1) {
      const tr = traps[i];
      let d = tr.s - ws;
      if (d < 0) d += TRACK_LENGTH;
      if (d >= 5 && d <= 95 && d < bestDist) {
        bestDist = d;
        closest = {
          id: tr.id,
          label: tr.label,
          instruction: tr.instruction,
          distanceM: Number(d.toFixed(1)),
          side: tr.side,
        };
      }
    }
    return closest;
  }

  // =========================================================================
  // MINIMAP OUTLINE (140 Normalized Points in [0.08..0.92])
  // =========================================================================
  const mapCx = (lut.bounds.minX + lut.bounds.maxX) * 0.5;
  const mapCz = (lut.bounds.minZ + lut.bounds.maxZ) * 0.5;
  const mapSpan = Math.max(lut.bounds.maxX - lut.bounds.minX, lut.bounds.maxZ - lut.bounds.minZ) || 1;
  const mapScale = 0.84 / mapSpan;

  function worldXZToMinimap(wx, wz) {
    return {
      x: 0.5 + (wx - mapCx) * mapScale,
      y: 0.5 + (wz - mapCz) * mapScale,
    };
  }

  const minimapSampleCount = 140;
  const minimapPoints = [];
  for (let i = 0; i < minimapSampleCount; i += 1) {
    const sp = sampleAtS((i / minimapSampleCount) * TRACK_LENGTH, wttScratch);
    minimapPoints.push(worldXZToMinimap(sp.pos.x, sp.pos.z));
  }

  function trackPosToMinimap(s, lateral = 0) {
    const sp = sampleAtS(s, wttScratch);
    const wx = sp.pos.x + sp.right.x * lateral;
    const wz = sp.pos.z + sp.right.z * lateral;
    return worldXZToMinimap(wx, wz);
  }

  // =========================================================================
  // FX TOGGLES & REAL-TIME ANIMATION LOOP (Zero Hot-Loop Allocations)
  // =========================================================================
  const activeFx = {
    skyFog: true,
    roadPbr: true,
    shadows: true,
    water: true,
    foundryFx: true,
  };

  let planarEnabled = true;
  let volumetricEnabled = true;
  let planarInitialized = false;
  let lastReflectS = 0;

  const planarSurfaceSpecs = [
    {
      id: 'rivet-bridge-river',
      kind: 'river',
      s: 385,
      planeY: RIVER_Y,
      size: 384,
      medSize: 256,
      mesh: waterMesh,
      mat: waterMat,
    },
    ...puddlePlanes.map((p) => ({
      id: p.spec.id,
      kind: 'puddle',
      s: p.spec.s,
      planeY: p.planeY,
      size: 256,
      medSize: 192,
      mesh: p.mesh,
      mat: p.mat,
    })),
  ];

  const planarHideList = planarSurfaceSpecs.map((entry) => entry.mesh);
  const planarEntries = [];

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
        if (gl && typeof gl.isContextLost === 'function' && gl.isContextLost()) {
          return false;
        }
      } catch {
        return false;
      }
    }
    return true;
  }

  function initPlanarReflections(targetRenderer = renderer) {
    if (planarInitialized) {
      return {
        active: planarEnabled && activeFx.water && planarEntries.length > 0,
        count: planarEntries.length,
      };
    }

    const r = targetRenderer || renderer;
    if (!isValidWebGLRenderer(r)) {
      return { active: false, count: 0 };
    }

    const prof = getQualityProfile();
    const tier = prof && prof.tier ? String(prof.tier).toLowerCase() : 'high';
    if (tier === 'eco') {
      return { active: false, count: 0 };
    }

    const isMed = tier === 'med' || tier === 'medium';
    const created = [];
    try {
      for (let i = 0; i < planarSurfaceSpecs.length; i += 1) {
        const spec = planarSurfaceSpecs[i];
        const rtSize = isMed ? spec.medSize : spec.size;
        const reflector = createPlanarReflector(r, {
          reflectY: spec.planeY,
          size: rtSize,
          resolutionScale: isMed ? 0.32 : 0.42,
          maxSize: rtSize,
          clipBias: 0.025,
          enabled: planarEnabled,
          forceEnable: true,
        });
        spec.mat.uniforms.uReflectTex.value = reflector.texture;
        spec.mat.uniforms.uReflectMatrix.value = reflector.matrix;
        spec.mat.uniforms.uRealPlanar.value = 0.0;
        created.push({
          ...spec,
          reflector,
        });
      }
    } catch {
      for (let i = 0; i < created.length; i += 1) {
        created[i].reflector.dispose();
        created[i].mat.uniforms.uRealPlanar.value = 0.0;
      }
      return { active: false, count: 0 };
    }

    for (let i = 0; i < created.length; i += 1) {
      planarEntries.push(created[i]);
    }
    planarInitialized = true;

    return {
      active: planarEnabled && activeFx.water,
      count: planarEntries.length,
    };
  }

  function updatePlanarReflections(targetRenderer, targetScene, targetCamera, playerS) {
    if (!planarEnabled || !activeFx.water) {
      for (let i = 0; i < planarSurfaceSpecs.length; i += 1) {
        planarSurfaceSpecs[i].mat.uniforms.uRealPlanar.value = 0.0;
      }
      return 0;
    }

    if (!planarInitialized && targetRenderer) {
      initPlanarReflections(targetRenderer);
    }

    const r = targetRenderer || renderer;
    const sc = targetScene || scene;
    if (!planarInitialized || !isValidWebGLRenderer(r) || !sc || !targetCamera) {
      return 0;
    }

    let ps = lastReflectS;
    if (Number.isFinite(playerS)) {
      ps = wrapS(playerS);
    } else if (targetCamera.position) {
      ps = worldToTrack(targetCamera.position.x, targetCamera.position.z, lastReflectS).s;
    }
    lastReflectS = ps;

    let renderedCount = 0;
    for (let i = 0; i < planarEntries.length; i += 1) {
      const entry = planarEntries[i];
      const ds = signedDeltaS(entry.s, ps);
      const inRange =
        entry.kind === 'river'
          ? ps >= 220 && ps <= 529.5
          : ds >= -35 && ds <= 125;
      if (
        entry.mesh.visible &&
        inRange &&
        targetCamera.position &&
        targetCamera.position.y > entry.planeY + 0.03
      ) {
        let ok = false;
        try {
          ok = entry.reflector.update(sc, targetCamera, planarHideList, entry.planeY);
        } catch {
          ok = false;
        }
        entry.mat.uniforms.uRealPlanar.value = ok ? 1.0 : 0.0;
        if (ok) renderedCount += 1;
      } else {
        entry.mat.uniforms.uRealPlanar.value = 0.0;
      }
    }

    return renderedCount;
  }

  function setPlanarReflectionsEnabled(enabled) {
    planarEnabled = Boolean(enabled);
    for (let i = 0; i < planarEntries.length; i += 1) {
      planarEntries[i].reflector.setEnabled(planarEnabled);
      if (!planarEnabled) {
        planarEntries[i].mat.uniforms.uRealPlanar.value = 0.0;
      }
    }
    if (!planarEnabled) {
      for (let i = 0; i < planarSurfaceSpecs.length; i += 1) {
        planarSurfaceSpecs[i].mat.uniforms.uRealPlanar.value = 0.0;
      }
    }
  }

  function setVolumetricEnabled(enabled) {
    volumetricEnabled = Boolean(enabled);
    for (let i = 0; i < volumetricBeams.length; i += 1) {
      volumetricBeams[i].visible = volumetricEnabled;
    }
    volumetricShafts.mesh.visible = volumetricEnabled;
    volumetricShafts.uniforms.uIntensity.value = volumetricEnabled ? 1.0 : 0.0;
  }

  function getRealismStats() {
    return {
      proceduralNoise: true,
      normalMaps: 6,
      roughnessMaps: 6,
      contactAoCount: staticContactAoTransforms.length + barrels.length,
      planarReflectors: planarSurfaceSpecs.length,
      volumetricShafts: volumetricBeams.length + trackShaftSpecs.length,
    };
  }

  function applyFxState(fxState) {
    if (!fxState || typeof fxState !== 'object') return;

    const pick = (keys, fallback) => {
      for (let i = 0; i < keys.length; i += 1) {
        if (fxState[keys[i]] !== undefined) return Boolean(fxState[keys[i]]);
      }
      return fallback;
    };

    activeFx.skyFog = pick(['skyFog', 'sky', 'fog', 'volumetricFog', 'atmosphere'], activeFx.skyFog);
    activeFx.roadPbr = pick(['roadPbr', 'pbr', 'road', 'splat', 'textures'], activeFx.roadPbr);
    activeFx.shadows = pick(['shadows', 'shadow', 'ao', 'contactAo'], activeFx.shadows);
    activeFx.water = pick(['waterWaterfall', 'water', 'reflections', 'planar', 'waterfall'], activeFx.water);
    activeFx.foundryFx = pick(['molten', 'beams', 'bloom', 'foundryFx', 'foundry', 'volumetric'], activeFx.foundryFx);

    skyDome.skyMesh.visible = activeFx.skyFog;

    dirtRoadMat.normalMap = activeFx.roadPbr ? textures.dirtNormal : null;
    dirtRoadMat.roughnessMap = activeFx.roadPbr ? textures.dirtRoughness : null;
    dirtRoadMat.roughness = activeFx.roadPbr ? 1.0 : 0.92;
    dirtRoadMat.needsUpdate = true;

    bridgeRoadMat.normalMap = activeFx.roadPbr ? textures.bridgeNormal : null;
    bridgeRoadMat.roughnessMap = activeFx.roadPbr ? textures.bridgeRoughness : null;
    bridgeRoadMat.roughness = activeFx.roadPbr ? 1.0 : 0.56;
    bridgeRoadMat.needsUpdate = true;

    foundryRoadMat.normalMap = activeFx.roadPbr ? textures.foundryNormal : null;
    foundryRoadMat.roughnessMap = activeFx.roadPbr ? textures.foundryRoughness : null;
    foundryRoadMat.roughness = activeFx.roadPbr ? 1.0 : 0.52;
    foundryRoadMat.needsUpdate = true;

    canyonMat.normalMap = activeFx.roadPbr ? textures.sandstoneNormal : null;
    canyonMat.roughnessMap = activeFx.roadPbr ? textures.sandstoneRoughness : null;
    canyonMat.roughness = activeFx.roadPbr ? 1.0 : 0.94;
    canyonMat.needsUpdate = true;

    desertFloorMat.normalMap = activeFx.roadPbr ? textures.sandstoneNormal : null;
    desertFloorMat.roughnessMap = activeFx.roadPbr ? textures.sandstoneRoughness : null;
    desertFloorMat.roughness = activeFx.roadPbr ? 1.0 : 0.96;
    desertFloorMat.needsUpdate = true;

    boulderMat.normalMap = activeFx.roadPbr ? textures.sandstoneNormal : null;
    boulderMat.roughnessMap = activeFx.roadPbr ? textures.sandstoneRoughness : null;
    boulderMat.roughness = activeFx.roadPbr ? 1.0 : 0.94;
    boulderMat.needsUpdate = true;

    canyonRocksMat.normalMap = activeFx.roadPbr ? textures.sandstoneNormal : null;
    canyonRocksMat.roughnessMap = activeFx.roadPbr ? textures.sandstoneRoughness : null;
    canyonRocksMat.roughness = activeFx.roadPbr ? 1.0 : 0.94;
    canyonRocksMat.needsUpdate = true;

    rustSteelMat.normalMap = activeFx.roadPbr ? textures.metalPBR.normalMap : null;
    rustSteelMat.roughnessMap = activeFx.roadPbr ? textures.metalPBR.roughnessMap : null;
    rustSteelMat.roughness = activeFx.roadPbr ? 0.92 : 0.64;
    rustSteelMat.needsUpdate = true;

    darkIronMat.normalMap = activeFx.roadPbr ? textures.metalPBR.normalMap : null;
    darkIronMat.roughnessMap = activeFx.roadPbr ? textures.metalPBR.roughnessMap : null;
    darkIronMat.roughness = activeFx.roadPbr ? 0.88 : 0.58;
    darkIronMat.needsUpdate = true;

    bridgeTrussMat.normalMap = activeFx.roadPbr ? textures.metalPBR.normalMap : null;
    bridgeTrussMat.roughnessMap = activeFx.roadPbr ? textures.metalPBR.roughnessMap : null;
    bridgeTrussMat.roughness = activeFx.roadPbr ? 0.84 : 0.54;
    bridgeTrussMat.needsUpdate = true;

    foundryTunnelMat.normalMap = activeFx.roadPbr ? textures.foundryWallNormal : null;
    foundryTunnelMat.roughnessMap = activeFx.roadPbr ? textures.foundryWallRoughness : null;
    foundryTunnelMat.roughness = activeFx.roadPbr ? 0.94 : 0.62;
    foundryTunnelMat.needsUpdate = true;

    foundryMetalMat.normalMap = activeFx.roadPbr ? textures.foundryWallNormal : null;
    foundryMetalMat.roughnessMap = activeFx.roadPbr ? textures.foundryWallRoughness : null;
    foundryMetalMat.roughness = activeFx.roadPbr ? 0.92 : 0.56;
    foundryMetalMat.needsUpdate = true;

    roadMesh.receiveShadow = activeFx.shadows;
    finishLineMesh.receiveShadow = activeFx.shadows;
    canyonLeftMesh.receiveShadow = activeFx.shadows;
    canyonRightMesh.receiveShadow = activeFx.shadows;
    foundryTunnelMesh.receiveShadow = activeFx.shadows;
    desertFloor.receiveShadow = activeFx.shadows;
    bridgeDeckUnder.receiveShadow = activeFx.shadows;
    piersInst.receiveShadow = activeFx.shadows;
    barriersBodyInst.receiveShadow = activeFx.shadows;
    blastWallsInst.receiveShadow = activeFx.shadows;
    staticContactAoInst.visible = activeFx.shadows;
    barrelContactAoInst.visible = activeFx.shadows;
    for (let i = 0; i < shadowCasters.length; i += 1) {
      shadowCasters[i].castShadow = activeFx.shadows;
    }

    waterMat.uniforms.uReflectOn.value = activeFx.water ? 1.0 : 0.0;
    waterfallGroup.visible = activeFx.water;
    waterfallMistMesh.visible = activeFx.water;
    for (let i = 0; i < puddlePlanes.length; i += 1) {
      puddlePlanes[i].mesh.visible = activeFx.water;
      puddlePlanes[i].mat.uniforms.uReflectOn.value = activeFx.water ? 1.0 : 0.0;
      if (!activeFx.water) {
        puddlePlanes[i].mat.uniforms.uRealPlanar.value = 0.0;
      }
    }
    if (!activeFx.water) {
      waterMat.uniforms.uRealPlanar.value = 0.0;
    }

    setVolumetricEnabled(activeFx.foundryFx);
    for (let i = 0; i < heroHalos.length; i += 1) {
      heroHalos[i].visible = activeFx.foundryFx;
    }
    haloCloud.points.visible = activeFx.foundryFx;
    steamPuffsMesh.visible = activeFx.foundryFx;
    furnaceGlowMat.emissiveIntensity = activeFx.foundryFx ? 2.8 : 0.9;
    moltenVatMat.emissiveIntensity = activeFx.foundryFx ? 3.4 : 1.0;
    foundryTunnelMat.emissiveIntensity = activeFx.foundryFx ? 0.58 : 0.2;
    foundryMetalMat.emissiveIntensity = activeFx.foundryFx ? 0.48 : 0.18;
    waterMat.uniforms.uBloomOn.value = activeFx.foundryFx ? 1.0 : 0.0;
    for (let i = 0; i < puddlePlanes.length; i += 1) {
      puddlePlanes[i].mat.uniforms.uBloomOn.value = activeFx.foundryFx ? 1.0 : 0.0;
    }
  }

  const animDummy = new THREE.Object3D();
  const dustDummy = new THREE.Object3D();

  function update(dt, time = 0, fxState = null) {
    if (fxState) applyFxState(fxState);
    const cdt = Math.min(0.1, Math.max(0, dt || 0));
    const t = Number.isFinite(time) ? time : 0;

    skyDome.uniforms.uTime.value = t;
    haloCloud.uniforms.uTime.value = t;
    volumetricShafts.uniforms.uTime.value = t;

    sawWheelGroup.rotation.z -= cdt * 5.8;
    sawWheelGroup.position.x = -4.6 + Math.sin(t * 2.4) * 0.45;
    rotorWheelGroup.rotation.z -= cdt * 0.32;
    spikeDrumRotor.rotation.y += cdt * 4.4;

    waterMat.uniforms.uTime.value = t;
    if (scene && scene.fog) {
      waterMat.syncFog(scene.fog);
    }
    for (let i = 0; i < puddlePlanes.length; i += 1) {
      puddlePlanes[i].mat.uniforms.uTime.value = t;
      if (scene && scene.fog) {
        puddlePlanes[i].mat.syncFog(scene.fog);
      }
    }
    if (activeFx.water) {
      textures.waterfallTex.offset.y = (t * 1.45) % 1;
      plungeFoam.scale.setScalar(1.0 + Math.sin(t * 3.8) * 0.08);

      for (let i = 0; i < mistSeeds.length; i += 1) {
        const ms = mistSeeds[i];
        const age = (t * ms.speed + ms.phase) % 1;
        const env = Math.sin(age * Math.PI);
        const sc = ms.scale * (0.65 + age * 1.15) * (0.25 + 0.75 * env);
        animDummy.position.set(
          mistBaseWorld.x + ms.ox + Math.sin(t * 0.7 + i) * 0.9,
          mistBaseWorld.y + age * 9.5,
          mistBaseWorld.z + ms.oz + Math.cos(t * 0.6 + i) * 0.9
        );
        animDummy.rotation.set(0, t * 0.28 + i * 1.3, 0);
        animDummy.scale.setScalar(Math.max(0.01, sc));
        animDummy.updateMatrix();
        waterfallMistMesh.setMatrixAt(i, animDummy.matrix);
      }
      waterfallMistMesh.instanceMatrix.needsUpdate = true;
    }

    textures.moltenTex.offset.y = (t * 1.95) % 1;
    const furnaceFlicker = 0.86 + 0.14 * Math.sin(t * 13.0) + 0.08 * Math.cos(t * 21.3);
    if (activeFx.foundryFx) {
      furnaceGlowMat.emissiveIntensity = 2.65 * furnaceFlicker;
      moltenVatMat.emissiveIntensity = 3.35 * furnaceFlicker;
      foundryTunnelMat.emissiveIntensity = 0.56 * furnaceFlicker;
      foundryMetalMat.emissiveIntensity = 0.48 * furnaceFlicker;
    }
    volumetricShafts.uniforms.uIntensity.value = volumetricEnabled
      ? 0.92 + 0.08 * Math.sin(t * 4.5)
      : 0.0;

    const lanternFlicker = 0.88 + 0.12 * Math.sin(t * 7.4);
    amberGlowMat.emissiveIntensity = 2.1 * lanternFlicker;

    const crimsonPulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 6.8));
    crimsonGlowMat.emissiveIntensity = 0.8 + crimsonPulse * 2.8;
    hazardChevMat.emissiveIntensity = 0.9 + crimsonPulse * 0.85;

    if (activeFx.foundryFx) {
      for (let i = 0; i < steamSeeds.length; i += 1) {
        const st = steamSeeds[i];
        const em = steamEmitters[st.emitterIdx];
        const age = (t * st.speed + st.phase) % 1;
        const env = Math.sin(age * Math.PI);
        const sc = st.baseScale * (0.55 + age * 1.45) * (0.2 + 0.8 * env);
        animDummy.position.set(
          em.x + st.driftX * age,
          em.y + age * 10.5,
          em.z + st.driftZ * age
        );
        animDummy.rotation.set(0, age * 1.8 + i * 1.1, 0);
        animDummy.scale.setScalar(Math.max(0.01, sc));
        animDummy.updateMatrix();
        steamPuffsMesh.setMatrixAt(i, animDummy.matrix);
      }
      steamPuffsMesh.instanceMatrix.needsUpdate = true;
    }

    for (let i = 0; i < rockfallBoulders.length; i += 1) {
      const rb = rockfallBoulders[i];
      const u = ((t / rb.cycleSec) + rb.phase) % 1;
      const sp = rb.sample;

      let lat;
      let yRel;
      let dustScale = 0.0001;
      let dustH = 0;
      if (u < 0.44) {
        const k = u / 0.44;
        lat = -17.5 + (rb.targetLat + 17.5) * k;
        yRel = 17.5 * (1 - k * k) + rb.radius * 0.72;
      } else if (u < 0.78) {
        const k = (u - 0.44) / 0.34;
        lat = rb.targetLat + k * 5.2;
        yRel = Math.sin(k * Math.PI) * 3.1 + rb.radius * 0.72;
        if (k < 0.65) {
          const dk = k / 0.65;
          dustScale = 0.75 + dk * 1.9;
          dustH = 1.0 + dk * 2.6;
        }
      } else {
        const k = (u - 0.78) / 0.22;
        lat = rb.targetLat + 5.2 + k * 2.2;
        yRel = rb.radius * 0.72 * (1 - k) - k * 2.4;
      }

      animDummy.position.copy(sp.pos).addScaledVector(sp.right, lat).addScaledVector(sp.up, yRel);
      animDummy.quaternion.setFromAxisAngle(rb.rotAxis, u * Math.PI * 5.5);
      animDummy.scale.set(rb.scaleX, rb.scaleY, rb.scaleZ);
      animDummy.updateMatrix();
      rockfallBouldersInst.setMatrixAt(i, animDummy.matrix);

      dustDummy.position.copy(sp.pos).addScaledVector(sp.right, rb.targetLat).addScaledVector(sp.up, dustH);
      dustDummy.rotation.set(0, u * 3.0, 0);
      dustDummy.scale.setScalar(dustScale);
      dustDummy.updateMatrix();
      rockfallDustInst.setMatrixAt(i, dustDummy.matrix);
    }
    rockfallBouldersInst.instanceMatrix.needsUpdate = true;
    rockfallDustInst.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < nitroPickups.length; i += 1) {
      nitroPickups[i].update(cdt);
    }
  }

  function dispose() {
    for (let i = 0; i < planarEntries.length; i += 1) {
      planarEntries[i].reflector.dispose();
    }
    planarEntries.length = 0;
    planarInitialized = false;

    if (scene) {
      scene.remove(group);
      scene.remove(skyDome.skyMesh);
    }
    skyDome.dispose();

    const geos = new Set();
    const mats = new Set();
    const texs = new Set();

    group.traverse((obj) => {
      if (obj.geometry) geos.add(obj.geometry);
      if (obj.material) {
        const list = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of list) {
          if (!m) continue;
          mats.add(m);
          for (const key of ['map', 'bumpMap', 'normalMap', 'roughnessMap', 'emissiveMap']) {
            if (m[key] && m[key].isTexture) texs.add(m[key]);
          }
        }
      }
    });

    Object.values(textures).forEach((val) => {
      if (val && val.isTexture) texs.add(val);
      else if (val && typeof val === 'object') {
        if (val.map) texs.add(val.map);
        if (val.normalMap) texs.add(val.normalMap);
        if (val.roughnessMap) texs.add(val.roughnessMap);
      }
    });

    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    for (const t of texs) t.dispose();
  }

  if (scene) {
    scene.add(group);
  }

  if (isValidWebGLRenderer(renderer)) {
    initPlanarReflections(renderer);
  }

  update(0.016, 0);

  return {
    group,
    skyDome,
    waterMesh,
    sunLightHint,
    sampleAtS,
    worldToTrack,
    getZoneAtS,
    getAtmosphereAtS,
    getUpcomingHazard,
    getSurfaceBump,
    getSurfaceType,
    initPlanarReflections,
    updatePlanarReflections,
    setPlanarReflectionsEnabled,
    setVolumetricEnabled,
    getRealismStats,
    traps,
    barrels,
    nitroPickups,
    minimapPoints,
    trackPosToMinimap,
    update,
    applyFxState,
    dispose,
  };
}
