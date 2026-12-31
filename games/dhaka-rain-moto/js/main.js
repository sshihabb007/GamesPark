import {
  THREE,
  getQualityProfile,
  createCinemaRenderer,
  bindWebGLRecovery,
  getRendererStats,
  createProceduralPBR,
  createRainSystem,
  createScreenFxOverlay,
  createWheelTextures,
  createFxToggleHud,
  getGlowSpriteTexture,
} from '../../../js/three-cinema.js';
import {
  SplineRoad,
  PoissonDisk2D,
  createPlanarReflector,
  WaterRippleGrid,
  createWaterShaderMaterial,
  applyWindShader,
  createAtmosphericSkyDome,
  createVolumetricCloudLayer,
  createSelectiveBloomPass,
  RallySuspension4W,
  WorldChunkStreamer,
} from '../../../js/three-realism.js';
import {
  createPlayerMotorcycleRig,
  createDhakaTreeGeometries,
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

export const CORRIDORS = [
  {
    id: 'farmgate',
    en: 'Farmgate',
    bn: 'ফার্মগেট',
    targetDist: 1400,
    baseTopKmh: 92,
    maxKmh: 112,
    spawnRate: 0.78,
    oncomingChance: 0.14,
    rainScale: 0.86,
    fogHex: 0x151a2c,
    fogDensity: 0.0085,
    lampHex: 0xffb84d,
    ambientHex: 0x52618e,
    keyHex: 0xffcf88,
    seed: 3101,
    curveAmp: 0.72,
    elevAmp: 0.32,
  },
  {
    id: 'gulistan',
    en: 'Gulistan',
    bn: 'গুলিস্তান',
    targetDist: 1700,
    baseTopKmh: 94,
    maxKmh: 116,
    spawnRate: 0.9,
    oncomingChance: 0.2,
    rainScale: 0.92,
    fogHex: 0x111d2f,
    fogDensity: 0.009,
    lampHex: 0x67e8f9,
    ambientHex: 0x4b6a92,
    keyHex: 0xa4dcff,
    seed: 3207,
    curveAmp: 0.82,
    elevAmp: 0.38,
  },
  {
    id: 'dhanmondi',
    en: 'Dhanmondi',
    bn: 'ধানমন্ডি',
    targetDist: 2000,
    baseTopKmh: 95,
    maxKmh: 120,
    spawnRate: 0.98,
    oncomingChance: 0.22,
    rainScale: 0.96,
    fogHex: 0x102127,
    fogDensity: 0.0092,
    lampHex: 0xfacc15,
    ambientHex: 0x497478,
    keyHex: 0xfde498,
    seed: 3313,
    curveAmp: 0.88,
    elevAmp: 0.35,
  },
  {
    id: 'mirpur10',
    en: 'Mirpur 10',
    bn: 'মিরপুর ১০',
    targetDist: 2300,
    baseTopKmh: 96,
    maxKmh: 124,
    spawnRate: 1.08,
    oncomingChance: 0.28,
    rainScale: 1.0,
    fogHex: 0x13192c,
    fogDensity: 0.0098,
    lampHex: 0xf59e0b,
    ambientHex: 0x545f88,
    keyHex: 0xfdc074,
    seed: 3429,
    curveAmp: 0.94,
    elevAmp: 0.42,
  },
  {
    id: 'old-dhaka',
    en: 'Old Dhaka',
    bn: 'পুরান ঢাকা',
    targetDist: 2600,
    baseTopKmh: 98,
    maxKmh: 128,
    spawnRate: 1.18,
    oncomingChance: 0.24,
    rainScale: 1.0,
    fogHex: 0x1e1426,
    fogDensity: 0.0095,
    lampHex: 0xf97316,
    ambientHex: 0x6a4e70,
    keyHex: 0xffba78,
    seed: 3541,
    curveAmp: 1.0,
    elevAmp: 0.36,
  },
];

const TOTAL_CORRIDORS = CORRIDORS.length;
const LANES = [-3.9, -1.3, 1.3, 3.9];
const ROAD_HALF_W = 5.1;
const ROAD_HALF_CLAMP = 4.38;
const MAX_ACTIVE_TRAFFIC = 6;
const MAX_REVERSE_KMH = -12;

const CHUNK_SLOTS = 7;
const CHUNK_LEN = 64;
const BEHIND_SLOTS = 1;
const ROAD_SEGS_Z = 24;

const BUILDINGS_PER_CHUNK = 8;
const BALCONIES_PER_BUILDING = 3;
const WINDOWS_PER_BUILDING = 6;
const POLES_PER_CHUNK = 6;
const PROPS_PER_CHUNK = 10;
const TEAS_PER_CHUNK = 2;
const SIGNS_PER_CHUNK = 8;
const TREES_PER_CHUNK = 10;
const PUDDLES_PER_CHUNK = 4;
const CABLE_SEGS_PER_PAIR = 4;

const BUILDING_COUNT = CHUNK_SLOTS * BUILDINGS_PER_CHUNK;
const BALCONY_COUNT = BUILDING_COUNT * BALCONIES_PER_BUILDING;
const WINDOW_COUNT = BUILDING_COUNT * WINDOWS_PER_BUILDING;
const POLE_COUNT = CHUNK_SLOTS * POLES_PER_CHUNK;
const PROP_COUNT = CHUNK_SLOTS * PROPS_PER_CHUNK;
const TEA_COUNT = CHUNK_SLOTS * TEAS_PER_CHUNK;
const SIGN_COUNT = CHUNK_SLOTS * SIGNS_PER_CHUNK;
const TREE_COUNT = CHUNK_SLOTS * TREES_PER_CHUNK;
const PUDDLE_COUNT = CHUNK_SLOTS * PUDDLES_PER_CHUNK;
const CABLE_SEGMENTS = CHUNK_SLOTS * (POLES_PER_CHUNK / 2) * CABLE_SEGS_PER_PAIR;
const FUEL_COUNT = 6;
const SPLASH_COUNT = 36;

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

export const FX_LAYERS = [
  { id: 'instancing', en: '1. Dhaka Instancing & Trees', bn: '১. ঢাকা ইনস্ট্যান্সিং ও গাছ', defaultOn: true },
  { id: 'pbr', en: '2. Wet Brick & Asphalt PBR', bn: '২. ভেজা ইট ও রাস্তা PBR', defaultOn: true },
  { id: 'reflections', en: '3. Planar & Water Puddles', bn: '৩. প্ল্যানার ও জলের প্রতিফলন', defaultOn: true },
  { id: 'ikscarf', en: '4. Rider IK & Wind Scarf', bn: '৪. রাইডার IK ও স্কার্ফ', defaultOn: true },
  { id: 'bloom', en: '5. Bangla Sign & Light Bloom', bn: '৫. বাংলা সাইন ও লাইট ব্লুম', defaultOn: true },
  { id: 'volumetric', en: '6. Volumetric Fog & Shafts', bn: '৬. ভলিউমেট্রিক কুয়াশা ও আলো', defaultOn: true },
  { id: 'clouds', en: '7. Monsoon Sky & Clouds', bn: '৭. বর্ষার আকাশ ও মেঘ', defaultOn: true },
  { id: 'raingrade', en: '8. Rain & Cinema Grade', bn: '৮. বৃষ্টি ও সিনেমা গ্রেড', defaultOn: true },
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
    revUnit: 'REV',
    autoGasOn: 'AUTO: ON',
    autoGasOff: 'AUTO-GAS',
    camChase: 'CAM: CHASE',
    camRider: 'CAM: RIDER',
    endlessName: 'Endless Monsoon',
    kicker: '3D WORLD-SPACE MONSOON · 5 DHAKA CORRIDORS + 8 LIVE FX',
    title: 'DHAKA RAIN RIDER',
    sub: 'Launch from standstill down curving rain-drenched Dhaka avenues with live 3D Rider IK & wind scarf. Modulate manual throttle, brake/reverse & boost through rickshaws, CNGs, and twin-beam buses while collecting glowing fuel cans ("তেল")!',
    ctrlGas: 'Manual Throttle',
    ctrlBrake: 'Brake & Reverse',
    ctrlSteer: 'Steer & Lean',
    ctrlBoost: 'Monsoon Boost',
    ctrlCam: 'Auto-Gas · Rider Cam',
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
    touchGas: 'GAS',
    touchBrake: 'BRAKE',
    touchBoost: 'BOOST',
    closePass: (c, pts) => `CLOSE PASS x${c}  +${pts}`,
    fuelPickup: '+28% তেল / FUEL!',
    lowFuel: 'LOW FUEL! GRAB তেল',
    puddleSplash: 'SPLASH!',
    potholeHit: 'POTHOLE JOLT!',
    autoGasToast: (on) => (on ? 'AUTO-GAS: ON' : 'AUTO-GAS: OFF'),
    camToast: (mode) => (mode === 'rider' ? 'RIDER COCKPIT CAM' : 'CHASE CAMERA'),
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
    revUnit: 'রিভার্স',
    autoGasOn: 'অটো: চালু',
    autoGasOff: 'অটো-গ্যাস',
    camChase: 'ক্যাম: চেজ',
    camRider: 'ক্যাম: রাইডার',
    endlessName: 'অন্তহীন বর্ষা রাইড',
    kicker: '৩ডি বর্ষার ঢাকা · ৫টি নাইট করিডোর + ৮টি লাইভ FX',
    title: 'ঢাকা রেইন রাইডার',
    sub: 'বৃষ্টিভেজা বাঁকানো ঢাকার রাস্তায় লাইভ ৩ডি রাইডার IK ও স্কার্ফসহ বাইক চালান। ম্যানুয়াল গ্যাস, ব্রেক/রিভার্স ও বুস্ট নিয়ন্ত্রণ করে রিকশা, সিএনজি ও বাস কাটিয়ে উজ্জ্বল তেলের ক্যান সংগ্রহ করুন!',
    ctrlGas: 'ম্যানুয়াল গ্যাস',
    ctrlBrake: 'ব্রেক ও রিভার্স',
    ctrlSteer: 'স্টিয়ার ও হেলে যাওয়া',
    ctrlBoost: 'বর্ষা বুস্ট',
    ctrlCam: 'অটো-গ্যাস · রাইডার ক্যাম',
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
    touchGas: 'গ্যাস',
    touchBrake: 'ব্রেক',
    touchBoost: 'বুস্ট',
    closePass: (c, pts) => `কাছাকাছি পাস x${c}  +${pts}`,
    fuelPickup: '+২৮% তেল সংগ্রহ!',
    lowFuel: 'তেল কম! ক্যান ধরুন',
    puddleSplash: 'জল ছিটকালো!',
    potholeHit: 'রাস্তার গর্ত!',
    autoGasToast: (on) => (on ? 'অটো-গ্যাস: চালু' : 'অটো-গ্যাস: বন্ধ'),
    camToast: (mode) => (mode === 'rider' ? 'রাইডার ককপিট ক্যামেরা' : 'চেজ ক্যামেরা'),
    propsLabel: (n, dc) => `♻ ${n} প্রপস · ${dc} DC`,
  },
};

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

function mulberry32(seed) {
  let a = (seed >>> 0) || 1;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createCorridorSpline(corridorIdx) {
  const c = CORRIDORS[corridorIdx] || CORRIDORS[0];
  const amp = c.curveAmp;
  const elev = c.elevAmp;
  const p1 = (corridorIdx + 1) * 0.72;
  const p2 = (corridorIdx + 1) * 1.41;

  return new SplineRoad({
    seed: c.seed,
    width: ROAD_HALF_W * 2,
    searchRadius: 44,
    xFn(d) {
      const ramp = smoothstep(20, 96, d);
      return (
        ramp *
        amp *
        (Math.sin(d * 0.0068 + p1) * 16.5 -
          16.5 * Math.sin(p1) +
          Math.sin(d * 0.0145 + p2) * 5.8 -
          5.8 * Math.sin(p2))
      );
    },
    yFn(d) {
      const ramp = smoothstep(22, 104, d);
      return (
        ramp *
        elev *
        (1.65 * (1 - Math.cos(d * 0.0074)) + 0.45 * (1 - Math.cos(d * 0.016)))
      );
    },
  });
}

// =========================================================================
// DOM References
// =========================================================================
const worldEl = document.getElementById('world');
const canvas = document.getElementById('game-canvas');

const btnHub = document.getElementById('btn-hub');
const btnAutoGas = document.getElementById('btn-autogas');
const btnCam = document.getElementById('btn-cam');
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
const hudSpeedChip = document.getElementById('hud-speed-chip');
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
const ctrlGasTxt = document.getElementById('ctrl-gas-txt');
const ctrlBrakeTxt = document.getElementById('ctrl-brake-txt');
const ctrlSteerTxt = document.getElementById('ctrl-steer-txt');
const ctrlBoostTxt = document.getElementById('ctrl-boost-txt');
const ctrlCamTxt = document.getElementById('ctrl-cam-txt');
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

const touchGasLabel = document.getElementById('touch-gas-label');
const touchBrakeLabel = document.getElementById('touch-brake-label');
const touchBoostLabel = document.getElementById('touch-boost-label');

// =========================================================================
// Save Vault & Audio
// =========================================================================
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
    : Math.max(
        0,
        Math.min(
          TOTAL_CORRIDORS,
          Number.isFinite(Number(src.clearedCount)) ? Math.floor(Number(src.clearedCount)) : Math.max(0, stage - 1)
        )
      );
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

// =========================================================================
// Core Three.js Realism Engine Setup
// =========================================================================
const fx = {
  instancing: true,
  pbr: true,
  reflections: true,
  ikscarf: true,
  bloom: true,
  volumetric: true,
  clouds: true,
  raingrade: true,
};

let qualityProfile = getQualityProfile();
const renderer = createCinemaRenderer(canvas, { exposure: 1.16 });
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0f1d);

const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.16, 360);
camera.position.set(-1.3, 2.7, 5.4);

const skyDome = createAtmosphericSkyDome(renderer, 'dhaka-monsoon', { radius: 220 });
scene.add(skyDome.skyMesh);
scene.environment = skyDome.envMap;

const cloudLayer = createVolumetricCloudLayer({
  count: 52,
  minY: 32,
  maxY: 66,
  spread: 210,
  windX: 3.8,
  windZ: 1.9,
  opacity: 0.68,
});
cloudLayer.setPreset('dhaka-monsoon');
scene.add(cloudLayer.group);

const hemiLight = new THREE.HemisphereLight(0x6379a6, 0x241d1c, 1.02);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xffcf88, 1.08);
keyLight.position.set(16, 34, 18);
keyLight.target.position.set(0, 0, 0);
scene.add(keyLight, keyLight.target);

const backFillLight = new THREE.DirectionalLight(0x38bdf8, 0.48);
backFillLight.position.set(-16, 14, -22);
backFillLight.target.position.set(0, 0, 0);
scene.add(backFillLight, backFillLight.target);

const planarReflector = createPlanarReflector(renderer, {
  size: 512,
  resolutionScale: 0.5,
  clipBias: 0.03,
});

const bloomPass = createSelectiveBloomPass(renderer, {
  scale: 0.3,
  strength: 0.54,
  threshold: 0.94,
});

const rippleGrid = new WaterRippleGrid({
  cells: 40,
  spacing: 0.45,
  speed: 2.8,
  damping: 1.4,
});

function enableInstancedWaterShader(mat) {
  if (!mat.vertexShader.includes('USE_INSTANCING')) {
    mat.vertexShader = mat.vertexShader.replace(
      'vec4 wp = modelMatrix * vec4(position, 1.0);',
      'vec4 lp = vec4(position, 1.0);\n#ifdef USE_INSTANCING\n  lp = instanceMatrix * lp;\n#endif\nvec4 wp = modelMatrix * lp;'
    );
  }
  return mat;
}

const asphaltPbr = createProceduralPBR('asphalt-dhaka', 256, 1, 1);
const brickPbr = createProceduralPBR('dhaka-brick', 256, 1, 2);
const metalPbr = createProceduralPBR('metal-weathered', 256, 1, 1);
const wheelTex = createWheelTextures();

function createBanglaSignAtlasTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');
  if (ctx) {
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
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

const signAtlasTex = createBanglaSignAtlasTexture();

// Calibrated Wet Dhaka Asphalt PBR (softened roughness/metalness so distant road speculars NEVER blow out!)
const roadPbrMat = new THREE.MeshStandardMaterial({
  map: asphaltPbr.map,
  normalMap: asphaltPbr.normalMap,
  normalScale: new THREE.Vector2(0.82, 0.82),
  roughnessMap: asphaltPbr.roughnessMap,
  roughness: 0.78,
  metalness: 0.14,
  envMapIntensity: 1.05,
});

const roadFlatMat = new THREE.MeshLambertMaterial({ color: 0x525a68 });

const sidewalkPbrMat = new THREE.MeshStandardMaterial({
  color: 0x454d5b,
  normalMap: brickPbr.normalMap,
  normalScale: new THREE.Vector2(0.42, 0.42),
  roughness: 0.86,
  metalness: 0.08,
  envMapIntensity: 0.48,
});
const sidewalkFlatMat = new THREE.MeshLambertMaterial({ color: 0x4f5664 });

const wetOverlayMat = createWaterShaderMaterial({
  reflectTex: planarReflector.texture,
  reflectMatrix: planarReflector.matrix,
  realPlanar: true,
  puddleShape: false,
  waterColor: 0x0a101d,
  skyHorizonColor: 0x3b2c32,
  skyZenithColor: 0x080c1a,
  distortion: 0.016,
  opacity: 0.32,
  fogColor: CORRIDORS[0].fogHex,
  fogDensity: CORRIDORS[0].fogDensity,
});

const puddleWaterMat = enableInstancedWaterShader(
  createWaterShaderMaterial({
    reflectTex: planarReflector.texture,
    reflectMatrix: planarReflector.matrix,
    realPlanar: true,
    puddleShape: true,
    waterColor: 0x08131f,
    skyHorizonColor: 0x4c3a32,
    skyZenithColor: 0x080d1d,
    distortion: 0.024,
    opacity: 0.88,
    fogColor: CORRIDORS[0].fogHex,
    fogDensity: CORRIDORS[0].fogDensity,
  })
);

const potholeMat = new THREE.MeshStandardMaterial({
  color: 0x0a0d14,
  roughness: 0.34,
  metalness: 0.32,
  transparent: true,
  opacity: 0.88,
  depthWrite: false,
});

// =========================================================================
// Chunked Curving Dhaka Avenue Ribbon Geometries (Zero UV Scrolling!)
// =========================================================================
const buildSampleScratch = {
  x: 0,
  y: 0,
  z: 0,
  tx: 0,
  ty: 0,
  tz: -1,
  rx: 1,
  rz: 0,
  yaw: 0,
  slope: 0,
  curvature: 0,
};

function createRibbonGeometry(segsZ, cols) {
  const rows = segsZ + 1;
  const vertCount = rows * cols;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = new Uint16Array(segsZ * (cols - 1) * 6);
  let ptr = 0;
  for (let r = 0; r < segsZ; r += 1) {
    for (let c = 0; c < cols - 1; c += 1) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices[ptr++] = a;
      indices[ptr++] = b;
      indices[ptr++] = d;
      indices[ptr++] = b;
      indices[ptr++] = e;
      indices[ptr++] = d;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.boundingBox = new THREE.Box3();
  geo.boundingSphere = new THREE.Sphere();
  return geo;
}

function computeRibbonNormalsAndBounds(geo, rows, cols) {
  const posArr = geo.attributes.position.array;
  const normArr = geo.attributes.normal.array;
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;

  for (let r = 0; r < rows; r += 1) {
    const r0 = r > 0 ? r - 1 : 0;
    const r1 = r < rows - 1 ? r + 1 : rows - 1;
    for (let c = 0; c < cols; c += 1) {
      const c0 = c > 0 ? c - 1 : 0;
      const c1 = c < cols - 1 ? c + 1 : cols - 1;

      const iL = (r * cols + c0) * 3;
      const iR = (r * cols + c1) * 3;
      const iB = (r0 * cols + c) * 3;
      const iF = (r1 * cols + c) * 3;

      const ux = posArr[iR] - posArr[iL];
      const uy = posArr[iR + 1] - posArr[iL + 1];
      const uz = posArr[iR + 2] - posArr[iL + 2];

      const vx = posArr[iF] - posArr[iB];
      const vy = posArr[iF + 1] - posArr[iB + 1];
      const vz = posArr[iF + 2] - posArr[iB + 2];

      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      if (ny < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }

      const o = (r * cols + c) * 3;
      normArr[o] = nx / len;
      normArr[o + 1] = ny / len;
      normArr[o + 2] = nz / len;

      const px = posArr[o];
      const py = posArr[o + 1];
      const pz = posArr[o + 2];
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (pz < minZ) minZ = pz;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
      if (pz > maxZ) maxZ = pz;
    }
  }

  geo.attributes.position.needsUpdate = true;
  geo.attributes.normal.needsUpdate = true;
  geo.attributes.uv.needsUpdate = true;
  geo.boundingBox.min.set(minX, minY, minZ);
  geo.boundingBox.max.set(maxX, maxY, maxZ);
  geo.boundingBox.getBoundingSphere(geo.boundingSphere);
}

const ROAD_LAT_TABLE = [-5.6, -2.8, 0.0, 2.8, 5.6];
const OVERLAY_LAT_TABLE = [-5.3, 0.0, 5.3];
const SIDEWALK_LEFT_PROFILE = [
  [-28.0, 0.14],
  [-14.5, 0.2],
  [-9.8, 0.24],
  [-5.75, 0.24],
  [-5.55, -0.04],
];
const SIDEWALK_RIGHT_PROFILE = [
  [5.55, -0.04],
  [5.75, 0.24],
  [9.8, 0.24],
  [14.5, 0.2],
  [28.0, 0.14],
];

// =========================================================================
// Instanced World Props, Bangla Neon Signs, Monsoon Trees & Streetlamps
// =========================================================================
const corridorGroup = new THREE.Group();
scene.add(corridorGroup);

const buildingPbrMat = new THREE.MeshStandardMaterial({
  map: brickPbr.map,
  normalMap: brickPbr.normalMap,
  normalScale: new THREE.Vector2(0.95, 0.95),
  roughnessMap: brickPbr.roughnessMap,
  roughness: 0.8,
  metalness: 0.06,
  envMapIntensity: 0.48,
});
const buildingFlatMat = new THREE.MeshLambertMaterial({ color: 0x6d7582 });
const buildingInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), buildingPbrMat, BUILDING_COUNT);
buildingInst.frustumCulled = false;
corridorGroup.add(buildingInst);

const balconyPbrMat = new THREE.MeshStandardMaterial({ roughness: 0.74, metalness: 0.16, color: 0x8e99a8 });
const balconyFlatMat = new THREE.MeshLambertMaterial({ color: 0x767f8c });
const balconyInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), balconyPbrMat, BALCONY_COUNT);
balconyInst.frustumCulled = false;
corridorGroup.add(balconyInst);

const windowBloomMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
const windowDimMat = new THREE.MeshLambertMaterial({ color: 0x7a8290 });
const windowInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), windowBloomMat, WINDOW_COUNT);
windowInst.frustumCulled = false;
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
poleInst.frustumCulled = false;
corridorGroup.add(poleInst);

const lampHeadMat = new THREE.MeshBasicMaterial({ color: 0xffd28a, toneMapped: false });
const lampHeadDimMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
const lampHeadInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.16, 0.34), lampHeadMat, POLE_COUNT);
lampHeadInst.frustumCulled = false;
corridorGroup.add(lampHeadInst);

const propGeo = mergeColoredGeometries([
  { geo: new THREE.CylinderGeometry(0.16, 0.2, 0.95, 8), pos: [0, 0.48, 0], color: 0xd97706 },
  { geo: new THREE.CylinderGeometry(0.17, 0.17, 0.18, 8), pos: [0, 0.72, 0], color: 0xf8fafc },
]);
const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.15 });
const propFlatMat = new THREE.MeshLambertMaterial({ color: 0x7b8391 });
const propInst = new THREE.InstancedMesh(propGeo, propMat, PROP_COUNT);
propInst.frustumCulled = false;
corridorGroup.add(propInst);

const teaGeos = createTeaStallGeometries();
const teaStructMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.18 });
const teaStructFlatMat = new THREE.MeshLambertMaterial({ color: 0x747c8a });
const teaStructInst = new THREE.InstancedMesh(teaGeos.structGeo, teaStructMat, TEA_COUNT);
const teaGlowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const teaGlowDimMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const teaGlowInst = new THREE.InstancedMesh(teaGeos.glowGeo, teaGlowMat, TEA_COUNT);
teaStructInst.frustumCulled = false;
teaGlowInst.frustumCulled = false;
corridorGroup.add(teaStructInst, teaGlowInst);

// Poisson-Disk Rain-Soaked Dhaka Sidewalk Monsoon Trees + GPU Wind (REQ-04, REQ-13)
const treeGeos = createDhakaTreeGeometries();
const treeTrunkMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.05 });
const treeTrunkFlatMat = new THREE.MeshLambertMaterial({ color: 0x4b3b2f });
const treeFoliageMat = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.74,
  metalness: 0.06,
  flatShading: true,
});
const treeWind = applyWindShader(treeFoliageMat, {
  baseY: 2.0,
  windStrength: 0.34,
  frequency: 1.75,
  dirX: 0.84,
  dirZ: 0.54,
});
const treeFoliageFlatMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const treeTrunkInst = new THREE.InstancedMesh(treeGeos.trunkGeo, treeTrunkMat, TREE_COUNT);
const treeFoliageInst = new THREE.InstancedMesh(treeGeos.foliageGeo, treeFoliageMat, TREE_COUNT);
const treeBlockyInst = new THREE.InstancedMesh(treeGeos.blockyFoliageGeo, treeFoliageFlatMat, TREE_COUNT);
treeBlockyInst.visible = false;
for (const m of [treeTrunkInst, treeFoliageInst, treeBlockyInst]) {
  m.frustumCulled = false;
  corridorGroup.add(m);
}

// Bangla Neon Shop Signboards (8-sign atlas, bloom-ready)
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
    uBoost: { value: 1.38 },
    uFogColor: { value: new THREE.Color(CORRIDORS[0].fogHex) },
    uFogDensity: { value: CORRIDORS[0].fogDensity },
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
        float fogD = vFogDepth * uFogDensity;
        float fogFactor = 1.0 - exp(-fogD * fogD);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.92));
      }
      gl_FragColor = vec4(col, 1.0);
    }
  `,
  toneMapped: false,
});
const signInst = new THREE.InstancedMesh(signGeo, signShaderMat, SIGN_COUNT);
signInst.frustumCulled = false;
corridorGroup.add(signInst);

const signReflGeo = new THREE.PlaneGeometry(3.2, 3.6);
signReflGeo.rotateX(-Math.PI / 2);
signReflGeo.setAttribute('aTile', new THREE.InstancedBufferAttribute(signTileArr.slice(), 2));
const signReflMat = new THREE.ShaderMaterial({
  uniforms: {
    uMap: { value: signAtlasTex },
    uTime: { value: 0 },
    uOpacity: { value: 0.44 },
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
      float distFade = clamp(1.0 - vDepth / 145.0, 0.0, 1.0);
      float shimmer = 0.72 + 0.28 * sin(vLocalUv.y * 62.0 - uTime * 9.0);
      gl_FragColor = vec4(col * 1.05, edgeX * edgeY * distFade * shimmer * uOpacity);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const signReflInst = new THREE.InstancedMesh(signReflGeo, signReflMat, SIGN_COUNT);
signReflInst.frustumCulled = false;
signReflInst.renderOrder = 3;
scene.add(signReflInst);

// Volumetric Fresnel Streetlamp Light Cones
const lampConeGeo = new THREE.ConeGeometry(3.2, 7.6, 14, 1, true);
lampConeGeo.translate(0, -3.8, 0);
const lampConeMat = new THREE.ShaderMaterial({
  uniforms: {
    uColor: { value: new THREE.Color(CORRIDORS[0].lampHex) },
    uOpacity: { value: 0.16 },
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
lampBeamInst.frustumCulled = false;
lampBeamInst.renderOrder = 4;
corridorGroup.add(lampBeamInst);

// Overhead Dhaka Utility Cables
const cablePositions = new Float32Array(CABLE_SEGMENTS * 6);
const cableGeo = new THREE.BufferGeometry();
cableGeo.setAttribute('position', new THREE.BufferAttribute(cablePositions, 3));
const cableMat = new THREE.LineBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.72 });
const cablesMesh = new THREE.LineSegments(cableGeo, cableMat);
cablesMesh.frustumCulled = false;
corridorGroup.add(cablesMesh);

// Flooded Puddles (Water Shader + Planar Reflections) & Potholes
const puddleGeo = new THREE.PlaneGeometry(2.6, 3.2);
puddleGeo.rotateX(-Math.PI / 2);
const puddleInst = new THREE.InstancedMesh(puddleGeo, puddleWaterMat, PUDDLE_COUNT);
puddleInst.frustumCulled = false;
puddleInst.renderOrder = 3;
scene.add(puddleInst);

const potholeGeo = new THREE.CircleGeometry(0.95, 14);
potholeGeo.rotateX(-Math.PI / 2);
const potholeInst = new THREE.InstancedMesh(potholeGeo, potholeMat, PUDDLE_COUNT);
potholeInst.frustumCulled = false;
potholeInst.renderOrder = 2;
scene.add(potholeInst);

// Dynamic Halos, Wet Road Streaks, Fuel Cans, Traffic Shadows & Tire Splashes
const MAX_HALOS = POLE_COUNT + FUEL_COUNT + MAX_ACTIVE_TRAFFIC * 2 + 16;
const haloGeo = new THREE.PlaneGeometry(1, 1);
const haloMat = new THREE.MeshBasicMaterial({
  map: getGlowSpriteTexture(),
  transparent: true,
  opacity: 0.76,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const haloInst = new THREE.InstancedMesh(haloGeo, haloMat, MAX_HALOS);
haloInst.frustumCulled = false;
haloInst.renderOrder = 6;
scene.add(haloInst);

const MAX_STREAKS = POLE_COUNT + MAX_ACTIVE_TRAFFIC * 2;
const streakGeo = new THREE.PlaneGeometry(1, 1);
streakGeo.rotateX(-Math.PI / 2);
const streakMat = new THREE.MeshBasicMaterial({
  map: getGlowSpriteTexture(),
  transparent: true,
  opacity: 0.36,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const roadStreakInst = new THREE.InstancedMesh(streakGeo, streakMat, MAX_STREAKS);
roadStreakInst.frustumCulled = false;
roadStreakInst.renderOrder = 3;
scene.add(roadStreakInst);

const fuelGeo = createFuelCanGeometry();
const fuelMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const fuelInst = new THREE.InstancedMesh(fuelGeo, fuelMat, FUEL_COUNT);
fuelInst.frustumCulled = false;
scene.add(fuelInst);

const shadowGeo = new THREE.PlaneGeometry(1, 1);
shadowGeo.rotateX(-Math.PI / 2);
const shadowTexCanvas = document.createElement('canvas');
shadowTexCanvas.width = 64;
shadowTexCanvas.height = 64;
const stx = shadowTexCanvas.getContext('2d');
if (stx) {
  const sg = stx.createRadialGradient(32, 32, 6, 32, 32, 31);
  sg.addColorStop(0, 'rgba(0,0,0,0.9)');
  sg.addColorStop(0.65, 'rgba(0,0,0,0.52)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  stx.fillStyle = sg;
  stx.fillRect(0, 0, 64, 64);
}
const trafficShadowMat = new THREE.MeshBasicMaterial({
  map: new THREE.CanvasTexture(shadowTexCanvas),
  transparent: true,
  opacity: 0.85,
  depthWrite: false,
});
const trafficShadowInst = new THREE.InstancedMesh(shadowGeo, trafficShadowMat, MAX_ACTIVE_TRAFFIC);
trafficShadowInst.frustumCulled = false;
trafficShadowInst.renderOrder = 1;
scene.add(trafficShadowInst);

const splashGeo = new THREE.BoxGeometry(0.11, 0.11, 0.24);
const splashMat = new THREE.MeshBasicMaterial({ color: 0xbbe8ff, transparent: true, opacity: 0.78 });
const splashInst = new THREE.InstancedMesh(splashGeo, splashMat, SPLASH_COUNT);
splashInst.frustumCulled = false;
scene.add(splashInst);

// =========================================================================
// Chunk Streamer & World-Space Dhaka Corridor Generation
// =========================================================================
let activeCorridorIdx = Math.max(0, Math.min(TOTAL_CORRIDORS - 1, saveData.currentStage - 1));
let splineRoad = createCorridorSpline(activeCorridorIdx);

const roadMeshes = [];
const sidewalkMeshes = [];
const wetOverlayMeshes = [];
const propDummy = new THREE.Object3D();
const propEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const tmpColor = new THREE.Color();
const hiddenMat = new THREE.Matrix4().makeScale(0.0001, 0.0001, 0.0001);
const chunkRoadScratch = {
  x: 0,
  y: 0,
  z: 0,
  tx: 0,
  ty: 0,
  tz: -1,
  rx: 1,
  rz: 0,
  yaw: 0,
  slope: 0,
  curvature: 0,
};

function updateChunkRibbons(slot, startDist) {
  const rows = ROAD_SEGS_Z + 1;
  const rPos = slot.roadGeo.attributes.position.array;
  const rUv = slot.roadGeo.attributes.uv.array;
  const oPos = slot.wetOverlayGeo.attributes.position.array;
  const oUv = slot.wetOverlayGeo.attributes.uv.array;
  const slPos = slot.sidewalkLeftGeo.attributes.position.array;
  const slUv = slot.sidewalkLeftGeo.attributes.uv.array;
  const srPos = slot.sidewalkRightGeo.attributes.position.array;
  const srUv = slot.sidewalkRightGeo.attributes.uv.array;

  for (let r = 0; r < rows; r += 1) {
    const dist = startDist + (r / ROAD_SEGS_Z) * CHUNK_LEN;
    splineRoad.sampleAt(dist, buildSampleScratch);
    const cx = buildSampleScratch.x;
    const cy = buildSampleScratch.y;
    const cz = buildSampleScratch.z;
    const rx = buildSampleScratch.rx;
    const rz = buildSampleScratch.rz;
    const vWorld = dist / 14.0;

    for (let c = 0; c < ROAD_LAT_TABLE.length; c += 1) {
      const lat = ROAD_LAT_TABLE[c];
      const idx = r * ROAD_LAT_TABLE.length + c;
      const p3 = idx * 3;
      const u2 = idx * 2;
      rPos[p3] = cx + rx * lat;
      rPos[p3 + 1] = cy;
      rPos[p3 + 2] = cz + rz * lat;
      rUv[u2] = clamp(0.5 + lat / 11.2, 0.005, 0.995);
      rUv[u2 + 1] = vWorld;
    }

    for (let c = 0; c < OVERLAY_LAT_TABLE.length; c += 1) {
      const lat = OVERLAY_LAT_TABLE[c];
      const idx = r * OVERLAY_LAT_TABLE.length + c;
      const p3 = idx * 3;
      const u2 = idx * 2;
      oPos[p3] = cx + rx * lat;
      oPos[p3 + 1] = cy + 0.024;
      oPos[p3 + 2] = cz + rz * lat;
      oUv[u2] = c / (OVERLAY_LAT_TABLE.length - 1);
      oUv[u2 + 1] = vWorld;
    }

    for (let c = 0; c < SIDEWALK_LEFT_PROFILE.length; c += 1) {
      const latL = SIDEWALK_LEFT_PROFILE[c][0];
      const dyL = SIDEWALK_LEFT_PROFILE[c][1];
      const idx = r * SIDEWALK_LEFT_PROFILE.length + c;
      const p3 = idx * 3;
      const u2 = idx * 2;
      slPos[p3] = cx + rx * latL;
      slPos[p3 + 1] = cy + dyL;
      slPos[p3 + 2] = cz + rz * latL;
      slUv[u2] = c / (SIDEWALK_LEFT_PROFILE.length - 1);
      slUv[u2 + 1] = vWorld;

      const latR = SIDEWALK_RIGHT_PROFILE[c][0];
      const dyR = SIDEWALK_RIGHT_PROFILE[c][1];
      srPos[p3] = cx + rx * latR;
      srPos[p3 + 1] = cy + dyR;
      srPos[p3 + 2] = cz + rz * latR;
      srUv[u2] = c / (SIDEWALK_RIGHT_PROFILE.length - 1);
      srUv[u2 + 1] = vWorld;
    }
  }

  computeRibbonNormalsAndBounds(slot.roadGeo, rows, ROAD_LAT_TABLE.length);
  computeRibbonNormalsAndBounds(slot.wetOverlayGeo, rows, OVERLAY_LAT_TABLE.length);
  computeRibbonNormalsAndBounds(slot.sidewalkLeftGeo, rows, SIDEWALK_LEFT_PROFILE.length);
  computeRibbonNormalsAndBounds(slot.sidewalkRightGeo, rows, SIDEWALK_RIGHT_PROFILE.length);
}

const WIN_PALETTE = [0xffd166, 0xfef08a, 0x7dd3fc, 0xfb923c, 0xa7f3d0];

function buildDhakaChunk(slot, chunkIndex, startDist, endDist) {
  updateChunkRibbons(slot, startDist);
  const si = slot.slotIndex;
  const baseSeed = ((chunkIndex + 10000) * 2654435761) >>> 0;
  const rand = mulberry32(baseSeed ^ (activeCorridorIdx * 0x9e3779b1));

  slot.poles.length = 0;
  slot.puddles.length = 0;

  // 1. Weathered Dhaka Brick Shophouses + Balconies + Lit Windows
  const bBase = si * BUILDINGS_PER_CHUNK;
  const bPairs = BUILDINGS_PER_CHUNK / 2;
  for (let i = 0; i < BUILDINGS_PER_CHUNK; i += 1) {
    const pairIdx = Math.floor(i / 2);
    const side = i % 2 === 0 ? -1 : 1;
    const d = startDist + (pairIdx + 0.5) * (CHUNK_LEN / bPairs);
    splineRoad.sampleAt(d, chunkRoadScratch);

    const w = 4.6 + rand() * 2.4;
    const h = 7.6 + rand() * 10.8;
    const depth = (CHUNK_LEN / bPairs) * 0.86;
    const lat = side * (9.6 + w * 0.5 + rand() * 0.55);
    const bx = chunkRoadScratch.x + chunkRoadScratch.rx * lat;
    const bz = chunkRoadScratch.z + chunkRoadScratch.rz * lat;
    const by = chunkRoadScratch.y;
    const yaw = chunkRoadScratch.yaw;

    const bIdx = bBase + i;
    propDummy.position.set(bx, by + h * 0.5, bz);
    propEuler.set(0, yaw, 0, 'YXZ');
    propDummy.quaternion.setFromEuler(propEuler);
    propDummy.scale.set(w, h, depth);
    propDummy.updateMatrix();
    buildingInst.setMatrixAt(bIdx, propDummy.matrix);
    const shade = 0.72 + rand() * 0.34;
    tmpColor.setRGB(shade, shade * 0.92, shade * 0.88);
    buildingInst.setColorAt(bIdx, tmpColor);

    const faceLat = lat - side * (w * 0.5 + 0.08);
    const fxPos = chunkRoadScratch.x + chunkRoadScratch.rx * faceLat;
    const fzPos = chunkRoadScratch.z + chunkRoadScratch.rz * faceLat;

    for (let f = 0; f < BALCONIES_PER_BUILDING; f += 1) {
      const balIdx = bIdx * BALCONIES_PER_BUILDING + f;
      const bLat = faceLat - side * 0.32;
      propDummy.position.set(
        chunkRoadScratch.x + chunkRoadScratch.rx * bLat,
        by + 3.1 + f * 2.55,
        chunkRoadScratch.z + chunkRoadScratch.rz * bLat
      );
      propEuler.set(0, yaw, 0, 'YXZ');
      propDummy.quaternion.setFromEuler(propEuler);
      propDummy.scale.set(0.76, 0.24, depth * 0.72);
      propDummy.updateMatrix();
      balconyInst.setMatrixAt(balIdx, propDummy.matrix);
    }

    for (let wi = 0; wi < WINDOWS_PER_BUILDING; wi += 1) {
      const winIdx = bIdx * WINDOWS_PER_BUILDING + wi;
      const floor = Math.floor(wi / 2);
      const colOff = wi % 2 === 0 ? -1.45 : 1.45;
      propDummy.position.set(
        fxPos + chunkRoadScratch.tx * colOff,
        by + 3.85 + floor * 2.55,
        fzPos + chunkRoadScratch.tz * colOff
      );
      propEuler.set(0, yaw + (side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5), 0, 'YXZ');
      propDummy.quaternion.setFromEuler(propEuler);
      propDummy.scale.set(1.25, 0.92, 1);
      propDummy.updateMatrix();
      windowInst.setMatrixAt(winIdx, propDummy.matrix);
      const lit = rand() > 0.26;
      tmpColor.setHex(lit ? WIN_PALETTE[Math.floor(rand() * WIN_PALETTE.length)] : 0x182032);
      windowInst.setColorAt(winIdx, tmpColor);
    }
  }

  // 2. Streetlamp Poles, Heads, Volumetric Cones & Overhead Dhaka Utility Cables
  const pBase = si * POLES_PER_CHUNK;
  const pPairs = POLES_PER_CHUNK / 2;
  const cArr = cableGeo.attributes.position.array;
  const cableSlotBase = si * pPairs * CABLE_SEGS_PER_PAIR;

  for (let p = 0; p < pPairs; p += 1) {
    const d = startDist + (p + 0.5) * (CHUNK_LEN / pPairs);
    splineRoad.sampleAt(d, chunkRoadScratch);
    const leftX = chunkRoadScratch.x - chunkRoadScratch.rx * 6.35;
    const leftZ = chunkRoadScratch.z - chunkRoadScratch.rz * 6.35;
    const rightX = chunkRoadScratch.x + chunkRoadScratch.rx * 6.35;
    const rightZ = chunkRoadScratch.z + chunkRoadScratch.rz * 6.35;
    const py = chunkRoadScratch.y;
    const yaw = chunkRoadScratch.yaw;

    for (let s = 0; s < 2; s += 1) {
      const side = s === 0 ? -1 : 1;
      const pIdx = pBase + p * 2 + s;
      const px = side < 0 ? leftX : rightX;
      const pz = side < 0 ? leftZ : rightZ;

      propDummy.position.set(px, py, pz);
      propEuler.set(0, yaw + (side < 0 ? 0 : Math.PI), 0, 'YXZ');
      propDummy.quaternion.setFromEuler(propEuler);
      propDummy.scale.set(1, 1, 1);
      propDummy.updateMatrix();
      poleInst.setMatrixAt(pIdx, propDummy.matrix);

      const lampLat = side * (6.35 - 1.96);
      const lx = chunkRoadScratch.x + chunkRoadScratch.rx * lampLat;
      const lz = chunkRoadScratch.z + chunkRoadScratch.rz * lampLat;
      const ly = py + 7.22;

      propDummy.position.set(lx, ly, lz);
      propEuler.set(0, yaw, 0, 'YXZ');
      propDummy.quaternion.setFromEuler(propEuler);
      propDummy.scale.set(1, 1, 1);
      propDummy.updateMatrix();
      lampHeadInst.setMatrixAt(pIdx, propDummy.matrix);
      lampBeamInst.setMatrixAt(pIdx, propDummy.matrix);

      slot.poles.push({
        lampX: lx,
        lampY: ly,
        lampZ: lz,
        groundX: chunkRoadScratch.x + chunkRoadScratch.rx * (lampLat * 0.72),
        groundY: py + 0.036,
        groundZ: chunkRoadScratch.z + chunkRoadScratch.rz * (lampLat * 0.72),
        yaw,
        pitch: Math.atan(chunkRoadScratch.slope),
      });
    }

    // Sagging utility cables crossing overhead between left and right poles
    const cableBase = cableSlotBase + p * CABLE_SEGS_PER_PAIR;
    for (let seg = 0; seg < CABLE_SEGS_PER_PAIR; seg += 1) {
      const t0 = seg / CABLE_SEGS_PER_PAIR;
      const t1 = (seg + 1) / CABLE_SEGS_PER_PAIR;
      const lat0 = -6.0 + t0 * 12.0;
      const lat1 = -6.0 + t1 * 12.0;
      const sag0 = Math.sin(t0 * Math.PI) * 0.72;
      const sag1 = Math.sin(t1 * Math.PI) * 0.72;
      const o = (cableBase + seg) * 6;
      cArr[o] = chunkRoadScratch.x + chunkRoadScratch.rx * lat0;
      cArr[o + 1] = py + 6.05 - sag0;
      cArr[o + 2] = chunkRoadScratch.z + chunkRoadScratch.rz * lat0;
      cArr[o + 3] = chunkRoadScratch.x + chunkRoadScratch.rx * lat1;
      cArr[o + 4] = py + 6.05 - sag1;
      cArr[o + 5] = chunkRoadScratch.z + chunkRoadScratch.rz * lat1;
    }
  }

  // 3. Roadside Bollards/Props
  const prBase = si * PROPS_PER_CHUNK;
  for (let i = 0; i < PROPS_PER_CHUNK; i += 1) {
    const pairIdx = Math.floor(i / 2);
    const side = i % 2 === 0 ? -1 : 1;
    const d = startDist + (pairIdx + 0.4) * (CHUNK_LEN / (PROPS_PER_CHUNK / 2));
    splineRoad.sampleAt(d, chunkRoadScratch);
    const lat = side * 5.82;
    propDummy.position.set(
      chunkRoadScratch.x + chunkRoadScratch.rx * lat,
      chunkRoadScratch.y + 0.24,
      chunkRoadScratch.z + chunkRoadScratch.rz * lat
    );
    propEuler.set(0, chunkRoadScratch.yaw, 0, 'YXZ');
    propDummy.quaternion.setFromEuler(propEuler);
    propDummy.scale.set(1, 1, 1);
    propDummy.updateMatrix();
    propInst.setMatrixAt(prBase + i, propDummy.matrix);
  }

  // 4. Roadside Illuminated Dhaka Tea Stalls
  const teaBase = si * TEAS_PER_CHUNK;
  for (let i = 0; i < TEAS_PER_CHUNK; i += 1) {
    const side = (chunkIndex + i) % 2 === 0 ? -1 : 1;
    const d = startDist + (i + 0.42) * (CHUNK_LEN / TEAS_PER_CHUNK);
    splineRoad.sampleAt(d, chunkRoadScratch);
    const lat = side * 7.65;
    propDummy.position.set(
      chunkRoadScratch.x + chunkRoadScratch.rx * lat,
      chunkRoadScratch.y + 0.24,
      chunkRoadScratch.z + chunkRoadScratch.rz * lat
    );
    propEuler.set(0, chunkRoadScratch.yaw + (side < 0 ? -Math.PI * 0.5 : Math.PI * 0.5), 0, 'YXZ');
    propDummy.quaternion.setFromEuler(propEuler);
    propDummy.scale.set(1, 1, 1);
    propDummy.updateMatrix();
    teaStructInst.setMatrixAt(teaBase + i, propDummy.matrix);
    teaGlowInst.setMatrixAt(teaBase + i, propDummy.matrix);
  }

  // 5. Glowing Bangla Neon Shop Signboards + Wet Road Shimmer Reflections
  const signBase = si * SIGNS_PER_CHUNK;
  for (let i = 0; i < SIGNS_PER_CHUNK; i += 1) {
    const pairIdx = Math.floor(i / 2);
    const side = i % 2 === 0 ? -1 : 1;
    const d = startDist + (pairIdx + 0.35 + rand() * 0.3) * (CHUNK_LEN / (SIGNS_PER_CHUNK / 2));
    splineRoad.sampleAt(d, chunkRoadScratch);
    const lat = side * 8.15;
    const sy = chunkRoadScratch.y + 2.95 + (i % 3) * 0.72;
    propDummy.position.set(
      chunkRoadScratch.x + chunkRoadScratch.rx * lat,
      sy,
      chunkRoadScratch.z + chunkRoadScratch.rz * lat
    );
    propEuler.set(0, chunkRoadScratch.yaw + (side < 0 ? 0.34 : -0.34), 0, 'YXZ');
    propDummy.quaternion.setFromEuler(propEuler);
    propDummy.scale.set(1, 1, 1);
    propDummy.updateMatrix();
    signInst.setMatrixAt(signBase + i, propDummy.matrix);

    const reflLat = side * 4.25;
    propDummy.position.set(
      chunkRoadScratch.x + chunkRoadScratch.rx * reflLat,
      chunkRoadScratch.y + 0.032,
      chunkRoadScratch.z + chunkRoadScratch.rz * reflLat
    );
    propEuler.set(Math.atan(chunkRoadScratch.slope), chunkRoadScratch.yaw, 0, 'YXZ');
    propDummy.quaternion.setFromEuler(propEuler);
    propDummy.scale.set(1, 1, 1);
    propDummy.updateMatrix();
    signReflInst.setMatrixAt(signBase + i, propDummy.matrix);
  }

  // 6. Poisson-Disk Sidewalk Monsoon Banyan/Palm Trees (REQ-04, REQ-13)
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let k = 0; k <= 4; k += 1) {
    splineRoad.sampleAt(startDist + (k / 4) * CHUNK_LEN, chunkRoadScratch);
    if (chunkRoadScratch.x < minX) minX = chunkRoadScratch.x;
    if (chunkRoadScratch.x > maxX) maxX = chunkRoadScratch.x;
    if (chunkRoadScratch.z < minZ) minZ = chunkRoadScratch.z;
    if (chunkRoadScratch.z > maxZ) maxZ = chunkRoadScratch.z;
  }

  const treePts = PoissonDisk2D.sample({
    minX: minX - 18,
    maxX: maxX + 18,
    minZ: minZ - 10,
    maxZ: maxZ + 10,
    minDist: 7.4,
    seed: (baseSeed ^ 0x61b2a9) >>> 0,
    maxPoints: TREES_PER_CHUNK,
    filterFn: (wx, wz) => {
      splineRoad.nearestSample(wx, wz, startDist + CHUNK_LEN * 0.5, chunkRoadScratch);
      if (chunkRoadScratch.dist < startDist || chunkRoadScratch.dist >= endDist) return false;
      const absLat = Math.abs(chunkRoadScratch.lateral);
      return absLat >= 6.45 && absLat <= 9.25;
    },
  });

  const treeBase = si * TREES_PER_CHUNK;
  for (let i = 0; i < TREES_PER_CHUNK; i += 1) {
    if (i < treePts.length) {
      const pt = treePts[i];
      splineRoad.nearestSample(pt.x, pt.z, startDist + CHUNK_LEN * 0.5, chunkRoadScratch);
      const scl = 0.72 + rand() * 0.44;
      propDummy.position.set(pt.x, chunkRoadScratch.y + 0.22, pt.z);
      propEuler.set(0, rand() * Math.PI * 2, 0, 'YXZ');
      propDummy.quaternion.setFromEuler(propEuler);
      propDummy.scale.set(scl, scl, scl);
      propDummy.updateMatrix();
      treeTrunkInst.setMatrixAt(treeBase + i, propDummy.matrix);
      treeFoliageInst.setMatrixAt(treeBase + i, propDummy.matrix);
      treeBlockyInst.setMatrixAt(treeBase + i, propDummy.matrix);
    } else {
      treeTrunkInst.setMatrixAt(treeBase + i, hiddenMat);
      treeFoliageInst.setMatrixAt(treeBase + i, hiddenMat);
      treeBlockyInst.setMatrixAt(treeBase + i, hiddenMat);
    }
  }

  // 7. Flooded Dhaka Monsoon Puddles & Potholes
  const pudBase = si * PUDDLES_PER_CHUNK;
  for (let i = 0; i < PUDDLES_PER_CHUNK; i += 1) {
    const isPothole = (chunkIndex + i) % 3 === 0 && startDist > 12;
    const d = startDist + 6 + (i + 0.25 + rand() * 0.5) * ((CHUNK_LEN - 12) / PUDDLES_PER_CHUNK);
    splineRoad.sampleAt(d, chunkRoadScratch);
    const lane = Math.floor(rand() * 4);
    const lat = LANES[lane] + (rand() - 0.5) * 0.55;
    const px = chunkRoadScratch.x + chunkRoadScratch.rx * lat;
    const py = chunkRoadScratch.y;
    const pz = chunkRoadScratch.z + chunkRoadScratch.rz * lat;
    const radius = isPothole ? 0.84 : 1.35 + rand() * 0.55;

    propDummy.position.set(px, py + 0.03, pz);
    propEuler.set(Math.atan(chunkRoadScratch.slope), chunkRoadScratch.yaw, 0, 'YXZ');
    propDummy.quaternion.setFromEuler(propEuler);
    propDummy.scale.set(radius, 1, radius * 1.45);
    propDummy.updateMatrix();

    if (isPothole) {
      potholeInst.setMatrixAt(pudBase + i, propDummy.matrix);
      puddleInst.setMatrixAt(pudBase + i, hiddenMat);
    } else {
      puddleInst.setMatrixAt(pudBase + i, propDummy.matrix);
      potholeInst.setMatrixAt(pudBase + i, hiddenMat);
    }

    slot.puddles.push({
      roadDist: d,
      lateral: lat,
      x: px,
      y: py,
      z: pz,
      radius,
      isPothole,
      triggered: false,
    });
  }

  buildingInst.instanceMatrix.needsUpdate = true;
  if (buildingInst.instanceColor) buildingInst.instanceColor.needsUpdate = true;
  balconyInst.instanceMatrix.needsUpdate = true;
  windowInst.instanceMatrix.needsUpdate = true;
  if (windowInst.instanceColor) windowInst.instanceColor.needsUpdate = true;
  poleInst.instanceMatrix.needsUpdate = true;
  lampHeadInst.instanceMatrix.needsUpdate = true;
  lampBeamInst.instanceMatrix.needsUpdate = true;
  propInst.instanceMatrix.needsUpdate = true;
  teaStructInst.instanceMatrix.needsUpdate = true;
  teaGlowInst.instanceMatrix.needsUpdate = true;
  signInst.instanceMatrix.needsUpdate = true;
  signReflInst.instanceMatrix.needsUpdate = true;
  treeTrunkInst.instanceMatrix.needsUpdate = true;
  treeFoliageInst.instanceMatrix.needsUpdate = true;
  treeBlockyInst.instanceMatrix.needsUpdate = true;
  puddleInst.instanceMatrix.needsUpdate = true;
  potholeInst.instanceMatrix.needsUpdate = true;
  cableGeo.attributes.position.needsUpdate = true;

  G.recycledTotal += BUILDINGS_PER_CHUNK + POLES_PER_CHUNK + SIGNS_PER_CHUNK + TREES_PER_CHUNK;
}

const chunkStreamer = new WorldChunkStreamer({
  slotCount: CHUNK_SLOTS,
  chunkLen: CHUNK_LEN,
  behindSlots: BEHIND_SLOTS,
  createSlot: (slotIndex) => {
    const roadGeo = createRibbonGeometry(ROAD_SEGS_Z, ROAD_LAT_TABLE.length);
    const wetOverlayGeo = createRibbonGeometry(ROAD_SEGS_Z, OVERLAY_LAT_TABLE.length);
    const sidewalkLeftGeo = createRibbonGeometry(ROAD_SEGS_Z, SIDEWALK_LEFT_PROFILE.length);
    const sidewalkRightGeo = createRibbonGeometry(ROAD_SEGS_Z, SIDEWALK_RIGHT_PROFILE.length);

    const roadMesh = new THREE.Mesh(roadGeo, roadPbrMat);
    const wetOverlayMesh = new THREE.Mesh(wetOverlayGeo, wetOverlayMat);
    wetOverlayMesh.renderOrder = 2;
    const sidewalkLeftMesh = new THREE.Mesh(sidewalkLeftGeo, sidewalkPbrMat);
    const sidewalkRightMesh = new THREE.Mesh(sidewalkRightGeo, sidewalkPbrMat);

    scene.add(roadMesh, wetOverlayMesh, sidewalkLeftMesh, sidewalkRightMesh);
    roadMeshes.push(roadMesh);
    sidewalkMeshes.push(sidewalkLeftMesh, sidewalkRightMesh);
    wetOverlayMeshes.push(wetOverlayMesh);

    return {
      slotIndex,
      chunkIndex: -1,
      startDist: 0,
      endDist: 0,
      roadGeo,
      wetOverlayGeo,
      sidewalkLeftGeo,
      sidewalkRightGeo,
      roadMesh,
      wetOverlayMesh,
      sidewalkLeftMesh,
      sidewalkRightMesh,
      poles: [],
      puddles: [],
    };
  },
  buildChunk: buildDhakaChunk,
});

// =========================================================================
// Player Motorcycle Rig (2-Bone IK + Verlet Scarf), Traffic, Rain & Suspension
// =========================================================================
const playerRig = createPlayerMotorcycleRig({ metalPbr, wheelTex });
scene.add(playerRig.root);

const trafficAssets = createTrafficAssets({ metalPbr });
const trafficPool = [];
const rickshawColors = [0xdc2626, 0xdb2777, 0x059669];
for (let i = 0; i < 3; i += 1) {
  const v = trafficAssets.buildRickshaw(rickshawColors[i]);
  v.group.visible = false;
  scene.add(v.group);
  trafficPool.push({
    ...v,
    active: false,
    lane: 0,
    roadDist: -999,
    lateral: 0,
    x: 0,
    y: 0,
    z: -999,
    yaw: 0,
    pitch: 0,
    speedMps: 0,
    oncoming: false,
    passed: false,
    horned: false,
    bobPhase: i * 2.1,
  });
}
for (let i = 0; i < 3; i += 1) {
  const v = trafficAssets.buildCng();
  v.group.visible = false;
  scene.add(v.group);
  trafficPool.push({
    ...v,
    active: false,
    lane: 1,
    roadDist: -999,
    lateral: 0,
    x: 0,
    y: 0,
    z: -999,
    yaw: 0,
    pitch: 0,
    speedMps: 0,
    oncoming: false,
    passed: false,
    horned: false,
    bobPhase: i * 1.4,
  });
}
for (let i = 0; i < 3; i += 1) {
  const v = trafficAssets.buildBus(i);
  v.group.visible = false;
  scene.add(v.group);
  trafficPool.push({
    ...v,
    active: false,
    lane: 2,
    roadDist: -999,
    lateral: 0,
    x: 0,
    y: 0,
    z: -999,
    yaw: 0,
    pitch: 0,
    speedMps: 0,
    oncoming: false,
    passed: false,
    horned: false,
    bobPhase: i * 0.9,
  });
}

const fuelsData = Array.from({ length: FUEL_COUNT }, (_, i) => ({
  active: false,
  lane: i % 4,
  roadDist: -999,
  lateral: LANES[i % 4],
  x: 0,
  y: 0,
  z: -999,
  phase: i * 1.1,
}));

const splashes = Array.from({ length: SPLASH_COUNT }, () => ({
  active: false,
  x: 0,
  y: -10,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  floorY: 0,
  life: 0,
}));

const rainSystem = createRainSystem(720, { w: 46, h: 24, d: 72 });
scene.add(rainSystem.mesh);

const screenFx = createScreenFxOverlay(worldEl, { dropletCount: 34 });

const suspension = new RallySuspension4W({
  wheelOffsets: [
    [-0.26, -0.78],
    [0.26, -0.78],
    [-0.26, 0.72],
    [0.26, 0.72],
  ],
  mass: 245,
  wheelMass: 12,
  wheelRadius: 0.34,
  restLength: 0.34,
  springStiffness: 9200,
  damping: 1180,
  tireStiffness: 42000,
  tireDamping: 420,
  maxTravel: 0.085,
  maxPitch: 0.11,
  maxRoll: 0.14,
  brakeDiveGain: 0.1,
  accelSquatGain: 0.065,
  cornerRollGain: 0.08,
});

const planarHideList = [
  ...wetOverlayMeshes,
  puddleInst,
  potholeInst,
  signReflInst,
  roadStreakInst,
  lampBeamInst,
  rainSystem.mesh,
  splashInst,
];

// =========================================================================
// Game State & Input State
// =========================================================================
const G = {
  phase: 'ready',
  corridorIdx: activeCorridorIdx,
  endless: false,
  lang: saveData.lang || 'en',
  score: 0,
  roadDist: 0,
  maxRoadDist: 0,
  lateral: -1.3,
  lateralVel: 0,
  motoPos: new THREE.Vector3(-1.3, 0, 0),
  motoYaw: 0,
  roadPitch: 0,
  bankRoll: 0,
  fuel: 100,
  integrity: 100,
  speedKmh: 0,
  steerSmooth: 0,
  braking: false,
  reversing: false,
  boosting: false,
  reverseHoldTimer: 0,
  autoGas: false,
  cameraMode: 'chase',
  cameraSnapped: false,
  combo: 0,
  maxCombo: 0,
  comboTimer: 0,
  nearMisses: 0,
  invulnTimer: 0,
  spawnTimer: 0.8,
  fuelSpawnTimer: 3.8,
  elapsed: 0,
  bannerTimer: 0,
  toastTimer: 0,
  lightningTimer: 8.5,
  lightningFlash: 0,
  activeInstances: 0,
  recycledTotal: 0,
  lastMidSaveAt: 0,
  endReason: '',
  contextLost: false,
  fps: 60,
};

const keyInput = {
  left: false,
  right: false,
  accel: false,
  brake: false,
  boost: false,
};

const touchInput = {
  left: false,
  right: false,
  up: false,
  down: false,
  accel: false,
  brake: false,
  boost: false,
};

function currentCorridor() {
  if (G.endless) {
    const cycleIdx = Math.floor(Math.max(0, G.roadDist) / 1200) % TOTAL_CORRIDORS;
    return CORRIDORS[cycleIdx];
  }
  return CORRIDORS[G.corridorIdx] || CORRIDORS[0];
}

function corridorDisplayName(corridor, lang) {
  if (G.endless) {
    const t = I18N[lang];
    return lang === 'bn' ? `${t.endlessName} · ${corridor.bn}` : `${t.endlessName} · ${corridor.en}`;
  }
  return lang === 'bn' ? `${corridor.bn} (${corridor.en})` : `${corridor.en} · ${corridor.bn}`;
}

function showBanner(msg, duration = 2.3) {
  if (!stageBanner) return;
  stageBanner.textContent = msg;
  stageBanner.hidden = false;
  G.bannerTimer = duration;
}

function showToast(msg, duration = 1.3) {
  if (!comboToast) return;
  comboToast.textContent = msg;
  comboToast.hidden = false;
  G.toastTimer = duration;
}

function spawnSplashBurst(wx, wy, wz, count = 12) {
  let spawned = 0;
  const fwdX = -Math.sin(G.motoYaw);
  const fwdZ = -Math.cos(G.motoYaw);
  for (let i = 0; i < SPLASH_COUNT && spawned < count; i += 1) {
    const p = splashes[i];
    if (p.active) continue;
    p.active = true;
    p.x = wx - fwdX * 0.4 + (Math.random() - 0.5) * 0.45;
    p.y = wy + 0.14;
    p.z = wz - fwdZ * 0.4 + (Math.random() - 0.5) * 0.45;
    const back = 1.8 + Math.random() * 3.2;
    p.vx = -fwdX * back + (Math.random() - 0.5) * 4.2;
    p.vy = 2.1 + Math.random() * 2.5;
    p.vz = -fwdZ * back + (Math.random() - 0.5) * 4.2;
    p.floorY = wy;
    p.life = 0.4 + Math.random() * 0.24;
    spawned += 1;
  }
}

function readDpadSnapshot() {
  if (window.GamesParkLandscape && typeof window.GamesParkLandscape.getDpadVector === 'function') {
    return window.GamesParkLandscape.getDpadVector();
  }
  return { x: 0, y: 0, mag: 0, angle: 0, active: false, mode: '4way', dirs: { left: false, right: false, up: false, down: false } };
}

// =========================================================================
// Atmosphere, 8-Layer Live FX & Quality Scaling
// =========================================================================
function applyCorridorAtmosphere() {
  const c = currentCorridor();
  scene.background.setHex(fx.raingrade ? c.fogHex : 0x151922);
  hemiLight.color.setHex(c.ambientHex);
  keyLight.color.setHex(c.keyHex);
  lampConeMat.uniforms.uColor.value.setHex(c.lampHex);
  lampHeadMat.color.setHex(c.lampHex);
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
    wetOverlayMat.syncFog(scene.fog);
    puddleWaterMat.syncFog(scene.fog);
  } else {
    scene.fog = null;
    signShaderMat.uniforms.uUseFog.value = 0.0;
    wetOverlayMat.uniforms.uFogDensity.value = 0.0;
    puddleWaterMat.uniforms.uFogDensity.value = 0.0;
  }
}

function applyFxVisuals() {
  const prof = qualityProfile;
  const instOn = fx.instancing;
  const pbrOn = fx.pbr;
  const reflOn = fx.reflections;
  const ikOn = fx.ikscarf;
  const bloomOn = fx.bloom;
  const volOn = fx.volumetric && prof.volumetricCones;
  const cloudsOn = fx.clouds;
  const rainOn = fx.raingrade;

  corridorGroup.visible = instOn;

  for (let i = 0; i < roadMeshes.length; i += 1) {
    roadMeshes[i].material = pbrOn ? roadPbrMat : roadFlatMat;
  }
  for (let i = 0; i < sidewalkMeshes.length; i += 1) {
    sidewalkMeshes[i].material = pbrOn ? sidewalkPbrMat : sidewalkFlatMat;
  }
  for (let i = 0; i < wetOverlayMeshes.length; i += 1) {
    wetOverlayMeshes[i].visible = reflOn;
  }

  if (pbrOn) {
    roadPbrMat.roughness = reflOn ? 0.78 : 0.94;
    roadPbrMat.metalness = reflOn ? 0.14 : 0.02;
    roadPbrMat.envMapIntensity = reflOn ? 1.05 : 0.2;
    roadPbrMat.needsUpdate = true;
  }

  skyDome.skyMesh.visible = cloudsOn;
  cloudLayer.setVisible(cloudsOn);
  scene.environment = pbrOn && cloudsOn ? skyDome.envMap : null;

  buildingInst.material = pbrOn ? buildingPbrMat : buildingFlatMat;
  balconyInst.material = pbrOn ? balconyPbrMat : balconyFlatMat;
  windowInst.material = bloomOn ? windowBloomMat : windowDimMat;
  poleInst.material = pbrOn ? poleMat : poleFlatMat;
  lampHeadInst.material = bloomOn ? lampHeadMat : lampHeadDimMat;
  propInst.material = pbrOn ? propMat : propFlatMat;
  teaStructInst.material = pbrOn ? teaStructMat : teaStructFlatMat;
  teaGlowInst.material = bloomOn ? teaGlowMat : teaGlowDimMat;

  treeTrunkInst.material = pbrOn ? treeTrunkMat : treeTrunkFlatMat;
  treeFoliageInst.visible = instOn && pbrOn;
  treeBlockyInst.visible = instOn && !pbrOn;
  treeWind.uniforms.uWindStrength.value = instOn ? 0.34 : 0.0;

  signShaderMat.uniforms.uBoost.value = bloomOn ? 1.42 : 0.62;
  signReflInst.visible = instOn && reflOn && prof.planarMode !== 'specular';
  roadStreakInst.visible = reflOn;
  haloInst.visible = bloomOn && prof.bloomMode !== 'minimal';
  lampBeamInst.visible = instOn && volOn;
  cablesMesh.visible = instOn;
  puddleInst.visible = pbrOn || reflOn;
  potholeInst.visible = pbrOn || reflOn;

  wetOverlayMat.uniforms.uReflectOn.value = reflOn ? 1.0 : 0.0;
  wetOverlayMat.uniforms.uRainOn.value = rainOn ? 1.0 : 0.0;
  wetOverlayMat.uniforms.uBloomOn.value = bloomOn ? 1.0 : 0.0;

  puddleWaterMat.uniforms.uReflectOn.value = reflOn ? 1.0 : 0.0;
  puddleWaterMat.uniforms.uRainOn.value = rainOn ? 1.0 : 0.0;
  puddleWaterMat.uniforms.uBloomOn.value = bloomOn ? 1.0 : 0.0;

  planarReflector.setEnabled(reflOn);
  bloomPass.setEnabled(bloomOn);

  playerRig.setPbrEnabled(pbrOn);
  playerRig.setIkScarfEnabled(ikOn);
  playerRig.setBloomEnabled(bloomOn);
  playerRig.setVolumetricEnabled(volOn);
  playerRig.setReflectionsEnabled(reflOn);

  for (let i = 0; i < trafficPool.length; i += 1) {
    const v = trafficPool[i];
    v.setPbr(pbrOn);
    v.setBloom(bloomOn);
    if (v.setVolumetric) v.setVolumetric(volOn);
  }

  renderer.toneMapping = rainOn ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
  renderer.toneMappingExposure = rainOn ? 1.16 : 0.94;

  const rainRatio = rainOn ? currentCorridor().rainScale * (prof.rainMultiplier || 0.85) : 0;
  rainSystem.setRatio(rainRatio);

  G.activeInstances =
    (instOn
      ? BUILDING_COUNT +
        BALCONY_COUNT +
        WINDOW_COUNT +
        POLE_COUNT * 2 +
        PROP_COUNT +
        TEA_COUNT * 2 +
        SIGN_COUNT +
        TREE_COUNT * 2 +
        (signReflInst.visible ? SIGN_COUNT : 0) +
        (lampBeamInst.visible ? POLE_COUNT : 0)
      : 0) +
    (puddleInst.visible ? PUDDLE_COUNT : 0) +
    FUEL_COUNT;

  applyCorridorAtmosphere();
}

const fxHud = createFxToggleHud(
  worldEl,
  FX_LAYERS.map((l) => ({ id: l.id, label: l.en, defaultOn: l.defaultOn })),
  (nextState) => {
    Object.assign(fx, nextState);
    applyFxVisuals();
    syncHud();
  }
);

function syncFxDrawerLanguage() {
  const isBn = G.lang === 'bn';
  for (let i = 0; i < FX_LAYERS.length; i += 1) {
    const layer = FX_LAYERS[i];
    const pill = worldEl.querySelector(`[data-gp-fx-toggle="${layer.id}"]`);
    if (pill && pill.firstElementChild) {
      pill.firstElementChild.textContent = isBn ? layer.bn : layer.en;
    }
  }
}

function setFxAll(on) {
  fxHud.setAll(Boolean(on));
  return { ...fx };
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

function setAutoGas(on) {
  G.autoGas = Boolean(on);
  syncControlButtons();
  return G.autoGas;
}

function setCameraMode(mode) {
  G.cameraMode = mode === 'rider' ? 'rider' : 'chase';
  G.cameraSnapped = false;
  playerRig.setRiderCamMode(G.cameraMode === 'rider');
  syncControlButtons();
  return G.cameraMode;
}

function setCorridor(idx) {
  if (idx === 'endless') {
    G.endless = true;
    applyCorridorAtmosphere();
    renderCorridorSelector();
    syncHud();
    return 'endless';
  }
  let resolved = typeof idx === 'number' ? Math.floor(idx) : Number(idx);
  if (typeof idx === 'string' && !Number.isFinite(resolved)) {
    const found = CORRIDORS.findIndex((c) => c.id === idx);
    resolved = found >= 0 ? found : 0;
  }
  const clamped = Math.max(0, Math.min(TOTAL_CORRIDORS - 1, Number.isFinite(resolved) ? resolved : 0));
  G.endless = false;
  G.corridorIdx = clamped;
  activeCorridorIdx = clamped;
  splineRoad = createCorridorSpline(clamped);
  chunkStreamer.reset(G.roadDist);
  applyCorridorAtmosphere();
  renderCorridorSelector();
  syncHud();
  return G.corridorIdx + 1;
}

function applyQualityProfile(prof) {
  qualityProfile = prof || getQualityProfile();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualityProfile.dprCap || 1.5));
  applyFxVisuals();
  resize();
}

function resize() {
  const stage =
    window.GamesParkLandscape && typeof window.GamesParkLandscape.getStageSize === 'function'
      ? window.GamesParkLandscape.getStageSize(worldEl)
      : { width: worldEl.clientWidth || window.innerWidth, height: worldEl.clientHeight || window.innerHeight };
  const w = Math.max(1, Math.round(stage.width));
  const h = Math.max(1, Math.round(stage.height));
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualityProfile.dprCap || 1.5));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  planarReflector.resize(w, h);
  bloomPass.resize(w, h);
  screenFx.resize(w, h);
}

// =========================================================================
// World-Space Traffic, Fuel Cans, Puddle Ripples & Overlays
// =========================================================================
const entitySampleScratch = {
  x: 0,
  y: 0,
  z: 0,
  tx: 0,
  ty: 0,
  tz: -1,
  rx: 1,
  rz: 0,
  yaw: 0,
  slope: 0,
  curvature: 0,
};

function placeOnSpline(ent, dist, lateral) {
  splineRoad.sampleAt(dist, entitySampleScratch);
  ent.x = entitySampleScratch.x + entitySampleScratch.rx * lateral;
  ent.y = entitySampleScratch.y;
  ent.z = entitySampleScratch.z + entitySampleScratch.rz * lateral;
  ent.yaw = entitySampleScratch.yaw;
  ent.pitch = Math.atan(entitySampleScratch.slope);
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
    if (v.active && v.roadDist - G.roadDist > 75) {
      occupied.add(v.lane);
    }
  }

  const candidateLanes = [0, 1, 2, 3].filter((l) => !occupied.has(l));
  if (candidateLanes.length <= 1) return;

  const chosenLane = candidateLanes[Math.floor(Math.random() * candidateLanes.length)];

  let desiredType = 'cng';
  const r = Math.random();
  if (chosenLane === 0) desiredType = r < 0.68 ? 'rickshaw' : 'cng';
  else if (chosenLane === 3) desiredType = r < 0.55 ? 'bus' : 'cng';
  else desiredType = r < 0.3 ? 'rickshaw' : r < 0.72 ? 'cng' : 'bus';

  let slot = trafficPool.find((v) => !v.active && v.type === desiredType);
  if (!slot) slot = trafficPool.find((v) => !v.active);
  if (!slot) return;

  const oncoming = chosenLane === 3 && slot.type === 'bus' && Math.random() < corridor.oncomingChance;

  slot.active = true;
  slot.lane = chosenLane;
  slot.lateral = LANES[chosenLane];
  slot.roadDist = G.roadDist + 135 + Math.random() * 24;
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

  placeOnSpline(slot, slot.roadDist, slot.lateral);
  slot.group.position.set(slot.x, slot.y, slot.z);
  slot.group.rotation.set(slot.pitch, slot.yaw + (oncoming ? Math.PI : 0), 0, 'YXZ');
  slot.group.visible = true;
}

function spawnFuelCan() {
  const slot = fuelsData.find((f) => !f.active);
  if (!slot) return;

  const blocked = new Set();
  for (let i = 0; i < trafficPool.length; i += 1) {
    const v = trafficPool[i];
    if (v.active && v.roadDist - G.roadDist > 80) blocked.add(v.lane);
  }
  const openLanes = [0, 1, 2, 3].filter((l) => !blocked.has(l));
  const lane = openLanes.length ? openLanes[Math.floor(Math.random() * openLanes.length)] : Math.floor(Math.random() * 4);

  slot.active = true;
  slot.lane = lane;
  slot.lateral = LANES[lane];
  slot.roadDist = G.roadDist + 118 + Math.random() * 18;
  placeOnSpline(slot, slot.roadDist, slot.lateral);
}

function updatePuddlesAndRipples(dt) {
  const speedMps = Math.abs(G.speedKmh) / 3.6;
  rippleGrid.setOrigin(
    G.motoPos.x - rippleGrid.cells * rippleGrid.spacing * 0.5,
    G.motoPos.y,
    G.motoPos.z - rippleGrid.cells * rippleGrid.spacing * 0.5
  );
  rippleGrid.step(dt);

  if (G.phase !== 'playing' || speedMps < 1.2) return;

  chunkStreamer.forEachSlot((slot) => {
    for (let i = 0; i < slot.puddles.length; i += 1) {
      const pd = slot.puddles[i];
      if (pd.triggered) continue;
      if (Math.abs(pd.roadDist - G.roadDist) < 1.1 && Math.abs(pd.lateral - G.lateral) < pd.radius * 0.78) {
        pd.triggered = true;
        if (pd.isPothole) {
          suspension.applyImpulse(1.35, -0.28, (Math.random() - 0.5) * 0.35);
          G.speedKmh = Math.max(18, G.speedKmh - 7);
          audio.playPotholeJolt();
          spawnSplashBurst(G.motoPos.x, G.motoPos.y, G.motoPos.z, 9);
          showToast(I18N[G.lang].potholeHit, 0.9);
          if (window.GamesParkHaptics) window.GamesParkHaptics.vibrate(18);
        } else {
          puddleWaterMat.triggerSplash(G.motoPos.x, G.motoPos.y, G.motoPos.z);
          wetOverlayMat.triggerSplash(G.motoPos.x, G.motoPos.y, G.motoPos.z);
          rippleGrid.splash(G.motoPos.x, G.motoPos.z, 2.4, 2);
          audio.playPuddleSplash();
          spawnSplashBurst(G.motoPos.x, G.motoPos.y, G.motoPos.z, 14);
        }
      }
    }
  });
}

function updateDynamicOverlays(dt) {
  let shadowIdx = 0;
  let streakIdx = 0;
  let haloIdx = 0;
  const corridor = currentCorridor();

  if (fx.instancing) {
    chunkStreamer.forEachSlot((slot) => {
      for (let i = 0; i < slot.poles.length; i += 1) {
        const p = slot.poles[i];
        if (haloIdx < MAX_HALOS) {
          propDummy.position.set(p.lampX, p.lampY, p.lampZ);
          propDummy.quaternion.copy(camera.quaternion);
          propDummy.scale.set(2.3, 2.3, 1);
          propDummy.updateMatrix();
          haloInst.setMatrixAt(haloIdx, propDummy.matrix);
          tmpColor.setHex(corridor.lampHex);
          haloInst.setColorAt(haloIdx, tmpColor);
          haloIdx += 1;
        }
        if (streakIdx < MAX_STREAKS) {
          propDummy.position.set(p.groundX, p.groundY, p.groundZ);
          propEuler.set(p.pitch, p.yaw, 0, 'YXZ');
          propDummy.quaternion.setFromEuler(propEuler);
          propDummy.scale.set(2.0, 1, 7.2);
          propDummy.updateMatrix();
          roadStreakInst.setMatrixAt(streakIdx, propDummy.matrix);
          tmpColor.setHex(corridor.lampHex);
          roadStreakInst.setColorAt(streakIdx, tmpColor);
          streakIdx += 1;
        }
      }
    });
  }

  for (let i = 0; i < FUEL_COUNT; i += 1) {
    const f = fuelsData[i];
    if (!f.active) {
      fuelInst.setMatrixAt(i, hiddenMat);
      continue;
    }

    const relDist = f.roadDist - G.roadDist;
    const bobY = 0.25 + Math.sin(G.elapsed * 4.5 + f.phase) * 0.16;
    propDummy.position.set(f.x, f.y + bobY, f.z);
    propEuler.set(0, G.elapsed * 2.4 + f.phase, 0, 'YXZ');
    propDummy.quaternion.setFromEuler(propEuler);
    propDummy.scale.set(1.18, 1.18, 1.18);
    propDummy.updateMatrix();
    fuelInst.setMatrixAt(i, propDummy.matrix);

    if (haloIdx < MAX_HALOS) {
      propDummy.position.set(f.x, f.y + bobY + 0.45, f.z);
      propDummy.quaternion.copy(camera.quaternion);
      propDummy.scale.set(2.2, 2.2, 1);
      propDummy.updateMatrix();
      haloInst.setMatrixAt(haloIdx, propDummy.matrix);
      tmpColor.setHex(0xfbbf24);
      haloInst.setColorAt(haloIdx, tmpColor);
      haloIdx += 1;
    }

    if (G.phase === 'playing' && Math.abs(relDist) < 1.55 && Math.abs(f.lateral - G.lateral) < 1.25) {
      f.active = false;
      G.fuel = Math.min(100, G.fuel + 28);
      G.score += 150;
      audio.playFuelPickup();
      showToast(I18N[G.lang].fuelPickup, 1.25);
      if (window.GamesParkHaptics) window.GamesParkHaptics.vibrate([12, 24, 14]);
    } else if (relDist < -22 || relDist > 260) {
      f.active = false;
    }
  }
  fuelInst.instanceMatrix.needsUpdate = true;

  for (let i = 0; i < trafficPool.length; i += 1) {
    const v = trafficPool[i];
    if (!v.active) continue;

    v.roadDist += v.speedMps * dt;
    v.bobPhase += dt * (v.type === 'rickshaw' ? 8.0 : 4.5);
    const bob = v.type === 'rickshaw' ? Math.sin(v.bobPhase) * 0.035 : Math.sin(v.bobPhase) * 0.014;
    placeOnSpline(v, v.roadDist, v.lateral);
    v.group.position.set(v.x, v.y + bob, v.z);
    v.group.rotation.set(v.pitch, v.yaw + (v.oncoming ? Math.PI : 0), 0, 'YXZ');

    const relDist = v.roadDist - G.roadDist;
    const dLat = Math.abs(v.lateral - G.lateral);

    if (G.phase === 'playing' && !v.horned && relDist > 8 && relDist < 32 && dLat < 2.2) {
      v.horned = true;
      if (v.type === 'bus') audio.playBusHorn();
      else if (v.type === 'cng') audio.playCngHorn();
      else audio.playRickshawBell();
    }

    if (shadowIdx < MAX_ACTIVE_TRAFFIC) {
      propDummy.position.set(v.x, v.y + 0.028, v.z);
      propEuler.set(v.pitch, v.yaw, 0, 'YXZ');
      propDummy.quaternion.setFromEuler(propEuler);
      propDummy.scale.set(v.halfW * 2.25, 1, v.halfL * 2.15);
      propDummy.updateMatrix();
      trafficShadowInst.setMatrixAt(shadowIdx, propDummy.matrix);
      shadowIdx += 1;
    }

    const backDirX = Math.sin(v.yaw);
    const backDirZ = Math.cos(v.yaw);
    if (streakIdx < MAX_STREAKS) {
      const offset = v.oncoming ? v.halfL + 4.0 : v.halfL + 1.6;
      propDummy.position.set(v.x + backDirX * offset, v.y + 0.036, v.z + backDirZ * offset);
      propEuler.set(v.pitch, v.yaw, 0, 'YXZ');
      propDummy.quaternion.setFromEuler(propEuler);
      propDummy.scale.set(v.halfW * 2.2, 1, v.oncoming ? 9.5 : 4.2);
      propDummy.updateMatrix();
      roadStreakInst.setMatrixAt(streakIdx, propDummy.matrix);
      tmpColor.setHex(v.oncoming ? v.headColorHex : v.colorHex);
      roadStreakInst.setColorAt(streakIdx, tmpColor);
      streakIdx += 1;
    }

    if (haloIdx < MAX_HALOS) {
      const lightOff = v.halfL + 0.16;
      propDummy.position.set(v.x + backDirX * lightOff, v.y + (v.type === 'bus' ? 1.0 : 0.72), v.z + backDirZ * lightOff);
      propDummy.quaternion.copy(camera.quaternion);
      const hSize = v.type === 'bus' ? 2.4 : 1.45;
      propDummy.scale.set(hSize, hSize, 1);
      propDummy.updateMatrix();
      haloInst.setMatrixAt(haloIdx, propDummy.matrix);
      tmpColor.setHex(v.oncoming ? v.headColorHex : v.colorHex);
      haloInst.setColorAt(haloIdx, tmpColor);
      haloIdx += 1;
    }

    if (G.phase === 'playing') {
      const hitW = v.halfW + 0.42;
      const hitL = v.halfL + 0.85;

      if (Math.abs(relDist) < hitL && dLat < hitW) {
        if (G.invulnTimer <= 0) {
          const heavy = dLat < hitW * 0.72;
          G.integrity = Math.max(0, G.integrity - (heavy ? 36 : 18));
          G.combo = 0;
          G.comboTimer = 0;
          G.invulnTimer = 1.45;
          G.speedKmh = Math.max(12, G.speedKmh * 0.54);
          suspension.applyImpulse(1.5, -0.34, G.lateral >= v.lateral ? 0.55 : -0.55);
          const pushDir = G.lateral >= v.lateral ? 1 : -1;
          G.lateralVel = pushDir * 6.5;
          audio.playCrash();
          spawnSplashBurst(G.motoPos.x, G.motoPos.y, G.motoPos.z, 14);
          if (window.GamesParkHaptics) window.GamesParkHaptics.vibrate([32, 30, 45]);

          if (G.integrity <= 0) {
            endRun('crash');
            return;
          }
        }
      } else if (!v.passed && relDist < -1.2 && dLat < hitW + 1.45 && G.speedKmh >= 42) {
        v.passed = true;
        G.combo = Math.min(10, G.combo + 1);
        G.maxCombo = Math.max(G.maxCombo, G.combo);
        G.comboTimer = 4.2;
        G.nearMisses += 1;
        const pts = 120 * G.combo;
        G.score += pts;
        G.fuel = Math.min(100, G.fuel + 2.5);
        audio.playNearMiss(G.combo);
        showToast(I18N[G.lang].closePass(G.combo, pts), 1.15);
        if (window.GamesParkHaptics) window.GamesParkHaptics.vibrate(10);
      }
    }

    if (relDist < -28 || relDist > 260) {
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
      splashInst.setMatrixAt(i, hiddenMat);
      continue;
    }
    p.life -= dt;
    p.vy -= 9.5 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    if (p.life <= 0 || p.y < p.floorY + 0.02) {
      p.active = false;
      splashInst.setMatrixAt(i, hiddenMat);
    } else {
      propDummy.position.set(p.x, p.y, p.z);
      propDummy.rotation.set(0, 0, 0);
      const s = Math.max(0.25, p.life * 2.1);
      propDummy.scale.set(s, s, s);
      propDummy.updateMatrix();
      splashInst.setMatrixAt(i, propDummy.matrix);
    }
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

// =========================================================================
// Save, Language, HUD & Run Lifecycle
// =========================================================================
function persistProgress(force = false) {
  const now = Date.now();
  if (!force && now - G.lastMidSaveAt < 1800) return;
  G.lastMidSaveAt = now;

  const next = normalizeSave({
    ...saveData,
    bestScore: Math.max(saveData.bestScore, Math.floor(G.score)),
    bestDistance: Math.max(saveData.bestDistance, Math.floor(G.maxRoadDist)),
    bestCombo: Math.max(saveData.bestCombo, G.maxCombo),
    currentStage: G.corridorIdx + 1,
    lastScore: Math.floor(G.score),
    lang: G.lang,
    muted: audio.muted,
    lastPlayed: now,
  });
  saveData = storage.save(next);
}

function renderCorridorSelector() {
  if (!corridorSelector) return;
  corridorSelector.innerHTML = '';
  const lang = G.lang;
  for (let i = 0; i < TOTAL_CORRIDORS; i += 1) {
    const c = CORRIDORS[i];
    const btn = document.createElement('button');
    btn.type = 'button';
    const isSel = !G.endless && G.corridorIdx === i;
    const isCleared = i < saveData.clearedCount || saveData.cleared;
    btn.className = `corridor-opt${isSel ? ' is-selected' : ''}${isCleared ? ' is-cleared' : ''}`;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(isSel));
    btn.innerHTML = `<strong>${lang === 'bn' ? c.bn : c.en}</strong><span>${c.targetDist}m · ${lang === 'bn' ? c.en : c.bn}</span>`;
    btn.addEventListener('click', () => setCorridor(i));
    corridorSelector.appendChild(btn);
  }
}

function syncControlButtons() {
  const t = I18N[G.lang];
  if (btnAutoGas) {
    btnAutoGas.textContent = G.autoGas ? t.autoGasOn : t.autoGasOff;
    btnAutoGas.classList.toggle('is-active', G.autoGas);
    btnAutoGas.setAttribute('aria-pressed', String(G.autoGas));
  }
  if (btnCam) {
    btnCam.textContent = G.cameraMode === 'rider' ? t.camRider : t.camChase;
    btnCam.classList.toggle('is-rider', G.cameraMode === 'rider');
  }
}

function applyLanguageUi() {
  const t = I18N[G.lang];
  document.documentElement.lang = G.lang === 'bn' ? 'bn' : 'en';
  if (btnHub) btnHub.textContent = t.hub;
  if (btnLang) btnLang.textContent = t.langBtn;
  if (btnReadyLang) btnReadyLang.textContent = t.readyLangBtn;
  if (hudFuelLabel) hudFuelLabel.textContent = t.fuelLabel;
  if (hudShieldLabel) hudShieldLabel.textContent = t.shieldLabel;
  if (hudScoreLabel) hudScoreLabel.textContent = t.scoreLabel;

  if (readyKicker) readyKicker.textContent = t.kicker;
  if (readyTitle) readyTitle.textContent = t.title;
  if (readySub) readySub.textContent = t.sub;
  if (ctrlGasTxt) ctrlGasTxt.textContent = t.ctrlGas;
  if (ctrlBrakeTxt) ctrlBrakeTxt.textContent = t.ctrlBrake;
  if (ctrlSteerTxt) ctrlSteerTxt.textContent = t.ctrlSteer;
  if (ctrlBoostTxt) ctrlBoostTxt.textContent = t.ctrlBoost;
  if (ctrlCamTxt) ctrlCamTxt.textContent = t.ctrlCam;
  if (ctrlUtilTxt) ctrlUtilTxt.textContent = t.ctrlUtil;
  if (btnStart) btnStart.textContent = t.btnStart;
  if (btnEndless) btnEndless.textContent = t.btnEndless;
  if (statBestLbl) statBestLbl.textContent = t.statBest;
  if (statDistLbl) statDistLbl.textContent = t.statDist;
  if (statClearedLbl) statClearedLbl.textContent = t.statCleared;
  if (statPlaysLbl) statPlaysLbl.textContent = t.statPlays;

  if (pauseKicker) pauseKicker.textContent = t.pauseKicker;
  if (pauseTitle) pauseTitle.textContent = t.pauseTitle;
  if (btnResume) btnResume.textContent = t.btnResume;
  if (btnPauseRestart) btnPauseRestart.textContent = t.btnRestart;
  if (btnPauseReset) btnPauseReset.textContent = t.btnTitle;

  if (endScoreLbl) endScoreLbl.textContent = t.endScore;
  if (endBestLbl) endBestLbl.textContent = t.endBest;
  if (endDistLbl) endDistLbl.textContent = t.endDist;
  if (endComboLbl) endComboLbl.textContent = t.endCombo;
  if (btnEndNext) btnEndNext.textContent = t.btnNext;
  if (btnEndRestart) btnEndRestart.textContent = t.btnAgain;
  if (btnEndReset) btnEndReset.textContent = t.btnBackTitle;

  if (touchGasLabel) touchGasLabel.textContent = t.touchGas;
  if (touchBrakeLabel) touchBrakeLabel.textContent = t.touchBrake;
  if (touchBoostLabel) touchBoostLabel.textContent = t.touchBoost;

  syncFxDrawerLanguage();
  syncControlButtons();
  renderCorridorSelector();
  syncReadyStats();
  syncHud();
}

function setLang(nextLang) {
  G.lang = nextLang === 'bn' ? 'bn' : 'en';
  saveData = storage.save({ ...saveData, lang: G.lang, lastPlayed: Date.now() });
  applyLanguageUi();
  return G.lang;
}

function syncReadyStats() {
  if (readyBest) readyBest.textContent = String(saveData.bestScore);
  if (readyDist) readyDist.textContent = `${saveData.bestDistance} m`;
  if (readyCleared) readyCleared.textContent = `${saveData.clearedCount}/${TOTAL_CORRIDORS}`;
  if (readyPlays) readyPlays.textContent = String(saveData.plays);
}

function syncAudioButton() {
  if (iconSndOn) iconSndOn.hidden = audio.muted;
  if (iconSndOff) iconSndOff.hidden = !audio.muted;
  if (btnMute) btnMute.setAttribute('aria-pressed', String(audio.muted));
}

function setPhase(nextPhase) {
  G.phase = nextPhase;
  const isPlaying = nextPhase === 'playing';
  if (overlayReady) overlayReady.hidden = nextPhase !== 'ready';
  if (overlayPause) overlayPause.hidden = nextPhase !== 'paused';
  if (overlayEnd) overlayEnd.hidden = nextPhase !== 'ended';
  if (btnPause) btnPause.hidden = !isPlaying;
  if (btnRestart) btnRestart.hidden = nextPhase === 'ready';
  document.body.classList.toggle('modal-open', !isPlaying);
  audio.setPaused(nextPhase === 'paused' || document.hidden);
}

function getActiveSceneStats() {
  const rStats = getRendererStats(renderer);
  const bloomStats =
    typeof bloomPass.getLastSceneStats === 'function' && bloomPass.isEnabled()
      ? bloomPass.getLastSceneStats()
      : null;
  if (bloomStats && bloomStats.calls > 0) {
    return {
      ...rStats,
      calls: bloomStats.calls,
      triangles: bloomStats.triangles,
    };
  }
  return rStats;
}

function syncHud() {
  const t = I18N[G.lang];
  const corridor = currentCorridor();
  const distM = Math.max(0, Math.floor(G.roadDist));

  const fuelPct = Math.max(0, Math.min(100, Math.round(G.fuel)));
  if (hudFuelVal) hudFuelVal.textContent = `${fuelPct}%`;
  if (hudFuelFill) hudFuelFill.style.width = `${fuelPct}%`;
  if (hudFuelCard) hudFuelCard.classList.toggle('is-low', fuelPct <= 25 && G.phase === 'playing');
  if (hudIntegrityFill) hudIntegrityFill.style.width = `${Math.max(0, Math.min(100, Math.round(G.integrity)))}%`;

  if (hudCorridor) hudCorridor.textContent = corridorDisplayName(corridor, G.lang);
  if (G.endless) {
    if (hudDistance) hudDistance.textContent = `${distM} m`;
    if (hudProgressFill) hudProgressFill.style.width = `${((distM % 1200) / 1200) * 100}%`;
  } else {
    if (hudDistance) hudDistance.textContent = `${Math.min(corridor.targetDist, distM)} / ${corridor.targetDist} m`;
    if (hudProgressFill) hudProgressFill.style.width = `${Math.min(100, (distM / corridor.targetDist) * 100)}%`;
  }

  const isRev = G.speedKmh < -0.5;
  if (hudSpeed) hudSpeed.textContent = String(Math.round(Math.abs(G.speedKmh)));
  if (hudSpeedUnit) hudSpeedUnit.textContent = isRev ? t.revUnit : t.speedUnit;
  if (hudSpeedChip) hudSpeedChip.classList.toggle('is-reverse', isRev);
  if (hudScore) hudScore.textContent = String(Math.floor(G.score)).padStart(6, '0');

  if (hudCombo) {
    if (G.combo > 0 && G.comboTimer > 0) {
      hudCombo.hidden = false;
      hudCombo.textContent = G.lang === 'bn' ? `x${G.combo} পাস!` : `x${G.combo} PASS!`;
    } else {
      hudCombo.hidden = true;
    }
  }

  const rStats = getActiveSceneStats();
  if (hudInstances) hudInstances.textContent = t.propsLabel(G.activeInstances, rStats.calls);
}

function resetPlayerAtStart(startSpeedKmh = 0) {
  G.roadDist = 0;
  G.maxRoadDist = 0;
  G.lateral = -1.3;
  G.lateralVel = 0;
  G.speedKmh = startSpeedKmh;
  G.steerSmooth = 0;
  G.braking = false;
  G.reversing = false;
  G.boosting = false;
  G.reverseHoldTimer = 0;
  G.bankRoll = 0;
  G.cameraSnapped = false;

  splineRoad.sampleAt(0, playerRoadScratch);
  G.motoPos.set(
    playerRoadScratch.x + playerRoadScratch.rx * G.lateral,
    playerRoadScratch.y,
    playerRoadScratch.z + playerRoadScratch.rz * G.lateral
  );
  G.motoYaw = playerRoadScratch.yaw;
  G.roadPitch = Math.atan(playerRoadScratch.slope);

  chunkStreamer.reset(0);
  suspension.reset(G.motoPos.x, G.motoPos.z, G.motoYaw, sampleRoadSurfaceY);
  playerRig.root.position.copy(G.motoPos);
  playerRig.root.rotation.set(G.roadPitch, G.motoYaw, 0, 'YXZ');
  playerRig.resetScarf();
}

function startRun(opts = {}) {
  audio.unlock();
  if (typeof opts.corridor === 'number') {
    G.corridorIdx = Math.max(0, Math.min(TOTAL_CORRIDORS - 1, Math.floor(opts.corridor)));
  }
  if (typeof opts.endless === 'boolean') {
    G.endless = opts.endless;
  }

  activeCorridorIdx = G.corridorIdx;
  splineRoad = createCorridorSpline(activeCorridorIdx);

  clearTrafficAndFuel();
  G.score = 0;
  G.fuel = 100;
  G.integrity = 100;
  G.combo = 0;
  G.maxCombo = 0;
  G.comboTimer = 0;
  G.nearMisses = 0;
  G.invulnTimer = 0;
  G.spawnTimer = 0.85;
  G.fuelSpawnTimer = 4.2;
  G.endReason = '';

  // True standstill start (0 km/h) when playing!
  resetPlayerAtStart(0);

  saveData = storage.save({
    ...saveData,
    plays: saveData.plays + 1,
    currentStage: G.corridorIdx + 1,
    lastPlayed: Date.now(),
  });
  syncReadyStats();

  applyCorridorAtmosphere();
  applyFxVisuals();
  setPhase('playing');
  showBanner(corridorDisplayName(currentCorridor(), G.lang), 2.3);
  syncHud();
  return getState();
}

function endRun(reason) {
  G.endReason = reason;
  const corridor = currentCorridor();
  const t = I18N[G.lang];
  const won = reason === 'cleared';

  let nextStage = saveData.stage;
  let nextClearedCount = saveData.clearedCount;
  let nextCleared = saveData.cleared;

  if (won && !G.endless) {
    nextClearedCount = Math.max(nextClearedCount, G.corridorIdx + 1);
    nextStage = Math.min(TOTAL_CORRIDORS, Math.max(nextStage, G.corridorIdx + 2));
    if (nextClearedCount >= TOTAL_CORRIDORS) nextCleared = true;
    audio.playStageClear();
  }

  saveData = storage.save({
    ...saveData,
    bestScore: Math.max(saveData.bestScore, Math.floor(G.score)),
    bestDistance: Math.max(saveData.bestDistance, Math.floor(G.maxRoadDist)),
    bestCombo: Math.max(saveData.bestCombo, G.maxCombo),
    stage: nextStage,
    currentStage: won && !G.endless ? Math.min(TOTAL_CORRIDORS, G.corridorIdx + 2) : G.corridorIdx + 1,
    cleared: nextCleared,
    clearedCount: nextClearedCount,
    lastScore: Math.floor(G.score),
    lastPlayed: Date.now(),
  });

  if (endKicker) endKicker.textContent = won ? t.endClearedKicker : t.endOverKicker;
  if (endTitle) endTitle.textContent = won ? t.endClearedTitle : reason === 'fuel' ? t.endFuelTitle : t.endCrashTitle;
  if (endCause) {
    endCause.textContent = won
      ? t.endCauseCleared(corridorDisplayName(corridor, G.lang), G.nearMisses)
      : reason === 'fuel'
        ? t.endCauseFuel
        : t.endCauseCrash;
  }

  if (endScore) endScore.textContent = String(Math.floor(G.score));
  if (endBest) endBest.textContent = String(saveData.bestScore);
  if (endDist) endDist.textContent = `${Math.floor(G.maxRoadDist)} m`;
  if (endCombo) endCombo.textContent = `x${G.maxCombo}`;

  if (btnEndNext) btnEndNext.hidden = !(won && !G.endless && G.corridorIdx + 1 < TOTAL_CORRIDORS);
  syncReadyStats();
  renderCorridorSelector();
  setPhase('ended');
  syncHud();
}

function resetToTitle(opts = {}) {
  clearTrafficAndFuel();
  if (typeof opts.corridor === 'number') {
    G.corridorIdx = Math.max(0, Math.min(TOTAL_CORRIDORS - 1, Math.floor(opts.corridor)));
    activeCorridorIdx = G.corridorIdx;
    splineRoad = createCorridorSpline(activeCorridorIdx);
  }
  resetPlayerAtStart(50);
  setPhase('ready');
  renderCorridorSelector();
  syncReadyStats();
  syncHud();
  return getState();
}

// =========================================================================
// World-Space Motorcycle Simulation, Suspension, Rider IK & Camera
// =========================================================================
const playerRoadScratch = {
  x: 0,
  y: 0,
  z: 0,
  tx: 0,
  ty: 0,
  tz: -1,
  rx: 1,
  rz: 0,
  yaw: 0,
  slope: 0,
  curvature: 0,
};
const surfaceQueryScratch = {
  dist: 0,
  lateral: 0,
  x: 0,
  y: 0,
  z: 0,
  tx: 0,
  ty: 0,
  tz: -1,
  rx: 1,
  rz: 0,
  yaw: 0,
  slope: 0,
  curvature: 0,
};
const aheadCamScratch = {
  x: 0,
  y: 0,
  z: 0,
  tx: 0,
  ty: 0,
  tz: -1,
  rx: 1,
  rz: 0,
  yaw: 0,
  slope: 0,
  curvature: 0,
};

const camTargetPos = new THREE.Vector3();
const camLookTarget = new THREE.Vector3();
const riderEyeWorld = new THREE.Vector3();
const riderLookWorld = new THREE.Vector3();
const riderUpWorld = new THREE.Vector3();
const worldUpVec = new THREE.Vector3(0, 1, 0);

function sampleRoadSurfaceY(wx, wz) {
  splineRoad.nearestSample(wx, wz, G.roadDist, surfaceQueryScratch);
  return surfaceQueryScratch.y;
}

function stepSimulation(dt) {
  const corridor = currentCorridor();
  G.elapsed += dt;
  treeWind.uniforms.uTime.value = G.elapsed;
  signReflMat.uniforms.uTime.value = G.elapsed;
  wetOverlayMat.uniforms.uTime.value = G.elapsed;
  puddleWaterMat.uniforms.uTime.value = G.elapsed;
  wetOverlayMat.uniforms.uSplashTime.value += dt;
  puddleWaterMat.uniforms.uSplashTime.value += dt;

  // Periodic humid monsoon lightning flash across sky dome & cloud layer
  if (fx.clouds) {
    G.lightningTimer -= dt;
    if (G.lightningTimer <= 0) {
      G.lightningFlash = 1.25;
      G.lightningTimer = 9.5 + Math.random() * 8.5;
    }
    if (G.lightningFlash > 0) {
      G.lightningFlash = Math.max(0, G.lightningFlash - dt * 3.8);
    }
  } else {
    G.lightningFlash = 0;
  }

  if (G.bannerTimer > 0) {
    G.bannerTimer -= dt;
    if (G.bannerTimer <= 0 && stageBanner) stageBanner.hidden = true;
  }
  if (G.toastTimer > 0) {
    G.toastTimer -= dt;
    if (G.toastTimer <= 0 && comboToast) comboToast.hidden = true;
  }

  let speedMps = 0;
  let accelNorm = 0;

  if (G.phase === 'playing') {
    const dpad = readDpadSnapshot();
    const kbSteer = (keyInput.right ? 1 : 0) - (keyInput.left ? 1 : 0);
    const touchSteer = (touchInput.right ? 1 : 0) - (touchInput.left ? 1 : 0);
    const steerRaw =
      dpad && dpad.active ? clamp(dpad.x, -1, 1) : kbSteer !== 0 ? kbSteer : touchSteer;
    G.steerSmooth += (steerRaw - G.steerSmooth) * Math.min(1, dt * 12);

    const dpadUp = (Boolean(dpad && dpad.active) && dpad.y < -0.15) || touchInput.up;
    const dpadDown = (Boolean(dpad && dpad.active) && dpad.y > 0.15) || touchInput.down;

    const brakeHeld = keyInput.brake || touchInput.brake || dpadDown;
    const boostHeld = keyInput.boost || touchInput.boost;
    const gasHeld = keyInput.accel || touchInput.accel || dpadUp || G.autoGas;

    const baseTopKmh = corridor.baseTopKmh + (G.endless ? Math.min(14, G.maxRoadDist * 0.0025) : 0);
    const canBoost = boostHeld && G.fuel > 0.5 && !brakeHeld;

    let braking = false;
    let reversing = false;

    if (brakeHeld) {
      if (G.speedKmh > 0.5) {
        braking = true;
        G.speedKmh = Math.max(0, G.speedKmh - 92 * dt);
        G.reverseHoldTimer = 0;
      } else {
        G.reverseHoldTimer += dt;
        if (G.reverseHoldTimer >= 0.12 || G.speedKmh < -0.15) {
          reversing = true;
          G.speedKmh = Math.max(MAX_REVERSE_KMH, G.speedKmh - 22 * dt);
        } else {
          braking = true;
          G.speedKmh = 0;
        }
      }
    } else if (canBoost) {
      G.reverseHoldTimer = 0;
      if (G.speedKmh < 0) {
        G.speedKmh = Math.min(0, G.speedKmh + 85 * dt);
      } else {
        const surge = Math.max(24, (corridor.maxKmh - G.speedKmh) * 1.4 + 18);
        G.speedKmh = Math.min(corridor.maxKmh, G.speedKmh + surge * dt);
      }
      accelNorm = 1.25;
    } else if (gasHeld) {
      G.reverseHoldTimer = 0;
      if (G.speedKmh < -0.1) {
        G.speedKmh = Math.min(0, G.speedKmh + 72 * dt);
      } else if (G.speedKmh < baseTopKmh) {
        const ratio = clamp(G.speedKmh / baseTopKmh, 0, 1);
        const accelRate = 34 + (1 - ratio) * 32;
        G.speedKmh = Math.min(baseTopKmh, G.speedKmh + accelRate * dt);
      } else {
        G.speedKmh += (baseTopKmh - G.speedKmh) * Math.min(1, dt * 1.9);
      }
      accelNorm = 0.85;
    } else {
      G.reverseHoldTimer = 0;
      const drag = 14 + Math.abs(G.speedKmh) * 0.28;
      if (Math.abs(G.speedKmh) <= drag * dt + 0.12) {
        G.speedKmh = 0;
      } else {
        G.speedKmh -= Math.sign(G.speedKmh) * drag * dt;
      }
    }

    G.braking = braking;
    G.reversing = reversing || G.speedKmh < -0.4;
    G.boosting = canBoost;

    speedMps = G.speedKmh / 3.6;
    const minDist = Math.max(-18, G.maxRoadDist - 24);
    G.roadDist = Math.max(minDist, G.roadDist + speedMps * dt);
    if (G.roadDist === minDist && G.speedKmh < 0) {
      G.speedKmh = 0;
      speedMps = 0;
    }

    if (G.roadDist > G.maxRoadDist) {
      const gain = G.roadDist - G.maxRoadDist;
      G.maxRoadDist = G.roadDist;
      const scoreMult = 1 + G.combo * 0.25 + (canBoost ? 0.45 : 0);
      G.score += gain * 2.4 * scoreMult;
    }

    splineRoad.sampleAt(G.roadDist, playerRoadScratch);
    const absKmh = Math.abs(G.speedKmh);
    const dirSign = G.speedKmh >= -0.05 ? 1 : -1;
    const steerAuthority = clamp(absKmh / 10, 0, 1);
    const lateralSpeed = (8.8 + (absKmh / 128) * 4.2) * steerAuthority;
    const targetLatVel = G.steerSmooth * lateralSpeed * dirSign;
    G.lateralVel += (targetLatVel - G.lateralVel) * Math.min(1, dt * 10.5);
    G.lateral = clamp(G.lateral + G.lateralVel * dt, -ROAD_HALF_CLAMP, ROAD_HALF_CLAMP);

    G.motoPos.set(
      playerRoadScratch.x + playerRoadScratch.rx * G.lateral,
      playerRoadScratch.y,
      playerRoadScratch.z + playerRoadScratch.rz * G.lateral
    );
    const slipYaw = Math.atan2(G.lateralVel, Math.max(10, Math.abs(speedMps) + 5)) * dirSign;
    G.motoYaw = playerRoadScratch.yaw - clamp(slipYaw, -0.22, 0.22);
    G.roadPitch = Math.atan(playerRoadScratch.slope);

    const targetBank = clamp(-G.steerSmooth * 0.34 * steerAuthority, -0.36, 0.36);
    G.bankRoll += (targetBank - G.bankRoll) * Math.min(1, dt * 11);

    // Fuel consumption (tiny idle sip at standstill, extra burn during Boost!)
    const fuelDrain =
      absKmh < 0.8
        ? 0.22 * dt
        : (2.15 + (canBoost ? 2.45 : 0) + (absKmh / 128) * 1.35) * dt;
    G.fuel = Math.max(0, G.fuel - fuelDrain);

    if (G.fuel <= 25 && G.fuel > 0) {
      audio.playLowFuelBeep();
    }
    if (G.comboTimer > 0) {
      G.comboTimer -= dt;
      if (G.comboTimer <= 0) G.combo = 0;
    }
    if (G.invulnTimer > 0) {
      G.invulnTimer = Math.max(0, G.invulnTimer - dt);
    }

    G.spawnTimer -= dt * corridor.spawnRate;
    if (G.spawnTimer <= 0 && absKmh > 6) {
      spawnTrafficWave();
      G.spawnTimer = 0.85 + Math.random() * 0.65;
    }

    G.fuelSpawnTimer -= dt;
    const fuelInterval = G.fuel < 35 ? 3.8 : 6.2;
    if (G.fuelSpawnTimer <= 0 && absKmh > 6) {
      spawnFuelCan();
      G.fuelSpawnTimer = fuelInterval + Math.random() * 1.8;
    }

    if (
      G.endless &&
      Math.floor(Math.max(0, G.roadDist) / 1200) !== Math.floor(Math.max(0, G.roadDist - Math.max(0, speedMps * dt)) / 1200)
    ) {
      applyCorridorAtmosphere();
      showBanner(corridorDisplayName(currentCorridor(), G.lang), 2.2);
    }

    if (G.fuel <= 0) {
      endRun('fuel');
      return;
    }
    if (!G.endless && G.roadDist >= corridor.targetDist) {
      endRun('cleared');
      return;
    }

    persistProgress(false);
  } else if (G.phase === 'ready') {
    G.speedKmh = 52;
    speedMps = G.speedKmh / 3.6;
    G.roadDist += speedMps * dt;
    const steerDemo = Math.sin(G.elapsed * 0.72) * 0.42;
    G.steerSmooth += (steerDemo - G.steerSmooth) * Math.min(1, dt * 5);
    G.lateral = Math.sin(G.elapsed * 0.52) * 2.1;

    splineRoad.sampleAt(G.roadDist, playerRoadScratch);
    G.motoPos.set(
      playerRoadScratch.x + playerRoadScratch.rx * G.lateral,
      playerRoadScratch.y,
      playerRoadScratch.z + playerRoadScratch.rz * G.lateral
    );
    G.motoYaw = playerRoadScratch.yaw - steerDemo * 0.08;
    G.roadPitch = Math.atan(playerRoadScratch.slope);
    G.bankRoll += (clamp(-G.steerSmooth * 0.28, -0.32, 0.32) - G.bankRoll) * Math.min(1, dt * 7);

    G.spawnTimer -= dt;
    if (G.spawnTimer <= 0) {
      spawnTrafficWave();
      G.spawnTimer = 1.65;
    }
  } else {
    speedMps = 0;
  }

  chunkStreamer.update(G.roadDist);

  // Update RallySuspension4W adapted for motorcycle wheelbase
  suspension.update(dt, {
    wx: G.motoPos.x,
    wz: G.motoPos.z,
    yaw: G.motoYaw,
    steer: G.steerSmooth,
    accel: accelNorm,
    brake: G.braking ? 1 : 0,
    speed: speedMps,
    sampleGroundY: sampleRoadSurfaceY,
    enabled: fx.pbr,
  });

  const frontBounce = (suspension.wheelBounces[0] + suspension.wheelBounces[1]) * 0.5;
  const rearBounce = (suspension.wheelBounces[2] + suspension.wheelBounces[3]) * 0.5;

  playerRig.root.position.copy(G.motoPos);
  playerRig.root.rotation.set(G.roadPitch, G.motoYaw, 0, 'YXZ');

  const blinkHidden = G.invulnTimer > 0 && Math.floor(G.invulnTimer * 14) % 2 === 0;
  playerRig.update(dt, {
    speedMps,
    steer: G.steerSmooth,
    roll: G.bankRoll + suspension.roll * 0.28,
    pitch: suspension.pitch,
    heave: suspension.heave * 0.55,
    frontBounce,
    rearBounce,
    braking: G.phase === 'playing' && G.braking,
    reversing: G.phase === 'playing' && G.reversing,
    boosting: G.phase === 'playing' && G.boosting,
    blinkHidden,
  });

  if (G.phase !== 'paused') {
    updatePuddlesAndRipples(dt);
  }

  // Update Water Shader bike headlights & taillights uniform projection
  const fwdX = -Math.sin(G.motoYaw);
  const fwdZ = -Math.cos(G.motoYaw);
  const rightX = Math.cos(G.motoYaw);
  const rightZ = -Math.sin(G.motoYaw);

  wetOverlayMat.uniforms.uCarPos.value.copy(G.motoPos);
  wetOverlayMat.uniforms.uCarFwd.value.set(fwdX, 0, fwdZ).normalize();
  wetOverlayMat.uniforms.uBrakeBoost.value = G.braking ? 1.0 : 0.0;
  puddleWaterMat.uniforms.uCarPos.value.copy(G.motoPos);
  puddleWaterMat.uniforms.uCarFwd.value.set(fwdX, 0, fwdZ).normalize();
  puddleWaterMat.uniforms.uBrakeBoost.value = G.braking ? 1.0 : 0.0;

  // World-Space Camera Update (Ready Showcase / Chase Cam / Clean Rider-Cockpit Cam)
  if (G.phase === 'ready') {
    const orbitRight = Math.sin(G.elapsed * 0.48) * 1.4;
    camTargetPos.set(
      G.motoPos.x - fwdX * 5.3 + rightX * orbitRight,
      G.motoPos.y + 2.55,
      G.motoPos.z - fwdZ * 5.3 + rightZ * orbitRight
    );
    if (!G.cameraSnapped) {
      camera.position.copy(camTargetPos);
      G.cameraSnapped = true;
    } else {
      camera.position.lerp(camTargetPos, 1 - Math.exp(-6.0 * dt));
    }
    splineRoad.sampleAt(G.roadDist + 24, aheadCamScratch);
    camLookTarget.set(
      aheadCamScratch.x + aheadCamScratch.rx * (G.lateral * 0.45),
      aheadCamScratch.y + 1.25,
      aheadCamScratch.z + aheadCamScratch.rz * (G.lateral * 0.45)
    );
    camera.up.copy(worldUpVec);
    camera.lookAt(camLookTarget);
    if (Math.abs(camera.fov - 58) > 0.1) {
      camera.fov += (58 - camera.fov) * Math.min(1, dt * 6);
      camera.updateProjectionMatrix();
    }
  } else {
    const absKmh = Math.abs(G.speedKmh);
    const speedRatio = clamp((absKmh - 42) / 86, 0, 1);
    const baseFov = G.cameraMode === 'rider' ? 64 : 60;
    const targetFov = fx.raingrade ? baseFov + speedRatio * 9 + (G.boosting ? 3 : 0) : baseFov;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6.5);
      camera.updateProjectionMatrix();
    }

    if (G.cameraMode === 'rider') {
      playerRig.root.updateMatrixWorld(true);
      // Positioned cleanly at rider visor height over turning handlebars, glowing dash, mirrors & translucent windscreen
      riderEyeWorld.set(0, 1.35, 0.04);
      playerRig.leanGroup.localToWorld(riderEyeWorld);
      if (riderEyeWorld.y < G.motoPos.y + 0.95) {
        riderEyeWorld.y = G.motoPos.y + 0.95;
      }

      riderLookWorld.set(0, 1.16, -28.0);
      playerRig.leanGroup.localToWorld(riderLookWorld);

      riderUpWorld.set(0, 1, 0).transformDirection(playerRig.leanGroup.matrixWorld);
      riderUpWorld.lerp(worldUpVec, 0.58).normalize();

      camera.position.copy(riderEyeWorld);
      camera.up.copy(riderUpWorld);
      camera.lookAt(riderLookWorld);
    } else {
      splineRoad.sampleAt(G.roadDist + 24, aheadCamScratch);
      const camDist = 5.05 + (G.boosting ? 0.45 : 0) - (G.braking ? 0.25 : 0);
      const camHeight = 2.66 + (G.boosting ? -0.14 : 0);
      const lateralShift = G.steerSmooth * 0.42;

      camTargetPos.set(
        G.motoPos.x - fwdX * camDist + rightX * lateralShift,
        G.motoPos.y + camHeight + suspension.heave * 0.35,
        G.motoPos.z - fwdZ * camDist + rightZ * lateralShift
      );
      if (!G.cameraSnapped) {
        camera.position.copy(camTargetPos);
        G.cameraSnapped = true;
      } else {
        camera.position.lerp(camTargetPos, 1 - Math.exp(-9.5 * dt));
      }

      const camRoadY = sampleRoadSurfaceY(camera.position.x, camera.position.z);
      if (camera.position.y < camRoadY + 1.1) {
        camera.position.y = camRoadY + 1.1;
      }

      camLookTarget.set(
        aheadCamScratch.x + aheadCamScratch.rx * (G.lateral * 0.58),
        aheadCamScratch.y + 1.3 + suspension.pitch * 1.2,
        aheadCamScratch.z + aheadCamScratch.rz * (G.lateral * 0.58)
      );

      const bank = clamp(G.bankRoll * 0.16, -0.06, 0.06);
      camera.up.set(Math.sin(bank) * rightX, Math.cos(bank), Math.sin(bank) * rightZ).normalize();
      camera.lookAt(camLookTarget);
    }
  }

  // Sync Atmospheric Sky Dome, Volumetric Clouds, Directional Light Target (NO specular blowout!), & 3D Rain
  skyDome.update(camera.position, G.elapsed, { lightningFlash: G.lightningFlash });
  cloudLayer.update(dt, G.motoPos, G.lightningFlash);

  keyLight.position.set(G.motoPos.x + 16, G.motoPos.y + 34, G.motoPos.z + 18);
  keyLight.target.position.copy(G.motoPos);
  keyLight.target.updateMatrixWorld();

  backFillLight.position.set(G.motoPos.x - 16, G.motoPos.y + 14, G.motoPos.z - 22);
  backFillLight.target.position.copy(G.motoPos);
  backFillLight.target.updateMatrixWorld();

  if (G.phase !== 'paused') {
    updateDynamicOverlays(dt);
    rainSystem.mesh.position.set(G.motoPos.x, G.motoPos.y - 1.5, G.motoPos.z);
    rainSystem.mesh.rotation.y = G.motoYaw;
    rainSystem.update(dt, 0, 0, Math.max(8, Math.abs(speedMps) * 0.85));
  }

  audio.updateEngine({
    speedKmh: Math.abs(G.speedKmh),
    boosting: G.phase === 'playing' && G.boosting,
    braking: G.phase === 'playing' && G.braking,
    rainIntensity: fx.raingrade ? corridor.rainScale : 0.15,
    active: G.phase === 'playing',
  });
}

function renderFrame() {
  const wantPlanar = Boolean(fx.reflections);
  const didPlanar = wantPlanar
    ? planarReflector.update(scene, camera, planarHideList, G.motoPos.y + 0.02)
    : false;
  wetOverlayMat.uniforms.uRealPlanar.value = didPlanar ? 1.0 : 0.0;
  puddleWaterMat.uniforms.uRealPlanar.value = didPlanar ? 1.0 : 0.0;
  bloomPass.render(scene, camera);
}

// =========================================================================
// Public Automated Telemetry & Control API (window.__GA__)
// =========================================================================
function getState() {
  const corridor = currentCorridor();
  const rStats = getActiveSceneStats();
  const ikTel = playerRig.getIkTelemetry();
  const dpad = readDpadSnapshot();
  const distM = Math.max(0, Math.floor(G.roadDist));

  return {
    phase: G.phase,
    corridor: G.corridorIdx + 1,
    corridorId: corridor.id,
    corridorName: corridor.en,
    endless: G.endless,
    lang: G.lang,
    score: Math.floor(G.score),
    bestScore: saveData.bestScore,
    distanceM: distM,
    distance: distM,
    targetDistance: G.endless ? 0 : corridor.targetDist,
    speedKmh: Math.round(G.speedKmh),
    motoPos: {
      x: Number(G.motoPos.x.toFixed(3)),
      y: Number(G.motoPos.y.toFixed(3)),
      z: Number(G.motoPos.z.toFixed(3)),
    },
    motoYaw: Number(G.motoYaw.toFixed(4)),
    autoGas: G.autoGas,
    cameraMode: G.cameraMode,
    fuel: Math.round(G.fuel),
    integrity: Math.round(G.integrity),
    combo: G.combo,
    maxCombo: G.maxCombo,
    nearMisses: G.nearMisses,
    ikActive: ikTel.ikActive,
    ikFinite: ikTel.ikFinite,
    ikHandsErr: Math.max(ikTel.leftHandGripErr, ikTel.rightHandGripErr),
    ikBootsErr: Math.max(ikTel.leftBootPegErr, ikTel.rightBootPegErr),
    scarfWind: ikTel.scarfWind,
    scarfTipZ: ikTel.scarfTipZ,
    dpadVector: {
      x: dpad.x,
      y: dpad.y,
      mag: dpad.mag,
      active: Boolean(dpad.active),
    },
    fx: { ...fx },
    quality: qualityProfile.tier,
    drawCalls: rStats.calls,
    triangles: rStats.triangles,
    propsCount: G.activeInstances,
    recycledInstances: G.activeInstances,
    recycledTotal: G.recycledTotal,
    fps: G.fps,
  };
}

function getStats() {
  const rStats = getActiveSceneStats();
  return {
    ...saveData,
    activeInstances: G.activeInstances,
    propsCount: G.activeInstances,
    recycledTotal: G.recycledTotal,
    drawCalls: rStats.calls,
    triangles: rStats.triangles,
    quality: qualityProfile.tier,
    fps: G.fps,
    fx: { ...fx },
  };
}

// =========================================================================
// Touch, Keyboard & UI Bindings
// =========================================================================
function bindTouchButton(selector, keyName) {
  const el = document.querySelector(selector);
  if (!el) return;
  const activeIds = new Set();

  const down = (e) => {
    if (e && e.cancelable) e.preventDefault();
    audio.unlock();
    activeIds.add(e && e.pointerId !== undefined ? e.pointerId : 0);
    touchInput[keyName] = true;
    el.classList.add('is-pressed');
  };
  const up = (e) => {
    if (e && e.cancelable) e.preventDefault();
    activeIds.delete(e && e.pointerId !== undefined ? e.pointerId : 0);
    if (activeIds.size === 0) {
      touchInput[keyName] = false;
      el.classList.remove('is-pressed');
    }
  };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('lostpointercapture', up);
}

bindTouchButton('[data-touch="left"]', 'left');
bindTouchButton('[data-touch="right"]', 'right');
bindTouchButton('[data-touch="up"]', 'up');
bindTouchButton('[data-touch="down"]', 'down');
bindTouchButton('[data-touch="accel"]', 'accel');
bindTouchButton('[data-touch="brake"]', 'brake');
bindTouchButton('[data-touch="boost"]', 'boost');

function syncTouchVisibility() {
  const isTouch =
    (window.GamesParkLandscape && window.GamesParkLandscape.isTouchDevice()) ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
    (navigator.maxTouchPoints || 0) > 0;
  document.body.classList.toggle('touch-visible', Boolean(isTouch));
}

function clearAllInputs() {
  keyInput.left = false;
  keyInput.right = false;
  keyInput.accel = false;
  keyInput.brake = false;
  keyInput.boost = false;
  touchInput.left = false;
  touchInput.right = false;
  touchInput.up = false;
  touchInput.down = false;
  touchInput.accel = false;
  touchInput.brake = false;
  touchInput.boost = false;
}

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (
    code === 'ArrowLeft' ||
    code === 'ArrowRight' ||
    code === 'ArrowUp' ||
    code === 'ArrowDown' ||
    code === 'Space'
  ) {
    if (G.phase === 'playing') e.preventDefault();
  }

  if (code === 'ArrowLeft' || code === 'KeyA') keyInput.left = true;
  else if (code === 'ArrowRight' || code === 'KeyD') keyInput.right = true;
  else if (code === 'ArrowUp' || code === 'KeyW') keyInput.accel = true;
  else if (code === 'ArrowDown' || code === 'KeyS') keyInput.brake = true;
  else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
    keyInput.boost = true;
  } else if (code === 'KeyG' && !e.repeat) {
    setAutoGas(!G.autoGas);
    showToast(I18N[G.lang].autoGasToast(G.autoGas), 1.0);
  } else if (code === 'KeyC' && !e.repeat) {
    setCameraMode(G.cameraMode === 'chase' ? 'rider' : 'chase');
    showToast(I18N[G.lang].camToast(G.cameraMode), 1.0);
  } else if (code === 'KeyP' || code === 'Escape') {
    if (G.phase === 'playing') {
      if (pauseCorridorLabel) pauseCorridorLabel.textContent = corridorDisplayName(currentCorridor(), G.lang);
      setPhase('paused');
    } else if (G.phase === 'paused') {
      setPhase('playing');
    }
  } else if (code === 'KeyM') {
    audio.setMuted(!audio.muted);
    syncAudioButton();
    saveData = storage.save({ ...saveData, muted: audio.muted, lastPlayed: Date.now() });
  } else if (code === 'KeyL') {
    setLang(G.lang === 'en' ? 'bn' : 'en');
  } else if (code === 'KeyR' && G.phase !== 'ready') {
    startRun();
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'ArrowLeft' || code === 'KeyA') keyInput.left = false;
  else if (code === 'ArrowRight' || code === 'KeyD') keyInput.right = false;
  else if (code === 'ArrowUp' || code === 'KeyW') keyInput.accel = false;
  else if (code === 'ArrowDown' || code === 'KeyS') keyInput.brake = false;
  else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') keyInput.boost = false;
});

window.addEventListener('blur', clearAllInputs);

if (btnStart) btnStart.addEventListener('click', () => startRun({ endless: false }));
if (btnEndless) btnEndless.addEventListener('click', () => startRun({ endless: true }));
if (btnAutoGas) {
  btnAutoGas.addEventListener('click', () => {
    audio.unlock();
    setAutoGas(!G.autoGas);
    showToast(I18N[G.lang].autoGasToast(G.autoGas), 1.0);
  });
}
if (btnCam) {
  btnCam.addEventListener('click', () => {
    audio.unlock();
    setCameraMode(G.cameraMode === 'chase' ? 'rider' : 'chase');
    showToast(I18N[G.lang].camToast(G.cameraMode), 1.0);
  });
}
if (btnLang) btnLang.addEventListener('click', () => setLang(G.lang === 'en' ? 'bn' : 'en'));
if (btnReadyLang) btnReadyLang.addEventListener('click', () => setLang(G.lang === 'en' ? 'bn' : 'en'));
if (btnMute) {
  btnMute.addEventListener('click', () => {
    audio.unlock();
    audio.setMuted(!audio.muted);
    syncAudioButton();
    saveData = storage.save({ ...saveData, muted: audio.muted, lastPlayed: Date.now() });
  });
}
if (btnPause) {
  btnPause.addEventListener('click', () => {
    if (G.phase === 'playing') {
      if (pauseCorridorLabel) pauseCorridorLabel.textContent = corridorDisplayName(currentCorridor(), G.lang);
      setPhase('paused');
    }
  });
}
if (btnRestart) btnRestart.addEventListener('click', () => startRun());
if (btnResume) btnResume.addEventListener('click', () => setPhase('playing'));
if (btnPauseRestart) btnPauseRestart.addEventListener('click', () => startRun());
if (btnPauseReset) btnPauseReset.addEventListener('click', () => resetToTitle());
if (btnEndNext) btnEndNext.addEventListener('click', () => startRun({ corridor: G.corridorIdx + 1, endless: false }));
if (btnEndRestart) btnEndRestart.addEventListener('click', () => startRun());
if (btnEndReset) btnEndReset.addEventListener('click', () => resetToTitle());

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearAllInputs();
    if (G.phase === 'playing') {
      if (pauseCorridorLabel) pauseCorridorLabel.textContent = corridorDisplayName(currentCorridor(), G.lang);
      setPhase('paused');
    }
    audio.setPaused(true);
    persistProgress(true);
  } else {
    audio.setPaused(G.phase === 'paused');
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
    G.contextLost = true;
    clearAllInputs();
    if (G.phase === 'playing') setPhase('paused');
  },
  () => {
    G.contextLost = false;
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
  bestScore: Math.max(saveData.bestScore, Math.floor(G.score)),
  bestDistance: Math.max(saveData.bestDistance, Math.floor(G.maxRoadDist)),
  bestCombo: Math.max(saveData.bestCombo, G.maxCombo),
  lang: G.lang,
  muted: audio.muted,
  lastPlayed: Date.now(),
}));

// =========================================================================
// Main Render Loop & Teardown
// =========================================================================
let lastFrameTime = 0;
let hudTickAccum = 0;
let rafId = 0;

function animate(now) {
  rafId = requestAnimationFrame(animate);
  if (G.contextLost) return;

  if (!lastFrameTime) lastFrameTime = now;
  const rawDt = (now - lastFrameTime) / 1000;
  lastFrameTime = now;
  const dt = Math.min(0.05, Math.max(0.001, rawDt));

  if (fpsGovernor && G.phase === 'playing') {
    G.fps = Math.round(fpsGovernor.sample(rawDt));
  } else if (rawDt > 0 && rawDt < 0.25) {
    G.fps = Math.round(G.fps * 0.9 + (1 / rawDt) * 0.1);
  }

  stepSimulation(dt);
  renderFrame();

  const speedRatio = clamp((Math.abs(G.speedKmh) - 42) / 86, 0, 1);
  screenFx.render(dt, {
    motionBlur: fx.raingrade && G.phase === 'playing' && (G.boosting || speedRatio > 0.52),
    windshieldDrops: fx.raingrade,
    colorGrading: fx.raingrade,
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
  reset: (opts) => resetToTitle(opts),
  getStats,
  setFxAll,
  toggleFx,
  setAutoGas,
  setCameraMode,
  setLang,
  setCorridor,
  _stepForTest: (dt) => {
    stepSimulation(dt);
    syncHud();
    return getState();
  },
  _setInputForTest: (patch) => {
    if (patch && typeof patch === 'object') {
      Object.assign(keyInput, patch.key || {});
      Object.assign(touchInput, patch.touch || {});
    }
  },
};

syncTouchVisibility();
syncAudioButton();
applyLanguageUi();
applyFxVisuals();
resize();
resetPlayerAtStart(50);
setPhase('ready');
syncHud();

void storage.hydrate((recovered) => {
  saveData = recovered;
  G.lang = saveData.lang || 'en';
  G.corridorIdx = Math.max(0, Math.min(TOTAL_CORRIDORS - 1, saveData.currentStage - 1));
  activeCorridorIdx = G.corridorIdx;
  splineRoad = createCorridorSpline(activeCorridorIdx);
  audio.setMuted(saveData.muted);
  syncAudioButton();
  applyLanguageUi();
  chunkStreamer.reset(G.roadDist);
  applyCorridorAtmosphere();
});

window.__GA_READY__ = true;
rafId = requestAnimationFrame(animate);

window.addEventListener('beforeunload', () => {
  if (rafId) cancelAnimationFrame(rafId);
  screenFx.dispose();
  rainSystem.dispose();
  skyDome.dispose();
  cloudLayer.dispose();
  planarReflector.dispose();
  bloomPass.dispose();
  playerRig.dispose();
  chunkStreamer.forEachSlot((slot) => {
    slot.roadGeo.dispose();
    slot.wetOverlayGeo.dispose();
    slot.sidewalkLeftGeo.dispose();
    slot.sidewalkRightGeo.dispose();
  });
  roadPbrMat.dispose();
  roadFlatMat.dispose();
  sidewalkPbrMat.dispose();
  sidewalkFlatMat.dispose();
  wetOverlayMat.dispose();
  puddleWaterMat.dispose();
  potholeMat.dispose();
  renderer.dispose();
});
