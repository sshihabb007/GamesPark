import {
  THREE,
  getQualityProfile,
  createCinemaRenderer,
  bindWebGLRecovery,
  getRendererStats,
  buildBiomeHdriEnvironment,
  createShadowSunRig,
  createDirectionalPlanarManager,
  createTireVfxPool,
  createRealismPostPipeline,
  buildRealismAuditReport,
} from '../../../js/three-realism-suite.js';
import {
  JETS,
  JET_BY_ID,
  buildAircraftRig,
  buildEnemyJetRig,
  buildCockpitRig,
  setAircraftPbrState,
} from './aircraft.js';
import { createArchipelagoWorld } from './archipelago-world.js';
import { MODES, createFlightSimulation } from './flight-physics.js';
import { TomcatAudio } from './audio.js';
import { TomcatStorage, VALID_QUALITIES } from './storage.js';

window.__GA_READY__ = false;

const CAMERA_MODES = ['chase', 'cockpit', 'dogfight'];
const FX_CORE_KEYS = ['noise', 'normals', 'roughness', 'hdri', 'shadows', 'planar', 'particles', 'postfx'];
const RETRO_PIXEL_SCALE = 2.6;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function detectTouchDevice() {
  if (window.GamesParkLandscape && typeof window.GamesParkLandscape.isTouchDevice === 'function') {
    return window.GamesParkLandscape.isTouchDevice();
  }
  return Boolean(
    window.matchMedia?.('(pointer: coarse)').matches ||
      (navigator && navigator.maxTouchPoints > 0)
  );
}

const worldEl = document.getElementById('world');
const canvas = document.getElementById('game-canvas');

const btnHub = document.getElementById('btn-hub');
const hudModeEl = document.getElementById('hud-mode');
const hudScoreEl = document.getElementById('hud-score');
const hudKillsEl = document.getElementById('hud-kills');
const hudHullEl = document.getElementById('hud-hull');
const hudHullFillEl = document.getElementById('hud-hull-fill');
const hudWaveEl = document.getElementById('hud-wave');

const hudSpeedEl = document.getElementById('hud-speed');
const hudAltEl = document.getElementById('hud-alt');
const hudSweepEl = document.getElementById('hud-sweep');
const btnCam = document.getElementById('btn-cam');
const btnQuality = document.getElementById('btn-quality');
const btnAudio = document.getElementById('btn-audio');
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnRestart = document.getElementById('btn-restart');
const btnPause = document.getElementById('btn-pause');

const cockpitHudEl = document.getElementById('cockpit-hud');
const hudCallsignEl = document.getElementById('hud-callsign');
const hudHeadingTapeEl = document.getElementById('hud-heading-tape');
const headingTrackEl = hudHeadingTapeEl ? hudHeadingTapeEl.querySelector('.heading-track') : null;
const hudHeadingValEl = document.getElementById('hud-heading-val');
const hudMachEl = document.getElementById('hud-mach');
const hudGforceEl = document.getElementById('hud-gforce');
const cockpitSpdEl = document.getElementById('cockpit-spd');
const cockpitAltEl = document.getElementById('cockpit-alt');
const hudPitchGroupEl = document.getElementById('hud-pitch-group');

const hudLockBoxEl = document.getElementById('hud-lock-box');
const hudLockLabelEl = document.getElementById('hud-lock-label');

const radarCanvas = document.getElementById('radar-canvas');
const radarCtx = radarCanvas ? radarCanvas.getContext('2d') : null;
const hudMissilesEl = document.getElementById('hud-missiles');
const hudFlaresEl = document.getElementById('hud-flares');
const hudAfterburnerEl = document.getElementById('hud-afterburner');
const hudAfterburnerFillEl = document.getElementById('hud-afterburner-fill');

const fxToggleBtn = document.getElementById('fx-toggle-btn');
const fxCountEl = document.getElementById('fx-count');
const fxPanelEl = document.getElementById('fx-panel');
const btnFxAllOn = document.getElementById('btn-fx-all-on');
const btnFxClassic = document.getElementById('btn-fx-classic');
const fxRetroPixelEl = document.getElementById('fx-retro-pixel');
const fxCheckboxes = {};
for (let i = 0; i < FX_CORE_KEYS.length; i += 1) {
  const key = FX_CORE_KEYS[i];
  fxCheckboxes[key] = document.getElementById(`fx-${key}`);
}

const combatToastEl = document.getElementById('combat-toast');
const touchControlsEl = document.getElementById('touch-controls');

const startModalEl = document.getElementById('start-modal');
const jetGridEl = document.getElementById('jet-grid');
const jetTaglineEl = document.getElementById('jet-tagline');
const jetStatSpeedEl = document.getElementById('jet-stat-speed');
const jetValSpeedEl = document.getElementById('jet-val-speed');
const jetStatAgilityEl = document.getElementById('jet-stat-agility');
const jetValAgilityEl = document.getElementById('jet-val-agility');
const jetStatFirepowerEl = document.getElementById('jet-stat-firepower');
const jetValFirepowerEl = document.getElementById('jet-val-firepower');
const modePillsEl = document.getElementById('mode-pills');
const btnStart = document.getElementById('btn-start');
const readyBestScoreEl = document.getElementById('ready-best-score');
const readyTotalKillsEl = document.getElementById('ready-total-kills');
const readyHighestWaveEl = document.getElementById('ready-highest-wave');
const readyRingsClearedEl = document.getElementById('ready-rings-cleared');

const pauseModalEl = document.getElementById('pause-modal');
const pauseModeLabelEl = document.getElementById('pause-mode-label');
const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnPauseHangar = document.getElementById('btn-pause-hangar');

const finishModalEl = document.getElementById('finish-modal');
const finishKickerEl = document.getElementById('finish-kicker');
const finishTitleEl = document.getElementById('finish-title');
const finishSubEl = document.getElementById('finish-sub');
const finishScoreEl = document.getElementById('finish-score');
const finishKillsEl = document.getElementById('finish-kills');
const finishWaveEl = document.getElementById('finish-wave');
const finishRingsEl = document.getElementById('finish-rings');
const finishBestScoreEl = document.getElementById('finish-best-score');
const btnFinishRestart = document.getElementById('btn-finish-restart');
const btnFinishHangar = document.getElementById('btn-finish-hangar');

const storage = new TomcatStorage();
let saveData = storage.load();
let selectedJetId = JET_BY_ID[saveData.selectedJet] ? saveData.selectedJet : 'f14-tomcat';
let selectedMode = MODES[saveData.selectedMode] ? saveData.selectedMode : 'dogfight';
let qualityTier = VALID_QUALITIES.includes(saveData.qualityTier) ? saveData.qualityTier : getQualityProfile().tier;
let retroPixel = Boolean(saveData.retroPixel);
let cameraMode = 'chase';
let phase = 'ready';
let elapsedTime = 0;
let currentFps = 60;
let contextLost = false;
let toastTimer = 0;
let smoothedMotionStrength = 0;
let cameraSnapped = false;
let fpsGovernor = null;

const fxState = {
  noise: true,
  normals: true,
  roughness: true,
  hdri: true,
  shadows: true,
  planar: true,
  particles: true,
  postfx: true,
};

const audio = new TomcatAudio(saveData.muted);
const renderer = createCinemaRenderer(canvas, { exposure: 1.12 });
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xe69468, 0.00052);

const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.14, 7800);

let env = buildBiomeHdriEnvironment(renderer, scene, 'california-sunset', {
  radius: 6400,
  intensity: 1.24,
  clouds: true,
  cloudCount: 38,
  cloudMinY: 580,
  cloudMaxY: 860,
  cloudSpread: 2800,
});

const shadowRig = createShadowSunRig(scene, qualityTier, {
  renderer,
  preset: 'california-sunset',
  sunDir: env.sunDir,
  sunColor: 0xffc684,
  sunIntensity: 2.55,
  hemiSky: 0xffb388,
  hemiGround: 0x2c243a,
  hemiIntensity: 0.62,
  ambientColor: 0x6a555e,
  ambientIntensity: 0.12,
  frustumRadius: 46,
  lightDistance: 115,
  lookAhead: 10,
  minSunY: 0.28,
  near: 6,
  far: 260,
});

const world = createArchipelagoWorld({ sunDir: env.sunDir });
scene.add(world.group);

const planarManager = createDirectionalPlanarManager(renderer, qualityTier);
world.initPlanarReflections(planarManager);

const tireVfx = createTireVfxPool(scene, qualityTier);

const postPipeline = createRealismPostPipeline(renderer, scene, camera, {
  tier: qualityTier,
  gradePreset: 'california-sunset',
  bloomEnabled: true,
  bloomStrength: 0.44,
  threshold: 1.26,
  motionEnabled: true,
  colorGradingEnabled: true,
  sunShaftsEnabled: true,
  ssaoEnabled: true,
  fxaaEnabled: true,
  ssaoStrength: 0.62,
  ssaoRadius: 0.85,
  aerialStrength: 0.26,
  aerialColor: 0xe69468,
  aerialStart: 220,
  aerialEnd: 1850,
  pixelScale: retroPixel ? RETRO_PIXEL_SCALE : 0.0,
});

const playerAnchor = new THREE.Group();
scene.add(playerAnchor);

const jetRigs = {};
for (let i = 0; i < JETS.length; i += 1) {
  const rig = buildAircraftRig(JETS[i].id);
  rig.root.visible = JETS[i].id === selectedJetId;
  playerAnchor.add(rig.root);
  jetRigs[JETS[i].id] = rig;
}

const cockpitRig = buildCockpitRig();
scene.add(cockpitRig.root);

const enemyRigPool = [];
for (let i = 0; i < 10; i += 1) {
  const rig = buildEnemyJetRig(i === 0);
  rig.root.visible = false;
  scene.add(rig.root);
  enemyRigPool.push(rig);
}

function createFireballPuffTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  const g = ctx.createRadialGradient(128, 128, 6, 128, 128, 122);
  g.addColorStop(0, 'rgba(255, 255, 236, 1.0)');
  g.addColorStop(0.24, 'rgba(255, 208, 96, 0.96)');
  g.addColorStop(0.54, 'rgba(248, 108, 28, 0.78)');
  g.addColorStop(0.80, 'rgba(180, 38, 14, 0.34)');
  g.addColorStop(1, 'rgba(80, 12, 6, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const dist = 28 + (i % 3) * 18;
    const lx = 128 + Math.cos(a) * dist;
    const ly = 128 + Math.sin(a) * dist;
    const lr = 34 + (i % 4) * 11;
    const lg = ctx.createRadialGradient(lx, ly, 4, lx, ly, lr);
    lg.addColorStop(0, 'rgba(255, 224, 120, 0.55)');
    lg.addColorStop(0.55, 'rgba(235, 92, 22, 0.25)');
    lg.addColorStop(1, 'rgba(120, 24, 8, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createBillowSmokeTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  const lobes = [
    [128, 128, 92, 0.62],
    [94, 114, 68, 0.48],
    [164, 118, 66, 0.48],
    [118, 158, 64, 0.46],
    [152, 154, 62, 0.44],
    [126, 92, 60, 0.46],
  ];
  for (let i = 0; i < lobes.length; i += 1) {
    const [cx, cy, r, a] = lobes[i];
    const g = ctx.createRadialGradient(cx - r * 0.16, cy - r * 0.2, r * 0.08, cx, cy, r);
    g.addColorStop(0, `rgba(245, 242, 238, ${a})`);
    g.addColorStop(0.52, `rgba(178, 172, 170, ${a * 0.72})`);
    g.addColorStop(0.84, `rgba(105, 98, 102, ${a * 0.25})`);
    g.addColorStop(1, 'rgba(60, 56, 62, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createShockwaveRingTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  const g = ctx.createRadialGradient(128, 128, 64, 128, 128, 126);
  g.addColorStop(0.0, 'rgba(255, 224, 148, 0.0)');
  g.addColorStop(0.42, 'rgba(255, 224, 148, 0.0)');
  g.addColorStop(0.64, 'rgba(255, 214, 128, 0.36)');
  g.addColorStop(0.76, 'rgba(255, 248, 224, 0.96)');
  g.addColorStop(0.85, 'rgba(255, 198, 104, 0.42)');
  g.addColorStop(1.0, 'rgba(255, 160, 64, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const CONTRAIL_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CONTRAIL_FRAG = `
  varying vec2 vUv;
  void main() {
    float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
    float core = pow(clamp(across, 0.0, 1.0), 2.1);
    float headFade = smoothstep(0.0, 0.07, vUv.y);
    float tailFade = pow(clamp(1.0 - vUv.y, 0.0, 1.0), 1.65);
    float alpha = core * headFade * tailFade * 0.38;
    if (alpha < 0.008) discard;
    gl_FragColor = vec4(vec3(0.98, 0.95, 0.92), alpha);
  }
`;

function createCombatVfxRenderer() {
  const vfxGroup = new THREE.Group();
  const fireTex = createFireballPuffTexture();
  const smokeTex = createBillowSmokeTexture();
  const ringTex = createShockwaveRingTexture();

  const tracerGeo = new THREE.BoxGeometry(0.28, 0.28, 9.5);
  const tracerMat = new THREE.MeshBasicMaterial({
    color: 0xffd26a,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const tracerMesh = new THREE.InstancedMesh(tracerGeo, tracerMat, 128);
  tracerMesh.frustumCulled = false;

  const mslGeo = new THREE.CylinderGeometry(0.22, 0.22, 4.2, 8);
  mslGeo.rotateX(Math.PI * 0.5);
  const mslMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.6 });
  const mslMesh = new THREE.InstancedMesh(mslGeo, mslMat, 32);
  mslMesh.frustumCulled = false;

  const flareGeo = new THREE.SphereGeometry(1.15, 8, 8);
  const flareMat = new THREE.MeshBasicMaterial({
    color: 0xfff5c2,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flareMesh = new THREE.InstancedMesh(flareGeo, flareMat, 64);
  flareMesh.frustumCulled = false;

  const fireGeo = new THREE.PlaneGeometry(2.1, 2.1);
  const fireMat = new THREE.MeshBasicMaterial({
    map: fireTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const fireMesh = new THREE.InstancedMesh(fireGeo, fireMat, 180);
  fireMesh.frustumCulled = false;

  const smokeGeo = new THREE.PlaneGeometry(2.1, 2.1);
  const smokeMat = new THREE.MeshBasicMaterial({
    map: smokeTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const smokeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, 320);
  smokeMesh.frustumCulled = false;

  const ringGeo = new THREE.PlaneGeometry(2.0, 2.0);
  const ringMat = new THREE.MeshBasicMaterial({
    map: ringTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ringMesh = new THREE.InstancedMesh(ringGeo, ringMat, 32);
  ringMesh.frustumCulled = false;

  const initCol = new THREE.Color(0xffffff);
  fireMesh.setColorAt(0, initCol);
  smokeMesh.setColorAt(0, initCol);
  ringMesh.setColorAt(0, initCol);
  fireMesh.count = 0;
  smokeMesh.count = 0;
  ringMesh.count = 0;
  tracerMesh.count = 0;
  mslMesh.count = 0;
  flareMesh.count = 0;

  const MAX_SMOKE = 320;
  const smokeX = new Float32Array(MAX_SMOKE);
  const smokeY = new Float32Array(MAX_SMOKE);
  const smokeZ = new Float32Array(MAX_SMOKE);
  const smokeVx = new Float32Array(MAX_SMOKE);
  const smokeVy = new Float32Array(MAX_SMOKE);
  const smokeVz = new Float32Array(MAX_SMOKE);
  const smokeAge = new Float32Array(MAX_SMOKE);
  const smokeLife = new Float32Array(MAX_SMOKE);
  const smokeS0 = new Float32Array(MAX_SMOKE);
  const smokeS1 = new Float32Array(MAX_SMOKE);
  const smokeR = new Float32Array(MAX_SMOKE);
  const smokeG = new Float32Array(MAX_SMOKE);
  const smokeB = new Float32Array(MAX_SMOKE);
  let smokeCount = 0;

  function spawnSmoke(x, y, z, vx, vy, vz, s0, s1, life, hex) {
    let idx = smokeCount;
    if (smokeCount >= MAX_SMOKE) {
      idx = Math.floor(Math.random() * MAX_SMOKE);
    } else {
      smokeCount += 1;
    }
    smokeX[idx] = x;
    smokeY[idx] = y;
    smokeZ[idx] = z;
    smokeVx[idx] = vx;
    smokeVy[idx] = vy;
    smokeVz[idx] = vz;
    smokeAge[idx] = 0;
    smokeLife[idx] = life;
    smokeS0[idx] = s0;
    smokeS1[idx] = s1;
    _col.setHex(hex);
    smokeR[idx] = _col.r;
    smokeG[idx] = _col.g;
    smokeB[idx] = _col.b;
  }

  const RIBBON_SEGS = 42;
  function createContrailRibbon() {
    const pos = new Float32Array(RIBBON_SEGS * 2 * 3);
    const uvs = new Float32Array(RIBBON_SEGS * 2 * 2);
    const indices = [];
    for (let i = 0; i < RIBBON_SEGS; i += 1) {
      const t = i / (RIBBON_SEGS - 1);
      uvs[i * 4] = 0;
      uvs[i * 4 + 1] = t;
      uvs[i * 4 + 2] = 1;
      uvs[i * 4 + 3] = t;
    }
    for (let i = 0; i < RIBBON_SEGS - 1; i += 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    const mat = new THREE.ShaderMaterial({
      vertexShader: CONTRAIL_VERT,
      fragmentShader: CONTRAIL_FRAG,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    const pts = [];
    for (let i = 0; i < RIBBON_SEGS; i += 1) {
      pts.push(new THREE.Vector3());
    }
    return { mesh, geo, pos, pts, initialized: false };
  }

  const ribbonL = createContrailRibbon();
  const ribbonR = createContrailRibbon();
  vfxGroup.add(tracerMesh, mslMesh, flareMesh, fireMesh, smokeMesh, ringMesh, ribbonL.mesh, ribbonR.mesh);
  scene.add(vfxGroup);

  const _m4 = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _s = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  const _fwd = new THREE.Vector3(0, 0, 1);
  const _col = new THREE.Color();
  const _tipL = new THREE.Vector3();
  const _tipR = new THREE.Vector3();
  const _side = new THREE.Vector3();
  const _camLook = new THREE.Matrix4();

  function resetContrails() {
    ribbonL.initialized = false;
    ribbonR.initialized = false;
  }

  function updateRibbon(ribbon, worldTip, rightVec, activeWidth) {
    if (!ribbon.initialized) {
      for (let i = 0; i < RIBBON_SEGS; i += 1) {
        ribbon.pts[i].copy(worldTip);
      }
      ribbon.initialized = true;
    } else {
      for (let i = RIBBON_SEGS - 1; i > 0; i -= 1) {
        ribbon.pts[i].copy(ribbon.pts[i - 1]);
      }
      ribbon.pts[0].copy(worldTip);
    }

    const arr = ribbon.pos;
    for (let i = 0; i < RIBBON_SEGS; i += 1) {
      const t = i / (RIBBON_SEGS - 1);
      const w = activeWidth * (0.18 + Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5) * 1.15) * (1 - t * 0.35);
      const pt = ribbon.pts[i];
      const o = i * 6;
      arr[o] = pt.x - rightVec.x * w;
      arr[o + 1] = pt.y - rightVec.y * w;
      arr[o + 2] = pt.z - rightVec.z * w;
      arr[o + 3] = pt.x + rightVec.x * w;
      arr[o + 4] = pt.y + rightVec.y * w;
      arr[o + 5] = pt.z + rightVec.z * w;
    }
    ribbon.geo.attributes.position.needsUpdate = true;
  }

  function burstExplosionSmoke(x, y, z, scale = 1.0) {
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2 + Math.random() * 0.4;
      const el = (Math.random() - 0.35) * 1.05;
      const spd = (12 + Math.random() * 24) * scale;
      spawnSmoke(
        x + (Math.random() - 0.5) * 10 * scale,
        y + (Math.random() - 0.5) * 10 * scale,
        z + (Math.random() - 0.5) * 10 * scale,
        Math.cos(a) * Math.cos(el) * spd,
        Math.sin(el) * spd + 10,
        Math.sin(a) * Math.cos(el) * spd,
        6.5 * scale,
        28.0 * scale,
        1.7 + Math.random() * 1.1,
        i < 7 ? 0x2d2428 : i < 12 ? 0x5c423c : 0xa6643a
      );
      tireVfx.emitPlume(
        x,
        y,
        z,
        Math.cos(a) * spd * 0.85,
        Math.abs(Math.sin(el)) * spd + 12,
        Math.sin(a) * spd * 0.85,
        i < 9 ? 'sparks' : 'smoke',
        1.0
      );
    }
  }

  function update(dt, snap, activeRig, particlesEnabled) {
    vfxGroup.visible = Boolean(particlesEnabled);
    if (!particlesEnabled) {
      tracerMesh.count = 0;
      mslMesh.count = 0;
      flareMesh.count = 0;
      fireMesh.count = 0;
      smokeMesh.count = 0;
      ringMesh.count = 0;
      return;
    }

    const projs = snap.projectiles;
    let tc = 0;
    for (let i = 0; i < projs.length && tc < 128; i += 1) {
      const p = projs[i];
      _dir.copy(p.vel).normalize();
      _q.setFromUnitVectors(_fwd, _dir);
      _s.set(1, 1, 1);
      _m4.compose(p.pos, _q, _s);
      tracerMesh.setMatrixAt(tc, _m4);
      tc += 1;
    }
    tracerMesh.count = tc;
    tracerMesh.instanceMatrix.needsUpdate = true;

    const msls = snap.missiles;
    let mc = 0;
    for (let i = 0; i < msls.length && mc < 32; i += 1) {
      const m = msls[i];
      _dir.copy(m.vel).normalize();
      _q.setFromUnitVectors(_fwd, _dir);
      _s.set(1, 1, 1);
      _m4.compose(m.pos, _q, _s);
      mslMesh.setMatrixAt(mc, _m4);
      mc += 1;

      const spiral = m.age * 24 + m.spiralPhase;
      _side.crossVectors(_dir, _up);
      if (_side.lengthSq() < 0.01) _side.set(1, 0, 0);
      _side.normalize();
      spawnSmoke(
        m.pos.x - _dir.x * 2.5 + _side.x * Math.cos(spiral) * 1.4,
        m.pos.y - _dir.y * 2.5 + Math.sin(spiral) * 1.4,
        m.pos.z - _dir.z * 2.5 + _side.z * Math.cos(spiral) * 1.4,
        (Math.random() - 0.5) * 4,
        (Math.random() - 0.5) * 4,
        (Math.random() - 0.5) * 4,
        1.6,
        7.5,
        0.95,
        m.team === 'player' ? 0xf8fafc : 0xffaa88
      );
    }
    mslMesh.count = mc;
    mslMesh.instanceMatrix.needsUpdate = true;

    const flrs = snap.flares;
    let fc = 0;
    for (let i = 0; i < flrs.length && fc < 64; i += 1) {
      const f = flrs[i];
      const pulse = 0.85 + Math.sin(elapsedTime * 35 + i) * 0.25;
      _s.setScalar(pulse * (1 - (f.age / f.life) * 0.45));
      _q.identity();
      _m4.compose(f.pos, _q, _s);
      flareMesh.setMatrixAt(fc, _m4);
      fc += 1;

      if (Math.random() < 0.55) {
        spawnSmoke(f.pos.x, f.pos.y, f.pos.z, 0, 2, 0, 1.2, 5.2, 0.75, 0xfef3c7);
      }
    }
    flareMesh.count = fc;
    flareMesh.instanceMatrix.needsUpdate = true;

    const exps = snap.explosions;
    let fireC = 0;
    let ringC = 0;
    for (let i = 0; i < exps.length; i += 1) {
      const e = exps[i];
      const t = clamp(e.age / e.duration, 0, 1);
      const easeOut = 1 - Math.pow(1 - t, 3);
      const fade = Math.max(0, 1 - t * 1.06);

      if (fade > 0.02) {
        const coreR = (8 + easeOut * 28) * e.scale * Math.pow(fade, 0.38);
        _p.set(e.x, e.y, e.z);
        _q.copy(camera.quaternion);
        _s.setScalar(Math.max(0.1, coreR));
        _m4.compose(_p, _q, _s);
        if (fireC < 180) {
          fireMesh.setMatrixAt(fireC, _m4);
          _col.setRGB(
            1.65 * fade + 0.35,
            (1.15 - t * 0.65) * fade + 0.14,
            (0.65 - t * 0.55) * fade
          );
          fireMesh.setColorAt(fireC, _col);
          fireC += 1;
        }

        for (let k = 0; k < 9 && fireC < 180; k += 1) {
          const ang = (k / 9) * Math.PI * 2 + e.seed;
          const elev = Math.sin(k * 2.3 + e.seed) * 0.65;
          const rad = easeOut * 22 * e.scale;
          _p.set(
            e.x + Math.cos(ang) * Math.cos(elev) * rad,
            e.y + Math.sin(elev) * rad + easeOut * 7 * e.scale,
            e.z + Math.sin(ang) * Math.cos(elev) * rad
          );
          const puffR = (6 + easeOut * 16) * e.scale * fade;
          _q.copy(camera.quaternion);
          _s.setScalar(Math.max(0.1, puffR));
          _m4.compose(_p, _q, _s);
          fireMesh.setMatrixAt(fireC, _m4);
          _col.setRGB(1.45 * fade, (0.72 - t * 0.42) * fade, 0.14 * fade);
          fireMesh.setColorAt(fireC, _col);
          fireC += 1;
        }
      }

      for (let rIdx = 0; rIdx < 2 && ringC < 32; rIdx += 1) {
        const rt = clamp((e.age - rIdx * 0.14) / (e.duration * 0.72), 0, 1);
        if (rt <= 0 || rt >= 1) continue;
        const rRadius = (10 + Math.pow(rt, 0.62) * (rIdx === 0 ? 74 : 50)) * e.scale;
        _p.set(e.x, e.y, e.z);
        if (rIdx === 0) {
          _q.copy(camera.quaternion);
        } else {
          _q.setFromEuler(new THREE.Euler(Math.PI * 0.5, 0, 0));
        }
        _s.set(rRadius, rRadius, 1);
        _m4.compose(_p, _q, _s);
        ringMesh.setMatrixAt(ringC, _m4);
        const rf = Math.pow(1 - rt, 1.2);
        _col.setRGB(1.35 * rf, 1.05 * rf, 0.68 * rf);
        ringMesh.setColorAt(ringC, _col);
        ringC += 1;
      }
    }
    fireMesh.count = fireC;
    fireMesh.instanceMatrix.needsUpdate = true;
    if (fireMesh.instanceColor) fireMesh.instanceColor.needsUpdate = true;

    ringMesh.count = ringC;
    ringMesh.instanceMatrix.needsUpdate = true;
    if (ringMesh.instanceColor) ringMesh.instanceColor.needsUpdate = true;

    let writeIdx = 0;
    for (let i = 0; i < smokeCount; i += 1) {
      smokeAge[i] += dt;
      if (smokeAge[i] >= smokeLife[i]) continue;
      smokeX[i] += smokeVx[i] * dt;
      smokeY[i] += smokeVy[i] * dt;
      smokeZ[i] += smokeVz[i] * dt;
      smokeVx[i] *= 1 - clamp(dt * 1.4, 0, 0.3);
      smokeVy[i] *= 1 - clamp(dt * 1.4, 0, 0.3);
      smokeVz[i] *= 1 - clamp(dt * 1.4, 0, 0.3);

      const u = smokeAge[i] / smokeLife[i];
      const sc = (smokeS0[i] + (smokeS1[i] - smokeS0[i]) * Math.pow(u, 0.65)) * (1 - u * 0.25);
      _p.set(smokeX[i], smokeY[i], smokeZ[i]);
      _q.copy(camera.quaternion);
      _s.setScalar(Math.max(0.1, sc));
      _m4.compose(_p, _q, _s);
      smokeMesh.setMatrixAt(writeIdx, _m4);
      const fadeS = 1 - u * 0.62;
      _col.setRGB(smokeR[i] * fadeS, smokeG[i] * fadeS, smokeB[i] * fadeS);
      smokeMesh.setColorAt(writeIdx, _col);

      if (writeIdx !== i) {
        smokeX[writeIdx] = smokeX[i];
        smokeY[writeIdx] = smokeY[i];
        smokeZ[writeIdx] = smokeZ[i];
        smokeVx[writeIdx] = smokeVx[i];
        smokeVy[writeIdx] = smokeVy[i];
        smokeVz[writeIdx] = smokeVz[i];
        smokeAge[writeIdx] = smokeAge[i];
        smokeLife[writeIdx] = smokeLife[i];
        smokeS0[writeIdx] = smokeS0[i];
        smokeS1[writeIdx] = smokeS1[i];
        smokeR[writeIdx] = smokeR[i];
        smokeG[writeIdx] = smokeG[i];
        smokeB[writeIdx] = smokeB[i];
      }
      writeIdx += 1;
    }
    smokeCount = writeIdx;
    smokeMesh.count = smokeCount;
    smokeMesh.instanceMatrix.needsUpdate = true;
    if (smokeMesh.instanceColor) smokeMesh.instanceColor.needsUpdate = true;

    if (activeRig && cameraMode !== 'cockpit') {
      activeRig.getWingTipWorldPositions(_tipL, _tipR);
      const ribbonWidth =
        snap.player.afterburner || snap.player.gForce > 1.7
          ? 0.28 + clamp((snap.player.gForce - 1) * 0.055, 0, 0.26)
          : 0.14;
      ribbonL.mesh.visible = true;
      ribbonR.mesh.visible = true;
      updateRibbon(ribbonL, _tipL, snap.player.right, ribbonWidth);
      updateRibbon(ribbonR, _tipR, snap.player.right, ribbonWidth);
    } else {
      ribbonL.mesh.visible = false;
      ribbonR.mesh.visible = false;
    }
  }

  return { update, burstExplosionSmoke, resetContrails };
}

const combatVfx = createCombatVfxRenderer();

function showToast(text, variant = '', duration = 1.9) {
  if (!combatToastEl) return;
  combatToastEl.textContent = text;
  combatToastEl.className = `combat-toast${variant ? ` is-${variant}` : ''}`;
  toastTimer = duration;
}

const sim = createFlightSimulation({
  getTerrainHeight: world.getTerrainHeight,
  islands: world.islands,
  samSites: world.samSites,
  rings: world.rings,
  carrier: world.carrier,
  onEvent(type, payload) {
    if (type === 'cannon') {
      audio.playCannon();
    } else if (type === 'missile-launch') {
      audio.playMissile();
      showToast(payload.locked ? 'FOX-2! AIM-9 TRACKING' : 'AIM-9 LAUNCHED', 'lock', 1.4);
    } else if (type === 'target-locked') {
      showToast(`LOCKED · ${payload.dist}M`, 'lock', 1.2);
    } else if (type === 'splash') {
      showToast(
        payload.isAce ? `ACE SPLASHED! +${payload.points}` : `SPLASH ONE! +${payload.points}`,
        'splash',
        2.1
      );
    } else if (type === 'sam-destroyed') {
      showToast(`SAM DESTROYED! +${payload.points}`, 'splash', 1.9);
    } else if (type === 'explosion') {
      audio.playExplosion(payload.dist);
      combatVfx.burstExplosionSmoke(payload.x, payload.y, payload.z, payload.scale);
    } else if (type === 'flare') {
      audio.playFlare();
      showToast(
        payload.spoofedCount > 0 ? 'FLARES — MISSILE EVADED!' : 'COUNTERMEASURE FLARES',
        'burn',
        1.5
      );
    } else if (type === 'missile-warning') {
      audio.playWarning('missile');
      showToast(`MISSILE INCOMING! (${payload.source})`, 'warn', 1.8);
    } else if (type === 'wave-clear') {
      audio.playRingClear();
      showToast(`WAVE ${payload.wave} INBOUND · +${payload.bonus}`, 'ring', 2.4);
    } else if (type === 'ring-clear') {
      audio.playRingClear();
      showToast(`RING ${payload.cleared}/${payload.total} · +${payload.points}`, 'ring', 1.5);
    } else if (type === 'sonic-boom') {
      audio.playSonicBoom();
      showToast(`MACH ${payload.mach.toFixed(2)} SONIC BOOM!`, 'burn', 1.5);
    } else if (type === 'boundary-warn') {
      showToast('RETURNING TO COMBAT AIRSPACE', 'warn', 1.7);
    } else if (type === 'terrain-scrape') {
      audio.playWarning('stall');
      showToast(payload.overWater ? 'PULL UP — WAVE SKIM!' : 'PULL UP — TERRAIN!', 'warn', 1.5);
    } else if (type === 'player-hit') {
      showToast(`HULL IMPACT · ${Math.round((payload.hull / payload.maxHull) * 100)}%`, 'warn', 1.4);
    }
  },
  onFinish(result) {
    handleSortieFinish(result);
  },
});

function syncFxUi() {
  let activeCount = 0;
  for (let i = 0; i < FX_CORE_KEYS.length; i += 1) {
    const key = FX_CORE_KEYS[i];
    const on = Boolean(fxState[key]);
    if (on) activeCount += 1;
    if (fxCheckboxes[key]) fxCheckboxes[key].checked = on;
  }
  if (fxCountEl) fxCountEl.textContent = `${activeCount}/${FX_CORE_KEYS.length}`;
  if (fxRetroPixelEl) fxRetroPixelEl.checked = Boolean(retroPixel);
}

function applyAllFx() {
  syncFxUi();

  env.setSkyVisible(fxState.hdri);
  scene.fog.density = fxState.hdri ? 0.00052 : 0.0;

  setAircraftPbrState({ normals: fxState.normals, roughness: fxState.roughness });
  world.setWorldFx({
    noise: fxState.noise,
    normals: fxState.normals,
    roughness: fxState.roughness,
    hdri: fxState.hdri,
    shadows: fxState.shadows,
    planar: fxState.planar,
    particles: fxState.particles,
  });

  shadowRig.setEnabled(fxState.shadows);
  for (const id in jetRigs) {
    jetRigs[id].setShadowsEnabled(fxState.shadows);
  }

  planarManager.setEnabled(fxState.planar);
  tireVfx.setEnabled(fxState.particles);

  postPipeline.setBloomEnabled(fxState.postfx);
  postPipeline.setMotionEnabled(fxState.postfx);
  postPipeline.setColorGradingEnabled(fxState.postfx);
  postPipeline.setSunShaftsEnabled(fxState.postfx && fxState.hdri);
  postPipeline.setSsaoEnabled(fxState.shadows);
  postPipeline.setFxaaEnabled(fxState.postfx);
  postPipeline.setPixelScale(retroPixel ? RETRO_PIXEL_SCALE : 0.0);
  postPipeline.setAerialPerspective({
    strength: fxState.hdri && fxState.postfx ? 0.26 : 0.0,
    color: 0xe69468,
    start: 220,
    end: 1850,
  });
}

function setFxLayer(key, on) {
  if (key === 'retro-pixel') {
    return setRetroPixel(on);
  }
  if (!(key in fxState)) return { ...fxState, retroPixel };
  fxState[key] = Boolean(on);
  applyAllFx();
  return { ...fxState, retroPixel };
}

function setFxAll(on) {
  const val = Boolean(on);
  for (let i = 0; i < FX_CORE_KEYS.length; i += 1) {
    fxState[FX_CORE_KEYS[i]] = val;
  }
  applyAllFx();
  return { ...fxState, retroPixel };
}

function setRetroPixel(on) {
  retroPixel = Boolean(on);
  postPipeline.setPixelScale(retroPixel ? RETRO_PIXEL_SCALE : 0.0);
  saveData = storage.savePrefs({ retroPixel });
  syncFxUi();
  return retroPixel;
}

function syncAudioUi() {
  const muted = audio.isMuted();
  if (btnAudio) btnAudio.setAttribute('aria-pressed', String(muted));
  if (iconSndOn) iconSndOn.hidden = muted;
  if (iconSndOff) iconSndOff.hidden = !muted;
}

function syncQualityUi() {
  if (btnQuality) btnQuality.textContent = String(qualityTier || 'high').toUpperCase();
}

function syncCameraUi() {
  const isCockpit = cameraMode === 'cockpit';
  if (btnCam) {
    btnCam.textContent =
      cameraMode === 'cockpit'
        ? 'CAM: COCKPIT'
        : cameraMode === 'dogfight'
          ? 'CAM: DOGFIGHT'
          : 'CAM: CHASE';
    btnCam.classList.toggle('is-cockpit', isCockpit);
  }
  if (cockpitHudEl) {
    cockpitHudEl.hidden = !(isCockpit && phase === 'playing');
  }
  cockpitRig.root.visible = isCockpit && phase === 'playing';
  const activeRig = jetRigs[selectedJetId];
  if (activeRig) {
    activeRig.root.visible = !(isCockpit && phase === 'playing');
  }
}

function syncHangarUi() {
  const jet = JET_BY_ID[selectedJetId] || JETS[0];
  if (jetGridEl) {
    jetGridEl.querySelectorAll('.jet-card').forEach((card) => {
      const active = card.dataset.jet === selectedJetId;
      card.classList.toggle('is-active', active);
      card.setAttribute('aria-checked', String(active));
    });
  }
  if (jetTaglineEl) jetTaglineEl.textContent = jet.tagline;
  if (jetStatSpeedEl) jetStatSpeedEl.style.width = `${jet.stats.speed}%`;
  if (jetValSpeedEl) jetValSpeedEl.textContent = String(jet.stats.speed);
  if (jetStatAgilityEl) jetStatAgilityEl.style.width = `${jet.stats.agility}%`;
  if (jetValAgilityEl) jetValAgilityEl.textContent = String(jet.stats.agility);
  if (jetStatFirepowerEl) jetStatFirepowerEl.style.width = `${jet.stats.firepower}%`;
  if (jetValFirepowerEl) jetValFirepowerEl.textContent = String(jet.stats.firepower);

  if (modePillsEl) {
    modePillsEl.querySelectorAll('.select-pill').forEach((pill) => {
      const active = pill.dataset.mode === selectedMode;
      pill.classList.toggle('is-active', active);
      pill.setAttribute('aria-checked', String(active));
    });
  }

  if (hudCallsignEl) hudCallsignEl.textContent = jet.callsign;
  if (hudModeEl) hudModeEl.textContent = MODES[selectedMode].badge;

  for (const id in jetRigs) {
    jetRigs[id].root.visible = id === selectedJetId && !(cameraMode === 'cockpit' && phase === 'playing');
  }
}

function syncReadyStats() {
  if (readyBestScoreEl) readyBestScoreEl.textContent = saveData.bestScore.toLocaleString();
  if (readyTotalKillsEl) readyTotalKillsEl.textContent = String(saveData.totalKills);
  if (readyHighestWaveEl) readyHighestWaveEl.textContent = String(saveData.highestWave);
  if (readyRingsClearedEl) readyRingsClearedEl.textContent = String(saveData.ringsCleared);
}

function setModalPhase(nextPhase) {
  phase = nextPhase;
  const isModal = phase !== 'playing';
  document.body.classList.toggle('modal-open', isModal);

  if (startModalEl) startModalEl.hidden = phase !== 'ready';
  if (pauseModalEl) pauseModalEl.hidden = phase !== 'paused';
  if (finishModalEl) finishModalEl.hidden = phase !== 'finish';

  if (btnRestart) btnRestart.hidden = phase === 'ready';
  if (btnPause) btnPause.hidden = phase !== 'playing';
  if (hudLockBoxEl && phase !== 'playing') hudLockBoxEl.hidden = true;

  syncCameraUi();
}

function setTouchVisible(visible) {
  if (!touchControlsEl) return;
  touchControlsEl.classList.toggle('is-visible', Boolean(visible));
}

function selectJet(jetId) {
  if (!JET_BY_ID[jetId]) return selectedJetId;
  selectedJetId = jetId;
  saveData = storage.savePrefs({ selectedJet: selectedJetId });
  if (phase === 'ready') {
    sim.initSortie({ jetId: selectedJetId, mode: selectedMode });
  }
  syncHangarUi();
  return selectedJetId;
}

function selectMode(mode) {
  if (!MODES[mode]) return selectedMode;
  selectedMode = mode;
  saveData = storage.savePrefs({ selectedMode: selectedMode });
  if (phase === 'ready') {
    sim.initSortie({ jetId: selectedJetId, mode: selectedMode });
  }
  syncHangarUi();
  return selectedMode;
}

function setCamera(mode) {
  if (!CAMERA_MODES.includes(mode)) return cameraMode;
  cameraMode = mode;
  cameraSnapped = false;
  syncCameraUi();
  return cameraMode;
}

function cycleCamera() {
  const idx = (CAMERA_MODES.indexOf(cameraMode) + 1) % CAMERA_MODES.length;
  const next = setCamera(CAMERA_MODES[idx]);
  showToast(
    next === 'cockpit'
      ? 'F-14D COCKPIT AVIONICS'
      : next === 'dogfight'
        ? 'TACTICAL DOGFIGHT CAM'
        : 'CHASE CAMERA',
    '',
    1.2
  );
  return next;
}

function setQuality(tier) {
  const clean = String(tier || '').toLowerCase();
  if (!VALID_QUALITIES.includes(clean)) return qualityTier;
  qualityTier = clean;
  saveData = storage.savePrefs({ qualityTier });
  shadowRig.setQuality(qualityTier);
  planarManager.setQuality(qualityTier);
  tireVfx.setQuality(qualityTier);
  postPipeline.setQuality(qualityTier);
  if (window.GamesParkGraphics && typeof window.GamesParkGraphics.setMode === 'function') {
    try {
      window.GamesParkGraphics.setMode(qualityTier, { persist: true, broadcast: false, toast: false });
    } catch {}
  }
  resizeRenderer();
  applyAllFx();
  syncQualityUi();
  return qualityTier;
}

function cycleQuality() {
  const idx = (VALID_QUALITIES.indexOf(qualityTier) + 1) % VALID_QUALITIES.length;
  const next = setQuality(VALID_QUALITIES[idx]);
  showToast(`GRAPHICS: ${next.toUpperCase()}`, '', 1.2);
  return next;
}

function startSortie(modeOpt = selectedMode, jetOpt = selectedJetId) {
  if (modeOpt && MODES[modeOpt]) selectedMode = modeOpt;
  if (jetOpt && JET_BY_ID[jetOpt]) selectedJetId = jetOpt;
  saveData = storage.savePrefs({ selectedJet: selectedJetId, selectedMode });
  audio.unlock();
  audio.setPaused(false);
  sim.initSortie({ jetId: selectedJetId, mode: selectedMode });
  combatVfx.resetContrails();
  cameraSnapped = false;
  syncHangarUi();
  setModalPhase('playing');
  tireVfx.emitPlume(world.carrier.x, world.carrier.deckY + 2, world.carrier.z - 25, 0, 8, 12, 'smoke', 1.2);
  showToast(`CATAPULT LAUNCH · ${MODES[selectedMode].badge}`, 'burn', 1.7);
  return getQaState();
}

function pauseSortie() {
  if (phase !== 'playing') return;
  audio.setPaused(true);
  audio.setLockTone('none');
  if (pauseModeLabelEl) {
    pauseModeLabelEl.textContent = `${JET_BY_ID[selectedJetId].name} · ${MODES[selectedMode].title}. Resume flight or return to the carrier hangar.`;
  }
  setModalPhase('paused');
}

function resumeSortie() {
  if (phase !== 'paused') return;
  audio.unlock();
  audio.setPaused(false);
  setModalPhase('playing');
}

function returnToHangar() {
  audio.setLockTone('none');
  audio.setPaused(false);
  sim.initSortie({ jetId: selectedJetId, mode: selectedMode });
  combatVfx.resetContrails();
  cameraSnapped = false;
  syncReadyStats();
  syncHangarUi();
  setModalPhase('ready');
}

function handleSortieFinish(result) {
  audio.setLockTone('none');
  saveData = storage.recordSortie({
    score: result.score,
    kills: result.kills,
    wave: result.wave,
    rings: result.rings,
    completed: result.completed,
    selectedJet: selectedJetId,
    selectedMode,
  });
  syncReadyStats();

  if (finishKickerEl) {
    finishKickerEl.textContent = result.completed ? 'MISSION ACCOMPLISHED · MHS-07' : 'CARRIER DEBRIEFING';
  }
  if (finishTitleEl) {
    finishTitleEl.textContent = result.completed ? 'SORTIE COMPLETE' : 'EJECTION RECOVERY';
  }
  if (finishSubEl) {
    finishSubEl.textContent = result.completed
      ? 'Archipelago airspace secured. Ready for next carrier catapult launch.'
      : `${result.reason} — Crew recovered safely by CVN-07 Shihab rescue helo.`;
  }
  if (finishScoreEl) finishScoreEl.textContent = result.score.toLocaleString();
  if (finishKillsEl) finishKillsEl.textContent = String(result.kills);
  if (finishWaveEl) finishWaveEl.textContent = String(result.wave);
  if (finishRingsEl) finishRingsEl.textContent = String(result.rings);
  if (finishBestScoreEl) finishBestScoreEl.textContent = saveData.bestScore.toLocaleString();

  setModalPhase('finish');
}

const keyInput = {
  pitchUp: false,
  pitchDown: false,
  rollLeft: false,
  rollRight: false,
  afterburner: false,
  airbrake: false,
  fireCannon: false,
  fireMissile: false,
  deployFlare: false,
};

const touchInput = {
  up: false,
  down: false,
  left: false,
  right: false,
  fire: false,
  missile: false,
  burn: false,
  flare: false,
};

function clearInputs() {
  for (const k in keyInput) keyInput[k] = false;
  for (const k in touchInput) touchInput[k] = false;
}

function readCombinedInput() {
  let pitch = (keyInput.pitchUp || touchInput.up ? 1 : 0) - (keyInput.pitchDown || touchInput.down ? 1 : 0);
  let roll = (keyInput.rollRight || touchInput.right ? 1 : 0) - (keyInput.rollLeft || touchInput.left ? 1 : 0);

  if (window.GamesParkLandscape && typeof window.GamesParkLandscape.getDpadVector === 'function') {
    const vec = window.GamesParkLandscape.getDpadVector();
    if (vec && vec.active && vec.mag > 0.08) {
      roll = clamp(vec.x, -1, 1);
      pitch = clamp(-vec.y, -1, 1);
    }
  }

  return {
    pitch,
    roll,
    afterburner: keyInput.afterburner || touchInput.burn,
    airbrake: keyInput.airbrake,
    fireCannon: keyInput.fireCannon || touchInput.fire,
    fireMissile: keyInput.fireMissile || touchInput.missile,
    deployFlare: keyInput.deployFlare || touchInput.flare,
  };
}

function bindTouchButtons() {
  const map = [
    ['btn-mob-up', 'up'],
    ['btn-mob-down', 'down'],
    ['btn-mob-left', 'left'],
    ['btn-mob-right', 'right'],
    ['btn-mob-fire', 'fire'],
    ['btn-mob-missile', 'missile'],
    ['btn-mob-burn', 'burn'],
    ['btn-mob-flare', 'flare'],
  ];

  for (let i = 0; i < map.length; i += 1) {
    const [id, field] = map[i];
    const el = document.getElementById(id);
    if (!el) continue;
    const setDown = (e) => {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      audio.unlock();
      touchInput[field] = true;
      el.classList.add('is-pressed');
    };
    const setUp = (e) => {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      touchInput[field] = false;
      el.classList.remove('is-pressed');
    };
    el.addEventListener('pointerdown', setDown);
    el.addEventListener('pointerup', setUp);
    el.addEventListener('pointercancel', setUp);
    el.addEventListener('pointerleave', setUp);
  }
}
bindTouchButtons();

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (
    code === 'ArrowUp' ||
    code === 'ArrowDown' ||
    code === 'ArrowLeft' ||
    code === 'ArrowRight' ||
    code === 'Space'
  ) {
    e.preventDefault();
  }
  audio.unlock();

  if (code === 'KeyW' || code === 'ArrowUp') keyInput.pitchUp = true;
  else if (code === 'KeyS' || code === 'ArrowDown') keyInput.pitchDown = true;
  else if (code === 'KeyA' || code === 'ArrowLeft') keyInput.rollLeft = true;
  else if (code === 'KeyD' || code === 'ArrowRight') keyInput.rollRight = true;
  else if (code === 'ShiftLeft' || code === 'ShiftRight') keyInput.afterburner = true;
  else if (code === 'KeyX') keyInput.airbrake = true;
  else if (code === 'Space') keyInput.fireCannon = true;
  else if (code === 'KeyQ' || code === 'KeyE') keyInput.fireMissile = true;
  else if (code === 'KeyF') keyInput.deployFlare = true;
  else if (code === 'KeyC' && !e.repeat) cycleCamera();
  else if (code === 'KeyM' && !e.repeat) {
    const m = audio.toggleMute();
    saveData = storage.savePrefs({ muted: m });
    syncAudioUi();
  } else if ((code === 'KeyP' || code === 'Escape') && !e.repeat) {
    if (phase === 'playing') pauseSortie();
    else if (phase === 'paused') resumeSortie();
  } else if (code === 'KeyR' && !e.repeat && phase !== 'ready') {
    startSortie();
  } else if (code === 'Enter' && !e.repeat && phase === 'ready') {
    startSortie();
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'KeyW' || code === 'ArrowUp') keyInput.pitchUp = false;
  else if (code === 'KeyS' || code === 'ArrowDown') keyInput.pitchDown = false;
  else if (code === 'KeyA' || code === 'ArrowLeft') keyInput.rollLeft = false;
  else if (code === 'KeyD' || code === 'ArrowRight') keyInput.rollRight = false;
  else if (code === 'ShiftLeft' || code === 'ShiftRight') keyInput.afterburner = false;
  else if (code === 'KeyX') keyInput.airbrake = false;
  else if (code === 'Space') keyInput.fireCannon = false;
  else if (code === 'KeyQ' || code === 'KeyE') keyInput.fireMissile = false;
  else if (code === 'KeyF') keyInput.deployFlare = false;
});

canvas.addEventListener('mousedown', (e) => {
  if (phase !== 'playing') return;
  audio.unlock();
  if (e.button === 0) keyInput.fireCannon = true;
  if (e.button === 2) keyInput.fireMissile = true;
});
window.addEventListener('mouseup', (e) => {
  if (e.button === 0) keyInput.fireCannon = false;
  if (e.button === 2) keyInput.fireMissile = false;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

if (btnHub) {
  btnHub.addEventListener('click', (e) => {
    try {
      if (window.parent && window.parent !== window) {
        e.preventDefault();
        window.parent.postMessage(
          { type: 'GAMESPARK_EXIT_TO_HUB', gameId: 'skyfront-tomcat' },
          '*'
        );
      }
    } catch {}
  });
}

if (jetGridEl) {
  jetGridEl.addEventListener('click', (e) => {
    const card = e.target.closest('[data-jet]');
    if (!card) return;
    audio.unlock();
    selectJet(card.dataset.jet);
  });
}

if (modePillsEl) {
  modePillsEl.addEventListener('click', (e) => {
    const pill = e.target.closest('[data-mode]');
    if (!pill) return;
    audio.unlock();
    selectMode(pill.dataset.mode);
  });
}

if (btnStart) btnStart.addEventListener('click', () => startSortie());
if (btnPause) btnPause.addEventListener('click', () => pauseSortie());
if (btnResume) btnResume.addEventListener('click', () => resumeSortie());
if (btnRestart) btnRestart.addEventListener('click', () => startSortie());
if (btnPauseRestart) btnPauseRestart.addEventListener('click', () => startSortie());
if (btnPauseHangar) btnPauseHangar.addEventListener('click', () => returnToHangar());
if (btnFinishRestart) btnFinishRestart.addEventListener('click', () => startSortie());
if (btnFinishHangar) btnFinishHangar.addEventListener('click', () => returnToHangar());

if (btnCam) btnCam.addEventListener('click', () => { audio.unlock(); cycleCamera(); });
if (btnQuality) btnQuality.addEventListener('click', () => { audio.unlock(); cycleQuality(); });
if (btnAudio) {
  btnAudio.addEventListener('click', () => {
    audio.unlock();
    const muted = audio.toggleMute();
    saveData = storage.savePrefs({ muted });
    syncAudioUi();
  });
}

if (fxToggleBtn && fxPanelEl) {
  fxToggleBtn.addEventListener('click', () => {
    const open = fxPanelEl.hidden;
    fxPanelEl.hidden = !open;
    fxToggleBtn.setAttribute('aria-expanded', String(open));
  });
}
if (btnFxAllOn) btnFxAllOn.addEventListener('click', () => setFxAll(true));
if (btnFxClassic) btnFxClassic.addEventListener('click', () => setFxAll(false));
for (let i = 0; i < FX_CORE_KEYS.length; i += 1) {
  const key = FX_CORE_KEYS[i];
  const cb = fxCheckboxes[key];
  if (cb) {
    cb.addEventListener('change', () => setFxLayer(key, cb.checked));
  }
}
if (fxRetroPixelEl) {
  fxRetroPixelEl.addEventListener('change', () => setRetroPixel(fxRetroPixelEl.checked));
}

window.addEventListener('blur', clearInputs);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearInputs();
    if (phase === 'playing') pauseSortie();
    else audio.setPaused(true);
  }
});

const _camPosTarget = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _camUpTarget = new THREE.Vector3(0, 1, 0);
const _camUpCur = new THREE.Vector3(0, 1, 0);
const _camShakeOff = new THREE.Vector3();
const _projVec = new THREE.Vector3();

function updateCamera(dt, snap) {
  const p = snap.player;
  const activeRig = jetRigs[selectedJetId] || jetRigs['f14-tomcat'];

  playerAnchor.position.copy(p.pos);
  playerAnchor.quaternion.copy(p.quat);

  const targetFov =
    phase === 'ready'
      ? 46
      : cameraMode === 'cockpit'
        ? 64 + (p.afterburner ? 3 : 0)
        : cameraMode === 'dogfight'
          ? 56
          : 58 + clamp((p.mach - 0.65) * 11, 0, 11) + (p.afterburner ? 3 : 0);
  camera.fov += (targetFov - camera.fov) * clamp(dt * 5.5, 0, 1);
  camera.updateProjectionMatrix();

  if (phase === 'ready') {
    const orbitA = elapsedTime * 0.18;
    _camPosTarget
      .copy(p.pos)
      .addScaledVector(p.right, -12.5 + Math.sin(orbitA) * 3.8)
      .addScaledVector(p.forward, 16.5 + Math.cos(orbitA) * 3.2)
      .addScaledVector(p.up, 5.2);
    _camLookTarget
      .copy(p.pos)
      .addScaledVector(p.right, -4.4)
      .addScaledVector(p.forward, -1.8)
      .addScaledVector(p.up, -0.6);
    camera.position.copy(_camPosTarget);
    camera.up.set(0, 1, 0);
    camera.lookAt(_camLookTarget);
    cockpitRig.root.visible = false;
    return;
  }

  if (snap.cameraShake > 0.005) {
    _camShakeOff.set(
      (Math.random() - 0.5) * snap.cameraShake * 1.4,
      (Math.random() - 0.5) * snap.cameraShake * 1.4,
      (Math.random() - 0.5) * snap.cameraShake * 0.7
    );
  } else {
    _camShakeOff.set(0, 0, 0);
  }

  if (cameraMode === 'cockpit') {
    _camPosTarget.copy(activeRig.cockpitEyeLocal).applyQuaternion(p.quat).add(p.pos);
    camera.position.copy(_camPosTarget).addScaledVector(_camShakeOff, 0.12);
    camera.quaternion.copy(p.quat);

    cockpitRig.root.visible = true;
    cockpitRig.root.position.copy(camera.position);
    cockpitRig.root.quaternion.copy(camera.quaternion);
    cockpitRig.update({
      pitchInput: p.pitchInput,
      rollInput: p.rollInput,
      pitchDeg: p.pitchDeg,
      rollDeg: p.rollDeg,
      throttle: p.throttle,
      afterburner: p.afterburner,
    });
    return;
  }

  cockpitRig.root.visible = false;

  if (cameraMode === 'dogfight') {
    _camPosTarget
      .copy(p.pos)
      .addScaledVector(p.forward, -38)
      .addScaledVector(p.right, 34)
      .addScaledVector(_camUpTarget.set(0, 1, 0), 58);
    if (snap.lock.targetId !== null) {
      _camLookTarget.copy(p.pos).lerp(snap.lock.targetPos, 0.22);
    } else {
      _camLookTarget.copy(p.pos).addScaledVector(p.forward, 26).addScaledVector(_camUpTarget.set(0, 1, 0), -14);
    }
    _camUpTarget.set(0, 1, 0);
  } else {
    const chaseDist = 13.8 + clamp((p.mach - 0.65) * 4.5, 0, 4.2);
    _camPosTarget
      .copy(p.pos)
      .addScaledVector(p.forward, -chaseDist)
      .addScaledVector(p.up, 4.3);
    _camLookTarget.copy(p.pos).addScaledVector(p.forward, 34).addScaledVector(p.up, -0.4);
    _camUpTarget.set(0, 1, 0).lerp(p.up, 0.44).normalize();
  }

  const camGround = Math.max(2.5, world.getTerrainHeight(_camPosTarget.x, _camPosTarget.z) + 4.5);
  if (_camPosTarget.y < camGround) _camPosTarget.y = camGround;

  if (!cameraSnapped) {
    camera.position.copy(_camPosTarget);
    _camUpCur.copy(_camUpTarget);
    cameraSnapped = true;
  } else {
    const smooth = 1 - Math.exp(-8.5 * dt);
    camera.position.lerp(_camPosTarget, smooth);
    _camUpCur.lerp(_camUpTarget, clamp(dt * 6.5, 0, 1)).normalize();
  }

  camera.position.add(_camShakeOff);
  camera.up.copy(_camUpCur);
  camera.lookAt(_camLookTarget);
}

function updateHud(snap, dt) {
  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0 && combatToastEl) {
      combatToastEl.classList.add('is-hidden');
    }
  }

  const p = snap.player;
  if (hudScoreEl) hudScoreEl.textContent = String(Math.floor(snap.score)).padStart(5, '0');
  if (hudKillsEl) {
    hudKillsEl.textContent =
      snap.modeId === 'rings' ? `RINGS ${snap.ringsCleared}/${snap.totalRings}` : `KILLS ${snap.kills}`;
  }

  const hullPct = Math.round(clamp((p.hull / p.maxHull) * 100, 0, 100));
  if (hudHullEl) hudHullEl.textContent = `HULL ${hullPct}%`;
  if (hudHullFillEl) {
    hudHullFillEl.style.width = `${hullPct}%`;
    hudHullFillEl.style.background =
      hullPct < 30 ? '#ef4444' : hullPct < 60 ? '#f59e0b' : '';
  }
  if (hudWaveEl) {
    hudWaveEl.textContent =
      snap.modeId === 'rings'
        ? `GATE ${Math.min(snap.activeRingIndex + 1, snap.totalRings)}`
        : snap.modeId === 'patrol'
          ? 'PATROL'
          : `WAVE ${snap.wave}`;
  }

  if (hudSpeedEl) hudSpeedEl.textContent = `${p.knots} KT`;
  if (hudAltEl) hudAltEl.textContent = `${p.altitudeFt.toLocaleString()} FT`;
  if (hudSweepEl) hudSweepEl.textContent = `SWEEP ${Math.round(p.wingSweepDeg)}°`;

  if (hudMissilesEl) hudMissilesEl.textContent = `MSL ${p.missiles}`;
  if (hudFlaresEl) hudFlaresEl.textContent = `FLR ${p.flares}`;
  const abPct = Math.round(clamp(p.afterburnerFuel, 0, 100));
  if (hudAfterburnerEl) hudAfterburnerEl.textContent = `${abPct}%`;
  if (hudAfterburnerFillEl) hudAfterburnerFillEl.style.width = `${abPct}%`;

  if (cameraMode === 'cockpit' && phase === 'playing') {
    if (hudHeadingValEl) {
      hudHeadingValEl.textContent = `${String(Math.round(p.headingDeg) % 360).padStart(3, '0')}°`;
    }
    if (headingTrackEl) {
      const pxOffset = -((p.headingDeg / 360) * 260 - 130);
      headingTrackEl.style.setProperty('--hud-hdg-offset', `${pxOffset.toFixed(1)}px`);
    }
    if (hudMachEl) hudMachEl.textContent = `M ${p.mach.toFixed(2)}`;
    if (hudGforceEl) hudGforceEl.textContent = `${p.gForce.toFixed(1)} G`;
    if (cockpitSpdEl) cockpitSpdEl.textContent = String(p.knots);
    if (cockpitAltEl) cockpitAltEl.textContent = p.altitudeFt.toLocaleString();
    if (hudPitchGroupEl) {
      const pitchShift = clamp(p.pitchDeg * 3.2, -78, 78);
      const rollAngle = clamp(-p.rollDeg, -180, 180);
      hudPitchGroupEl.setAttribute(
        'transform',
        `rotate(${rollAngle.toFixed(1)} 130 110) translate(0 ${pitchShift.toFixed(1)})`
      );
    }
  }

  const lk = snap.lock;
  if (phase === 'playing' && lk.targetId !== null && hudLockBoxEl) {
    _projVec.copy(lk.targetPos).project(camera);
    if (_projVec.z < 1.0 && _projVec.z > -1.0) {
      const sx = clamp((_projVec.x * 0.5 + 0.5) * 100, 8, 92);
      const sy = clamp((-_projVec.y * 0.5 + 0.5) * 100, 12, 86);
      hudLockBoxEl.hidden = false;
      hudLockBoxEl.style.left = `${sx.toFixed(1)}%`;
      hudLockBoxEl.style.top = `${sy.toFixed(1)}%`;
      hudLockBoxEl.classList.toggle('is-acquiring', lk.state === 'search');
      hudLockBoxEl.classList.toggle('is-locked', lk.state === 'locked');
      if (hudLockLabelEl) {
        hudLockLabelEl.textContent =
          lk.state === 'locked'
            ? `LOCK · ${Math.round(lk.targetDist)}M`
            : `ACQ ${Math.round(lk.progress * 100)}%`;
      }
      audio.setLockTone(lk.state);
    } else {
      hudLockBoxEl.hidden = true;
      audio.setLockTone('none');
    }
  } else {
    if (hudLockBoxEl) hudLockBoxEl.hidden = true;
    audio.setLockTone('none');
  }
}

function drawRadar(snap) {
  if (!radarCtx || !radarCanvas) return;
  const w = radarCanvas.width;
  const h = radarCanvas.height;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const rad = Math.min(cx, cy) - 4;
  const range = 1450;

  radarCtx.clearRect(0, 0, w, h);

  const bg = radarCtx.createRadialGradient(cx, cy, 4, cx, cy, rad);
  bg.addColorStop(0, 'rgba(54, 32, 8, 0.92)');
  bg.addColorStop(1, 'rgba(12, 9, 5, 0.98)');
  radarCtx.fillStyle = bg;
  radarCtx.beginPath();
  radarCtx.arc(cx, cy, rad, 0, Math.PI * 2);
  radarCtx.fill();

  radarCtx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
  radarCtx.lineWidth = 1;
  for (let r = 1; r <= 3; r += 1) {
    radarCtx.beginPath();
    radarCtx.arc(cx, cy, (rad * r) / 3, 0, Math.PI * 2);
    radarCtx.stroke();
  }
  radarCtx.beginPath();
  radarCtx.moveTo(cx - rad, cy);
  radarCtx.lineTo(cx + rad, cy);
  radarCtx.moveTo(cx, cy - rad);
  radarCtx.lineTo(cx, cy + rad);
  radarCtx.stroke();

  const sweepA = (elapsedTime * 2.4) % (Math.PI * 2) - Math.PI * 0.5;
  radarCtx.fillStyle = 'rgba(251, 191, 36, 0.14)';
  radarCtx.beginPath();
  radarCtx.moveTo(cx, cy);
  radarCtx.arc(cx, cy, rad, sweepA - 0.45, sweepA);
  radarCtx.closePath();
  radarCtx.fill();

  radarCtx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
  radarCtx.lineWidth = 1.5;
  radarCtx.beginPath();
  radarCtx.moveTo(cx, cy);
  radarCtx.lineTo(cx + Math.cos(sweepA) * rad, cy + Math.sin(sweepA) * rad);
  radarCtx.stroke();

  const p = snap.player;
  const hdgRad = THREE.MathUtils.degToRad(p.headingDeg);
  const cosH = Math.cos(-hdgRad);
  const sinH = Math.sin(-hdgRad);

  const toRadar = (wx, wz) => {
    const dx = wx - p.pos.x;
    const dz = wz - p.pos.z;
    const rx = dx * cosH - dz * sinH;
    const rz = dx * sinH + dz * cosH;
    return {
      x: cx + (rx / range) * rad,
      y: cy + (rz / range) * rad,
    };
  };

  radarCtx.save();
  radarCtx.beginPath();
  radarCtx.arc(cx, cy, rad - 1, 0, Math.PI * 2);
  radarCtx.clip();

  radarCtx.fillStyle = 'rgba(217, 119, 6, 0.24)';
  radarCtx.strokeStyle = 'rgba(245, 158, 11, 0.42)';
  radarCtx.lineWidth = 1;
  for (let i = 0; i < world.islands.length; i += 1) {
    const isl = world.islands[i];
    const pt = toRadar(isl.x, isl.z);
    const rr = Math.max(4, (isl.radius / range) * rad * 0.78);
    radarCtx.beginPath();
    radarCtx.arc(pt.x, pt.y, rr, 0, Math.PI * 2);
    radarCtx.fill();
    radarCtx.stroke();
  }

  const carPt = toRadar(world.carrier.x, world.carrier.z);
  radarCtx.fillStyle = '#38bdf8';
  radarCtx.fillRect(carPt.x - 2.5, carPt.y - 4.5, 5, 9);

  if (snap.modeId === 'rings' && snap.activeRingIndex < world.rings.length) {
    const rg = world.rings[snap.activeRingIndex];
    const pt = toRadar(rg.x, rg.z);
    radarCtx.strokeStyle = '#38bdf8';
    radarCtx.lineWidth = 2;
    radarCtx.beginPath();
    radarCtx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
    radarCtx.stroke();
  }

  for (let i = 0; i < snap.samStates.length; i += 1) {
    const s = snap.samStates[i];
    if (!s.alive || !s.active) continue;
    const pt = toRadar(s.pos.x, s.pos.z);
    radarCtx.fillStyle = '#fbbf24';
    radarCtx.fillRect(pt.x - 2.5, pt.y - 2.5, 5, 5);
  }

  for (let i = 0; i < snap.enemies.length; i += 1) {
    const e = snap.enemies[i];
    if (!e.alive) continue;
    const pt = toRadar(e.pos.x, e.pos.z);
    radarCtx.fillStyle = e.id === snap.lock.targetId ? '#ffffff' : e.isAce ? '#f43f5e' : '#ef4444';
    radarCtx.beginPath();
    radarCtx.moveTo(pt.x, pt.y - 4);
    radarCtx.lineTo(pt.x + 3.5, pt.y + 3.2);
    radarCtx.lineTo(pt.x - 3.5, pt.y + 3.2);
    radarCtx.closePath();
    radarCtx.fill();
  }

  const blink = Math.sin(elapsedTime * 18) > 0;
  for (let i = 0; i < snap.missiles.length; i += 1) {
    const m = snap.missiles[i];
    const pt = toRadar(m.pos.x, m.pos.z);
    radarCtx.fillStyle = m.team === 'enemy' ? (blink ? '#ff2d55' : '#fde047') : '#38bdf8';
    radarCtx.beginPath();
    radarCtx.arc(pt.x, pt.y, m.team === 'enemy' ? 2.8 : 2.0, 0, Math.PI * 2);
    radarCtx.fill();
  }

  radarCtx.restore();

  radarCtx.fillStyle = '#4ade80';
  radarCtx.beginPath();
  radarCtx.moveTo(cx, cy - 5.5);
  radarCtx.lineTo(cx + 4.2, cy + 4.5);
  radarCtx.lineTo(cx, cy + 2);
  radarCtx.lineTo(cx - 4.2, cy + 4.5);
  radarCtx.closePath();
  radarCtx.fill();
}

function syncEnemyVisuals(snap) {
  let idx = 0;
  for (let i = 0; i < snap.enemies.length && idx < enemyRigPool.length; i += 1) {
    const e = snap.enemies[i];
    const rig = enemyRigPool[idx];
    if (!e.alive) {
      rig.root.visible = false;
      idx += 1;
      continue;
    }
    rig.root.visible = true;
    rig.root.position.copy(e.pos);
    rig.root.quaternion.copy(e.quat);
    const pulse = 0.8 + Math.sin(elapsedTime * 36 + i) * 0.16;
    rig.flameL.scale.set(1, 1, pulse);
    rig.flameR.scale.set(1, 1, pulse);
    rig.flameL.visible = fxState.particles;
    rig.flameR.visible = fxState.particles;
    idx += 1;
  }
  for (let i = idx; i < enemyRigPool.length; i += 1) {
    enemyRigPool[i].root.visible = false;
  }
}

function resizeRenderer() {
  const stage =
    window.GamesParkLandscape && typeof window.GamesParkLandscape.getStageSize === 'function'
      ? window.GamesParkLandscape.getStageSize(worldEl)
      : {
          width: worldEl.clientWidth || window.innerWidth,
          height: worldEl.clientHeight || window.innerHeight,
        };
  const stageW = Math.max(1, Math.round(stage.width));
  const stageH = Math.max(1, Math.round(stage.height));
  const dprCap =
    qualityTier === 'ultra' ? 2.0 : qualityTier === 'high' ? 1.5 : qualityTier === 'medium' ? 1.2 : 1.0;
  const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
  renderer.setPixelRatio(dpr);
  renderer.setSize(stageW, stageH, false);
  camera.aspect = stageW / stageH;
  camera.updateProjectionMatrix();
  postPipeline.setSize(stageW, stageH, dpr);
  planarManager.resize(stageW, stageH);
}

function bindGraphicsGovernor() {
  if (!window.GamesParkGraphics) return;
  if (!fpsGovernor) {
    fpsGovernor = window.GamesParkGraphics.createFpsGovernor({
      thresholdFps: 42,
      windowMs: 2600,
      onStepDown(profile) {
        if (profile && profile.tier) setQuality(profile.tier);
      },
    });
  }
}

bindWebGLRecovery(
  canvas,
  () => {
    contextLost = true;
    clearInputs();
    if (phase === 'playing') pauseSortie();
    showToast('WEBGL CONTEXT LOST — RECOVERING...', 'warn', 3.0);
  },
  () => {
    contextLost = false;
    env.dispose();
    env = buildBiomeHdriEnvironment(renderer, scene, 'california-sunset', {
      radius: 6400,
      intensity: 1.24,
      clouds: true,
      cloudCount: 38,
      cloudMinY: 580,
      cloudMaxY: 860,
      cloudSpread: 2800,
    });
    postPipeline.recreateTargets();
    applyAllFx();
    resizeRenderer();
    showToast('GRAPHICS RESTORED', 'ring', 1.4);
  }
);

window.addEventListener('resize', resizeRenderer);
if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onChange === 'function') {
  window.GamesParkLandscape.onChange(() => {
    resizeRenderer();
    setTouchVisible(detectTouchDevice());
  });
}

const postRenderParams = {
  speedRatio: 0,
  boost: 0,
  drift: 0,
  motionStrength: 0,
  bloomStrength: 0.44,
  ssaoRadius: 0.85,
  ssaoStrength: 0.62,
  sunDir: env.sunDir,
  sunShaftColor: 0xffc070,
  sunShaftWeight: 0.68,
  aerialStrength: 0.26,
  aerialColor: 0xe69468,
  aerialStart: 220,
  aerialEnd: 1850,
  pixelScale: retroPixel ? RETRO_PIXEL_SCALE : 0.0,
};

function stepFrame(dt, rawDt = dt) {
  elapsedTime += dt;
  if (fpsGovernor && phase === 'playing') {
    currentFps = Math.round(fpsGovernor.sample(rawDt));
  } else if (rawDt > 0 && rawDt < 0.25) {
    currentFps = Math.round(currentFps * 0.9 + (1 / rawDt) * 0.1);
  }

  world.update(dt, elapsedTime);

  let snap;
  if (phase === 'playing') {
    snap = sim.step(dt, readCombinedInput());
    audio.updateEngine({
      throttle: snap.player.throttle,
      afterburner: snap.player.afterburner,
      mach: snap.player.mach,
      active: true,
      cockpit: cameraMode === 'cockpit',
      paused: false,
    });
  } else if (phase === 'ready') {
    snap = sim.stepShowcase(dt, elapsedTime);
    audio.updateEngine({ active: false, paused: false });
  } else {
    snap = sim.getSnapshot();
    audio.updateEngine({ active: false, paused: phase === 'paused' });
  }

  const activeRig = jetRigs[selectedJetId] || jetRigs['f14-tomcat'];
  activeRig.updateVisuals({
    time: elapsedTime,
    throttle: snap.player.throttle,
    afterburner: snap.player.afterburner,
    sweepDeg: snap.player.wingSweepDeg,
    particlesOn: fxState.particles,
    nearGround: snap.player.nearGround,
    shadowsOn: fxState.shadows,
  });

  syncEnemyVisuals(snap);
  world.syncRings(snap.modeId, snap.activeRingIndex, snap.ringClearedFlags, elapsedTime);
  world.syncSamSites(snap.samStates, elapsedTime);
  updateCamera(dt, snap);
  shadowRig.updateTarget(snap.player.pos, snap.player.forward, 46);
  combatVfx.update(dt, snap, activeRig, fxState.particles);
  tireVfx.update(dt);

  if (phase === 'playing') {
    updateHud(snap, dt);
    drawRadar(snap);
  }
}

function renderFrame(dt) {
  const snap = sim.getSnapshot();
  const p = snap.player;

  camera.updateMatrixWorld();
  env.update(dt, camera.position);

  if (fxState.planar) {
    planarManager.update(scene, camera, p.pos, null, dt);
  }

  const speedRatio = phase === 'playing' ? clamp((p.mach - 0.52) / 0.95, 0, 1) : 0;
  const targetMotion =
    fxState.postfx && phase === 'playing'
      ? clamp(speedRatio * 0.54 + (p.afterburner ? 0.34 : 0), 0, 0.92)
      : 0;
  smoothedMotionStrength +=
    (targetMotion - smoothedMotionStrength) * (1 - Math.exp(-8.0 * Math.max(0.001, dt)));

  const inCockpit = cameraMode === 'cockpit' && phase === 'playing';
  postRenderParams.speedRatio = speedRatio;
  postRenderParams.boost = p.afterburner ? 0.85 : 0;
  postRenderParams.drift = clamp(p.slipAngle, -0.45, 0.45);
  postRenderParams.motionStrength = fxState.postfx ? smoothedMotionStrength : 0;
  postRenderParams.bloomStrength = fxState.postfx ? 0.44 : 0;
  postRenderParams.ssaoRadius = inCockpit ? 0.35 : 0.85;
  postRenderParams.ssaoStrength = inCockpit ? 0.38 : 0.62;
  postRenderParams.aerialStrength = fxState.hdri && fxState.postfx ? 0.26 : 0.0;
  postRenderParams.sunDir = env.sunDir;
  postRenderParams.pixelScale = retroPixel ? RETRO_PIXEL_SCALE : 0.0;

  postPipeline.render(scene, camera, postRenderParams);
}

let lastFrameMs = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  if (contextLost) return;
  const rawDt = (now - lastFrameMs) / 1000;
  lastFrameMs = now;
  const dt = clamp(rawDt, 0.001, 0.05);
  stepFrame(dt, rawDt);
  renderFrame(dt);
}

function getShadowCasterCount() {
  let casters = 0;
  scene.traverse((obj) => {
    if (obj.isMesh && obj.visible && obj.castShadow) {
      let cur = obj.parent;
      let vis = true;
      while (cur) {
        if (!cur.visible) {
          vis = false;
          break;
        }
        cur = cur.parent;
      }
      if (vis) casters += 1;
    }
  });
  return casters;
}

function getPerformanceStats() {
  const postState = postPipeline.getState();
  const rStats =
    postState.lastSceneStats && postState.lastSceneStats.calls > 0
      ? postState.lastSceneStats
      : getRendererStats(renderer);
  return {
    fps: currentFps,
    drawCalls: rStats.calls,
    triangles: rStats.triangles,
    activePlanarCount: planarManager.getActiveCount(),
    shadowCasters: getShadowCasterCount(),
  };
}

function getRealismAudit() {
  const snap = sim.getSnapshot();
  const activeRig = jetRigs[selectedJetId] || jetRigs['f14-tomcat'];
  const worldStats = world.getRealismStats();
  const rigStats = activeRig.getRealismStats();
  const postState = postPipeline.getState();

  const report = buildRealismAuditReport({
    scene,
    renderer,
    proceduralNoise: fxState.noise,
    noise: world.noise,
    getSurfaceBump: world.getSurfaceBump,
    pbrSets: [...world.pbrSets, ...activeRig.pbrSets],
    trackNormalMaps: worldStats.normalMaps,
    vehicleNormalMaps: rigStats.normalMaps,
    trackRoughnessMaps: worldStats.roughnessMaps,
    vehicleRoughnessMaps: rigStats.roughnessMaps,
    env,
    shadowRig,
    contactAo: activeRig.contactAo,
    contactAoCount: worldStats.contactAoCount,
    planarManager,
    tireVfx,
    vehicleBeams: rigStats.volumetricBeams,
    trackShafts: worldStats.volumetricShafts,
    postPipeline,
    hasSuspension: true,
    suspHeave: snap.suspHeave,
    suspRoll: snap.suspRoll,
    suspPitch: snap.suspPitch,
    slipAngle: snap.slipAngle,
    isDrifting: snap.isDrifting,
    wheelCompression: snap.wheelCompression,
    surfaceType: 'airframe',
    fx: {
      pbr: fxState.normals && fxState.roughness,
      sky: fxState.hdri,
      shadows: fxState.shadows,
      water: fxState.planar,
      dust: fxState.particles,
      volumetric: fxState.hdri && fxState.particles,
      motion: fxState.postfx,
    },
  });

  report.retroPixel = Boolean(retroPixel);
  report.pixelScale = postState.pixelScale;
  return report;
}

function getQaState() {
  const snap = sim.getSnapshot();
  const p = snap.player;
  const perf = getPerformanceStats();
  const inp = readCombinedInput();
  return {
    phase,
    mode: snap.modeId,
    jetId: snap.jetId,
    cameraMode,
    qualityTier,
    retroPixel,
    pixelScale: postPipeline.getState().pixelScale,
    score: snap.score,
    kills: snap.kills,
    wave: snap.wave,
    ringsCleared: snap.ringsCleared,
    hull: Math.round(p.hull),
    missiles: p.missiles,
    flares: p.flares,
    knots: p.knots,
    mach: Number(p.mach.toFixed(2)),
    altitudeFt: p.altitudeFt,
    position: {
      x: Number(p.pos.x.toFixed(2)),
      y: Number(p.pos.y.toFixed(2)),
      z: Number(p.pos.z.toFixed(2)),
    },
    headingDeg: Number(p.headingDeg.toFixed(2)),
    pitchDeg: Number(p.pitchDeg.toFixed(2)),
    rollDeg: Number(p.rollDeg.toFixed(2)),
    firing: Boolean(inp.fireCannon || inp.fireMissile || snap.projectiles.length > 0),
    projectilesActive: snap.projectiles.length,
    missilesActive: snap.missiles.length,
    wingSweepDeg: Number(p.wingSweepDeg.toFixed(1)),
    gForce: Number(p.gForce.toFixed(2)),
    afterburner: p.afterburner,
    lockState: snap.lock.state,
    enemiesAlive: snap.enemies.filter((e) => e.alive).length,
    explosionsActive: snap.explosions.length,
    fx: { ...fxState, retroPixel },
    ...perf,
  };
}

const debugApi = {
  version: 1,
  getRealismAudit,
  getPerformanceStats,
  getState: getQaState,
  startSortie,
  start: startSortie,
  selectJet,
  selectMode,
  setCamera,
  setCameraMode: setCamera,
  setRetroPixel,
  setQuality,
  setFxLayer,
  setFxAll,
  triggerDemoExplosion() {
    const exp = sim.triggerDemoExplosion();
    renderFrame(0.016);
    return { id: exp.id, x: exp.x, y: exp.y, z: exp.z, scale: exp.scale };
  },
  pauseSortie,
  resumeSortie,
  returnToHangar,
  _stepForTest: stepFrame,
};

window.__SKYFRONT_TOMCAT__ = debugApi;
window.__GAME_DEBUG__ = debugApi;
window.__GAME__ = debugApi;
window.__GA__ = debugApi;

setTouchVisible(detectTouchDevice());
syncAudioUi();
syncQualityUi();
syncHangarUi();
syncReadyStats();
setModalPhase('ready');

sim.stepShowcase(0.016, 0);
applyAllFx();
resizeRenderer();
stepFrame(0.016, 0.016);
renderFrame(0.016);

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bindGraphicsGovernor, { once: true });
} else {
  bindGraphicsGovernor();
}
setTimeout(bindGraphicsGovernor, 150);

window.__GA_READY__ = true;
lastFrameMs = performance.now();
requestAnimationFrame(animate);
