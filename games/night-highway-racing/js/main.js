import {
  THREE,
  getQualityProfile,
  createCinemaRenderer,
  bindWebGLRecovery,
  getRendererStats,
  createProceduralPBR,
  createNightHdriDome,
  createWetReflectionStreak,
  createRainSystem,
  createScreenFxOverlay,
  SpringSuspension,
  createFxToggleHud,
} from '../../../js/three-cinema.js';
import { createNightHighwayStorage } from './storage.js';
import { createRacingAudio } from './audio.js';
import {
  BODY_KITS,
  NEON_COLORS,
  LICENSE_PLATES,
  RIVAL_SPECS,
  mergeGeometries,
  createSharedVehicleAssets,
  createPlayerCar,
  createRivalCar,
  createTrafficAndNpcBatch,
} from './vehicles.js';

const LANE_X = [-5.25, -1.75, 1.75, 5.25];
const ROAD_HALF_CLAMP = 6.55;
const MAX_TRAFFIC = 8;

const CIRCUITS = Object.freeze({
  1: {
    id: 1,
    name: 'Midnight Expressway',
    shortLabel: 'Circuit 1 · Midnight Expressway',
    distanceM: 3600,
    archColor: 0x00e5ff,
    archAccent: 0xff2a9d,
    lampColor: 0xffb35c,
    fogColor: 0x060d1f,
    fogDensity: 0.0052,
    skylineVisible: true,
    bridgeVisible: false,
    tunnelVisible: false,
    trafficSpeedMin: 88,
    trafficSpeedMax: 124,
    rivalPace: 1.0,
    rainRatio: 0.34,
  },
  2: {
    id: 2,
    name: 'Neon Bay Bridge',
    shortLabel: 'Circuit 2 · Neon Bay Bridge',
    distanceM: 4800,
    archColor: 0xff2a9d,
    archAccent: 0x38bdf8,
    lampColor: 0x38bdf8,
    fogColor: 0x090c22,
    fogDensity: 0.0056,
    skylineVisible: true,
    bridgeVisible: true,
    tunnelVisible: false,
    trafficSpeedMin: 96,
    trafficSpeedMax: 134,
    rivalPace: 1.07,
    rainRatio: 0.52,
  },
  3: {
    id: 3,
    name: 'Apex Tunnel',
    shortLabel: 'Circuit 3 · Apex Tunnel',
    distanceM: 6000,
    archColor: 0x10ff88,
    archAccent: 0x00e5ff,
    lampColor: 0x67e8f9,
    fogColor: 0x040b14,
    fogDensity: 0.0062,
    skylineVisible: false,
    bridgeVisible: false,
    tunnelVisible: true,
    trafficSpeedMin: 102,
    trafficSpeedMax: 142,
    rivalPace: 1.13,
    rainRatio: 0.14,
  },
  endless: {
    id: 'endless',
    name: 'Neon Apex Endless',
    shortLabel: 'Endless Mode · Neon Apex',
    distanceM: Infinity,
    archColor: 0x00e5ff,
    archAccent: 0xf472b6,
    lampColor: 0xffb35c,
    fogColor: 0x060c1d,
    fogDensity: 0.0052,
    skylineVisible: true,
    bridgeVisible: false,
    tunnelVisible: false,
    trafficSpeedMin: 92,
    trafficSpeedMax: 136,
    rivalPace: 1.04,
    rainRatio: 0.38,
  },
});

const FX_LAYERS = [
  { id: 'hdri', label: '1. HDRI Night & Lights', defaultOn: true },
  { id: 'normal', label: '2. Normal Mapping', defaultOn: true },
  { id: 'contact', label: '3. Contact Shadows', defaultOn: true },
  { id: 'bodykit', label: '4. Custom Body Kit', defaultOn: true },
  { id: 'underglow', label: '5. Neon Underglow', defaultOn: true },
  { id: 'suspension', label: '6. Chassis Suspension', defaultOn: true },
  { id: 'motionblur', label: '7. Motion Blur & Speed', defaultOn: true },
];

const worldEl = document.getElementById('world');
const canvas = document.getElementById('game-canvas');

const hudCircuitEl = document.getElementById('hud-circuit');
const hudRankEl = document.getElementById('hud-rank');
const hudDistEl = document.getElementById('hud-dist');
const hudScoreEl = document.getElementById('hud-score');
const hudComboEl = document.getElementById('hud-combo');
const hudSpeedNumEl = document.getElementById('hud-speed-num');
const hudGearEl = document.getElementById('hud-gear');
const hudPlateTagEl = document.getElementById('hud-plate-tag');
const speedoDialEl = document.getElementById('speedo-dial');
const speedoArcFillEl = document.getElementById('speedo-arc-fill');
const hudNitroFillEl = document.getElementById('hud-nitro-fill');
const hudNitroPctEl = document.getElementById('hud-nitro-pct');
const hudHullFillEl = document.getElementById('hud-hull-fill');
const hudHullPctEl = document.getElementById('hud-hull-pct');
const progressRowEl = document.getElementById('progress-row');
const hudProgressFillEl = document.getElementById('hud-progress-fill');
const hudProgressPctEl = document.getElementById('hud-progress-pct');
const calloutEl = document.getElementById('race-callout');

const btnTouchToggle = document.getElementById('btn-touch-toggle');
const btnMute = document.getElementById('btn-mute');
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnRestart = document.getElementById('btn-restart');
const btnPause = document.getElementById('btn-pause');

const overlayReady = document.getElementById('overlay-ready');
const overlayPause = document.getElementById('overlay-pause');
const overlayEnd = document.getElementById('overlay-end');

const btnStart = document.getElementById('btn-start');
const btnPreviewBefore = document.getElementById('btn-preview-before');
const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnPauseReset = document.getElementById('btn-pause-reset');
const btnEndNext = document.getElementById('btn-end-next');
const btnEndRestart = document.getElementById('btn-end-restart');
const btnEndReset = document.getElementById('btn-end-reset');

const pauseCircuitLabel = document.getElementById('pause-circuit-label');
const readyBestEl = document.getElementById('ready-best');
const readySpeedEl = document.getElementById('ready-speed');
const readyClearedEl = document.getElementById('ready-cleared');
const readyPlaysEl = document.getElementById('ready-plays');

const endKickerEl = document.getElementById('end-kicker');
const endTitleEl = document.getElementById('end-title');
const endCauseEl = document.getElementById('end-cause');
const endScoreEl = document.getElementById('end-score');
const endBestEl = document.getElementById('end-best');
const endSpeedEl = document.getElementById('end-speed');
const endNearMissEl = document.getElementById('end-nearmiss');

const circuitPillsEl = document.getElementById('circuit-pills');
const kitPillsEl = document.getElementById('kit-pills');
const neonPillsEl = document.getElementById('neon-pills');
const platePillsEl = document.getElementById('plate-pills');

const storage = createNightHighwayStorage();
let saveData = storage.load();
const audio = createRacingAudio(saveData.muted);

let qualityProfile = getQualityProfile();
let renderer = createCinemaRenderer(canvas, { exposure: 1.24 });
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.2, 340);
camera.position.set(0, 3.6, 8.6);

let hdri = createNightHdriDome(renderer, 'night-highway');
const daySkyColor = new THREE.Color(0x9ec5e8);
const nightFog = new THREE.FogExp2(0x060d1f, 0.0052);
const dayFog = new THREE.FogExp2(0xc4dcf4, 0.0024);

const hemiLight = new THREE.HemisphereLight(0x7cc4ff, 0x0b1120, 0.72);
const dirLight = new THREE.DirectionalLight(0xcfe8ff, 1.35);
dirLight.position.set(16, 36, 22);
scene.add(hemiLight, dirLight);

const roadPbr = createProceduralPBR('asphalt-wet', 256, 2, 28);
const wetRoadMat = new THREE.MeshStandardMaterial({
  map: roadPbr.map,
  normalMap: roadPbr.normalMap,
  normalScale: new THREE.Vector2(1.45, 1.45),
  roughnessMap: roadPbr.roughnessMap,
  roughness: 0.62,
  metalness: 0.26,
  envMapIntensity: 1.65,
});

const flatRoadMat = new THREE.MeshLambertMaterial({
  color: 0x4b5563,
});

const roadGeo = new THREE.PlaneGeometry(16.2, 340);
roadGeo.rotateX(-Math.PI / 2);
const roadMesh = new THREE.Mesh(roadGeo, wetRoadMat);
roadMesh.position.set(0, 0, -120);
scene.add(roadMesh);

const apronGeo = new THREE.PlaneGeometry(140, 340);
apronGeo.rotateX(-Math.PI / 2);
const apronMat = new THREE.MeshStandardMaterial({
  color: 0x070d1b,
  roughness: 0.88,
  metalness: 0.15,
});
const apronMesh = new THREE.Mesh(apronGeo, apronMat);
apronMesh.position.set(0, -0.06, -120);
scene.add(apronMesh);

function buildHighwayCorridor() {
  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();

  const railParts = [
    new THREE.BoxGeometry(0.18, 0.26, 14.1),
    new THREE.BoxGeometry(0.14, 0.72, 0.16),
    new THREE.BoxGeometry(0.14, 0.72, 0.16),
  ];
  railParts[0].translate(0, 0.62, 0);
  railParts[1].translate(0, 0.36, -3.5);
  railParts[2].translate(0, 0.36, 3.5);
  const railGeo = mergeGeometries(railParts, false);
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.72,
    roughness: 0.34,
  });
  const railPairs = 22;
  const railSpacing = 14;
  const railSpan = railPairs * railSpacing;
  const guardrails = new THREE.InstancedMesh(railGeo, railMat, railPairs * 2);
  guardrails.frustumCulled = false;
  scene.add(guardrails);

  const poleGeoParts = [
    new THREE.CylinderGeometry(0.1, 0.14, 7.6, 8),
    new THREE.BoxGeometry(2.6, 0.14, 0.14),
  ];
  poleGeoParts[0].translate(0, 3.8, 0);
  poleGeoParts[1].translate(1.2, 7.52, 0);
  const poleGeo = mergeGeometries(poleGeoParts, false);
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.68,
    roughness: 0.38,
  });
  const lampPairs = 16;
  const lampSpacing = 18;
  const lampSpan = lampPairs * lampSpacing;
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampPairs * 2);
  poles.frustumCulled = false;
  scene.add(poles);

  const headGeo = new THREE.BoxGeometry(1.15, 0.16, 0.42);
  const headMat = new THREE.MeshBasicMaterial({ color: 0xffb35c });
  const lampHeads = new THREE.InstancedMesh(headGeo, headMat, lampPairs * 2);
  lampHeads.frustumCulled = false;
  scene.add(lampHeads);

  const streakProto = createWetReflectionStreak(0xffb35c, 2.2, 11.5, 0.34);
  const lampPools = new THREE.InstancedMesh(streakProto.geometry, streakProto.material, lampPairs * 2);
  lampPools.frustumCulled = false;
  lampPools.renderOrder = 2;
  scene.add(lampPools);

  const archFrameParts = [
    new THREE.BoxGeometry(0.45, 7.4, 0.52),
    new THREE.BoxGeometry(0.45, 7.4, 0.52),
    new THREE.BoxGeometry(17.9, 0.58, 0.58),
  ];
  archFrameParts[0].translate(-8.75, 3.7, 0);
  archFrameParts[1].translate(8.75, 3.7, 0);
  archFrameParts[2].translate(0, 7.35, 0);
  const archFrameGeo = mergeGeometries(archFrameParts, false);
  const archFrameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.72,
    roughness: 0.34,
  });
  const archCount = 9;
  const archSpacing = 34;
  const archSpan = archCount * archSpacing;
  const archFrames = new THREE.InstancedMesh(archFrameGeo, archFrameMat, archCount);
  archFrames.frustumCulled = false;
  scene.add(archFrames);

  const archNeonParts = [
    new THREE.BoxGeometry(16.9, 0.22, 0.24),
    new THREE.BoxGeometry(0.2, 6.9, 0.24),
    new THREE.BoxGeometry(0.2, 6.9, 0.24),
  ];
  archNeonParts[0].translate(0, 7.05, 0.28);
  archNeonParts[1].translate(-8.42, 3.55, 0.28);
  archNeonParts[2].translate(8.42, 3.55, 0.28);
  const archNeonGeo = mergeGeometries(archNeonParts, false);
  const archNeonMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const archNeons = new THREE.InstancedMesh(archNeonGeo, archNeonMat, archCount);
  archNeons.frustumCulled = false;
  scene.add(archNeons);

  const towerCount = 38;
  const towerSpan = 304;
  const towerGeo = new THREE.BoxGeometry(1, 1, 1);
  const towerMat = new THREE.MeshStandardMaterial({
    color: 0x0b1326,
    roughness: 0.78,
    metalness: 0.24,
  });
  const towers = new THREE.InstancedMesh(towerGeo, towerMat, towerCount);
  towers.frustumCulled = false;
  scene.add(towers);

  const stripGeo = new THREE.BoxGeometry(1, 1, 1);
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const towerStrips = new THREE.InstancedMesh(stripGeo, stripMat, towerCount);
  towerStrips.frustumCulled = false;
  scene.add(towerStrips);

  const towerData = [];
  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const stripPalette = [0x00e5ff, 0xff2a9d, 0x38bdf8, 0xfacc15, 0x10ff88];
  for (let i = 0; i < towerCount; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (22 + nextRand() * 34);
    const w = 7 + nextRand() * 11;
    const d = 8 + nextRand() * 12;
    const h = 18 + nextRand() * 48;
    const baseZ = -265 + (i / towerCount) * towerSpan;
    towerData.push({ side, x, w, d, h, baseZ });
    colorTmp.setHex(stripPalette[i % stripPalette.length]);
    towerStrips.setColorAt(i, colorTmp);
  }
  towerStrips.instanceColor.needsUpdate = true;

  const bridgeParts = [
    new THREE.BoxGeometry(1.15, 24, 1.3),
    new THREE.BoxGeometry(1.15, 24, 1.3),
    new THREE.BoxGeometry(20.6, 1.1, 1.1),
    new THREE.BoxGeometry(0.14, 19, 0.14),
    new THREE.BoxGeometry(0.14, 19, 0.14),
  ];
  bridgeParts[0].translate(-9.8, 12, 0);
  bridgeParts[1].translate(9.8, 12, 0);
  bridgeParts[2].translate(0, 21.5, 0);
  bridgeParts[3].rotateX(0.62);
  bridgeParts[3].translate(-9.8, 11, 7.2);
  bridgeParts[4].rotateX(-0.62);
  bridgeParts[4].translate(9.8, 11, -7.2);
  const bridgeGeo = mergeGeometries(bridgeParts, false);
  const bridgeMat = new THREE.MeshStandardMaterial({
    color: 0x312e81,
    metalness: 0.65,
    roughness: 0.35,
  });
  const bridgeCount = 8;
  const bridgeSpacing = 40;
  const bridgeSpan = bridgeCount * bridgeSpacing;
  const bridgeTowers = new THREE.InstancedMesh(bridgeGeo, bridgeMat, bridgeCount);
  bridgeTowers.frustumCulled = false;
  bridgeTowers.visible = false;
  scene.add(bridgeTowers);

  const tunnelShellParts = [
    new THREE.BoxGeometry(0.9, 8.6, 18.2),
    new THREE.BoxGeometry(0.9, 8.6, 18.2),
    new THREE.BoxGeometry(19.2, 0.9, 18.2),
  ];
  tunnelShellParts[0].translate(-9.2, 4.3, 0);
  tunnelShellParts[1].translate(9.2, 4.3, 0);
  tunnelShellParts[2].translate(0, 8.55, 0);
  const tunnelShellGeo = mergeGeometries(tunnelShellParts, false);
  const tunnelShellMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.72,
    metalness: 0.36,
  });
  const tunnelCount = 17;
  const tunnelSpacing = 18;
  const tunnelSpan = tunnelCount * tunnelSpacing;
  const tunnelShells = new THREE.InstancedMesh(tunnelShellGeo, tunnelShellMat, tunnelCount);
  tunnelShells.frustumCulled = false;
  tunnelShells.visible = false;
  scene.add(tunnelShells);

  const tunnelStripParts = [
    new THREE.BoxGeometry(0.32, 0.16, 11.5),
    new THREE.BoxGeometry(0.32, 0.16, 11.5),
  ];
  tunnelStripParts[0].translate(-4.6, 8.02, 0);
  tunnelStripParts[1].translate(4.6, 8.02, 0);
  const tunnelStripGeo = mergeGeometries(tunnelStripParts, false);
  const tunnelStripMat = new THREE.MeshBasicMaterial({ color: 0x10ff88 });
  const tunnelStrips = new THREE.InstancedMesh(tunnelStripGeo, tunnelStripMat, tunnelCount);
  tunnelStrips.frustumCulled = false;
  tunnelStrips.visible = false;
  scene.add(tunnelStrips);

  const finishCanvas = document.createElement('canvas');
  finishCanvas.width = 512;
  finishCanvas.height = 96;
  const fctx = finishCanvas.getContext('2d');
  const sq = 24;
  for (let y = 0; y < 96; y += sq) {
    for (let x = 0; x < 512; x += sq) {
      fctx.fillStyle = ((x / sq + y / sq) & 1) === 0 ? '#ffffff' : '#0b1020';
      fctx.fillRect(x, y, sq, sq);
    }
  }
  fctx.fillStyle = 'rgba(0, 229, 255, 0.88)';
  fctx.fillRect(0, 0, 512, 8);
  fctx.fillRect(0, 88, 512, 8);
  const finishTex = new THREE.CanvasTexture(finishCanvas);
  finishTex.colorSpace = THREE.SRGBColorSpace;
  const finishBannerGeo = new THREE.PlaneGeometry(17.2, 2.3);
  const finishBannerMat = new THREE.MeshBasicMaterial({ map: finishTex, side: THREE.DoubleSide });
  const finishBanner = new THREE.Mesh(finishBannerGeo, finishBannerMat);
  finishBanner.position.set(0, 6.4, -220);
  finishBanner.visible = false;
  scene.add(finishBanner);

  function wrapZ(rawZ, span) {
    const minZ = -span + 34;
    let z = ((rawZ - minZ) % span + span) % span + minZ;
    if (z > 34) z -= span;
    return z;
  }

  function applyTheme(circuit, fx) {
    const night = Boolean(fx.hdri);
    const showUnderglow = Boolean(fx.underglow) && night;

    headMat.color.setHex(night ? circuit.lampColor : 0x64748b);
    streakProto.material.color.setHex(circuit.lampColor);
    lampPools.visible = showUnderglow;

    for (let i = 0; i < archCount; i += 1) {
      const hex = night ? (i % 2 === 0 ? circuit.archColor : circuit.archAccent) : 0x64748b;
      colorTmp.setHex(hex);
      archNeons.setColorAt(i, colorTmp);
    }
    archNeons.instanceColor.needsUpdate = true;

    towers.visible = Boolean(circuit.skylineVisible);
    towerStrips.visible = Boolean(circuit.skylineVisible) && night;
    towerMat.color.setHex(night ? 0x0b1326 : 0x7b8ea4);

    bridgeTowers.visible = Boolean(circuit.bridgeVisible);
    bridgeMat.color.setHex(night ? 0x312e81 : 0x64748b);

    tunnelShells.visible = Boolean(circuit.tunnelVisible);
    tunnelStrips.visible = Boolean(circuit.tunnelVisible) && night;
    tunnelStripMat.color.setHex(circuit.archColor);

    apronMat.color.setHex(night ? (circuit.bridgeVisible ? 0x051428 : 0x070d1b) : 0x6f8769);
  }

  function updateScroll(distanceM, circuit) {
    for (let i = 0; i < railPairs; i += 1) {
      const z = wrapZ(i * railSpacing + distanceM, railSpan);
      dummy.position.set(-8.55, 0, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      guardrails.setMatrixAt(i * 2, dummy.matrix);

      dummy.position.set(8.55, 0, z);
      dummy.updateMatrix();
      guardrails.setMatrixAt(i * 2 + 1, dummy.matrix);
    }
    guardrails.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < lampPairs; i += 1) {
      const z = wrapZ(i * lampSpacing + distanceM, lampSpan);
      dummy.position.set(-8.9, 0, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(i * 2, dummy.matrix);

      dummy.position.set(8.9, 0, z);
      dummy.rotation.set(0, Math.PI, 0);
      dummy.updateMatrix();
      poles.setMatrixAt(i * 2 + 1, dummy.matrix);

      dummy.position.set(-6.8, 7.42, z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      lampHeads.setMatrixAt(i * 2, dummy.matrix);

      dummy.position.set(6.8, 7.42, z);
      dummy.updateMatrix();
      lampHeads.setMatrixAt(i * 2 + 1, dummy.matrix);

      dummy.position.set(-5.4, 0.034, z);
      dummy.updateMatrix();
      lampPools.setMatrixAt(i * 2, dummy.matrix);

      dummy.position.set(5.4, 0.034, z);
      dummy.updateMatrix();
      lampPools.setMatrixAt(i * 2 + 1, dummy.matrix);
    }
    poles.instanceMatrix.needsUpdate = true;
    lampHeads.instanceMatrix.needsUpdate = true;
    lampPools.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < archCount; i += 1) {
      const z = wrapZ(i * archSpacing + distanceM, archSpan);
      dummy.position.set(0, 0, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      archFrames.setMatrixAt(i, dummy.matrix);
      archNeons.setMatrixAt(i, dummy.matrix);
    }
    archFrames.instanceMatrix.needsUpdate = true;
    archNeons.instanceMatrix.needsUpdate = true;

    if (towers.visible) {
      const parallax = distanceM * 0.48;
      for (let i = 0; i < towerCount; i += 1) {
        const t = towerData[i];
        const z = wrapZ(t.baseZ + parallax, towerSpan);
        dummy.position.set(t.x, t.h * 0.5 - 0.1, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(t.w, t.h, t.d);
        dummy.updateMatrix();
        towers.setMatrixAt(i, dummy.matrix);

        dummy.position.set(t.x - t.side * (t.w * 0.5 + 0.12), t.h * 0.78, z);
        dummy.scale.set(0.28, 0.65, t.d * 0.86);
        dummy.updateMatrix();
        towerStrips.setMatrixAt(i, dummy.matrix);
      }
      towers.instanceMatrix.needsUpdate = true;
      towerStrips.instanceMatrix.needsUpdate = true;
    }

    if (bridgeTowers.visible) {
      for (let i = 0; i < bridgeCount; i += 1) {
        const z = wrapZ(i * bridgeSpacing + distanceM, bridgeSpan);
        dummy.position.set(0, 0, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bridgeTowers.setMatrixAt(i, dummy.matrix);
      }
      bridgeTowers.instanceMatrix.needsUpdate = true;
    }

    if (tunnelShells.visible) {
      for (let i = 0; i < tunnelCount; i += 1) {
        const z = wrapZ(i * tunnelSpacing + distanceM, tunnelSpan);
        dummy.position.set(0, 0, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        tunnelShells.setMatrixAt(i, dummy.matrix);
        tunnelStrips.setMatrixAt(i, dummy.matrix);
      }
      tunnelShells.instanceMatrix.needsUpdate = true;
      tunnelStrips.instanceMatrix.needsUpdate = true;
    }

    if (Number.isFinite(circuit.distanceM)) {
      const rem = circuit.distanceM - distanceM;
      if (rem > -15 && rem < 280) {
        finishBanner.visible = true;
        finishBanner.position.z = -rem;
      } else {
        finishBanner.visible = false;
      }
    } else {
      finishBanner.visible = false;
    }
  }

  return {
    applyTheme,
    updateScroll,
  };
}

const corridor = buildHighwayCorridor();

const sharedVehicles = createSharedVehicleAssets();
const playerCar = createPlayerCar(sharedVehicles, {
  kit: saveData.selectedKit,
  neon: saveData.selectedNeon,
  plate: saveData.selectedPlate,
});
scene.add(playerCar.root);

const rivalCars = RIVAL_SPECS.map((spec) => {
  const visual = createRivalCar(sharedVehicles, spec);
  scene.add(visual.root);
  return {
    spec,
    visual,
    lane: 1,
    x: 0,
    targetX: 0,
    z: -40,
    worldDistM: 0,
    speedKmh: spec.baseSpeedKmh,
    wheelSpin: 0,
    roll: 0,
    visible: true,
    nearMissed: false,
    laneCooldown: 1,
  };
});

const trafficList = Array.from({ length: MAX_TRAFFIC }, (_, idx) => ({
  id: idx,
  active: false,
  lane: idx % 4,
  x: LANE_X[idx % 4],
  z: -60 - idx * 32,
  speedKmh: 100,
  wheelSpin: 0,
  roll: 0,
  yaw: 0,
  nearMissed: false,
}));

const npcBatch = createTrafficAndNpcBatch(sharedVehicles, MAX_TRAFFIC, rivalCars.length);
scene.add(npcBatch.group);

const rain = createRainSystem(460, { w: 42, h: 20, d: 76 });
scene.add(rain.mesh);

const MAX_SPARKS = 64;
const sparkPos = new Float32Array(MAX_SPARKS * 3);
const sparkVel = new Float32Array(MAX_SPARKS * 3);
const sparkLife = new Float32Array(MAX_SPARKS);
let sparkCursor = 0;
const sparkGeo = new THREE.BufferGeometry();
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
const sparkMat = new THREE.PointsMaterial({
  color: 0xffd166,
  size: 0.24,
  transparent: true,
  opacity: 0.9,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
sparkPoints.frustumCulled = false;
scene.add(sparkPoints);

function spawnSparks(x, y, z, count = 18) {
  for (let i = 0; i < count; i += 1) {
    const idx = sparkCursor;
    sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
    const o = idx * 3;
    sparkPos[o] = x + (Math.random() - 0.5) * 0.7;
    sparkPos[o + 1] = y + Math.random() * 0.5;
    sparkPos[o + 2] = z + (Math.random() - 0.5) * 0.9;
    sparkVel[o] = (Math.random() - 0.5) * 14;
    sparkVel[o + 1] = 2 + Math.random() * 6.5;
    sparkVel[o + 2] = 6 + Math.random() * 14;
    sparkLife[idx] = 0.28 + Math.random() * 0.34;
  }
}

function updateSparks(dt) {
  let anyAlive = false;
  for (let i = 0; i < MAX_SPARKS; i += 1) {
    const o = i * 3;
    if (sparkLife[i] > 0) {
      sparkLife[i] -= dt;
      sparkVel[o + 1] -= 18 * dt;
      sparkPos[o] += sparkVel[o] * dt;
      sparkPos[o + 1] = Math.max(0.05, sparkPos[o + 1] + sparkVel[o + 1] * dt);
      sparkPos[o + 2] += sparkVel[o + 2] * dt;
      anyAlive = true;
    } else {
      sparkPos[o + 1] = -99;
    }
  }
  sparkPoints.visible = anyAlive;
  if (anyAlive) sparkGeo.attributes.position.needsUpdate = true;
}

const screenFx = createScreenFxOverlay(worldEl, { dropletCount: 28 });

const suspension = new SpringSuspension({
  stiffness: 98,
  damping: 11.5,
  maxRoll: 0.145,
  maxPitch: 0.095,
});

const fxState = {
  hdri: true,
  normal: true,
  contact: true,
  bodykit: true,
  underglow: true,
  suspension: true,
  motionblur: true,
};

let status = 'ready';
let activeCircuitKey = saveData.selectedCircuit;
let activeCircuit = CIRCUITS[activeCircuitKey] || CIRCUITS[1];
let distanceM = 0;
let score = 0;
let speedKmh = 120;
let maxSpeedKmh = 120;
let playerX = 1.75;
let playerVelX = 0;
let steerSmooth = 0;
let nitro = 75;
let nitroWasActive = false;
let hull = 100;
let combo = 0;
let maxCombo = 0;
let comboTimer = 0;
let nearMissCount = 0;
let invulnTimer = 0;
let impactShake = 0;
let rank = 1;
let elapsedTime = 0;
let calloutTimer = 0;
let contextLost = false;
let currentFps = 60;
let fpsGovernor = null;

const input = {
  left: false,
  right: false,
  up: false,
  brake: false,
  boost: false,
};

function showCallout(text, warn = false, duration = 1.35) {
  calloutEl.textContent = text;
  calloutEl.classList.toggle('is-warn', Boolean(warn));
  calloutEl.hidden = false;
  calloutTimer = duration;
}

function applyAllFx() {
  const night = Boolean(fxState.hdri);
  if (night) {
    scene.background = hdri.skyTexture;
    scene.environment = hdri.envMap;
    nightFog.color.setHex(activeCircuit.fogColor);
    nightFog.density = activeCircuit.fogDensity;
    scene.fog = nightFog;
    hemiLight.color.setHex(0x7cc4ff);
    hemiLight.groundColor.setHex(0x0b1120);
    hemiLight.intensity = 0.72;
    dirLight.color.setHex(0xcfe8ff);
    dirLight.intensity = 1.35;
    renderer.toneMappingExposure = 1.24;
  } else {
    scene.background = daySkyColor;
    scene.environment = null;
    scene.fog = dayFog;
    hemiLight.color.setHex(0xffffff);
    hemiLight.groundColor.setHex(0x94a3b8);
    hemiLight.intensity = 1.15;
    dirLight.color.setHex(0xfffbeb);
    dirLight.intensity = 1.45;
    renderer.toneMappingExposure = 1.0;
  }

  roadMesh.material = fxState.normal ? wetRoadMat : flatRoadMat;
  corridor.applyTheme(activeCircuit, fxState);
  playerCar.applyFx(fxState, qualityProfile);
  for (let i = 0; i < rivalCars.length; i += 1) {
    rivalCars[i].visual.applyFx(fxState);
  }
  npcBatch.applyFx(fxState);

  const rainScale = night ? activeCircuit.rainRatio * (qualityProfile.rainMultiplier ?? 0.78) : 0;
  rain.setRatio(rainScale);
  updatePreviewCompareButton();
}

const fxHud = createFxToggleHud(worldEl, FX_LAYERS, (nextState) => {
  Object.assign(fxState, nextState);
  applyAllFx();
});

function updatePreviewCompareButton() {
  if (!btnPreviewBefore) return;
  const allOn = Object.values(fxState).every(Boolean);
  btnPreviewBefore.textContent = allOn ? 'VIEW BLOCKY (BEFORE)' : 'VIEW NEON APEX (AFTER)';
}

function setFxAll(enabled) {
  fxHud.setAll(Boolean(enabled));
}

function toggleFx(layerId, forceVal) {
  if (!(layerId in fxState)) return false;
  const want = forceVal === undefined ? !fxState[layerId] : Boolean(forceVal);
  if (want === fxState[layerId]) return fxState[layerId];
  const pill = worldEl.querySelector(`[data-gp-fx-toggle="${layerId}"]`);
  if (pill) {
    pill.click();
  } else {
    fxState[layerId] = want;
    applyAllFx();
  }
  return fxState[layerId];
}

function applyNeonCssAccent(neonId) {
  const cfg = NEON_COLORS[neonId] || NEON_COLORS.cyan;
  document.documentElement.style.setProperty('--accent-active', cfg.css);
}

function syncGaragePills() {
  const kitBtns = kitPillsEl.querySelectorAll('[data-kit]');
  kitBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.kit === saveData.selectedKit));

  const neonBtns = neonPillsEl.querySelectorAll('[data-neon]');
  neonBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.neon === saveData.selectedNeon));

  const plateBtns = platePillsEl.querySelectorAll('[data-plate]');
  plateBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.plate === saveData.selectedPlate));

  const circuitBtns = circuitPillsEl.querySelectorAll('[data-circuit]');
  circuitBtns.forEach((b) =>
    b.classList.toggle('is-active', String(b.dataset.circuit) === String(activeCircuitKey))
  );

  hudPlateTagEl.textContent = saveData.selectedPlate;
  applyNeonCssAccent(saveData.selectedNeon);
}

function setKit(kitId) {
  const valid = BODY_KITS[kitId] ? kitId : 'apex';
  saveData.selectedKit = valid;
  playerCar.setKit(valid);
  syncGaragePills();
  persistSave();
  return valid;
}

function setNeon(neonId) {
  const valid = NEON_COLORS[neonId] ? neonId : 'cyan';
  saveData.selectedNeon = valid;
  playerCar.setNeon(valid);
  syncGaragePills();
  persistSave();
  return valid;
}

function setPlate(plateText) {
  const valid = LICENSE_PLATES.includes(plateText) ? plateText : 'MEGH 07';
  saveData.selectedPlate = valid;
  playerCar.setPlate(valid);
  syncGaragePills();
  persistSave();
  return valid;
}

function setCircuit(circuitId) {
  const key = circuitId === 'endless' ? 'endless' : Math.max(1, Math.min(3, Number(circuitId) || 1));
  activeCircuitKey = key;
  activeCircuit = CIRCUITS[key] || CIRCUITS[1];
  saveData.selectedCircuit = key;
  hudCircuitEl.textContent = activeCircuit.name.toUpperCase();
  pauseCircuitLabel.textContent = activeCircuit.shortLabel;
  progressRowEl.hidden = !Number.isFinite(activeCircuit.distanceM);
  syncGaragePills();
  applyAllFx();
  persistSave();
}

function persistSave() {
  saveData.lastPlayed = Date.now();
  saveData = storage.save(saveData);
  syncReadyStats();
}

function syncReadyStats() {
  readyBestEl.textContent = saveData.bestScore.toLocaleString();
  readySpeedEl.textContent = `${saveData.bestSpeedKmh} KM/H`;
  readyClearedEl.textContent = `${saveData.clearedCount} / 3`;
  readyPlaysEl.textContent = String(saveData.plays);
}

function syncAudioUi() {
  const muted = audio.isMuted();
  btnMute.setAttribute('aria-pressed', String(muted));
  iconSndOn.hidden = muted;
  iconSndOff.hidden = !muted;
}

function resetTraffic() {
  for (let i = 0; i < MAX_TRAFFIC; i += 1) {
    const car = trafficList[i];
    car.active = true;
    car.lane = (i * 3 + Math.floor(Math.random() * 2)) % 4;
    car.x = LANE_X[car.lane];
    car.z = -58 - i * 32 - Math.random() * 14;
    car.speedKmh =
      activeCircuit.trafficSpeedMin +
      Math.random() * (activeCircuit.trafficSpeedMax - activeCircuit.trafficSpeedMin);
    car.wheelSpin = 0;
    car.roll = 0;
    car.yaw = 0;
    car.nearMissed = false;
  }
}

function resetRivals() {
  for (let i = 0; i < rivalCars.length; i += 1) {
    const r = rivalCars[i];
    r.lane = i === 0 ? 0 : i === 1 ? 2 : 3;
    r.x = LANE_X[r.lane];
    r.targetX = r.x;
    r.worldDistM = 28 + i * 26;
    r.z = -(r.worldDistM - distanceM);
    r.speedKmh = r.spec.baseSpeedKmh * activeCircuit.rivalPace;
    r.wheelSpin = 0;
    r.roll = 0;
    r.visible = true;
    r.nearMissed = false;
    r.laneCooldown = 1.2 + i * 0.6;
    r.visual.root.position.set(r.x, 0, r.z);
    r.visual.root.visible = true;
  }
}

function resetRaceVariables() {
  distanceM = 0;
  score = 0;
  speedKmh = 122;
  maxSpeedKmh = 122;
  playerX = 1.75;
  playerVelX = 0;
  steerSmooth = 0;
  nitro = 75;
  nitroWasActive = false;
  hull = 100;
  combo = 0;
  maxCombo = 0;
  comboTimer = 0;
  nearMissCount = 0;
  invulnTimer = 0;
  impactShake = 0;
  rank = 4;
  calloutTimer = 0;
  calloutEl.hidden = true;
  hudComboEl.hidden = true;
  playerCar.root.position.set(playerX, 0, 0);
  playerCar.root.rotation.set(0, 0, 0);
  playerCar.root.visible = true;
  resetTraffic();
  resetRivals();
  updateHudReadout();
}

function startGame(circuitOverride) {
  audio.unlock();
  audio.playUiClick();
  if (circuitOverride !== undefined && circuitOverride !== null) {
    setCircuit(circuitOverride);
  }
  resetRaceVariables();
  status = 'playing';
  saveData.plays += 1;
  persistSave();

  overlayReady.hidden = true;
  overlayPause.hidden = true;
  overlayEnd.hidden = true;
  btnPause.hidden = false;
  btnRestart.hidden = false;
  audio.setPaused(false);
  showCallout(`${activeCircuit.name.toUpperCase()} — GO!`, false, 1.5);
}

function pauseGame() {
  if (status !== 'playing') return;
  status = 'paused';
  overlayPause.hidden = false;
  audio.setPaused(true);
}

function resumeGame() {
  if (status !== 'paused') return;
  audio.unlock();
  audio.playUiClick();
  status = 'playing';
  overlayPause.hidden = true;
  audio.setPaused(false);
}

function resetToTitle() {
  audio.playUiClick();
  status = 'ready';
  overlayReady.hidden = false;
  overlayPause.hidden = true;
  overlayEnd.hidden = true;
  btnPause.hidden = true;
  btnRestart.hidden = true;
  calloutEl.hidden = true;
  audio.setPaused(true);
  resetRaceVariables();
  speedKmh = 128;
  updateHudReadout();
}

function finishRace(victory, causeText) {
  status = victory ? 'victory' : 'gameover';
  btnPause.hidden = true;
  btnRestart.hidden = true;
  audio.playFinish(victory);
  audio.setPaused(true);

  if (victory) {
    const podiumBonus = rank === 1 ? 5000 : rank === 2 ? 2500 : rank === 3 ? 1200 : 500;
    score += podiumBonus;
    if (typeof activeCircuitKey === 'number') {
      const set = new Set(saveData.circuitsCleared);
      set.add(activeCircuitKey);
      saveData.circuitsCleared = Array.from(set).sort((a, b) => a - b);
      saveData.clearedCount = Math.max(saveData.clearedCount, saveData.circuitsCleared.length);
      saveData.stage = Math.max(saveData.stage, Math.min(3, activeCircuitKey + 1));
      if (saveData.clearedCount >= 3) saveData.cleared = true;
    }
  }

  saveData.bestScore = Math.max(saveData.bestScore, Math.floor(score));
  saveData.bestSpeedKmh = Math.max(saveData.bestSpeedKmh, Math.round(maxSpeedKmh));
  saveData.bestDistanceM = Math.max(saveData.bestDistanceM, Math.floor(distanceM));
  saveData.bestCombo = Math.max(saveData.bestCombo, maxCombo);
  saveData.totalNearMisses += nearMissCount;
  persistSave();

  const ordinal = rank === 1 ? '1ST' : rank === 2 ? '2ND' : rank === 3 ? '3RD' : '4TH';
  endKickerEl.textContent = victory ? 'CHECKERED FLAG' : 'RUN TERMINATED';
  endTitleEl.textContent = victory ? `${ordinal} PLACE FINISH!` : 'CHASSIS WRECKED';
  endCauseEl.textContent = causeText;
  endScoreEl.textContent = Math.floor(score).toLocaleString();
  endBestEl.textContent = saveData.bestScore.toLocaleString();
  endSpeedEl.textContent = `${Math.round(maxSpeedKmh)} KM/H`;
  endNearMissEl.textContent = String(nearMissCount);

  const hasNext = victory && typeof activeCircuitKey === 'number' && activeCircuitKey < 3;
  btnEndNext.hidden = !hasNext;
  if (hasNext) {
    btnEndNext.textContent = `NEXT: ${CIRCUITS[activeCircuitKey + 1].name.toUpperCase()}`;
  }
  overlayEnd.hidden = false;
}

function respawnTrafficCar(car, farZ) {
  const occupied = new Set();
  for (let i = 0; i < MAX_TRAFFIC; i += 1) {
    const other = trafficList[i];
    if (other !== car && other.active && Math.abs(other.z - farZ) < 28) {
      occupied.add(other.lane);
    }
  }
  const openLanes = [0, 1, 2, 3].filter((l) => !occupied.has(l));
  const pickPool = openLanes.length >= 2 ? openLanes : [0, 1, 2, 3];
  car.lane = pickPool[Math.floor(Math.random() * pickPool.length)];
  car.x = LANE_X[car.lane];
  car.z = farZ - Math.random() * 24;
  car.speedKmh =
    activeCircuit.trafficSpeedMin +
    Math.random() * (activeCircuit.trafficSpeedMax - activeCircuit.trafficSpeedMin);
  car.nearMissed = false;
  car.roll = 0;
  car.yaw = 0;
}

function triggerNearMiss(targetX, targetZ) {
  combo += 1;
  maxCombo = Math.max(maxCombo, combo);
  comboTimer = 4.2;
  nearMissCount += 1;
  const bonus = Math.round(250 * combo * (nitroWasActive ? 1.45 : 1));
  score += bonus;
  nitro = Math.min(100, nitro + 16);

  hudComboEl.textContent = `×${combo} NEAR MISS`;
  hudComboEl.hidden = false;
  showCallout(`NEAR MISS ×${combo}  +${bonus}  ·  +NITRO`, false, 1.15);
  audio.playNearMiss(combo);
  spawnSparks((playerX + targetX) * 0.5, 0.55, targetZ * 0.5, 10);
  if (window.GamesParkHaptics) window.GamesParkHaptics.vibrate(14);
}

function handleCollision(otherX, otherZ, otherSpeedKmh) {
  if (invulnTimer > 0) return;
  const deltaSpeed = Math.max(25, speedKmh - otherSpeedKmh);
  const lateralSide = Math.abs(playerX - otherX) > 1.2;
  const damage = lateralSide ? 16 : Math.min(34, Math.round(18 + deltaSpeed * 0.1));

  hull = Math.max(0, hull - damage);
  speedKmh = Math.max(82, speedKmh * 0.68);
  combo = 0;
  comboTimer = 0;
  hudComboEl.hidden = true;
  invulnTimer = 1.15;
  impactShake = 0.42;

  const pushDir = playerX >= otherX ? 1 : -1;
  playerVelX = pushDir * 8.5;
  playerX = THREE.MathUtils.clamp(playerX + pushDir * 0.55, -ROAD_HALF_CLAMP, ROAD_HALF_CLAMP);

  spawnSparks((playerX + otherX) * 0.5, 0.65, otherZ * 0.35, 28);
  audio.playCollision(damage / 26);
  showCallout(`IMPACT -${damage}% HULL`, true, 1.1);
  if (window.GamesParkHaptics) window.GamesParkHaptics.vibrate(35);

  if (hull <= 0) {
    finishRace(false, `Wrecked at ${(distanceM / 1000).toFixed(2)} km — thread cleaner gaps at apex velocity.`);
  }
}

function updateHudReadout() {
  const dispSpeed = Math.round(Math.max(0, Math.min(292, speedKmh)));
  hudSpeedNumEl.textContent = String(dispSpeed);

  let gear = 1;
  if (dispSpeed >= 245) gear = 6;
  else if (dispSpeed >= 202) gear = 5;
  else if (dispSpeed >= 158) gear = 4;
  else if (dispSpeed >= 114) gear = 3;
  else if (dispSpeed >= 68) gear = 2;
  hudGearEl.textContent = `G${gear}`;

  const speedArc = Math.min(72, (dispSpeed / 292) * 72);
  speedoArcFillEl.setAttribute('stroke-dasharray', `${speedArc.toFixed(1)} 100`);
  speedoDialEl.classList.toggle('is-nitro', nitroWasActive);

  const nPct = Math.round(nitro);
  hudNitroFillEl.style.width = `${nPct}%`;
  hudNitroPctEl.textContent = `${nPct}%`;

  const hPct = Math.round(hull);
  hudHullFillEl.style.width = `${hPct}%`;
  hudHullFillEl.classList.toggle('is-low', hPct <= 35);
  hudHullPctEl.textContent = `${hPct}%`;

  hudScoreEl.textContent = String(Math.floor(score)).padStart(6, '0');
  const ordinal = rank === 1 ? '1ST' : rank === 2 ? '2ND' : rank === 3 ? '3RD' : '4TH';
  hudRankEl.textContent = `${ordinal} / 4`;

  if (Number.isFinite(activeCircuit.distanceM)) {
    const pct = Math.min(100, Math.round((distanceM / activeCircuit.distanceM) * 100));
    hudDistEl.textContent = `${(distanceM / 1000).toFixed(2)} / ${(activeCircuit.distanceM / 1000).toFixed(2)} KM`;
    hudProgressFillEl.style.width = `${pct}%`;
    hudProgressPctEl.textContent = `${pct}%`;
  } else {
    hudDistEl.textContent = `${(distanceM / 1000).toFixed(2)} KM`;
  }
}

function stepGameplay(dt) {
  const kitCfg = BODY_KITS[saveData.selectedKit] || BODY_KITS.apex;
  const steerRaw = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  steerSmooth += (steerRaw - steerSmooth) * Math.min(1, dt * 13);

  const braking = input.brake ? 1 : 0;
  const canBoost = input.boost && nitro > 2 && !braking;
  if (canBoost && !nitroWasActive) {
    audio.playNitroIgnite();
  }
  nitroWasActive = canBoost;

  const baseTop = 224 + kitCfg.topSpeedBonus + (input.up ? 16 : 0);
  const targetTop = canBoost ? 292 : braking ? 72 : baseTop;

  if (canBoost) {
    speedKmh += (targetTop - speedKmh) * Math.min(1, dt * 2.55) + 18 * dt;
    speedKmh = Math.min(292, speedKmh);
    nitro = Math.max(0, nitro - 25 * dt);
  } else if (braking) {
    speedKmh -= 165 * dt;
    speedKmh = Math.max(72, speedKmh);
    nitro = Math.min(100, nitro + 4 * dt);
  } else {
    const accelRate = speedKmh < targetTop ? 1.05 : 1.7;
    speedKmh += (targetTop - speedKmh) * Math.min(1, dt * accelRate);
    nitro = Math.min(100, nitro + 4.8 * dt);
  }

  maxSpeedKmh = Math.max(maxSpeedKmh, speedKmh);
  const speedMps = speedKmh / 3.6;
  distanceM += speedMps * dt;

  const endlessScale = activeCircuitKey === 'endless' ? 1 + Math.min(0.45, distanceM / 12000) : 1;
  score += speedMps * dt * (1.15 + combo * 0.14) * (canBoost ? 1.45 : 1) * endlessScale;

  const steerSpeed = 13.6 + (speedKmh / 292) * 3.8;
  playerVelX += (steerSmooth * steerSpeed - playerVelX) * Math.min(1, dt * 11);
  playerX += playerVelX * dt;

  if (playerX < -ROAD_HALF_CLAMP) {
    playerX = -ROAD_HALF_CLAMP;
    if (playerVelX < -2.2) spawnSparks(-ROAD_HALF_CLAMP - 1.0, 0.45, 0, 5);
    playerVelX = Math.max(0, playerVelX * -0.2);
  } else if (playerX > ROAD_HALF_CLAMP) {
    playerX = ROAD_HALF_CLAMP;
    if (playerVelX > 2.2) spawnSparks(ROAD_HALF_CLAMP + 1.0, 0.45, 0, 5);
    playerVelX = Math.min(0, playerVelX * -0.2);
  }

  playerCar.root.position.set(playerX, 0, 0);
  playerCar.root.rotation.y = -playerVelX * 0.017;

  if (invulnTimer > 0) {
    invulnTimer = Math.max(0, invulnTimer - dt);
    playerCar.root.visible = Math.floor(invulnTimer * 16) % 2 === 0 || invulnTimer === 0;
  } else {
    playerCar.root.visible = true;
  }

  if (comboTimer > 0) {
    comboTimer -= dt;
    if (comboTimer <= 0) {
      combo = 0;
      hudComboEl.hidden = true;
    }
  }

  const roadBump =
    fxState.suspension && speedKmh > 90
      ? Math.sin(distanceM * 0.55) * 0.022 + Math.sin(distanceM * 1.42) * 0.01
      : 0;
  suspension.update(dt, {
    steer: steerSmooth * (0.65 + (speedKmh / 292) * 0.45),
    accel: canBoost ? 1.15 : input.up ? 0.45 : 0.12,
    brake: braking ? 1.15 : 0,
    bump: roadBump,
    enabled: fxState.suspension,
  });

  playerCar.updateVisuals(dt, {
    speedMps,
    speedKmh,
    steer: steerSmooth,
    brake: braking,
    nitro: canBoost,
    suspension,
    fx: fxState,
    time: elapsedTime,
  });

  let farthestZ = -185;
  for (let i = 0; i < MAX_TRAFFIC; i += 1) {
    if (trafficList[i].z < farthestZ) farthestZ = trafficList[i].z;
  }

  for (let i = 0; i < MAX_TRAFFIC; i += 1) {
    const car = trafficList[i];
    if (!car.active) continue;
    const carSpeedMps = car.speedKmh / 3.6;
    const prevZ = car.z;
    car.z += (speedMps - carSpeedMps) * dt;
    car.wheelSpin -= (carSpeedMps * dt) / 0.36;

    const dx = Math.abs(playerX - car.x);
    const dz = Math.abs(car.z);

    if (dz < 4.05 && dx < 1.8) {
      handleCollision(car.x, car.z, car.speedKmh);
      car.z -= 4.5;
    } else if (
      !car.nearMissed &&
      prevZ < 0 &&
      car.z >= 0 &&
      dx >= 1.8 &&
      dx <= 3.55 &&
      speedKmh >= 132
    ) {
      car.nearMissed = true;
      triggerNearMiss(car.x, car.z);
    }

    if (car.z > 24) {
      farthestZ -= 30 + Math.random() * 16;
      respawnTrafficCar(car, Math.min(-180, farthestZ));
    }
  }

  let aheadCount = 0;
  for (let i = 0; i < rivalCars.length; i += 1) {
    const r = rivalCars[i];
    const distDiff = r.worldDistM - distanceM;
    const desiredSpeed =
      r.spec.baseSpeedKmh * activeCircuit.rivalPace +
      (distDiff < -45 ? 36 : distDiff > 95 ? -28 : 0) +
      Math.sin(elapsedTime * 0.9 + i * 2.1) * 12;

    r.speedKmh += (desiredSpeed - r.speedKmh) * Math.min(1, dt * 2.2);
    const rMps = r.speedKmh / 3.6;
    r.worldDistM += rMps * dt;
    const prevZ = r.z;
    r.z = -(r.worldDistM - distanceM);
    r.wheelSpin -= (rMps * dt) / 0.36;

    if (r.worldDistM > distanceM) aheadCount += 1;

    r.laneCooldown -= dt;
    if (r.laneCooldown <= 0) {
      let blocked = false;
      for (let t = 0; t < MAX_TRAFFIC; t += 1) {
        const tc = trafficList[t];
        if (tc.active && tc.lane === r.lane && tc.z < r.z && r.z - tc.z < 36) {
          blocked = true;
          break;
        }
      }
      if (blocked || Math.random() < 0.25) {
        const candidates = [0, 1, 2, 3].filter((l) => l !== r.lane);
        r.lane = candidates[Math.floor(Math.random() * candidates.length)];
        r.targetX = LANE_X[r.lane];
        r.laneCooldown = 1.4 + Math.random() * 1.4;
      } else {
        r.laneCooldown = 0.6;
      }
    }

    const prevX = r.x;
    r.x += (r.targetX - r.x) * Math.min(1, dt * 5.2);
    const latVel = (r.x - prevX) / Math.max(dt, 0.001);
    r.roll += (THREE.MathUtils.clamp(-latVel * 0.014, -0.1, 0.1) - r.roll) * Math.min(1, dt * 8);

    const visibleNow = r.z > -220 && r.z < 24;
    r.visible = visibleNow;
    r.visual.root.visible = visibleNow;
    if (visibleNow) {
      r.visual.root.position.set(r.x, 0, r.z);
      r.visual.chassisPivot.rotation.z = fxState.suspension ? r.roll : 0;
      r.visual.updateTrail(r.speedKmh, fxState);

      const dx = Math.abs(playerX - r.x);
      const dz = Math.abs(r.z);
      if (dz < 4.15 && dx < 1.82) {
        handleCollision(r.x, r.z, r.speedKmh);
      } else if (
        !r.nearMissed &&
        prevZ < 0 &&
        r.z >= 0 &&
        dx >= 1.82 &&
        dx <= 3.6 &&
        speedKmh >= 135
      ) {
        r.nearMissed = true;
        triggerNearMiss(r.x, r.z);
      } else if (r.z < -25) {
        r.nearMissed = false;
      }
    }
  }
  rank = aheadCount + 1;

  if (Number.isFinite(activeCircuit.distanceM) && distanceM >= activeCircuit.distanceM) {
    const ordinal = rank === 1 ? '1st' : rank === 2 ? '2nd' : rank === 3 ? '3rd' : '4th';
    finishRace(
      true,
      `Cleared ${activeCircuit.name} in ${ordinal} place at ${Math.round(maxSpeedKmh)} km/h peak speed!`
    );
  }

  audio.updateEngine({
    speedKmh,
    nitroActive: canBoost,
    brakeIntensity: braking,
    steerIntensity: Math.abs(steerSmooth),
    active: true,
  });
}

function stepReadyPreview(dt) {
  const previewSpeedKmh = 134;
  const speedMps = previewSpeedKmh / 3.6;
  distanceM += speedMps * dt;
  playerX = Math.sin(elapsedTime * 0.45) * 1.45;
  const steerDemo = Math.cos(elapsedTime * 0.45) * 0.35;

  playerCar.root.position.set(playerX, 0, 0);
  playerCar.root.rotation.y = -steerDemo * 0.05;
  suspension.update(dt, {
    steer: steerDemo,
    accel: 0.25,
    brake: 0,
    bump: Math.sin(distanceM * 0.5) * 0.015,
    enabled: fxState.suspension,
  });
  playerCar.updateVisuals(dt, {
    speedMps,
    speedKmh: previewSpeedKmh,
    steer: steerDemo,
    brake: 0,
    nitro: false,
    suspension,
    fx: fxState,
    time: elapsedTime,
  });

  for (let i = 0; i < MAX_TRAFFIC; i += 1) {
    const car = trafficList[i];
    car.z += (speedMps - 28) * dt;
    car.wheelSpin -= (28 * dt) / 0.36;
    if (car.z > 22) car.z = -210 - Math.random() * 40;
  }

  for (let i = 0; i < rivalCars.length; i += 1) {
    const r = rivalCars[i];
    r.z = -26 - i * 24;
    r.x = LANE_X[i === 0 ? 0 : i === 1 ? 2 : 3];
    r.wheelSpin -= (speedMps * dt) / 0.36;
    r.visible = true;
    r.visual.root.visible = true;
    r.visual.root.position.set(r.x, 0, r.z);
    r.visual.updateTrail(previewSpeedKmh, fxState);
  }

  audio.updateEngine({ active: false });
}

function updateCamera(dt) {
  if (status === 'ready') {
    const orbitX = playerX + Math.sin(elapsedTime * 0.42) * 3.1;
    const orbitZ = 7.4 + Math.cos(elapsedTime * 0.42) * 0.85;
    camera.position.lerp(
      cameraTargetPos.set(orbitX, 2.75, orbitZ),
      Math.min(1, dt * 4.5)
    );
    camera.lookAt(playerX * 0.7, 0.95, -8);
    if (Math.abs(camera.fov - 58) > 0.1) {
      camera.fov += (58 - camera.fov) * Math.min(1, dt * 6);
      camera.updateProjectionMatrix();
    }
    return;
  }

  const speedRatio = Math.max(0, Math.min(1, (speedKmh - 100) / 192));
  const targetFov = fxState.motionblur
    ? 60 + speedRatio * 14 + (nitroWasActive ? 4 : 0)
    : 60;
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6.5);
    camera.updateProjectionMatrix();
  }

  impactShake = Math.max(0, impactShake - dt * 1.8);
  const speedJitter = fxState.motionblur && speedKmh > 215 ? (speedKmh - 215) * 0.00055 : 0;
  const shakeX = (Math.random() - 0.5) * (impactShake * 0.45 + speedJitter);
  const shakeY = (Math.random() - 0.5) * (impactShake * 0.32 + speedJitter);

  const camTargetX = playerX * 0.78 + steerSmooth * 0.52 + shakeX;
  const camTargetY = 3.05 + (nitroWasActive ? -0.18 : 0) + shakeY;
  const camTargetZ = 7.65 + (nitroWasActive ? 0.65 : 0);

  camera.position.x += (camTargetX - camera.position.x) * Math.min(1, dt * 9.5);
  camera.position.y += (camTargetY - camera.position.y) * Math.min(1, dt * 8.0);
  camera.position.z += (camTargetZ - camera.position.z) * Math.min(1, dt * 7.5);
  camera.lookAt(playerX * 0.85, 1.05, -24);
}

const cameraTargetPos = new THREE.Vector3();

function resizeRenderer() {
  const stage =
    window.GamesParkLandscape && typeof window.GamesParkLandscape.getStageSize === 'function'
      ? window.GamesParkLandscape.getStageSize(worldEl)
      : { width: worldEl.clientWidth || window.innerWidth, height: worldEl.clientHeight || window.innerHeight };

  const w = Math.max(1, Math.round(stage.width));
  const h = Math.max(1, Math.round(stage.height));
  qualityProfile = getQualityProfile();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualityProfile.dprCap || 1.5));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  screenFx.resize(w, h);
}

function applyQualityProfile(profile) {
  qualityProfile = profile || getQualityProfile();
  resizeRenderer();
  applyAllFx();
}

function bindGraphicsGovernor() {
  if (!window.GamesParkGraphics) return;
  if (!fpsGovernor) {
    fpsGovernor = window.GamesParkGraphics.createFpsGovernor({
      thresholdFps: 44,
      windowMs: 2200,
      onStepDown(profile) {
        applyQualityProfile(profile);
      },
    });
    window.GamesParkGraphics.onChange((profile) => {
      applyQualityProfile(profile);
    });
  }
  applyQualityProfile(window.GamesParkGraphics.getProfile());
}

let lastFrameMs = performance.now();
let rafId = 0;

function animate(now) {
  rafId = requestAnimationFrame(animate);
  if (contextLost) return;

  const rawDt = (now - lastFrameMs) / 1000;
  lastFrameMs = now;
  const dt = Math.min(0.05, Math.max(0.001, rawDt));
  elapsedTime += dt;

  if (fpsGovernor) {
    currentFps = Math.round(fpsGovernor.sample(rawDt));
  } else if (rawDt > 0 && rawDt < 0.25) {
    currentFps = Math.round(currentFps * 0.9 + (1 / rawDt) * 0.1);
  }

  if (status === 'playing') {
    stepGameplay(dt);
    updateHudReadout();
  } else if (status === 'ready') {
    stepReadyPreview(dt);
  } else {
    audio.updateEngine({ active: false });
  }

  if (calloutTimer > 0) {
    calloutTimer -= dt;
    if (calloutTimer <= 0) calloutEl.hidden = true;
  }

  const roadRepeatPerM = 28 / 340;
  const texOffY = (distanceM * roadRepeatPerM) % 1;
  roadPbr.map.offset.y = texOffY;
  roadPbr.normalMap.offset.y = texOffY;
  roadPbr.roughnessMap.offset.y = texOffY;

  corridor.updateScroll(distanceM, activeCircuit);
  npcBatch.syncBatch(trafficList, rivalCars, fxState, status === 'ready' ? 134 : speedKmh);
  rain.update(dt, playerX * 0.4, -18, (status === 'playing' ? speedKmh : 120) / 3.6);
  updateSparks(dt);
  updateCamera(dt);

  renderer.render(scene, camera);

  const liveSpeedRatio =
    status === 'playing' ? Math.max(0, Math.min(1, (speedKmh - 95) / 197)) : 0.22;
  const activeNeon = NEON_COLORS[saveData.selectedNeon] || NEON_COLORS.cyan;
  screenFx.render(dt, {
    motionBlur: fxState.motionblur && status === 'playing',
    speedRatio: liveSpeedRatio,
    speedColor: nitroWasActive ? activeNeon.css : 'rgba(130,220,255,0.44)',
    windshieldDrops: fxState.hdri && activeCircuit.rainRatio > 0.25,
    colorGrading: fxState.hdri,
    gradePreset: 'night-highway',
  });
}

function bindTouchButton(selector, keyName) {
  const btn = document.querySelector(selector);
  if (!btn) return;
  const activeIds = new Set();

  const press = (e) => {
    e.preventDefault();
    audio.unlock();
    activeIds.add(e.pointerId ?? 0);
    input[keyName] = true;
    btn.classList.add('is-pressed');
  };

  const release = (e) => {
    e.preventDefault();
    activeIds.delete(e.pointerId ?? 0);
    if (activeIds.size === 0) {
      input[keyName] = false;
      btn.classList.remove('is-pressed');
    }
  };

  btn.addEventListener('pointerdown', press);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  btn.addEventListener('lostpointercapture', release);
}

bindTouchButton('[data-touch="left"]', 'left');
bindTouchButton('[data-touch="right"]', 'right');
bindTouchButton('[data-touch="boost"]', 'boost');
bindTouchButton('[data-touch="brake"]', 'brake');

window.addEventListener('keydown', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.left = true;
  else if (e.code === 'ArrowRight' || e.code === 'KeyD') input.right = true;
  else if (e.code === 'ArrowUp' || e.code === 'KeyW') input.up = true;
  else if (e.code === 'ArrowDown' || e.code === 'KeyS') input.brake = true;
  else if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    if (status === 'playing') e.preventDefault();
    input.boost = true;
  } else if (e.code === 'KeyP' || e.code === 'Escape') {
    if (status === 'playing') pauseGame();
    else if (status === 'paused') resumeGame();
  } else if (e.code === 'KeyM') {
    saveData.muted = audio.toggleMuted();
    syncAudioUi();
    persistSave();
  } else if (e.code === 'KeyR' && (status === 'playing' || status === 'paused' || status === 'victory' || status === 'gameover')) {
    startGame();
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.left = false;
  else if (e.code === 'ArrowRight' || e.code === 'KeyD') input.right = false;
  else if (e.code === 'ArrowUp' || e.code === 'KeyW') input.up = false;
  else if (e.code === 'ArrowDown' || e.code === 'KeyS') input.brake = false;
  else if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.boost = false;
});

circuitPillsEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-circuit]');
  if (!btn) return;
  audio.unlock();
  audio.playUiClick();
  setCircuit(btn.dataset.circuit === 'endless' ? 'endless' : Number(btn.dataset.circuit));
});

kitPillsEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-kit]');
  if (!btn) return;
  audio.unlock();
  audio.playUiClick();
  setKit(btn.dataset.kit);
});

neonPillsEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-neon]');
  if (!btn) return;
  audio.unlock();
  audio.playUiClick();
  setNeon(btn.dataset.neon);
});

platePillsEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-plate]');
  if (!btn) return;
  audio.unlock();
  audio.playUiClick();
  setPlate(btn.dataset.plate);
});

btnStart.addEventListener('click', () => startGame());
btnPreviewBefore.addEventListener('click', () => {
  audio.unlock();
  audio.playUiClick();
  const allOn = Object.values(fxState).every(Boolean);
  setFxAll(!allOn);
});
btnPause.addEventListener('click', () => pauseGame());
btnResume.addEventListener('click', () => resumeGame());
btnRestart.addEventListener('click', () => startGame());
btnPauseRestart.addEventListener('click', () => startGame());
btnPauseReset.addEventListener('click', () => resetToTitle());
btnEndRestart.addEventListener('click', () => startGame());
btnEndReset.addEventListener('click', () => resetToTitle());
btnEndNext.addEventListener('click', () => {
  if (typeof activeCircuitKey === 'number' && activeCircuitKey < 3) {
    startGame(activeCircuitKey + 1);
  }
});

btnMute.addEventListener('click', () => {
  audio.unlock();
  saveData.muted = audio.toggleMuted();
  syncAudioUi();
  persistSave();
});

btnTouchToggle.addEventListener('click', () => {
  audio.unlock();
  audio.playUiClick();
  const isTouchEnv = document.documentElement.getAttribute('data-gp-touch') === 'true';
  if (isTouchEnv) {
    const nextOff = !document.body.classList.contains('touch-forced-off');
    document.body.classList.toggle('touch-forced-off', nextOff);
    btnTouchToggle.setAttribute('aria-pressed', String(!nextOff));
  } else {
    const nextOn = !document.body.classList.contains('touch-forced-on');
    document.body.classList.toggle('touch-forced-on', nextOn);
    btnTouchToggle.setAttribute('aria-pressed', String(nextOn));
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    input.left = false;
    input.right = false;
    input.up = false;
    input.brake = false;
    input.boost = false;
    if (status === 'playing') {
      pauseGame();
    } else {
      audio.setPaused(true);
    }
  }
});

bindWebGLRecovery(
  canvas,
  () => {
    contextLost = true;
    if (status === 'playing') pauseGame();
    showCallout('WEBGL CONTEXT LOST — RECOVERING...', true, 3.0);
  },
  () => {
    contextLost = false;
    hdri.dispose();
    hdri = createNightHdriDome(renderer, 'night-highway');
    applyAllFx();
    resizeRenderer();
    showCallout('GRAPHICS RESTORED', false, 1.4);
  }
);

window.addEventListener('resize', resizeRenderer);
if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onChange === 'function') {
  window.GamesParkLandscape.onChange(() => resizeRenderer());
}

storage.attachLifecycleFlush(() => ({
  ...saveData,
  bestScore: Math.max(saveData.bestScore, Math.floor(score)),
  bestSpeedKmh: Math.max(saveData.bestSpeedKmh, Math.round(maxSpeedKmh)),
  bestDistanceM: Math.max(saveData.bestDistanceM, Math.floor(distanceM)),
  bestCombo: Math.max(saveData.bestCombo, maxCombo),
  lastPlayed: Date.now(),
}));

void storage.hydrate((recovered) => {
  saveData = recovered;
  playerCar.setKit(saveData.selectedKit);
  playerCar.setNeon(saveData.selectedNeon);
  playerCar.setPlate(saveData.selectedPlate);
  setCircuit(saveData.selectedCircuit);
  audio.setMuted(saveData.muted);
  syncAudioUi();
  syncGaragePills();
  syncReadyStats();
});

setCircuit(saveData.selectedCircuit);
syncAudioUi();
syncGaragePills();
syncReadyStats();
resetRaceVariables();
speedKmh = 128;
updateHudReadout();
applyAllFx();
resizeRenderer();

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bindGraphicsGovernor, { once: true });
} else {
  bindGraphicsGovernor();
}
setTimeout(bindGraphicsGovernor, 150);

function getState() {
  return {
    status,
    circuit: activeCircuitKey,
    circuitName: activeCircuit.name,
    mode: activeCircuitKey === 'endless' ? 'endless' : 'circuit',
    score: Math.floor(score),
    bestScore: saveData.bestScore,
    speedKmh: Math.round(speedKmh),
    maxSpeedKmh: Math.round(maxSpeedKmh),
    distanceM: Math.floor(distanceM),
    targetDistanceM: Number.isFinite(activeCircuit.distanceM) ? activeCircuit.distanceM : null,
    rank,
    combo,
    maxCombo,
    nearMisses: nearMissCount,
    nitro: Math.round(nitro),
    hull: Math.round(hull),
    plate: saveData.selectedPlate,
    neon: saveData.selectedNeon,
    kit: saveData.selectedKit,
    fx: { ...fxState },
    renderer: getRendererStats(renderer),
    fps: currentFps,
  };
}

function getStats() {
  const renderStats = getRendererStats(renderer);
  return {
    ...saveData,
    drawCalls: renderStats.calls,
    triangles: renderStats.triangles,
    geometries: renderStats.geometries,
    textures: renderStats.textures,
    fps: currentFps,
  };
}

window.__GA__ = {
  version: 1,
  getState,
  start: startGame,
  reset: resetToTitle,
  getStats,
  setFxAll,
  toggleFx,
  setPlate,
  setNeon,
};

lastFrameMs = performance.now();
rafId = requestAnimationFrame(animate);

window.addEventListener('beforeunload', () => {
  if (rafId) cancelAnimationFrame(rafId);
  audio.dispose();
  screenFx.dispose();
  rain.dispose();
  hdri.dispose();
  playerCar.dispose();
  rivalCars.forEach((r) => r.visual.dispose());
  npcBatch.dispose();
  sharedVehicles.dispose();
  renderer.dispose();
});
