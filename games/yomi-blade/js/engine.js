// Yomi Blade — Core Samurai Duel Simulation Engine
// Pure deterministic fixed-step simulation: 3-hit light chain, heavy guard-break cleave,
// directional parry & stagger, instant finisher strikes, evade roll, shrines, 3 Acts + Ronin Boss.

export const FIXED_DT = 1 / 60;

export const ACTS = [
  {
    index: 0,
    stage: 1,
    code: 'ACT I',
    title: 'BURNING VILLAGE',
    subtitle: 'Ashes beneath the thatched eaves',
    length: 2560,
    shrineX: 1320,
    gateX: 2440,
    eaveZones: [
      { x: -120, w: 540 },
      { x: 1080, w: 460 },
      { x: 2140, w: 540 },
    ],
    rainDensity: 1.0,
    emberDensity: 1.25,
    fogOpacity: 0.44,
    spawns: [
      { type: 'bandit', x: 540, facing: -1, immediate: true },
      { type: 'bandit', x: 960, facing: -1 },
      { type: 'spearman', x: 1130, facing: -1 },
      { type: 'captain', x: 1690, facing: -1 },
      { type: 'bandit', x: 1910, facing: -1 },
      { type: 'spearman', x: 2190, facing: -1 },
      { type: 'captain', x: 2330, facing: -1 },
    ],
  },
  {
    index: 1,
    stage: 2,
    code: 'ACT II',
    title: 'RAINY BAMBOO TORII',
    subtitle: 'Steel echoes through the storm grove',
    length: 2660,
    shrineX: 1360,
    gateX: 2540,
    eaveZones: [
      { x: -80, w: 380 },
      { x: 1200, w: 360 },
    ],
    rainDensity: 1.45,
    emberDensity: 0.35,
    fogOpacity: 0.52,
    spawns: [
      { type: 'spearman', x: 560, facing: -1, immediate: true },
      { type: 'bandit', x: 740, facing: -1 },
      { type: 'captain', x: 1060, facing: -1 },
      { type: 'spearman', x: 1210, facing: -1 },
      { type: 'bandit', x: 1690, facing: -1 },
      { type: 'bandit', x: 1860, facing: -1 },
      { type: 'spearman', x: 2040, facing: -1 },
      { type: 'captain', x: 2310, facing: -1 },
      { type: 'captain', x: 2455, facing: -1 },
    ],
  },
  {
    index: 2,
    stage: 3,
    code: 'ACT III',
    title: 'MOONLIT BRIDGE',
    subtitle: 'Final duel with the Shadow Ronin',
    length: 1760,
    shrineX: 340,
    gateX: 1640,
    eaveZones: [
      { x: -100, w: 320 },
    ],
    rainDensity: 0.85,
    emberDensity: 0.55,
    fogOpacity: 0.38,
    isBossAct: true,
    bossArenaMin: 480,
    bossArenaMax: 1620,
    spawns: [
      { type: 'ronin', x: 1120, facing: -1, immediate: true },
    ],
  },
];

const ENEMY_SPECS = {
  bandit: {
    name: 'Bandit Swordsman',
    maxHp: 44,
    speed: 158,
    reach: 96,
    idealDist: 86,
    windup: 0.42,
    active: 0.14,
    recover: 0.52,
    damage: 1,
    score: 180,
    canGuard: false,
    comboMax: 1,
  },
  spearman: {
    name: 'Yari Spearman',
    maxHp: 56,
    speed: 138,
    reach: 142,
    idealDist: 126,
    windup: 0.46,
    active: 0.16,
    recover: 0.62,
    damage: 1,
    score: 240,
    canGuard: false,
    comboMax: 1,
  },
  captain: {
    name: 'Samurai Captain',
    maxHp: 94,
    speed: 134,
    reach: 106,
    idealDist: 92,
    windup: 0.44,
    active: 0.15,
    recover: 0.54,
    damage: 1,
    score: 380,
    canGuard: true,
    comboMax: 2,
  },
  ronin: {
    name: 'Shadow Ronin',
    maxHp: 180,
    speed: 186,
    reach: 116,
    idealDist: 102,
    windup: 0.39,
    active: 0.14,
    recover: 0.42,
    damage: 1,
    score: 1500,
    canGuard: true,
    comboMax: 3,
    isBoss: true,
  },
};

export function createRng(seed = 1954) {
  let a = (seed >>> 0) || 1954;
  return function next() {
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

function createPlayer() {
  return {
    x: 260,
    vx: 0,
    dir: 1,
    hp: 5,
    maxHp: 5,
    stamina: 100,
    maxStamina: 100,
    staminaDelay: 0,
    state: 'idle', // idle | walk | light1 | light2 | light3 | heavy | finisher | guard | parry | roll | hurt | guardBreak | dead
    stateTimer: 0,
    stateDuration: 0,
    comboStep: 0,
    comboWindow: 0,
    bufferedAttack: null, // 'light' | 'heavy' | null
    hitDone: false,
    parryWindow: 0,
    parryCooldown: 0,
    invulnTimer: 0,
    hurtFlash: 0,
    walkCycle: 0,
    scarfPhase: 0,
    finisherTargetId: null,
    finisherStartX: 260,
    finisherEndX: 260,
    attackId: 0,
    rollDir: 1,
  };
}

function createEnemy(spawn, id) {
  const spec = ENEMY_SPECS[spawn.type] || ENEMY_SPECS.bandit;
  return {
    id,
    type: spawn.type,
    name: spec.name,
    isBoss: Boolean(spec.isBoss),
    x: spawn.x,
    spawnX: spawn.x,
    vx: 0,
    dir: spawn.facing || -1,
    hp: spec.maxHp,
    maxHp: spec.maxHp,
    state: spawn.immediate ? 'approach' : 'idle',
    // idle | approach | circle | windup | attack | recover | guard | staggered | hurt | feint | iaiCharge | iaiDash | dead
    stateTimer: 0,
    stateDuration: 0,
    attackHit: false,
    attackStyle: 'slash', // slash | thrust | overhead | iaijutsu
    comboLeft: 0,
    aiCooldown: spawn.immediate ? 0.55 : 0.35,
    guardTimer: 0,
    staggerTimer: 0,
    hurtFlash: 0,
    deathTimer: 0,
    walkCycle: id * 1.1,
    parriedThisSwing: false,
    phase: 1,
    phaseNotified: 1,
    alerted: Boolean(spawn.immediate),
    strafeSign: id % 2 === 0 ? 1 : -1,
    strafeTimer: 0.7,
    iaiStartX: spawn.x,
    iaiTargetX: spawn.x,
  };
}

export function createGameState({ seed = 1954, actIndex = 0 } = {}) {
  const safeAct = clamp(Math.floor(actIndex || 0), 0, ACTS.length - 1);
  const state = {
    seed,
    rng: createRng(seed),
    status: 'playing', // playing | act_clear | victory | defeated
    actIndex: safeAct,
    act: ACTS[safeAct],
    score: 0,
    kills: 0,
    parries: 0,
    finishers: 0,
    combo: 0,
    comboTimer: 0,
    maxCombo: 0,
    elapsedSec: 0,
    hitStop: 0,
    slowMoTimer: 0,
    slowMoScale: 1,
    actClearTimer: 0,
    player: createPlayer(),
    enemies: [],
    shrine: null,
    bossLocked: false,
    bossDefeated: false,
    checkpoint: {
      x: 260,
      actIndex: safeAct,
      usedShrine: false,
    },
    camera: {
      x: 410,
      targetX: 410,
      shakeMag: 0,
      shakeX: 0,
      shakeY: 0,
      zoomPulse: 0,
      flashAlpha: 0,
      invertTimer: 0,
    },
    effects: {
      slashArcs: [],
      clashRings: [],
      inkSplashes: [],
      embers: [],
      floatingTexts: [],
      afterimages: [],
    },
    prevInput: {
      light: false,
      heavy: false,
      parry: false,
      roll: false,
      turn: false,
    },
    causeText: '',
    bannerText: '',
    bannerTimer: 0,
  };

  loadActIntoState(state, safeAct, { preserveStats: false });
  return state;
}

export function loadActIntoState(S, actIndex, { preserveStats = true } = {}) {
  const idx = clamp(Math.floor(actIndex || 0), 0, ACTS.length - 1);
  const act = ACTS[idx];
  S.actIndex = idx;
  S.act = act;
  S.status = 'playing';
  S.actClearTimer = 0;
  S.hitStop = 0;
  S.slowMoTimer = 0;
  S.slowMoScale = 1;
  S.bossLocked = false;
  S.bossDefeated = false;

  const prevHp = preserveStats ? Math.min(S.player.maxHp, Math.max(3, S.player.hp + 1)) : 5;
  S.player = createPlayer();
  S.player.hp = prevHp;
  S.player.x = 260;
  S.player.dir = 1;

  S.enemies = act.spawns.map((sp, i) => createEnemy(sp, i + 1));
  S.shrine = {
    x: act.shrineX,
    used: false,
    glow: 0,
    ringTimer: 0,
  };
  S.checkpoint = {
    x: 260,
    actIndex: idx,
    usedShrine: false,
  };

  // Frame camera right on the opening Kurosawa duel composition
  S.camera.x = 400;
  S.camera.targetX = 400;
  S.camera.shakeMag = 0;
  S.camera.zoomPulse = 0;
  S.camera.flashAlpha = 0;
  S.camera.invertTimer = 0;

  S.effects.slashArcs = [];
  S.effects.clashRings = [];
  S.effects.inkSplashes = [];
  S.effects.floatingTexts = [];
  S.effects.afterimages = [];

  // Seed initial ambient ash/embers so frame 1 looks alive
  S.effects.embers = [];
  const count = Math.round(36 * act.emberDensity);
  for (let i = 0; i < count; i++) {
    S.effects.embers.push({
      x: S.camera.x - 520 + S.rng() * 1160,
      y: 0.1 + S.rng() * 0.85,
      vx: -28 - S.rng() * 52,
      vy: -0.025 - S.rng() * 0.06,
      size: 1.2 + S.rng() * 2.6,
      alpha: 0.25 + S.rng() * 0.65,
      phase: S.rng() * Math.PI * 2,
    });
  }

  S.bannerText = `${act.code} · ${act.title}`;
  S.bannerTimer = 2.6;
}

function addFloatingText(S, x, yOffset, text, strong = false) {
  S.effects.floatingTexts.push({
    x,
    yOffset,
    text,
    strong,
    life: strong ? 1.15 : 0.85,
    maxLife: strong ? 1.15 : 0.85,
  });
}

function spawnSlashArc(S, opts) {
  S.effects.slashArcs.push({
    x: opts.x,
    yOffset: opts.yOffset ?? -62,
    dir: opts.dir,
    style: opts.style || 'light1',
    radius: opts.radius || 86,
    life: opts.duration || 0.22,
    maxLife: opts.duration || 0.22,
    isEnemy: Boolean(opts.isEnemy),
  });
}

function spawnClashRing(S, x, yOffset, size = 1, strong = true) {
  S.effects.clashRings.push({
    x,
    yOffset,
    size,
    strong,
    life: strong ? 0.42 : 0.26,
    maxLife: strong ? 0.42 : 0.26,
    angleOffset: S.rng() * Math.PI,
  });
}

function spawnInkSplash(S, x, yOffset, dir, count = 14, brightRatio = 0.55) {
  for (let i = 0; i < count; i++) {
    const spread = (S.rng() - 0.5) * 1.45;
    const speed = 130 + S.rng() * 340;
    const angle = (dir > 0 ? 0 : Math.PI) + spread;
    S.effects.inkSplashes.push({
      x,
      yOffset: yOffset + (S.rng() - 0.5) * 26,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 65 - S.rng() * 120,
      size: 2.2 + S.rng() * 5.8,
      light: S.rng() < brightRatio,
      life: 0.28 + S.rng() * 0.34,
      maxLife: 0.62,
    });
  }
}

function spawnAfterimage(S, x, dir, pose, alpha = 0.48) {
  S.effects.afterimages.push({
    x,
    dir,
    pose,
    alpha,
    life: 0.24,
    maxLife: 0.24,
  });
}

function addShake(S, mag) {
  S.camera.shakeMag = Math.max(S.camera.shakeMag, mag);
}

function findFinisherTarget(S) {
  const p = S.player;
  let best = null;
  let bestDist = 148;
  for (const e of S.enemies) {
    if (e.state !== 'staggered' || e.hp <= 0) continue;
    const d = Math.abs(e.x - p.x);
    if (d < bestDist) {
      bestDist = d;
      best = e;
    }
  }
  return best;
}

function startFinisher(S, target, events) {
  const p = S.player;
  p.dir = target.x >= p.x ? 1 : -1;
  p.state = 'finisher';
  p.stateTimer = 0;
  p.stateDuration = 0.34;
  p.hitDone = false;
  p.invulnTimer = 0.42;
  p.finisherTargetId = target.id;
  p.finisherStartX = p.x;
  const minX = S.bossLocked ? S.act.bossArenaMin + 36 : 56;
  const maxX = S.bossLocked ? S.act.bossArenaMax - 36 : S.act.length - 56;
  p.finisherEndX = clamp(target.x + p.dir * 72, minX, maxX);
  p.comboStep = 0;
  p.bufferedAttack = null;
  spawnAfterimage(S, p.x, p.dir, 'finisher', 0.65);
  events.push({ type: 'slash', style: 'finisher' });
}

function startLightAttack(S, step, events) {
  const p = S.player;
  const costs = [0, 11, 13, 17];
  const durs = [0, 0.23, 0.25, 0.31];
  const cost = costs[step] || 12;
  if (p.stamina < 6) {
    addFloatingText(S, p.x, -118, 'WINDED', false);
    return;
  }
  p.stamina = Math.max(0, p.stamina - cost);
  p.staminaDelay = 0.42;
  p.state = step === 1 ? 'light1' : step === 2 ? 'light2' : 'light3';
  p.comboStep = step;
  p.stateTimer = 0;
  p.stateDuration = durs[step];
  p.hitDone = false;
  p.bufferedAttack = null;
  p.attackId++;
  p.vx = p.dir * (step === 3 ? 260 : 145);
  spawnSlashArc(S, {
    x: p.x + p.dir * 38,
    yOffset: step === 2 ? -68 : -58,
    dir: p.dir,
    style: p.state,
    radius: step === 3 ? 104 : 88,
    duration: 0.21,
  });
  events.push({ type: 'slash', style: p.state });
}

function startHeavyAttack(S, events) {
  const p = S.player;
  if (p.stamina < 12) {
    addFloatingText(S, p.x, -118, 'WINDED', false);
    return;
  }
  p.stamina = Math.max(0, p.stamina - 24);
  p.staminaDelay = 0.55;
  p.state = 'heavy';
  p.comboStep = 0;
  p.stateTimer = 0;
  p.stateDuration = 0.44;
  p.hitDone = false;
  p.bufferedAttack = null;
  p.attackId++;
  p.vx = p.dir * 120;
  events.push({ type: 'heavy_windup' });
}

function startRoll(S, moveDir, events) {
  const p = S.player;
  if (p.stamina < 10) {
    addFloatingText(S, p.x, -118, 'WINDED', false);
    return;
  }
  p.stamina = Math.max(0, p.stamina - 18);
  p.staminaDelay = 0.42;
  p.state = 'roll';
  p.stateTimer = 0;
  p.stateDuration = 0.34;
  p.invulnTimer = 0.27;
  p.comboStep = 0;
  p.bufferedAttack = null;
  p.rollDir = moveDir !== 0 ? moveDir : p.dir;
  p.dir = p.rollDir;
  spawnInkSplash(S, p.x, -12, -p.rollDir, 8, 0.85);
  spawnAfterimage(S, p.x, p.dir, 'roll', 0.42);
  events.push({ type: 'roll' });
}

function damageEnemy(S, enemy, dmg, { heavy = false, finisher = false, dir = 1 } = {}, events) {
  if (enemy.hp <= 0 || enemy.state === 'dead') return;

  // Check if enemy blocks frontal non-heavy attack
  const facingPlayer = (dir > 0 && enemy.dir < 0) || (dir < 0 && enemy.dir > 0);
  if (enemy.state === 'guard' && facingPlayer && !finisher) {
    if (heavy) {
      // Heavy cleave shatters guard!
      enemy.state = 'staggered';
      enemy.staggerTimer = enemy.isBoss ? 1.55 : 2.15;
      enemy.stateTimer = 0;
      enemy.hp = Math.max(1, enemy.hp - Math.round(dmg * 0.45));
      enemy.hurtFlash = 0.24;
      enemy.vx = dir * 210;
      S.hitStop = 0.11;
      addShake(S, 11);
      spawnClashRing(S, enemy.x - dir * 18, -64, 1.35, true);
      spawnInkSplash(S, enemy.x, -64, dir, 18, 0.72);
      addFloatingText(S, enemy.x, -126, 'GUARD BREAK', true);
      S.score += 120;
      events.push({ type: 'guard_break' });
      return;
    }
    // Blocked by enemy sword
    enemy.vx = dir * 95;
    enemy.guardTimer = Math.max(0.16, enemy.guardTimer - 0.18);
    spawnClashRing(S, enemy.x - dir * 22, -62, 0.82, false);
    addShake(S, 3.5);
    events.push({ type: 'block' });
    return;
  }

  enemy.hp = Math.max(0, enemy.hp - dmg);
  enemy.hurtFlash = 0.2;
  enemy.vx = dir * (heavy || finisher ? 250 : 135);
  S.combo += 1;
  S.comboTimer = 3.2;
  if (S.combo > S.maxCombo) S.maxCombo = S.combo;

  if (finisher) {
    S.finishers += 1;
    S.hitStop = 0.15;
    S.slowMoTimer = 0.26;
    S.slowMoScale = 0.35;
    S.camera.zoomPulse = 0.085;
    S.camera.flashAlpha = 0.72;
    S.camera.invertTimer = 0.075;
    addShake(S, 15);
    spawnClashRing(S, enemy.x, -64, 1.65, true);
    spawnInkSplash(S, enemy.x, -62, dir, 28, 0.55);
    addFloatingText(S, enemy.x, -132, '斬 FINISHER', true);
    S.score += enemy.isBoss ? 500 : 350;
    events.push({ type: 'finisher_hit' });
  } else if (heavy) {
    S.hitStop = 0.09;
    S.camera.zoomPulse = 0.045;
    addShake(S, 10);
    spawnInkSplash(S, enemy.x, -64, dir, 20, 0.55);
    events.push({ type: 'hit_heavy' });
  } else {
    S.hitStop = 0.045;
    addShake(S, 4.5);
    spawnInkSplash(S, enemy.x, -60, dir, 12, 0.5);
    events.push({ type: 'hit_light' });
  }

  if (enemy.hp <= 0) {
    enemy.state = 'dead';
    enemy.deathTimer = 0;
    enemy.vx = dir * 220;
    const spec = ENEMY_SPECS[enemy.type] || ENEMY_SPECS.bandit;
    const comboBonus = Math.min(250, S.combo * 25);
    S.score += spec.score + comboBonus;
    S.kills += 1;
    if (enemy.isBoss) {
      S.bossDefeated = true;
      S.hitStop = 0.22;
      S.slowMoTimer = 0.65;
      S.slowMoScale = 0.28;
      S.camera.flashAlpha = 0.85;
      S.camera.invertTimer = 0.11;
      addShake(S, 18);
      addFloatingText(S, enemy.x, -142, 'RONIN VANQUISHED', true);
      events.push({ type: 'boss_defeated' });
    } else {
      events.push({ type: 'enemy_death' });
    }
    return;
  }

  // Boss phase transitions
  if (enemy.isBoss) {
    const ratio = enemy.hp / enemy.maxHp;
    const newPhase = ratio <= 0.34 ? 3 : ratio <= 0.67 ? 2 : 1;
    if (newPhase > enemy.phase) {
      enemy.phase = newPhase;
      enemy.state = 'recover';
      enemy.stateTimer = 0;
      enemy.stateDuration = 0.45;
      enemy.aiCooldown = 0.25;
      spawnClashRing(S, enemy.x, -68, 1.5, true);
      addShake(S, 9);
      const label = newPhase === 2 ? 'PHASE II · SHADOW FEINT' : 'PHASE III · IAIJUTSU';
      addFloatingText(S, enemy.x, -138, label, true);
      S.bannerText = label;
      S.bannerTimer = 2.0;
      events.push({ type: 'boss_phase', phase: newPhase });
      return;
    }
  }

  // Non-fatal stagger / hurt interrupt
  if (finisher && enemy.isBoss) {
    enemy.state = 'hurt';
    enemy.stateTimer = 0;
    enemy.stateDuration = 0.46;
    enemy.staggerTimer = 0;
  } else if (enemy.state !== 'staggered' && (!enemy.isBoss || heavy || enemy.state === 'idle' || enemy.state === 'approach')) {
    enemy.state = 'hurt';
    enemy.stateTimer = 0;
    enemy.stateDuration = heavy ? 0.34 : 0.22;
  }
}

function handleEnemyStrikeOnPlayer(S, enemy, events) {
  const p = S.player;
  if (p.state === 'dead' || p.invulnTimer > 0) return;

  const toEnemy = enemy.x - p.x;
  const facingAttacker = (toEnemy >= 0 && p.dir > 0) || (toEnemy <= 0 && p.dir < 0);

  // Perfect Directional Parry!
  if ((p.state === 'parry' || p.parryWindow > 0) && facingAttacker) {
    p.state = 'idle';
    p.stateTimer = 0;
    p.parryWindow = 0;
    p.stamina = Math.min(p.maxStamina, p.stamina + 60);
    p.staminaDelay = 0;
    p.invulnTimer = 0.35;
    p.vx = -p.dir * 75;

    enemy.parriedThisSwing = true;
    enemy.state = 'staggered';
    enemy.staggerTimer = enemy.isBoss ? 1.65 : 2.25;
    enemy.stateTimer = 0;
    enemy.comboLeft = 0;
    enemy.vx = p.dir * 235;

    S.parries += 1;
    S.combo += 2;
    S.comboTimer = 3.5;
    if (S.combo > S.maxCombo) S.maxCombo = S.combo;
    S.score += enemy.isBoss ? 300 : 180;

    S.hitStop = 0.13;
    S.slowMoTimer = 0.24;
    S.slowMoScale = 0.36;
    S.camera.zoomPulse = 0.075;
    S.camera.flashAlpha = 0.56;
    addShake(S, 12);

    const clashX = (p.x + enemy.x) * 0.5;
    spawnClashRing(S, clashX, -64, 1.55, true);
    spawnInkSplash(S, clashX, -64, p.dir, 18, 0.92);
    addFloatingText(S, clashX, -126, 'PERFECT PARRY', true);
    events.push({ type: 'parry' });
    return;
  }

  // Standard Guard Block (costs stamina, no HP loss)
  if (p.state === 'guard' && facingAttacker) {
    const cost = enemy.attackStyle === 'iaijutsu' ? 40 : 24;
    p.stamina = Math.max(0, p.stamina - cost);
    p.staminaDelay = 0.52;
    p.vx = -p.dir * 165;
    const clashX = p.x + p.dir * 28;
    spawnClashRing(S, clashX, -60, 0.95, false);
    spawnInkSplash(S, clashX, -60, -p.dir, 10, 0.85);
    addShake(S, 5.5);
    if (p.stamina <= 0) {
      p.state = 'guardBreak';
      p.stateTimer = 0;
      p.stateDuration = 0.45;
      addFloatingText(S, p.x, -118, 'GUARD BROKEN', true);
      events.push({ type: 'guard_break' });
    } else {
      events.push({ type: 'block' });
    }
    return;
  }

  // Direct Hit on Player
  const spec = ENEMY_SPECS[enemy.type] || ENEMY_SPECS.bandit;
  p.hp = Math.max(0, p.hp - spec.damage);
  p.hurtFlash = 0.32;
  p.invulnTimer = 0.65;
  p.comboStep = 0;
  p.bufferedAttack = null;
  S.combo = 0;
  S.comboTimer = 0;
  p.vx = (enemy.x <= p.x ? 1 : -1) * 210;
  S.hitStop = 0.085;
  S.camera.flashAlpha = 0.32;
  addShake(S, 11);
  spawnInkSplash(S, p.x, -58, enemy.x <= p.x ? 1 : -1, 16, 0.35);

  if (p.hp <= 0) {
    p.state = 'dead';
    p.stateTimer = 0;
    S.status = 'defeated';
    S.causeText = `Cut down by ${enemy.name} in ${S.act.code} · ${S.act.title}.`;
    events.push({ type: 'player_death' });
  } else {
    p.state = 'hurt';
    p.stateTimer = 0;
    p.stateDuration = 0.28;
    events.push({ type: 'player_hurt' });
  }
}

function updatePlayer(S, input, dt, events) {
  const p = S.player;
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);

  const justLight = Boolean(input.light) && !S.prevInput.light;
  const justHeavy = Boolean(input.heavy) && !S.prevInput.heavy;
  const justParry = Boolean(input.parry) && !S.prevInput.parry;
  const justRoll = Boolean(input.roll) && !S.prevInput.roll;
  const justTurn = Boolean(input.turn) && !S.prevInput.turn;

  S.prevInput.light = Boolean(input.light);
  S.prevInput.heavy = Boolean(input.heavy);
  S.prevInput.parry = Boolean(input.parry);
  S.prevInput.roll = Boolean(input.roll);
  S.prevInput.turn = Boolean(input.turn);

  p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  p.hurtFlash = Math.max(0, p.hurtFlash - dt);
  p.parryWindow = Math.max(0, p.parryWindow - dt);
  p.parryCooldown = Math.max(0, p.parryCooldown - dt);
  p.comboWindow = Math.max(0, p.comboWindow - dt);
  p.staminaDelay = Math.max(0, p.staminaDelay - dt);
  p.scarfPhase += dt * (4.4 + Math.abs(p.vx) * 0.015);

  if (p.state === 'dead') {
    p.stateTimer += dt;
    p.vx *= Math.pow(0.02, dt);
    p.x += p.vx * dt;
    return;
  }

  // Passive stamina regeneration
  if (p.staminaDelay <= 0 && (p.state === 'idle' || p.state === 'walk' || p.state === 'guard')) {
    const rate = p.state === 'guard' ? 11 : 34;
    p.stamina = Math.min(p.maxStamina, p.stamina + rate * dt);
  }

  // Can cancel late recovery / active buffer
  const inLight = p.state === 'light1' || p.state === 'light2' || p.state === 'light3';
  const canAct = p.state === 'idle' || p.state === 'walk' || p.state === 'guard';

  // Manual Turn/Face flip
  if (justTurn && canAct) {
    p.dir *= -1;
  }

  // Emergency Parry cancel from idle/walk/guard or early light attack startup
  if (justParry && p.parryCooldown <= 0 && (canAct || (inLight && p.stateTimer > p.stateDuration * 0.55))) {
    if (moveDir !== 0) p.dir = moveDir;
    else {
      // Auto-face imminent attacker within 180px for crisp directional duel feel
      const imminent = S.enemies.find(
        (e) => (e.state === 'windup' || e.state === 'attack' || e.state === 'iaiDash') && Math.abs(e.x - p.x) < 195
      );
      if (imminent) p.dir = imminent.x >= p.x ? 1 : -1;
    }
    p.state = 'parry';
    p.stateTimer = 0;
    p.stateDuration = 0.27;
    p.parryWindow = 0.27;
    p.parryCooldown = 0.34;
    p.vx = 0;
    events.push({ type: 'parry_stance' });
  } else if (justRoll && (canAct || (inLight && p.stateTimer > p.stateDuration * 0.45))) {
    startRoll(S, moveDir, events);
  } else if (justLight || justHeavy) {
    // Check instant Finisher Strike on staggered foe!
    const staggered = findFinisherTarget(S);
    if (staggered && (canAct || p.state === 'parry' || (inLight && p.stateTimer > p.stateDuration * 0.5))) {
      startFinisher(S, staggered, events);
    } else if (canAct) {
      if (moveDir !== 0) p.dir = moveDir;
      if (justHeavy) startHeavyAttack(S, events);
      else {
        const nextStep = p.comboWindow > 0 && p.comboStep > 0 && p.comboStep < 3 ? p.comboStep + 1 : 1;
        startLightAttack(S, nextStep, events);
      }
    } else if (inLight && p.stateTimer > p.stateDuration * 0.28) {
      p.bufferedAttack = justHeavy ? 'heavy' : 'light';
    }
  }

  // State machine execution
  p.stateTimer += dt;

  if (p.state === 'idle' || p.state === 'walk') {
    if (input.parry) {
      if (moveDir !== 0) p.dir = moveDir;
      p.state = 'guard';
      p.stateTimer = 0;
      p.vx = 0;
    } else if (moveDir !== 0) {
      p.dir = moveDir;
      p.state = 'walk';
      p.vx = moveDir * 248;
      p.walkCycle += dt * 9.5;
    } else {
      p.state = 'idle';
      p.vx *= Math.pow(0.001, dt);
    }
  } else if (p.state === 'guard') {
    if (moveDir !== 0) p.dir = moveDir;
    p.vx *= Math.pow(0.005, dt);
    if (!input.parry) {
      p.state = 'idle';
      p.stateTimer = 0;
    }
  } else if (p.state === 'parry') {
    p.vx *= Math.pow(0.01, dt);
    if (p.stateTimer >= p.stateDuration) {
      p.state = input.parry ? 'guard' : 'idle';
      p.stateTimer = 0;
    }
  } else if (p.state === 'roll') {
    p.vx = p.rollDir * 450 * (1 - (p.stateTimer / p.stateDuration) * 0.32);
    if (Math.floor(p.stateTimer * 28) !== Math.floor((p.stateTimer - dt) * 28)) {
      spawnAfterimage(S, p.x, p.dir, 'roll', 0.26);
    }
    if (p.stateTimer >= p.stateDuration) {
      p.state = 'idle';
      p.stateTimer = 0;
      p.vx = 0;
    }
  } else if (inLight) {
    p.vx *= Math.pow(0.02, dt);
    const hitTime = p.stateDuration * 0.34;
    if (!p.hitDone && p.stateTimer >= hitTime) {
      p.hitDone = true;
      const step = p.comboStep;
      const reach = step === 3 ? 120 : step === 2 ? 106 : 98;
      const dmg = step === 3 ? 32 : step === 2 ? 22 : 18;
      for (const e of S.enemies) {
        if (e.state === 'dead') continue;
        const dx = (e.x - p.x) * p.dir;
        if (dx >= -26 && dx <= reach) {
          damageEnemy(S, e, dmg, { heavy: step === 3, dir: p.dir }, events);
        }
      }
    }
    if (p.stateTimer >= p.stateDuration) {
      if (p.bufferedAttack === 'heavy') {
        startHeavyAttack(S, events);
      } else if (p.bufferedAttack === 'light' && p.comboStep < 3) {
        startLightAttack(S, p.comboStep + 1, events);
      } else {
        p.comboWindow = p.comboStep < 3 ? 0.36 : 0;
        p.state = 'idle';
        p.stateTimer = 0;
      }
    }
  } else if (p.state === 'heavy') {
    p.vx *= Math.pow(0.015, dt);
    if (!p.hitDone && p.stateTimer >= 0.2) {
      p.hitDone = true;
      p.vx = p.dir * 185;
      spawnSlashArc(S, {
        x: p.x + p.dir * 46,
        yOffset: -64,
        dir: p.dir,
        style: 'heavy',
        radius: 122,
        duration: 0.28,
      });
      events.push({ type: 'slash', style: 'heavy' });
      for (const e of S.enemies) {
        if (e.state === 'dead') continue;
        const dx = (e.x - p.x) * p.dir;
        if (dx >= -24 && dx <= 128) {
          damageEnemy(S, e, 44, { heavy: true, dir: p.dir }, events);
        }
      }
    }
    if (p.stateTimer >= p.stateDuration) {
      p.state = 'idle';
      p.stateTimer = 0;
    }
  } else if (p.state === 'finisher') {
    const t = clamp(p.stateTimer / p.stateDuration, 0, 1);
    const ease = 1 - Math.pow(1 - t, 3);
    p.x = p.finisherStartX + (p.finisherEndX - p.finisherStartX) * ease;
    p.vx = 0;
    if (t > 0.15 && t < 0.7 && Math.floor(t * 16) !== Math.floor((t - dt / p.stateDuration) * 16)) {
      spawnAfterimage(S, p.x, p.dir, 'finisher', 0.38);
    }
    if (!p.hitDone && t >= 0.36) {
      p.hitDone = true;
      const target = S.enemies.find((e) => e.id === p.finisherTargetId);
      if (target && target.state !== 'dead') {
        spawnSlashArc(S, {
          x: target.x,
          yOffset: -62,
          dir: p.dir,
          style: 'finisher',
          radius: 146,
          duration: 0.34,
        });
        const dmg = target.isBoss ? 48 : target.maxHp + 40;
        damageEnemy(S, target, dmg, { heavy: true, finisher: true, dir: p.dir }, events);
      }
    }
    if (p.stateTimer >= p.stateDuration) {
      p.state = 'idle';
      p.stateTimer = 0;
      p.finisherTargetId = null;
    }
  } else if (p.state === 'hurt' || p.state === 'guardBreak') {
    p.vx *= Math.pow(0.02, dt);
    if (p.stateTimer >= p.stateDuration) {
      p.state = 'idle';
      p.stateTimer = 0;
    }
  }

  // Horizontal integration & arena bounds
  if (p.state !== 'finisher') {
    p.x += p.vx * dt;
  }
  const minX = S.bossLocked ? S.act.bossArenaMin + 28 : 48;
  const maxX = S.bossLocked ? S.act.bossArenaMax - 28 : S.act.length - 48;
  p.x = clamp(p.x, minX, maxX);

  // Soft body separation from living enemies (unless rolling or finisher!)
  if (p.state !== 'roll' && p.state !== 'finisher') {
    for (const e of S.enemies) {
      if (e.state === 'dead') continue;
      const dx = p.x - e.x;
      const minGap = 44;
      if (Math.abs(dx) < minGap) {
        const push = (minGap - Math.abs(dx)) * 0.5;
        const sign = dx >= 0 ? 1 : -1;
        p.x = clamp(p.x + sign * push, minX, maxX);
      }
    }
  }
}

function startEnemyWindup(S, e, style = 'slash', events) {
  const spec = ENEMY_SPECS[e.type] || ENEMY_SPECS.bandit;
  e.state = 'windup';
  e.stateTimer = 0;
  e.attackStyle = style;
  e.attackHit = false;
  e.parriedThisSwing = false;
  const speedScale = e.isBoss ? (e.phase === 3 ? 0.84 : e.phase === 2 ? 0.92 : 1.0) : 1.0;
  e.stateDuration = (style === 'overhead' ? spec.windup * 1.18 : spec.windup) * speedScale;
  e.vx = 0;
  events.push({ type: 'enemy_glint', boss: e.isBoss });
}

function updateEnemies(S, dt, events) {
  const p = S.player;
  const minX = S.bossLocked ? S.act.bossArenaMin + 34 : 58;
  const maxX = S.bossLocked ? S.act.bossArenaMax - 34 : S.act.length - 58;

  for (const e of S.enemies) {
    const spec = ENEMY_SPECS[e.type] || ENEMY_SPECS.bandit;
    e.hurtFlash = Math.max(0, e.hurtFlash - dt);

    if (e.state === 'dead') {
      e.deathTimer += dt;
      e.vx *= Math.pow(0.01, dt);
      e.x = clamp(e.x + e.vx * dt, minX, maxX);
      continue;
    }

    const dx = p.x - e.x;
    const dist = Math.abs(dx);
    const toPlayerDir = dx >= 0 ? 1 : -1;

    // Alert radius
    if (!e.alerted && dist < (e.isBoss ? 720 : 540)) {
      e.alerted = true;
      e.state = 'approach';
      if (e.isBoss) {
        S.bossLocked = true;
        S.bannerText = 'DUEL · SHADOW RONIN';
        S.bannerTimer = 2.4;
        events.push({ type: 'boss_intro' });
      }
    }
    if (!e.alerted) continue;

    // Boss lock once player enters Moonlit Bridge arena
    if (e.isBoss && p.x >= S.act.bossArenaMin + 40 && !S.bossLocked) {
      S.bossLocked = true;
    }

    e.stateTimer += dt;
    e.aiCooldown = Math.max(0, e.aiCooldown - dt);

    if (e.state === 'staggered') {
      e.staggerTimer -= dt;
      e.vx *= Math.pow(0.02, dt);
      if (e.staggerTimer <= 0) {
        e.state = 'approach';
        e.stateTimer = 0;
        e.aiCooldown = 0.45;
      }
    } else if (e.state === 'hurt') {
      e.vx *= Math.pow(0.02, dt);
      if (e.stateTimer >= e.stateDuration) {
        // Captains and Ronin may raise guard immediately after taking a light hit
        if (spec.canGuard && dist < 130 && S.rng() < (e.isBoss ? 0.55 : 0.48)) {
          e.state = 'guard';
          e.dir = toPlayerDir;
          e.guardTimer = e.isBoss ? 0.65 : 0.95;
          e.stateTimer = 0;
        } else {
          e.state = 'approach';
          e.stateTimer = 0;
          e.aiCooldown = 0.28;
        }
      }
    } else if (e.state === 'guard') {
      e.dir = toPlayerDir;
      e.vx *= Math.pow(0.01, dt);
      e.guardTimer -= dt;
      if (e.guardTimer <= 0 || dist > 165) {
        e.state = 'approach';
        e.stateTimer = 0;
        e.aiCooldown = 0.25;
      }
    } else if (e.state === 'feint') {
      // Shadow Ronin deceptive crouch-dash behind or step-back feint
      e.dir = toPlayerDir;
      const t = clamp(e.stateTimer / e.stateDuration, 0, 1);
      e.vx = toPlayerDir * (t < 0.5 ? -180 : 340);
      if (Math.floor(e.stateTimer * 24) !== Math.floor((e.stateTimer - dt) * 24)) {
        spawnAfterimage(S, e.x, e.dir, 'dash', 0.34);
      }
      if (e.stateTimer >= e.stateDuration) {
        e.dir = p.x >= e.x ? 1 : -1;
        e.comboLeft = e.phase === 3 ? 2 : 1;
        startEnemyWindup(S, e, 'overhead', events);
      }
    } else if (e.state === 'iaiCharge') {
      // Shadow Ronin Phase 3 Charged Iaijutsu Dash!
      e.dir = toPlayerDir;
      e.vx *= Math.pow(0.01, dt);
      if (e.stateTimer >= e.stateDuration) {
        e.state = 'iaiDash';
        e.stateTimer = 0;
        e.stateDuration = 0.26;
        e.attackStyle = 'iaijutsu';
        e.attackHit = false;
        e.parriedThisSwing = false;
        e.iaiStartX = e.x;
        e.iaiTargetX = clamp(p.x + e.dir * 86, minX, maxX);
        spawnSlashArc(S, {
          x: e.x + e.dir * 80,
          yOffset: -60,
          dir: e.dir,
          style: 'iaijutsu',
          radius: 145,
          duration: 0.3,
          isEnemy: true,
        });
        events.push({ type: 'slash', style: 'iaijutsu' });
      }
    } else if (e.state === 'iaiDash') {
      const t = clamp(e.stateTimer / e.stateDuration, 0, 1);
      const ease = 1 - Math.pow(1 - t, 2.4);
      e.x = e.iaiStartX + (e.iaiTargetX - e.iaiStartX) * ease;
      e.vx = 0;
      if (Math.floor(t * 14) !== Math.floor((t - dt / e.stateDuration) * 14)) {
        spawnAfterimage(S, e.x, e.dir, 'dash', 0.45);
      }
      if (!e.attackHit && !e.parriedThisSwing && Math.abs(p.x - e.x) < 92) {
        e.attackHit = true;
        handleEnemyStrikeOnPlayer(S, e, events);
      }
      if (e.state === 'iaiDash' && e.stateTimer >= e.stateDuration) {
        e.state = 'recover';
        e.stateTimer = 0;
        e.stateDuration = 0.62;
        e.aiCooldown = 0.68;
      }
    } else if (e.state === 'windup') {
      e.dir = toPlayerDir;
      e.vx *= Math.pow(0.01, dt);
      if (e.stateTimer >= e.stateDuration) {
        e.state = 'attack';
        e.stateTimer = 0;
        e.stateDuration = spec.active;
        e.attackHit = false;
        e.vx = e.dir * (e.type === 'spearman' ? 235 : 175);
        spawnSlashArc(S, {
          x: e.x + e.dir * (e.type === 'spearman' ? 58 : 42),
          yOffset: -60,
          dir: e.dir,
          style: e.type === 'spearman' ? 'thrust' : e.attackStyle === 'overhead' ? 'heavy' : 'enemy',
          radius: spec.reach * 0.88,
          duration: 0.2,
          isEnemy: true,
        });
        events.push({ type: 'slash', style: 'enemy' });
      }
    } else if (e.state === 'attack') {
      e.vx *= Math.pow(0.03, dt);
      if (!e.attackHit && !e.parriedThisSwing && e.stateTimer >= e.stateDuration * 0.2) {
        const rel = (p.x - e.x) * e.dir;
        if (rel >= -18 && rel <= spec.reach + 12) {
          e.attackHit = true;
          handleEnemyStrikeOnPlayer(S, e, events);
        }
      }
      if (e.state === 'attack' && e.stateTimer >= e.stateDuration) {
        if (e.comboLeft > 0 && p.state !== 'dead' && Math.abs(p.x - e.x) < spec.reach + 65) {
          e.comboLeft -= 1;
          startEnemyWindup(S, e, e.comboLeft === 0 ? 'overhead' : 'slash', events);
        } else {
          e.state = 'recover';
          e.stateTimer = 0;
          e.stateDuration = spec.recover * (e.isBoss && e.phase === 3 ? 0.78 : 1);
          e.aiCooldown = (e.isBoss ? 0.42 : 0.68) + S.rng() * 0.35;
        }
      }
    } else if (e.state === 'recover') {
      e.vx *= Math.pow(0.02, dt);
      if (e.stateTimer >= e.stateDuration) {
        e.state = 'approach';
        e.stateTimer = 0;
      }
    } else {
      // approach / duel spacing
      e.dir = toPlayerDir;
      e.strafeTimer -= dt;
      if (e.strafeTimer <= 0) {
        e.strafeTimer = 0.65 + S.rng() * 0.7;
        e.strafeSign = S.rng() < 0.5 ? 1 : -1;
      }

      // Check if another non-boss enemy is already swinging (cinematic Kurosawa duel discipline!)
      const otherAttacking = !e.isBoss && S.enemies.some(
        (o) => o.id !== e.id && o.state !== 'dead' && (o.state === 'windup' || o.state === 'attack')
      );

      // Boss special moves at mid-range
      if (e.isBoss && e.aiCooldown <= 0 && p.state !== 'dead') {
        if (e.phase >= 3 && dist > 155 && dist < 390 && S.rng() < 0.52) {
          e.state = 'iaiCharge';
          e.stateTimer = 0;
          e.stateDuration = 0.66;
          e.vx = 0;
          spawnClashRing(S, e.x - e.dir * 10, -48, 1.2, true);
          events.push({ type: 'enemy_glint', boss: true });
          continue;
        }
        if (e.phase >= 2 && dist > 105 && dist < 245 && S.rng() < 0.36) {
          e.state = 'feint';
          e.stateTimer = 0;
          e.stateDuration = 0.34;
          events.push({ type: 'roll' });
          continue;
        }
      }

      if (dist > spec.idealDist + 14) {
        const pace = otherAttacking ? 0.52 : 1.0;
        e.vx = toPlayerDir * spec.speed * pace;
        e.walkCycle += dt * 7.8 * pace;
      } else if (dist < spec.idealDist - 32 && e.type === 'spearman') {
        e.vx = -toPlayerDir * spec.speed * 0.65;
        e.walkCycle += dt * 5.2;
      } else {
        // Ready in strike range
        e.vx *= Math.pow(0.01, dt);
        if (e.aiCooldown <= 0 && !otherAttacking && p.state !== 'dead') {
          const wantGuard = spec.canGuard && (p.state === 'light1' || p.state === 'light2') && S.rng() < 0.5;
          if (wantGuard) {
            e.state = 'guard';
            e.guardTimer = 0.72;
            e.stateTimer = 0;
          } else {
            const maxC = e.isBoss ? (e.phase === 3 ? 3 : e.phase === 2 ? 2 : 2) : spec.comboMax;
            e.comboLeft = maxC > 1 && S.rng() < 0.62 ? maxC - 1 : 0;
            const style = e.type === 'spearman' ? 'thrust' : (e.type === 'captain' && S.rng() < 0.45 ? 'overhead' : 'slash');
            startEnemyWindup(S, e, style, events);
          }
        }
      }
    }

    if (e.state !== 'iaiDash') {
      e.x = clamp(e.x + e.vx * dt, minX, maxX);
    }
  }

  // Soft separation among living enemies so silhouettes stay readable
  for (let i = 0; i < S.enemies.length; i++) {
    const a = S.enemies[i];
    if (a.state === 'dead') continue;
    for (let j = i + 1; j < S.enemies.length; j++) {
      const b = S.enemies[j];
      if (b.state === 'dead') continue;
      const gap = a.x - b.x;
      if (Math.abs(gap) < 54) {
        const push = (54 - Math.abs(gap)) * 0.42;
        const sign = gap >= 0 ? 1 : -1;
        a.x = clamp(a.x + sign * push, minX, maxX);
        b.x = clamp(b.x - sign * push, minX, maxX);
      }
    }
  }
}

function updateShrineAndProgression(S, dt, events) {
  const p = S.player;
  const shrine = S.shrine;
  if (shrine) {
    shrine.ringTimer = Math.max(0, shrine.ringTimer - dt);
    if (shrine.used) {
      shrine.glow = Math.min(1, shrine.glow + dt * 2.5);
    }
    if (!shrine.used && p.state !== 'dead' && Math.abs(p.x - shrine.x) < 62) {
      shrine.used = true;
      shrine.ringTimer = 1.4;
      p.hp = p.maxHp;
      p.stamina = p.maxStamina;
      S.checkpoint = {
        x: shrine.x,
        actIndex: S.actIndex,
        usedShrine: true,
      };
      S.score += 250;
      spawnClashRing(S, shrine.x, -86, 1.45, true);
      addFloatingText(S, shrine.x, -138, 'SHRINE · VITALITY RESTORED', true);
      events.push({ type: 'shrine' });
    }
  }

  // Check Act Completion / Victory
  const aliveCount = S.enemies.filter((e) => e.state !== 'dead').length;
  if (S.act.isBossAct) {
    if (S.bossDefeated && S.status === 'playing') {
      S.actClearTimer += dt;
      if (S.actClearTimer >= 1.55) {
        S.status = 'victory';
        S.score += p.hp * 200;
        S.causeText = `The Shadow Ronin falls beneath the pale moon. Score ${S.score} · ${S.parries} Parries · ${S.finishers} Finishers.`;
        events.push({ type: 'victory' });
      }
    }
  } else if (aliveCount === 0 && p.x >= S.act.gateX - 180 && S.status === 'playing') {
    S.status = 'act_clear';
    S.actClearTimer = 0;
    S.score += 500;
    S.bannerText = `${S.act.code} CLEARED`;
    S.bannerTimer = 2.0;
    events.push({ type: 'act_clear' });
  }
}

function updateEffectsAndCamera(S, dt) {
  const p = S.player;

  // Combo decay
  if (S.comboTimer > 0) {
    S.comboTimer -= dt;
    if (S.comboTimer <= 0) S.combo = 0;
  }

  if (S.bannerTimer > 0) {
    S.bannerTimer = Math.max(0, S.bannerTimer - dt);
  }

  // Camera follow with cinematic framing
  let targetX = p.x + p.dir * 125;
  // On Act I opening, keep both hero & approaching bandit symmetrically composed
  if (S.actIndex === 0 && p.x < 340) {
    targetX = 400;
  }
  if (S.bossLocked) {
    const boss = S.enemies.find((e) => e.isBoss && e.state !== 'dead');
    if (boss) {
      targetX = (p.x + boss.x) * 0.5;
    }
    targetX = clamp(targetX, S.act.bossArenaMin + 240, S.act.bossArenaMax - 240);
  } else {
    targetX = clamp(targetX, 340, S.act.length - 340);
  }

  S.camera.targetX = targetX;
  S.camera.x += (targetX - S.camera.x) * Math.min(1, dt * 5.2);

  if (S.camera.shakeMag > 0.1) {
    S.camera.shakeX = (S.rng() * 2 - 1) * S.camera.shakeMag;
    S.camera.shakeY = (S.rng() * 2 - 1) * S.camera.shakeMag * 0.6;
    S.camera.shakeMag *= Math.pow(0.0015, dt);
  } else {
    S.camera.shakeMag = 0;
    S.camera.shakeX = 0;
    S.camera.shakeY = 0;
  }

  S.camera.zoomPulse *= Math.pow(0.015, dt);
  S.camera.flashAlpha *= Math.pow(0.005, dt);
  S.camera.invertTimer = Math.max(0, S.camera.invertTimer - dt);

  // Decay slash arcs
  for (let i = S.effects.slashArcs.length - 1; i >= 0; i--) {
    S.effects.slashArcs[i].life -= dt;
    if (S.effects.slashArcs[i].life <= 0) S.effects.slashArcs.splice(i, 1);
  }

  // Decay clash rings
  for (let i = S.effects.clashRings.length - 1; i >= 0; i--) {
    S.effects.clashRings[i].life -= dt;
    if (S.effects.clashRings[i].life <= 0) S.effects.clashRings.splice(i, 1);
  }

  // Update ink splashes
  for (let i = S.effects.inkSplashes.length - 1; i >= 0; i--) {
    const sp = S.effects.inkSplashes[i];
    sp.life -= dt;
    sp.x += sp.vx * dt;
    sp.yOffset += sp.vy * dt;
    sp.vy += 680 * dt;
    if (sp.yOffset > 0) {
      sp.yOffset = 0;
      sp.vx *= 0.4;
      sp.vy = 0;
    }
    if (sp.life <= 0) S.effects.inkSplashes.splice(i, 1);
  }

  // Update embers / ash
  for (const em of S.effects.embers) {
    em.phase += dt * 2.2;
    em.x += (em.vx + Math.sin(em.phase) * 18) * dt;
    em.y += em.vy * dt;
    if (em.y < -0.05 || em.x < S.camera.x - 680) {
      em.x = S.camera.x + 560 + S.rng() * 140;
      em.y = 0.25 + S.rng() * 0.72;
    } else if (em.x > S.camera.x + 720) {
      em.x = S.camera.x - 620;
    }
  }

  // Update floating texts
  for (let i = S.effects.floatingTexts.length - 1; i >= 0; i--) {
    const ft = S.effects.floatingTexts[i];
    ft.life -= dt;
    ft.yOffset -= 26 * dt;
    if (ft.life <= 0) S.effects.floatingTexts.splice(i, 1);
  }

  // Update afterimages
  for (let i = S.effects.afterimages.length - 1; i >= 0; i--) {
    const ai = S.effects.afterimages[i];
    ai.life -= dt;
    if (ai.life <= 0) S.effects.afterimages.splice(i, 1);
  }
}

export function stepSimulation(S, input, rawDt = FIXED_DT) {
  const events = [];
  S.elapsedSec += rawDt;

  if (S.status === 'act_clear') {
    S.actClearTimer += rawDt;
    updateEffectsAndCamera(S, rawDt);
    if (S.actClearTimer >= 1.45) {
      loadActIntoState(S, S.actIndex + 1, { preserveStats: true });
      events.push({ type: 'act_enter', stage: S.act.stage });
    }
    return events;
  }

  if (S.status === 'victory' || S.status === 'defeated') {
    updateEffectsAndCamera(S, rawDt * 0.5);
    return events;
  }

  // Hit-stop freeze frame (still animates flash/shake slightly!)
  if (S.hitStop > 0) {
    S.hitStop = Math.max(0, S.hitStop - rawDt);
    if (S.camera.shakeMag > 0.1) {
      S.camera.shakeX = (S.rng() * 2 - 1) * S.camera.shakeMag;
      S.camera.shakeY = (S.rng() * 2 - 1) * S.camera.shakeMag * 0.6;
    }
    return events;
  }

  // Dramatic Kurosawa slow-mo window on Perfect Parry & Finisher
  let dt = rawDt;
  if (S.slowMoTimer > 0) {
    S.slowMoTimer = Math.max(0, S.slowMoTimer - rawDt);
    dt = rawDt * S.slowMoScale;
  }

  updatePlayer(S, input || {}, dt, events);
  updateEnemies(S, dt, events);
  updateShrineAndProgression(S, dt, events);
  updateEffectsAndCamera(S, dt);

  return events;
}

export function computeProgress(S) {
  const actFrac = clamp(S.player.x / Math.max(1, S.act.gateX), 0, 1);
  return Math.round(((S.actIndex + actFrac) / ACTS.length) * 100);
}
