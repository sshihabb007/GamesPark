// Cannoli Fury 2 — Core Simulation Engine
// Physics, 360° Aiming, 3-Weapon Arsenal, Multi-Tier Catwalks, Explosive Barrels,
// Comic Gangster Enemies & 3 Handcrafted Warehouse Stages + Capo Armored Boss Wave.

export const FIXED_DT = 1 / 60;
export const LOGICAL_H = 540;
export const GROUND_Y = 472;
const GRAVITY = 1380;

export const WEAPONS = [
  {
    id: 'tommy',
    name: 'TOMMY GUN',
    short: 'TOMMY',
    magSize: 16,
    fireCooldown: 0.105,
    reloadTime: 0.82,
    damage: 20,
    speed: 1140,
    spread: 0.048,
    pellets: 1,
    recoil: 22,
    shake: 2.2,
  },
  {
    id: 'shotgun',
    name: 'PUMP SHOTGUN',
    short: 'SHOTGUN',
    magSize: 6,
    fireCooldown: 0.56,
    reloadTime: 1.02,
    damage: 22,
    speed: 980,
    spread: 0.28,
    pellets: 6,
    recoil: 135,
    shake: 7.5,
  },
  {
    id: 'grenade',
    name: 'DYNAMITE',
    short: 'TNT',
    magSize: 6,
    fireCooldown: 0.45,
    reloadTime: 0,
    damage: 145,
    speed: 580,
    spread: 0,
    pellets: 1,
    recoil: 35,
    shake: 4.0,
  },
];

export const STAGE_DEFS = [
  {
    id: 'pier-19',
    number: 1,
    name: 'Pier 19 Warehouse',
    subtitle: 'MULTI-TIER DOCKSIDE STORAGE',
    worldWidth: 2680,
    skyTop: '#0b2530',
    skyMid: '#185463',
    skyLow: '#2b7d85',
    wallTint: '#1f232c',
    hasBoss: false,
  },
  {
    id: 'midtown-foundry',
    number: 2,
    name: 'Midtown Foundry',
    subtitle: 'HIGH RAFTERS & BARREL LINE',
    worldWidth: 2880,
    skyTop: '#0d2233',
    skyMid: '#1f4f66',
    skyLow: '#36757d',
    wallTint: '#252129',
    hasBoss: false,
  },
  {
    id: 'ironclad-vault',
    number: 3,
    name: 'Don Ironclad Vault',
    subtitle: 'CAPO ARMORED BOSS SHOWDOWN',
    worldWidth: 1720,
    skyTop: '#091d29',
    skyMid: '#164b5c',
    skyLow: '#266d78',
    wallTint: '#1d1e26',
    hasBoss: true,
  },
];

function createRng(seed) {
  let s = (Number(seed) || 1944) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function buildStageGeometry(stageIndex, rng) {
  const def = STAGE_DEFS[clamp(stageIndex, 0, STAGE_DEFS.length - 1)];
  const W = def.worldWidth;
  const catwalks = [];
  const crates = [];
  const hangingBarrels = [];
  const lamps = [];
  const windows = [];
  const barrels = [];
  const enemySpawns = [];
  const pickups = [];

  // Tall mullioned factory windows across warehouse back wall
  for (let wx = 70; wx < W - 180; wx += 310) {
    windows.push({
      x: wx,
      y: 44,
      w: 210,
      h: 276,
      cols: 3,
      rows: 4,
      broken: rng() > 0.65,
    });
  }

  // Swinging yellow Edison hanging lamps along the rafters
  for (let lx = 215; lx < W - 120; lx += 340) {
    lamps.push({
      x: lx,
      cordLen: 56 + Math.floor(rng() * 34),
      phase: rng() * Math.PI * 2,
      amp: 0.045 + rng() * 0.035,
      flickerSeed: rng() * 100,
    });
  }

  if (stageIndex === 0) {
    // Stage 1 — Pier 19 Warehouse: Immediate vivid cover action right around x=180..780!
    catwalks.push(
      { x: 90, y: 342, w: 540, lashed: true },
      { x: 590, y: 218, w: 410, lashed: true },
      { x: 760, y: 342, w: 460, lashed: true },
      { x: 1140, y: 218, w: 430, lashed: true },
      { x: 1350, y: 342, w: 520, lashed: true },
      { x: 1780, y: 218, w: 420, lashed: true },
      { x: 1980, y: 342, w: 560, lashed: true }
    );

    crates.push(
      { x: 130, y: GROUND_Y - 58, w: 66, h: 58, label: 'CANNOLI' },
      { x: 356, y: GROUND_Y - 54, w: 62, h: 54, label: '1944' },
      { x: 418, y: GROUND_Y - 46, w: 52, h: 46, label: 'IMPORT' },
      { x: 890, y: GROUND_Y - 62, w: 68, h: 62, label: 'PIER 19' },
      { x: 1520, y: GROUND_Y - 56, w: 64, h: 56, label: 'CANNOLI' },
      { x: 2140, y: GROUND_Y - 60, w: 68, h: 60, label: 'DOCKS' },
      { x: 2212, y: GROUND_Y - 46, w: 52, h: 46, label: 'TNT' }
    );

    hangingBarrels.push(
      { x: 448, y: 128, ropeLen: 128, phase: 0.4 },
      { x: 1090, y: 116, ropeLen: 116, phase: 1.9 },
      { x: 1710, y: 124, ropeLen: 124, phase: 3.1 },
      { x: 2330, y: 120, ropeLen: 120, phase: 4.5 }
    );

    // Explosive red oil barrels (first one 290px ahead of hero on mid catwalk!)
    barrels.push(
      { x: 505, y: 342 },
      { x: 615, y: GROUND_Y },
      { x: 970, y: 342 },
      { x: 1030, y: 342 },
      { x: 1470, y: 342 },
      { x: 1620, y: GROUND_Y },
      { x: 2120, y: 342 },
      { x: 2350, y: GROUND_Y }
    );

    // Immediate opening pack (visible on start!) + staged warehouse crew
    enemySpawns.push(
      { type: 'bat', x: 565, y: 342, triggerX: 0 },
      { type: 'brute', x: 545, y: GROUND_Y, triggerX: 0 },
      { type: 'gunner', x: 715, y: 218, triggerX: 0 },
      { type: 'bat', x: 790, y: GROUND_Y, triggerX: 0 },

      { type: 'bat', x: 1020, y: 342, triggerX: 520 },
      { type: 'gunner', x: 1220, y: 218, triggerX: 620 },
      { type: 'brute', x: 1180, y: GROUND_Y, triggerX: 650 },

      { type: 'bat', x: 1520, y: 342, triggerX: 1050 },
      { type: 'gunner', x: 1660, y: 342, triggerX: 1150 },
      { type: 'chainsaw', x: 1720, y: GROUND_Y, triggerX: 1220 },

      { type: 'gunner', x: 1960, y: 218, triggerX: 1550 },
      { type: 'bat', x: 2180, y: 342, triggerX: 1680 },
      { type: 'brute', x: 2320, y: GROUND_Y, triggerX: 1760 },
      { type: 'gunner', x: 2460, y: 342, triggerX: 1840 }
    );

    pickups.push(
      { kind: 'cannoli', x: 840, y: 218 - 18 },
      { kind: 'grenade', x: 1380, y: 218 - 18 },
      { kind: 'cannoli', x: 1910, y: 218 - 18 }
    );
  } else if (stageIndex === 1) {
    // Stage 2 — Midtown Foundry: Taller multi-tier combat & barrel chain traps
    catwalks.push(
      { x: 80, y: 342, w: 500, lashed: true },
      { x: 460, y: 218, w: 460, lashed: true },
      { x: 740, y: 342, w: 520, lashed: true },
      { x: 1090, y: 218, w: 500, lashed: true },
      { x: 1420, y: 342, w: 560, lashed: true },
      { x: 1840, y: 218, w: 480, lashed: true },
      { x: 2120, y: 342, w: 620, lashed: true }
    );

    crates.push(
      { x: 160, y: GROUND_Y - 58, w: 64, h: 58, label: 'FOUNDRY' },
      { x: 640, y: GROUND_Y - 64, w: 70, h: 64, label: 'STEEL' },
      { x: 1240, y: GROUND_Y - 58, w: 66, h: 58, label: 'CANNOLI' },
      { x: 1860, y: GROUND_Y - 62, w: 68, h: 62, label: '1944' },
      { x: 2430, y: GROUND_Y - 58, w: 64, h: 58, label: 'TNT' }
    );

    hangingBarrels.push(
      { x: 390, y: 122, ropeLen: 122, phase: 0.7 },
      { x: 980, y: 118, ropeLen: 118, phase: 2.3 },
      { x: 1660, y: 126, ropeLen: 126, phase: 3.6 },
      { x: 2380, y: 120, ropeLen: 120, phase: 5.1 }
    );

    barrels.push(
      { x: 490, y: 342 },
      { x: 546, y: 342 },
      { x: 720, y: GROUND_Y },
      { x: 1020, y: 342 },
      { x: 1280, y: 218 },
      { x: 1580, y: 342 },
      { x: 1640, y: 342 },
      { x: 2040, y: GROUND_Y },
      { x: 2320, y: 342 },
      { x: 2540, y: GROUND_Y }
    );

    enemySpawns.push(
      { type: 'bat', x: 540, y: 342, triggerX: 0 },
      { type: 'chainsaw', x: 600, y: GROUND_Y, triggerX: 0 },
      { type: 'gunner', x: 690, y: 218, triggerX: 0 },

      { type: 'bat', x: 960, y: 342, triggerX: 420 },
      { type: 'gunner', x: 1140, y: 342, triggerX: 540 },
      { type: 'brute', x: 1230, y: GROUND_Y, triggerX: 600 },
      { type: 'gunner', x: 1360, y: 218, triggerX: 760 },

      { type: 'chainsaw', x: 1620, y: 342, triggerX: 1050 },
      { type: 'bat', x: 1710, y: GROUND_Y, triggerX: 1120 },
      { type: 'gunner', x: 1940, y: 218, triggerX: 1320 },
      { type: 'brute', x: 2010, y: GROUND_Y, triggerX: 1420 },

      { type: 'chainsaw', x: 2320, y: 342, triggerX: 1740 },
      { type: 'gunner', x: 2490, y: 342, triggerX: 1850 },
      { type: 'gunner', x: 2240, y: 218, triggerX: 1850 },
      { type: 'brute', x: 2620, y: GROUND_Y, triggerX: 1950 }
    );

    pickups.push(
      { kind: 'grenade', x: 640, y: 218 - 18 },
      { kind: 'cannoli', x: 1330, y: 218 - 18 },
      { kind: 'cannoli', x: 2040, y: 218 - 18 },
      { kind: 'grenade', x: 2480, y: 342 - 18 }
    );
  } else {
    // Stage 3 — Don Ironclad's Penthouse Vault (Vanguard + Capo Armored Boss Wave!)
    catwalks.push(
      { x: 90, y: 342, w: 460, lashed: true },
      { x: 620, y: 342, w: 480, lashed: true },
      { x: 1170, y: 342, w: 460, lashed: true },
      { x: 300, y: 218, w: 420, lashed: true },
      { x: 980, y: 218, w: 440, lashed: true }
    );

    crates.push(
      { x: 140, y: GROUND_Y - 58, w: 66, h: 58, label: 'VAULT' },
      { x: 830, y: GROUND_Y - 54, w: 64, h: 54, label: 'CANNOLI' },
      { x: 1510, y: GROUND_Y - 58, w: 66, h: 58, label: 'CAPO' }
    );

    hangingBarrels.push(
      { x: 520, y: 122, ropeLen: 122, phase: 0.9 },
      { x: 1190, y: 122, ropeLen: 122, phase: 2.7 }
    );

    barrels.push(
      { x: 495, y: 342 },
      { x: 760, y: GROUND_Y },
      { x: 1020, y: 342 },
      { x: 1280, y: GROUND_Y }
    );

    enemySpawns.push(
      { type: 'bat', x: 540, y: 342, triggerX: 0 },
      { type: 'gunner', x: 740, y: 342, triggerX: 0 },
      { type: 'chainsaw', x: 880, y: GROUND_Y, triggerX: 0 },
      { type: 'gunner', x: 1160, y: 218, triggerX: 200 }
    );

    pickups.push(
      { kind: 'cannoli', x: 480, y: 218 - 18 },
      { kind: 'grenade', x: 1160, y: 218 - 18 }
    );
  }

  return {
    def,
    catwalks,
    crates,
    hangingBarrels,
    lamps,
    windows,
    barrels: barrels.map((b, idx) => ({
      id: idx + 1,
      x: b.x,
      y: b.y,
      w: 36,
      h: 48,
      hp: 40,
      maxHp: 40,
      burning: false,
      fuseTimer: 0,
      exploded: false,
      flashTimer: 0,
    })),
    enemySpawns: enemySpawns.map((sp, idx) => ({ ...sp, id: idx + 1, spawned: false })),
    pickups: pickups.map((pk, idx) => ({
      id: idx + 1,
      kind: pk.kind,
      x: pk.x,
      y: pk.y,
      vy: 0,
      bob: rng() * Math.PI * 2,
      collected: false,
    })),
  };
}

function makeEnemy(type, x, y, nextId) {
  if (type === 'boss') {
    return {
      id: nextId,
      type: 'boss',
      name: 'CAPO DON IRONCLAD',
      x,
      y,
      vx: 0,
      vy: 0,
      w: 64,
      h: 88,
      hp: 780,
      maxHp: 780,
      facing: -1,
      onGround: false,
      attackCd: 1.1,
      burstLeft: 0,
      burstGap: 0,
      grenadeCd: 3.4,
      stompCd: 5.5,
      hitFlash: 0,
      anim: 0,
      scoreVal: 2500,
      speed: 112,
      meleeDmg: 28,
      state: 'advance',
      windup: 0,
      aimAngle: Math.PI,
    };
  }
  if (type === 'chainsaw') {
    return {
      id: nextId,
      type: 'chainsaw',
      x,
      y,
      vx: 0,
      vy: 0,
      w: 44,
      h: 64,
      hp: 135,
      maxHp: 135,
      facing: -1,
      onGround: false,
      attackCd: 0.7,
      hitFlash: 0,
      anim: 0,
      scoreVal: 320,
      speed: 148,
      meleeDmg: 22,
      state: 'patrol',
      windup: 0,
      aimAngle: Math.PI,
    };
  }
  if (type === 'brute') {
    return {
      id: nextId,
      type: 'brute',
      x,
      y,
      vx: 0,
      vy: 0,
      w: 42,
      h: 62,
      hp: 115,
      maxHp: 115,
      facing: -1,
      onGround: false,
      attackCd: 0.8,
      hitFlash: 0,
      anim: 0,
      scoreVal: 240,
      speed: 118,
      meleeDmg: 18,
      state: 'patrol',
      windup: 0,
      aimAngle: Math.PI,
    };
  }
  if (type === 'gunner') {
    return {
      id: nextId,
      type: 'gunner',
      x,
      y,
      vx: 0,
      vy: 0,
      w: 34,
      h: 56,
      hp: 75,
      maxHp: 75,
      facing: -1,
      onGround: false,
      attackCd: 1.0,
      burstLeft: 0,
      burstGap: 0,
      hitFlash: 0,
      anim: 0,
      scoreVal: 220,
      speed: 96,
      meleeDmg: 12,
      state: 'aim',
      windup: 0,
      aimAngle: Math.PI,
    };
  }
  // Default: Bat Thug (white tank-top, newsboy cap, wooden baseball bat)
  return {
    id: nextId,
    type: 'bat',
    x,
    y,
    vx: 0,
    vy: 0,
    w: 34,
    h: 56,
    hp: 65,
    maxHp: 65,
    facing: -1,
    onGround: false,
    attackCd: 0.65,
    hitFlash: 0,
    anim: 0,
    scoreVal: 150,
    speed: 155,
    meleeDmg: 14,
    state: 'chase',
    windup: 0,
    aimAngle: Math.PI,
  };
}

export function createGameState({ seed = 1944, stageIndex = 0 } = {}) {
  const rng = createRng(seed + stageIndex * 97);
  const stage = buildStageGeometry(stageIndex, rng);

  const S = {
    seed,
    rng,
    stageIndex: clamp(stageIndex, 0, STAGE_DEFS.length - 1),
    stage,
    status: 'playing', // 'playing' | 'stage_clear' | 'victory' | 'game_over'
    elapsedSec: 0,
    score: 0,
    kills: 0,
    combo: 0,
    comboTimer: 0,
    nextEntityId: 100,
    stageTransitionTimer: 0,
    bossSpawned: false,
    bossDefeated: false,
    bossReinforceTimer: 7.5,
    hitStopTimer: 0,
    shakeMag: 0,
    shakeX: 0,
    shakeY: 0,
    cameraX: 0,
    viewWidth: 960,
    aimMode: 'auto',
    mouseScreenX: 600,
    mouseScreenY: 300,
    mouseActive: false,

    player: {
      x: 216,
      y: 342,
      vx: 0,
      vy: 0,
      w: 34,
      h: 58,
      hp: 100,
      maxHp: 100,
      facing: 1,
      aimAngle: 0.04,
      onGround: true,
      onCatwalk: true,
      crouching: false,
      coyoteTimer: 0.1,
      jumpBuffer: 0,
      dropTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      invulnTimer: 0,
      hitFlash: 0,
      weaponIndex: 0, // 0 tommy, 1 shotgun, 2 grenade
      ammo: [16, 6, 6],
      maxGrenades: 9,
      fireTimer: 0,
      grenadeCd: 0,
      reloadTimer: 0,
      reloadDuration: 0,
      muzzleFlash: 0,
      muzzleWeapon: 'tommy',
      recoilOffset: 0,
      runCycle: 0,
      prevJump: false,
      prevDown: false,
      prevGrenade: false,
      prevWeapon: false,
      prevDash: false,
      dashTrail: [],
    },

    enemies: [],
    bullets: [],
    enemyBullets: [],
    grenades: [],
    shells: [],
    debris: [],
    particles: [],
    explosions: [],
    popups: [],
    rainDrops: Array.from({ length: 44 }, () => ({
      x: rng() * 1400,
      y: rng() * LOGICAL_H,
      len: 14 + rng() * 14,
      speed: 440 + rng() * 180,
    })),
    dustMotes: Array.from({ length: 34 }, () => ({
      x: rng() * 1400,
      y: 60 + rng() * 380,
      r: 1.2 + rng() * 2.1,
      phase: rng() * Math.PI * 2,
    })),
  };

  // Spawn initial wave immediately so frame 1 is alive with mob thugs!
  spawnTriggeredEnemies(S);
  return S;
}

export function advanceToStage(S, nextStageIndex) {
  const carryScore = S.score;
  const carryKills = S.kills;
  const carryGrenades = clamp(Math.max(4, S.player.ammo[2] + 3), 4, S.player.maxGrenades);
  const carryHp = clamp(Math.max(75, S.player.hp + 35), 75, 100);
  const fresh = createGameState({ seed: S.seed + nextStageIndex * 53, stageIndex: nextStageIndex });
  fresh.score = carryScore;
  fresh.kills = carryKills;
  fresh.player.ammo[2] = carryGrenades;
  fresh.player.hp = carryHp;
  fresh.viewWidth = S.viewWidth;
  Object.assign(S, fresh);
}

function spawnTriggeredEnemies(S) {
  const px = S.player.x;
  for (const sp of S.stage.enemySpawns) {
    if (!sp.spawned && px >= sp.triggerX) {
      sp.spawned = true;
      S.enemies.push(makeEnemy(sp.type, sp.x, sp.y, S.nextEntityId++));
    }
  }
}

function addShake(S, amount) {
  S.shakeMag = Math.min(18, Math.max(S.shakeMag, amount));
}

function addPopup(S, x, y, text, color = '#ffd43b', scale = 1) {
  S.popups.push({
    x,
    y,
    vy: -56,
    text,
    color,
    scale,
    life: 0.78,
    maxLife: 0.78,
  });
}

function spawnHitSparks(S, x, y, count = 8, isBlood = true) {
  for (let i = 0; i < count; i++) {
    const ang = S.rng() * Math.PI * 2;
    const spd = 90 + S.rng() * 260;
    S.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 65,
      size: isBlood ? 3 + S.rng() * 4.5 : 2.5 + S.rng() * 3.5,
      color: isBlood
        ? (i % 3 === 0 ? '#fff2a6' : i % 2 === 0 ? '#e02430' : '#9c101a')
        : (i % 2 === 0 ? '#fff6bd' : '#ff9f24'),
      life: 0.24 + S.rng() * 0.26,
      maxLife: 0.5,
      gravity: isBlood ? 780 : 320,
      kind: isBlood ? 'splat' : 'spark',
    });
  }
}

function spawnShellCasing(S, x, y, facing, isShotgun) {
  const dir = -facing;
  S.shells.push({
    x,
    y,
    vx: dir * (70 + S.rng() * 110) + (S.rng() - 0.5) * 40,
    vy: -(160 + S.rng() * 110),
    rot: S.rng() * Math.PI * 2,
    vrot: (S.rng() > 0.5 ? 1 : -1) * (10 + S.rng() * 14),
    isShotgun,
    bounces: 0,
    life: 3.4,
  });
  if (S.shells.length > 56) S.shells.shift();
}

function spawnFlyingDebris(S, x, y, enemyType, impulseX) {
  const dir = impulseX >= 0 ? 1 : -1;
  // Flying gangster hat / cap
  S.debris.push({
    kind: enemyType === 'gunner' || enemyType === 'boss' ? 'fedora' : 'cap',
    x,
    y: y - 48,
    vx: dir * (130 + S.rng() * 120),
    vy: -(240 + S.rng() * 120),
    rot: 0,
    vrot: dir * (9 + S.rng() * 7),
    life: 2.2,
  });
  // Flying weapon (baseball bat / wrench / tommy)
  S.debris.push({
    kind: enemyType === 'bat' ? 'bat' : enemyType === 'gunner' ? 'gun' : 'wrench',
    x,
    y: y - 28,
    vx: dir * (160 + S.rng() * 140),
    vy: -(280 + S.rng() * 140),
    rot: 0,
    vrot: dir * (12 + S.rng() * 8),
    life: 2.4,
  });
  if (S.debris.length > 28) S.debris.splice(0, 2);
}

function triggerExplosion(S, x, y, radius, damage, events, label = 'KA-BOOM!') {
  events.push({ kind: 'explosion' });
  addShake(S, 14);
  S.hitStopTimer = Math.max(S.hitStopTimer, 0.042);

  S.explosions.push({
    x,
    y,
    radius,
    life: 0.42,
    maxLife: 0.42,
  });
  addPopup(S, x, y - 46, label, '#ffae2b', 1.35);

  // Comic fireballs & dark smoke plumes
  for (let i = 0; i < 28; i++) {
    const ang = S.rng() * Math.PI * 2;
    const spd = 80 + S.rng() * 340;
    const isSmoke = i % 4 === 0;
    S.particles.push({
      x: x + (S.rng() - 0.5) * 24,
      y: y + (S.rng() - 0.5) * 24,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 90,
      size: isSmoke ? 9 + S.rng() * 10 : 5 + S.rng() * 9,
      color: isSmoke ? '#262930' : (i % 3 === 0 ? '#fff5a8' : i % 2 === 0 ? '#ff8b1f' : '#e02935'),
      life: isSmoke ? 0.65 + S.rng() * 0.35 : 0.3 + S.rng() * 0.28,
      maxLife: 0.9,
      gravity: isSmoke ? -90 : 520,
      kind: isSmoke ? 'smoke' : 'fire',
    });
  }

  // Damage enemies within blast radius
  for (const e of S.enemies) {
    if (e.hp <= 0) continue;
    const ex = e.x;
    const ey = e.y - e.h * 0.5;
    const dist = Math.hypot(ex - x, ey - y);
    if (dist <= radius + e.w * 0.45) {
      const falloff = 1 - clamp(dist / (radius + 40), 0, 0.6);
      const dmg = Math.round(damage * falloff);
      const knockDir = ex >= x ? 1 : -1;
      damageEnemy(S, e, dmg, knockDir * 360, -280, events, true);
    }
  }

  // Chain-detonate nearby red oil barrels with snappy stagger!
  for (const b of S.stage.barrels) {
    if (b.exploded) continue;
    const dist = Math.hypot(b.x - x, (b.y - b.h * 0.5) - y);
    if (dist <= radius + 34 && dist > 4) {
      b.burning = true;
      b.fuseTimer = b.fuseTimer > 0 ? Math.min(b.fuseTimer, 0.11) : 0.11;
      b.hp = Math.min(b.hp, 1);
    }
  }

  // Light self-damage if player is point-blank and not dashing
  const p = S.player;
  const pDist = Math.hypot(p.x - x, (p.y - p.h * 0.5) - y);
  if (pDist < radius * 0.52 && p.invulnTimer <= 0 && p.dashTimer <= 0) {
    damagePlayer(S, 14, p.x >= x ? 200 : -200, events);
  }
}

function damageEnemy(S, e, dmg, knockVx, knockVy, events, isExplosive = false) {
  if (e.hp <= 0) return;
  e.hp -= dmg;
  e.hitFlash = 0.12;
  const resist = e.type === 'boss' ? 0.14 : e.type === 'brute' || e.type === 'chainsaw' ? 0.45 : 1;
  e.vx += knockVx * resist;
  if (knockVy < 0 && e.type !== 'boss') {
    e.vy = Math.min(e.vy, knockVy * resist);
    e.onGround = false;
  }
  spawnHitSparks(S, e.x, e.y - e.h * 0.55, isExplosive ? 11 : 6, true);

  if (e.hp <= 0) {
    events.push({ kind: 'enemy_ko' });
    S.kills += 1;
    S.combo = Math.min(12, S.combo + 1);
    S.comboTimer = 3.2;
    const pts = Math.round(e.scoreVal * (1 + (S.combo - 1) * 0.15));
    S.score += pts;
    spawnHitSparks(S, e.x, e.y - e.h * 0.5, 14, true);
    spawnFlyingDebris(S, e.x, e.y, e.type, knockVx || (e.x >= S.player.x ? 1 : -1));
    const words = ['POW!', 'BLAM!', 'CRACK!', 'WHAM!', 'SPLAT!'];
    const word = e.type === 'boss' ? 'CAPO DOWN!' : words[S.kills % words.length];
    addPopup(S, e.x, e.y - e.h - 10, `${word} +${pts}`, e.type === 'boss' ? '#ffda47' : '#fff08a', e.type === 'boss' ? 1.5 : 1.05);

    if (e.type === 'boss') {
      S.bossDefeated = true;
      triggerExplosion(S, e.x, e.y - 44, 190, 0, events, 'DON IRONCLAD K.O.!');
      S.status = 'victory';
      events.push({ kind: 'stage_clear' });
      events.push({ kind: 'campaign_won' });
    } else if (S.rng() < 0.28) {
      // Chance to drop Cannoli health pastry or Grenade crate
      const needHp = S.player.hp < 68;
      S.stage.pickups.push({
        id: S.nextEntityId++,
        kind: needHp || S.rng() < 0.55 ? 'cannoli' : 'grenade',
        x: e.x,
        y: e.y - 22,
        vy: -170,
        bob: 0,
        collected: false,
      });
    }
  } else {
    events.push({ kind: 'hit' });
  }
}

function damagePlayer(S, dmg, knockVx, events) {
  const p = S.player;
  if (p.invulnTimer > 0 || p.dashTimer > 0 || S.status !== 'playing') return;
  p.hp = Math.max(0, p.hp - dmg);
  p.invulnTimer = 0.72;
  p.hitFlash = 0.18;
  p.vx = knockVx;
  p.vy = -170;
  S.combo = 0;
  S.comboTimer = 0;
  addShake(S, 7.5);
  spawnHitSparks(S, p.x, p.y - p.h * 0.55, 8, true);
  events.push({ kind: 'player_hit' });
  addPopup(S, p.x, p.y - p.h - 14, `-${dmg}`, '#ff5c6c', 0.95);

  if (p.hp <= 0) {
    S.status = 'game_over';
    events.push({ kind: 'game_over' });
  }
}

function resolvePlatformLanding(entity, prevY, catwalks, crates, ignoreOneWay) {
  let landed = false;
  let onCatwalk = false;

  // Solid warehouse floor
  if (entity.y >= GROUND_Y) {
    entity.y = GROUND_Y;
    entity.vy = 0;
    landed = true;
    onCatwalk = false;
  }

  // One-way steel I-beam catwalks & jump-on crates
  if (!ignoreOneWay && entity.vy >= 0) {
    const halfW = entity.w * 0.38;
    for (const cw of catwalks) {
      if (entity.x + halfW >= cw.x && entity.x - halfW <= cw.x + cw.w) {
        if (prevY <= cw.y + 8 && entity.y >= cw.y) {
          entity.y = cw.y;
          entity.vy = 0;
          landed = true;
          onCatwalk = true;
          break;
        }
      }
    }
    if (!landed) {
      for (const cr of crates) {
        if (entity.x + halfW >= cr.x && entity.x - halfW <= cr.x + cr.w) {
          if (prevY <= cr.y + 8 && entity.y >= cr.y) {
            entity.y = cr.y;
            entity.vy = 0;
            landed = true;
            onCatwalk = true;
            break;
          }
        }
      }
    }
  }

  entity.onGround = landed;
  if ('onCatwalk' in entity) entity.onCatwalk = onCatwalk;
}

function updateAutoAim(S, inp) {
  const p = S.player;
  const shoulderX = p.x;
  const shoulderY = p.y - 36;

  if (S.aimMode === 'mouse' && S.mouseActive) {
    const worldX = S.cameraX + S.mouseScreenX;
    const worldY = S.mouseScreenY;
    p.aimAngle = Math.atan2(worldY - shoulderY, worldX - shoulderX);
    p.facing = Math.cos(p.aimAngle) >= 0 ? 1 : -1;
    return;
  }

  // Smart auto-aim: nearest alive enemy or tactical barrel within range
  let bestTarget = null;
  let bestScore = Infinity;

  for (const e of S.enemies) {
    if (e.hp <= 0) continue;
    const tx = e.x;
    const ty = e.y - e.h * 0.56;
    const dx = tx - shoulderX;
    const dy = ty - shoulderY;
    const dist = Math.hypot(dx, dy);
    if (dist > 720) continue;
    const inFront = (dx >= 0 && p.facing > 0) || (dx <= 0 && p.facing < 0);
    const score = dist * (inFront ? 0.65 : 1.15);
    if (score < bestScore) {
      bestScore = score;
      bestTarget = { x: tx, y: ty };
    }
  }

  // Also consider an unexploded red oil barrel if an enemy is right next to it
  for (const b of S.stage.barrels) {
    if (b.exploded) continue;
    const bx = b.x;
    const by = b.y - b.h * 0.55;
    const dist = Math.hypot(bx - shoulderX, by - shoulderY);
    if (dist > 560) continue;
    const nearThug = S.enemies.some((e) => e.hp > 0 && Math.hypot(e.x - bx, (e.y - 28) - by) < 130);
    if (nearThug && dist * 0.72 < bestScore) {
      bestScore = dist * 0.72;
      bestTarget = { x: bx, y: by };
    }
  }

  if (bestTarget) {
    const desired = Math.atan2(bestTarget.y - shoulderY, bestTarget.x - shoulderX);
    p.aimAngle = desired;
    p.facing = Math.cos(desired) >= 0 ? 1 : -1;
  } else {
    // Fallback to facing direction + optional vertical aim keys
    let dirX = p.facing;
    let dirY = 0;
    if (inp.aimUp) dirY = -0.65;
    else if (inp.aimDown) dirY = 0.55;
    p.aimAngle = Math.atan2(dirY, dirX);
  }
}

function throwGrenade(S, events) {
  const p = S.player;
  if (p.ammo[2] <= 0 || p.grenadeCd > 0) return false;
  p.ammo[2] -= 1;
  p.grenadeCd = 0.45;
  const shoulderX = p.x + Math.cos(p.aimAngle) * 20;
  const shoulderY = p.y - 38 + Math.sin(p.aimAngle) * 14;
  const speed = 560;
  S.grenades.push({
    x: shoulderX,
    y: shoulderY,
    vx: Math.cos(p.aimAngle) * speed + p.vx * 0.25,
    vy: Math.sin(p.aimAngle) * speed - 185,
    rot: 0,
    vrot: p.facing * 12,
    fuse: 1.12,
    bounces: 0,
    fromBoss: false,
  });
  events.push({ kind: 'grenade_throw' });
  return true;
}

function fireCurrentWeapon(S, events) {
  const p = S.player;
  const wpn = WEAPONS[p.weaponIndex];

  if (wpn.id === 'grenade') {
    if (throwGrenade(S, events)) {
      p.fireTimer = wpn.fireCooldown;
    }
    return;
  }

  if (p.fireTimer > 0 || p.reloadTimer > 0) return;

  if (p.ammo[p.weaponIndex] <= 0) {
    startReload(S, events);
    return;
  }

  p.ammo[p.weaponIndex] -= 1;
  p.fireTimer = wpn.fireCooldown;
  p.muzzleFlash = wpn.id === 'shotgun' ? 0.11 : 0.065;
  p.muzzleWeapon = wpn.id;
  p.recoilOffset = wpn.id === 'shotgun' ? 11 : 5;
  p.vx -= Math.cos(p.aimAngle) * wpn.recoil;
  addShake(S, wpn.shake);

  const shoulderX = p.x;
  const shoulderY = p.y - 36;
  const barrelLen = wpn.id === 'shotgun' ? 38 : 36;
  const mx = shoulderX + Math.cos(p.aimAngle) * barrelLen;
  const my = shoulderY + Math.sin(p.aimAngle) * barrelLen;

  for (let i = 0; i < wpn.pellets; i++) {
    const offset = wpn.pellets === 1
      ? (S.rng() - 0.5) * wpn.spread
      : ((i / (wpn.pellets - 1)) - 0.5) * wpn.spread + (S.rng() - 0.5) * 0.04;
    const ang = p.aimAngle + offset;
    const spd = wpn.speed * (0.94 + S.rng() * 0.12);
    S.bullets.push({
      x: mx,
      y: my,
      prevX: mx,
      prevY: my,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      damage: wpn.damage,
      knock: wpn.id === 'shotgun' ? 165 : 58,
      life: wpn.id === 'shotgun' ? 0.38 : 0.72,
      isShotgun: wpn.id === 'shotgun',
    });
  }

  spawnShellCasing(S, shoulderX + p.facing * 6, shoulderY - 4, p.facing, wpn.id === 'shotgun');
  events.push({ kind: wpn.id === 'shotgun' ? 'shotgun' : 'tommy' });

  // Auto-reload cleanly when mag runs dry
  if (p.ammo[p.weaponIndex] <= 0) {
    startReload(S, events);
  }
}

export function startReload(S, events) {
  const p = S.player;
  const wpn = WEAPONS[p.weaponIndex];
  if (wpn.id === 'grenade' || p.reloadTimer > 0) return;
  if (p.ammo[p.weaponIndex] >= wpn.magSize) return;
  p.reloadTimer = wpn.reloadTime;
  p.reloadDuration = wpn.reloadTime;
  events.push({ kind: 'reload' });
}

export function switchWeapon(S, targetIndex, events) {
  const p = S.player;
  const idx = ((targetIndex % WEAPONS.length) + WEAPONS.length) % WEAPONS.length;
  if (idx === p.weaponIndex) return;
  p.weaponIndex = idx;
  p.reloadTimer = 0;
  p.fireTimer = 0.06;
  events.push({ kind: 'switch' });
  addPopup(S, p.x, p.y - p.h - 24, WEAPONS[idx].short, '#ffd43b', 0.85);
}

function updateBossAndStageCheck(S, dt, events) {
  const anyUnspawned = S.stage.enemySpawns.some((sp) => !sp.spawned);
  const aliveCount = S.enemies.filter((e) => e.hp > 0).length;

  if (S.stage.def.hasBoss) {
    // Spawn Capo Don Ironclad once the vanguard wave is cleared (or hero reaches center-right)
    if (!S.bossSpawned && (!anyUnspawned && aliveCount <= 1 || S.player.x > 980)) {
      S.bossSpawned = true;
      const bossX = clamp(S.player.x + 360, 1180, S.stage.def.worldWidth - 180);
      S.enemies.push(makeEnemy('boss', bossX, 180, S.nextEntityId++));
      addShake(S, 12);
      events.push({ kind: 'boss_intro' });
      addPopup(S, bossX, 140, 'CAPO DON IRONCLAD!', '#ff5c5c', 1.45);
    }

    // Periodic fresh explosive barrel & mobster backup during boss fight
    if (S.bossSpawned && !S.bossDefeated) {
      S.bossReinforceTimer -= dt;
      if (S.bossReinforceTimer <= 0) {
        S.bossReinforceTimer = 8.5;
        if (S.enemies.length < 4) {
          const sideX = S.player.x < 850 ? 1540 : 180;
          S.enemies.push(makeEnemy(S.rng() < 0.55 ? 'bat' : 'gunner', sideX, 342, S.nextEntityId++));
        }
        // Replenish an explosive red oil barrel if fewer than 2 remain
        const liveBarrels = S.stage.barrels.filter((b) => !b.exploded).length;
        if (liveBarrels < 2) {
          S.stage.barrels.push({
            id: S.nextEntityId++,
            x: S.rng() < 0.5 ? 520 : 1120,
            y: GROUND_Y,
            w: 36,
            h: 48,
            hp: 40,
            maxHp: 40,
            burning: false,
            fuseTimer: 0,
            exploded: false,
            flashTimer: 0,
          });
        }
      }
    }
    return;
  }

  // Stages 1 & 2: Clear all warehouse thugs to advance to next stage!
  if (!anyUnspawned && aliveCount === 0 && S.status === 'playing') {
    S.status = 'stage_clear';
    S.stageTransitionTimer = 1.9;
    S.score += 500;
    events.push({ kind: 'stage_clear', stageIndex: S.stageIndex });
    addPopup(S, S.player.x, S.player.y - 84, `STAGE ${S.stage.def.number} CLEAR! +500`, '#52f09a', 1.3);
  }
}

export function stepSimulation(S, inp, dt = FIXED_DT) {
  const events = [];
  S.elapsedSec += dt;

  // Ambient rain & dust motes always animate softly
  for (const drop of S.rainDrops) {
    drop.y += drop.speed * dt;
    drop.x -= drop.speed * 0.22 * dt;
    if (drop.y > LOGICAL_H + 20) {
      drop.y = -20;
      drop.x = S.rng() * 1400;
    }
  }

  if (S.status === 'stage_clear') {
    S.stageTransitionTimer -= dt;
    updateParticlesAndPopups(S, dt, events);
    if (S.stageTransitionTimer <= 0) {
      const nextIdx = S.stageIndex + 1;
      if (nextIdx < STAGE_DEFS.length) {
        advanceToStage(S, nextIdx);
        events.push({ kind: 'stage_load', stageIndex: nextIdx, name: STAGE_DEFS[nextIdx].name });
      } else {
        S.status = 'victory';
        events.push({ kind: 'campaign_won' });
      }
    }
    return events;
  }

  if (S.status !== 'playing') {
    updateParticlesAndPopups(S, dt, events);
    return events;
  }

  // Micro hit-stop for shotgun/explosion punch
  if (S.hitStopTimer > 0) {
    S.hitStopTimer = Math.max(0, S.hitStopTimer - dt);
    updateShake(S, dt);
    return events;
  }

  const p = S.player;
  const W = S.stage.def.worldWidth;

  // Cooldowns & timers
  p.fireTimer = Math.max(0, p.fireTimer - dt);
  p.grenadeCd = Math.max(0, p.grenadeCd - dt);
  p.dropTimer = Math.max(0, p.dropTimer - dt);
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  p.hitFlash = Math.max(0, p.hitFlash - dt);
  p.muzzleFlash = Math.max(0, p.muzzleFlash - dt);
  p.recoilOffset = Math.max(0, p.recoilOffset - dt * 52);

  if (S.comboTimer > 0) {
    S.comboTimer -= dt;
    if (S.comboTimer <= 0) S.combo = 0;
  }

  if (p.reloadTimer > 0) {
    p.reloadTimer -= dt;
    if (p.reloadTimer <= 0) {
      p.reloadTimer = 0;
      p.ammo[p.weaponIndex] = WEAPONS[p.weaponIndex].magSize;
    }
  }

  // Weapon switching & manual reload
  if (inp.selectWeapon !== undefined && inp.selectWeapon !== null) {
    switchWeapon(S, inp.selectWeapon, events);
  } else if (inp.weaponCycle && !p.prevWeapon) {
    switchWeapon(S, (p.weaponIndex + 1) % WEAPONS.length, events);
  }
  p.prevWeapon = Boolean(inp.weaponCycle);

  if (inp.reload) {
    startReload(S, events);
  }

  // Combat Roll / Dash (Shift)
  if (inp.dash && !p.prevDash && p.dashCooldown <= 0 && p.dashTimer <= 0) {
    const dir = inp.left ? -1 : inp.right ? 1 : p.facing;
    p.dashTimer = 0.22;
    p.dashCooldown = 0.85;
    p.invulnTimer = Math.max(p.invulnTimer, 0.28);
    p.vx = dir * 560;
    p.vy = Math.min(p.vy, 0);
    events.push({ kind: 'dash' });
  }
  p.prevDash = Boolean(inp.dash);

  const wantsCrouch = Boolean(inp.down) && p.onGround && p.dashTimer <= 0 && p.dropTimer <= 0;
  p.crouching = wantsCrouch && !(p.onCatwalk && p.y < GROUND_Y - 10 && !p.prevDown);

  const moveDir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  if (p.dashTimer > 0) {
    p.dashTimer -= dt;
    p.crouching = false;
    p.dashTrail.push({ x: p.x, y: p.y, facing: p.facing, alpha: 0.6 });
    if (p.dashTrail.length > 6) p.dashTrail.shift();
  } else {
    const maxSpeed = p.crouching ? 140 : 305;
    const accel = p.onGround ? 2400 : 1550;
    if (moveDir !== 0) {
      p.vx += moveDir * accel * dt;
      p.vx = clamp(p.vx, -maxSpeed, maxSpeed);
      if (S.aimMode !== 'mouse') p.facing = moveDir;
      if (p.onGround) p.runCycle += dt * (p.crouching ? 8 : 13);
    } else {
      const decel = p.onGround ? 2100 : 520;
      if (Math.abs(p.vx) <= decel * dt) p.vx = 0;
      else p.vx -= Math.sign(p.vx) * decel * dt;
    }
  }

  for (let i = p.dashTrail.length - 1; i >= 0; i--) {
    p.dashTrail[i].alpha -= dt * 3.2;
    if (p.dashTrail[i].alpha <= 0) p.dashTrail.splice(i, 1);
  }

  // Catwalk drop-through (S/Down edge press OR Down+Jump) & Jump with coyote + buffer
  const jumpPressed = Boolean(inp.jump) && !p.prevJump;
  const downPressed = Boolean(inp.down) && !p.prevDown;
  p.prevJump = Boolean(inp.jump);
  p.prevDown = Boolean(inp.down);

  if (p.onGround) p.coyoteTimer = 0.1;
  else p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);

  const wantsDrop = (inp.down && jumpPressed) || (downPressed && p.onCatwalk);
  if (wantsDrop && p.onCatwalk && p.y < GROUND_Y - 10) {
    p.dropTimer = 0.24;
    p.onGround = false;
    p.onCatwalk = false;
    p.crouching = false;
    p.vy = Math.max(p.vy, 95);
    p.y += 4;
  } else {
    if (jumpPressed) p.jumpBuffer = 0.12;
    else p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);

    if (p.jumpBuffer > 0 && p.coyoteTimer > 0) {
      p.vy = -595;
      p.onGround = false;
      p.onCatwalk = false;
      p.crouching = false;
      p.coyoteTimer = 0;
      p.jumpBuffer = 0;
      events.push({ kind: 'jump' });
    }
    if (!inp.jump && p.vy < -240) {
      p.vy += GRAVITY * 1.15 * dt;
    }
  }

  // Integrate player position & platforms
  const prevY = p.y;
  const fallBoost = !p.onGround && inp.down && p.vy > -140 ? GRAVITY * 0.65 : 0;
  p.vy = Math.min(860, p.vy + (GRAVITY + fallBoost) * dt);
  p.x = clamp(p.x + p.vx * dt, 26, W - 26);
  p.y += p.vy * dt;
  resolvePlatformLanding(p, prevY, S.stage.catwalks, S.stage.crates, p.dropTimer > 0);
  if (!p.onGround) p.crouching = false;

  // Smooth camera tracking
  const targetCam = clamp(p.x - S.viewWidth * 0.30, 0, Math.max(0, W - S.viewWidth));
  S.cameraX += (targetCam - S.cameraX) * Math.min(1, dt * 7.5);

  // Update 360° aiming (Mouse or Smart Auto-Aim)
  updateAutoAim(S, inp);

  // Firing & Grenades
  if (inp.fire) {
    fireCurrentWeapon(S, events);
  }
  if (inp.grenade && !p.prevGrenade) {
    throwGrenade(S, events);
  }
  p.prevGrenade = Boolean(inp.grenade);

  // Spawn staged warehouse reinforcements
  spawnTriggeredEnemies(S);

  // Update Player Bullets
  for (let i = S.bullets.length - 1; i >= 0; i--) {
    const b = S.bullets[i];
    b.prevX = b.x;
    b.prevY = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    let remove = b.life <= 0 || b.x < -40 || b.x > W + 40 || b.y < -40 || b.y > GROUND_Y + 6;

    // Hit explosive red oil barrels
    if (!remove) {
      for (const bar of S.stage.barrels) {
        if (bar.exploded) continue;
        if (
          b.x >= bar.x - bar.w * 0.55 &&
          b.x <= bar.x + bar.w * 0.55 &&
          b.y >= bar.y - bar.h &&
          b.y <= bar.y
        ) {
          bar.hp -= b.damage;
          bar.flashTimer = 0.08;
          bar.burning = true;
          if (bar.fuseTimer <= 0) bar.fuseTimer = 0.45;
          spawnHitSparks(S, b.x, b.y, 5, false);
          events.push({ kind: 'hit' });
          if (bar.hp <= 0) {
            bar.fuseTimer = 0.01;
          }
          remove = true;
          break;
        }
      }
    }

    // Hit enemies
    if (!remove) {
      for (const e of S.enemies) {
        if (e.hp <= 0) continue;
        if (
          b.x >= e.x - e.w * 0.56 &&
          b.x <= e.x + e.w * 0.56 &&
          b.y >= e.y - e.h - 4 &&
          b.y <= e.y
        ) {
          const knockDir = b.vx >= 0 ? 1 : -1;
          damageEnemy(S, e, b.damage, knockDir * b.knock, b.isShotgun ? -120 : -35, events);
          remove = true;
          break;
        }
      }
    }

    if (remove) S.bullets.splice(i, 1);
  }

  // Update Dynamite / Frag Grenades
  for (let i = S.grenades.length - 1; i >= 0; i--) {
    const g = S.grenades[i];
    const gPrevY = g.y;
    g.vy += GRAVITY * 0.92 * dt;
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    g.rot += g.vrot * dt;
    g.fuse -= dt;

    // Spark trail
    if (S.rng() < 0.7) {
      S.particles.push({
        x: g.x,
        y: g.y - 6,
        vx: (S.rng() - 0.5) * 90,
        vy: -40 - S.rng() * 70,
        size: 2.5 + S.rng() * 2.5,
        color: S.rng() < 0.5 ? '#fff7a8' : '#ff8c24',
        life: 0.16,
        maxLife: 0.16,
        gravity: 200,
        kind: 'spark',
      });
    }

    // Bounce off floor & catwalks
    if (g.y >= GROUND_Y - 6) {
      g.y = GROUND_Y - 6;
      g.vy = -Math.abs(g.vy) * 0.45;
      g.vx *= 0.72;
      g.bounces += 1;
    } else if (g.vy > 0) {
      for (const cw of S.stage.catwalks) {
        if (g.x >= cw.x && g.x <= cw.x + cw.w && gPrevY <= cw.y && g.y >= cw.y - 6) {
          g.y = cw.y - 6;
          g.vy = -Math.abs(g.vy) * 0.48;
          g.vx *= 0.76;
          g.bounces += 1;
          break;
        }
      }
    }

    let detonate = g.fuse <= 0;
    if (!detonate && !g.fromBoss) {
      for (const e of S.enemies) {
        if (e.hp > 0 && Math.abs(g.x - e.x) < e.w * 0.55 && g.y >= e.y - e.h && g.y <= e.y) {
          detonate = true;
          break;
        }
      }
    }
    if (!detonate && g.fromBoss) {
      if (Math.abs(g.x - p.x) < 28 && g.y >= p.y - p.h && g.y <= p.y) {
        detonate = true;
      }
    }

    if (detonate) {
      if (g.fromBoss) {
        events.push({ kind: 'explosion' });
        addShake(S, 10);
        S.explosions.push({ x: g.x, y: g.y, radius: 110, life: 0.36, maxLife: 0.36 });
        addPopup(S, g.x, g.y - 36, 'BOOM!', '#ff8533', 1.1);
        const pd = Math.hypot(p.x - g.x, (p.y - 30) - g.y);
        if (pd < 105) damagePlayer(S, 22, p.x >= g.x ? 260 : -260, events);
      } else {
        triggerExplosion(S, g.x, g.y, 155, 148, events, 'KA-BOOM!');
      }
      S.grenades.splice(i, 1);
    }
  }

  // Update Explosive Red Oil Barrels (burning fuses & chain detonations)
  for (const bar of S.stage.barrels) {
    if (bar.exploded) continue;
    bar.flashTimer = Math.max(0, bar.flashTimer - dt);
    if (bar.burning) {
      bar.fuseTimer -= dt;
      if (S.rng() < 0.75) {
        S.particles.push({
          x: bar.x + (S.rng() - 0.5) * 18,
          y: bar.y - bar.h + 4,
          vx: (S.rng() - 0.5) * 50,
          vy: -90 - S.rng() * 80,
          size: 4 + S.rng() * 4,
          color: S.rng() < 0.5 ? '#ffeb7a' : '#ff6b1c',
          life: 0.22,
          maxLife: 0.22,
          gravity: -120,
          kind: 'fire',
        });
      }
      if (bar.fuseTimer <= 0) {
        bar.exploded = true;
        triggerExplosion(S, bar.x, bar.y - bar.h * 0.5, 178, 170, events, 'BARREL BOOM!');
      }
    }
  }

  // Update Enemies
  for (let i = S.enemies.length - 1; i >= 0; i--) {
    const e = S.enemies[i];
    if (e.hp <= 0) {
      S.enemies.splice(i, 1);
      continue;
    }

    e.hitFlash = Math.max(0, e.hitFlash - dt);
    e.attackCd = Math.max(0, e.attackCd - dt);
    e.anim += dt * 9;

    const dx = p.x - e.x;
    const dy = (p.y - 30) - (e.y - e.h * 0.5);
    const absDx = Math.abs(dx);
    const dist = Math.hypot(dx, dy);
    if (absDx > 8) e.facing = dx >= 0 ? 1 : -1;

    if (e.type === 'boss') {
      updateCapoBoss(S, e, dx, dy, dist, dt, events);
    } else if (e.type === 'gunner') {
      // Rival Tommy-Gunner: keeps mid-range, aims & fires 3-round bursts
      const desiredVx = absDx > 390 ? e.facing * e.speed : absDx < 170 ? -e.facing * e.speed * 0.75 : 0;
      e.vx += (desiredVx - e.vx) * Math.min(1, dt * 8);
      e.aimAngle = Math.atan2(dy, dx);

      if (e.burstLeft > 0) {
        e.burstGap -= dt;
        if (e.burstGap <= 0) {
          e.burstLeft -= 1;
          e.burstGap = 0.14;
          const spread = (S.rng() - 0.5) * 0.08;
          const ang = e.aimAngle + spread;
          S.enemyBullets.push({
            x: e.x + Math.cos(ang) * 28,
            y: e.y - 36 + Math.sin(ang) * 14,
            vx: Math.cos(ang) * 520,
            vy: Math.sin(ang) * 520,
            damage: 12,
            life: 1.5,
          });
          events.push({ kind: 'enemy_shot' });
        }
      } else if (e.attackCd <= 0 && dist < 560) {
        e.windup += dt;
        if (e.windup >= 0.36) {
          e.windup = 0;
          e.burstLeft = 3;
          e.burstGap = 0;
          e.attackCd = 1.85;
        }
      } else {
        e.windup = Math.max(0, e.windup - dt * 2);
      }
    } else {
      // Melee Thugs: Bat Thug, Wrench Brute, Chainsaw Brute
      const reach = e.type === 'chainsaw' ? 56 : e.type === 'brute' ? 50 : 44;
      if (absDx > reach - 6 && dist < 640) {
        const targetVx = e.facing * e.speed;
        e.vx += (targetVx - e.vx) * Math.min(1, dt * 9);
        // Hop up onto higher catwalk if hero is above
        if (p.y < e.y - 75 && e.onGround && absDx < 220 && S.rng() < 0.025) {
          e.vy = -560;
          e.onGround = false;
        }
      } else {
        e.vx *= Math.max(0, 1 - dt * 10);
      }

      if (absDx < reach && Math.abs(p.y - e.y) < 54 && e.attackCd <= 0) {
        e.windup += dt;
        const windNeed = e.type === 'bat' ? 0.24 : 0.34;
        if (e.windup >= windNeed) {
          e.windup = 0;
          e.attackCd = e.type === 'chainsaw' ? 0.72 : 0.95;
          if (Math.abs(p.x - e.x) < reach + 16 && Math.abs(p.y - e.y) < 56) {
            damagePlayer(S, e.meleeDmg, e.facing * 260, events);
          }
        }
      } else {
        e.windup = Math.max(0, e.windup - dt * 3);
      }
    }

    const ePrevY = e.y;
    e.vy = Math.min(780, e.vy + GRAVITY * dt);
    e.x = clamp(e.x + e.vx * dt, 34, W - 34);
    e.y += e.vy * dt;
    resolvePlatformLanding(e, ePrevY, S.stage.catwalks, S.stage.crates, false);
  }

  // Update Enemy Bullets
  for (let i = S.enemyBullets.length - 1; i >= 0; i--) {
    const eb = S.enemyBullets[i];
    eb.x += eb.vx * dt;
    eb.y += eb.vy * dt;
    eb.life -= dt;
    let remove = eb.life <= 0 || eb.x < -40 || eb.x > W + 40 || eb.y > GROUND_Y;
    const playerH = p.crouching ? 36 : p.h;
    if (!remove && Math.abs(eb.x - p.x) < 18 && eb.y >= p.y - playerH && eb.y <= p.y) {
      damagePlayer(S, eb.damage, eb.vx >= 0 ? 190 : -190, events);
      remove = true;
    }
    if (remove) S.enemyBullets.splice(i, 1);
  }

  // Update Pickups (Cannoli Pastry + Grenade Crates)
  for (const pk of S.stage.pickups) {
    if (pk.collected) continue;
    pk.bob += dt * 4.2;
    if (pk.vy !== 0) {
      const prevPkY = pk.y;
      pk.vy += GRAVITY * 0.7 * dt;
      pk.y += pk.vy * dt;
      if (pk.y >= GROUND_Y - 16) {
        pk.y = GROUND_Y - 16;
        pk.vy = 0;
      } else if (pk.vy > 0) {
        for (const cw of S.stage.catwalks) {
          if (pk.x >= cw.x && pk.x <= cw.x + cw.w && prevPkY <= cw.y && pk.y >= cw.y - 16) {
            pk.y = cw.y - 16;
            pk.vy = 0;
            break;
          }
        }
      }
    }
    if (Math.hypot(p.x - pk.x, (p.y - 28) - pk.y) < 38) {
      pk.collected = true;
      events.push({ kind: 'pickup' });
      if (pk.kind === 'cannoli') {
        const heal = Math.min(35, p.maxHp - p.hp);
        p.hp = Math.min(p.maxHp, p.hp + 35);
        S.score += 100;
        addPopup(S, pk.x, pk.y - 20, heal > 0 ? `CANNOLI! +${heal} HP` : 'DELIZIOSO! +100', '#58f09c', 1.05);
      } else {
        p.ammo[2] = Math.min(p.maxGrenades, p.ammo[2] + 2);
        S.score += 75;
        addPopup(S, pk.x, pk.y - 20, '+2 DYNAMITE!', '#ffbe4f', 1.05);
      }
    }
  }

  updateParticlesAndPopups(S, dt, events);
  updateBossAndStageCheck(S, dt, events);
  return events;
}

function updateCapoBoss(S, boss, dx, dy, dist, dt, events) {
  const desiredVx = Math.abs(dx) > 250 ? boss.facing * boss.speed : Math.abs(dx) < 120 ? -boss.facing * boss.speed * 0.6 : 0;
  boss.vx += (desiredVx - boss.vx) * Math.min(1, dt * 6);
  boss.aimAngle = Math.atan2(dy, dx);

  // Twin-barrel rotary Tommy burst
  if (boss.burstLeft > 0) {
    boss.burstGap -= dt;
    if (boss.burstGap <= 0) {
      boss.burstLeft -= 1;
      boss.burstGap = 0.11;
      const spread = (S.rng() - 0.5) * 0.14;
      const ang = boss.aimAngle + spread;
      S.enemyBullets.push({
        x: boss.x + Math.cos(ang) * 42,
        y: boss.y - 52 + Math.sin(ang) * 16,
        vx: Math.cos(ang) * 560,
        vy: Math.sin(ang) * 560,
        damage: 14,
        life: 1.6,
      });
      events.push({ kind: 'enemy_shot' });
    }
  } else if (boss.attackCd <= 0 && dist < 760) {
    boss.burstLeft = 5;
    boss.burstGap = 0;
    boss.attackCd = 2.0;
  }

  // Lobbed Frag Grenade
  boss.grenadeCd -= dt;
  if (boss.grenadeCd <= 0 && dist < 720) {
    boss.grenadeCd = 3.8;
    S.grenades.push({
      x: boss.x + boss.facing * 24,
      y: boss.y - 62,
      vx: clamp(dx * 1.15, -420, 420),
      vy: -360,
      rot: 0,
      vrot: boss.facing * 10,
      fuse: 1.35,
      bounces: 0,
      fromBoss: true,
    });
    events.push({ kind: 'grenade_throw' });
  }

  // Heavy Jump-Stomp Slam
  boss.stompCd -= dt;
  if (boss.stompCd <= 0 && boss.onGround && Math.abs(dx) < 420) {
    boss.stompCd = 5.4;
    boss.vy = -520;
    boss.vx = boss.facing * 260;
    boss.onGround = false;
  }
  if (!boss.onGround && boss.vy > 200 && boss.y >= GROUND_Y - 12) {
    addShake(S, 10);
    if (Math.abs(S.player.x - boss.x) < 130 && S.player.y >= GROUND_Y - 26) {
      damagePlayer(S, 24, S.player.x >= boss.x ? 300 : -300, events);
    }
  }
}

function updateShake(S, dt) {
  if (S.shakeMag > 0.1) {
    S.shakeMag *= Math.pow(0.001, dt);
    S.shakeX = (S.rng() - 0.5) * 2 * S.shakeMag;
    S.shakeY = (S.rng() - 0.5) * 2 * S.shakeMag;
  } else {
    S.shakeMag = 0;
    S.shakeX = 0;
    S.shakeY = 0;
  }
}

function updateParticlesAndPopups(S, dt, events) {
  updateShake(S, dt);

  // Ejected brass shell casings & red shotgun hulls
  for (let i = S.shells.length - 1; i >= 0; i--) {
    const sh = S.shells[i];
    const prevY = sh.y;
    sh.vy += GRAVITY * 0.82 * dt;
    sh.x += sh.vx * dt;
    sh.y += sh.vy * dt;
    sh.rot += sh.vrot * dt;
    sh.life -= dt;

    let bounced = false;
    if (sh.y >= GROUND_Y - 2) {
      sh.y = GROUND_Y - 2;
      bounced = true;
    } else if (sh.vy > 0) {
      for (const cw of S.stage.catwalks) {
        if (sh.x >= cw.x && sh.x <= cw.x + cw.w && prevY <= cw.y && sh.y >= cw.y - 2) {
          sh.y = cw.y - 2;
          bounced = true;
          break;
        }
      }
    }
    if (bounced) {
      if (sh.bounces === 0 && Math.abs(sh.vy) > 90) {
        events.push({ kind: 'shell' });
      }
      sh.vy = -Math.abs(sh.vy) * 0.42;
      sh.vx *= 0.68;
      sh.vrot *= 0.65;
      sh.bounces += 1;
      if (Math.abs(sh.vy) < 25) {
        sh.vy = 0;
        sh.vx *= 0.5;
        sh.vrot = 0;
      }
    }
    if (sh.life <= 0) S.shells.splice(i, 1);
  }

  // Flying comic bats / hats / wrenches
  for (let i = S.debris.length - 1; i >= 0; i--) {
    const d = S.debris[i];
    d.vy += GRAVITY * 0.78 * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.rot += d.vrot * dt;
    d.life -= dt;
    if (d.y >= GROUND_Y - 4) {
      d.y = GROUND_Y - 4;
      d.vy = -Math.abs(d.vy) * 0.38;
      d.vx *= 0.68;
      d.vrot *= 0.6;
    }
    if (d.life <= 0) S.debris.splice(i, 1);
  }

  // Comic sparks, fireballs, splatter & smoke
  for (let i = S.particles.length - 1; i >= 0; i--) {
    const pt = S.particles[i];
    pt.vy += pt.gravity * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) S.particles.splice(i, 1);
  }

  // Radial comic explosion rings
  for (let i = S.explosions.length - 1; i >= 0; i--) {
    S.explosions[i].life -= dt;
    if (S.explosions[i].life <= 0) S.explosions.splice(i, 1);
  }

  // Comic pop-words (BLAM!, KA-BOOM!, POW!)
  for (let i = S.popups.length - 1; i >= 0; i--) {
    const pop = S.popups[i];
    pop.y += pop.vy * dt;
    pop.vy *= Math.max(0, 1 - dt * 3.5);
    pop.life -= dt;
    if (pop.life <= 0) S.popups.splice(i, 1);
  }
}
