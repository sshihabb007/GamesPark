// Grimvalor: Dark Citadel — Souls-Like Combat & Citadel Simulation Engine

export const ZONES = [
  {
    id: 0,
    roman: 'I',
    name: 'HALL OF LANTERNS',
    subtitle: 'ZONE I · OUTER COLONNADE',
    theme: 'lantern',
    length: 2320,
    portalX: 2190,
    platforms: [
      { x: 560, w: 190, y: -76 },
      { x: 1260, w: 220, y: -84 },
      { x: 1840, w: 190, y: -76 },
    ],
    waves: [
      {
        triggerX: 340,
        minX: 80,
        maxX: 900,
        spawns: [
          { type: 'stalker', x: 650 },
          { type: 'stalker', x: 810 },
        ],
      },
      {
        triggerX: 960,
        minX: 740,
        maxX: 1620,
        spawns: [
          { type: 'sentinel', x: 1320 },
          { type: 'stalker', x: 1480 },
          { type: 'stalker', x: 850 },
        ],
      },
      {
        triggerX: 1580,
        minX: 1380,
        maxX: 2200,
        spawns: [
          { type: 'sentinel', x: 1860 },
          { type: 'archer', x: 2070 },
          { type: 'stalker', x: 1690 },
        ],
      },
    ],
  },
  {
    id: 1,
    roman: 'II',
    name: 'SUNKEN NAVE',
    subtitle: 'ZONE II · ASHEN CATHEDRAL',
    theme: 'nave',
    length: 2440,
    portalX: 2300,
    platforms: [
      { x: 520, w: 200, y: -86 },
      { x: 1180, w: 240, y: -92 },
      { x: 1850, w: 210, y: -86 },
    ],
    waves: [
      {
        triggerX: 340,
        minX: 80,
        maxX: 960,
        spawns: [
          { type: 'stalker', x: 640 },
          { type: 'archer', x: 860 },
          { type: 'stalker', x: 780 },
        ],
      },
      {
        triggerX: 1000,
        minX: 800,
        maxX: 1700,
        spawns: [
          { type: 'sentinel', x: 1260 },
          { type: 'sentinel', x: 1510 },
          { type: 'archer', x: 1620 },
        ],
      },
      {
        triggerX: 1660,
        minX: 1460,
        maxX: 2300,
        spawns: [
          { type: 'sentinel', x: 1920 },
          { type: 'stalker', x: 1750 },
          { type: 'stalker', x: 2120 },
          { type: 'archer', x: 2200 },
        ],
      },
    ],
  },
  {
    id: 2,
    roman: 'III',
    name: "IRON WARDEN'S THRONE",
    subtitle: 'ZONE III · SANCTUM OF ASH',
    theme: 'throne',
    length: 1960,
    portalX: 1880,
    platforms: [
      { x: 510, w: 190, y: -80 },
      { x: 1160, w: 180, y: -88 },
      { x: 1540, w: 180, y: -88 },
    ],
    waves: [
      {
        triggerX: 320,
        minX: 80,
        maxX: 920,
        spawns: [
          { type: 'sentinel', x: 640 },
          { type: 'stalker', x: 760 },
          { type: 'archer', x: 860 },
        ],
      },
      {
        triggerX: 980,
        minX: 900,
        maxX: 1860,
        isBoss: true,
        spawns: [
          { type: 'boss', x: 1640 },
        ],
      },
    ],
  },
];

const GRAVITY = 1580;
const MOVE_SPEED = 345;
const JUMP_VY = -605;
const DODGE_SPEED = 640;
const DODGE_DURATION = 0.23;
const DODGE_IFRAMES = 0.3;
const DODGE_COST = 18;
const HEAVY_COST = 24;
const FLASK_REFILL_SHARDS = 60;

let nextEntityId = 1;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function createPlayer() {
  return {
    x: 210,
    y: 0,
    vx: 0,
    vy: 0,
    w: 36,
    h: 68,
    facing: 1,
    grounded: true,
    coyoteTimer: 0,
    jumpBuffer: 0,
    dropTimer: 0,
    airJumpsLeft: 1,

    hp: 120,
    maxHp: 120,
    energy: 100,
    maxEnergy: 100,
    energyRegenDelay: 0,

    flasks: 3,
    maxFlasks: 3,
    flaskCharge: 0,
    healCooldown: 0,
    healFlash: 0,

    // Action state
    state: 'idle', // 'idle' | 'run' | 'jump' | 'attack' | 'heavy' | 'dodge' | 'hurt' | 'dead'
    actionTimer: 0,
    actionDuration: 0,
    comboStep: 0,
    comboWindow: 0,
    attackBuffer: false,
    heavyBuffer: false,
    attackHitIds: [],
    attackTriggeredFx: false,
    attackWasEmpowered: false,

    // Dodge & Perfect Dodge
    dodgeCooldown: 0,
    iframeTimer: 0,
    dodgeDir: 1,
    dodgePerfected: false,
    empoweredTimer: 0,
    hurtFlash: 0,

    // Animation
    animTime: 0,
    capePoints: Array.from({ length: 6 }, (_, i) => ({ x: 210 - i * 8, y: -48 + i * 5 })),
  };
}

function createEnemy(type, x, zoneIndex) {
  const scale = 1 + zoneIndex * 0.14;
  if (type === 'stalker') {
    return {
      id: nextEntityId++,
      type: 'stalker',
      name: 'Hollow Stalker',
      x,
      y: 0,
      vx: 0,
      vy: 0,
      w: 34,
      h: 58,
      facing: -1,
      hp: Math.round(58 * scale),
      maxHp: Math.round(58 * scale),
      shards: 10,
      scoreVal: 120,
      hasShield: false,
      guardBrokenTimer: 0,
      poise: 32,
      maxPoise: 32,
      aiState: 'idle', // 'idle' | 'chase' | 'telegraph' | 'attack' | 'recover' | 'stagger' | 'dead'
      aiTimer: 0.25 + Math.random() * 0.25,
      telegraphDuration: 0.42,
      attackType: 'claw',
      attackHitDone: false,
      hurtFlash: 0,
      animTime: Math.random() * 5,
    };
  }
  if (type === 'sentinel') {
    return {
      id: nextEntityId++,
      type: 'sentinel',
      name: 'Shielded Sentinel',
      x,
      y: 0,
      vx: 0,
      vy: 0,
      w: 44,
      h: 74,
      facing: -1,
      hp: Math.round(115 * scale),
      maxHp: Math.round(115 * scale),
      shards: 20,
      scoreVal: 260,
      hasShield: true,
      shieldActive: true,
      guardBrokenTimer: 0,
      poise: 62,
      maxPoise: 62,
      aiState: 'idle',
      aiTimer: 0.35 + Math.random() * 0.2,
      telegraphDuration: 0.54,
      attackType: 'halberd',
      attackHitDone: false,
      hurtFlash: 0,
      animTime: Math.random() * 5,
    };
  }
  if (type === 'archer') {
    return {
      id: nextEntityId++,
      type: 'archer',
      name: 'Cinder Archer',
      x,
      y: 0,
      vx: 0,
      vy: 0,
      w: 32,
      h: 64,
      facing: -1,
      hp: Math.round(54 * scale),
      maxHp: Math.round(54 * scale),
      shards: 15,
      scoreVal: 190,
      hasShield: false,
      guardBrokenTimer: 0,
      poise: 24,
      maxPoise: 24,
      aiState: 'idle',
      aiTimer: 0.45 + Math.random() * 0.3,
      telegraphDuration: 0.64,
      attackType: 'arrow',
      attackHitDone: false,
      hurtFlash: 0,
      animTime: Math.random() * 5,
    };
  }
  // Guardian Knight Boss
  return {
    id: nextEntityId++,
    type: 'boss',
    name: 'Iron Guardian Knight',
    x,
    y: 0,
    vx: 0,
    vy: 0,
    w: 66,
    h: 112,
    facing: -1,
    hp: 560,
    maxHp: 560,
    phase: 1,
    phaseShiftDone: false,
    shards: 100,
    scoreVal: 1500,
    hasShield: false,
    guardBrokenTimer: 0,
    poise: 115,
    maxPoise: 115,
    aiState: 'intro',
    aiTimer: 0.9,
    telegraphDuration: 0.66,
    attackType: 'slam',
    attackCycle: 0,
    attackHitDone: false,
    slamLanded: false,
    hurtFlash: 0,
    animTime: 0,
  };
}

export function createEngine(audio) {
  const sfx = audio || {};
  const play = (fn, ...args) => {
    try {
      if (typeof sfx[fn] === 'function') sfx[fn](...args);
    } catch {
      // ignore audio errors
    }
  };

  const state = {
    status: 'ready', // 'ready' | 'playing' | 'paused' | 'victory' | 'gameover'
    zoneIndex: 0,
    highestZoneReached: 1,
    cleared: false,

    score: 0,
    soulShards: 0,
    kills: 0,
    perfectDodges: 0,
    comboCount: 0,
    comboDecayTimer: 0,

    time: 0,
    runTime: 0,
    hitStopTimer: 0,
    slowMoTimer: 0,
    slowMoScale: 1,
    perfectFlashTimer: 0,
    shakeTime: 0,
    shakeIntensity: 0,
    bannerTimer: 0,
    bannerSub: '',
    bannerTitle: '',
    endDelayTimer: 0,
    pendingEndStatus: null,

    cameraX: 0,
    arenaLock: null, // { minX, maxX, waveIdx, isBoss }
    triggeredWaves: [],
    portalOpen: false,
    bossActive: false,

    player: createPlayer(),
    enemies: [],
    projectiles: [],
    slashes: [],
    hitBursts: [],
    particles: [],
    soulOrbs: [],
    floatingTexts: [],
    afterimages: [],
    shockwaves: [],
    ambientEmbers: [],
  };

  function seedAmbientEmbers() {
    state.ambientEmbers = [];
    for (let i = 0; i < 42; i++) {
      state.ambientEmbers.push({
        x: Math.random() * 1400,
        y: -Math.random() * 440,
        vx: (Math.random() - 0.35) * 16,
        vy: -14 - Math.random() * 24,
        r: 1.2 + Math.random() * 2.2,
        alpha: 0.35 + Math.random() * 0.65,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  function addShake(intensity, duration = 0.16) {
    if (intensity >= state.shakeIntensity || state.shakeTime <= 0) {
      state.shakeIntensity = intensity;
      state.shakeTime = Math.max(state.shakeTime, duration);
    }
  }

  function spawnFloatingText(x, y, text, color = '#fff5dc', size = 15, life = 1.05) {
    state.floatingTexts.push({
      x,
      y,
      vy: -44,
      text,
      color,
      size,
      life,
      maxLife: life,
    });
  }

  function spawnHitBurst(x, y, scale = 1, color = 'fire') {
    state.hitBursts.push({
      x,
      y,
      scale,
      color,
      life: 0.26,
      maxLife: 0.26,
      rot: Math.random() * Math.PI * 2,
    });
  }

  function spawnParticles(x, y, count, opts = {}) {
    const {
      kind = 'ember',
      speedMin = 60,
      speedMax = 240,
      angleMin = -Math.PI,
      angleMax = Math.PI,
      gravity = 420,
      sizeMin = 2.5,
      sizeMax = 6,
      lifeMin = 0.28,
      lifeMax = 0.65,
      color = '#ff9c30',
    } = opts;
    for (let i = 0; i < count; i++) {
      const ang = angleMin + Math.random() * (angleMax - angleMin);
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const life = lifeMin + Math.random() * (lifeMax - lifeMin);
      state.particles.push({
        kind,
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        gravity,
        size: sizeMin + Math.random() * (sizeMax - sizeMin),
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        color,
        life,
        maxLife: life,
      });
    }
  }

  function spawnAshShatter(x, y, isBoss = false) {
    // Signature Grimvalor dark ash shards + fiery incandescent core (from grimvalor_2.png)
    spawnHitBurst(x, y, isBoss ? 2.4 : 1.35, 'fire');
    const shardCount = isBoss ? 34 : 16;
    spawnParticles(x, y, shardCount, {
      kind: 'ashShard',
      speedMin: isBoss ? 140 : 110,
      speedMax: isBoss ? 460 : 320,
      gravity: 220,
      sizeMin: isBoss ? 9 : 6,
      sizeMax: isBoss ? 20 : 14,
      lifeMin: 0.36,
      lifeMax: 0.72,
      color: '#22100b',
    });
    spawnParticles(x, y, isBoss ? 44 : 18, {
      kind: 'ember',
      speedMin: 80,
      speedMax: isBoss ? 420 : 280,
      gravity: 160,
      sizeMin: 2.5,
      sizeMax: isBoss ? 7 : 5,
      lifeMin: 0.4,
      lifeMax: 0.85,
      color: '#ff9628',
    });
    state.shockwaves.push({
      x,
      y,
      r: 14,
      maxR: isBoss ? 210 : 86,
      color: '#ff9d3b',
      life: isBoss ? 0.48 : 0.28,
      maxLife: isBoss ? 0.48 : 0.28,
      lineWidth: isBoss ? 6 : 3,
    });
  }

  function spawnSoulOrb(x, y, shardsValue) {
    const count = shardsValue >= 50 ? 5 : 1;
    const each = Math.round(shardsValue / count);
    for (let i = 0; i < count; i++) {
      state.soulOrbs.push({
        x: x + (Math.random() - 0.5) * 26,
        y: y - 16 - Math.random() * 24,
        vx: (Math.random() - 0.5) * 140,
        vy: -130 - Math.random() * 90,
        value: each,
        age: 0,
        collected: false,
      });
    }
  }

  function triggerBanner(sub, title, duration = 2.4) {
    state.bannerSub = sub;
    state.bannerTitle = title;
    state.bannerTimer = duration;
  }

  function loadZone(zoneIdx, keepPlayerStats = false) {
    const z = ZONES[clamp(zoneIdx, 0, ZONES.length - 1)];
    state.zoneIndex = z.id;
    state.highestZoneReached = Math.max(state.highestZoneReached, z.id + 1);
    state.arenaLock = null;
    state.triggeredWaves = [];
    state.portalOpen = false;
    state.bossActive = false;
    state.enemies = [];
    state.projectiles = [];
    state.slashes = [];
    state.hitBursts = [];
    state.particles = [];
    state.soulOrbs = [];
    state.afterimages = [];
    state.shockwaves = [];

    const prev = state.player;
    const next = createPlayer();
    if (keepPlayerStats) {
      next.hp = Math.min(next.maxHp, prev.hp + 28);
      next.flasks = Math.min(next.maxFlasks, prev.flasks + 1);
      next.flaskCharge = prev.flaskCharge;
      next.energy = next.maxEnergy;
      next.empoweredTimer = 0;
    }
    state.player = next;
    state.cameraX = 0;
    triggerBanner(z.subtitle, z.name, 2.5);
  }

  function resetToReady() {
    state.status = 'ready';
    state.score = 0;
    state.soulShards = 0;
    state.kills = 0;
    state.perfectDodges = 0;
    state.comboCount = 0;
    state.comboDecayTimer = 0;
    state.runTime = 0;
    state.hitStopTimer = 0;
    state.slowMoTimer = 0;
    state.slowMoScale = 1;
    state.perfectFlashTimer = 0;
    state.shakeTime = 0;
    state.shakeIntensity = 0;
    state.endDelayTimer = 0;
    state.pendingEndStatus = null;
    state.cleared = false;
    state.highestZoneReached = 1;
    state.floatingTexts = [];
    seedAmbientEmbers();
    loadZone(0, false);
    state.bannerTimer = 0;
    // Place two distant patrolling silhouettes in ready backdrop for cinematic atmosphere
    state.enemies = [
      createEnemy('stalker', 680, 0),
      createEnemy('sentinel', 890, 0),
    ];
  }

  function startRun(startZoneIndex = 0) {
    const targetZoneIdx = clamp(Math.floor(Number(startZoneIndex) || 0), 0, ZONES.length - 1);
    state.score = 0;
    state.soulShards = 0;
    state.kills = 0;
    state.perfectDodges = 0;
    state.comboCount = 0;
    state.comboDecayTimer = 0;
    state.runTime = 0;
    state.hitStopTimer = 0;
    state.slowMoTimer = 0;
    state.slowMoScale = 1;
    state.perfectFlashTimer = 0;
    state.shakeTime = 0;
    state.shakeIntensity = 0;
    state.endDelayTimer = 0;
    state.pendingEndStatus = null;
    state.cleared = false;
    state.highestZoneReached = targetZoneIdx + 1;
    state.floatingTexts = [];
    seedAmbientEmbers();
    loadZone(targetZoneIdx, false);
    state.status = 'playing';
  }

  function setPaused(paused) {
    if (paused && state.status === 'playing') {
      state.status = 'paused';
    } else if (!paused && state.status === 'paused') {
      state.status = 'playing';
    }
  }

  function addCombo(points = 0) {
    state.comboCount += 1;
    state.comboDecayTimer = 3.2;
    const mult = 1 + Math.min(state.comboCount - 1, 10) * 0.1;
    if (points > 0) {
      state.score += Math.round(points * mult);
    }
  }

  function triggerPerfectDodge(sourceX, sourceY) {
    const p = state.player;
    if (p.dodgePerfected) return;
    p.dodgePerfected = true;
    p.energy = Math.min(p.maxEnergy, p.energy + 45);
    p.empoweredTimer = 3.6;
    state.perfectDodges += 1;
    state.slowMoTimer = 0.34;
    state.slowMoScale = 0.28;
    state.perfectFlashTimer = 0.44;
    addCombo(150);
    play('perfectDodge');
    spawnFloatingText(p.x, p.y - 96, 'PERFECT DODGE!', '#ffe17a', 17, 1.25);
    state.shockwaves.push({
      x: p.x,
      y: p.y - 36,
      r: 12,
      maxR: 135,
      color: '#ffe48c',
      life: 0.38,
      maxLife: 0.38,
      lineWidth: 4,
    });
    spawnParticles((p.x + sourceX) * 0.5, (p.y - 36 + sourceY) * 0.5, 16, {
      kind: 'ember',
      speedMin: 120,
      speedMax: 320,
      gravity: 60,
      sizeMin: 2.5,
      sizeMax: 5.5,
      color: '#fff1a6',
    });
  }

  function initiateAttack() {
    const p = state.player;
    if (p.state === 'dead' || p.state === 'hurt') return false;

    if (p.state === 'attack') {
      // Buffer next combo hit if past 35% of current slash
      if (p.actionTimer >= p.actionDuration * 0.32 && p.comboStep < 3) {
        p.attackBuffer = true;
      }
      return true;
    }
    if (p.state === 'heavy') {
      if (p.actionTimer >= p.actionDuration * 0.65) {
        p.attackBuffer = true;
      }
      return true;
    }
    if (p.state === 'dodge' && p.actionTimer < p.actionDuration * 0.55) {
      p.attackBuffer = true;
      return true;
    }

    const empowered = p.empoweredTimer > 0;
    const nextStep = empowered ? 3 : (p.comboWindow > 0 ? (p.comboStep % 3) + 1 : 1);
    p.state = 'attack';
    p.comboStep = nextStep;
    p.actionTimer = 0;
    p.actionDuration = empowered ? 0.34 : (nextStep === 1 ? 0.25 : nextStep === 2 ? 0.27 : 0.36);
    p.comboWindow = 0.58;
    p.attackBuffer = false;
    p.heavyBuffer = false;
    p.attackHitIds = [];
    p.attackTriggeredFx = false;
    p.attackWasEmpowered = empowered;
    if (empowered) {
      p.empoweredTimer = 0;
    }
    // Forward combat lunge
    p.vx = p.facing * (empowered ? 290 : nextStep === 3 ? 210 : 120);
    if (!p.grounded && p.vy > -120) {
      p.vy = -120; // crisp air hang on aerial slash
    }
    play('slash', nextStep, empowered);
    return true;
  }

  function initiateHeavy() {
    const p = state.player;
    if (p.state === 'dead' || p.state === 'hurt') return false;
    if (p.state === 'heavy') return false;
    if (p.state === 'attack' && p.actionTimer < p.actionDuration * 0.55) {
      p.heavyBuffer = true;
      return true;
    }
    if (p.energy < 16) {
      spawnFloatingText(p.x, p.y - 84, 'LOW ENERGY', '#ffb066', 12, 0.7);
      return false;
    }

    const empowered = p.empoweredTimer > 0;
    p.energy = Math.max(0, p.energy - Math.min(p.energy, HEAVY_COST));
    p.energyRegenDelay = 0.32;
    p.state = 'heavy';
    p.comboStep = 0;
    p.comboWindow = 0;
    p.actionTimer = 0;
    p.actionDuration = 0.46;
    p.attackBuffer = false;
    p.heavyBuffer = false;
    p.attackHitIds = [];
    p.attackTriggeredFx = false;
    p.attackWasEmpowered = empowered;
    if (empowered) p.empoweredTimer = 0;
    p.vx = p.facing * 170;
    play('heavyCleave');
    return true;
  }

  function initiateDodge(moveDir) {
    const p = state.player;
    if (p.state === 'dead' || p.dodgeCooldown > 0) return false;
    if (p.energy < 12) {
      spawnFloatingText(p.x, p.y - 84, 'LOW ENERGY', '#ffb066', 12, 0.7);
      return false;
    }

    p.energy = Math.max(0, p.energy - Math.min(p.energy, DODGE_COST));
    p.energyRegenDelay = 0.25;
    const dir = moveDir !== 0 ? Math.sign(moveDir) : p.facing;
    p.facing = dir;
    p.dodgeDir = dir;
    p.state = 'dodge';
    p.actionTimer = 0;
    p.actionDuration = DODGE_DURATION;
    p.iframeTimer = DODGE_IFRAMES;
    p.dodgeCooldown = 0.34;
    p.dodgePerfected = false;
    p.attackBuffer = false;
    p.heavyBuffer = false;
    p.vx = dir * DODGE_SPEED;
    if (!p.grounded) p.vy = Math.min(p.vy, 30);
    play('dodge');
    spawnParticles(p.x, p.y - 28, 8, {
      kind: 'smoke',
      speedMin: 40,
      speedMax: 120,
      gravity: -30,
      sizeMin: 5,
      sizeMax: 11,
      color: '#2b1812',
    });
    return true;
  }

  function initiateHeal() {
    const p = state.player;
    if (p.state === 'dead' || p.healCooldown > 0) return false;
    if (p.flasks <= 0) {
      spawnFloatingText(p.x, p.y - 84, 'NO FLASKS', '#ff8266', 12, 0.75);
      return false;
    }
    if (p.hp >= p.maxHp) {
      spawnFloatingText(p.x, p.y - 84, 'FULL HEALTH', '#ffd996', 12, 0.7);
      return false;
    }

    p.flasks -= 1;
    p.healCooldown = 0.6;
    p.healFlash = 0.55;
    const healAmt = Math.round(p.maxHp * 0.45);
    p.hp = Math.min(p.maxHp, p.hp + healAmt);
    play('flaskHeal');
    spawnFloatingText(p.x, p.y - 88, `+${healAmt} HP`, '#ff8866', 16, 1.0);
    spawnParticles(p.x, p.y - 34, 18, {
      kind: 'ember',
      speedMin: 40,
      speedMax: 145,
      angleMin: -Math.PI * 0.9,
      angleMax: -Math.PI * 0.1,
      gravity: -80,
      sizeMin: 2.5,
      sizeMax: 5.5,
      color: '#ff6e42',
    });
    return true;
  }

  function damagePlayer(amount, sourceX, knockback = 240) {
    const p = state.player;
    if (p.state === 'dead') return;
    if (p.iframeTimer > 0) {
      triggerPerfectDodge(sourceX, p.y - 36);
      return;
    }

    p.hp = Math.max(0, p.hp - amount);
    p.hurtFlash = 0.3;
    p.iframeTimer = 0.55;
    state.comboCount = 0;
    state.comboDecayTimer = 0;
    const pushDir = p.x >= sourceX ? 1 : -1;
    p.vx = pushDir * knockback;
    p.vy = -170;
    p.grounded = false;
    addShake(9, 0.2);
    spawnHitBurst(p.x, p.y - 38, 0.95, 'crimson');
    spawnFloatingText(p.x, p.y - 82, `-${amount}`, '#ff4d42', 16, 0.9);
    play('playerHurt');

    if (p.hp <= 0) {
      p.state = 'dead';
      p.actionTimer = 0;
      state.hitStopTimer = 0.08;
      spawnAshShatter(p.x, p.y - 34, false);
      state.pendingEndStatus = 'gameover';
      state.endDelayTimer = 1.1;
      play('defeat');
    } else {
      p.state = 'hurt';
      p.actionTimer = 0;
      p.actionDuration = 0.24;
    }
  }

  function damageEnemy(enemy, rawDmg, opts = {}) {
    const {
      isHeavy = false,
      isEmpowered = false,
      breaksShield = false,
      poiseDmg = 18,
      knockback = 180,
      attackerX = state.player.x,
    } = opts;
    if (enemy.aiState === 'dead') return;

    const fromFront = Math.sign(attackerX - enemy.x) === enemy.facing;
    const shielded = enemy.hasShield && enemy.shieldActive && enemy.guardBrokenTimer <= 0 && fromFront && enemy.aiState !== 'attack';

    if (shielded && !breaksShield && !isEmpowered) {
      // Blocked by Sentinel's iron tower shield!
      const chip = Math.max(3, Math.round(rawDmg * 0.16));
      enemy.hp = Math.max(1, enemy.hp - chip);
      enemy.vx = -enemy.facing * 75;
      state.player.vx = -state.player.facing * 140;
      play('shieldClang');
      addShake(4.5, 0.1);
      spawnHitBurst(enemy.x + enemy.facing * 20, enemy.y - enemy.h * 0.55, 0.72, 'spark');
      spawnParticles(enemy.x + enemy.facing * 20, enemy.y - enemy.h * 0.55, 10, {
        kind: 'spark',
        speedMin: 110,
        speedMax: 280,
        gravity: 340,
        sizeMin: 2,
        sizeMax: 4,
        color: '#ffe8a8',
      });
      spawnFloatingText(enemy.x, enemy.y - enemy.h - 14, 'GUARD! (USE HEAVY)', '#ffd480', 12, 0.95);
      return;
    }

    let dmg = rawDmg;
    let label = null;

    if (shielded && (breaksShield || isEmpowered)) {
      enemy.guardBrokenTimer = 2.0;
      enemy.aiState = 'stagger';
      enemy.aiTimer = 1.35;
      enemy.poise = enemy.maxPoise;
      dmg = Math.round(dmg * 1.25);
      label = 'GUARD BREAK!';
      play('guardBreak');
      addShake(10, 0.22);
      state.hitStopTimer = 0.055;
      spawnParticles(enemy.x, enemy.y - enemy.h * 0.55, 18, {
        kind: 'spark',
        speedMin: 120,
        speedMax: 340,
        gravity: 380,
        sizeMin: 3,
        sizeMax: 6,
        color: '#ffbe48',
      });
    } else {
      if (enemy.guardBrokenTimer > 0) {
        dmg = Math.round(dmg * 1.35);
      }
      if (isEmpowered) {
        label = 'COUNTER!';
      } else if (isHeavy) {
        label = 'CLEAVE!';
      }
      play('hit', isHeavy || isEmpowered);
    }

    enemy.hp = Math.max(0, enemy.hp - dmg);
    enemy.hurtFlash = 0.2;
    enemy.poise -= poiseDmg;
    const hitDir = enemy.x >= attackerX ? 1 : -1;
    enemy.vx = hitDir * (enemy.type === 'boss' ? knockback * 0.28 : knockback);

    addCombo(isEmpowered ? 45 : isHeavy ? 30 : 18);
    spawnHitBurst(enemy.x, enemy.y - enemy.h * 0.54, isEmpowered ? 1.45 : isHeavy ? 1.25 : 0.92, 'fire');
    spawnParticles(enemy.x, enemy.y - enemy.h * 0.54, isHeavy || isEmpowered ? 14 : 8, {
      kind: 'ember',
      speedMin: 90,
      speedMax: 290,
      gravity: 320,
      sizeMin: 2.5,
      sizeMax: 5.5,
      color: isEmpowered ? '#ffe278' : '#ff8c24',
    });

    if (label) {
      spawnFloatingText(enemy.x, enemy.y - enemy.h - 28, label, '#ffd66e', 14, 0.95);
    }
    spawnFloatingText(enemy.x + (Math.random() - 0.5) * 16, enemy.y - enemy.h - 8, `${dmg}`, isEmpowered ? '#fff099' : '#ffe6c4', isHeavy || isEmpowered ? 16 : 13, 0.72);
    addShake(isEmpowered ? 8.5 : isHeavy ? 7 : 3.8, isHeavy || isEmpowered ? 0.16 : 0.09);
    state.hitStopTimer = Math.max(state.hitStopTimer, isEmpowered ? 0.05 : isHeavy ? 0.042 : 0.022);

    // Boss phase 2 transition at 50% HP
    if (enemy.type === 'boss' && !enemy.phaseShiftDone && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.5) {
      enemy.phase = 2;
      enemy.phaseShiftDone = true;
      enemy.aiState = 'phaseShift';
      enemy.aiTimer = 0.95;
      enemy.vx = 0;
      enemy.poise = enemy.maxPoise;
      play('bossPhase2');
      addShake(14, 0.45);
      triggerBanner('PHASE II', 'EMBER AWAKENED', 2.0);
      state.shockwaves.push({
        x: enemy.x,
        y: enemy.y - 54,
        r: 20,
        maxR: 260,
        color: '#ff641c',
        life: 0.55,
        maxLife: 0.55,
        lineWidth: 6,
      });
      // Safe knockback pulse if slayer is hugging boss
      if (Math.abs(state.player.x - enemy.x) < 165) {
        const push = state.player.x >= enemy.x ? 1 : -1;
        state.player.vx = push * 360;
        state.player.vy = -180;
        state.player.grounded = false;
      }
      return;
    }

    if (enemy.hp <= 0) {
      enemy.aiState = 'dead';
      enemy.aiTimer = 0;
      state.kills += 1;
      state.score += enemy.scoreVal;
      play('enemyDeath');
      spawnAshShatter(enemy.x, enemy.y - enemy.h * 0.5, enemy.type === 'boss');
      spawnSoulOrb(enemy.x, enemy.y - enemy.h * 0.45, enemy.shards);
      if (enemy.type === 'boss') {
        state.slowMoTimer = 0.65;
        state.slowMoScale = 0.25;
        state.hitStopTimer = 0.07;
        addShake(16, 0.55);
        state.cleared = true;
        triggerBanner('CITADEL CONQUERED', 'GUARDIAN VANQUISHED', 2.8);
        state.pendingEndStatus = 'victory';
        state.endDelayTimer = 1.6;
        play('victory');
      }
      return;
    }

    // Poise break stagger
    if (enemy.poise <= 0 && enemy.aiState !== 'phaseShift') {
      enemy.poise = enemy.maxPoise;
      enemy.aiState = 'stagger';
      enemy.aiTimer = enemy.type === 'boss' ? 0.62 : 0.48;
      if (enemy.type === 'boss') {
        spawnFloatingText(enemy.x, enemy.y - enemy.h - 24, 'STAGGERED!', '#ffcf64', 15, 0.9);
      }
    }
  }

  function updatePlatformsCollision(entity, prevY, ignorePlatforms = false) {
    const zone = ZONES[state.zoneIndex];
    let landed = false;
    if (!ignorePlatforms && entity.vy >= 0 && zone && zone.platforms) {
      for (const plat of zone.platforms) {
        const withinX = entity.x + entity.w * 0.35 >= plat.x && entity.x - entity.w * 0.35 <= plat.x + plat.w;
        if (withinX && prevY <= plat.y + 4 && entity.y >= plat.y) {
          entity.y = plat.y;
          entity.vy = 0;
          landed = true;
          break;
        }
      }
    }
    if (!landed && entity.y >= 0) {
      entity.y = 0;
      entity.vy = 0;
      landed = true;
    }
    return landed;
  }

  function checkPlayerAttackHits() {
    const p = state.player;
    if (p.state !== 'attack' && p.state !== 'heavy') return;

    const isHeavy = p.state === 'heavy';
    const isEmpowered = p.attackWasEmpowered;
    const startT = isHeavy ? 0.15 : (p.comboStep === 3 ? 0.08 : 0.05);
    const endT = isHeavy ? 0.31 : (p.comboStep === 3 ? 0.23 : 0.17);

    if (p.actionTimer < startT || p.actionTimer > endT) return;

    if (!p.attackTriggeredFx) {
      p.attackTriggeredFx = true;
      const reach = isEmpowered ? 132 : isHeavy ? 124 : (p.comboStep === 3 ? 114 : p.comboStep === 2 ? 98 : 92);
      state.slashes.push({
        x: p.x + p.facing * 20,
        y: p.y - 38,
        facing: p.facing,
        step: isHeavy ? 4 : p.comboStep,
        radius: reach,
        empowered: isEmpowered,
        heavy: isHeavy,
        life: isHeavy || isEmpowered ? 0.26 : 0.19,
        maxLife: isHeavy || isEmpowered ? 0.26 : 0.19,
      });
      if (isHeavy) {
        addShake(5.5, 0.14);
        state.shockwaves.push({
          x: p.x + p.facing * 68,
          y: p.y - 10,
          r: 10,
          maxR: 92,
          color: '#ff962a',
          life: 0.26,
          maxLife: 0.26,
          lineWidth: 4,
        });
      }
    }

    const reach = isEmpowered ? 136 : isHeavy ? 128 : (p.comboStep === 3 ? 118 : p.comboStep === 2 ? 102 : 96);
    const hitMinX = p.facing > 0 ? p.x - 16 : p.x - reach;
    const hitMaxX = p.facing > 0 ? p.x + reach : p.x + 16;
    const hitTopY = p.y - 96;
    const hitBotY = p.y + 18;

    const baseDmg = isEmpowered
      ? (isHeavy ? 78 : 58)
      : isHeavy
        ? 48
        : (p.comboStep === 3 ? 38 : p.comboStep === 2 ? 26 : 22);

    for (const enemy of state.enemies) {
      if (enemy.aiState === 'dead') continue;
      if (p.attackHitIds.includes(enemy.id)) continue;

      const exMin = enemy.x - enemy.w * 0.55;
      const exMax = enemy.x + enemy.w * 0.55;
      const eyTop = enemy.y - enemy.h;
      const eyBot = enemy.y;

      if (exMax >= hitMinX && exMin <= hitMaxX && eyBot >= hitTopY && eyTop <= hitBotY) {
        p.attackHitIds.push(enemy.id);
        damageEnemy(enemy, baseDmg, {
          isHeavy,
          isEmpowered,
          breaksShield: isHeavy || isEmpowered,
          poiseDmg: isEmpowered ? 52 : isHeavy ? 46 : (p.comboStep === 3 ? 28 : 16),
          knockback: isEmpowered ? 290 : isHeavy ? 270 : (p.comboStep === 3 ? 250 : 120),
          attackerX: p.x,
        });
      }
    }

    // Allow cutting down incoming cinder arrows with a well-timed slash!
    for (const proj of state.projectiles) {
      if (proj.dead || proj.kind !== 'arrow') continue;
      if (proj.x >= hitMinX && proj.x <= hitMaxX && proj.y >= hitTopY && proj.y <= hitBotY) {
        proj.dead = true;
        state.score += 50;
        play('shieldClang');
        spawnParticles(proj.x, proj.y, 8, {
          kind: 'spark',
          speedMin: 80,
          speedMax: 220,
          color: '#ffe294',
        });
        spawnFloatingText(proj.x, proj.y - 18, 'DEFLECT!', '#ffe48c', 12, 0.7);
      }
    }
  }

  function updatePlayer(dt, input) {
    const p = state.player;
    p.animTime += dt;
    if (p.hurtFlash > 0) p.hurtFlash = Math.max(0, p.hurtFlash - dt);
    if (p.healFlash > 0) p.healFlash = Math.max(0, p.healFlash - dt);
    if (p.healCooldown > 0) p.healCooldown = Math.max(0, p.healCooldown - dt);
    if (p.dodgeCooldown > 0) p.dodgeCooldown = Math.max(0, p.dodgeCooldown - dt);
    if (p.iframeTimer > 0) p.iframeTimer = Math.max(0, p.iframeTimer - dt);
    if (p.empoweredTimer > 0) p.empoweredTimer = Math.max(0, p.empoweredTimer - dt);
    if (p.comboWindow > 0) p.comboWindow = Math.max(0, p.comboWindow - dt);
    if (p.coyoteTimer > 0) p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    if (p.jumpBuffer > 0) p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
    if (p.dropTimer > 0) p.dropTimer = Math.max(0, p.dropTimer - dt);

    if (p.energyRegenDelay > 0) {
      p.energyRegenDelay = Math.max(0, p.energyRegenDelay - dt);
    } else if (p.state !== 'dead') {
      p.energy = Math.min(p.maxEnergy, p.energy + 30 * dt);
    }

    if (p.state === 'dead') {
      p.vx *= Math.pow(0.08, dt);
      p.vy += GRAVITY * dt;
      const prevY = p.y;
      p.y += p.vy * dt;
      updatePlatformsCollision(p, prevY);
      updateCape(p, dt);
      return;
    }

    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);

    // Queue inputs
    if (input.jumpPressed) p.jumpBuffer = 0.13;
    if (input.healPressed) initiateHeal();
    if (input.downPressed) {
      if (p.grounded && p.y < -4) {
        p.dropTimer = 0.24;
        p.grounded = false;
        p.coyoteTimer = 0;
        p.y += 6;
        p.vy = Math.max(p.vy, 160);
        p.state = 'jump';
      } else if (!p.grounded) {
        p.vy = Math.max(p.vy, 520);
      } else {
        initiateDodge(moveDir);
      }
    }
    if (input.dodgePressed) initiateDodge(moveDir);
    if (input.heavyPressed) initiateHeavy();
    if (input.attackPressed) initiateAttack();

    // Update current action state
    if (p.state === 'dodge') {
      p.actionTimer += dt;
      p.vx = p.dodgeDir * DODGE_SPEED * (1 - p.actionTimer / (p.actionDuration * 1.45));
      // Leave smoky dark shadow afterimage
      if (Math.floor(p.actionTimer * 40) !== Math.floor((p.actionTimer - dt) * 40)) {
        state.afterimages.push({
          x: p.x,
          y: p.y,
          facing: p.facing,
          empowered: p.dodgePerfected,
          life: 0.22,
          maxLife: 0.22,
        });
      }
      if (p.actionTimer >= p.actionDuration) {
        p.state = p.grounded ? 'idle' : 'jump';
        if (p.attackBuffer) {
          p.attackBuffer = false;
          initiateAttack();
        }
      }
    } else if (p.state === 'attack' || p.state === 'heavy') {
      p.actionTimer += dt;
      p.vx *= Math.pow(0.008, dt);
      checkPlayerAttackHits();
      if (p.actionTimer >= p.actionDuration) {
        p.state = p.grounded ? 'idle' : 'jump';
        if (p.heavyBuffer) {
          p.heavyBuffer = false;
          initiateHeavy();
        } else if (p.attackBuffer) {
          p.attackBuffer = false;
          initiateAttack();
        }
      }
    } else if (p.state === 'hurt') {
      p.actionTimer += dt;
      p.vx *= Math.pow(0.06, dt);
      if (p.actionTimer >= p.actionDuration) {
        p.state = p.grounded ? 'idle' : 'jump';
      }
    } else {
      // Free movement (idle / run / jump)
      if (moveDir !== 0) {
        p.facing = moveDir;
        const targetVx = moveDir * MOVE_SPEED;
        p.vx += (targetVx - p.vx) * Math.min(1, dt * 16);
      } else {
        p.vx *= Math.pow(0.0008, dt);
        if (Math.abs(p.vx) < 4) p.vx = 0;
      }

      // Jump (ground + coyote OR double jump)
      if (p.jumpBuffer > 0) {
        if (p.grounded || p.coyoteTimer > 0) {
          p.vy = JUMP_VY;
          p.grounded = false;
          p.coyoteTimer = 0;
          p.jumpBuffer = 0;
          p.state = 'jump';
          play('jump');
          spawnParticles(p.x, p.y, 6, {
            kind: 'smoke',
            speedMin: 30,
            speedMax: 95,
            angleMin: -Math.PI * 0.9,
            angleMax: -Math.PI * 0.1,
            gravity: 60,
            sizeMin: 3,
            sizeMax: 6,
            color: '#6e4e38',
          });
        } else if (p.airJumpsLeft > 0) {
          p.airJumpsLeft -= 1;
          p.vy = JUMP_VY * 0.88;
          p.jumpBuffer = 0;
          p.state = 'jump';
          play('jump');
          spawnParticles(p.x, p.y - 6, 9, {
            kind: 'ember',
            speedMin: 40,
            speedMax: 130,
            gravity: 40,
            sizeMin: 2,
            sizeMax: 4.5,
            color: '#ffaa44',
          });
        }
      }

      if (p.grounded) {
        p.state = Math.abs(p.vx) > 22 ? 'run' : 'idle';
      } else {
        p.state = 'jump';
      }
    }

    // Physics integration
    const prevY = p.y;
    const wasGrounded = p.grounded;
    p.x += p.vx * dt;
    const fastFall = !p.grounded && input.down && p.vy > -180 ? GRAVITY * 1.15 : 0;
    p.vy = Math.min(1150, p.vy + (GRAVITY + fastFall) * dt);
    p.y += p.vy * dt;

    const landed = updatePlatformsCollision(p, prevY, p.dropTimer > 0);
    p.grounded = landed;
    if (landed) {
      p.coyoteTimer = 0.11;
      p.airJumpsLeft = 1;
      if (!wasGrounded) {
        play('land');
      }
    }

    // Bounds clamping (zone or locked combat arena)
    const zone = ZONES[state.zoneIndex];
    const minBound = state.arenaLock ? state.arenaLock.minX : 54;
    const maxBound = state.arenaLock ? state.arenaLock.maxX : zone.length - 54;
    p.x = clamp(p.x, minBound, maxBound);

    updateCape(p, dt);
  }

  function updateCape(p, dt) {
    const pts = p.capePoints;
    const anchorX = p.x - p.facing * 8;
    const anchorY = p.y - 52;
    pts[0].x = anchorX;
    pts[0].y = anchorY;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const cur = pts[i];
      const wave = Math.sin(state.time * 7.5 - i * 0.9) * (3 + Math.abs(p.vx) * 0.012);
      const targetX = prev.x - p.facing * (7.5 + Math.min(7, Math.abs(p.vx) * 0.018));
      const targetY = prev.y + 7.2 + wave * 0.25 - Math.min(5, Math.max(-5, p.vy * 0.01));
      const follow = Math.min(1, dt * (20 - i * 1.4));
      cur.x += (targetX - cur.x) * follow;
      cur.y += (targetY - cur.y) * follow;
    }
  }

  function updateWaveTriggers() {
    const zone = ZONES[state.zoneIndex];
    const p = state.player;

    // Check if active locked arena has been cleared
    if (state.arenaLock) {
      const alive = state.enemies.some((e) => e.aiState !== 'dead');
      if (!alive) {
        state.arenaLock = null;
        state.bossActive = false;
        if (state.triggeredWaves.length >= zone.waves.length) {
          if (state.zoneIndex < ZONES.length - 1) {
            state.portalOpen = true;
            play('zoneClear');
            spawnFloatingText(p.x, p.y - 96, 'GATE UNSEALED ▶', '#ffd97d', 16, 1.8);
          }
        } else {
          play('zoneClear');
          spawnFloatingText(p.x, p.y - 92, 'ADVANCE ▶', '#ffd97d', 15, 1.3);
        }
      }
      return;
    }

    // Trigger next wave when slayer advances past triggerX
    for (let i = 0; i < zone.waves.length; i++) {
      if (state.triggeredWaves.includes(i)) continue;
      const wave = zone.waves[i];
      if (p.x >= wave.triggerX) {
        state.triggeredWaves.push(i);
        state.arenaLock = {
          minX: wave.minX,
          maxX: wave.maxX,
          waveIdx: i,
          isBoss: Boolean(wave.isBoss),
        };
        for (const sp of wave.spawns) {
          const enemy = createEnemy(sp.type, sp.x, state.zoneIndex);
          state.enemies.push(enemy);
          spawnParticles(sp.x, -36, 14, {
            kind: 'smoke',
            speedMin: 40,
            speedMax: 160,
            gravity: -40,
            sizeMin: 5,
            sizeMax: 13,
            color: '#2a120a',
          });
        }
        if (wave.isBoss) {
          state.bossActive = true;
          play('bossPhase2');
          addShake(11, 0.38);
          triggerBanner('CITADEL BOSS', 'IRON GUARDIAN KNIGHT', 2.4);
        }
        break;
      }
    }

    // Check zone portal transition
    if (state.portalOpen && state.zoneIndex < ZONES.length - 1 && p.x >= zone.portalX - 36) {
      state.score += 300;
      play('zoneClear');
      loadZone(state.zoneIndex + 1, true);
    }
  }

  function updateEnemies(dt) {
    const p = state.player;
    const zone = ZONES[state.zoneIndex];
    const minBound = state.arenaLock ? state.arenaLock.minX : 54;
    const maxBound = state.arenaLock ? state.arenaLock.maxX : zone.length - 54;

    for (const e of state.enemies) {
      if (e.aiState === 'dead') continue;
      e.animTime += dt;
      if (e.hurtFlash > 0) e.hurtFlash = Math.max(0, e.hurtFlash - dt);
      if (e.guardBrokenTimer > 0) e.guardBrokenTimer = Math.max(0, e.guardBrokenTimer - dt);

      const dx = p.x - e.x;
      const dist = Math.abs(dx);
      const dirToPlayer = dx >= 0 ? 1 : -1;

      if (e.aiState === 'stagger' || e.aiState === 'intro' || e.aiState === 'phaseShift') {
        e.aiTimer -= dt;
        e.vx *= Math.pow(0.02, dt);
        if (e.aiTimer <= 0) {
          e.aiState = 'chase';
          e.aiTimer = 0.25;
        }
      } else if (e.type === 'boss') {
        updateBossAI(e, dt, dx, dist, dirToPlayer);
      } else if (e.type === 'stalker') {
        updateStalkerAI(e, dt, dx, dist, dirToPlayer);
      } else if (e.type === 'sentinel') {
        updateSentinelAI(e, dt, dx, dist, dirToPlayer);
      } else if (e.type === 'archer') {
        updateArcherAI(e, dt, dx, dist, dirToPlayer);
      }

      // Check Perfect Dodge window when player is dodging through a telegraphing/attacking enemy!
      if (p.iframeTimer > 0 && !p.dodgePerfected) {
        const isDangerTelegraph = e.aiState === 'telegraph' && e.aiTimer <= e.telegraphDuration * 0.45 && e.type !== 'archer';
        const isDangerStrike = e.aiState === 'attack';
        const dangerRange = e.type === 'boss' ? 148 : e.type === 'sentinel' ? 112 : 96;
        if ((isDangerTelegraph || isDangerStrike) && dist <= dangerRange && Math.abs(p.y - e.y) < 92) {
          triggerPerfectDodge(e.x, e.y - e.h * 0.5);
        }
      }

      // Physics
      const prevY = e.y;
      e.x += e.vx * dt;
      e.vy += GRAVITY * dt;
      e.y += e.vy * dt;
      updatePlatformsCollision(e, prevY);
      e.x = clamp(e.x, minBound, maxBound);
    }

    // Prune dead enemies
    if (state.enemies.some((e) => e.aiState === 'dead')) {
      state.enemies = state.enemies.filter((e) => e.aiState !== 'dead');
    }
  }

  function updateStalkerAI(e, dt, dx, dist, dirToPlayer) {
    const p = state.player;
    if (e.aiState === 'idle' || e.aiState === 'chase') {
      e.facing = dirToPlayer;
      if (dist > 82) {
        e.vx += (dirToPlayer * 205 - e.vx) * Math.min(1, dt * 8);
      } else {
        e.vx *= Math.pow(0.02, dt);
        e.aiState = 'telegraph';
        e.telegraphDuration = 0.44;
        e.aiTimer = e.telegraphDuration;
        e.attackHitDone = false;
        play('enemyTelegraph');
      }
    } else if (e.aiState === 'telegraph') {
      e.facing = dirToPlayer;
      e.vx *= Math.pow(0.02, dt);
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        e.aiState = 'attack';
        e.aiTimer = 0.24;
        e.vx = e.facing * 360;
        play('slash', 1, false);
      }
    } else if (e.aiState === 'attack') {
      e.aiTimer -= dt;
      e.vx *= Math.pow(0.08, dt);
      if (!e.attackHitDone && e.aiTimer < 0.19 && e.aiTimer > 0.04) {
        if (Math.abs(p.x - (e.x + e.facing * 32)) < 56 && Math.abs(p.y - e.y) < 58) {
          e.attackHitDone = true;
          damagePlayer(14, e.x, 220);
        }
      }
      if (e.aiTimer <= 0) {
        e.aiState = 'recover';
        e.aiTimer = 0.52;
      }
    } else if (e.aiState === 'recover') {
      e.vx *= Math.pow(0.04, dt);
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        e.aiState = 'chase';
      }
    }
  }

  function updateSentinelAI(e, dt, dx, dist, dirToPlayer) {
    const p = state.player;
    if (e.aiState === 'idle' || e.aiState === 'chase') {
      e.facing = dirToPlayer;
      if (dist > 98) {
        e.vx += (dirToPlayer * 125 - e.vx) * Math.min(1, dt * 6);
      } else {
        e.vx *= Math.pow(0.02, dt);
        e.aiState = 'telegraph';
        e.telegraphDuration = 0.56;
        e.aiTimer = e.telegraphDuration;
        e.attackHitDone = false;
        play('enemyTelegraph');
      }
    } else if (e.aiState === 'telegraph') {
      e.vx *= Math.pow(0.02, dt);
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        e.aiState = 'attack';
        e.aiTimer = 0.3;
        e.vx = e.facing * 240;
        play('heavyCleave');
      }
    } else if (e.aiState === 'attack') {
      e.aiTimer -= dt;
      e.vx *= Math.pow(0.05, dt);
      if (!e.attackHitDone && e.aiTimer < 0.24 && e.aiTimer > 0.06) {
        if (Math.abs(p.x - (e.x + e.facing * 42)) < 68 && Math.abs(p.y - e.y) < 68) {
          e.attackHitDone = true;
          damagePlayer(22, e.x, 290);
        }
      }
      if (e.aiTimer <= 0) {
        e.aiState = 'recover';
        e.aiTimer = 0.72;
      }
    } else if (e.aiState === 'recover') {
      e.vx *= Math.pow(0.04, dt);
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        e.aiState = 'chase';
      }
    }
  }

  function updateArcherAI(e, dt, dx, dist, dirToPlayer) {
    if (e.aiState === 'idle' || e.aiState === 'chase') {
      e.facing = dirToPlayer;
      e.aiTimer -= dt;
      if (dist < 175) {
        // Backstep away from slayer
        e.vx += (-dirToPlayer * 140 - e.vx) * Math.min(1, dt * 6);
      } else if (dist > 440) {
        e.vx += (dirToPlayer * 145 - e.vx) * Math.min(1, dt * 6);
      } else {
        e.vx *= Math.pow(0.04, dt);
      }

      if (e.aiTimer <= 0 && dist < 520) {
        e.aiState = 'telegraph';
        e.telegraphDuration = 0.68;
        e.aiTimer = e.telegraphDuration;
        play('enemyTelegraph');
      }
    } else if (e.aiState === 'telegraph') {
      e.facing = dirToPlayer;
      e.vx *= Math.pow(0.02, dt);
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        e.aiState = 'attack';
        e.aiTimer = 0.22;
        state.projectiles.push({
          kind: 'arrow',
          x: e.x + e.facing * 24,
          y: e.y - 42,
          vx: e.facing * 465,
          vy: 0,
          dmg: 16,
          r: 10,
          life: 2.2,
          dead: false,
        });
        play('slash', 2, false);
        spawnParticles(e.x + e.facing * 24, e.y - 42, 6, {
          kind: 'ember',
          speedMin: 40,
          speedMax: 120,
          color: '#ffaa32',
        });
      }
    } else if (e.aiState === 'attack') {
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        e.aiState = 'recover';
        e.aiTimer = 0.95;
      }
    } else if (e.aiState === 'recover') {
      e.vx *= Math.pow(0.05, dt);
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        e.aiState = 'chase';
        e.aiTimer = 0.45;
      }
    }
  }

  function updateBossAI(e, dt, dx, dist, dirToPlayer) {
    const p = state.player;
    const isP2 = e.phase === 2;

    if (e.aiState === 'idle' || e.aiState === 'chase') {
      e.facing = dirToPlayer;
      e.aiTimer -= dt;
      const moveSpeed = isP2 ? 185 : 145;
      if (dist > 135) {
        e.vx += (dirToPlayer * moveSpeed - e.vx) * Math.min(1, dt * 6);
      } else {
        e.vx *= Math.pow(0.04, dt);
      }

      if (e.aiTimer <= 0) {
        // Rotate thoughtfully among boss signature moves
        e.attackCycle = (e.attackCycle + 1) % (isP2 ? 4 : 3);
        if (isP2 && e.attackCycle === 3) {
          e.attackType = 'emberWave';
          e.telegraphDuration = 0.62;
        } else if (dist > 250 || e.attackCycle === 1) {
          e.attackType = 'thrust';
          e.telegraphDuration = isP2 ? 0.5 : 0.58;
        } else {
          e.attackType = 'slam';
          e.telegraphDuration = isP2 ? 0.6 : 0.68;
        }
        e.aiState = 'telegraph';
        e.aiTimer = e.telegraphDuration;
        e.attackHitDone = false;
        e.slamLanded = false;
        play('enemyTelegraph');
      }
    } else if (e.aiState === 'telegraph') {
      e.vx *= Math.pow(0.02, dt);
      if (e.aiTimer > e.telegraphDuration * 0.3) {
        e.facing = dirToPlayer;
      }
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        e.aiState = 'attack';
        if (e.attackType === 'slam') {
          e.aiTimer = 0.48;
          e.vy = -420;
          e.vx = e.facing * clamp(dist * 0.9, 120, 310);
          play('jump');
        } else if (e.attackType === 'thrust') {
          e.aiTimer = 0.38;
          e.vx = e.facing * (isP2 ? 790 : 690);
          play('heavyCleave');
        } else {
          e.aiTimer = 0.44;
          e.vx = -e.facing * 90;
          play('bossEmberWave');
          const speeds = isP2 ? [360, 490, 620] : [420, 540];
          speeds.forEach((spd, idx) => {
            state.projectiles.push({
              kind: 'emberWave',
              x: e.x + e.facing * 44,
              y: -26 - idx * 28,
              vx: e.facing * spd,
              vy: 0,
              dmg: 22,
              r: 22,
              life: 2.1,
              dead: false,
            });
          });
        }
      }
    } else if (e.aiState === 'attack') {
      e.aiTimer -= dt;
      if (e.attackType === 'slam') {
        if (!e.slamLanded && e.y >= -4 && e.vy >= 0 && e.aiTimer < 0.38) {
          e.slamLanded = true;
          e.vx = 0;
          play('bossSlam');
          addShake(14, 0.34);
          spawnHitBurst(e.x + e.facing * 42, -16, 1.8, 'fire');
          spawnParticles(e.x + e.facing * 42, -8, 22, {
            kind: 'ember',
            speedMin: 120,
            speedMax: 380,
            angleMin: -Math.PI,
            angleMax: 0,
            gravity: 540,
            color: '#ff8a24',
          });
          state.shockwaves.push({
            x: e.x + e.facing * 36,
            y: -6,
            r: 18,
            maxR: 190,
            color: '#ff7a20',
            life: 0.42,
            maxLife: 0.42,
            lineWidth: 5,
          });
          // Direct slam hitbox
          if (!e.attackHitDone && Math.abs(p.x - (e.x + e.facing * 38)) < 105 && p.y > -74) {
            e.attackHitDone = true;
            damagePlayer(28, e.x, 340);
          }
          // Ground fiery shockwave projectile(s)
          const dirs = isP2 ? [e.facing, -e.facing] : [e.facing];
          for (const dir of dirs) {
            state.projectiles.push({
              kind: 'shockwave',
              x: e.x + dir * 48,
              y: -18,
              vx: dir * (isP2 ? 430 : 370),
              vy: 0,
              dmg: 22,
              r: 24,
              life: 1.85,
              dead: false,
            });
          }
        }
      } else if (e.attackType === 'thrust') {
        e.vx *= Math.pow(0.18, dt);
        if (Math.random() < 0.65) {
          spawnParticles(e.x - e.facing * 20, e.y - 46, 2, {
            kind: 'ember',
            speedMin: 40,
            speedMax: 120,
            color: '#ff6620',
          });
        }
        if (!e.attackHitDone && e.aiTimer > 0.06) {
          if (Math.abs(p.x - (e.x + e.facing * 44)) < 76 && Math.abs(p.y - e.y) < 76) {
            e.attackHitDone = true;
            damagePlayer(25, e.x, 330);
          }
        }
      } else {
        e.vx *= Math.pow(0.04, dt);
      }

      if (e.aiTimer <= 0 && (e.attackType !== 'slam' || e.y >= -2)) {
        e.aiState = 'recover';
        e.aiTimer = isP2 ? 0.56 : 0.78;
      }
    } else if (e.aiState === 'recover') {
      e.vx *= Math.pow(0.04, dt);
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        e.aiState = 'chase';
        e.aiTimer = isP2 ? 0.42 : 0.62;
      }
    }
  }

  function updateProjectiles(dt) {
    const p = state.player;
    const px = p.x;
    const py = p.y - p.h * 0.5;

    for (const proj of state.projectiles) {
      if (proj.dead) continue;
      proj.life -= dt;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      if (proj.life <= 0) {
        proj.dead = true;
        continue;
      }

      if (Math.random() < 0.55) {
        spawnParticles(proj.x, proj.y, 1, {
          kind: 'ember',
          speedMin: 15,
          speedMax: 60,
          gravity: -20,
          sizeMin: 2,
          sizeMax: 4,
          lifeMin: 0.16,
          lifeMax: 0.32,
          color: proj.kind === 'shockwave' ? '#ff7018' : '#ffb842',
        });
      }

      const dx = Math.abs(proj.x - px);
      const dy = Math.abs(proj.y - py);
      const hitX = proj.r + p.w * 0.45;
      const hitY = proj.kind === 'shockwave' ? 32 : (proj.r + p.h * 0.42);

      // Perfect dodge detection slightly wider than hurtbox while i-framed!
      if (p.iframeTimer > 0 && !p.dodgePerfected && dx < hitX + 20 && dy < hitY + 18) {
        triggerPerfectDodge(proj.x, proj.y);
        continue;
      }

      if (dx < hitX && dy < hitY) {
        proj.dead = true;
        damagePlayer(proj.dmg, proj.x, 240);
      }
    }

    if (state.projectiles.some((pr) => pr.dead)) {
      state.projectiles = state.projectiles.filter((pr) => !pr.dead);
    }
  }

  function updateSoulOrbs(dt) {
    const p = state.player;
    for (const orb of state.soulOrbs) {
      if (orb.collected) continue;
      orb.age += dt;
      if (orb.age < 0.28) {
        orb.x += orb.vx * dt;
        orb.y += orb.vy * dt;
        orb.vy += 420 * dt;
        if (orb.y > -14) {
          orb.y = -14;
          orb.vy *= -0.35;
        }
      } else {
        const tx = p.x;
        const ty = p.y - 38;
        const dx = tx - orb.x;
        const dy = ty - orb.y;
        const dist = Math.hypot(dx, dy) || 1;
        const pull = 360 + orb.age * 460;
        orb.x += (dx / dist) * pull * dt;
        orb.y += (dy / dist) * pull * dt;
        if (dist < 28) {
          orb.collected = true;
          state.soulShards += orb.value;
          state.score += orb.value * 10;
          play('soulPickup');
          spawnFloatingText(p.x, p.y - 78, `+${orb.value} Soul Shards`, '#fff5df', 14, 1.1);

          // Refill healing flask from harvested Soul Shards
          if (p.flasks < p.maxFlasks) {
            p.flaskCharge += orb.value;
            while (p.flaskCharge >= FLASK_REFILL_SHARDS && p.flasks < p.maxFlasks) {
              p.flaskCharge -= FLASK_REFILL_SHARDS;
              p.flasks += 1;
              play('flaskHeal');
              spawnFloatingText(p.x, p.y - 102, 'FLASK REFILLED!', '#ff9b70', 14, 1.25);
            }
            if (p.flasks >= p.maxFlasks) p.flaskCharge = 0;
          }
        }
      }
    }
    if (state.soulOrbs.some((o) => o.collected)) {
      state.soulOrbs = state.soulOrbs.filter((o) => !o.collected);
    }
  }

  function updateEffects(dt) {
    for (const sl of state.slashes) sl.life -= dt;
    state.slashes = state.slashes.filter((sl) => sl.life > 0);

    for (const hb of state.hitBursts) hb.life -= dt;
    state.hitBursts = state.hitBursts.filter((hb) => hb.life > 0);

    for (const ai of state.afterimages) ai.life -= dt;
    state.afterimages = state.afterimages.filter((ai) => ai.life > 0);

    for (const sw of state.shockwaves) {
      sw.life -= dt;
      const t = 1 - Math.max(0, sw.life / sw.maxLife);
      sw.r = 12 + (sw.maxR - 12) * (1 - Math.pow(1 - t, 3));
    }
    state.shockwaves = state.shockwaves.filter((sw) => sw.life > 0);

    for (const pt of state.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.gravity * dt;
      pt.rot += pt.vrot * dt;
      if (pt.y > 0 && pt.kind !== 'smoke') {
        pt.y = 0;
        pt.vy *= -0.35;
        pt.vx *= 0.65;
      }
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);

    for (const ft of state.floatingTexts) {
      ft.life -= dt;
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.3, dt);
    }
    state.floatingTexts = state.floatingTexts.filter((ft) => ft.life > 0);

    for (const em of state.ambientEmbers) {
      em.x += (em.vx + Math.sin(state.time * 1.6 + em.phase) * 9) * dt;
      em.y += em.vy * dt;
      if (em.y < -480) {
        em.y = 10;
        em.x = Math.random() * 1400;
      }
      if (em.x < -40) em.x += 1440;
      if (em.x > 1440) em.x -= 1440;
    }
  }

  function updateCamera(dt, viewWidth = 1000) {
    const zone = ZONES[state.zoneIndex];
    const p = state.player;
    const lookAhead = p.facing * 85;
    let targetX = p.x + lookAhead - viewWidth * 0.44;
    if (state.arenaLock) {
      const arenaSpan = state.arenaLock.maxX - state.arenaLock.minX;
      if (viewWidth >= arenaSpan) {
        targetX = state.arenaLock.minX + arenaSpan * 0.5 - viewWidth * 0.5;
      } else {
        targetX = clamp(targetX, state.arenaLock.minX - 40, state.arenaLock.maxX - viewWidth + 40);
      }
    } else {
      targetX = clamp(targetX, 0, Math.max(0, zone.length - viewWidth));
    }
    state.cameraX += (targetX - state.cameraX) * Math.min(1, dt * 7.5);
  }

  function tickAmbient(rawDt, viewWidth = 1000) {
    const dt = clamp(rawDt, 0.001, 0.05);
    state.time += dt;
    const p = state.player;
    p.animTime += dt;
    updateCape(p, dt);

    // Subtle idle pacing of background silhouettes on title screen
    for (const e of state.enemies) {
      e.animTime += dt;
      e.x += Math.sin(state.time * 0.7 + e.id) * 18 * dt;
      e.facing = Math.cos(state.time * 0.7 + e.id) >= 0 ? 1 : -1;
    }
    updateEffects(dt);
    updateCamera(dt, viewWidth);
  }

  function step(rawDt, input = {}, viewWidth = 1000) {
    const clampedDt = clamp(rawDt, 0.001, 0.05);

    if (state.status === 'ready') {
      tickAmbient(clampedDt, viewWidth);
      return;
    }
    if (state.status !== 'playing') {
      state.time += clampedDt;
      updateEffects(clampedDt * 0.45);
      return;
    }

    state.time += clampedDt;
    if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - clampedDt);
    if (state.shakeTime > 0) state.shakeTime = Math.max(0, state.shakeTime - clampedDt);
    if (state.perfectFlashTimer > 0) state.perfectFlashTimer = Math.max(0, state.perfectFlashTimer - clampedDt);

    if (state.pendingEndStatus) {
      state.endDelayTimer -= clampedDt;
      if (state.endDelayTimer <= 0) {
        state.status = state.pendingEndStatus;
        state.pendingEndStatus = null;
        return;
      }
    }

    if (state.hitStopTimer > 0) {
      state.hitStopTimer = Math.max(0, state.hitStopTimer - clampedDt);
      return;
    }

    let timeScale = 1;
    if (state.slowMoTimer > 0) {
      state.slowMoTimer = Math.max(0, state.slowMoTimer - clampedDt);
      timeScale = state.slowMoScale;
    }

    const dt = clampedDt * timeScale;
    state.runTime += dt;

    if (state.comboDecayTimer > 0) {
      state.comboDecayTimer -= dt;
      if (state.comboDecayTimer <= 0) state.comboCount = 0;
    }

    updatePlayer(dt, input);
    updateWaveTriggers();
    updateEnemies(dt);
    updateProjectiles(dt);
    updateSoulOrbs(dt);
    updateEffects(dt);
    updateCamera(clampedDt, viewWidth);
  }

  function getBoss() {
    return state.enemies.find((e) => e.type === 'boss') || null;
  }

  function getProgress() {
    const zone = ZONES[state.zoneIndex];
    const boss = getBoss();
    const zoneFrac = clamp(state.player.x / Math.max(1, zone.portalX), 0, 1);
    const overall = state.cleared
      ? 100
      : Math.round(((state.zoneIndex + zoneFrac) / ZONES.length) * 100);
    return {
      zone: state.zoneIndex + 1,
      stage: state.zoneIndex + 1,
      totalZones: ZONES.length,
      zoneName: zone.name,
      percent: overall,
      score: state.score,
      soulShards: state.soulShards,
      kills: state.kills,
      perfectDodges: state.perfectDodges,
      bossActive: Boolean(boss),
      bossHpRatio: boss ? boss.hp / boss.maxHp : 0,
      cleared: state.cleared,
      status: state.status,
    };
  }

  resetToReady();

  return {
    state,
    ZONES,
    resetToReady,
    startRun,
    setPaused,
    step,
    tickAmbient,
    getBoss,
    getProgress,
  };
}
