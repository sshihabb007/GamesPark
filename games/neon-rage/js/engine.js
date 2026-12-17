// Neon Rage 4 — Deterministic 2.5D Belt-Scroller Simulation Engine
// Handles true X + depth-Y + elevation-Z physics, 4-hit combos, jump-kicks,
// dash knees, grab/throws, electric guitar lightning AoE, destructibles, waves & boss AI.

export const FIXED_DT = 1 / 60;
export const WORLD_LENGTH = 3560;
export const LANE_MIN = 318;
export const LANE_MAX = 496;
export const GRAVITY = 1540;

export const ZONES = [
  { id: 1, name: 'NEON ARCADE ALLEY', startX: 0, endX: 1560 },
  { id: 2, name: 'PULSE CLUB DISTRICT', startX: 1560, endX: 2640 },
  { id: 3, name: 'SYNDICATE PLAZA', startX: 2640, endX: WORLD_LENGTH },
];

const ENEMY_SPECS = {
  punk: {
    name: 'Mohawk Punk',
    maxHp: 56,
    speedX: 132,
    speedY: 88,
    dmg: 10,
    reach: 66,
    windup: 0.36,
    score: 250,
    weight: 1.0,
    radius: 24,
  },
  hoodlum: {
    name: 'Yellow Hoodlum',
    maxHp: 64,
    speedX: 158,
    speedY: 110,
    dmg: 11,
    reach: 68,
    windup: 0.32,
    score: 320,
    weight: 0.95,
    radius: 24,
  },
  bat: {
    name: 'Bat Thug',
    maxHp: 78,
    speedX: 126,
    speedY: 84,
    dmg: 15,
    reach: 90,
    windup: 0.44,
    score: 420,
    weight: 1.08,
    radius: 25,
  },
  bruiser: {
    name: 'Armored Bruiser',
    maxHp: 135,
    speedX: 104,
    speedY: 74,
    dmg: 19,
    reach: 82,
    windup: 0.50,
    score: 650,
    weight: 1.45,
    radius: 30,
    armor: true,
  },
  boss: {
    name: 'KING VOLT',
    maxHp: 420,
    speedX: 146,
    speedY: 102,
    dmg: 22,
    reach: 96,
    windup: 0.46,
    score: 2500,
    weight: 1.65,
    radius: 34,
    boss: true,
  },
};

function makeRng(seed) {
  let a = (seed >>> 0) || 4049;
  return function nextRand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function makeProp(id, kind, x, y, drop) {
  return {
    id,
    kind, // 'arcade' | 'barrel' | 'trash'
    x,
    y,
    z: 0,
    hp: kind === 'arcade' ? 30 : 22,
    maxHp: kind === 'arcade' ? 30 : 22,
    hurtFlash: 0,
    shake: 0,
    drop, // 'chicken' | 'apple' | 'cash' | 'pick'
    broken: false,
  };
}

function makeEnemy(id, type, x, y, facing = -1) {
  const spec = ENEMY_SPECS[type] || ENEMY_SPECS.punk;
  return {
    id,
    type,
    name: spec.name,
    x,
    y: clamp(y, LANE_MIN + 8, LANE_MAX - 8),
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    facing,
    hp: spec.maxHp,
    maxHp: spec.maxHp,
    state: 'idle', // idle | move | windup | attack | hurt | air | down | grabbed | thrown | boss_slam | dead
    stateTimer: 0,
    attackCooldown: 0.45 + (id % 5) * 0.14,
    aiPhase: 0,
    hurtFlash: 0,
    bounced: false,
    didHit: false,
    thrownByPlayer: false,
    thrownHitIds: new Set(),
    animTime: (id % 7) * 0.35,
    armorCooldown: 0,
    summonedPhase2: false,
    deadTimer: 0,
    bossAttackKind: 'rush',
  };
}

function createWaveDefs() {
  return [
    {
      id: 0,
      zone: 1,
      title: 'ZONE 1 · NEON ARCADE ALLEY',
      triggerX: 0,
      lockMinX: 0,
      lockMaxX: 960,
      initial: [
        { type: 'punk', x: 468, y: 418 },
        { type: 'hoodlum', x: 566, y: 372 },
        { type: 'bat', x: 755, y: 448 },
      ],
      reinforcements: [
        { type: 'punk', side: 'right', y: 392 },
        { type: 'hoodlum', side: 'left', y: 454 },
      ],
      started: false,
      cleared: false,
    },
    {
      id: 1,
      zone: 1,
      title: 'ALLEY AMBUSH!',
      triggerX: 1020,
      lockMinX: 700,
      lockMaxX: 1580,
      initial: [
        { type: 'punk', side: 'right', y: 368 },
        { type: 'bat', side: 'right', y: 432 },
        { type: 'hoodlum', side: 'left', y: 404 },
      ],
      reinforcements: [
        { type: 'punk', side: 'right', y: 458 },
        { type: 'bat', side: 'left', y: 362 },
      ],
      started: false,
      cleared: false,
    },
    {
      id: 2,
      zone: 2,
      title: 'ZONE 2 · PULSE CLUB DISTRICT',
      triggerX: 1640,
      lockMinX: 1320,
      lockMaxX: 2140,
      initial: [
        { type: 'hoodlum', side: 'right', y: 366 },
        { type: 'bruiser', side: 'right', y: 422 },
        { type: 'punk', side: 'left', y: 454 },
      ],
      reinforcements: [
        { type: 'bat', side: 'right', y: 382 },
        { type: 'hoodlum', side: 'left', y: 416 },
      ],
      started: false,
      cleared: false,
    },
    {
      id: 3,
      zone: 2,
      title: 'CLUB BOUNCER RUSH!',
      triggerX: 2200,
      lockMinX: 1840,
      lockMaxX: 2660,
      initial: [
        { type: 'bat', side: 'right', y: 374 },
        { type: 'bruiser', side: 'left', y: 426 },
        { type: 'hoodlum', side: 'right', y: 462 },
      ],
      reinforcements: [
        { type: 'punk', side: 'right', y: 364 },
        { type: 'bat', side: 'left', y: 444 },
      ],
      started: false,
      cleared: false,
    },
    {
      id: 4,
      zone: 3,
      title: 'ZONE 3 · SYNDICATE PLAZA',
      triggerX: 2720,
      lockMinX: 2360,
      lockMaxX: 3060,
      initial: [
        { type: 'bruiser', side: 'right', y: 410 },
        { type: 'bat', side: 'right', y: 360 },
        { type: 'hoodlum', side: 'left', y: 462 },
      ],
      reinforcements: [
        { type: 'hoodlum', side: 'right', y: 444 },
        { type: 'punk', side: 'left', y: 376 },
      ],
      started: false,
      cleared: false,
    },
    {
      id: 5,
      zone: 3,
      title: 'BOSS WAVE · KING VOLT',
      isBoss: true,
      triggerX: 3110,
      lockMinX: 2560,
      lockMaxX: WORLD_LENGTH,
      initial: [
        { type: 'boss', side: 'right', y: 416 },
        { type: 'punk', side: 'right', y: 360 },
        { type: 'hoodlum', side: 'left', y: 466 },
      ],
      reinforcements: [],
      started: false,
      cleared: false,
    },
  ];
}

export function createGameState({ seed = 4049, zone = 1 } = {}) {
  const rng = makeRng(seed);
  const startZone = clamp(Math.floor(Number(zone) || 1), 1, ZONES.length);
  const zoneDef = ZONES[startZone - 1] || ZONES[0];
  const waves = createWaveDefs();
  const foundWaveIdx = waves.findIndex((w) => w.zone === startZone);
  const firstWaveIndex = foundWaveIdx >= 0 ? foundWaveIdx : 0;
  for (let i = 0; i < firstWaveIndex; i++) {
    waves[i].started = true;
    waves[i].cleared = true;
  }
  const firstWave = waves[firstWaveIndex] || waves[0];
  const startPlayerX =
    startZone === 1
      ? 185
      : clamp(
          Math.max(zoneDef.startX + 40, firstWave.lockMinX + 200),
          firstWave.lockMinX + 60,
          firstWave.lockMaxX - 180
        );
  const startCamX =
    startZone === 1 ? 0 : clamp(firstWave.lockMinX, 0, Math.max(0, WORLD_LENGTH - 960));

  const S = {
    seed,
    rng,
    nextEntityId: 1,
    status: 'playing', // 'playing' | 'won' | 'lost'
    elapsedSec: 0,
    score: 0,
    zone: startZone,
    zoneName: zoneDef.name,
    camX: startCamX,
    viewWidth: 960,
    waveIndex: firstWaveIndex,
    activeWaveId: firstWave.id,
    waveLocked: true,
    lockMinX: firstWave.lockMinX,
    lockMaxX: firstWave.lockMaxX,
    goArrowActive: false,
    goArrowTimer: 0,
    hitStopTimer: 0,
    flashAlpha: 0,
    flashColor: '#fff6a6',
    shakeTime: 0,
    shakeMag: 0,
    comboCount: 0,
    comboTimer: 0,
    maxCombo: 0,
    enemiesDefeated: 0,
    bossActive: false,
    player: {
      x: startPlayerX,
      y: 418,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      facing: 1,
      hp: 100,
      maxHp: 100,
      rage: 75,
      maxRage: 100,
      lives: 3,
      state: 'idle', // idle | walk | jump | attack | air_kick | dash | heavy | special | grab | throw | hurt | down
      stateTimer: 0,
      attackStep: 0, // 1..4
      comboWindow: 0,
      attackHitIds: new Set(),
      attackBuffer: 0,
      dashCooldown: 0,
      invulnTimer: 0.6,
      hurtFlash: 0,
      grabTargetId: null,
      grabTimer: 0,
      grabKnees: 0,
      animTime: 0,
      lastTapDir: 0,
      lastTapTimer: 0,
      prevInputs: {
        left: false,
        right: false,
        jump: false,
        attack: false,
        special: false,
        heavy: false,
        dash: false,
      },
    },
    waves,
    enemies: [],
    props: [
      makeProp(9001, 'arcade', 348, 332, 'pick'),
      makeProp(9002, 'barrel', 674, 344, 'cash'),
      makeProp(9003, 'trash', 980, 476, 'apple'),
      makeProp(9004, 'arcade', 1350, 334, 'chicken'),
      makeProp(9005, 'barrel', 1640, 474, 'cash'),
      makeProp(9006, 'trash', 1960, 338, 'pick'),
      makeProp(9007, 'arcade', 2260, 336, 'chicken'),
      makeProp(9008, 'barrel', 2580, 476, 'apple'),
      makeProp(9009, 'arcade', 2840, 336, 'chicken'),
      makeProp(9010, 'trash', 3180, 342, 'pick'),
    ],
    pickups: [],
    particles: [],
    starbursts: [],
    shockwaves: [],
    lightningArcs: [],
    floatingTexts: [],
    afterimages: [],
  };

  // Start the target zone's opening wave immediately so cover & resume frames are packed with live action!
  spawnWave(S, firstWave, [], { initialZoneSpawn: true });
  return S;
}

function allocId(S) {
  return S.nextEntityId++;
}

function addShake(S, mag, duration) {
  if (mag >= S.shakeMag || S.shakeTime <= 0) {
    S.shakeMag = mag;
    S.shakeTime = Math.max(S.shakeTime, duration);
  }
}

function spawnParticles(S, x, y, z, count, colors, speed = 220, size = 5) {
  for (let i = 0; i < count; i++) {
    const ang = S.rng() * Math.PI * 2;
    const spd = speed * (0.45 + S.rng() * 0.85);
    S.particles.push({
      x,
      y,
      z: z + S.rng() * 24,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd * 0.35,
      vz: 90 + S.rng() * 260,
      size: size * (0.65 + S.rng() * 0.75),
      color: colors[Math.floor(S.rng() * colors.length)],
      life: 0.28 + S.rng() * 0.36,
      maxLife: 0.64,
      square: S.rng() > 0.45,
    });
  }
  if (S.particles.length > 180) {
    S.particles.splice(0, S.particles.length - 180);
  }
}

function spawnStarburst(S, x, y, z, radius, color, word = '') {
  S.starbursts.push({
    x,
    y,
    z,
    radius,
    color,
    word,
    angle: (S.rng() - 0.5) * 0.5,
    life: 0.24,
    maxLife: 0.24,
  });
}

function spawnShockwave(S, x, y, maxRadius, color) {
  S.shockwaves.push({
    x,
    y,
    radius: 26,
    maxRadius,
    color,
    life: 0.42,
    maxLife: 0.42,
  });
}

function spawnFloatingText(S, x, y, z, text, color = '#ffe45e', scale = 1) {
  S.floatingTexts.push({
    x,
    y,
    z,
    text,
    color,
    scale,
    life: 0.85,
    maxLife: 0.85,
  });
}

function buildLightningPoints(rng, x1, y1, x2, y2, segments = 6) {
  const pts = [{ x: x1, y: y1 }];
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const jitter = (rng() - 0.5) * 44;
    pts.push({
      x: x1 + (x2 - x1) * t + jitter * 0.6,
      y: y1 + (y2 - y1) * t + jitter,
    });
  }
  pts.push({ x: x2, y: y2 });
  return pts;
}

function spawnLightningArc(S, x1, screenY1, x2, screenY2, color = '#fff580') {
  S.lightningArcs.push({
    points: buildLightningPoints(S.rng, x1, screenY1, x2, screenY2, 7),
    color,
    life: 0.34,
    maxLife: 0.34,
  });
}

function spawnWave(S, wave, events, opts = {}) {
  wave.started = true;
  S.activeWaveId = wave.id;
  S.waveIndex = wave.id;
  S.waveLocked = true;
  S.lockMinX = wave.lockMinX;
  S.lockMaxX = wave.lockMaxX;
  S.goArrowActive = false;
  S.goArrowTimer = 0;

  if (wave.zone !== S.zone) {
    S.zone = wave.zone;
    S.zoneName = ZONES[wave.zone - 1]?.name || S.zoneName;
  }

  let leftCount = 0;
  let rightCount = 0;
  for (const spec of wave.initial) {
    let sx = spec.x;
    let facing = -1;
    if (sx === undefined) {
      if (opts.initialZoneSpawn) {
        if (spec.side === 'left') {
          sx = clamp(
            S.player.x - 190 - leftCount * 65,
            Math.max(40, wave.lockMinX + 44),
            Math.max(40, S.player.x - 120)
          );
          facing = 1;
          leftCount++;
        } else {
          sx = clamp(
            S.player.x + 230 + rightCount * 95,
            S.player.x + 150,
            Math.min(WORLD_LENGTH - 44, wave.lockMaxX - 44)
          );
          facing = -1;
          rightCount++;
        }
      } else if (spec.side === 'left') {
        sx = Math.max(24, S.camX - 36 - S.rng() * 55);
        facing = 1;
      } else {
        sx = Math.min(WORLD_LENGTH - 36, Math.max(S.camX + S.viewWidth + 32, wave.lockMinX + 680) + S.rng() * 65);
        facing = -1;
      }
    }
    const en = makeEnemy(allocId(S), spec.type, sx, spec.y, facing);
    S.enemies.push(en);
  }

  if (wave.isBoss) {
    S.bossActive = true;
    events.push({ kind: 'boss_intro', title: wave.title, zone: wave.zone });
  } else if (wave.id > 0 && !opts.initialZoneSpawn) {
    events.push({ kind: 'wave_start', title: wave.title, zone: wave.zone });
  }
}

function registerCombo(S, amount = 1) {
  S.comboCount += amount;
  S.comboTimer = 2.6;
  if (S.comboCount > S.maxCombo) S.maxCombo = S.comboCount;
}

function spawnPickup(S, kind, x, y) {
  S.pickups.push({
    id: allocId(S),
    kind, // 'chicken' | 'apple' | 'cash' | 'pick'
    x,
    y: clamp(y, LANE_MIN + 12, LANE_MAX - 12),
    z: 28,
    vz: 230,
    bob: S.rng() * Math.PI * 2,
    collected: false,
  });
}

function getAttackConfig(step) {
  if (step === 1) {
    return {
      duration: 0.21,
      hitStart: 0.05,
      hitEnd: 0.14,
      reach: 78,
      depth: 35,
      dmg: 14,
      knockX: 90,
      launchZ: 0,
      knockdown: false,
      hitStop: 0.032,
      rageGain: 8,
      sparkColor: '#ffe44d',
      word: 'POW!',
      sfx: 'punch',
    };
  }
  if (step === 2) {
    return {
      duration: 0.23,
      hitStart: 0.06,
      hitEnd: 0.16,
      reach: 84,
      depth: 35,
      dmg: 16,
      knockX: 115,
      launchZ: 0,
      knockdown: false,
      hitStop: 0.036,
      rageGain: 9,
      sparkColor: '#ff9d2e',
      word: 'BAM!',
      sfx: 'punch',
    };
  }
  if (step === 3) {
    return {
      duration: 0.28,
      hitStart: 0.08,
      hitEnd: 0.19,
      reach: 94,
      depth: 38,
      dmg: 22,
      knockX: 170,
      launchZ: 95,
      knockdown: false,
      hitStop: 0.052,
      rageGain: 11,
      sparkColor: '#00f0ff',
      word: 'SNAP!',
      sfx: 'kick',
    };
  }
  return {
    duration: 0.40,
    hitStart: 0.10,
    hitEnd: 0.25,
    reach: 122,
    depth: 48,
    dmg: 36,
    knockX: 350,
    launchZ: 310,
    knockdown: true,
    hitStop: 0.082,
    rageGain: 15,
    sparkColor: '#ff2a9d',
    word: 'SMASH!',
    sfx: 'guitar_smash',
  };
}

function hitProp(S, prop, dmg, dir, events) {
  if (prop.broken) return;
  prop.hp -= dmg;
  prop.hurtFlash = 0.14;
  prop.shake = 0.18;
  spawnParticles(S, prop.x, prop.y, 26, 9, ['#00f0ff', '#ff2a9d', '#ffe44d', '#ffffff'], 240, 5);
  spawnStarburst(S, prop.x, prop.y, 34, 28, '#00f0ff', prop.hp <= 0 ? 'CRASH!' : '');
  if (prop.hp <= 0) {
    prop.broken = true;
    S.score += 150;
    addShake(S, 7, 0.18);
    spawnParticles(S, prop.x, prop.y, 22, 20, ['#ff2a9d', '#00f0ff', '#ffd426', '#7b4dff'], 320, 7);
    spawnPickup(S, prop.drop, prop.x + dir * 10, prop.y + 4);
    events.push({ kind: 'prop_break', propKind: prop.kind });
  } else {
    events.push({ kind: 'punch' });
  }
}

function damageEnemy(S, en, opts, events) {
  if (en.state === 'dead') return false;
  if (en.state === 'down' && !opts.hitsDowned) return false;

  const spec = ENEMY_SPECS[en.type] || ENEMY_SPECS.punk;
  const dmg = opts.dmg;
  en.hp -= dmg;
  en.hurtFlash = 0.16;

  // Score & combo
  registerCombo(S, 1);
  const comboBonus = Math.min(250, S.comboCount * 15);
  S.score += Math.round(dmg * 4 + comboBonus);
  if (opts.rageGain) {
    S.player.rage = clamp(S.player.rage + opts.rageGain, 0, S.player.maxRage);
  }

  const pushDir = opts.dir || (en.x >= S.player.x ? 1 : -1);
  const weightScale = 1 / spec.weight;

  // Armor check for Bruiser / Boss during windup unless heavy/special/finisher
  const resistsStagger =
    (spec.armor || spec.boss) &&
    en.state === 'windup' &&
    !opts.breaksArmor &&
    en.hp > 0;

  if (en.hp <= 0) {
    en.hp = 0;
    en.state = 'dead';
    en.deadTimer = spec.boss ? 1.55 : 0.72;
    en.vx = pushDir * Math.max(240, (opts.knockX || 260) * weightScale);
    en.vz = Math.max(250, opts.launchZ || 280);
    en.facing = -pushDir;
    S.score += spec.score;
    S.enemiesDefeated += 1;
    spawnFloatingText(S, en.x, en.y, en.z + 78, `+${spec.score}`, '#ffe44d', spec.boss ? 1.45 : 1.1);
    spawnStarburst(S, en.x, en.y, en.z + 44, spec.boss ? 62 : 42, '#ff2a9d', spec.boss ? 'K.O.!!' : 'K.O.!');
    spawnParticles(S, en.x, en.y, en.z + 36, spec.boss ? 34 : 18, ['#ff2a9d', '#ffe44d', '#00f0ff', '#ffffff'], 360, 6);
    S.hitStopTimer = Math.max(S.hitStopTimer, spec.boss ? 0.16 : 0.065);
    addShake(S, spec.boss ? 16 : 9, spec.boss ? 0.45 : 0.22);
    events.push({ kind: spec.boss ? 'boss_ko' : 'enemy_ko' });
    return true;
  }

  if (!resistsStagger) {
    if (opts.knockdown || (opts.launchZ || 0) >= 160) {
      en.state = 'air';
      en.stateTimer = 0;
      en.bounced = false;
      en.vx = pushDir * (opts.knockX || 280) * weightScale;
      en.vy = (S.rng() - 0.5) * 45;
      en.vz = (opts.launchZ || 260) * Math.max(0.75, weightScale);
      en.facing = -pushDir;
    } else {
      en.state = 'hurt';
      en.stateTimer = 0.34;
      en.vx = pushDir * (opts.knockX || 110) * weightScale;
      en.vz = Math.max(en.vz, (opts.launchZ || 0) * weightScale);
      en.facing = -pushDir;
    }
  } else {
    // Super armor absorbed stagger — still takes damage and sparks cyan
    en.vx = pushDir * 45;
    spawnFloatingText(S, en.x, en.y, en.z + 82, 'ARMOR', '#00f0ff', 0.9);
  }

  spawnStarburst(
    S,
    (S.player.x + en.x) * 0.5 + pushDir * 10,
    en.y,
    en.z + 44,
    opts.starRadius || 30,
    opts.sparkColor || '#ffe44d',
    opts.word || ''
  );
  spawnParticles(S, en.x, en.y, en.z + 38, opts.sparkCount || 10, [opts.sparkColor || '#ffe44d', '#ffffff', '#ff2a9d'], 240, 5);
  spawnFloatingText(S, en.x + (S.rng() - 0.5) * 20, en.y, en.z + 72, `${dmg}`, '#ffffff', 0.95);
  S.hitStopTimer = Math.max(S.hitStopTimer, opts.hitStop || 0.036);
  addShake(S, opts.shake || 5, 0.14);
  if (opts.sfx) events.push({ kind: opts.sfx });
  return true;
}

function damagePlayer(S, dmg, pushDir, launchZ, events) {
  const p = S.player;
  if (p.invulnTimer > 0 || S.status !== 'playing') return;

  // Release any grabbed enemy
  if (p.grabTargetId !== null) {
    const held = S.enemies.find((e) => e.id === p.grabTargetId);
    if (held && held.state === 'grabbed') {
      held.state = 'idle';
      held.stateTimer = 0.2;
    }
    p.grabTargetId = null;
  }

  p.hp = Math.max(0, p.hp - dmg);
  p.hurtFlash = 0.24;
  S.comboCount = 0;
  S.comboTimer = 0;

  addShake(S, 9, 0.22);
  S.hitStopTimer = Math.max(S.hitStopTimer, 0.055);
  spawnStarburst(S, p.x, p.y, p.z + 42, 34, '#ff3355', 'OUCH!');
  spawnParticles(S, p.x, p.y, p.z + 38, 12, ['#ff3355', '#ffd426', '#ffffff'], 230, 5);
  spawnFloatingText(S, p.x, p.y, p.z + 74, `-${dmg}`, '#ff4d6d', 1.05);
  events.push({ kind: 'player_hurt' });

  if (p.hp <= 0) {
    p.lives -= 1;
    if (p.lives > 0) {
      // Streets of Rage style comeback revival burst!
      p.hp = p.maxHp;
      p.rage = Math.max(p.rage, 55);
      p.state = 'idle';
      p.stateTimer = 0;
      p.z = 110;
      p.vz = 0;
      p.vx = 0;
      p.vy = 0;
      p.invulnTimer = 2.4;
      S.flashAlpha = 0.5;
      S.flashColor = '#00f0ff';
      spawnShockwave(S, p.x, p.y, 170, '#00f0ff');
      spawnFloatingText(S, p.x, p.y, 88, 'SECOND WIND!', '#00f0ff', 1.25);
      for (const en of S.enemies) {
        if (en.state === 'dead') continue;
        const dx = en.x - p.x;
        const dy = en.y - p.y;
        if (Math.hypot(dx, dy * 1.5) < 175) {
          en.state = 'air';
          en.vx = (dx >= 0 ? 1 : -1) * 280;
          en.vz = 260;
          en.bounced = false;
        }
      }
      events.push({ kind: 'revive' });
    } else {
      S.status = 'lost';
      p.state = 'down';
      p.vx = pushDir * 190;
      p.vz = 220;
      events.push({ kind: 'game_over' });
    }
    return;
  }

  if (launchZ > 0) {
    p.state = 'down';
    p.stateTimer = 0.65;
    p.vx = pushDir * 220;
    p.vz = launchZ;
    p.invulnTimer = 0.95;
  } else {
    p.state = 'hurt';
    p.stateTimer = 0.28;
    p.vx = pushDir * 125;
    p.invulnTimer = 0.42;
  }
}

function triggerGuitarLightningSpecial(S, events) {
  const p = S.player;
  const FREE_COST = 50;
  if (p.rage >= FREE_COST) {
    p.rage -= FREE_COST;
  } else if (p.hp > 18) {
    p.hp -= 14;
    p.rage = Math.max(0, p.rage - 20);
    spawnFloatingText(S, p.x, p.y, p.z + 82, '-14 HP OVERDRIVE', '#ff5ea8', 0.95);
  } else {
    spawnFloatingText(S, p.x, p.y, p.z + 78, 'BUILD RAGE!', '#ffd426', 1.0);
    events.push({ kind: 'no_rage' });
    return false;
  }

  // Release any grab first
  if (p.grabTargetId !== null) {
    const held = S.enemies.find((e) => e.id === p.grabTargetId);
    if (held && held.state === 'grabbed') held.state = 'idle';
    p.grabTargetId = null;
  }

  p.state = 'special';
  p.stateTimer = 0.56;
  p.invulnTimer = Math.max(p.invulnTimer, 0.78);
  p.vx = 0;
  p.vy = 0;
  p.vz = Math.max(p.vz, 210);
  p.attackStep = 0;

  S.flashAlpha = 0.65;
  S.flashColor = '#fff7a8';
  S.hitStopTimer = 0.11;
  addShake(S, 15, 0.40);

  spawnShockwave(S, p.x, p.y, 230, '#fff478');
  spawnShockwave(S, p.x, p.y, 165, '#00f0ff');
  spawnStarburst(S, p.x, p.y, p.z + 52, 64, '#fff478', 'SHRED!!');
  spawnParticles(S, p.x, p.y, p.z + 44, 34, ['#ffffff', '#fff478', '#00f0ff', '#ff2a9d'], 420, 7);

  // Radial electric lightning bolts around Cherry
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2 + S.rng() * 0.35;
    const rx = p.x + Math.cos(ang) * (155 + S.rng() * 70);
    const ry = p.y - 34 + Math.sin(ang) * 78;
    spawnLightningArc(S, p.x, p.y - p.z - 46, rx, ry, i % 2 === 0 ? '#fff696' : '#00f0ff');
  }

  // Hit every enemy in huge AoE
  for (const en of S.enemies) {
    if (en.state === 'dead') continue;
    const dx = en.x - p.x;
    const dy = en.y - p.y;
    if (Math.abs(dx) <= 220 && Math.abs(dy) <= 95) {
      const dir = dx >= 0 ? 1 : -1;
      spawnLightningArc(S, p.x, p.y - p.z - 48, en.x, en.y - en.z - 38, '#ffffff');
      damageEnemy(S, en, {
        dmg: 48,
        dir,
        knockX: 360,
        launchZ: 470,
        knockdown: true,
        breaksArmor: true,
        hitsDowned: true,
        hitStop: 0.11,
        shake: 14,
        starRadius: 46,
        sparkColor: '#fff478',
        word: 'ZAP!',
        sparkCount: 16,
      }, events);
    }
  }

  // Also blast nearby destructible props
  for (const prop of S.props) {
    if (prop.broken) continue;
    if (Math.abs(prop.x - p.x) <= 210 && Math.abs(prop.y - p.y) <= 92) {
      hitProp(S, prop, 40, prop.x >= p.x ? 1 : -1, events);
    }
  }

  events.push({ kind: 'guitar_special' });
  return true;
}

function findGrabbableEnemy(S) {
  const p = S.player;
  let best = null;
  let bestDist = Infinity;
  for (const en of S.enemies) {
    if (en.state === 'dead' || en.state === 'down' || en.state === 'air' || en.state === 'thrown') continue;
    if (en.type === 'boss') continue;
    const dx = en.x - p.x;
    const dy = Math.abs(en.y - p.y);
    const dist = Math.abs(dx);
    if (dist <= 70 && dy <= 30 && en.z <= 18) {
      if (dist < bestDist) {
        bestDist = dist;
        best = en;
      }
    }
  }
  return best;
}

function executeThrow(S, held, dir, events) {
  const p = S.player;
  p.grabTargetId = null;
  p.state = 'throw';
  p.stateTimer = 0.30;
  p.facing = dir;

  held.state = 'thrown';
  held.stateTimer = 0.85;
  held.facing = -dir;
  held.x = p.x + dir * 28;
  held.y = p.y;
  held.z = 26;
  held.vx = dir * 560;
  held.vy = 0;
  held.vz = 230;
  held.bounced = false;
  held.thrownByPlayer = true;
  held.thrownHitIds = new Set();

  registerCombo(S, 1);
  S.score += 180;
  p.rage = clamp(p.rage + 10, 0, p.maxRage);
  addShake(S, 7, 0.16);
  spawnFloatingText(S, p.x, p.y, 78, 'THROW!', '#00f0ff', 1.1);
  events.push({ kind: 'throw' });
}

function updatePlayer(S, input, dt, events) {
  const p = S.player;
  const prev = p.prevInputs;
  const justJump = Boolean(input.jump) && !prev.jump;
  const justAttack = Boolean(input.attack) && !prev.attack;
  const justSpecial = Boolean(input.special) && !prev.special;
  const justHeavy = Boolean(input.heavy) && !prev.heavy;
  const justDash = Boolean(input.dash) && !prev.dash;
  const justLeft = Boolean(input.left) && !prev.left;
  const justRight = Boolean(input.right) && !prev.right;

  // Double-tap left/right dash trigger
  let doubleTapDir = 0;
  if (p.lastTapTimer > 0) p.lastTapTimer -= dt;
  if (justLeft) {
    if (p.lastTapDir === -1 && p.lastTapTimer > 0) doubleTapDir = -1;
    p.lastTapDir = -1;
    p.lastTapTimer = 0.26;
  } else if (justRight) {
    if (p.lastTapDir === 1 && p.lastTapTimer > 0) doubleTapDir = 1;
    p.lastTapDir = 1;
    p.lastTapTimer = 0.26;
  }

  prev.left = Boolean(input.left);
  prev.right = Boolean(input.right);
  prev.jump = Boolean(input.jump);
  prev.attack = Boolean(input.attack);
  prev.special = Boolean(input.special);
  prev.heavy = Boolean(input.heavy);
  prev.dash = Boolean(input.dash);

  p.animTime += dt;
  if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  if (p.hurtFlash > 0) p.hurtFlash = Math.max(0, p.hurtFlash - dt);
  if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  if (p.comboWindow > 0) p.comboWindow = Math.max(0, p.comboWindow - dt);
  if (p.attackBuffer > 0) p.attackBuffer = Math.max(0, p.attackBuffer - dt);
  if (justAttack) p.attackBuffer = 0.17;

  // Special can interrupt almost any non-dead state as an emergency breaker!
  if (justSpecial && p.state !== 'special' && p.state !== 'down') {
    if (triggerGuitarLightningSpecial(S, events)) return;
  }

  // Handle Grab State
  if (p.state === 'grab') {
    const held = S.enemies.find((e) => e.id === p.grabTargetId && e.state === 'grabbed');
    p.grabTimer -= dt;
    if (!held || p.grabTimer <= 0) {
      if (held && held.state === 'grabbed') held.state = 'idle';
      p.grabTargetId = null;
      p.state = 'idle';
    } else {
      held.x = p.x + p.facing * 42;
      held.y = p.y;
      held.z = 0;
      held.facing = -p.facing;

      if (justHeavy) {
        const throwDir = input.left ? -1 : input.right ? 1 : p.facing;
        executeThrow(S, held, throwDir, events);
        return;
      }
      if (justAttack) {
        p.grabKnees += 1;
        if (p.grabKnees >= 3) {
          executeThrow(S, held, p.facing, events);
          return;
        }
        damageEnemy(S, held, {
          dmg: 14,
          dir: p.facing,
          knockX: 0,
          launchZ: 0,
          hitStop: 0.045,
          rageGain: 8,
          sparkColor: '#ffd426',
          word: 'KNEE!',
          sfx: 'kick',
        }, events);
        if (held.hp <= 0) {
          p.grabTargetId = null;
          p.state = 'idle';
        } else {
          held.state = 'grabbed';
          p.grabTimer = Math.min(1.4, p.grabTimer + 0.35);
        }
      }
      return;
    }
  }

  // Timed locked states
  if (p.state === 'hurt' || p.state === 'down' || p.state === 'throw' || p.state === 'special') {
    p.stateTimer -= dt;
    p.vx *= Math.pow(0.06, dt);
    if (p.stateTimer <= 0 && p.z <= 0) {
      p.state = 'idle';
      p.vx = 0;
    }
  } else if (p.state === 'dash') {
    p.stateTimer -= dt;
    // Leave neon magenta afterimages
    if (Math.floor(p.stateTimer * 60) % 2 === 0) {
      S.afterimages.push({
        x: p.x,
        y: p.y,
        z: p.z,
        facing: p.facing,
        life: 0.20,
        maxLife: 0.20,
      });
    }
    // Check Dash Knee collisions
    for (const en of S.enemies) {
      if (en.state === 'dead' || p.attackHitIds.has(en.id)) continue;
      const dx = (en.x - p.x) * p.facing;
      const dy = Math.abs(en.y - p.y);
      if (dx >= -18 && dx <= 82 && dy <= 34 && Math.abs(en.z - p.z) <= 58) {
        p.attackHitIds.add(en.id);
        damageEnemy(S, en, {
          dmg: 26,
          dir: p.facing,
          knockX: 300,
          launchZ: 210,
          knockdown: true,
          breaksArmor: true,
          hitStop: 0.058,
          rageGain: 12,
          sparkColor: '#ff2a9d',
          word: 'DASH KNEE!',
          sfx: 'kick',
        }, events);
      }
    }
    for (const prop of S.props) {
      if (prop.broken || p.attackHitIds.has(prop.id)) continue;
      const dx = (prop.x - p.x) * p.facing;
      if (dx >= -14 && dx <= 80 && Math.abs(prop.y - p.y) <= 36) {
        p.attackHitIds.add(prop.id);
        hitProp(S, prop, 26, p.facing, events);
      }
    }
    if (p.stateTimer <= 0) {
      p.state = 'idle';
      p.vx *= 0.35;
    }
  } else if (p.state === 'attack' || p.state === 'heavy') {
    p.stateTimer -= dt;
    const isHeavy = p.state === 'heavy';
    const cfg = isHeavy
      ? {
          duration: 0.39,
          hitStart: 0.11,
          hitEnd: 0.25,
          reach: 118,
          depth: 44,
          dmg: 32,
          knockX: 320,
          launchZ: 240,
          knockdown: true,
          breaksArmor: true,
          hitStop: 0.075,
          rageGain: 14,
          sparkColor: '#00f0ff',
          word: 'RIFF!',
          sfx: 'guitar_smash',
        }
      : getAttackConfig(p.attackStep);

    const elapsed = cfg.duration - p.stateTimer;
    p.vx *= Math.pow(0.015, dt);

    if (elapsed >= cfg.hitStart && elapsed <= cfg.hitEnd) {
      for (const en of S.enemies) {
        if (en.state === 'dead' || p.attackHitIds.has(en.id)) continue;
        const dx = (en.x - p.x) * p.facing;
        const dy = Math.abs(en.y - p.y);
        if (dx >= -20 && dx <= cfg.reach && dy <= cfg.depth && Math.abs(en.z - p.z) <= 68) {
          p.attackHitIds.add(en.id);
          damageEnemy(S, en, {
            dmg: cfg.dmg,
            dir: p.facing,
            knockX: cfg.knockX,
            launchZ: cfg.launchZ,
            knockdown: cfg.knockdown,
            breaksArmor: isHeavy || p.attackStep === 4,
            hitStop: cfg.hitStop,
            rageGain: cfg.rageGain,
            sparkColor: cfg.sparkColor,
            word: cfg.word,
            sfx: cfg.sfx,
          }, events);
        }
      }
      for (const prop of S.props) {
        if (prop.broken || p.attackHitIds.has(prop.id)) continue;
        const dx = (prop.x - p.x) * p.facing;
        if (dx >= -18 && dx <= cfg.reach && Math.abs(prop.y - p.y) <= cfg.depth) {
          p.attackHitIds.add(prop.id);
          hitProp(S, prop, cfg.dmg, p.facing, events);
        }
      }
    }

    // Smooth combo chaining near end of hit recovery
    if (!isHeavy && p.attackStep < 4 && p.attackBuffer > 0 && elapsed >= cfg.hitEnd * 0.92) {
      p.attackStep += 1;
      const nextCfg = getAttackConfig(p.attackStep);
      p.state = 'attack';
      p.stateTimer = nextCfg.duration;
      p.comboWindow = 0.55;
      p.attackBuffer = 0;
      p.attackHitIds = new Set();
      p.vx = p.facing * (p.attackStep === 4 ? 190 : 120);
      events.push({ kind: p.attackStep === 4 ? 'guitar_swing' : 'whoosh' });
    } else if (p.stateTimer <= 0) {
      p.state = 'idle';
      if (isHeavy || p.attackStep >= 4) p.attackStep = 0;
    }
  } else if (p.state === 'air_kick') {
    p.stateTimer -= dt;
    for (const en of S.enemies) {
      if (en.state === 'dead' || p.attackHitIds.has(en.id)) continue;
      const dx = (en.x - p.x) * p.facing;
      const dy = Math.abs(en.y - p.y);
      if (dx >= -18 && dx <= 92 && dy <= 38 && Math.abs(en.z - p.z) <= 72) {
        p.attackHitIds.add(en.id);
        damageEnemy(S, en, {
          dmg: 24,
          dir: p.facing,
          knockX: 280,
          launchZ: 190,
          knockdown: true,
          breaksArmor: false,
          hitStop: 0.056,
          rageGain: 12,
          sparkColor: '#00f0ff',
          word: 'AIR KICK!',
          sfx: 'kick',
        }, events);
      }
    }
    for (const prop of S.props) {
      if (prop.broken || p.attackHitIds.has(prop.id)) continue;
      const dx = (prop.x - p.x) * p.facing;
      if (dx >= -14 && dx <= 88 && Math.abs(prop.y - p.y) <= 38) {
        p.attackHitIds.add(prop.id);
        hitProp(S, prop, 22, p.facing, events);
      }
    }
    if (p.z <= 0 || p.stateTimer <= 0) {
      p.state = p.z > 0 ? 'jump' : 'idle';
    }
  } else {
    // Free movement / Jump / Start attacks
    const moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const moveY = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    if (moveX !== 0) p.facing = moveX > 0 ? 1 : -1;

    const spdX = p.z > 0 ? 255 : 262;
    const spdY = p.z > 0 ? 135 : 172;
    p.vx = moveX * spdX;
    p.vy = moveY * spdY;

    if (p.z <= 0) {
      p.state = moveX !== 0 || moveY !== 0 ? 'walk' : 'idle';
    } else {
      p.state = 'jump';
    }

    // Dash Knee (Shift or double-tap)
    if ((justDash || doubleTapDir !== 0) && p.z <= 0 && p.dashCooldown <= 0) {
      if (doubleTapDir !== 0) p.facing = doubleTapDir;
      p.state = 'dash';
      p.stateTimer = 0.27;
      p.dashCooldown = 0.48;
      p.invulnTimer = Math.max(p.invulnTimer, 0.14);
      p.vx = p.facing * 525;
      p.vy = moveY * 65;
      p.attackHitIds = new Set();
      events.push({ kind: 'dash' });
    } else if (justJump && p.z <= 0) {
      p.vz = 575;
      p.state = 'jump';
      events.push({ kind: 'jump' });
    } else if (justHeavy && p.z <= 0) {
      const target = findGrabbableEnemy(S);
      if (target) {
        p.state = 'grab';
        p.grabTargetId = target.id;
        p.grabTimer = 1.65;
        p.grabKnees = 0;
        p.facing = target.x >= p.x ? 1 : -1;
        p.vx = 0;
        p.vy = 0;
        target.state = 'grabbed';
        target.vx = 0;
        target.vy = 0;
        target.z = 0;
        spawnFloatingText(S, target.x, target.y, 74, 'GRABBED!', '#00f0ff', 0.95);
        events.push({ kind: 'grab' });
      } else {
        p.state = 'heavy';
        p.stateTimer = 0.39;
        p.attackStep = 0;
        p.attackHitIds = new Set();
        p.vx = p.facing * 140;
        events.push({ kind: 'guitar_swing' });
      }
    } else if (p.attackBuffer > 0) {
      p.attackBuffer = 0;
      if (p.z > 10) {
        p.state = 'air_kick';
        p.stateTimer = 0.34;
        p.vx = p.facing * 320;
        p.attackHitIds = new Set();
        events.push({ kind: 'whoosh' });
      } else {
        p.attackStep = p.comboWindow > 0 && p.attackStep > 0 && p.attackStep < 4 ? p.attackStep + 1 : 1;
        const cfg = getAttackConfig(p.attackStep);
        p.state = 'attack';
        p.stateTimer = cfg.duration;
        p.comboWindow = 0.56;
        p.attackHitIds = new Set();
        p.vx = p.facing * (p.attackStep === 4 ? 190 : 105);
        p.vy = 0;
        events.push({ kind: p.attackStep === 4 ? 'guitar_swing' : 'whoosh' });
      }
    }
  }

  // Integrate player 2.5D coordinates + Z elevation
  p.x += p.vx * dt;
  p.y += p.vy * dt;

  if (p.z > 0 || p.vz !== 0) {
    p.z += p.vz * dt;
    p.vz -= GRAVITY * dt;
    if (p.z <= 0) {
      p.z = 0;
      p.vz = 0;
      if (p.state === 'jump' || p.state === 'air_kick') {
        p.state = 'idle';
      }
    }
  }

  // Clamp player to active camera / wave arena and walkable street lane
  const minX = S.waveLocked ? S.lockMinX + 28 : Math.max(28, S.camX + 24);
  const maxX = S.waveLocked
    ? Math.min(S.lockMaxX - 28, S.camX + S.viewWidth - 28)
    : WORLD_LENGTH - 36;
  p.x = clamp(p.x, minX, Math.max(minX, maxX));
  p.y = clamp(p.y, LANE_MIN, LANE_MAX);
}

function updateEnemies(S, dt, events) {
  const p = S.player;
  let activeAttackers = 0;
  for (const en of S.enemies) {
    if (en.state === 'windup' || en.state === 'attack' || en.state === 'boss_slam') {
      activeAttackers++;
    }
  }

  for (let i = S.enemies.length - 1; i >= 0; i--) {
    const en = S.enemies[i];
    const spec = ENEMY_SPECS[en.type] || ENEMY_SPECS.punk;
    en.animTime += dt;
    if (en.hurtFlash > 0) en.hurtFlash = Math.max(0, en.hurtFlash - dt);
    if (en.attackCooldown > 0) en.attackCooldown = Math.max(0, en.attackCooldown - dt);

    // Boss phase-2 reinforcement summon at 50% HP
    if (en.type === 'boss' && !en.summonedPhase2 && en.hp > 0 && en.hp <= en.maxHp * 0.5) {
      en.summonedPhase2 = true;
      S.enemies.push(makeEnemy(allocId(S), 'hoodlum', Math.max(S.lockMinX + 10, S.camX - 24), 372, 1));
      S.enemies.push(makeEnemy(allocId(S), 'bat', Math.min(WORLD_LENGTH - 24, S.camX + S.viewWidth + 24), 456, -1));
      spawnShockwave(S, en.x, en.y, 190, '#ff2a9d');
      spawnFloatingText(S, en.x, en.y, 108, 'SYNDICATE SURGE!', '#ff2a9d', 1.2);
      addShake(S, 10, 0.28);
      events.push({ kind: 'boss_surge' });
    }

    if (en.state === 'dead') {
      en.deadTimer -= dt;
      en.x += en.vx * dt;
      en.vx *= Math.pow(0.08, dt);
      if (en.z > 0 || en.vz !== 0) {
        en.z += en.vz * dt;
        en.vz -= GRAVITY * dt;
        if (en.z <= 0) {
          en.z = 0;
          en.vz = !en.bounced ? 145 : 0;
          en.bounced = true;
        }
      }
      if (en.deadTimer <= 0) {
        S.enemies.splice(i, 1);
      }
      continue;
    }

    if (en.state === 'grabbed') {
      continue;
    }

    if (en.state === 'thrown') {
      en.stateTimer -= dt;
      en.x += en.vx * dt;
      en.z += en.vz * dt;
      en.vz -= GRAVITY * dt;

      // Bowling-ball collision against OTHER enemies!
      for (const other of S.enemies) {
        if (other.id === en.id || other.state === 'dead' || en.thrownHitIds.has(other.id)) continue;
        if (Math.abs(other.x - en.x) <= 52 && Math.abs(other.y - en.y) <= 34) {
          en.thrownHitIds.add(other.id);
          damageEnemy(S, other, {
            dmg: 28,
            dir: en.vx >= 0 ? 1 : -1,
            knockX: 280,
            launchZ: 240,
            knockdown: true,
            breaksArmor: true,
            hitStop: 0.055,
            rageGain: 8,
            sparkColor: '#00f0ff',
            word: 'STRIKE!',
            sfx: 'guitar_smash',
          }, events);
        }
      }

      if (en.z <= 0) {
        en.z = 0;
        en.vz = 0;
        en.vx *= 0.35;
        en.thrownByPlayer = false;
        addShake(S, 8, 0.18);
        spawnShockwave(S, en.x, en.y, 70, '#ff2a9d');
        damageEnemy(S, en, {
          dmg: 26,
          dir: en.vx >= 0 ? 1 : -1,
          knockX: 110,
          launchZ: 0,
          knockdown: true,
          hitsDowned: true,
          hitStop: 0.05,
          sparkColor: '#ff2a9d',
          word: 'SLAM!',
          sfx: 'punch',
        }, events);
        if (en.state !== 'dead') {
          en.state = 'down';
          en.stateTimer = 0.65;
        }
      }
      continue;
    }

    if (en.state === 'air') {
      en.x += en.vx * dt;
      en.y = clamp(en.y + en.vy * dt, LANE_MIN + 6, LANE_MAX - 6);
      en.z += en.vz * dt;
      en.vz -= GRAVITY * dt;
      if (en.z <= 0) {
        en.z = 0;
        if (!en.bounced && Math.abs(en.vz) > 190) {
          en.bounced = true;
          en.vz = 155;
          en.vx *= 0.55;
          spawnParticles(S, en.x, en.y, 4, 6, ['#c8b6ff', '#ffffff'], 130, 4);
        } else {
          en.vz = 0;
          en.vx = 0;
          en.vy = 0;
          en.state = 'down';
          en.stateTimer = 0.58;
        }
      }
      en.x = clamp(en.x, S.lockMinX + 20, Math.min(WORLD_LENGTH - 24, S.lockMaxX - 20));
      continue;
    }

    if (en.state === 'down') {
      en.stateTimer -= dt;
      en.vx *= Math.pow(0.05, dt);
      if (en.stateTimer <= 0) {
        en.state = 'idle';
        en.attackCooldown = 0.55;
      }
      continue;
    }

    if (en.state === 'hurt') {
      en.stateTimer -= dt;
      en.x += en.vx * dt;
      en.vx *= Math.pow(0.03, dt);
      if (en.z > 0 || en.vz !== 0) {
        en.z += en.vz * dt;
        en.vz -= GRAVITY * dt;
        if (en.z <= 0) {
          en.z = 0;
          en.vz = 0;
        }
      }
      if (en.stateTimer <= 0) {
        en.state = 'idle';
      }
      en.x = clamp(en.x, S.lockMinX + 20, Math.min(WORLD_LENGTH - 24, S.lockMaxX - 20));
      continue;
    }

    // Active combat states
    if (en.state === 'windup') {
      en.stateTimer -= dt;
      en.facing = p.x >= en.x ? 1 : -1;
      if (en.stateTimer <= 0) {
        if (en.type === 'boss' && en.bossAttackKind === 'slam') {
          en.state = 'boss_slam';
          en.stateTimer = 0.42;
          en.didHit = false;
          en.vz = 260;
        } else {
          en.state = 'attack';
          en.stateTimer = en.type === 'bruiser' || en.type === 'boss' ? 0.34 : 0.25;
          en.didHit = false;
          en.vx = en.facing * (en.type === 'bruiser' ? 270 : en.type === 'boss' ? 320 : 120);
        }
      }
      continue;
    }

    if (en.state === 'boss_slam') {
      en.stateTimer -= dt;
      en.z += en.vz * dt;
      en.vz -= GRAVITY * dt;
      if (en.z <= 0) {
        en.z = 0;
        en.vz = 0;
        if (!en.didHit) {
          en.didHit = true;
          addShake(S, 12, 0.32);
          spawnShockwave(S, en.x, en.y, 175, '#ff2a9d');
          spawnLightningArc(S, en.x, en.y - 42, en.x - 135, en.y, '#ff2a9d');
          spawnLightningArc(S, en.x, en.y - 42, en.x + 135, en.y, '#ffe44d');
          events.push({ kind: 'guitar_smash' });
          if (Math.abs(p.x - en.x) <= 165 && Math.abs(p.y - en.y) <= 72 && p.z < 52) {
            damagePlayer(S, spec.dmg, p.x >= en.x ? 1 : -1, 290, events);
          }
        }
      }
      if (en.stateTimer <= 0 && en.z <= 0) {
        en.state = 'idle';
        en.attackCooldown = 1.05;
      }
      continue;
    }

    if (en.state === 'attack') {
      en.stateTimer -= dt;
      en.x += en.vx * dt;
      en.vx *= Math.pow(0.05, dt);
      if (!en.didHit && en.stateTimer <= 0.19) {
        const dx = (p.x - en.x) * en.facing;
        const dy = Math.abs(p.y - en.y);
        if (dx >= -14 && dx <= spec.reach && dy <= 32 && p.z < 46) {
          en.didHit = true;
          const knockZ = en.type === 'bruiser' || en.type === 'boss' || en.type === 'bat' ? 220 : 0;
          damagePlayer(S, spec.dmg, en.facing, knockZ, events);
        }
      }
      if (en.stateTimer <= 0) {
        en.state = 'idle';
        en.attackCooldown = en.type === 'boss' ? 0.85 : 0.85 + S.rng() * 0.55;
      }
      en.x = clamp(en.x, S.lockMinX + 20, Math.min(WORLD_LENGTH - 24, S.lockMaxX - 20));
      continue;
    }

    // Navigation & positioning AI (left or right attack slot around player)
    const sideSlot = en.id % 2 === 0 ? 1 : -1;
    const desiredDist = spec.reach * 0.78;
    const targetX = clamp(p.x + sideSlot * desiredDist, S.lockMinX + 36, Math.min(WORLD_LENGTH - 36, S.lockMaxX - 36));
    const flankOffsetY = activeAttackers >= 2 ? (en.id % 2 === 0 ? -42 : 42) : 0;
    const targetY = clamp(p.y + flankOffsetY, LANE_MIN + 10, LANE_MAX - 10);

    const dxToPlayer = p.x - en.x;
    const dyToPlayer = p.y - en.y;
    en.facing = dxToPlayer >= 0 ? 1 : -1;

    const inAttackRange =
      Math.abs(dxToPlayer) <= spec.reach - 4 &&
      Math.abs(dyToPlayer) <= 26 &&
      en.attackCooldown <= 0 &&
      S.status === 'playing';

    if (inAttackRange && activeAttackers < 2) {
      activeAttackers++;
      en.state = 'windup';
      en.stateTimer = spec.windup;
      en.vx = 0;
      en.vy = 0;
      if (en.type === 'boss') {
        en.bossAttackKind = S.rng() > 0.52 ? 'slam' : 'rush';
      }
      continue;
    }

    // Move smoothly toward flanking slot
    const dx = targetX - en.x;
    const dy = targetY - en.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 10) {
      en.state = 'move';
      en.vx = (dx / dist) * spec.speedX;
      en.vy = (dy / dist) * spec.speedY;
      en.x += en.vx * dt;
      en.y = clamp(en.y + en.vy * dt, LANE_MIN + 8, LANE_MAX - 8);
    } else {
      en.state = 'idle';
      en.vx = 0;
      en.vy = 0;
    }
  }
}

function updatePickups(S, dt, events) {
  const p = S.player;
  for (let i = S.pickups.length - 1; i >= 0; i--) {
    const pk = S.pickups[i];
    pk.bob += dt * 5;
    if (pk.z > 0 || pk.vz !== 0) {
      pk.z += pk.vz * dt;
      pk.vz -= GRAVITY * dt;
      if (pk.z <= 0) {
        pk.z = 0;
        pk.vz = 0;
      }
    }

    if (Math.abs(pk.x - p.x) <= 44 && Math.abs(pk.y - p.y) <= 32 && p.z < 36) {
      if (pk.kind === 'chicken') {
        const heal = Math.min(p.maxHp - p.hp, 46);
        p.hp = Math.min(p.maxHp, p.hp + 46);
        S.score += 300;
        spawnFloatingText(S, pk.x, pk.y, 46, heal > 0 ? `+${heal} HP!` : '+300 BONUS', '#4dff9e', 1.15);
      } else if (pk.kind === 'apple') {
        const heal = Math.min(p.maxHp - p.hp, 24);
        p.hp = Math.min(p.maxHp, p.hp + 24);
        S.score += 180;
        spawnFloatingText(S, pk.x, pk.y, 44, heal > 0 ? `+${heal} HP` : '+180 BONUS', '#4dff9e', 1.05);
      } else if (pk.kind === 'pick') {
        p.rage = Math.min(p.maxRage, p.rage + 38);
        S.score += 250;
        spawnFloatingText(S, pk.x, pk.y, 46, '+38 RAGE ⚡', '#ffe44d', 1.12);
      } else {
        S.score += 500;
        spawnFloatingText(S, pk.x, pk.y, 46, '+500 CASH', '#00f0ff', 1.12);
      }
      spawnParticles(S, pk.x, pk.y, 16, 12, ['#4dff9e', '#ffe44d', '#ffffff'], 190, 5);
      events.push({ kind: 'pickup', item: pk.kind });
      S.pickups.splice(i, 1);
    }
  }
}

function updateWavesAndCamera(S, dt, events) {
  const wave = S.waves[S.activeWaveId];
  if (wave && S.waveLocked) {
    // Spawn queued reinforcements smoothly once active enemies dwindle
    const living = S.enemies.filter((e) => e.state !== 'dead').length;
    if (wave.reinforcements.length > 0 && living <= 2) {
      const next = wave.reinforcements.shift();
      const sx =
        next.side === 'left'
          ? Math.max(20, S.camX - 32)
          : Math.min(WORLD_LENGTH - 24, S.camX + S.viewWidth + 32);
      S.enemies.push(makeEnemy(allocId(S), next.type, sx, next.y, next.side === 'left' ? 1 : -1));
    }

    // Wave cleared!
    if (S.enemies.length === 0 && wave.reinforcements.length === 0) {
      wave.cleared = true;
      S.waveLocked = false;
      if (wave.isBoss) {
        S.bossActive = false;
        S.status = 'won';
        S.score += 3000 + S.player.lives * 500;
        events.push({ kind: 'victory' });
        return;
      }
      S.goArrowActive = true;
      S.goArrowTimer = 6.0;
      events.push({ kind: 'go_arrow', waveId: wave.id });
    }
  }

  // Trigger next wave as player walks forward along the alley
  if (!S.waveLocked && S.status === 'playing') {
    const nextWave = S.waves.find((w) => !w.started && S.player.x >= w.triggerX);
    if (nextWave) {
      spawnWave(S, nextWave, events);
    }
  }

  // Update zone indicator monotonically based on player position & active wave
  let posZone = S.zone;
  for (let z = ZONES.length - 1; z >= 0; z--) {
    if (S.player.x >= ZONES[z].startX) {
      posZone = ZONES[z].id;
      break;
    }
  }
  const activeZone = Math.max(S.zone, wave && S.waveLocked ? wave.zone : 1, posZone);
  if (activeZone !== S.zone) {
    S.zone = activeZone;
    S.zoneName = ZONES[activeZone - 1]?.name || S.zoneName;
    events.push({ kind: 'zone_change', zone: S.zone, zoneName: S.zoneName });
  }

  // Smooth belt-scroller camera following hero rightward (and smoothly inside locked wave arena)
  const targetCam = S.player.x - S.viewWidth * 0.34;
  const minCam = S.waveLocked ? S.lockMinX : Math.max(0, S.camX - 180);
  const maxCam = S.waveLocked
    ? Math.max(S.lockMinX, S.lockMaxX - S.viewWidth)
    : Math.max(0, WORLD_LENGTH - S.viewWidth);
  const clampedTarget = clamp(targetCam, minCam, Math.max(minCam, maxCam));
  S.camX += (clampedTarget - S.camX) * Math.min(1, dt * 7.5);
  S.camX = clamp(S.camX, 0, Math.max(0, WORLD_LENGTH - S.viewWidth));

  if (S.goArrowTimer > 0) {
    S.goArrowTimer = Math.max(0, S.goArrowTimer - dt);
  }
}

function updateFx(S, dt) {
  if (S.shakeTime > 0) {
    S.shakeTime = Math.max(0, S.shakeTime - dt);
    if (S.shakeTime === 0) S.shakeMag = 0;
  }
  if (S.flashAlpha > 0) {
    S.flashAlpha = Math.max(0, S.flashAlpha - dt * 2.4);
  }
  if (S.comboTimer > 0) {
    S.comboTimer = Math.max(0, S.comboTimer - dt);
    if (S.comboTimer === 0) S.comboCount = 0;
  }

  for (const prop of S.props) {
    if (prop.hurtFlash > 0) prop.hurtFlash = Math.max(0, prop.hurtFlash - dt);
    if (prop.shake > 0) prop.shake = Math.max(0, prop.shake - dt);
  }

  for (let i = S.particles.length - 1; i >= 0; i--) {
    const pt = S.particles[i];
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.z += pt.vz * dt;
    pt.vz -= 780 * dt;
    if (pt.z < 0) {
      pt.z = 0;
      pt.vz *= -0.35;
      pt.vx *= 0.65;
    }
    if (pt.life <= 0) S.particles.splice(i, 1);
  }

  for (let i = S.starbursts.length - 1; i >= 0; i--) {
    S.starbursts[i].life -= dt;
    if (S.starbursts[i].life <= 0) S.starbursts.splice(i, 1);
  }

  for (let i = S.shockwaves.length - 1; i >= 0; i--) {
    const sw = S.shockwaves[i];
    sw.life -= dt;
    const t = 1 - sw.life / sw.maxLife;
    sw.radius = 24 + (sw.maxRadius - 24) * (1 - Math.pow(1 - t, 3));
    if (sw.life <= 0) S.shockwaves.splice(i, 1);
  }

  for (let i = S.lightningArcs.length - 1; i >= 0; i--) {
    S.lightningArcs[i].life -= dt;
    if (S.lightningArcs[i].life <= 0) S.lightningArcs.splice(i, 1);
  }

  for (let i = S.floatingTexts.length - 1; i >= 0; i--) {
    const ft = S.floatingTexts[i];
    ft.life -= dt;
    ft.z += 38 * dt;
    if (ft.life <= 0) S.floatingTexts.splice(i, 1);
  }

  for (let i = S.afterimages.length - 1; i >= 0; i--) {
    S.afterimages[i].life -= dt;
    if (S.afterimages[i].life <= 0) S.afterimages.splice(i, 1);
  }
}

export function stepSimulation(S, input = {}, dt = FIXED_DT) {
  const events = [];
  S.elapsedSec += dt;

  // Hit-stop freeze frame keeps sparks & shake thrilling while pausing actors briefly
  if (S.hitStopTimer > 0) {
    S.hitStopTimer = Math.max(0, S.hitStopTimer - dt);
    updateFx(S, dt * 0.55);
    return events;
  }

  if (S.status !== 'playing') {
    updateFx(S, dt);
    return events;
  }

  updatePlayer(S, input, dt, events);
  updateEnemies(S, dt, events);
  updatePickups(S, dt, events);
  updateWavesAndCamera(S, dt, events);
  updateFx(S, dt);

  return events;
}

export function getActiveBoss(S) {
  return S.enemies.find((e) => e.type === 'boss' && e.state !== 'dead') || null;
}

export function getProgressRatio(S) {
  const clearedWaves = S.waves.filter((w) => w.cleared).length;
  return Number(clamp(clearedWaves / S.waves.length, 0, 1).toFixed(3));
}
