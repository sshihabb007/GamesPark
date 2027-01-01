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

function mergeGeometriesSimple(geos, disposeInputs = true) {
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
      const px = pos.getX(v);
      const py = pos.getY(v);
      const pz = pos.getZ(v);
      positions[p3] = Number.isFinite(px) ? px : 0;
      positions[p3 + 1] = Number.isFinite(py) ? py : 0;
      positions[p3 + 2] = Number.isFinite(pz) ? pz : 0;

      const nx = norm ? norm.getX(v) : 0;
      const ny = norm ? norm.getY(v) : 1;
      const nz = norm ? norm.getZ(v) : 0;
      const nLen = Math.hypot(nx, ny, nz);
      if (Number.isFinite(nLen) && nLen > 1e-6) {
        normals[p3] = nx / nLen;
        normals[p3 + 1] = ny / nLen;
        normals[p3 + 2] = nz / nLen;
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
      const src = g.index.array;
      for (let j = 0; j < iCount; j += 1) {
        indices[iOff + j] = src[j] + vOff;
      }
    } else {
      for (let j = 0; j < iCount; j += 1) {
        indices[iOff + j] = vOff + j;
      }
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
export const ASPHALT_HALF_WIDTH = 4.45;
export const SHOULDER_HALF_WIDTH = 6.2;

const RAW_ALPINE_WAYPOINTS = [
  [0, 3.0, 0],
  [0, 3.0, -90],
  [8, 3.0, -185],
  [36, 3.0, -268],
  [86, 4.6, -338],
  [162, 8.5, -384],
  [248, 13.5, -396],
  [334, 18.2, -372],
  [408, 22.8, -322],
  [468, 25.0, -248],
  [496, 25.0, -158],
  [486, 25.0, -68],
  [446, 22.4, 16],
  [386, 17.5, 84],
  [324, 12.2, 134],
  [272, 7.6, 186],
  [226, 4.2, 246],
  [164, 2.6, 294],
  [88, 2.6, 310],
  [12, 2.6, 294],
  [-48, 2.8, 248],
  [-74, 3.2, 176],
  [-56, 3.2, 102],
  [-18, 3.0, 48],
];

function buildScaledAlpineSpline() {
  const probe = new SplineRoad({
    points: RAW_ALPINE_WAYPOINTS,
    closed: true,
    width: ROAD_WIDTH,
    lutSamplesPerSeg: 32,
  });
  const rawLen = probe._totalLength;
  const targetLen = 2400.0;
  const scaleXZ = targetLen / Math.max(100, rawLen);
  const scaledPts = RAW_ALPINE_WAYPOINTS.map(([x, y, z]) => [x * scaleXZ, y, z * scaleXZ]);
  const road = new SplineRoad({
    points: scaledPts,
    closed: true,
    width: ROAD_WIDTH,
    lutSamplesPerSeg: 40,
  });
  return { road, totalLength: road._totalLength };
}

const BOOT_SPLINE = buildScaledAlpineSpline();
export const TRACK_LENGTH = Number(BOOT_SPLINE.totalLength.toFixed(2));

function createHighwaySignTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([20, 74, 50, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#164d38');
  bg.addColorStop(1, '#0d3324');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let i = 0; i < 420; i += 1) {
    const rx = (i * 197) % 1024;
    const ry = (i * 89) % 256;
    ctx.fillRect(rx, ry, 3, 2);
  }

  ctx.strokeStyle = '#e5ece8';
  ctx.lineWidth = 10;
  ctx.strokeRect(16, 16, 992, 224);

  ctx.fillStyle = '#e6b85c';
  ctx.font = '900 31px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('▲  ELEV 2,140 M  ·  SCENIC TIMBER CIRCUIT  ▲', 512, 62);

  ctx.fillStyle = '#f3f6f4';
  ctx.font = '900 76px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('MHS ALPINE PASS', 512, 138);

  ctx.fillStyle = '#b4d8c6';
  ctx.font = '800 27px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('ROUTE 07  ·  2.4 KM LOOP  ·  PINE LOOKOUT & EMERALD LAKE', 512, 206);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createRoadContactAoTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([8, 12, 10, 180]), 1, 1, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s * 0.5, s * 0.5, 4, s * 0.5, s * 0.5, s * 0.49);
  g.addColorStop(0, 'rgba(4,7,5,0.78)');
  g.addColorStop(0.58, 'rgba(5,9,7,0.42)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function buildChaletStonePBR() {
  return createGaussianSobelPBR({
    size: 512,
    repeatX: 3.5,
    repeatY: 3.5,
    anisotropy: 6,
    smoothPasses: 1,
    normalStrength: 1.35,
    seed: 3613,
    draw(ctx, w, h, helpers) {
      const { height, roughness, tileFbm, clamp: cl, lerp: lp, smoothstep: ss } = helpers;
      const img = HAS_DOM ? ctx.createImageData(w, h) : null;
      const rows = 12;

      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const row = y * w;
        const rowIdx = Math.floor(v * rows);
        const rowV = v * rows - rowIdx;
        const rowShift = ((Math.imul(rowIdx + 5, 2654435761) >>> 0) % 100) / 100;
        const rowCols = 5 + (rowIdx % 3);
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const idx = row + x;
          const wobble = (tileFbm(u, v, 8, 8, 2, 3623) - 0.5) * 0.08;
          const su = (u + rowShift + wobble) * rowCols;
          const colIdx = Math.floor(su);
          const colU = su - colIdx;

          const stoneRnd = ((Math.imul(colIdx + 3, 73856093) ^ Math.imul(rowIdx + 7, 19349663)) >>> 0) / 4294967296;
          const grit = tileFbm(u, v, 24, 24, 3, 3617);
          const moss = ss(0.64, 0.86, tileFbm(u, v, 6, 6, 2, 3643));
          const edgeX = ss(0.022, 0.078, Math.min(colU, 1 - colU));
          const edgeY = ss(0.032, 0.095, Math.min(rowV, 1 - rowV));
          const mask = edgeX * edgeY;

          const warmTone = (stoneRnd - 0.5) * 32 + (grit - 0.5) * 20;
          const stoneR = 104 + warmTone;
          const stoneG = 101 + warmTone * 0.94;
          const stoneB = 95 + warmTone * 0.84;
          const mortarL = 82 + (grit - 0.5) * 14;
          let r = lp(mortarL + 2, stoneR, mask);
          let g = lp(mortarL + 1, stoneG, mask);
          let b = lp(mortarL - 2, stoneB, mask);
          r = lp(r, 64, moss * 0.34);
          g = lp(g, 76, moss * 0.38);
          b = lp(b, 50, moss * 0.34);

          height[idx] = cl(lp(0.32, 0.64 + (grit - 0.5) * 0.20 + (stoneRnd - 0.5) * 0.10, mask), 0, 1);
          roughness[idx] = cl(lp(0.95, 0.89 + (grit - 0.5) * 0.06, mask), 0.84, 0.98);

          if (img) {
            const o = idx * 4;
            img.data[o] = cl(Math.round(r), 0, 255);
            img.data[o + 1] = cl(Math.round(g), 0, 255);
            img.data[o + 2] = cl(Math.round(b), 0, 255);
            img.data[o + 3] = 255;
          }
        }
      }
      if (img) ctx.putImageData(img, 0, 0);
    },
  });
}

function buildCedarShinglePBR() {
  return createGaussianSobelPBR({
    size: 256,
    repeatX: 4,
    repeatY: 3,
    anisotropy: 6,
    smoothPasses: 1,
    normalStrength: 2.3,
    seed: 3631,
    draw(ctx, w, h, helpers) {
      const { height, roughness, tileFbm, clamp: cl, smoothstep: ss } = helpers;
      const img = HAS_DOM ? ctx.createImageData(w, h) : null;
      const rows = 10;
      const cols = 8;

      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const row = y * w;
        const rowIdx = Math.floor(v * rows);
        const rowV = v * rows - rowIdx;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const idx = row + x;
          const su = u * cols + (rowIdx % 2) * 0.5;
          const colIdx = Math.floor(su) % cols;
          const colU = su - Math.floor(su);

          const rnd = ((Math.imul(colIdx + 11, 2654435761) ^ Math.imul(rowIdx + 5, 2246822519)) >>> 0) / 4294967296;
          const grain = tileFbm(u * 2.5, v * 0.6, 20, 6, 3, 3637);
          const seamX = ss(0.02, 0.06, Math.min(colU, 1 - colU));
          const lapShadow = ss(0.0, 0.16, rowV);
          const shade = (0.76 + rnd * 0.28 + (grain - 0.5) * 0.18) * (0.64 + 0.36 * lapShadow) * (0.72 + 0.28 * seamX);

          height[idx] = cl((0.26 + rowV * 0.54 + (grain - 0.5) * 0.12) * seamX, 0, 1);
          roughness[idx] = cl(0.90 + (1 - lapShadow) * 0.06 + (grain - 0.5) * 0.05, 0.84, 0.97);

          if (img) {
            const o = idx * 4;
            img.data[o] = cl(Math.round(74 * shade), 0, 255);
            img.data[o + 1] = cl(Math.round(56 * shade), 0, 255);
            img.data[o + 2] = cl(Math.round(46 * shade), 0, 255);
            img.data[o + 3] = 255;
          }
        }
      }
      if (img) ctx.putImageData(img, 0, 0);
    },
  });
}

function createWBeamSegmentGeometry() {
  const profile = [
    [-0.045, -0.155],
    [0.042, -0.125],
    [0.042, -0.042],
    [-0.028, 0.0],
    [0.042, 0.042],
    [0.042, 0.125],
    [-0.045, 0.155],
    [-0.056, 0.145],
    [0.026, 0.118],
    [0.026, 0.048],
    [-0.044, 0.0],
    [0.026, -0.048],
    [0.026, -0.118],
    [-0.056, -0.145],
  ];

  const n = profile.length;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < n; i += 1) {
    const p0 = profile[i];
    const p1 = profile[(i + 1) % n];
    const v0 = i / n;
    const v1 = (i + 1) / n;
    const base = positions.length / 3;

    positions.push(
      p0[0], p0[1], -0.5,
      p1[0], p1[1], -0.5,
      p1[0], p1[1], 0.5,
      p0[0], p0[1], 0.5
    );
    uvs.push(
      0, v0,
      0, v1,
      1, v1,
      1, v0
    );
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createGuardrailPostGeometry() {
  const parts = [];

  const web = new THREE.BoxGeometry(0.026, 0.88, 0.088);
  web.translate(0, 0.44, 0);
  parts.push(web);

  const flangeFront = new THREE.BoxGeometry(0.092, 0.88, 0.018);
  flangeFront.translate(0, 0.44, 0.044);
  parts.push(flangeFront);

  const flangeBack = new THREE.BoxGeometry(0.092, 0.88, 0.018);
  flangeBack.translate(0, 0.44, -0.044);
  parts.push(flangeBack);

  const spacer = new THREE.BoxGeometry(0.11, 0.24, 0.11);
  spacer.translate(0.045, 0.64, 0);
  parts.push(spacer);

  const bolt = new THREE.CylinderGeometry(0.016, 0.016, 0.04, 6);
  bolt.rotateZ(Math.PI * 0.5);
  bolt.translate(0.105, 0.64, 0);
  parts.push(bolt);

  return mergeGeometriesSimple(parts, true);
}

function createDelineatorPostGeometry() {
  const geo = new THREE.BoxGeometry(0.115, 1.02, 0.068, 1, 2, 1);
  geo.translate(0, 0.51, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    if (y > 0.96) {
      pos.setY(i, y + (x > 0 ? 0.06 : -0.06));
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function createAlpineMassifRingGeometry(terCx, terCz, roadSamples, noise, rand) {
  const massifParts = [];
  const peakCount = 22;

  function minDistToRoad(wx, wz) {
    let bestD2 = Infinity;
    for (let i = 0; i < roadSamples.length; i += 4) {
      const sp = roadSamples[i];
      const dx = wx - sp.x;
      const dz = wz - sp.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) bestD2 = d2;
    }
    return Math.sqrt(bestD2);
  }

  for (let i = 0; i < peakCount; i += 1) {
    const ang = (i / peakCount) * TAU + (rand() - 0.5) * 0.06;
    const rad = 635 + rand() * 145;
    const px = terCx + Math.cos(ang) * rad;
    const pz = terCz + Math.sin(ang) * rad;
    const radius = 215 + rand() * 85;
    const peakHeight = 112 + rand() * 96;
    const yaw = ang + Math.PI * 0.5 + (rand() - 0.5) * 0.32;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const seedOff = i * 31.7 + 13.3;

    const segs = 32;
    const spanX = radius * 2.65;
    const spanZ = radius * 1.45;
    const g = new THREE.PlaneGeometry(spanX, spanZ, segs, segs);
    g.rotateX(-Math.PI * 0.5);
    const pos = g.attributes.position;

    const crestNodes = [
      { x: -radius * 0.88, z: (rand() - 0.5) * radius * 0.22, h: peakHeight * (0.46 + rand() * 0.26) },
      { x: -radius * 0.46, z: (rand() - 0.5) * radius * 0.18, h: peakHeight * (0.76 + rand() * 0.26) },
      { x: -radius * 0.12, z: (rand() - 0.5) * radius * 0.16, h: peakHeight * (0.62 + rand() * 0.22) },
      { x: radius * 0.18, z: (rand() - 0.5) * radius * 0.18, h: peakHeight * (0.94 + rand() * 0.16) },
      { x: radius * 0.56, z: (rand() - 0.5) * radius * 0.20, h: peakHeight * (0.68 + rand() * 0.28) },
      { x: radius * 0.90, z: (rand() - 0.5) * radius * 0.22, h: peakHeight * (0.42 + rand() * 0.24) },
    ];
    const spurs = [
      { x: -radius * 0.34, ang: 0.9 + rand() * 0.55, len: radius * 0.58, h: peakHeight * 0.56 },
      { x: radius * 0.22, ang: -1.1 - rand() * 0.55, len: radius * 0.62, h: peakHeight * 0.62 },
      { x: radius * 0.52, ang: 0.8 + rand() * 0.55, len: radius * 0.52, h: peakHeight * 0.48 },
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
        const fall = clamp(1 - (crestNodes[0].x - lx) / (radius * 0.50), 0, 1);
        crestZ = crestNodes[0].z;
        crestH = crestNodes[0].h * fall * fall;
      } else if (lx > crestNodes[crestNodes.length - 1].x) {
        const last = crestNodes[crestNodes.length - 1];
        const fall = clamp(1 - (lx - last.x) / (radius * 0.50), 0, 1);
        crestZ = last.z;
        crestH = last.h * fall * fall;
      }

      const dzCrest = lz - crestZ;
      const asymWidth = dzCrest >= 0 ? radius * 0.58 : radius * 0.44;
      const across = clamp(1 - Math.abs(dzCrest) / asymWidth, 0, 1);
      let env = crestH * Math.pow(across, 1.35);

      for (let s = 0; s < spurs.length; s += 1) {
        const sp = spurs[s];
        const dx = lx - sp.x;
        const dirX = Math.cos(sp.ang);
        const dirZ = Math.sin(sp.ang);
        const along = dx * dirX + lz * dirZ;
        if (along > -10 && along < sp.len) {
          const perp = Math.abs(-dx * dirZ + lz * dirX);
          const alongFall = clamp(1 - Math.max(0, along) / sp.len, 0, 1);
          const perpFall = clamp(1 - perp / (radius * 0.24), 0, 1);
          const spurH = sp.h * Math.pow(alongFall, 1.15) * Math.pow(perpFall, 1.5);
          if (spurH > env) env = spurH;
        }
      }

      const warpX = noise.fbm2D(wx * 0.0048 + seedOff, wz * 0.0048, 2, 2.0, 0.5) * 44;
      const warpZ = noise.fbm2D(wx * 0.0048, wz * 0.0048 - seedOff, 2, 2.0, 0.5) * 44;
      const ridgeA = noise.ridge2D((wx + warpX) * 0.0082 + seedOff, (wz + warpZ) * 0.0082 - seedOff, 4, 2.15, 0.54);
      const ridgeB = noise.ridge2D(wx * 0.022 - seedOff, wz * 0.022 + seedOff * 0.7, 3, 2.1, 0.52);
      const couloir = Math.abs(Math.sin(lx * 0.036 + ridgeA * 2.8 + seedOff));
      const sawtooth = Math.pow(clamp(ridgeA, 0, 1), 1.35);

      const cragFactor = 0.48 + sawtooth * 0.62 + (ridgeB - 0.5) * 0.34 - (1 - couloir) * 0.16;
      const borderX = Math.abs(lx) / (spanX * 0.5);
      const borderZ = Math.abs(lz) / (spanZ * 0.5);
      const skirtFade = 1 - smoothstep(0.74, 1.0, Math.max(borderX, borderZ));
      const roadClear = smoothstep(110.0, 235.0, minDistToRoad(wx, wz));
      const wy = env * clamp(cragFactor, 0.28, 1.35) * skirtFade * roadClear - 22.0 - (1 - skirtFade * roadClear) * 18.0;

      pos.setXYZ(k, wx, wy, wz);
    }

    g.computeVertexNormals();
    massifParts.push(g);
  }

  return mergeGeometriesSimple(massifParts, true);
}

function buildDetailedAlpineChalet({
  name,
  x,
  y,
  z,
  yaw,
  scale = 1,
  stoneMat,
  timberMat,
  darkTimberMat,
  shingleMat,
  winGlowMat,
  windowFrameMat,
  regGeo,
  shadowCasterMeshes,
}) {
  const chalet = new THREE.Group();
  chalet.name = name;
  chalet.position.set(x, y, z);
  chalet.rotation.y = yaw;
  chalet.scale.setScalar(scale);

  const W = 11.4;
  const D = 8.4;
  const baseH = 12.6;
  const floorY = 1.65;
  const wallH = 4.4;
  const gableH = 3.4;

  const stoneBaseParts = [];
  const foundation = new THREE.BoxGeometry(W + 0.65, baseH, D + 0.65);
  foundation.translate(0, floorY - baseH * 0.5, 0);
  stoneBaseParts.push(foundation);

  const deckRetaining = new THREE.BoxGeometry(W + 1.4, baseH * 0.85, 3.0);
  deckRetaining.translate(0, floorY - baseH * 0.425, D * 0.5 + 1.3);
  stoneBaseParts.push(deckRetaining);

  const chimney = new THREE.BoxGeometry(1.15, 3.6, 1.15);
  chimney.translate(-2.9, floorY + wallH + 2.0, -1.6);
  stoneBaseParts.push(chimney);

  const chimneyCap = new THREE.BoxGeometry(1.42, 0.22, 1.42);
  chimneyCap.translate(-2.9, floorY + wallH + 3.85, -1.6);
  stoneBaseParts.push(chimneyCap);

  const stoneMesh = new THREE.Mesh(regGeo(mergeGeometriesSimple(stoneBaseParts, true)), stoneMat);
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  shadowCasterMeshes.push(stoneMesh);
  chalet.add(stoneMesh);

  const timberParts = [];
  const mainBody = new THREE.BoxGeometry(W, wallH, D);
  mainBody.translate(0, floorY + wallH * 0.5, 0);
  timberParts.push(mainBody);

  const gableShape = new THREE.Shape();
  gableShape.moveTo(-W * 0.5, 0);
  gableShape.lineTo(W * 0.5, 0);
  gableShape.lineTo(0, gableH);
  gableShape.closePath();

  const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: D,
    bevelEnabled: false,
  });
  gableGeo.translate(0, floorY + wallH, -D * 0.5);
  timberParts.push(gableGeo);

  const balconyDeck = new THREE.BoxGeometry(W + 1.1, 0.34, 2.5);
  balconyDeck.translate(0, floorY + 2.25, D * 0.5 + 1.15);
  timberParts.push(balconyDeck);

  const lowerDeck = new THREE.BoxGeometry(W + 1.8, 0.42, 3.2);
  lowerDeck.translate(0, floorY + 0.16, D * 0.5 + 1.5);
  timberParts.push(lowerDeck);

  const railTop = new THREE.BoxGeometry(W + 1.0, 0.12, 0.14);
  railTop.translate(0, floorY + 3.22, D * 0.5 + 2.28);
  timberParts.push(railTop);

  for (let bx = -5.2; bx <= 5.21; bx += 0.86) {
    const picket = new THREE.BoxGeometry(0.11, 0.92, 0.08);
    picket.translate(bx, floorY + 2.74, D * 0.5 + 2.28);
    timberParts.push(picket);
  }

  for (const sx of [-4.8, -1.6, 1.6, 4.8]) {
    const knee = new THREE.BoxGeometry(0.24, 1.55, 0.24);
    knee.rotateX(-0.62);
    knee.translate(sx, floorY + 1.62, D * 0.5 + 0.65);
    timberParts.push(knee);
  }

  const timberMesh = new THREE.Mesh(regGeo(mergeGeometriesSimple(timberParts, true)), timberMat);
  timberMesh.castShadow = true;
  timberMesh.receiveShadow = true;
  shadowCasterMeshes.push(timberMesh);
  chalet.add(timberMesh);

  const darkTrimParts = [];
  for (const sx of [-W * 0.5, W * 0.5]) {
    for (const sz of [-D * 0.5, D * 0.5]) {
      const post = new THREE.BoxGeometry(0.36, wallH + 0.12, 0.36);
      post.translate(sx, floorY + wallH * 0.5, sz);
      darkTrimParts.push(post);
    }
  }

  const ridgeBeam = new THREE.BoxGeometry(0.34, 0.38, D + 3.1);
  ridgeBeam.translate(0, floorY + wallH + gableH + 0.08, 0.15);
  darkTrimParts.push(ridgeBeam);

  for (const side of [-1, 1]) {
    const purlin = new THREE.BoxGeometry(0.28, 0.28, D + 2.9);
    purlin.translate(side * (W * 0.28), floorY + wallH + gableH * 0.48, 0.15);
    darkTrimParts.push(purlin);
  }

  const winPositions = [
    [-3.4, floorY + 1.45, D * 0.5 + 0.03, 1.5, 1.25],
    [0.0, floorY + 1.45, D * 0.5 + 0.03, 1.7, 1.35],
    [3.4, floorY + 1.45, D * 0.5 + 0.03, 1.5, 1.25],
    [-2.5, floorY + 3.45, D * 0.5 + 0.03, 1.45, 1.2],
    [2.5, floorY + 3.45, D * 0.5 + 0.03, 1.45, 1.2],
    [0.0, floorY + wallH + 1.25, D * 0.5 + 0.03, 1.3, 1.1],
  ];

  const glowParts = [];
  const frameParts = [];

  for (let i = 0; i < winPositions.length; i += 1) {
    const [wx, wy, wz, ww, wh] = winPositions[i];
    const trimT = 0.13;
    const frameD = 0.18;

    const topBar = new THREE.BoxGeometry(ww + trimT * 2, trimT, frameD);
    topBar.translate(wx, wy + wh * 0.5 + trimT * 0.5, wz + 0.04);
    frameParts.push(topBar);

    const botBar = new THREE.BoxGeometry(ww + trimT * 2, trimT, frameD);
    botBar.translate(wx, wy - wh * 0.5 - trimT * 0.5, wz + 0.04);
    frameParts.push(botBar);

    const leftJamb = new THREE.BoxGeometry(trimT, wh, frameD);
    leftJamb.translate(wx - ww * 0.5 - trimT * 0.5, wy, wz + 0.04);
    frameParts.push(leftJamb);

    const rightJamb = new THREE.BoxGeometry(trimT, wh, frameD);
    rightJamb.translate(wx + ww * 0.5 + trimT * 0.5, wy, wz + 0.04);
    frameParts.push(rightJamb);

    const sill = new THREE.BoxGeometry(ww + 0.44, 0.14, 0.34);
    sill.translate(wx, wy - wh * 0.5 - 0.13, wz + 0.08);
    darkTrimParts.push(sill);

    for (const shSide of [-1, 1]) {
      const shutter = new THREE.BoxGeometry(ww * 0.34, wh + 0.10, 0.08);
      shutter.translate(wx + shSide * (ww * 0.68 + 0.16), wy, wz + 0.08);
      darkTrimParts.push(shutter);
    }

    const vMullion = new THREE.BoxGeometry(0.08, wh, 0.06);
    vMullion.translate(wx, wy, wz + 0.095);
    frameParts.push(vMullion);
    const hMullion = new THREE.BoxGeometry(ww, 0.08, 0.06);
    hMullion.translate(wx, wy, wz + 0.095);
    frameParts.push(hMullion);

    const pane = new THREE.PlaneGeometry(ww, wh);
    pane.translate(wx, wy, wz + 0.065);
    glowParts.push(pane);
  }

  const trimMesh = new THREE.Mesh(regGeo(mergeGeometriesSimple(darkTrimParts, true)), darkTimberMat);
  trimMesh.castShadow = true;
  trimMesh.receiveShadow = true;
  shadowCasterMeshes.push(trimMesh);
  chalet.add(trimMesh);

  const frameMesh = new THREE.Mesh(regGeo(mergeGeometriesSimple(frameParts, true)), windowFrameMat);
  chalet.add(frameMesh);

  const glowMesh = new THREE.Mesh(regGeo(mergeGeometriesSimple(glowParts, true)), winGlowMat);
  chalet.add(glowMesh);

  const roofSlopeAngle = Math.atan2(gableH, W * 0.5);
  const halfSpan = Math.hypot(W * 0.5, gableH) + 1.55;
  const roofDepth = D + 3.2;
  const roofParts = [];

  for (const side of [-1, 1]) {
    const slab = new THREE.BoxGeometry(halfSpan, 0.28, roofDepth);
    slab.rotateZ(-side * roofSlopeAngle);
    const midX = side * (halfSpan * 0.5 - 0.06) * Math.cos(roofSlopeAngle);
    const midY = floorY + wallH + gableH + 0.24 - (halfSpan * 0.5 - 0.06) * Math.sin(roofSlopeAngle);
    slab.translate(midX, midY, 0.12);
    roofParts.push(slab);
  }

  const ridgeCap = new THREE.BoxGeometry(0.48, 0.24, roofDepth + 0.08);
  ridgeCap.translate(0, floorY + wallH + gableH + 0.34, 0.12);
  roofParts.push(ridgeCap);

  const roofMesh = new THREE.Mesh(regGeo(mergeGeometriesSimple(roofParts, true)), shingleMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  shadowCasterMeshes.push(roofMesh);
  chalet.add(roofMesh);

  return chalet;
}

function buildTrackSunShafts(road, sunDir) {
  const sDir = sunDir && sunDir.isVector3
    ? sunDir.clone().normalize()
    : new THREE.Vector3(-0.46, 0.28, -0.84).normalize();

  const shaftSList = [140, 360, 580, 820, 1060, 1290, 1510, 1790, 2040, 2240];
  const positions = [];
  const uvs = [];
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

  for (let i = 0; i < shaftSList.length; i += 1) {
    road.sampleAt(shaftSList[i], sp);
    const sideOff = (i % 2 === 0 ? -1 : 1) * 4.5;
    const cx = sp.x + sp.rx * sideOff;
    const cy = sp.y + 13.5;
    const cz = sp.z + sp.rz * sideOff;
    const hw = 5.4;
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
        phases.push(i * 1.37 + card * 0.8);
      }
      indices.push(vBase, vBase + 1, vBase + 2, vBase, vBase + 2, vBase + 3);
      vBase += 4;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
  geo.setIndex(indices);

  const uniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0.068 },
    uColor: { value: new THREE.Color(0xffd28a) },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      attribute float aPhase;
      varying vec2 vUv;
      varying float vPhase;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vPhase = aPhase;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying float vPhase;
      varying vec3 vWorldPos;
      void main() {
        float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
        float softAcross = pow(clamp(across, 0.0001, 1.0), 2.4);
        float along = smoothstep(0.03, 0.34, vUv.y) * smoothstep(0.98, 0.22, vUv.y);
        float mote = 0.76 + 0.24 * sin(vUv.x * 8.0 + vUv.y * 5.0 - uTime * 0.42 + vPhase);
        float camDist = length(cameraPosition - vWorldPos);
        float nearFade = smoothstep(8.0, 22.0, camDist);
        float farFade = 1.0 - smoothstep(130.0, 260.0, camDist);
        float alpha = softAcross * along * mote * nearFade * farFade * uOpacity;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'alpine-sun-shafts';
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return {
    mesh,
    geo,
    mat,
    uniforms,
    count: shaftSList.length,
  };
}

export function createAlpineMountainTrack(opts = {}) {
  const { road, totalLength } = buildScaledAlpineSpline();
  const noise = new PerlinNoise2D(3507);
  const rand = mulberry32(3509);
  const sunDir = opts.sunDir || new THREE.Vector3(-0.46, 0.28, -0.84).normalize();

  const group = new THREE.Group();
  group.name = 'alpine-mountain-track';

  const ownedGeometries = [];
  const ownedMaterials = [];
  const ownedTextures = [];
  const pbrTrackedMats = [];
  const shadowCasterMeshes = [];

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
    seed: 3511,
  });
  const woodPbr = createGaussianSobelPBR({
    preset: 'wood-counter',
    size: 256,
    repeatX: 2,
    repeatY: 1,
    seed: 3541,
  });
  const steelPbr = createGaussianSobelPBR({
    preset: 'chrome-metal',
    color: 0xaab2ba,
    size: 256,
    repeatX: 4,
    repeatY: 1,
    seed: 3547,
  });
  const stonePbr = buildChaletStonePBR();
  const shinglePbr = buildCedarShinglePBR();

  const foliageFactory = createBotanicalFoliageFactory({
    size: 512,
    anisotropy: 4,
    windStrength: 0.17,
  });
  const pineSpecA = foliageFactory.buildTreeSpec('alpine-pine', { seed: 3501 });
  const pineSpecB = foliageFactory.buildTreeSpec('alpine-pine', { seed: 3589 });
  const pineBarkPbr = foliageFactory.getBarkPBR('pine-bark');
  const pineFoliagePbr = foliageFactory.getFoliagePBR('alpine-pine');

  const undergrowth = createRoadsideUndergrowthAssets('alpine', {
    size: 512,
    anisotropy: 4,
    sharedWindUniforms: foliageFactory.windUniforms,
    windStrength: 0.22,
  });

  const pbrSets = [roadPbr, woodPbr, steelPbr, stonePbr, shinglePbr, pineBarkPbr, pineFoliagePbr];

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

  const puddle1S = 145;
  const puddle2S = 1140;
  const lakeS = 1860;

  const puddle1Sample = road.sampleAt(puddle1S);
  const puddle2Sample = road.sampleAt(puddle2S);
  const lakeRoadSample = road.sampleAt(lakeS);

  const puddleZones = Object.freeze([
    Object.freeze({
      id: 'runoff-puddle-1',
      s: puddle1S,
      halfLen: 11.5,
      latCenter: 0.4,
      halfWidth: 4.1,
      x: puddle1Sample.x,
      y: puddle1Sample.y,
      z: puddle1Sample.z,
      yaw: puddle1Sample.yaw,
    }),
    Object.freeze({
      id: 'runoff-puddle-2',
      s: puddle2S,
      halfLen: 11.5,
      latCenter: -0.4,
      halfWidth: 4.1,
      x: puddle2Sample.x,
      y: puddle2Sample.y,
      z: puddle2Sample.z,
      yaw: puddle2Sample.yaw,
    }),
  ]);

  const lakeCenterX = lakeRoadSample.x + lakeRoadSample.rx * 66;
  const lakeCenterZ = lakeRoadSample.z + lakeRoadSample.rz * 66;
  const lakeWaterY = lakeRoadSample.y - 1.35;
  const lakeZone = Object.freeze({
    id: 'alpine-lake',
    s: lakeS,
    x: lakeCenterX,
    y: lakeWaterY,
    z: lakeCenterZ,
    width: 145,
    height: 118,
  });

  const ROAD_SEGS = 480;
  const roadSamples = new Array(ROAD_SEGS);
  for (let i = 0; i < ROAD_SEGS; i += 1) {
    roadSamples[i] = road.sampleAt((i / ROAD_SEGS) * totalLength);
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < ROAD_SEGS; i += 1) {
    const s = roadSamples[i];
    if (s.x < minX) minX = s.x;
    if (s.x > maxX) maxX = s.x;
    if (s.z < minZ) minZ = s.z;
    if (s.z > maxZ) maxZ = s.z;
  }

  const roadPos = [];
  const roadUvs = [];
  const roadIdx = [];
  const roadCross = [
    { lat: -SHOULDER_HALF_WIDTH - 2.4, dy: -0.95, u: 0.0 },
    { lat: -SHOULDER_HALF_WIDTH, dy: -0.10, u: 0.04 },
    { lat: -ASPHALT_HALF_WIDTH, dy: 0.0, u: 0.088 },
    { lat: 0, dy: 0.035, u: 0.5 },
    { lat: ASPHALT_HALF_WIDTH, dy: 0.0, u: 0.912 },
    { lat: SHOULDER_HALF_WIDTH, dy: -0.10, u: 0.96 },
    { lat: SHOULDER_HALF_WIDTH + 2.4, dy: -0.95, u: 1.0 },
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
      normalScale: new THREE.Vector2(0.52, 0.52),
      roughnessMap: roadPbr.roughnessMap,
      roughness: 1.0,
      metalness: 0.02,
    }),
    roadPbr
  );
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.name = 'alpine-road-ribbon';
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  function nearestRoadMetric(wx, wz) {
    let bestD2 = Infinity;
    let bestSample = roadSamples[0];
    for (let i = 0; i < ROAD_SEGS; i += 3) {
      const sp = roadSamples[i];
      const dx = wx - sp.x;
      const dz = wz - sp.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestSample = sp;
      }
    }
    return { dist: Math.sqrt(bestD2), roadY: bestSample.y };
  }

  function getElevationAt(wx, wz) {
    const m = nearestRoadMetric(wx, wz);
    const corridorBlend = smoothstep(SHOULDER_HALF_WIDTH + 2.0, 40.0, m.dist);

    const hill =
      noise.fbm2D(wx * 0.0040, wz * 0.0040, 4, 2.0, 0.5) * 30.0 +
      noise.ridge2D(wx * 0.0020 + 3.1, wz * 0.0020 - 1.7, 3, 2.1, 0.5) * 24.0 +
      4.2;

    const lakeDist = Math.hypot((wx - lakeCenterX) / 76, (wz - lakeCenterZ) / 62);
    const lakeCarve = 1 - smoothstep(0.62, 1.18, lakeDist);

    const baseTerrain = m.roadY - 0.55 + corridorBlend * (hill - m.roadY + 7.2);
    return baseTerrain * (1 - lakeCarve) + (lakeWaterY - 3.6) * lakeCarve;
  }

  const terMinX = minX - 240;
  const terMaxX = maxX + 240;
  const terMinZ = minZ - 240;
  const terMaxZ = maxZ + 240;
  const terW = terMaxX - terMinX;
  const terD = terMaxZ - terMinZ;
  const terCx = (terMinX + terMaxX) * 0.5;
  const terCz = (terMinZ + terMaxZ) * 0.5;

  const terrainGeo = regGeo(new THREE.PlaneGeometry(terW, terD, 140, 140));
  terrainGeo.rotateX(-Math.PI * 0.5);
  const tPos = terrainGeo.attributes.position;

  for (let i = 0; i < tPos.count; i += 1) {
    const wx = tPos.getX(i) + terCx;
    const wz = tPos.getZ(i) + terCz;
    const wy = getElevationAt(wx, wz);
    tPos.setXYZ(i, wx, wy, wz);
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = createBiomeSplatTerrain('alpine', {
    size: 512,
    anisotropy: 4,
    uvScale: 0.068,
    cliffUvScale: 0.048,
    slopeStart: 0.17,
    slopeEnd: 0.45,
    peakHeightStart: 35.0,
    peakHeightEnd: 56.0,
    normalStrength: 0.68,
    roughness: 0.95,
    seed: 3571,
  });
  ownedMaterials.push(terrainMat);

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.name = 'alpine-terrain-slopes';
  terrainMat.applyToMesh(terrainMesh);
  group.add(terrainMesh);

  const peakGeo = regGeo(createAlpineMassifRingGeometry(terCx, terCz, roadSamples, noise, rand));
  const peakMat = createBiomeSplatTerrain('alpine', {
    size: 512,
    anisotropy: 4,
    uvScale: 0.016,
    cliffUvScale: 0.012,
    slopeStart: 0.12,
    slopeEnd: 0.30,
    peakHeightStart: 42.0,
    peakHeightEnd: 94.0,
    normalStrength: 1.15,
    roughness: 0.96,
    seed: 3593,
  });
  ownedMaterials.push(peakMat);

  const peakMesh = new THREE.Mesh(peakGeo, peakMat);
  peakMesh.name = 'alpine-granite-massifs';
  peakMat.applyToMesh(peakMesh);
  group.add(peakMesh);

  const chaletPlacements = [
    { name: 'alpine-chalet-lookout', s: 1755, lat: -18.0, yawOffset: Math.PI * 0.5, scale: 1.0 },
    { name: 'alpine-pass-refuge', s: 880, lat: 20.5, yawOffset: -Math.PI * 0.5, scale: 0.88 },
  ];
  const chaletCoords = chaletPlacements.map((cfg) => {
    const sp = road.sampleAt(cfg.s);
    const cx = sp.x + sp.rx * cfg.lat;
    const cz = sp.z + sp.rz * cfg.lat;
    const cyCenter = getElevationAt(cx, cz);
    const cyNear = getElevationAt(cx - sp.rx * Math.sign(cfg.lat) * 4.5, cz - sp.rz * Math.sign(cfg.lat) * 4.5);
    const cy = Math.min(cyCenter, cyNear) + 0.6;
    return { ...cfg, x: cx, y: cy, z: cz, yaw: sp.yaw + cfg.yawOffset };
  });

  function isClearOfChalets(wx, wz, pad = 13.5) {
    for (let i = 0; i < chaletCoords.length; i += 1) {
      if (Math.hypot(wx - chaletCoords[i].x, wz - chaletCoords[i].z) < pad) return false;
    }
    return true;
  }

  const treePositionsA = [];
  const treePositionsB = [];
  const sampleTmp = {};
  for (let s = 10; s < totalLength; s += 6.6) {
    road.sampleAt(s, sampleTmp);
    for (const side of [-1, 1]) {
      const lateral = side * (9.0 + rand() * 25.0);
      const tx = sampleTmp.x + sampleTmp.rx * lateral + (rand() - 0.5) * 3.8;
      const tz = sampleTmp.z + sampleTmp.rz * lateral + (rand() - 0.5) * 3.8;
      const lakeD = Math.hypot((tx - lakeCenterX) / 80, (tz - lakeCenterZ) / 66);
      if (lakeD < 1.05) continue;
      const near = nearestRoadMetric(tx, tz);
      if (near.dist < 8.4) continue;
      if (!isClearOfChalets(tx, tz, 14.0)) continue;
      const ty = getElevationAt(tx, tz);
      const scale = 0.88 + rand() * 0.68;
      const entry = {
        x: tx,
        y: ty,
        z: tz,
        scale,
        rotY: rand() * TAU,
        tiltX: (rand() - 0.5) * 0.06,
        tiltZ: (rand() - 0.5) * 0.06,
      };
      if ((treePositionsA.length + treePositionsB.length) % 2 === 0) {
        treePositionsA.push(entry);
      } else {
        treePositionsB.push(entry);
      }
    }
  }

  const pineCount = treePositionsA.length + treePositionsB.length;
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  function registerBotanicalTrees(spec, list, suffix) {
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
    tInst.name = `alpine-pine-trunks-${suffix}`;
    cInst.name = `alpine-pine-canopies-${suffix}`;
    tInst.castShadow = true;
    tInst.receiveShadow = true;
    cInst.castShadow = true;
    cInst.receiveShadow = true;
    shadowCasterMeshes.push(tInst, cInst);

    for (let i = 0; i < list.length; i += 1) {
      const t = list[i];
      dummy.position.set(t.x, t.y - 0.55, t.z);
      dummy.rotation.order = 'YXZ';
      dummy.rotation.set(t.tiltX, t.rotY, t.tiltZ);
      dummy.scale.set(t.scale, t.scale * (0.92 + (i % 5) * 0.05), t.scale);
      dummy.updateMatrix();
      tInst.setMatrixAt(i, dummy.matrix);
      cInst.setMatrixAt(i, dummy.matrix);

      const shade = 0.85 + ((i * 41) % 100) * 0.0022;
      cTmp.setRGB(shade * 0.96, shade * 1.02, shade * 0.94);
      cInst.setColorAt(i, cTmp);
    }

    tInst.instanceMatrix.needsUpdate = true;
    cInst.instanceMatrix.needsUpdate = true;
    if (cInst.instanceColor) cInst.instanceColor.needsUpdate = true;
    group.add(tInst, cInst);
  }

  registerBotanicalTrees(pineSpecA, treePositionsA, 'a');
  registerBotanicalTrees(pineSpecB, treePositionsB, 'b');

  const grassEntries = [];
  for (let s = 4; s < totalLength; s += 5.2) {
    road.sampleAt(s, sampleTmp);
    for (const side of [-1, 1]) {
      for (let cluster = 0; cluster < 2; cluster += 1) {
        const lat = side * (SHOULDER_HALF_WIDTH + 0.45 + rand() * 5.8);
        const gx = sampleTmp.x + sampleTmp.rx * lat + (rand() - 0.5) * 2.4;
        const gz = sampleTmp.z + sampleTmp.rz * lat + (rand() - 0.5) * 2.4;
        const lakeD = Math.hypot((gx - lakeCenterX) / 76, (gz - lakeCenterZ) / 62);
        if (lakeD < 0.96) continue;
        const near = nearestRoadMetric(gx, gz);
        if (near.dist < SHOULDER_HALF_WIDTH + 0.25) continue;
        const gy = getElevationAt(gx, gz);
        grassEntries.push({
          x: gx,
          y: gy,
          z: gz,
          sx: 0.82 + rand() * 0.72,
          sy: 0.76 + rand() * 0.78,
          rotY: rand() * TAU,
        });
      }
    }
  }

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

  const grassInst = new THREE.InstancedMesh(
    undergrowth.grassGeo,
    undergrowth.grassMat,
    Math.max(1, grassEntries.length)
  );
  grassInst.name = 'alpine-roadside-grass-ferns';
  grassInst.receiveShadow = true;
  for (let i = 0; i < grassEntries.length; i += 1) {
    const g = grassEntries[i];
    dummy.position.set(g.x, g.y - 0.04, g.z);
    dummy.rotation.set(0, g.rotY, 0);
    dummy.scale.set(g.sx, g.sy, g.sx);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);
    const v = 0.86 + ((i * 53) % 100) * 0.0024;
    cTmp.setRGB(v, v * 1.02, v * 0.96);
    grassInst.setColorAt(i, cTmp);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  group.add(grassInst);

  const scatterEntries = [];
  for (let s = 6; s < totalLength; s += 11.0) {
    road.sampleAt(s, sampleTmp);
    for (const side of [-1, 1]) {
      const lat = side * (SHOULDER_HALF_WIDTH + 0.1 + rand() * 7.8);
      const sx = sampleTmp.x + sampleTmp.rx * lat + (rand() - 0.5) * 2.5;
      const sz = sampleTmp.z + sampleTmp.rz * lat + (rand() - 0.5) * 2.5;
      const lakeD = Math.hypot((sx - lakeCenterX) / 76, (sz - lakeCenterZ) / 62);
      if (lakeD < 0.98) continue;
      const near = nearestRoadMetric(sx, sz);
      if (near.dist < ASPHALT_HALF_WIDTH + 0.7) continue;
      const sy = near.dist < SHOULDER_HALF_WIDTH + 0.4 ? near.roadY - 0.06 : getElevationAt(sx, sz);
      scatterEntries.push({
        x: sx,
        y: sy + 0.03,
        z: sz,
        sc: 0.9 + rand() * 0.85,
        rotY: rand() * TAU,
      });
    }
  }

  const scatterInst = new THREE.InstancedMesh(
    undergrowth.scatterGeo,
    undergrowth.scatterMat,
    Math.max(1, scatterEntries.length)
  );
  scatterInst.name = 'alpine-needle-pebble-scatter';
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

  const boulderCoords = [];
  for (let s = 18; s < totalLength; s += 19.5) {
    road.sampleAt(s, sampleTmp);
    const side = Math.floor(s / 19.5) % 2 === 0 ? -1 : 1;
    const lat = side * (SHOULDER_HALF_WIDTH + 1.8 + rand() * 9.2);
    const bx = sampleTmp.x + sampleTmp.rx * lat;
    const bz = sampleTmp.z + sampleTmp.rz * lat;
    const near = nearestRoadMetric(bx, bz);
    if (near.dist < SHOULDER_HALF_WIDTH + 1.35) continue;
    if (!isClearOfChalets(bx, bz, 12.0)) continue;
    const by = getElevationAt(bx, bz);
    boulderCoords.push({
      x: bx,
      y: by,
      z: bz,
      sc: 0.65 + rand() * 1.45,
      rotY: rand() * TAU,
      tiltX: (rand() - 0.5) * 0.35,
      tiltZ: (rand() - 0.5) * 0.35,
    });
  }

  const rockInst = new THREE.InstancedMesh(
    undergrowth.rockGeo,
    undergrowth.rockMat,
    Math.max(1, boulderCoords.length)
  );
  rockInst.name = 'alpine-mossy-granite-boulders';
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  shadowCasterMeshes.push(rockInst);
  for (let i = 0; i < boulderCoords.length; i += 1) {
    const b = boulderCoords[i];
    dummy.position.set(b.x, b.y - b.sc * 0.18, b.z);
    dummy.rotation.set(b.tiltX, b.rotY, b.tiltZ);
    dummy.scale.set(b.sc * 1.24, b.sc * 0.88, b.sc * 1.06);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
  }
  rockInst.instanceMatrix.needsUpdate = true;
  group.add(rockInst);

  const guardPostList = [];
  const guardRailList = [];
  for (let s = 0; s < totalLength; s += 4.5) {
    const a = road.sampleAt(s);
    const b = road.sampleAt(s + 4.5);
    const nearLake = Math.abs(signedDeltaS(s, lakeS)) < 175;
    const isCurve = Math.abs(a.curvature) > 0.0034;
    if (!isCurve && !nearLake) continue;

    for (const side of [-1, 1]) {
      const lat = side * (SHOULDER_HALF_WIDTH + 0.32);
      const ax = a.x + a.rx * lat;
      const ay = a.y - 0.05;
      const az = a.z + a.rz * lat;
      const bx = b.x + b.rx * lat;
      const by = b.y - 0.05;
      const bz = b.z + b.rz * lat;
      const dx = bx - ax;
      const dy = by - ay;
      const dz = bz - az;
      const segLen = Math.hypot(dx, dy, dz);
      if (segLen < 0.1) continue;
      guardPostList.push({ x: ax, y: ay, z: az, yaw: a.yaw + (side > 0 ? Math.PI : 0) });
      const yawSeg = Math.atan2(-dx, -dz);
      const pitchSeg = Math.atan2(dy, Math.max(0.001, Math.hypot(dx, dz)));
      guardRailList.push({
        x: (ax + bx) * 0.5 - a.rx * side * 0.06,
        y: (ay + by) * 0.5 + 0.64,
        z: (az + bz) * 0.5 - a.rz * side * 0.06,
        yaw: yawSeg + (side > 0 ? Math.PI : 0),
        pitch: side > 0 ? -pitchSeg : pitchSeg,
        len: segLen + 0.12,
      });
    }
  }

  const steelMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xa6b0b8,
      metalness: 0.72,
      roughness: 0.42,
      normalMap: steelPbr.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap: steelPbr.roughnessMap,
    }),
    steelPbr
  );

  const postGeo = regGeo(createGuardrailPostGeometry());
  const postInst = new THREE.InstancedMesh(postGeo, steelMat, Math.max(1, guardPostList.length));
  postInst.name = 'alpine-guardrail-posts';
  postInst.castShadow = true;
  postInst.receiveShadow = true;
  shadowCasterMeshes.push(postInst);
  for (let i = 0; i < guardPostList.length; i += 1) {
    const p = guardPostList[i];
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, p.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    postInst.setMatrixAt(i, dummy.matrix);
  }
  postInst.instanceMatrix.needsUpdate = true;
  group.add(postInst);

  const beamGeo = regGeo(createWBeamSegmentGeometry());
  const beamInst = new THREE.InstancedMesh(beamGeo, steelMat, Math.max(1, guardRailList.length));
  beamInst.name = 'alpine-guardrail-wbeams';
  beamInst.castShadow = true;
  beamInst.receiveShadow = true;
  shadowCasterMeshes.push(beamInst);
  for (let i = 0; i < guardRailList.length; i += 1) {
    const r = guardRailList[i];
    dummy.position.set(r.x, r.y, r.z);
    dummy.rotation.order = 'YXZ';
    dummy.rotation.set(r.pitch, r.yaw, 0);
    dummy.scale.set(1, 1, r.len);
    dummy.updateMatrix();
    beamInst.setMatrixAt(i, dummy.matrix);
  }
  beamInst.instanceMatrix.needsUpdate = true;
  group.add(beamInst);

  const delineatorEntries = [];
  for (let s = 35; s < totalLength; s += 35) {
    road.sampleAt(s, sampleTmp);
    for (const side of [-1, 1]) {
      const lat = side * (SHOULDER_HALF_WIDTH + 0.68);
      delineatorEntries.push({
        x: sampleTmp.x + sampleTmp.rx * lat,
        y: sampleTmp.y - 0.08,
        z: sampleTmp.z + sampleTmp.rz * lat,
        yaw: sampleTmp.yaw + (side < 0 ? Math.PI : 0),
        side,
      });
    }
  }

  const delinPostGeo = regGeo(createDelineatorPostGeometry());
  const delinBandGeo = regGeo(new THREE.BoxGeometry(0.122, 0.24, 0.074));
  delinBandGeo.translate(0, 0.78, 0);
  const delinReflGeo = regGeo(new THREE.BoxGeometry(0.052, 0.14, 0.016));
  delinReflGeo.translate(0, 0.78, 0.04);

  const delinWhiteMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xdcded8,
      roughness: 0.52,
      metalness: 0.04,
    })
  );
  const delinBlackMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b1e22,
      roughness: 0.68,
      metalness: 0.06,
    })
  );
  const delinReflMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4f4f2,
      emissive: 0xffffff,
      emissiveIntensity: 0.58,
      roughness: 0.22,
      metalness: 0.15,
    })
  );

  const delinCount = Math.max(1, delineatorEntries.length);
  const delinPostInst = new THREE.InstancedMesh(delinPostGeo, delinWhiteMat, delinCount);
  const delinBandInst = new THREE.InstancedMesh(delinBandGeo, delinBlackMat, delinCount);
  const delinReflInst = new THREE.InstancedMesh(delinReflGeo, delinReflMat, delinCount);
  delinPostInst.name = 'alpine-delineator-posts';
  delinPostInst.castShadow = true;
  delinPostInst.receiveShadow = true;
  shadowCasterMeshes.push(delinPostInst);

  const colReflRed = new THREE.Color(0xd93829);
  const colReflWhite = new THREE.Color(0xedf2f7);

  for (let i = 0; i < delineatorEntries.length; i += 1) {
    const d = delineatorEntries[i];
    dummy.position.set(d.x, d.y, d.z);
    dummy.rotation.set(0, d.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    delinPostInst.setMatrixAt(i, dummy.matrix);
    delinBandInst.setMatrixAt(i, dummy.matrix);
    delinReflInst.setMatrixAt(i, dummy.matrix);
    delinReflInst.setColorAt(i, d.side > 0 ? colReflRed : colReflWhite);
  }
  delinPostInst.instanceMatrix.needsUpdate = true;
  delinBandInst.instanceMatrix.needsUpdate = true;
  delinReflInst.instanceMatrix.needsUpdate = true;
  if (delinReflInst.instanceColor) delinReflInst.instanceColor.needsUpdate = true;
  group.add(delinPostInst, delinBandInst, delinReflInst);

  const timberMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x6e4f37,
      map: woodPbr.map,
      normalMap: woodPbr.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: woodPbr.roughnessMap,
      roughness: 0.86,
      metalness: 0.02,
    }),
    woodPbr
  );

  const darkTimberMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b2a1e,
      map: woodPbr.map,
      normalMap: woodPbr.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: woodPbr.roughnessMap,
      roughness: 0.90,
      metalness: 0.02,
    }),
    woodPbr
  );

  const stoneMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x9aa0a6,
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: stonePbr.roughnessMap,
      roughness: 0.96,
      metalness: 0.0,
    }),
    stonePbr
  );

  const shingleMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x625046,
      map: shinglePbr.map,
      normalMap: shinglePbr.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: shinglePbr.roughnessMap,
      roughness: 0.94,
      metalness: 0.0,
    }),
    shinglePbr
  );

  const windowFrameMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x241b15,
      roughness: 0.82,
      metalness: 0.05,
    })
  );

  const winGlowMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffd592,
      emissive: 0xeb9b38,
      emissiveIntensity: 1.55,
      roughness: 0.24,
      metalness: 0.08,
    })
  );

  const gantrySample = road.sampleAt(18);
  const gantryGroup = new THREE.Group();
  gantryGroup.name = 'mhs-alpine-pass-gantry';
  gantryGroup.position.set(gantrySample.x, gantrySample.y, gantrySample.z);
  gantryGroup.rotation.y = gantrySample.yaw;

  const plinthGeo = regGeo(new THREE.BoxGeometry(0.92, 1.05, 0.92));
  const pylonGeo = regGeo(new THREE.BoxGeometry(0.46, 7.6, 0.46));
  const braceGeo = regGeo(new THREE.BoxGeometry(0.22, 1.9, 0.22));
  for (const s of [-1, 1]) {
    const px = s * (SHOULDER_HALF_WIDTH + 0.95);
    const plinth = new THREE.Mesh(plinthGeo, stoneMat);
    plinth.position.set(px, 0.35, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    shadowCasterMeshes.push(plinth);
    gantryGroup.add(plinth);

    const pylon = new THREE.Mesh(pylonGeo, timberMat);
    pylon.position.set(px, 3.85, 0);
    pylon.castShadow = true;
    pylon.receiveShadow = true;
    shadowCasterMeshes.push(pylon);
    gantryGroup.add(pylon);

    const brace = new THREE.Mesh(braceGeo, darkTimberMat);
    brace.position.set(px - s * 0.65, 5.85, 0);
    brace.rotation.z = s * 0.78;
    brace.castShadow = true;
    shadowCasterMeshes.push(brace);
    gantryGroup.add(brace);
  }

  const crossTruss = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry((SHOULDER_HALF_WIDTH + 1.45) * 2, 0.36, 0.36)),
    steelMat
  );
  crossTruss.position.set(0, 6.72, 0);
  crossTruss.castShadow = true;
  shadowCasterMeshes.push(crossTruss);
  gantryGroup.add(crossTruss);

  const signTex = createHighwaySignTexture();
  ownedTextures.push(signTex);
  const signFaceMat = regMat(
    new THREE.MeshStandardMaterial({
      map: signTex,
      roughness: 0.42,
      metalness: 0.10,
    })
  );
  const signBoard = new THREE.Mesh(regGeo(new THREE.BoxGeometry(10.8, 2.55, 0.24)), [
    steelMat,
    steelMat,
    steelMat,
    steelMat,
    signFaceMat,
    signFaceMat,
  ]);
  signBoard.position.set(0, 6.45, 0);
  signBoard.castShadow = true;
  shadowCasterMeshes.push(signBoard);
  gantryGroup.add(signBoard);
  group.add(gantryGroup);

  for (let i = 0; i < chaletCoords.length; i += 1) {
    const ch = chaletCoords[i];
    const chaletObj = buildDetailedAlpineChalet({
      name: ch.name,
      x: ch.x,
      y: ch.y,
      z: ch.z,
      yaw: ch.yaw,
      scale: ch.scale,
      stoneMat,
      timberMat,
      darkTimberMat,
      shingleMat,
      winGlowMat,
      windowFrameMat,
      regGeo,
      shadowCasterMeshes,
    });
    group.add(chaletObj);
  }

  const aoEntries = [];
  const allTrees = [...treePositionsA, ...treePositionsB];
  for (let i = 0; i < allTrees.length; i += 2) {
    const t = allTrees[i];
    aoEntries.push({ x: t.x, y: t.y + 0.04, z: t.z, r: t.scale * pineSpecA.contactAoRadius * 1.28 });
  }
  for (let i = 0; i < boulderCoords.length; i += 1) {
    const b = boulderCoords[i];
    aoEntries.push({ x: b.x, y: b.y + 0.04, z: b.z, r: b.sc * 2.2 });
  }
  aoEntries.push(
    {
      x: gantrySample.x - gantrySample.rx * (SHOULDER_HALF_WIDTH + 0.95),
      y: gantrySample.y + 0.04,
      z: gantrySample.z - gantrySample.rz * (SHOULDER_HALF_WIDTH + 0.95),
      r: 2.5,
    },
    {
      x: gantrySample.x + gantrySample.rx * (SHOULDER_HALF_WIDTH + 0.95),
      y: gantrySample.y + 0.04,
      z: gantrySample.z + gantrySample.rz * (SHOULDER_HALF_WIDTH + 0.95),
      r: 2.5,
    }
  );
  for (let i = 0; i < chaletCoords.length; i += 1) {
    const ch = chaletCoords[i];
    aoEntries.push({ x: ch.x, y: ch.y + 0.06, z: ch.z, r: 11.2 * ch.scale });
  }

  const aoTex = createRoadContactAoTexture();
  ownedTextures.push(aoTex);
  const aoGeo = regGeo(new THREE.PlaneGeometry(1, 1));
  aoGeo.rotateX(-Math.PI * 0.5);
  const aoMat = regMat(
    new THREE.MeshBasicMaterial({
      map: aoTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const contactAoInst = new THREE.InstancedMesh(aoGeo, aoMat, Math.max(1, aoEntries.length));
  contactAoInst.name = 'alpine-prop-contact-ao';
  contactAoInst.renderOrder = 1;
  for (let i = 0; i < aoEntries.length; i += 1) {
    const a = aoEntries[i];
    dummy.position.set(a.x, a.y, a.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(a.r, 1, a.r);
    dummy.updateMatrix();
    contactAoInst.setMatrixAt(i, dummy.matrix);
  }
  contactAoInst.instanceMatrix.needsUpdate = true;
  group.add(contactAoInst);

  const sunShafts = buildTrackSunShafts(road, sunDir);
  ownedGeometries.push(sunShafts.geo);
  ownedMaterials.push(sunShafts.mat);
  group.add(sunShafts.mesh);

  const registeredReflectors = [];
  let pbrEnabled = true;
  let volumetricEnabled = true;

  function initPlanarReflections(planarManager) {
    if (!planarManager || typeof planarManager.addReflector !== 'function') return [];
    registeredReflectors.length = 0;

    const lakeRef = planarManager.addReflector({
      id: lakeZone.id,
      width: lakeZone.width,
      height: lakeZone.height,
      position: [lakeZone.x, lakeZone.y, lakeZone.z],
      planeY: lakeZone.y,
      isLargeWater: true,
      puddleShape: false,
      color: 0x123c46,
      tintOpacity: 0.28,
      opacity: 0.94,
      distortion: 0.012,
      skyHorizon: 0xdfb27c,
      skyZenith: 0x1f3f72,
      trackS: lakeZone.s,
      forwardRange: 230,
      backRange: 130,
      scene: group,
    });
    registeredReflectors.push(lakeRef);

    for (let i = 0; i < puddleZones.length; i += 1) {
      const pz = puddleZones[i];
      const sp = road.sampleAt(pz.s);
      const px = sp.x + sp.rx * pz.latCenter;
      const pzPos = sp.z + sp.rz * pz.latCenter;
      const py = sp.y + 0.042;
      const pudRef = planarManager.addReflector({
        id: pz.id,
        width: pz.halfWidth * 2,
        height: pz.halfLen * 2,
        position: [px, py, pzPos],
        rotation: sp.yaw,
        planeY: py,
        isLargeWater: false,
        puddleShape: true,
        color: 0x142029,
        tintOpacity: 0.22,
        opacity: 0.92,
        distortion: 0.006,
        skyHorizon: 0xdfb27c,
        skyZenith: 0x1f3f72,
        trackS: pz.s,
        forwardRange: 155,
        backRange: 55,
        scene: group,
      });
      registeredReflectors.push(pudRef);
    }

    return registeredReflectors;
  }

  function getSurfaceType(s, lat = 0) {
    const absLat = Math.abs(Number(lat) || 0);
    if (absLat > ASPHALT_HALF_WIDTH + 0.12) {
      return 'gravel';
    }
    const ws = wrapS(Number(s) || 0);
    for (let i = 0; i < puddleZones.length; i += 1) {
      const pz = puddleZones[i];
      if (
        Math.abs(signedDeltaS(ws, pz.s)) <= pz.halfLen &&
        Math.abs((Number(lat) || 0) - pz.latCenter) <= pz.halfWidth
      ) {
        return 'wet';
      }
    }
    return 'asphalt';
  }

  function getSurfaceBump(s, lat = 0) {
    const safeS = Number(s) || 0;
    const safeLat = Number(lat) || 0;
    const surf = getSurfaceType(safeS, safeLat);
    const crown = 0.032 * (1 - clamp(Math.abs(safeLat) / ASPHALT_HALF_WIDTH, 0, 1.2) ** 2);
    const macro = noise.fbm2D(safeS * 0.038, safeLat * 0.16, 3, 2.0, 0.5);
    const micro = noise.noise2D(safeS * 0.34, safeLat * 0.55);

    if (surf === 'gravel') {
      return -0.06 + macro * 0.075 + micro * 0.036;
    }
    if (surf === 'wet') {
      return crown - 0.012 + macro * 0.014 + micro * 0.006;
    }
    const joint = Math.sin(safeS * 0.42) > 0.985 ? -0.014 : 0;
    return crown + macro * 0.024 + micro * 0.009 + joint;
  }

  function setPbrEnabled(on) {
    pbrEnabled = Boolean(on);
    for (let i = 0; i < pbrTrackedMats.length; i += 1) {
      const m = pbrTrackedMats[i];
      const maps = m.userData._pbrMaps;
      if (!maps) continue;
      m.normalMap = pbrEnabled ? maps.normalMap || null : null;
      m.roughnessMap = pbrEnabled ? maps.roughnessMap || null : null;
      m.needsUpdate = true;
    }
    if (terrainMat.splatUniforms && terrainMat.splatUniforms.uNormalStrength) {
      terrainMat.splatUniforms.uNormalStrength.value = pbrEnabled ? 0.68 : 0.0;
    }
    if (peakMat.splatUniforms && peakMat.splatUniforms.uNormalStrength) {
      peakMat.splatUniforms.uNormalStrength.value = pbrEnabled ? 1.15 : 0.0;
    }
  }

  function setShadowsEnabled(on) {
    const en = Boolean(on);
    for (let i = 0; i < shadowCasterMeshes.length; i += 1) {
      shadowCasterMeshes[i].castShadow = en;
    }
    roadMesh.receiveShadow = en;
    terrainMesh.receiveShadow = en;
    peakMesh.receiveShadow = en;
    grassInst.receiveShadow = en;
    scatterInst.receiveShadow = en;
  }

  function setContactAoVisible(on) {
    contactAoInst.visible = Boolean(on);
  }

  function setVolumetricEnabled(on) {
    volumetricEnabled = Boolean(on);
    sunShafts.mesh.visible = volumetricEnabled;
  }

  function update(dt, elapsedTime = 0, updateOpts = null) {
    if (!updateOpts || !updateOpts.windHandled) {
      foliageFactory.updateWind(dt);
    }
    sunShafts.uniforms.uTime.value = elapsedTime;
    sunShafts.mesh.visible = volumetricEnabled;
  }

  const minimapPoints = [];
  for (let i = 0; i < 160; i += 1) {
    const sp = road.sampleAt((i / 160) * totalLength);
    minimapPoints.push({ x: sp.x, z: sp.z, s: (i / 160) * totalLength });
  }
  const minimapData = {
    points: minimapPoints,
    bounds: { minX, maxX, minZ, maxZ },
    puddles: puddleZones,
    lake: lakeZone,
  };

  function getRealismStats() {
    return {
      proceduralNoise: true,
      normalMaps: pbrEnabled ? pbrSets.length + 2 : 0,
      roughnessMaps: pbrEnabled ? pbrSets.length : 0,
      contactAoCount: contactAoInst.visible ? aoEntries.length : 0,
      planarReflectors: registeredReflectors.length,
      volumetricShafts: volumetricEnabled ? sunShafts.count : 0,
      closureErrorM: Number(closureErrorM.toFixed(6)),
      pineCount,
      grassTuftCount: grassEntries.length,
      boulderCount: boulderCoords.length,
      delineatorCount: delineatorEntries.length,
      chaletCount: chaletCoords.length,
      botanicalFoliage: true,
      splatTerrain: true,
    };
  }

  function dispose() {
    if (group.parent) group.parent.remove(group);
    foliageFactory.dispose();
    undergrowth.dispose();
    for (let i = 0; i < pbrSets.length; i += 1) {
      if (pbrSets[i] !== pineBarkPbr && pbrSets[i] !== pineFoliagePbr && typeof pbrSets[i].dispose === 'function') {
        pbrSets[i].dispose();
      }
    }
    for (let i = 0; i < ownedGeometries.length; i += 1) {
      ownedGeometries[i].dispose();
    }
    for (let i = 0; i < ownedMaterials.length; i += 1) {
      ownedMaterials[i].dispose();
    }
    for (let i = 0; i < ownedTextures.length; i += 1) {
      ownedTextures[i].dispose();
    }
  }

  return {
    group,
    road,
    noise,
    length: totalLength,
    closureErrorM,
    puddleZones,
    lakeZone,
    pbrSets,
    foliageFactory,
    undergrowth,
    sampleAt: (s, out) => road.sampleAt(wrapS(s), out),
    wrapS,
    signedDeltaS,
    getSurfaceBump,
    getSurfaceType,
    getElevationAt,
    initPlanarReflections,
    setPbrEnabled,
    setShadowsEnabled,
    setContactAoVisible,
    setVolumetricEnabled,
    update,
    getMinimapData: () => minimapData,
    getRealismStats,
    dispose,
  };
}
