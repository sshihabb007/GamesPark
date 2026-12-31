// NyxQuest: Wings of Sun — Flight, Thermals, Scorching Sand & Zeus Telekinesis Engine

export const FIXED_DT = 1 / 60;
const GRAVITY = 1040;
const GLIDE_MAX_FALL = 115;
const SAND_Y = 492;

export const TEMPLES = [
  {
    id: 1,
    name: 'TEMPLE OF HELIOS',
    width: 2460,
    skyTop: '#2d7b6f',
    skyMid: '#c6cb79',
    skyLow: '#f5b041',
    blocks: [
      { x: 0, y: 392, w: 340, h: 120 },
      { x: 460, y: 356, w: 220, h: 156 },
      { x: 850, y: 318, w: 210, h: 194 },
      { x: 1250, y: 368, w: 240, h: 144 },
      { x: 1690, y: 312, w: 220, h: 200 },
      { x: 2080, y: 368, w: 380, h: 144 },
    ],
    // Zeus Telekinetic Marble Columns (draggable or shifted via Zeus key!)
    marbles: [
      { x: 695, y: 400, w: 86, h: 52, minX: 680, maxX: 800, minY: 270, maxY: 420, targetX: 740, targetY: 326 },
      { x: 1510, y: 416, w: 94, h: 52, minX: 1495, maxX: 1620, minY: 265, maxY: 424, targetX: 1555, targetY: 325 },
    ],
    thermals: [
      { x: 360, w: 86, topY: 160, force: 960 },
      { x: 1105, w: 105, topY: 140, force: 1020 },
      { x: 1940, w: 105, topY: 150, force: 1020 },
    ],
    harpies: [
      { x: 640, y: 225, range: 130 },
      { x: 1080, y: 215, range: 150 },
      { x: 1540, y: 210, range: 140 },
      { x: 1960, y: 220, range: 140 },
    ],
    relics: [
      [398, 250], [560, 304], [760, 254], [950, 260],
      [1155, 210], [1365, 314], [1595, 250], [1800, 252], [1995, 216], [2180, 312],
    ],
  },
  {
    id: 2,
    name: 'SANDS OF ICARUS',
    width: 2720,
    skyTop: '#246c72',
    skyMid: '#d5c16c',
    skyLow: '#ea8c2c',
    blocks: [
      { x: 0, y: 392, w: 300, h: 120 },
      { x: 470, y: 324, w: 190, h: 188 },
      { x: 890, y: 364, w: 200, h: 148 },
      { x: 1300, y: 298, w: 210, h: 214 },
      { x: 1750, y: 356, w: 210, h: 156 },
      { x: 2190, y: 304, w: 180, h: 208 },
      { x: 2430, y: 368, w: 290, h: 144 },
    ],
    marbles: [
      { x: 685, y: 416, w: 92, h: 52, minX: 665, maxX: 800, minY: 260, maxY: 425, targetX: 735, targetY: 324 },
      { x: 1530, y: 418, w: 96, h: 52, minX: 1515, maxX: 1660, minY: 255, maxY: 428, targetX: 1590, targetY: 315 },
      { x: 1985, y: 418, w: 92, h: 52, minX: 1965, maxX: 2105, minY: 250, maxY: 428, targetX: 2035, targetY: 306 },
    ],
    thermals: [
      { x: 335, w: 96, topY: 145, force: 1020 },
      { x: 1130, w: 125, topY: 130, force: 1080 },
      { x: 2010, w: 98, topY: 135, force: 1050 },
    ],
    harpies: [
      { x: 560, y: 200, range: 140 },
      { x: 960, y: 210, range: 150 },
      { x: 1390, y: 185, range: 160 },
      { x: 1830, y: 215, range: 145 },
      { x: 2240, y: 195, range: 150 },
    ],
    relics: [
      [382, 224], [555, 272], [775, 250], [985, 306], [1190, 198],
      [1405, 244], [1630, 245], [1855, 298], [2060, 210], [2280, 246], [2520, 314],
    ],
  },
  {
    id: 3,
    name: 'ALTAR OF ZEUS',
    width: 2920,
    skyTop: '#2a4a78',
    skyMid: '#d98e4c',
    skyLow: '#f59e0b',
    blocks: [
      { x: 0, y: 392, w: 290, h: 120 },
      { x: 470, y: 312, w: 185, h: 200 },
      { x: 880, y: 354, w: 190, h: 158 },
      { x: 1300, y: 286, w: 195, h: 226 },
      { x: 1740, y: 344, w: 195, h: 168 },
      { x: 2170, y: 288, w: 195, h: 224 },
      { x: 2560, y: 364, w: 360, h: 148 },
    ],
    marbles: [
      { x: 675, y: 420, w: 92, h: 52, minX: 660, maxX: 790, minY: 250, maxY: 428, targetX: 725, targetY: 314 },
      { x: 1515, y: 420, w: 96, h: 52, minX: 1495, maxX: 1645, minY: 245, maxY: 428, targetX: 1575, targetY: 300 },
      { x: 2385, y: 420, w: 96, h: 52, minX: 2370, maxX: 2475, minY: 245, maxY: 428, targetX: 2425, targetY: 305 },
    ],
    thermals: [
      { x: 325, w: 105, topY: 135, force: 1080 },
      { x: 1110, w: 130, topY: 125, force: 1120 },
      { x: 1975, w: 135, topY: 125, force: 1120 },
    ],
    harpies: [
      { x: 540, y: 195, range: 150 },
      { x: 960, y: 200, range: 160 },
      { x: 1380, y: 180, range: 160 },
      { x: 1820, y: 200, range: 155 },
      { x: 2250, y: 185, range: 165 },
      { x: 2510, y: 220, range: 130 },
    ],
    relics: [
      [376, 212], [560, 258], [768, 240], [975, 296], [1175, 192],
      [1395, 230], [1615, 232], [1835, 286], [2040, 195], [2265, 230], [2460, 235], [2680, 310],
    ],
  },
];

export function createGameState(templeIndex = 0) {
  const state = {
    templeIndex,
    temple: TEMPLES[templeIndex] || TEMPLES[0],
    status: 'playing',
    elapsed: 0,
    score: 0,
    relicsCount: 0,
    harpiesSlain: 0,
    cameraX: 0,
    shake: 0,
    clearTimer: 0,
    player: null,
    marbles: [],
    harpies: [],
    relics: [],
    fireballs: [],
    particles: [],
    floatTexts: [],
    draggedMarbleId: null,
    zeusBeamTimer: 0,
    zeusTarget: null,
    prevInput: { flap: false, fire: false, zeus: false },
  };
  loadTemple(state, templeIndex, false);
  return state;
}

export function loadTemple(state, templeIndex, preserve = true) {
  const tm = TEMPLES[templeIndex] || TEMPLES[0];
  state.templeIndex = templeIndex;
  state.temple = tm;
  state.status = 'playing';
  state.cameraX = 0;
  state.clearTimer = 0;
  state.draggedMarbleId = null;
  state.zeusBeamTimer = 0;
  const keepHp = preserve && state.player ? Math.min(5, state.player.hp + 2) : 5;
  state.player = {
    x: 115,
    y: 392,
    vx: 0,
    vy: 0,
    w: 26,
    h: 52,
    facing: 1,
    hp: keepHp,
    maxHp: 5,
    flaps: 5,
    maxFlaps: 5,
    grounded: true,
    gliding: false,
    wingAnim: 0,
    invuln: 0,
    fireCd: 0,
    zeusCd: 0,
    inThermal: false,
    runCycle: 0,
  };
  state.marbles = tm.marbles.map((m, i) => ({
    id: i + 1,
    ...m,
    shifted: false,
    glow: 0,
  }));
  state.harpies = tm.harpies.map((h, i) => ({
    id: i + 1,
    homeX: h.x,
    homeY: h.y,
    x: h.x,
    y: h.y,
    range: h.range,
    facing: -1,
    hp: 2,
    anim: i * 1.4,
    swoopTimer: 1.5 + i * 0.5,
    swooping: false,
    hurt: 0,
    dead: false,
  }));
  state.relics = tm.relics.map((r, i) => ({ id: i + 1, x: r[0], y: r[1], bob: i * 0.65, collected: false }));
  state.fireballs = [];
  state.particles = [];
  state.floatTexts = [];
}

function addFloat(state, x, y, text, color) {
  state.floatTexts.push({ x, y, vy: -44, text, color, life: 0.9, maxLife: 0.9 });
}

function burst(state, x, y, color, n, spd = 160) {
  const pScale = typeof window !== 'undefined' ? (window.GamesParkGraphics?.getProfile?.()?.particleScale ?? 1) : 1;
  const maxParticles = Math.max(24, Math.round(160 * pScale));
  const count = Math.max(1, Math.round(n * pScale));
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random() * 0.8) * spd;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 30,
      size: 2.5 + Math.random() * 3.5,
      color,
      life: 0.28 + Math.random() * 0.35,
      maxLife: 0.65,
    });
  }
  if (state.particles.length > maxParticles) {
    state.particles.splice(0, state.particles.length - maxParticles);
  }
}

export function tryGrabMarble(state, worldX, worldY, pad = 28) {
  for (const m of state.marbles) {
    if (worldX >= m.x - pad && worldX <= m.x + m.w + pad && worldY >= m.y - pad && worldY <= m.y + m.h + pad) {
      state.draggedMarbleId = m.id;
      m.glow = 1;
      return true;
    }
  }
  return false;
}

export function moveDraggedMarble(state, worldX, worldY) {
  if (!state.draggedMarbleId) return;
  const m = state.marbles.find((b) => b.id === state.draggedMarbleId);
  if (!m) return;
  m.x = Math.max(m.minX, Math.min(m.maxX, worldX - m.w * 0.5));
  m.y = Math.max(m.minY, Math.min(m.maxY, worldY - m.h * 0.5));
  m.glow = 1;
  state.zeusBeamTimer = 0.25;
  state.zeusTarget = { x: m.x + m.w * 0.5, y: m.y + m.h * 0.5 };
}

export function releaseDraggedMarble(state) {
  state.draggedMarbleId = null;
}

export function castSolarFireball(state, targetX, targetY, events) {
  const p = state.player;
  if (p.fireCd > 0) return;
  p.fireCd = 0.36;
  let tx = targetX;
  let ty = targetY;

  if (tx == null || ty == null) {
    // Auto-target nearest live harpy within range
    let best = null;
    let bestDist = 480;
    for (const h of state.harpies) {
      if (h.dead) continue;
      const d = Math.hypot(h.x - p.x, h.y - (p.y - 30));
      if (d < bestDist) {
        bestDist = d;
        best = h;
      }
    }
    if (best) {
      tx = best.x;
      ty = best.y;
    } else {
      tx = p.x + p.facing * 260;
      ty = p.y - 42;
    }
  }

  const sx = p.x + p.facing * 14;
  const sy = p.y - 34;
  const ang = Math.atan2(ty - sy, tx - sx);
  state.fireballs.push({
    x: sx,
    y: sy,
    vx: Math.cos(ang) * 580,
    vy: Math.sin(ang) * 580,
    r: 12,
    life: 1.05,
  });
  burst(state, sx, sy, '#fde047', 8, 130);
  if (events) events.push({ type: 'fireball' });
}

export function stepSimulation(state, input, dt = FIXED_DT) {
  const events = [];
  state.elapsed += dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 22);
  if (state.zeusBeamTimer > 0) state.zeusBeamTimer -= dt;

  if (state.status === 'stage_clear') {
    state.clearTimer -= dt;
    if (state.clearTimer <= 0) {
      if (state.templeIndex + 1 < TEMPLES.length) {
        loadTemple(state, state.templeIndex + 1, true);
        events.push({ type: 'temple_enter', stage: state.templeIndex + 1 });
      } else {
        state.status = 'victory';
        events.push({ type: 'victory' });
      }
    }
    return events;
  }

  if (state.status !== 'playing') return events;

  const p = state.player;
  const flapPressed = !!input.flap && !state.prevInput.flap;
  const firePressed = !!input.fire && !state.prevInput.fire;
  const zeusPressed = !!input.zeus && !state.prevInput.zeus;
  state.prevInput = { flap: !!input.flap, fire: !!input.fire, zeus: !!input.zeus };

  if (p.invuln > 0) p.invuln -= dt;
  if (p.fireCd > 0) p.fireCd -= dt;
  if (p.zeusCd > 0) p.zeusCd -= dt;
  if (p.wingAnim > 0) p.wingAnim = Math.max(0, p.wingAnim - dt * 4.5);

  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (dir !== 0) p.facing = dir;

  // Horizontal movement (smooth aerial grace)
  const targetVx = dir * (p.grounded ? 255 : 245);
  const accel = p.grounded ? 1750 : 1050;
  if (p.vx < targetVx) p.vx = Math.min(targetVx, p.vx + accel * dt);
  else if (p.vx > targetVx) p.vx = Math.max(targetVx, p.vx - accel * dt);

  // Wing Flap (ground jump + up to 5 midair wing flaps!)
  if (flapPressed && (p.grounded || p.flaps > 0)) {
    if (!p.grounded) p.flaps -= 1;
    p.vy = p.grounded ? -440 : -355;
    p.grounded = false;
    p.wingAnim = 1;
    burst(state, p.x, p.y - 24, '#ffffff', 5, 95);
    events.push({ type: 'flap', count: p.maxFlaps - p.flaps });
  }

  // Updraft Thermals over scorching sand (holding Down dives cleanly through thermals!)
  const fastDive = !p.grounded && !!input.down;
  let inThermal = false;
  for (const th of state.temple.thermals) {
    if (p.x > th.x && p.x < th.x + th.w && p.y > th.topY && p.y <= SAND_Y) {
      inThermal = true;
      if (!fastDive) {
        p.vy -= th.force * dt;
        if (p.vy < -320) p.vy = -320;
      }
      p.flaps = p.maxFlaps;
      if (!p.inThermal) events.push({ type: 'thermal' });
    }
  }
  p.inThermal = inThermal;

  // Glide when holding flap in air while descending; fast-dive when holding Down
  p.gliding = !p.grounded && !!input.flap && !fastDive && p.vy > 0;
  const maxFall = fastDive ? 840 : (p.gliding ? GLIDE_MAX_FALL : 680);
  const gravMult = fastDive ? 1.95 : 1.0;
  p.vy = Math.min(maxFall, p.vy + GRAVITY * gravMult * dt);
  if (fastDive && p.vy > 260 && Math.random() < 0.35) {
    burst(state, p.x, p.y - 18, '#fde68a', 1, 65);
  }

  // Zeus Telekinesis Power Key (auto-levitates nearest marble column into its bridge slot!)
  if (zeusPressed && p.zeusCd <= 0) {
    let closest = null;
    let bestD = 430;
    for (const m of state.marbles) {
      const d = Math.abs(m.x + m.w * 0.5 - p.x);
      if (d < bestD) { bestD = d; closest = m; }
    }
    if (closest) {
      p.zeusCd = 0.4;
      closest.shifted = !closest.shifted;
      closest.x = closest.shifted ? closest.targetX : closest.minX + 10;
      closest.y = closest.shifted ? closest.targetY : closest.maxY - 12;
      closest.glow = 1.2;
      state.zeusBeamTimer = 0.45;
      state.zeusTarget = { x: closest.x + closest.w * 0.5, y: closest.y + closest.h * 0.5 };
      burst(state, closest.x + closest.w * 0.5, closest.y + closest.h * 0.5, '#38bdf8', 12, 160);
      addFloat(state, closest.x + closest.w * 0.5, closest.y - 12, 'ZEUS LIFT!', '#7dd3fc');
      events.push({ type: 'telekinesis' });
    } else {
      // If no marble block nearby, unleash Solar Fireball
      castSolarFireball(state, null, null, events);
    }
  }

  // Solar Fireball Key
  if (firePressed) {
    castSolarFireball(state, null, null, events);
  }

  // Integrate & Collide with Sandstone Ruins + Movable Marble Columns
  const prevY = p.y;
  p.x = Math.max(24, Math.min(state.temple.width - 24, p.x + p.vx * dt));
  p.y += p.vy * dt;
  p.grounded = false;

  const allSolids = [...state.temple.blocks, ...state.marbles];
  for (const blk of allSolids) {
    const withinX = p.x + p.w * 0.42 > blk.x && p.x - p.w * 0.42 < blk.x + blk.w;
    if (!withinX) continue;
    if (p.vy >= 0 && prevY <= blk.y + 12 && p.y >= blk.y) {
      p.y = blk.y;
      p.vy = 0;
      p.grounded = true;
      p.flaps = p.maxFlaps;
    }
  }

  // Scorching Golden Sand Hazard!
  if (p.y >= SAND_Y) {
    p.y = SAND_Y - 4;
    p.vy = -510;
    p.flaps = p.maxFlaps;
    burst(state, p.x, SAND_Y, '#f97316', 14, 190);
    if (p.invuln <= 0) {
      damageNyx(state, 1, 'SCORCHING SAND!', events);
    }
  }

  if (Math.abs(p.vx) > 20 && p.grounded) p.runCycle += dt * 10;

  // Marble glow decay
  for (const m of state.marbles) {
    if (m.glow > 0) m.glow = Math.max(0, m.glow - dt * 1.4);
  }

  // Solar Fireballs
  for (let i = state.fireballs.length - 1; i >= 0; i--) {
    const fb = state.fireballs[i];
    fb.x += fb.vx * dt;
    fb.y += fb.vy * dt;
    fb.life -= dt;
    let done = fb.life <= 0;
    if (!done) {
      for (const h of state.harpies) {
        if (h.dead) continue;
        if (Math.hypot(fb.x - h.x, fb.y - h.y) < 34) {
          h.hp -= 1;
          h.hurt = 0.2;
          burst(state, h.x, h.y, '#fb923c', 12, 190);
          done = true;
          if (h.hp <= 0) {
            h.dead = true;
            state.harpiesSlain += 1;
            state.score += 250;
            addFloat(state, h.x, h.y - 18, '+250 HARPY', '#fde047');
            events.push({ type: 'harpy_down' });
          } else {
            events.push({ type: 'fireball' });
          }
          break;
        }
      }
    }
    if (done) state.fireballs.splice(i, 1);
  }

  // Swooping Harpies AI
  for (const h of state.harpies) {
    if (h.dead) continue;
    h.anim += dt * 7;
    if (h.hurt > 0) h.hurt -= dt;
    const dx = p.x - h.x;
    const dy = p.y - 30 - h.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 380) {
      h.facing = dx >= 0 ? 1 : -1;
      h.x += (dx / Math.max(1, dist)) * 108 * dt;
      h.y += (dy / Math.max(1, dist)) * 78 * dt;
    } else {
      h.x = h.homeX + Math.sin(state.elapsed * 1.4 + h.id) * h.range;
      h.y = h.homeY + Math.cos(state.elapsed * 2.2 + h.id) * 28;
      h.facing = Math.cos(state.elapsed * 1.4 + h.id) >= 0 ? 1 : -1;
    }

    if (p.invuln <= 0 && Math.hypot(p.x - h.x, p.y - 28 - h.y) < 30) {
      p.vx = Math.sign(p.x - h.x || 1) * 220;
      p.vy = -260;
      damageNyx(state, 1, 'HARPY CLAW!', events);
    }
  }

  // Solar Relics
  for (const r of state.relics) {
    if (r.collected) continue;
    r.bob += dt * 4.2;
    if (Math.hypot(r.x - p.x, r.y - (p.y - 28)) < 32) {
      r.collected = true;
      state.relicsCount += 1;
      state.score += 120;
      burst(state, r.x, r.y, '#fef08a', 8, 120);
      addFloat(state, r.x, r.y - 16, '+120', '#fef08a');
      events.push({ type: 'relic' });
    }
  }

  // Particles & Float Texts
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

  // Sun Shrine Goal
  if (p.x >= state.temple.width - 135 && state.status === 'playing') {
    state.status = 'stage_clear';
    state.clearTimer = 1.6;
    state.score += 700;
    addFloat(state, p.x, p.y - 84, 'TEMPLE CLEARED +700', '#fef08a');
    events.push({ type: 'stage_clear', stage: state.templeIndex + 1 });
  }

  const targetCam = Math.max(0, Math.min(state.temple.width - 960, p.x - 320));
  state.cameraX += (targetCam - state.cameraX) * Math.min(1, dt * 6.5);

  return events;
}

function damageNyx(state, amt, label, events) {
  const p = state.player;
  p.hp = Math.max(0, p.hp - amt);
  p.invuln = 1.1;
  state.shake = 7;
  addFloat(state, p.x, p.y - 68, label, '#fb7185');
  events.push({ type: 'hurt' });
  if (p.hp <= 0) {
    state.status = 'gameover';
    events.push({ type: 'gameover' });
  }
}
