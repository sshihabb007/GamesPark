import {
  THREE,
  PerlinNoise2D,
  SplineRoad,
  createGaussianSobelPBR,
  createPhysicalAutoMaterial,
  createBotanicalFoliageFactory,
  createRoadsideUndergrowthAssets,
  createBiomeSplatTerrain,
  applyWindShader,
  createVolumetricBeam,
  createEmissiveHalo,
} from '../../../js/three-realism-suite.js';

const HAS_DOM = typeof document !== 'undefined' && typeof document.createElement === 'function';
const TAU = Math.PI * 2;

function aimVolumetricBeam(beam, ox, oy, oz, tx, ty, tz) {
  beam.position.set(ox, oy, oz);
  beam.lookAt(ox * 2 - tx, oy * 2 - ty, oz * 2 - tz);
}

export const TRACK_ORDER = Object.freeze([
  'breakfast-bash',
  'petal-park',
  'midnight-express',
]);

export const TRACK_CATALOG = Object.freeze({
  'breakfast-bash': Object.freeze({
    id: 'breakfast-bash',
    title: 'Breakfast Bash',
    roomLabel: 'Kitchen Countertop',
    badgePrefix: 'BREAKFAST BASH',
    biomePreset: 'toy-morning',
    gradePreset: 'toy-morning',
    baseSurface: 'flour',
    envIntensity: 0.68,
    exposure: 0.85,
    bloomStrength: 0.18,
    sunShaftWeight: 0.22,
    fogColor: 0xdec8ac,
    fogDensity: 0.0005,
    aerialStrength: 0.13,
    aerialColor: 0xe2cca8,
    aerialStart: 130,
    aerialEnd: 480,
    ssaoStrength: 0.68,
    ssaoRadius: 0.9,
    sunDir: [0.42, 0.72, -0.55],
    sunColor: 0xffe4b8,
    sunIntensity: 1.42,
    hemiSky: 0xc2e2ff,
    hemiGround: 0x7c5330,
    hemiIntensity: 0.45,
    ambientColor: 0x8a684a,
    ambientIntensity: 0.16,
    headlightIntensity: 0.36,
    skyHorizon: 0xf5dcb8,
    skyZenith: 0x4f94db,
  }),
  'petal-park': Object.freeze({
    id: 'petal-park',
    title: 'Petal Park',
    roomLabel: 'Backyard Garden',
    badgePrefix: 'PETAL PARK',
    biomePreset: 'toy-garden',
    gradePreset: 'toy-garden',
    baseSurface: 'dirt',
    envIntensity: 0.72,
    exposure: 0.87,
    bloomStrength: 0.2,
    sunShaftWeight: 0.22,
    fogColor: 0xbcdcc8,
    fogDensity: 0.00058,
    aerialStrength: 0.17,
    aerialColor: 0xbcd8c4,
    aerialStart: 118,
    aerialEnd: 455,
    ssaoStrength: 0.65,
    ssaoRadius: 0.86,
    sunDir: [0.36, 0.68, -0.64],
    sunColor: 0xffe8ba,
    sunIntensity: 1.5,
    hemiSky: 0xaad8ff,
    hemiGround: 0x2c5624,
    hemiIntensity: 0.47,
    ambientColor: 0x5c7a52,
    ambientIntensity: 0.16,
    headlightIntensity: 0.34,
    skyHorizon: 0xcce8d4,
    skyZenith: 0x2b76d4,
  }),
  'midnight-express': Object.freeze({
    id: 'midnight-express',
    title: 'Midnight Express',
    roomLabel: 'Playroom at Night',
    badgePrefix: 'MIDNIGHT EXPRESS',
    biomePreset: 'toy-midnight',
    gradePreset: 'toy-midnight',
    baseSurface: 'stars',
    envIntensity: 0.48,
    exposure: 0.88,
    bloomStrength: 0.22,
    sunShaftWeight: 0.14,
    fogColor: 0x10132c,
    fogDensity: 0.00072,
    aerialStrength: 0.18,
    aerialColor: 0x15193a,
    aerialStart: 110,
    aerialEnd: 430,
    ssaoStrength: 0.64,
    ssaoRadius: 0.86,
    sunDir: [-0.28, 0.62, -0.73],
    sunColor: 0x9ab8ff,
    sunIntensity: 0.74,
    hemiSky: 0x3b4482,
    hemiGround: 0x1a1216,
    hemiIntensity: 0.38,
    ambientColor: 0x231d3d,
    ambientIntensity: 0.18,
    headlightIntensity: 0.94,
    skyHorizon: 0x241c42,
    skyZenith: 0x070b20,
  }),
});

export function getTrackMeta(trackId) {
  return TRACK_CATALOG[trackId] || TRACK_CATALOG['breakfast-bash'];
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

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function fract(x) {
  return x - Math.floor(x);
}

function createPixelWriter(ctx, w, h) {
  const hasImg = Boolean(ctx && typeof ctx.createImageData === 'function' && typeof ctx.putImageData === 'function');
  const img = hasImg ? ctx.createImageData(w, h) : null;
  const data = img ? img.data : null;
  return {
    set(idx, r, g, b) {
      if (!data) return;
      const o = idx * 4;
      data[o] = r;
      data[o + 1] = g;
      data[o + 2] = b;
      data[o + 3] = 255;
    },
    flush() {
      if (img) ctx.putImageData(img, 0, 0);
    },
  };
}

function mergeSimpleGeometries(geos) {
  let totalVerts = 0;
  let totalIdx = 0;
  const items = [];
  for (let i = 0; i < geos.length; i += 1) {
    const g = geos[i];
    if (!g || !g.attributes || !g.attributes.position) continue;
    if (!g.attributes.normal) g.computeVertexNormals();
    const vCount = g.attributes.position.count;
    const iCount = g.index ? g.index.count : vCount;
    items.push({ g, vCount, iCount });
    totalVerts += vCount;
    totalIdx += iCount;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new (totalVerts > 65535 ? Uint32Array : Uint16Array)(totalIdx);
  let vOff = 0;
  let iOff = 0;
  for (let k = 0; k < items.length; k += 1) {
    const { g, vCount, iCount } = items[k];
    const pAttr = g.attributes.position;
    const nAttr = g.attributes.normal;
    const uAttr = g.attributes.uv;
    for (let v = 0; v < vCount; v += 1) {
      const p3 = (vOff + v) * 3;
      const u2 = (vOff + v) * 2;
      positions[p3] = pAttr.getX(v);
      positions[p3 + 1] = pAttr.getY(v);
      positions[p3 + 2] = pAttr.getZ(v);
      normals[p3] = nAttr ? nAttr.getX(v) : 0;
      normals[p3 + 1] = nAttr ? nAttr.getY(v) : 1;
      normals[p3 + 2] = nAttr ? nAttr.getZ(v) : 0;
      uvs[u2] = uAttr ? uAttr.getX(v) : 0;
      uvs[u2 + 1] = uAttr ? uAttr.getY(v) : 0;
    }
    if (g.index) {
      const arr = g.index.array;
      for (let j = 0; j < iCount; j += 1) indices[iOff + j] = arr[j] + vOff;
    } else {
      for (let j = 0; j < iCount; j += 1) indices[iOff + j] = vOff + j;
    }
    vOff += vCount;
    iOff += iCount;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

let sharedPropAoTex = null;
function getSharedPropAoTexture() {
  if (sharedPropAoTex) return sharedPropAoTex;
  if (HAS_DOM) {
    const s = 128;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(s * 0.5, s * 0.5, s * 0.12, s * 0.5, s * 0.5, s * 0.49);
    g.addColorStop(0, 'rgba(6,4,8,0.88)');
    g.addColorStop(0.54, 'rgba(8,6,12,0.58)');
    g.addColorStop(0.84, 'rgba(10,8,14,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    sharedPropAoTex = new THREE.CanvasTexture(c);
    sharedPropAoTex.needsUpdate = true;
    return sharedPropAoTex;
  }
  const s = 16;
  const data = new Uint8Array(s * s * 4);
  const half = (s - 1) * 0.5;
  for (let y = 0; y < s; y += 1) {
    for (let x = 0; x < s; x += 1) {
      const r = Math.hypot((x - half) / half, (y - half) / half);
      const a = Math.max(0, 1 - r) * 0.85;
      const o = (y * s + x) * 4;
      data[o] = 6;
      data[o + 1] = 4;
      data[o + 2] = 8;
      data[o + 3] = Math.round(a * 255);
    }
  }
  sharedPropAoTex = new THREE.DataTexture(data, s, s, THREE.RGBAFormat);
  sharedPropAoTex.needsUpdate = true;
  return sharedPropAoTex;
}

function attachPropContactAo(target, radiusX, radiusZ, opacity, ownedGeos, ownedMats, yOffset = 0.06) {
  const rx = Number.isFinite(radiusX) ? radiusX : 6;
  const rz = Number.isFinite(radiusZ) ? radiusZ : rx;
  let geo = ownedGeos._sharedUnitAoGeo;
  if (!geo) {
    geo = new THREE.PlaneGeometry(2, 2);
    geo.rotateX(-Math.PI * 0.5);
    ownedGeos._sharedUnitAoGeo = geo;
    ownedGeos.push(geo);
  }
  const opKey = `_sharedAoMat_${Math.round((Number.isFinite(opacity) ? opacity : 0.72) * 100)}`;
  let mat = ownedMats[opKey];
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({
      map: getSharedPropAoTexture(),
      transparent: true,
      opacity: Number.isFinite(opacity) ? opacity : 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    ownedMats[opKey] = mat;
    ownedMats.push(mat);
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.set(rx, 1, rz);
  mesh.position.y = yOffset;
  mesh.renderOrder = 1;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  target.add(mesh);
  return mesh;
}

function createSplineDistanceHelper(spline, sampleCount = 128) {
  const xs = new Float32Array(sampleCount);
  const zs = new Float32Array(sampleCount);
  const smp = {};
  for (let i = 0; i < sampleCount; i += 1) {
    spline.sampleAt((i / sampleCount) * spline._totalLength, smp);
    xs[i] = smp.x;
    zs[i] = smp.z;
  }
  return function minDist(x, z) {
    let minSq = Infinity;
    for (let i = 0; i < sampleCount; i += 1) {
      const dx = x - xs[i];
      const dz = z - zs[i];
      const sq = dx * dx + dz * dz;
      if (sq < minSq) minSq = sq;
    }
    return Math.sqrt(minSq);
  };
}

function createTextTexture(lines, opts = {}) {
  if (!HAS_DOM) {
    const col = new THREE.Color(opts.bgHex || 0xfbbf24);
    const data = new Uint8Array([
      Math.round(col.r * 255),
      Math.round(col.g * 255),
      Math.round(col.b * 255),
      255,
    ]);
    const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  const w = opts.width || 512;
  const h = opts.height || 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  ctx.fillStyle = opts.bg || '#ff4757';
  ctx.fillRect(0, 0, w, h);

  if (opts.woodGrain) {
    for (let i = 0; i < 48; i += 1) {
      const y = (i / 48) * h;
      ctx.strokeStyle = `rgba(98,68,38,${0.09 + (i % 3) * 0.04})`;
      ctx.lineWidth = 2 + (i % 4);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.33, y + Math.sin(i) * 8, w * 0.66, y - Math.cos(i) * 8, w, y);
      ctx.stroke();
    }
  }

  if (opts.paperGrain) {
    for (let i = 0; i < 520; i += 1) {
      const px = (i * 73) % w;
      const py = (i * 139) % h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(20,12,8,0.06)';
      ctx.fillRect(px, py, 3, 2);
    }
  }

  if (opts.checker) {
    const sq = opts.checkerSize || 32;
    for (let y = 0; y < h; y += sq) {
      for (let x = 0; x < w; x += sq) {
        if (((x / sq + y / sq) | 0) % 2 === 0) {
          ctx.fillStyle = opts.checkerAlt || '#ffffff';
          ctx.fillRect(x, y, sq, sq);
        }
      }
    }
  }

  if (opts.border) {
    ctx.strokeStyle = opts.border;
    ctx.lineWidth = opts.borderWidth || 16;
    ctx.strokeRect(10, 10, w - 20, h - 20);
  }

  if (opts.badgeBg) {
    ctx.fillStyle = opts.badgeBg;
    ctx.fillRect(w * 0.1, h * 0.22, w * 0.8, h * 0.56);
  }

  if (typeof opts.onDraw === 'function') {
    opts.onDraw(ctx, w, h);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const arr = Array.isArray(lines) ? lines : [String(lines)];
  const step = h / (arr.length + 1);
  for (let i = 0; i < arr.length; i += 1) {
    const item = typeof arr[i] === 'string' ? { text: arr[i] } : arr[i];
    ctx.fillStyle = item.color || opts.fg || '#ffffff';
    ctx.font = item.font || `900 ${Math.round(h * (arr.length === 1 ? 0.52 : 0.26))}px Impact, "Trebuchet MS", sans-serif`;
    ctx.fillText(item.text, w * 0.5, item.y !== undefined ? item.y : step * (i + 1));
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createButcherBlockRoadPBR(seed) {
  return createGaussianSobelPBR({
    size: 512,
    repeatX: 1,
    repeatY: 1,
    anisotropy: 8,
    smoothPasses: 2,
    normalStrength: 0.72,
    seed,
    draw(ctx, w, h, helpers) {
      const px = createPixelWriter(ctx, w, h);
      const cols = 10;
      const rows = 5;
      const stavePalettes = [
        [164, 114, 70],
        [142, 96, 58],
        [182, 134, 86],
        [124, 80, 48],
        [172, 122, 76],
        [152, 104, 62],
      ];

      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const rowOff = y * w;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const colIdx = Math.floor(u * cols);
          const colU = fract(u * cols);
          const stagger = ((colIdx * 37) % 10) * 0.1;
          const rowCoord = v * rows + stagger;
          const rowIdx = Math.floor(rowCoord);
          const rowV = fract(rowCoord);

          const pal = stavePalettes[Math.abs(colIdx * 7 + rowIdx * 13) % stavePalettes.length];
          const warp = helpers.tileFbm(u * 0.9 + colIdx * 0.17, v * 0.7 + rowIdx * 0.23, 4, 4, 3, seed + 19);
          const ringCoord = colU * 7.5 + warp * 4.8 + Math.sin(rowV * TAU + colIdx) * 0.35;
          const grain = Math.sin(ringCoord * Math.PI) * 0.5 + 0.5;
          const fineFiber = helpers.tileNoise(u, v, 72, 16, seed + 67);
          const pore = helpers.smoothstep(0.78, 0.96, helpers.tileNoise(u, v, 96, 24, seed + 101));

          const sideSeam = 1 - helpers.smoothstep(0.008, 0.028, Math.min(colU, 1 - colU));
          const endSeam = 1 - helpers.smoothstep(0.006, 0.018, Math.min(rowV, 1 - rowV));
          const joint = Math.max(sideSeam, endSeam * 0.85);

          const shade = 0.86 + grain * 0.20 + (fineFiber - 0.5) * 0.11 - pore * 0.10 - joint * 0.18;
          const idx = rowOff + x;
          px.set(
            idx,
            clamp(Math.round(pal[0] * shade), 0, 255),
            clamp(Math.round(pal[1] * shade), 0, 255),
            clamp(Math.round(pal[2] * shade), 0, 255)
          );
          helpers.height[idx] = clamp(
            0.54 + (grain - 0.5) * 0.12 + (fineFiber - 0.5) * 0.08 - pore * 0.10 - joint * 0.16,
            0.12,
            0.94
          );
          helpers.roughness[idx] = clamp(
            0.42 + (1 - grain) * 0.14 + pore * 0.10 + joint * 0.18,
            0.36,
            0.78
          );
        }
      }
      px.flush();
    },
  });
}

function createCountertopStonePBR(seed) {
  return createGaussianSobelPBR({
    size: 512,
    repeatX: 48,
    repeatY: 48,
    anisotropy: 8,
    smoothPasses: 1,
    normalStrength: 0.72,
    seed,
    draw(ctx, w, h, helpers) {
      const px = createPixelWriter(ctx, w, h);
      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const rowOff = y * w;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const cloud = helpers.tileFbm(u, v, 4, 4, 3, seed + 11);
          const veinField = Math.abs(helpers.tileFbm(u + cloud * 0.16, v - cloud * 0.12, 3, 5, 3, seed + 47) - 0.5);
          const vein = 1 - helpers.smoothstep(0.014, 0.068, veinField);
          const quartz = helpers.tileNoise(u, v, 64, 64, seed + 89);
          const crystal = helpers.tileNoise(u, v, 128, 128, seed + 193);
          const biotite = helpers.smoothstep(0.76, 0.93, helpers.tileNoise(u, v, 72, 72, seed + 157));
          const feldspar = helpers.smoothstep(0.82, 0.96, helpers.tileNoise(u, v, 84, 84, seed + 131));
          const speck = (quartz - 0.5) * 28 + (crystal - 0.5) * 18 - biotite * 56 + feldspar * 28;
          const idx = rowOff + x;
          px.set(
            idx,
            clamp(Math.round(162 + (cloud - 0.5) * 26 - vein * 30 + speck), 0, 255),
            clamp(Math.round(149 + (cloud - 0.5) * 22 - vein * 26 + speck * 0.96), 0, 255),
            clamp(Math.round(132 + (cloud - 0.5) * 18 - vein * 22 + speck * 0.88), 0, 255)
          );
          helpers.height[idx] = clamp(0.52 + (quartz - 0.5) * 0.14 + (crystal - 0.5) * 0.10 - vein * 0.10 - biotite * 0.10 + feldspar * 0.08, 0.12, 0.94);
          helpers.roughness[idx] = clamp(0.58 + (1 - feldspar) * 0.12 + vein * 0.12 + (cloud - 0.5) * 0.10, 0.44, 0.80);
        }
      }
      px.flush();
    },
  });
}

function createDarkWalnutFloorPBR(seed) {
  return createGaussianSobelPBR({
    size: 512,
    repeatX: 22,
    repeatY: 22,
    anisotropy: 6,
    smoothPasses: 1,
    normalStrength: 1.05,
    seed,
    draw(ctx, w, h, helpers) {
      const px = createPixelWriter(ctx, w, h);
      const planks = 6;
      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const rowOff = y * w;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const pIdx = Math.floor(u * planks);
          const pU = fract(u * planks);
          const pShift = ((pIdx * 37) % 10) * 0.1;
          const pTone = ((pIdx * 53) % 9) / 9;
          const warp = helpers.tileFbm(u * 0.8 + pShift, v * 0.6, 4, 4, 3, seed + 23) * 0.28;
          const grain = Math.sin((pU * 9 + warp * 6.5) * Math.PI) * 0.5 + 0.5;
          const fiber = helpers.tileNoise(u, v, 64, 12, seed + 71);
          const sideGap = 1 - helpers.smoothstep(0.012, 0.036, Math.min(pU, 1 - pU));
          const endGap = 1 - helpers.smoothstep(0.008, 0.022, Math.abs(fract(v * 2 + pShift) - 0.5));
          const joint = Math.max(sideGap, endGap * 0.8);

          const shade = 0.72 + (pTone - 0.5) * 0.24 + (grain - 0.5) * 0.28 + (fiber - 0.5) * 0.10 - joint * 0.52;
          const idx = rowOff + x;
          px.set(
            idx,
            clamp(Math.round(58 * shade), 0, 255),
            clamp(Math.round(35 * shade), 0, 255),
            clamp(Math.round(24 * shade), 0, 255)
          );
          helpers.height[idx] = clamp(0.56 + (grain - 0.5) * 0.14 - joint * 0.36, 0.06, 0.96);
          helpers.roughness[idx] = clamp(0.46 + (1 - grain) * 0.12 + joint * 0.32, 0.40, 0.86);
        }
      }
      px.flush();
    },
  });
}

function createSubwayTilePBR(seed, repeatX = 16, repeatY = 5) {
  return createGaussianSobelPBR({
    size: 512,
    repeatX,
    repeatY,
    anisotropy: 6,
    smoothPasses: 1,
    normalStrength: 2.3,
    seed,
    draw(ctx, w, h, helpers) {
      const px = createPixelWriter(ctx, w, h);
      const cols = 4;
      const rows = 8;
      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const rowOff = y * w;
        const rowI = Math.floor(v * rows);
        const rowV = fract(v * rows);
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const colCoord = u * cols + (rowI % 2) * 0.5;
          const colI = Math.floor(colCoord) % cols;
          const colU = fract(colCoord);

          const gx = Math.min(colU, 1 - colU);
          const gy = Math.min(rowV, 1 - rowV);
          const tileX = helpers.smoothstep(0.018, 0.048, gx);
          const tileY = helpers.smoothstep(0.042, 0.105, gy);
          const tileMask = tileX * tileY;
          const bevelX = helpers.smoothstep(0.038, 0.12, gx);
          const bevelY = helpers.smoothstep(0.085, 0.22, gy);
          const bevelCrown = bevelX * bevelY;

          const kilnVar = helpers.tileNoise(colI / cols, rowI / rows, 4, 8, seed + 23);
          const glazeRipple = helpers.tileFbm(u, v, 8, 12, 2, seed + 61);
          const groutGrain = helpers.tileNoise(u, v, 64, 64, seed + 109);

          const tR = 236 + (kilnVar - 0.5) * 14 + (glazeRipple - 0.5) * 8;
          const tG = 228 + (kilnVar - 0.5) * 14 + (glazeRipple - 0.5) * 7;
          const tB = 214 + (kilnVar - 0.5) * 12 + (glazeRipple - 0.5) * 6;
          const gTone = 164 + (groutGrain - 0.5) * 20;

          const idx = rowOff + x;
          px.set(
            idx,
            clamp(Math.round(lerp(gTone, tR, tileMask)), 0, 255),
            clamp(Math.round(lerp(gTone - 4, tG, tileMask)), 0, 255),
            clamp(Math.round(lerp(gTone - 12, tB, tileMask)), 0, 255)
          );
          helpers.height[idx] = clamp(
            lerp(0.14 + (groutGrain - 0.5) * 0.08, 0.62 + bevelCrown * 0.30 + (glazeRipple - 0.5) * 0.04, tileMask),
            0.05,
            0.98
          );
          helpers.roughness[idx] = clamp(
            lerp(0.90, 0.20 + (1 - bevelCrown) * 0.08 + (glazeRipple - 0.5) * 0.03, tileMask),
            0.18,
            0.94
          );
        }
      }
      px.flush();
    },
  });
}

function createOakCabinetPBR(seed) {
  return createGaussianSobelPBR({
    size: 256,
    repeatX: 2,
    repeatY: 2,
    anisotropy: 6,
    smoothPasses: 1,
    normalStrength: 1.25,
    seed,
    draw(ctx, w, h, helpers) {
      const px = createPixelWriter(ctx, w, h);
      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const rowOff = y * w;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const warp = helpers.tileFbm(u, v * 0.45, 3, 3, 3, seed + 17);
          const cathedral = Math.sin((u * 10 + warp * 5.2) * Math.PI) * 0.5 + 0.5;
          const fiber = helpers.tileNoise(u, v, 52, 10, seed + 53);
          const shade = 0.78 + cathedral * 0.28 + (fiber - 0.5) * 0.12;
          const idx = rowOff + x;
          px.set(
            idx,
            clamp(Math.round(166 * shade), 0, 255),
            clamp(Math.round(112 * shade), 0, 255),
            clamp(Math.round(64 * shade), 0, 255)
          );
          helpers.height[idx] = clamp(0.48 + (cathedral - 0.5) * 0.22 + (fiber - 0.5) * 0.14, 0.1, 0.92);
          helpers.roughness[idx] = clamp(0.46 + (1 - cathedral) * 0.14, 0.38, 0.68);
        }
      }
      px.flush();
    },
  });
}

function createFineTerracottaPBR(seed) {
  return createGaussianSobelPBR({
    size: 512,
    repeatX: 2,
    repeatY: 2,
    anisotropy: 6,
    smoothPasses: 1,
    normalStrength: 1.05,
    seed,
    draw(ctx, w, h, helpers) {
      const px = createPixelWriter(ctx, w, h);
      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const rowOff = y * w;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const clayCloud = helpers.tileFbm(u, v, 6, 6, 3, seed + 17);
          const fineSand = helpers.tileNoise(u, v, 96, 96, seed + 53);
          const wheelRib = Math.sin(v * TAU * 18 + clayCloud * 1.4) * 0.5 + 0.5;
          const efflorescence = helpers.smoothstep(0.62, 0.92, helpers.tileFbm(u, v, 4, 4, 3, seed + 97)) *
            helpers.smoothstep(0.45, 0.95, v) * 0.34;
          const dampBase = (1 - helpers.smoothstep(0.0, 0.24, v)) *
            helpers.smoothstep(0.35, 0.8, helpers.tileFbm(u, v, 5, 5, 2, seed + 131)) * 0.32;

          let r = 178 + (clayCloud - 0.5) * 24 + (wheelRib - 0.5) * 8 + (fineSand - 0.5) * 14;
          let g = 100 + (clayCloud - 0.5) * 16 + (wheelRib - 0.5) * 6 + (fineSand - 0.5) * 10;
          let b = 68 + (clayCloud - 0.5) * 12 + (wheelRib - 0.5) * 4 + (fineSand - 0.5) * 8;

          r = lerp(r, 206, efflorescence);
          g = lerp(g, 192, efflorescence);
          b = lerp(b, 174, efflorescence);

          r = lerp(r, 78, dampBase * 0.65);
          g = lerp(g, 82, dampBase * 0.65);
          b = lerp(b, 54, dampBase * 0.65);

          const idx = rowOff + x;
          px.set(idx, clamp(Math.round(r), 0, 255), clamp(Math.round(g), 0, 255), clamp(Math.round(b), 0, 255));
          helpers.height[idx] = clamp(0.52 + (wheelRib - 0.5) * 0.14 + (clayCloud - 0.5) * 0.14 + (fineSand - 0.5) * 0.18, 0.12, 0.94);
          helpers.roughness[idx] = clamp(0.88 + (clayCloud - 0.5) * 0.06 + efflorescence * 0.06, 0.82, 0.97);
        }
      }
      px.flush();
    },
  });
}

function createWoodlandMushroomCapPBR(seed) {
  return createGaussianSobelPBR({
    size: 256,
    repeatX: 1,
    repeatY: 1,
    anisotropy: 4,
    smoothPasses: 1,
    normalStrength: 1.15,
    seed,
    draw(ctx, w, h, helpers) {
      const px = createPixelWriter(ctx, w, h);
      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const rowOff = y * w;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const mottle = helpers.tileFbm(u, v, 5, 5, 3, seed + 19);
          const fiber = helpers.tileNoise(u, v, 64, 16, seed + 59);
          const fleck = helpers.smoothstep(0.76, 0.92, helpers.tileFbm(u, v, 10, 10, 2, seed + 97)) * 0.48;
          const edgeBlend = helpers.smoothstep(0.12, 0.78, v);

          let r = lerp(112, 178, edgeBlend) + (mottle - 0.5) * 30 + (fiber - 0.5) * 14;
          let g = lerp(68, 128, edgeBlend) + (mottle - 0.5) * 22 + (fiber - 0.5) * 10;
          let b = lerp(40, 82, edgeBlend) + (mottle - 0.5) * 14 + (fiber - 0.5) * 8;
          r = lerp(r, 214, fleck * (1 - edgeBlend * 0.5));
          g = lerp(g, 196, fleck * (1 - edgeBlend * 0.5));
          b = lerp(b, 166, fleck * (1 - edgeBlend * 0.5));

          const idx = rowOff + x;
          px.set(idx, clamp(Math.round(r), 0, 255), clamp(Math.round(g), 0, 255), clamp(Math.round(b), 0, 255));
          helpers.height[idx] = clamp(0.48 + (mottle - 0.5) * 0.24 + (fiber - 0.5) * 0.14 + fleck * 0.18, 0.1, 0.95);
          helpers.roughness[idx] = clamp(0.86 + (1 - edgeBlend) * 0.06 + (fiber - 0.5) * 0.05, 0.80, 0.96);
        }
      }
      px.flush();
    },
  });
}

function createMushroomGillTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([210, 190, 158, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const cx = s * 0.5;
  const cy = s * 0.5;
  ctx.fillStyle = '#d4be9b';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 84; i += 1) {
    const a = (i / 84) * TAU;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(92,66,42,0.52)' : 'rgba(242,226,198,0.45)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * s * 0.16, cy + Math.sin(a) * s * 0.16);
    ctx.lineTo(cx + Math.cos(a) * s * 0.5, cy + Math.sin(a) * s * 0.5);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPancakeBatterPBR(seed) {
  return createGaussianSobelPBR({
    size: 256,
    repeatX: 1,
    repeatY: 1,
    anisotropy: 4,
    smoothPasses: 1,
    normalStrength: 1.95,
    seed,
    draw(ctx, w, h, helpers) {
      const px = createPixelWriter(ctx, w, h);
      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const rowOff = y * w;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const rad = Math.hypot((u - 0.5) * 2, (v - 0.5) * 2);
          const sear = 1 - helpers.smoothstep(0.58, 0.94, rad);
          const mottle = helpers.tileFbm(u, v, 6, 6, 3, seed + 13);
          const poreN = helpers.tileNoise(u, v, 34, 34, seed + 41);
          const pore = helpers.smoothstep(0.74, 0.95, poreN);
          const crumb = helpers.tileNoise(u, v, 64, 64, seed + 83);

          const idx = rowOff + x;
          px.set(
            idx,
            clamp(Math.round(lerp(236, 178 + (mottle - 0.5) * 44, sear) - pore * 42 + (crumb - 0.5) * 14), 0, 255),
            clamp(Math.round(lerp(198, 104 + (mottle - 0.5) * 34, sear) - pore * 32 + (crumb - 0.5) * 12), 0, 255),
            clamp(Math.round(lerp(128, 42 + (mottle - 0.5) * 18, sear) - pore * 18 + (crumb - 0.5) * 8), 0, 255)
          );
          helpers.height[idx] = clamp(0.62 + (mottle - 0.5) * 0.16 - pore * 0.48 + (crumb - 0.5) * 0.10, 0.04, 0.98);
          helpers.roughness[idx] = clamp(0.76 + pore * 0.16 + (1 - sear) * 0.08, 0.70, 0.95);
        }
      }
      px.flush();
    },
  });
}

function createStrawberrySkinPBR(seed) {
  return createGaussianSobelPBR({
    size: 256,
    repeatX: 2,
    repeatY: 2,
    anisotropy: 4,
    smoothPasses: 1,
    normalStrength: 2.35,
    seed,
    draw(ctx, w, h, helpers) {
      const px = createPixelWriter(ctx, w, h);
      const cellsX = 12;
      const cellsY = 10;
      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const rowOff = y * w;
        const cy = Math.floor(v * cellsY);
        const fy = fract(v * cellsY) - 0.5;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const cxCoord = u * cellsX + (cy % 2) * 0.5;
          const fx = fract(cxCoord) - 0.5;
          const dist = Math.hypot(fx * 1.15, fy * 1.0);
          const pit = 1 - helpers.smoothstep(0.08, 0.36, dist);
          const achene = 1 - helpers.smoothstep(0.04, 0.13, Math.hypot(fx * 1.35, (fy + 0.04) * 1.0));
          const ripen = helpers.tileFbm(u, v, 4, 4, 2, seed + 17);

          let r = 204 + (ripen - 0.5) * 28 - pit * 46;
          let g = 24 + (ripen - 0.5) * 14 - pit * 10;
          let b = 42 + (ripen - 0.5) * 12 - pit * 14;
          r = lerp(r, 232, achene);
          g = lerp(g, 198, achene);
          b = lerp(b, 102, achene);

          const idx = rowOff + x;
          px.set(idx, clamp(Math.round(r), 0, 255), clamp(Math.round(g), 0, 255), clamp(Math.round(b), 0, 255));
          helpers.height[idx] = clamp(0.68 - pit * 0.44 + achene * 0.34, 0.08, 0.98);
          helpers.roughness[idx] = clamp(0.16 + pit * 0.14 + achene * 0.36, 0.12, 0.68);
        }
      }
      px.flush();
    },
  });
}

function createCalyxLeafTexture() {
  const s = HAS_DOM ? 128 : 16;
  if (!HAS_DOM) {
    const data = new Uint8Array(s * s * 4);
    for (let y = 0; y < s; y += 1) {
      const ny = (y / (s - 1)) * 2 - 1;
      for (let x = 0; x < s; x += 1) {
        const nx = (x / (s - 1)) * 2 - 1;
        const inside = Math.abs(nx) < (1 - Math.abs(ny)) * 0.85;
        const o = (y * s + x) * 4;
        data[o] = 44;
        data[o + 1] = 132;
        data[o + 2] = 48;
        data[o + 3] = inside ? 255 : 0;
      }
    }
    const tex = new THREE.DataTexture(data, s, s, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, s, s);
  const grad = ctx.createLinearGradient(0, s, 0, 0);
  grad.addColorStop(0, '#1f5e24');
  grad.addColorStop(0.55, '#317d34');
  grad.addColorStop(1, '#549c42');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(s * 0.5, s * 0.98);
  ctx.bezierCurveTo(s * 0.12, s * 0.72, s * 0.18, s * 0.28, s * 0.5, s * 0.04);
  ctx.bezierCurveTo(s * 0.82, s * 0.28, s * 0.88, s * 0.72, s * 0.5, s * 0.98);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#79be5c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(s * 0.5, s * 0.94);
  ctx.lineTo(s * 0.5, s * 0.14);
  ctx.stroke();

  ctx.lineWidth = 1.6;
  for (let i = 1; i <= 4; i += 1) {
    const py = s * (0.82 - i * 0.15);
    const span = s * (0.28 - i * 0.045);
    ctx.beginPath();
    ctx.moveTo(s * 0.5, py);
    ctx.lineTo(s * 0.5 - span, py - s * 0.09);
    ctx.moveTo(s * 0.5, py);
    ctx.lineTo(s * 0.5 + span, py - s * 0.09);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createEspressoCremaTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([72, 36, 16, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s * 0.5, s * 0.5, s * 0.05, s * 0.5, s * 0.5, s * 0.5);
  g.addColorStop(0, '#2a1207');
  g.addColorStop(0.58, '#4d220d');
  g.addColorStop(0.84, '#b87638');
  g.addColorStop(0.95, '#d89b56');
  g.addColorStop(1, '#7a451c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  ctx.strokeStyle = 'rgba(232,184,122,0.34)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(s * 0.5, s * 0.5, s * 0.34, 0.2, Math.PI * 1.45);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createTabbyFurPBR(seed) {
  return createGaussianSobelPBR({
    size: 512,
    repeatX: 2,
    repeatY: 2,
    anisotropy: 6,
    smoothPasses: 1,
    normalStrength: 1.55,
    seed,
    draw(ctx, w, h, helpers) {
      const px = createPixelWriter(ctx, w, h);
      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const rowOff = y * w;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const warp = helpers.tileFbm(u, v, 4, 4, 3, seed + 13) * 0.32;
          const stripeWave = Math.sin((u * 5.0 + Math.sin(v * TAU * 1.5) * 0.5 + warp * 3.6) * TAU) * 0.5 + 0.5;
          const brokenMask = helpers.tileFbm(u * 1.6, v * 2.2, 6, 8, 2, seed + 31);
          const stripeMask = helpers.smoothstep(0.46, 0.86, stripeWave) * (0.42 + brokenMask * 0.58);
          const hairFine = helpers.tileNoise(u, v, 112, 22, seed + 47);
          const hairMed = helpers.tileFbm(u * 2.5, v * 0.75, 24, 10, 2, seed + 89);

          const baseR = 208 + (hairMed - 0.5) * 26 + (hairFine - 0.5) * 22;
          const baseG = 150 + (hairMed - 0.5) * 22 + (hairFine - 0.5) * 18;
          const baseB = 96 + (hairMed - 0.5) * 16 + (hairFine - 0.5) * 14;

          const darkR = 148 + (hairFine - 0.5) * 18;
          const darkG = 92 + (hairFine - 0.5) * 14;
          const darkB = 48 + (hairFine - 0.5) * 10;

          const idx = rowOff + x;
          px.set(
            idx,
            clamp(Math.round(lerp(baseR, darkR, stripeMask)), 0, 255),
            clamp(Math.round(lerp(baseG, darkG, stripeMask)), 0, 255),
            clamp(Math.round(lerp(baseB, darkB, stripeMask)), 0, 255)
          );
          helpers.height[idx] = clamp(0.46 + (hairFine - 0.5) * 0.38 + (hairMed - 0.5) * 0.22, 0.08, 0.96);
          helpers.roughness[idx] = clamp(0.88 + (1 - hairFine) * 0.07 + stripeMask * 0.02, 0.84, 0.97);
        }
      }
      px.flush();
    },
  });
}

function createCatEyeIrisTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([36, 178, 92, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const cx = s * 0.5;
  const cy = s * 0.5;

  ctx.fillStyle = '#091810';
  ctx.fillRect(0, 0, s, s);

  const irisGrad = ctx.createRadialGradient(cx, cy, s * 0.06, cx, cy, s * 0.48);
  irisGrad.addColorStop(0, '#c2a634');
  irisGrad.addColorStop(0.28, '#4cc45a');
  irisGrad.addColorStop(0.68, '#1b8f48');
  irisGrad.addColorStop(0.92, '#0d4a26');
  irisGrad.addColorStop(1, '#061a10');
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.48, 0, TAU);
  ctx.fill();

  for (let i = 0; i < 96; i += 1) {
    const a = (i / 96) * TAU;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(182,245,134,0.38)' : 'rgba(8,52,26,0.32)';
    ctx.lineWidth = i % 4 === 0 ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * s * 0.12, cy + Math.sin(a) * s * 0.12);
    ctx.lineTo(cx + Math.cos(a) * s * 0.46, cy + Math.sin(a) * s * 0.46);
    ctx.stroke();
  }

  ctx.fillStyle = '#05070b';
  ctx.beginPath();
  ctx.ellipse(cx, cy, s * 0.095, s * 0.36, 0, 0, TAU);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.ellipse(cx - s * 0.13, cy - s * 0.16, s * 0.075, s * 0.055, -0.4, 0, TAU);
  ctx.fill();

  ctx.fillStyle = 'rgba(210,240,255,0.65)';
  ctx.beginPath();
  ctx.arc(cx + s * 0.14, cy + s * 0.15, s * 0.032, 0, TAU);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGardenBoardwalkPBR(seed) {
  return createGaussianSobelPBR({
    size: 512,
    repeatX: 1,
    repeatY: 1,
    anisotropy: 8,
    smoothPasses: 1,
    normalStrength: 1.55,
    seed,
    draw(ctx, w, h, helpers) {
      const px = createPixelWriter(ctx, w, h);
      const planks = 10;
      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const rowOff = y * w;
        const pIdx = Math.floor(v * planks);
        const pV = fract(v * planks);
        const plankTone = ((pIdx * 53) % 11) / 11;
        const knotU = 0.22 + ((pIdx * 37) % 10) * 0.058;
        const knotV = 0.35 + ((pIdx * 29) % 10) * 0.03;

        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const gap = 1 - helpers.smoothstep(0.015, 0.048, Math.min(pV, 1 - pV));
          const warp = helpers.tileFbm(u * 1.4, v * 1.2, 6, 8, 3, seed + 17) * 0.22;
          const kd = Math.hypot((u - knotU) * 6.2, (pV - knotV) * 1.4);
          const knot = 1 - helpers.smoothstep(0.10, 0.38, kd);
          const grain = Math.sin((pV * 12 + warp * 4.5 + knot * 4.2) * Math.PI) * 0.5 + 0.5;
          const splinter = helpers.tileNoise(u, v, 24, 92, seed + 61);
          const edgeMoss = (1 - helpers.smoothstep(0.04, 0.16, Math.min(u, 1 - u))) *
            helpers.smoothstep(0.45, 0.78, helpers.tileFbm(u, v, 8, 12, 2, seed + 113));

          const nailL = 1 - helpers.smoothstep(0.007, 0.018, Math.hypot((u - 0.11) * 1.4, (pV - 0.5) * 0.35));
          const nailR = 1 - helpers.smoothstep(0.007, 0.018, Math.hypot((u - 0.89) * 1.4, (pV - 0.5) * 0.35));
          const nail = Math.max(nailL, nailR);

          const base = 0.76 + (plankTone - 0.5) * 0.22 + (grain - 0.5) * 0.22 + (splinter - 0.5) * 0.12 - knot * 0.24;
          let r = 148 * base;
          let g = 114 * base;
          let b = 78 * base;

          r = lerp(r, 64, edgeMoss * 0.72);
          g = lerp(g, 92, edgeMoss * 0.72);
          b = lerp(b, 42, edgeMoss * 0.72);
          r = lerp(r, 56, nail * 0.75);
          g = lerp(g, 54, nail * 0.75);
          b = lerp(b, 52, nail * 0.75);
          r = lerp(r, 32, gap * 0.88);
          g = lerp(g, 24, gap * 0.88);
          b = lerp(b, 18, gap * 0.88);

          const idx = rowOff + x;
          px.set(idx, clamp(Math.round(r), 0, 255), clamp(Math.round(g), 0, 255), clamp(Math.round(b), 0, 255));
          helpers.height[idx] = clamp(
            lerp(0.56 + (grain - 0.5) * 0.16 + (splinter - 0.5) * 0.12 - knot * 0.18 - nail * 0.22, 0.08, gap),
            0.06,
            0.96
          );
          helpers.roughness[idx] = clamp(
            0.82 + (1 - grain) * 0.09 + edgeMoss * 0.07 + gap * 0.10,
            0.74,
            0.97
          );
        }
      }
      px.flush();
    },
  });
}

function createCedarFencePBR(seed) {
  return createGaussianSobelPBR({
    size: 512,
    repeatX: 28,
    repeatY: 1,
    anisotropy: 6,
    smoothPasses: 1,
    normalStrength: 2.1,
    seed,
    draw(ctx, w, h, helpers) {
      const px = createPixelWriter(ctx, w, h);
      const boards = 8;
      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const rowOff = y * w;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const bIdx = Math.floor(u * boards);
          const bU = fract(u * boards);
          const gap = 1 - helpers.smoothstep(0.015, 0.05, Math.min(bU, 1 - bU));
          const tone = ((bIdx * 43) % 9) / 9;
          const warp = helpers.tileFbm(u * 1.6, v * 0.5, 6, 4, 3, seed + 23);
          const grain = Math.sin((bU * 10 + warp * 5) * Math.PI) * 0.5 + 0.5;
          const weather = helpers.smoothstep(0.62, 0.96, 1 - v) * 0.22;
          const shade = 0.72 + (tone - 0.5) * 0.22 + (grain - 0.5) * 0.22;

          let r = lerp(136 * shade, 118, weather);
          let g = lerp(96 * shade, 108, weather);
          let b = lerp(64 * shade, 96, weather);
          r = lerp(r, 24, gap);
          g = lerp(g, 18, gap);
          b = lerp(b, 14, gap);

          const idx = rowOff + x;
          px.set(idx, clamp(Math.round(r), 0, 255), clamp(Math.round(g), 0, 255), clamp(Math.round(b), 0, 255));
          helpers.height[idx] = clamp(lerp(0.56 + (grain - 0.5) * 0.22, 0.08, gap), 0.05, 0.96);
          helpers.roughness[idx] = clamp(0.86 + (1 - grain) * 0.08 + weather * 0.06, 0.80, 0.97);
        }
      }
      px.flush();
    },
  });
}

function createPottingSoilPBR(seed) {
  return createGaussianSobelPBR({
    size: 256,
    repeatX: 2,
    repeatY: 2,
    anisotropy: 4,
    smoothPasses: 1,
    normalStrength: 2.4,
    seed,
    draw(ctx, w, h, helpers) {
      const px = createPixelWriter(ctx, w, h);
      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const rowOff = y * w;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const clump = helpers.tileFbm(u, v, 10, 10, 3, seed + 17);
          const grit = helpers.tileNoise(u, v, 44, 44, seed + 59);
          const perlite = helpers.smoothstep(0.92, 0.985, helpers.tileNoise(u, v, 52, 52, seed + 97));
          const idx = rowOff + x;
          px.set(
            idx,
            clamp(Math.round(lerp(42 + clump * 34 + grit * 16, 206, perlite)), 0, 255),
            clamp(Math.round(lerp(28 + clump * 24 + grit * 12, 198, perlite)), 0, 255),
            clamp(Math.round(lerp(18 + clump * 16 + grit * 8, 184, perlite)), 0, 255)
          );
          helpers.height[idx] = clamp(0.28 + clump * 0.44 + grit * 0.24, 0.05, 0.98);
          helpers.roughness[idx] = clamp(0.92 + (1 - clump) * 0.06, 0.88, 0.98);
        }
      }
      px.flush();
    },
  });
}

function createFlowerCenterPBR(seed) {
  return createGaussianSobelPBR({
    size: 128,
    repeatX: 1,
    repeatY: 1,
    anisotropy: 4,
    smoothPasses: 1,
    normalStrength: 2.2,
    seed,
    draw(ctx, w, h, helpers) {
      const px = createPixelWriter(ctx, w, h);
      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const rowOff = y * w;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const dx = (u - 0.5) * 2;
          const dy = (v - 0.5) * 2;
          const rad = Math.hypot(dx, dy);
          const ang = Math.atan2(dy, dx);
          const spiral = Math.sin(rad * 28 + ang * 13) * 0.5 + 0.5;
          const spiral2 = Math.sin(rad * 28 - ang * 8) * 0.5 + 0.5;
          const floret = spiral * spiral2;
          const ring = helpers.smoothstep(0.52, 0.95, rad);
          const idx = rowOff + x;
          px.set(
            idx,
            clamp(Math.round(lerp(82, 206, ring) + floret * 34), 0, 255),
            clamp(Math.round(lerp(50, 148, ring) + floret * 24), 0, 255),
            clamp(Math.round(lerp(18, 32, ring) + floret * 12), 0, 255)
          );
          helpers.height[idx] = clamp(0.28 + floret * 0.65, 0.08, 0.98);
          helpers.roughness[idx] = clamp(0.84 + (1 - floret) * 0.12, 0.78, 0.96);
        }
      }
      px.flush();
    },
  });
}

function createBedroomWallpaperPBR(seed) {
  return createGaussianSobelPBR({
    size: 512,
    repeatX: 18,
    repeatY: 4,
    anisotropy: 6,
    smoothPasses: 1,
    normalStrength: 0.95,
    seed,
    draw(ctx, w, h, helpers) {
      const px = createPixelWriter(ctx, w, h);
      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const rowOff = y * w;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const stripe = Math.sin(u * TAU * 8) * 0.5 + 0.5;
          const weave = helpers.tileNoise(u, v, 64, 64, seed + 29);
          const cellU = fract(u * 4) - 0.5;
          const cellV = fract(v * 4 + (Math.floor(u * 4) % 2) * 0.5) - 0.5;
          const starDist = Math.hypot(cellU, cellV);
          const starCross = Math.min(Math.abs(cellU), Math.abs(cellV));
          const starMotif = (1 - helpers.smoothstep(0.06, 0.18, starDist)) *
            (1 - helpers.smoothstep(0.015, 0.05, starCross));
          const dotMotif = 1 - helpers.smoothstep(0.03, 0.065, Math.hypot(cellU - 0.25, cellV - 0.25));
          const motif = clamp(starMotif * 0.75 + dotMotif * 0.35, 0, 1);

          let r = 24 + stripe * 10 + (weave - 0.5) * 6;
          let g = 30 + stripe * 12 + (weave - 0.5) * 6;
          let b = 64 + stripe * 18 + (weave - 0.5) * 10;
          r = lerp(r, 152, motif * 0.55);
          g = lerp(g, 136, motif * 0.55);
          b = lerp(b, 92, motif * 0.55);

          const idx = rowOff + x;
          px.set(idx, clamp(Math.round(r), 0, 255), clamp(Math.round(g), 0, 255), clamp(Math.round(b), 0, 255));
          helpers.height[idx] = clamp(0.48 + (weave - 0.5) * 0.14 + motif * 0.22 + stripe * 0.06, 0.1, 0.94);
          helpers.roughness[idx] = clamp(0.90 - motif * 0.24 + (weave - 0.5) * 0.04, 0.62, 0.96);
        }
      }
      px.flush();
    },
  });
}

function createCorduroyPlushPBR(seed) {
  return createGaussianSobelPBR({
    size: 256,
    repeatX: 6,
    repeatY: 6,
    anisotropy: 4,
    smoothPasses: 1,
    normalStrength: 1.95,
    seed,
    draw(ctx, w, h, helpers) {
      const px = createPixelWriter(ctx, w, h);
      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const rowOff = y * w;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const wale = Math.sin(u * TAU * 16) * 0.5 + 0.5;
          const tuft = helpers.tileFbm(u, v, 24, 24, 2, seed + 43);
          const fuzz = helpers.tileNoise(u, v, 64, 32, seed + 89);
          const seam = 1 - helpers.smoothstep(0.010, 0.032, Math.abs(u - 0.5));
          const stitch = seam * helpers.smoothstep(0.42, 0.78, Math.sin(v * TAU * 14) * 0.5 + 0.5);
          const base = 196 + (wale - 0.5) * 44 + (tuft - 0.5) * 28 + (fuzz - 0.5) * 18 - seam * 68;
          const r = clamp(Math.round(lerp(base, 244, stitch * 0.85)), 0, 255);
          const g = clamp(Math.round(lerp(base - 5, 232, stitch * 0.85)), 0, 255);
          const b = clamp(Math.round(lerp(base - 12, 210, stitch * 0.85)), 0, 255);
          const idx = rowOff + x;
          px.set(idx, r, g, b);
          helpers.height[idx] = clamp(0.28 + wale * 0.48 + (tuft - 0.5) * 0.24 - seam * 0.36 + stitch * 0.38, 0.04, 0.98);
          helpers.roughness[idx] = clamp(0.88 + (1 - wale) * 0.07 + seam * 0.04, 0.84, 0.97);
        }
      }
      px.flush();
    },
  });
}

function buildClosedLoopPoints(trackId) {
  const count = 28;
  const pts = [];
  for (let i = 0; i < count; i += 1) {
    const t = (i / count) * TAU;
    let x = 0;
    let z = 0;
    let y = 0;

    if (trackId === 'breakfast-bash') {
      const rx = 219;
      const rz = 162;
      x = Math.sin(t) * rx + Math.sin(t * 2) * 36;
      z = -Math.cos(t) * rz + Math.cos(t * 3) * 19;
      const hillA = Math.exp(-Math.pow((t - 1.15) / 0.35, 2)) * 3.4;
      const hillB = Math.exp(-Math.pow((t - 4.35) / 0.38, 2)) * 4.2;
      y = hillA + hillB;
    } else if (trackId === 'petal-park') {
      const rx = 215;
      const rz = 170;
      x = Math.sin(t) * rx + Math.sin(t * 3) * 30;
      z = -Math.cos(t) * rz - Math.sin(t * 2) * 28;
      const hillA = Math.exp(-Math.pow((t - 0.95) / 0.34, 2)) * 4.6;
      const hillB = Math.exp(-Math.pow((t - 2.65) / 0.32, 2)) * 3.8;
      const hillC = Math.exp(-Math.pow((t - 4.85) / 0.36, 2)) * 5.1;
      y = hillA + hillB + hillC;
    } else {
      const rx = 224;
      const rz = 156;
      x = Math.sin(t) * rx - Math.sin(t * 2) * 38;
      z = -Math.cos(t) * rz + Math.sin(t * 3) * 23;
      const hillA = Math.exp(-Math.pow((t - 1.45) / 0.34, 2)) * 3.9;
      const hillB = Math.exp(-Math.pow((t - 3.95) / 0.36, 2)) * 4.4;
      y = hillA + hillB;
    }
    pts.push({ x, y, z });
  }
  return pts;
}

const SPEED_STRIP_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SPEED_STRIP_FRAG = `
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    float chevron = abs(vUv.x - 0.5) * 2.0;
    float scroll = fract(vUv.y * 4.0 - uTime * 3.8 + chevron * 0.65);
    float arrow = smoothstep(0.18, 0.32, scroll) * (1.0 - smoothstep(0.56, 0.72, scroll));
    float border = smoothstep(0.0, 0.1, vUv.x) * smoothstep(0.0, 0.1, 1.0 - vUv.x);
    vec3 baseCol = vec3(0.02, 0.35, 0.52);
    vec3 glowCol = vec3(0.25, 0.96, 1.0);
    vec3 col = mix(baseCol, glowCol, arrow) * (1.15 + arrow * 0.9);
    float alpha = (0.45 + arrow * 0.55) * border;
    gl_FragColor = vec4(col, alpha);
  }
`;

function buildRoadRibbonGeometry(spline, halfWidth, segments = 340, uvScaleV = 8.0) {
  const cols = 7;
  const latNorm = [-1.18, -1.0, -0.62, 0, 0.62, 1.0, 1.18];
  const vertCount = (segments + 1) * cols;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = new Uint32Array(segments * (cols - 1) * 6);
  const sample = {};

  for (let i = 0; i <= segments; i += 1) {
    const s = (i / segments) * spline._totalLength;
    spline.sampleAt(s, sample);
    const vCoord = s / uvScaleV;

    for (let c = 0; c < cols; c += 1) {
      const nLat = latNorm[c];
      const lat = nLat * halfWidth;
      const edgeDrop = Math.abs(nLat) > 1.0 ? -0.32 : 0;
      const idx = i * cols + c;
      positions[idx * 3] = sample.x + sample.rx * lat;
      positions[idx * 3 + 1] = sample.y + edgeDrop;
      positions[idx * 3 + 2] = sample.z + sample.rz * lat;
      normals[idx * 3] = 0;
      normals[idx * 3 + 1] = 1;
      normals[idx * 3 + 2] = 0;
      uvs[idx * 2] = nLat * 0.5 + 0.5;
      uvs[idx * 2 + 1] = vCoord;
    }
  }

  let ptr = 0;
  for (let i = 0; i < segments; i += 1) {
    for (let c = 0; c < cols - 1; c += 1) {
      const a = i * cols + c;
      const b = a + 1;
      const d = (i + 1) * cols + c;
      const e = d + 1;
      indices[ptr++] = a;
      indices[ptr++] = b;
      indices[ptr++] = d;
      indices[ptr++] = b;
      indices[ptr++] = e;
      indices[ptr++] = d;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function buildCurbInstancedMeshes(spline, halfWidth, totalLen, ownedGeos, ownedMats) {
  const step = 4.5;
  const count = Math.floor(totalLen / step);
  const geo = new THREE.BoxGeometry(0.95, 0.34, 4.1);
  const matRed = createPhysicalAutoMaterial({ kind: 'clearcoat', color: 0xd62839, roughness: 0.36, metalness: 0.14, clearcoat: 0.78 });
  const matCream = createPhysicalAutoMaterial({ kind: 'clearcoat', color: 0xf7eedc, roughness: 0.42, metalness: 0.06, clearcoat: 0.58 });
  ownedGeos.push(geo);
  ownedMats.push(matRed, matCream);

  const meshA = new THREE.InstancedMesh(geo, matRed, count);
  const meshB = new THREE.InstancedMesh(geo, matCream, count);
  meshA.receiveShadow = true;
  meshB.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const sample = {};
  let ia = 0;
  let ib = 0;
  for (let i = 0; i < count; i += 1) {
    const s = i * step;
    spline.sampleAt(s, sample);
    for (let side = -1; side <= 1; side += 2) {
      const lat = side * (halfWidth + 0.55);
      dummy.position.set(sample.x + sample.rx * lat, sample.y + 0.12, sample.z + sample.rz * lat);
      dummy.rotation.set(0, sample.yaw, 0);
      dummy.updateMatrix();
      if ((i + (side > 0 ? 1 : 0)) % 2 === 0) {
        if (ia < count) meshA.setMatrixAt(ia++, dummy.matrix);
      } else if (ib < count) {
        meshB.setMatrixAt(ib++, dummy.matrix);
      }
    }
  }
  meshA.count = ia;
  meshB.count = ib;
  meshA.instanceMatrix.needsUpdate = true;
  meshB.instanceMatrix.needsUpdate = true;

  const group = new THREE.Group();
  group.add(meshA, meshB);
  return group;
}

function buildBuntingFlags(spline, halfWidth, totalLen, ownedGeos, ownedMats) {
  const step = 28;
  const count = Math.floor(totalLen / step);
  const postGeo = new THREE.CylinderGeometry(0.16, 0.2, 4.4, 8);
  const flagGeo = new THREE.ConeGeometry(0.72, 1.35, 3);
  flagGeo.rotateZ(Math.PI);
  const postMat = new THREE.MeshStandardMaterial({ color: 0xc9a374, roughness: 0.78 });
  const flagColors = [0xc93844, 0xd99220, 0x1c8fa8, 0x7b42b8, 0x1f8a65];
  const flagMats = flagColors.map((hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.72 }));
  ownedGeos.push(postGeo, flagGeo);
  ownedMats.push(postMat, ...flagMats);

  const postMesh = new THREE.InstancedMesh(postGeo, postMat, count * 2);
  const flagBuckets = flagColors.map(() => []);
  const dummy = new THREE.Object3D();
  const sample = {};
  let pIdx = 0;

  for (let i = 0; i < count; i += 1) {
    const s = i * step + 10;
    spline.sampleAt(s, sample);
    for (let side = -1; side <= 1; side += 2) {
      const lat = side * (halfWidth + 2.4);
      const wx = sample.x + sample.rx * lat;
      const wz = sample.z + sample.rz * lat;
      dummy.position.set(wx, sample.y + 2.1, wz);
      dummy.rotation.set(0, sample.yaw, 0);
      dummy.updateMatrix();
      postMesh.setMatrixAt(pIdx++, dummy.matrix);

      const cIdx = (i + (side > 0 ? 2 : 0)) % flagColors.length;
      flagBuckets[cIdx].push([
        wx - sample.rx * side * 0.55,
        sample.y + 3.65,
        wz - sample.rz * side * 0.55,
        sample.yaw,
      ]);
    }
  }
  postMesh.count = pIdx;
  postMesh.instanceMatrix.needsUpdate = true;

  const group = new THREE.Group();
  group.add(postMesh);
  for (let c = 0; c < flagColors.length; c += 1) {
    const list = flagBuckets[c];
    if (!list.length) continue;
    const inst = new THREE.InstancedMesh(flagGeo, flagMats[c], list.length);
    for (let k = 0; k < list.length; k += 1) {
      dummy.position.set(list[k][0], list[k][1], list[k][2]);
      dummy.rotation.set(0, list[k][3], 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(k, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }
  return group;
}

function buildStartArch(spline, halfWidth, trackMeta, ownedGeos, ownedMats, ownedTex) {
  const sample = spline.sampleAt(0, {});
  const arch = new THREE.Group();
  arch.position.set(sample.x, sample.y, sample.z);
  arch.rotation.y = sample.yaw;

  const pillarGeo = new THREE.BoxGeometry(1.6, 10.5, 1.6);
  const pillarMat = createPhysicalAutoMaterial({ kind: 'clearcoat', color: 0xe62948, roughness: 0.28, metalness: 0.25, clearcoat: 0.9 });
  const capGeo = new THREE.SphereGeometry(1.15, 14, 10);
  const capMat = createPhysicalAutoMaterial({ kind: 'chrome', color: 0xf6c94c, metalness: 0.9, roughness: 0.16 });
  ownedGeos.push(pillarGeo, capGeo);
  ownedMats.push(pillarMat, capMat);

  for (let s = -1; s <= 1; s += 2) {
    const p = new THREE.Mesh(pillarGeo, pillarMat);
    p.position.set(s * (halfWidth + 1.4), 5.2, 0);
    p.castShadow = true;
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.set(s * (halfWidth + 1.4), 10.8, 0);
    arch.add(p, cap);
  }

  const bannerTex = createTextTexture(
    [
      { text: 'MHS TOYS · GRAND PRIX', color: '#fef08a', font: '900 42px Impact, sans-serif' },
      { text: trackMeta.title.toUpperCase(), color: '#ffffff', font: '900 32px "Trebuchet MS", sans-serif' },
    ],
    { bg: '#1e1b4b', border: '#fbbf24', width: 512, height: 160 }
  );
  ownedTex.push(bannerTex);
  const bannerGeo = new THREE.BoxGeometry((halfWidth + 1.6) * 2, 2.7, 0.9);
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    roughness: 0.35,
    emissive: 0x312e81,
    emissiveIntensity: 0.35,
  });
  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.position.set(0, 9.2, 0);
  banner.castShadow = true;
  arch.add(banner);

  const lineTex = createTextTexture('', {
    bg: '#0f172a',
    checker: true,
    checkerAlt: '#ffffff',
    checkerSize: 32,
    width: 256,
    height: 128,
  });
  ownedTex.push(lineTex);
  const lineGeo = new THREE.PlaneGeometry(halfWidth * 1.98, 3.2);
  lineGeo.rotateX(-Math.PI * 0.5);
  const lineMat = new THREE.MeshStandardMaterial({
    map: lineTex,
    roughness: 0.45,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const line = new THREE.Mesh(lineGeo, lineMat);
  line.position.set(0, 0.055, 0);
  arch.add(line);

  ownedGeos.push(bannerGeo, lineGeo);
  ownedMats.push(bannerMat, lineMat);
  return arch;
}

function buildPitCrewTunnel(spline, s, halfWidth, ownedGeos, ownedMats, ownedTex) {
  const sample = spline.sampleAt(s, {});
  const tunnel = new THREE.Group();
  tunnel.position.set(sample.x, sample.y, sample.z);
  tunnel.rotation.y = sample.yaw;

  const length = 18;
  const span = halfWidth * 2 + 2.2;
  const height = 8.4;

  const cardTex = createTextTexture(
    [
      { text: '+  MHS PIT CREW  +', color: '#c82834', font: '900 44px Impact, sans-serif' },
      { text: 'REPAIR & OVERDRIVE REFILL', color: '#1e293b', font: '900 24px "Trebuchet MS", sans-serif' },
    ],
    { bg: '#c0905d', border: '#c82834', badgeBg: '#f6f0e4', paperGrain: true, width: 512, height: 192 }
  );
  ownedTex.push(cardTex);

  const cardboardMat = new THREE.MeshStandardMaterial({
    color: 0xb88956,
    roughness: 0.9,
    metalness: 0.02,
  });
  const signMat = new THREE.MeshStandardMaterial({
    map: cardTex,
    roughness: 0.78,
  });
  const healStripMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const wallGeo = new THREE.BoxGeometry(1.4, height, length);
  const roofGeo = new THREE.BoxGeometry(span + 2.4, 1.4, length);
  const frontSignGeo = new THREE.PlaneGeometry(span - 1.5, 3.2);
  const stripGeo = new THREE.PlaneGeometry(halfWidth * 1.8, length);
  stripGeo.rotateX(-Math.PI * 0.5);

  const leftWall = new THREE.Mesh(wallGeo, cardboardMat);
  leftWall.position.set(-span * 0.5, height * 0.5, 0);
  leftWall.castShadow = true;
  const rightWall = new THREE.Mesh(wallGeo, cardboardMat);
  rightWall.position.set(span * 0.5, height * 0.5, 0);
  rightWall.castShadow = true;
  const roof = new THREE.Mesh(roofGeo, cardboardMat);
  roof.position.set(0, height + 0.5, 0);
  roof.castShadow = true;

  const frontSign = new THREE.Mesh(frontSignGeo, signMat);
  frontSign.position.set(0, height + 0.45, length * 0.5 + 0.06);
  const backSign = new THREE.Mesh(frontSignGeo, signMat);
  backSign.position.set(0, height + 0.45, -length * 0.5 - 0.06);
  backSign.rotation.y = Math.PI;

  const healStrip = new THREE.Mesh(stripGeo, healStripMat);
  healStrip.position.set(0, 0.06, 0);

  tunnel.add(leftWall, rightWall, roof, frontSign, backSign, healStrip);
  ownedGeos.push(wallGeo, roofGeo, frontSignGeo, stripGeo);
  ownedMats.push(cardboardMat, signMat, healStripMat);

  return {
    group: tunnel,
    s,
    length,
    width: halfWidth * 2,
    worldPos: new THREE.Vector3(sample.x, sample.y, sample.z),
  };
}

function buildJumpRamp(spline, s, lat, width, length, height, ownedGeos, ownedMats, ownedTex) {
  const sample = spline.sampleAt(s, {});
  const rampGroup = new THREE.Group();
  const wx = sample.x + sample.rx * lat;
  const wz = sample.z + sample.rz * lat;
  rampGroup.position.set(wx, sample.y, wz);
  rampGroup.rotation.y = sample.yaw;

  let rampMat = ownedMats._sharedRampMat;
  let lipMat = ownedMats._sharedRampLipMat;
  let deckMat = ownedMats._sharedRampDeckMat;
  if (!rampMat) {
    rampMat = createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0xe68014,
      roughness: 0.34,
      metalness: 0.2,
      clearcoat: 0.82,
    });
    lipMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const arrowTex = createTextTexture('▲ STUNT ▲', {
      bg: '#d93842',
      fg: '#fef08a',
      border: '#f8f5ec',
      width: 256,
      height: 256,
    });
    ownedTex.push(arrowTex);
    deckMat = new THREE.MeshStandardMaterial({
      map: arrowTex,
      roughness: 0.38,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    ownedMats._sharedRampMat = rampMat;
    ownedMats._sharedRampLipMat = lipMat;
    ownedMats._sharedRampDeckMat = deckMat;
    ownedMats.push(rampMat, lipMat, deckMat);
  }

  const key = `_ramp_${width}_${length}_${height}`;
  let shared = ownedGeos[key];
  if (!shared) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(length, 0);
    shape.lineTo(length, height);
    shape.quadraticCurveTo(length * 0.52, height * 0.28, 0, 0.06);
    shape.closePath();
    const extrudeGeo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
    extrudeGeo.translate(-length * 0.5, 0, -width * 0.5);
    extrudeGeo.rotateY(Math.PI * 0.5);
    const lipGeo = new THREE.BoxGeometry(width + 0.16, 0.22, 0.45);
    const slopeAngle = Math.atan2(height, length);
    const deckLen = Math.hypot(length, height) * 0.88;
    const deckGeo = new THREE.PlaneGeometry(width * 0.84, deckLen);
    deckGeo.rotateX(-Math.PI * 0.5 + slopeAngle);
    shared = { extrudeGeo, lipGeo, deckGeo };
    ownedGeos[key] = shared;
    ownedGeos.push(extrudeGeo, lipGeo, deckGeo);
  }

  const body = new THREE.Mesh(shared.extrudeGeo, rampMat);
  body.castShadow = true;
  body.receiveShadow = true;
  const lip = new THREE.Mesh(shared.lipGeo, lipMat);
  lip.position.set(0, height - 0.04, -length * 0.5 + 0.12);
  const deck = new THREE.Mesh(shared.deckGeo, deckMat);
  deck.position.set(0, height * 0.44 + 0.12, 0);
  rampGroup.add(body, lip, deck);

  return {
    group: rampGroup,
    s,
    lat,
    width,
    length,
    height,
    launchSpeed: 14.5 + height * 2.1,
    worldPos: new THREE.Vector3(wx, sample.y, wz),
  };
}

function buildCollectibleStar(ownedGeos, ownedMats) {
  let starGeo = ownedGeos._sharedStarGeo;
  let starMat = ownedMats._sharedStarMat;
  if (!starGeo) {
    const starShape = new THREE.Shape();
    const outerR = 0.72;
    const innerR = 0.32;
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * TAU + Math.PI * 0.5;
      const r = i % 2 === 0 ? outerR : innerR;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) starShape.moveTo(px, py);
      else starShape.lineTo(px, py);
    }
    starShape.closePath();
    starGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    starGeo.center();
    starMat = new THREE.MeshPhysicalMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.72,
      roughness: 0.16,
      metalness: 0.65,
      clearcoat: 1.0,
    });
    ownedGeos._sharedStarGeo = starGeo;
    ownedMats._sharedStarMat = starMat;
    ownedGeos.push(starGeo);
    ownedMats.push(starMat);
  }

  const mesh = new THREE.Mesh(starGeo, starMat);
  mesh.castShadow = false;
  return mesh;
}

function buildGiantPancakeStack(pancakePbr, ownedGeos, ownedMats) {
  let shared = ownedGeos._sharedPancake;
  if (!shared) {
    const platePts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(6.8, 0),
      new THREE.Vector2(8.9, 0.82),
      new THREE.Vector2(9.2, 1.05),
      new THREE.Vector2(8.7, 1.15),
      new THREE.Vector2(6.6, 0.45),
      new THREE.Vector2(0.01, 0.42),
    ];
    const plateGeo = new THREE.LatheGeometry(platePts, 26);
    const rimStripeGeo = new THREE.TorusGeometry(8.5, 0.14, 8, 26);
    rimStripeGeo.rotateX(Math.PI * 0.5);
    rimStripeGeo.translate(0, 0.96, 0);

    const cakeGeo = new THREE.CylinderGeometry(6.75, 6.95, 1.36, 24);

    const syrupParts = [];
    const cap = new THREE.CylinderGeometry(5.6, 6.45, 0.46, 20);
    cap.translate(0, 7.36, 0);
    syrupParts.push(cap);
    for (let d = 0; d < 7; d += 1) {
      const ang = (d / 7) * TAU + 0.2;
      const lenScale = 0.75 + (d % 3) * 0.24;
      const drip = new THREE.CapsuleGeometry(0.46, 3.9 * lenScale, 5, 10);
      drip.translate(Math.cos(ang) * 6.62, 5.15 - (lenScale - 1) * 1.2, Math.sin(ang) * 6.62);
      syrupParts.push(drip);
      const drop = new THREE.SphereGeometry(0.55, 8, 6);
      drop.translate(Math.cos(ang) * 6.68, 3.1 - (lenScale - 1) * 2.2, Math.sin(ang) * 6.68);
      syrupParts.push(drop);
    }
    const syrupGeo = mergeSimpleGeometries(syrupParts);

    const butterParts = [];
    const bPool = new THREE.CylinderGeometry(2.6, 3.2, 0.24, 16);
    bPool.translate(0.15, 7.64, -0.15);
    butterParts.push(bPool);
    const bPat = new THREE.BoxGeometry(2.65, 1.1, 2.65);
    bPat.rotateY(0.42);
    bPat.translate(0.2, 8.15, -0.2);
    butterParts.push(bPat);
    const butterGeo = mergeSimpleGeometries(butterParts);

    const plateMat = new THREE.MeshPhysicalMaterial({
      color: 0xf7f2e8,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.3,
    });
    const rimStripeMat = new THREE.MeshStandardMaterial({ color: 0x3b6ea5, roughness: 0.24 });
    const cakeTopMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: pancakePbr.map,
      normalMap: pancakePbr.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: pancakePbr.roughnessMap,
      roughness: 0.86,
    });
    const cakeSideMat = new THREE.MeshStandardMaterial({
      color: 0xe6be82,
      normalMap: pancakePbr.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.88,
    });
    const butterMat = new THREE.MeshPhysicalMaterial({
      color: 0xffe472,
      roughness: 0.20,
      metalness: 0.0,
      clearcoat: 0.78,
      clearcoatRoughness: 0.18,
      transparent: true,
      opacity: 0.92,
    });
    const syrupMat = new THREE.MeshPhysicalMaterial({
      color: 0x7c2d08,
      roughness: 0.04,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.85,
    });

    ownedGeos.push(plateGeo, rimStripeGeo, cakeGeo, syrupGeo, butterGeo);
    ownedMats.push(plateMat, rimStripeMat, cakeTopMat, cakeSideMat, butterMat, syrupMat);
    shared = { plateGeo, rimStripeGeo, cakeGeo, syrupGeo, butterGeo, plateMat, rimStripeMat, cakeTopMat, cakeSideMat, butterMat, syrupMat };
    ownedGeos._sharedPancake = shared;
  }

  const stack = new THREE.Group();
  const plate = new THREE.Mesh(shared.plateGeo, shared.plateMat);
  plate.receiveShadow = true;
  const rim = new THREE.Mesh(shared.rimStripeGeo, shared.rimStripeMat);
  stack.add(plate, rim);

  for (let i = 0; i < 5; i += 1) {
    const cake = new THREE.Mesh(shared.cakeGeo, [shared.cakeSideMat, shared.cakeTopMat, shared.cakeTopMat]);
    cake.position.set(Math.sin(i * 1.4) * 0.35, 1.15 + i * 1.32, Math.cos(i * 1.1) * 0.35);
    cake.rotation.y = i * 0.95;
    cake.castShadow = i === 0 || i === 4;
    stack.add(cake);
  }
  stack.add(new THREE.Mesh(shared.syrupGeo, shared.syrupMat));
  stack.add(new THREE.Mesh(shared.butterGeo, shared.butterMat));
  return { group: stack, cakeTopMat: shared.cakeTopMat };
}

function buildGiantStrawberry(berryPbr, calyxTex, ownedGeos, ownedMats) {
  let shared = ownedGeos._sharedBerry;
  if (!shared) {
    const profile = [
      new THREE.Vector2(0.05, 0.0),
      new THREE.Vector2(0.68, 0.45),
      new THREE.Vector2(1.38, 1.55),
      new THREE.Vector2(2.12, 3.15),
      new THREE.Vector2(2.74, 4.95),
      new THREE.Vector2(2.96, 6.45),
      new THREE.Vector2(2.58, 7.65),
      new THREE.Vector2(1.55, 8.35),
      new THREE.Vector2(0.08, 8.52),
    ];
    const berryGeo = new THREE.LatheGeometry(profile, 22);

    const leafParts = [];
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * TAU;
      const leaf = new THREE.PlaneGeometry(1.95, 2.75, 2, 2);
      const lPos = leaf.attributes.position;
      for (let v = 0; v < lPos.count; v += 1) {
        const lx = lPos.getX(v);
        const ly = lPos.getY(v);
        lPos.setZ(v, -(ly * ly) * 0.095 - (lx * lx) * 0.06);
      }
      leaf.translate(0, 1.25, 0);
      const q = new THREE.Quaternion()
        .setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a + Math.PI * 0.5)
        .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 1.24 + (i % 2) * 0.16));
      leaf.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * 0.32, 8.32, Math.sin(a) * 0.32), q, new THREE.Vector3(1, 1, 1)));
      leafParts.push(leaf);
    }
    const calyxGeo = mergeSimpleGeometries(leafParts);
    const stemGeo = new THREE.CylinderGeometry(0.22, 0.32, 1.45, 8);
    stemGeo.rotateZ(0.2);
    stemGeo.translate(0, 8.95, 0);

    const tiltRad = 1.24;
    berryGeo.rotateZ(tiltRad);
    calyxGeo.rotateZ(tiltRad);
    stemGeo.rotateZ(tiltRad);

    berryGeo.computeBoundingBox();
    const minY = berryGeo.boundingBox.min.y;
    const midX = (berryGeo.boundingBox.min.x + berryGeo.boundingBox.max.x) * 0.5;
    berryGeo.translate(-midX, -minY - 0.28, 0);
    calyxGeo.translate(-midX, -minY - 0.28, 0);
    stemGeo.translate(-midX, -minY - 0.28, 0);

    const berryMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: berryPbr.map,
      normalMap: berryPbr.normalMap,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughnessMap: berryPbr.roughnessMap,
      roughness: 0.16,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.65,
    });
    const leafMat = new THREE.MeshStandardMaterial({
      map: calyxTex,
      alphaTest: 0.44,
      side: THREE.DoubleSide,
      roughness: 0.68,
      metalness: 0.0,
    });
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x2d6a2e, roughness: 0.78 });

    ownedGeos.push(berryGeo, calyxGeo, stemGeo);
    ownedMats.push(berryMat, leafMat, stemMat);
    shared = { berryGeo, calyxGeo, stemGeo, berryMat, leafMat, stemMat };
    ownedGeos._sharedBerry = shared;
  }

  const g = new THREE.Group();
  const berry = new THREE.Mesh(shared.berryGeo, shared.berryMat);
  berry.castShadow = true;
  berry.receiveShadow = true;
  g.add(berry, new THREE.Mesh(shared.calyxGeo, shared.leafMat), new THREE.Mesh(shared.stemGeo, shared.stemMat));
  return { group: g, berryMat: shared.berryMat };
}

function buildCoffeeMug(colorHex, cremaTex, ownedGeos, ownedMats) {
  let shared = ownedGeos._sharedMug;
  if (!shared) {
    const pts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(4.0, 0.0),
      new THREE.Vector2(4.35, 0.45),
      new THREE.Vector2(4.55, 8.3),
      new THREE.Vector2(4.35, 8.75),
      new THREE.Vector2(3.92, 8.72),
      new THREE.Vector2(3.85, 7.85),
      new THREE.Vector2(3.75, 1.0),
      new THREE.Vector2(0.01, 1.0),
    ];
    const cup = new THREE.LatheGeometry(pts, 22);
    const handle = new THREE.TorusGeometry(2.55, 0.62, 10, 18, Math.PI);
    handle.rotateZ(-Math.PI * 0.5);
    handle.translate(4.25, 4.5, 0);
    const mugGeo = mergeSimpleGeometries([cup, handle]);
    const coffeeGeo = new THREE.CircleGeometry(3.88, 20);
    coffeeGeo.rotateX(-Math.PI * 0.5);
    coffeeGeo.translate(0, 7.95, 0);
    const coffeeMat = new THREE.MeshPhysicalMaterial({
      map: cremaTex,
      roughness: 0.05,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.9,
    });
    ownedGeos.push(mugGeo, coffeeGeo);
    ownedMats.push(coffeeMat);
    shared = { mugGeo, coffeeGeo, coffeeMat, mats: new Map() };
    ownedGeos._sharedMug = shared;
  }

  let cupMat = shared.mats.get(colorHex);
  if (!cupMat) {
    cupMat = new THREE.MeshPhysicalMaterial({
      color: colorHex,
      roughness: 0.11,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.45,
    });
    shared.mats.set(colorHex, cupMat);
    ownedMats.push(cupMat);
  }

  const g = new THREE.Group();
  const cup = new THREE.Mesh(shared.mugGeo, cupMat);
  cup.castShadow = true;
  cup.receiveShadow = true;
  g.add(cup, new THREE.Mesh(shared.coffeeGeo, shared.coffeeMat));
  return g;
}

function buildGiantHoneyJar(ownedGeos, ownedMats, ownedTex) {
  let shared = ownedGeos._sharedHoney;
  if (!shared) {
    const jarPts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(4.2, 0),
      new THREE.Vector2(4.65, 1.1),
      new THREE.Vector2(4.65, 7.6),
      new THREE.Vector2(3.75, 8.9),
      new THREE.Vector2(3.75, 9.6),
      new THREE.Vector2(3.55, 9.6),
    ];
    const jarGeo = new THREE.LatheGeometry(jarPts, 20);
    const honeyCoreGeo = new THREE.CylinderGeometry(4.15, 4.25, 7.4, 18);
    honeyCoreGeo.translate(0, 4.1, 0);
    const lidGeo = new THREE.CylinderGeometry(4.05, 4.05, 1.55, 18);
    lidGeo.translate(0, 10.0, 0);
    const labelGeo = new THREE.CylinderGeometry(4.68, 4.68, 3.8, 20, 1, true, -Math.PI * 0.48, Math.PI * 0.96);
    labelGeo.translate(0, 4.6, 0);

    const dipParts = [];
    const stick = new THREE.CylinderGeometry(0.32, 0.32, 8.8, 8);
    stick.rotateZ(-0.45);
    stick.translate(2.4, 11.4, 0.6);
    dipParts.push(stick);
    for (let r = 0; r < 4; r += 1) {
      const ring = new THREE.TorusGeometry(0.88, 0.22, 8, 12);
      ring.rotateX(Math.PI * 0.5);
      ring.rotateZ(-0.45);
      ring.translate(3.8 + r * 0.22, 14.1 + r * 0.42, 0.6);
      dipParts.push(ring);
    }
    const dipGeo = mergeSimpleGeometries(dipParts);

    const labelTex = createTextTexture(
      [
        { text: 'SHIHAB HONEY', color: '#6b2f0c', font: '900 38px Impact, sans-serif' },
        { text: 'MHS GOLDEN NECTAR', color: '#853c10', font: '800 22px "Trebuchet MS", sans-serif' },
        { text: '100% PURE RAW', color: '#9c4b14', font: '800 18px "Trebuchet MS", sans-serif' },
      ],
      { bg: '#f4e6c4', border: '#b86814', paperGrain: true, width: 320, height: 160 }
    );
    ownedTex.push(labelTex);
    const glassMat = createPhysicalAutoMaterial({
      kind: 'glass',
      color: 0xffd27a,
      roughness: 0.04,
      clearcoat: 1.0,
      opacity: 0.44,
      envMapIntensity: 2.1,
    });
    const honeyMat = new THREE.MeshPhysicalMaterial({
      color: 0xd97706,
      emissive: 0x7c2d08,
      emissiveIntensity: 0.22,
      roughness: 0.08,
      clearcoat: 1.0,
    });
    const lidMat = new THREE.MeshStandardMaterial({ color: 0xb02832, roughness: 0.52 });
    const labelMat = new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.78 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xc99156, roughness: 0.7 });

    ownedGeos.push(jarGeo, honeyCoreGeo, lidGeo, labelGeo, dipGeo);
    ownedMats.push(glassMat, honeyMat, lidMat, labelMat, woodMat);
    shared = { jarGeo, honeyCoreGeo, lidGeo, labelGeo, dipGeo, glassMat, honeyMat, lidMat, labelMat, woodMat };
    ownedGeos._sharedHoney = shared;
  }

  const g = new THREE.Group();
  const jar = new THREE.Mesh(shared.jarGeo, shared.glassMat);
  jar.castShadow = true;
  g.add(
    new THREE.Mesh(shared.honeyCoreGeo, shared.honeyMat),
    jar,
    new THREE.Mesh(shared.lidGeo, shared.lidMat),
    new THREE.Mesh(shared.labelGeo, shared.labelMat),
    new THREE.Mesh(shared.dipGeo, shared.woodMat)
  );
  return g;
}

function buildGiantCerealBox(ownedGeos, ownedMats, ownedTex) {
  let shared = ownedGeos._sharedCereal;
  if (!shared) {
    const boxTex = createTextTexture(
      [
        { text: 'MHS CEREAL', color: '#f4dc86', font: '900 66px Impact, sans-serif', y: 108 },
        { text: 'TURBO CRISPY STARS', color: '#f6efe4', font: '900 30px "Trebuchet MS", sans-serif', y: 176 },
        { text: '★ BY SHIHAB ★', color: '#d6e8ec', font: '900 28px "Trebuchet MS", sans-serif', y: 446 },
      ],
      {
        bg: '#a82a38',
        border: '#cfa144',
        paperGrain: true,
        width: 512,
        height: 512,
        onDraw(ctx, w, h) {
          ctx.fillStyle = '#ede3cc';
          ctx.beginPath();
          ctx.arc(w * 0.5, h * 0.59, 98, 0, Math.PI);
          ctx.fill();
          ctx.fillStyle = '#d49e38';
          for (let i = 0; i < 14; i += 1) {
            const sx = w * 0.34 + ((i * 37) % 164);
            const sy = h * 0.52 + ((i * 23) % 42);
            ctx.beginPath();
            ctx.arc(sx, sy, 10, 0, TAU);
            ctx.fill();
          }
          ctx.fillStyle = '#2d4e7c';
          ctx.fillRect(w * 0.31, h * 0.58, w * 0.38, 16);
        },
      }
    );
    const sideTex = createTextTexture(
      [
        { text: 'NUTRITION', color: '#2b2a28', font: '900 28px Impact, sans-serif' },
        { text: '100% SPEED', color: '#3b3732', font: '800 22px "Trebuchet MS", sans-serif' },
        { text: 'MHS FOODS', color: '#8c2828', font: '900 24px Impact, sans-serif' },
      ],
      { bg: '#e8dbc0', border: '#b88836', paperGrain: true, width: 192, height: 512 }
    );
    ownedTex.push(boxTex, sideTex);
    const geo = new THREE.BoxGeometry(14, 22, 5.2);
    const matFront = new THREE.MeshStandardMaterial({ map: boxTex, roughness: 0.80, metalness: 0.0 });
    const matSide = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.82, metalness: 0.0 });
    const matTop = new THREE.MeshStandardMaterial({ color: 0xc99c42, roughness: 0.82, metalness: 0.0 });
    ownedGeos.push(geo);
    ownedMats.push(matFront, matSide, matTop);
    shared = { geo, mats: [matSide, matSide, matTop, matTop, matFront, matFront] };
    ownedGeos._sharedCereal = shared;
  }
  const mesh = new THREE.Mesh(shared.geo, shared.mats);
  mesh.position.y = 11;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildStainlessToaster(ownedGeos, ownedMats) {
  let shared = ownedGeos._sharedToaster;
  if (!shared) {
    const chromeMat = createPhysicalAutoMaterial({ kind: 'chrome', color: 0xdce4ee, metalness: 0.94, roughness: 0.16, clearcoat: 0.45 });
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.58, metalness: 0.18 });
    const slotMat = new THREE.MeshStandardMaterial({ color: 0x090b10, roughness: 0.9 });
    const toastMat = new THREE.MeshStandardMaterial({ color: 0xc27a34, roughness: 0.88 });
    const crustMat = new THREE.MeshStandardMaterial({ color: 0x733f18, roughness: 0.92 });
    ownedMats.push(chromeMat, blackMat, slotMat, toastMat, crustMat);

    const bodyPart = new THREE.BoxGeometry(34, 22, 24);
    bodyPart.translate(0, 13.8, 0);
    const topCap = new THREE.CylinderGeometry(12, 12, 34, 16, 1, false, 0, Math.PI);
    topCap.rotateZ(Math.PI * 0.5);
    topCap.scale(1, 0.25, 1);
    topCap.translate(0, 24.6, 0);
    const dial = new THREE.CylinderGeometry(2.1, 2.1, 1.6, 14);
    dial.rotateZ(Math.PI * 0.5);
    dial.translate(17.5, 8.2, 0);
    const chromeGeo = mergeSimpleGeometries([bodyPart, topCap, dial]);

    const basePart = new THREE.BoxGeometry(36, 3.2, 26);
    basePart.translate(0, 1.6, 0);
    const leverA = new THREE.BoxGeometry(4.6, 1.6, 3.2);
    leverA.translate(18.4, 16.5, -5.2);
    const leverB = new THREE.BoxGeometry(4.6, 1.6, 3.2);
    leverB.translate(18.4, 16.5, 5.2);
    const blackGeo = mergeSimpleGeometries([basePart, leverA, leverB]);

    const slotParts = [];
    const slotZs = [-7.6, -2.6, 2.6, 7.6];
    for (let i = 0; i < slotZs.length; i += 1) {
      const sl = new THREE.BoxGeometry(24, 1.2, 2.6);
      sl.translate(0, 26.8, slotZs[i]);
      slotParts.push(sl);
    }
    const slotGeo = mergeSimpleGeometries(slotParts);
    const breadGeo = new THREE.BoxGeometry(19, 10, 1.9);
    ownedGeos.push(chromeGeo, blackGeo, slotGeo, breadGeo);
    shared = { chromeGeo, blackGeo, slotGeo, breadGeo, chromeMat, blackMat, slotMat, toastMat, crustMat, slotZs };
    ownedGeos._sharedToaster = shared;
  }

  const g = new THREE.Group();
  const body = new THREE.Mesh(shared.chromeGeo, shared.chromeMat);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body, new THREE.Mesh(shared.blackGeo, shared.blackMat), new THREE.Mesh(shared.slotGeo, shared.slotMat));
  for (const idx of [0, 2]) {
    const bread = new THREE.Mesh(shared.breadGeo, [shared.crustMat, shared.crustMat, shared.crustMat, shared.crustMat, shared.toastMat, shared.toastMat]);
    bread.position.set(0, 29.2 + (idx === 2 ? 1.4 : 0), shared.slotZs[idx]);
    g.add(bread);
  }
  return g;
}

function buildElectricKettle(ownedGeos, ownedMats) {
  let shared = ownedGeos._sharedKettle;
  if (!shared) {
    const chromeMat = createPhysicalAutoMaterial({ kind: 'chrome', color: 0xe3eaf2, metalness: 0.95, roughness: 0.14 });
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.52, metalness: 0.15 });
    const glassMat = createPhysicalAutoMaterial({ kind: 'glass', color: 0x7dd3fc, opacity: 0.65, clearcoat: 1.0 });
    const ledMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 2.0 });
    ownedMats.push(chromeMat, blackMat, glassMat, ledMat);

    const carafePts = [
      new THREE.Vector2(11.4, 2.8),
      new THREE.Vector2(11.8, 6.2),
      new THREE.Vector2(10.8, 18.5),
      new THREE.Vector2(9.2, 26.8),
      new THREE.Vector2(8.8, 28.4),
    ];
    const carafe = new THREE.LatheGeometry(carafePts, 22);
    const spout = new THREE.ConeGeometry(3.2, 7.6, 12);
    spout.rotateZ(0.92);
    spout.translate(-10.8, 25.4, 0);
    const chromeGeo = mergeSimpleGeometries([carafe, spout]);

    const base = new THREE.CylinderGeometry(12.2, 12.8, 2.8, 20);
    base.translate(0, 1.4, 0);
    const lid = new THREE.CylinderGeometry(8.9, 9.2, 1.8, 20);
    lid.translate(0, 29.0, 0);
    const handle = new THREE.TorusGeometry(8.2, 1.35, 10, 18, Math.PI);
    handle.rotateZ(-Math.PI * 0.5);
    handle.translate(10.4, 16.5, 0);
    const blackGeo = mergeSimpleGeometries([base, lid, handle]);

    const gaugeGeo = new THREE.BoxGeometry(1.8, 14.5, 0.8);
    gaugeGeo.translate(0, 15.2, 10.6);
    const ledGeo = new THREE.SphereGeometry(0.85, 8, 8);
    ledGeo.translate(12.2, 2.0, 2.5);
    ownedGeos.push(chromeGeo, blackGeo, gaugeGeo, ledGeo);
    shared = { chromeGeo, blackGeo, gaugeGeo, ledGeo, chromeMat, blackMat, glassMat, ledMat };
    ownedGeos._sharedKettle = shared;
  }

  const g = new THREE.Group();
  const body = new THREE.Mesh(shared.chromeGeo, shared.chromeMat);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body, new THREE.Mesh(shared.blackGeo, shared.blackMat), new THREE.Mesh(shared.gaugeGeo, shared.glassMat), new THREE.Mesh(shared.ledGeo, shared.ledMat));
  return g;
}

function buildStonewarePlateStack(ownedGeos, ownedMats) {
  const g = new THREE.Group();
  const plateParts = [];
  const rimParts = [];
  for (let i = 0; i < 6; i += 1) {
    const px = Math.sin(i) * 0.25;
    const py = 0.68 + i * 1.48;
    const pz = Math.cos(i) * 0.25;
    const p = new THREE.CylinderGeometry(11.5, 9.2, 1.35, 22);
    p.translate(px, py, pz);
    plateParts.push(p);
    const r = new THREE.TorusGeometry(11.3, 0.16, 6, 22);
    r.rotateX(Math.PI * 0.5);
    r.translate(px, py + 0.58, pz);
    rimParts.push(r);
  }
  const plateGeo = mergeSimpleGeometries(plateParts);
  const rimGeo = mergeSimpleGeometries(rimParts);
  const stoneMat = new THREE.MeshPhysicalMaterial({ color: 0xf4eee3, roughness: 0.14, clearcoat: 0.92 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x3a648c, roughness: 0.28 });
  ownedGeos.push(plateGeo, rimGeo);
  ownedMats.push(stoneMat, accentMat);
  const mesh = new THREE.Mesh(plateGeo, stoneMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh, new THREE.Mesh(rimGeo, accentMat));
  return g;
}

function buildSpiceJar(spiceHex, ownedGeos, ownedMats) {
  const g = new THREE.Group();
  const glassGeo = new THREE.CylinderGeometry(3.2, 3.2, 9.2, 14);
  glassGeo.translate(0, 4.6, 0);
  const spiceGeo = new THREE.CylinderGeometry(2.8, 2.8, 7.2, 12);
  spiceGeo.translate(0, 3.9, 0);
  const corkGeo = new THREE.CylinderGeometry(2.6, 2.3, 2.2, 12);
  corkGeo.translate(0, 9.8, 0);
  const glassMat = createPhysicalAutoMaterial({ kind: 'glass', color: 0xf0f8ff, opacity: 0.36, clearcoat: 1.0 });
  const spiceMat = new THREE.MeshStandardMaterial({ color: spiceHex, roughness: 0.94 });
  const corkMat = new THREE.MeshStandardMaterial({ color: 0xb6824e, roughness: 0.9 });
  ownedGeos.push(glassGeo, spiceGeo, corkGeo);
  ownedMats.push(glassMat, spiceMat, corkMat);
  g.add(new THREE.Mesh(spiceGeo, spiceMat), new THREE.Mesh(glassGeo, glassMat), new THREE.Mesh(corkGeo, corkMat));
  return g;
}

function buildKitchenRoomEnclosure(group, volumetricGroup, oakPbr, subwayPbr, ownedGeos, ownedMats, ownedTex, pbrBindings) {
  const roomW = 680;
  const roomD = 540;
  const halfW = roomW * 0.5;
  const halfD = roomD * 0.5;
  const tileH = 82;
  const upperWallH = 128;

  const tileMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: subwayPbr.map,
    normalMap: subwayPbr.normalMap,
    normalScale: new THREE.Vector2(1.35, 1.35),
    roughnessMap: subwayPbr.roughnessMap,
    roughness: 1.0,
    metalness: 0.04,
  });
  pbrBindings.push({ mat: tileMat, pbr: subwayPbr, pbrColor: 0xffffff, flatColor: 0xe6dcc8 });

  const plasterMat = new THREE.MeshStandardMaterial({ color: 0xe3d5be, roughness: 0.9 });
  const ceilingMat = new THREE.MeshStandardMaterial({ color: 0xefe6d5, roughness: 0.92 });
  const oakMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: oakPbr.map,
    normalMap: oakPbr.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: oakPbr.roughnessMap,
    roughness: 0.92,
    metalness: 0.04,
  });
  pbrBindings.push({ mat: oakMat, pbr: oakPbr, pbrColor: 0xffffff, flatColor: 0xa46c3c });

  const oakRecessMat = new THREE.MeshStandardMaterial({
    color: 0xd9bfa0,
    map: oakPbr.map,
    normalMap: oakPbr.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: oakPbr.roughnessMap,
    roughness: 0.96,
    metalness: 0.02,
  });
  pbrBindings.push({ mat: oakRecessMat, pbr: oakPbr, pbrColor: 0xd9bfa0, flatColor: 0x8f5c32 });

  const oakTrimMat = new THREE.MeshStandardMaterial({ color: 0x7b4c28, roughness: 0.58 });
  const steelMat = createPhysicalAutoMaterial({ kind: 'chrome', color: 0xdce4ee, metalness: 0.94, roughness: 0.18 });
  const whiteWoodMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.46 });
  const windowGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff5d6 });
  const windowGlassMat = createPhysicalAutoMaterial({ kind: 'glass', color: 0xd8f0ff, opacity: 0.24, clearcoat: 1.0 });
  ownedMats.push(tileMat, plasterMat, ceilingMat, oakMat, oakRecessMat, oakTrimMat, steelMat, whiteWoodMat, windowGlowMat, windowGlassMat);

  const wallDefs = [
    { len: roomW, pos: [0, 0, -halfD], rotY: 0 },
    { len: roomW, pos: [0, 0, halfD], rotY: Math.PI },
    { len: roomD, pos: [-halfW, 0, 0], rotY: Math.PI * 0.5 },
    { len: roomD, pos: [halfW, 0, 0], rotY: -Math.PI * 0.5 },
  ];

  const ledgeGeoN = new THREE.BoxGeometry(roomW, 5.2, 5.2);
  const ledgeGeoS = new THREE.BoxGeometry(roomD, 5.2, 5.2);
  const ceilingGeo = new THREE.PlaneGeometry(roomW + 10, roomD + 10);
  ceilingGeo.rotateX(Math.PI * 0.5);
  ownedGeos.push(ledgeGeoN, ledgeGeoS, ceilingGeo);

  const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
  ceiling.position.y = tileH + upperWallH - 4;
  group.add(ceiling);

  for (let i = 0; i < wallDefs.length; i += 1) {
    const wd = wallDefs[i];
    const bGeo = new THREE.PlaneGeometry(wd.len, tileH);
    const uGeo = new THREE.PlaneGeometry(wd.len, upperWallH);
    ownedGeos.push(bGeo, uGeo);

    const bMesh = new THREE.Mesh(bGeo, tileMat);
    bMesh.position.set(wd.pos[0], tileH * 0.5 - 0.34, wd.pos[2]);
    bMesh.rotation.y = wd.rotY;
    bMesh.receiveShadow = true;

    const uMesh = new THREE.Mesh(uGeo, plasterMat);
    uMesh.position.set(wd.pos[0], tileH + upperWallH * 0.5 - 0.34, wd.pos[2]);
    uMesh.rotation.y = wd.rotY;

    const ledge = new THREE.Mesh(i < 2 ? ledgeGeoN : ledgeGeoS, oakTrimMat);
    ledge.position.set(wd.pos[0], 2.2, wd.pos[2]);
    ledge.rotation.y = wd.rotY;

    group.add(bMesh, uMesh, ledge);
  }

  const cabW = 48;
  const cabH = 62;
  const cabD = 26;
  const cabBodyGeo = new THREE.BoxGeometry(cabW - 0.4, cabH, cabD);

  const frameParts = [];
  const stileW = 6.2;
  const railH = 6.2;
  const frameD = 2.6;
  const leftStile = new THREE.BoxGeometry(stileW, cabH - 1.2, frameD);
  leftStile.translate(-(cabW * 0.5 - stileW * 0.5 - 0.4), 0, cabD * 0.5 + frameD * 0.5);
  const rightStile = new THREE.BoxGeometry(stileW, cabH - 1.2, frameD);
  rightStile.translate(cabW * 0.5 - stileW * 0.5 - 0.4, 0, cabD * 0.5 + frameD * 0.5);
  const topRail = new THREE.BoxGeometry(cabW - stileW * 2 - 0.8, railH, frameD);
  topRail.translate(0, cabH * 0.5 - railH * 0.5 - 0.6, cabD * 0.5 + frameD * 0.5);
  const botRail = new THREE.BoxGeometry(cabW - stileW * 2 - 0.8, railH, frameD);
  botRail.translate(0, -(cabH * 0.5 - railH * 0.5 - 0.6), cabD * 0.5 + frameD * 0.5);
  const underRail = new THREE.BoxGeometry(cabW, 3.6, cabD + 2.8);
  underRail.translate(0, -(cabH * 0.5 + 1.8), 1.4);
  const crownMold = new THREE.BoxGeometry(cabW, 5.4, cabD + 4.4);
  crownMold.translate(0, cabH * 0.5 + 2.7, 2.2);
  frameParts.push(leftStile, rightStile, topRail, botRail, underRail, crownMold);
  const shakerFrameGeo = mergeSimpleGeometries(frameParts);

  const recessGeo = new THREE.BoxGeometry(cabW - stileW * 2 - 0.6, cabH - railH * 2 - 1.0, 1.0);
  recessGeo.translate(0, 0, cabD * 0.5 + 0.5);

  const handleParts = [];
  const bar = new THREE.CylinderGeometry(0.62, 0.62, 16, 8);
  bar.translate(14.5, -12, cabD * 0.5 + frameD + 2.2);
  const postA = new THREE.CylinderGeometry(0.45, 0.45, 2.2, 6);
  postA.rotateX(Math.PI * 0.5);
  postA.translate(14.5, -5.5, cabD * 0.5 + frameD + 1.1);
  const postB = new THREE.CylinderGeometry(0.45, 0.45, 2.2, 6);
  postB.rotateX(Math.PI * 0.5);
  postB.translate(14.5, -18.5, cabD * 0.5 + frameD + 1.1);
  handleParts.push(bar, postA, postB);
  const handleGeo = mergeSimpleGeometries(handleParts);
  ownedGeos.push(cabBodyGeo, shakerFrameGeo, recessGeo, handleGeo);

  const cabTransforms = [];
  const addWallCabinets = (len, posFn, rotY, skipWindow) => {
    const count = Math.floor((len - 32) / cabW);
    const startOff = -(count - 1) * cabW * 0.5;
    for (let i = 0; i < count; i += 1) {
      const offset = startOff + i * cabW;
      if (skipWindow && Math.abs(offset) < 88) continue;
      cabTransforms.push({ pos: posFn(offset), rotY });
    }
  };
  addWallCabinets(roomW, (o) => [o, 104, -halfD + 13], 0, true);
  addWallCabinets(roomW, (o) => [o, 104, halfD - 13], Math.PI, false);
  addWallCabinets(roomD, (o) => [-halfW + 13, 104, o], Math.PI * 0.5, false);
  addWallCabinets(roomD, (o) => [halfW - 13, 104, o], -Math.PI * 0.5, true);

  const cabBodyInst = new THREE.InstancedMesh(cabBodyGeo, oakMat, cabTransforms.length);
  const cabFrameInst = new THREE.InstancedMesh(shakerFrameGeo, oakMat, cabTransforms.length);
  const cabRecessInst = new THREE.InstancedMesh(recessGeo, oakRecessMat, cabTransforms.length);
  const cabHandleInst = new THREE.InstancedMesh(handleGeo, steelMat, cabTransforms.length);
  cabBodyInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < cabTransforms.length; i += 1) {
    const ct = cabTransforms[i];
    dummy.position.set(ct.pos[0], ct.pos[1], ct.pos[2]);
    dummy.rotation.set(0, ct.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    cabBodyInst.setMatrixAt(i, dummy.matrix);
    cabFrameInst.setMatrixAt(i, dummy.matrix);
    cabRecessInst.setMatrixAt(i, dummy.matrix);
    cabHandleInst.setMatrixAt(i, dummy.matrix);
  }
  cabBodyInst.instanceMatrix.needsUpdate = true;
  cabFrameInst.instanceMatrix.needsUpdate = true;
  cabRecessInst.instanceMatrix.needsUpdate = true;
  cabHandleInst.instanceMatrix.needsUpdate = true;
  group.add(cabBodyInst, cabFrameInst, cabRecessInst, cabHandleInst);

  const buildMullionedWindow = (wx, wz, rotY) => {
    const win = new THREE.Group();
    win.position.set(wx, 76, wz);
    win.rotation.y = rotY;
    const winW = 148;
    const winH = 92;

    const backGeo = new THREE.PlaneGeometry(winW - 8, winH - 8);
    const frameParts = [];
    const topBar = new THREE.BoxGeometry(winW + 10, 6.5, 8);
    topBar.translate(0, winH * 0.5, 2.5);
    const botBar = new THREE.BoxGeometry(winW + 18, 5, 16);
    botBar.translate(0, -winH * 0.5, 6);
    const leftBar = new THREE.BoxGeometry(6.5, winH + 6, 8);
    leftBar.translate(-winW * 0.5, 0, 2.5);
    const rightBar = new THREE.BoxGeometry(6.5, winH + 6, 8);
    rightBar.translate(winW * 0.5, 0, 2.5);
    frameParts.push(topBar, botBar, leftBar, rightBar);
    for (let m = -1; m <= 1; m += 1) {
      const mv = new THREE.BoxGeometry(3.2, winH - 6, 5);
      mv.translate(m * (winW * 0.25), 0, 3.2);
      frameParts.push(mv);
    }
    const mh = new THREE.BoxGeometry(winW - 6, 3.2, 5);
    mh.translate(0, 6, 3.2);
    frameParts.push(mh);
    const frameGeo = mergeSimpleGeometries(frameParts);
    ownedGeos.push(backGeo, frameGeo);

    const glow = new THREE.Mesh(backGeo, windowGlowMat);
    glow.position.z = 0.6;
    const pane = new THREE.Mesh(backGeo, windowGlassMat);
    pane.position.z = 2.6;
    win.add(glow, pane, new THREE.Mesh(frameGeo, whiteWoodMat));
    group.add(win);
  };

  buildMullionedWindow(0, -halfD + 2, 0);
  buildMullionedWindow(halfW - 2, 0, -Math.PI * 0.5);

  const windowBeamA = createVolumetricBeam(0xffe7b3, 170, 38, 0.065);
  aimVolumetricBeam(windowBeamA, -20, 88, -halfD + 14, 12, 4, -halfD + 185);
  const windowBeamB = createVolumetricBeam(0xffe7b3, 170, 38, 0.06);
  aimVolumetricBeam(windowBeamB, halfW - 14, 88, -10, halfW - 185, 4, 15);
  volumetricGroup.add(windowBeamA, windowBeamB);

  const toasterA = buildStainlessToaster(ownedGeos, ownedMats);
  toasterA.position.set(-148, -0.34, -halfD + 44);
  toasterA.rotation.y = 0.28;
  attachPropContactAo(toasterA, 22, 18, 0.72, ownedGeos, ownedMats, 0.08);
  group.add(toasterA);

  const kettleA = buildElectricKettle(ownedGeos, ownedMats);
  kettleA.position.set(145, -0.34, -halfD + 46);
  kettleA.rotation.y = -0.6;
  attachPropContactAo(kettleA, 16, 16, 0.72, ownedGeos, ownedMats, 0.08);
  group.add(kettleA);

  const toasterInfield = buildStainlessToaster(ownedGeos, ownedMats);
  toasterInfield.scale.setScalar(1.25);
  toasterInfield.position.set(-48, -0.34, -18);
  toasterInfield.rotation.y = 0.55;
  attachPropContactAo(toasterInfield, 24, 20, 0.74, ownedGeos, ownedMats, 0.08);
  group.add(toasterInfield);

  const kettleInfield = buildElectricKettle(ownedGeos, ownedMats);
  kettleInfield.scale.setScalar(1.18);
  kettleInfield.position.set(52, -0.34, -22);
  kettleInfield.rotation.y = -1.1;
  attachPropContactAo(kettleInfield, 18, 18, 0.74, ownedGeos, ownedMats, 0.08);
  group.add(kettleInfield);

  const platesInfield = buildStonewarePlateStack(ownedGeos, ownedMats);
  platesInfield.scale.setScalar(1.3);
  platesInfield.position.set(8, -0.34, 34);
  attachPropContactAo(platesInfield, 16, 16, 0.72, ownedGeos, ownedMats, 0.08);
  group.add(platesInfield);

  const spiceColors = [0xc23822, 0xdca018, 0x3f7832, 0x5c3a21];
  for (let s = 0; s < spiceColors.length; s += 1) {
    const jar = buildSpiceJar(spiceColors[s], ownedGeos, ownedMats);
    jar.scale.setScalar(1.45);
    jar.position.set(-14 + s * 11.5, -0.34, -46 + (s % 2) * 8);
    attachPropContactAo(jar, 5.2, 5.2, 0.68, ownedGeos, ownedMats, 0.08);
    group.add(jar);
  }
}

function buildGiantTabbyKitten(tabbyPbr, eyeIrisTex, ownedGeos, ownedMats) {
  const root = new THREE.Group();
  root.name = 'giant-tabby-kitten';

  const furMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tabbyPbr.map,
    normalMap: tabbyPbr.normalMap,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: tabbyPbr.roughnessMap,
    roughness: 0.96,
    metalness: 0.0,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0x8f562b,
    normalMap: tabbyPbr.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.92,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xeedcc0,
    normalMap: tabbyPbr.normalMap,
    normalScale: new THREE.Vector2(0.88, 0.88),
    roughnessMap: tabbyPbr.roughnessMap,
    roughness: 0.93,
  });
  const pinkFeltMat = new THREE.MeshStandardMaterial({ color: 0xe89eb8, roughness: 0.82 });
  const toeBeanMat = new THREE.MeshPhysicalMaterial({
    color: 0xd97d9d,
    roughness: 0.45,
    clearcoat: 0.32,
  });
  const irisDiscMat = new THREE.MeshStandardMaterial({
    map: eyeIrisTex,
    roughness: 0.12,
    emissive: 0x1a5c32,
    emissiveIntensity: 0.30,
  });
  const corneaGlassMat = createPhysicalAutoMaterial({
    kind: 'glass',
    color: 0xd8fff0,
    roughness: 0.025,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 2.35,
    opacity: 0.34,
  });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const whiskerMat = new THREE.MeshStandardMaterial({ color: 0xf5ebd8, roughness: 0.55 });
  ownedMats.push(furMat, stripeMat, creamMat, pinkFeltMat, toeBeanMat, irisDiscMat, corneaGlassMat, glintMat, whiskerMat);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 14.2, 0);
  root.add(headPivot);

  const bodyGeo = new THREE.SphereGeometry(9.2, 22, 16);
  bodyGeo.scale(1.16, 0.95, 1.04);
  const body = new THREE.Mesh(bodyGeo, furMat);
  body.position.set(0, 5.4, 4.2);
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);

  const chestBibGeo = new THREE.SphereGeometry(5.6, 16, 12);
  chestBibGeo.scale(1.02, 1.12, 0.62);
  const chestBib = new THREE.Mesh(chestBibGeo, creamMat);
  chestBib.position.set(0, 4.8, -2.6);
  root.add(chestBib);

  const headGeo = new THREE.SphereGeometry(7.2, 24, 18);
  const hPos = headGeo.attributes.position;
  for (let i = 0; i < hPos.count; i += 1) {
    let hx = hPos.getX(i);
    let hy = hPos.getY(i);
    let hz = hPos.getZ(i);
    hx *= 1.12 + (hy < 0 ? Math.min(0.14, -hy * 0.022) : -hy * 0.015);
    hy *= 0.94;
    if (hz < -2.0) {
      const muzzleT = clamp((-hz - 2.0) / 5.2, 0, 1);
      hx *= 1 - muzzleT * 0.16;
      if (hy < 1.0) hz -= muzzleT * 1.1;
    }
    hPos.setXYZ(i, hx, hy, hz);
  }
  headGeo.computeVertexNormals();
  const head = new THREE.Mesh(headGeo, furMat);
  head.castShadow = true;
  headPivot.add(head);

  const cheekParts = [];
  for (let s = -1; s <= 1; s += 2) {
    const ch = new THREE.SphereGeometry(2.6, 12, 10);
    ch.scale(1.32, 0.68, 0.72);
    ch.rotateZ(s * -0.18);
    ch.translate(s * 4.4, -1.9, -3.5);
    cheekParts.push(ch);
    const mz = new THREE.SphereGeometry(1.75, 12, 10);
    mz.scale(1.14, 0.78, 0.84);
    mz.translate(s * 1.38, -1.65, -6.9);
    cheekParts.push(mz);
  }
  const chin = new THREE.SphereGeometry(1.32, 10, 8);
  chin.scale(1.05, 0.75, 0.82);
  chin.translate(0, -2.75, -6.4);
  cheekParts.push(chin);
  const creamFaceGeo = mergeSimpleGeometries(cheekParts);
  headPivot.add(new THREE.Mesh(creamFaceGeo, creamMat));

  const stripeParts = [];
  for (let i = -1; i <= 1; i += 1) {
    const st = new THREE.CapsuleGeometry(0.46, 2.5, 4, 8);
    st.rotateZ(i * -0.2);
    st.rotateX(0.24);
    st.translate(i * 1.85, 4.35, -5.85);
    stripeParts.push(st);
  }
  const stripeGeo = mergeSimpleGeometries(stripeParts);
  headPivot.add(new THREE.Mesh(stripeGeo, stripeMat));

  const earGeo = new THREE.ConeGeometry(3.0, 5.6, 12);
  earGeo.scale(1.0, 1.0, 0.62);
  const earInnerGeo = new THREE.ConeGeometry(1.75, 3.8, 10);
  earInnerGeo.scale(1.0, 1.0, 0.42);
  for (let s = -1; s <= 1; s += 2) {
    const ear = new THREE.Mesh(earGeo, furMat);
    ear.position.set(s * 4.75, 6.8, -0.35);
    ear.rotation.z = s * -0.28;
    ear.castShadow = true;
    const inner = new THREE.Mesh(earInnerGeo, pinkFeltMat);
    inner.position.set(s * 4.7, 6.35, -1.25);
    inner.rotation.z = s * -0.28;
    headPivot.add(ear, inner);
  }

  const eyeSocketGeo = new THREE.TorusGeometry(2.02, 0.26, 8, 20);
  const irisGeo = new THREE.CircleGeometry(1.96, 22);
  const corneaGeo = new THREE.SphereGeometry(1.98, 18, 14, 0, TAU, 0, Math.PI * 0.56);
  corneaGeo.rotateX(-Math.PI * 0.5);
  const glintGeo = new THREE.SphereGeometry(0.34, 8, 6);
  const pupils = [];
  for (let s = -1; s <= 1; s += 2) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(s * 2.9, 1.35, -6.45);
    eyeGroup.rotation.y = s * -0.22;

    const rim = new THREE.Mesh(eyeSocketGeo, stripeMat);
    const iris = new THREE.Mesh(irisGeo, irisDiscMat);
    iris.rotation.y = Math.PI;
    iris.position.z = -0.1;

    const cornea = new THREE.Mesh(corneaGeo, corneaGlassMat);
    cornea.scale.set(1, 1, 0.55);
    cornea.position.z = -0.12;

    const glint = new THREE.Mesh(glintGeo, glintMat);
    glint.position.set(s * 0.42, 0.56, -1.1);

    eyeGroup.add(rim, iris, cornea, glint);
    headPivot.add(eyeGroup);
    pupils.push(iris);
  }

  const noseGeo = new THREE.ConeGeometry(1.08, 1.18, 6);
  noseGeo.rotateX(Math.PI * 0.5);
  const nose = new THREE.Mesh(noseGeo, toeBeanMat);
  nose.position.set(0, -0.68, -7.95);
  headPivot.add(nose);

  const whiskerParts = [];
  for (let s = -1; s <= 1; s += 2) {
    for (let w = -1; w <= 2; w += 1) {
      const wh = new THREE.CylinderGeometry(0.08, 0.036, 6.8, 5);
      wh.rotateZ(Math.PI * 0.5 + s * (w * 0.12 - 0.06));
      wh.rotateY(s * -0.18);
      wh.translate(s * 4.9, -1.75 + w * 0.68, -6.45);
      whiskerParts.push(wh);
    }
  }
  const whiskerGeo = mergeSimpleGeometries(whiskerParts);
  headPivot.add(new THREE.Mesh(whiskerGeo, whiskerMat));

  const pawArmPivot = new THREE.Group();
  pawArmPivot.position.set(-4.5, 4.4, -4.0);
  root.add(pawArmPivot);

  const armProfile = [
    new THREE.Vector2(0.05, 0.0),
    new THREE.Vector2(2.85, 1.2),
    new THREE.Vector2(2.55, 5.2),
    new THREE.Vector2(2.15, 8.8),
    new THREE.Vector2(1.95, 11.2),
    new THREE.Vector2(2.35, 12.2),
  ];
  const armGeo = new THREE.LatheGeometry(armProfile, 16);
  armGeo.rotateX(-Math.PI * 0.5);
  const armMesh = new THREE.Mesh(armGeo, furMat);
  armMesh.castShadow = true;

  const pawParts = [];
  const palm = new THREE.SphereGeometry(2.65, 14, 10);
  palm.scale(1.18, 0.68, 1.05);
  palm.translate(0, -0.35, -12.3);
  pawParts.push(palm);

  const fingerSpecs = [
    [-2.05, -0.52, -13.7, -0.22],
    [-0.74, -0.46, -14.55, -0.07],
    [0.74, -0.46, -14.55, 0.07],
    [2.05, -0.52, -13.7, 0.22],
  ];
  for (let f = 0; f < fingerSpecs.length; f += 1) {
    const fs = fingerSpecs[f];
    const digit = new THREE.CapsuleGeometry(0.88, 1.25, 6, 10);
    digit.rotateX(Math.PI * 0.48);
    digit.rotateY(fs[3]);
    digit.translate(fs[0], fs[1], fs[2]);
    pawParts.push(digit);
  }
  const pawGeo = mergeSimpleGeometries(pawParts);
  const pawMesh = new THREE.Mesh(pawGeo, creamMat);
  pawMesh.castShadow = true;

  const beanParts = [];
  const mainPad = new THREE.SphereGeometry(1.42, 10, 8);
  mainPad.scale(1.18, 0.36, 0.92);
  mainPad.translate(0, -1.72, -12.2);
  beanParts.push(mainPad);
  for (let t = 0; t < fingerSpecs.length; t += 1) {
    const fs = fingerSpecs[t];
    const toe = new THREE.SphereGeometry(0.72, 8, 6);
    toe.scale(0.92, 0.44, 1.12);
    toe.translate(fs[0], -1.42, fs[2] - 0.15);
    beanParts.push(toe);
  }
  const beansGeo = mergeSimpleGeometries(beanParts);
  pawArmPivot.add(armMesh, pawMesh, new THREE.Mesh(beansGeo, toeBeanMat));

  ownedGeos.push(
    bodyGeo,
    chestBibGeo,
    headGeo,
    creamFaceGeo,
    stripeGeo,
    earGeo,
    earInnerGeo,
    eyeSocketGeo,
    irisGeo,
    corneaGeo,
    glintGeo,
    noseGeo,
    whiskerGeo,
    armGeo,
    pawGeo,
    beansGeo
  );

  return { root, headPivot, pawArmPivot, pawMesh, pupils, furMat };
}

function buildGardenFlower(petalHex, scale, centerPbr, calyxTex, ownedGeos, ownedMats) {
  let shared = ownedGeos._sharedFlower;
  if (!shared) {
    const stemPts = [
      new THREE.Vector2(0.38, 0),
      new THREE.Vector2(0.32, 3.0),
      new THREE.Vector2(0.26, 6.4),
      new THREE.Vector2(0.24, 8.9),
      new THREE.Vector2(0.84, 9.6),
      new THREE.Vector2(1.32, 9.85),
    ];
    const stemGeo = new THREE.LatheGeometry(stemPts, 10);
    const sPos = stemGeo.attributes.position;
    for (let i = 0; i < sPos.count; i += 1) {
      const sy = sPos.getY(i);
      const bend = Math.sin((sy / 9.9) * Math.PI) * 0.36;
      sPos.setX(i, sPos.getX(i) + bend);
    }
    stemGeo.computeVertexNormals();

    const leafParts = [];
    for (let l = 0; l < 2; l += 1) {
      const lf = new THREE.PlaneGeometry(3.3, 4.9, 2, 2);
      const pos = lf.attributes.position;
      for (let v = 0; v < pos.count; v += 1) {
        const y = pos.getY(v);
        pos.setZ(v, -(y * y) * 0.045);
      }
      lf.translate(0, 2.3, 0);
      const side = l === 0 ? 1 : -1;
      const q = new THREE.Quaternion()
        .setFromAxisAngle(new THREE.Vector3(0, 1, 0), side * 0.9)
        .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.95));
      lf.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(side * 0.3, 2.6 + l * 2.1, 0), q, new THREE.Vector3(1, 1, 1)));
      leafParts.push(lf);
    }
    const stemLeafGeo = mergeSimpleGeometries(leafParts);

    const centerGeo = new THREE.SphereGeometry(2.25, 16, 12);
    centerGeo.scale(1, 0.46, 1);

    const makePetalRing = (count, radius, yOff, pitch, pScale) => {
      const parts = [];
      for (let i = 0; i < count; i += 1) {
        const a = ((i + (yOff > 0 ? 0.5 : 0)) / count) * TAU;
        const pg = new THREE.PlaneGeometry(1.45 * pScale, 4.4 * pScale, 2, 4);
        const pPos = pg.attributes.position;
        for (let v = 0; v < pPos.count; v += 1) {
          const px = pPos.getX(v);
          const py = pPos.getY(v);
          const t = clamp((py + 2.2 * pScale) / (4.4 * pScale), 0, 1);
          const taper = Math.sin(Math.pow(t, 0.72) * Math.PI);
          pPos.setX(v, px * (0.28 + taper * 0.85));
          const cup = -(px * px) * 0.14 + Math.sin(t * Math.PI) * 0.32 * pScale - t * t * 0.25 * pScale;
          pPos.setZ(v, cup);
        }
        pg.translate(0, 2.2 * pScale, 0);
        pg.rotateX(Math.PI * 0.5);
        const q = new THREE.Quaternion()
          .setFromAxisAngle(new THREE.Vector3(0, 1, 0), a)
          .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), pitch));
        pg.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(Math.sin(a) * radius, yOff, Math.cos(a) * radius), q, new THREE.Vector3(1, 1, 1)));
        parts.push(pg);
      }
      return mergeSimpleGeometries(parts);
    };

    const outerPetalsGeo = makePetalRing(14, 1.55, -0.06, 0.18, 1.0);
    const innerPetalsGeo = makePetalRing(12, 1.35, 0.16, -0.18, 0.82);

    const stemMat = new THREE.MeshStandardMaterial({ color: 0x2f6b32, roughness: 0.82 });
    const leafMat = new THREE.MeshStandardMaterial({
      map: calyxTex,
      alphaTest: 0.44,
      side: THREE.DoubleSide,
      roughness: 0.76,
    });
    const centerMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: centerPbr.map,
      normalMap: centerPbr.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: centerPbr.roughnessMap,
      roughness: 0.88,
    });

    ownedGeos.push(stemGeo, stemLeafGeo, centerGeo, outerPetalsGeo, innerPetalsGeo);
    ownedMats.push(stemMat, leafMat, centerMat);
    shared = { stemGeo, stemLeafGeo, centerGeo, outerPetalsGeo, innerPetalsGeo, stemMat, leafMat, centerMat, petalMats: new Map() };
    ownedGeos._sharedFlower = shared;
  }

  let pair = shared.petalMats.get(petalHex);
  if (!pair) {
    const outer = new THREE.MeshStandardMaterial({ color: petalHex, roughness: 0.62, side: THREE.DoubleSide });
    const innerCol = new THREE.Color(petalHex).lerp(new THREE.Color(0xfff5d6), 0.22);
    const inner = new THREE.MeshStandardMaterial({ color: innerCol, roughness: 0.58, side: THREE.DoubleSide });
    pair = { outer, inner };
    shared.petalMats.set(petalHex, pair);
    ownedMats.push(outer, inner);
  }

  const g = new THREE.Group();
  const stem = new THREE.Mesh(shared.stemGeo, shared.stemMat);
  stem.castShadow = true;
  g.add(stem, new THREE.Mesh(shared.stemLeafGeo, shared.leafMat));

  const bloom = new THREE.Group();
  bloom.position.set(0, 9.9, 0);
  bloom.rotation.x = 0.28;
  bloom.add(
    new THREE.Mesh(shared.centerGeo, shared.centerMat),
    new THREE.Mesh(shared.outerPetalsGeo, pair.outer),
    new THREE.Mesh(shared.innerPetalsGeo, pair.inner)
  );
  g.add(bloom);
  g.scale.setScalar(scale);
  return { group: g, bloom };
}

function buildTerracottaPot(terraPbr, soilPbr, ownedGeos, ownedMats) {
  let shared = ownedGeos._sharedPot;
  if (!shared) {
    const potPts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(4.75, 0),
      new THREE.Vector2(6.65, 9.2),
      new THREE.Vector2(7.55, 9.4),
      new THREE.Vector2(7.65, 11.4),
      new THREE.Vector2(6.65, 11.4),
      new THREE.Vector2(6.35, 9.6),
    ];
    const potGeo = new THREE.LatheGeometry(potPts, 22);
    const soilGeo = new THREE.SphereGeometry(6.25, 16, 10, 0, TAU, 0, Math.PI * 0.45);
    soilGeo.scale(1, 0.28, 1);
    soilGeo.translate(0, 9.95, 0);
    const potMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: terraPbr.map,
      normalMap: terraPbr.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: terraPbr.roughnessMap,
      roughness: 0.96,
    });
    const soilMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: soilPbr.map,
      normalMap: soilPbr.normalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: soilPbr.roughnessMap,
      roughness: 0.96,
    });
    ownedGeos.push(potGeo, soilGeo);
    ownedMats.push(potMat, soilMat);
    shared = { potGeo, soilGeo, potMat, soilMat };
    ownedGeos._sharedPot = shared;
  }

  const g = new THREE.Group();
  const pot = new THREE.Mesh(shared.potGeo, shared.potMat);
  pot.castShadow = true;
  pot.receiveShadow = true;
  const soil = new THREE.Mesh(shared.soilGeo, shared.soilMat);
  soil.receiveShadow = true;
  g.add(pot, soil);
  return { group: g, potMat: shared.potMat, soilMat: shared.soilMat };
}

function buildGardenRoomEnclosure(
  group,
  volumetricGroup,
  foliageFactory,
  undergrowth,
  cedarPbr,
  minDistToSpline,
  sampleGardenGroundY,
  halfWidth,
  rand,
  ownedGeos,
  ownedMats,
  pbrBindings
) {
  const halfW = 324;
  const halfD = 260;
  const fenceH = 44;

  const cedarMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: cedarPbr.map,
    normalMap: cedarPbr.normalMap,
    normalScale: new THREE.Vector2(1.35, 1.35),
    roughnessMap: cedarPbr.roughnessMap,
    roughness: 0.94,
  });
  pbrBindings.push({ mat: cedarMat, pbr: cedarPbr, pbrColor: 0xffffff, flatColor: 0x865d3b });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.92 });
  ownedMats.push(cedarMat, postMat);

  const sides = [
    { len: halfW * 2, pos: [0, fenceH * 0.5 - 0.34, -halfD], rotY: 0 },
    { len: halfW * 2, pos: [0, fenceH * 0.5 - 0.34, halfD], rotY: Math.PI },
    { len: halfD * 2, pos: [-halfW, fenceH * 0.5 - 0.34, 0], rotY: Math.PI * 0.5 },
    { len: halfD * 2, pos: [halfW, fenceH * 0.5 - 0.34, 0], rotY: -Math.PI * 0.5 },
  ];

  const postPositions = [];
  const ivyPositions = [];

  for (let i = 0; i < sides.length; i += 1) {
    const sd = sides[i];
    const geo = new THREE.PlaneGeometry(sd.len, fenceH);
    ownedGeos.push(geo);
    const wall = new THREE.Mesh(geo, cedarMat);
    wall.position.set(sd.pos[0], sd.pos[1], sd.pos[2]);
    wall.rotation.y = sd.rotY;
    wall.receiveShadow = true;
    group.add(wall);

    const railGeo = new THREE.BoxGeometry(sd.len, 2.8, 3.0);
    ownedGeos.push(railGeo);
    const nx = Math.sin(sd.rotY);
    const nz = Math.cos(sd.rotY);
    const rx = Math.cos(sd.rotY);
    const rz = -Math.sin(sd.rotY);
    for (const ry of [12, 34]) {
      const rail = new THREE.Mesh(railGeo, postMat);
      rail.position.set(sd.pos[0] + nx * 1.4, ry, sd.pos[2] + nz * 1.4);
      rail.rotation.y = sd.rotY;
      group.add(rail);
    }

    const postCount = Math.floor(sd.len / 28);
    for (let p = 0; p <= postCount; p += 1) {
      const off = -sd.len * 0.5 + (p / postCount) * sd.len;
      postPositions.push([sd.pos[0] + rx * off + nx * 2.1, fenceH * 0.5 + 1.2, sd.pos[2] + rz * off + nz * 2.1, sd.rotY]);
    }
    const ivyCount = Math.floor(sd.len / 20);
    for (let v = 0; v < ivyCount; v += 1) {
      const off = -sd.len * 0.48 + (v / ivyCount) * sd.len * 0.96;
      ivyPositions.push([
        sd.pos[0] + rx * off + nx * 2.4,
        fenceH - 6 - (v % 3) * 5.5,
        sd.pos[2] + rz * off + nz * 2.4,
        sd.rotY,
        0.85 + (v % 4) * 0.22,
      ]);
    }
  }

  const postGeo = new THREE.BoxGeometry(3.8, fenceH + 4.5, 3.8);
  ownedGeos.push(postGeo);
  const postInst = new THREE.InstancedMesh(postGeo, postMat, postPositions.length);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < postPositions.length; i += 1) {
    const pp = postPositions[i];
    dummy.position.set(pp[0], pp[1], pp[2]);
    dummy.rotation.set(0, pp[3], 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    postInst.setMatrixAt(i, dummy.matrix);
  }
  postInst.instanceMatrix.needsUpdate = true;
  group.add(postInst);

  const ivyPbr = foliageFactory.getFoliagePBR('street-maple');
  const ivyGeo = new THREE.PlaneGeometry(18, 22, 2, 2);
  const ivyPosAttr = ivyGeo.attributes.position;
  for (let i = 0; i < ivyPosAttr.count; i += 1) {
    const iy = ivyPosAttr.getY(i);
    ivyPosAttr.setZ(i, Math.sin((iy / 11) * Math.PI) * 1.8);
  }
  ivyGeo.computeVertexNormals();
  ownedGeos.push(ivyGeo);
  const ivyMat = new THREE.MeshStandardMaterial({
    map: ivyPbr.map,
    normalMap: ivyPbr.normalMap,
    roughnessMap: ivyPbr.roughnessMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 1.0,
    metalness: 0.0,
    alphaTest: 0.44,
    transparent: false,
    side: THREE.DoubleSide,
  });
  ivyMat.userData._botanicalFoliage = 'garden-ivy';
  applyWindShader(ivyMat, {
    sharedUniforms: foliageFactory.windUniforms,
    windStrength: 0.22,
    baseY: -8,
    frequency: 1.7,
  });
  ownedMats.push(ivyMat);
  const ivyInst = new THREE.InstancedMesh(ivyGeo, ivyMat, ivyPositions.length);
  for (let i = 0; i < ivyPositions.length; i += 1) {
    const iv = ivyPositions[i];
    dummy.position.set(iv[0], iv[1], iv[2]);
    dummy.rotation.set(0, iv[3], (rand() - 0.5) * 0.28);
    dummy.scale.setScalar(iv[4]);
    dummy.updateMatrix();
    ivyInst.setMatrixAt(i, dummy.matrix);
  }
  ivyInst.instanceMatrix.needsUpdate = true;
  group.add(ivyInst);

  const treeSpecies = ['street-maple', 'autumn-birch', 'tuscan-cypress', 'autumn-oak'];
  const treeSpecs = treeSpecies.map((sp) => foliageFactory.buildTreeSpec(sp, { scale: 1.0 }));
  const treePlacements = treeSpecs.map(() => []);

  const ringCount = 36;
  for (let i = 0; i < ringCount; i += 1) {
    const a = (i / ringCount) * TAU;
    const tx = Math.cos(a) * (halfW + 18 + (i % 3) * 14);
    const tz = Math.sin(a) * (halfD + 16 + (i % 2) * 12);
    const spIdx = i % treeSpecs.length;
    treePlacements[spIdx].push({ x: tx, y: sampleGardenGroundY(tx, tz) - 0.15, z: tz, scale: 9.5 + rand() * 4.5, yaw: rand() * TAU });
  }

  const infieldSeeds = [
    [-72, -32], [68, -28], [0, 12], [-34, 46], [42, 44], [-102, 18], [96, 20],
  ];
  for (let i = 0; i < infieldSeeds.length; i += 1) {
    const [ix, iz] = infieldSeeds[i];
    if (minDistToSpline(ix, iz) > halfWidth + 24) {
      treePlacements[i % treeSpecs.length].push({
        x: ix,
        y: sampleGardenGroundY(ix, iz) - 0.15,
        z: iz,
        scale: 4.8 + rand() * 2.4,
        yaw: rand() * TAU,
      });
    }
  }

  for (let s = 0; s < treeSpecs.length; s += 1) {
    const list = treePlacements[s];
    if (!list.length) continue;
    const spec = treeSpecs[s];
    const trunkInst = new THREE.InstancedMesh(spec.trunkGeo, spec.trunkMat, list.length);
    const canopyInst = new THREE.InstancedMesh(spec.canopyGeo, spec.canopyMat, list.length);
    trunkInst.receiveShadow = true;
    for (let i = 0; i < list.length; i += 1) {
      const p = list[i];
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.yaw, 0);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      canopyInst.setMatrixAt(i, dummy.matrix);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    canopyInst.instanceMatrix.needsUpdate = true;
    group.add(trunkInst, canopyInst);
  }

  const canopyBeamAnchors = [
    [-72, 48, -32],
    [68, 46, -28],
    [0, 50, 12],
  ];
  for (let b = 0; b < canopyBeamAnchors.length; b += 1) {
    const a = canopyBeamAnchors[b];
    const beam = createVolumetricBeam(0xffe8b0, 68, 16, 0.05);
    aimVolumetricBeam(beam, a[0], a[1], a[2], a[0] - 24, 0, a[2] + 38);
    volumetricGroup.add(beam);
  }

  const grassTransforms = [];
  const scatterTransforms = [];
  const rockTransforms = [];
  for (let i = 0; i < 420; i += 1) {
    const gx = (rand() - 0.5) * (halfW * 1.9);
    const gz = (rand() - 0.5) * (halfD * 1.9);
    const dist = minDistToSpline(gx, gz);
    if (dist < halfWidth + 4.8) continue;
    if (grassTransforms.length < 240) {
      grassTransforms.push({ x: gx, z: gz, scale: 3.8 + rand() * 4.2, yaw: rand() * TAU });
    } else if (scatterTransforms.length < 110) {
      scatterTransforms.push({ x: gx, z: gz, scale: 3.2 + rand() * 3.5, yaw: rand() * TAU });
    } else if (rockTransforms.length < 64 && dist > halfWidth + 10) {
      rockTransforms.push({ x: gx, z: gz, scale: 2.8 + rand() * 4.2, yaw: rand() * TAU });
    }
  }

  if (grassTransforms.length > 0) {
    const grassInst = new THREE.InstancedMesh(undergrowth.grassGeo, undergrowth.grassMat, grassTransforms.length);
    for (let i = 0; i < grassTransforms.length; i += 1) {
      const t = grassTransforms[i];
      dummy.position.set(t.x, sampleGardenGroundY(t.x, t.z), t.z);
      dummy.rotation.set(0, t.yaw, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      grassInst.setMatrixAt(i, dummy.matrix);
    }
    grassInst.instanceMatrix.needsUpdate = true;
    group.add(grassInst);
  }

  if (scatterTransforms.length > 0) {
    const scatterInst = new THREE.InstancedMesh(undergrowth.scatterGeo, undergrowth.scatterMat, scatterTransforms.length);
    for (let i = 0; i < scatterTransforms.length; i += 1) {
      const t = scatterTransforms[i];
      dummy.position.set(t.x, sampleGardenGroundY(t.x, t.z) + 0.06, t.z);
      dummy.rotation.set(0, t.yaw, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      scatterInst.setMatrixAt(i, dummy.matrix);
    }
    scatterInst.instanceMatrix.needsUpdate = true;
    group.add(scatterInst);
  }

  if (rockTransforms.length > 0) {
    const rockInst = new THREE.InstancedMesh(undergrowth.rockGeo, undergrowth.rockMat, rockTransforms.length);
    rockInst.receiveShadow = true;
    for (let i = 0; i < rockTransforms.length; i += 1) {
      const t = rockTransforms[i];
      dummy.position.set(t.x, sampleGardenGroundY(t.x, t.z) - 0.12, t.z);
      dummy.rotation.set(0, t.yaw, 0);
      dummy.scale.set(t.scale, t.scale * 0.72, t.scale);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
    }
    rockInst.instanceMatrix.needsUpdate = true;
    group.add(rockInst);
  }
}

function buildGiantMushroom(capPbr, gillTex, ownedGeos, ownedMats) {
  let shared = ownedGeos._sharedMushroom;
  if (!shared) {
    const stalkPts = [
      new THREE.Vector2(0.05, 0),
      new THREE.Vector2(2.45, 0),
      new THREE.Vector2(2.65, 1.4),
      new THREE.Vector2(2.05, 3.6),
      new THREE.Vector2(1.55, 5.8),
      new THREE.Vector2(1.85, 6.8),
    ];
    const stalkGeo = new THREE.LatheGeometry(stalkPts, 14);
    const stPos = stalkGeo.attributes.position;
    for (let i = 0; i < stPos.count; i += 1) {
      const sy = stPos.getY(i);
      stPos.setX(i, stPos.getX(i) + Math.sin((sy / 6.8) * Math.PI) * 0.45);
    }
    stalkGeo.computeVertexNormals();

    const capPts = [
      new THREE.Vector2(5.45, 6.2),
      new THREE.Vector2(5.65, 6.85),
      new THREE.Vector2(4.85, 8.2),
      new THREE.Vector2(3.15, 9.5),
      new THREE.Vector2(1.25, 10.1),
      new THREE.Vector2(0.04, 10.2),
    ];
    const capGeo = new THREE.LatheGeometry(capPts, 20);
    const cPos = capGeo.attributes.position;
    for (let i = 0; i < cPos.count; i += 1) {
      const cx = cPos.getX(i);
      const cz = cPos.getZ(i);
      const a = Math.atan2(cz, cx);
      const r = Math.hypot(cx, cz);
      const wave = Math.sin(a * 5 + 0.4) * 0.18 * (r / 5.5);
      cPos.setY(i, cPos.getY(i) + wave);
    }
    capGeo.computeVertexNormals();

    const gillGeo = new THREE.RingGeometry(1.55, 5.38, 20);
    gillGeo.rotateX(Math.PI * 0.5);
    gillGeo.translate(0, 6.28, 0);

    const stalkMat = new THREE.MeshStandardMaterial({
      color: 0xe6d7bc,
      normalMap: capPbr.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.92,
      metalness: 0.0,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: capPbr.map,
      normalMap: capPbr.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: capPbr.roughnessMap,
      roughness: 0.94,
      metalness: 0.0,
    });
    const gillMat = new THREE.MeshStandardMaterial({
      map: gillTex,
      roughness: 0.92,
      side: THREE.DoubleSide,
    });

    ownedGeos.push(stalkGeo, capGeo, gillGeo);
    ownedMats.push(stalkMat, capMat, gillMat);
    shared = { stalkGeo, capGeo, gillGeo, stalkMat, capMat, gillMat };
    ownedGeos._sharedMushroom = shared;
  }

  const g = new THREE.Group();
  const stalk = new THREE.Mesh(shared.stalkGeo, shared.stalkMat);
  stalk.castShadow = true;
  stalk.receiveShadow = true;
  const cap = new THREE.Mesh(shared.capGeo, shared.capMat);
  cap.castShadow = true;
  cap.receiveShadow = true;
  g.add(stalk, cap, new THREE.Mesh(shared.gillGeo, shared.gillMat));
  return { group: g, capMat: shared.capMat };
}

function buildGiantTeddyBear(corduroyPbr, furHex, ownedGeos, ownedMats) {
  let shared = ownedGeos._sharedTeddy;
  if (!shared) {
    const furParts = [];
    const belly = new THREE.SphereGeometry(7.2, 18, 14);
    belly.scale(1.0, 1.15, 0.92);
    belly.translate(0, 8.2, 0);
    furParts.push(belly);
    const head = new THREE.SphereGeometry(5.4, 18, 14);
    head.translate(0, 17.8, 0.4);
    furParts.push(head);
    for (let s = -1; s <= 1; s += 2) {
      const ear = new THREE.SphereGeometry(1.9, 10, 8);
      ear.translate(s * 4.2, 22.0, 0.2);
      furParts.push(ear);
      const leg = new THREE.CapsuleGeometry(2.15, 4.6, 6, 10);
      leg.rotateX(Math.PI * 0.46);
      leg.translate(s * 4.6, 3.0, 4.6);
      furParts.push(leg);
      const arm = new THREE.CapsuleGeometry(2.15, 4.6, 6, 10);
      arm.rotateZ(s * 0.55);
      arm.translate(s * 6.8, 11.2, 1.4);
      furParts.push(arm);
    }
    const furGeo = mergeSimpleGeometries(furParts);

    const snoutParts = [];
    const tummy = new THREE.SphereGeometry(4.8, 14, 10);
    tummy.scale(0.95, 1.08, 0.45);
    tummy.translate(0, 8.0, 5.4);
    snoutParts.push(tummy);
    const snout = new THREE.SphereGeometry(1.95, 12, 10);
    snout.translate(0, 16.9, 5.1);
    snoutParts.push(snout);
    for (let s = -1; s <= 1; s += 2) {
      const earIn = new THREE.SphereGeometry(1.15, 8, 6);
      earIn.translate(s * 4.15, 22.0, 1.35);
      snoutParts.push(earIn);
      const pad = new THREE.SphereGeometry(1.45, 8, 6);
      pad.scale(1.0, 1.15, 0.35);
      pad.translate(s * 4.6, 2.8, 8.6);
      snoutParts.push(pad);
    }
    const snoutGeo = mergeSimpleGeometries(snoutParts);

    const scarfParts = [];
    const ring = new THREE.TorusGeometry(4.65, 1.18, 8, 18);
    ring.rotateX(Math.PI * 0.5);
    ring.translate(0, 13.6, 0.2);
    scarfParts.push(ring);
    const tail = new THREE.BoxGeometry(1.85, 5.4, 0.68);
    tail.rotateZ(-0.22);
    tail.translate(2.8, 11.0, 4.4);
    scarfParts.push(tail);
    const scarfGeo = mergeSimpleGeometries(scarfParts);

    const stitchParts = [];
    for (let st = 0; st < 6; st += 1) {
      const seam = new THREE.BoxGeometry(0.24, 0.92, 0.24);
      seam.rotateX(-0.62);
      seam.translate(0, 19.3 + st * 0.92, 4.95 - st * 0.72);
      stitchParts.push(seam);
    }
    for (let st = 0; st < 5; st += 1) {
      const bSeam = new THREE.BoxGeometry(0.22, 0.86, 0.22);
      bSeam.translate(0, 5.2 + st * 1.4, 7.6);
      stitchParts.push(bSeam);
    }
    const stitchGeo = mergeSimpleGeometries(stitchParts);

    const btnParts = [];
    const nose = new THREE.SphereGeometry(0.68, 10, 8);
    nose.scale(1.25, 0.88, 0.95);
    nose.translate(0, 17.45, 6.75);
    btnParts.push(nose);
    for (let s = -1; s <= 1; s += 2) {
      const eye = new THREE.SphereGeometry(0.68, 10, 8);
      eye.translate(s * 1.9, 18.8, 4.75);
      btnParts.push(eye);
    }
    const btnGeo = mergeSimpleGeometries(btnParts);

    const glintParts = [];
    for (let s = -1; s <= 1; s += 2) {
      const gl = new THREE.SphereGeometry(0.18, 6, 6);
      gl.translate(s * 1.9 + s * 0.22, 19.04, 5.31);
      glintParts.push(gl);
    }
    const glintGeo = mergeSimpleGeometries(glintParts);

    const snoutMat = new THREE.MeshStandardMaterial({
      color: 0xe6c8a2,
      map: corduroyPbr.map,
      normalMap: corduroyPbr.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.91,
    });
    const scarfMat = new THREE.MeshStandardMaterial({
      color: 0xb8242e,
      normalMap: corduroyPbr.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.88,
    });
    const stitchMat = new THREE.MeshStandardMaterial({ color: 0xe8d8be, roughness: 0.85 });
    const buttonEyeMat = createPhysicalAutoMaterial({
      kind: 'glass',
      color: 0x05070e,
      roughness: 0.03,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 2.35,
      transparent: false,
      opacity: 1.0,
      depthWrite: true,
    });
    const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xfff5d6 });

    ownedGeos.push(furGeo, snoutGeo, scarfGeo, stitchGeo, btnGeo, glintGeo);
    ownedMats.push(snoutMat, scarfMat, stitchMat, buttonEyeMat, catchlightMat);
    shared = { furGeo, snoutGeo, scarfGeo, stitchGeo, btnGeo, glintGeo, snoutMat, scarfMat, stitchMat, buttonEyeMat, catchlightMat, furMats: new Map() };
    ownedGeos._sharedTeddy = shared;
  }

  let furMat = shared.furMats.get(furHex);
  if (!furMat) {
    furMat = new THREE.MeshStandardMaterial({
      color: furHex,
      map: corduroyPbr.map,
      normalMap: corduroyPbr.normalMap,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: corduroyPbr.roughnessMap,
      roughness: 0.95,
      metalness: 0.0,
    });
    shared.furMats.set(furHex, furMat);
    ownedMats.push(furMat);
  }

  const g = new THREE.Group();
  const body = new THREE.Mesh(shared.furGeo, furMat);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(
    body,
    new THREE.Mesh(shared.snoutGeo, shared.snoutMat),
    new THREE.Mesh(shared.scarfGeo, shared.scarfMat),
    new THREE.Mesh(shared.stitchGeo, shared.stitchMat),
    new THREE.Mesh(shared.btnGeo, shared.buttonEyeMat),
    new THREE.Mesh(shared.glintGeo, shared.catchlightMat)
  );
  return { group: g, furMat };
}

function buildAbcBlock(letter, colorHex, size, ownedGeos, ownedMats, ownedTex) {
  const colStr = `#${new THREE.Color(colorHex).getHexString()}`;
  const tex = createTextTexture(letter, {
    bg: '#eedbb2',
    fg: colStr,
    border: colStr,
    borderWidth: 26,
    woodGrain: true,
    width: 256,
    height: 256,
  });
  ownedTex.push(tex);

  let frameGeo = ownedGeos[`_abcFrame_${size}`];
  let coreGeo = ownedGeos[`_abcCore_${size}`];
  let woodEdgeMat = ownedMats._abcWoodMat;
  if (!frameGeo) {
    coreGeo = new THREE.BoxGeometry(size * 0.94, size * 0.94, size * 0.94);
    coreGeo.translate(0, size * 0.5, 0);
    const railParts = [];
    const h = size * 0.48;
    for (const sy of [-h, h]) {
      for (const sz of [-h, h]) {
        const rX = new THREE.BoxGeometry(size, size * 0.12, size * 0.12);
        rX.translate(0, size * 0.5 + sy, sz);
        railParts.push(rX);
        const rZ = new THREE.BoxGeometry(size * 0.12, size * 0.12, size);
        rZ.translate(sz, size * 0.5 + sy, 0);
        railParts.push(rZ);
      }
    }
    frameGeo = mergeSimpleGeometries(railParts);
    ownedGeos[`_abcFrame_${size}`] = frameGeo;
    ownedGeos[`_abcCore_${size}`] = coreGeo;
    ownedGeos.push(frameGeo, coreGeo);
  }
  if (!woodEdgeMat) {
    woodEdgeMat = new THREE.MeshStandardMaterial({ color: 0xc9a36a, roughness: 0.68 });
    ownedMats._abcWoodMat = woodEdgeMat;
    ownedMats.push(woodEdgeMat);
  }

  const faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62 });
  ownedMats.push(faceMat);

  const blockGroup = new THREE.Group();
  const core = new THREE.Mesh(coreGeo, faceMat);
  core.castShadow = true;
  core.receiveShadow = true;
  blockGroup.add(core, new THREE.Mesh(frameGeo, woodEdgeMat));
  return blockGroup;
}

function buildRainbowPencil(colorHex, ownedGeos, ownedMats) {
  let shared = ownedGeos._sharedPencil;
  if (!shared) {
    const shaftGeo = new THREE.CylinderGeometry(1.15, 1.15, 22, 6);
    shaftGeo.translate(0, 11, 0);
    const ferruleGeo = new THREE.CylinderGeometry(1.18, 1.18, 1.8, 10);
    ferruleGeo.translate(0, 0.9, 0);
    const tipWoodGeo = new THREE.ConeGeometry(1.15, 3.4, 6);
    tipWoodGeo.translate(0, 23.7, 0);
    const leadGeo = new THREE.ConeGeometry(0.38, 1.2, 6);
    leadGeo.translate(0, 25.0, 0);
    const brassMat = createPhysicalAutoMaterial({ kind: 'chrome', color: 0xeec45c, metalness: 0.9, roughness: 0.2 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xefd3a8, roughness: 0.76 });
    ownedGeos.push(shaftGeo, ferruleGeo, tipWoodGeo, leadGeo);
    ownedMats.push(brassMat, woodMat);
    shared = { shaftGeo, ferruleGeo, tipWoodGeo, leadGeo, brassMat, woodMat, shaftMats: new Map() };
    ownedGeos._sharedPencil = shared;
  }

  let shaftMat = shared.shaftMats.get(colorHex);
  if (!shaftMat) {
    shaftMat = createPhysicalAutoMaterial({ kind: 'clearcoat', color: colorHex, roughness: 0.34, clearcoat: 0.65 });
    shared.shaftMats.set(colorHex, shaftMat);
    ownedMats.push(shaftMat);
  }

  const g = new THREE.Group();
  const shaft = new THREE.Mesh(shared.shaftGeo, shaftMat);
  shaft.castShadow = true;
  g.add(
    shaft,
    new THREE.Mesh(shared.ferruleGeo, shared.brassMat),
    new THREE.Mesh(shared.tipWoodGeo, shared.woodMat),
    new THREE.Mesh(shared.leadGeo, shaftMat)
  );
  return g;
}

function buildToySpaceRocket(ownedGeos, ownedMats) {
  let shared = ownedGeos._sharedRocket;
  if (!shared) {
    const bodyGeo = new THREE.CylinderGeometry(2.6, 3.6, 13.5, 16);
    bodyGeo.translate(0, 8.4, 0);
    const redParts = [];
    const nose = new THREE.ConeGeometry(2.6, 5.2, 16);
    nose.translate(0, 17.7, 0);
    redParts.push(nose);
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * TAU;
      const fin = new THREE.BoxGeometry(0.6, 5.4, 3.8);
      fin.rotateY(a);
      fin.translate(Math.sin(a) * 3.6, 3.1, Math.cos(a) * 3.6);
      redParts.push(fin);
    }
    const redGeo = mergeSimpleGeometries(redParts);
    const winRimGeo = new THREE.TorusGeometry(1.38, 0.26, 8, 16);
    winRimGeo.translate(0, 10.6, 3.18);
    const winGeo = new THREE.CircleGeometry(1.3, 14);
    winGeo.translate(0, 10.6, 3.22);

    const whiteMat = createPhysicalAutoMaterial({ kind: 'clearcoat', color: 0xebe8e0, roughness: 0.24, clearcoat: 0.88 });
    const redMat = createPhysicalAutoMaterial({ kind: 'clearcoat', color: 0xb82430, roughness: 0.26, clearcoat: 0.88 });
    const chromeMat = createPhysicalAutoMaterial({ kind: 'chrome', color: 0xe6edf5, metalness: 0.94, roughness: 0.14 });
    const cyanMat = createPhysicalAutoMaterial({
      kind: 'glass',
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.58,
      clearcoat: 1.0,
      opacity: 0.92,
    });
    ownedGeos.push(bodyGeo, redGeo, winRimGeo, winGeo);
    ownedMats.push(whiteMat, redMat, chromeMat, cyanMat);
    shared = { bodyGeo, redGeo, winRimGeo, winGeo, whiteMat, redMat, chromeMat, cyanMat };
    ownedGeos._sharedRocket = shared;
  }

  const g = new THREE.Group();
  const body = new THREE.Mesh(shared.bodyGeo, shared.whiteMat);
  body.castShadow = true;
  g.add(
    body,
    new THREE.Mesh(shared.redGeo, shared.redMat),
    new THREE.Mesh(shared.winRimGeo, shared.chromeMat),
    new THREE.Mesh(shared.winGeo, shared.cyanMat)
  );
  return g;
}

function buildToyTrainBoss(oakPbr, ownedGeos, ownedMats, ownedTex) {
  const train = new THREE.Group();
  train.name = 'wooden-toy-train';

  const redMat = createPhysicalAutoMaterial({ kind: 'clearcoat', color: 0xb81e2c, roughness: 0.26, metalness: 0.20, clearcoat: 0.92 });
  const blueMat = createPhysicalAutoMaterial({ kind: 'clearcoat', color: 0x1e3f7a, roughness: 0.30, metalness: 0.18, clearcoat: 0.85 });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xd6b084,
    map: oakPbr.map,
    normalMap: oakPbr.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: oakPbr.roughnessMap,
    roughness: 0.78,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x6b4024,
    map: oakPbr.map,
    normalMap: oakPbr.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.72,
  });
  const barkLogMat = new THREE.MeshStandardMaterial({
    color: 0x7b5230,
    map: oakPbr.map,
    normalMap: oakPbr.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.88,
  });
  const brassMat = createPhysicalAutoMaterial({ kind: 'chrome', color: 0xf4c860, roughness: 0.16, metalness: 0.94, clearcoat: 0.5 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x262b36, roughness: 0.44, metalness: 0.72 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff3b0,
    emissive: 0xffd166,
    emissiveIntensity: 2.2,
    roughness: 0.12,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x182032, roughness: 0.42, metalness: 0.32 });

  const plaqueTex = createTextTexture('MHS TOYS', {
    bg: '#1e1b4b',
    fg: '#fde047',
    border: '#fbbf24',
    width: 256,
    height: 96,
  });
  ownedTex.push(plaqueTex);
  const plaqueMat = new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.4 });
  ownedMats.push(redMat, blueMat, woodMat, darkWoodMat, barkLogMat, brassMat, ironMat, lampMat, wheelMat, plaqueMat);

  const brassParts = [];
  const darkParts = [];
  const wheelParts = [];
  const woodParts = [];
  const logParts = [];
  const ironParts = [];

  const boilerGeo = new THREE.CylinderGeometry(1.75, 1.75, 5.2, 18);
  boilerGeo.rotateZ(Math.PI * 0.5);
  boilerGeo.translate(1.6, 2.65, 0);

  const cabGeo = new THREE.BoxGeometry(3.4, 4.4, 3.8);
  cabGeo.translate(-2.2, 3.3, 0);

  const chassis = new THREE.BoxGeometry(8.6, 0.78, 3.7);
  chassis.translate(0.1, 1.35, 0);
  const chimney = new THREE.CylinderGeometry(0.68, 0.46, 2.2, 12);
  chimney.translate(2.9, 4.8, 0);
  darkParts.push(chassis, chimney);

  for (const bx of [0.4, 2.4]) {
    const band = new THREE.TorusGeometry(1.79, 0.11, 8, 20);
    band.rotateY(Math.PI * 0.5);
    band.translate(bx, 2.65, 0);
    brassParts.push(band);
  }
  const dome = new THREE.SphereGeometry(0.75, 10, 8);
  dome.translate(1.1, 4.35, 0);
  const cabRoof = new THREE.BoxGeometry(3.9, 0.45, 4.2);
  cabRoof.translate(-2.2, 5.6, 0);
  const chimneyRim = new THREE.TorusGeometry(0.68, 0.12, 6, 14);
  chimneyRim.rotateX(Math.PI * 0.5);
  chimneyRim.translate(2.9, 5.85, 0);
  const cow = new THREE.ConeGeometry(1.9, 2.1, 4);
  cow.rotateZ(-Math.PI * 0.5);
  cow.translate(4.95, 1.35, 0);
  brassParts.push(dome, cabRoof, chimneyRim, cow);

  for (let wx = -2.6; wx <= 2.8; wx += 2.7) {
    for (let s = -1; s <= 1; s += 2) {
      const wh = new THREE.CylinderGeometry(0.95, 0.95, 0.45, 14);
      wh.rotateX(Math.PI * 0.5);
      wh.translate(wx, 0.95, s * 1.9);
      wheelParts.push(wh);
      const hub = new THREE.CylinderGeometry(0.36, 0.36, 0.52, 10);
      hub.rotateX(Math.PI * 0.5);
      hub.translate(wx, 0.95, s * 1.92);
      brassParts.push(hub);
    }
  }

  for (let w = 0; w < 3; w += 1) {
    const ox = -7.6 - w * 6.4;
    const coupler = new THREE.CylinderGeometry(0.18, 0.18, 1.6, 8);
    coupler.rotateZ(Math.PI * 0.5);
    coupler.translate(ox + 3.2, 1.3, 0);
    const trim = new THREE.BoxGeometry(5.35, 0.22, 3.56);
    trim.translate(ox, 1.92, 0);
    brassParts.push(coupler, trim);

    const deck = new THREE.BoxGeometry(5.2, 0.92, 3.4);
    deck.translate(ox, 1.4, 0);
    woodParts.push(deck);

    if (w === 0) {
      for (let s = -1; s <= 1; s += 2) {
        for (const sx of [-1.8, 0, 1.8]) {
          const stake = new THREE.CylinderGeometry(0.14, 0.14, 2.4, 6);
          stake.translate(ox + sx, 2.95, s * 1.48);
          brassParts.push(stake);
        }
      }
      const logOffsets = [
        [2.42, -0.78], [2.42, 0.0], [2.42, 0.78],
        [3.16, -0.4], [3.16, 0.4],
      ];
      for (let l = 0; l < logOffsets.length; l += 1) {
        const lg = new THREE.CylinderGeometry(0.42, 0.44, 4.75, 10);
        lg.rotateZ(Math.PI * 0.5);
        lg.translate(ox, logOffsets[l][0], logOffsets[l][1]);
        logParts.push(lg);
      }
    } else if (w === 1) {
      for (let s = -1; s <= 1; s += 2) {
        for (let sl = 0; sl < 3; sl += 1) {
          const slat = new THREE.BoxGeometry(5.0, 0.42, 0.22);
          slat.translate(ox, 2.25 + sl * 0.58, s * 1.56);
          woodParts.push(slat);
        }
        const postL = new THREE.BoxGeometry(0.28, 1.9, 0.28);
        postL.translate(ox - 2.42, 2.8, s * 1.55);
        const postR = new THREE.BoxGeometry(0.28, 1.9, 0.28);
        postR.translate(ox + 2.42, 2.8, s * 1.55);
        darkParts.push(postL, postR);
      }
      for (const ex of [-2.48, 2.48]) {
        const endWall = new THREE.BoxGeometry(0.24, 1.75, 3.2);
        endWall.translate(ox + ex, 2.72, 0);
        woodParts.push(endWall);
      }
      for (const bx of [-1.2, 1.2]) {
        const barrel = new THREE.CylinderGeometry(0.82, 0.78, 1.95, 12);
        barrel.translate(ox + bx, 2.82, 0);
        logParts.push(barrel);
        for (const hy of [2.32, 3.32]) {
          const hoop = new THREE.TorusGeometry(0.83, 0.06, 6, 14);
          hoop.rotateX(Math.PI * 0.5);
          hoop.translate(ox + bx, hy, 0);
          ironParts.push(hoop);
        }
      }
    } else {
      for (let s = -1; s <= 1; s += 2) {
        const rail = new THREE.BoxGeometry(5.1, 0.38, 0.24);
        rail.translate(ox, 2.15, s * 1.55);
        darkParts.push(rail);
      }
      const blkM = buildAbcBlock('M', 0xb82430, 1.85, ownedGeos, ownedMats, ownedTex);
      blkM.position.set(ox + 1.15, 1.88, 0);
      blkM.rotation.y = 0.14;
      const blkS = buildAbcBlock('S', 0x224c8a, 1.85, ownedGeos, ownedMats, ownedTex);
      blkS.position.set(ox - 1.15, 1.88, 0);
      blkS.rotation.y = -0.18;
      train.add(blkM, blkS);
    }

    for (let s = -1; s <= 1; s += 2) {
      for (const wx of [-1.5, 1.5]) {
        const wh = new THREE.CylinderGeometry(0.95, 0.95, 0.45, 14);
        wh.rotateX(Math.PI * 0.5);
        wh.translate(ox + wx, 0.95, s * 1.8);
        wheelParts.push(wh);
        const hub = new THREE.CylinderGeometry(0.36, 0.36, 0.52, 10);
        hub.rotateX(Math.PI * 0.5);
        hub.translate(ox + wx, 0.95, s * 1.82);
        brassParts.push(hub);
      }
    }
  }

  const brassGeo = mergeSimpleGeometries(brassParts);
  const darkGeo = mergeSimpleGeometries(darkParts);
  const wheelGeo = mergeSimpleGeometries(wheelParts);
  const woodGeo = mergeSimpleGeometries(woodParts);
  const logGeo = mergeSimpleGeometries(logParts);
  const ironGeo = mergeSimpleGeometries(ironParts);
  const lampGeo = new THREE.SphereGeometry(0.58, 12, 10);
  lampGeo.translate(4.3, 2.65, 0);
  const plaqueGeo = new THREE.PlaneGeometry(1.72, 0.78);
  plaqueGeo.translate(1.4, 2.65, 1.92);

  const boiler = new THREE.Mesh(boilerGeo, redMat);
  boiler.castShadow = true;
  const cab = new THREE.Mesh(cabGeo, blueMat);
  cab.castShadow = true;
  const woodMesh = new THREE.Mesh(woodGeo, woodMat);
  woodMesh.castShadow = true;
  const logMesh = new THREE.Mesh(logGeo, barkLogMat);
  logMesh.castShadow = true;
  train.add(
    boiler,
    cab,
    woodMesh,
    logMesh,
    new THREE.Mesh(ironGeo, ironMat),
    new THREE.Mesh(brassGeo, brassMat),
    new THREE.Mesh(darkGeo, darkWoodMat),
    new THREE.Mesh(wheelGeo, wheelMat),
    new THREE.Mesh(lampGeo, lampMat),
    new THREE.Mesh(plaqueGeo, plaqueMat)
  );

  if (HAS_DOM) {
    const lampHalo = createEmissiveHalo(0xffd166, 3.4, 0.52);
    lampHalo.position.set(4.6, 2.65, 0);
    train.add(lampHalo);
  }

  ownedGeos.push(boilerGeo, cabGeo, brassGeo, darkGeo, wheelGeo, woodGeo, logGeo, ironGeo, lampGeo, plaqueGeo);
  return train;
}

function buildArchitectDeskLamp(navyLampMat, brassMat, warmShadeMat, ownedGeos, ownedMats) {
  let shared = ownedGeos._sharedDeskLamp;
  if (!shared) {
    const base = new THREE.CylinderGeometry(14, 16, 4.0, 20);
    base.translate(0, 2.0, 0);
    const shade = new THREE.ConeGeometry(16.5, 20, 20, 1, true);
    shade.rotateZ(0.45);
    shade.translate(20, 68, 0);
    const navyGeo = mergeSimpleGeometries([base, shade]);

    const arm1 = new THREE.CylinderGeometry(1.5, 1.9, 52, 10);
    arm1.rotateZ(0.28);
    arm1.translate(-7, 26, 0);
    const joint = new THREE.SphereGeometry(3.0, 10, 8);
    joint.translate(-14, 50, 0);
    const arm2 = new THREE.CylinderGeometry(1.3, 1.5, 44, 10);
    arm2.rotateZ(-0.82);
    arm2.translate(2, 62, 0);
    const lampBrassGeo = mergeSimpleGeometries([arm1, joint, arm2]);

    const shadeInner = new THREE.ConeGeometry(15.6, 19.0, 18, 1, true);
    shadeInner.rotateZ(0.45);
    shadeInner.translate(20, 68, 0);
    const bulb = new THREE.SphereGeometry(4.6, 10, 8);
    bulb.translate(22, 62, 0);
    const glowGeo = mergeSimpleGeometries([shadeInner, bulb]);
    ownedGeos.push(navyGeo, lampBrassGeo, glowGeo);
    shared = { navyGeo, lampBrassGeo, glowGeo };
    ownedGeos._sharedDeskLamp = shared;
  }

  const lamp = new THREE.Group();
  lamp.add(
    new THREE.Mesh(shared.navyGeo, navyLampMat),
    new THREE.Mesh(shared.lampBrassGeo, brassMat),
    new THREE.Mesh(shared.glowGeo, warmShadeMat)
  );
  if (HAS_DOM) {
    const lampHalo = createEmissiveHalo(0xffcc66, 28, 0.48);
    lampHalo.position.set(24, 59, 0);
    lamp.add(lampHalo);
  }
  const lampBeam = createVolumetricBeam(0xffc966, 74, 24, 0.11);
  aimVolumetricBeam(lampBeam, 22, 62, 0, 52, 0, 0);
  lamp.add(lampBeam);
  return { lamp, lampBeam };
}

function buildBedroomRoomEnclosure(
  group,
  volumetricGroup,
  extraVolumetricBeams,
  spline,
  totalLength,
  halfWidth,
  wallpaperPbr,
  oakPbr,
  rand,
  ownedGeos,
  ownedMats,
  pbrBindings
) {
  const roomW = 680;
  const roomD = 540;
  const halfW = roomW * 0.5;
  const halfD = roomD * 0.5;
  const wallH = 192;
  const baseH = 16;

  const wallpaperMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: wallpaperPbr.map,
    normalMap: wallpaperPbr.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: wallpaperPbr.roughnessMap,
    roughness: 0.94,
  });
  pbrBindings.push({ mat: wallpaperMat, pbr: wallpaperPbr, pbrColor: 0xffffff, flatColor: 0x1c2248 });

  const ceilingMat = new THREE.MeshStandardMaterial({ color: 0x10132a, roughness: 0.94 });
  const baseboardMat = new THREE.MeshStandardMaterial({ color: 0x767472, roughness: 0.56 });
  const walnutMat = new THREE.MeshStandardMaterial({
    color: 0x623d22,
    map: oakPbr.map,
    normalMap: oakPbr.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: oakPbr.roughnessMap,
    roughness: 0.88,
  });
  pbrBindings.push({ mat: walnutMat, pbr: oakPbr, pbrColor: 0x623d22, flatColor: 0x4a2e1a });

  const brassMat = createPhysicalAutoMaterial({ kind: 'chrome', color: 0xecc45c, metalness: 0.92, roughness: 0.18 });
  const navyLampMat = createPhysicalAutoMaterial({ kind: 'clearcoat', color: 0x1c2748, roughness: 0.24, clearcoat: 0.85 });
  const warmShadeMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a0,
    emissive: 0xffb84d,
    emissiveIntensity: 1.85,
    roughness: 0.42,
    side: THREE.DoubleSide,
  });
  const moonlightPaneMat = new THREE.MeshBasicMaterial({ color: 0x7da4e6 });
  const blindMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b8, roughness: 0.62 });
  const duvetMat = new THREE.MeshStandardMaterial({ color: 0x22305c, roughness: 0.9 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xbcb6aa, roughness: 0.88 });
  ownedMats.push(
    wallpaperMat,
    ceilingMat,
    baseboardMat,
    walnutMat,
    brassMat,
    navyLampMat,
    warmShadeMat,
    moonlightPaneMat,
    blindMat,
    duvetMat,
    pillowMat
  );

  const ceilingGeo = new THREE.PlaneGeometry(roomW + 10, roomD + 10);
  ceilingGeo.rotateX(Math.PI * 0.5);
  ownedGeos.push(ceilingGeo);
  const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
  ceiling.position.y = wallH - 2;
  group.add(ceiling);

  const wallDefs = [
    { len: roomW, pos: [0, 0, -halfD], rotY: 0 },
    { len: roomW, pos: [0, 0, halfD], rotY: Math.PI },
    { len: roomD, pos: [-halfW, 0, 0], rotY: Math.PI * 0.5 },
    { len: roomD, pos: [halfW, 0, 0], rotY: -Math.PI * 0.5 },
  ];

  for (let i = 0; i < wallDefs.length; i += 1) {
    const wd = wallDefs[i];
    const wGeo = new THREE.PlaneGeometry(wd.len, wallH);
    const nx = Math.sin(wd.rotY);
    const nz = Math.cos(wd.rotY);

    const trimParts = [];
    const base = new THREE.BoxGeometry(wd.len, baseH, 3.6);
    base.translate(0, baseH * 0.5 - 0.34, 1.8);
    const lip = new THREE.BoxGeometry(wd.len, 2.6, 5.2);
    lip.translate(0, baseH - 0.8, 2.6);
    const crown = new THREE.BoxGeometry(wd.len, 6.0, 5.6);
    crown.translate(0, wallH - 5.2, 2.8);
    trimParts.push(base, lip, crown);
    const trimGeo = mergeSimpleGeometries(trimParts);
    ownedGeos.push(wGeo, trimGeo);

    const wall = new THREE.Mesh(wGeo, wallpaperMat);
    wall.position.set(wd.pos[0], wallH * 0.5 - 0.34, wd.pos[2]);
    wall.rotation.y = wd.rotY;
    wall.receiveShadow = true;

    const trim = new THREE.Mesh(trimGeo, baseboardMat);
    trim.position.set(wd.pos[0] + nx * 0.1, 0, wd.pos[2] + nz * 0.1);
    trim.rotation.y = wd.rotY;
    trim.receiveShadow = true;

    group.add(wall, trim);
  }

  const bookGeo = new THREE.BoxGeometry(1, 1, 1);
  const bookColors = [0x6e2428, 0x26395e, 0x244d3c, 0x8a5c24, 0x4b335c, 0x733240, 0x2b4b4c, 0x9c8b72];
  const bookMats = bookColors.map((hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.78 }));
  ownedGeos.push(bookGeo);
  ownedMats.push(...bookMats);

  const buildBookshelf = (bx, bz, rotY) => {
    const shelf = new THREE.Group();
    shelf.position.set(bx, -0.34, bz);
    shelf.rotation.y = rotY;
    const sw = 128;
    const sh = 126;
    const sd = 26;

    const frameParts = [];
    const back = new THREE.BoxGeometry(sw - 4, sh - 4, 2.5);
    back.translate(0, sh * 0.5, -sd * 0.5 + 1.5);
    const leftS = new THREE.BoxGeometry(5, sh, sd);
    leftS.translate(-sw * 0.5, sh * 0.5, 0);
    const rightS = new THREE.BoxGeometry(5, sh, sd);
    rightS.translate(sw * 0.5, sh * 0.5, 0);
    frameParts.push(back, leftS, rightS);
    const shelfYs = [6, 36, 66, 96, 124];
    for (let y = 0; y < shelfYs.length; y += 1) {
      const brd = new THREE.BoxGeometry(sw, 4.2, sd);
      brd.translate(0, shelfYs[y], 0);
      frameParts.push(brd);
    }
    const frameGeo = mergeSimpleGeometries(frameParts);
    ownedGeos.push(frameGeo);
    shelf.add(new THREE.Mesh(frameGeo, walnutMat));

    const perColor = bookColors.map(() => []);
    for (let row = 0; row < 4; row += 1) {
      let curX = -sw * 0.45;
      while (curX < sw * 0.43) {
        const bw = 4.2 + rand() * 3.8;
        const bh = 16.5 + rand() * 8.5;
        const bd = 15 + rand() * 5;
        const tilt = curX > sw * 0.34 ? -0.18 : (rand() - 0.5) * 0.06;
        const cIdx = Math.floor(rand() * bookColors.length);
        perColor[cIdx].push({
          x: curX + bw * 0.5,
          y: shelfYs[row] + 2.1 + bh * 0.5,
          z: (rand() - 0.5) * 2.5,
          sx: bw,
          sy: bh,
          sz: bd,
          rz: tilt,
        });
        curX += bw + 0.8;
      }
    }

    const dummy = new THREE.Object3D();
    for (let c = 0; c < bookColors.length; c += 1) {
      const list = perColor[c];
      if (!list.length) continue;
      const inst = new THREE.InstancedMesh(bookGeo, bookMats[c], list.length);
      for (let i = 0; i < list.length; i += 1) {
        const b = list[i];
        dummy.position.set(b.x, b.y, b.z);
        dummy.rotation.set(0, 0, b.rz);
        dummy.scale.set(b.sx, b.sy, b.sz);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      shelf.add(inst);
    }

    group.add(shelf);
  };

  buildBookshelf(-halfW + 18, -80, Math.PI * 0.5);
  buildBookshelf(-145, -halfD + 18, 0);
  buildBookshelf(halfW - 18, -145, -Math.PI * 0.5);

  const bed = new THREE.Group();
  bed.position.set(halfW - 36, -0.34, 48);
  bed.rotation.y = -Math.PI * 0.5;
  const woodParts = [];
  const hb = new THREE.BoxGeometry(195, 108, 12);
  hb.translate(0, 56, -24);
  const hbCap = new THREE.BoxGeometry(204, 8, 16);
  hbCap.translate(0, 112, -24);
  woodParts.push(hb, hbCap);
  for (let p = -1; p <= 1; p += 1) {
    const panel = new THREE.BoxGeometry(52, 58, 3);
    panel.translate(p * 60, 74, -17);
    woodParts.push(panel);
  }
  const brassBedParts = [];
  const pillowParts = [];
  for (let s = -1; s <= 1; s += 2) {
    const pst = new THREE.CylinderGeometry(5.8, 6.2, 122, 12);
    pst.translate(s * 97, 61, -24);
    woodParts.push(pst);
    const fin = new THREE.SphereGeometry(7.2, 12, 10);
    fin.translate(s * 97, 125, -24);
    brassBedParts.push(fin);
    const pil = new THREE.SphereGeometry(28, 14, 10);
    pil.scale(1.45, 0.55, 0.88);
    pil.translate(s * 44, 46, -8);
    pillowParts.push(pil);
  }
  const bedWoodGeo = mergeSimpleGeometries(woodParts);
  const bedBrassGeo = mergeSimpleGeometries(brassBedParts);
  const bedPillowGeo = mergeSimpleGeometries(pillowParts);
  const mattressGeo = new THREE.BoxGeometry(186, 36, 52);
  mattressGeo.translate(0, 22, 6);
  ownedGeos.push(bedWoodGeo, bedBrassGeo, bedPillowGeo, mattressGeo);
  bed.add(
    new THREE.Mesh(bedWoodGeo, walnutMat),
    new THREE.Mesh(bedBrassGeo, brassMat),
    new THREE.Mesh(bedPillowGeo, pillowMat),
    new THREE.Mesh(mattressGeo, duvetMat)
  );
  group.add(bed);

  const win = new THREE.Group();
  win.position.set(110, 92, -halfD + 2);
  const winW = 144;
  const winH = 92;
  const paneGeo = new THREE.PlaneGeometry(winW - 8, winH - 8);
  const frameParts = [];
  const fTop = new THREE.BoxGeometry(winW + 12, 6.5, 8);
  fTop.translate(0, winH * 0.5, 3);
  const fBot = new THREE.BoxGeometry(winW + 16, 6.5, 12);
  fBot.translate(0, -winH * 0.5, 4);
  const fL = new THREE.BoxGeometry(6.5, winH + 6, 8);
  fL.translate(-winW * 0.5, 0, 3);
  const fR = new THREE.BoxGeometry(6.5, winH + 6, 8);
  fR.translate(winW * 0.5, 0, 3);
  frameParts.push(fTop, fBot, fL, fR);
  const winFrameGeo = mergeSimpleGeometries(frameParts);
  const slatGeo = new THREE.BoxGeometry(winW - 10, 3.2, 0.9);
  ownedGeos.push(paneGeo, winFrameGeo, slatGeo);

  const moonPane = new THREE.Mesh(paneGeo, moonlightPaneMat);
  moonPane.position.z = 0.8;
  win.add(moonPane, new THREE.Mesh(winFrameGeo, baseboardMat));

  const slatCount = 14;
  const slatInst = new THREE.InstancedMesh(slatGeo, blindMat, slatCount);
  const slatDummy = new THREE.Object3D();
  for (let i = 0; i < slatCount; i += 1) {
    slatDummy.position.set(0, -winH * 0.42 + (i / (slatCount - 1)) * winH * 0.84, 4.2);
    slatDummy.rotation.set(0.46, 0, 0);
    slatDummy.scale.set(1, 1, 1);
    slatDummy.updateMatrix();
    slatInst.setMatrixAt(i, slatDummy.matrix);
  }
  slatInst.instanceMatrix.needsUpdate = true;
  win.add(slatInst);
  group.add(win);

  const moonBeam = createVolumetricBeam(0x94b8ff, 185, 42, 0.075);
  aimVolumetricBeam(moonBeam, 110, 96, -halfD + 14, 75, 4, -halfD + 190);
  volumetricGroup.add(moonBeam);

  const lampInfield = buildArchitectDeskLamp(navyLampMat, brassMat, warmShadeMat, ownedGeos, ownedMats);
  lampInfield.lamp.position.set(-54, -0.34, 18);
  lampInfield.lamp.rotation.y = 0.65;
  const deskLightA = new THREE.PointLight(0xffc570, 1.35, 165, 1.6);
  deskLightA.position.set(26, 56, 0);
  lampInfield.lamp.add(deskLightA);
  attachPropContactAo(lampInfield.lamp, 18, 18, 0.82, ownedGeos, ownedMats, 0.08);
  group.add(lampInfield.lamp);

  const lampSmp = spline.sampleAt(totalLength * 0.315, {});
  const lampTrack = buildArchitectDeskLamp(navyLampMat, brassMat, warmShadeMat, ownedGeos, ownedMats);
  lampTrack.lamp.scale.setScalar(0.68);
  lampTrack.lamp.position.set(
    lampSmp.x - lampSmp.rx * (halfWidth + 23),
    -0.34,
    lampSmp.z - lampSmp.rz * (halfWidth + 23)
  );
  lampTrack.lamp.lookAt(lampSmp.x, -0.34, lampSmp.z);
  lampTrack.lamp.rotateY(-Math.PI * 0.5);
  const deskLightB = new THREE.PointLight(0xffc570, 1.45, 140, 1.5);
  deskLightB.position.set(24, 54, 0);
  lampTrack.lamp.add(deskLightB);
  attachPropContactAo(lampTrack.lamp, 14, 14, 0.82, ownedGeos, ownedMats, 0.08);
  group.add(lampTrack.lamp);
  extraVolumetricBeams.push(lampInfield.lampBeam, lampTrack.lampBeam);

  const rugGeo = new THREE.PlaneGeometry(165, 112);
  rugGeo.rotateX(-Math.PI * 0.5);
  const rugMat = new THREE.MeshStandardMaterial({ color: 0x2d1f3c, roughness: 0.96 });
  const rugBorderGeo = new THREE.PlaneGeometry(152, 98);
  rugBorderGeo.rotateX(-Math.PI * 0.5);
  const rugBorderMat = new THREE.MeshStandardMaterial({ color: 0x6b2838, roughness: 0.94 });
  ownedGeos.push(rugGeo, rugBorderGeo);
  ownedMats.push(rugMat, rugBorderMat);
  const rug = new THREE.Mesh(rugGeo, rugMat);
  rug.position.set(16, -0.26, 8);
  rug.receiveShadow = true;
  const rugIn = new THREE.Mesh(rugBorderGeo, rugBorderMat);
  rugIn.position.set(16, -0.23, 8);
  rugIn.receiveShadow = true;
  group.add(rug, rugIn);
}

export function createHouseTrack(trackId = 'breakfast-bash', opts = {}) {
  const meta = getTrackMeta(trackId);
  const planarManager = opts.planarManager || null;
  const group = new THREE.Group();
  group.name = `house-track-${meta.id}`;

  const ownedGeos = [];
  const ownedMats = [];
  const ownedTex = [];
  const pbrSets = [];
  const pbrBindings = [];

  const points = buildClosedLoopPoints(meta.id);
  const halfWidth = 8.4;
  const spline = new SplineRoad({
    points,
    closed: true,
    width: halfWidth * 2,
    lutSamplesPerSeg: 28,
  });
  const totalLength = spline._totalLength;
  const pStart = spline.sampleAt(0, {});
  const pEnd = spline.sampleAt(totalLength, {});
  const closureErrorM = Number(
    Math.hypot(pEnd.x - pStart.x, pEnd.y - pStart.y, pEnd.z - pStart.z).toFixed(6)
  );
  const minDistToSpline = createSplineDistanceHelper(spline, 128);

  const noiseSeed =
    meta.id === 'breakfast-bash' ? 3601 : meta.id === 'petal-park' ? 3602 : 3603;
  const noise = new PerlinNoise2D(noiseSeed);
  const rand = mulberry32(noiseSeed + 99);

  let roadPbr = null;
  if (meta.id === 'breakfast-bash') {
    roadPbr = createButcherBlockRoadPBR(noiseSeed + 17);
  } else if (meta.id === 'petal-park') {
    roadPbr = createGardenBoardwalkPBR(noiseSeed + 17);
  } else {
    roadPbr = createGaussianSobelPBR({
      preset: 'wood-polished',
      size: 512,
      repeatX: 1,
      repeatY: 1,
      anisotropy: 8,
      smoothPasses: 2,
      normalStrength: 0.72,
      seed: noiseSeed + 17,
    });
  }
  pbrSets.push(roadPbr);

  const terraPbr = createFineTerracottaPBR(noiseSeed + 59);
  pbrSets.push(terraPbr);

  const roadUvScaleV = meta.id === 'petal-park' ? 6.5 : 14.0;
  const roadGeo = buildRoadRibbonGeometry(spline, halfWidth, 340, roadUvScaleV);
  const roadTint =
    meta.id === 'breakfast-bash' ? 0xeedcc8 : meta.id === 'petal-park' ? 0xe8dcc8 : 0x7c5a48;
  const roadMat = new THREE.MeshStandardMaterial({
    color: roadTint,
    map: roadPbr.map,
    normalMap: roadPbr.normalMap,
    normalScale: new THREE.Vector2(
      meta.id === 'midnight-express' ? 0.55 : meta.id === 'petal-park' ? 0.92 : 0.62,
      meta.id === 'midnight-express' ? 0.55 : meta.id === 'petal-park' ? 0.92 : 0.62
    ),
    roughnessMap: roadPbr.roughnessMap,
    roughness: meta.id === 'midnight-express' ? 0.96 : meta.id === 'breakfast-bash' ? 0.92 : 0.96,
    metalness: meta.id === 'midnight-express' ? 0.08 : 0.03,
  });
  pbrBindings.push({
    mat: roadMat,
    pbr: roadPbr,
    pbrColor: roadTint,
    flatColor: meta.id === 'breakfast-bash' ? 0xb8814d : meta.id === 'petal-park' ? 0x826040 : 0x45281a,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);
  ownedGeos.push(roadGeo);
  ownedMats.push(roadMat);

  let foliageFactory = null;
  let undergrowth = null;
  let splatTerrainMat = null;

  function sampleGardenGroundY(tx, tz) {
    const dist = minDistToSpline(tx, tz);
    const blend = clamp((dist - (halfWidth + 14)) / 36, 0, 1);
    const mound =
      blend * blend * (3 - 2 * blend) * (noise.fbm2D(tx * 0.014, tz * 0.014, 3, 2.0, 0.5) * 6.5 + 1.8);
    return -0.34 + Math.max(0, mound);
  }

  if (meta.id === 'petal-park') {
    const terrainGeo = new THREE.PlaneGeometry(760, 760, 72, 72);
    terrainGeo.rotateX(-Math.PI * 0.5);
    const tPos = terrainGeo.attributes.position;
    for (let i = 0; i < tPos.count; i += 1) {
      const tx = tPos.getX(i);
      const tz = tPos.getZ(i);
      tPos.setY(i, sampleGardenGroundY(tx, tz));
    }
    terrainGeo.computeVertexNormals();
    splatTerrainMat = createBiomeSplatTerrain('autumn-uk', {
      uvScale: 0.085,
      cliffUvScale: 0.075,
      normalStrength: 0.92,
      roughness: 0.94,
    });
    const floorMesh = new THREE.Mesh(terrainGeo, splatTerrainMat);
    splatTerrainMat.applyToMesh(floorMesh);
    group.add(floorMesh);
    ownedGeos.push(terrainGeo);
  } else {
    const floorPbr =
      meta.id === 'breakfast-bash'
        ? createCountertopStonePBR(noiseSeed + 83)
        : createDarkWalnutFloorPBR(noiseSeed + 83);
    pbrSets.push(floorPbr);
    const floorGeo = new THREE.PlaneGeometry(760, 760);
    floorGeo.rotateX(-Math.PI * 0.5);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorPbr.map,
      normalMap: floorPbr.normalMap,
      normalScale: new THREE.Vector2(0.58, 0.58),
      roughnessMap: floorPbr.roughnessMap,
      roughness: 1.0,
      metalness: meta.id === 'midnight-express' ? 0.05 : 0.02,
    });
    pbrBindings.push({
      mat: floorMat,
      pbr: floorPbr,
      pbrColor: 0xffffff,
      flatColor: meta.id === 'breakfast-bash' ? 0x9e8c76 : 0x261710,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -0.34;
    floorMesh.receiveShadow = true;
    group.add(floorMesh);
    ownedGeos.push(floorGeo);
    ownedMats.push(floorMat);
  }

  group.add(buildCurbInstancedMeshes(spline, halfWidth, totalLength, ownedGeos, ownedMats));
  group.add(buildBuntingFlags(spline, halfWidth, totalLength, ownedGeos, ownedMats));
  group.add(buildStartArch(spline, halfWidth, meta, ownedGeos, ownedMats, ownedTex));

  const pitS = totalLength * 0.52;
  const pitTunnel = buildPitCrewTunnel(spline, pitS, halfWidth, ownedGeos, ownedMats, ownedTex);
  group.add(pitTunnel.group);

  const speedStripMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: SPEED_STRIP_VERT,
    fragmentShader: SPEED_STRIP_FRAG,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  ownedMats.push(speedStripMat);
  const stripGeo = new THREE.PlaneGeometry(4.4, 11.5);
  stripGeo.rotateX(-Math.PI * 0.5);
  ownedGeos.push(stripGeo);

  const stripCount = meta.id === 'petal-park' ? 10 : 8;
  const speedStrips = [];
  for (let i = 0; i < stripCount; i += 1) {
    const s = ((i + 0.45) / stripCount) * totalLength;
    const lat = ((i % 3) - 1) * 3.1;
    const smp = spline.sampleAt(s, {});
    const wx = smp.x + smp.rx * lat;
    const wz = smp.z + smp.rz * lat;
    const mesh = new THREE.Mesh(stripGeo, speedStripMat);
    mesh.position.set(wx, smp.y + 0.06, wz);
    mesh.rotation.y = smp.yaw;
    mesh.renderOrder = 3;
    group.add(mesh);
    speedStrips.push({
      id: `strip-${i}`,
      s,
      lat,
      length: 11.5,
      width: 4.6,
      worldPos: new THREE.Vector3(wx, smp.y, wz),
    });
  }

  const rampFractions =
    meta.id === 'petal-park'
      ? [0.08, 0.17, 0.27, 0.36, 0.45, 0.59, 0.67, 0.76, 0.85, 0.93]
      : meta.id === 'midnight-express'
        ? [0.1, 0.22, 0.38, 0.48, 0.62, 0.74, 0.84, 0.93]
        : [0.1, 0.23, 0.39, 0.61, 0.73, 0.85, 0.93];
  const ramps = [];
  for (let i = 0; i < rampFractions.length; i += 1) {
    const s = rampFractions[i] * totalLength;
    const lat = i % 2 === 0 ? -2.2 : 2.2;
    const ramp = buildJumpRamp(
      spline,
      s,
      lat,
      5.8,
      11.5,
      meta.id === 'petal-park' ? 2.85 : 2.55,
      ownedGeos,
      ownedMats,
      ownedTex
    );
    ramp.id = `ramp-${i}`;
    group.add(ramp.group);
    ramps.push(ramp);
  }

  const stars = [];
  const starCount = 40;
  for (let i = 0; i < starCount; i += 1) {
    const s = ((i + 0.5) / starCount) * totalLength;
    let lat = Math.sin(i * 1.15) * 4.4;
    let heightBoost = 1.25;
    for (let r = 0; r < ramps.length; r += 1) {
      const ds = Math.abs(s - (ramps[r].s + 9.5));
      if (ds < 9.5) {
        lat = ramps[r].lat;
        heightBoost = 4.6;
        break;
      }
    }
    const smp = spline.sampleAt(s, {});
    const wx = smp.x + smp.rx * lat;
    const wz = smp.z + smp.rz * lat;
    const mesh = buildCollectibleStar(ownedGeos, ownedMats);
    mesh.position.set(wx, smp.y + heightBoost, wz);
    group.add(mesh);
    stars.push({
      id: `star-${i}`,
      s,
      lat,
      baseY: smp.y + heightBoost,
      worldPos: new THREE.Vector3(wx, smp.y + heightBoost, wz),
      collected: false,
      mesh,
    });
  }

  const puddles = [];
  const planarRefs = [];
  const puddleFracs =
    meta.id === 'midnight-express'
      ? [0.04, 0.16, 0.32, 0.55, 0.72, 0.88]
      : [0.05, 0.2, 0.44, 0.68, 0.86];
  for (let i = 0; i < puddleFracs.length; i += 1) {
    const s = puddleFracs[i] * totalLength;
    const smp = spline.sampleAt(s, {});
    if (smp.y > 1.2) continue;
    const lat = (i % 2 === 0 ? 1 : -1) * (meta.id === 'midnight-express' ? 0 : 2.1);
    const wx = smp.x + smp.rx * lat;
    const wz = smp.z + smp.rz * lat;
    const w = meta.id === 'midnight-express' ? 14.5 : 8.5;
    const l = meta.id === 'midnight-express' ? 24.0 : 12.5;
    puddles.push({ s, lat, radiusX: w * 0.5, radiusZ: l * 0.5 });

    if (planarManager) {
      const ref = planarManager.addReflector({
        id: `${meta.id}-planar-${i}`,
        width: w,
        height: l,
        position: [wx, smp.y + 0.048, wz],
        rotation: smp.yaw,
        planeY: smp.y + 0.048,
        color: meta.id === 'breakfast-bash' ? 0xbfdcf0 : meta.id === 'petal-park' ? 0x4c92ad : 0x160f14,
        tintOpacity: meta.id === 'midnight-express' ? 0.34 : 0.32,
        opacity: meta.id === 'midnight-express' ? 0.72 : 0.82,
        puddleShape: meta.id !== 'midnight-express',
        distortion: meta.id === 'midnight-express' ? 0.002 : 0.0065,
        skyHorizon: meta.skyHorizon,
        skyZenith: meta.skyZenith,
        trackS: s,
        forwardRange: 145,
        backRange: 45,
        scene: group,
      });
      planarRefs.push(ref);
    }
  }

  const volumetricGroup = new THREE.Group();
  volumetricGroup.name = 'track-volumetric-shafts';
  group.add(volumetricGroup);
  const extraVolumetricBeams = [];

  const animatedFlowers = [];
  const hazards = [];
  const kittenControllers = [];
  const trainControllers = [];
  const flourZones = [];
  const petalZones = [];

  if (meta.id === 'breakfast-bash') {
    const oakPbr = createOakCabinetPBR(noiseSeed + 101);
    const subwayPbr = createSubwayTilePBR(noiseSeed + 107, 16, 4);
    const pancakePbr = createPancakeBatterPBR(noiseSeed + 113);
    const berryPbr = createStrawberrySkinPBR(noiseSeed + 127);
    const tabbyPbr = createTabbyFurPBR(noiseSeed + 137);
    const soilPbr = createPottingSoilPBR(noiseSeed + 149);
    const calyxTex = createCalyxLeafTexture();
    const cremaTex = createEspressoCremaTexture();
    const eyeIrisTex = createCatEyeIrisTexture();
    pbrSets.push(oakPbr, subwayPbr, pancakePbr, berryPbr, tabbyPbr, soilPbr);
    ownedTex.push(calyxTex, cremaTex, eyeIrisTex);

    buildKitchenRoomEnclosure(group, volumetricGroup, oakPbr, subwayPbr, ownedGeos, ownedMats, ownedTex, pbrBindings);

    const herbParts = [];
    for (let b = 0; b < 6; b += 1) {
      const a = (b / 6) * TAU;
      const lf = new THREE.PlaneGeometry(3.2, 4.4);
      lf.translate(0, 2.2, 0);
      const q = new THREE.Quaternion()
        .setFromAxisAngle(new THREE.Vector3(0, 1, 0), a)
        .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.45));
      lf.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * 1.8, 10.6, Math.sin(a) * 1.8), q, new THREE.Vector3(1, 1, 1)));
      herbParts.push(lf);
    }
    const herbGeo = mergeSimpleGeometries(herbParts);
    const herbMat = new THREE.MeshStandardMaterial({
      map: calyxTex,
      alphaTest: 0.44,
      side: THREE.DoubleSide,
      roughness: 0.72,
    });
    ownedGeos.push(herbGeo);
    ownedMats.push(herbMat);

    const boundMats = new Set();
    const bindOnce = (mat, pbr, pbrColor, flatColor) => {
      if (boundMats.has(mat)) return;
      boundMats.add(mat);
      pbrBindings.push({ mat, pbr, pbrColor, flatColor });
    };

    const propCount = 30;
    for (let i = 0; i < propCount; i += 1) {
      const s = (i / propCount) * totalLength;
      if (Math.abs(s - totalLength * 0.3) < 34 || Math.abs(s - totalLength * 0.76) < 34) continue;
      const smp = spline.sampleAt(s, {});
      const side = i % 2 === 0 ? 1 : -1;
      const lat = side * (halfWidth + 14 + (i % 3) * 6);
      const wx = smp.x + smp.rx * lat;
      const wz = smp.z + smp.rz * lat;
      let prop = null;
      let aoRx = 6.5;
      let aoRz = 6.5;
      if (i % 6 === 0) {
        const pk = buildGiantPancakeStack(pancakePbr, ownedGeos, ownedMats);
        bindOnce(pk.cakeTopMat, pancakePbr, 0xffffff, 0xd98a3c);
        prop = pk.group;
        aoRx = 9.8;
        aoRz = 9.8;
      } else if (i % 6 === 1) {
        const sb = buildGiantStrawberry(berryPbr, calyxTex, ownedGeos, ownedMats);
        bindOnce(sb.berryMat, berryPbr, 0xffffff, 0xd81f42);
        sb.group.scale.setScalar(1.25);
        sb.group.rotation.y = smp.yaw + (side > 0 ? 0.65 : 2.45);
        prop = sb.group;
        aoRx = 6.2;
        aoRz = 4.2;
      } else if (i % 6 === 2) {
        prop = buildCoffeeMug(i % 2 === 0 ? 0x26548a : 0xa82854, cremaTex, ownedGeos, ownedMats);
        aoRx = 6.2;
        aoRz = 6.2;
      } else if (i % 6 === 3) {
        prop = buildGiantCerealBox(ownedGeos, ownedMats, ownedTex);
        prop.rotation.y = smp.yaw + side * 0.45;
        aoRx = 9.2;
        aoRz = 4.5;
      } else if (i % 6 === 4) {
        prop = buildGiantHoneyJar(ownedGeos, ownedMats, ownedTex);
        prop.rotation.y = smp.yaw - side * 0.5;
        aoRx = 6.0;
        aoRz = 6.0;
      } else {
        const pot = buildTerracottaPot(terraPbr, soilPbr, ownedGeos, ownedMats);
        pot.group.add(new THREE.Mesh(herbGeo, herbMat));
        pot.group.scale.setScalar(0.85);
        bindOnce(pot.potMat, terraPbr, 0xffffff, 0xb85c38);
        prop = pot.group;
        aoRx = 7.4;
        aoRz = 7.4;
      }
      prop.position.set(wx, -0.34, wz);
      attachPropContactAo(prop, aoRx, aoRz, 0.72, ownedGeos, ownedMats, 0.08);
      group.add(prop);
    }

    const heroPancakeSmp = spline.sampleAt(totalLength * 0.245, {});
    const heroPancake = buildGiantPancakeStack(pancakePbr, ownedGeos, ownedMats);
    bindOnce(heroPancake.cakeTopMat, pancakePbr, 0xffffff, 0xd98a3c);
    heroPancake.group.scale.setScalar(1.25);
    heroPancake.group.position.set(
      heroPancakeSmp.x - heroPancakeSmp.rx * (halfWidth + 14.5),
      -0.34,
      heroPancakeSmp.z - heroPancakeSmp.rz * (halfWidth + 14.5)
    );
    attachPropContactAo(heroPancake.group, 11.2, 11.2, 0.76, ownedGeos, ownedMats, 0.08);
    group.add(heroPancake.group);

    const heroToasterSmp = spline.sampleAt(totalLength * 0.215, {});
    const heroToaster = buildStainlessToaster(ownedGeos, ownedMats);
    heroToaster.scale.setScalar(0.74);
    heroToaster.position.set(
      heroToasterSmp.x - heroToasterSmp.rx * (halfWidth + 24),
      -0.34,
      heroToasterSmp.z - heroToasterSmp.rz * (halfWidth + 24)
    );
    heroToaster.rotation.y = heroToasterSmp.yaw + 0.55;
    attachPropContactAo(heroToaster, 20, 16, 0.74, ownedGeos, ownedMats, 0.08);
    group.add(heroToaster);

    const heroKettleSmp = spline.sampleAt(totalLength * 0.268, {});
    const heroKettle = buildElectricKettle(ownedGeos, ownedMats);
    heroKettle.scale.setScalar(0.76);
    heroKettle.position.set(
      heroKettleSmp.x - heroKettleSmp.rx * (halfWidth + 24),
      -0.34,
      heroKettleSmp.z - heroKettleSmp.rz * (halfWidth + 24)
    );
    heroKettle.rotation.y = heroKettleSmp.yaw - 0.85;
    attachPropContactAo(heroKettle, 14, 14, 0.74, ownedGeos, ownedMats, 0.08);
    group.add(heroKettle);

    const dustGeo = new THREE.CircleGeometry(7.2, 16);
    dustGeo.rotateX(-Math.PI * 0.5);
    const dustMat = new THREE.MeshStandardMaterial({
      color: 0xf4ead8,
      transparent: true,
      opacity: 0.44,
      roughness: 0.96,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    ownedGeos.push(dustGeo);
    ownedMats.push(dustMat);
    for (let f = 0; f < 4; f += 1) {
      const fs = (0.14 + f * 0.24) * totalLength;
      flourZones.push({ s: fs, halfLen: 26 });
      const smp = spline.sampleAt(fs, {});
      const patch = new THREE.Mesh(dustGeo, dustMat);
      patch.position.set(smp.x, smp.y + 0.045, smp.z);
      group.add(patch);
    }

    const kittenZones = [
      { s: totalLength * 0.29, side: 1, mode: 'left' },
      { s: totalLength * 0.78, side: -1, mode: 'right' },
    ];
    for (let k = 0; k < kittenZones.length; k += 1) {
      const kz = kittenZones[k];
      const smp = spline.sampleAt(kz.s, {});
      const kitten = buildGiantTabbyKitten(tabbyPbr, eyeIrisTex, ownedGeos, ownedMats);
      pbrBindings.push({ mat: kitten.furMat, pbr: tabbyPbr, pbrColor: 0xffffff, flatColor: 0xc98a50 });
      const kx = smp.x + smp.rx * kz.side * (halfWidth + 12.2);
      const kzPos = smp.z + smp.rz * kz.side * (halfWidth + 12.2);
      kitten.root.scale.setScalar(0.84);
      kitten.root.position.set(kx, smp.y - 0.34, kzPos);
      kitten.root.lookAt(smp.x, smp.y - 0.34, smp.z);
      kitten.root.rotateY(Math.PI);
      attachPropContactAo(kitten.root, 12.5, 13.5, 0.78, ownedGeos, ownedMats, 0.08);
      group.add(kitten.root);

      const hz = {
        id: `kitten-${k}`,
        type: 'cat',
        mode: kz.mode,
        label: kz.mode === 'left' ? 'PAW SWIPE << LEFT' : 'PAW SWIPE >> RIGHT',
        s: kz.s,
        latMin: kz.mode === 'left' ? -halfWidth : -0.5,
        latMax: kz.mode === 'left' ? 0.5 : halfWidth,
        active: false,
        warning: false,
        danger: false,
        phase: k * 2.2,
        worldPos: new THREE.Vector3(smp.x, smp.y + 1.2, smp.z),
        radius: 5.5,
      };
      hazards.push(hz);
      kittenControllers.push({ kitten, hazard: hz, side: kz.side, sample: smp });
    }
  } else if (meta.id === 'petal-park') {
    const cedarPbr = createCedarFencePBR(noiseSeed + 101);
    const soilPbr = createPottingSoilPBR(noiseSeed + 113);
    const centerPbr = createFlowerCenterPBR(noiseSeed + 127);
    const berryPbr = createStrawberrySkinPBR(noiseSeed + 137);
    const mushCapPbr = createWoodlandMushroomCapPBR(noiseSeed + 151);
    const mushGillTex = createMushroomGillTexture();
    const calyxTex = createCalyxLeafTexture();
    pbrSets.push(cedarPbr, soilPbr, centerPbr, berryPbr, mushCapPbr);
    ownedTex.push(calyxTex, mushGillTex);

    foliageFactory = createBotanicalFoliageFactory({ windStrength: 0.22 });
    undergrowth = createRoadsideUndergrowthAssets('alpine', {
      sharedWindUniforms: foliageFactory.windUniforms,
      windStrength: 0.24,
    });

    buildGardenRoomEnclosure(
      group,
      volumetricGroup,
      foliageFactory,
      undergrowth,
      cedarPbr,
      minDistToSpline,
      sampleGardenGroundY,
      halfWidth,
      rand,
      ownedGeos,
      ownedMats,
      pbrBindings
    );

    const boundMats = new Set();
    const bindOnce = (mat, pbr, pbrColor, flatColor) => {
      if (boundMats.has(mat)) return;
      boundMats.add(mat);
      pbrBindings.push({ mat, pbr, pbrColor, flatColor });
    };

    const propCount = 32;
    const petalPalette = [0xf2ede0, 0xdca428, 0xd47896, 0xa27cc0];
    for (let i = 0; i < propCount; i += 1) {
      const s = (i / propCount) * totalLength;
      const smp = spline.sampleAt(s, {});
      const side = i % 2 === 0 ? 1 : -1;
      const lat = side * (halfWidth + 12 + (i % 3) * 7);
      const wx = smp.x + smp.rx * lat;
      const wz = smp.z + smp.rz * lat;
      const gy = sampleGardenGroundY(wx, wz);
      if (i % 4 === 0) {
        const pot = buildTerracottaPot(terraPbr, soilPbr, ownedGeos, ownedMats);
        pot.group.scale.setScalar(1.32);
        pot.group.position.set(wx, gy, wz);
        attachPropContactAo(pot.group, 7.6, 7.6, 0.72, ownedGeos, ownedMats, 0.08);
        bindOnce(pot.potMat, terraPbr, 0xffffff, 0xb85c38);
        group.add(pot.group);
      } else if (i % 4 === 1) {
        const fl = buildGardenFlower(petalPalette[i % petalPalette.length], 0.96 + rand() * 0.32, centerPbr, calyxTex, ownedGeos, ownedMats);
        fl.group.position.set(wx, gy, wz);
        attachPropContactAo(fl.group, 3.6, 3.6, 0.62, ownedGeos, ownedMats, 0.08);
        group.add(fl.group);
        animatedFlowers.push({ bloom: fl.bloom, phase: rand() * TAU });
      } else if (i % 4 === 2) {
        const mush = buildGiantMushroom(mushCapPbr, mushGillTex, ownedGeos, ownedMats);
        bindOnce(mush.capMat, mushCapPbr, 0xffffff, 0x8f5b38);
        mush.group.scale.setScalar(1.15 + rand() * 0.35);
        mush.group.position.set(wx, gy, wz);
        mush.group.rotation.y = rand() * TAU;
        attachPropContactAo(mush.group, 5.4, 5.4, 0.68, ownedGeos, ownedMats, 0.08);
        group.add(mush.group);
      } else {
        const sb = buildGiantStrawberry(berryPbr, calyxTex, ownedGeos, ownedMats);
        bindOnce(sb.berryMat, berryPbr, 0xffffff, 0xd81f42);
        sb.group.scale.setScalar(1.28);
        sb.group.position.set(wx, gy, wz);
        sb.group.rotation.y = smp.yaw + (side > 0 ? 0.65 : 2.45);
        attachPropContactAo(sb.group, 6.2, 4.2, 0.72, ownedGeos, ownedMats, 0.08);
        group.add(sb.group);
      }
    }

    for (let p = 0; p < 5; p += 1) {
      petalZones.push({ s: (0.12 + p * 0.2) * totalLength, halfLen: 34 });
    }

    const signTex = createTextTexture(
      [
        { text: 'MHS GARDEN SEEDS', color: '#f2e4c4', font: '900 44px Impact, sans-serif' },
        { text: 'SHIHAB PETAL PARK', color: '#d8ceb2', font: '900 30px "Trebuchet MS", sans-serif' },
      ],
      { bg: '#384c36', border: '#8c724c', woodGrain: true, width: 512, height: 256 }
    );
    ownedTex.push(signTex);
    const signGroup = new THREE.Group();
    const signBoardGeo = new THREE.BoxGeometry(14, 7.6, 1.1);
    const signPostGeo = new THREE.CylinderGeometry(0.42, 0.5, 11.5, 8);
    const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.84 });
    const signWoodMat = new THREE.MeshStandardMaterial({ color: 0x6e4e32, roughness: 0.9 });
    const signBoard = new THREE.Mesh(signBoardGeo, [signWoodMat, signWoodMat, signWoodMat, signWoodMat, signMat, signMat]);
    signBoard.position.y = 7.4;
    signBoard.castShadow = true;
    const postL = new THREE.Mesh(signPostGeo, signWoodMat);
    postL.position.set(-5.2, 5.4, 0);
    const postR = new THREE.Mesh(signPostGeo, signWoodMat);
    postR.position.set(5.2, 5.4, 0);
    signGroup.add(signBoard, postL, postR);

    const signS = Math.floor((totalLength * 0.34) / 28) * 28 + 24;
    const signSmp = spline.sampleAt(signS, {});
    const signX = signSmp.x + signSmp.rx * 16.5;
    const signZ = signSmp.z + signSmp.rz * 16.5;
    signGroup.position.set(signX, sampleGardenGroundY(signX, signZ), signZ);
    signGroup.rotation.y = signSmp.yaw - 0.38;
    attachPropContactAo(signGroup, 7.5, 2.8, 0.68, ownedGeos, ownedMats, 0.08);
    group.add(signGroup);
    ownedGeos.push(signBoardGeo, signPostGeo);
    ownedMats.push(signMat, signWoodMat);

    const hzS = totalLength * 0.64;
    const hzSmp = spline.sampleAt(hzS, {});
    const acornGeo = new THREE.SphereGeometry(2.6, 16, 12);
    const acornMat = createPhysicalAutoMaterial({ kind: 'clearcoat', color: 0xb81c24, roughness: 0.16, clearcoat: 1.0 });
    const darkParts = [];
    const bugHead = new THREE.SphereGeometry(1.35, 12, 10);
    bugHead.translate(0, 1.35, -3.2);
    darkParts.push(bugHead);
    for (let d = 0; d < 4; d += 1) {
      const dot = new THREE.SphereGeometry(0.65, 8, 6);
      dot.translate((d % 2 === 0 ? -1 : 1) * 1.1, 2.55, d < 2 ? -0.8 : 0.9);
      darkParts.push(dot);
    }
    const bugDarkGeo = mergeSimpleGeometries(darkParts);
    const bugDarkMat = createPhysicalAutoMaterial({ kind: 'clearcoat', color: 0x0d121c, roughness: 0.2, clearcoat: 0.9 });
    const ladybug = new THREE.Group();
    const shellMesh = new THREE.Mesh(acornGeo, acornMat);
    shellMesh.scale.set(1.1, 0.72, 1.3);
    shellMesh.position.y = 1.6;
    shellMesh.castShadow = true;
    ladybug.add(shellMesh, new THREE.Mesh(bugDarkGeo, bugDarkMat));
    ladybug.position.set(hzSmp.x, hzSmp.y, hzSmp.z);
    ladybug.rotation.y = hzSmp.yaw;
    group.add(ladybug);
    ownedGeos.push(acornGeo, bugDarkGeo);
    ownedMats.push(acornMat, bugDarkMat);

    const gardenHz = {
      id: 'garden-beetle-0',
      type: 'wagon',
      mode: 'sweep',
      label: 'GIANT LADYBUG >> CROSSING',
      s: hzS,
      latMin: -3.2,
      latMax: 3.2,
      active: true,
      warning: false,
      danger: false,
      phase: 0,
      worldPos: new THREE.Vector3(hzSmp.x, hzSmp.y + 1.5, hzSmp.z),
      radius: 3.4,
    };
    hazards.push(gardenHz);
    trainControllers.push({
      mesh: ladybug,
      hazard: gardenHz,
      sample: hzSmp,
      span: halfWidth + 6,
      speed: 0.95,
      isWagon: true,
    });
  } else {
    const wallpaperPbr = createBedroomWallpaperPBR(noiseSeed + 101);
    const oakPbr = createOakCabinetPBR(noiseSeed + 113);
    const corduroyPbr = createCorduroyPlushPBR(noiseSeed + 127);
    pbrSets.push(wallpaperPbr, oakPbr, corduroyPbr);

    buildBedroomRoomEnclosure(
      group,
      volumetricGroup,
      extraVolumetricBeams,
      spline,
      totalLength,
      halfWidth,
      wallpaperPbr,
      oakPbr,
      rand,
      ownedGeos,
      ownedMats,
      pbrBindings
    );

    const boundMats = new Set();
    const bindOnce = (mat, pbr, pbrColor, flatColor) => {
      if (boundMats.has(mat)) return;
      boundMats.add(mat);
      pbrBindings.push({ mat, pbr, pbrColor, flatColor });
    };

    const letters = ['M', 'H', 'S', 'S', 'H', 'I', 'H', 'A', 'B'];
    const blockColors = [0xb82430, 0x224c8a, 0xc98618, 0x6f3894, 0x1b7a54, 0xc4581a];
    const ballGeo = new THREE.SphereGeometry(5.6, 18, 14);
    ballGeo.translate(0, 5.6, 0);
    ownedGeos.push(ballGeo);
    const ballMats = new Map();

    const propCount = 30;
    for (let i = 0; i < propCount; i += 1) {
      const s = (i / propCount) * totalLength;
      if (Math.abs(s - totalLength * 0.3) < 34 || Math.abs(s - totalLength * 0.76) < 34) continue;
      const smp = spline.sampleAt(s, {});
      const side = i % 2 === 0 ? 1 : -1;
      const lat = side * (halfWidth + 14 + (i % 3) * 6);
      const wx = smp.x + smp.rx * lat;
      const wz = smp.z + smp.rz * lat;
      if (i % 5 === 0) {
        const bearColor = i % 10 === 0 ? 0xa26234 : 0x844b24;
        const bear = buildGiantTeddyBear(corduroyPbr, bearColor, ownedGeos, ownedMats);
        bear.group.position.set(wx, -0.34, wz);
        bear.group.lookAt(smp.x, -0.34, smp.z);
        attachPropContactAo(bear.group, 10.6, 11.2, 0.84, ownedGeos, ownedMats, 0.08);
        bindOnce(bear.furMat, corduroyPbr, bearColor, bearColor);
        group.add(bear.group);
      } else if (i % 5 === 1) {
        const blkWrap = new THREE.Group();
        const blk = buildAbcBlock(
          letters[i % letters.length],
          blockColors[i % blockColors.length],
          8.5,
          ownedGeos,
          ownedMats,
          ownedTex
        );
        blkWrap.add(blk);
        blkWrap.position.set(wx, -0.34, wz);
        blkWrap.rotation.y = smp.yaw + side * 0.35;
        attachPropContactAo(blkWrap, 6.2, 6.2, 0.78, ownedGeos, ownedMats, 0.08);
        group.add(blkWrap);
      } else if (i % 5 === 2) {
        const pencil = buildRainbowPencil(blockColors[i % blockColors.length], ownedGeos, ownedMats);
        pencil.position.set(wx, -0.34, wz);
        pencil.rotation.z = side * -0.14;
        attachPropContactAo(pencil, 3.2, 3.2, 0.7, ownedGeos, ownedMats, 0.08);
        group.add(pencil);
      } else if (i % 5 === 3) {
        const rocket = buildToySpaceRocket(ownedGeos, ownedMats);
        rocket.position.set(wx, -0.34, wz);
        rocket.rotation.y = smp.yaw;
        attachPropContactAo(rocket, 5.4, 5.4, 0.76, ownedGeos, ownedMats, 0.08);
        group.add(rocket);
      } else {
        const bHex = blockColors[(i + 2) % blockColors.length];
        let bMat = ballMats.get(bHex);
        if (!bMat) {
          bMat = createPhysicalAutoMaterial({ kind: 'clearcoat', color: bHex, roughness: 0.14, clearcoat: 1.0 });
          ballMats.set(bHex, bMat);
          ownedMats.push(bMat);
        }
        const ballWrap = new THREE.Group();
        const ball = new THREE.Mesh(ballGeo, bMat);
        ball.castShadow = true;
        ballWrap.add(ball);
        ballWrap.position.set(wx, -0.34, wz);
        attachPropContactAo(ballWrap, 6.2, 6.2, 0.76, ownedGeos, ownedMats, 0.08);
        group.add(ballWrap);
      }
    }

    const infieldBlockStack = [
      { l: 'M', c: 0xb82430, x: 26, y: -0.34, z: -12, r: 0.18 },
      { l: 'H', c: 0x224c8a, x: 42, y: -0.34, z: -10, r: -0.12 },
      { l: 'S', c: 0xc98618, x: 34, y: 12.66, z: -11, r: 0.06 },
    ];
    for (let i = 0; i < infieldBlockStack.length; i += 1) {
      const ib = infieldBlockStack[i];
      const blk = buildAbcBlock(ib.l, ib.c, 13, ownedGeos, ownedMats, ownedTex);
      blk.position.set(ib.x, ib.y, ib.z);
      blk.rotation.y = ib.r;
      if (ib.y < 1) attachPropContactAo(blk, 9.2, 9.2, 0.8, ownedGeos, ownedMats, 0.08);
      group.add(blk);
    }

    const bulbGeo = new THREE.SphereGeometry(0.25, 8, 8);
    const wireMat = new THREE.LineBasicMaterial({ color: 0x1a1e2e });
    const fairyColors = [0xffe9b5, 0xffd48a, 0xfff3d4, 0xffc46b];
    const fairyMats = fairyColors.map((hex) => new THREE.MeshBasicMaterial({ color: hex }));
    ownedGeos.push(bulbGeo);
    ownedMats.push(wireMat, ...fairyMats);
    const bulbBuckets = fairyColors.map(() => []);
    const allWireSegments = [];

    for (let f = 0; f < 14; f += 1) {
      const fs = (f / 14) * totalLength;
      const smp = spline.sampleAt(fs, {});
      let prev = null;
      for (let b = -3; b <= 3; b += 1) {
        const lat = (b / 3) * (halfWidth + 2);
        const sag = (1 - (b * b) / 9) * 2.4;
        const pos = new THREE.Vector3(smp.x + smp.rx * lat, smp.y + 11.5 - sag, smp.z + smp.rz * lat);
        if (prev) allWireSegments.push(prev, pos);
        prev = pos;
        const cIdx = (f + b + 6) % fairyColors.length;
        bulbBuckets[cIdx].push(pos);
        if (HAS_DOM && b % 2 === 0) {
          const halo = createEmissiveHalo(fairyColors[cIdx], 1.8, 0.36);
          halo.position.copy(pos);
          group.add(halo);
        }
      }
    }

    const wireGeo = new THREE.BufferGeometry().setFromPoints(allWireSegments);
    ownedGeos.push(wireGeo);
    group.add(new THREE.LineSegments(wireGeo, wireMat));

    const bDummy = new THREE.Object3D();
    for (let c = 0; c < fairyColors.length; c += 1) {
      const list = bulbBuckets[c];
      if (!list.length) continue;
      const inst = new THREE.InstancedMesh(bulbGeo, fairyMats[c], list.length);
      for (let k = 0; k < list.length; k += 1) {
        bDummy.position.copy(list[k]);
        bDummy.rotation.set(0, 0, 0);
        bDummy.scale.set(1, 1, 1);
        bDummy.updateMatrix();
        inst.setMatrixAt(k, bDummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      group.add(inst);
    }

    const crossings = [
      { s: totalLength * 0.3, isWagon: false, label: 'TOY TRAIN >> RIGHT', phase: -0.22 },
      { s: totalLength * 0.76, isWagon: true, label: 'LOOSE WAGON', phase: 2.4 },
    ];
    for (let c = 0; c < crossings.length; c += 1) {
      const cr = crossings[c];
      const smp = spline.sampleAt(cr.s, {});
      const trainMesh = buildToyTrainBoss(oakPbr, ownedGeos, ownedMats, ownedTex);
      if (cr.isWagon) trainMesh.scale.setScalar(0.84);
      trainMesh.position.set(smp.x, smp.y, smp.z);
      trainMesh.rotation.y = smp.yaw;
      group.add(trainMesh);

      const hz = {
        id: `train-${c}`,
        type: cr.isWagon ? 'wagon' : 'train',
        mode: cr.isWagon ? 'wagon' : 'right',
        label: cr.label,
        s: cr.s,
        latMin: -4.5,
        latMax: 4.5,
        active: true,
        warning: false,
        danger: false,
        phase: cr.phase,
        worldPos: new THREE.Vector3(smp.x, smp.y + 1.8, smp.z),
        radius: 5.2,
      };
      hazards.push(hz);
      trainControllers.push({
        mesh: trainMesh,
        hazard: hz,
        sample: smp,
        span: cr.isWagon ? halfWidth + 20 : halfWidth + 10,
        speed: cr.isWagon ? 1.15 : 0.68,
        isWagon: cr.isWagon,
      });
    }
  }

  const volumetricShaftCount = volumetricGroup.children.length + extraVolumetricBeams.length;

  function wrapS(s) {
    if (!Number.isFinite(s) || totalLength <= 0) return 0;
    return ((s % totalLength) + totalLength) % totalLength;
  }

  function signedDeltaS(targetS, refS) {
    let d = wrapS(targetS) - wrapS(refS);
    if (d > totalLength * 0.5) d -= totalLength;
    if (d < -totalLength * 0.5) d += totalLength;
    return d;
  }

  function sampleAt(s, out = null) {
    return spline.sampleAt(wrapS(s), out);
  }

  const _wpSample = {};
  function getWorldPoint(s, lat = 0, out = null) {
    spline.sampleAt(wrapS(s), _wpSample);
    const v = out || new THREE.Vector3();
    v.set(_wpSample.x + _wpSample.rx * lat, _wpSample.y, _wpSample.z + _wpSample.rz * lat);
    return v;
  }

  function getSurfaceBump(s, lat = 0) {
    const ws = wrapS(s);
    const macro = noise.fbm2D(ws * 0.085, lat * 0.22, 3, 2.0, 0.5);
    const micro = noise.noise2D(ws * 0.42, lat * 0.65);
    const offTrack = Math.abs(lat) > halfWidth * 0.92 ? 0.16 : 0;
    const scale = meta.id === 'petal-park' ? 0.14 : meta.id === 'breakfast-bash' ? 0.075 : 0.048;
    return (macro * 0.7 + micro * 0.3) * scale + offTrack * Math.abs(micro);
  }

  function getSurfaceHeight(s, lat = 0) {
    const ws = wrapS(s);
    spline.sampleAt(ws, _wpSample);
    let y = _wpSample.y;

    for (let i = 0; i < ramps.length; i += 1) {
      const r = ramps[i];
      const ds = signedDeltaS(ws, r.s);
      if (Math.abs(ds) <= r.length * 0.5 && Math.abs(lat - r.lat) <= r.width * 0.56) {
        const t = clamp((ds + r.length * 0.5) / r.length, 0, 1);
        y += t * t * r.height;
        break;
      }
    }
    return y;
  }

  function getSurfaceType(s, lat = 0) {
    const ws = wrapS(s);
    for (let i = 0; i < puddles.length; i += 1) {
      const p = puddles[i];
      if (Math.abs(signedDeltaS(ws, p.s)) < p.radiusZ && Math.abs(lat - p.lat) < p.radiusX) {
        return 'wet';
      }
    }
    if (meta.id === 'breakfast-bash') {
      for (let i = 0; i < flourZones.length; i += 1) {
        if (Math.abs(signedDeltaS(ws, flourZones[i].s)) < flourZones[i].halfLen) {
          return 'flour';
        }
      }
      return Math.abs(lat) > halfWidth * 0.78 ? 'flour' : 'flour';
    }
    if (meta.id === 'petal-park') {
      for (let i = 0; i < petalZones.length; i += 1) {
        if (Math.abs(signedDeltaS(ws, petalZones[i].s)) < petalZones[i].halfLen) {
          return 'petals';
        }
      }
      return Math.abs(lat) > halfWidth * 0.76 ? 'petals' : 'dirt';
    }
    return 'stars';
  }

  function resetStars() {
    for (let i = 0; i < stars.length; i += 1) {
      stars[i].collected = false;
      stars[i].mesh.visible = true;
    }
  }

  function setPbrEnabled(on) {
    const usePbr = Boolean(on);
    for (let i = 0; i < pbrBindings.length; i += 1) {
      const b = pbrBindings[i];
      b.mat.map = usePbr ? b.pbr.map : null;
      b.mat.normalMap = usePbr ? b.pbr.normalMap : null;
      b.mat.roughnessMap = usePbr ? b.pbr.roughnessMap : null;
      b.mat.color.setHex(usePbr ? (b.pbrColor !== undefined ? b.pbrColor : 0xffffff) : b.flatColor);
      b.mat.needsUpdate = true;
    }
  }

  function setVolumetricEnabled(on) {
    const v = Boolean(on);
    volumetricGroup.visible = v;
    for (let i = 0; i < extraVolumetricBeams.length; i += 1) {
      extraVolumetricBeams[i].visible = v;
    }
  }

  function setPlanarEnabled(on) {
    const v = Boolean(on);
    for (let i = 0; i < planarRefs.length; i += 1) {
      planarRefs[i].mesh.visible = v;
    }
  }

  function update(dt, time, playerS = 0) {
    const t = Number.isFinite(time) ? time : 0;
    speedStripMat.uniforms.uTime.value = t;

    for (let i = 0; i < stars.length; i += 1) {
      const st = stars[i];
      if (!st.collected) {
        st.mesh.rotation.y = t * 2.4 + i * 0.5;
        st.mesh.position.y = st.baseY + Math.sin(t * 3.1 + i * 0.7) * 0.28;
      }
    }

    for (let i = 0; i < animatedFlowers.length; i += 1) {
      const f = animatedFlowers[i];
      f.bloom.rotation.z = Math.sin(t * 1.45 + f.phase) * 0.12;
    }

    for (let i = 0; i < kittenControllers.length; i += 1) {
      const kc = kittenControllers[i];
      const hz = kc.hazard;
      const ds = signedDeltaS(hz.s, playerS);
      const cycle = (t * 1.35 + hz.phase) % TAU;
      const swipeWave = Math.sin(cycle);
      const isJumpMode = Math.floor((t * 0.22 + i) % 3) === 2;

      if (isJumpMode) {
        hz.mode = 'jump';
        hz.label = 'CAT JUMP';
        const slam = Math.max(0, Math.sin(cycle));
        kc.kitten.pawArmPivot.rotation.y = 0;
        kc.kitten.pawArmPivot.rotation.x = -0.35 + slam * 0.55;
        kc.kitten.pawArmPivot.position.y = 9.2 - slam * 7.6;
        hz.latMin = -halfWidth * 0.85;
        hz.latMax = halfWidth * 0.85;
        hz.danger = slam > 0.65;
      } else {
        const swipeLeft = kc.side > 0;
        hz.mode = swipeLeft ? 'left' : 'right';
        hz.label = swipeLeft ? 'PAW SWIPE << LEFT' : 'PAW SWIPE >> RIGHT';
        kc.kitten.pawArmPivot.rotation.y = swipeWave * 0.68;
        kc.kitten.pawArmPivot.rotation.x = 0.08 + Math.max(0, swipeWave) * 0.16;
        kc.kitten.pawArmPivot.position.y = 3.2 + Math.max(0, -swipeWave) * 2.4;
        hz.latMin = swipeLeft ? -halfWidth * 0.95 : -1.0;
        hz.latMax = swipeLeft ? 1.0 : halfWidth * 0.95;
        hz.danger = Math.abs(swipeWave) > 0.32;
      }

      kc.kitten.headPivot.rotation.y = kc.side * 0.52 + Math.sin(t * 1.1 + i) * 0.16;
      kc.kitten.headPivot.rotation.x = 0.12;
      kc.kitten.headPivot.rotation.z = Math.sin(t * 1.8 + i) * 0.08;
      hz.active = true;
      hz.warning = ds > -10 && ds < 115;
    }

    for (let i = 0; i < trainControllers.length; i += 1) {
      const tc = trainControllers[i];
      const hz = tc.hazard;
      const ds = signedDeltaS(hz.s, playerS);
      const lat = Math.sin(t * tc.speed + hz.phase) * tc.span;
      const smp = tc.sample;
      tc.mesh.position.set(smp.x + smp.rx * lat, smp.y, smp.z + smp.rz * lat);
      hz.worldPos.set(smp.x + smp.rx * lat, smp.y + 1.6, smp.z + smp.rz * lat);
      const halfTrain = tc.isWagon ? 4.2 : 6.4;
      hz.latMin = lat - halfTrain;
      hz.latMax = lat + halfTrain;
      hz.danger = Math.abs(lat) < halfWidth + halfTrain;
      hz.warning = ds > -12 && ds < 125;
    }
  }

  function dispose() {
    if (group.parent) group.parent.remove(group);
    if (foliageFactory) foliageFactory.dispose();
    if (undergrowth) undergrowth.dispose();
    if (splatTerrainMat) splatTerrainMat.dispose();
    for (let i = 0; i < pbrSets.length; i += 1) {
      pbrSets[i].dispose();
    }
    for (let i = 0; i < ownedGeos.length; i += 1) {
      ownedGeos[i].dispose();
    }
    for (let i = 0; i < ownedMats.length; i += 1) {
      ownedMats[i].dispose();
    }
    for (let i = 0; i < ownedTex.length; i += 1) {
      ownedTex[i].dispose();
    }
  }

  return {
    id: meta.id,
    meta,
    group,
    spline,
    totalLength,
    halfWidth,
    closureErrorM,
    biomePreset: meta.biomePreset,
    foliageFactory,
    pbrSets,
    volumetricShaftCount,
    pitTunnel,
    noise,
    wrapS,
    signedDeltaS,
    sampleAt,
    getWorldPoint,
    getSurfaceHeight,
    getSurfaceBump,
    getSurfaceType,
    getHazards: () => hazards,
    getRamps: () => ramps,
    getSpeedStrips: () => speedStrips,
    getStars: () => stars,
    getPitTunnel: () => pitTunnel,
    resetStars,
    setPbrEnabled,
    setVolumetricEnabled,
    setPlanarEnabled,
    update,
    dispose,
  };
}
