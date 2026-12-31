// Lost Crown: Sands of Time — Fixed-Step Acrobatic Combat & Persian Citadel Engine

export const FIXED_DT = 1 / 60;
const GRAVITY = 1580;
const MAX_FALL = 880;

export const STAGE_DEFS = [
  {
    id: 'sunlit-citadel',
    index: 0,
    name: 'Sunlit Citadel',
    width: 3100,
    height: 640,
    goalX: 2940,
    palette: {
      skyTop: '#2b160d',
      skyMid: '#7d4421',
      skyBot: '#d99852',
      stoneDark: '#472817',
      stoneMid: '#7d4c2a',
      stoneLight: '#c4864b',
      trim: '#1daec2',
      sun: '#ffdfa0',
    },
  },
  {
    id: 'sky-aqueducts',
    index: 1,
    name: 'Sky Aqueducts',
    width: 3350,
    height: 640,
    goalX: 3180,
    palette: {
      skyTop: '#162436',
      skyMid: '#4c5f72',
      skyBot: '#e1a862',
      stoneDark: '#3c291f',
      stoneMid: '#704d34',
      stoneLight: '#be8a58',
      trim: '#2cd3e1',
      sun: '#ffe8b5',
    },
  },
  {
    id: 'throne-of-sands',
    index: 2,
    name: 'Throne of the Sands',
    width: 1480,
    height: 640,
    goalX: 1360,
    isBoss: true,
    palette: {
      skyTop: '#240f0c',
      skyMid: '#6b2c19',
      skyBot: '#d9883b',
      stoneDark: '#361a11',
      stoneMid: '#6b3821',
      stoneLight: '#c77c3c',
      trim: '#f0b849',
      sun: '#ffd27a',
    },
  },
];

function buildStageLayout(stageIndex) {
  const def = STAGE_DEFS[stageIndex] || STAGE_DEFS[0];
  const solids = [];     // full collision sandstone blocks/pillars { x, y, w, h, kind }
  const ledges = [];     // one-way cyan-trimmed scaffolds { x, y, w, h }
  const crumblers = [];  // crumbling stone bridges { id, x, y, w, h, state, timer }
  const spikes = [];     // bronze floor traps { x, y, w, h }
  const saws = [];       // spinning blade traps { x, y, r, axis, min, max, speed, phase }
  const shrines = [];    // Wak-Wak healing shrines { x, y, used }
  const enemies = [];    // palace guards, archers, immortals, or boss
  const tapestries = []; // decorative hanging banners { x, y, w, h, color }

  const groundY = 530;

  if (stageIndex === 0) {
    // Stage 1: Sunlit Citadel — iconic layered Persian halls matching videoA 0:00-0:11
    solids.push(
      { x: 0, y: groundY, w: 960, h: 140, kind: 'floor' },
      { x: 1120, y: groundY, w: 680, h: 140, kind: 'floor' },
      { x: 1960, y: groundY, w: 1180, h: 140, kind: 'floor' },
      // Carved sandstone walls/pillars for wall-jump!
      { x: 0, y: 0, w: 48, h: 640, kind: 'wall' },
      { x: 860, y: 270, w: 56, h: 260, kind: 'pillar' },
      { x: 1450, y: 210, w: 58, h: 190, kind: 'pillar' },
      { x: 2220, y: 290, w: 62, h: 240, kind: 'pillar' },
      { x: 2440, y: 170, w: 62, h: 220, kind: 'pillar' },
      { x: 3052, y: 0, w: 56, h: 640, kind: 'wall' }
    );
    ledges.push(
      { x: 240, y: 392, w: 280, h: 18 },
      { x: 560, y: 310, w: 260, h: 18 },
      { x: 1180, y: 400, w: 240, h: 18 },
      { x: 1510, y: 318, w: 240, h: 18 },
      { x: 2000, y: 405, w: 200, h: 18 },
      { x: 2510, y: 350, w: 250, h: 18 }
    );
    crumblers.push(
      { id: 1, x: 964, y: groundY, w: 152, h: 24, state: 'idle', timer: 0 },
      { id: 2, x: 1804, y: groundY, w: 152, h: 24, state: 'idle', timer: 0 }
    );
    spikes.push(
      { x: 960, y: 610, w: 160, h: 30 },
      { x: 1800, y: 610, w: 160, h: 30 },
      { x: 1320, y: groundY - 14, w: 72, h: 14 }
    );
    saws.push(
      { x: 2100, y: 492, r: 22, axis: 'x', min: 2010, max: 2190, speed: 120, phase: 0 }
    );
    shrines.push({ x: 1680, y: groundY, used: false });

    // Immediate vivid opening enemies right in view!
    enemies.push(
      makeEnemy('swordsman', 440, groundY),
      makeEnemy('archer', 650, 310),
      makeEnemy('swordsman', 760, groundY),
      makeEnemy('sentinel', 1270, groundY),
      makeEnemy('archer', 1620, 318),
      makeEnemy('swordsman', 2080, groundY),
      makeEnemy('sentinel', 2620, groundY),
      makeEnemy('archer', 2660, 350)
    );
    for (let tx = 170; tx < 2900; tx += 360) {
      tapestries.push({ x: tx, y: 128, w: 46, h: 145, color: (tx / 360) % 2 === 0 ? '#9e2a2b' : '#1b6d7c' });
    }
  } else if (stageIndex === 1) {
    // Stage 2: Sky Aqueducts — aerial crumbling chasms, wall-kick chimneys, spinning saws & immortals
    solids.push(
      { x: 0, y: groundY, w: 640, h: 140, kind: 'floor' },
      { x: 980, y: groundY, w: 540, h: 140, kind: 'floor' },
      { x: 1840, y: groundY, w: 520, h: 140, kind: 'floor' },
      { x: 2680, y: groundY, w: 670, h: 140, kind: 'floor' },
      { x: 0, y: 0, w: 48, h: 640, kind: 'wall' },
      { x: 580, y: 240, w: 56, h: 290, kind: 'pillar' },
      { x: 800, y: 180, w: 56, h: 260, kind: 'pillar' },
      { x: 1520, y: 220, w: 58, h: 250, kind: 'pillar' },
      { x: 2340, y: 200, w: 60, h: 270, kind: 'pillar' },
      { x: 3300, y: 0, w: 56, h: 640, kind: 'wall' }
    );
    ledges.push(
      { x: 220, y: 390, w: 260, h: 18 },
      { x: 1080, y: 380, w: 280, h: 18 },
      { x: 1600, y: 320, w: 220, h: 18 },
      { x: 1920, y: 380, w: 260, h: 18 },
      { x: 2740, y: 380, w: 260, h: 18 }
    );
    crumblers.push(
      { id: 10, x: 644, y: 470, w: 146, h: 24, state: 'idle', timer: 0 },
      { id: 11, x: 860, y: 495, w: 116, h: 24, state: 'idle', timer: 0 },
      { id: 12, x: 1586, y: 480, w: 116, h: 24, state: 'idle', timer: 0 },
      { id: 13, x: 1712, y: 495, w: 124, h: 24, state: 'idle', timer: 0 },
      { id: 14, x: 2410, y: 465, w: 125, h: 24, state: 'idle', timer: 0 },
      { id: 15, x: 2546, y: 495, w: 130, h: 24, state: 'idle', timer: 0 }
    );
    spikes.push(
      { x: 640, y: 610, w: 340, h: 30 },
      { x: 1520, y: 610, w: 320, h: 30 },
      { x: 2360, y: 610, w: 320, h: 30 }
    );
    saws.push(
      { x: 1240, y: 490, r: 24, axis: 'x', min: 1060, max: 1440, speed: 165, phase: 0 },
      { x: 2080, y: 335, r: 22, axis: 'y', min: 250, max: 480, speed: 140, phase: 1.2 }
    );
    shrines.push({ x: 1890, y: groundY, used: false });

    enemies.push(
      makeEnemy('sentinel', 420, groundY),
      makeEnemy('archer', 360, 390),
      makeEnemy('swordsman', 1140, groundY),
      makeEnemy('archer', 1240, 380),
      makeEnemy('sentinel', 1380, groundY),
      makeEnemy('swordsman', 2020, groundY),
      makeEnemy('sentinel', 2180, groundY),
      makeEnemy('archer', 2840, 380),
      makeEnemy('sentinel', 2960, groundY)
    );
    for (let tx = 180; tx < 3100; tx += 390) {
      tapestries.push({ x: tx, y: 118, w: 48, h: 150, color: (tx / 390) % 2 === 0 ? '#1b6d7c' : '#b26c1d' });
    }
  } else {
    // Stage 3: Throne of the Sands — Grand Boss Arena vs General Bahram
    solids.push(
      { x: 0, y: groundY, w: 1480, h: 140, kind: 'floor' },
      { x: 0, y: 0, w: 54, h: 640, kind: 'wall' },
      { x: 1426, y: 0, w: 54, h: 640, kind: 'wall' }
    );
    ledges.push(
      { x: 170, y: 390, w: 230, h: 18 },
      { x: 620, y: 320, w: 240, h: 18 },
      { x: 1070, y: 390, w: 230, h: 18 }
    );
    shrines.push({ x: 120, y: groundY, used: false });
    enemies.push(makeEnemy('boss', 960, groundY));
    for (let tx = 200; tx < 1300; tx += 250) {
      tapestries.push({ x: tx, y: 100, w: 54, h: 175, color: '#9c2224' });
    }
  }

  return { def, solids, ledges, crumblers, spikes, saws, shrines, enemies, tapestries, groundY };
}

function makeEnemy(type, x, footY) {
  const isBoss = type === 'boss';
  const h = isBoss ? 104 : type === 'sentinel' ? 76 : 66;
  const w = isBoss ? 68 : type === 'sentinel' ? 44 : 38;
  const maxHp = isBoss ? 440 : type === 'sentinel' ? 95 : type === 'archer' ? 50 : 65;
  return {
    id: Math.random().toString(36).slice(2, 9),
    type,
    x,
    y: footY - h,
    w,
    h,
    vx: 0,
    vy: 0,
    facing: -1,
    hp: maxHp,
    maxHp,
    state: 'idle', // 'idle' | 'patrol' | 'windup' | 'attack' | 'stagger' | 'recover' | 'leap'
    stateTimer: 0.4 + Math.random() * 0.4,
    attackKind: 'slash',
    parryable: false,
    hitFlash: 0,
    onGround: true,
    patrolCenter: x,
    hasHitPlayer: false,
    phase: 1,
    animTime: Math.random() * 10,
  };
}

export function createGameState(stageIndex = 0) {
  const layout = buildStageLayout(stageIndex);
  const S = {
    stageIndex,
    layout,
    status: 'playing', // 'playing' | 'stage_clear' | 'won' | 'lost'
    elapsed: 0,
    score: 0,
    combo: 0,
    comboTimer: 0,
    parries: 0,
    hitStop: 0,
    shake: 0,
    flashAlpha: 0,
    flashColor: '#ffffff',
    stageClearTimer: 0,
    cameraX: 0,
    cameraY: 0,
    player: {
      x: 165,
      y: layout.groundY - 64,
      w: 36,
      h: 64,
      vx: 0,
      vy: 0,
      facing: 1,
      hp: 100,
      maxHp: 100,
      athra: 45,
      maxAthra: 100,
      onGround: true,
      onLedge: false,
      crouching: false,
      coyote: 0.12,
      wallSide: 0,      // -1 left wall, 1 right wall
      jumpsLeft: 2,
      dashCharges: 1,
      dashTimer: 0,
      dashCooldown: 0,
      attackTimer: 0,
      attackCombo: 0,
      attackComboWindow: 0,
      attackAir: false,
      attackHitIds: new Set(),
      parryTimer: 0,
      parryCooldown: 0,
      parrySuccessTimer: 0,
      surgeCooldown: 0,
      invuln: 0,
      dropTimer: 0,
      animTime: 0,
      scarf: [],
    },
    slashes: [],      // glowing cyan crescent slash trails
    projectiles: [],  // arrows, Athra waves, shockwaves
    afterimages: [],  // dash ghosts
    particles: [],    // dust, sparks, sandstone debris
    popups: [],       // floating PARRY / damage / combo texts
    prevInp: { down: false, jump: false, attack: false, parry: false, dash: false, surge: false },
  };
  for (let i = 0; i < 8; i++) {
    S.player.scarf.push({ x: S.player.x + 12 - i * 6, y: S.player.y + 18 });
  }
  return S;
}

export function loadNextStage(S, nextIdx) {
  const score = S.score;
  const parries = S.parries;
  const hp = Math.min(100, Math.max(65, S.player.hp + 30));
  const athra = Math.max(40, S.player.athra);
  const fresh = createGameState(nextIdx);
  fresh.score = score;
  fresh.parries = parries;
  fresh.player.hp = hp;
  fresh.player.athra = athra;
  Object.assign(S, fresh);
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function spawnParticles(S, x, y, count, color, speed = 220, grav = 520, life = 0.45, size = 4) {
  const pScale = typeof window !== 'undefined' ? (window.GamesParkGraphics?.getProfile?.()?.particleScale ?? 1) : 1;
  const maxParticles = Math.max(24, Math.round(160 * pScale));
  const scaledCount = Math.max(1, Math.round(count * pScale));
  for (let i = 0; i < scaledCount; i++) {
    const ang = Math.random() * Math.PI * 2;
    const sp = speed * (0.35 + Math.random() * 0.75);
    S.particles.push({
      x, y,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp - 40,
      color,
      life,
      maxLife: life,
      size: size * (0.65 + Math.random() * 0.7),
      grav,
    });
  }
  if (S.particles.length > maxParticles) {
    S.particles.splice(0, S.particles.length - maxParticles);
  }
}

function spawnPopup(S, x, y, text, color = '#fff2c2', big = false) {
  S.popups.push({ x, y, text, color, life: 0.9, maxLife: 0.9, big });
}

function damagePlayer(S, amount, knockDir, events) {
  const p = S.player;
  if (p.invuln > 0 || p.dashTimer > 0) return false;
  p.hp = Math.max(0, p.hp - amount);
  p.invuln = 0.85;
  p.vx = knockDir * 280;
  p.vy = -260;
  S.combo = 0;
  S.shake = Math.max(S.shake, 9);
  S.flashAlpha = 0.25;
  S.flashColor = '#ff3844';
  spawnParticles(S, p.x + p.w / 2, p.y + p.h / 2, 12, '#ff6464', 240, 480, 0.4, 4);
  spawnPopup(S, p.x + p.w / 2, p.y - 8, `-${amount}`, '#ff7878', false);
  events.push({ kind: 'hurt' });
  if (p.hp <= 0) {
    S.status = 'lost';
    events.push({ kind: 'defeat' });
  }
  return true;
}

function triggerParrySuccess(S, enemy, events) {
  const p = S.player;
  p.parryTimer = 0;
  p.parrySuccessTimer = 0.35;
  p.invuln = 0.55;
  p.athra = Math.min(p.maxAthra, p.athra + 34);
  p.hp = Math.min(p.maxHp, p.hp + 8);
  S.parries += 1;
  S.combo += 2;
  S.comboTimer = 3.2;
  S.score += 350;
  S.hitStop = 0.12;
  S.shake = 12;
  S.flashAlpha = 0.36;
  S.flashColor = '#ffd866';
  events.push({ kind: 'parry' });

  const cx = p.x + p.w / 2 + p.facing * 24;
  const cy = p.y + p.h * 0.45;
  spawnParticles(S, cx, cy, 24, '#ffd966', 360, 120, 0.52, 5);
  spawnParticles(S, cx, cy, 16, '#5cf6ff', 290, 80, 0.48, 4);
  spawnPopup(S, cx, cy - 28, 'ATHRA PARRY!', '#ffe678', true);

  // Instant counter-slash arc & stagger enemy!
  S.slashes.push({
    x: p.x + p.w / 2,
    y: p.y + p.h * 0.45,
    facing: p.facing,
    radius: 78,
    kind: 'parry',
    life: 0.28,
    maxLife: 0.28,
  });

  if (enemy) {
    enemy.state = 'stagger';
    enemy.stateTimer = enemy.type === 'boss' ? 1.4 : 2.1;
    enemy.parryable = false;
    enemy.vx = p.facing * 260;
    enemy.vy = -140;
    damageEnemy(S, enemy, 42, p.facing, events, true);
  }
}

function damageEnemy(S, enemy, dmg, dir, events, fromParry = false) {
  if (enemy.hp <= 0) return;
  // Shielded sentinel resists front hits unless staggered or parried
  const frontBlock = enemy.type === 'sentinel' && enemy.state !== 'stagger' && !fromParry && dir !== enemy.facing;
  const finalDmg = frontBlock ? Math.max(6, Math.round(dmg * 0.35)) : dmg;
  enemy.hp = Math.max(0, enemy.hp - finalDmg);
  enemy.hitFlash = 0.16;
  enemy.vx = dir * (enemy.type === 'boss' ? 110 : 210);
  if (enemy.state !== 'stagger' && enemy.type !== 'boss') {
    enemy.vy = -120;
  }
  S.combo += 1;
  S.comboTimer = 3.0;
  S.player.athra = Math.min(S.player.maxAthra, S.player.athra + (frontBlock ? 5 : 11));
  S.hitStop = Math.max(S.hitStop, fromParry ? 0.11 : 0.04);
  S.shake = Math.max(S.shake, fromParry ? 10 : 5);
  spawnParticles(
    S,
    enemy.x + enemy.w / 2,
    enemy.y + enemy.h * 0.45,
    frontBlock ? 8 : 14,
    frontBlock ? '#ffd275' : '#64f6ff',
    260,
    240,
    0.36,
    4
  );
  spawnPopup(
    S,
    enemy.x + enemy.w / 2,
    enemy.y - 6,
    frontBlock ? `${finalDmg} GUARD` : `${finalDmg}`,
    frontBlock ? '#ffd275' : '#82f7ff',
    finalDmg >= 35
  );
  events.push({ kind: 'hit' });

  if (enemy.hp <= 0) {
    const pts = enemy.type === 'boss' ? 2500 : enemy.type === 'sentinel' ? 400 : 220;
    S.score += pts + S.combo * 25;
    spawnParticles(S, enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, 26, '#f6b952', 300, 360, 0.6, 5);
    spawnParticles(S, enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, 16, '#5cf6ff', 260, 120, 0.5, 4);
    spawnPopup(S, enemy.x + enemy.w / 2, enemy.y - 20, `+${pts}`, '#ffe082', true);
    if (enemy.type === 'boss') {
      S.status = 'won';
      events.push({ kind: 'victory' });
    }
  }
}

export function stepSimulation(S, inp, dt = FIXED_DT) {
  const events = [];
  S.elapsed += dt;

  // Decay screen flashes & particles even during hitstop
  if (S.flashAlpha > 0) S.flashAlpha = Math.max(0, S.flashAlpha - dt * 1.4);
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 36);

  if (S.status === 'stage_clear') {
    S.stageClearTimer -= dt;
    if (S.stageClearTimer <= 0) {
      if (S.stageIndex + 1 < STAGE_DEFS.length) {
        loadNextStage(S, S.stageIndex + 1);
        events.push({ kind: 'stage_loaded', stageIndex: S.stageIndex });
      } else {
        S.status = 'won';
        events.push({ kind: 'victory' });
      }
    }
    return events;
  }

  if (S.status !== 'playing') return events;

  if (S.hitStop > 0) {
    S.hitStop = Math.max(0, S.hitStop - dt);
    return events;
  }

  const p = S.player;
  const L = S.layout;

  // Edge triggers
  const justDown = Boolean(inp.down) && !S.prevInp.down;
  const justJump = Boolean(inp.jump) && !S.prevInp.jump;
  const justAttack = Boolean(inp.attack) && !S.prevInp.attack;
  const justParry = Boolean(inp.parry) && !S.prevInp.parry;
  const justDash = Boolean(inp.dash) && !S.prevInp.dash;
  const justSurge = Boolean(inp.surge) && !S.prevInp.surge;
  S.prevInp = {
    down: Boolean(inp.down),
    jump: Boolean(inp.jump),
    attack: Boolean(inp.attack),
    parry: Boolean(inp.parry),
    dash: Boolean(inp.dash),
    surge: Boolean(inp.surge),
  };

  // Timers
  p.animTime += dt;
  if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
  if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  if (p.parryCooldown > 0) p.parryCooldown = Math.max(0, p.parryCooldown - dt);
  if (p.parryTimer > 0) p.parryTimer = Math.max(0, p.parryTimer - dt);
  if (p.parrySuccessTimer > 0) p.parrySuccessTimer = Math.max(0, p.parrySuccessTimer - dt);
  if (p.surgeCooldown > 0) p.surgeCooldown = Math.max(0, p.surgeCooldown - dt);
  if (p.dropTimer > 0) p.dropTimer = Math.max(0, p.dropTimer - dt);
  if (p.attackTimer > 0) p.attackTimer = Math.max(0, p.attackTimer - dt);
  if (p.attackComboWindow > 0) p.attackComboWindow = Math.max(0, p.attackComboWindow - dt);
  if (S.comboTimer > 0) {
    S.comboTimer -= dt;
    if (S.comboTimer <= 0) S.combo = 0;
  }

  // Passive slow Athra trickle
  p.athra = Math.min(p.maxAthra, p.athra + dt * 2.2);

  // Horizontal Movement
  const moveDir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  if (moveDir !== 0 && p.dashTimer <= 0) {
    p.facing = moveDir;
  }

  // Drop down through thin cyan ledges (Down+Jump OR Down tap on ledge) or crouch on solid floor
  if (((inp.down && justJump) || (justDown && p.onLedge)) && p.onGround) {
    p.dropTimer = 0.24;
    p.onGround = false;
    p.onLedge = false;
    p.crouching = false;
    p.y += 4;
    p.vy = Math.max(p.vy, 95);
  } else if (justJump) {
    p.crouching = false;
    if (p.wallSide !== 0 && !p.onGround) {
      // Acrobatic Persian Wall-Kick!
      p.vx = -p.wallSide * 390;
      p.vy = -590;
      p.facing = -p.wallSide;
      p.jumpsLeft = 1;
      p.dashCharges = 1;
      spawnParticles(S, p.wallSide > 0 ? p.x + p.w : p.x, p.y + p.h * 0.5, 10, '#f3ca8c', 180, 320, 0.32, 4);
      events.push({ kind: 'wall_kick' });
    } else if (p.onGround || p.coyote > 0) {
      p.vy = -610;
      p.onGround = false;
      p.coyote = 0;
      p.jumpsLeft = 1;
      spawnParticles(S, p.x + p.w / 2, p.y + p.h, 7, '#e2b073', 140, 260, 0.28, 3.5);
      events.push({ kind: 'jump' });
    } else if (p.jumpsLeft > 0) {
      // Double-Jump somersault
      p.vy = -555;
      p.jumpsLeft = 0;
      spawnParticles(S, p.x + p.w / 2, p.y + p.h, 10, '#62f5ff', 170, 120, 0.32, 3.5);
      events.push({ kind: 'jump' });
    }
  }

  // Variable jump height cut
  if (!inp.jump && p.vy < -240) {
    p.vy *= 0.86;
  }

  // Sands Air-Dash!
  if (justDash && p.dashCooldown <= 0 && (p.onGround || p.dashCharges > 0)) {
    p.dashTimer = 0.19;
    p.dashCooldown = 0.42;
    if (!p.onGround) p.dashCharges -= 1;
    p.vx = p.facing * 760;
    p.vy = 0;
    events.push({ kind: 'dash' });
    spawnParticles(S, p.x + p.w / 2, p.y + p.h / 2, 14, '#5bf6ff', 220, 40, 0.35, 4);
  }

  // Timed Parry!
  if (justParry && p.parryCooldown <= 0 && p.dashTimer <= 0) {
    p.parryTimer = 0.26;
    p.parryCooldown = 0.48;
    events.push({ kind: 'parry_attempt' });
  }

  // Athra Surge Wave (or quick Chakram if Athra < 35)
  if (justSurge && p.surgeCooldown <= 0) {
    const isFullWave = p.athra >= 35;
    if (isFullWave) {
      p.athra -= 35;
      p.surgeCooldown = 0.45;
      S.projectiles.push({
        kind: 'athra_wave',
        fromPlayer: true,
        x: p.x + p.w / 2 + p.facing * 26,
        y: p.y + 8,
        w: 36,
        h: 58,
        vx: p.facing * 680,
        vy: 0,
        dmg: 46,
        life: 0.9,
        pierce: true,
        hitIds: new Set(),
      });
      S.shake = Math.max(S.shake, 7);
      spawnParticles(S, p.x + p.w / 2, p.y + p.h / 2, 16, '#5cf6ff', 280, 60, 0.4, 4.5);
      events.push({ kind: 'surge' });
    } else {
      p.surgeCooldown = 0.32;
      S.projectiles.push({
        kind: 'chakram',
        fromPlayer: true,
        x: p.x + p.w / 2 + p.facing * 18,
        y: p.y + 22,
        w: 18,
        h: 18,
        vx: p.facing * 620,
        vy: 0,
        dmg: 16,
        life: 0.65,
        pierce: false,
        hitIds: new Set(),
      });
      events.push({ kind: 'slash', combo: 1 });
    }
  }

  // Dual-Scimitar Combo Slash!
  if (justAttack && p.attackTimer <= 0.05 && p.dashTimer <= 0) {
    p.attackCombo = p.attackComboWindow > 0 ? (p.attackCombo % 3) + 1 : 1;
    p.attackTimer = p.attackCombo === 3 ? 0.26 : 0.19;
    p.attackComboWindow = 0.55;
    p.attackAir = !p.onGround;
    p.attackHitIds = new Set();
    if (p.onGround) {
      p.vx = p.facing * (p.attackCombo === 3 ? 250 : 140);
    } else {
      p.vy = Math.min(p.vy, -120); // brief aerial hang on spinning crescent slash
    }
    S.slashes.push({
      x: p.x + p.w / 2,
      y: p.y + p.h * 0.44,
      facing: p.facing,
      radius: p.attackAir ? 64 : p.attackCombo === 3 ? 74 : 58,
      kind: p.attackAir ? 'air' : `combo${p.attackCombo}`,
      life: 0.22,
      maxLife: 0.22,
    });
    events.push({ kind: 'slash', combo: p.attackCombo });
  }

  // Velocity integration
  p.crouching = Boolean(inp.down) && p.onGround && !p.onLedge && p.dashTimer <= 0 && p.dropTimer <= 0;
  if (p.dashTimer > 0) {
    p.dashTimer = Math.max(0, p.dashTimer - dt);
    p.vy = 0;
    if (Math.random() < 0.65) {
      S.afterimages.push({ x: p.x, y: p.y, facing: p.facing, life: 0.22, maxLife: 0.22 });
    }
  } else {
    const targetVx = moveDir * (p.crouching ? 155 : 355);
    const accel = p.onGround ? 2800 : 1850;
    if (p.vx < targetVx) p.vx = Math.min(targetVx, p.vx + accel * dt);
    else if (p.vx > targetVx) p.vx = Math.max(targetVx, p.vx - accel * dt);

    // Wall slide slowdown & Down fast-fall
    const fastFall = !p.onGround && inp.down && p.vy > -180 ? GRAVITY * 0.75 : 0;
    const maxFallSpeed = (p.wallSide !== 0 && p.vy > 0 && !inp.down) ? 165 : MAX_FALL;
    p.vy = Math.min(maxFallSpeed, p.vy + (GRAVITY + fastFall) * dt);
  }

  // Running sand puffs
  if (p.onGround && Math.abs(p.vx) > 210 && Math.random() < 0.28) {
    S.particles.push({
      x: p.x + p.w / 2 - p.facing * 10,
      y: p.y + p.h - 2,
      vx: -p.facing * (45 + Math.random() * 55),
      vy: -25 - Math.random() * 35,
      color: '#deb072',
      life: 0.3,
      maxLife: 0.3,
      size: 3.5,
      grav: 60,
    });
  }

  // Crumbling platforms update
  for (const c of L.crumblers) {
    if (c.state === 'shaking') {
      c.timer -= dt;
      if (Math.random() < 0.45) {
        S.particles.push({
          x: c.x + Math.random() * c.w,
          y: c.y + c.h,
          vx: (Math.random() - 0.5) * 60,
          vy: 40 + Math.random() * 90,
          color: '#a86b3a',
          life: 0.45,
          maxLife: 0.45,
          size: 4.5,
          grav: 520,
        });
      }
      if (c.timer <= 0) {
        c.state = 'broken';
        c.timer = 3.2;
        spawnParticles(S, c.x + c.w / 2, c.y + 10, 16, '#9c6031', 210, 620, 0.55, 6);
        events.push({ kind: 'crumble' });
      }
    } else if (c.state === 'broken') {
      c.timer -= dt;
      if (c.timer <= 0) {
        c.state = 'idle';
      }
    }
  }

  // Move player X & collide solids
  p.x += p.vx * dt;
  p.wallSide = 0;
  for (const s of L.solids) {
    if (rectsOverlap(p, s)) {
      if (p.vx > 0) {
        p.x = s.x - p.w;
        p.vx = 0;
        if (s.kind !== 'floor') p.wallSide = 1;
      } else if (p.vx < 0) {
        p.x = s.x + s.w;
        p.vx = 0;
        if (s.kind !== 'floor') p.wallSide = -1;
      }
    }
  }

  // Check wall proximity for wall-slide/wall-kick
  if (!p.onGround && p.wallSide === 0) {
    const leftProbe = { x: p.x - 4, y: p.y + 8, w: 4, h: p.h - 16 };
    const rightProbe = { x: p.x + p.w, y: p.y + 8, w: 4, h: p.h - 16 };
    for (const s of L.solids) {
      if (s.kind === 'floor') continue;
      if (rectsOverlap(leftProbe, s) && inp.left) p.wallSide = -1;
      if (rectsOverlap(rightProbe, s) && inp.right) p.wallSide = 1;
    }
  }

  // Move player Y & collide solids, one-way ledges, active crumblers
  const prevBottom = p.y + p.h;
  p.y += p.vy * dt;
  const wasOnGround = p.onGround;
  p.onGround = false;
  p.onLedge = false;

  for (const s of L.solids) {
    if (rectsOverlap(p, s)) {
      if (p.vy >= 0) {
        p.y = s.y - p.h;
        p.vy = 0;
        p.onGround = true;
      } else {
        p.y = s.y + s.h;
        p.vy = 0;
      }
    }
  }

  if (p.vy >= 0 && p.dropTimer <= 0) {
    for (const lg of L.ledges) {
      if (p.x + p.w > lg.x + 4 && p.x < lg.x + lg.w - 4) {
        if (prevBottom <= lg.y + 10 && p.y + p.h >= lg.y) {
          p.y = lg.y - p.h;
          p.vy = 0;
          p.onGround = true;
          p.onLedge = true;
        }
      }
    }
    for (const c of L.crumblers) {
      if (c.state === 'broken') continue;
      if (p.x + p.w > c.x + 4 && p.x < c.x + c.w - 4) {
        if (prevBottom <= c.y + 12 && p.y + p.h >= c.y) {
          p.y = c.y - p.h;
          p.vy = 0;
          p.onGround = true;
          p.onLedge = true;
          if (c.state === 'idle') {
            c.state = 'shaking';
            c.timer = 0.65;
          }
        }
      }
    }
  }

  if (p.onGround) {
    p.coyote = 0.12;
    p.jumpsLeft = 2;
    p.dashCharges = 1;
    if (!wasOnGround) {
      spawnParticles(S, p.x + p.w / 2, p.y + p.h, 6, '#ddb078', 110, 220, 0.25, 3);
    }
  } else {
    p.coyote = Math.max(0, p.coyote - dt);
  }

  // Pit / Spike hazard checks
  if (p.y > L.def.height + 40) {
    damagePlayer(S, 24, -p.facing, events);
    if (S.status === 'playing') {
      p.x = Math.max(120, p.x - 160);
      p.y = 260;
      p.vx = 0;
      p.vy = 0;
    }
  }
  for (const sp of L.spikes) {
    if (rectsOverlap(p, sp)) {
      damagePlayer(S, 18, -p.facing, events);
      if (S.status === 'playing' && sp.y >= 590) {
        p.x = Math.max(120, p.x - 140);
        p.y = 320;
        p.vy = -200;
      }
    }
  }

  // Spinning bronze saw traps
  for (const saw of L.saws) {
    saw.phase += dt * (saw.speed / 120);
    const t = (Math.sin(saw.phase) + 1) * 0.5;
    if (saw.axis === 'x') saw.x = saw.min + (saw.max - saw.min) * t;
    else saw.y = saw.min + (saw.max - saw.min) * t;
    const dx = (p.x + p.w / 2) - saw.x;
    const dy = (p.y + p.h / 2) - saw.y;
    if (dx * dx + dy * dy < (saw.r + 16) * (saw.r + 16)) {
      damagePlayer(S, 16, dx >= 0 ? 1 : -1, events);
    }
  }

  // Wak-Wak Healing Shrines
  for (const sh of L.shrines) {
    if (!sh.used && Math.abs((p.x + p.w / 2) - sh.x) < 42 && Math.abs((p.y + p.h) - sh.y) < 60) {
      sh.used = true;
      p.hp = p.maxHp;
      p.athra = Math.min(p.maxAthra, p.athra + 40);
      S.score += 250;
      spawnParticles(S, sh.x, sh.y - 36, 22, '#62f5ff', 220, -40, 0.65, 4);
      spawnPopup(S, sh.x, sh.y - 76, 'WAK-WAK RESTORED!', '#84faff', true);
      events.push({ kind: 'shrine' });
    }
  }

  // Active Player Melee Slash Hitbox
  if (p.attackTimer > 0.05) {
    const reach = p.attackAir ? 64 : p.attackCombo === 3 ? 78 : 64;
    const hitBox = p.attackAir
      ? { x: p.x - 24, y: p.y - 16, w: p.w + 48, h: p.h + 24 }
      : {
          x: p.facing > 0 ? p.x + p.w * 0.3 : p.x + p.w * 0.7 - reach,
          y: p.y - 6,
          w: reach,
          h: p.h + 10,
        };
    const dmg = p.attackCombo === 3 ? 34 : p.attackAir ? 24 : 22;
    for (const e of L.enemies) {
      if (e.hp <= 0 || p.attackHitIds.has(e.id)) continue;
      if (rectsOverlap(hitBox, e)) {
        p.attackHitIds.add(e.id);
        damageEnemy(S, e, dmg, p.facing, events, false);
      }
    }
    // Can also deflect incoming enemy arrows with a slash!
    for (const pr of S.projectiles) {
      if (!pr.fromPlayer && rectsOverlap(hitBox, pr)) {
        pr.fromPlayer = true;
        pr.vx = p.facing * 580;
        pr.dmg = 34;
        spawnParticles(S, pr.x, pr.y, 10, '#6ef7ff', 220, 80, 0.3, 3.5);
        events.push({ kind: 'parry' });
      }
    }
  }

  // Update Enemies & Boss AI
  for (const e of L.enemies) {
    if (e.hp <= 0) continue;
    e.animTime += dt;
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

    const dx = (p.x + p.w / 2) - (e.x + e.w / 2);
    const dy = (p.y + p.h / 2) - (e.y + e.h / 2);
    const dist = Math.hypot(dx, dy);

    e.stateTimer -= dt;
    if (e.state === 'stagger') {
      e.vx *= 0.88;
      if (e.stateTimer <= 0) {
        e.state = 'idle';
        e.stateTimer = 0.35;
      }
    } else if (e.type === 'boss') {
      updateBossAI(S, e, dx, dy, dist, dt, events);
    } else if (e.type === 'archer') {
      e.facing = dx >= 0 ? 1 : -1;
      e.vx *= 0.82;
      if (e.state === 'windup') {
        e.parryable = true;
        if (e.stateTimer <= 0) {
          e.parryable = false;
          e.state = 'recover';
          e.stateTimer = 1.45;
          S.projectiles.push({
            kind: 'arrow',
            fromPlayer: false,
            x: e.x + e.w / 2 + e.facing * 18,
            y: e.y + 24,
            w: 22,
            h: 6,
            vx: e.facing * 450,
            vy: 0,
            dmg: 14,
            life: 2.0,
            pierce: false,
            hitIds: new Set(),
          });
        }
      } else if (e.stateTimer <= 0 && dist < 560 && Math.abs(dy) < 150) {
        e.state = 'windup';
        e.stateTimer = 0.6;
      }
    } else {
      // Palace Swordsman / Shield Sentinel
      const engageRange = e.type === 'sentinel' ? 92 : 76;
      if (e.state === 'windup') {
        e.vx *= 0.84;
        e.parryable = true;
        if (e.stateTimer <= 0) {
          e.state = 'attack';
          e.stateTimer = 0.24;
          e.hasHitPlayer = false;
          e.vx = e.facing * (e.type === 'sentinel' ? 320 : 260);
        }
      } else if (e.state === 'attack') {
        const atkBox = {
          x: e.facing > 0 ? e.x + e.w * 0.4 : e.x - 42,
          y: e.y + 4,
          w: 56,
          h: e.h - 6,
        };
        if (!e.hasHitPlayer && rectsOverlap(atkBox, p)) {
          e.hasHitPlayer = true;
          if (p.parryTimer > 0 && e.parryable) {
            triggerParrySuccess(S, e, events);
          } else {
            damagePlayer(S, e.type === 'sentinel' ? 20 : 14, e.facing, events);
          }
        }
        if (e.stateTimer <= 0) {
          e.parryable = false;
          e.state = 'recover';
          e.stateTimer = 0.75;
        }
      } else if (e.state === 'recover') {
        e.vx *= 0.85;
        if (e.stateTimer <= 0) {
          e.state = 'idle';
          e.stateTimer = 0.2;
        }
      } else {
        if (dist < 420 && Math.abs(dy) < 120) {
          e.facing = dx >= 0 ? 1 : -1;
          if (Math.abs(dx) < engageRange) {
            e.state = 'windup';
            e.stateTimer = e.type === 'sentinel' ? 0.56 : 0.46;
            e.parryable = true;
          } else {
            e.vx = e.facing * (e.type === 'sentinel' ? 125 : 155);
          }
        } else {
          // Calm patrol around anchor
          const offset = e.x - e.patrolCenter;
          if (offset > 70) e.facing = -1;
          else if (offset < -70) e.facing = 1;
          e.vx = e.facing * 55;
        }
      }
    }

    // Enemy physics & ground clamping
    e.vy = Math.min(MAX_FALL, e.vy + GRAVITY * dt);
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.onGround = false;
    for (const s of L.solids) {
      if (rectsOverlap(e, s)) {
        if (s.kind === 'floor' && e.vy >= 0) {
          e.y = s.y - e.h;
          e.vy = 0;
          e.onGround = true;
        } else if (s.kind !== 'floor') {
          if (e.vx > 0) e.x = s.x - e.w;
          else if (e.vx < 0) e.x = s.x + s.w;
          e.vx = 0;
        }
      }
    }
    if (e.vy >= 0) {
      for (const lg of L.ledges) {
        if (e.x + e.w > lg.x + 6 && e.x < lg.x + lg.w - 6) {
          if (e.y + e.h >= lg.y && e.y + e.h <= lg.y + 18) {
            e.y = lg.y - e.h;
            e.vy = 0;
            e.onGround = true;
          }
        }
      }
    }
    e.x = Math.max(58, Math.min(L.def.width - 58 - e.w, e.x));
  }

  // Update Projectiles (Arrows, Athra Waves, Boss Shockwaves)
  for (let i = S.projectiles.length - 1; i >= 0; i--) {
    const pr = S.projectiles[i];
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;
    let remove = pr.life <= 0;

    if (pr.fromPlayer) {
      for (const e of L.enemies) {
        if (e.hp <= 0 || pr.hitIds.has(e.id)) continue;
        if (rectsOverlap(pr, e)) {
          pr.hitIds.add(e.id);
          damageEnemy(S, e, pr.dmg, pr.vx >= 0 ? 1 : -1, events, pr.kind === 'athra_wave');
          if (!pr.pierce) { remove = true; break; }
        }
      }
    } else if (rectsOverlap(pr, p)) {
      if (p.parryTimer > 0 && pr.kind === 'arrow') {
        pr.fromPlayer = true;
        pr.vx = -pr.vx * 1.35;
        pr.dmg = 38;
        triggerParrySuccess(S, null, events);
      } else {
        damagePlayer(S, pr.dmg, pr.vx >= 0 ? 1 : -1, events);
        remove = true;
      }
    }
    if (remove) S.projectiles.splice(i, 1);
  }

  // Update Scarf ribbon physics
  if (p.scarf.length > 0) {
    p.scarf[0].x = p.x + p.w * 0.5 - p.facing * 4;
    p.scarf[0].y = p.y + 18;
    for (let i = 1; i < p.scarf.length; i++) {
      const prev = p.scarf[i - 1];
      const cur = p.scarf[i];
      const targetX = prev.x - p.facing * 7;
      const targetY = prev.y + 1.4 + Math.sin(S.elapsed * 10 + i * 0.8) * 1.8;
      cur.x += (targetX - cur.x) * 0.42;
      cur.y += (targetY - cur.y) * 0.42;
    }
  }

  // Update visual FX arrays
  for (let i = S.slashes.length - 1; i >= 0; i--) {
    S.slashes[i].life -= dt;
    if (S.slashes[i].life <= 0) S.slashes.splice(i, 1);
  }
  for (let i = S.afterimages.length - 1; i >= 0; i--) {
    S.afterimages[i].life -= dt;
    if (S.afterimages[i].life <= 0) S.afterimages.splice(i, 1);
  }
  for (let i = S.particles.length - 1; i >= 0; i--) {
    const pt = S.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += pt.grav * dt;
    pt.life -= dt;
    if (pt.life <= 0) S.particles.splice(i, 1);
  }
  for (let i = S.popups.length - 1; i >= 0; i--) {
    const pop = S.popups[i];
    pop.y -= 36 * dt;
    pop.life -= dt;
    if (pop.life <= 0) S.popups.splice(i, 1);
  }

  // Check stage portal completion (Stages 1 & 2)
  if (!L.def.isBoss && p.x + p.w / 2 >= L.def.goalX) {
    S.status = 'stage_clear';
    S.stageClearTimer = 1.65;
    S.score += 1000;
    spawnPopup(S, L.def.goalX, p.y - 40, 'STAGE CLEAR!', '#ffe580', true);
    events.push({ kind: 'stage_clear', stageIndex: S.stageIndex });
  }

  return events;
}

function updateBossAI(S, b, dx, dy, dist, dt, events) {
  const p = S.player;
  b.phase = b.hp < b.maxHp * 0.5 ? 2 : 1;
  const speedMul = b.phase === 2 ? 1.24 : 1;

  if (b.state === 'windup') {
    b.vx *= 0.82;
    b.parryable = b.attackKind === 'rush';
    if (b.stateTimer <= 0) {
      b.state = 'attack';
      b.hasHitPlayer = false;
      if (b.attackKind === 'rush') {
        b.stateTimer = 0.34;
        b.vx = b.facing * 520 * speedMul;
      } else {
        b.stateTimer = 0.35;
        b.vy = -560;
        b.vx = b.facing * 260;
      }
    }
  } else if (b.state === 'attack') {
    if (b.attackKind === 'rush') {
      const box = { x: b.x - 16, y: b.y + 8, w: b.w + 32, h: b.h - 10 };
      if (!b.hasHitPlayer && rectsOverlap(box, p)) {
        b.hasHitPlayer = true;
        if (p.parryTimer > 0 && b.parryable) {
          triggerParrySuccess(S, b, events);
          return;
        } else {
          damagePlayer(S, 22, b.facing, events);
        }
      }
      if (b.stateTimer <= 0) {
        b.parryable = false;
        b.state = 'recover';
        b.stateTimer = b.phase === 2 ? 0.62 : 0.88;
      }
    } else {
      // Leaping Sand Slam -> twin shockwaves on landing!
      if (b.onGround && b.stateTimer < 0.2) {
        S.shake = 14;
        events.push({ kind: 'boss_slam' });
        spawnParticles(S, b.x + b.w / 2, b.y + b.h, 24, '#f5b841', 340, 420, 0.55, 5.5);
        for (const dir of [-1, 1]) {
          S.projectiles.push({
            kind: 'shockwave',
            fromPlayer: false,
            x: b.x + b.w / 2 + dir * 24,
            y: b.y + b.h - 32,
            w: 30,
            h: 32,
            vx: dir * (360 * speedMul),
            vy: 0,
            dmg: 18,
            life: 1.5,
            pierce: false,
            hitIds: new Set(),
          });
        }
        b.state = 'recover';
        b.stateTimer = b.phase === 2 ? 0.8 : 1.05;
      }
    }
  } else if (b.state === 'recover') {
    b.vx *= 0.85;
    if (b.stateTimer <= 0) {
      b.state = 'idle';
      b.stateTimer = 0.25;
    }
  } else {
    b.facing = dx >= 0 ? 1 : -1;
    if (Math.abs(dx) < 340 && b.stateTimer <= 0) {
      b.attackKind = Math.random() < 0.62 ? 'rush' : 'slam';
      b.state = 'windup';
      b.stateTimer = b.attackKind === 'rush' ? 0.54 : 0.48;
      b.parryable = b.attackKind === 'rush';
    } else {
      b.vx = b.facing * 155 * speedMul;
    }
  }
}
