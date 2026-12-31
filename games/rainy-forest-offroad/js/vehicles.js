import {
  THREE,
  createProceduralPBR,
  createContactShadowDecal,
  createEmissiveHalo,
  createWetReflectionStreak,
  createVolumetricBeam,
  createLicensePlateTexture,
  createWheelTextures,
} from '../../../js/three-cinema.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function mergeGeometries(geos) {
  const prepared = [];
  let totalVerts = 0;

  for (let i = 0; i < geos.length; i += 1) {
    const src = geos[i];
    if (!src) continue;
    const g = src.index ? src.toNonIndexed() : src.clone();
    const pos = g.getAttribute('position');
    if (!pos || pos.count === 0) {
      g.dispose();
      continue;
    }
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    if (!g.getAttribute('uv')) {
      const dummyUv = new Float32Array(pos.count * 2);
      g.setAttribute('uv', new THREE.BufferAttribute(dummyUv, 2));
    }
    totalVerts += pos.count;
    prepared.push(g);
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let offset = 0;
  for (let i = 0; i < prepared.length; i += 1) {
    const g = prepared[i];
    const pos = g.getAttribute('position');
    const norm = g.getAttribute('normal');
    const uv = g.getAttribute('uv');
    const count = pos.count;

    for (let v = 0; v < count; v += 1) {
      const i3 = (offset + v) * 3;
      const i2 = (offset + v) * 2;
      positions[i3] = pos.getX(v);
      positions[i3 + 1] = pos.getY(v);
      positions[i3 + 2] = pos.getZ(v);
      normals[i3] = norm.getX(v);
      normals[i3 + 1] = norm.getY(v);
      normals[i3 + 2] = norm.getZ(v);
      uvs[i2] = uv.getX(v);
      uvs[i2 + 1] = uv.getY(v);
    }
    offset += count;
    g.dispose();
  }

  for (let i = 0; i < geos.length; i += 1) {
    if (geos[i]) geos[i].dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.computeBoundingSphere();
  return merged;
}

function box(w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  if (x || y || z) g.translate(x, y, z);
  return g;
}

function cyl(rt, rb, h, segs, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.CylinderGeometry(rt, rb, h, segs);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  if (x || y || z) g.translate(x, y, z);
  return g;
}

function buildNormalFromHeightCanvas(heightCanvas, strength = 2.5) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d');
  const img = octx.createImageData(w, h);
  const dst = img.data;

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1.0);
      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  return out;
}

function wrapCanvasTex(canvasEl, isColor, repX = 1, repY = 1) {
  const tex = new THREE.CanvasTexture(canvasEl);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.anisotropy = 4;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createCustomPBRSet(kind, size = 192, repX = 1, repY = 1) {
  const albedo = document.createElement('canvas');
  const height = document.createElement('canvas');
  const rough = document.createElement('canvas');
  albedo.width = height.width = rough.width = size;
  albedo.height = height.height = rough.height = size;
  const actx = albedo.getContext('2d');
  const hctx = height.getContext('2d');
  const rctx = rough.getContext('2d');
  const rand = mulberry32(kind.length * 1337 + 91);

  if (kind === 'mossy-rock') {
    actx.fillStyle = '#384145';
    actx.fillRect(0, 0, size, size);
    hctx.fillStyle = '#808080';
    hctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#7c7c7c';
    rctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 420; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const rad = 4 + rand() * 16;
      const shade = Math.floor(38 + rand() * 48);
      actx.fillStyle = `rgba(${shade},${shade + 6},${shade + 8},0.48)`;
      actx.beginPath();
      actx.arc(x, y, rad, 0, Math.PI * 2);
      actx.fill();
      const hv = Math.floor(55 + rand() * 140);
      hctx.fillStyle = `rgba(${hv},${hv},${hv},0.55)`;
      hctx.beginPath();
      hctx.arc(x, y, rad, 0, Math.PI * 2);
      hctx.fill();
    }
    for (let m = 0; m < 48; m += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const rad = 8 + rand() * 20;
      actx.fillStyle = `rgba(${28 + Math.floor(rand() * 28)},${74 + Math.floor(rand() * 40)},${32 + Math.floor(rand() * 20)},0.62)`;
      actx.beginPath();
      actx.arc(x, y, rad, 0, Math.PI * 2);
      actx.fill();
      rctx.fillStyle = 'rgba(170,170,170,0.5)';
      rctx.beginPath();
      rctx.arc(x, y, rad, 0, Math.PI * 2);
      rctx.fill();
    }
    for (let w = 0; w < 20; w += 1) {
      const wx = rand() * size;
      rctx.fillStyle = 'rgba(34,34,34,0.45)';
      rctx.fillRect(wx, 0, 5 + rand() * 10, size);
    }
  } else if (kind === 'forest-floor') {
    actx.fillStyle = '#182419';
    actx.fillRect(0, 0, size, size);
    hctx.fillStyle = '#787878';
    hctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#929292';
    rctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 950; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const w = 2 + rand() * 7;
      const isMoss = rand() > 0.42;
      actx.fillStyle = isMoss
        ? `rgba(${22 + Math.floor(rand() * 28)},${48 + Math.floor(rand() * 34)},${24 + Math.floor(rand() * 18)},0.6)`
        : `rgba(${34 + Math.floor(rand() * 24)},${26 + Math.floor(rand() * 16)},${18 + Math.floor(rand() * 12)},0.62)`;
      actx.fillRect(x, y, w, w * 0.7);
      const hv = Math.floor(60 + rand() * 120);
      hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hctx.fillRect(x, y, w, w);
    }
    for (let p = 0; p < 12; p += 1) {
      const px = rand() * size;
      const py = rand() * size;
      const pr = 10 + rand() * 20;
      rctx.fillStyle = 'rgba(26,26,26,0.65)';
      rctx.beginPath();
      rctx.arc(px, py, pr, 0, Math.PI * 2);
      rctx.fill();
    }
  } else if (kind === 'wood-planks') {
    actx.fillStyle = '#3b281a';
    actx.fillRect(0, 0, size, size);
    hctx.fillStyle = '#989898';
    hctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#686868';
    rctx.fillRect(0, 0, size, size);

    const planks = 8;
    const ph = size / planks;
    for (let p = 0; p < planks; p += 1) {
      const shade = Math.floor((rand() - 0.5) * 24);
      actx.fillStyle = `rgb(${66 + shade},${45 + Math.floor(shade * 0.7)},${28 + Math.floor(shade * 0.5)})`;
      actx.fillRect(0, p * ph + 2, size, ph - 4);
      for (let g = 0; g < 18; g += 1) {
        actx.fillStyle = 'rgba(22,14,8,0.28)';
        actx.fillRect(0, p * ph + 3 + rand() * (ph - 6), size, 1.5);
      }
      actx.fillStyle = '#140c07';
      actx.fillRect(0, p * ph, size, 3);
      hctx.fillStyle = '#202020';
      hctx.fillRect(0, p * ph, size, 3);
      rctx.fillStyle = 'rgba(32,32,32,0.42)';
      rctx.fillRect(rand() * size * 0.4, p * ph + 2, size * 0.5, ph - 4);
    }
  } else {
    actx.fillStyle = '#e85d1a';
    actx.fillRect(0, 0, size, size);
    hctx.fillStyle = '#808080';
    hctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#363636';
    rctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 65; i += 1) {
      const sx = rand() * size;
      const sy = rand() * size;
      actx.fillStyle = 'rgba(255,155,72,0.12)';
      actx.fillRect(sx, sy, 2, 12 + rand() * 24);
      rctx.fillStyle = 'rgba(18,18,18,0.55)';
      rctx.fillRect(sx, sy, 3, 14 + rand() * 26);
    }
    for (let m = 0; m < 120; m += 1) {
      const mx = rand() * size;
      const my = size * (0.64 + rand() * 0.36);
      const mr = 2 + rand() * 6;
      actx.fillStyle = 'rgba(48,30,18,0.68)';
      actx.beginPath();
      actx.arc(mx, my, mr, 0, Math.PI * 2);
      actx.fill();
      rctx.fillStyle = 'rgba(190,190,190,0.75)';
      rctx.beginPath();
      rctx.arc(mx, my, mr, 0, Math.PI * 2);
      rctx.fill();
      hctx.fillStyle = '#c8c8c8';
      hctx.beginPath();
      hctx.arc(mx, my, mr, 0, Math.PI * 2);
      hctx.fill();
    }
  }

  const normalCanvas = buildNormalFromHeightCanvas(height, kind === 'mossy-rock' ? 3.0 : 2.1);
  return {
    map: wrapCanvasTex(albedo, true, repX, repY),
    normalMap: wrapCanvasTex(normalCanvas, false, repX, repY),
    roughnessMap: wrapCanvasTex(rough, false, repX, repY),
  };
}

export function createForestPBRTextures() {
  const mudTrail = createProceduralPBR('mud-trail', 256, 1, 18);
  const bark = createProceduralPBR('bark', 256, 1, 2);
  const metal = createProceduralPBR('metal-weathered', 256, 1, 1);
  const mossyRock = createCustomPBRSet('mossy-rock', 192, 1, 1);
  const forestFloor = createCustomPBRSet('forest-floor', 192, 6, 20);
  const woodPlanks = createCustomPBRSet('wood-planks', 192, 1, 3);
  const suvPaint = createCustomPBRSet('suv-paint', 192, 1, 1);

  return {
    mudTrail,
    bark,
    metal,
    mossyRock,
    forestFloor,
    woodPlanks,
    suvPaint,
    dispose() {
      const sets = [mudTrail, bark, metal, mossyRock, forestFloor, woodPlanks, suvPaint];
      for (const s of sets) {
        if (s.map) s.map.dispose();
        if (s.normalMap) s.normalMap.dispose();
        if (s.roughnessMap) s.roughnessMap.dispose();
      }
    },
  };
}

function buildDetailedTireGeometry() {
  const parts = [];
  const main = cyl(0.47, 0.47, 0.36, 18, 0, 0, 0, 0, 0, Math.PI / 2);
  parts.push(main);

  const lugCount = 14;
  for (let i = 0; i < lugCount; i += 1) {
    const a = (i / lugCount) * Math.PI * 2;
    const lug = new THREE.BoxGeometry(0.39, 0.085, 0.11);
    lug.rotateX(a);
    lug.translate(0, Math.cos(a) * 0.46, Math.sin(a) * 0.46);
    parts.push(lug);
  }
  return mergeGeometries(parts);
}

function buildDetailedRimGeometry() {
  const parts = [];
  parts.push(cyl(0.28, 0.28, 0.37, 14, 0, 0, 0, 0, 0, Math.PI / 2));
  parts.push(cyl(0.11, 0.11, 0.41, 10, 0, 0, 0, 0, 0, Math.PI / 2));
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    const spoke = new THREE.BoxGeometry(0.39, 0.055, 0.24);
    spoke.rotateX(a);
    spoke.translate(0, Math.cos(a) * 0.12, Math.sin(a) * 0.12);
    parts.push(spoke);
  }
  return mergeGeometries(parts);
}

export function createOffroadSUV(pbrTextures) {
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const paintMat = new THREE.MeshStandardMaterial({
    color: 0xff7426,
    map: pbrTextures.suvPaint.map,
    normalMap: pbrTextures.suvPaint.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: pbrTextures.suvPaint.roughnessMap,
    roughness: 0.34,
    metalness: 0.35,
    envMapIntensity: 1.25,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1c232b,
    map: pbrTextures.metal.map,
    normalMap: pbrTextures.metal.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: pbrTextures.metal.roughnessMap,
    roughness: 0.72,
    metalness: 0.35,
    envMapIntensity: 0.85,
  });

  const redGearMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.4,
    metalness: 0.2,
    envMapIntensity: 0.9,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x10242e,
    roughness: 0.08,
    metalness: 0.72,
    envMapIntensity: 1.85,
  });

  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffe49c,
    emissiveIntensity: 1.85,
    roughness: 0.15,
    metalness: 0.1,
  });

  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2244,
    emissive: 0xff1638,
    emissiveIntensity: 1.65,
    roughness: 0.2,
    metalness: 0.1,
  });

  const reverseLightMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    emissive: 0xf8fafc,
    emissiveIntensity: 0.05,
    roughness: 0.18,
    metalness: 0.1,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x52606d,
    roughness: 0.36,
    metalness: 0.75,
    envMapIntensity: 1.15,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x14191f,
    roughness: 0.88,
    metalness: 0.08,
    envMapIntensity: 0.45,
  });

  // ------------------------------------------------------------------
  // 1. Detailed Geometry After — Multi-Part Sculpted 4x4 Expedition SUV
  // ------------------------------------------------------------------
  const detailedGroup = new THREE.Group();
  chassisGroup.add(detailedGroup);

  const bodyParts = [
    box(2.04, 0.54, 4.24, 0, 0.86, 0),
    box(1.92, 0.22, 1.48, 0, 1.18, -1.28, 0.06, 0, 0),
    box(1.06, 0.09, 1.05, 0, 1.30, -1.24, 0.05, 0, 0),
    box(1.88, 0.74, 2.38, 0, 1.50, 0.42),
    box(1.78, 0.12, 2.16, 0, 1.90, 0.44),
    box(2.14, 0.24, 1.65, 0, 1.02, 0.02),
    box(0.24, 0.26, 0.96, -1.04, 0.96, -1.32),
    box(0.24, 0.26, 0.96, 1.04, 0.96, -1.32),
    box(0.24, 0.26, 0.96, -1.04, 0.96, 1.32),
    box(0.24, 0.26, 0.96, 1.04, 0.96, 1.32),
    box(1.92, 0.62, 0.14, 0, 1.14, 2.12),
  ];
  const detailedBodyMesh = new THREE.Mesh(mergeGeometries(bodyParts), paintMat);
  detailedGroup.add(detailedBodyMesh);

  const trimParts = [
    box(1.88, 0.22, 3.85, 0, 0.54, 0),
    box(2.26, 0.24, 0.34, 0, 0.68, -2.22),
    box(1.12, 0.12, 0.42, 0, 0.48, -2.14, -0.34, 0, 0),
    cyl(0.045, 0.045, 1.68, 8, 0, 0.98, -2.30, 0, 0, Math.PI / 2),
    cyl(0.04, 0.04, 0.46, 8, -0.46, 0.84, -2.28),
    cyl(0.04, 0.04, 0.46, 8, 0.46, 0.84, -2.28),
    cyl(0.036, 0.036, 0.44, 8, -0.84, 0.84, -2.24, 0, 0, 0.24),
    cyl(0.036, 0.036, 0.44, 8, 0.84, 0.84, -2.24, 0, 0, -0.24),
    box(1.26, 0.32, 0.10, 0, 0.98, -2.12),
    box(2.18, 0.24, 0.28, 0, 0.66, 2.22),
    box(0.24, 0.14, 0.24, 0, 0.52, 2.34),
    box(0.16, 0.12, 1.18, -1.10, 1.07, -1.32),
    box(0.16, 0.12, 1.18, 1.10, 1.07, -1.32),
    box(0.16, 0.12, 1.18, -1.10, 1.07, 1.32),
    box(0.16, 0.12, 1.18, 1.10, 1.07, 1.32),
    box(0.18, 0.10, 1.64, -1.06, 0.54, 0.0),
    box(0.18, 0.10, 1.64, 1.06, 0.54, 0.0),
    // Snorkel along right A-pillar
    box(0.12, 0.14, 0.54, 1.08, 1.16, -0.94),
    cyl(0.055, 0.055, 0.88, 8, 1.06, 1.56, -0.68, -0.24, 0, 0.08),
    box(0.15, 0.16, 0.22, 1.05, 1.98, -0.58),
    // Side mirrors
    box(0.26, 0.18, 0.14, -1.12, 1.38, -0.46),
    box(0.26, 0.18, 0.14, 1.12, 1.38, -0.46),
    // Roof rack perimeter & crossbars
    box(0.07, 0.07, 2.16, -0.82, 2.02, 0.44),
    box(0.07, 0.07, 2.16, 0.82, 2.02, 0.44),
    box(1.70, 0.07, 0.07, 0, 2.02, -0.62),
    box(1.70, 0.07, 0.07, 0, 2.02, 1.50),
    box(1.64, 0.05, 0.07, 0, 1.98, -0.10),
    box(1.64, 0.05, 0.07, 0, 1.98, 0.44),
    box(1.64, 0.05, 0.07, 0, 1.98, 0.98),
    box(0.06, 0.14, 0.08, -0.82, 1.94, -0.54),
    box(0.06, 0.14, 0.08, 0.82, 1.94, -0.54),
    box(0.06, 0.14, 0.08, -0.82, 1.94, 1.40),
    box(0.06, 0.14, 0.08, 0.82, 1.94, 1.40),
    // Roof lightbar housing
    box(1.48, 0.14, 0.18, 0, 2.08, -0.64),
    // Traction recovery boards on right roof rack
    box(0.36, 0.08, 1.15, 0.46, 2.07, 0.66),
    // Rear-mounted full-size spare tire
    cyl(0.45, 0.45, 0.30, 16, 0.24, 1.18, 2.34, Math.PI / 2, 0, 0),
    cyl(0.22, 0.22, 0.34, 10, 0.24, 1.18, 2.35, Math.PI / 2, 0, 0),
  ];
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    const lug = new THREE.BoxGeometry(0.11, 0.08, 0.32);
    lug.rotateZ(a);
    lug.translate(0.24 + Math.cos(a) * 0.44, 1.18 + Math.sin(a) * 0.44, 2.34);
    trimParts.push(lug);
  }
  const detailedTrimMesh = new THREE.Mesh(mergeGeometries(trimParts), trimMat);
  detailedGroup.add(detailedTrimMesh);

  // Twin red jerry cans on roof rack + crimson recovery shackles
  const redGearParts = [
    box(0.28, 0.36, 0.42, -0.52, 2.18, 0.96),
    box(0.24, 0.06, 0.26, -0.52, 2.38, 0.96),
    box(0.28, 0.36, 0.42, -0.16, 2.18, 0.96),
    box(0.24, 0.06, 0.26, -0.16, 2.38, 0.96),
    box(0.10, 0.14, 0.12, -0.56, 0.64, -2.38),
    box(0.10, 0.14, 0.12, 0.56, 0.64, -2.38),
    box(0.10, 0.14, 0.12, -0.68, 0.62, 2.36),
    box(0.10, 0.14, 0.12, 0.68, 0.62, 2.36),
  ];
  const detailedRedGearMesh = new THREE.Mesh(mergeGeometries(redGearParts), redGearMat);
  detailedGroup.add(detailedRedGearMesh);

  // Wet tinted windows
  const glassParts = [
    box(1.66, 0.54, 0.10, 0, 1.54, -0.74, -0.34, 0, 0),
    box(1.60, 0.50, 0.08, 0, 1.54, 1.62, 0.08, 0, 0),
    box(0.08, 0.48, 2.04, -0.94, 1.54, 0.46),
    box(0.08, 0.48, 2.04, 0.94, 1.54, 0.46),
  ];
  const detailedGlassMesh = new THREE.Mesh(mergeGeometries(glassParts), glassMat);
  detailedGroup.add(detailedGlassMesh);

  // Front headlights + glowing amber/white roof lightbar LEDs
  const frontLightParts = [
    box(0.38, 0.20, 0.08, -0.72, 1.00, -2.14),
    box(0.38, 0.20, 0.08, 0.72, 1.00, -2.14),
    box(0.22, 0.11, 0.08, -0.58, 0.72, -2.38),
    box(0.22, 0.11, 0.08, 0.58, 0.72, -2.38),
    box(1.36, 0.09, 0.08, 0, 2.08, -0.74),
  ];
  const detailedHeadlightsMesh = new THREE.Mesh(mergeGeometries(frontLightParts), headLightMat);
  detailedGroup.add(detailedHeadlightsMesh);

  // Rear red LED taillights + 3rd roof brake bar
  const tailLightParts = [
    box(0.24, 0.36, 0.10, -0.84, 1.06, 2.18),
    box(0.24, 0.36, 0.10, 0.84, 1.06, 2.18),
    box(0.68, 0.07, 0.08, 0, 1.88, 1.65),
  ];
  const detailedTaillightsMesh = new THREE.Mesh(mergeGeometries(tailLightParts), tailLightMat);
  detailedGroup.add(detailedTaillightsMesh);

  // Twin white LED reverse lights integrated into lower rear light clusters
  const reverseLightParts = [
    box(0.20, 0.11, 0.10, -0.84, 0.82, 2.19),
    box(0.20, 0.11, 0.10, 0.84, 0.82, 2.19),
  ];
  const detailedReverseLightsMesh = new THREE.Mesh(mergeGeometries(reverseLightParts), reverseLightMat);
  detailedGroup.add(detailedReverseLightsMesh);

  // Rear license plate "FOREST 4X4"
  const plateTex = createLicensePlateTexture('FOREST 4X4', '#f8fafc', '#0f172a', '#ea580c');
  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    roughness: 0.35,
    metalness: 0.15,
    emissive: 0x221a10,
    emissiveIntensity: 0.35,
  });
  const plateMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.16), plateMat);
  plateMesh.position.set(-0.46, 0.96, 2.21);
  detailedGroup.add(plateMesh);

  // ------------------------------------------------------------------
  // 2. Blocky Before — Raw Primitive Orange Box SUV
  // ------------------------------------------------------------------
  const blockyGroup = new THREE.Group();
  blockyGroup.visible = false;
  chassisGroup.add(blockyGroup);

  const blockyPaintMat = new THREE.MeshLambertMaterial({ color: 0xe86a24 });
  const blockyCabMat = new THREE.MeshLambertMaterial({ color: 0x2b333c });
  const blockyTailMat = new THREE.MeshBasicMaterial({ color: 0xcc2233 });
  const blockyHeadMat = new THREE.MeshBasicMaterial({ color: 0xeeeecc });

  const blockyBody = new THREE.Mesh(box(1.94, 0.72, 4.10, 0, 0.88, 0), blockyPaintMat);
  const blockyCab = new THREE.Mesh(box(1.66, 0.62, 2.15, 0, 1.54, 0.36), blockyCabMat);
  const blockyLights = new THREE.Mesh(
    mergeGeometries([
      box(0.32, 0.18, 0.08, -0.68, 0.96, -2.07),
      box(0.32, 0.18, 0.08, 0.68, 0.96, -2.07),
    ]),
    blockyHeadMat
  );
  const blockyTails = new THREE.Mesh(
    mergeGeometries([
      box(0.28, 0.24, 0.08, -0.72, 0.96, 2.07),
      box(0.28, 0.24, 0.08, 0.72, 0.96, 2.07),
    ]),
    blockyTailMat
  );
  blockyGroup.add(blockyBody, blockyCab, blockyLights, blockyTails);

  // ------------------------------------------------------------------
  // 3. Four Independently Articulating Off-Road Wheels + Motion Blur Hubs
  // ------------------------------------------------------------------
  const detailedTireGeo = buildDetailedTireGeometry();
  const detailedRimGeo = buildDetailedRimGeometry();
  const blockyWheelGeo = cyl(0.45, 0.45, 0.34, 8, 0, 0, 0, 0, 0, Math.PI / 2);

  const detailedTireInst = new THREE.InstancedMesh(detailedTireGeo, tireMat, 4);
  const detailedRimInst = new THREE.InstancedMesh(detailedRimGeo, rimMat, 4);
  const blockyWheelInst = new THREE.InstancedMesh(blockyWheelGeo, blockyCabMat, 4);
  blockyWheelInst.visible = false;

  const wheelBlurTextures = createWheelTextures();
  const hubDiscGeo = new THREE.CircleGeometry(0.31, 18);
  const hubCrispMat = new THREE.MeshStandardMaterial({
    map: wheelBlurTextures.crisp,
    roughness: 0.4,
    metalness: 0.65,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const hubBlurMat = new THREE.MeshStandardMaterial({
    map: wheelBlurTextures.blurred,
    roughness: 0.35,
    metalness: 0.6,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const hubCrispInst = new THREE.InstancedMesh(hubDiscGeo, hubCrispMat, 4);
  const hubBlurInst = new THREE.InstancedMesh(hubDiscGeo, hubBlurMat, 4);
  hubBlurInst.visible = false;
  root.add(detailedTireInst, detailedRimInst, blockyWheelInst, hubCrispInst, hubBlurInst);

  const wheelCoords = [
    [-1.02, 0.47, -1.32],
    [1.02, 0.47, -1.32],
    [-1.02, 0.47, 1.32],
    [1.02, 0.47, 1.32],
  ];

  // ------------------------------------------------------------------
  // 4. Underbody AO + 4 Per-Tire Contact Shadows, Cones, Bloom & Reflections
  // ------------------------------------------------------------------
  const contactShadow = createContactShadowDecal(2.75, 4.95, 0.72);
  root.add(contactShadow);

  const tireShadows = [];
  for (let i = 0; i < 4; i += 1) {
    const ts = createContactShadowDecal(0.86, 1.32, 0.82);
    ts.position.set(wheelCoords[i][0], 0.032, wheelCoords[i][2]);
    ts.renderOrder = 2;
    root.add(ts);
    tireShadows.push(ts);
  }

  const fogBeamsGroup = new THREE.Group();
  const beamL = createVolumetricBeam(0xfff1cc, 22, 3.6, 0.22);
  beamL.position.set(-0.72, 1.0, -2.14);
  beamL.rotation.x = -0.055;
  const beamR = createVolumetricBeam(0xfff1cc, 22, 3.6, 0.22);
  beamR.position.set(0.72, 1.0, -2.14);
  beamR.rotation.x = -0.055;
  const beamRoof = createVolumetricBeam(0xffd07a, 27, 5.4, 0.13);
  beamRoof.position.set(0, 2.08, -0.78);
  beamRoof.rotation.x = -0.105;
  fogBeamsGroup.add(beamL, beamR, beamRoof);
  chassisGroup.add(fogBeamsGroup);

  const bloomGroup = new THREE.Group();
  const tailHaloL = createEmissiveHalo(0xff1e3a, 1.25, 0.54);
  tailHaloL.position.set(-0.84, 1.06, 2.28);
  const tailHaloR = createEmissiveHalo(0xff1e3a, 1.25, 0.54);
  tailHaloR.position.set(0.84, 1.06, 2.28);
  const revHaloL = createEmissiveHalo(0xf8fafc, 1.15, 0.72);
  revHaloL.position.set(-0.84, 0.82, 2.30);
  revHaloL.visible = false;
  const revHaloR = createEmissiveHalo(0xf8fafc, 1.15, 0.72);
  revHaloR.position.set(0.84, 0.82, 2.30);
  revHaloR.visible = false;
  const headHaloL = createEmissiveHalo(0xfff1c8, 1.4, 0.52);
  headHaloL.position.set(-0.72, 1.00, -2.24);
  const headHaloR = createEmissiveHalo(0xfff1c8, 1.4, 0.52);
  headHaloR.position.set(0.72, 1.00, -2.24);
  const roofHaloL = createEmissiveHalo(0xffe08a, 1.75, 0.45);
  roofHaloL.position.set(-0.48, 2.08, -0.82);
  const roofHaloR = createEmissiveHalo(0xffe08a, 1.75, 0.45);
  roofHaloR.position.set(0.48, 2.08, -0.82);
  bloomGroup.add(tailHaloL, tailHaloR, revHaloL, revHaloR, headHaloL, headHaloR, roofHaloL, roofHaloR);
  chassisGroup.add(bloomGroup);

  const reflectGroup = new THREE.Group();
  const tailStreakL = createWetReflectionStreak(0xff1e3a, 1.05, 5.2, 0.16);
  tailStreakL.position.set(-0.84, 0.04, 4.4);
  const tailStreakR = createWetReflectionStreak(0xff1e3a, 1.05, 5.2, 0.16);
  tailStreakR.position.set(0.84, 0.04, 4.4);
  reflectGroup.add(tailStreakL, tailStreakR);
  root.add(reflectGroup);

  const dummy = new THREE.Object3D();
  const hubDummy = new THREE.Object3D();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const hubEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const hubQuat = new THREE.Quaternion();
  const spinQuat = new THREE.Quaternion();
  const xAxis = new THREE.Vector3(1, 0, 0);
  const yAxis = new THREE.Vector3(0, 1, 0);
  const steerQuat = new THREE.Quaternion();

  let detailedEnabled = true;
  let isHoodView = false;

  function setHoodMode(hood) {
    isHoodView = Boolean(hood);
    beamRoof.visible = !isHoodView;
    roofHaloL.visible = !isHoodView;
    roofHaloR.visible = !isHoodView;
    beamL.material.uniforms.uOpacity.value = isHoodView ? 0.14 : 0.22;
    beamR.material.uniforms.uOpacity.value = isHoodView ? 0.14 : 0.22;
  }

  function updateWheels(
    spinRad,
    steerRad,
    wheelLocalYs,
    wheelGroundRelYs = null,
    speedRatio = 0,
    blurEnabled = true
  ) {
    const blurBlend = blurEnabled
      ? Math.max(0, Math.min(1, (Math.abs(speedRatio) - 0.28) / 0.56))
      : 0;
    hubCrispMat.opacity = 0.92 * (1 - blurBlend * 0.88);
    hubBlurMat.opacity = blurBlend * 0.94;
    hubCrispInst.visible = detailedEnabled && hubCrispMat.opacity > 0.03;
    hubBlurInst.visible = detailedEnabled && hubBlurMat.opacity > 0.03;

    for (let i = 0; i < 4; i += 1) {
      const c = wheelCoords[i];
      const isFront = i < 2;
      const isLeft = i % 2 === 0;
      const wy =
        wheelLocalYs && Number.isFinite(wheelLocalYs[i]) ? wheelLocalYs[i] : c[1];
      const steerAngle = isFront ? steerRad * 0.48 : 0;

      dummy.position.set(c[0], wy, c[2]);
      euler.set(-spinRad, steerAngle, 0, 'YXZ');
      dummy.quaternion.setFromEuler(euler);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      detailedTireInst.setMatrixAt(i, dummy.matrix);
      detailedRimInst.setMatrixAt(i, dummy.matrix);
      blockyWheelInst.setMatrixAt(i, dummy.matrix);

      // Outer hubcap disc facing -X (left wheels) or +X (right wheels), rotating with wheel spin + steering
      const sideSign = isLeft ? -1 : 1;
      const hubOff = 0.198 * sideSign;
      const cosS = Math.cos(steerAngle);
      const sinS = Math.sin(steerAngle);
      hubDummy.position.set(c[0] + hubOff * cosS, wy, c[2] - hubOff * sinS);
      steerQuat.setFromAxisAngle(yAxis, steerAngle);
      spinQuat.setFromAxisAngle(xAxis, -spinRad);
      hubEuler.set(0, isLeft ? -Math.PI * 0.5 : Math.PI * 0.5, 0, 'YXZ');
      hubQuat.setFromEuler(hubEuler);
      hubDummy.quaternion.copy(steerQuat).multiply(spinQuat).multiply(hubQuat);
      hubDummy.scale.set(1, 1, 1);
      hubDummy.updateMatrix();
      hubCrispInst.setMatrixAt(i, hubDummy.matrix);
      hubBlurInst.setMatrixAt(i, hubDummy.matrix);

      // Grounded per-tire contact shadow following terrain height under each tire
      const ts = tireShadows[i];
      const gy =
        wheelGroundRelYs && Number.isFinite(wheelGroundRelYs[i]) ? wheelGroundRelYs[i] : 0;
      ts.position.set(c[0], gy + 0.032, c[2]);
      ts.rotation.y = steerAngle * 0.85;
    }
    detailedTireInst.instanceMatrix.needsUpdate = true;
    detailedRimInst.instanceMatrix.needsUpdate = true;
    blockyWheelInst.instanceMatrix.needsUpdate = true;
    hubCrispInst.instanceMatrix.needsUpdate = true;
    hubBlurInst.instanceMatrix.needsUpdate = true;
  }

  function applyFx(fx, profile) {
    const isDet = Boolean(fx.geometry);
    detailedEnabled = isDet;
    detailedGroup.visible = isDet;
    detailedTireInst.visible = isDet;
    detailedRimInst.visible = isDet;
    hubCrispInst.visible = isDet && hubCrispMat.opacity > 0.03;
    hubBlurInst.visible = isDet && hubBlurMat.opacity > 0.03;
    blockyGroup.visible = !isDet;
    blockyWheelInst.visible = !isDet;
    contactShadow.visible = isDet;
    for (let i = 0; i < 4; i += 1) {
      tireShadows[i].visible = isDet;
    }

    const pbrOn = Boolean(fx.pbr);
    paintMat.map = pbrOn ? pbrTextures.suvPaint.map : null;
    paintMat.normalMap = pbrOn ? pbrTextures.suvPaint.normalMap : null;
    paintMat.roughnessMap = pbrOn ? pbrTextures.suvPaint.roughnessMap : null;
    paintMat.roughness = pbrOn ? 0.34 : 0.85;
    paintMat.metalness = pbrOn ? 0.38 : 0.04;
    paintMat.envMapIntensity = pbrOn ? 1.25 : 0.08;
    paintMat.needsUpdate = true;

    trimMat.map = pbrOn ? pbrTextures.metal.map : null;
    trimMat.normalMap = pbrOn ? pbrTextures.metal.normalMap : null;
    trimMat.roughnessMap = pbrOn ? pbrTextures.metal.roughnessMap : null;
    trimMat.roughness = pbrOn ? 0.72 : 0.92;
    trimMat.envMapIntensity = pbrOn ? 0.85 : 0.05;
    trimMat.needsUpdate = true;

    glassMat.roughness = pbrOn ? 0.08 : 0.7;
    glassMat.metalness = pbrOn ? 0.72 : 0.1;
    glassMat.envMapIntensity = pbrOn ? 1.85 : 0.1;
    glassMat.needsUpdate = true;

    const allowCones = profile ? profile.volumetricCones !== false : true;
    fogBeamsGroup.visible = Boolean(fx.fog) && allowCones;

    const bloomOn = Boolean(fx.bloom);
    bloomGroup.visible = bloomOn;
    headLightMat.emissiveIntensity = bloomOn ? 2.4 : 0.65;
    tailLightMat.emissiveIntensity = bloomOn ? 2.3 : 0.6;

    reflectGroup.visible = Boolean(fx.reflections);
  }

  function updateLights({
    braking = false,
    reversing = false,
    diffLock = false,
    inMud = false,
    bloomOn = true,
    reflectOn = true,
  }) {
    const tailPower = bloomOn ? (braking ? 3.2 : 1.6) : (braking ? 1.05 : 0.55);
    tailLightMat.emissiveIntensity = tailPower;

    const revPower = reversing ? (bloomOn ? 3.2 : 1.35) : 0.04;
    reverseLightMat.emissiveIntensity = revPower;

    const headPower = bloomOn ? (diffLock ? 2.65 : 1.85) : 0.65;
    headLightMat.emissiveIntensity = headPower;

    if (bloomOn) {
      const tailScale = braking ? 1.85 : 1.2;
      tailHaloL.scale.set(tailScale, tailScale, 1);
      tailHaloR.scale.set(tailScale, tailScale, 1);
      tailHaloL.material.opacity = braking ? 0.72 : 0.46;
      tailHaloR.material.opacity = braking ? 0.72 : 0.46;

      revHaloL.visible = reversing;
      revHaloR.visible = reversing;

      roofHaloL.visible = !isHoodView;
      roofHaloR.visible = !isHoodView;
      if (!isHoodView) {
        const roofScale = diffLock ? 2.25 : 1.65;
        roofHaloL.scale.set(roofScale, roofScale, 1);
        roofHaloR.scale.set(roofScale, roofScale, 1);
        roofHaloL.material.opacity = diffLock ? 0.68 : 0.44;
        roofHaloR.material.opacity = diffLock ? 0.68 : 0.44;
      }
    }

    if (reflectOn) {
      const streakOp = (inMud ? 0.2 : 0.13) * (braking ? 1.45 : 1.0) * (bloomOn ? 1.08 : 0.55);
      const clampedOp = Math.min(0.32, streakOp);
      tailStreakL.material.opacity = clampedOp;
      tailStreakR.material.opacity = clampedOp;
      const streakLen = braking ? 1.18 : 1.0;
      tailStreakL.scale.set(1, 1, streakLen);
      tailStreakR.scale.set(1, 1, streakLen);
    }

    beamRoof.visible = !isHoodView;
    beamRoof.material.uniforms.uOpacity.value = diffLock ? 0.18 : 0.12;
  }

  updateWheels(0, 0, [0.47, 0.47, 0.47, 0.47], [0, 0, 0, 0], 0, true);

  return {
    root,
    chassisGroup,
    contactShadow,
    wheelCoords,
    setHoodMode,
    updateWheels,
    applyFx,
    updateLights,
    dispose() {
      plateTex.dispose();
      wheelBlurTextures.crisp.dispose();
      wheelBlurTextures.blurred.dispose();
    },
  };
}

// =========================================================================
// Environment & Obstacle Geometries (Detailed vs Blocky + Planar Puddles)
// =========================================================================
export function buildDetailedPineFoliageGeometry() {
  const parts = [];
  const tiers = [
    { r: 2.85, h: 3.1, y: 3.5, seg: 7, ry: 0.0 },
    { r: 2.35, h: 2.9, y: 5.3, seg: 7, ry: 0.45 },
    { r: 1.78, h: 2.6, y: 7.0, seg: 7, ry: 0.92 },
    { r: 1.12, h: 2.2, y: 8.6, seg: 6, ry: 0.2 },
  ];
  for (const t of tiers) {
    const c = new THREE.ConeGeometry(t.r, t.h, t.seg, 1);
    const pos = c.getAttribute('position');
    for (let i = 0; i < pos.count; i += 1) {
      const y = pos.getY(i);
      if (y < 0) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const droop = ((i % 2 === 0) ? 1.14 : 0.88);
        pos.setXYZ(i, x * droop, y - (i % 2 === 0 ? 0.22 : -0.08), z * droop);
      }
    }
    c.rotateY(t.ry);
    c.translate(0, t.y, 0);
    c.computeVertexNormals();
    parts.push(c);
  }
  return mergeGeometries(parts);
}

export function buildBlockyPineFoliageGeometry() {
  const c = new THREE.ConeGeometry(2.35, 6.8, 5);
  c.translate(0, 5.4, 0);
  return c;
}

export function buildPineTrunkGeometry() {
  const parts = [
    cyl(0.24, 0.44, 5.4, 7, 0, 2.7, 0),
    cyl(0.42, 0.64, 0.9, 6, 0, 0.45, 0),
  ];
  return mergeGeometries(parts);
}

export function buildFernGeometry() {
  const parts = [];
  const fronds = 6;
  for (let i = 0; i < fronds; i += 1) {
    const ang = (i / fronds) * Math.PI * 2 + (i % 2) * 0.2;
    const blade = new THREE.ConeGeometry(0.48, 1.55, 3);
    blade.scale(1.0, 1.0, 0.16);
    blade.rotateX(1.02 + (i % 2) * 0.18);
    blade.rotateY(ang);
    blade.translate(Math.sin(ang) * 0.48, 0.42, Math.cos(ang) * 0.48);
    parts.push(blade);
  }
  return mergeGeometries(parts);
}

export function buildDetailedBoulderGeometry() {
  const g = new THREE.DodecahedronGeometry(1.0, 1);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 0.84 + 0.24 * Math.sin(x * 3.1 + z * 2.7) * Math.cos(y * 2.9);
    pos.setXYZ(i, x * n * 1.15, Math.max(-0.45, y * n * 0.78), z * n * 1.05);
  }
  g.computeVertexNormals();
  return g;
}

export function buildBlockyBoulderGeometry() {
  const g = new THREE.BoxGeometry(1.75, 1.15, 1.55);
  g.translate(0, 0.45, 0);
  return g;
}

export function buildFallenLogGeometry() {
  const parts = [
    cyl(0.36, 0.44, 3.6, 8, 0, 0.36, 0, 0, 0, Math.PI / 2),
    cyl(0.12, 0.18, 0.75, 5, -0.7, 0.56, 0.22, 0.5, 0.2, 0.6),
    cyl(0.10, 0.16, 0.62, 5, 0.85, 0.52, -0.18, -0.45, 0.1, -0.7),
  ];
  return mergeGeometries(parts);
}

export function buildWoodenBridgeGeometry() {
  const parts = [];
  const length = 15.0;
  const width = 9.6;
  const plankCount = 16;
  const step = length / plankCount;
  for (let i = 0; i < plankCount; i += 1) {
    const z = -length * 0.5 + (i + 0.5) * step;
    parts.push(box(width, 0.16, step * 0.84, 0, 0.11, z));
  }
  // Sloped timber approach ramps so tires climb onto the deck seamlessly
  parts.push(box(width, 0.16, 1.85, 0, 0.0, -length * 0.5 - 0.82, 0.13, 0, 0));
  parts.push(box(width, 0.16, 1.85, 0, 0.0, length * 0.5 + 0.82, -0.13, 0, 0));

  // Heavy longitudinal stringer beams under deck
  parts.push(box(0.32, 0.36, length + 1.6, -width * 0.36, -0.14, 0));
  parts.push(box(0.32, 0.36, length + 1.6, 0, -0.14, 0));
  parts.push(box(0.32, 0.36, length + 1.6, width * 0.36, -0.14, 0));

  // Guard curbs & side timber rails
  parts.push(box(0.34, 0.28, length, -width * 0.46, 0.28, 0));
  parts.push(box(0.34, 0.28, length, width * 0.46, 0.28, 0));
  parts.push(box(0.18, 0.14, length, -width * 0.48, 0.92, 0));
  parts.push(box(0.18, 0.14, length, width * 0.48, 0.92, 0));

  // Bridge posts + deep creek support pilings reaching into the carved ravine bed
  for (let p = -1; p <= 1; p += 1) {
    const pz = p * (length * 0.42);
    parts.push(box(0.24, 1.05, 0.24, -width * 0.48, 0.55, pz));
    parts.push(box(0.24, 1.05, 0.24, width * 0.48, 0.55, pz));
    parts.push(cyl(0.22, 0.26, 2.75, 7, -width * 0.38, -1.42, pz));
    parts.push(cyl(0.22, 0.26, 2.75, 7, width * 0.38, -1.42, pz));
  }
  return mergeGeometries(parts);
}

export function buildCheckpointArchGroup(pbrTextures) {
  const group = new THREE.Group();

  const woodParts = [
    cyl(0.28, 0.34, 6.4, 7, -5.8, 3.2, 0),
    cyl(0.28, 0.34, 6.4, 7, 5.8, 3.2, 0),
    box(12.8, 0.48, 0.48, 0, 6.1, 0),
    box(0.24, 1.6, 0.24, -5.1, 5.2, 0, 0, 0, -0.78),
    box(0.24, 1.6, 0.24, 5.1, 5.2, 0, 0, 0, 0.78),
  ];
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x4b3322,
    map: pbrTextures.bark.map,
    normalMap: pbrTextures.bark.normalMap,
    roughness: 0.84,
  });
  const frame = new THREE.Mesh(mergeGeometries(woodParts), frameMat);
  group.add(frame);

  const bannerCanvas = document.createElement('canvas');
  bannerCanvas.width = 512;
  bannerCanvas.height = 96;
  const ctx = bannerCanvas.getContext('2d');
  ctx.fillStyle = '#0c1c22';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 8;
  ctx.strokeRect(5, 5, 502, 86);
  ctx.fillStyle = '#fef3c7';
  ctx.font = '900 44px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CHECKPOINT  4X4', 256, 48);

  const bannerTex = new THREE.CanvasTexture(bannerCanvas);
  bannerTex.colorSpace = THREE.SRGBColorSpace;
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    emissive: 0xf59e0b,
    emissiveMap: bannerTex,
    emissiveIntensity: 0.85,
    roughness: 0.4,
    side: THREE.DoubleSide,
  });
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 1.4), bannerMat);
  banner.position.set(0, 5.35, 0.28);
  group.add(banner);

  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.6,
  });
  const lanterns = new THREE.Mesh(
    mergeGeometries([
      box(0.36, 0.46, 0.36, -5.3, 4.7, 0.35),
      box(0.36, 0.46, 0.36, 5.3, 4.7, 0.35),
    ]),
    lanternMat
  );
  group.add(lanterns);

  const haloL = createEmissiveHalo(0xf59e0b, 3.6, 0.78);
  haloL.position.set(-5.3, 4.7, 0.45);
  const haloR = createEmissiveHalo(0xf59e0b, 3.6, 0.78);
  haloR.position.set(5.3, 4.7, 0.45);
  group.add(haloL, haloR);

  return {
    group,
    setBannerText(text) {
      ctx.fillStyle = '#0c1c22';
      ctx.fillRect(0, 0, 512, 96);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 8;
      ctx.strokeRect(5, 5, 502, 86);
      ctx.fillStyle = '#fef3c7';
      ctx.font = '900 40px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 256, 48);
      bannerTex.needsUpdate = true;
    },
    applyFx(fx) {
      frameMat.map = fx.pbr ? pbrTextures.bark.map : null;
      frameMat.normalMap = fx.pbr ? pbrTextures.bark.normalMap : null;
      frameMat.needsUpdate = true;
      const bloomOn = Boolean(fx.bloom);
      haloL.visible = bloomOn;
      haloR.visible = bloomOn;
      lanternMat.emissiveIntensity = bloomOn ? 2.6 : 0.65;
      bannerMat.emissiveIntensity = bloomOn ? 0.85 : 0.25;
    },
    dispose() {
      bannerTex.dispose();
    },
  };
}

export function createPuddleReflectionMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uReflectOn: { value: 1.0 },
      uBloomOn: { value: 1.0 },
      uRainOn: { value: 1.0 },
      uCarPos: { value: new THREE.Vector3(0, 0, 0) },
      uBrakeBoost: { value: 0.0 },
      uFogColor: { value: new THREE.Color(0x0d2128) },
      uFogDensity: { value: 0.017 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 localPos = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          localPos = instanceMatrix * localPos;
        #endif
        vec4 wp = modelMatrix * localPos;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uReflectOn;
      uniform float uBloomOn;
      uniform float uRainOn;
      uniform vec3 uCarPos;
      uniform float uBrakeBoost;
      uniform vec3 uFogColor;
      uniform float uFogDensity;

      varying vec2 vUv;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec2 c = vUv * 2.0 - 1.0;
        float angle = atan(c.y, c.x);
        float wobble = 0.09 * sin(angle * 3.0 + 1.1) + 0.06 * cos(angle * 5.0 - 0.7);
        float r = length(c) + wobble;
        float alphaMask = 1.0 - smoothstep(0.68, 0.98, r);
        if (alphaMask < 0.02) discard;

        vec3 mudBase = vec3(0.11, 0.075, 0.05);

        if (uReflectOn < 0.5) {
          float dist = length(cameraPosition - vWorldPos);
          float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
          vec3 flatCol = mix(vec3(0.16, 0.11, 0.075), uFogColor, clamp(fogFactor, 0.0, 1.0));
          gl_FragColor = vec4(flatCol, alphaMask * 0.88);
          return;
        }

        // Animated raindrop concentric ripple rings
        float rip = 0.0;
        if (uRainOn > 0.5) {
          vec2 cell = floor(vWorldPos.xz * 0.85);
          vec2 f = fract(vWorldPos.xz * 0.85) - 0.5;
          float rnd = hash21(cell);
          float phase = fract(uTime * 1.35 + rnd);
          float ringDist = abs(length(f) - phase * 0.45);
          rip = smoothstep(0.055, 0.0, ringDist) * (1.0 - phase) * 0.42;
        }

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - clamp(viewDir.y, 0.0, 1.0), 2.1);
        fresnel = clamp(0.28 + fresnel * 0.72, 0.0, 1.0);

        // Overcast misty sky + reflected waving forest pine canopy silhouettes
        float skyGrad = smoothstep(-0.35, 0.65, -vWorldPos.z * 0.015 + 0.25);
        vec3 skyRef = mix(vec3(0.16, 0.30, 0.36), vec3(0.32, 0.48, 0.54), skyGrad);
        float canopyWave = sin(vWorldPos.x * 1.45 + uTime * 0.6 + rip * 4.0) * 0.5
                         + sin(vWorldPos.x * 3.1 - vWorldPos.z * 0.25) * 0.35;
        float edgeTree = smoothstep(1.2, 5.2, abs(vWorldPos.x)) * (0.62 + 0.38 * canopyWave);
        vec3 canopyRef = mix(skyRef, vec3(0.04, 0.10, 0.11), clamp(edgeTree, 0.0, 0.86));

        // Live crimson red taillight reflection streaks behind the 4x4 SUV
        float dxL = vWorldPos.x - (uCarPos.x - 0.84);
        float dxR = vWorldPos.x - (uCarPos.x + 0.84);
        float dzTail = vWorldPos.z - (uCarPos.z + 2.2);
        float behindMask = smoothstep(-0.4, 1.4, dzTail) * exp(-max(0.0, dzTail) * 0.14);
        float streakL = exp(-dxL * dxL * 2.2) * behindMask;
        float streakR = exp(-dxR * dxR * 2.2) * behindMask;
        float rippleShimmer = 0.75 + 0.25 * sin(vWorldPos.z * 7.5 - uTime * 9.0 + rip * 10.0);
        float tailStrength = (0.78 + uBrakeBoost * 0.95) * (0.55 + uBloomOn * 0.65);
        vec3 tailGlow = vec3(1.0, 0.13, 0.20) * (streakL + streakR) * rippleShimmer * tailStrength;

        // Warm headlight + roof lightbar reflection ahead of the SUV
        float dxHead = vWorldPos.x - uCarPos.x;
        float dzHead = (uCarPos.z - 2.0) - vWorldPos.z;
        float aheadMask = smoothstep(0.0, 2.2, dzHead) * exp(-max(0.0, dzHead) * 0.075);
        float headPool = exp(-dxHead * dxHead * 0.16) * aheadMask * (0.45 + uBloomOn * 0.35);
        vec3 headGlow = vec3(1.0, 0.86, 0.56) * headPool;

        vec3 col = mix(mudBase, canopyRef, fresnel);
        col += vec3(0.45, 0.62, 0.72) * rip * fresnel;
        col += tailGlow + headGlow;

        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, alphaMask * 0.92);
      }
    `,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
}
