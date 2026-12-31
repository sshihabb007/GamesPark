// Ebenezer: Phantom London — Victorian Gothic Metroidvania Engine

export const FIXED_DT = 1 / 60;
const GRAVITY = 1520;
const FLOOR_Y = 468;

export const CHAPTERS = [
  {
    id: 1,
    name: 'LAMPLIT COBBLESTONES',
    interior: false,
    width: 2480,
    skyTop: '#0d1328',
    skyMid: '#1f2b4d',
    skyLow: '#2b2038',
    platforms: [
      { x: 0, y: FLOOR_Y, w: 2480, h: 140, solid: true },
      { x: 320, y: 366, w: 230, h: 22 },
      { x: 650, y: 292, w: 240, h: 22 },
      { x: 1030, y: 358, w: 250, h: 22 },
      { x: 1440, y: 292, w: 260, h: 22 },
      { x: 1840, y: 358, w: 250, h: 22 },
    ],
    barriers: [
      { x: 930, y: 268, w: 28, h: 200 },
      { x: 1750, y: 268, w: 28, h: 200 },
    ],
    lanterns: [
      { x: 760, y: 292 },
      { x: 1580, y: 292 },
    ],
    enemies: [
      { x: 460, y: FLOOR_Y, kind: 'wraith' },
      { x: 760, y: FLOOR_Y, kind: 'guard' },
      { x: 1160, y: 358, kind: 'wraith' },
      { x: 1360, y: FLOOR_Y, kind: 'guard' },
      { x: 1620, y: FLOOR_Y, kind: 'specter' },
      { x: 1960, y: 358, kind: 'wraith' },
      { x: 2150, y: FLOOR_Y, kind: 'guard' },
    ],
    orbs: [
      [370, 326], [420, 326], [470, 326],
      [700, 250], [820, 250], [1090, 318], [1150, 318],
      [1490, 250], [1540, 250], [1900, 318], [1960, 318], [2020, 318],
    ],
  },
  {
    id: 2,
    name: 'MANSION OF GREED',
    interior: true,
    width: 2680,
    skyTop: '#160d18',
    skyMid: '#241422',
    skyLow: '#2b161b',
    platforms: [
      { x: 0, y: FLOOR_Y, w: 2680, h: 140, solid: true },
      { x: 260, y: 362, w: 240, h: 22 },
      { x: 590, y: 274, w: 250, h: 22 },
      { x: 960, y: 360, w: 260, h: 22 },
      { x: 1350, y: 274, w: 260, h: 22 },
      { x: 1740, y: 360, w: 260, h: 22 },
      { x: 2120, y: 278, w: 230, h: 22 },
    ],
    barriers: [
      { x: 880, y: 258, w: 28, h: 210 },
      { x: 1680, y: 258, w: 28, h: 210 },
      { x: 2070, y: 258, w: 28, h: 210 },
    ],
    lanterns: [
      { x: 710, y: 274 },
      { x: 1480, y: 274 },
      { x: 2220, y: 278 },
    ],
    enemies: [
      { x: 430, y: FLOOR_Y, kind: 'guard' },
      { x: 690, y: 274, kind: 'wraith' },
      { x: 1090, y: FLOOR_Y, kind: 'specter' },
      { x: 1240, y: 360, kind: 'wraith' },
      { x: 1490, y: FLOOR_Y, kind: 'guard' },
      { x: 1860, y: 360, kind: 'specter' },
      { x: 2260, y: FLOOR_Y, kind: 'guard' },
      { x: 2420, y: FLOOR_Y, kind: 'specter' },
    ],
    orbs: [
      [310, 322], [360, 322], [640, 232], [760, 232],
      [1010, 320], [1070, 320], [1400, 232], [1540, 232],
      [1800, 320], [1860, 320], [2160, 236], [2280, 236],
    ],
  },
  {
    id: 3,
    name: 'BIG BEN SANCTUM',
    interior: false,
    width: 2860,
    skyTop: '#081024',
    skyMid: '#182748',
    skyLow: '#231730',
    platforms: [
      { x: 0, y: FLOOR_Y, w: 2860, h: 140, solid: true },
      { x: 260, y: 362, w: 240, h: 22 },
      { x: 600, y: 272, w: 240, h: 22 },
      { x: 960, y: 362, w: 260, h: 22 },
      { x: 1340, y: 266, w: 260, h: 22 },
      { x: 1740, y: 362, w: 260, h: 22 },
      { x: 2140, y: 274, w: 260, h: 22 },
    ],
    barriers: [
      { x: 900, y: 258, w: 28, h: 210 },
      { x: 1660, y: 258, w: 28, h: 210 },
      { x: 2450, y: 258, w: 28, h: 210 },
    ],
    lanterns: [
      { x: 720, y: 272 },
      { x: 1470, y: 266 },
      { x: 2260, y: 274 },
    ],
    enemies: [
      { x: 430, y: FLOOR_Y, kind: 'wraith' },
      { x: 700, y: FLOOR_Y, kind: 'guard' },
      { x: 1080, y: 362, kind: 'specter' },
      { x: 1260, y: FLOOR_Y, kind: 'guard' },
      { x: 1470, y: FLOOR_Y, kind: 'specter' },
      { x: 1850, y: 362, kind: 'wraith' },
      { x: 2040, y: FLOOR_Y, kind: 'guard' },
      { x: 2320, y: FLOOR_Y, kind: 'specter' },
      { x: 2580, y: FLOOR_Y, kind: 'baron' },
    ],
    orbs: [
      [310, 322], [370, 322], [650, 232], [780, 232],
      [1020, 322], [1080, 322], [1390, 224], [1540, 224],
      [1800, 322], [1860, 322], [2190, 232], [2330, 232],
    ],
  },
];

function makeEnemy(def, id) {
  const cfg =
    def.kind === 'baron'
      ? { w: 50, h: 78, hp: 160, spd: 86, dmg: 22, score: 600, armored: false, ranged: true }
      : def.kind === 'specter'
      ? { w: 38, h: 64, hp: 72, spd: 95, dmg: 16, score: 260, armored: false, ranged: true }
      : def.kind === 'guard'
      ? { w: 40, h: 66, hp: 82, spd: 74, dmg: 16, score: 240, armored: true, ranged: false }
      : { w: 34, h: 56, hp: 50, spd: 112, dmg: 12, score: 170, armored: false, ranged: false };
  return {
    id,
    kind: def.kind,
    x: def.x,
    y: def.y,
    baseY: def.y,
    vx: 0,
    facing: -1,
    w: cfg.w,
    h: cfg.h,
    hp: cfg.hp,
    maxHp: cfg.hp,
    spd: cfg.spd,
    dmg: cfg.dmg,
    score: cfg.score,
    armored: cfg.armored,
    ranged: cfg.ranged,
    patrolMin: def.x - 140,
    patrolMax: def.x + 140,
    cd: 0.6,
    hurt: 0,
    anim: id * 0.9,
    dead: false,
  };
}

export function createGameState(chapterIndex = 0) {
  const state = {
    chapterIndex,
    chapter: CHAPTERS[chapterIndex] || CHAPTERS[0],
    status: 'playing',
    elapsed: 0,
    score: 0,
    kills: 0,
    cameraX: 0,
    shake: 0,
    clearTimer: 0,
    checkpoint: { x: 110, y: FLOOR_Y },
    player: null,
    ally: null,
    lanterns: [],
    enemies: [],
    orbs: [],
    projectiles: [],
    particles: [],
    floatTexts: [],
    snowflakes: [],
    prevInput: { jump: false, cane: false, ghost: false, phase: false, down: false },
  };
  for (let i = 0; i < 95; i++) {
    state.snowflakes.push({
      x: Math.random() * 1400,
      y: Math.random() * 680,
      r: 1.4 + Math.random() * 2.8,
      spdY: 28 + Math.random() * 44,
      drift: (Math.random() - 0.5) * 26,
      phase: Math.random() * Math.PI * 2,
    });
  }
  loadChapter(state, chapterIndex, false);
  return state;
}

export function loadChapter(state, chapterIndex, preserve = true) {
  const ch = CHAPTERS[chapterIndex] || CHAPTERS[0];
  state.chapterIndex = chapterIndex;
  state.chapter = ch;
  state.status = 'playing';
  state.cameraX = 0;
  state.clearTimer = 0;
  state.checkpoint = { x: 110, y: FLOOR_Y };
  const keepHp = preserve && state.player ? Math.min(100, state.player.hp + 35) : 100;
  state.player = {
    x: 110,
    y: FLOOR_Y,
    vx: 0,
    vy: 0,
    w: 28,
    h: 58,
    facing: 1,
    hp: keepHp,
    maxHp: 100,
    spirit: 100,
    maxSpirit: 100,
    grounded: true,
    onOneWay: false,
    dropTimer: 0,
    coyote: 0,
    invuln: 0,
    caneTimer: 0,
    caneCd: 0,
    caneStep: 0,
    caneHitIds: new Set(),
    phaseTimer: 0,
    phaseCd: 0,
    runCycle: 0,
    scarfTrail: [],
  };
  state.ally = {
    x: 72,
    y: FLOOR_Y - 56,
    lungeTimer: 0,
    lungeDir: 1,
    cd: 0,
  };
  state.lanterns = ch.lanterns.map((l, i) => ({ id: i + 1, x: l.x, y: l.y, lit: false }));
  state.enemies = ch.enemies.map((e, i) => makeEnemy(e, i + 1));
  state.orbs = ch.orbs.map((o, i) => ({ id: i + 1, x: o[0], y: o[1], violet: i % 2 === 0, bob: i * 0.7, collected: false }));
  state.projectiles = [];
  state.particles = [];
  state.floatTexts = [];
}

function addFloat(state, x, y, text, color) {
  state.floatTexts.push({ x, y, vy: -46, text, color, life: 0.9, maxLife: 0.9 });
}

function burst(state, x, y, color, n, spd = 160) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.35 + Math.random() * 0.75) * spd;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 35,
      size: 2.5 + Math.random() * 3.5,
      color,
      life: 0.3 + Math.random() * 0.35,
      maxLife: 0.65,
    });
  }
}

function hurtEnemy(state, e, dmg, knockX, fromGhost, events) {
  if (e.dead) return;
  let actual = dmg;
  if (e.armored && !fromGhost) {
    actual = Math.round(dmg * 0.45);
    addFloat(state, e.x, e.y - e.h - 20, 'GUARDED — USE ALLY!', '#67e8f9');
  } else if (e.armored && fromGhost) {
    e.armored = false;
    addFloat(state, e.x, e.y - e.h - 22, 'CURSE BROKEN!', '#38e8ff');
  }
  e.hp -= actual;
  e.hurt = 0.18;
  e.x += knockX * 0.08;
  state.shake = Math.max(state.shake, fromGhost ? 6 : 3.5);
  burst(state, e.x, e.y - e.h * 0.5, fromGhost ? '#38e8ff' : '#fde047', fromGhost ? 12 : 7, 190);
  addFloat(state, e.x, e.y - e.h - 6, `-${actual}`, fromGhost ? '#67e8f9' : '#fef08a');
  events.push({ type: 'hit' });

  if (e.hp <= 0) {
    e.dead = true;
    state.kills += 1;
    state.score += e.score;
    state.player.spirit = Math.min(state.player.maxSpirit, state.player.spirit + 22);
    addFloat(state, e.x, e.y - e.h - 26, `+${e.score}`, '#eab64d');
    burst(state, e.x, e.y - e.h * 0.5, '#c084fc', 16, 220);
  }
}

export function stepSimulation(state, input, dt = FIXED_DT) {
  const events = [];
  state.elapsed += dt;

  // Snowflakes
  for (const s of state.snowflakes) {
    s.y += s.spdY * dt;
    s.x += (s.drift + Math.sin(state.elapsed * 1.4 + s.phase) * 14) * dt;
    if (s.y > 680) { s.y = -10; s.x = Math.random() * 1400; }
    if (s.x < -20) s.x += 1440;
    if (s.x > 1420) s.x -= 1440;
  }

  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 24);

  if (state.status === 'stage_clear') {
    state.clearTimer -= dt;
    if (state.clearTimer <= 0) {
      if (state.chapterIndex + 1 < CHAPTERS.length) {
        loadChapter(state, state.chapterIndex + 1, true);
        events.push({ type: 'chapter_enter', stage: state.chapterIndex + 1 });
      } else {
        state.status = 'victory';
        events.push({ type: 'victory' });
      }
    }
    return events;
  }

  if (state.status !== 'playing') return events;

  const p = state.player;
  const ally = state.ally;
  const jumpPressed = !!input.jump && !state.prevInput.jump;
  const canePressed = !!input.cane && !state.prevInput.cane;
  const ghostPressed = !!input.ghost && !state.prevInput.ghost;
  const phasePressed = !!input.phase && !state.prevInput.phase;
  const downHeld = !!input.down;
  const downPressed = downHeld && !state.prevInput.down;
  state.prevInput = {
    jump: !!input.jump,
    cane: !!input.cane,
    ghost: !!input.ghost,
    phase: !!input.phase,
    down: downHeld,
  };

  if (p.invuln > 0) p.invuln -= dt;
  if (p.caneTimer > 0) p.caneTimer -= dt;
  if (p.caneCd > 0) p.caneCd -= dt;
  if (p.phaseTimer > 0) p.phaseTimer -= dt;
  if (p.phaseCd > 0) p.phaseCd -= dt;
  if (p.dropTimer > 0) p.dropTimer = Math.max(0, p.dropTimer - dt);
  if (ally.lungeTimer > 0) ally.lungeTimer -= dt;
  if (ally.cd > 0) ally.cd -= dt;

  p.spirit = Math.min(p.maxSpirit, p.spirit + 11 * dt);

  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (dir !== 0 && p.phaseTimer <= 0) p.facing = dir;

  let droppedFromLedge = false;
  if (downPressed && p.grounded && p.onOneWay && p.phaseTimer <= 0) {
    p.dropTimer = 0.22;
    p.grounded = false;
    p.onOneWay = false;
    p.coyote = 0;
    p.y += 4;
    p.vy = Math.max(p.vy, 180);
    droppedFromLedge = true;
    burst(state, p.x, p.y - 6, '#38e8ff', 6, 95);
  }

  // Spectral Phase-Dash (passes cleanly through spectral barrier gates!)
  if ((phasePressed || (downPressed && !droppedFromLedge && p.grounded)) && p.phaseCd <= 0 && p.spirit >= 18) {
    p.spirit -= 18;
    p.phaseTimer = 0.28;
    p.phaseCd = 0.55;
    p.invuln = Math.max(p.invuln, 0.34);
    p.vx = p.facing * 590;
    p.vy = 0;
    burst(state, p.x, p.y - 30, '#38e8ff', 14, 180);
    events.push({ type: 'phase' });
  }

  // Horizontal Velocity
  if (p.phaseTimer > 0) {
    p.vx = p.facing * 590;
    p.vy = 0;
    if (Math.random() < 0.7) {
      burst(state, p.x, p.y - 30, '#67e8f9', 1, 55);
    }
  } else {
    const targetVx = dir * 265;
    const accel = p.grounded ? 1900 : 1200;
    if (p.vx < targetVx) p.vx = Math.min(targetVx, p.vx + accel * dt);
    else if (p.vx > targetVx) p.vx = Math.max(targetVx, p.vx - accel * dt);

    if (p.grounded) p.coyote = 0.12;
    else p.coyote = Math.max(0, p.coyote - dt);

    if (jumpPressed && p.coyote > 0) {
      p.vy = -610;
      p.grounded = false;
      p.onOneWay = false;
      p.coyote = 0;
      events.push({ type: 'jump' });
    }
    const fallGravity = !p.grounded && downHeld ? GRAVITY * 2.15 : GRAVITY;
    const maxFallSpeed = !p.grounded && downHeld ? 980 : 860;
    p.vy = Math.min(maxFallSpeed, p.vy + fallGravity * dt);
    if (!p.grounded && downHeld && p.vy > 280 && Math.random() < 0.35) {
      burst(state, p.x, p.y - 24, '#67e8f9', 1, 45);
    }
  }

  const prevX = p.x;
  const prevY = p.y;
  p.x = Math.max(28, Math.min(state.chapter.width - 28, p.x + p.vx * dt));
  p.y += p.vy * dt;

  // Spectral Barrier collision (blocks walking UNLESS phase-dashing!)
  if (p.phaseTimer <= 0) {
    for (const b of state.chapter.barriers) {
      const overlapsY = p.y > b.y && p.y - p.h < b.y + b.h;
      const overlapsX = p.x + p.w * 0.5 > b.x && p.x - p.w * 0.5 < b.x + b.w;
      if (overlapsX && overlapsY) {
        if (prevX < b.x) p.x = b.x - p.w * 0.5;
        else p.x = b.x + b.w + p.w * 0.5;
        p.vx = 0;
      }
    }
  }

  // Platforms
  p.grounded = false;
  p.onOneWay = false;
  for (const plat of state.chapter.platforms) {
    if (p.x + p.w * 0.4 > plat.x && p.x - p.w * 0.4 < plat.x + plat.w) {
      if (plat.solid) {
        if (p.y >= plat.y) {
          p.y = plat.y;
          p.vy = 0;
          p.grounded = true;
          p.onOneWay = false;
        }
      } else if (p.dropTimer <= 0 && p.vy >= 0 && prevY <= plat.y + 8 && p.y >= plat.y) {
        p.y = plat.y;
        p.vy = 0;
        p.grounded = true;
        p.onOneWay = true;
      }
    }
  }

  if (Math.abs(p.vx) > 20 && p.grounded) p.runCycle += dt * 10;

  // Scarf Trail
  p.scarfTrail.unshift({ x: p.x - p.facing * 5, y: p.y - 38 });
  if (p.scarfTrail.length > 9) p.scarfTrail.pop();
  for (let i = 1; i < p.scarfTrail.length; i++) {
    p.scarfTrail[i].x -= p.facing * 42 * dt;
    p.scarfTrail[i].y += Math.sin(state.elapsed * 8 + i) * 18 * dt;
  }

  // Cane Slash
  if (canePressed && p.caneCd <= 0) {
    p.caneStep = (p.caneStep % 2) + 1;
    p.caneTimer = 0.2;
    p.caneCd = 0.26;
    p.caneHitIds.clear();
    events.push({ type: 'cane', step: p.caneStep });
  }

  if (p.caneTimer > 0) {
    const reach = 68;
    const hx = p.facing > 0 ? p.x : p.x - reach;
    for (const e of state.enemies) {
      if (e.dead || p.caneHitIds.has(e.id)) continue;
      if (e.x + e.w * 0.5 > hx && e.x - e.w * 0.5 < hx + reach && Math.abs(e.y - p.y) < 62) {
        p.caneHitIds.add(e.id);
        p.spirit = Math.min(p.maxSpirit, p.spirit + 10);
        hurtEnemy(state, e, 28, p.facing * 180, false, events);
      }
    }
  }

  // Summon Spectral Ghost Ally Spirit-Blast
  if (ghostPressed && ally.cd <= 0 && p.spirit >= 20) {
    p.spirit -= 20;
    ally.cd = 0.42;
    ally.lungeTimer = 0.28;
    ally.lungeDir = p.facing;
    state.projectiles.push({
      friendly: true,
      x: p.x + p.facing * 26,
      y: p.y - 38,
      vx: p.facing * 620,
      vy: 0,
      r: 13,
      dmg: 44,
      life: 0.75,
    });
    burst(state, p.x + p.facing * 24, p.y - 38, '#38e8ff', 10, 170);
    events.push({ type: 'ghost' });
  }

  // Ally Orbit Follow
  const targetAx = ally.lungeTimer > 0 ? p.x + ally.lungeDir * 58 : p.x - p.facing * 38;
  const targetAy = p.y - 54 + Math.sin(state.elapsed * 3.8) * 9;
  ally.x += (targetAx - ally.x) * Math.min(1, dt * 8);
  ally.y += (targetAy - ally.y) * Math.min(1, dt * 8);

  // Lantern Checkpoints
  for (const l of state.lanterns) {
    if (!l.lit && Math.abs(p.x - l.x) < 42 && Math.abs(p.y - l.y) < 55) {
      l.lit = true;
      state.checkpoint = { x: l.x, y: l.y };
      p.hp = Math.min(p.maxHp, p.hp + 35);
      p.spirit = p.maxSpirit;
      state.score += 200;
      burst(state, l.x, l.y - 42, '#fde68a', 14, 150);
      burst(state, l.x, l.y - 42, '#38e8ff', 10, 130);
      addFloat(state, l.x, l.y - 68, 'CHECKPOINT LIT +35 HP', '#67e8f9');
      events.push({ type: 'lantern' });
    }
  }

  // Spirit Orbs
  for (const o of state.orbs) {
    if (o.collected) continue;
    o.bob += dt * 4;
    if (Math.abs(o.x - p.x) < 28 && Math.abs(o.y - (p.y - 30)) < 36) {
      o.collected = true;
      state.score += 65;
      p.spirit = Math.min(p.maxSpirit, p.spirit + 16);
      addFloat(state, o.x, o.y - 12, '+65', o.violet ? '#e879f9' : '#67e8f9');
      events.push({ type: 'orb' });
    }
  }

  // Projectiles
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const pr = state.projectiles[i];
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;
    let done = pr.life <= 0;

    if (!done && pr.friendly) {
      for (const e of state.enemies) {
        if (e.dead) continue;
        if (Math.abs(pr.x - e.x) < e.w * 0.65 && pr.y > e.y - e.h && pr.y < e.y) {
          hurtEnemy(state, e, pr.dmg, Math.sign(pr.vx) * 220, true, events);
          done = true;
          break;
        }
      }
    } else if (!done && !pr.friendly && p.invuln <= 0) {
      if (Math.abs(pr.x - p.x) < 22 && pr.y > p.y - p.h && pr.y < p.y) {
        damagePlayer(state, pr.dmg, Math.sign(pr.vx), events);
        done = true;
      }
    }
    if (done) state.projectiles.splice(i, 1);
  }

  // Enemies
  for (const e of state.enemies) {
    if (e.dead) continue;
    e.anim += dt * 4.5;
    if (e.hurt > 0) e.hurt -= dt;
    if (e.cd > 0) e.cd -= dt;

    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 420 && Math.abs(dy) < 160) {
      e.facing = dx >= 0 ? 1 : -1;
      if (e.ranged && dist > 150 && dist < 390 && e.cd <= 0) {
        e.cd = e.kind === 'baron' ? 1.45 : 2.1;
        state.projectiles.push({
          friendly: false,
          x: e.x + e.facing * 20,
          y: e.y - e.h * 0.55,
          vx: e.facing * 310,
          vy: 0,
          r: 8,
          dmg: 14,
          life: 1.5,
        });
      } else if (Math.abs(dx) > 36) {
        e.x += e.facing * e.spd * dt;
      }
    } else {
      e.x += e.facing * e.spd * 0.45 * dt;
      if (e.x < e.patrolMin) e.facing = 1;
      if (e.x > e.patrolMax) e.facing = -1;
    }

    if (e.kind === 'wraith' || e.kind === 'specter') {
      e.y = e.baseY - 12 + Math.sin(e.anim) * 10;
    }

    // Contact attack
    if (p.invuln <= 0 && Math.abs(p.x - e.x) < (p.w + e.w) * 0.42 && Math.abs(p.y - e.y) < 46) {
      damagePlayer(state, e.dmg, Math.sign(p.x - e.x) || 1, events);
    }
  }

  // Particles & Float texts
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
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

  // Chapter Exit Archway
  if (p.x >= state.chapter.width - 130 && state.status === 'playing') {
    state.status = 'stage_clear';
    state.clearTimer = 1.6;
    state.score += 600;
    addFloat(state, p.x, p.y - 82, 'CHAPTER CLEARED +600', '#eab64d');
    events.push({ type: 'stage_clear', stage: state.chapterIndex + 1 });
  }

  const targetCam = Math.max(0, Math.min(state.chapter.width - 960, p.x - 330));
  state.cameraX += (targetCam - state.cameraX) * Math.min(1, dt * 7);

  return events;
}

function damagePlayer(state, dmg, pushDir, events) {
  const p = state.player;
  p.hp = Math.max(0, p.hp - dmg);
  p.invuln = 0.9;
  p.vx = pushDir * 240;
  p.vy = -250;
  state.shake = 8;
  burst(state, p.x, p.y - 32, '#ef4444', 10, 180);
  addFloat(state, p.x, p.y - 68, `-${dmg}`, '#fca5a5');
  events.push({ type: 'hurt' });

  if (p.hp <= 0) {
    // Respawn once at lit lantern checkpoint if available, else gameover
    const litCount = state.lanterns.filter((l) => l.lit).length;
    if (litCount > 0 && state.checkpoint.x > 120) {
      p.hp = 65;
      p.spirit = 100;
      p.x = state.checkpoint.x;
      p.y = state.checkpoint.y;
      p.vx = 0;
      p.vy = 0;
      state.checkpoint = { x: 110, y: FLOOR_Y }; // consume checkpoint rescue
      addFloat(state, p.x, p.y - 72, 'LANTERN REVIVE!', '#fde68a');
    } else {
      state.status = 'gameover';
      events.push({ type: 'gameover' });
    }
  }
}
