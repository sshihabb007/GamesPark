import {
  THREE,
  createGaussianSobelPBR,
  createPhysicalAutoMaterial,
  createDetailedWheelAssembly,
  createPhotorealRiderRig,
  createVolumetricHeadlightRig,
  createGroundedContactAo,
  createEmissiveHalo,
  createLicensePlateTexture,
  createWindScarf,
} from '../../../js/three-realism-suite.js';

const HAS_DOM = typeof document !== 'undefined' && typeof document.createElement === 'function';
const TAU = Math.PI * 2;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function mergeStaticGeos(geos, disposeInputs = true) {
  let totalVerts = 0;
  let totalIdx = 0;
  const list = [];
  for (let i = 0; i < geos.length; i += 1) {
    const g = geos[i];
    if (!g || !g.attributes || !g.attributes.position) continue;
    if (!g.attributes.normal) g.computeVertexNormals();
    const vCount = g.attributes.position.count;
    if (vCount === 0) continue;
    const iCount = g.index ? g.index.count : vCount;
    list.push({ g, vCount, iCount });
    totalVerts += vCount;
    totalIdx += iCount;
  }
  const out = new THREE.BufferGeometry();
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new (totalVerts > 65535 ? Uint32Array : Uint16Array)(totalIdx);
  let vOff = 0;
  let iOff = 0;
  for (let k = 0; k < list.length; k += 1) {
    const { g, vCount, iCount } = list[k];
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    for (let v = 0; v < vCount; v += 1) {
      const p3 = (vOff + v) * 3;
      const u2 = (vOff + v) * 2;
      positions[p3] = pos.getX(v);
      positions[p3 + 1] = pos.getY(v);
      positions[p3 + 2] = pos.getZ(v);
      normals[p3] = norm ? norm.getX(v) : 0;
      normals[p3 + 1] = norm ? norm.getY(v) : 1;
      normals[p3 + 2] = norm ? norm.getZ(v) : 0;
      if (uv) {
        uvs[u2] = uv.getX(v);
        uvs[u2 + 1] = uv.getY(v);
      }
    }
    if (g.index) {
      const src = g.index.array;
      for (let j = 0; j < iCount; j += 1) indices[iOff + j] = src[j] + vOff;
    } else {
      for (let j = 0; j < iCount; j += 1) indices[iOff + j] = vOff + j;
    }
    vOff += vCount;
    iOff += iCount;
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

export const BIKES = Object.freeze([
  Object.freeze({
    id: 'himalayan-450',
    name: 'Himalayan 450',
    bikeClass: 'Sherpa ADV',
    tagline: '452cc Liquid-Cooled Sherpa Thumper · Hanle Black & Gold',
    plate: 'HP 58 MHS 07',
    plateShort: 'MHS 07',
    style: 'adv',
    tireStyle: 'knobby',
    hasPanniers: true,
    hasBeak: true,
    hasWindscreen: true,
    screenHeight: 0.34,
    exhaustSide: 1,
    twinExhaust: false,
    highExhaust: true,
    stats: Object.freeze({ power: 82, torque: 88, handling: 92 }),
    colors: Object.freeze({
      primary: 0x1a1e24,
      secondary: 0xb9c2cc,
      stripe: 0xd99b26,
      seat: 0x2a241f,
      frame: 0x1d2128,
      crashBar: 0x23272e,
      fork: 0xc9a14a,
      rim: 0xc89a3a,
      caliper: 0xc27b1a,
      pannier: 0xb4bcc6,
      riderJacket: 0x2e352b,
      riderAccent: 0xb98226,
      helmet: 0xe8ece8,
      visor: 0x101824,
      scarf: 0xd94826,
      accent: '#f59e0b',
    }),
    perf: Object.freeze({
      maxSpeedKmh: 162,
      maxRpm: 8500,
      redlineRpm: 7600,
      idleRpm: 1250,
      accelForce: 15.8,
      torqueLow: 1.24,
      brakeForce: 23.5,
      leanMaxDeg: 40,
      leanRate: 5.8,
      grip: 1.08,
      offRoadGrip: 0.94,
      waterStability: 0.92,
      highAltEfficiency: 0.92,
      fuelTankL: 17.0,
      fuelBurnPerKm: 0.88,
      massKg: 196,
      gearRatios: Object.freeze([0, 3.15, 2.26, 1.72, 1.38, 1.14, 0.96]),
      finalDrive: 3.12,
    }),
  }),
  Object.freeze({
    id: 'classic-350',
    name: 'Classic 350',
    bikeClass: 'Signals Thumper',
    tagline: '349cc Long-Stroke J-Series Thumper · Signals Marsh & Brass',
    plate: 'HP 58 MHS 07',
    plateShort: 'MHS 07',
    style: 'classic',
    tireStyle: 'street',
    hasPanniers: false,
    hasSaddlebags: true,
    hasBeak: false,
    hasWindscreen: true,
    screenHeight: 0.24,
    exhaustSide: 1,
    twinExhaust: false,
    highExhaust: false,
    stats: Object.freeze({ power: 66, torque: 84, handling: 86 }),
    colors: Object.freeze({
      primary: 0x625a48,
      secondary: 0xd2d8de,
      stripe: 0xc99c4e,
      seat: 0x52311a,
      frame: 0x16181c,
      crashBar: 0xc8d2dc,
      fork: 0xd0d8e0,
      rim: 0xcad4de,
      caliper: 0x8f6b2e,
      pannier: 0x4b3b28,
      riderJacket: 0x3b2c20,
      riderAccent: 0xa67432,
      helmet: 0xdfd8c8,
      visor: 0x121822,
      scarf: 0xc2410c,
      accent: '#d97706',
    }),
    perf: Object.freeze({
      maxSpeedKmh: 136,
      maxRpm: 6800,
      redlineRpm: 6000,
      idleRpm: 1050,
      accelForce: 13.4,
      torqueLow: 1.32,
      brakeForce: 21.0,
      leanMaxDeg: 35,
      leanRate: 5.1,
      grip: 1.02,
      offRoadGrip: 0.80,
      waterStability: 0.82,
      highAltEfficiency: 0.84,
      fuelTankL: 17.0,
      fuelBurnPerKm: 0.74,
      massKg: 195,
      gearRatios: Object.freeze([0, 3.22, 2.34, 1.78, 1.40, 1.12, 0.98]),
      finalDrive: 3.05,
    }),
  }),
  Object.freeze({
    id: 'interceptor-650',
    name: 'Interceptor 650',
    bikeClass: 'Parallel Twin',
    tagline: '648cc Air-Oil Cooled Parallel Twin · Canyon Red & Chrome',
    plate: 'HP 58 MHS 07',
    plateShort: 'MHS 07',
    style: 'twin',
    tireStyle: 'street',
    hasPanniers: false,
    hasSaddlebags: true,
    hasBeak: false,
    hasWindscreen: true,
    screenHeight: 0.22,
    exhaustSide: 0,
    twinExhaust: true,
    highExhaust: false,
    stats: Object.freeze({ power: 91, torque: 90, handling: 84 }),
    colors: Object.freeze({
      primary: 0x9b1c24,
      secondary: 0xdce2e8,
      stripe: 0xe6c87a,
      seat: 0x261d17,
      frame: 0x15181e,
      crashBar: 0xd2dae2,
      fork: 0xd2dae2,
      rim: 0xd0d8e0,
      caliper: 0x9e2a2b,
      pannier: 0x2c241f,
      riderJacket: 0x1c1d22,
      riderAccent: 0x9b242c,
      helmet: 0xebeff4,
      visor: 0x0b121c,
      scarf: 0xdc2626,
      accent: '#ef4444',
    }),
    perf: Object.freeze({
      maxSpeedKmh: 184,
      maxRpm: 8400,
      redlineRpm: 7500,
      idleRpm: 1180,
      accelForce: 18.6,
      torqueLow: 1.20,
      brakeForce: 25.0,
      leanMaxDeg: 41,
      leanRate: 5.5,
      grip: 1.07,
      offRoadGrip: 0.76,
      waterStability: 0.78,
      highAltEfficiency: 0.90,
      fuelTankL: 17.0,
      fuelBurnPerKm: 1.02,
      massKg: 213,
      gearRatios: Object.freeze([0, 2.98, 2.18, 1.66, 1.33, 1.11, 0.94]),
      finalDrive: 2.86,
    }),
  }),
  Object.freeze({
    id: 'adv-390',
    name: 'ADV 390',
    bikeClass: 'Rally Single',
    tagline: '373cc High-Rev Rally Single · Spiti Rally Orange',
    plate: 'HP 58 MHS 07',
    plateShort: 'MHS 07',
    style: 'rally',
    tireStyle: 'knobby',
    hasPanniers: true,
    hasBeak: true,
    hasWindscreen: true,
    screenHeight: 0.36,
    exhaustSide: 1,
    twinExhaust: false,
    highExhaust: true,
    stats: Object.freeze({ power: 86, torque: 80, handling: 95 }),
    colors: Object.freeze({
      primary: 0xd45614,
      secondary: 0x242a34,
      stripe: 0xf4f6f8,
      seat: 0x1d2026,
      frame: 0xc24810,
      crashBar: 0x1f242c,
      fork: 0x22262e,
      rim: 0x222730,
      caliper: 0xcf5414,
      pannier: 0x2a313a,
      riderJacket: 0x222831,
      riderAccent: 0xd45614,
      helmet: 0xf0f4f8,
      visor: 0x0e1726,
      scarf: 0xf59e0b,
      accent: '#f97316',
    }),
    perf: Object.freeze({
      maxSpeedKmh: 168,
      maxRpm: 9600,
      redlineRpm: 8700,
      idleRpm: 1450,
      accelForce: 17.2,
      torqueLow: 1.12,
      brakeForce: 25.5,
      leanMaxDeg: 43,
      leanRate: 6.4,
      grip: 1.12,
      offRoadGrip: 0.96,
      waterStability: 0.94,
      highAltEfficiency: 0.94,
      fuelTankL: 17.0,
      fuelBurnPerKm: 0.85,
      massKg: 177,
      gearRatios: Object.freeze([0, 3.08, 2.24, 1.70, 1.36, 1.12, 0.95]),
      finalDrive: 3.18,
    }),
  }),
  Object.freeze({
    id: 'scrambler-400x',
    name: 'Scrambler 400X',
    bikeClass: 'Pass Scrambler',
    tagline: '398cc Torque Scrambler · Deodar Emerald & Brushed Alloy',
    plate: 'HP 58 MHS 07',
    plateShort: 'MHS 07',
    style: 'scrambler',
    tireStyle: 'knobby',
    hasPanniers: false,
    hasSaddlebags: true,
    hasBeak: true,
    hasWindscreen: false,
    screenHeight: 0.16,
    exhaustSide: 1,
    twinExhaust: false,
    highExhaust: true,
    stats: Object.freeze({ power: 80, torque: 85, handling: 94 }),
    colors: Object.freeze({
      primary: 0x1c4a3a,
      secondary: 0xc2ccd6,
      stripe: 0xd9a84c,
      seat: 0x573720,
      frame: 0x1a1e24,
      crashBar: 0x2a2f36,
      fork: 0xc49c46,
      rim: 0x282d35,
      caliper: 0x9c762e,
      pannier: 0x4a4234,
      riderJacket: 0x2b2d26,
      riderAccent: 0x2c6e56,
      helmet: 0xe6e4da,
      visor: 0x0f1824,
      scarf: 0x10b981,
      accent: '#10b981',
    }),
    perf: Object.freeze({
      maxSpeedKmh: 160,
      maxRpm: 8800,
      redlineRpm: 7900,
      idleRpm: 1300,
      accelForce: 16.4,
      torqueLow: 1.26,
      brakeForce: 24.4,
      leanMaxDeg: 43,
      leanRate: 6.3,
      grip: 1.13,
      offRoadGrip: 0.95,
      waterStability: 0.90,
      highAltEfficiency: 0.91,
      fuelTankL: 17.0,
      fuelBurnPerKm: 0.84,
      massKg: 185,
      gearRatios: Object.freeze([0, 3.12, 2.28, 1.74, 1.39, 1.15, 0.97]),
      finalDrive: 3.10,
    }),
  }),
  Object.freeze({
    id: 'ladakh-800gt',
    name: 'Ladakh 800 GT',
    bikeClass: 'High-Pass Tourer',
    tagline: '799cc Expedition Twin · Pangong Sapphire & Titanium Panniers',
    plate: 'HP 58 MHS 07',
    plateShort: 'MHS 07',
    style: 'tourer',
    tireStyle: 'knobby',
    hasPanniers: true,
    hasTopCase: true,
    hasBeak: true,
    hasWindscreen: true,
    screenHeight: 0.42,
    exhaustSide: 1,
    twinExhaust: false,
    highExhaust: true,
    stats: Object.freeze({ power: 96, torque: 95, handling: 89 }),
    colors: Object.freeze({
      primary: 0x144e7a,
      secondary: 0xb6c4d2,
      stripe: 0x38bdf8,
      seat: 0x1c222a,
      frame: 0x1b232e,
      crashBar: 0xa6b4c2,
      fork: 0xc29e4c,
      rim: 0x2a313b,
      caliper: 0x1d6ea8,
      pannier: 0xbac4ce,
      riderJacket: 0x1c2633,
      riderAccent: 0x2b7cb3,
      helmet: 0xeaf1f8,
      visor: 0x0a1524,
      scarf: 0x0284c7,
      accent: '#38bdf8',
    }),
    perf: Object.freeze({
      maxSpeedKmh: 196,
      maxRpm: 9400,
      redlineRpm: 8500,
      idleRpm: 1200,
      accelForce: 19.8,
      torqueLow: 1.28,
      brakeForce: 26.8,
      leanMaxDeg: 41,
      leanRate: 5.7,
      grip: 1.11,
      offRoadGrip: 0.91,
      waterStability: 0.95,
      highAltEfficiency: 0.97,
      fuelTankL: 17.0,
      fuelBurnPerKm: 0.98,
      massKg: 218,
      gearRatios: Object.freeze([0, 2.94, 2.15, 1.65, 1.32, 1.10, 0.92]),
      finalDrive: 2.82,
    }),
  }),
]);

export const BIKE_BY_ID = Object.freeze(
  BIKES.reduce((acc, b) => {
    acc[b.id] = b;
    return acc;
  }, {})
);

let sharedPbrCache = null;
const trackedPbrMaterials = new Set();
let bikeNormalsEnabled = true;
let bikeRoughnessEnabled = true;

export function getSharedBikePbrSets() {
  if (sharedPbrCache) return sharedPbrCache;
  sharedPbrCache = {
    paint: createGaussianSobelPBR({
      preset: 'clearcoat-paint',
      size: 256,
      repeatX: 1,
      repeatY: 1,
      seed: 4001,
    }),
    chrome: createGaussianSobelPBR({
      preset: 'chrome-metal',
      size: 256,
      repeatX: 1,
      repeatY: 1,
      seed: 4002,
    }),
    tire: createGaussianSobelPBR({
      preset: 'rubber-tire',
      size: 256,
      repeatX: 2,
      repeatY: 6,
      seed: 4003,
    }),
    leather: createGaussianSobelPBR({
      preset: 'plush-fabric',
      size: 256,
      repeatX: 2,
      repeatY: 2,
      seed: 4004,
      color: 0xbcb0a4,
    }),
    carbon: createGaussianSobelPBR({
      preset: 'carbon-weave',
      size: 256,
      repeatX: 2,
      repeatY: 2,
      seed: 4005,
    }),
  };
  return sharedPbrCache;
}

function applyMatPbrState(mat) {
  const maps = mat.userData._pbrMaps;
  if (!maps) return;
  const origClearcoat = mat.userData._origClearcoat;
  mat.normalMap = bikeNormalsEnabled ? maps.normalMap || null : null;
  mat.roughnessMap = bikeRoughnessEnabled ? maps.roughnessMap || null : null;
  mat.metalnessMap = bikeRoughnessEnabled ? maps.metalnessMap || null : null;
  if (typeof origClearcoat === 'number' && mat.isMeshPhysicalMaterial) {
    mat.clearcoat = bikeRoughnessEnabled ? origClearcoat : 0;
  }
  mat.needsUpdate = true;
}

function trackPbrMaterial(mat, maps) {
  const savedMaps = maps || {
    normalMap: mat.normalMap || null,
    roughnessMap: mat.roughnessMap || null,
    metalnessMap: mat.metalnessMap || null,
  };
  mat.userData._pbrMaps = savedMaps;
  if (mat.isMeshPhysicalMaterial) {
    mat.userData._origClearcoat = Number(mat.clearcoat) || 0;
  }
  trackedPbrMaterials.add(mat);
  applyMatPbrState(mat);
  return mat;
}

export function setBikePbrOptions({ normals = true, roughness = true } = {}) {
  bikeNormalsEnabled = Boolean(normals);
  bikeRoughnessEnabled = Boolean(roughness);
  for (const mat of trackedPbrMaterials) {
    applyMatPbrState(mat);
  }
}

export function setBikePbrEnabled(on) {
  const v = Boolean(on);
  setBikePbrOptions({ normals: v, roughness: v });
}

function createSafePlateTexture(text) {
  if (HAS_DOM) {
    return createLicensePlateTexture(text, '#f4f6f8', '#0f172a', '#d97706');
  }
  const tex = new THREE.DataTexture(new Uint8Array([240, 244, 248, 255]), 1, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSafeEmissiveHalo(color, scale, opacity) {
  if (HAS_DOM) {
    return createEmissiveHalo(color, scale, opacity);
  }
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

function createTankEmblemTexture(primaryHex, stripeHex, label = 'MHS') {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([215, 185, 110, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);

  const primaryStr = `#${new THREE.Color(primaryHex).getHexString()}`;
  const stripeStr = `#${new THREE.Color(stripeHex).getHexString()}`;

  ctx.beginPath();
  ctx.roundRect(14, 18, 228, 92, 22);
  const bg = ctx.createLinearGradient(0, 18, 0, 110);
  bg.addColorStop(0, '#202630');
  bg.addColorStop(0.5, primaryStr);
  bg.addColorStop(1, '#10141a');
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = stripeStr;
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 42px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 56);

  ctx.fillStyle = stripeStr;
  ctx.font = '800 14px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('LADAKH · 5331M', 128, 86);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createTripperClusterTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([16, 26, 36, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const cx = 128;
  const cy = 128;
  const r = 114;

  const bg = ctx.createRadialGradient(cx, cy - 18, 12, cx, cy, r + 10);
  bg.addColorStop(0, '#132436');
  bg.addColorStop(0.7, '#09131e');
  bg.addColorStop(1, '#04080e');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 8, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 4, 0, TAU);
  ctx.stroke();

  const startAng = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;

  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 18, startAng + sweep * 0.82, startAng + sweep);
  ctx.stroke();

  for (let i = 0; i <= 20; i += 1) {
    const frac = i / 20;
    const ang = startAng + frac * sweep;
    const isMajor = i % 2 === 0;
    const rOut = r - 10;
    const rIn = isMajor ? r - 28 : r - 18;
    ctx.strokeStyle = frac >= 0.82 ? '#f87171' : isMajor ? '#e2f2ff' : 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = isMajor ? 3.5 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
    ctx.lineTo(cx + Math.cos(ang) * rOut, cy + Math.sin(ang) * rOut);
    ctx.stroke();
    if (isMajor && i % 4 === 0) {
      const val = Math.round(frac * 200);
      const rt = r - 46;
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '800 18px "Bahnschrift", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(val), cx + Math.cos(ang) * rt, cy + Math.sin(ang) * rt);
    }
  }

  ctx.fillStyle = '#fbbf24';
  ctx.font = '800 13px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TRIPPER · KM/H', cx, cy + 44);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '800 12px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('MANALI → LEH', cx, cy - 30);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createHimalayanMirrorTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([120, 175, 220, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0.0, '#0f3982');
  g.addColorStop(0.38, '#b8dbf2');
  g.addColorStop(0.50, '#d8e3ed');
  g.addColorStop(0.62, '#7d6e58');
  g.addColorStop(0.80, '#363b42');
  g.addColorStop(1.0, '#1c2026');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = '#eef4fa';
  ctx.beginPath();
  ctx.moveTo(0, 64);
  ctx.lineTo(32, 42);
  ctx.lineTo(58, 54);
  ctx.lineTo(90, 38);
  ctx.lineTo(128, 58);
  ctx.lineTo(128, 70);
  ctx.lineTo(0, 70);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createCrossbarPadTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([34, 38, 44, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#181c22';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 256, 6);
  ctx.fillRect(0, 58, 256, 6);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 26px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MHS · LADAKH 07', 128, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

let sharedCockpitTextures = null;
function getSharedCockpitTextures() {
  if (!sharedCockpitTextures) {
    sharedCockpitTextures = {
      tripperTex: createTripperClusterTexture(),
      mirrorTex: createHimalayanMirrorTexture(),
      padTex: createCrossbarPadTexture(),
    };
  }
  return sharedCockpitTextures;
}

function buildAdvTankGeometry(isClassic) {
  const pts = isClassic
    ? [
        new THREE.Vector2(0.001, -0.34),
        new THREE.Vector2(0.11, -0.31),
        new THREE.Vector2(0.19, -0.19),
        new THREE.Vector2(0.228, -0.02),
        new THREE.Vector2(0.205, 0.16),
        new THREE.Vector2(0.135, 0.29),
        new THREE.Vector2(0.001, 0.34),
      ]
    : [
        new THREE.Vector2(0.001, -0.36),
        new THREE.Vector2(0.125, -0.33),
        new THREE.Vector2(0.22, -0.20),
        new THREE.Vector2(0.242, -0.03),
        new THREE.Vector2(0.215, 0.14),
        new THREE.Vector2(0.155, 0.28),
        new THREE.Vector2(0.088, 0.34),
        new THREE.Vector2(0.001, 0.37),
      ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.rotateX(Math.PI * 0.5);
  geo.scale(1.04, isClassic ? 0.80 : 0.88, 1.0);
  geo.computeVertexNormals();
  return geo;
}

function buildTouringSeatGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.36, -0.035);
  shape.quadraticCurveTo(-0.20, 0.04, -0.02, 0.032);
  shape.quadraticCurveTo(0.14, 0.082, 0.34, 0.064);
  shape.lineTo(0.36, -0.048);
  shape.lineTo(-0.36, -0.048);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.25,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.022,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.translate(0, 0, -0.125);
  geo.rotateY(-Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function buildTubeFromPoints(points, radius = 0.016, tubularSegments = 16, radialSegments = 8) {
  const vecs = points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(vecs);
  return new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
}

function buildBeveledPannierGeometry(width = 0.20, height = 0.31, depth = 0.43) {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const c = 0.022;
  const s = new THREE.Shape();
  s.moveTo(-hw + c, -hh);
  s.lineTo(hw - c, -hh);
  s.lineTo(hw, -hh + c);
  s.lineTo(hw, hh - c);
  s.lineTo(hw - c, hh);
  s.lineTo(-hw + c, hh);
  s.lineTo(-hw, hh - c);
  s.lineTo(-hw, -hh + c);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: depth - 0.036,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.014,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -(depth - 0.036) * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function buildContouredHandguardGeometry(side) {
  const s = new THREE.Shape();
  s.moveTo(-0.088, -0.028);
  s.quadraticCurveTo(-0.045, 0.044, 0.048, 0.040);
  s.quadraticCurveTo(0.095, 0.034, 0.092, -0.008);
  s.quadraticCurveTo(0.068, -0.038, -0.025, -0.040);
  s.quadraticCurveTo(-0.078, -0.040, -0.088, -0.028);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.007,
    bevelSegments: 2,
    curveSegments: 12,
  });
  geo.translate(0, 0, -0.008);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const wrapZ = Math.pow(x / 0.095, 2) * 0.036;
    pos.setZ(i, z + wrapZ);
    if (side < 0) pos.setX(i, -x);
  }
  if (side < 0) {
    if (geo.index) {
      const arr = geo.index.array;
      for (let i = 0; i < arr.length; i += 3) {
        const tmp = arr[i + 1];
        arr[i + 1] = arr[i + 2];
        arr[i + 2] = tmp;
      }
    } else {
      const uv = geo.attributes.uv;
      for (let i = 0; i < pos.count; i += 3) {
        const x1 = pos.getX(i + 1);
        const y1 = pos.getY(i + 1);
        const z1 = pos.getZ(i + 1);
        pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
        pos.setXYZ(i + 2, x1, y1, z1);
        if (uv) {
          const u1 = uv.getX(i + 1);
          const v1 = uv.getY(i + 1);
          uv.setXY(i + 1, uv.getX(i + 2), uv.getY(i + 2));
          uv.setXY(i + 2, u1, v1);
        }
      }
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function buildAdvBeakGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.09, 0.0);
  s.quadraticCurveTo(-0.07, 0.14, -0.028, 0.29);
  s.quadraticCurveTo(0.0, 0.33, 0.028, 0.29);
  s.quadraticCurveTo(0.07, 0.14, 0.09, 0.0);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI * 0.5 + 0.16);
  geo.computeVertexNormals();
  return geo;
}

export function createMotorcycleRig(bikeIdOrSpec = 'himalayan-450', opts = {}) {
  const baseSpec =
    typeof bikeIdOrSpec === 'string'
      ? BIKE_BY_ID[bikeIdOrSpec] || BIKES[0]
      : bikeIdOrSpec || BIKES[0];

  const isPlayer = opts.isPlayer !== false;
  const includeCockpit = opts.includeCockpit !== undefined ? Boolean(opts.includeCockpit) : isPlayer;
  const includeHeadlightBeam = opts.includeHeadlightBeam !== false;
  const includeScarf = opts.includeScarf !== undefined ? Boolean(opts.includeScarf) : isPlayer;

  const colors = {
    ...baseSpec.colors,
    ...(opts.colorOverrides || {}),
  };
  const plateShort = opts.plateShort || baseSpec.plateShort || 'MHS 07';
  const style = baseSpec.style || 'adv';
  const isClassic = style === 'classic' || style === 'twin';

  const pbr = getSharedBikePbrSets();
  const ownedGeometries = [];
  const ownedMaterials = [];
  const ownedTextures = [];
  const shadowCasters = [];

  const regMat = (mat) => {
    ownedMaterials.push(mat);
    return mat;
  };
  const regGeo = (geo) => {
    ownedGeometries.push(geo);
    return geo;
  };
  const markShadow = (mesh) => {
    if (shadowCasters.length < 12) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      shadowCasters.push(mesh);
    } else {
      mesh.castShadow = false;
      mesh.receiveShadow = true;
    }
    return mesh;
  };

  const paintMat = regMat(
    trackPbrMaterial(
      createPhysicalAutoMaterial({
        kind: 'clearcoat',
        color: colors.primary,
        metalness: style === 'classic' ? 0.36 : 0.62,
        roughness: style === 'classic' ? 0.34 : 0.22,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.48,
      })
    )
  );

  const stripeMat = regMat(
    trackPbrMaterial(
      createPhysicalAutoMaterial({
        kind: 'clearcoat',
        color: colors.stripe,
        metalness: 0.56,
        roughness: 0.22,
        clearcoat: 0.96,
        clearcoatRoughness: 0.09,
      })
    )
  );

  const chromeMat = regMat(
    trackPbrMaterial(
      createPhysicalAutoMaterial({
        kind: 'chrome',
        color: colors.secondary,
        metalness: 0.92,
        roughness: 0.14,
        clearcoat: 0.4,
        envMapIntensity: 1.75,
      })
    )
  );

  const forkMat = regMat(
    trackPbrMaterial(
      createPhysicalAutoMaterial({
        kind: 'chrome',
        color: colors.fork,
        metalness: 0.88,
        roughness: 0.18,
        clearcoat: 0.36,
      })
    )
  );

  const frameMat = regMat(
    trackPbrMaterial(
      new THREE.MeshStandardMaterial({
        color: colors.frame,
        roughness: 0.48,
        metalness: 0.58,
        normalMap: pbr.chrome.normalMap,
        normalScale: new THREE.Vector2(0.25, 0.25),
        roughnessMap: pbr.chrome.roughnessMap,
      })
    )
  );

  const crashBarMat = regMat(
    trackPbrMaterial(
      new THREE.MeshStandardMaterial({
        color: colors.crashBar,
        roughness: 0.42,
        metalness: 0.68,
        normalMap: pbr.chrome.normalMap,
        normalScale: new THREE.Vector2(0.22, 0.22),
        roughnessMap: pbr.chrome.roughnessMap,
      })
    )
  );

  const pannierMat = regMat(
    trackPbrMaterial(
      new THREE.MeshStandardMaterial({
        color: colors.pannier,
        roughness: baseSpec.hasPanniers ? 0.38 : 0.86,
        metalness: baseSpec.hasPanniers ? 0.68 : 0.05,
        normalMap: baseSpec.hasPanniers ? pbr.chrome.normalMap : pbr.leather.normalMap,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughnessMap: baseSpec.hasPanniers ? pbr.chrome.roughnessMap : pbr.leather.roughnessMap,
      })
    )
  );

  const seatMat = regMat(
    trackPbrMaterial(
      createPhysicalAutoMaterial({
        kind: 'leather',
        color: colors.seat,
        roughness: 0.84,
        metalness: 0.02,
        clearcoat: 0.04,
      })
    )
  );

  const rubberMat = regMat(
    trackPbrMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x16191e,
        roughness: 0.93,
        metalness: 0.02,
        normalMap: pbr.tire.normalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughnessMap: pbr.tire.roughnessMap,
      })
    )
  );

  const carbonMat = regMat(
    trackPbrMaterial(
      createPhysicalAutoMaterial({
        kind: 'carbon',
        color: 0x22262d,
        roughness: 0.38,
        metalness: 0.25,
        clearcoat: 0.55,
      })
    )
  );

  const glassMat = regMat(
    createPhysicalAutoMaterial({
      kind: 'glass',
      color: 0x182b3f,
      opacity: 0.34,
      roughness: 0.04,
      ior: 1.52,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );

  const headlampGlassMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff8e2,
      emissive: 0xffe4a8,
      emissiveIntensity: 1.8,
      roughness: 0.10,
      metalness: 0.08,
    })
  );

  const auxFogMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.35,
      roughness: 0.14,
      metalness: 0.08,
    })
  );

  const tailLightMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 1.45,
      roughness: 0.18,
      metalness: 0.06,
    })
  );

  const root = new THREE.Group();
  root.name = `ladakh-bike-${baseSpec.id}`;

  const leanPivot = new THREE.Group();
  root.add(leanPivot);

  const chassisGroup = new THREE.Group();
  leanPivot.add(chassisGroup);

  const FRONT_Z = -0.76;
  const REAR_Z = 0.72;
  const FRONT_R = baseSpec.tireStyle === 'knobby' ? 0.355 : 0.335;
  const REAR_R = 0.335;

  const contactAo = createGroundedContactAo({
    motorcycle: true,
    width: 0.92,
    length: 2.24,
    wheelBase: Math.abs(FRONT_Z - REAR_Z),
    tireWidth: 0.24,
    tireLength: 0.52,
    opacity: 0.74,
    tireOpacity: 0.90,
  });
  root.add(contactAo.group);

  const paintParts = [];
  const stripeParts = [];
  const frameParts = [];
  const chromeParts = [];
  const crashParts = [];
  const pannierParts = [];

  const tankGeo = buildAdvTankGeometry(isClassic);
  tankGeo.translate(0, 0.91, -0.16);
  paintParts.push(tankGeo);

  const tankStripe = new THREE.BoxGeometry(0.11, 0.05, 0.58);
  tankStripe.translate(0, 1.075, -0.16);
  stripeParts.push(tankStripe);

  const tailCowl = new THREE.BoxGeometry(0.24, 0.11, 0.42);
  tailCowl.translate(0, 0.87, 0.62);
  paintParts.push(tailCowl);

  const rearFender = new THREE.CylinderGeometry(0.365, 0.365, 0.18, 16, 1, true, -0.4, 1.35);
  rearFender.rotateZ(Math.PI * 0.5);
  rearFender.translate(0, REAR_R + 0.04, REAR_Z);
  paintParts.push(rearFender);

  const engineBlock = new THREE.BoxGeometry(0.28, 0.34, 0.38);
  engineBlock.translate(0, 0.50, -0.02);
  frameParts.push(engineBlock);

  for (let f = 0; f < 5; f += 1) {
    const fin = new THREE.BoxGeometry(0.33, 0.018, 0.30);
    fin.translate(0, 0.44 + f * 0.05, -0.06);
    chromeParts.push(fin);
  }

  const downTubeL = buildTubeFromPoints(
    [
      [-0.06, 0.95, -0.48],
      [-0.10, 0.60, -0.35],
      [-0.11, 0.31, -0.12],
      [-0.11, 0.33, 0.25],
    ],
    0.018
  );
  const downTubeR = buildTubeFromPoints(
    [
      [0.06, 0.95, -0.48],
      [0.10, 0.60, -0.35],
      [0.11, 0.31, -0.12],
      [0.11, 0.33, 0.25],
    ],
    0.018
  );
  const subFrameL = buildTubeFromPoints(
    [
      [-0.11, 0.72, 0.14],
      [-0.12, 0.84, 0.68],
      [-0.09, 0.86, 0.92],
    ],
    0.015
  );
  const subFrameR = buildTubeFromPoints(
    [
      [0.11, 0.72, 0.14],
      [0.12, 0.84, 0.68],
      [0.09, 0.86, 0.92],
    ],
    0.015
  );
  frameParts.push(downTubeL, downTubeR, subFrameL, subFrameR);

  const skidPlate = new THREE.BoxGeometry(0.24, 0.03, 0.36);
  skidPlate.rotateX(0.38);
  skidPlate.translate(0, 0.29, -0.22);
  chromeParts.push(skidPlate);

  for (const s of [-1, 1]) {
    const crashLoop = buildTubeFromPoints(
      [
        [s * 0.10, 0.84, -0.42],
        [s * 0.29, 0.78, -0.32],
        [s * 0.31, 0.56, -0.24],
        [s * 0.26, 0.39, -0.12],
        [s * 0.11, 0.38, -0.06],
      ],
      0.015
    );
    crashParts.push(crashLoop);

    const tankRail = buildTubeFromPoints(
      [
        [s * 0.16, 0.98, -0.42],
        [s * 0.26, 0.95, -0.22],
        [s * 0.24, 0.86, 0.04],
      ],
      0.012
    );
    crashParts.push(tankRail);

    const footPeg = new THREE.CylinderGeometry(0.014, 0.014, 0.11, 8);
    footPeg.rotateZ(Math.PI * 0.5);
    footPeg.translate(s * 0.22, 0.34, 0.12);
    chromeParts.push(footPeg);
  }

  const exhaustSides = baseSpec.twinExhaust ? [-1, 1] : [baseSpec.exhaustSide || 1];
  const lowForPanniers = Boolean(baseSpec.hasPanniers || baseSpec.hasSaddlebags);
  const useHighExhaust = Boolean(baseSpec.highExhaust && !lowForPanniers);
  for (let i = 0; i < exhaustSides.length; i += 1) {
    const s = exhaustSides[i];
    const header = buildTubeFromPoints(
      useHighExhaust
        ? [
            [s * 0.09, 0.58, -0.18],
            [s * 0.20, 0.45, -0.30],
            [s * 0.22, 0.34, -0.05],
            [s * 0.23, 0.44, 0.24],
            [s * 0.22, 0.60, 0.50],
          ]
        : [
            [s * 0.09, 0.56, -0.18],
            [s * 0.19, 0.42, -0.31],
            [s * 0.21, 0.27, -0.10],
            [s * 0.215, 0.28, 0.24],
            [s * 0.215, 0.34, 0.48],
          ],
      0.021
    );
    chromeParts.push(header);

    const muffler = new THREE.CylinderGeometry(0.050, 0.041, 0.44, 12);
    muffler.rotateX(Math.PI * 0.5 - (useHighExhaust ? 0.32 : 0.10));
    muffler.translate(s * 0.22, useHighExhaust ? 0.65 : 0.38, 0.66);
    chromeParts.push(muffler);

    const heatShield = new THREE.BoxGeometry(0.016, 0.055, 0.30);
    heatShield.translate(s * 0.268, useHighExhaust ? 0.66 : 0.39, 0.64);
    crashParts.push(heatShield);
  }

  if (baseSpec.hasPanniers) {
    for (const s of [-1, 1]) {
      const px = s * 0.33;
      const py = 0.78;
      const pz = 0.58;
      const box = buildBeveledPannierGeometry(0.20, 0.32, 0.44);
      box.translate(px, py, pz);
      pannierParts.push(box);

      const lid = buildBeveledPannierGeometry(0.218, 0.062, 0.46);
      lid.translate(px, py + 0.175, pz);
      crashParts.push(lid);

      for (const cz of [-0.21, 0.21]) {
        for (const cy of [-0.145, 0.145]) {
          const bumper = new THREE.BoxGeometry(0.228, 0.042, 0.044);
          bumper.translate(px, py + cy, pz + cz);
          crashParts.push(bumper);
        }
      }
      const latch = new THREE.BoxGeometry(0.024, 0.072, 0.056);
      latch.translate(px + s * 0.108, py + 0.12, pz);
      chromeParts.push(latch);

      const reflStrip = new THREE.BoxGeometry(0.14, 0.036, 0.014);
      reflStrip.translate(px, py + 0.04, pz + 0.225);
      stripeParts.push(reflStrip);
    }
    if (baseSpec.hasTopCase) {
      const topBox = buildBeveledPannierGeometry(0.36, 0.26, 0.34);
      topBox.translate(0, 1.07, 0.85);
      pannierParts.push(topBox);
    }
  } else if (baseSpec.hasSaddlebags) {
    for (const s of [-1, 1]) {
      const bag = buildBeveledPannierGeometry(0.16, 0.26, 0.36);
      bag.translate(s * 0.29, 0.76, 0.56);
      pannierParts.push(bag);
    }
  }

  const luggageRack = new THREE.BoxGeometry(0.30, 0.024, 0.34);
  luggageRack.translate(0, 0.90, 0.86);
  crashParts.push(luggageRack);

  const sleepingRoll = new THREE.CylinderGeometry(0.085, 0.085, 0.42, 12);
  sleepingRoll.rotateZ(Math.PI * 0.5);
  sleepingRoll.translate(0, 0.97, 0.84);
  stripeParts.push(sleepingRoll);

  const chassisPaintMesh = markShadow(
    new THREE.Mesh(regGeo(mergeStaticGeos(paintParts, true)), paintMat)
  );
  const chassisStripeMesh = new THREE.Mesh(regGeo(mergeStaticGeos(stripeParts, true)), stripeMat);
  const chassisFrameMesh = markShadow(
    new THREE.Mesh(regGeo(mergeStaticGeos(frameParts, true)), frameMat)
  );
  const chassisChromeMesh = markShadow(
    new THREE.Mesh(regGeo(mergeStaticGeos(chromeParts, true)), chromeMat)
  );
  const chassisCrashMesh = markShadow(
    new THREE.Mesh(regGeo(mergeStaticGeos(crashParts, true)), crashBarMat)
  );
  chassisGroup.add(
    chassisPaintMesh,
    chassisStripeMesh,
    chassisFrameMesh,
    chassisChromeMesh,
    chassisCrashMesh
  );

  if (pannierParts.length > 0) {
    const pannierMesh = markShadow(
      new THREE.Mesh(regGeo(mergeStaticGeos(pannierParts, true)), pannierMat)
    );
    chassisGroup.add(pannierMesh);
  }

  const seatMesh = markShadow(new THREE.Mesh(regGeo(buildTouringSeatGeometry()), seatMat));
  seatMesh.position.set(0, 0.84, 0.28);
  chassisGroup.add(seatMesh);

  const emblemTex = createTankEmblemTexture(colors.primary, colors.stripe, 'MHS');
  ownedTextures.push(emblemTex);
  const emblemMat = regMat(
    new THREE.MeshStandardMaterial({
      map: emblemTex,
      roughness: 0.26,
      metalness: 0.42,
      transparent: true,
    })
  );
  const emblemGeo = regGeo(new THREE.PlaneGeometry(0.19, 0.095));
  for (const s of [-1, 1]) {
    const badge = new THREE.Mesh(emblemGeo, emblemMat);
    badge.position.set(s * 0.236, 0.92, -0.17);
    badge.rotation.y = s * Math.PI * 0.5;
    chassisGroup.add(badge);
  }

  const plateTex = createSafePlateTexture(plateShort);
  ownedTextures.push(plateTex);
  const plateMat = regMat(
    new THREE.MeshStandardMaterial({
      map: plateTex,
      roughness: 0.36,
      metalness: 0.14,
    })
  );
  const plateBacking = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.24, 0.11, 0.014)), frameMat);
  plateBacking.position.set(0, 0.62, 0.99);
  plateBacking.rotation.x = -0.28;
  const plateMesh = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(0.22, 0.095)), plateMat);
  plateMesh.position.set(0, 0, 0.0085);
  plateBacking.add(plateMesh);
  chassisGroup.add(plateBacking);

  const tailLamp = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.16, 0.06, 0.05)), tailLightMat);
  tailLamp.position.set(0, 0.84, 0.91);
  chassisGroup.add(tailLamp);

  const tailHalo = createSafeEmissiveHalo(0xff2e2e, 0.55, 0.52);
  tailHalo.position.set(0, 0.84, 0.96);
  chassisGroup.add(tailHalo);

  const auxPodGeo = regGeo(new THREE.CylinderGeometry(0.044, 0.036, 0.068, 12));
  auxPodGeo.rotateX(Math.PI * 0.5);
  const auxLensGeo = regGeo(new THREE.CircleGeometry(0.038, 12));
  for (const s of [-1, 1]) {
    const pod = new THREE.Mesh(auxPodGeo, frameMat);
    pod.position.set(s * 0.28, 0.78, -0.44);
    const lens = new THREE.Mesh(auxLensGeo, auxFogMat);
    lens.position.set(0, 0, -0.036);
    lens.rotation.y = Math.PI;
    pod.add(lens);
    const halo = createSafeEmissiveHalo(0xfbbf24, 0.44, 0.55);
    halo.position.set(0, 0, -0.05);
    pod.add(halo);
    chassisGroup.add(pod);
  }

  const swingarmGroup = new THREE.Group();
  swingarmGroup.position.set(0, 0.36, 0.14);
  chassisGroup.add(swingarmGroup);
  const swingGeoParts = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.BoxGeometry(0.045, 0.068, 0.58);
    arm.translate(s * 0.135, -0.01, 0.29);
    swingGeoParts.push(arm);
  }
  const swingMesh = new THREE.Mesh(regGeo(mergeStaticGeos(swingGeoParts, true)), frameMat);
  swingarmGroup.add(swingMesh);

  const rearWheel = createDetailedWheelAssembly({
    radius: REAR_R,
    width: 0.165,
    spokes: 18,
    tireStyle: baseSpec.tireStyle || 'knobby',
    rimColor: colors.rim,
    caliperColor: colors.caliper,
    hasRotor: true,
    side: 'right',
  });
  const rearWheelMount = new THREE.Group();
  rearWheelMount.position.set(0, REAR_R, REAR_Z);
  rearWheelMount.add(rearWheel.wheelGroup);
  if (rearWheel.tireMesh) markShadow(rearWheel.tireMesh);
  leanPivot.add(rearWheelMount);

  const steerGroup = new THREE.Group();
  steerGroup.position.set(0, 0.96, -0.48);
  chassisGroup.add(steerGroup);

  const forkParts = [];
  for (const s of [-1, 1]) {
    const upperLeg = new THREE.CylinderGeometry(0.026, 0.024, 0.46, 12);
    upperLeg.rotateX(0.36);
    upperLeg.translate(s * 0.105, -0.14, -0.075);
    forkParts.push(upperLeg);
  }
  const upperForkMesh = markShadow(new THREE.Mesh(regGeo(mergeStaticGeos(forkParts, true)), forkMat));
  steerGroup.add(upperForkMesh);

  const lowerForkGroup = new THREE.Group();
  lowerForkGroup.position.set(0, -0.46, -0.22);
  steerGroup.add(lowerForkGroup);

  const lowerLegs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.CylinderGeometry(0.021, 0.020, 0.42, 10);
    leg.rotateX(0.36);
    leg.translate(s * 0.105, 0.05, -0.02);
    lowerLegs.push(leg);
  }
  lowerForkGroup.add(new THREE.Mesh(regGeo(mergeStaticGeos(lowerLegs, true)), chromeMat));

  const frontWheel = createDetailedWheelAssembly({
    radius: FRONT_R,
    width: 0.125,
    spokes: 18,
    tireStyle: baseSpec.tireStyle || 'knobby',
    rimColor: colors.rim,
    caliperColor: colors.caliper,
    hasRotor: true,
    side: 'left',
  });
  frontWheel.wheelGroup.position.set(0, -0.15, -0.06);
  if (frontWheel.tireMesh) markShadow(frontWheel.tireMesh);
  lowerForkGroup.add(frontWheel.wheelGroup);

  const extUpperFrontGroup = new THREE.Group();
  steerGroup.add(extUpperFrontGroup);

  const extBarGeo = regGeo(
    buildTubeFromPoints(
      [
        [-0.41, 0.11, 0.05],
        [-0.22, 0.11, 0.01],
        [-0.08, 0.06, 0.0],
        [0.08, 0.06, 0.0],
        [0.22, 0.11, 0.01],
        [0.41, 0.11, 0.05],
      ],
      0.014
    )
  );
  extUpperFrontGroup.add(new THREE.Mesh(extBarGeo, chromeMat));

  const extLampBucket = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.105, 16, 12)), frameMat);
  extLampBucket.position.set(0, -0.03, -0.20);
  extUpperFrontGroup.add(extLampBucket);

  const extLampLens = new THREE.Mesh(regGeo(new THREE.CircleGeometry(0.092, 16)), headlampGlassMat);
  extLampLens.position.set(0, -0.03, -0.305);
  extLampLens.rotation.y = Math.PI;
  extUpperFrontGroup.add(extLampLens);

  const lampHalo = createSafeEmissiveHalo(0xfff1cc, 0.72, 0.56);
  lampHalo.position.set(0, -0.03, -0.32);
  extUpperFrontGroup.add(lampHalo);

  if (baseSpec.hasBeak) {
    const beakMesh = new THREE.Mesh(regGeo(buildAdvBeakGeometry()), paintMat);
    beakMesh.position.set(0, -0.17, -0.16);
    extUpperFrontGroup.add(beakMesh);
  }

  if (baseSpec.hasWindscreen) {
    const screenGeo = regGeo(
      new THREE.CylinderGeometry(0.19, 0.22, baseSpec.screenHeight || 0.32, 16, 1, true, -0.78, 1.56)
    );
    const screenMesh = new THREE.Mesh(screenGeo, glassMat);
    screenMesh.position.set(0, 0.18, -0.19);
    screenMesh.rotation.set(-0.28, Math.PI, 0);
    extUpperFrontGroup.add(screenMesh);
  }

  let headlightRig = null;
  if (includeHeadlightBeam) {
    headlightRig = createVolumetricHeadlightRig({
      single: true,
      height: 0.94,
      z: -0.78,
      pitch: -0.08,
      length: 22.0,
      coreLength: 14.0,
      spillLength: 18.0,
      nearRadius: 0.16,
      farRadius: 2.35,
      color: 0xfff0c8,
      coreColor: 0xffffff,
      spillColor: 0xffdf9a,
      intensity: isPlayer ? 0.52 : 0.28,
    });
    chassisGroup.add(headlightRig.group);
  }

  const riderRig = createPhotorealRiderRig({
    style: 'classic',
    suitColor: colors.riderJacket,
    accentColor: colors.riderAccent,
    helmetColor: colors.helmet,
    visorColor: colors.visor,
    bootColor: 0x1e1814,
    gloveColor: 0x1c1c20,
    number: '07',
  });
  riderRig.group.position.set(0, 0.89, 0.18);
  const jacketYokeMat = regMat(
    createPhysicalAutoMaterial({
      kind: 'leather',
      color: colors.riderJacket,
      roughness: 0.76,
    })
  );
  const shoulderCapGeo = regGeo(new THREE.SphereGeometry(0.088, 12, 10));
  shoulderCapGeo.scale(1.06, 0.94, 1.06);
  for (const s of [-1, 1]) {
    const cap = new THREE.Mesh(shoulderCapGeo, jacketYokeMat);
    cap.position.set(s * 0.182, 0.422, -0.010);
    riderRig.torsoGroup.add(cap);
  }
  const advPeakGeo = regGeo(new THREE.BoxGeometry(0.17, 0.018, 0.14));
  advPeakGeo.rotateX(0.20);
  const advPeak = new THREE.Mesh(advPeakGeo, stripeMat);
  advPeak.position.set(0, 0.185, -0.115);
  riderRig.headGroup.add(advPeak);
  if (riderRig.helmetMesh) markShadow(riderRig.helmetMesh);
  chassisGroup.add(riderRig.group);

  let windScarf = null;
  if (includeScarf) {
    windScarf = createWindScarf({
      segments: 12,
      length: 0.52,
      width: 0.092,
      color: colors.scarf || 0xd94826,
      windGain: 1.9,
      gravity: 11.8,
      damping: 0.955,
    });
    windScarf.mesh.name = `ladakh-rider-scarf-${baseSpec.id}`;
  }

  let cockpitGroup = null;
  let cockpitSteerAssembly = null;
  let cockpitBrakeLever = null;
  let cockpitClutchLever = null;
  let cockpitRightHand = null;
  let speedoNeedlePivot = null;
  let ignitionKeyPivot = null;
  let cockpitNeutralLed = null;
  let cockpitCruiseLed = null;
  let cockpitFuelLed = null;
  let cockpitMirrorLeft = null;
  let cockpitMirrorRight = null;

  if (includeCockpit) {
    const { tripperTex, mirrorTex, padTex } = getSharedCockpitTextures();
    cockpitGroup = new THREE.Group();
    cockpitGroup.name = 'ladakh-cockpit-rig';
    cockpitGroup.visible = false;
    chassisGroup.add(cockpitGroup);

    const tankTop = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.24, 18, 12, 0, TAU, 0, Math.PI * 0.52)),
      paintMat
    );
    tankTop.scale.set(1.06, 0.52, 1.38);
    tankTop.position.set(0, 0.96, -0.16);
    cockpitGroup.add(tankTop);

    const fuelCap = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.044, 0.048, 0.022, 16)), chromeMat);
    fuelCap.position.set(0, 1.09, -0.22);
    cockpitGroup.add(fuelCap);

    cockpitSteerAssembly = new THREE.Group();
    cockpitSteerAssembly.position.set(0, 1.08, -0.44);
    cockpitGroup.add(cockpitSteerAssembly);

    const tripleClamp = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.26, 0.024, 0.075)), frameMat);
    tripleClamp.position.set(0, -0.02, -0.02);
    cockpitSteerAssembly.add(tripleClamp);

    const barGeo = regGeo(
      buildTubeFromPoints(
        [
          [-0.43, 0.02, 0.04],
          [-0.26, 0.025, 0.01],
          [-0.09, 0.0, -0.01],
          [0.09, 0.0, -0.01],
          [0.26, 0.025, 0.01],
          [0.43, 0.02, 0.04],
        ],
        0.0145,
        20,
        10
      )
    );
    cockpitSteerAssembly.add(new THREE.Mesh(barGeo, chromeMat));

    const crossBar = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.34, 8)), chromeMat);
    crossBar.rotation.z = Math.PI * 0.5;
    crossBar.position.set(0, 0.025, 0.002);
    cockpitSteerAssembly.add(crossBar);

    const padCoreMat = regMat(new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.88, metalness: 0.04 }));
    const padFaceMat = regMat(new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.72, metalness: 0.04 }));
    const crossPad = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.21, 0.044, 0.044)), [
      padCoreMat,
      padCoreMat,
      padCoreMat,
      padCoreMat,
      padFaceMat,
      padCoreMat,
    ]);
    crossPad.position.set(0, 0.026, 0.004);
    cockpitSteerAssembly.add(crossPad);

    const ignBarrelGroup = new THREE.Group();
    ignBarrelGroup.position.set(0.048, -0.006, -0.042);
    ignBarrelGroup.rotation.x = 0.24;
    const ignHousing = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.024, 0.027, 0.042, 18)), chromeMat);
    ignBarrelGroup.add(ignHousing);
    const ignCollar = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.021, 0.023, 0.008, 18)), frameMat);
    ignCollar.position.y = 0.022;
    ignBarrelGroup.add(ignCollar);
    const ignBezel = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.022, 0.0032, 8, 18)), chromeMat);
    ignBezel.position.y = 0.024;
    ignBezel.rotation.x = Math.PI * 0.5;
    ignBarrelGroup.add(ignBezel);

    ignitionKeyPivot = new THREE.Group();
    ignitionKeyPivot.position.set(0, 0.026, 0);
    const keyBlade = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.009, 0.014, 0.003)), chromeMat);
    keyBlade.position.y = 0.004;
    ignitionKeyPivot.add(keyBlade);
    const keyHead = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.032, 0.022, 0.009)), frameMat);
    keyHead.position.y = 0.018;
    ignitionKeyPivot.add(keyHead);
    const keyRing = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.009, 0.0018, 6, 12)), chromeMat);
    keyRing.position.set(0.014, 0.026, 0.008);
    keyRing.rotation.x = 0.85;
    ignitionKeyPivot.add(keyRing);
    const keyFob = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.020, 0.034, 0.005)), stripeMat);
    keyFob.position.set(0.022, 0.014, 0.024);
    keyFob.rotation.set(1.15, 0.15, -0.35);
    ignitionKeyPivot.add(keyFob);
    ignBarrelGroup.add(ignitionKeyPivot);
    cockpitSteerAssembly.add(ignBarrelGroup);

    const towerStalk = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.056, 0.11, 0.026)), frameMat);
    towerStalk.position.set(0, 0.072, -0.115);
    towerStalk.rotation.x = -0.35;
    cockpitSteerAssembly.add(towerStalk);

    const tripperPod = new THREE.Group();
    tripperPod.position.set(0, 0.146, -0.142);
    tripperPod.rotation.x = -0.36;
    const podBody = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.074, 0.068, 0.044, 24)), frameMat);
    podBody.rotation.x = Math.PI * 0.5;
    tripperPod.add(podBody);
    const podBezel = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.072, 0.006, 8, 24)), chromeMat);
    podBezel.position.z = 0.023;
    tripperPod.add(podBezel);
    const faceMat = regMat(
      new THREE.MeshStandardMaterial({
        map: tripperTex,
        emissiveMap: tripperTex,
        emissive: 0x7dd3fc,
        emissiveIntensity: 0.45,
        roughness: 0.24,
      })
    );
    const podFace = new THREE.Mesh(regGeo(new THREE.CircleGeometry(0.067, 24)), faceMat);
    podFace.position.z = 0.024;
    tripperPod.add(podFace);

    speedoNeedlePivot = new THREE.Group();
    speedoNeedlePivot.position.set(0, 0, 0.028);
    const needleMat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xff3b30,
        emissive: 0xef4444,
        emissiveIntensity: 1.4,
        roughness: 0.22,
      })
    );
    const needle = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.0055, 0.048, 0.003)), needleMat);
    needle.position.y = 0.018;
    speedoNeedlePivot.add(needle);
    tripperPod.add(speedoNeedlePivot);

    const ledGeo = regGeo(new THREE.CircleGeometry(0.0065, 10));
    cockpitNeutralLed = new THREE.Mesh(ledGeo, regMat(new THREE.MeshBasicMaterial({ color: 0x10b981 })));
    cockpitNeutralLed.position.set(-0.022, -0.026, 0.026);
    cockpitCruiseLed = new THREE.Mesh(ledGeo, regMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 })));
    cockpitCruiseLed.position.set(0, -0.026, 0.026);
    cockpitFuelLed = new THREE.Mesh(ledGeo, regMat(new THREE.MeshBasicMaterial({ color: 0xf59e0b })));
    cockpitFuelLed.position.set(0.022, -0.026, 0.026);
    tripperPod.add(cockpitNeutralLed, cockpitCruiseLed, cockpitFuelLed);
    cockpitSteerAssembly.add(tripperPod);

    const gloveMat = regMat(
      createPhysicalAutoMaterial({
        kind: 'leather',
        color: 0x1a1e24,
        roughness: 0.78,
      })
    );
    const leverGeo = regGeo(new THREE.BoxGeometry(0.125, 0.011, 0.016));
    const palmGeo = regGeo(new THREE.SphereGeometry(0.044, 12, 10));
    palmGeo.scale(1.16, 0.82, 1.06);
    const cuffGeo = regGeo(new THREE.CylinderGeometry(0.040, 0.046, 0.17, 10));
    cuffGeo.rotateX(Math.PI * 0.5);

    const gripParts = [];
    for (const s of [-1, 1]) {
      const grip = new THREE.CylinderGeometry(0.021, 0.021, 0.14, 14);
      grip.rotateZ(Math.PI * 0.5);
      grip.translate(s * 0.35, 0.022, 0.032);
      gripParts.push(grip);

      const guardSpine = new THREE.Mesh(
        regGeo(
          buildTubeFromPoints(
            [
              [s * 0.22, 0.024, 0.005],
              [s * 0.28, 0.030, -0.058],
              [s * 0.39, 0.028, -0.048],
              [s * 0.435, 0.022, 0.034],
            ],
            0.0085,
            14,
            8
          )
        ),
        chromeMat
      );
      cockpitSteerAssembly.add(guardSpine);

      const hGuardShell = new THREE.Mesh(regGeo(buildContouredHandguardGeometry(s)), paintMat);
      hGuardShell.position.set(s * 0.345, 0.034, -0.068);
      hGuardShell.rotation.y = s * -0.24;
      cockpitSteerAssembly.add(hGuardShell);

      const hGuardAccent = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.11, 0.014, 0.012)), carbonMat);
      hGuardAccent.position.set(s * 0.345, 0.052, -0.060);
      hGuardAccent.rotation.y = s * -0.24;
      cockpitSteerAssembly.add(hGuardAccent);

      const leverPivot = new THREE.Group();
      leverPivot.position.set(s * 0.255, 0.016, -0.008);
      const lever = new THREE.Mesh(leverGeo, chromeMat);
      lever.position.set(s * 0.068, 0, -0.022);
      lever.rotation.y = s * -0.18;
      leverPivot.add(lever);
      cockpitSteerAssembly.add(leverPivot);
      if (s < 0) cockpitClutchLever = leverPivot;
      else cockpitBrakeLever = leverPivot;

      const handGroup = new THREE.Group();
      handGroup.position.set(s * 0.352, 0.028, 0.044);
      handGroup.add(new THREE.Mesh(palmGeo, gloveMat));
      const cuff = new THREE.Mesh(cuffGeo, gloveMat);
      cuff.position.set(s * 0.012, -0.014, 0.12);
      handGroup.add(cuff);
      cockpitSteerAssembly.add(handGroup);
      if (s > 0) cockpitRightHand = handGroup;

      const mirrorWrap = new THREE.Group();
      mirrorWrap.position.set(s * 0.26, 0.042, 0.0);
      const mStem = new THREE.Mesh(
        regGeo(
          buildTubeFromPoints(
            [
              [0, 0, 0],
              [s * 0.045, 0.068, -0.012],
              [s * 0.105, 0.115, -0.024],
            ],
            0.0052
          )
        ),
        frameMat
      );
      mirrorWrap.add(mStem);

      const mBackGeo = regGeo(new THREE.CylinderGeometry(0.060, 0.052, 0.018, 20));
      mBackGeo.rotateX(Math.PI * 0.5);
      const mBack = new THREE.Mesh(mBackGeo, frameMat);
      mBack.position.set(s * 0.112, 0.118, -0.026);
      mBack.rotation.y = s * -0.22;
      mirrorWrap.add(mBack);

      const mGlassMat = regMat(
        new THREE.MeshStandardMaterial({
          map: mirrorTex,
          metalness: 0.78,
          roughness: 0.08,
        })
      );
      const mGlass = new THREE.Mesh(regGeo(new THREE.CircleGeometry(0.054, 20)), mGlassMat);
      mGlass.position.set(0, 0, 0.0102);
      mBack.add(mGlass);

      cockpitSteerAssembly.add(mirrorWrap);
      if (s < 0) cockpitMirrorLeft = mirrorWrap;
      else cockpitMirrorRight = mirrorWrap;
    }
    cockpitSteerAssembly.add(new THREE.Mesh(regGeo(mergeStaticGeos(gripParts, true)), rubberMat));

    const fpScreen = new THREE.Mesh(
      regGeo(
        new THREE.CylinderGeometry(0.21, 0.25, Math.max(0.24, baseSpec.screenHeight || 0.32), 18, 1, true, -0.82, 1.64)
      ),
      glassMat
    );
    fpScreen.position.set(0, 0.23, -0.22);
    fpScreen.rotation.set(-0.26, Math.PI, 0);
    cockpitSteerAssembly.add(fpScreen);
  }

  let currentBeamIntensity = headlightRig ? headlightRig.getIntensity() : 0;
  let cockpitModeActive = false;

  const _vFront = new THREE.Vector3();
  const _vRear = new THREE.Vector3();
  const _vCollar = new THREE.Vector3();
  const _vWind = new THREE.Vector3();
  const _camPosLocal = new THREE.Vector3();
  const _camLookLocal = new THREE.Vector3();
  const _camUpLocal = new THREE.Vector3();
  const _rotQuat = new THREE.Quaternion();

  function syncHeadlightCockpitGlare() {
    if (!headlightRig || !headlightRig.beams) return;
    const active = currentBeamIntensity > 0.002;
    if (!cockpitModeActive) {
      headlightRig.setIntensity(currentBeamIntensity);
      return;
    }
    for (let i = 0; i < headlightRig.beams.length; i += 1) {
      const b = headlightRig.beams[i];
      b.outerCone.visible = false;
      b.coreCone.visible = false;
      b.floorSpill.visible = active;
      if (b.floorSpill.material && b.floorSpill.material.uniforms && b.floorSpill.material.uniforms.uOpacity) {
        b.floorSpill.material.uniforms.uOpacity.value = active
          ? clamp(0.08 * currentBeamIntensity, 0, 0.16)
          : 0;
      }
    }
  }

  function setCockpitVisible(on) {
    cockpitModeActive = Boolean(on && cockpitGroup);
    if (cockpitGroup) cockpitGroup.visible = cockpitModeActive;
    riderRig.group.visible = !cockpitModeActive;
    extUpperFrontGroup.visible = !cockpitModeActive;
    if (windScarf) windScarf.mesh.visible = !cockpitModeActive;
    syncHeadlightCockpitGlare();
  }

  function setShadowsEnabled(on) {
    const en = Boolean(on);
    for (let i = 0; i < shadowCasters.length; i += 1) {
      shadowCasters[i].castShadow = en;
    }
  }

  function setContactAoVisible(on) {
    contactAo.setVisible(on);
  }

  function setHeadlightIntensity(val) {
    const eff = clamp(Number(val) || 0, 0, 2.0);
    currentBeamIntensity = eff;
    if (headlightRig) {
      headlightRig.setIntensity(eff);
      syncHeadlightCockpitGlare();
    }
    headlampGlassMat.emissiveIntensity = 1.2 + eff * 2.0;
    lampHalo.visible = eff > 0.04;
  }

  function resetScarf() {
    if (!windScarf) return;
    chassisGroup.updateMatrixWorld(true);
    _vCollar.set(0.04, 1.34, 0.16);
    chassisGroup.localToWorld(_vCollar);
    const yaw = root.rotation.y || 0;
    const backX = Math.sin(yaw);
    const backZ = Math.cos(yaw);
    const nodes = windScarf.nodes;
    const nCount = nodes.length;
    for (let i = 0; i < nCount; i += 1) {
      const t = i / Math.max(1, nCount - 1);
      const nx = _vCollar.x + backX * (t * 0.34);
      const ny = _vCollar.y - Math.pow(t, 1.25) * 0.32;
      const nz = _vCollar.z + backZ * (t * 0.34);
      nodes[i].x = nodes[i].px = nx;
      nodes[i].y = nodes[i].py = ny;
      nodes[i].z = nodes[i].pz = nz;
    }
    _vWind.set(backX * 2.2, -0.45, backZ * 2.2);
    for (let s = 0; s < 16; s += 1) {
      windScarf.update(0.016, _vCollar, _vWind);
    }
  }

  function updatePose({
    x = 0,
    y = 0,
    z = 0,
    yaw = 0,
    slopePitch = 0,
    leanAngle = 0,
    steerAngle = 0,
    frontComp = 0,
    rearComp = 0,
    chassisHeave = 0,
    chassisPitch = 0,
    wheelSpin = 0,
    speedKmh = 0,
    rpm = 1200,
    maxRpm = baseSpec.perf.maxRpm,
    throttle = 0,
    brake = 0,
    gear = 0,
    engineRunning = false,
    ignitionKeyAngle = 0,
    cruiseOn = false,
    lowFuel = false,
    beamIntensity = null,
    cockpitMode = false,
    timeSec = 0,
    dt = 0.016,
  } = {}) {
    root.position.set(x, y, z);
    root.rotation.order = 'YXZ';
    root.rotation.set(slopePitch, yaw, 0);

    leanPivot.rotation.z = -leanAngle;
    chassisGroup.position.set(0, clamp(chassisHeave, -0.14, 0.14), 0);
    chassisGroup.rotation.x = clamp(chassisPitch, -0.18, 0.18);

    const safeFrontComp = clamp(frontComp, -0.11, 0.14);
    const safeRearComp = clamp(rearComp, -0.10, 0.12);
    lowerForkGroup.position.y = -0.46 + safeFrontComp;
    rearWheelMount.position.y = REAR_R + safeRearComp * 0.48;
    swingarmGroup.rotation.x = -safeRearComp * 1.45;

    steerGroup.rotation.y = clamp(steerAngle, -0.55, 0.55);
    frontWheel.setSpin(-wheelSpin);
    rearWheel.setSpin(-wheelSpin);

    const speedTuck = clamp((speedKmh - 50) / 130, 0, 1);
    riderRig.setPose({
      lean: clamp(leanAngle, -1.0, 1.0),
      tuck: clamp(0.16 + speedTuck * 0.30, 0.08, 0.68),
      steer: clamp(steerAngle * 1.8, -1, 1),
      kneeOut: Math.abs(leanAngle) > 0.38 ? Math.sign(leanAngle) * 0.25 : 0,
    });

    tailLightMat.emissiveIntensity = 1.35 + clamp(brake, 0, 1) * 2.5;
    if (tailHalo.material) {
      tailHalo.material.opacity = 0.40 + clamp(brake, 0, 1) * 0.45;
    }

    if (beamIntensity !== null && beamIntensity !== undefined) {
      setHeadlightIntensity(beamIntensity);
    }

    if (Boolean(cockpitMode) !== cockpitModeActive && cockpitGroup) {
      setCockpitVisible(cockpitMode);
    }

    if (cockpitGroup && cockpitModeActive) {
      const vibAmp = engineRunning ? (0.0014 + (rpm / Math.max(4000, maxRpm)) * 0.0028) : 0;
      const vibY = Math.sin(timeSec * (engineRunning ? 48 + rpm * 0.012 : 0)) * vibAmp;
      cockpitSteerAssembly.position.y = 1.08 + vibY;
      cockpitSteerAssembly.rotation.y = clamp(steerAngle * 0.85, -0.46, 0.46);
      if (cockpitBrakeLever) cockpitBrakeLever.rotation.y = -clamp(brake, 0, 1) * 0.30;
      if (cockpitClutchLever) cockpitClutchLever.rotation.y = gear === 0 ? 0.14 : 0;
      if (cockpitRightHand) cockpitRightHand.rotation.x = -clamp(throttle, 0, 1) * 0.30;
      if (ignitionKeyPivot) {
        ignitionKeyPivot.rotation.y = clamp(ignitionKeyAngle, 0, 1.15);
      }
      if (speedoNeedlePivot) {
        const speedFrac = clamp(Math.abs(speedKmh) / 200, 0, 1);
        speedoNeedlePivot.rotation.z = Math.PI * 0.75 - speedFrac * Math.PI * 1.5;
      }
      if (cockpitNeutralLed) cockpitNeutralLed.visible = gear === 0;
      if (cockpitCruiseLed) cockpitCruiseLed.visible = Boolean(cruiseOn);
      if (cockpitFuelLed) cockpitFuelLed.visible = Boolean(lowFuel);
      if (cockpitMirrorLeft && cockpitMirrorRight) {
        const mBuzz = vibAmp * 3.8 * Math.cos(timeSec * 62);
        cockpitMirrorLeft.rotation.z = mBuzz;
        cockpitMirrorRight.rotation.z = -mBuzz;
      }
    }

    contactAo.updateGrounded(y, 0, 0, steerAngle);

    if (windScarf && windScarf.mesh.visible) {
      chassisGroup.updateMatrixWorld(true);
      _vCollar.set(0.04, 1.34, 0.16);
      chassisGroup.localToWorld(_vCollar);
      const speedMs = Math.max(0, speedKmh / 3.6);
      const backX = Math.sin(yaw);
      const backZ = Math.cos(yaw);
      const speedLift = clamp(speedMs / 24, 0, 1);
      _vWind.set(
        backX * (1.8 + speedMs * 0.85) + Math.sin(timeSec * 2.2) * (0.35 + speedLift * 0.55),
        -0.55 + speedLift * 0.72 + Math.cos(timeSec * 3.1) * 0.22,
        backZ * (1.8 + speedMs * 0.85)
      );
      windScarf.update(dt, _vCollar, _vWind);
    }
  }

  function getWheelContactPoints(out) {
    const arr =
      Array.isArray(out) && out.length >= 2
        ? out
        : [
            { x: 0, y: 0, z: 0 },
            { x: 0, y: 0, z: 0 },
          ];
    root.updateMatrixWorld(true);
    _vFront.set(0, 0, FRONT_Z).applyMatrix4(root.matrixWorld);
    _vRear.set(0, 0, REAR_Z).applyMatrix4(root.matrixWorld);
    arr[0].x = _vFront.x;
    arr[0].y = _vFront.y;
    arr[0].z = _vFront.z;
    arr[1].x = _vRear.x;
    arr[1].y = _vRear.y;
    arr[1].z = _vRear.z;
    return arr;
  }

  function getCockpitCameraPose(outPos, outLook, outUp) {
    chassisGroup.updateMatrixWorld(true);
    _camPosLocal.set(0, 1.35, 0.03);
    _camLookLocal.set(0, 1.04, -3.4);
    chassisGroup.localToWorld(_camPosLocal);
    chassisGroup.localToWorld(_camLookLocal);

    if (outPos) outPos.copy(_camPosLocal);
    if (outLook) outLook.copy(_camLookLocal);
    if (outUp) {
      chassisGroup.getWorldQuaternion(_rotQuat);
      _camUpLocal.set(0, 1, 0).applyQuaternion(_rotQuat);
      outUp.set(0, 1, 0).lerp(_camUpLocal, 0.68).normalize();
    }
    return { pos: outPos || _camPosLocal, look: outLook || _camLookLocal };
  }

  function getRealismStats() {
    return {
      normalMaps: bikeNormalsEnabled ? 5 : 0,
      roughnessMaps: bikeRoughnessEnabled ? 5 : 0,
      contactAo: contactAo.group.visible,
      volumetricBeams: headlightRig ? headlightRig.beamCount : 0,
      shadowCasters: shadowCasters.length,
      hasCockpit: Boolean(cockpitGroup),
      headlightIntensity: currentBeamIntensity,
      physicalClearcoat: true,
    };
  }

  function dispose() {
    if (root.parent) root.parent.remove(root);
    if (windScarf) {
      if (windScarf.mesh.parent) windScarf.mesh.parent.remove(windScarf.mesh);
      windScarf.dispose();
    }
    contactAo.dispose();
    if (headlightRig) headlightRig.dispose();
    frontWheel.dispose();
    rearWheel.dispose();
    riderRig.dispose();
    for (let i = 0; i < ownedGeometries.length; i += 1) {
      ownedGeometries[i].dispose();
    }
    for (let i = 0; i < ownedMaterials.length; i += 1) {
      trackedPbrMaterials.delete(ownedMaterials[i]);
      ownedMaterials[i].dispose();
    }
    for (let i = 0; i < ownedTextures.length; i += 1) {
      ownedTextures[i].dispose();
    }
  }

  return {
    root,
    spec: baseSpec,
    plateShort,
    chassisGroup,
    riderGroup: riderRig.group,
    riderRig,
    windScarf,
    frontWheel,
    rearWheel,
    cockpitGroup,
    contactAo,
    headlightRig,
    pbrSets: Object.values(pbr),
    shadowCasterCount: shadowCasters.length,
    updatePose,
    resetScarf,
    getWheelContactPoints,
    getCockpitCameraPose,
    setCockpitVisible,
    setShadowsEnabled,
    setContactAoVisible,
    setHeadlightIntensity,
    getRealismStats,
    dispose,
  };
}
