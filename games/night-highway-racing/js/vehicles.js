import {
  THREE,
  createContactShadowDecal,
  createEmissiveHalo,
  createLicensePlateTexture,
  createUnderglowDecal,
  createVolumetricBeam,
  createWetReflectionStreak,
  createWheelTextures,
} from '../../../js/three-cinema.js';

export const BODY_KITS = Object.freeze({
  apex: {
    id: 'apex',
    label: 'Apex GT',
    bodyColor: 0x164296,
    accentColor: 0x38bdf8,
    metalness: 0.74,
    roughness: 0.22,
    wingHeight: 1.18,
    wingDual: true,
    widebody: 1.0,
    topSpeedBonus: 0,
  },
  cyber: {
    id: 'cyber',
    label: 'Cyber GT-R',
    bodyColor: 0xcbd5e1,
    accentColor: 0x00e5ff,
    metalness: 0.84,
    roughness: 0.19,
    wingHeight: 1.28,
    wingDual: true,
    widebody: 1.06,
    topSpeedBonus: 4,
  },
  phantom: {
    id: 'phantom',
    label: 'Phantom V12',
    bodyColor: 0xbe123c,
    accentColor: 0xff2a9d,
    metalness: 0.78,
    roughness: 0.21,
    wingHeight: 1.14,
    wingDual: false,
    widebody: 1.04,
    topSpeedBonus: 6,
  },
});

export const NEON_COLORS = Object.freeze({
  cyan: { id: 'cyan', label: 'Cyan', hex: 0x00e5ff, css: '#00e5ff' },
  magenta: { id: 'magenta', label: 'Magenta', hex: 0xff2a9d, css: '#ff2a9d' },
  emerald: { id: 'emerald', label: 'Emerald', hex: 0x10ff88, css: '#10ff88' },
  amber: { id: 'amber', label: 'Amber', hex: 0xffae00, css: '#ffae00' },
});

export const LICENSE_PLATES = Object.freeze(['MEGH 07', 'TEZ 24', 'RAAT 11']);

export const RIVAL_SPECS = Object.freeze([
  {
    id: 'rival-1',
    name: 'TEZ 24',
    plate: 'TEZ 24',
    kit: 'phantom',
    bodyColor: 0xe11d48,
    neonHex: 0xff2a6d,
    plateAccent: '#dc2626',
    baseSpeedKmh: 204,
  },
  {
    id: 'rival-2',
    name: 'RAAT 11',
    plate: 'RAAT 11',
    kit: 'cyber',
    bodyColor: 0x7c3aed,
    neonHex: 0xc026d3,
    plateAccent: '#7c3aed',
    baseSpeedKmh: 214,
  },
  {
    id: 'rival-3',
    name: 'APEX 99',
    plate: 'APEX 99',
    kit: 'apex',
    bodyColor: 0x059669,
    neonHex: 0x10ff88,
    plateAccent: '#059669',
    baseSpeedKmh: 224,
  },
]);

export const WHEEL_OFFSETS = Object.freeze([
  { x: -0.98, y: 0.36, z: -1.42, front: true },
  { x: 0.98, y: 0.36, z: -1.42, front: true },
  { x: -1.0, y: 0.36, z: 1.38, front: false },
  { x: 1.0, y: 0.36, z: 1.38, front: false },
]);

function normalizeGeo(rawGeo, vertexColorHex = null) {
  const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
  if (!geo.attributes.normal) {
    geo.computeVertexNormals();
  }
  const pos = geo.attributes.position;
  const count = pos.count;
  if (!geo.attributes.uv) {
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  if (vertexColorHex !== null) {
    const col = new THREE.Color(vertexColorHex);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const o = i * 3;
      colors[o] = col.r;
      colors[o + 1] = col.g;
      colors[o + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  return geo;
}

export function mergeGeometries(geoList, withVertexColors = false) {
  const normalized = [];
  let totalVerts = 0;
  for (let i = 0; i < geoList.length; i += 1) {
    const item = geoList[i];
    const g = item.geo
      ? normalizeGeo(item.geo, item.color ?? (withVertexColors ? 0xffffff : null))
      : normalizeGeo(item, withVertexColors ? 0xffffff : null);
    if (item.geo) item.geo.dispose();
    else item.dispose();
    totalVerts += g.attributes.position.count;
    normalized.push(g);
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = withVertexColors ? new Float32Array(totalVerts * 3) : null;

  let offset = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    const g = normalized[i];
    const count = g.attributes.position.count;
    positions.set(g.attributes.position.array, offset * 3);
    normals.set(g.attributes.normal.array, offset * 3);
    uvs.set(g.attributes.uv.array, offset * 2);
    if (colors && g.attributes.color) {
      colors.set(g.attributes.color.array, offset * 3);
    }
    offset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (colors) {
    merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  merged.computeBoundingSphere();
  return merged;
}

function makeExtrudedSideProfile(points, width, bevelSize = 0.08, bevelThickness = 0.12) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const innerW = Math.max(0.05, width - bevelThickness * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerW,
    bevelEnabled: bevelThickness > 0 && bevelSize > 0,
    bevelThickness,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geo.translate(0, 0, -innerW * 0.5);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

function makeBox(w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
}

export function createWheelGeometry(radius = 0.36, width = 0.28) {
  const raw = new THREE.CylinderGeometry(radius, radius, width, 18, 1, false);
  const geo = raw.toNonIndexed();
  raw.dispose();

  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < norm.count; i += 1) {
    if (Math.abs(norm.getY(i)) < 0.5) {
      uv.setXY(i, 0.5, 0.06);
    }
  }
  geo.rotateZ(Math.PI / 2);
  geo.computeBoundingSphere();
  return geo;
}

export function buildRoadsideTreeGeometries() {
  const trunk = new THREE.CylinderGeometry(0.18, 0.3, 4.4, 7);
  trunk.translate(0, 2.2, 0);

  const f1 = new THREE.ConeGeometry(2.15, 3.8, 7);
  f1.translate(0, 4.4, 0);
  const f2 = new THREE.ConeGeometry(1.7, 3.3, 7);
  f2.translate(0, 6.2, 0);
  const f3 = new THREE.ConeGeometry(1.15, 2.6, 7);
  f3.translate(0, 7.8, 0);
  const foliageGeo = mergeGeometries([f1, f2, f3], false);

  const b1 = new THREE.BoxGeometry(2.6, 5.2, 2.6);
  b1.translate(0, 5.2, 0);
  const blockyFoliageGeo = mergeGeometries([b1], false);

  return { trunkGeo: trunk, foliageGeo, blockyFoliageGeo };
}

function buildSportsCarGeometries(kitId = 'apex') {
  const kit = BODY_KITS[kitId] || BODY_KITS.apex;
  const wb = kit.widebody;

  const bodyPaintParts = [];
  const cabinPaintParts = [];
  const bodyTrimParts = [];
  const cabinTrimParts = [];
  const headLightParts = [];
  const tailLightParts = [];
  const reverseLightParts = [];
  const neonTrimParts = [];

  bodyPaintParts.push(
    makeExtrudedSideProfile(
      [
        [-2.32, 0.27],
        [-2.24, 0.45],
        [-1.78, 0.56],
        [-1.08, 0.69],
        [0.45, 0.72],
        [1.35, 0.8],
        [2.24, 0.77],
        [2.3, 0.55],
        [2.18, 0.32],
        [-2.2, 0.25],
      ],
      1.84 * wb,
      0.075,
      0.13
    )
  );

  bodyPaintParts.push(makeBox(0.92, 0.055, 1.06, 0, 0.67, -1.52, 0.08, 0, 0));

  cabinPaintParts.push(
    makeExtrudedSideProfile(
      [
        [-0.96, 0.72],
        [-0.24, 1.15],
        [0.64, 1.16],
        [1.58, 0.81],
        [1.42, 0.72],
      ],
      1.26,
      0.05,
      0.09
    )
  );

  const fenderZ = [-1.42, 1.38];
  const fenderX = [-0.96 * wb, 0.96 * wb];
  for (const fz of fenderZ) {
    for (const fx of fenderX) {
      bodyPaintParts.push(makeBox(0.28, 0.34, 1.18, fx, 0.54, fz, 0, 0, fx < 0 ? 0.14 : -0.14));
    }
  }

  bodyPaintParts.push(makeBox(0.22, 0.11, 2.15, -1.03 * wb, 0.26, -0.02));
  bodyPaintParts.push(makeBox(0.22, 0.11, 2.15, 1.03 * wb, 0.26, -0.02));

  cabinPaintParts.push(makeBox(0.22, 0.1, 0.14, -0.84, 0.86, -0.58, 0, 0.24, 0));
  cabinPaintParts.push(makeBox(0.22, 0.1, 0.14, 0.84, 0.86, -0.58, 0, -0.24, 0));

  const wingY = kit.wingHeight;
  bodyPaintParts.push(makeBox(2.04 * wb, 0.055, 0.3, 0, wingY, 2.14, 0.14, 0, 0));
  if (kit.wingDual) {
    bodyPaintParts.push(makeBox(1.86 * wb, 0.045, 0.2, 0, wingY - 0.14, 2.02, 0.08, 0, 0));
  }
  bodyPaintParts.push(makeBox(0.05, 0.32, 0.44, -1.03 * wb, wingY - 0.04, 2.12, 0.1, 0, 0));
  bodyPaintParts.push(makeBox(0.05, 0.32, 0.44, 1.03 * wb, wingY - 0.04, 2.12, 0.1, 0, 0));

  if (kitId === 'phantom') {
    bodyPaintParts.push(makeBox(0.86, 0.06, 1.05, 0, 0.74, -1.52, 0.09, 0, 0));
  } else if (kitId === 'cyber') {
    bodyPaintParts.push(makeBox(0.2, 0.08, 0.76, -0.52, 0.71, -1.58, 0.08, 0, 0));
    bodyPaintParts.push(makeBox(0.2, 0.08, 0.76, 0.52, 0.71, -1.58, 0.08, 0, 0));
  }

  cabinTrimParts.push({
    geo: makeExtrudedSideProfile(
      [
        [-0.92, 0.72],
        [-0.22, 1.13],
        [0.6, 1.14],
        [1.48, 0.8],
        [1.36, 0.71],
      ],
      1.38,
      0.03,
      0.04
    ),
    color: 0x0b1629,
  });

  bodyTrimParts.push({ geo: makeBox(2.14 * wb, 0.065, 0.46, 0, 0.2, -2.28), color: 0x111827 });
  bodyTrimParts.push({ geo: makeBox(0.06, 0.16, 0.32, -1.06 * wb, 0.28, -2.22), color: 0x1e293b });
  bodyTrimParts.push({ geo: makeBox(0.06, 0.16, 0.32, 1.06 * wb, 0.28, -2.22), color: 0x1e293b });

  bodyTrimParts.push({ geo: makeBox(1.56, 0.16, 0.14, 0, 0.34, -2.31), color: 0x090d16 });
  bodyTrimParts.push({ geo: makeBox(1.92 * wb, 0.22, 0.28, 0, 0.28, 2.24), color: 0x0b111c });
  for (const fx of [-0.58, -0.22, 0.22, 0.58]) {
    bodyTrimParts.push({ geo: makeBox(0.045, 0.2, 0.32, fx, 0.24, 2.28), color: 0x1e293b });
  }

  for (const ex of [-0.66, -0.46, 0.46, 0.66]) {
    const pipe = new THREE.CylinderGeometry(0.055, 0.06, 0.24, 10);
    pipe.rotateX(Math.PI / 2);
    pipe.translate(ex, 0.27, 2.34);
    bodyTrimParts.push({ geo: pipe, color: 0x64748b });
  }

  const strutH = wingY - 0.74;
  bodyTrimParts.push({
    geo: makeBox(0.055, strutH, 0.22, -0.56, 0.74 + strutH * 0.5, 2.08, -0.18, 0, 0),
    color: 0x0f172a,
  });
  bodyTrimParts.push({
    geo: makeBox(0.055, strutH, 0.22, 0.56, 0.74 + strutH * 0.5, 2.08, -0.18, 0, 0),
    color: 0x0f172a,
  });

  bodyTrimParts.push({ geo: makeBox(0.76, 0.04, 0.85, 0, 0.65, -1.55, 0.11, 0, 0), color: 0x0f172a });
  bodyTrimParts.push({ geo: makeBox(0.18, 0.06, 2.1, -1.07 * wb, 0.2, -0.02), color: 0x0b111c });
  bodyTrimParts.push({ geo: makeBox(0.18, 0.06, 2.1, 1.07 * wb, 0.2, -0.02), color: 0x0b111c });

  tailLightParts.push({ geo: makeBox(1.88 * wb, 0.085, 0.07, 0, 0.64, 2.31), color: 0xff1744 });
  tailLightParts.push({ geo: makeBox(1.66 * wb, 0.032, 0.08, 0, 0.64, 2.32), color: 0xffa6bc });
  tailLightParts.push({ geo: makeBox(0.24, 0.11, 0.09, -0.84 * wb, 0.64, 2.3), color: 0xff2a55 });
  tailLightParts.push({ geo: makeBox(0.24, 0.11, 0.09, 0.84 * wb, 0.64, 2.3), color: 0xff2a55 });
  tailLightParts.push({ geo: makeBox(0.16, 0.07, 0.07, 0, 0.28, 2.35), color: 0xff1744 });

  reverseLightParts.push(makeBox(0.26, 0.06, 0.08, -0.52 * wb, 0.54, 2.315));
  reverseLightParts.push(makeBox(0.26, 0.06, 0.08, 0.52 * wb, 0.54, 2.315));

  headLightParts.push({
    geo: makeBox(0.46, 0.085, 0.11, -0.68 * wb, 0.49, -2.28, 0, 0.22, -0.06),
    color: 0xf4fbff,
  });
  headLightParts.push({
    geo: makeBox(0.46, 0.085, 0.11, 0.68 * wb, 0.49, -2.28, 0, -0.22, 0.06),
    color: 0xf4fbff,
  });
  headLightParts.push({
    geo: makeBox(0.32, 0.035, 0.08, -0.72 * wb, 0.42, -2.31, 0, 0.22, 0),
    color: 0x38bdf8,
  });
  headLightParts.push({
    geo: makeBox(0.32, 0.035, 0.08, 0.72 * wb, 0.42, -2.31, 0, -0.22, 0),
    color: 0x38bdf8,
  });

  neonTrimParts.push(makeBox(0.045, 0.04, 2.12, -1.04 * wb, 0.19, -0.02));
  neonTrimParts.push(makeBox(0.045, 0.04, 2.12, 1.04 * wb, 0.19, -0.02));
  neonTrimParts.push(makeBox(1.8 * wb, 0.035, 0.05, 0, 0.19, -2.28));
  neonTrimParts.push(makeBox(1.66 * wb, 0.035, 0.05, 0, 0.2, 2.26));

  const bodyPaintGeo = mergeGeometries(bodyPaintParts, false);
  const cabinPaintGeo = mergeGeometries(cabinPaintParts, false);
  const bodyTrimGeo = mergeGeometries(bodyTrimParts, true);
  const cabinTrimGeo = mergeGeometries(cabinTrimParts, true);
  const headLightGeo = mergeGeometries(headLightParts, true);
  const tailLightGeo = mergeGeometries(tailLightParts, true);
  const reverseLightGeo = mergeGeometries(reverseLightParts, false);
  const neonTrimGeo = mergeGeometries(neonTrimParts, false);

  const paintGeo = mergeGeometries([bodyPaintGeo.clone(), cabinPaintGeo.clone()], false);
  const trimGeo = mergeGeometries([bodyTrimGeo.clone(), cabinTrimGeo.clone()], true);
  const lightGeo = mergeGeometries([headLightGeo.clone(), tailLightGeo.clone()], true);

  return {
    bodyPaintGeo,
    cabinPaintGeo,
    bodyTrimGeo,
    cabinTrimGeo,
    headLightGeo,
    tailLightGeo,
    reverseLightGeo,
    neonTrimGeo,
    paintGeo,
    trimGeo,
    lightGeo,
  };
}

function buildBlockyCarGeometries(length = 4.3, width = 1.92) {
  const bodyParts = [
    { geo: makeBox(width, 0.56, length, 0, 0.54, 0), color: 0xd1d5db },
    { geo: makeBox(0.26, 0.56, 0.56, -width * 0.52, 0.32, -length * 0.32), color: 0x374151 },
    { geo: makeBox(0.26, 0.56, 0.56, width * 0.52, 0.32, -length * 0.32), color: 0x374151 },
    { geo: makeBox(0.26, 0.56, 0.56, -width * 0.52, 0.32, length * 0.32), color: 0x374151 },
    { geo: makeBox(0.26, 0.56, 0.56, width * 0.52, 0.32, length * 0.32), color: 0x374151 },
  ];
  const cabinParts = [
    { geo: makeBox(width * 0.78, 0.48, length * 0.44, 0, 1.04, 0.16), color: 0x9ca3af },
  ];
  const bodyGeo = mergeGeometries(bodyParts, true);
  const cabinGeo = mergeGeometries(cabinParts, true);
  const combinedGeo = mergeGeometries([bodyGeo.clone(), cabinGeo.clone()], true);
  return { bodyGeo, cabinGeo, combinedGeo };
}

function buildPlateGeometry() {
  const rear = new THREE.PlaneGeometry(0.68, 0.17);
  rear.translate(0, 0.44, 2.335);
  const front = new THREE.PlaneGeometry(0.56, 0.14);
  front.rotateY(Math.PI);
  front.translate(0, 0.31, -2.355);
  return mergeGeometries([rear, front], false);
}

function buildTaillightTrailMesh() {
  const left = new THREE.PlaneGeometry(0.26, 5.4);
  left.rotateX(-Math.PI / 2);
  left.translate(-0.82, 0, 2.7);
  const right = new THREE.PlaneGeometry(0.26, 5.4);
  right.rotateX(-Math.PI / 2);
  right.translate(0.82, 0, 2.7);
  const geo = mergeGeometries([left, right], false);

  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255,34,82,0.92)');
  g.addColorStop(0.4, 'rgba(255,34,82,0.36)');
  g.addColorStop(1, 'rgba(255,34,82,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    color: 0xff2a55,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0.63, 2.32);
  mesh.renderOrder = 4;
  return { mesh, material: mat, texture: tex };
}

function buildNitroFlameMesh() {
  const cones = [];
  for (const ex of [-0.56, 0.56]) {
    const c = new THREE.ConeGeometry(0.12, 1.55, 10, 1, true);
    c.rotateX(Math.PI / 2);
    c.translate(ex, 0, 0.78);
    cones.push(c);
  }
  const geo = mergeGeometries(cones, false);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x38e8ff,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0.27, 2.34);
  mesh.renderOrder = 5;
  return { mesh, material: mat };
}

function buildHeadlightBeamsMerged() {
  const left = createVolumetricBeam(0xeaf6ff, 26, 3.2, 0.22);
  left.position.set(-0.68, 0.48, -2.32);
  left.rotation.x = -0.04;
  const right = createVolumetricBeam(0xeaf6ff, 26, 3.2, 0.22);
  right.position.set(0.68, 0.48, -2.32);
  right.rotation.x = -0.04;
  const group = new THREE.Group();
  group.add(left, right);
  return { group, left, right };
}

export function createSharedVehicleAssets() {
  const wheelTextures = createWheelTextures();
  const wheelGeo = createWheelGeometry(0.36, 0.28);
  const hubDiscGeo = new THREE.CircleGeometry(0.295, 18);
  const blockySports = buildBlockyCarGeometries(4.4, 1.96);
  const blockyTraffic = buildBlockyCarGeometries(4.2, 1.84);
  const plateGeo = buildPlateGeometry();

  const kitGeos = {
    apex: buildSportsCarGeometries('apex'),
    cyber: buildSportsCarGeometries('cyber'),
    phantom: buildSportsCarGeometries('phantom'),
  };

  const sedanPaint = [
    makeExtrudedSideProfile(
      [
        [-2.14, 0.28],
        [-2.08, 0.56],
        [-1.32, 0.72],
        [1.46, 0.76],
        [2.12, 0.72],
        [2.14, 0.34],
        [-2.04, 0.28],
      ],
      1.76,
      0.06,
      0.1
    ),
    makeExtrudedSideProfile(
      [
        [-1.08, 0.72],
        [-0.54, 1.32],
        [0.86, 1.32],
        [1.56, 0.76],
      ],
      1.42,
      0.04,
      0.07
    ),
  ];

  const sedanTrim = [
    {
      geo: makeExtrudedSideProfile(
        [
          [-1.02, 0.75],
          [-0.5, 1.29],
          [0.82, 1.29],
          [1.48, 0.78],
        ],
        1.5,
        0.025,
        0.03
      ),
      color: 0x0c1524,
    },
    { geo: makeBox(1.82, 0.14, 0.16, 0, 0.34, -2.12), color: 0x111827 },
    { geo: makeBox(1.82, 0.16, 0.16, 0, 0.34, 2.12), color: 0x111827 },
  ];

  const sedanLights = [
    { geo: makeBox(0.38, 0.12, 0.08, -0.62, 0.56, -2.14), color: 0xfff8dc },
    { geo: makeBox(0.38, 0.12, 0.08, 0.62, 0.56, -2.14), color: 0xfff8dc },
    { geo: makeBox(0.46, 0.12, 0.08, -0.6, 0.62, 2.14), color: 0xff1e42 },
    { geo: makeBox(0.46, 0.12, 0.08, 0.6, 0.62, 2.14), color: 0xff1e42 },
  ];

  const trafficGeos = {
    paintGeo: mergeGeometries(sedanPaint, false),
    trimGeo: mergeGeometries(sedanTrim, true),
    lightGeo: mergeGeometries(sedanLights, true),
  };

  return {
    wheelTextures,
    wheelGeo,
    hubDiscGeo,
    blockySportsGeo: blockySports.combinedGeo,
    blockySportsBodyGeo: blockySports.bodyGeo,
    blockySportsCabinGeo: blockySports.cabinGeo,
    blockyTrafficGeo: blockyTraffic.combinedGeo,
    plateGeo,
    kitGeos,
    trafficGeos,
    dispose() {
      wheelTextures.crisp.dispose();
      wheelTextures.blurred.dispose();
      wheelGeo.dispose();
      hubDiscGeo.dispose();
      blockySports.bodyGeo.dispose();
      blockySports.cabinGeo.dispose();
      blockySports.combinedGeo.dispose();
      blockyTraffic.bodyGeo.dispose();
      blockyTraffic.cabinGeo.dispose();
      blockyTraffic.combinedGeo.dispose();
      plateGeo.dispose();
      for (const k of Object.values(kitGeos)) {
        k.bodyPaintGeo.dispose();
        k.cabinPaintGeo.dispose();
        k.bodyTrimGeo.dispose();
        k.cabinTrimGeo.dispose();
        k.headLightGeo.dispose();
        k.tailLightGeo.dispose();
        k.reverseLightGeo.dispose();
        k.neonTrimGeo.dispose();
        k.paintGeo.dispose();
        k.trimGeo.dispose();
        k.lightGeo.dispose();
      }
      trafficGeos.paintGeo.dispose();
      trafficGeos.trimGeo.dispose();
      trafficGeos.lightGeo.dispose();
    },
  };
}

export function createPlayerCar(shared, opts = {}) {
  const initialKit = BODY_KITS[opts.kit] ? opts.kit : 'apex';
  const initialNeon = NEON_COLORS[opts.neon] ? opts.neon : 'cyan';
  const initialPlate = LICENSE_PLATES.includes(opts.plate) ? opts.plate : 'MEGH 07';

  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const detailedGroup = new THREE.Group();
  chassisGroup.add(detailedGroup);

  const cabinGroup = new THREE.Group();
  detailedGroup.add(cabinGroup);

  const kit = BODY_KITS[initialKit];
  const neonHexInit = NEON_COLORS[initialNeon].hex;

  const paintMat = new THREE.MeshStandardMaterial({
    color: kit.bodyColor,
    metalness: kit.metalness,
    roughness: kit.roughness,
    envMapIntensity: 1.55,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.48,
    roughness: 0.22,
    envMapIntensity: 1.45,
  });

  const headLightMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    emissive: 0xdff4ff,
    emissiveIntensity: 1.75,
    roughness: 0.14,
    metalness: 0.1,
  });

  const tailLightMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    emissive: 0xff1638,
    emissiveIntensity: 1.55,
    roughness: 0.18,
    metalness: 0.1,
  });

  const reverseLightMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0xffffff,
    emissiveIntensity: 0.05,
    roughness: 0.16,
    metalness: 0.1,
  });

  const neonTrimMat = new THREE.MeshStandardMaterial({
    color: neonHexInit,
    emissive: neonHexInit,
    emissiveIntensity: 1.9,
    roughness: 0.2,
    metalness: 0.1,
  });

  const bodyPaintMesh = new THREE.Mesh(shared.kitGeos[initialKit].bodyPaintGeo, paintMat);
  const cabinPaintMesh = new THREE.Mesh(shared.kitGeos[initialKit].cabinPaintGeo, paintMat);
  const bodyTrimMesh = new THREE.Mesh(shared.kitGeos[initialKit].bodyTrimGeo, trimMat);
  const cabinTrimMesh = new THREE.Mesh(shared.kitGeos[initialKit].cabinTrimGeo, trimMat);
  const headLightMesh = new THREE.Mesh(shared.kitGeos[initialKit].headLightGeo, headLightMat);
  const tailLightMesh = new THREE.Mesh(shared.kitGeos[initialKit].tailLightGeo, tailLightMat);
  const reverseLightMesh = new THREE.Mesh(shared.kitGeos[initialKit].reverseLightGeo, reverseLightMat);
  const neonTrimMesh = new THREE.Mesh(shared.kitGeos[initialKit].neonTrimGeo, neonTrimMat);

  cabinGroup.add(cabinPaintMesh, cabinTrimMesh);
  detailedGroup.add(
    bodyPaintMesh,
    bodyTrimMesh,
    headLightMesh,
    tailLightMesh,
    reverseLightMesh,
    neonTrimMesh
  );

  let plateTex = createLicensePlateTexture(initialPlate, '#f8fafc', '#0f172a', '#2563eb');
  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    roughness: 0.35,
    metalness: 0.12,
    emissive: 0x1e293b,
    emissiveIntensity: 0.35,
  });
  const plateMesh = new THREE.Mesh(shared.plateGeo, plateMat);
  detailedGroup.add(plateMesh);

  const tailHaloLeft = createEmissiveHalo(0xff1e4d, 1.38, 0.56);
  tailHaloLeft.position.set(-0.8, 0.64, 2.38);
  const tailHaloRight = createEmissiveHalo(0xff1e4d, 1.38, 0.56);
  tailHaloRight.position.set(0.8, 0.64, 2.38);

  const revHaloLeft = createEmissiveHalo(0xf8fafc, 1.05, 0.78);
  revHaloLeft.position.set(-0.52, 0.54, 2.39);
  revHaloLeft.visible = false;
  const revHaloRight = createEmissiveHalo(0xf8fafc, 1.05, 0.78);
  revHaloRight.position.set(0.52, 0.54, 2.39);
  revHaloRight.visible = false;

  detailedGroup.add(tailHaloLeft, tailHaloRight, revHaloLeft, revHaloRight);

  const trail = buildTaillightTrailMesh();
  detailedGroup.add(trail.mesh);

  const nitroFlame = buildNitroFlameMesh();
  detailedGroup.add(nitroFlame.mesh);

  const headlights = buildHeadlightBeamsMerged();
  detailedGroup.add(headlights.group);

  const blockyMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    color: kit.bodyColor,
  });
  const blockyGroup = new THREE.Group();
  const blockyBodyMesh = new THREE.Mesh(shared.blockySportsBodyGeo, blockyMat);
  const blockyCabinMesh = new THREE.Mesh(shared.blockySportsCabinGeo, blockyMat);
  blockyGroup.add(blockyBodyMesh, blockyCabinMesh);
  blockyGroup.visible = false;
  chassisGroup.add(blockyGroup);

  const wheelMat = new THREE.MeshStandardMaterial({
    map: shared.wheelTextures.crisp,
    roughness: 0.56,
    metalness: 0.36,
  });
  const wheelsInstanced = new THREE.InstancedMesh(shared.wheelGeo, wheelMat, 4);
  wheelsInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(wheelsInstanced);

  const hubCrispMat = new THREE.MeshStandardMaterial({
    map: shared.wheelTextures.crisp,
    roughness: 0.34,
    metalness: 0.72,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const hubBlurMat = new THREE.MeshStandardMaterial({
    map: shared.wheelTextures.blurred,
    roughness: 0.3,
    metalness: 0.65,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const hubCrispInst = new THREE.InstancedMesh(shared.hubDiscGeo, hubCrispMat, 4);
  const hubBlurInst = new THREE.InstancedMesh(shared.hubDiscGeo, hubBlurMat, 4);
  hubCrispInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  hubBlurInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  hubBlurInst.visible = false;
  root.add(hubCrispInst, hubBlurInst);

  const contactShadow = createContactShadowDecal(2.55, 5.05, 0.76);
  contactShadow.position.y = 0.028;
  root.add(contactShadow);

  const tireShadows = [];
  for (let i = 0; i < 4; i += 1) {
    const w = WHEEL_OFFSETS[i];
    const ts = createContactShadowDecal(0.76, 1.22, 0.88);
    ts.position.set(w.x, 0.032, w.z);
    ts.renderOrder = 2;
    root.add(ts);
    tireShadows.push(ts);
  }

  const underglow = createUnderglowDecal(neonHexInit, 4.05, 6.65, 0.82);
  underglow.position.y = 0.036;
  root.add(underglow);

  const wetStreak = createWetReflectionStreak(neonHexInit, 2.25, 9.2, 0.44);
  wetStreak.position.set(0, 0.04, 3.9);
  root.add(wetStreak);

  const dummyObj = new THREE.Object3D();
  const hubDummy = new THREE.Object3D();
  const wheelEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const hubEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const hubQuat = new THREE.Quaternion();
  const spinQuat = new THREE.Quaternion();
  const steerQuat = new THREE.Quaternion();
  const xAxis = new THREE.Vector3(1, 0, 0);
  const yAxis = new THREE.Vector3(0, 1, 0);

  let wheelSpin = 0;
  let currentKitId = initialKit;
  let currentNeonId = initialNeon;
  let currentPlate = initialPlate;
  let blurredActive = false;
  let detailedEnabled = true;
  let hoodMode = false;

  function updateWheelMatrices(steerInput = 0, wheelLocalYs = null, wheelGroundRelYs = null, speedKmh = 0, blurEnabled = true) {
    const blurBlend = blurEnabled
      ? Math.max(0, Math.min(1, (Math.abs(speedKmh) - 75) / 165))
      : 0;
    hubCrispMat.opacity = 0.94 * (1 - blurBlend * 0.88);
    hubBlurMat.opacity = blurBlend * 0.96;
    hubCrispInst.visible = detailedEnabled && hubCrispMat.opacity > 0.03;
    hubBlurInst.visible = detailedEnabled && hubBlurMat.opacity > 0.03;

    for (let i = 0; i < 4; i += 1) {
      const w = WHEEL_OFFSETS[i];
      const isLeft = i % 2 === 0;
      const wy =
        wheelLocalYs && Number.isFinite(wheelLocalYs[i])
          ? Math.max(0.24, Math.min(0.56, wheelLocalYs[i]))
          : w.y;
      const steerAngle = w.front ? -steerInput * 0.42 : 0;

      dummyObj.position.set(w.x, wy, w.z);
      wheelEuler.set(wheelSpin, steerAngle, 0, 'YXZ');
      dummyObj.quaternion.setFromEuler(wheelEuler);
      dummyObj.scale.set(1, 1, 1);
      dummyObj.updateMatrix();
      wheelsInstanced.setMatrixAt(i, dummyObj.matrix);

      const sideSign = isLeft ? -1 : 1;
      const hubOff = 0.146 * sideSign;
      const cosS = Math.cos(steerAngle);
      const sinS = Math.sin(steerAngle);
      hubDummy.position.set(w.x + hubOff * cosS, wy, w.z - hubOff * sinS);
      steerQuat.setFromAxisAngle(yAxis, steerAngle);
      spinQuat.setFromAxisAngle(xAxis, wheelSpin);
      hubEuler.set(0, isLeft ? -Math.PI * 0.5 : Math.PI * 0.5, 0, 'YXZ');
      hubQuat.setFromEuler(hubEuler);
      hubDummy.quaternion.copy(steerQuat).multiply(spinQuat).multiply(hubQuat);
      hubDummy.scale.set(1, 1, 1);
      hubDummy.updateMatrix();
      hubCrispInst.setMatrixAt(i, hubDummy.matrix);
      hubBlurInst.setMatrixAt(i, hubDummy.matrix);

      const ts = tireShadows[i];
      const gy =
        wheelGroundRelYs && Number.isFinite(wheelGroundRelYs[i]) ? wheelGroundRelYs[i] : 0;
      ts.position.set(w.x, gy + 0.032, w.z);
      ts.rotation.y = steerAngle * 0.85;
    }
    wheelsInstanced.instanceMatrix.needsUpdate = true;
    hubCrispInst.instanceMatrix.needsUpdate = true;
    hubBlurInst.instanceMatrix.needsUpdate = true;
  }

  updateWheelMatrices(0);

  function setHoodMode(enabled) {
    hoodMode = Boolean(enabled);
    cabinGroup.visible = !hoodMode;
    blockyCabinMesh.visible = !hoodMode;
    headlights.left.material.uniforms.uOpacity.value = hoodMode ? 0.12 : 0.22;
    headlights.right.material.uniforms.uOpacity.value = hoodMode ? 0.12 : 0.22;
  }

  function setKit(kitId) {
    const nextId = BODY_KITS[kitId] ? kitId : 'apex';
    currentKitId = nextId;
    const cfg = BODY_KITS[nextId];
    const g = shared.kitGeos[nextId];
    bodyPaintMesh.geometry = g.bodyPaintGeo;
    cabinPaintMesh.geometry = g.cabinPaintGeo;
    bodyTrimMesh.geometry = g.bodyTrimGeo;
    cabinTrimMesh.geometry = g.cabinTrimGeo;
    headLightMesh.geometry = g.headLightGeo;
    tailLightMesh.geometry = g.tailLightGeo;
    reverseLightMesh.geometry = g.reverseLightGeo;
    neonTrimMesh.geometry = g.neonTrimGeo;
    paintMat.color.setHex(cfg.bodyColor);
    paintMat.metalness = cfg.metalness;
    paintMat.roughness = cfg.roughness;
    blockyMat.color.setHex(cfg.bodyColor);
  }

  function setNeon(neonId) {
    const nextId = NEON_COLORS[neonId] ? neonId : 'cyan';
    currentNeonId = nextId;
    const hex = NEON_COLORS[nextId].hex;
    underglow.material.color.setHex(hex);
    wetStreak.material.color.setHex(hex);
    nitroFlame.material.color.setHex(hex);
    neonTrimMat.color.setHex(hex);
    neonTrimMat.emissive.setHex(hex);
  }

  function setPlate(plateText) {
    const nextPlate = LICENSE_PLATES.includes(plateText) ? plateText : 'MEGH 07';
    currentPlate = nextPlate;
    const oldTex = plateTex;
    plateTex = createLicensePlateTexture(nextPlate, '#f8fafc', '#0f172a', '#2563eb');
    plateMat.map = plateTex;
    plateMat.needsUpdate = true;
    oldTex.dispose();
  }

  function applyFx(fx, profile) {
    const bodykitOn = Boolean(fx.bodykit);
    detailedEnabled = bodykitOn;
    detailedGroup.visible = bodykitOn;
    wheelsInstanced.visible = bodykitOn;
    hubCrispInst.visible = bodykitOn;
    hubBlurInst.visible = bodykitOn && blurredActive;
    blockyGroup.visible = !bodykitOn;

    const contactOn = Boolean(fx.contact);
    contactShadow.visible = contactOn;
    for (let i = 0; i < 4; i += 1) {
      tireShadows[i].visible = contactOn;
    }

    const underglowOn = Boolean(fx.underglow);
    underglow.visible = underglowOn;
    neonTrimMesh.visible = bodykitOn && underglowOn;
    wetStreak.visible = underglowOn && Boolean(fx.hdri);

    const volConesOn =
      bodykitOn &&
      Boolean(fx.hdri) &&
      Boolean(fx.motionblur) &&
      (!profile || profile.volumetricCones !== false);
    headlights.group.visible = volConesOn;

    const showTrail = bodykitOn && Boolean(fx.motionblur);
    trail.mesh.visible = showTrail;

    const bloomHalos = bodykitOn && Boolean(fx.hdri) && underglowOn;
    tailHaloLeft.visible = bloomHalos;
    tailHaloRight.visible = bloomHalos;
    headLightMat.emissiveIntensity = fx.hdri ? (underglowOn ? 2.1 : 1.1) : 0.3;
    neonTrimMat.emissiveIntensity = underglowOn ? 2.1 : 0.0;
  }

  function updateVisuals(
    dt,
    {
      speedMps = 0,
      speedKmh = 0,
      steer = 0,
      brake = 0,
      reversing = false,
      nitro = false,
      suspension = null,
      wheelLocalYs = null,
      wheelGroundRelYs = null,
      fx = {},
      time = 0,
    }
  ) {
    wheelSpin -= (speedMps * dt) / 0.36;
    if (wheelSpin < -Math.PI * 200) wheelSpin += Math.PI * 200;
    else if (wheelSpin > Math.PI * 200) wheelSpin -= Math.PI * 200;

    const blurEnabled = Boolean(fx.motionblur);
    updateWheelMatrices(steer, wheelLocalYs, wheelGroundRelYs, speedKmh, blurEnabled);

    const wantBlur = blurEnabled && Math.abs(speedKmh) > 105;
    if (wantBlur !== blurredActive) {
      blurredActive = wantBlur;
      wheelMat.map = wantBlur ? shared.wheelTextures.blurred : shared.wheelTextures.crisp;
      wheelMat.needsUpdate = true;
    }

    if (suspension && fx.suspension) {
      chassisGroup.rotation.z = suspension.roll;
      chassisGroup.rotation.x = suspension.pitch;
      chassisGroup.position.y = Math.max(-0.14, Math.min(0.14, suspension.heave));
      contactShadow.rotation.x = suspension.pitch * 0.4;
      contactShadow.rotation.z = suspension.roll * 0.4;
    } else {
      chassisGroup.rotation.z = 0;
      chassisGroup.rotation.x = 0;
      chassisGroup.position.y = 0;
      contactShadow.rotation.x = 0;
      contactShadow.rotation.z = 0;
    }

    const brakeBoost = brake > 0.1 ? 1.0 : 0.0;
    const revOn = Boolean(reversing);
    const haloScale = 1.28 + brakeBoost * 0.85 + (nitro ? 0.36 : 0);
    tailHaloLeft.scale.set(haloScale, haloScale * 0.78, 1);
    tailHaloRight.scale.set(haloScale, haloScale * 0.78, 1);
    const baseHaloAlpha = fx.hdri && fx.underglow ? 0.52 + brakeBoost * 0.44 : 0.08;
    tailHaloLeft.material.opacity = baseHaloAlpha;
    tailHaloRight.material.opacity = baseHaloAlpha;
    tailLightMat.emissiveIntensity = fx.hdri
      ? 1.55 + brakeBoost * 1.9 + (nitro ? 0.45 : 0)
      : 0.45 + brakeBoost * 0.8;

    reverseLightMat.emissiveIntensity = revOn ? 2.6 : 0.04;
    reverseLightMat.color.setHex(revOn ? 0xffffff : 0x64748b);
    revHaloLeft.visible = revOn && Boolean(fx.bodykit);
    revHaloRight.visible = revOn && Boolean(fx.bodykit);

    if (trail.mesh.visible) {
      const speedRatio = Math.max(0, Math.min(1, (Math.abs(speedKmh) - 105) / 187));
      trail.material.opacity = speedRatio * (nitro ? 0.82 : 0.48) + brakeBoost * 0.28;
      const lenScale = 0.45 + speedRatio * 1.55;
      trail.mesh.scale.set(1, 1, lenScale);
    }

    if (nitro && fx.bodykit) {
      nitroFlame.mesh.visible = true;
      const pulse = 0.85 + Math.sin(time * 48) * 0.24;
      nitroFlame.mesh.scale.set(1, 1, pulse * 1.32);
      nitroFlame.material.opacity = 0.82;
    } else {
      nitroFlame.mesh.visible = false;
      nitroFlame.material.opacity = 0;
    }
  }

  function dispose() {
    paintMat.dispose();
    trimMat.dispose();
    headLightMat.dispose();
    tailLightMat.dispose();
    reverseLightMat.dispose();
    neonTrimMat.dispose();
    plateMat.dispose();
    plateTex.dispose();
    blockyMat.dispose();
    wheelMat.dispose();
    hubCrispMat.dispose();
    hubBlurMat.dispose();
    tailHaloLeft.material.dispose();
    tailHaloRight.material.dispose();
    revHaloLeft.material.dispose();
    revHaloRight.material.dispose();
    headlights.left.geometry.dispose();
    headlights.left.material.dispose();
    headlights.right.geometry.dispose();
    headlights.right.material.dispose();
    trail.mesh.geometry.dispose();
    trail.material.dispose();
    trail.texture.dispose();
    nitroFlame.mesh.geometry.dispose();
    nitroFlame.material.dispose();
    contactShadow.geometry.dispose();
    contactShadow.material.dispose();
    for (let i = 0; i < tireShadows.length; i += 1) {
      tireShadows[i].geometry.dispose();
      tireShadows[i].material.dispose();
    }
    underglow.geometry.dispose();
    underglow.material.dispose();
    wetStreak.geometry.dispose();
    wetStreak.material.dispose();
  }

  return {
    root,
    chassisGroup,
    chassisPivot: chassisGroup,
    contactShadow,
    setHoodMode,
    setKit,
    setNeon,
    setPlate,
    applyFx,
    updateVisuals,
    getKit: () => currentKitId,
    getNeon: () => currentNeonId,
    getPlate: () => currentPlate,
    dispose,
  };
}

export function createRivalCar(shared, spec) {
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const kitId = BODY_KITS[spec.kit] ? spec.kit : 'apex';
  const detailedGroup = new THREE.Group();
  chassisGroup.add(detailedGroup);

  const paintMat = new THREE.MeshStandardMaterial({
    color: spec.bodyColor,
    metalness: 0.74,
    roughness: 0.24,
    envMapIntensity: 1.4,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.45,
    roughness: 0.25,
    envMapIntensity: 1.3,
  });
  const lightMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    toneMapped: false,
  });

  const paintMesh = new THREE.Mesh(shared.kitGeos[kitId].paintGeo, paintMat);
  const trimMesh = new THREE.Mesh(shared.kitGeos[kitId].trimGeo, trimMat);
  const lightMesh = new THREE.Mesh(shared.kitGeos[kitId].lightGeo, lightMat);
  detailedGroup.add(paintMesh, trimMesh, lightMesh);

  const plateTex = createLicensePlateTexture(
    spec.plate,
    '#f8fafc',
    '#0f172a',
    spec.plateAccent || '#2563eb'
  );
  const plateMat = new THREE.MeshBasicMaterial({ map: plateTex });
  const plateMesh = new THREE.Mesh(shared.plateGeo, plateMat);
  detailedGroup.add(plateMesh);

  const trail = buildTaillightTrailMesh();
  detailedGroup.add(trail.mesh);

  const blockyMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    color: spec.bodyColor,
  });
  const blockyMesh = new THREE.Mesh(shared.blockySportsGeo, blockyMat);
  blockyMesh.visible = false;
  chassisGroup.add(blockyMesh);

  function applyFx(fx) {
    const bodykitOn = Boolean(fx.bodykit);
    detailedGroup.visible = bodykitOn;
    blockyMesh.visible = !bodykitOn;
    trail.mesh.visible = bodykitOn && Boolean(fx.motionblur);
    lightMat.color.setHex(fx.hdri && fx.underglow ? 0xffffff : 0x94a3b8);
  }

  function updateTrail(speedKmh, fx) {
    if (!fx.motionblur || !fx.bodykit) {
      trail.mesh.visible = false;
      return;
    }
    trail.mesh.visible = true;
    const ratio = Math.max(0, Math.min(1, (speedKmh - 105) / 180));
    trail.material.opacity = ratio * 0.44;
    const lenScale = 0.4 + ratio * 1.15;
    trail.mesh.scale.set(1, 1, lenScale);
  }

  function dispose() {
    paintMat.dispose();
    trimMat.dispose();
    lightMat.dispose();
    plateMat.dispose();
    plateTex.dispose();
    blockyMat.dispose();
    trail.mesh.geometry.dispose();
    trail.material.dispose();
    trail.texture.dispose();
  }

  return {
    root,
    chassisGroup,
    chassisPivot: chassisGroup,
    spec,
    applyFx,
    updateTrail,
    dispose,
  };
}

const TRAFFIC_PALETTE = [
  0x94a3b8,
  0x475569,
  0xe2e8f0,
  0x334155,
  0x7f1d1d,
  0x1e3a5f,
  0x6b7280,
  0x78716c,
];

export function createTrafficAndNpcBatch(shared, maxTraffic = 8, rivalCount = 3) {
  const group = new THREE.Group();

  const paintMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.48,
    roughness: 0.34,
    envMapIntensity: 1.25,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.4,
    roughness: 0.28,
  });
  const lightMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    toneMapped: false,
  });
  const blockyMat = new THREE.MeshLambertMaterial({ vertexColors: true, color: 0xffffff });

  const trafficPaint = new THREE.InstancedMesh(shared.trafficGeos.paintGeo, paintMat, maxTraffic);
  const trafficTrim = new THREE.InstancedMesh(shared.trafficGeos.trimGeo, trimMat, maxTraffic);
  const trafficLights = new THREE.InstancedMesh(shared.trafficGeos.lightGeo, lightMat, maxTraffic);
  const trafficBlocky = new THREE.InstancedMesh(shared.blockyTrafficGeo, blockyMat, maxTraffic);
  trafficBlocky.visible = false;

  const col = new THREE.Color();
  for (let i = 0; i < maxTraffic; i += 1) {
    col.setHex(TRAFFIC_PALETTE[i % TRAFFIC_PALETTE.length]);
    trafficPaint.setColorAt(i, col);
    trafficBlocky.setColorAt(i, col);
  }
  trafficPaint.instanceColor.needsUpdate = true;
  trafficBlocky.instanceColor.needsUpdate = true;

  for (const m of [trafficPaint, trafficTrim, trafficLights, trafficBlocky]) {
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
  }

  const totalNpc = maxTraffic + rivalCount;
  const npcWheelMat = new THREE.MeshStandardMaterial({
    map: shared.wheelTextures.crisp,
    roughness: 0.6,
    metalness: 0.32,
  });
  const npcWheels = new THREE.InstancedMesh(shared.wheelGeo, npcWheelMat, totalNpc * 4);
  npcWheels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  npcWheels.frustumCulled = false;

  const shadowProto = createContactShadowDecal(2.45, 4.9, 0.88);
  const npcShadows = new THREE.InstancedMesh(shadowProto.geometry, shadowProto.material, totalNpc);
  npcShadows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  npcShadows.frustumCulled = false;
  npcShadows.renderOrder = 1;

  const ugProto = createUnderglowDecal(0xffffff, 3.65, 6.0, 0.76);
  const rivalUnderglows = new THREE.InstancedMesh(ugProto.geometry, ugProto.material, rivalCount);
  rivalUnderglows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  rivalUnderglows.frustumCulled = false;
  rivalUnderglows.renderOrder = 2;
  for (let i = 0; i < rivalCount; i += 1) {
    col.setHex(RIVAL_SPECS[i % RIVAL_SPECS.length].neonHex);
    rivalUnderglows.setColorAt(i, col);
  }
  rivalUnderglows.instanceColor.needsUpdate = true;

  group.add(
    trafficPaint,
    trafficTrim,
    trafficLights,
    trafficBlocky,
    npcWheels,
    npcShadows,
    rivalUnderglows
  );

  const dummy = new THREE.Object3D();
  const bodyEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const wheelEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const hiddenMat = new THREE.Matrix4().makeScale(0, 0, 0);
  let blurredWheels = false;

  function applyFx(fx) {
    const bodykitOn = Boolean(fx.bodykit);
    trafficPaint.visible = bodykitOn;
    trafficTrim.visible = bodykitOn;
    trafficLights.visible = bodykitOn;
    trafficBlocky.visible = !bodykitOn;
    npcWheels.visible = bodykitOn;
    npcShadows.visible = Boolean(fx.contact);
    rivalUnderglows.visible = Boolean(fx.underglow);
    lightMat.color.setHex(fx.hdri && fx.underglow ? 0xffffff : 0x94a3b8);
  }

  function syncBatch(trafficList, rivalList, fx, playerSpeedKmh) {
    const wantBlur = Boolean(fx.motionblur) && Math.abs(playerSpeedKmh) > 105;
    if (wantBlur !== blurredWheels) {
      blurredWheels = wantBlur;
      npcWheelMat.map = wantBlur ? shared.wheelTextures.blurred : shared.wheelTextures.crisp;
      npcWheelMat.needsUpdate = true;
    }

    let shadowIdx = 0;
    let wheelIdx = 0;

    for (let i = 0; i < maxTraffic; i += 1) {
      const car = trafficList[i];
      if (!car || !car.active || !car.visible) {
        trafficPaint.setMatrixAt(i, hiddenMat);
        trafficTrim.setMatrixAt(i, hiddenMat);
        trafficLights.setMatrixAt(i, hiddenMat);
        trafficBlocky.setMatrixAt(i, hiddenMat);
        npcShadows.setMatrixAt(shadowIdx, hiddenMat);
        shadowIdx += 1;
        for (let w = 0; w < 4; w += 1) {
          npcWheels.setMatrixAt(wheelIdx, hiddenMat);
          wheelIdx += 1;
        }
        continue;
      }

      const cy = car.y || 0;
      const yaw = car.yaw || 0;
      const pitch = car.pitch || 0;
      const roll = fx.suspension ? car.roll || 0 : 0;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);

      dummy.position.set(car.x, cy, car.z);
      bodyEuler.set(pitch, yaw, roll, 'YXZ');
      dummy.quaternion.setFromEuler(bodyEuler);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      trafficPaint.setMatrixAt(i, dummy.matrix);
      trafficTrim.setMatrixAt(i, dummy.matrix);
      trafficLights.setMatrixAt(i, dummy.matrix);
      trafficBlocky.setMatrixAt(i, dummy.matrix);

      dummy.position.set(car.x, cy + 0.032, car.z);
      bodyEuler.set(pitch, yaw, 0, 'YXZ');
      dummy.quaternion.setFromEuler(bodyEuler);
      dummy.scale.set(0.94, 1, 0.94);
      dummy.updateMatrix();
      npcShadows.setMatrixAt(shadowIdx, dummy.matrix);
      shadowIdx += 1;

      for (let w = 0; w < 4; w += 1) {
        const wo = WHEEL_OFFSETS[w];
        const lx = wo.x * 0.92;
        const lz = wo.z * 0.92;
        const wx = car.x + lx * cosY + lz * sinY;
        const wz = car.z - lx * sinY + lz * cosY;
        const wy = cy + wo.y - lz * Math.sin(pitch);
        dummy.position.set(wx, wy, wz);
        wheelEuler.set(car.wheelSpin, yaw, 0, 'YXZ');
        dummy.quaternion.setFromEuler(wheelEuler);
        dummy.scale.set(0.94, 0.94, 0.94);
        dummy.updateMatrix();
        npcWheels.setMatrixAt(wheelIdx, dummy.matrix);
        wheelIdx += 1;
      }
    }

    for (let r = 0; r < rivalCount; r += 1) {
      const rival = rivalList[r];
      if (!rival || !rival.visible) {
        npcShadows.setMatrixAt(shadowIdx, hiddenMat);
        rivalUnderglows.setMatrixAt(r, hiddenMat);
        shadowIdx += 1;
        for (let w = 0; w < 4; w += 1) {
          npcWheels.setMatrixAt(wheelIdx, hiddenMat);
          wheelIdx += 1;
        }
        continue;
      }

      const ry = rival.y || 0;
      const yaw = rival.yaw || 0;
      const pitch = rival.pitch || 0;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);

      dummy.position.set(rival.x, ry + 0.032, rival.z);
      bodyEuler.set(pitch, yaw, 0, 'YXZ');
      dummy.quaternion.setFromEuler(bodyEuler);
      dummy.scale.set(1.04, 1, 1.04);
      dummy.updateMatrix();
      npcShadows.setMatrixAt(shadowIdx, dummy.matrix);
      shadowIdx += 1;

      dummy.position.set(rival.x, ry + 0.038, rival.z);
      dummy.quaternion.setFromEuler(bodyEuler);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      rivalUnderglows.setMatrixAt(r, dummy.matrix);

      for (let w = 0; w < 4; w += 1) {
        const wo = WHEEL_OFFSETS[w];
        const wx = rival.x + wo.x * cosY + wo.z * sinY;
        const wz = rival.z - wo.x * sinY + wo.z * cosY;
        const wy = ry + wo.y - wo.z * Math.sin(pitch);
        dummy.position.set(wx, wy, wz);
        wheelEuler.set(rival.wheelSpin, yaw, 0, 'YXZ');
        dummy.quaternion.setFromEuler(wheelEuler);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        npcWheels.setMatrixAt(wheelIdx, dummy.matrix);
        wheelIdx += 1;
      }
    }

    trafficPaint.instanceMatrix.needsUpdate = true;
    trafficTrim.instanceMatrix.needsUpdate = true;
    trafficLights.instanceMatrix.needsUpdate = true;
    trafficBlocky.instanceMatrix.needsUpdate = true;
    npcShadows.instanceMatrix.needsUpdate = true;
    npcWheels.instanceMatrix.needsUpdate = true;
    rivalUnderglows.instanceMatrix.needsUpdate = true;
  }

  function dispose() {
    paintMat.dispose();
    trimMat.dispose();
    lightMat.dispose();
    blockyMat.dispose();
    npcWheelMat.dispose();
    shadowProto.geometry.dispose();
    shadowProto.material.dispose();
    ugProto.geometry.dispose();
    ugProto.material.dispose();
  }

  return {
    group,
    applyFx,
    syncBatch,
    dispose,
  };
}
