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
    id: 'bonneville-1200',
    name: 'Bonneville 1200',
    bikeClass: 'Classic Twin',
    tagline: '1200cc Parallel Twin · British Racing Green',
    plate: 'MHS 07',
    style: 'classic',
    stats: Object.freeze({ power: 84, handling: 82, torque: 92 }),
    colors: Object.freeze({
      primary: 0x123e2c,
      secondary: 0xc8d1da,
      stripe: 0xc9a354,
      seat: 0x4b2c19,
      frame: 0x171a1f,
      fork: 0xd0d8e0,
      rim: 0xd2dae2,
      caliper: 0x8a6d2e,
      riderJacket: 0x1d1a18,
      riderAccent: 0x26322b,
      riderPants: 0x222933,
      helmet: 0xeae8e0,
      helmetStripe: 0x123e2c,
      visor: 0x0c131d,
      accent: '#10b981',
    }),
    perf: Object.freeze({
      maxSpeedKmh: 214,
      maxRpm: 8200,
      redlineRpm: 7200,
      idleRpm: 1150,
      accelForce: 19.6,
      torqueLow: 1.18,
      brakeForce: 25.5,
      leanMaxDeg: 42,
      leanRate: 5.4,
      wheelieTorque: 1.10,
      wheelieBalance: 0.94,
      grip: 1.05,
      offRoadGrip: 0.72,
      massKg: 224,
      gearRatios: Object.freeze([0, 3.05, 2.22, 1.72, 1.38, 1.15, 0.98]),
      finalDrive: 2.85,
    }),
  }),
  Object.freeze({
    id: 'himalaya-450',
    name: 'Himalaya 450',
    bikeClass: 'Alpine Scrambler',
    tagline: '450cc Scrambler · Sandstone Matte & Brass',
    plate: 'ALP 45',
    style: 'scrambler',
    stats: Object.freeze({ power: 68, handling: 94, torque: 84 }),
    colors: Object.freeze({
      primary: 0x9c7b52,
      secondary: 0x262a30,
      stripe: 0xb8843c,
      seat: 0x4f321e,
      frame: 0x1b1e24,
      fork: 0x272b32,
      rim: 0x2c3138,
      caliper: 0x967232,
      riderJacket: 0x32271e,
      riderAccent: 0x4b3828,
      riderPants: 0x2c3128,
      helmet: 0xe2dac9,
      helmetStripe: 0x9c6e2f,
      visor: 0x131921,
      accent: '#f59e0b',
    }),
    perf: Object.freeze({
      maxSpeedKmh: 186,
      maxRpm: 8600,
      redlineRpm: 7600,
      idleRpm: 1250,
      accelForce: 18.0,
      torqueLow: 1.26,
      brakeForce: 24.8,
      leanMaxDeg: 44,
      leanRate: 6.2,
      wheelieTorque: 1.20,
      wheelieBalance: 1.06,
      grip: 1.12,
      offRoadGrip: 0.94,
      massKg: 196,
      gearRatios: Object.freeze([0, 3.25, 2.34, 1.80, 1.44, 1.19, 1.02]),
      finalDrive: 3.08,
    }),
  }),
  Object.freeze({
    id: 'thruxton-rs',
    name: 'Thruxton RS',
    bikeClass: 'Cafe Racer',
    tagline: '1200cc Cafe Racer · Deep Crimson & Brushed Alloy',
    plate: 'THR 99',
    style: 'cafe',
    stats: Object.freeze({ power: 96, handling: 91, torque: 89 }),
    colors: Object.freeze({
      primary: 0x7e1920,
      secondary: 0xd4dce4,
      stripe: 0xdce2e8,
      seat: 0x1c1a19,
      frame: 0x13161b,
      fork: 0xb58f3a,
      rim: 0x252a32,
      caliper: 0xa41c24,
      riderJacket: 0x16171c,
      riderAccent: 0x4a1d22,
      riderPants: 0x191d25,
      helmet: 0xedeff1,
      helmetStripe: 0x8c1b22,
      visor: 0x0a101b,
      accent: '#ef4444',
    }),
    perf: Object.freeze({
      maxSpeedKmh: 242,
      maxRpm: 9200,
      redlineRpm: 8200,
      idleRpm: 1200,
      accelForce: 22.6,
      torqueLow: 1.09,
      brakeForce: 28.5,
      leanMaxDeg: 44,
      leanRate: 6.0,
      wheelieTorque: 1.14,
      wheelieBalance: 0.96,
      grip: 1.10,
      offRoadGrip: 0.66,
      massKg: 197,
      gearRatios: Object.freeze([0, 2.95, 2.15, 1.66, 1.34, 1.11, 0.94]),
      finalDrive: 2.72,
    }),
  }),
  Object.freeze({
    id: 'alpen-900',
    name: 'Alpen 900',
    bikeClass: 'Pass Tourer',
    tagline: '900cc Sport Tourer · Midnight Metallic Blue',
    plate: 'PAS 09',
    style: 'tourer',
    stats: Object.freeze({ power: 90, handling: 88, torque: 86 }),
    colors: Object.freeze({
      primary: 0x173252,
      secondary: 0xbec8d4,
      stripe: 0x82a9c8,
      seat: 0x1e242c,
      frame: 0x161c26,
      fork: 0xc4cdd6,
      rim: 0x323a46,
      caliper: 0x26487a,
      riderJacket: 0x1a222d,
      riderAccent: 0x203144,
      riderPants: 0x1d2633,
      helmet: 0xe2e8ef,
      helmetStripe: 0x2b5682,
      visor: 0x0b1524,
      accent: '#38bdf8',
    }),
    perf: Object.freeze({
      maxSpeedKmh: 232,
      maxRpm: 9500,
      redlineRpm: 8500,
      idleRpm: 1180,
      accelForce: 21.2,
      torqueLow: 1.11,
      brakeForce: 27.2,
      leanMaxDeg: 43,
      leanRate: 5.7,
      wheelieTorque: 1.05,
      wheelieBalance: 0.94,
      grip: 1.08,
      offRoadGrip: 0.76,
      massKg: 212,
      gearRatios: Object.freeze([0, 3.00, 2.18, 1.68, 1.36, 1.13, 0.96]),
      finalDrive: 2.78,
    }),
  }),
]);

export const BIKE_BY_ID = Object.freeze(
  BIKES.reduce((acc, b) => {
    acc[b.id] = b;
    return acc;
  }, {})
);

export const AI_RIDER_PRESETS = Object.freeze([
  Object.freeze({ callsign: 'STELVIO', bikeId: 'thruxton-rs', plate: 'STV 12', helmet: 0xece6d4, jacket: 0x241d18, primary: 0x761b2a }),
  Object.freeze({ callsign: 'FURKA', bikeId: 'alpen-900', plate: 'FRK 24', helmet: 0xdce6ee, jacket: 0x1b2430, primary: 0x193c5e }),
  Object.freeze({ callsign: 'TIROL', bikeId: 'himalaya-450', plate: 'TRL 45', helmet: 0xe5e3dc, jacket: 0x35291e, primary: 0x8f6636 }),
  Object.freeze({ callsign: 'GRIMSEL', bikeId: 'bonneville-1200', plate: 'GRM 08', helmet: 0xd8e5dc, jacket: 0x1e231f, primary: 0x164432 }),
  Object.freeze({ callsign: 'BERNINA', bikeId: 'thruxton-rs', plate: 'BRN 66', helmet: 0xeaecef, jacket: 0x221b1b, primary: 0x62261c }),
  Object.freeze({ callsign: 'SUSTEN', bikeId: 'alpen-900', plate: 'SST 77', helmet: 0xdbe2ea, jacket: 0x18202a, primary: 0x20355a }),
  Object.freeze({ callsign: 'GOTTHARD', bikeId: 'bonneville-1200', plate: 'GTH 88', helmet: 0xebe6d6, jacket: 0x24201c, primary: 0x1b3f2b }),
]);

let sharedPbrCache = null;
const trackedPbrMaterials = new Set();
let bikePbrEnabled = true;

export function getSharedBikePbrSets() {
  if (sharedPbrCache) return sharedPbrCache;
  sharedPbrCache = {
    paint: createGaussianSobelPBR({
      preset: 'clearcoat-paint',
      size: 256,
      repeatX: 1,
      repeatY: 1,
      seed: 3501,
    }),
    chrome: createGaussianSobelPBR({
      preset: 'chrome-metal',
      size: 256,
      repeatX: 1,
      repeatY: 1,
      seed: 3502,
    }),
    tire: createGaussianSobelPBR({
      preset: 'rubber-tire',
      size: 256,
      repeatX: 2,
      repeatY: 6,
      seed: 3503,
    }),
    leather: createGaussianSobelPBR({
      preset: 'plush-fabric',
      size: 256,
      repeatX: 2,
      repeatY: 2,
      seed: 3504,
      color: 0xc2b2a4,
    }),
    carbon: createGaussianSobelPBR({
      preset: 'carbon-weave',
      size: 256,
      repeatX: 2,
      repeatY: 2,
      seed: 3505,
    }),
  };
  return sharedPbrCache;
}

function trackPbrMaterial(mat, maps) {
  const savedMaps = maps || {
    normalMap: mat.normalMap || null,
    roughnessMap: mat.roughnessMap || null,
    metalnessMap: mat.metalnessMap || null,
  };
  mat.userData._pbrMaps = savedMaps;
  trackedPbrMaterials.add(mat);
  if (!bikePbrEnabled) {
    mat.normalMap = null;
    mat.roughnessMap = null;
    mat.metalnessMap = null;
    mat.needsUpdate = true;
  }
  return mat;
}

export function setBikePbrEnabled(on) {
  bikePbrEnabled = Boolean(on);
  for (const mat of trackedPbrMaterials) {
    const maps = mat.userData._pbrMaps;
    if (!maps) continue;
    mat.normalMap = bikePbrEnabled ? maps.normalMap || null : null;
    mat.roughnessMap = bikePbrEnabled ? maps.roughnessMap || null : null;
    mat.metalnessMap = bikePbrEnabled ? maps.metalnessMap || null : null;
    mat.needsUpdate = true;
  }
}

function createSafePlateTexture(text) {
  if (HAS_DOM) {
    return createLicensePlateTexture(text, '#f4f6f8', '#111827', '#1e40af');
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

function createTankBadgeTexture(primaryHex, stripeHex) {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([210, 214, 220, 255]), 1, 1, THREE.RGBAFormat);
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

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(128, 64, 114, 46, 0, 0, TAU);
  const bgGrad = ctx.createLinearGradient(0, 18, 0, 110);
  bgGrad.addColorStop(0, '#2a2f36');
  bgGrad.addColorStop(0.5, primaryStr);
  bgGrad.addColorStop(1, '#12161c');
  ctx.fillStyle = bgGrad;
  ctx.fill();

  const rimGrad = ctx.createLinearGradient(0, 14, 0, 114);
  rimGrad.addColorStop(0, '#f3f6fa');
  rimGrad.addColorStop(0.5, stripeStr);
  rimGrad.addColorStop(1, '#7a8490');
  ctx.strokeStyle = rimGrad;
  ctx.lineWidth = 7;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(128, 64, 102, 36, 0, 0, TAU);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#f2f5f8';
  ctx.font = '900 44px "Bahnschrift", "Segoe UI", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MHS', 128, 56);

  ctx.fillStyle = stripeStr;
  ctx.font = '700 13px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('ALPINE · EST 07', 128, 86);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createAnalogDialTexture(kind = 'speedo', maxVal = 240, redlineRatio = 0.85) {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([20, 26, 32, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.45;

  const bg = ctx.createRadialGradient(cx, cy - 16, 12, cx, cy, r + 10);
  bg.addColorStop(0, '#1c242e');
  bg.addColorStop(0.75, '#0e1319');
  bg.addColorStop(1, '#06080c');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 8, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = 'rgba(226,236,244,0.44)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 4, 0, TAU);
  ctx.stroke();

  const startAng = Math.PI * 0.75;
  const sweepAng = Math.PI * 1.5;

  if (kind === 'tacho') {
    const redStart = startAng + sweepAng * redlineRatio;
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 18, redStart, startAng + sweepAng);
    ctx.stroke();
  }

  const majorCount = kind === 'tacho' ? 10 : 12;
  const minorPerMajor = 2;
  const totalTicks = majorCount * minorPerMajor;

  for (let i = 0; i <= totalTicks; i += 1) {
    const frac = i / totalTicks;
    const ang = startAng + frac * sweepAng;
    const isMajor = i % minorPerMajor === 0;
    const inRed = kind === 'tacho' && frac >= redlineRatio;
    const rOut = r - 10;
    const rIn = isMajor ? r - 28 : r - 19;
    ctx.strokeStyle = inRed ? '#f87171' : isMajor ? '#f4f7fa' : 'rgba(203,213,225,0.58)';
    ctx.lineWidth = isMajor ? 3.5 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
    ctx.lineTo(cx + Math.cos(ang) * rOut, cy + Math.sin(ang) * rOut);
    ctx.stroke();

    if (isMajor) {
      const val = kind === 'tacho' ? i / minorPerMajor : Math.round(frac * maxVal);
      if (kind === 'tacho' || val % 40 === 0) {
        const rTxt = r - 46;
        ctx.fillStyle = inRed ? '#fca5a5' : '#e5ebf2';
        ctx.font = '800 20px "Bahnschrift", "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(val), cx + Math.cos(ang) * rTxt, cy + Math.sin(ang) * rTxt);
      }
    }
  }

  ctx.fillStyle = '#c9a354';
  ctx.font = '800 14px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(kind === 'tacho' ? 'RPM x1000' : 'KM/H', cx, cy + 46);
  ctx.fillStyle = 'rgba(226,232,240,0.72)';
  ctx.font = '700 12px "Segoe UI", sans-serif';
  ctx.fillText('MHS ALPINE', cx, cy - 30);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMirrorReflectionTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([140, 178, 210, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0.0, '#2c5385');
  g.addColorStop(0.42, '#e2b37c');
  g.addColorStop(0.54, '#29402d');
  g.addColorStop(0.75, '#2b3038');
  g.addColorStop(1.0, '#171b21');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  const sunG = ctx.createRadialGradient(90, 42, 2, 90, 42, 26);
  sunG.addColorStop(0, 'rgba(255,244,214,0.88)');
  sunG.addColorStop(1, 'rgba(255,204,132,0)');
  ctx.fillStyle = sunG;
  ctx.fillRect(58, 12, 64, 64);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

let sharedSpeedoTex = null;
let sharedTachoTex = null;
let sharedMirrorTex = null;

function getSharedCockpitTextures() {
  if (!sharedSpeedoTex) {
    sharedSpeedoTex = createAnalogDialTexture('speedo', 240, 1);
    sharedTachoTex = createAnalogDialTexture('tacho', 10, 0.8);
    sharedMirrorTex = createMirrorReflectionTexture();
  }
  return {
    speedoTex: sharedSpeedoTex,
    tachoTex: sharedTachoTex,
    mirrorTex: sharedMirrorTex,
  };
}

function buildFuelTankGeometry() {
  const pts = [
    new THREE.Vector2(0.001, -0.34),
    new THREE.Vector2(0.108, -0.32),
    new THREE.Vector2(0.184, -0.22),
    new THREE.Vector2(0.228, -0.05),
    new THREE.Vector2(0.222, 0.12),
    new THREE.Vector2(0.174, 0.25),
    new THREE.Vector2(0.102, 0.33),
    new THREE.Vector2(0.001, 0.36),
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.rotateX(Math.PI * 0.5);
  geo.scale(1.06, 0.78, 1.0);
  geo.computeVertexNormals();
  return geo;
}

function buildSculptedSeatGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.33, -0.03);
  shape.quadraticCurveTo(-0.18, 0.055, 0.02, 0.045);
  shape.quadraticCurveTo(0.22, 0.068, 0.33, 0.02);
  shape.lineTo(0.33, -0.052);
  shape.lineTo(-0.33, -0.052);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.022,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.translate(0, 0, -0.12);
  geo.rotateY(-Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function buildSweptExhaustHeaderGeometry(side, isScrambler) {
  const s = side;
  const pts = isScrambler
    ? [
        new THREE.Vector3(s * 0.095, 0.56, -0.16),
        new THREE.Vector3(s * 0.19, 0.52, -0.26),
        new THREE.Vector3(s * 0.215, 0.54, -0.04),
        new THREE.Vector3(s * 0.215, 0.58, 0.18),
      ]
    : [
        new THREE.Vector3(s * 0.095, 0.56, -0.16),
        new THREE.Vector3(s * 0.175, 0.44, -0.34),
        new THREE.Vector3(s * 0.205, 0.26, -0.22),
        new THREE.Vector3(s * 0.215, 0.25, 0.06),
        new THREE.Vector3(s * 0.215, 0.28, 0.24),
      ];
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 18, 0.023, 10, false);
}

function buildBraidedCableGeometry(points, radius = 0.0042) {
  const vecs = points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(vecs);
  return new THREE.TubeGeometry(curve, 14, radius, 6, false);
}

function buildSculptedTripleClampGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.132, -0.022);
  s.quadraticCurveTo(-0.144, 0.0, -0.130, 0.026);
  s.quadraticCurveTo(-0.072, 0.036, -0.032, 0.032);
  s.quadraticCurveTo(0.0, 0.044, 0.032, 0.032);
  s.quadraticCurveTo(0.072, 0.036, 0.130, 0.026);
  s.quadraticCurveTo(0.144, 0.0, 0.132, -0.022);
  s.quadraticCurveTo(0.074, -0.034, 0.030, -0.024);
  s.quadraticCurveTo(0.0, -0.032, -0.030, -0.024);
  s.quadraticCurveTo(-0.074, -0.034, -0.132, -0.022);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.017,
    bevelEnabled: true,
    bevelThickness: 0.0045,
    bevelSize: 0.0045,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geo.rotateX(-Math.PI * 0.5);
  geo.translate(0, -0.0085, 0);
  geo.computeVertexNormals();
  return geo;
}

function buildRoundedSwitchPodGeometry() {
  const s = new THREE.Shape();
  const w = 0.018;
  const h = 0.016;
  const r = 0.007;
  s.moveTo(-w + r, -h);
  s.lineTo(w - r, -h);
  s.quadraticCurveTo(w, -h, w, -h + r);
  s.lineTo(w, h - r);
  s.quadraticCurveTo(w, h, w - r, h);
  s.lineTo(-w + r, h);
  s.quadraticCurveTo(-w, h, -w, h - r);
  s.lineTo(-w, -h + r);
  s.quadraticCurveTo(-w, -h, -w + r, -h);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.0055,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.translate(0, 0, -0.014);
  geo.computeVertexNormals();
  return geo;
}

function buildMasterCylinderGeometry() {
  const s = new THREE.Shape();
  const w = 0.020;
  const h = 0.013;
  const c = 0.005;
  s.moveTo(-w + c, -h);
  s.lineTo(w - c, -h);
  s.lineTo(w, -h + c);
  s.lineTo(w, h - c);
  s.lineTo(w - c, h);
  s.lineTo(-w + c, h);
  s.lineTo(-w, h - c);
  s.lineTo(-w, -h + c);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.0038,
    bevelSize: 0.0035,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.012);
  geo.computeVertexNormals();
  return geo;
}

export function createMotorcycleRig(bikeIdOrSpec = 'bonneville-1200', opts = {}) {
  const baseSpec =
    typeof bikeIdOrSpec === 'string'
      ? BIKE_BY_ID[bikeIdOrSpec] || BIKES[0]
      : bikeIdOrSpec || BIKES[0];

  const isPlayer = opts.isPlayer !== false;
  const includeCockpit = opts.includeCockpit !== undefined ? Boolean(opts.includeCockpit) : isPlayer;
  const includeHeadlightBeam = opts.includeHeadlightBeam !== false;

  const colors = {
    ...baseSpec.colors,
    ...(opts.colorOverrides || {}),
  };
  const plateText = opts.plateText || baseSpec.plate || 'MHS 07';
  const style = baseSpec.style || 'classic';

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
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    shadowCasters.push(mesh);
    return mesh;
  };

  const paintMat = regMat(
    trackPbrMaterial(
      createPhysicalAutoMaterial({
        kind: 'clearcoat',
        color: colors.primary,
        metalness: style === 'scrambler' ? 0.34 : 0.64,
        roughness: style === 'scrambler' ? 0.42 : 0.22,
        clearcoat: style === 'scrambler' ? 0.38 : 1.0,
        clearcoatRoughness: style === 'scrambler' ? 0.32 : 0.08,
        envMapIntensity: style === 'scrambler' ? 1.05 : 1.55,
      })
    )
  );

  const secondaryMat = regMat(
    trackPbrMaterial(
      createPhysicalAutoMaterial({
        kind: 'clearcoat',
        color: colors.secondary,
        metalness: 0.72,
        roughness: 0.24,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.4,
      })
    )
  );

  const stripeMat = regMat(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: colors.stripe,
      metalness: 0.56,
      roughness: 0.22,
      clearcoat: 0.92,
      clearcoatRoughness: 0.09,
    })
  );

  const chromeMat = regMat(
    trackPbrMaterial(
      createPhysicalAutoMaterial({
        kind: 'chrome',
        color: 0xe6ecf2,
        metalness: 0.96,
        roughness: 0.11,
        clearcoat: 0.55,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.85,
      })
    )
  );

  const heatBlueMat = regMat(
    trackPbrMaterial(
      createPhysicalAutoMaterial({
        kind: 'chrome',
        color: 0x7a88ab,
        metalness: 0.94,
        roughness: 0.16,
        clearcoat: 0.72,
        clearcoatRoughness: 0.10,
        envMapIntensity: 1.65,
      })
    )
  );

  const brushedAlloyMat = regMat(
    trackPbrMaterial(
      createPhysicalAutoMaterial({
        kind: 'chrome',
        color: 0xb2bac2,
        metalness: 0.84,
        roughness: 0.29,
        clearcoat: 0.22,
        clearcoatRoughness: 0.24,
        envMapIntensity: 1.32,
      })
    )
  );

  const forkTubeMat = regMat(
    trackPbrMaterial(
      createPhysicalAutoMaterial({
        kind: 'chrome',
        color: colors.fork,
        metalness: style === 'scrambler' ? 0.50 : 0.92,
        roughness: style === 'scrambler' ? 0.44 : 0.16,
        clearcoat: style === 'scrambler' ? 0.18 : 0.52,
      })
    )
  );

  const engineAlloyMat = regMat(
    trackPbrMaterial(
      createPhysicalAutoMaterial({
        kind: 'chrome',
        color: 0x76808a,
        metalness: 0.82,
        roughness: 0.34,
        clearcoat: 0.15,
      })
    )
  );

  const engineFinDarkMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x22262c,
      metalness: 0.58,
      roughness: 0.52,
    })
  );

  const frameMat = regMat(
    new THREE.MeshStandardMaterial({
      color: colors.frame,
      metalness: 0.62,
      roughness: 0.42,
    })
  );

  const carbonMat = regMat(
    trackPbrMaterial(
      createPhysicalAutoMaterial({
        kind: 'carbon',
        color: 0x3b424c,
      })
    )
  );

  const rubberMat = regMat(
    trackPbrMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x202328,
        metalness: 0.04,
        roughness: 0.88,
        map: pbr.tire.map,
        normalMap: pbr.tire.normalMap,
        normalScale: new THREE.Vector2(1.05, 1.05),
        roughnessMap: pbr.tire.roughnessMap,
      }),
      pbr.tire
    )
  );

  const leatherMat = regMat(
    trackPbrMaterial(
      createPhysicalAutoMaterial({
        kind: 'leather',
        color: colors.seat,
        roughness: 0.74,
      })
    )
  );

  const gloveMat = regMat(
    trackPbrMaterial(
      createPhysicalAutoMaterial({
        kind: 'leather',
        color: colors.riderJacket,
        roughness: 0.68,
      })
    )
  );

  const braidedCableMat = regMat(
    createPhysicalAutoMaterial({
      kind: 'chrome',
      color: 0x6f7782,
      metalness: 0.78,
      roughness: 0.38,
      clearcoat: 0.25,
    })
  );

  const headlampGlassMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff5d6,
      emissive: 0xffe0a0,
      emissiveIntensity: 1.45,
      roughness: 0.12,
      metalness: 0.12,
    })
  );

  const tailLightMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xd92626,
      emissive: 0xff1f1f,
      emissiveIntensity: 1.45,
      roughness: 0.16,
      metalness: 0.12,
    })
  );

  const amberTurnMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xd98a1c,
      emissive: 0xc26e0e,
      emissiveIntensity: 0.42,
      roughness: 0.22,
    })
  );

  const FRONT_Z = -0.78;
  const REAR_Z = 0.76;
  const FRONT_R = style === 'scrambler' ? 0.36 : 0.335;
  const REAR_R = 0.345;
  const FRONT_W = style === 'scrambler' ? 0.138 : 0.128;
  const REAR_W = style === 'scrambler' ? 0.172 : 0.184;
  const WHEEL_SPOKES = style === 'classic' || style === 'scrambler' ? 16 : style === 'cafe' ? 10 : 8;
  const TIRE_STYLE = style === 'scrambler' ? 'knobby' : 'street';
  const CALIPER_COLOR = colors.caliper || 0xa41c24;

  const root = new THREE.Group();
  root.name = `moto-${baseSpec.id}`;

  const contactAo = createGroundedContactAo({
    motorcycle: true,
    wheels: 2,
    width: 0.96,
    length: 2.38,
    wheelBase: REAR_Z - FRONT_Z,
    tireWidth: 0.30,
    tireLength: 0.78,
    wheelPositions: [
      { x: 0, z: FRONT_Z, width: 0.28, length: 0.74, front: true },
      { x: 0, z: REAR_Z, width: 0.32, length: 0.80, front: false },
    ],
    opacity: 0.86,
    tireOpacity: 0.92,
    groundOffset: 0.032,
  });
  root.add(contactAo.group);

  const leanPivot = new THREE.Group();
  leanPivot.name = 'moto-lean-pivot';
  root.add(leanPivot);

  const wheeliePivot = new THREE.Group();
  wheeliePivot.name = 'moto-wheelie-pivot';
  wheeliePivot.position.set(0, 0, REAR_Z);
  leanPivot.add(wheeliePivot);

  const bikeOrigin = new THREE.Group();
  bikeOrigin.position.set(0, 0, -REAR_Z);
  wheeliePivot.add(bikeOrigin);

  const chassisGroup = new THREE.Group();
  chassisGroup.name = 'moto-chassis';
  bikeOrigin.add(chassisGroup);

  const rearWheel = createDetailedWheelAssembly({
    radius: REAR_R,
    width: REAR_W,
    spokes: WHEEL_SPOKES,
    tireStyle: TIRE_STYLE,
    rimColor: colors.rim,
    caliperColor: CALIPER_COLOR,
    hasRotor: true,
    side: 'right',
  });
  markShadow(rearWheel.tireMesh);
  markShadow(rearWheel.rimMesh);
  const rearWheelMount = new THREE.Group();
  rearWheelMount.position.set(0, REAR_R, REAR_Z);
  rearWheelMount.add(rearWheel.wheelGroup);
  bikeOrigin.add(rearWheelMount);

  const swingarmGeo = regGeo(new THREE.BoxGeometry(0.042, 0.056, 0.56));
  const swingarmGroup = new THREE.Group();
  swingarmGroup.position.set(0, 0.36, 0.22);
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(swingarmGeo, frameMat);
    arm.position.set(s * 0.132, 0, 0.27);
    swingarmGroup.add(arm);
  }

  const chainGuard = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.024, 0.052, 0.48)), carbonMat);
  chainGuard.position.set(-0.145, 0.046, 0.26);
  swingarmGroup.add(chainGuard);

  const sprocketGeo = regGeo(new THREE.CylinderGeometry(0.115, 0.115, 0.012, 18));
  sprocketGeo.rotateZ(Math.PI * 0.5);
  const rearSprocket = new THREE.Mesh(sprocketGeo, brushedAlloyMat);
  rearSprocket.position.set(-0.11, -0.015, 0.54);
  swingarmGroup.add(rearSprocket);

  const shockTubeParts = [];
  const shockCoilParts = [];
  for (const s of [-1, 1]) {
    const tube = new THREE.CylinderGeometry(0.022, 0.022, 0.37, 10);
    tube.rotateX(0.28);
    tube.translate(s * 0.148, 0.16, 0.44);
    shockTubeParts.push(tube);
    for (let c = -3; c <= 3; c += 1) {
      const coil = new THREE.TorusGeometry(0.032, 0.0065, 6, 12);
      coil.rotateX(Math.PI * 0.5);
      coil.translate(0, c * 0.034, 0);
      coil.rotateX(0.28);
      coil.translate(s * 0.148, 0.16, 0.44);
      shockCoilParts.push(coil);
    }
  }
  swingarmGroup.add(
    new THREE.Mesh(regGeo(mergeStaticGeos(shockTubeParts, true)), chromeMat),
    new THREE.Mesh(regGeo(mergeStaticGeos(shockCoilParts, true)), style === 'cafe' ? forkTubeMat : frameMat)
  );
  chassisGroup.add(swingarmGroup);

  const frameTubeGeo = regGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.94, 8));
  const topBackbone = new THREE.Mesh(frameTubeGeo, frameMat);
  topBackbone.position.set(0, 0.74, -0.02);
  topBackbone.rotation.x = Math.PI * 0.5 - 0.12;
  chassisGroup.add(topBackbone);

  const cradleGeo = regGeo(new THREE.CylinderGeometry(0.019, 0.019, 0.68, 8));
  for (const s of [-1, 1]) {
    const downTube = new THREE.Mesh(cradleGeo, frameMat);
    downTube.position.set(s * 0.092, 0.54, -0.34);
    downTube.rotation.x = 0.48;
    chassisGroup.add(downTube);
  }

  const radiator = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.24, 0.28, 0.042)), engineFinDarkMat);
  radiator.position.set(0, 0.54, -0.37);
  radiator.rotation.x = 0.42;
  chassisGroup.add(radiator);

  const crankcaseGeo = regGeo(new THREE.BoxGeometry(0.32, 0.26, 0.42));
  const engineBlock = markShadow(new THREE.Mesh(crankcaseGeo, engineAlloyMat));
  engineBlock.position.set(0, 0.40, 0.02);
  chassisGroup.add(engineBlock);

  const clutchCoverGeo = regGeo(new THREE.CylinderGeometry(0.116, 0.12, 0.056, 18));
  clutchCoverGeo.rotateZ(Math.PI * 0.5);
  const coverPlateGeo = regGeo(new THREE.CylinderGeometry(0.072, 0.072, 0.068, 16));
  coverPlateGeo.rotateZ(Math.PI * 0.5);
  for (const s of [-1, 1]) {
    const cover = new THREE.Mesh(clutchCoverGeo, brushedAlloyMat);
    cover.position.set(s * 0.168, 0.37, 0.04);
    chassisGroup.add(cover);

    const badgeCover = new THREE.Mesh(coverPlateGeo, chromeMat);
    badgeCover.position.set(s * 0.172, 0.37, 0.04);
    chassisGroup.add(badgeCover);
  }

  const finEdgeParts = [];
  const finCoreParts = [];
  for (const s of [-1, 1]) {
    const cyl = new THREE.CylinderGeometry(0.072, 0.076, 0.26, 14);
    cyl.rotateX(0.14);
    cyl.translate(s * 0.088, 0.59, -0.06);
    finCoreParts.push(cyl);

    const intake = new THREE.CylinderGeometry(0.032, 0.038, 0.14, 10);
    intake.rotateX(Math.PI * 0.5);
    intake.translate(s * 0.088, 0.62, 0.11);
    finEdgeParts.push(intake);
  }

  for (let f = 0; f < 9; f += 1) {
    const yOff = 0.485 + f * 0.0245;
    const zOff = -0.06 - f * 0.0035;
    const finEdge = new THREE.BoxGeometry(0.37, 0.0085, 0.235);
    finEdge.rotateX(0.14);
    finEdge.translate(0, yOff, zOff);
    finEdgeParts.push(finEdge);

    const finCore = new THREE.BoxGeometry(0.34, 0.011, 0.21);
    finCore.rotateX(0.14);
    finCore.translate(0, yOff - 0.006, zOff);
    finCoreParts.push(finCore);
  }

  chassisGroup.add(
    new THREE.Mesh(regGeo(mergeStaticGeos(finEdgeParts, true)), brushedAlloyMat),
    new THREE.Mesh(regGeo(mergeStaticGeos(finCoreParts, true)), engineFinDarkMat)
  );

  const camCover = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.31, 0.048, 0.18)), chromeMat);
  camCover.position.set(0, 0.725, -0.09);
  camCover.rotation.x = 0.14;
  chassisGroup.add(camCover);

  const footpegGeo = regGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.095, 8));
  footpegGeo.rotateZ(Math.PI * 0.5);
  for (const s of [-1, 1]) {
    const peg = new THREE.Mesh(footpegGeo, rubberMat);
    peg.position.set(s * 0.21, 0.33, 0.14);
    chassisGroup.add(peg);
  }

  const mufflerLen = style === 'scrambler' ? 0.62 : 0.74;
  const mufflerGeo = regGeo(
    new THREE.CylinderGeometry(
      style === 'cafe' ? 0.048 : 0.044,
      0.026,
      mufflerLen,
      14
    )
  );
  mufflerGeo.rotateX(Math.PI * 0.5);

  const heatCollarGeo = regGeo(new THREE.CylinderGeometry(0.027, 0.026, 0.14, 12));
  const heatTipGeo = regGeo(new THREE.CylinderGeometry(0.047, 0.044, 0.11, 14));
  heatTipGeo.rotateX(Math.PI * 0.5);
  const boreGeo = regGeo(new THREE.CircleGeometry(0.036, 12));

  const exhaustSides = style === 'scrambler' ? [1] : [-1, 1];
  for (let i = 0; i < exhaustSides.length; i += 1) {
    const s = exhaustSides[i];
    const headerGeo = regGeo(buildSweptExhaustHeaderGeometry(s, style === 'scrambler'));
    const header = markShadow(new THREE.Mesh(headerGeo, chromeMat));
    chassisGroup.add(header);

    const headerBlue = new THREE.Mesh(heatCollarGeo, heatBlueMat);
    headerBlue.position.set(s * 0.165, style === 'scrambler' ? 0.53 : 0.45, style === 'scrambler' ? -0.23 : -0.32);
    headerBlue.rotation.x = style === 'scrambler' ? 1.25 : 0.62;
    chassisGroup.add(headerBlue);

    const mufflerGroup = new THREE.Group();
    if (style === 'scrambler') {
      mufflerGroup.position.set(s * 0.215, 0.62, 0.45);
      mufflerGroup.rotation.x = -0.20;
    } else if (style === 'cafe') {
      mufflerGroup.position.set(s * 0.215, 0.34, 0.53);
      mufflerGroup.rotation.x = -0.17;
    } else {
      mufflerGroup.position.set(s * 0.22, 0.30, 0.52);
      mufflerGroup.rotation.x = -0.06;
    }
    const muffler = markShadow(new THREE.Mesh(mufflerGeo, chromeMat));
    mufflerGroup.add(muffler);

    const blueTip = new THREE.Mesh(heatTipGeo, heatBlueMat);
    blueTip.position.z = mufflerLen * 0.44;
    mufflerGroup.add(blueTip);

    const bore = new THREE.Mesh(boreGeo, engineFinDarkMat);
    bore.position.z = mufflerLen * 0.5 + 0.016;
    mufflerGroup.add(bore);

    chassisGroup.add(mufflerGroup);
  }

  const tankGeo = regGeo(buildFuelTankGeometry());
  const tankMesh = markShadow(new THREE.Mesh(tankGeo, paintMat));
  tankMesh.position.set(0, 0.84, -0.16);
  tankMesh.rotation.x = -0.06;
  chassisGroup.add(tankMesh);

  const tankStripeGeo = regGeo(new THREE.BoxGeometry(0.056, 0.012, 0.54));
  const tankStripe = new THREE.Mesh(tankStripeGeo, stripeMat);
  tankStripe.position.set(0, 1.003, -0.16);
  tankStripe.rotation.x = -0.06;
  chassisGroup.add(tankStripe);

  const tankPinGeo = regGeo(new THREE.BoxGeometry(0.008, 0.010, 0.52));
  for (const s of [-1, 1]) {
    const pin = new THREE.Mesh(tankPinGeo, secondaryMat);
    pin.position.set(s * 0.044, 0.998, -0.16);
    pin.rotation.x = -0.06;
    chassisGroup.add(pin);
  }

  const tankBadgeTex = createTankBadgeTexture(colors.primary, colors.stripe);
  ownedTextures.push(tankBadgeTex);
  const tankBadgeMat = regMat(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0xffffff,
      map: tankBadgeTex,
      metalness: 0.45,
      roughness: 0.24,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    })
  );
  tankBadgeMat.transparent = true;
  tankBadgeMat.alphaTest = 0.2;

  const badgeGeo = regGeo(new THREE.PlaneGeometry(0.145, 0.072));
  for (const s of [-1, 1]) {
    const badge = new THREE.Mesh(badgeGeo, tankBadgeMat);
    badge.position.set(s * 0.236, 0.875, -0.185);
    badge.rotation.order = 'YXZ';
    badge.rotation.set(-0.04, s * (Math.PI * 0.5 - 0.14), 0);
    chassisGroup.add(badge);
  }

  const kneePadGeo = regGeo(new THREE.BoxGeometry(0.022, 0.11, 0.22));
  for (const s of [-1, 1]) {
    const pad = new THREE.Mesh(kneePadGeo, rubberMat);
    pad.position.set(s * 0.218, 0.805, -0.055);
    pad.rotation.y = s * -0.16;
    chassisGroup.add(pad);
  }

  const capGeo = regGeo(new THREE.CylinderGeometry(0.040, 0.044, 0.024, 16));
  const fuelCap = new THREE.Mesh(capGeo, chromeMat);
  fuelCap.position.set(0, 1.016, -0.24);
  chassisGroup.add(fuelCap);

  const seatGeo = regGeo(buildSculptedSeatGeometry());
  const seatMesh = markShadow(new THREE.Mesh(seatGeo, leatherMat));
  seatMesh.position.set(0, 0.77, 0.42);
  seatMesh.rotation.x = 0.04;
  chassisGroup.add(seatMesh);

  if (style === 'cafe') {
    const cowlGeo = regGeo(new THREE.SphereGeometry(0.165, 16, 12, 0, TAU, 0, Math.PI * 0.6));
    cowlGeo.scale(0.95, 0.85, 1.42);
    const cowl = markShadow(new THREE.Mesh(cowlGeo, paintMat));
    cowl.position.set(0, 0.80, 0.66);
    chassisGroup.add(cowl);
  } else if (style === 'tourer') {
    const pannierGeo = regGeo(new THREE.BoxGeometry(0.14, 0.24, 0.40));
    for (const s of [-1, 1]) {
      const bag = markShadow(new THREE.Mesh(pannierGeo, paintMat));
      bag.position.set(s * 0.26, 0.62, 0.64);
      chassisGroup.add(bag);
    }
  } else {
    const grabGeo = regGeo(new THREE.TorusGeometry(0.14, 0.014, 8, 16, Math.PI));
    grabGeo.rotateX(Math.PI * 0.5);
    const grab = new THREE.Mesh(grabGeo, chromeMat);
    grab.position.set(0, 0.80, 0.72);
    chassisGroup.add(grab);
  }

  const rearFenderGeo = regGeo(
    new THREE.CylinderGeometry(REAR_R + 0.052, REAR_R + 0.052, 0.175, 16, 1, true, 0.44, 1.52)
  );
  rearFenderGeo.rotateZ(Math.PI * 0.5);
  const rearFender = new THREE.Mesh(rearFenderGeo, style === 'classic' ? chromeMat : paintMat);
  rearFender.position.set(0, REAR_R + 0.035, REAR_Z + 0.01);
  chassisGroup.add(rearFender);

  const tailHouseGeo = regGeo(new THREE.BoxGeometry(0.11, 0.068, 0.07));
  const tailHousing = new THREE.Mesh(tailHouseGeo, chromeMat);
  tailHousing.position.set(0, 0.76, 0.96);
  chassisGroup.add(tailHousing);

  const tailLensGeo = regGeo(new THREE.BoxGeometry(0.095, 0.052, 0.024));
  const tailLens = new THREE.Mesh(tailLensGeo, tailLightMat);
  tailLens.position.set(0, 0.76, 0.995);
  chassisGroup.add(tailLens);

  const tailHalo = createSafeEmissiveHalo(0xff2a2a, 0.40, 0.52);
  tailHalo.position.set(0, 0.76, 1.03);
  chassisGroup.add(tailHalo);

  const turnGeo = regGeo(new THREE.SphereGeometry(0.024, 8, 8));
  for (const s of [-1, 1]) {
    const turn = new THREE.Mesh(turnGeo, amberTurnMat);
    turn.position.set(s * 0.13, 0.74, 0.94);
    chassisGroup.add(turn);
  }

  const plateTex = createSafePlateTexture(plateText);
  ownedTextures.push(plateTex);
  const plateMat = regMat(
    new THREE.MeshStandardMaterial({
      map: plateTex,
      roughness: 0.34,
      metalness: 0.15,
    })
  );
  const plateGeo = regGeo(new THREE.PlaneGeometry(0.21, 0.095));
  const plateMesh = new THREE.Mesh(plateGeo, plateMat);
  plateMesh.position.set(0, 0.62, 1.07);
  plateMesh.rotation.x = -0.22;
  chassisGroup.add(plateMesh);

  const headstockPivot = new THREE.Group();
  headstockPivot.position.set(0, FRONT_R + 0.568, -0.52);
  headstockPivot.rotation.x = 0.38;
  chassisGroup.add(headstockPivot);

  const steerGroup = new THREE.Group();
  steerGroup.name = 'moto-steer-group';
  headstockPivot.add(steerGroup);

  const extUpperFrontGroup = new THREE.Group();
  extUpperFrontGroup.name = 'moto-ext-upper-front';
  steerGroup.add(extUpperFrontGroup);

  const clampGeo = regGeo(new THREE.BoxGeometry(0.25, 0.032, 0.09));
  const topClamp = new THREE.Mesh(clampGeo, brushedAlloyMat);
  topClamp.position.set(0, 0.10, 0);
  extUpperFrontGroup.add(topClamp);
  const botClamp = new THREE.Mesh(clampGeo, brushedAlloyMat);
  botClamp.position.set(0, -0.10, 0);
  steerGroup.add(botClamp);

  const upperForkGeo = regGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.48, 12));
  for (const s of [-1, 1]) {
    const uFork = markShadow(new THREE.Mesh(upperForkGeo, forkTubeMat));
    uFork.position.set(s * 0.105, -0.12, -0.02);
    steerGroup.add(uFork);
  }

  const lowerForkGroup = new THREE.Group();
  lowerForkGroup.position.set(0, -0.46, -0.02);
  steerGroup.add(lowerForkGroup);

  const lowerForkGeo = regGeo(new THREE.CylinderGeometry(0.028, 0.026, 0.34, 12));
  for (const s of [-1, 1]) {
    const lFork = new THREE.Mesh(lowerForkGeo, style === 'cafe' ? frameMat : brushedAlloyMat);
    lFork.position.set(s * 0.105, 0.02, 0);
    lowerForkGroup.add(lFork);
  }

  const frontFenderGeo = regGeo(
    new THREE.CylinderGeometry(FRONT_R + 0.038, FRONT_R + 0.038, 0.135, 16, 1, true, 1.18, 1.42)
  );
  frontFenderGeo.rotateZ(Math.PI * 0.5);
  const frontFender = new THREE.Mesh(frontFenderGeo, style === 'classic' ? chromeMat : paintMat);
  frontFender.position.set(0, style === 'scrambler' ? 0.04 : -0.145, 0);
  frontFender.rotation.x = -0.38;
  lowerForkGroup.add(frontFender);

  const frontWheel = createDetailedWheelAssembly({
    radius: FRONT_R,
    width: FRONT_W,
    spokes: WHEEL_SPOKES,
    tireStyle: TIRE_STYLE,
    rimColor: colors.rim,
    caliperColor: CALIPER_COLOR,
    hasRotor: true,
    side: 'left',
  });
  markShadow(frontWheel.tireMesh);
  markShadow(frontWheel.rimMesh);
  const frontWheelMount = new THREE.Group();
  frontWheelMount.position.set(0, -0.16, 0);
  frontWheelMount.rotation.x = -0.38;
  frontWheelMount.add(frontWheel.wheelGroup);
  lowerForkGroup.add(frontWheelMount);

  const lampBucketGeo = regGeo(new THREE.SphereGeometry(0.115, 18, 14));
  lampBucketGeo.scale(1, 1, 1.15);
  const lampBucket = markShadow(new THREE.Mesh(lampBucketGeo, style === 'scrambler' ? frameMat : chromeMat));
  lampBucket.position.set(0, 0.01, -0.15);
  lampBucket.rotation.x = -0.38;
  extUpperFrontGroup.add(lampBucket);

  const lampBezelGeo = regGeo(new THREE.TorusGeometry(0.106, 0.014, 10, 22));
  const lampBezel = new THREE.Mesh(lampBezelGeo, chromeMat);
  lampBezel.position.set(0, 0.01, -0.245);
  lampBezel.rotation.x = -0.38;
  extUpperFrontGroup.add(lampBezel);

  const lampLensGeo = regGeo(new THREE.CircleGeometry(0.102, 20));
  const lampLens = new THREE.Mesh(lampLensGeo, headlampGlassMat);
  lampLens.position.set(0, 0.01, -0.252);
  lampLens.rotation.set(-0.38 + Math.PI, 0, 0);
  extUpperFrontGroup.add(lampLens);

  const lampHalo = createSafeEmissiveHalo(0xffe6a8, 0.62, 0.54);
  lampHalo.position.set(0, 0.01, -0.29);
  extUpperFrontGroup.add(lampHalo);

  if (style === 'tourer' || style === 'cafe') {
    const screenGeo = regGeo(
      new THREE.CylinderGeometry(0.16, 0.21, style === 'tourer' ? 0.34 : 0.18, 16, 1, true, -0.95, 1.9)
    );
    const screenMat = regMat(
      createPhysicalAutoMaterial({
        kind: 'glass',
        color: 0x162434,
        opacity: 0.46,
        roughness: 0.06,
        side: THREE.DoubleSide,
      })
    );
    const screenMesh = new THREE.Mesh(screenGeo, screenMat);
    screenMesh.position.set(0, style === 'tourer' ? 0.24 : 0.15, -0.14);
    screenMesh.rotation.set(-0.22, Math.PI, 0);
    extUpperFrontGroup.add(screenMesh);
  }

  const extBarsGroup = new THREE.Group();
  extBarsGroup.name = 'moto-ext-bars';
  extUpperFrontGroup.add(extBarsGroup);

  const barWidth = style === 'cafe' ? 0.62 : style === 'scrambler' ? 0.80 : 0.74;
  const barDrop = style === 'cafe' ? 0.04 : style === 'scrambler' ? 0.19 : 0.14;
  const barGeo = regGeo(new THREE.CylinderGeometry(0.014, 0.014, barWidth, 12));
  barGeo.rotateZ(Math.PI * 0.5);
  const handleBar = new THREE.Mesh(barGeo, chromeMat);
  handleBar.position.set(0, barDrop, 0.04);
  extBarsGroup.add(handleBar);

  const gripGeo = regGeo(new THREE.CylinderGeometry(0.019, 0.019, 0.13, 12));
  gripGeo.rotateZ(Math.PI * 0.5);
  const mirrorStemGeo = regGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.13, 6));
  const mirrorDiscGeo = regGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.014, 16));
  mirrorDiscGeo.rotateX(Math.PI * 0.5);
  for (const s of [-1, 1]) {
    const grip = new THREE.Mesh(gripGeo, rubberMat);
    grip.position.set(s * (barWidth * 0.5 - 0.04), barDrop, 0.05);
    extBarsGroup.add(grip);

    const stem = new THREE.Mesh(mirrorStemGeo, chromeMat);
    stem.position.set(s * (barWidth * 0.38), barDrop + 0.07, 0.02);
    stem.rotation.z = s * -0.35;
    extBarsGroup.add(stem);

    const mir = new THREE.Mesh(mirrorDiscGeo, chromeMat);
    mir.position.set(s * (barWidth * 0.44), barDrop + 0.13, 0.01);
    extBarsGroup.add(mir);
  }

  const miniDialGeo = regGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.035, 16));
  for (const s of [-1, 1]) {
    const md = new THREE.Mesh(miniDialGeo, chromeMat);
    md.position.set(s * 0.054, 0.135, -0.05);
    md.rotation.x = 0.25;
    extBarsGroup.add(md);
  }

  let headlightRig = null;
  if (includeHeadlightBeam) {
    headlightRig = createVolumetricHeadlightRig({
      single: true,
      height: 0.90,
      z: -0.78,
      pitch: -0.052,
      floorOffset: 0.10,
      length: isPlayer ? 24.5 : 16.0,
      nearRadius: 0.12,
      farRadius: isPlayer ? 3.1 : 2.2,
      coreNearRadius: 0.08,
      coreFarRadius: isPlayer ? 1.3 : 0.95,
      spillNearWidth: 0.62,
      spillFarWidth: isPlayer ? 4.6 : 3.2,
      color: 0xffe4a8,
      coreColor: 0xfff6dc,
      spillColor: 0xffe2a2,
      intensity: isPlayer ? 0.35 : 0.22,
    });
    chassisGroup.add(headlightRig.group);
  }

  const riderGroup = new THREE.Group();
  riderGroup.name = 'moto-rider';
  riderGroup.position.set(0, 0.79, 0.34);
  chassisGroup.add(riderGroup);

  const riderRig = createPhotorealRiderRig({
    style: 'classic',
    suitColor: colors.riderJacket,
    accentColor: colors.riderAccent || colors.helmetStripe || colors.stripe,
    helmetColor: colors.helmet,
    visorColor: colors.visor,
    bootColor: 0x161413,
    gloveColor: 0x1c1917,
  });
  riderRig.group.traverse((obj) => {
    if (obj && obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      shadowCasters.push(obj);
    }
  });
  riderGroup.add(riderRig.group);

  const baseRiderTuck = style === 'cafe' ? 0.50 : style === 'tourer' ? 0.30 : 0.18;

  let cockpitGroup = null;
  let cockpitSteerAssembly = null;
  let speedoNeedlePivot = null;
  let tachoNeedlePivot = null;
  let cockpitClutchLever = null;
  let cockpitBrakeLever = null;
  let cockpitRightHand = null;
  let cockpitNeutralLed = null;
  let cockpitBeamLed = null;
  let cockpitRedlineLed = null;

  if (includeCockpit) {
    const { speedoTex, tachoTex, mirrorTex } = getSharedCockpitTextures();

    cockpitGroup = new THREE.Group();
    cockpitGroup.name = 'moto-cockpit-rig';
    cockpitGroup.visible = false;
    chassisGroup.add(cockpitGroup);

    cockpitSteerAssembly = new THREE.Group();
    cockpitSteerAssembly.position.set(0, 1.02, -0.45);
    cockpitGroup.add(cockpitSteerAssembly);

    const fpClamp = new THREE.Mesh(regGeo(buildSculptedTripleClampGeometry()), brushedAlloyMat);
    fpClamp.position.set(0, -0.030, 0);
    cockpitSteerAssembly.add(fpClamp);

    const stemCollar = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.026, 0.028, 0.010, 16)), brushedAlloyMat);
    stemCollar.position.set(0, -0.016, 0);
    cockpitSteerAssembly.add(stemCollar);

    const stemNut = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.019, 0.021, 0.016, 6)), chromeMat);
    stemNut.position.set(0, -0.006, 0);
    cockpitSteerAssembly.add(stemNut);

    const forkCapGeo = regGeo(new THREE.CylinderGeometry(0.022, 0.024, 0.016, 16));
    const preloadHexGeo = regGeo(new THREE.CylinderGeometry(0.010, 0.010, 0.010, 6));
    const riserGeo = regGeo(new THREE.CylinderGeometry(0.016, 0.019, 0.044, 12));
    const riserCapGeo = regGeo(new THREE.CylinderGeometry(0.017, 0.017, 0.012, 12));
    const boltGeo = regGeo(new THREE.CylinderGeometry(0.0045, 0.0045, 0.009, 6));
    for (const s of [-1, 1]) {
      const forkCap = new THREE.Mesh(forkCapGeo, style === 'cafe' ? forkTubeMat : chromeMat);
      forkCap.position.set(s * 0.112, -0.015, -0.005);
      cockpitSteerAssembly.add(forkCap);

      const preloadHex = new THREE.Mesh(preloadHexGeo, brushedAlloyMat);
      preloadHex.position.set(s * 0.112, -0.005, -0.005);
      cockpitSteerAssembly.add(preloadHex);

      const riser = new THREE.Mesh(riserGeo, brushedAlloyMat);
      riser.position.set(s * 0.056, -0.006, 0.016);
      cockpitSteerAssembly.add(riser);

      const riserCap = new THREE.Mesh(riserCapGeo, brushedAlloyMat);
      riserCap.position.set(s * 0.056, 0.022, 0.016);
      cockpitSteerAssembly.add(riserCap);

      const bolt = new THREE.Mesh(boltGeo, chromeMat);
      bolt.position.set(s * 0.056, 0.029, 0.016);
      cockpitSteerAssembly.add(bolt);
    }

    const fpBarGeo = regGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.80, 14));
    fpBarGeo.rotateZ(Math.PI * 0.5);
    const fpBar = new THREE.Mesh(fpBarGeo, chromeMat);
    fpBar.position.set(0, 0.02, 0.02);
    cockpitSteerAssembly.add(fpBar);

    const fpGripParts = [];
    const barEndGeo = regGeo(new THREE.CylinderGeometry(0.020, 0.018, 0.026, 14));
    barEndGeo.rotateZ(Math.PI * 0.5);

    const switchPodGeo = regGeo(buildRoundedSwitchPodGeometry());
    const switchCollarGeo = regGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.022, 12));
    switchCollarGeo.rotateZ(Math.PI * 0.5);
    const killBtnMat = regMat(new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.44, metalness: 0.12 }));
    const killBtnGeo = regGeo(new THREE.BoxGeometry(0.012, 0.009, 0.008));
    const startBtnGeo = regGeo(new THREE.CylinderGeometry(0.0045, 0.0045, 0.006, 10));
    startBtnGeo.rotateX(Math.PI * 0.5);
    const leverGeo = regGeo(new THREE.BoxGeometry(0.128, 0.010, 0.016));
    const leverBallGeo = regGeo(new THREE.SphereGeometry(0.0095, 10, 8));
    const mirrorBootGeo = regGeo(new THREE.CylinderGeometry(0.0085, 0.0125, 0.022, 12));
    const mirrorNutGeo = regGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.009, 6));
    const palmGeo = regGeo(new THREE.SphereGeometry(0.044, 12, 10));
    palmGeo.scale(1.18, 0.82, 1.05);
    const fingerGeo = regGeo(new THREE.CylinderGeometry(0.014, 0.013, 0.072, 8));
    fingerGeo.rotateZ(Math.PI * 0.5);
    const cuffGeo = regGeo(new THREE.CylinderGeometry(0.040, 0.046, 0.18, 12));
    cuffGeo.rotateX(Math.PI * 0.5);

    for (const s of [-1, 1]) {
      const gripCyl = new THREE.CylinderGeometry(0.021, 0.021, 0.142, 14);
      gripCyl.rotateZ(Math.PI * 0.5);
      gripCyl.translate(s * 0.34, 0.02, 0.025);
      fpGripParts.push(gripCyl);

      for (let r = -5; r <= 5; r += 1) {
        const ring = new THREE.TorusGeometry(0.0215, 0.0022, 6, 14);
        ring.rotateY(Math.PI * 0.5);
        ring.translate(s * 0.34 + r * 0.011, 0.02, 0.025);
        fpGripParts.push(ring);
      }

      const barEnd = new THREE.Mesh(barEndGeo, chromeMat);
      barEnd.position.set(s * 0.422, 0.02, 0.025);
      cockpitSteerAssembly.add(barEnd);

      const sw = new THREE.Mesh(switchPodGeo, frameMat);
      sw.position.set(s * 0.232, 0.022, 0.02);
      cockpitSteerAssembly.add(sw);

      const swCollar = new THREE.Mesh(switchCollarGeo, engineFinDarkMat);
      swCollar.position.set(s * 0.258, 0.02, 0.02);
      cockpitSteerAssembly.add(swCollar);

      if (s > 0) {
        const killBtn = new THREE.Mesh(killBtnGeo, killBtnMat);
        killBtn.position.set(0.228, 0.030, 0.041);
        cockpitSteerAssembly.add(killBtn);

        const startBtn = new THREE.Mesh(startBtnGeo, engineFinDarkMat);
        startBtn.position.set(0.228, 0.014, 0.041);
        cockpitSteerAssembly.add(startBtn);
      } else {
        const hornBtn = new THREE.Mesh(startBtnGeo, engineFinDarkMat);
        hornBtn.position.set(-0.228, 0.016, 0.041);
        cockpitSteerAssembly.add(hornBtn);
      }

      const leverPivot = new THREE.Group();
      leverPivot.position.set(s * 0.24, 0.015, -0.016);
      const lever = new THREE.Mesh(leverGeo, brushedAlloyMat);
      lever.position.set(s * 0.072, 0, -0.024);
      lever.rotation.y = s * -0.18;
      leverPivot.add(lever);
      const leverBall = new THREE.Mesh(leverBallGeo, chromeMat);
      leverBall.position.set(s * 0.136, 0, -0.036);
      leverPivot.add(leverBall);
      cockpitSteerAssembly.add(leverPivot);
      if (s < 0) cockpitClutchLever = leverPivot;
      else cockpitBrakeLever = leverPivot;

      const handGroup = new THREE.Group();
      handGroup.position.set(s * 0.345, 0.026, 0.038);
      const palm = new THREE.Mesh(palmGeo, gloveMat);
      handGroup.add(palm);
      const knuckles = new THREE.Mesh(fingerGeo, carbonMat);
      knuckles.position.set(0, 0.022, -0.018);
      handGroup.add(knuckles);
      const cuff = new THREE.Mesh(cuffGeo, gloveMat);
      cuff.position.set(s * 0.01, -0.015, 0.125);
      handGroup.add(cuff);
      cockpitSteerAssembly.add(handGroup);
      if (s > 0) cockpitRightHand = handGroup;

      const mBoot = new THREE.Mesh(mirrorBootGeo, rubberMat);
      mBoot.position.set(s * 0.248, 0.040, -0.002);
      mBoot.rotation.z = s * -0.22;
      cockpitSteerAssembly.add(mBoot);

      const mNut = new THREE.Mesh(mirrorNutGeo, chromeMat);
      mNut.position.set(s * 0.252, 0.053, -0.004);
      mNut.rotation.z = s * -0.22;
      cockpitSteerAssembly.add(mNut);

      const mStemGeo = regGeo(
        buildBraidedCableGeometry(
          [
            [s * 0.252, 0.054, -0.004],
            [s * 0.278, 0.098, -0.014],
            [s * 0.344, 0.144, -0.028],
          ],
          0.0048
        )
      );
      cockpitSteerAssembly.add(new THREE.Mesh(mStemGeo, chromeMat));

      const mirrorPod = new THREE.Group();
      mirrorPod.position.set(s * 0.354, 0.146, -0.028);
      mirrorPod.rotation.y = s * -0.24;

      const mBackGeo = regGeo(new THREE.CylinderGeometry(0.062, 0.056, 0.018, 24));
      mBackGeo.rotateX(Math.PI * 0.5);
      const mBack = new THREE.Mesh(mBackGeo, chromeMat);
      mirrorPod.add(mBack);

      const mRim = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.060, 0.0052, 8, 24)), chromeMat);
      mRim.position.z = 0.009;
      mirrorPod.add(mRim);

      const mGlassMat = regMat(
        new THREE.MeshStandardMaterial({
          map: mirrorTex,
          metalness: 0.78,
          roughness: 0.08,
        })
      );
      const mGlass = new THREE.Mesh(regGeo(new THREE.CircleGeometry(0.057, 24)), mGlassMat);
      mGlass.position.z = 0.0102;
      mirrorPod.add(mGlass);
      cockpitSteerAssembly.add(mirrorPod);
    }

    cockpitSteerAssembly.add(
      new THREE.Mesh(regGeo(mergeStaticGeos(fpGripParts, true)), rubberMat)
    );

    const anodizedResMat = regMat(
      createPhysicalAutoMaterial({
        kind: 'chrome',
        color: 0x262b33,
        metalness: 0.72,
        roughness: 0.36,
        clearcoat: 0.22,
      })
    );
    const masterCylBody = new THREE.Mesh(regGeo(buildMasterCylinderGeometry()), anodizedResMat);
    masterCylBody.position.set(0.184, 0.039, 0.002);
    cockpitSteerAssembly.add(masterCylBody);

    const masterCylCap = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.044, 0.005, 0.028)), engineFinDarkMat);
    masterCylCap.position.set(0.184, 0.056, 0.002);
    cockpitSteerAssembly.add(masterCylCap);

    const resScrewGeo = regGeo(new THREE.CylinderGeometry(0.0028, 0.0028, 0.004, 8));
    for (const sx of [-0.014, 0.014]) {
      const screw = new THREE.Mesh(resScrewGeo, chromeMat);
      screw.position.set(0.184 + sx, 0.059, 0.002);
      cockpitSteerAssembly.add(screw);
    }

    const sightBezel = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.0052, 0.0014, 8, 16)), brushedAlloyMat);
    sightBezel.position.set(0.184, 0.039, 0.0175);
    cockpitSteerAssembly.add(sightBezel);

    const sightGlassMat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0x5c4724,
        roughness: 0.16,
        metalness: 0.35,
      })
    );
    const sightGlass = new THREE.Mesh(regGeo(new THREE.CircleGeometry(0.0048, 14)), sightGlassMat);
    sightGlass.position.set(0.184, 0.039, 0.017);
    cockpitSteerAssembly.add(sightGlass);

    const clutchCableGeo = regGeo(
      buildBraidedCableGeometry([
        [-0.22, 0.010, -0.012],
        [-0.14, -0.012, -0.068],
        [-0.08, -0.065, -0.074],
        [-0.05, -0.14, -0.042],
      ])
    );
    const brakeLineGeo = regGeo(
      buildBraidedCableGeometry([
        [0.185, 0.036, -0.026],
        [0.125, -0.008, -0.076],
        [0.095, -0.085, -0.072],
        [0.092, -0.16, -0.048],
      ])
    );
    const throttleCableGeo = regGeo(
      buildBraidedCableGeometry([
        [0.245, 0.010, -0.008],
        [0.175, -0.025, -0.052],
        [0.075, -0.072, -0.056],
        [0.035, -0.135, -0.022],
      ], 0.0036)
    );
    cockpitSteerAssembly.add(
      new THREE.Mesh(clutchCableGeo, braidedCableMat),
      new THREE.Mesh(brakeLineGeo, braidedCableMat),
      new THREE.Mesh(throttleCableGeo, braidedCableMat)
    );

    const dialPodGeo = regGeo(new THREE.CylinderGeometry(0.068, 0.062, 0.048, 24));
    dialPodGeo.rotateX(Math.PI * 0.5);
    const dialBezelGeo = regGeo(new THREE.TorusGeometry(0.066, 0.0062, 10, 28));
    const dialInnerRingGeo = regGeo(new THREE.TorusGeometry(0.0615, 0.0022, 6, 24));
    const dialFaceGeo = regGeo(new THREE.CircleGeometry(0.061, 24));
    const dialCrystalGeo = regGeo(new THREE.SphereGeometry(0.2366, 24, 10, 0, TAU, 0, 0.261));
    dialCrystalGeo.rotateX(Math.PI * 0.5);
    dialCrystalGeo.translate(0, 0, -0.2286);
    const needleGeo = regGeo(new THREE.BoxGeometry(0.0055, 0.046, 0.003));

    const needleMat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xff3b30,
        emissive: 0xef4444,
        emissiveIntensity: 1.25,
        roughness: 0.22,
      })
    );
    const speedoFaceMat = regMat(
      new THREE.MeshStandardMaterial({
        map: speedoTex,
        emissiveMap: speedoTex,
        emissive: 0xa6dcc8,
        emissiveIntensity: 0.44,
        roughness: 0.26,
      })
    );
    const tachoFaceMat = regMat(
      new THREE.MeshStandardMaterial({
        map: tachoTex,
        emissiveMap: tachoTex,
        emissive: 0xfad898,
        emissiveIntensity: 0.44,
        roughness: 0.26,
      })
    );
    const dialGlassMat = regMat(
      createPhysicalAutoMaterial({
        kind: 'glass',
        color: 0xdbeafe,
        opacity: 0.15,
        roughness: 0.03,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        envMapIntensity: 2.25,
        depthWrite: false,
      })
    );

    const buildAnalogGauge = (xOff, faceMat) => {
      const pod = new THREE.Group();
      pod.position.set(xOff, 0.072, -0.09);
      pod.rotation.x = -0.52;
      pod.add(new THREE.Mesh(dialPodGeo, chromeMat));

      const bezel = new THREE.Mesh(dialBezelGeo, chromeMat);
      bezel.position.z = 0.025;
      pod.add(bezel);

      const innerRing = new THREE.Mesh(dialInnerRingGeo, brushedAlloyMat);
      innerRing.position.z = 0.0265;
      pod.add(innerRing);

      const face = new THREE.Mesh(dialFaceGeo, faceMat);
      face.position.z = 0.0255;
      pod.add(face);

      const needlePivot = new THREE.Group();
      needlePivot.position.set(0, 0, 0.029);
      const needle = new THREE.Mesh(needleGeo, needleMat);
      needle.position.y = 0.017;
      needlePivot.add(needle);
      const cap = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 12)), chromeMat);
      cap.rotation.x = Math.PI * 0.5;
      needlePivot.add(cap);
      pod.add(needlePivot);

      const glassDome = new THREE.Mesh(dialCrystalGeo, dialGlassMat);
      glassDome.position.z = 0.0315;
      glassDome.renderOrder = 2;
      pod.add(glassDome);

      cockpitSteerAssembly.add(pod);
      return needlePivot;
    };

    speedoNeedlePivot = buildAnalogGauge(-0.078, speedoFaceMat);
    tachoNeedlePivot = buildAnalogGauge(0.078, tachoFaceMat);

    const ledGeo = regGeo(new THREE.CircleGeometry(0.0075, 10));
    const neutralLedMat = regMat(new THREE.MeshBasicMaterial({ color: 0x10b981 }));
    const beamLedMat = regMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    const redlineLedMat = regMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));

    cockpitNeutralLed = new THREE.Mesh(ledGeo, neutralLedMat);
    cockpitNeutralLed.position.set(-0.016, 0.026, -0.068);
    cockpitNeutralLed.rotation.x = -0.52;
    cockpitSteerAssembly.add(cockpitNeutralLed);

    cockpitBeamLed = new THREE.Mesh(ledGeo, beamLedMat);
    cockpitBeamLed.position.set(0, 0.026, -0.068);
    cockpitBeamLed.rotation.x = -0.52;
    cockpitSteerAssembly.add(cockpitBeamLed);

    cockpitRedlineLed = new THREE.Mesh(ledGeo, redlineLedMat);
    cockpitRedlineLed.position.set(0.016, 0.026, -0.068);
    cockpitRedlineLed.rotation.x = -0.52;
    cockpitSteerAssembly.add(cockpitRedlineLed);

    const fpBucket = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.115, 16, 10)),
      style === 'scrambler' ? frameMat : chromeMat
    );
    fpBucket.position.set(0, -0.05, -0.22);
    cockpitSteerAssembly.add(fpBucket);

    if (style === 'tourer' || style === 'cafe') {
      const fpScreenMat = regMat(
        createPhysicalAutoMaterial({
          kind: 'glass',
          color: 0x142638,
          opacity: 0.28,
          roughness: 0.06,
          side: THREE.DoubleSide,
        })
      );
      const fpScreen = new THREE.Mesh(
        regGeo(new THREE.CylinderGeometry(0.20, 0.24, style === 'tourer' ? 0.28 : 0.14, 16, 1, true, -0.85, 1.7)),
        fpScreenMat
      );
      fpScreen.position.set(0, style === 'tourer' ? 0.16 : 0.10, -0.22);
      fpScreen.rotation.set(-0.24, Math.PI, 0);
      cockpitSteerAssembly.add(fpScreen);
    }
  }

  let currentBeamIntensity = headlightRig ? headlightRig.getIntensity() : 0;
  let cockpitModeActive = false;
  let curPitch = 0;
  let curRoll = 0;
  let curSteer = 0;

  const _vFront = new THREE.Vector3();
  const _vRear = new THREE.Vector3();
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
        const isHighBeam = currentBeamIntensity > 0.75;
        b.floorSpill.material.uniforms.uOpacity.value = active
          ? clamp((isHighBeam ? 0.13 : 0.025) * currentBeamIntensity, 0, 0.18)
          : 0;
      }
    }
  }

  function setCockpitVisible(on) {
    cockpitModeActive = Boolean(on && cockpitGroup);
    if (cockpitGroup) cockpitGroup.visible = cockpitModeActive;
    riderGroup.visible = !cockpitModeActive;
    extUpperFrontGroup.visible = !cockpitModeActive;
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
    if (lampHalo.material) {
      lampHalo.material.opacity = clamp(0.28 + eff * 0.40, 0.14, 0.88);
    }
  }

  function updatePose({
    x = 0,
    y = 0,
    z = 0,
    yaw = 0,
    slopePitch = 0,
    leanAngle = 0,
    wheeliePitch = 0,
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
    clutch = 0,
    gear = 1,
    headlightOn = false,
    beamIntensity = null,
    cockpitMode = false,
  } = {}) {
    root.position.set(x, y, z);
    root.rotation.order = 'YXZ';
    root.rotation.set(slopePitch, yaw, 0);

    leanPivot.rotation.z = -leanAngle;
    wheeliePivot.rotation.x = clamp(wheeliePitch, -0.14, 0.72);

    const safeHeave = clamp(chassisHeave, -0.14, 0.14);
    const safePitch = clamp(chassisPitch, -0.18, 0.18);
    chassisGroup.position.set(0, safeHeave, 0);
    chassisGroup.rotation.x = safePitch;

    const safeFrontComp = clamp(frontComp, -0.11, 0.13);
    const safeRearComp = clamp(rearComp, -0.10, 0.12);
    lowerForkGroup.position.y = -0.46 + safeFrontComp;
    rearWheelMount.position.y = REAR_R + safeRearComp * 0.45;
    swingarmGroup.rotation.x = -safeRearComp * 1.45;

    steerGroup.rotation.y = clamp(steerAngle, -0.55, 0.55);
    frontWheel.setSpin(-wheelSpin);
    rearWheel.setSpin(-wheelSpin);

    const speedTuck = clamp((speedKmh - 75) / 155, 0, 1);
    const wheelieShift = clamp(wheeliePitch * 0.65, 0, 0.28);
    const tuck = clamp(baseRiderTuck + speedTuck * 0.34 - wheelieShift, 0.05, 0.92);
    const kneeAmt = Math.abs(leanAngle) > 0.34
      ? Math.sign(leanAngle) * clamp((Math.abs(leanAngle) - 0.34) * 1.35, 0, 0.55)
      : 0;
    riderRig.setPose({
      lean: clamp(leanAngle, -1.1, 1.1),
      tuck,
      steer: clamp(steerAngle * 1.8, -1, 1),
      kneeOut: kneeAmt,
    });

    tailLightMat.emissiveIntensity = 1.35 + clamp(brake, 0, 1) * 2.5;
    if (tailHalo.material) {
      tailHalo.material.opacity = 0.40 + clamp(brake, 0, 1) * 0.48;
    }

    if (beamIntensity !== null && beamIntensity !== undefined) {
      setHeadlightIntensity(beamIntensity);
    }

    if (Boolean(cockpitMode) !== cockpitModeActive && cockpitGroup) {
      setCockpitVisible(cockpitMode);
    }

    if (cockpitGroup && cockpitModeActive) {
      cockpitSteerAssembly.rotation.y = clamp(steerAngle * 0.88, -0.48, 0.48);
      if (cockpitClutchLever) {
        cockpitClutchLever.rotation.y = clamp(clutch, 0, 1) * 0.38;
      }
      if (cockpitBrakeLever) {
        cockpitBrakeLever.rotation.y = -clamp(brake, 0, 1) * 0.32;
      }
      if (cockpitRightHand) {
        cockpitRightHand.rotation.x = -clamp(throttle, 0, 1) * 0.32;
      }
      const speedFrac = clamp(Math.abs(speedKmh) / 240, 0, 1.0);
      const tachoFrac = clamp(rpm / 10000, 0, 1.0);
      const redlineFrac = clamp(rpm / Math.max(5000, maxRpm), 0, 1.04);
      if (speedoNeedlePivot) {
        speedoNeedlePivot.rotation.z = Math.PI * 0.75 - speedFrac * Math.PI * 1.5;
      }
      if (tachoNeedlePivot) {
        tachoNeedlePivot.rotation.z = Math.PI * 0.75 - tachoFrac * Math.PI * 1.5;
      }
      if (cockpitNeutralLed) cockpitNeutralLed.visible = gear === 0;
      if (cockpitBeamLed) cockpitBeamLed.visible = Boolean(headlightOn);
      if (cockpitRedlineLed) cockpitRedlineLed.visible = redlineFrac > 0.86;
    }

    curPitch = 0;
    curRoll = 0;
    curSteer = steerAngle;
    contactAo.updateGrounded(y, curPitch, curRoll, curSteer);
    if (contactAo.tireDecals && contactAo.tireDecals[0]) {
      const wheelieFade = clamp(1 - wheeliePitch * 2.1, 0.18, 1.0);
      contactAo.tireDecals[0].material.opacity = 0.92 * wheelieFade;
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
    _camPosLocal.set(0, 1.33, 0.04);
    _camLookLocal.set(0, 1.04, -3.2);
    chassisGroup.localToWorld(_camPosLocal);
    chassisGroup.localToWorld(_camLookLocal);

    if (outPos) outPos.copy(_camPosLocal);
    if (outLook) outLook.copy(_camLookLocal);
    if (outUp) {
      chassisGroup.getWorldQuaternion(_rotQuat);
      _camUpLocal.set(0, 1, 0).applyQuaternion(_rotQuat);
      outUp.set(0, 1, 0).lerp(_camUpLocal, 0.72).normalize();
    }
    return { pos: outPos || _camPosLocal, look: outLook || _camLookLocal };
  }

  function getRealismStats() {
    return {
      normalMaps: bikePbrEnabled ? 5 : 0,
      roughnessMaps: bikePbrEnabled ? 5 : 0,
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
    plateText,
    chassisGroup,
    riderGroup,
    riderRig,
    frontWheel,
    rearWheel,
    cockpitGroup,
    contactAo,
    headlightRig,
    pbrSets: Object.values(pbr),
    updatePose,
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
