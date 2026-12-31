// Unruly Heroes: Jade Path — Core Action-Platformer Simulation & 3 Painterly Stages

export const FIXED_DT = 1 / 60;
const GRAVITY = 1480;
const MAX_FALL_SPEED = 740;
const HERO_MOVE_SPEED = 335;
const HERO_JUMP_VEL = -565;
const HERO_DOUBLE_JUMP_VEL = -515;
const HERO_WIDTH = 34;
const HERO_HEIGHT = 54;
const PIT_Y = 670;

function coinArc(startX, peakY, count, spacing = 42, arcLift = 34) {
  const out = [];
  const mid = (count - 1) / 2;
  for (let i = 0; i < count; i += 1) {
    const norm = mid > 0 ? (i - mid) / mid : 0;
    const y = Math.round(peakY + norm * norm * arcLift);
    out.push({ x: Math.round(startX + i * spacing), y });
  }
  return out;
}

function coinRing(cx, cy, radius, count) {
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 - Math.PI / 2;
    out.push({
      x: Math.round(cx + Math.cos(a) * radius),
      y: Math.round(cy + Math.sin(a) * radius),
    });
  }
  return out;
}

function buildStage1() {
  return {
    id: 0,
    key: 'vermilion-cliffs',
    name: 'Vermilion Cliff Scaffolding',
    shortName: 'VERMILION CLIFFS',
    theme: 'vermilion',
    length: 3360,
    goalX: 3180,
    goalY: 368,
    spawn: { x: 150, y: 392 },
    platforms: [
      // Opening sunlit cliff deck + iconic Frame 2 bamboo trestle right in view!
      { x: 20, y: 392, w: 330, h: 240, type: 'cliff' },
      { x: 356, y: 312, w: 158, h: 18, type: 'trestle', oneWay: true, hasBanner: true },
      { x: 430, y: 422, w: 430, h: 220, type: 'cliff' },

      // Bamboo scaffolding climb & upper coin ring
      { x: 645, y: 310, w: 175, h: 18, type: 'trestle', oneWay: true },
      { x: 930, y: 378, w: 200, h: 18, type: 'trestle', oneWay: true, hasBanner: true },
      { x: 1030, y: 256, w: 168, h: 18, type: 'trestle', oneWay: true },
      { x: 1185, y: 416, w: 320, h: 230, type: 'cliff' },

      // Mid-stage checkpoint cliff & double bamboo bridge
      { x: 1565, y: 368, w: 295, h: 260, type: 'cliff' },
      { x: 1920, y: 328, w: 165, h: 18, type: 'trestle', oneWay: true, hasBanner: true },
      { x: 2145, y: 268, w: 175, h: 18, type: 'trestle', oneWay: true },
      { x: 2120, y: 412, w: 315, h: 230, type: 'cliff' },

      // Final terraced ascent to Jade Sun-Arch
      { x: 2500, y: 360, w: 175, h: 18, type: 'trestle', oneWay: true, hasBanner: true },
      { x: 2730, y: 300, w: 170, h: 18, type: 'trestle', oneWay: true },
      { x: 2935, y: 368, w: 410, h: 260, type: 'cliff' },
    ],
    coins: [
      // Frame 2 tribute: two luminous ancient square-hole coins flanking the glowing spirit lantern!
      { x: 392, y: 270 },
      { x: 478, y: 270 },
      ...coinArc(235, 310, 3, 38, 18),
      ...coinArc(545, 360, 4, 42, 22),
      ...coinRing(732, 224, 52, 6),
      ...coinArc(960, 326, 4, 42, 18),
      ...coinArc(1055, 206, 4, 38, 16),
      ...coinArc(1245, 364, 4, 44, 18),
      ...coinArc(1945, 274, 4, 40, 22),
      ...coinRing(2232, 192, 48, 6),
      ...coinArc(2525, 304, 4, 42, 20),
      ...coinArc(2755, 244, 4, 40, 18),
    ],
    jadeOrbs: [
      { x: 580, y: 222 },
      { x: 1114, y: 186 },
      { x: 1810, y: 270 },
      { x: 2232, y: 192 },
      { x: 2816, y: 228 },
    ],
    shrines: [
      // Glowing orange lantern shrine right between the two luminous coins!
      { x: 435, y: 312, kind: 'lantern' },
      { x: 1365, y: 416, kind: 'lantern' },
      { x: 2270, y: 412, kind: 'lantern' },
    ],
    checkpoints: [
      { x: 1695, y: 368 },
    ],
    enemies: [
      { x: 650, y: 422, type: 'stoneDemon', minX: 485, maxX: 815 },
      { x: 785, y: 224, type: 'flameWisp', ampY: 22, rangeX: 70 },
      { x: 1320, y: 416, type: 'stoneDemon', minX: 1210, maxX: 1475 },
      { x: 1480, y: 256, type: 'flameWisp', ampY: 26, rangeX: 75 },
      { x: 2255, y: 412, type: 'stoneDemon', minX: 2145, maxX: 2405 },
      { x: 2425, y: 246, type: 'flameWisp', ampY: 24, rangeX: 65 },
      { x: 2600, y: 360, type: 'stoneDemon', minX: 2515, maxX: 2655 },
      { x: 3010, y: 368, type: 'stoneDemon', minX: 2955, maxX: 3125 },
    ],
    props: [
      { x: 265, y: 392, kind: 'stoneShrineGlow' },
      { x: 1615, y: 368, kind: 'pineTree' },
      { x: 3180, y: 368, kind: 'jadeGate' },
    ],
  };
}

function buildStage2() {
  return {
    id: 1,
    key: 'pagoda-ridge',
    name: 'Misty Pagoda Ridge',
    shortName: 'PAGODA RIDGE',
    theme: 'pagoda',
    length: 3760,
    goalX: 3585,
    goalY: 344,
    spawn: { x: 145, y: 382 },
    platforms: [
      // Sun-swept pine ridge & first tiered pagoda roof
      { x: 20, y: 382, w: 305, h: 250, type: 'cliff' },
      { x: 375, y: 320, w: 205, h: 20, type: 'pagoda', oneWay: true, hasBanner: true },
      { x: 480, y: 224, w: 145, h: 18, type: 'pagoda', oneWay: true },
      { x: 645, y: 382, w: 270, h: 250, type: 'cliff' },

      // Moving Spirit-Lantern Ferry Bridge 1
      { x: 990, y: 344, w: 138, h: 18, type: 'lanternBridge', oneWay: true, moveAxis: 'x', moveAmp: 82, moveSpeed: 1.35 },
      { x: 1275, y: 292, w: 195, h: 20, type: 'pagoda', oneWay: true, hasBanner: true },
      { x: 1300, y: 416, w: 330, h: 230, type: 'cliff' },

      // Checkpoint Ridge
      { x: 1705, y: 364, w: 300, h: 260, type: 'cliff' },

      // Twin Spirit-Lantern Bridges over misty abyss
      { x: 2085, y: 332, w: 132, h: 18, type: 'lanternBridge', oneWay: true, moveAxis: 'y', moveAmp: 46, moveSpeed: 1.5 },
      { x: 2285, y: 288, w: 138, h: 18, type: 'lanternBridge', oneWay: true, moveAxis: 'x', moveAmp: 74, moveSpeed: 1.45 },
      { x: 2525, y: 376, w: 365, h: 260, type: 'cliff' },
      { x: 2610, y: 252, w: 190, h: 20, type: 'pagoda', oneWay: true, hasBanner: true },

      // High pagoda eave run into Cloud Pagoda Gate
      { x: 2955, y: 318, w: 175, h: 20, type: 'pagoda', oneWay: true },
      { x: 3180, y: 260, w: 165, h: 20, type: 'pagoda', oneWay: true, hasBanner: true },
      { x: 3380, y: 344, w: 360, h: 280, type: 'cliff' },
    ],
    coins: [
      ...coinArc(398, 266, 4, 42, 18),
      ...coinRing(552, 162, 42, 6),
      ...coinArc(705, 326, 4, 42, 16),
      ...coinArc(1015, 266, 4, 44, 24),
      ...coinArc(1305, 236, 4, 42, 16),
      ...coinArc(2095, 230, 4, 44, 22),
      ...coinRing(2704, 182, 48, 6),
      ...coinArc(2980, 262, 4, 42, 18),
      ...coinArc(3204, 206, 4, 40, 16),
    ],
    jadeOrbs: [
      { x: 552, y: 162 },
      { x: 1060, y: 224 },
      { x: 1765, y: 268 },
      { x: 2354, y: 202 },
      { x: 2704, y: 182 },
      { x: 3264, y: 186 },
    ],
    shrines: [
      { x: 775, y: 382, kind: 'lantern' },
      { x: 1555, y: 416, kind: 'lantern' },
      { x: 2830, y: 376, kind: 'lantern' },
    ],
    checkpoints: [
      { x: 1850, y: 364 },
    ],
    enemies: [
      { x: 745, y: 382, type: 'stoneDemon', minX: 668, maxX: 885 },
      { x: 965, y: 225, type: 'flameWisp', ampY: 26, rangeX: 70 },
      { x: 1455, y: 416, type: 'cliffBrute', minX: 1330, maxX: 1595 },
      { x: 1650, y: 235, type: 'flameWisp', ampY: 24, rangeX: 65 },
      { x: 2690, y: 376, type: 'cliffBrute', minX: 2555, maxX: 2855 },
      { x: 2890, y: 220, type: 'flameWisp', ampY: 28, rangeX: 75 },
      { x: 3040, y: 318, type: 'stoneDemon', minX: 2970, maxX: 3110 },
      { x: 3445, y: 344, type: 'stoneDemon', minX: 3395, maxX: 3530 },
    ],
    props: [
      { x: 220, y: 382, kind: 'pineTree' },
      { x: 1755, y: 364, kind: 'stoneShrineGlow' },
      { x: 2580, y: 376, kind: 'pineTree' },
      { x: 3585, y: 344, kind: 'jadeGate' },
    ],
  };
}

function buildStage3() {
  return {
    id: 2,
    key: 'sun-gate-shrine',
    name: 'Sun-Gate Demon Shrine',
    shortName: 'SUN-GATE BOSS',
    theme: 'sungate',
    length: 3520,
    goalX: 3360,
    goalY: 432,
    spawn: { x: 145, y: 396 },
    bossArena: {
      triggerX: 2495,
      leftX: 2390,
      rightX: 3445,
      floorY: 432,
    },
    platforms: [
      // Approach bridges to the Sun-Gate Demon Shrine
      { x: 20, y: 396, w: 320, h: 240, type: 'cliff' },
      { x: 395, y: 342, w: 185, h: 18, type: 'trestle', oneWay: true, hasBanner: true },
      { x: 640, y: 386, w: 340, h: 250, type: 'cliff' },
      { x: 725, y: 266, w: 175, h: 18, type: 'pagoda', oneWay: true },
      { x: 1050, y: 330, w: 145, h: 18, type: 'lanternBridge', oneWay: true, moveAxis: 'x', moveAmp: 76, moveSpeed: 1.55 },
      { x: 1320, y: 388, w: 365, h: 250, type: 'cliff' },
      { x: 1750, y: 330, w: 185, h: 18, type: 'trestle', oneWay: true, hasBanner: true },

      // Pre-Boss Checkpoint Sanctuary
      { x: 1995, y: 396, w: 360, h: 250, type: 'cliff' },

      // Colossal Sun-Gate Boss Arena
      { x: 2370, y: 432, w: 1120, h: 240, type: 'shrineFloor' },
      { x: 2505, y: 322, w: 185, h: 18, type: 'trestle', oneWay: true, hasBanner: true },
      { x: 3145, y: 322, w: 185, h: 18, type: 'trestle', oneWay: true, hasBanner: true },
      { x: 2825, y: 232, w: 185, h: 20, type: 'pagoda', oneWay: true },
    ],
    coins: [
      ...coinArc(418, 286, 4, 42, 18),
      ...coinRing(812, 198, 44, 6),
      ...coinArc(1070, 246, 4, 44, 20),
      ...coinArc(1400, 330, 5, 44, 18),
      ...coinArc(1772, 274, 4, 42, 18),
      ...coinArc(2530, 268, 4, 42, 16),
      ...coinArc(3170, 268, 4, 42, 16),
    ],
    jadeOrbs: [
      { x: 812, y: 198 },
      { x: 1122, y: 214 },
      { x: 1842, y: 248 },
      { x: 2295, y: 306 },
      { x: 2918, y: 176 },
    ],
    shrines: [
      { x: 920, y: 386, kind: 'lantern' },
      { x: 2255, y: 396, kind: 'lantern' },
      { x: 2918, y: 232, kind: 'lantern' },
    ],
    checkpoints: [
      { x: 2140, y: 396 },
    ],
    enemies: [
      { x: 785, y: 386, type: 'stoneDemon', minX: 665, maxX: 945 },
      { x: 1020, y: 215, type: 'flameWisp', ampY: 26, rangeX: 70 },
      { x: 1500, y: 388, type: 'cliffBrute', minX: 1350, maxX: 1655 },
      { x: 1690, y: 230, type: 'flameWisp', ampY: 24, rangeX: 65 },
    ],
    boss: {
      x: 3170,
      y: 432,
      name: 'STONE DEMON GUARDIAN · SUN-GATE WARDEN',
      maxHp: 460,
    },
    props: [
      { x: 250, y: 396, kind: 'stoneShrineGlow' },
      { x: 2055, y: 396, kind: 'stoneShrineGlow' },
      { x: 2918, y: 432, kind: 'sunGateArch' },
    ],
  };
}

export const STAGES = [buildStage1(), buildStage2(), buildStage3()];

export class UnrulyEngine {
  constructor(sound = null) {
    this.sound = sound;
    this.stageIndex = 0;
    this.status = 'ready'; // ready | playing | paused | stageClear | victory | defeat
    this.score = 0;
    this.bestScore = 0;
    this.highestStage = 1;
    this.currentStage = 1;
    this.cleared = false;
    this.clearedCount = 0;
    this.totalCoinsRun = 0;
    this.time = 0;
    this.hitStop = 0;
    this.slowMo = 0;
    this.shake = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.bannerText = '';
    this.bannerTimer = 0;
    this.causeText = '';
    this.stageClearDelay = 0;

    this.input = {
      left: false,
      right: false,
      down: false,
      downPressed: false,
      jumpHeld: false,
      jumpPressed: false,
      attackPressed: false,
      spinPressed: false,
    };

    this.camera = { x: 0, y: 0, lookX: 70 };
    this.loadStage(0, { preserveScore: false, status: 'ready' });
  }

  setSaveProgress({ bestScore = 0, stage = 1, currentStage = null, cleared = false, clearedCount = 0 } = {}) {
    this.bestScore = Math.max(0, Number(bestScore) || 0);
    this.highestStage = Math.max(1, Math.min(STAGES.length, Number(stage) || 1));
    this.currentStage = Math.max(
      1,
      Math.min(STAGES.length, Number(currentStage !== null && currentStage !== undefined ? currentStage : this.highestStage) || 1)
    );
    this.cleared = Boolean(cleared);
    this.clearedCount = this.cleared
      ? STAGES.length
      : Math.max(0, Math.min(STAGES.length, Number(clearedCount) || 0));
  }

  getSaveData() {
    const activeStage = this.stageIndex + 1;
    let curStage = this.currentStage;
    if (this.status === 'stageClear') {
      curStage = this.stageIndex < STAGES.length - 1 ? Math.min(STAGES.length, activeStage + 1) : STAGES.length;
    } else if (this.status === 'victory') {
      curStage = STAGES.length;
    } else if (this.status !== 'ready') {
      curStage = activeStage;
    }
    return {
      bestScore: Math.max(this.bestScore, this.score),
      stage: Math.max(this.highestStage, curStage, this.status === 'ready' ? 1 : activeStage),
      currentStage: curStage,
      cleared: this.cleared,
      clearedCount: this.cleared ? STAGES.length : this.clearedCount,
    };
  }

  loadStage(index, { preserveScore = false, status = 'playing' } = {}) {
    const safeIndex = Math.max(0, Math.min(STAGES.length - 1, Number(index) || 0));
    this.stageIndex = safeIndex;
    const blueprint = STAGES[safeIndex];
    this.stage = {
      ...blueprint,
      platforms: blueprint.platforms.map((p, idx) => ({
        ...p,
        id: idx,
        baseX: p.x,
        baseY: p.y,
        dx: 0,
        dy: 0,
        phase: idx * 1.1,
      })),
    };

    if (!preserveScore) {
      this.score = 0;
      this.totalCoinsRun = 0;
    }

    this.status = status;
    this.hitStop = 0;
    this.slowMo = 0;
    this.shake = 0;
    this.stageClearDelay = 0;
    this.causeText = '';

    this.hero = {
      x: blueprint.spawn.x,
      y: blueprint.spawn.y,
      vx: 0,
      vy: 0,
      w: HERO_WIDTH,
      h: HERO_HEIGHT,
      facing: 1,
      onGround: true,
      coyoteTimer: 0,
      jumpBuffer: 0,
      jumpsLeft: 2,
      hp: 100,
      maxHp: 100,
      spirit: 45,
      maxSpirit: 100,
      invuln: 0,
      hurtTimer: 0,
      animTime: 0,
      comboStep: 0,
      comboWindow: 0,
      attackTimer: 0,
      attackDuration: 0,
      attackBuffer: false,
      attackHitIds: new Set(),
      spinTimer: 0,
      spinCooldown: 0,
      spinPowered: false,
      spinTickTimer: 0,
      scarfTrail: [],
      afterimages: [],
      checkpointX: blueprint.spawn.x,
      checkpointY: blueprint.spawn.y,
      lastSafeX: blueprint.spawn.x,
      lastSafeY: blueprint.spawn.y,
    };

    for (let i = 0; i < 8; i += 1) {
      this.hero.scarfTrail.push({ x: this.hero.x - i * 4, y: this.hero.y - 34 });
    }

    this.comboCount = 0;
    this.comboTimer = 0;

    this.coins = blueprint.coins.map((c, idx) => ({
      id: idx,
      x: c.x,
      y: c.y,
      collected: false,
      phase: idx * 0.45,
    }));
    this.stageCoinsCollected = 0;
    this.stageCoinsTotal = this.coins.length;

    this.jadeOrbs = blueprint.jadeOrbs.map((o, idx) => ({
      id: idx,
      x: o.x,
      y: o.y,
      collected: false,
      phase: idx * 0.8,
    }));

    this.shrines = blueprint.shrines.map((s, idx) => ({
      id: idx,
      x: s.x,
      y: s.y,
      kind: s.kind,
      broken: false,
      hp: 1,
      hitFlash: 0,
    }));

    this.checkpoints = blueprint.checkpoints.map((cp, idx) => ({
      id: idx,
      x: cp.x,
      y: cp.y,
      activated: false,
    }));

    this.pickups = [];

    this.enemies = blueprint.enemies.map((e, idx) => {
      const isBrute = e.type === 'cliffBrute';
      const isWisp = e.type === 'flameWisp';
      return {
        id: `e_${idx}`,
        type: e.type,
        x: e.x,
        y: e.y,
        baseX: e.x,
        baseY: e.y,
        vx: 0,
        vy: 0,
        w: isBrute ? 52 : (isWisp ? 34 : 38),
        h: isBrute ? 68 : (isWisp ? 36 : 54),
        minX: e.minX ?? e.x - 90,
        maxX: e.maxX ?? e.x + 90,
        ampY: e.ampY ?? 22,
        rangeX: e.rangeX ?? 70,
        facing: -1,
        hp: isBrute ? 95 : (isWisp ? 38 : 54),
        maxHp: isBrute ? 95 : (isWisp ? 38 : 54),
        alive: true,
        state: 'patrol', // patrol | windup | attack | recover
        stateTimer: 0.7 + (idx % 3) * 0.35,
        hitFlash: 0,
        phase: idx * 0.9,
      };
    });

    this.boss = blueprint.boss
      ? {
          id: 'boss_guardian',
          name: blueprint.boss.name,
          x: blueprint.boss.x,
          y: blueprint.boss.y,
          vx: 0,
          vy: 0,
          w: 112,
          h: 138,
          facing: -1,
          hp: blueprint.boss.maxHp,
          maxHp: blueprint.boss.maxHp,
          active: false,
          alive: true,
          phaseNum: 1,
          state: 'dormant', // dormant | intro | idle | windupSlam | slam | windupOrbs | orbs | windupLeap | leap | recover | defeated
          stateTimer: 0,
          targetX: blueprint.boss.x,
          hitFlash: 0,
          animTime: 0,
          attackCycle: 0,
        }
      : null;

    this.bossArenaLocked = false;
    this.projectiles = [];
    this.shockwaves = [];
    this.slashes = [];
    this.particles = [];
    this.floatingTexts = [];

    // Seed atmospheric drifting petals & embers right away for vibrant frame 1
    for (let i = 0; i < 28; i += 1) {
      this.particles.push({
        kind: 'petal',
        x: Math.random() * 1400,
        y: Math.random() * 540,
        vx: -22 - Math.random() * 28,
        vy: 10 + Math.random() * 18,
        size: 3 + Math.random() * 4.5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 3,
        life: 999,
        maxLife: 999,
        color: i % 3 === 0 ? '#ffe082' : (i % 3 === 1 ? '#ff7043' : '#2b0d07'),
        ambient: true,
      });
    }

    // Immediate frame-1 camera framing
    this.camera.x = 0;
    this.camera.y = 0;
    this.camera.lookX = 75;

    if (status === 'playing') {
      this.showBanner(`STAGE ${safeIndex + 1} · ${blueprint.name.toUpperCase()}`, 2.6);
    }
  }

  start(stageIndex = this.stageIndex) {
    this.loadStage(stageIndex, { preserveScore: false, status: 'playing' });
    this.sound?.unlock();
    return this.getState();
  }

  reset() {
    this.loadStage(this.stageIndex, { preserveScore: false, status: 'playing' });
    return this.getState();
  }

  setPaused(paused) {
    if (paused && this.status === 'playing') {
      this.status = 'paused';
    } else if (!paused && this.status === 'paused') {
      this.status = 'playing';
    }
  }

  showBanner(text, duration = 2.0) {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  queueJump() {
    this.input.jumpPressed = true;
    this.input.jumpHeld = true;
  }

  releaseJump() {
    this.input.jumpHeld = false;
  }

  queueDown() {
    this.input.downPressed = true;
    this.input.down = true;
  }

  queueAttack() {
    this.input.attackPressed = true;
  }

  queueSpin() {
    this.input.spinPressed = true;
  }

  clearTransientInputs() {
    this.input.jumpPressed = false;
    this.input.downPressed = false;
    this.input.attackPressed = false;
    this.input.spinPressed = false;
  }

  addScore(points, x = null, y = null, label = null) {
    const mult = this.comboCount >= 8 ? 1.5 : (this.comboCount >= 4 ? 1.25 : 1);
    const awarded = Math.round(points * mult);
    this.score += awarded;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
    }
    if (x !== null && y !== null) {
      this.spawnText(x, y, label || `+${awarded}`, awarded >= 300 ? '#ffe57f' : '#fff8dc');
    }
  }

  registerComboHit() {
    this.comboCount += 1;
    this.comboTimer = 2.6;
  }

  addShake(amount) {
    this.shake = Math.max(this.shake, amount);
  }

  spawnText(x, y, text, color = '#ffe57f') {
    this.floatingTexts.push({
      x,
      y,
      vy: -52,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  _trimParticles(maxParticles) {
    let excess = this.particles.length - maxParticles;
    for (let i = 0; i < this.particles.length && excess > 0; i += 1) {
      if (!this.particles[i].ambient) {
        this.particles.splice(i, 1);
        i -= 1;
        excess -= 1;
      }
    }
  }

  spawnBurst(x, y, count, colors, speed = 190, gravity = 460, sizeRange = [3, 7]) {
    const pScale = typeof window !== 'undefined' ? (window.GamesParkGraphics?.getProfile?.()?.particleScale ?? 1) : 1;
    const maxParticles = Math.max(24, Math.round(160 * pScale));
    const scaledCount = Math.max(1, Math.round(count * pScale));
    for (let i = 0; i < scaledCount; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.85);
      this.particles.push({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 45,
        gravity,
        size: sizeRange[0] + Math.random() * (sizeRange[1] - sizeRange[0]),
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 8,
        life: 0.32 + Math.random() * 0.42,
        maxLife: 0.74,
        color: colors[i % colors.length],
        ambient: false,
      });
    }
    this._trimParticles(maxParticles);
  }

  step(dt = FIXED_DT) {
    const rawDt = Math.min(0.05, Math.max(0.001, dt));
    this.time += rawDt;

    // Gentle animated world behind title screen or stage clear
    if (this.status === 'ready') {
      this._updateMovingPlatforms(rawDt);
      this._updateAmbientVisuals(rawDt);
      this.hero.animTime += rawDt;
      this._updateScarf(rawDt);
      this.clearTransientInputs();
      return;
    }

    if (this.status === 'paused' || this.status === 'victory' || this.status === 'defeat') {
      this.clearTransientInputs();
      return;
    }

    if (this.status === 'stageClear') {
      this._updateAmbientVisuals(rawDt * 0.6);
      this.stageClearDelay -= rawDt;
      if (this.stageClearDelay <= 0) {
        this.advanceFromStageClear();
      }
      this.clearTransientInputs();
      return;
    }

    // Subtle pentatonic ambience
    this.sound?.tickAmbience(rawDt, true, Boolean(this.boss && this.boss.active && this.boss.alive));

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - rawDt);
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= rawDt;
      if (this.comboTimer <= 0) {
        this.comboCount = 0;
      }
    }

    // Screen shake decay
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - rawDt * 28);
      this.shakeX = (Math.random() - 0.5) * 2 * this.shake;
      this.shakeY = (Math.random() - 0.5) * 2 * this.shake;
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }

    // Hit-stop impact freeze frame
    if (this.hitStop > 0) {
      this.hitStop -= rawDt;
      this.clearTransientInputs();
      return;
    }

    const simDt = this.slowMo > 0 ? rawDt * 0.35 : rawDt;
    if (this.slowMo > 0) {
      this.slowMo = Math.max(0, this.slowMo - rawDt);
    }

    this._updateMovingPlatforms(simDt);
    this._updateHero(simDt);
    this._updateCollectibles(simDt);
    this._updateEnemies(simDt);
    this._updateBoss(simDt);
    this._updateProjectiles(simDt);
    this._updateShockwaves(simDt);
    this._updateAmbientVisuals(simDt);
    this._updateCamera(simDt);
    this._checkStageGoal();

    this.clearTransientInputs();
  }

  _updateMovingPlatforms(dt) {
    for (const p of this.stage.platforms) {
      if (!p.moveAxis) {
        p.dx = 0;
        p.dy = 0;
        continue;
      }
      const prevX = p.x;
      const prevY = p.y;
      const offset = Math.sin(this.time * p.moveSpeed + p.phase) * p.moveAmp;
      if (p.moveAxis === 'x') {
        p.x = p.baseX + offset;
      } else {
        p.y = p.baseY + offset;
      }
      p.dx = p.x - prevX;
      p.dy = p.y - prevY;
    }
  }

  _updateHero(dt) {
    const h = this.hero;
    h.animTime += dt;

    if (h.invuln > 0) h.invuln = Math.max(0, h.invuln - dt);
    if (h.hurtTimer > 0) h.hurtTimer = Math.max(0, h.hurtTimer - dt);
    if (h.coyoteTimer > 0) h.coyoteTimer = Math.max(0, h.coyoteTimer - dt);
    if (h.jumpBuffer > 0) h.jumpBuffer = Math.max(0, h.jumpBuffer - dt);
    if (h.comboWindow > 0) h.comboWindow = Math.max(0, h.comboWindow - dt);
    if (h.spinCooldown > 0) h.spinCooldown = Math.max(0, h.spinCooldown - dt);
    if (h.dropTimer > 0) h.dropTimer = Math.max(0, h.dropTimer - dt);

    // Passive spirit trickle so player always feels nimble
    h.spirit = Math.min(h.maxSpirit, h.spirit + dt * 2.8);

    // Down input: drop-through one-way trestles/pagodas on ground, or air-spin / fast-fall plunge in midair
    if (this.input.downPressed && h.hurtTimer <= 0) {
      if (h.onGround) {
        const halfW = h.w * 0.5;
        const onOneWay = this.stage.platforms.some(
          (p) => p.oneWay && h.x + halfW > p.x + 2 && h.x - halfW < p.x + p.w - 2 && Math.abs(h.y - p.y) <= 10
        );
        if (onOneWay) {
          h.dropTimer = 0.24;
          h.onGround = false;
          h.y += 6;
          h.vy = Math.max(h.vy, 120);
        }
      } else if (h.spinTimer <= 0 && h.spinCooldown <= 0) {
        h.spinTimer = 0.34;
        h.spinCooldown = 0.34;
        h.spinPowered = false;
        h.spinTickTimer = 0;
        h.attackTimer = 0;
        h.vy = Math.max(h.vy, 340);
        this.sound?.playWhirlwind(false);
        this.spawnBurst(h.x, h.y - 24, 10, ['#ffe082', '#ff9800', '#fff8e1'], 170, 140, [2.5, 5.5]);
      }
    }

    if (this.input.jumpPressed) {
      h.jumpBuffer = 0.13;
    }

    // Horizontal movement
    const dir = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    if (h.hurtTimer <= 0) {
      const accel = h.onGround ? 2600 : 1850;
      const maxSpd = h.spinTimer > 0 ? HERO_MOVE_SPEED * 1.18 : HERO_MOVE_SPEED;
      const targetVx = dir * maxSpd;
      if (h.vx < targetVx) {
        h.vx = Math.min(targetVx, h.vx + accel * dt);
      } else if (h.vx > targetVx) {
        h.vx = Math.max(targetVx, h.vx - accel * dt);
      }
      if (dir !== 0 && h.attackTimer <= 0.08) {
        h.facing = dir;
      }
    } else {
      h.vx *= Math.pow(0.08, dt);
    }

    // Jump & Double Jump
    if (h.jumpBuffer > 0 && h.hurtTimer <= 0) {
      if (h.onGround || h.coyoteTimer > 0) {
        h.vy = HERO_JUMP_VEL;
        h.onGround = false;
        h.coyoteTimer = 0;
        h.jumpBuffer = 0;
        h.jumpsLeft = 1;
        this.sound?.playJump(false);
        this.spawnBurst(h.x, h.y, 7, ['#ffe082', '#d7a86e', '#fff8e1'], 120, 260, [2.5, 5]);
      } else if (h.jumpsLeft > 0) {
        h.vy = HERO_DOUBLE_JUMP_VEL;
        h.jumpsLeft -= 1;
        h.jumpBuffer = 0;
        h.spinTimer = 0;
        this.sound?.playJump(true);
        this.spawnBurst(h.x, h.y - 12, 12, ['#ffe57f', '#34d8ad', '#fffde7'], 165, 160, [3, 5.5]);
      }
    }

    // Variable jump cut when releasing early
    if (!this.input.jumpHeld && h.vy < -230 && h.spinTimer <= 0) {
      h.vy *= Math.pow(0.18, dt * 7);
    }

    // Whirlwind Air-Spin / Staff Surge (K / Shift / Z)
    if (this.input.spinPressed && h.spinTimer <= 0 && h.spinCooldown <= 0 && h.hurtTimer <= 0) {
      const powered = h.spirit >= 35;
      if (powered) {
        h.spirit = Math.max(0, h.spirit - 35);
      }
      h.spinTimer = powered ? 0.56 : 0.44;
      h.spinCooldown = 0.34;
      h.spinPowered = powered;
      h.spinTickTimer = 0;
      h.attackTimer = 0;
      if (!h.onGround) {
        h.vy = Math.min(h.vy, powered ? -210 : -150);
      }
      if (powered) {
        h.invuln = Math.max(h.invuln, 0.38);
        this.addShake(5);
        this.showBanner('JADE WHIRLWIND SURGE!', 1.0);
      }
      this.sound?.playWhirlwind(powered);
      this.spawnBurst(
        h.x,
        h.y - 28,
        powered ? 20 : 12,
        powered ? ['#34d8ad', '#ffe57f', '#fffde7', '#ff7043'] : ['#ffe082', '#ff9800', '#fff8e1'],
        powered ? 260 : 185,
        120,
        [3, 6.5]
      );
    }

    // 3-Hit Golden Staff Combo (J / X / Enter)
    if (this.input.attackPressed && h.hurtTimer <= 0) {
      if (h.attackTimer > 0.05) {
        h.attackBuffer = true;
      } else {
        this._triggerStaffCombo();
      }
    }

    if (h.attackTimer > 0) {
      h.attackTimer -= dt;
      this._resolveStaffHitbox();
      if (h.attackTimer <= 0) {
        h.attackTimer = 0;
        if (h.attackBuffer) {
          h.attackBuffer = false;
          this._triggerStaffCombo();
        }
      }
    }

    // Whirlwind Spin active tick
    if (h.spinTimer > 0) {
      h.spinTimer -= dt;
      h.spinTickTimer -= dt;
      if (!h.onGround) {
        if (this.input.down) {
          // Diving air-spin plunge when holding Down!
          h.vy += GRAVITY * 1.25 * dt;
          h.vy = Math.min(h.vy, 620);
        } else {
          // Buoyant golden cyclone glide!
          h.vy += GRAVITY * 0.22 * dt;
          h.vy = Math.min(h.vy, 95);
        }
      } else {
        h.vy += GRAVITY * dt;
      }
      if (h.spinTickTimer <= 0) {
        h.spinTickTimer = 0.095;
        this._resolveWhirlwindHitbox();
      }
      if (Math.random() < 0.75) {
        h.afterimages.push({
          x: h.x,
          y: h.y,
          facing: h.facing,
          life: 0.16,
          maxLife: 0.16,
          spin: true,
          powered: h.spinPowered,
        });
      }
    } else {
      const fastFall = !h.onGround && this.input.down;
      const gravMult = fastFall ? 1.85 : 1.0;
      const fallCap = fastFall ? MAX_FALL_SPEED + 240 : MAX_FALL_SPEED;
      h.vy = Math.min(fallCap, h.vy + GRAVITY * gravMult * dt);
    }

    // Integrate & Collide with platforms
    const prevY = h.y;
    h.x += h.vx * dt;
    h.y += h.vy * dt;

    // Stage bounds & Boss Arena barrier
    const minBoundX = this.bossArenaLocked ? this.stage.bossArena.leftX + 20 : 22;
    const maxBoundX = this.bossArenaLocked ? this.stage.bossArena.rightX - 20 : this.stage.length - 22;
    if (h.x < minBoundX) {
      h.x = minBoundX;
      h.vx = Math.max(0, h.vx);
    } else if (h.x > maxBoundX) {
      h.x = maxBoundX;
      h.vx = Math.min(0, h.vx);
    }

    let landedPlatform = null;
    const halfW = h.w * 0.5;

    for (const p of this.stage.platforms) {
      const withinX = h.x + halfW > p.x + 2 && h.x - halfW < p.x + p.w - 2;
      if (!withinX) continue;

      if (p.oneWay && h.dropTimer > 0) continue;

      if (h.vy >= 0 && prevY <= p.y + 10 && h.y >= p.y) {
        h.y = p.y;
        h.vy = 0;
        landedPlatform = p;
        break;
      }

      // Solid cliff side collision
      if (!p.oneWay && h.y > p.y + 14 && h.y - h.h < p.y + p.h) {
        if (h.vx > 0 && h.x < p.x + p.w * 0.5) {
          h.x = p.x - halfW;
          h.vx = 0;
        } else if (h.vx < 0 && h.x > p.x + p.w * 0.5) {
          h.x = p.x + p.w + halfW;
          h.vx = 0;
        }
      }
    }

    if (landedPlatform) {
      if (!h.onGround) {
        this.spawnBurst(h.x, h.y, 5, ['#ffca80', '#9e532b'], 95, 320, [2, 4.5]);
      }
      h.onGround = true;
      h.coyoteTimer = 0.11;
      h.jumpsLeft = 2;
      // Ride moving spirit-lantern platforms
      h.x += landedPlatform.dx || 0;
      if (!landedPlatform.moveAxis && !landedPlatform.oneWay) {
        h.lastSafeX = Math.max(landedPlatform.x + 36, Math.min(landedPlatform.x + landedPlatform.w - 36, h.x));
        h.lastSafeY = landedPlatform.y;
      }
    } else {
      if (h.onGround) {
        h.coyoteTimer = 0.11;
      }
      h.onGround = false;
    }

    // Canyon fall recovery
    if (h.y > PIT_Y) {
      this._damageHero(20, 0, true);
      if (this.status === 'playing') {
        h.x = h.lastSafeX || h.checkpointX;
        h.y = (h.lastSafeY || h.checkpointY) - 6;
        h.vx = 0;
        h.vy = -120;
        this.spawnBurst(h.x, h.y - 24, 16, ['#34d8ad', '#ffe57f', '#fffde7'], 190, 120, [3, 6]);
      }
    }

    // Update trailing crimson scarf & afterimages
    this._updateScarf(dt);
    for (let i = h.afterimages.length - 1; i >= 0; i -= 1) {
      h.afterimages[i].life -= dt;
      if (h.afterimages[i].life <= 0) {
        h.afterimages.splice(i, 1);
      }
    }
  }

  _triggerStaffCombo() {
    const h = this.hero;
    h.spinTimer = 0;
    if (h.comboWindow > 0 && h.comboStep > 0 && h.comboStep < 3) {
      h.comboStep += 1;
    } else {
      h.comboStep = 1;
    }

    const durations = [0, 0.21, 0.24, 0.34];
    h.attackDuration = durations[h.comboStep];
    h.attackTimer = h.attackDuration;
    h.comboWindow = h.comboStep === 3 ? 0.18 : 0.48;
    h.attackHitIds = new Set();

    // Forward martial momentum step
    h.vx += h.facing * (h.comboStep === 3 ? 175 : 95);
    if (h.comboStep === 2 && !h.onGround) {
      h.vy = Math.min(h.vy, -240);
    }

    this.sound?.playStaffSwing(h.comboStep);

    const reach = h.comboStep === 3 ? 118 : (h.comboStep === 2 ? 90 : 82);
    this.slashes.push({
      step: h.comboStep,
      x: h.x + h.facing * (reach * 0.45),
      y: h.y - 30,
      facing: h.facing,
      radius: reach,
      life: h.comboStep === 3 ? 0.28 : 0.17,
      maxLife: h.comboStep === 3 ? 0.28 : 0.17,
    });

    if (h.comboStep === 3) {
      this.addShake(6.5);
      this.spawnBurst(
        h.x + h.facing * 56,
        h.y - 24,
        18,
        ['#fff8c5', '#ffd046', '#ff5722', '#ff8f00'],
        260,
        240,
        [3.5, 7.5]
      );
      h.afterimages.push({
        x: h.x,
        y: h.y,
        facing: h.facing,
        life: 0.2,
        maxLife: 0.2,
        spin: false,
        powered: true,
      });
    }
  }

  _resolveStaffHitbox() {
    const h = this.hero;
    // Active frames roughly first 75% of swing
    if (h.attackTimer < h.attackDuration * 0.22) return;

    const step = h.comboStep;
    const reach = step === 3 ? 126 : (step === 2 ? 94 : 84);
    const damage = step === 3 ? 42 : (step === 2 ? 25 : 19);
    const boxLeft = h.facing > 0 ? h.x - 10 : h.x - reach;
    const boxRight = h.facing > 0 ? h.x + reach : h.x + 10;
    const boxTop = h.y - (step === 2 ? 84 : (step === 3 ? 88 : 66));
    const boxBottom = h.y + 8;

    // Hit breakable lantern shrines
    for (const s of this.shrines) {
      if (s.broken || h.attackHitIds.has(`shrine_${s.id}`)) continue;
      if (s.x + 22 > boxLeft && s.x - 22 < boxRight && s.y > boxTop && s.y - 46 < boxBottom) {
        h.attackHitIds.add(`shrine_${s.id}`);
        this._breakShrine(s);
      }
    }

    // Deflect projectiles!
    for (const proj of this.projectiles) {
      if (proj.friendly || h.attackHitIds.has(`proj_${proj.id}`)) continue;
      if (proj.x + proj.r > boxLeft && proj.x - proj.r < boxRight && proj.y + proj.r > boxTop && proj.y - proj.r < boxBottom) {
        h.attackHitIds.add(`proj_${proj.id}`);
        this._deflectProjectile(proj);
      }
    }

    // Hit Enemies
    for (const e of this.enemies) {
      if (!e.alive || h.attackHitIds.has(e.id)) continue;
      if (e.x + e.w * 0.5 > boxLeft && e.x - e.w * 0.5 < boxRight && e.y > boxTop && e.y - e.h < boxBottom) {
        h.attackHitIds.add(e.id);
        this._hitEnemy(e, damage, h.facing, step === 3);
      }
    }

    // Hit Boss
    if (this.boss && this.boss.active && this.boss.alive && !h.attackHitIds.has(this.boss.id)) {
      const b = this.boss;
      if (b.x + b.w * 0.5 > boxLeft && b.x - b.w * 0.5 < boxRight && b.y > boxTop && b.y - b.h < boxBottom) {
        h.attackHitIds.add(b.id);
        this._hitBoss(damage, h.facing, step === 3);
      }
    }
  }

  _resolveWhirlwindHitbox() {
    const h = this.hero;
    const radius = h.spinPowered ? 96 : 68;
    const damage = h.spinPowered ? 16 : 11;
    const cx = h.x;
    const cy = h.y - 28;

    for (const s of this.shrines) {
      if (s.broken) continue;
      const dx = s.x - cx;
      const dy = (s.y - 22) - cy;
      if (dx * dx + dy * dy <= (radius + 22) * (radius + 22)) {
        this._breakShrine(s);
      }
    }

    for (const proj of this.projectiles) {
      if (proj.friendly) continue;
      const dx = proj.x - cx;
      const dy = proj.y - cy;
      if (dx * dx + dy * dy <= (radius + proj.r) * (radius + proj.r)) {
        this._deflectProjectile(proj);
      }
    }

    for (const e of this.enemies) {
      if (!e.alive) continue;
      const dx = e.x - cx;
      const dy = (e.y - e.h * 0.5) - cy;
      if (dx * dx + dy * dy <= (radius + e.w * 0.5) * (radius + e.w * 0.5)) {
        this._hitEnemy(e, damage, dx >= 0 ? 1 : -1, h.spinPowered);
      }
    }

    if (this.boss && this.boss.active && this.boss.alive) {
      const b = this.boss;
      const dx = b.x - cx;
      const dy = (b.y - b.h * 0.5) - cy;
      if (dx * dx + dy * dy <= (radius + b.w * 0.5) * (radius + b.w * 0.5)) {
        this._hitBoss(damage, dx >= 0 ? 1 : -1, h.spinPowered);
      }
    }
  }

  _breakShrine(shrine) {
    shrine.broken = true;
    this.sound?.playShrineBreak();
    this.addShake(4);
    this.addScore(200, shrine.x, shrine.y - 44, 'SHRINE +200');
    this.spawnBurst(shrine.x, shrine.y - 22, 18, ['#ffe57f', '#ff8f00', '#ff5722', '#fff8e1'], 220, 380, [3, 6.5]);

    // Pop out a luminous healing Jade Peach!
    this.pickups.push({
      kind: 'peach',
      x: shrine.x,
      y: shrine.y - 24,
      vx: (Math.random() - 0.5) * 70,
      vy: -280,
      life: 16,
      pickupDelay: 0.26,
      phase: 0,
    });
  }

  _deflectProjectile(proj) {
    proj.friendly = true;
    proj.vx = -proj.vx * 1.45;
    proj.vy = -proj.vy * 1.15 - 40;
    // Aim toward boss if boss is active
    if (this.boss && this.boss.active && this.boss.alive) {
      const dx = this.boss.x - proj.x;
      const dy = (this.boss.y - 70) - proj.y;
      const len = Math.hypot(dx, dy) || 1;
      proj.vx = (dx / len) * 520;
      proj.vy = (dy / len) * 520;
    }
    proj.color = '#34d8ad';
    proj.life = 2.2;
    this.hero.spirit = Math.min(this.hero.maxSpirit, this.hero.spirit + 14);
    this.sound?.playDeflect();
    this.addScore(250, proj.x, proj.y - 16, 'DEFLECT!');
    this.spawnBurst(proj.x, proj.y, 12, ['#34d8ad', '#ffe57f', '#ffffff'], 200, 120, [2.5, 5]);
  }

  _hitEnemy(e, damage, dir, heavy) {
    e.hp -= damage;
    e.hitFlash = 0.16;
    e.vx = dir * (heavy ? 240 : 120);
    if (e.type !== 'flameWisp' && heavy) {
      e.vy = -170;
    }
    this.hero.spirit = Math.min(this.hero.maxSpirit, this.hero.spirit + (heavy ? 10 : 6));
    this.registerComboHit();
    this.sound?.playHit(heavy);
    this.hitStop = heavy ? 0.052 : 0.022;
    this.addShake(heavy ? 6.5 : 2.8);

    this.spawnBurst(
      e.x,
      e.y - e.h * 0.55,
      heavy ? 16 : 9,
      ['#ffe57f', '#ff7043', '#fffde7', '#3b1d14'],
      heavy ? 260 : 175,
      360,
      [3, 6.5]
    );

    if (e.hp <= 0) {
      e.alive = false;
      this.sound?.playEnemyDefeat();
      const pts = e.type === 'cliffBrute' ? 550 : (e.type === 'flameWisp' ? 350 : 300);
      this.addScore(pts, e.x, e.y - e.h - 10);
      this.spawnBurst(e.x, e.y - e.h * 0.5, 24, ['#2a120c', '#ff6e40', '#ffe082', '#6d4c41'], 280, 480, [4, 8.5]);
      // Chance to drop bonus Jade Orb if hero spirit is low
      if (this.hero.spirit < 55) {
        this.pickups.push({
          kind: 'spiritSpark',
          x: e.x,
          y: e.y - 26,
          vx: (Math.random() - 0.5) * 90,
          vy: -230,
          life: 12,
          phase: 0,
        });
      }
    }
  }

  _hitBoss(damage, dir, heavy) {
    const b = this.boss;
    if (!b || !b.alive || b.state === 'intro') return;
    b.hp = Math.max(0, b.hp - damage);
    b.hitFlash = 0.14;
    this.hero.spirit = Math.min(this.hero.maxSpirit, this.hero.spirit + (heavy ? 9 : 5));
    this.registerComboHit();
    this.sound?.playHit(heavy);
    this.hitStop = heavy ? 0.048 : 0.018;
    this.addShake(heavy ? 7.5 : 3.2);
    this.spawnBurst(
      b.x - dir * 18,
      b.y - b.h * 0.55,
      heavy ? 18 : 10,
      ['#ffe57f', '#ff5722', '#fff8e1', '#543024'],
      270,
      340,
      [3.5, 7]
    );

    if (b.phaseNum === 1 && b.hp <= b.maxHp * 0.5 && b.hp > 0) {
      b.phaseNum = 2;
      this.sound?.playBossRoar();
      this.addShake(11);
      this.showBanner('STONE GUARDIAN ENRAGED · PHASE II!', 2.2);
      this.spawnBurst(b.x, b.y - 75, 34, ['#ff3d00', '#ffab00', '#ffe57f'], 320, 220, [4, 8]);
    }

    if (b.hp <= 0) {
      b.alive = false;
      b.state = 'defeated';
      this.bossArenaLocked = false;
      this.projectiles = [];
      this.shockwaves = [];
      this.slowMo = 0.9;
      this.addShake(16);
      this.sound?.playBossRoar();
      this.sound?.playStageClear(true);
      this.addScore(3000 + this.hero.hp * 15, b.x, b.y - 110, 'GUARDIAN VANQUISHED!');
      this.spawnBurst(b.x, b.y - 70, 56, ['#ffe57f', '#ff6d00', '#34d8ad', '#fffde7', '#3a1a12'], 380, 320, [4, 10]);
      this.showBanner('SUN-GATE GUARDIAN VANQUISHED!', 3.0);
      this.cleared = true;
      this.clearedCount = STAGES.length;
      this.highestStage = STAGES.length;
      this.currentStage = STAGES.length;
      this.stageClearDelay = 1.65;
      this.status = 'stageClear';
    }
  }

  _damageHero(amount, knockDir = 0, ignoreInvuln = false) {
    const h = this.hero;
    if (!ignoreInvuln && h.invuln > 0) return;

    h.hp = Math.max(0, h.hp - amount);
    h.invuln = 1.05;
    h.hurtTimer = 0.24;
    h.attackTimer = 0;
    h.spinTimer = 0;
    this.comboCount = 0;
    if (knockDir !== 0) {
      h.vx = knockDir * 250;
      h.vy = -270;
    }
    this.sound?.playHurt();
    this.addShake(7.5);
    this.spawnBurst(h.x, h.y - 28, 14, ['#ff5252', '#ffab40', '#fffde7'], 210, 360, [3, 6]);

    if (h.hp <= 0) {
      this.status = 'defeat';
      this.causeText = this.boss && this.boss.active
        ? 'Felled by the Stone Demon Guardian at the Sun-Gate.'
        : `Fallen along ${this.stage.name}. Rise again, Monkey King!`;
    }
  }

  _updateCollectibles(dt) {
    const h = this.hero;
    const hcx = h.x;
    const hcy = h.y - h.h * 0.5;

    // Ancient square-hole coins
    for (const c of this.coins) {
      if (c.collected) continue;
      const dx = c.x - hcx;
      const dy = c.y - hcy;
      if (dx * dx + dy * dy <= 34 * 34) {
        c.collected = true;
        this.stageCoinsCollected += 1;
        this.totalCoinsRun += 1;
        h.spirit = Math.min(h.maxSpirit, h.spirit + 4);
        this.sound?.playCoin();
        this.addScore(100, c.x, c.y - 12);
        this.spawnBurst(c.x, c.y, 8, ['#fffde7', '#ffe082', '#ffb300'], 135, 160, [2.2, 4.5]);
      }
    }

    // Jade Spirit Orbs
    for (const o of this.jadeOrbs) {
      if (o.collected) continue;
      const dx = o.x - hcx;
      const dy = o.y - hcy;
      if (dx * dx + dy * dy <= 36 * 36) {
        o.collected = true;
        h.spirit = Math.min(h.maxSpirit, h.spirit + 28);
        this.sound?.playJadeOrb();
        this.addScore(150, o.x, o.y - 16, 'JADE CHI +150');
        this.spawnBurst(o.x, o.y, 14, ['#a7ffeb', '#34d8ad', '#ffe57f'], 175, 110, [3, 5.5]);
      }
    }

    // Checkpoints
    for (const cp of this.checkpoints) {
      if (cp.activated) continue;
      if (Math.abs(h.x - cp.x) < 44 && Math.abs(h.y - cp.y) < 76) {
        cp.activated = true;
        h.checkpointX = cp.x;
        h.checkpointY = cp.y;
        h.lastSafeX = cp.x;
        h.lastSafeY = cp.y;
        h.hp = Math.min(h.maxHp, h.hp + 30);
        h.spirit = Math.min(h.maxSpirit, h.spirit + 35);
        this.sound?.playCheckpoint();
        this.addScore(250, cp.x, cp.y - 68, 'SHRINE LIT!');
        this.showBanner('SPIRIT CHECKPOINT LIT · +30 HP', 2.0);
        this.spawnBurst(cp.x, cp.y - 42, 24, ['#34d8ad', '#ffe57f', '#ff9100', '#fffde7'], 220, 120, [3, 6.5]);
      }
    }

    // Dynamic Pickups (Peaches & Spirit Sparks)
    for (let i = this.pickups.length - 1; i >= 0; i -= 1) {
      const pk = this.pickups[i];
      pk.life -= dt;
      if (pk.pickupDelay > 0) pk.pickupDelay = Math.max(0, pk.pickupDelay - dt);
      pk.phase += dt * 4;
      pk.vy = Math.min(480, pk.vy + 980 * dt);
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      pk.vx *= Math.pow(0.18, dt);

      for (const p of this.stage.platforms) {
        if (pk.vy >= 0 && pk.x > p.x && pk.x < p.x + p.w && pk.y >= p.y - 10 && pk.y <= p.y + 18) {
          pk.y = p.y - 10;
          pk.vy = pk.vy > 120 ? -pk.vy * 0.35 : 0;
          break;
        }
      }

      const dx = pk.x - hcx;
      const dy = pk.y - hcy;
      if ((pk.pickupDelay || 0) <= 0 && dx * dx + dy * dy <= 34 * 34) {
        if (pk.kind === 'peach') {
          h.hp = Math.min(h.maxHp, h.hp + 35);
          this.sound?.playHeal();
          this.addScore(150, pk.x, pk.y - 18, '+35 HP PEACH');
          this.spawnBurst(pk.x, pk.y, 16, ['#ff8a80', '#ffe57f', '#34d8ad'], 170, 120, [3, 5.5]);
        } else {
          h.spirit = Math.min(h.maxSpirit, h.spirit + 22);
          this.sound?.playJadeOrb();
          this.addScore(100, pk.x, pk.y - 16, '+CHI');
        }
        this.pickups.splice(i, 1);
        continue;
      }

      if (pk.life <= 0 || pk.y > PIT_Y) {
        this.pickups.splice(i, 1);
      }
    }
  }

  _updateEnemies(dt) {
    const h = this.hero;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.phase += dt * 3.2;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      const dxToHero = h.x - e.x;
      const dyToHero = (h.y - 26) - (e.y - e.h * 0.5);
      const dist = Math.hypot(dxToHero, dyToHero);

      if (e.type === 'flameWisp') {
        e.x = e.baseX + Math.sin(e.phase * 0.65) * e.rangeX;
        e.y = e.baseY + Math.cos(e.phase * 1.15) * e.ampY;
        e.facing = dxToHero >= 0 ? 1 : -1;

        e.stateTimer -= dt;
        if (e.state === 'patrol' && dist < 440 && e.stateTimer <= 0) {
          e.state = 'windup';
          e.stateTimer = 0.55;
        } else if (e.state === 'windup' && e.stateTimer <= 0) {
          // Launch fiery ember orb
          const len = Math.hypot(dxToHero, dyToHero) || 1;
          this.projectiles.push({
            id: `${this.time}_${Math.random()}`,
            x: e.x,
            y: e.y - 14,
            vx: (dxToHero / len) * 245,
            vy: (dyToHero / len) * 245,
            r: 10,
            damage: 14,
            friendly: false,
            color: '#ff6d00',
            life: 3.0,
          });
          e.state = 'patrol';
          e.stateTimer = 2.25;
        }
      } else {
        // Ground patrolling Stone-Mask Demon or Armored Cliff Brute
        const isBrute = e.type === 'cliffBrute';
        const moveSpeed = isBrute ? 76 : 98;
        const detectRange = isBrute ? 260 : 210;
        const attackRange = isBrute ? 95 : 74;

        e.stateTimer -= dt;

        if (e.state === 'patrol') {
          if (Math.abs(dxToHero) < detectRange && Math.abs(dyToHero) < 95) {
            e.facing = dxToHero >= 0 ? 1 : -1;
            if (Math.abs(dxToHero) < attackRange && e.stateTimer <= 0) {
              e.state = 'windup';
              e.stateTimer = isBrute ? 0.52 : 0.4;
              e.vx = 0;
            } else {
              e.vx = e.facing * moveSpeed * 1.18;
            }
          } else {
            e.vx = e.facing * moveSpeed;
            if (e.x <= e.minX) e.facing = 1;
            if (e.x >= e.maxX) e.facing = -1;
          }
        } else if (e.state === 'windup') {
          e.vx *= 0.85;
          if (e.stateTimer <= 0) {
            e.state = 'attack';
            e.stateTimer = isBrute ? 0.34 : 0.24;
            e.vx = e.facing * (isBrute ? 290 : 210);
          }
        } else if (e.state === 'attack') {
          e.vx *= Math.pow(0.18, dt);
          if (Math.abs(h.x - (e.x + e.facing * 32)) < (isBrute ? 56 : 44) && Math.abs(h.y - e.y) < 52) {
            this._damageHero(isBrute ? 22 : 15, e.facing);
          }
          if (e.stateTimer <= 0) {
            e.state = 'recover';
            e.stateTimer = isBrute ? 0.72 : 0.52;
          }
        } else if (e.state === 'recover') {
          e.vx *= Math.pow(0.05, dt);
          if (e.stateTimer <= 0) {
            e.state = 'patrol';
            e.stateTimer = 0.55;
          }
        }

        e.vy = Math.min(MAX_FALL_SPEED, e.vy + GRAVITY * dt);
        e.x = Math.max(e.minX, Math.min(e.maxX, e.x + e.vx * dt));
        e.y += e.vy * dt;
        if (e.y >= e.baseY) {
          e.y = e.baseY;
          e.vy = 0;
        }
      }

      // Contact damage (skipped while hero is invulnerable or mid-powered spin)
      if (
        Math.abs(h.x - e.x) < (h.w + e.w) * 0.4 &&
        h.y > e.y - e.h + 8 &&
        h.y - h.h < e.y - 6
      ) {
        this._damageHero(e.type === 'cliffBrute' ? 18 : 13, h.x >= e.x ? 1 : -1);
      }
    }
  }

  _updateBoss(dt) {
    const b = this.boss;
    if (!b || !b.alive) return;
    b.animTime += dt;
    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);

    const h = this.hero;
    const arena = this.stage.bossArena;

    if (!b.active) {
      if (h.x >= arena.triggerX) {
        b.active = true;
        this.bossArenaLocked = true;
        b.state = 'intro';
        b.stateTimer = 1.35;
        this.sound?.playBossRoar();
        this.addShake(10);
        this.showBanner('STONE DEMON GUARDIAN AWAKENS!', 2.4);
      }
      return;
    }

    b.stateTimer -= dt;
    const isP2 = b.phaseNum === 2;

    if (b.state === 'intro') {
      if (b.stateTimer <= 0) {
        b.state = 'idle';
        b.stateTimer = 0.85;
      }
      return;
    }

    if (b.state === 'idle') {
      b.facing = h.x < b.x ? -1 : 1;
      // Stride menacingly toward ideal range
      const idealDist = 220;
      const dist = Math.abs(h.x - b.x);
      if (dist > idealDist) {
        b.vx = b.facing * (isP2 ? 125 : 88);
      } else {
        b.vx *= 0.85;
      }
      b.x = Math.max(arena.leftX + 85, Math.min(arena.rightX - 85, b.x + b.vx * dt));

      if (b.stateTimer <= 0) {
        b.attackCycle = (b.attackCycle + 1) % 3;
        if (b.attackCycle === 0) {
          b.state = 'windupSlam';
          b.stateTimer = isP2 ? 0.68 : 0.85;
          b.vx = 0;
        } else if (b.attackCycle === 1) {
          b.state = 'windupOrbs';
          b.stateTimer = 0.65;
          b.vx = 0;
        } else {
          b.state = 'windupLeap';
          b.targetX = Math.max(arena.leftX + 110, Math.min(arena.rightX - 110, h.x));
          b.stateTimer = isP2 ? 0.58 : 0.75;
          b.vx = 0;
        }
      }
    } else if (b.state === 'windupSlam') {
      if (b.stateTimer <= 0) {
        b.state = 'slam';
        b.stateTimer = 0.45;
        this.sound?.playBossSlam();
        this.addShake(12);
        this.spawnBurst(b.x, b.y - 6, 26, ['#ff6d00', '#ffe57f', '#4e2618'], 290, 420, [4, 9]);
        // Twin ground-pound shockwaves!
        const spd = isP2 ? 360 : 285;
        this.shockwaves.push(
          { x: b.x - 36, y: arena.floorY, vx: -spd, w: 48, h: 38, life: 2.6, damage: 20 },
          { x: b.x + 36, y: arena.floorY, vx: spd, w: 48, h: 38, life: 2.6, damage: 20 }
        );
      }
    } else if (b.state === 'slam') {
      if (b.stateTimer <= 0) {
        b.state = 'recover';
        b.stateTimer = isP2 ? 0.85 : 1.15;
      }
    } else if (b.state === 'windupOrbs') {
      if (b.stateTimer <= 0) {
        b.state = 'orbs';
        b.stateTimer = 0.6;
        const count = isP2 ? 4 : 3;
        for (let i = 0; i < count; i += 1) {
          const offsetAngle = (i - (count - 1) / 2) * 0.28;
          const ox = b.x + Math.cos(-Math.PI * 0.5 + offsetAngle) * 78;
          const oy = b.y - 102 + Math.sin(-Math.PI * 0.5 + offsetAngle) * 34;
          const dx = h.x - ox;
          const dy = (h.y - 30) - oy;
          const baseAng = Math.atan2(dy, dx) + offsetAngle * 0.55;
          const spd = isP2 ? 275 : 230;
          this.projectiles.push({
            id: `bossOrb_${this.time}_${i}`,
            x: ox,
            y: oy,
            vx: Math.cos(baseAng) * spd,
            vy: Math.sin(baseAng) * spd,
            r: 13,
            damage: 16,
            friendly: false,
            color: '#ff3d00',
            life: 3.4,
            fromBoss: true,
          });
        }
        this.sound?.playStaffSwing(3);
      }
    } else if (b.state === 'orbs') {
      if (b.stateTimer <= 0) {
        b.state = 'recover';
        b.stateTimer = isP2 ? 0.9 : 1.2;
      }
    } else if (b.state === 'windupLeap') {
      if (b.stateTimer <= 0) {
        b.state = 'leap';
        b.stateTimer = 1.2;
        const flightTime = 0.82;
        b.vx = (b.targetX - b.x) / flightTime;
        b.vy = -610;
        this.sound?.playJump(false);
      }
    } else if (b.state === 'leap') {
      b.vy += GRAVITY * 1.02 * dt;
      b.x = Math.max(arena.leftX + 80, Math.min(arena.rightX - 80, b.x + b.vx * dt));
      b.y += b.vy * dt;
      if (b.y >= arena.floorY) {
        b.y = arena.floorY;
        b.vx = 0;
        b.vy = 0;
        this.sound?.playBossSlam();
        this.addShake(14);
        this.spawnBurst(b.x, b.y - 8, 30, ['#ffab00', '#ff3d00', '#3a1a12'], 310, 440, [4, 9]);
        this.shockwaves.push(
          { x: b.x - 42, y: arena.floorY, vx: -310, w: 46, h: 34, life: 2.2, damage: 18 },
          { x: b.x + 42, y: arena.floorY, vx: 310, w: 46, h: 34, life: 2.2, damage: 18 }
        );
        b.state = 'recover';
        b.stateTimer = isP2 ? 1.05 : 1.35;
      }
    } else if (b.state === 'recover') {
      if (b.stateTimer <= 0) {
        b.state = 'idle';
        b.stateTimer = isP2 ? 0.65 : 0.95;
      }
    }

    // Boss body contact damage
    if (
      Math.abs(h.x - b.x) < (h.w + b.w) * 0.4 &&
      h.y > b.y - b.h + 18 &&
      h.y - h.h < b.y - 6
    ) {
      this._damageHero(20, h.x >= b.x ? 1 : -1);
    }
  }

  _updateProjectiles(dt) {
    const h = this.hero;
    for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.friendly) {
        // Reflected orb strikes enemies or Boss for bonus damage!
        let consumed = false;
        for (const e of this.enemies) {
          if (!e.alive) continue;
          if (Math.abs(p.x - e.x) < e.w * 0.55 + p.r && p.y > e.y - e.h && p.y < e.y) {
            this._hitEnemy(e, 45, p.vx >= 0 ? 1 : -1, true);
            consumed = true;
            break;
          }
        }
        if (!consumed && this.boss && this.boss.active && this.boss.alive) {
          const b = this.boss;
          if (Math.abs(p.x - b.x) < b.w * 0.55 + p.r && p.y > b.y - b.h && p.y < b.y) {
            this._hitBoss(48, p.vx >= 0 ? 1 : -1, true);
            this.spawnText(b.x, b.y - b.h - 14, 'ORB COUNTER!', '#34d8ad');
            consumed = true;
          }
        }
        if (consumed) {
          this.projectiles.splice(i, 1);
        }
      } else {
        const dx = p.x - h.x;
        const dy = p.y - (h.y - h.h * 0.5);
        if (dx * dx + dy * dy < (p.r + 16) * (p.r + 16)) {
          this._damageHero(p.damage, p.vx >= 0 ? 1 : -1);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  _updateShockwaves(dt) {
    const h = this.hero;
    for (let i = this.shockwaves.length - 1; i >= 0; i -= 1) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      sw.x += sw.vx * dt;
      if (Math.random() < 0.5) {
        const pScale = typeof window !== 'undefined' ? (window.GamesParkGraphics?.getProfile?.()?.particleScale ?? 1) : 1;
        const maxParticles = Math.max(24, Math.round(160 * pScale));
        if (this.particles.length < maxParticles) {
          this.particles.push({
            kind: 'spark',
            x: sw.x,
            y: sw.y - 8,
            vx: -sw.vx * 0.15 + (Math.random() - 0.5) * 40,
            vy: -80 - Math.random() * 90,
            gravity: 340,
            size: 3 + Math.random() * 3.5,
            rot: 0,
            vrot: 4,
            life: 0.3,
            maxLife: 0.3,
            color: Math.random() < 0.5 ? '#ffe57f' : '#ff5722',
            ambient: false,
          });
        }
      }

      if (
        Math.abs(h.x - sw.x) < sw.w * 0.5 + 12 &&
        h.y > sw.y - sw.h &&
        h.y - h.h < sw.y
      ) {
        this._damageHero(sw.damage, sw.vx >= 0 ? 1 : -1);
      }

      if (
        sw.life <= 0 ||
        (this.stage.bossArena && (sw.x < this.stage.bossArena.leftX || sw.x > this.stage.bossArena.rightX))
      ) {
        this.shockwaves.splice(i, 1);
      }
    }
  }

  _updateScarf(dt) {
    const h = this.hero;
    const anchorX = h.x - h.facing * 7;
    const anchorY = h.y - 37;
    h.scarfTrail[0].x = anchorX;
    h.scarfTrail[0].y = anchorY;
    for (let i = 1; i < h.scarfTrail.length; i += 1) {
      const prev = h.scarfTrail[i - 1];
      const seg = h.scarfTrail[i];
      const windX = -h.facing * 5.5 - h.vx * 0.012;
      const flutter = Math.sin(this.time * 12 + i * 0.9) * 2.4;
      seg.x += (prev.x + windX - seg.x) * Math.min(1, dt * 22);
      seg.y += (prev.y + flutter - seg.y) * Math.min(1, dt * 22);
    }
  }

  _updateAmbientVisuals(dt) {
    for (let i = this.slashes.length - 1; i >= 0; i -= 1) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      if (p.ambient) {
        p.x += p.vx * dt;
        p.y += (p.vy + Math.sin(this.time * 2 + p.rot) * 10) * dt;
        p.rot += p.vrot * dt;
        if (p.x < this.camera.x - 80) p.x = this.camera.x + 1280;
        if (p.x > this.camera.x + 1320) p.x = this.camera.x - 60;
        if (p.y > 580) p.y = -20;
        continue;
      }

      p.life -= dt;
      p.vy += (p.gravity ?? 360) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += (p.vrot || 0) * dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  _updateCamera(dt) {
    const h = this.hero;
    if (this.bossArenaLocked && this.stage.bossArena) {
      const targetX = this.stage.bossArena.leftX + (this.stage.bossArena.rightX - this.stage.bossArena.leftX) * 0.5 - 480;
      this.camera.x += (targetX - this.camera.x) * Math.min(1, dt * 4.5);
      this.camera.y += (0 - this.camera.y) * Math.min(1, dt * 5);
      return;
    }

    const desiredLook = h.facing * 85;
    this.camera.lookX += (desiredLook - this.camera.lookX) * Math.min(1, dt * 4.5);
    const desiredX = Math.max(0, Math.min(this.stage.length - 960, h.x - 320 + this.camera.lookX));
    this.camera.x += (desiredX - this.camera.x) * Math.min(1, dt * 6.5);

    const desiredY = Math.max(-75, Math.min(35, (h.y - 390) * 0.35));
    this.camera.y += (desiredY - this.camera.y) * Math.min(1, dt * 5);
  }

  _checkStageGoal() {
    if (this.stage.boss) return; // Stage 3 completes on Boss defeat
    const h = this.hero;
    if (Math.abs(h.x - this.stage.goalX) < 58 && Math.abs(h.y - this.stage.goalY) < 92) {
      this.sound?.playStageClear(false);
      this.addScore(1000 + h.hp * 8, this.stage.goalX, this.stage.goalY - 96, 'STAGE CLEAR!');
      this.highestStage = Math.max(this.highestStage, Math.min(STAGES.length, this.stageIndex + 2));
      this.currentStage = Math.min(STAGES.length, this.stageIndex + 2);
      this.clearedCount = Math.max(this.clearedCount, this.stageIndex + 1);
      this.showBanner(`${this.stage.shortName} CLEARED!`, 2.2);
      this.spawnBurst(this.stage.goalX, this.stage.goalY - 60, 38, ['#34d8ad', '#ffe57f', '#ff7043', '#fffde7'], 290, 200, [4, 8]);
      this.stageClearDelay = 1.45;
      this.status = 'stageClear';
    }
  }

  advanceFromStageClear() {
    if (this.stageIndex < STAGES.length - 1) {
      const nextIdx = this.stageIndex + 1;
      this.currentStage = nextIdx + 1;
      this.loadStage(nextIdx, { preserveScore: true, status: 'playing' });
      return 'nextStage';
    }
    this.cleared = true;
    this.clearedCount = STAGES.length;
    this.highestStage = STAGES.length;
    this.currentStage = STAGES.length;
    this.status = 'victory';
    this.causeText = 'You mastered the Jade Path and shattered the Stone Demon Guardian!';
    return 'victory';
  }

  getProgress() {
    if (this.stage.boss && this.boss) {
      const travel = Math.min(0.6, (this.hero.x / this.stage.bossArena.triggerX) * 0.6);
      const bossPct = 0.4 * (1 - this.boss.hp / this.boss.maxHp);
      return Number(Math.max(0, Math.min(1, travel + bossPct)).toFixed(3));
    }
    return Number(Math.max(0, Math.min(1, this.hero.x / Math.max(1, this.stage.goalX))).toFixed(3));
  }

  getState() {
    return {
      status: this.status,
      stage: this.stageIndex + 1,
      stageName: this.stage.name,
      score: this.score,
      bestScore: Math.max(this.bestScore, this.score),
      hp: Math.round(this.hero.hp),
      maxHp: this.hero.maxHp,
      spirit: Math.round(this.hero.spirit),
      coins: this.stageCoinsCollected,
      stageCoinsTotal: this.stageCoinsTotal,
      totalCoins: this.totalCoinsRun,
      combo: this.comboCount,
      cleared: this.cleared,
      progress: this.getProgress(),
      bossActive: Boolean(this.boss && this.boss.active && this.boss.alive),
      bossHp: this.boss ? Math.round(this.boss.hp) : 0,
      bossMaxHp: this.boss ? this.boss.maxHp : 0,
      hero: {
        x: Math.round(this.hero.x),
        y: Math.round(this.hero.y),
        facing: this.hero.facing,
        onGround: this.hero.onGround,
        comboStep: this.hero.comboStep,
        spinning: this.hero.spinTimer > 0,
      },
    };
  }
}
