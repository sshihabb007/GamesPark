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
    metalness: 0.72,
    roughness: 0.24,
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
    metalness: 0.82,
    roughness: 0.2,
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
    metalness: 0.76,
    roughness: 0.22,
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
    const g = item.geo ? normalizeGeo(item.geo, item.color ?? (withVertexColors ? 0xffffff : null)) : normalizeGeo(item, withVertexColors ? 0xffffff : null);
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

function buildSportsCarGeometries(kitId = 'apex') {
  const kit = BODY_KITS[kitId] || BODY_KITS.apex;
  const wb = kit.widebody;

  const paintParts = [];
  const trimParts = [];
  const lightParts = [];

  paintParts.push(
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

  paintParts.push(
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
      paintParts.push(makeBox(0.28, 0.34, 1.18, fx, 0.54, fz, 0, 0, fx < 0 ? 0.14 : -0.14));
    }
  }

  paintParts.push(makeBox(0.22, 0.11, 2.15, -1.03 * wb, 0.26, -0.02));
  paintParts.push(makeBox(0.22, 0.11, 2.15, 1.03 * wb, 0.26, -0.02));

  paintParts.push(makeBox(0.22, 0.1, 0.14, -0.84, 0.86, -0.58, 0, 0.24, 0));
  paintParts.push(makeBox(0.22, 0.1, 0.14, 0.84, 0.86, -0.58, 0, -0.24, 0));

  const wingY = kit.wingHeight;
  paintParts.push(makeBox(2.04 * wb, 0.055, 0.3, 0, wingY, 2.14, 0.14, 0, 0));
  if (kit.wingDual) {
    paintParts.push(makeBox(1.86 * wb, 0.045, 0.2, 0, wingY - 0.14, 2.02, 0.08, 0, 0));
  }
  paintParts.push(makeBox(0.05, 0.32, 0.44, -1.03 * wb, wingY - 0.04, 2.12, 0.1, 0, 0));
  paintParts.push(makeBox(0.05, 0.32, 0.44, 1.03 * wb, wingY - 0.04, 2.12, 0.1, 0, 0));

  if (kitId === 'phantom') {
    paintParts.push(makeBox(0.86, 0.06, 1.05, 0, 0.76, -1.52, 0.09, 0, 0));
  }

  trimParts.push({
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

  trimParts.push({ geo: makeBox(2.14 * wb, 0.065, 0.46, 0, 0.2, -2.28), color: 0x111827 });
  trimParts.push({ geo: makeBox(0.06, 0.16, 0.32, -1.06 * wb, 0.28, -2.22), color: 0x1e293b });
  trimParts.push({ geo: makeBox(0.06, 0.16, 0.32, 1.06 * wb, 0.28, -2.22), color: 0x1e293b });

  trimParts.push({ geo: makeBox(1.56, 0.16, 0.14, 0, 0.34, -2.31), color: 0x090d16 });
  trimParts.push({ geo: makeBox(1.92 * wb, 0.22, 0.28, 0, 0.28, 2.24), color: 0x0b111c });
  for (const fx of [-0.58, -0.22, 0.22, 0.58]) {
    trimParts.push({ geo: makeBox(0.045, 0.2, 0.32, fx, 0.24, 2.28), color: 0x1e293b });
  }

  for (const ex of [-0.66, -0.46, 0.46, 0.66]) {
    const pipe = new THREE.CylinderGeometry(0.055, 0.06, 0.24, 10);
    pipe.rotateX(Math.PI / 2);
    pipe.translate(ex, 0.27, 2.34);
    trimParts.push({ geo: pipe, color: 0x64748b });
  }

  const strutH = wingY - 0.74;
  trimParts.push({ geo: makeBox(0.055, strutH, 0.22, -0.56, 0.74 + strutH * 0.5, 2.08, -0.18, 0, 0), color: 0x0f172a });
  trimParts.push({ geo: makeBox(0.055, strutH, 0.22, 0.56, 0.74 + strutH * 0.5, 2.08, -0.18, 0, 0), color: 0x0f172a });

  trimParts.push({ geo: makeBox(0.76, 0.04, 0.85, 0, 0.65, -1.55, 0.11, 0, 0), color: 0x0f172a });
  trimParts.push({ geo: makeBox(0.18, 0.06, 2.1, -1.07 * wb, 0.2, -0.02), color: 0x0b111c });
  trimParts.push({ geo: makeBox(0.18, 0.06, 2.1, 1.07 * wb, 0.2, -0.02), color: 0x0b111c });

  lightParts.push({ geo: makeBox(1.88 * wb, 0.085, 0.07, 0, 0.64, 2.31), color: 0xff1744 });
  lightParts.push({ geo: makeBox(1.66 * wb, 0.032, 0.08, 0, 0.64, 2.32), color: 0xffa6bc });
  lightParts.push({ geo: makeBox(0.24, 0.11, 0.09, -0.84 * wb, 0.64, 2.3), color: 0xff2a55 });
  lightParts.push({ geo: makeBox(0.24, 0.11, 0.09, 0.84 * wb, 0.64, 2.3), color: 0xff2a55 });
  lightParts.push({ geo: makeBox(0.16, 0.07, 0.07, 0, 0.28, 2.35), color: 0xff1744 });

  lightParts.push({ geo: makeBox(0.46, 0.085, 0.11, -0.68 * wb, 0.49, -2.28, 0, 0.22, -0.06), color: 0xf4fbff });
  lightParts.push({ geo: makeBox(0.46, 0.085, 0.11, 0.68 * wb, 0.49, -2.28, 0, -0.22, 0.06), color: 0xf4fbff });
  lightParts.push({ geo: makeBox(0.32, 0.035, 0.08, -0.72 * wb, 0.42, -2.31, 0, 0.22, 0), color: 0x38bdf8 });
  lightParts.push({ geo: makeBox(0.32, 0.035, 0.08, 0.72 * wb, 0.42, -2.31, 0, -0.22, 0), color: 0x38bdf8 });

  return {
    paintGeo: mergeGeometries(paintParts, false),
    trimGeo: mergeGeometries(trimParts, true),
    lightGeo: mergeGeometries(lightParts, true),
  };
}

function buildBlockyCarGeometry(length = 4.3, width = 1.92) {
  const parts = [
    { geo: makeBox(width, 0.56, length, 0, 0.54, 0), color: 0xd1d5db },
    { geo: makeBox(width * 0.78, 0.48, length * 0.44, 0, 1.04, 0.16), color: 0x9ca3af },
    { geo: makeBox(0.26, 0.56, 0.56, -width * 0.52, 0.32, -length * 0.32), color: 0x374151 },
    { geo: makeBox(0.26, 0.56, 0.56, width * 0.52, 0.32, -length * 0.32), color: 0x374151 },
    { geo: makeBox(0.26, 0.56, 0.56, -width * 0.52, 0.32, length * 0.32), color: 0x374151 },
    { geo: makeBox(0.26, 0.56, 0.56, width * 0.52, 0.32, length * 0.32), color: 0x374151 },
  ];
  return mergeGeometries(parts, true);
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
    const c = new THREE.ConeGeometry(0.11, 1.45, 10, 1, true);
    c.rotateX(Math.PI / 2);
    c.translate(ex, 0, 0.725);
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
  const left = createVolumetricBeam(0xeaf6ff, 22, 2.9, 0.22);
  left.position.set(-0.68, 0.46, -2.32);
  left.rotation.x = -0.04;
  const right = createVolumetricBeam(0xeaf6ff, 22, 2.9, 0.22);
  right.position.set(0.68, 0.46, -2.32);
  right.rotation.x = -0.04;
  const group = new THREE.Group();
  group.add(left, right);
  return { group, left, right };
}

export function createSharedVehicleAssets() {
  const wheelTextures = createWheelTextures();
  const wheelGeo = createWheelGeometry(0.36, 0.28);
  const blockySportsGeo = buildBlockyCarGeometry(4.4, 1.96);
  const blockyTrafficGeo = buildBlockyCarGeometry(4.2, 1.84);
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
    blockySportsGeo,
    blockyTrafficGeo,
    plateGeo,
    kitGeos,
    trafficGeos,
    dispose() {
      wheelTextures.crisp.dispose();
      wheelTextures.blurred.dispose();
      wheelGeo.dispose();
      blockySportsGeo.dispose();
      blockyTrafficGeo.dispose();
      plateGeo.dispose();
      for (const k of Object.values(kitGeos)) {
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
  const chassisPivot = new THREE.Group();
  root.add(chassisPivot);

  const detailedGroup = new THREE.Group();
  chassisPivot.add(detailedGroup);

  const kit = BODY_KITS[initialKit];
  const paintMat = new THREE.MeshStandardMaterial({
    color: kit.bodyColor,
    metalness: kit.metalness,
    roughness: kit.roughness,
    envMapIntensity: 1.4,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.45,
    roughness: 0.24,
    envMapIntensity: 1.35,
  });

  const lightMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
  });

  const paintMesh = new THREE.Mesh(shared.kitGeos[initialKit].paintGeo, paintMat);
  const trimMesh = new THREE.Mesh(shared.kitGeos[initialKit].trimGeo, trimMat);
  const lightMesh = new THREE.Mesh(shared.kitGeos[initialKit].lightGeo, lightMat);
  detailedGroup.add(paintMesh, trimMesh, lightMesh);

  let plateTex = createLicensePlateTexture(initialPlate, '#f8fafc', '#0f172a', '#2563eb');
  const plateMat = new THREE.MeshBasicMaterial({ map: plateTex });
  const plateMesh = new THREE.Mesh(shared.plateGeo, plateMat);
  detailedGroup.add(plateMesh);

  const tailHaloLeft = createEmissiveHalo(0xff1e4d, 1.35, 0.55);
  tailHaloLeft.position.set(-0.78, 0.64, 2.38);
  const tailHaloRight = createEmissiveHalo(0xff1e4d, 1.35, 0.55);
  tailHaloRight.position.set(0.78, 0.64, 2.38);
  detailedGroup.add(tailHaloLeft, tailHaloRight);

  const trail = buildTaillightTrailMesh();
  detailedGroup.add(trail.mesh);

  const nitroFlame = buildNitroFlameMesh();
  detailedGroup.add(nitroFlame.mesh);

  const headlights = buildHeadlightBeamsMerged();
  detailedGroup.add(headlights.group);

  const blockyMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    color: 0x64748b,
  });
  const blockyGroup = new THREE.Mesh(shared.blockySportsGeo, blockyMat);
  blockyGroup.visible = false;
  chassisPivot.add(blockyGroup);

  const wheelMat = new THREE.MeshStandardMaterial({
    map: shared.wheelTextures.crisp,
    roughness: 0.58,
    metalness: 0.35,
  });
  const wheelsInstanced = new THREE.InstancedMesh(shared.wheelGeo, wheelMat, 4);
  wheelsInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(wheelsInstanced);

  const contactShadow = createContactShadowDecal(2.65, 5.15, 0.92);
  root.add(contactShadow);

  const underglowColor = NEON_COLORS[initialNeon].hex;
  const underglow = createUnderglowDecal(underglowColor, 3.85, 6.4, 0.78);
  root.add(underglow);

  const wetStreak = createWetReflectionStreak(underglowColor, 2.1, 8.6, 0.42);
  wetStreak.position.set(0, 0.036, 3.8);
  root.add(wetStreak);

  const dummyObj = new THREE.Object3D();
  const wheelEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  let wheelSpin = 0;
  let currentKitId = initialKit;
  let currentNeonId = initialNeon;
  let currentPlate = initialPlate;
  let blurredActive = false;

  function updateWheelMatrices(steerAngle = 0) {
    for (let i = 0; i < 4; i += 1) {
      const w = WHEEL_OFFSETS[i];
      dummyObj.position.set(w.x, w.y, w.z);
      wheelEuler.set(wheelSpin, w.front ? steerAngle * 0.38 : 0, 0, 'YXZ');
      dummyObj.quaternion.setFromEuler(wheelEuler);
      dummyObj.scale.set(1, 1, 1);
      dummyObj.updateMatrix();
      wheelsInstanced.setMatrixAt(i, dummyObj.matrix);
    }
    wheelsInstanced.instanceMatrix.needsUpdate = true;
  }

  updateWheelMatrices(0);

  function setKit(kitId) {
    const nextId = BODY_KITS[kitId] ? kitId : 'apex';
    currentKitId = nextId;
    const cfg = BODY_KITS[nextId];
    paintMesh.geometry = shared.kitGeos[nextId].paintGeo;
    trimMesh.geometry = shared.kitGeos[nextId].trimGeo;
    lightMesh.geometry = shared.kitGeos[nextId].lightGeo;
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
    detailedGroup.visible = bodykitOn;
    wheelsInstanced.visible = bodykitOn;
    blockyGroup.visible = !bodykitOn;

    contactShadow.visible = Boolean(fx.contact);
    underglow.visible = Boolean(fx.underglow);
    wetStreak.visible = Boolean(fx.underglow) && Boolean(fx.hdri);
    headlights.group.visible =
      bodykitOn && Boolean(fx.hdri) && Boolean(fx.underglow) && profile.volumetricCones !== false;

    const showTrail = bodykitOn && Boolean(fx.motionblur);
    trail.mesh.visible = showTrail;
    tailHaloLeft.visible = bodykitOn && Boolean(fx.hdri);
    tailHaloRight.visible = bodykitOn && Boolean(fx.hdri);
  }

  function updateVisuals(dt, { speedMps, speedKmh, steer, brake, nitro, suspension, fx, time }) {
    wheelSpin -= (speedMps * dt) / 0.36;
    if (wheelSpin < -Math.PI * 200) wheelSpin += Math.PI * 200;
    updateWheelMatrices(steer);

    const wantBlur = Boolean(fx.motionblur) && speedKmh > 110;
    if (wantBlur !== blurredActive) {
      blurredActive = wantBlur;
      wheelMat.map = wantBlur ? shared.wheelTextures.blurred : shared.wheelTextures.crisp;
      wheelMat.needsUpdate = true;
    }

    if (suspension) {
      chassisPivot.rotation.z = suspension.roll;
      chassisPivot.rotation.x = suspension.pitch;
      chassisPivot.position.y = suspension.heave;
    }

    const brakeBoost = brake > 0.1 ? 1.0 : 0.0;
    const haloScale = 1.25 + brakeBoost * 0.72 + (nitro ? 0.35 : 0);
    tailHaloLeft.scale.set(haloScale, haloScale * 0.78, 1);
    tailHaloRight.scale.set(haloScale, haloScale * 0.78, 1);
    tailHaloLeft.material.opacity = fx.hdri ? 0.48 + brakeBoost * 0.42 : 0.1;
    tailHaloRight.material.opacity = fx.hdri ? 0.48 + brakeBoost * 0.42 : 0.1;

    if (trail.mesh.visible) {
      const speedRatio = Math.max(0, Math.min(1, (speedKmh - 110) / 182));
      trail.material.opacity = speedRatio * (nitro ? 0.78 : 0.46) + brakeBoost * 0.25;
      const lenScale = 0.5 + speedRatio * 1.45;
      trail.mesh.scale.set(1, 1, lenScale);
    }

    if (nitro && fx.bodykit) {
      nitroFlame.mesh.visible = true;
      const pulse = 0.85 + Math.sin(time * 48) * 0.24;
      nitroFlame.mesh.scale.set(1, 1, pulse * 1.25);
      nitroFlame.material.opacity = 0.76;
    } else {
      nitroFlame.mesh.visible = false;
      nitroFlame.material.opacity = 0;
    }
  }

  function dispose() {
    paintMat.dispose();
    trimMat.dispose();
    lightMat.dispose();
    plateMat.dispose();
    plateTex.dispose();
    blockyMat.dispose();
    wheelMat.dispose();
    tailHaloLeft.material.dispose();
    tailHaloRight.material.dispose();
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
    underglow.geometry.dispose();
    underglow.material.dispose();
    wetStreak.geometry.dispose();
    wetStreak.material.dispose();
  }

  return {
    root,
    chassisPivot,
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
  const chassisPivot = new THREE.Group();
  root.add(chassisPivot);

  const kitId = BODY_KITS[spec.kit] ? spec.kit : 'apex';
  const detailedGroup = new THREE.Group();
  chassisPivot.add(detailedGroup);

  const paintMat = new THREE.MeshStandardMaterial({
    color: spec.bodyColor,
    metalness: 0.74,
    roughness: 0.24,
    envMapIntensity: 1.35,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.45,
    roughness: 0.25,
    envMapIntensity: 1.25,
  });
  const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true });

  const paintMesh = new THREE.Mesh(shared.kitGeos[kitId].paintGeo, paintMat);
  const trimMesh = new THREE.Mesh(shared.kitGeos[kitId].trimGeo, trimMat);
  const lightMesh = new THREE.Mesh(shared.kitGeos[kitId].lightGeo, lightMat);
  detailedGroup.add(paintMesh, trimMesh, lightMesh);

  const plateTex = createLicensePlateTexture(spec.plate, '#f8fafc', '#0f172a', spec.plateAccent || '#2563eb');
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
  chassisPivot.add(blockyMesh);

  function applyFx(fx) {
    const bodykitOn = Boolean(fx.bodykit);
    detailedGroup.visible = bodykitOn;
    blockyMesh.visible = !bodykitOn;
    trail.mesh.visible = bodykitOn && Boolean(fx.motionblur);
  }

  function updateTrail(speedKmh, fx) {
    if (!fx.motionblur || !fx.bodykit) {
      trail.mesh.visible = false;
      return;
    }
    trail.mesh.visible = true;
    const ratio = Math.max(0, Math.min(1, (speedKmh - 105) / 180));
    trail.material.opacity = ratio * 0.42;
    const lenScale = 0.4 + ratio * 1.1;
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
    chassisPivot,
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
    envMapIntensity: 1.15,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.4,
    roughness: 0.28,
  });
  const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true });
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

  const ugProto = createUnderglowDecal(0xffffff, 3.65, 6.0, 0.72);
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
  }

  function syncBatch(trafficList, rivalList, fx, playerSpeedKmh) {
    const wantBlur = Boolean(fx.motionblur) && playerSpeedKmh > 110;
    if (wantBlur !== blurredWheels) {
      blurredWheels = wantBlur;
      npcWheelMat.map = wantBlur ? shared.wheelTextures.blurred : shared.wheelTextures.crisp;
      npcWheelMat.needsUpdate = true;
    }

    let shadowIdx = 0;
    let wheelIdx = 0;

    for (let i = 0; i < maxTraffic; i += 1) {
      const car = trafficList[i];
      if (!car || !car.active) {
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

      dummy.position.set(car.x, 0, car.z);
      dummy.rotation.set(0, car.yaw || 0, fx.suspension ? car.roll || 0 : 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      trafficPaint.setMatrixAt(i, dummy.matrix);
      trafficTrim.setMatrixAt(i, dummy.matrix);
      trafficLights.setMatrixAt(i, dummy.matrix);
      trafficBlocky.setMatrixAt(i, dummy.matrix);

      dummy.position.set(car.x, 0.025, car.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.94, 1, 0.94);
      dummy.updateMatrix();
      npcShadows.setMatrixAt(shadowIdx, dummy.matrix);
      shadowIdx += 1;

      for (let w = 0; w < 4; w += 1) {
        const wo = WHEEL_OFFSETS[w];
        dummy.position.set(car.x + wo.x * 0.92, wo.y, car.z + wo.z * 0.92);
        wheelEuler.set(car.wheelSpin, 0, 0, 'YXZ');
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

      dummy.position.set(rival.x, 0.025, rival.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1.04, 1, 1.04);
      dummy.updateMatrix();
      npcShadows.setMatrixAt(shadowIdx, dummy.matrix);
      shadowIdx += 1;

      dummy.position.set(rival.x, 0.032, rival.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      rivalUnderglows.setMatrixAt(r, dummy.matrix);

      for (let w = 0; w < 4; w += 1) {
        const wo = WHEEL_OFFSETS[w];
        dummy.position.set(rival.x + wo.x, wo.y, rival.z + wo.z);
        wheelEuler.set(rival.wheelSpin, 0, 0, 'YXZ');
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
