// Never Alone: Spirit Fox — Simulation Engine & 4 Arctic Folklore Chapters
// Deterministic fixed-timestep (60 Hz) platformer physics, Spirit Fox AI/awakening,
// Arctic Blizzard gust/brace cycles, Bola arc physics & ice shattering.

export const FIXED_DT = 1 / 60;
export const WORLD_REF_HEIGHT = 560;
const GRAVITY = 1280;
const MOVE_SPEED = 248;
const GROUND_ACCEL = 2250;
const AIR_ACCEL = 1620;
const JUMP_VEL = -525;
const SPIRIT_JUMP_VEL = -568;
const BOLA_GRAVITY = 640;
const MAX_HEARTS = 3;

export const CHAPTER_META = [
  {
    id: 'frost-tundra',
    roman: 'I',
    name: 'Frost Tundra',
    subtitle: 'Awaken the Spirit Fox beneath the Aurora',
    grad: 'linear-gradient(90deg, #34f5b8, #38d9ff)',
    skyTop: '#091321',
    skyMid: '#152940',
    skyBot: '#25425f',
    auroraColors: ['#34f5b8', '#38d9ff', '#9f7aea'],
    environment: 'tundra',
  },
  {
    id: 'ice-caves',
    roman: 'II',
    name: 'Whispering Ice Caves',
    subtitle: 'Shatter glacial locks with your bone Bola',
    grad: 'linear-gradient(90deg, #38d9ff, #818cf8)',
    skyTop: '#07111e',
    skyMid: '#112840',
    skyBot: '#1d4460',
    auroraColors: ['#38d9ff', '#5eead4', '#818cf8'],
    environment: 'caves',
  },
  {
    id: 'aurora-ridge',
    roman: 'III',
    name: 'Aurora Ridge',
    subtitle: 'Ride tailwind surges & brace against polar gales',
    grad: 'linear-gradient(90deg, #a78bfa, #34f5b8)',
    skyTop: '#0b1226',
    skyMid: '#1b284b',
    skyBot: '#2a4668',
    auroraColors: ['#a78bfa', '#34f5b8', '#38d9ff'],
    environment: 'ridge',
  },
  {
    id: 'blizzard-summit',
    roman: 'IV',
    name: 'Blizzard Summit',
    subtitle: 'Ascend to the Ancient Aurora Spirit Shrine',
    grad: 'linear-gradient(90deg, #ffb347, #34f5b8, #38d9ff)',
    skyTop: '#08101c',
    skyMid: '#162740',
    skyBot: '#274361',
    auroraColors: ['#34f5b8', '#38d9ff', '#c084fc'],
    environment: 'summit',
  },
];

function createRng(seed) {
  let s = (Number(seed) || 2025) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function buildChapterData(chapterIndex) {
  const idx = clamp(chapterIndex | 0, 0, CHAPTER_META.length - 1);
  const meta = CHAPTER_META[idx];

  if (idx === 0) {
    // CHAPTER I — FROST TUNDRA
    return {
      index: 0,
      meta,
      width: 2620,
      deathY: 640,
      spawn: { x: 110, y: 374 },
      blizzardConfig: {
        calmSec: 6.2,
        telegraphSec: 2.2,
        gustSec: 3.1,
        pattern: [-1, -1, 1],
      },
      platforms: [
        { x: -60, y: 420, w: 540, h: 240, kind: 'snow' },
        { x: 250, y: 340, w: 120, h: 22, kind: 'snow', oneWay: true },
        // Chasm 1 (480..770) crossed by Spirit Platforms
        { x: 770, y: 410, w: 560, h: 250, kind: 'snow' },
        { x: 930, y: 330, w: 120, h: 22, kind: 'snow', oneWay: true },
        { x: 1330, y: 420, w: 320, h: 240, kind: 'snow' },
        { x: 1410, y: 334, w: 130, h: 22, kind: 'snow', oneWay: true },
        // Chasm 2 (1650..1870) bridged by Icicle Lock drop_bridge (or agile jump)
        { x: 1870, y: 420, w: 220, h: 240, kind: 'snow' },
        // Chasm 3 (2090..2310) crossed by Totem 2 Spirit Platforms
        { x: 2310, y: 372, w: 360, h: 290, kind: 'shrine' },
      ],
      totems: [
        { id: 'c1-t1', x: 442, y: 420, activated: false, glow: 0 },
        { id: 'c1-t2', x: 2046, y: 420, activated: false, glow: 0 },
      ],
      spiritPlatforms: [
        { id: 'c1-sp1', totemId: 'c1-t1', x: 515, y: 396, w: 102, h: 20, alpha: 0.2, phase: 0, baseX: 515, baseY: 396, moveY: 8, speed: 1.5 },
        { id: 'c1-sp2', totemId: 'c1-t1', x: 642, y: 374, w: 102, h: 20, alpha: 0.2, phase: 1.6, baseX: 642, baseY: 374, moveY: 8, speed: 1.5 },
        { id: 'c1-sp3', totemId: 'c1-t2', x: 2112, y: 392, w: 94, h: 20, alpha: 0.2, phase: 0.6, baseX: 2112, baseY: 392, moveY: 6, speed: 1.7 },
        { id: 'c1-sp4', totemId: 'c1-t2', x: 2218, y: 362, w: 88, h: 20, alpha: 0.2, phase: 2.2, baseX: 2218, baseY: 362, moveY: 6, speed: 1.7 },
      ],
      iceBarriers: [
        { id: 'c1-ib1', x: 1120, y: 314, w: 28, h: 96, broken: false, seed: 11 },
      ],
      icicleLocks: [
        {
          id: 'c1-il1',
          x: 1732,
          y: 234,
          w: 36,
          h: 58,
          broken: false,
          effect: 'drop_bridge',
          bridge: { x: 1664, y: 424, w: 192, h: 32, startY: 286 },
        },
      ],
      fallingBridges: [],
      wisps: [
        { id: 'c1-w1', x: 310, y: 298, baseY: 298, collected: false, trapped: false, value: 150, phase: 0.2 },
        { id: 'c1-w2', x: 632, y: 324, baseY: 324, collected: false, trapped: false, value: 150, phase: 1.1 },
        { id: 'c1-w3', x: 1196, y: 368, baseY: 368, collected: false, trapped: false, value: 150, phase: 2.0 },
        { id: 'c1-w4', x: 1475, y: 288, baseY: 288, collected: false, trapped: true, value: 200, phase: 2.8 },
        { id: 'c1-w5', x: 1760, y: 374, baseY: 374, collected: false, trapped: false, value: 150, phase: 3.6 },
        { id: 'c1-w6', x: 2258, y: 316, baseY: 316, collected: false, trapped: false, value: 200, phase: 4.5 },
      ],
      campfires: [
        { id: 'c1-cf1', x: 152, y: 420, lit: true, flamePhase: 0 },
        { id: 'c1-cf2', x: 1368, y: 420, lit: false, flamePhase: 1.4 },
      ],
      hazards: [
        { id: 'c1-hz1', kind: 'frost_spikes', x: 856, y: 396, w: 46, h: 14 },
      ],
      goal: { x: 2470, y: 372, w: 72, h: 112, isFinalShrine: false },
    };
  }

  if (idx === 1) {
    // CHAPTER II — WHISPERING ICE CAVES
    return {
      index: 1,
      meta,
      width: 2740,
      deathY: 640,
      spawn: { x: 105, y: 374 },
      blizzardConfig: {
        calmSec: 6.8,
        telegraphSec: 2.2,
        gustSec: 3.0,
        pattern: [-1, -1, -1],
      },
      platforms: [
        { x: -60, y: 420, w: 600, h: 240, kind: 'cave' },
        { x: 540, y: 392, w: 300, h: 268, kind: 'cave' },
        // Chasm 1 (840..1220) Spirit Cavern crossing
        { x: 1220, y: 414, w: 500, h: 246, kind: 'cave' },
        { x: 1410, y: 332, w: 128, h: 22, kind: 'ice', oneWay: true },
        // Chasm 2 (1720..1950) dropped ice-slab bridge
        { x: 1950, y: 406, w: 230, h: 254, kind: 'cave' },
        // Chasm 3 (2180..2430) Spirit Platform climb
        { x: 2430, y: 356, w: 360, h: 304, kind: 'shrine' },
      ],
      totems: [
        { id: 'c2-t1', x: 804, y: 392, activated: false, glow: 0 },
        { id: 'c2-t2', x: 2138, y: 406, activated: false, glow: 0 },
      ],
      spiritPlatforms: [
        { id: 'c2-sp1', totemId: 'c2-t1', x: 874, y: 382, w: 94, h: 20, alpha: 0.2, phase: 0, baseX: 874, baseY: 382, moveY: 12, speed: 1.6 },
        { id: 'c2-sp2', totemId: 'c2-t1', x: 996, y: 352, w: 96, h: 20, alpha: 0.2, phase: 1.8, baseX: 996, baseY: 352, moveY: 14, speed: 1.6 },
        { id: 'c2-sp3', totemId: 'c2-t1', x: 1114, y: 386, w: 90, h: 20, alpha: 0.2, phase: 3.1, baseX: 1114, baseY: 386, moveY: 10, speed: 1.6 },
        { id: 'c2-sp4', totemId: 'c2-t2', x: 2212, y: 382, w: 94, h: 20, alpha: 0.2, phase: 0.5, baseX: 2212, baseY: 382, moveY: 8, speed: 1.8 },
        { id: 'c2-sp5', totemId: 'c2-t2', x: 2324, y: 352, w: 90, h: 20, alpha: 0.2, phase: 2.0, baseX: 2324, baseY: 352, moveY: 8, speed: 1.8 },
      ],
      iceBarriers: [
        { id: 'c2-ib1', x: 432, y: 320, w: 30, h: 100, broken: false, seed: 21 },
        { id: 'c2-ib2', x: 1584, y: 314, w: 30, h: 100, broken: false, seed: 22 },
      ],
      icicleLocks: [
        {
          id: 'c2-il1',
          x: 682,
          y: 238,
          w: 36,
          h: 56,
          broken: false,
          effect: 'free_wisp',
          wispId: 'c2-w2',
        },
        {
          id: 'c2-il2',
          x: 1816,
          y: 226,
          w: 38,
          h: 60,
          broken: false,
          effect: 'drop_bridge',
          bridge: { x: 1736, y: 412, w: 200, h: 32, startY: 278 },
        },
      ],
      fallingBridges: [],
      wisps: [
        { id: 'c2-w1', x: 492, y: 374, baseY: 374, collected: false, trapped: false, value: 150, phase: 0.4 },
        { id: 'c2-w2', x: 698, y: 332, baseY: 332, collected: false, trapped: true, value: 200, phase: 1.3 },
        { id: 'c2-w3', x: 1044, y: 300, baseY: 300, collected: false, trapped: false, value: 150, phase: 2.1 },
        { id: 'c2-w4', x: 1474, y: 288, baseY: 288, collected: false, trapped: true, value: 200, phase: 2.9 },
        { id: 'c2-w5', x: 1835, y: 362, baseY: 362, collected: false, trapped: false, value: 150, phase: 3.7 },
        { id: 'c2-w6', x: 2368, y: 304, baseY: 304, collected: false, trapped: false, value: 200, phase: 4.4 },
      ],
      campfires: [
        { id: 'c2-cf1', x: 144, y: 420, lit: true, flamePhase: 0.2 },
        { id: 'c2-cf2', x: 1272, y: 414, lit: false, flamePhase: 1.7 },
      ],
      hazards: [
        { id: 'c2-hz1', kind: 'frost_spikes', x: 1356, y: 400, w: 48, h: 14 },
        { id: 'c2-hz2', kind: 'frost_spikes', x: 2024, y: 392, w: 44, h: 14 },
      ],
      goal: { x: 2592, y: 356, w: 72, h: 112, isFinalShrine: false },
    };
  }

  if (idx === 2) {
    // CHAPTER III — AURORA RIDGE
    return {
      index: 2,
      meta,
      width: 2840,
      deathY: 640,
      spawn: { x: 105, y: 374 },
      blizzardConfig: {
        calmSec: 4.8,
        telegraphSec: 2.0,
        gustSec: 3.4,
        pattern: [1, -1, 1, -1],
      },
      platforms: [
        { x: -60, y: 420, w: 560, h: 240, kind: 'snow' },
        { x: 300, y: 338, w: 120, h: 22, kind: 'snow', oneWay: true },
        // Tailwind Leap Canyon 1 (500..770) — tailwind soar OR safety spirit step
        { x: 770, y: 400, w: 560, h: 260, kind: 'snow' },
        { x: 940, y: 320, w: 118, h: 22, kind: 'ice', oneWay: true },
        // Spirit Bridge Canyon (1330..1760)
        { x: 1760, y: 394, w: 230, h: 266, kind: 'snow' },
        // Tailwind Leap Canyon 2 (1990..2250) + safety spirit step
        { x: 2250, y: 378, w: 640, h: 282, kind: 'shrine' },
        { x: 2430, y: 298, w: 120, h: 22, kind: 'snow', oneWay: true },
      ],
      totems: [
        { id: 'c3-t1', x: 468, y: 420, activated: false, glow: 0 },
        { id: 'c3-t2', x: 1296, y: 400, activated: false, glow: 0 },
        { id: 'c3-t3', x: 1954, y: 394, activated: false, glow: 0 },
      ],
      spiritPlatforms: [
        // Optional safety step in Tailwind Canyon 1
        { id: 'c3-sp0', totemId: 'c3-t1', x: 584, y: 404, w: 108, h: 20, alpha: 0.2, phase: 0.3, baseX: 584, baseY: 404, moveY: 8, speed: 1.5 },
        // Main Spirit Canyon sequence
        { id: 'c3-sp1', totemId: 'c3-t2', x: 1368, y: 382, w: 94, h: 20, alpha: 0.2, phase: 0, baseX: 1368, baseY: 382, moveY: 12, speed: 1.7 },
        { id: 'c3-sp2', totemId: 'c3-t2', x: 1496, y: 350, w: 100, h: 20, alpha: 0.2, phase: 1.6, baseX: 1496, baseY: 350, moveY: 14, speed: 1.7 },
        { id: 'c3-sp3', totemId: 'c3-t2', x: 1630, y: 376, w: 96, h: 20, alpha: 0.2, phase: 3.1, baseX: 1630, baseY: 376, moveY: 12, speed: 1.7 },
        // Safety step in Tailwind Canyon 2
        { id: 'c3-sp4', totemId: 'c3-t3', x: 2068, y: 388, w: 104, h: 20, alpha: 0.2, phase: 0.9, baseX: 2068, baseY: 388, moveY: 10, speed: 1.6 },
      ],
      iceBarriers: [
        { id: 'c3-ib1', x: 1096, y: 300, w: 30, h: 100, broken: false, seed: 31 },
        { id: 'c3-ib2', x: 2354, y: 278, w: 30, h: 100, broken: false, seed: 32 },
      ],
      icicleLocks: [
        {
          id: 'c3-il1',
          x: 2116,
          y: 216,
          w: 36,
          h: 58,
          broken: false,
          effect: 'free_wisp',
          wispId: 'c3-w5',
        },
      ],
      fallingBridges: [],
      wisps: [
        { id: 'c3-w1', x: 358, y: 296, baseY: 296, collected: false, trapped: false, value: 150, phase: 0.1 },
        { id: 'c3-w2', x: 636, y: 308, baseY: 308, collected: false, trapped: false, value: 200, phase: 1.2 },
        { id: 'c3-w3', x: 998, y: 274, baseY: 274, collected: false, trapped: true, value: 200, phase: 2.0 },
        { id: 'c3-w4', x: 1546, y: 296, baseY: 296, collected: false, trapped: true, value: 200, phase: 2.8 },
        { id: 'c3-w5', x: 2132, y: 326, baseY: 326, collected: false, trapped: true, value: 200, phase: 3.5 },
        { id: 'c3-w6', x: 2490, y: 254, baseY: 254, collected: false, trapped: false, value: 250, phase: 4.3 },
      ],
      campfires: [
        { id: 'c3-cf1', x: 146, y: 420, lit: true, flamePhase: 0.4 },
        { id: 'c3-cf2', x: 1216, y: 400, lit: false, flamePhase: 2.1 },
      ],
      hazards: [
        { id: 'c3-hz1', kind: 'frost_spikes', x: 866, y: 386, w: 48, h: 14 },
        { id: 'c3-hz2', kind: 'frost_spikes', x: 1844, y: 380, w: 48, h: 14 },
      ],
      goal: { x: 2690, y: 378, w: 72, h: 112, isFinalShrine: false },
    };
  }

  // CHAPTER IV — BLIZZARD SUMMIT (Ancient Aurora Spirit Shrine)
  return {
    index: 3,
    meta,
    width: 3020,
    deathY: 640,
    spawn: { x: 105, y: 374 },
    blizzardConfig: {
      calmSec: 4.4,
      telegraphSec: 2.0,
      gustSec: 3.6,
      pattern: [-1, 1, -1, 1],
    },
    platforms: [
      { x: -60, y: 420, w: 490, h: 240, kind: 'snow' },
      { x: 430, y: 398, w: 470, h: 262, kind: 'snow' },
      { x: 588, y: 318, w: 122, h: 22, kind: 'ice', oneWay: true },
      // Summit Spirit Stairway (900..1360)
      { x: 1360, y: 382, w: 250, h: 278, kind: 'snow' },
      // Summit Ravine (1610..1850) — Icicle Lock drops solid Glacier Bridge
      { x: 1850, y: 388, w: 480, h: 272, kind: 'snow' },
      { x: 2020, y: 306, w: 124, h: 22, kind: 'ice', oneWay: true },
      // Final Aurora Ascent (2330..2670)
      { x: 2670, y: 344, w: 410, h: 316, kind: 'shrine' },
    ],
    totems: [
      { id: 'c4-t1', x: 866, y: 398, activated: false, glow: 0 },
      { id: 'c4-t2', x: 2292, y: 388, activated: false, glow: 0 },
    ],
    spiritPlatforms: [
      { id: 'c4-sp1', totemId: 'c4-t1', x: 934, y: 384, w: 94, h: 20, alpha: 0.2, phase: 0, baseX: 934, baseY: 384, moveY: 12, speed: 1.8 },
      { id: 'c4-sp2', totemId: 'c4-t1', x: 1062, y: 350, w: 96, h: 20, alpha: 0.2, phase: 1.5, baseX: 1062, baseY: 350, moveY: 14, speed: 1.8 },
      { id: 'c4-sp3', totemId: 'c4-t1', x: 1196, y: 368, w: 98, h: 20, alpha: 0.2, phase: 3.0, baseX: 1196, baseY: 368, moveY: 12, speed: 1.8 },
      { id: 'c4-sp4', totemId: 'c4-t2', x: 2368, y: 374, w: 96, h: 20, alpha: 0.2, phase: 0.4, baseX: 2368, baseY: 374, moveY: 10, speed: 1.9 },
      { id: 'c4-sp5', totemId: 'c4-t2', x: 2504, y: 344, w: 100, h: 20, alpha: 0.2, phase: 2.1, baseX: 2504, baseY: 344, moveY: 10, speed: 1.9 },
    ],
    iceBarriers: [
      { id: 'c4-ib1', x: 388, y: 320, w: 30, h: 100, broken: false, seed: 41 },
      { id: 'c4-ib2', x: 1956, y: 288, w: 30, h: 100, broken: false, seed: 42 },
      { id: 'c4-ib3', x: 2196, y: 288, w: 30, h: 100, broken: false, seed: 43 },
    ],
    icicleLocks: [
      {
        id: 'c4-il1',
        x: 1712,
        y: 208,
        w: 38,
        h: 62,
        broken: false,
        effect: 'drop_bridge',
        bridge: { x: 1626, y: 392, w: 208, h: 32, startY: 262 },
      },
    ],
    fallingBridges: [],
    wisps: [
      { id: 'c4-w1', x: 648, y: 274, baseY: 274, collected: false, trapped: false, value: 200, phase: 0.2 },
      { id: 'c4-w2', x: 1110, y: 294, baseY: 294, collected: false, trapped: false, value: 200, phase: 1.1 },
      { id: 'c4-w3', x: 1730, y: 338, baseY: 338, collected: false, trapped: false, value: 200, phase: 1.9 },
      { id: 'c4-w4', x: 2082, y: 262, baseY: 262, collected: false, trapped: true, value: 250, phase: 2.7 },
      { id: 'c4-w5', x: 2248, y: 340, baseY: 340, collected: false, trapped: false, value: 200, phase: 3.4 },
      { id: 'c4-w6', x: 2554, y: 290, baseY: 290, collected: false, trapped: false, value: 300, phase: 4.4 },
    ],
    campfires: [
      { id: 'c4-cf1', x: 146, y: 420, lit: true, flamePhase: 0.1 },
      { id: 'c4-cf2', x: 1430, y: 382, lit: false, flamePhase: 1.9 },
      { id: 'c4-cf3', x: 2714, y: 344, lit: true, flamePhase: 3.1 },
    ],
    hazards: [
      { id: 'c4-hz1', kind: 'frost_spikes', x: 512, y: 384, w: 48, h: 14 },
      { id: 'c4-hz2', kind: 'frost_spikes', x: 758, y: 384, w: 48, h: 14 },
      { id: 'c4-hz3', kind: 'frost_spikes', x: 2084, y: 374, w: 48, h: 14 },
    ],
    goal: { x: 2838, y: 344, w: 94, h: 136, isFinalShrine: true },
  };
}

function createInitialSnow(rng, count = 95) {
  const flakes = [];
  for (let i = 0; i < count; i++) {
    flakes.push({
      x: rng(),
      y: rng(),
      r: 1.2 + rng() * 2.4,
      speed: 24 + rng() * 48,
      drift: (rng() - 0.5) * 20,
      phase: rng() * Math.PI * 2,
      layer: i % 3,
    });
  }
  return flakes;
}

export function createGameState({ seed = 2025, chapterIndex = 0 } = {}) {
  const rng = createRng(seed);
  const state = {
    seed,
    rng,
    status: 'playing', // 'playing' | 'chapter_clear' | 'victory' | 'gameover'
    elapsedSec: 0,
    chapterIndex: clamp(chapterIndex | 0, 0, CHAPTER_META.length - 1),
    chapter: null,
    score: 0,
    totalWispsCollected: 0,
    wispStreak: 0,
    hearts: MAX_HEARTS,
    maxHearts: MAX_HEARTS,
    checkpoint: { x: 110, y: 374 },
    player: null,
    fox: null,
    bolas: [],
    particles: [],
    floatingTexts: [],
    snow: createInitialSnow(rng, 98),
    blizzard: {
      phase: 'calm', // 'calm' | 'telegraph' | 'gust'
      dir: -1,
      strength: 0,
      timer: 4.5,
      patternIdx: 0,
      bracedScored: false,
    },
    camera: { x: 0, y: 0, shake: 0 },
    transitionTimer: 0,
    prevInput: { jump: false, fox: false, bola: false, down: false },
    hintText: '',
    hintTimer: 0,
  };

  loadChapterIntoState(state, state.chapterIndex, { keepScore: false });
  return state;
}

export function loadChapterIntoState(S, chapterIndex, { keepScore = true } = {}) {
  const idx = clamp(chapterIndex | 0, 0, CHAPTER_META.length - 1);
  const chapter = buildChapterData(idx);
  S.chapterIndex = idx;
  S.chapter = chapter;
  S.status = 'playing';
  S.transitionTimer = 0;
  if (!keepScore) {
    S.score = 0;
    S.totalWispsCollected = 0;
    S.wispStreak = 0;
  }
  S.hearts = S.maxHearts;
  S.checkpoint = { x: chapter.spawn.x, y: chapter.spawn.y };
  S.player = {
    x: chapter.spawn.x,
    y: chapter.spawn.y,
    w: 26,
    h: 44,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    bracing: false,
    coyoteTimer: 0.13,
    jumpBuffer: 0,
    bolaCooldown: 0,
    bolaAnim: 0,
    invulnTimer: 0,
    walkPhase: 0,
    stepTimer: 0,
    tailwindTimer: 0,
  };
  S.fox = {
    x: chapter.spawn.x - 42,
    y: chapter.spawn.y + 18,
    vx: 0,
    vy: 0,
    facing: 1,
    mode: 'follow', // 'follow' | 'guide'
    targetX: chapter.spawn.x - 42,
    targetY: chapter.spawn.y + 18,
    totemId: null,
    tailPhase: 0,
    runPhase: 0,
    glow: 0.45,
    yipTimer: 0,
  };
  S.bolas = [];
  S.particles = [];
  S.floatingTexts = [];
  S.blizzard = {
    phase: 'calm',
    dir: chapter.blizzardConfig.pattern[0] || -1,
    strength: 0,
    timer: Math.min(5.2, chapter.blizzardConfig.calmSec),
    patternIdx: 0,
    bracedScored: false,
  };
  S.camera = { x: Math.max(0, chapter.spawn.x - 160), y: 0, shake: 0 };
  S.prevInput = { jump: false, fox: false, bola: false, down: false };
}

function spawnParticle(S, p) {
  const pScale = typeof window !== 'undefined' ? (window.GamesParkGraphics?.getProfile?.()?.particleScale ?? 1) : 1;
  const maxParticles = Math.max(24, Math.round(160 * pScale));
  if (S.particles.length >= maxParticles) {
    S.particles.splice(0, S.particles.length - maxParticles + 1);
  }
  S.particles.push(p);
}

function spawnBurst(S, x, y, count, color, opts = {}) {
  const speedMin = opts.speedMin ?? 45;
  const speedMax = opts.speedMax ?? 190;
  const gravity = opts.gravity ?? 380;
  const lifeMin = opts.lifeMin ?? 0.3;
  const lifeMax = opts.lifeMax ?? 0.72;
  const sizeMin = opts.sizeMin ?? 2;
  const sizeMax = opts.sizeMax ?? 5.5;
  const shape = opts.shape ?? 'circle';
  for (let i = 0; i < count; i++) {
    const angle = (opts.angleBase ?? 0) + (S.rng() - 0.5) * (opts.spread ?? Math.PI * 2);
    const spd = speedMin + S.rng() * (speedMax - speedMin);
    const life = lifeMin + S.rng() * (lifeMax - lifeMin);
    spawnParticle(S, {
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd - (opts.lift ?? 25),
      gravity,
      size: sizeMin + S.rng() * (sizeMax - sizeMin),
      color,
      shape,
      life,
      maxLife: life,
      rot: S.rng() * Math.PI * 2,
      vrot: (S.rng() - 0.5) * 9,
    });
  }
}

function addFloatingText(S, x, y, text, color = '#9ef7ff') {
  S.floatingTexts.push({ x, y, text, color, life: 1.15, maxLife: 1.15 });
}

function getSolidRects(S) {
  const solids = [];
  const ch = S.chapter;
  for (let i = 0; i < ch.platforms.length; i++) {
    solids.push(ch.platforms[i]);
  }
  for (let i = 0; i < ch.spiritPlatforms.length; i++) {
    const sp = ch.spiritPlatforms[i];
    if (sp.alpha >= 0.35) {
      solids.push({ x: sp.x, y: sp.y, w: sp.w, h: sp.h, oneWay: true });
    }
  }
  for (let i = 0; i < ch.iceBarriers.length; i++) {
    const ib = ch.iceBarriers[i];
    if (!ib.broken) solids.push(ib);
  }
  for (let i = 0; i < ch.fallingBridges.length; i++) {
    const fb = ch.fallingBridges[i];
    if (fb.settled) solids.push(fb);
  }
  return solids;
}

function findBestFoxTarget(S) {
  const p = S.player;
  const ch = S.chapter;
  const px = p.x + p.w * 0.5;
  const py = p.y + p.h * 0.5;

  // 1. Prefer nearest Spirit Totem within generous range (favoring ahead in facing direction)
  let bestTotem = null;
  let bestScore = Infinity;
  for (const t of ch.totems) {
    const dx = t.x - px;
    const dy = (t.y - 42) - py;
    const dist = Math.hypot(dx, dy);
    if (dist <= 500) {
      const aheadBias = dx * p.facing >= -60 ? 0.72 : 1.18;
      const score = dist * aheadBias;
      if (score < bestScore) {
        bestScore = score;
        bestTotem = t;
      }
    }
  }
  if (bestTotem) {
    return {
      x: bestTotem.x,
      y: bestTotem.y - 54,
      totemId: bestTotem.id,
    };
  }

  // 2. Otherwise hover near closest Spirit Platform
  let bestSp = null;
  let bestSpDist = Infinity;
  for (const sp of ch.spiritPlatforms) {
    const cx = sp.x + sp.w * 0.5;
    const cy = sp.y - 26;
    const dist = Math.hypot(cx - px, cy - py);
    if (dist <= 440 && dist < bestSpDist) {
      bestSpDist = dist;
      bestSp = sp;
    }
  }
  if (bestSp) {
    return {
      x: bestSp.x + bestSp.w * 0.5,
      y: bestSp.y - 34,
      totemId: bestSp.totemId || null,
    };
  }

  // 3. Free spirit leap forward
  return {
    x: clamp(px + p.facing * 155, 40, ch.width - 40),
    y: clamp(py - 28, 120, 440),
    totemId: null,
  };
}

function commandSpiritFox(S, events) {
  const fox = S.fox;
  const p = S.player;
  if (fox.mode === 'follow') {
    const tgt = findBestFoxTarget(S);
    fox.mode = 'guide';
    fox.targetX = tgt.x;
    fox.targetY = tgt.y;
    fox.totemId = tgt.totemId;
    fox.yipTimer = 0.45;
    fox.facing = tgt.x >= fox.x ? 1 : -1;

    // Count platforms awakened by this guidance
    let awakened = 0;
    for (const sp of S.chapter.spiritPlatforms) {
      const dist = Math.hypot((sp.x + sp.w * 0.5) - tgt.x, sp.y - tgt.y);
      if ((tgt.totemId && sp.totemId === tgt.totemId) || dist <= 360) {
        awakened++;
      }
    }
    spawnBurst(S, fox.x, fox.y, 16, '#84f5ff', { speedMin: 40, speedMax: 170, gravity: -30 });
    spawnBurst(S, tgt.x, tgt.y, 12, '#34f5b8', { speedMin: 30, speedMax: 120, gravity: -20 });
    if (awakened > 0) {
      addFloatingText(S, tgt.x, tgt.y - 24, 'SPIRIT AWAKENED', '#8ef8ff');
    }
    events.push({ type: 'fox_send', awakened });
  } else {
    fox.mode = 'follow';
    fox.totemId = null;
    fox.yipTimer = 0.25;
    fox.facing = p.x >= fox.x ? 1 : -1;
    spawnBurst(S, fox.x, fox.y, 10, '#c2f7ff', { speedMin: 25, speedMax: 110, gravity: -20 });
    events.push({ type: 'fox_recall' });
  }
}

function throwBola(S, holdingUp, events) {
  const p = S.player;
  const ch = S.chapter;
  if (p.bolaCooldown > 0 || S.bolas.length >= 2) return;

  p.bolaCooldown = 0.3;
  p.bolaAnim = 0.28;

  const ox = p.x + p.w * 0.5 + p.facing * 12;
  const oy = p.y + 14;

  // Smart aim assist toward nearby breakable Ice Barriers, Icicle Locks, or Trapped Wisps
  let bestTarget = null;
  let bestDist = Infinity;
  const candidates = [];
  for (const ib of ch.iceBarriers) {
    if (!ib.broken) candidates.push({ x: ib.x + ib.w * 0.5, y: ib.y + ib.h * 0.45 });
  }
  for (const il of ch.icicleLocks) {
    if (!il.broken) candidates.push({ x: il.x + il.w * 0.5, y: il.y + il.h * 0.5 });
  }
  for (const w of ch.wisps) {
    if (!w.collected && w.trapped) candidates.push({ x: w.x, y: w.y });
  }

  for (const c of candidates) {
    const dx = c.x - ox;
    const dy = c.y - oy;
    const dist = Math.hypot(dx, dy);
    // Allow generous forward cone (and slightly behind overhead for icicle locks)
    if (dist <= 390 && dx * p.facing >= -45 && dy <= 90 && dy >= -260) {
      if (dist < bestDist) {
        bestDist = dist;
        bestTarget = c;
      }
    }
  }

  let vx = p.facing * 485;
  let vy = holdingUp ? -345 : -195;
  if (bestTarget) {
    const dx = bestTarget.x - ox;
    const dy = bestTarget.y - oy;
    const flightT = clamp(Math.hypot(dx, dy) / 520, 0.16, 0.72);
    vx = clamp(dx / flightT, -600, 600);
    vy = clamp((dy - 0.5 * BOLA_GRAVITY * flightT * flightT) / flightT, -560, 140);
  }

  S.bolas.push({
    x: ox,
    y: oy,
    vx,
    vy,
    rot: 0,
    life: 1.35,
    trail: [],
  });

  spawnBurst(S, ox, oy, 6, '#e0f4ff', { speedMin: 30, speedMax: 95, gravity: 80 });
  events.push({ type: 'bola_throw' });
}

function respawnAtCheckpoint(S, events, cause = 'hazard') {
  S.hearts = Math.max(0, S.hearts - 1);
  S.wispStreak = 0;
  S.camera.shake = 0.28;
  events.push({ type: 'hurt', cause, hearts: S.hearts });

  if (S.hearts <= 0) {
    S.status = 'gameover';
    events.push({ type: 'gameover', score: S.score });
    return;
  }

  const p = S.player;
  p.x = S.checkpoint.x;
  p.y = S.checkpoint.y - 6;
  p.vx = 0;
  p.vy = 0;
  p.grounded = false;
  p.bracing = false;
  p.invulnTimer = 1.6;

  S.fox.mode = 'follow';
  S.fox.totemId = null;
  S.fox.x = p.x - 36;
  S.fox.y = p.y + 12;
  spawnBurst(S, p.x + p.w * 0.5, p.y + p.h * 0.5, 18, '#ffb347', { speedMin: 40, speedMax: 170, gravity: -40 });
  addFloatingText(S, p.x + 12, p.y - 12, 'HEARTH WARMTH', '#ffd07d');
}

export function stepAmbient(S, dt) {
  S.elapsedSec += dt;
  const ch = S.chapter;
  // Gentle snow & subtle Fox tail / aurora animation on title screen
  const windPush = S.blizzard.strength * S.blizzard.dir * 260;
  for (let i = 0; i < S.snow.length; i++) {
    const f = S.snow[i];
    const layerMul = 0.55 + f.layer * 0.32;
    f.y += ((f.speed * layerMul) / 620) * dt;
    f.x += (((f.drift + windPush * layerMul) + Math.sin(S.elapsedSec * 1.4 + f.phase) * 18) / 1100) * dt;
    if (f.y > 1.04) {
      f.y = -0.04;
      f.x = S.rng();
    }
    if (f.x < -0.04) f.x += 1.08;
    if (f.x > 1.04) f.x -= 1.08;
  }

  if (S.fox) {
    S.fox.tailPhase += dt * 4.2;
  }
  if (ch) {
    for (const cf of ch.campfires) cf.flamePhase += dt * 7.5;
    for (const sp of ch.spiritPlatforms) sp.phase += dt * sp.speed;
    for (const w of ch.wisps) w.phase += dt * 3.0;
  }
}

export function stepSimulation(S, input = {}, dt = FIXED_DT) {
  const events = [];
  if (S.status === 'victory' || S.status === 'gameover') {
    stepAmbient(S, dt);
    return events;
  }

  S.elapsedSec += dt;

  // Chapter clear celebration transition
  if (S.status === 'chapter_clear') {
    stepAmbient(S, dt);
    updateParticlesAndTexts(S, dt);
    S.transitionTimer -= dt;
    if (S.transitionTimer <= 0) {
      const nextIdx = S.chapterIndex + 1;
      if (nextIdx < CHAPTER_META.length) {
        loadChapterIntoState(S, nextIdx, { keepScore: true });
        events.push({ type: 'chapter_start', chapterIndex: nextIdx, meta: CHAPTER_META[nextIdx] });
      } else {
        S.status = 'victory';
        events.push({ type: 'victory', score: S.score });
      }
    }
    return events;
  }

  const ch = S.chapter;
  const p = S.player;
  const fox = S.fox;
  const bliz = S.blizzard;
  const prev = S.prevInput;

  const moveLeft = Boolean(input.left);
  const moveRight = Boolean(input.right);
  const holdDown = Boolean(input.down);
  const holdUp = Boolean(input.up);
  const holdJump = Boolean(input.jump);
  const holdFox = Boolean(input.fox);
  const holdBola = Boolean(input.bola);

  const jumpPressed = holdJump && !prev.jump;
  const foxPressed = holdFox && !prev.fox;
  const bolaPressed = holdBola && !prev.bola;
  const downPressed = holdDown && !prev.down;

  prev.jump = holdJump;
  prev.fox = holdFox;
  prev.bola = holdBola;
  prev.down = holdDown;

  // ------------------------------------------------------------------------
  // 1. Arctic Blizzard Gust Cycle
  // ------------------------------------------------------------------------
  const cfg = ch.blizzardConfig;
  bliz.timer -= dt;
  if (bliz.timer <= 0) {
    if (bliz.phase === 'calm') {
      bliz.phase = 'telegraph';
      bliz.dir = cfg.pattern[bliz.patternIdx % cfg.pattern.length] || -1;
      bliz.patternIdx++;
      bliz.timer = cfg.telegraphSec;
      bliz.bracedScored = false;
      events.push({ type: 'blizzard_warn', dir: bliz.dir });
    } else if (bliz.phase === 'telegraph') {
      bliz.phase = 'gust';
      bliz.timer = cfg.gustSec;
      events.push({ type: 'blizzard_gust', dir: bliz.dir });
    } else {
      bliz.phase = 'calm';
      bliz.timer = cfg.calmSec;
    }
  }
  const targetStr = bliz.phase === 'gust' ? 1 : bliz.phase === 'telegraph' ? 0.34 : 0.04;
  bliz.strength += (targetStr - bliz.strength) * Math.min(1, dt * 3.8);

  // ------------------------------------------------------------------------
  // 2. Spirit Fox Command & Bola Trigger
  // ------------------------------------------------------------------------
  if (foxPressed) {
    commandSpiritFox(S, events);
  }
  if (bolaPressed) {
    throwBola(S, holdUp, events);
  }

  // ------------------------------------------------------------------------
  // 3. Update Spirit Platforms & Totem Glow
  // ------------------------------------------------------------------------
  for (const t of ch.totems) {
    const active = fox.mode === 'guide' && fox.totemId === t.id;
    t.activated = active;
    t.glow += ((active ? 1 : 0.15) - t.glow) * Math.min(1, dt * 6);
  }

  for (const sp of ch.spiritPlatforms) {
    sp.phase += dt * sp.speed;
    sp.y = sp.baseY + Math.sin(sp.phase) * (sp.moveY || 0);
    const distToFox = Math.hypot((sp.x + sp.w * 0.5) - fox.x, sp.y - fox.y);
    const awakened = fox.mode === 'guide' && ((fox.totemId && sp.totemId === fox.totemId) || distToFox <= 360);
    sp.awakened = awakened;
    if (awakened) {
      sp.alpha = Math.min(1, sp.alpha + dt * 4.4);
      if (S.rng() < 0.16) {
        spawnParticle(S, {
          x: sp.x + S.rng() * sp.w,
          y: sp.y + 4,
          vx: (S.rng() - 0.5) * 16,
          vy: -22 - S.rng() * 34,
          gravity: -15,
          size: 1.8 + S.rng() * 2.2,
          color: '#8cf6ff',
          shape: 'circle',
          life: 0.55,
          maxLife: 0.55,
          rot: 0,
          vrot: 0,
        });
      }
    } else {
      sp.alpha = Math.max(0.16, sp.alpha - dt * 2.3);
    }
  }

  // ------------------------------------------------------------------------
  // 4. Falling Glacier Bridges (from shattered Icicle Locks)
  // ------------------------------------------------------------------------
  for (const fb of ch.fallingBridges) {
    if (!fb.settled) {
      fb.vy += GRAVITY * 0.9 * dt;
      fb.y += fb.vy * dt;
      if (fb.y >= fb.targetY) {
        fb.y = fb.targetY;
        fb.vy = 0;
        fb.settled = true;
        S.camera.shake = 0.24;
        spawnBurst(S, fb.x + fb.w * 0.5, fb.y + 8, 22, '#d9f0ff', { speedMin: 50, speedMax: 210, gravity: 420 });
        addFloatingText(S, fb.x + fb.w * 0.5, fb.y - 16, 'ICE BRIDGE FORMED', '#b8f3ff');
        events.push({ type: 'land', hard: true });
      }
    }
  }

  // ------------------------------------------------------------------------
  // 5. Player Physics, Bracing & Blizzard Forces
  // ------------------------------------------------------------------------
  p.bolaCooldown = Math.max(0, p.bolaCooldown - dt);
  p.bolaAnim = Math.max(0, p.bolaAnim - dt);
  p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  p.tailwindTimer = Math.max(0, p.tailwindTimer - dt);

  const wasBracing = p.bracing;
  p.bracing = holdDown && p.grounded;
  if (p.bracing && !wasBracing && downPressed) {
    events.push({ type: 'brace' });
    spawnBurst(S, p.x + p.w * 0.5, p.y + p.h, 6, '#dceeff', { speedMin: 20, speedMax: 75, gravity: 240, lift: 18 });
  }

  let moveDir = 0;
  if (!p.bracing) {
    if (moveLeft) moveDir -= 1;
    if (moveRight) moveDir += 1;
  }
  if (moveDir !== 0) p.facing = moveDir;

  // Horizontal velocity & blizzard wind interaction
  let windPushVx = 0;
  if (bliz.phase === 'gust' && bliz.strength > 0.45) {
    if (bliz.dir < 0) {
      if (p.bracing) {
        windPushVx = 0;
        if (!bliz.bracedScored) {
          bliz.bracedScored = true;
          S.score += 25;
          addFloatingText(S, p.x + p.w * 0.5, p.y - 14, 'BRACED! +25', '#ffd791');
        }
      } else {
        windPushVx = p.grounded ? -168 * bliz.strength : -138 * bliz.strength;
      }
    } else if (bliz.dir > 0) {
      windPushVx = p.bracing ? 0 : (p.grounded ? 92 * bliz.strength : 158 * bliz.strength);
    }
  }

  const targetVx = p.bracing ? 0 : moveDir * MOVE_SPEED + windPushVx;
  const accel = p.grounded ? GROUND_ACCEL : AIR_ACCEL;
  if (p.vx < targetVx) p.vx = Math.min(targetVx, p.vx + accel * dt);
  else if (p.vx > targetVx) p.vx = Math.max(targetVx, p.vx - accel * dt);

  // Jump Coyote Time & Buffering
  if (p.grounded) p.coyoteTimer = 0.13;
  else p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);

  if (jumpPressed) p.jumpBuffer = 0.14;
  else p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);

  if (p.jumpBuffer > 0 && p.coyoteTimer > 0) {
    const foxNear = fox.mode === 'follow' && Math.hypot(fox.x - p.x, fox.y - p.y) < 130;
    const isTailwindLeap = bliz.phase === 'gust' && bliz.dir > 0 && bliz.strength > 0.45;
    let jumpMode = 'normal';
    if (isTailwindLeap) {
      p.vy = -572;
      p.vx = Math.max(p.vx, 220) + 150;
      p.tailwindTimer = 0.6;
      jumpMode = 'tailwind';
      spawnBurst(S, p.x + p.w * 0.5, p.y + p.h, 14, '#7bf7d4', { speedMin: 60, speedMax: 190, gravity: 60 });
      addFloatingText(S, p.x + 12, p.y - 16, 'WIND LEAP!', '#8bf7dc');
    } else if (foxNear) {
      p.vy = SPIRIT_JUMP_VEL;
      jumpMode = 'spirit';
      spawnBurst(S, p.x + p.w * 0.5, p.y + p.h, 9, '#a5f3fc', { speedMin: 35, speedMax: 120, gravity: 180 });
    } else {
      p.vy = JUMP_VEL;
      spawnBurst(S, p.x + p.w * 0.5, p.y + p.h, 6, '#e2f1ff', { speedMin: 25, speedMax: 90, gravity: 240 });
    }
    p.grounded = false;
    p.bracing = false;
    p.coyoteTimer = 0;
    p.jumpBuffer = 0;
    events.push({ type: 'jump', mode: jumpMode });
  }

  // Variable jump height cut when jump button released early
  if (!holdJump && p.vy < -190 && p.tailwindTimer <= 0) {
    p.vy *= 0.86;
  }

  // Gravity
  p.vy = Math.min(760, p.vy + GRAVITY * dt);

  const solids = getSolidRects(S);
  const wasGrounded = p.grounded;
  const preLandVy = p.vy;
  const prevBottom = p.y + p.h;

  // Horizontal integration & wall collision (skip one-way ledges)
  p.x += p.vx * dt;
  p.x = clamp(p.x, 8, ch.width - p.w - 8);
  for (const s of solids) {
    if (s.oneWay) continue;
    if (rectsOverlap(p, s)) {
      if (p.y + p.h - s.y <= 10 && p.vy >= 0) continue;
      if (p.vx > 0) {
        p.x = s.x - p.w;
        p.vx = 0;
      } else if (p.vx < 0) {
        p.x = s.x + s.w;
        p.vx = 0;
      }
    }
  }

  // Vertical integration & floor/ceiling collision
  p.y += p.vy * dt;
  p.grounded = false;
  for (const s of solids) {
    if (rectsOverlap(p, s)) {
      if (s.oneWay) {
        if (p.vy >= 0 && prevBottom <= s.y + 12) {
          p.y = s.y - p.h;
          p.vy = 0;
          p.grounded = true;
        }
      } else if (p.vy >= 0) {
        p.y = s.y - p.h;
        p.vy = 0;
        p.grounded = true;
      } else if (p.vy < 0 && s.h > 28) {
        p.y = s.y + s.h;
        p.vy = 0;
      }
    }
  }

  if (p.grounded && !wasGrounded && preLandVy > 150) {
    const hard = preLandVy > 460;
    events.push({ type: 'land', hard });
    spawnBurst(S, p.x + p.w * 0.5, p.y + p.h, hard ? 10 : 5, '#dfeffc', { speedMin: 25, speedMax: 95, gravity: 280, lift: 15 });
  }

  // Walk animation & crunchy snow footsteps
  if (p.grounded && Math.abs(p.vx) > 28 && !p.bracing) {
    p.walkPhase += Math.abs(p.vx) * dt * 0.052;
    p.stepTimer -= dt;
    if (p.stepTimer <= 0) {
      p.stepTimer = 0.25;
      events.push({ type: 'step' });
      spawnParticle(S, {
        x: p.x + p.w * 0.5 - p.facing * 6,
        y: p.y + p.h - 2,
        vx: -p.facing * (18 + S.rng() * 25),
        vy: -24 - S.rng() * 26,
        gravity: 220,
        size: 2.2,
        color: '#e6f5ff',
        shape: 'circle',
        life: 0.34,
        maxLife: 0.34,
        rot: 0,
        vrot: 0,
      });
    }
  } else {
    p.stepTimer = 0.06;
  }

  // ------------------------------------------------------------------------
  // 6. Spirit Fox Companion Kinematics
  // ------------------------------------------------------------------------
  fox.tailPhase += dt * (fox.mode === 'guide' ? 7.2 : 4.6 + Math.min(4, Math.abs(fox.vx) * 0.015));
  fox.yipTimer = Math.max(0, fox.yipTimer - dt);
  fox.glow += (((fox.mode === 'guide' ? 1.0 : 0.48)) - fox.glow) * Math.min(1, dt * 5);

  if (fox.mode === 'follow') {
    const desiredX = p.bracing
      ? p.x + p.w * 0.5 + p.facing * 18
      : p.x + p.w * 0.5 - p.facing * 38;
    const desiredY = p.y + p.h - 16 + (p.grounded ? 0 : -6);
    const dx = desiredX - fox.x;
    const dy = desiredY - fox.y;
    fox.vx += (dx * 7.8 - fox.vx * 5.8) * dt;
    fox.vy += (dy * 8.4 - fox.vy * 6.0) * dt;
    fox.x += fox.vx * dt;
    fox.y += fox.vy * dt;
    if (Math.abs(dx) > 6) fox.facing = dx > 0 ? 1 : -1;
    else fox.facing = p.facing;
    fox.runPhase += Math.abs(fox.vx) * dt * 0.065;
  } else {
    // Perched / hovering Spirit Guide
    const hoverY = fox.targetY + Math.sin(S.elapsedSec * 3.8) * 6;
    const dx = fox.targetX - fox.x;
    const dy = hoverY - fox.y;
    fox.vx += (dx * 9.5 - fox.vx * 6.2) * dt;
    fox.vy += (dy * 9.5 - fox.vy * 6.2) * dt;
    fox.x += fox.vx * dt;
    fox.y += fox.vy * dt;
    fox.facing = p.x >= fox.x ? 1 : -1;
    if (S.rng() < 0.25) {
      spawnParticle(S, {
        x: fox.x + (S.rng() - 0.5) * 20,
        y: fox.y + (S.rng() - 0.5) * 14,
        vx: (S.rng() - 0.5) * 22,
        vy: -18 - S.rng() * 30,
        gravity: -10,
        size: 2.2,
        color: '#8ff6ff',
        shape: 'circle',
        life: 0.48,
        maxLife: 0.48,
        rot: 0,
        vrot: 0,
      });
    }
    // Gentle auto-recall if Nuna moves very far beyond the fox
    if (Math.hypot(p.x - fox.x, p.y - fox.y) > 690) {
      fox.mode = 'follow';
      fox.totemId = null;
      events.push({ type: 'fox_recall' });
    }
  }

  // ------------------------------------------------------------------------
  // 7. Bola Projectiles & Ice Shattering
  // ------------------------------------------------------------------------
  for (let i = S.bolas.length - 1; i >= 0; i--) {
    const b = S.bolas[i];
    b.life -= dt;
    b.vy += BOLA_GRAVITY * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.rot += dt * 20 * (b.vx >= 0 ? 1 : -1);
    b.trail.push({ x: b.x, y: b.y });
    if (b.trail.length > 9) b.trail.shift();

    const bolaBox = { x: b.x - 13, y: b.y - 13, w: 26, h: 26 };
    let consumed = b.life <= 0 || b.y > ch.deathY;

    // Hit Ice Barriers
    if (!consumed) {
      for (const ib of ch.iceBarriers) {
        if (!ib.broken && rectsOverlap(bolaBox, ib)) {
          ib.broken = true;
          consumed = true;
          S.score += 120;
          S.camera.shake = 0.2;
          spawnBurst(S, ib.x + ib.w * 0.5, ib.y + ib.h * 0.5, 24, '#b8f3ff', {
            speedMin: 70,
            speedMax: 250,
            gravity: 480,
            shape: 'shard',
            sizeMin: 3,
            sizeMax: 8,
          });
          addFloatingText(S, ib.x + 12, ib.y + 16, 'ICE SHATTERED +120', '#b5f6ff');
          events.push({ type: 'ice_shatter' });
          break;
        }
      }
    }

    // Hit Hanging Icicle Locks
    if (!consumed) {
      for (const il of ch.icicleLocks) {
        if (!il.broken && rectsOverlap(bolaBox, il)) {
          il.broken = true;
          consumed = true;
          S.score += 150;
          S.camera.shake = 0.18;
          spawnBurst(S, il.x + il.w * 0.5, il.y + il.h * 0.5, 22, '#9cecff', {
            speedMin: 60,
            speedMax: 220,
            gravity: 440,
            shape: 'shard',
            sizeMin: 3,
            sizeMax: 7.5,
          });
          events.push({ type: 'ice_shatter' });

          if (il.effect === 'drop_bridge' && il.bridge) {
            ch.fallingBridges.push({
              x: il.bridge.x,
              y: il.bridge.startY,
              targetY: il.bridge.y,
              w: il.bridge.w,
              h: il.bridge.h,
              vy: 40,
              settled: false,
              kind: 'bridge',
            });
            addFloatingText(S, il.x + 18, il.y + 20, 'ICICLE LOCK BROKEN +150', '#a7f7ff');
          } else if (il.effect === 'free_wisp' && il.wispId) {
            const targetWisp = ch.wisps.find((w) => w.id === il.wispId);
            if (targetWisp && !targetWisp.collected) {
              targetWisp.trapped = false;
              targetWisp.baseY = Math.min(targetWisp.baseY + 26, 372);
              spawnBurst(S, targetWisp.x, targetWisp.y, 16, '#ffd98a', { speedMin: 40, speedMax: 160, gravity: -20 });
            }
            addFloatingText(S, il.x + 18, il.y + 20, 'WISP FREED +150', '#ffe199');
          }
          break;
        }
      }
    }

    // Hit Trapped Spirit Wisps directly
    if (!consumed) {
      for (const w of ch.wisps) {
        if (!w.collected && w.trapped) {
          const dist = Math.hypot(w.x - b.x, w.y - b.y);
          if (dist <= 28) {
            w.trapped = false;
            consumed = true;
            S.score += 75;
            spawnBurst(S, w.x, w.y, 18, '#a6f4ff', { speedMin: 55, speedMax: 190, gravity: 320, shape: 'shard' });
            addFloatingText(S, w.x, w.y - 18, 'WISP FREED +75', '#a9fbff');
            events.push({ type: 'ice_shatter' });
            break;
          }
        }
      }
    }

    // Hit solid ground / cliffs (one-way ledges let Bolas pass freely)
    if (!consumed) {
      for (const plat of ch.platforms) {
        if (plat.oneWay) continue;
        if (rectsOverlap({ x: b.x - 6, y: b.y - 6, w: 12, h: 12 }, plat)) {
          consumed = true;
          spawnBurst(S, b.x, b.y, 6, '#dbeeff', { speedMin: 30, speedMax: 100, gravity: 260 });
          break;
        }
      }
    }

    if (consumed) S.bolas.splice(i, 1);
  }

  // ------------------------------------------------------------------------
  // 8. Spirit Wisps, Campfires, Hazards & Goal Shrine
  // ------------------------------------------------------------------------
  for (const w of ch.wisps) {
    if (w.collected) continue;
    w.phase += dt * 3.1;
    w.y = w.baseY + Math.sin(w.phase) * (w.trapped ? 2.5 : 8);
    if (!w.trapped) {
      const dist = Math.hypot((p.x + p.w * 0.5) - w.x, (p.y + p.h * 0.5) - w.y);
      if (dist <= 34) {
        w.collected = true;
        S.totalWispsCollected++;
        const pts = w.value + Math.min(100, S.wispStreak * 25);
        S.score += pts;
        S.wispStreak++;
        spawnBurst(S, w.x, w.y, 18, '#7af7e2', { speedMin: 40, speedMax: 170, gravity: -30 });
        spawnBurst(S, w.x, w.y, 8, '#ffe099', { speedMin: 30, speedMax: 110, gravity: -20 });
        addFloatingText(S, w.x, w.y - 18, `+${pts}`, '#9effea');
        events.push({ type: 'wisp', streak: S.wispStreak, score: S.score });
      }
    }
  }

  // Amber Spirit Campfires (Checkpoints + Warmth Restore)
  for (const cf of ch.campfires) {
    cf.flamePhase += dt * 7.5;
    if (cf.lit && S.rng() < 0.22) {
      spawnParticle(S, {
        x: cf.x + (S.rng() - 0.5) * 14,
        y: cf.y - 12,
        vx: (S.rng() - 0.5) * 18 + bliz.dir * bliz.strength * 35,
        vy: -32 - S.rng() * 48,
        gravity: -18,
        size: 1.6 + S.rng() * 2.2,
        color: S.rng() < 0.5 ? '#ffb347' : '#ffe394',
        shape: 'circle',
        life: 0.65,
        maxLife: 0.65,
        rot: 0,
        vrot: 0,
      });
    }
    const dist = Math.hypot((p.x + p.w * 0.5) - cf.x, (p.y + p.h) - cf.y);
    if (!cf.lit && dist <= 52) {
      cf.lit = true;
      S.checkpoint = { x: cf.x - 12, y: cf.y - p.h - 4 };
      S.hearts = S.maxHearts;
      S.score += 100;
      spawnBurst(S, cf.x, cf.y - 16, 26, '#ffb347', { speedMin: 50, speedMax: 210, gravity: -45 });
      spawnBurst(S, cf.x, cf.y - 16, 12, '#fff1b8', { speedMin: 30, speedMax: 130, gravity: -30 });
      addFloatingText(S, cf.x, cf.y - 48, 'CAMPFIRE LIT · CHECKPOINT', '#ffd685');
      events.push({ type: 'campfire' });
    }
  }

  // Frost Spikes Hazards
  if (p.invulnTimer <= 0) {
    for (const hz of ch.hazards) {
      const hitBox = { x: hz.x + 5, y: hz.y + 3, w: hz.w - 10, h: hz.h - 2 };
      if (rectsOverlap(p, hitBox)) {
        respawnAtCheckpoint(S, events, 'frost_spikes');
        break;
      }
    }
  }

  // Glacial Chasm Fall
  if (S.status === 'playing' && p.y > ch.deathY) {
    respawnAtCheckpoint(S, events, 'chasm');
  }

  // Goal Spirit Arch / Ancient Aurora Spirit Shrine
  if (S.status === 'playing') {
    const g = ch.goal;
    const goalRect = { x: g.x - g.w * 0.45, y: g.y - g.h, w: g.w * 0.9, h: g.h };
    if (rectsOverlap(p, goalRect)) {
      const clearBonus = 500 + S.hearts * 100;
      S.score += clearBonus;
      spawnBurst(S, g.x, g.y - 54, 42, '#34f5b8', { speedMin: 60, speedMax: 240, gravity: -40 });
      spawnBurst(S, g.x, g.y - 54, 28, '#38d9ff', { speedMin: 50, speedMax: 210, gravity: -30 });
      spawnBurst(S, g.x, g.y - 54, 20, '#ffd98a', { speedMin: 40, speedMax: 180, gravity: -25 });
      addFloatingText(S, g.x, g.y - 115, g.isFinalShrine ? `AURORA SHRINE +${clearBonus}` : `CHAPTER CLEAR +${clearBonus}`, '#9effdc');
      if (g.isFinalShrine || S.chapterIndex >= CHAPTER_META.length - 1) {
        S.status = 'victory';
        events.push({ type: 'victory', score: S.score, chapterIndex: S.chapterIndex });
      } else {
        S.status = 'chapter_clear';
        S.transitionTimer = 1.65;
        events.push({ type: 'chapter_clear', chapterIndex: S.chapterIndex, score: S.score });
      }
    }
  }

  // ------------------------------------------------------------------------
  // 9. Snow, Particles, Floating Texts & Smooth Camera
  // ------------------------------------------------------------------------
  const windPush = bliz.strength * bliz.dir * 390;
  for (let i = 0; i < S.snow.length; i++) {
    const f = S.snow[i];
    const layerMul = 0.55 + f.layer * 0.36;
    f.y += ((f.speed * (1 + bliz.strength * 0.45) * layerMul) / 620) * dt;
    f.x += (((f.drift + windPush * layerMul) + Math.sin(S.elapsedSec * 1.5 + f.phase) * 18) / 1050) * dt;
    if (f.y > 1.04) {
      f.y = -0.04;
      f.x = S.rng();
    }
    if (f.x < -0.04) f.x += 1.08;
    if (f.x > 1.04) f.x -= 1.08;
  }

  updateParticlesAndTexts(S, dt);

  const lookAhead = p.facing * 95 + (fox.mode === 'guide' ? clamp((fox.x - p.x) * 0.22, -70, 95) : 0);
  const desiredCamX = clamp(p.x + lookAhead - 240, 0, Math.max(0, ch.width - 480));
  S.camera.x += (desiredCamX - S.camera.x) * Math.min(1, dt * 5.8);
  S.camera.shake = Math.max(0, S.camera.shake - dt);

  return events;
}

function updateParticlesAndTexts(S, dt) {
  for (let i = S.particles.length - 1; i >= 0; i--) {
    const pt = S.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      S.particles.splice(i, 1);
      continue;
    }
    pt.vy += pt.gravity * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.rot += pt.vrot * dt;
  }

  for (let i = S.floatingTexts.length - 1; i >= 0; i--) {
    const ft = S.floatingTexts[i];
    ft.life -= dt;
    ft.y -= 26 * dt;
    if (ft.life <= 0) S.floatingTexts.splice(i, 1);
  }
}

export function getChapterWispStats(S) {
  const wisps = S.chapter ? S.chapter.wisps : [];
  let collected = 0;
  for (const w of wisps) if (w.collected) collected++;
  return { collected, total: wisps.length };
}

export function computeCampaignProgress(S) {
  if (!S.chapter) return 0;
  if (S.status === 'victory') return 1;
  const chapterFrac = clamp((S.player.x - S.chapter.spawn.x) / Math.max(1, S.chapter.goal.x - S.chapter.spawn.x), 0, 1);
  return clamp((S.chapterIndex + chapterFrac) / CHAPTER_META.length, 0, 1);
}
