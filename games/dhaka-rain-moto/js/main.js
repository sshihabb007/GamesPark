import {
  THREE,
  getQualityProfile,
  createCinemaRenderer,
  bindWebGLRecovery,
  getRendererStats,
  createProceduralPBR,
  createNightHdriDome,
  createRainSystem,
  createScreenFxOverlay,
  SpringSuspension,
  createWheelTextures,
  createFxToggleHud,
  getGlowSpriteTexture,
} from '../../../js/three-cinema.js';
import {
  createPlayerMotorcycleRig,
  createTrafficAssets,
  createTeaStallGeometries,
  createFuelCanGeometry,
  mergeColoredGeometries,
} from './vehicles.js';
import { DhakaMotoAudio } from './audio.js';
import { createGameStorage, DEFAULT_GAME_ID, DEFAULT_SAVE_KEY } from './storage.js';

window.__GA_READY__ = false;

try {
  if (window.self !== window.top) {
    document.documentElement.classList.add('in-iframe');
  }
} catch {
  document.documentElement.classList.add('in-iframe');
}

const CORRIDORS = [
  {
    id: 'farmgate',
    en: 'Farmgate',
    bn: 'ফার্মগেট',
    targetDist: 1400,
    cruiseKmh: 58,
    maxKmh: 112,
    spawnRate: 0.78,
    oncomingChance: 0.14,
    rainScale: 0.86,
    fogHex: 0x161a2b,
    fogDensity: 0.015,
    lampHex: 0xffb84d,
    ambientHex: 0x4b5882,
    keyHex: 0xffc97a,
  },
  {
    id: 'gulistan',
    en: 'Gulistan',
    bn: 'গুলিস্তান',
    targetDist: 1700,
    cruiseKmh: 62,
    maxKmh: 116,
    spawnRate: 0.9,
    oncomingChance: 0.2,
    rainScale: 0.92,
    fogHex: 0x121d2d,
    fogDensity: 0.016,
    lampHex: 0x67e8f9,
    ambientHex: 0x456084,
    keyHex: 0x9bd7ff,
  },
  {
    id: 'dhanmondi',
    en: 'Dhanmondi',
    bn: 'ধানমন্ডি',
    targetDist: 2000,
    cruiseKmh: 65,
    maxKmh: 120,
    spawnRate: 0.98,
    oncomingChance: 0.22,
    rainScale: 0.96,
    fogHex: 0x102026,
    fogDensity: 0.0165,
    lampHex: 0xfacc15,
    ambientHex: 0x436a6e,
    keyHex: 0xfde08d,
  },
  {
    id: 'mirpur10',
    en: 'Mirpur 10',
    bn: 'মিরপুর ১০',
    targetDist: 2300,
    cruiseKmh: 68,
    maxKmh: 124,
    spawnRate: 1.08,
    oncomingChance: 0.28,
    rainScale: 1.0,
    fogHex: 0x13192a,
    fogDensity: 0.018,
    lampHex: 0xf59e0b,
    ambientHex: 0x4d567c,
    keyHex: 0xfdb86a,
  },
  {
    id: 'old-dhaka',
    en: 'Old Dhaka',
    bn: 'পুরান ঢাকা',
    targetDist: 2600,
    cruiseKmh: 71,
    maxKmh: 128,
    spawnRate: 1.18,
    oncomingChance: 0.24,
    rainScale: 1.0,
    fogHex: 0x1e1424,
    fogDensity: 0.0175,
    lampHex: 0xf97316,
    ambientHex: 0x644968,
    keyHex: 0xffb36c,
  },
];

const TOTAL_CORRIDORS = CORRIDORS.length;
const LANES = [-3.9, -1.3, 1.3, 3.9];
const ROAD_HALF_W = 5.1;
const CORRIDOR_LEN = 160;
const MAX_ACTIVE_TRAFFIC = 6;

const BANGLA_SIGNS = [
  { title: 'মায়ের দোয়া', sub: 'MAYER DOA TEA & SNACKS', bg: '#320b15', border: '#f59e0b', fg: '#fef08a', hex: 0xf59e0b },
  { title: 'ঢাকা বিরিয়ানি', sub: 'DHAKA BIRYANI HOUSE', bg: '#3b120c', border: '#fb923c', fg: '#ffedd5', hex: 0xfb923c },
  { title: 'চা ঘর', sub: 'CHA GHOR · 24H', bg: '#092a24', border: '#34d399', fg: '#d1fae5', hex: 0x34d399 },
  { title: 'ফার্মেসি', sub: 'DHAKA PHARMA · 24H', bg: '#0c2138', border: '#38bdf8', fg: '#e0f2fe', hex: 0x38bdf8 },
  { title: 'মোটর পার্টস', sub: 'MOTOR PARTS & GARAGE', bg: '#1e1b2e', border: '#facc15', fg: '#fef9c3', hex: 0xfacc15 },
  { title: 'নুরুল স্টোর', sub: 'NURUL GENERAL STORE', bg: '#2e1038', border: '#f472b6', fg: '#fce7f3', hex: 0xf472b6 },
  { title: 'বিসমিল্লাহ অটো', sub: 'BISMILLAH AUTO WORKS', bg: '#102b18', border: '#4ade80', fg: '#dcfce7', hex: 0x4ade80 },
  { title: 'পুরান ঢাকা বেকারি', sub: 'OLD DHAKA BAKERY', bg: '#311328', border: '#fb7185', fg: '#ffe4e6', hex: 0xfb7185 },
];

const I18N = {
  en: {
    langBtn: 'বাং',
    readyLangBtn: 'বাংলা / EN',
    hub: '← Hub',
    fuelLabel: 'তেল / FUEL',
    shieldLabel: 'BIKE',
    scoreLabel: 'SCORE',
    speedUnit: 'km/h',
    endlessName: 'Endless Monsoon',
    kicker: '3D MONSOON CINEMA · 5 DHAKA CORRIDORS + ENDLESS',
    title: 'DHAKA RAIN RIDER',
    sub: 'Weave through cycle rickshaws, green CNGs, and twin-beam local buses on neon-drenched flooded Dhaka streets. Collect glowing fuel cans ("তেল") and chain close-pass combos!',
    ctrlSteer: 'Steer & Lean',
    ctrlBoost: 'Throttle / Boost',
    ctrlBrake: 'Brake',
    ctrlUtil: 'বাংলা · Audio · Pause',
    btnStart: 'START MONSOON RIDE',
    btnEndless: 'ENDLESS RIDE',
    statBest: 'BEST SCORE',
    statDist: 'BEST DIST',
    statCleared: 'CORRIDORS',
    statPlays: 'RIDES',
    pauseKicker: 'MONSOON PAUSED',
    pauseTitle: 'TEA STALL BREAK',
    btnResume: 'RESUME RIDE',
    btnRestart: 'RESTART CORRIDOR',
    btnTitle: 'TITLE SCREEN',
    endClearedKicker: 'CORRIDOR CLEARED',
    endClearedTitle: 'DHAKA NIGHT CONQUERED!',
    endOverKicker: 'MONSOON RUN ENDED',
    endFuelTitle: 'OUT OF FUEL!',
    endCrashTitle: 'BIKE WRECKED!',
    endCauseCleared: (name, passes) => `Cruised safely through ${name} with ${passes} close passes!`,
    endCauseFuel: 'Your tank ran dry — grab glowing fuel cans ("তেল") along the flooded lanes!',
    endCauseCrash: 'Heavy Dhaka night traffic took your bike down. Watch oncoming twin-beam buses!',
    endScore: 'SCORE',
    endBest: 'BEST',
    endDist: 'DISTANCE',
    endCombo: 'MAX COMBO',
    btnNext: 'NEXT CORRIDOR',
    btnAgain: 'RIDE AGAIN',
    btnBackTitle: 'TITLE',
    touchLeft: 'LEFT',
    touchRight: 'RIGHT',
    touchBrake: 'BRAKE',
    touchBoost: 'BOOST',
    closePass: (c, pts) => `CLOSE PASS x${c}  +${pts}`,
    fuelPickup: '+28% তেল / FUEL!',
    lowFuel: 'LOW FUEL! GRAB তেল',
    puddleSplash: 'SPLASH!',
    potholeHit: 'POTHOLE JOLT!',
    propsLabel: (n, dc) => `♻ ${n} Props · ${dc} DC`,
  },
  bn: {
    langBtn: 'EN',
    readyLangBtn: 'EN / বাংলা',
    hub: '← হাব',
    fuelLabel: 'তেল (ফুয়েল)',
    shieldLabel: 'বাইক',
    scoreLabel: 'স্কোর',
    speedUnit: 'কিমি/ঘ',
    endlessName: 'অন্তহীন বর্ষা রাইড',
    kicker: '৩ডি বর্ষার ঢাকা · ৫টি নাইট করিডোর + অন্তহীন রাইড',
    title: 'ঢাকা রেইন রাইডার',
    sub: 'বৃষ্টিভেজা নিওন ঢাকার রাস্তায় রিকশা, সবুজ সিএনজি ও লোকাল বাস কাটিয়ে বাইক চালান। উজ্জ্বল তেলের ক্যান সংগ্রহ করুন এবং কাছাকাছি পাস কম্বো গড়ুন!',
    ctrlSteer: 'স্টিয়ার ও হেলে যাওয়া',
    ctrlBoost: 'থ্রটল / বুস্ট',
    ctrlBrake: 'ব্রেক',
    ctrlUtil: 'ভাষা · সাউন্ড · পজ',
    btnStart: 'রাইড শুরু করুন',
    btnEndless: 'অন্তহীন বর্ষা রাইড',
    statBest: 'সেরা স্কোর',
    statDist: 'সেরা দূরত্ব',
    statCleared: 'করিডোর',
    statPlays: 'মোট রাইড',
    pauseKicker: 'বিরতি',
    pauseTitle: 'চা ঘরে বিরতি',
    btnResume: 'চালিয়ে যান',
    btnRestart: 'আবার শুরু করুন',
    btnTitle: 'মূল পর্দা',
    endClearedKicker: 'করিডোর সম্পন্ন',
    endClearedTitle: 'রাতের ঢাকা জয় হয়েছে!',
    endOverKicker: 'রাইড শেষ',
    endFuelTitle: 'তেল শেষ হয়ে গেছে!',
    endCrashTitle: 'দুর্ঘটনা ঘটেছে!',
    endCauseCleared: (name, passes) => `${name} নিরাপদে পার হয়েছেন (${passes}টি কাছাকাছি পাস)!`,
    endCauseFuel: 'ট্যাংকের তেল শেষ — রাস্তায় উজ্জ্বল তেলের ক্যান সংগ্রহ করুন!',
    endCauseCrash: 'ঢাকার রাতের ভিড়ে ধাক্কা লেগেছে। সামনের লোকাল বাস ও সিএনজি এড়িয়ে চলুন!',
    endScore: 'স্কোর',
    endBest: 'সেরা',
    endDist: 'দূরত্ব',
    endCombo: 'সর্বোচ্চ কম্বো',
    btnNext: 'পরের করিডোর',
    btnAgain: 'আবার খেলুন',
    btnBackTitle: 'মূল পর্দা',
    touchLeft: 'বামে',
    touchRight: 'ডানে',
    touchBrake: 'ব্রেক',
    touchBoost: 'বুস্ট',
    closePass: (c, pts) => `কাছাকাছি পাস x${c}  +${pts}`,
    fuelPickup: '+২৮% তেল সংগ্রহ!',
    lowFuel: 'তেল কম! ক্যান ধরুন',
    puddleSplash: 'জল ছিটকালো!',
    potholeHit: 'রাস্তার গর্ত!',
    propsLabel: (n, dc) => `♻ ${n} প্রপস · ${dc} DC`,
  },
};

const worldEl = document.getElementById('world');
const canvas = document.getElementById('game-canvas');

const btnHub = document.getElementById('btn-hub');
const btnLang = document.getElementById('btn-lang');
const btnReadyLang = document.getElementById('btn-ready-lang');
const btnMute = document.getElementById('btn-mute');
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnRestart = document.getElementById('btn-restart');
const btnPause = document.getElementById('btn-pause');

const hudFuelCard = document.getElementById('hud-fuel-card');
const hudFuelLabel = document.getElementById('hud-fuel-label');
const hudFuelVal = document.getElementById('hud-fuel-val');
const hudFuelFill = document.getElementById('hud-fuel-fill');
const hudShieldLabel = document.getElementById('hud-shield-label');
const hudIntegrityFill = document.getElementById('hud-integrity-fill');
const hudCorridor = document.getElementById('hud-corridor');
const hudDistance = document.getElementById('hud-distance');
const hudProgressFill = document.getElementById('hud-progress-fill');
const hudInstances = document.getElementById('hud-instances');
const hudSpeed = document.getElementById('hud-speed');
const hudSpeedUnit = document.getElementById('hud-speed-unit');
const hudScoreLabel = document.getElementById('hud-score-label');
const hudScore = document.getElementById('hud-score');
const hudCombo = document.getElementById('hud-combo');

const stageBanner = document.getElementById('stage-banner');
const comboToast = document.getElementById('combo-toast');

const overlayReady = document.getElementById('overlay-ready');
const overlayPause = document.getElementById('overlay-pause');
const overlayEnd = document.getElementById('overlay-end');
const corridorSelector = document.getElementById('corridor-selector');

const readyKicker = document.getElementById('ready-kicker');
const readyTitle = document.getElementById('ready-title');
const readySub = document.getElementById('ready-sub');
const ctrlSteerTxt = document.getElementById('ctrl-steer-txt');
const ctrlBoostTxt = document.getElementById('ctrl-boost-txt');
const ctrlBrakeTxt = document.getElementById('ctrl-brake-txt');
const ctrlUtilTxt = document.getElementById('ctrl-util-txt');
const btnStart = document.getElementById('btn-start');
const btnEndless = document.getElementById('btn-endless');
const statBestLbl = document.getElementById('stat-best-lbl');
const statDistLbl = document.getElementById('stat-dist-lbl');
const statClearedLbl = document.getElementById('stat-cleared-lbl');
const statPlaysLbl = document.getElementById('stat-plays-lbl');
const readyBest = document.getElementById('ready-best');
const readyDist = document.getElementById('ready-dist');
const readyCleared = document.getElementById('ready-cleared');
const readyPlays = document.getElementById('ready-plays');

const pauseKicker = document.getElementById('pause-kicker');
const pauseTitle = document.getElementById('pause-title');
const pauseCorridorLabel = document.getElementById('pause-corridor-label');
const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnPauseReset = document.getElementById('btn-pause-reset');

const endKicker = document.getElementById('end-kicker');
const endTitle = document.getElementById('end-title');
const endCause = document.getElementById('end-cause');
const endScoreLbl = document.getElementById('end-score-lbl');
const endBestLbl = document.getElementById('end-best-lbl');
const endDistLbl = document.getElementById('end-dist-lbl');
const endComboLbl = document.getElementById('end-combo-lbl');
const endScore = document.getElementById('end-score');
const endBest = document.getElementById('end-best');
const endDist = document.getElementById('end-dist');
const endCombo = document.getElementById('end-combo');
const btnEndNext = document.getElementById('btn-end-next');
const btnEndRestart = document.getElementById('btn-end-restart');
const btnEndReset = document.getElementById('btn-end-reset');

const touchLeftLabel = document.getElementById('touch-left-label');
const touchRightLabel = document.getElementById('touch-right-label');
const touchBrakeLabel = document.getElementById('touch-brake-label');
const touchBoostLabel = document.getElementById('touch-boost-label');

function formatCorridorStageLabel(stageNum) {
  const n = Math.max(1, Math.min(TOTAL_CORRIDORS, Math.floor(Number(stageNum) || 1)));
  const c = CORRIDORS[n - 1] || CORRIDORS[0];
  return `Corridor ${n}/${TOTAL_CORRIDORS} · ${c.en}`;
}

function normalizeSave(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const cleared = Boolean(src.cleared);
  const rawStage = Number.isFinite(Number(src.stage)) ? Math.floor(Number(src.stage)) : 1;
  const clampedStage = Math.max(1, Math.min(TOTAL_CORRIDORS, rawStage || 1));
  const rawCurrent = Number.isFinite(Number(src.currentStage)) ? Math.floor(Number(src.currentStage)) : clampedStage;
  const currentStage = Math.max(1, Math.min(TOTAL_CORRIDORS, rawCurrent || 1));
  const stage = cleared ? TOTAL_CORRIDORS : Math.max(clampedStage, currentStage);
  const clearedCount = cleared
    ? TOTAL_CORRIDORS
    : Math.max(0, Math.min(TOTAL_CORRIDORS, Number.isFinite(Number(src.clearedCount)) ? Math.floor(Number(src.clearedCount)) : Math.max(0, stage - 1)));
  const lastScore = Number.isFinite(Number(src.lastScore)) ? Math.max(0, Math.floor(Number(src.lastScore))) : 0;
  const bestScore = Math.max(0, Number.isFinite(Number(src.bestScore)) ? Math.floor(Number(src.bestScore)) : 0, lastScore);
  const bestDistance = Math.max(0, Number.isFinite(Number(src.bestDistance)) ? Math.floor(Number(src.bestDistance)) : 0);
  const bestCombo = Math.max(0, Number.isFinite(Number(src.bestCombo)) ? Math.floor(Number(src.bestCombo)) : 0);
  const plays = Math.max(0, Number.isFinite(Number(src.plays)) ? Math.floor(Number(src.plays)) : 0);
  const lastPlayed = Math.max(0, Number.isFinite(Number(src.lastPlayed)) ? Math.floor(Number(src.lastPlayed)) : 0);
  const lang = src.lang === 'bn' ? 'bn' : 'en';
  const muted = Boolean(src.muted);

  return {
    bestScore,
    stage,
    currentStage,
    currentStageLabel: formatCorridorStageLabel(currentStage),
    totalStages: TOTAL_CORRIDORS,
    cleared,
    clearedCount,
    plays,
    lastScore,
    bestDistance,
    bestCombo,
    lang,
    muted,
    lastPlayed,
  };
}

const storage = createGameStorage({
  gameId: DEFAULT_GAME_ID,
  key: DEFAULT_SAVE_KEY,
  defaults: normalizeSave({}),
  normalize: normalizeSave,
});

let saveData = storage.load();
const audio = new DhakaMotoAudio();
audio.setMuted(saveData.muted);

const fx = {
  instancing: true,
  pbr: true,
  reflections: true,
  bloom: true,
  volumetric: true,
  grading: true,
};

let qualityProfile = getQualityProfile();
let renderer = createCinemaRenderer(canvas, { exposure: 1.18 });
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0f1d);

const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.2, 165);
camera.position.set(0, 2.75, 5.1);

const hdri = createNightHdriDome(renderer, 'dhaka-monsoon');
scene.environment = hdri.envMap;

const hemiLight = new THREE.HemisphereLight(0x6379a6, 0x241d1c, 1.05);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xffcf88, 1.15);
dirLight.position.set(12, 24, 14);
scene.add(dirLight);

const backFillLight = new THREE.DirectionalLight(0x38bdf8, 0.52);
backFillLight.position.set(-14, 10, -24);
scene.add(backFillLight);

const asphaltPbr = createProceduralPBR('asphalt-dhaka', 256, 2, 18);
const brickPbr = createProceduralPBR('dhaka-brick', 256, 1, 2);
const metalPbr = createProceduralPBR('metal-weathered', 256, 1, 1);
const wheelTex = createWheelTextures();

function createBanglaSignAtlasTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 1024, 1024);

  const cellW = 512;
  const cellH = 256;

  for (let i = 0; i < BANGLA_SIGNS.length; i += 1) {
    const s = BANGLA_SIGNS[i];
    const col = i % 2;
    const row = 3 - Math.floor(i / 2);
    const ox = col * cellW;
    const oy = row * cellH;

    ctx.fillStyle = s.bg;
    ctx.fillRect(ox + 6, oy + 6, cellW - 12, cellH - 12);

    ctx.strokeStyle = s.border;
    ctx.lineWidth = 14;
    ctx.strokeRect(ox + 15, oy + 15, cellW - 30, cellH - 30);

    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 3;
    ctx.strokeRect(ox + 28, oy + 28, cellW - 56, cellH - 56);

    ctx.fillStyle = s.fg;
    ctx.font = '900 66px "Hind Siliguri", "Noto Sans Bengali", "Nirmala UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.title, ox + cellW * 0.5, oy + 106);

    ctx.fillStyle = s.border;
    ctx.font = '800 30px Inter, system-ui, sans-serif';
    ctx.fillText(s.sub, ox + cellW * 0.5, oy + 188);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

const signAtlasTex = createBanglaSignAtlasTexture();

const roadGeo = mergeColoredGeometries([
  { geo: new THREE.PlaneGeometry(11.2, CORRIDOR_LEN).rotateX(-Math.PI / 2), pos: [0, 0, -CORRIDOR_LEN * 0.5 + 18], color: 0xffffff },
  { geo: new THREE.BoxGeometry(3.8, 0.24, CORRIDOR_LEN), pos: [-7.5, 0.12, -CORRIDOR_LEN * 0.5 + 18], color: 0x5c6472 },
  { geo: new THREE.BoxGeometry(3.8, 0.24, CORRIDOR_LEN), pos: [7.5, 0.12, -CORRIDOR_LEN * 0.5 + 18], color: 0x5c6472 },
]);

const roadPbrMat = new THREE.MeshStandardMaterial({
  map: asphaltPbr.map,
  normalMap: asphaltPbr.normalMap,
  normalScale: new THREE.Vector2(0.85, 0.85),
  roughnessMap: asphaltPbr.roughnessMap,
  roughness: 0.26,
  metalness: 0.28,
  envMapIntensity: 1.55,
  vertexColors: true,
});

const roadFlatMat = new THREE.MeshLambertMaterial({
  color: 0x5a616e,
});

const roadMesh = new THREE.Mesh(roadGeo, roadPbrMat);
scene.add(roadMesh);

const corridorGroup = new THREE.Group();
scene.add(corridorGroup);

const BUILDING_COUNT = 44;
const BALCONY_COUNT = BUILDING_COUNT * 3;
const WINDOW_COUNT = BUILDING_COUNT * 6;
const POLE_COUNT = 32;
const PROP_COUNT = 64;
const TEA_COUNT = 12;
const SIGN_COUNT = 44;
const PUDDLE_COUNT = 16;
const FUEL_COUNT = 6;
const SPLASH_COUNT = 32;

const buildingPbrMat = new THREE.MeshStandardMaterial({
  map: brickPbr.map,
  normalMap: brickPbr.normalMap,
  normalScale: new THREE.Vector2(0.95, 0.95),
  roughnessMap: brickPbr.roughnessMap,
  roughness: 0.78,
  metalness: 0.06,
  envMapIntensity: 0.5,
});
const buildingFlatMat = new THREE.MeshLambertMaterial({ color: 0x6d7582 });
const buildingInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), buildingPbrMat, BUILDING_COUNT);
corridorGroup.add(buildingInst);

const balconyPbrMat = new THREE.MeshStandardMaterial({
  roughness: 0.72,
  metalness: 0.16,
  color: 0x8e99a8,
});
const balconyFlatMat = new THREE.MeshLambertMaterial({ color: 0x767f8c });
const balconyInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), balconyPbrMat, BALCONY_COUNT);
corridorGroup.add(balconyInst);

const windowBloomMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const windowDimMat = new THREE.MeshLambertMaterial({ color: 0x7a8290 });
const windowInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), windowBloomMat, WINDOW_COUNT);
corridorGroup.add(windowInst);

const poleGeo = mergeColoredGeometries([
  { geo: new THREE.CylinderGeometry(0.11, 0.16, 7.6, 8), pos: [0, 3.8, 0], color: 0x475569 },
  { geo: new THREE.BoxGeometry(2.15, 0.12, 0.12), pos: [1.0, 7.35, 0], color: 0x64748b },
  { geo: new THREE.BoxGeometry(0.54, 0.16, 0.28), pos: [1.96, 7.26, 0], color: 0x94a3b8 },
  { geo: new THREE.BoxGeometry(0.95, 0.1, 0.1), pos: [0.3, 5.9, 0], color: 0x334155 },
]);
const poleMat = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.52,
  metalness: 0.55,
  normalMap: metalPbr.normalMap,
});
const poleFlatMat = new THREE.MeshLambertMaterial({ color: 0x727a88 });
const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, POLE_COUNT);
corridorGroup.add(poleInst);

const propGeo = mergeColoredGeometries([
  { geo: new THREE.CylinderGeometry(0.16, 0.2, 0.95, 8), pos: [0, 0.48, 0], color: 0xd97706 },
  { geo: new THREE.CylinderGeometry(0.17, 0.17, 0.18, 8), pos: [0, 0.72, 0], color: 0xf8fafc },
]);
const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.15 });
const propFlatMat = new THREE.MeshLambertMaterial({ color: 0x7b8391 });
const propInst = new THREE.InstancedMesh(propGeo, propMat, PROP_COUNT);
corridorGroup.add(propInst);

const teaGeos = createTeaStallGeometries();
const teaStructMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.18 });
const teaStructFlatMat = new THREE.MeshLambertMaterial({ color: 0x747c8a });
const teaStructInst = new THREE.InstancedMesh(teaGeos.structGeo, teaStructMat, TEA_COUNT);
const teaGlowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const teaGlowDimMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const teaGlowInst = new THREE.InstancedMesh(teaGeos.glowGeo, teaGlowMat, TEA_COUNT);
corridorGroup.add(teaStructInst, teaGlowInst);

const signGeo = new THREE.BoxGeometry(2.8, 1.35, 0.18);
const signTileArr = new Float32Array(SIGN_COUNT * 2);
for (let i = 0; i < SIGN_COUNT; i += 1) {
  const sIdx = i % BANGLA_SIGNS.length;
  signTileArr[i * 2] = sIdx % 2;
  signTileArr[i * 2 + 1] = Math.floor(sIdx / 2);
}
signGeo.setAttribute('aTile', new THREE.InstancedBufferAttribute(signTileArr, 2));

const signShaderMat = new THREE.ShaderMaterial({
  uniforms: {
    uMap: { value: signAtlasTex },
    uBoost: { value: 1.36 },
    uFogColor: { value: new THREE.Color(0x161a2b) },
    uFogDensity: { value: 0.015 },
    uUseFog: { value: 1.0 },
  },
  vertexShader: `
    attribute vec2 aTile;
    varying vec2 vUv;
    varying float vFogDepth;
    void main() {
      vUv = vec2((uv.x + aTile.x) * 0.5, (uv.y + aTile.y) * 0.25);
      vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      vFogDepth = -mvPos.z;
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: `
    uniform sampler2D uMap;
    uniform float uBoost;
    uniform vec3 uFogColor;
    uniform float uFogDensity;
    uniform float uUseFog;
    varying vec2 vUv;
    varying float vFogDepth;
    void main() {
      vec4 tex = texture2D(uMap, vUv);
      vec3 col = tex.rgb * uBoost;
      if (uUseFog > 0.5) {
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.92));
      }
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const signInst = new THREE.InstancedMesh(signGeo, signShaderMat, SIGN_COUNT);
corridorGroup.add(signInst);

const signReflGeo = new THREE.PlaneGeometry(3.2, 3.6);
signReflGeo.rotateX(-Math.PI / 2);
signReflGeo.setAttribute('aTile', new THREE.InstancedBufferAttribute(signTileArr.slice(), 2));
const signReflMat = new THREE.ShaderMaterial({
  uniforms: {
    uMap: { value: signAtlasTex },
    uTime: { value: 0 },
    uOpacity: { value: 0.52 },
  },
  vertexShader: `
    attribute vec2 aTile;
    varying vec2 vUv;
    varying vec2 vLocalUv;
    varying float vDepth;
    void main() {
      vLocalUv = uv;
      vUv = vec2((uv.x + aTile.x) * 0.5, ((1.0 - uv.y) + aTile.y) * 0.25);
      vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      vDepth = -mvPos.z;
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: `
    uniform sampler2D uMap;
    uniform float uTime;
    uniform float uOpacity;
    varying vec2 vUv;
    varying vec2 vLocalUv;
    varying float vDepth;
    void main() {
      float ripple = sin(vLocalUv.y * 46.0 + uTime * 7.2) * 0.008;
      vec2 sampleUv = vec2(clamp(vUv.x + ripple, 0.002, 0.998), vUv.y);
      vec3 col = texture2D(uMap, sampleUv).rgb;
      float edgeX = smoothstep(0.0, 0.22, vLocalUv.x) * smoothstep(1.0, 0.78, vLocalUv.x);
      float edgeY = smoothstep(0.0, 0.26, vLocalUv.y) * smoothstep(1.0, 0.65, vLocalUv.y);
      float distFade = clamp(1.0 - vDepth / 128.0, 0.0, 1.0);
      float shimmer = 0.72 + 0.28 * sin(vLocalUv.y * 62.0 - uTime * 9.0);
      gl_FragColor = vec4(col * 1.15, edgeX * edgeY * distFade * shimmer * uOpacity);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const signReflInst = new THREE.InstancedMesh(signReflGeo, signReflMat, SIGN_COUNT);
signReflInst.renderOrder = 2;
scene.add(signReflInst);

const lampConeGeo = new THREE.ConeGeometry(3.2, 7.6, 14, 1, true);
lampConeGeo.translate(0, -3.8, 0);
const lampConeMat = new THREE.ShaderMaterial({
  uniforms: {
    uColor: { value: new THREE.Color(0xffb84d) },
    uOpacity: { value: 0.17 },
  },
  vertexShader: `
    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vViewDir;
    void main() {
      vUv = uv;
      vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      vNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
      vViewDir = normalize(-mvPos.xyz);
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: `
    uniform vec3 uColor;
    uniform float uOpacity;
    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vViewDir;
    void main() {
      float axial = smoothstep(0.0, 0.18, vUv.y) * pow(vUv.y, 1.15);
      float edge = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.5);
      gl_FragColor = vec4(uColor, axial * edge * uOpacity);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
});
const lampBeamInst = new THREE.InstancedMesh(lampConeGeo, lampConeMat, POLE_COUNT);
lampBeamInst.renderOrder = 4;
corridorGroup.add(lampBeamInst);

const MAX_HALOS = POLE_COUNT + FUEL_COUNT + MAX_ACTIVE_TRAFFIC * 2 + 16;
const haloGeo = new THREE.PlaneGeometry(1, 1);
const haloMat = new THREE.MeshBasicMaterial({
  map: getGlowSpriteTexture(),
  transparent: true,
  opacity: 0.78,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const haloInst = new THREE.InstancedMesh(haloGeo, haloMat, MAX_HALOS);
haloInst.renderOrder = 6;
scene.add(haloInst);

const MAX_STREAKS = POLE_COUNT + MAX_ACTIVE_TRAFFIC * 2;
const streakGeo = new THREE.PlaneGeometry(1, 1);
streakGeo.rotateX(-Math.PI / 2);
const streakMat = new THREE.MeshBasicMaterial({
  map: getGlowSpriteTexture(),
  transparent: true,
  opacity: 0.44,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const roadStreakInst = new THREE.InstancedMesh(streakGeo, streakMat, MAX_STREAKS);
roadStreakInst.renderOrder = 2;
scene.add(roadStreakInst);

const CABLE_SEGMENTS = 144;
const cablePositions = new Float32Array(CABLE_SEGMENTS * 6);
const cableGeo = new THREE.BufferGeometry();
cableGeo.setAttribute('position', new THREE.BufferAttribute(cablePositions, 3));
const cableMat = new THREE.LineBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.78 });
const cablesMesh = new THREE.LineSegments(cableGeo, cableMat);
corridorGroup.add(cablesMesh);

function createPuddleAlphaTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 6, 32, 32, 31);
  g.addColorStop(0, 'rgba(255,255,255,0.92)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.58)');
  g.addColorStop(0.85, 'rgba(255,255,255,0.16)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

const puddleGeo = new THREE.PlaneGeometry(2.5, 2.5);
puddleGeo.rotateX(-Math.PI / 2);
const puddleAlpha = createPuddleAlphaTexture();
const puddleMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  alphaMap: puddleAlpha,
  roughness: 0.06,
  metalness: 0.72,
  transparent: true,
  opacity: 0.56,
  depthWrite: false,
});
const puddleInst = new THREE.InstancedMesh(puddleGeo, puddleMat, PUDDLE_COUNT);
puddleInst.renderOrder = 2;
scene.add(puddleInst);

const fuelGeo = createFuelCanGeometry();
const fuelMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const fuelInst = new THREE.InstancedMesh(fuelGeo, fuelMat, FUEL_COUNT);
scene.add(fuelInst);

const shadowGeo = new THREE.PlaneGeometry(1, 1);
shadowGeo.rotateX(-Math.PI / 2);
const shadowTexCanvas = document.createElement('canvas');
shadowTexCanvas.width = 64;
shadowTexCanvas.height = 64;
const stx = shadowTexCanvas.getContext('2d');
const sg = stx.createRadialGradient(32, 32, 6, 32, 32, 31);
sg.addColorStop(0, 'rgba(0,0,0,0.9)');
sg.addColorStop(0.65, 'rgba(0,0,0,0.52)');
sg.addColorStop(1, 'rgba(0,0,0,0)');
stx.fillStyle = sg;
stx.fillRect(0, 0, 64, 64);
const trafficShadowMat = new THREE.MeshBasicMaterial({
  map: new THREE.CanvasTexture(shadowTexCanvas),
  transparent: true,
  opacity: 0.85,
  depthWrite: false,
});
const trafficShadowInst = new THREE.InstancedMesh(shadowGeo, trafficShadowMat, MAX_ACTIVE_TRAFFIC);
trafficShadowInst.renderOrder = 1;
scene.add(trafficShadowInst);

const splashGeo = new THREE.BoxGeometry(0.11, 0.11, 0.24);
const splashMat = new THREE.MeshBasicMaterial({ color: 0xbbe8ff, transparent: true, opacity: 0.72 });
const splashInst = new THREE.InstancedMesh(splashGeo, splashMat, SPLASH_COUNT);
scene.add(splashInst);

const playerRig = createPlayerMotorcycleRig({ metalPbr, wheelTex });
scene.add(playerRig.root);

const trafficAssets = createTrafficAssets({ metalPbr });
const trafficPool = [];
const rickshawColors = [0xdc2626, 0xdb2777, 0x059669];
for (let i = 0; i < 3; i += 1) {
  const v = trafficAssets.buildRickshaw(rickshawColors[i]);
  v.group.visible = false;
  scene.add(v.group);
  trafficPool.push({ ...v, active: false, lane: 0, x: 0, z: -999, speedMps: 0, oncoming: false, passed: false, horned: false, bobPhase: i * 2.1 });
}
for (let i = 0; i < 3; i += 1) {
  const v = trafficAssets.buildCng();
  v.group.visible = false;
  scene.add(v.group);
  trafficPool.push({ ...v, active: false, lane: 1, x: 0, z: -999, speedMps: 0, oncoming: false, passed: false, horned: false, bobPhase: i * 1.4 });
}
for (let i = 0; i < 3; i += 1) {
  const v = trafficAssets.buildBus(i);
  v.group.visible = false;
  scene.add(v.group);
  trafficPool.push({ ...v, active: false, lane: 2, x: 0, z: -999, speedMps: 0, oncoming: false, passed: false, horned: false, bobPhase: i * 0.9 });
}

const rainSystem = createRainSystem(720, { w: 42, h: 22, d: 68 });
scene.add(rainSystem.mesh);

const screenFx = createScreenFxOverlay(worldEl, { dropletCount: 36 });
const suspension = new SpringSuspension({ stiffness: 105, damping: 11.5, maxRoll: 0.36, maxPitch: 0.11 });

const dummy = new THREE.Object3D();
const tmpColor = new THREE.Color();

function seededRand(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function spreadOrder(count) {
  const arr = [];
  for (let i = 0; i < count; i += 1) {
    let n = i;
    let f = 0.5;
    let r = 0;
    while (n > 0) {
      r += f * (n & 1);
      n >>= 1;
      f *= 0.5;
    }
    arr.push({ idx: i, key: r });
  }
  arr.sort((a, b) => a.key - b.key);
  return arr.map((item) => item.idx);
}

const layoutRand = seededRand(202633);
const buildingSlots = spreadOrder(BUILDING_COUNT / 2);
const buildingsData = [];
for (let i = 0; i < BUILDING_COUNT; i += 1) {
  const side = i % 2 === 0 ? -1 : 1;
  const slot = buildingSlots[Math.floor(i / 2)];
  const spacing = CORRIDOR_LEN / (BUILDING_COUNT / 2);
  const w = 4.6 + layoutRand() * 2.4;
  const h = 7.4 + layoutRand() * 10.6;
  const d = spacing * 0.88;
  const baseZ = -slot * spacing + 14;
  const x = side * (9.5 + w * 0.5 + layoutRand() * 0.6);
  const shade = 0.72 + layoutRand() * 0.36;
  const winPalette = [0xffd166, 0xfef08a, 0x7dd3fc, 0xfb923c, 0xa7f3d0];
  const winColors = [];
  for (let wIdx = 0; wIdx < 6; wIdx += 1) {
    const lit = layoutRand() > 0.26;
    winColors.push(lit ? winPalette[Math.floor(layoutRand() * winPalette.length)] : 0x182032);
  }
  buildingsData.push({ side, x, w, h, d, baseZ, shade, winColors });
}

const poleSlots = spreadOrder(POLE_COUNT / 2);
const polesData = [];
for (let i = 0; i < POLE_COUNT; i += 1) {
  const side = i % 2 === 0 ? -1 : 1;
  const slot = poleSlots[Math.floor(i / 2)];
  const spacing = CORRIDOR_LEN / (POLE_COUNT / 2);
  polesData.push({ side, x: side * 6.35, baseZ: -slot * spacing + 14 });
}

const propSlots = spreadOrder(PROP_COUNT / 2);
const propsData = [];
for (let i = 0; i < PROP_COUNT; i += 1) {
  const side = i % 2 === 0 ? -1 : 1;
  const slot = propSlots[Math.floor(i / 2)];
  const spacing = CORRIDOR_LEN / (PROP_COUNT / 2);
  propsData.push({ side, x: side * 5.82, baseZ: -slot * spacing + 14 });
}

const teaSlots = spreadOrder(TEA_COUNT / 2);
const teaData = [];
for (let i = 0; i < TEA_COUNT; i += 1) {
  const side = i % 2 === 0 ? -1 : 1;
  const slot = teaSlots[Math.floor(i / 2)];
  const spacing = CORRIDOR_LEN / (TEA_COUNT / 2);
  teaData.push({ side, x: side * 7.65, baseZ: -slot * spacing + 8 });
}

const signSlots = spreadOrder(SIGN_COUNT / 2);
const signsData = [];
for (let i = 0; i < SIGN_COUNT; i += 1) {
  const side = i % 2 === 0 ? -1 : 1;
  const slot = signSlots[Math.floor(i / 2)];
  const spacing = CORRIDOR_LEN / (SIGN_COUNT / 2);
  const signDef = BANGLA_SIGNS[i % BANGLA_SIGNS.length];
  signsData.push({
    side,
    x: side * 8.15,
    y: 2.95 + (i % 3) * 0.72,
    baseZ: -slot * spacing + 12,
    hex: signDef.hex,
  });
}

const puddlesData = [];
for (let i = 0; i < PUDDLE_COUNT; i += 1) {
  const isPothole = i % 3 === 0;
  puddlesData.push({
    lane: i % 4,
    x: LANES[i % 4] + (layoutRand() - 0.5) * 0.6,
    z: -16 - i * (CORRIDOR_LEN / PUDDLE_COUNT),
    radius: isPothole ? 0.82 : 1.35 + layoutRand() * 0.45,
    isPothole,
    triggered: false,
  });
}

const fuelsData = [];
for (let i = 0; i < FUEL_COUNT; i += 1) {
  fuelsData.push({
    active: false,
    x: LANES[i % 4],
    z: -40 - i * 28,
    phase: i * 1.1,
  });
}

const splashes = Array.from({ length: SPLASH_COUNT }, () => ({
  active: false,
  x: 0,
  y: -10,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  life: 0,
}));

const state = {
  phase: 'ready',
  corridorIdx: Math.max(0, Math.min(TOTAL_CORRIDORS - 1, saveData.currentStage - 1)),
  endless: false,
  lang: saveData.lang || 'en',
  score: 0,
  distance: 0,
  fuel: 100,
  integrity: 100,
  speedKmh: 0,
  playerX: -1.3,
  playerVx: 0,
  steerSmooth: 0,
  combo: 0,
  maxCombo: 0,
  comboTimer: 0,
  nearMisses: 0,
  invulnTimer: 0,
  worldScroll: 0,
  spawnTimer: 0.7,
  fuelSpawnTimer: 3.2,
  elapsed: 0,
  bannerTimer: 0,
  toastTimer: 0,
  potholeBump: 0,
  activeInstances: 0,
  recycledTotal: 0,
  lastMidSaveAt: 0,
  endReason: '',
  contextLost: false,
};

const input = {
  left: false,
  right: false,
  boost: false,
  brake: false,
};

function currentCorridor() {
  if (state.endless) {
    const cycleIdx = Math.floor(state.distance / 1200) % TOTAL_CORRIDORS;
    return CORRIDORS[cycleIdx];
  }
  return CORRIDORS[state.corridorIdx] || CORRIDORS[0];
}

function corridorDisplayName(corridor, lang) {
  if (state.endless) {
    const t = I18N[lang];
    return lang === 'bn' ? `${t.endlessName} · ${corridor.bn}` : `${t.endlessName} · ${corridor.en}`;
  }
  return lang === 'bn' ? `${corridor.bn} (${corridor.en})` : `${corridor.en} · ${corridor.bn}`;
}

function showBanner(msg, duration = 2.4) {
  stageBanner.textContent = msg;
  stageBanner.hidden = false;
  state.bannerTimer = duration;
}

function showToast(msg, duration = 1.35) {
  comboToast.textContent = msg;
  comboToast.hidden = false;
  state.toastTimer = duration;
}

function spawnSplashBurst(x, z, count = 12) {
  let spawned = 0;
  for (let i = 0; i < SPLASH_COUNT && spawned < count; i += 1) {
    const p = splashes[i];
    if (p.active) continue;
    p.active = true;
    p.x = x + (Math.random() - 0.5) * 0.45;
    p.y = 0.14;
    p.z = z + 0.55;
    p.vx = (Math.random() - 0.5) * 4.4;
    p.vy = 2.0 + Math.random() * 2.4;
    p.vz = 1.8 + Math.random() * 3.2;
    p.life = 0.42 + Math.random() * 0.22;
    spawned += 1;
  }
}

function applyCorridorAtmosphere() {
  const c = currentCorridor();
  scene.background.setHex(fx.grading ? c.fogHex : 0x151922);
  hemiLight.color.setHex(c.ambientHex);
  dirLight.color.setHex(c.keyHex);
  lampConeMat.uniforms.uColor.value.setHex(c.lampHex);
  signShaderMat.uniforms.uFogColor.value.setHex(c.fogHex);
  signShaderMat.uniforms.uFogDensity.value = c.fogDensity;

  if (fx.volumetric) {
    if (!scene.fog) {
      scene.fog = new THREE.FogExp2(c.fogHex, c.fogDensity);
    } else {
      scene.fog.color.setHex(c.fogHex);
      scene.fog.density = c.fogDensity;
    }
    signShaderMat.uniforms.uUseFog.value = 1.0;
  } else {
    scene.fog = null;
    signShaderMat.uniforms.uUseFog.value = 0.0;
  }
}

function applyFxVisuals() {
  const prof = qualityProfile;
  const instOn = fx.instancing;
  const pbrOn = fx.pbr;
  const reflOn = fx.reflections;
  const bloomOn = fx.bloom;
  const volOn = fx.volumetric && prof.volumetricCones;
  const gradeOn = fx.grading;

  corridorGroup.visible = instOn;
  roadMesh.material = pbrOn ? roadPbrMat : roadFlatMat;
  if (pbrOn) {
    roadPbrMat.roughness = reflOn ? 0.22 : 0.92;
    roadPbrMat.metalness = reflOn ? 0.3 : 0.03;
    roadPbrMat.envMapIntensity = reflOn ? 1.65 : 0.22;
    roadPbrMat.needsUpdate = true;
  }

  scene.environment = pbrOn ? hdri.envMap : null;

  buildingInst.material = pbrOn ? buildingPbrMat : buildingFlatMat;
  balconyInst.material = pbrOn ? balconyPbrMat : balconyFlatMat;
  windowInst.material = bloomOn ? windowBloomMat : windowDimMat;
  poleInst.material = pbrOn ? poleMat : poleFlatMat;
  propInst.material = pbrOn ? propMat : propFlatMat;
  teaStructInst.material = pbrOn ? teaStructMat : teaStructFlatMat;
  teaGlowInst.material = bloomOn ? teaGlowMat : teaGlowDimMat;

  signShaderMat.uniforms.uBoost.value = bloomOn ? 1.38 : 0.62;
  signReflInst.visible = instOn && reflOn && prof.planarMode !== 'specular';
  roadStreakInst.visible = reflOn;
  haloInst.visible = bloomOn && prof.bloomMode !== 'minimal';
  lampBeamInst.visible = instOn && volOn;
  cablesMesh.visible = instOn;
  puddleInst.visible = pbrOn || reflOn;

  playerRig.setPbrEnabled(pbrOn);
  playerRig.setBloomEnabled(bloomOn);
  playerRig.setVolumetricEnabled(volOn);
  playerRig.setReflectionsEnabled(reflOn);

  for (let i = 0; i < trafficPool.length; i += 1) {
    const v = trafficPool[i];
    v.setPbr(pbrOn);
    v.setBloom(bloomOn);
    if (v.setVolumetric) v.setVolumetric(volOn);
  }

  renderer.toneMapping = gradeOn ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
  renderer.toneMappingExposure = gradeOn ? 1.2 : 0.95;

  const rainRatio = gradeOn ? currentCorridor().rainScale * prof.rainMultiplier : 0;
  rainSystem.setRatio(rainRatio);

  const scale = instOn ? prof.instanceScale : 0;
  const evenCount = (total, minEven) =>
    instOn ? Math.min(total, Math.max(minEven, Math.round((total * scale) / 2) * 2)) : 0;
  const bCount = evenCount(BUILDING_COUNT, 8);
  const balCount = instOn ? Math.min(BALCONY_COUNT, bCount * 3) : 0;
  const wCount = instOn ? Math.min(WINDOW_COUNT, bCount * 6) : 0;
  const pCount = evenCount(POLE_COUNT, 6);
  const prCount = evenCount(PROP_COUNT, 8);
  const tCount = evenCount(TEA_COUNT, 4);
  const sCount = evenCount(SIGN_COUNT, 8);

  buildingInst.count = bCount;
  balconyInst.count = balCount;
  windowInst.count = wCount;
  poleInst.count = pCount;
  propInst.count = prCount;
  teaStructInst.count = tCount;
  teaGlowInst.count = tCount;
  signInst.count = sCount;
  signReflInst.count = signReflInst.visible ? sCount : 0;
  lampBeamInst.count = lampBeamInst.visible ? pCount : 0;

  state.activeInstances =
    bCount +
    balCount +
    wCount +
    pCount +
    prCount +
    tCount * 2 +
    sCount +
    signReflInst.count +
    lampBeamInst.count +
    (puddleInst.visible ? PUDDLE_COUNT : 0) +
    FUEL_COUNT;

  applyCorridorAtmosphere();
}

const fxHud = createFxToggleHud(
  worldEl,
  [
    { id: 'instancing', label: '1. Procedural Instancing', defaultOn: true },
    { id: 'pbr', label: '2. PBR Textures', defaultOn: true },
    { id: 'reflections', label: '3. Planar Reflections', defaultOn: true },
    { id: 'bloom', label: '4. Emissive Bloom', defaultOn: true },
    { id: 'volumetric', label: '5. Volumetric Light', defaultOn: true },
    { id: 'grading', label: '6. Color Grading + Rain', defaultOn: true },
  ],
  (nextState) => {
    Object.assign(fx, nextState);
    applyFxVisuals();
    syncHud();
  }
);

function setFxAll(on) {
  fxHud.setAll(Boolean(on));
}

function toggleFx(id, forcedVal) {
  if (!(id in fx)) return { ...fx };
  const target = forcedVal !== undefined ? Boolean(forcedVal) : !fx[id];
  if (fx[id] !== target) {
    const btn = worldEl.querySelector(`[data-gp-fx-toggle="${id}"]`);
    if (btn) btn.click();
    else {
      fx[id] = target;
      applyFxVisuals();
      syncHud();
    }
  }
  return { ...fx };
}

function applyQualityProfile(prof) {
  qualityProfile = prof || getQualityProfile();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualityProfile.dprCap));
  applyFxVisuals();
  resize();
}

function resize() {
  const stage = window.GamesParkLandscape
    ? window.GamesParkLandscape.getStageSize(worldEl)
    : { width: worldEl.clientWidth || window.innerWidth, height: worldEl.clientHeight || window.innerHeight };
  const w = Math.max(1, Math.round(stage.width));
  const h = Math.max(1, Math.round(stage.height));
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualityProfile.dprCap));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  screenFx.resize(w, h);
}

function wrapZ(baseZ, scroll) {
  const shifted = baseZ + scroll;
  const wrapped = ((((shifted - 18) % CORRIDOR_LEN) + CORRIDOR_LEN) % CORRIDOR_LEN) - CORRIDOR_LEN + 18;
  return wrapped;
}

function updateCorridorInstances(dt, speedMps) {
  const prevScroll = state.worldScroll;
  state.worldScroll += speedMps * dt;

  const tileStride = CORRIDOR_LEN / (BUILDING_COUNT / 2);
  const wraps = Math.floor(state.worldScroll / tileStride) - Math.floor(prevScroll / tileStride);
  if (wraps > 0 && fx.instancing) {
    state.recycledTotal += wraps * 24;
  }

  asphaltPbr.map.offset.y = (state.worldScroll * 0.112) % 1;
  asphaltPbr.normalMap.offset.y = asphaltPbr.map.offset.y;
  asphaltPbr.roughnessMap.offset.y = asphaltPbr.map.offset.y;

  signReflMat.uniforms.uTime.value = state.elapsed;

  if (fx.instancing) {
    const bCount = buildingInst.count;
    let balIdx = 0;
    let winIdx = 0;

    for (let i = 0; i < bCount; i += 1) {
      const b = buildingsData[i];
      const z = wrapZ(b.baseZ, state.worldScroll);

      dummy.position.set(b.x, b.h * 0.5, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      buildingInst.setMatrixAt(i, dummy.matrix);
      tmpColor.setRGB(b.shade, b.shade * 0.92, b.shade * 0.88);
      buildingInst.setColorAt(i, tmpColor);

      const faceX = b.x - b.side * (b.w * 0.5 + 0.08);
      for (let f = 0; f < 3; f += 1) {
        if (balIdx < balconyInst.count) {
          dummy.position.set(faceX - b.side * 0.32, 3.1 + f * 2.55, z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(0.75, 0.24, b.d * 0.72);
          dummy.updateMatrix();
          balconyInst.setMatrixAt(balIdx, dummy.matrix);
          balIdx += 1;
        }
      }

      for (let w = 0; w < 6; w += 1) {
        if (winIdx < windowInst.count) {
          const floor = Math.floor(w / 2);
          const col = w % 2 === 0 ? -1.4 : 1.4;
          dummy.position.set(faceX, 3.85 + floor * 2.55, z + col);
          dummy.rotation.set(0, b.side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, 0);
          dummy.scale.set(1.25, 0.92, 1);
          dummy.updateMatrix();
          windowInst.setMatrixAt(winIdx, dummy.matrix);
          tmpColor.setHex(b.winColors[w]);
          windowInst.setColorAt(winIdx, tmpColor);
          winIdx += 1;
        }
      }
    }
    buildingInst.instanceMatrix.needsUpdate = true;
    if (buildingInst.instanceColor) buildingInst.instanceColor.needsUpdate = true;
    balconyInst.instanceMatrix.needsUpdate = true;
    windowInst.instanceMatrix.needsUpdate = true;
    if (windowInst.instanceColor) windowInst.instanceColor.needsUpdate = true;

    const pCount = poleInst.count;
    let cableIdx = 0;
    const cArr = cableGeo.attributes.position.array;

    for (let i = 0; i < pCount; i += 1) {
      const p = polesData[i];
      const z = wrapZ(p.baseZ, state.worldScroll);
      dummy.position.set(p.x, 0, z);
      dummy.rotation.set(0, p.side < 0 ? 0 : Math.PI, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);

      if (lampBeamInst.visible && i < lampBeamInst.count) {
        dummy.position.set(p.x - p.side * 1.96, 7.22, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lampBeamInst.setMatrixAt(i, dummy.matrix);
      }

      if (p.side < 0 && i + 1 < pCount && cableIdx + 4 < CABLE_SEGMENTS) {
        const rightZ = wrapZ(polesData[i + 1].baseZ, state.worldScroll);
        const segs = 4;
        for (let s = 0; s < segs; s += 1) {
          const t0 = s / segs;
          const t1 = (s + 1) / segs;
          const x0 = THREE.MathUtils.lerp(-6.0, 6.0, t0);
          const x1 = THREE.MathUtils.lerp(-6.0, 6.0, t1);
          const sag0 = Math.sin(t0 * Math.PI) * 0.72;
          const sag1 = Math.sin(t1 * Math.PI) * 0.72;
          const o = cableIdx * 6;
          cArr[o] = x0;
          cArr[o + 1] = 6.05 - sag0;
          cArr[o + 2] = z;
          cArr[o + 3] = x1;
          cArr[o + 4] = 6.05 - sag1;
          cArr[o + 5] = rightZ;
          cableIdx += 1;
        }
      }
    }
    for (let k = cableIdx; k < CABLE_SEGMENTS; k += 1) {
      const o = k * 6;
      cArr[o] = cArr[o + 1] = cArr[o + 2] = cArr[o + 3] = cArr[o + 4] = cArr[o + 5] = 0;
    }
    cableGeo.attributes.position.needsUpdate = true;
    poleInst.instanceMatrix.needsUpdate = true;
    if (lampBeamInst.visible) lampBeamInst.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < propInst.count; i += 1) {
      const pr = propsData[i];
      const z = wrapZ(pr.baseZ, state.worldScroll);
      dummy.position.set(pr.x, 0.24, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      propInst.setMatrixAt(i, dummy.matrix);
    }
    propInst.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < teaStructInst.count; i += 1) {
      const t = teaData[i];
      const z = wrapZ(t.baseZ, state.worldScroll);
      dummy.position.set(t.x, 0.24, z);
      dummy.rotation.set(0, t.side < 0 ? -Math.PI * 0.5 : Math.PI * 0.5, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      teaStructInst.setMatrixAt(i, dummy.matrix);
      teaGlowInst.setMatrixAt(i, dummy.matrix);
    }
    teaStructInst.instanceMatrix.needsUpdate = true;
    teaGlowInst.instanceMatrix.needsUpdate = true;

    const sCount = signInst.count;
    for (let i = 0; i < sCount; i += 1) {
      const s = signsData[i];
      const z = wrapZ(s.baseZ, state.worldScroll);
      dummy.position.set(s.x, s.y, z);
      dummy.rotation.set(0, s.side < 0 ? 0.34 : -0.34, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      signInst.setMatrixAt(i, dummy.matrix);

      if (signReflInst.visible && i < signReflInst.count) {
        dummy.position.set(s.side * 4.35, 0.033, z + 0.4);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        signReflInst.setMatrixAt(i, dummy.matrix);
      }
    }
    signInst.instanceMatrix.needsUpdate = true;
    if (signReflInst.visible) signReflInst.instanceMatrix.needsUpdate = true;
  }

  for (let i = 0; i < PUDDLE_COUNT; i += 1) {
    const pd = puddlesData[i];
    pd.z += speedMps * dt;
    if (pd.z > 14) {
      pd.z -= CORRIDOR_LEN;
      pd.lane = Math.floor(Math.random() * 4);
      pd.x = LANES[pd.lane] + (Math.random() - 0.5) * 0.5;
      pd.triggered = false;
    }
    dummy.position.set(pd.x, 0.028, pd.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(pd.radius, 1, pd.radius * 1.45);
    dummy.updateMatrix();
    puddleInst.setMatrixAt(i, dummy.matrix);
    tmpColor.setHex(pd.isPothole ? 0x0b0e16 : 0x38bdf8);
    puddleInst.setColorAt(i, tmpColor);

    if (state.phase === 'playing' && !pd.triggered && Math.abs(pd.z) < 0.95 && Math.abs(pd.x - state.playerX) < pd.radius * 0.72) {
      pd.triggered = true;
      if (pd.isPothole) {
        state.potholeBump = 0.24;
        state.speedKmh = Math.max(32, state.speedKmh - 7);
        audio.playPotholeJolt();
        spawnSplashBurst(state.playerX, 0, 8);
        if (window.GamesParkHaptics) window.GamesParkHaptics.vibrate(18);
      } else {
        audio.playPuddleSplash();
        spawnSplashBurst(state.playerX, 0, 14);
      }
    }
  }
  puddleInst.instanceMatrix.needsUpdate = true;
  if (puddleInst.instanceColor) puddleInst.instanceColor.needsUpdate = true;
}

function spawnTrafficWave() {
  let activeCount = 0;
  for (let i = 0; i < trafficPool.length; i += 1) {
    if (trafficPool[i].active) activeCount += 1;
  }
  if (activeCount >= MAX_ACTIVE_TRAFFIC) return;

  const corridor = currentCorridor();
  const occupied = new Set();
  for (let i = 0; i < trafficPool.length; i += 1) {
    const v = trafficPool[i];
    if (v.active && v.z < -76) {
      occupied.add(v.lane);
    }
  }

  const candidateLanes = [0, 1, 2, 3].filter((l) => !occupied.has(l));
  if (candidateLanes.length <= 1) return;

  const chosenLane = candidateLanes[Math.floor(Math.random() * candidateLanes.length)];

  let desiredType = 'cng';
  const r = Math.random();
  if (chosenLane === 0) {
    desiredType = r < 0.68 ? 'rickshaw' : 'cng';
  } else if (chosenLane === 3) {
    desiredType = r < 0.55 ? 'bus' : 'cng';
  } else {
    desiredType = r < 0.3 ? 'rickshaw' : r < 0.72 ? 'cng' : 'bus';
  }

  let slot = trafficPool.find((v) => !v.active && v.type === desiredType);
  if (!slot) slot = trafficPool.find((v) => !v.active);
  if (!slot) return;

  const oncoming = chosenLane === 3 && slot.type === 'bus' && Math.random() < corridor.oncomingChance;

  slot.active = true;
  slot.lane = chosenLane;
  slot.x = LANES[chosenLane];
  slot.z = -126 - Math.random() * 14;
  slot.oncoming = oncoming;
  slot.passed = false;
  slot.horned = false;

  if (slot.type === 'rickshaw') {
    slot.speedMps = 4.2 + Math.random() * 1.8;
  } else if (slot.type === 'cng') {
    slot.speedMps = 9.0 + Math.random() * 2.8;
  } else {
    slot.speedMps = oncoming ? -(11.0 + Math.random() * 3.0) : 10.5 + Math.random() * 2.8;
  }

  slot.group.rotation.y = oncoming ? Math.PI : 0;
  slot.group.position.set(slot.x, 0, slot.z);
  slot.group.visible = true;
}

function spawnFuelCan() {
  const slot = fuelsData.find((f) => !f.active);
  if (!slot) return;

  const blocked = new Set();
  for (let i = 0; i < trafficPool.length; i += 1) {
    const v = trafficPool[i];
    if (v.active && v.z < -85) blocked.add(v.lane);
  }
  const openLanes = [0, 1, 2, 3].filter((l) => !blocked.has(l));
  const lane = openLanes.length ? openLanes[Math.floor(Math.random() * openLanes.length)] : Math.floor(Math.random() * 4);

  slot.active = true;
  slot.x = LANES[lane];
  slot.z = -114;
}

function updateDynamicOverlays(dt, speedMps) {
  let shadowIdx = 0;
  let streakIdx = 0;
  let haloIdx = 0;
  const corridor = currentCorridor();

  if (fx.instancing) {
    const pCount = poleInst.count;
    for (let i = 0; i < pCount; i += 1) {
      const p = polesData[i];
      const z = wrapZ(p.baseZ, state.worldScroll);
      const lampX = p.x - p.side * 1.96;

      if (haloIdx < MAX_HALOS) {
        dummy.position.set(lampX, 7.22, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(2.35, 2.35, 1);
        dummy.updateMatrix();
        haloInst.setMatrixAt(haloIdx, dummy.matrix);
        tmpColor.setHex(corridor.lampHex);
        haloInst.setColorAt(haloIdx, tmpColor);
        haloIdx += 1;
      }

      if (streakIdx < MAX_STREAKS) {
        dummy.position.set(lampX * 0.72, 0.034, z + 0.6);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(2.0, 1, 7.2);
        dummy.updateMatrix();
        roadStreakInst.setMatrixAt(streakIdx, dummy.matrix);
        tmpColor.setHex(corridor.lampHex);
        roadStreakInst.setColorAt(streakIdx, tmpColor);
        streakIdx += 1;
      }
    }
  }

  for (let i = 0; i < FUEL_COUNT; i += 1) {
    const f = fuelsData[i];
    if (!f.active) {
      dummy.position.set(0, -20, 0);
      dummy.scale.set(0.001, 0.001, 0.001);
      dummy.updateMatrix();
      fuelInst.setMatrixAt(i, dummy.matrix);
      continue;
    }

    f.z += speedMps * dt;
    const bobY = 0.25 + Math.sin(state.elapsed * 4.5 + f.phase) * 0.16;
    dummy.position.set(f.x, bobY, f.z);
    dummy.rotation.set(0, state.elapsed * 2.4 + f.phase, 0);
    dummy.scale.set(1.18, 1.18, 1.18);
    dummy.updateMatrix();
    fuelInst.setMatrixAt(i, dummy.matrix);

    if (haloIdx < MAX_HALOS) {
      dummy.position.set(f.x, bobY + 0.45, f.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(2.2, 2.2, 1);
      dummy.updateMatrix();
      haloInst.setMatrixAt(haloIdx, dummy.matrix);
      tmpColor.setHex(0xfbbf24);
      haloInst.setColorAt(haloIdx, tmpColor);
      haloIdx += 1;
    }

    if (state.phase === 'playing' && Math.abs(f.z) < 1.35 && Math.abs(f.x - state.playerX) < 1.25) {
      f.active = false;
      state.fuel = Math.min(100, state.fuel + 28);
      state.score += 150;
      audio.playFuelPickup();
      showToast(I18N[state.lang].fuelPickup, 1.25);
      if (window.GamesParkHaptics) window.GamesParkHaptics.vibrate([12, 24, 14]);
    } else if (f.z > 14) {
      f.active = false;
    }
  }
  fuelInst.instanceMatrix.needsUpdate = true;

  for (let i = 0; i < trafficPool.length; i += 1) {
    const v = trafficPool[i];
    if (!v.active) continue;

    v.z += (speedMps - v.speedMps) * dt;
    v.bobPhase += dt * (v.type === 'rickshaw' ? 8.0 : 4.5);
    const bob = v.type === 'rickshaw' ? Math.sin(v.bobPhase) * 0.035 : Math.sin(v.bobPhase) * 0.014;
    v.group.position.set(v.x, bob, v.z);

    if (state.phase === 'playing' && !v.horned && v.z > -30 && v.z < -8 && Math.abs(v.x - state.playerX) < 2.2) {
      v.horned = true;
      if (v.type === 'bus') audio.playBusHorn();
      else if (v.type === 'cng') audio.playCngHorn();
      else audio.playRickshawBell();
    }

    if (shadowIdx < MAX_ACTIVE_TRAFFIC) {
      dummy.position.set(v.x, 0.026, v.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(v.halfW * 2.25, 1, v.halfL * 2.15);
      dummy.updateMatrix();
      trafficShadowInst.setMatrixAt(shadowIdx, dummy.matrix);
      shadowIdx += 1;
    }

    if (streakIdx < MAX_STREAKS) {
      const reflZ = v.oncoming ? v.z + v.halfL + 4.0 : v.z + v.halfL + 1.6;
      dummy.position.set(v.x, 0.036, reflZ);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(v.halfW * 2.2, 1, v.oncoming ? 9.5 : 4.2);
      dummy.updateMatrix();
      roadStreakInst.setMatrixAt(streakIdx, dummy.matrix);
      tmpColor.setHex(v.oncoming ? v.headColorHex : v.colorHex);
      roadStreakInst.setColorAt(streakIdx, tmpColor);
      streakIdx += 1;
    }

    if (haloIdx < MAX_HALOS) {
      const lightZ = v.oncoming ? v.z + v.halfL + 0.15 : v.z + v.halfL + 0.15;
      dummy.position.set(v.x, v.type === 'bus' ? 1.0 : 0.72, lightZ);
      dummy.rotation.set(0, 0, 0);
      const hSize = v.type === 'bus' ? 2.4 : 1.45;
      dummy.scale.set(hSize, hSize, 1);
      dummy.updateMatrix();
      haloInst.setMatrixAt(haloIdx, dummy.matrix);
      tmpColor.setHex(v.oncoming ? v.headColorHex : v.colorHex);
      haloInst.setColorAt(haloIdx, tmpColor);
      haloIdx += 1;
    }

    if (state.phase === 'playing') {
      const dx = Math.abs(v.x - state.playerX);
      const dz = Math.abs(v.z);
      const hitW = v.halfW + 0.42;
      const hitL = v.halfL + 0.85;

      if (dz < hitL && dx < hitW) {
        if (state.invulnTimer <= 0) {
          const heavy = dx < hitW * 0.72;
          state.integrity = Math.max(0, state.integrity - (heavy ? 36 : 18));
          state.combo = 0;
          state.comboTimer = 0;
          state.invulnTimer = 1.45;
          state.speedKmh = Math.max(28, state.speedKmh * 0.56);
          state.potholeBump = 0.28;
          const pushDir = state.playerX >= v.x ? 1 : -1;
          state.playerVx = pushDir * 6.5;
          audio.playCrash();
          spawnSplashBurst(state.playerX, 0, 14);
          if (window.GamesParkHaptics) window.GamesParkHaptics.vibrate([32, 30, 45]);

          if (state.integrity <= 0) {
            endRun('crash');
            return;
          }
        }
      } else if (!v.passed && v.z > 1.2 && dx < hitW + 1.45 && state.speedKmh >= 42) {
        v.passed = true;
        state.combo = Math.min(10, state.combo + 1);
        state.maxCombo = Math.max(state.maxCombo, state.combo);
        state.comboTimer = 4.2;
        state.nearMisses += 1;
        const pts = 120 * state.combo;
        state.score += pts;
        state.fuel = Math.min(100, state.fuel + 2.5);
        audio.playNearMiss(state.combo);
        showToast(I18N[state.lang].closePass(state.combo, pts), 1.15);
        if (window.GamesParkHaptics) window.GamesParkHaptics.vibrate(10);
      }
    }

    if (v.z > 20) {
      v.active = false;
      v.group.visible = false;
    }
  }

  trafficShadowInst.count = fx.pbr ? shadowIdx : 0;
  trafficShadowInst.instanceMatrix.needsUpdate = true;

  roadStreakInst.count = roadStreakInst.visible ? streakIdx : 0;
  roadStreakInst.instanceMatrix.needsUpdate = true;
  if (roadStreakInst.instanceColor) roadStreakInst.instanceColor.needsUpdate = true;

  haloInst.count = haloInst.visible ? haloIdx : 0;
  haloInst.instanceMatrix.needsUpdate = true;
  if (haloInst.instanceColor) haloInst.instanceColor.needsUpdate = true;

  for (let i = 0; i < SPLASH_COUNT; i += 1) {
    const p = splashes[i];
    if (!p.active) {
      dummy.position.set(0, -20, 0);
      dummy.scale.set(0.001, 0.001, 0.001);
      dummy.updateMatrix();
      splashInst.setMatrixAt(i, dummy.matrix);
      continue;
    }
    p.life -= dt;
    p.vy -= 9.5 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += (p.vz + speedMps * 0.3) * dt;
    if (p.life <= 0 || p.y < 0.02) {
      p.active = false;
      dummy.position.set(0, -20, 0);
      dummy.scale.set(0.001, 0.001, 0.001);
    } else {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, 0, 0);
      const s = Math.max(0.25, p.life * 2.1);
      dummy.scale.set(s, s, s);
    }
    dummy.updateMatrix();
    splashInst.setMatrixAt(i, dummy.matrix);
  }
  splashInst.instanceMatrix.needsUpdate = true;
}

function clearTrafficAndFuel() {
  for (let i = 0; i < trafficPool.length; i += 1) {
    trafficPool[i].active = false;
    trafficPool[i].group.visible = false;
  }
  for (let i = 0; i < fuelsData.length; i += 1) {
    fuelsData[i].active = false;
  }
}

function persistProgress(force = false) {
  const now = Date.now();
  if (!force && now - state.lastMidSaveAt < 1800) return;
  state.lastMidSaveAt = now;

  const next = normalizeSave({
    ...saveData,
    bestScore: Math.max(saveData.bestScore, Math.floor(state.score)),
    bestDistance: Math.max(saveData.bestDistance, Math.floor(state.distance)),
    bestCombo: Math.max(saveData.bestCombo, state.maxCombo),
    currentStage: state.corridorIdx + 1,
    lastScore: Math.floor(state.score),
    lang: state.lang,
    muted: audio.muted,
    lastPlayed: now,
  });
  saveData = storage.save(next);
}

function renderCorridorSelector() {
  corridorSelector.innerHTML = '';
  const lang = state.lang;
  for (let i = 0; i < TOTAL_CORRIDORS; i += 1) {
    const c = CORRIDORS[i];
    const btn = document.createElement('button');
    btn.type = 'button';
    const isSel = !state.endless && state.corridorIdx === i;
    const isCleared = i < saveData.clearedCount || saveData.cleared;
    btn.className = `corridor-opt${isSel ? ' is-selected' : ''}${isCleared ? ' is-cleared' : ''}`;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(isSel));
    btn.innerHTML = `<strong>${lang === 'bn' ? c.bn : c.en}</strong><span>${c.targetDist}m · ${lang === 'bn' ? c.en : c.bn}</span>`;
    btn.addEventListener('click', () => {
      state.endless = false;
      state.corridorIdx = i;
      applyCorridorAtmosphere();
      renderCorridorSelector();
      syncHud();
    });
    corridorSelector.appendChild(btn);
  }
}

function applyLanguageUi() {
  const t = I18N[state.lang];
  document.documentElement.lang = state.lang === 'bn' ? 'bn' : 'en';
  btnHub.textContent = t.hub;
  btnLang.textContent = t.langBtn;
  btnReadyLang.textContent = t.readyLangBtn;
  hudFuelLabel.textContent = t.fuelLabel;
  hudShieldLabel.textContent = t.shieldLabel;
  hudScoreLabel.textContent = t.scoreLabel;
  hudSpeedUnit.textContent = t.speedUnit;

  readyKicker.textContent = t.kicker;
  readyTitle.textContent = t.title;
  readySub.textContent = t.sub;
  ctrlSteerTxt.textContent = t.ctrlSteer;
  ctrlBoostTxt.textContent = t.ctrlBoost;
  ctrlBrakeTxt.textContent = t.ctrlBrake;
  ctrlUtilTxt.textContent = t.ctrlUtil;
  btnStart.textContent = t.btnStart;
  btnEndless.textContent = t.btnEndless;
  statBestLbl.textContent = t.statBest;
  statDistLbl.textContent = t.statDist;
  statClearedLbl.textContent = t.statCleared;
  statPlaysLbl.textContent = t.statPlays;

  pauseKicker.textContent = t.pauseKicker;
  pauseTitle.textContent = t.pauseTitle;
  btnResume.textContent = t.btnResume;
  btnPauseRestart.textContent = t.btnRestart;
  btnPauseReset.textContent = t.btnTitle;

  endScoreLbl.textContent = t.endScore;
  endBestLbl.textContent = t.endBest;
  endDistLbl.textContent = t.endDist;
  endComboLbl.textContent = t.endCombo;
  btnEndNext.textContent = t.btnNext;
  btnEndRestart.textContent = t.btnAgain;
  btnEndReset.textContent = t.btnBackTitle;

  touchLeftLabel.textContent = t.touchLeft;
  touchRightLabel.textContent = t.touchRight;
  touchBrakeLabel.textContent = t.touchBrake;
  touchBoostLabel.textContent = t.touchBoost;

  renderCorridorSelector();
  syncReadyStats();
  syncHud();
}

function setLang(nextLang) {
  state.lang = nextLang === 'bn' ? 'bn' : 'en';
  saveData = storage.save({ ...saveData, lang: state.lang, lastPlayed: Date.now() });
  applyLanguageUi();
  return state.lang;
}

function syncReadyStats() {
  readyBest.textContent = String(saveData.bestScore);
  readyDist.textContent = `${saveData.bestDistance} m`;
  readyCleared.textContent = `${saveData.clearedCount}/${TOTAL_CORRIDORS}`;
  readyPlays.textContent = String(saveData.plays);
}

function syncAudioButton() {
  iconSndOn.hidden = audio.muted;
  iconSndOff.hidden = !audio.muted;
  btnMute.setAttribute('aria-pressed', String(audio.muted));
}

function setPhase(nextPhase) {
  state.phase = nextPhase;
  const isPlaying = nextPhase === 'playing';
  overlayReady.hidden = nextPhase !== 'ready';
  overlayPause.hidden = nextPhase !== 'paused';
  overlayEnd.hidden = nextPhase !== 'ended';
  btnPause.hidden = !isPlaying;
  btnRestart.hidden = nextPhase === 'ready';
  document.body.classList.toggle('modal-open', !isPlaying);
  audio.setPaused(nextPhase === 'paused' || document.hidden);
}

function syncHud() {
  const t = I18N[state.lang];
  const corridor = currentCorridor();

  const fuelPct = Math.max(0, Math.min(100, Math.round(state.fuel)));
  hudFuelVal.textContent = `${fuelPct}%`;
  hudFuelFill.style.width = `${fuelPct}%`;
  hudFuelCard.classList.toggle('is-low', fuelPct <= 25 && state.phase === 'playing');

  hudIntegrityFill.style.width = `${Math.max(0, Math.min(100, Math.round(state.integrity)))}%`;

  hudCorridor.textContent = corridorDisplayName(corridor, state.lang);
  if (state.endless) {
    hudDistance.textContent = `${Math.floor(state.distance)} m`;
    hudProgressFill.style.width = `${((state.distance % 1200) / 1200) * 100}%`;
  } else {
    hudDistance.textContent = `${Math.min(corridor.targetDist, Math.floor(state.distance))} / ${corridor.targetDist} m`;
    hudProgressFill.style.width = `${Math.min(100, (state.distance / corridor.targetDist) * 100)}%`;
  }

  hudSpeed.textContent = String(Math.round(state.speedKmh));
  hudScore.textContent = String(Math.floor(state.score)).padStart(6, '0');

  if (state.combo > 0 && state.comboTimer > 0) {
    hudCombo.hidden = false;
    hudCombo.textContent = state.lang === 'bn' ? `x${state.combo} পাস!` : `x${state.combo} PASS!`;
  } else {
    hudCombo.hidden = true;
  }

  const rStats = getRendererStats(renderer);
  hudInstances.textContent = t.propsLabel(state.activeInstances, rStats.calls);
}

function startRun(opts = {}) {
  audio.unlock();
  if (typeof opts.corridor === 'number') {
    state.corridorIdx = Math.max(0, Math.min(TOTAL_CORRIDORS - 1, Math.floor(opts.corridor)));
  }
  if (typeof opts.endless === 'boolean') {
    state.endless = opts.endless;
  }

  clearTrafficAndFuel();
  state.score = 0;
  state.distance = 0;
  state.fuel = 100;
  state.integrity = 100;
  state.speedKmh = currentCorridor().cruiseKmh * 0.72;
  state.playerX = -1.3;
  state.playerVx = 0;
  state.steerSmooth = 0;
  state.combo = 0;
  state.maxCombo = 0;
  state.comboTimer = 0;
  state.nearMisses = 0;
  state.invulnTimer = 0;
  state.spawnTimer = 0.85;
  state.fuelSpawnTimer = 4.2;
  state.potholeBump = 0;
  state.endReason = '';

  saveData = storage.save({
    ...saveData,
    plays: saveData.plays + 1,
    currentStage: state.corridorIdx + 1,
    lastPlayed: Date.now(),
  });
  syncReadyStats();

  applyCorridorAtmosphere();
  applyFxVisuals();
  setPhase('playing');
  showBanner(corridorDisplayName(currentCorridor(), state.lang), 2.3);
  syncHud();
  return getState();
}

function endRun(reason) {
  state.endReason = reason;
  const corridor = currentCorridor();
  const t = I18N[state.lang];
  const won = reason === 'cleared';

  let nextStage = saveData.stage;
  let nextClearedCount = saveData.clearedCount;
  let nextCleared = saveData.cleared;

  if (won && !state.endless) {
    nextClearedCount = Math.max(nextClearedCount, state.corridorIdx + 1);
    nextStage = Math.min(TOTAL_CORRIDORS, Math.max(nextStage, state.corridorIdx + 2));
    if (nextClearedCount >= TOTAL_CORRIDORS) nextCleared = true;
    audio.playStageClear();
  }

  saveData = storage.save({
    ...saveData,
    bestScore: Math.max(saveData.bestScore, Math.floor(state.score)),
    bestDistance: Math.max(saveData.bestDistance, Math.floor(state.distance)),
    bestCombo: Math.max(saveData.bestCombo, state.maxCombo),
    stage: nextStage,
    currentStage: won && !state.endless ? Math.min(TOTAL_CORRIDORS, state.corridorIdx + 2) : state.corridorIdx + 1,
    cleared: nextCleared,
    clearedCount: nextClearedCount,
    lastScore: Math.floor(state.score),
    lastPlayed: Date.now(),
  });

  endKicker.textContent = won ? t.endClearedKicker : t.endOverKicker;
  endTitle.textContent = won ? t.endClearedTitle : reason === 'fuel' ? t.endFuelTitle : t.endCrashTitle;
  endCause.textContent = won
    ? t.endCauseCleared(corridorDisplayName(corridor, state.lang), state.nearMisses)
    : reason === 'fuel'
      ? t.endCauseFuel
      : t.endCauseCrash;

  endScore.textContent = String(Math.floor(state.score));
  endBest.textContent = String(saveData.bestScore);
  endDist.textContent = `${Math.floor(state.distance)} m`;
  endCombo.textContent = `x${state.maxCombo}`;

  btnEndNext.hidden = !(won && !state.endless && state.corridorIdx + 1 < TOTAL_CORRIDORS);
  syncReadyStats();
  renderCorridorSelector();
  setPhase('ended');
  syncHud();
}

function resetToTitle() {
  clearTrafficAndFuel();
  state.speedKmh = 46;
  state.playerX = -1.3;
  state.playerVx = 0;
  setPhase('ready');
  renderCorridorSelector();
  syncReadyStats();
  syncHud();
  return getState();
}

function getState() {
  const corridor = currentCorridor();
  const rStats = getRendererStats(renderer);
  return {
    phase: state.phase,
    corridor: state.corridorIdx + 1,
    corridorId: corridor.id,
    corridorName: corridor.en,
    endless: state.endless,
    lang: state.lang,
    score: Math.floor(state.score),
    bestScore: saveData.bestScore,
    distance: Math.floor(state.distance),
    targetDistance: state.endless ? 0 : corridor.targetDist,
    fuel: Math.round(state.fuel),
    integrity: Math.round(state.integrity),
    speedKmh: Math.round(state.speedKmh),
    combo: state.combo,
    maxCombo: state.maxCombo,
    nearMisses: state.nearMisses,
    fx: { ...fx },
    recycledInstances: state.activeInstances,
    recycledTotal: state.recycledTotal,
    drawCalls: rStats.calls,
    triangles: rStats.triangles,
  };
}

function getStats() {
  const rStats = getRendererStats(renderer);
  return {
    ...saveData,
    activeInstances: state.activeInstances,
    recycledTotal: state.recycledTotal,
    drawCalls: rStats.calls,
    triangles: rStats.triangles,
    quality: qualityProfile.tier,
  };
}

function bindTouchButton(selector, keyName) {
  const el = document.querySelector(selector);
  if (!el) return;
  const down = (e) => {
    e.preventDefault();
    audio.unlock();
    input[keyName] = true;
    el.classList.add('is-pressed');
  };
  const up = (e) => {
    e.preventDefault();
    input[keyName] = false;
    el.classList.remove('is-pressed');
  };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', up);
}

bindTouchButton('[data-touch="left"]', 'left');
bindTouchButton('[data-touch="right"]', 'right');
bindTouchButton('[data-touch="boost"]', 'boost');
bindTouchButton('[data-touch="brake"]', 'brake');

function syncTouchVisibility() {
  const isTouch =
    (window.GamesParkLandscape && window.GamesParkLandscape.isTouchDevice()) ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
    navigator.maxTouchPoints > 0;
  document.body.classList.toggle('touch-visible', Boolean(isTouch));
}

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (code === 'ArrowLeft' || code === 'KeyA') input.left = true;
  else if (code === 'ArrowRight' || code === 'KeyD') input.right = true;
  else if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
    input.boost = true;
    if (code === 'Space') e.preventDefault();
  } else if (code === 'ArrowDown' || code === 'KeyS') {
    input.brake = true;
  } else if (code === 'KeyP' || code === 'Escape') {
    if (state.phase === 'playing') {
      pauseCorridorLabel.textContent = corridorDisplayName(currentCorridor(), state.lang);
      setPhase('paused');
    } else if (state.phase === 'paused') {
      setPhase('playing');
    }
  } else if (code === 'KeyM') {
    audio.setMuted(!audio.muted);
    syncAudioButton();
    saveData = storage.save({ ...saveData, muted: audio.muted, lastPlayed: Date.now() });
  } else if (code === 'KeyL') {
    setLang(state.lang === 'en' ? 'bn' : 'en');
  } else if (code === 'KeyR' && state.phase !== 'ready') {
    startRun();
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'ArrowLeft' || code === 'KeyA') input.left = false;
  else if (code === 'ArrowRight' || code === 'KeyD') input.right = false;
  else if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') input.boost = false;
  else if (code === 'ArrowDown' || code === 'KeyS') input.brake = false;
});

window.addEventListener('blur', () => {
  input.left = false;
  input.right = false;
  input.boost = false;
  input.brake = false;
});

btnStart.addEventListener('click', () => startRun({ endless: false }));
btnEndless.addEventListener('click', () => startRun({ endless: true }));
btnLang.addEventListener('click', () => setLang(state.lang === 'en' ? 'bn' : 'en'));
btnReadyLang.addEventListener('click', () => setLang(state.lang === 'en' ? 'bn' : 'en'));
btnMute.addEventListener('click', () => {
  audio.unlock();
  audio.setMuted(!audio.muted);
  syncAudioButton();
  saveData = storage.save({ ...saveData, muted: audio.muted, lastPlayed: Date.now() });
});
btnPause.addEventListener('click', () => {
  if (state.phase === 'playing') {
    pauseCorridorLabel.textContent = corridorDisplayName(currentCorridor(), state.lang);
    setPhase('paused');
  }
});
btnRestart.addEventListener('click', () => startRun());
btnResume.addEventListener('click', () => setPhase('playing'));
btnPauseRestart.addEventListener('click', () => startRun());
btnPauseReset.addEventListener('click', () => resetToTitle());
btnEndNext.addEventListener('click', () => startRun({ corridor: state.corridorIdx + 1, endless: false }));
btnEndRestart.addEventListener('click', () => startRun());
btnEndReset.addEventListener('click', () => resetToTitle());

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (state.phase === 'playing') {
      pauseCorridorLabel.textContent = corridorDisplayName(currentCorridor(), state.lang);
      setPhase('paused');
    }
    audio.setPaused(true);
    persistProgress(true);
  } else {
    audio.setPaused(state.phase === 'paused');
  }
});

window.addEventListener('resize', resize);
if (window.GamesParkLandscape) {
  window.GamesParkLandscape.onChange(() => {
    syncTouchVisibility();
    resize();
  });
}

bindWebGLRecovery(
  canvas,
  () => {
    state.contextLost = true;
    if (state.phase === 'playing') setPhase('paused');
  },
  () => {
    state.contextLost = false;
    applyFxVisuals();
    resize();
  }
);

let fpsGovernor = null;
let graphicsBound = false;

function bindGraphicsController() {
  if (graphicsBound || !window.GamesParkGraphics) return;
  graphicsBound = true;
  if (typeof window.GamesParkGraphics.createFpsGovernor === 'function') {
    fpsGovernor = window.GamesParkGraphics.createFpsGovernor({
      thresholdFps: 42,
      windowMs: 2400,
      onStepDown: (prof) => applyQualityProfile(prof),
    });
  }
  if (typeof window.GamesParkGraphics.onChange === 'function') {
    window.GamesParkGraphics.onChange((prof) => applyQualityProfile(prof));
  }
  applyQualityProfile(window.GamesParkGraphics.getProfile());
}

bindGraphicsController();
if (!graphicsBound) {
  document.addEventListener('DOMContentLoaded', bindGraphicsController, { once: true });
  window.addEventListener('load', bindGraphicsController, { once: true });
}

storage.attachLifecycleFlush(() => ({
  ...saveData,
  bestScore: Math.max(saveData.bestScore, Math.floor(state.score)),
  bestDistance: Math.max(saveData.bestDistance, Math.floor(state.distance)),
  bestCombo: Math.max(saveData.bestCombo, state.maxCombo),
  lang: state.lang,
  muted: audio.muted,
  lastPlayed: Date.now(),
}));

function stepSimulation(dt) {
  const corridor = currentCorridor();
  state.elapsed += dt;

  if (state.bannerTimer > 0) {
    state.bannerTimer -= dt;
    if (state.bannerTimer <= 0) stageBanner.hidden = true;
  }
  if (state.toastTimer > 0) {
    state.toastTimer -= dt;
    if (state.toastTimer <= 0) comboToast.hidden = true;
  }

  let speedMps = 13.5;
  let steerTarget = 0;

  if (state.phase === 'playing') {
    const steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    steerTarget = steerInput;
    state.steerSmooth = THREE.MathUtils.lerp(state.steerSmooth, steerTarget, Math.min(1, dt * 11));

    const targetSpeedKmh = input.boost
      ? corridor.maxKmh
      : input.brake
        ? 26
        : corridor.cruiseKmh + (state.endless ? Math.min(24, state.distance * 0.004) : 0);

    const accelRate = input.brake ? 96 : input.boost ? 48 : 28;
    if (state.speedKmh < targetSpeedKmh) {
      state.speedKmh = Math.min(targetSpeedKmh, state.speedKmh + accelRate * dt);
    } else {
      state.speedKmh = Math.max(targetSpeedKmh, state.speedKmh - accelRate * dt);
    }

    speedMps = state.speedKmh / 3.6;

    const lateralForce = steerInput * (9.2 + (state.speedKmh / 120) * 3.8);
    state.playerVx = THREE.MathUtils.lerp(state.playerVx, lateralForce, Math.min(1, dt * 10));
    state.playerX = THREE.MathUtils.clamp(state.playerX + state.playerVx * dt, -ROAD_HALF_W + 0.72, ROAD_HALF_W - 0.72);

    state.distance += speedMps * dt;
    const scoreMult = 1 + state.combo * 0.25 + (input.boost ? 0.45 : 0);
    state.score += speedMps * dt * 2.4 * scoreMult;

    const fuelDrain = (2.9 + (input.boost ? 2.4 : 0) + (state.speedKmh / 120) * 1.1) * dt;
    state.fuel = Math.max(0, state.fuel - fuelDrain);

    if (state.fuel <= 25 && state.fuel > 0) {
      audio.playLowFuelBeep();
    }

    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }

    if (state.invulnTimer > 0) {
      state.invulnTimer = Math.max(0, state.invulnTimer - dt);
    }

    state.spawnTimer -= dt * corridor.spawnRate;
    if (state.spawnTimer <= 0) {
      spawnTrafficWave();
      state.spawnTimer = 0.78 + Math.random() * 0.62;
    }

    state.fuelSpawnTimer -= dt;
    const fuelInterval = state.fuel < 35 ? 3.8 : 6.4;
    if (state.fuelSpawnTimer <= 0) {
      spawnFuelCan();
      state.fuelSpawnTimer = fuelInterval + Math.random() * 2.0;
    }

    if (state.endless && Math.floor(state.distance / 1200) !== Math.floor((state.distance - speedMps * dt) / 1200)) {
      applyCorridorAtmosphere();
      showBanner(corridorDisplayName(currentCorridor(), state.lang), 2.2);
    }

    if (state.fuel <= 0) {
      endRun('fuel');
      return;
    }
    if (!state.endless && state.distance >= corridor.targetDist) {
      endRun('cleared');
      return;
    }

    persistProgress(false);
  } else if (state.phase === 'ready') {
    state.speedKmh = 48;
    speedMps = state.speedKmh / 3.6;
    steerTarget = Math.sin(state.elapsed * 0.75) * 0.35;
    state.steerSmooth = THREE.MathUtils.lerp(state.steerSmooth, steerTarget, Math.min(1, dt * 4));
    state.playerX = Math.sin(state.elapsed * 0.55) * 2.1;
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnTrafficWave();
      state.spawnTimer = 1.65;
    }
  } else {
    speedMps = 0;
  }

  if (state.potholeBump > 0) {
    state.potholeBump = Math.max(0, state.potholeBump - dt * 1.6);
  }

  suspension.update(dt, {
    steer: state.steerSmooth,
    accel: state.phase === 'playing' && input.boost ? 1 : 0,
    brake: state.phase === 'playing' && input.brake ? 1 : 0,
    bump: state.potholeBump,
    enabled: fx.pbr,
  });

  playerRig.root.position.set(state.playerX, 0, 0);
  const blinkHidden = state.invulnTimer > 0 && Math.floor(state.invulnTimer * 14) % 2 === 0;
  playerRig.update(dt, {
    speedMps,
    steer: state.steerSmooth,
    roll: suspension.roll,
    pitch: suspension.pitch,
    heave: suspension.heave,
    braking: state.phase === 'playing' && input.brake,
    boosting: state.phase === 'playing' && input.boost,
    blinkHidden,
  });

  if (state.phase !== 'paused') {
    updateCorridorInstances(dt, speedMps);
    updateDynamicOverlays(dt, speedMps);
    rainSystem.update(dt, state.playerX, -10, speedMps * 0.85);
  }

  const targetCamX = state.playerX * 0.62;
  const targetCamY = 2.68 + suspension.heave * 0.45 + (input.boost && state.phase === 'playing' ? -0.14 : 0);
  const targetCamZ = input.boost && state.phase === 'playing' ? 5.38 : 4.95;
  camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetCamX, Math.min(1, dt * 8));
  camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetCamY, Math.min(1, dt * 8));
  camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetCamZ, Math.min(1, dt * 6));
  camera.lookAt(state.playerX * 0.42, 1.32, -24);
  camera.rotateZ(suspension.roll * 0.16);

  audio.updateEngine({
    speedKmh: state.speedKmh,
    boosting: state.phase === 'playing' && input.boost,
    braking: state.phase === 'playing' && input.brake,
    rainIntensity: fx.grading ? corridor.rainScale : 0.15,
    active: state.phase === 'playing',
  });
}

let lastFrameTime = 0;
let hudTickAccum = 0;

function animate(now) {
  requestAnimationFrame(animate);
  if (state.contextLost) return;

  if (!lastFrameTime) lastFrameTime = now;
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
  lastFrameTime = now;

  if (fpsGovernor && state.phase === 'playing') {
    fpsGovernor.sample(dt);
  }

  stepSimulation(dt);
  renderer.render(scene, camera);

  const speedRatio = Math.max(0, Math.min(1, (state.speedKmh - 42) / 84));
  screenFx.render(dt, {
    motionBlur: fx.grading && state.phase === 'playing' && (input.boost || speedRatio > 0.52),
    windshieldDrops: fx.grading,
    colorGrading: fx.grading,
    gradePreset: 'dhaka-cinema',
    speedRatio,
    speedColor: 'rgba(253,224,138,0.45)',
  });

  hudTickAccum += dt;
  if (hudTickAccum >= 0.08) {
    hudTickAccum = 0;
    syncHud();
  }
}

window.__GA__ = {
  version: 1,
  getState,
  start: (opts) => startRun(opts),
  reset: () => resetToTitle(),
  getStats,
  setFxAll,
  toggleFx,
  setLang,
};

syncTouchVisibility();
syncAudioButton();
applyLanguageUi();
applyFxVisuals();
resize();
setPhase('ready');
syncHud();

void storage.hydrate((recovered) => {
  saveData = recovered;
  state.lang = saveData.lang || state.lang;
  audio.setMuted(saveData.muted);
  syncAudioButton();
  applyLanguageUi();
});

window.__GA_READY__ = true;
requestAnimationFrame(animate);
