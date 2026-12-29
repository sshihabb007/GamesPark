// Dead Rain 2: Storm Outbreak — Fixed-Step Simulation & 3 Overgrown Urban Stages

export const FIXED_DT = 1 / 60;
const GRAVITY = 1580;
const GROUND_Y = 470;

export const STAGES = [
  {
    id: 1,
    name: 'SUBMERGED TRANSIT',
    width: 2450,
    skyTop: '#08131f',
    skyMid: '#132638',
    skyLow: '#1d3646',
    mist: 'rgba(182, 164, 118, 0.16)',
    rainIntensity: 1.0,
    platforms: [
      { x: 0, y: GROUND_Y, w: 2450, h: 160, kind: 'concrete' },
      { x: 250, y: 368, w: 260, h: 24, kind: 'streetcar' },
      { x: 640, y: 318, w: 230, h: 24, kind: 'ledge' },
      { x: 960, y: 265, w: 240, h: 24, kind: 'ledge' },
      { x: 1290, y: 360, w: 270, h: 24, kind: 'streetcar' },
      { x: 1660, y: 300, w: 230, h: 24, kind: 'ledge' },
      { x: 1970, y: 365, w: 220, h: 24, kind: 'streetcar' },
    ],
    ropes: [
      { x: 605, yTop: 140, yBottom: 420 },
      { x: 1620, yTop: 140, yBottom: 420 },
    ],
    crates: [
      { x: 430, y: 332, drop: 'ammo' },
      { x: 810, y: 434, drop: 'coin' },
      { x: 1120, y: 229, drop: 'heal' },
      { x: 1480, y: 324, drop: 'ammo' },
      { x: 1840, y: 434, drop: 'heal' },
    ],
    enemies: [
      { x: 460, y: GROUND_Y, kind: 'walker' },
      { x: 740, y: 318, kind: 'walker' },
      { x: 930, y: GROUND_Y, kind: 'leaper' },
      { x: 1120, y: GROUND_Y, kind: 'walker' },
      { x: 1410, y: 360, kind: 'leaper' },
      { x: 1610, y: GROUND_Y, kind: 'walker' },
      { x: 1820, y: 300, kind: 'leaper' },
      { x: 2060, y: GROUND_Y, kind: 'brute' },
    ],
    coins: [
      [300, 326], [340, 326], [380, 326],
      [690, 276], [730, 276], [770, 276],
      [1010, 224], [1050, 224], [1090, 224],
      [1350, 318], [1390, 318], [1720, 258], [1760, 258], [2040, 322], [2080, 322],
    ],
    lamps: [220, 620, 1040, 1480, 1920, 2290],
  },
  {
    id: 2,
    name: 'OVERGROWN VIADUCT',
    width: 2700,
    skyTop: '#07101c',
    skyMid: '#152536',
    skyLow: '#223542',
    mist: 'rgba(148, 186, 152, 0.16)',
    rainIntensity: 1.25,
    platforms: [
      { x: 0, y: GROUND_Y, w: 2700, h: 160, kind: 'concrete' },
      { x: 240, y: 360, w: 230, h: 24, kind: 'ledge' },
      { x: 560, y: 280, w: 250, h: 24, kind: 'ledge' },
      { x: 910, y: 365, w: 280, h: 24, kind: 'streetcar' },
      { x: 1280, y: 270, w: 260, h: 24, kind: 'ledge' },
      { x: 1640, y: 362, w: 270, h: 24, kind: 'streetcar' },
      { x: 1990, y: 278, w: 250, h: 24, kind: 'ledge' },
    ],
    ropes: [
      { x: 525, yTop: 120, yBottom: 420 },
      { x: 1245, yTop: 120, yBottom: 420 },
      { x: 1955, yTop: 120, yBottom: 420 },
    ],
    crates: [
      { x: 350, y: 324, drop: 'ammo' },
      { x: 750, y: 244, drop: 'heal' },
      { x: 1090, y: 329, drop: 'ammo' },
      { x: 1470, y: 234, drop: 'heal' },
      { x: 1850, y: 326, drop: 'ammo' },
      { x: 2170, y: 242, drop: 'heal' },
    ],
    enemies: [
      { x: 430, y: GROUND_Y, kind: 'walker' },
      { x: 650, y: 280, kind: 'leaper' },
      { x: 850, y: GROUND_Y, kind: 'leaper' },
      { x: 1030, y: 365, kind: 'walker' },
      { x: 1210, y: GROUND_Y, kind: 'brute' },
      { x: 1390, y: 270, kind: 'leaper' },
      { x: 1600, y: GROUND_Y, kind: 'walker' },
      { x: 1790, y: 362, kind: 'leaper' },
      { x: 2090, y: 278, kind: 'walker' },
      { x: 2320, y: GROUND_Y, kind: 'brute' },
    ],
    coins: [
      [290, 318], [330, 318], [620, 238], [660, 238], [700, 238],
      [980, 322], [1020, 322], [1340, 228], [1380, 228], [1420, 228],
      [1700, 320], [1740, 320], [2050, 236], [2090, 236], [2130, 236],
    ],
    lamps: [200, 580, 990, 1400, 1820, 2240, 2550],
  },
  {
    id: 3,
    name: 'STORMBREAKER STATION',
    width: 2950,
    skyTop: '#050b16',
    skyMid: '#121f33',
    skyLow: '#1d2f45',
    mist: 'rgba(130, 178, 212, 0.18)',
    rainIntensity: 1.5,
    platforms: [
      { x: 0, y: GROUND_Y, w: 2950, h: 160, kind: 'concrete' },
      { x: 260, y: 360, w: 260, h: 24, kind: 'streetcar' },
      { x: 610, y: 270, w: 240, h: 24, kind: 'ledge' },
      { x: 960, y: 356, w: 270, h: 24, kind: 'streetcar' },
      { x: 1340, y: 262, w: 260, h: 24, kind: 'ledge' },
      { x: 1710, y: 355, w: 270, h: 24, kind: 'streetcar' },
      { x: 2090, y: 270, w: 260, h: 24, kind: 'ledge' },
      { x: 2440, y: 362, w: 220, h: 24, kind: 'streetcar' },
    ],
    ropes: [
      { x: 570, yTop: 120, yBottom: 420 },
      { x: 1300, yTop: 120, yBottom: 420 },
      { x: 2050, yTop: 120, yBottom: 420 },
    ],
    crates: [
      { x: 450, y: 324, drop: 'ammo' },
      { x: 790, y: 234, drop: 'heal' },
      { x: 1160, y: 320, drop: 'ammo' },
      { x: 1520, y: 226, drop: 'heal' },
      { x: 1910, y: 319, drop: 'ammo' },
      { x: 2280, y: 234, drop: 'heal' },
      { x: 2560, y: 326, drop: 'ammo' },
    ],
    enemies: [
      { x: 430, y: GROUND_Y, kind: 'leaper' },
      { x: 680, y: 270, kind: 'walker' },
      { x: 880, y: GROUND_Y, kind: 'brute' },
      { x: 1090, y: 356, kind: 'leaper' },
      { x: 1290, y: GROUND_Y, kind: 'walker' },
      { x: 1460, y: 262, kind: 'leaper' },
      { x: 1680, y: GROUND_Y, kind: 'brute' },
      { x: 1850, y: 355, kind: 'leaper' },
      { x: 2190, y: 270, kind: 'walker' },
      { x: 2370, y: GROUND_Y, kind: 'leaper' },
      { x: 2620, y: GROUND_Y, kind: 'brute' },
    ],
    coins: [
      [310, 318], [350, 318], [660, 228], [700, 228], [740, 228],
      [1020, 314], [1060, 314], [1400, 220], [1440, 220], [1480, 220],
      [1770, 312], [1810, 312], [2150, 228], [2190, 228], [2490, 320], [2530, 320],
    ],
    lamps: [220, 620, 1020, 1420, 1840, 2260, 2680, 2830],
  },
];

function makeEnemy(def, id) {
  const stats =
    def.kind === 'brute'
      ? { w: 46, h: 72, hp: 110, speed: 62, dmg: 22, score: 350, reach: 54 }
      : def.kind === 'leaper'
      ? { w: 34, h: 46, hp: 48, speed: 145, dmg: 14, score: 200, reach: 40 }
      : { w: 34, h: 58, hp: 62, speed: 78, dmg: 12, score: 150, reach: 38 };
  return {
    id,
    kind: def.kind,
    x: def.x,
    y: def.y,
    vx: 0,
    vy: 0,
    facing: -1,
    w: stats.w,
    h: stats.h,
    hp: stats.hp,
    maxHp: stats.hp,
    speed: stats.speed,
    dmg: stats.dmg,
    score: stats.score,
    reach: stats.reach,
    patrolMin: def.x - 160,
    patrolMax: def.x + 160,
    attackCd: 0.4,
    windup: 0,
    hurtTimer: 0,
    anim: id * 1.1,
    dead: false,
  };
}

export function createGameState(stageIndex = 0) {
  const state = {
    stageIndex,
    stage: STAGES[stageIndex] || STAGES[0],
    status: 'playing', // 'playing' | 'stage_clear' | 'victory' | 'gameover'
    elapsed: 0,
    score: 0,
    coins: 0,
    kills: 0,
    combo: 0,
    maxCombo: 0,
    comboTimer: 0,
    stars: 1,
    damageTaken: 0,
    cameraX: 0,
    shake: 0,
    hitstop: 0,
    lightningTimer: 3.5,
    lightningFlash: 0,
    lightningX: 480,
    stageClearTimer: 0,
    player: null,
    enemies: [],
    crates: [],
    pickups: [],
    projectiles: [],
    particles: [],
    floatTexts: [],
    raindrops: [],
    prevInput: { jump: false, melee: false, shoot: false },
  };
  for (let i = 0; i < 130; i++) {
    state.raindrops.push({
      x: Math.random() * 1400,
      y: Math.random() * 720,
      len: 14 + Math.random() * 18,
      spd: 580 + Math.random() * 340,
      alpha: 0.22 + Math.random() * 0.35,
    });
  }
  loadStage(state, stageIndex, false);
  return state;
}

export function loadStage(state, stageIndex, preserveProgress = true) {
  const st = STAGES[stageIndex] || STAGES[0];
  state.stageIndex = stageIndex;
  state.stage = st;
  state.status = 'playing';
  state.cameraX = 0;
  state.stageClearTimer = 0;
  const keepHp = preserveProgress && state.player ? Math.min(100, state.player.hp + 30) : 100;
  const keepAmmo = preserveProgress && state.player ? Math.min(8, Math.max(5, state.player.ammo + 3)) : 8;
  state.player = {
    x: 110,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    w: 30,
    h: 56,
    facing: 1,
    hp: keepHp,
    maxHp: 100,
    ammo: keepAmmo,
    maxAmmo: 8,
    ammoRegen: 0,
    grounded: true,
    onRope: null,
    coyote: 0,
    invuln: 0,
    meleeTimer: 0,
    meleeCd: 0,
    meleeStep: 0,
    meleeComboReset: 0,
    meleeHitIds: new Set(),
    jumpKickTimer: 0,
    shootCd: 0,
    muzzleFlash: 0,
    runCycle: 0,
  };
  state.enemies = st.enemies.map((e, i) => makeEnemy(e, i + 1));
  state.crates = st.crates.map((c, i) => ({
    id: i + 1,
    x: c.x,
    y: c.y,
    w: 36,
    h: 36,
    hp: 25,
    drop: c.drop,
    broken: false,
    hurt: 0,
  }));
  state.pickups = st.coins.map((pt, i) => ({
    id: i + 1,
    kind: 'coin',
    x: pt[0],
    y: pt[1],
    vy: 0,
    bob: i * 0.6,
    collected: false,
  }));
  state.projectiles = [];
  state.particles = [];
  state.floatTexts = [];
  updateStars(state);
}

function updateStars(state) {
  let s = 1;
  if (state.score >= 600 || state.kills >= 3) s = 2;
  if (state.score >= 1600 || (state.maxCombo >= 4 && state.coins >= 6)) s = 3;
  if (state.score >= 3000 || (state.maxCombo >= 6 && state.damageTaken <= 35)) s = 4;
  state.stars = Math.max(state.stars, s);
}

function addFloat(state, x, y, text, color) {
  state.floatTexts.push({ x, y, vy: -52, text, color, life: 0.85, maxLife: 0.85 });
}

function getParticleScale() {
  const gfx = typeof window !== 'undefined' ? window.GamesParkGraphics : null;
  return gfx && typeof gfx.getProfile === 'function' ? gfx.getProfile().particleScale : 1;
}

function getMaxParticles() {
  return Math.max(24, Math.round(160 * getParticleScale()));
}

function burstParticles(state, x, y, color, count, speed = 180) {
  const scale = getParticleScale();
  const maxParticles = Math.max(24, Math.round(160 * scale));
  const scaledCount = Math.max(1, Math.min(maxParticles, Math.round(count * scale)));
  const overflow = state.particles.length + scaledCount - maxParticles;
  if (overflow > 0) {
    state.particles.splice(0, Math.min(state.particles.length, overflow));
  }
  for (let i = 0; i < scaledCount; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = (0.3 + Math.random() * 0.85) * speed;
    state.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 60,
      size: 2.5 + Math.random() * 3.5,
      color,
      life: 0.25 + Math.random() * 0.35,
      maxLife: 0.6,
      gravity: 480,
    });
  }
}

function damageEnemy(state, enemy, dmg, knockX, knockY, events, isHeavy = false) {
  if (enemy.dead) return;
  enemy.hp -= dmg;
  enemy.hurtTimer = 0.16;
  enemy.windup = 0;
  enemy.vx = knockX;
  enemy.vy = Math.min(enemy.vy, knockY);
  state.hitstop = isHeavy ? 0.045 : 0.024;
  state.shake = Math.max(state.shake, isHeavy ? 7 : 4);
  state.combo += 1;
  state.maxCombo = Math.max(state.maxCombo, state.combo);
  state.comboTimer = 3.2;
  burstParticles(state, enemy.x, enemy.y - enemy.h * 0.55, '#65a30d', isHeavy ? 10 : 6, 210);
  burstParticles(state, enemy.x, enemy.y - enemy.h * 0.55, '#fde047', 4, 150);
  addFloat(state, enemy.x, enemy.y - enemy.h - 6, `-${dmg}`, isHeavy ? '#fde047' : '#ffffff');
  events.push({ type: 'hit', heavy: isHeavy });

  if (enemy.hp <= 0) {
    enemy.dead = true;
    state.kills += 1;
    const mult = 1 + Math.min(3, Math.floor(state.combo / 3)) * 0.5;
    const pts = Math.round(enemy.score * mult);
    state.score += pts;
    addFloat(state, enemy.x, enemy.y - enemy.h - 24, `+${pts}`, '#34d399');
    burstParticles(state, enemy.x, enemy.y - enemy.h * 0.5, '#3f6212', 14, 240);
    // Drop coin
    state.pickups.push({
      id: Date.now() + Math.random(),
      kind: 'coin',
      x: enemy.x,
      y: enemy.y - 26,
      vy: -220,
      bob: 0,
      collected: false,
    });
    updateStars(state);
  }
}

function breakCrate(state, crate, events) {
  if (crate.broken) return;
  crate.broken = true;
  state.score += 75;
  state.shake = Math.max(state.shake, 4);
  burstParticles(state, crate.x + crate.w * 0.5, crate.y + crate.h * 0.5, '#b45309', 12, 220);
  events.push({ type: 'crate' });
  state.pickups.push({
    id: Date.now() + Math.random(),
    kind: crate.drop,
    x: crate.x + crate.w * 0.5,
    y: crate.y + 8,
    vy: -230,
    bob: 0,
    collected: false,
  });
}

export function stepSimulation(state, input, dt = FIXED_DT) {
  const events = [];
  state.elapsed += dt;

  // Ambient rain & lightning always update
  const rainMult = state.stage.rainIntensity || 1;
  for (const r of state.raindrops) {
    r.x -= r.spd * 0.24 * dt * rainMult;
    r.y += r.spd * dt * rainMult;
    if (r.y > 680) {
      r.y = -20;
      r.x = Math.random() * 1500;
    }
    if (r.x < -40) r.x += 1540;
  }

  state.lightningTimer -= dt;
  if (state.lightningTimer <= 0) {
    state.lightningTimer = 4.2 + Math.random() * 5.2;
    state.lightningFlash = 1.0;
    state.lightningX = state.cameraX + 160 + Math.random() * 680;
    events.push({ type: 'thunder' });
  }
  if (state.lightningFlash > 0) state.lightningFlash = Math.max(0, state.lightningFlash - dt * 2.8);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 28);

  if (state.status === 'stage_clear') {
    state.stageClearTimer -= dt;
    if (state.stageClearTimer <= 0) {
      if (state.stageIndex + 1 < STAGES.length) {
        loadStage(state, state.stageIndex + 1, true);
        events.push({ type: 'stage_enter', stage: state.stageIndex + 1 });
      } else {
        state.status = 'victory';
        events.push({ type: 'victory' });
      }
    }
    return events;
  }

  if (state.status !== 'playing') return events;

  if (state.hitstop > 0) {
    state.hitstop -= dt;
    return events;
  }

  const p = state.player;
  const jumpPressed = !!input.jump && !state.prevInput.jump;
  const meleePressed = !!input.melee && !state.prevInput.melee;
  const shootPressed = !!input.shoot && !state.prevInput.shoot;
  state.prevInput = { jump: !!input.jump, melee: !!input.melee, shoot: !!input.shoot };

  // Timers
  if (p.invuln > 0) p.invuln -= dt;
  if (p.meleeTimer > 0) p.meleeTimer -= dt;
  if (p.meleeCd > 0) p.meleeCd -= dt;
  if (p.meleeComboReset > 0) {
    p.meleeComboReset -= dt;
    if (p.meleeComboReset <= 0) p.meleeStep = 0;
  }
  if (p.jumpKickTimer > 0) p.jumpKickTimer -= dt;
  if (p.shootCd > 0) p.shootCd -= dt;
  if (p.muzzleFlash > 0) p.muzzleFlash -= dt;
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 0;
  }

  // Slow shell replenishment so player never gets stranded
  if (p.ammo < p.maxAmmo) {
    p.ammoRegen += dt;
    if (p.ammoRegen >= 4.0) {
      p.ammoRegen = 0;
      p.ammo = Math.min(p.maxAmmo, p.ammo + 1);
    }
  } else {
    p.ammoRegen = 0;
  }

  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveDir !== 0 && p.jumpKickTimer <= 0) p.facing = moveDir;

  // Rope grab check
  if (!p.onRope && (input.up || (jumpPressed && !p.grounded))) {
    for (const rope of state.stage.ropes) {
      if (Math.abs(p.x - rope.x) < 26 && p.y - p.h * 0.5 >= rope.yTop && p.y - p.h * 0.5 <= rope.yBottom) {
        p.onRope = rope;
        p.x = rope.x;
        p.vx = 0;
        p.vy = 0;
        p.jumpKickTimer = 0;
        break;
      }
    }
  }

  if (p.onRope) {
    const climbDir = (input.down ? 1 : 0) - (input.up || input.jump ? 1 : 0);
    p.y += climbDir * 195 * dt;
    p.x = p.onRope.x;
    p.grounded = false;
    if (moveDir !== 0 && jumpPressed) {
      p.onRope = null;
      p.vx = moveDir * 290;
      p.vy = -520;
      events.push({ type: 'jump' });
    } else if (p.y - p.h < p.onRope.yTop) {
      p.y = p.onRope.yTop + p.h;
      if (moveDir !== 0) {
        p.onRope = null;
        p.vx = moveDir * 260;
        p.vy = -340;
      }
    } else if (p.y > p.onRope.yBottom + 24) {
      p.onRope = null;
    }
  } else {
    // Horizontal movement
    const targetVx = p.jumpKickTimer > 0 ? p.facing * 430 : moveDir * 275;
    const accel = p.grounded ? 1950 : 1250;
    if (p.vx < targetVx) p.vx = Math.min(targetVx, p.vx + accel * dt);
    else if (p.vx > targetVx) p.vx = Math.max(targetVx, p.vx - accel * dt);

    if (p.grounded) p.coyote = 0.11;
    else p.coyote = Math.max(0, p.coyote - dt);

    // Jump
    if (jumpPressed && p.coyote > 0) {
      p.vy = -610;
      p.grounded = false;
      p.coyote = 0;
      burstParticles(state, p.x, p.y, '#94a3b8', 5, 90);
      events.push({ type: 'jump' });
    }

    // Gravity
    const grav = p.jumpKickTimer > 0 ? GRAVITY * 0.55 : GRAVITY;
    p.vy = Math.min(920, p.vy + grav * dt);

    // Integrate & collide with platforms (one-way upper ledges + solid concrete)
    const prevY = p.y;
    p.x = Math.max(24, Math.min(state.stage.width - 24, p.x + p.vx * dt));
    p.y += p.vy * dt;
    p.grounded = false;

    for (const plat of state.stage.platforms) {
      const withinX = p.x + p.w * 0.42 > plat.x && p.x - p.w * 0.42 < plat.x + plat.w;
      if (!withinX) continue;
      if (plat.kind === 'concrete') {
        if (p.y >= plat.y) {
          p.y = plat.y;
          p.vy = 0;
          p.grounded = true;
          p.jumpKickTimer = 0;
        }
      } else {
        if (p.vy >= 0 && prevY <= plat.y + 8 && p.y >= plat.y && !input.down) {
          p.y = plat.y;
          p.vy = 0;
          p.grounded = true;
          p.jumpKickTimer = 0;
        }
      }
    }
  }

  if (Math.abs(p.vx) > 25 && p.grounded) p.runCycle += dt * 11;

  // Melee / Airborne Jump-Kick
  if (meleePressed && p.meleeCd <= 0) {
    if (!p.grounded && !p.onRope) {
      // Signature Jump-Kick!
      p.jumpKickTimer = 0.28;
      p.meleeCd = 0.3;
      p.vx = p.facing * 430;
      p.vy = 210;
      p.meleeHitIds.clear();
      events.push({ type: 'jumpkick' });
    } else {
      p.meleeStep = (p.meleeStep % 3) + 1;
      p.meleeTimer = 0.19;
      p.meleeCd = p.meleeStep === 3 ? 0.34 : 0.21;
      p.meleeComboReset = 0.85;
      p.meleeHitIds.clear();
      p.vx += p.facing * (p.meleeStep === 3 ? 130 : 65);
      events.push({ type: 'melee', step: p.meleeStep });
    }
  }

  // Shotgun Blast
  if (shootPressed && p.shootCd <= 0 && p.ammo > 0) {
    p.ammo -= 1;
    p.shootCd = 0.42;
    p.muzzleFlash = 0.11;
    p.vx -= p.facing * 120;
    state.shake = Math.max(state.shake, 6);
    const gunX = p.x + p.facing * 24;
    const gunY = p.y - 34;
    for (let i = -1.5; i <= 1.5; i += 1) {
      const spread = i * 0.085;
      state.projectiles.push({
        x: gunX,
        y: gunY,
        vx: Math.cos(spread) * p.facing * 780,
        vy: Math.sin(spread) * 780,
        life: 0.34,
        dmg: 22,
      });
    }
    const maxParticles = getMaxParticles();
    if (state.particles.length >= maxParticles) {
      state.particles.splice(0, state.particles.length - maxParticles + 1);
    }
    state.particles.push({
      x: p.x + p.facing * 6,
      y: p.y - 38,
      vx: -p.facing * (70 + Math.random() * 50),
      vy: -160 - Math.random() * 60,
      size: 3.2,
      color: '#fbbf24',
      life: 0.65,
      maxLife: 0.65,
      gravity: 640,
    });
    events.push({ type: 'shotgun' });
  }

  // Active Melee / Jump-Kick Hitbox
  if (p.meleeTimer > 0 || p.jumpKickTimer > 0) {
    const isKick = p.jumpKickTimer > 0;
    const reach = isKick ? 52 : p.meleeStep === 3 ? 72 : 60;
    const hx = p.facing > 0 ? p.x : p.x - reach;
    const hy = p.y - p.h - 4;
    const hw = reach;
    const hh = p.h + 10;

    for (const enemy of state.enemies) {
      if (enemy.dead || p.meleeHitIds.has(enemy.id)) continue;
      if (
        enemy.x + enemy.w * 0.5 > hx &&
        enemy.x - enemy.w * 0.5 < hx + hw &&
        enemy.y > hy &&
        enemy.y - enemy.h < hy + hh
      ) {
        p.meleeHitIds.add(enemy.id);
        const dmg = isKick ? 34 : p.meleeStep === 3 ? 42 : 24;
        const heavy = isKick || p.meleeStep === 3;
        damageEnemy(state, enemy, dmg, p.facing * (heavy ? 280 : 150), heavy ? -240 : -110, events, heavy);
        if (isKick) {
          p.vy = -380;
          p.vx = -p.facing * 140;
          p.jumpKickTimer = 0;
        }
      }
    }

    for (const crate of state.crates) {
      if (crate.broken) continue;
      if (crate.x + crate.w > hx && crate.x < hx + hw && crate.y + crate.h > hy && crate.y < hy + hh) {
        breakCrate(state, crate, events);
      }
    }
  }

  // Projectiles
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const pr = state.projectiles[i];
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;
    let consumed = pr.life <= 0;
    if (!consumed) {
      for (const enemy of state.enemies) {
        if (enemy.dead) continue;
        if (Math.abs(pr.x - enemy.x) < enemy.w * 0.6 && pr.y > enemy.y - enemy.h && pr.y < enemy.y) {
          damageEnemy(state, enemy, pr.dmg, Math.sign(pr.vx) * 210, -130, events, true);
          consumed = true;
          break;
        }
      }
    }
    if (!consumed) {
      for (const crate of state.crates) {
        if (crate.broken) continue;
        if (pr.x > crate.x && pr.x < crate.x + crate.w && pr.y > crate.y && pr.y < crate.y + crate.h) {
          breakCrate(state, crate, events);
          consumed = true;
          break;
        }
      }
    }
    if (consumed) state.projectiles.splice(i, 1);
  }

  // Enemies AI & Physics
  for (const e of state.enemies) {
    if (e.dead) continue;
    e.anim += dt * (e.kind === 'leaper' ? 9 : 5.5);
    if (e.hurtTimer > 0) e.hurtTimer -= dt;
    if (e.attackCd > 0) e.attackCd -= dt;

    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy);

    if (e.hurtTimer <= 0) {
      if (dist < 380 && Math.abs(dy) < 130) {
        e.facing = dx >= 0 ? 1 : -1;
        if (Math.abs(dx) > e.reach * 0.85) {
          const rush = e.kind === 'leaper' ? 1.25 : 1.0;
          e.vx = e.facing * e.speed * rush;
        } else {
          e.vx *= 0.7;
          if (e.attackCd <= 0) {
            e.windup += dt;
            if (e.windup >= (e.kind === 'brute' ? 0.34 : 0.22)) {
              e.windup = 0;
              e.attackCd = e.kind === 'brute' ? 1.35 : 0.95;
              if (Math.abs(p.x - e.x) < e.reach + 14 && Math.abs(p.y - e.y) < 55 && p.invuln <= 0) {
                p.hp = Math.max(0, p.hp - e.dmg);
                state.damageTaken += e.dmg;
                p.invuln = 0.85;
                p.vx = e.facing * 240;
                p.vy = -260;
                state.combo = 0;
                state.shake = 9;
                burstParticles(state, p.x, p.y - 30, '#f43f5e', 10, 190);
                addFloat(state, p.x, p.y - 62, `-${e.dmg} HP`, '#fb7185');
                events.push({ type: 'hurt' });
                if (p.hp <= 0) {
                  state.status = 'gameover';
                  events.push({ type: 'gameover' });
                }
              }
            }
          }
        }
      } else {
        e.windup = 0;
        e.vx = e.facing * e.speed * 0.45;
        if (e.x < e.patrolMin) e.facing = 1;
        if (e.x > e.patrolMax) e.facing = -1;
      }
    } else {
      e.vx *= 0.88;
    }

    e.vy = Math.min(820, e.vy + GRAVITY * dt);
    const prevEy = e.y;
    e.x = Math.max(30, Math.min(state.stage.width - 30, e.x + e.vx * dt));
    e.y += e.vy * dt;

    for (const plat of state.stage.platforms) {
      if (e.x > plat.x && e.x < plat.x + plat.w) {
        if (plat.kind === 'concrete' && e.y >= plat.y) {
          e.y = plat.y;
          e.vy = 0;
        } else if (plat.kind !== 'concrete' && e.vy >= 0 && prevEy <= plat.y + 8 && e.y >= plat.y) {
          e.y = plat.y;
          e.vy = 0;
        }
      }
    }
  }

  // Pickups
  for (const pk of state.pickups) {
    if (pk.collected) continue;
    pk.bob += dt * 4.5;
    if (pk.vy !== 0) {
      pk.vy += 900 * dt;
      pk.y += pk.vy * dt;
      if (pk.y >= GROUND_Y - 12) {
        pk.y = GROUND_Y - 12;
        pk.vy = 0;
      }
    }
    if (Math.abs(pk.x - p.x) < 30 && Math.abs(pk.y - (p.y - 28)) < 38) {
      pk.collected = true;
      if (pk.kind === 'coin') {
        state.coins += 1;
        state.score += 50;
        addFloat(state, pk.x, pk.y - 12, '+50', '#f6c945');
        events.push({ type: 'coin' });
      } else if (pk.kind === 'ammo') {
        p.ammo = Math.min(p.maxAmmo, p.ammo + 4);
        addFloat(state, pk.x, pk.y - 12, '+4 SHELLS', '#fbbf24');
        events.push({ type: 'pickup' });
      } else if (pk.kind === 'heal') {
        p.hp = Math.min(p.maxHp, p.hp + 35);
        addFloat(state, pk.x, pk.y - 12, '+35 HP', '#34d399');
        events.push({ type: 'pickup' });
      }
      updateStars(state);
    }
  }

  // Particles & float texts
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.vy += pt.gravity * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }

  for (let i = state.floatTexts.length - 1; i >= 0; i--) {
    const ft = state.floatTexts[i];
    ft.y += ft.vy * dt;
    ft.life -= dt;
    if (ft.life <= 0) state.floatTexts.splice(i, 1);
  }

  // Extraction Flare Exit Check
  const exitX = state.stage.width - 135;
  if (p.x >= exitX && state.status === 'playing') {
    state.status = 'stage_clear';
    state.stageClearTimer = 1.6;
    const clearBonus = 500 + state.stars * 250;
    state.score += clearBonus;
    updateStars(state);
    addFloat(state, p.x, p.y - 80, `ZONE CLEAR +${clearBonus}`, '#34d399');
    events.push({ type: 'stage_clear', stage: state.stageIndex + 1 });
  }

  // Smooth Camera follow
  const targetCam = Math.max(0, Math.min(state.stage.width - 960, p.x - 340));
  state.cameraX += (targetCam - state.cameraX) * Math.min(1, dt * 7.5);

  return events;
}
