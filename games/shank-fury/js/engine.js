// Shank Fury 2 — Deterministic 60Hz Brawler Engine
// Features: Dual Knives Rapid Chain, Heavy Machete Launcher, Aerial JUGGLE Combos,
// Red ! Counter Takedowns (slow-mo), Chain-Whip Lash, Frag Grenades, 3 Industrial Zones + Boss.

export const FIXED_DT = 1 / 60;
export const WORLD_W = 1280;
export const WORLD_H = 720;
export const GROUND_Y = 592;

const GRAVITY = 1880;
const AIR_ATTACK_GRAVITY = 680;
const MOVE_SPEED = 405;
const JUMP_VEL = -735;
const GRENADE_RECHARGE_SEC = 8.5;

export const ZONES = [
  {
    id: 'shanty-outskirts',
    index: 0,
    code: 'ZONE 1',
    name: 'Shanty Outskirts',
    shortName: 'ZONE 1 · SHANTY YARD',
    width: 2560,
    skyTop: '#d7b26d',
    skyMid: '#a76e38',
    skyBot: '#532e18',
    haze: 'rgba(244, 198, 114, 0.28)',
    groundTop: '#644a34',
    groundDark: '#2a1c13',
    shackTone: '#4b311e',
    accent: '#e02026',
    waves: [
      {
        lockX: 180,
        lockMaxX: 1120,
        immediate: true,
        enemies: [
          { type: 'thug', x: 525, dir: -1, delay: 0 },
          { type: 'butcher', x: 645, dir: -1, delay: 0 },
          { type: 'thug', x: 960, dir: -1, delay: 1.4 },
        ],
      },
      {
        lockX: 980,
        lockMaxX: 1860,
        immediate: false,
        triggerX: 1120,
        enemies: [
          { type: 'thug', x: 1620, dir: -1, delay: 0 },
          { type: 'butcher', x: 1740, dir: -1, delay: 0.25 },
          { type: 'stalker', x: 1020, dir: 1, delay: 0.8 },
          { type: 'thug', x: 1810, dir: -1, delay: 1.5 },
        ],
      },
      {
        lockX: 1660,
        lockMaxX: 2500,
        immediate: false,
        triggerX: 1860,
        enemies: [
          { type: 'stalker', x: 2240, dir: -1, delay: 0 },
          { type: 'butcher', x: 2380, dir: -1, delay: 0.2 },
          { type: 'thug', x: 1710, dir: 1, delay: 0.6 },
          { type: 'butcher', x: 2440, dir: -1, delay: 1.4 },
        ],
      },
    ],
    crates: [
      { x: 428, stencil: 'K2', loot: 'heal' },
      { x: 840, stencil: 'K2', loot: 'score' },
      { x: 1380, stencil: 'K2', loot: 'heal' },
      { x: 1990, stencil: 'K2', loot: 'grenade' },
      { x: 2140, stencil: 'K2', loot: 'heal' },
    ],
  },
  {
    id: 'gantry-freight',
    index: 1,
    code: 'ZONE 2',
    name: 'Gantry Freight Yard',
    shortName: 'ZONE 2 · FREIGHT YARD',
    width: 2680,
    skyTop: '#d48d4c',
    skyMid: '#8c4420',
    skyBot: '#39180d',
    haze: 'rgba(246, 154, 78, 0.26)',
    groundTop: '#564133',
    groundDark: '#231711',
    shackTone: '#3f281b',
    accent: '#f2b749',
    waves: [
      {
        lockX: 180,
        lockMaxX: 1140,
        immediate: true,
        enemies: [
          { type: 'stalker', x: 520, dir: -1, delay: 0 },
          { type: 'butcher', x: 650, dir: -1, delay: 0 },
          { type: 'thug', x: 960, dir: -1, delay: 1.0 },
          { type: 'thug', x: 1050, dir: -1, delay: 1.7 },
        ],
      },
      {
        lockX: 980,
        lockMaxX: 1920,
        immediate: false,
        triggerX: 1140,
        enemies: [
          { type: 'butcher', x: 1650, dir: -1, delay: 0 },
          { type: 'stalker', x: 1770, dir: -1, delay: 0.2 },
          { type: 'thug', x: 1030, dir: 1, delay: 0.6 },
          { type: 'butcher', x: 1850, dir: -1, delay: 1.4 },
          { type: 'stalker', x: 1060, dir: 1, delay: 2.1 },
        ],
      },
      {
        lockX: 1740,
        lockMaxX: 2620,
        immediate: false,
        triggerX: 1940,
        enemies: [
          { type: 'butcher', x: 2340, dir: -1, delay: 0 },
          { type: 'butcher', x: 2470, dir: -1, delay: 0.3 },
          { type: 'stalker', x: 1790, dir: 1, delay: 0.7 },
          { type: 'stalker', x: 2520, dir: -1, delay: 1.4 },
          { type: 'thug', x: 1840, dir: 1, delay: 2.0 },
        ],
      },
    ],
    crates: [
      { x: 430, stencil: 'K2', loot: 'score' },
      { x: 910, stencil: 'K2', loot: 'heal' },
      { x: 1470, stencil: 'K2', loot: 'grenade' },
      { x: 1870, stencil: 'K2', loot: 'heal' },
      { x: 2290, stencil: 'K2', loot: 'heal' },
    ],
  },
  {
    id: 'cartel-refinery',
    index: 2,
    code: 'ZONE 3',
    name: 'Cartel Refinery (Boss)',
    shortName: 'ZONE 3 · REFINERY BOSS',
    width: 2420,
    skyTop: '#df7b42',
    skyMid: '#942e1b',
    skyBot: '#290d0a',
    haze: 'rgba(255, 118, 56, 0.25)',
    groundTop: '#4f382d',
    groundDark: '#1f120e',
    shackTone: '#361c16',
    accent: '#ff3b30',
    waves: [
      {
        lockX: 180,
        lockMaxX: 1120,
        immediate: true,
        enemies: [
          { type: 'thug', x: 520, dir: -1, delay: 0 },
          { type: 'butcher', x: 640, dir: -1, delay: 0 },
          { type: 'stalker', x: 960, dir: -1, delay: 0.9 },
          { type: 'butcher', x: 1040, dir: -1, delay: 1.6 },
        ],
      },
      {
        lockX: 980,
        lockMaxX: 1780,
        immediate: false,
        triggerX: 1120,
        enemies: [
          { type: 'stalker', x: 1580, dir: -1, delay: 0 },
          { type: 'butcher', x: 1690, dir: -1, delay: 0.2 },
          { type: 'thug', x: 1030, dir: 1, delay: 0.7 },
          { type: 'butcher', x: 1720, dir: -1, delay: 1.5 },
        ],
      },
      {
        lockX: 1240,
        lockMaxX: 2360,
        immediate: false,
        triggerX: 1640,
        isBossWave: true,
        enemies: [
          { type: 'boss', x: 2140, dir: -1, delay: 0 },
          { type: 'thug', x: 1320, dir: 1, delay: 1.5 },
        ],
      },
    ],
    crates: [
      { x: 435, stencil: 'K2', loot: 'heal' },
      { x: 1060, stencil: 'K2', loot: 'grenade' },
      { x: 1410, stencil: 'K2', loot: 'heal' },
      { x: 2190, stencil: 'K2', loot: 'heal' },
    ],
  },
];

function makeRng(seed) {
  let s = (seed >>> 0) || 202607;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function makeEnemy(spec, idCounter) {
  const configs = {
    thug: {
      label: 'CARTEL THUG',
      maxHp: 60,
      w: 52,
      h: 104,
      speed: 178,
      dmg: 10,
      heavyDmg: 16,
      reach: 78,
      windup: 0.74,
      score: 180,
      shirt: '#c9a65b',
      pants: '#3b372e',
      skin: '#cf976d',
      isBoss: false,
    },
    butcher: {
      label: 'ENFORCER',
      maxHp: 98,
      w: 64,
      h: 118,
      speed: 145,
      dmg: 14,
      heavyDmg: 22,
      reach: 92,
      windup: 0.84,
      score: 300,
      shirt: '#4a4e57',
      pants: '#24252a',
      skin: '#c48d67',
      isBoss: false,
    },
    stalker: {
      label: 'BLADE RAIDER',
      maxHp: 72,
      w: 50,
      h: 102,
      speed: 235,
      dmg: 11,
      heavyDmg: 18,
      reach: 86,
      windup: 0.7,
      score: 250,
      shirt: '#596643',
      pants: '#282b22',
      skin: '#cc936b',
      isBoss: false,
    },
    boss: {
      label: 'EL CARNICERO',
      maxHp: 460,
      w: 88,
      h: 148,
      speed: 175,
      dmg: 18,
      heavyDmg: 28,
      reach: 122,
      windup: 0.9,
      score: 2500,
      shirt: '#342220',
      pants: '#1a1414',
      skin: '#b87d59',
      isBoss: true,
    },
  };
  const c = configs[spec.type] || configs.thug;
  return {
    id: idCounter,
    type: spec.type,
    label: c.label,
    isBoss: c.isBoss,
    x: spec.x,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    w: c.w,
    h: c.h,
    dir: spec.dir || -1,
    onGround: true,
    hp: c.maxHp,
    maxHp: c.maxHp,
    speed: c.speed,
    dmg: c.dmg,
    heavyDmg: c.heavyDmg,
    reach: c.reach,
    windupDur: c.windup,
    scoreValue: c.score,
    shirt: c.shirt,
    pants: c.pants,
    skin: c.skin,

    // Combat AI & Juggle / Counter State
    state: 'idle', // idle | approach | windup | attack | rush | hurt | stunned | dead
    stateTimer: 0.25,
    attackCooldown: 0.75 + (idCounter % 3) * 0.25,
    attackIndex: 0,
    counterWindow: 0, // > 0 displays iconic pulsing red ! prompt above head!
    counterAlertFired: false,
    isHeavyAttack: false,
    didHitThisSwing: false,
    juggled: false,
    juggleHits: 0,
    flashTimer: 0,
    stunTimer: 0,
    deadTimer: 0,
    animTime: idCounter * 0.7,
    phase2Triggered: false,
    hitByAttackId: -1,
  };
}

export function createGameState({ seed = 2026, zoneIndex = 0 } = {}) {
  const S = {
    seed,
    rng: makeRng(seed),
    status: 'playing', // playing | zone_clear | victory | defeat
    cause: '',
    zoneIndex: clamp(zoneIndex, 0, ZONES.length - 1),
    zone: ZONES[clamp(zoneIndex, 0, ZONES.length - 1)],
    highestStage: clamp(zoneIndex, 0, ZONES.length - 1) + 1,
    cleared: false,

    elapsedSec: 0,
    timeScale: 1,
    slowMoTimer: 0,
    hitstop: 0,
    shakeMag: 0,
    cameraX: 0,
    cameraZoom: 1,
    cameraZoomTarget: 1,
    nextEntityId: 1,
    nextAttackId: 1,

    score: 0,
    comboCount: 0,
    comboTimer: 0,
    comboPop: 0,
    maxCombo: 0,
    totalCounters: 0,
    totalJuggles: 0,
    kills: 0,

    waveIndex: 0,
    waveActive: false,
    waveCleared: false,
    pendingSpawns: [],
    arenaMinX: 40,
    arenaMaxX: 1120,
    goArrowTimer: 0,
    zoneClearTimer: 0,

    player: null,
    enemies: [],
    crates: [],
    pickups: [],
    grenades: [],
    slashes: [],
    particles: [],
    splats: [],
    callouts: [],
    juggleBanner: { count: 0, x: 0, y: 0, timer: 0, pop: 0 },
    counterFlashTimer: 0,
    bossIntroShown: false,

    prevInput: {
      down: false,
      jump: false,
      knife: false,
      machete: false,
      counter: false,
      grenade: false,
    },
  };

  loadZoneIntoState(S, S.zoneIndex, { resetScore: true });
  return S;
}

export function loadZoneIntoState(S, zoneIndex, { resetScore = false, preserveHp = false } = {}) {
  const idx = clamp(zoneIndex, 0, ZONES.length - 1);
  const zone = ZONES[idx];
  S.zoneIndex = idx;
  S.zone = zone;
  S.highestStage = Math.max(S.highestStage, idx + 1);
  S.status = 'playing';
  S.cause = '';
  S.zoneClearTimer = 0;
  S.waveIndex = 0;
  S.waveActive = false;
  S.waveCleared = false;
  S.pendingSpawns = [];
  S.goArrowTimer = 0;
  S.bossIntroShown = false;
  S.hitstop = 0;
  S.slowMoTimer = 0;
  S.timeScale = 1;
  S.shakeMag = 0;
  S.cameraZoom = 1;
  S.cameraZoomTarget = 1;
  S.counterFlashTimer = 0;

  if (resetScore) {
    S.score = 0;
    S.comboCount = 0;
    S.comboTimer = 0;
    S.maxCombo = 0;
    S.totalCounters = 0;
    S.totalJuggles = 0;
    S.kills = 0;
  }

  const keepHp = preserveHp && S.player ? clamp(Math.max(S.player.hp + 25, 65), 1, 100) : 100;
  S.player = {
    x: 265,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    w: 54,
    h: 108,
    dir: 1,
    onGround: true,
    crouching: false,
    coyoteTimer: 0,
    jumpBuffer: 0,
    counterBuffer: 0,
    hp: keepHp,
    maxHp: 100,
    hpLag: keepHp,
    grenades: 3,
    maxGrenades: 3,
    grenadeRecharge: 0,

    // Attack & State Machine
    action: 'idle', // idle | run | jump | knife | machete | whip | counter | grenade | hurt | dead
    actionTimer: 0,
    actionDur: 0,
    attackId: 0,
    knifeCombo: 0,
    knifeComboWindow: 0,
    queuedAction: null,
    invulnTimer: 0,
    flashTimer: 0,
    animTime: 0,
    bandanaPhase: 0,
    whipEndX: 265,
    whipEndY: GROUND_Y - 56,
  };

  S.enemies = [];
  S.pickups = [];
  S.grenades = [];
  S.slashes = [];
  S.particles = [];
  S.splats = [];
  S.callouts = [];
  S.juggleBanner = { count: 0, x: 0, y: 0, timer: 0, pop: 0 };

  S.crates = zone.crates.map((c, i) => ({
    id: i + 1,
    x: c.x,
    y: GROUND_Y,
    w: 62,
    h: 60,
    hp: 2,
    stencil: c.stencil || 'K2',
    loot: c.loot || 'score',
    shake: 0,
    broken: false,
  }));

  S.cameraX = 0;
  S.arenaMinX = 40;
  S.arenaMaxX = zone.width - 40;

  // Activate Wave 0 immediately so iconic Shank 2 foes are visibly advancing on frame 1!
  activateWave(S, 0);
}

function activateWave(S, waveIdx) {
  const wave = S.zone.waves[waveIdx];
  if (!wave) return;
  S.waveIndex = waveIdx;
  S.waveActive = true;
  S.waveCleared = false;
  S.arenaMinX = wave.lockX;
  S.arenaMaxX = wave.lockMaxX;
  S.pendingSpawns = [];

  for (const sp of wave.enemies) {
    if (!sp.delay || sp.delay <= 0) {
      const e = makeEnemy(sp, S.nextEntityId++);
      // Give the first immediate frontliner slightly staggered cooldown so combat erupts smoothly
      if (waveIdx === 0 && S.enemies.length === 0) {
        e.attackCooldown = 0.65;
        e.state = 'approach';
      }
      S.enemies.push(e);
    } else {
      S.pendingSpawns.push({ ...sp, timer: sp.delay });
    }
  }
}

function spawnParticles(S, x, y, count, opts = {}) {
  const {
    color = '#d91e26',
    color2 = '#fff4d6',
    speedMin = 90,
    speedMax = 360,
    sizeMin = 3,
    sizeMax = 8,
    gravity = 980,
    lifeMin = 0.22,
    lifeMax = 0.55,
    spread = Math.PI * 2,
    baseAngle = 0,
    shape = 'shard',
  } = opts;

  const pScale = typeof window !== 'undefined' ? (window.GamesParkGraphics?.getProfile?.()?.particleScale ?? 1) : 1;
  const maxParticles = Math.max(24, Math.round(160 * pScale));
  const scaledCount = Math.max(1, Math.round(count * pScale));
  for (let i = 0; i < scaledCount; i++) {
    const a = baseAngle + (S.rng() - 0.5) * spread;
    const spd = speedMin + S.rng() * (speedMax - speedMin);
    const life = lifeMin + S.rng() * (lifeMax - lifeMin);
    S.particles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 60,
      size: sizeMin + S.rng() * (sizeMax - sizeMin),
      color: S.rng() < 0.72 ? color : color2,
      gravity,
      life,
      maxLife: life,
      rot: S.rng() * Math.PI * 2,
      vrot: (S.rng() - 0.5) * 14,
      shape,
    });
  }
  if (S.particles.length > maxParticles) {
    S.particles.splice(0, S.particles.length - maxParticles);
  }
}

function addSplat(S, x, radius = 26) {
  S.splats.push({
    x: x + (S.rng() - 0.5) * 28,
    y: GROUND_Y + 4 + (S.rng() - 0.5) * 8,
    rx: radius * (0.8 + S.rng() * 0.55),
    ry: radius * (0.2 + S.rng() * 0.14),
    alpha: 0.78,
  });
  if (S.splats.length > 28) S.splats.shift();
}

function addCallout(S, text, x, y, color = '#fff4d6', scale = 1.0, sub = '') {
  S.callouts.push({
    text,
    sub,
    x,
    y,
    vy: -68,
    color,
    scale,
    life: 0.92,
    maxLife: 0.92,
  });
  if (S.callouts.length > 18) S.callouts.shift();
}

function registerComboHit(S, basePoints, hitCount = 1) {
  S.comboCount += hitCount;
  S.comboTimer = 3.25;
  S.comboPop = 1.0;
  if (S.comboCount > S.maxCombo) S.maxCombo = S.comboCount;
  const mult = 1 + Math.min(4, Math.floor(S.comboCount / 5) * 0.5);
  const gained = Math.round(basePoints * mult);
  S.score += gained;
  return gained;
}

function findCounterableEnemy(S) {
  const p = S.player;
  let best = null;
  let bestDist = Infinity;
  for (const e of S.enemies) {
    if (e.state === 'dead' || e.counterWindow <= 0) continue;
    const dx = Math.abs(e.x - p.x);
    const dy = Math.abs(e.y - p.y);
    const maxRange = e.isBoss ? 320 : 265;
    if (dx <= maxRange && dy <= 150 && dx < bestDist) {
      best = e;
      bestDist = dx;
    }
  }
  return best;
}

export function hasActiveCounterPrompt(S) {
  return Boolean(findCounterableEnemy(S));
}

function damageCrate(S, crate, dir, events) {
  if (crate.broken) return;
  crate.hp -= 1;
  crate.shake = 0.22;
  spawnParticles(S, crate.x, crate.y - 30, 8, {
    color: '#b68144',
    color2: '#5c381a',
    speedMin: 110,
    speedMax: 290,
    shape: 'plank',
  });
  if (crate.hp <= 0) {
    crate.broken = true;
    events.push({ type: 'crate_break' });
    spawnParticles(S, crate.x, crate.y - 28, 16, {
      color: '#c78c49',
      color2: '#3f2411',
      speedMin: 150,
      speedMax: 390,
      sizeMin: 5,
      sizeMax: 11,
      shape: 'plank',
    });
    S.score += 75;
    if (crate.loot === 'heal' || crate.loot === 'grenade') {
      S.pickups.push({
        id: S.nextEntityId++,
        kind: crate.loot,
        x: crate.x,
        y: crate.y - 26,
        vx: dir * 65,
        vy: -310,
        bob: 0,
      });
    } else {
      addCallout(S, '+150', crate.x, crate.y - 72, '#ffcf5c', 0.9);
      S.score += 150;
    }
  }
}

function damageEnemy(S, enemy, opts, events) {
  if (enemy.state === 'dead') return;
  const {
    dmg,
    kbX = 140,
    launchVy = 0,
    heavy = false,
    isCounter = false,
    pullToPlayer = false,
    baseScore = 40,
    hitCount = 1,
    dir = 1,
  } = opts;

  enemy.hp -= dmg;
  enemy.flashTimer = 0.14;
  enemy.counterWindow = 0;
  enemy.counterAlertFired = false;

  const wasAirborne = !enemy.onGround || enemy.y < GROUND_Y - 14;
  if (wasAirborne) {
    enemy.juggled = true;
    enemy.juggleHits += 1;
    S.totalJuggles += 1;
    // Keep juggled enemy aloft for iconic Shank 2 aerial chains!
    enemy.vy = launchVy < 0 ? Math.min(launchVy, -480) : -460;
    enemy.vx = pullToPlayer ? (S.player.x + S.player.dir * 86 - enemy.x) * 4.4 : dir * Math.min(kbX, 130);
    S.juggleBanner = {
      count: enemy.juggleHits,
      x: enemy.x,
      y: enemy.y - enemy.h - 54,
      timer: 1.2,
      pop: 1.0,
    };
  } else if (launchVy < -420 && (!enemy.isBoss || isCounter)) {
    // Ground launcher pops them high into the sky!
    enemy.onGround = false;
    enemy.juggled = true;
    enemy.juggleHits = 1;
    enemy.vy = enemy.isBoss ? launchVy * 0.45 : launchVy;
    enemy.vx = dir * kbX * 0.65;
  } else if (pullToPlayer) {
    const targetX = S.player.x + S.player.dir * 86;
    enemy.vx = clamp((targetX - enemy.x) * 4.8, -680, 680);
    enemy.vy = enemy.isBoss ? -110 : -260;
    enemy.onGround = false;
  } else {
    enemy.vx = dir * (enemy.isBoss ? kbX * 0.45 : kbX);
    if (heavy && !enemy.isBoss) {
      enemy.vy = -210;
      enemy.onGround = false;
    }
  }

  registerComboHit(S, baseScore + (wasAirborne ? enemy.juggleHits * 30 : 0), hitCount);

  // Comic blood & white spark bursts
  spawnParticles(S, enemy.x, enemy.y - enemy.h * 0.56, heavy || isCounter ? 20 : 10, {
    color: '#d91e26',
    color2: '#ffffff',
    speedMin: 120,
    speedMax: heavy || isCounter ? 490 : 320,
    sizeMin: 4,
    sizeMax: heavy || isCounter ? 10 : 7,
    baseAngle: dir > 0 ? -0.35 : Math.PI + 0.35,
    spread: 1.6,
  });

  if (heavy || isCounter || enemy.hp <= 0) {
    addSplat(S, enemy.x + dir * 22, heavy || isCounter ? 36 : 22);
  }

  if (enemy.hp <= 0) {
    enemy.hp = 0;
    enemy.state = 'dead';
    enemy.deadTimer = 0.85;
    enemy.vy = enemy.onGround ? -380 : Math.min(enemy.vy, -320);
    enemy.vx = dir * 320;
    enemy.onGround = false;
    S.kills += 1;
    // Reward kills with bonus score and faster grenade recharge!
    const bonus = registerComboHit(S, enemy.scoreValue, 0);
    addCallout(S, enemy.isBoss ? 'BOSS SLAIN!' : `+${bonus}`, enemy.x, enemy.y - enemy.h - 14, '#ffcf5c', enemy.isBoss ? 1.45 : 1.0);
    if (S.player.grenades < S.player.maxGrenades) {
      S.player.grenadeRecharge += 1.6;
    }
    S.hitstop = Math.max(S.hitstop, enemy.isBoss ? 0.14 : 0.055);
    S.shakeMag = Math.max(S.shakeMag, enemy.isBoss ? 22 : 10);
    events.push({ type: 'enemy_hit', heavy: true, juggle: enemy.juggleHits });
  } else {
    if (isCounter && enemy.isBoss) {
      enemy.state = 'stunned';
      enemy.stunTimer = 1.4;
    } else if (!enemy.isBoss || heavy || isCounter) {
      enemy.state = 'hurt';
      enemy.stateTimer = enemy.isBoss ? 0.24 : 0.36;
    }
    S.hitstop = Math.max(S.hitstop, isCounter ? 0.095 : heavy ? 0.055 : 0.025);
    S.shakeMag = Math.max(S.shakeMag, isCounter ? 16 : heavy ? 9 : 4.5);
    events.push({ type: 'enemy_hit', heavy: heavy || isCounter, juggle: enemy.juggleHits });
  }
}

function triggerKnifeAttack(S, events) {
  const p = S.player;
  p.action = 'knife';
  p.attackId = S.nextAttackId++;
  const step = p.knifeComboWindow > 0 ? (p.knifeCombo + 1) % 4 : 0;
  p.knifeCombo = step;
  p.knifeComboWindow = 0.48;
  p.actionDur = step === 3 ? 0.25 : 0.18;
  p.actionTimer = p.actionDur;
  p.queuedAction = null;

  if (p.onGround) {
    p.vx = p.dir * (step === 3 ? 260 : 145);
  } else {
    // Iconic Shank 2 mid-air juggle hang-lift!
    p.vy = Math.min(p.vy, -155);
    p.vx = p.dir * 130;
  }

  S.slashes.push({
    kind: 'knife',
    step,
    x: p.x + p.dir * 34,
    y: p.y - 58,
    dir: p.dir,
    radius: step === 3 ? 88 : 68,
    t: 0,
    dur: 0.16,
  });
  events.push({ type: 'knife', step });
}

function triggerMacheteAttack(S, events) {
  const p = S.player;
  p.action = 'machete';
  p.attackId = S.nextAttackId++;
  p.actionDur = p.onGround ? 0.34 : 0.29;
  p.actionTimer = p.actionDur;
  p.queuedAction = null;

  if (p.onGround) {
    p.vx = p.dir * 210;
  } else {
    p.vy = Math.min(p.vy, -180);
    p.vx = p.dir * 150;
  }

  S.slashes.push({
    kind: p.onGround ? 'launcher' : 'machete',
    x: p.x + p.dir * 42,
    y: p.y - 62,
    dir: p.dir,
    radius: 126,
    t: 0,
    dur: 0.26,
  });
  events.push({ type: 'machete', launcher: p.onGround });
}

function triggerCounterOrWhip(S, events) {
  const p = S.player;
  const counterTarget = findCounterableEnemy(S);

  if (counterTarget) {
    // STYLISH SLOW-MO COUNTER TAKEDOWN!
    p.dir = counterTarget.x >= p.x ? 1 : -1;
    p.x = clamp(counterTarget.x - p.dir * 66, S.arenaMinX + 20, S.arenaMaxX - 20);
    p.y = Math.min(p.y, counterTarget.y);
    p.vx = p.dir * 120;
    p.vy = 0;
    p.action = 'counter';
    p.actionDur = 0.34;
    p.actionTimer = 0.34;
    p.attackId = S.nextAttackId++;
    p.invulnTimer = 0.65;
    p.hp = Math.min(p.maxHp, p.hp + 10);
    p.queuedAction = null;

    S.totalCounters += 1;
    S.slowMoTimer = 0.38;
    S.counterFlashTimer = 0.28;
    S.cameraZoomTarget = 1.13;

    S.slashes.push({
      kind: 'counter',
      x: counterTarget.x,
      y: counterTarget.y - 62,
      dir: p.dir,
      radius: 146,
      t: 0,
      dur: 0.32,
    });

    damageEnemy(
      S,
      counterTarget,
      {
        dmg: counterTarget.isBoss ? 56 : 48,
        kbX: 160,
        launchVy: -820,
        heavy: true,
        isCounter: true,
        baseScore: 350,
        hitCount: 3,
        dir: p.dir,
      },
      events
    );

    addCallout(S, 'COUNTER!', counterTarget.x, counterTarget.y - counterTarget.h - 40, '#ff2d36', 1.45, '+350');
    events.push({ type: 'counter' });
    return;
  }

  // Otherwise: CHAIN-WHIP LASH (yanks enemies in & extends JUGGLE chains!)
  p.action = 'whip';
  p.attackId = S.nextAttackId++;
  p.actionDur = 0.3;
  p.actionTimer = 0.3;
  p.queuedAction = null;
  p.whipEndX = p.x + p.dir * 250;
  p.whipEndY = p.y - 66;
  if (!p.onGround) {
    p.vy = Math.min(p.vy, -135);
  } else {
    p.vx *= 0.25;
  }

  S.slashes.push({
    kind: 'whip',
    x: p.x + p.dir * 26,
    y: p.y - 62,
    endX: p.whipEndX,
    endY: p.whipEndY,
    dir: p.dir,
    radius: 245,
    t: 0,
    dur: 0.24,
  });
  events.push({ type: 'whip' });
}

function triggerGrenadeToss(S, events) {
  const p = S.player;
  if (p.grenades <= 0) return;
  p.grenades -= 1;
  p.action = 'grenade';
  p.actionDur = 0.22;
  p.actionTimer = 0.22;
  p.queuedAction = null;

  S.grenades.push({
    id: S.nextEntityId++,
    x: p.x + p.dir * 28,
    y: p.y - 68,
    vx: p.dir * 455 + p.vx * 0.25,
    vy: -435,
    rot: 0,
    fuse: 0.82,
    bounced: false,
  });
  events.push({ type: 'grenade_toss' });
}

function explodeGrenade(S, g, events) {
  events.push({ type: 'grenade_blast' });
  S.shakeMag = Math.max(S.shakeMag, 19);
  S.hitstop = Math.max(S.hitstop, 0.05);

  S.slashes.push({
    kind: 'explosion',
    x: g.x,
    y: g.y - 16,
    dir: 1,
    radius: 175,
    t: 0,
    dur: 0.34,
  });

  spawnParticles(S, g.x, g.y - 14, 34, {
    color: '#ff9624',
    color2: '#fff4d6',
    speedMin: 140,
    speedMax: 580,
    sizeMin: 5,
    sizeMax: 14,
    gravity: 640,
    lifeMin: 0.25,
    lifeMax: 0.65,
  });
  spawnParticles(S, g.x, g.y - 18, 16, {
    color: '#1b110d',
    color2: '#d91e26',
    speedMin: 60,
    speedMax: 260,
    sizeMin: 9,
    sizeMax: 19,
    gravity: -120,
    lifeMin: 0.35,
    lifeMax: 0.72,
    shape: 'smoke',
  });

  const blastR = 190;
  for (const e of S.enemies) {
    if (e.state === 'dead') continue;
    const dx = e.x - g.x;
    const dy = (e.y - e.h * 0.5) - g.y;
    if (Math.hypot(dx, dy) <= blastR) {
      damageEnemy(
        S,
        e,
        {
          dmg: 52,
          kbX: 250,
          launchVy: -740,
          heavy: true,
          baseScore: 120,
          hitCount: 2,
          dir: dx >= 0 ? 1 : -1,
        },
        events
      );
    }
  }

  for (const c of S.crates) {
    if (!c.broken && Math.abs(c.x - g.x) <= blastR) {
      c.hp = 1;
      damageCrate(S, c, c.x >= g.x ? 1 : -1, events);
    }
  }
}

function processActivePlayerHitbox(S, events) {
  const p = S.player;
  const elapsed = p.actionDur - p.actionTimer;

  if (p.action === 'knife') {
    if (elapsed < 0.035 || elapsed > 0.145) return;
    const reach = p.knifeCombo === 3 ? 116 : 98;
    const minX = p.dir > 0 ? p.x - 16 : p.x - reach;
    const maxX = p.dir > 0 ? p.x + reach : p.x + 16;

    for (const e of S.enemies) {
      if (e.state === 'dead' || e.hitByAttackId === p.attackId) continue;
      if (e.x + e.w * 0.45 >= minX && e.x - e.w * 0.45 <= maxX && Math.abs((e.y - e.h * 0.5) - (p.y - 56)) <= 92) {
        e.hitByAttackId = p.attackId;
        const isFinisher = p.knifeCombo === 3;
        damageEnemy(
          S,
          e,
          {
            dmg: isFinisher ? 20 : 14,
            kbX: isFinisher ? 210 : 95,
            launchVy: !p.onGround ? -470 : isFinisher ? -320 : 0,
            heavy: isFinisher,
            baseScore: isFinisher ? 65 : 40,
            hitCount: 1,
            dir: p.dir,
          },
          events
        );
      }
    }
    for (const c of S.crates) {
      if (!c.broken && c.hitByAttackId !== p.attackId && c.x + 30 >= minX && c.x - 30 <= maxX && Math.abs(c.y - p.y) <= 90) {
        c.hitByAttackId = p.attackId;
        damageCrate(S, c, p.dir, events);
      }
    }
  } else if (p.action === 'machete') {
    if (elapsed < 0.055 || elapsed > 0.22) return;
    const reach = 152;
    const minX = p.dir > 0 ? p.x - 34 : p.x - reach;
    const maxX = p.dir > 0 ? p.x + reach : p.x + 34;

    for (const e of S.enemies) {
      if (e.state === 'dead' || e.hitByAttackId === p.attackId) continue;
      if (e.x + e.w * 0.5 >= minX && e.x - e.w * 0.5 <= maxX && Math.abs((e.y - e.h * 0.5) - (p.y - 62)) <= 130) {
        e.hitByAttackId = p.attackId;
        damageEnemy(
          S,
          e,
          {
            dmg: 28,
            kbX: 145,
            launchVy: p.onGround ? -800 : -530,
            heavy: true,
            baseScore: 90,
            hitCount: 1,
            dir: p.dir,
          },
          events
        );
        if (p.onGround && !e.isBoss && e.state !== 'dead') {
          addCallout(S, 'LAUNCH!', e.x, e.y - e.h - 28, '#fff4d6', 1.05);
        }
      }
    }
    for (const c of S.crates) {
      if (!c.broken && c.hitByAttackId !== p.attackId && c.x + 32 >= minX && c.x - 32 <= maxX && Math.abs(c.y - p.y) <= 105) {
        c.hitByAttackId = p.attackId;
        c.hp = 1;
        damageCrate(S, c, p.dir, events);
      }
    }
  } else if (p.action === 'whip') {
    if (elapsed < 0.05 || elapsed > 0.19) return;
    const reach = 260;
    const minX = p.dir > 0 ? p.x - 10 : p.x - reach;
    const maxX = p.dir > 0 ? p.x + reach : p.x + 10;

    for (const e of S.enemies) {
      if (e.state === 'dead' || e.hitByAttackId === p.attackId) continue;
      if (e.x + e.w * 0.45 >= minX && e.x - e.w * 0.45 <= maxX && Math.abs((e.y - e.h * 0.5) - (p.y - 64)) <= 120) {
        e.hitByAttackId = p.attackId;
        damageEnemy(
          S,
          e,
          {
            dmg: 18,
            kbX: 80,
            launchVy: !e.onGround ? -540 : -260,
            heavy: false,
            pullToPlayer: true,
            baseScore: 70,
            hitCount: 1,
            dir: p.dir,
          },
          events
        );
      }
    }
    for (const c of S.crates) {
      if (!c.broken && c.hitByAttackId !== p.attackId && c.x + 30 >= minX && c.x - 30 <= maxX && Math.abs(c.y - p.y) <= 95) {
        c.hitByAttackId = p.attackId;
        damageCrate(S, c, p.dir, events);
      }
    }
  }
}

function hurtPlayer(S, dmg, knockDir, events) {
  const p = S.player;
  if (p.invulnTimer > 0 || p.action === 'dead' || S.status !== 'playing') return;
  p.hp = Math.max(0, p.hp - dmg);
  p.invulnTimer = 0.72;
  p.flashTimer = 0.22;
  p.vx = knockDir * 280;
  p.vy = -240;
  p.onGround = false;
  p.action = p.hp <= 0 ? 'dead' : 'hurt';
  p.actionDur = 0.28;
  p.actionTimer = 0.28;

  S.comboCount = 0;
  S.comboTimer = 0;
  S.shakeMag = Math.max(S.shakeMag, 12);
  S.hitstop = Math.max(S.hitstop, 0.045);

  spawnParticles(S, p.x, p.y - 60, 14, {
    color: '#d91e26',
    color2: '#ffcf5c',
    speedMin: 120,
    speedMax: 350,
  });

  events.push({ type: 'player_hurt' });

  if (p.hp <= 0) {
    S.status = 'defeat';
    S.cause = `Overwhelmed in ${S.zone.name} with ${S.score.toLocaleString()} pts.`;
    events.push({ type: 'defeat' });
  }
}

function updateEnemies(S, dt, events) {
  const p = S.player;

  for (const e of S.enemies) {
    e.animTime += dt;
    if (e.flashTimer > 0) e.flashTimer = Math.max(0, e.flashTimer - dt);

    if (e.state === 'dead') {
      e.deadTimer -= dt;
      e.vy += GRAVITY * dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.y >= GROUND_Y) {
        e.y = GROUND_Y;
        e.vy = 0;
        e.vx *= 0.8;
      }
      continue;
    }

    // Physics & Aerial Juggle Gravity
    if (!e.onGround) {
      const airGrav = e.juggled && e.vy > -120 ? GRAVITY * 0.76 : GRAVITY;
      e.vy += airGrav * dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vx *= Math.pow(0.28, dt);
      if (e.y >= GROUND_Y) {
        e.y = GROUND_Y;
        if (e.juggled && Math.abs(e.vy) > 480) {
          // Crisp ground bounce!
          e.vy = -210;
          e.juggled = false;
          S.shakeMag = Math.max(S.shakeMag, 4);
        } else {
          e.vy = 0;
          e.onGround = true;
          e.juggled = false;
          e.juggleHits = 0;
        }
      }
    } else {
      e.x += e.vx * dt;
      e.vx *= Math.pow(0.002, dt);
    }

    e.x = clamp(e.x, S.arenaMinX + 26, S.arenaMaxX - 26);

    // Boss Phase 2 enrage check
    if (e.isBoss && !e.phase2Triggered && e.hp <= e.maxHp * 0.5) {
      e.phase2Triggered = true;
      e.speed = 215;
      addCallout(S, 'CHAINSAW FURY!', e.x, e.y - e.h - 46, '#ff3b30', 1.35);
      events.push({ type: 'boss_roar' });
      // Spawn one flanking cartel thug
      const flankX = p.x > (S.arenaMinX + S.arenaMaxX) * 0.5 ? S.arenaMinX + 70 : S.arenaMaxX - 70;
      S.enemies.push(makeEnemy({ type: 'thug', x: flankX, dir: p.x > flankX ? 1 : -1 }, S.nextEntityId++));
    }

    if (!e.onGround) continue;

    if (e.state === 'stunned') {
      e.stunTimer -= dt;
      if (e.stunTimer <= 0) {
        e.state = 'approach';
        e.attackCooldown = 0.85;
      }
      continue;
    }

    if (e.state === 'hurt') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.state = 'approach';
      }
      continue;
    }

    const dx = p.x - e.x;
    const absDx = Math.abs(dx);
    if (e.state !== 'attack' && e.state !== 'rush') {
      e.dir = dx >= 0 ? 1 : -1;
    }

    if (e.attackCooldown > 0) e.attackCooldown -= dt;

    if (e.state === 'idle' || e.state === 'approach') {
      const desiredRange = e.isBoss ? 115 : e.reach - 10;
      if (absDx > desiredRange) {
        e.state = 'approach';
        e.vx = e.dir * e.speed;
      } else {
        e.vx *= 0.6;
        if (e.attackCooldown <= 0 && S.status === 'playing') {
          // Decide heavy counterable strike vs quick jab (frequent ! counters!)
          e.attackIndex += 1;
          const wantsHeavy = e.isBoss || e.type === 'butcher' || e.attackIndex % 2 === 1;
          e.isHeavyAttack = wantsHeavy;
          e.state = 'windup';
          e.stateTimer = wantsHeavy ? e.windupDur : 0.42;
          e.counterWindow = wantsHeavy ? e.windupDur + 0.08 : 0;
          e.didHitThisSwing = false;
          if (wantsHeavy) {
            e.counterAlertFired = true;
            events.push({ type: 'counter_alert' });
          }
        }
      }

      // Boss mid-range Chainsaw Bull-Rush trigger (with clear ! counter prompt!)
      if (e.isBoss && absDx >= 175 && absDx <= 520 && e.attackCooldown <= 0 && S.status === 'playing') {
        e.isHeavyAttack = true;
        e.state = 'windup';
        e.stateTimer = 0.88;
        e.counterWindow = 0.96;
        e.didHitThisSwing = false;
        e.attackIndex += 1;
        events.push({ type: 'counter_alert' });
      }
    } else if (e.state === 'windup') {
      e.vx *= 0.5;
      e.stateTimer -= dt;
      if (e.counterWindow > 0) e.counterWindow = Math.max(0, e.counterWindow - dt);
      if (e.stateTimer <= 0) {
        if (e.isBoss && absDx > 140) {
          e.state = 'rush';
          e.stateTimer = 0.52;
          e.counterWindow = 0.34; // Still counterable during early rush!
          e.vx = e.dir * (e.phase2Triggered ? 570 : 490);
          events.push({ type: 'boss_roar' });
        } else {
          e.state = 'attack';
          e.stateTimer = 0.24;
          e.vx = e.dir * (e.isHeavyAttack ? 230 : 120);
        }
      }
    } else if (e.state === 'rush') {
      e.stateTimer -= dt;
      if (e.counterWindow > 0) e.counterWindow = Math.max(0, e.counterWindow - dt);
      e.x += e.vx * dt;
      if (!e.didHitThisSwing && Math.abs(p.x - e.x) <= 78 && Math.abs(p.y - e.y) <= 95) {
        e.didHitThisSwing = true;
        hurtPlayer(S, e.heavyDmg, e.dir, events);
      }
      if (e.stateTimer <= 0) {
        e.state = 'approach';
        e.attackCooldown = e.phase2Triggered ? 0.9 : 1.25;
        e.counterWindow = 0;
      }
    } else if (e.state === 'attack') {
      e.stateTimer -= dt;
      if (e.counterWindow > 0) e.counterWindow = Math.max(0, e.counterWindow - dt);
      if (!e.didHitThisSwing && e.stateTimer <= 0.17) {
        const hitDist = e.reach + 14;
        const inFront = (p.x - e.x) * e.dir >= -18 && Math.abs(p.x - e.x) <= hitDist;
        if (inFront && Math.abs(p.y - e.y) <= 88) {
          e.didHitThisSwing = true;
          hurtPlayer(S, e.isHeavyAttack ? e.heavyDmg : e.dmg, e.dir, events);
        }
      }
      if (e.stateTimer <= 0) {
        e.state = 'approach';
        e.attackCooldown = e.isBoss ? (e.phase2Triggered ? 0.85 : 1.15) : 0.95 + S.rng() * 0.45;
        e.counterWindow = 0;
      }
    }
  }

  // Remove fully expired dead bodies
  S.enemies = S.enemies.filter((e) => e.state !== 'dead' || e.deadTimer > 0);
}

export function stepSimulation(S, input, rawDt = FIXED_DT) {
  const events = [];
  S.elapsedSec += rawDt;

  // Hitstop freeze frame for graphic-novel impact feel
  if (S.hitstop > 0) {
    S.hitstop = Math.max(0, S.hitstop - rawDt);
    S.shakeMag = Math.max(0, S.shakeMag - rawDt * 24);
    return events;
  }

  // Slow-mo counter dilation
  if (S.slowMoTimer > 0) {
    S.slowMoTimer = Math.max(0, S.slowMoTimer - rawDt);
    S.timeScale = 0.24;
    if (S.slowMoTimer <= 0) {
      S.timeScale = 1;
      S.cameraZoomTarget = 1;
    }
  } else {
    S.timeScale = 1;
    S.cameraZoomTarget = 1;
  }

  const dt = rawDt * S.timeScale;
  const p = S.player;

  // Smooth camera zoom & shake decay
  S.cameraZoom += (S.cameraZoomTarget - S.cameraZoom) * Math.min(1, rawDt * 12);
  S.shakeMag = Math.max(0, S.shakeMag - rawDt * 42);
  if (S.counterFlashTimer > 0) S.counterFlashTimer = Math.max(0, S.counterFlashTimer - rawDt);

  // Smooth HP lag bar
  if (p.hpLag > p.hp) {
    p.hpLag = Math.max(p.hp, p.hpLag - rawDt * 38);
  } else {
    p.hpLag = p.hp;
  }

  // Combo timer decay
  if (S.comboCount > 0) {
    S.comboTimer -= rawDt;
    S.comboPop = Math.max(0, S.comboPop - rawDt * 5.2);
    if (S.comboTimer <= 0) {
      S.comboCount = 0;
      S.comboTimer = 0;
    }
  }

  if (S.juggleBanner.timer > 0) {
    S.juggleBanner.timer = Math.max(0, S.juggleBanner.timer - rawDt);
    S.juggleBanner.pop = Math.max(0, S.juggleBanner.pop - rawDt * 5.5);
  }

  // Grenade recharge
  if (p.grenades < p.maxGrenades && S.status === 'playing') {
    p.grenadeRecharge += dt;
    if (p.grenadeRecharge >= GRENADE_RECHARGE_SEC) {
      p.grenadeRecharge -= GRENADE_RECHARGE_SEC;
      p.grenades += 1;
    }
  }

  // Zone clear auto-advance transition
  if (S.status === 'zone_clear') {
    S.zoneClearTimer -= rawDt;
    if (S.zoneClearTimer <= 0) {
      const nextIdx = S.zoneIndex + 1;
      if (nextIdx < ZONES.length) {
        loadZoneIntoState(S, nextIdx, { resetScore: false, preserveHp: true });
        events.push({ type: 'zone_entered', zone: S.zone });
      } else {
        S.status = 'victory';
        S.cleared = true;
        S.cause = `El Carnicero crushed! Final score: ${S.score.toLocaleString()} (${S.maxCombo} max hits, ${S.totalCounters} counters).`;
        events.push({ type: 'victory' });
      }
    }
    return events;
  }

  // Rising edge input detection
  const justDown = Boolean(input.down) && !S.prevInput.down;
  const justJump = Boolean(input.jump) && !S.prevInput.jump;
  const justKnife = Boolean(input.knife) && !S.prevInput.knife;
  const justMachete = Boolean(input.machete) && !S.prevInput.machete;
  const justCounter = Boolean(input.counter) && !S.prevInput.counter;
  const justGrenade = Boolean(input.grenade) && !S.prevInput.grenade;

  S.prevInput.down = Boolean(input.down);
  S.prevInput.jump = Boolean(input.jump);
  S.prevInput.knife = Boolean(input.knife);
  S.prevInput.machete = Boolean(input.machete);
  S.prevInput.counter = Boolean(input.counter);
  S.prevInput.grenade = Boolean(input.grenade);

  if (S.status === 'playing') {
    p.animTime += dt;
    p.bandanaPhase += dt * (Math.abs(p.vx) > 40 ? 14 : 6.5);
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.flashTimer > 0) p.flashTimer = Math.max(0, p.flashTimer - dt);
    if (p.knifeComboWindow > 0) p.knifeComboWindow = Math.max(0, p.knifeComboWindow - dt);
    if (p.jumpBuffer > 0) p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
    if (p.counterBuffer > 0) p.counterBuffer = Math.max(0, p.counterBuffer - dt);
    if (justJump) p.jumpBuffer = 0.13;
    if (justCounter) p.counterBuffer = 0.18;

    const moveAxis = (input.right ? 1 : 0) - (input.left ? 1 : 0);

    // Queue next attack during end of current attack for fluid combos
    const inAttack = p.action === 'knife' || p.action === 'machete' || p.action === 'whip' || p.action === 'counter' || p.action === 'grenade';

    // Counter always has instant cancel priority when an enemy flashes ! (including Counter-Duck via Down!)
    const canRevengeCounter = p.action !== 'dead' && (p.action !== 'hurt' || p.actionTimer <= 0.15);
    if ((p.counterBuffer > 0 || justDown) && findCounterableEnemy(S) && canRevengeCounter) {
      p.counterBuffer = 0;
      p.crouching = false;
      triggerCounterOrWhip(S, events);
    } else if (inAttack) {
      p.crouching = false;
      if (justKnife) p.queuedAction = 'knife';
      else if (justMachete) p.queuedAction = 'machete';
      else if (justCounter) p.queuedAction = 'counter';
      else if (justGrenade) p.queuedAction = 'grenade';

      p.actionTimer -= dt;
      processActivePlayerHitbox(S, events);

      // Early cancel out of knife chains or after machete launch into jump!
      const canJumpCancel = p.action === 'machete' && p.onGround && p.actionTimer < 0.15 && p.jumpBuffer > 0;
      const canChainCancel = p.action === 'knife' && p.actionTimer < 0.06 && p.queuedAction;

      if (canJumpCancel) {
        p.action = 'jump';
        p.actionTimer = 0;
        p.vy = JUMP_VEL;
        p.onGround = false;
        p.jumpBuffer = 0;
        events.push({ type: 'jump' });
      } else if (canChainCancel || p.actionTimer <= 0) {
        const nextAct = p.queuedAction;
        p.action = p.onGround ? 'idle' : 'jump';
        p.actionTimer = 0;
        if (moveAxis !== 0) p.dir = moveAxis;
        if (nextAct === 'knife') triggerKnifeAttack(S, events);
        else if (nextAct === 'machete') triggerMacheteAttack(S, events);
        else if (nextAct === 'counter') triggerCounterOrWhip(S, events);
        else if (nextAct === 'grenade') triggerGrenadeToss(S, events);
      }
    } else if (p.action === 'hurt') {
      p.crouching = false;
      p.actionTimer -= dt;
      if (p.actionTimer <= 0) {
        p.action = p.onGround ? 'idle' : 'jump';
      }
    } else if (p.action !== 'dead') {
      if (moveAxis !== 0) p.dir = moveAxis;

      if (justCounter) {
        p.crouching = false;
        triggerCounterOrWhip(S, events);
      } else if (justGrenade && p.grenades > 0) {
        p.crouching = false;
        triggerGrenadeToss(S, events);
      } else if (justMachete) {
        p.crouching = false;
        triggerMacheteAttack(S, events);
      } else if (justKnife) {
        p.crouching = false;
        triggerKnifeAttack(S, events);
      } else if (p.onGround && input.down && p.jumpBuffer <= 0) {
        p.crouching = true;
        p.action = 'crouch';
        p.vx *= Math.pow(0.002, dt);
        if (Math.abs(p.vx) < 8) p.vx = 0;
      } else {
        p.crouching = false;
        const targetVx = moveAxis * MOVE_SPEED;
        const accel = p.onGround ? 18 : 11;
        p.vx += (targetVx - p.vx) * Math.min(1, dt * accel);
        if (Math.abs(p.vx) < 6 && moveAxis === 0) p.vx = 0;

        if (p.jumpBuffer > 0 && (p.onGround || p.coyoteTimer > 0)) {
          p.vy = JUMP_VEL;
          p.onGround = false;
          p.coyoteTimer = 0;
          p.jumpBuffer = 0;
          p.action = 'jump';
          events.push({ type: 'jump' });
        } else if (p.onGround) {
          p.action = Math.abs(p.vx) > 25 ? 'run' : 'idle';
        } else {
          p.action = 'jump';
        }
      }
    }

    // Player gravity & ground collision (with Down fast-fall)
    const wasOnGround = p.onGround;
    if (p.onGround) {
      p.coyoteTimer = 0.1;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
      const isAirSlash = (p.action === 'knife' || p.action === 'machete' || p.action === 'whip') && p.vy > -100;
      const fastFall = input.down && p.vy > -180 ? GRAVITY * 1.15 : 0;
      p.vy = Math.min(1180, p.vy + ((isAirSlash ? AIR_ATTACK_GRAVITY : GRAVITY) + fastFall) * dt);
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    if (p.y >= GROUND_Y) {
      p.y = GROUND_Y;
      p.vy = 0;
      p.onGround = true;
      if (!wasOnGround) {
        events.push({ type: 'land' });
        spawnParticles(S, p.x, GROUND_Y, 6, {
          color: '#9e7c52',
          color2: '#5c4128',
          speedMin: 40,
          speedMax: 140,
          sizeMin: 3,
          sizeMax: 6,
          gravity: 340,
          lifeMin: 0.16,
          lifeMax: 0.32,
          shape: 'smoke',
        });
      }
    }

    p.x = clamp(p.x, S.arenaMinX + 24, S.arenaMaxX - 24);
  }

  // Delayed spawns inside active wave
  if (S.pendingSpawns.length > 0 && S.status === 'playing') {
    for (let i = S.pendingSpawns.length - 1; i >= 0; i--) {
      S.pendingSpawns[i].timer -= dt;
      if (S.pendingSpawns[i].timer <= 0) {
        const sp = S.pendingSpawns.splice(i, 1)[0];
        const e = makeEnemy(sp, S.nextEntityId++);
        S.enemies.push(e);
        if (e.isBoss && !S.bossIntroShown) {
          S.bossIntroShown = true;
          events.push({ type: 'boss_spawn', label: e.label });
        }
      }
    }
  }

  // Check boss intro immediately if boss is already spawned
  if (!S.bossIntroShown && S.enemies.some((e) => e.isBoss)) {
    S.bossIntroShown = true;
    events.push({ type: 'boss_spawn', label: 'EL CARNICERO' });
  }

  // Update Enemies
  updateEnemies(S, dt, events);

  // Update Frag Grenades
  for (let i = S.grenades.length - 1; i >= 0; i--) {
    const g = S.grenades[i];
    g.fuse -= dt;
    g.vy += GRAVITY * 0.85 * dt;
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    g.rot += g.vx * 0.025 * dt;

    // Fuse spark particle
    if (S.rng() < 0.65) {
      spawnParticles(S, g.x, g.y - 6, 1, {
        color: '#ffcf5c',
        color2: '#ff4824',
        speedMin: 30,
        speedMax: 100,
        sizeMin: 2,
        sizeMax: 4,
        gravity: 220,
        lifeMin: 0.1,
        lifeMax: 0.2,
      });
    }

    if (g.y >= GROUND_Y - 8) {
      g.y = GROUND_Y - 8;
      if (!g.bounced) {
        g.bounced = true;
        g.vy = -210;
        g.vx *= 0.56;
      } else {
        g.vy = 0;
        g.vx *= 0.82;
      }
    }

    // Direct hit against any enemy detonates immediately!
    let hitEnemy = false;
    for (const e of S.enemies) {
      if (e.state === 'dead') continue;
      if (Math.abs(e.x - g.x) <= e.w * 0.52 && g.y >= e.y - e.h && g.y <= e.y) {
        hitEnemy = true;
        break;
      }
    }

    if (hitEnemy || g.fuse <= 0) {
      explodeGrenade(S, g, events);
      S.grenades.splice(i, 1);
    }
  }

  // Update Crates shake
  for (const c of S.crates) {
    if (c.shake > 0) c.shake = Math.max(0, c.shake - dt);
  }

  // Update Pickups
  for (let i = S.pickups.length - 1; i >= 0; i--) {
    const pk = S.pickups[i];
    pk.bob += dt * 5;
    if (pk.y < GROUND_Y - 14 || pk.vy < 0) {
      pk.vy += GRAVITY * 0.8 * dt;
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      if (pk.y >= GROUND_Y - 14) {
        pk.y = GROUND_Y - 14;
        pk.vy = 0;
        pk.vx = 0;
      }
    }
    if (Math.abs(pk.x - p.x) <= 58 && Math.abs(pk.y - (p.y - 44)) <= 76) {
      if (pk.kind === 'heal') {
        p.hp = Math.min(p.maxHp, p.hp + 30);
        addCallout(S, '+30 HP', pk.x, pk.y - 36, '#7ce063', 1.05);
      } else if (pk.kind === 'grenade') {
        p.grenades = Math.min(p.maxGrenades, p.grenades + 2);
        addCallout(S, '+2 GRENADES', pk.x, pk.y - 36, '#ffcf5c', 1.05);
      }
      events.push({ type: 'pickup' });
      S.pickups.splice(i, 1);
    }
  }

  // Update Wave / Zone Progression
  if (S.status === 'playing') {
    const aliveEnemies = S.enemies.filter((e) => e.state !== 'dead').length + S.pendingSpawns.length;
    if (S.waveActive && aliveEnemies === 0) {
      S.waveActive = false;
      S.waveCleared = true;
      const nextWaveIdx = S.waveIndex + 1;
      if (nextWaveIdx < S.zone.waves.length) {
        // Unlock yard forward!
        S.arenaMinX = 40;
        S.arenaMaxX = S.zone.width - 40;
        S.goArrowTimer = 4.0;
        addCallout(S, 'ADVANCE →', p.x + 90, p.y - 140, '#ffcf5c', 1.25);
      } else {
        // Zone completely cleared!
        if (S.zoneIndex === ZONES.length - 1) {
          S.status = 'victory';
          S.cleared = true;
          S.cause = `El Carnicero crushed! Score ${S.score.toLocaleString()} · Max Combo ${S.maxCombo} · ${S.totalCounters} Counters.`;
          events.push({ type: 'victory' });
        } else {
          S.status = 'zone_clear';
          S.zoneClearTimer = 2.0;
          S.score += 500;
          events.push({ type: 'zone_clear', zone: S.zone });
        }
      }
    } else if (!S.waveActive && S.waveCleared) {
      if (S.goArrowTimer > 0) S.goArrowTimer = Math.max(0, S.goArrowTimer - dt);
      const nextWave = S.zone.waves[S.waveIndex + 1];
      if (nextWave && p.x >= nextWave.triggerX) {
        activateWave(S, S.waveIndex + 1);
        S.goArrowTimer = 0;
      }
    }
  }

  // Update Slashes, Particles & Callouts (real-time-ish so FX stay juicy during slow-mo)
  for (let i = S.slashes.length - 1; i >= 0; i--) {
    S.slashes[i].t += rawDt * (S.slowMoTimer > 0 ? 0.55 : 1);
    if (S.slashes[i].t >= S.slashes[i].dur) S.slashes.splice(i, 1);
  }

  for (let i = S.particles.length - 1; i >= 0; i--) {
    const pt = S.particles[i];
    pt.life -= dt;
    pt.vy += pt.gravity * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.rot += pt.vrot * dt;
    if (pt.y > GROUND_Y + 6 && pt.gravity > 0) {
      pt.y = GROUND_Y + 6;
      pt.vy *= -0.25;
      pt.vx *= 0.65;
    }
    if (pt.life <= 0) S.particles.splice(i, 1);
  }

  for (let i = S.callouts.length - 1; i >= 0; i--) {
    const co = S.callouts[i];
    co.life -= rawDt;
    co.y += co.vy * rawDt;
    co.vy *= Math.pow(0.18, rawDt);
    if (co.life <= 0) S.callouts.splice(i, 1);
  }

  // Smooth Camera Follow inside Zone
  const idealCam = clamp(p.x - WORLD_W * 0.34, 0, Math.max(0, S.zone.width - WORLD_W));
  S.cameraX += (idealCam - S.cameraX) * Math.min(1, rawDt * 7.5);

  return events;
}
