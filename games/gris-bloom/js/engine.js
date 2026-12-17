// GRIS: Watercolor Bloom — Pure Simulation Engine, Physics & 4 Handcrafted Chapters
// Deterministic fixed-step platformer physics: coyote time, jump buffering,
// Star-Wing double-jump & glide, Heavy Geometric Stone Block (wind anchor + floor smash),
// Resonance Chime pulse, Color Restoration Spectrum (5 blooms), and flowing cloth ribbon.

export const FIXED_DT = 1 / 60;
export const WORLD_HEIGHT = 760;

export const BLOOM_SPECTRUM = [
  { id: 0, name: 'Monochrome Ivory & Ink', short: 'Ivory', color: '#3a3438' },
  { id: 1, name: 'Crimson Rose', short: 'Crimson', color: '#cf3654' },
  { id: 2, name: 'Emerald Forest', short: 'Emerald', color: '#53907c' },
  { id: 3, name: 'Azure Sky', short: 'Azure', color: '#4d8ec4' },
  { id: 4, name: 'Celestial Gold', short: 'Gold', color: '#e2a43b' },
];

export const CHAPTER_DEFS = [
  {
    index: 0,
    stage: 1,
    roman: 'I',
    id: 'silent-ruins',
    name: 'Silent Ruins',
    paletteLabel: 'Ivory → Crimson Rose',
    washGradient: 'linear-gradient(90deg, #9a9189, #cf3654)',
    startBloom: 0,
    targetBloom: 1,
    orbsRequired: 3,
    width: 3000,
    hasWindstorms: false,
    windCycle: { calm: 99, warn: 1.8, active: 2.8, force: 0 },
    spawn: { x: 120, y: 492 },
    altar: { x: 2780, y: 520 },
    bridge: { x: 2260, y: 520, w: 300, h: 16 },
    platforms: [
      { x: 0, y: 540, w: 540, h: 240, kind: 'terrain' },
      { x: 560, y: 470, w: 280, h: 310, kind: 'ruin' },
      { x: 840, y: 510, w: 120, h: 26, kind: 'slab' },
      { x: 1120, y: 510, w: 420, h: 26, kind: 'slab' },
      // Crypt beneath cracked floor #1
      { x: 890, y: 510, w: 30, h: 160, kind: 'wall' },
      { x: 910, y: 650, w: 345, h: 130, kind: 'terrain' },
      { x: 1245, y: 536, w: 30, h: 134, kind: 'wall' },
      // Elevated rose arch
      { x: 1410, y: 385, w: 210, h: 22, kind: 'arch' },
      // Glide stepping stone over chasm
      { x: 1675, y: 495, w: 95, h: 22, kind: 'arch' },
      // Temple terrace + upper ledge
      { x: 1860, y: 520, w: 400, h: 260, kind: 'terrain' },
      { x: 1960, y: 390, w: 195, h: 22, kind: 'arch' },
      // Crimson Sanctuary platform
      { x: 2560, y: 520, w: 440, h: 260, kind: 'sanctuary' },
    ],
    crackedFloors: [
      { id: 'c1_f1', x: 960, y: 510, w: 160, h: 26 },
    ],
    updrafts: [
      { x: 1034, y: 440, w: 80, h: 210 },
    ],
    orbs: [
      { id: 'c1_o1', x: 340, y: 498, secret: false },
      { id: 'c1_o2', x: 980, y: 598, secret: true },
      { id: 'c1_o3', x: 1515, y: 326, secret: false },
      { id: 'c1_o4', x: 1722, y: 420, secret: false },
      { id: 'c1_o5', x: 2055, y: 332, secret: false },
      { id: 'c1_o6', x: 2410, y: 446, secret: false },
    ],
  },
  {
    index: 1,
    stage: 2,
    roman: 'II',
    id: 'windblown-desert',
    name: 'Windblown Desert',
    paletteLabel: 'Crimson → Emerald',
    washGradient: 'linear-gradient(90deg, #cf3654, #53907c)',
    startBloom: 1,
    targetBloom: 2,
    orbsRequired: 3,
    width: 3320,
    hasWindstorms: true,
    windCycle: { calm: 5.4, warn: 1.8, active: 3.0, force: 520 },
    spawn: { x: 120, y: 492 },
    altar: { x: 3090, y: 470 },
    bridge: { x: 2560, y: 470, w: 300, h: 16 },
    platforms: [
      { x: 0, y: 540, w: 560, h: 240, kind: 'terrain' },
      { x: 640, y: 510, w: 380, h: 270, kind: 'ruin' },
      { x: 780, y: 405, w: 155, h: 22, kind: 'arch' },
      // Desert well #1 with cracked roof
      { x: 1090, y: 520, w: 120, h: 26, kind: 'slab' },
      { x: 1360, y: 520, w: 160, h: 26, kind: 'slab' },
      { x: 1135, y: 520, w: 30, h: 155, kind: 'wall' },
      { x: 1155, y: 655, w: 345, h: 125, kind: 'terrain', sheltered: true },
      { x: 1490, y: 546, w: 30, h: 130, kind: 'wall' },
      // Twin monoliths
      { x: 1620, y: 480, w: 300, h: 300, kind: 'ruin' },
      { x: 2020, y: 440, w: 240, h: 26, kind: 'slab' },
      { x: 2410, y: 440, w: 150, h: 26, kind: 'slab' },
      // Desert canyon vault #2
      { x: 2180, y: 440, w: 30, h: 165, kind: 'wall' },
      { x: 2200, y: 585, w: 350, h: 195, kind: 'terrain', sheltered: true },
      { x: 2535, y: 466, w: 28, h: 140, kind: 'wall' },
      // Emerald Sanctuary
      { x: 2860, y: 470, w: 460, h: 310, kind: 'sanctuary' },
    ],
    crackedFloors: [
      { id: 'c2_f1', x: 1210, y: 520, w: 150, h: 26 },
      { id: 'c2_f2', x: 2260, y: 440, w: 150, h: 26 },
    ],
    updrafts: [
      { x: 1276, y: 445, w: 80, h: 210 },
      { x: 2326, y: 368, w: 80, h: 217 },
    ],
    orbs: [
      { id: 'c2_o1', x: 370, y: 498, secret: false },
      { id: 'c2_o2', x: 856, y: 346, secret: false },
      { id: 'c2_o3', x: 1228, y: 604, secret: true },
      { id: 'c2_o4', x: 1770, y: 416, secret: false },
      { id: 'c2_o5', x: 2278, y: 534, secret: true },
      { id: 'c2_o6', x: 2710, y: 398, secret: false },
    ],
  },
  {
    index: 2,
    stage: 3,
    roman: 'III',
    id: 'botanical-sanctuary',
    name: 'Botanical Sanctuary',
    paletteLabel: 'Emerald → Azure Sky',
    washGradient: 'linear-gradient(90deg, #53907c, #4d8ec4)',
    startBloom: 2,
    targetBloom: 3,
    orbsRequired: 4,
    width: 3440,
    hasWindstorms: false,
    windCycle: { calm: 99, warn: 1.8, active: 2.8, force: 0 },
    spawn: { x: 120, y: 512 },
    altar: { x: 3250, y: 420 },
    bridge: { x: 2740, y: 420, w: 300, h: 16 },
    platforms: [
      { x: 0, y: 560, w: 520, h: 220, kind: 'terrain' },
      // Lower garden & high geometric canopy #1
      { x: 620, y: 560, w: 420, h: 220, kind: 'terrain' },
      { x: 690, y: 350, w: 270, h: 24, kind: 'canopy' },
      // Mid canopy deck with elevated cracked seal
      { x: 1180, y: 390, w: 300, h: 24, kind: 'canopy' },
      { x: 1630, y: 390, w: 135, h: 24, kind: 'canopy' },
      // Sunken emerald shrine below cracked seal
      { x: 1365, y: 580, w: 390, h: 200, kind: 'terrain' },
      // Grand botanical chasm safety terrace & high canopy #2
      { x: 1825, y: 550, w: 410, h: 230, kind: 'terrain' },
      { x: 1990, y: 300, w: 270, h: 24, kind: 'canopy' },
      // Ascending sanctuary terrace
      { x: 2480, y: 420, w: 260, h: 360, kind: 'ruin' },
      // Azure Sanctuary
      { x: 3040, y: 420, w: 400, h: 360, kind: 'sanctuary' },
    ],
    crackedFloors: [
      { id: 'c3_f1', x: 1480, y: 390, w: 150, h: 24 },
    ],
    updrafts: [
      { x: 555, y: 245, w: 110, h: 340 },
      { x: 1546, y: 310, w: 82, h: 270 },
      { x: 1850, y: 210, w: 110, h: 355 },
      { x: 2325, y: 240, w: 110, h: 360 },
    ],
    orbs: [
      { id: 'c3_o1', x: 350, y: 518, secret: false },
      { id: 'c3_o2', x: 825, y: 288, secret: false },
      { id: 'c3_o3', x: 1095, y: 312, secret: false },
      { id: 'c3_o4', x: 1485, y: 524, secret: true },
      { id: 'c3_o5', x: 2125, y: 238, secret: false },
      { id: 'c3_o6', x: 2605, y: 355, secret: false },
      { id: 'c3_o7', x: 2890, y: 346, secret: false },
    ],
  },
  {
    index: 3,
    stage: 4,
    roman: 'IV',
    id: 'starlight-spire',
    name: 'Starlight Spire',
    paletteLabel: 'Azure → Celestial Gold',
    washGradient: 'linear-gradient(90deg, #4d8ec4, #e2a43b)',
    startBloom: 3,
    targetBloom: 4,
    orbsRequired: 4,
    width: 3600,
    hasWindstorms: true,
    windCycle: { calm: 6.8, warn: 1.8, active: 2.5, force: 470 },
    spawn: { x: 120, y: 512 },
    altar: { x: 3420, y: 300 },
    bridge: { x: 2940, y: 300, w: 300, h: 16 },
    platforms: [
      { x: 0, y: 560, w: 540, h: 220, kind: 'terrain' },
      { x: 610, y: 485, w: 270, h: 295, kind: 'ruin' },
      { x: 940, y: 425, w: 240, h: 355, kind: 'ruin' },
      // Cracked Altar Vault
      { x: 1240, y: 450, w: 120, h: 26, kind: 'slab' },
      { x: 1510, y: 450, w: 165, h: 26, kind: 'slab' },
      { x: 1280, y: 450, w: 28, h: 170, kind: 'wall' },
      { x: 1295, y: 605, w: 360, h: 175, kind: 'terrain', sheltered: true },
      { x: 1645, y: 476, w: 28, h: 145, kind: 'wall' },
      // Skyward Spire Balconies
      { x: 1900, y: 330, w: 300, h: 28, kind: 'arch' },
      { x: 2290, y: 350, w: 270, h: 28, kind: 'arch' },
      { x: 2740, y: 300, w: 200, h: 480, kind: 'ruin' },
      // Celestial Gold Summit
      { x: 3240, y: 300, w: 360, h: 480, kind: 'sanctuary' },
    ],
    crackedFloors: [
      { id: 'c4_f1', x: 1360, y: 450, w: 150, h: 26 },
    ],
    updrafts: [
      { x: 1426, y: 375, w: 80, h: 230 },
      { x: 1748, y: 200, w: 112, h: 365 },
      { x: 2605, y: 195, w: 108, h: 310 },
    ],
    orbs: [
      { id: 'c4_o1', x: 360, y: 518, secret: false },
      { id: 'c4_o2', x: 1060, y: 360, secret: false },
      { id: 'c4_o3', x: 1380, y: 554, secret: true },
      { id: 'c4_o4', x: 2050, y: 266, secret: false },
      { id: 'c4_o5', x: 2425, y: 286, secret: false },
      { id: 'c4_o6', x: 2840, y: 235, secret: false },
      { id: 'c4_o7', x: 3090, y: 228, secret: false },
    ],
  },
];

export const TOTAL_CAMPAIGN_ORBS = CHAPTER_DEFS.reduce((acc, c) => acc + c.orbs.length, 0);

// Physics tuning
const MAX_SPEED = 278;
const GROUND_ACCEL = 1900;
const AIR_ACCEL = 1380;
const GROUND_FRICTION = 1800;
const GRAVITY = 1260;
const JUMP_VY = -518;
const DOUBLE_JUMP_VY = -486;
const GLIDE_FALL_MAX = 86;
const HEAVY_SLAM_VY = 780;
const COYOTE_TIME = 0.13;
const JUMP_BUFFER = 0.13;
const CHIME_COOLDOWN = 1.05;

function mulberry32(seed) {
  let a = (seed >>> 0) || 1979;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateChapterProps(def, seed) {
  const rng = mulberry32((seed || 42) + (def.index + 1) * 7919);

  // Monumental far temple monoliths with circular sun cutouts & spire turrets (Reference Frame 2)
  const temples = [];
  for (let x = 140; x < def.width * 0.72; x += 380 + rng() * 240) {
    const w = 150 + rng() * 140;
    const h = 200 + rng() * 170;
    const turrets = [];
    const tCount = 5 + Math.floor(rng() * 5);
    for (let i = 0; i < tCount; i++) {
      turrets.push({
        ox: (i + 0.5) / tCount,
        w: 5 + rng() * 11,
        h: 20 + rng() * 58,
        cap: rng() > 0.5,
      });
    }
    temples.push({
      x,
      y: 350 + rng() * 130,
      w,
      h,
      sunRadius: 20 + rng() * 22,
      eyelets: rng() > 0.3,
      turrets,
      tint: rng(),
    });
  }

  // Midground rose/sage/azure pill-cutout architectural arches (Reference Frame 1)
  const arches = [];
  for (let x = 60; x < def.width * 0.85; x += 210 + rng() * 180) {
    arches.push({
      x,
      y: 60 + rng() * 140,
      w: 88 + rng() * 96,
      h: 260 + rng() * 240,
      cutouts: 1 + Math.floor(rng() * 2),
      alpha: 0.38 + rng() * 0.34,
      tone: Math.floor(rng() * 3),
    });
  }

  // Floating geometric square watercolor canopies on slender ink stems (Reference Frame 1)
  const canopies = [];
  for (let x = 90; x < def.width * 0.92; x += 155 + rng() * 145) {
    const size = 56 + rng() * 84;
    canopies.push({
      x,
      y: 120 + rng() * 270,
      size,
      stemHeight: 190 + rng() * 260,
      alpha: 0.3 + rng() * 0.42,
      layer: rng() > 0.5 ? 1 : 0,
      hasBranch: rng() > 0.35,
      branchDir: rng() > 0.5 ? 1 : -1,
    });
  }

  // Botanical ink candelabra trees & delicate tendrils anchored on platforms
  const flora = [];
  for (const p of def.platforms) {
    if (p.kind === 'wall' || p.w < 110) continue;
    const count = Math.max(1, Math.floor(p.w / 145));
    for (let i = 0; i < count; i++) {
      const fx = p.x + 28 + rng() * Math.max(10, p.w - 56);
      flora.push({
        x: fx,
        y: p.y,
        kind: rng() > 0.48 ? 'candelabra' : 'tendril',
        height: 36 + rng() * 64,
        branches: 2 + Math.floor(rng() * 3),
        swayPhase: rng() * Math.PI * 2,
        bloomGlow: 0,
      });
    }
  }

  // Ink-bird flocks & giant crimson-ink swallow
  const birds = [];
  for (let i = 0; i < 12; i++) {
    birds.push({
      x: rng() * def.width,
      y: 80 + rng() * 240,
      vx: 34 + rng() * 38,
      scale: 0.55 + rng() * 0.55,
      wingPhase: rng() * Math.PI * 2,
      bobAmp: 8 + rng() * 14,
      parallax: 0.35 + rng() * 0.25,
    });
  }

  const giantSwallow = {
    x: 420,
    y: 150,
    baseY: 145,
    vx: 46,
    phase: 0.4,
    diveTimer: 0,
  };

  // Ambient drifting watercolor dust / petals
  const motes = [];
  for (let i = 0; i < 42; i++) {
    motes.push({
      x: rng() * 1400,
      y: rng() * WORLD_HEIGHT,
      r: 1.4 + rng() * 3.2,
      vx: -8 - rng() * 14,
      vy: -6 + rng() * 12,
      phase: rng() * Math.PI * 2,
    });
  }

  return { temples, arches, canopies, flora, birds, giantSwallow, motes };
}

function createCapeNodes(x, y) {
  const nodes = [];
  for (let i = 0; i < 8; i++) {
    nodes.push({ x: x - i * 4.5, y: y + i * 3.8 });
  }
  return nodes;
}

export function createGameState({ seed = 2026, chapterIndex = 0 } = {}) {
  const state = {
    seed,
    status: 'ready', // 'ready' | 'playing' | 'paused' | 'transition' | 'victory'
    chapterIndex: 0,
    score: 0,
    totalOrbsCollected: 0,
    collectedOrbIds: new Set(),
    unlockedBloom: 0,
    visualBloomFrom: 0,
    visualBloomTo: 0,
    bloomBlend: 1,
    elapsedSec: 0,
    cameraX: 0,
    cameraY: 0,
    shakeTimer: 0,
    shakeMag: 0,
    transitionTimer: 0,
    titleShowcase: true,
    chapter: null,
    player: null,
    wind: {
      phase: 'calm', // 'calm' | 'warn' | 'active'
      timer: 4,
      strength: 0,
      anchoredThisGust: false,
      gustRewarded: false,
    },
    chimeWaves: [],
    bloomWaves: [],
    particles: [],
    floatingTexts: [],
    props: null,
    // Track edge triggers for input
    _prevJump: false,
    _prevHeavy: false,
    _prevChime: false,
  };

  loadChapterIntoState(state, chapterIndex, { resetScore: true });
  return state;
}

export function loadChapterIntoState(state, chapterIndex, { resetScore = false } = {}) {
  const idx = Math.max(0, Math.min(CHAPTER_DEFS.length - 1, chapterIndex));
  const def = CHAPTER_DEFS[idx];

  state.chapterIndex = idx;
  if (resetScore) {
    state.score = 0;
    state.collectedOrbIds = new Set();
    state.totalOrbsCollected = 0;
  }

  const startBloom = def.startBloom;
  state.unlockedBloom = Math.max(state.unlockedBloom, startBloom);
  state.visualBloomFrom = startBloom;
  state.visualBloomTo = startBloom;
  state.bloomBlend = 1;
  state.transitionTimer = 0;

  state.chapter = {
    ...def,
    platforms: def.platforms.map((p) => ({ ...p })),
    crackedFloors: def.crackedFloors.map((f) => ({
      ...f,
      broken: false,
      crackProgress: 0,
      shimmer: 0,
    })),
    updrafts: def.updrafts.map((u) => ({ ...u })),
    orbs: def.orbs.map((o) => ({
      ...o,
      collected: state.collectedOrbIds.has(o.id),
      bobPhase: (o.x * 0.017) % (Math.PI * 2),
      highlight: 0,
    })),
    bridge: { ...def.bridge, lit: false, litAnim: 0 },
    altar: { ...def.altar, activated: false, glow: 0 },
  };

  // Count orbs already collected in this chapter
  const chOrbs = state.chapter.orbs.filter((o) => o.collected).length;
  if (chOrbs >= def.orbsRequired) {
    state.chapter.bridge.lit = true;
    state.chapter.bridge.litAnim = 1;
  }

  state.player = {
    x: def.spawn.x,
    y: def.spawn.y,
    w: 24,
    h: 44,
    vx: 0,
    vy: 0,
    facing: 1,
    onGround: false,
    coyoteTimer: 0,
    jumpBuffer: 0,
    jumpsRemaining: 2,
    isGliding: false,
    glideTimer: 0,
    wingOpen: 0,
    isHeavy: false,
    heavyMorph: 0,
    heavySlam: false,
    heavyGroundTimer: 0,
    chimeCooldown: 0,
    safeX: def.spawn.x,
    safeY: def.spawn.y,
    walkCycle: 0,
    cape: createCapeNodes(def.spawn.x + 12, def.spawn.y + 12),
    inUpdraft: false,
    sheltered: false,
  };

  state.wind = {
    phase: 'calm',
    timer: def.hasWindstorms ? Math.min(4.2, def.windCycle.calm) : 99,
    strength: 0,
    anchoredThisGust: false,
    gustRewarded: false,
  };

  state.chimeWaves = [];
  state.bloomWaves = [];
  state.particles = [];
  state.floatingTexts = [];
  state.cameraX = 0;
  state.cameraY = 0;
  state.props = generateChapterProps(def, state.seed);
  state._prevJump = false;
  state._prevHeavy = false;
  state._prevChime = false;
}

function getSolidRects(state) {
  const ch = state.chapter;
  const rects = [];
  for (const p of ch.platforms) rects.push(p);
  for (const f of ch.crackedFloors) {
    if (!f.broken) rects.push({ ...f, isCracked: true, ref: f });
  }
  if (ch.bridge.lit) {
    rects.push({ ...ch.bridge, isBridge: true });
  }
  return rects;
}

function spawnParticles(state, x, y, count, opts = {}) {
  const {
    color = '#f4d27c',
    speedMin = 40,
    speedMax = 160,
    lifeMin = 0.45,
    lifeMax = 1.05,
    sizeMin = 2.5,
    sizeMax = 6,
    gravity = 160,
    spread = Math.PI * 2,
    baseAngle = 0,
    shape = 'circle',
  } = opts;

  for (let i = 0; i < count; i++) {
    const ang = baseAngle + (Math.random() - 0.5) * spread;
    const spd = speedMin + Math.random() * (speedMax - speedMin);
    const maxLife = lifeMin + Math.random() * (lifeMax - lifeMin);
    state.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      size: sizeMin + Math.random() * (sizeMax - sizeMin),
      color,
      life: maxLife,
      maxLife,
      gravity,
      shape,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 6,
    });
  }
  if (state.particles.length > 260) {
    state.particles.splice(0, state.particles.length - 260);
  }
}

export function triggerBloomWave(state, x, y, bloomStage, maxRadius = 1500, isMajor = false) {
  const spec = BLOOM_SPECTRUM[Math.max(0, Math.min(BLOOM_SPECTRUM.length - 1, bloomStage))];
  state.bloomWaves.push({
    x,
    y,
    radius: 14,
    maxRadius,
    speed: isMajor ? 560 : 420,
    color: spec.color,
    bloomStage,
    isMajor,
    alpha: isMajor ? 0.62 : 0.44,
    wobbleSeed: Math.random() * 10,
  });
}

function updateCapePhysics(player, windStrength, dt) {
  const anchorX = player.x + player.w * 0.5;
  const anchorY = player.y + 13;
  const nodes = player.cape;
  nodes[0].x = anchorX;
  nodes[0].y = anchorY;

  const restLen = player.isHeavy ? 2.4 : 5.4;
  const dragX = -player.facing * 18 - windStrength * 140 - player.vx * 0.14;
  const flutter = Math.sin(player.walkCycle * 1.9) * (player.onGround ? 14 : 24);

  for (let i = 1; i < nodes.length; i++) {
    const prev = nodes[i - 1];
    const curr = nodes[i];
    const targetX = prev.x + (dragX * 0.085) - player.facing * (1.2 + i * 0.45);
    const targetY = prev.y + restLen + Math.sin(player.walkCycle * 2.2 - i * 0.7) * (player.isHeavy ? 0.2 : 1.5);
    const stiffness = player.isHeavy ? 24 : 13;
    curr.x += (targetX - curr.x) * Math.min(1, stiffness * dt);
    curr.y += (targetY - curr.y) * Math.min(1, stiffness * dt);
    curr.x += flutter * 0.012 * i * dt * 60 * 0.12;

    // Enforce segment max length
    const dx = curr.x - prev.x;
    const dy = curr.y - prev.y;
    const dist = Math.hypot(dx, dy) || 0.001;
    const maxSeg = restLen * 1.45;
    if (dist > maxSeg) {
      curr.x = prev.x + (dx / dist) * maxSeg;
      curr.y = prev.y + (dy / dist) * maxSeg;
    }
  }
}

export function stepAmbientWorld(state, dt) {
  state.elapsedSec += dt;
  const ch = state.chapter;
  const props = state.props;
  if (!props || !ch) return;

  // Drift ink-bird flocks
  for (const b of props.birds) {
    b.x += b.vx * dt;
    b.wingPhase += dt * (4.6 + b.scale * 1.8);
    if (b.x > ch.width + 180) b.x = -140;
  }

  // Iconic giant ink swallow sweeping glide
  const sw = props.giantSwallow;
  sw.phase += dt * 0.72;
  sw.x += sw.vx * dt;
  sw.y = sw.baseY + Math.sin(sw.phase) * 44;
  if (sw.x > ch.width + 260) sw.x = -240;

  // Drifting watercolor motes
  for (const m of props.motes) {
    m.phase += dt * 1.2;
    m.x += (m.vx - state.wind.strength * 210) * dt;
    m.y += (m.vy + Math.sin(m.phase) * 8) * dt;
    if (m.x < -30) m.x = 1430;
    if (m.y < -20) m.y = WORLD_HEIGHT + 15;
    if (m.y > WORLD_HEIGHT + 20) m.y = -15;
  }

  // Decay botanical bloom glow
  for (const f of props.flora) {
    if (f.bloomGlow > 0) f.bloomGlow = Math.max(0, f.bloomGlow - dt * 0.35);
  }

  // Update bloom palette blend
  if (state.bloomBlend < 1) {
    state.bloomBlend = Math.min(1, state.bloomBlend + dt * 0.58);
  }

  // Expand radial watercolor bloom waves
  for (let i = state.bloomWaves.length - 1; i >= 0; i--) {
    const w = state.bloomWaves[i];
    w.radius += w.speed * dt;
    const ratio = w.radius / w.maxRadius;
    w.alpha = (w.isMajor ? 0.62 : 0.42) * Math.max(0, 1 - ratio * ratio);
    if (w.radius >= w.maxRadius) state.bloomWaves.splice(i, 1);
  }

  // Expand chime rings
  for (let i = state.chimeWaves.length - 1; i >= 0; i--) {
    const cw = state.chimeWaves[i];
    cw.radius += 420 * dt;
    cw.alpha = Math.max(0, 1 - cw.radius / cw.maxRadius);
    if (cw.radius >= cw.maxRadius) state.chimeWaves.splice(i, 1);
  }

  // Update particles
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.life -= dt;
    pt.vy += pt.gravity * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.rot += pt.vrot * dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }

  // Floating subtle notices
  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.life -= dt;
    ft.y -= 28 * dt;
    if (ft.life <= 0) state.floatingTexts.splice(i, 1);
  }

  if (state.shakeTimer > 0) {
    state.shakeTimer = Math.max(0, state.shakeTimer - dt);
  }

  // Gentle cape sway during ready showcase
  if (state.player && state.status !== 'playing') {
    state.player.walkCycle += dt * 1.4;
    updateCapePhysics(state.player, 0.12, dt);
  }
}

export function stepSimulation(state, input, dt = FIXED_DT) {
  const events = [];
  stepAmbientWorld(state, dt);

  if (state.status === 'transition') {
    state.transitionTimer -= dt;
    if (state.transitionTimer <= 0) {
      if (state.chapterIndex + 1 < CHAPTER_DEFS.length) {
        const nextIdx = state.chapterIndex + 1;
        loadChapterIntoState(state, nextIdx, { resetScore: false });
        state.status = 'playing';
        events.push({ type: 'chapter_start', chapterIndex: nextIdx, chapter: state.chapter });
      } else {
        state.status = 'victory';
        events.push({ type: 'victory', score: state.score });
      }
    }
    return events;
  }

  if (state.status !== 'playing') return events;

  const p = state.player;
  const ch = state.chapter;

  const moveLeft = Boolean(input.left);
  const moveRight = Boolean(input.right);
  const jumpHeld = Boolean(input.jump);
  const heavyHeld = Boolean(input.heavy);
  const chimeHeld = Boolean(input.chime);

  const jumpPressed = jumpHeld && !state._prevJump;
  const heavyPressed = heavyHeld && !state._prevHeavy;
  const chimePressed = chimeHeld && !state._prevChime;
  state._prevJump = jumpHeld;
  state._prevHeavy = heavyHeld;
  state._prevChime = chimeHeld;

  // ---- 1. Windstorm Cycle (Chapters with windstorms) ----
  const w = state.wind;
  if (ch.hasWindstorms) {
    w.timer -= dt;
    if (w.phase === 'calm') {
      w.strength = Math.max(0, w.strength - dt * 1.4);
      if (w.timer <= 0) {
        w.phase = 'warn';
        w.timer = ch.windCycle.warn;
        w.anchoredThisGust = false;
        w.gustRewarded = false;
        events.push({ type: 'wind_warn' });
      }
    } else if (w.phase === 'warn') {
      w.strength = Math.min(0.28, w.strength + dt * 0.22);
      if (w.timer <= 0) {
        w.phase = 'active';
        w.timer = ch.windCycle.active;
        events.push({ type: 'wind_active' });
      }
    } else if (w.phase === 'active') {
      w.strength = Math.min(1, w.strength + dt * 2.8);
      if (p.isHeavy && p.onGround && !p.sheltered) {
        w.anchoredThisGust = true;
      }
      if (w.timer <= 0) {
        w.phase = 'calm';
        w.timer = ch.windCycle.calm;
        if (w.anchoredThisGust && !w.gustRewarded) {
          w.gustRewarded = true;
          state.score += 75;
          state.floatingTexts.push({
            x: p.x + p.w * 0.5,
            y: p.y - 16,
            text: '+75 ANCHORED',
            life: 1.35,
            maxLife: 1.35,
            color: '#c92f4d',
          });
          events.push({ type: 'wind_anchored', bonus: 75 });
        }
        events.push({ type: 'wind_calm' });
      }
    }
  } else {
    w.phase = 'calm';
    w.strength = 0;
  }

  // ---- 2. Resonance Chime Pulse (E / K) ----
  if (p.chimeCooldown > 0) p.chimeCooldown = Math.max(0, p.chimeCooldown - dt);
  if (chimePressed && p.chimeCooldown <= 0) {
    p.chimeCooldown = CHIME_COOLDOWN;
    const cx = p.x + p.w * 0.5;
    const cy = p.y + p.h * 0.42;
    state.chimeWaves.push({ x: cx, y: cy, radius: 12, maxRadius: 430, alpha: 1 });
    events.push({ type: 'chime' });

    // Bloom nearby botanical ink flora & shimmer nearby cracked floors
    for (const fl of state.props.flora) {
      if (Math.hypot(fl.x - cx, fl.y - cy) < 420) {
        fl.bloomGlow = 1;
      }
    }
    for (const cf of ch.crackedFloors) {
      if (!cf.broken && Math.hypot(cf.x + cf.w * 0.5 - cx, cf.y - cy) < 420) {
        cf.shimmer = 1.8;
      }
    }

    // Spawn luminous guide motes streaming toward nearest uncollected orb (or altar)
    let target = null;
    let bestDist = Infinity;
    for (const o of ch.orbs) {
      if (!o.collected) {
        const d = Math.hypot(o.x - cx, o.y - cy);
        if (d < bestDist) {
          bestDist = d;
          target = o;
        }
        if (d < 520) o.highlight = 2.0;
      }
    }
    if (!target) target = { x: ch.altar.x, y: ch.altar.y - 48 };

    const angle = Math.atan2(target.y - cy, target.x - cx);
    spawnParticles(state, cx, cy, 14, {
      color: '#e5a93c',
      speedMin: 120,
      speedMax: 240,
      lifeMin: 0.7,
      lifeMax: 1.25,
      sizeMin: 2.5,
      sizeMax: 4.8,
      gravity: -8,
      spread: 0.42,
      baseAngle: angle,
      shape: 'diamond',
    });
  }

  // ---- 3. Heavy Geometric Stone Block Form ----
  const wasHeavy = p.isHeavy;
  p.isHeavy = heavyHeld;
  p.heavyMorph += ((p.isHeavy ? 1 : 0) - p.heavyMorph) * Math.min(1, dt * 16);

  if (heavyPressed) {
    events.push({ type: 'heavy_morph' });
    spawnParticles(state, p.x + p.w * 0.5, p.y + p.h * 0.5, 8, {
      color: '#251e23',
      speedMin: 35,
      speedMax: 110,
      lifeMin: 0.25,
      lifeMax: 0.55,
      sizeMin: 3,
      sizeMax: 6,
      gravity: 220,
      shape: 'square',
    });
  }

  if (p.isHeavy && !p.onGround) {
    p.heavySlam = true;
    p.isGliding = false;
    p.vy = Math.max(p.vy, HEAVY_SLAM_VY);
  } else if (!p.isHeavy) {
    p.heavySlam = false;
    p.heavyGroundTimer = 0;
  }

  // ---- 4. Horizontal Movement & Windstorm Push ----
  const moveDir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
  if (moveDir !== 0 && !p.heavySlam) {
    p.facing = moveDir;
  }

  const maxSpd = p.isHeavy ? (p.onGround ? 54 : 110) : MAX_SPEED;
  const accel = p.onGround ? GROUND_ACCEL : AIR_ACCEL;

  if (moveDir !== 0) {
    p.vx += moveDir * accel * dt;
    if (Math.abs(p.vx) > maxSpd) {
      p.vx = Math.sign(p.vx) * Math.max(maxSpd, Math.abs(p.vx) - 1200 * dt);
    }
  } else {
    const fric = p.onGround ? GROUND_FRICTION : 480;
    if (Math.abs(p.vx) <= fric * dt) p.vx = 0;
    else p.vx -= Math.sign(p.vx) * fric * dt;
  }

  // Check if sheltered in an underground vault
  p.sheltered = false;
  for (const plat of ch.platforms) {
    if (plat.sheltered && p.x + p.w > plat.x && p.x < plat.x + plat.w && p.y + p.h >= plat.y - 120) {
      p.sheltered = true;
      break;
    }
  }

  // Apply sweeping desert ink-windstorm force unless anchored as Heavy Stone Block or sheltered
  if (w.phase === 'active' && !p.sheltered) {
    if (p.isHeavy) {
      // Firmly anchored! Wind parts cleanly around the stone cube
      p.vx *= 0.82;
      if (Math.random() < 0.35) {
        spawnParticles(state, p.x + p.w, p.y + p.h * (0.2 + Math.random() * 0.7), 1, {
          color: '#d45a74',
          speedMin: 120,
          speedMax: 240,
          lifeMin: 0.2,
          lifeMax: 0.45,
          sizeMin: 2,
          sizeMax: 3.5,
          gravity: -15,
          spread: 0.55,
          baseAngle: Math.PI,
        });
      }
    } else {
      const gustPush = ch.windCycle.force * w.strength;
      p.vx -= gustPush * dt * (p.onGround ? 2.1 : 1.55);
      p.vx = Math.max(-360, p.vx);
    }
  }

  // ---- 5. Jump, Double-Jump, Star-Wing Glide & Updrafts ----
  if (p.onGround) {
    p.coyoteTimer = COYOTE_TIME;
    p.jumpsRemaining = 2;
    p.isGliding = false;
  } else {
    p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
  }

  if (jumpPressed) p.jumpBuffer = JUMP_BUFFER;
  else p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);

  if (p.jumpBuffer > 0 && !p.isHeavy) {
    if (p.coyoteTimer > 0) {
      // Ground / coyote jump
      p.vy = JUMP_VY;
      p.onGround = false;
      p.coyoteTimer = 0;
      p.jumpBuffer = 0;
      p.jumpsRemaining = 1;
      events.push({ type: 'jump' });
      spawnParticles(state, p.x + p.w * 0.5, p.y + p.h, 6, {
        color: '#dfd5c8',
        speedMin: 25,
        speedMax: 95,
        lifeMin: 0.25,
        lifeMax: 0.5,
        sizeMin: 2.5,
        sizeMax: 5,
        gravity: 60,
        spread: Math.PI,
        baseAngle: -Math.PI * 0.5,
      });
    } else if (p.jumpsRemaining > 0) {
      // Star-Wing Double-Jump!
      p.vy = DOUBLE_JUMP_VY;
      p.jumpBuffer = 0;
      p.jumpsRemaining = 0;
      p.isGliding = true;
      p.glideTimer = 0.22;
      events.push({ type: 'double_jump' });
      spawnParticles(state, p.x + p.w * 0.5, p.y + p.h * 0.65, 14, {
        color: '#f5d47b',
        speedMin: 60,
        speedMax: 185,
        lifeMin: 0.35,
        lifeMax: 0.78,
        sizeMin: 2.5,
        sizeMax: 5.5,
        gravity: 35,
        shape: 'diamond',
      });
    }
  }

  // Variable jump release damping
  if (!jumpHeld && p.vy < -170 && !p.inUpdraft) {
    p.vy *= 0.86;
  }

  // Check Updraft Columns
  p.inUpdraft = false;
  const pCx = p.x + p.w * 0.5;
  const pCy = p.y + p.h * 0.5;
  for (const u of ch.updrafts) {
    if (pCx >= u.x && pCx <= u.x + u.w && pCy >= u.y && pCy <= u.y + u.h) {
      p.inUpdraft = true;
      break;
    }
  }

  // Star-Wing Glide
  const wasGliding = p.isGliding;
  if (!p.onGround && !p.isHeavy && jumpHeld && (p.vy > 18 || p.inUpdraft)) {
    p.isGliding = true;
    if (!wasGliding) events.push({ type: 'glide_start' });
  } else if (!jumpHeld || p.onGround || p.isHeavy) {
    p.isGliding = false;
  }
  p.wingOpen += ((p.isGliding || p.glideTimer > 0 ? 1 : 0) - p.wingOpen) * Math.min(1, dt * 13);
  if (p.glideTimer > 0) p.glideTimer = Math.max(0, p.glideTimer - dt);

  // Vertical acceleration
  if (p.inUpdraft && !p.isHeavy) {
    const lift = jumpHeld ? 2150 : 1480;
    p.vy -= lift * dt;
    p.vy = Math.max(jumpHeld ? -355 : -245, p.vy);
    p.jumpsRemaining = Math.max(p.jumpsRemaining, 1);
  } else {
    p.vy += GRAVITY * (p.isHeavy ? 1.55 : 1) * dt;
    if (p.isGliding && p.vy > GLIDE_FALL_MAX) {
      p.vy = GLIDE_FALL_MAX;
      if (Math.random() < 0.3) {
        spawnParticles(state, p.x + p.w * 0.5, p.y + p.h * 0.5, 1, {
          color: '#f6d884',
          speedMin: 10,
          speedMax: 42,
          lifeMin: 0.3,
          lifeMax: 0.65,
          sizeMin: 2,
          sizeMax: 4,
          gravity: -12,
          shape: 'diamond',
        });
      }
    }
    p.vy = Math.min(920, p.vy);
  }

  // ---- 6. Collision Resolution (Axis-Separated AABB) ----
  const solids = getSolidRects(state);

  // Horizontal
  p.x += p.vx * dt;
  p.x = Math.max(8, Math.min(ch.width - p.w - 8, p.x));
  for (const r of solids) {
    if (p.x + p.w > r.x && p.x < r.x + r.w && p.y + p.h > r.y + 4 && p.y < r.y + r.h - 4) {
      if (p.vx > 0) {
        p.x = r.x - p.w;
        p.vx = 0;
      } else if (p.vx < 0) {
        p.x = r.x + r.w;
        p.vx = 0;
      }
    }
  }

  // Vertical
  const prevBottom = p.y + p.h;
  const wasOnGround = p.onGround;
  p.onGround = false;
  let stoodOnCracked = null;
  let stoodOnSafe = false;

  p.y += p.vy * dt;
  for (const r of solids) {
    if (p.x + p.w > r.x + 2 && p.x < r.x + r.w - 2) {
      if (p.vy >= 0 && prevBottom <= r.y + 14 && p.y + p.h >= r.y) {
        // Check Heavy Slam shattering a Cracked Stone Floor!
        if (r.isCracked && p.heavySlam) {
          smashCrackedFloor(state, r.ref, events);
          p.vy = 260;
          continue;
        }
        p.y = r.y - p.h;
        if (!wasOnGround && (p.heavySlam || p.isHeavy)) {
          state.shakeTimer = 0.24;
          state.shakeMag = p.heavySlam ? 7 : 3.5;
          events.push({ type: 'stone_thud', intensity: p.heavySlam ? 1.0 : 0.55 });
          spawnParticles(state, p.x + p.w * 0.5, p.y + p.h, p.heavySlam ? 14 : 6, {
            color: '#2c252a',
            speedMin: 55,
            speedMax: 190,
            lifeMin: 0.3,
            lifeMax: 0.65,
            sizeMin: 3,
            sizeMax: 6.5,
            gravity: 340,
            spread: Math.PI,
            baseAngle: -Math.PI * 0.5,
            shape: 'square',
          });
        }
        p.vy = 0;
        p.onGround = true;
        p.heavySlam = false;
        if (r.isCracked) stoodOnCracked = r.ref;
        else if (!r.isBridge) stoodOnSafe = true;
      } else if (p.vy < 0 && p.y <= r.y + r.h && prevBottom - p.h >= r.y + r.h - 14) {
        p.y = r.y + r.h;
        p.vy = 0;
      }
    }
  }

  // Record safe ledge checkpoint for graceful starlight rescue
  if (p.onGround && stoodOnSafe) {
    p.safeX = p.x;
    p.safeY = p.y;
  }

  // Also allow breaking a cracked floor by pressing/holding Heavy directly on top of it
  if (stoodOnCracked && p.isHeavy) {
    p.heavyGroundTimer += dt;
    stoodOnCracked.crackProgress = Math.min(1, p.heavyGroundTimer / 0.24);
    if (p.heavyGroundTimer >= 0.24) {
      smashCrackedFloor(state, stoodOnCracked, events);
      p.onGround = false;
      p.vy = 220;
      p.heavyGroundTimer = 0;
    }
  } else {
    for (const cf of ch.crackedFloors) {
      if (!cf.broken) {
        cf.crackProgress = Math.max(0, cf.crackProgress - dt * 2.5);
        if (cf.shimmer > 0) cf.shimmer = Math.max(0, cf.shimmer - dt);
      }
    }
  }

  // Graceful Starlight Return if heroine slips into a chasm (no harsh game-over)
  if (p.y > WORLD_HEIGHT + 70) {
    p.x = p.safeX;
    p.y = p.safeY - 12;
    p.vx = 0;
    p.vy = -120;
    p.isHeavy = false;
    p.heavySlam = false;
    p.jumpsRemaining = 2;
    p.cape = createCapeNodes(p.x + p.w * 0.5, p.y + 12);
    spawnParticles(state, p.x + p.w * 0.5, p.y + p.h * 0.5, 18, {
      color: '#f5d47b',
      speedMin: 40,
      speedMax: 150,
      lifeMin: 0.45,
      lifeMax: 0.9,
      sizeMin: 2.5,
      sizeMax: 5.5,
      gravity: -20,
      shape: 'diamond',
    });
    events.push({ type: 'return_light' });
  }

  // ---- 7. Collect Starlight Orbs ----
  const hx = p.x + p.w * 0.5;
  const hy = p.y + p.h * 0.5;
  let chapterOrbsNow = 0;

  for (const orb of ch.orbs) {
    orb.bobPhase += dt * 2.4;
    if (orb.highlight > 0) orb.highlight = Math.max(0, orb.highlight - dt);
    if (orb.collected) {
      chapterOrbsNow++;
      continue;
    }
    const oy = orb.y + Math.sin(orb.bobPhase) * 6;
    if (Math.hypot(hx - orb.x, hy - oy) < 34) {
      orb.collected = true;
      chapterOrbsNow++;
      state.collectedOrbIds.add(orb.id);
      state.totalOrbsCollected = state.collectedOrbIds.size;

      const pts = orb.secret ? 200 : 150;
      state.score += pts;
      triggerBloomWave(state, orb.x, oy, ch.targetBloom, 640, false);

      // Progressive preview tint as orbs are gathered
      const ratio = chapterOrbsNow / ch.orbs.length;
      if (ratio >= 0.5 && state.visualBloomTo < ch.targetBloom) {
        state.visualBloomFrom = ch.startBloom;
        state.visualBloomTo = ch.targetBloom;
        state.bloomBlend = Math.min(0.42, ratio * 0.45);
      }

      spawnParticles(state, orb.x, oy, 22, {
        color: BLOOM_SPECTRUM[ch.targetBloom].color,
        speedMin: 55,
        speedMax: 210,
        lifeMin: 0.45,
        lifeMax: 1.05,
        sizeMin: 3,
        sizeMax: 6.5,
        gravity: 18,
        shape: 'diamond',
      });
      state.floatingTexts.push({
        x: orb.x,
        y: oy - 18,
        text: orb.secret ? `+${pts} HIDDEN STARLIGHT` : `+${pts} ✦`,
        life: 1.35,
        maxLife: 1.35,
        color: BLOOM_SPECTRUM[ch.targetBloom].color,
      });

      events.push({
        type: 'orb_collected',
        orbId: orb.id,
        chapterOrbs: chapterOrbsNow,
        chapterOrbsTotal: ch.orbs.length,
        totalOrbs: state.totalOrbsCollected,
      });
    }
  }

  // Illuminate Constellation Bridge once enough orbs are gathered
  if (!ch.bridge.lit && chapterOrbsNow >= ch.orbsRequired) {
    ch.bridge.lit = true;
    ch.bridge.litAnim = 0.01;
    events.push({ type: 'constellation_lit' });
    for (let bx = ch.bridge.x + 15; bx < ch.bridge.x + ch.bridge.w; bx += 32) {
      spawnParticles(state, bx, ch.bridge.y, 4, {
        color: '#f2c45a',
        speedMin: 25,
        speedMax: 105,
        lifeMin: 0.5,
        lifeMax: 1.1,
        sizeMin: 2.5,
        sizeMax: 5,
        gravity: -25,
        shape: 'diamond',
      });
    }
  }
  if (ch.bridge.lit && ch.bridge.litAnim < 1) {
    ch.bridge.litAnim = Math.min(1, ch.bridge.litAnim + dt * 1.4);
  }

  // ---- 8. Chapter Sanctuary Altar (Awaken Next Color Bloom!) ----
  const altar = ch.altar;
  const distAltar = Math.hypot(hx - altar.x, hy - (altar.y - 46));
  if (chapterOrbsNow >= ch.orbsRequired) {
    altar.glow = Math.min(1, altar.glow + dt * 1.5);
  }

  if (!altar.activated && distAltar < 56) {
    if (chapterOrbsNow >= ch.orbsRequired) {
      altar.activated = true;
      const bloomBonus = 500 + chapterOrbsNow * 25;
      state.score += bloomBonus;
      state.unlockedBloom = Math.max(state.unlockedBloom, ch.targetBloom);
      state.visualBloomFrom = ch.startBloom;
      state.visualBloomTo = ch.targetBloom;
      state.bloomBlend = 0.01;

      triggerBloomWave(state, altar.x, altar.y - 54, ch.targetBloom, 1900, true);
      spawnParticles(state, altar.x, altar.y - 54, 48, {
        color: BLOOM_SPECTRUM[ch.targetBloom].color,
        speedMin: 70,
        speedMax: 320,
        lifeMin: 0.7,
        lifeMax: 1.65,
        sizeMin: 3.5,
        sizeMax: 8,
        gravity: -18,
        shape: 'diamond',
      });

      state.status = 'transition';
      state.transitionTimer = 2.35;
      events.push({
        type: 'color_bloom',
        bloomStage: ch.targetBloom,
        bloomName: BLOOM_SPECTRUM[ch.targetBloom].name,
        chapterIndex: state.chapterIndex,
        isFinale: state.chapterIndex === CHAPTER_DEFS.length - 1,
        bonus: bloomBonus,
      });
    } else if (state.floatingTexts.length === 0) {
      const need = ch.orbsRequired - chapterOrbsNow;
      state.floatingTexts.push({
        x: altar.x,
        y: altar.y - 96,
        text: `GATHER ${need} MORE STARLIGHT ✦`,
        life: 1.6,
        maxLife: 1.6,
        color: '#2e252b',
      });
    }
  }

  // ---- 9. Heroine Animation & Cloth Ribbon Physics ----
  p.walkCycle += dt * (p.onGround && Math.abs(p.vx) > 20 ? 10.5 : 2.6);
  updateCapePhysics(p, w.strength, dt);

  return events;
}

function smashCrackedFloor(state, floor, events) {
  if (floor.broken) return;
  floor.broken = true;
  state.score += 100;
  state.shakeTimer = 0.34;
  state.shakeMag = 9;

  const cx = floor.x + floor.w * 0.5;
  const cy = floor.y + floor.h * 0.5;
  spawnParticles(state, cx, cy, 24, {
    color: '#2b2429',
    speedMin: 70,
    speedMax: 270,
    lifeMin: 0.45,
    lifeMax: 0.95,
    sizeMin: 4,
    sizeMax: 10,
    gravity: 540,
    shape: 'square',
  });
  spawnParticles(state, cx, cy, 12, {
    color: '#e5a93c',
    speedMin: 40,
    speedMax: 140,
    lifeMin: 0.45,
    lifeMax: 0.85,
    sizeMin: 2.5,
    sizeMax: 5,
    gravity: 30,
    shape: 'diamond',
  });
  state.floatingTexts.push({
    x: cx,
    y: cy - 22,
    text: '+100 SECRET PATH',
    life: 1.35,
    maxLife: 1.35,
    color: '#3a2d34',
  });
  events.push({ type: 'floor_smash', floorId: floor.id });
}

export function computeCampaignProgress(state) {
  if (!state || !state.chapter) return 0;
  if (state.status === 'victory') return 1;
  const perChapter = 1 / CHAPTER_DEFS.length;
  const ch = state.chapter;
  const chOrbs = ch.orbs.filter((o) => o.collected).length;
  const orbFrac = ch.orbs.length > 0 ? chOrbs / ch.orbs.length : 0;
  const xFrac = Math.max(0, Math.min(1, (state.player.x - ch.spawn.x) / Math.max(1, ch.altar.x - ch.spawn.x)));
  const altarBonus = ch.altar.activated ? 1 : xFrac * 0.6 + orbFrac * 0.4;
  return Math.max(0, Math.min(1, state.chapterIndex * perChapter + altarBonus * perChapter));
}
