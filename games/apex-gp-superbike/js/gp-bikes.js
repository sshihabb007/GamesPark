import {
  THREE,
  createGaussianSobelPBR,
  createPhysicalAutoMaterial,
  createDetailedWheelAssembly,
  createPhotorealRiderRig,
  createVolumetricHeadlightRig,
  createGroundedContactAo,
} from '../../../js/three-realism-suite.js';

const HAS_DOM =
  typeof document !== 'undefined' && typeof document.createElement === 'function';

export const FACTORY_LIVERIES = Object.freeze([
  Object.freeze({
    id: 'mhs-07',
    name: 'MHS Racing',
    team: 'MHS Factory',
    plateNumber: '07',
    riderName: 'M. Shihab',
    shortCode: 'SHI',
    tagline: '#07 M. Shihab · MHS Factory Cyan-Red Prototype',
    primary: 0x06b6d4,
    secondary: 0xe11d48,
    accent: 0xf8fafc,
    rim: 0x38bdf8,
    suit: 0x0b1628,
    helmetPrimary: 0x06b6d4,
    helmetAccent: 0xe11d48,
    stats: Object.freeze({ speed: 96, accel: 94, aero: 95 }),
    perf: Object.freeze({ topSpeedMul: 1.0, accelMul: 1.0, cornerMul: 1.0 }),
  }),
  Object.freeze({
    id: 'rossa-93',
    name: 'Crimson Factory',
    team: 'Desmo Corse',
    plateNumber: '93',
    riderName: 'M. Shihab',
    shortCode: 'SHI',
    tagline: '#93 Desmo Red · V4 Straightline Rocket',
    primary: 0xdc2626,
    secondary: 0x111827,
    accent: 0xf8fafc,
    rim: 0xef4444,
    suit: 0x1c0b0e,
    helmetPrimary: 0xdc2626,
    helmetAccent: 0xf8fafc,
    stats: Object.freeze({ speed: 99, accel: 96, aero: 91 }),
    perf: Object.freeze({ topSpeedMul: 1.022, accelMul: 1.015, cornerMul: 0.985 }),
  }),
  Object.freeze({
    id: 'blu-46',
    name: 'Royal Blue GP',
    team: 'Cobalt Factory',
    plateNumber: '46',
    riderName: 'M. Shihab',
    shortCode: 'SHI',
    tagline: '#46 Cobalt Volt · Corner-Speed Precision',
    primary: 0x2563eb,
    secondary: 0xfacc15,
    accent: 0x0f172a,
    rim: 0xfacc15,
    suit: 0x0c1a38,
    helmetPrimary: 0xfacc15,
    helmetAccent: 0x2563eb,
    stats: Object.freeze({ speed: 93, accel: 95, aero: 98 }),
    perf: Object.freeze({ topSpeedMul: 0.988, accelMul: 1.008, cornerMul: 1.028 }),
  }),
  Object.freeze({
    id: 'verde-20',
    name: 'Emerald Pro',
    team: 'Apex Mint GP',
    plateNumber: '20',
    riderName: 'M. Shihab',
    shortCode: 'SHI',
    tagline: '#20 Apex Mint · Mid-Corner Agility',
    primary: 0x10b981,
    secondary: 0x0f172a,
    accent: 0xe2e8f0,
    rim: 0x34d399,
    suit: 0x091d17,
    helmetPrimary: 0x10b981,
    helmetAccent: 0xf8fafc,
    stats: Object.freeze({ speed: 94, accel: 97, aero: 96 }),
    perf: Object.freeze({ topSpeedMul: 0.992, accelMul: 1.02, cornerMul: 1.018 }),
  }),
  Object.freeze({
    id: 'arancio-88',
    name: 'Orange Factory',
    team: 'RC16 Aero',
    plateNumber: '88',
    riderName: 'M. Shihab',
    shortCode: 'SHI',
    tagline: '#88 RC16 Aero · Downforce Winglet Spec',
    primary: 0xf97316,
    secondary: 0x1e293b,
    accent: 0xfef3c7,
    rim: 0xfb923c,
    suit: 0x1c140e,
    helmetPrimary: 0xf97316,
    helmetAccent: 0x0f172a,
    stats: Object.freeze({ speed: 97, accel: 95, aero: 93 }),
    perf: Object.freeze({ topSpeedMul: 1.012, accelMul: 1.008, cornerMul: 0.996 }),
  }),
  Object.freeze({
    id: 'nero-01',
    name: 'Carbon Stealth',
    team: 'Titanium GP',
    plateNumber: '01',
    riderName: 'M. Shihab',
    shortCode: 'SHI',
    tagline: '#01 Titanium GP · Full Carbon Stealth',
    primary: 0x334155,
    secondary: 0xfbbf24,
    accent: 0xf8fafc,
    rim: 0xfbbf24,
    suit: 0x0f172a,
    helmetPrimary: 0x1e293b,
    helmetAccent: 0xfbbf24,
    stats: Object.freeze({ speed: 98, accel: 96, aero: 97 }),
    perf: Object.freeze({ topSpeedMul: 1.018, accelMul: 1.014, cornerMul: 1.014 }),
  }),
]);

export const AI_ROSTER = Object.freeze([
  Object.freeze({
    id: 'ai-73',
    number: '73',
    name: 'A. Marquez',
    shortCode: 'AMQ',
    team: 'Gresini GP',
    primary: 0x3b82f6,
    secondary: 0xef4444,
    accent: 0xf8fafc,
    rim: 0x60a5fa,
    suit: 0x101c36,
    helmetPrimary: 0x2563eb,
    helmetAccent: 0xef4444,
    skill: 0.994,
  }),
  Object.freeze({
    id: 'ai-46',
    number: '46',
    name: 'V. Rossi',
    shortCode: 'ROS',
    team: 'Monster Yamaha',
    primary: 0x1d4ed8,
    secondary: 0xfacc15,
    accent: 0x0f172a,
    rim: 0xfacc15,
    suit: 0x0f172a,
    helmetPrimary: 0xfacc15,
    helmetAccent: 0x1d4ed8,
    skill: 0.992,
  }),
  Object.freeze({
    id: 'ai-93',
    number: '93',
    name: 'M. Marquez',
    shortCode: 'MMQ',
    team: 'Repsol Honda',
    primary: 0xf97316,
    secondary: 0xdc2626,
    accent: 0xffffff,
    rim: 0xf97316,
    suit: 0x1f110b,
    helmetPrimary: 0xef4444,
    helmetAccent: 0xf97316,
    skill: 1.004,
  }),
  Object.freeze({
    id: 'ai-20',
    number: '20',
    name: 'F. Quartararo',
    shortCode: 'QUA',
    team: 'Petronas SRT',
    primary: 0x06b6d4,
    secondary: 0x0f172a,
    accent: 0x22d3ee,
    rim: 0x22d3ee,
    suit: 0x0a1c22,
    helmetPrimary: 0x14b8a6,
    helmetAccent: 0xf43f5e,
    skill: 0.998,
  }),
  Object.freeze({
    id: 'ai-4',
    number: '4',
    name: 'A. Dovizioso',
    shortCode: 'DOV',
    team: 'Ducati Team',
    primary: 0xdc2626,
    secondary: 0x111827,
    accent: 0xf8fafc,
    rim: 0xf8fafc,
    suit: 0x220c0c,
    helmetPrimary: 0xb91c1c,
    helmetAccent: 0xf8fafc,
    skill: 0.988,
  }),
  Object.freeze({
    id: 'ai-12',
    number: '12',
    name: 'M. Vinales',
    shortCode: 'VIN',
    team: 'Factory Yamaha',
    primary: 0x1e40af,
    secondary: 0x111827,
    accent: 0x38bdf8,
    rim: 0x38bdf8,
    suit: 0x0c152d,
    helmetPrimary: 0x60a5fa,
    helmetAccent: 0xef4444,
    skill: 0.981,
  }),
  Object.freeze({
    id: 'ai-42',
    number: '42',
    name: 'A. Rins',
    shortCode: 'RIN',
    team: 'Suzuki Ecstar',
    primary: 0x0284c7,
    secondary: 0x94a3b8,
    accent: 0x84cc16,
    rim: 0x84cc16,
    suit: 0x0a2030,
    helmetPrimary: 0x0ea5e9,
    helmetAccent: 0x84cc16,
    skill: 0.974,
  }),
  Object.freeze({
    id: 'ai-35',
    number: '35',
    name: 'C. Crutchlow',
    shortCode: 'CRU',
    team: 'LCR Castrol',
    primary: 0x16a34a,
    secondary: 0xef4444,
    accent: 0xffffff,
    rim: 0x22c55e,
    suit: 0x0d1f14,
    helmetPrimary: 0x22c55e,
    helmetAccent: 0xef4444,
    skill: 0.967,
  }),
  Object.freeze({
    id: 'ai-43',
    number: '43',
    name: 'J. Miller',
    shortCode: 'MIL',
    team: 'Pramac Ducati',
    primary: 0xe11d48,
    secondary: 0xf8fafc,
    accent: 0x1d4ed8,
    rim: 0xf43f5e,
    suit: 0x1e0e18,
    helmetPrimary: 0xf43f5e,
    helmetAccent: 0x3b82f6,
    skill: 0.96,
  }),
  Object.freeze({
    id: 'ai-9',
    number: '9',
    name: 'D. Petrucci',
    shortCode: 'PET',
    team: 'Mission Corse',
    primary: 0xb91c1c,
    secondary: 0x1f2937,
    accent: 0xfef2f2,
    rim: 0xef4444,
    suit: 0x1d0b0b,
    helmetPrimary: 0xdc2626,
    helmetAccent: 0xfacc15,
    skill: 0.953,
  }),
  Object.freeze({
    id: 'ai-21',
    number: '21',
    name: 'F. Morbidelli',
    shortCode: 'MOR',
    team: 'VR46 Petronas',
    primary: 0x0891b2,
    secondary: 0xfacc15,
    accent: 0x0f172a,
    rim: 0x22d3ee,
    suit: 0x0a1c22,
    helmetPrimary: 0x22d3ee,
    helmetAccent: 0xfacc15,
    skill: 0.946,
  }),
  Object.freeze({
    id: 'ai-36',
    number: '36',
    name: 'J. Mir',
    shortCode: 'MIR',
    team: 'Ecstar GP',
    primary: 0x0369a1,
    secondary: 0xe2e8f0,
    accent: 0xfacc15,
    rim: 0x38bdf8,
    suit: 0x0a1d2e,
    helmetPrimary: 0x38bdf8,
    helmetAccent: 0xfacc15,
    skill: 0.94,
  }),
  Object.freeze({
    id: 'ai-44',
    number: '44',
    name: 'P. Espargaro',
    shortCode: 'ESP',
    team: 'Red Bull KTM',
    primary: 0xea580c,
    secondary: 0x1e293b,
    accent: 0xfacc15,
    rim: 0xf97316,
    suit: 0x18131d,
    helmetPrimary: 0xf97316,
    helmetAccent: 0x1e3a8a,
    skill: 0.933,
  }),
  Object.freeze({
    id: 'ai-30',
    number: '30',
    name: 'T. Nakagami',
    shortCode: 'NAK',
    team: 'Idemitsu LCR',
    primary: 0xf8fafc,
    secondary: 0xdc2626,
    accent: 0x111827,
    rim: 0xef4444,
    suit: 0x1f1414,
    helmetPrimary: 0xf8fafc,
    helmetAccent: 0xdc2626,
    skill: 0.926,
  }),
  Object.freeze({
    id: 'ai-88',
    number: '88',
    name: 'M. Oliveira',
    shortCode: 'OLI',
    team: 'Tech3 KTM',
    primary: 0x2563eb,
    secondary: 0xf97316,
    accent: 0xe2e8f0,
    rim: 0xfb923c,
    suit: 0x0f1a33,
    helmetPrimary: 0xfb923c,
    helmetAccent: 0x2563eb,
    skill: 0.919,
  }),
]);

export function getLiveryById(id) {
  for (let i = 0; i < FACTORY_LIVERIES.length; i += 1) {
    if (FACTORY_LIVERIES[i].id === id) return FACTORY_LIVERIES[i];
  }
  return FACTORY_LIVERIES[0];
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function hexToCss(hex) {
  return `#${(hex >>> 0).toString(16).padStart(6, '0')}`;
}

function makeTransformMatrix({ pos = null, rot = null, scale = null, order = 'XYZ' } = {}) {
  const m = new THREE.Matrix4();
  const p = pos ? new THREE.Vector3(pos[0], pos[1], pos[2]) : new THREE.Vector3();
  const e = rot ? new THREE.Euler(rot[0], rot[1], rot[2], order) : new THREE.Euler();
  const q = new THREE.Quaternion().setFromEuler(e);
  const s = scale ? new THREE.Vector3(scale[0], scale[1], scale[2]) : new THREE.Vector3(1, 1, 1);
  return m.compose(p, q, s);
}

function mergeTransformedGeometries(entries) {
  const prepared = [];
  let totalVerts = 0;
  let totalIdx = 0;

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    if (!entry || !entry.geo || !entry.geo.attributes || !entry.geo.attributes.position) continue;
    const g = entry.geo.clone();
    const mat = entry.matrix || null;
    let flipWinding = false;
    if (mat) {
      flipWinding = mat.determinant() < 0;
      g.applyMatrix4(mat);
    }
    if (!g.attributes.normal) {
      g.computeVertexNormals();
    } else if (flipWinding) {
      const nAttr = g.attributes.normal;
      for (let v = 0; v < nAttr.count; v += 1) {
        nAttr.setXYZ(v, -nAttr.getX(v), -nAttr.getY(v), -nAttr.getZ(v));
      }
    }
    const vCount = g.attributes.position.count;
    const iCount = g.index ? g.index.count : vCount;
    prepared.push({ g, vCount, iCount, flipWinding });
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

  for (let k = 0; k < prepared.length; k += 1) {
    const { g, vCount, iCount, flipWinding } = prepared[k];
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;

    for (let v = 0; v < vCount; v += 1) {
      const p3 = (vOff + v) * 3;
      const u2 = (vOff + v) * 2;
      const px = pos.getX(v);
      const py = pos.getY(v);
      const pz = pos.getZ(v);
      positions[p3] = Number.isFinite(px) ? px : 0;
      positions[p3 + 1] = Number.isFinite(py) ? py : 0;
      positions[p3 + 2] = Number.isFinite(pz) ? pz : 0;

      if (norm) {
        const nx = norm.getX(v);
        const ny = norm.getY(v);
        const nz = norm.getZ(v);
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

      if (uv) {
        const ux = uv.getX(v);
        const uy = uv.getY(v);
        uvs[u2] = Number.isFinite(ux) ? ux : 0;
        uvs[u2 + 1] = Number.isFinite(uy) ? uy : 0;
      }
    }

    if (g.index) {
      const arr = g.index.array;
      if (flipWinding) {
        for (let j = 0; j + 2 < iCount; j += 3) {
          indices[iOff + j] = arr[j] + vOff;
          indices[iOff + j + 1] = arr[j + 2] + vOff;
          indices[iOff + j + 2] = arr[j + 1] + vOff;
        }
      } else {
        for (let j = 0; j < iCount; j += 1) {
          indices[iOff + j] = arr[j] + vOff;
        }
      }
    } else if (flipWinding) {
      for (let j = 0; j + 2 < iCount; j += 3) {
        indices[iOff + j] = vOff + j;
        indices[iOff + j + 1] = vOff + j + 2;
        indices[iOff + j + 2] = vOff + j + 1;
      }
    } else {
      for (let j = 0; j < iCount; j += 1) {
        indices[iOff + j] = vOff + j;
      }
    }

    vOff += vCount;
    iOff += iCount;
    g.dispose();
  }

  out.setIndex(new THREE.BufferAttribute(indices, 1));
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

function createNumberPlateTexture(numberStr, bgHex, fgHex, accentHex) {
  if (!HAS_DOM) {
    const data = new Uint8Array(16 * 16 * 4);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 240;
      data[i + 1] = 246;
      data[i + 2] = 252;
      data[i + 3] = 255;
    }
    const tex = new THREE.DataTexture(data, 16, 16, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = hexToCss(bgHex);
  ctx.fillRect(0, 0, 256, 192);
  ctx.fillStyle = hexToCss(accentHex);
  ctx.fillRect(0, 0, 256, 22);
  ctx.fillRect(0, 170, 256, 22);
  ctx.strokeStyle = 'rgba(255,255,255,0.72)';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 244, 180);
  ctx.font = 'italic 900 116px Impact, "Arial Black", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(6,10,18,0.82)';
  ctx.strokeText(String(numberStr || '07'), 128, 102);
  ctx.fillStyle = hexToCss(fgHex);
  ctx.fillText(String(numberStr || '07'), 128, 102);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createTftDashTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([14, 28, 42, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#050a14';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 120);
  const grad = ctx.createLinearGradient(14, 0, 242, 0);
  grad.addColorStop(0, '#22c55e');
  grad.addColorStop(0.55, '#eab308');
  grad.addColorStop(0.84, '#ef4444');
  grad.addColorStop(1, '#38bdf8');
  ctx.fillStyle = grad;
  ctx.fillRect(14, 14, 228, 20);
  for (let x = 26; x < 240; x += 14) {
    ctx.fillStyle = '#050a14';
    ctx.fillRect(x, 14, 3, 20);
  }
  ctx.fillStyle = '#38bdf8';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText('MHS #07', 16, 74);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText('TCS 2 · MAP A', 16, 106);
  ctx.fillStyle = '#fde047';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText('GP', 174, 96);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createRadiatorMeshTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([42, 46, 52, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b1f26';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#475569';
  for (let y = 0; y < 128; y += 6) {
    ctx.fillRect(0, y, 128, 2);
  }
  ctx.fillStyle = '#334155';
  for (let x = 0; x < 128; x += 12) {
    ctx.fillRect(x, 0, 2, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSculptedFairingGeo() {
  const geo = new THREE.BoxGeometry(0.135, 0.46, 0.96, 4, 6, 10);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    const zNorm = z / 0.48;
    const yNorm = y / 0.23;
    const noseTaper =
      zNorm < 0
        ? 1 - Math.pow(-zNorm, 1.75) * 0.48
        : 1 - Math.pow(zNorm, 1.55) * 0.36;
    const vertProfile = 1 - Math.pow(Math.abs(yNorm), 1.85) * 0.34;
    const bellyTuck = yNorm < 0 ? 1 + yNorm * 0.26 : 1;
    const gillRecess =
      zNorm > -0.1 && zNorm < 0.55 && Math.abs(yNorm) < 0.45
        ? -0.018 * Math.sin(((zNorm + 0.1) / 0.65) * Math.PI)
        : 0;
    const bulge = Math.cos(zNorm * 1.12) * Math.cos(yNorm * 1.08) * 0.052 + gillRecess;
    x = x * noseTaper * vertProfile * bellyTuck + Math.sign(x || 1) * bulge;
    y = y * (0.76 + 0.26 * Math.cos(zNorm * 1.2));
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createSculptedNoseGeo() {
  const geo = new THREE.ConeGeometry(0.215, 0.62, 22, 6);
  geo.rotateX(-Math.PI * 0.5);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    const tipT = clamp((-z + 0.31) / 0.62, 0, 1);
    x *= 1.08 - tipT * 0.16;
    y *= 0.88;
    if (y > 0) y += Math.sin(tipT * Math.PI) * 0.032;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createSculptedTankGeo() {
  const geo = new THREE.SphereGeometry(0.245, 22, 16);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    x *= 0.96;
    y *= 0.72;
    z *= 1.54;
    const rearCut = z > 0.06 ? (z - 0.06) / 0.32 : 0;
    const kneeScallop =
      rearCut > 0 && Math.abs(x) > 0.11
        ? Math.min(1, rearCut) * (Math.abs(x) - 0.11) * 0.55
        : 0;
    x -= Math.sign(x) * kneeScallop;
    if (y < -0.06) y = -0.06 + (y + 0.06) * 0.45;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createSculptedTailGeo() {
  const geo = new THREE.BoxGeometry(0.28, 0.19, 0.80, 6, 4, 12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    const zT = clamp((z + 0.40) / 0.80, 0, 1);
    const taperX = 1 - Math.pow(zT, 1.15) * 0.72;
    const taperY = 1 - Math.pow(zT, 1.1) * 0.56;
    const archY = Math.sin(zT * Math.PI) * 0.044 + zT * 0.125;
    const xNorm = clamp(Math.abs(x) / 0.14, 0, 1);
    const crown = (1 - xNorm * xNorm) * 0.034;
    const sideChannel =
      zT > 0.25 && zT < 0.85 && Math.abs(y) < 0.055
        ? -0.016 * Math.sin(((zT - 0.25) / 0.60) * Math.PI) * Math.sign(x || 1)
        : 0;
    const underTuck = y < 0 ? 1 - zT * 0.24 : 1;
    x = x * taperX * underTuck + sideChannel;
    y = y * taperY + archY + (y > 0 ? crown : 0);
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createSculptedBellyGeo() {
  const geo = new THREE.BoxGeometry(0.33, 0.2, 0.98, 4, 3, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const zNorm = z / 0.49;
    const yT = (y + 0.1) / 0.2;
    const keelTaper = (0.56 + yT * 0.46) * (1 - Math.pow(Math.abs(zNorm), 1.75) * 0.38);
    const chinLift = zNorm < -0.32 ? (-zNorm - 0.32) * 0.135 : 0;
    pos.setXYZ(i, x * keelTaper, y + chinLift, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createAirfoilWingGeo(span, chord, thick) {
  const geo = new THREE.BoxGeometry(span, thick, chord, 6, 2, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const sT = clamp((x + span * 0.5) / span, 0, 1);
    const cT = (z + chord * 0.5) / chord;
    const camber = Math.sin(cT * Math.PI) * thick * 0.65;
    const taper = 1 - Math.pow(sT, 1.5) * 0.24;
    z *= taper;
    z += sT * chord * 0.38;
    y = y * (0.45 + 0.55 * Math.sin(cT * Math.PI)) + camber;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createBikeMaterialLibrary(qualityTier = 'high') {
  const texSize = qualityTier === 'eco' ? 128 : 256;
  const clearcoatPbr = createGaussianSobelPBR({
    preset: 'clearcoat-paint',
    size: texSize,
    repeatX: 2,
    repeatY: 2,
    anisotropy: 8,
    seed: 701,
  });
  const carbonPbr = createGaussianSobelPBR({
    preset: 'carbon-weave',
    size: texSize,
    repeatX: 4,
    repeatY: 4,
    anisotropy: 8,
    seed: 709,
  });
  const slickPbr = createGaussianSobelPBR({
    preset: 'rubber-slick',
    size: texSize,
    repeatX: 3,
    repeatY: 6,
    anisotropy: 8,
    seed: 719,
  });
  const chromePbr = createGaussianSobelPBR({
    preset: 'chrome-metal',
    size: texSize,
    repeatX: 2,
    repeatY: 2,
    anisotropy: 8,
    seed: 727,
  });

  const parts = {
    forkTube: new THREE.CylinderGeometry(0.025, 0.023, 0.54, 12),
    forkLower: new THREE.CylinderGeometry(0.019, 0.018, 0.30, 12),
    tripleClamp: new THREE.BoxGeometry(0.24, 0.028, 0.09),
    mudguard: new THREE.CylinderGeometry(
      0.328,
      0.328,
      0.145,
      16,
      1,
      true,
      -Math.PI * 0.36,
      Math.PI * 0.64
    ),
    rearHugger: new THREE.CylinderGeometry(
      0.348,
      0.348,
      0.19,
      14,
      1,
      true,
      -Math.PI * 0.24,
      Math.PI * 0.44
    ),
    noseCone: createSculptedNoseGeo(),
    ramIntake: new THREE.BoxGeometry(0.14, 0.055, 0.09),
    windscreen: new THREE.SphereGeometry(0.21, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
    sideFairing: createSculptedFairingGeo(),
    sideStripe: new THREE.BoxGeometry(0.018, 0.082, 0.72),
    bellyPan: createSculptedBellyGeo(),
    tank: createSculptedTankGeo(),
    tankStripe: new THREE.BoxGeometry(0.105, 0.036, 0.56),
    fuelCap: new THREE.CylinderGeometry(0.044, 0.046, 0.016, 14),
    tailUnit: createSculptedTailGeo(),
    tailAccent: new THREE.BoxGeometry(0.115, 0.024, 0.44),
    tailFin: new THREE.BoxGeometry(0.014, 0.055, 0.14),
    seatPad: new THREE.BoxGeometry(0.23, 0.052, 0.40),
    seatStop: new THREE.BoxGeometry(0.21, 0.075, 0.065),
    frameSpar: new THREE.BoxGeometry(0.054, 0.115, 0.86),
    subframeRail: new THREE.CylinderGeometry(0.014, 0.014, 0.64, 8),
    swingarm: new THREE.BoxGeometry(0.052, 0.096, 0.66),
    swingarmBrace: new THREE.BoxGeometry(0.036, 0.052, 0.48),
    aeroSpoon: new THREE.BoxGeometry(0.15, 0.016, 0.14),
    engineBlock: new THREE.BoxGeometry(0.30, 0.30, 0.42),
    clutchCover: new THREE.CylinderGeometry(0.088, 0.092, 0.045, 16),
    radiatorCore: new THREE.BoxGeometry(0.30, 0.28, 0.045),
    headerPipe: new THREE.CylinderGeometry(0.022, 0.024, 0.56, 10),
    exhaustPipe: new THREE.CylinderGeometry(0.054, 0.028, 0.50, 16),
    exhaustHeatBand: new THREE.CylinderGeometry(0.055, 0.052, 0.075, 16),
    exhaustTip: new THREE.CylinderGeometry(0.052, 0.056, 0.105, 16),
    exhaustBore: new THREE.CylinderGeometry(0.038, 0.038, 0.045, 12),
    wingletUpper: createAirfoilWingGeo(0.24, 0.135, 0.020),
    wingletLower: createAirfoilWingGeo(0.20, 0.115, 0.018),
    wingletEnd: new THREE.BoxGeometry(0.016, 0.095, 0.125),
    sidePodWing: new THREE.BoxGeometry(0.055, 0.022, 0.28),
    clipOn: new THREE.CylinderGeometry(0.014, 0.014, 0.25, 10),
    grip: new THREE.CylinderGeometry(0.019, 0.019, 0.11, 10),
    leverGuard: new THREE.BoxGeometry(0.055, 0.012, 0.095),
    dashBox: new THREE.BoxGeometry(0.165, 0.088, 0.032),
    drlBar: new THREE.BoxGeometry(0.19, 0.026, 0.048),
    tailLight: new THREE.BoxGeometry(0.058, 0.088, 0.028),
    numberPlate: new THREE.PlaneGeometry(0.21, 0.15),
    rearSprocket: new THREE.CylinderGeometry(0.118, 0.118, 0.012, 18),
    chainRun: new THREE.BoxGeometry(0.016, 0.026, 0.58),
    rearsetPeg: new THREE.CylinderGeometry(0.012, 0.012, 0.095, 8),
    flameCone: new THREE.ConeGeometry(0.038, 0.26, 8),
    rimStripeFront: new THREE.TorusGeometry(0.194, 0.0085, 6, 26),
    rimStripeRear: new THREE.TorusGeometry(0.206, 0.0095, 6, 26),
  };

  parts.mudguard.rotateZ(Math.PI * 0.5);
  parts.rearHugger.rotateZ(Math.PI * 0.5);
  parts.clutchCover.rotateZ(Math.PI * 0.5);
  parts.rearSprocket.rotateZ(Math.PI * 0.5);
  parts.exhaustPipe.rotateX(Math.PI * 0.5);
  parts.exhaustHeatBand.rotateX(Math.PI * 0.5);
  parts.exhaustTip.rotateX(Math.PI * 0.5);
  parts.exhaustBore.rotateX(Math.PI * 0.5);
  parts.headerPipe.rotateX(Math.PI * 0.5);
  parts.clipOn.rotateZ(Math.PI * 0.5);
  parts.grip.rotateZ(Math.PI * 0.5);
  parts.rearsetPeg.rotateZ(Math.PI * 0.5);
  parts.subframeRail.rotateX(Math.PI * 0.5);
  parts.rimStripeFront.rotateY(Math.PI * 0.5);
  parts.rimStripeRear.rotateY(Math.PI * 0.5);

  const batchedGeo = {
    chassisPaint: mergeTransformedGeometries([
      { geo: parts.noseCone, matrix: makeTransformMatrix({ pos: [0, 0.825, -0.83] }) },
      { geo: parts.sideFairing, matrix: makeTransformMatrix({ pos: [-0.172, 0.62, -0.34], rot: [0, 0.06, 0.14] }) },
      { geo: parts.sideFairing, matrix: makeTransformMatrix({ pos: [0.172, 0.62, -0.34], rot: [0, -0.06, -0.14] }) },
      { geo: parts.tank, matrix: makeTransformMatrix({ pos: [0, 0.875, -0.16] }) },
      { geo: parts.tailUnit, matrix: makeTransformMatrix({ pos: [0, 0.885, 0.66] }) },
    ]),
    chassisSecondary: mergeTransformedGeometries([
      { geo: parts.sideStripe, matrix: makeTransformMatrix({ pos: [-0.232, 0.675, -0.34], rot: [0, 0, 0.14] }) },
      { geo: parts.sideStripe, matrix: makeTransformMatrix({ pos: [0.232, 0.675, -0.34], rot: [0, 0, -0.14] }) },
      { geo: parts.bellyPan, matrix: makeTransformMatrix({ pos: [0, 0.305, -0.18] }) },
      { geo: parts.wingletLower, matrix: makeTransformMatrix({ pos: [-0.228, 0.702, -0.755], rot: [0, 0, 0.09], scale: [-1, 1, 1] }) },
      { geo: parts.wingletLower, matrix: makeTransformMatrix({ pos: [0.228, 0.702, -0.755], rot: [0, 0, -0.09], scale: [1, 1, 1] }) },
    ]),
    chassisAccent: mergeTransformedGeometries([
      { geo: parts.tankStripe, matrix: makeTransformMatrix({ pos: [0, 1.035, -0.17] }) },
    ]),
    chassisCarbon: mergeTransformedGeometries([
      { geo: parts.wingletUpper, matrix: makeTransformMatrix({ pos: [-0.255, 0.798, -0.82], rot: [0, -0.14, 0.16], scale: [-1, 1, 1] }) },
      { geo: parts.wingletUpper, matrix: makeTransformMatrix({ pos: [0.255, 0.798, -0.82], rot: [0, 0.14, -0.16], scale: [1, 1, 1] }) },
      { geo: parts.wingletEnd, matrix: makeTransformMatrix({ pos: [-0.365, 0.754, -0.798] }) },
      { geo: parts.wingletEnd, matrix: makeTransformMatrix({ pos: [0.365, 0.754, -0.798] }) },
      { geo: parts.sidePodWing, matrix: makeTransformMatrix({ pos: [-0.235, 0.59, -0.52], rot: [0, 0, 0.22] }) },
      { geo: parts.sidePodWing, matrix: makeTransformMatrix({ pos: [0.235, 0.59, -0.52], rot: [0, 0, -0.22] }) },
      { geo: parts.clutchCover, matrix: makeTransformMatrix({ pos: [0.165, 0.42, -0.06] }) },
      { geo: parts.seatPad, matrix: makeTransformMatrix({ pos: [0, 0.79, 0.25] }) },
      { geo: parts.seatStop, matrix: makeTransformMatrix({ pos: [0, 0.84, 0.45], rot: [-0.24, 0, 0] }) },
      { geo: parts.tailAccent, matrix: makeTransformMatrix({ pos: [0, 1.03, 0.68], rot: [0.18, 0, 0] }) },
      { geo: parts.tailFin, matrix: makeTransformMatrix({ pos: [-0.068, 1.06, 0.76], rot: [0, 0, 0.16] }) },
      { geo: parts.tailFin, matrix: makeTransformMatrix({ pos: [0.068, 1.06, 0.76], rot: [0, 0, -0.16] }) },
    ]),
    chassisAlloy: mergeTransformedGeometries([
      { geo: parts.frameSpar, matrix: makeTransformMatrix({ pos: [-0.138, 0.70, -0.08], rot: [0.18, 0, 0] }) },
      { geo: parts.frameSpar, matrix: makeTransformMatrix({ pos: [0.138, 0.70, -0.08], rot: [0.18, 0, 0] }) },
      { geo: parts.subframeRail, matrix: makeTransformMatrix({ pos: [-0.11, 0.79, 0.44], rot: [-0.28, 0, 0] }) },
      { geo: parts.subframeRail, matrix: makeTransformMatrix({ pos: [0.11, 0.79, 0.44], rot: [-0.28, 0, 0] }) },
      { geo: parts.rearsetPeg, matrix: makeTransformMatrix({ pos: [-0.21, 0.43, 0.22] }) },
      { geo: parts.rearsetPeg, matrix: makeTransformMatrix({ pos: [0.21, 0.43, 0.22] }) },
      { geo: parts.fuelCap, matrix: makeTransformMatrix({ pos: [0, 1.052, -0.22] }) },
    ]),
    chassisEngine: mergeTransformedGeometries([
      { geo: parts.engineBlock, matrix: makeTransformMatrix({ pos: [0, 0.48, -0.13] }) },
    ]),
    chassisRadiator: mergeTransformedGeometries([
      { geo: parts.radiatorCore, matrix: makeTransformMatrix({ pos: [0, 0.52, -0.44], rot: [0.28, 0, 0] }) },
    ]),
    chassisExhaustMid: mergeTransformedGeometries([
      { geo: parts.headerPipe, matrix: makeTransformMatrix({ pos: [-0.11, 0.34, -0.22], rot: [0.22, 0, 0] }) },
      { geo: parts.headerPipe, matrix: makeTransformMatrix({ pos: [0.11, 0.34, -0.22], rot: [0.22, 0, 0] }) },
      { geo: parts.exhaustPipe, matrix: makeTransformMatrix({ pos: [-0.125, 0.665, 0.65], rot: [-0.32, -0.10, 0] }) },
      { geo: parts.exhaustPipe, matrix: makeTransformMatrix({ pos: [0.125, 0.665, 0.65], rot: [-0.32, 0.10, 0] }) },
      { geo: parts.exhaustHeatBand, matrix: makeTransformMatrix({ pos: [-0.144, 0.72, 0.82], rot: [-0.32, -0.10, 0] }) },
      { geo: parts.exhaustHeatBand, matrix: makeTransformMatrix({ pos: [0.144, 0.72, 0.82], rot: [-0.32, 0.10, 0] }) },
    ]),
    chassisExhaustBlue: mergeTransformedGeometries([
      { geo: parts.exhaustTip, matrix: makeTransformMatrix({ pos: [-0.154, 0.752, 0.90], rot: [-0.32, -0.10, 0] }) },
      { geo: parts.exhaustTip, matrix: makeTransformMatrix({ pos: [0.154, 0.752, 0.90], rot: [-0.32, 0.10, 0] }) },
    ]),
    chassisDarkCore: mergeTransformedGeometries([
      { geo: parts.ramIntake, matrix: makeTransformMatrix({ pos: [0, 0.785, -1.07] }) },
      { geo: parts.exhaustBore, matrix: makeTransformMatrix({ pos: [-0.16, 0.77, 0.945], rot: [-0.32, 0, 0] }) },
      { geo: parts.exhaustBore, matrix: makeTransformMatrix({ pos: [0.16, 0.77, 0.945], rot: [-0.32, 0, 0] }) },
    ]),
    chassisPlates: mergeTransformedGeometries([
      { geo: parts.numberPlate, matrix: makeTransformMatrix({ pos: [0, 0.895, -0.975], rot: [-0.58, Math.PI, 0], scale: [0.82, 0.78, 1], order: 'YXZ' }) },
      { geo: parts.numberPlate, matrix: makeTransformMatrix({ pos: [-0.244, 0.62, -0.42], rot: [0, -Math.PI * 0.5 + 0.08, 0], scale: [0.68, 0.64, 1] }) },
      { geo: parts.numberPlate, matrix: makeTransformMatrix({ pos: [0.244, 0.62, -0.42], rot: [0, Math.PI * 0.5 - 0.08, 0], scale: [0.68, 0.64, 1] }) },
      { geo: parts.numberPlate, matrix: makeTransformMatrix({ pos: [0, 1.08, 0.84], rot: [-0.52, 0, 0], scale: [0.78, 0.74, 1] }) },
    ]),
    chassisWindscreen: mergeTransformedGeometries([
      { geo: parts.windscreen, matrix: makeTransformMatrix({ pos: [0, 0.925, -0.68], rot: [-0.46, 0, 0], scale: [0.92, 1.08, 1.68] }) },
    ]),
    chassisDrl: mergeTransformedGeometries([
      { geo: parts.drlBar, matrix: makeTransformMatrix({ pos: [0, 0.822, -1.11] }) },
    ]),
    chassisTailLight: mergeTransformedGeometries([
      { geo: parts.tailLight, matrix: makeTransformMatrix({ pos: [0, 1.03, 1.05], scale: [0.75, 0.85, 1] }) },
    ]),
    chassisFlames: mergeTransformedGeometries([
      { geo: parts.flameCone, matrix: makeTransformMatrix({ pos: [-0.164, 0.798, 1.05], rot: [Math.PI * 0.5 - 0.32, 0, 0] }) },
      { geo: parts.flameCone, matrix: makeTransformMatrix({ pos: [0.164, 0.798, 1.05], rot: [Math.PI * 0.5 - 0.32, 0, 0] }) },
    ]),
    steerForkGold: mergeTransformedGeometries([
      { geo: parts.forkTube, matrix: makeTransformMatrix({ pos: [-0.102, -0.21, 0] }) },
      { geo: parts.forkTube, matrix: makeTransformMatrix({ pos: [0.102, -0.21, 0] }) },
    ]),
    steerAlloy: mergeTransformedGeometries([
      { geo: parts.tripleClamp, matrix: makeTransformMatrix({ pos: [0, 0.045, 0] }) },
      { geo: parts.tripleClamp, matrix: makeTransformMatrix({ pos: [0, -0.115, 0] }) },
      { geo: parts.clipOn, matrix: makeTransformMatrix({ pos: [-0.185, 0.03, 0.042], rot: [0, 0.24, 0.16] }) },
      { geo: parts.clipOn, matrix: makeTransformMatrix({ pos: [0.185, 0.03, 0.042], rot: [0, -0.24, -0.16] }) },
    ]),
    steerGrips: mergeTransformedGeometries([
      { geo: parts.grip, matrix: makeTransformMatrix({ pos: [-0.245, 0.014, 0.056], rot: [0, 0.24, 0.16] }) },
      { geo: parts.grip, matrix: makeTransformMatrix({ pos: [0.245, 0.014, 0.056], rot: [0, -0.24, -0.16] }) },
      { geo: parts.leverGuard, matrix: makeTransformMatrix({ pos: [0.285, 0.012, 0.012] }) },
    ]),
    steerDash: mergeTransformedGeometries([
      { geo: parts.dashBox, matrix: makeTransformMatrix({ pos: [0, 0.088, -0.058], rot: [-0.58, 0, 0] }) },
    ]),
    sliderStanchions: mergeTransformedGeometries([
      { geo: parts.forkLower, matrix: makeTransformMatrix({ pos: [-0.102, 0.07, 0] }) },
      { geo: parts.forkLower, matrix: makeTransformMatrix({ pos: [0.102, 0.07, 0] }) },
    ]),
    sliderMudguard: mergeTransformedGeometries([
      { geo: parts.mudguard, matrix: makeTransformMatrix({ pos: [0, 0.015, 0] }) },
    ]),
    swingCarbon: mergeTransformedGeometries([
      { geo: parts.swingarm, matrix: makeTransformMatrix({ pos: [-0.122, -0.06, 0.31] }) },
      { geo: parts.swingarm, matrix: makeTransformMatrix({ pos: [0.122, -0.06, 0.31] }) },
      { geo: parts.swingarmBrace, matrix: makeTransformMatrix({ pos: [-0.122, -0.125, 0.26], rot: [0.12, 0, 0] }) },
      { geo: parts.swingarmBrace, matrix: makeTransformMatrix({ pos: [0.122, -0.125, 0.26], rot: [0.12, 0, 0] }) },
      { geo: parts.aeroSpoon, matrix: makeTransformMatrix({ pos: [0, -0.18, 0.26], rot: [0.14, 0, 0] }) },
      { geo: parts.chainRun, matrix: makeTransformMatrix({ pos: [-0.118, -0.075, 0.30] }) },
      { geo: parts.rearHugger, matrix: makeTransformMatrix({ pos: [0, -0.11, 0.60] }) },
    ]),
    frontRimStripes: mergeTransformedGeometries([
      { geo: parts.rimStripeFront, matrix: makeTransformMatrix({ pos: [-0.052, 0, 0] }) },
      { geo: parts.rimStripeFront, matrix: makeTransformMatrix({ pos: [0.052, 0, 0] }) },
    ]),
    rearRimStripes: mergeTransformedGeometries([
      { geo: parts.rimStripeRear, matrix: makeTransformMatrix({ pos: [-0.074, 0, 0] }) },
      { geo: parts.rimStripeRear, matrix: makeTransformMatrix({ pos: [0.074, 0, 0] }) },
    ]),
    rearSprocket: parts.rearSprocket.clone(),
  };

  const steerRootMat = makeTransformMatrix({ pos: [0, 0.78, -0.58], rot: [0.38, 0, 0] });
  const sliderRootMat = steerRootMat.clone().multiply(makeTransformMatrix({ pos: [0, -0.51, 0] }));
  const swingRootMat = makeTransformMatrix({ pos: [0, 0.44, 0.14] });

  batchedGeo.aiMetal = mergeTransformedGeometries([
    { geo: batchedGeo.chassisAlloy },
    { geo: batchedGeo.chassisExhaustMid },
    { geo: batchedGeo.steerForkGold, matrix: steerRootMat },
    { geo: batchedGeo.steerAlloy, matrix: steerRootMat },
    { geo: batchedGeo.sliderStanchions, matrix: sliderRootMat },
  ]);
  batchedGeo.aiCarbon = mergeTransformedGeometries([
    { geo: batchedGeo.chassisCarbon },
    { geo: batchedGeo.chassisDarkCore },
    { geo: batchedGeo.steerGrips, matrix: steerRootMat },
    { geo: batchedGeo.sliderMudguard, matrix: sliderRootMat },
    { geo: batchedGeo.swingCarbon, matrix: swingRootMat },
  ]);

  for (const g of Object.values(parts)) {
    g.dispose();
  }

  const dashTex = createTftDashTexture();
  const radiatorTex = createRadiatorMeshTexture();

  const sharedMats = {
    carbon: createPhysicalAutoMaterial({
      kind: 'carbon',
      color: 0x6c7582,
      normalScale: new THREE.Vector2(0.92, 0.92),
      roughness: 0.34,
      metalness: 0.28,
      clearcoat: 0.64,
      clearcoatRoughness: 0.15,
      envMapIntensity: 1.45,
    }),
    alloy: createPhysicalAutoMaterial({
      kind: 'chrome',
      color: 0xd0d8e2,
      roughness: 0.20,
      metalness: 0.92,
      clearcoat: 0.42,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.65,
    }),
    forkGold: createPhysicalAutoMaterial({
      kind: 'chrome',
      color: 0xe6b21f,
      roughness: 0.17,
      metalness: 0.94,
      clearcoat: 0.55,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.75,
    }),
    stanchionChrome: createPhysicalAutoMaterial({
      kind: 'chrome',
      color: 0xf1f5f9,
      roughness: 0.09,
      metalness: 0.98,
      clearcoat: 0.65,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.95,
    }),
    titaniumExhaust: createPhysicalAutoMaterial({
      kind: 'chrome',
      color: 0x7b808a,
      roughness: 0.22,
      metalness: 0.91,
      clearcoat: 0.38,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.6,
    }),
    exhaustHeatBlue: createPhysicalAutoMaterial({
      kind: 'chrome',
      color: 0x3b5998,
      roughness: 0.16,
      metalness: 0.95,
      clearcoat: 0.58,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.85,
    }),
    exhaustCoreDark: new THREE.MeshBasicMaterial({ color: 0x07090e }),
    engineCasing: createPhysicalAutoMaterial({
      kind: 'chrome',
      color: 0x3c434f,
      roughness: 0.36,
      metalness: 0.78,
      clearcoat: 0.18,
      envMapIntensity: 1.15,
    }),
    radiator: new THREE.MeshStandardMaterial({
      map: radiatorTex,
      roughness: 0.52,
      metalness: 0.72,
    }),
    windscreen: createPhysicalAutoMaterial({
      kind: 'glass',
      color: 0x6ea4d4,
      roughness: 0.03,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      ior: 1.52,
      opacity: 0.22,
      envMapIntensity: 1.55,
      side: THREE.FrontSide,
    }),
    dash: new THREE.MeshBasicMaterial({ map: dashTex }),
    drl: new THREE.MeshStandardMaterial({
      color: 0xf8fdff,
      emissive: 0xd8f5ff,
      emissiveIntensity: 2.1,
      roughness: 0.1,
    }),
  };

  const pbrBackup = new Map();
  for (const [k, m] of Object.entries(sharedMats)) {
    if (m.normalMap || m.roughnessMap) {
      pbrBackup.set(k, {
        normalMap: m.normalMap || null,
        roughnessMap: m.roughnessMap || null,
        metalnessMap: m.metalnessMap || null,
      });
    }
  }

  const plateTexCache = new Map();
  function getPlateTexture(numStr, bgHex, fgHex, accentHex) {
    const key = `${numStr}_${bgHex}_${fgHex}_${accentHex}`;
    let tex = plateTexCache.get(key);
    if (!tex) {
      tex = createNumberPlateTexture(numStr, bgHex, fgHex, accentHex);
      plateTexCache.set(key, tex);
    }
    return tex;
  }

  function setPbrEnabled(on) {
    const enabled = Boolean(on);
    for (const [k, orig] of pbrBackup.entries()) {
      const m = sharedMats[k];
      if (!m) continue;
      m.normalMap = enabled ? orig.normalMap : null;
      m.roughnessMap = enabled ? orig.roughnessMap : null;
      if ('metalnessMap' in m && orig.metalnessMap) {
        m.metalnessMap = enabled ? orig.metalnessMap : null;
      }
      m.needsUpdate = true;
    }
  }

  function dispose() {
    clearcoatPbr.dispose();
    carbonPbr.dispose();
    slickPbr.dispose();
    chromePbr.dispose();
    dashTex.dispose();
    radiatorTex.dispose();
    for (const tex of plateTexCache.values()) {
      tex.dispose();
    }
    plateTexCache.clear();
    for (const g of Object.values(batchedGeo)) {
      g.dispose();
    }
    for (const m of Object.values(sharedMats)) {
      m.dispose();
    }
  }

  return {
    clearcoatPbr,
    carbonPbr,
    slickPbr,
    chromePbr,
    pbrSets: [clearcoatPbr, carbonPbr, slickPbr, chromePbr],
    sharedGeo: batchedGeo,
    sharedMats,
    getPlateTexture,
    setPbrEnabled,
    dispose,
  };
}

function optimizeWheelAssembly(wheel, { isFront, rimStripeGeo, rimStripeMat, rearSprocketGeo }) {
  const extraGeos = [];
  const barrelChild = wheel.spinGroup.getObjectByName('wheel-barrel');
  if (barrelChild && barrelChild.isMesh && wheel.rimMesh) {
    const mergedRimGeo = mergeTransformedGeometries([
      { geo: wheel.rimMesh.geometry },
      { geo: barrelChild.geometry },
    ]);
    wheel.rimMesh.geometry.dispose();
    wheel.rimMesh.geometry = mergedRimGeo;
    wheel.spinGroup.remove(barrelChild);
    barrelChild.geometry.dispose();
    barrelChild.material.dispose();
  }
  if (wheel.rimMesh) {
    wheel.rimMesh.castShadow = false;
  }
  if (isFront && wheel.rotorMesh) {
    const rx = wheel.rotorMesh.position.x;
    const dualRotorGeo = mergeTransformedGeometries([
      { geo: wheel.rotorMesh.geometry, matrix: makeTransformMatrix({ pos: [rx, 0, 0] }) },
      { geo: wheel.rotorMesh.geometry, matrix: makeTransformMatrix({ pos: [-rx, 0, 0] }) },
    ]);
    wheel.rotorMesh.geometry.dispose();
    wheel.rotorMesh.geometry = dualRotorGeo;
    wheel.rotorMesh.position.set(0, 0, 0);
  }
  if (isFront && wheel.caliperMesh) {
    const dualCalGeo = mergeTransformedGeometries([
      { geo: wheel.caliperMesh.geometry, matrix: makeTransformMatrix({ rot: [Math.PI, 0, 0] }) },
      { geo: wheel.caliperMesh.geometry, matrix: makeTransformMatrix({ rot: [Math.PI, 0, 0], scale: [-1, 1, 1] }) },
    ]);
    wheel.caliperMesh.geometry.dispose();
    wheel.caliperMesh.geometry = dualCalGeo;
    wheel.caliperMesh.rotation.set(0, 0, 0);
  }
  if (!isFront && wheel.rotorMesh && rearSprocketGeo) {
    const rx = wheel.rotorMesh.position.x;
    const rotorAndSprocket = mergeTransformedGeometries([
      { geo: wheel.rotorMesh.geometry, matrix: makeTransformMatrix({ pos: [rx, 0, 0] }) },
      { geo: rearSprocketGeo, matrix: makeTransformMatrix({ pos: [-0.088, 0, 0] }) },
    ]);
    wheel.rotorMesh.geometry.dispose();
    wheel.rotorMesh.geometry = rotorAndSprocket;
    wheel.rotorMesh.position.set(0, 0, 0);
  }
  if (!isFront && wheel.caliperMesh) {
    wheel.caliperMesh.rotation.x = Math.PI * 0.85;
  }
  const stripesMesh = new THREE.Mesh(rimStripeGeo, rimStripeMat);
  wheel.spinGroup.add(stripesMesh);
  wheel.stripesMesh = stripesMesh;
  return extraGeos;
}

export function createSuperbikeRig({
  lib,
  livery = FACTORY_LIVERIES[0],
  plateNumber = null,
  isPlayer = false,
  withHeadlight = false,
  castShadows = true,
} = {}) {
  const matLib = lib || createBikeMaterialLibrary('high');
  const ownsLib = !lib;
  const g = matLib.sharedGeo;
  const sm = matLib.sharedMats;

  const paintMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: livery.primary,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    metalness: 0.56,
    roughness: 0.22,
    envMapIntensity: 1.58,
  });

  const secondaryMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: livery.secondary,
    clearcoat: 0.94,
    clearcoatRoughness: 0.08,
    metalness: 0.48,
    roughness: 0.25,
    envMapIntensity: 1.42,
  });

  const accentMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: livery.accent,
    clearcoat: 0.85,
    clearcoatRoughness: 0.10,
    metalness: 0.36,
    roughness: 0.28,
    envMapIntensity: 1.25,
  });

  const rimStripeMat = new THREE.MeshStandardMaterial({
    color: livery.rim || livery.primary,
    emissive: livery.rim || livery.primary,
    emissiveIntensity: 0.42,
    roughness: 0.24,
    metalness: 0.65,
  });

  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    emissive: 0xff1e42,
    emissiveIntensity: 0.4,
    roughness: 0.16,
  });

  const exhaustGlowMat = new THREE.MeshBasicMaterial({
    color: 0x60d5ff,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const initialPlate = plateNumber || livery.plateNumber || livery.number || '07';
  const plateMat = new THREE.MeshBasicMaterial({
    map: matLib.getPlateTexture(initialPlate, livery.accent, 0x0b1120, livery.secondary),
  });

  const origPaintNormal = paintMat.normalMap;
  const origPaintRough = paintMat.roughnessMap;
  const origSecNormal = secondaryMat.normalMap;
  const origSecRough = secondaryMat.roughnessMap;

  const root = new THREE.Group();
  root.name = `superbike-${initialPlate}`;

  const contactAo = createGroundedContactAo({
    motorcycle: true,
    wheels: 2,
    width: 0.96,
    length: 2.36,
    wheelBase: 1.48,
    tireWidth: 0.28,
    tireLength: 0.72,
    opacity: 0.88,
    tireOpacity: 0.94,
    groundOffset: 0.032,
    centerZ: 0,
  });
  root.add(contactAo.group);

  const leanPivot = new THREE.Group();
  leanPivot.position.set(0, 0.015, 0);
  root.add(leanPivot);

  const chassisGroup = new THREE.Group();
  leanPivot.add(chassisGroup);

  const shadowCasters = [];
  function markPrimaryShadow(mesh) {
    if (!mesh) return mesh;
    shadowCasters.push(mesh);
    mesh.castShadow = Boolean(castShadows);
    mesh.receiveShadow = true;
    return mesh;
  }

  const rimBaseColor = 0x1d232d;
  const frontWheel = createDetailedWheelAssembly({
    radius: 0.308,
    width: 0.132,
    spokes: 7,
    tireStyle: 'slick',
    rimColor: rimBaseColor,
    caliperColor: 0xd99b18,
    hasRotor: true,
    side: 'left',
  });
  optimizeWheelAssembly(frontWheel, {
    isFront: true,
    rimStripeGeo: g.frontRimStripes,
    rimStripeMat,
    rearSprocketGeo: null,
  });
  markPrimaryShadow(frontWheel.tireMesh);

  let frontRotorMat = null;
  if (frontWheel.rotorMesh) {
    frontRotorMat = frontWheel.rotorMesh.material;
    frontRotorMat.color.setHex(0x525a66);
    frontRotorMat.emissive = new THREE.Color(0xff3c00);
    frontRotorMat.emissiveIntensity = 0.0;
    frontRotorMat.roughness = 0.44;
    frontRotorMat.metalness = 0.58;
  }

  const rearWheel = createDetailedWheelAssembly({
    radius: 0.328,
    width: 0.194,
    spokes: 7,
    tireStyle: 'slick',
    rimColor: rimBaseColor,
    caliperColor: 0xd99b18,
    hasRotor: true,
    side: 'right',
  });
  optimizeWheelAssembly(rearWheel, {
    isFront: false,
    rimStripeGeo: g.rearRimStripes,
    rimStripeMat,
    rearSprocketGeo: g.rearSprocket,
  });
  markPrimaryShadow(rearWheel.tireMesh);

  const frontSteerGroup = new THREE.Group();
  frontSteerGroup.position.set(0, 0.78, -0.58);
  frontSteerGroup.rotation.x = 0.38;
  chassisGroup.add(frontSteerGroup);

  const forkSliderGroup = new THREE.Group();
  forkSliderGroup.position.set(0, -0.51, 0);
  frontSteerGroup.add(forkSliderGroup);
  forkSliderGroup.add(frontWheel.wheelGroup);

  const rearSwingPivot = new THREE.Group();
  rearSwingPivot.position.set(0, 0.44, 0.14);
  chassisGroup.add(rearSwingPivot);
  rearWheel.wheelGroup.position.set(0, -0.11, 0.60);
  rearSwingPivot.add(rearWheel.wheelGroup);

  const paintMesh = markPrimaryShadow(new THREE.Mesh(g.chassisPaint, paintMat));
  const secondaryMesh = new THREE.Mesh(g.chassisSecondary, secondaryMat);
  const exhaustBlueMesh = new THREE.Mesh(g.chassisExhaustBlue, sm.exhaustHeatBlue);
  const platesMesh = new THREE.Mesh(g.chassisPlates, plateMat);
  const windscreenMesh = new THREE.Mesh(g.chassisWindscreen, sm.windscreen);
  const tailLightMesh = new THREE.Mesh(g.chassisTailLight, tailLightMat);
  const flamesMesh = new THREE.Mesh(g.chassisFlames, exhaustGlowMat);
  flamesMesh.visible = false;

  const detailLodMeshes = [
    frontWheel.caliperMesh,
    rearWheel.caliperMesh,
    frontWheel.rotorMesh,
    rearWheel.rotorMesh,
    frontWheel.stripesMesh,
    rearWheel.stripesMesh,
    windscreenMesh,
    platesMesh,
    tailLightMesh,
  ].filter(Boolean);

  if (isPlayer) {
    frontSteerGroup.add(
      new THREE.Mesh(g.steerForkGold, sm.forkGold),
      new THREE.Mesh(g.steerAlloy, sm.alloy),
      new THREE.Mesh(g.steerGrips, sm.carbon),
      new THREE.Mesh(g.steerDash, sm.dash)
    );
    forkSliderGroup.add(
      new THREE.Mesh(g.sliderStanchions, sm.stanchionChrome),
      new THREE.Mesh(g.sliderMudguard, sm.carbon)
    );
    rearSwingPivot.add(new THREE.Mesh(g.swingCarbon, sm.carbon));
    chassisGroup.add(
      paintMesh,
      secondaryMesh,
      new THREE.Mesh(g.chassisAccent, accentMat),
      new THREE.Mesh(g.chassisCarbon, sm.carbon),
      new THREE.Mesh(g.chassisAlloy, sm.alloy),
      new THREE.Mesh(g.chassisEngine, sm.engineCasing),
      new THREE.Mesh(g.chassisRadiator, sm.radiator),
      new THREE.Mesh(g.chassisExhaustMid, sm.titaniumExhaust),
      exhaustBlueMesh,
      new THREE.Mesh(g.chassisDarkCore, sm.exhaustCoreDark),
      platesMesh,
      windscreenMesh,
      new THREE.Mesh(g.chassisDrl, sm.drl),
      tailLightMesh,
      flamesMesh
    );
  } else {
    chassisGroup.add(
      paintMesh,
      secondaryMesh,
      new THREE.Mesh(g.aiCarbon, sm.carbon),
      new THREE.Mesh(g.aiMetal, sm.alloy),
      exhaustBlueMesh,
      platesMesh,
      windscreenMesh,
      tailLightMesh,
      flamesMesh
    );
  }

  let headlightRig = null;
  if (withHeadlight) {
    headlightRig = createVolumetricHeadlightRig({
      single: true,
      color: 0xeef8ff,
      coreColor: 0xffffff,
      spillColor: 0xd9f2ff,
      height: 0.82,
      z: -1.12,
      pitch: -0.055,
      length: 11.0,
      nearRadius: 0.08,
      farRadius: 1.1,
      coreFarRadius: 0.55,
      spillNearWidth: 0.34,
      spillFarWidth: 1.5,
      intensity: 0.04,
    });
    chassisGroup.add(headlightRig.group);
  }

  const riderPivot = new THREE.Group();
  riderPivot.position.set(0, 0.76, 0.24);
  chassisGroup.add(riderPivot);

  let riderRig = null;
  let riderShadowMeshes = [];
  let firstPersonHidden = false;
  let shadowsEnabled = Boolean(castShadows);

  function mountRiderRig(liv, numStr) {
    if (riderRig) {
      riderRig.dispose();
      riderRig = null;
    }
    riderShadowMeshes = [];
    riderRig = createPhotorealRiderRig({
      style: 'gp',
      suitColor: liv.suit || 0x0b1628,
      accentColor: liv.primary,
      helmetColor: liv.helmetPrimary || liv.primary,
      visorColor: 0x070e1c,
      bootColor: 0x131720,
      gloveColor: 0x151922,
      number: numStr,
    });
    riderRig.group.traverse((obj) => {
      if (obj && obj.isMesh) {
        if (obj.castShadow) {
          riderShadowMeshes.push(obj);
          obj.castShadow = shadowsEnabled;
        }
        obj.receiveShadow = true;
      }
    });
    riderRig.headGroup.visible = !firstPersonHidden;
    riderPivot.add(riderRig.group);
  }

  mountRiderRig(livery, initialPlate);

  const _tmpFront = new THREE.Vector3();
  const _tmpRear = new THREE.Vector3();
  const _tmpKnee = new THREE.Vector3();

  let currentLivery = livery;
  let currentPlate = initialPlate;
  let lastKneeTouching = false;
  let lastKneeSide = 0;

  function setLivery(liveryOrId, overridePlate = null) {
    const next = typeof liveryOrId === 'string' ? getLiveryById(liveryOrId) : liveryOrId;
    if (!next) return;
    currentLivery = next;
    paintMat.color.setHex(next.primary);
    secondaryMat.color.setHex(next.secondary);
    accentMat.color.setHex(next.accent);
    rimStripeMat.color.setHex(next.rim || next.primary);
    rimStripeMat.emissive.setHex(next.rim || next.primary);
    currentPlate =
      overridePlate !== null
        ? String(overridePlate)
        : isPlayer && next.id === 'mhs-07'
          ? '07'
          : String(next.plateNumber || next.number || '07');
    plateMat.map = matLib.getPlateTexture(currentPlate, next.accent, 0x0b1120, next.secondary);
    plateMat.needsUpdate = true;
    mountRiderRig(next, currentPlate);
  }

  function setFirstPersonMode(isVisor) {
    firstPersonHidden = Boolean(isVisor);
    if (riderRig && riderRig.headGroup) {
      riderRig.headGroup.visible = !firstPersonHidden;
    }
  }

  function setDetailLod(highDetail) {
    const v = Boolean(highDetail);
    for (let i = 0; i < detailLodMeshes.length; i += 1) {
      detailLodMeshes[i].visible = v;
    }
  }

  function updateVisuals({
    wheelSpin = 0,
    leanRad = 0,
    pitchRad = 0,
    heave = 0,
    frontComp = 0,
    rearComp = 0,
    steerAngle = 0,
    tuckAmt = 0,
    brakeIntensity = 0,
    exhaustPop = 0,
    groundY = 0,
    wetFactor = 0,
  } = {}) {
    const safeLean = Number.isFinite(leanRad) ? clamp(leanRad, -1.04, 1.04) : 0;
    const safePitch = Number.isFinite(pitchRad) ? clamp(pitchRad, -0.22, 0.22) : 0;
    const safeHeave = Number.isFinite(heave) ? clamp(heave, -0.18, 0.18) : 0;
    const safeSteer = Number.isFinite(steerAngle) ? clamp(steerAngle, -0.45, 0.45) : 0;
    const safeTuck = clamp(Number(tuckAmt) || 0, 0, 1);
    const safeBrake = clamp(Number(brakeIntensity) || 0, 0, 1);

    leanPivot.rotation.z = -safeLean;
    chassisGroup.position.y = safeHeave;
    chassisGroup.rotation.x = safePitch;

    frontSteerGroup.rotation.y = safeSteer * 0.42;
    forkSliderGroup.position.y = -0.51 + clamp(frontComp, -0.05, 0.11);
    rearSwingPivot.rotation.x = clamp(rearComp, -0.06, 0.1) * 0.85;

    frontWheel.setSpin(-wheelSpin);
    rearWheel.setSpin(-wheelSpin * 0.94);

    const absLean = Math.abs(safeLean);
    const leanNorm = clamp(absLean / 1.012, 0, 1);
    const leanSign = safeLean >= 0 ? 1 : -1;

    const hangOffX = leanSign * leanNorm * 0.14;
    const hangOffDrop = leanNorm * 0.065;
    riderPivot.position.set(
      hangOffX,
      0.76 - hangOffDrop - safeTuck * 0.04,
      0.24 - safeTuck * 0.055
    );

    const kneeOutFactor = clamp((absLean - 0.20) / 0.68, 0, 1);
    const uprightBrake = safeBrake * (1 - leanNorm * 0.72) * 0.36;
    const poseTuck = clamp(0.56 + safeTuck * 0.44 - uprightBrake, 0.14, 1.0);

    if (riderRig) {
      riderRig.setPose({
        lean: safeLean * 1.08,
        tuck: poseTuck,
        steer: clamp(safeSteer * 2.2, -1, 1),
        kneeOut: leanSign * kneeOutFactor,
      });
      riderRig.leftArm.shoulderPivot.rotation.z = -0.14 - poseTuck * 0.06;
      riderRig.rightArm.shoulderPivot.rotation.z = 0.14 + poseTuck * 0.06;
      riderRig.leftArm.elbowPivot.rotation.z = 0.12;
      riderRig.rightArm.elbowPivot.rotation.z = -0.12;
    }

    lastKneeTouching = kneeOutFactor > 0.74;
    lastKneeSide = lastKneeTouching ? leanSign : 0;

    if (frontRotorMat) {
      frontRotorMat.emissiveIntensity = safeBrake > 0.18 ? (safeBrake - 0.18) * 3.8 : 0.0;
    }
    tailLightMat.emissiveIntensity = Math.max(
      wetFactor > 0.3 ? 1.55 : 0.38,
      0.38 + safeBrake * 3.0
    );

    const popAlpha = clamp(Number(exhaustPop) || 0, 0, 1);
    exhaustGlowMat.opacity = popAlpha * 0.85;
    flamesMesh.visible = popAlpha > 0.05;
    if (popAlpha > 0.05) {
      const sc = 0.72 + popAlpha * 0.85;
      flamesMesh.scale.set(1, 1, sc);
    }

    contactAo.updateGrounded(groundY, safePitch, -safeLean, safeSteer);
  }

  function getWheelContactPoints(out = null) {
    const res = out || {
      front: { x: 0, y: 0, z: 0 },
      rear: { x: 0, y: 0, z: 0 },
      knee: { x: 0, y: 0, z: 0, touching: false, side: 0 },
    };
    root.updateMatrixWorld(true);
    _tmpFront.set(0, 0.04, -0.74).applyMatrix4(root.matrixWorld);
    _tmpRear.set(0, 0.04, 0.74).applyMatrix4(root.matrixWorld);
    res.front.x = _tmpFront.x;
    res.front.y = _tmpFront.y;
    res.front.z = _tmpFront.z;
    res.rear.x = _tmpRear.x;
    res.rear.y = _tmpRear.y;
    res.rear.z = _tmpRear.z;
    if (lastKneeSide !== 0 && riderRig) {
      const sliderObj =
        lastKneeSide > 0 ? riderRig.rightLeg.kneeSlider : riderRig.leftLeg.kneeSlider;
      sliderObj.getWorldPosition(_tmpKnee);
      res.knee.x = _tmpKnee.x;
      res.knee.y = _tmpKnee.y;
      res.knee.z = _tmpKnee.z;
    } else {
      res.knee.x = _tmpRear.x;
      res.knee.y = _tmpRear.y;
      res.knee.z = _tmpRear.z;
    }
    res.knee.touching = lastKneeTouching;
    res.knee.side = lastKneeSide;
    return res;
  }

  function setShadowDetail(enabled) {
    shadowsEnabled = Boolean(enabled);
    for (let i = 0; i < shadowCasters.length; i += 1) {
      shadowCasters[i].castShadow = shadowsEnabled;
    }
    for (let i = 0; i < riderShadowMeshes.length; i += 1) {
      riderShadowMeshes[i].castShadow = shadowsEnabled;
    }
  }

  function setHeadlightIntensity(val) {
    if (headlightRig) headlightRig.setIntensity(val);
  }

  function setContactAoVisible(on) {
    contactAo.setVisible(on);
  }

  function setPbrEnabled(on) {
    const enabled = Boolean(on);
    paintMat.normalMap = enabled ? origPaintNormal : null;
    paintMat.roughnessMap = enabled ? origPaintRough : null;
    paintMat.needsUpdate = true;
    secondaryMat.normalMap = enabled ? origSecNormal : null;
    secondaryMat.roughnessMap = enabled ? origSecRough : null;
    secondaryMat.needsUpdate = true;
  }

  function dispose() {
    contactAo.dispose();
    if (headlightRig) headlightRig.dispose();
    frontWheel.dispose();
    rearWheel.dispose();
    if (riderRig) {
      riderRig.dispose();
      riderRig = null;
    }
    paintMat.dispose();
    secondaryMat.dispose();
    accentMat.dispose();
    rimStripeMat.dispose();
    tailLightMat.dispose();
    exhaustGlowMat.dispose();
    plateMat.dispose();
    if (ownsLib) matLib.dispose();
  }

  return {
    root,
    leanPivot,
    chassisGroup,
    get headPivot() {
      return riderRig ? riderRig.headGroup : null;
    },
    get riderRig() {
      return riderRig;
    },
    frontWheel,
    rearWheel,
    contactAo,
    headlightRig,
    shadowCasterCount: shadowCasters.length + riderShadowMeshes.length,
    get livery() {
      return currentLivery;
    },
    get plateNumber() {
      return currentPlate;
    },
    setLivery,
    setFirstPersonMode,
    setDetailLod,
    updateVisuals,
    getWheelContactPoints,
    setShadowDetail,
    setHeadlightIntensity,
    setContactAoVisible,
    setPbrEnabled,
    dispose,
  };
}
