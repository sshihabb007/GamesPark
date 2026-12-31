// Ninja Arashi: Shadow Blade — Silhouette Shinobi Physics, Wall-Jump, Shuriken & Lightning Dash-Slash

export const FIXED_DT = 1 / 60;
const GRAVITY = 1620;
const DEATH_Y = 585;

export const REALMS = [
  {
    id: 1,
    name: 'CRIMSON PAGODA',
    theme: 'crimson',
    width: 2560,
    skyTop: '#240712',
    skyMid: '#881337',
    skyLow: '#ea580c',
    moonColor: '#ffe4e6',
    moonGlow: 'rgba(253, 186, 116, 0.45)',
    solids: [
      { x: 0, y: 446, w: 540, h: 150 },
      { x: 640, y: 416, w: 320, h: 180 },
      { x: 960, y: 270, w: 72, h: 326 }, // Wall-jump cliff shaft!
      { x: 1120, y: 360, w: 360, h: 236 },
      { x: 1580, y: 438, w: 390, h: 160 },
      { x: 2070, y: 392, w: 490, h: 204 },
    ],
    bridges: [
      { x: 540, y: 446, w: 100 },
      { x: 1480, y: 438, w: 100 },
      { x: 1970, y: 438, w: 100 },
    ],
    spikes: [
      { x: 350, y: 446, w: 48 },
      { x: 1290, y: 360, w: 52 },
      { x: 1760, y: 438, w: 56 },
    ],
    sawblades: [
      { x: 760, y: 416, minX: 685, maxX: 910, r: 22, speed: 125 },
      { x: 2200, y: 392, minX: 2110, maxX: 2310, r: 22, speed: 145 },
    ],
    arrowTraps: [
      { x: 1458, y: 328, dir: -1, interval: 2.3, phase: 0.4 },
    ],
    crates: [
      { x: 470, y: 410 },
      { x: 1200, y: 324 },
      { x: 1865, y: 402 },
    ],
    shrines: [
      { x: 1155, y: 360 },
      { x: 1915, y: 438 },
    ],
    enemies: [
      { x: 790, y: 416, kind: 'ronin' },
      { x: 1390, y: 360, kind: 'archer' },
      { x: 1690, y: 438, kind: 'ronin' },
      { x: 2260, y: 392, kind: 'ronin' },
    ],
    scrolls: [
      [590, 370],
      [1000, 220],
      [2015, 340],
    ],
  },
  {
    id: 2,
    name: 'JADE BAMBOO MIST',
    theme: 'bamboo',
    width: 2760,
    skyTop: '#233a30',
    skyMid: '#4f7a62',
    skyLow: '#9ac2a2',
    moonColor: '#fce7f3',
    moonGlow: 'rgba(244, 114, 182, 0.3)',
    solids: [
      { x: 0, y: 446, w: 460, h: 150 },
      { x: 560, y: 384, w: 320, h: 212 },
      { x: 960, y: 245, w: 68, h: 350 },
      { x: 1125, y: 396, w: 360, h: 200 },
      { x: 1590, y: 322, w: 320, h: 274 },
      { x: 2010, y: 426, w: 340, h: 170 },
      { x: 2430, y: 386, w: 330, h: 210 },
    ],
    bridges: [
      { x: 460, y: 446, w: 100 },
      { x: 1910, y: 426, w: 100 },
    ],
    spikes: [
      { x: 290, y: 446, w: 54 },
      { x: 700, y: 384, w: 54 },
      { x: 1320, y: 396, w: 56 },
      { x: 2160, y: 426, w: 56 },
    ],
    sawblades: [
      { x: 1210, y: 396, minX: 1150, maxX: 1450, r: 24, speed: 155 },
      { x: 1740, y: 322, minX: 1620, maxX: 1875, r: 24, speed: 165 },
    ],
    arrowTraps: [
      { x: 860, y: 350, dir: -1, interval: 2.0, phase: 0.2 },
      { x: 2330, y: 394, dir: -1, interval: 2.1, phase: 1.0 },
    ],
    crates: [
      { x: 405, y: 410 },
      { x: 1420, y: 360 },
      { x: 2060, y: 390 },
    ],
    shrines: [
      { x: 1160, y: 396 },
      { x: 2050, y: 426 },
    ],
    enemies: [
      { x: 640, y: 384, kind: 'ronin' },
      { x: 1270, y: 396, kind: 'archer' },
      { x: 1720, y: 322, kind: 'ronin' },
      { x: 2260, y: 426, kind: 'archer' },
      { x: 2540, y: 386, kind: 'ronin' },
    ],
    scrolls: [
      [510, 355],
      [994, 195],
      [1960, 290],
    ],
  },
  {
    id: 3,
    name: 'INDIGO ECLIPSE CASTLE',
    theme: 'indigo',
    width: 2940,
    skyTop: '#0b0e26',
    skyMid: '#2e1a4a',
    skyLow: '#9f1239',
    moonColor: '#fecdd3',
    moonGlow: 'rgba(244, 63, 94, 0.5)',
    solids: [
      { x: 0, y: 446, w: 430, h: 150 },
      { x: 520, y: 376, w: 300, h: 220 },
      { x: 910, y: 230, w: 68, h: 366 },
      { x: 1080, y: 356, w: 330, h: 240 },
      { x: 1510, y: 428, w: 340, h: 168 },
      { x: 1930, y: 260, w: 68, h: 336 },
      { x: 2100, y: 368, w: 360, h: 228 },
      { x: 2540, y: 396, w: 400, h: 200 },
    ],
    bridges: [
      { x: 430, y: 446, w: 90 },
      { x: 1410, y: 428, w: 100 },
      { x: 2460, y: 396, w: 80 },
    ],
    spikes: [
      { x: 260, y: 446, w: 56 },
      { x: 640, y: 376, w: 56 },
      { x: 1210, y: 356, w: 56 },
      { x: 1660, y: 428, w: 58 },
      { x: 2250, y: 368, w: 58 },
    ],
    sawblades: [
      { x: 710, y: 376, minX: 540, maxX: 790, r: 24, speed: 168 },
      { x: 1680, y: 428, minX: 1530, maxX: 1825, r: 24, speed: 175 },
      { x: 2290, y: 368, minX: 2125, maxX: 2425, r: 24, speed: 180 },
    ],
    arrowTraps: [
      { x: 1388, y: 322, dir: -1, interval: 1.85, phase: 0.2 },
      { x: 2438, y: 332, dir: -1, interval: 1.8, phase: 0.9 },
    ],
    crates: [
      { x: 375, y: 410 },
      { x: 1130, y: 320 },
      { x: 1785, y: 392 },
      { x: 2580, y: 360 },
    ],
    shrines: [
      { x: 1115, y: 356 },
      { x: 2140, y: 368 },
    ],
    enemies: [
      { x: 600, y: 376, kind: 'ronin' },
      { x: 1290, y: 356, kind: 'archer' },
      { x: 1600, y: 428, kind: 'ronin' },
      { x: 1760, y: 428, kind: 'archer' },
      { x: 2350, y: 368, kind: 'ronin' },
      { x: 2680, y: 396, kind: 'ronin' },
    ],
    scrolls: [
      [944, 180],
      [1964, 210],
      [2500, 310],
    ],
  },
];

export function createGameState(realmIndex = 0) {
  const state = {
    realmIndex,
    realm: REALMS[realmIndex] || REALMS[0],
    status: 'playing',
    elapsed: 0,
    score: 0,
    lives: 3,
    totalScrolls: 0,
    kills: 0,
    cameraX: 0,
    shake: 0,
    clearTimer: 0,
    checkpoint: { x: 96, y: 446 },
    player: null,
    sawblades: [],
    arrowTraps: [],
    crates: [],
    shrines: [],
    enemies: [],
    scrolls: [],
    projectiles: [],
    particles: [],
    afterimages: [],
    petals: [],
    floatTexts: [],
    prevInput: { jump: false, shuriken: false, dash: false },
  };
  for (let i = 0; i < 42; i++) {
    state.petals.push({
      x: Math.random() * 1400,
      y: Math.random() * 680,
      r: 2.5 + Math.random() * 3,
      vx: -34 - Math.random() * 40,
      vy: 18 + Math.random() * 24,
      rot: Math.random() * Math.PI * 2,
    });
  }
  loadRealm(state, realmIndex, false);
  return state;
}

export function loadRealm(state, realmIndex, preserve = true) {
  const rm = REALMS[realmIndex] || REALMS[0];
  state.realmIndex = realmIndex;
  state.realm = rm;
  state.status = 'playing';
  state.cameraX = 0;
  state.clearTimer = 0;
  state.checkpoint = { x: 96, y: 446 };
  if (!preserve) {
    state.lives = 3;
    state.totalScrolls = 0;
  }
  state.player = {
    x: 96,
    y: 446,
    vx: 0,
    vy: 0,
    w: 24,
    h: 50,
    facing: 1,
    grounded: true,
    jumpsLeft: 2,
    wallDir: 0,
    dashTimer: 0,
    dashCd: 0,
    shurikenCd: 0,
    invuln: 0,
    runCycle: 0,
    scarf: [],
  };
  state.sawblades = rm.sawblades.map((s) => ({ ...s, dir: 1, angle: 0 }));
  state.arrowTraps = rm.arrowTraps.map((t) => ({ ...t, timer: t.interval - t.phase }));
  state.crates = rm.crates.map((c, i) => ({ id: i + 1, x: c.x, y: c.y, w: 36, h: 36, broken: false }));
  state.shrines = rm.shrines.map((s, i) => ({ id: i + 1, x: s.x, y: s.y, lit: false }));
  state.enemies = rm.enemies.map((e, i) => ({
    id: i + 1,
    kind: e.kind,
    x: e.x,
    y: e.y,
    minX: e.x - 95,
    maxX: e.x + 95,
    facing: -1,
    hp: e.kind === 'ronin' ? 2 : 1,
    cd: 1.1,
    anim: i * 1.1,
    dead: false,
  }));
  state.scrolls = rm.scrolls.map((s, i) => ({ id: i + 1, x: s[0], y: s[1], bob: i * 0.8, collected: false }));
  state.projectiles = [];
  state.particles = [];
  state.afterimages = [];
  state.floatTexts = [];
}

function addFloat(state, x, y, text, color) {
  state.floatTexts.push({ x, y, vy: -48, text, color, life: 0.85, maxLife: 0.85 });
}

function burst(state, x, y, color, n, spd = 190) {
  const pScale = typeof window !== 'undefined' ? (window.GamesParkGraphics?.getProfile?.()?.particleScale ?? 1) : 1;
  const maxParticles = Math.max(24, Math.round(160 * pScale));
  const count = Math.max(1, Math.round(n * pScale));
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random() * 0.85) * spd;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 45,
      size: 2.2 + Math.random() * 3.2,
      color,
      life: 0.25 + Math.random() * 0.35,
      maxLife: 0.6,
    });
  }
  if (state.particles.length > maxParticles) {
    state.particles.splice(0, state.particles.length - maxParticles);
  }
}

function killShinobi(state, events) {
  const p = state.player;
  if (p.invuln > 0) return;
  state.lives -= 1;
  state.shake = 10;
  burst(state, p.x, p.y - 25, '#e11d48', 18, 230);
  burst(state, p.x, p.y - 25, '#090507', 12, 180);
  events.push({ type: 'die' });

  if (state.lives <= 0) {
    state.status = 'gameover';
    events.push({ type: 'gameover' });
  } else {
    p.x = state.checkpoint.x;
    p.y = state.checkpoint.y;
    p.vx = 0;
    p.vy = 0;
    p.dashTimer = 0;
    p.invuln = 1.4;
    p.scarf = [];
    addFloat(state, p.x, p.y - 68, 'SHADOW REVIVE', '#22d3ee');
  }
}

export function stepSimulation(state, input, dt = FIXED_DT) {
  const events = [];
  state.elapsed += dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);

  // Drifting Sakura Petals / Bamboo Leaves
  for (const pt of state.petals) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.rot += dt * 2.4;
    if (pt.x < -30 || pt.y > 680) {
      pt.x = 1420 + Math.random() * 120;
      pt.y = Math.random() * 480;
    }
  }

  if (state.status === 'stage_clear') {
    state.clearTimer -= dt;
    if (state.clearTimer <= 0) {
      if (state.realmIndex + 1 < REALMS.length) {
        loadRealm(state, state.realmIndex + 1, true);
        events.push({ type: 'realm_enter', stage: state.realmIndex + 1 });
      } else {
        state.status = 'victory';
        events.push({ type: 'victory' });
      }
    }
    return events;
  }

  if (state.status !== 'playing') return events;

  const p = state.player;
  const jumpPressed = !!input.jump && !state.prevInput.jump;
  const shurikenPressed = !!input.shuriken && !state.prevInput.shuriken;
  const dashPressed = !!input.dash && !state.prevInput.dash;
  const downPressed = !!input.down && !state.prevInput.down;
  state.prevInput = { jump: !!input.jump, shuriken: !!input.shuriken, dash: !!input.dash, down: !!input.down };

  if (p.invuln > 0) p.invuln -= dt;
  if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);
  if (p.shurikenCd > 0) p.shurikenCd -= dt;
  if (p.dropTimer > 0) p.dropTimer = Math.max(0, p.dropTimer - dt);
  if (p.slideCd > 0) p.slideCd = Math.max(0, p.slideCd - dt);
  if (p.slideTimer > 0) p.slideTimer = Math.max(0, p.slideTimer - dt);

  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (dir !== 0 && p.dashTimer <= 0) p.facing = dir;

  // Signature Lightning Dash-Slash!
  if (dashPressed && p.dashCd <= 0) {
    p.dashTimer = 0.2;
    p.dashCd = 1.35;
    p.invuln = Math.max(p.invuln, 0.24);
    p.vx = p.facing * 760;
    p.vy = 0;
    state.shake = Math.max(state.shake, 5);
    burst(state, p.x, p.y - 26, '#f8fafc', 10, 210);
    burst(state, p.x, p.y - 26, '#e11d48', 8, 170);
    events.push({ type: 'dash' });
  }

  // Throw Shuriken
  if (shurikenPressed && p.shurikenCd <= 0) {
    p.shurikenCd = 0.26;
    state.projectiles.push({
      friendly: true,
      kind: 'shuriken',
      x: p.x + p.facing * 18,
      y: p.y - 30,
      vx: p.facing * 690,
      vy: 0,
      rot: 0,
      life: 0.9,
    });
    events.push({ type: 'shuriken' });
  }

  // Down input: drop-through rope bridges, nimble low slide on ground, fast-fall in air
  if (downPressed && p.dashTimer <= 0) {
    const onBridge = p.grounded && state.realm.bridges.some(
      (br) => p.x > br.x && p.x < br.x + br.w && Math.abs(p.y - br.y) <= 10
    );
    if (onBridge) {
      p.dropTimer = 0.24;
      p.grounded = false;
      p.y += 4;
      p.vy = Math.max(p.vy, 140);
    } else if (p.grounded && !(p.slideCd > 0)) {
      p.slideTimer = 0.19;
      p.slideCd = 0.44;
      p.vx = p.facing * 430;
      burst(state, p.x, p.y - 6, '#e2e8f0', 6, 130);
    }
  }

  // Horizontal & Vertical Physics
  if (p.dashTimer > 0) {
    p.dashTimer -= dt;
    p.vx = p.facing * 760;
    p.vy = 0;
    state.afterimages.push({ x: p.x, y: p.y, facing: p.facing, life: 0.22, maxLife: 0.22 });
  } else {
    if (p.slideTimer > 0) {
      p.vx = p.facing * 430;
      state.afterimages.push({ x: p.x, y: p.y, facing: p.facing, life: 0.14, maxLife: 0.14 });
    } else {
      const targetVx = dir * 305;
      const accel = p.grounded ? 2300 : 1450;
      if (p.vx < targetVx) p.vx = Math.min(targetVx, p.vx + accel * dt);
      else if (p.vx > targetVx) p.vx = Math.max(targetVx, p.vx - accel * dt);
    }

    // Jump / Wall-Jump / Double-Jump
    if (jumpPressed) {
      p.slideTimer = 0;
      if (p.grounded) {
        p.vy = -590;
        p.grounded = false;
        p.jumpsLeft = 1;
        burst(state, p.x, p.y, '#f8fafc', 5, 95);
        events.push({ type: 'jump', doubleJump: false });
      } else if (p.wallDir !== 0) {
        // Wall-Jump kick off!
        p.vx = -p.wallDir * 350;
        p.facing = -p.wallDir;
        p.vy = -585;
        p.wallDir = 0;
        p.jumpsLeft = 1;
        burst(state, p.x, p.y - 24, '#e2e8f0', 7, 130);
        events.push({ type: 'jump', doubleJump: true });
      } else if (p.jumpsLeft > 0) {
        p.vy = -540;
        p.jumpsLeft -= 1;
        burst(state, p.x, p.y - 8, '#ffffff', 8, 120);
        events.push({ type: 'jump', doubleJump: true });
      }
    }

    const fastFall = !p.grounded && !!input.down;
    const slideCap = fastFall ? 1080 : (p.wallDir !== 0 && p.vy > 0 ? 135 : 880);
    const gravMult = fastFall ? 1.85 : 1.0;
    p.vy = Math.min(slideCap, p.vy + GRAVITY * gravMult * dt);
  }

  // Move X & Collide against Solid Walls (for Wall-Slide!)
  p.x = Math.max(18, Math.min(state.realm.width - 18, p.x + p.vx * dt));
  p.wallDir = 0;
  for (const s of state.realm.solids) {
    if (p.y > s.y + 8 && p.y - p.h < s.y + s.h) {
      if (p.x + p.w * 0.5 > s.x && p.x - p.w * 0.5 < s.x + s.w) {
        if (p.vx > 0) {
          p.x = s.x - p.w * 0.5;
          p.vx = 0;
          if (!p.grounded) p.wallDir = 1;
        } else if (p.vx < 0) {
          p.x = s.x + s.w + p.w * 0.5;
          p.vx = 0;
          if (!p.grounded) p.wallDir = -1;
        }
      }
    }
  }
  if (p.wallDir !== 0 && p.vy > 30 && Math.random() < 0.35) {
    burst(state, p.x + p.wallDir * 12, p.y - 26, '#e2e8f0', 1, 45);
  }

  // Move Y & Land on Solids + Rope Bridges
  const prevY = p.y;
  p.y += p.vy * dt;
  p.grounded = false;

  for (const s of state.realm.solids) {
    if (p.x + p.w * 0.45 > s.x && p.x - p.w * 0.45 < s.x + s.w) {
      if (p.vy >= 0 && prevY <= s.y + 12 && p.y >= s.y) {
        p.y = s.y;
        p.vy = 0;
        p.grounded = true;
        p.jumpsLeft = 2;
        p.wallDir = 0;
      }
    }
  }
  for (const br of state.realm.bridges) {
    if (p.dropTimer > 0) continue;
    if (p.x > br.x && p.x < br.x + br.w) {
      if (p.vy >= 0 && prevY <= br.y + 12 && p.y >= br.y) {
        p.y = br.y;
        p.vy = 0;
        p.grounded = true;
        p.jumpsLeft = 2;
      }
    }
  }

  if (p.y > DEATH_Y) {
    p.invuln = 0;
    killShinobi(state, events);
  }

  if (p.grounded && Math.abs(p.vx) > 25) p.runCycle += dt * 13;

  // Dynamic Fluttering Red Scarf Physics
  p.scarf.unshift({ x: p.x - p.facing * 4, y: p.y - 36 });
  if (p.scarf.length > 11) p.scarf.pop();
  for (let i = 1; i < p.scarf.length; i++) {
    p.scarf[i].x -= (p.facing * 75 + p.vx * 0.14) * dt;
    p.scarf[i].y += Math.sin(state.elapsed * 12 + i * 0.7) * 26 * dt;
  }

  // Dash-Slash slices straight through enemies & wood crates!
  if (p.dashTimer > 0) {
    for (const e of state.enemies) {
      if (e.dead) continue;
      if (Math.abs(p.x - e.x) < 42 && Math.abs(p.y - e.y) < 48) {
        e.dead = true;
        state.kills += 1;
        state.score += 240;
        state.shake = 7;
        burst(state, e.x, e.y - 26, '#e11d48', 16, 240);
        addFloat(state, e.x, e.y - 54, 'SLASH +240', '#fda4af');
        events.push({ type: 'slice' });
      }
    }
    for (const c of state.crates) {
      if (c.broken) continue;
      if (Math.abs(p.x - (c.x + c.w * 0.5)) < 38 && Math.abs(p.y - (c.y + c.h)) < 46) {
        c.broken = true;
        state.score += 90;
        burst(state, c.x + 18, c.y + 18, '#a16207', 12, 200);
        addFloat(state, c.x + 18, c.y - 6, '+90', '#fbbf24');
        events.push({ type: 'crate' });
      }
    }
  }

  // Cyan Shrine Checkpoints
  for (const sh of state.shrines) {
    if (!sh.lit && Math.abs(p.x - sh.x) < 38 && Math.abs(p.y - sh.y) < 55) {
      sh.lit = true;
      state.checkpoint = { x: sh.x, y: sh.y };
      state.score += 150;
      burst(state, sh.x, sh.y - 36, '#22d3ee', 16, 170);
      addFloat(state, sh.x, sh.y - 64, 'SHRINE SAVED', '#67e8f9');
      events.push({ type: 'shrine' });
    }
  }

  // Ancient Scrolls
  for (const sc of state.scrolls) {
    if (sc.collected) continue;
    sc.bob += dt * 4.5;
    if (Math.hypot(sc.x - p.x, sc.y - (p.y - 26)) < 32) {
      sc.collected = true;
      state.totalScrolls += 1;
      state.score += 300;
      burst(state, sc.x, sc.y, '#fde047', 12, 160);
      addFloat(state, sc.x, sc.y - 18, 'SCROLL +300', '#fde047');
      events.push({ type: 'scroll' });
    }
  }

  // Spinning Sawblades
  for (const sb of state.sawblades) {
    sb.angle += dt * 13;
    sb.x += sb.dir * sb.speed * dt;
    if (sb.x > sb.maxX) { sb.x = sb.maxX; sb.dir = -1; }
    if (sb.x < sb.minX) { sb.x = sb.minX; sb.dir = 1; }
    if (p.dashTimer <= 0 && Math.hypot(p.x - sb.x, p.y - 24 - sb.y) < sb.r + 12) {
      killShinobi(state, events);
    }
  }

  // Floor Spikes
  for (const sp of state.realm.spikes) {
    if (p.dashTimer <= 0 && p.x > sp.x + 4 && p.x < sp.x + sp.w - 4 && p.y > sp.y - 16 && p.y <= sp.y + 8) {
      killShinobi(state, events);
    }
  }

  // Arrow Traps
  for (const at of state.arrowTraps) {
    at.timer -= dt;
    if (at.timer <= 0) {
      at.timer = at.interval;
      state.projectiles.push({
        friendly: false,
        kind: 'arrow',
        x: at.x + at.dir * 14,
        y: at.y,
        vx: at.dir * 420,
        vy: 0,
        rot: 0,
        life: 1.5,
      });
    }
  }

  // Shadow Enemies (Ronin & Archers)
  for (const e of state.enemies) {
    if (e.dead) continue;
    e.anim += dt * 6;
    e.cd -= dt;
    const dx = p.x - e.x;
    const dy = p.y - e.y;

    if (e.kind === 'archer') {
      e.facing = dx >= 0 ? 1 : -1;
      if (Math.abs(dx) < 420 && Math.abs(dy) < 110 && e.cd <= 0) {
        e.cd = 1.9;
        state.projectiles.push({
          friendly: false,
          kind: 'arrow',
          x: e.x + e.facing * 18,
          y: e.y - 30,
          vx: e.facing * 390,
          vy: 0,
          rot: 0,
          life: 1.35,
        });
      }
    } else {
      e.x += e.facing * 92 * dt;
      if (e.x < e.minX) e.facing = 1;
      if (e.x > e.maxX) e.facing = -1;
    }

    if (p.dashTimer <= 0 && Math.abs(p.x - e.x) < 26 && Math.abs(p.y - e.y) < 44) {
      killShinobi(state, events);
    }
  }

  // Projectiles (Shurikens & Enemy Arrows)
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const pr = state.projectiles[i];
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.rot += dt * 24;
    pr.life -= dt;
    let done = pr.life <= 0;

    if (!done) {
      for (const s of state.realm.solids) {
        if (pr.x > s.x && pr.x < s.x + s.w && pr.y > s.y && pr.y < s.y + s.h) {
          burst(state, pr.x, pr.y, '#e2e8f0', 4, 110);
          done = true;
          break;
        }
      }
    }

    if (!done && pr.friendly) {
      for (const e of state.enemies) {
        if (e.dead) continue;
        if (Math.abs(pr.x - e.x) < 24 && pr.y > e.y - 52 && pr.y < e.y) {
          e.hp -= 1;
          burst(state, e.x, e.y - 28, '#e11d48', 10, 190);
          events.push({ type: 'slice' });
          done = true;
          if (e.hp <= 0) {
            e.dead = true;
            state.kills += 1;
            state.score += 180;
            addFloat(state, e.x, e.y - 52, '+180', '#fda4af');
          }
          break;
        }
      }
      if (!done) {
        for (const c of state.crates) {
          if (c.broken) continue;
          if (pr.x > c.x && pr.x < c.x + c.w && pr.y > c.y && pr.y < c.y + c.h) {
            c.broken = true;
            state.score += 90;
            burst(state, c.x + 18, c.y + 18, '#a16207', 10, 180);
            events.push({ type: 'crate' });
            done = true;
            break;
          }
        }
      }
    } else if (!done && !pr.friendly && p.dashTimer <= 0) {
      if (Math.abs(pr.x - p.x) < 18 && pr.y > p.y - p.h && pr.y < p.y) {
        done = true;
        killShinobi(state, events);
      }
    }

    if (done) state.projectiles.splice(i, 1);
  }

  // Afterimages, Particles & Float Texts
  for (let i = state.afterimages.length - 1; i >= 0; i--) {
    state.afterimages[i].life -= dt;
    if (state.afterimages[i].life <= 0) state.afterimages.splice(i, 1);
  }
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

  // Torii Shadow Exit Gate
  if (p.x >= state.realm.width - 125 && state.status === 'playing') {
    state.status = 'stage_clear';
    state.clearTimer = 1.6;
    state.score += 750;
    addFloat(state, p.x, p.y - 84, 'REALM CLEARED +750', '#fbbf24');
    events.push({ type: 'stage_clear', stage: state.realmIndex + 1 });
  }

  const targetCam = Math.max(0, Math.min(state.realm.width - 960, p.x - 320));
  state.cameraX += (targetCam - state.cameraX) * Math.min(1, dt * 8);

  return events;
}
