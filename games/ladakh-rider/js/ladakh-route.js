import {
  THREE,
  PerlinNoise2D,
  SplineRoad,
  createGaussianSobelPBR,
  createBotanicalFoliageFactory,
  createRoadsideUndergrowthAssets,
  createPhotorealRoadPBR,
  createBiomeSplatTerrain,
} from '../../../js/three-realism-suite.js';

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

function mergeGeos(geos, disposeInputs = true) {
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

export const ROAD_WIDTH = 11.4;
export const ASPHALT_HALF_WIDTH = 4.55;
export const SHOULDER_HALF_WIDTH = 6.35;

const RAW_LADAKH_WAYPOINTS = [
  [0, 4.0, 0],
  [0, 4.5, -120],
  [16, 5.4, -250],
  [62, 7.2, -370],
  [136, 9.6, -475],
  [240, 12.2, -555],
  [365, 14.2, -595],
  [495, 15.0, -595],
  [625, 15.2, -572],
  [750, 15.2, -528],
  [855, 15.8, -450],
  [930, 17.5, -340],
  [962, 19.6, -210],
  [948, 21.8, -75],
  [892, 23.8, 52],
  [808, 25.0, 165],
  [705, 25.6, 268],
  [585, 26.2, 355],
  [452, 26.8, 425],
  [310, 27.6, 468],
  [165, 29.8, 478],
  [22, 33.4, 452],
  [-110, 37.8, 396],
  [-215, 42.0, 308],
  [-278, 43.2, 190],
  [-276, 36.5, 58],
  [-218, 24.0, -45],
  [-120, 12.5, -72],
  [-45, 6.2, -26],
];

function buildScaledLadakhSpline() {
  const probe = new SplineRoad({
    points: RAW_LADAKH_WAYPOINTS,
    closed: true,
    width: ROAD_WIDTH,
    lutSamplesPerSeg: 32,
  });
  const rawLen = probe._totalLength;
  const targetLen = 3800.0;
  const scaleXZ = targetLen / Math.max(200, rawLen);
  const scaledPts = RAW_LADAKH_WAYPOINTS.map(([x, y, z]) => [x * scaleXZ, y, z * scaleXZ]);
  const road = new SplineRoad({
    points: scaledPts,
    closed: true,
    width: ROAD_WIDTH,
    lutSamplesPerSeg: 44,
  });
  return { road, totalLength: road._totalLength };
}

const BOOT_SPLINE = buildScaledLadakhSpline();
export const TRACK_LENGTH = Number(BOOT_SPLINE.totalLength.toFixed(2));

export const SECTORS = Object.freeze([
  Object.freeze({
    id: 'solang',
    name: 'SOLANG VALLEY',
    shortName: 'Solang Valley',
    startS: 0,
    endS: 750,
    spawnS: 20,
    altStart: 2052,
    altEnd: 2920,
    tempStart: 18,
    tempEnd: 12,
    landmarkId: 'solang-petrol',
    landmarkS: 320,
    landmarkTitle: 'SOLANG VALLEY · MHS PETROL',
    landmarkSub: '▲ 2,380 m · Deodar Valley Refuel Bay',
  }),
  Object.freeze({
    id: 'atal-tunnel',
    name: 'ATAL TUNNEL',
    shortName: 'Atal Tunnel',
    startS: 750,
    endS: 1450,
    spawnS: 775,
    tunnelStartS: 825,
    tunnelEndS: 1380,
    altStart: 3060,
    altEnd: 3060,
    tempStart: 11,
    tempEnd: 10,
    landmarkId: 'atal-tunnel',
    landmarkS: 830,
    landmarkTitle: 'ATAL TUNNEL · 3,060 M',
    landmarkSub: '▲ 3,060 m · World’s Longest High-Altitude Tunnel',
  }),
  Object.freeze({
    id: 'keylong',
    name: 'KEYLONG & NALLAH',
    shortName: 'Keylong',
    startS: 1450,
    endS: 2250,
    spawnS: 1475,
    waterStartS: 1990,
    waterEndS: 2115,
    altStart: 3055,
    altEnd: 3517,
    tempStart: 10,
    tempEnd: 6,
    landmarkId: 'glacier-nallah',
    landmarkS: 2045,
    landmarkTitle: 'KEYLONG GLACIER NALLAH',
    landmarkSub: '▲ 3,517 m · Glacial Snowmelt Crossing',
  }),
  Object.freeze({
    id: 'pangong',
    name: 'PANGONG LAKE',
    shortName: 'Pangong Lake',
    startS: 2250,
    endS: 3050,
    spawnS: 2275,
    lakeS: 2665,
    altStart: 3768,
    altEnd: 4224,
    tempStart: 5,
    tempEnd: 2,
    landmarkId: 'pangong-lake',
    landmarkS: 2665,
    landmarkTitle: 'PANGONG TSO BLUE LAKE',
    landmarkSub: '▲ 4,224 m · Sapphire Himalayan High-Altitude Lake',
  }),
  Object.freeze({
    id: 'khardung-la',
    name: 'KHARDUNG LA',
    shortName: 'Khardung La',
    startS: 3050,
    endS: 3800,
    spawnS: 3080,
    summitS: 3560,
    altStart: 4380,
    altEnd: 5331,
    tempStart: 1,
    tempEnd: -2,
    landmarkId: 'khardung-la',
    landmarkS: 3560,
    landmarkTitle: 'KHARDUNG LA · 5,331 M',
    landmarkSub: '▲ 5,331 m · Top of the World Expedition Summit',
  }),
]);

export const SECTOR_BY_ID = Object.freeze(
  SECTORS.reduce((acc, sec) => {
    acc[sec.id] = sec;
    return acc;
  }, {})
);

export const LANDMARKS = Object.freeze(
  SECTORS.map((sec) =>
    Object.freeze({
      id: sec.landmarkId,
      sectorId: sec.id,
      s: sec.landmarkS,
      title: sec.landmarkTitle,
      sub: sec.landmarkSub,
      kicker: 'LANDMARK DISCOVERED',
      altM: sec.altEnd,
    })
  )
);

export const PETROL_STATIONS = Object.freeze([
  Object.freeze({
    id: 'solang-mhs-petrol',
    name: 'MHS PETROL · SOLANG VALLEY',
    s: 320,
    signS: 205,
    side: 1,
    lat: 7.4,
    triggerHalfLen: 26,
  }),
  Object.freeze({
    id: 'keylong-mhs-petrol',
    name: 'MHS PETROL · KEYLONG BAZAAR',
    s: 1765,
    signS: 1650,
    side: 1,
    lat: 7.4,
    triggerHalfLen: 26,
  }),
]);

function createSignCanvasTexture({
  width = 512,
  height = 256,
  bgTop = '#facc15',
  bgBottom = '#eab308',
  border = '#1e293b',
  title = 'MANALI – LEH',
  sub = 'BRO · HIMANK',
  foot = '',
  titleColor = '#0f172a',
  subColor = '#1e293b',
  accentBar = null,
}) {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([220, 180, 40, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0, bgTop);
  g.addColorStop(1, bgBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);

  if (accentBar) {
    ctx.fillStyle = accentBar;
    ctx.fillRect(0, 0, width, height * 0.22);
  }

  ctx.strokeStyle = border;
  ctx.lineWidth = Math.max(6, Math.round(height * 0.04));
  ctx.strokeRect(10, 10, width - 20, height - 20);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = titleColor;
  ctx.font = `900 ${Math.round(height * 0.24)}px "Bahnschrift", "Segoe UI", sans-serif`;
  ctx.fillText(title, width * 0.5, foot ? height * 0.36 : height * 0.44);

  if (sub) {
    ctx.fillStyle = subColor;
    ctx.font = `800 ${Math.round(height * 0.14)}px "Bahnschrift", "Segoe UI", sans-serif`;
    ctx.fillText(sub, width * 0.5, foot ? height * 0.64 : height * 0.74);
  }
  if (foot) {
    ctx.fillStyle = titleColor;
    ctx.font = `800 ${Math.round(height * 0.11)}px "Bahnschrift", "Segoe UI", sans-serif`;
    ctx.fillText(foot, width * 0.5, height * 0.84);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 6;
  tex.needsUpdate = true;
  return tex;
}

function createTunnelChevronTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([220, 180, 32, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#111827';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x + 48, 0);
    ctx.lineTo(x + 24, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(55, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPrayerFlagStripTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([240, 80, 60, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 96);

  ctx.fillStyle = '#1f2937';
  ctx.fillRect(0, 6, 512, 4);

  const colors = ['#1d4ed8', '#f8fafc', '#dc2626', '#15803d', '#eab308'];
  const count = 15;
  const step = 512 / count;
  for (let i = 0; i < count; i += 1) {
    const col = colors[i % colors.length];
    const x = i * step + 3;
    const w = step - 6;
    ctx.fillStyle = col;
    ctx.fillRect(x, 10, w, 74);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.34)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 3, 14, w - 6, 66);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
    for (let r = 0; r < 5; r += 1) {
      ctx.fillRect(x + 6, 22 + r * 11, w - 12, 2.5);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createContactAoCircleTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([10, 12, 14, 175]), 1, 1, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s * 0.5, s * 0.5, 4, s * 0.5, s * 0.5, s * 0.49);
  g.addColorStop(0, 'rgba(5, 8, 12, 0.74)');
  g.addColorStop(0.6, 'rgba(6, 10, 14, 0.36)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createHimalayanMassifRingGeometry(terCx, terCz, roadSamples, noise, rand) {
  const massifParts = [];
  const peakCount = 26;

  function minDistToRoad(wx, wz) {
    let bestD2 = Infinity;
    for (let i = 0; i < roadSamples.length; i += 6) {
      const sp = roadSamples[i];
      const dx = wx - sp.x;
      const dz = wz - sp.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) bestD2 = d2;
    }
    return Math.sqrt(bestD2);
  }

  for (let i = 0; i < peakCount; i += 1) {
    const ang = (i / peakCount) * TAU + (rand() - 0.5) * 0.05;
    const rad = 820 + rand() * 195;
    const px = terCx + Math.cos(ang) * rad;
    const pz = terCz + Math.sin(ang) * rad;
    const radius = 265 + rand() * 115;
    const peakHeight = 148 + rand() * 135;
    const yaw = ang + Math.PI * 0.5 + (rand() - 0.5) * 0.28;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const seedOff = i * 37.1 + 19.7;

    const segs = 28;
    const spanX = radius * 2.75;
    const spanZ = radius * 1.5;
    const g = new THREE.PlaneGeometry(spanX, spanZ, segs, segs);
    g.rotateX(-Math.PI * 0.5);
    const pos = g.attributes.position;

    const crestNodes = [
      { x: -radius * 0.90, z: (rand() - 0.5) * radius * 0.20, h: peakHeight * (0.48 + rand() * 0.24) },
      { x: -radius * 0.45, z: (rand() - 0.5) * radius * 0.18, h: peakHeight * (0.82 + rand() * 0.22) },
      { x: -radius * 0.08, z: (rand() - 0.5) * radius * 0.16, h: peakHeight * (0.68 + rand() * 0.20) },
      { x: radius * 0.24, z: (rand() - 0.5) * radius * 0.18, h: peakHeight * (0.98 + rand() * 0.14) },
      { x: radius * 0.60, z: (rand() - 0.5) * radius * 0.20, h: peakHeight * (0.70 + rand() * 0.26) },
      { x: radius * 0.92, z: (rand() - 0.5) * radius * 0.22, h: peakHeight * (0.42 + rand() * 0.22) },
    ];

    for (let k = 0; k < pos.count; k += 1) {
      const lx = pos.getX(k);
      const lz = pos.getZ(k);
      const rx = lx * cosY - lz * sinY;
      const rz = lx * sinY + lz * cosY;
      const wx = px + rx;
      const wz = pz + rz;

      let crestZ = 0;
      let crestH = 0;
      for (let c = 0; c < crestNodes.length - 1; c += 1) {
        const a = crestNodes[c];
        const b = crestNodes[c + 1];
        if (lx >= a.x && lx <= b.x) {
          const t = clamp((lx - a.x) / Math.max(1, b.x - a.x), 0, 1);
          const sag = Math.sin(t * Math.PI) * 0.14;
          crestZ = a.z + (b.z - a.z) * t;
          crestH = (a.h + (b.h - a.h) * t) * (1 - sag);
          break;
        }
      }
      if (lx < crestNodes[0].x) {
        const fall = clamp(1 - (crestNodes[0].x - lx) / (radius * 0.48), 0, 1);
        crestZ = crestNodes[0].z;
        crestH = crestNodes[0].h * fall * fall;
      } else if (lx > crestNodes[crestNodes.length - 1].x) {
        const last = crestNodes[crestNodes.length - 1];
        const fall = clamp(1 - (lx - last.x) / (radius * 0.48), 0, 1);
        crestZ = last.z;
        crestH = last.h * fall * fall;
      }

      const dzCrest = lz - crestZ;
      const asymWidth = dzCrest >= 0 ? radius * 0.56 : radius * 0.42;
      const across = clamp(1 - Math.abs(dzCrest) / asymWidth, 0, 1);
      const env = crestH * Math.pow(across, 1.32);

      const warpX = noise.fbm2D(wx * 0.0036 + seedOff, wz * 0.0036, 2, 2.0, 0.5) * 52;
      const warpZ = noise.fbm2D(wx * 0.0036, wz * 0.0036 - seedOff, 2, 2.0, 0.5) * 52;
      const ridgeA = noise.ridge2D((wx + warpX) * 0.0068 + seedOff, (wz + warpZ) * 0.0068 - seedOff, 4, 2.15, 0.54);
      const ridgeB = noise.ridge2D(wx * 0.018 - seedOff, wz * 0.018 + seedOff * 0.6, 3, 2.1, 0.52);
      const sawtooth = Math.pow(clamp(ridgeA, 0, 1), 1.38);

      const cragFactor = 0.46 + sawtooth * 0.68 + (ridgeB - 0.5) * 0.36;
      const borderX = Math.abs(lx) / (spanX * 0.5);
      const borderZ = Math.abs(lz) / (spanZ * 0.5);
      const skirtFade = 1 - smoothstep(0.74, 1.0, Math.max(borderX, borderZ));
      const roadClear = smoothstep(125.0, 265.0, minDistToRoad(wx, wz));
      const wy = env * clamp(cragFactor, 0.28, 1.42) * skirtFade * roadClear - 20.0 - (1 - skirtFade * roadClear) * 18.0;
      pos.setXYZ(k, wx, wy, wz);
    }

    g.computeVertexNormals();
    massifParts.push(g);
  }
  return mergeGeos(massifParts, true);
}

function buildVolumetricShaftsMesh(road, sunDir) {
  const sDir =
    sunDir && sunDir.isVector3
      ? sunDir.clone().normalize()
      : new THREE.Vector3(-0.39, 0.59, -0.71).normalize();

  const outdoorS = [160, 440, 660, 1520, 1890, 2380, 2760, 3260, 3540];
  const tunnelS = [];
  for (let s = 855; s <= 1350; s += 55) tunnelS.push(s);

  const positions = [];
  const uvs = [];
  const colors = [];
  const phases = [];
  const indices = [];

  const up = new THREE.Vector3(0, 1, 0);
  const rayAxis = sDir.clone().negate().normalize();
  const sideAxis = new THREE.Vector3().crossVectors(rayAxis, up);
  if (sideAxis.lengthSq() < 1e-4) sideAxis.set(1, 0, 0);
  sideAxis.normalize();
  const crossAxis = new THREE.Vector3().crossVectors(rayAxis, sideAxis).normalize();

  const sp = {};
  let vBase = 0;

  for (let i = 0; i < outdoorS.length; i += 1) {
    road.sampleAt(outdoorS[i], sp);
    const sideOff = (i % 2 === 0 ? -1 : 1) * 5.0;
    const cx = sp.x + sp.rx * sideOff;
    const cy = sp.y + 15.0;
    const cz = sp.z + sp.rz * sideOff;
    const hw = 5.2;
    const hl = 24.0;

    for (let card = 0; card < 2; card += 1) {
      const lateral = card === 0 ? sideAxis : crossAxis;
      const corners = [
        [-1, -1, 0, 0],
        [1, -1, 1, 0],
        [1, 1, 1, 1],
        [-1, 1, 0, 1],
      ];
      for (let c = 0; c < 4; c += 1) {
        const [sx, sy, u, v] = corners[c];
        positions.push(
          cx + lateral.x * sx * hw + rayAxis.x * sy * hl,
          cy + lateral.y * sx * hw + rayAxis.y * sy * hl,
          cz + lateral.z * sx * hw + rayAxis.z * sy * hl
        );
        uvs.push(u, v);
        colors.push(0.86, 0.93, 1.0);
        phases.push(i * 1.13 + card * 0.7);
      }
      indices.push(vBase, vBase + 1, vBase + 2, vBase, vBase + 2, vBase + 3);
      vBase += 4;
    }
  }

  for (let i = 0; i < tunnelS.length; i += 1) {
    road.sampleAt(tunnelS[i], sp);
    const cx = sp.x;
    const cy = sp.y + 3.8;
    const cz = sp.z;
    const hw = 3.2;
    const hl = 3.8;
    for (let card = 0; card < 2; card += 1) {
      const lx = card === 0 ? sp.rx : sp.tx;
      const lz = card === 0 ? sp.rz : sp.tz;
      const corners = [
        [-1, -1, 0, 0],
        [1, -1, 1, 0],
        [1, 1, 1, 1],
        [-1, 1, 0, 1],
      ];
      for (let c = 0; c < 4; c += 1) {
        const [sx, sy, u, v] = corners[c];
        const taper = sy > 0 ? 0.35 : 1.15;
        positions.push(cx + lx * sx * hw * taper, cy + sy * hl, cz + lz * sx * hw * taper);
        uvs.push(u, v);
        colors.push(1.0, 0.76, 0.38);
        phases.push(i * 0.9 + card * 0.5);
      }
      indices.push(vBase, vBase + 1, vBase + 2, vBase, vBase + 2, vBase + 3);
      vBase += 4;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
  geo.setIndex(indices);

  const uniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0.14 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      attribute float aPhase;
      attribute vec3 color;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vPhase;
      void main() {
        vUv = uv;
        vColor = color;
        vPhase = aPhase;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vPhase;
      void main() {
        float edgeX = sin(clamp(vUv.x, 0.0, 1.0) * 3.14159265);
        float edgeY = smoothstep(0.0, 0.32, vUv.y) * (1.0 - smoothstep(0.70, 1.0, vUv.y));
        float shimmer = 0.84 + 0.16 * sin(uTime * 0.9 + vPhase);
        float alpha = edgeX * edgeX * edgeY * uOpacity * shimmer;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(vColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'ladakh-volumetric-shafts';
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return {
    mesh,
    geo,
    mat,
    uniforms,
    count: outdoorS.length + tunnelS.length,
  };
}

function buildAtalTunnelMesh(road, startS, endS) {
  const segs = 92;
  const archSteps = 14;
  const halfW = 6.75;
  const wallH = 3.1;
  const archR = 6.75;

  const profile = [];
  profile.push({ lat: -halfW, y: -0.4 });
  profile.push({ lat: -halfW, y: wallH });
  for (let a = 1; a < archSteps; a += 1) {
    const theta = Math.PI - (a / archSteps) * Math.PI;
    profile.push({
      lat: Math.cos(theta) * archR,
      y: wallH + Math.sin(theta) * 4.85,
    });
  }
  profile.push({ lat: halfW, y: wallH });
  profile.push({ lat: halfW, y: -0.4 });

  const pCount = profile.length;
  const positions = [];
  const uvs = [];
  const indices = [];
  const sp = {};

  for (let i = 0; i <= segs; i += 1) {
    const s = lerp(startS, endS, i / segs);
    road.sampleAt(s, sp);
    const vCoord = (i / segs) * 42;
    for (let p = 0; p < pCount; p += 1) {
      const pt = profile[p];
      positions.push(sp.x + sp.rx * pt.lat, sp.y + pt.y, sp.z + sp.rz * pt.lat);
      uvs.push(p / (pCount - 1), vCoord);
    }
  }

  for (let i = 0; i < segs; i += 1) {
    const r0 = i * pCount;
    const r1 = (i + 1) * pCount;
    for (let p = 0; p < pCount - 1; p += 1) {
      indices.push(r0 + p, r1 + p, r0 + p + 1);
      indices.push(r0 + p + 1, r1 + p, r1 + p + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildTunnelStripeRibbon(road, startS, endS) {
  const segs = 84;
  const positions = [];
  const uvs = [];
  const indices = [];
  const sp = {};
  let base = 0;

  for (const side of [-1, 1]) {
    const lat = side * 6.52;
    for (let i = 0; i <= segs; i += 1) {
      const s = lerp(startS, endS, i / segs);
      road.sampleAt(s, sp);
      const u = i / segs;
      positions.push(sp.x + sp.rx * lat, sp.y + 0.12, sp.z + sp.rz * lat);
      positions.push(sp.x + sp.rx * lat, sp.y + 1.05, sp.z + sp.rz * lat);
      uvs.push(u, 0, u, 1);
    }
    for (let i = 0; i < segs; i += 1) {
      const a = base + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      if (side < 0) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
    base += (segs + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildCrystallineSnowPBR() {
  return createGaussianSobelPBR({
    size: 256,
    repeatX: 4,
    repeatY: 4,
    anisotropy: 6,
    smoothPasses: 2,
    normalStrength: 0.78,
    seed: 4057,
    draw(ctx, w, h, helpers) {
      const { height, roughness, tileFbm, clamp: cl } = helpers;
      const img = HAS_DOM ? ctx.createImageData(w, h) : null;
      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const row = y * w;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const idx = row + x;
          const drift = tileFbm(u * 1.4, v * 0.75, 8, 5, 3, 4059);
          const grain = tileFbm(u, v, 28, 28, 2, 4061);
          const sparkle = tileFbm(u, v, 44, 44, 2, 4063);
          const hVal = cl(0.45 + (drift - 0.5) * 0.42 + (grain - 0.5) * 0.14, 0, 1);
          height[idx] = hVal;
          roughness[idx] = cl(0.91 - (sparkle > 0.78 ? 0.10 : 0) + (0.5 - drift) * 0.06, 0.80, 0.96);
          if (img) {
            const o = idx * 4;
            const shade = 0.89 + (drift - 0.5) * 0.14 + (grain - 0.5) * 0.05;
            img.data[o] = cl(Math.round(218 * shade), 186, 236);
            img.data[o + 1] = cl(Math.round(228 * shade), 198, 242);
            img.data[o + 2] = cl(Math.round(240 * shade), 212, 248);
            img.data[o + 3] = 255;
          }
        }
      }
      if (img) ctx.putImageData(img, 0, 0);
    },
  });
}

function buildSnowdriftBermRibbon(road, startS, endS, noise) {
  const segs = 110;
  const profile = [
    { latOff: -0.35, yScale: 0.0, yBase: -0.16, u: 0.0 },
    { latOff: 0.75, yScale: 0.55, yBase: 0.06, u: 0.22 },
    { latOff: 2.15, yScale: 1.0, yBase: 0.24, u: 0.50 },
    { latOff: 4.10, yScale: 0.88, yBase: 0.10, u: 0.76 },
    { latOff: 7.40, yScale: 0.18, yBase: -1.45, u: 1.0 },
  ];
  const cols = profile.length;
  const positions = [];
  const uvs = [];
  const indices = [];
  const sp = {};
  let base = 0;

  for (const side of [-1, 1]) {
    for (let i = 0; i <= segs; i += 1) {
      const t = i / segs;
      const s = lerp(startS, endS, t);
      road.sampleAt(s, sp);
      const env = smoothstep(0.0, 0.22, t) * (1 - smoothstep(0.84, 1.0, t));
      const wave = 0.72 + 0.52 * noise.fbm2D(s * 0.028, side * 3.7, 3, 2.0, 0.5);
      const driftH = env * (0.95 + wave * 0.95);
      const vCoord = t * 28;
      for (let c = 0; c < cols; c += 1) {
        const pr = profile[c];
        const lat = side * (SHOULDER_HALF_WIDTH + pr.latOff);
        const wx = sp.x + sp.rx * lat;
        const wz = sp.z + sp.rz * lat;
        const wy = sp.y + pr.yBase + driftH * pr.yScale;
        positions.push(wx, wy, wz);
        uvs.push(pr.u, vCoord);
      }
    }
    for (let i = 0; i < segs; i += 1) {
      const r0 = base + i * cols;
      const r1 = base + (i + 1) * cols;
      for (let c = 0; c < cols - 1; c += 1) {
        if (side > 0) {
          indices.push(r0 + c, r0 + c + 1, r1 + c);
          indices.push(r0 + c + 1, r1 + c + 1, r1 + c);
        } else {
          indices.push(r0 + c, r1 + c, r0 + c + 1);
          indices.push(r0 + c + 1, r1 + c, r1 + c + 1);
        }
      }
    }
    base += (segs + 1) * cols;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildPangongLakeRibbonGeometry(road, startS, endS, waterY) {
  const segs = 72;
  const cols = 6;
  const latStops = [-10.5, -24.0, -56.0, -110.0, -172.0, -240.0];
  const positions = [];
  const uvs = [];
  const indices = [];
  const sp = {};

  for (let i = 0; i <= segs; i += 1) {
    const t = i / segs;
    const s = lerp(startS, endS, t);
    road.sampleAt(s, sp);
    const endTaper = smoothstep(0.0, 0.14, t) * (1 - smoothstep(0.86, 1.0, t));
    const shorePush = lerp(-26.0, 0.0, endTaper);
    for (let c = 0; c < cols; c += 1) {
      const lat = latStops[c] + shorePush * (1 - c / (cols - 1));
      positions.push(sp.x + sp.rx * lat, waterY, sp.z + sp.rz * lat);
      uvs.push(c / (cols - 1), t);
    }
  }
  for (let i = 0; i < segs; i += 1) {
    const r0 = i * cols;
    const r1 = (i + 1) * cols;
    for (let c = 0; c < cols - 1; c += 1) {
      indices.push(r0 + c, r1 + c, r0 + c + 1);
      indices.push(r0 + c + 1, r1 + c, r1 + c + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createPangongWaterMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uReflectTex: { value: new THREE.DataTexture(new Uint8Array([14, 72, 132, 255]), 1, 1, THREE.RGBAFormat) },
      uReflectMatrix: { value: new THREE.Matrix4() },
      uRealPlanar: { value: 0.0 },
      uShallowColor: { value: new THREE.Color(0x06b6d4) },
      uMidColor: { value: new THREE.Color(0x0277bd) },
      uDeepColor: { value: new THREE.Color(0x073b82) },
      uSkyHorizon: { value: new THREE.Color(0x6ec3f0) },
      uSkyZenith: { value: new THREE.Color(0x0b3a88) },
    },
    vertexShader: `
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
    fragmentShader: `
      uniform float uTime;
      uniform sampler2D uReflectTex;
      uniform float uRealPlanar;
      uniform vec3 uShallowColor;
      uniform vec3 uMidColor;
      uniform vec3 uDeepColor;
      uniform vec3 uSkyHorizon;
      uniform vec3 uSkyZenith;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec4 vReflectCoord;
      void main() {
        vec2 p = vWorldPos.xz;
        float w1 = sin(p.x * 0.42 + uTime * 1.45 + cos(p.y * 0.34 - uTime * 1.05) * 0.9);
        float w2 = cos(p.y * 0.58 - uTime * 1.65 + sin(p.x * 0.46 + uTime * 1.2) * 0.8);
        float micro = sin(p.x * 1.7 + p.y * 1.3 + uTime * 2.4) * 0.35;
        vec2 ripple = vec2(w1 + micro, w2 - micro) * 0.011;

        vec3 N = normalize(vec3(-ripple.x * 7.5, 1.0, -ripple.y * 7.5));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = clamp(0.14 + 0.56 * pow(max(0.0001, 1.0 - ndv), 2.8), 0.14, 0.64);

        float shoreT = clamp(vUv.x, 0.0, 1.0);
        vec3 bodyCol = mix(uShallowColor, uMidColor, smoothstep(0.02, 0.28, shoreT));
        bodyCol = mix(bodyCol, uDeepColor, smoothstep(0.24, 0.85, shoreT));
        float waveSparkle = smoothstep(0.65, 1.0, (w1 * 0.5 + w2 * 0.5) * 0.5 + 0.5) * 0.12;
        bodyCol += vec3(0.08, 0.26, 0.34) * waveSparkle;

        vec3 R = reflect(-V, N);
        vec3 skyFallback = mix(uSkyHorizon, uSkyZenith, smoothstep(-0.04, 0.52, R.y));
        vec3 reflCol = skyFallback;
        if (uRealPlanar > 0.5) {
          float invW = 1.0 / max(0.0001, vReflectCoord.w);
          vec2 projUv = clamp(vReflectCoord.xy * invW + ripple, vec2(0.002), vec2(0.998));
          vec3 realSample = texture2D(uReflectTex, projUv).rgb;
          vec3 tintedRefl = mix(realSample, mix(uMidColor, realSample, 0.72), 0.25);
          reflCol = mix(skyFallback, tintedRefl, 0.88);
        }

        float foam = (1.0 - smoothstep(0.0, 0.045, shoreT)) * (0.42 + 0.32 * sin(p.y * 0.8 + uTime * 2.1));
        vec3 col = mix(bodyCol, reflCol, fresnel * 0.78);
        col = mix(col, vec3(0.76, 0.90, 0.96), clamp(foam, 0.0, 0.55));
        float endAlpha = smoothstep(0.0, 0.06, vUv.y) * (1.0 - smoothstep(0.94, 1.0, vUv.y));
        float shoreAlpha = smoothstep(0.0, 0.018, shoreT);
        gl_FragColor = vec4(col, clamp(0.96 * endAlpha * shoreAlpha, 0.0, 0.98));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: true,
  });
}

function buildAtalPortalHeadwallGeometry() {
  const outer = new THREE.Shape();
  outer.moveTo(-14.2, -6.5);
  outer.lineTo(14.2, -6.5);
  outer.lineTo(14.2, 12.6);
  outer.lineTo(-14.2, 12.6);
  outer.closePath();

  const archHole = new THREE.Path();
  const halfW = 6.62;
  const wallH = 3.1;
  archHole.moveTo(-halfW, -6.5);
  archHole.lineTo(-halfW, wallH);
  const steps = 20;
  for (let i = 1; i < steps; i += 1) {
    const theta = Math.PI - (i / steps) * Math.PI;
    archHole.lineTo(Math.cos(theta) * halfW, wallH + Math.sin(theta) * 4.82);
  }
  archHole.lineTo(halfW, wallH);
  archHole.lineTo(halfW, -6.5);
  archHole.closePath();
  outer.holes.push(archHole);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: 4.2,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -2.1);
  geo.computeVertexNormals();
  return geo;
}

export function createLadakhRoute(opts = {}) {
  const { road, totalLength } = buildScaledLadakhSpline();
  const noise = new PerlinNoise2D(4007);
  const rand = mulberry32(4009);
  const sunDir = opts.sunDir || new THREE.Vector3(-0.39, 0.59, -0.71).normalize();

  const group = new THREE.Group();
  group.name = 'ladakh-himalayan-route';

  const ownedGeometries = [];
  const ownedMaterials = [];
  const ownedTextures = [];
  const pbrTrackedMats = [];
  const shadowCasterMeshes = [];
  const prayerWheelInstances = [];
  let noiseEnabled = true;

  const regGeo = (g) => {
    ownedGeometries.push(g);
    return g;
  };
  const regMat = (m, pbrSet = null) => {
    ownedMaterials.push(m);
    if (pbrSet) {
      m.userData._pbrMaps = pbrSet;
      pbrTrackedMats.push(m);
    }
    return m;
  };

  const roadPbr = createPhotorealRoadPBR('alpine-asphalt', {
    size: 512,
    repeatX: 1,
    repeatY: 1,
    anisotropy: 8,
    markings: true,
    seed: 4040,
  });
  const concretePbr = createGaussianSobelPBR({
    preset: 'sandstone',
    size: 256,
    repeatX: 4,
    repeatY: 2,
    color: 0x8e959c,
    seed: 4043,
  });
  const woodPbr = createGaussianSobelPBR({
    preset: 'wood-counter',
    size: 256,
    repeatX: 2,
    repeatY: 1,
    seed: 4049,
  });
  const steelPbr = createGaussianSobelPBR({
    preset: 'chrome-metal',
    color: 0xaab4be,
    size: 256,
    repeatX: 3,
    repeatY: 1,
    seed: 4051,
  });
  const snowPbr = buildCrystallineSnowPBR();

  const foliageFactory = createBotanicalFoliageFactory({
    size: 512,
    anisotropy: 4,
    windStrength: 0.19,
  });
  const pineSpecA = foliageFactory.buildTreeSpec('alpine-pine', { seed: 4011 });
  const pineSpecB = foliageFactory.buildTreeSpec('alpine-pine', { seed: 4027 });
  const pineBarkPbr = foliageFactory.getBarkPBR('pine-bark');
  const pineFoliagePbr = foliageFactory.getFoliagePBR('alpine-pine');

  const undergrowth = createRoadsideUndergrowthAssets('ladakh-pass', {
    size: 512,
    anisotropy: 4,
    sharedWindUniforms: foliageFactory.windUniforms,
    windStrength: 0.24,
  });

  const pbrSets = [roadPbr, concretePbr, woodPbr, steelPbr, snowPbr, pineBarkPbr, pineFoliagePbr];

  function wrapS(s) {
    const r = s % totalLength;
    return r < 0 ? r + totalLength : r;
  }

  function signedDeltaS(targetS, fromS) {
    let d = wrapS(targetS) - wrapS(fromS);
    if (d > totalLength * 0.5) d -= totalLength;
    if (d < -totalLength * 0.5) d += totalLength;
    return d;
  }

  const p0 = road.sampleAt(0);
  const pEnd = road.sampleAt(totalLength);
  const closureErrorM = Math.hypot(pEnd.x - p0.x, pEnd.y - p0.y, pEnd.z - p0.z);

  const ROAD_SEGS = 620;
  const roadSamples = new Array(ROAD_SEGS);
  for (let i = 0; i < ROAD_SEGS; i += 1) {
    roadSamples[i] = road.sampleAt((i / ROAD_SEGS) * totalLength);
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < ROAD_SEGS; i += 1) {
    const sp = roadSamples[i];
    if (sp.x < minX) minX = sp.x;
    if (sp.x > maxX) maxX = sp.x;
    if (sp.z < minZ) minZ = sp.z;
    if (sp.z > maxZ) maxZ = sp.z;
  }

  const tunnelSec = SECTOR_BY_ID['atal-tunnel'];
  const keylongSec = SECTOR_BY_ID.keylong;
  const pangongSec = SECTOR_BY_ID.pangong;

  const waterSample = road.sampleAt((keylongSec.waterStartS + keylongSec.waterEndS) * 0.5);
  const waterZone = Object.freeze({
    id: 'glacier-nallah-crossing',
    s: (keylongSec.waterStartS + keylongSec.waterEndS) * 0.5,
    startS: keylongSec.waterStartS,
    endS: keylongSec.waterEndS,
    halfLen: (keylongSec.waterEndS - keylongSec.waterStartS) * 0.5,
    x: waterSample.x,
    y: waterSample.y + 0.06,
    z: waterSample.z,
    yaw: waterSample.yaw,
    width: 18,
    length: 118,
  });

  const pangongStartS = 2320;
  const pangongEndS = 2980;
  const pangongRoadSample = road.sampleAt(pangongSec.lakeS);
  let pangongMinRoadY = pangongRoadSample.y;
  for (let s = pangongStartS; s <= pangongEndS; s += 20) {
    const sy = road.sampleAt(s).y;
    if (sy < pangongMinRoadY) pangongMinRoadY = sy;
  }
  const pangongWaterY = pangongMinRoadY - 1.75;
  const pangongCenterX = pangongRoadSample.x - pangongRoadSample.rx * 105;
  const pangongCenterZ = pangongRoadSample.z - pangongRoadSample.rz * 105;
  const lakeZone = Object.freeze({
    id: 'pangong-blue-lake',
    s: pangongSec.lakeS,
    startS: pangongStartS,
    endS: pangongEndS,
    x: pangongCenterX,
    y: pangongWaterY,
    z: pangongCenterZ,
    width: 230,
    height: 460,
  });

  const petrolWorldPads = PETROL_STATIONS.map((st) => {
    const sp = road.sampleAt(st.s);
    return {
      x: sp.x + sp.rx * (st.side * 9.8),
      y: sp.y - 0.08,
      z: sp.z + sp.rz * (st.side * 9.8),
      tx: sp.tx,
      tz: sp.tz,
      rx: sp.rx,
      rz: sp.rz,
    };
  });

  const roadPos = [];
  const roadUvs = [];
  const roadIdx = [];
  const roadCross = [
    { lat: -SHOULDER_HALF_WIDTH - 2.4, dy: -0.92, u: 0.0 },
    { lat: -SHOULDER_HALF_WIDTH, dy: -0.09, u: 0.04 },
    { lat: -ASPHALT_HALF_WIDTH, dy: 0.0, u: 0.088 },
    { lat: 0, dy: 0.036, u: 0.5 },
    { lat: ASPHALT_HALF_WIDTH, dy: 0.0, u: 0.912 },
    { lat: SHOULDER_HALF_WIDTH, dy: -0.09, u: 0.96 },
    { lat: SHOULDER_HALF_WIDTH + 2.4, dy: -0.92, u: 1.0 },
  ];
  const cols = roadCross.length;
  const roadTileRepeats = Math.round(totalLength / 13.5);

  for (let i = 0; i <= ROAD_SEGS; i += 1) {
    const sp = roadSamples[i % ROAD_SEGS];
    const vCoord = (i / ROAD_SEGS) * roadTileRepeats;
    for (let c = 0; c < cols; c += 1) {
      const cp = roadCross[c];
      roadPos.push(sp.x + sp.rx * cp.lat, sp.y + cp.dy, sp.z + sp.rz * cp.lat);
      roadUvs.push(cp.u, vCoord);
    }
  }
  for (let i = 0; i < ROAD_SEGS; i += 1) {
    const r0 = i * cols;
    const r1 = (i + 1) * cols;
    for (let c = 0; c < cols - 1; c += 1) {
      roadIdx.push(r0 + c, r0 + c + 1, r1 + c);
      roadIdx.push(r0 + c + 1, r1 + c + 1, r1 + c);
    }
  }

  const roadGeo = regGeo(new THREE.BufferGeometry());
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPos, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIdx);
  roadGeo.computeVertexNormals();

  const roadMat = regMat(
    new THREE.MeshStandardMaterial({
      map: roadPbr.map,
      normalMap: roadPbr.normalMap,
      normalScale: new THREE.Vector2(0.54, 0.54),
      roughnessMap: roadPbr.roughnessMap,
      roughness: 1.0,
      metalness: 0.02,
    }),
    roadPbr
  );
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.name = 'ladakh-highway-ribbon';
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  function nearestRoadMetric(wx, wz) {
    let bestD2 = Infinity;
    let bestIdx = 0;
    for (let i = 0; i < ROAD_SEGS; i += 3) {
      const sp = roadSamples[i];
      const dx = wx - sp.x;
      const dz = wz - sp.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = i;
      }
    }
    const sp = roadSamples[bestIdx];
    const sEst = (bestIdx / ROAD_SEGS) * totalLength;
    return { dist: Math.sqrt(bestD2), roadY: sp.y, s: sEst, sample: sp };
  }

  function getElevationAt(wx, wz) {
    const m = nearestRoadMetric(wx, wz);
    const inTunnelSpan = m.s >= tunnelSec.tunnelStartS - 18 && m.s <= tunnelSec.tunnelEndS + 18;
    const signedLat = (wx - m.sample.x) * m.sample.rx + (wz - m.sample.z) * m.sample.rz;
    const corridorBlend = smoothstep(SHOULDER_HALF_WIDTH + 2.5, 44.0, m.dist);

    const hill =
      noise.fbm2D(wx * 0.0036, wz * 0.0036, 4, 2.0, 0.5) * 38.0 +
      noise.ridge2D(wx * 0.0019 + 4.3, wz * 0.0019 - 2.1, 3, 2.15, 0.52) * 34.0 +
      8.0;

    if (inTunnelSpan && m.dist < 14.5) {
      return m.roadY - 2.2;
    }

    let tunnelRidgeBoost = 0;
    if (inTunnelSpan && m.dist >= 14.5) {
      tunnelRidgeBoost = smoothstep(14.5, 36.0, m.dist) * 28.0;
    }

    let elev = m.roadY - 0.55 + corridorBlend * (hill - m.roadY + 12.0) + tunnelRidgeBoost;

    if (m.s >= pangongStartS - 55 && m.s <= pangongEndS + 55 && signedLat < -SHOULDER_HALF_WIDTH + 1.0) {
      const sFade =
        smoothstep(pangongStartS - 55, pangongStartS + 30, m.s) *
        (1 - smoothstep(pangongEndS - 30, pangongEndS + 55, m.s));
      const shoreOut = -signedLat - (SHOULDER_HALF_WIDTH - 0.6);
      if (shoreOut > 0 && sFade > 0.001) {
        const beachDrop = smoothstep(0.0, 14.0, shoreOut);
        const basinFloor = pangongWaterY - 4.4;
        const shoreSlopeY = lerp(m.roadY - 0.35, basinFloor, beachDrop);
        const farSideRise = smoothstep(185.0, 265.0, shoreOut) * 44.0;
        elev = lerp(elev, shoreSlopeY + farSideRise, sFade);
      }
    }

    for (let i = 0; i < petrolWorldPads.length; i += 1) {
      const pad = petrolWorldPads[i];
      const dx = wx - pad.x;
      const dz = wz - pad.z;
      const localX = dx * pad.rx + dz * pad.rz;
      const localZ = dx * pad.tx + dz * pad.tz;
      const nx = Math.abs(localX) / 14.0;
      const nz = Math.abs(localZ) / 24.0;
      const padBlend = 1 - smoothstep(0.65, 1.35, Math.max(nx, nz));
      if (padBlend > 0.001) {
        elev = lerp(elev, pad.y - 0.05, padBlend);
      }
    }

    return elev;
  }

  const terMinX = minX - 280;
  const terMaxX = maxX + 280;
  const terMinZ = minZ - 280;
  const terMaxZ = maxZ + 280;
  const terW = terMaxX - terMinX;
  const terD = terMaxZ - terMinZ;
  const terCx = (terMinX + terMaxX) * 0.5;
  const terCz = (terMinZ + terMaxZ) * 0.5;

  const terrainGeo = regGeo(new THREE.PlaneGeometry(terW, terD, 152, 152));
  terrainGeo.rotateX(-Math.PI * 0.5);
  const tPos = terrainGeo.attributes.position;
  const tColors = new Float32Array(tPos.count * 3);

  for (let i = 0; i < tPos.count; i += 1) {
    const wx = tPos.getX(i) + terCx;
    const wz = tPos.getZ(i) + terCz;
    const wy = getElevationAt(wx, wz);
    tPos.setXYZ(i, wx, wy, wz);

    const m = nearestRoadMetric(wx, wz);
    const s = m.s;
    let r = 0.94;
    let g = 0.93;
    let b = 0.90;
    if (s < 760) {
      const lush = 1 - smoothstep(480, 760, s);
      r = lerp(0.92, 0.72, lush);
      g = lerp(0.92, 0.94, lush);
      b = lerp(0.90, 0.66, lush);
    } else if (s >= 2200 && s < 3050) {
      const ochre = smoothstep(2200, 2400, s) * (1 - smoothstep(2920, 3050, s));
      r = lerp(0.94, 1.08, ochre);
      g = lerp(0.92, 0.95, ochre);
      b = lerp(0.88, 0.76, ochre);
    } else if (s >= 3050) {
      const snow = smoothstep(3050, 3360, s);
      r = lerp(0.96, 1.18, snow);
      g = lerp(0.96, 1.21, snow);
      b = lerp(0.98, 1.25, snow);
    }
    tColors[i * 3] = r;
    tColors[i * 3 + 1] = g;
    tColors[i * 3 + 2] = b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tColors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = createBiomeSplatTerrain('ladakh-pass', {
    size: 512,
    anisotropy: 4,
    uvScale: 0.056,
    cliffUvScale: 0.044,
    slopeStart: 0.18,
    slopeEnd: 0.44,
    peakHeightStart: 28.0,
    peakHeightEnd: 56.0,
    normalStrength: 0.72,
    roughness: 0.95,
    vertexColors: true,
    seed: 4073,
  });
  ownedMaterials.push(terrainMat);

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.name = 'ladakh-splat-terrain';
  terrainMat.applyToMesh(terrainMesh);
  group.add(terrainMesh);

  const massifGeo = regGeo(createHimalayanMassifRingGeometry(terCx, terCz, roadSamples, noise, rand));
  const massifMat = createBiomeSplatTerrain('ladakh-pass', {
    size: 512,
    anisotropy: 4,
    uvScale: 0.015,
    cliffUvScale: 0.011,
    slopeStart: 0.13,
    slopeEnd: 0.31,
    peakHeightStart: 46.0,
    peakHeightEnd: 96.0,
    normalStrength: 1.12,
    roughness: 0.96,
    seed: 4091,
  });
  ownedMaterials.push(massifMat);
  const massifMesh = new THREE.Mesh(massifGeo, massifMat);
  massifMesh.name = 'himalayan-snow-peaks';
  massifMat.applyToMesh(massifMesh);
  group.add(massifMesh);

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const spTmp = {};

  const treePositionsA = [];
  const treePositionsB = [];
  for (let s = 12; s < totalLength; s += 6.5) {
    const inSolang = s < 790 || s > 3720;
    const inKeylongValley = s > 1420 && s < 1820;
    if (!inSolang && !inKeylongValley) continue;
    if (inKeylongValley && rand() > 0.42) continue;
    road.sampleAt(s, spTmp);
    for (const side of [-1, 1]) {
      const nearPump =
        Math.abs(signedDeltaS(s, PETROL_STATIONS[0].s)) < 42 ||
        Math.abs(signedDeltaS(s, PETROL_STATIONS[1].s)) < 42;
      if (nearPump && side === 1) continue;
      const lat = side * (9.5 + rand() * 26.0);
      const tx = spTmp.x + spTmp.rx * lat + (rand() - 0.5) * 3.5;
      const tz = spTmp.z + spTmp.rz * lat + (rand() - 0.5) * 3.5;
      const near = nearestRoadMetric(tx, tz);
      if (near.dist < 8.8) continue;
      const ty = getElevationAt(tx, tz);
      const entry = {
        x: tx,
        y: ty,
        z: tz,
        scale: 0.86 + rand() * 0.72,
        rotY: rand() * TAU,
      };
      if ((treePositionsA.length + treePositionsB.length) % 2 === 0) treePositionsA.push(entry);
      else treePositionsB.push(entry);
    }
  }

  function addBotanicalPines(spec, list, suffix) {
    if (list.length === 0) return;
    spec.trunkMat.userData._pbrMaps = {
      normalMap: spec.trunkMat.normalMap,
      roughnessMap: spec.trunkMat.roughnessMap,
    };
    spec.canopyMat.userData._pbrMaps = {
      normalMap: spec.canopyMat.normalMap,
      roughnessMap: spec.canopyMat.roughnessMap,
    };
    pbrTrackedMats.push(spec.trunkMat, spec.canopyMat);

    const tInst = new THREE.InstancedMesh(spec.trunkGeo, spec.trunkMat, list.length);
    const cInst = new THREE.InstancedMesh(spec.canopyGeo, spec.canopyMat, list.length);
    tInst.name = `ladakh-deodar-trunks-${suffix}`;
    cInst.name = `ladakh-deodar-canopies-${suffix}`;
    tInst.castShadow = true;
    tInst.receiveShadow = true;
    cInst.castShadow = true;
    cInst.receiveShadow = true;
    shadowCasterMeshes.push(tInst, cInst);

    for (let i = 0; i < list.length; i += 1) {
      const t = list[i];
      dummy.position.set(t.x, t.y - 0.35, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      tInst.setMatrixAt(i, dummy.matrix);
      cInst.setMatrixAt(i, dummy.matrix);
      const shade = 0.82 + ((i * 37) % 100) * 0.003;
      cTmp.setRGB(shade * 0.96, shade * 1.02, shade * 0.95);
      cInst.setColorAt(i, cTmp);
    }
    tInst.instanceMatrix.needsUpdate = true;
    cInst.instanceMatrix.needsUpdate = true;
    if (cInst.instanceColor) cInst.instanceColor.needsUpdate = true;
    group.add(tInst, cInst);
  }

  addBotanicalPines(pineSpecA, treePositionsA, 'a');
  addBotanicalPines(pineSpecB, treePositionsB, 'b');

  undergrowth.grassMat.userData._pbrMaps = {
    normalMap: undergrowth.grassMat.normalMap,
    roughnessMap: undergrowth.grassMat.roughnessMap,
  };
  undergrowth.scatterMat.userData._pbrMaps = {
    normalMap: undergrowth.scatterMat.normalMap,
    roughnessMap: undergrowth.scatterMat.roughnessMap,
  };
  undergrowth.rockMat.userData._pbrMaps = {
    normalMap: undergrowth.rockMat.normalMap,
    roughnessMap: undergrowth.rockMat.roughnessMap,
  };
  pbrTrackedMats.push(undergrowth.grassMat, undergrowth.scatterMat, undergrowth.rockMat);

  const grassEntries = [];
  const scatterEntries = [];
  const boulderEntries = [];

  for (let s = 10; s < totalLength; s += 9.5) {
    if (s >= tunnelSec.tunnelStartS - 12 && s <= tunnelSec.tunnelEndS + 12) continue;
    road.sampleAt(s, spTmp);
    for (const side of [-1, 1]) {
      if (s >= pangongStartS - 20 && s <= pangongEndS + 20 && side < 0) continue;
      const nearPump =
        Math.abs(signedDeltaS(s, PETROL_STATIONS[0].s)) < 36 ||
        Math.abs(signedDeltaS(s, PETROL_STATIONS[1].s)) < 36;
      if (nearPump && side > 0) continue;
      const lat = side * (SHOULDER_HALF_WIDTH + 0.8 + rand() * 8.5);
      const gx = spTmp.x + spTmp.rx * lat;
      const gz = spTmp.z + spTmp.rz * lat;
      const gy = getElevationAt(gx, gz);
      if (s < 2350) {
        grassEntries.push({
          x: gx,
          y: gy,
          z: gz,
          sx: 0.85 + rand() * 0.7,
          sy: 0.7 + rand() * 0.65,
          rotY: rand() * TAU,
        });
      }
      if (rand() < 0.65) {
        scatterEntries.push({
          x: gx,
          y: gy + 0.04,
          z: gz,
          sc: 0.85 + rand() * 0.95,
          rotY: rand() * TAU,
        });
      }
      if (rand() < 0.34 && Math.abs(lat) > SHOULDER_HALF_WIDTH + 2.2) {
        boulderEntries.push({
          x: gx,
          y: gy,
          z: gz,
          sc: 0.7 + rand() * 1.65,
          rotY: rand() * TAU,
        });
      }
    }
  }

  const grassInst = new THREE.InstancedMesh(
    undergrowth.grassGeo,
    undergrowth.grassMat,
    Math.max(1, grassEntries.length)
  );
  grassInst.name = 'ladakh-roadside-grass';
  grassInst.receiveShadow = true;
  for (let i = 0; i < grassEntries.length; i += 1) {
    const g = grassEntries[i];
    dummy.position.set(g.x, g.y - 0.04, g.z);
    dummy.rotation.set(0, g.rotY, 0);
    dummy.scale.set(g.sx, g.sy, g.sx);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  group.add(grassInst);

  const scatterInst = new THREE.InstancedMesh(
    undergrowth.scatterGeo,
    undergrowth.scatterMat,
    Math.max(1, scatterEntries.length)
  );
  scatterInst.name = 'ladakh-scree-scatter';
  scatterInst.receiveShadow = true;
  for (let i = 0; i < scatterEntries.length; i += 1) {
    const sc = scatterEntries[i];
    dummy.position.set(sc.x, sc.y, sc.z);
    dummy.rotation.set(0, sc.rotY, 0);
    dummy.scale.set(sc.sc, 1, sc.sc);
    dummy.updateMatrix();
    scatterInst.setMatrixAt(i, dummy.matrix);
  }
  scatterInst.instanceMatrix.needsUpdate = true;
  group.add(scatterInst);

  const rockInst = new THREE.InstancedMesh(
    undergrowth.rockGeo,
    undergrowth.rockMat,
    Math.max(1, boulderEntries.length)
  );
  rockInst.name = 'ladakh-himalayan-boulders';
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  shadowCasterMeshes.push(rockInst);
  for (let i = 0; i < boulderEntries.length; i += 1) {
    const b = boulderEntries[i];
    dummy.position.set(b.x, b.y - b.sc * 0.2, b.z);
    dummy.rotation.set(0, b.rotY, 0);
    dummy.scale.set(b.sc * 1.25, b.sc * 0.9, b.sc * 1.1);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
  }
  rockInst.instanceMatrix.needsUpdate = true;
  group.add(rockInst);

  const concreteMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x9aa2aa,
      map: concretePbr.map,
      normalMap: concretePbr.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: concretePbr.roughnessMap,
      roughness: 0.92,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }),
    concretePbr
  );

  const steelMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xaab4be,
      metalness: 0.72,
      roughness: 0.40,
      normalMap: steelPbr.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap: steelPbr.roughnessMap,
    }),
    steelPbr
  );

  const timberMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x6b4b32,
      map: woodPbr.map,
      normalMap: woodPbr.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: woodPbr.roughnessMap,
      roughness: 0.88,
      metalness: 0.02,
    }),
    woodPbr
  );

  const broYellowMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xebb11d,
      roughness: 0.56,
      metalness: 0.06,
    })
  );

  const crimsonTibetanMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      roughness: 0.62,
      metalness: 0.08,
    })
  );

  const goldTrimMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      roughness: 0.32,
      metalness: 0.72,
    })
  );

  const whitewashMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xdedbd2,
      roughness: 0.92,
      metalness: 0.02,
    })
  );

  const snowBankMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6eff8,
      map: snowPbr.map,
      normalMap: snowPbr.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: snowPbr.roughnessMap,
      roughness: 0.93,
      metalness: 0.0,
    }),
    snowPbr
  );

  const warmSodiumMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffd280,
      emissive: 0xf59e0b,
      emissiveIntensity: 3.1,
      roughness: 0.2,
    })
  );

  const blueCanopyMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x0369a1,
      roughness: 0.42,
      metalness: 0.32,
    })
  );

  function addRoadsideSign({ s, lat, width, height, poleH = 2.6, yawOff = 0, texOpts }) {
    const sp = road.sampleAt(s);
    const signG = new THREE.Group();
    signG.position.set(sp.x + sp.rx * lat, sp.y - 0.1, sp.z + sp.rz * lat);
    signG.rotation.y = sp.yaw + yawOff;

    const poleGeo = regGeo(new THREE.CylinderGeometry(0.065, 0.075, poleH + height * 0.5, 8));
    for (const px of [-width * 0.34, width * 0.34]) {
      const pole = new THREE.Mesh(poleGeo, steelMat);
      pole.position.set(px, (poleH + height * 0.5) * 0.5, 0);
      signG.add(pole);
    }

    const tex = createSignCanvasTexture(texOpts);
    ownedTextures.push(tex);
    const faceMat = regMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.46,
        metalness: 0.08,
      })
    );
    const board = new THREE.Mesh(regGeo(new THREE.BoxGeometry(width, height, 0.10)), [
      steelMat,
      steelMat,
      steelMat,
      steelMat,
      faceMat,
      faceMat,
    ]);
    board.position.set(0, poleH + height * 0.5, 0);
    signG.add(board);
    group.add(signG);
  }

  addRoadsideSign({
    s: 95,
    lat: 7.4,
    width: 3.4,
    height: 1.5,
    texOpts: {
      title: 'MANALI 14 KM',
      sub: 'SOLANG VALLEY · 2,052 M',
      foot: 'BRO · BE GENTLE ON MY CURVES',
    },
  });

  addRoadsideSign({
    s: PETROL_STATIONS[0].signS,
    lat: 7.4,
    width: 3.8,
    height: 1.6,
    texOpts: {
      bgTop: '#0369a1',
      bgBottom: '#075985',
      border: '#fbbf24',
      titleColor: '#ffffff',
      subColor: '#fde68a',
      title: 'PETROL PUMP AHEAD',
      sub: 'MHS PETROL · 115 M RIGHT',
      foot: 'FREE AIR · 32 PSI · FUEL UP',
    },
  });

  addRoadsideSign({
    s: 1515,
    lat: 7.5,
    width: 3.6,
    height: 1.5,
    texOpts: {
      title: 'KEYLONG · 3,055 M',
      sub: 'LAHAUL BAZAAR & TEA DHABA',
      foot: 'LEH 360 KM · BRO HIMANK',
    },
  });

  addRoadsideSign({
    s: 1935,
    lat: 7.3,
    width: 3.8,
    height: 1.55,
    texOpts: {
      bgTop: '#f59e0b',
      bgBottom: '#d97706',
      border: '#111827',
      title: 'WATER CROSSING',
      sub: 'GLACIER NALLAH · 3,517 M',
      foot: 'KEEP STEADY THROTTLE · SLOW DOWN',
    },
  });

  addRoadsideSign({
    s: 2360,
    lat: 7.5,
    width: 3.8,
    height: 1.55,
    texOpts: {
      bgTop: '#0284c7',
      bgBottom: '#0369a1',
      border: '#e0f2fe',
      titleColor: '#ffffff',
      subColor: '#bae6fd',
      title: 'PANGONG TSO',
      sub: 'HIGH-ALTITUDE BLUE LAKE · 3,768 M',
      foot: 'KHARDUNG LA 1.2 KM AHEAD',
    },
  });

  addRoadsideSign({
    s: 3180,
    lat: 7.5,
    width: 3.8,
    height: 1.55,
    texOpts: {
      title: 'KHARDUNG LA',
      sub: 'SUMMIT AHEAD · 5,331 M',
      foot: 'SNOW ZONE · LOW OXYGEN',
    },
  });

  function buildPetrolStation(station) {
    const sp = road.sampleAt(station.s);
    const stGroup = new THREE.Group();
    stGroup.name = station.id;
    stGroup.position.set(sp.x + sp.rx * (station.side * 9.8), sp.y - 0.08, sp.z + sp.rz * (station.side * 9.8));
    stGroup.rotation.y = sp.yaw;

    const plinth = new THREE.Mesh(regGeo(new THREE.BoxGeometry(14.0, 4.7, 30.0)), concreteMat);
    plinth.position.set(-0.6, -2.28, 0);
    plinth.receiveShadow = true;
    stGroup.add(plinth);

    const islandCurb = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.75, 0.24, 11.4)), broYellowMat);
    islandCurb.position.set(-0.4, 0.18, 0);
    stGroup.add(islandCurb);

    const canopyColParts = [];
    for (const cx of [-2.4, 2.4]) {
      for (const cz of [-6.0, 6.0]) {
        const col = new THREE.BoxGeometry(0.46, 5.2, 0.46);
        col.translate(cx, 2.45, cz);
        canopyColParts.push(col);
        const foot = new THREE.BoxGeometry(0.88, 0.52, 0.88);
        foot.translate(cx, 0.24, cz);
        canopyColParts.push(foot);
      }
    }
    const colsMesh = new THREE.Mesh(regGeo(mergeGeos(canopyColParts, true)), steelMat);
    colsMesh.castShadow = true;
    colsMesh.receiveShadow = true;
    shadowCasterMeshes.push(colsMesh);
    stGroup.add(colsMesh);

    const canopyRoof = new THREE.Mesh(regGeo(new THREE.BoxGeometry(8.2, 0.96, 16.8)), blueCanopyMat);
    canopyRoof.position.set(0, 5.22, 0);
    canopyRoof.castShadow = true;
    shadowCasterMeshes.push(canopyRoof);
    stGroup.add(canopyRoof);

    const fasciaTex = createSignCanvasTexture({
      width: 512,
      height: 128,
      bgTop: '#f59e0b',
      bgBottom: '#d97706',
      border: '#0c4a6e',
      titleColor: '#0c1b2a',
      subColor: '#1e293b',
      title: 'MHS PETROL · HP 58',
      sub: 'HIMALAYAN FUEL & FREE AIR · 17L',
    });
    ownedTextures.push(fasciaTex);
    const fasciaMat = regMat(
      new THREE.MeshStandardMaterial({
        map: fasciaTex,
        emissiveMap: fasciaTex,
        emissive: 0xffe4a0,
        emissiveIntensity: 0.34,
        roughness: 0.38,
      })
    );
    const sideFascia = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(16.2, 0.92)), fasciaMat);
    sideFascia.position.set(-4.14, 5.22, 0);
    sideFascia.rotation.y = -Math.PI * 0.5;
    stGroup.add(sideFascia);

    const frontFascia = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(7.9, 0.92)), fasciaMat);
    frontFascia.position.set(0, 5.22, 8.44);
    stGroup.add(frontFascia);

    const rearFascia = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(7.9, 0.92)), fasciaMat);
    rearFascia.position.set(0, 5.22, -8.44);
    rearFascia.rotation.y = Math.PI;
    stGroup.add(rearFascia);

    for (const pz of [-2.8, 2.8]) {
      const dispenser = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.92, 1.95, 0.72)), crimsonTibetanMat);
      dispenser.position.set(-0.4, 1.24, pz);
      stGroup.add(dispenser);

      const cap = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.02, 0.16, 0.82)), steelMat);
      cap.position.set(-0.4, 2.26, pz);
      stGroup.add(cap);

      const screen = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(0.52, 0.38)), warmSodiumMat);
      screen.position.set(-0.88, 1.68, pz);
      screen.rotation.y = -Math.PI * 0.5;
      stGroup.add(screen);
    }

    const airTotem = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.62, 1.65, 0.52)), blueCanopyMat);
    airTotem.position.set(-0.4, 1.08, 6.2);
    stGroup.add(airTotem);

    const kiosk = new THREE.Mesh(regGeo(new THREE.BoxGeometry(3.4, 3.2, 8.2)), whitewashMat);
    kiosk.position.set(4.1, 1.66, 0);
    kiosk.castShadow = true;
    kiosk.receiveShadow = true;
    shadowCasterMeshes.push(kiosk);
    stGroup.add(kiosk);

    const kioskTrim = new THREE.Mesh(regGeo(new THREE.BoxGeometry(3.6, 0.36, 8.5)), blueCanopyMat);
    kioskTrim.position.set(4.1, 3.36, 0);
    stGroup.add(kioskTrim);

    const lampStrip = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.65, 0.12, 12.6)), warmSodiumMat);
    lampStrip.position.set(-0.6, 4.72, 0);
    stGroup.add(lampStrip);

    group.add(stGroup);
  }

  for (let i = 0; i < PETROL_STATIONS.length; i += 1) {
    buildPetrolStation(PETROL_STATIONS[i]);
  }

  const tunnelGeo = regGeo(buildAtalTunnelMesh(road, tunnelSec.tunnelStartS, tunnelSec.tunnelEndS));
  const tunnelMesh = new THREE.Mesh(tunnelGeo, concreteMat);
  tunnelMesh.name = 'atal-tunnel-vault';
  tunnelMesh.receiveShadow = true;
  group.add(tunnelMesh);

  const chevronTex = createTunnelChevronTexture();
  ownedTextures.push(chevronTex);
  const chevronMat = regMat(
    new THREE.MeshStandardMaterial({
      map: chevronTex,
      emissiveMap: chevronTex,
      emissive: 0xffe49e,
      emissiveIntensity: 0.28,
      roughness: 0.48,
    })
  );
  const stripeGeo = regGeo(buildTunnelStripeRibbon(road, tunnelSec.tunnelStartS, tunnelSec.tunnelEndS));
  group.add(new THREE.Mesh(stripeGeo, chevronMat));

  const tunnelLampPositions = [];
  for (let s = tunnelSec.tunnelStartS + 18; s < tunnelSec.tunnelEndS - 14; s += 26) {
    road.sampleAt(s, spTmp);
    tunnelLampPositions.push({
      x: spTmp.x,
      y: spTmp.y + 7.62,
      z: spTmp.z,
      yaw: spTmp.yaw,
    });
  }
  const lampGeo = regGeo(new THREE.BoxGeometry(1.4, 0.16, 0.48));
  const lampInst = new THREE.InstancedMesh(lampGeo, warmSodiumMat, Math.max(1, tunnelLampPositions.length));
  lampInst.name = 'atal-tunnel-sodium-lights';
  for (let i = 0; i < tunnelLampPositions.length; i += 1) {
    const l = tunnelLampPositions[i];
    dummy.position.set(l.x, l.y, l.z);
    dummy.rotation.set(0, l.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampInst.setMatrixAt(i, dummy.matrix);
  }
  lampInst.instanceMatrix.needsUpdate = true;
  group.add(lampInst);

  const tunnelSignTex = createSignCanvasTexture({
    width: 1024,
    height: 256,
    bgTop: '#b8c8d8',
    bgBottom: '#9fb4c8',
    border: '#0c4a6e',
    titleColor: '#0b1e36',
    subColor: '#0c4a6e',
    title: 'ATAL TUNNEL · 3,060 M',
    sub: 'अटल सुरंग · ROHTANG PASS · BRO',
    foot: 'SWITCH ON HEADLIGHTS · 60 KM/H MAX',
  });
  ownedTextures.push(tunnelSignTex);
  const tunnelSignMat = regMat(
    new THREE.MeshStandardMaterial({
      map: tunnelSignTex,
      roughness: 0.64,
      metalness: 0.06,
    })
  );

  const portalHeadwallGeo = regGeo(buildAtalPortalHeadwallGeometry());
  const portalRockMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x62676f,
      map: concretePbr.map,
      normalMap: concretePbr.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: concretePbr.roughnessMap,
      roughness: 0.96,
      metalness: 0.0,
    }),
    concretePbr
  );

  for (const portalS of [tunnelSec.tunnelStartS, tunnelSec.tunnelEndS]) {
    const sp = road.sampleAt(portalS);
    const portalG = new THREE.Group();
    portalG.position.set(sp.x, sp.y, sp.z);
    portalG.rotation.y = sp.yaw;

    const headwall = new THREE.Mesh(portalHeadwallGeo, concreteMat);
    headwall.castShadow = true;
    headwall.receiveShadow = true;
    shadowCasterMeshes.push(headwall);
    portalG.add(headwall);

    const wingParts = [];
    for (const side of [-1, 1]) {
      const wing = new THREE.BoxGeometry(10.5, 15.0, 2.8);
      wing.rotateY(side * -0.34);
      wing.translate(side * 18.2, 1.0, portalS === tunnelSec.tunnelStartS ? 1.8 : -1.8);
      wingParts.push(wing);
    }
    const wingMesh = new THREE.Mesh(regGeo(mergeGeos(wingParts, true)), concreteMat);
    wingMesh.castShadow = true;
    wingMesh.receiveShadow = true;
    portalG.add(wingMesh);

    const brow = new THREE.Mesh(regGeo(new THREE.SphereGeometry(20.0, 18, 12, 0, TAU, 0, Math.PI * 0.56)), portalRockMat);
    brow.scale.set(1.35, 0.72, 0.78);
    brow.position.set(0, 11.4, portalS === tunnelSec.tunnelStartS ? -5.8 : 5.8);
    portalG.add(brow);

    const board = new THREE.Mesh(regGeo(new THREE.BoxGeometry(10.8, 2.42, 0.24)), [
      steelMat,
      steelMat,
      steelMat,
      steelMat,
      tunnelSignMat,
      tunnelSignMat,
    ]);
    board.position.set(0, 10.15, portalS === tunnelSec.tunnelStartS ? 2.24 : -2.24);
    portalG.add(board);

    group.add(portalG);
  }

  const dhabaWallParts = [];
  const dhabaWoodParts = [];
  const dhabaRoofParts = [];
  const wheelCoords = [];
  for (let s = 1520; s <= 1835; s += 38) {
    if (Math.abs(s - PETROL_STATIONS[1].s) < 34) continue;
    road.sampleAt(s, spTmp);
    const side = ((s / 38) | 0) % 2 === 0 ? -1 : 1;
    const bx = spTmp.x + spTmp.rx * (side * 12.2);
    const bz = spTmp.z + spTmp.rz * (side * 12.2);
    const by = spTmp.y - 0.15;
    const rotM = new THREE.Matrix4().makeRotationY(spTmp.yaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5));
    const transM = new THREE.Matrix4().makeTranslation(bx, by, bz);
    const mat4 = transM.multiply(rotM);

    const body = new THREE.BoxGeometry(8.2, 4.6, 6.2);
    body.translate(0, 2.3, 0);
    body.applyMatrix4(mat4);
    dhabaWallParts.push(body);

    const balcony = new THREE.BoxGeometry(8.6, 0.35, 1.8);
    balcony.translate(0, 2.6, 3.6);
    balcony.applyMatrix4(mat4);
    dhabaWoodParts.push(balcony);

    const lintel = new THREE.BoxGeometry(8.5, 0.55, 6.5);
    lintel.translate(0, 4.7, 0);
    lintel.applyMatrix4(mat4);
    dhabaWoodParts.push(lintel);

    const roof = new THREE.BoxGeometry(9.2, 0.32, 7.6);
    roof.rotateX(0.12);
    roof.translate(0, 5.15, 0.15);
    roof.applyMatrix4(mat4);
    dhabaRoofParts.push(roof);

    for (let w = -2; w <= 2; w += 1) {
      const lx = w * 0.9;
      const lz = 3.55;
      const wx = bx + Math.cos(spTmp.yaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5)) * lx + Math.sin(spTmp.yaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5)) * lz;
      const wz = bz - Math.sin(spTmp.yaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5)) * lx + Math.cos(spTmp.yaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5)) * lz;
      wheelCoords.push({ x: wx, y: by + 1.18, z: wz, phase: w * 0.8 + s * 0.03 });
    }
  }

  if (dhabaWallParts.length > 0) {
    const wMesh = new THREE.Mesh(regGeo(mergeGeos(dhabaWallParts, true)), whitewashMat);
    wMesh.castShadow = true;
    wMesh.receiveShadow = true;
    shadowCasterMeshes.push(wMesh);
    const tMesh = new THREE.Mesh(regGeo(mergeGeos(dhabaWoodParts, true)), timberMat);
    tMesh.castShadow = true;
    const rMesh = new THREE.Mesh(regGeo(mergeGeos(dhabaRoofParts, true)), blueCanopyMat);
    rMesh.castShadow = true;
    group.add(wMesh, tMesh, rMesh);
  }

  if (wheelCoords.length > 0) {
    const pwGeo = regGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.62, 12));
    const pwInst = new THREE.InstancedMesh(pwGeo, goldTrimMat, wheelCoords.length);
    pwInst.name = 'keylong-tibetan-prayer-wheels';
    group.add(pwInst);
    prayerWheelInstances.push({ inst: pwInst, coords: wheelCoords });
  }

  const chortenParts = [];
  for (let s = 2320; s <= 3520; s += 195) {
    road.sampleAt(s, spTmp);
    const side = s < 3050 ? 1 : -1;
    const cx = spTmp.x + spTmp.rx * (side * 11.4);
    const cz = spTmp.z + spTmp.rz * (side * 11.4);
    const cy = getElevationAt(cx, cz) - 0.1;

    const base = new THREE.BoxGeometry(2.4, 1.5, 2.4);
    base.translate(cx, cy + 0.75, cz);
    chortenParts.push(base);

    const dome = new THREE.CylinderGeometry(0.65, 1.02, 1.25, 10);
    dome.translate(cx, cy + 2.1, cz);
    chortenParts.push(dome);

    const spire = new THREE.CylinderGeometry(0.08, 0.44, 1.35, 8);
    spire.translate(cx, cy + 3.4, cz);
    chortenParts.push(spire);
  }
  if (chortenParts.length > 0) {
    const chortenMesh = new THREE.Mesh(regGeo(mergeGeos(chortenParts, true)), whitewashMat);
    chortenMesh.castShadow = true;
    chortenMesh.receiveShadow = true;
    shadowCasterMeshes.push(chortenMesh);
    group.add(chortenMesh);
  }

  const snowBermGeo = regGeo(buildSnowdriftBermRibbon(road, 3060, 3720, noise));
  const sbMesh = new THREE.Mesh(snowBermGeo, snowBankMat);
  sbMesh.name = 'khardung-la-snowdrifts';
  sbMesh.receiveShadow = true;
  group.add(sbMesh);

  const prayerFlagTex = createPrayerFlagStripTexture();
  ownedTextures.push(prayerFlagTex);
  const prayerFlagUniforms = {
    uTime: { value: 0 },
  };
  const prayerFlagMat = regMat(
    new THREE.MeshStandardMaterial({
      map: prayerFlagTex,
      transparent: true,
      alphaTest: 0.35,
      roughness: 0.86,
      metalness: 0.0,
      side: THREE.DoubleSide,
    })
  );
  prayerFlagMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = prayerFlagUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float flutterMask = clamp(1.0 - uv.y, 0.0, 1.0);
         float wave = sin(uTime * 6.2 + position.x * 0.75 + position.z * 0.75) * 0.34;
         transformed.z += wave * flutterMask;
         transformed.y += cos(uTime * 4.8 + position.x * 0.5) * 0.11 * flutterMask;`
      );
  };
  prayerFlagMat.customProgramCacheKey = () => 'ladakh-lung-ta-flags-v1';

  const flagSList = [
    1580, 1820,
    2340, 2500, 2665, 2820, 2960,
    3140, 3260, 3380, 3465, 3600, 3670,
  ];
  const flagStripParts = [];
  const flagPoleParts = [];
  for (let i = 0; i < flagSList.length; i += 1) {
    road.sampleAt(flagSList[i], spTmp);
    const span = 15.8;
    const h = 6.25;
    for (const side of [-1, 1]) {
      const pole = new THREE.CylinderGeometry(0.08, 0.10, h + 0.6, 8);
      pole.translate(spTmp.x + spTmp.rx * (side * span * 0.5), spTmp.y + h * 0.5, spTmp.z + spTmp.rz * (side * span * 0.5));
      flagPoleParts.push(pole);
    }

    const segs = 16;
    const stripGeo = new THREE.PlaneGeometry(span, 1.05, segs, 2);
    const sPos = stripGeo.attributes.position;
    for (let k = 0; k < sPos.count; k += 1) {
      const lx = sPos.getX(k);
      const ly = sPos.getY(k);
      const normX = lx / (span * 0.5);
      const sag = (1 - normX * normX) * 1.12;
      const wx = spTmp.x + spTmp.rx * lx;
      const wy = spTmp.y + h - sag + ly;
      const wz = spTmp.z + spTmp.rz * lx;
      sPos.setXYZ(k, wx, wy, wz);
    }
    stripGeo.computeVertexNormals();
    flagStripParts.push(stripGeo);
  }
  const flagPolesMesh = new THREE.Mesh(regGeo(mergeGeos(flagPoleParts, true)), timberMat);
  flagPolesMesh.castShadow = true;
  const flagStripsMesh = new THREE.Mesh(regGeo(mergeGeos(flagStripParts, true)), prayerFlagMat);
  flagStripsMesh.name = 'ladakh-tibetan-prayer-flags';
  group.add(flagPolesMesh, flagStripsMesh);

  const khardungSec = SECTOR_BY_ID['khardung-la'];
  const summitSample = road.sampleAt(khardungSec.summitS);
  const summitArch = new THREE.Group();
  summitArch.name = 'khardung-la-summit-arch';
  summitArch.position.set(summitSample.x, summitSample.y, summitSample.z);
  summitArch.rotation.y = summitSample.yaw;

  const archRedParts = [];
  const archGoldParts = [];
  for (const s of [-1, 1]) {
    const col = new THREE.BoxGeometry(0.95, 7.2, 0.95);
    col.translate(s * 7.2, 3.6, 0);
    archRedParts.push(col);

    const plinth = new THREE.BoxGeometry(1.55, 1.1, 1.55);
    plinth.translate(s * 7.2, 0.45, 0);
    archGoldParts.push(plinth);
  }
  const beamLower = new THREE.BoxGeometry(16.6, 1.15, 1.15);
  beamLower.translate(0, 6.8, 0);
  archRedParts.push(beamLower);

  const pagodaRoof = new THREE.BoxGeometry(18.2, 0.55, 2.2);
  pagodaRoof.translate(0, 7.9, 0);
  archGoldParts.push(pagodaRoof);

  const pagodaCap = new THREE.BoxGeometry(15.2, 0.46, 1.65);
  pagodaCap.translate(0, 8.45, 0);
  archRedParts.push(pagodaCap);

  const archRedMesh = new THREE.Mesh(regGeo(mergeGeos(archRedParts, true)), crimsonTibetanMat);
  archRedMesh.castShadow = true;
  shadowCasterMeshes.push(archRedMesh);
  const archGoldMesh = new THREE.Mesh(regGeo(mergeGeos(archGoldParts, true)), goldTrimMat);
  archGoldMesh.castShadow = true;
  summitArch.add(archRedMesh, archGoldMesh);

  const summitTex = createSignCanvasTexture({
    width: 1024,
    height: 256,
    bgTop: '#991b1b',
    bgBottom: '#7f1d1d',
    border: '#fbbf24',
    titleColor: '#fef3c7',
    subColor: '#fbbf24',
    title: 'KHARDUNG LA · 5,331 M',
    sub: 'TOP OF THE WORLD · HIGHEST MOTORABLE PASS',
    foot: 'MHS EXPEDITION · MANALI TO LEH',
  });
  ownedTextures.push(summitTex);
  const summitFaceMat = regMat(
    new THREE.MeshStandardMaterial({
      map: summitTex,
      roughness: 0.36,
      metalness: 0.14,
    })
  );
  const summitBoard = new THREE.Mesh(regGeo(new THREE.BoxGeometry(11.6, 2.25, 0.28)), [
    goldTrimMat,
    goldTrimMat,
    goldTrimMat,
    goldTrimMat,
    summitFaceMat,
    summitFaceMat,
  ]);
  summitBoard.position.set(0, 6.95, 0.65);
  summitArch.add(summitBoard);
  group.add(summitArch);

  const aoEntries = [];
  const allTrees = [...treePositionsA, ...treePositionsB];
  for (let i = 0; i < allTrees.length; i += 2) {
    const t = allTrees[i];
    aoEntries.push({ x: t.x, y: t.y + 0.04, z: t.z, r: t.scale * pineSpecA.contactAoRadius * 1.24 });
  }
  for (let i = 0; i < boulderEntries.length; i += 1) {
    const b = boulderEntries[i];
    aoEntries.push({ x: b.x, y: b.y + 0.04, z: b.z, r: b.sc * 2.15 });
  }
  const aoTex = createContactAoCircleTexture();
  ownedTextures.push(aoTex);
  const aoMat = regMat(
    new THREE.MeshBasicMaterial({
      map: aoTex,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  const aoGeo = regGeo(new THREE.PlaneGeometry(1, 1));
  aoGeo.rotateX(-Math.PI * 0.5);
  const aoInst = new THREE.InstancedMesh(aoGeo, aoMat, Math.max(1, aoEntries.length));
  aoInst.name = 'ladakh-contact-ao';
  for (let i = 0; i < aoEntries.length; i += 1) {
    const a = aoEntries[i];
    dummy.position.set(a.x, a.y, a.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(a.r, 1, a.r);
    dummy.updateMatrix();
    aoInst.setMatrixAt(i, dummy.matrix);
  }
  aoInst.instanceMatrix.needsUpdate = true;
  group.add(aoInst);

  const sunShafts = buildVolumetricShaftsMesh(road, sunDir);
  ownedGeometries.push(sunShafts.geo);
  ownedMaterials.push(sunShafts.mat);
  group.add(sunShafts.mesh);

  const pangongWaterGeo = regGeo(
    buildPangongLakeRibbonGeometry(road, pangongStartS, pangongEndS, pangongWaterY)
  );
  const pangongWaterMat = regMat(createPangongWaterMaterial());
  if (pangongWaterMat.uniforms.uReflectTex.value) {
    ownedTextures.push(pangongWaterMat.uniforms.uReflectTex.value);
  }
  const pangongLakeMesh = new THREE.Mesh(pangongWaterGeo, pangongWaterMat);
  pangongLakeMesh.name = lakeZone.id;
  pangongLakeMesh.renderOrder = 2;

  const planarHandles = [];
  function initPlanarReflections(planarManager) {
    if (!planarManager || typeof planarManager.addReflector !== 'function') return planarHandles;

    const glacierHandle = planarManager.addReflector({
      id: waterZone.id,
      width: waterZone.width,
      height: waterZone.length,
      planeY: waterZone.y,
      position: [waterZone.x, waterZone.y, waterZone.z],
      rotation: [0, waterZone.yaw, 0],
      isLargeWater: false,
      puddleShape: true,
      trackS: waterZone.s,
      forwardRange: 145,
      backRange: 45,
      color: 0x0f5268,
      tintOpacity: 0.54,
      opacity: 0.90,
      distortion: 0.018,
      skyHorizon: 0x7dd3fc,
      skyZenith: 0x0b4b8a,
      scene: group,
    });
    planarHandles.push(glacierHandle);

    const pangongHandle = planarManager.addReflector({
      id: lakeZone.id,
      meshOrGeo: pangongLakeMesh,
      width: lakeZone.width,
      height: lakeZone.height,
      planeY: pangongWaterY,
      isLargeWater: true,
      puddleShape: false,
      trackS: lakeZone.s,
      forwardRange: 270,
      backRange: 150,
      scene: group,
    });
    planarHandles.push(pangongHandle);

    return planarHandles;
  }

  function getSectorAt(s) {
    const ws = wrapS(s);
    for (let i = 0; i < SECTORS.length; i += 1) {
      const sec = SECTORS[i];
      if (ws >= sec.startS && ws < sec.endS) return sec;
    }
    return SECTORS[SECTORS.length - 1];
  }

  function getAltitudeAtS(s) {
    const ws = wrapS(s);
    const sec = getSectorAt(ws);
    const span = Math.max(1, sec.endS - sec.startS);
    const t = clamp((ws - sec.startS) / span, 0, 1);
    return Math.round(lerp(sec.altStart, sec.altEnd, t));
  }

  function getTempAtS(s) {
    const ws = wrapS(s);
    const sec = getSectorAt(ws);
    const span = Math.max(1, sec.endS - sec.startS);
    const t = clamp((ws - sec.startS) / span, 0, 1);
    return Math.round(lerp(sec.tempStart, sec.tempEnd, t));
  }

  function isInTunnel(s) {
    const ws = wrapS(s);
    return ws >= tunnelSec.tunnelStartS && ws <= tunnelSec.tunnelEndS;
  }

  function getWaterCrossingInfo(s, lateral = 0) {
    const ds = Math.abs(signedDeltaS(waterZone.s, s));
    if (ds > waterZone.halfLen) {
      return { inWater: false, depth: 0 };
    }
    const edge = 1 - smoothstep(waterZone.halfLen * 0.55, waterZone.halfLen, ds);
    const latFactor = clamp(1 - Math.abs(lateral) / 8.5, 0.3, 1.0);
    return {
      inWater: true,
      depth: clamp(edge * latFactor, 0.12, 1.0),
    };
  }

  function getNearestPetrolStation(s, lateral = 0) {
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < PETROL_STATIONS.length; i += 1) {
      const st = PETROL_STATIONS[i];
      const delta = signedDeltaS(st.s, s);
      const absD = Math.abs(delta);
      if (absD < bestDist) {
        bestDist = absD;
        best = {
          station: st,
          signedDeltaM: delta,
          distM: absD,
          inBay: absD <= st.triggerHalfLen && lateral * st.side >= 0.4,
        };
      }
    }
    return best;
  }

  function getNextLandmarkInfo(s) {
    const ws = wrapS(s);
    let best = null;
    let bestFwd = Infinity;
    for (let i = 0; i < LANDMARKS.length; i += 1) {
      const lm = LANDMARKS[i];
      let fwd = lm.s - ws;
      if (fwd < -8) fwd += totalLength;
      if (fwd >= -8 && fwd < bestFwd) {
        bestFwd = fwd;
        best = {
          landmark: lm,
          distM: Math.max(0, Math.round(fwd)),
        };
      }
    }
    return best || { landmark: LANDMARKS[0], distM: 0 };
  }

  function getSurfaceType(s, lateral) {
    const wInfo = getWaterCrossingInfo(s, lateral);
    if (wInfo.inWater) return 'wet';
    if (Math.abs(lateral) > ASPHALT_HALF_WIDTH + 0.15) return 'gravel';
    const ws = wrapS(s);
    if (ws >= 3240 && ws <= 3680) return 'snow';
    return 'asphalt';
  }

  function getSurfaceBump(s, lateral = 0) {
    if (!noiseEnabled) return 0;
    const base = noise.fbm2D(s * 0.085, lateral * 0.24, 3, 2.0, 0.5) - 0.5;
    const offRoad = smoothstep(ASPHALT_HALF_WIDTH - 0.2, SHOULDER_HALF_WIDTH, Math.abs(lateral));
    const wInfo = getWaterCrossingInfo(s, lateral);
    const amp = 0.018 + offRoad * 0.075 + (wInfo.inWater ? 0.055 : 0);
    return base * amp;
  }

  let normalsEnabled = true;
  let roughnessEnabled = true;

  function setPbrOptions({ normals = true, roughness = true } = {}) {
    normalsEnabled = Boolean(normals);
    roughnessEnabled = Boolean(roughness);
    for (let i = 0; i < pbrTrackedMats.length; i += 1) {
      const m = pbrTrackedMats[i];
      const maps = m.userData._pbrMaps;
      if (!maps) continue;
      m.normalMap = normalsEnabled ? maps.normalMap || null : null;
      m.roughnessMap = roughnessEnabled ? maps.roughnessMap || null : null;
      m.needsUpdate = true;
    }
    if (terrainMat.splatUniforms && terrainMat.splatUniforms.uNormalStrength) {
      terrainMat.splatUniforms.uNormalStrength.value = normalsEnabled ? 0.72 : 0.0;
    }
    if (massifMat.splatUniforms && massifMat.splatUniforms.uNormalStrength) {
      massifMat.splatUniforms.uNormalStrength.value = normalsEnabled ? 1.12 : 0.0;
    }
  }

  function setNoiseEnabled(on) {
    noiseEnabled = Boolean(on);
  }

  function setShadowsEnabled(on) {
    const en = Boolean(on);
    for (let i = 0; i < shadowCasterMeshes.length; i += 1) {
      shadowCasterMeshes[i].castShadow = en;
    }
  }

  function setContactAoVisible(on) {
    aoInst.visible = Boolean(on);
  }

  function setVolumetricEnabled(on) {
    sunShafts.mesh.visible = Boolean(on);
  }

  function update(dt, elapsedTime, updateOpts = {}) {
    if (!updateOpts.windHandled) {
      foliageFactory.updateWind(dt);
    }
    prayerFlagUniforms.uTime.value = elapsedTime;
    sunShafts.uniforms.uTime.value = elapsedTime;
    if (pangongWaterMat && pangongWaterMat.uniforms && pangongWaterMat.uniforms.uTime) {
      pangongWaterMat.uniforms.uTime.value = elapsedTime;
    }

    for (let p = 0; p < prayerWheelInstances.length; p += 1) {
      const groupInfo = prayerWheelInstances[p];
      for (let i = 0; i < groupInfo.coords.length; i += 1) {
        const c = groupInfo.coords[i];
        dummy.position.set(c.x, c.y, c.z);
        dummy.rotation.set(0, elapsedTime * 1.45 + c.phase, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        groupInfo.inst.setMatrixAt(i, dummy.matrix);
      }
      groupInfo.inst.instanceMatrix.needsUpdate = true;
    }
  }

  function getMinimapData() {
    const pts = [];
    for (let i = 0; i < ROAD_SEGS; i += 4) {
      const sp = roadSamples[i];
      pts.push({ x: sp.x, z: sp.z, s: (i / ROAD_SEGS) * totalLength });
    }
    return {
      bounds: { minX, maxX, minZ, maxZ },
      points: pts,
      lake: { x: lakeZone.x, z: lakeZone.z, width: lakeZone.width, height: lakeZone.height },
      water: { x: waterZone.x, z: waterZone.z },
      landmarks: LANDMARKS.map((lm) => {
        const sp = road.sampleAt(lm.s);
        return { id: lm.id, x: sp.x, z: sp.z, s: lm.s };
      }),
    };
  }

  function getRealismStats() {
    return {
      proceduralNoise: noiseEnabled,
      normalMaps: normalsEnabled ? pbrSets.length + 2 : 0,
      roughnessMaps: roughnessEnabled ? pbrSets.length + 2 : 0,
      contactAoCount: aoInst.visible ? aoEntries.length : 0,
      volumetricShafts: sunShafts.mesh.visible ? sunShafts.count : 0,
      pineCount: allTrees.length,
      planarCount: planarHandles.length,
    };
  }

  function dispose() {
    if (group.parent) group.parent.remove(group);
    foliageFactory.dispose();
    undergrowth.dispose();
    for (let i = 0; i < pbrSets.length; i += 1) {
      if (pbrSets[i] && typeof pbrSets[i].dispose === 'function') pbrSets[i].dispose();
    }
    for (let i = 0; i < ownedGeometries.length; i += 1) ownedGeometries[i].dispose();
    for (let i = 0; i < ownedMaterials.length; i += 1) ownedMaterials[i].dispose();
    for (let i = 0; i < ownedTextures.length; i += 1) ownedTextures[i].dispose();
  }

  return {
    group,
    road,
    length: totalLength,
    closureErrorM,
    noise,
    foliageFactory,
    pbrSets,
    waterZone,
    lakeZone,
    wrapS,
    signedDeltaS,
    sampleAt: (s, out) => road.sampleAt(wrapS(s), out),
    getSectorAt,
    getAltitudeAtS,
    getTempAtS,
    getNextLandmarkInfo,
    isInTunnel,
    getWaterCrossingInfo,
    getNearestPetrolStation,
    getSurfaceType,
    getSurfaceBump,
    initPlanarReflections,
    setNoiseEnabled,
    setPbrOptions,
    setShadowsEnabled,
    setContactAoVisible,
    setVolumetricEnabled,
    update,
    getMinimapData,
    getRealismStats,
    dispose,
  };
}
