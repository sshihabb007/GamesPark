import {
  THREE,
  createGaussianSobelPBR,
  createPhysicalAutoMaterial,
  createDetailedWheelAssembly,
  createVolumetricHeadlightRig,
  createGroundedContactAo,
  createEmissiveHalo,
  createLicensePlateTexture,
} from '../../../js/three-realism-suite.js';

const HAS_DOM = typeof document !== 'undefined' && typeof document.createElement === 'function';

export const GT_CARS = Object.freeze({
  'rs6-avant': Object.freeze({
    id: 'rs6-avant',
    name: 'RS6 Avant',
    classLabel: 'Sport Wagon',
    tagline: '4.0L Twin-Turbo V8 · AWD Sport Wagon',
    engineType: 'rs6-avant',
    stats: Object.freeze({ speed: 90, drift: 86, grip: 88 }),
    bodyStyle: 'wagon',
    paintColor: 0x820c14,
    secondaryColor: 0x14171d,
    caliperColor: 0xf5b800,
    rimColor: 0xbcc6d4,
    roofColor: 0x760a12,
    accentHex: '#ef4444',
    bodyWidth: 2.04,
    bodyLength: 4.90,
    bodyHeight: 1.36,
    wheelBase: 2.88,
    trackWidth: 1.78,
    wheelRadius: 0.37,
    tireWidth: 0.32,
    rideHeight: 0.16,
    headlightSpacing: 1.48,
    headlightY: 0.72,
    topSpeedKmh: 306,
    accel: 26.8,
    brakeForce: 36.0,
    driftGain: 1.06,
    gripFactor: 1.02,
    waterDragScale: 0.85,
    mass: 1960,
    maxRpm: 7600,
    hoodCamY: 1.24,
    hoodCamZ: -0.78,
  }),
  'apex-gtr': Object.freeze({
    id: 'apex-gtr',
    name: 'Apex GT-R',
    classLabel: 'GT-R Coupe',
    tagline: '3.8L Twin-Turbo V6 · ATTESA AWD Coupe',
    engineType: 'apex-gtr',
    stats: Object.freeze({ speed: 94, drift: 90, grip: 92 }),
    bodyStyle: 'coupe',
    paintColor: 0x102a63,
    secondaryColor: 0x13171f,
    caliperColor: 0xea8c0c,
    rimColor: 0xc2ccd8,
    roofColor: 0x181c24,
    accentHex: '#38bdf8',
    bodyWidth: 1.98,
    bodyLength: 4.68,
    bodyHeight: 1.29,
    wheelBase: 2.74,
    trackWidth: 1.74,
    wheelRadius: 0.36,
    tireWidth: 0.33,
    rideHeight: 0.14,
    headlightSpacing: 1.42,
    headlightY: 0.69,
    topSpeedKmh: 320,
    accel: 28.8,
    brakeForce: 38.0,
    driftGain: 1.12,
    gripFactor: 1.05,
    waterDragScale: 0.92,
    mass: 1740,
    maxRpm: 8000,
    hoodCamY: 1.18,
    hoodCamZ: -0.72,
  }),
  'v10-huracan': Object.freeze({
    id: 'v10-huracan',
    name: 'V10 Huracan',
    classLabel: 'Super V10',
    tagline: '5.2L Naturally Aspirated V10 · Mid-Engine',
    engineType: 'v10-huracan',
    stats: Object.freeze({ speed: 98, drift: 88, grip: 94 }),
    bodyStyle: 'supercar',
    paintColor: 0xc94f08,
    secondaryColor: 0x12151a,
    caliperColor: 0xf5c400,
    rimColor: 0x303640,
    roofColor: 0xb84606,
    accentHex: '#f59e0b',
    bodyWidth: 2.08,
    bodyLength: 4.56,
    bodyHeight: 1.15,
    wheelBase: 2.64,
    trackWidth: 1.82,
    wheelRadius: 0.36,
    tireWidth: 0.35,
    rideHeight: 0.12,
    headlightSpacing: 1.48,
    headlightY: 0.60,
    topSpeedKmh: 336,
    accel: 31.2,
    brakeForce: 41.0,
    driftGain: 1.09,
    gripFactor: 1.09,
    waterDragScale: 1.02,
    mass: 1460,
    maxRpm: 8600,
    hoodCamY: 1.04,
    hoodCamZ: -0.62,
  }),
  'rally-evo': Object.freeze({
    id: 'rally-evo',
    name: 'Rally Evo IX',
    classLabel: 'Rally Spec',
    tagline: '2.0L Turbo I4 · Active Yaw Rally Spec',
    engineType: 'rally-evo',
    stats: Object.freeze({ speed: 86, drift: 96, grip: 90 }),
    bodyStyle: 'rally',
    paintColor: 0x9e151d,
    secondaryColor: 0x16191f,
    caliperColor: 0xeab308,
    rimColor: 0xc89d3e,
    roofColor: 0x8d1219,
    accentHex: '#22c55e',
    bodyWidth: 1.94,
    bodyLength: 4.52,
    bodyHeight: 1.37,
    wheelBase: 2.66,
    trackWidth: 1.72,
    wheelRadius: 0.36,
    tireWidth: 0.31,
    rideHeight: 0.18,
    headlightSpacing: 1.38,
    headlightY: 0.74,
    topSpeedKmh: 286,
    accel: 28.0,
    brakeForce: 37.5,
    driftGain: 1.24,
    gripFactor: 1.04,
    waterDragScale: 0.74,
    mass: 1480,
    maxRpm: 7900,
    hoodCamY: 1.24,
    hoodCamZ: -0.68,
  }),
  'highland-4x4': Object.freeze({
    id: 'highland-4x4',
    name: 'Highland 4x4',
    classLabel: 'Defender Off-Road GT',
    tagline: '5.0L Supercharged V8 · British Highland 4x4',
    engineType: 'highland-4x4',
    stats: Object.freeze({ speed: 80, drift: 78, grip: 97 }),
    bodyStyle: 'offroad',
    paintColor: 0x1a3c29,
    secondaryColor: 0x181c20,
    caliperColor: 0xc96b08,
    rimColor: 0x2d343d,
    roofColor: 0xdad4c6,
    accentHex: '#d97706',
    bodyWidth: 2.06,
    bodyLength: 4.74,
    bodyHeight: 1.78,
    wheelBase: 2.88,
    trackWidth: 1.82,
    wheelRadius: 0.44,
    tireWidth: 0.36,
    rideHeight: 0.28,
    headlightSpacing: 1.46,
    headlightY: 0.96,
    topSpeedKmh: 252,
    accel: 23.8,
    brakeForce: 33.5,
    driftGain: 0.94,
    gripFactor: 1.18,
    waterDragScale: 0.42,
    mass: 2260,
    maxRpm: 6800,
    hoodCamY: 1.62,
    hoodCamZ: -0.78,
  }),
});

export const GT_CAR_LIST = Object.freeze(Object.values(GT_CARS));

export function getCarSpec(id) {
  return (typeof id === 'string' && GT_CARS[id]) || GT_CARS['rs6-avant'];
}

let sharedPbrCache = null;
let sharedPbrEnabled = true;
const managedMaterials = new Set();

function createHoneycombGrillePbr() {
  return createGaussianSobelPBR({
    size: 256,
    repeatX: 4,
    repeatY: 2,
    smoothPasses: 1,
    normalStrength: 2.2,
    seed: 3733,
    draw(ctx, w, h, helpers) {
      const { height, roughness, clamp: cl } = helpers;
      const img = HAS_DOM ? ctx.createImageData(w, h) : null;
      const px = img ? img.data : null;
      const cellsX = 14;
      const cellsY = 8;

      for (let y = 0; y < h; y += 1) {
        const v = (y / h) * cellsY;
        const row = y * w;
        const rowI = Math.floor(v);
        const fy = v - rowI - 0.5;
        for (let x = 0; x < w; x += 1) {
          const u = (x / w) * cellsX + (rowI & 1) * 0.5;
          const fx = u - Math.floor(u) - 0.5;
          const ax = Math.abs(fx);
          const ay = Math.abs(fy);
          const hexDist = Math.max(ax * 0.866 + ay * 0.5, ay);
          const rim = hexDist > 0.36 ? 1 : 0;
          const idx = row + x;
          const shade = rim ? 42 : 9;
          if (px) {
            const o = idx * 4;
            px[o] = shade;
            px[o + 1] = shade + 1;
            px[o + 2] = shade + 3;
            px[o + 3] = 255;
          }
          height[idx] = rim ? 0.82 : 0.12;
          roughness[idx] = cl(rim ? 0.42 : 0.92, 0.25, 0.96);
        }
      }
      if (img) ctx.putImageData(img, 0, 0);
    },
  });
}

function ensureSharedPbr() {
  if (sharedPbrCache) return sharedPbrCache;
  sharedPbrCache = {
    clearcoat: createGaussianSobelPBR({
      preset: 'clearcoat-paint',
      size: 512,
      repeatX: 2,
      repeatY: 2,
      smoothPasses: 2,
      normalStrength: 0.48,
      seed: 3701,
    }),
    chrome: createGaussianSobelPBR({
      preset: 'chrome-metal',
      size: 256,
      repeatX: 1,
      repeatY: 1,
      smoothPasses: 2,
      normalStrength: 0.38,
      seed: 3707,
    }),
    carbon: createGaussianSobelPBR({
      preset: 'carbon-weave',
      size: 256,
      repeatX: 3,
      repeatY: 3,
      smoothPasses: 1,
      normalStrength: 1.35,
      seed: 3719,
    }),
    grille: createHoneycombGrillePbr(),
  };
  return sharedPbrCache;
}

export function getSharedCarPbrSets() {
  const s = ensureSharedPbr();
  return [s.clearcoat, s.chrome, s.carbon, s.grille];
}

function registerManagedPbrMaterial(mat, opts = {}) {
  mat.userData._gpPbr = {
    normalMap: mat.normalMap || null,
    roughnessMap: mat.roughnessMap || null,
    metalnessMap: mat.metalnessMap || null,
    map: opts.toggleMap ? mat.map || null : null,
    baseNormalScale: opts.normalScale !== undefined ? opts.normalScale : (mat.normalScale ? mat.normalScale.x : 0.2),
  };
  applyPbrFlagToMaterial(mat, sharedPbrEnabled);
  managedMaterials.add(mat);
  return mat;
}

function applyPbrFlagToMaterial(mat, enabled) {
  const meta = mat.userData && mat.userData._gpPbr;
  if (!meta) return;
  mat.normalMap = enabled ? meta.normalMap : null;
  mat.roughnessMap = enabled ? meta.roughnessMap : null;
  if (meta.metalnessMap) {
    mat.metalnessMap = enabled ? meta.metalnessMap : null;
  }
  if (meta.map) {
    mat.map = enabled ? meta.map : null;
  }
  if (mat.normalScale) {
    mat.normalScale.set(enabled ? meta.baseNormalScale : 0, enabled ? meta.baseNormalScale : 0);
  }
  mat.needsUpdate = true;
}

export function setSharedCarPbrEnabled(on) {
  sharedPbrEnabled = Boolean(on);
  for (const mat of managedMaterials) {
    applyPbrFlagToMaterial(mat, sharedPbrEnabled);
  }
}

const plateTextureCache = new Map();

function buildSafePlateTexture(text, isRear) {
  const safeText = String(text || 'SHIHAB 07').toUpperCase().slice(0, 12);
  const key = `${safeText}|${isRear ? 'R' : 'F'}`;
  if (plateTextureCache.has(key)) return plateTextureCache.get(key);

  let tex;
  if (HAS_DOM) {
    tex = createLicensePlateTexture(
      safeText,
      isRear ? '#facc15' : '#f8fafc',
      '#0f172a',
      '#1d4ed8'
    );
    tex.anisotropy = 4;
  } else {
    const data = new Uint8Array(16 * 4 * 4);
    for (let i = 0; i < 64; i += 1) {
      const o = i * 4;
      const isBand = (i % 16) < 2;
      data[o] = isBand ? 29 : isRear ? 250 : 248;
      data[o + 1] = isBand ? 78 : isRear ? 204 : 250;
      data[o + 2] = isBand ? 216 : isRear ? 21 : 252;
      data[o + 3] = 255;
    }
    tex = new THREE.DataTexture(data, 16, 4, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
  }
  plateTextureCache.set(key, tex);
  return tex;
}

function mergeBakedGeometries(geos) {
  let totalVerts = 0;
  let totalIdx = 0;
  const prepared = [];
  for (let i = 0; i < geos.length; i += 1) {
    const g = geos[i];
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    const idxCount = g.index ? g.index.count : g.attributes.position.count;
    prepared.push({ geo: g, idxCount });
    totalVerts += g.attributes.position.count;
    totalIdx += idxCount;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIdx);

  let vOff = 0;
  let iOff = 0;
  for (let i = 0; i < prepared.length; i += 1) {
    const { geo } = prepared[i];
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const uv = geo.attributes.uv;
    for (let j = 0; j < pos.count; j += 1) {
      const o3 = (vOff + j) * 3;
      const o2 = (vOff + j) * 2;
      positions[o3] = pos.getX(j);
      positions[o3 + 1] = pos.getY(j);
      positions[o3 + 2] = pos.getZ(j);
      normals[o3] = norm.getX(j);
      normals[o3 + 1] = norm.getY(j);
      normals[o3 + 2] = norm.getZ(j);
      uvs[o2] = uv.getX(j);
      uvs[o2 + 1] = uv.getY(j);
    }
    if (geo.index) {
      const idx = geo.index;
      for (let k = 0; k < idx.count; k += 1) {
        indices[iOff + k] = idx.getX(k) + vOff;
      }
      iOff += idx.count;
    } else {
      for (let k = 0; k < pos.count; k += 1) {
        indices[iOff + k] = vOff + k;
      }
      iOff += pos.count;
    }
    vOff += pos.count;
    geo.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

function batchBodyMeshesByMaterial(bodyPivot, castShadowMeshes, ownedGeos) {
  bodyPivot.updateMatrixWorld(true);
  const invRoot = bodyPivot.matrixWorld.clone().invert();
  const buckets = new Map();
  const toRemove = [];

  for (let i = 0; i < bodyPivot.children.length; i += 1) {
    const child = bodyPivot.children[i];
    if (!child.isMesh || child.isInstancedMesh || !child.geometry || !child.material || Array.isArray(child.material)) {
      continue;
    }
    const key = `${child.material.uuid}|${child.castShadow ? 1 : 0}|${child.receiveShadow ? 1 : 0}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: child.material,
        castShadow: child.castShadow,
        receiveShadow: child.receiveShadow,
        geos: [],
      };
      buckets.set(key, bucket);
    }
    const baked = child.geometry.clone();
    const relMat = invRoot.clone().multiply(child.matrixWorld);
    baked.applyMatrix4(relMat);
    bucket.geos.push(baked);
    toRemove.push(child);
  }

  for (let i = 0; i < toRemove.length; i += 1) {
    bodyPivot.remove(toRemove[i]);
  }
  castShadowMeshes.length = 0;

  for (const bucket of buckets.values()) {
    const mergedGeo = mergeBakedGeometries(bucket.geos);
    ownedGeos.push(mergedGeo);
    const mesh = new THREE.Mesh(mergedGeo, bucket.material);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    if (bucket.castShadow) castShadowMeshes.push(mesh);
    bodyPivot.add(mesh);
  }
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function createSculptedBodyLoft(stations, opts = {}) {
  const wheelWells = opts.wheelWells || null;
  const ringPtsPerStation = 20;
  const ringStride = ringPtsPerStation + 1;
  const numStations = stations.length;

  const positions = [];
  const uvs = [];
  const indices = [];

  const rings = [];
  for (let i = 0; i < numStations; i += 1) {
    const st = stations[i];
    const crown = st.crown !== undefined ? st.crown : 0.045;
    const crease = st.crease || 0;
    const yTop = st.yTop;
    const yBelt = st.yBelt;
    const yMid = st.yMid;
    const ySill = st.ySill;
    const yBot = st.yBot;
    const wTop = st.wTop;
    const wBelt = st.wBelt;
    const wMid = st.wMid;
    const wSill = st.wSill;
    const wBot = st.wBot;

    const halfProfile = [
      [0, yTop],
      [wTop * 0.36, yTop - crown * 0.10 + crease],
      [wTop * 0.72, yTop - crown * 0.38 + crease * 0.45],
      [lerp(wTop, wBelt, 0.72), lerp(yTop, yBelt, 0.56)],
      [wBelt, yBelt],
      [wMid, yMid],
      [lerp(wMid, wSill, 0.62), lerp(yMid, ySill, 0.62)],
      [wSill, ySill],
      [wBot, yBot + 0.028],
      [wBot * 0.52, yBot],
      [0, yBot],
    ];

    const ring = [];
    for (let j = 0; j < halfProfile.length; j += 1) {
      ring.push([halfProfile[j][0], halfProfile[j][1]]);
    }
    for (let j = halfProfile.length - 2; j >= 1; j -= 1) {
      ring.push([-halfProfile[j][0], halfProfile[j][1]]);
    }

    if (wheelWells) {
      const rArch = wheelWells.radius;
      const centerY = wheelWells.centerY;
      const innerX = wheelWells.innerX;
      const zCenters = wheelWells.zCenters;
      for (let j = 0; j < ring.length; j += 1) {
        const px = ring[j][0];
        const py = ring[j][1];
        const absX = Math.abs(px);
        if (absX <= innerX) continue;
        for (let w = 0; w < zCenters.length; w += 1) {
          const dz = st.z - zCenters[w];
          if (Math.abs(dz) < rArch) {
            const archH = centerY + Math.sqrt(Math.max(0, rArch * rArch - dz * dz));
            if (py < archH) {
              const depth = clamp((archH - py) / Math.max(0.08, rArch * 0.45), 0, 1);
              const targetX = lerp(absX, innerX, depth * depth * (3 - 2 * depth));
              ring[j][0] = px < 0 ? -targetX : targetX;
            }
          }
        }
      }
    }
    rings.push({ z: st.z, pts: ring });
  }

  for (let i = 0; i < numStations; i += 1) {
    const r = rings[i];
    const vCoord = r.z * 0.48;
    let arc = 0;
    for (let j = 0; j <= ringPtsPerStation; j += 1) {
      const pt = r.pts[j % ringPtsPerStation];
      if (j > 0) {
        const prev = r.pts[(j - 1) % ringPtsPerStation];
        arc += Math.hypot(pt[0] - prev[0], pt[1] - prev[1]);
      }
      positions.push(pt[0], pt[1], r.z);
      uvs.push(arc * 0.45, vCoord);
    }
  }

  for (let i = 0; i < numStations - 1; i += 1) {
    const rowA = i * ringStride;
    const rowB = (i + 1) * ringStride;
    for (let j = 0; j < ringPtsPerStation; j += 1) {
      const a = rowA + j;
      const b = rowB + j;
      const c = rowB + j + 1;
      const d = rowA + j + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  const first = rings[0];
  const last = rings[numStations - 1];
  const frontCenterIdx = positions.length / 3;
  const frontMidY = (first.pts[0][1] + first.pts[10][1]) * 0.5;
  positions.push(0, frontMidY, first.z - 0.015);
  uvs.push(0.5, first.z * 0.48);
  for (let j = 0; j < ringPtsPerStation; j += 1) {
    indices.push(frontCenterIdx, j, j + 1);
  }

  const rearCenterIdx = positions.length / 3;
  const rearMidY = (last.pts[0][1] + last.pts[10][1]) * 0.5;
  positions.push(0, rearMidY, last.z + 0.015);
  uvs.push(0.5, last.z * 0.48);
  const lastRow = (numStations - 1) * ringStride;
  for (let j = 0; j < ringPtsPerStation; j += 1) {
    indices.push(rearCenterIdx, lastRow + j + 1, lastRow + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createCurvedGlassQuad(cfg) {
  const segU = cfg.segU || 8;
  const segV = cfg.segV || 4;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iv = 0; iv <= segV; iv += 1) {
    const v = iv / segV;
    const hw = lerp(cfg.halfW0, cfg.halfW1, v);
    const yBase = lerp(cfg.y0, cfg.y1, v);
    const zBase = lerp(cfg.z0, cfg.z1, v);
    const vCurve = Math.sin(v * Math.PI) * (cfg.vBulge || 0.025);
    for (let iu = 0; iu <= segU; iu += 1) {
      const u = iu / segU;
      const s = u * 2 - 1;
      const x = s * hw;
      const arch = (1 - s * s) * (cfg.camber || 0.055);
      const y = yBase + arch * (cfg.yCamberScale !== undefined ? cfg.yCamberScale : 0.45) + vCurve * 0.5;
      const z = zBase + arch * (cfg.zCamberDir || -1) + vCurve * (cfg.zCamberDir || -1) * 0.5;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = segU + 1;
  for (let iv = 0; iv < segV; iv += 1) {
    for (let iu = 0; iu < segU; iu += 1) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu;
      const d = c + 1;
      if (cfg.flipWinding) {
        indices.push(a, b, c, b, d, c);
      } else {
        indices.push(a, c, b, b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createCurvedSideWindow(sideSign, ptsTop, ptsBot, xTop, xBot, bulge = 0.035) {
  const segU = ptsTop.length - 1;
  const segV = 3;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iv = 0; iv <= segV; iv += 1) {
    const v = iv / segV;
    const xBase = lerp(xBot, xTop, v);
    const xArch = Math.sin(v * Math.PI) * bulge;
    for (let iu = 0; iu <= segU; iu += 1) {
      const u = iu / segU;
      const z = lerp(ptsBot[iu][0], ptsTop[iu][0], v);
      const y = lerp(ptsBot[iu][1], ptsTop[iu][1], v);
      const x = sideSign * (xBase + xArch);
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = segU + 1;
  for (let iv = 0; iv < segV; iv += 1) {
    for (let iu = 0; iu < segU; iu += 1) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu;
      const d = c + 1;
      if (sideSign > 0) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createSculptedRoofPanel(cfg) {
  const segU = 10;
  const segV = cfg.stations.length - 1;
  const thickness = cfg.thickness !== undefined ? cfg.thickness : 0.042;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iv = 0; iv <= segV; iv += 1) {
    const st = cfg.stations[iv];
    const v = iv / segV;
    for (let iu = 0; iu <= segU; iu += 1) {
      const u = iu / segU;
      const s = u * 2 - 1;
      const x = s * st.halfW;
      const arch = (1 - s * s) * (st.crown !== undefined ? st.crown : 0.048);
      positions.push(x, st.y + arch, st.z);
      uvs.push(u, v);
    }
  }
  const botOff = (segV + 1) * (segU + 1);
  for (let iv = 0; iv <= segV; iv += 1) {
    const st = cfg.stations[iv];
    const v = iv / segV;
    for (let iu = 0; iu <= segU; iu += 1) {
      const u = iu / segU;
      const s = u * 2 - 1;
      const x = s * (st.halfW + 0.014);
      const arch = (1 - s * s) * ((st.crown !== undefined ? st.crown : 0.048) * 0.72);
      positions.push(x, st.y + arch - thickness, st.z);
      uvs.push(u, v);
    }
  }

  const stride = segU + 1;
  for (let iv = 0; iv < segV; iv += 1) {
    for (let iu = 0; iu < segU; iu += 1) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
      const ba = botOff + a;
      const bb = botOff + b;
      const bc = botOff + c;
      const bd = botOff + d;
      indices.push(ba, bb, bc, bb, bd, bc);
    }
  }
  for (let iv = 0; iv < segV; iv += 1) {
    const l0 = iv * stride;
    const l1 = (iv + 1) * stride;
    indices.push(l0, botOff + l0, l1, l1, botOff + l0, botOff + l1);
    const r0 = iv * stride + segU;
    const r1 = (iv + 1) * stride + segU;
    indices.push(r0, r1, botOff + r0, r1, botOff + r1, botOff + r0);
  }
  for (let iu = 0; iu < segU; iu += 1) {
    const f0 = iu;
    const f1 = iu + 1;
    indices.push(f0, f1, botOff + f0, f1, botOff + f1, botOff + f0);
    const e0 = segV * stride + iu;
    const e1 = segV * stride + iu + 1;
    indices.push(e0, botOff + e0, e1, e1, botOff + e0, botOff + e1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function addWheelArchAssemblies(spec, archMat, linerMat, group, castShadowMeshes, ownedGeos, flareOut = 0.036) {
  const halfWb = spec.wheelBase * 0.5;
  const halfW = spec.bodyWidth * 0.5;
  const r = spec.wheelRadius + 0.054;
  const linerR = spec.wheelRadius + 0.046;
  const linerDepth = spec.tireWidth + 0.08;

  const archShape = new THREE.Shape();
  const outerR = r + 0.048;
  const innerR = r - 0.004;
  const startA = 0.08;
  const endA = Math.PI - 0.08;
  const segs = 18;
  for (let i = 0; i <= segs; i += 1) {
    const a = lerp(startA, endA, i / segs);
    const px = Math.cos(a) * outerR;
    const py = Math.sin(a) * outerR;
    if (i === 0) archShape.moveTo(px, py);
    else archShape.lineTo(px, py);
  }
  for (let i = segs; i >= 0; i -= 1) {
    const a = lerp(startA, endA, i / segs);
    archShape.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
  }
  archShape.closePath();

  const archGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: flareOut,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 8,
  });
  archGeo.translate(0, 0, -flareOut * 0.5);
  archGeo.rotateY(Math.PI * 0.5);
  archGeo.computeVertexNormals();
  ownedGeos.push(archGeo);

  const linerGeo = new THREE.CylinderGeometry(linerR, linerR, linerDepth, 20, 1, true, 0.10, Math.PI - 0.20);
  linerGeo.rotateZ(Math.PI * 0.5);
  linerGeo.rotateX(-Math.PI * 0.5);
  ownedGeos.push(linerGeo);

  const backplateGeo = new THREE.CircleGeometry(linerR * 0.96, 18, 0.10, Math.PI - 0.20);
  backplateGeo.rotateY(Math.PI * 0.5);
  ownedGeos.push(backplateGeo);

  const coords = [
    [-1, -halfWb],
    [1, -halfWb],
    [-1, halfWb],
    [1, halfWb],
  ];

  for (let i = 0; i < coords.length; i += 1) {
    const [side, wz] = coords[i];
    const flare = new THREE.Mesh(archGeo, archMat);
    flare.position.set(side * (halfW - 0.038), spec.wheelRadius, wz);
    flare.castShadow = true;
    flare.receiveShadow = true;
    group.add(flare);
    castShadowMeshes.push(flare);

    const liner = new THREE.Mesh(linerGeo, linerMat);
    liner.position.set(side * (spec.trackWidth * 0.5 - 0.03), spec.wheelRadius + 0.01, wz);
    group.add(liner);

    const bp = new THREE.Mesh(backplateGeo, linerMat);
    bp.position.set(side * (spec.trackWidth * 0.5 - linerDepth * 0.50), spec.wheelRadius + 0.01, wz);
    if (side < 0) bp.rotation.y = Math.PI;
    group.add(bp);
  }
}

function addPillarStrut(p0, p1, w, d, mat, group, ownedGeos) {
  const v0 = new THREE.Vector3(p0[0], p0[1], p0[2]);
  const v1 = new THREE.Vector3(p1[0], p1[1], p1[2]);
  const diff = v1.clone().sub(v0);
  const len = Math.max(0.05, diff.length());
  const geo = new THREE.BoxGeometry(w, len, d);
  ownedGeos.push(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(v0).add(v1).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), diff.normalize());
  group.add(mesh);
  return mesh;
}

function buildCabinInterior(spec, mats, group, ownedGeos, cfg) {
  const floorY = cfg.floorY;
  const dashZ = cfg.dashZ;
  const frontSeatZ = cfg.frontSeatZ;
  const cabinW = cfg.cabinW;
  const hasRearSeats = Boolean(cfg.hasRearSeats);
  const rearSeatZ = cfg.rearSeatZ !== undefined ? cfg.rearSeatZ : frontSeatZ + 0.78;
  const headY = cfg.headY;

  const tubGeo = new THREE.BoxGeometry(cabinW, 0.24, cfg.tubLen);
  const tub = new THREE.Mesh(tubGeo, mats.interiorDark);
  tub.position.set(0, floorY + 0.04, cfg.tubZ);
  group.add(tub);
  ownedGeos.push(tubGeo);

  const headlinerGeo = new THREE.BoxGeometry(cabinW * 0.86, 0.045, cfg.tubLen * 0.72);
  const headliner = new THREE.Mesh(headlinerGeo, mats.liner);
  headliner.position.set(0, headY + 0.045, cfg.tubZ + 0.06);
  group.add(headliner);
  ownedGeos.push(headlinerGeo);

  const doorCardGeo = new THREE.BoxGeometry(0.08, 0.34, cfg.tubLen * 0.88);
  const cardL = new THREE.Mesh(doorCardGeo, mats.interiorDark);
  cardL.position.set(-cabinW * 0.50, floorY + 0.22, cfg.tubZ);
  const cardR = new THREE.Mesh(doorCardGeo, mats.interiorDark);
  cardR.position.set(cabinW * 0.50, floorY + 0.22, cfg.tubZ);
  group.add(cardL, cardR);
  ownedGeos.push(doorCardGeo);

  const consoleGeo = new THREE.BoxGeometry(0.24, 0.24, cfg.tubLen * 0.64);
  const centerConsole = new THREE.Mesh(consoleGeo, mats.leather);
  centerConsole.position.set(0, floorY + 0.18, frontSeatZ - 0.10);
  group.add(centerConsole);
  ownedGeos.push(consoleGeo);

  const dashGeo = new THREE.BoxGeometry(cabinW * 0.96, 0.24, 0.42);
  const dash = new THREE.Mesh(dashGeo, mats.leather);
  dash.position.set(0, floorY + 0.34, dashZ);
  group.add(dash);
  ownedGeos.push(dashGeo);

  const binnacleGeo = new THREE.BoxGeometry(0.42, 0.13, 0.22);
  const binnacle = new THREE.Mesh(binnacleGeo, mats.interiorDark);
  binnacle.position.set(0.35, floorY + 0.48, dashZ + 0.04);
  group.add(binnacle);
  ownedGeos.push(binnacleGeo);

  const screenGeo = new THREE.PlaneGeometry(0.28, 0.11);
  const screen = new THREE.Mesh(screenGeo, mats.cockpitGlow);
  screen.position.set(0, floorY + 0.44, dashZ + 0.215);
  group.add(screen);
  ownedGeos.push(screenGeo);

  const wheelRimGeo = new THREE.TorusGeometry(0.155, 0.022, 8, 18);
  const wheelRim = new THREE.Mesh(wheelRimGeo, mats.leather);
  wheelRim.position.set(0.35, floorY + 0.45, dashZ + 0.27);
  wheelRim.rotation.x = -0.34;
  group.add(wheelRim);
  ownedGeos.push(wheelRimGeo);

  const wheelHubGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.04, 10);
  wheelHubGeo.rotateX(Math.PI * 0.5);
  const wheelHub = new THREE.Mesh(wheelHubGeo, mats.trim);
  wheelHub.position.set(0.35, floorY + 0.45, dashZ + 0.26);
  wheelHub.rotation.x = -0.34;
  group.add(wheelHub);
  ownedGeos.push(wheelHubGeo);

  const seatBaseGeo = new THREE.BoxGeometry(0.44, 0.11, 0.46);
  const seatBackGeo = new THREE.BoxGeometry(0.42, 0.46, 0.11);
  const bolsterGeo = new THREE.BoxGeometry(0.08, 0.36, 0.14);
  const headrestGeo = new THREE.BoxGeometry(0.23, 0.16, 0.095);
  ownedGeos.push(seatBaseGeo, seatBackGeo, bolsterGeo, headrestGeo);

  const seatXs = [-0.36, 0.36];
  for (let i = 0; i < seatXs.length; i += 1) {
    const sx = seatXs[i];
    const base = new THREE.Mesh(seatBaseGeo, mats.leather);
    base.position.set(sx, floorY + 0.14, frontSeatZ);
    const back = new THREE.Mesh(seatBackGeo, mats.leather);
    back.position.set(sx, floorY + 0.40, frontSeatZ + 0.19);
    back.rotation.x = -0.22;
    const bolL = new THREE.Mesh(bolsterGeo, mats.interiorDark);
    bolL.position.set(sx - 0.19, floorY + 0.38, frontSeatZ + 0.14);
    bolL.rotation.x = -0.22;
    const bolR = new THREE.Mesh(bolsterGeo, mats.interiorDark);
    bolR.position.set(sx + 0.19, floorY + 0.38, frontSeatZ + 0.14);
    bolR.rotation.x = -0.22;
    const hr = new THREE.Mesh(headrestGeo, mats.leather);
    hr.position.set(sx, Math.min(headY, floorY + 0.67), frontSeatZ + 0.25);
    group.add(base, back, bolL, bolR, hr);
  }

  if (hasRearSeats) {
    const benchGeo = new THREE.BoxGeometry(cabinW * 0.88, 0.38, 0.14);
    const bench = new THREE.Mesh(benchGeo, mats.leather);
    bench.position.set(0, floorY + 0.36, rearSeatZ);
    bench.rotation.x = -0.18;
    group.add(bench);
    ownedGeos.push(benchGeo);
    for (const rx of [-0.38, 0.38]) {
      const rhr = new THREE.Mesh(headrestGeo, mats.leather);
      rhr.position.set(rx, Math.min(headY - 0.03, floorY + 0.62), rearSeatZ + 0.04);
      group.add(rhr);
    }
  }
}

function buildWingMirrors(spec, capMat, mats, group, ownedGeos, yPos, zPos) {
  const halfW = spec.bodyWidth * 0.5;
  const stalkGeo = new THREE.BoxGeometry(0.11, 0.042, 0.075);
  const housingGeo = new THREE.BoxGeometry(0.18, 0.095, 0.125);
  const mirrorFaceGeo = new THREE.PlaneGeometry(0.15, 0.075);
  ownedGeos.push(stalkGeo, housingGeo, mirrorFaceGeo);

  for (const side of [-1, 1]) {
    const stalk = new THREE.Mesh(stalkGeo, mats.trim);
    stalk.position.set(side * (halfW - 0.04), yPos - 0.025, zPos);
    stalk.rotation.z = side * 0.28;
    const cap = new THREE.Mesh(housingGeo, capMat);
    cap.position.set(side * (halfW + 0.055), yPos + 0.012, zPos + 0.01);
    cap.rotation.y = side * -0.14;
    const face = new THREE.Mesh(mirrorFaceGeo, mats.chrome);
    face.position.set(side * (halfW + 0.055), yPos + 0.012, zPos + 0.075);
    face.rotation.y = side * -0.14;
    group.add(stalk, cap, face);
  }
}

function buildHollowExhaustTips(xs, y, z, rx, ry, len, mats, group, ownedGeos) {
  const outerGeo = new THREE.CylinderGeometry(rx, rx * 0.96, len, 16);
  outerGeo.rotateX(Math.PI * 0.5);
  outerGeo.scale(1.0, ry / rx, 1.0);
  const boreGeo = new THREE.CylinderGeometry(rx * 0.78, rx * 0.78, len + 0.016, 14);
  boreGeo.rotateX(Math.PI * 0.5);
  boreGeo.scale(1.0, ry / rx, 1.0);
  ownedGeos.push(outerGeo, boreGeo);

  for (let i = 0; i < xs.length; i += 1) {
    const outer = new THREE.Mesh(outerGeo, mats.chrome);
    outer.position.set(xs[i], y, z);
    const bore = new THREE.Mesh(boreGeo, mats.liner);
    bore.position.set(xs[i], y, z + 0.006);
    group.add(outer, bore);
  }
}

function buildMultiLensHeadlights(group, mats, ownedGeos, cfg) {
  const housingGeo = new THREE.BoxGeometry(cfg.w, cfg.h, cfg.d);
  const lensGeo = new THREE.CylinderGeometry(cfg.h * 0.30, cfg.h * 0.30, 0.05, 12);
  lensGeo.rotateX(Math.PI * 0.5);
  const drlGeo = new THREE.BoxGeometry(cfg.w * 0.92, cfg.h * 0.22, 0.04);
  ownedGeos.push(housingGeo, lensGeo, drlGeo);

  for (const side of [-1, 1]) {
    const hMesh = new THREE.Mesh(housingGeo, mats.liner);
    hMesh.position.set(side * cfg.x, cfg.y, cfg.z);
    hMesh.rotation.y = side * -(cfg.yaw || 0.14);

    const p1 = new THREE.Mesh(lensGeo, mats.headlight);
    p1.position.set(side * (cfg.x - cfg.w * 0.22), cfg.y + cfg.h * 0.06, cfg.z - cfg.d * 0.42);
    p1.rotation.y = side * -(cfg.yaw || 0.14);

    const p2 = new THREE.Mesh(lensGeo, mats.headlight);
    p2.position.set(side * (cfg.x + cfg.w * 0.18), cfg.y + cfg.h * 0.06, cfg.z - cfg.d * 0.36);
    p2.rotation.y = side * -(cfg.yaw || 0.14);

    const drl = new THREE.Mesh(drlGeo, mats.headlight);
    drl.position.set(side * cfg.x, cfg.y - cfg.h * 0.30, cfg.z - cfg.d * 0.46);
    drl.rotation.y = side * -(cfg.yaw || 0.14);

    group.add(hMesh, p1, p2, drl);
  }
}

function buildRs6AvantBody(spec, mats, group, castShadowMeshes, ownedGeos) {
  const halfL = spec.bodyLength * 0.5;
  const halfW = spec.bodyWidth * 0.5;
  const halfWb = spec.wheelBase * 0.5;

  const stations = [
    { z: -halfL - 0.06, yBot: 0.21, ySill: 0.26, yMid: 0.38, yBelt: 0.49, yTop: 0.51, wBot: 0.56, wSill: 0.66, wMid: 0.72, wBelt: 0.66, wTop: 0.54, crown: 0.024, crease: 0.0 },
    { z: -halfL + 0.06, yBot: 0.19, ySill: 0.25, yMid: 0.46, yBelt: 0.63, yTop: 0.66, wBot: 0.74, wSill: 0.84, wMid: 0.90, wBelt: 0.86, wTop: 0.72, crown: 0.034, crease: 0.008 },
    { z: -halfL + 0.24, yBot: 0.18, ySill: 0.25, yMid: 0.52, yBelt: 0.72, yTop: 0.76, wBot: 0.84, wSill: 0.94, wMid: 0.99, wBelt: 0.95, wTop: 0.80, crown: 0.042, crease: 0.020 },
    { z: -halfWb - 0.48,yBot: 0.17, ySill: 0.25, yMid: 0.55, yBelt: 0.77, yTop: 0.82, wBot: 0.88, wSill: 0.97, wMid: 1.01, wBelt: 0.97, wTop: 0.82, crown: 0.045, crease: 0.026 },
    { z: -halfWb - 0.22,yBot: 0.17, ySill: 0.25, yMid: 0.57, yBelt: 0.79, yTop: 0.84, wBot: 0.89, wSill: 0.98, wMid: 1.02, wBelt: 0.98, wTop: 0.83, crown: 0.048, crease: 0.028 },
    { z: -halfWb,       yBot: 0.17, ySill: 0.25, yMid: 0.58, yBelt: 0.81, yTop: 0.86, wBot: 0.89, wSill: 0.98, wMid: 1.02, wBelt: 0.98, wTop: 0.83, crown: 0.048, crease: 0.026 },
    { z: -halfWb + 0.28,yBot: 0.17, ySill: 0.25, yMid: 0.58, yBelt: 0.83, yTop: 0.88, wBot: 0.89, wSill: 0.98, wMid: 1.01, wBelt: 0.97, wTop: 0.82, crown: 0.045, crease: 0.022 },
    { z: -halfWb + 0.52,yBot: 0.17, ySill: 0.25, yMid: 0.59, yBelt: 0.85, yTop: 0.90, wBot: 0.88, wSill: 0.96, wMid: 1.00, wBelt: 0.96, wTop: 0.82, crown: 0.040, crease: 0.010 },
    { z: -0.78,         yBot: 0.17, ySill: 0.25, yMid: 0.59, yBelt: 0.87, yTop: 0.91, wBot: 0.88, wSill: 0.96, wMid: 0.99, wBelt: 0.95, wTop: 0.82, crown: 0.032, crease: 0.0 },
    { z: 0.25,          yBot: 0.17, ySill: 0.26, yMid: 0.60, yBelt: 0.89, yTop: 0.92, wBot: 0.88, wSill: 0.96, wMid: 1.00, wBelt: 0.96, wTop: 0.83, crown: 0.025, crease: 0.0 },
    { z: halfWb - 0.50, yBot: 0.18, ySill: 0.27, yMid: 0.62, yBelt: 0.91, yTop: 0.94, wBot: 0.89, wSill: 0.98, wMid: 1.02, wBelt: 0.98, wTop: 0.84, crown: 0.030, crease: 0.0 },
    { z: halfWb - 0.22, yBot: 0.18, ySill: 0.27, yMid: 0.62, yBelt: 0.92, yTop: 0.95, wBot: 0.89, wSill: 0.99, wMid: 1.03, wBelt: 0.99, wTop: 0.84, crown: 0.032, crease: 0.0 },
    { z: halfWb,        yBot: 0.19, ySill: 0.28, yMid: 0.63, yBelt: 0.92, yTop: 0.95, wBot: 0.89, wSill: 0.99, wMid: 1.03, wBelt: 0.99, wTop: 0.84, crown: 0.032, crease: 0.0 },
    { z: halfWb + 0.28, yBot: 0.20, ySill: 0.29, yMid: 0.63, yBelt: 0.92, yTop: 0.95, wBot: 0.88, wSill: 0.98, wMid: 1.02, wBelt: 0.97, wTop: 0.82, crown: 0.032, crease: 0.0 },
    { z: halfWb + 0.56, yBot: 0.22, ySill: 0.31, yMid: 0.63, yBelt: 0.90, yTop: 0.94, wBot: 0.85, wSill: 0.94, wMid: 0.98, wBelt: 0.93, wTop: 0.78, crown: 0.030, crease: 0.0 },
    { z: halfL - 0.16,  yBot: 0.25, ySill: 0.34, yMid: 0.62, yBelt: 0.88, yTop: 0.91, wBot: 0.80, wSill: 0.88, wMid: 0.92, wBelt: 0.88, wTop: 0.74, crown: 0.025, crease: 0.0 },
    { z: halfL,         yBot: 0.28, ySill: 0.37, yMid: 0.60, yBelt: 0.82, yTop: 0.84, wBot: 0.70, wSill: 0.78, wMid: 0.82, wBelt: 0.79, wTop: 0.66, crown: 0.020, crease: 0.0 },
  ];

  const bodyGeo = createSculptedBodyLoft(stations, {
    wheelWells: {
      radius: spec.wheelRadius + 0.075,
      centerY: spec.wheelRadius,
      innerX: spec.trackWidth * 0.5 - spec.tireWidth * 0.58,
      zCenters: [-halfWb, halfWb],
    },
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, mats.paint);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);
  castShadowMeshes.push(bodyMesh);
  ownedGeos.push(bodyGeo);

  addWheelArchAssemblies(spec, mats.paint, mats.liner, group, castShadowMeshes, ownedGeos, 0.036);

  buildCabinInterior(spec, mats, group, ownedGeos, {
    floorY: 0.58,
    dashZ: -0.78,
    frontSeatZ: -0.02,
    rearSeatZ: 0.88,
    cabinW: 1.50,
    tubLen: 2.50,
    tubZ: 0.24,
    headY: 1.24,
    hasRearSeats: true,
  });

  const roofGeo = createSculptedRoofPanel({
    thickness: 0.056,
    stations: [
      { z: -0.25, halfW: 0.69, y: 1.32, crown: 0.044 },
      { z: 0.38,  halfW: 0.69, y: 1.34, crown: 0.046 },
      { z: 1.05,  halfW: 0.67, y: 1.33, crown: 0.042 },
      { z: 1.60,  halfW: 0.64, y: 1.30, crown: 0.036 },
    ],
  });
  const roofMesh = new THREE.Mesh(roofGeo, mats.paint);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);
  castShadowMeshes.push(roofMesh);
  ownedGeos.push(roofGeo);

  const panoRoofGeo = createSculptedRoofPanel({
    thickness: 0.012,
    stations: [
      { z: -0.10, halfW: 0.48, y: 1.344, crown: 0.034 },
      { z: 0.50,  halfW: 0.48, y: 1.356, crown: 0.036 },
      { z: 1.02,  halfW: 0.46, y: 1.346, crown: 0.032 },
    ],
  });
  const panoRoof = new THREE.Mesh(panoRoofGeo, mats.glass);
  group.add(panoRoof);
  ownedGeos.push(panoRoofGeo);

  const windGeo = createCurvedGlassQuad({
    halfW0: 0.81, halfW1: 0.68,
    y0: 0.85, y1: 1.32,
    z0: -1.06, z1: -0.23,
    camber: 0.045, vBulge: 0.018, zCamberDir: -1, flipWinding: false,
  });
  const windshield = new THREE.Mesh(windGeo, mats.glass);
  group.add(windshield);
  ownedGeos.push(windGeo);

  const rearGlassGeo = createCurvedGlassQuad({
    halfW0: 0.64, halfW1: 0.78,
    y0: 1.30, y1: 0.88,
    z0: 1.58, z1: 2.16,
    camber: 0.042, vBulge: 0.016, zCamberDir: 1, flipWinding: false,
  });
  const rearGlass = new THREE.Mesh(rearGlassGeo, mats.glass);
  group.add(rearGlass);
  ownedGeos.push(rearGlassGeo);

  for (const side of [-1, 1]) {
    const sideGlassGeo = createCurvedSideWindow(
      side,
      [[-0.24, 1.31], [0.46, 1.325], [1.14, 1.31], [1.58, 1.29]],
      [[-1.00, 0.855], [0.30, 0.87], [1.18, 0.885], [2.08, 0.885]],
      0.66,
      0.82,
      0.028
    );
    const sideGlass = new THREE.Mesh(sideGlassGeo, mats.glass);
    group.add(sideGlass);
    ownedGeos.push(sideGlassGeo);

    addPillarStrut([side * 0.80, 0.86, -1.01], [side * 0.665, 1.305, -0.24], 0.068, 0.092, mats.paint, group, ownedGeos);
    addPillarStrut([side * 0.805, 0.88, 0.24], [side * 0.665, 1.32, 0.28],   0.048, 0.115, mats.trim, group, ownedGeos);
    addPillarStrut([side * 0.80, 0.89, 1.06],  [side * 0.655, 1.31, 1.02],   0.052, 0.125, mats.trim, group, ownedGeos);
    addPillarStrut([side * 0.77, 0.89, 2.09],  [side * 0.63, 1.29, 1.58],    0.076, 0.195, mats.paint, group, ownedGeos);
    addPillarStrut([side * 0.665, 1.305, -0.24], [side * 0.63, 1.29, 1.58],  0.050, 0.052, mats.paint, group, ownedGeos);
    addPillarStrut([side * 0.815, 0.875, -0.98], [side * 0.79, 0.895, 2.06], 0.038, 0.036, mats.trim, group, ownedGeos);
  }

  buildWingMirrors(spec, mats.chrome, mats, group, ownedGeos, 0.96, -0.78);

  const railGeo = new THREE.BoxGeometry(0.036, 0.032, 1.56);
  const railL = new THREE.Mesh(railGeo, mats.trim);
  railL.position.set(-0.56, 1.36, 0.68);
  const railR = new THREE.Mesh(railGeo, mats.trim);
  railR.position.set(0.56, 1.36, 0.68);
  group.add(railL, railR);
  ownedGeos.push(railGeo);

  const spoilerGeo = new THREE.BoxGeometry(1.36, 0.052, 0.28);
  const spoiler = new THREE.Mesh(spoilerGeo, mats.paint);
  spoiler.position.set(0, 1.32, 1.68);
  spoiler.rotation.x = -0.14;
  spoiler.castShadow = true;
  group.add(spoiler);
  castShadowMeshes.push(spoiler);
  ownedGeos.push(spoilerGeo);

  const grilleFrameGeo = new THREE.BoxGeometry(1.24, 0.39, 0.10);
  const grilleFrame = new THREE.Mesh(grilleFrameGeo, mats.chrome);
  grilleFrame.position.set(0, 0.45, -halfL - 0.01);
  const grilleCoreGeo = new THREE.BoxGeometry(1.16, 0.33, 0.11);
  const grilleCore = new THREE.Mesh(grilleCoreGeo, mats.grille);
  grilleCore.position.set(0, 0.45, -halfL - 0.02);
  group.add(grilleFrame, grilleCore);
  ownedGeos.push(grilleFrameGeo, grilleCoreGeo);

  const badgeRingGeo = new THREE.TorusGeometry(0.036, 0.006, 6, 14);
  for (let i = 0; i < 4; i += 1) {
    const ring = new THREE.Mesh(badgeRingGeo, mats.chrome);
    ring.position.set(-0.084 + i * 0.056, 0.56, -halfL - 0.078);
    group.add(ring);
  }
  ownedGeos.push(badgeRingGeo);

  const intakeGeo = new THREE.BoxGeometry(0.38, 0.24, 0.11);
  const intakeL = new THREE.Mesh(intakeGeo, mats.grille);
  intakeL.position.set(-0.74, 0.40, -halfL + 0.06);
  intakeL.rotation.y = 0.22;
  const intakeR = new THREE.Mesh(intakeGeo, mats.grille);
  intakeR.position.set(0.74, 0.40, -halfL + 0.06);
  intakeR.rotation.y = -0.22;
  group.add(intakeL, intakeR);
  ownedGeos.push(intakeGeo);

  const splitterGeo = new THREE.BoxGeometry(1.72, 0.048, 0.30);
  const splitter = new THREE.Mesh(splitterGeo, mats.carbon);
  splitter.position.set(0, 0.20, -halfL + 0.06);
  group.add(splitter);
  ownedGeos.push(splitterGeo);

  const skirtGeo = new THREE.BoxGeometry(0.085, 0.095, 2.08);
  const skirtL = new THREE.Mesh(skirtGeo, mats.carbon);
  skirtL.position.set(-halfW + 0.06, 0.21, 0);
  const skirtR = new THREE.Mesh(skirtGeo, mats.carbon);
  skirtR.position.set(halfW - 0.06, 0.21, 0);
  group.add(skirtL, skirtR);
  ownedGeos.push(skirtGeo);

  const diffuserGeo = new THREE.BoxGeometry(1.56, 0.20, 0.22);
  const diffuser = new THREE.Mesh(diffuserGeo, mats.carbon);
  diffuser.position.set(0, 0.30, halfL - 0.04);
  group.add(diffuser);
  ownedGeos.push(diffuserGeo);

  const finGeo = new THREE.BoxGeometry(0.028, 0.15, 0.24);
  for (let i = -2; i <= 2; i += 1) {
    const fin = new THREE.Mesh(finGeo, mats.carbon);
    fin.position.set(i * 0.20, 0.27, halfL + 0.01);
    group.add(fin);
  }
  ownedGeos.push(finGeo);

  buildHollowExhaustTips([-0.62, -0.44, 0.44, 0.62], 0.30, halfL + 0.02, 0.078, 0.056, 0.20, mats, group, ownedGeos);

  buildMultiLensHeadlights(group, mats, ownedGeos, {
    x: 0.68, y: 0.63, z: -halfL + 0.10, w: 0.44, h: 0.115, d: 0.10, yaw: 0.20,
  });

  const tailHousingGeo = new THREE.BoxGeometry(1.66, 0.105, 0.08);
  const tailHousing = new THREE.Mesh(tailHousingGeo, mats.liner);
  tailHousing.position.set(0, 0.78, halfL - 0.01);
  const tailBarGeo = new THREE.BoxGeometry(1.58, 0.044, 0.055);
  const tailBar = new THREE.Mesh(tailBarGeo, mats.taillight);
  tailBar.position.set(0, 0.78, halfL + 0.018);
  const thirdBrakeGeo = new THREE.BoxGeometry(0.46, 0.024, 0.045);
  const thirdBrake = new THREE.Mesh(thirdBrakeGeo, mats.taillight);
  thirdBrake.position.set(0, 1.31, 1.79);
  group.add(tailHousing, tailBar, thirdBrake);
  ownedGeos.push(tailHousingGeo, tailBarGeo, thirdBrakeGeo);

  return {
    frontPlatePos: [0, 0.39, -halfL - 0.085],
    rearPlatePos: [0, 0.56, halfL + 0.032],
    exhaustCoords: [-0.53, 0.53],
    exhaustY: 0.30,
    exhaustZ: halfL + 0.16,
  };
}

function buildCoupeOrSupercarBody(spec, mats, group, castShadowMeshes, ownedGeos) {
  const isSuper = spec.bodyStyle === 'supercar';
  const halfL = spec.bodyLength * 0.5;
  const halfW = spec.bodyWidth * 0.5;
  const halfWb = spec.wheelBase * 0.5;

  const stations = isSuper
    ? [
        { z: -halfL,         yBot: 0.14, ySill: 0.20, yMid: 0.34, yBelt: 0.44, yTop: 0.46, wBot: 0.72, wSill: 0.84, wMid: 0.89, wBelt: 0.84, wTop: 0.68, crown: 0.025, crease: -0.015 },
        { z: -halfL + 0.28,  yBot: 0.13, ySill: 0.19, yMid: 0.41, yBelt: 0.56, yTop: 0.59, wBot: 0.86, wSill: 0.96, wMid: 1.01, wBelt: 0.96, wTop: 0.78, crown: 0.030, crease: -0.018 },
        { z: -halfWb - 0.34, yBot: 0.13, ySill: 0.19, yMid: 0.46, yBelt: 0.64, yTop: 0.68, wBot: 0.90, wSill: 1.00, wMid: 1.04, wBelt: 1.00, wTop: 0.82, crown: 0.034, crease: -0.016 },
        { z: -halfWb,        yBot: 0.13, ySill: 0.19, yMid: 0.48, yBelt: 0.67, yTop: 0.71, wBot: 0.91, wSill: 1.00, wMid: 1.04, wBelt: 1.00, wTop: 0.82, crown: 0.034, crease: -0.012 },
        { z: -halfWb + 0.38, yBot: 0.13, ySill: 0.20, yMid: 0.50, yBelt: 0.71, yTop: 0.74, wBot: 0.90, wSill: 0.99, wMid: 1.03, wBelt: 0.99, wTop: 0.82, crown: 0.028, crease: 0.0 },
        { z: 0.12,           yBot: 0.14, ySill: 0.21, yMid: 0.52, yBelt: 0.74, yTop: 0.77, wBot: 0.91, wSill: 1.00, wMid: 1.04, wBelt: 1.00, wTop: 0.84, crown: 0.024, crease: 0.0 },
        { z: halfWb - 0.42,  yBot: 0.14, ySill: 0.22, yMid: 0.55, yBelt: 0.78, yTop: 0.82, wBot: 0.92, wSill: 1.02, wMid: 1.06, wBelt: 1.02, wTop: 0.86, crown: 0.028, crease: 0.0 },
        { z: halfWb,         yBot: 0.15, ySill: 0.23, yMid: 0.57, yBelt: 0.80, yTop: 0.84, wBot: 0.92, wSill: 1.02, wMid: 1.06, wBelt: 1.02, wTop: 0.85, crown: 0.026, crease: 0.0 },
        { z: halfWb + 0.42,  yBot: 0.18, ySill: 0.27, yMid: 0.57, yBelt: 0.79, yTop: 0.83, wBot: 0.88, wSill: 0.98, wMid: 1.02, wBelt: 0.98, wTop: 0.82, crown: 0.022, crease: 0.0 },
        { z: halfL,          yBot: 0.24, ySill: 0.34, yMid: 0.56, yBelt: 0.74, yTop: 0.76, wBot: 0.78, wSill: 0.88, wMid: 0.92, wBelt: 0.88, wTop: 0.76, crown: 0.018, crease: 0.0 },
      ]
    : [
        { z: -halfL,         yBot: 0.17, ySill: 0.24, yMid: 0.44, yBelt: 0.60, yTop: 0.63, wBot: 0.70, wSill: 0.80, wMid: 0.85, wBelt: 0.80, wTop: 0.66, crown: 0.032, crease: 0.0 },
        { z: -halfL + 0.22,  yBot: 0.16, ySill: 0.23, yMid: 0.50, yBelt: 0.70, yTop: 0.75, wBot: 0.84, wSill: 0.93, wMid: 0.98, wBelt: 0.94, wTop: 0.78, crown: 0.042, crease: 0.022 },
        { z: -halfWb - 0.38, yBot: 0.16, ySill: 0.23, yMid: 0.54, yBelt: 0.76, yTop: 0.82, wBot: 0.87, wSill: 0.96, wMid: 1.00, wBelt: 0.96, wTop: 0.80, crown: 0.046, crease: 0.028 },
        { z: -halfWb,        yBot: 0.16, ySill: 0.23, yMid: 0.56, yBelt: 0.79, yTop: 0.85, wBot: 0.88, wSill: 0.97, wMid: 1.00, wBelt: 0.96, wTop: 0.81, crown: 0.046, crease: 0.024 },
        { z: -halfWb + 0.42, yBot: 0.16, ySill: 0.23, yMid: 0.57, yBelt: 0.83, yTop: 0.88, wBot: 0.87, wSill: 0.95, wMid: 0.99, wBelt: 0.95, wTop: 0.80, crown: 0.038, crease: 0.008 },
        { z: 0.18,           yBot: 0.16, ySill: 0.24, yMid: 0.59, yBelt: 0.86, yTop: 0.89, wBot: 0.87, wSill: 0.95, wMid: 0.99, wBelt: 0.95, wTop: 0.81, crown: 0.028, crease: 0.0 },
        { z: halfWb - 0.40,  yBot: 0.17, ySill: 0.25, yMid: 0.61, yBelt: 0.89, yTop: 0.93, wBot: 0.88, wSill: 0.97, wMid: 1.01, wBelt: 0.97, wTop: 0.83, crown: 0.032, crease: 0.0 },
        { z: halfWb,         yBot: 0.18, ySill: 0.26, yMid: 0.62, yBelt: 0.90, yTop: 0.94, wBot: 0.88, wSill: 0.98, wMid: 1.01, wBelt: 0.97, wTop: 0.82, crown: 0.030, crease: 0.0 },
        { z: halfWb + 0.44,  yBot: 0.21, ySill: 0.29, yMid: 0.62, yBelt: 0.89, yTop: 0.92, wBot: 0.85, wSill: 0.94, wMid: 0.97, wBelt: 0.93, wTop: 0.78, crown: 0.028, crease: 0.0 },
        { z: halfL,          yBot: 0.25, ySill: 0.34, yMid: 0.60, yBelt: 0.84, yTop: 0.86, wBot: 0.74, wSill: 0.84, wMid: 0.88, wBelt: 0.84, wTop: 0.70, crown: 0.020, crease: 0.0 },
      ];

  const bodyGeo = createSculptedBodyLoft(stations, {
    wheelWells: {
      radius: spec.wheelRadius + 0.072,
      centerY: spec.wheelRadius,
      innerX: spec.trackWidth * 0.5 - spec.tireWidth * 0.58,
      zCenters: [-halfWb, halfWb],
    },
  });
  const lower = new THREE.Mesh(bodyGeo, mats.paint);
  lower.castShadow = true;
  lower.receiveShadow = true;
  group.add(lower);
  castShadowMeshes.push(lower);
  ownedGeos.push(bodyGeo);

  addWheelArchAssemblies(spec, mats.paint, mats.liner, group, castShadowMeshes, ownedGeos, 0.064);

  buildCabinInterior(spec, mats, group, ownedGeos, {
    floorY: isSuper ? 0.40 : 0.52,
    dashZ: isSuper ? -0.68 : -0.64,
    frontSeatZ: isSuper ? 0.06 : 0.06,
    cabinW: isSuper ? 1.38 : 1.36,
    tubLen: isSuper ? 1.56 : 1.80,
    tubZ: isSuper ? -0.06 : 0.08,
    headY: isSuper ? 1.04 : 1.18,
    hasRearSeats: false,
  });

  const roofGeo = createSculptedRoofPanel({
    stations: isSuper
      ? [
          { z: -0.22, halfW: 0.62, y: 1.11, crown: 0.036 },
          { z: 0.24,  halfW: 0.62, y: 1.13, crown: 0.038 },
          { z: 0.68,  halfW: 0.58, y: 1.10, crown: 0.032 },
        ]
      : [
          { z: -0.14, halfW: 0.64, y: 1.25, crown: 0.042 },
          { z: 0.34,  halfW: 0.64, y: 1.27, crown: 0.045 },
          { z: 0.80,  halfW: 0.60, y: 1.23, crown: 0.038 },
        ],
  });
  const roofMesh = new THREE.Mesh(roofGeo, isSuper ? mats.paint : mats.carbon);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);
  castShadowMeshes.push(roofMesh);
  ownedGeos.push(roofGeo);

  const windGeo = createCurvedGlassQuad(
    isSuper
      ? { halfW0: 0.78, halfW1: 0.61, y0: 0.73, y1: 1.11, z0: -1.06, z1: -0.22, camber: 0.055, vBulge: 0.025, zCamberDir: -1 }
      : { halfW0: 0.76, halfW1: 0.63, y0: 0.86, y1: 1.25, z0: -0.92, z1: -0.14, camber: 0.052, vBulge: 0.022, zCamberDir: -1 }
  );
  const windshield = new THREE.Mesh(windGeo, mats.glass);
  group.add(windshield);
  ownedGeos.push(windGeo);

  const rearGlassGeo = createCurvedGlassQuad(
    isSuper
      ? { halfW0: 0.56, halfW1: 0.72, y0: 1.10, y1: 0.82, z0: 0.68, z1: 1.82, camber: 0.038, vBulge: 0.015, zCamberDir: 1 }
      : { halfW0: 0.59, halfW1: 0.74, y0: 1.23, y1: 0.91, z0: 0.80, z1: 1.66, camber: 0.044, vBulge: 0.020, zCamberDir: 1 }
  );
  const rearGlass = new THREE.Mesh(rearGlassGeo, mats.glass);
  group.add(rearGlass);
  ownedGeos.push(rearGlassGeo);

  for (const side of [-1, 1]) {
    const sideGlassGeo = isSuper
      ? createCurvedSideWindow(
          side,
          [[-0.20, 1.10], [0.28, 1.12], [0.68, 1.09]],
          [[-0.98, 0.73], [0.18, 0.75], [0.96, 0.78]],
          0.61,
          0.83,
          0.038
        )
      : createCurvedSideWindow(
          side,
          [[-0.14, 1.24], [0.38, 1.26], [0.80, 1.22]],
          [[-0.86, 0.86], [0.34, 0.88], [1.46, 0.91]],
          0.625,
          0.81,
          0.036
        );
    group.add(new THREE.Mesh(sideGlassGeo, mats.glass));
    ownedGeos.push(sideGlassGeo);

    if (isSuper) {
      addPillarStrut([side * 0.82, 0.72, -1.04], [side * 0.61, 1.11, -0.22], 0.048, 0.068, mats.trim, group, ownedGeos);
      addPillarStrut([side * 0.80, 0.79, 1.02],  [side * 0.58, 1.10, 0.68],  0.072, 0.140, mats.paint, group, ownedGeos);
      addPillarStrut([side * 0.61, 1.11, -0.22], [side * 0.58, 1.10, 0.68],  0.038, 0.045, mats.trim, group, ownedGeos);
    } else {
      addPillarStrut([side * 0.79, 0.85, -0.90], [side * 0.63, 1.25, -0.14], 0.052, 0.070, mats.trim, group, ownedGeos);
      addPillarStrut([side * 0.80, 0.88, 0.36],  [side * 0.63, 1.26, 0.38],  0.044, 0.088, mats.trim, group, ownedGeos);
      addPillarStrut([side * 0.78, 0.90, 1.56],  [side * 0.60, 1.23, 0.80],  0.072, 0.135, mats.paint, group, ownedGeos);
    }
  }

  buildWingMirrors(spec, mats.carbon, mats, group, ownedGeos, isSuper ? 0.80 : 0.92, -0.60);

  const splitterGeo = new THREE.BoxGeometry(spec.bodyWidth - 0.24, 0.048, 0.34);
  const splitter = new THREE.Mesh(splitterGeo, mats.carbon);
  splitter.position.set(0, isSuper ? 0.14 : 0.17, -halfL + 0.08);
  group.add(splitter);
  ownedGeos.push(splitterGeo);

  const grilleGeo = new THREE.BoxGeometry(1.16, isSuper ? 0.22 : 0.30, 0.10);
  const grille = new THREE.Mesh(grilleGeo, mats.grille);
  grille.position.set(0, isSuper ? 0.31 : 0.42, -halfL - 0.01);
  group.add(grille);
  ownedGeos.push(grilleGeo);

  if (isSuper) {
    const intakeDuctGeo = new THREE.BoxGeometry(0.18, 0.34, 0.68);
    for (const side of [-1, 1]) {
      const duct = new THREE.Mesh(intakeDuctGeo, mats.liner);
      duct.position.set(side * (halfW - 0.06), 0.56, 0.52);
      group.add(duct);
    }
    ownedGeos.push(intakeDuctGeo);

    const engineBayGeo = new THREE.BoxGeometry(0.82, 0.16, 0.88);
    const engineBay = new THREE.Mesh(engineBayGeo, mats.darkMetal);
    engineBay.position.set(0, 0.80, 1.18);
    group.add(engineBay);
    ownedGeos.push(engineBayGeo);

    const louverGeo = new THREE.BoxGeometry(0.98, 0.032, 0.13);
    for (let i = 0; i < 4; i += 1) {
      const lv = new THREE.Mesh(louverGeo, mats.carbon);
      lv.position.set(0, 1.00 - i * 0.052, 0.88 + i * 0.22);
      lv.rotation.x = 0.22;
      group.add(lv);
    }
    ownedGeos.push(louverGeo);
  }

  const wingGeo = new THREE.BoxGeometry(spec.bodyWidth - 0.22, 0.048, 0.28);
  const wing = new THREE.Mesh(wingGeo, mats.carbon);
  wing.position.set(0, isSuper ? 0.96 : 1.10, halfL - 0.26);
  wing.rotation.x = -0.10;
  wing.castShadow = true;
  group.add(wing);
  castShadowMeshes.push(wing);
  ownedGeos.push(wingGeo);

  const strutGeo = new THREE.BoxGeometry(0.042, isSuper ? 0.19 : 0.25, 0.17);
  const strutL = new THREE.Mesh(strutGeo, mats.carbon);
  strutL.position.set(-0.54, isSuper ? 0.86 : 0.97, halfL - 0.28);
  const strutR = new THREE.Mesh(strutGeo, mats.carbon);
  strutR.position.set(0.54, isSuper ? 0.86 : 0.97, halfL - 0.28);
  group.add(strutL, strutR);
  ownedGeos.push(strutGeo);

  const diffuserGeo = new THREE.BoxGeometry(1.62, 0.22, 0.22);
  const diffuser = new THREE.Mesh(diffuserGeo, mats.carbon);
  diffuser.position.set(0, 0.26, halfL - 0.04);
  group.add(diffuser);
  ownedGeos.push(diffuserGeo);

  buildMultiLensHeadlights(group, mats, ownedGeos, {
    x: 0.68, y: isSuper ? 0.50 : 0.62, z: -halfL + 0.16, w: 0.42, h: 0.10, d: 0.11, yaw: 0.22,
  });

  if (isSuper) {
    const tailHousingGeo = new THREE.BoxGeometry(1.74, 0.095, 0.08);
    const tailHousing = new THREE.Mesh(tailHousingGeo, mats.liner);
    tailHousing.position.set(0, 0.69, halfL - 0.01);
    const tailGeo = new THREE.BoxGeometry(1.66, 0.044, 0.055);
    const tail = new THREE.Mesh(tailGeo, mats.taillight);
    tail.position.set(0, 0.69, halfL + 0.018);
    group.add(tailHousing, tail);
    ownedGeos.push(tailHousingGeo, tailGeo);
  } else {
    const bezelGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.05, 16);
    bezelGeo.rotateX(Math.PI * 0.5);
    const ringGeo = new THREE.TorusGeometry(0.068, 0.018, 8, 18);
    const xs = [-0.70, -0.49, 0.49, 0.70];
    for (let i = 0; i < xs.length; i += 1) {
      const bz = new THREE.Mesh(bezelGeo, mats.liner);
      bz.position.set(xs[i], 0.75, halfL - 0.005);
      const ring = new THREE.Mesh(ringGeo, mats.taillight);
      ring.position.set(xs[i], 0.75, halfL + 0.022);
      group.add(bz, ring);
    }
    ownedGeos.push(bezelGeo, ringGeo);
  }

  const exXs = isSuper ? [-0.26, -0.12, 0.12, 0.26] : [-0.62, -0.46, 0.46, 0.62];
  buildHollowExhaustTips(exXs, 0.28, halfL + 0.02, 0.060, 0.058, 0.20, mats, group, ownedGeos);

  return {
    frontPlatePos: [0, isSuper ? 0.27 : 0.36, -halfL - 0.075],
    rearPlatePos: [0, isSuper ? 0.49 : 0.54, halfL + 0.032],
    exhaustCoords: isSuper ? [-0.19, 0.19] : [-0.54, 0.54],
    exhaustY: 0.28,
    exhaustZ: halfL + 0.16,
  };
}

function buildRallyEvoBody(spec, mats, group, castShadowMeshes, ownedGeos) {
  const halfL = spec.bodyLength * 0.5;
  const halfW = spec.bodyWidth * 0.5;
  const halfWb = spec.wheelBase * 0.5;

  const stations = [
    { z: -halfL,         yBot: 0.20, ySill: 0.27, yMid: 0.48, yBelt: 0.66, yTop: 0.69, wBot: 0.68, wSill: 0.78, wMid: 0.84, wBelt: 0.80, wTop: 0.68, crown: 0.028, crease: 0.0 },
    { z: -halfL + 0.18,  yBot: 0.19, ySill: 0.26, yMid: 0.53, yBelt: 0.74, yTop: 0.78, wBot: 0.82, wSill: 0.90, wMid: 0.95, wBelt: 0.91, wTop: 0.77, crown: 0.038, crease: 0.020 },
    { z: -halfWb - 0.36, yBot: 0.19, ySill: 0.26, yMid: 0.57, yBelt: 0.80, yTop: 0.84, wBot: 0.85, wSill: 0.94, wMid: 0.98, wBelt: 0.94, wTop: 0.80, crown: 0.042, crease: 0.024 },
    { z: -halfWb,        yBot: 0.19, ySill: 0.26, yMid: 0.58, yBelt: 0.82, yTop: 0.86, wBot: 0.85, wSill: 0.94, wMid: 0.98, wBelt: 0.94, wTop: 0.80, crown: 0.042, crease: 0.020 },
    { z: -halfWb + 0.42, yBot: 0.19, ySill: 0.26, yMid: 0.60, yBelt: 0.85, yTop: 0.88, wBot: 0.85, wSill: 0.93, wMid: 0.96, wBelt: 0.92, wTop: 0.79, crown: 0.032, crease: 0.0 },
    { z: 0.22,           yBot: 0.19, ySill: 0.27, yMid: 0.61, yBelt: 0.87, yTop: 0.90, wBot: 0.85, wSill: 0.93, wMid: 0.97, wBelt: 0.93, wTop: 0.80, crown: 0.024, crease: 0.0 },
    { z: halfWb - 0.38,  yBot: 0.20, ySill: 0.28, yMid: 0.62, yBelt: 0.89, yTop: 0.92, wBot: 0.86, wSill: 0.95, wMid: 0.99, wBelt: 0.95, wTop: 0.81, crown: 0.026, crease: 0.0 },
    { z: halfWb,         yBot: 0.20, ySill: 0.28, yMid: 0.63, yBelt: 0.90, yTop: 0.93, wBot: 0.86, wSill: 0.95, wMid: 0.99, wBelt: 0.95, wTop: 0.80, crown: 0.024, crease: 0.0 },
    { z: halfWb + 0.45,  yBot: 0.22, ySill: 0.30, yMid: 0.62, yBelt: 0.89, yTop: 0.92, wBot: 0.83, wSill: 0.91, wMid: 0.95, wBelt: 0.91, wTop: 0.77, crown: 0.022, crease: 0.0 },
    { z: halfL,          yBot: 0.26, ySill: 0.35, yMid: 0.60, yBelt: 0.85, yTop: 0.88, wBot: 0.74, wSill: 0.83, wMid: 0.87, wBelt: 0.83, wTop: 0.71, crown: 0.018, crease: 0.0 },
  ];

  const bodyGeo = createSculptedBodyLoft(stations, {
    wheelWells: {
      radius: spec.wheelRadius + 0.072,
      centerY: spec.wheelRadius,
      innerX: spec.trackWidth * 0.5 - spec.tireWidth * 0.58,
      zCenters: [-halfWb, halfWb],
    },
  });
  const lower = new THREE.Mesh(bodyGeo, mats.paint);
  lower.castShadow = true;
  lower.receiveShadow = true;
  group.add(lower);
  castShadowMeshes.push(lower);
  ownedGeos.push(bodyGeo);

  addWheelArchAssemblies(spec, mats.paint, mats.liner, group, castShadowMeshes, ownedGeos, 0.064);

  buildCabinInterior(spec, mats, group, ownedGeos, {
    floorY: 0.56,
    dashZ: -0.68,
    frontSeatZ: 0.04,
    rearSeatZ: 0.76,
    cabinW: 1.36,
    tubLen: 1.98,
    tubZ: 0.14,
    headY: 1.26,
    hasRearSeats: true,
  });

  const roofGeo = createSculptedRoofPanel({
    stations: [
      { z: -0.22, halfW: 0.64, y: 1.34, crown: 0.042 },
      { z: 0.32,  halfW: 0.64, y: 1.36, crown: 0.045 },
      { z: 0.86,  halfW: 0.62, y: 1.34, crown: 0.040 },
    ],
  });
  const roofMesh = new THREE.Mesh(roofGeo, mats.paint);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);
  castShadowMeshes.push(roofMesh);
  ownedGeos.push(roofGeo);

  const windGeo = createCurvedGlassQuad({
    halfW0: 0.75, halfW1: 0.63,
    y0: 0.87, y1: 1.34,
    z0: -0.90, z1: -0.22,
    camber: 0.048, vBulge: 0.020, zCamberDir: -1,
  });
  const rearGlassGeo = createCurvedGlassQuad({
    halfW0: 0.61, halfW1: 0.74,
    y0: 1.34, y1: 0.91,
    z0: 0.86, z1: 1.48,
    camber: 0.044, vBulge: 0.018, zCamberDir: 1,
  });
  group.add(new THREE.Mesh(windGeo, mats.glass), new THREE.Mesh(rearGlassGeo, mats.glass));
  ownedGeos.push(windGeo, rearGlassGeo);

  for (const side of [-1, 1]) {
    const sideGlassGeo = createCurvedSideWindow(
      side,
      [[-0.22, 1.33], [0.34, 1.35], [0.86, 1.33]],
      [[-0.86, 0.87], [0.30, 0.89], [1.40, 0.91]],
      0.625,
      0.80,
      0.032
    );
    group.add(new THREE.Mesh(sideGlassGeo, mats.glass));
    ownedGeos.push(sideGlassGeo);

    addPillarStrut([side * 0.78, 0.86, -0.88], [side * 0.63, 1.34, -0.22], 0.050, 0.068, mats.trim, group, ownedGeos);
    addPillarStrut([side * 0.79, 0.88, 0.24],  [side * 0.63, 1.35, 0.28],  0.046, 0.088, mats.trim, group, ownedGeos);
    addPillarStrut([side * 0.77, 0.90, 1.42],  [side * 0.61, 1.34, 0.86],  0.068, 0.125, mats.paint, group, ownedGeos);
  }

  buildWingMirrors(spec, mats.paint, mats, group, ownedGeos, 0.95, -0.66);

  const scoopGeo = new THREE.BoxGeometry(0.56, 0.075, 0.44);
  const scoop = new THREE.Mesh(scoopGeo, mats.carbon);
  scoop.position.set(0, 0.88, -1.36);
  scoop.rotation.x = 0.08;
  group.add(scoop);
  ownedGeos.push(scoopGeo);

  const intercoolerGeo = new THREE.BoxGeometry(0.94, 0.25, 0.10);
  const intercooler = new THREE.Mesh(intercoolerGeo, mats.chrome);
  intercooler.position.set(0, 0.37, -halfL - 0.005);
  const grilleMeshGeo = new THREE.BoxGeometry(0.98, 0.27, 0.04);
  const grilleMesh = new THREE.Mesh(grilleMeshGeo, mats.grille);
  grilleMesh.position.set(0, 0.37, -halfL - 0.04);
  group.add(intercooler, grilleMesh);
  ownedGeos.push(intercoolerGeo, grilleMeshGeo);

  const wingSideGeo = new THREE.BoxGeometry(0.055, 0.35, 0.30);
  const wsL = new THREE.Mesh(wingSideGeo, mats.paint);
  wsL.position.set(-0.74, 1.07, halfL - 0.24);
  const wsR = new THREE.Mesh(wingSideGeo, mats.paint);
  wsR.position.set(0.74, 1.07, halfL - 0.24);
  const wingBladeGeo = new THREE.BoxGeometry(1.52, 0.052, 0.26);
  const wingBlade = new THREE.Mesh(wingBladeGeo, mats.carbon);
  wingBlade.position.set(0, 1.24, halfL - 0.24);
  wingBlade.castShadow = true;
  group.add(wsL, wsR, wingBlade);
  castShadowMeshes.push(wingBlade);
  ownedGeos.push(wingSideGeo, wingBladeGeo);

  const flapGeo = new THREE.BoxGeometry(0.30, 0.24, 0.036);
  const flapCoords = [
    [-halfW + 0.18, 0.22, -halfWb + 0.42],
    [halfW - 0.18, 0.22, -halfWb + 0.42],
    [-halfW + 0.18, 0.22, halfWb + 0.42],
    [halfW - 0.18, 0.22, halfWb + 0.42],
  ];
  for (let i = 0; i < flapCoords.length; i += 1) {
    const fl = new THREE.Mesh(flapGeo, mats.carbon);
    fl.position.set(flapCoords[i][0], flapCoords[i][1], flapCoords[i][2]);
    group.add(fl);
  }
  ownedGeos.push(flapGeo);

  buildMultiLensHeadlights(group, mats, ownedGeos, {
    x: 0.65, y: 0.68, z: -halfL + 0.10, w: 0.38, h: 0.115, d: 0.095, yaw: 0.16,
  });

  const fogGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.05, 14);
  fogGeo.rotateX(Math.PI * 0.5);
  const fogL = new THREE.Mesh(fogGeo, mats.headlight);
  fogL.position.set(-0.60, 0.39, -halfL - 0.02);
  const fogR = new THREE.Mesh(fogGeo, mats.headlight);
  fogR.position.set(0.60, 0.39, -halfL - 0.02);
  group.add(fogL, fogR);
  ownedGeos.push(fogGeo);

  const tailHousingGeo = new THREE.BoxGeometry(0.48, 0.135, 0.075);
  const tailGeo = new THREE.BoxGeometry(0.42, 0.075, 0.055);
  for (const side of [-1, 1]) {
    const th = new THREE.Mesh(tailHousingGeo, mats.liner);
    th.position.set(side * 0.62, 0.78, halfL - 0.01);
    const tl = new THREE.Mesh(tailGeo, mats.taillight);
    tl.position.set(side * 0.62, 0.78, halfL + 0.016);
    group.add(th, tl);
  }
  ownedGeos.push(tailHousingGeo, tailGeo);

  buildHollowExhaustTips([0.56], 0.30, halfL + 0.03, 0.076, 0.076, 0.22, mats, group, ownedGeos);

  return {
    frontPlatePos: [0, 0.52, -halfL - 0.07],
    rearPlatePos: [0, 0.58, halfL + 0.035],
    exhaustCoords: [0.56],
    exhaustY: 0.30,
    exhaustZ: halfL + 0.17,
  };
}

function buildHighland4x4Body(spec, mats, group, castShadowMeshes, ownedGeos) {
  const halfL = spec.bodyLength * 0.5;
  const halfW = spec.bodyWidth * 0.5;
  const halfWb = spec.wheelBase * 0.5;

  const stations = [
    { z: -halfL,         yBot: 0.38, ySill: 0.48, yMid: 0.76, yBelt: 1.04, yTop: 1.10, wBot: 0.80, wSill: 0.90, wMid: 0.94, wBelt: 0.91, wTop: 0.80, crown: 0.030, crease: 0.0 },
    { z: -halfL + 0.18,  yBot: 0.34, ySill: 0.44, yMid: 0.78, yBelt: 1.10, yTop: 1.16, wBot: 0.88, wSill: 0.97, wMid: 1.01, wBelt: 0.98, wTop: 0.86, crown: 0.034, crease: 0.016 },
    { z: -halfWb - 0.44, yBot: 0.32, ySill: 0.42, yMid: 0.80, yBelt: 1.13, yTop: 1.19, wBot: 0.90, wSill: 0.99, wMid: 1.02, wBelt: 0.99, wTop: 0.87, crown: 0.034, crease: 0.016 },
    { z: -halfWb,        yBot: 0.32, ySill: 0.42, yMid: 0.80, yBelt: 1.14, yTop: 1.19, wBot: 0.90, wSill: 0.99, wMid: 1.02, wBelt: 0.99, wTop: 0.87, crown: 0.034, crease: 0.014 },
    { z: -halfWb + 0.52, yBot: 0.32, ySill: 0.42, yMid: 0.81, yBelt: 1.14, yTop: 1.18, wBot: 0.90, wSill: 0.98, wMid: 1.02, wBelt: 0.98, wTop: 0.88, crown: 0.025, crease: 0.0 },
    { z: 0.28,           yBot: 0.32, ySill: 0.42, yMid: 0.81, yBelt: 1.15, yTop: 1.19, wBot: 0.90, wSill: 0.98, wMid: 1.02, wBelt: 0.98, wTop: 0.88, crown: 0.022, crease: 0.0 },
    { z: halfWb - 0.46,  yBot: 0.32, ySill: 0.42, yMid: 0.81, yBelt: 1.15, yTop: 1.19, wBot: 0.90, wSill: 0.99, wMid: 1.02, wBelt: 0.98, wTop: 0.88, crown: 0.022, crease: 0.0 },
    { z: halfWb,         yBot: 0.33, ySill: 0.43, yMid: 0.82, yBelt: 1.15, yTop: 1.19, wBot: 0.90, wSill: 0.99, wMid: 1.02, wBelt: 0.98, wTop: 0.88, crown: 0.022, crease: 0.0 },
    { z: halfL - 0.14,   yBot: 0.36, ySill: 0.46, yMid: 0.82, yBelt: 1.14, yTop: 1.18, wBot: 0.87, wSill: 0.96, wMid: 0.99, wBelt: 0.96, wTop: 0.85, crown: 0.020, crease: 0.0 },
    { z: halfL,          yBot: 0.40, ySill: 0.50, yMid: 0.80, yBelt: 1.10, yTop: 1.13, wBot: 0.80, wSill: 0.88, wMid: 0.92, wBelt: 0.89, wTop: 0.80, crown: 0.018, crease: 0.0 },
  ];

  const bodyGeo = createSculptedBodyLoft(stations, {
    wheelWells: {
      radius: spec.wheelRadius + 0.088,
      centerY: spec.wheelRadius,
      innerX: spec.trackWidth * 0.5 - spec.tireWidth * 0.58,
      zCenters: [-halfWb, halfWb],
    },
  });
  const lower = new THREE.Mesh(bodyGeo, mats.paint);
  lower.castShadow = true;
  lower.receiveShadow = true;
  group.add(lower);
  castShadowMeshes.push(lower);
  ownedGeos.push(bodyGeo);

  addWheelArchAssemblies(spec, mats.carbon, mats.liner, group, castShadowMeshes, ownedGeos, 0.085);

  buildCabinInterior(spec, mats, group, ownedGeos, {
    floorY: 0.86,
    dashZ: -0.78,
    frontSeatZ: -0.02,
    rearSeatZ: 0.96,
    cabinW: 1.54,
    tubLen: 2.66,
    tubZ: 0.46,
    headY: 1.66,
    hasRearSeats: true,
  });

  const roofGeo = createSculptedRoofPanel({
    stations: [
      { z: -0.52, halfW: 0.82, y: 1.75, crown: 0.036 },
      { z: 0.45,  halfW: 0.82, y: 1.77, crown: 0.038 },
      { z: 1.55,  halfW: 0.81, y: 1.76, crown: 0.036 },
      { z: 2.18,  halfW: 0.79, y: 1.73, crown: 0.032 },
    ],
  });
  const roofMesh = new THREE.Mesh(roofGeo, mats.roofPaint);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);
  castShadowMeshes.push(roofMesh);
  ownedGeos.push(roofGeo);

  const windGeo = createCurvedGlassQuad({
    halfW0: 0.85, halfW1: 0.81,
    y0: 1.18, y1: 1.74,
    z0: -0.94, z1: -0.52,
    camber: 0.034, vBulge: 0.012, zCamberDir: -1,
  });
  const rearGlassGeo = createCurvedGlassQuad({
    halfW0: 0.78, halfW1: 0.83,
    y0: 1.73, y1: 1.17,
    z0: 2.18, z1: 2.28,
    camber: 0.024, vBulge: 0.008, zCamberDir: 1,
  });
  group.add(new THREE.Mesh(windGeo, mats.glass), new THREE.Mesh(rearGlassGeo, mats.glass));
  ownedGeos.push(windGeo, rearGlassGeo);

  for (const side of [-1, 1]) {
    const sideGlassGeo = createCurvedSideWindow(
      side,
      [[-0.52, 1.74], [0.46, 1.75], [1.46, 1.74], [2.16, 1.72]],
      [[-0.90, 1.17], [0.44, 1.18], [1.48, 1.18], [2.24, 1.16]],
      0.805,
      0.895,
      0.020
    );
    group.add(new THREE.Mesh(sideGlassGeo, mats.glass));
    ownedGeos.push(sideGlassGeo);

    addPillarStrut([side * 0.89, 1.17, -0.92], [side * 0.81, 1.74, -0.52], 0.062, 0.075, mats.trim, group, ownedGeos);
    addPillarStrut([side * 0.89, 1.18, 0.24],  [side * 0.81, 1.75, 0.26],  0.056, 0.095, mats.trim, group, ownedGeos);
    addPillarStrut([side * 0.89, 1.18, 1.24],  [side * 0.81, 1.75, 1.26],  0.068, 0.145, mats.paint, group, ownedGeos);
    addPillarStrut([side * 0.87, 1.16, 2.24],  [side * 0.80, 1.73, 2.18],  0.068, 0.115, mats.trim, group, ownedGeos);
  }

  buildWingMirrors(spec, mats.trim, mats, group, ownedGeos, 1.26, -0.78);

  const rackGeo = new THREE.BoxGeometry(1.56, 0.07, 2.38);
  const rack = new THREE.Mesh(rackGeo, mats.carbon);
  rack.position.set(0, 1.84, 0.78);
  rack.castShadow = true;
  group.add(rack);
  castShadowMeshes.push(rack);
  ownedGeos.push(rackGeo);

  const lightBarGeo = new THREE.BoxGeometry(1.12, 0.075, 0.095);
  const lightBar = new THREE.Mesh(lightBarGeo, mats.headlight);
  lightBar.position.set(0, 1.86, -0.44);
  group.add(lightBar);
  ownedGeos.push(lightBarGeo);

  const bullbarGeo = new THREE.BoxGeometry(spec.bodyWidth - 0.16, 0.22, 0.24);
  const bullbar = new THREE.Mesh(bullbarGeo, mats.carbon);
  bullbar.position.set(0, 0.56, -halfL - 0.05);
  group.add(bullbar);
  ownedGeos.push(bullbarGeo);

  const grilleGeo = new THREE.BoxGeometry(1.18, 0.34, 0.09);
  const grille = new THREE.Mesh(grilleGeo, mats.grille);
  grille.position.set(0, 0.90, -halfL - 0.01);
  group.add(grille);
  ownedGeos.push(grilleGeo);

  const spareWheel = createDetailedWheelAssembly({
    radius: 0.39,
    width: 0.26,
    spokes: 5,
    tireStyle: 'knobby',
    rimColor: spec.rimColor,
    caliperColor: spec.caliperColor,
    hasRotor: false,
    side: 'right',
  });
  spareWheel.wheelGroup.rotation.y = Math.PI * 0.5;
  spareWheel.wheelGroup.position.set(0, 1.02, halfL + 0.14);
  group.add(spareWheel.wheelGroup);

  const snorkelGeo = new THREE.CylinderGeometry(0.052, 0.056, 0.94, 10);
  const snorkel = new THREE.Mesh(snorkelGeo, mats.carbon);
  snorkel.position.set(halfW - 0.04, 1.42, -0.78);
  group.add(snorkel);
  ownedGeos.push(snorkelGeo);

  const headBezelGeo = new THREE.BoxGeometry(0.32, 0.26, 0.08);
  const headGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.07, 16);
  headGeo.rotateX(Math.PI * 0.5);
  for (const side of [-1, 1]) {
    const bz = new THREE.Mesh(headBezelGeo, mats.liner);
    bz.position.set(side * 0.72, 0.92, -halfL + 0.02);
    const hl = new THREE.Mesh(headGeo, mats.headlight);
    hl.position.set(side * 0.72, 0.92, -halfL - 0.01);
    group.add(bz, hl);
  }
  ownedGeos.push(headBezelGeo, headGeo);

  const tailHousingGeo = new THREE.BoxGeometry(0.15, 0.38, 0.08);
  const tailGeo = new THREE.BoxGeometry(0.09, 0.30, 0.055);
  for (const side of [-1, 1]) {
    const th = new THREE.Mesh(tailHousingGeo, mats.liner);
    th.position.set(side * 0.80, 0.94, halfL - 0.01);
    const tl = new THREE.Mesh(tailGeo, mats.taillight);
    tl.position.set(side * 0.80, 0.94, halfL + 0.016);
    group.add(th, tl);
  }
  ownedGeos.push(tailHousingGeo, tailGeo);

  buildHollowExhaustTips([-0.62, 0.62], 0.44, halfL + 0.02, 0.062, 0.062, 0.18, mats, group, ownedGeos);

  return {
    frontPlatePos: [0, 0.56, -halfL - 0.18],
    rearPlatePos: [-0.52, 0.62, halfL + 0.025],
    exhaustCoords: [-0.62, 0.62],
    exhaustY: 0.44,
    exhaustZ: halfL + 0.14,
    extraDisposables: [spareWheel],
  };
}

export function createGtVehicle(carId = 'rs6-avant', opts = {}) {
  const spec = getCarSpec(carId);
  const pbr = ensureSharedPbr();
  const isAi = Boolean(opts.isAi);
  const castShadows = opts.castShadows !== undefined ? Boolean(opts.castShadows) : true;
  const includeVolumetrics = opts.includeVolumetrics !== undefined ? Boolean(opts.includeVolumetrics) : !isAi;
  const includeContactAo = opts.includeContactAo !== false;
  const paintHex = opts.colorOverride !== undefined && opts.colorOverride !== null ? opts.colorOverride : spec.paintColor;

  const paintMat = registerManagedPbrMaterial(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: paintHex,
      metalness: spec.bodyStyle === 'offroad' ? 0.34 : 0.60,
      roughness: spec.bodyStyle === 'offroad' ? 0.34 : 0.26,
      clearcoat: 1.0,
      clearcoatRoughness: spec.bodyStyle === 'offroad' ? 0.18 : 0.12,
      envMapIntensity: 0.88,
      normalScale: new THREE.Vector2(0.12, 0.12),
    }),
    { normalScale: 0.12 }
  );

  const roofPaintMat = registerManagedPbrMaterial(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: opts.colorOverride !== undefined && opts.colorOverride !== null && spec.bodyStyle !== 'offroad'
        ? opts.colorOverride
        : spec.roofColor,
      metalness: spec.bodyStyle === 'offroad' ? 0.10 : 0.56,
      roughness: spec.bodyStyle === 'offroad' ? 0.38 : 0.26,
      clearcoat: 1.0,
      clearcoatRoughness: spec.bodyStyle === 'offroad' ? 0.20 : 0.12,
      envMapIntensity: spec.bodyStyle === 'offroad' ? 0.80 : 0.86,
      normalScale: new THREE.Vector2(0.11, 0.11),
    }),
    { normalScale: 0.11 }
  );

  const chromeMat = registerManagedPbrMaterial(
    createPhysicalAutoMaterial({
      kind: 'chrome',
      color: 0xe6ecf2,
      metalness: 0.96,
      roughness: 0.10,
      clearcoat: 0.55,
      envMapIntensity: 1.85,
    }),
    { normalScale: 0.12 }
  );

  const carbonMat = registerManagedPbrMaterial(
    createPhysicalAutoMaterial({
      kind: 'carbon',
      color: 0x363d47,
      metalness: 0.26,
      roughness: 0.38,
      clearcoat: 0.52,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.32,
    }),
    { normalScale: 0.52, toggleMap: true }
  );

  const leatherMat = registerManagedPbrMaterial(
    createPhysicalAutoMaterial({
      kind: 'leather',
      color: 0x1b1b1f,
      roughness: 0.76,
      metalness: 0.04,
      envMapIntensity: 0.55,
    }),
    { normalScale: 0.38 }
  );

  const glassMat = createPhysicalAutoMaterial({
    kind: 'glass',
    color: 0x050910,
    roughness: 0.03,
    metalness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.25,
    ior: 1.52,
    transparent: true,
    opacity: 0.87,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const grilleMat = registerManagedPbrMaterial(
    new THREE.MeshStandardMaterial({
      color: 0x8e959e,
      map: pbr.grille.map,
      normalMap: pbr.grille.normalMap,
      roughnessMap: pbr.grille.roughnessMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      metalness: 0.42,
      roughness: 0.58,
      envMapIntensity: 0.65,
    }),
    { normalScale: 1.1, toggleMap: true }
  );

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x12151a,
    metalness: 0.18,
    roughness: 0.52,
    envMapIntensity: 0.65,
  });

  const linerMat = new THREE.MeshStandardMaterial({
    color: 0x090b0e,
    metalness: 0.04,
    roughness: 0.96,
    envMapIntensity: 0.15,
    side: THREE.DoubleSide,
  });

  const interiorDarkMat = new THREE.MeshStandardMaterial({
    color: 0x121317,
    metalness: 0.06,
    roughness: 0.88,
    envMapIntensity: 0.25,
  });

  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x20262f,
    metalness: 0.78,
    roughness: 0.36,
    envMapIntensity: 1.1,
  });

  const cockpitGlowMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf4faff,
    emissive: 0xdbeeff,
    emissiveIntensity: 1.45,
    roughness: 0.14,
    metalness: 0.12,
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0x9e0c16,
    emissive: 0xdc1424,
    emissiveIntensity: 0.96,
    roughness: 0.18,
    metalness: 0.10,
  });

  const mats = {
    paint: paintMat,
    roofPaint: roofPaintMat,
    chrome: chromeMat,
    carbon: carbonMat,
    leather: leatherMat,
    glass: glassMat,
    grille: grilleMat,
    trim: trimMat,
    liner: linerMat,
    interiorDark: interiorDarkMat,
    darkMetal: darkMetalMat,
    cockpitGlow: cockpitGlowMat,
    headlight: headlightMat,
    taillight: taillightMat,
  };

  const ownedMaterials = [
    paintMat,
    roofPaintMat,
    chromeMat,
    carbonMat,
    leatherMat,
    glassMat,
    grilleMat,
    trimMat,
    linerMat,
    interiorDarkMat,
    darkMetalMat,
    cockpitGlowMat,
    headlightMat,
    taillightMat,
  ];
  const ownedGeos = [];
  const castShadowMeshes = [];

  const root = new THREE.Group();
  root.name = `gt-vehicle-${spec.id}`;
  root.rotation.order = 'YXZ';

  const bodyPivot = new THREE.Group();
  bodyPivot.name = 'body-pivot';
  bodyPivot.rotation.order = 'YXZ';
  root.add(bodyPivot);

  let anchors;
  if (spec.bodyStyle === 'wagon') {
    anchors = buildRs6AvantBody(spec, mats, bodyPivot, castShadowMeshes, ownedGeos);
  } else if (spec.bodyStyle === 'coupe' || spec.bodyStyle === 'supercar') {
    anchors = buildCoupeOrSupercarBody(spec, mats, bodyPivot, castShadowMeshes, ownedGeos);
  } else if (spec.bodyStyle === 'rally') {
    anchors = buildRallyEvoBody(spec, mats, bodyPivot, castShadowMeshes, ownedGeos);
  } else {
    anchors = buildHighland4x4Body(spec, mats, bodyPivot, castShadowMeshes, ownedGeos);
  }
  batchBodyMeshesByMaterial(bodyPivot, castShadowMeshes, ownedGeos);
  const extraDisposables = anchors.extraDisposables || [];

  let currentPlate = String(opts.plate || 'SHIHAB 07').toUpperCase();
  const plateGeo = new THREE.PlaneGeometry(0.56, 0.13);
  ownedGeos.push(plateGeo);

  const frontPlateMat = new THREE.MeshStandardMaterial({
    map: buildSafePlateTexture(currentPlate, false),
    roughness: 0.52,
    metalness: 0.04,
    envMapIntensity: 0.35,
  });
  const rearPlateMat = new THREE.MeshStandardMaterial({
    map: buildSafePlateTexture(currentPlate, true),
    roughness: 0.52,
    metalness: 0.04,
    envMapIntensity: 0.35,
  });
  ownedMaterials.push(frontPlateMat, rearPlateMat);

  const frontPlateMesh = new THREE.Mesh(plateGeo, frontPlateMat);
  frontPlateMesh.position.set(
    anchors.frontPlatePos[0],
    anchors.frontPlatePos[1],
    anchors.frontPlatePos[2]
  );
  frontPlateMesh.rotation.y = Math.PI;
  bodyPivot.add(frontPlateMesh);

  const rearPlateMesh = new THREE.Mesh(plateGeo, rearPlateMat);
  rearPlateMesh.position.set(
    anchors.rearPlatePos[0],
    anchors.rearPlatePos[1],
    anchors.rearPlatePos[2]
  );
  bodyPivot.add(rearPlateMesh);

  const halfWb = spec.wheelBase * 0.5;
  const halfTrack = spec.trackWidth * 0.5;
  const wheelCoords = [
    [-halfTrack, -halfWb, true, true],
    [halfTrack, -halfWb, false, true],
    [-halfTrack, halfWb, true, false],
    [halfTrack, halfWb, false, false],
  ];
  const wheels = [];
  const wheelTireStyle = spec.bodyStyle === 'offroad' ? 'knobby' : 'street';
  const wheelSpokes = spec.bodyStyle === 'rally' ? 6 : 5;

  for (let i = 0; i < 4; i += 1) {
    const [wx, wz, isLeft, isFront] = wheelCoords[i];
    const assembly = createDetailedWheelAssembly({
      radius: spec.wheelRadius,
      width: spec.tireWidth,
      spokes: wheelSpokes,
      tireStyle: wheelTireStyle,
      rimColor: spec.rimColor,
      caliperColor: spec.caliperColor,
      hasRotor: true,
      side: isLeft ? 'left' : 'right',
    });
    assembly.wheelGroup.position.set(wx, spec.wheelRadius, wz);
    assembly.tireMesh.castShadow = castShadows;
    assembly.rimMesh.castShadow = castShadows;
    castShadowMeshes.push(assembly.tireMesh, assembly.rimMesh);
    root.add(assembly.wheelGroup);
    wheels.push({
      assembly,
      steerPivot: assembly.wheelGroup,
      spinPivot: assembly.spinGroup,
      isLeft,
      isFront,
      baseY: spec.wheelRadius,
      radius: spec.wheelRadius,
    });
  }

  let brakeHalos = [];
  if (!isAi && HAS_DOM) {
    const haloL = createEmissiveHalo(0xdc1828, 0.42, 0.22);
    const haloR = createEmissiveHalo(0xdc1828, 0.42, 0.22);
    const haloY = spec.bodyStyle === 'offroad' ? 0.94 : spec.bodyStyle === 'supercar' ? 0.69 : 0.78;
    haloL.position.set(-0.68, haloY, spec.bodyLength * 0.5 + 0.06);
    haloR.position.set(0.68, haloY, spec.bodyLength * 0.5 + 0.06);
    bodyPivot.add(haloL, haloR);
    brakeHalos = [haloL, haloR];
  }

  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  ownedMaterials.push(flameMat);
  const flameGeo = new THREE.ConeGeometry(0.08, 0.52, 8);
  flameGeo.rotateX(Math.PI * 0.5);
  ownedGeos.push(flameGeo);
  const exhaustFlames = [];
  for (let i = 0; i < anchors.exhaustCoords.length; i += 1) {
    const f = new THREE.Mesh(flameGeo, flameMat);
    f.position.set(anchors.exhaustCoords[i], anchors.exhaustY, anchors.exhaustZ);
    f.visible = false;
    bodyPivot.add(f);
    exhaustFlames.push(f);
  }

  let headlightRig = null;
  if (includeVolumetrics) {
    headlightRig = createVolumetricHeadlightRig({
      single: false,
      spacing: spec.headlightSpacing,
      height: spec.headlightY,
      z: -spec.bodyLength * 0.5 + 0.04,
      pitch: -0.046,
      toeIn: 0.024,
      floorOffset: 0.14,
      length: 22.0,
      nearRadius: 0.12,
      farRadius: 2.95,
      color: 0xeef6ff,
      coreColor: 0xffffff,
      spillColor: 0xdbeeff,
      intensity: 0.45,
    });
    bodyPivot.add(headlightRig.group);
  }

  let contactAo = null;
  if (includeContactAo) {
    contactAo = createGroundedContactAo({
      wheels: 4,
      width: spec.bodyWidth + 0.38,
      length: spec.bodyLength + 0.34,
      wheelBase: spec.wheelBase,
      trackWidth: spec.trackWidth,
      tireWidth: spec.tireWidth + 0.24,
      tireLength: spec.wheelRadius * 2.55,
      opacity: 0.88,
      tireOpacity: 0.92,
      groundOffset: 0.036,
    });
    root.add(contactAo.group);
  }

  let wheelSpinAngle = 0;
  let headlightsOn = false;
  let volumetricOn = true;

  function setPlate(nextText) {
    currentPlate = String(nextText || 'SHIHAB 07').toUpperCase().slice(0, 12);
    frontPlateMat.map = buildSafePlateTexture(currentPlate, false);
    rearPlateMat.map = buildSafePlateTexture(currentPlate, true);
    frontPlateMat.needsUpdate = true;
    rearPlateMat.needsUpdate = true;
    return currentPlate;
  }

  function setHeadlights(on, nextVolumetric = volumetricOn) {
    headlightsOn = Boolean(on);
    volumetricOn = Boolean(nextVolumetric);
    headlightMat.emissiveIntensity = headlightsOn ? 2.45 : 1.18;
    if (headlightRig) {
      if (!volumetricOn) {
        headlightRig.setIntensity(0);
      } else {
        headlightRig.setIntensity(headlightsOn ? 0.95 : 0.04);
      }
    }
  }

  function setBrakeLight(amount = 0) {
    const a = Math.max(0, Math.min(1, Number(amount) || 0));
    taillightMat.emissiveIntensity = 0.90 + a * 0.96;
    for (let i = 0; i < brakeHalos.length; i += 1) {
      const h = brakeHalos[i];
      h.material.opacity = 0.08 + a * 0.24;
      const sc = 0.38 + a * 0.26;
      h.scale.set(sc, sc, 1);
    }
  }

  function setBoostFlame(amount = 0, time = 0) {
    const a = Math.max(0, Math.min(1, Number(amount) || 0));
    const active = a > 0.06;
    flameMat.opacity = active ? 0.35 + a * 0.55 : 0;
    const pulse = 0.8 + 0.38 * Math.sin(time * 48);
    for (let i = 0; i < exhaustFlames.length; i += 1) {
      const f = exhaustFlames[i];
      f.visible = active;
      if (active) {
        f.scale.set(0.85 + a * 0.4, 0.85 + a * 0.4, (0.65 + a * 0.95) * pulse);
      }
    }
  }

  function getWheelContactPoints(out) {
    const target = Array.isArray(out) && out.length >= 4
      ? out
      : [
          { x: 0, y: 0, z: 0, front: true, left: true },
          { x: 0, y: 0, z: 0, front: true, left: false },
          { x: 0, y: 0, z: 0, front: false, left: true },
          { x: 0, y: 0, z: 0, front: false, left: false },
        ];
    const yaw = root.rotation.y;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const rx = root.position.x;
    const ry = root.position.y;
    const rz = root.position.z;

    for (let i = 0; i < 4; i += 1) {
      const lx = wheelCoords[i][0];
      const lz = wheelCoords[i][1];
      const pt = target[i];
      pt.x = rx + lx * cosY + lz * sinY;
      pt.y = ry;
      pt.z = rz - lx * sinY + lz * cosY;
      pt.front = wheelCoords[i][3];
      pt.left = wheelCoords[i][2];
    }
    return target;
  }

  function updateVisuals({
    dt = 0.016,
    speed = 0,
    steerAngle = 0,
    heave = 0,
    pitch = 0,
    roll = 0,
    wheelCompressions = null,
    groundY = null,
    brake = 0,
    boost = 0,
    headlights = headlightsOn,
    volumetric = volumetricOn,
    time = 0,
  } = {}) {
    const stepDt = Math.max(0, Math.min(0.08, Number(dt) || 0.016));
    const safeSpeed = Number.isFinite(speed) ? speed : 0;
    const safeSteer = Math.max(-0.62, Math.min(0.62, Number(steerAngle) || 0));
    const safeHeave = Math.max(-0.22, Math.min(0.28, Number(heave) || 0));
    const safePitch = Math.max(-0.22, Math.min(0.22, Number(pitch) || 0));
    const safeRoll = Math.max(-0.24, Math.min(0.24, Number(roll) || 0));

    wheelSpinAngle -= (safeSpeed / Math.max(0.2, spec.wheelRadius)) * stepDt;

    bodyPivot.position.y = safeHeave;
    bodyPivot.rotation.x = safePitch;
    bodyPivot.rotation.z = safeRoll;

    for (let i = 0; i < 4; i += 1) {
      const w = wheels[i];
      const comp = wheelCompressions && Number.isFinite(wheelCompressions[i]) ? wheelCompressions[i] : 0.5;
      const travel = (comp - 0.5) * 0.16;
      w.steerPivot.position.y = spec.wheelRadius + travel;
      w.assembly.setSpin(wheelSpinAngle);
      if (w.isFront) {
        w.steerPivot.rotation.y = -safeSteer;
      }
    }

    if (contactAo) {
      const targetGroundY = Number.isFinite(groundY) ? groundY : root.position.y;
      contactAo.updateGrounded(targetGroundY, 0, 0, -safeSteer);
    }

    setBrakeLight(brake);
    setBoostFlame(boost, time);
    if (headlights !== headlightsOn || volumetric !== volumetricOn) {
      setHeadlights(headlights, volumetric);
    }
  }

  function setContactAoVisible(on) {
    if (contactAo) contactAo.setVisible(on);
  }

  function setShadowCasting(on) {
    const v = Boolean(on);
    for (let i = 0; i < castShadowMeshes.length; i += 1) {
      castShadowMeshes[i].castShadow = v;
    }
  }

  function dispose() {
    if (root.parent) root.parent.remove(root);
    if (headlightRig) headlightRig.dispose();
    if (contactAo) contactAo.dispose();
    for (let i = 0; i < wheels.length; i += 1) {
      wheels[i].assembly.dispose();
    }
    for (let i = 0; i < extraDisposables.length; i += 1) {
      extraDisposables[i].dispose();
    }
    for (let i = 0; i < brakeHalos.length; i += 1) {
      brakeHalos[i].material.dispose();
    }
    for (let i = 0; i < ownedGeos.length; i += 1) {
      ownedGeos[i].dispose();
    }
    for (let i = 0; i < ownedMaterials.length; i += 1) {
      managedMaterials.delete(ownedMaterials[i]);
      ownedMaterials[i].dispose();
    }
  }

  setHeadlights(false, includeVolumetrics);

  return {
    id: spec.id,
    spec,
    root,
    bodyPivot,
    wheels,
    contactAo,
    headlightRig,
    get plateText() {
      return currentPlate;
    },
    get shadowCasterCount() {
      return castShadowMeshes.length;
    },
    setPlate,
    setHeadlights,
    setBrakeLight,
    setBoostFlame,
    getWheelContactPoints,
    updateVisuals,
    setContactAoVisible,
    setShadowCasting,
    setPbrEnabled: setSharedCarPbrEnabled,
    dispose,
  };
}
