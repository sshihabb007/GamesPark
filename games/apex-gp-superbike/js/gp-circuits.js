import {
  THREE,
  PerlinNoise2D,
  SplineRoad,
  createGaussianSobelPBR,
  createVolumetricBeam,
  createBotanicalFoliageFactory,
  createRoadsideUndergrowthAssets,
  createPhotorealRoadPBR,
  createBiomeSplatTerrain,
  createPhysicalAutoMaterial,
} from '../../../js/three-realism-suite.js';

const HAS_DOM =
  typeof document !== 'undefined' && typeof document.createElement === 'function';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mergeStaticBatch(entries) {
  let totalVerts = 0;
  let totalIdx = 0;
  const prepared = [];

  for (let i = 0; i < entries.length; i += 1) {
    const { geo, matrix } = entries[i];
    if (!geo || !geo.attributes || !geo.attributes.position) continue;
    const g = geo.clone();
    let flipWinding = false;
    if (matrix) {
      flipWinding = matrix.determinant() < 0;
      g.applyMatrix4(matrix);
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

export const CIRCUIT_CONFIGS = Object.freeze({
  'mugello-tuscany': Object.freeze({
    id: 'mugello-tuscany',
    name: 'Mugello Tuscany',
    shortTitle: 'MUGELLO TUSCANY GP',
    bannerText: 'MHS GP · MUGELLO',
    tagline: '5.25 km · 15 Turns · Tuscan Sun',
    biomePreset: 'tuscan-gp',
    gradePreset: 'tuscan-gp',
    terrainBiome: 'tuscan-gp',
    undergrowthBiome: 'tuscan-gp',
    roadStyle: 'gp-circuit-tarmac',
    primaryTreeSpecies: 'tuscan-cypress',
    secondaryTreeSpecies: 'street-maple',
    wetness: 0.08,
    headlightIntensity: 0.04,
    fogColor: 0xc2d5e8,
    fogDensity: 0.00088,
    aerialStrength: 0.22,
    aerialColor: 0x9ab4cc,
    aerialStart: 64,
    aerialEnd: 340,
    sunColor: 0xffe0ad,
    sunIntensity: 2.65,
    hemiSky: 0xbcdcf8,
    hemiGround: 0x4f5236,
    hemiIntensity: 0.56,
    ambientColor: 0x8b9282,
    ambientIntensity: 0.11,
    halfWidth: 7.4,
    kerbStyle: 'italian',
    apronColor: 0x1a6e42,
    gravelColor: 0xc6b494,
    grassBase: 0x4e6434,
    grassHill: 0x6b7742,
    grandstandRoof: 0xdbe2ec,
    grandstandAccent: 0xe11d48,
    seed: 3901,
    controlPoints: Object.freeze([
      [0, 0.0, 350],
      [0, 0.0, 0],
      [0, 0.4, -390],
      [26, 1.4, -530],
      [120, 2.6, -595],
      [212, 3.6, -515],
      [198, 4.8, -390],
      [128, 5.8, -275],
      [202, 7.0, -148],
      [338, 9.2, -120],
      [456, 12.8, -200],
      [576, 16.2, -118],
      [606, 13.8, 46],
      [506, 9.6, 186],
      [452, 7.2, 328],
      [360, 5.0, 450],
      [208, 2.8, 516],
      [78, 1.2, 490],
      [10, 0.3, 434],
    ]),
    cornerDefs: Object.freeze([
      { name: '1 · San Donato', frac: 0.27, dir: 1, targetKmh: 94 },
      { name: '2 · Luco', frac: 0.38, dir: -1, targetKmh: 146 },
      { name: '3 · Poggio Secco', frac: 0.45, dir: 1, targetKmh: 158 },
      { name: '4 · Materassi', frac: 0.52, dir: -1, targetKmh: 142 },
      { name: '5 · Casanova', frac: 0.59, dir: 1, targetKmh: 174 },
      { name: '6 · Arrabbiata', frac: 0.67, dir: 1, targetKmh: 186 },
      { name: '7 · Biondetti', frac: 0.79, dir: -1, targetKmh: 152 },
      { name: '8 · Bucine', frac: 0.90, dir: -1, targetKmh: 118 },
    ]),
  }),
  'silverstone-dusk': Object.freeze({
    id: 'silverstone-dusk',
    name: 'Silverstone Dusk',
    shortTitle: 'SILVERSTONE BRITISH GP',
    bannerText: 'MHS GP · SILVERSTONE',
    tagline: '5.90 km · 18 Turns · Golden Dusk',
    biomePreset: 'california-sunset',
    gradePreset: 'california-sunset',
    terrainBiome: 'autumn-uk',
    undergrowthBiome: 'autumn-uk',
    roadStyle: 'gp-circuit-tarmac',
    primaryTreeSpecies: 'street-maple',
    secondaryTreeSpecies: 'autumn-oak',
    wetness: 0.18,
    headlightIntensity: 0.18,
    fogColor: 0x5c4252,
    fogDensity: 0.00125,
    aerialStrength: 0.28,
    aerialColor: 0x8f6052,
    aerialStart: 54,
    aerialEnd: 290,
    sunColor: 0xffaa5c,
    sunIntensity: 2.35,
    hemiSky: 0xd49678,
    hemiGround: 0x2f2d38,
    hemiIntensity: 0.50,
    ambientColor: 0x6b5865,
    ambientIntensity: 0.10,
    halfWidth: 7.8,
    kerbStyle: 'british',
    apronColor: 0x1e40af,
    gravelColor: 0x9b9286,
    grassBase: 0x3b4f2e,
    grassHill: 0x4f5a36,
    grandstandRoof: 0x334155,
    grandstandAccent: 0x38bdf8,
    seed: 3902,
    controlPoints: Object.freeze([
      [0, 0.0, 352],
      [0, 0.0, 0],
      [0, 0.2, -382],
      [50, 0.6, -536],
      [198, 1.2, -618],
      [370, 1.5, -544],
      [438, 2.0, -382],
      [338, 2.4, -228],
      [418, 2.6, -66],
      [576, 2.0, 44],
      [650, 1.5, 242],
      [546, 1.0, 426],
      [352, 0.7, 536],
      [164, 0.4, 518],
      [38, 0.2, 452],
    ]),
    cornerDefs: Object.freeze([
      { name: '1 · Abbey', frac: 0.25, dir: 1, targetKmh: 184 },
      { name: '2 · Brooklands', frac: 0.36, dir: 1, targetKmh: 122 },
      { name: '3 · Copse', frac: 0.46, dir: 1, targetKmh: 196 },
      { name: '4 · Maggotts', frac: 0.54, dir: -1, targetKmh: 178 },
      { name: '5 · Becketts', frac: 0.61, dir: 1, targetKmh: 142 },
      { name: '6 · Hangar Straight', frac: 0.72, dir: 1, targetKmh: 245 },
      { name: '7 · Stowe', frac: 0.82, dir: 1, targetKmh: 132 },
      { name: '8 · Club', frac: 0.91, dir: -1, targetKmh: 112 },
    ]),
  }),
  'sepang-wet': Object.freeze({
    id: 'sepang-wet',
    name: 'Sepang Wet',
    shortTitle: 'SEPANG MONSOON GP',
    bannerText: 'MHS GP · SEPANG WET',
    tagline: '5.54 km · 15 Turns · Monsoon Spray',
    biomePreset: 'wet-twilight',
    gradePreset: 'wet-twilight',
    terrainBiome: 'tuscan-gp',
    undergrowthBiome: 'tuscan-gp',
    roadStyle: 'wet-gp-tarmac',
    primaryTreeSpecies: 'street-maple',
    secondaryTreeSpecies: 'tuscan-cypress',
    wetness: 0.95,
    headlightIntensity: 0.30,
    fogColor: 0x1b2b3b,
    fogDensity: 0.00155,
    aerialStrength: 0.30,
    aerialColor: 0x23384d,
    aerialStart: 42,
    aerialEnd: 235,
    sunColor: 0x9ec8eb,
    sunIntensity: 1.95,
    hemiSky: 0x5d84a8,
    hemiGround: 0x1a252a,
    hemiIntensity: 0.54,
    ambientColor: 0x455c70,
    ambientIntensity: 0.12,
    halfWidth: 8.1,
    kerbStyle: 'sepang',
    apronColor: 0x0f5f58,
    gravelColor: 0x6f685f,
    grassBase: 0x20472c,
    grassHill: 0x295636,
    grandstandRoof: 0xe6edf5,
    grandstandAccent: 0x06b6d4,
    seed: 3903,
    controlPoints: Object.freeze([
      [0, 0.0, 392],
      [0, 0.0, 0],
      [0, 0.3, -438],
      [56, 1.1, -586],
      [192, 2.0, -604],
      [234, 2.8, -460],
      [160, 3.5, -278],
      [270, 4.1, -106],
      [460, 3.2, -82],
      [580, 2.4, 82],
      [552, 1.6, 312],
      [404, 1.0, 482],
      [220, 0.6, 566],
      [62, 0.3, 506],
    ]),
    cornerDefs: Object.freeze([
      { name: '1 · Pangkor Laut', frac: 0.27, dir: 1, targetKmh: 92 },
      { name: '2 · KLIA Curve', frac: 0.37, dir: -1, targetKmh: 126 },
      { name: '3 · Langkawi', frac: 0.46, dir: 1, targetKmh: 168 },
      { name: '4 · Genting Sweep', frac: 0.55, dir: -1, targetKmh: 152 },
      { name: '5 · Penang Hairpin', frac: 0.64, dir: 1, targetKmh: 108 },
      { name: '6 · Back Straight', frac: 0.74, dir: 1, targetKmh: 238 },
      { name: '7 · Berjaya', frac: 0.83, dir: 1, targetKmh: 146 },
      { name: '8 · Sunway Hairpin', frac: 0.92, dir: -1, targetKmh: 98 },
    ]),
  }),
});

export function getCircuitConfig(id) {
  return CIRCUIT_CONFIGS[id] || CIRCUIT_CONFIGS['mugello-tuscany'];
}

function createBannerTexture(text, subText, bgHex, accentHex) {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([18, 24, 38, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 1024, 256);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 1024, 22);
  ctx.fillRect(0, 234, 1024, 22);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let x = -60; x < 1100; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 22);
    ctx.lineTo(x + 28, 22);
    ctx.lineTo(x - 14, 234);
    ctx.lineTo(x - 42, 234);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 900 84px Impact, "Arial Black", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 512, subText ? 104 : 130);
  if (subText) {
    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 38px system-ui, sans-serif';
    ctx.fillText(subText, 512, 184);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createKerbTexture(style) {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([220, 40, 40, 255]), 1, 1, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  const palette =
    style === 'italian'
      ? ['#c81e2b', '#eceff4', '#187c3e', '#eceff4']
      : style === 'sepang'
        ? ['#0369a1', '#e2e8f0', '#0f172a', '#e2e8f0']
        : ['#c81e2b', '#eceff4', '#111827', '#eceff4'];
  const bandH = 256 / palette.length;
  for (let i = 0; i < palette.length; i += 1) {
    ctx.fillStyle = palette[i];
    ctx.fillRect(0, i * bandH, 128, bandH);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.24)';
  for (let y = 0; y < 256; y += 16) {
    ctx.fillRect(0, y, 128, 3);
  }
  ctx.fillStyle = 'rgba(18,20,24,0.18)';
  ctx.fillRect(0, 0, 18, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createStartGridTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([240, 240, 240, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  const sq = 16;
  for (let y = 0; y < 64; y += sq) {
    for (let x = 0; x < 256; x += sq) {
      ctx.fillStyle = ((x / sq + y / sq) & 1) === 0 ? '#e6ebf2' : '#121824';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createRacingLineChevronTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 220]), 1, 1, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(28, 0, 72, 128);
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.beginPath();
  ctx.moveTo(64, 14);
  ctx.lineTo(110, 68);
  ctx.lineTo(94, 86);
  ctx.lineTo(64, 50);
  ctx.lineTo(34, 86);
  ctx.lineTo(18, 68);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createBrakingZoneTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([14, 14, 16, 110]), 1, 1, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 512);
  const tracks = [76, 108, 134, 158, 184];
  for (let i = 0; i < tracks.length; i += 1) {
    const cx = tracks[i];
    const width = i === 2 ? 32 : 16 + (i % 2) * 8;
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, 'rgba(10,11,14,0.0)');
    grad.addColorStop(0.18, 'rgba(10,11,14,0.30)');
    grad.addColorStop(0.62, 'rgba(8,9,12,0.68)');
    grad.addColorStop(0.88, 'rgba(10,11,14,0.44)');
    grad.addColorStop(1.0, 'rgba(10,11,14,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - width * 0.5, 0, width, 512);
  }
  for (let s = 0; s < 26; s += 1) {
    const sx = 54 + ((s * 37) % 148);
    const sy = 80 + ((s * 73) % 340);
    const sh = 42 + ((s * 29) % 95);
    ctx.fillStyle = 'rgba(6,7,10,0.32)';
    ctx.fillRect(sx, sy, 3 + (s % 4), sh);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createCatchFenceTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([150, 160, 170, 90]), 1, 1, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(192,202,214,0.52)';
  ctx.lineWidth = 2;
  for (let y = 8; y < 128; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(176,188,202,0.44)';
  ctx.lineWidth = 1.5;
  for (let x = 0; x < 128; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 16, 128);
    ctx.moveTo(x + 16, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(210,220,232,0.75)';
  ctx.fillRect(0, 0, 128, 4);
  ctx.fillRect(0, 62, 128, 3);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createSponsorBoardTexture(title, bg, fg, stripe) {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([220, 40, 60, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = stripe;
  ctx.fillRect(0, 0, 512, 14);
  ctx.fillRect(0, 114, 512, 14);
  ctx.fillStyle = fg;
  ctx.font = 'italic 900 52px Impact, "Arial Black", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createBrakeMarkerTexture(distMeters) {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([240, 240, 240, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f4f6fa';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 256, 24);
  ctx.fillRect(0, 232, 256, 24);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 240);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 108px Impact, "Arial Black", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(distMeters), 128, 114);
  ctx.fillStyle = '#dc2626';
  ctx.font = '900 42px system-ui, sans-serif';
  ctx.fillText('METERS', 128, 192);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createCrowdTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([140, 120, 130, 255]), 1, 1, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b2434';
  ctx.fillRect(0, 0, 512, 256);
  const jerseys = [
    '#b91c2c',
    '#ca9a1a',
    '#0e88a6',
    '#d8e0ea',
    '#248a46',
    '#c85e18',
    '#2a5ca8',
    '#64748b',
    '#991b1b',
    '#2c84b4',
    '#334155',
    '#475569',
  ];
  const skins = ['#d8a98a', '#c68c66', '#deb798', '#a66d48', '#cc9874'];
  let seed = 8821;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let row = 0; row < 10; row += 1) {
    const y0 = row * 25.6;
    ctx.fillStyle = row % 2 === 0 ? '#273140' : '#1d2634';
    ctx.fillRect(0, y0, 512, 25);
    ctx.fillStyle = 'rgba(0,0,0,0.44)';
    ctx.fillRect(0, y0 + 20, 512, 5.6);
    for (let col = 0; col < 52; col += 1) {
      if (col % 17 === 0) continue;
      if (rand() < 0.12) continue;
      const x = col * 9.8 + (rand() - 0.5) * 2.2;
      const shirt = jerseys[Math.floor(rand() * jerseys.length)];
      const skin = skins[Math.floor(rand() * skins.length)];
      ctx.fillStyle = shirt;
      ctx.fillRect(x, y0 + 10, 7.2, 11);
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(x + 3.6, y0 + 6.8, 3.0, 0, Math.PI * 2);
      ctx.fill();
      if (rand() < 0.22) {
        ctx.fillStyle = jerseys[Math.floor(rand() * jerseys.length)];
        ctx.fillRect(x + 0.5, y0 + 3.2, 6.2, 2.2);
      }
    }
  }
  ctx.fillStyle = '#334155';
  ctx.fillRect(160, 0, 14, 256);
  ctx.fillRect(344, 0, 14, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createTimingTowerTexture(circuitLabel) {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([16, 26, 40, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#070c16';
  ctx.fillRect(0, 0, 256, 512);
  ctx.fillStyle = '#e11d48';
  ctx.fillRect(0, 0, 256, 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 900 32px Impact, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MHS GP LIVE', 128, 34);
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText(circuitLabel, 128, 54);
  const rows = [
    ['01', 'SHI', '#07', '#06b6d4'],
    ['02', 'MMQ', '#93', '#f97316'],
    ['03', 'ROS', '#46', '#facc15'],
    ['04', 'QUA', '#20', '#14b8a6'],
    ['05', 'DOV', '#04', '#dc2626'],
    ['06', 'VIN', '#12', '#3b82f6'],
    ['07', 'RIN', '#42', '#0ea5e9'],
    ['08', 'MIL', '#43', '#e11d48'],
    ['09', 'CRU', '#35', '#22c55e'],
    ['10', 'AMQ', '#73', '#60a5fa'],
  ];
  ctx.textAlign = 'left';
  for (let i = 0; i < rows.length; i += 1) {
    const y = 78 + i * 42;
    ctx.fillStyle = i === 0 ? 'rgba(6,182,212,0.22)' : i % 2 === 0 ? '#0d1524' : '#09101c';
    ctx.fillRect(10, y, 236, 36);
    ctx.fillStyle = rows[i][3];
    ctx.fillRect(10, y, 8, 36);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.fillText(rows[i][0], 26, y + 25);
    ctx.fillStyle = i === 0 ? '#38bdf8' : '#e2e8f0';
    ctx.fillText(rows[i][1], 74, y + 25);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText(rows[i][2], 184, y + 25);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createPitFasciaTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([16, 22, 34, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0c1322';
  ctx.fillRect(0, 0, 1024, 128);
  const teams = [
    ['MHS FACTORY #07', '#06b6d4'],
    ['DESMO CORSE #93', '#dc2626'],
    ['COBALT GP #46', '#2563eb'],
    ['APEX MINT #20', '#10b981'],
    ['RC16 AERO #88', '#f97316'],
    ['TITANIUM GP #01', '#eab308'],
  ];
  const segW = 1024 / teams.length;
  for (let i = 0; i < teams.length; i += 1) {
    const x0 = i * segW;
    ctx.fillStyle = teams[i][1];
    ctx.fillRect(x0 + 4, 8, segW - 8, 16);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x0 + 4, 8, segW - 8, 112);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'italic 900 18px Impact, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(teams[i][0], x0 + segW * 0.5, 72);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createCircuit({
  circuitId = 'mugello-tuscany',
  scene = null,
  planarManager = null,
  qualityTier = 'high',
} = {}) {
  const cfg = getCircuitConfig(circuitId);
  const noise = new PerlinNoise2D(cfg.seed);
  const spline = new SplineRoad({
    points: cfg.controlPoints,
    closed: true,
    width: cfg.halfWidth * 2,
    lutSamplesPerSeg: 28,
    searchRadius: 96,
  });

  const totalLength = spline._totalLength;
  const halfWidth = cfg.halfWidth;
  const group = new THREE.Group();
  group.name = `circuit-${cfg.id}`;

  const corners = cfg.cornerDefs.map((cd, idx) => {
    const sApex = ((cd.frac * totalLength) % totalLength + totalLength) % totalLength;
    return {
      index: idx,
      name: cd.name,
      sApex,
      dir: cd.dir,
      targetKmh: cd.targetKmh,
    };
  });

  function wrapS(s) {
    if (!Number.isFinite(s)) return 0;
    return ((s % totalLength) + totalLength) % totalLength;
  }

  function signedDeltaS(targetS, refS) {
    let d = wrapS(targetS) - wrapS(refS);
    const half = totalLength * 0.5;
    if (d > half) d -= totalLength;
    if (d < -half) d += totalLength;
    return d;
  }

  const _sampleTmp = {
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

  function sampleTrack(s, out = null) {
    return spline.sampleAt(wrapS(s), out);
  }

  const PROFILE_SAMPLES = 360;
  const profileCurv = new Float32Array(PROFILE_SAMPLES);
  const profileRecKmh = new Float32Array(PROFILE_SAMPLES);
  const profileIdealLat = new Float32Array(PROFILE_SAMPLES);
  const profileX = new Float32Array(PROFILE_SAMPLES);
  const profileY = new Float32Array(PROFILE_SAMPLES);
  const profileZ = new Float32Array(PROFILE_SAMPLES);

  for (let i = 0; i < PROFILE_SAMPLES; i += 1) {
    const s = (i / PROFILE_SAMPLES) * totalLength;
    const sp = sampleTrack(s, _sampleTmp);
    profileX[i] = sp.x;
    profileY[i] = sp.y;
    profileZ[i] = sp.z;
    profileCurv[i] = sp.curvature;
    const absCurv = Math.abs(sp.curvature);
    const baseKmh = clamp(328 / (1 + absCurv * 68), 86, 326);
    profileRecKmh[i] = baseKmh;
  }

  for (let c = 0; c < corners.length; c += 1) {
    const corner = corners[c];
    for (let i = 0; i < PROFILE_SAMPLES; i += 1) {
      const s = (i / PROFILE_SAMPLES) * totalLength;
      const ds = Math.abs(signedDeltaS(s, corner.sApex));
      if (ds < 68) {
        const w = Math.cos((ds / 68) * Math.PI * 0.5);
        profileRecKmh[i] = Math.min(
          profileRecKmh[i],
          lerp(profileRecKmh[i], corner.targetKmh, w * w)
        );
      }
    }
  }

  const wetSpeedFactor = cfg.wetness > 0.6 ? 0.92 : 1.0;
  for (let i = 0; i < PROFILE_SAMPLES; i += 1) {
    profileRecKmh[i] *= wetSpeedFactor;
  }

  for (let pass = 0; pass < 3; pass += 1) {
    for (let i = PROFILE_SAMPLES - 1; i >= 0; i -= 1) {
      const next = (i + 1) % PROFILE_SAMPLES;
      const segLen = totalLength / PROFILE_SAMPLES;
      const vNext = profileRecKmh[next] / 3.6;
      const maxBrakeDecel = cfg.wetness > 0.6 ? 12.2 : 15.8;
      const vAllow = Math.sqrt(vNext * vNext + 2 * maxBrakeDecel * segLen);
      const kmhAllow = vAllow * 3.6;
      if (profileRecKmh[i] > kmhAllow) {
        profileRecKmh[i] = kmhAllow;
      }
    }
  }

  for (let i = 0; i < PROFILE_SAMPLES; i += 1) {
    const prev = (i - 3 + PROFILE_SAMPLES) % PROFILE_SAMPLES;
    const next = (i + 3) % PROFILE_SAMPLES;
    const avgC = (profileCurv[prev] + profileCurv[i] * 2 + profileCurv[next]) * 0.25;
    profileIdealLat[i] = clamp(avgC * 230, -halfWidth * 0.66, halfWidth * 0.66);
  }

  function sampleProfileArray(arr, s) {
    const f = (wrapS(s) / totalLength) * PROFILE_SAMPLES;
    const i0 = Math.floor(f) % PROFILE_SAMPLES;
    const i1 = (i0 + 1) % PROFILE_SAMPLES;
    const t = f - Math.floor(f);
    return arr[i0] + (arr[i1] - arr[i0]) * t;
  }

  function getRecommendedSpeedAtS(s) {
    return sampleProfileArray(profileRecKmh, s);
  }

  function getRacingLineLatAtS(s) {
    return sampleProfileArray(profileIdealLat, s);
  }

  function getCornerAtS(s) {
    const ws = wrapS(s);
    let best = corners[0];
    let bestDist = Infinity;
    for (let i = 0; i < corners.length; i += 1) {
      const ds = signedDeltaS(corners[i].sApex, ws);
      const score = ds >= -55 ? Math.abs(ds) : Math.abs(ds) + 180;
      if (score < bestDist) {
        bestDist = score;
        best = corners[i];
      }
    }
    return best;
  }

  function getSurfaceType(s, lat = 0) {
    const absLat = Math.abs(Number(lat) || 0);
    if (absLat > halfWidth + 2.35) return 'gravel';
    if (absLat > halfWidth - 0.15) return 'kerb';
    if (cfg.wetness > 0.65) return 'wet';
    return 'asphalt';
  }

  function getSurfaceBump(s, lat = 0) {
    const ws = wrapS(s);
    const l = Number(lat) || 0;
    const surf = getSurfaceType(ws, l);
    const base = noise.fbm2D(ws * 0.045, l * 0.12, 3) * 0.024;
    if (surf === 'kerb') {
      return base + Math.sin(ws * 3.1) * 0.052 + 0.025;
    }
    if (surf === 'gravel') {
      return base + noise.noise2D(ws * 0.55, l * 0.55) * 0.11;
    }
    return base;
  }

  function getWorldPos(s, lat = 0, out = null) {
    const res = out || { x: 0, y: 0, z: 0 };
    const sp = sampleTrack(s, _sampleTmp);
    const l = Number(lat) || 0;
    const bankY = Math.sin(clamp(sp.curvature * 14, -0.08, 0.08)) * -l * 0.25;
    res.x = sp.x + sp.rx * l;
    res.y = sp.y + bankY;
    res.z = sp.z + sp.rz * l;
    return res;
  }

  const hiTexSize = qualityTier === 'eco' ? 256 : 512;
  const medTexSize = qualityTier === 'eco' ? 128 : 256;
  const isWetCircuit = cfg.wetness > 0.65;

  const roadPbr = createPhotorealRoadPBR(cfg.roadStyle, {
    size: hiTexSize,
    repeatX: 1,
    repeatY: 1,
    anisotropy: 8,
    markings: true,
    seed: cfg.seed + 11,
  });

  const gravelPbr = createGaussianSobelPBR({
    size: hiTexSize,
    repeatX: 4,
    repeatY: Math.round(totalLength / 15),
    anisotropy: 8,
    smoothPasses: 1,
    normalStrength: 0.92,
    seed: cfg.seed + 23,
    draw(ctx, w, h, helpers) {
      const baseCol = new THREE.Color(cfg.gravelColor);
      const br = baseCol.r * 255;
      const bg = baseCol.g * 255;
      const bb = baseCol.b * 255;
      const useImg = HAS_DOM && typeof ctx.createImageData === 'function';
      const img = useImg ? ctx.createImageData(w, h) : null;
      const px = img ? img.data : null;

      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const row = y * w;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const idx = row + x;
          const coarsePebble = helpers.tileNoise(u, v, 44, 44, cfg.seed + 23);
          const fineGrit = helpers.tileNoise(u, v, 88, 88, cfg.seed + 83);
          const rakeWave =
            Math.sin(u * Math.PI * 16 + helpers.tileFbm(u, v, 4, 8, 2, cfg.seed + 61) * 1.4) * 0.5 +
            0.5;
          const pebbleBlend = coarsePebble * 0.62 + fineGrit * 0.38;
          helpers.height[idx] = helpers.clamp(
            0.35 + pebbleBlend * 0.42 + rakeWave * 0.22,
            0,
            1
          );
          helpers.roughness[idx] = helpers.clamp(
            0.95 + (pebbleBlend - 0.5) * 0.04,
            0.93,
            0.99
          );
          if (px) {
            const delta = (coarsePebble - 0.5) * 38 + (fineGrit - 0.5) * 20 + (rakeWave - 0.5) * 16;
            const o = idx * 4;
            px[o] = helpers.clamp(Math.round(br + delta), 36, 232);
            px[o + 1] = helpers.clamp(Math.round(bg + delta * 0.92), 36, 224);
            px[o + 2] = helpers.clamp(Math.round(bb + delta * 0.84), 32, 212);
            px[o + 3] = 255;
          }
        }
      }
      if (img) ctx.putImageData(img, 0, 0);
    },
  });

  const concretePbr = createGaussianSobelPBR({
    preset: 'brick-wall',
    size: medTexSize,
    repeatX: 4,
    repeatY: 2,
    anisotropy: 8,
    color: 0xc8d0da,
    seed: cfg.seed + 37,
  });

  const pbrSets = [roadPbr, gravelPbr, concretePbr];

  const roadMat = new THREE.MeshStandardMaterial({
    color: isWetCircuit ? 0x8ea2b4 : 0xffffff,
    map: roadPbr.map,
    normalMap: roadPbr.normalMap,
    normalScale: isWetCircuit ? new THREE.Vector2(0.12, 0.12) : new THREE.Vector2(0.26, 0.26),
    roughnessMap: roadPbr.roughnessMap,
    roughness: 1.0,
    metalness: isWetCircuit ? 0.06 : 0.02,
  });

  const kerbTex = createKerbTexture(cfg.kerbStyle);
  kerbTex.repeat.set(1, Math.round(totalLength / 10));
  const kerbMat = new THREE.MeshStandardMaterial({
    map: kerbTex,
    normalMap: concretePbr.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: isWetCircuit ? 0.38 : 0.84,
    metalness: 0.02,
  });

  const apronMat = new THREE.MeshStandardMaterial({
    color: cfg.apronColor,
    normalMap: roadPbr.normalMap,
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: isWetCircuit ? 0.48 : 0.91,
    metalness: 0.01,
  });

  const gravelMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: gravelPbr.map,
    normalMap: gravelPbr.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: gravelPbr.roughnessMap,
    roughness: 1.0,
    metalness: 0.0,
  });

  const barrierMat = new THREE.MeshStandardMaterial({
    color: 0xdce2ea,
    map: concretePbr.map,
    normalMap: concretePbr.normalMap,
    normalScale: new THREE.Vector2(0.38, 0.38),
    roughnessMap: concretePbr.roughnessMap,
    roughness: 0.88,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const terrainMat = createBiomeSplatTerrain(cfg.terrainBiome, {
    size: hiTexSize,
    uvScale: 0.088,
    cliffUvScale: 0.072,
    slopeStart: 0.17,
    slopeEnd: 0.45,
    peakHeightStart: cfg.id === 'sepang-wet' ? 42 : 10,
    peakHeightEnd: cfg.id === 'sepang-wet' ? 84 : 36,
    normalStrength: 0.94,
    roughness: 0.95,
    seed: cfg.seed + 53,
  });
  if (cfg.id === 'sepang-wet') {
    terrainMat.color.setHex(0x6d8e76);
  } else if (cfg.id === 'silverstone-dusk') {
    terrainMat.color.setHex(0xa8b498);
  }

  const ownedGeos = [];
  const tempGeos = [];
  const ownedMats = [roadMat, kerbMat, apronMat, gravelMat, barrierMat, terrainMat];
  const ownedTexs = [kerbTex];
  const shadowReceivers = [];

  const staticBuckets = new Map();
  function queueBatch(geo, mat, matrix = null, opts = null) {
    const cast = Boolean(opts && opts.castShadow);
    const recv = Boolean(opts && opts.receiveShadow);
    const order = opts && Number.isFinite(opts.renderOrder) ? opts.renderOrder : 0;
    const key = `${mat.uuid}|${cast ? 1 : 0}|${recv ? 1 : 0}|${order}`;
    let bucket = staticBuckets.get(key);
    if (!bucket) {
      bucket = { mat, cast, recv, order, entries: [] };
      staticBuckets.set(key, bucket);
    }
    bucket.entries.push({ geo, matrix: matrix ? matrix.clone() : null });
  }

  function queueGroupHierarchy(rootObj) {
    rootObj.updateMatrixWorld(true);
    rootObj.traverse((obj) => {
      if (!obj || !obj.isMesh || !obj.geometry || !obj.material) return;
      queueBatch(obj.geometry, obj.material, obj.matrixWorld, {
        castShadow: obj.castShadow,
        receiveShadow: obj.receiveShadow,
        renderOrder: obj.renderOrder,
      });
    });
  }

  function flushStaticBatches() {
    let idx = 0;
    for (const bucket of staticBuckets.values()) {
      if (bucket.entries.length === 0) continue;
      const mergedGeo = mergeStaticBatch(bucket.entries);
      ownedGeos.push(mergedGeo);
      const mesh = new THREE.Mesh(mergedGeo, bucket.mat);
      mesh.name = `gp-static-batch-${(idx += 1)}`;
      mesh.castShadow = bucket.cast;
      mesh.receiveShadow = bucket.recv;
      if (bucket.order !== 0) mesh.renderOrder = bucket.order;
      if (bucket.recv) shadowReceivers.push(mesh);
      group.add(mesh);
    }
    staticBuckets.clear();
    for (let i = 0; i < tempGeos.length; i += 1) {
      tempGeos[i].dispose();
    }
    tempGeos.length = 0;
  }

  function buildStripGeometry(segments, latA, latB, yOffsetA, yOffsetB, uvScaleU = 1, uvScaleV = 1, temporary = false) {
    const vertCount = (segments + 1) * 2;
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices = new Uint32Array(segments * 6);
    const pA = { x: 0, y: 0, z: 0 };
    const pB = { x: 0, y: 0, z: 0 };

    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments;
      const s = t * totalLength;
      getWorldPos(s, latA, pA);
      getWorldPos(s, latB, pB);
      const vi = i * 2;
      positions[vi * 3] = pA.x;
      positions[vi * 3 + 1] = pA.y + yOffsetA;
      positions[vi * 3 + 2] = pA.z;
      positions[(vi + 1) * 3] = pB.x;
      positions[(vi + 1) * 3 + 1] = pB.y + yOffsetB;
      positions[(vi + 1) * 3 + 2] = pB.z;

      uvs[vi * 2] = 0;
      uvs[vi * 2 + 1] = t * uvScaleV;
      uvs[(vi + 1) * 2] = uvScaleU;
      uvs[(vi + 1) * 2 + 1] = t * uvScaleV;

      if (i < segments) {
        const ii = i * 6;
        indices[ii] = vi;
        indices[ii + 1] = vi + 1;
        indices[ii + 2] = vi + 2;
        indices[ii + 3] = vi + 1;
        indices[ii + 4] = vi + 3;
        indices[ii + 5] = vi + 2;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(new THREE.BufferAttribute(indices, 1));
    geo.computeVertexNormals();
    if (temporary) tempGeos.push(geo);
    else ownedGeos.push(geo);
    return geo;
  }

  function buildTrackDecalStrip(sStart, sLen, segs, latHalfW, yLift) {
    const vertCount = (segs + 1) * 2;
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices = new Uint32Array(segs * 6);
    const pA = { x: 0, y: 0, z: 0 };
    const pB = { x: 0, y: 0, z: 0 };
    for (let i = 0; i <= segs; i += 1) {
      const t = i / segs;
      const s = wrapS(sStart + t * sLen);
      const centerLat = getRacingLineLatAtS(s);
      getWorldPos(s, clamp(centerLat - latHalfW, -halfWidth + 0.35, halfWidth - 0.35), pA);
      getWorldPos(s, clamp(centerLat + latHalfW, -halfWidth + 0.35, halfWidth - 0.35), pB);
      const vi = i * 2;
      positions[vi * 3] = pA.x;
      positions[vi * 3 + 1] = pA.y + yLift;
      positions[vi * 3 + 2] = pA.z;
      positions[(vi + 1) * 3] = pB.x;
      positions[(vi + 1) * 3 + 1] = pB.y + yLift;
      positions[(vi + 1) * 3 + 2] = pB.z;
      uvs[vi * 2] = 0;
      uvs[vi * 2 + 1] = t;
      uvs[(vi + 1) * 2] = 1;
      uvs[(vi + 1) * 2 + 1] = t;
      if (i < segs) {
        const ii = i * 6;
        indices[ii] = vi;
        indices[ii + 1] = vi + 1;
        indices[ii + 2] = vi + 2;
        indices[ii + 3] = vi + 1;
        indices[ii + 4] = vi + 3;
        indices[ii + 5] = vi + 2;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(new THREE.BufferAttribute(indices, 1));
    geo.computeVertexNormals();
    tempGeos.push(geo);
    return geo;
  }

  const ROAD_SEGS = 360;
  const roadUvRepeatV = Math.max(60, Math.round(totalLength / 9.5));
  const roadGeo = buildStripGeometry(ROAD_SEGS, -halfWidth, halfWidth, 0.0, 0.0, 1, roadUvRepeatV, true);
  queueBatch(roadGeo, roadMat, null, { receiveShadow: true });

  const brakingTex = createBrakingZoneTexture();
  ownedTexs.push(brakingTex);
  const brakingMat = new THREE.MeshStandardMaterial({
    map: brakingTex,
    transparent: true,
    opacity: isWetCircuit ? 0.34 : 0.48,
    roughness: isWetCircuit ? 0.24 : 0.76,
    metalness: 0.02,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  ownedMats.push(brakingMat);
  for (let c = 0; c < corners.length; c += 1) {
    const corner = corners[c];
    const brakeGeo = buildTrackDecalStrip(corner.sApex - 102, 118, 22, 2.35, 0.018);
    queueBatch(brakeGeo, brakingMat, null, { receiveShadow: true, renderOrder: 1 });
  }

  const kerbW = 1.65;
  queueBatch(buildStripGeometry(ROAD_SEGS, -halfWidth - kerbW, -halfWidth + 0.06, 0.06, 0.02, 1, 1, true), kerbMat, null, { receiveShadow: true });
  queueBatch(buildStripGeometry(ROAD_SEGS, halfWidth - 0.06, halfWidth + kerbW, 0.02, 0.06, 1, 1, true), kerbMat, null, { receiveShadow: true });

  const apronW = 3.2;
  queueBatch(
    buildStripGeometry(ROAD_SEGS, -halfWidth - kerbW - apronW, -halfWidth - kerbW + 0.05, -0.02, 0.04, 1, roadUvRepeatV, true),
    apronMat,
    null,
    { receiveShadow: true }
  );
  queueBatch(
    buildStripGeometry(ROAD_SEGS, halfWidth + kerbW - 0.05, halfWidth + kerbW + apronW, 0.04, -0.02, 1, roadUvRepeatV, true),
    apronMat,
    null,
    { receiveShadow: true }
  );

  const gravelW = 11.5;
  const gravelOuter = halfWidth + kerbW + apronW + gravelW;
  queueBatch(
    buildStripGeometry(ROAD_SEGS, -gravelOuter, -halfWidth - kerbW - apronW + 0.05, -0.14, -0.02, 1, 1, true),
    gravelMat,
    null,
    { receiveShadow: true }
  );
  queueBatch(
    buildStripGeometry(ROAD_SEGS, halfWidth + kerbW + apronW - 0.05, gravelOuter, -0.02, -0.14, 1, 1, true),
    gravelMat,
    null,
    { receiveShadow: true }
  );

  queueBatch(buildStripGeometry(ROAD_SEGS, -gravelOuter - 0.25, -gravelOuter - 0.25, 0.0, 1.35, 1, 24, true), barrierMat, null, { receiveShadow: true });
  queueBatch(buildStripGeometry(ROAD_SEGS, gravelOuter + 0.25, gravelOuter + 0.25, 1.35, 0.0, 1, 24, true), barrierMat, null, { receiveShadow: true });

  const catchFenceTex = createCatchFenceTexture();
  catchFenceTex.repeat.set(1, Math.round(totalLength / 5));
  ownedTexs.push(catchFenceTex);
  const catchFenceMat = new THREE.MeshStandardMaterial({
    map: catchFenceTex,
    transparent: true,
    opacity: 0.56,
    roughness: 0.42,
    metalness: 0.72,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  ownedMats.push(catchFenceMat);
  queueBatch(buildStripGeometry(ROAD_SEGS, -gravelOuter - 0.35, -gravelOuter - 0.35, 1.35, 3.85, 1, 1, true), catchFenceMat);
  queueBatch(buildStripGeometry(ROAD_SEGS, gravelOuter + 0.35, gravelOuter + 0.35, 3.85, 1.35, 1, 1, true), catchFenceMat);

  const fencePostGeo = new THREE.CylinderGeometry(0.065, 0.08, 4.1, 6);
  fencePostGeo.translate(0, 2.05, 0);
  ownedGeos.push(fencePostGeo);
  const steelGalvMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4b2,
    roughness: 0.42,
    metalness: 0.84,
  });
  ownedMats.push(steelGalvMat);

  const fencePostStations = qualityTier === 'eco' ? 75 : 130;
  const fencePostInst = new THREE.InstancedMesh(fencePostGeo, steelGalvMat, fencePostStations * 2);
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3();
  const _e = new THREE.Euler();
  const _col = new THREE.Color();

  for (let i = 0; i < fencePostStations; i += 1) {
    const sPos = (i / fencePostStations) * totalLength;
    const sp = sampleTrack(sPos, _sampleTmp);
    for (let sideIdx = 0; sideIdx < 2; sideIdx += 1) {
      const side = sideIdx === 0 ? -1 : 1;
      const lat = side * (gravelOuter + 0.38);
      _e.set(0, sp.yaw, 0);
      _q.setFromEuler(_e);
      _p.set(sp.x + sp.rx * lat, sp.y - 0.14, sp.z + sp.rz * lat);
      _s.set(1, 1, 1);
      _m.compose(_p, _q, _s);
      fencePostInst.setMatrixAt(i * 2 + sideIdx, _m);
    }
  }
  fencePostInst.instanceMatrix.needsUpdate = true;
  group.add(fencePostInst);

  const tireStackGeo = new THREE.TorusGeometry(0.40, 0.185, 8, 14);
  tireStackGeo.rotateX(Math.PI * 0.5);
  ownedGeos.push(tireStackGeo);

  const tireBlackMat = new THREE.MeshStandardMaterial({
    color: 0x1a1e24,
    roughness: 0.86,
    metalness: 0.04,
  });
  const tireRedMat = new THREE.MeshStandardMaterial({
    color: 0xc81e2b,
    roughness: 0.68,
    metalness: 0.06,
  });
  const tireWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xe6ebf2,
    roughness: 0.72,
    metalness: 0.04,
  });
  ownedMats.push(tireBlackMat, tireRedMat, tireWhiteMat);

  const blackTireMats = [];
  const redTireMats = [];
  const whiteTireMats = [];
  const tireClustersPerCorner = qualityTier === 'eco' ? 14 : 24;
  for (let c = 0; c < corners.length; c += 1) {
    const corner = corners[c];
    const outerSide = corner.dir >= 0 ? -1 : 1;
    for (let k = 0; k < tireClustersPerCorner; k += 1) {
      const sPos = wrapS(corner.sApex - 36 + k * 4.2);
      const sp = sampleTrack(sPos, _sampleTmp);
      const lat = outerSide * (gravelOuter - 0.62);
      const bx = sp.x + sp.rx * lat;
      const by = sp.y - 0.14;
      const bz = sp.z + sp.rz * lat;
      const band = Math.floor(k / 3) % 3;
      const bucket = band === 0 ? blackTireMats : band === 1 ? redTireMats : whiteTireMats;
      for (let tier = 0; tier < 3; tier += 1) {
        _e.set(0, sp.yaw + tier * 0.4, 0);
        _q.setFromEuler(_e);
        _p.set(bx, by + 0.19 + tier * 0.36, bz);
        _s.set(1, 1, 1);
        bucket.push(new THREE.Matrix4().compose(_p, _q, _s));
      }
    }
  }
  const addTireInstMesh = (matrices, mat, name) => {
    if (matrices.length === 0) return null;
    const inst = new THREE.InstancedMesh(tireStackGeo, mat, matrices.length);
    inst.name = name;
    for (let i = 0; i < matrices.length; i += 1) {
      inst.setMatrixAt(i, matrices[i]);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.receiveShadow = true;
    shadowReceivers.push(inst);
    group.add(inst);
    return inst;
  };
  addTireInstMesh(blackTireMats, tireBlackMat, 'gp-tire-wall-black');
  addTireInstMesh(redTireMats, tireRedMat, 'gp-tire-wall-red');
  addTireInstMesh(whiteTireMats, tireWhiteMat, 'gp-tire-wall-white');

  const startTex = createStartGridTexture();
  ownedTexs.push(startTex);
  const startLineMat = new THREE.MeshStandardMaterial({
    map: startTex,
    roughness: isWetCircuit ? 0.34 : 0.76,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  ownedMats.push(startLineMat);
  const startLineGeo = new THREE.PlaneGeometry(halfWidth * 1.96, 3.2);
  startLineGeo.rotateX(-Math.PI * 0.5);
  tempGeos.push(startLineGeo);
  const spStart = sampleTrack(0, { ..._sampleTmp });
  _e.set(0, spStart.yaw, 0);
  _q.setFromEuler(_e);
  _p.set(spStart.x, spStart.y + 0.03, spStart.z);
  _s.set(1, 1, 1);
  queueBatch(startLineGeo, startLineMat, _m.compose(_p, _q, _s), { receiveShadow: true });

  const gridBoxGeo = new THREE.PlaneGeometry(1.15, 2.35);
  gridBoxGeo.rotateX(-Math.PI * 0.5);
  tempGeos.push(gridBoxGeo);
  const gridBoxMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.62,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  ownedMats.push(gridBoxMat);
  for (let slot = 0; slot < 16; slot += 1) {
    const row = Math.floor(slot / 3);
    const col = slot % 3;
    const lat = (col - 1) * 3.1 + (row % 2) * 0.35;
    const sPos = wrapS(-10 - row * 6.5 - col * 1.2);
    const sp = sampleTrack(sPos, { ..._sampleTmp });
    _e.set(0, sp.yaw, 0);
    _q.setFromEuler(_e);
    _p.set(sp.x + sp.rx * lat, sp.y + 0.028, sp.z + sp.rz * lat);
    _s.set(1, 1, 1);
    queueBatch(gridBoxGeo, gridBoxMat, _m.compose(_p, _q, _s));
  }

  const racingLineTex = createRacingLineChevronTexture();
  racingLineTex.repeat.set(1, Math.round(totalLength / 6.5));
  ownedTexs.push(racingLineTex);
  const racingLineMat = new THREE.MeshBasicMaterial({
    map: racingLineTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  ownedMats.push(racingLineMat);

  const LINE_SEGS = 420;
  const lineVerts = (LINE_SEGS + 1) * 2;
  const linePos = new Float32Array(lineVerts * 3);
  const lineUvs = new Float32Array(lineVerts * 2);
  const lineCols = new Float32Array(lineVerts * 3);
  const lineIdx = new Uint32Array(LINE_SEGS * 6);
  const cGreen = new THREE.Color(0x22c55e);
  const cYellow = new THREE.Color(0xfacc15);
  const cRed = new THREE.Color(0xef4444);
  const cOut = new THREE.Color();
  const lpA = { x: 0, y: 0, z: 0 };
  const lpB = { x: 0, y: 0, z: 0 };

  for (let i = 0; i <= LINE_SEGS; i += 1) {
    const t = i / LINE_SEGS;
    const s = t * totalLength;
    const idealLat = getRacingLineLatAtS(s);
    const recKmh = getRecommendedSpeedAtS(s);
    const nextKmh = getRecommendedSpeedAtS(s + 36);
    const brakeDrop = recKmh - nextKmh;

    if (brakeDrop > 24 || recKmh < 142) {
      cOut.copy(cRed);
    } else if (brakeDrop > 8 || recKmh < 228) {
      const blend = clamp((recKmh - 142) / 86, 0, 1);
      cOut.copy(cYellow).lerp(cGreen, blend * 0.25);
    } else {
      cOut.copy(cGreen);
    }

    getWorldPos(s, idealLat - 0.72, lpA);
    getWorldPos(s, idealLat + 0.72, lpB);
    const vi = i * 2;
    linePos[vi * 3] = lpA.x;
    linePos[vi * 3 + 1] = lpA.y + 0.055;
    linePos[vi * 3 + 2] = lpA.z;
    linePos[(vi + 1) * 3] = lpB.x;
    linePos[(vi + 1) * 3 + 1] = lpB.y + 0.055;
    linePos[(vi + 1) * 3 + 2] = lpB.z;

    lineUvs[vi * 2] = 0;
    lineUvs[vi * 2 + 1] = t;
    lineUvs[(vi + 1) * 2] = 1;
    lineUvs[(vi + 1) * 2 + 1] = t;

    lineCols[vi * 3] = cOut.r;
    lineCols[vi * 3 + 1] = cOut.g;
    lineCols[vi * 3 + 2] = cOut.b;
    lineCols[(vi + 1) * 3] = cOut.r;
    lineCols[(vi + 1) * 3 + 1] = cOut.g;
    lineCols[(vi + 1) * 3 + 2] = cOut.b;

    if (i < LINE_SEGS) {
      const ii = i * 6;
      lineIdx[ii] = vi;
      lineIdx[ii + 1] = vi + 1;
      lineIdx[ii + 2] = vi + 2;
      lineIdx[ii + 3] = vi + 1;
      lineIdx[ii + 4] = vi + 3;
      lineIdx[ii + 5] = vi + 2;
    }
  }

  const racingLineGeo = new THREE.BufferGeometry();
  racingLineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
  racingLineGeo.setAttribute('uv', new THREE.BufferAttribute(lineUvs, 2));
  racingLineGeo.setAttribute('color', new THREE.BufferAttribute(lineCols, 3));
  racingLineGeo.setIndex(new THREE.BufferAttribute(lineIdx, 1));
  ownedGeos.push(racingLineGeo);
  const racingLineMesh = new THREE.Mesh(racingLineGeo, racingLineMat);
  racingLineMesh.renderOrder = 3;
  racingLineMesh.name = 'gp-dynamic-racing-line';
  group.add(racingLineMesh);

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < PROFILE_SAMPLES; i += 1) {
    if (profileX[i] < minX) minX = profileX[i];
    if (profileX[i] > maxX) maxX = profileX[i];
    if (profileZ[i] < minZ) minZ = profileZ[i];
    if (profileZ[i] > maxZ) maxZ = profileZ[i];
  }
  const padX = (maxX - minX) * 0.48 + 240;
  const padZ = (maxZ - minZ) * 0.48 + 240;
  const terrW = maxX - minX + padX * 2;
  const terrD = maxZ - minZ + padZ * 2;
  const terrCx = (minX + maxX) * 0.5;
  const terrCz = (minZ + maxZ) * 0.5;

  const hillAmp = cfg.id === 'mugello-tuscany' ? 58 : cfg.id === 'sepang-wet' ? 28 : 22;

  function queryNearestTrackInfo(wx, wz) {
    let bestD2 = Infinity;
    let bestIdx = 0;
    for (let k = 0; k < PROFILE_SAMPLES; k += 2) {
      const dx = wx - profileX[k];
      const dz = wz - profileZ[k];
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = k;
      }
    }
    return { dist: Math.sqrt(bestD2), trackY: profileY[bestIdx] };
  }

  function sampleTerrainHeight(wx, wz, nearestInfo = null) {
    const info = nearestInfo || queryNearestTrackInfo(wx, wz);
    const hillBlend = clamp((info.dist - (gravelOuter + 6)) / 108, 0, 1);
    const smoothHill = hillBlend * hillBlend * (3 - 2 * hillBlend);
    const ridge = noise.fbm2D(wx * 0.0052, wz * 0.0052, 4);
    const terrace = noise.fbm2D(wx * 0.016, wz * 0.016, 2) * 3.8;
    return info.trackY - 0.56 + smoothHill * (hillAmp * (0.42 + ridge * 0.72) + terrace + 3.5);
  }

  const terrSegs = qualityTier === 'eco' ? 54 : 82;
  const terrainGeo = new THREE.PlaneGeometry(terrW, terrD, terrSegs, terrSegs);
  terrainGeo.rotateX(-Math.PI * 0.5);
  const tPos = terrainGeo.attributes.position;

  for (let i = 0; i < tPos.count; i += 1) {
    const wx = tPos.getX(i) + terrCx;
    const wz = tPos.getZ(i) + terrCz;
    const wy = sampleTerrainHeight(wx, wz);
    tPos.setXYZ(i, wx, wy, wz);
  }
  terrainGeo.computeVertexNormals();
  ownedGeos.push(terrainGeo);
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.name = 'gp-terrain-hills';
  terrainMat.applyToMesh(terrainMesh);
  shadowReceivers.push(terrainMesh);
  group.add(terrainMesh);

  const structureZones = [];
  function registerClearZone(wx, wz, radius) {
    structureZones.push({ x: wx, z: wz, r2: radius * radius });
  }
  function isInStructureZone(wx, wz) {
    for (let i = 0; i < structureZones.length; i += 1) {
      const dx = wx - structureZones[i].x;
      const dz = wz - structureZones[i].z;
      if (dx * dx + dz * dz < structureZones[i].r2) return true;
    }
    return false;
  }

  const gantryPillarMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.72,
  });
  const gantryBannerTex = createBannerTexture(
    cfg.bannerText,
    'APEX GP · PRO SUPERBIKE · MHS RACING',
    '#09111f',
    '#e11d48'
  );
  const gantryBannerMat = new THREE.MeshStandardMaterial({
    map: gantryBannerTex,
    emissive: 0x1c2b42,
    emissiveIntensity: 0.34,
    roughness: 0.38,
  });
  const startPodDarkMat = new THREE.MeshStandardMaterial({
    color: 0x0b0f18,
    roughness: 0.45,
    metalness: 0.5,
  });
  const startPodLensMat = new THREE.MeshStandardMaterial({
    color: 0x2a0a10,
    emissive: 0xe11d48,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  ownedTexs.push(gantryBannerTex);
  ownedMats.push(gantryPillarMat, gantryBannerMat, startPodDarkMat, startPodLensMat);

  function addBridgeAtS(sPos, bannerTitle, subTitle, isStartFinish = false) {
    const sp = sampleTrack(sPos, { ..._sampleTmp });
    const bridge = new THREE.Group();
    bridge.position.set(sp.x, sp.y, sp.z);
    bridge.rotation.y = sp.yaw;

    const span = halfWidth * 2 + 12.6;
    const pGeo = new THREE.BoxGeometry(1.15, 9.2, 1.5);
    const beamGeo = new THREE.BoxGeometry(span + 1.6, 2.45, 1.9);
    const faceGeo = new THREE.PlaneGeometry(span * 0.94, 2.15);
    tempGeos.push(pGeo, beamGeo, faceGeo);

    const leftP = new THREE.Mesh(pGeo, gantryPillarMat);
    leftP.position.set(-span * 0.5, 4.6, 0);
    const rightP = new THREE.Mesh(pGeo, gantryPillarMat);
    rightP.position.set(span * 0.5, 4.6, 0);
    const beam = new THREE.Mesh(beamGeo, gantryPillarMat);
    beam.position.set(0, 7.8, 0);
    beam.castShadow = true;

    let bMat = gantryBannerMat;
    if (bannerTitle !== cfg.bannerText) {
      const bTex = createBannerTexture(bannerTitle, subTitle, '#09111f', '#06b6d4');
      ownedTexs.push(bTex);
      bMat = new THREE.MeshStandardMaterial({
        map: bTex,
        emissive: 0x16263d,
        emissiveIntensity: 0.32,
        roughness: 0.4,
      });
      ownedMats.push(bMat);
    }
    const faceFront = new THREE.Mesh(faceGeo, bMat);
    faceFront.position.set(0, 7.8, 0.97);
    const faceBack = new THREE.Mesh(faceGeo, bMat);
    faceBack.position.set(0, 7.8, -0.97);
    faceBack.rotation.y = Math.PI;
    bridge.add(leftP, rightP, beam, faceFront, faceBack);

    if (isStartFinish) {
      const podBarGeo = new THREE.BoxGeometry(7.2, 0.85, 0.65);
      const podLensGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.12, 12);
      podLensGeo.rotateX(Math.PI * 0.5);
      tempGeos.push(podBarGeo, podLensGeo);
      const podBar = new THREE.Mesh(podBarGeo, startPodDarkMat);
      podBar.position.set(0, 6.1, 0.62);
      bridge.add(podBar);
      for (let l = -2; l <= 2; l += 1) {
        const lens = new THREE.Mesh(podLensGeo, startPodLensMat);
        lens.position.set(l * 1.25, 6.1, 0.95);
        bridge.add(lens);
      }
    }

    queueGroupHierarchy(bridge);
  }

  addBridgeAtS(0, cfg.bannerText, 'APEX GP · PRO SUPERBIKE · MHS RACING', true);
  addBridgeAtS(totalLength * 0.21, 'MHS RACING · #07', 'TURN 1 BRAKING ZONE', false);
  addBridgeAtS(totalLength * 0.58, 'MHS GP CHAMPIONSHIP', '1000CC FACTORY PROTOTYPE', false);

  const brakeDistLabels = [200, 150, 100, 50];
  const brakeBoardGeo = new THREE.BoxGeometry(0.18, 1.38, 1.24);
  const brakeLegGeo = new THREE.BoxGeometry(0.1, 0.85, 0.1);
  tempGeos.push(brakeBoardGeo, brakeLegGeo);
  const brakeMats = brakeDistLabels.map((m) => {
    const tex = createBrakeMarkerTexture(m);
    ownedTexs.push(tex);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.44 });
    ownedMats.push(mat);
    return mat;
  });
  const brakeCornerIndices = [0, 1, 3, 5, 6, 7];
  for (let ci = 0; ci < brakeCornerIndices.length; ci += 1) {
    const corner = corners[brakeCornerIndices[ci]];
    if (!corner) continue;
    for (let bi = 0; bi < brakeDistLabels.length; bi += 1) {
      const sMark = wrapS(corner.sApex - brakeDistLabels[bi]);
      const sp = sampleTrack(sMark, { ..._sampleTmp });
      const side = corner.dir >= 0 ? -1 : 1;
      const lat = side * (halfWidth + kerbW + 1.85);
      const markerGroup = new THREE.Group();
      markerGroup.position.set(sp.x + sp.rx * lat, sp.y, sp.z + sp.rz * lat);
      markerGroup.rotation.y = sp.yaw + Math.PI * 0.5;
      const board = new THREE.Mesh(brakeBoardGeo, brakeMats[bi]);
      board.position.y = 1.08;
      const legL = new THREE.Mesh(brakeLegGeo, steelGalvMat);
      legL.position.set(0, 0.42, -0.4);
      const legR = new THREE.Mesh(brakeLegGeo, steelGalvMat);
      legR.position.set(0, 0.42, 0.4);
      markerGroup.add(board, legL, legR);
      queueGroupHierarchy(markerGroup);
    }
  }

  const crowdTex = createCrowdTexture();
  ownedTexs.push(crowdTex);
  const crowdMat = new THREE.MeshStandardMaterial({ map: crowdTex, roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({
    color: cfg.grandstandRoof,
    roughness: 0.42,
    metalness: 0.48,
  });
  const standAccentMat = new THREE.MeshStandardMaterial({
    color: cfg.grandstandAccent,
    roughness: 0.38,
    metalness: 0.25,
  });
  const standConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4b2,
    map: concretePbr.map,
    normalMap: concretePbr.normalMap,
    normalScale: new THREE.Vector2(0.72, 0.72),
    roughnessMap: concretePbr.roughnessMap,
    roughness: 0.86,
  });
  const standSteelMat = new THREE.MeshStandardMaterial({
    color: 0x263142,
    roughness: 0.46,
    metalness: 0.78,
  });
  ownedMats.push(crowdMat, roofMat, standAccentMat, standConcreteMat, standSteelMat);

  const placedGrandstands = [];

  function evaluateStructurePlacement(sCenter, latOffset, length, halfWidthFootprint = 8.4) {
    const spCenter = sampleTrack(sCenter, { ..._sampleTmp });
    const wx = spCenter.x + spCenter.rx * latOffset;
    const wz = spCenter.z + spCenter.rz * latOffset;
    let maxCurvature = 0;
    const halfL = length * 0.5;
    for (let k = -6; k <= 6; k += 1) {
      const spS = sampleTrack(sCenter + (k / 6) * halfL, _sampleTmp);
      const absC = Math.abs(spS.curvature);
      if (absC > maxCurvature) maxCurvature = absC;
    }
    const cosY = Math.cos(spCenter.yaw);
    const sinY = Math.sin(spCenter.yaw);
    let minTrackDist = Infinity;
    const cornersLocal = [
      [-halfWidthFootprint, -halfL],
      [halfWidthFootprint, -halfL],
      [-halfWidthFootprint, halfL],
      [halfWidthFootprint, halfL],
      [-halfWidthFootprint, 0],
      [halfWidthFootprint, 0],
    ];
    for (let i = 0; i < cornersLocal.length; i += 1) {
      const lx = cornersLocal[i][0];
      const lz = cornersLocal[i][1];
      const cx = wx + lx * cosY + lz * sinY;
      const cz = wz - lx * sinY + lz * cosY;
      const d = queryNearestTrackInfo(cx, cz).dist;
      if (d < minTrackDist) minTrackDist = d;
    }
    let overlapsExisting = false;
    for (let i = 0; i < placedGrandstands.length; i += 1) {
      const other = placedGrandstands[i];
      if (Math.sign(other.latOffset) !== Math.sign(latOffset)) continue;
      const ds = Math.abs(signedDeltaS(sCenter, other.sCenter));
      if (ds < halfL + other.length * 0.5 + 8.0) {
        overlapsExisting = true;
        break;
      }
    }
    return { wx, wz, spCenter, maxCurvature, minTrackDist, overlapsExisting };
  }

  function addGrandstand(sCenter, latOffset, length, facingSign) {
    const check = evaluateStructurePlacement(sCenter, latOffset, length, 8.2);
    const { wx, wz, spCenter: sp } = check;
    placedGrandstands.push({
      sCenter: wrapS(sCenter),
      latOffset,
      length,
      maxCurvature: check.maxCurvature,
      minTrackDist: check.minTrackDist,
      overlapsExisting: check.overlapsExisting,
    });
    registerClearZone(wx, wz, length * 0.54 + 14);

    const stand = new THREE.Group();
    stand.position.set(wx, sp.y, wz);
    stand.rotation.y = sp.yaw + (facingSign > 0 ? 0 : Math.PI);

    const baseGeo = new THREE.BoxGeometry(13.2, 3.4, length);
    const backWallGeo = new THREE.BoxGeometry(0.9, 10.2, length);
    const tierGeo = new THREE.BoxGeometry(3.4, 2.35, length - 1.4);
    const roofGeo = new THREE.BoxGeometry(15.6, 0.55, length + 2.6);
    const trimGeo = new THREE.BoxGeometry(0.38, 1.05, length + 2.6);
    const colGeo = new THREE.BoxGeometry(0.45, 11.8, 0.45);
    const railGeo = new THREE.BoxGeometry(0.14, 1.15, length - 0.6);
    tempGeos.push(baseGeo, backWallGeo, tierGeo, roofGeo, trimGeo, colGeo, railGeo);

    const base = new THREE.Mesh(baseGeo, standConcreteMat);
    base.position.set(0.4, 1.7, 0);
    base.receiveShadow = true;

    const backWall = new THREE.Mesh(backWallGeo, standConcreteMat);
    backWall.position.set(6.5, 6.8, 0);
    backWall.receiveShadow = true;
    stand.add(base, backWall);

    for (let t = 0; t < 3; t += 1) {
      const tier = new THREE.Mesh(tierGeo, crowdMat);
      tier.position.set(-3.2 + t * 3.1, 4.15 + t * 2.15, 0);
      tier.rotation.z = -0.32;
      tier.receiveShadow = true;
      stand.add(tier);
    }

    const rail = new THREE.Mesh(railGeo, standSteelMat);
    rail.position.set(-5.9, 3.9, 0);
    stand.add(rail);

    const colCount = Math.max(4, Math.round(length / 18));
    for (let ci = 0; ci < colCount; ci += 1) {
      const zc = lerp(-length * 0.46, length * 0.46, ci / Math.max(1, colCount - 1));
      const col = new THREE.Mesh(colGeo, standSteelMat);
      col.position.set(5.4, 7.6, zc);
      stand.add(col);
    }

    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(-0.6, 12.6, 0);
    roof.rotation.z = 0.09;
    roof.castShadow = true;

    const trim = new THREE.Mesh(trimGeo, standAccentMat);
    trim.position.set(-8.3, 11.95, 0);

    stand.add(roof, trim);
    queueGroupHierarchy(stand);
  }

  addGrandstand(150, gravelOuter + 14.4, 74, 1);
  addGrandstand(250, gravelOuter + 14.4, 74, 1);
  addGrandstand(495, gravelOuter + 14.4, 74, 1);

  for (let probeFrac = 0.48; probeFrac <= 0.86; probeFrac += 0.03) {
    const sProbe = totalLength * probeFrac;
    const candPos = evaluateStructurePlacement(sProbe, gravelOuter + 15.2, 56, 8.2);
    if (
      candPos.maxCurvature < 0.00048 &&
      candPos.minTrackDist >= gravelOuter + 4.2 &&
      !candPos.overlapsExisting
    ) {
      addGrandstand(sProbe, gravelOuter + 15.2, 56, 1);
      break;
    }
    const candNeg = evaluateStructurePlacement(sProbe, -(gravelOuter + 15.2), 56, 8.2);
    if (
      candNeg.maxCurvature < 0.00048 &&
      candNeg.minTrackDist >= gravelOuter + 4.2 &&
      !candNeg.overlapsExisting
    ) {
      addGrandstand(sProbe, -(gravelOuter + 15.2), 56, -1);
      break;
    }
  }

  const pitFasciaTex = createPitFasciaTexture();
  const timingTex = createTimingTowerTexture(cfg.shortTitle);
  ownedTexs.push(pitFasciaTex, timingTex);

  const pitBodyMat = new THREE.MeshStandardMaterial({
    color: 0x1b2330,
    map: concretePbr.map,
    normalMap: concretePbr.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: concretePbr.roughnessMap,
    roughness: 0.78,
    metalness: 0.22,
  });
  const pitFasciaMat = new THREE.MeshStandardMaterial({
    map: pitFasciaTex,
    emissive: 0x1a283e,
    emissiveIntensity: 0.35,
    roughness: 0.38,
  });
  const pitBayGlowMat = new THREE.MeshStandardMaterial({
    color: 0xf8fdff,
    emissive: 0xcbeeff,
    emissiveIntensity: isWetCircuit ? 2.4 : 1.75,
    roughness: 0.18,
  });
  const pitBayInteriorMat = new THREE.MeshStandardMaterial({
    color: 0x0b1019,
    roughness: 0.85,
  });
  const vipGlassMat = createPhysicalAutoMaterial({
    kind: 'glass',
    color: 0x102033,
    roughness: 0.06,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    opacity: 0.86,
    depthWrite: true,
    envMapIntensity: 2.0,
  });
  const timingBoardMat = new THREE.MeshStandardMaterial({
    map: timingTex,
    emissive: 0x99d6ff,
    emissiveMap: timingTex,
    emissiveIntensity: 0.92,
    roughness: 0.25,
  });
  ownedMats.push(
    pitBodyMat,
    pitFasciaMat,
    pitBayGlowMat,
    pitBayInteriorMat,
    vipGlassMat,
    timingBoardMat
  );

  {
    const pitLen = 144;
    const pitCenterS = 198;
    const spPit = sampleTrack(pitCenterS, { ..._sampleTmp });
    const pitLat = -(gravelOuter + 16.8);
    const px = spPit.x + spPit.rx * pitLat;
    const pz = spPit.z + spPit.rz * pitLat;
    registerClearZone(px, pz, pitLen * 0.56 + 22);

    const pitComplex = new THREE.Group();
    pitComplex.position.set(px, spPit.y, pz);
    pitComplex.rotation.y = spPit.yaw;

    const mainBlockGeo = new THREE.BoxGeometry(14.5, 9.6, pitLen);
    const upperDeckGeo = new THREE.BoxGeometry(16.2, 0.7, pitLen + 3.0);
    const vipGlassGeo = new THREE.BoxGeometry(0.45, 3.6, pitLen - 6);
    const fasciaGeo = new THREE.PlaneGeometry(pitLen - 4, 1.85);
    const bayRecessGeo = new THREE.BoxGeometry(0.65, 3.55, 8.8);
    const bayLightGeo = new THREE.BoxGeometry(0.28, 0.24, 7.6);
    const pitApronGeo = new THREE.PlaneGeometry(8.8, pitLen + 26);
    pitApronGeo.rotateX(-Math.PI * 0.5);
    const pitBoothGeo = new THREE.BoxGeometry(2.0, 2.35, 5.4);
    const pitBoothRoofGeo = new THREE.BoxGeometry(2.6, 0.25, 5.8);
    tempGeos.push(
      mainBlockGeo,
      upperDeckGeo,
      vipGlassGeo,
      fasciaGeo,
      bayRecessGeo,
      bayLightGeo,
      pitApronGeo,
      pitBoothGeo,
      pitBoothRoofGeo
    );

    const pitApron = new THREE.Mesh(pitApronGeo, roadMat);
    pitApron.position.set(11.6, 0.03, 0);
    pitApron.receiveShadow = true;

    const mainBlock = new THREE.Mesh(mainBlockGeo, pitBodyMat);
    mainBlock.position.set(0, 4.8, 0);
    mainBlock.receiveShadow = true;
    mainBlock.castShadow = true;

    const midOverhang = new THREE.Mesh(upperDeckGeo, roofMat);
    midOverhang.position.set(1.2, 4.95, 0);

    const roofSlab = new THREE.Mesh(upperDeckGeo, roofMat);
    roofSlab.position.set(1.4, 9.75, 0);

    const vipGlass = new THREE.Mesh(vipGlassGeo, vipGlassMat);
    vipGlass.position.set(7.32, 7.2, 0);

    const fascia = new THREE.Mesh(fasciaGeo, pitFasciaMat);
    fascia.position.set(9.35, 4.95, 0);
    fascia.rotation.y = Math.PI * 0.5;
    pitComplex.add(pitApron, mainBlock, midOverhang, roofSlab, vipGlass, fascia);

    const bayCount = 12;
    for (let b = 0; b < bayCount; b += 1) {
      const bz = lerp(-pitLen * 0.44, pitLen * 0.44, b / (bayCount - 1));
      const recess = new THREE.Mesh(bayRecessGeo, pitBayInteriorMat);
      recess.position.set(7.15, 1.85, bz);
      const bayLight = new THREE.Mesh(bayLightGeo, pitBayGlowMat);
      bayLight.position.set(7.42, 3.45, bz);
      pitComplex.add(recess, bayLight);
    }

    for (let pb = 0; pb < 5; pb += 1) {
      const bz = lerp(-56, 56, pb / 4);
      const booth = new THREE.Mesh(pitBoothGeo, standSteelMat);
      booth.position.set(14.8, 1.18, bz);
      const bRoof = new THREE.Mesh(pitBoothRoofGeo, standAccentMat);
      bRoof.position.set(14.8, 2.45, bz);
      pitComplex.add(booth, bRoof);
    }

    queueGroupHierarchy(pitComplex);

    const spTower = sampleTrack(104, { ..._sampleTmp });
    const towerLat = -(gravelOuter + 9.4);
    const tx = spTower.x + spTower.rx * towerLat;
    const tz = spTower.z + spTower.rz * towerLat;
    registerClearZone(tx, tz, 18);

    const raceControl = new THREE.Group();
    raceControl.position.set(tx, spTower.y, tz);
    raceControl.rotation.y = spTower.yaw;

    const towerShaftGeo = new THREE.CylinderGeometry(3.2, 3.8, 21.5, 10);
    const towerPodGeo = new THREE.CylinderGeometry(5.8, 4.9, 4.4, 12);
    const towerGlassGeo = new THREE.CylinderGeometry(5.92, 5.35, 2.5, 12);
    const towerCapGeo = new THREE.CylinderGeometry(6.2, 6.2, 0.75, 12);
    const antennaGeo = new THREE.CylinderGeometry(0.12, 0.24, 7.5, 8);
    const timingPylonGeo = new THREE.BoxGeometry(2.6, 13.5, 1.1);
    const timingFaceGeo = new THREE.PlaneGeometry(2.45, 12.8);
    tempGeos.push(
      towerShaftGeo,
      towerPodGeo,
      towerGlassGeo,
      towerCapGeo,
      antennaGeo,
      timingPylonGeo,
      timingFaceGeo
    );

    const shaft = new THREE.Mesh(towerShaftGeo, standConcreteMat);
    shaft.position.y = 10.75;
    shaft.castShadow = true;
    shaft.receiveShadow = true;

    const obsPod = new THREE.Mesh(towerPodGeo, pitBodyMat);
    obsPod.position.y = 18.8;
    obsPod.castShadow = true;
    obsPod.receiveShadow = true;

    const obsGlass = new THREE.Mesh(towerGlassGeo, vipGlassMat);
    obsGlass.position.y = 19.1;

    const obsCap = new THREE.Mesh(towerCapGeo, standAccentMat);
    obsCap.position.y = 21.35;

    const antenna = new THREE.Mesh(antennaGeo, steelGalvMat);
    antenna.position.y = 25.1;

    const pylon = new THREE.Mesh(timingPylonGeo, standSteelMat);
    pylon.position.set(3.4, 7.4, -3.6);
    const faceA = new THREE.Mesh(timingFaceGeo, timingBoardMat);
    faceA.position.set(3.4, 7.4, -3.02);
    const faceB = new THREE.Mesh(timingFaceGeo, timingBoardMat);
    faceB.position.set(3.4, 7.4, -4.18);
    faceB.rotation.y = Math.PI;

    raceControl.add(shaft, obsPod, obsGlass, obsCap, antenna, pylon, faceA, faceB);
    queueGroupHierarchy(raceControl);
  }

  const marshalOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    roughness: 0.54,
    metalness: 0.14,
  });
  const marshalFlagMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x16a34a,
    emissiveIntensity: 0.45,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  ownedMats.push(marshalOrangeMat, marshalFlagMat);

  const mBaseGeo = new THREE.BoxGeometry(2.4, 2.8, 2.4);
  const mDeckGeo = new THREE.BoxGeometry(2.8, 0.25, 2.8);
  const mRoofGeo = new THREE.BoxGeometry(3.1, 0.22, 3.1);
  const mPostGeo = new THREE.BoxGeometry(0.14, 2.3, 0.14);
  const mFlagGeo = new THREE.PlaneGeometry(1.15, 0.72);
  tempGeos.push(mBaseGeo, mDeckGeo, mRoofGeo, mPostGeo, mFlagGeo);

  for (let c = 0; c < corners.length; c += 1) {
    const corner = corners[c];
    const sp = sampleTrack(corner.sApex + 14, { ..._sampleTmp });
    const side = corner.dir >= 0 ? 1 : -1;
    const lat = side * (gravelOuter + 2.8);
    const mGroup = new THREE.Group();
    mGroup.position.set(sp.x + sp.rx * lat, sp.y, sp.z + sp.rz * lat);
    mGroup.rotation.y = sp.yaw;

    const mBase = new THREE.Mesh(mBaseGeo, standConcreteMat);
    mBase.position.y = 1.4;
    mBase.receiveShadow = true;
    const mDeck = new THREE.Mesh(mDeckGeo, standSteelMat);
    mDeck.position.y = 2.9;
    const mRoof = new THREE.Mesh(mRoofGeo, marshalOrangeMat);
    mRoof.position.y = 5.25;
    const flag = new THREE.Mesh(mFlagGeo, marshalFlagMat);
    flag.position.set(-side * 1.45, 4.15, 0);
    mGroup.add(mBase, mDeck, mRoof, flag);
    for (let pxSign = -1; pxSign <= 1; pxSign += 2) {
      for (let pzSign = -1; pzSign <= 1; pzSign += 2) {
        const post = new THREE.Mesh(mPostGeo, steelGalvMat);
        post.position.set(pxSign * 1.15, 4.05, pzSign * 1.15);
        mGroup.add(post);
      }
    }
    queueGroupHierarchy(mGroup);
  }

  const sponsorLabels = [
    ['MHS RACING', '#09111f', '#38bdf8', '#e11d48'],
    [cfg.bannerText, '#0c1526', '#ffffff', '#e11d48'],
    ['APEX GP #07', '#111827', '#f8fafc', '#06b6d4'],
    ['BREMBO CARBON', '#991b1b', '#ffffff', '#facc15'],
    ['OHLINS PRO', '#1e293b', '#facc15', '#eab308'],
  ];
  const sponsorMats = sponsorLabels.map(([t, bg, fg, st]) => {
    const tex = createSponsorBoardTexture(t, bg, fg, st);
    ownedTexs.push(tex);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 });
    ownedMats.push(mat);
    return mat;
  });
  const boardGeo = new THREE.BoxGeometry(0.32, 1.45, 7.6);
  tempGeos.push(boardGeo);
  for (let i = 0; i < 40; i += 1) {
    const sPos = (i / 40) * totalLength;
    const sp = sampleTrack(sPos, { ..._sampleTmp });
    const side = i % 2 === 0 ? 1 : -1;
    const lat = side * (halfWidth + kerbW + apronW + 1.45);
    _e.set(0, sp.yaw, 0);
    _q.setFromEuler(_e);
    _p.set(sp.x + sp.rx * lat, sp.y + 0.78, sp.z + sp.rz * lat);
    _s.set(1, 1, 1);
    queueBatch(boardGeo, sponsorMats[i % sponsorMats.length], _m.compose(_p, _q, _s));
  }

  const foliageFactory = createBotanicalFoliageFactory({
    size: hiTexSize,
    anisotropy: 4,
    windStrength: cfg.id === 'sepang-wet' ? 0.28 : 0.20,
  });

  const primarySpec = foliageFactory.buildTreeSpec(cfg.primaryTreeSpecies, {
    seed: cfg.seed + 101,
  });
  const secondarySpec = foliageFactory.buildTreeSpec(cfg.secondaryTreeSpecies, {
    seed: cfg.seed + 211,
  });

  const undergrowth = createRoadsideUndergrowthAssets(cfg.undergrowthBiome, {
    size: hiTexSize,
    anisotropy: 4,
    sharedWindUniforms: foliageFactory.windUniforms,
    windStrength: cfg.id === 'sepang-wet' ? 0.28 : 0.22,
  });
  if (cfg.id === 'sepang-wet') {
    undergrowth.grassMat.color.setHex(0x6fa874);
  }

  const totalTreeTarget = qualityTier === 'eco' ? 210 : 540;
  const primaryTransforms = [];
  const primaryColors = [];
  const secondaryTransforms = [];
  const secondaryColors = [];

  let treeSeed = (cfg.seed * 73 + 911) >>> 0;
  const treeRand = () => {
    treeSeed = (Math.imul(treeSeed, 1664525) + 1013904223) >>> 0;
    return treeSeed / 4294967296;
  };

  function tryPushTree(wx, wz, usePrimary, scaleBoost = 1.0) {
    if (isInStructureZone(wx, wz)) return false;
    const nearInfo = queryNearestTrackInfo(wx, wz);
    if (nearInfo.dist < gravelOuter + 11.0) return false;

    const wy = sampleTerrainHeight(wx, wz, nearInfo) - 0.22;
    const sc = (usePrimary ? 1.18 + treeRand() * 0.74 : 1.24 + treeRand() * 0.82) * scaleBoost;
    const scY =
      sc *
      (usePrimary && cfg.primaryTreeSpecies === 'tuscan-cypress'
        ? 1.14 + treeRand() * 0.28
        : 0.94 + treeRand() * 0.20);

    _e.set((treeRand() - 0.5) * 0.05, treeRand() * Math.PI * 2, (treeRand() - 0.5) * 0.05);
    _q.setFromEuler(_e);
    _p.set(wx, wy, wz);
    _s.set(sc, scY, sc);
    const mat4 = new THREE.Matrix4().compose(_p, _q, _s);

    const tone = 0.82 + treeRand() * 0.30;
    if (usePrimary) {
      if (cfg.id === 'sepang-wet') {
        _col.setRGB(0.68 * tone, 0.94 * tone, 0.72 * tone);
      } else {
        _col.setRGB(tone, tone * 1.02, tone * 0.94);
      }
      primaryTransforms.push(mat4);
      primaryColors.push(_col.clone());
    } else {
      if (cfg.id === 'mugello-tuscany') {
        _col.setRGB(1.04 * tone, 1.02 * tone, 0.82 * tone);
      } else if (cfg.id === 'sepang-wet') {
        _col.setRGB(0.65 * tone, 0.92 * tone, 0.70 * tone);
      } else {
        _col.setRGB(1.02 * tone, 0.96 * tone, 0.86 * tone);
      }
      secondaryTransforms.push(mat4);
      secondaryColors.push(_col.clone());
    }
    return true;
  }

  for (
    let i = 0;
    i < totalTreeTarget && primaryTransforms.length + secondaryTransforms.length < totalTreeTarget;
    i += 1
  ) {
    const sPos = ((i * 63.4 + treeRand() * 38) % totalLength + totalLength) % totalLength;
    const sp = sampleTrack(sPos, _sampleTmp);
    const side = (i & 1) === 0 ? 1 : -1;
    const latDist = gravelOuter + 13.5 + Math.pow(treeRand(), 0.85) * 104 + (i % 4) * 8;
    const gx = sp.x + sp.rx * side * latDist;
    const gz = sp.z + sp.rz * side * latDist;
    const grovePrimary = treeRand() < 0.56;
    const groveMembers =
      grovePrimary && cfg.primaryTreeSpecies === 'tuscan-cypress' ? 3 + (i % 3) : 2 + (i % 3);
    for (let gIdx = 0; gIdx < groveMembers; gIdx += 1) {
      if (primaryTransforms.length + secondaryTransforms.length >= totalTreeTarget) break;
      const spread = grovePrimary && cfg.primaryTreeSpecies === 'tuscan-cypress' ? 6.5 : 10.5;
      const ang = treeRand() * Math.PI * 2;
      const rad = gIdx === 0 ? 0 : 2.6 + treeRand() * spread;
      const memberPrimary = gIdx === 0 ? grovePrimary : treeRand() < (grovePrimary ? 0.75 : 0.25);
      tryPushTree(gx + Math.cos(ang) * rad, gz + Math.sin(ang) * rad, memberPrimary, 1.0);
    }
  }

  function buildInstancedTrees(spec, transforms, colors, prefix) {
    if (transforms.length === 0) return;
    const trunkInst = new THREE.InstancedMesh(spec.trunkGeo, spec.trunkMat, transforms.length);
    const canopyInst = new THREE.InstancedMesh(spec.canopyGeo, spec.canopyMat, transforms.length);
    trunkInst.name = `${prefix}-trunks`;
    canopyInst.name = `${prefix}-canopies`;
    for (let i = 0; i < transforms.length; i += 1) {
      trunkInst.setMatrixAt(i, transforms[i]);
      canopyInst.setMatrixAt(i, transforms[i]);
      canopyInst.setColorAt(i, colors[i]);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    canopyInst.instanceMatrix.needsUpdate = true;
    if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
    trunkInst.receiveShadow = true;
    canopyInst.receiveShadow = true;
    group.add(trunkInst, canopyInst);
  }

  buildInstancedTrees(primarySpec, primaryTransforms, primaryColors, `gp-foliage-${primarySpec.species}`);
  buildInstancedTrees(secondarySpec, secondaryTransforms, secondaryColors, `gp-foliage-${secondarySpec.species}`);

  const grassTarget = qualityTier === 'eco' ? 180 : 480;
  const rockTarget = qualityTier === 'eco' ? 52 : 145;
  const scatterTarget = qualityTier === 'eco' ? 60 : 140;

  const grassMats = [];
  for (let i = 0; i < grassTarget * 2 && grassMats.length < grassTarget; i += 1) {
    const sPos = ((i * 53.7 + treeRand() * 20) % totalLength + totalLength) % totalLength;
    const sp = sampleTrack(sPos, _sampleTmp);
    const side = (i & 1) === 0 ? 1 : -1;
    const latDist = gravelOuter + 3.2 + treeRand() * 44;
    const wx = sp.x + sp.rx * side * latDist;
    const wz = sp.z + sp.rz * side * latDist;
    if (isInStructureZone(wx, wz)) continue;
    const nearInfo = queryNearestTrackInfo(wx, wz);
    if (nearInfo.dist < gravelOuter + 2.4) continue;
    const wy = sampleTerrainHeight(wx, wz, nearInfo) - 0.04;
    const sc = 1.05 + treeRand() * 1.15;
    _e.set(0, treeRand() * Math.PI * 2, 0);
    _q.setFromEuler(_e);
    _p.set(wx, wy, wz);
    _s.set(sc, sc * (0.85 + treeRand() * 0.45), sc);
    grassMats.push(new THREE.Matrix4().compose(_p, _q, _s));
  }
  if (grassMats.length > 0) {
    const grassInst = new THREE.InstancedMesh(undergrowth.grassGeo, undergrowth.grassMat, grassMats.length);
    grassInst.name = 'gp-hillside-grass-tufts';
    for (let i = 0; i < grassMats.length; i += 1) {
      grassInst.setMatrixAt(i, grassMats[i]);
    }
    grassInst.instanceMatrix.needsUpdate = true;
    grassInst.receiveShadow = true;
    group.add(grassInst);
  }

  const rockMats = [];
  for (let i = 0; i < rockTarget * 2 && rockMats.length < rockTarget; i += 1) {
    const sPos = ((i * 119.4 + treeRand() * 36) % totalLength + totalLength) % totalLength;
    const sp = sampleTrack(sPos, _sampleTmp);
    const side = (i & 1) === 0 ? 1 : -1;
    const latDist = gravelOuter + 8 + treeRand() * 58;
    const wx = sp.x + sp.rx * side * latDist;
    const wz = sp.z + sp.rz * side * latDist;
    if (isInStructureZone(wx, wz)) continue;
    const nearInfo = queryNearestTrackInfo(wx, wz);
    if (nearInfo.dist < gravelOuter + 6.5) continue;
    const wy = sampleTerrainHeight(wx, wz, nearInfo) - 0.25;
    const sc = 1.1 + treeRand() * 2.4;
    _e.set((treeRand() - 0.5) * 0.35, treeRand() * Math.PI * 2, (treeRand() - 0.5) * 0.35);
    _q.setFromEuler(_e);
    _p.set(wx, wy, wz);
    _s.set(sc * (0.9 + treeRand() * 0.45), sc * (0.65 + treeRand() * 0.4), sc * (0.85 + treeRand() * 0.4));
    rockMats.push(new THREE.Matrix4().compose(_p, _q, _s));
  }
  if (rockMats.length > 0) {
    const rockInst = new THREE.InstancedMesh(undergrowth.rockGeo, undergrowth.rockMat, rockMats.length);
    rockInst.name = 'gp-hillside-limestone-rocks';
    for (let i = 0; i < rockMats.length; i += 1) {
      rockInst.setMatrixAt(i, rockMats[i]);
    }
    rockInst.instanceMatrix.needsUpdate = true;
    rockInst.receiveShadow = true;
    group.add(rockInst);
  }

  const scatterMats = [];
  for (let i = 0; i < scatterTarget * 2 && scatterMats.length < scatterTarget; i += 1) {
    const sPos = ((i * 83.2 + treeRand() * 24) % totalLength + totalLength) % totalLength;
    const sp = sampleTrack(sPos, _sampleTmp);
    const side = (i & 1) === 0 ? 1 : -1;
    const latDist = gravelOuter + 2.6 + treeRand() * 22;
    const wx = sp.x + sp.rx * side * latDist;
    const wz = sp.z + sp.rz * side * latDist;
    if (isInStructureZone(wx, wz)) continue;
    const nearInfo = queryNearestTrackInfo(wx, wz);
    if (nearInfo.dist < gravelOuter + 2.0) continue;
    const wy = sampleTerrainHeight(wx, wz, nearInfo) + 0.04;
    const sc = 1.1 + treeRand() * 1.4;
    _e.set(0, treeRand() * Math.PI * 2, 0);
    _q.setFromEuler(_e);
    _p.set(wx, wy, wz);
    _s.set(sc, 1, sc);
    scatterMats.push(new THREE.Matrix4().compose(_p, _q, _s));
  }
  if (scatterMats.length > 0) {
    const scatterInst = new THREE.InstancedMesh(
      undergrowth.scatterGeo,
      undergrowth.scatterMat,
      scatterMats.length
    );
    scatterInst.name = 'gp-verge-pebble-scatter';
    for (let i = 0; i < scatterMats.length; i += 1) {
      scatterInst.setMatrixAt(i, scatterMats[i]);
    }
    scatterInst.instanceMatrix.needsUpdate = true;
    scatterInst.receiveShadow = true;
    group.add(scatterInst);
  }

  const volumetricGroup = new THREE.Group();
  volumetricGroup.name = 'gp-volumetric-floodlights';
  const beamColor =
    cfg.id === 'sepang-wet' ? 0x9ce2ff : cfg.id === 'silverstone-dusk' ? 0xffcb7d : 0xfff0cc;
  const beamOpacity =
    cfg.id === 'sepang-wet' ? 0.13 : cfg.id === 'silverstone-dusk' ? 0.16 : 0.08;
  const towerMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.72,
    roughness: 0.35,
  });
  const lampHeadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: beamColor,
    emissiveIntensity: cfg.id === 'mugello-tuscany' ? 0.85 : 2.6,
  });
  ownedMats.push(towerMat, lampHeadMat);
  const poleGeo = new THREE.CylinderGeometry(0.18, 0.28, 16, 8);
  const headGeo = new THREE.BoxGeometry(2.6, 0.75, 0.85);
  tempGeos.push(poleGeo, headGeo);

  const floodStations = [
    { s: -42, side: 1 },
    { s: 18, side: 1 },
    { s: 78, side: 1 },
    { s: -18, side: -1 },
    { s: 48, side: -1 },
    { s: totalLength * 0.17, side: 1 },
    { s: totalLength * 0.56, side: -1 },
    { s: totalLength * 0.89, side: 1 },
  ];

  const trackBeams = [];
  for (let i = 0; i < floodStations.length; i += 1) {
    const fs = floodStations[i];
    const sp = sampleTrack(fs.s, { ..._sampleTmp });
    const lat = fs.side * (halfWidth + kerbW + apronW + 3.8);
    const tower = new THREE.Group();
    tower.position.set(sp.x + sp.rx * lat, sp.y, sp.z + sp.rz * lat);
    tower.rotation.y = sp.yaw;

    const pole = new THREE.Mesh(poleGeo, towerMat);
    pole.position.y = 8.0;
    const head = new THREE.Mesh(headGeo, lampHeadMat);
    head.position.set(-fs.side * 0.8, 15.8, 0);
    tower.add(pole, head);
    queueGroupHierarchy(tower);

    const beam = createVolumetricBeam({
      color: beamColor,
      topRadius: 0.55,
      bottomRadius: 6.4,
      height: 18.5,
      opacity: beamOpacity,
    });
    volumetricGroup.add(beam);
    beam.position.set(
      sp.x + sp.rx * (lat - fs.side * 3.8),
      sp.y + 7.6,
      sp.z + sp.rz * (lat - fs.side * 3.8)
    );
    beam.rotation.order = 'YXZ';
    beam.rotation.y = sp.yaw;
    beam.rotation.z = fs.side * 0.36;
    trackBeams.push(beam);
  }
  group.add(volumetricGroup);

  flushStaticBatches();

  const planarHandles = [];
  const planarTrackS = [];
  let activePlanarIndex = 0;

  if (planarManager) {
    const isWet = cfg.wetness > 0.65;
    const puddleDefs = isWet
      ? [
          { s: -10, lat: 0, w: halfWidth * 1.9, l: 92, puddle: false },
          { s: 120, lat: 0, w: halfWidth * 1.9, l: 92, puddle: false },
          { s: totalLength * 0.27, lat: 0.3, w: halfWidth * 1.8, l: 74, puddle: false },
          { s: totalLength * 0.46, lat: -0.4, w: halfWidth * 1.75, l: 68, puddle: false },
          { s: totalLength * 0.68, lat: 0.2, w: halfWidth * 1.8, l: 78, puddle: false },
          { s: totalLength * 0.88, lat: 0.0, w: halfWidth * 1.85, l: 82, puddle: false },
        ]
      : [
          { s: 18, lat: -(halfWidth + 2.4), w: 6.4, l: 24, puddle: true },
          { s: 110, lat: halfWidth + 2.4, w: 6.0, l: 22, puddle: true },
          { s: totalLength * 0.27, lat: -(halfWidth + 2.2), w: 6.8, l: 26, puddle: true },
          { s: totalLength * 0.52, lat: halfWidth + 2.3, w: 6.2, l: 22, puddle: true },
          { s: totalLength * 0.82, lat: -(halfWidth + 2.2), w: 6.4, l: 24, puddle: true },
        ];

    for (let i = 0; i < puddleDefs.length; i += 1) {
      const pd = puddleDefs[i];
      const sp = sampleTrack(pd.s, { ..._sampleTmp });
      const py = sp.y + (isWet ? 0.018 : 0.044);
      const wrappedS = wrapS(pd.s);
      planarTrackS.push(wrappedS);
      const idx = i;
      const handle = planarManager.addReflector({
        id: `${cfg.id}-planar-${i}`,
        width: pd.w,
        height: pd.l,
        position: [sp.x + sp.rx * pd.lat, py, sp.z + sp.rz * pd.lat],
        rotation: sp.yaw,
        planeY: py,
        color: isWet ? 0x0b1622 : 0x1e2c38,
        tintOpacity: isWet ? 0.42 : 0.26,
        opacity: isWet ? 0.72 : 0.72,
        puddleShape: pd.puddle,
        distortion: isWet ? 0.004 : 0.006,
        skyHorizon: cfg.fogColor,
        skyZenith: cfg.hemiSky,
        trackS: wrappedS,
        forwardRange: 145,
        backRange: 45,
        isLargeWater: isWet,
        activePredicate: () => idx === activePlanarIndex,
        scene: group,
      });
      planarHandles.push(handle);
    }
  }

  const minimapPoints = [];
  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const scaleNorm = 1 / Math.max(spanX, spanZ);
  const offX = (1 - spanX * scaleNorm) * 0.5;
  const offZ = (1 - spanZ * scaleNorm) * 0.5;
  for (let i = 0; i < PROFILE_SAMPLES; i += 2) {
    minimapPoints.push({
      u: offX + (profileX[i] - minX) * scaleNorm,
      v: offZ + (profileZ[i] - minZ) * scaleNorm,
    });
  }

  function worldToMinimap(wx, wz) {
    return {
      u: offX + (wx - minX) * scaleNorm,
      v: offZ + (wz - minZ) * scaleNorm,
    };
  }

  let racingLineVisible = true;
  let volumetricEnabled = true;

  function setRacingLineVisible(on) {
    racingLineVisible = Boolean(on);
    racingLineMesh.visible = racingLineVisible;
  }

  function setPlanarEnabled(on) {
    const v = Boolean(on);
    for (let i = 0; i < planarHandles.length; i += 1) {
      planarHandles[i].mesh.visible = v;
    }
    if (planarManager) planarManager.setEnabled(v);
  }

  function setVolumetricEnabled(on) {
    volumetricEnabled = Boolean(on);
    volumetricGroup.visible = volumetricEnabled;
  }

  function setPbrEnabled(on) {
    const enabled = Boolean(on);
    roadMat.normalMap = enabled ? roadPbr.normalMap : null;
    roadMat.roughnessMap = enabled ? roadPbr.roughnessMap : null;
    roadMat.needsUpdate = true;
    gravelMat.normalMap = enabled ? gravelPbr.normalMap : null;
    gravelMat.roughnessMap = enabled ? gravelPbr.roughnessMap : null;
    gravelMat.needsUpdate = true;
    kerbMat.normalMap = enabled ? concretePbr.normalMap : null;
    kerbMat.needsUpdate = true;
    apronMat.normalMap = enabled ? roadPbr.normalMap : null;
    apronMat.needsUpdate = true;
    standConcreteMat.normalMap = enabled ? concretePbr.normalMap : null;
    standConcreteMat.roughnessMap = enabled ? concretePbr.roughnessMap : null;
    standConcreteMat.needsUpdate = true;
    pitBodyMat.normalMap = enabled ? concretePbr.normalMap : null;
    pitBodyMat.roughnessMap = enabled ? concretePbr.roughnessMap : null;
    pitBodyMat.needsUpdate = true;
    if (terrainMat.splatUniforms && terrainMat.splatUniforms.uNormalStrength) {
      terrainMat.splatUniforms.uNormalStrength.value = enabled ? 0.94 : 0.0;
    }
  }

  function setShadowsEnabled(on) {
    const v = Boolean(on);
    for (let i = 0; i < shadowReceivers.length; i += 1) {
      shadowReceivers[i].receiveShadow = v;
    }
  }

  function update(dt, time, playerS, camera) {
    if (racingLineVisible) {
      racingLineTex.offset.y = -((time * 0.42) % 1);
    }
    if (planarManager && scene && camera) {
      const ws = wrapS(playerS);
      if (planarTrackS.length > 0) {
        let bestIdx = 0;
        let bestScore = Infinity;
        for (let i = 0; i < planarTrackS.length; i += 1) {
          const ds = signedDeltaS(planarTrackS[i], ws);
          const score = ds >= -22 && ds <= 140 ? Math.abs(ds - 24) : Math.abs(ds) + 500;
          if (score < bestScore) {
            bestScore = score;
            bestIdx = i;
          }
        }
        activePlanarIndex = bestIdx;
      }
      planarManager.update(scene, camera, ws, signedDeltaS, dt);
    }
  }

  function dispose() {
    if (group.parent) group.parent.remove(group);
    foliageFactory.dispose();
    undergrowth.dispose();
    for (let i = 0; i < pbrSets.length; i += 1) {
      pbrSets[i].dispose();
    }
    for (let i = 0; i < ownedGeos.length; i += 1) {
      ownedGeos[i].dispose();
    }
    for (let i = 0; i < ownedMats.length; i += 1) {
      ownedMats[i].dispose();
    }
    for (let i = 0; i < ownedTexs.length; i += 1) {
      ownedTexs[i].dispose();
    }
    for (let i = 0; i < trackBeams.length; i += 1) {
      trackBeams[i].geometry.dispose();
      trackBeams[i].material.dispose();
    }
  }

  if (scene && typeof scene.add === 'function') {
    scene.add(group);
  }

  return {
    circuitId: cfg.id,
    config: cfg,
    group,
    spline,
    noise,
    pbrSets,
    foliageFactory,
    undergrowth,
    totalLength,
    halfWidth,
    corners,
    sampleTrack,
    getWorldPos,
    wrapS,
    signedDeltaS,
    getSurfaceBump,
    getSurfaceType,
    getCornerAtS,
    getRecommendedSpeedAtS,
    getRacingLineLatAtS,
    getMinimapPoints: () => minimapPoints,
    worldToMinimap,
    setRacingLineVisible,
    isRacingLineVisible: () => racingLineVisible,
    setPlanarEnabled,
    setVolumetricEnabled,
    setPbrEnabled,
    setShadowsEnabled,
    getGrandstandAudits: () => placedGrandstands.map((s) => ({ ...s })),
    getTrackShaftCount: () => (volumetricEnabled ? trackBeams.length : 0),
    update,
    dispose,
  };
}
