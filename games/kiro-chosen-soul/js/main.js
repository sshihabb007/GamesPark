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
import { SOUL_ASPECTS, createCharacterFactory } from './characters.js';
import { createSanctuaryWorld } from './sanctuary-world.js';
import { MODES, createCombatEngine } from './combat-engine.js';
import { KiroAudio } from './audio.js';
import { KiroStorage, VALID_ASPECTS, VALID_MODES } from './storage.js';

window.__GA_READY__ = false;

const QUALITY_CYCLE = Object.freeze(['ultra', 'high', 'medium', 'eco']);
const FX_LAYER_IDS = Object.freeze([
  'ssao',
  'bloom',
  'fxaa',
  'aerial',
  'shadows',
  'foliage',
  'particles',
  'grading',
]);

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function formatTimerSec(sec) {
  const safe = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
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
const hudStageEl = document.getElementById('hud-stage');
const hudSoulsEl = document.getElementById('hud-souls');
const hudComboEl = document.getElementById('hud-combo');
const btnQuality = document.getElementById('btn-quality');
const btnAudio = document.getElementById('btn-audio');
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnRestart = document.getElementById('btn-restart');
const btnPause = document.getElementById('btn-pause');

const bossHudEl = document.getElementById('boss-hud');
const bossNameEl = document.getElementById('boss-name');
const bossPhaseEl = document.getElementById('boss-phase');
const bossHpFillEl = document.getElementById('boss-hp-fill');
const bossStaggerFillEl = document.getElementById('boss-stagger-fill');
const bossHpTrackEl = bossHpFillEl ? bossHpFillEl.parentElement : null;
const bossStaggerTrackEl = bossStaggerFillEl ? bossStaggerFillEl.parentElement : null;

const kiroHpFillEl = document.getElementById('kiro-hp-fill');
const kiroHpTextEl = document.getElementById('kiro-hp-text');
const kiroSpiritFillEl = document.getElementById('kiro-spirit-fill');
const finisherPromptEl = document.getElementById('finisher-prompt');

const runeSlashEl = document.getElementById('rune-slash');
const runeFlameEl = document.getElementById('rune-flame');
const runeDashEl = document.getElementById('rune-dash');
const runeParryEl = document.getElementById('rune-parry');

const fxToggleBtn = document.getElementById('fx-toggle-btn');
const fxCountEl = document.getElementById('fx-count');
const fxPanelEl = document.getElementById('fx-panel');
const btnFxAllOn = document.getElementById('btn-fx-all-on');
const btnFxAllOff = document.getElementById('btn-fx-all-off');
const fxCheckboxes = Array.from(document.querySelectorAll('#fx-panel input[data-fx-layer]'));

const storyToastEl = document.getElementById('story-toast');
const touchControlsEl = document.getElementById('touch-controls');

const startModalEl = document.getElementById('start-modal');
const modePillsEl = document.getElementById('mode-pills');
const modeTaglineEl = document.getElementById('mode-tagline');
const aspectGridEl = document.getElementById('aspect-grid');
const aspectTaglineEl = document.getElementById('aspect-tagline');
const btnStart = document.getElementById('btn-start');
const readyBestScoreEl = document.getElementById('ready-best-score');
const readyBossesEl = document.getElementById('ready-bosses');
const readyWraithsEl = document.getElementById('ready-wraiths');
const readyFastestBossEl = document.getElementById('ready-fastest-boss');

const pauseModalEl = document.getElementById('pause-modal');
const pauseStageLabelEl = document.getElementById('pause-stage-label');
const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnPauseMenu = document.getElementById('btn-pause-menu');

const finishModalEl = document.getElementById('finish-modal');
const finishKickerEl = document.getElementById('finish-kicker');
const finishTitleEl = document.getElementById('finish-title');
const finishSubEl = document.getElementById('finish-sub');
const finishScoreEl = document.getElementById('finish-score');
const finishWraithsEl = document.getElementById('finish-wraiths');
const finishComboEl = document.getElementById('finish-combo');
const finishTimeEl = document.getElementById('finish-time');
const finishBestScoreEl = document.getElementById('finish-best-score');
const finishFastestBossEl = document.getElementById('finish-fastest-boss');
const btnFinishRestart = document.getElementById('btn-finish-restart');
const btnFinishMenu = document.getElementById('btn-finish-menu');

const storage = new KiroStorage();
let saveData = storage.load();
let selectedMode = VALID_MODES.includes(saveData.selectedMode) ? saveData.selectedMode : 'journey';
let selectedAspect = VALID_ASPECTS.includes(saveData.selectedAspect) ? saveData.selectedAspect : 'azure';
let phase = 'ready';
let activeStage = 'sanctuary';
let elapsedTime = 0;
let currentFps = 60;
let contextLost = false;
let toastTimer = 0;
let dashBlurPulse = 0;
let finisherPillarTimer = 0;
let waterfallMistAccum = 0;
let footstepDustAccum = 0;
let cameraSnapped = false;
let fpsGovernor = null;

const fxState = {
  ssao: true,
  bloom: true,
  fxaa: true,
  aerial: true,
  shadows: true,
  foliage: true,
  particles: true,
  grading: true,
};

const audio = new KiroAudio(saveData.muted);

let qualityProfile = getQualityProfile();
let activeTier = QUALITY_CYCLE.includes(saveData.qualityTier)
  ? saveData.qualityTier
  : qualityProfile.tier || 'high';

const renderer = createCinemaRenderer(canvas, { exposure: 1.12 });
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xc4d4c6, 0.00145);

const camera = new THREE.PerspectiveCamera(56, 16 / 9, 0.14, 520);

let envSanctuary = buildBiomeHdriEnvironment(renderer, scene, 'alpine-gold', {
  radius: 300,
  clouds: true,
  cloudCount: 42,
  cloudMinY: 56,
  cloudMaxY: 96,
  cloudSpread: 240,
  seed: 4201,
});

let envAbyss = buildBiomeHdriEnvironment(renderer, null, 'abyss-sanctum', {
  radius: 300,
  clouds: true,
  cloudCount: 22,
  cloudMinY: 36,
  cloudMaxY: 58,
  cloudSpread: 180,
  seed: 4209,
});
if (envAbyss.skyDome && envAbyss.skyDome.uniforms && envAbyss.skyDome.uniforms.uStars) {
  envAbyss.skyDome.uniforms.uStars.value = 0.0;
}
scene.add(envAbyss.skyDome.mesh);
if (envAbyss.cloudLayer) scene.add(envAbyss.cloudLayer.group);
envAbyss.setSkyVisible(false);

const shadowRig = createShadowSunRig(scene, activeTier, {
  renderer,
  sunDir: envSanctuary.sunDir,
  sunColor: 0xffe2b2,
  sunIntensity: 2.38,
  hemiSky: 0xc2e2ff,
  hemiGround: 0x2c3c2a,
  hemiIntensity: 0.62,
  ambientColor: 0x6b7c74,
  ambientIntensity: 0.12,
  frustumRadius: 34,
  lightDistance: 68,
  lookAhead: 6,
  minSunY: 0.48,
  near: 4,
  far: 175,
});

const world = createSanctuaryWorld(scene);
const planarManager = createDirectionalPlanarManager(renderer, activeTier);
world.initPlanarReflections(planarManager);

const charFactory = createCharacterFactory(scene);
const kiroRig = charFactory.createKiroRig(selectedAspect);
const bossRig = charFactory.createAbyssGuardianRig();
bossRig.group.visible = false;

const wraithRigPool = new Map();
const wraithRigsFree = {
  wraith: [],
  stalker: [],
};

for (let i = 0; i < 4; i += 1) {
  const r = charFactory.createWraithRig('wraith');
  r.group.visible = false;
  wraithRigsFree.wraith.push(r);
}
for (let i = 0; i < 2; i += 1) {
  const r = charFactory.createWraithRig('stalker');
  r.group.visible = false;
  wraithRigsFree.stalker.push(r);
}

const tireVfx = createTireVfxPool(scene, activeTier);

const postPipeline = createRealismPostPipeline(renderer, scene, camera, {
  tier: activeTier,
  gradePreset: 'alpine-gold',
  threshold: 1.28,
  bloomStrength: 0.44,
  bloomEnabled: true,
  motionEnabled: true,
  colorGradingEnabled: true,
  sunShaftsEnabled: true,
  ssaoEnabled: true,
  fxaaEnabled: true,
  ssaoStrength: 0.66,
  ssaoRadius: 0.85,
  aerialStrength: 0.28,
  aerialColor: 0xbcd4c8,
  aerialStart: 48.0,
  aerialEnd: 265.0,
});

// ==================== Zero-GC Combat VFX Pools ====================
const vfxGroup = new THREE.Group();
vfxGroup.name = 'kiro-combat-vfx';
scene.add(vfxGroup);

const projGeo = new THREE.SphereGeometry(0.46, 12, 10);
const projPool = [];
for (let i = 0; i < 16; i += 1) {
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffb347,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(projGeo, mat);
  const halo = createEmissiveHalo(0xff8c24, 2.2, 0.85);
  mesh.add(halo);
  mesh.visible = false;
  mesh.renderOrder = 9;
  vfxGroup.add(mesh);
  projPool.push({ mesh, mat, halo });
}

const ringGeo = new THREE.RingGeometry(0.84, 1.0, 40);
ringGeo.rotateX(-Math.PI * 0.5);
const shockwavePool = [];
for (let i = 0; i < 8; i += 1) {
  const mat = new THREE.MeshBasicMaterial({
    color: 0x38f2ff,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(ringGeo, mat);
  mesh.visible = false;
  mesh.renderOrder = 8;
  vfxGroup.add(mesh);
  shockwavePool.push({ mesh, mat });
}

const pillarGeo = new THREE.CylinderGeometry(0.45, 2.6, 26.0, 18, 1, true);
pillarGeo.translate(0, 13.0, 0);
const pillarMat = new THREE.MeshBasicMaterial({
  color: 0x67f5ff,
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const finisherPillarMesh = new THREE.Mesh(pillarGeo, pillarMat);
finisherPillarMesh.visible = false;
finisherPillarMesh.renderOrder = 10;
vfxGroup.add(finisherPillarMesh);

function showStoryToast(text, variant = '', duration = 2.4) {
  if (!storyToastEl) return;
  storyToastEl.textContent = text;
  storyToastEl.className = `story-toast${variant ? ` is-${variant}` : ''}`;
  toastTimer = duration;
}

function getActiveEnv() {
  return activeStage === 'abyss' ? envAbyss : envSanctuary;
}

function applyStageAtmosphere(nextStage) {
  const resolved = nextStage === 'abyss' ? 'abyss' : 'sanctuary';
  activeStage = resolved;
  const isSanctuary = resolved === 'sanctuary';
  const envNow = getActiveEnv();

  world.setStage(resolved);
  document.body.classList.toggle('stage-abyss', !isSanctuary);

  envSanctuary.setSkyVisible(isSanctuary && fxState.aerial);
  envAbyss.setSkyVisible(!isSanctuary && fxState.aerial);
  scene.environment = envNow.envMap;
  scene.environmentIntensity = fxState.aerial ? (isSanctuary ? 1.12 : 0.96) : 0;

  if (scene.fog) {
    scene.fog.color.setHex(isSanctuary ? 0xc2d8cc : 0x081e2c);
    scene.fog.density = fxState.aerial ? (isSanctuary ? 0.00145 : 0.0115) : 0;
  }

  shadowRig.setSunDir(envNow.sunDir);
  if (isSanctuary) {
    shadowRig.setColors({
      sun: 0xffe2b2,
      sunIntensity: 2.38,
      hemiSky: 0xc2e2ff,
      hemiGround: 0x2c3c2a,
      hemiIntensity: 0.62,
      ambient: 0x6b7c74,
      ambientIntensity: 0.12,
    });
    postPipeline.setGradePreset('alpine-gold');
  } else {
    shadowRig.setColors({
      sun: 0x7ef2e2,
      sunIntensity: 2.05,
      hemiSky: 0x3b8ea2,
      hemiGround: 0x091622,
      hemiIntensity: 0.62,
      ambient: 0x1e3f52,
      ambientIntensity: 0.13,
    });
    postPipeline.setGradePreset('abyss-sanctum');
  }

  if (hudStageEl) {
    hudStageEl.textContent = isSanctuary ? 'SKY SANCTUARY' : 'THE ABYSS SANCTUM';
  }
  if (bossHudEl) {
    bossHudEl.hidden = isSanctuary;
  }
  bossRig.group.visible = !isSanctuary;

  audio.setAmbience(phase === 'ready' ? 'menu' : resolved);
  cameraSnapped = false;
}

function emitBurst(x, y, z, count, surfaceType, speed = 4.5, intensity = 0.85) {
  if (!fxState.particles) return;
  for (let i = 0; i < count; i += 1) {
    const a = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.4;
    const spd = speed * (0.45 + Math.random() * 0.75);
    tireVfx.emitPlume(
      x + (Math.random() - 0.5) * 0.4,
      y + Math.random() * 0.4,
      z + (Math.random() - 0.5) * 0.4,
      Math.cos(a) * spd,
      1.6 + Math.random() * 3.8,
      Math.sin(a) * spd,
      surfaceType,
      intensity
    );
  }
}

function releaseUnusedWraithRigs(activeWraiths) {
  const activeIds = new Set();
  for (let i = 0; i < activeWraiths.length; i += 1) {
    const w = activeWraiths[i];
    if (w.alive || w.deathTimer > 0) activeIds.add(w.id);
  }
  for (const [id, entry] of wraithRigPool.entries()) {
    if (!activeIds.has(id)) {
      entry.rig.group.visible = false;
      wraithRigsFree[entry.variant].push(entry.rig);
      wraithRigPool.delete(id);
    }
  }
}

function getOrAcquireWraithRig(w) {
  const existing = wraithRigPool.get(w.id);
  if (existing) return existing.rig;
  const bucket = w.variant === 'stalker' ? wraithRigsFree.stalker : wraithRigsFree.wraith;
  const rig = bucket.length > 0 ? bucket.pop() : charFactory.createWraithRig(w.variant);
  rig.setVisualFlags({ shadows: fxState.shadows, contactAoOn: fxState.shadows });
  wraithRigPool.set(w.id, { rig, variant: w.variant });
  return rig;
}

const combat = createCombatEngine({
  onEvent(type, payload) {
    if (type === 'stage-enter') {
      applyStageAtmosphere(payload.stage);
      const snap = combat.getSnapshot();
      kiroRig.resetPose(snap.kiro.x, snap.kiro.y, snap.kiro.z, snap.kiro.yaw);
      if (payload.stage === 'abyss') {
        showStoryToast('THE ABYSS SANCTUM · ABYSS GUARDIAN AWAKENS', 'abyss', 3.0);
      } else if (phase === 'playing') {
        showStoryToast('SKY SANCTUARY · PURGE THE VOID WRAITHS', '', 2.5);
      }
    } else if (type === 'wave-spawn') {
      if (payload.wave > 1) {
        showStoryToast('VOID STALKERS DESCEND ON THE SANCTUARY', '', 2.2);
      }
    } else if (type === 'slash') {
      audio.playSlash(payload.step);
      dashBlurPulse = Math.max(dashBlurPulse, payload.step === 2 ? 0.52 : 0.24);
      if (fxState.particles) {
        kiroRig.spawnSlashArc(payload.x, payload.y - 1.1, payload.z, payload.yaw, payload.step);
      }
      emitBurst(payload.x, payload.y, payload.z, payload.step === 2 ? 6 : 3, 'stars', 3.6, 0.62);
    } else if (type === 'hit') {
      audio.playHit(payload.heavy);
      emitBurst(payload.x, payload.y, payload.z, payload.heavy ? 10 : 5, 'stars', 5.4, 0.88);
      if (payload.heavy) {
        emitBurst(payload.x, payload.y, payload.z, 5, 'wet', 4.2, 0.68);
      }
    } else if (type === 'flame') {
      audio.playFlame();
      emitBurst(payload.x, payload.y, payload.z, 8, 'sparks', 4.8, 0.9);
    } else if (type === 'flame-impact') {
      audio.playHit(true);
      emitBurst(payload.x, payload.y, payload.z, 14, 'sparks', 7.2, 1.0);
      emitBurst(payload.x, payload.y, payload.z, 8, 'smoke', 3.4, 0.78);
    } else if (type === 'dash') {
      audio.playDash();
      dashBlurPulse = Math.max(dashBlurPulse, 0.85);
      emitBurst(payload.x, payload.y, payload.z, 7, 'stars', 3.4, 0.8);
    } else if (type === 'jump') {
      audio.playJump();
      emitBurst(payload.x, payload.y + 0.1, payload.z, 5, activeStage === 'abyss' ? 'wet' : 'dirt', 2.6, 0.55);
    } else if (type === 'plunge-land') {
      audio.playHit(true);
      emitBurst(payload.x, payload.y + 0.2, payload.z, 14, 'stars', 6.5, 0.92);
      emitBurst(payload.x, payload.y + 0.2, payload.z, 8, activeStage === 'abyss' ? 'wet' : 'dirt', 4.5, 0.75);
    } else if (type === 'parry-start') {
      emitBurst(payload.x, payload.y, payload.z, 4, 'stars', 2.5, 0.55);
    } else if (type === 'parry-success') {
      audio.playParry();
      dashBlurPulse = Math.max(dashBlurPulse, 0.6);
      emitBurst(payload.x, payload.y, payload.z, 16, 'stars', 7.5, 1.0);
      showStoryToast('SOUL PARRY · COUNTER BREAK!', 'finisher', 1.5);
    } else if (type === 'wraith-slain') {
      audio.playHit(true);
      emitBurst(payload.x, payload.y, payload.z, 14, 'smoke', 4.6, 0.9);
      emitBurst(payload.x, payload.y, payload.z, 10, 'stars', 5.2, 0.9);
    } else if (type === 'portal-unsealed') {
      audio.playPortal();
      showStoryToast('SANCTUM PORTAL UNSEALED · ASCEND THE STAIRS!', 'portal', 3.4);
      emitBurst(payload.x, payload.y + 3.0, payload.z, 18, 'stars', 6.2, 1.0);
    } else if (type === 'portal-enter') {
      audio.playPortal();
    } else if (type === 'boss-slam') {
      audio.playBossSlam();
      emitBurst(payload.x, 0.25, payload.z, 18, 'wet', 7.8, 1.0);
      emitBurst(payload.x, 0.4, payload.z, 12, 'smoke', 5.4, 0.9);
    } else if (type === 'boss-phase') {
      audio.playBossSlam();
      showStoryToast(`ABYSS GUARDIAN · ${payload.label}`, 'abyss', 2.4);
    } else if (type === 'boss-staggered') {
      audio.playParry();
      showStoryToast('GUARDIAN STAGGERED · PRESS F FOR SKY-LEAP FINISHER!', 'finisher', 3.0);
    } else if (type === 'finisher-start') {
      audio.playFinisher();
      dashBlurPulse = 1.0;
      showStoryToast('SKY-LEAP SOUL-BLADE FINISHER!', 'finisher', 1.9);
    } else if (type === 'finisher-impact') {
      finisherPillarMesh.position.set(payload.x, 0, payload.z);
      finisherPillarTimer = 0.72;
      finisherPillarMesh.visible = true;
      emitBurst(payload.x, 0.5, payload.z, 22, 'stars', 9.2, 1.0);
      emitBurst(payload.x, 0.6, payload.z, 16, 'sparks', 8.4, 1.0);
    } else if (type === 'boss-defeated') {
      audio.playVictory();
      showStoryToast('THE ABYSS GUARDIAN HAS FALLEN!', 'portal', 2.6);
    } else if (type === 'kiro-hurt') {
      audio.playHurt();
      emitBurst(payload.x, payload.y, payload.z, 8, 'sparks', 4.0, 0.7);
    } else if (type === 'run-finish') {
      handleFinish(payload);
    }
  },
});

function syncFxUi() {
  let activeCount = 0;
  for (let i = 0; i < FX_LAYER_IDS.length; i += 1) {
    if (fxState[FX_LAYER_IDS[i]]) activeCount += 1;
  }
  if (fxCountEl) {
    fxCountEl.textContent = `${activeCount}/${FX_LAYER_IDS.length}`;
  }
  for (let i = 0; i < fxCheckboxes.length; i += 1) {
    const cb = fxCheckboxes[i];
    const id = cb.dataset.fxLayer;
    if (id in fxState) {
      cb.checked = Boolean(fxState[id]);
    }
  }
}

function applyAllFx() {
  const isSanctuary = activeStage === 'sanctuary';
  const envNow = getActiveEnv();

  envSanctuary.setSkyVisible(isSanctuary && fxState.aerial);
  envAbyss.setSkyVisible(!isSanctuary && fxState.aerial);
  scene.environment = envNow.envMap;
  scene.environmentIntensity = fxState.aerial ? (isSanctuary ? 1.12 : 0.96) : 0;
  if (scene.fog) {
    scene.fog.density = fxState.aerial ? (isSanctuary ? 0.00145 : 0.0115) : 0;
  }

  shadowRig.setEnabled(fxState.shadows);
  world.setVisualFlags({
    foliage: fxState.foliage,
    volumetric: fxState.aerial,
    shadows: fxState.shadows,
  });
  kiroRig.setVisualFlags({
    shadows: fxState.shadows,
    contactAoOn: fxState.shadows,
    volumetric: fxState.aerial,
    particles: fxState.particles,
  });
  bossRig.setVisualFlags({
    shadows: fxState.shadows,
    contactAoOn: fxState.shadows,
  });
  for (const entry of wraithRigPool.values()) {
    entry.rig.setVisualFlags({ shadows: fxState.shadows, contactAoOn: fxState.shadows });
  }

  planarManager.setEnabled(fxState.aerial || fxState.grading);
  tireVfx.setEnabled(fxState.particles);
  vfxGroup.visible = fxState.particles;

  postPipeline.setSsaoEnabled(fxState.ssao);
  postPipeline.setBloomEnabled(fxState.bloom);
  postPipeline.setFxaaEnabled(fxState.fxaa);
  postPipeline.setColorGradingEnabled(fxState.grading);
  postPipeline.setMotionEnabled(fxState.grading);
  postPipeline.setSunShaftsEnabled(fxState.aerial && fxState.bloom);
  postPipeline.setAerialPerspective({
    strength: fxState.aerial ? (isSanctuary ? 0.28 : 0.48) : 0.0,
    color: isSanctuary ? 0xbcd4c8 : 0x081e2c,
    start: isSanctuary ? 48.0 : 16.0,
    end: isSanctuary ? 265.0 : 94.0,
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
  if (btnQuality) {
    btnQuality.textContent = String(activeTier || 'high').toUpperCase();
  }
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
  if (aspectGridEl) {
    aspectGridEl.querySelectorAll('.aspect-card[data-aspect]').forEach((el) => {
      const active = el.dataset.aspect === selectedAspect;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-checked', String(active));
    });
  }
  if (aspectTaglineEl && SOUL_ASPECTS[selectedAspect]) {
    aspectTaglineEl.textContent = SOUL_ASPECTS[selectedAspect].tagline;
  }
  if (readyBestScoreEl) readyBestScoreEl.textContent = String(saveData.bestScore || 0);
  if (readyBossesEl) readyBossesEl.textContent = String(saveData.bossesDefeated || 0);
  if (readyWraithsEl) readyWraithsEl.textContent = String(saveData.wraithsSlain || 0);
  if (readyFastestBossEl) {
    readyFastestBossEl.textContent =
      saveData.fastestBossSec > 0 ? `${saveData.fastestBossSec.toFixed(1)}s` : '--.-s';
  }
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
  if (phase === 'ready') {
    combat.startRun(selectedMode, selectedAspect);
    const snap = combat.getSnapshot();
    kiroRig.resetPose(snap.kiro.x, snap.kiro.y, snap.kiro.z, snap.kiro.yaw);
    applyAllFx();
  }
  return selectedMode;
}

function selectAspect(aspectId) {
  if (!VALID_ASPECTS.includes(aspectId)) return selectedAspect;
  selectedAspect = aspectId;
  kiroRig.setAspect(selectedAspect);
  combat.setAspect(selectedAspect);
  saveData = storage.savePrefs({ selectedAspect });
  syncStartModalUi();
  return selectedAspect;
}

function setQuality(tier) {
  const normalized = typeof tier === 'string' ? tier.toLowerCase() : 'high';
  const resolved = QUALITY_CYCLE.includes(normalized) ? normalized : 'high';
  activeTier = resolved;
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

function startMode(modeArg, aspectArg) {
  audio.unlock();
  if (modeArg && VALID_MODES.includes(modeArg)) selectedMode = modeArg;
  if (aspectArg && VALID_ASPECTS.includes(aspectArg)) selectedAspect = aspectArg;

  kiroRig.setAspect(selectedAspect);
  saveData = storage.savePrefs({ selectedMode, selectedAspect });
  syncStartModalUi();
  clearInputs();

  setModalPhase('playing');
  const snap = combat.startRun(selectedMode, selectedAspect);
  kiroRig.resetPose(snap.kiro.x, snap.kiro.y, snap.kiro.z, snap.kiro.yaw);
  audio.setAmbience(snap.stage);
  applyAllFx();
  cameraSnapped = false;
  updateCamera(0.016, snap);
  updateHud(snap, 0);
  return getQaState();
}

function enterStage(stageName) {
  const target = stageName === 'abyss' ? 'abyss' : 'sanctuary';
  if (phase !== 'playing') {
    setModalPhase('playing');
  }
  clearInputs();
  const snap = combat.enterStage(target);
  kiroRig.resetPose(snap.kiro.x, snap.kiro.y, snap.kiro.z, snap.kiro.yaw);
  applyAllFx();
  cameraSnapped = false;
  updateCamera(0.016, snap);
  updateHud(snap, 0);
  return getQaState();
}

function pauseGame() {
  if (phase !== 'playing') return;
  clearInputs();
  setModalPhase('paused');
  if (pauseStageLabelEl) {
    pauseStageLabelEl.textContent =
      activeStage === 'abyss'
        ? 'The Abyss Sanctum stands frozen beneath the Guardian’s gaze. Resume combat or return to the Sanctum altar.'
        : 'The Soul-Blade hums softly above the sunlit Sky Sanctuary. Resume combat or return to the Sanctum altar.';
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
  const snap = combat.startRun(selectedMode, selectedAspect);
  kiroRig.resetPose(snap.kiro.x, snap.kiro.y, snap.kiro.z, snap.kiro.yaw);
  audio.setAmbience('menu');
  applyAllFx();
  cameraSnapped = false;
  updateCamera(0.016, snap);
  syncStartModalUi();
  return getQaState();
}

function handleFinish(result) {
  clearInputs();
  setModalPhase('finish');
  saveData = storage.recordRun({
    score: result.score,
    wraithsSlain: result.wraithsSlain,
    maxCombo: result.maxCombo,
    bossDefeated: result.bossDefeated,
    bossTimeSec: result.bossTimeSec,
    completed: result.won,
    aspect: result.aspect,
    mode: result.mode,
  });
  syncStartModalUi();

  if (finishKickerEl) {
    finishKickerEl.textContent = result.won
      ? result.bossDefeated
        ? 'THE ABYSS SILENCED'
        : 'SKY SANCTUARY PURIFIED'
      : 'THE SOUL FADES';
  }
  if (finishTitleEl) {
    finishTitleEl.textContent = result.won ? 'VICTORY — CHOSEN SOUL' : 'DEFEATED IN THE REALM';
  }
  if (finishSubEl) {
    finishSubEl.textContent = result.won
      ? result.bossDefeated
        ? 'Your luminous Soul-Blade shattered the Abyss Guardian and restored dawn across the Sky Sanctuary.'
        : 'Every Void Wraith across the Sky Sanctuary fell before your blade and the ancient Sanctum Gate stands unsealed.'
      : 'The shadows overwhelmed Kiro, yet the Soul-Blade still burns. Rise and strike again.';
  }
  if (finishScoreEl) finishScoreEl.textContent = String(result.score);
  if (finishWraithsEl) finishWraithsEl.textContent = String(result.wraithsSlain);
  if (finishComboEl) finishComboEl.textContent = `${result.maxCombo} HIT`;
  if (finishTimeEl) finishTimeEl.textContent = formatTimerSec(result.timeSec);
  if (finishBestScoreEl) finishBestScoreEl.textContent = String(saveData.bestScore || result.score);
  if (finishFastestBossEl) {
    finishFastestBossEl.textContent =
      saveData.fastestBossSec > 0 ? `${saveData.fastestBossSec.toFixed(1)}s` : '--.-s';
  }
}

// ==================== Input (Keyboard, Mouse, Circle D-Pad v2 & MOBA Arc) ====================
const keyState = { up: false, down: false, left: false, right: false };
const touchDirState = { up: false, down: false, left: false, right: false };
const pendingActions = {
  slash: false,
  flame: false,
  dash: false,
  jump: false,
  parry: false,
  finisher: false,
};

function clearInputs() {
  keyState.up = false;
  keyState.down = false;
  keyState.left = false;
  keyState.right = false;
  touchDirState.up = false;
  touchDirState.down = false;
  touchDirState.left = false;
  touchDirState.right = false;
  pendingActions.slash = false;
  pendingActions.flame = false;
  pendingActions.dash = false;
  pendingActions.jump = false;
  pendingActions.parry = false;
  pendingActions.finisher = false;
  if (touchControlsEl) {
    touchControlsEl.querySelectorAll('.pad-btn.is-pressed').forEach((el) => {
      el.classList.remove('is-pressed');
    });
  }
}

function readDpadSnapshot() {
  if (window.GamesParkLandscape && typeof window.GamesParkLandscape.getDpadVector === 'function') {
    return window.GamesParkLandscape.getDpadVector();
  }
  return { x: 0, y: 0, mag: 0, active: false };
}

function consumeInputFrame() {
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

  const out = {
    moveX,
    moveZ,
    slash: pendingActions.slash,
    flame: pendingActions.flame,
    dash: pendingActions.dash,
    jump: pendingActions.jump,
    parry: pendingActions.parry,
    finisher: pendingActions.finisher,
  };
  pendingActions.slash = false;
  pendingActions.flame = false;
  pendingActions.dash = false;
  pendingActions.jump = false;
  pendingActions.parry = false;
  pendingActions.finisher = false;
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

function bindTouchAction(id, handler) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.addEventListener('pointerdown', (e) => {
    if (e && e.cancelable) e.preventDefault();
    audio.unlock();
    btn.classList.add('is-pressed');
    if (phase === 'playing') handler();
  });
  const release = (e) => {
    if (e && e.cancelable) e.preventDefault();
    btn.classList.remove('is-pressed');
  };
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  btn.addEventListener('lostpointercapture', release);
}

bindTouchDirection('btn-touch-up', 'up');
bindTouchDirection('btn-touch-down', 'down');
bindTouchDirection('btn-touch-left', 'left');
bindTouchDirection('btn-touch-right', 'right');

bindTouchAction('btn-mob-slash', () => {
  const snap = combat.getSnapshot();
  if (snap.finisherAvailable) pendingActions.finisher = true;
  else pendingActions.slash = true;
});
bindTouchAction('btn-mob-dash', () => {
  pendingActions.dash = true;
});
bindTouchAction('btn-mob-flame', () => {
  pendingActions.flame = true;
});
bindTouchAction('btn-mob-jump', () => {
  pendingActions.jump = true;
  pendingActions.parry = true;
});

if (runeSlashEl) runeSlashEl.addEventListener('click', () => { audio.unlock(); if (phase === 'playing') pendingActions.slash = true; });
if (runeFlameEl) runeFlameEl.addEventListener('click', () => { audio.unlock(); if (phase === 'playing') pendingActions.flame = true; });
if (runeDashEl) runeDashEl.addEventListener('click', () => { audio.unlock(); if (phase === 'playing') pendingActions.dash = true; });
if (runeParryEl) runeParryEl.addEventListener('click', () => { audio.unlock(); if (phase === 'playing') pendingActions.parry = true; });
if (finisherPromptEl) {
  finisherPromptEl.addEventListener('click', () => {
    audio.unlock();
    if (phase === 'playing') pendingActions.finisher = true;
  });
}

if (canvas) {
  canvas.addEventListener('pointerdown', (e) => {
    if (phase !== 'playing') return;
    if (e.pointerType === 'touch') return;
    audio.unlock();
    if (e.button === 0) pendingActions.slash = true;
    else if (e.button === 2) pendingActions.flame = true;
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
  else if (code === 'KeyJ' && !e.repeat && phase === 'playing') {
    audio.unlock();
    pendingActions.slash = true;
  } else if (code === 'KeyK' && !e.repeat && phase === 'playing') {
    audio.unlock();
    pendingActions.flame = true;
  } else if ((code === 'ShiftLeft' || code === 'ShiftRight') && !e.repeat && phase === 'playing') {
    audio.unlock();
    pendingActions.dash = true;
  } else if (code === 'Space' && !e.repeat && phase === 'playing') {
    audio.unlock();
    pendingActions.jump = true;
  } else if (code === 'KeyE' && !e.repeat && phase === 'playing') {
    audio.unlock();
    pendingActions.parry = true;
  } else if (code === 'KeyF' && !e.repeat && phase === 'playing') {
    audio.unlock();
    pendingActions.finisher = true;
  } else if (code === 'KeyM' && !e.repeat) {
    const nextMuted = audio.toggleMute();
    saveData = storage.savePrefs({ muted: nextMuted });
    syncAudioUi();
  } else if ((code === 'KeyP' || code === 'Escape') && !e.repeat) {
    if (phase === 'playing') pauseGame();
    else if (phase === 'paused') resumeGame();
  } else if (code === 'KeyR' && !e.repeat && phase !== 'ready') {
    startMode();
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
});

if (btnHub) {
  btnHub.addEventListener('click', (e) => {
    if (window.parent && window.parent !== window && typeof window.parent.postMessage === 'function') {
      e.preventDefault();
      window.parent.postMessage({ type: 'GAMESPARK_EXIT_TO_HUB', gameId: 'kiro-chosen-soul' }, '*');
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
if (aspectGridEl) {
  aspectGridEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.aspect-card[data-aspect]');
    if (!btn) return;
    audio.unlock();
    selectAspect(btn.dataset.aspect);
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
    const nextTier = QUALITY_CYCLE[(idx + 1) % QUALITY_CYCLE.length];
    setQuality(nextTier);
  });
}

if (fxToggleBtn && fxPanelEl) {
  fxToggleBtn.addEventListener('click', () => {
    const willOpen = fxPanelEl.hidden;
    fxPanelEl.hidden = !willOpen;
    fxToggleBtn.setAttribute('aria-expanded', String(willOpen));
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
  if (touchControlsEl) {
    touchControlsEl.classList.toggle('is-visible', isTouch);
  }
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

// ==================== Camera & HUD Synchronization ====================
const camTargetPos = new THREE.Vector3();
const camTargetLook = new THREE.Vector3();
const camCurrentLook = new THREE.Vector3();
const shadowTargetVec = new THREE.Vector3();
const shadowFwdVec = new THREE.Vector3();

function updateCamera(dt, snap) {
  const k = snap.kiro;
  const shake = snap.shakeIntensity;
  const shakeX = shake > 0.005 ? (Math.sin(elapsedTime * 71) * 0.45 * shake) : 0;
  const shakeY = shake > 0.005 ? (Math.cos(elapsedTime * 89) * 0.38 * shake) : 0;

  if (phase === 'ready') {
    const orbit = elapsedTime * 0.22 + 0.34;
    const rad = 5.4;
    const cx = k.x + Math.sin(orbit) * rad;
    const cy = k.y + 2.35 + Math.sin(elapsedTime * 0.4) * 0.12;
    const cz = k.z + Math.cos(orbit) * rad;
    camTargetPos.set(cx, cy, cz);
    const sideShift = window.innerWidth >= 780 ? -1.45 : -0.45;
    camTargetLook.set(k.x + sideShift, k.y + 1.55, k.z - 3.6);
    camera.fov = 50;
  } else if (k.finisherTimer > 0) {
    const boss = snap.boss;
    camTargetPos.set(k.x + 7.2, Math.max(4.0, k.y + 2.4), k.z + 9.6);
    camTargetLook.set(
      (k.x + boss.x) * 0.5,
      Math.max(2.6, (k.y + 3.2) * 0.65),
      (k.z + boss.z) * 0.5
    );
    camera.fov = 60;
  } else if (snap.stage === 'abyss' && snap.boss.active) {
    const b = snap.boss;
    const dx = b.x - k.x;
    const dz = b.z - k.z;
    const d = Math.hypot(dx, dz) || 1;
    const toBossX = dx / d;
    const toBossZ = dz / d;
    const slamZoom = b.state === 'slam_windup' || b.state === 'slam_strike' ? 2.4 : 0;
    const followDist = 7.8 + slamZoom;
    camTargetPos.set(
      k.x - toBossX * followDist + shakeX,
      k.y + 3.05 + slamZoom * 0.35 + shakeY,
      k.z - toBossZ * followDist
    );
    camTargetLook.set(
      k.x * 0.42 + b.x * 0.58,
      k.y * 0.38 + 3.05,
      k.z * 0.42 + b.z * 0.58
    );
    camera.fov = 57 + (k.dashTimer > 0 ? 5.5 : 0);
  } else {
    const lookAheadX = k.vx * 0.14;
    const lookAheadZ = k.vz * 0.14 - 3.6;
    camTargetPos.set(
      k.x * 0.92 + shakeX,
      k.y + 3.35 + shakeY,
      k.z + 6.85
    );
    camTargetLook.set(
      k.x + lookAheadX,
      k.y + 1.55,
      k.z + lookAheadZ
    );
    camera.fov = 56 + (k.dashTimer > 0 ? 5.5 : 0);
  }

  if (!cameraSnapped) {
    camera.position.copy(camTargetPos);
    camCurrentLook.copy(camTargetLook);
    cameraSnapped = true;
  } else {
    const posA = 1 - Math.exp(-8.5 * dt);
    const lookA = 1 - Math.exp(-11.0 * dt);
    camera.position.lerp(camTargetPos, posA);
    camCurrentLook.lerp(camTargetLook, lookA);
  }
  camera.lookAt(camCurrentLook);
  camera.updateProjectionMatrix();

  shadowTargetVec.set(k.x, k.y, k.z);
  shadowFwdVec.set(-Math.sin(k.yaw), 0, -Math.cos(k.yaw));
  shadowRig.updateTarget(shadowTargetVec, shadowFwdVec, snap.stage === 'abyss' ? 36 : 34);
}

function updateRuneButton(el, cdFrac, isActive) {
  if (!el) return;
  el.style.setProperty('--cd', clamp(cdFrac, 0, 1).toFixed(3));
  el.classList.toggle('is-cooling', cdFrac > 0.04);
  el.classList.toggle('is-active', Boolean(isActive));
}

function updateHud(snap, dt) {
  const k = snap.kiro;
  if (hudSoulsEl) hudSoulsEl.textContent = `SOULS ${snap.score}`;
  if (hudComboEl) {
    hudComboEl.textContent = `${snap.combo} HIT`;
    hudComboEl.classList.toggle('is-hot', snap.combo >= 3);
  }

  const hpPct = clamp((k.hp / Math.max(1, k.maxHp)) * 100, 0, 100);
  const spiritPct = clamp((k.spirit / Math.max(1, k.maxSpirit)) * 100, 0, 100);
  if (kiroHpFillEl) {
    kiroHpFillEl.style.width = `${hpPct.toFixed(1)}%`;
    kiroHpFillEl.classList.toggle('is-low', hpPct <= 30);
  }
  if (kiroHpTextEl) {
    kiroHpTextEl.textContent = `${Math.ceil(k.hp)} / ${k.maxHp}`;
  }
  if (kiroSpiritFillEl) {
    kiroSpiritFillEl.style.width = `${spiritPct.toFixed(1)}%`;
  }
  if (finisherPromptEl) {
    finisherPromptEl.hidden = !snap.finisherAvailable;
  }

  updateRuneButton(runeSlashEl, snap.cooldowns.slash, k.attackTimer > 0);
  updateRuneButton(runeFlameEl, snap.cooldowns.flame, k.flameCastTimer > 0);
  updateRuneButton(runeDashEl, snap.cooldowns.dash, k.dashTimer > 0);
  updateRuneButton(runeParryEl, snap.cooldowns.parry, k.parryTimer > 0);

  if (bossHudEl) {
    const showBoss = snap.stage === 'abyss' && snap.boss.active;
    bossHudEl.hidden = !showBoss;
    if (showBoss) {
      const b = snap.boss;
      const bHpPct = clamp((b.hp / Math.max(1, b.maxHp)) * 100, 0, 100);
      const bStgPct = clamp((b.stagger / Math.max(1, b.maxStagger)) * 100, 0, 100);
      if (bossNameEl) bossNameEl.textContent = 'ABYSS GUARDIAN';
      if (bossPhaseEl) bossPhaseEl.textContent = b.phaseLabel;
      if (bossHpFillEl) bossHpFillEl.style.width = `${bHpPct.toFixed(1)}%`;
      if (bossStaggerFillEl) bossStaggerFillEl.style.width = `${bStgPct.toFixed(1)}%`;
      if (bossHpTrackEl) bossHpTrackEl.setAttribute('aria-valuenow', String(Math.round(bHpPct)));
      if (bossStaggerTrackEl) bossStaggerTrackEl.setAttribute('aria-valuenow', String(Math.round(bStgPct)));
      bossHudEl.classList.toggle('is-staggered', b.state === 'staggered' || b.finisherReady);
    }
  }

  if (toastTimer > 0) {
    toastTimer = Math.max(0, toastTimer - dt);
    if (toastTimer <= 0 && storyToastEl) {
      storyToastEl.classList.add('is-hidden');
    }
  }
}

function syncCombatMeshes(snap, dt) {
  kiroRig.updatePose(snap.kiro, dt, elapsedTime);

  if (snap.stage === 'sanctuary') {
    bossRig.group.visible = false;
    releaseUnusedWraithRigs(snap.wraiths);
    for (let i = 0; i < snap.wraiths.length; i += 1) {
      const w = snap.wraiths[i];
      if (!w.alive && w.deathTimer <= 0) continue;
      const rig = getOrAcquireWraithRig(w);
      rig.updatePose(w, dt, elapsedTime);
    }
  } else {
    releaseUnusedWraithRigs([]);
    bossRig.updatePose(snap.boss, dt, elapsedTime);
  }

  const aspect = SOUL_ASPECTS[snap.aspect] || SOUL_ASPECTS.azure;
  for (let i = 0; i < projPool.length; i += 1) {
    const slot = projPool[i];
    if (i < snap.projectiles.length) {
      const p = snap.projectiles[i];
      slot.mesh.visible = true;
      slot.mesh.position.set(p.x, p.y, p.z);
      const isBossOrb = p.owner === 'boss';
      const isReflected = p.kind === 'reflected-orb';
      const col = isBossOrb ? 0x22e8ff : isReflected ? 0xfef08a : aspect.flameGlow;
      slot.mat.color.setHex(col);
      if (slot.halo.material && slot.halo.material.color) {
        slot.halo.material.color.setHex(col);
      }
      const pulse = 0.85 + Math.sin(elapsedTime * 22 + i) * 0.18;
      slot.mesh.scale.setScalar((isBossOrb ? 1.15 : 0.92) * pulse);
      if (fxState.particles && Math.random() < 0.45) {
        tireVfx.emitPlume(p.x, p.y, p.z, 0, 1.2, 0, isBossOrb ? 'stars' : 'sparks', 0.45);
      }
    } else {
      slot.mesh.visible = false;
    }
  }

  for (let i = 0; i < shockwavePool.length; i += 1) {
    const slot = shockwavePool[i];
    if (i < snap.shockwaves.length) {
      const sw = snap.shockwaves[i];
      slot.mesh.visible = true;
      slot.mesh.position.set(sw.x, sw.y + 0.04, sw.z);
      slot.mesh.scale.set(sw.radius, 1, sw.radius);
      const fade = clamp(1 - sw.radius / Math.max(1, sw.maxRadius), 0, 1);
      slot.mat.color.setHex(sw.color || 0x28e8ff);
      slot.mat.opacity = clamp(fade * 0.92, 0.04, 0.95);
    } else {
      slot.mesh.visible = false;
    }
  }

  if (finisherPillarTimer > 0) {
    finisherPillarTimer = Math.max(0, finisherPillarTimer - dt);
    const frac = finisherPillarTimer / 0.72;
    finisherPillarMesh.visible = frac > 0.01;
    pillarMat.opacity = frac * 0.78;
    const widthScale = 0.8 + (1 - frac) * 1.4;
    finisherPillarMesh.scale.set(widthScale, 1, widthScale);
  }
}

// ==================== Resize, Quality Governor & Context Recovery ====================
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
    showStoryToast('WEBGL CONTEXT LOST — RECOVERING...', 'abyss', 3.0);
  },
  () => {
    contextLost = false;
    envSanctuary.dispose();
    envAbyss.dispose();
    envSanctuary = buildBiomeHdriEnvironment(renderer, scene, 'alpine-gold', {
      radius: 300,
      clouds: true,
      cloudCount: 42,
      cloudMinY: 56,
      cloudMaxY: 96,
      cloudSpread: 240,
      seed: 4201,
    });
    envAbyss = buildBiomeHdriEnvironment(renderer, null, 'abyss-sanctum', {
      radius: 300,
      clouds: true,
      cloudCount: 22,
      cloudMinY: 36,
      cloudMaxY: 58,
      cloudSpread: 180,
      seed: 4209,
    });
    if (envAbyss.skyDome && envAbyss.skyDome.uniforms && envAbyss.skyDome.uniforms.uStars) {
      envAbyss.skyDome.uniforms.uStars.value = 0.0;
    }
    scene.add(envAbyss.skyDome.mesh);
    if (envAbyss.cloudLayer) scene.add(envAbyss.cloudLayer.group);
    postPipeline.recreateTargets();
    applyStageAtmosphere(activeStage);
    applyAllFx();
    resizeRenderer();
    showStoryToast('GRAPHICS RESTORED', '', 1.6);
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

// ==================== Main Loop ====================
const postRenderParams = {
  speedRatio: 0,
  boost: 0,
  drift: 0,
  motionStrength: 0,
  threshold: 1.28,
  bloomStrength: 0.44,
  ssaoRadius: 0.85,
  ssaoStrength: 0.66,
  sunDir: envSanctuary.sunDir,
  sunShaftColor: 0xffe0a2,
  sunShaftWeight: 0.64,
  aerialStrength: 0.28,
  aerialColor: 0xbcd4c8,
  aerialStart: 48.0,
  aerialEnd: 265.0,
};

const _playerPosVec = new THREE.Vector3();
let lastFrameMs = performance.now();

function stepFrame(dt, rawDt = dt, overrideInput = null) {
  elapsedTime += dt;
  dashBlurPulse = Math.max(0, dashBlurPulse - dt * 2.4);

  if (fpsGovernor && phase === 'playing') {
    currentFps = Math.round(fpsGovernor.sample(rawDt));
  } else if (rawDt > 0 && rawDt < 0.25) {
    currentFps = Math.round(currentFps * 0.9 + (1 / rawDt) * 0.1);
  }

  let snap;
  if (phase === 'playing') {
    const input = overrideInput || consumeInputFrame();
    snap = combat.step(dt, input);
    updateHud(snap, dt);
  } else if (phase === 'ready') {
    snap = combat.stepShowcase(dt);
  } else {
    snap = combat.getSnapshot();
  }

  world.update(dt, elapsedTime, snap.portalOpen);
  syncCombatMeshes(snap, dt);
  updateCamera(dt, snap);

  if (fxState.particles) {
    const spd = Math.hypot(snap.kiro.vx, snap.kiro.vz);
    if (phase === 'playing' && snap.kiro.grounded && spd > 2.2) {
      footstepDustAccum += dt * (spd / 5.0);
      if (footstepDustAccum >= 0.36) {
        footstepDustAccum = 0;
        const surf =
          snap.stage === 'abyss'
            ? 'wet'
            : snap.kiro.surfaceType === 'meadow-moss'
              ? 'petals'
              : 'dirt';
        tireVfx.emitPlume(
          snap.kiro.x,
          snap.kiro.y + 0.08,
          snap.kiro.z,
          -snap.kiro.vx * 0.15,
          1.2,
          -snap.kiro.vz * 0.15,
          surf,
          0.42
        );
      }
    }
    if (snap.stage === 'sanctuary') {
      waterfallMistAccum += dt;
      if (waterfallMistAccum >= 0.18) {
        waterfallMistAccum = 0;
        tireVfx.emitPlume(-17.8, 0.3, 2.0 + (Math.random() - 0.5) * 6, 0.6, 2.1, 0, 'wet', 0.45);
      }
    }
  }
  tireVfx.update(dt);
}

function renderFrame(dt) {
  const snap = combat.getSnapshot();
  const envNow = getActiveEnv();
  const isSanctuary = activeStage === 'sanctuary';

  camera.updateMatrixWorld();
  envNow.update(dt, camera.position);

  if (fxState.aerial || fxState.grading) {
    _playerPosVec.set(snap.kiro.x, snap.kiro.y, snap.kiro.z);
    planarManager.update(scene, camera, _playerPosVec, null, dt);
  }

  const dashActive = snap.kiro.dashTimer > 0 ? 0.72 : 0;
  const finisherActive = snap.kiro.finisherTimer > 0 ? 0.58 : 0;
  const motionAmt = fxState.grading ? clamp(Math.max(dashBlurPulse, dashActive, finisherActive), 0, 1) : 0;

  postRenderParams.speedRatio = motionAmt;
  postRenderParams.boost = snap.kiro.dashTimer > 0 || snap.kiro.finisherTimer > 0 ? 0.55 : 0;
  postRenderParams.drift = clamp(snap.slipAngle, -0.45, 0.45);
  postRenderParams.motionStrength = motionAmt * 0.68;
  postRenderParams.threshold = isSanctuary ? 1.28 : 1.04;
  postRenderParams.bloomStrength = fxState.bloom ? (isSanctuary ? 0.44 : 0.56) : 0;
  postRenderParams.ssaoRadius = 0.85;
  postRenderParams.ssaoStrength = 0.66;
  postRenderParams.sunDir = envNow.sunDir;
  postRenderParams.sunShaftColor = isSanctuary ? 0xffe0a2 : 0x56eeff;
  postRenderParams.sunShaftWeight = isSanctuary ? 0.62 : 0.44;
  postRenderParams.aerialStrength = fxState.aerial ? (isSanctuary ? 0.28 : 0.48) : 0.0;
  postRenderParams.aerialColor = isSanctuary ? 0xbcd4c8 : 0x081e2c;
  postRenderParams.aerialStart = isSanctuary ? 48.0 : 16.0;
  postRenderParams.aerialEnd = isSanctuary ? 265.0 : 94.0;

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

// ==================== Realism Audit & Telemetry API ====================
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
  return {
    fps: currentFps,
    drawCalls: rStats.calls,
    triangles: rStats.triangles,
    geometries: info?.memory?.geometries ?? rStats.geometries ?? 0,
    textures: info?.memory?.textures ?? rStats.textures ?? 0,
    glErr: getGlError(),
    planarReflectors: planarManager.getCount(),
    planarActiveCount: planarManager.getActiveCount(),
    quality: activeTier,
    stage: activeStage,
  };
}

function getRealismAudit() {
  const snap = combat.getSnapshot();
  const envNow = getActiveEnv();
  return buildRealismAuditReport({
    scene,
    renderer,
    proceduralNoise: true,
    noise: world.noise,
    getSurfaceBump: world.getSurfaceBump,
    pbrSets: [...world.pbrSets, ...kiroRig.pbrSets],
    env: envNow,
    shadowRig,
    contactAo: kiroRig.contactAo,
    contactAoCount: 2 + wraithRigPool.size,
    planarManager,
    tireVfx,
    headlightRig: kiroRig.headlightRig,
    vehicleBeams: kiroRig.headlightRig.beamCount,
    trackShafts: world.getVolumetricShaftCount(),
    postPipeline,
    hasSuspension: true,
    suspHeave: snap.suspHeave,
    suspRoll: snap.suspRoll,
    suspPitch: snap.suspPitch,
    slipAngle: snap.slipAngle,
    isDrifting: snap.isDrifting,
    wheelCompression: snap.wheelCompression,
    surfaceType: snap.surfaceType,
    fx: {
      pbr: true,
      sky: fxState.aerial,
      shadows: fxState.shadows,
      water: fxState.aerial || fxState.grading,
      dust: fxState.particles,
      volumetric: fxState.aerial,
      motion: fxState.grading,
    },
  });
}

function getQaState() {
  const snap = combat.getSnapshot();
  const perf = getPerformanceStats();
  const dpad = readDpadSnapshot();
  return {
    phase,
    status: phase,
    mode: snap.mode,
    aspect: snap.aspect,
    stage: snap.stage,
    score: snap.score,
    combo: snap.combo,
    maxCombo: snap.maxCombo,
    wraithsSlain: snap.wraithsSlain,
    aliveWraiths: snap.aliveWraiths,
    waveIndex: snap.waveIndex,
    portalOpen: snap.portalOpen,
    finisherAvailable: snap.finisherAvailable,
    kiro: {
      x: Number(snap.kiro.x.toFixed(2)),
      y: Number(snap.kiro.y.toFixed(2)),
      z: Number(snap.kiro.z.toFixed(2)),
      hp: Math.round(snap.kiro.hp),
      spirit: Math.round(snap.kiro.spirit),
      grounded: snap.kiro.grounded,
      dashTimer: Number(snap.kiro.dashTimer.toFixed(2)),
      finisherTimer: Number(snap.kiro.finisherTimer.toFixed(2)),
    },
    boss: {
      active: snap.boss.active,
      hp: Math.round(snap.boss.hp),
      maxHp: snap.boss.maxHp,
      stagger: Math.round(snap.boss.stagger),
      phase: snap.boss.phase,
      state: snap.boss.state,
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
  enterStage,
  selectMode,
  setAspect: selectAspect,
  setQuality,
  triggerDash() {
    if (phase !== 'playing') startMode();
    const ok = combat.triggerDash(0, -1);
    return { triggered: Boolean(ok), state: getQaState() };
  },
  triggerSlash() {
    if (phase !== 'playing') startMode();
    const ok = combat.triggerSlash();
    return { triggered: Boolean(ok), state: getQaState() };
  },
  triggerFlame() {
    if (phase !== 'playing') startMode();
    const ok = combat.triggerFlame();
    return { triggered: Boolean(ok), state: getQaState() };
  },
  triggerParry() {
    if (phase !== 'playing') startMode();
    const ok = combat.triggerParry();
    return { triggered: Boolean(ok), state: getQaState() };
  },
  triggerJump() {
    if (phase !== 'playing') startMode();
    const ok = combat.triggerJump();
    return { triggered: Boolean(ok), state: getQaState() };
  },
  triggerFinisher(force = true) {
    if (phase !== 'playing') startMode('boss-rush', selectedAspect);
    if (activeStage !== 'abyss') enterStage('abyss');
    const ok = combat.triggerFinisher(Boolean(force));
    return { triggered: Boolean(ok), state: getQaState() };
  },
  setFxLayer,
  setFxAll,
  pause: pauseGame,
  resume: resumeGame,
  returnToMenu,
  _stepForTest(dt = 0.016, input = null) {
    stepFrame(dt, dt, input);
    renderFrame(dt);
    return getQaState();
  },
};

window.__KIRO_SOUL__ = debugApi;
window.__GAME_DEBUG__ = debugApi;
window.__GAME__ = debugApi;
window.__GA__ = debugApi;

// ==================== Boot & Single Initial Pre-Warm ====================
syncTouchVisibility();
syncAudioUi();
syncQualityUi();
syncStartModalUi();
setModalPhase('ready');

const initialSnap = combat.startRun(selectedMode, selectedAspect);
kiroRig.resetPose(initialSnap.kiro.x, initialSnap.kiro.y, initialSnap.kiro.z, initialSnap.kiro.yaw);
world.update(0.016, 0, false);
syncCombatMeshes(initialSnap, 0.016);
applyAllFx();
resizeRenderer();
updateCamera(0.016, initialSnap);

world.setBothStagesVisibleForPrewarm(true);
bossRig.group.visible = true;
try {
  renderer.compile(scene, camera);
} catch {}
world.setBothStagesVisibleForPrewarm(false);
bossRig.group.visible = activeStage === 'abyss';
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
