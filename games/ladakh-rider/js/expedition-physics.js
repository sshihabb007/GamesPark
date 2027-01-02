import {
  THREE,
  createPhysicalAutoMaterial,
  createGroundedContactAo,
} from '../../../js/three-realism-suite.js';
import {
  BIKES,
  BIKE_BY_ID,
  createMotorcycleRig,
} from './bikes.js';
import {
  ASPHALT_HALF_WIDTH,
  SHOULDER_HALF_WIDTH,
  SECTORS,
  SECTOR_BY_ID,
  LANDMARKS,
} from './ladakh-route.js';

const HAS_DOM = typeof document !== 'undefined' && typeof document.createElement === 'function';
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mergeTrafficGeos(geos) {
  let totalVerts = 0;
  let totalIdx = 0;
  const list = [];
  for (let i = 0; i < geos.length; i += 1) {
    const g = geos[i];
    if (!g || !g.attributes || !g.attributes.position) continue;
    if (!g.attributes.normal) g.computeVertexNormals();
    const vCount = g.attributes.position.count;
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
    g.dispose();
  }
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return out;
}

function createTruckTailboardTexture(accentColor = '#dc2626') {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([240, 170, 30, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = accentColor;
  ctx.fillRect(14, 14, 484, 228);

  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 8;
  ctx.strokeRect(22, 22, 468, 212);

  ctx.fillStyle = '#10b981';
  ctx.fillRect(34, 34, 444, 54);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ALL INDIA PERMIT · HP 58', 256, 62);

  ctx.fillStyle = '#fef08a';
  ctx.font = '900 58px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('HORN OK PLEASE', 256, 142);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 24px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('KEEP DISTANCE · MHS LADAKH EXPRESS', 256, 204);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

let sharedTailboardTex = null;
function getTailboardTexture() {
  if (!sharedTailboardTex) {
    sharedTailboardTex = createTruckTailboardTexture('#b91c1c');
  }
  return sharedTailboardTex;
}

function buildBeveledCabGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-1.85, 0.0);
  s.lineTo(-1.85, 0.92);
  s.quadraticCurveTo(-1.85, 1.10, -1.62, 1.14);
  s.lineTo(-1.12, 1.24);
  s.lineTo(-0.88, 1.98);
  s.quadraticCurveTo(-0.80, 2.18, -0.52, 2.18);
  s.lineTo(0.85, 2.18);
  s.quadraticCurveTo(1.02, 2.18, 1.02, 1.98);
  s.lineTo(1.02, 0.0);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 2.12,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -1.06);
  geo.rotateY(-Math.PI * 0.5);
  geo.translate(0, 0.72, -2.35);
  geo.computeVertexNormals();
  return geo;
}

function buildIndianMountainTruckRig(cabHex = 0xd97706, cargoHex = 0x991b1b) {
  const root = new THREE.Group();
  root.name = 'indian-mountain-truck';
  const geos = [];
  const mats = [];

  const cabMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: cabHex,
    metalness: 0.44,
    roughness: 0.26,
    clearcoat: 0.92,
    clearcoatRoughness: 0.10,
  });
  const cargoMat = new THREE.MeshStandardMaterial({
    color: cargoHex,
    roughness: 0.74,
    metalness: 0.08,
  });
  const trimWoodMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.58,
    metalness: 0.14,
  });
  const chromeMat = createPhysicalAutoMaterial({
    kind: 'chrome',
    color: 0xcbd5e1,
    metalness: 0.86,
    roughness: 0.22,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x161a20,
    roughness: 0.92,
    metalness: 0.08,
  });
  const glassMat = createPhysicalAutoMaterial({
    kind: 'glass',
    color: 0x0f2233,
    opacity: 0.56,
    roughness: 0.04,
    ior: 1.52,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: 0xffd27a,
    emissiveIntensity: 1.9,
  });
  const tailLampMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 1.65,
  });
  const tailBoardMat = new THREE.MeshStandardMaterial({
    map: getTailboardTexture(),
    roughness: 0.52,
  });
  mats.push(cabMat, cargoMat, trimWoodMat, chromeMat, darkMat, glassMat, lampMat, tailLampMat, tailBoardMat);

  const cabParts = [];
  cabParts.push(buildBeveledCabGeometry());
  const crown = new THREE.BoxGeometry(2.30, 0.36, 0.56);
  crown.translate(0, 3.04, -2.92);
  cabParts.push(crown);
  for (const sx of [-1.10, 1.10]) {
    const fender = new THREE.CylinderGeometry(0.62, 0.62, 0.24, 14, 1, false, 0, Math.PI);
    fender.rotateZ(Math.PI * 0.5);
    fender.translate(sx, 0.66, -2.85);
    cabParts.push(fender);
  }
  const cabGeo = mergeTrafficGeos(cabParts);
  geos.push(cabGeo);
  const cabMesh = new THREE.Mesh(cabGeo, cabMat);
  root.add(cabMesh);

  const cargoParts = [];
  const cargoBox = new THREE.BoxGeometry(2.34, 2.18, 4.72);
  cargoBox.translate(0, 2.02, 1.18);
  cargoParts.push(cargoBox);
  const tarpTop = new THREE.CylinderGeometry(1.14, 1.18, 4.70, 12, 1, false, 0, Math.PI);
  tarpTop.rotateZ(Math.PI * 0.5);
  tarpTop.rotateY(Math.PI * 0.5);
  tarpTop.scale(1.0, 0.38, 1.0);
  tarpTop.translate(0, 3.10, 1.18);
  cargoParts.push(tarpTop);
  const cargoGeo = mergeTrafficGeos(cargoParts);
  geos.push(cargoGeo);
  const cargoMesh = new THREE.Mesh(cargoGeo, cargoMat);
  root.add(cargoMesh);

  const ribParts = [];
  for (let rz = -1.0; rz <= 3.3; rz += 0.86) {
    for (const sx of [-1.20, 1.20]) {
      const rib = new THREE.BoxGeometry(0.08, 2.16, 0.12);
      rib.translate(sx, 2.02, rz);
      ribParts.push(rib);
    }
  }
  for (const ry of [1.18, 2.02, 2.92]) {
    for (const sx of [-1.20, 1.20]) {
      const rail = new THREE.BoxGeometry(0.07, 0.12, 4.78);
      rail.translate(sx, ry, 1.18);
      ribParts.push(rail);
    }
  }
  const rearBumperBar = new THREE.BoxGeometry(2.36, 0.24, 0.18);
  rearBumperBar.translate(0, 0.62, 3.60);
  ribParts.push(rearBumperBar);
  const ribGeo = mergeTrafficGeos(ribParts);
  geos.push(ribGeo);
  root.add(new THREE.Mesh(ribGeo, trimWoodMat));

  const darkParts = [];
  const chromeParts = [];
  const frontBumper = new THREE.BoxGeometry(2.38, 0.32, 0.26);
  frontBumper.translate(0, 0.58, -4.30);
  chromeParts.push(frontBumper);
  for (let g = 0; g < 4; g += 1) {
    const slat = new THREE.BoxGeometry(1.42, 0.06, 0.08);
    slat.translate(0, 1.04 + g * 0.14, -4.24);
    chromeParts.push(slat);
  }
  for (const sx of [-1.26, 1.26]) {
    const mirrorArm = new THREE.BoxGeometry(0.28, 0.04, 0.04);
    mirrorArm.translate(sx, 2.28, -3.12);
    chromeParts.push(mirrorArm);
    const mirrorHead = new THREE.BoxGeometry(0.08, 0.36, 0.16);
    mirrorHead.translate(sx + Math.sign(sx) * 0.10, 2.20, -3.12);
    darkParts.push(mirrorHead);
  }
  const chassisRail = new THREE.BoxGeometry(1.48, 0.34, 7.1);
  chassisRail.translate(0, 0.72, -0.2);
  darkParts.push(chassisRail);
  for (const sx of [-0.92, 0.92]) {
    const mudflap = new THREE.BoxGeometry(0.46, 0.44, 0.04);
    mudflap.translate(sx, 0.36, 3.50);
    darkParts.push(mudflap);
  }

  const wheelPositions = [
    [-1.10, 0.50, -2.85],
    [1.10, 0.50, -2.85],
    [-1.12, 0.50, 1.32],
    [1.12, 0.50, 1.32],
    [-1.12, 0.50, 2.52],
    [1.12, 0.50, 2.52],
  ];
  for (let i = 0; i < wheelPositions.length; i += 1) {
    const [wx, wy, wz] = wheelPositions[i];
    const side = Math.sign(wx);
    const tire = new THREE.CylinderGeometry(0.50, 0.50, 0.38, 16);
    tire.rotateZ(Math.PI * 0.5);
    tire.translate(wx, wy, wz);
    darkParts.push(tire);

    const rim = new THREE.CylinderGeometry(0.30, 0.30, 0.40, 14);
    rim.rotateZ(Math.PI * 0.5);
    rim.translate(wx + side * 0.01, wy, wz);
    chromeParts.push(rim);

    const hub = new THREE.CylinderGeometry(0.13, 0.14, 0.44, 10);
    hub.rotateZ(Math.PI * 0.5);
    hub.translate(wx + side * 0.02, wy, wz);
    darkParts.push(hub);
  }

  const darkGeo = mergeTrafficGeos(darkParts);
  const chromeGeo = mergeTrafficGeos(chromeParts);
  geos.push(darkGeo, chromeGeo);
  root.add(new THREE.Mesh(darkGeo, darkMat), new THREE.Mesh(chromeGeo, chromeMat));

  const glassParts = [];
  const frontGlass = new THREE.BoxGeometry(1.94, 0.72, 0.06);
  frontGlass.rotateX(0.24);
  frontGlass.translate(0, 2.28, -3.38);
  glassParts.push(frontGlass);
  const sideGlass = new THREE.BoxGeometry(2.26, 0.64, 1.24);
  sideGlass.translate(0, 2.26, -2.32);
  glassParts.push(sideGlass);
  const glassGeo = mergeTrafficGeos(glassParts);
  geos.push(glassGeo);
  root.add(new THREE.Mesh(glassGeo, glassMat));

  const tailGeo = new THREE.PlaneGeometry(2.22, 1.14);
  geos.push(tailGeo);
  const tailBoard = new THREE.Mesh(tailGeo, tailBoardMat);
  tailBoard.position.set(0, 1.66, 3.57);
  root.add(tailBoard);

  const lampGeo = new THREE.CircleGeometry(0.14, 10);
  geos.push(lampGeo);
  for (const sx of [-0.76, 0.76]) {
    const lamp = new THREE.Mesh(lampGeo, lampMat);
    lamp.position.set(sx, 1.06, -4.27);
    lamp.rotation.y = Math.PI;
    root.add(lamp);

    const tLamp = new THREE.Mesh(lampGeo, tailLampMat);
    tLamp.position.set(sx, 0.88, 3.58);
    root.add(tLamp);
  }

  const contactAo = createGroundedContactAo({
    wheels: 4,
    width: 2.75,
    length: 7.7,
    wheelBase: 4.8,
    trackWidth: 2.15,
    opacity: 0.78,
  });
  root.add(contactAo.group);

  return {
    root,
    kind: 'truck',
    halfWidth: 1.25,
    halfLength: 3.9,
    shadowMeshes: [cabMesh, cargoMesh],
    contactAo,
    setShadows(on) {
      cabMesh.castShadow = on;
      cargoMesh.castShadow = on;
    },
    setContactAo(on) {
      contactAo.setVisible(on);
    },
    dispose() {
      if (root.parent) root.parent.remove(root);
      contactAo.dispose();
      for (let i = 0; i < geos.length; i += 1) geos[i].dispose();
      for (let i = 0; i < mats.length; i += 1) mats[i].dispose();
    },
  };
}

function buildMountainSuvRig(bodyHex = 0xe2e8f0) {
  const root = new THREE.Group();
  root.name = 'himalayan-mountain-suv';
  const geos = [];
  const mats = [];

  const bodyMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: bodyHex,
    metalness: 0.48,
    roughness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const glassMat = createPhysicalAutoMaterial({
    kind: 'glass',
    color: 0x102030,
    opacity: 0.54,
    roughness: 0.05,
  });
  const chromeMat = createPhysicalAutoMaterial({
    kind: 'chrome',
    color: 0xcbd5e1,
    metalness: 0.85,
    roughness: 0.22,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x181c22,
    roughness: 0.90,
    metalness: 0.12,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 1.5,
  });
  mats.push(bodyMat, glassMat, chromeMat, darkMat, tailMat);

  const bodyParts = [];
  const lower = new THREE.BoxGeometry(1.88, 0.82, 4.35);
  lower.translate(0, 0.82, 0);
  bodyParts.push(lower);
  const cabin = new THREE.BoxGeometry(1.72, 0.78, 2.55);
  cabin.translate(0, 1.56, 0.35);
  bodyParts.push(cabin);
  const bodyGeo = mergeTrafficGeos(bodyParts);
  geos.push(bodyGeo);
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  root.add(bodyMesh);

  const darkParts = [];
  const rimParts = [];
  const rack = new THREE.BoxGeometry(1.56, 0.16, 2.15);
  rack.translate(0, 2.04, 0.35);
  darkParts.push(rack);
  const bumperF = new THREE.BoxGeometry(1.94, 0.26, 0.22);
  bumperF.translate(0, 0.48, -2.20);
  darkParts.push(bumperF);
  const spare = new THREE.CylinderGeometry(0.38, 0.38, 0.24, 14);
  spare.rotateX(Math.PI * 0.5);
  spare.translate(0, 1.12, 2.26);
  darkParts.push(spare);
  for (const sx of [-0.90, 0.90]) {
    for (const sz of [-1.36, 1.32]) {
      const wh = new THREE.CylinderGeometry(0.41, 0.41, 0.28, 16);
      wh.rotateZ(Math.PI * 0.5);
      wh.translate(sx, 0.41, sz);
      darkParts.push(wh);

      const rim = new THREE.CylinderGeometry(0.24, 0.24, 0.30, 12);
      rim.rotateZ(Math.PI * 0.5);
      rim.translate(sx + Math.sign(sx) * 0.01, 0.41, sz);
      rimParts.push(rim);
    }
  }
  const darkGeo = mergeTrafficGeos(darkParts);
  const rimGeo = mergeTrafficGeos(rimParts);
  geos.push(darkGeo, rimGeo);
  root.add(new THREE.Mesh(darkGeo, darkMat), new THREE.Mesh(rimGeo, chromeMat));

  const glassParts = [];
  const frontG = new THREE.BoxGeometry(1.62, 0.62, 0.08);
  frontG.rotateX(-0.22);
  frontG.translate(0, 1.56, -0.92);
  glassParts.push(frontG);
  const sideG = new THREE.BoxGeometry(1.76, 0.54, 2.22);
  sideG.translate(0, 1.58, 0.36);
  glassParts.push(sideG);
  const glassGeo = mergeTrafficGeos(glassParts);
  geos.push(glassGeo);
  root.add(new THREE.Mesh(glassGeo, glassMat));

  const tailGeo = new THREE.BoxGeometry(1.76, 0.16, 0.06);
  geos.push(tailGeo);
  const tailStrip = new THREE.Mesh(tailGeo, tailMat);
  tailStrip.position.set(0, 0.96, 2.18);
  root.add(tailStrip);

  const contactAo = createGroundedContactAo({
    wheels: 4,
    width: 2.1,
    length: 4.5,
    wheelBase: 2.7,
    trackWidth: 1.75,
    opacity: 0.72,
  });
  root.add(contactAo.group);

  return {
    root,
    kind: 'suv',
    halfWidth: 0.98,
    halfLength: 2.25,
    shadowMeshes: [bodyMesh],
    contactAo,
    setShadows(on) {
      bodyMesh.castShadow = on;
    },
    setContactAo(on) {
      contactAo.setVisible(on);
    },
    dispose() {
      if (root.parent) root.parent.remove(root);
      contactAo.dispose();
      for (let i = 0; i < geos.length; i += 1) geos[i].dispose();
      for (let i = 0; i < mats.length; i += 1) mats[i].dispose();
    },
  };
}

const TRAFFIC_SPAWNS = Object.freeze([
  Object.freeze({ kind: 'truck', s: 255, lat: 2.1, dir: 1, speedKmh: 38, cab: 0xd97706, cargo: 0x991b1b }),
  Object.freeze({ kind: 'suv', s: 560, lat: -2.25, dir: -1, speedKmh: 52, color: 0xe2e8f0 }),
  Object.freeze({ kind: 'rider', s: 980, lat: -2.05, dir: -1, speedKmh: 58, bikeId: 'classic-350' }),
  Object.freeze({ kind: 'truck', s: 1310, lat: 2.15, dir: 1, speedKmh: 34, cab: 0x0284c7, cargo: 0x7c2d12 }),
  Object.freeze({ kind: 'suv', s: 1710, lat: -2.2, dir: -1, speedKmh: 46, color: 0x475569 }),
  Object.freeze({ kind: 'rider', s: 2210, lat: 2.0, dir: 1, speedKmh: 62, bikeId: 'adv-390' }),
  Object.freeze({ kind: 'truck', s: 2580, lat: -2.3, dir: -1, speedKmh: 36, cab: 0x15803d, cargo: 0x92400e }),
  Object.freeze({ kind: 'suv', s: 3290, lat: -2.2, dir: -1, speedKmh: 42, color: 0xcbd5e1 }),
]);

export function createExpeditionSimulation({
  track,
  scene = null,
  tireVfx = null,
  audio = null,
  headless = false,
  onEvent = null,
  onSummit = null,
} = {}) {
  const trackLen = track.length;

  let activeBikeId = BIKES[0].id;
  let activeSectorId = SECTORS[0].id;
  let cameraMode = 'chase';
  let volumetricEnabled = true;
  let shadowsEnabled = true;
  let contactAoEnabled = true;

  let player = null;
  let traffic = [];
  let runTimeMs = 0;
  let simTimeSec = 0;
  let vfxCooldown = 0;
  let skidCooldown = 0;
  let summitAwarded = false;
  const discoveredLandmarks = new Set();

  const _sampleA = {};
  const _sampleB = {};
  const _wheelPts = [
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0, z: 0 },
  ];

  function emitEvent(type, payload = {}) {
    if (typeof onEvent === 'function') onEvent(type, payload);
  }

  function clearEntities() {
    if (player && player.rig) {
      player.rig.dispose();
    }
    player = null;
    for (let i = 0; i < traffic.length; i += 1) {
      if (traffic[i].rig) traffic[i].rig.dispose();
    }
    traffic = [];
  }

  function buildTrafficPool() {
    if (headless || !scene) return;
    for (let i = 0; i < TRAFFIC_SPAWNS.length; i += 1) {
      const cfg = TRAFFIC_SPAWNS[i];
      let rig = null;
      if (cfg.kind === 'truck') {
        rig = buildIndianMountainTruckRig(cfg.cab, cfg.cargo);
      } else if (cfg.kind === 'suv') {
        rig = buildMountainSuvRig(cfg.color);
      } else {
        const bikeRig = createMotorcycleRig(cfg.bikeId || 'classic-350', {
          isPlayer: false,
          includeCockpit: false,
          includeHeadlightBeam: false,
          includeScarf: false,
        });
        rig = {
          root: bikeRig.root,
          kind: 'rider',
          halfWidth: 0.55,
          halfLength: 1.15,
          bikeRig,
          setShadows: (on) => bikeRig.setShadowsEnabled(on),
          setContactAo: (on) => bikeRig.setContactAoVisible(on),
          dispose: () => bikeRig.dispose(),
        };
      }
      scene.add(rig.root);
      rig.setShadows(false);
      rig.setContactAo(contactAoEnabled);

      const sp = track.sampleAt(cfg.s);
      traffic.push({
        id: `traffic-${i}`,
        kind: cfg.kind,
        rig,
        s: track.wrapS(cfg.s),
        baseLat: cfg.lat,
        lat: cfg.lat,
        dir: cfg.dir,
        speedKmh: cfg.speedKmh,
        wheelSpin: 0,
        yieldTimer: 0,
        worldPos: { x: sp.x + sp.rx * cfg.lat, y: sp.y, z: sp.z + sp.rz * cfg.lat },
      });
    }
  }

  function applyRigVisuals() {
    if (!player || !player.rig) return;
    player.rig.setShadowsEnabled(shadowsEnabled);
    player.rig.setContactAoVisible(contactAoEnabled);
    const inTun = track.isInTunnel(player.s);
    const beam = volumetricEnabled ? (inTun ? 1.35 : 0.48) : 0;
    player.rig.setHeadlightIntensity(beam);
    player.rig.setCockpitVisible(cameraMode === 'cockpit');
  }

  function syncPlayerRig(dt = 0.016) {
    if (!player) return;
    track.sampleAt(player.s, _sampleA);
    const bump = track.getSurfaceBump(player.s, player.lateral);
    const wx = _sampleA.x + _sampleA.rx * player.lateral;
    const wy = _sampleA.y + bump;
    const wz = _sampleA.z + _sampleA.rz * player.lateral;
    const visualYaw = _sampleA.yaw - player.slipAngle * 0.65 - player.latVel * 0.022;
    const slopePitch = Math.atan(_sampleA.slope || 0);

    player.worldPos.x = wx;
    player.worldPos.y = wy;
    player.worldPos.z = wz;
    player.yaw = visualYaw;
    player.slopePitch = slopePitch;

    if (!player.rig) return;
    const inTun = track.isInTunnel(player.s);
    const beam = volumetricEnabled ? (inTun ? 1.35 : 0.48) : 0;

    player.rig.updatePose({
      x: wx,
      y: wy,
      z: wz,
      yaw: visualYaw,
      slopePitch,
      leanAngle: player.leanAngle,
      steerAngle: player.steerAngle,
      frontComp: player.frontComp,
      rearComp: player.rearComp,
      chassisHeave: player.suspHeave,
      chassisPitch: player.suspPitch,
      wheelSpin: player.wheelSpin,
      speedKmh: player.speedKmh,
      rpm: player.rpm,
      maxRpm: player.maxRpm,
      throttle: player.throttle,
      brake: player.brake,
      gear: player.gear,
      engineRunning: player.engineRunning,
      ignitionKeyAngle: player.ignitionKeyAngle,
      cruiseOn: player.cruiseControl,
      lowFuel: player.fuelL <= 3.0,
      beamIntensity: beam,
      cockpitMode: cameraMode === 'cockpit',
      timeSec: simTimeSec,
      dt,
    });
  }

  function syncTrafficMeshes(dt = 0.016) {
    if (!traffic.length) return;
    const pS = player ? player.s : 0;
    const distOrder = [];

    for (let i = 0; i < traffic.length; i += 1) {
      const tr = traffic[i];
      if (tr.yieldTimer > 0) {
        tr.yieldTimer = Math.max(0, tr.yieldTimer - dt);
      }
      const targetLat = tr.baseLat + (tr.yieldTimer > 0 ? 0.85 * Math.sign(tr.baseLat || 1) : 0);
      tr.lat += (targetLat - tr.lat) * clamp(dt * 3.0, 0, 1);

      tr.s = track.wrapS(tr.s + tr.dir * (tr.speedKmh / 3.6) * dt);
      track.sampleAt(tr.s, _sampleB);
      const wx = _sampleB.x + _sampleB.rx * tr.lat;
      const wy = _sampleB.y;
      const wz = _sampleB.z + _sampleB.rz * tr.lat;
      const yaw = tr.dir > 0 ? _sampleB.yaw : _sampleB.yaw + Math.PI;
      const slopePitch = Math.atan((_sampleB.slope || 0) * tr.dir);

      tr.worldPos.x = wx;
      tr.worldPos.y = wy;
      tr.worldPos.z = wz;

      if (tr.rig.bikeRig) {
        tr.wheelSpin += ((tr.speedKmh / 3.6) / 0.34) * dt;
        tr.rig.bikeRig.updatePose({
          x: wx,
          y: wy,
          z: wz,
          yaw,
          slopePitch,
          leanAngle: clamp(_sampleB.curvature * 12 * tr.dir, -0.32, 0.32),
          wheelSpin: tr.wheelSpin,
          speedKmh: tr.speedKmh,
          engineRunning: true,
          dt,
        });
      } else {
        tr.rig.root.position.set(wx, wy, wz);
        tr.rig.root.rotation.order = 'YXZ';
        tr.rig.root.rotation.set(slopePitch, yaw, 0);
        if (tr.rig.contactAo) tr.rig.contactAo.updateGrounded(wy, 0, 0, 0);
      }

      const ds = Math.abs(track.signedDeltaS(tr.s, pS));
      distOrder.push({ tr, ds });
    }

    distOrder.sort((a, b) => a.ds - b.ds);
    for (let i = 0; i < distOrder.length; i += 1) {
      const cast = shadowsEnabled && i < 2 && distOrder[i].ds < 85;
      distOrder[i].tr.rig.setShadows(cast);
      distOrder[i].tr.rig.setContactAo(contactAoEnabled);
    }
  }

  function initExpedition({
    bikeId = activeBikeId,
    sectorId = activeSectorId,
    camMode = cameraMode,
    startRunning = false,
  } = {}) {
    if (bikeId && BIKE_BY_ID[bikeId]) activeBikeId = bikeId;
    if (sectorId && SECTOR_BY_ID[sectorId]) activeSectorId = sectorId;
    if (camMode === 'chase' || camMode === 'cockpit') cameraMode = camMode;

    clearEntities();
    if (tireVfx && typeof tireVfx.clear === 'function') tireVfx.clear();

    runTimeMs = 0;
    summitAwarded = false;
    discoveredLandmarks.clear();

    const spec = BIKE_BY_ID[activeBikeId] || BIKES[0];
    const sec = SECTOR_BY_ID[activeSectorId] || SECTORS[0];
    const startS = sec.spawnS;
    const sp = track.sampleAt(startS);

    let rig = null;
    if (!headless && scene) {
      rig = createMotorcycleRig(spec, {
        isPlayer: true,
        includeCockpit: true,
        includeHeadlightBeam: true,
        includeScarf: true,
      });
      scene.add(rig.root);
      if (rig.windScarf) {
        scene.add(rig.windScarf.mesh);
      }
    }

    const initAlt = track.getAltitudeAtS(startS);
    const initTemp = track.getTempAtS(startS);

    player = {
      bikeId: spec.id,
      spec,
      rig,
      s: track.wrapS(startS),
      startS: track.wrapS(startS),
      lateral: 1.85,
      latVel: 0,
      speedMs: 0,
      speedKmh: 0,
      maxSpeedKmh: spec.perf.maxSpeedKmh,
      gear: startRunning ? 1 : 0,
      rpm: startRunning ? spec.perf.idleRpm : 0,
      maxRpm: spec.perf.maxRpm,
      redlineRpm: spec.perf.redlineRpm,
      engineRunning: Boolean(startRunning),
      ignitionState: startRunning ? 'running' : 'off',
      crankTimer: 0,
      autoCrankHold: 0,
      ignitionKeyAngle: startRunning ? 0.85 : 0.0,
      throttle: 0,
      brake: 0,
      steerInput: 0,
      leanAngle: 0,
      steerAngle: 0,
      slipAngle: 0,
      isDrifting: false,
      cruiseControl: false,
      cruiseTargetKmh: 65,
      fuelL: spec.perf.fuelTankL,
      maxFuelL: spec.perf.fuelTankL,
      lowFuel: false,
      lowFuelBeepTimer: 0,
      tyrePsi: 32.0,
      refueling: false,
      nearPump: false,
      nearestPumpName: '',
      nearestPumpDistM: 999,
      inTunnel: track.isInTunnel(startS),
      waterSplash: 0,
      altitudeM: initAlt,
      maxAltitudeM: initAlt,
      tempC: initTemp,
      sector: sec,
      distanceM: 0,
      frontComp: 0,
      frontVel: 0,
      rearComp: 0,
      rearVel: 0,
      suspHeave: 0,
      suspPitch: 0,
      suspRoll: 0,
      wheelCompression: [0, 0],
      wheelSpin: 0,
      surfaceType: 'asphalt',
      worldPos: { x: sp.x + sp.rx * 1.85, y: sp.y, z: sp.z + sp.rz * 1.85 },
      yaw: sp.yaw,
      slopePitch: Math.atan(sp.slope || 0),
    };

    buildTrafficPool();
    applyRigVisuals();
    syncPlayerRig(0.016);
    if (rig) rig.resetScarf();
    syncTrafficMeshes(0.016);

    if (audio && typeof audio.setBikeProfile === 'function') {
      audio.setBikeProfile(spec.id);
      audio.setTunnelMode(player.inTunnel);
      audio.setWaterSplash(0);
    }

    return getSnapshot();
  }

  function swapBikeModel(bikeId) {
    if (!BIKE_BY_ID[bikeId]) return activeBikeId;
    activeBikeId = bikeId;
    if (!player) return activeBikeId;

    const spec = BIKE_BY_ID[bikeId];
    if (player.rig) {
      player.rig.dispose();
      player.rig = null;
    }
    if (!headless && scene) {
      const rig = createMotorcycleRig(spec, {
        isPlayer: true,
        includeCockpit: true,
        includeHeadlightBeam: true,
        includeScarf: true,
      });
      scene.add(rig.root);
      if (rig.windScarf) scene.add(rig.windScarf.mesh);
      player.rig = rig;
    }
    player.bikeId = spec.id;
    player.spec = spec;
    player.maxSpeedKmh = spec.perf.maxSpeedKmh;
    player.maxRpm = spec.perf.maxRpm;
    player.redlineRpm = spec.perf.redlineRpm;
    player.maxFuelL = spec.perf.fuelTankL;
    player.fuelL = Math.min(player.fuelL, player.maxFuelL);

    applyRigVisuals();
    syncPlayerRig(0.016);
    if (player.rig) player.rig.resetScarf();
    if (audio && typeof audio.setBikeProfile === 'function') {
      audio.setBikeProfile(spec.id);
    }
    return activeBikeId;
  }

  function teleportToSector(sectorId, { keepEngineState = true } = {}) {
    const sec = SECTOR_BY_ID[sectorId] || SECTORS[0];
    activeSectorId = sec.id;
    if (!player) {
      initExpedition({ bikeId: activeBikeId, sectorId: sec.id, camMode: cameraMode });
      return getSnapshot();
    }
    player.s = track.wrapS(sec.spawnS);
    player.lateral = 1.85;
    player.latVel = 0;
    player.speedMs = player.engineRunning ? 14 : 0;
    player.speedKmh = player.speedMs * 3.6;
    player.leanAngle = 0;
    player.steerAngle = 0;
    player.slipAngle = 0;
    player.sector = sec;
    player.altitudeM = track.getAltitudeAtS(player.s);
    player.maxAltitudeM = Math.max(player.maxAltitudeM, player.altitudeM);
    player.tempC = track.getTempAtS(player.s);
    player.inTunnel = track.isInTunnel(player.s);
    if (!keepEngineState) {
      player.engineRunning = false;
      player.ignitionState = 'off';
      player.crankTimer = 0;
      player.ignitionKeyAngle = 0;
      player.gear = 0;
      player.rpm = 0;
    }
    applyRigVisuals();
    syncPlayerRig(0.016);
    if (player.rig) player.rig.resetScarf();
    if (audio && typeof audio.setTunnelMode === 'function') {
      audio.setTunnelMode(player.inTunnel);
    }
    return getSnapshot();
  }

  function teleportTo(s) {
    if (!player) return getSnapshot();
    player.s = track.wrapS(Number(s) || 0);
    player.lateral = 1.85;
    player.latVel = 0;
    player.sector = track.getSectorAt(player.s);
    player.altitudeM = track.getAltitudeAtS(player.s);
    player.maxAltitudeM = Math.max(player.maxAltitudeM, player.altitudeM);
    player.tempC = track.getTempAtS(player.s);
    player.inTunnel = track.isInTunnel(player.s);
    applyRigVisuals();
    syncPlayerRig(0.016);
    if (player.rig) player.rig.resetScarf();
    if (audio && typeof audio.setTunnelMode === 'function') {
      audio.setTunnelMode(player.inTunnel);
    }
    return getSnapshot();
  }

  function turnIgnition() {
    if (!player) return false;
    if (player.engineRunning || player.crankTimer > 0) {
      return true;
    }
    player.ignitionState = 'cranking';
    player.crankTimer = 0.65;
    if (audio && typeof audio.playIgnition === 'function') {
      audio.playIgnition(0.72);
    }
    emitEvent('ignition-cranking', { bikeId: player.bikeId });
    return true;
  }

  function toggleCruise(forceVal) {
    if (!player || !player.engineRunning) return false;
    const next = typeof forceVal === 'boolean' ? forceVal : !player.cruiseControl;
    player.cruiseControl = next;
    if (next) {
      player.cruiseTargetKmh = clamp(Math.max(player.speedKmh, 58), 45, 115);
    }
    if (audio && typeof audio.playCruiseChime === 'function') {
      audio.playCruiseChime(next);
    }
    emitEvent('cruise-toggle', { enabled: next, targetKmh: Math.round(player.cruiseTargetKmh) });
    return next;
  }

  function refuelNow() {
    if (!player) return false;
    player.fuelL = player.maxFuelL;
    player.tyrePsi = 32.0;
    player.lowFuel = false;
    if (audio && typeof audio.playRefuel === 'function') {
      audio.playRefuel();
    }
    emitEvent('refuel-complete', { fuelL: player.fuelL, tyrePsi: player.tyrePsi });
    return true;
  }

  function soundHorn() {
    if (audio && typeof audio.playHorn === 'function') {
      audio.playHorn(0.32, 'bike');
    }
    if (!player) return;
    for (let i = 0; i < traffic.length; i += 1) {
      const tr = traffic[i];
      if (tr.kind !== 'truck') continue;
      const ds = track.signedDeltaS(tr.s, player.s);
      if (ds > -15 && ds < 68) {
        tr.yieldTimer = 4.2;
        if (audio && typeof audio.playHorn === 'function') {
          setTimeout(() => audio.playHorn(0.42, 'truck'), 160);
        }
        break;
      }
    }
  }

  function setCameraMode(mode) {
    if (mode !== 'chase' && mode !== 'cockpit') return cameraMode;
    cameraMode = mode;
    if (player && player.rig) {
      player.rig.setCockpitVisible(cameraMode === 'cockpit');
    }
    return cameraMode;
  }

  function setVisualFlags({ volumetric, shadows, contactAo } = {}) {
    if (volumetric !== undefined) volumetricEnabled = Boolean(volumetric);
    if (shadows !== undefined) shadowsEnabled = Boolean(shadows);
    if (contactAo !== undefined) contactAoEnabled = Boolean(contactAo);
    applyRigVisuals();
  }

  function stepShowcase(dt, elapsed) {
    simTimeSec = elapsed;
    if (!player) return getSnapshot();
    const idleBob = Math.sin(elapsed * 2.1) * 0.008;
    player.suspHeave = idleBob;
    player.leanAngle = Math.sin(elapsed * 0.7) * 0.04;
    player.steerAngle = Math.sin(elapsed * 0.55) * 0.08;
    syncPlayerRig(dt);
    syncTrafficMeshes(dt * 0.5);
    return getSnapshot();
  }

  function step(rawDt, input = {}) {
    const dt = clamp(Number(rawDt) || 0.016, 0.001, 0.05);
    simTimeSec += dt;
    runTimeMs += dt * 1000;
    if (!player) return getSnapshot();

    const p = player;
    const perf = p.spec.perf;

    const steerIn = clamp(Number(input.steer) || 0, -1, 1);
    const gasIn = clamp(
      input.throttleAuthority !== undefined
        ? Number(input.throttleAuthority)
        : input.throttle
          ? 1
          : 0,
      0,
      1
    );
    const brakeIn = clamp(
      input.brakeAuthority !== undefined
        ? Number(input.brakeAuthority)
        : input.brake
          ? 1
          : 0,
      0,
      1
    );

    if (input.ignitionPressed) {
      turnIgnition();
    }

    if (!p.engineRunning && p.crankTimer <= 0) {
      if (gasIn > 0.25) {
        p.autoCrankHold += dt;
        if (p.autoCrankHold >= 0.35) {
          p.autoCrankHold = 0;
          turnIgnition();
        }
      } else {
        p.autoCrankHold = Math.max(0, p.autoCrankHold - dt * 2.0);
      }
    }

    if (p.crankTimer > 0) {
      p.crankTimer = Math.max(0, p.crankTimer - dt);
      const frac = 1 - p.crankTimer / 0.65;
      p.ignitionKeyAngle = lerp(0.0, 1.05, clamp(frac * 1.4, 0, 1));
      p.rpm = 520 + Math.sin(frac * Math.PI * 5) * 140;
      if (p.crankTimer <= 0) {
        p.engineRunning = true;
        p.ignitionState = 'running';
        p.ignitionKeyAngle = 0.85;
        p.gear = 1;
        p.rpm = perf.idleRpm + 900;
        emitEvent('engine-started', { bikeId: p.bikeId });
      }
    } else if (p.engineRunning) {
      p.ignitionKeyAngle += (0.85 - p.ignitionKeyAngle) * clamp(dt * 8, 0, 1);
    } else {
      p.ignitionKeyAngle += (0.0 - p.ignitionKeyAngle) * clamp(dt * 8, 0, 1);
      p.rpm = Math.max(0, p.rpm - 2600 * dt);
    }

    if (brakeIn > 0.15 && p.cruiseControl) {
      p.cruiseControl = false;
      if (audio && typeof audio.playCruiseChime === 'function') audio.playCruiseChime(false);
    }

    let effThrottle = 0;
    if (p.engineRunning) {
      if (p.cruiseControl && gasIn < 0.15) {
        const err = p.cruiseTargetKmh - p.speedKmh;
        effThrottle = clamp(0.28 + err * 0.045, 0.0, 0.88);
      } else {
        effThrottle = gasIn;
      }
    }
    p.throttle = effThrottle;
    p.brake = brakeIn;
    p.steerInput = steerIn;

    const sp = track.sampleAt(p.s, _sampleA);
    p.sector = track.getSectorAt(p.s);
    p.altitudeM = track.getAltitudeAtS(p.s);
    if (p.altitudeM > p.maxAltitudeM) p.maxAltitudeM = p.altitudeM;
    p.tempC = track.getTempAtS(p.s);

    const nextTunnel = track.isInTunnel(p.s);
    if (nextTunnel !== p.inTunnel) {
      p.inTunnel = nextTunnel;
      if (audio && typeof audio.setTunnelMode === 'function') {
        audio.setTunnelMode(nextTunnel);
      }
      applyRigVisuals();
    }

    const altNorm = clamp((p.altitudeM - 2052) / 3300, 0, 1);
    const altPowerScale = clamp(1 - altNorm * (1 - perf.highAltEfficiency) * 0.45 - altNorm * 0.10, 0.76, 1.0);
    const fuelPowerScale = p.fuelL > 0.05 ? 1.0 : 0.28;

    const waterInfo = track.getWaterCrossingInfo(p.s, p.lateral);
    p.surfaceType = track.getSurfaceType(p.s, p.lateral);
    const isOffRoad = Math.abs(p.lateral) > ASPHALT_HALF_WIDTH + 0.15;
    const isSnow = p.surfaceType === 'snow';

    const surfaceGrip = waterInfo.inWater
      ? perf.offRoadGrip * 0.84
      : isOffRoad
        ? perf.offRoadGrip
        : isSnow
          ? perf.grip * 0.88
          : perf.grip;

    const slopeAccel = -Math.sin(Math.atan(sp.slope || 0)) * 9.81 * 0.65;
    const aeroDrag = 0.0024 * p.speedMs * p.speedMs;
    const rollDrag = (isOffRoad ? 1.45 : 0.52) + (isSnow ? 0.35 : 0);
    const waterDrag = waterInfo.inWater
      ? waterInfo.depth * (1.15 - perf.waterStability * 0.45) * 0.048 * p.speedMs * p.speedMs
      : 0;

    const speedRatio = clamp(p.speedKmh / perf.maxSpeedKmh, 0, 1.05);
    const torqueCurve = lerp(perf.torqueLow, 0.62, clamp(speedRatio * 0.9, 0, 1));
    const driveAccel = p.engineRunning
      ? effThrottle * perf.accelForce * torqueCurve * altPowerScale * fuelPowerScale * clamp(surfaceGrip, 0.72, 1.15)
      : 0;
    const brakeDecel = brakeIn * perf.brakeForce * clamp(surfaceGrip, 0.72, 1.12);

    const netAccel = driveAccel + slopeAccel - aeroDrag - rollDrag - waterDrag - (p.speedMs > 0.1 ? brakeDecel : 0);
    p.speedMs = clamp(p.speedMs + netAccel * dt, 0, (perf.maxSpeedKmh * fuelPowerScale) / 3.6);
    if (p.speedMs < 0.08 && effThrottle < 0.05) p.speedMs = 0;
    p.speedKmh = p.speedMs * 3.6;

    const prevGear = p.gear;
    if (p.engineRunning) {
      const ratios = perf.gearRatios;
      if (p.speedKmh < 4 && effThrottle < 0.05) {
        p.gear = 1;
      } else {
        const gearThresholds = [0, 32, 56, 84, 114, 146, 999];
        let gIdx = 1;
        while (gIdx < 6 && p.speedKmh > gearThresholds[gIdx]) gIdx += 1;
        p.gear = gIdx;
      }
      if (p.gear !== prevGear && prevGear > 0 && audio && typeof audio.playGearShift === 'function') {
        audio.playGearShift(p.gear > prevGear ? 1 : -1);
      }
      const gRatio = ratios[p.gear] || ratios[1];
      const wheelRpm = (p.speedMs / (TAU_SAFE * 0.34)) * 60;
      const targetRpm = clamp(
        perf.idleRpm + wheelRpm * gRatio * perf.finalDrive * 0.56 + effThrottle * 850,
        perf.idleRpm,
        perf.maxRpm
      );
      p.rpm += (targetRpm - p.rpm) * clamp(dt * 9.5, 0, 1);
    }

    const leanMaxRad = perf.leanMaxDeg * DEG_TO_RAD;
    const speedSteerGain = clamp(p.speedKmh / 24, 0.25, 1.0);
    const targetLean = steerIn * leanMaxRad * speedSteerGain * clamp(surfaceGrip, 0.75, 1.08);
    p.leanAngle += (targetLean - p.leanAngle) * clamp(dt * perf.leanRate, 0, 1);

    const targetSteerAngle = -steerIn * lerp(0.32, 0.09, clamp(p.speedKmh / 120, 0, 1));
    p.steerAngle += (targetSteerAngle - p.steerAngle) * clamp(dt * 10.0, 0, 1);

    const curveForce = (sp.curvature || 0) * p.speedMs * p.speedMs * 0.42;
    const targetLatVel = steerIn * clamp(p.speedMs * 0.42, 0, 9.8) * surfaceGrip - curveForce * 0.28;
    p.latVel += (targetLatVel - p.latVel) * clamp(dt * 6.8, 0, 1);
    p.lateral += p.latVel * dt;

    const maxLat = p.inTunnel ? 5.65 : SHOULDER_HALF_WIDTH + 2.8;
    if (p.lateral > maxLat) {
      p.lateral = maxLat;
      p.latVel = Math.min(0, p.latVel);
    } else if (p.lateral < -maxLat) {
      p.lateral = -maxLat;
      p.latVel = Math.max(0, p.latVel);
    }

    const ds = p.speedMs * dt;
    const prevS = p.s;
    p.s = track.wrapS(p.s + ds);
    p.distanceM += ds;
    p.wheelSpin += (ds / 0.34);

    if (p.engineRunning && ds > 0) {
      const burn = (ds / 1000) * perf.fuelBurnPerKm * (0.72 + effThrottle * 0.58);
      p.fuelL = Math.max(0, p.fuelL - burn);
    }
    p.lowFuel = p.fuelL <= 3.0;
    if (p.lowFuel && p.engineRunning) {
      p.lowFuelBeepTimer += dt;
      if (p.lowFuelBeepTimer >= 6.0) {
        p.lowFuelBeepTimer = 0;
        if (audio && typeof audio.playLowFuelBeep === 'function') audio.playLowFuelBeep();
      }
    }

    const targetPsi = clamp(32.0 - altNorm * 1.4 - (isOffRoad ? 0.8 : 0), 28.5, 32.0);
    p.tyrePsi += (targetPsi - p.tyrePsi) * clamp(dt * 0.25, 0, 1);

    const pumpInfo = track.getNearestPetrolStation(p.s, p.lateral);
    if (pumpInfo) {
      p.nearPump = pumpInfo.distM <= 34;
      p.nearestPumpName = pumpInfo.station.name;
      p.nearestPumpDistM = Math.round(pumpInfo.distM);
      const wantRefuel =
        Boolean(input.refuelHeld) ||
        (pumpInfo.inBay && p.speedKmh < 18 && p.fuelL < p.maxFuelL - 0.05);
      if (p.nearPump && wantRefuel) {
        const wasBelowFull = p.fuelL < p.maxFuelL - 0.02;
        p.refueling = true;
        p.fuelL = Math.min(p.maxFuelL, p.fuelL + 6.5 * dt);
        p.tyrePsi = Math.min(32.0, p.tyrePsi + 4.5 * dt);
        if (wasBelowFull && p.fuelL >= p.maxFuelL - 0.01) {
          if (audio && typeof audio.playRefuel === 'function') audio.playRefuel();
          emitEvent('refuel-complete', { fuelL: p.fuelL, tyrePsi: p.tyrePsi });
        }
      } else {
        p.refueling = false;
      }
    } else {
      p.nearPump = false;
      p.refueling = false;
    }

    const slipRaw = clamp((p.latVel / Math.max(4.5, p.speedMs)) * (isOffRoad || waterInfo.inWater ? 1.4 : 0.72), -0.55, 0.55);
    p.slipAngle += (slipRaw - p.slipAngle) * clamp(dt * 8.0, 0, 1);
    p.isDrifting = Math.abs(p.slipAngle) > 0.14 && p.speedKmh > 25;

    const roadBump = track.getSurfaceBump(p.s, p.lateral);
    const bumpTargetFront = clamp(roadBump * 1.45 + brakeIn * 0.055 - effThrottle * 0.032, -0.09, 0.11);
    const bumpTargetRear = clamp(roadBump * 1.30 - brakeIn * 0.038 + effThrottle * 0.048, -0.09, 0.11);

    const kSpring = 74;
    const cDamp = 13.5;
    p.frontVel += ((bumpTargetFront - p.frontComp) * kSpring - p.frontVel * cDamp) * dt;
    p.frontComp = clamp(p.frontComp + p.frontVel * dt, -0.10, 0.12);
    p.rearVel += ((bumpTargetRear - p.rearComp) * kSpring - p.rearVel * cDamp) * dt;
    p.rearComp = clamp(p.rearComp + p.rearVel * dt, -0.10, 0.12);

    p.suspHeave = (p.frontComp + p.rearComp) * 0.5;
    p.suspPitch = (p.rearComp - p.frontComp) * 0.75;
    p.suspRoll = p.leanAngle * 0.35;
    p.wheelCompression = [p.frontComp, p.rearComp];

    const splashTarget = waterInfo.inWater ? clamp(waterInfo.depth * (p.speedKmh / 48), 0.12, 1.0) : 0;
    p.waterSplash += (splashTarget - p.waterSplash) * clamp(dt * 8.5, 0, 1);
    if (audio && typeof audio.setWaterSplash === 'function') {
      audio.setWaterSplash(p.waterSplash);
    }

    syncTrafficMeshes(dt);
    for (let i = 0; i < traffic.length; i += 1) {
      const tr = traffic[i];
      const dS = track.signedDeltaS(tr.s, p.s);
      const dL = Math.abs(tr.lat - p.lateral);
      if (Math.abs(dS) < (tr.rig.halfLength || 2.0) + 1.1 && dL < (tr.rig.halfWidth || 1.0) + 0.58) {
        const pushDir = p.lateral >= tr.lat ? 1 : -1;
        p.lateral = clamp(tr.lat + pushDir * ((tr.rig.halfWidth || 1.0) + 0.78), -maxLat, maxLat);
        p.speedMs *= 0.62;
        p.speedKmh = p.speedMs * 3.6;
        p.frontComp = Math.min(0.11, p.frontComp + 0.05);
        if (audio && typeof audio.playImpact === 'function') audio.playImpact(0.75);
      }
    }

    syncPlayerRig(dt);

    if (tireVfx && p.rig && p.speedKmh > 6) {
      vfxCooldown -= dt;
      skidCooldown -= dt;
      const pts = p.rig.getWheelContactPoints(_wheelPts);
      const backX = Math.sin(p.yaw);
      const backZ = Math.cos(p.yaw);

      if (waterInfo.inWater && vfxCooldown <= 0) {
        vfxCooldown = 0.032;
        const sprayInt = clamp(0.45 + (p.speedKmh / 55) * 0.85, 0.4, 1.4);
        for (let w = 0; w < 2; w += 1) {
          const sideSign = w === 0 ? -1 : 1;
          tireVfx.emitPlume(
            pts[w].x,
            pts[w].y + 0.14,
            pts[w].z,
            backX * 2.5 + sideSign * _sampleA.rx * 2.8,
            2.6 + sprayInt * 2.2,
            backZ * 2.5 + sideSign * _sampleA.rz * 2.8,
            'wet',
            sprayInt
          );
        }
      } else if ((isOffRoad || isSnow || p.isDrifting) && vfxCooldown <= 0) {
        vfxCooldown = 0.055;
        const surf = isSnow ? 'smoke' : isOffRoad ? 'dirt' : 'smoke';
        tireVfx.emitPlume(
          pts[1].x,
          pts[1].y + 0.08,
          pts[1].z,
          backX * 2.2,
          0.95,
          backZ * 2.2,
          surf,
          clamp(p.speedKmh / 85, 0.25, 1.0)
        );
      }

      if ((p.isDrifting || (brakeIn > 0.7 && p.speedKmh > 35)) && skidCooldown <= 0) {
        skidCooldown = 0.05;
        tireVfx.emitSkid(pts[1].x, pts[1].y + 0.02, pts[1].z, p.yaw, 0.18, 0.55, isOffRoad ? 'dirt' : 'smoke', 0.9);
      }
    }

    for (let i = 0; i < LANDMARKS.length; i += 1) {
      const lm = LANDMARKS[i];
      if (discoveredLandmarks.has(lm.id)) continue;
      if (Math.abs(track.signedDeltaS(lm.s, p.s)) < 42) {
        discoveredLandmarks.add(lm.id);
        if (audio && typeof audio.playLandmark === 'function') audio.playLandmark();
        emitEvent('landmark-discovered', lm);
      }
    }

    const summitS = SECTOR_BY_ID['khardung-la'].summitS;
    if (!summitAwarded && p.distanceM > 140) {
      const prevDelta = track.signedDeltaS(summitS, prevS);
      const curDelta = track.signedDeltaS(summitS, p.s);
      if (prevDelta >= 0 && curDelta < 0 && Math.abs(prevDelta) < 85) {
        summitAwarded = true;
        if (typeof onSummit === 'function') {
          onSummit({
            distanceKm: Number((p.distanceM / 1000).toFixed(2)),
            maxAltitudeM: Math.max(p.maxAltitudeM, 5331),
            landmarks: Array.from(discoveredLandmarks),
            timeMs: Math.round(runTimeMs),
            bikeId: p.bikeId,
            sectorId: p.sector.id,
            completed: true,
          });
        }
      }
    }

    return getSnapshot();
  }

  function getSnapshot() {
    const p = player;
    const nextLm = p ? track.getNextLandmarkInfo(p.s) : { landmark: LANDMARKS[0], distM: 0 };
    return {
      player: p,
      traffic,
      bikeId: p ? p.bikeId : activeBikeId,
      sector: p ? p.sector : SECTOR_BY_ID[activeSectorId],
      runTimeMs,
      routePct: p ? Math.round((p.s / Math.max(1, trackLen)) * 100) : 0,
      nextLandmark: nextLm,
      landmarksDiscovered: Array.from(discoveredLandmarks),
      leanDeg: p ? Math.round(p.leanAngle * RAD_TO_DEG) : 0,
      suspHeave: p ? p.suspHeave : 0,
      suspPitch: p ? p.suspPitch : 0,
      suspRoll: p ? p.suspRoll : 0,
      slipAngle: p ? p.slipAngle : 0,
      isDrifting: p ? p.isDrifting : false,
      wheelCompression: p ? p.wheelCompression : [0, 0],
      surfaceType: p ? p.surfaceType : 'asphalt',
      summitAwarded,
    };
  }

  return {
    initExpedition,
    swapBikeModel,
    teleportToSector,
    teleportTo,
    turnIgnition,
    toggleCruise,
    refuelNow,
    soundHorn,
    setCameraMode,
    setVisualFlags,
    stepShowcase,
    step,
    getSnapshot,
    dispose: clearEntities,
  };
}

const TAU_SAFE = Math.PI * 2;
