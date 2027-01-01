import {
  THREE,
  PerlinNoise2D,
  SplineRoad,
  createGaussianSobelPBR,
  createBotanicalFoliageFactory,
  createRoadsideUndergrowthAssets,
  createPhotorealRoadPBR,
  createBiomeSplatTerrain,
  createPhysicalAutoMaterial,
} from '../../../js/three-realism-suite.js';

const HAS_DOM = typeof document !== 'undefined' && typeof document.createElement === 'function';
const TAU = Math.PI * 2;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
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

function mergeStaticGeometries(geos, disposeInputs = true) {
  let totalVerts = 0;
  let totalIdx = 0;
  const parts = [];

  for (let i = 0; i < geos.length; i += 1) {
    const g = geos[i];
    if (!g || !g.attributes || !g.attributes.position) continue;
    if (!g.attributes.normal) g.computeVertexNormals();
    const vCount = g.attributes.position.count;
    if (vCount === 0) continue;
    const iCount = g.index ? g.index.count : vCount;
    parts.push({ g, vCount, iCount });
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

  for (let k = 0; k < parts.length; k += 1) {
    const { g, vCount, iCount } = parts[k];
    const pAttr = g.attributes.position;
    const nAttr = g.attributes.normal;
    const uAttr = g.attributes.uv;

    for (let v = 0; v < vCount; v += 1) {
      const p3 = (vOffset + v) * 3;
      const u2 = (vOffset + v) * 2;
      const px = pAttr.getX(v);
      const py = pAttr.getY(v);
      const pz = pAttr.getZ(v);
      positions[p3] = Number.isFinite(px) ? px : 0;
      positions[p3 + 1] = Number.isFinite(py) ? py : 0;
      positions[p3 + 2] = Number.isFinite(pz) ? pz : 0;

      if (nAttr) {
        const nx = nAttr.getX(v);
        const ny = nAttr.getY(v);
        const nz = nAttr.getZ(v);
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

      if (uAttr) {
        const ux = uAttr.getX(v);
        const uy = uAttr.getY(v);
        uvs[u2] = Number.isFinite(ux) ? ux : 0;
        uvs[u2 + 1] = Number.isFinite(uy) ? uy : 0;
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

export const CALIFORNIA_TRACKS = Object.freeze([
  Object.freeze({
    id: 'the-city',
    name: 'THE CITY',
    shortName: 'The City',
    tagline: 'San Francisco Hills · 5.3 mi · $600 1st',
    displayMiles: 5.3,
    length: 2860,
    roadWidth: 13.8,
    prize1st: 600,
    biome: 'california-sunset',
    gradePreset: 'california-sunset',
    fogColor: 0xd98f66,
    fogDensity: 0.0014,
    sunColor: 0xffc688,
    hemiSky: 0xffd2a8,
    hemiGround: 0x2d1e28,
    ambient: 0x5c443c,
    skyHorizon: 0xf48a54,
    skyZenith: 0x2c2964,
    aerialColor: 0xe2986e,
    terrainColorA: 0xa69c92,
    terrainColorB: 0x8f857b,
    hillScale: 1.55,
    curveScale: 0.72,
    seed: 19961,
    wetZones: [68, 315, 620, 1140, 1680, 2190, 2610],
    theme: 'city',
  }),
  Object.freeze({
    id: 'the-peninsula',
    name: 'THE PENINSULA',
    shortName: 'The Peninsula',
    tagline: 'Suburban Hills & Sweepers · 5.5 mi · $900 1st',
    displayMiles: 5.5,
    length: 3020,
    roadWidth: 13.4,
    prize1st: 900,
    biome: 'california-sunset',
    gradePreset: 'california-sunset',
    fogColor: 0xe0a272,
    fogDensity: 0.0018,
    sunColor: 0xffd49e,
    hemiSky: 0xffdfba,
    hemiGround: 0x353f24,
    ambient: 0x625546,
    skyHorizon: 0xf29f64,
    skyZenith: 0x2f4178,
    aerialColor: 0xe8a472,
    terrainColorA: 0x4f6d36,
    terrainColorB: 0x998449,
    hillScale: 1.28,
    curveScale: 1.05,
    seed: 19962,
    wetZones: [180, 890, 1520, 2140, 2720],
    theme: 'peninsula',
  }),
  Object.freeze({
    id: 'pacific-highway',
    name: 'PACIFIC HWY',
    shortName: 'Pacific Hwy',
    tagline: 'Coastal Cliffs & Ocean Cove · 5.8 mi · $1,300 1st',
    displayMiles: 5.8,
    length: 3200,
    roadWidth: 12.8,
    prize1st: 1300,
    biome: 'california-sunset',
    gradePreset: 'california-sunset',
    fogColor: 0xd98f6a,
    fogDensity: 0.00085,
    sunColor: 0xffc486,
    hemiSky: 0xffcfa4,
    hemiGround: 0x2b3342,
    ambient: 0x584a46,
    skyHorizon: 0xee8556,
    skyZenith: 0x1e356e,
    aerialColor: 0xd8916d,
    terrainColorA: 0xb27e52,
    terrainColorB: 0x866144,
    hillScale: 1.12,
    curveScale: 1.24,
    seed: 19963,
    wetZones: [210, 1020, 1740, 2420, 2940],
    theme: 'coastal',
  }),
  Object.freeze({
    id: 'napa-valley',
    name: 'NAPA VALLEY',
    shortName: 'Napa Valley',
    tagline: 'Golden Vineyard Switchbacks · 5.6 mi · $1,700 1st',
    displayMiles: 5.6,
    length: 3100,
    roadWidth: 12.4,
    prize1st: 1700,
    biome: 'tuscan-gp',
    gradePreset: 'tuscan-gp',
    fogColor: 0xe0b278,
    fogDensity: 0.0018,
    sunColor: 0xffdfa8,
    hemiSky: 0xdcecff,
    hemiGround: 0x4b4022,
    ambient: 0x685c48,
    skyHorizon: 0xf0c284,
    skyZenith: 0x1e53a4,
    aerialColor: 0xe4b67c,
    terrainColorA: 0x788038,
    terrainColorB: 0xb39149,
    hillScale: 1.05,
    curveScale: 1.32,
    seed: 19964,
    wetZones: [200, 960, 1620, 2280, 2820],
    theme: 'napa',
  }),
  Object.freeze({
    id: 'sierra-nevada',
    name: 'SIERRA NEVADA',
    shortName: 'Sierra Nevada',
    tagline: 'Twilight Pine Mountain Pass · 6.2 mi · $2,400 1st',
    displayMiles: 6.2,
    length: 3440,
    roadWidth: 12.2,
    prize1st: 2400,
    biome: 'wet-twilight',
    gradePreset: 'wet-twilight',
    fogColor: 0x3b4860,
    fogDensity: 0.0022,
    sunColor: 0xffcca6,
    hemiSky: 0x7d9cc4,
    hemiGround: 0x1e2524,
    ambient: 0x445264,
    skyHorizon: 0x625a70,
    skyZenith: 0x0e1c34,
    aerialColor: 0x4b5c78,
    terrainColorA: 0x4f5961,
    terrainColorB: 0x3a4e3d,
    hillScale: 1.42,
    curveScale: 1.42,
    seed: 19965,
    wetZones: [175, 780, 1380, 1980, 2580, 3140],
    theme: 'sierra',
  }),
]);

export const CALIFORNIA_TRACK_MAP = Object.freeze(
  CALIFORNIA_TRACKS.reduce((acc, t) => {
    acc[t.id] = t;
    return acc;
  }, {})
);

function createWeatheredGarageSignTextures(title, subtitle = '', seed = 3811) {
  if (!HAS_DOM) {
    const map = new THREE.DataTexture(new Uint8Array([210, 108, 28, 255]), 1, 1, THREE.RGBAFormat);
    map.colorSpace = THREE.SRGBColorSpace;
    map.needsUpdate = true;
    const rough = new THREE.DataTexture(new Uint8Array([145, 145, 145, 255]), 1, 1, THREE.RGBAFormat);
    rough.needsUpdate = true;
    return { map, roughnessMap: rough };
  }

  const w = 768;
  const h = 224;
  const rand = mulberry32(seed);

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const rc = document.createElement('canvas');
  rc.width = w;
  rc.height = h;
  const rctx = rc.getContext('2d');

  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#120f14');
  bgGrad.addColorStop(0.55, '#0d0b10');
  bgGrad.addColorStop(1, '#08070a');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  rctx.fillStyle = '#cfcfcf';
  rctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#ea6a1f';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, w - 24, h - 24);
  ctx.strokeStyle = '#d6be96';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  ctx.fillStyle = '#d95e1a';
  ctx.fillRect(28, 138, w - 56, 4);

  ctx.fillStyle = '#fff1d6';
  ctx.font = '900 76px Impact, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 10;
  ctx.fillText(title, w * 0.5, 84);

  ctx.shadowBlur = 0;
  if (subtitle) {
    ctx.fillStyle = '#f59e42';
    ctx.font = '800 30px Inter, system-ui, sans-serif';
    ctx.fillText(subtitle, w * 0.5, 168);
  }

  for (let i = 0; i < 420; i += 1) {
    const px = rand() * w;
    const py = rand() * h;
    const sz = 1 + rand() * 3.5;
    const isRust = rand() < 0.45;
    ctx.fillStyle = isRust
      ? `rgba(116,52,24,${(0.12 + rand() * 0.24).toFixed(2)})`
      : `rgba(24,20,18,${(0.12 + rand() * 0.22).toFixed(2)})`;
    ctx.fillRect(px, py, sz, sz * (1 + rand() * 2.4));
    rctx.fillStyle = isRust ? '#dedede' : '#b8b8b8';
    rctx.fillRect(px, py, sz, sz * 2);
  }

  for (let rx = 0; rx < 2; rx += 1) {
    for (let ry = 0; ry < 2; ry += 1) {
      const bx = rx === 0 ? 34 : w - 34;
      const by = ry === 0 ? 34 : h - 34;
      ctx.fillStyle = '#6c5a4e';
      ctx.beginPath();
      ctx.arc(bx, by, 7, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(92,38,18,0.48)';
      ctx.fillRect(bx - 3, by + 6, 6, 26);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.anisotropy = 8;
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.anisotropy = 4;
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.needsUpdate = true;

  return { map, roughnessMap };
}

function createCheckeredBannerTexture(label, accent = '#f97316') {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([250, 204, 21, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const w = 1024;
  const h = 160;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#0d1017');
  grad.addColorStop(0.5, '#191420');
  grad.addColorStop(1, '#0d1017');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const sq = 20;
  for (let x = 0; x < w; x += sq) {
    ctx.fillStyle = ((x / sq) & 1) === 0 ? '#f8fafc' : '#111827';
    ctx.fillRect(x, 0, sq, 20);
    ctx.fillStyle = ((x / sq) & 1) === 1 ? '#f8fafc' : '#111827';
    ctx.fillRect(x, h - 20, sq, 20);
  }

  ctx.fillStyle = accent;
  ctx.fillRect(0, 20, w, 7);
  ctx.fillRect(0, h - 27, w, 7);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 66px Impact, "Arial Black", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 10;
  ctx.fillText(label, w * 0.5, h * 0.52);

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createCrosswalkDecalTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([225, 225, 225, 200]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 128);
  const rand = mulberry32(9917);
  for (let i = 0; i < 9; i += 1) {
    const x = 24 + i * 52;
    ctx.fillStyle = 'rgba(222,225,228,0.68)';
    ctx.fillRect(x, 16, 30, 96);
    for (let s = 0; s < 14; s += 1) {
      ctx.clearRect(x + rand() * 26, 16 + rand() * 92, 3 + rand() * 5, 2 + rand() * 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createSfStorefrontTextures(theme, seed) {
  if (!HAS_DOM) {
    const solid = new THREE.DataTexture(new Uint8Array([68, 72, 82, 255]), 1, 1, THREE.RGBAFormat);
    solid.colorSpace = THREE.SRGBColorSpace;
    solid.needsUpdate = true;
    const em = new THREE.DataTexture(new Uint8Array([16, 11, 6, 255]), 1, 1, THREE.RGBAFormat);
    em.colorSpace = THREE.SRGBColorSpace;
    em.needsUpdate = true;
    const rough = new THREE.DataTexture(new Uint8Array([180, 180, 180, 255]), 1, 1, THREE.RGBAFormat);
    rough.needsUpdate = true;
    return { map: solid, emissiveMap: em, roughnessMap: rough };
  }

  const w = 512;
  const h = 512;
  const rand = mulberry32(seed + 409);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const actx = albedoCanvas.getContext('2d');

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = w;
  emissiveCanvas.height = h;
  const ectx = emissiveCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rctx = roughCanvas.getContext('2d');

  actx.fillStyle = theme === 'napa' ? '#6b533e' : '#3f3835';
  actx.fillRect(0, 0, w, h);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#f4f4f4';
  rctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 900; i += 1) {
    const gx = rand() * w;
    const gy = rand() * h;
    const v = Math.floor(48 + rand() * 26);
    actx.fillStyle = `rgba(${v},${v - 4},${v - 8},0.26)`;
    actx.fillRect(gx, gy, 4 + rand() * 8, 2 + rand() * 4);
  }

  const floors = 4;
  const cols = 4;
  const floorH = Math.floor((h - 118) / floors);
  const colW = Math.floor(w / cols);

  for (let f = 0; f < floors; f += 1) {
    const fy = 14 + f * floorH;
    actx.fillStyle = '#5c534d';
    actx.fillRect(0, fy - 7, w, 7);
    actx.fillStyle = '#26211f';
    actx.fillRect(0, fy, w, 4);

    for (let c = 0; c < cols; c += 1) {
      const wx = c * colW + 17;
      const wy = fy + 10;
      const ww = colW - 34;
      const wh = floorH - 22;

      actx.fillStyle = '#1b1817';
      actx.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
      actx.fillStyle = '#685f59';
      actx.fillRect(wx - 7, wy - 8, ww + 14, 5);
      actx.fillRect(wx - 7, wy + wh + 3, ww + 14, 6);

      const isLit = rand() < 0.22;
      if (isLit) {
        const g = actx.createLinearGradient(wx, wy, wx, wy + wh);
        g.addColorStop(0, '#2d241f');
        g.addColorStop(0.55, '#664a30');
        g.addColorStop(1, '#946d40');
        actx.fillStyle = g;
        actx.fillRect(wx, wy, ww, wh);

        const eg = ectx.createLinearGradient(wx, wy, wx, wy + wh);
        eg.addColorStop(0, '#1c140e');
        eg.addColorStop(0.55, '#593d20');
        eg.addColorStop(1, '#8c6130');
        ectx.fillStyle = eg;
        ectx.fillRect(wx, wy, ww, wh);
      } else {
        const g = actx.createLinearGradient(wx, wy, wx + ww * 0.3, wy + wh);
        g.addColorStop(0, '#101b2c');
        g.addColorStop(0.5, '#1e2f46');
        g.addColorStop(0.85, '#423a3c');
        g.addColorStop(1, '#684738');
        actx.fillStyle = g;
        actx.fillRect(wx, wy, ww, wh);
      }

      actx.fillStyle = 'rgba(235,186,136,0.11)';
      actx.beginPath();
      actx.moveTo(wx + 2, wy + 2);
      actx.lineTo(wx + ww * 0.56, wy + 2);
      actx.lineTo(wx + 2, wy + wh * 0.5);
      actx.closePath();
      actx.fill();

      const blindH = Math.floor(wh * (0.16 + rand() * 0.34));
      actx.fillStyle = 'rgba(14,17,22,0.52)';
      actx.fillRect(wx, wy, ww, blindH);
      ectx.fillStyle = 'rgba(0,0,0,0.72)';
      ectx.fillRect(wx, wy, ww, blindH);

      rctx.fillStyle = '#363636';
      rctx.fillRect(wx, wy, ww, wh);

      actx.fillStyle = '#252120';
      actx.fillRect(wx + Math.floor(ww * 0.5) - 2, wy, 4, wh);
      actx.fillRect(wx, wy + Math.floor(wh * 0.46) - 2, ww, 4);
      ectx.fillStyle = '#000000';
      ectx.fillRect(wx + Math.floor(ww * 0.5) - 2, wy, 4, wh);
      ectx.fillRect(wx, wy + Math.floor(wh * 0.46) - 2, ww, 4);
      rctx.fillStyle = '#e6e6e6';
      rctx.fillRect(wx + Math.floor(ww * 0.5) - 2, wy, 4, wh);
      rctx.fillRect(wx, wy + Math.floor(wh * 0.46) - 2, ww, 4);
    }
  }

  const shopY = h - 106;
  actx.fillStyle = '#2f2927';
  actx.fillRect(0, shopY, w, 106);

  for (let b = 0; b < 2; b += 1) {
    const bx = 20 + b * 246;
    const bw = 226;
    const bg = actx.createLinearGradient(bx, shopY + 36, bx, h - 8);
    bg.addColorStop(0, '#182436');
    bg.addColorStop(0.65, '#3b3736');
    bg.addColorStop(1, '#584434');
    actx.fillStyle = bg;
    actx.fillRect(bx, shopY + 36, bw, 62);
    ectx.fillStyle = '#3d2c1b';
    ectx.fillRect(bx + 10, shopY + 44, bw - 20, 44);
    rctx.fillStyle = '#1b1b1b';
    rctx.fillRect(bx, shopY + 36, bw, 62);

    actx.fillStyle = '#211d1c';
    actx.fillRect(bx + Math.floor(bw * 0.5) - 2, shopY + 36, 4, 62);
    rctx.fillStyle = '#e2e2e2';
    rctx.fillRect(bx + Math.floor(bw * 0.5) - 2, shopY + 36, 4, 62);
  }

  const awningColorA = theme === 'napa' ? '#842b22' : '#963427';
  const awningColorB = '#d4c6b2';
  const stripeW = 24;
  for (let sx = 0; sx < w; sx += stripeW) {
    actx.fillStyle = ((sx / stripeW) & 1) === 0 ? awningColorA : awningColorB;
    actx.fillRect(sx, shopY + 6, stripeW, 25);
  }
  actx.fillStyle = 'rgba(0,0,0,0.42)';
  actx.fillRect(0, shopY + 27, w, 9);
  rctx.fillStyle = '#f2f2f2';
  rctx.fillRect(0, shopY + 6, w, 29);

  const wrap = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = 8;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: wrap(albedoCanvas, true),
    emissiveMap: wrap(emissiveCanvas, true),
    roughnessMap: wrap(roughCanvas, false),
  };
}

function createCitySidewalkPbr(seed) {
  const size = HAS_DOM ? 256 : 32;
  return createGaussianSobelPBR({
    size,
    repeatX: 1,
    repeatY: 1,
    smoothPasses: 2,
    normalStrength: 0.78,
    seed: seed + 61,
    draw(ctx, w, h, helpers) {
      const { height, roughness, tileFbm, clamp: cl, smoothstep: sm } = helpers;
      ctx.fillStyle = '#9e978e';
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < w * 9; i += 1) {
        const gx = helpers.rand() * w;
        const gy = helpers.rand() * h;
        const t = Math.floor(134 + helpers.rand() * 38);
        ctx.fillStyle = `rgb(${t},${t - 4},${t - 8})`;
        ctx.fillRect(gx, gy, 2, 2);
      }

      ctx.strokeStyle = 'rgba(54,50,47,0.58)';
      ctx.lineWidth = Math.max(1, Math.round(w * 0.008));
      const gridN = 4;
      for (let i = 0; i < gridN; i += 1) {
        const p = Math.round((i / gridN) * w) + 0.5;
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, h);
        ctx.moveTo(0, p);
        ctx.lineTo(w, p);
        ctx.stroke();
      }

      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const row = y * w;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const fine = tileFbm(u, v, 16, 16, 3, seed + 7);
          const gx = Math.abs(((u * 4) % 1) - 0.5);
          const gy = Math.abs(((v * 4) % 1) - 0.5);
          const joint = Math.max(sm(0.472, 0.496, gx), sm(0.472, 0.496, gy));
          height[row + x] = cl(0.55 + (fine - 0.5) * 0.16 - joint * 0.28, 0, 1);
          roughness[row + x] = cl(0.9 + (fine - 0.5) * 0.08, 0.84, 0.98);
        }
      }
    },
  });
}

function createManholeCoverPbr(seed) {
  const size = HAS_DOM ? 128 : 32;
  return createGaussianSobelPBR({
    size,
    repeatX: 1,
    repeatY: 1,
    smoothPasses: 1,
    normalStrength: 2.1,
    seed: seed + 303,
    draw(ctx, w, h, helpers) {
      const { height, roughness, clamp: cl } = helpers;
      ctx.fillStyle = '#333840';
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.5;
      const rad = w * 0.46;
      ctx.strokeStyle = '#505761';
      ctx.lineWidth = Math.max(2, w * 0.05);
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, TAU);
      ctx.stroke();

      ctx.strokeStyle = '#1d2026';
      ctx.lineWidth = Math.max(1, w * 0.025);
      for (let r = 0.2; r <= 0.85; r += 0.22) {
        ctx.beginPath();
        ctx.arc(cx, cy, rad * r, 0, TAU);
        ctx.stroke();
      }
      for (let a = 0; a < 8; a += 1) {
        const ang = (a / 8) * TAU;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad);
        ctx.stroke();
      }

      for (let y = 0; y < h; y += 1) {
        const dy = (y - cy) / rad;
        for (let x = 0; x < w; x += 1) {
          const dx = (x - cx) / rad;
          const r = Math.hypot(dx, dy);
          const grid = Math.sin(dx * 22) * Math.sin(dy * 22);
          const ring = Math.abs(Math.sin(r * 12));
          height[y * w + x] = cl(0.45 + grid * 0.22 + ring * 0.2, 0, 1);
          roughness[y * w + x] = cl(0.56 - grid * 0.14, 0.36, 0.78);
        }
      }
    },
  });
}

function createContactAoPadTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([8, 8, 12, 180]), 1, 1, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 31);
  g.addColorStop(0, 'rgba(0,0,0,0.88)');
  g.addColorStop(0.58, 'rgba(0,0,0,0.52)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createSunShaftMaterial(colorHex = 0xffcf88, opacity = 0.15) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
        float edgeX = pow(clamp(across, 0.0001, 1.0), 2.0);
        float edgeY = smoothstep(0.0, 0.25, vUv.y) * pow(clamp(1.0 - vUv.y, 0.0001, 1.0), 1.25);
        float ndv = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float alpha = edgeX * edgeY * mix(0.35, 1.0, ndv) * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

function buildFireEscapeGeometry() {
  const parts = [];
  const deckW = 3.2;
  const deckD = 1.05;
  const floors = [0, 3.35, 6.7];

  for (let f = 0; f < floors.length; f += 1) {
    const y = floors[f];
    const deck = new THREE.BoxGeometry(deckW, 0.07, deckD);
    deck.translate(0, y, deckD * 0.5);
    parts.push(deck);

    const railTop = new THREE.BoxGeometry(deckW, 0.055, 0.055);
    railTop.translate(0, y + 0.96, deckD);
    const railMid = new THREE.BoxGeometry(deckW, 0.04, 0.04);
    railMid.translate(0, y + 0.5, deckD);
    parts.push(railTop, railMid);

    for (const sx of [-1, 1]) {
      const sideRail = new THREE.BoxGeometry(0.05, 0.055, deckD);
      sideRail.translate(sx * deckW * 0.5, y + 0.96, deckD * 0.5);
      parts.push(sideRail);
    }

    for (let p = 0; p <= 4; p += 1) {
      const px = lerp(-deckW * 0.48, deckW * 0.48, p / 4);
      const post = new THREE.BoxGeometry(0.045, 0.98, 0.045);
      post.translate(px, y + 0.49, deckD);
      parts.push(post);
    }

    const braceL = new THREE.BoxGeometry(0.06, 0.06, 1.2);
    braceL.rotateX(0.58);
    braceL.translate(-deckW * 0.38, y - 0.36, deckD * 0.46);
    const braceR = new THREE.BoxGeometry(0.06, 0.06, 1.2);
    braceR.rotateX(0.58);
    braceR.translate(deckW * 0.38, y - 0.36, deckD * 0.46);
    parts.push(braceL, braceR);

    if (f < floors.length - 1) {
      const dir = f % 2 === 0 ? 1 : -1;
      const stairLen = 4.15;
      const stairZ = deckD * 0.62;
      const angleZ = dir * 0.64;
      for (const off of [-0.22, 0.22]) {
        const stringer = new THREE.BoxGeometry(0.06, stairLen, 0.07);
        stringer.rotateZ(angleZ);
        stringer.translate(0, y + 1.68, stairZ + off);
        parts.push(stringer);
      }
      for (let st = 1; st <= 6; st += 1) {
        const t = st / 7;
        const tread = new THREE.BoxGeometry(0.32, 0.045, 0.42);
        tread.translate(lerp(-1.05 * dir, 1.05 * dir, t), y + t * 3.35, stairZ);
        parts.push(tread);
      }
    }
  }

  for (const lx of [-1.25, -0.82]) {
    const rail = new THREE.BoxGeometry(0.045, 2.55, 0.045);
    rail.translate(lx, -1.25, deckD * 0.85);
    parts.push(rail);
  }
  for (let r = 0; r < 6; r += 1) {
    const rung = new THREE.BoxGeometry(0.45, 0.035, 0.035);
    rung.translate(-1.035, -0.25 - r * 0.4, deckD * 0.85);
    parts.push(rung);
  }

  return mergeStaticGeometries(parts, true);
}

function buildWaterTowerGeometry() {
  const parts = [];
  const legH = 2.2;
  for (const sx of [-0.85, 0.85]) {
    for (const sz of [-0.85, 0.85]) {
      const leg = new THREE.CylinderGeometry(0.07, 0.085, legH, 6);
      leg.translate(sx, legH * 0.5, sz);
      parts.push(leg);
    }
  }
  const beamX1 = new THREE.BoxGeometry(1.9, 0.12, 0.12);
  beamX1.translate(0, legH * 0.55, 0.85);
  const beamX2 = new THREE.BoxGeometry(1.9, 0.12, 0.12);
  beamX2.translate(0, legH * 0.55, -0.85);
  const deck = new THREE.CylinderGeometry(1.42, 1.42, 0.14, 12);
  deck.translate(0, legH + 0.07, 0);
  const tank = new THREE.CylinderGeometry(1.25, 1.3, 2.55, 14);
  tank.translate(0, legH + 1.42, 0);
  const roof = new THREE.ConeGeometry(1.46, 0.95, 14);
  roof.translate(0, legH + 3.16, 0);
  parts.push(beamX1, beamX2, deck, tank, roof);

  for (let h = 0; h < 3; h += 1) {
    const hoop = new THREE.TorusGeometry(1.31, 0.032, 6, 16);
    hoop.rotateX(Math.PI * 0.5);
    hoop.translate(0, legH + 0.65 + h * 0.8, 0);
    parts.push(hoop);
  }
  return mergeStaticGeometries(parts, true);
}

function buildHvacUnitGeometry() {
  const parts = [];
  const mainBox = new THREE.BoxGeometry(2.3, 1.15, 1.75);
  mainBox.translate(0, 0.58, 0);
  const fanHousing = new THREE.CylinderGeometry(0.46, 0.5, 0.24, 12);
  fanHousing.translate(-0.48, 1.24, 0);
  const fanHousing2 = new THREE.CylinderGeometry(0.46, 0.5, 0.24, 12);
  fanHousing2.translate(0.52, 1.24, 0);
  const duct = new THREE.BoxGeometry(0.85, 0.55, 1.1);
  duct.translate(1.45, 0.36, 0);
  parts.push(mainBox, fanHousing, fanHousing2, duct);
  return mergeStaticGeometries(parts, true);
}

function buildCurvedStreetlampGeometry() {
  const parts = [];
  const basePedestal = new THREE.CylinderGeometry(0.22, 0.32, 0.72, 8);
  basePedestal.translate(0, 0.36, 0);
  const collar = new THREE.CylinderGeometry(0.16, 0.23, 0.32, 8);
  collar.translate(0, 0.88, 0);
  const shaft = new THREE.CylinderGeometry(0.075, 0.13, 6.2, 8);
  shaft.translate(0, 4.1, 0);
  const topCollar = new THREE.TorusGeometry(0.105, 0.035, 6, 10);
  topCollar.rotateX(Math.PI * 0.5);
  topCollar.translate(0, 7.12, 0);
  parts.push(basePedestal, collar, shaft, topCollar);

  const curvePts = [
    new THREE.Vector3(0, 7.1, 0),
    new THREE.Vector3(-0.18, 7.65, 0),
    new THREE.Vector3(-0.82, 7.98, 0),
    new THREE.Vector3(-1.42, 7.82, 0),
    new THREE.Vector3(-1.62, 7.45, 0),
  ];
  const armCurve = new THREE.CatmullRomCurve3(curvePts);
  const armTube = new THREE.TubeGeometry(armCurve, 12, 0.052, 7, false);
  const lanternCap = new THREE.ConeGeometry(0.24, 0.22, 8);
  lanternCap.translate(-1.62, 7.42, 0);
  const scrollBrace = new THREE.TorusGeometry(0.28, 0.025, 6, 12, Math.PI * 1.15);
  scrollBrace.translate(-0.34, 7.05, 0);
  parts.push(armTube, lanternCap, scrollBrace);

  return mergeStaticGeometries(parts, true);
}

function buildTreePitGeometry() {
  const parts = [];
  const pitW = 2.15;
  const pitL = 2.15;
  const curbT = 0.14;
  const curbH = 0.12;

  const borderN = new THREE.BoxGeometry(pitW, curbH, curbT);
  borderN.translate(0, curbH * 0.5, -pitL * 0.5);
  const borderS = new THREE.BoxGeometry(pitW, curbH, curbT);
  borderS.translate(0, curbH * 0.5, pitL * 0.5);
  const borderW = new THREE.BoxGeometry(curbT, curbH, pitL);
  borderW.translate(-pitW * 0.5, curbH * 0.5, 0);
  const borderE = new THREE.BoxGeometry(curbT, curbH, pitL);
  borderE.translate(pitW * 0.5, curbH * 0.5, 0);
  parts.push(borderN, borderS, borderW, borderE);

  return mergeStaticGeometries(parts, true);
}

function buildOverheadCatenaryGeometry(spline, spec, halfWidth) {
  const parts = [];
  const sampleA = {};
  const sampleB = {};
  const spanHalf = halfWidth + 1.55;
  const wireY = 6.95;

  const addWireSegment = (p0, p1, radius = 0.028) => {
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const dz = p1.z - p0.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.05) return;
    const seg = new THREE.CylinderGeometry(radius, radius, len, 4, 1, true);
    const dir = new THREE.Vector3(dx / len, dy / len, dz / len);
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const mid = new THREE.Vector3((p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5, (p0.z + p1.z) * 0.5);
    seg.applyMatrix4(new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(1, 1, 1)));
    parts.push(seg);
  };

  const crossStep = 36;
  const pPrev = new THREE.Vector3();
  const pCurr = new THREE.Vector3();
  for (let s = 16; s < spec.length + 40; s += crossStep) {
    spline.sampleAt(s, sampleA);
    const subSegs = 6;
    for (let k = 0; k <= subSegs; k += 1) {
      const t = k / subSegs;
      const lat = lerp(-spanHalf, spanHalf, t);
      const sag = -4 * t * (1 - t) * 0.52;
      pCurr.set(
        sampleA.x + sampleA.rx * lat,
        sampleA.y + wireY + sag,
        sampleA.z + sampleA.rz * lat
      );
      if (k > 0) addWireSegment(pPrev, pCurr, 0.026);
      pPrev.copy(pCurr);
    }
  }

  const tramLats = [-2.2, 2.2];
  const longStep = 18;
  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  for (let lane = 0; lane < tramLats.length; lane += 1) {
    const lat = tramLats[lane];
    for (let s = 16; s < spec.length + 22; s += longStep) {
      spline.sampleAt(s, sampleA);
      spline.sampleAt(s + longStep, sampleB);
      p0.set(sampleA.x + sampleA.rx * lat, sampleA.y + wireY - 0.44, sampleA.z + sampleA.rz * lat);
      p1.set(sampleB.x + sampleB.rx * lat, sampleB.y + wireY - 0.44, sampleB.z + sampleB.rz * lat);
      addWireSegment(p0, p1, 0.024);
    }
  }

  return mergeStaticGeometries(parts, true);
}

function createTrackSpline(spec) {
  const cAmp = spec.curveScale;
  const hAmp = spec.hillScale;
  const p = (spec.seed % 97) * 0.065;

  const xFn = (s) => {
    const t = Math.max(0, s);
    if (spec.id === 'the-city') {
      return (
        Math.sin(t * 0.0034 + 0.3) * 28 * cAmp +
        Math.sin(t * 0.0086 + 1.2) * 14 * cAmp +
        Math.cos(t * 0.0018) * 18 * cAmp -
        18 * cAmp
      );
    }
    if (spec.id === 'pacific-highway') {
      return (
        Math.sin(t * 0.0048 + p) * 44 * cAmp +
        Math.sin(t * 0.0112 + 0.8) * 18 * cAmp +
        Math.cos(t * 0.0022) * 24 * cAmp -
        24 * cAmp
      );
    }
    return (
      Math.sin(t * 0.0046 + p) * 38 * cAmp +
      Math.sin(t * 0.0108 + p * 1.7) * 15 * cAmp +
      Math.cos(t * 0.0024 + 0.4) * 22 * cAmp -
      22 * cAmp * Math.cos(0.4)
    );
  };

  const yFn = (s) => {
    const t = Math.max(0, s);
    const startRamp = smoothstep(0, 75, t);
    if (spec.id === 'the-city') {
      const h1 = Math.sin(t * 0.0155) * 8.6;
      const h2 = Math.sin(t * 0.031 + 0.9) * 3.8;
      const h3 = Math.cos(t * 0.0068) * 7.2 - 7.2;
      return (h1 + h2 + h3) * hAmp * startRamp;
    }
    if (spec.id === 'sierra-nevada') {
      return (
        (Math.sin(t * 0.012 + 0.5) * 8.2 +
          Math.sin(t * 0.025 + 1.1) * 3.6 +
          t * 0.012) *
        hAmp *
        startRamp
      );
    }
    if (spec.id === 'pacific-highway') {
      const wave =
        6.2 +
        Math.sin(t * 0.0128 + p) * 3.1 +
        Math.cos(t * 0.0265 + 0.6) * 1.3 +
        Math.sin(t * 0.0052) * 1.6;
      return wave * hAmp * startRamp;
    }
    return (
      (Math.sin(t * 0.0128 + p) * 6.4 +
        Math.cos(t * 0.0265 + 0.6) * 2.8 +
        Math.sin(t * 0.0052) * 5.2 -
        2.8 * Math.cos(0.6)) *
      hAmp *
      startRamp
    );
  };

  return new SplineRoad({
    seed: spec.seed,
    width: spec.roadWidth,
    xFn,
    yFn,
    zFn: (s) => -s,
    derivativeStep: 0.35,
  });
}

function buildRoadRibbonGeometry(spline, startS, endS, stepS, halfWidth) {
  const count = Math.floor((endS - startS) / stepS) + 1;
  const cols = 5;
  const positions = new Float32Array(count * cols * 3);
  const uvs = new Float32Array(count * cols * 2);
  const indices = [];
  const sample = {};

  const uFracs = [0, 0.25, 0.5, 0.75, 1.0];
  const lFracs = [-1, -0.5, 0, 0.5, 1.0];
  const crown = [0, 0.055, 0.085, 0.055, 0];

  for (let i = 0; i < count; i += 1) {
    const s = startS + i * stepS;
    spline.sampleAt(s, sample);
    const v = s / 18.0;
    for (let c = 0; c < cols; c += 1) {
      const lat = lFracs[c] * halfWidth;
      const idx = i * cols + c;
      positions[idx * 3] = sample.x + sample.rx * lat;
      positions[idx * 3 + 1] = sample.y + crown[c];
      positions[idx * 3 + 2] = sample.z + sample.rz * lat;
      uvs[idx * 2] = uFracs[c];
      uvs[idx * 2 + 1] = v;
    }
    if (i < count - 1) {
      for (let c = 0; c < cols - 1; c += 1) {
        const a = i * cols + c;
        const b = a + 1;
        const d = a + cols;
        const e = d + 1;
        indices.push(a, b, d, b, e, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildCitySidewalkGeometry(spline, side, startS, endS, stepS, halfWidth) {
  const count = Math.floor((endS - startS) / stepS) + 1;
  const strips = [0.0, 0.14, 0.28, 0.54, 3.6, 17.4];
  const yOffsets = [-0.04, 0.0, 0.155, 0.175, 0.19, 0.24];
  const shadeVals = [0.68, 0.74, 0.94, 0.96, 1.0, 0.92];
  const cols = strips.length;
  const positions = new Float32Array(count * cols * 3);
  const colors = new Float32Array(count * cols * 3);
  const uvs = new Float32Array(count * cols * 2);
  const indices = [];
  const sample = {};

  for (let i = 0; i < count; i += 1) {
    const s = startS + i * stepS;
    spline.sampleAt(s, sample);
    const v = s / 10.0;
    for (let c = 0; c < cols; c += 1) {
      const distOut = strips[c];
      const lat = side * (halfWidth + distOut);
      const wx = sample.x + sample.rx * lat;
      const wz = sample.z + sample.rz * lat;
      const wy = sample.y + yOffsets[c];
      const idx = i * cols + c;
      positions[idx * 3] = wx;
      positions[idx * 3 + 1] = wy;
      positions[idx * 3 + 2] = wz;
      uvs[idx * 2] = distOut / 8.0;
      uvs[idx * 2 + 1] = v;
      const sh = shadeVals[c];
      colors[idx * 3] = sh;
      colors[idx * 3 + 1] = sh * 0.985;
      colors[idx * 3 + 2] = sh * 0.96;
    }

    if (i < count - 1) {
      for (let c = 0; c < cols - 1; c += 1) {
        const a = i * cols + c;
        const b = a + 1;
        const d = a + cols;
        const e = d + 1;
        if (side > 0) {
          indices.push(a, b, d, b, e, d);
        } else {
          indices.push(a, d, b, b, d, e);
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildCityBackdropHillsGeometry(spline, noise, side, startS, endS, stepS, halfWidth) {
  const count = Math.floor((endS - startS) / stepS) + 1;
  const strips = [17.0, 26.0, 44.0, 74.0];
  const cols = strips.length;
  const positions = new Float32Array(count * cols * 3);
  const uvs = new Float32Array(count * cols * 2);
  const indices = [];
  const sample = {};

  for (let i = 0; i < count; i += 1) {
    const s = startS + i * stepS;
    spline.sampleAt(s, sample);
    const v = s / 24.0;
    for (let c = 0; c < cols; c += 1) {
      const distOut = strips[c];
      const lat = side * (halfWidth + distOut);
      const wx = sample.x + sample.rx * lat;
      const wz = sample.z + sample.rz * lat;
      const n1 = noise.fbm2D(wx * 0.016, wz * 0.016, 4, 2.0, 0.52);
      const n2 = noise.ridge2D(wx * 0.008, wz * 0.008, 3, 2.1, 0.5);
      const riseT = smoothstep(17.0, 74.0, distOut);
      const wy = sample.y + 0.16 + riseT * (14.5 + n2 * 18.0) + n1 * 4.2 * riseT;
      const idx = i * cols + c;
      positions[idx * 3] = wx;
      positions[idx * 3 + 1] = wy;
      positions[idx * 3 + 2] = wz;
      uvs[idx * 2] = distOut / 18.0;
      uvs[idx * 2 + 1] = v;
    }

    if (i < count - 1) {
      for (let c = 0; c < cols - 1; c += 1) {
        const a = i * cols + c;
        const b = a + 1;
        const d = a + cols;
        const e = d + 1;
        if (side > 0) {
          indices.push(a, b, d, b, e, d);
        } else {
          indices.push(a, d, b, b, d, e);
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildTerrainSideGeometry(spline, noise, spec, side, startS, endS, stepS, halfWidth) {
  const count = Math.floor((endS - startS) / stepS) + 1;
  const strips = [0.0, 2.4, 6.5, 16.0, 34.0, 68.0];
  const cols = strips.length;
  const positions = new Float32Array(count * cols * 3);
  const uvs = new Float32Array(count * cols * 2);
  const indices = [];
  const sample = {};

  for (let i = 0; i < count; i += 1) {
    const s = startS + i * stepS;
    spline.sampleAt(s, sample);
    const v = s / 22.0;
    for (let c = 0; c < cols; c += 1) {
      const distOut = strips[c];
      const lat = side * (halfWidth + distOut);
      const wx = sample.x + sample.rx * lat;
      const wz = sample.z + sample.rz * lat;
      const n1 = noise.fbm2D(wx * 0.018, wz * 0.018, 4, 2.0, 0.52);
      const n2 = noise.ridge2D(wx * 0.0085, wz * 0.0085, 3, 2.1, 0.5);

      let wy = sample.y - 0.05;
      if (spec.theme === 'coastal' && side < 0) {
        const dropT = smoothstep(2.0, 24.0, distOut);
        wy = lerp(sample.y - 0.08, -7.2, dropT) + n1 * 1.05 * (1 - dropT * 0.65);
      } else if (spec.theme === 'coastal' && side > 0) {
        const riseT = smoothstep(2.2, 54.0, distOut);
        wy = sample.y - 0.06 + riseT * (17.5 + n2 * 21.0) + n1 * 3.2 * riseT;
      } else if (spec.theme === 'sierra') {
        const riseT = smoothstep(2.4, 62.0, distOut);
        const slopeSign = side > 0 ? 1 : 0.45;
        wy = sample.y - 0.1 + riseT * (12.5 * slopeSign + n2 * 15.0) + n1 * 3.6 * riseT;
      } else {
        const hillT = smoothstep(2.4, 62.0, distOut);
        wy = sample.y - 0.08 + hillT * (7.2 + n2 * 10.8) + n1 * 3.4 * hillT;
      }

      const idx = i * cols + c;
      positions[idx * 3] = wx;
      positions[idx * 3 + 1] = wy;
      positions[idx * 3 + 2] = wz;
      uvs[idx * 2] = distOut / 18.0;
      uvs[idx * 2 + 1] = v;
    }

    if (i < count - 1) {
      for (let c = 0; c < cols - 1; c += 1) {
        const a = i * cols + c;
        const b = a + 1;
        const d = a + cols;
        const e = d + 1;
        if (side > 0) {
          indices.push(a, b, d, b, e, d);
        } else {
          indices.push(a, d, b, b, d, e);
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createCaliforniaTrack(trackId = 'the-city', opts = {}) {
  const spec = CALIFORNIA_TRACK_MAP[trackId] || CALIFORNIA_TRACKS[0];
  const planarManager = opts.planarManager || null;
  const group = new THREE.Group();
  group.name = `california-track-${spec.id}`;

  const noise = new PerlinNoise2D(spec.seed);
  const rand = mulberry32(spec.seed + 77);
  const spline = createTrackSpline(spec);
  const halfWidth = spec.roadWidth * 0.5;
  const startS = -80;
  const endS = spec.length + 220;

  const texSize = HAS_DOM ? 512 : 64;
  const pbrTexSize = HAS_DOM ? 256 : 32;

  const asphaltPbr = createPhotorealRoadPBR('sf-city-asphalt', {
    size: texSize,
    repeatX: 1,
    repeatY: 1,
    anisotropy: 8,
    seed: spec.seed + 11,
  });

  const brickPbr = createGaussianSobelPBR({
    preset: 'brick-wall',
    size: pbrTexSize,
    repeatX: 6,
    repeatY: 6,
    smoothPasses: 1,
    normalStrength: 1.5,
    seed: spec.seed + 41,
  });
  const terracottaPbr = createGaussianSobelPBR({
    preset: 'terracotta',
    size: pbrTexSize,
    repeatX: 3,
    repeatY: 3,
    seed: spec.seed + 53,
  });

  const pbrSets = [asphaltPbr, brickPbr, terracottaPbr];
  const ownedTextures = [];
  const pbrMaterials = [];

  function trackPbrMat(mat) {
    mat.userData._pbrSource = {
      normalMap: mat.normalMap,
      roughnessMap: mat.roughnessMap,
    };
    pbrMaterials.push(mat);
    return mat;
  }

  const roadGeo = buildRoadRibbonGeometry(spline, startS, endS, 4.0, halfWidth);
  const roadMat = trackPbrMat(
    new THREE.MeshStandardMaterial({
      color: spec.theme === 'sierra' ? 0xb4becc : 0xc0c5ce,
      map: asphaltPbr.map,
      normalMap: asphaltPbr.normalMap,
      normalScale: new THREE.Vector2(0.38, 0.38),
      roughnessMap: asphaltPbr.roughnessMap,
      roughness: 1.0,
      metalness: 0.03,
    })
  );
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  roadMesh.name = 'california-asphalt-ribbon';
  group.add(roadMesh);

  const splatTerrainMat = createBiomeSplatTerrain('california', {
    size: texSize,
    uvScale: spec.theme === 'city' ? 0.11 : 0.125,
    cliffUvScale: 0.095,
    peakHeightStart: spec.theme === 'sierra' ? 12.0 : 5.5,
    peakHeightEnd: spec.theme === 'sierra' ? 32.0 : 22.5,
    normalStrength: 0.92,
    roughness: 0.95,
    seed: spec.seed + 29,
  });

  if (spec.theme === 'city') {
    const sidewalkPbr = createCitySidewalkPbr(spec.seed + 19);
    pbrSets.push(sidewalkPbr);
    const sidewalkMat = trackPbrMat(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: sidewalkPbr.map,
        normalMap: sidewalkPbr.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughnessMap: sidewalkPbr.roughnessMap,
        roughness: 0.92,
        metalness: 0.0,
      })
    );
    const leftSidewalk = new THREE.Mesh(
      buildCitySidewalkGeometry(spline, -1, startS, endS, 6.0, halfWidth),
      sidewalkMat
    );
    const rightSidewalk = new THREE.Mesh(
      buildCitySidewalkGeometry(spline, 1, startS, endS, 6.0, halfWidth),
      sidewalkMat
    );
    leftSidewalk.receiveShadow = true;
    rightSidewalk.receiveShadow = true;
    group.add(leftSidewalk, rightSidewalk);

    const leftHills = new THREE.Mesh(
      buildCityBackdropHillsGeometry(spline, noise, -1, startS, endS, 10.0, halfWidth),
      splatTerrainMat
    );
    const rightHills = new THREE.Mesh(
      buildCityBackdropHillsGeometry(spline, noise, 1, startS, endS, 10.0, halfWidth),
      splatTerrainMat
    );
    splatTerrainMat.applyToMesh(leftHills);
    splatTerrainMat.applyToMesh(rightHills);
    group.add(leftHills, rightHills);
  } else {
    const leftTerrain = new THREE.Mesh(
      buildTerrainSideGeometry(spline, noise, spec, -1, startS, endS, 8.0, halfWidth),
      splatTerrainMat
    );
    const rightTerrain = new THREE.Mesh(
      buildTerrainSideGeometry(spline, noise, spec, 1, startS, endS, 8.0, halfWidth),
      splatTerrainMat
    );
    splatTerrainMat.applyToMesh(leftTerrain);
    splatTerrainMat.applyToMesh(rightTerrain);
    group.add(leftTerrain, rightTerrain);
  }

  const _sampleTmp = {};
  function sampleTrack(s, out = null) {
    const res = spline.sampleAt(
      s,
      out || {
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
      }
    );
    res.halfWidth = halfWidth;
    return res;
  }

  function getSurfaceType(s, lat = 0) {
    if (Math.abs(lat) > halfWidth - 0.35) return 'dirt';
    for (let i = 0; i < spec.wetZones.length; i += 1) {
      if (Math.abs(s - spec.wetZones[i]) < 24) return 'wet';
    }
    return 'asphalt';
  }

  function getSurfaceBump(s, lat = 0) {
    const safeS = Number.isFinite(s) ? s : 0;
    const safeLat = Number.isFinite(lat) ? lat : 0;
    const n1 = noise.fbm2D(safeS * 0.095, safeLat * 0.18, 3, 2.0, 0.5);
    const joint = Math.sin(safeS * 0.72) * 0.012;
    const offRoad = Math.max(0, Math.abs(safeLat) - (halfWidth - 0.5));
    const amp = offRoad > 0 ? 0.085 + Math.min(0.14, offRoad * 0.03) : 0.032;
    return n1 * amp + joint;
  }

  function getGroundHeight(s, lat = 0) {
    spline.sampleAt(s, _sampleTmp);
    const absLat = Math.abs(lat);
    if (absLat <= halfWidth) {
      const crown = (1 - (absLat / halfWidth) * (absLat / halfWidth)) * 0.085;
      return _sampleTmp.y + crown;
    }
    const distOut = absLat - halfWidth;
    if (spec.theme === 'city') {
      if (distOut < 0.28) return _sampleTmp.y + lerp(0.0, 0.16, distOut / 0.28);
      if (distOut < 17.4) return _sampleTmp.y + 0.185;
      const wx = _sampleTmp.x + _sampleTmp.rx * lat;
      const wz = _sampleTmp.z + _sampleTmp.rz * lat;
      const n1 = noise.fbm2D(wx * 0.016, wz * 0.016, 3, 2.0, 0.5);
      const n2 = noise.ridge2D(wx * 0.008, wz * 0.008, 3, 2.1, 0.5);
      const riseT = smoothstep(17.0, 74.0, distOut);
      return _sampleTmp.y + 0.16 + riseT * (14.5 + n2 * 18.0) + n1 * 4.2 * riseT;
    }
    if (spec.theme === 'coastal' && lat < 0) {
      return lerp(_sampleTmp.y - 0.08, -7.2, smoothstep(2.0, 24.0, distOut));
    }
    const wx = _sampleTmp.x + _sampleTmp.rx * lat;
    const wz = _sampleTmp.z + _sampleTmp.rz * lat;
    const n1 = noise.fbm2D(wx * 0.018, wz * 0.018, 4, 2.0, 0.52);
    const n2 = noise.ridge2D(wx * 0.0085, wz * 0.0085, 3, 2.1, 0.5);
    if (spec.theme === 'coastal' && lat > 0) {
      const riseT = smoothstep(2.2, 54.0, distOut);
      return _sampleTmp.y - 0.06 + riseT * (17.5 + n2 * 21.0) + n1 * 3.2 * riseT;
    }
    if (spec.theme === 'sierra') {
      const riseT = smoothstep(2.4, 62.0, distOut);
      const slopeSign = lat > 0 ? 1 : 0.45;
      return _sampleTmp.y - 0.1 + riseT * (12.5 * slopeSign + n2 * 15.0) + n1 * 3.6 * riseT;
    }
    const hillT = smoothstep(2.4, 62.0, distOut);
    return _sampleTmp.y - 0.08 + hillT * (7.2 + n2 * 10.8) + n1 * 3.4 * hillT;
  }

  const aoPadTex = createContactAoPadTexture();
  ownedTextures.push(aoPadTex);
  const aoPadGeo = new THREE.PlaneGeometry(1, 1);
  aoPadGeo.rotateX(-Math.PI * 0.5);
  const aoPadMat = new THREE.MeshBasicMaterial({
    map: aoPadTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const aoMatrices = [];
  const _m4 = new THREE.Matrix4();
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _scale = new THREE.Vector3();
  const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

  function pushAoPad(x, y, z, w, l, yaw = 0) {
    _pos.set(x, y + 0.04, z);
    _euler.set(0, yaw, 0);
    _quat.setFromEuler(_euler);
    _scale.set(w, 1, l);
    _m4.compose(_pos, _quat, _scale);
    aoMatrices.push(_m4.clone());
  }

  const railMats = [];
  const railPostMats = [];
  const railStep = 10.0;
  for (let s = 20; s < spec.length + 80; s += railStep) {
    spline.sampleAt(s, _sampleTmp);
    const needLeft =
      spec.theme === 'coastal' ||
      spec.theme === 'sierra' ||
      (spec.theme !== 'city' && _sampleTmp.curvature > 0.0022);
    const needRight =
      spec.theme === 'sierra' ||
      (spec.theme !== 'city' && _sampleTmp.curvature < -0.0022);

    const sides = [];
    if (needLeft) sides.push(-1);
    if (needRight) sides.push(1);

    for (let j = 0; j < sides.length; j += 1) {
      const side = sides[j];
      const lat = side * (halfWidth + 1.05);
      const wx = _sampleTmp.x + _sampleTmp.rx * lat;
      const wz = _sampleTmp.z + _sampleTmp.rz * lat;
      const wy = _sampleTmp.y;
      _pos.set(wx, wy + 0.68, wz);
      _euler.set(Math.atan(_sampleTmp.slope), _sampleTmp.yaw, 0);
      _quat.setFromEuler(_euler);
      _scale.set(0.16, 0.34, railStep + 0.35);
      _m4.compose(_pos, _quat, _scale);
      railMats.push(_m4.clone());

      _pos.set(wx, wy + 0.36, wz);
      _scale.set(0.14, 0.78, 0.14);
      _m4.compose(_pos, _quat, _scale);
      railPostMats.push(_m4.clone());
      pushAoPad(wx, wy, wz, 1.0, 1.4, _sampleTmp.yaw);
    }
  }

  if (railMats.length > 0) {
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x86909e,
      metalness: 0.6,
      roughness: 0.5,
    });
    const railMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), railMat, railMats.length);
    for (let i = 0; i < railMats.length; i += 1) railMesh.setMatrixAt(i, railMats[i]);
    railMesh.castShadow = true;
    railMesh.receiveShadow = true;
    group.add(railMesh);

    const postMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), railMat, railPostMats.length);
    for (let i = 0; i < railPostMats.length; i += 1) postMesh.setMatrixAt(i, railPostMats[i]);
    group.add(postMesh);
  }

  const buildingMatrices = [];
  const buildingColors = [];
  const storefrontMatrices = [];
  const corniceMatrices = [];
  const fireEscapeMatrices = [];
  const hvacMatrices = [];
  const waterTowerMatrices = [];
  const roofMatrices = [];

  const mhsSignTex = createWeatheredGarageSignTextures('MHS GARAGE', 'OUTLAW MOTO SHOP · SAN FRANCISCO', spec.seed + 83);
  ownedTextures.push(mhsSignTex.map, mhsSignTex.roughnessMap);

  const cityPalette = [0xa45745, 0x8a5143, 0x776257, 0x9c7559, 0x5d6876, 0x8d4c3e, 0x9e8b76];
  const napaPalette = [0x92392c, 0xb27044, 0xa88254];

  if (spec.theme === 'city' || spec.theme === 'peninsula' || spec.theme === 'napa') {
    const stride = spec.theme === 'city' ? 22 : spec.theme === 'peninsula' ? 56 : 74;
    for (let s = 26; s < spec.length + 60; s += stride) {
      spline.sampleAt(s, _sampleTmp);
      for (const side of [-1, 1]) {
        if (spec.theme !== 'city' && rand() > 0.62) continue;
        const w = spec.theme === 'city' ? 8.5 + rand() * 7.5 : 7 + rand() * 5;
        const d = spec.theme === 'city' ? 12.5 + rand() * 9.5 : 8 + rand() * 5;
        const h = spec.theme === 'city' ? 12 + rand() * 17 : 5 + rand() * 4.5;
        const lat = side * (halfWidth + (spec.theme === 'city' ? 4.3 : 8.5) + w * 0.5);
        const wx = _sampleTmp.x + _sampleTmp.rx * lat;
        const wz = _sampleTmp.z + _sampleTmp.rz * lat;
        const wyCenter = getGroundHeight(s, lat);
        const foundationDepth = spec.theme === 'city' ? 0.8 : 3.6;
        const wy =
          spec.theme === 'city'
            ? wyCenter
            : Math.min(
                wyCenter,
                getGroundHeight(s - d * 0.45, lat - side * w * 0.45),
                getGroundHeight(s + d * 0.45, lat - side * w * 0.45),
                getGroundHeight(s - d * 0.45, lat + side * w * 0.45),
                getGroundHeight(s + d * 0.45, lat + side * w * 0.45)
              );
        const totalH = h + foundationDepth;

        _pos.set(wx, wy + h - totalH * 0.5, wz);
        _euler.set(0, _sampleTmp.yaw, 0);
        _quat.setFromEuler(_euler);
        _scale.set(w, totalH, d);
        _m4.compose(_pos, _quat, _scale);
        buildingMatrices.push(_m4.clone());
        const pal = spec.theme === 'napa' ? napaPalette : cityPalette;
        buildingColors.push(new THREE.Color(pal[Math.floor(rand() * pal.length)]));

        const faceYaw = _sampleTmp.yaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
        const faceOffset = -side * (w * 0.5 + 0.06);
        const fx = wx + _sampleTmp.rx * faceOffset;
        const fz = wz + _sampleTmp.rz * faceOffset;

        _pos.set(fx, wy + h * 0.5, fz);
        _euler.set(0, faceYaw, 0);
        _quat.setFromEuler(_euler);
        _scale.set(d * 0.88, h * 0.9, 1);
        _m4.compose(_pos, _quat, _scale);
        storefrontMatrices.push(_m4.clone());

        if (spec.theme === 'city') {
          _pos.set(wx, wy + h - 0.25, wz);
          _euler.set(0, _sampleTmp.yaw, 0);
          _quat.setFromEuler(_euler);
          _scale.set(w + 0.75, 0.58, d + 0.75);
          _m4.compose(_pos, _quat, _scale);
          corniceMatrices.push(_m4.clone());

          if (h > 13.5 && rand() < 0.72) {
            const escShiftZ = (rand() - 0.5) * (d * 0.34);
            _pos.set(
              fx + _sampleTmp.tx * escShiftZ,
              wy + 4.4,
              fz + _sampleTmp.tz * escShiftZ
            );
            _euler.set(0, faceYaw, 0);
            _quat.setFromEuler(_euler);
            const escScaleY = clamp((h - 5.2) / 9.2, 0.85, 1.35);
            _scale.set(1.0, escScaleY, 1.0);
            _m4.compose(_pos, _quat, _scale);
            fireEscapeMatrices.push(_m4.clone());
          }

          if (rand() < 0.78) {
            _pos.set(
              wx + _sampleTmp.rx * ((rand() - 0.5) * w * 0.36) + _sampleTmp.tx * ((rand() - 0.5) * d * 0.36),
              wy + h - 0.1,
              wz + _sampleTmp.rz * ((rand() - 0.5) * w * 0.36) + _sampleTmp.tz * ((rand() - 0.5) * d * 0.36)
            );
            _euler.set(0, _sampleTmp.yaw + (rand() > 0.5 ? 0 : Math.PI * 0.5), 0);
            _quat.setFromEuler(_euler);
            const hs = 0.85 + rand() * 0.4;
            _scale.set(hs, hs, hs);
            _m4.compose(_pos, _quat, _scale);
            hvacMatrices.push(_m4.clone());
          }

          if (h > 19.0 && rand() < 0.42) {
            _pos.set(
              wx - _sampleTmp.rx * (side * w * 0.14),
              wy + h - 0.1,
              wz - _sampleTmp.rz * (side * w * 0.14)
            );
            _euler.set(0, _sampleTmp.yaw + rand() * TAU, 0);
            _quat.setFromEuler(_euler);
            const ws = 0.9 + rand() * 0.32;
            _scale.set(ws, ws, ws);
            _m4.compose(_pos, _quat, _scale);
            waterTowerMatrices.push(_m4.clone());
          }
        } else {
          _pos.set(wx, wy + h + 0.9, wz);
          _euler.set(0, _sampleTmp.yaw, 0);
          _quat.setFromEuler(_euler);
          _scale.set(w * 1.08, 2.2, d * 1.06);
          _m4.compose(_pos, _quat, _scale);
          roofMatrices.push(_m4.clone());
        }

        pushAoPad(wx, wy, wz, w * 1.25, d * 1.25, _sampleTmp.yaw);
      }
    }

    const garageSpots = spec.theme === 'city' ? [48, 378, 1280, 2138] : [82, 1340];
    const signMat = new THREE.MeshStandardMaterial({
      map: mhsSignTex.map,
      roughnessMap: mhsSignTex.roughnessMap,
      emissiveMap: mhsSignTex.map,
      emissive: 0xffd2a0,
      emissiveIntensity: 0.08,
      roughness: 0.86,
      metalness: 0.05,
    });
    const signFrameMat = new THREE.MeshStandardMaterial({
      color: 0x161920,
      roughness: 0.58,
      metalness: 0.68,
    });
    const signFrameParts = [];
    const signFaceParts = [];

    for (let i = 0; i < garageSpots.length; i += 1) {
      const gs = garageSpots[i];
      if (gs > spec.length - 40) continue;
      spline.sampleAt(gs, _sampleTmp);
      const side = i % 2 === 0 ? 1 : -1;
      const lat = side * (halfWidth + 3.96);
      const wx = _sampleTmp.x + _sampleTmp.rx * lat;
      const wz = _sampleTmp.z + _sampleTmp.rz * lat;
      const wy = _sampleTmp.y + 4.8;
      const yaw = _sampleTmp.yaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
      _pos.set(wx, wy, wz);
      _euler.set(0, yaw, 0);
      _quat.setFromEuler(_euler);
      _scale.set(1, 1, 1);
      _m4.compose(_pos, _quat, _scale);

      const housing = new THREE.BoxGeometry(8.92, 2.78, 0.3);
      housing.translate(0, 0, -0.16);
      housing.applyMatrix4(_m4);
      const hood = new THREE.BoxGeometry(9.04, 0.16, 0.72);
      hood.translate(0, 1.44, 0.18);
      hood.applyMatrix4(_m4);
      const brL = new THREE.BoxGeometry(0.18, 0.18, 0.75);
      brL.translate(-3.4, 0.9, -0.46);
      brL.applyMatrix4(_m4);
      const brR = new THREE.BoxGeometry(0.18, 0.18, 0.75);
      brR.translate(3.4, 0.9, -0.46);
      brR.applyMatrix4(_m4);
      signFrameParts.push(housing, hood, brL, brR);

      const face = new THREE.PlaneGeometry(8.6, 2.5);
      face.translate(0, 0, 0.015);
      face.applyMatrix4(_m4);
      signFaceParts.push(face);
    }

    if (signFrameParts.length > 0) {
      const signFramesMesh = new THREE.Mesh(mergeStaticGeometries(signFrameParts, true), signFrameMat);
      const signFacesMesh = new THREE.Mesh(mergeStaticGeometries(signFaceParts, true), signMat);
      group.add(signFramesMesh, signFacesMesh);
    }
  }

  if (buildingMatrices.length > 0) {
    const brickMat = trackPbrMat(
      new THREE.MeshStandardMaterial({
        map: brickPbr.map,
        normalMap: brickPbr.normalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughnessMap: brickPbr.roughnessMap,
        roughness: 0.9,
        metalness: 0.0,
      })
    );
    const bMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), brickMat, buildingMatrices.length);
    for (let i = 0; i < buildingMatrices.length; i += 1) {
      bMesh.setMatrixAt(i, buildingMatrices[i]);
      bMesh.setColorAt(i, buildingColors[i]);
    }
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    group.add(bMesh);

    const storefrontTex = createSfStorefrontTextures(spec.theme, spec.seed);
    ownedTextures.push(storefrontTex.map, storefrontTex.emissiveMap, storefrontTex.roughnessMap);
    const storefrontMat = new THREE.MeshStandardMaterial({
      map: storefrontTex.map,
      emissiveMap: storefrontTex.emissiveMap,
      emissive: 0xffcc8c,
      emissiveIntensity: 0.1,
      roughnessMap: storefrontTex.roughnessMap,
      roughness: 0.96,
      metalness: 0.04,
      envMapIntensity: 0.72,
    });
    const sfMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), storefrontMat, storefrontMatrices.length);
    for (let i = 0; i < storefrontMatrices.length; i += 1) {
      sfMesh.setMatrixAt(i, storefrontMatrices[i]);
    }
    sfMesh.receiveShadow = true;
    group.add(sfMesh);

    if (corniceMatrices.length > 0) {
      const corniceMat = new THREE.MeshStandardMaterial({
        color: 0x7e756d,
        roughness: 0.88,
        metalness: 0.04,
      });
      const cMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), corniceMat, corniceMatrices.length);
      for (let i = 0; i < corniceMatrices.length; i += 1) cMesh.setMatrixAt(i, corniceMatrices[i]);
      cMesh.castShadow = true;
      cMesh.receiveShadow = true;
      group.add(cMesh);
    }

    if (fireEscapeMatrices.length > 0) {
      const ironMat = new THREE.MeshStandardMaterial({
        color: 0x171a20,
        metalness: 0.78,
        roughness: 0.42,
      });
      const escGeo = buildFireEscapeGeometry();
      const escMesh = new THREE.InstancedMesh(escGeo, ironMat, fireEscapeMatrices.length);
      for (let i = 0; i < fireEscapeMatrices.length; i += 1) escMesh.setMatrixAt(i, fireEscapeMatrices[i]);
      escMesh.castShadow = true;
      group.add(escMesh);
    }

    if (hvacMatrices.length > 0) {
      const hvacMat = new THREE.MeshStandardMaterial({
        color: 0x87909a,
        metalness: 0.58,
        roughness: 0.48,
      });
      const hvacGeo = buildHvacUnitGeometry();
      const hvacMesh = new THREE.InstancedMesh(hvacGeo, hvacMat, hvacMatrices.length);
      for (let i = 0; i < hvacMatrices.length; i += 1) hvacMesh.setMatrixAt(i, hvacMatrices[i]);
      group.add(hvacMesh);
    }

    if (waterTowerMatrices.length > 0) {
      const towerMat = new THREE.MeshStandardMaterial({
        color: 0x6b503c,
        roughness: 0.86,
        metalness: 0.14,
      });
      const towerGeo = buildWaterTowerGeometry();
      const towerMesh = new THREE.InstancedMesh(towerGeo, towerMat, waterTowerMatrices.length);
      for (let i = 0; i < waterTowerMatrices.length; i += 1) towerMesh.setMatrixAt(i, waterTowerMatrices[i]);
      group.add(towerMesh);
    }

    if (roofMatrices.length > 0) {
      const roofMat = trackPbrMat(
        new THREE.MeshStandardMaterial({
          map: terracottaPbr.map,
          normalMap: terracottaPbr.normalMap,
          normalScale: new THREE.Vector2(0.42, 0.42),
          roughnessMap: terracottaPbr.roughnessMap,
          roughness: 0.86,
          metalness: 0.0,
        })
      );
      const roofGeo = new THREE.ConeGeometry(0.75, 1.0, 4);
      roofGeo.rotateY(Math.PI * 0.25);
      const rMesh = new THREE.InstancedMesh(roofGeo, roofMat, roofMatrices.length);
      for (let i = 0; i < roofMatrices.length; i += 1) rMesh.setMatrixAt(i, roofMatrices[i]);
      rMesh.castShadow = true;
      group.add(rMesh);
    }
  }

  if (spec.theme === 'city') {
    const cwTex = createCrosswalkDecalTexture();
    ownedTextures.push(cwTex);
    const cwMat = new THREE.MeshStandardMaterial({
      map: cwTex,
      transparent: true,
      roughness: 0.88,
      metalness: 0.0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const cwParts = [];
    for (let i = 0; i < spec.wetZones.length; i += 1) {
      const cwS = spec.wetZones[i] - 14;
      spline.sampleAt(cwS, _sampleTmp);
      const cwGeo = new THREE.PlaneGeometry(spec.roadWidth * 0.9, 3.6);
      cwGeo.rotateX(-Math.PI * 0.5);
      _pos.set(_sampleTmp.x, _sampleTmp.y + 0.092, _sampleTmp.z);
      _euler.set(Math.atan(_sampleTmp.slope), _sampleTmp.yaw, 0);
      _quat.setFromEuler(_euler);
      _scale.set(1, 1, 1);
      _m4.compose(_pos, _quat, _scale);
      cwGeo.applyMatrix4(_m4);
      cwParts.push(cwGeo);
    }
    if (cwParts.length > 0) {
      const cwMesh = new THREE.Mesh(mergeStaticGeometries(cwParts, true), cwMat);
      cwMesh.receiveShadow = true;
      group.add(cwMesh);
    }

    const manholePbr = createManholeCoverPbr(spec.seed + 511);
    pbrSets.push(manholePbr);
    const manholeMat = trackPbrMat(
      new THREE.MeshStandardMaterial({
        map: manholePbr.map,
        normalMap: manholePbr.normalMap,
        normalScale: new THREE.Vector2(1.0, 1.0),
        roughnessMap: manholePbr.roughnessMap,
        roughness: 0.62,
        metalness: 0.74,
      })
    );
    const manholeMatrices = [];
    const grateMatrices = [];
    for (let s = 30; s < spec.length + 20; s += 54) {
      spline.sampleAt(s, _sampleTmp);
      const mhLat = (Math.floor(s / 54) % 2 === 0 ? 1 : -1) * 2.15;
      const mx = _sampleTmp.x + _sampleTmp.rx * mhLat;
      const mz = _sampleTmp.z + _sampleTmp.rz * mhLat;
      const my = getGroundHeight(s, mhLat) + 0.008;
      _pos.set(mx, my, mz);
      _euler.set(Math.atan(_sampleTmp.slope), _sampleTmp.yaw, 0);
      _quat.setFromEuler(_euler);
      _scale.set(1, 1, 1);
      _m4.compose(_pos, _quat, _scale);
      manholeMatrices.push(_m4.clone());

      for (const side of [-1, 1]) {
        const gLat = side * (halfWidth - 0.36);
        const gx = _sampleTmp.x + _sampleTmp.rx * gLat;
        const gz = _sampleTmp.z + _sampleTmp.rz * gLat;
        const gy = getGroundHeight(s, gLat) + 0.01;
        _pos.set(gx, gy, gz);
        _euler.set(Math.atan(_sampleTmp.slope), _sampleTmp.yaw, 0);
        _quat.setFromEuler(_euler);
        _scale.set(0.56, 0.025, 1.05);
        _m4.compose(_pos, _quat, _scale);
        grateMatrices.push(_m4.clone());
      }
    }

    if (manholeMatrices.length > 0) {
      const mhGeo = new THREE.CylinderGeometry(0.48, 0.5, 0.026, 16);
      const mhMesh = new THREE.InstancedMesh(mhGeo, manholeMat, manholeMatrices.length);
      for (let i = 0; i < manholeMatrices.length; i += 1) mhMesh.setMatrixAt(i, manholeMatrices[i]);
      mhMesh.receiveShadow = true;
      group.add(mhMesh);
    }

    if (grateMatrices.length > 0) {
      const grateMat = new THREE.MeshStandardMaterial({
        color: 0x242830,
        metalness: 0.82,
        roughness: 0.46,
      });
      const grateMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), grateMat, grateMatrices.length);
      for (let i = 0; i < grateMatrices.length; i += 1) grateMesh.setMatrixAt(i, grateMatrices[i]);
      grateMesh.receiveShadow = true;
      group.add(grateMesh);
    }

    const catenaryGeo = buildOverheadCatenaryGeometry(spline, spec, halfWidth);
    const catenaryMat = new THREE.MeshStandardMaterial({
      color: 0x1a1d24,
      metalness: 0.72,
      roughness: 0.44,
    });
    const catenaryMesh = new THREE.Mesh(catenaryGeo, catenaryMat);
    catenaryMesh.name = 'sf-overhead-catenary-cables';
    group.add(catenaryMesh);
  }

  const foliageFactory = createBotanicalFoliageFactory({
    size: texSize,
    anisotropy: 4,
    windStrength: spec.theme === 'coastal' ? 0.28 : 0.22,
  });

  const speciesPlan =
    spec.theme === 'city'
      ? ['street-maple']
      : spec.theme === 'peninsula'
        ? ['street-maple', 'tuscan-cypress']
        : spec.theme === 'napa'
          ? ['street-maple', 'tuscan-cypress']
          : spec.theme === 'coastal'
            ? ['alpine-pine', 'tuscan-cypress']
            : ['alpine-pine', 'tuscan-cypress'];

  const treeSpecs = new Map();
  const speciesInstances = new Map();
  for (let i = 0; i < speciesPlan.length; i += 1) {
    const sp = speciesPlan[i];
    const tSpec = foliageFactory.buildTreeSpec(sp, {
      scale: 1.0,
      seed: spec.seed + 700 + i * 113,
    });
    trackPbrMat(tSpec.trunkMat);
    trackPbrMat(tSpec.canopyMat);
    treeSpecs.set(sp, tSpec);
    speciesInstances.set(sp, []);
  }

  const treePitMatrices = [];
  const treeSoilMatrices = [];
  const treeStride = spec.theme === 'city' ? 32 : 17;
  const cityGarageSigns = spec.theme === 'city' ? [48, 378, 1280, 2138] : [];

  for (let s = 18; s < spec.length + 100; s += treeStride) {
    spline.sampleAt(s, _sampleTmp);
    for (const side of [-1, 1]) {
      if (spec.theme === 'coastal' && side < 0 && rand() > 0.28) continue;
      if (
        spec.theme === 'city' &&
        cityGarageSigns.some((gs, idx) => Math.abs(s - gs) < 8 && (idx % 2 === 0 ? 1 : -1) === side)
      ) {
        continue;
      }

      const distOut =
        spec.theme === 'city'
          ? 2.15
          : 4.4 + rand() * 19.5;
      const lat = side * (halfWidth + distOut);
      const wx = _sampleTmp.x + _sampleTmp.rx * lat;
      const wz = _sampleTmp.z + _sampleTmp.rz * lat;
      const wy = getGroundHeight(s, lat);
      if (wy < -3.5) continue;

      let chosenSpecies = speciesPlan[0];
      if (speciesPlan.length > 1) {
        if (spec.theme === 'napa') {
          chosenSpecies = distOut < 9.5 || rand() < 0.52 ? 'tuscan-cypress' : 'street-maple';
        } else if (spec.theme === 'coastal') {
          chosenSpecies = rand() < 0.62 ? 'alpine-pine' : 'tuscan-cypress';
        } else if (spec.theme === 'sierra') {
          chosenSpecies = rand() < 0.82 ? 'alpine-pine' : 'tuscan-cypress';
        } else {
          chosenSpecies = rand() < 0.66 ? 'street-maple' : 'tuscan-cypress';
        }
      }

      const tSpec = treeSpecs.get(chosenSpecies);
      const rotY = rand() * TAU;
      const scBase =
        spec.theme === 'city'
          ? 0.82 + rand() * 0.24
          : spec.theme === 'sierra'
            ? 0.96 + rand() * 0.52
            : 0.85 + rand() * 0.44;
      const scXZ = scBase * (0.92 + rand() * 0.16);

      _pos.set(wx, wy - 0.08, wz);
      _euler.set((rand() - 0.5) * 0.05, rotY, (rand() - 0.5) * 0.05);
      _quat.setFromEuler(_euler);
      _scale.set(scXZ, scBase, scXZ);
      _m4.compose(_pos, _quat, _scale);
      speciesInstances.get(chosenSpecies).push(_m4.clone());

      if (spec.theme === 'city') {
        _pos.set(wx, wy + 0.01, wz);
        _euler.set(0, _sampleTmp.yaw, 0);
        _quat.setFromEuler(_euler);
        _scale.set(1, 1, 1);
        _m4.compose(_pos, _quat, _scale);
        treePitMatrices.push(_m4.clone());

        _pos.set(wx, wy + 0.025, wz);
        _scale.set(1.98, 0.05, 1.98);
        _m4.compose(_pos, _quat, _scale);
        treeSoilMatrices.push(_m4.clone());
      }

      const aoR = tSpec.contactAoRadius * scXZ * 1.45;
      pushAoPad(wx, wy, wz, aoR, aoR, rotY);
    }
  }

  for (const [sp, mats] of speciesInstances.entries()) {
    if (mats.length === 0) continue;
    const tSpec = treeSpecs.get(sp);
    const trunkMesh = new THREE.InstancedMesh(tSpec.trunkGeo, tSpec.trunkMat, mats.length);
    const canopyMesh = new THREE.InstancedMesh(tSpec.canopyGeo, tSpec.canopyMat, mats.length);
    for (let i = 0; i < mats.length; i += 1) {
      trunkMesh.setMatrixAt(i, mats[i]);
      canopyMesh.setMatrixAt(i, mats[i]);
    }
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;
    canopyMesh.castShadow = true;
    canopyMesh.receiveShadow = true;
    trunkMesh.name = `botanical-trunk-${sp}`;
    canopyMesh.name = `botanical-canopy-${sp}`;
    group.add(trunkMesh, canopyMesh);
  }

  if (treePitMatrices.length > 0) {
    const pitCurbMat = new THREE.MeshStandardMaterial({
      color: 0x736c64,
      roughness: 0.9,
      metalness: 0.04,
    });
    const pitGeo = buildTreePitGeometry();
    const pitMesh = new THREE.InstancedMesh(pitGeo, pitCurbMat, treePitMatrices.length);
    for (let i = 0; i < treePitMatrices.length; i += 1) pitMesh.setMatrixAt(i, treePitMatrices[i]);
    pitMesh.receiveShadow = true;
    group.add(pitMesh);

    const soilMat = new THREE.MeshStandardMaterial({
      color: 0x3b2d22,
      roughness: 0.96,
      metalness: 0.0,
    });
    const soilMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), soilMat, treeSoilMatrices.length);
    for (let i = 0; i < treeSoilMatrices.length; i += 1) soilMesh.setMatrixAt(i, treeSoilMatrices[i]);
    soilMesh.receiveShadow = true;
    group.add(soilMesh);
  }

  const undergrowth = createRoadsideUndergrowthAssets('california', {
    size: texSize,
    anisotropy: 4,
    sharedWindUniforms: foliageFactory.windUniforms,
    windStrength: spec.theme === 'coastal' ? 0.3 : 0.24,
  });
  trackPbrMat(undergrowth.grassMat);
  trackPbrMat(undergrowth.scatterMat);
  trackPbrMat(undergrowth.rockMat);

  const grassMatrices = [];
  const scatterMatrices = [];
  const rockMatrices = [];

  if (spec.theme !== 'city') {
    const grassStep = spec.theme === 'coastal' ? 7.0 : 9.5;
    for (let s = 12; s < spec.length + 80; s += grassStep) {
      spline.sampleAt(s, _sampleTmp);
      for (const side of [-1, 1]) {
        if (spec.theme === 'coastal' && side < 0 && rand() > 0.38) continue;
        const distOut = spec.theme === 'coastal' && side > 0 ? 1.5 + rand() * 18.0 : 1.6 + rand() * 9.5;
        const lat = side * (halfWidth + distOut);
        const wx = _sampleTmp.x + _sampleTmp.rx * lat;
        const wz = _sampleTmp.z + _sampleTmp.rz * lat;
        const wy = getGroundHeight(s, lat);
        if (wy < -3.8) continue;

        const gScale = 0.78 + rand() * 1.05;
        _pos.set(wx, wy - 0.04, wz);
        _euler.set(0, rand() * TAU, 0);
        _quat.setFromEuler(_euler);
        _scale.set(gScale * (0.9 + rand() * 0.35), gScale, gScale * (0.9 + rand() * 0.35));
        _m4.compose(_pos, _quat, _scale);
        grassMatrices.push(_m4.clone());

        if (rand() < 0.48) {
          const sLat = side * (halfWidth + 0.85 + rand() * 2.4);
          const sx = _sampleTmp.x + _sampleTmp.rx * sLat;
          const sz = _sampleTmp.z + _sampleTmp.rz * sLat;
          const sy = getGroundHeight(s, sLat);
          if (sy > -3.6) {
            const sc = 0.85 + rand() * 0.75;
            _pos.set(sx, sy + 0.02, sz);
            _euler.set(Math.atan(_sampleTmp.slope), rand() * TAU, 0);
            _quat.setFromEuler(_euler);
            _scale.set(sc, 1, sc);
            _m4.compose(_pos, _quat, _scale);
            scatterMatrices.push(_m4.clone());
          }
        }

        const rockProb =
          spec.theme === 'coastal'
            ? side > 0
              ? 0.62
              : 0.36
            : spec.theme === 'sierra'
              ? 0.38
              : 0.22;
        if (rand() < rockProb) {
          const rDist = spec.theme === 'coastal' && side > 0 ? 2.8 + rand() * 22.0 : 3.2 + rand() * 14.5;
          const rLat = side * (halfWidth + rDist);
          const rx = _sampleTmp.x + _sampleTmp.rx * rLat;
          const rz = _sampleTmp.z + _sampleTmp.rz * rLat;
          const ry = getGroundHeight(s, rLat);
          if (ry > -5.2) {
            const isCliffStrata = spec.theme === 'coastal' && side > 0 && rDist > 6.5;
            const rsc = isCliffStrata ? 1.45 + rand() * 2.1 : 0.65 + rand() * 1.45;
            _pos.set(rx, ry - 0.18, rz);
            _euler.set((rand() - 0.5) * 0.35, rand() * TAU, (rand() - 0.5) * 0.35);
            _quat.setFromEuler(_euler);
            _scale.set(
              rsc * (isCliffStrata ? 1.45 : 0.9 + rand() * 0.5),
              rsc * (isCliffStrata ? 0.82 : 0.65 + rand() * 0.45),
              rsc * (isCliffStrata ? 1.25 : 0.9 + rand() * 0.5)
            );
            _m4.compose(_pos, _quat, _scale);
            rockMatrices.push(_m4.clone());
          }
        }
      }
    }

    if (spec.theme === 'coastal') {
      for (let s = 48; s < spec.length + 40; s += 68) {
        spline.sampleAt(s, _sampleTmp);
        const stackLat = -(halfWidth + 24.0 + rand() * 26.0);
        const sx = _sampleTmp.x + _sampleTmp.rx * stackLat;
        const sz = _sampleTmp.z + _sampleTmp.rz * stackLat;
        const rsc = 2.6 + rand() * 2.8;
        _pos.set(sx, -4.8, sz);
        _euler.set(0, rand() * TAU, 0);
        _quat.setFromEuler(_euler);
        _scale.set(rsc * 1.25, rsc * 1.15, rsc * 1.1);
        _m4.compose(_pos, _quat, _scale);
        rockMatrices.push(_m4.clone());
      }
    }
  } else {
    for (let s = 40; s < spec.length; s += 44) {
      spline.sampleAt(s, _sampleTmp);
      for (const side of [-1, 1]) {
        const lat = side * (halfWidth + 24.0 + rand() * 14.0);
        const wx = _sampleTmp.x + _sampleTmp.rx * lat;
        const wz = _sampleTmp.z + _sampleTmp.rz * lat;
        const wy = getGroundHeight(s, lat);
        const rsc = 1.1 + rand() * 1.6;
        _pos.set(wx, wy - 0.15, wz);
        _euler.set(0, rand() * TAU, 0);
        _quat.setFromEuler(_euler);
        _scale.set(rsc, rsc * 0.72, rsc);
        _m4.compose(_pos, _quat, _scale);
        rockMatrices.push(_m4.clone());
      }
    }
  }

  if (grassMatrices.length > 0) {
    const grassMesh = new THREE.InstancedMesh(undergrowth.grassGeo, undergrowth.grassMat, grassMatrices.length);
    for (let i = 0; i < grassMatrices.length; i += 1) grassMesh.setMatrixAt(i, grassMatrices[i]);
    grassMesh.receiveShadow = true;
    grassMesh.name = 'california-roadside-scrub';
    group.add(grassMesh);
  }

  if (scatterMatrices.length > 0) {
    const scatterMesh = new THREE.InstancedMesh(
      undergrowth.scatterGeo,
      undergrowth.scatterMat,
      scatterMatrices.length
    );
    for (let i = 0; i < scatterMatrices.length; i += 1) scatterMesh.setMatrixAt(i, scatterMatrices[i]);
    scatterMesh.receiveShadow = true;
    group.add(scatterMesh);
  }

  if (rockMatrices.length > 0) {
    const rockMesh = new THREE.InstancedMesh(undergrowth.rockGeo, undergrowth.rockMat, rockMatrices.length);
    for (let i = 0; i < rockMatrices.length; i += 1) rockMesh.setMatrixAt(i, rockMatrices[i]);
    rockMesh.castShadow = true;
    rockMesh.receiveShadow = true;
    group.add(rockMesh);
  }

  const lampPostMatrices = [];
  const lampGlobeMatrices = [];
  const poleStride = spec.theme === 'city' ? 30 : 68;
  for (let s = 16; s < spec.length + 60; s += poleStride) {
    spline.sampleAt(s, _sampleTmp);
    const sides = spec.theme === 'city' ? [-1, 1] : [Math.floor(s / poleStride) % 2 === 0 ? 1 : -1];
    for (let j = 0; j < sides.length; j += 1) {
      const side = sides[j];
      const lat = side * (halfWidth + (spec.theme === 'city' ? 1.05 : 1.55));
      const wx = _sampleTmp.x + _sampleTmp.rx * lat;
      const wz = _sampleTmp.z + _sampleTmp.rz * lat;
      const wy = spec.theme === 'city' ? _sampleTmp.y + 0.17 : _sampleTmp.y;
      const lampYaw = _sampleTmp.yaw + (side > 0 ? 0 : Math.PI);

      _pos.set(wx, wy, wz);
      _euler.set(0, lampYaw, 0);
      _quat.setFromEuler(_euler);
      _scale.set(1, 1, 1);
      _m4.compose(_pos, _quat, _scale);
      lampPostMatrices.push(_m4.clone());

      _pos.set(
        wx - _sampleTmp.rx * side * 1.62,
        wy + 7.22,
        wz - _sampleTmp.rz * side * 1.62
      );
      _scale.set(0.24, 0.3, 0.24);
      _m4.compose(_pos, _quat, _scale);
      lampGlobeMatrices.push(_m4.clone());

      pushAoPad(wx, wy, wz, 1.35, 1.35, _sampleTmp.yaw);
    }
  }

  if (lampPostMatrices.length > 0) {
    const lampPostMat = new THREE.MeshStandardMaterial({
      color: spec.theme === 'city' ? 0x1c2128 : 0x3b4252,
      metalness: 0.78,
      roughness: 0.38,
    });
    const lampPostGeo = buildCurvedStreetlampGeometry();
    const lampPostMesh = new THREE.InstancedMesh(lampPostGeo, lampPostMat, lampPostMatrices.length);
    for (let i = 0; i < lampPostMatrices.length; i += 1) lampPostMesh.setMatrixAt(i, lampPostMatrices[i]);
    lampPostMesh.castShadow = true;
    group.add(lampPostMesh);

    const globeMat = createPhysicalAutoMaterial({
      kind: 'glass',
      color: 0xffebd0,
      emissive: 0xffb654,
      emissiveIntensity: spec.theme === 'sierra' ? 2.4 : 1.35,
      roughness: 0.14,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      opacity: 0.92,
      depthWrite: true,
    });
    const globeGeo = new THREE.SphereGeometry(1, 12, 10);
    const globeMesh = new THREE.InstancedMesh(globeGeo, globeMat, lampGlobeMatrices.length);
    for (let i = 0; i < lampGlobeMatrices.length; i += 1) globeMesh.setMatrixAt(i, lampGlobeMatrices[i]);
    group.add(globeMesh);
  }

  let aoPadMesh = null;
  if (aoMatrices.length > 0) {
    aoPadMesh = new THREE.InstancedMesh(aoPadGeo, aoPadMat, aoMatrices.length);
    for (let i = 0; i < aoMatrices.length; i += 1) aoPadMesh.setMatrixAt(i, aoMatrices[i]);
    aoPadMesh.renderOrder = 1;
    group.add(aoPadMesh);
  }

  const startBannerTex = createCheckeredBannerTexture(`CALIFORNIA · ${spec.name}`, '#f97316');
  const finishBannerTex = createCheckeredBannerTexture('FINISH · OUTLAW CHECKPOINT', '#facc15');
  ownedTextures.push(startBannerTex, finishBannerTex);

  function addGantry(atS, bannerTex) {
    spline.sampleAt(atS, _sampleTmp);
    const gantry = new THREE.Group();
    gantry.position.set(_sampleTmp.x, _sampleTmp.y, _sampleTmp.z);
    gantry.rotation.y = _sampleTmp.yaw;
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x2b3444, metalness: 0.78, roughness: 0.34 });
    const span = spec.roadWidth + 2.4;
    const bannerH = span / 6.4;
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 7.6, 0.55), pillarMat);
    pL.position.set(-span * 0.5, 3.8, 0);
    pL.castShadow = true;
    const pR = pL.clone();
    pR.position.x = span * 0.5;
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(span + 0.4, bannerH, 0.36),
      new THREE.MeshStandardMaterial({
        map: bannerTex,
        emissiveMap: bannerTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.22,
        roughness: 0.42,
        metalness: 0.1,
      })
    );
    sign.position.set(0, 6.7, 0);
    sign.castShadow = true;
    gantry.add(pL, pR, sign);
    group.add(gantry);
  }
  addGantry(16, startBannerTex);
  addGantry(spec.length, finishBannerTex);

  const reflectors = [];
  let activeReflectorId = null;
  let coastalOceanRef = null;
  const wetReflectorMeta = [];

  function selectActiveReflector(playerS) {
    const s = Number.isFinite(playerS) ? playerS : 0;
    const wetAheadMax = coastalOceanRef ? 56 : 105;
    const wetBackMax = coastalOceanRef ? 16 : 22;
    let bestId = null;
    let bestScore = Infinity;
    for (let i = 0; i < wetReflectorMeta.length; i += 1) {
      const meta = wetReflectorMeta[i];
      const ds = meta.trackS - s;
      if (ds >= -wetBackMax && ds <= wetAheadMax) {
        const score = ds >= -6 ? ds : Math.abs(ds) + 40;
        if (score < bestScore) {
          bestScore = score;
          bestId = meta.id;
        }
      }
    }
    if (!bestId && coastalOceanRef) {
      bestId = coastalOceanRef.id;
    }
    activeReflectorId = bestId;

    if (coastalOceanRef && coastalOceanRef.mesh) {
      const anchorS = clamp(s + 90, 40, spec.length + 140);
      spline.sampleAt(anchorS, _sampleTmp);
      const oceanLat = -(halfWidth + 132);
      coastalOceanRef.mesh.position.set(
        _sampleTmp.x + _sampleTmp.rx * oceanLat,
        -4.2,
        _sampleTmp.z + _sampleTmp.rz * oceanLat
      );
      coastalOceanRef.mesh.rotation.set(0, _sampleTmp.yaw, 0);
    }
  }

  if (planarManager) {
    for (let i = 0; i < spec.wetZones.length; i += 1) {
      const ws = spec.wetZones[i];
      const refId = `${spec.id}-wet-${i}`;
      spline.sampleAt(ws, _sampleTmp);
      const puddleW = spec.roadWidth * 0.84;
      const puddleL = 22.0;
      const ref = planarManager.addReflector({
        id: refId,
        width: puddleW,
        height: puddleL,
        position: [_sampleTmp.x, _sampleTmp.y + 0.11, _sampleTmp.z],
        rotation: [Math.atan(_sampleTmp.slope), _sampleTmp.yaw, 0],
        planeY: _sampleTmp.y + 0.11,
        color: spec.theme === 'sierra' ? 0x121d2d : 0x161d26,
        tintOpacity: 0.18,
        opacity: 0.92,
        puddleShape: true,
        distortion: 0.0045,
        skyHorizon: spec.skyHorizon,
        skyZenith: spec.skyZenith,
        trackS: ws,
        forwardRange: 105,
        backRange: 24,
        isLargeWater: false,
        activePredicate: (_p, _cam, entry) => activeReflectorId === entry.id,
        scene: group,
      });
      reflectors.push(ref);
      wetReflectorMeta.push({ id: refId, trackS: ws });
    }

    if (spec.theme === 'coastal') {
      spline.sampleAt(100, _sampleTmp);
      const oceanLat = -(halfWidth + 132);
      const ox = _sampleTmp.x + _sampleTmp.rx * oceanLat;
      const oz = _sampleTmp.z + _sampleTmp.rz * oceanLat;
      coastalOceanRef = planarManager.addReflector({
        id: 'pacific-cove-main',
        width: 260,
        height: 760,
        position: [ox, -4.2, oz],
        rotation: [0, _sampleTmp.yaw, 0],
        planeY: -4.2,
        color: 0x06304f,
        tintOpacity: 0.58,
        opacity: 0.98,
        puddleShape: false,
        distortion: 0.012,
        skyHorizon: 0x2a648a,
        skyZenith: 0x0e2c52,
        forwardRange: 520,
        backRange: 260,
        isLargeWater: true,
        activePredicate: (_p, _cam, entry) => activeReflectorId === entry.id,
        scene: group,
      });
      reflectors.push(coastalOceanRef);
    }

    selectActiveReflector(0);
  }

  const shaftGroup = new THREE.Group();
  shaftGroup.name = 'california-sun-shafts';
  const shaftMat = createSunShaftMaterial(
    spec.theme === 'sierra' ? 0x9fc2f8 : 0xffcb82,
    spec.theme === 'sierra' ? 0.12 : 0.15
  );
  const shaftParts = [];
  let shaftCount = 0;
  for (let s = 110; s < spec.length - 80; s += 260) {
    spline.sampleAt(s, _sampleTmp);
    const side = shaftCount % 2 === 0 ? -1 : 1;
    const lat = side * (halfWidth + 4.0);
    const wx = _sampleTmp.x + _sampleTmp.rx * lat;
    const wz = _sampleTmp.z + _sampleTmp.rz * lat;
    const part = new THREE.PlaneGeometry(16, 44);
    _pos.set(wx, _sampleTmp.y + 18, wz);
    _euler.set(0.18, _sampleTmp.yaw + side * 0.42, side * 0.36);
    _quat.setFromEuler(_euler);
    _scale.set(1, 1, 1);
    _m4.compose(_pos, _quat, _scale);
    part.applyMatrix4(_m4);
    shaftParts.push(part);
    shaftCount += 1;
  }
  if (shaftParts.length > 0) {
    const shaftMesh = new THREE.Mesh(mergeStaticGeometries(shaftParts, true), shaftMat);
    shaftMesh.renderOrder = 4;
    shaftGroup.add(shaftMesh);
  }
  group.add(shaftGroup);

  function updateWind(dt) {
    foliageFactory.updateWind(dt);
  }

  function setFxState(fx = {}) {
    const pbrOn = fx.pbr !== false;
    for (let i = 0; i < pbrMaterials.length; i += 1) {
      const m = pbrMaterials[i];
      const src = m.userData._pbrSource;
      if (!src) continue;
      m.normalMap = pbrOn ? src.normalMap : null;
      m.roughnessMap = pbrOn ? src.roughnessMap : null;
      m.needsUpdate = true;
    }
    if (splatTerrainMat && splatTerrainMat.splatUniforms && splatTerrainMat.splatUniforms.uNormalStrength) {
      splatTerrainMat.splatUniforms.uNormalStrength.value = pbrOn ? 0.92 : 0.0;
    }
    if (aoPadMesh) aoPadMesh.visible = fx.shadows !== false;
    shaftGroup.visible = fx.volumetric !== false;
    const waterOn = fx.water !== false;
    for (let i = 0; i < reflectors.length; i += 1) {
      if (reflectors[i] && reflectors[i].mesh) reflectors[i].mesh.visible = waterOn;
    }
  }

  function dispose() {
    if (group.parent) group.parent.remove(group);
    foliageFactory.dispose();
    undergrowth.dispose();
    splatTerrainMat.dispose();
    group.traverse((obj) => {
      if (obj.isMesh) {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (let i = 0; i < mats.length; i += 1) {
            if (mats[i] && typeof mats[i].dispose === 'function') mats[i].dispose();
          }
        }
      }
    });
    for (let i = 0; i < pbrSets.length; i += 1) pbrSets[i].dispose();
    for (let i = 0; i < ownedTextures.length; i += 1) ownedTextures[i].dispose();
  }

  return {
    id: spec.id,
    spec,
    group,
    spline,
    noise,
    foliageFactory,
    undergrowth,
    length: spec.length,
    displayMiles: spec.displayMiles,
    roadWidth: spec.roadWidth,
    halfWidth,
    shaftCount,
    reflectors,
    pbrSets,
    sampleTrack,
    getSurfaceType,
    getSurfaceBump,
    getGroundHeight,
    updateWind,
    selectActiveReflector,
    setFxState,
    dispose,
  };
}
