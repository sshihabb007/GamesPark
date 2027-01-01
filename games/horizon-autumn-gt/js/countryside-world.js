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
} from '../../../js/three-realism-suite.js';

const HAS_DOM = typeof document !== 'undefined' && typeof document.createElement === 'function';
const TAU = Math.PI * 2;

export const ZONE_KEYS = Object.freeze(['woods', 'village', 'jetty', 'ford']);

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const d = edge1 - edge0;
  const t = clamp(Math.abs(d) > 1e-8 ? (x - edge0) / d : 0, 0, 1);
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

function buildClosedCountrysideControlPoints() {
  const s = 0.89;
  const raw = [
    [0, 3.8, 0],
    [12, 4.4, -145],
    [54, 6.2, -285],
    [146, 8.8, -395],
    [275, 10.2, -440],
    [402, 8.4, -402],
    [495, 6.4, -305],
    [530, 5.2, -168],
    [522, 4.6, -24],
    [498, 4.8, 128],
    [442, 4.2, 268],
    [340, 2.5, 365],
    [214, 1.05, 405],
    [72, 1.05, 402],
    [-64, 1.05, 386],
    [-198, 1.35, 332],
    [-306, 0.65, 224],
    [-332, -0.34, 96],
    [-296, 1.4, -48],
    [-204, 4.8, -166],
    [-98, 5.2, -124],
    [-32, 4.1, -64],
  ];
  return raw.map(([x, y, z]) => [x * s, y, z * s]);
}

function createBannerTexture(title, subtitle) {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([245, 158, 11, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 1024, 0);
  bg.addColorStop(0, '#18110c');
  bg.addColorStop(0.22, '#2d1810');
  bg.addColorStop(0.5, '#3b1525');
  bg.addColorStop(0.78, '#2d1810');
  bg.addColorStop(1, '#18110c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  const stripe = ctx.createLinearGradient(0, 0, 1024, 0);
  stripe.addColorStop(0, '#f59e0b');
  stripe.addColorStop(0.5, '#ec4899');
  stripe.addColorStop(1, '#fbbf24');
  ctx.fillStyle = stripe;
  ctx.fillRect(0, 0, 1024, 14);
  ctx.fillRect(0, 242, 1024, 14);

  ctx.fillStyle = '#fffbeb';
  ctx.font = '900 72px Bahnschrift, Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 512, 106);

  ctx.fillStyle = '#fbbf24';
  ctx.font = '800 32px Inter, system-ui, sans-serif';
  ctx.fillText(subtitle, 512, 184);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createChevronTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([250, 204, 21, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e5b822';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#15171b';
  ctx.beginPath();
  ctx.moveTo(28, 8);
  ctx.lineTo(74, 8);
  ctx.lineTo(116, 64);
  ctx.lineTo(74, 120);
  ctx.lineTo(28, 120);
  ctx.lineTo(70, 64);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#15171b';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 120);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFordSignTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([248, 250, 252, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#eceee8';
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = '#b91c1c';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 236, 140);
  ctx.fillStyle = '#111827';
  ctx.font = '900 54px Bahnschrift, Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FORD', 128, 66);
  ctx.fillStyle = '#0369a1';
  ctx.font = '800 24px Inter, sans-serif';
  ctx.fillText('RIVER CROSSING', 128, 118);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createContactAoDiscTexture() {
  if (!HAS_DOM) {
    const data = new Uint8Array(16 * 16 * 4);
    for (let y = 0; y < 16; y += 1) {
      for (let x = 0; x < 16; x += 1) {
        const dx = (x - 7.5) / 7.5;
        const dy = (y - 7.5) / 7.5;
        const a = Math.max(0, 1 - Math.hypot(dx, dy)) * 185;
        const o = (y * 16 + x) * 4;
        data[o] = 8;
        data[o + 1] = 6;
        data[o + 2] = 5;
        data[o + 3] = Math.round(a);
      }
    }
    const tex = new THREE.DataTexture(data, 16, 16, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  g.addColorStop(0, 'rgba(6,5,4,0.80)');
  g.addColorStop(0.55, 'rgba(8,6,5,0.44)');
  g.addColorStop(1, 'rgba(8,6,5,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createDryStoneWallPbr(repeatX = 1, repeatY = 1, seed = 3741) {
  return createGaussianSobelPBR({
    size: 256,
    repeatX,
    repeatY,
    smoothPasses: 1,
    normalStrength: 1.15,
    seed,
    draw(ctx, w, h, helpers) {
      const { height, roughness, tileFbm, tileNoise, smoothstep: sm, clamp: cl } = helpers;
      const img = HAS_DOM ? ctx.createImageData(w, h) : null;
      const px = img ? img.data : null;
      const rows = 6;
      const cols = 4;

      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const row = y * w;
        const rowI = Math.floor(v * rows);
        const rowV = (v * rows) % 1;
        const shift = (rowI % 2) * 0.46 + ((rowI * 37) % 11) * 0.025;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const idx = row + x;
          const colCoord = u * cols + shift;
          const colI = ((Math.floor(colCoord) % cols) + cols) % cols;
          const colU = ((colCoord % 1) + 1) % 1;

          const stoneRnd = tileNoise((colI + 0.5) / cols, (rowI + 0.5) / rows, cols, rows, seed + 17);
          const grain = tileFbm(u, v, 16, 16, 3, seed + 53);
          const mossTop = sm(0.56, 0.86, tileFbm(u, v, 5, 5, 3, seed + 91)) * (0.42 + 0.58 * (1 - v));
          const lichen = sm(0.76, 0.92, tileNoise(u, v, 24, 24, seed + 131));

          const edgeX = sm(0.018, 0.068, colU) * sm(0.018, 0.068, 1 - colU);
          const edgeY = sm(0.032, 0.095, rowV) * sm(0.032, 0.095, 1 - rowV);
          const mask = edgeX * edgeY;

          const baseTone = 124 + (stoneRnd - 0.5) * 32 + (grain - 0.5) * 24;
          const mortarR = 90 + (grain - 0.5) * 14;
          const mortarG = 87 + (grain - 0.5) * 14;
          const mortarB = 79 + (grain - 0.5) * 12;
          let r = mortarR + (baseTone + 7 - mortarR) * mask;
          let g = mortarG + (baseTone + 3 - mortarG) * mask;
          let b = mortarB + (baseTone - 7 - mortarB) * mask;

          if (mossTop > 0.04) {
            r = r + (66 - r) * mossTop * 0.52;
            g = g + (82 - g) * mossTop * 0.52;
            b = b + (48 - b) * mossTop * 0.52;
          }
          if (lichen > 0.05 && mask > 0.4) {
            r = r + (148 - r) * lichen * 0.22;
            g = g + (144 - g) * lichen * 0.22;
            b = b + (116 - b) * lichen * 0.22;
          }

          if (px) {
            const o = idx * 4;
            px[o] = cl(Math.round(r), 0, 255);
            px[o + 1] = cl(Math.round(g), 0, 255);
            px[o + 2] = cl(Math.round(b), 0, 255);
            px[o + 3] = 255;
          }
          height[idx] = cl(0.32 + mask * (0.48 + (grain - 0.5) * 0.18 + (stoneRnd - 0.5) * 0.08), 0, 1);
          roughness[idx] = cl(0.95 - mask * 0.05 + (grain - 0.5) * 0.04, 0.88, 0.98);
        }
      }
      if (img) ctx.putImageData(img, 0, 0);
    },
  });
}

function createBritishVillageCobblePbr(repeatX = 4, repeatY = 64, seed = 3757) {
  return createGaussianSobelPBR({
    size: 256,
    repeatX,
    repeatY,
    smoothPasses: 1,
    normalStrength: 0.95,
    seed,
    draw(ctx, w, h, helpers) {
      const { height, roughness, tileFbm, tileNoise, smoothstep: sm, clamp: cl } = helpers;
      const img = HAS_DOM ? ctx.createImageData(w, h) : null;
      const px = img ? img.data : null;
      const rows = 12;
      const cols = 8;

      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const row = y * w;
        const rowI = Math.floor(v * rows);
        const rowV = (v * rows) % 1;
        const shift = (rowI % 2) * 0.5;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const idx = row + x;
          const colCoord = u * cols + shift;
          const colI = ((Math.floor(colCoord) % cols) + cols) % cols;
          const colU = ((colCoord % 1) + 1) % 1;

          const rnd = tileNoise((colI + 0.5) / cols, (rowI + 0.5) / rows, cols, rows, seed + 19);
          const grit = tileFbm(u, v, 24, 24, 2, seed + 61);
          const moss = sm(0.66, 0.88, tileFbm(u, v, 6, 6, 2, seed + 107));
          const sx = sm(0.05, 0.16, colU) * sm(0.05, 0.16, 1 - colU);
          const sy = sm(0.06, 0.18, rowV) * sm(0.06, 0.18, 1 - rowV);
          const mask = sx * sy;

          const stoneBase = 96 + (rnd - 0.5) * 26 + (grit - 0.5) * 18;
          const jointBase = 64 + (grit - 0.5) * 12;
          let r = jointBase + (stoneBase + 5 - jointBase) * mask;
          let g = jointBase + (stoneBase + 2 - jointBase) * mask;
          let b = jointBase - 4 + (stoneBase - 4 - (jointBase - 4)) * mask;
          if (moss > 0.04 && mask < 0.65) {
            r = r + (62 - r) * moss * 0.45;
            g = g + (74 - g) * moss * 0.45;
            b = b + (46 - b) * moss * 0.45;
          }
          if (px) {
            const o = idx * 4;
            px[o] = cl(Math.round(r), 0, 255);
            px[o + 1] = cl(Math.round(g), 0, 255);
            px[o + 2] = cl(Math.round(b), 0, 255);
            px[o + 3] = 255;
          }
          height[idx] = cl(0.28 + mask * (0.48 + (grit - 0.5) * 0.14), 0, 1);
          roughness[idx] = cl(0.92 - mask * 0.06 + (grit - 0.5) * 0.05, 0.84, 0.96);
        }
      }
      if (img) ctx.putImageData(img, 0, 0);
    },
  });
}

function createSlateRoofPbr(seed = 3767) {
  return createGaussianSobelPBR({
    size: 256,
    repeatX: 4,
    repeatY: 3,
    smoothPasses: 1,
    normalStrength: 1.6,
    seed,
    draw(ctx, w, h, helpers) {
      const { height, roughness, tileFbm, tileNoise, smoothstep: sm, clamp: cl } = helpers;
      const img = HAS_DOM ? ctx.createImageData(w, h) : null;
      const px = img ? img.data : null;
      const rows = 10;
      const cols = 6;

      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const row = y * w;
        const rowI = Math.floor(v * rows);
        const rowV = (v * rows) % 1;
        const shift = (rowI % 2) * 0.5;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const idx = row + x;
          const colCoord = u * cols + shift;
          const colI = ((Math.floor(colCoord) % cols) + cols) % cols;
          const colU = ((colCoord % 1) + 1) % 1;

          const tileRnd = tileNoise((colI + 0.5) / cols, (rowI + 0.5) / rows, cols, rows, seed + 13);
          const grain = tileFbm(u, v, 18, 18, 2, seed + 47);
          const moss = sm(0.70, 0.90, tileFbm(u, v, 6, 6, 2, seed + 83));
          const gapX = sm(0.02, 0.06, colU) * sm(0.02, 0.06, 1 - colU);
          const lipY = sm(0.02, 0.14, rowV);
          const shade = 52 + (tileRnd - 0.5) * 20 + (grain - 0.5) * 14 - (1 - lipY) * 18;
          let r = (shade - 2) * (0.65 + 0.35 * gapX);
          let g = (shade + 2) * (0.65 + 0.35 * gapX);
          let b = (shade + 10) * (0.65 + 0.35 * gapX);
          if (moss > 0.05) {
            r = r + (64 - r) * moss * 0.45;
            g = g + (78 - g) * moss * 0.45;
            b = b + (48 - b) * moss * 0.45;
          }
          if (px) {
            const o = idx * 4;
            px[o] = cl(Math.round(r), 0, 255);
            px[o + 1] = cl(Math.round(g), 0, 255);
            px[o + 2] = cl(Math.round(b), 0, 255);
            px[o + 3] = 255;
          }
          height[idx] = cl(0.22 + (1 - rowV * 0.55) * 0.58 * gapX + (grain - 0.5) * 0.08, 0, 1);
          roughness[idx] = cl(0.80 + (1 - gapX) * 0.14 + moss * 0.12 + (grain - 0.5) * 0.06, 0.68, 0.96);
        }
      }
      if (img) ctx.putImageData(img, 0, 0);
    },
  });
}

function mergeSimpleGeometries(geos) {
  let totalVerts = 0;
  let totalIdx = 0;
  const prepared = [];
  for (let i = 0; i < geos.length; i += 1) {
    const g = geos[i].index ? geos[i] : geos[i].clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const uvs = new Float32Array(g.attributes.position.count * 2);
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    }
    const idxCount = g.index ? g.index.count : g.attributes.position.count;
    prepared.push({ geo: g, own: g !== geos[i], idxCount });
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
    const { geo, own } = prepared[i];
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const uv = geo.attributes.uv;
    for (let j = 0; j < pos.count; j += 1) {
      const vo3 = (vOff + j) * 3;
      const vo2 = (vOff + j) * 2;
      positions[vo3] = pos.getX(j);
      positions[vo3 + 1] = pos.getY(j);
      positions[vo3 + 2] = pos.getZ(j);
      normals[vo3] = norm.getX(j);
      normals[vo3 + 1] = norm.getY(j);
      normals[vo3 + 2] = norm.getZ(j);
      uvs[vo2] = uv.getX(j);
      uvs[vo2 + 1] = uv.getY(j);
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
    if (own) geo.dispose();
  }

  for (let i = 0; i < geos.length; i += 1) geos[i].dispose();

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

function applyWorldBoxUvs(geo, tileU = 2.4, tileV = 1.15) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (!g.attributes.normal) g.computeVertexNormals();
  const pos = g.attributes.position;
  const norm = g.attributes.normal;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ax = Math.abs(norm.getX(i));
    const ay = Math.abs(norm.getY(i));
    const az = Math.abs(norm.getZ(i));
    let u = 0;
    let v = 0;
    if (ay >= ax && ay >= az) {
      u = x / tileU;
      v = z / tileU;
    } else if (ax >= az) {
      u = z / tileU;
      v = y / tileV;
    } else {
      u = x / tileU;
      v = y / tileV;
    }
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (g !== geo) geo.dispose();
  return g;
}

function buildCotswoldWallSegmentGeo(length = 8.9) {
  const wallShape = new THREE.Shape();
  wallShape.moveTo(-0.42, 0.0);
  wallShape.lineTo(0.42, 0.0);
  wallShape.lineTo(0.28, 0.88);
  wallShape.lineTo(-0.28, 0.88);
  wallShape.closePath();

  const baseGeo = new THREE.ExtrudeGeometry(wallShape, {
    depth: length,
    bevelEnabled: false,
  });
  baseGeo.translate(0, 0, -length * 0.5);

  const parts = [baseGeo];
  const copeCount = 15;
  const stepZ = length / copeCount;
  for (let i = 0; i < copeCount; i += 1) {
    const z = -length * 0.5 + (i + 0.5) * stepZ;
    const hVar = 0.20 + ((i * 37) % 7) * 0.014;
    const cope = new THREE.BoxGeometry(0.56, hVar, stepZ * 0.86);
    cope.rotateZ(((i % 3) - 1) * 0.045);
    cope.translate(0, 0.88 + hVar * 0.42, z);
    parts.push(cope);
  }
  return applyWorldBoxUvs(mergeSimpleGeometries(parts), 2.4, 1.15);
}

function batchStaticGroupMeshes(group, shadowCasters, ownedGeos) {
  group.updateMatrixWorld(true);
  const invRoot = group.matrixWorld.clone().invert();
  const buckets = new Map();
  const toRemove = [];

  group.traverse((child) => {
    if (child === group || !child.isMesh || child.isInstancedMesh || !child.geometry || !child.material || Array.isArray(child.material)) {
      return;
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
  });

  for (let i = 0; i < toRemove.length; i += 1) {
    if (toRemove[i].parent) toRemove[i].parent.remove(toRemove[i]);
    const idx = shadowCasters.indexOf(toRemove[i]);
    if (idx !== -1) shadowCasters.splice(idx, 1);
  }

  for (let i = group.children.length - 1; i >= 0; i -= 1) {
    const ch = group.children[i];
    if (ch.isGroup && ch.children.length === 0) group.remove(ch);
  }

  for (const bucket of buckets.values()) {
    const mergedGeo = mergeSimpleGeometries(bucket.geos);
    ownedGeos.push(mergedGeo);
    const mesh = new THREE.Mesh(mergedGeo, bucket.material);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    if (bucket.castShadow) shadowCasters.push(mesh);
    group.add(mesh);
  }
}

function buildGableRoofGeometry(width, depth, ridgeHeight, overhang = 0.48) {
  const hw = width * 0.5 + overhang;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(0, ridgeHeight);
  shape.closePath();
  const len = depth + overhang * 2;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: len,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -len * 0.5);
  geo.computeVertexNormals();
  return geo;
}

export function createCountrysideWorld(scene, renderer, planarManager, qualityTier = 'high', opts = {}) {
  const controlPts = buildClosedCountrysideControlPoints();
  const roadWidth = 11.4;
  const halfWidth = roadWidth * 0.5;
  const road = new SplineRoad({
    points: controlPts,
    closed: true,
    width: roadWidth,
    lutSamplesPerSeg: 28,
    searchRadius: 96,
  });
  const trackLength = road._totalLength;

  const noise = new PerlinNoise2D(3737);
  const rand = mulberry32(37371);

  const worldGroup = new THREE.Group();
  worldGroup.name = 'horizon-british-autumn-world';
  if (scene) scene.add(worldGroup);

  const ownedGeos = [];
  const ownedMats = [];
  const ownedTexs = [];
  const pbrSets = [];
  const pbrManagedMats = [];
  const shadowCasters = [];

  function trackPbrMat(mat, set, normalScale = 0.85, useAlbedo = true) {
    mat.userData._worldPbr = {
      map: useAlbedo ? set.map : null,
      normalMap: set.normalMap,
      roughnessMap: set.roughnessMap,
      normalScale,
    };
    pbrManagedMats.push(mat);
    return mat;
  }

  function wrapS(s) {
    const m = s % trackLength;
    return m < 0 ? m + trackLength : m;
  }

  function signedDeltaS(targetS, refS) {
    let d = wrapS(targetS) - wrapS(refS);
    if (d > trackLength * 0.5) d -= trackLength;
    else if (d < -trackLength * 0.5) d += trackLength;
    return d;
  }

  const fordPt = controlPts[17];
  const jettyPt = controlPts[13];
  const fordCenterS = wrapS(road.nearestSample(fordPt[0], fordPt[2], trackLength * 0.77).dist);
  const fordHalfSpan = 56;
  const jettyCenterS = wrapS(road.nearestSample(jettyPt[0], jettyPt[2], trackLength * 0.59).dist);
  const villageStartS = trackLength * 0.285;
  const villageEndS = trackLength * 0.515;
  const farmyardStartS = trackLength * 0.335;
  const farmyardEndS = trackLength * 0.435;
  const lakeZoneStartS = trackLength * 0.515;
  const lakeZoneEndS = trackLength * 0.710;
  const fordZoneStartS = trackLength * 0.710;
  const fordZoneEndS = trackLength * 0.875;

  const puddleDefs = [
    { id: 'puddle-woods', s: trackLength * 0.082, lat: -1.1, width: 7.4, length: 16.5 },
    { id: 'puddle-village', s: trackLength * 0.486, lat: 1.2, width: 7.2, length: 15.0 },
  ];

  const _sampleTmp = {
    x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: -1, rx: 1, rz: 0, yaw: 0, slope: 0, curvature: 0,
  };

  function sampleTrack(s, out = null) {
    return road.sampleAt(wrapS(s), out);
  }

  function projectWorld(wx, wz, hintS = undefined, out = null) {
    const res = road.nearestSample(wx, wz, Number.isFinite(hintS) ? wrapS(hintS) : undefined, out);
    res.dist = wrapS(res.dist);
    return res;
  }

  function getZoneAtS(s) {
    const ws = wrapS(s);
    if (ws >= villageStartS && ws < villageEndS) return 'STONE VILLAGE';
    if (ws >= lakeZoneStartS && ws < lakeZoneEndS) return 'LAKE JETTY';
    if (ws >= fordZoneStartS && ws < fordZoneEndS) return 'RIVER FORD';
    return 'AUTUMN WOODS';
  }

  function getWaterDepth(s, lat = 0) {
    const dsFord = Math.abs(signedDeltaS(s, fordCenterS));
    if (dsFord < fordHalfSpan && Math.abs(lat) < 16) {
      const t = 1 - dsFord / fordHalfSpan;
      const bell = Math.sin(t * Math.PI * 0.5);
      const ripple = 0.02 * Math.sin(s * 0.45 + lat * 0.7);
      return clamp(bell * bell * 0.34 + ripple * bell, 0, 0.38);
    }
    for (let i = 0; i < puddleDefs.length; i += 1) {
      const p = puddleDefs[i];
      const ds = Math.abs(signedDeltaS(s, p.s));
      const dl = Math.abs(lat - p.lat);
      if (ds < p.length * 0.52 && dl < p.width * 0.52) {
        return 0.032;
      }
    }
    return 0;
  }

  function isInFarmyard(s, lat) {
    const ws = wrapS(s);
    return ws >= farmyardStartS && ws <= farmyardEndS && lat > halfWidth - 1.4 && lat < 15.6;
  }

  function getSurfaceType(s, lat = 0) {
    const depth = getWaterDepth(s, lat);
    if (depth > 0.05) return 'ford';
    if (depth > 0.015) return 'wet';
    if (isInFarmyard(s, lat)) return 'gravel';
    if (Math.abs(lat) > halfWidth + 0.35) return 'gravel';
    return 'asphalt';
  }

  function getSurfaceBump(s, lat = 0) {
    const surf = getSurfaceType(s, lat);
    const n1 = noise.noise2D(s * 0.24, lat * 0.42);
    const n2 = noise.noise2D(s * 0.85 + 31.4, lat * 1.15 - 17.2);
    if (surf === 'ford') return n1 * 0.042 + n2 * 0.018;
    if (surf === 'gravel') return n1 * 0.058 + n2 * 0.026;
    if (surf === 'wet') return n1 * 0.014 + n2 * 0.008;
    return n1 * 0.022 + n2 * 0.011;
  }

  function getNavigableBounds(s) {
    const ws = wrapS(s);
    let minLat = -9.4;
    let maxLat = 9.4;
    if (ws >= farmyardStartS - 18 && ws <= farmyardEndS + 18) {
      const enter = smoothstep(farmyardStartS - 18, farmyardStartS + 10, ws);
      const exit = 1 - smoothstep(farmyardEndS - 10, farmyardEndS + 18, ws);
      maxLat = 9.4 + 6.4 * Math.min(enter, exit);
    }
    const dsJetty = Math.abs(signedDeltaS(ws, jettyCenterS));
    if (dsJetty < 65) {
      const jMask = 1 - smoothstep(26, 65, dsJetty);
      maxLat = Math.max(maxLat, 9.4 + 3.2 * jMask);
    }
    const dsFord = Math.abs(signedDeltaS(ws, fordCenterS));
    if (dsFord < 58) {
      minLat = -7.6;
      maxLat = 7.6;
    }
    return { minLat, maxLat };
  }

  function getRoadHeightAt(s, lat = 0) {
    const sp = sampleTrack(s, _sampleTmp);
    const crown = Math.max(0, 1 - (lat * lat) / (halfWidth * halfWidth)) * 0.06;
    const fordDepth = getWaterDepth(s, lat);
    const fordDip = fordDepth > 0.05 ? -fordDepth * 0.55 : 0;
    return sp.y + crown + fordDip;
  }

  const roadRingSamples = [];
  const ringCount = 540;
  for (let i = 0; i < ringCount; i += 1) {
    const s = (i / ringCount) * trackLength;
    const sp = sampleTrack(s);
    roadRingSamples.push({
      s,
      x: sp.x,
      y: sp.y,
      z: sp.z,
      rx: sp.rx,
      rz: sp.rz,
      tx: sp.tx,
      tz: sp.tz,
      yaw: sp.yaw,
      zone: getZoneAtS(s),
    });
  }

  const lakeSample = sampleTrack(jettyCenterS);
  const lakeCenterX = lakeSample.x - lakeSample.rx * 52;
  const lakeCenterZ = lakeSample.z - lakeSample.rz * 52;

  const fordSample = sampleTrack(fordCenterS);
  const fordCenterX = fordSample.x;
  const fordCenterZ = fordSample.z;

  function findNearestRingSample(wx, wz) {
    let bestIdx = 0;
    let bestD2 = Infinity;
    for (let i = 0; i < ringCount; i += 1) {
      const p = roadRingSamples[i];
      const dx = wx - p.x;
      const dz = wz - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = i;
      }
    }
    return { sample: roadRingSamples[bestIdx], dist: Math.sqrt(bestD2) };
  }

  function getTerrainHeight(wx, wz) {
    const { sample, dist } = findNearestRingSample(wx, wz);
    const lat = (wx - sample.x) * sample.rx + (wz - sample.z) * sample.rz;
    const roadY = getRoadHeightAt(sample.s, lat);

    const lakeDx = (wx - lakeCenterX) / 72;
    const lakeDz = (wz - lakeCenterZ) / 62;
    const lakeR = Math.hypot(lakeDx, lakeDz);

    const fDx = wx - fordCenterX;
    const fDz = wz - fordCenterZ;
    const riverAlong = fDx * fordSample.rx + fDz * fordSample.rz;
    const riverAcross = fDx * fordSample.tx + fDz * fordSample.tz;
    const inRiverChannel = Math.abs(riverAcross) < 26 && Math.abs(riverAlong) < 62;

    const corridorW = isInFarmyard(sample.s, lat) ? 16.5 : halfWidth + 2.8;
    if (dist <= corridorW) {
      return roadY;
    }

    const hillFbm = noise.fbm2D(wx * 0.0046, wz * 0.0046, 4, 2.05, 0.5);
    const ridge = noise.ridge2D(wx * 0.0028 + 11.2, wz * 0.0028 - 6.4, 3, 2.0, 0.5);
    const rawHill = 3.2 + hillFbm * 15.0 + ridge * 21.0;

    let blended = roadY + (rawHill - roadY) * smoothstep(corridorW, corridorW + 34, dist);

    if (lakeR < 1.32) {
      const basinMask = 1 - smoothstep(0.68, 1.32, lakeR);
      const lakeBed = -2.4;
      blended = blended * (1 - basinMask) + lakeBed * basinMask;
    }

    if (inRiverChannel) {
      const chanMask =
        (1 - smoothstep(10, 26, Math.abs(riverAcross))) *
        (1 - smoothstep(42, 62, Math.abs(riverAlong)));
      const riverBed = -1.15;
      blended = blended * (1 - chanMask) + riverBed * chanMask;
    }

    return blended;
  }

  const texSize = qualityTier === 'eco' ? 256 : 512;
  const roadPbr = createPhotorealRoadPBR('uk-autumn-tarmac', {
    size: texSize,
    repeatX: 1,
    repeatY: 1,
    anisotropy: 8,
  });
  const stonePbr = createDryStoneWallPbr(1, 1, 3741);
  const bridgeStonePbr = createDryStoneWallPbr(1, 1, 3745);
  const slatePbr = createSlateRoofPbr(3767);
  const brickPbr = createGaussianSobelPBR({ preset: 'brick-wall', size: 256, repeatX: 4, repeatY: 2, seed: 3749 });
  const cobblePbr = createBritishVillageCobblePbr(4, 64, 3757);
  const woodPbr = createGaussianSobelPBR({ preset: 'wood-counter', size: 256, repeatX: 2, repeatY: 6, seed: 3761 });
  pbrSets.push(roadPbr, stonePbr, bridgeStonePbr, slatePbr, brickPbr, cobblePbr, woodPbr);

  const roadMat = trackPbrMat(
    new THREE.MeshStandardMaterial({
      map: roadPbr.map,
      normalMap: roadPbr.normalMap,
      roughnessMap: roadPbr.roughnessMap,
      roughness: 1.0,
      metalness: 0.0,
      envMapIntensity: 0.36,
      normalScale: new THREE.Vector2(0.42, 0.42),
    }),
    roadPbr,
    0.42,
    true
  );
  ownedMats.push(roadMat);

  const roadSegs = 480;
  const roadVerts = new Float32Array((roadSegs + 1) * 2 * 3);
  const roadUvs = new Float32Array((roadSegs + 1) * 2 * 2);
  const roadIndices = [];
  const roadTileLen = 12.2;
  for (let i = 0; i <= roadSegs; i += 1) {
    const frac = i / roadSegs;
    const s = frac * trackLength;
    const sp = sampleTrack(s, _sampleTmp);
    const yL = getRoadHeightAt(s, -halfWidth) + 0.05;
    const yR = getRoadHeightAt(s, halfWidth) + 0.05;
    const base = i * 6;
    roadVerts[base] = sp.x - sp.rx * halfWidth;
    roadVerts[base + 1] = yL;
    roadVerts[base + 2] = sp.z - sp.rz * halfWidth;
    roadVerts[base + 3] = sp.x + sp.rx * halfWidth;
    roadVerts[base + 4] = yR;
    roadVerts[base + 5] = sp.z + sp.rz * halfWidth;

    const uvBase = i * 4;
    const vTile = s / roadTileLen;
    roadUvs[uvBase] = 0;
    roadUvs[uvBase + 1] = vTile;
    roadUvs[uvBase + 2] = 1;
    roadUvs[uvBase + 3] = vTile;

    if (i < roadSegs) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      roadIndices.push(a, b, c, b, d, c);
    }
  }
  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.BufferAttribute(roadVerts, 3));
  roadGeo.setAttribute('uv', new THREE.BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIndices);
  roadGeo.computeVertexNormals();
  ownedGeos.push(roadGeo);

  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.name = 'british-autumn-tarmac';
  roadMesh.receiveShadow = true;
  worldGroup.add(roadMesh);

  const cobbleMat = trackPbrMat(
    new THREE.MeshStandardMaterial({
      map: cobblePbr.map,
      normalMap: cobblePbr.normalMap,
      roughnessMap: cobblePbr.roughnessMap,
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.24,
      normalScale: new THREE.Vector2(0.55, 0.55),
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    cobblePbr,
    0.55,
    true
  );
  ownedMats.push(cobbleMat);

  const farmSegs = 44;
  const farmVerts = new Float32Array((farmSegs + 1) * 2 * 3);
  const farmUvs = new Float32Array((farmSegs + 1) * 2 * 2);
  const farmIdx = [];
  for (let i = 0; i <= farmSegs; i += 1) {
    const t = i / farmSegs;
    const s = farmyardStartS + t * (farmyardEndS - farmyardStartS);
    const sp = sampleTrack(s, _sampleTmp);
    const taper = Math.sin(t * Math.PI);
    const outerLat = halfWidth + 1.0 + 9.2 * Math.pow(taper, 0.55);
    const innerLat = halfWidth - 0.8;
    const base = i * 6;
    farmVerts[base] = sp.x + sp.rx * innerLat;
    farmVerts[base + 1] = sp.y + 0.07;
    farmVerts[base + 2] = sp.z + sp.rz * innerLat;
    farmVerts[base + 3] = sp.x + sp.rx * outerLat;
    farmVerts[base + 4] = sp.y + 0.08;
    farmVerts[base + 5] = sp.z + sp.rz * outerLat;
    const uvb = i * 4;
    farmUvs[uvb] = 0;
    farmUvs[uvb + 1] = t;
    farmUvs[uvb + 2] = 1;
    farmUvs[uvb + 3] = t;
    if (i < farmSegs) {
      const a = i * 2;
      farmIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const farmGeo = new THREE.BufferGeometry();
  farmGeo.setAttribute('position', new THREE.BufferAttribute(farmVerts, 3));
  farmGeo.setAttribute('uv', new THREE.BufferAttribute(farmUvs, 2));
  farmGeo.setIndex(farmIdx);
  farmGeo.computeVertexNormals();
  ownedGeos.push(farmGeo);
  const farmMesh = new THREE.Mesh(farmGeo, cobbleMat);
  farmMesh.name = 'stone-village-farmyard-loop';
  farmMesh.receiveShadow = true;
  worldGroup.add(farmMesh);

  const terrainSize = 1480;
  const terrainRes = qualityTier === 'eco' ? 84 : 132;
  const terrainCenterX = 95;
  const terrainCenterZ = -10;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainRes, terrainRes);
  terrainGeo.rotateX(-Math.PI * 0.5);
  terrainGeo.translate(terrainCenterX, 0, terrainCenterZ);
  const tPos = terrainGeo.attributes.position;
  const terrainGrid = new Float32Array((terrainRes + 1) * (terrainRes + 1));
  for (let i = 0; i < tPos.count; i += 1) {
    const wx = tPos.getX(i);
    const wz = tPos.getZ(i);
    const h = getTerrainHeight(wx, wz) - 0.14;
    tPos.setY(i, h);
    terrainGrid[i] = h;
  }
  terrainGeo.computeVertexNormals();
  ownedGeos.push(terrainGeo);

  function getExactTerrainMeshY(wx, wz) {
    const halfS = terrainSize * 0.5;
    const gx = ((wx - (terrainCenterX - halfS)) / terrainSize) * terrainRes;
    const gz = ((wz - (terrainCenterZ - halfS)) / terrainSize) * terrainRes;
    if (gx < 0 || gx > terrainRes || gz < 0 || gz > terrainRes) {
      return getTerrainHeight(wx, wz) - 0.14;
    }
    const ix0 = Math.min(terrainRes - 1, Math.max(0, Math.floor(gx)));
    const iz0 = Math.min(terrainRes - 1, Math.max(0, Math.floor(gz)));
    const fx = gx - ix0;
    const fz = gz - iz0;
    const stride = terrainRes + 1;
    const h00 = terrainGrid[iz0 * stride + ix0];
    const h10 = terrainGrid[iz0 * stride + ix0 + 1];
    const h01 = terrainGrid[(iz0 + 1) * stride + ix0];
    const h11 = terrainGrid[(iz0 + 1) * stride + ix0 + 1];
    if (fx + fz <= 1) {
      return h00 + fx * (h10 - h00) + fz * (h01 - h00);
    }
    return h11 + (1 - fx) * (h01 - h11) + (1 - fz) * (h10 - h11);
  }

  const terrainMat = createBiomeSplatTerrain('autumn-uk', {
    size: texSize,
    uvScale: 0.115,
    cliffUvScale: 0.092,
    slopeStart: 0.22,
    slopeEnd: 0.48,
    normalStrength: 0.85,
    roughness: 0.95,
    vertexColors: false,
  });
  ownedMats.push(terrainMat);

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.name = 'lake-district-terrain';
  terrainMat.applyToMesh(terrainMesh);
  worldGroup.add(terrainMesh);

  const stoneMat = trackPbrMat(
    new THREE.MeshStandardMaterial({
      color: 0x9b9588,
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughnessMap: stonePbr.roughnessMap,
      roughness: 0.95,
      metalness: 0.01,
      envMapIntensity: 0.30,
      normalScale: new THREE.Vector2(0.95, 0.95),
    }),
    stonePbr,
    0.95,
    true
  );
  const bridgeStoneMat = trackPbrMat(
    new THREE.MeshStandardMaterial({
      color: 0x948d80,
      map: bridgeStonePbr.map,
      normalMap: bridgeStonePbr.normalMap,
      roughnessMap: bridgeStonePbr.roughnessMap,
      roughness: 0.94,
      metalness: 0.01,
      envMapIntensity: 0.32,
      normalScale: new THREE.Vector2(1.0, 1.0),
    }),
    bridgeStonePbr,
    1.0,
    true
  );
  const quoinStoneMat = trackPbrMat(
    new THREE.MeshStandardMaterial({
      color: 0xb7ae9c,
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughnessMap: stonePbr.roughnessMap,
      roughness: 0.92,
      metalness: 0.01,
      envMapIntensity: 0.32,
      normalScale: new THREE.Vector2(0.8, 0.8),
    }),
    stonePbr,
    0.8,
    true
  );
  const cottageWallMat = trackPbrMat(
    new THREE.MeshStandardMaterial({
      color: 0xcbc2b1,
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughnessMap: stonePbr.roughnessMap,
      roughness: 0.92,
      metalness: 0.01,
      envMapIntensity: 0.28,
      normalScale: new THREE.Vector2(0.70, 0.70),
    }),
    stonePbr,
    0.70,
    true
  );
  const brickMat = trackPbrMat(
    new THREE.MeshStandardMaterial({
      map: brickPbr.map,
      normalMap: brickPbr.normalMap,
      roughnessMap: brickPbr.roughnessMap,
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.28,
      normalScale: new THREE.Vector2(1.05, 1.05),
    }),
    brickPbr,
    1.05,
    true
  );
  const woodMat = trackPbrMat(
    new THREE.MeshStandardMaterial({
      color: 0x7b634b,
      map: woodPbr.map,
      normalMap: woodPbr.normalMap,
      roughnessMap: woodPbr.roughnessMap,
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.28,
      normalScale: new THREE.Vector2(0.85, 0.85),
    }),
    woodPbr,
    0.85,
    true
  );
  const darkTimberMat = trackPbrMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b2d22,
      map: woodPbr.map,
      normalMap: woodPbr.normalMap,
      roughnessMap: woodPbr.roughnessMap,
      roughness: 0.90,
      metalness: 0.02,
      envMapIntensity: 0.25,
      normalScale: new THREE.Vector2(0.75, 0.75),
    }),
    woodPbr,
    0.75,
    true
  );
  const slateRoofMat = trackPbrMat(
    new THREE.MeshStandardMaterial({
      color: 0x86909c,
      map: slatePbr.map,
      normalMap: slatePbr.normalMap,
      roughnessMap: slatePbr.roughnessMap,
      roughness: 0.84,
      metalness: 0.06,
      envMapIntensity: 0.42,
      normalScale: new THREE.Vector2(0.95, 0.95),
    }),
    slatePbr,
    0.95,
    true
  );
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: 0x9c4d32,
    roughness: 0.88,
    metalness: 0.02,
  });
  const warmWindowMat = new THREE.MeshStandardMaterial({
    color: 0xe6ad63,
    emissive: 0xd9822b,
    emissiveIntensity: 1.15,
    roughness: 0.24,
    metalness: 0.08,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1e2228,
    metalness: 0.76,
    roughness: 0.44,
    envMapIntensity: 0.85,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0x8f7a56,
    roughness: 0.94,
    metalness: 0.0,
  });
  const reedStalkMat = new THREE.MeshStandardMaterial({
    color: 0x4f5e30,
    roughness: 0.90,
    metalness: 0.0,
  });
  const reedHeadMat = new THREE.MeshStandardMaterial({
    color: 0x4a2e1d,
    roughness: 0.94,
    metalness: 0.0,
  });
  const festivalGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.0,
    roughness: 0.22,
  });
  const festivalPinkMat = new THREE.MeshStandardMaterial({
    color: 0xf9a8d4,
    emissive: 0xec4899,
    emissiveIntensity: 1.9,
    roughness: 0.22,
  });
  const caravanWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xdcd9d0,
    roughness: 0.36,
    metalness: 0.10,
  });
  ownedMats.push(
    stoneMat,
    bridgeStoneMat,
    quoinStoneMat,
    cottageWallMat,
    brickMat,
    woodMat,
    darkTimberMat,
    slateRoofMat,
    terracottaMat,
    warmWindowMat,
    ironMat,
    ropeMat,
    reedStalkMat,
    reedHeadMat,
    festivalGlowMat,
    festivalPinkMat,
    caravanWhiteMat
  );

  const aoPads = [];
  function pushAoPad(x, y, z, sx, sz) {
    aoPads.push({ x, y: y + 0.045, z, sx, sz });
  }

  function buildHorizonGantry(sPos) {
    const sp = sampleTrack(sPos);
    const gantry = new THREE.Group();
    gantry.name = 'mhs-horizon-festival-gantry';
    gantry.position.set(sp.x, sp.y, sp.z);
    gantry.rotation.y = sp.yaw;

    const pillarGeo = new THREE.BoxGeometry(0.95, 8.6, 0.95);
    const pillarL = new THREE.Mesh(pillarGeo, ironMat);
    pillarL.position.set(-7.4, 4.3, 0);
    pillarL.castShadow = true;
    const pillarR = new THREE.Mesh(pillarGeo, ironMat);
    pillarR.position.set(7.4, 4.3, 0);
    pillarR.castShadow = true;
    shadowCasters.push(pillarL, pillarR);
    ownedGeos.push(pillarGeo);

    const beamGeo = new THREE.BoxGeometry(16.2, 2.35, 1.15);
    const beam = new THREE.Mesh(beamGeo, ironMat);
    beam.position.set(0, 7.65, 0);
    beam.castShadow = true;
    shadowCasters.push(beam);
    ownedGeos.push(beamGeo);

    const bannerTex = createBannerTexture('MHS HORIZON FESTIVAL', 'AUTUMN OPEN ROAD GT · LAKE DISTRICT');
    ownedTexs.push(bannerTex);
    const bannerMat = new THREE.MeshStandardMaterial({
      map: bannerTex,
      emissiveMap: bannerTex,
      emissive: 0xffe4b5,
      emissiveIntensity: 0.42,
      roughness: 0.38,
    });
    ownedMats.push(bannerMat);
    const bannerGeo = new THREE.PlaneGeometry(14.8, 2.05);
    ownedGeos.push(bannerGeo);
    const bannerFront = new THREE.Mesh(bannerGeo, bannerMat);
    bannerFront.position.set(0, 7.65, 0.60);
    const bannerBack = new THREE.Mesh(bannerGeo, bannerMat);
    bannerBack.position.set(0, 7.65, -0.60);
    bannerBack.rotation.y = Math.PI;

    const ledStripGeo = new THREE.BoxGeometry(15.4, 0.16, 1.24);
    const ledTop = new THREE.Mesh(ledStripGeo, festivalGlowMat);
    ledTop.position.set(0, 8.88, 0);
    const ledBot = new THREE.Mesh(ledStripGeo, festivalPinkMat);
    ledBot.position.set(0, 6.44, 0);
    ownedGeos.push(ledStripGeo);

    const flagGeo = new THREE.PlaneGeometry(1.1, 3.2);
    const flagL = new THREE.Mesh(flagGeo, festivalPinkMat);
    flagL.position.set(-8.6, 5.2, 0.2);
    const flagR = new THREE.Mesh(flagGeo, festivalGlowMat);
    flagR.position.set(8.6, 5.2, 0.2);
    ownedGeos.push(flagGeo);

    gantry.add(pillarL, pillarR, beam, bannerFront, bannerBack, ledTop, ledBot, flagL, flagR);
    worldGroup.add(gantry);

    pushAoPad(sp.x - sp.rx * 7.4, sp.y, sp.z - sp.rz * 7.4, 3.2, 3.2);
    pushAoPad(sp.x + sp.rx * 7.4, sp.y, sp.z + sp.rz * 7.4, 3.2, 3.2);
  }
  buildHorizonGantry(28);

  const speedTraps = [
    { id: 'trap-woods', name: 'AUTUMN WOODS TRAP', s: trackLength * 0.125, targetKmh: 195 },
    { id: 'trap-village', name: 'VILLAGE LANE TRAP', s: trackLength * 0.468, targetKmh: 175 },
    { id: 'trap-ridge', name: 'HIGHLAND RIDGE TRAP', s: trackLength * 0.915, targetKmh: 210 },
  ];
  const trapBeacons = [];
  const trapPostGeo = new THREE.BoxGeometry(0.45, 5.4, 0.45);
  const trapBarGeo = new THREE.BoxGeometry(0.55, 1.35, 0.55);
  ownedGeos.push(trapPostGeo, trapBarGeo);

  for (let i = 0; i < speedTraps.length; i += 1) {
    const trap = speedTraps[i];
    const sp = sampleTrack(trap.s);
    trap.pos = { x: sp.x, y: sp.y, z: sp.z };
    trap.yaw = sp.yaw;

    const grp = new THREE.Group();
    grp.position.set(sp.x, sp.y, sp.z);
    grp.rotation.y = sp.yaw;
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(trapPostGeo, ironMat);
      post.position.set(side * 6.8, 2.7, 0);
      post.castShadow = true;
      shadowCasters.push(post);
      const beacon = new THREE.Mesh(trapBarGeo, i % 2 === 0 ? festivalPinkMat : festivalGlowMat);
      beacon.position.set(side * 6.8, 4.9, 0);
      grp.add(post, beacon);
      trapBeacons.push(beacon);
      pushAoPad(sp.x + sp.rx * side * 6.8, sp.y, sp.z + sp.rz * side * 6.8, 2.1, 2.1);
    }
    worldGroup.add(grp);
  }

  const buildingFootprints = [];

  function buildStoneCottage(x, y, z, yaw, w, h, d, isBrickBarn = false) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    buildingFootprints.push({ x, z, radius: Math.hypot(w, d) * 0.56 + 2.8 });

    const plinthGeo = applyWorldBoxUvs(new THREE.BoxGeometry(w + 0.36, 3.40, d + 0.36), 2.8, 1.8);
    const plinth = new THREE.Mesh(plinthGeo, stoneMat);
    plinth.position.y = -1.08;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    shadowCasters.push(plinth);
    ownedGeos.push(plinthGeo);
    g.add(plinth);

    const wallGeo = applyWorldBoxUvs(new THREE.BoxGeometry(w, h, d), 2.8, 2.2);
    const wall = new THREE.Mesh(wallGeo, isBrickBarn ? brickMat : cottageWallMat);
    wall.position.y = h * 0.5;
    wall.castShadow = true;
    wall.receiveShadow = true;
    shadowCasters.push(wall);
    ownedGeos.push(wallGeo);
    g.add(wall);

    const ridgeH = Math.max(2.3, d * 0.34);
    const roofGeo = buildGableRoofGeometry(d, w, ridgeH, 0.45);
    roofGeo.rotateY(Math.PI * 0.5);
    const roof = new THREE.Mesh(roofGeo, slateRoofMat);
    roof.position.y = h - 0.05;
    roof.castShadow = true;
    roof.receiveShadow = true;
    shadowCasters.push(roof);
    ownedGeos.push(roofGeo);
    g.add(roof);

    const ridgeCapGeo = new THREE.BoxGeometry(w + 0.96, 0.24, 0.34);
    const ridgeCap = new THREE.Mesh(ridgeCapGeo, stoneMat);
    ridgeCap.position.y = h + ridgeH - 0.02;
    ownedGeos.push(ridgeCapGeo);
    g.add(ridgeCap);

    const quoinGeoA = new THREE.BoxGeometry(0.46, 0.42, 0.34);
    const quoinGeoB = new THREE.BoxGeometry(0.34, 0.42, 0.46);
    ownedGeos.push(quoinGeoA, quoinGeoB);
    const quoinRows = Math.max(4, Math.floor((h - 0.5) / 0.56));
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        for (let r = 0; r < quoinRows; r += 1) {
          const q = new THREE.Mesh((r & 1) === 0 ? quoinGeoA : quoinGeoB, quoinStoneMat);
          q.position.set(sx * (w * 0.5 - 0.06), 0.72 + r * 0.54, sz * (d * 0.5 - 0.06));
          g.add(q);
        }
      }
    }

    if (!isBrickBarn) {
      const chimGeo = new THREE.BoxGeometry(1.12, ridgeH + 1.8, 1.04);
      const chim = new THREE.Mesh(chimGeo, stoneMat);
      chim.position.set(w * 0.30, h + ridgeH * 0.55, -d * 0.06);
      chim.castShadow = true;
      shadowCasters.push(chim);
      const chimCapGeo = new THREE.BoxGeometry(1.30, 0.18, 1.22);
      const chimCap = new THREE.Mesh(chimCapGeo, quoinStoneMat);
      chimCap.position.set(w * 0.30, h + ridgeH + 0.92, -d * 0.06);
      const potGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.52, 8);
      const potL = new THREE.Mesh(potGeo, terracottaMat);
      potL.position.set(w * 0.30 - 0.24, h + ridgeH + 1.22, -d * 0.06);
      const potR = new THREE.Mesh(potGeo, terracottaMat);
      potR.position.set(w * 0.30 + 0.24, h + ridgeH + 1.22, -d * 0.06);
      ownedGeos.push(chimGeo, chimCapGeo, potGeo);
      g.add(chim, chimCap, potL, potR);

      const frameGeo = new THREE.BoxGeometry(1.42, 1.54, 0.24);
      const paneGeo = new THREE.PlaneGeometry(1.18, 1.30);
      const sillGeo = new THREE.BoxGeometry(1.56, 0.14, 0.34);
      const lintelGeo = new THREE.BoxGeometry(1.56, 0.20, 0.30);
      const mullionVGeo = new THREE.BoxGeometry(0.08, 1.34, 0.08);
      const mullionHGeo = new THREE.BoxGeometry(1.22, 0.08, 0.08);
      ownedGeos.push(frameGeo, paneGeo, sillGeo, lintelGeo, mullionVGeo, mullionHGeo);

      const addMullionedWindow = (wx, wy, wz, rotY) => {
        const wg = new THREE.Group();
        wg.position.set(wx, wy, wz);
        wg.rotation.y = rotY;
        const fr = new THREE.Mesh(frameGeo, darkTimberMat);
        const pn = new THREE.Mesh(paneGeo, warmWindowMat);
        pn.position.z = 0.07;
        const sl = new THREE.Mesh(sillGeo, quoinStoneMat);
        sl.position.set(0, -0.82, 0.06);
        const ln = new THREE.Mesh(lintelGeo, quoinStoneMat);
        ln.position.set(0, 0.85, 0.04);
        const mv = new THREE.Mesh(mullionVGeo, darkTimberMat);
        mv.position.z = 0.11;
        const mh = new THREE.Mesh(mullionHGeo, darkTimberMat);
        mh.position.z = 0.11;
        wg.add(fr, pn, sl, ln, mv, mh);
        g.add(wg);
      };

      const upperY = h > 4.9 ? h * 0.72 : h * 0.56;
      const lowerY = 1.95;
      for (const wx of [-w * 0.28, w * 0.28]) {
        addMullionedWindow(wx, lowerY, d * 0.5 + 0.02, 0);
        addMullionedWindow(wx, lowerY, -d * 0.5 - 0.02, Math.PI);
        if (h > 4.8) {
          addMullionedWindow(wx, upperY, d * 0.5 + 0.02, 0);
          addMullionedWindow(wx, upperY, -d * 0.5 - 0.02, Math.PI);
        }
      }

      const doorRecessGeo = new THREE.BoxGeometry(1.36, 2.30, 0.22);
      const doorRecess = new THREE.Mesh(doorRecessGeo, darkTimberMat);
      doorRecess.position.set(0, 1.25, d * 0.5 + 0.03);
      const doorLeafGeo = new THREE.BoxGeometry(1.12, 2.16, 0.14);
      const doorLeaf = new THREE.Mesh(doorLeafGeo, woodMat);
      doorLeaf.position.set(0, 1.22, d * 0.5 + 0.10);
      const porchRoofGeo = buildGableRoofGeometry(1.85, 1.05, 0.62, 0.15);
      const porchRoof = new THREE.Mesh(porchRoofGeo, slateRoofMat);
      porchRoof.position.set(0, 2.48, d * 0.5 + 0.55);
      ownedGeos.push(doorRecessGeo, doorLeafGeo, porchRoofGeo);
      g.add(doorRecess, doorLeaf, porchRoof);
    } else {
      const doorFrameGeo = new THREE.BoxGeometry(3.6, 3.85, 0.24);
      const doorFrame = new THREE.Mesh(doorFrameGeo, darkTimberMat);
      doorFrame.position.set(0, 1.95, d * 0.5 + 0.02);
      const doorGeo = new THREE.BoxGeometry(3.25, 3.6, 0.16);
      const door = new THREE.Mesh(doorGeo, woodMat);
      door.position.set(0, 1.84, d * 0.5 + 0.08);
      const braceGeo = new THREE.BoxGeometry(3.15, 0.16, 0.08);
      const b1 = new THREE.Mesh(braceGeo, darkTimberMat);
      b1.position.set(0, 1.84, d * 0.5 + 0.18);
      b1.rotation.z = 0.62;
      const b2 = new THREE.Mesh(braceGeo, darkTimberMat);
      b2.position.set(0, 1.84, d * 0.5 + 0.18);
      b2.rotation.z = -0.62;
      ownedGeos.push(doorFrameGeo, doorGeo, braceGeo);
      g.add(doorFrame, door, b1, b2);
    }

    batchStaticGroupMeshes(g, shadowCasters, ownedGeos);
    worldGroup.add(g);
    pushAoPad(x, y, z, w + 3.6, d + 3.6);
  }

  const villageSpecs = [
    { frac: 0.305, lat: -14.8, w: 11.5, h: 5.2, d: 8.2, barn: false },
    { frac: 0.332, lat: -15.6, w: 10.2, h: 4.8, d: 7.6, barn: false },
    { frac: 0.358, lat: 21.8, w: 14.5, h: 6.0, d: 9.2, barn: true },
    { frac: 0.388, lat: -14.5, w: 12.0, h: 5.4, d: 8.0, barn: false },
    { frac: 0.412, lat: 22.4, w: 13.8, h: 5.8, d: 8.8, barn: true },
    { frac: 0.445, lat: -15.2, w: 10.8, h: 5.0, d: 7.8, barn: false },
    { frac: 0.474, lat: 15.0, w: 11.4, h: 5.2, d: 8.2, barn: false },
    { frac: 0.502, lat: -15.0, w: 9.8, h: 4.8, d: 7.2, barn: false },
  ];
  for (let i = 0; i < villageSpecs.length; i += 1) {
    const vs = villageSpecs[i];
    const sp = sampleTrack(trackLength * vs.frac);
    const wx = sp.x + sp.rx * vs.lat;
    const wz = sp.z + sp.rz * vs.lat;
    const wy = Math.max(sp.y - 0.12, getExactTerrainMeshY(wx, wz));
    buildStoneCottage(wx, wy, wz, sp.yaw + (vs.lat > 0 ? -Math.PI * 0.5 : Math.PI * 0.5), vs.w, vs.h, vs.d, vs.barn);
  }

  function buildBritishCaravan() {
    const sp = sampleTrack(trackLength * 0.382);
    const cx = sp.x + sp.rx * 17.6;
    const cz = sp.z + sp.rz * 17.6;
    const cy = sp.y;
    const caravan = new THREE.Group();
    caravan.name = 'british-countryside-caravan';
    caravan.position.set(cx, cy, cz);
    caravan.rotation.y = sp.yaw + 0.18;
    buildingFootprints.push({ x: cx, z: cz, radius: 4.5 });

    const bodyGeo = new THREE.BoxGeometry(2.35, 2.25, 5.4);
    const body = new THREE.Mesh(bodyGeo, caravanWhiteMat);
    body.position.y = 1.48;
    body.castShadow = true;
    shadowCasters.push(body);
    ownedGeos.push(bodyGeo);

    const stripeGeo = new THREE.BoxGeometry(2.40, 0.24, 5.44);
    const stripe = new THREE.Mesh(stripeGeo, terracottaMat);
    stripe.position.y = 1.24;
    ownedGeos.push(stripeGeo);

    const winGeo = new THREE.BoxGeometry(2.42, 0.68, 1.55);
    const win = new THREE.Mesh(winGeo, ironMat);
    win.position.set(0, 1.78, 0.3);
    ownedGeos.push(winGeo);

    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 2.52, 14);
    wheelGeo.rotateZ(Math.PI * 0.5);
    const axle = new THREE.Mesh(wheelGeo, ironMat);
    axle.position.set(0, 0.36, 0.2);
    ownedGeos.push(wheelGeo);

    caravan.add(body, stripe, win, axle);
    worldGroup.add(caravan);
    pushAoPad(cx, cy, cz, 3.8, 6.8);
  }
  buildBritishCaravan();

  function buildLakesideJettyAndLake() {
    const sp = sampleTrack(jettyCenterS);
    const jetty = new THREE.Group();
    jetty.name = 'lakeside-wooden-jetty';
    const shoreX = sp.x - sp.rx * 9.5;
    const shoreZ = sp.z - sp.rz * 9.5;
    jetty.position.set(shoreX, 0.72, shoreZ);
    jetty.rotation.y = Math.atan2(sp.rx, sp.rz);

    const deckParts = [];
    const plankCount = 44;
    const plankLen = 24.4 / plankCount;
    for (let i = 0; i < plankCount; i += 1) {
      const z = -0.6 - i * plankLen;
      const wJitter = 4.78 + (((i * 19) % 5) - 2) * 0.04;
      const p = new THREE.BoxGeometry(wJitter, 0.14, plankLen * 0.84);
      p.translate(0, ((i % 3) - 1) * 0.008, z);
      deckParts.push(p);
    }
    const stringerL = new THREE.BoxGeometry(0.24, 0.28, 24.6);
    stringerL.translate(-1.95, -0.18, -12.3);
    const stringerC = new THREE.BoxGeometry(0.24, 0.28, 24.6);
    stringerC.translate(0, -0.18, -12.3);
    const stringerR = new THREE.BoxGeometry(0.24, 0.28, 24.6);
    stringerR.translate(1.95, -0.18, -12.3);
    deckParts.push(stringerL, stringerC, stringerR);

    const deckGeo = mergeSimpleGeometries(deckParts);
    const deck = new THREE.Mesh(deckGeo, woodMat);
    deck.castShadow = true;
    deck.receiveShadow = true;
    shadowCasters.push(deck);
    ownedGeos.push(deckGeo);
    jetty.add(deck);

    const pileGeo = new THREE.CylinderGeometry(0.18, 0.23, 3.2, 10);
    const postGeo = new THREE.BoxGeometry(0.16, 1.02, 0.16);
    const bollardBaseGeo = new THREE.CylinderGeometry(0.22, 0.26, 0.12, 12);
    const bollardDrumGeo = new THREE.CylinderGeometry(0.13, 0.16, 0.44, 12);
    const bollardCapGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.10, 12);
    const ropeCoilGeo = new THREE.TorusGeometry(0.18, 0.042, 7, 14);
    ropeCoilGeo.rotateX(Math.PI * 0.5);
    ownedGeos.push(pileGeo, postGeo, bollardBaseGeo, bollardDrumGeo, bollardCapGeo, ropeCoilGeo);

    for (let z = -1.6; z >= -23.6; z -= 3.6) {
      for (const x of [-2.18, 2.18]) {
        const pile = new THREE.Mesh(pileGeo, darkTimberMat);
        pile.position.set(x, -0.75, z);
        pile.castShadow = true;
        const post = new THREE.Mesh(postGeo, woodMat);
        post.position.set(x, 0.52, z);
        jetty.add(pile, post);
      }
    }

    const bollardPositions = [
      [-1.92, -6.5],
      [1.92, -13.5],
      [-1.92, -21.8],
      [1.92, -21.8],
    ];
    for (let i = 0; i < bollardPositions.length; i += 1) {
      const [bx, bz] = bollardPositions[i];
      const bBase = new THREE.Mesh(bollardBaseGeo, ironMat);
      bBase.position.set(bx, 0.12, bz);
      const bDrum = new THREE.Mesh(bollardDrumGeo, ironMat);
      bDrum.position.set(bx, 0.36, bz);
      const bCap = new THREE.Mesh(bollardCapGeo, ironMat);
      bCap.position.set(bx, 0.60, bz);
      const r1 = new THREE.Mesh(ropeCoilGeo, ropeMat);
      r1.position.set(bx, 0.24, bz);
      const r2 = new THREE.Mesh(ropeCoilGeo, ropeMat);
      r2.position.set(bx, 0.33, bz);
      jetty.add(bBase, bDrum, bCap, r1, r2);
    }

    const railGeo = new THREE.BoxGeometry(0.11, 0.12, 22.6);
    const midRailGeo = new THREE.BoxGeometry(0.08, 0.08, 22.6);
    const railL = new THREE.Mesh(railGeo, woodMat);
    railL.position.set(-2.18, 0.96, -12.2);
    const railR = new THREE.Mesh(railGeo, woodMat);
    railR.position.set(2.18, 0.96, -12.2);
    const midL = new THREE.Mesh(midRailGeo, woodMat);
    midL.position.set(-2.18, 0.52, -12.2);
    const midR = new THREE.Mesh(midRailGeo, woodMat);
    midR.position.set(2.18, 0.52, -12.2);
    ownedGeos.push(railGeo, midRailGeo);
    jetty.add(railL, railR, midL, midR);

    const lampPostGeo = new THREE.CylinderGeometry(0.07, 0.13, 3.1, 10);
    const lampPost = new THREE.Mesh(lampPostGeo, ironMat);
    lampPost.position.set(1.9, 1.55, -23.2);
    const lanternCapGeo = new THREE.ConeGeometry(0.32, 0.26, 8);
    const lanternCap = new THREE.Mesh(lanternCapGeo, ironMat);
    lanternCap.position.set(1.9, 3.42, -23.2);
    const lanternGeo = new THREE.CylinderGeometry(0.20, 0.16, 0.38, 8);
    const lantern = new THREE.Mesh(lanternGeo, warmWindowMat);
    lantern.position.set(1.9, 3.12, -23.2);
    ownedGeos.push(lampPostGeo, lanternCapGeo, lanternGeo);
    jetty.add(lampPost, lanternCap, lantern);

    const boatHullParts = [];
    const hullBottom = new THREE.BoxGeometry(1.55, 0.22, 3.8);
    hullBottom.translate(0, -0.18, 0);
    const gunwaleL = new THREE.BoxGeometry(0.14, 0.44, 4.1);
    gunwaleL.translate(-0.78, 0.04, 0);
    const gunwaleR = new THREE.BoxGeometry(0.14, 0.44, 4.1);
    gunwaleR.translate(0.78, 0.04, 0);
    const thwart1 = new THREE.BoxGeometry(1.52, 0.08, 0.34);
    thwart1.translate(0, 0.05, -0.8);
    const thwart2 = new THREE.BoxGeometry(1.52, 0.08, 0.34);
    thwart2.translate(0, 0.05, 0.7);
    const bowCap = new THREE.ConeGeometry(0.84, 1.15, 4);
    bowCap.rotateY(Math.PI * 0.25);
    bowCap.rotateX(-Math.PI * 0.5);
    bowCap.scale(1.0, 0.48, 1.0);
    bowCap.translate(0, 0.0, -2.52);
    boatHullParts.push(hullBottom, gunwaleL, gunwaleR, thwart1, thwart2, bowCap);
    const boatGeo = mergeSimpleGeometries(boatHullParts);
    const boat = new THREE.Mesh(boatGeo, woodMat);
    boat.position.set(-5.6, -0.52, -16.5);
    boat.rotation.y = 0.35;
    boat.castShadow = true;
    shadowCasters.push(boat);
    ownedGeos.push(boatGeo);
    jetty.add(boat);

    const reedStalkGeo = new THREE.CylinderGeometry(0.022, 0.036, 1.65, 5);
    reedStalkGeo.translate(0, 0.82, 0);
    const reedHeadGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.28, 6);
    reedHeadGeo.translate(0, 1.48, 0);
    ownedGeos.push(reedStalkGeo, reedHeadGeo);

    const reedPositions = [];
    for (let c = 0; c < 46; c += 1) {
      const side = c % 2 === 0 ? -1 : 1;
      const rx = side * (3.2 + rand() * 14.5);
      const rz = -1.2 - rand() * 10.5;
      reedPositions.push({ x: rx, z: rz, sc: 0.72 + rand() * 0.62, tiltX: (rand() - 0.5) * 0.22, tiltZ: (rand() - 0.5) * 0.22 });
    }
    const reedStalkInst = new THREE.InstancedMesh(reedStalkGeo, reedStalkMat, reedPositions.length);
    const reedHeadInst = new THREE.InstancedMesh(reedHeadGeo, reedHeadMat, reedPositions.length);
    const rDummy = new THREE.Object3D();
    for (let i = 0; i < reedPositions.length; i += 1) {
      const rp = reedPositions[i];
      rDummy.position.set(rp.x, -0.92, rp.z);
      rDummy.rotation.set(rp.tiltX, i * 1.1, rp.tiltZ);
      rDummy.scale.set(rp.sc, rp.sc, rp.sc);
      rDummy.updateMatrix();
      reedStalkInst.setMatrixAt(i, rDummy.matrix);
      reedHeadInst.setMatrixAt(i, rDummy.matrix);
    }
    reedStalkInst.instanceMatrix.needsUpdate = true;
    reedHeadInst.instanceMatrix.needsUpdate = true;
    batchStaticGroupMeshes(jetty, shadowCasters, ownedGeos);
    jetty.add(reedStalkInst, reedHeadInst);

    worldGroup.add(jetty);

    if (planarManager) {
      planarManager.addReflector({
        id: 'autumn-lake',
        width: 146,
        height: 122,
        position: [lakeCenterX, 0.0, lakeCenterZ],
        planeY: 0.0,
        isLargeWater: true,
        puddleShape: false,
        color: 0x152b36,
        tintOpacity: 0.26,
        opacity: 0.94,
        distortion: 0.011,
        skyHorizon: 0xb89672,
        skyZenith: 0x2f3d4d,
        trackS: jettyCenterS,
        forwardRange: 230,
        backRange: 140,
        scene: worldGroup,
      });
    }
  }
  buildLakesideJettyAndLake();

  function buildRiverFordAndStoneBridge() {
    const sp = sampleTrack(fordCenterS);
    const bridgeSp = sampleTrack(wrapS(fordCenterS + 14));
    const bridge = new THREE.Group();
    bridge.name = 'medieval-stone-arch-bridge';
    bridge.position.set(bridgeSp.x - bridgeSp.rx * 11.4, 0.0, bridgeSp.z - bridgeSp.rz * 11.4);
    bridge.rotation.y = bridgeSp.yaw + 0.08;

    const spanLength = 42;
    const halfSpan = spanLength * 0.5;
    const archZs = [-12.2, 0.0, 12.2];
    const archR = 4.4;
    const springY = 0.08;
    const footY = -1.35;
    const bridgeParts = [];

    const elevShape = new THREE.Shape();
    elevShape.moveTo(-halfSpan, footY);
    for (let a = 0; a < archZs.length; a += 1) {
      const az = archZs[a];
      elevShape.lineTo(az - archR, footY);
      elevShape.lineTo(az - archR, springY);
      const arcSegs = 16;
      for (let k = 1; k <= arcSegs; k += 1) {
        const ang = Math.PI * (1 - k / arcSegs);
        elevShape.lineTo(az + Math.cos(ang) * archR, springY + Math.sin(ang) * archR);
      }
      elevShape.lineTo(az + archR, footY);
    }
    elevShape.lineTo(halfSpan, footY);
    elevShape.lineTo(halfSpan, 4.92);
    const topSegs = 16;
    for (let s = 1; s <= topSegs; s += 1) {
      const u = halfSpan - (s / topSegs) * spanLength;
      const tNorm = u / halfSpan;
      const deckY = 4.92 + (1 - tNorm * tNorm) * 0.78;
      elevShape.lineTo(u, deckY);
    }
    elevShape.closePath();

    const bodyExtrude = new THREE.ExtrudeGeometry(elevShape, {
      depth: 6.2,
      bevelEnabled: false,
    });
    bodyExtrude.translate(0, 0, -3.1);
    bodyExtrude.rotateY(Math.PI * 0.5);
    bridgeParts.push(bodyExtrude);

    const segs = 12;
    for (let i = 0; i < segs; i += 1) {
      const t0 = -0.5 + i / segs;
      const t1 = -0.5 + (i + 1) / segs;
      const tm = (t0 + t1) * 0.5;
      const zMid = tm * spanLength;
      const segLen = spanLength / segs + 0.14;
      const hump = (1 - 4 * tm * tm) * 0.78;
      const slope = -8 * tm * 0.78 / spanLength;

      for (const side of [-1, 1]) {
        const parSeg = new THREE.BoxGeometry(0.68, 1.18, segLen);
        parSeg.rotateX(-slope);
        parSeg.translate(side * 2.86, 5.45 + hump, zMid);
        bridgeParts.push(parSeg);

        const copeSeg = new THREE.BoxGeometry(0.84, 0.22, segLen);
        copeSeg.rotateX(-slope);
        copeSeg.translate(side * 2.86, 6.12 + hump, zMid);
        bridgeParts.push(copeSeg);
      }
    }

    const pierZs = [-18.8, -6.1, 6.1, 18.8];
    for (let i = 0; i < pierZs.length; i += 1) {
      const pz = pierZs[i];
      for (const side of [-1, 1]) {
        const cutwater = new THREE.CylinderGeometry(0.82, 1.24, 4.3, 3);
        cutwater.rotateY(side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
        cutwater.translate(side * 3.55, 1.35, pz);
        bridgeParts.push(cutwater);

        const cutCap = new THREE.ConeGeometry(0.96, 0.78, 3);
        cutCap.rotateY(side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
        cutCap.translate(side * 3.55, 3.85, pz);
        bridgeParts.push(cutCap);
      }
    }

    for (let a = 0; a < archZs.length; a += 1) {
      const az = archZs[a];
      const voussoirCount = 13;
      for (let v = 0; v < voussoirCount; v += 1) {
        const ang = (v + 0.5) / voussoirCount * Math.PI;
        const vy = springY + Math.sin(ang) * (archR + 0.28);
        const vz = az + Math.cos(ang) * (archR + 0.28);
        for (const side of [-1, 1]) {
          const block = new THREE.BoxGeometry(0.32, 0.72, 0.74);
          block.rotateX(ang - Math.PI * 0.5);
          block.translate(side * 3.16, vy, vz);
          bridgeParts.push(block);
        }
      }
    }

    const bridgeGeo = applyWorldBoxUvs(mergeSimpleGeometries(bridgeParts), 3.4, 2.4);
    ownedGeos.push(bridgeGeo);
    const bridgeMesh = new THREE.Mesh(bridgeGeo, bridgeStoneMat);
    bridgeMesh.castShadow = true;
    bridgeMesh.receiveShadow = true;
    shadowCasters.push(bridgeMesh);
    bridge.add(bridgeMesh);

    worldGroup.add(bridge);

    const fordSignTex = createFordSignTexture();
    ownedTexs.push(fordSignTex);
    const fordSignMat = new THREE.MeshStandardMaterial({ map: fordSignTex, roughness: 0.44 });
    ownedMats.push(fordSignMat);
    const signPostGeo = new THREE.CylinderGeometry(0.08, 0.09, 2.8, 8);
    const signBoardGeo = new THREE.BoxGeometry(1.7, 1.1, 0.09);
    ownedGeos.push(signPostGeo, signBoardGeo);

    const signSp = sampleTrack(fordCenterS - fordHalfSpan - 8);
    const signGroup = new THREE.Group();
    signGroup.position.set(signSp.x + signSp.rx * 7.2, signSp.y, signSp.z + signSp.rz * 7.2);
    signGroup.rotation.y = signSp.yaw;
    const spPost = new THREE.Mesh(signPostGeo, ironMat);
    spPost.position.y = 1.4;
    const spBoard = new THREE.Mesh(signBoardGeo, fordSignMat);
    spBoard.position.y = 2.45;
    signGroup.add(spPost, spBoard);
    worldGroup.add(signGroup);
    pushAoPad(signGroup.position.x, signGroup.position.y, signGroup.position.z, 1.8, 1.8);

    if (planarManager) {
      planarManager.addReflector({
        id: 'river-ford',
        width: 124,
        height: 84,
        position: [sp.x - sp.rx * 7.0, 0.0, sp.z - sp.rz * 7.0],
        rotation: sp.yaw,
        planeY: 0.0,
        isLargeWater: true,
        puddleShape: false,
        color: 0x1a3e4d,
        tintOpacity: 0.24,
        opacity: 0.92,
        distortion: 0.015,
        skyHorizon: 0xb89672,
        skyZenith: 0x2f3d4d,
        trackS: fordCenterS,
        forwardRange: 210,
        backRange: 130,
        scene: worldGroup,
      });
    }
  }
  buildRiverFordAndStoneBridge();

  if (planarManager) {
    for (let i = 0; i < puddleDefs.length; i += 1) {
      const p = puddleDefs[i];
      const sp = sampleTrack(p.s);
      const py = getRoadHeightAt(p.s, p.lat) + 0.075;
      planarManager.addReflector({
        id: p.id,
        width: p.width,
        height: p.length,
        position: [sp.x + sp.rx * p.lat, py, sp.z + sp.rz * p.lat],
        rotation: sp.yaw,
        planeY: py,
        isLargeWater: false,
        puddleShape: true,
        color: 0x1f2832,
        tintOpacity: 0.22,
        opacity: 0.86,
        distortion: 0.007,
        skyHorizon: 0xb89672,
        skyZenith: 0x2f3d4d,
        trackS: p.s,
        forwardRange: 135,
        backRange: 45,
        scene: worldGroup,
      });
    }
  }

  const foliageFactory = createBotanicalFoliageFactory({
    size: texSize,
    anisotropy: 4,
    windStrength: 0.20,
  });
  const birchSpec = foliageFactory.buildTreeSpec('autumn-birch', { seed: 3701 });
  const oakSpec = foliageFactory.buildTreeSpec('autumn-oak', { seed: 3709 });
  const pineSpec = foliageFactory.buildTreeSpec('alpine-pine', { seed: 3717 });

  const birchList = [];
  const oakList = [];
  const pineList = [];
  const placedTreeCoords = [];
  const treeDensity = qualityTier === 'eco' ? 0.55 : 1.0;
  const totalSlots = Math.round(540 * treeDensity);
  const _treeProj = { dist: 0, lateral: 0, x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: -1, rx: 1, rz: 0, yaw: 0, slope: 0, curvature: 0 };

  function hitsAnyBuilding(wx, wz, extraPad = 0) {
    for (let b = 0; b < buildingFootprints.length; b += 1) {
      const bf = buildingFootprints[b];
      if (Math.hypot(wx - bf.x, wz - bf.z) < bf.radius + extraPad) return true;
    }
    return false;
  }

  for (let i = 0; i < totalSlots; i += 1) {
    const s = (i / totalSlots) * trackLength + (rand() - 0.5) * 7;
    const ws = wrapS(s);
    const zone = getZoneAtS(ws);
    const side = (i & 1) === 0 ? -1 : 1;

    if (zone === 'LAKE JETTY' && side < 0 && Math.abs(signedDeltaS(ws, jettyCenterS)) < 118) continue;
    if (zone === 'RIVER FORD' && Math.abs(signedDeltaS(ws, fordCenterS)) < 62) continue;
    if (zone === 'STONE VILLAGE' && side > 0 && ws >= farmyardStartS - 16 && ws <= farmyardEndS + 16) continue;

    const minLat = zone === 'STONE VILLAGE' ? 17.5 : 11.4;
    const lat = side * (minLat + Math.pow(rand(), 0.85) * 44.0);
    const sp = sampleTrack(ws, _sampleTmp);
    const wx = sp.x + sp.rx * lat;
    const wz = sp.z + sp.rz * lat;

    const nearest = findNearestRingSample(wx, wz);
    if (nearest.dist < 10.6) continue;
    const exactProj = projectWorld(wx, wz, nearest.sample.s, _treeProj);
    const absExactLat = Math.abs(exactProj.lateral);
    if (absExactLat < 10.4) continue;
    if (
      isInFarmyard(exactProj.dist, exactProj.lateral) ||
      (exactProj.dist >= farmyardStartS - 16 && exactProj.dist <= farmyardEndS + 16 && exactProj.lateral > 0 && exactProj.lateral < 19.5)
    ) {
      continue;
    }
    if (Math.abs(signedDeltaS(exactProj.dist, fordCenterS)) < 62 && absExactLat < 21) continue;
    if (Math.hypot((wx - lakeCenterX) / 78, (wz - lakeCenterZ) / 68) < 1.08) continue;
    if (hitsAnyBuilding(wx, wz, 1.5)) continue;

    const wy = getExactTerrainMeshY(wx, wz);
    if (wy < 0.35) continue;

    const sc = 0.88 + rand() * 0.82;
    const rotY = rand() * TAU;
    const minRoadDist = Math.min(nearest.dist, absExactLat);
    const pick = rand();
    const species = pick < 0.44 ? 'autumn-birch' : pick < 0.74 ? 'autumn-oak' : 'alpine-pine';
    const entry = { x: wx, y: wy, z: wz, sc, rotY, species, minRoadDist };
    placedTreeCoords.push(entry);

    if (species === 'autumn-birch') birchList.push(entry);
    else if (species === 'autumn-oak') oakList.push(entry);
    else pineList.push(entry);

    if (minRoadDist < 24) {
      const aoR = (species === 'autumn-oak' ? oakSpec.contactAoRadius : species === 'autumn-birch' ? birchSpec.contactAoRadius : pineSpec.contactAoRadius) * 2.1 * sc;
      pushAoPad(wx, wy, wz, aoR, aoR);
    }
  }

  const dummy = new THREE.Object3D();
  const tintTmp = new THREE.Color();

  function buildBotanicalInstancedSpecies(list, spec, tintLo, tintHi) {
    if (list.length === 0) return;
    const trunkMesh = new THREE.InstancedMesh(spec.trunkGeo, spec.trunkMat, list.length);
    const canopyMesh = new THREE.InstancedMesh(spec.canopyGeo, spec.canopyMat, list.length);
    trunkMesh.name = `botanical-trunk-${spec.species}`;
    canopyMesh.name = `botanical-canopy-${spec.species}`;
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;
    canopyMesh.castShadow = true;
    canopyMesh.receiveShadow = true;
    shadowCasters.push(trunkMesh, canopyMesh);

    for (let i = 0; i < list.length; i += 1) {
      const t = list[i];
      dummy.position.set(t.x, t.y - 0.16, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.set(t.sc, t.sc * (0.94 + (i % 5) * 0.03), t.sc);
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(i, dummy.matrix);
      canopyMesh.setMatrixAt(i, dummy.matrix);

      const shade = tintLo + ((i * 29) % 13) / 12 * (tintHi - tintLo);
      tintTmp.setRGB(shade, shade * (0.96 + (i % 3) * 0.025), shade * 0.94);
      canopyMesh.setColorAt(i, tintTmp);
    }
    trunkMesh.instanceMatrix.needsUpdate = true;
    canopyMesh.instanceMatrix.needsUpdate = true;
    if (canopyMesh.instanceColor) canopyMesh.instanceColor.needsUpdate = true;
    worldGroup.add(trunkMesh, canopyMesh);
  }

  buildBotanicalInstancedSpecies(birchList, birchSpec, 0.88, 1.06);
  buildBotanicalInstancedSpecies(oakList, oakSpec, 0.86, 1.05);
  buildBotanicalInstancedSpecies(pineList, pineSpec, 0.84, 1.02);

  const undergrowth = createRoadsideUndergrowthAssets('autumn-uk', {
    size: texSize,
    sharedWindUniforms: foliageFactory.windUniforms,
    windStrength: 0.22,
    grassWidth: 1.08,
    grassHeight: 0.78,
    scatterSize: 2.65,
  });

  const grassSlots = [];
  const scatterSlots = [];
  const rockSlots = [];
  const grassTarget = qualityTier === 'eco' ? 320 : 680;
  const scatterTarget = qualityTier === 'eco' ? 160 : 340;
  const rockTarget = qualityTier === 'eco' ? 65 : 135;

  for (let i = 0; i < grassTarget; i += 1) {
    const s = (i / grassTarget) * trackLength + (rand() - 0.5) * 4;
    const ws = wrapS(s);
    const zone = getZoneAtS(ws);
    const side = (i & 1) === 0 ? -1 : 1;
    if (zone === 'RIVER FORD' && Math.abs(signedDeltaS(ws, fordCenterS)) < 58) continue;
    if (zone === 'STONE VILLAGE' && side > 0 && ws >= farmyardStartS - 10 && ws <= farmyardEndS + 10) continue;

    const lat = side * (halfWidth + 0.65 + rand() * 5.2);
    const sp = sampleTrack(ws, _sampleTmp);
    const wx = sp.x + sp.rx * lat;
    const wz = sp.z + sp.rz * lat;
    const nearest = findNearestRingSample(wx, wz);
    if (nearest.dist < halfWidth + 0.58) continue;
    if (hitsAnyBuilding(wx, wz, 0.4)) continue;
    const wy = getExactTerrainMeshY(wx, wz);
    if (wy < 0.16) continue;
    grassSlots.push({ x: wx, y: wy - 0.08, z: wz, rotY: rand() * TAU, sc: 0.78 + rand() * 0.80 });
  }

  if (grassSlots.length > 0) {
    const grassInst = new THREE.InstancedMesh(undergrowth.grassGeo, undergrowth.grassMat, grassSlots.length);
    grassInst.name = 'autumn-roadside-bracken-grass';
    grassInst.receiveShadow = true;
    for (let i = 0; i < grassSlots.length; i += 1) {
      const g = grassSlots[i];
      dummy.position.set(g.x, g.y, g.z);
      dummy.rotation.set(0, g.rotY, 0);
      dummy.scale.set(g.sc, g.sc * (0.88 + (i % 4) * 0.08), g.sc);
      dummy.updateMatrix();
      grassInst.setMatrixAt(i, dummy.matrix);
      const v = 0.86 + (i % 7) * 0.03;
      tintTmp.setRGB(v, v * 0.96, v * 0.90);
      grassInst.setColorAt(i, tintTmp);
    }
    grassInst.instanceMatrix.needsUpdate = true;
    if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
    worldGroup.add(grassInst);
  }

  for (let i = 0; i < scatterTarget; i += 1) {
    const s = (i / scatterTarget) * trackLength + (rand() - 0.5) * 4;
    const ws = wrapS(s);
    if (Math.abs(signedDeltaS(ws, fordCenterS)) < 58) continue;
    const side = (i & 1) === 0 ? -1 : 1;
    const lat = side * (halfWidth - 0.85 + rand() * 2.15);
    const sp = sampleTrack(ws, _sampleTmp);
    const wx = sp.x + sp.rx * lat;
    const wz = sp.z + sp.rz * lat;
    const wy = getRoadHeightAt(ws, lat) + 0.06;
    scatterSlots.push({ x: wx, y: wy, z: wz, rotY: rand() * TAU, sc: 0.72 + rand() * 0.65 });
  }

  if (scatterSlots.length > 0) {
    const scatterInst = new THREE.InstancedMesh(undergrowth.scatterGeo, undergrowth.scatterMat, scatterSlots.length);
    scatterInst.name = 'autumn-tarmac-leaf-scatter';
    scatterInst.receiveShadow = true;
    scatterInst.renderOrder = 2;
    for (let i = 0; i < scatterSlots.length; i += 1) {
      const sc = scatterSlots[i];
      dummy.position.set(sc.x, sc.y, sc.z);
      dummy.rotation.set(0, sc.rotY, 0);
      dummy.scale.set(sc.sc, 1, sc.sc);
      dummy.updateMatrix();
      scatterInst.setMatrixAt(i, dummy.matrix);
    }
    scatterInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(scatterInst);
  }

  for (let i = 0; i < rockTarget; i += 1) {
    const s = (i / rockTarget) * trackLength + (rand() - 0.5) * 9;
    const ws = wrapS(s);
    const side = (i & 1) === 0 ? -1 : 1;
    const lat = side * (halfWidth + 3.4 + rand() * 14.0);
    const sp = sampleTrack(ws, _sampleTmp);
    const wx = sp.x + sp.rx * lat;
    const wz = sp.z + sp.rz * lat;
    const nearest = findNearestRingSample(wx, wz);
    if (nearest.dist < halfWidth + 2.8) continue;
    if (hitsAnyBuilding(wx, wz, 1.2)) continue;
    const wy = getExactTerrainMeshY(wx, wz);
    if (wy < -0.25) continue;
    rockSlots.push({
      x: wx,
      y: wy - 0.22,
      z: wz,
      rx: (rand() - 0.5) * 0.28,
      ry: rand() * TAU,
      rz: (rand() - 0.5) * 0.28,
      sx: 0.65 + rand() * 1.15,
      sy: 0.55 + rand() * 0.85,
      sz: 0.65 + rand() * 1.15,
    });
  }

  if (rockSlots.length > 0) {
    const rockInst = new THREE.InstancedMesh(undergrowth.rockGeo, undergrowth.rockMat, rockSlots.length);
    rockInst.name = 'lake-district-mossy-rocks';
    rockInst.castShadow = true;
    rockInst.receiveShadow = true;
    shadowCasters.push(rockInst);
    for (let i = 0; i < rockSlots.length; i += 1) {
      const r = rockSlots[i];
      dummy.position.set(r.x, r.y, r.z);
      dummy.rotation.set(r.rx, r.ry, r.rz);
      dummy.scale.set(r.sx, r.sy, r.sz);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
    }
    rockInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(rockInst);
  }

  const wallSlots = [];
  for (let s = 18; s < trackLength; s += 10.6) {
    const zone = getZoneAtS(s);
    if (zone === 'RIVER FORD' && Math.abs(signedDeltaS(s, fordCenterS)) < 62) continue;
    const sp = sampleTrack(s, _sampleTmp);
    for (const side of [-1, 1]) {
      if (zone === 'LAKE JETTY' && side < 0) continue;
      if (zone === 'STONE VILLAGE' && side > 0 && s >= farmyardStartS - 12 && s <= farmyardEndS + 12) continue;
      const lat = side * (halfWidth + 2.65);
      const wx = sp.x + sp.rx * lat;
      const wz = sp.z + sp.rz * lat;
      const nearest = findNearestRingSample(wx, wz);
      if (nearest.dist < halfWidth + 2.05) continue;
      const exactW = projectWorld(wx, wz, nearest.sample.s, _treeProj);
      if (Math.abs(exactW.lateral) < halfWidth + 1.95) continue;
      wallSlots.push({ x: wx, y: sp.y, z: wz, yaw: sp.yaw });
    }
  }

  if (wallSlots.length > 0) {
    const wallGeo = buildCotswoldWallSegmentGeo(8.9);
    ownedGeos.push(wallGeo);
    const wallInst = new THREE.InstancedMesh(wallGeo, stoneMat, wallSlots.length);
    wallInst.name = 'cotswold-dry-stone-walls';
    wallInst.castShadow = true;
    wallInst.receiveShadow = true;
    shadowCasters.push(wallInst);
    for (let i = 0; i < wallSlots.length; i += 1) {
      const w = wallSlots[i];
      dummy.position.set(w.x, w.y - 0.04, w.z);
      dummy.rotation.set(0, w.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      wallInst.setMatrixAt(i, dummy.matrix);
    }
    wallInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(wallInst);
  }

  const chevronTex = createChevronTexture();
  ownedTexs.push(chevronTex);
  const chevronMat = new THREE.MeshStandardMaterial({ map: chevronTex, roughness: 0.48 });
  ownedMats.push(chevronMat);

  const chevronList = [];
  for (let s = 40; s < trackLength; s += 28) {
    const sp = sampleTrack(s, _sampleTmp);
    if (Math.abs(sp.curvature) > 0.0046) {
      const outerSide = sp.curvature > 0 ? -1 : 1;
      const lat = outerSide * (halfWidth + 1.85);
      chevronList.push({
        x: sp.x + sp.rx * lat,
        y: sp.y,
        z: sp.z + sp.rz * lat,
        yaw: sp.yaw + (outerSide < 0 ? 0.35 : -0.35),
      });
    }
  }
  if (chevronList.length > 0) {
    const chevGeo = new THREE.BoxGeometry(1.15, 0.92, 0.12);
    ownedGeos.push(chevGeo);
    const chevInst = new THREE.InstancedMesh(chevGeo, chevronMat, chevronList.length);
    for (let i = 0; i < chevronList.length; i += 1) {
      const c = chevronList[i];
      dummy.position.set(c.x, c.y + 1.38, c.z);
      dummy.rotation.set(0, c.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      chevInst.setMatrixAt(i, dummy.matrix);
      pushAoPad(c.x, c.y, c.z, 1.4, 1.4);
    }
    chevInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(chevInst);
  }

  const aoTex = createContactAoDiscTexture();
  ownedTexs.push(aoTex);
  const aoGeo = new THREE.PlaneGeometry(1, 1);
  aoGeo.rotateX(-Math.PI * 0.5);
  ownedGeos.push(aoGeo);
  const aoMat = new THREE.MeshBasicMaterial({
    map: aoTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  ownedMats.push(aoMat);
  const aoInst = new THREE.InstancedMesh(aoGeo, aoMat, Math.max(1, aoPads.length));
  aoInst.renderOrder = 1;
  for (let i = 0; i < aoPads.length; i += 1) {
    const p = aoPads[i];
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(p.sx, 1, p.sz);
    dummy.updateMatrix();
    aoInst.setMatrixAt(i, dummy.matrix);
  }
  aoInst.count = aoPads.length;
  aoInst.instanceMatrix.needsUpdate = true;
  worldGroup.add(aoInst);

  const sunBeamGroup = new THREE.Group();
  sunBeamGroup.name = 'autumn-canopy-sunbeams';
  const sunBeamFracs = [0.035, 0.095, 0.165, 0.225, 0.265, 0.545, 0.635, 0.755, 0.845, 0.905, 0.955];
  const sunBeams = [];
  for (let i = 0; i < sunBeamFracs.length; i += 1) {
    const sp = sampleTrack(trackLength * sunBeamFracs[i]);
    const side = (i & 1) === 0 ? -1 : 1;
    const beam = createVolumetricBeam({
      color: 0xffd088,
      topRadius: 1.6,
      bottomRadius: 6.4,
      length: 34,
      opacity: 0.12,
      segments: 12,
    });
    beam.position.set(sp.x + sp.rx * side * 9.5, sp.y + 16.5, sp.z + sp.rz * side * 9.5);
    beam.rotation.set(0.32, sp.yaw + side * 0.45, side * 0.28);
    sunBeamGroup.add(beam);
    sunBeams.push(beam);
  }
  worldGroup.add(sunBeamGroup);

  const minimapPath = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const miniCount = 160;
  for (let i = 0; i < miniCount; i += 1) {
    const s = (i / miniCount) * trackLength;
    const sp = sampleTrack(s);
    if (sp.x < minX) minX = sp.x;
    if (sp.x > maxX) maxX = sp.x;
    if (sp.z < minZ) minZ = sp.z;
    if (sp.z > maxZ) maxZ = sp.z;
    minimapPath.push({ x: sp.x, z: sp.z, zone: getZoneAtS(s) });
  }
  const minimapBounds = {
    minX,
    maxX,
    minZ,
    maxZ,
    centerX: (minX + maxX) * 0.5,
    centerZ: (minZ + maxZ) * 0.5,
    span: Math.max(maxX - minX, maxZ - minZ, 1),
    lake: { x: lakeCenterX, z: lakeCenterZ },
    ford: { x: fordCenterX, z: fordCenterZ },
  };

  function getZoneSpawn(zoneKey) {
    const key = String(zoneKey || 'woods').toLowerCase();
    if (key === 'village') {
      return { key: 'village', s: wrapS(trackLength * 0.342), lat: 1.0, zoneName: 'STONE VILLAGE' };
    }
    if (key === 'jetty') {
      return { key: 'jetty', s: wrapS(jettyCenterS - 28), lat: -1.6, zoneName: 'LAKE JETTY' };
    }
    if (key === 'ford') {
      return { key: 'ford', s: wrapS(fordCenterS - 18), lat: 0.4, zoneName: 'RIVER FORD' };
    }
    return { key: 'woods', s: 12, lat: 0.0, zoneName: 'AUTUMN WOODS' };
  }

  let volumetricEnabled = true;

  function setVolumetricEnabled(on) {
    volumetricEnabled = Boolean(on);
    sunBeamGroup.visible = volumetricEnabled;
  }

  function setPbrEnabled(on) {
    const enabled = Boolean(on);
    for (let i = 0; i < pbrManagedMats.length; i += 1) {
      const m = pbrManagedMats[i];
      const meta = m.userData._worldPbr;
      if (!meta) continue;
      m.normalMap = enabled ? meta.normalMap : null;
      m.roughnessMap = enabled ? meta.roughnessMap : null;
      if (meta.map) m.map = enabled ? meta.map : null;
      if (m.normalScale) {
        m.normalScale.set(enabled ? meta.normalScale : 0, enabled ? meta.normalScale : 0);
      }
      m.needsUpdate = true;
    }
    if (terrainMat && terrainMat.splatUniforms && terrainMat.splatUniforms.uNormalStrength) {
      terrainMat.splatUniforms.uNormalStrength.value = enabled ? 0.85 : 0.0;
    }
  }

  function setShadowsEnabled(on) {
    const v = Boolean(on);
    aoInst.visible = v;
    for (let i = 0; i < shadowCasters.length; i += 1) {
      shadowCasters[i].castShadow = v;
    }
  }

  function update(dt, time, playerS, camera) {
    const t = Number.isFinite(time) ? time : 0;
    if (volumetricEnabled) {
      for (let i = 0; i < sunBeams.length; i += 1) {
        const b = sunBeams[i];
        if (b.material && b.material.uniforms && b.material.uniforms.uOpacity) {
          b.material.uniforms.uOpacity.value = 0.095 + 0.035 * Math.sin(t * 0.7 + i * 1.15);
        }
      }
    }
    const pulse = 1.65 + 0.65 * Math.sin(t * 4.5);
    festivalPinkMat.emissiveIntensity = pulse;
    festivalGlowMat.emissiveIntensity = 1.80 + 0.40 * Math.cos(t * 3.2);
    if (camera && Number.isFinite(playerS)) {
      for (let i = 0; i < trapBeacons.length; i += 1) {
        trapBeacons[i].rotation.y = t * 1.4;
      }
    }
  }

  function getStats() {
    return {
      proceduralNoise: true,
      trackLength: Number(trackLength.toFixed(1)),
      normalMaps: pbrSets.length + 2,
      roughnessMaps: pbrSets.length,
      volumetricShafts: sunBeams.length,
      contactAoCount: aoPads.length,
      reflectorCount: planarManager ? planarManager.getCount() : 0,
      treeCount: placedTreeCoords.length,
      undergrowthCount: grassSlots.length + scatterSlots.length + rockSlots.length,
    };
  }

  function dispose() {
    if (worldGroup.parent) worldGroup.parent.remove(worldGroup);
    foliageFactory.dispose();
    undergrowth.dispose();
    for (let i = 0; i < sunBeams.length; i += 1) {
      sunBeams[i].geometry.dispose();
      sunBeams[i].material.dispose();
    }
    for (let i = 0; i < ownedGeos.length; i += 1) ownedGeos[i].dispose();
    for (let i = 0; i < ownedMats.length; i += 1) ownedMats[i].dispose();
    for (let i = 0; i < ownedTexs.length; i += 1) ownedTexs[i].dispose();
    for (let i = 0; i < pbrSets.length; i += 1) pbrSets[i].dispose();
  }

  return {
    group: worldGroup,
    road,
    noise,
    trackLength,
    roadWidth,
    halfWidth,
    pbrSets,
    foliageFactory,
    undergrowth,
    wrapS,
    signedDeltaS,
    sampleTrack,
    projectWorld,
    getTerrainHeight,
    getRoadHeightAt,
    getSurfaceBump,
    getSurfaceType,
    getWaterDepth,
    getZoneAtS,
    getZoneSpawn,
    getNavigableBounds,
    getSpeedTraps: () => speedTraps,
    getPlacedTrees: () => placedTreeCoords,
    getWallSlots: () => wallSlots,
    getMinimapData: () => ({ path: minimapPath, bounds: minimapBounds }),
    setVolumetricEnabled,
    setPbrEnabled,
    setShadowsEnabled,
    update,
    getStats,
    dispose,
  };
}
