export const MODES = Object.freeze({
  journey: Object.freeze({
    id: 'journey',
    name: 'Full Journey',
    tagline: '2 Stages · Full Story Arc',
    startStage: 'sanctuary',
    hasBossStage: true,
  }),
  sanctuary: Object.freeze({
    id: 'sanctuary',
    name: 'Sky Sanctuary',
    tagline: 'Stage 1 · Wraith Gauntlet',
    startStage: 'sanctuary',
    hasBossStage: false,
  }),
  'boss-rush': Object.freeze({
    id: 'boss-rush',
    name: 'Abyss Guardian',
    tagline: 'Stage 2 · Immediate Boss Duel',
    startStage: 'abyss',
    hasBossStage: true,
  }),
});

export const ASPECT_STATS = Object.freeze({
  azure: Object.freeze({
    id: 'azure',
    slashMul: 1.0,
    flameMul: 1.0,
    spiritRegen: 13.5,
    dashCd: 0.72,
    parryStaggerMul: 1.0,
  }),
  solar: Object.freeze({
    id: 'solar',
    slashMul: 1.16,
    flameMul: 1.24,
    spiritRegen: 11.5,
    dashCd: 0.78,
    parryStaggerMul: 1.0,
  }),
  void: Object.freeze({
    id: 'void',
    slashMul: 1.05,
    flameMul: 1.0,
    spiritRegen: 12.5,
    dashCd: 0.56,
    parryStaggerMul: 1.42,
  }),
});

export const STAGE_LAYOUT = Object.freeze({
  sanctuary: Object.freeze({
    spawnX: 0,
    spawnZ: 34.0,
    gapStartZ: 21.0,
    gapEndZ: 13.0,
    stairsStartZ: -24.0,
    stairsEndZ: -36.0,
    terraceY: 4.2,
    portalX: 0,
    portalY: 4.2,
    portalZ: -42.5,
    minZ: -44.2,
    maxZ: 40.5,
  }),
  abyss: Object.freeze({
    spawnX: 0,
    spawnZ: 16.5,
    bossSpawnX: 0,
    bossSpawnZ: -9.5,
    arenaRadius: 23.8,
  }),
});

export const FLOATING_SLABS = Object.freeze([
  Object.freeze({ x: -0.7, z: 18.4, rx: 2.75, rz: 1.95, baseY: 0.08, bobAmp: 0.14, phase: 0.0 }),
  Object.freeze({ x: 0.85, z: 15.1, rx: 2.75, rz: 1.95, baseY: 0.12, bobAmp: 0.14, phase: 1.9 }),
]);

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function wrapAngle(a) {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

export function getSurfaceBumpPure(x, z) {
  const nx = Number.isFinite(x) ? x : 0;
  const nz = Number.isFinite(z) ? z : 0;
  return (
    Math.sin(nx * 0.24 + nz * 0.19) * 0.065 +
    Math.cos(nx * 0.51 - nz * 0.37) * 0.035 +
    Math.sin(nx * 1.13 + nz * 0.91) * 0.014
  );
}

export function getSanctuaryHalfWidth(z) {
  if (z > 21.0) return 11.5;
  if (z >= 13.0) return 7.4;
  if (z > -24.0) return 16.5;
  if (z >= -36.0) return 8.8;
  return 11.2;
}

export function getGroundInfo(stage, x, z, time = 0) {
  const px = Number.isFinite(x) ? x : 0;
  const pz = Number.isFinite(z) ? z : 0;

  if (stage === 'abyss') {
    const r = Math.hypot(px, pz);
    const onCauseway = pz >= 20.5 && pz <= 32.0 && Math.abs(px) <= 4.2;
    const onFloor = r <= STAGE_LAYOUT.abyss.arenaRadius + 1.2 || onCauseway;
    return {
      y: onFloor ? 0 : -18.0,
      solid: onFloor,
      surface: 'wet-obsidian',
      onGap: !onFloor,
    };
  }

  const s = STAGE_LAYOUT.sanctuary;
  if (pz <= s.gapStartZ && pz >= s.gapEndZ) {
    if (px >= 4.2 && px <= 7.2) {
      const archLift = Math.sin(((pz - s.gapEndZ) / (s.gapStartZ - s.gapEndZ)) * Math.PI) * 0.28;
      return { y: archLift, solid: true, surface: 'mossy-stone', onGap: false };
    }
    for (let i = 0; i < FLOATING_SLABS.length; i += 1) {
      const sl = FLOATING_SLABS[i];
      if (Math.abs(px - sl.x) <= sl.rx && Math.abs(pz - sl.z) <= sl.rz) {
        const y = sl.baseY + Math.sin(time * 1.9 + sl.phase) * sl.bobAmp;
        return { y, solid: true, surface: 'mossy-stone', onGap: false };
      }
    }
    return { y: -14.0, solid: false, surface: 'chasm', onGap: true };
  }

  if (pz <= s.stairsEndZ) {
    return { y: s.terraceY, solid: true, surface: 'carved-stone', onGap: false };
  }

  if (pz < s.stairsStartZ && pz > s.stairsEndZ) {
    const t = clamp((s.stairsStartZ - pz) / (s.stairsStartZ - s.stairsEndZ), 0, 1);
    return { y: t * s.terraceY, solid: true, surface: 'carved-stone', onGap: false };
  }

  const pathCenter = Math.sin(pz * 0.08) * 1.1;
  const distPath = Math.abs(px - pathCenter);
  const meadowMix = smoothstep(2.6, 6.2, distPath);
  const bump = getSurfaceBumpPure(px, pz) * (0.25 + meadowMix * 1.45);
  const edgeRoll = smoothstep(8.5, 16.0, distPath) * 0.42;
  return {
    y: bump + edgeRoll,
    solid: true,
    surface: meadowMix > 0.45 ? 'meadow-moss' : 'mossy-stone',
    onGap: false,
  };
}

export function clampToPlayableArea(stage, x, z) {
  let nx = Number.isFinite(x) ? x : 0;
  let nz = Number.isFinite(z) ? z : 0;
  if (stage === 'abyss') {
    const r = Math.hypot(nx, nz);
    const maxR = STAGE_LAYOUT.abyss.arenaRadius;
    if (r > maxR) {
      const s = maxR / r;
      nx *= s;
      nz *= s;
    }
    return { x: nx, z: nz };
  }

  const s = STAGE_LAYOUT.sanctuary;
  nz = clamp(nz, s.minZ, s.maxZ);
  const halfW = getSanctuaryHalfWidth(nz);
  nx = clamp(nx, -halfW, halfW);
  if (nz < -40.8 && Math.abs(nx) > 4.6) {
    nx = Math.sign(nx) * 4.6;
  }
  return { x: nx, z: nz };
}

const COMBO_STEPS = Object.freeze([
  Object.freeze({ duration: 0.30, hitAt: 0.10, range: 3.45, arcCos: 0.05, damage: 22, stagger: 12, lunge: 4.2 }),
  Object.freeze({ duration: 0.32, hitAt: 0.11, range: 3.65, arcCos: -0.08, damage: 28, stagger: 15, lunge: 4.8 }),
  Object.freeze({ duration: 0.42, hitAt: 0.16, range: 4.25, arcCos: -0.35, damage: 42, stagger: 24, lunge: 6.4 }),
]);

export function createCombatEngine(opts = {}) {
  const onEvent = typeof opts.onEvent === 'function' ? opts.onEvent : () => {};

  let modeId = 'journey';
  let aspectId = 'azure';
  let stage = 'sanctuary';
  let simTime = 0;
  let stageTime = 0;
  let bossFightStartTime = 0;
  let bossFightElapsed = 0;
  let hitStopTimer = 0;
  let shakeIntensity = 0;
  let slowMoTimer = 0;

  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let comboDecayTimer = 0;
  let wraithsSlain = 0;
  let waveIndex = 0;
  let totalWaves = 2;
  let portalOpen = false;
  let portalTriggered = false;
  let runEnded = false;
  let runWon = false;
  let bossDefeated = false;

  const kiro = {
    x: 0,
    y: 0,
    z: 34,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    groundY: 0,
    grounded: true,
    surfaceType: 'mossy-stone',
    hp: 100,
    maxHp: 100,
    spirit: 100,
    maxSpirit: 100,
    comboStep: 0,
    comboResetTimer: 0,
    attackTimer: 0,
    attackDuration: 0.3,
    attackHitDone: false,
    slashCd: 0,
    flameCd: 0,
    flameCdMax: 2.1,
    flameCastTimer: 0,
    dashCd: 0,
    dashCdMax: 0.72,
    dashTimer: 0,
    dashDirX: 0,
    dashDirZ: -1,
    parryCd: 0,
    parryCdMax: 1.45,
    parryTimer: 0,
    invulnTimer: 0,
    hurtTimer: 0,
    airPlunge: false,
    finisherTimer: 0,
    finisherDuration: 1.25,
    finisherImpactDone: false,
    finisherStartX: 0,
    finisherStartZ: 0,
    finisherTargetX: 0,
    finisherTargetZ: 0,
    suspHeave: 0,
    suspVel: 0,
    suspRoll: 0,
    suspPitch: 0,
    slipAngle: 0,
    leftFootLoad: 0.5,
    rightFootLoad: 0.5,
    safeX: 0,
    safeY: 0,
    safeZ: 34,
  };

  let nextEntityId = 1;
  const wraiths = [];
  const projectiles = [];
  const shockwaves = [];

  const boss = {
    active: false,
    x: 0,
    y: 0,
    z: -9.5,
    yaw: Math.PI,
    hp: 680,
    maxHp: 680,
    stagger: 0,
    maxStagger: 100,
    phase: 1,
    phaseLabel: 'PHASE I · SHADOW TITAN',
    state: 'idle',
    stateTimer: 1.2,
    stateDuration: 1.2,
    actionHitDone: false,
    moveSpeed: 0,
    hurtTimer: 0,
    deathTimer: 0,
    finisherReady: false,
    attackCounter: 0,
  };

  function emit(type, payload) {
    onEvent(type, payload);
  }

  function getAspectStats() {
    return ASPECT_STATS[aspectId] || ASPECT_STATS.azure;
  }

  function spawnWave(waveIdx) {
    wraiths.length = 0;
    const defs =
      waveIdx === 0
        ? [
            { x: -5.2, z: 4.5, variant: 'wraith' },
            { x: 0.5, z: -1.5, variant: 'wraith' },
            { x: 5.8, z: 3.5, variant: 'wraith' },
          ]
        : [
            { x: -7.5, z: -11.5, variant: 'stalker' },
            { x: -1.2, z: -16.0, variant: 'wraith' },
            { x: 4.8, z: -14.0, variant: 'wraith' },
            { x: 7.4, z: -9.0, variant: 'stalker' },
          ];

    for (let i = 0; i < defs.length; i += 1) {
      const d = defs[i];
      const g = getGroundInfo('sanctuary', d.x, d.z, simTime);
      const isStalker = d.variant === 'stalker';
      wraiths.push({
        id: nextEntityId++,
        variant: d.variant,
        x: d.x,
        y: g.y,
        z: d.z,
        vx: 0,
        vz: 0,
        yaw: 0,
        groundY: g.y,
        hp: isStalker ? 86 : 62,
        maxHp: isStalker ? 86 : 62,
        alive: true,
        state: 'stalk',
        stateTimer: 0.7 + i * 0.35,
        attackCd: 1.4 + i * 0.45,
        hurtTimer: 0,
        deathTimer: 0,
        orbitSign: i % 2 === 0 ? 1 : -1,
        hitDone: false,
      });
    }
    emit('wave-spawn', { wave: waveIdx + 1, totalWaves, count: defs.length });
  }

  function resetBossState() {
    boss.active = true;
    boss.x = STAGE_LAYOUT.abyss.bossSpawnX;
    boss.y = 0;
    boss.z = STAGE_LAYOUT.abyss.bossSpawnZ;
    boss.yaw = Math.PI;
    boss.maxHp = 680;
    boss.hp = boss.maxHp;
    boss.stagger = 0;
    boss.maxStagger = 100;
    boss.phase = 1;
    boss.phaseLabel = 'PHASE I · SHADOW TITAN';
    boss.state = 'approach';
    boss.stateTimer = 1.4;
    boss.stateDuration = 1.4;
    boss.actionHitDone = false;
    boss.moveSpeed = 0;
    boss.hurtTimer = 0;
    boss.deathTimer = 0;
    boss.finisherReady = false;
    boss.attackCounter = 0;
    bossFightStartTime = simTime;
    bossFightElapsed = 0;
  }

  function setupStage(nextStage) {
    stage = nextStage === 'abyss' ? 'abyss' : 'sanctuary';
    stageTime = 0;
    projectiles.length = 0;
    shockwaves.length = 0;
    wraiths.length = 0;
    portalOpen = false;
    portalTriggered = false;

    const aStats = getAspectStats();
    kiro.vx = 0;
    kiro.vy = 0;
    kiro.vz = 0;
    kiro.yaw = 0;
    kiro.grounded = true;
    kiro.airPlunge = false;
    kiro.attackTimer = 0;
    kiro.dashTimer = 0;
    kiro.parryTimer = 0;
    kiro.finisherTimer = 0;
    kiro.flameCastTimer = 0;
    kiro.invulnTimer = 0.6;
    kiro.dashCdMax = aStats.dashCd;
    kiro.spirit = Math.min(kiro.maxSpirit, Math.max(kiro.spirit, 75));

    if (stage === 'sanctuary') {
      kiro.x = STAGE_LAYOUT.sanctuary.spawnX;
      kiro.z = STAGE_LAYOUT.sanctuary.spawnZ;
      const g = getGroundInfo('sanctuary', kiro.x, kiro.z, simTime);
      kiro.y = g.y;
      kiro.groundY = g.y;
      kiro.surfaceType = g.surface;
      kiro.safeX = kiro.x;
      kiro.safeY = kiro.y;
      kiro.safeZ = kiro.z;
      boss.active = false;
      waveIndex = 0;
      totalWaves = 2;
      spawnWave(0);
    } else {
      kiro.x = STAGE_LAYOUT.abyss.spawnX;
      kiro.z = STAGE_LAYOUT.abyss.spawnZ;
      kiro.y = 0;
      kiro.groundY = 0;
      kiro.surfaceType = 'wet-obsidian';
      kiro.safeX = kiro.x;
      kiro.safeY = 0;
      kiro.safeZ = kiro.z;
      kiro.hp = Math.min(kiro.maxHp, Math.max(kiro.hp, 70));
      resetBossState();
    }

    emit('stage-enter', { stage, mode: modeId });
  }

  function startRun(nextMode = 'journey', nextAspect = 'azure') {
    modeId = MODES[nextMode] ? nextMode : 'journey';
    aspectId = ASPECT_STATS[nextAspect] ? nextAspect : 'azure';
    simTime = 0;
    stageTime = 0;
    hitStopTimer = 0;
    shakeIntensity = 0;
    slowMoTimer = 0;
    score = 0;
    combo = 0;
    maxCombo = 0;
    comboDecayTimer = 0;
    wraithsSlain = 0;
    runEnded = false;
    runWon = false;
    bossDefeated = false;

    kiro.hp = kiro.maxHp;
    kiro.spirit = kiro.maxSpirit;
    kiro.slashCd = 0;
    kiro.flameCd = 0;
    kiro.dashCd = 0;
    kiro.parryCd = 0;
    kiro.comboStep = 0;
    kiro.comboResetTimer = 0;
    kiro.suspHeave = 0;
    kiro.suspVel = 0;
    kiro.suspRoll = 0;
    kiro.suspPitch = 0;
    kiro.slipAngle = 0;

    setupStage(MODES[modeId].startStage);
    return getSnapshot();
  }

  function setAspect(nextAspect) {
    if (ASPECT_STATS[nextAspect]) {
      aspectId = nextAspect;
      kiro.dashCdMax = ASPECT_STATS[aspectId].dashCd;
    }
    return aspectId;
  }

  function enterStage(nextStage) {
    runEnded = false;
    runWon = false;
    setupStage(nextStage);
    return getSnapshot();
  }

  function registerHitCombo(points, spiritGain = 7) {
    combo += 1;
    if (combo > maxCombo) maxCombo = combo;
    comboDecayTimer = 4.2;
    const mult = 1 + Math.min(2.5, (combo - 1) * 0.12);
    score += Math.round(points * mult);
    kiro.spirit = clamp(kiro.spirit + spiritGain, 0, kiro.maxSpirit);
  }

  function findNearestTarget(maxDist = 14) {
    let best = null;
    let bestDist = maxDist;
    if (stage === 'sanctuary') {
      for (let i = 0; i < wraiths.length; i += 1) {
        const w = wraiths[i];
        if (!w.alive) continue;
        const d = Math.hypot(w.x - kiro.x, w.z - kiro.z);
        if (d < bestDist) {
          bestDist = d;
          best = w;
        }
      }
    } else if (boss.active && boss.hp > 0) {
      const d = Math.hypot(boss.x - kiro.x, boss.z - kiro.z);
      if (d < maxDist + 6) {
        best = boss;
      }
    }
    return best;
  }

  function damageWraith(w, amount, knockback, heavy = false) {
    if (!w.alive) return;
    w.hp = Math.max(0, w.hp - amount);
    w.hurtTimer = 0.24;
    const dx = w.x - kiro.x;
    const dz = w.z - kiro.z;
    const len = Math.hypot(dx, dz) || 1;
    w.vx += (dx / len) * knockback;
    w.vz += (dz / len) * knockback;
    hitStopTimer = Math.max(hitStopTimer, heavy ? 0.052 : 0.036);
    shakeIntensity = Math.max(shakeIntensity, heavy ? 0.34 : 0.16);
    registerHitCombo(heavy ? 65 : 35, heavy ? 11 : 7);
    emit('hit', { target: 'wraith', x: w.x, y: w.y + 1.25, z: w.z, damage: amount, heavy, killed: w.hp <= 0 });

    if (w.hp <= 0) {
      w.alive = false;
      w.deathTimer = 0.55;
      wraithsSlain += 1;
      score += w.variant === 'stalker' ? 240 : 160;
      kiro.hp = Math.min(kiro.maxHp, kiro.hp + 6);
      emit('wraith-slain', { id: w.id, variant: w.variant, x: w.x, y: w.y + 1.1, z: w.z, totalSlain: wraithsSlain });
    }
  }

  function updateBossPhase() {
    const ratio = boss.hp / Math.max(1, boss.maxHp);
    let nextPhase = 1;
    let label = 'PHASE I · SHADOW TITAN';
    if (ratio <= 0.34) {
      nextPhase = 3;
      label = 'PHASE III · ABYSS SOVEREIGN';
    } else if (ratio <= 0.67) {
      nextPhase = 2;
      label = 'PHASE II · RIFT COLOSSUS';
    }
    if (nextPhase !== boss.phase) {
      boss.phase = nextPhase;
      boss.phaseLabel = label;
      shakeIntensity = Math.max(shakeIntensity, 0.52);
      shockwaves.push({
        id: nextEntityId++,
        owner: 'boss',
        x: boss.x,
        y: 0.06,
        z: boss.z,
        radius: 2.2,
        maxRadius: 21.0,
        speed: 13.5,
        damage: 14,
        hitPlayer: false,
        color: 0x28e8ff,
      });
      emit('boss-phase', { phase: nextPhase, label });
    }
  }

  function damageBoss(amount, staggerGain, heavy = false, isFinisher = false) {
    if (!boss.active || boss.hp <= 0) return;
    const effDmg = boss.state === 'staggered' && !isFinisher ? Math.round(amount * 1.25) : amount;
    boss.hp = Math.max(0, boss.hp - effDmg);
    boss.hurtTimer = 0.2;
    hitStopTimer = Math.max(hitStopTimer, isFinisher ? 0.095 : heavy ? 0.05 : 0.034);
    shakeIntensity = Math.max(shakeIntensity, isFinisher ? 0.85 : heavy ? 0.38 : 0.18);
    registerHitCombo(isFinisher ? 450 : heavy ? 80 : 45, isFinisher ? 35 : 8);

    if (boss.state !== 'staggered' && boss.hp > 0 && !isFinisher) {
      boss.stagger = clamp(boss.stagger + staggerGain, 0, boss.maxStagger);
      if (boss.stagger >= boss.maxStagger) {
        boss.state = 'staggered';
        boss.stateTimer = 5.2;
        boss.stateDuration = 5.2;
        boss.finisherReady = true;
        emit('boss-staggered', { x: boss.x, y: boss.y, z: boss.z });
      }
    }

    if (boss.hp > 0 && boss.hp <= boss.maxHp * 0.22) {
      boss.finisherReady = true;
    }

    emit('hit', {
      target: 'boss',
      x: boss.x,
      y: boss.y + 2.2,
      z: boss.z,
      damage: effDmg,
      heavy: heavy || isFinisher,
      isFinisher,
      killed: boss.hp <= 0,
    });

    if (boss.hp <= 0) {
      boss.deathTimer = 1.4;
      boss.finisherReady = false;
      boss.state = 'defeated';
      bossDefeated = true;
      bossFightElapsed = Math.max(0.5, simTime - bossFightStartTime);
      score += 1200;
      shockwaves.push({
        id: nextEntityId++,
        owner: 'player',
        x: boss.x,
        y: 0.08,
        z: boss.z,
        radius: 1.8,
        maxRadius: 24.0,
        speed: 22.0,
        damage: 0,
        hitPlayer: true,
        color: 0x38f2ff,
      });
      emit('boss-defeated', {
        x: boss.x,
        y: boss.y,
        z: boss.z,
        bossTimeSec: Number(bossFightElapsed.toFixed(1)),
      });
    } else {
      updateBossPhase();
    }
  }

  function hurtKiro(amount, srcX, srcZ, allowParry = true) {
    if (runEnded || kiro.finisherTimer > 0) return false;

    if (allowParry && kiro.parryTimer > 0) {
      const aStats = getAspectStats();
      kiro.parryTimer = 0;
      kiro.invulnTimer = Math.max(kiro.invulnTimer, 0.52);
      kiro.spirit = clamp(kiro.spirit + 30, 0, kiro.maxSpirit);
      hitStopTimer = 0.072;
      shakeIntensity = Math.max(shakeIntensity, 0.42);
      registerHitCombo(120, 18);
      emit('parry-success', { x: kiro.x, y: kiro.y + 1.2, z: kiro.z });

      if (stage === 'abyss' && boss.active && boss.hp > 0) {
        damageBoss(Math.round(38 * aStats.parryStaggerMul), Math.round(38 * aStats.parryStaggerMul), true, false);
      } else {
        for (let i = 0; i < wraiths.length; i += 1) {
          const w = wraiths[i];
          if (!w.alive) continue;
          if (Math.hypot(w.x - kiro.x, w.z - kiro.z) <= 4.8) {
            damageWraith(w, Math.round(36 * aStats.parryStaggerMul), 9.5, true);
          }
        }
      }
      return false;
    }

    if (kiro.invulnTimer > 0 || kiro.dashTimer > 0) {
      return false;
    }

    kiro.hp = Math.max(0, kiro.hp - amount);
    kiro.hurtTimer = 0.34;
    kiro.invulnTimer = 0.65;
    combo = 0;
    comboDecayTimer = 0;
    shakeIntensity = Math.max(shakeIntensity, 0.42);

    const dx = kiro.x - srcX;
    const dz = kiro.z - srcZ;
    const len = Math.hypot(dx, dz) || 1;
    kiro.vx += (dx / len) * 6.5;
    kiro.vz += (dz / len) * 6.5;
    emit('kiro-hurt', { amount, hp: kiro.hp, x: kiro.x, y: kiro.y + 1.1, z: kiro.z });

    if (kiro.hp <= 0) {
      runEnded = true;
      runWon = false;
      emit('run-finish', buildFinishResult(false));
    }
    return true;
  }

  function triggerSlash() {
    if (runEnded || kiro.finisherTimer > 0 || kiro.slashCd > 0) return false;
    const step = kiro.comboResetTimer > 0 ? (kiro.comboStep + 1) % 3 : 0;
    const cfg = COMBO_STEPS[step];
    kiro.comboStep = step;
    kiro.attackTimer = cfg.duration;
    kiro.attackDuration = cfg.duration;
    kiro.attackHitDone = false;
    kiro.slashCd = cfg.duration * 0.72;
    kiro.comboResetTimer = 1.15;

    const target = findNearestTarget(7.5);
    if (target) {
      const dx = target.x - kiro.x;
      const dz = target.z - kiro.z;
      if (Math.hypot(dx, dz) > 0.2) {
        kiro.yaw = Math.atan2(-dx, -dz);
      }
    }

    const fwdX = -Math.sin(kiro.yaw);
    const fwdZ = -Math.cos(kiro.yaw);
    kiro.vx += fwdX * cfg.lunge;
    kiro.vz += fwdZ * cfg.lunge;

    if (!kiro.grounded && kiro.vy < 4.5) {
      kiro.airPlunge = true;
      kiro.vy = -17.5;
    }

    emit('slash', { step, x: kiro.x, y: kiro.y + 1.1, z: kiro.z, yaw: kiro.yaw });
    return true;
  }

  function triggerFlame() {
    if (runEnded || kiro.finisherTimer > 0 || kiro.flameCd > 0 || kiro.spirit < 22) return false;
    const aStats = getAspectStats();
    kiro.spirit = Math.max(0, kiro.spirit - 22);
    kiro.flameCd = kiro.flameCdMax;
    kiro.flameCastTimer = 0.34;

    const target = findNearestTarget(24);
    if (target) {
      const dx = target.x - kiro.x;
      const dz = target.z - kiro.z;
      if (Math.hypot(dx, dz) > 0.2) {
        kiro.yaw = Math.atan2(-dx, -dz);
      }
    }

    const fwdX = -Math.sin(kiro.yaw);
    const fwdZ = -Math.cos(kiro.yaw);
    projectiles.push({
      id: nextEntityId++,
      owner: 'player',
      kind: 'flame',
      x: kiro.x + fwdX * 0.95,
      y: kiro.y + 1.25,
      z: kiro.z + fwdZ * 0.95,
      vx: fwdX * 23.5,
      vy: 0,
      vz: fwdZ * 23.5,
      radius: 0.78,
      damage: Math.round(44 * aStats.flameMul),
      stagger: Math.round(18 * aStats.flameMul),
      life: 1.55,
      age: 0,
    });
    emit('flame', { x: kiro.x + fwdX * 0.95, y: kiro.y + 1.25, z: kiro.z + fwdZ * 0.95, yaw: kiro.yaw });
    return true;
  }

  function triggerDash(moveX = 0, moveZ = 0) {
    if (runEnded || kiro.finisherTimer > 0 || kiro.dashCd > 0) return false;
    const aStats = getAspectStats();
    let dx = moveX;
    let dz = moveZ;
    const mag = Math.hypot(dx, dz);
    if (mag > 0.15) {
      dx /= mag;
      dz /= mag;
      kiro.yaw = Math.atan2(-dx, -dz);
    } else {
      dx = -Math.sin(kiro.yaw);
      dz = -Math.cos(kiro.yaw);
    }

    kiro.dashDirX = dx;
    kiro.dashDirZ = dz;
    kiro.dashTimer = 0.24;
    kiro.dashCd = aStats.dashCd;
    kiro.dashCdMax = aStats.dashCd;
    kiro.invulnTimer = Math.max(kiro.invulnTimer, 0.30);
    kiro.vx = dx * 21.5;
    kiro.vz = dz * 21.5;
    kiro.slipAngle = 0.34;
    emit('dash', { x: kiro.x, y: kiro.y + 0.9, z: kiro.z, dx, dz });
    return true;
  }

  function triggerJump() {
    if (runEnded || kiro.finisherTimer > 0) return false;
    if (!kiro.grounded) return false;
    kiro.grounded = false;
    kiro.vy = 11.4;
    kiro.suspVel = -3.8;
    emit('jump', { x: kiro.x, y: kiro.y, z: kiro.z });
    return true;
  }

  function triggerParry() {
    if (runEnded || kiro.finisherTimer > 0 || kiro.parryCd > 0) return false;
    kiro.parryTimer = 0.36;
    kiro.parryCd = kiro.parryCdMax;
    emit('parry-start', { x: kiro.x, y: kiro.y + 1.1, z: kiro.z });
    return true;
  }

  function isFinisherAvailable() {
    if (runEnded || kiro.finisherTimer > 0) return false;
    if (stage === 'abyss' && boss.active && boss.hp > 0) {
      return Boolean(boss.finisherReady || boss.state === 'staggered' || boss.hp <= boss.maxHp * 0.22);
    }
    return false;
  }

  function triggerFinisher(force = false) {
    if (runEnded || kiro.finisherTimer > 0) return false;
    if (!force && !isFinisherAvailable()) return false;
    if (stage !== 'abyss' || !boss.active || boss.hp <= 0) return false;

    kiro.finisherTimer = kiro.finisherDuration;
    kiro.finisherImpactDone = false;
    kiro.finisherStartX = kiro.x;
    kiro.finisherStartZ = kiro.z;
    kiro.finisherTargetX = boss.x;
    kiro.finisherTargetZ = boss.z;
    kiro.yaw = Math.atan2(-(boss.x - kiro.x), -(boss.z - kiro.z));
    kiro.invulnTimer = kiro.finisherDuration + 0.5;
    kiro.grounded = false;
    slowMoTimer = 0.85;
    emit('finisher-start', { x: kiro.x, y: kiro.y, z: kiro.z, targetX: boss.x, targetZ: boss.z });
    return true;
  }

  function resolveSlashHit() {
    const cfg = COMBO_STEPS[kiro.comboStep] || COMBO_STEPS[0];
    const aStats = getAspectStats();
    const dmg = Math.round(cfg.damage * aStats.slashMul);
    const heavy = kiro.comboStep === 2;
    const fwdX = -Math.sin(kiro.yaw);
    const fwdZ = -Math.cos(kiro.yaw);

    if (stage === 'sanctuary') {
      for (let i = 0; i < wraiths.length; i += 1) {
        const w = wraiths[i];
        if (!w.alive) continue;
        const dx = w.x - kiro.x;
        const dz = w.z - kiro.z;
        const dist = Math.hypot(dx, dz);
        if (dist > cfg.range + 0.7) continue;
        const dot = dist > 0.05 ? (dx * fwdX + dz * fwdZ) / dist : 1;
        if (dot >= cfg.arcCos || dist < 1.7) {
          damageWraith(w, dmg, heavy ? 8.2 : 4.2, heavy);
        }
      }
    } else if (boss.active && boss.hp > 0) {
      const dx = boss.x - kiro.x;
      const dz = boss.z - kiro.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= cfg.range + 2.8) {
        const dot = dist > 0.05 ? (dx * fwdX + dz * fwdZ) / dist : 1;
        if (dot >= cfg.arcCos - 0.25 || dist < 3.6) {
          damageBoss(dmg, cfg.stagger, heavy, false);
        }
      }
    }
  }

  function updateProjectiles(dt) {
    for (let i = projectiles.length - 1; i >= 0; i -= 1) {
      const p = projectiles[i];
      p.age += dt;
      if (p.owner === 'boss' && p.kind === 'abyss-orb') {
        const dx = kiro.x - p.x;
        const dz = kiro.z - p.z;
        const d = Math.hypot(dx, dz) || 1;
        p.vx += (dx / d) * 6.5 * dt;
        p.vz += (dz / d) * 6.5 * dt;
        const spd = Math.hypot(p.vx, p.vz) || 1;
        if (spd > 14.5) {
          p.vx = (p.vx / spd) * 14.5;
          p.vz = (p.vz / spd) * 14.5;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      let remove = p.age >= p.life;

      if (!remove && p.owner === 'player') {
        if (stage === 'sanctuary') {
          for (let j = 0; j < wraiths.length; j += 1) {
            const w = wraiths[j];
            if (!w.alive) continue;
            if (Math.hypot(w.x - p.x, w.z - p.z) <= p.radius + 1.05) {
              damageWraith(w, p.damage, 7.2, true);
              emit('flame-impact', { x: p.x, y: p.y, z: p.z });
              remove = true;
              break;
            }
          }
        } else if (boss.active && boss.hp > 0) {
          if (Math.hypot(boss.x - p.x, boss.z - p.z) <= p.radius + 2.35) {
            damageBoss(p.damage, p.stagger, true, false);
            emit('flame-impact', { x: p.x, y: p.y, z: p.z });
            remove = true;
          }
        }
      } else if (!remove && p.owner === 'boss') {
        const dist = Math.hypot(kiro.x - p.x, kiro.z - p.z);
        if (dist <= p.radius + 0.85 && Math.abs(kiro.y + 1.0 - p.y) < 1.6) {
          if (kiro.parryTimer > 0) {
            p.owner = 'player';
            p.kind = 'reflected-orb';
            const bx = boss.x - p.x;
            const bz = boss.z - p.z;
            const bl = Math.hypot(bx, bz) || 1;
            p.vx = (bx / bl) * 24.0;
            p.vz = (bz / bl) * 24.0;
            p.damage = 55;
            p.stagger = 34;
            p.age = 0;
            p.life = 2.0;
            kiro.parryTimer = 0;
            kiro.invulnTimer = Math.max(kiro.invulnTimer, 0.45);
            registerHitCombo(110, 18);
            emit('parry-success', { x: p.x, y: p.y, z: p.z });
          } else {
            hurtKiro(p.damage, p.x, p.z, false);
            emit('orb-impact', { x: p.x, y: p.y, z: p.z });
            remove = true;
          }
        }
      }

      if (remove) {
        projectiles.splice(i, 1);
      }
    }
  }

  function updateShockwaves(dt) {
    for (let i = shockwaves.length - 1; i >= 0; i -= 1) {
      const sw = shockwaves[i];
      sw.radius += sw.speed * dt;

      if (sw.owner === 'boss' && !sw.hitPlayer && sw.damage > 0) {
        const dist = Math.hypot(kiro.x - sw.x, kiro.z - sw.z);
        if (Math.abs(dist - sw.radius) < 1.35 && kiro.y < 1.15) {
          sw.hitPlayer = true;
          hurtKiro(sw.damage, sw.x, sw.z, true);
        }
      }

      if (sw.radius >= sw.maxRadius) {
        shockwaves.splice(i, 1);
      }
    }
  }

  function updateWraiths(dt) {
    let aliveCount = 0;
    for (let i = 0; i < wraiths.length; i += 1) {
      const w = wraiths[i];
      if (!w.alive) {
        if (w.deathTimer > 0) w.deathTimer = Math.max(0, w.deathTimer - dt);
        continue;
      }
      aliveCount += 1;
      if (w.hurtTimer > 0) w.hurtTimer = Math.max(0, w.hurtTimer - dt);
      if (w.attackCd > 0) w.attackCd = Math.max(0, w.attackCd - dt);

      const dx = kiro.x - w.x;
      const dz = kiro.z - w.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const dirX = dx / dist;
      const dirZ = dz / dist;

      w.yaw = Math.atan2(-dirX, -dirZ);
      w.stateTimer -= dt;

      const isStalker = w.variant === 'stalker';
      const moveSpeed = isStalker ? 5.6 : 4.4;

      if (w.state === 'stalk') {
        if (dist > 3.2) {
          const strafe = dist < 8.5 ? 0.35 * w.orbitSign : 0;
          w.vx += ((dirX - dirZ * strafe) * moveSpeed - w.vx) * Math.min(1, dt * 6);
          w.vz += ((dirZ + dirX * strafe) * moveSpeed - w.vz) * Math.min(1, dt * 6);
        } else {
          w.vx *= Math.max(0, 1 - dt * 8);
          w.vz *= Math.max(0, 1 - dt * 8);
        }

        if (dist < 4.2 && w.attackCd <= 0 && w.hurtTimer <= 0) {
          w.state = 'telegraph';
          w.stateTimer = isStalker ? 0.48 : 0.62;
          w.hitDone = false;
          emit('wraith-telegraph', { id: w.id, x: w.x, y: w.y + 1.5, z: w.z });
        }
      } else if (w.state === 'telegraph') {
        w.vx *= Math.max(0, 1 - dt * 10);
        w.vz *= Math.max(0, 1 - dt * 10);
        if (w.stateTimer <= 0) {
          w.state = 'lunge';
          w.stateTimer = 0.28;
          w.vx = dirX * (isStalker ? 14.5 : 11.5);
          w.vz = dirZ * (isStalker ? 14.5 : 11.5);
        }
      } else if (w.state === 'lunge') {
        if (!w.hitDone && dist < 2.25 && Math.abs(kiro.y - w.y) < 1.8) {
          w.hitDone = true;
          hurtKiro(isStalker ? 15 : 11, w.x, w.z, true);
        }
        if (w.stateTimer <= 0) {
          w.state = 'stalk';
          w.attackCd = isStalker ? 1.55 : 1.95;
          w.stateTimer = 0.7;
        }
      }

      w.x += w.vx * dt;
      w.z += w.vz * dt;
      w.vx *= Math.max(0, 1 - dt * 4.5);
      w.vz *= Math.max(0, 1 - dt * 4.5);

      const clamped = clampToPlayableArea('sanctuary', w.x, w.z);
      w.x = clamped.x;
      w.z = clamp(clamped.z, -38, 12.2);
      const g = getGroundInfo('sanctuary', w.x, w.z, simTime);
      w.groundY = g.solid ? g.y : 0;
      w.y = w.groundY;
    }

    if (aliveCount === 0 && !portalOpen) {
      if (waveIndex + 1 < totalWaves) {
        waveIndex += 1;
        spawnWave(waveIndex);
      } else {
        portalOpen = true;
        emit('portal-unsealed', {
          x: STAGE_LAYOUT.sanctuary.portalX,
          y: STAGE_LAYOUT.sanctuary.portalY,
          z: STAGE_LAYOUT.sanctuary.portalZ,
        });
      }
    }
  }

  function updateBoss(dt) {
    if (!boss.active) return;
    if (boss.hp <= 0) {
      if (boss.deathTimer > 0) {
        boss.deathTimer = Math.max(0, boss.deathTimer - dt);
        if (boss.deathTimer <= 0 && !runEnded) {
          runEnded = true;
          runWon = true;
          emit('run-finish', buildFinishResult(true));
        }
      }
      return;
    }

    bossFightElapsed = Math.max(0, simTime - bossFightStartTime);
    if (boss.hurtTimer > 0) boss.hurtTimer = Math.max(0, boss.hurtTimer - dt);

    const dx = kiro.x - boss.x;
    const dz = kiro.z - boss.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const dirX = dx / dist;
    const dirZ = dz / dist;
    const targetYaw = Math.atan2(-dirX, -dirZ);
    const speedScale = boss.phase === 3 ? 1.28 : boss.phase === 2 ? 1.12 : 1.0;

    boss.stateTimer -= dt;
    boss.moveSpeed = 0;

    if (boss.state === 'staggered') {
      if (boss.stateTimer <= 0) {
        boss.state = 'approach';
        boss.stateTimer = 0.9;
        boss.stateDuration = 0.9;
        boss.stagger = 0;
        boss.finisherReady = boss.hp <= boss.maxHp * 0.22;
      }
      return;
    }

    if (boss.state === 'approach' || boss.state === 'idle') {
      boss.yaw += wrapAngle(targetYaw - boss.yaw) * Math.min(1, dt * 4.5);
      if (dist > 5.8) {
        const spd = 4.6 * speedScale;
        boss.x += dirX * spd * dt;
        boss.z += dirZ * spd * dt;
        boss.moveSpeed = spd;
      }

      if (boss.stateTimer <= 0) {
        boss.attackCounter += 1;
        const pick = boss.attackCounter % 3;
        boss.actionHitDone = false;
        if (pick === 1 || (dist < 6.5 && pick !== 0)) {
          boss.state = 'slam_windup';
          boss.stateDuration = Math.max(0.62, 0.92 / speedScale);
          boss.stateTimer = boss.stateDuration;
          emit('boss-telegraph', { kind: 'slam', x: boss.x, z: boss.z });
        } else if (pick === 2) {
          boss.state = 'sweep_windup';
          boss.stateDuration = Math.max(0.55, 0.80 / speedScale);
          boss.stateTimer = boss.stateDuration;
          emit('boss-telegraph', { kind: 'sweep', x: boss.x, z: boss.z });
        } else {
          boss.state = 'orb_cast';
          boss.stateDuration = 0.85;
          boss.stateTimer = boss.stateDuration;
          emit('boss-telegraph', { kind: 'orbs', x: boss.x, z: boss.z });
        }
      }
    } else if (boss.state === 'slam_windup') {
      boss.yaw += wrapAngle(targetYaw - boss.yaw) * Math.min(1, dt * 6.0);
      if (boss.stateTimer <= 0) {
        boss.state = 'slam_strike';
        boss.stateDuration = 0.65;
        boss.stateTimer = boss.stateDuration;
        shakeIntensity = Math.max(shakeIntensity, 0.64);
        shockwaves.push({
          id: nextEntityId++,
          owner: 'boss',
          x: boss.x + dirX * 2.4,
          y: 0.08,
          z: boss.z + dirZ * 2.4,
          radius: 1.6,
          maxRadius: boss.phase >= 2 ? 22.5 : 18.5,
          speed: 12.2 * speedScale,
          damage: boss.phase >= 3 ? 20 : 16,
          hitPlayer: false,
          color: 0x28e8ff,
        });
        if (dist < 4.4 && kiro.y < 1.5) {
          hurtKiro(18, boss.x, boss.z, true);
        }
        emit('boss-slam', { x: boss.x + dirX * 2.4, y: 0, z: boss.z + dirZ * 2.4 });
      }
    } else if (boss.state === 'slam_strike') {
      if (boss.stateTimer <= 0) {
        boss.state = 'approach';
        boss.stateDuration = Math.max(0.85, 1.35 / speedScale);
        boss.stateTimer = boss.stateDuration;
      }
    } else if (boss.state === 'sweep_windup') {
      boss.yaw += wrapAngle(targetYaw - boss.yaw) * Math.min(1, dt * 5.2);
      if (boss.stateTimer <= 0) {
        boss.state = 'sweep_strike';
        boss.stateDuration = 0.52;
        boss.stateTimer = boss.stateDuration;
      }
    } else if (boss.state === 'sweep_strike') {
      if (!boss.actionHitDone && boss.stateTimer < boss.stateDuration * 0.65) {
        boss.actionHitDone = true;
        if (dist < 7.6 && kiro.y < 2.2) {
          hurtKiro(boss.phase >= 3 ? 19 : 15, boss.x, boss.z, true);
        }
        emit('boss-sweep', { x: boss.x, y: 1.4, z: boss.z, yaw: boss.yaw });
      }
      if (boss.stateTimer <= 0) {
        boss.state = 'approach';
        boss.stateDuration = Math.max(0.75, 1.2 / speedScale);
        boss.stateTimer = boss.stateDuration;
      }
    } else if (boss.state === 'orb_cast') {
      boss.yaw += wrapAngle(targetYaw - boss.yaw) * Math.min(1, dt * 5.0);
      if (!boss.actionHitDone && boss.stateTimer < boss.stateDuration * 0.55) {
        boss.actionHitDone = true;
        const orbCount = boss.phase >= 3 ? 4 : boss.phase === 2 ? 3 : 2;
        for (let k = 0; k < orbCount; k += 1) {
          const spread = (k - (orbCount - 1) * 0.5) * 0.42;
          const ang = Math.atan2(dirX, dirZ) + spread;
          projectiles.push({
            id: nextEntityId++,
            owner: 'boss',
            kind: 'abyss-orb',
            x: boss.x + Math.sin(ang) * 2.2,
            y: 2.4,
            z: boss.z + Math.cos(ang) * 2.2,
            vx: Math.sin(ang) * 11.2 * speedScale,
            vy: -0.6,
            vz: Math.cos(ang) * 11.2 * speedScale,
            radius: 0.72,
            damage: 14,
            stagger: 0,
            life: 3.4,
            age: 0,
          });
        }
        emit('boss-orbs', { count: orbCount, x: boss.x, z: boss.z });
      }
      if (boss.stateTimer <= 0) {
        boss.state = 'approach';
        boss.stateDuration = Math.max(0.85, 1.3 / speedScale);
        boss.stateTimer = boss.stateDuration;
      }
    }

    const r = Math.hypot(boss.x, boss.z);
    if (r > 18.5) {
      boss.x = (boss.x / r) * 18.5;
      boss.z = (boss.z / r) * 18.5;
    }
  }

  function buildFinishResult(won) {
    return {
      won: Boolean(won),
      completed: Boolean(won),
      mode: modeId,
      aspect: aspectId,
      stage,
      score: Math.round(score),
      wraithsSlain,
      maxCombo,
      bossDefeated: Boolean(bossDefeated),
      bossTimeSec: bossDefeated ? Number(bossFightElapsed.toFixed(1)) : 0,
      timeSec: Number(simTime.toFixed(1)),
    };
  }

  function step(rawDt, input = {}) {
    const baseDt = clamp(Number(rawDt) || 0.016, 0.001, 0.05);
    if (runEnded) {
      shakeIntensity = Math.max(0, shakeIntensity - baseDt * 3.0);
      return getSnapshot();
    }

    if (hitStopTimer > 0) {
      hitStopTimer = Math.max(0, hitStopTimer - baseDt);
      shakeIntensity = Math.max(0, shakeIntensity - baseDt * 2.5);
      return getSnapshot();
    }

    let dt = baseDt;
    if (slowMoTimer > 0) {
      slowMoTimer = Math.max(0, slowMoTimer - baseDt);
      dt = baseDt * 0.42;
    }

    simTime += dt;
    stageTime += dt;
    shakeIntensity = Math.max(0, shakeIntensity - baseDt * 2.8);

    const aStats = getAspectStats();
    kiro.spirit = clamp(kiro.spirit + aStats.spiritRegen * dt, 0, kiro.maxSpirit);
    if (kiro.slashCd > 0) kiro.slashCd = Math.max(0, kiro.slashCd - dt);
    if (kiro.flameCd > 0) kiro.flameCd = Math.max(0, kiro.flameCd - dt);
    if (kiro.flameCastTimer > 0) kiro.flameCastTimer = Math.max(0, kiro.flameCastTimer - dt);
    if (kiro.dashCd > 0) kiro.dashCd = Math.max(0, kiro.dashCd - dt);
    if (kiro.parryCd > 0) kiro.parryCd = Math.max(0, kiro.parryCd - dt);
    if (kiro.parryTimer > 0) kiro.parryTimer = Math.max(0, kiro.parryTimer - dt);
    if (kiro.invulnTimer > 0) kiro.invulnTimer = Math.max(0, kiro.invulnTimer - dt);
    if (kiro.hurtTimer > 0) kiro.hurtTimer = Math.max(0, kiro.hurtTimer - dt);
    if (kiro.comboResetTimer > 0) kiro.comboResetTimer = Math.max(0, kiro.comboResetTimer - dt);
    if (comboDecayTimer > 0) {
      comboDecayTimer = Math.max(0, comboDecayTimer - dt);
      if (comboDecayTimer <= 0) combo = 0;
    }

    const moveX = clamp(Number(input.moveX) || 0, -1, 1);
    const moveZ = clamp(Number(input.moveZ) || 0, -1, 1);

    if (input.finisher) triggerFinisher(false);
    if (input.parry) triggerParry();
    if (input.dash) triggerDash(moveX, moveZ);
    if (input.jump) triggerJump();
    if (input.flame) triggerFlame();
    if (input.slash) triggerSlash();

    if (kiro.finisherTimer > 0) {
      kiro.finisherTimer = Math.max(0, kiro.finisherTimer - dt);
      const p = clamp(1 - kiro.finisherTimer / kiro.finisherDuration, 0, 1);
      if (p < 0.56) {
        const arc = p / 0.56;
        kiro.x = lerp(kiro.finisherStartX, kiro.finisherTargetX, arc * 0.85);
        kiro.z = lerp(kiro.finisherStartZ, kiro.finisherTargetZ, arc * 0.85);
        kiro.y = Math.sin(arc * Math.PI * 0.5) * 7.8;
      } else {
        const plunge = clamp((p - 0.56) / 0.22, 0, 1);
        kiro.x = lerp(kiro.x, kiro.finisherTargetX, 0.35);
        kiro.z = lerp(kiro.z, kiro.finisherTargetZ + 2.4, 0.35);
        kiro.y = lerp(7.8, 0, plunge * plunge);
        if (plunge >= 1 && !kiro.finisherImpactDone) {
          kiro.finisherImpactDone = true;
          kiro.grounded = true;
          kiro.suspVel = -6.5;
          shockwaves.push({
            id: nextEntityId++,
            owner: 'player',
            x: boss.x,
            y: 0.1,
            z: boss.z,
            radius: 1.5,
            maxRadius: 21.0,
            speed: 26.0,
            damage: 0,
            hitPlayer: true,
            color: 0x38f2ff,
          });
          const finisherDmg = boss.hp <= boss.maxHp * 0.38 ? boss.hp : Math.round(boss.maxHp * 0.38);
          damageBoss(finisherDmg, 0, true, true);
          boss.stagger = 0;
          boss.finisherReady = boss.hp > 0 && boss.hp <= boss.maxHp * 0.22;
          if (boss.hp > 0) {
            boss.state = 'approach';
            boss.stateTimer = 1.1;
          }
          emit('finisher-impact', { x: boss.x, y: 0.1, z: boss.z });
        }
      }
    } else {
      if (kiro.attackTimer > 0) {
        const prev = kiro.attackTimer;
        kiro.attackTimer = Math.max(0, kiro.attackTimer - dt);
        const cfg = COMBO_STEPS[kiro.comboStep] || COMBO_STEPS[0];
        const elapsed = kiro.attackDuration - kiro.attackTimer;
        const prevElapsed = kiro.attackDuration - prev;
        if (!kiro.attackHitDone && elapsed >= cfg.hitAt && prevElapsed <= cfg.hitAt + 0.1) {
          kiro.attackHitDone = true;
          resolveSlashHit();
        }
      }

      if (kiro.dashTimer > 0) {
        kiro.dashTimer = Math.max(0, kiro.dashTimer - dt);
        kiro.vx = kiro.dashDirX * 20.5;
        kiro.vz = kiro.dashDirZ * 20.5;
        kiro.slipAngle = lerp(kiro.slipAngle, 0.28, Math.min(1, dt * 10));
      } else {
        const moveMag = Math.hypot(moveX, moveZ);
        const normX = moveMag > 1e-4 ? moveX / Math.max(1, moveMag) : 0;
        const normZ = moveMag > 1e-4 ? moveZ / Math.max(1, moveMag) : 0;
        const maxSpeed = kiro.attackTimer > 0 ? 4.8 : kiro.parryTimer > 0 ? 3.2 : 10.6;
        const targetVx = normX * maxSpeed;
        const targetVz = normZ * maxSpeed;
        const accel = kiro.grounded ? 16.5 : 8.5;
        kiro.vx += (targetVx - kiro.vx) * Math.min(1, dt * accel);
        kiro.vz += (targetVz - kiro.vz) * Math.min(1, dt * accel);

        if (moveMag > 0.14 && kiro.attackTimer <= 0) {
          const desiredYaw = Math.atan2(-normX, -normZ);
          const diff = wrapAngle(desiredYaw - kiro.yaw);
          kiro.yaw = wrapAngle(kiro.yaw + diff * Math.min(1, dt * 14.0));
          kiro.slipAngle = lerp(kiro.slipAngle, clamp(diff * 0.35, -0.35, 0.35), Math.min(1, dt * 8));
        } else {
          kiro.slipAngle = lerp(kiro.slipAngle, 0, Math.min(1, dt * 9));
        }
      }

      kiro.x += kiro.vx * dt;
      kiro.z += kiro.vz * dt;
      const clamped = clampToPlayableArea(stage, kiro.x, kiro.z);
      kiro.x = clamped.x;
      kiro.z = clamped.z;

      const gInfo = getGroundInfo(stage, kiro.x, kiro.z, simTime);
      kiro.surfaceType = gInfo.surface;

      if (!kiro.grounded || !gInfo.solid || kiro.y > gInfo.y + 0.14) {
        kiro.vy -= 28.5 * dt;
        kiro.y += kiro.vy * dt;
        if (gInfo.solid && kiro.y <= gInfo.y && kiro.vy <= 0) {
          const impactSpeed = Math.abs(kiro.vy);
          kiro.y = gInfo.y;
          kiro.vy = 0;
          kiro.grounded = true;
          kiro.suspVel = -clamp(impactSpeed * 0.25, 0.8, 4.5);
          if (kiro.airPlunge) {
            kiro.airPlunge = false;
            shakeIntensity = Math.max(shakeIntensity, 0.42);
            shockwaves.push({
              id: nextEntityId++,
              owner: 'player',
              x: kiro.x,
              y: kiro.y + 0.08,
              z: kiro.z,
              radius: 0.9,
              maxRadius: 6.8,
              speed: 19.0,
              damage: 0,
              hitPlayer: true,
              color: 0x38e8ff,
            });
            resolveSlashHit();
            emit('plunge-land', { x: kiro.x, y: kiro.y, z: kiro.z });
          }
        } else {
          kiro.grounded = false;
        }
      } else {
        kiro.y = gInfo.y;
        kiro.vy = 0;
        kiro.grounded = true;
      }

      if (gInfo.solid && kiro.grounded) {
        kiro.groundY = gInfo.y;
        kiro.safeX = kiro.x;
        kiro.safeY = gInfo.y;
        kiro.safeZ = kiro.z;
      } else {
        kiro.groundY = gInfo.solid ? gInfo.y : kiro.y - 3.5;
      }

      if (kiro.y < -5.2) {
        kiro.x = kiro.safeX;
        kiro.y = kiro.safeY + 0.4;
        kiro.z = kiro.safeZ;
        kiro.vx = 0;
        kiro.vy = 0;
        kiro.vz = 0;
        kiro.grounded = true;
        hurtKiro(8, kiro.x, kiro.z, false);
        emit('chasm-rescue', { x: kiro.x, y: kiro.y, z: kiro.z });
      }
    }

    const springK = 56.0;
    const springDamp = 9.5;
    const springAcc = -springK * kiro.suspHeave - springDamp * kiro.suspVel;
    kiro.suspVel += springAcc * dt;
    kiro.suspHeave = clamp(kiro.suspHeave + kiro.suspVel * dt, -0.22, 0.22);

    const speedH = Math.hypot(kiro.vx, kiro.vz);
    const forwardX = -Math.sin(kiro.yaw);
    const forwardZ = -Math.cos(kiro.yaw);
    const rightX = Math.cos(kiro.yaw);
    const rightZ = -Math.sin(kiro.yaw);
    const latVel = kiro.vx * rightX + kiro.vz * rightZ;
    const fwdVel = kiro.vx * forwardX + kiro.vz * forwardZ;
    kiro.suspRoll = lerp(kiro.suspRoll, clamp(-latVel * 0.028, -0.24, 0.24), Math.min(1, dt * 10));
    kiro.suspPitch = lerp(kiro.suspPitch, clamp(-fwdVel * 0.014, -0.22, 0.22), Math.min(1, dt * 10));
    kiro.leftFootLoad = clamp(0.5 + Math.sin(simTime * 11) * (speedH / 22), 0.1, 0.95);
    kiro.rightFootLoad = clamp(1.0 - kiro.leftFootLoad, 0.1, 0.95);

    if (stage === 'sanctuary') {
      updateWraiths(dt);
      if (portalOpen && !portalTriggered) {
        const distPortal = Math.hypot(
          kiro.x - STAGE_LAYOUT.sanctuary.portalX,
          kiro.z - STAGE_LAYOUT.sanctuary.portalZ
        );
        if (distPortal <= 4.6) {
          portalTriggered = true;
          if (MODES[modeId].hasBossStage) {
            emit('portal-enter', { from: 'sanctuary', to: 'abyss' });
            setupStage('abyss');
          } else {
            runEnded = true;
            runWon = true;
            score += 500;
            emit('run-finish', buildFinishResult(true));
          }
        }
      }
    } else {
      updateBoss(dt);
    }

    updateProjectiles(dt);
    updateShockwaves(dt);

    return getSnapshot();
  }

  function stepShowcase(rawDt) {
    const dt = clamp(Number(rawDt) || 0.016, 0.001, 0.05);
    simTime += dt;
    kiro.suspHeave = Math.sin(simTime * 2.2) * 0.014;
    kiro.suspRoll = Math.sin(simTime * 1.1) * 0.012;
    kiro.suspPitch = 0;
    return getSnapshot();
  }

  function getSnapshot() {
    let aliveWraiths = 0;
    for (let i = 0; i < wraiths.length; i += 1) {
      if (wraiths[i].alive) aliveWraiths += 1;
    }

    return {
      mode: modeId,
      aspect: aspectId,
      stage,
      simTime,
      stageTime,
      score: Math.round(score),
      combo,
      maxCombo,
      wraithsSlain,
      aliveWraiths,
      waveIndex: waveIndex + 1,
      totalWaves,
      portalOpen,
      finisherAvailable: isFinisherAvailable(),
      shakeIntensity,
      slowMoActive: slowMoTimer > 0,
      runEnded,
      runWon,
      bossDefeated,
      bossFightElapsed,
      kiro: { ...kiro },
      boss: { ...boss },
      wraiths,
      projectiles,
      shockwaves,
      cooldowns: {
        slash: clamp(kiro.slashCd / Math.max(0.1, kiro.attackDuration), 0, 1),
        flame: clamp(kiro.flameCd / kiro.flameCdMax, 0, 1),
        dash: clamp(kiro.dashCd / kiro.dashCdMax, 0, 1),
        parry: clamp(kiro.parryCd / kiro.parryCdMax, 0, 1),
      },
      suspHeave: kiro.suspHeave,
      suspRoll: kiro.suspRoll,
      suspPitch: kiro.suspPitch,
      slipAngle: kiro.slipAngle,
      isDrifting: kiro.dashTimer > 0 || Math.abs(kiro.slipAngle) > 0.14,
      wheelCompression: [kiro.leftFootLoad, kiro.rightFootLoad, 0, 0],
      surfaceType: kiro.surfaceType,
    };
  }

  return {
    startRun,
    setAspect,
    enterStage,
    triggerSlash,
    triggerFlame,
    triggerDash,
    triggerJump,
    triggerParry,
    triggerFinisher,
    step,
    stepShowcase,
    getSnapshot,
    getSurfaceBump: getSurfaceBumpPure,
  };
}
