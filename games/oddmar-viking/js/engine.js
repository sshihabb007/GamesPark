// Oddmar: Viking Forest — Core Simulation Engine & 3 Storybook Nordic Stages

export const FIXED_DT = 1 / 60;
export const VIEW_H = 540;
export const WATER_Y = 468;

const GRAVITY = 1480;
const MOVE_ACCEL = 2250;
const AIR_ACCEL = 1650;
const MAX_SPEED = 278;
const GROUND_DRAG = 1950;
const JUMP_VY = -568;
const MUSHROOM_VY = -665;
const SUPER_MUSHROOM_VY = -848;
const SLAM_VY = 780;

export const STAGES = [
  {
    id: 'pine-creek',
    index: 0,
    name: 'Sunlit Pine Creek',
    shortLabel: '1/3 · SUNLIT PINE CREEK',
    subtitle: 'Bounce crimson mushrooms across foaming Nordic rapids',
    theme: {
      skyTop: '#8fe6d8',
      skyMid: '#d5faec',
      skyLow: '#c6efca',
      sunColor: 'rgba(255, 249, 206, 0.36)',
      farHill: '#59b998',
      midHill: '#3b967d',
      meadowTop: '#c4d841',
      meadowLow: '#8ea82e',
      waterTop: '#78d4d1',
      waterMid: '#43a1a5',
      waterDeep: '#225964',
      shipHue: '#2b6a5a',
      shipHighlight: '#468c77',
      oakColor: '#dc7c24',
    },
    length: 3420,
    spawn: { x: 162, y: 376 },
    checkpoint: { x: 1710, y: 368 },
    portal: { x: 3250, y: 360 },
    platforms: [
      // Frame 1 iconic storybook pier + elevated dragon longship deck + mushroom terrace!
      { x: 30, y: 376, w: 348, h: 170, style: 'pier' },
      { x: 492, y: 382, w: 230, h: 168, style: 'cliff' },
      { x: 678, y: 248, w: 196, h: 34, style: 'ship', hasMast: true },
      // Mid river stepping piers & bouncy chasm
      { x: 855, y: 372, w: 225, h: 176, style: 'pier' },
      { x: 1185, y: 356, w: 255, h: 192, style: 'cliff' },
      { x: 1260, y: 210, w: 175, h: 30, style: 'ship' },
      // Pine canopy high ledge & checkpoint terrace
      { x: 1555, y: 368, w: 315, h: 180, style: 'cliff' },
      { x: 1968, y: 348, w: 215, h: 196, style: 'pier' },
      { x: 2050, y: 194, w: 190, h: 30, style: 'ship', hasMast: true },
      // Rolling log creek ramp + double mushroom leap
      { x: 2275, y: 362, w: 345, h: 184, style: 'cliff' },
      { x: 2735, y: 344, w: 190, h: 202, style: 'pier' },
      // Final Valhalla Rune Stone meadow
      { x: 3020, y: 360, w: 380, h: 190, style: 'cliff' },
    ],
    mushrooms: [
      { x: 312, y: 376, capW: 72, isGiant: true, ambientGlow: true },
      { x: 642, y: 382, capW: 66, isGiant: false },
      { x: 1032, y: 372, capW: 74, isGiant: true },
      { x: 1488, y: 404, capW: 68, isGiant: false, onPost: true },
      { x: 1812, y: 368, capW: 74, isGiant: true },
      { x: 2138, y: 348, capW: 66, isGiant: false },
      { x: 2665, y: 398, capW: 74, isGiant: true, onPost: true },
      { x: 2882, y: 344, capW: 72, isGiant: true },
    ],
    crates: [
      { x: 528, y: 382, reward: 'runes' },
      { x: 1320, y: 356, reward: 'heart' },
      { x: 1760, y: 368, reward: 'runes' },
      { x: 2450, y: 362, reward: 'runes' },
    ],
    brambles: [
      { x: 1225, y: 356, w: 54 },
      { x: 2360, y: 362, w: 58 },
    ],
    logSpawners: [
      { x: 2595, y: 342, minX: 2260, dir: -1, interval: 3.4, speed: 135 },
    ],
    enemies: [
      { type: 'shroom', x: 565, y: 382, minX: 505, maxX: 625 },
      { type: 'goblin', x: 930, y: 372, minX: 870, maxX: 1010 },
      { type: 'shroom', x: 1355, y: 356, minX: 1290, maxX: 1425 },
      { type: 'goblin', x: 1645, y: 368, minX: 1575, maxX: 1735 },
      { type: 'shroom', x: 2025, y: 348, minX: 1980, maxX: 2110 },
      { type: 'goblin', x: 2495, y: 362, minX: 2420, maxX: 2600 },
      { type: 'shroom', x: 3095, y: 360, minX: 3035, maxX: 3185 },
    ],
    hearts: [
      { x: 1345, y: 172 },
      { x: 2145, y: 156 },
    ],
    runeGroups: [
      // Frame 1 glowing 2x2 golden triangle cluster on elevated longship deck + bounce arc
      { kind: 'arc', x: 352, y: 266, count: 4, dx: 36, arcH: 56 },
      { kind: 'grid', x: 742, y: 184, cols: 2, rows: 2, sx: 36, sy: 34 },
      { kind: 'line', x: 902, y: 326, count: 3, dx: 36 },
      { kind: 'arc', x: 1075, y: 220, count: 4, dx: 38, arcH: 54 },
      { kind: 'grid', x: 1316, y: 146, cols: 2, rows: 2, sx: 36, sy: 34 },
      { kind: 'line', x: 1612, y: 320, count: 3, dx: 38 },
      { kind: 'arc', x: 1852, y: 196, count: 5, dx: 36, arcH: 64 },
      { kind: 'grid', x: 2110, y: 130, cols: 2, rows: 2, sx: 36, sy: 34 },
      { kind: 'line', x: 2410, y: 310, count: 4, dx: 38 },
      { kind: 'arc', x: 2918, y: 214, count: 4, dx: 34, arcH: 52 },
    ],
    bgLongships: [
      { x: 605, y: 320, scale: 1.05, flip: false },
      { x: 1980, y: 316, scale: 1.15, flip: true },
      { x: 3120, y: 326, scale: 0.95, flip: false },
    ],
  },
  {
    id: 'longship-rapids',
    index: 1,
    name: 'Dragon-Prow Rapids',
    shortLabel: '2/3 · LONGSHIP RAPIDS',
    subtitle: 'Vault elevated Viking longships, split rolling logs & smash armored trolls',
    theme: {
      skyTop: '#7fdcd8',
      skyMid: '#d9f8e4',
      skyLow: '#e5ecaa',
      sunColor: 'rgba(255, 232, 168, 0.4)',
      farHill: '#479f8b',
      midHill: '#2d796c',
      meadowTop: '#c9cf3b',
      meadowLow: '#8f9627',
      waterTop: '#64cad0',
      waterMid: '#318a99',
      waterDeep: '#1a4959',
      shipHue: '#245b51',
      shipHighlight: '#3f7f70',
      oakColor: '#e06e1e',
    },
    length: 3780,
    spawn: { x: 140, y: 366 },
    checkpoint: { x: 1920, y: 356 },
    portal: { x: 3600, y: 344 },
    platforms: [
      { x: 30, y: 366, w: 310, h: 180, style: 'pier' },
      { x: 430, y: 292, w: 280, h: 36, style: 'ship', hasMast: true },
      { x: 810, y: 374, w: 310, h: 175, style: 'cliff' },
      { x: 960, y: 214, w: 210, h: 32, style: 'ship' },
      // Super-bounce chasm across foaming rapids
      { x: 1270, y: 362, w: 225, h: 186, style: 'pier' },
      { x: 1470, y: 196, w: 245, h: 34, style: 'ship', hasMast: true },
      { x: 1815, y: 356, w: 300, h: 190, style: 'cliff' },
      // Rolling log longship bridge
      { x: 2205, y: 326, w: 390, h: 36, style: 'ship', hasMast: true },
      { x: 2690, y: 372, w: 320, h: 176, style: 'cliff' },
      { x: 2840, y: 208, w: 210, h: 32, style: 'ship' },
      { x: 3110, y: 336, w: 190, h: 210, style: 'pier' },
      { x: 3380, y: 344, w: 380, h: 205, style: 'cliff' },
    ],
    mushrooms: [
      { x: 292, y: 366, capW: 74, isGiant: true, ambientGlow: true },
      { x: 756, y: 404, capW: 68, isGiant: false, onPost: true },
      { x: 1066, y: 374, capW: 74, isGiant: true },
      { x: 1435, y: 362, capW: 76, isGiant: true },
      { x: 1756, y: 398, capW: 70, isGiant: false, onPost: true },
      { x: 2060, y: 356, capW: 72, isGiant: true },
      { x: 2635, y: 396, capW: 70, isGiant: false, onPost: true },
      { x: 2955, y: 372, capW: 76, isGiant: true },
      { x: 3246, y: 336, capW: 74, isGiant: true },
    ],
    crates: [
      { x: 540, y: 292, reward: 'runes' },
      { x: 1345, y: 362, reward: 'heart' },
      { x: 1975, y: 356, reward: 'runes' },
      { x: 2770, y: 372, reward: 'heart' },
    ],
    brambles: [
      { x: 860, y: 374, w: 64 },
      { x: 1860, y: 356, w: 58 },
      { x: 2825, y: 372, w: 66 },
    ],
    logSpawners: [
      { x: 690, y: 272, minX: 420, dir: -1, interval: 3.1, speed: 148 },
      { x: 2575, y: 306, minX: 2190, dir: -1, interval: 2.7, speed: 162 },
    ],
    enemies: [
      { type: 'goblin', x: 590, y: 292, minX: 455, maxX: 670 },
      { type: 'troll', x: 965, y: 374, minX: 930, maxX: 1040, armored: true },
      { type: 'shroom', x: 1585, y: 196, minX: 1495, maxX: 1685 },
      { type: 'goblin', x: 2375, y: 326, minX: 2245, maxX: 2530 },
      { type: 'troll', x: 2910, y: 372, minX: 2895, maxX: 2995, armored: true },
      { type: 'shroom', x: 3175, y: 336, minX: 3120, maxX: 3220 },
      { type: 'troll', x: 3480, y: 344, minX: 3405, maxX: 3545, armored: true },
    ],
    hearts: [
      { x: 1065, y: 174 },
      { x: 2945, y: 168 },
    ],
    runeGroups: [
      { kind: 'arc', x: 326, y: 216, count: 4, dx: 34, arcH: 48 },
      { kind: 'grid', x: 515, y: 224, cols: 3, rows: 2, sx: 36, sy: 34 },
      { kind: 'grid', x: 1020, y: 150, cols: 2, rows: 2, sx: 38, sy: 34 },
      { kind: 'arc', x: 1475, y: 120, count: 5, dx: 38, arcH: 52 },
      { kind: 'line', x: 2290, y: 274, count: 5, dx: 42 },
      { kind: 'grid', x: 2905, y: 144, cols: 2, rows: 2, sx: 36, sy: 34 },
      { kind: 'arc', x: 3282, y: 194, count: 4, dx: 34, arcH: 50 },
    ],
    bgLongships: [
      { x: 560, y: 306, scale: 1.18, flip: false },
      { x: 1620, y: 300, scale: 1.22, flip: true },
      { x: 2490, y: 308, scale: 1.12, flip: false },
      { x: 3450, y: 314, scale: 1.0, flip: true },
    ],
  },
  {
    id: 'valhalla-grove',
    index: 2,
    name: 'Ancient Valhalla Grove',
    shortLabel: '3/3 · VALHALLA GROVE',
    subtitle: 'Topple Skogsrå, the Horned Mushroom-Golem guarding the Valhalla Portal',
    theme: {
      skyTop: '#76d8cf',
      skyMid: '#c9f5e0',
      skyLow: '#e5e396',
      sunColor: 'rgba(255, 236, 152, 0.44)',
      farHill: '#398a7a',
      midHill: '#24665c',
      meadowTop: '#b7c936',
      meadowLow: '#798d24',
      waterTop: '#5ec1c4',
      waterMid: '#2a7b8c',
      waterDeep: '#163f4f',
      shipHue: '#1f5349',
      shipHighlight: '#367567',
      oakColor: '#d9631c',
    },
    length: 3860,
    spawn: { x: 140, y: 372 },
    checkpoint: { x: 2560, y: 366 },
    portal: { x: 3695, y: 368 },
    bossArena: {
      triggerX: 2800,
      minX: 2780,
      maxX: 3760,
      floorY: 368,
      bossX: 3310,
    },
    platforms: [
      { x: 30, y: 372, w: 320, h: 180, style: 'cliff' },
      { x: 455, y: 346, w: 235, h: 200, style: 'pier' },
      { x: 545, y: 196, w: 200, h: 32, style: 'ship', hasMast: true },
      { x: 790, y: 368, w: 310, h: 182, style: 'cliff' },
      { x: 1205, y: 334, w: 260, h: 36, style: 'ship' },
      { x: 1565, y: 366, w: 345, h: 184, style: 'cliff' },
      { x: 1730, y: 208, w: 205, h: 32, style: 'ship', hasMast: true },
      { x: 2010, y: 348, w: 255, h: 198, style: 'pier' },
      { x: 2365, y: 366, w: 335, h: 182, style: 'cliff' },
      // Grand Boss Arena — Ancient Valhalla Grove Clearing
      { x: 2775, y: 368, w: 1030, h: 185, style: 'cliff', isArena: true },
      // Elevated arena platforms framing the open central combat clearing
      { x: 2915, y: 234, w: 145, h: 28, style: 'ship' },
      { x: 3485, y: 234, w: 145, h: 28, style: 'ship' },
    ],
    mushrooms: [
      { x: 298, y: 372, capW: 74, isGiant: true, ambientGlow: true },
      { x: 635, y: 346, capW: 72, isGiant: true },
      { x: 1045, y: 368, capW: 74, isGiant: true },
      { x: 1515, y: 400, capW: 70, isGiant: false, onPost: true },
      { x: 1848, y: 366, capW: 76, isGiant: true },
      { x: 2212, y: 348, capW: 72, isGiant: true },
      // Boss arena tactical super-bounce mushrooms
      { x: 2875, y: 368, capW: 76, isGiant: true },
      { x: 3560, y: 368, capW: 76, isGiant: true },
    ],
    crates: [
      { x: 845, y: 368, reward: 'runes' },
      { x: 1620, y: 366, reward: 'heart' },
      { x: 2450, y: 366, reward: 'heart' },
      { x: 2630, y: 366, reward: 'runes' },
    ],
    brambles: [
      { x: 910, y: 368, w: 62 },
      { x: 1685, y: 366, w: 64 },
      { x: 2075, y: 348, w: 58 },
    ],
    logSpawners: [
      { x: 1450, y: 314, minX: 1190, dir: -1, interval: 2.9, speed: 155 },
    ],
    enemies: [
      { type: 'shroom', x: 525, y: 346, minX: 468, maxX: 595 },
      { type: 'troll', x: 995, y: 368, minX: 965, maxX: 1070, armored: true },
      { type: 'goblin', x: 1320, y: 334, minX: 1225, maxX: 1430 },
      { type: 'troll', x: 1780, y: 366, minX: 1750, maxX: 1860, armored: true },
      { type: 'goblin', x: 2150, y: 348, minX: 2125, maxX: 2235 },
      { type: 'shroom', x: 2495, y: 366, minX: 2390, maxX: 2590 },
    ],
    hearts: [
      { x: 642, y: 156 },
      { x: 1830, y: 166 },
      { x: 2988, y: 192 },
      { x: 3558, y: 192 },
    ],
    runeGroups: [
      { kind: 'arc', x: 338, y: 224, count: 4, dx: 36, arcH: 52 },
      { kind: 'grid', x: 605, y: 132, cols: 2, rows: 2, sx: 38, sy: 34 },
      { kind: 'arc', x: 1090, y: 210, count: 4, dx: 38, arcH: 54 },
      { kind: 'grid', x: 1795, y: 144, cols: 2, rows: 2, sx: 38, sy: 34 },
      { kind: 'line', x: 2415, y: 314, count: 4, dx: 38 },
      { kind: 'line', x: 2945, y: 190, count: 3, dx: 36 },
      { kind: 'line', x: 3515, y: 190, count: 3, dx: 36 },
    ],
    bgLongships: [
      { x: 640, y: 312, scale: 1.1, flip: false },
      { x: 1860, y: 308, scale: 1.15, flip: true },
      { x: 3260, y: 304, scale: 1.25, flip: false },
    ],
  },
];

function createRuneEntities(groups) {
  const runes = [];
  let id = 1;
  for (const g of groups) {
    if (g.kind === 'grid') {
      for (let r = 0; r < g.rows; r++) {
        for (let c = 0; c < g.cols; c++) {
          runes.push({
            id: id++,
            x: g.x + c * g.sx,
            y: g.y + r * g.sy,
            collected: false,
            phase: (r + c) * 0.65,
          });
        }
      }
    } else if (g.kind === 'arc') {
      for (let i = 0; i < g.count; i++) {
        const t = g.count > 1 ? i / (g.count - 1) : 0.5;
        const lift = Math.sin(t * Math.PI) * g.arcH;
        runes.push({
          id: id++,
          x: g.x + i * g.dx,
          y: g.y - lift,
          collected: false,
          phase: i * 0.55,
        });
      }
    } else {
      for (let i = 0; i < g.count; i++) {
        runes.push({
          id: id++,
          x: g.x + i * g.dx,
          y: g.y,
          collected: false,
          phase: i * 0.5,
        });
      }
    }
  }
  return runes;
}

function createStageEntities(stageDef) {
  const mushrooms = stageDef.mushrooms.map((m, idx) => ({
    id: idx + 1,
    x: m.x,
    y: m.y,
    capW: m.capW || 70,
    capH: 26,
    stemH: 30,
    isGiant: Boolean(m.isGiant),
    onPost: Boolean(m.onPost),
    ambientGlow: Boolean(m.ambientGlow),
    compression: 0,
    bounceTimer: 0,
    superFlash: 0,
  }));

  const crates = stageDef.crates.map((c, idx) => ({
    id: idx + 1,
    x: c.x,
    y: c.y,
    w: 42,
    h: 42,
    reward: c.reward || 'runes',
    broken: false,
  }));

  const brambles = stageDef.brambles.map((b, idx) => ({
    id: idx + 1,
    x: b.x,
    y: b.y,
    w: b.w,
    h: 22,
    cleared: false,
  }));

  const enemies = stageDef.enemies.map((e, idx) => ({
    id: idx + 1,
    type: e.type,
    x: e.x,
    y: e.y,
    w: e.type === 'troll' ? 48 : e.type === 'goblin' ? 32 : 38,
    h: e.type === 'troll' ? 54 : e.type === 'goblin' ? 36 : 36,
    vx: e.type === 'goblin' ? 115 : e.type === 'troll' ? 58 : 74,
    dir: -1,
    minX: e.minX,
    maxX: e.maxX,
    hp: e.type === 'troll' ? 2 : 1,
    armored: Boolean(e.armored),
    alive: true,
    hurtTimer: 0,
    stunTimer: 0,
    animPhase: idx * 1.1,
  }));

  const hearts = stageDef.hearts.map((h, idx) => ({
    id: idx + 1,
    x: h.x,
    y: h.y,
    collected: false,
    phase: idx * 0.9,
  }));

  const logSpawners = stageDef.logSpawners.map((sp) => ({
    ...sp,
    timer: 0.7,
  }));

  let boss = null;
  if (stageDef.bossArena) {
    boss = {
      name: 'SKOGSRÅ · HORNED MUSHROOM-GOLEM',
      x: stageDef.bossArena.bossX,
      y: stageDef.bossArena.floorY,
      vx: 0,
      vy: 0,
      w: 84,
      h: 92,
      hp: 8,
      maxHp: 8,
      active: false,
      defeated: false,
      state: 'idle', // 'idle' | 'telegraph_leap' | 'leap' | 'spore_cast' | 'cap_guard' | 'stunned'
      timer: 1.2,
      facing: -1,
      hurtFlash: 0,
      compression: 0,
      onGround: true,
    };
  }

  return {
    mushrooms,
    crates,
    brambles,
    enemies,
    hearts,
    runes: createRuneEntities(stageDef.runeGroups),
    logSpawners,
    logs: [],
    spores: [],
    boss,
  };
}

export function createGameState({ stageIndex = 0, score = 0, runesTotal = 0 } = {}) {
  const safeIndex = Math.max(0, Math.min(STAGES.length - 1, stageIndex));
  const stageDef = STAGES[safeIndex];
  const entities = createStageEntities(stageDef);

  // Seed a welcoming luminous golden Valhalla rune shockwave halo behind the opening mushroom
  // so frame 1 cover screenshots immediately glow with signature Oddmar storybook atmosphere!
  const openingShockwaves = [];
  if (entities.mushrooms.length > 0) {
    const firstM = entities.mushrooms[0];
    openingShockwaves.push({
      x: firstM.x,
      y: firstM.y - 38,
      radius: 82,
      maxRadius: 126,
      age: 0.25,
      life: 1.55,
      isSuper: true,
      ambient: true,
    });
  }

  return {
    stageIndex: safeIndex,
    stage: stageDef,
    status: 'playing', // 'playing' | 'stage_clear' | 'victory' | 'defeat'
    cause: '',
    elapsedSec: 0,
    stageClearTimer: 0,
    score,
    runesTotal,
    stageRunes: 0,
    combo: 0,
    comboTimer: 0,
    enemiesDefeated: 0,
    logsSplit: 0,
    superBounces: 0,
    checkpointActivated: false,
    respawn: { x: stageDef.spawn.x, y: stageDef.spawn.y },
    camera: { x: 0, y: 0, shake: 0 },
    player: {
      x: stageDef.spawn.x,
      y: stageDef.spawn.y,
      vx: 0,
      vy: 0,
      w: 36,
      h: 42,
      facing: 1,
      onGround: true,
      jumpCuttable: false,
      coyoteTimer: 0.1,
      jumpBuffer: 0,
      hp: 3,
      maxHp: 3,
      invulnTimer: 0,
      slamming: false,
      slamWindup: 0,
      slamCooldown: 0,
      axeTimer: 0,
      axeCooldown: 0,
      axeHitIds: new Set(),
      squashX: 1,
      squashY: 1,
      runCycle: 0,
      capeWave: 0,
      crouching: false,
      lastSafeX: stageDef.spawn.x,
      lastSafeY: stageDef.spawn.y,
    },
    ...entities,
    shockwaves: openingShockwaves,
    particles: seedPollenParticles(),
    popups: [],
    prevInput: { jump: false, slam: false, axe: false, down: false },
  };
}

function seedPollenParticles() {
  const list = [];
  for (let i = 0; i < 24; i++) {
    list.push({
      kind: 'pollen',
      x: Math.random() * 1100,
      y: 40 + Math.random() * 380,
      vx: 10 + Math.random() * 18,
      vy: -6 + Math.random() * 12,
      size: 2 + Math.random() * 2.8,
      alpha: 0.35 + Math.random() * 0.45,
      age: Math.random() * 6,
      life: 999,
      color: '#fff6b8',
    });
  }
  return list;
}

function addPopup(S, x, y, text, color = '#ffe57a') {
  S.popups.push({ x, y, vy: -44, text, color, age: 0, life: 0.9 });
}

function getParticleBudget() {
  const scale =
    typeof window !== 'undefined' && window.GamesParkGraphics
      ? window.GamesParkGraphics.getProfile().particleScale
      : 1;
  return { scale, max: Math.max(24, Math.floor(160 * scale)) };
}

function trimParticles(S, maxParticles) {
  let excess = S.particles.length - maxParticles;
  if (excess <= 0) return;
  for (let i = 0; i < S.particles.length && excess > 0; i++) {
    if (S.particles[i].kind !== 'pollen') {
      S.particles.splice(i, 1);
      i--;
      excess--;
    }
  }
  if (excess > 0) {
    S.particles.splice(0, excess);
  }
}

function spawnParticles(S, x, y, count, opts = {}) {
  const {
    kind = 'spark',
    color = '#ffd966',
    speedMin = 60,
    speedMax = 210,
    sizeMin = 3,
    sizeMax = 6,
    lifeMin = 0.3,
    lifeMax = 0.7,
    gravity = 320,
    angleMin = 0,
    angleMax = Math.PI * 2,
  } = opts;
  const budget = getParticleBudget();
  const emitCount = Math.min(budget.max, Math.max(1, Math.round(count * budget.scale)));
  trimParticles(S, Math.max(0, budget.max - emitCount));
  for (let i = 0; i < emitCount; i++) {
    const a = angleMin + Math.random() * (angleMax - angleMin);
    const sp = speedMin + Math.random() * (speedMax - speedMin);
    S.particles.push({
      kind,
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      gravity,
      size: sizeMin + Math.random() * (sizeMax - sizeMin),
      color,
      alpha: 1,
      age: 0,
      life: lifeMin + Math.random() * (lifeMax - lifeMin),
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 9,
    });
  }
}

function spawnShockwave(S, x, y, isSuper = false) {
  S.shockwaves.push({
    x,
    y,
    radius: isSuper ? 26 : 18,
    maxRadius: isSuper ? 168 : 112,
    age: 0,
    life: isSuper ? 0.78 : 0.46,
    isSuper,
    ambient: false,
  });
}

function rectOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function damagePlayer(S, events, knockDir, causeText) {
  const p = S.player;
  if (p.invulnTimer > 0 || S.status !== 'playing') return;
  p.hp = Math.max(0, p.hp - 1);
  p.invulnTimer = 1.35;
  p.slamming = false;
  p.slamWindup = 0;
  p.vx = knockDir * 210;
  p.vy = -340;
  p.onGround = false;
  S.camera.shake = Math.max(S.camera.shake, 10);
  S.combo = 0;
  S.comboTimer = 0;
  spawnParticles(S, p.x, p.y - 20, 12, { color: '#ff5238', speedMax: 240 });
  events.push({ type: 'hurt' });

  if (p.hp <= 0) {
    S.status = 'defeat';
    S.cause = causeText || 'Oddmar fell in the enchanted Nordic forest.';
    events.push({ type: 'defeat', cause: S.cause });
  }
}

function triggerSlamShockwaveEffects(S, events, cx, cy, radius, isSuper) {
  spawnShockwave(S, cx, cy - 12, isSuper);
  S.camera.shake = Math.max(S.camera.shake, isSuper ? 12 : 8);

  // Shatter wooden crates in blast radius
  for (const c of S.crates) {
    if (c.broken) continue;
    const dx = c.x - cx;
    const dy = (c.y - c.h * 0.5) - cy;
    if (Math.hypot(dx, dy) <= radius + 24) {
      breakCrate(S, events, c);
    }
  }

  // Clear spiked brambles in blast radius
  for (const b of S.brambles) {
    if (b.cleared) continue;
    const bx = b.x + b.w * 0.5;
    if (Math.hypot(bx - cx, b.y - cy) <= radius + b.w * 0.45) {
      b.cleared = true;
      S.score += 120;
      addPopup(S, bx, b.y - 24, 'BRAMBLES CLEARED +120', '#a9f578');
      spawnParticles(S, bx, b.y - 10, 14, { color: '#9c231b', speedMax: 220 });
      events.push({ type: 'crate_break' });
    }
  }

  // Smash enemies & crack Troll armor
  for (const e of S.enemies) {
    if (!e.alive) continue;
    const dist = Math.hypot(e.x - cx, (e.y - e.h * 0.5) - cy);
    if (dist <= radius + 22) {
      if (e.armored) {
        e.armored = false;
        e.stunTimer = 1.6;
        e.hurtTimer = 0.35;
        S.score += 150;
        addPopup(S, e.x, e.y - e.h - 10, 'ARMOR SHATTERED!', '#ffd866');
        spawnParticles(S, e.x, e.y - e.h * 0.5, 16, { color: '#a8b8c2', speedMax: 260 });
        events.push({ type: 'crate_break' });
      } else {
        defeatEnemy(S, events, e, 'SHIELD SLAM!');
      }
    }
  }

  // Split rolling logs caught in shockwave
  for (const log of S.logs) {
    if (!log.alive) continue;
    if (Math.hypot(log.x - cx, log.y - cy) <= radius + 26) {
      splitLog(S, events, log);
    }
  }

  // Magnetically harvest nearby golden rune shards inside super-bounce ring
  if (isSuper) {
    for (const r of S.runes) {
      if (r.collected) continue;
      if (Math.hypot(r.x - cx, r.y - cy) <= radius + 16) {
        collectRune(S, events, r);
      }
    }
  }
}

function collectRune(S, events, r) {
  r.collected = true;
  S.runesTotal += 1;
  S.stageRunes += 1;
  S.combo = Math.min(12, S.combo + 1);
  S.comboTimer = 2.6;
  const pts = 50 + Math.min(50, (S.combo - 1) * 10);
  S.score += pts;
  spawnParticles(S, r.x, r.y, 8, { color: '#ffe066', speedMax: 165, gravity: 120 });
  if (S.combo >= 3) {
    addPopup(S, r.x, r.y - 12, `+${pts}`, '#fff08a');
  }
  events.push({ type: 'rune', combo: S.combo });
}

function breakCrate(S, events, c) {
  if (c.broken) return;
  c.broken = true;
  S.score += 100;
  spawnParticles(S, c.x, c.y - 20, 16, {
    kind: 'wood',
    color: '#b87638',
    speedMax: 250,
    gravity: 540,
  });
  events.push({ type: 'crate_break' });

  if (c.reward === 'heart') {
    S.hearts.push({
      id: 900 + c.id,
      x: c.x,
      y: c.y - 34,
      collected: false,
      phase: 0,
    });
    addPopup(S, c.x, c.y - 44, 'HEART BERRY!', '#ff766b');
  } else {
    // Spill 3 golden runes
    for (let i = -1; i <= 1; i++) {
      S.runes.push({
        id: 1000 + c.id * 10 + i,
        x: c.x + i * 28,
        y: c.y - 40 - (i === 0 ? 18 : 0),
        collected: false,
        phase: i,
      });
    }
    addPopup(S, c.x, c.y - 42, 'CRATE SMASH +100', '#ffd866');
  }
}

function splitLog(S, events, log) {
  if (!log.alive) return;
  log.alive = false;
  S.logsSplit += 1;
  S.score += 200;
  addPopup(S, log.x, log.y - 24, 'LOG SPLIT +200', '#ffe27a');
  spawnParticles(S, log.x, log.y, 18, {
    kind: 'wood',
    color: '#a8652e',
    speedMax: 280,
    gravity: 520,
  });
  events.push({ type: 'log_split' });
}

function defeatEnemy(S, events, e, label = '') {
  if (!e.alive) return;
  e.alive = false;
  S.enemiesDefeated += 1;
  const pts = e.type === 'troll' ? 300 : e.type === 'goblin' ? 180 : 150;
  S.score += pts;
  addPopup(S, e.x, e.y - e.h - 8, label ? `${label} +${pts}` : `+${pts}`, '#ffe57a');
  spawnParticles(S, e.x, e.y - e.h * 0.5, 16, {
    color: e.type === 'shroom' ? '#e8432e' : e.type === 'troll' ? '#85a86b' : '#5fd17c',
    speedMax: 240,
  });
  events.push({ type: 'enemy_hit' });
}

function damageBoss(S, events, amount, wasSlam = false) {
  const b = S.boss;
  if (!b || b.defeated) return;
  b.hp = Math.max(0, b.hp - amount);
  b.hurtFlash = 0.35;
  b.compression = wasSlam ? 1.0 : 0.45;
  S.camera.shake = Math.max(S.camera.shake, wasSlam ? 14 : 7);
  spawnParticles(S, b.x, b.y - b.h * 0.65, wasSlam ? 24 : 14, {
    color: wasSlam ? '#ffe47a' : '#ff5e3a',
    speedMax: 290,
  });
  events.push({ type: 'boss_hit' });

  if (b.hp <= 0) {
    b.defeated = true;
    S.score += 1500;
    spawnShockwave(S, b.x, b.y - 45, true);
    spawnParticles(S, b.x, b.y - 45, 38, { color: '#ffd966', speedMax: 340, gravity: 180 });
    addPopup(S, b.x, b.y - 100, 'GOLEM VANQUISHED +1500!', '#fff08a');
    events.push({ type: 'banner', text: 'SKOGSRÅ DEFEATED · ENTER THE VALHALLA PORTAL!' });
  } else if (wasSlam && b.state === 'cap_guard') {
    b.state = 'stunned';
    b.timer = 2.4;
    addPopup(S, b.x, b.y - b.h - 14, 'GUARD CRUSHED!', '#fff08a');
  } else {
    addPopup(S, b.x, b.y - b.h - 10, `-${amount}`, '#ffd866');
  }
}

export function stepSimulation(S, input, dt = FIXED_DT) {
  const events = [];
  S.elapsedSec += dt;

  // Always update ambient particles, shockwaves, and popups
  updateEffects(S, dt);

  if (S.status === 'stage_clear') {
    S.stageClearTimer -= dt;
    if (S.stageClearTimer <= 0) {
      events.push({ type: 'advance_stage', nextStage: S.stageIndex + 1 });
    }
    return events;
  }

  if (S.status !== 'playing') {
    return events;
  }

  const p = S.player;
  const jumpPressed = Boolean(input.jump) && !S.prevInput.jump;
  const slamPressed = Boolean(input.slam) && !S.prevInput.slam;
  const downPressed = Boolean(input.down);
  const downJustPressed = downPressed && !S.prevInput.down;
  const axePressed = Boolean(input.axe) && !S.prevInput.axe;
  S.prevInput = {
    jump: Boolean(input.jump),
    slam: Boolean(input.slam),
    axe: Boolean(input.axe),
    down: downPressed,
  };

  if (S.comboTimer > 0) {
    S.comboTimer -= dt;
    if (S.comboTimer <= 0) S.combo = 0;
  }

  if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  if (p.slamCooldown > 0) p.slamCooldown = Math.max(0, p.slamCooldown - dt);
  if (p.axeCooldown > 0) p.axeCooldown = Math.max(0, p.axeCooldown - dt);
  if (p.axeTimer > 0) p.axeTimer = Math.max(0, p.axeTimer - dt);
  if (p.dropTimer > 0) p.dropTimer = Math.max(0, p.dropTimer - dt);

  // Recover squash & stretch smoothly
  p.squashX += (1 - p.squashX) * Math.min(1, dt * 13);
  p.squashY += (1 - p.squashY) * Math.min(1, dt * 13);

  // Horizontal movement
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveDir !== 0 && !p.slamming) {
    p.facing = moveDir;
    const accel = p.onGround ? MOVE_ACCEL : AIR_ACCEL;
    p.vx += moveDir * accel * dt;
    if (Math.abs(p.vx) > MAX_SPEED) {
      p.vx = Math.sign(p.vx) * MAX_SPEED;
    }
  } else if (!p.slamming) {
    const drag = p.onGround ? GROUND_DRAG : 520;
    if (Math.abs(p.vx) <= drag * dt) p.vx = 0;
    else p.vx -= Math.sign(p.vx) * drag * dt;
  }

  // Safe drop-through from elevated longship decks when pressing Down over lower ground/mushrooms
  if (p.onGround && downJustPressed && !p.slamming) {
    const standingShip = S.stage.platforms.find(
      (plat) => plat.style === 'ship' && p.x + p.w * 0.42 > plat.x && p.x - p.w * 0.42 < plat.x + plat.w && Math.abs(p.y - plat.y) <= 10
    );
    if (standingShip) {
      const hasFloorBelow = S.stage.platforms.some(
        (other) => other !== standingShip && other.y > standingShip.y + 18 && p.x > other.x + 8 && p.x < other.x + other.w - 8
      ) || S.mushrooms.some(
        (m) => m.y > standingShip.y + 18 && Math.abs(p.x - m.x) <= m.capW * 0.65
      );
      if (hasFloorBelow) {
        p.dropTimer = 0.24;
        p.onGround = false;
        p.y += 6;
        p.vy = 110;
      }
    }
  }

  p.crouching = p.onGround && downPressed && moveDir === 0 && !p.slamming;

  // Coyote time & jump buffer
  if (p.onGround) p.coyoteTimer = 0.11;
  else p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);

  if (jumpPressed) p.jumpBuffer = 0.13;
  else p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);

  if (p.jumpBuffer > 0 && p.coyoteTimer > 0 && !p.slamming) {
    p.vy = JUMP_VY;
    p.onGround = false;
    p.jumpCuttable = true;
    p.coyoteTimer = 0;
    p.jumpBuffer = 0;
    p.squashX = 0.82;
    p.squashY = 1.24;
    spawnParticles(S, p.x, p.y, 6, { color: '#d7f2a8', speedMax: 110, angleMin: -Math.PI, angleMax: 0 });
    events.push({ type: 'jump' });
  }

  // Variable jump height (applies only to player-initiated jumps, never cuts mushroom bounces!)
  if (p.vy >= 0) p.jumpCuttable = false;
  if (!input.jump && p.jumpCuttable && p.vy < -240 && !p.slamming) {
    p.vy *= 0.86;
  }

  // Heavy Shield-Slam Trigger:
  // - In midair: Down OR Slam key (K/Shift/Touch SLAM) initiates diving Shield-Slam
  // - On ground: Slam key (K/Shift/Touch SLAM) performs an athletic hop-slam so it always feels instant!
  const wantsAirSlam = !p.onGround && (slamPressed || downJustPressed || (downPressed && p.vy > 40));
  const wantsGroundHopSlam = p.onGround && slamPressed;
  if (!p.slamming && p.slamCooldown <= 0 && (wantsAirSlam || wantsGroundHopSlam)) {
    p.slamming = true;
    p.slamWindup = wantsGroundHopSlam ? 0.12 : 0.065;
    p.vx *= 0.25;
    p.vy = wantsGroundHopSlam ? -240 : -55;
    p.onGround = false;
    p.squashX = 1.18;
    p.squashY = 0.86;
    spawnParticles(S, p.x, p.y - 16, 8, { color: '#ffe57a', speedMax: 150, gravity: 40 });
    events.push({ type: 'slam_start' });
  }

  // Viking Axe Slash Trigger
  if (axePressed && p.axeCooldown <= 0 && !p.slamming) {
    p.axeTimer = 0.22;
    p.axeCooldown = 0.30;
    p.axeHitIds = new Set();
    p.vx += p.facing * 75;
    events.push({ type: 'axe_slash' });
  }

  // Gravity & Shield-Slam plunge physics
  if (p.slamming) {
    if (p.slamWindup > 0) {
      p.slamWindup -= dt;
      p.vy += GRAVITY * 0.45 * dt;
    } else {
      p.vy = SLAM_VY;
      p.vx *= 0.85;
      p.squashX = 0.84;
      p.squashY = 1.26;
      if (Math.random() < 0.65) {
        const budget = getParticleBudget();
        trimParticles(S, Math.max(0, budget.max - 1));
        S.particles.push({
          kind: 'spark',
          x: p.x + (Math.random() - 0.5) * 20,
          y: p.y - 24,
          vx: (Math.random() - 0.5) * 40,
          vy: -90 - Math.random() * 60,
          gravity: 0,
          size: 3.5,
          color: '#ffe57a',
          alpha: 0.9,
          age: 0,
          life: 0.22,
        });
      }
    }
  } else {
    p.vy = Math.min(760, p.vy + GRAVITY * dt);
  }

  // Integrate player position & clamp to world/arena bounds
  const prevY = p.y;
  p.x += p.vx * dt;
  p.y += p.vy * dt;

  let minWorldX = 48;
  let maxWorldX = S.stage.length - 44;
  if (S.boss && S.boss.active && !S.boss.defeated && S.stage.bossArena) {
    minWorldX = S.stage.bossArena.minX + 26;
    maxWorldX = S.stage.bossArena.maxX - 26;
  }
  if (p.x < minWorldX) {
    p.x = minWorldX;
    p.vx = Math.max(0, p.vx);
  }
  if (p.x > maxWorldX) {
    p.x = maxWorldX;
    p.vx = Math.min(0, p.vx);
  }

  // Check Bouncy Mushrooms FIRST (so landing or Shield-Slamming a mushroom cap feels crisp & generous!)
  let bouncedMushroom = false;
  for (const m of S.mushrooms) {
    if (m.bounceTimer > 0) {
      m.bounceTimer = Math.max(0, m.bounceTimer - dt);
      m.compression = Math.sin((m.bounceTimer / 0.42) * Math.PI * 2.5) * (m.bounceTimer / 0.42);
    } else {
      m.compression *= 0.82;
    }
    if (m.superFlash > 0) m.superFlash = Math.max(0, m.superFlash - dt);

    const capTop = m.y - m.stemH - m.capH + 6;
    const halfCap = m.capW * 0.54;
    if (
      p.vy >= 0 &&
      Math.abs(p.x - m.x) <= halfCap + p.w * 0.35 &&
      prevY <= capTop + 20 &&
      p.y >= capTop - 4
    ) {
      const isSuper = p.slamming;
      p.y = capTop;
      p.vy = isSuper ? SUPER_MUSHROOM_VY : MUSHROOM_VY;
      p.onGround = false;
      p.jumpCuttable = false;
      p.slamming = false;
      p.slamWindup = 0;
      p.slamCooldown = 0.24;
      p.squashX = 0.72;
      p.squashY = 1.38;
      m.bounceTimer = 0.44;
      m.compression = isSuper ? 1.0 : 0.75;
      m.superFlash = isSuper ? 0.7 : 0.25;
      bouncedMushroom = true;

      spawnParticles(S, m.x, capTop, isSuper ? 26 : 14, {
        color: isSuper ? '#ffe57a' : '#fff5de',
        speedMin: 70,
        speedMax: isSuper ? 300 : 190,
        gravity: 160,
        angleMin: -Math.PI,
        angleMax: 0,
      });

      if (isSuper) {
        S.superBounces += 1;
        S.score += 125;
        addPopup(S, m.x, capTop - 26, 'VALHALLA SUPER-BOUNCE!', '#fff08a');
        triggerSlamShockwaveEffects(S, events, m.x, capTop, 165, true);
        events.push({ type: 'slam_impact', onMushroom: true });
      } else {
        spawnShockwave(S, m.x, capTop, false);
        events.push({ type: 'mushroom_boing', superBounce: false });
      }
      break;
    }
  }

  // Platform landing collisions (one-way top landing for ship decks, full solid top for piers/cliffs)
  p.onGround = false;
  if (!bouncedMushroom && p.vy >= 0) {
    for (const plat of S.stage.platforms) {
      if (p.dropTimer > 0 && plat.style === 'ship') continue;
      if (p.x + p.w * 0.42 > plat.x && p.x - p.w * 0.42 < plat.x + plat.w) {
        if (prevY <= plat.y + 14 && p.y >= plat.y) {
          p.y = plat.y;
          const wasSlamming = p.slamming;
          const impactVy = p.vy;
          p.vy = 0;
          p.onGround = true;

          // Record safe landing position away from edges
          if (p.x > plat.x + 28 && p.x < plat.x + plat.w - 28) {
            p.lastSafeX = p.x;
            p.lastSafeY = plat.y;
          }

          if (wasSlamming) {
            p.slamming = false;
            p.slamWindup = 0;
            p.slamCooldown = 0.26;
            p.squashX = 1.38;
            p.squashY = 0.68;
            spawnParticles(S, p.x, p.y, 18, {
              color: '#ffe066',
              speedMax: 240,
              angleMin: -Math.PI,
              angleMax: 0,
            });
            triggerSlamShockwaveEffects(S, events, p.x, p.y, 120, false);
            events.push({ type: 'slam_impact', onMushroom: false });
          } else if (impactVy > 220) {
            p.squashX = 1.2;
            p.squashY = 0.84;
          }
          break;
        }
      }
    }
  }

  // Running animation phase
  if (p.onGround && Math.abs(p.vx) > 18) {
    p.runCycle += dt * (Math.abs(p.vx) * 0.045);
  }
  p.capeWave += dt * (4 + Math.abs(p.vx) * 0.02);

  // Axe Slash hitbox check
  if (p.axeTimer > 0) {
    const slashX = p.facing > 0 ? p.x + 6 : p.x - 66;
    const slashY = p.y - p.h - 10;
    const slashW = 60;
    const slashH = p.h + 18;

    for (const c of S.crates) {
      if (c.broken) continue;
      if (rectOverlap(slashX, slashY, slashW, slashH, c.x - c.w * 0.5, c.y - c.h, c.w, c.h)) {
        breakCrate(S, events, c);
      }
    }

    for (const e of S.enemies) {
      if (!e.alive || p.axeHitIds.has(`e-${e.id}`)) continue;
      if (rectOverlap(slashX, slashY, slashW, slashH, e.x - e.w * 0.5, e.y - e.h, e.w, e.h)) {
        p.axeHitIds.add(`e-${e.id}`);
        if (e.armored) {
          e.hurtTimer = 0.25;
          e.vx = p.facing * 90;
          addPopup(S, e.x, e.y - e.h - 8, 'ARMORED! SHIELD-SLAM!', '#a5e6ff');
          spawnParticles(S, e.x, e.y - e.h * 0.5, 8, { color: '#d8e4ea', speedMax: 170 });
          events.push({ type: 'crate_break' });
        } else {
          e.hp -= 1;
          if (e.hp <= 0) {
            defeatEnemy(S, events, e, 'AXE CLEAVE');
          } else {
            e.hurtTimer = 0.3;
            events.push({ type: 'enemy_hit' });
          }
        }
      }
    }

    for (const log of S.logs) {
      if (!log.alive) continue;
      if (rectOverlap(slashX, slashY, slashW, slashH, log.x - log.r, log.y - log.r, log.r * 2, log.r * 2)) {
        splitLog(S, events, log);
      }
    }

    for (const sp of S.spores) {
      if (!sp.alive) continue;
      if (rectOverlap(slashX, slashY, slashW, slashH, sp.x - sp.r, sp.y - sp.r, sp.r * 2, sp.r * 2)) {
        sp.alive = false;
        S.score += 60;
        spawnParticles(S, sp.x, sp.y, 10, { color: '#ff6f52', speedMax: 180 });
        events.push({ type: 'enemy_hit' });
      }
    }

    if (S.boss && S.boss.active && !S.boss.defeated && !p.axeHitIds.has('boss')) {
      const b = S.boss;
      if (rectOverlap(slashX, slashY, slashW, slashH, b.x - b.w * 0.5, b.y - b.h, b.w, b.h)) {
        p.axeHitIds.add('boss');
        if (b.state === 'cap_guard') {
          addPopup(S, b.x, b.y - b.h - 10, 'SHIELD-SLAM THE CAP!', '#ffe27a');
          events.push({ type: 'crate_break' });
        } else {
          damageBoss(S, events, b.state === 'stunned' ? 2 : 1, false);
        }
      }
    }
  }

  // Collect Golden Rune Shards
  for (const r of S.runes) {
    if (r.collected) continue;
    if (Math.hypot(p.x - r.x, (p.y - p.h * 0.5) - r.y) < 34) {
      collectRune(S, events, r);
    }
  }

  // Collect Heart Berries
  for (const h of S.hearts) {
    if (h.collected) continue;
    if (Math.hypot(p.x - h.x, (p.y - p.h * 0.5) - h.y) < 34) {
      h.collected = true;
      if (p.hp < p.maxHp) {
        p.hp += 1;
        addPopup(S, h.x, h.y - 16, '+1 HEART!', '#ff766b');
      } else {
        S.score += 250;
        addPopup(S, h.x, h.y - 16, 'HEART BONUS +250', '#ff9f8e');
      }
      spawnParticles(S, h.x, h.y, 14, { color: '#ff4b3e', speedMax: 190 });
      events.push({ type: 'heart' });
    }
  }

  // Spiked Bramble hazard collision
  for (const b of S.brambles) {
    if (b.cleared) continue;
    if (
      rectOverlap(
        p.x - p.w * 0.36,
        p.y - p.h + 8,
        p.w * 0.72,
        p.h - 8,
        b.x + 4,
        b.y - b.h + 4,
        b.w - 8,
        b.h
      )
    ) {
      if (p.slamming) {
        b.cleared = true;
        S.score += 120;
        addPopup(S, b.x + b.w * 0.5, b.y - 26, 'SMASHED BRAMBLES!', '#b7f582');
        spawnParticles(S, b.x + b.w * 0.5, b.y - 10, 14, { color: '#a8221b', speedMax: 210 });
        events.push({ type: 'crate_break' });
      } else {
        damagePlayer(S, events, p.x < b.x + b.w * 0.5 ? -1 : 1, 'Oddmar tumbled into thorny forest brambles.');
      }
    }
  }

  // Rolling Timber Logs spawners & movement
  for (const sp of S.logSpawners) {
    if (Math.abs(p.x - sp.x) < 760) {
      sp.timer -= dt;
      if (sp.timer <= 0) {
        sp.timer = sp.interval;
        S.logs.push({
          x: sp.x,
          y: sp.y,
          vx: sp.dir * sp.speed,
          minX: sp.minX,
          r: 20,
          rot: 0,
          alive: true,
        });
      }
    }
  }

  let logNearby = false;
  for (const log of S.logs) {
    if (!log.alive) continue;
    log.x += log.vx * dt;
    log.rot += (log.vx * dt) / log.r;
    if (log.x < log.minX - 40) {
      log.alive = false;
      spawnParticles(S, log.x, WATER_Y, 10, { color: '#9df0eb', speedMax: 160, angleMin: -Math.PI, angleMax: 0 });
      continue;
    }
    if (Math.abs(log.x - p.x) < 420) logNearby = true;

    // Player vs Rolling Log
    const dist = Math.hypot(p.x - log.x, (p.y - p.h * 0.45) - log.y);
    if (dist < log.r + 18) {
      if (p.slamming) {
        splitLog(S, events, log);
      } else if (p.vy > 0 && prevY <= log.y - 4) {
        // Stomp-hop off top of rolling log!
        p.vy = -440;
        p.onGround = false;
        addPopup(S, log.x, log.y - 26, 'LOG HOP!', '#ffe27a');
        events.push({ type: 'jump' });
      } else {
        damagePlayer(S, events, Math.sign(p.x - log.x) || -1, 'Flattened by a rolling Viking timber log!');
      }
    }
  }
  if (logNearby) events.push({ type: 'log_rumble' });
  S.logs = S.logs.filter((l) => l.alive);

  // Update Enemies
  for (const e of S.enemies) {
    if (!e.alive) continue;
    e.animPhase += dt * 6;
    if (e.hurtTimer > 0) e.hurtTimer = Math.max(0, e.hurtTimer - dt);
    if (e.stunTimer > 0) {
      e.stunTimer = Math.max(0, e.stunTimer - dt);
    } else {
      e.x += e.dir * Math.abs(e.vx) * dt;
      if (e.x <= e.minX) {
        e.x = e.minX;
        e.dir = 1;
      } else if (e.x >= e.maxX) {
        e.x = e.maxX;
        e.dir = -1;
      }
    }

    // Player vs Enemy collision
    if (
      rectOverlap(
        p.x - p.w * 0.4,
        p.y - p.h + 4,
        p.w * 0.8,
        p.h - 4,
        e.x - e.w * 0.45,
        e.y - e.h + 4,
        e.w * 0.9,
        e.h - 4
      )
    ) {
      const stomping = p.vy > 0 && prevY <= e.y - e.h * 0.45;
      if (p.slamming) {
        if (e.armored) {
          e.armored = false;
          e.stunTimer = 1.6;
          p.vy = -430;
          p.slamming = false;
          addPopup(S, e.x, e.y - e.h - 10, 'ARMOR CRACKED!', '#ffd866');
          triggerSlamShockwaveEffects(S, events, e.x, e.y - 16, 115, false);
          events.push({ type: 'slam_impact', onMushroom: false });
        } else {
          defeatEnemy(S, events, e, 'SLAM CRUSH');
          p.vy = -420;
          p.slamming = false;
          triggerSlamShockwaveEffects(S, events, e.x, e.y - 16, 115, false);
          events.push({ type: 'slam_impact', onMushroom: false });
        }
      } else if (stomping && !e.armored) {
        defeatEnemy(S, events, e, 'STOMP');
        p.vy = -460;
        p.onGround = false;
      } else if (e.stunTimer <= 0) {
        damagePlayer(S, events, p.x < e.x ? -1 : 1, `Defeated by a fierce forest ${e.type}.`);
      }
    }
  }

  // Stage 3 Boss — Horned Mushroom-Golem AI
  if (S.boss && !S.boss.defeated && S.stage.bossArena) {
    updateBoss(S, events, dt, prevY);
  }

  // Update Boss Spore Projectiles
  for (const sp of S.spores) {
    if (!sp.alive) continue;
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    sp.vy += 420 * dt;
    sp.age += dt;
    if (sp.y > WATER_Y + 20 || sp.age > 4) {
      sp.alive = false;
      continue;
    }
    if (Math.hypot(p.x - sp.x, (p.y - p.h * 0.5) - sp.y) < sp.r + 16) {
      sp.alive = false;
      damagePlayer(S, events, Math.sign(sp.vx) || -1, 'Struck by Skogsrå’s crimson spore volley!');
    }
  }
  S.spores = S.spores.filter((sp) => sp.alive);

  // Checkpoint activation
  const cp = S.stage.checkpoint;
  if (!S.checkpointActivated && Math.abs(p.x - cp.x) < 42 && Math.abs(p.y - cp.y) < 70) {
    S.checkpointActivated = true;
    S.respawn = { x: cp.x, y: cp.y };
    S.score += 200;
    spawnShockwave(S, cp.x, cp.y - 38, false);
    addPopup(S, cp.x, cp.y - 74, 'RUNE CHECKPOINT!', '#ffe27a');
    events.push({ type: 'checkpoint' });
  }

  // Foaming River Rapids splash / fall recovery
  if (p.y > WATER_Y + 34) {
    spawnParticles(S, p.x, WATER_Y, 22, {
      color: '#d8fcf9',
      speedMin: 80,
      speedMax: 270,
      angleMin: -Math.PI,
      angleMax: 0,
    });
    events.push({ type: 'splash' });
    p.hp = Math.max(0, p.hp - 1);
    S.combo = 0;
    S.comboTimer = 0;
    S.camera.shake = 10;

    if (p.hp <= 0) {
      S.status = 'defeat';
      S.cause = 'Swept away by the foaming Nordic river rapids.';
      events.push({ type: 'defeat', cause: S.cause });
      return events;
    }

    // Safely place Oddmar back on the last solid pier or checkpoint
    p.x = p.lastSafeX || S.respawn.x;
    p.y = (p.lastSafeY || S.respawn.y) - 18;
    p.vx = 0;
    p.vy = -120;
    p.slamming = false;
    p.slamWindup = 0;
    p.invulnTimer = 1.6;
    addPopup(S, p.x, p.y - 44, 'SPLASH! -1 HEART', '#9df5f0');
  }

  // Valhalla Rune Stone Portal completion check
  const portal = S.stage.portal;
  const bossBlocking = S.boss && !S.boss.defeated;
  if (!bossBlocking && Math.abs(p.x - portal.x) < 52 && Math.abs(p.y - portal.y) < 88) {
    const clearBonus = 500 + p.hp * 200;
    S.score += clearBonus;
    spawnShockwave(S, portal.x, portal.y - 48, true);
    spawnParticles(S, portal.x, portal.y - 48, 34, { color: '#ffe57a', speedMax: 300, gravity: 100 });

    if (S.stageIndex < STAGES.length - 1) {
      S.status = 'stage_clear';
      S.stageClearTimer = 1.65;
      addPopup(S, portal.x, portal.y - 96, `STAGE CLEAR +${clearBonus}!`, '#fff299');
      events.push({ type: 'stage_clear', stageIndex: S.stageIndex });
    } else {
      S.status = 'victory';
      S.cause = `Oddmar conquered all 3 Nordic realms, vanquished Skogsrå, and collected ${S.runesTotal} golden Valhalla runes!`;
      events.push({ type: 'victory', cause: S.cause });
    }
  }

  // Smooth look-ahead camera
  const targetCamX =
    S.boss && S.boss.active && !S.boss.defeated && S.stage.bossArena
      ? S.stage.bossArena.minX - 10
      : Math.max(0, Math.min(S.stage.length - 960, p.x - 310 + p.facing * 55));
  S.camera.x += (targetCamX - S.camera.x) * Math.min(1, dt * 6.5);
  if (S.camera.shake > 0) S.camera.shake = Math.max(0, S.camera.shake - dt * 28);

  return events;
}

function updateBoss(S, events, dt, prevPlayerY) {
  const b = S.boss;
  const p = S.player;
  const arena = S.stage.bossArena;

  if (!b.active) {
    if (p.x >= arena.triggerX) {
      b.active = true;
      b.state = 'idle';
      b.timer = 1.1;
      S.respawn = { x: 2825, y: arena.floorY };
      p.lastSafeX = 2825;
      p.lastSafeY = arena.floorY;
      events.push({ type: 'banner', text: 'BOSS · SKOGSRÅ, HORNED MUSHROOM-GOLEM!' });
      spawnShockwave(S, b.x, b.y - 48, true);
    }
    return;
  }

  if (b.hurtFlash > 0) b.hurtFlash = Math.max(0, b.hurtFlash - dt);
  b.compression *= 0.88;
  b.facing = p.x < b.x ? -1 : 1;
  b.timer -= dt;

  if (b.state === 'idle') {
    b.vx *= 0.85;
    if (b.timer <= 0) {
      const roll = (b.hp + Math.floor(S.elapsedSec)) % 3;
      if (roll === 0) {
        b.state = 'telegraph_leap';
        b.timer = 0.6;
        b.compression = 0.6;
      } else if (roll === 1) {
        b.state = 'spore_cast';
        b.timer = 0.95;
      } else {
        b.state = 'cap_guard';
        b.timer = 2.6;
        b.compression = 0.7;
      }
    }
  } else if (b.state === 'telegraph_leap') {
    b.compression = 0.8;
    if (b.timer <= 0) {
      b.state = 'leap';
      b.onGround = false;
      const dx = Math.max(-340, Math.min(340, p.x - b.x));
      b.vx = dx * 1.15;
      b.vy = -590;
    }
  } else if (b.state === 'leap') {
    b.vy += GRAVITY * 0.9 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y >= arena.floorY) {
      b.y = arena.floorY;
      b.vy = 0;
      b.vx = 0;
      b.onGround = true;
      b.compression = 0.9;
      S.camera.shake = 10;
      spawnShockwave(S, b.x, b.y - 10, false);
      events.push({ type: 'slam_impact', onMushroom: false });
      b.state = 'idle';
      b.timer = 1.05;
    }
  } else if (b.state === 'spore_cast') {
    if (b.timer <= 0.45 && b.timer + dt > 0.45) {
      // Launch 3 crimson spore arcs
      for (let i = -1; i <= 1; i++) {
        S.spores.push({
          x: b.x + b.facing * 24,
          y: b.y - b.h + 18,
          vx: b.facing * (190 + i * 75),
          vy: -310 - Math.abs(i) * 45,
          r: 12,
          age: 0,
          alive: true,
        });
      }
      events.push({ type: 'mushroom_boing', superBounce: false });
    }
    if (b.timer <= 0) {
      b.state = 'idle';
      b.timer = 1.1;
    }
  } else if (b.state === 'cap_guard') {
    b.vx = b.facing * 42;
    b.x += b.vx * dt;
    if (b.timer <= 0) {
      b.state = 'idle';
      b.timer = 0.9;
    }
  } else if (b.state === 'stunned') {
    b.vx *= 0.85;
    if (b.timer <= 0) {
      b.state = 'idle';
      b.timer = 0.85;
    }
  }

  b.x = Math.max(arena.minX + 120, Math.min(arena.maxX - 160, b.x));

  // Player vs Boss interaction
  if (
    rectOverlap(
      p.x - p.w * 0.4,
      p.y - p.h + 4,
      p.w * 0.8,
      p.h - 4,
      b.x - b.w * 0.46,
      b.y - b.h + 8,
      b.w * 0.92,
      b.h - 8
    )
  ) {
    const landingOnCap = (p.vy > 0 && prevPlayerY <= b.y - b.h * 0.45) || (p.slamming && p.vy > 0);
    if (p.slamming && landingOnCap) {
      // Iconic Shield-Slam on the Horned Mushroom-Golem's cap!
      p.vy = -760;
      p.slamming = false;
      p.slamWindup = 0;
      p.slamCooldown = 0.25;
      p.onGround = false;
      spawnShockwave(S, b.x, b.y - b.h + 14, true);
      damageBoss(S, events, 2, true);
      events.push({ type: 'slam_impact', onMushroom: true });
    } else if (landingOnCap) {
      // Safe mushroom-cap bounce even on regular stomp!
      p.vy = -560;
      p.onGround = false;
      b.compression = 0.6;
      if (b.state !== 'cap_guard') {
        damageBoss(S, events, 1, false);
      } else {
        addPopup(S, b.x, b.y - b.h - 14, 'SHIELD-SLAM TO BREAK!', '#ffe27a');
      }
      events.push({ type: 'mushroom_boing', superBounce: false });
    } else if (b.state !== 'stunned') {
      damagePlayer(S, events, p.x < b.x ? -1 : 1, 'Crushed by Skogsrå, the Horned Mushroom-Golem!');
    }
  }
}

function updateEffects(S, dt) {
  // Shockwaves
  for (const sw of S.shockwaves) {
    sw.age += dt;
    const t = Math.min(1, sw.age / sw.life);
    sw.radius = (sw.isSuper ? 26 : 18) + (sw.maxRadius - (sw.isSuper ? 26 : 18)) * (1 - Math.pow(1 - t, 3));
  }
  S.shockwaves = S.shockwaves.filter((sw) => sw.age < sw.life);

  // Particles
  for (const pt of S.particles) {
    if (pt.kind === 'pollen') {
      pt.age += dt;
      pt.x += pt.vx * dt;
      pt.y += Math.sin(pt.age * 1.4) * 9 * dt;
      if (pt.x > 1200) pt.x = -40;
      if (pt.y < 20) pt.y = 400;
      if (pt.y > 440) pt.y = 40;
      continue;
    }
    pt.age += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += (pt.gravity || 0) * dt;
    if (pt.rot !== undefined) pt.rot += (pt.vrot || 0) * dt;
    pt.alpha = Math.max(0, 1 - pt.age / pt.life);
  }
  S.particles = S.particles.filter((pt) => pt.kind === 'pollen' || pt.age < pt.life);

  // Floating popups
  for (const pop of S.popups) {
    pop.age += dt;
    pop.y += pop.vy * dt;
    pop.vy *= 0.96;
  }
  S.popups = S.popups.filter((pop) => pop.age < pop.life);
}

export function computeCampaignProgress(S) {
  const stageFraction = Math.max(0, Math.min(1, S.player.x / Math.max(1, S.stage.portal.x)));
  return Math.min(1, (S.stageIndex + stageFraction) / STAGES.length);
}
