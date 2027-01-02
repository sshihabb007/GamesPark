import {
  THREE,
  createPhysicalAutoMaterial,
  createDetailedWheelAssembly,
  createPhotorealRiderRig,
  createVolumetricHeadlightRig,
  createGroundedContactAo,
  createLicensePlateTexture,
} from '../../../js/three-realism-suite.js';

const HAS_DOM = typeof document !== 'undefined' && typeof document.createElement === 'function';

export const CLIMBERS = Object.freeze([
  Object.freeze({
    id: 'crimson-jeep',
    name: 'SHIHAB 07 Jeep',
    tagline: 'SHIHAB 07 · Open-Top 4×4 Trail Jeep',
    stats: Object.freeze({ power: 78, grip: 84, air: 80, fuel: 82 }),
    bodyColor: 0xb8181f,
    trimColor: 0x1b1f25,
    interiorColor: 0x181b20,
    springColor: 0xe0322b,
    rimColor: 0x3b424c,
    caliperColor: 0xdc2626,
    headlightColor: 0xffe4b0,
    wheelBase: 2.58,
    trackWidth: 1.72,
    wheelRadius: 0.50,
    wheelWidth: 0.36,
    spokes: 6,
    mountY: -0.18,
    restLen: 0.56,
    plateBg: '#f6f1e3',
    plateFg: '#14181f',
    plateAccent: '#dc2626',
  }),
  Object.freeze({
    id: 'baja-buggy',
    name: 'Baja Buggy',
    tagline: 'MHS BAJA · Long-Travel Sand Rail',
    stats: Object.freeze({ power: 84, grip: 80, air: 92, fuel: 74 }),
    bodyColor: 0xc26314,
    trimColor: 0x1e232b,
    interiorColor: 0x171a20,
    springColor: 0xf59e0b,
    rimColor: 0x323842,
    caliperColor: 0xf59e0b,
    headlightColor: 0xffe0a4,
    wheelBase: 2.72,
    trackWidth: 1.84,
    wheelRadius: 0.49,
    wheelWidth: 0.35,
    spokes: 5,
    mountY: -0.14,
    restLen: 0.66,
    plateBg: '#1c2026',
    plateFg: '#fef3c7',
    plateAccent: '#f59e0b',
  }),
  Object.freeze({
    id: 'dirt-moto',
    name: 'Dirt Moto',
    tagline: 'MHS MX-250 · Featherweight Backflipper',
    stats: Object.freeze({ power: 80, grip: 76, air: 96, fuel: 70 }),
    bodyColor: 0x12875a,
    trimColor: 0x181c22,
    interiorColor: 0x15181d,
    springColor: 0xeab308,
    rimColor: 0xbac4d0,
    caliperColor: 0x10b981,
    headlightColor: 0xfff0c8,
    wheelBase: 1.72,
    trackWidth: 0.0,
    wheelRadius: 0.45,
    wheelWidth: 0.21,
    spokes: 16,
    mountY: -0.12,
    restLen: 0.54,
    plateBg: '#f8fafc',
    plateFg: '#0f172a',
    plateAccent: '#10b981',
  }),
  Object.freeze({
    id: 'monster-6x6',
    name: 'Monster 6×6',
    tagline: 'MHS TITAN 6×6 · Triple-Axle Ridge Crusher',
    stats: Object.freeze({ power: 92, grip: 94, air: 66, fuel: 90 }),
    bodyColor: 0x1e569c,
    trimColor: 0x1a1f27,
    interiorColor: 0x151920,
    springColor: 0x38bdf8,
    rimColor: 0x475569,
    caliperColor: 0x0ea5e9,
    headlightColor: 0xfff2d2,
    wheelBase: 3.36,
    trackWidth: 1.98,
    wheelRadius: 0.57,
    wheelWidth: 0.42,
    spokes: 6,
    mountY: -0.22,
    restLen: 0.64,
    plateBg: '#f1f5f9',
    plateFg: '#0f172a',
    plateAccent: '#0284c7',
  }),
  Object.freeze({
    id: 'arctic-cat',
    name: 'Arctic Cat',
    tagline: 'MHS POLAR 07 · High-Altitude Expedition Rig',
    stats: Object.freeze({ power: 86, grip: 92, air: 74, fuel: 96 }),
    bodyColor: 0x2a4e73,
    trimColor: 0x1b2029,
    interiorColor: 0x161a22,
    springColor: 0xea6a24,
    rimColor: 0x3b4656,
    caliperColor: 0xea580c,
    headlightColor: 0xffc670,
    wheelBase: 2.66,
    trackWidth: 1.92,
    wheelRadius: 0.58,
    wheelWidth: 0.46,
    spokes: 8,
    mountY: -0.20,
    restLen: 0.60,
    plateBg: '#f8fafc',
    plateFg: '#0f172a',
    plateAccent: '#ea580c',
  }),
]);

export const CLIMBER_BY_ID = Object.freeze(
  Object.fromEntries(CLIMBERS.map((c) => [c.id, c]))
);

function createHelicalSpringGeometry(turns = 6.5, coilRadius = 0.056, wireRadius = 0.013, height = 0.48) {
  const pts = [];
  const segs = 44;
  for (let i = 0; i <= segs; i += 1) {
    const t = i / segs;
    const angle = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(angle) * coilRadius, -t * height, Math.sin(angle) * coilRadius));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 52, wireRadius, 6, false);
}

function createExtrudedProfile(points, depth, bevel = 0.04) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 0.8,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.rotateY(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function createFenderArchGeo(radius = 0.62, width = 0.24, thickness = 0.055) {
  const curvePts = [];
  const segs = 12;
  for (let i = 0; i <= segs; i += 1) {
    const a = -Math.PI * 0.46 + (i / segs) * Math.PI * 0.92;
    curvePts.push(new THREE.Vector3(0, Math.cos(a) * radius, Math.sin(a) * radius));
  }
  const shape = new THREE.Shape();
  shape.moveTo(-width * 0.5, -thickness * 0.5);
  shape.lineTo(width * 0.5, -thickness * 0.5);
  shape.lineTo(width * 0.42, thickness * 0.5);
  shape.lineTo(-width * 0.42, thickness * 0.5);
  shape.closePath();
  const curve = new THREE.CatmullRomCurve3(curvePts);
  const geo = new THREE.ExtrudeGeometry(shape, {
    steps: 14,
    bevelEnabled: false,
    extrudePath: curve,
  });
  geo.computeVertexNormals();
  return geo;
}

function createLatheLimb(length, r0, rMid, r1, segs = 10) {
  const pts = [
    new THREE.Vector2(0.002, 0),
    new THREE.Vector2(r0, -length * 0.14),
    new THREE.Vector2(rMid, -length * 0.48),
    new THREE.Vector2(r1, -length * 0.90),
    new THREE.Vector2(0.002, -length),
  ];
  const geo = new THREE.LatheGeometry(pts, segs);
  geo.computeVertexNormals();
  return geo;
}

function createSculptedDriverRig({ suitColor = 0x1e293b, accentColor = 0xdc2626, capColor = 0xb91c1c, openCap = true, scale = 1.18 } = {}) {
  const group = new THREE.Group();
  group.name = 'sculpted-open-driver';
  group.scale.setScalar(scale);

  const ownedGeos = [];
  const ownedMats = [];

  const jacketMat = createPhysicalAutoMaterial({
    kind: 'leather',
    color: suitColor,
    roughness: 0.78,
    envMapIntensity: 0.45,
  });
  const accentMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: accentColor,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25,
    roughness: 0.42,
    metalness: 0.18,
    envMapIntensity: 0.45,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd49a76,
    roughness: 0.72,
    metalness: 0.02,
  });
  const capMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: capColor,
    clearcoat: openCap ? 0.18 : 0.75,
    clearcoatRoughness: openCap ? 0.35 : 0.16,
    roughness: openCap ? 0.68 : 0.24,
    metalness: openCap ? 0.04 : 0.26,
    envMapIntensity: 0.5,
  });
  const glassesMat = createPhysicalAutoMaterial({
    kind: 'glass',
    color: 0x0a0f18,
    roughness: 0.05,
    ior: 1.52,
    opacity: 0.90,
  });
  ownedMats.push(jacketMat, accentMat, skinMat, capMat, glassesMat);

  const torsoPivot = new THREE.Group();
  torsoPivot.name = 'driver-torso-pivot';
  group.add(torsoPivot);

  const torsoPts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.16, 0.06),
    new THREE.Vector2(0.175, 0.20),
    new THREE.Vector2(0.22, 0.38),
    new THREE.Vector2(0.185, 0.49),
    new THREE.Vector2(0.085, 0.53),
    new THREE.Vector2(0.01, 0.54),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 14);
  torsoGeo.scale(1.12, 1.0, 0.78);
  torsoGeo.computeVertexNormals();
  ownedGeos.push(torsoGeo);
  const torsoMesh = new THREE.Mesh(torsoGeo, jacketMat);
  torsoMesh.castShadow = true;
  torsoPivot.add(torsoMesh);

  const chestStripeGeo = new THREE.BoxGeometry(0.22, 0.24, 0.04);
  ownedGeos.push(chestStripeGeo);
  const chestStripe = new THREE.Mesh(chestStripeGeo, accentMat);
  chestStripe.position.set(0, 0.31, -0.13);
  torsoPivot.add(chestStripe);

  const headPivot = new THREE.Group();
  headPivot.name = 'driver-head-pivot';
  headPivot.position.set(0, 0.54, -0.01);
  torsoPivot.add(headPivot);

  const neckGeo = new THREE.CylinderGeometry(0.058, 0.07, 0.09, 10);
  ownedGeos.push(neckGeo);
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.set(0, 0.02, 0);
  headPivot.add(neck);

  const headPts = [
    new THREE.Vector2(0.01, -0.08),
    new THREE.Vector2(0.08, -0.05),
    new THREE.Vector2(0.112, 0.01),
    new THREE.Vector2(0.12, 0.08),
    new THREE.Vector2(0.102, 0.145),
    new THREE.Vector2(0.01, 0.172),
  ];
  const headGeo = new THREE.LatheGeometry(headPts, 14);
  headGeo.scale(0.96, 1.0, 1.1);
  headGeo.computeVertexNormals();
  ownedGeos.push(headGeo);
  const headMesh = new THREE.Mesh(headGeo, openCap ? skinMat : capMat);
  headMesh.position.set(0, 0.12, -0.01);
  headMesh.castShadow = true;
  headPivot.add(headMesh);

  if (openCap) {
    const capCrownGeo = new THREE.SphereGeometry(0.124, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
    capCrownGeo.scale(0.98, 0.92, 1.12);
    ownedGeos.push(capCrownGeo);
    const capCrown = new THREE.Mesh(capCrownGeo, capMat);
    capCrown.position.set(0, 0.158, -0.005);
    headPivot.add(capCrown);

    const brimGeo = new THREE.CylinderGeometry(0.125, 0.135, 0.02, 12, 1, false, Math.PI * 0.65, Math.PI * 0.70);
    brimGeo.scale(1.0, 1.0, 1.38);
    ownedGeos.push(brimGeo);
    const brim = new THREE.Mesh(brimGeo, capMat);
    brim.position.set(0, 0.172, -0.08);
    brim.rotation.x = 0.16;
    headPivot.add(brim);
  }

  const visorGeo = new THREE.CylinderGeometry(0.122, 0.118, 0.058, 14, 1, true, Math.PI * 0.68, Math.PI * 0.64);
  ownedGeos.push(visorGeo);
  const visor = new THREE.Mesh(visorGeo, glassesMat);
  visor.position.set(0, 0.148, -0.022);
  headPivot.add(visor);

  const shoulderCapGeo = new THREE.SphereGeometry(0.068, 10, 8);
  const upperArmGeo = createLatheLimb(0.30, 0.062, 0.056, 0.048, 10);
  const foreArmGeo = createLatheLimb(0.28, 0.048, 0.042, 0.036, 10);
  const gloveGeo = new THREE.SphereGeometry(0.044, 8, 8);
  ownedGeos.push(shoulderCapGeo, upperArmGeo, foreArmGeo, gloveGeo);

  const arms = [];
  for (const side of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(side * 0.22, 0.43, -0.02);
    sh.rotation.set(0.84, side * -0.22, side * 0.16);
    torsoPivot.add(sh);

    sh.add(new THREE.Mesh(shoulderCapGeo, jacketMat));
    sh.add(new THREE.Mesh(upperArmGeo, jacketMat));

    const el = new THREE.Group();
    el.position.set(0, -0.28, 0);
    el.rotation.set(0.46, 0, side * -0.14);
    sh.add(el);

    el.add(new THREE.Mesh(foreArmGeo, jacketMat));

    const gl = new THREE.Mesh(gloveGeo, accentMat);
    gl.position.set(0, -0.27, 0);
    el.add(gl);
    arms.push(sh);
  }

  return {
    group,
    torsoPivot,
    headPivot,
    arms,
    setMotion(bobY, leanX, steer = 0) {
      torsoPivot.position.y = bobY * 0.52;
      torsoPivot.rotation.x = leanX * 0.42;
      headPivot.position.y = 0.54 + bobY * 0.68;
      headPivot.rotation.x = leanX * 0.76;
      headPivot.rotation.y = steer * 0.22;
    },
    dispose() {
      for (let i = 0; i < ownedGeos.length; i += 1) ownedGeos[i].dispose();
      for (let i = 0; i < ownedMats.length; i += 1) ownedMats[i].dispose();
    },
  };
}

function createSuspensionStrutUnit({
  springColor = 0xe0322b,
  restLen = 0.56,
  side = 1,
  trackHalf = 0.85,
  chromeMat,
  trimMat,
  sharedSpringGeo,
}) {
  const unit = new THREE.Group();
  unit.name = 'coilover-strut';

  const springMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: springColor,
    clearcoat: 0.7,
    clearcoatRoughness: 0.16,
    roughness: 0.28,
    metalness: 0.36,
    envMapIntensity: 0.55,
  });

  const bodyTubeGeo = new THREE.CylinderGeometry(0.038, 0.038, restLen * 0.52, 8);
  bodyTubeGeo.translate(0, -restLen * 0.26, 0);
  const bodyTube = new THREE.Mesh(bodyTubeGeo, trimMat);

  const pistonGeo = new THREE.CylinderGeometry(0.019, 0.019, restLen * 0.85, 8);
  pistonGeo.translate(0, -restLen * 0.425, 0);
  const piston = new THREE.Mesh(pistonGeo, chromeMat);

  const coilMesh = new THREE.Mesh(sharedSpringGeo, springMat);
  coilMesh.position.y = -0.04;

  const armLen = Math.max(0.36, trackHalf * 0.58);
  const armGeo = new THREE.BoxGeometry(armLen, 0.048, 0.14);
  armGeo.translate(side * armLen * 0.5, 0, 0);
  const wishbone = new THREE.Mesh(armGeo, trimMat);
  wishbone.position.set(-side * armLen, -restLen * 0.88, 0);

  unit.add(bodyTube, piston, coilMesh, wishbone);

  return {
    group: unit,
    setCompression(comp) {
      const curLen = Math.max(0.18, restLen - comp);
      const scaleY = curLen / restLen;
      coilMesh.scale.y = scaleY;
      piston.scale.y = scaleY;
      wishbone.rotation.z = side * Math.atan2(-comp, armLen) * 0.85;
    },
    dispose() {
      bodyTubeGeo.dispose();
      pistonGeo.dispose();
      armGeo.dispose();
      springMat.dispose();
    },
  };
}

function addPlateMesh(parent, spec, pos, rotY = 0, ownedGeos, ownedMats, ownedTex) {
  let plateTex;
  if (HAS_DOM) {
    plateTex = createLicensePlateTexture('SHIHAB 07', spec.plateBg, spec.plateFg, spec.plateAccent);
  } else {
    plateTex = new THREE.DataTexture(new Uint8Array([240, 236, 224, 255]), 1, 1, THREE.RGBAFormat);
    plateTex.needsUpdate = true;
  }
  ownedTex.push(plateTex);
  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    roughness: 0.48,
    metalness: 0.12,
  });
  const plateGeo = new THREE.BoxGeometry(0.62, 0.18, 0.026);
  ownedGeos.push(plateGeo);
  ownedMats.push(plateMat);
  const plate = new THREE.Mesh(plateGeo, plateMat);
  plate.position.set(pos[0], pos[1], pos[2]);
  plate.rotation.y = rotY;
  parent.add(plate);
  return plate;
}

function addOpenWindshieldFrame(parent, { width, height, y, z, tiltX, frameThick = 0.065, frameMat, glassMat, ownedGeos }) {
  const frameGroup = new THREE.Group();
  frameGroup.position.set(0, y, z);
  frameGroup.rotation.x = tiltX;

  const hBarGeo = new THREE.BoxGeometry(width, frameThick, frameThick);
  const vBarGeo = new THREE.BoxGeometry(frameThick, height, frameThick);
  const glassGeo = new THREE.PlaneGeometry(width - frameThick * 1.6, height - frameThick * 1.6);
  ownedGeos.push(hBarGeo, vBarGeo, glassGeo);

  const topBar = new THREE.Mesh(hBarGeo, frameMat);
  topBar.position.set(0, height * 0.5 - frameThick * 0.5, 0);
  const botBar = new THREE.Mesh(hBarGeo, frameMat);
  botBar.position.set(0, -height * 0.5 + frameThick * 0.5, 0);
  const leftPillar = new THREE.Mesh(vBarGeo, frameMat);
  leftPillar.position.set(-width * 0.5 + frameThick * 0.5, 0, 0);
  const rightPillar = new THREE.Mesh(vBarGeo, frameMat);
  rightPillar.position.set(width * 0.5 - frameThick * 0.5, 0, 0);
  const glassPane = new THREE.Mesh(glassGeo, glassMat);
  glassPane.position.set(0, 0, 0.005);

  frameGroup.add(topBar, botBar, leftPillar, rightPillar, glassPane);
  parent.add(frameGroup);
  return frameGroup;
}

function addFramedGreenhouseCabin(parent, {
  width = 1.66,
  frontZ = -0.82,
  rearZ = 0.52,
  sillY = 0.78,
  roofY = 1.44,
  frameMat,
  glassMat,
  roofMat,
  ownedGeos,
  registerCast,
}) {
  const cabinLen = rearZ - frontZ;
  const midZ = (frontZ + rearZ) * 0.5;
  const pillarH = roofY - sillY;
  const hw = width * 0.5;
  const roofInset = 0.14;

  const roofGeo = new THREE.BoxGeometry(width - 0.08, 0.08, cabinLen - roofInset);
  ownedGeos.push(roofGeo);
  const roofMesh = new THREE.Mesh(roofGeo, roofMat || frameMat);
  roofMesh.position.set(0, roofY, midZ + 0.06);
  if (registerCast) registerCast(roofMesh);
  parent.add(roofMesh);

  const pCurveList = [
    [new THREE.Vector3(-hw + 0.05, sillY, frontZ), new THREE.Vector3(-hw + 0.07, roofY, frontZ + 0.24)],
    [new THREE.Vector3(hw - 0.05, sillY, frontZ), new THREE.Vector3(hw - 0.07, roofY, frontZ + 0.24)],
    [new THREE.Vector3(-hw + 0.05, sillY, midZ), new THREE.Vector3(-hw + 0.07, roofY, midZ)],
    [new THREE.Vector3(hw - 0.05, sillY, midZ), new THREE.Vector3(hw - 0.07, roofY, midZ)],
    [new THREE.Vector3(-hw + 0.05, sillY, rearZ), new THREE.Vector3(-hw + 0.07, roofY, rearZ - 0.08)],
    [new THREE.Vector3(hw - 0.05, sillY, rearZ), new THREE.Vector3(hw - 0.07, roofY, rearZ - 0.08)],
  ];
  for (let i = 0; i < pCurveList.length; i += 1) {
    const curve = new THREE.CatmullRomCurve3(pCurveList[i]);
    const g = new THREE.TubeGeometry(curve, 6, 0.044, 6, false);
    ownedGeos.push(g);
    parent.add(new THREE.Mesh(g, frameMat));
  }

  const wsLen = Math.hypot(pillarH, 0.24);
  const wsTilt = Math.atan2(0.24, pillarH);
  const wsGeo = new THREE.PlaneGeometry(width - 0.16, wsLen - 0.06);
  ownedGeos.push(wsGeo);
  const ws = new THREE.Mesh(wsGeo, glassMat);
  ws.position.set(0, sillY + pillarH * 0.5, frontZ + 0.12);
  ws.rotation.x = wsTilt;
  parent.add(ws);

  const rearGlassGeo = new THREE.PlaneGeometry(width - 0.18, pillarH - 0.08);
  ownedGeos.push(rearGlassGeo);
  const rearGlass = new THREE.Mesh(rearGlassGeo, glassMat);
  rearGlass.position.set(0, sillY + pillarH * 0.5, rearZ - 0.04);
  rearGlass.rotation.y = Math.PI;
  parent.add(rearGlass);

  const sideWinGeo = new THREE.PlaneGeometry(cabinLen - 0.28, pillarH - 0.08);
  ownedGeos.push(sideWinGeo);
  for (const side of [-1, 1]) {
    const sw = new THREE.Mesh(sideWinGeo, glassMat);
    sw.position.set(side * (hw - 0.06), sillY + pillarH * 0.5, midZ + 0.06);
    sw.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    parent.add(sw);
  }
}

export function createClimberRig(vehicleId = 'crimson-jeep') {
  const spec = CLIMBER_BY_ID[vehicleId] || CLIMBER_BY_ID['crimson-jeep'];

  const worldGroup = new THREE.Group();
  worldGroup.name = `climber-world-${spec.id}`;

  const modelGroup = new THREE.Group();
  modelGroup.name = `climber-model-${spec.id}`;
  modelGroup.rotation.y = -Math.PI * 0.5;
  worldGroup.add(modelGroup);

  const ownedGeos = [];
  const ownedMats = [];
  const ownedTex = [];
  const ownedWheels = [];
  const ownedStruts = [];
  const shadowCasters = [];

  const bodyPaintMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: spec.bodyColor,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
    roughness: 0.30,
    metalness: 0.36,
    envMapIntensity: 0.42,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: spec.trimColor,
    roughness: 0.86,
    metalness: 0.12,
    envMapIntensity: 0.45,
  });
  const interiorMat = new THREE.MeshStandardMaterial({
    color: spec.interiorColor,
    roughness: 0.92,
    metalness: 0.05,
    envMapIntensity: 0.35,
  });
  const accentTrimMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: spec.springColor,
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
    roughness: 0.30,
    metalness: 0.30,
    envMapIntensity: 0.52,
  });
  const chromeMat = createPhysicalAutoMaterial({
    kind: 'chrome',
    color: 0xc9d2dc,
    roughness: 0.18,
    metalness: 0.88,
    envMapIntensity: 0.72,
  });
  const glassMat = createPhysicalAutoMaterial({
    kind: 'glass',
    color: 0x0b1724,
    roughness: 0.05,
    ior: 1.52,
    opacity: 0.42,
    transparent: true,
    side: THREE.DoubleSide,
    envMapIntensity: 1.35,
  });
  const leatherMat = createPhysicalAutoMaterial({
    kind: 'leather',
    color: 0x201c1a,
    roughness: 0.82,
    envMapIntensity: 0.40,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xc81e1e,
    emissive: 0xdc2626,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  const lampLensMat = new THREE.MeshStandardMaterial({
    color: 0xfff6e0,
    emissive: spec.headlightColor,
    emissiveIntensity: 1.15,
    roughness: 0.18,
  });
  ownedMats.push(
    bodyPaintMat,
    trimMat,
    interiorMat,
    accentTrimMat,
    chromeMat,
    glassMat,
    leatherMat,
    tailLightMat,
    lampLensMat
  );

  const sharedSpringGeo = createHelicalSpringGeometry(6.5, 0.056, 0.013, spec.restLen * 0.84);
  ownedGeos.push(sharedSpringGeo);

  let driverRig = null;
  let riderRig = null;
  let frontForkLower = null;
  let rearSwingArm = null;
  let steeringWheelMesh = null;

  const halfWB = spec.wheelBase * 0.5;
  const halfTrack = spec.trackWidth * 0.5;

  function registerCast(mesh) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    shadowCasters.push(mesh);
  }

  if (spec.id === 'crimson-jeep') {
    const floorPanGeo = new THREE.BoxGeometry(1.42, 0.14, 3.62);
    ownedGeos.push(floorPanGeo);
    const floorPan = new THREE.Mesh(floorPanGeo, interiorMat);
    floorPan.position.set(0, 0.08, 0.02);
    registerCast(floorPan);
    modelGroup.add(floorPan);

    const sideWallGeo = createExtrudedProfile(
      [
        [-1.88, 0.10],
        [-1.84, 0.64],
        [-0.74, 0.68],
        [-0.56, 0.28],
        [0.44, 0.28],
        [0.60, 0.68],
        [1.86, 0.66],
        [1.90, 0.12],
        [1.46, 0.06],
        [1.24, 0.44],
        [0.72, 0.44],
        [0.52, 0.04],
        [-0.68, 0.04],
        [-0.86, 0.44],
        [-1.38, 0.44],
        [-1.58, 0.06],
      ],
      0.13,
      0.025
    );
    ownedGeos.push(sideWallGeo);
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(sideWallGeo, bodyPaintMat);
      wall.position.set(side * 0.68, 0, 0);
      registerCast(wall);
      modelGroup.add(wall);
    }

    const hoodBaseGeo = new THREE.BoxGeometry(1.36, 0.46, 1.24);
    const hoodDomeGeo = new THREE.CylinderGeometry(0.66, 0.70, 1.20, 16, 1, false, 0, Math.PI);
    hoodDomeGeo.rotateZ(Math.PI * 0.5);
    hoodDomeGeo.rotateY(Math.PI * 0.5);
    hoodDomeGeo.scale(1.0, 0.16, 1.0);
    const tailgateGeo = new THREE.BoxGeometry(1.42, 0.56, 0.16);
    const rearDeckGeo = new THREE.BoxGeometry(1.28, 0.26, 0.88);
    ownedGeos.push(hoodBaseGeo, hoodDomeGeo, tailgateGeo, rearDeckGeo);

    const hoodBase = new THREE.Mesh(hoodBaseGeo, bodyPaintMat);
    hoodBase.position.set(0, 0.40, -1.26);
    const hoodDome = new THREE.Mesh(hoodDomeGeo, bodyPaintMat);
    hoodDome.position.set(0, 0.62, -1.26);
    const tailgate = new THREE.Mesh(tailgateGeo, bodyPaintMat);
    tailgate.position.set(0, 0.38, 1.84);
    const rearDeck = new THREE.Mesh(rearDeckGeo, interiorMat);
    rearDeck.position.set(0, 0.26, 1.28);
    modelGroup.add(hoodBase, hoodDome, tailgate, rearDeck);

    const cowlVentGeo = new THREE.BoxGeometry(0.76, 0.04, 0.16);
    ownedGeos.push(cowlVentGeo);
    const cowlVent = new THREE.Mesh(cowlVentGeo, trimMat);
    cowlVent.position.set(0, 0.67, -0.74);
    modelGroup.add(cowlVent);

    const grilleFrameGeo = new THREE.BoxGeometry(1.40, 0.52, 0.10);
    ownedGeos.push(grilleFrameGeo);
    const grilleFrame = new THREE.Mesh(grilleFrameGeo, bodyPaintMat);
    grilleFrame.position.set(0, 0.38, -1.91);
    modelGroup.add(grilleFrame);

    for (let s = -3; s <= 3; s += 1) {
      const slotGeo = new THREE.BoxGeometry(0.082, 0.34, 0.05);
      ownedGeos.push(slotGeo);
      const slot = new THREE.Mesh(slotGeo, trimMat);
      slot.position.set(s * 0.13, 0.38, -1.95);
      modelGroup.add(slot);
    }

    const frontBumperGeo = new THREE.BoxGeometry(1.74, 0.18, 0.24);
    const rearBumperGeo = new THREE.BoxGeometry(1.72, 0.16, 0.20);
    const bullLoopGeo = new THREE.TorusGeometry(0.32, 0.036, 8, 16, Math.PI);
    const winchDrumGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.34, 10);
    winchDrumGeo.rotateZ(Math.PI * 0.5);
    const archGeo = createFenderArchGeo(0.54, 0.24, 0.055);
    const stepBarGeo = new THREE.CylinderGeometry(0.036, 0.036, 1.38, 8);
    stepBarGeo.rotateX(Math.PI * 0.5);
    ownedGeos.push(frontBumperGeo, rearBumperGeo, bullLoopGeo, winchDrumGeo, archGeo, stepBarGeo);

    const fb = new THREE.Mesh(frontBumperGeo, trimMat);
    fb.position.set(0, 0.06, -2.02);
    const rb = new THREE.Mesh(rearBumperGeo, trimMat);
    rb.position.set(0, 0.08, 1.96);
    const bl = new THREE.Mesh(bullLoopGeo, trimMat);
    bl.position.set(0, 0.18, -2.08);
    const wd = new THREE.Mesh(winchDrumGeo, chromeMat);
    wd.position.set(0, 0.18, -2.03);
    modelGroup.add(fb, rb, bl, wd);

    for (const side of [-1, 1]) {
      for (const zPos of [-halfWB, halfWB]) {
        const arch = new THREE.Mesh(archGeo, trimMat);
        arch.position.set(side * 0.79, -0.02, zPos);
        modelGroup.add(arch);
      }
      const step = new THREE.Mesh(stepBarGeo, trimMat);
      step.position.set(side * 0.82, -0.02, 0);
      modelGroup.add(step);
    }

    addOpenWindshieldFrame(modelGroup, {
      width: 1.44,
      height: 0.58,
      y: 0.94,
      z: -0.60,
      tiltX: 0.26,
      frameThick: 0.068,
      frameMat: bodyPaintMat,
      glassMat,
      ownedGeos,
    });

    const cageTubePoints = [
      [
        new THREE.Vector3(-0.68, 0.64, -0.52),
        new THREE.Vector3(-0.66, 1.32, -0.34),
        new THREE.Vector3(-0.66, 1.34, 0.68),
        new THREE.Vector3(-0.66, 0.64, 1.66),
      ],
      [
        new THREE.Vector3(0.68, 0.64, -0.52),
        new THREE.Vector3(0.66, 1.32, -0.34),
        new THREE.Vector3(0.66, 1.34, 0.68),
        new THREE.Vector3(0.66, 0.64, 1.66),
      ],
      [new THREE.Vector3(-0.66, 1.34, 0.64), new THREE.Vector3(0.66, 1.34, 0.64)],
      [new THREE.Vector3(-0.66, 1.30, -0.32), new THREE.Vector3(0.66, 1.30, -0.32)],
    ];
    for (let i = 0; i < cageTubePoints.length; i += 1) {
      const curve = new THREE.CatmullRomCurve3(cageTubePoints[i]);
      const geo = new THREE.TubeGeometry(curve, 16, 0.044, 8, false);
      ownedGeos.push(geo);
      const m = new THREE.Mesh(geo, trimMat);
      if (i < 2) registerCast(m);
      modelGroup.add(m);
    }

    const seatGeo = new THREE.BoxGeometry(0.46, 0.56, 0.13);
    const seatBaseGeo = new THREE.BoxGeometry(0.46, 0.12, 0.46);
    const dashGeo = new THREE.BoxGeometry(1.30, 0.28, 0.34);
    const consoleGeo = new THREE.BoxGeometry(0.22, 0.20, 0.86);
    const wheelRingGeo = new THREE.TorusGeometry(0.16, 0.022, 8, 16);
    ownedGeos.push(seatGeo, seatBaseGeo, dashGeo, consoleGeo, wheelRingGeo);
    for (const sx of [-0.34, 0.34]) {
      const seatBack = new THREE.Mesh(seatGeo, leatherMat);
      seatBack.position.set(sx, 0.52, 0.36);
      seatBack.rotation.x = -0.18;
      const seatBase = new THREE.Mesh(seatBaseGeo, leatherMat);
      seatBase.position.set(sx, 0.22, 0.16);
      modelGroup.add(seatBack, seatBase);
    }
    const dash = new THREE.Mesh(dashGeo, interiorMat);
    dash.position.set(0, 0.52, -0.48);
    const centerCon = new THREE.Mesh(consoleGeo, interiorMat);
    centerCon.position.set(0, 0.22, 0.10);
    modelGroup.add(dash, centerCon);

    steeringWheelMesh = new THREE.Mesh(wheelRingGeo, trimMat);
    steeringWheelMesh.position.set(0.32, 0.70, -0.26);
    steeringWheelMesh.rotation.x = -0.48;
    modelGroup.add(steeringWheelMesh);

    const spare = createDetailedWheelAssembly({
      radius: 0.44,
      width: 0.28,
      spokes: 6,
      tireStyle: 'knobby',
      rimColor: spec.rimColor,
      hasRotor: false,
      side: 'right',
    });
    spare.wheelGroup.rotation.y = Math.PI * 0.5;
    spare.wheelGroup.position.set(0, 0.52, 2.04);
    spare.tireMesh.castShadow = false;
    spare.rimMesh.castShadow = false;
    modelGroup.add(spare.wheelGroup);
    ownedWheels.push(spare);

    for (const sx of [-0.52, 0.52]) {
      const hlGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.08, 14);
      hlGeo.rotateX(Math.PI * 0.5);
      ownedGeos.push(hlGeo);
      const hl = new THREE.Mesh(hlGeo, lampLensMat);
      hl.position.set(sx, 0.44, -1.96);
      modelGroup.add(hl);

      const tlGeo = new THREE.BoxGeometry(0.14, 0.22, 0.06);
      ownedGeos.push(tlGeo);
      const tl = new THREE.Mesh(tlGeo, tailLightMat);
      tl.position.set(sx * 1.24, 0.42, 1.94);
      modelGroup.add(tl);
    }

    const exhaustGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.42, 10);
    exhaustGeo.rotateX(Math.PI * 0.5);
    ownedGeos.push(exhaustGeo);
    const exhaust = new THREE.Mesh(exhaustGeo, chromeMat);
    exhaust.position.set(-0.56, 0.02, 1.90);
    modelGroup.add(exhaust);

    addPlateMesh(modelGroup, spec, [0, 0.14, 2.07], 0, ownedGeos, ownedMats, ownedTex);

    driverRig = createSculptedDriverRig({
      suitColor: 0x1e293b,
      accentColor: 0xdc2626,
      capColor: 0xb91c1c,
      openCap: true,
      scale: 1.22,
    });
    driverRig.group.position.set(0.30, 0.26, 0.16);
    modelGroup.add(driverRig.group);
  } else if (spec.id === 'baja-buggy') {
    const floorGeo = new THREE.BoxGeometry(1.10, 0.12, 3.25);
    const noseHoodGeo = createExtrudedProfile(
      [
        [1.96, 0.14],
        [1.62, 0.38],
        [0.56, 0.54],
        [0.50, 0.22],
        [1.78, 0.06],
      ],
      1.04,
      0.03
    );
    const sidePodGeo = new THREE.BoxGeometry(0.14, 0.30, 2.15);
    ownedGeos.push(floorGeo, noseHoodGeo, sidePodGeo);
    const floorMesh = new THREE.Mesh(floorGeo, interiorMat);
    floorMesh.position.set(0, 0.06, 0.02);
    registerCast(floorMesh);
    const noseMesh = new THREE.Mesh(noseHoodGeo, bodyPaintMat);
    registerCast(noseMesh);
    modelGroup.add(floorMesh, noseMesh);

    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(sidePodGeo, bodyPaintMat);
      pod.position.set(side * 0.58, 0.26, 0.28);
      modelGroup.add(pod);
    }

    const railPaths = [
      [
        new THREE.Vector3(-0.54, 0.18, -1.78),
        new THREE.Vector3(-0.58, 0.58, -0.74),
        new THREE.Vector3(-0.52, 1.20, -0.02),
        new THREE.Vector3(-0.54, 1.16, 0.88),
        new THREE.Vector3(-0.58, 0.52, 1.66),
      ],
      [
        new THREE.Vector3(0.54, 0.18, -1.78),
        new THREE.Vector3(0.58, 0.58, -0.74),
        new THREE.Vector3(0.52, 1.20, -0.02),
        new THREE.Vector3(0.54, 1.16, 0.88),
        new THREE.Vector3(0.58, 0.52, 1.66),
      ],
      [new THREE.Vector3(-0.52, 1.20, -0.02), new THREE.Vector3(0.52, 1.20, -0.02)],
      [new THREE.Vector3(-0.54, 1.16, 0.88), new THREE.Vector3(0.54, 1.16, 0.88)],
      [new THREE.Vector3(-0.56, 0.18, -0.68), new THREE.Vector3(-0.56, 0.62, 0.86)],
      [new THREE.Vector3(0.56, 0.18, -0.68), new THREE.Vector3(0.56, 0.62, 0.86)],
      [new THREE.Vector3(-0.46, 0.54, 1.56), new THREE.Vector3(-0.46, 1.12, 1.48)],
      [new THREE.Vector3(0.46, 0.54, 1.56), new THREE.Vector3(0.46, 1.12, 1.48)],
      [new THREE.Vector3(-0.52, 1.12, 0.90), new THREE.Vector3(-0.46, 1.12, 1.48)],
      [new THREE.Vector3(0.52, 1.12, 0.90), new THREE.Vector3(0.46, 1.12, 1.48)],
    ];
    for (let i = 0; i < railPaths.length; i += 1) {
      const curve = new THREE.CatmullRomCurve3(railPaths[i]);
      const g = new THREE.TubeGeometry(curve, 12, 0.038, 8, false);
      ownedGeos.push(g);
      const m = new THREE.Mesh(g, trimMat);
      if (i < 2) registerCast(m);
      modelGroup.add(m);
    }

    const wingGeo = new THREE.BoxGeometry(1.44, 0.055, 0.36);
    const wingEndGeo = new THREE.BoxGeometry(0.04, 0.24, 0.42);
    ownedGeos.push(wingGeo, wingEndGeo);
    const wing = new THREE.Mesh(wingGeo, bodyPaintMat);
    wing.position.set(0, 1.14, 1.48);
    wing.rotation.x = 0.20;
    modelGroup.add(wing);
    for (const side of [-1, 1]) {
      const ep = new THREE.Mesh(wingEndGeo, trimMat);
      ep.position.set(side * 0.72, 1.14, 1.48);
      modelGroup.add(ep);
    }

    const engBlockGeo = new THREE.BoxGeometry(0.64, 0.36, 0.72);
    const seatGeo = new THREE.BoxGeometry(0.48, 0.56, 0.14);
    ownedGeos.push(engBlockGeo, seatGeo);
    const engBlock = new THREE.Mesh(engBlockGeo, chromeMat);
    engBlock.position.set(0, 0.38, 1.24);
    const seat = new THREE.Mesh(seatGeo, leatherMat);
    seat.position.set(0, 0.44, 0.34);
    seat.rotation.x = -0.22;
    modelGroup.add(engBlock, seat);

    for (const sx of [-0.34, 0.34]) {
      const pipeGeo = new THREE.CylinderGeometry(0.042, 0.052, 0.58, 8);
      pipeGeo.rotateX(Math.PI * 0.42);
      ownedGeos.push(pipeGeo);
      const pipe = new THREE.Mesh(pipeGeo, chromeMat);
      pipe.position.set(sx, 0.50, 1.66);
      modelGroup.add(pipe);

      const hlGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.08, 12);
      hlGeo.rotateX(Math.PI * 0.5);
      ownedGeos.push(hlGeo);
      const hl = new THREE.Mesh(hlGeo, lampLensMat);
      hl.position.set(sx, 0.38, -1.94);
      modelGroup.add(hl);
    }

    const wheelRingGeo = new THREE.TorusGeometry(0.15, 0.02, 8, 16);
    ownedGeos.push(wheelRingGeo);
    steeringWheelMesh = new THREE.Mesh(wheelRingGeo, trimMat);
    steeringWheelMesh.position.set(0, 0.60, -0.34);
    steeringWheelMesh.rotation.x = -0.36;
    modelGroup.add(steeringWheelMesh);

    addPlateMesh(modelGroup, spec, [0, 0.24, 1.76], 0, ownedGeos, ownedMats, ownedTex);

    driverRig = createSculptedDriverRig({
      suitColor: 0x181c24,
      accentColor: 0xf59e0b,
      capColor: 0xf1f5f9,
      openCap: false,
      scale: 1.16,
    });
    driverRig.group.position.set(0, 0.18, 0.12);
    modelGroup.add(driverRig.group);
  } else if (spec.id === 'dirt-moto') {
    const tankGeo = createExtrudedProfile(
      [
        [-0.78, 0.52],
        [-0.45, 0.72],
        [0.05, 0.56],
        [0.62, 0.56],
        [0.86, 0.68],
        [0.84, 0.50],
        [0.12, 0.24],
        [-0.58, 0.22],
      ],
      0.32,
      0.035
    );
    ownedGeos.push(tankGeo);
    const tankMesh = new THREE.Mesh(tankGeo, bodyPaintMat);
    registerCast(tankMesh);
    modelGroup.add(tankMesh);

    const engGeo = new THREE.BoxGeometry(0.28, 0.34, 0.42);
    ownedGeos.push(engGeo);
    const eng = new THREE.Mesh(engGeo, chromeMat);
    eng.position.set(0, 0.18, 0.02);
    modelGroup.add(eng);

    const pipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.14, 0.22, -0.18),
      new THREE.Vector3(0.20, 0.36, 0.14),
      new THREE.Vector3(0.16, 0.48, 0.76),
    ]);
    const pipeGeo = new THREE.TubeGeometry(pipeCurve, 16, 0.042, 8, false);
    ownedGeos.push(pipeGeo);
    modelGroup.add(new THREE.Mesh(pipeGeo, chromeMat));

    const barGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.84, 8);
    barGeo.rotateZ(Math.PI * 0.5);
    ownedGeos.push(barGeo);
    const bar = new THREE.Mesh(barGeo, trimMat);
    bar.position.set(0, 0.86, -0.58);
    modelGroup.add(bar);

    const frontFenderGeo = new THREE.BoxGeometry(0.18, 0.05, 0.58);
    ownedGeos.push(frontFenderGeo);
    const frontFender = new THREE.Mesh(frontFenderGeo, bodyPaintMat);
    frontFender.position.set(0, 0.56, -0.82);
    frontFender.rotation.x = 0.24;
    modelGroup.add(frontFender);

    const forkUpperGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.52, 8);
    const forkLowerGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.56, 8);
    ownedGeos.push(forkUpperGeo, forkLowerGeo);
    const forkPivot = new THREE.Group();
    forkPivot.position.set(0, 0.80, -0.58);
    forkPivot.rotation.x = -0.38;
    modelGroup.add(forkPivot);
    frontForkLower = new THREE.Group();
    forkPivot.add(frontForkLower);
    for (const sx of [-0.11, 0.11]) {
      const fu = new THREE.Mesh(forkUpperGeo, chromeMat);
      fu.position.set(sx, -0.22, 0);
      forkPivot.add(fu);
      const fl = new THREE.Mesh(forkLowerGeo, trimMat);
      fl.position.set(sx, -0.56, 0);
      frontForkLower.add(fl);
    }

    rearSwingArm = new THREE.Group();
    rearSwingArm.position.set(0, 0.12, 0.24);
    const swingGeo = new THREE.BoxGeometry(0.24, 0.07, 0.68);
    swingGeo.translate(0, 0, 0.34);
    ownedGeos.push(swingGeo);
    rearSwingArm.add(new THREE.Mesh(swingGeo, chromeMat));
    modelGroup.add(rearSwingArm);

    const hlGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.07, 12);
    hlGeo.rotateX(Math.PI * 0.5);
    ownedGeos.push(hlGeo);
    const hl = new THREE.Mesh(hlGeo, lampLensMat);
    hl.position.set(0, 0.72, -0.68);
    modelGroup.add(hl);

    addPlateMesh(modelGroup, spec, [0, 0.48, 0.94], 0, ownedGeos, ownedMats, ownedTex);

    riderRig = createPhotorealRiderRig({
      style: 'outlaw',
      suitColor: 0x161c24,
      accentColor: 0x10b981,
      helmetColor: 0xf1f5f9,
      number: '07',
    });
    riderRig.group.position.set(0, 0.52, 0.16);
    modelGroup.add(riderRig.group);
    riderRig.setPose({ lean: 0, tuck: 0.22, steer: 0 });
  } else if (spec.id === 'monster-6x6') {
    const lowerBodyGeo = new THREE.BoxGeometry(1.76, 0.64, 4.68);
    const bedLinerGeo = new THREE.BoxGeometry(1.56, 0.10, 1.72);
    const bedSideGeo = new THREE.BoxGeometry(0.12, 0.42, 1.82);
    const hoodCapGeo = new THREE.BoxGeometry(1.54, 0.12, 1.28);
    ownedGeos.push(lowerBodyGeo, bedLinerGeo, bedSideGeo, hoodCapGeo);

    const lowerBody = new THREE.Mesh(lowerBodyGeo, bodyPaintMat);
    lowerBody.position.set(0, 0.44, 0);
    registerCast(lowerBody);
    const bedLiner = new THREE.Mesh(bedLinerGeo, interiorMat);
    bedLiner.position.set(0, 0.78, 1.44);
    const hoodCap = new THREE.Mesh(hoodCapGeo, bodyPaintMat);
    hoodCap.position.set(0, 0.80, -1.62);
    modelGroup.add(lowerBody, bedLiner, hoodCap);

    for (const side of [-1, 1]) {
      const bSide = new THREE.Mesh(bedSideGeo, bodyPaintMat);
      bSide.position.set(side * 0.82, 0.92, 1.44);
      modelGroup.add(bSide);
    }

    addFramedGreenhouseCabin(modelGroup, {
      width: 1.66,
      frontZ: -0.96,
      rearZ: 0.52,
      sillY: 0.78,
      roofY: 1.48,
      frameMat: bodyPaintMat,
      glassMat,
      roofMat: bodyPaintMat,
      ownedGeos,
      registerCast,
    });

    const dashGeo = new THREE.BoxGeometry(1.42, 0.26, 0.36);
    const seatGeo = new THREE.BoxGeometry(0.48, 0.52, 0.14);
    ownedGeos.push(dashGeo, seatGeo);
    const dash = new THREE.Mesh(dashGeo, interiorMat);
    dash.position.set(0, 0.86, -0.74);
    modelGroup.add(dash);
    for (const sx of [-0.36, 0.36]) {
      const sb = new THREE.Mesh(seatGeo, leatherMat);
      sb.position.set(sx, 1.02, 0.24);
      modelGroup.add(sb);
    }

    const lightbarGeo = new THREE.BoxGeometry(1.40, 0.09, 0.14);
    ownedGeos.push(lightbarGeo);
    const lightbar = new THREE.Mesh(lightbarGeo, trimMat);
    lightbar.position.set(0, 1.56, -0.66);
    modelGroup.add(lightbar);

    for (let i = -1.5; i <= 1.5; i += 1) {
      const podGeo = new THREE.BoxGeometry(0.24, 0.07, 0.06);
      ownedGeos.push(podGeo);
      const pod = new THREE.Mesh(podGeo, lampLensMat);
      pod.position.set(i * 0.34, 1.56, -0.74);
      modelGroup.add(pod);
    }

    const rackGeo = new THREE.TorusGeometry(0.68, 0.044, 8, 14, Math.PI);
    const bumperGeo = new THREE.BoxGeometry(1.94, 0.22, 0.28);
    const archGeo = createFenderArchGeo(0.58, 0.26, 0.055);
    const frameRailGeo = new THREE.BoxGeometry(1.32, 0.16, 4.18);
    ownedGeos.push(rackGeo, bumperGeo, archGeo, frameRailGeo);

    const rack = new THREE.Mesh(rackGeo, chromeMat);
    rack.position.set(0, 0.84, 0.68);
    const bumper = new THREE.Mesh(bumperGeo, chromeMat);
    bumper.position.set(0, 0.16, -2.42);
    const frameRail = new THREE.Mesh(frameRailGeo, trimMat);
    frameRail.position.set(0, 0.04, 0);
    modelGroup.add(rack, bumper, frameRail);

    for (const side of [-1, 1]) {
      for (const zPos of [-halfWB, 0.32, halfWB]) {
        const arch = new THREE.Mesh(archGeo, trimMat);
        arch.position.set(side * 0.90, -0.02, zPos);
        modelGroup.add(arch);
      }
    }

    for (const sx of [-0.66, 0.66]) {
      const hlGeo = new THREE.BoxGeometry(0.32, 0.18, 0.08);
      ownedGeos.push(hlGeo);
      const hl = new THREE.Mesh(hlGeo, lampLensMat);
      hl.position.set(sx, 0.54, -2.36);
      modelGroup.add(hl);

      const tlGeo = new THREE.BoxGeometry(0.18, 0.28, 0.06);
      ownedGeos.push(tlGeo);
      const tl = new THREE.Mesh(tlGeo, tailLightMat);
      tl.position.set(sx * 1.15, 0.54, 2.38);
      modelGroup.add(tl);
    }

    addPlateMesh(modelGroup, spec, [0, 0.28, 2.40], 0, ownedGeos, ownedMats, ownedTex);

    driverRig = createSculptedDriverRig({
      suitColor: 0x0f172a,
      accentColor: 0x38bdf8,
      capColor: 0x1d68c4,
      openCap: true,
      scale: 1.05,
    });
    driverRig.group.position.set(0.36, 0.72, -0.10);
    modelGroup.add(driverRig.group);
  } else {
    const lowerHullGeo = new THREE.BoxGeometry(1.66, 0.64, 3.84);
    const frontHoodGeo = new THREE.BoxGeometry(1.52, 0.16, 1.06);
    const rearCargoGeo = new THREE.BoxGeometry(1.54, 0.44, 0.96);
    const skidPlateGeo = new THREE.BoxGeometry(1.36, 0.28, 0.26);
    ownedGeos.push(lowerHullGeo, frontHoodGeo, rearCargoGeo, skidPlateGeo);

    const lowerHull = new THREE.Mesh(lowerHullGeo, bodyPaintMat);
    lowerHull.position.set(0, 0.46, 0.02);
    registerCast(lowerHull);
    const frontHood = new THREE.Mesh(frontHoodGeo, bodyPaintMat);
    frontHood.position.set(0, 0.80, -1.36);
    frontHood.rotation.x = -0.08;
    const rearCargo = new THREE.Mesh(rearCargoGeo, trimMat);
    rearCargo.position.set(0, 0.96, 1.38);
    const skidPlate = new THREE.Mesh(skidPlateGeo, chromeMat);
    skidPlate.position.set(0, 0.16, -1.96);
    skidPlate.rotation.x = 0.42;
    modelGroup.add(lowerHull, frontHood, rearCargo, skidPlate);

    const accentStripeGeo = new THREE.BoxGeometry(1.70, 0.11, 3.74);
    ownedGeos.push(accentStripeGeo);
    const accentStripe = new THREE.Mesh(accentStripeGeo, accentTrimMat);
    accentStripe.position.set(0, 0.54, 0.02);
    modelGroup.add(accentStripe);

    addFramedGreenhouseCabin(modelGroup, {
      width: 1.58,
      frontZ: -0.84,
      rearZ: 0.92,
      sillY: 0.78,
      roofY: 1.44,
      frameMat: bodyPaintMat,
      glassMat,
      roofMat: trimMat,
      ownedGeos,
      registerCast,
    });

    const dashGeo = new THREE.BoxGeometry(1.38, 0.26, 0.34);
    const seatGeo = new THREE.BoxGeometry(0.46, 0.52, 0.14);
    ownedGeos.push(dashGeo, seatGeo);
    const dash = new THREE.Mesh(dashGeo, interiorMat);
    dash.position.set(0, 0.86, -0.62);
    modelGroup.add(dash);
    for (const sx of [-0.34, 0.34]) {
      const sb = new THREE.Mesh(seatGeo, leatherMat);
      sb.position.set(sx, 1.00, 0.26);
      modelGroup.add(sb);
    }

    const rackBaseGeo = new THREE.BoxGeometry(1.36, 0.08, 1.46);
    const jerryCanGeo = new THREE.BoxGeometry(0.32, 0.26, 0.46);
    const archGeo = createFenderArchGeo(0.58, 0.28, 0.06);
    const expRailGeo = new THREE.BoxGeometry(1.32, 0.16, 3.44);
    ownedGeos.push(rackBaseGeo, jerryCanGeo, archGeo, expRailGeo);

    const rackBase = new THREE.Mesh(rackBaseGeo, trimMat);
    rackBase.position.set(0, 1.50, 0.14);
    const roofCan = new THREE.Mesh(jerryCanGeo, accentTrimMat);
    roofCan.position.set(-0.36, 1.64, 0.46);
    const expRail = new THREE.Mesh(expRailGeo, trimMat);
    expRail.position.set(0, 0.06, 0);
    modelGroup.add(rackBase, roofCan, expRail);

    for (const side of [-1, 1]) {
      for (const zPos of [-halfWB, halfWB]) {
        const arch = new THREE.Mesh(archGeo, trimMat);
        arch.position.set(side * 0.86, 0.0, zPos);
        modelGroup.add(arch);
      }
    }

    for (const sx of [-0.58, 0.58]) {
      const fogGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.09, 14);
      fogGeo.rotateX(Math.PI * 0.5);
      ownedGeos.push(fogGeo);
      const fog = new THREE.Mesh(fogGeo, lampLensMat);
      fog.position.set(sx, 0.46, -1.94);
      modelGroup.add(fog);

      const tlGeo = new THREE.BoxGeometry(0.16, 0.26, 0.06);
      ownedGeos.push(tlGeo);
      const tl = new THREE.Mesh(tlGeo, tailLightMat);
      tl.position.set(sx * 1.12, 0.48, 1.96);
      modelGroup.add(tl);
    }

    addPlateMesh(modelGroup, spec, [0, 0.26, 1.98], 0, ownedGeos, ownedMats, ownedTex);

    driverRig = createSculptedDriverRig({
      suitColor: 0x1e293b,
      accentColor: 0xea6a24,
      capColor: 0xea6a24,
      openCap: false,
      scale: 1.04,
    });
    driverRig.group.position.set(0.32, 0.72, -0.02);
    modelGroup.add(driverRig.group);
  }

  const boostFlameGeo = new THREE.ConeGeometry(0.14, 0.85, 10, 1, true);
  boostFlameGeo.rotateX(Math.PI * 0.5);
  boostFlameGeo.translate(0, 0, 0.42);
  ownedGeos.push(boostFlameGeo);
  const boostFlameMat = new THREE.MeshBasicMaterial({
    color: 0xffaa33,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  ownedMats.push(boostFlameMat);
  const boostFlame = new THREE.Mesh(boostFlameGeo, boostFlameMat);
  boostFlame.position.set(spec.id === 'dirt-moto' ? 0.16 : -0.52, spec.id === 'dirt-moto' ? 0.46 : 0.06, halfWB + 0.68);
  boostFlame.visible = false;
  modelGroup.add(boostFlame);

  const wheelSlots = [];
  if (spec.id === 'dirt-moto') {
    const positions = [
      { axle: 'front', x: 0, z: -halfWB, side: 'right' },
      { axle: 'rear', x: 0, z: halfWB, side: 'right' },
    ];
    for (let i = 0; i < positions.length; i += 1) {
      const p = positions[i];
      const w = createDetailedWheelAssembly({
        radius: spec.wheelRadius,
        width: spec.wheelWidth,
        spokes: spec.spokes,
        tireStyle: 'knobby',
        rimColor: spec.rimColor,
        caliperColor: spec.caliperColor,
        side: p.side,
      });
      w.wheelGroup.position.set(p.x, spec.mountY - spec.restLen, p.z);
      w.rimMesh.castShadow = false;
      registerCast(w.tireMesh);
      modelGroup.add(w.wheelGroup);
      ownedWheels.push(w);
      wheelSlots.push({ wheel: w, strut: null, axle: p.axle, baseX: p.x, baseZ: p.z });
    }
  } else {
    const zList =
      spec.id === 'monster-6x6'
        ? [
            { axle: 'front', z: -halfWB },
            { axle: 'mid', z: 0.32 },
            { axle: 'rear', z: halfWB },
          ]
        : [
            { axle: 'front', z: -halfWB },
            { axle: 'rear', z: halfWB },
          ];
    for (let zi = 0; zi < zList.length; zi += 1) {
      const ax = zList[zi];
      for (const sideSign of [-1, 1]) {
        const xPos = sideSign * halfTrack;
        const w = createDetailedWheelAssembly({
          radius: spec.wheelRadius,
          width: spec.wheelWidth,
          spokes: spec.spokes,
          tireStyle: 'knobby',
          rimColor: spec.rimColor,
          caliperColor: spec.caliperColor,
          side: sideSign < 0 ? 'left' : 'right',
        });
        w.wheelGroup.position.set(xPos, spec.mountY - spec.restLen, ax.z);
        w.rimMesh.castShadow = false;
        if (sideSign > 0 || spec.id !== 'monster-6x6') {
          registerCast(w.tireMesh);
        } else {
          w.tireMesh.castShadow = false;
        }
        modelGroup.add(w.wheelGroup);
        ownedWheels.push(w);

        const strut = createSuspensionStrutUnit({
          springColor: spec.springColor,
          restLen: spec.restLen,
          side: sideSign,
          trackHalf: halfTrack,
          chromeMat,
          trimMat,
          sharedSpringGeo,
        });
        strut.group.position.set(xPos * 0.84, spec.mountY + 0.04, ax.z);
        modelGroup.add(strut.group);
        ownedStruts.push(strut);

        wheelSlots.push({ wheel: w, strut, axle: ax.axle, baseX: xPos, baseZ: ax.z });
      }
    }
  }

  let baseBeamIntensity = 0.09;
  const headlightRig = createVolumetricHeadlightRig({
    single: spec.id === 'dirt-moto',
    offsetX: spec.id === 'dirt-moto' ? 0 : halfTrack * 0.58,
    height: spec.id === 'dirt-moto' ? 0.72 : 0.44,
    z: -(halfWB + 0.66),
    length: 6.4,
    coreLength: 4.2,
    spillLength: 5.8,
    nearRadius: 0.11,
    farRadius: 1.05,
    coreNearRadius: 0.07,
    coreFarRadius: 0.52,
    spillNearWidth: 0.42,
    spillFarWidth: 2.1,
    color: spec.headlightColor,
    coreColor: 0xfff8e6,
    spillColor: spec.headlightColor,
    intensity: baseBeamIntensity,
  });
  modelGroup.add(headlightRig.group);

  const contactAo = createGroundedContactAo({
    motorcycle: spec.id === 'dirt-moto',
    wheels: spec.id === 'dirt-moto' ? 2 : 4,
    width: spec.id === 'dirt-moto' ? 0.9 : spec.trackWidth + 0.62,
    length: spec.wheelBase + 1.55,
    wheelBase: spec.wheelBase,
    trackWidth: Math.max(0.5, spec.trackWidth),
    opacity: 0.88,
    tireOpacity: 0.92,
    groundOffset: 0.04,
  });
  const contactAoAnchor = new THREE.Group();
  contactAoAnchor.name = `climber-ao-${spec.id}`;
  contactAo.group.rotation.y = -Math.PI * 0.5;
  contactAoAnchor.add(contactAo.group);

  function setPose(simState) {
    worldGroup.position.set(simState.x, simState.y, 0);
    worldGroup.rotation.set(0, 0, simState.theta);

    for (let i = 0; i < wheelSlots.length; i += 1) {
      const ws = wheelSlots[i];
      const comp =
        ws.axle === 'front'
          ? simState.compF
          : ws.axle === 'mid'
            ? simState.compM
            : simState.compR;
      const spin =
        ws.axle === 'front'
          ? simState.wheelSpinF
          : ws.axle === 'mid'
            ? simState.wheelSpinM
            : simState.wheelSpinR;

      ws.wheel.wheelGroup.position.y = spec.mountY - spec.restLen + comp;
      ws.wheel.setSpin(-spin);
      if (ws.strut) {
        ws.strut.setCompression(comp);
      }
    }

    if (frontForkLower) {
      frontForkLower.position.y = simState.compF * 0.85;
    }
    if (rearSwingArm) {
      rearSwingArm.rotation.x = -simState.compR * 0.65;
    }
    if (steeringWheelMesh) {
      steeringWheelMesh.rotation.z = Math.sin(simState.x * 0.35) * 0.16;
    }
    if (driverRig) {
      driverRig.setMotion(simState.driverBobY, simState.driverLeanX, 0);
    }
    if (riderRig) {
      const tuck = simState.grounded ? Math.min(0.45, Math.abs(simState.vx) * 0.015) : 0.52;
      riderRig.setPose({
        lean: simState.driverLeanX * 0.35,
        tuck,
        steer: 0,
      });
    }

    if (simState.boostActive) {
      boostFlame.visible = true;
      const flicker = 0.82 + Math.sin(performance.now() * 0.055) * 0.28;
      boostFlame.scale.set(0.95, 0.95, flicker);
    } else {
      boostFlame.visible = false;
    }

    contactAoAnchor.position.set(simState.x, simState.groundY + 0.04, 0);
    contactAoAnchor.rotation.set(0, 0, simState.groundSlope);
    const clearance = Math.max(0, simState.y - simState.groundY - 0.85);
    const fade = Math.max(0.14, 1 - clearance * 0.22);
    contactAo.chassisDecal.material.opacity = 0.86 * fade;
    const sc = 1 + Math.min(0.55, clearance * 0.12);
    contactAo.chassisDecal.scale.set(sc, 1, sc);
    for (let i = 0; i < contactAo.tireDecals.length; i += 1) {
      contactAo.tireDecals[i].material.opacity = 0.90 * fade;
    }
  }

  function setNormalsEnabled(on) {
    const scale = on ? 1.0 : 0.0;
    for (let i = 0; i < ownedWheels.length; i += 1) {
      if (ownedWheels[i].tireMesh?.material?.normalScale) {
        ownedWheels[i].tireMesh.material.normalScale.set(scale, scale);
      }
    }
  }

  function setRoughnessEnabled(on) {
    bodyPaintMat.clearcoat = on ? 0.82 : 0.0;
    bodyPaintMat.roughness = on ? 0.26 : 0.58;
    chromeMat.roughness = on ? 0.18 : 0.52;
    trimMat.roughness = on ? 0.86 : 0.52;
  }

  function countShadowCasters() {
    let count = 0;
    worldGroup.traverse((obj) => {
      if (obj && obj.isMesh && obj.castShadow) count += 1;
    });
    return count;
  }

  function setShadowsEnabled(on) {
    const enabled = Boolean(on);
    for (let i = 0; i < shadowCasters.length; i += 1) {
      shadowCasters[i].castShadow = enabled;
    }
    if (driverRig) {
      driverRig.group.traverse((obj) => {
        if (obj && obj.isMesh && (obj === driverRig.torsoPivot.children[0] || obj === driverRig.headPivot.children[1])) {
          obj.castShadow = enabled;
        }
      });
    }
    if (riderRig) {
      riderRig.group.traverse((obj) => {
        if (obj && obj.isMesh && (obj.name === 'rider-helmet' || obj.parent === riderRig.torsoGroup)) {
          obj.castShadow = enabled;
        }
      });
    }
    contactAo.setVisible(enabled);
  }

  function setVolumetricEnabled(on, intensityOverride = null) {
    if (Number.isFinite(intensityOverride)) {
      baseBeamIntensity = intensityOverride;
    }
    headlightRig.setIntensity(on ? baseBeamIntensity : 0.0);
  }

  function getRealismStats() {
    return {
      normalMaps: ownedWheels.length + 2,
      roughnessMaps: ownedWheels.length + 2,
      volumetricBeams: headlightRig.beamCount,
      shadowCasterCount: countShadowCasters(),
    };
  }

  function dispose() {
    if (worldGroup.parent) worldGroup.parent.remove(worldGroup);
    if (contactAoAnchor.parent) contactAoAnchor.parent.remove(contactAoAnchor);
    headlightRig.dispose();
    contactAo.dispose();
    if (driverRig) driverRig.dispose();
    if (riderRig) riderRig.dispose();
    for (let i = 0; i < ownedWheels.length; i += 1) ownedWheels[i].dispose();
    for (let i = 0; i < ownedStruts.length; i += 1) ownedStruts[i].dispose();
    for (let i = 0; i < ownedGeos.length; i += 1) ownedGeos[i].dispose();
    for (let i = 0; i < ownedMats.length; i += 1) ownedMats[i].dispose();
    for (let i = 0; i < ownedTex.length; i += 1) ownedTex[i].dispose();
  }

  return {
    id: spec.id,
    spec,
    group: worldGroup,
    contactAoAnchor,
    contactAo,
    headlightRig,
    get shadowCasterCount() {
      return countShadowCasters();
    },
    setPose,
    setNormalsEnabled,
    setRoughnessEnabled,
    setShadowsEnabled,
    setVolumetricEnabled,
    getRealismStats,
    dispose,
  };
}
