// Pure Simulation Engine for HAAK: Hook of Ruins
// Zero DOM dependencies — drives gameplay, physics, grapple hook, plasma slash,
// air-dash, 3 connected wasteland sectors, and the Reactor Warden boss encounter.

export const WORLD_H = 720;
export const FIXED_DT = 1 / 60;
export const TOTAL_CUBES = 12;

const GRAVITY = 1480;
const MAX_FALL = 860;
const RUN_SPEED = 325;
const GROUND_ACCEL = 2650;
const AIR_ACCEL = 1950;
const GROUND_FRICTION = 2450;
const JUMP_VY = -575;
const WALL_SLIDE_MAX = 135;
const WALL_JUMP_VX = 370;
const WALL_JUMP_VY = -565;
const DASH_SPEED = 780;
const DASH_DURATION = 0.16;
const DASH_COST = 34;
const HOOK_RANGE = 355;
const HOOK_ZIP_SPEED = 860;
const SLASH_DURATION = 0.15;
const SLASH_COOLDOWN = 0.23;

export const SECTOR_META = [
  { id: 0, code: '1/3', name: 'SHATTERED OVERPASS', theme: 'overpass', width: 3120 },
  { id: 1, code: '2/3', name: 'NEON SUBSTATION', theme: 'substation', width: 3260 },
  { id: 2, code: '3/3', name: 'REACTOR CORE', theme: 'reactor', width: 2920 },
];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function distSq(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function buildSector(index) {
  if (index === 0) {
    // Sector 1: Shattered Overpass (haak_2.png misty sky, skyscrapers, drooping cranes, concrete piers)
    return {
      index: 0,
      ...SECTOR_META[0],
      spawn: { x: 118, y: 460 },
      platforms: [
        { x: 0, y: 510, w: 420, h: 210, railing: true, hazardTape: true, rebarRight: true },
        { x: 560, y: 480, w: 360, h: 240, railing: true, rebarLeft: true, crates: [{ x: 640, w: 46, h: 34 }] },
        // Wall-jump tower + upper bonus deck
        { x: 860, y: 270, w: 60, h: 210, railing: false, concreteWall: true },
        { x: 1060, y: 230, w: 300, h: 38, railing: true, girder: true },
        { x: 1060, y: 268, w: 58, h: 172, railing: false, concreteWall: true },
        // Lower route under tower
        { x: 920, y: 500, w: 320, h: 220, railing: true, rebarRight: true },
        // Pier 3 + gate bulkhead
        { x: 1580, y: 470, w: 410, h: 250, railing: true, hazardTape: true, rebarLeft: true, rebarRight: true },
        { x: 1915, y: 0, w: 72, h: 325, railing: false, concreteWall: true },
        // Mid-chasm safety pier
        { x: 2225, y: 530, w: 115, h: 190, railing: true, rebarLeft: true, rebarRight: true },
        // Final Pier 4 + high crane beam
        { x: 2560, y: 460, w: 560, h: 260, railing: true, rebarLeft: true, crates: [{ x: 2630, w: 44, h: 32 }] },
        { x: 2720, y: 292, w: 185, h: 28, railing: true, girder: true },
      ],
      pits: [
        { x: 420, y: 650, w: 140, h: 70, kind: 'acid' },
        { x: 1240, y: 650, w: 340, h: 70, kind: 'acid' },
        { x: 1990, y: 650, w: 235, h: 70, kind: 'acid' },
        { x: 2340, y: 650, w: 220, h: 70, kind: 'acid' },
      ],
      anchors: [
        { id: 's1-a1', x: 1410, y: 355 },
        { id: 's1-a2', x: 2135, y: 345 },
        { id: 's1-a3', x: 2435, y: 335 },
        { id: 's1-a4', x: 2675, y: 335 },
      ],
      switches: [
        { id: 's1-sw1', gateId: 's1-g1', x: 1825, y: 245, activated: false, anim: 0 },
      ],
      gates: [
        { id: 's1-g1', x: 1930, y: 325, w: 42, h: 145, open: false, openProgress: 0 },
      ],
      cables: [
        { x: 310, y1: 0, y2: 310, hazard: false, phase: 0.4 },
        { x: 1450, y1: 0, y2: 260, hazard: false, phase: 1.7 },
      ],
      cubes: [
        { id: 'c1', x: 355, y: 392, collected: false },
        { id: 'c2', x: 1210, y: 175, collected: false },
        { id: 'c3', x: 2282, y: 300, collected: false },
        { id: 'c4', x: 2815, y: 236, collected: false },
      ],
      checkpoints: [
        { id: 'cp-1', x: 1645, y: 470, active: false },
      ],
      enemies: [
        { id: 'e1', type: 'drone', x: 1090, y: 418, minX: 960, maxX: 1205, vx: 86, hp: 3, maxHp: 3, fireCd: 1.6, stunTimer: 0, hurtTimer: 0, alive: true, bob: 0.2 },
        { id: 'e2', type: 'drone', x: 1775, y: 376, minX: 1680, maxX: 1890, vx: -92, hp: 3, maxHp: 3, fireCd: 1.4, stunTimer: 0, hurtTimer: 0, alive: true, bob: 1.3 },
        { id: 'e3', type: 'turret', x: 2775, y: 460, facing: -1, hp: 4, maxHp: 4, fireCd: 1.5, stunTimer: 0, hurtTimer: 0, alive: true },
      ],
      exit: { x: 2995, y: 460, unlocked: true },
      boss: null,
    };
  }

  if (index === 1) {
    // Sector 2: Neon Substation (haak_1.png factory clerestory windows, crimson hanging cables, vent sparks)
    return {
      index: 1,
      ...SECTOR_META[1],
      spawn: { x: 96, y: 470 },
      platforms: [
        { x: 0, y: 520, w: 540, h: 200, railing: true, rebarRight: true },
        { x: 720, y: 500, w: 560, h: 220, railing: true, rebarLeft: true, crates: [{ x: 780, w: 44, h: 32 }] },
        // Upper catwalk
        { x: 860, y: 304, w: 330, h: 28, railing: true, girder: true },
        // Split deck + bulkhead
        { x: 1280, y: 500, w: 650, h: 220, railing: true, hazardTape: true, rebarRight: true },
        { x: 1465, y: 282, w: 305, h: 30, railing: true, girder: true },
        { x: 1845, y: 0, w: 74, h: 350, railing: false, concreteWall: true },
        // Mid furnace chasm girder
        { x: 2235, y: 472, w: 130, h: 34, railing: true, girder: true },
        // Exit deck + high perch
        { x: 2680, y: 480, w: 580, h: 240, railing: true, rebarLeft: true, crates: [{ x: 2745, w: 46, h: 34 }] },
        { x: 2860, y: 292, w: 185, h: 28, railing: true, girder: true },
      ],
      pits: [
        { x: 540, y: 650, w: 180, h: 70, kind: 'furnace' },
        { x: 1930, y: 650, w: 750, h: 70, kind: 'furnace' },
      ],
      anchors: [
        { id: 's2-a1', x: 630, y: 365 },
        { id: 's2-a2', x: 795, y: 350 },
        { id: 's2-a3', x: 1410, y: 345 },
        { id: 's2-a4', x: 2080, y: 355 },
        { id: 's2-a5', x: 2300, y: 298 },
        { id: 's2-a6', x: 2525, y: 345 },
        { id: 's2-a7', x: 2785, y: 340 },
      ],
      switches: [
        { id: 's2-sw1', gateId: 's2-g1', x: 1720, y: 242, activated: false, anim: 0 },
      ],
      gates: [
        { id: 's2-g1', x: 1860, y: 350, w: 42, h: 150, open: false, openProgress: 0 },
      ],
      cables: [
        { x: 350, y1: 0, y2: 515, hazard: true, period: 3.1, phase: 0.2 },
        { x: 1175, y1: 332, y2: 495, hazard: true, period: 3.0, phase: 1.5 },
        { x: 2825, y1: 0, y2: 475, hazard: true, period: 2.9, phase: 0.8 },
      ],
      cubes: [
        { id: 'c5', x: 1015, y: 248, collected: false },
        { id: 'c6', x: 1565, y: 228, collected: false },
        { id: 'c7', x: 2300, y: 405, collected: false },
        { id: 'c8', x: 2955, y: 236, collected: false },
      ],
      checkpoints: [
        { id: 'cp-2', x: 1345, y: 500, active: false },
      ],
      enemies: [
        { id: 'e4', type: 'drone', x: 960, y: 416, minX: 790, maxX: 1120, vx: 98, hp: 3, maxHp: 3, fireCd: 1.4, stunTimer: 0, hurtTimer: 0, alive: true, bob: 0.6 },
        { id: 'e5', type: 'turret', x: 1130, y: 304, facing: -1, hp: 4, maxHp: 4, fireCd: 1.7, stunTimer: 0, hurtTimer: 0, alive: true },
        { id: 'e6', type: 'drone', x: 1620, y: 215, minX: 1490, maxX: 1730, vx: -90, hp: 3, maxHp: 3, fireCd: 1.5, stunTimer: 0, hurtTimer: 0, alive: true, bob: 2.1 },
        { id: 'e7', type: 'drone', x: 2445, y: 412, minX: 2360, maxX: 2580, vx: 95, hp: 3, maxHp: 3, fireCd: 1.6, stunTimer: 0, hurtTimer: 0, alive: true, bob: 0.9 },
        { id: 'e8', type: 'turret', x: 2995, y: 480, facing: -1, hp: 4, maxHp: 4, fireCd: 1.4, stunTimer: 0, hurtTimer: 0, alive: true },
      ],
      exit: { x: 3150, y: 480, unlocked: true },
      boss: null,
    };
  }

  // Sector 3: Reactor Core + Reactor Warden Boss Encounter
  return {
    index: 2,
    ...SECTOR_META[2],
    spawn: { x: 96, y: 470 },
    platforms: [
      { x: 0, y: 520, w: 460, h: 200, railing: true, hazardTape: true, rebarRight: true },
      { x: 860, y: 490, w: 590, h: 230, railing: true, rebarLeft: true, rebarRight: true },
      // Wall-jump chimney & bulkhead before boss
      { x: 1255, y: 265, w: 48, h: 170, railing: false, concreteWall: true },
      { x: 1405, y: 0, w: 68, h: 340, railing: false, concreteWall: true },
      // Boss Sanctum floor + enclosing end wall + tactical catwalks
      { x: 1760, y: 520, w: 1120, h: 200, railing: true, hazardTape: true, rebarLeft: true },
      { x: 2872, y: 0, w: 48, h: 720, railing: false, concreteWall: true },
      { x: 1845, y: 374, w: 180, h: 26, railing: true, girder: true },
      { x: 2600, y: 374, w: 180, h: 26, railing: true, girder: true },
    ],
    pits: [
      { x: 460, y: 650, w: 400, h: 70, kind: 'acid' },
      { x: 1450, y: 650, w: 310, h: 70, kind: 'furnace' },
    ],
    anchors: [
      { id: 's3-a1', x: 595, y: 360 },
      { id: 's3-a2', x: 755, y: 330 },
      { id: 's3-a3', x: 1605, y: 355 },
      // Boss arena overhead anchors
      { id: 's3-boss-a1', x: 2135, y: 255 },
      { id: 's3-boss-a2', x: 2505, y: 255 },
    ],
    switches: [
      { id: 's3-sw1', gateId: 's3-g1', x: 1355, y: 262, activated: false, anim: 0 },
    ],
    gates: [
      { id: 's3-g1', x: 1418, y: 340, w: 42, h: 150, open: false, openProgress: 0 },
    ],
    cables: [
      { x: 1090, y1: 0, y2: 485, hazard: true, period: 2.9, phase: 0.4 },
    ],
    cubes: [
      { id: 'c9', x: 675, y: 290, collected: false },
      { id: 'c10', x: 1355, y: 202, collected: false },
      { id: 'c11', x: 1935, y: 316, collected: false },
      { id: 'c12', x: 2690, y: 316, collected: false },
    ],
    checkpoints: [
      { id: 'cp-3', x: 1825, y: 520, active: false, fullHeal: true },
    ],
    enemies: [
      { id: 'e9', type: 'drone', x: 1005, y: 392, minX: 895, maxX: 1170, vx: 105, hp: 3, maxHp: 3, fireCd: 1.35, stunTimer: 0, hurtTimer: 0, alive: true, bob: 0.3 },
      { id: 'e10', type: 'turret', x: 1210, y: 490, facing: -1, hp: 4, maxHp: 4, fireCd: 1.45, stunTimer: 0, hurtTimer: 0, alive: true },
    ],
    exit: { x: 2775, y: 520, unlocked: false },
    boss: {
      active: false,
      defeated: false,
      x: 2490,
      y: 340,
      homeX: 2490,
      homeY: 330,
      vx: 0,
      vy: 0,
      w: 84,
      h: 92,
      hp: 24,
      maxHp: 24,
      phase: 'barrage', // 'barrage' | 'telegraph_sweep' | 'sweep' | 'core_exposed' | 'stunned'
      timer: 1.8,
      shotCount: 0,
      sweepDir: -1,
      sweepY: 455,
      coreExposed: false,
      hurtTimer: 0,
      pulse: 0,
      deathTimer: 0,
    },
  };
}

function createCapeNodes(x, y) {
  const nodes = [];
  for (let i = 0; i < 6; i++) {
    nodes.push({ x: x - i * 6, y: y + i * 3, px: x - i * 6, py: y + i * 3 });
  }
  return nodes;
}

export function createGameState({ sectorIndex = 0, bestScore = 0, highestStage = 1, cleared = false } = {}) {
  const clampedSectorIdx = clamp(Math.floor(Number(sectorIndex) || 0), 0, SECTOR_META.length - 1);
  const sector = buildSector(clampedSectorIdx);
  const px = sector.spawn.x;
  const py = sector.spawn.y;

  const state = {
    status: 'ready', // 'ready' | 'playing' | 'paused' | 'victory' | 'gameover'
    time: 0,
    score: 0,
    bestScore,
    highestStage: Math.max(highestStage, clampedSectorIdx + 1),
    cleared,
    sectorIndex: clampedSectorIdx,
    sector,
    cubesCollected: 0,
    totalCubes: TOTAL_CUBES,
    combo: 0,
    comboTimer: 0,
    hitstop: 0,
    shake: 0,
    bannerText: '',
    bannerTimer: 0,
    endReason: '',
    transitionTimer: 0,
    camera: { x: 0, y: 0, w: 1120, h: 640, scale: 1, initialized: false },
    checkpoint: { x: px, y: py },
    player: {
      x: px,
      y: py,
      w: 24,
      h: 42,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: false,
      onGirder: false,
      crouching: false,
      dropTimer: 0,
      downHeldPrev: false,
      wallSlide: 0, // -1 left wall, +1 right wall
      coyoteTimer: 0,
      wallCoyoteTimer: 0,
      lastWallDir: 0,
      jumpBuffer: 0,
      hp: 5,
      maxHp: 5,
      energy: 100,
      maxEnergy: 100,
      invulnTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashVx: 0,
      dashVy: 0,
      slashTimer: 0,
      slashCooldown: 0,
      slashCombo: 0,
      slashDirX: 1,
      slashDirY: 0,
      slashHitIds: new Set(),
      hook: {
        active: false,
        mode: null, // 'zip' | 'pull' | 'zap' | 'boss_pull'
        targetX: 0,
        targetY: 0,
        targetRef: null,
        timer: 0,
        maxTimer: 0.35,
        cooldown: 0,
      },
      animTime: 0,
      cape: createCapeNodes(px + 12, py + 12),
    },
    bestHookTarget: null,
    projectiles: [],
    particles: [],
    afterimages: [],
    popups: [],
    ambientSparks: [],
  };

  seedAmbientSparks(state);
  updateCamera(state, 1);
  return state;
}

function seedAmbientSparks(state) {
  state.ambientSparks.length = 0;
  const sec = state.sector;
  for (const pit of sec.pits) {
    const count = Math.min(26, Math.max(8, Math.floor(pit.w / 24)));
    for (let i = 0; i < count; i++) {
      state.ambientSparks.push({
        x: pit.x + Math.random() * pit.w,
        y: pit.y - Math.random() * 240,
        vy: -(24 + Math.random() * 58),
        vx: (Math.random() - 0.5) * 18,
        size: 1.5 + Math.random() * 2.5,
        pitX: pit.x,
        pitW: pit.w,
        pitY: pit.y,
        kind: pit.kind,
        alpha: 0.35 + Math.random() * 0.65,
      });
    }
  }
}

export function loadSectorIntoState(state, nextIndex, events = []) {
  const sec = buildSector(nextIndex);
  state.sectorIndex = nextIndex;
  state.sector = sec;
  state.highestStage = Math.max(state.highestStage, nextIndex + 1);
  state.checkpoint = { x: sec.spawn.x, y: sec.spawn.y };
  const p = state.player;
  p.x = sec.spawn.x;
  p.y = sec.spawn.y;
  p.vx = 0;
  p.vy = 0;
  p.facing = 1;
  p.onGround = false;
  p.onGirder = false;
  p.crouching = false;
  p.dropTimer = 0;
  p.downHeldPrev = false;
  p.wallSlide = 0;
  p.dashTimer = 0;
  p.hook.active = false;
  p.hook.targetRef = null;
  p.slashTimer = 0;
  p.energy = p.maxEnergy;
  p.hp = Math.min(p.maxHp, p.hp + 1);
  p.cape = createCapeNodes(p.x + p.w * 0.5, p.y + 12);

  state.projectiles.length = 0;
  state.particles.length = 0;
  state.afterimages.length = 0;
  state.popups.length = 0;
  state.hitstop = 0;
  state.shake = 0;
  seedAmbientSparks(state);
  updateCamera(state, 1);

  state.bannerText = `SECTOR ${sec.code} · ${sec.name}`;
  state.bannerTimer = 2.6;
  events.push({ type: 'sectorChange', sectorIndex: nextIndex, name: sec.name });
}

function addScore(state, basePoints, x, y, label = null) {
  const mult = state.combo >= 4 ? 2 : state.combo >= 2 ? 1.5 : 1;
  const pts = Math.round(basePoints * mult);
  state.score += pts;
  if (state.score > state.bestScore) state.bestScore = state.score;
  state.popups.push({
    x,
    y,
    vy: -42,
    text: label ? `${label} +${pts}` : `+${pts}`,
    color: label ? '#ffe56b' : '#74f5ff',
    life: 0.95,
    maxLife: 0.95,
  });
}

function bumpCombo(state) {
  state.combo += 1;
  state.comboTimer = 4.2;
}

function spawnParticles(state, x, y, count, opts = {}) {
  const {
    color = '#5cf2ff',
    speedMin = 40,
    speedMax = 210,
    sizeMin = 2,
    sizeMax = 5,
    lifeMin = 0.22,
    lifeMax = 0.55,
    gravity = 320,
    angleMin = 0,
    angleMax = Math.PI * 2,
  } = opts;
  for (let i = 0; i < count; i++) {
    if (state.particles.length > 260) state.particles.shift();
    const ang = angleMin + Math.random() * (angleMax - angleMin);
    const spd = speedMin + Math.random() * (speedMax - speedMin);
    const life = lifeMin + Math.random() * (lifeMax - lifeMin);
    state.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      size: sizeMin + Math.random() * (sizeMax - sizeMin),
      color,
      gravity,
      life,
      maxLife: life,
    });
  }
}

export function isCableLive(cable, time) {
  if (!cable.hazard) return { live: false, warning: false };
  const period = cable.period || 3.0;
  const t = (time + (cable.phase || 0)) % period;
  if (t > period - 1.05) return { live: true, warning: false };
  if (t > period - 1.6) return { live: false, warning: true };
  return { live: false, warning: false };
}

function getSolidRects(sector) {
  const solids = sector.platforms.slice();
  for (const g of sector.gates) {
    if (!g.open || g.openProgress < 0.72) {
      const closedH = g.h * (1 - g.openProgress);
      if (closedH > 8) {
        solids.push({ x: g.x, y: g.y, w: g.w, h: closedH, isGate: true });
      }
    }
  }
  return solids;
}

function findBestHookTarget(state, input) {
  const p = state.player;
  const cx = p.x + p.w * 0.5;
  const cy = p.y + p.h * 0.42;
  const sec = state.sector;

  // Determine preferred aim vector (pointer if supplied, otherwise input/facing)
  let aimX = p.facing;
  let aimY = -0.22;
  if (input && input.aimWorld) {
    const dx = input.aimWorld.x - cx;
    const dy = input.aimWorld.y - cy;
    const len = Math.hypot(dx, dy);
    if (len > 12) {
      aimX = dx / len;
      aimY = dy / len;
    }
  } else if (input) {
    const ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const iy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy);
      aimX = ix / len;
      aimY = iy / len;
    }
  }

  const candidates = [];
  const maxR2 = HOOK_RANGE * HOOK_RANGE;

  // 1. Anchors
  for (const a of sec.anchors) {
    const d2 = distSq(cx, cy, a.x, a.y);
    if (d2 <= maxR2 && d2 >= 900) {
      candidates.push({ kind: 'anchor', x: a.x, y: a.y, ref: a, d2, priority: 1.0 });
    }
  }
  // 2. Unactivated Power Switches
  for (const sw of sec.switches) {
    if (sw.activated) continue;
    const d2 = distSq(cx, cy, sw.x, sw.y);
    if (d2 <= maxR2) {
      candidates.push({ kind: 'switch', x: sw.x, y: sw.y, ref: sw, d2, priority: 1.35 });
    }
  }
  // 3. Living Enemies
  for (const e of sec.enemies) {
    if (!e.alive) continue;
    const ex = e.x;
    const ey = e.type === 'turret' ? e.y - 18 : e.y;
    const d2 = distSq(cx, cy, ex, ey);
    if (d2 <= maxR2 * 0.92) {
      candidates.push({ kind: 'enemy', x: ex, y: ey, ref: e, d2, priority: 0.92 });
    }
  }
  // 4. Reactor Warden exposed Core Anchor
  const b = sec.boss;
  if (b && b.active && !b.defeated && b.coreExposed) {
    const d2 = distSq(cx, cy, b.x, b.y);
    if (d2 <= (HOOK_RANGE + 50) * (HOOK_RANGE + 50)) {
      candidates.push({ kind: 'boss', x: b.x, y: b.y, ref: b, d2, priority: 1.6 });
    }
  }

  let best = null;
  let bestScore = -Infinity;
  for (const c of candidates) {
    const dist = Math.sqrt(c.d2);
    const nx = (c.x - cx) / Math.max(1, dist);
    const ny = (c.y - cy) / Math.max(1, dist);
    const align = nx * aimX + ny * aimY; // -1..1
    const distFactor = 1 - dist / (HOOK_RANGE + 60);
    const score = c.priority * 1.4 + align * 1.25 + distFactor * 0.7;
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

function damagePlayer(state, amount, knockDir, events, pitRespawn = false) {
  const p = state.player;
  if (!pitRespawn && (p.invulnTimer > 0 || p.dashTimer > 0)) return;
  p.hp = Math.max(0, p.hp - amount);
  p.invulnTimer = 1.15;
  state.combo = 0;
  state.comboTimer = 0;
  state.shake = Math.max(state.shake, 11);
  p.hook.active = false;
  p.hook.targetRef = null;
  p.dashTimer = 0;

  spawnParticles(state, p.x + p.w * 0.5, p.y + p.h * 0.5, 18, {
    color: '#ff427c',
    speedMin: 80,
    speedMax: 260,
    sizeMin: 2.5,
    sizeMax: 5.5,
  });
  events.push({ type: 'sfx', name: 'damage' });

  if (p.hp <= 0) {
    state.status = 'gameover';
    state.endReason = pitRespawn
      ? 'Consumed by the wasteland acid chasm.'
      : 'Overwhelmed by rogue security systems.';
    events.push({ type: 'sfx', name: 'gameover' });
    events.push({ type: 'gameover' });
    return;
  }

  if (pitRespawn) {
    p.x = state.checkpoint.x;
    p.y = state.checkpoint.y - 6;
    p.vx = 0;
    p.vy = -120;
    p.cape = createCapeNodes(p.x + p.w * 0.5, p.y + 12);
    state.bannerText = 'EMERGENCY TELEPORT · CHECKPOINT';
    state.bannerTimer = 1.4;
  } else {
    p.vx = knockDir * 280;
    p.vy = -310;
  }
}

function updateCape(state, dt) {
  const p = state.player;
  const anchorX = p.x + p.w * 0.5 - p.facing * 4;
  const anchorY = p.y + (p.crouching ? 20 : 13);
  const nodes = p.cape;
  nodes[0].x = anchorX;
  nodes[0].y = anchorY;

  const windX = -p.facing * 95 - p.vx * 0.42 + Math.sin(state.time * 5.2) * 34;
  const windY = 190 - Math.min(260, Math.abs(p.vx) * 0.35) + Math.cos(state.time * 4.1) * 18;

  for (let i = 1; i < nodes.length; i++) {
    const n = nodes[i];
    const vx = (n.x - n.px) * 0.86;
    const vy = (n.y - n.py) * 0.86;
    n.px = n.x;
    n.py = n.y;
    n.x += vx + windX * dt * dt * 16;
    n.y += vy + windY * dt * dt * 16;
  }

  const segLen = 7.4;
  for (let iter = 0; iter < 3; iter++) {
    nodes[0].x = anchorX;
    nodes[0].y = anchorY;
    for (let i = 1; i < nodes.length; i++) {
      const a = nodes[i - 1];
      const b = nodes[i];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.001;
      const diff = (d - segLen) / d;
      b.x -= dx * diff;
      b.y -= dy * diff;
    }
  }
}

function getSafePlayInsets() {
  const gp = typeof window !== 'undefined' ? window.GamesParkLandscape : null;
  if (gp && typeof gp.getSafePlayInsets === 'function') {
    return gp.getSafePlayInsets();
  }
  return { top: 0, bottom: 0, left: 0, right: 0 };
}

function updateCamera(state, alpha = 0.14) {
  const p = state.player;
  const cam = state.camera;
  const insets = getSafePlayInsets();
  const scale = cam.scale || 1;
  const leftLead = insets.left > 0
    ? Math.max(0, Math.round((insets.left + 32) / scale - 96))
    : 0;
  const bottomLift = insets.bottom > 0
    ? Math.round((insets.bottom * 0.65) / scale)
    : 0;
  const lookAhead = p.facing * 115;
  const minX = -leftLead;
  const maxX = Math.max(0, state.sector.width - cam.w);
  const targetX = clamp(p.x + p.w * 0.5 + lookAhead - cam.w * 0.44, minX, maxX);
  const maxY = Math.max(0, WORLD_H - cam.h) + bottomLift;
  const yBias = insets.bottom > 0 ? 0.44 : 0.56;
  const targetY = clamp(p.y + p.h * 0.5 - cam.h * yBias, 0, maxY);
  if (!cam.initialized || alpha >= 1) {
    cam.x = targetX;
    cam.y = targetY;
    cam.initialized = true;
  } else {
    cam.x += (targetX - cam.x) * alpha;
    cam.y += (targetY - cam.y) * alpha;
  }
}

export function stepAmbientOnly(state, dt) {
  state.time += dt;
  const p = state.player;
  p.animTime += dt;
  updateCape(state, dt);
  for (const sp of state.ambientSparks) {
    sp.y += sp.vy * dt;
    sp.x += (sp.vx + Math.sin(state.time * 2.5 + sp.y * 0.03) * 14) * dt;
    if (sp.y < sp.pitY - 260) {
      sp.y = sp.pitY - 4;
      sp.x = sp.pitX + Math.random() * sp.pitW;
    }
  }
  state.bestHookTarget = findBestHookTarget(state, null);
  updateCamera(state, 0.08);
}

export function stepSimulation(state, input, dt = FIXED_DT) {
  const events = [];
  if (state.status !== 'playing') {
    stepAmbientOnly(state, dt);
    return events;
  }

  state.time += dt;

  if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 34);
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 0;
  }

  // Hitstop freeze frames for tactile impact
  if (state.hitstop > 0) {
    state.hitstop = Math.max(0, state.hitstop - dt);
    updateParticlesAndPopups(state, dt * 0.35);
    return events;
  }

  const p = state.player;
  const sec = state.sector;
  p.animTime += dt;

  if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  if (p.slashCooldown > 0) p.slashCooldown = Math.max(0, p.slashCooldown - dt);
  if (p.slashTimer > 0) p.slashTimer = Math.max(0, p.slashTimer - dt);
  if (p.hook.cooldown > 0) p.hook.cooldown = Math.max(0, p.hook.cooldown - dt);
  if (p.dropTimer > 0) p.dropTimer = Math.max(0, p.dropTimer - dt);

  const downHeld = Boolean(input.down);
  const downPressed = downHeld && !p.downHeldPrev;
  if (downPressed && p.onGround && p.onGirder && !p.hook.active && p.dashTimer <= 0) {
    p.dropTimer = 0.24;
    p.onGround = false;
    p.onGirder = false;
    p.coyoteTimer = 0;
    p.y += 6;
    p.vy = Math.max(p.vy, 190);
    spawnParticles(state, p.x + p.w * 0.5, p.y + p.h, 5, { color: '#5cf2ff', speedMin: 25, speedMax: 85 });
  }
  p.crouching = Boolean(p.onGround && downHeld && !p.hook.active && p.dashTimer <= 0);

  // Energy regeneration
  const regen = p.onGround ? 46 : 24;
  p.energy = Math.min(p.maxEnergy, p.energy + regen * dt);

  // Find best smart-aim grapple target
  state.bestHookTarget = findBestHookTarget(state, input);

  // Move input
  const moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveX !== 0 && p.dashTimer <= 0 && !p.hook.active) {
    p.facing = moveX;
  }

  // Jump buffer
  if (input.jumpPressed) {
    p.jumpBuffer = 0.13;
  } else if (p.jumpBuffer > 0) {
    p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
  }

  // Trigger Energy Grapple Hook
  if (input.hookPressed && p.hook.cooldown <= 0 && !p.hook.active) {
    const target = state.bestHookTarget;
    if (target) {
      p.hook.active = true;
      p.hook.targetX = target.x;
      p.hook.targetY = target.y;
      p.hook.targetRef = target.ref;
      p.hook.cooldown = 0.28;
      p.facing = target.x >= p.x + p.w * 0.5 ? 1 : -1;
      p.dashTimer = 0;

      if (target.kind === 'anchor') {
        p.hook.mode = 'zip';
        p.hook.timer = 0.42;
        p.hook.maxTimer = 0.42;
        p.dashCooldown = 0;
        p.energy = Math.min(p.maxEnergy, p.energy + 30);
        events.push({ type: 'sfx', name: 'grappleZip' });
      } else if (target.kind === 'switch') {
        p.hook.mode = 'pull';
        p.hook.timer = 0.22;
        p.hook.maxTimer = 0.22;
        const sw = target.ref;
        sw.activated = true;
        sw.anim = 1;
        for (const g of sec.gates) {
          if (g.id === sw.gateId) g.open = true;
        }
        bumpCombo(state);
        addScore(state, 300, sw.x, sw.y - 24, 'GATE UNLOCKED');
        spawnParticles(state, sw.x, sw.y, 20, { color: '#ffde59', speedMin: 70, speedMax: 240 });
        events.push({ type: 'sfx', name: 'switchPull' });
        events.push({ type: 'sfx', name: 'gateOpen' });
        state.bannerText = 'BLAST GATE OPENED';
        state.bannerTimer = 1.6;
      } else if (target.kind === 'enemy') {
        p.hook.mode = 'zap';
        p.hook.timer = 0.22;
        p.hook.maxTimer = 0.22;
        const e = target.ref;
        e.stunTimer = 1.6;
        e.hurtTimer = 0.18;
        e.hp -= 1;
        if (e.type === 'drone') {
          const pullDir = Math.sign((p.x + p.w * 0.5) - e.x);
          e.x = clamp(e.x + pullDir * 44, e.minX, e.maxX);
        }
        spawnParticles(state, target.x, target.y, 16, { color: '#5cf2ff', speedMin: 70, speedMax: 230 });
        events.push({ type: 'sfx', name: 'grappleStun' });
        if (e.hp <= 0) {
          killEnemy(state, e, events);
        } else {
          state.popups.push({ x: target.x, y: target.y - 24, vy: -38, text: 'STUNNED', color: '#5cf2ff', life: 0.75, maxLife: 0.75 });
        }
      } else if (target.kind === 'boss') {
        p.hook.mode = 'boss_pull';
        p.hook.timer = 0.32;
        p.hook.maxTimer = 0.32;
        const b = target.ref;
        b.coreExposed = false;
        b.phase = 'stunned';
        b.timer = 2.4;
        b.hurtTimer = 0.3;
        b.hp = Math.max(0, b.hp - 3);
        state.hitstop = 0.055;
        state.shake = 12;
        p.energy = Math.min(p.maxEnergy, p.energy + 45);
        bumpCombo(state);
        addScore(state, 450, b.x, b.y - 46, 'CORE RUPTURED');
        spawnParticles(state, b.x, b.y, 28, { color: '#5cf2ff', speedMin: 90, speedMax: 320 });
        events.push({ type: 'sfx', name: 'grappleStun' });
        if (b.hp <= 0) triggerBossDefeat(state, b, events);
      }
      spawnParticles(state, target.x, target.y, 10, { color: '#ff4988', speedMin: 40, speedMax: 170 });
    } else {
      // Short dry-fire electric spark
      p.hook.cooldown = 0.2;
      events.push({ type: 'sfx', name: 'grappleFire' });
      spawnParticles(state, p.x + p.w * 0.5 + p.facing * 24, p.y + 16, 6, { color: '#5cf2ff', speedMin: 60, speedMax: 150 });
    }
  }

  // Trigger Air-Dash
  if (input.dashPressed && p.dashCooldown <= 0 && p.dashTimer <= 0 && p.energy >= DASH_COST) {
    p.hook.active = false;
    p.hook.targetRef = null;
    p.energy -= DASH_COST;
    p.dashTimer = DASH_DURATION;
    p.dashCooldown = 0.42;
    p.invulnTimer = Math.max(p.invulnTimer, 0.22);
    let dx = moveX !== 0 ? moveX : p.facing;
    let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    if (dy !== 0 && moveX === 0 && p.onGround && dy > 0) dy = 0;
    const len = Math.hypot(dx, dy) || 1;
    p.dashVx = (dx / len) * DASH_SPEED;
    p.dashVy = (dy / len) * DASH_SPEED * 0.72;
    if (dx !== 0) p.facing = Math.sign(dx);
    events.push({ type: 'sfx', name: 'dash' });
    spawnParticles(state, p.x + p.w * 0.5, p.y + p.h * 0.5, 14, { color: '#4f8bff', speedMin: 60, speedMax: 200 });
  }

  // Trigger Plasma Blade Slash
  if (input.slashPressed && p.slashCooldown <= 0) {
    p.slashTimer = SLASH_DURATION;
    p.slashCooldown = SLASH_COOLDOWN;
    p.slashCombo = (p.slashCombo + 1) % 3;
    p.slashHitIds.clear();
    if (!p.onGround && input.down) {
      p.slashDirX = 0;
      p.slashDirY = 1;
    } else if (input.up) {
      p.slashDirX = p.facing * 0.35;
      p.slashDirY = -1;
    } else {
      p.slashDirX = p.facing;
      p.slashDirY = 0;
    }
    events.push({ type: 'sfx', name: 'slash' });
  }

  // Active movement / grapple / dash velocity updates
  if (p.hook.active) {
    p.hook.timer -= dt;
    if (p.hook.mode === 'zip' || p.hook.mode === 'boss_pull') {
      const cx = p.x + p.w * 0.5;
      const cy = p.y + p.h * 0.45;
      const dx = p.hook.targetX - cx;
      const dy = p.hook.targetY - cy;
      const d = Math.hypot(dx, dy);
      const stopDist = p.hook.mode === 'boss_pull' ? 62 : 34;
      if (d < stopDist || p.hook.timer <= 0 || input.jumpPressed) {
        p.hook.active = false;
        p.hook.targetRef = null;
        p.vy = Math.min(p.vy, -460);
        p.vx = clamp(dx * 3.2, -430, 430);
        spawnParticles(state, cx, cy, 10, { color: '#5cf2ff', speedMin: 50, speedMax: 180 });
      } else {
        p.vx = (dx / d) * HOOK_ZIP_SPEED;
        p.vy = (dy / d) * HOOK_ZIP_SPEED;
        if (Math.random() < 0.65) {
          state.afterimages.push({ x: p.x, y: p.y, facing: p.facing, alpha: 0.48, color: '#5cf2ff' });
        }
      }
    } else {
      // 'pull' or 'zap' tether animates briefly while keeping normal physics
      applyNormalMovement(p, moveX, input, dt, events);
      if (p.hook.timer <= 0) {
        p.hook.active = false;
        p.hook.targetRef = null;
      }
    }
  } else if (p.dashTimer > 0) {
    p.dashTimer -= dt;
    p.vx = p.dashVx;
    p.vy = p.dashVy;
    state.afterimages.push({ x: p.x, y: p.y, facing: p.facing, alpha: 0.62, color: '#3f73ff' });
    if (p.dashTimer <= 0) {
      p.vx *= 0.56;
      p.vy *= 0.5;
    }
  } else {
    applyNormalMovement(p, moveX, input, dt, events);
  }

  // Gate sliding animations
  for (const g of sec.gates) {
    if (g.open && g.openProgress < 1) {
      g.openProgress = Math.min(1, g.openProgress + dt * 2.2);
    }
  }

  // Solid collision resolution (X then Y)
  const solids = getSolidRects(sec);
  resolvePlayerCollisions(state, solids, moveX, dt);

  // Process Jump / Wall-Jump after ground & wall detection
  if (!p.hook.active && p.dashTimer <= 0 && p.jumpBuffer > 0) {
    if (p.onGround || p.coyoteTimer > 0) {
      p.vy = JUMP_VY;
      p.onGround = false;
      p.coyoteTimer = 0;
      p.jumpBuffer = 0;
      events.push({ type: 'sfx', name: 'jump' });
      spawnParticles(state, p.x + p.w * 0.5, p.y + p.h, 7, { color: '#a8d5ff', speedMin: 30, speedMax: 110, angleMin: Math.PI, angleMax: Math.PI * 2 });
    } else if (p.wallSlide !== 0 || p.wallCoyoteTimer > 0) {
      const wallDir = p.wallSlide !== 0 ? p.wallSlide : p.lastWallDir;
      p.vx = -wallDir * WALL_JUMP_VX;
      p.vy = WALL_JUMP_VY;
      p.facing = -wallDir;
      p.wallSlide = 0;
      p.wallCoyoteTimer = 0;
      p.jumpBuffer = 0;
      p.dashCooldown = 0;
      events.push({ type: 'sfx', name: 'wallJump' });
      spawnParticles(state, wallDir > 0 ? p.x + p.w : p.x, p.y + p.h * 0.5, 9, { color: '#70e8ff', speedMin: 40, speedMax: 150 });
    }
  }

  // Variable jump height release
  if (!input.jumpHeld && p.vy < -230 && !p.hook.active && p.dashTimer <= 0) {
    p.vy *= 0.85;
  }

  // Active Plasma Blade Hitbox (enemies, boss, deflect projectiles!)
  if (p.slashTimer > 0) {
    processSlashHits(state, events);
  }

  // Collect Energy Cubes
  const pBox = { x: p.x, y: p.y, w: p.w, h: p.h };
  for (const cube of sec.cubes) {
    if (cube.collected) continue;
    const cBox = { x: cube.x - 16, y: cube.y - 16, w: 32, h: 32 };
    if (rectsOverlap(pBox, cBox)) {
      cube.collected = true;
      state.cubesCollected += 1;
      bumpCombo(state);
      const healed = p.hp < p.maxHp;
      if (healed) p.hp += 1;
      addScore(state, healed ? 250 : 400, cube.x, cube.y - 18, healed ? 'HP +1' : 'CUBE');
      spawnParticles(state, cube.x, cube.y, 20, { color: '#a2f8ff', speedMin: 60, speedMax: 240 });
      events.push({ type: 'sfx', name: 'cube' });
    }
  }

  // Checkpoints
  for (const cp of sec.checkpoints) {
    if (!cp.active && Math.abs((p.x + p.w * 0.5) - cp.x) < 42 && Math.abs((p.y + p.h) - cp.y) < 56) {
      cp.active = true;
      state.checkpoint = { x: cp.x - p.w * 0.5, y: cp.y - p.h - 4 };
      p.hp = cp.fullHeal ? p.maxHp : Math.min(p.maxHp, p.hp + 1);
      addScore(state, 150, cp.x, cp.y - 54, 'CHECKPOINT');
      spawnParticles(state, cp.x, cp.y - 24, 22, { color: '#5cf2ff', speedMin: 50, speedMax: 200 });
      events.push({ type: 'sfx', name: 'checkpoint' });
      state.bannerText = cp.fullHeal ? 'RELAY SYNCED · VITALS RESTORED' : 'CHECKPOINT RELAY ACTIVATED';
      state.bannerTimer = 1.6;
    }
  }

  // Acid / Furnace Pits hazard check
  for (const pit of sec.pits) {
    if (p.x + p.w > pit.x + 8 && p.x < pit.x + pit.w - 8 && p.y + p.h > pit.y + 8) {
      damagePlayer(state, 1, -p.facing, events, true);
      break;
    }
  }
  if (p.y > WORLD_H + 50 && state.status === 'playing') {
    damagePlayer(state, 1, -p.facing, events, true);
  }

  // Electrified Hanging Cables hazard check
  for (const cab of sec.cables) {
    const status = isCableLive(cab, state.time);
    if (status.live) {
      const cBox = { x: cab.x - 10, y: cab.y1, w: 20, h: cab.y2 - cab.y1 };
      if (rectsOverlap(pBox, cBox)) {
        const knock = p.x + p.w * 0.5 < cab.x ? -1 : 1;
        damagePlayer(state, 1, knock, events, false);
      }
    }
  }

  // Update Enemies
  updateEnemies(state, dt, events);

  // Update Reactor Warden Boss (Sector 3)
  if (sec.boss) {
    updateBoss(state, dt, events);
  }

  // Update Projectiles
  updateProjectiles(state, solids, dt, events);

  // Sector Exit Check
  if (state.status === 'playing' && sec.exit && sec.exit.unlocked) {
    const ex = sec.exit;
    if (Math.abs((p.x + p.w * 0.5) - ex.x) < 42 && Math.abs((p.y + p.h) - ex.y) < 62) {
      if (state.sectorIndex < SECTOR_META.length - 1) {
        addScore(state, 600, ex.x, ex.y - 54, 'SECTOR CLEAR');
        events.push({ type: 'sfx', name: 'sectorClear' });
        loadSectorIntoState(state, state.sectorIndex + 1, events);
      } else {
        completeMission(state, events);
      }
    }
  }

  // Update Cape, Particles, Ambient Sparks, Camera
  p.downHeldPrev = Boolean(input.down);
  updateCape(state, dt);
  updateParticlesAndPopups(state, dt);
  updateCamera(state, 0.14);

  return events;
}

function applyNormalMovement(p, moveX, input, dt, events) {
  const accel = p.onGround ? GROUND_ACCEL : AIR_ACCEL;
  const speedCap = p.crouching ? RUN_SPEED * 0.45 : RUN_SPEED;
  if (moveX !== 0) {
    const targetVx = moveX * speedCap;
    if (p.vx < targetVx) p.vx = Math.min(targetVx, p.vx + accel * dt);
    else if (p.vx > targetVx) p.vx = Math.max(targetVx, p.vx - accel * dt);
  } else if (p.onGround) {
    if (Math.abs(p.vx) <= GROUND_FRICTION * dt) p.vx = 0;
    else p.vx -= Math.sign(p.vx) * GROUND_FRICTION * dt;
  } else {
    p.vx *= 1 - Math.min(0.14, 1.8 * dt);
  }

  const downFastFall = !p.onGround && Boolean(input && input.down) && p.wallSlide === 0;
  const gravScale = downFastFall ? 1.9 : 1;
  const maxFall = downFastFall ? MAX_FALL * 1.25 : MAX_FALL;
  p.vy = Math.min(maxFall, p.vy + GRAVITY * gravScale * dt);
  const slideLimit = input && input.down ? WALL_SLIDE_MAX * 2.4 : WALL_SLIDE_MAX;
  if (p.wallSlide !== 0 && p.vy > slideLimit) {
    p.vy = slideLimit;
  }
  void events;
}

function resolvePlayerCollisions(state, solids, moveX, dt) {
  const p = state.player;
  const maxW = state.sector.width;

  // Horizontal move
  p.x += p.vx * dt;
  p.x = clamp(p.x, 4, maxW - p.w - 4);
  let touchedWall = 0;

  for (const s of solids) {
    if (p.dropTimer > 0 && s.girder) continue;
    if (rectsOverlap(p, s)) {
      if (p.vx > 0) {
        p.x = s.x - p.w;
        p.vx = 0;
        touchedWall = 1;
      } else if (p.vx < 0) {
        p.x = s.x + s.w;
        p.vx = 0;
        touchedWall = -1;
      }
    }
  }

  // Also detect clinging when pressing against adjacent wall
  if (touchedWall === 0 && !p.onGround && moveX !== 0) {
    const probe = { x: p.x + moveX * 3, y: p.y + 4, w: p.w, h: p.h - 8 };
    for (const s of solids) {
      if (p.dropTimer > 0 && s.girder) continue;
      if (rectsOverlap(probe, s)) {
        touchedWall = moveX;
        break;
      }
    }
  }

  // Vertical move
  const wasOnGround = p.onGround;
  p.onGround = false;
  p.onGirder = false;
  p.y += p.vy * dt;

  for (const s of solids) {
    if (p.dropTimer > 0 && s.girder) continue;
    if (rectsOverlap(p, s)) {
      if (p.vy >= 0) {
        p.y = s.y - p.h;
        p.vy = 0;
        p.onGround = true;
        p.onGirder = Boolean(s.girder);
      } else if (p.vy < 0) {
        p.y = s.y + s.h;
        p.vy = 0;
      }
    }
  }

  if (p.onGround) {
    p.coyoteTimer = 0.12;
    p.wallSlide = 0;
    p.wallCoyoteTimer = 0;
  } else {
    if (wasOnGround && p.vy >= 0) p.coyoteTimer = 0.12;
    else if (p.coyoteTimer > 0) p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);

    if (touchedWall !== 0 && p.vy > 20) {
      p.wallSlide = touchedWall;
      p.lastWallDir = touchedWall;
      p.wallCoyoteTimer = 0.14;
      if (Math.random() < 0.25) {
        spawnParticles(state, touchedWall > 0 ? p.x + p.w : p.x, p.y + p.h * 0.5, 1, {
          color: '#b8c8e8',
          speedMin: 15,
          speedMax: 45,
          sizeMin: 1.5,
          sizeMax: 3,
          lifeMin: 0.15,
          lifeMax: 0.3,
          gravity: 120,
        });
      }
    } else {
      p.wallSlide = 0;
      if (p.wallCoyoteTimer > 0) p.wallCoyoteTimer = Math.max(0, p.wallCoyoteTimer - dt);
    }
  }
}

function getSlashBox(p) {
  const cx = p.x + p.w * 0.5;
  const cy = p.y + p.h * 0.48;
  if (p.slashDirY > 0.5) {
    return { x: cx - 38, y: cy + 8, w: 76, h: 66 };
  }
  if (p.slashDirY < -0.5) {
    return { x: cx - 40, y: cy - 72, w: 80, h: 66 };
  }
  return p.facing > 0
    ? { x: cx + 2, y: cy - 34, w: 78, h: 68 }
    : { x: cx - 80, y: cy - 34, w: 78, h: 68 };
}

function processSlashHits(state, events) {
  const p = state.player;
  const box = getSlashBox(p);
  const sec = state.sector;

  // Deflect incoming enemy plasma bolts!
  for (const proj of state.projectiles) {
    if (proj.fromPlayer) continue;
    const prBox = { x: proj.x - 10, y: proj.y - 10, w: 20, h: 20 };
    if (rectsOverlap(box, prBox)) {
      proj.fromPlayer = true;
      proj.vx = -proj.vx * 1.55;
      proj.vy = -proj.vy * 1.55;
      proj.damage = 3;
      proj.life = 2.2;
      p.energy = Math.min(p.maxEnergy, p.energy + 35);
      state.hitstop = 0.04;
      state.shake = Math.max(state.shake, 7);
      bumpCombo(state);
      addScore(state, 150, proj.x, proj.y - 18, 'DEFLECT');
      spawnParticles(state, proj.x, proj.y, 16, { color: '#5cf2ff', speedMin: 90, speedMax: 260 });
      events.push({ type: 'sfx', name: 'deflect' });
    }
  }

  // Hit enemies
  for (const e of sec.enemies) {
    if (!e.alive || p.slashHitIds.has(e.id)) continue;
    const eBox = e.type === 'turret'
      ? { x: e.x - 20, y: e.y - 38, w: 40, h: 38 }
      : { x: e.x - 20, y: e.y - 18, w: 40, h: 36 };
    if (rectsOverlap(box, eBox)) {
      p.slashHitIds.add(e.id);
      e.hp -= 2;
      e.hurtTimer = 0.16;
      e.stunTimer = Math.max(e.stunTimer, 0.35);
      state.hitstop = 0.036;
      state.shake = Math.max(state.shake, 6);
      p.energy = Math.min(p.maxEnergy, p.energy + 18);
      if (p.slashDirY > 0.5) p.vy = -490; // pogo bounce!
      spawnParticles(state, e.x, e.type === 'turret' ? e.y - 18 : e.y, 14, { color: '#5cf2ff', speedMin: 70, speedMax: 240 });
      if (e.hp <= 0) {
        killEnemy(state, e, events);
      } else {
        events.push({ type: 'sfx', name: 'hit' });
      }
    }
  }

  // Hit Reactor Warden Boss
  const b = sec.boss;
  if (b && b.active && !b.defeated && !p.slashHitIds.has('boss')) {
    const bBox = { x: b.x - b.w * 0.5, y: b.y - b.h * 0.5, w: b.w, h: b.h };
    if (rectsOverlap(box, bBox)) {
      p.slashHitIds.add('boss');
      const dmg = b.phase === 'stunned' ? 3 : 2;
      b.hp = Math.max(0, b.hp - dmg);
      b.hurtTimer = 0.16;
      state.hitstop = 0.04;
      state.shake = Math.max(state.shake, 8);
      p.energy = Math.min(p.maxEnergy, p.energy + 20);
      if (p.slashDirY > 0.5) p.vy = -500;
      bumpCombo(state);
      addScore(state, dmg * 75, b.x, b.y - 45);
      spawnParticles(state, b.x, b.y, 16, { color: b.phase === 'stunned' ? '#ffe455' : '#5cf2ff', speedMin: 80, speedMax: 260 });
      events.push({ type: 'sfx', name: 'hit' });
      if (b.hp <= 0) triggerBossDefeat(state, b, events);
    }
  }
}

function killEnemy(state, e, events) {
  e.alive = false;
  state.player.energy = Math.min(state.player.maxEnergy, state.player.energy + 30);
  bumpCombo(state);
  const ey = e.type === 'turret' ? e.y - 20 : e.y;
  addScore(state, e.type === 'turret' ? 350 : 250, e.x, ey - 20, e.type === 'turret' ? 'TURRET DOWN' : 'DRONE DOWN');
  state.shake = Math.max(state.shake, 9);
  spawnParticles(state, e.x, ey, 26, { color: '#ff7a3b', speedMin: 80, speedMax: 300, sizeMin: 2.5, sizeMax: 6 });
  spawnParticles(state, e.x, ey, 14, { color: '#5cf2ff', speedMin: 60, speedMax: 210 });
  events.push({ type: 'sfx', name: 'explosion' });
}

function updateEnemies(state, dt, events) {
  const p = state.player;
  const px = p.x + p.w * 0.5;
  const py = p.y + p.h * 0.5;
  const pBox = { x: p.x, y: p.y, w: p.w, h: p.h };

  for (const e of state.sector.enemies) {
    if (!e.alive) continue;
    if (e.hurtTimer > 0) e.hurtTimer = Math.max(0, e.hurtTimer - dt);
    if (e.stunTimer > 0) {
      e.stunTimer = Math.max(0, e.stunTimer - dt);
      continue;
    }

    if (e.type === 'drone') {
      e.bob = (e.bob || 0) + dt * 3.4;
      e.x += e.vx * dt;
      if (e.x <= e.minX) {
        e.x = e.minX;
        e.vx = Math.abs(e.vx);
      } else if (e.x >= e.maxX) {
        e.x = e.maxX;
        e.vx = -Math.abs(e.vx);
      }
      const dy = Math.sin(e.bob) * 8;
      const ey = e.y + dy;
      const dist = Math.hypot(px - e.x, py - ey);

      e.fireCd -= dt;
      if (dist < 430 && e.fireCd <= 0) {
        e.fireCd = 2.05;
        const ang = Math.atan2(py - ey, px - e.x);
        state.projectiles.push({
          x: e.x,
          y: ey + 6,
          vx: Math.cos(ang) * 320,
          vy: Math.sin(ang) * 320,
          fromPlayer: false,
          damage: 1,
          life: 2.4,
        });
      }

      if (rectsOverlap(pBox, { x: e.x - 16, y: ey - 14, w: 32, h: 28 })) {
        damagePlayer(state, 1, px < e.x ? -1 : 1, events, false);
      }
    } else if (e.type === 'turret') {
      e.facing = px < e.x ? -1 : 1;
      const dist = Math.hypot(px - e.x, py - (e.y - 22));
      e.fireCd -= dt;
      if (dist < 470 && e.fireCd <= 0) {
        e.fireCd = 1.95;
        const ang = Math.atan2(py - (e.y - 24), px - e.x);
        state.projectiles.push({
          x: e.x + e.facing * 18,
          y: e.y - 24,
          vx: Math.cos(ang) * 355,
          vy: Math.sin(ang) * 355,
          fromPlayer: false,
          damage: 1,
          life: 2.4,
        });
      }
    }
  }
}

function triggerBossDefeat(state, b, events) {
  if (b.defeated) return;
  b.defeated = true;
  b.coreExposed = false;
  b.deathTimer = 1.35;
  state.projectiles.length = 0;
  state.shake = 16;
  state.hitstop = 0.08;
  addScore(state, 2500, b.x, b.y - 50, 'WARDEN DESTROYED');
  spawnParticles(state, b.x, b.y, 48, { color: '#ff6f3c', speedMin: 90, speedMax: 360, sizeMin: 3, sizeMax: 7 });
  spawnParticles(state, b.x, b.y, 36, { color: '#5cf2ff', speedMin: 80, speedMax: 320, sizeMin: 2.5, sizeMax: 6 });
  events.push({ type: 'sfx', name: 'explosion' });
  state.sector.exit.unlocked = true;
  state.bannerText = 'REACTOR WARDEN DESTROYED · MISSION COMPLETE';
  state.bannerTimer = 2.4;
}

function completeMission(state, events) {
  if (state.status === 'victory') return;
  state.status = 'victory';
  state.cleared = true;
  state.highestStage = SECTOR_META.length;
  state.endReason = 'The Reactor Warden fell and the wasteland beacon is online.';
  if (state.score > state.bestScore) state.bestScore = state.score;
  events.push({ type: 'sfx', name: 'victory' });
  events.push({ type: 'victory' });
}

function updateBoss(state, dt, events) {
  const b = state.sector.boss;
  const p = state.player;
  const px = p.x + p.w * 0.5;
  const py = p.y + p.h * 0.5;

  if (b.defeated) {
    if (b.deathTimer > 0) {
      b.deathTimer -= dt;
      if (Math.random() < 0.45) {
        spawnParticles(state, b.x + (Math.random() - 0.5) * 90, b.y + (Math.random() - 0.5) * 90, 8, {
          color: Math.random() < 0.5 ? '#ff7d3b' : '#5cf2ff',
          speedMin: 60,
          speedMax: 220,
        });
      }
      if (b.deathTimer <= 0) {
        completeMission(state, events);
      }
    }
    return;
  }

  if (!b.active) {
    if (p.x >= 1865) {
      b.active = true;
      state.bannerText = 'WARNING · REACTOR WARDEN ENGAGED';
      state.bannerTimer = 2.4;
      events.push({ type: 'sfx', name: 'bossAlert' });
    }
    return;
  }

  b.pulse += dt * 4.2;
  if (b.hurtTimer > 0) b.hurtTimer = Math.max(0, b.hurtTimer - dt);
  b.timer -= dt;

  if (b.phase === 'barrage') {
    b.coreExposed = false;
    const targetX = clamp(2320 + Math.sin(state.time * 1.1) * 260, 1980, 2700);
    const targetY = 305 + Math.cos(state.time * 2.1) * 38;
    b.x += (targetX - b.x) * Math.min(1, dt * 3.5);
    b.y += (targetY - b.y) * Math.min(1, dt * 3.5);

    if (b.timer <= 0) {
      const baseAng = Math.atan2(py - b.y, px - b.x);
      for (const offset of [-0.22, 0, 0.22]) {
        state.projectiles.push({
          x: b.x,
          y: b.y + 12,
          vx: Math.cos(baseAng + offset) * 335,
          vy: Math.sin(baseAng + offset) * 335,
          fromPlayer: false,
          damage: 1,
          life: 2.8,
        });
      }
      b.shotCount += 1;
      if (b.shotCount >= 2) {
        b.shotCount = 0;
        b.phase = 'telegraph_sweep';
        b.timer = 0.78;
        b.sweepDir = px < b.x ? -1 : 1;
        b.sweepY = 456;
      } else {
        b.timer = 1.45;
      }
    }
  } else if (b.phase === 'telegraph_sweep') {
    b.coreExposed = false;
    const startX = b.sweepDir < 0 ? 2710 : 1930;
    b.x += (startX - b.x) * Math.min(1, dt * 7);
    b.y += (b.sweepY - b.y) * Math.min(1, dt * 7);
    if (b.timer <= 0) {
      b.phase = 'sweep';
      b.timer = 0.92;
      events.push({ type: 'sfx', name: 'dash' });
    }
  } else if (b.phase === 'sweep') {
    b.x += b.sweepDir * 720 * dt;
    b.x = clamp(b.x, 1910, 2730);
    if (Math.random() < 0.5) {
      spawnParticles(state, b.x, b.y, 2, { color: '#ff3d7b', speedMin: 30, speedMax: 120 });
    }
    if (b.timer <= 0 || (b.sweepDir < 0 && b.x <= 1925) || (b.sweepDir > 0 && b.x >= 2715)) {
      b.phase = 'core_exposed';
      b.coreExposed = true;
      b.timer = 2.6;
      spawnParticles(state, b.x, b.y, 18, { color: '#5cf2ff', speedMin: 70, speedMax: 220 });
    }
  } else if (b.phase === 'core_exposed') {
    b.coreExposed = true;
    b.x += (2320 - b.x) * Math.min(1, dt * 3);
    b.y += (360 - b.y) * Math.min(1, dt * 3);
    if (b.timer <= 0) {
      b.coreExposed = false;
      b.phase = 'barrage';
      b.timer = 1.3;
    }
  } else if (b.phase === 'stunned') {
    b.coreExposed = false;
    b.y += (448 - b.y) * Math.min(1, dt * 5);
    if (b.timer <= 0) {
      b.phase = 'barrage';
      b.timer = 1.1;
    }
  }

  // Contact damage with boss (not when stunned!)
  if (b.phase !== 'stunned') {
    const pBox = { x: p.x, y: p.y, w: p.w, h: p.h };
    const bBox = { x: b.x - 36, y: b.y - 38, w: 72, h: 76 };
    if (rectsOverlap(pBox, bBox)) {
      damagePlayer(state, 1, px < b.x ? -1 : 1, events, false);
    }
  }
}

function updateProjectiles(state, solids, dt, events) {
  const p = state.player;
  const pBox = { x: p.x, y: p.y, w: p.w, h: p.h };
  const sec = state.sector;

  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const pr = state.projectiles[i];
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;

    let remove = pr.life <= 0 || pr.x < 0 || pr.x > sec.width || pr.y < 0 || pr.y > WORLD_H;

    // Solid world collision
    if (!remove) {
      const box = { x: pr.x - 5, y: pr.y - 5, w: 10, h: 10 };
      for (const s of solids) {
        if (rectsOverlap(box, s)) {
          remove = true;
          spawnParticles(state, pr.x, pr.y, 7, { color: pr.fromPlayer ? '#5cf2ff' : '#ff4d6d', speedMin: 40, speedMax: 140 });
          break;
        }
      }
    }

    if (!remove && pr.fromPlayer) {
      // Deflected bolt hits enemies
      for (const e of sec.enemies) {
        if (!e.alive) continue;
        const ey = e.type === 'turret' ? e.y - 20 : e.y;
        if (distSq(pr.x, pr.y, e.x, ey) < 28 * 28) {
          e.hp -= pr.damage;
          e.hurtTimer = 0.18;
          remove = true;
          spawnParticles(state, pr.x, pr.y, 14, { color: '#5cf2ff', speedMin: 70, speedMax: 220 });
          if (e.hp <= 0) killEnemy(state, e, events);
          else events.push({ type: 'sfx', name: 'hit' });
          break;
        }
      }
      // Deflected bolt hits boss
      const b = sec.boss;
      if (!remove && b && b.active && !b.defeated && distSq(pr.x, pr.y, b.x, b.y) < 52 * 52) {
        b.hp = Math.max(0, b.hp - pr.damage);
        b.hurtTimer = 0.2;
        remove = true;
        bumpCombo(state);
        addScore(state, 300, b.x, b.y - 44, 'COUNTER');
        spawnParticles(state, pr.x, pr.y, 18, { color: '#5cf2ff', speedMin: 80, speedMax: 260 });
        events.push({ type: 'sfx', name: 'hit' });
        if (b.hp <= 0) triggerBossDefeat(state, b, events);
      }
    } else if (!remove && !pr.fromPlayer) {
      const prBox = { x: pr.x - 6, y: pr.y - 6, w: 12, h: 12 };
      if (rectsOverlap(pBox, prBox)) {
        remove = true;
        damagePlayer(state, pr.damage, pr.vx >= 0 ? 1 : -1, events, false);
      }
    }

    if (remove) state.projectiles.splice(i, 1);
  }
}

function updateParticlesAndPopups(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.vy += pt.gravity * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.afterimages.length - 1; i >= 0; i--) {
    const a = state.afterimages[i];
    a.alpha -= dt * 3.1;
    if (a.alpha <= 0) state.afterimages.splice(i, 1);
  }
  for (let i = state.popups.length - 1; i >= 0; i--) {
    const pop = state.popups[i];
    pop.y += pop.vy * dt;
    pop.life -= dt;
    if (pop.life <= 0) state.popups.splice(i, 1);
  }
  for (const sp of state.ambientSparks) {
    sp.y += sp.vy * dt;
    sp.x += (sp.vx + Math.sin(state.time * 2.5 + sp.y * 0.03) * 14) * dt;
    if (sp.y < sp.pitY - 270) {
      sp.y = sp.pitY - 4;
      sp.x = sp.pitX + Math.random() * sp.pitW;
    }
  }
}

export function computeProgress(state) {
  if (state.status === 'victory' || state.cleared) return 1;
  const perSector = 1 / SECTOR_META.length;
  const xFrac = clamp(state.player.x / Math.max(1, state.sector.exit.x), 0, 0.92);
  let bossBonus = 0;
  if (state.sector.boss && state.sector.boss.active) {
    bossBonus = ((state.sector.boss.maxHp - state.sector.boss.hp) / state.sector.boss.maxHp) * 0.08;
  }
  return Number(clamp(state.sectorIndex * perSector + (xFrac + bossBonus) * perSector, 0, 0.99).toFixed(3));
}
