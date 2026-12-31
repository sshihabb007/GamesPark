// Lost Words: Living Journal — Core Simulation, Physics & 4-Chapter Storybook Engine

export const FIXED_DT = 1 / 60;
export const WORLD_W = 1920;
export const WORLD_H = 760;
export const SPINE_X = WORLD_W / 2;

export const MAGIC_WORDS = [
  {
    id: 'RISE',
    key: '1',
    label: 'RISE',
    verb: 'Lifts sunken stones & vines',
    color: '#1f8a65',
    glow: '#34d399',
    paperBg: '#e4faef',
    ink: '#134e3a',
  },
  {
    id: 'BREAK',
    key: '2',
    label: 'BREAK',
    verb: 'Shatters cracked ink boulders',
    color: '#c86416',
    glow: '#fbbf24',
    paperBg: '#fef3dd',
    ink: '#78320b',
  },
  {
    id: 'BRIGHT',
    key: '3',
    label: 'BRIGHT',
    verb: 'Dispels dark shadow ink',
    color: '#c28a0e',
    glow: '#fde047',
    paperBg: '#fefce2',
    ink: '#6e4c05',
  },
  {
    id: 'REPAIR',
    key: '4',
    label: 'REPAIR',
    verb: 'Stitches torn parchment gaps',
    color: '#7e3af2',
    glow: '#c084fc',
    paperBg: '#f4ebff',
    ink: '#4c1d95',
  },
];

export const MAGIC_WORD_MAP = Object.fromEntries(MAGIC_WORDS.map((w) => [w.id, w]));

export const CHAPTERS = [
  {
    index: 0,
    roman: 'I',
    pageNums: ['1', '2'],
    title: 'The Quiet Meadow',
    subtitle: 'Lift mossy stones & mend torn parchment across sunlit Estoria.',
    theme: 'meadow',
    startingWords: ['RISE'],
    featuredWords: ['RISE', 'REPAIR'],
    requiredFireflies: 3,
    spawn: { x: 148, y: 552 },
    portal: { x: 1768, y: 495, isFinal: false },
    solids: [
      { id: 'm1-left', x: 24, y: 605, w: 604, h: 175, style: 'meadow' },
      { id: 'm1-cliff', x: 620, y: 465, w: 438, h: 315, style: 'moss_cliff' },
      { id: 'm1-mid', x: 1052, y: 495, w: 142, h: 285, style: 'meadow' },
      { id: 'm1-right', x: 1390, y: 495, w: 506, h: 285, style: 'meadow' },
    ],
    sentences: [
      { id: 's1-1', x: 108, y: 515, w: 278, text: 'Dear Journal, today Estoria woke in emerald...' },
      { id: 's1-2', x: 350, y: 425, w: 245, text: 'Heavy stones only wait for a spoken word.' },
      { id: 's1-3', x: 966, y: 395, w: 248, text: 'Golden thread mends every torn page.' },
      { id: 's1-4', x: 1458, y: 408, w: 272, text: 'Follow the fireflies to the turning margin.' },
    ],
    objects: [
      {
        id: 'p1-stone',
        kind: 'rise_pillar',
        requiredWord: 'RISE',
        hint: 'RISE',
        x: 506,
        y: 575,
        startY: 575,
        targetY: 525,
        w: 96,
        h: 82,
      },
      {
        id: 'p1-vine',
        kind: 'rise_bridge',
        requiredWord: 'RISE',
        hint: 'RISE',
        x: 742,
        y: 446,
        startY: 446,
        targetY: 368,
        w: 224,
        h: 22,
        caption: 'lift the quiet vines',
      },
      {
        id: 'p1-tear',
        kind: 'repair_tear',
        requiredWord: 'REPAIR',
        hint: 'REPAIR',
        x: 1190,
        y: 495,
        w: 204,
        h: 52,
      },
    ],
    wordPickups: [
      { id: 'wp1-repair', wordId: 'REPAIR', x: 1088, y: 355 },
    ],
    fireflies: [
      { id: 'f1-1', x: 252, y: 472 },
      { id: 'f1-2', x: 554, y: 472 },
      { id: 'f1-3', x: 854, y: 322 },
      { id: 'f1-4', x: 1292, y: 446 },
      { id: 'f1-5', x: 1592, y: 362 },
    ],
    scenery: {
      trees: [
        { x: 112, y: 605, scale: 1.15, hue: 0 },
        { x: 382, y: 605, scale: 0.92, hue: 1 },
        { x: 742, y: 465, scale: 1.05, hue: 2 },
        { x: 1478, y: 495, scale: 1.18, hue: 0 },
        { x: 1848, y: 495, scale: 1.0, hue: 1 },
      ],
      washes: [
        { x: 280, y: 240, r: 210, color: 'rgba(65, 168, 178, 0.16)' },
        { x: 820, y: 310, r: 220, color: 'rgba(92, 168, 96, 0.14)' },
        { x: 1490, y: 270, r: 230, color: 'rgba(232, 184, 88, 0.15)' },
      ],
      arches: [{ x: 1620, y: 495, scale: 0.9 }],
    },
  },
  {
    index: 1,
    roman: 'II',
    pageNums: ['3', '4'],
    title: 'Cracked Ink Stones',
    subtitle: 'Shatter ancient granite ink boulders and bridge the book spine.',
    theme: 'stones',
    startingWords: ['RISE', 'REPAIR'],
    featuredWords: ['BREAK', 'REPAIR', 'RISE'],
    requiredFireflies: 4,
    spawn: { x: 128, y: 542 },
    portal: { x: 1776, y: 460, isFinal: false },
    solids: [
      { id: 'm2-left', x: 24, y: 595, w: 724, h: 185, style: 'meadow' },
      { id: 'm2-mid', x: 940, y: 575, w: 325, h: 205, style: 'moss_cliff' },
      { id: 'm2-right', x: 1260, y: 460, w: 636, h: 320, style: 'moss_cliff' },
    ],
    sentences: [
      { id: 's2-1', x: 178, y: 505, w: 266, text: 'Old granite cracks when courage speaks.' },
      { id: 's2-2', x: 378, y: 444, w: 228, text: 'Break the silence blocking our path.' },
      { id: 's2-3', x: 825, y: 468, w: 262, text: 'Over the spine, mossy cliffs remember.' },
      { id: 's2-4', x: 1292, y: 374, w: 222, text: 'One last stone before twilight falls.' },
    ],
    objects: [
      {
        id: 'p2-boulder1',
        kind: 'break_boulder',
        requiredWord: 'BREAK',
        hint: 'BREAK',
        x: 626,
        y: 470,
        w: 78,
        h: 125,
      },
      {
        id: 'p2-bridge',
        kind: 'repair_tear',
        requiredWord: 'REPAIR',
        hint: 'REPAIR',
        x: 744,
        y: 585,
        w: 200,
        h: 44,
      },
      {
        id: 'p2-pillar',
        kind: 'rise_pillar',
        requiredWord: 'RISE',
        hint: 'RISE',
        x: 1146,
        y: 545,
        startY: 545,
        targetY: 500,
        w: 96,
        h: 84,
      },
      {
        id: 'p2-boulder2',
        kind: 'break_boulder',
        requiredWord: 'BREAK',
        hint: 'BREAK',
        x: 1524,
        y: 335,
        w: 80,
        h: 125,
      },
    ],
    wordPickups: [
      { id: 'wp2-break', wordId: 'BREAK', x: 486, y: 404 },
    ],
    fireflies: [
      { id: 'f2-1', x: 304, y: 464 },
      { id: 'f2-2', x: 666, y: 540 },
      { id: 'f2-3', x: 846, y: 534 },
      { id: 'f2-4', x: 960, y: 426 },
      { id: 'f2-5', x: 1398, y: 332 },
      { id: 'f2-6', x: 1664, y: 412 },
    ],
    scenery: {
      trees: [
        { x: 96, y: 595, scale: 1.2, hue: 1 },
        { x: 525, y: 595, scale: 0.88, hue: 2 },
        { x: 1030, y: 575, scale: 0.95, hue: 0 },
        { x: 1380, y: 460, scale: 1.15, hue: 1 },
        { x: 1842, y: 460, scale: 1.05, hue: 2 },
      ],
      washes: [
        { x: 330, y: 260, r: 225, color: 'rgba(184, 134, 62, 0.14)' },
        { x: 960, y: 300, r: 230, color: 'rgba(54, 146, 152, 0.15)' },
        { x: 1580, y: 245, r: 220, color: 'rgba(84, 150, 90, 0.14)' },
      ],
      arches: [{ x: 1070, y: 575, scale: 0.85 }],
    },
  },
  {
    index: 2,
    roman: 'III',
    pageNums: ['5', '6'],
    title: 'Shadowed Margins',
    subtitle: 'Call golden sunlight to illuminate dark ink chasms and reveal hidden steps.',
    theme: 'twilight',
    startingWords: ['RISE', 'REPAIR', 'BREAK'],
    featuredWords: ['BRIGHT', 'BREAK', 'RISE'],
    requiredFireflies: 4,
    spawn: { x: 122, y: 532 },
    portal: { x: 1785, y: 485, isFinal: false },
    solids: [
      { id: 'm3-left', x: 24, y: 585, w: 536, h: 195, style: 'twilight' },
      { id: 'm3-mid', x: 910, y: 545, w: 274, h: 235, style: 'twilight' },
      { id: 'm3-right', x: 1508, y: 485, w: 388, h: 295, style: 'twilight' },
    ],
    sentences: [
      { id: 's3-1', x: 122, y: 498, w: 274, text: 'When grief spills dark ink across the page...' },
      { id: 's3-2', x: 382, y: 494, w: 186, text: '...a single bright spark answers.' },
      { id: 's3-3', x: 922, y: 422, w: 238, text: 'Shadow softens where gold remembers.' },
      { id: 's3-4', x: 1546, y: 318, w: 236, text: 'Dawn waits just past the dark margin.' },
    ],
    objects: [
      {
        id: 'p3-shadow1',
        kind: 'bright_shadow',
        requiredWord: 'BRIGHT',
        hint: 'BRIGHT',
        x: 560,
        y: 410,
        w: 350,
        h: 245,
        steps: [
          { x: 604, y: 556, w: 116, h: 22 },
          { x: 762, y: 536, w: 116, h: 22 },
        ],
      },
      {
        id: 'p3-boulder',
        kind: 'break_boulder',
        requiredWord: 'BREAK',
        hint: 'BREAK',
        x: 1036,
        y: 420,
        w: 74,
        h: 125,
      },
      {
        id: 'p3-shadow2',
        kind: 'bright_shadow',
        requiredWord: 'BRIGHT',
        hint: 'BRIGHT',
        x: 1184,
        y: 368,
        w: 324,
        h: 255,
        steps: [
          { x: 1222, y: 516, w: 116, h: 22 },
          { x: 1372, y: 486, w: 112, h: 22 },
        ],
      },
      {
        id: 'p3-rise',
        kind: 'rise_bridge',
        requiredWord: 'RISE',
        hint: 'RISE',
        x: 1546,
        y: 465,
        startY: 465,
        targetY: 400,
        w: 182,
        h: 22,
        caption: 'climb toward morning',
      },
    ],
    wordPickups: [
      { id: 'wp3-bright', wordId: 'BRIGHT', x: 472, y: 452 },
    ],
    fireflies: [
      { id: 'f3-1', x: 258, y: 456 },
      { id: 'f3-2', x: 662, y: 508 },
      { id: 'f3-3', x: 820, y: 490 },
      { id: 'f3-4', x: 1072, y: 378 },
      { id: 'f3-5', x: 1280, y: 468 },
      { id: 'f3-6', x: 1664, y: 274 },
    ],
    scenery: {
      trees: [
        { x: 106, y: 585, scale: 1.15, hue: 2 },
        { x: 356, y: 585, scale: 0.9, hue: 2 },
        { x: 966, y: 545, scale: 0.92, hue: 1 },
        { x: 1695, y: 485, scale: 1.12, hue: 2 },
      ],
      washes: [
        { x: 300, y: 230, r: 225, color: 'rgba(84, 72, 152, 0.16)' },
        { x: 960, y: 280, r: 230, color: 'rgba(56, 98, 146, 0.16)' },
        { x: 1620, y: 245, r: 220, color: 'rgba(138, 92, 168, 0.14)' },
      ],
      arches: [{ x: 1046, y: 545, scale: 0.88 }],
    },
  },
  {
    index: 3,
    roman: 'IV',
    pageNums: ['7', '8'],
    title: 'The Golden Finale',
    subtitle: 'Weave all four Magic Words together to awaken the Estoria Sanctuary.',
    theme: 'golden',
    startingWords: ['RISE', 'BREAK', 'BRIGHT', 'REPAIR'],
    featuredWords: ['RISE', 'BREAK', 'BRIGHT', 'REPAIR'],
    requiredFireflies: 5,
    spawn: { x: 120, y: 548 },
    portal: { x: 1796, y: 375, isFinal: true },
    solids: [
      { id: 'm4-left', x: 24, y: 600, w: 416, h: 180, style: 'golden' },
      { id: 'm4-mid1', x: 634, y: 545, w: 268, h: 235, style: 'golden' },
      { id: 'm4-mid2', x: 1208, y: 475, w: 292, h: 305, style: 'golden' },
      { id: 'm4-sanctuary', x: 1498, y: 375, w: 398, h: 405, style: 'golden' },
    ],
    sentences: [
      { id: 's4-1', x: 104, y: 512, w: 286, text: 'Every word I lost has found its voice.' },
      { id: 's4-2', x: 644, y: 448, w: 248, text: 'Stitch the page, then call the sun.' },
      { id: 's4-3', x: 1196, y: 382, w: 214, text: 'Rise above the final dark stone.' },
      { id: 's4-4', x: 1540, y: 290, w: 296, text: 'Welcome home to Estoria, forever written.' },
    ],
    objects: [
      {
        id: 'p4-repair',
        kind: 'repair_tear',
        requiredWord: 'REPAIR',
        hint: 'REPAIR',
        x: 436,
        y: 575,
        w: 202,
        h: 44,
      },
      {
        id: 'p4-shadow',
        kind: 'bright_shadow',
        requiredWord: 'BRIGHT',
        hint: 'BRIGHT',
        x: 902,
        y: 350,
        w: 306,
        h: 280,
        steps: [
          { x: 940, y: 516, w: 114, h: 22 },
          { x: 1082, y: 486, w: 110, h: 22 },
        ],
      },
      {
        id: 'p4-rise',
        kind: 'rise_pillar',
        requiredWord: 'RISE',
        hint: 'RISE',
        x: 1384,
        y: 448,
        startY: 448,
        targetY: 410,
        w: 98,
        h: 82,
      },
      {
        id: 'p4-break',
        kind: 'break_boulder',
        requiredWord: 'BREAK',
        hint: 'BREAK',
        x: 1584,
        y: 250,
        w: 78,
        h: 125,
      },
    ],
    wordPickups: [],
    fireflies: [
      { id: 'f4-1', x: 244, y: 470 },
      { id: 'f4-2', x: 536, y: 526 },
      { id: 'f4-3', x: 766, y: 406 },
      { id: 'f4-4', x: 996, y: 470 },
      { id: 'f4-5', x: 1136, y: 442 },
      { id: 'f4-6', x: 1304, y: 342 },
      { id: 'f4-7', x: 1702, y: 330 },
    ],
    scenery: {
      trees: [
        { x: 95, y: 600, scale: 1.15, hue: 0 },
        { x: 705, y: 545, scale: 0.95, hue: 1 },
        { x: 1295, y: 475, scale: 1.05, hue: 0 },
        { x: 1852, y: 375, scale: 1.18, hue: 0 },
      ],
      washes: [
        { x: 260, y: 240, r: 220, color: 'rgba(235, 178, 72, 0.16)' },
        { x: 960, y: 265, r: 235, color: 'rgba(65, 166, 176, 0.15)' },
        { x: 1640, y: 220, r: 245, color: 'rgba(245, 198, 78, 0.2)' },
      ],
      arches: [
        { x: 775, y: 545, scale: 0.92 },
        { x: 1742, y: 375, scale: 1.05 },
      ],
    },
  },
];

export const TOTAL_FIREFLIES = CHAPTERS.reduce((sum, ch) => sum + ch.fireflies.length, 0);

const PLAYER_W = 28;
const PLAYER_H = 48;
const GRAVITY = 1280;
const JUMP_VEL = -562;
const MAX_SPEED = 290;
const ACCEL_GROUND = 2150;
const ACCEL_AIR = 1480;
const FRICTION_GROUND = 2000;
const COYOTE_TIME = 0.12;
const JUMP_BUFFER = 0.13;

function cloneChapterObjects(chapter) {
  return chapter.objects.map((o) => ({
    ...o,
    steps: o.steps ? o.steps.map((s) => ({ ...s })) : undefined,
    solved: false,
    progress: 0, // 0 -> 1 animation progress when solved
    pulse: 0,
    shatterTimer: 0,
  }));
}

export function createGameState({ chapterIndex = 0, score = 0 } = {}) {
  const state = {
    status: 'ready', // 'ready' | 'playing' | 'page_turn' | 'victory'
    chapterIndex: Math.max(0, Math.min(CHAPTERS.length - 1, chapterIndex)),
    chapter: CHAPTERS[0],
    elapsedSec: 0,
    score,
    totalFirefliesCollected: 0,
    chapterFirefliesRecord: CHAPTERS.map(() => 0),
    clearedChapters: [],
    unlockedWords: [],
    selectedWordId: null,
    player: {
      x: 148,
      y: 552,
      w: PLAYER_W,
      h: PLAYER_H,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: false,
      coyoteTimer: 0,
      jumpBuffer: 0,
      jumpHeld: false,
      animTime: 0,
      castPoseTimer: 0,
      cloakSway: 0,
      lastSafeX: 148,
      lastSafeY: 552,
      standingSentenceId: null,
    },
    companion: {
      x: 184,
      y: 534,
      vx: 0,
      vy: 0,
      trail: [],
    },
    camera: {
      x: 0,
      y: 0,
      shake: 0,
    },
    solids: [],
    sentences: [],
    objects: [],
    wordPickups: [],
    fireflies: [],
    portal: { x: 1768, y: 495, isFinal: false, unlocked: false, pulse: 0 },
    particles: [],
    floatingTexts: [],
    castBeams: [],
    pageTransition: {
      active: false,
      timer: 0,
      duration: 1.15,
      nextChapterIndex: 0,
      fromTitle: '',
      toTitle: '',
    },
    wordPulseTimers: { RISE: 0, BREAK: 0, BRIGHT: 0, REPAIR: 0 },
  };
  loadChapterIntoState(state, state.chapterIndex, { keepScore: true });
  return state;
}

export function loadChapterIntoState(state, chapterIndex, { keepScore = true } = {}) {
  const idx = Math.max(0, Math.min(CHAPTERS.length - 1, chapterIndex));
  const ch = CHAPTERS[idx];
  state.chapterIndex = idx;
  state.chapter = ch;
  if (!keepScore) {
    state.score = 0;
    state.totalFirefliesCollected = 0;
    state.chapterFirefliesRecord = CHAPTERS.map(() => 0);
  }
  state.unlockedWords = [...ch.startingWords];
  state.selectedWordId = state.unlockedWords[0] || null;
  state.solids = ch.solids.map((s) => ({ ...s }));
  state.sentences = ch.sentences.map((s) => ({
    ...s,
    glow: 0,
    rippleX: 0,
    rippleStrength: 0,
  }));
  state.objects = cloneChapterObjects(ch);
  state.wordPickups = ch.wordPickups.map((wp) => ({
    ...wp,
    collected: false,
    bobPhase: Math.random() * Math.PI * 2,
  }));
  state.fireflies = ch.fireflies.map((ff, i) => ({
    ...ff,
    collected: false,
    phase: i * 1.15,
    baseX: ff.x,
    baseY: ff.y,
  }));
  state.portal = {
    ...ch.portal,
    unlocked: false,
    pulse: 0,
  };
  state.player.x = ch.spawn.x;
  state.player.y = ch.spawn.y;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.facing = 1;
  state.player.onGround = false;
  state.player.coyoteTimer = 0;
  state.player.jumpBuffer = 0;
  state.player.castPoseTimer = 0;
  state.player.lastSafeX = ch.spawn.x;
  state.player.lastSafeY = ch.spawn.y;
  state.player.standingSentenceId = null;

  state.companion.x = ch.spawn.x + 36;
  state.companion.y = ch.spawn.y - 14;
  state.companion.trail = [];

  state.camera.x = Math.max(0, ch.spawn.x - 280);
  state.camera.y = 0;
  state.camera.shake = 0;

  state.particles = [];
  state.floatingTexts = [];
  state.castBeams = [];
  state.pageTransition.active = false;
  state.pageTransition.timer = 0;
}

export function spawnParticles(state, x, y, count, opts = {}) {
  const {
    color = '#fde047',
    color2 = '#ffffff',
    speedMin = 35,
    speedMax = 175,
    sizeMin = 2.5,
    sizeMax = 6.5,
    lifeMin = 0.45,
    lifeMax = 0.95,
    gravity = 260,
    shape = 'circle',
    spread = Math.PI * 2,
    baseAngle = -Math.PI / 2,
  } = opts;

  const pScale = typeof window !== 'undefined' ? (window.GamesParkGraphics?.getProfile?.()?.particleScale ?? 1) : 1;
  const maxParticles = Math.max(24, Math.round(160 * pScale));
  const scaledCount = Math.max(1, Math.round(count * pScale));
  for (let i = 0; i < scaledCount; i++) {
    if (state.particles.length >= maxParticles) state.particles.shift();
    const angle = baseAngle + (Math.random() - 0.5) * spread;
    const spd = speedMin + Math.random() * (speedMax - speedMin);
    state.particles.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y + (Math.random() - 0.5) * 14,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      size: sizeMin + Math.random() * (sizeMax - sizeMin),
      life: lifeMin + Math.random() * (lifeMax - lifeMin),
      maxLife: lifeMax,
      color: i % 2 === 0 ? color : color2,
      gravity,
      shape,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 8,
    });
  }
}

export function addFloatingText(state, x, y, text, color = '#3c2919', glow = '#fde68a') {
  state.floatingTexts.push({
    x,
    y,
    text,
    color,
    glow,
    life: 1.45,
    maxLife: 1.45,
    vy: -34,
  });
}

export function getObjectCenter(obj) {
  return {
    x: obj.x + obj.w * 0.5,
    y: obj.y + obj.h * 0.5,
  };
}

export function isPointNearObject(wx, wy, obj, pad = 68) {
  return (
    wx >= obj.x - pad &&
    wx <= obj.x + obj.w + pad &&
    wy >= obj.y - pad &&
    wy <= obj.y + obj.h + pad
  );
}

export function findTargetAtPoint(state, wx, wy, wordId = null, pad = 74) {
  let best = null;
  let bestDist = Infinity;
  for (const obj of state.objects) {
    if (obj.solved) continue;
    if (wordId && obj.requiredWord !== wordId) continue;
    if (!wordId && !state.unlockedWords.includes(obj.requiredWord)) continue;
    if (!isPointNearObject(wx, wy, obj, pad)) continue;
    const c = getObjectCenter(obj);
    const d = Math.hypot(wx - c.x, wy - c.y);
    if (d < bestDist) {
      bestDist = d;
      best = obj;
    }
  }
  return best;
}

export function findNearestTarget(state, wordId = null, maxDist = 1100) {
  const px = state.player.x + state.player.w * 0.5;
  const py = state.player.y + state.player.h * 0.5;
  let best = null;
  let bestScore = Infinity;

  for (const obj of state.objects) {
    if (obj.solved) continue;
    if (wordId && obj.requiredWord !== wordId) continue;
    if (!wordId && !state.unlockedWords.includes(obj.requiredWord)) continue;
    const c = getObjectCenter(obj);
    const d = Math.hypot(px - c.x, py - c.y);
    if (d > maxDist) continue;
    // Slight preference for objects in front of Izzy
    const aheadBonus = (c.x - px) * state.player.facing >= -40 ? 0 : 120;
    const score = d + aheadBonus;
    if (score < bestScore) {
      bestScore = score;
      best = obj;
    }
  }
  return best;
}

export function unlockWordPickup(state, pickup) {
  if (!pickup || pickup.collected) return [];
  pickup.collected = true;
  if (!state.unlockedWords.includes(pickup.wordId)) {
    state.unlockedWords.push(pickup.wordId);
  }
  state.selectedWordId = pickup.wordId;
  state.wordPulseTimers[pickup.wordId] = 1.6;
  state.score += 150;
  const meta = MAGIC_WORD_MAP[pickup.wordId] || MAGIC_WORDS[0];
  spawnParticles(state, pickup.x, pickup.y, 24, {
    color: meta.glow,
    color2: '#fffbeb',
    speedMin: 50,
    speedMax: 190,
    gravity: 60,
    shape: 'spark',
  });
  addFloatingText(state, pickup.x, pickup.y - 18, `Learned "${pickup.wordId}" +150`, meta.ink, meta.glow);
  return [{ type: 'word_pickup', wordId: pickup.wordId }];
}

export function castMagicWord(state, wordId, targetObj = null, originWorld = null) {
  const events = [];
  if (!wordId || !state.unlockedWords.includes(wordId)) {
    return { ok: false, events: [{ type: 'cast_miss' }] };
  }

  const obj = targetObj || findNearestTarget(state, wordId, 2000);
  if (!obj || obj.solved || obj.requiredWord !== wordId) {
    return { ok: false, events: [{ type: 'cast_miss' }] };
  }

  obj.solved = true;
  obj.progress = 0.01;
  state.selectedWordId = wordId;
  state.wordPulseTimers[wordId] = 1.2;
  state.player.castPoseTimer = 0.5;
  state.score += 250;

  const c = getObjectCenter(obj);
  const start = originWorld || {
    x: state.companion.x,
    y: state.companion.y,
  };
  const meta = MAGIC_WORD_MAP[wordId] || MAGIC_WORDS[0];

  state.castBeams.push({
    wordId,
    x0: start.x,
    y0: start.y,
    x1: c.x,
    y1: c.y,
    color: meta.glow,
    ink: meta.color,
    life: 0.72,
    maxLife: 0.72,
  });

  if (wordId === 'RISE') {
    spawnParticles(state, c.x, obj.y + obj.h * 0.5, 28, {
      color: '#34d399',
      color2: '#fde68a',
      speedMin: 45,
      speedMax: 175,
      gravity: 110,
      shape: 'leaf',
      baseAngle: -Math.PI / 2,
      spread: Math.PI * 1.2,
    });
    addFloatingText(state, c.x, obj.y - 24, 'RISE! +250', '#134e3a', '#6ee7b7');
  } else if (wordId === 'BREAK') {
    state.camera.shake = 0.28;
    spawnParticles(state, c.x, c.y, 38, {
      color: '#4e585e',
      color2: '#fbbf24',
      speedMin: 80,
      speedMax: 290,
      sizeMin: 4,
      sizeMax: 11,
      gravity: 540,
      shape: 'shard',
    });
    addFloatingText(state, c.x, obj.y - 18, 'BREAK! +250', '#78320b', '#fcd34d');
  } else if (wordId === 'BRIGHT') {
    spawnParticles(state, c.x, c.y, 40, {
      color: '#fef08a',
      color2: '#ffffff',
      speedMin: 40,
      speedMax: 210,
      sizeMin: 3,
      sizeMax: 8,
      gravity: -25,
      shape: 'spark',
    });
    addFloatingText(state, c.x, obj.y + 40, 'BRIGHT! +250', '#6e4c05', '#fef08a');
  } else if (wordId === 'REPAIR') {
    spawnParticles(state, c.x, c.y, 30, {
      color: '#c084fc',
      color2: '#fde68a',
      speedMin: 40,
      speedMax: 165,
      gravity: 85,
      shape: 'spark',
    });
    addFloatingText(state, c.x, obj.y - 22, 'REPAIR! +250', '#4c1d95', '#e9d5ff');
  }

  events.push({ type: 'word_cast', wordId, objectId: obj.id });
  return { ok: true, target: obj, events };
}

export function smartCast(state) {
  // First check if Izzy is close to an uncollected word pickup
  const px = state.player.x + state.player.w * 0.5;
  const py = state.player.y + state.player.h * 0.5;
  for (const wp of state.wordPickups) {
    if (!wp.collected && Math.hypot(px - wp.x, py - wp.y) < 110) {
      return { ok: true, events: unlockWordPickup(state, wp) };
    }
  }
  const target = findNearestTarget(state, null, 2000);
  if (!target) return { ok: false, events: [{ type: 'cast_miss' }] };
  return castMagicWord(state, target.requiredWord, target);
}

function getSolidColliders(state) {
  const list = [];
  for (const s of state.solids) {
    list.push({ x: s.x, y: s.y, w: s.w, h: s.h, oneWay: false, ref: s });
  }
  for (const obj of state.objects) {
    if (obj.kind === 'rise_pillar') {
      list.push({ x: obj.x, y: obj.y, w: obj.w, h: obj.h, oneWay: false, ref: obj });
    } else if (obj.kind === 'rise_bridge') {
      list.push({ x: obj.x, y: obj.y, w: obj.w, h: obj.h, oneWay: true, ref: obj });
    } else if (obj.kind === 'break_boulder') {
      if (!obj.solved) {
        list.push({ x: obj.x, y: obj.y, w: obj.w, h: obj.h, oneWay: false, ref: obj });
      }
    } else if (obj.kind === 'repair_tear') {
      if (obj.solved && obj.progress > 0.35) {
        list.push({ x: obj.x, y: obj.y, w: obj.w, h: 24, oneWay: false, ref: obj });
      }
    } else if (obj.kind === 'bright_shadow') {
      if (obj.solved && obj.progress > 0.2 && obj.steps) {
        for (const step of obj.steps) {
          list.push({ x: step.x, y: step.y, w: step.w, h: step.h, oneWay: true, ref: obj });
        }
      }
    }
  }
  for (const sent of state.sentences) {
    list.push({ x: sent.x, y: sent.y, w: sent.w, h: 16, oneWay: true, sentence: sent });
  }
  return list;
}

function aabbOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export function stepSimulation(state, input, dt = FIXED_DT, dragWorldPos = null) {
  const events = [];
  state.elapsedSec += dt;

  // Decay word pulses
  for (const k of Object.keys(state.wordPulseTimers)) {
    if (state.wordPulseTimers[k] > 0) {
      state.wordPulseTimers[k] = Math.max(0, state.wordPulseTimers[k] - dt);
    }
  }
  if (state.camera.shake > 0) {
    state.camera.shake = Math.max(0, state.camera.shake - dt);
  }

  // Handle Page-Bloom Turn Transition
  if (state.pageTransition.active) {
    state.pageTransition.timer += dt;
    const t = state.pageTransition.timer / state.pageTransition.duration;
    if (t >= 0.5 && state.chapterIndex !== state.pageTransition.nextChapterIndex) {
      loadChapterIntoState(state, state.pageTransition.nextChapterIndex, { keepScore: true });
      state.pageTransition.active = true;
      state.pageTransition.timer = state.pageTransition.duration * 0.51;
      events.push({ type: 'chapter_changed', chapterIndex: state.chapterIndex });
    }
    if (state.pageTransition.timer >= state.pageTransition.duration) {
      state.pageTransition.active = false;
      state.status = 'playing';
    }
    updateParticlesAndEffects(state, dt);
    return events;
  }

  if (state.status !== 'playing') {
    // Gentle idle animation on title/pause/victory
    updateAmbientEntities(state, dt, dragWorldPos);
    updateParticlesAndEffects(state, dt);
    return events;
  }

  // Animate interactive objects
  for (const obj of state.objects) {
    obj.pulse += dt * 2.8;
    if (obj.solved && obj.progress < 1) {
      const prevY = obj.y;
      obj.progress = Math.min(1, obj.progress + dt * (obj.kind === 'break_boulder' ? 3.2 : 1.45));
      const eased = 1 - Math.pow(1 - obj.progress, 3);
      if (obj.kind === 'rise_pillar' || obj.kind === 'rise_bridge') {
        obj.y = obj.startY + (obj.targetY - obj.startY) * eased;
        // Carry Izzy upward smoothly if standing on the rising object
        const dy = obj.y - prevY;
        const p = state.player;
        if (
          dy < 0 &&
          p.onGround &&
          p.x + p.w > obj.x + 2 &&
          p.x < obj.x + obj.w - 2 &&
          Math.abs(p.y + p.h - prevY) < 12
        ) {
          p.y += dy;
        }
      }
    }
  }

  // Player horizontal motion
  const p = state.player;
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const accel = p.onGround ? ACCEL_GROUND : ACCEL_AIR;

  if (moveDir !== 0) {
    p.facing = moveDir;
    p.vx += moveDir * accel * dt;
    if (Math.abs(p.vx) > MAX_SPEED) p.vx = moveDir * MAX_SPEED;
  } else if (p.onGround) {
    if (Math.abs(p.vx) <= FRICTION_GROUND * dt) p.vx = 0;
    else p.vx -= Math.sign(p.vx) * FRICTION_GROUND * dt;
  } else {
    p.vx *= 0.96;
  }

  // Jump buffering & coyote time
  if (input.jumpPressed) {
    p.jumpBuffer = JUMP_BUFFER;
  } else {
    p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
  }

  if (p.onGround) {
    p.coyoteTimer = COYOTE_TIME;
  } else {
    p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
  }

  if (p.jumpBuffer > 0 && p.coyoteTimer > 0) {
    p.vy = JUMP_VEL;
    p.onGround = false;
    p.coyoteTimer = 0;
    p.jumpBuffer = 0;
    spawnParticles(state, p.x + p.w * 0.5, p.y + p.h, 7, {
      color: '#d9c49e',
      color2: '#a7f3d0',
      speedMin: 20,
      speedMax: 75,
      sizeMin: 2,
      sizeMax: 4.5,
      gravity: 160,
      spread: Math.PI * 0.9,
      baseAngle: -Math.PI / 2,
    });
    events.push({ type: 'jump' });
  }

  // Variable jump height when button released while ascending
  if (!input.jump && p.vy < -210) {
    p.vy += GRAVITY * 1.15 * dt;
  }

  // Down input: drop-through one-way diary lines / steps, crouch on ground, fast-fall in air
  p.dropThroughTimer = Math.max(0, (p.dropThroughTimer || 0) - dt);
  const colliders = getSolidColliders(state);
  if (input.down && p.onGround && (input.downPressed || p.standingSentenceId)) {
    const feetY = p.y + p.h;
    const onOneWay = colliders.some(
      (c) => c.oneWay && p.x + p.w > c.x + 2 && p.x < c.x + c.w - 2 && Math.abs(feetY - c.y) <= 10
    );
    const onSolidFloor = colliders.some(
      (c) => !c.oneWay && p.x + p.w > c.x + 2 && p.x < c.x + c.w - 2 && Math.abs(feetY - c.y) <= 10
    );
    if (onOneWay && !onSolidFloor) {
      p.dropThroughTimer = 0.24;
      p.onGround = false;
      p.y += 4;
      p.vy = Math.max(p.vy, 95);
    }
  }
  p.crouching = Boolean(input.down && p.onGround && !p.dropThroughTimer);
  if (p.crouching) {
    p.vx *= 0.84;
  }

  // Gravity (+ fast-fall when holding down in air)
  const fallAccel = input.down && !p.onGround && p.vy > -140 ? GRAVITY * 1.75 : GRAVITY;
  const maxFallVy = input.down && !p.onGround ? 940 : 820;
  p.vy = Math.min(maxFallVy, p.vy + fallAccel * dt);

  const wasOnGround = p.onGround;
  const prevBottom = p.y + p.h;

  // Horizontal move & solid resolve
  p.x += p.vx * dt;
  p.x = Math.max(28, Math.min(WORLD_W - 28 - p.w, p.x));
  for (const col of colliders) {
    if (col.oneWay) continue;
    if (aabbOverlap(p.x, p.y, p.w, p.h, col.x, col.y, col.w, col.h)) {
      if (p.vx > 0) {
        p.x = col.x - p.w;
        p.vx = 0;
      } else if (p.vx < 0) {
        p.x = col.x + col.w;
        p.vx = 0;
      }
    }
  }

  // Vertical move & solid/one-way resolve
  p.y += p.vy * dt;
  p.onGround = false;
  p.standingSentenceId = null;

  for (const col of colliders) {
    if (!aabbOverlap(p.x, p.y, p.w, p.h, col.x, col.y, col.w, col.h)) continue;
    if (col.oneWay) {
      if (p.dropThroughTimer > 0) continue;
      if (p.vy >= 0 && prevBottom <= col.y + 12) {
        p.y = col.y - p.h;
        p.vy = 0;
        p.onGround = true;
        if (col.sentence) {
          p.standingSentenceId = col.sentence.id;
          col.sentence.glow = Math.min(1, col.sentence.glow + dt * 6);
          col.sentence.rippleX = p.x + p.w * 0.5 - col.sentence.x;
          col.sentence.rippleStrength = 1;
        }
      }
    } else if (p.vy >= 0) {
      p.y = col.y - p.h;
      p.vy = 0;
      p.onGround = true;
      // Record safe meadow/stone checkpoint
      if (col.w >= 90) {
        p.lastSafeX = Math.max(col.x + 12, Math.min(col.x + col.w - p.w - 12, p.x));
        p.lastSafeY = col.y - p.h - 2;
      }
    } else if (p.vy < 0) {
      p.y = col.y + col.h;
      p.vy = 0;
    }
  }

  if (!wasOnGround && p.onGround) {
    events.push({ type: 'land' });
  }
  if (p.onGround && Math.abs(p.vx) > 65) {
    events.push({ type: 'step' });
  }

  // Gentle Firefly rescue if Izzy falls into a chasm or torn parchment gap
  if (p.y > WORLD_H + 56) {
    p.x = p.lastSafeX;
    p.y = p.lastSafeY - 12;
    p.vx = 0;
    p.vy = -140;
    spawnParticles(state, p.x + p.w * 0.5, p.y + p.h * 0.5, 22, {
      color: '#7ee8fa',
      color2: '#fde68a',
      speedMin: 40,
      speedMax: 150,
      gravity: 40,
      shape: 'spark',
    });
    addFloatingText(state, p.x + 14, p.y - 16, 'Firefly caught you!', '#1f5c69', '#bae6fd');
  }

  // Animations
  if (p.onGround && Math.abs(p.vx) > 15) {
    p.animTime += dt * (Math.abs(p.vx) / 140);
  } else {
    p.animTime += dt * 1.4;
  }
  p.castPoseTimer = Math.max(0, p.castPoseTimer - dt);
  p.cloakSway += ((-p.vx * 0.045) - p.cloakSway) * Math.min(1, dt * 8);

  // Decay sentence glow
  for (const sent of state.sentences) {
    if (sent.id !== p.standingSentenceId) {
      sent.glow = Math.max(0, sent.glow - dt * 1.8);
      sent.rippleStrength = Math.max(0, sent.rippleStrength - dt * 2.4);
    }
  }

  // Word pickups
  const px = p.x + p.w * 0.5;
  const py = p.y + p.h * 0.5;
  for (const wp of state.wordPickups) {
    if (wp.collected) continue;
    wp.bobPhase += dt * 3;
    if (Math.hypot(px - wp.x, py - wp.y) < 48) {
      events.push(...unlockWordPickup(state, wp));
    }
  }

  // Fireflies
  let collectedHere = 0;
  for (const ff of state.fireflies) {
    ff.phase += dt * 2.4;
    ff.x = ff.baseX + Math.cos(ff.phase * 0.9) * 10;
    ff.y = ff.baseY + Math.sin(ff.phase * 1.35) * 9;
    if (ff.collected) {
      collectedHere++;
      continue;
    }
    if (Math.hypot(px - ff.x, py - ff.y) < 44) {
      ff.collected = true;
      collectedHere++;
      state.score += 100;
      const prevBest = state.chapterFirefliesRecord[state.chapterIndex] || 0;
      if (collectedHere > prevBest) {
        state.chapterFirefliesRecord[state.chapterIndex] = collectedHere;
        state.totalFirefliesCollected = state.chapterFirefliesRecord.reduce((a, b) => a + b, 0);
      }
      spawnParticles(state, ff.x, ff.y, 20, {
        color: '#fde047',
        color2: '#ffffff',
        speedMin: 40,
        speedMax: 165,
        gravity: 30,
        shape: 'spark',
      });
      addFloatingText(state, ff.x, ff.y - 16, '✦ +100', '#7c5206', '#fef08a');
      events.push({ type: 'firefly', count: collectedHere, total: state.fireflies.length });

      if (collectedHere === state.fireflies.length) {
        state.score += 300;
        addFloatingText(state, ff.x, ff.y - 42, 'All Fireflies! +300', '#1f5c69', '#fde68a');
      }
    }
  }

  // Page-Turn Portal status & trigger
  state.portal.pulse += dt * 2.8;
  const wasUnlocked = state.portal.unlocked;
  state.portal.unlocked = collectedHere >= state.chapter.requiredFireflies;
  if (!wasUnlocked && state.portal.unlocked) {
    addFloatingText(
      state,
      state.portal.x,
      state.portal.y - 115,
      state.portal.isFinal ? 'Sanctuary Awakened!' : 'Page Seal Open!',
      '#1f5c69',
      '#fde68a'
    );
  }

  const portalDist = Math.hypot(px - state.portal.x, (p.y + p.h) - state.portal.y);
  if (portalDist < 64) {
    if (state.portal.unlocked) {
      if (!state.clearedChapters.includes(state.chapterIndex)) {
        state.clearedChapters.push(state.chapterIndex);
      }
      state.score += 400;
      if (state.chapterIndex < CHAPTERS.length - 1) {
        const nextIdx = state.chapterIndex + 1;
        state.status = 'page_turn';
        state.pageTransition = {
          active: true,
          timer: 0,
          duration: 1.15,
          nextChapterIndex: nextIdx,
          fromTitle: `Page ${state.chapter.roman} · ${state.chapter.title}`,
          toTitle: `Page ${CHAPTERS[nextIdx].roman} · ${CHAPTERS[nextIdx].title}`,
        };
        events.push({ type: 'page_turn', fromChapter: state.chapterIndex, toChapter: nextIdx });
      } else {
        state.status = 'victory';
        events.push({ type: 'victory' });
      }
    } else if (state.floatingTexts.length === 0 || state.elapsedSec % 2.2 < dt) {
      const need = state.chapter.requiredFireflies - collectedHere;
      addFloatingText(
        state,
        state.portal.x - 40,
        state.portal.y - 96,
        `Gather ${need} more ${need === 1 ? 'Firefly' : 'Fireflies'}`,
        '#6e4c05',
        '#fef08a'
      );
    }
  }

  updateAmbientEntities(state, dt, dragWorldPos);
  updateParticlesAndEffects(state, dt);

  return events;
}

function updateAmbientEntities(state, dt, dragWorldPos) {
  const p = state.player;
  // Firefly companion smoothly glides to dragged word OR orbits Izzy
  let targetX = p.x + p.w * 0.5 + p.facing * 36 + Math.cos(state.elapsedSec * 2.2) * 10;
  let targetY = p.y - 10 + Math.sin(state.elapsedSec * 3.1) * 9;

  if (dragWorldPos) {
    targetX = dragWorldPos.x;
    targetY = dragWorldPos.y;
  }

  const c = state.companion;
  const followRate = dragWorldPos ? 18 : 6.5;
  c.x += (targetX - c.x) * Math.min(1, dt * followRate);
  c.y += (targetY - c.y) * Math.min(1, dt * followRate);
  c.trail.push({ x: c.x, y: c.y, life: 0.42 });
  if (c.trail.length > 18) c.trail.shift();
  for (const pt of c.trail) pt.life = Math.max(0, pt.life - dt);

  // Animate fireflies even in ready state
  if (state.status !== 'playing') {
    for (const ff of state.fireflies) {
      ff.phase += dt * 2.1;
      ff.x = ff.baseX + Math.cos(ff.phase * 0.9) * 10;
      ff.y = ff.baseY + Math.sin(ff.phase * 1.35) * 9;
    }
    for (const wp of state.wordPickups) {
      wp.bobPhase += dt * 2.6;
    }
  }
}

function updateParticlesAndEffects(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      state.particles.splice(i, 1);
      continue;
    }
    pt.vy += pt.gravity * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.rot += pt.vrot * dt;
  }

  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.life -= dt;
    if (ft.life <= 0) {
      state.floatingTexts.splice(i, 1);
      continue;
    }
    ft.y += ft.vy * dt;
  }

  for (let i = state.castBeams.length - 1; i >= 0; i--) {
    const b = state.castBeams[i];
    b.life -= dt;
    if (b.life <= 0) state.castBeams.splice(i, 1);
  }
}

export function computeCampaignProgress(state) {
  const solvedHere = state.objects.filter((o) => o.solved).length;
  const firefliesHere = state.fireflies.filter((f) => f.collected).length;
  const pageParts = state.objects.length + state.fireflies.length;
  const pageFrac = pageParts > 0 ? (solvedHere + firefliesHere) / pageParts : 0;
  const clearedCount = state.clearedChapters.length;
  if (state.status === 'victory' || clearedCount >= CHAPTERS.length) return 1;
  return Math.max(0, Math.min(1, (state.chapterIndex + pageFrac) / CHAPTERS.length));
}
