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
  createEmissiveHalo,
} from '../../../js/three-realism-suite.js';
import {
  WEAPONS,
  WEAPON_ORDER,
  MODES,
  createCombatPhysics,
} from './combat-physics.js';
import { createOperatorFactory } from './operators.js';
import { createKillhouseWorld } from './killhouse-world.js';
import { RuckadeAudio } from './audio.js';
import { RuckadeStorage, VALID_MODES, VALID_WEAPONS } from './storage.js';

window.__GA_READY__ = false;

const QUALITY_CYCLE = Object.freeze(['ultra', 'high', 'medium', 'eco']);
const FX_LAYER_IDS = Object.freeze([
  'noise',
  'normals',
  'roughness',
  'hdri',
  'shadows',
  'planar',
  'particles',
  'postfx',
]);

const WEAPON_DISPLAY_STATS = Object.freeze({
  'as-val': Object.freeze({ dmg: 80, rof: 84, breach: 72, tagline: 'Suppressed 9×39mm · Precision Subsonic' }),
  m4a1: Object.freeze({ dmg: 88, rof: 74, breach: 92, tagline: '5.56mm Carbine · Heavy Barrier Chipping' }),
  spas12: Object.freeze({ dmg: 98, rof: 42, breach: 98, tagline: '12-Gauge Buckshot · Crate & Ragdoll Shredder' }),
  mp7: Object.freeze({ dmg: 64, rof: 98, breach: 66, tagline: '4.6mm PDW · 900 RPM CQB Bullet Hose' }),
});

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
const hudHpFillEl = document.getElementById('hud-hp-fill');
const hudHpTextEl = document.getElementById('hud-hp-text');
const hudComboEl = document.getElementById('hud-combo');
const hudWeaponEl = document.getElementById('hud-weapon');
const hudAmmoEl = document.getElementById('hud-ammo');
const hudGrenadesEl = document.getElementById('hud-grenades');

const btnQuality = document.getElementById('btn-quality');
const btnAudio = document.getElementById('btn-audio');
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnRestart = document.getElementById('btn-restart');
const btnPause = document.getElementById('btn-pause');

const fxToggleBtn = document.getElementById('fx-toggle-btn');
const fxCountEl = document.getElementById('fx-count');
const fxPanelEl = document.getElementById('fx-panel');
const btnFxAllOn = document.getElementById('btn-fx-all-on');
const btnFxAllOff = document.getElementById('btn-fx-all-off');
const fxCheckboxes = Array.from(document.querySelectorAll('#fx-panel input[data-fx-layer]'));

const combatToastEl = document.getElementById('combat-toast');
const reticleEl = document.getElementById('tactical-reticle');
const killMarkerEl = document.getElementById('kill-marker');
const weaponStripEl = document.getElementById('weapon-strip');
const staminaLabelEl = document.getElementById('stamina-label');
const staminaFillEl = document.getElementById('stamina-fill');
const touchControlsEl = document.getElementById('touch-controls');

const startModalEl = document.getElementById('start-modal');
const modePillsEl = document.getElementById('mode-pills');
const modeTaglineEl = document.getElementById('mode-tagline');
const weaponGridEl = document.getElementById('weapon-grid');
const weaponTaglineEl = document.getElementById('weapon-tagline');
const wpnStatDmgEl = document.getElementById('wpn-stat-dmg');
const wpnValDmgEl = document.getElementById('wpn-val-dmg');
const wpnStatRofEl = document.getElementById('wpn-stat-rof');
const wpnValRofEl = document.getElementById('wpn-val-rof');
const wpnStatBreachEl = document.getElementById('wpn-stat-breach');
const wpnValBreachEl = document.getElementById('wpn-val-breach');
const btnStart = document.getElementById('btn-start');
const readyBestScoreEl = document.getElementById('ready-best-score');
const readyHighestWaveEl = document.getElementById('ready-highest-wave');
const readyTotalKillsEl = document.getElementById('ready-total-kills');
const readySectorsEl = document.getElementById('ready-sectors');

const pauseModalEl = document.getElementById('pause-modal');
const pauseSubEl = document.getElementById('pause-sub');
const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnPauseMenu = document.getElementById('btn-pause-menu');

const finishModalEl = document.getElementById('finish-modal');
const finishKickerEl = document.getElementById('finish-kicker');
const finishTitleEl = document.getElementById('finish-title');
const finishSubEl = document.getElementById('finish-sub');
const finishScoreEl = document.getElementById('finish-score');
const finishKillsEl = document.getElementById('finish-kills');
const finishWaveEl = document.getElementById('finish-wave');
const finishBarrelKillsEl = document.getElementById('finish-barrel-kills');
const finishBestScoreEl = document.getElementById('finish-best-score');
const btnFinishRestart = document.getElementById('btn-finish-restart');
const btnFinishMenu = document.getElementById('btn-finish-menu');

const storage = new RuckadeStorage();
let saveData = storage.load();
let selectedMode = VALID_MODES.includes(saveData.selectedMode) ? saveData.selectedMode : 'waves';
let selectedWeapon = VALID_WEAPONS.includes(saveData.selectedWeapon) ? saveData.selectedWeapon : 'as-val';
let phase = 'ready';
let elapsedTime = 0;
let currentFps = 60;
let contextLost = false;
let toastTimer = 0;
let damageFlashTimer = 0;
let blastBlurPulse = 0;
let footstepAccum = 0;
let cameraSnapped = false;
let fpsGovernor = null;

const killMarkerState = {
  timer: 0,
  isKill: false,
  worldPos: new THREE.Vector3(),
};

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

const audio = new RuckadeAudio(saveData.muted);

const initialProfile = getQualityProfile();
let activeTier = QUALITY_CYCLE.includes(saveData.qualityTier)
  ? saveData.qualityTier
  : QUALITY_CYCLE.includes(initialProfile.tier)
    ? initialProfile.tier
    : 'high';

const renderer = createCinemaRenderer(canvas, { exposure: 1.14 });
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0c1520, 0.0042);

const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.2, 340);

let env = buildBiomeHdriEnvironment(renderer, scene, 'abyss-sanctum', {
  radius: 260,
  clouds: true,
  cloudCount: 24,
  cloudMinY: 42,
  cloudMaxY: 74,
  cloudSpread: 200,
  seed: 4507,
});
if (env.skyDome && env.skyDome.uniforms && env.skyDome.uniforms.uStars) {
  env.skyDome.uniforms.uStars.value = 0.24;
}

const shadowRig = createShadowSunRig(scene, activeTier, {
  renderer,
  preset: 'abyss-sanctum',
  sunDir: [-0.42, 0.64, -0.64],
  sunColor: 0xffc988,
  sunIntensity: 2.15,
  hemiSky: 0x4b6a88,
  hemiGround: 0x161c24,
  hemiIntensity: 0.56,
  ambientColor: 0x2a3646,
  ambientIntensity: 0.12,
  frustumRadius: 34,
  lightDistance: 64,
  lookAhead: 4,
  minSunY: 0.5,
  near: 4,
  far: 165,
});

const world = createKillhouseWorld(scene);
const planarManager = createDirectionalPlanarManager(renderer, activeTier);
world.initPlanarReflections(planarManager);

const operatorFactory = createOperatorFactory(scene);
const heroRig = operatorFactory.createHeroRig();
const ragdollPool = operatorFactory.createRagdollPool(14);

const enemyRigPool = new Map();
const enemyRigsFree = {
  rifleman: [],
  breacher: [],
  shield: [],
  juggernaut: [],
};
for (let i = 0; i < 6; i += 1) enemyRigsFree.rifleman.push(operatorFactory.createEnemyRig('rifleman'));
for (let i = 0; i < 3; i += 1) enemyRigsFree.breacher.push(operatorFactory.createEnemyRig('breacher'));
for (let i = 0; i < 3; i += 1) enemyRigsFree.shield.push(operatorFactory.createEnemyRig('shield'));
enemyRigsFree.juggernaut.push(operatorFactory.createEnemyRig('juggernaut'));

const tireVfx = createTireVfxPool(scene, activeTier);

const postPipeline = createRealismPostPipeline(renderer, scene, camera, {
  tier: activeTier,
  gradePreset: 'abyss-sanctum',
  threshold: 1.02,
  bloomStrength: 0.52,
  bloomEnabled: true,
  motionEnabled: true,
  colorGradingEnabled: true,
  sunShaftsEnabled: true,
  ssaoEnabled: true,
  fxaaEnabled: true,
  ssaoStrength: 0.66,
  ssaoRadius: 0.85,
  aerialStrength: 0.24,
  aerialColor: 0x101c2a,
  aerialStart: 28.0,
  aerialEnd: 140.0,
});

const combatVfxGroup = new THREE.Group();
combatVfxGroup.name = 'ruckade-combat-vfx';
scene.add(combatVfxGroup);

const _m4 = new THREE.Matrix4();
const _vPos = new THREE.Vector3();
const _vScale = new THREE.Vector3();
const _qRot = new THREE.Quaternion();
const _eRot = new THREE.Euler();
const _cTmp = new THREE.Color();

const MAX_SHELLS = 96;
const shellGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.068, 6);
shellGeo.rotateZ(Math.PI * 0.5);
const shellMat = new THREE.MeshStandardMaterial({
  color: 0xe6b84c,
  roughness: 0.26,
  metalness: 0.9,
});
const shellInst = new THREE.InstancedMesh(shellGeo, shellMat, MAX_SHELLS);
shellInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
shellInst.frustumCulled = false;
shellInst.count = 0;
combatVfxGroup.add(shellInst);

const shells = {
  count: 0,
  x: new Float32Array(MAX_SHELLS),
  y: new Float32Array(MAX_SHELLS),
  z: new Float32Array(MAX_SHELLS),
  vx: new Float32Array(MAX_SHELLS),
  vy: new Float32Array(MAX_SHELLS),
  vz: new Float32Array(MAX_SHELLS),
  rx: new Float32Array(MAX_SHELLS),
  ry: new Float32Array(MAX_SHELLS),
  rz: new Float32Array(MAX_SHELLS),
  wx: new Float32Array(MAX_SHELLS),
  wy: new Float32Array(MAX_SHELLS),
  bounces: new Uint8Array(MAX_SHELLS),
  age: new Float32Array(MAX_SHELLS),
  life: new Float32Array(MAX_SHELLS),
};

function spawnBrassShell(x, y, z, rx, rz) {
  if (!fxState.particles) return;
  let idx = shells.count;
  if (shells.count < MAX_SHELLS) {
    shells.count += 1;
  } else {
    idx = 0;
  }
  const ejectSpd = 2.4 + Math.random() * 1.4;
  shells.x[idx] = x;
  shells.y[idx] = y;
  shells.z[idx] = z;
  shells.vx[idx] = rx * ejectSpd + (Math.random() - 0.5) * 0.8;
  shells.vy[idx] = 2.2 + Math.random() * 1.1;
  shells.vz[idx] = rz * ejectSpd + (Math.random() - 0.5) * 0.8;
  shells.rx[idx] = Math.random() * 6.28;
  shells.ry[idx] = Math.random() * 6.28;
  shells.rz[idx] = Math.random() * 6.28;
  shells.wx[idx] = (Math.random() - 0.5) * 26;
  shells.wy[idx] = (Math.random() - 0.5) * 26;
  shells.bounces[idx] = 0;
  shells.age[idx] = 0;
  shells.life[idx] = 3.2 + Math.random() * 1.4;
}

function updateBrassShells(dt) {
  let alive = 0;
  for (let i = 0; i < shells.count; i += 1) {
    shells.age[i] += dt;
    if (shells.age[i] >= shells.life[i]) {
      shells.count -= 1;
      if (i < shells.count) {
        shells.x[i] = shells.x[shells.count];
        shells.y[i] = shells.y[shells.count];
        shells.z[i] = shells.z[shells.count];
        shells.vx[i] = shells.vx[shells.count];
        shells.vy[i] = shells.vy[shells.count];
        shells.vz[i] = shells.vz[shells.count];
        shells.rx[i] = shells.rx[shells.count];
        shells.ry[i] = shells.ry[shells.count];
        shells.rz[i] = shells.rz[shells.count];
        shells.wx[i] = shells.wx[shells.count];
        shells.wy[i] = shells.wy[shells.count];
        shells.bounces[i] = shells.bounces[shells.count];
        shells.age[i] = shells.age[shells.count];
        shells.life[i] = shells.life[shells.count];
      }
      i -= 1;
      continue;
    }

    shells.vy[i] -= 19.5 * dt;
    shells.x[i] += shells.vx[i] * dt;
    shells.y[i] += shells.vy[i] * dt;
    shells.z[i] += shells.vz[i] * dt;
    shells.rx[i] += shells.wx[i] * dt;
    shells.ry[i] += shells.wy[i] * dt;

    if (shells.y[i] < 0.025) {
      shells.y[i] = 0.025;
      if (shells.bounces[i] < 2 && Math.abs(shells.vy[i]) > 0.7) {
        if (shells.bounces[i] === 0 && Math.random() < 0.48) {
          audio.playShellClink();
        }
        shells.vy[i] = Math.abs(shells.vy[i]) * 0.45;
        shells.vx[i] *= 0.62;
        shells.vz[i] *= 0.62;
        shells.wx[i] *= 0.5;
        shells.wy[i] *= 0.5;
        shells.bounces[i] += 1;
      } else {
        shells.vy[i] = 0;
        const damp = Math.exp(-10 * dt);
        shells.vx[i] *= damp;
        shells.vz[i] *= damp;
        shells.wx[i] *= damp;
        shells.wy[i] *= damp;
      }
    }

    const tail = shells.age[i] > shells.life[i] - 0.6 ? Math.max(0.01, (shells.life[i] - shells.age[i]) / 0.6) : 1.0;
    _vPos.set(shells.x[i], shells.y[i], shells.z[i]);
    _eRot.set(shells.rx[i], shells.ry[i], shells.rz[i]);
    _qRot.setFromEuler(_eRot);
    _vScale.setScalar(tail);
    _m4.compose(_vPos, _qRot, _vScale);
    shellInst.setMatrixAt(alive, _m4);
    alive += 1;
  }
  shellInst.count = alive;
  if (alive > 0) shellInst.instanceMatrix.needsUpdate = true;
}

const MAX_TRACERS = 88;
const tracerGeo = new THREE.BoxGeometry(0.048, 0.048, 1.45);
const tracerMat = new THREE.MeshBasicMaterial({
  color: 0xffffff,
  transparent: true,
  opacity: 0.94,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const tracerInst = new THREE.InstancedMesh(tracerGeo, tracerMat, MAX_TRACERS);
tracerInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
tracerInst.frustumCulled = false;
tracerInst.count = 0;
_cTmp.setHex(0xffe082);
tracerInst.setColorAt(0, _cTmp);
if (tracerInst.instanceColor) tracerInst.instanceColor.needsUpdate = true;
combatVfxGroup.add(tracerInst);

const grenadeGeo = new THREE.SphereGeometry(0.14, 10, 8);
const grenadeMat = new THREE.MeshStandardMaterial({ color: 0x3b4d38, roughness: 0.55, metalness: 0.45 });
const grenadeLedGeo = new THREE.SphereGeometry(0.055, 6, 6);
const grenadeLedMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
const grenadeMeshes = [];
for (let i = 0; i < 8; i += 1) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(grenadeGeo, grenadeMat);
  const led = new THREE.Mesh(grenadeLedGeo, grenadeLedMat);
  led.position.y = 0.13;
  const halo = createEmissiveHalo(0xff4020, 0.65, 0.8);
  led.add(halo);
  g.add(body, led);
  g.visible = false;
  combatVfxGroup.add(g);
  grenadeMeshes.push(g);
}

const pickupGeo = new THREE.BoxGeometry(0.56, 0.34, 0.44);
const pickupAmmoMat = new THREE.MeshStandardMaterial({
  color: 0xd99422,
  emissive: 0x854d0e,
  emissiveIntensity: 0.7,
  roughness: 0.44,
  metalness: 0.3,
});
const pickupMedMat = new THREE.MeshStandardMaterial({
  color: 0x10b981,
  emissive: 0x059669,
  emissiveIntensity: 0.8,
  roughness: 0.4,
  metalness: 0.2,
});
const pickupMeshes = [];
for (let i = 0; i < 10; i += 1) {
  const m = new THREE.Mesh(pickupGeo, pickupAmmoMat);
  const halo = createEmissiveHalo(0xf59e0b, 1.35, 0.6);
  halo.position.y = 0.18;
  m.add(halo);
  m.visible = false;
  combatVfxGroup.add(m);
  pickupMeshes.push({ mesh: m, halo });
}

function createFireballTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  for (let i = 0; i < 18; i += 1) {
    const a = (i / 18) * Math.PI * 2 + (i % 3) * 0.22;
    const dist = 24 + (i % 4) * 16;
    const cx = 128 + Math.cos(a) * dist;
    const cy = 128 + Math.sin(a) * dist;
    const r = 36 + (i % 5) * 11;
    const g = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    g.addColorStop(0.0, 'rgba(255, 224, 128, 0.72)');
    g.addColorStop(0.38, 'rgba(255, 118, 22, 0.62)');
    g.addColorStop(0.74, 'rgba(176, 38, 10, 0.28)');
    g.addColorStop(1.0, 'rgba(60, 12, 4, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const core = ctx.createRadialGradient(128, 128, 6, 128, 128, 72);
  core.addColorStop(0.0, 'rgba(255, 252, 228, 0.96)');
  core.addColorStop(0.28, 'rgba(255, 198, 86, 0.88)');
  core.addColorStop(0.62, 'rgba(235, 86, 16, 0.44)');
  core.addColorStop(1.0, 'rgba(120, 22, 4, 0.0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(128, 128, 74, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createDarkSmokeTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  const puffs = [
    [128, 128, 76, 0.74, 28],
    [94, 112, 58, 0.64, 34],
    [164, 116, 54, 0.62, 30],
    [108, 158, 56, 0.6, 24],
    [154, 154, 52, 0.58, 26],
    [126, 88, 48, 0.52, 40],
    [82, 140, 44, 0.46, 36],
    [176, 140, 42, 0.44, 32],
  ];
  for (let i = 0; i < puffs.length; i += 1) {
    const [cx, cy, r, alpha, lum] = puffs[i];
    const g = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    g.addColorStop(0.0, `rgba(${lum},${lum + 2},${lum + 5},${alpha})`);
    g.addColorStop(0.55, `rgba(${lum + 8},${lum + 10},${lum + 14},${(alpha * 0.58).toFixed(3)})`);
    g.addColorStop(1.0, 'rgba(18,20,24,0)');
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

const fireballTex = createFireballTexture();
const darkSmokeTex = createDarkSmokeTexture();

const explosionLights = [];
for (let i = 0; i < 2; i += 1) {
  const pl = new THREE.PointLight(0xff8a24, 0, 20, 1.65);
  pl.position.set(0, 2.0, 0);
  pl.castShadow = false;
  pl.visible = true;
  scene.add(pl);
  explosionLights.push({ light: pl, age: 1, duration: 0.45, peak: 0 });
}
let explosionLightCursor = 0;

const explosionPool = [];
const LOBES_PER_EXPLOSION = 8;
for (let i = 0; i < 4; i += 1) {
  const group = new THREE.Group();
  const lobes = [];
  for (let l = 0; l < LOBES_PER_EXPLOSION; l += 1) {
    const mat = new THREE.SpriteMaterial({
      map: fireballTex,
      color: l < 2 ? 0xffe49e : 0xff7e24,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      rotation: (l * 1.17) % (Math.PI * 2),
    });
    const sp = new THREE.Sprite(mat);
    sp.renderOrder = 10 + (l < 2 ? 1 : 0);
    group.add(sp);
    lobes.push({
      sprite: sp,
      mat,
      ox: 0,
      oy: 0,
      oz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      baseScale: 1.8,
      spin: 0,
      delay: 0,
    });
  }
  group.visible = false;
  combatVfxGroup.add(group);
  explosionPool.push({
    group,
    lobes,
    active: false,
    age: 0,
    duration: 0.56,
    radius: 5.5,
  });
}
let explosionCursor = 0;

const MAX_DARK_SMOKE = 48;
const darkSmokePool = [];
for (let i = 0; i < MAX_DARK_SMOKE; i += 1) {
  const mat = new THREE.SpriteMaterial({
    map: darkSmokeTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    rotation: (i * 0.9) % (Math.PI * 2),
  });
  const sprite = new THREE.Sprite(mat);
  sprite.visible = false;
  sprite.renderOrder = 8;
  combatVfxGroup.add(sprite);
  darkSmokePool.push({
    sprite,
    mat,
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    s0: 1.0,
    s1: 3.4,
    spin: 0,
    age: 0,
    life: 2.6,
    peakOpacity: 0.72,
  });
}
let darkSmokeCursor = 0;

function spawnDarkSmoke(x, y, z, vx, vy, vz, s0, s1, life, opacity = 0.72) {
  if (!fxState.particles) return;
  const s = darkSmokePool[darkSmokeCursor];
  darkSmokeCursor = (darkSmokeCursor + 1) % MAX_DARK_SMOKE;
  s.active = true;
  s.x = x;
  s.y = y;
  s.z = z;
  s.vx = vx;
  s.vy = vy;
  s.vz = vz;
  s.s0 = s0;
  s.s1 = s1;
  s.spin = (Math.random() - 0.5) * 0.8;
  s.age = 0;
  s.life = life;
  s.peakOpacity = opacity;
  s.mat.rotation = Math.random() * Math.PI * 2;
  s.mat.opacity = 0;
  s.sprite.position.set(x, y, z);
  s.sprite.scale.set(s0, s0, 1);
  s.sprite.visible = true;
}

function updateDarkSmoke(dt) {
  for (let i = 0; i < MAX_DARK_SMOKE; i += 1) {
    const s = darkSmokePool[i];
    if (!s.active) continue;
    s.age += dt;
    const t = s.age / s.life;
    if (t >= 1) {
      s.active = false;
      s.sprite.visible = false;
      s.mat.opacity = 0;
      continue;
    }
    const drag = Math.exp(-1.45 * dt);
    s.vx *= drag;
    s.vz *= drag;
    s.vy *= Math.exp(-0.8 * dt);
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.z += s.vz * dt;
    s.mat.rotation += s.spin * dt;
    const sc = s.s0 + (s.s1 - s.s0) * Math.pow(t, 0.58);
    const fadeIn = Math.min(1, t / 0.14);
    const fadeOut = Math.pow(1 - t, 1.35);
    s.sprite.position.set(s.x, s.y, s.z);
    s.sprite.scale.set(sc, sc * 0.92, 1);
    s.mat.opacity = s.peakOpacity * fadeIn * fadeOut;
  }
}

function spawnExplosionVfx(x, z, radius) {
  if (!fxState.particles) return;
  const slot = explosionPool[explosionCursor];
  explosionCursor = (explosionCursor + 1) % explosionPool.length;
  slot.active = true;
  slot.age = 0;
  slot.duration = 0.58;
  slot.radius = radius || 6.0;
  slot.group.position.set(x, 0.45, z);
  slot.group.visible = true;

  for (let l = 0; l < slot.lobes.length; l += 1) {
    const lb = slot.lobes[l];
    const isCore = l < 2;
    const ang = (l / Math.max(1, slot.lobes.length - 2)) * Math.PI * 2 + Math.random() * 0.45;
    const radialSpd = isCore ? 0.6 : 2.8 + Math.random() * 3.8;
    lb.ox = isCore ? (Math.random() - 0.5) * 0.35 : Math.cos(ang) * 0.45;
    lb.oy = isCore ? 0.35 + l * 0.35 : 0.22 + Math.random() * 0.5;
    lb.oz = isCore ? (Math.random() - 0.5) * 0.35 : Math.sin(ang) * 0.45;
    lb.vx = Math.cos(ang) * radialSpd;
    lb.vy = isCore ? 2.4 + Math.random() * 1.4 : 1.4 + Math.random() * 2.8;
    lb.vz = Math.sin(ang) * radialSpd;
    lb.baseScale = isCore ? 2.6 + l * 0.45 : 1.9 + Math.random() * 1.25;
    lb.spin = (Math.random() - 0.5) * 2.6;
    lb.delay = isCore ? 0 : (l - 2) * 0.01;
    lb.mat.color.setHex(isCore ? 0xffe49e : l % 2 === 0 ? 0xff7b20 : 0xff5214);
    lb.mat.rotation = Math.random() * Math.PI * 2;
    lb.sprite.position.set(lb.ox, lb.oy, lb.oz);
    lb.sprite.scale.set(0.6, 0.6, 1);
  }

  const lightSlot = explosionLights[explosionLightCursor];
  explosionLightCursor = (explosionLightCursor + 1) % explosionLights.length;
  lightSlot.light.position.set(x, 2.2, z);
  lightSlot.age = 0;
  lightSlot.duration = 0.48;
  lightSlot.peak = 44;

  for (let i = 0; i < 26; i += 1) {
    const a = (i / 26) * Math.PI * 2 + Math.random() * 0.35;
    const isFountain = i < 10;
    const spd = isFountain ? 1.2 + Math.random() * 2.8 : 4.6 + Math.random() * 9.2;
    tireVfx.emitPlume(
      x + (Math.random() - 0.5) * 0.7,
      0.55 + Math.random() * 0.65,
      z + (Math.random() - 0.5) * 0.7,
      Math.cos(a) * spd,
      isFountain ? 9.5 + Math.random() * 6.5 : 4.5 + Math.random() * 6.8,
      Math.sin(a) * spd,
      'sparks',
      1.0
    );
  }

  for (let i = 0; i < 13; i += 1) {
    const a = (i / 13) * Math.PI * 2 + Math.random() * 0.5;
    const spd = 1.1 + Math.random() * 2.8;
    spawnDarkSmoke(
      x + Math.cos(a) * (0.4 + Math.random() * 0.8),
      0.65 + Math.random() * 0.9,
      z + Math.sin(a) * (0.4 + Math.random() * 0.8),
      Math.cos(a) * spd,
      1.4 + Math.random() * 1.9,
      Math.sin(a) * spd,
      1.5 + Math.random() * 0.7,
      3.8 + Math.random() * 1.6,
      2.3 + Math.random() * 1.2,
      0.74
    );
  }
}

function updateExplosions(dt) {
  for (let i = 0; i < explosionLights.length; i += 1) {
    const ls = explosionLights[i];
    if (ls.age < ls.duration) {
      ls.age += dt;
      const t = clamp(ls.age / ls.duration, 0, 1);
      ls.light.intensity = ls.peak * Math.pow(1 - t, 1.8);
    } else if (ls.light.intensity !== 0) {
      ls.light.intensity = 0;
    }
  }

  for (let i = 0; i < explosionPool.length; i += 1) {
    const s = explosionPool[i];
    if (!s.active) continue;
    s.age += dt;
    if (s.age >= s.duration) {
      s.active = false;
      s.group.visible = false;
      continue;
    }
    for (let l = 0; l < s.lobes.length; l += 1) {
      const lb = s.lobes[l];
      const localAge = s.age - lb.delay;
      if (localAge <= 0) {
        lb.mat.opacity = 0;
        continue;
      }
      const lt = clamp(localAge / Math.max(0.18, s.duration - lb.delay), 0, 1);
      const drag = Math.exp(-3.4 * localAge);
      const px = lb.ox + lb.vx * localAge * (0.45 + 0.55 * drag);
      const py = lb.oy + lb.vy * localAge * (0.55 + 0.45 * drag);
      const pz = lb.oz + lb.vz * localAge * (0.45 + 0.55 * drag);
      const expand = lb.baseScale * (0.42 + Math.pow(lt, 0.44) * 1.25);
      lb.sprite.position.set(px, py, pz);
      lb.sprite.scale.set(expand, expand * 0.92, 1);
      lb.mat.rotation += lb.spin * dt;
      const fadeIn = Math.min(1, lt / 0.05);
      const fadeOut = Math.pow(1 - lt, 1.55);
      lb.mat.opacity = 0.92 * fadeIn * fadeOut;
    }
  }
}

function emitParticles(x, y, z, count, surfaceType, speed, intensity) {
  if (!fxState.particles) return;
  for (let i = 0; i < count; i += 1) {
    const a = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.5;
    const spd = speed * (0.4 + Math.random() * 0.85);
    tireVfx.emitPlume(
      x + (Math.random() - 0.5) * 0.35,
      y + Math.random() * 0.35,
      z + (Math.random() - 0.5) * 0.35,
      Math.cos(a) * spd,
      1.8 + Math.random() * 3.8,
      Math.sin(a) * spd,
      surfaceType,
      intensity
    );
  }
}

function showCombatToast(text, variant = '', duration = 2.2) {
  if (!combatToastEl) return;
  combatToastEl.textContent = text;
  combatToastEl.className = `combat-toast${variant ? ` is-${variant}` : ''}`;
  toastTimer = duration;
}

function triggerKillMarker(x, y, z, isKill) {
  killMarkerState.worldPos.set(x, y, z);
  killMarkerState.isKill = Boolean(isKill);
  killMarkerState.timer = isKill ? 0.36 : 0.18;
  if (killMarkerEl) {
    killMarkerEl.hidden = false;
    killMarkerEl.classList.remove('is-hit', 'is-kill');
    void killMarkerEl.offsetWidth;
    killMarkerEl.classList.add(isKill ? 'is-kill' : 'is-hit');
  }
}

function releaseUnusedEnemyRigs(enemies) {
  const activeIds = new Set();
  for (let i = 0; i < enemies.length; i += 1) {
    if (enemies[i].alive) activeIds.add(enemies[i].id);
  }
  for (const [id, entry] of enemyRigPool.entries()) {
    if (!activeIds.has(id)) {
      entry.rig.group.visible = false;
      enemyRigsFree[entry.archetype].push(entry.rig);
      enemyRigPool.delete(id);
    }
  }
}

function getOrAcquireEnemyRig(enemy) {
  const existing = enemyRigPool.get(enemy.id);
  if (existing) return existing.rig;
  const bucket = enemyRigsFree[enemy.archetype] || enemyRigsFree.rifleman;
  const rig = bucket.length > 0 ? bucket.pop() : operatorFactory.createEnemyRig(enemy.archetype);
  enemyRigPool.set(enemy.id, { rig, archetype: enemy.archetype });
  return rig;
}

const sim = createCombatPhysics({
  onEvent(type, payload) {
    if (type === 'weapon-fire') {
      audio.playShot(payload.weaponId, false);
      spawnBrassShell(payload.x, payload.y, payload.z, payload.rx, payload.rz);
      if (fxState.particles) {
        tireVfx.emitPlume(payload.x, payload.y, payload.z, 0, 1.1, 0, 'smoke', 0.36);
      }
    } else if (type === 'enemy-fire') {
      const wpn = payload.archetype === 'breacher' ? 'spas12' : payload.archetype === 'shield' ? 'mp7' : 'm4a1';
      audio.playShot(wpn, true);
    } else if (type === 'reload-start') {
      audio.playReload('start');
    } else if (type === 'reload-complete') {
      audio.playReload('finish');
    } else if (type === 'dodge-roll') {
      audio.playRoll();
      blastBlurPulse = Math.max(blastBlurPulse, 0.72);
      emitParticles(payload.x, 0.14, payload.z, 7, 'gravel', 2.8, 0.65);
    } else if (type === 'bullet-impact') {
      if (payload.surface === 'shield' || payload.surface === 'metal') {
        emitParticles(payload.x, payload.y, payload.z, 6, 'sparks', 5.2, 0.85);
      } else if (payload.surface === 'wood') {
        emitParticles(payload.x, payload.y, payload.z, 4, 'dirt', 3.4, 0.55);
      } else {
        emitParticles(payload.x, payload.y, payload.z, 4, 'gravel', 3.6, 0.55);
      }
    } else if (type === 'shield-ricochet') {
      audio.playShellClink();
      emitParticles(payload.x, payload.y, payload.z, 7, 'sparks', 6.2, 0.92);
    } else if (type === 'barrel-vent') {
      emitParticles(payload.x, payload.y, payload.z, 4, 'sparks', 4.5, 0.8);
    } else if (type === 'prop-destroy') {
      world.spawnPropDebris(payload);
      if (payload.debrisKind === 'wood') {
        audio.playWoodBreak();
        emitParticles(payload.x, 0.6, payload.z, 10, 'dirt', 4.6, 0.8);
      } else {
        audio.playConcreteBreak();
        for (let k = 0; k < 5; k += 1) {
          const a = Math.random() * Math.PI * 2;
          spawnDarkSmoke(payload.x, 0.55, payload.z, Math.cos(a) * 1.8, 1.1, Math.sin(a) * 1.8, 0.9, 2.2, 1.2, 0.45);
        }
        emitParticles(payload.x, 0.55, payload.z, 8, 'gravel', 5.5, 0.85);
      }
    } else if (type === 'explosion') {
      const snap = sim.getSnapshot();
      const dist = Math.hypot(payload.x - snap.hero.x, payload.z - snap.hero.z);
      audio.playExplosion(dist);
      world.addScorchDecal(payload.x, payload.z, payload.source === 'barrel' ? 1.12 : 0.92);
      spawnExplosionVfx(payload.x, payload.z, payload.radius);
      blastBlurPulse = Math.max(blastBlurPulse, 0.86);
      if (payload.source === 'barrel') {
        showCombatToast('FUEL BARREL DETONATION!', 'blast', 1.6);
      }
    } else if (type === 'grenade-bounce') {
      audio.playGrenadeBounce();
    } else if (type === 'enemy-hit') {
      audio.playHitTick(false);
      triggerKillMarker(payload.x, payload.y, payload.z, false);
      emitParticles(payload.x, payload.y, payload.z, 4, 'sparks', 3.4, 0.58);
    } else if (type === 'enemy-kill') {
      audio.playHitTick(true);
      triggerKillMarker(payload.x, payload.y, payload.z, true);
      spawnDarkSmoke(payload.x, 0.9, payload.z, 0, 0.9, 0, 0.65, 1.65, 0.9, 0.42);
      if (payload.isBoss) {
        showCombatToast('JUGGERNAUT ELIMINATED!', 'boss', 2.6);
      } else if (payload.combo >= 3) {
        showCombatToast(`×${payload.combo} TACTICAL KILLSTREAK`, 'kill', 1.6);
      }
    } else if (type === 'ragdoll-thud') {
      audio.playBodyThud(payload.intensity);
      emitParticles(payload.x, 0.12, payload.z, 4, 'gravel', 2.4, 0.5);
    } else if (type === 'hero-hurt') {
      audio.playHurt();
      damageFlashTimer = 0.22;
      document.body.classList.add('damage-flash');
    } else if (type === 'pickup') {
      audio.playPickup();
      showCombatToast(payload.kind === 'medkit' ? '+34 HP MEDKIT' : 'AMMO & FRAG RESUPPLY', 'sector', 1.4);
    } else if (type === 'wave-spawn') {
      if (payload.wave > 1) {
        audio.playSectorClear();
        showCombatToast(
          payload.hasBoss ? `WAVE ${payload.wave} · JUGGERNAUT DEPLOYED!` : `WAVE ${payload.wave} · HOSTILES INBOUND`,
          payload.hasBoss ? 'boss' : 'sector',
          2.5
        );
      }
    } else if (type === 'sector-start') {
      if (payload.sector > 1) audio.playSectorClear();
      showCombatToast(payload.label, payload.sector === 3 ? 'boss' : 'sector', 2.6);
    } else if (type === 'run-finish') {
      handleFinish(payload);
    }
  },
});

function syncFxUi() {
  let count = 0;
  for (let i = 0; i < FX_LAYER_IDS.length; i += 1) {
    if (fxState[FX_LAYER_IDS[i]]) count += 1;
  }
  if (fxCountEl) fxCountEl.textContent = `${count}/${FX_LAYER_IDS.length}`;
  for (let i = 0; i < fxCheckboxes.length; i += 1) {
    const cb = fxCheckboxes[i];
    const id = cb.dataset.fxLayer;
    if (id in fxState) cb.checked = Boolean(fxState[id]);
  }
}

function applyAllFx() {
  env.setSkyVisible(fxState.hdri);
  scene.environment = env.envMap;
  scene.environmentIntensity = fxState.hdri ? 0.96 : 0;
  if (scene.fog) {
    scene.fog.density = fxState.hdri ? 0.0042 : 0;
  }

  shadowRig.setEnabled(fxState.shadows);
  world.setVisualFlags({
    noise: fxState.noise,
    normals: fxState.normals,
    roughness: fxState.roughness,
    volumetric: fxState.hdri,
    planar: fxState.planar,
  });
  heroRig.setVisualFlags({
    shadows: fxState.shadows,
    volumetric: fxState.hdri,
  });
  planarManager.setEnabled(fxState.planar);
  tireVfx.setEnabled(fxState.particles);
  combatVfxGroup.visible = fxState.particles;

  postPipeline.setSsaoEnabled(fxState.postfx);
  postPipeline.setFxaaEnabled(fxState.postfx);
  postPipeline.setBloomEnabled(fxState.postfx);
  postPipeline.setMotionEnabled(fxState.postfx);
  postPipeline.setColorGradingEnabled(fxState.postfx);
  postPipeline.setSunShaftsEnabled(fxState.postfx && fxState.hdri);
  postPipeline.setAerialPerspective({
    strength: fxState.postfx && fxState.hdri ? 0.24 : 0.0,
    color: 0x101c2a,
    start: 28.0,
    end: 140.0,
  });
  syncFxUi();
}

function setFxLayer(id, on) {
  if (!(id in fxState)) return { ...fxState };
  fxState[id] = Boolean(on);
  applyAllFx();
  return { ...fxState };
}

function setFxAll(on) {
  const val = Boolean(on);
  for (let i = 0; i < FX_LAYER_IDS.length; i += 1) {
    fxState[FX_LAYER_IDS[i]] = val;
  }
  applyAllFx();
  return { ...fxState };
}

function syncAudioUi() {
  const m = audio.isMuted();
  if (btnAudio) btnAudio.setAttribute('aria-pressed', String(m));
  if (iconSndOn) iconSndOn.hidden = m;
  if (iconSndOff) iconSndOff.hidden = !m;
}

function syncQualityUi() {
  if (btnQuality) btnQuality.textContent = String(activeTier || 'high').toUpperCase();
}

function syncWeaponStripUi(activeId) {
  if (!weaponStripEl) return;
  weaponStripEl.querySelectorAll('.wpn-pill[data-weapon]').forEach((el) => {
    const active = el.dataset.weapon === activeId;
    el.classList.toggle('is-active', active);
    el.setAttribute('aria-pressed', String(active));
  });
}

function syncStartModalUi() {
  if (modePillsEl) {
    modePillsEl.querySelectorAll('.mode-pill[data-mode]').forEach((el) => {
      const active = el.dataset.mode === selectedMode;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-checked', String(active));
    });
  }
  if (modeTaglineEl && MODES[selectedMode]) {
    modeTaglineEl.textContent = MODES[selectedMode].tagline;
  }
  if (weaponGridEl) {
    weaponGridEl.querySelectorAll('.weapon-card[data-weapon]').forEach((el) => {
      const active = el.dataset.weapon === selectedWeapon;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-checked', String(active));
    });
  }
  const wStats = WEAPON_DISPLAY_STATS[selectedWeapon] || WEAPON_DISPLAY_STATS['as-val'];
  if (weaponTaglineEl) weaponTaglineEl.textContent = wStats.tagline;
  if (wpnStatDmgEl) wpnStatDmgEl.style.width = `${wStats.dmg}%`;
  if (wpnValDmgEl) wpnValDmgEl.textContent = String(wStats.dmg);
  if (wpnStatRofEl) wpnStatRofEl.style.width = `${wStats.rof}%`;
  if (wpnValRofEl) wpnValRofEl.textContent = String(wStats.rof);
  if (wpnStatBreachEl) wpnStatBreachEl.style.width = `${wStats.breach}%`;
  if (wpnValBreachEl) wpnValBreachEl.textContent = String(wStats.breach);

  if (readyBestScoreEl) readyBestScoreEl.textContent = String(saveData.bestScore || 0);
  if (readyHighestWaveEl) readyHighestWaveEl.textContent = String(saveData.highestWave || 0);
  if (readyTotalKillsEl) readyTotalKillsEl.textContent = String(saveData.totalKills || 0);
  if (readySectorsEl) readySectorsEl.textContent = String(saveData.sectorsCleared || 0);
}

function setModalPhase(nextPhase) {
  phase = nextPhase;
  document.body.classList.toggle('modal-open', phase !== 'playing');
  if (startModalEl) startModalEl.hidden = phase !== 'ready';
  if (pauseModalEl) pauseModalEl.hidden = phase !== 'paused';
  if (finishModalEl) finishModalEl.hidden = phase !== 'finish';
  if (btnRestart) btnRestart.hidden = phase === 'ready';
  if (btnPause) btnPause.hidden = phase !== 'playing';
  audio.setPaused(phase === 'paused');
}

function selectMode(modeId) {
  if (!VALID_MODES.includes(modeId)) return selectedMode;
  selectedMode = modeId;
  saveData = storage.savePrefs({ selectedMode });
  syncStartModalUi();
  return selectedMode;
}

function selectWeapon(id) {
  if (!VALID_WEAPONS.includes(id)) return selectedWeapon;
  selectedWeapon = id;
  sim.selectWeapon(id);
  heroRig.setWeapon(id);
  saveData = storage.savePrefs({ selectedWeapon });
  syncStartModalUi();
  syncWeaponStripUi(id);
  return selectedWeapon;
}

function setQuality(tier) {
  const norm = typeof tier === 'string' ? tier.toLowerCase() : 'high';
  activeTier = QUALITY_CYCLE.includes(norm) ? norm : 'high';
  shadowRig.setQuality(activeTier);
  planarManager.setQuality(activeTier);
  tireVfx.setQuality(activeTier);
  postPipeline.setQuality(activeTier);
  if (window.GamesParkGraphics && typeof window.GamesParkGraphics.setMode === 'function') {
    try {
      window.GamesParkGraphics.setMode(activeTier);
    } catch {}
  }
  saveData = storage.savePrefs({ qualityTier: activeTier });
  syncQualityUi();
  resizeRenderer();
  applyAllFx();
  return activeTier;
}

function startMode(modeArg, weaponArg) {
  audio.unlock();
  if (modeArg && VALID_MODES.includes(modeArg)) selectedMode = modeArg;
  if (weaponArg && VALID_WEAPONS.includes(weaponArg)) selectedWeapon = weaponArg;
  saveData = storage.savePrefs({ selectedMode, selectedWeapon });
  syncStartModalUi();
  syncWeaponStripUi(selectedWeapon);
  clearInputs();
  world.clearDynamicEffects();
  shells.count = 0;
  shellInst.count = 0;
  for (let i = 0; i < explosionPool.length; i += 1) {
    explosionPool[i].active = false;
    explosionPool[i].group.visible = false;
  }
  for (let i = 0; i < explosionLights.length; i += 1) {
    explosionLights[i].age = explosionLights[i].duration;
    explosionLights[i].light.intensity = 0;
  }
  for (let i = 0; i < darkSmokePool.length; i += 1) {
    darkSmokePool[i].active = false;
    darkSmokePool[i].sprite.visible = false;
  }

  setModalPhase('playing');
  const snap = sim.startRun(selectedMode, selectedWeapon);
  heroRig.setWeapon(selectedWeapon);
  audio.setAmbience(true);
  applyAllFx();
  cameraSnapped = false;
  updateCamera(0.016, snap);
  updateHud(snap, 0);
  showCombatToast(
    selectedMode === 'raid'
      ? 'SECTOR 01 · BREACH THE KILL-HOUSE'
      : selectedMode === 'sandbox'
        ? 'SANDBOX RANGE · FREE BALLISTIC TEST'
        : 'KILLHOUSE PROTOCOL · WAVE 1',
    'sector',
    2.4
  );
  return getQaState();
}

function pauseGame() {
  if (phase !== 'playing') return;
  clearInputs();
  setModalPhase('paused');
  if (pauseSubEl) {
    const snap = sim.getSnapshot();
    pauseSubEl.textContent = `Sector 07 paused · Wave ${snap.waveIndex} · Score ${snap.hero.score}. Resume live breach or return to armory.`;
  }
}

function resumeGame() {
  if (phase !== 'paused') return;
  audio.unlock();
  setModalPhase('playing');
}

function returnToMenu() {
  clearInputs();
  setModalPhase('ready');
  world.clearDynamicEffects();
  sim.startRun(selectedMode, selectedWeapon);
  audio.setAmbience(false);
  cameraSnapped = false;
  syncStartModalUi();
  return getQaState();
}

function handleFinish(result) {
  clearInputs();
  setModalPhase('finish');
  audio.setAmbience(false);
  if (result.won) audio.playSectorClear();

  saveData = storage.recordRun({
    score: result.score,
    wave: result.wave,
    kills: result.kills,
    barrelKills: result.barrelKills || 0,
    sectorsCleared: result.sectorsCleared || 0,
    cleared: Boolean(result.won),
    weapon: selectedWeapon,
    mode: result.mode,
  });
  syncStartModalUi();

  if (finishKickerEl) {
    finishKickerEl.textContent = result.won ? 'SECTOR 07 SECURED' : 'OPERATOR DOWN';
  }
  if (finishTitleEl) {
    finishTitleEl.textContent = result.won ? 'KILLHOUSE CLEARED' : 'MISSION TERMINATED';
  }
  if (finishSubEl) {
    finishSubEl.textContent = result.won
      ? `All hostile fireteams and the Juggernaut neutralized (${result.accuracy}% accuracy · ${result.barriersShattered} barriers shattered).`
      : `Held the range through Wave ${result.wave} with ${result.kills} confirmed kills and ${result.barrelsDetonated} barrel blasts.`;
  }
  if (finishScoreEl) finishScoreEl.textContent = String(result.score);
  if (finishKillsEl) finishKillsEl.textContent = String(result.kills);
  if (finishWaveEl) finishWaveEl.textContent = String(result.wave);
  if (finishBarrelKillsEl) finishBarrelKillsEl.textContent = String(result.barrelKills || 0);
  if (finishBestScoreEl) finishBestScoreEl.textContent = String(saveData.bestScore || result.score);
}

const keyState = { up: false, down: false, left: false, right: false, fire: false };
const touchDirState = { up: false, down: false, left: false, right: false };
let mouseFireHeld = false;
let touchFireHeld = false;
const pending = {
  roll: false,
  grenade: false,
  reload: false,
  cycleWeapon: false,
  weaponId: null,
};

const pointerNdc = new THREE.Vector2(0, 0.15);
const pointerStagePos = { x: 640, y: 300, active: false };
const raycaster = new THREE.Raycaster();
const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.15);
const aimIntersect = new THREE.Vector3(0, 1.15, 2.0);

function clearInputs() {
  keyState.up = false;
  keyState.down = false;
  keyState.left = false;
  keyState.right = false;
  keyState.fire = false;
  touchDirState.up = false;
  touchDirState.down = false;
  touchDirState.left = false;
  touchDirState.right = false;
  mouseFireHeld = false;
  touchFireHeld = false;
  pending.roll = false;
  pending.grenade = false;
  pending.reload = false;
  pending.cycleWeapon = false;
  pending.weaponId = null;
  if (touchControlsEl) {
    touchControlsEl.querySelectorAll('.pad-btn.is-pressed').forEach((el) => el.classList.remove('is-pressed'));
  }
}

function readDpadSnapshot() {
  if (window.GamesParkLandscape && typeof window.GamesParkLandscape.getDpadVector === 'function') {
    return window.GamesParkLandscape.getDpadVector();
  }
  return { x: 0, y: 0, mag: 0, active: false };
}

function updatePointerFromEvent(e) {
  if (!worldEl) return;
  const rect = worldEl.getBoundingClientRect();
  let sx = e.clientX - rect.left;
  let sy = e.clientY - rect.top;
  let sw = rect.width || window.innerWidth || 1;
  let sh = rect.height || window.innerHeight || 1;

  if (window.GamesParkLandscape && typeof window.GamesParkLandscape.mapPointer === 'function') {
    const mapped = window.GamesParkLandscape.mapPointer(e, worldEl);
    if (mapped && Number.isFinite(mapped.x) && Number.isFinite(mapped.y)) {
      sx = mapped.x;
      sy = mapped.y;
      if (Number.isFinite(mapped.width) && mapped.width > 0) sw = mapped.width;
      if (Number.isFinite(mapped.height) && mapped.height > 0) sh = mapped.height;
    }
  }

  pointerStagePos.x = clamp(sx, 0, sw);
  pointerStagePos.y = clamp(sy, 0, sh);
  pointerStagePos.active = true;
  pointerNdc.x = (pointerStagePos.x / sw) * 2 - 1;
  pointerNdc.y = -(pointerStagePos.y / sh) * 2 + 1;

  if (reticleEl && !detectTouchDevice()) {
    reticleEl.style.left = `${pointerStagePos.x.toFixed(1)}px`;
    reticleEl.style.top = `${pointerStagePos.y.toFixed(1)}px`;
  }
}

function resolveWorldAimPoint() {
  raycaster.setFromCamera(pointerNdc, camera);
  if (raycaster.ray.intersectPlane(aimPlane, aimIntersect)) {
    return { x: aimIntersect.x, z: aimIntersect.z };
  }
  return null;
}

function consumeInputFrame() {
  const isTouch = detectTouchDevice();
  const dpad = readDpadSnapshot();
  let moveX = (keyState.right ? 1 : 0) - (keyState.left ? 1 : 0);
  let moveZ = (keyState.down ? 1 : 0) - (keyState.up ? 1 : 0);

  if (dpad && dpad.active) {
    moveX = clamp(dpad.x, -1, 1);
    moveZ = clamp(dpad.y, -1, 1);
  } else if (moveX === 0 && moveZ === 0) {
    moveX = (touchDirState.right ? 1 : 0) - (touchDirState.left ? 1 : 0);
    moveZ = (touchDirState.down ? 1 : 0) - (touchDirState.up ? 1 : 0);
  }

  const worldAim = !isTouch && pointerStagePos.active ? resolveWorldAimPoint() : null;
  const out = {
    moveX,
    moveZ,
    aimX: worldAim ? worldAim.x : undefined,
    aimZ: worldAim ? worldAim.z : undefined,
    autoAim: isTouch || !pointerStagePos.active,
    fire: mouseFireHeld || keyState.fire || touchFireHeld,
    roll: pending.roll,
    grenade: pending.grenade,
    reload: pending.reload,
    cycleWeapon: pending.cycleWeapon,
    weaponId: pending.weaponId,
  };
  pending.roll = false;
  pending.grenade = false;
  pending.reload = false;
  pending.cycleWeapon = false;
  pending.weaponId = null;
  return out;
}

function bindTouchDirection(id, key) {
  const btn = document.getElementById(id);
  if (!btn) return;
  const down = (e) => {
    if (e && e.cancelable) e.preventDefault();
    audio.unlock();
    touchDirState[key] = true;
    btn.classList.add('is-pressed');
  };
  const up = (e) => {
    if (e && e.cancelable) e.preventDefault();
    touchDirState[key] = false;
    btn.classList.remove('is-pressed');
  };
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  btn.addEventListener('lostpointercapture', up);
}

bindTouchDirection('btn-mob-up', 'up');
bindTouchDirection('btn-mob-down', 'down');
bindTouchDirection('btn-mob-left', 'left');
bindTouchDirection('btn-mob-right', 'right');

const btnMobFire = document.getElementById('btn-mob-fire');
if (btnMobFire) {
  btnMobFire.addEventListener('pointerdown', (e) => {
    if (e && e.cancelable) e.preventDefault();
    audio.unlock();
    touchFireHeld = true;
    btnMobFire.classList.add('is-pressed');
  });
  const endFire = (e) => {
    if (e && e.cancelable) e.preventDefault();
    touchFireHeld = false;
    btnMobFire.classList.remove('is-pressed');
  };
  btnMobFire.addEventListener('pointerup', endFire);
  btnMobFire.addEventListener('pointercancel', endFire);
  btnMobFire.addEventListener('lostpointercapture', endFire);
}

function bindTouchTap(id, fn) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.addEventListener('pointerdown', (e) => {
    if (e && e.cancelable) e.preventDefault();
    audio.unlock();
    btn.classList.add('is-pressed');
    if (phase === 'playing') fn();
  });
  const endTap = (e) => {
    if (e && e.cancelable) e.preventDefault();
    btn.classList.remove('is-pressed');
  };
  btn.addEventListener('pointerup', endTap);
  btn.addEventListener('pointercancel', endTap);
  btn.addEventListener('lostpointercapture', endTap);
}

bindTouchTap('btn-mob-dash', () => { pending.roll = true; });
bindTouchTap('btn-mob-grenade', () => { pending.grenade = true; });
bindTouchTap('btn-mob-reload', () => { pending.reload = true; });

if (canvas) {
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    updatePointerFromEvent(e);
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (phase !== 'playing' || e.pointerType === 'touch') return;
    audio.unlock();
    updatePointerFromEvent(e);
    if (e.button === 0) mouseFireHeld = true;
    else if (e.button === 2) pending.grenade = true;
  });
  window.addEventListener('pointerup', (e) => {
    if (e.button === 0) mouseFireHeld = false;
  });
  canvas.addEventListener('contextmenu', (e) => {
    if (phase === 'playing') e.preventDefault();
  });
}

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (
    phase === 'playing' &&
    (code === 'Space' || code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight')
  ) {
    e.preventDefault();
  }

  if (code === 'KeyW' || code === 'ArrowUp') keyState.up = true;
  else if (code === 'KeyS' || code === 'ArrowDown') keyState.down = true;
  else if (code === 'KeyA' || code === 'ArrowLeft') keyState.left = true;
  else if (code === 'KeyD' || code === 'ArrowRight') keyState.right = true;
  else if (code === 'Space') {
    audio.unlock();
    keyState.fire = true;
  } else if ((code === 'ShiftLeft' || code === 'ShiftRight') && !e.repeat && phase === 'playing') {
    audio.unlock();
    pending.roll = true;
  } else if (code === 'KeyG' && !e.repeat && phase === 'playing') {
    audio.unlock();
    pending.grenade = true;
  } else if (code === 'KeyR' && !e.repeat && phase === 'playing') {
    audio.unlock();
    pending.reload = true;
  } else if (code === 'KeyQ' && !e.repeat && phase === 'playing') {
    audio.unlock();
    pending.cycleWeapon = true;
  } else if (code === 'Digit1' && !e.repeat) {
    selectWeapon('as-val');
  } else if (code === 'Digit2' && !e.repeat) {
    selectWeapon('m4a1');
  } else if (code === 'Digit3' && !e.repeat) {
    selectWeapon('spas12');
  } else if (code === 'Digit4' && !e.repeat) {
    selectWeapon('mp7');
  } else if (code === 'KeyM' && !e.repeat) {
    const nextMuted = audio.toggleMute();
    saveData = storage.savePrefs({ muted: nextMuted });
    syncAudioUi();
  } else if ((code === 'KeyP' || code === 'Escape') && !e.repeat) {
    if (phase === 'playing') pauseGame();
    else if (phase === 'paused') resumeGame();
  } else if (code === 'Enter' && !e.repeat && phase === 'ready') {
    startMode();
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'KeyW' || code === 'ArrowUp') keyState.up = false;
  else if (code === 'KeyS' || code === 'ArrowDown') keyState.down = false;
  else if (code === 'KeyA' || code === 'ArrowLeft') keyState.left = false;
  else if (code === 'KeyD' || code === 'ArrowRight') keyState.right = false;
  else if (code === 'Space') keyState.fire = false;
});

if (btnHub) {
  btnHub.addEventListener('click', (e) => {
    if (window.parent && window.parent !== window && typeof window.parent.postMessage === 'function') {
      e.preventDefault();
      window.parent.postMessage({ type: 'GAMESPARK_EXIT_TO_HUB', gameId: 'ruckade-killhouse' }, '*');
    }
  });
}

if (modePillsEl) {
  modePillsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.mode-pill[data-mode]');
    if (!btn) return;
    audio.unlock();
    selectMode(btn.dataset.mode);
  });
}

if (weaponGridEl) {
  weaponGridEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.weapon-card[data-weapon]');
    if (!btn) return;
    audio.unlock();
    selectWeapon(btn.dataset.weapon);
  });
}

if (weaponStripEl) {
  weaponStripEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.wpn-pill[data-weapon]');
    if (!btn) return;
    audio.unlock();
    selectWeapon(btn.dataset.weapon);
  });
}

if (btnStart) btnStart.addEventListener('click', () => startMode());
if (btnPause) btnPause.addEventListener('click', () => pauseGame());
if (btnResume) btnResume.addEventListener('click', () => resumeGame());
if (btnRestart) btnRestart.addEventListener('click', () => startMode());
if (btnPauseRestart) btnPauseRestart.addEventListener('click', () => startMode());
if (btnPauseMenu) btnPauseMenu.addEventListener('click', () => returnToMenu());
if (btnFinishRestart) btnFinishRestart.addEventListener('click', () => startMode());
if (btnFinishMenu) btnFinishMenu.addEventListener('click', () => returnToMenu());

if (btnAudio) {
  btnAudio.addEventListener('click', () => {
    audio.unlock();
    const nextMuted = audio.toggleMute();
    saveData = storage.savePrefs({ muted: nextMuted });
    syncAudioUi();
  });
}

if (btnQuality) {
  btnQuality.addEventListener('click', () => {
    audio.unlock();
    const idx = QUALITY_CYCLE.indexOf(activeTier);
    setQuality(QUALITY_CYCLE[(idx + 1) % QUALITY_CYCLE.length]);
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
if (btnFxAllOff) btnFxAllOff.addEventListener('click', () => setFxAll(false));
for (let i = 0; i < fxCheckboxes.length; i += 1) {
  const cb = fxCheckboxes[i];
  cb.addEventListener('change', () => {
    const id = cb.dataset.fxLayer;
    if (id in fxState) setFxLayer(id, cb.checked);
  });
}

function syncTouchVisibility() {
  const isTouch = detectTouchDevice();
  if (touchControlsEl) touchControlsEl.classList.toggle('is-visible', isTouch);
  document.body.classList.toggle('touch-ui-active', isTouch);
}

window.addEventListener('blur', clearInputs);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearInputs();
    if (phase === 'playing') pauseGame();
    else audio.setPaused(true);
  } else if (phase !== 'paused') {
    audio.setPaused(false);
  }
});

const camTargetPos = new THREE.Vector3();
const camTargetLook = new THREE.Vector3();
const camCurrentLook = new THREE.Vector3();
const shadowTargetVec = new THREE.Vector3();
const shadowFwdVec = new THREE.Vector3();
const projVec = new THREE.Vector3();

function updateCamera(dt, snap) {
  const h = snap.hero;
  const shake = snap.shakeIntensity || 0;
  const sx = shake > 0.01 ? Math.sin(elapsedTime * 74) * 0.42 * shake : 0;
  const sz = shake > 0.01 ? Math.cos(elapsedTime * 86) * 0.36 * shake : 0;

  if (phase === 'ready') {
    const sway = Math.sin(elapsedTime * 0.28) * 2.4;
    const leftOffset = window.innerWidth >= 780 ? -5.6 : -1.5;
    camTargetPos.set(leftOffset + sway, 17.6, 17.8);
    camTargetLook.set(leftOffset + 2.2 + sway * 0.4, 0.9, 1.8);
    camera.fov = 42;
  } else {
    const leadX = clamp((h.aimX - h.x) * 0.16, -2.6, 2.6);
    const leadZ = clamp((h.aimZ - h.z) * 0.16, -2.8, 2.2);
    camTargetPos.set(
      clamp(h.x + leadX * 0.65, -21, 21) + sx,
      18.5,
      clamp(h.z + 11.2 + leadZ * 0.45, -3.5, 25.5) + sz
    );
    camTargetLook.set(
      clamp(h.x + leadX, -22, 22),
      0.8,
      clamp(h.z + leadZ - 1.2, -14.5, 13.5)
    );
    camera.fov = 42 + (h.rollTimer > 0 ? 2.4 : 0);
  }

  if (!cameraSnapped) {
    camera.position.copy(camTargetPos);
    camCurrentLook.copy(camTargetLook);
    cameraSnapped = true;
  } else {
    const alpha = 1 - Math.exp(-8.5 * dt);
    camera.position.lerp(camTargetPos, alpha);
    camCurrentLook.lerp(camTargetLook, 1 - Math.exp(-10.5 * dt));
  }
  camera.lookAt(camCurrentLook);
  camera.updateProjectionMatrix();

  shadowTargetVec.set(h.x, 0, h.z);
  shadowFwdVec.set(Math.sin(h.yaw), 0, -Math.cos(h.yaw));
  shadowRig.updateTarget(shadowTargetVec, shadowFwdVec, 32);
}

function updateHud(snap, dt) {
  const h = snap.hero;
  if (hudModeEl) {
    hudModeEl.textContent =
      snap.mode === 'raid'
        ? `SECTOR 0${snap.sectorIndex} · RAID`
        : snap.mode === 'sandbox'
          ? 'RANGE SANDBOX'
          : `KILLHOUSE · WAVE ${snap.waveIndex}`;
  }
  if (hudScoreEl) hudScoreEl.textContent = `SCORE ${h.score}`;
  if (hudKillsEl) hudKillsEl.textContent = `KILLS ${h.kills}`;

  const hpPct = clamp((h.hp / Math.max(1, h.maxHp)) * 100, 0, 100);
  if (hudHpFillEl) {
    hudHpFillEl.style.width = `${hpPct.toFixed(1)}%`;
    hudHpFillEl.classList.toggle('is-warn', hpPct <= 55 && hpPct > 28);
    hudHpFillEl.classList.toggle('is-low', hpPct <= 28);
  }
  if (hudHpTextEl) hudHpTextEl.textContent = String(Math.ceil(h.hp));

  if (hudComboEl) {
    hudComboEl.hidden = h.combo < 2;
    if (h.combo >= 2) hudComboEl.textContent = `×${h.combo} STREAK`;
  }

  if (hudWeaponEl) hudWeaponEl.textContent = h.weaponName;
  if (hudAmmoEl) {
    if (h.reloading) {
      hudAmmoEl.textContent = 'RELOADING';
      hudAmmoEl.classList.add('is-reloading');
      hudAmmoEl.classList.remove('is-low');
    } else {
      hudAmmoEl.textContent = snap.mode === 'sandbox' ? `${h.mag} / ∞` : `${h.mag} / ${h.reserve}`;
      hudAmmoEl.classList.remove('is-reloading');
      hudAmmoEl.classList.toggle('is-low', h.mag <= Math.ceil(h.magSize * 0.25));
    }
  }
  syncWeaponStripUi(h.weaponId);

  if (hudGrenadesEl) {
    hudGrenadesEl.textContent = snap.mode === 'sandbox' ? 'FRAG ∞' : `FRAG ×${h.grenades}`;
    hudGrenadesEl.classList.toggle('is-empty', snap.mode !== 'sandbox' && h.grenades <= 0);
  }

  const stamPct = clamp((h.stamina / Math.max(1, h.maxStamina)) * 100, 0, 100);
  if (staminaLabelEl) staminaLabelEl.textContent = `STAMINA ${Math.round(h.stamina)}`;
  if (staminaFillEl) {
    staminaFillEl.style.width = `${stamPct.toFixed(1)}%`;
    staminaFillEl.classList.toggle('is-low', h.stamina < 32);
  }

  if (toastTimer > 0) {
    toastTimer = Math.max(0, toastTimer - dt);
    if (toastTimer <= 0 && combatToastEl) combatToastEl.classList.add('is-hidden');
  }

  if (damageFlashTimer > 0) {
    damageFlashTimer = Math.max(0, damageFlashTimer - dt);
    if (damageFlashTimer <= 0) document.body.classList.remove('damage-flash');
  }

  if (killMarkerState.timer > 0) {
    killMarkerState.timer = Math.max(0, killMarkerState.timer - dt);
    if (killMarkerEl) {
      if (killMarkerState.timer <= 0) {
        killMarkerEl.hidden = true;
      } else if (worldEl) {
        projVec.copy(killMarkerState.worldPos).project(camera);
        const w = worldEl.clientWidth || window.innerWidth || 1280;
        const hPx = worldEl.clientHeight || window.innerHeight || 720;
        const sx = clamp((projVec.x * 0.5 + 0.5) * w, 24, w - 24);
        const sy = clamp((-projVec.y * 0.5 + 0.5) * hPx, 24, hPx - 24);
        killMarkerEl.style.left = `${sx.toFixed(1)}px`;
        killMarkerEl.style.top = `${sy.toFixed(1)}px`;
      }
    }
  }
}

const _sortedEnemies = [];

function syncSceneMeshes(snap, dt) {
  heroRig.updatePose(snap.hero, dt, elapsedTime);
  world.syncProps(snap.props, snap.hero, fxState.shadows);
  ragdollPool.sync(snap.ragdolls, fxState.shadows);

  releaseUnusedEnemyRigs(snap.enemies);
  _sortedEnemies.length = 0;
  for (let i = 0; i < snap.enemies.length; i += 1) {
    const e = snap.enemies[i];
    if (!e.alive) continue;
    _sortedEnemies.push({ e, d: Math.hypot(e.x - snap.hero.x, e.z - snap.hero.z) });
  }
  _sortedEnemies.sort((a, b) => a.d - b.d);
  for (let i = 0; i < _sortedEnemies.length; i += 1) {
    const { e } = _sortedEnemies[i];
    const rig = getOrAcquireEnemyRig(e);
    rig.updatePose(e, elapsedTime, i < 5, fxState.shadows);
  }

  let tCount = 0;
  for (let i = 0; i < snap.projectiles.length && tCount < MAX_TRACERS; i += 1) {
    const p = snap.projectiles[i];
    const yaw = Math.atan2(p.vx, p.vz);
    _vPos.set(p.x, p.y, p.z);
    _eRot.set(0, yaw, 0);
    _qRot.setFromEuler(_eRot);
    _vScale.set(1, 1, p.owner === 'hero' ? 1.15 : 0.9);
    _m4.compose(_vPos, _qRot, _vScale);
    tracerInst.setMatrixAt(tCount, _m4);
    _cTmp.setHex(p.color || 0xffe082);
    tracerInst.setColorAt(tCount, _cTmp);
    tCount += 1;
  }
  tracerInst.count = tCount;
  if (tCount > 0) {
    tracerInst.instanceMatrix.needsUpdate = true;
    if (tracerInst.instanceColor) tracerInst.instanceColor.needsUpdate = true;
  }

  for (let i = 0; i < grenadeMeshes.length; i += 1) {
    const gm = grenadeMeshes[i];
    if (i < snap.grenades.length) {
      const g = snap.grenades[i];
      gm.visible = true;
      gm.position.set(g.x, g.y, g.z);
      gm.rotation.set(g.rx, 0, g.rz);
    } else {
      gm.visible = false;
    }
  }

  for (let i = 0; i < pickupMeshes.length; i += 1) {
    const slot = pickupMeshes[i];
    if (i < snap.pickups.length) {
      const pk = snap.pickups[i];
      slot.mesh.visible = true;
      slot.mesh.material = pk.kind === 'medkit' ? pickupMedMat : pickupAmmoMat;
      slot.halo.material.color.setHex(pk.kind === 'medkit' ? 0x34d399 : 0xf59e0b);
      slot.mesh.position.set(pk.x, 0.24 + Math.sin(elapsedTime * 4 + i) * 0.08, pk.z);
      slot.mesh.rotation.y = elapsedTime * 1.4 + i;
    } else {
      slot.mesh.visible = false;
    }
  }
}

function resizeRenderer() {
  const stageSize =
    window.GamesParkLandscape && typeof window.GamesParkLandscape.getStageSize === 'function'
      ? window.GamesParkLandscape.getStageSize(worldEl)
      : {
          width: worldEl.clientWidth || window.innerWidth,
          height: worldEl.clientHeight || window.innerHeight,
        };
  const w = Math.max(1, Math.round(stageSize.width));
  const h = Math.max(1, Math.round(stageSize.height));
  const dprCap = activeTier === 'ultra' ? 2.0 : activeTier === 'high' ? 1.5 : activeTier === 'medium' ? 1.2 : 1.0;
  const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  postPipeline.setSize(w, h, dpr);
  planarManager.resize(w, h);
}

function bindGraphicsGovernor() {
  if (!window.GamesParkGraphics) return;
  if (!fpsGovernor) {
    fpsGovernor = window.GamesParkGraphics.createFpsGovernor({
      thresholdFps: 42,
      windowMs: 2400,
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
    if (phase === 'playing') pauseGame();
    showCombatToast('WEBGL CONTEXT LOST — RECOVERING', 'warn', 3.0);
  },
  () => {
    contextLost = false;
    env.dispose();
    env = buildBiomeHdriEnvironment(renderer, scene, 'abyss-sanctum', {
      radius: 260,
      clouds: true,
      cloudCount: 24,
      cloudMinY: 42,
      cloudMaxY: 74,
      cloudSpread: 200,
      seed: 4507,
    });
    postPipeline.recreateTargets();
    applyAllFx();
    resizeRenderer();
    showCombatToast('GRAPHICS RESTORED', 'sector', 1.6);
  }
);

window.addEventListener('resize', () => {
  resizeRenderer();
  syncTouchVisibility();
});
if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onChange === 'function') {
  window.GamesParkLandscape.onChange(() => {
    resizeRenderer();
    syncTouchVisibility();
  });
}

const postRenderParams = {
  speedRatio: 0,
  boost: 0,
  drift: 0,
  motionStrength: 0,
  threshold: 1.02,
  bloomStrength: 0.52,
  ssaoRadius: 0.85,
  ssaoStrength: 0.66,
  sunDir: env.sunDir,
  sunShaftColor: 0xffb454,
  sunShaftWeight: 0.48,
  aerialStrength: 0.24,
  aerialColor: 0x101c2a,
  aerialStart: 28.0,
  aerialEnd: 140.0,
};

const _heroPosVec = new THREE.Vector3();
let lastFrameMs = performance.now();

function stepFrame(dt, rawDt = dt, overrideInput = null) {
  elapsedTime += dt;
  blastBlurPulse = Math.max(0, blastBlurPulse - dt * 2.2);

  if (fpsGovernor && phase === 'playing') {
    currentFps = Math.round(fpsGovernor.sample(rawDt));
  } else if (rawDt > 0 && rawDt < 0.25) {
    currentFps = Math.round(currentFps * 0.9 + (1 / rawDt) * 0.1);
  }

  let snap;
  if (phase === 'playing') {
    const input = overrideInput || consumeInputFrame();
    snap = sim.step(dt, input);
    updateHud(snap, dt);
  } else if (phase === 'ready') {
    snap = sim.stepShowcase(dt);
  } else {
    snap = sim.getSnapshot();
  }

  world.update(dt, elapsedTime);
  syncSceneMeshes(snap, dt);
  updateCamera(dt, snap);
  updateBrassShells(dt);
  updateExplosions(dt);
  updateDarkSmoke(dt);

  if (phase === 'playing' && snap.hero.alive) {
    const spd = Math.hypot(snap.hero.vx, snap.hero.vz);
    if (spd > 1.8 && snap.hero.rollTimer <= 0) {
      footstepAccum += dt * (spd / 4.2);
      if (footstepAccum >= 0.36) {
        footstepAccum = 0;
        audio.playFootstep();
        if (fxState.particles) {
          tireVfx.emitPlume(
            snap.hero.x,
            0.08,
            snap.hero.z,
            -snap.hero.vx * 0.14,
            0.9,
            -snap.hero.vz * 0.14,
            'gravel',
            0.34
          );
        }
      }
    }
  }
  tireVfx.update(dt);
}

function renderFrame(dt) {
  const snap = sim.getSnapshot();
  camera.updateMatrixWorld();
  env.update(dt, camera.position);

  if (fxState.planar) {
    _heroPosVec.set(snap.hero.x, 0, snap.hero.z);
    planarManager.update(scene, camera, _heroPosVec, null, dt);
  }

  const rollBoost = snap.hero.rollTimer > 0 ? 0.65 : 0;
  const motionAmt = fxState.postfx ? clamp(Math.max(blastBlurPulse, rollBoost), 0, 1) : 0;

  postRenderParams.speedRatio = motionAmt;
  postRenderParams.boost = rollBoost > 0 || blastBlurPulse > 0.35 ? 0.45 : 0;
  postRenderParams.drift = clamp(snap.slipAngle, -0.45, 0.45);
  postRenderParams.motionStrength = motionAmt * 0.56;
  postRenderParams.threshold = 1.02;
  postRenderParams.bloomStrength = fxState.postfx ? 0.52 : 0;
  postRenderParams.sunDir = env.sunDir;
  postRenderParams.aerialStrength = fxState.postfx && fxState.hdri ? 0.24 : 0.0;

  postPipeline.render(scene, camera, postRenderParams);
}

function animate(now) {
  requestAnimationFrame(animate);
  if (contextLost) return;
  const rawDt = (now - lastFrameMs) / 1000;
  lastFrameMs = now;
  const dt = clamp(rawDt, 0.001, 0.05);
  stepFrame(dt, rawDt);
  renderFrame(dt);
}

function getGlError() {
  try {
    const gl = renderer.getContext();
    return gl ? gl.getError() : 0;
  } catch {
    return 0;
  }
}

function getPerformanceStats() {
  const postState = postPipeline.getState();
  const rStats =
    postState.lastSceneStats && postState.lastSceneStats.calls > 0
      ? postState.lastSceneStats
      : getRendererStats(renderer);
  const info = renderer.info;
  let shadowCasters = 0;
  scene.traverse((o) => {
    if (o.isMesh && o.visible && o.castShadow) shadowCasters += 1;
  });
  return {
    fps: currentFps,
    drawCalls: rStats.calls,
    triangles: rStats.triangles,
    geometries: info?.memory?.geometries ?? rStats.geometries ?? 0,
    textures: info?.memory?.textures ?? rStats.textures ?? 0,
    glErr: getGlError(),
    shadowCasters,
    planarReflectors: planarManager.getCount(),
    planarActiveCount: planarManager.getActiveCount(),
    quality: activeTier,
  };
}

function getRealismAudit() {
  const snap = sim.getSnapshot();
  return buildRealismAuditReport({
    scene,
    renderer,
    proceduralNoise: fxState.noise,
    noise: world.noise,
    getSurfaceBump: world.getSurfaceBump,
    pbrSets: [...world.pbrSets, ...heroRig.pbrSets],
    env,
    shadowRig,
    contactAo: heroRig.contactAo,
    contactAoCount: 1 + enemyRigPool.size,
    planarManager,
    tireVfx,
    headlightRig: heroRig.headlightRig,
    vehicleBeams: heroRig.headlightRig.beamCount,
    trackShafts: world.getVolumetricShaftCount(),
    postPipeline,
    hasSuspension: true,
    suspHeave: snap.suspHeave,
    suspRoll: snap.suspRoll,
    suspPitch: snap.suspPitch,
    slipAngle: snap.slipAngle,
    isDrifting: snap.isDrifting,
    wheelCompression: snap.wheelCompression,
    surfaceType: 'concrete',
    fx: {
      pbr: fxState.normals && fxState.roughness,
      sky: fxState.hdri,
      shadows: fxState.shadows,
      water: fxState.planar,
      dust: fxState.particles,
      volumetric: fxState.hdri,
      motion: fxState.postfx,
    },
  });
}

function getQaState() {
  const snap = sim.getSnapshot();
  const perf = getPerformanceStats();
  const dpad = readDpadSnapshot();
  return {
    phase,
    status: phase,
    mode: snap.mode,
    waveIndex: snap.waveIndex,
    sectorIndex: snap.sectorIndex,
    score: snap.hero.score,
    kills: snap.hero.kills,
    barrelKills: snap.hero.barrelKills,
    barrelsDetonated: snap.hero.barrelsDetonated,
    barriersShattered: snap.hero.barriersShattered,
    cratesBroken: snap.hero.cratesBroken,
    aliveEnemies: snap.aliveEnemies,
    activeRagdolls: snap.activeRagdolls,
    intactProps: snap.intactProps,
    hero: {
      x: Number(snap.hero.x.toFixed(2)),
      z: Number(snap.hero.z.toFixed(2)),
      hp: Math.round(snap.hero.hp),
      stamina: Math.round(snap.hero.stamina),
      weaponId: snap.hero.weaponId,
      mag: snap.hero.mag,
      reserve: snap.hero.reserve,
      grenades: snap.hero.grenades,
      rollTimer: Number(snap.hero.rollTimer.toFixed(2)),
    },
    fx: { ...fxState },
    dpadVector: {
      x: dpad.x,
      y: dpad.y,
      mag: dpad.mag,
      active: Boolean(dpad.active),
    },
    ...perf,
  };
}

const debugApi = {
  version: 1,
  getRealismAudit,
  getPerformanceStats,
  getState: getQaState,
  getStats: () => ({ ...saveData, ...getQaState() }),
  startMode,
  start: startMode,
  selectMode,
  selectWeapon,
  setQuality,
  setFxLayer,
  setFxAll,
  respawnProps() {
    sim.resetProps();
    return getQaState();
  },
  triggerDemoExplosion() {
    if (phase !== 'playing') startMode();
    const res = sim.triggerDemoExplosion();
    for (let i = 0; i < 4; i += 1) stepFrame(0.02, 0.02);
    renderFrame(0.016);
    return { ...res, state: getQaState() };
  },
  triggerDemoKill() {
    if (phase !== 'playing') startMode();
    const res = sim.triggerDemoKill();
    for (let i = 0; i < 3; i += 1) stepFrame(0.016, 0.016);
    renderFrame(0.016);
    return { ...res, state: getQaState() };
  },
  triggerDemoBarrierShatter() {
    if (phase !== 'playing') startMode();
    const res = sim.triggerDemoBarrierShatter();
    for (let i = 0; i < 5; i += 1) stepFrame(0.02, 0.02);
    renderFrame(0.016);
    return { ...res, state: getQaState() };
  },
  pause: pauseGame,
  resume: resumeGame,
  returnToMenu,
  _stepForTest(dt = 0.016, input = null) {
    stepFrame(dt, dt, input);
    renderFrame(dt);
    return getQaState();
  },
};

window.__RUCKADE__ = debugApi;
window.__GAME_DEBUG__ = debugApi;
window.__GAME__ = debugApi;
window.__GA__ = debugApi;

syncTouchVisibility();
syncAudioUi();
syncQualityUi();
syncStartModalUi();
syncWeaponStripUi(selectedWeapon);
setModalPhase('ready');

const initialSnap = sim.startRun(selectedMode, selectedWeapon);
world.update(0.016, 0);
syncSceneMeshes(initialSnap, 0.016);
applyAllFx();
resizeRenderer();
updateCamera(0.016, initialSnap);

const prewarmGroup = new THREE.Group();
const prewarmGeo = new THREE.BoxGeometry(0.05, 0.05, 0.05);
const pwHit = new THREE.Mesh(prewarmGeo, operatorFactory.hitFlashMat);
const pwProp = new THREE.Mesh(prewarmGeo, world.propFlashMat);
pwHit.position.set(0, -10, 0);
pwProp.position.set(0, -10, 0);
prewarmGroup.add(pwHit, pwProp);
scene.add(prewarmGroup);

const prevPrewarm = [];
const prewarmObjects = [
  explosionPool[0]?.group,
  darkSmokePool[0]?.sprite,
  grenadeMeshes[0],
  pickupMeshes[0]?.mesh,
  ragdollPool.slots[0]?.rig?.root,
  enemyRigsFree.rifleman[0]?.group,
  enemyRigsFree.breacher[0]?.group,
  enemyRigsFree.shield[0]?.group,
  enemyRigsFree.juggernaut[0]?.group,
];
for (let i = 0; i < prewarmObjects.length; i += 1) {
  const obj = prewarmObjects[i];
  if (obj) {
    prevPrewarm.push([obj, obj.visible]);
    obj.visible = true;
  }
}
const prevTracerC = tracerInst.count;
const prevShellC = shellInst.count;
const prevWoodC = world.woodDebrisInst.count;
const prevConcC = world.concreteDebrisInst.count;
tracerInst.count = 1;
shellInst.count = 1;
world.woodDebrisInst.count = 1;
world.concreteDebrisInst.count = 1;
try {
  renderer.compile(scene, camera);
} catch {}
tracerInst.count = prevTracerC;
shellInst.count = prevShellC;
world.woodDebrisInst.count = prevWoodC;
world.concreteDebrisInst.count = prevConcC;
for (let i = 0; i < prevPrewarm.length; i += 1) {
  prevPrewarm[i][0].visible = prevPrewarm[i][1];
}
scene.remove(prewarmGroup);
prewarmGeo.dispose();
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
