// Little Nightmares: Lantern Run — Miniature Stealth-Horror Puzzle-Platformer Engine

export const FIXED_DT = 1 / 60;
const GRAVITY = 1320;
const FLOOR_Y = 472;

export const DECKS = [
  {
    id: 1,
    name: 'THE LOWER HULL',
    width: 2220,
    // Giant tables you can sneak underneath OR jump on top of!
    tables: [
      { x: 340, y: 396, w: 220, h: 16, legH: 76 },
      { x: 960, y: 396, w: 240, h: 16, legH: 76 },
      { x: 1510, y: 396, w: 220, h: 16, legH: 76 },
    ],
    shelves: [
      { x: 640, y: 348, w: 185, h: 18 },
      { x: 1270, y: 338, w: 180, h: 18 },
    ],
    crates: [
      { x: 560, y: FLOOR_Y - 46, w: 46, h: 46 },
      { x: 1185, y: FLOOR_Y - 46, w: 46, h: 46 },
    ],
    levers: [
      { x: 745, y: 348 },
      { x: 1365, y: 338 },
    ],
    lanterns: [
      { x: 240, y: FLOOR_Y },
      { x: 890, y: FLOOR_Y },
      { x: 1790, y: FLOOR_Y },
    ],
    searchlights: [
      { pivotX: 460, pivotY: 64, minA: 1.12, maxA: 2.02, speed: 0.72, phase: 0 },
      { pivotX: 1620, pivotY: 64, minA: 1.15, maxA: 2.0, speed: 0.85, phase: 1.6 },
    ],
    hands: [
      { x: 1080, minX: 980, maxX: 1180, speed: 82, reachY: 405, phase: 0.4 },
    ],
  },
  {
    id: 2,
    name: 'THE LARDER KITCHEN',
    width: 2480,
    tables: [
      { x: 290, y: 396, w: 230, h: 16, legH: 76 },
      { x: 870, y: 396, w: 250, h: 16, legH: 76 },
      { x: 1470, y: 396, w: 250, h: 16, legH: 76 },
      { x: 1960, y: 396, w: 200, h: 16, legH: 76 },
    ],
    shelves: [
      { x: 590, y: 342, w: 180, h: 18 },
      { x: 1200, y: 336, w: 185, h: 18 },
      { x: 1765, y: 342, w: 160, h: 18 },
    ],
    crates: [
      { x: 520, y: FLOOR_Y - 46, w: 46, h: 46 },
      { x: 1125, y: FLOOR_Y - 46, w: 46, h: 46 },
      { x: 1705, y: FLOOR_Y - 46, w: 46, h: 46 },
    ],
    levers: [
      { x: 685, y: 342 },
      { x: 1300, y: 336 },
      { x: 1845, y: 342 },
    ],
    lanterns: [
      { x: 210, y: FLOOR_Y },
      { x: 820, y: FLOOR_Y },
      { x: 1420, y: FLOOR_Y },
      { x: 2180, y: FLOOR_Y },
    ],
    searchlights: [
      { pivotX: 410, pivotY: 60, minA: 1.08, maxA: 2.06, speed: 0.88, phase: 0.2 },
      { pivotX: 1590, pivotY: 60, minA: 1.08, maxA: 2.06, speed: 0.96, phase: 2.1 },
    ],
    hands: [
      { x: 990, minX: 880, maxX: 1110, speed: 95, reachY: 404, phase: 0.2 },
      { x: 2060, minX: 1960, maxX: 2150, speed: 100, reachY: 404, phase: 1.5 },
    ],
  },
  {
    id: 3,
    name: 'THE EYE GALLERY',
    width: 2660,
    tables: [
      { x: 280, y: 396, w: 230, h: 16, legH: 76 },
      { x: 840, y: 396, w: 240, h: 16, legH: 76 },
      { x: 1430, y: 396, w: 250, h: 16, legH: 76 },
      { x: 2020, y: 396, w: 240, h: 16, legH: 76 },
    ],
    shelves: [
      { x: 580, y: 338, w: 175, h: 18 },
      { x: 1170, y: 336, w: 175, h: 18 },
      { x: 1760, y: 338, w: 180, h: 18 },
    ],
    crates: [
      { x: 515, y: FLOOR_Y - 46, w: 46, h: 46 },
      { x: 1105, y: FLOOR_Y - 46, w: 46, h: 46 },
      { x: 1695, y: FLOOR_Y - 46, w: 46, h: 46 },
    ],
    levers: [
      { x: 675, y: 338 },
      { x: 1260, y: 336 },
      { x: 1850, y: 338 },
    ],
    lanterns: [
      { x: 200, y: FLOOR_Y },
      { x: 785, y: FLOOR_Y },
      { x: 1380, y: FLOOR_Y },
      { x: 1970, y: FLOOR_Y },
    ],
    searchlights: [
      { pivotX: 395, pivotY: 58, minA: 1.05, maxA: 2.08, speed: 1.0, phase: 0.1 },
      { pivotX: 960, pivotY: 58, minA: 1.05, maxA: 2.08, speed: 1.05, phase: 1.7 },
      { pivotX: 2140, pivotY: 58, minA: 1.05, maxA: 2.08, speed: 1.12, phase: 0.9 },
    ],
    hands: [
      { x: 1550, minX: 1435, maxX: 1675, speed: 108, reachY: 404, phase: 0.7 },
      { x: 2140, minX: 2030, maxX: 2250, speed: 110, reachY: 404, phase: 2.3 },
    ],
  },
];

export function createGameState(deckIndex = 0) {
  const state = {
    deckIndex,
    deck: DECKS[deckIndex] || DECKS[0],
    status: 'playing',
    elapsed: 0,
    score: 0,
    totalLanterns: 0,
    caughtCount: 0,
    maxCatches: 3,
    cameraX: 0,
    shake: 0,
    clearTimer: 0,
    checkpointX: 100,
    doorOpen: false,
    player: null,
    crates: [],
    levers: [],
    lanterns: [],
    searchlights: [],
    hands: [],
    particles: [],
    floatTexts: [],
    dustMotes: [],
    prevInput: { jump: false, lighter: false, act: false },
  };
  for (let i = 0; i < 65; i++) {
    state.dustMotes.push({
      x: Math.random() * 2500,
      y: 80 + Math.random() * 380,
      r: 1 + Math.random() * 2,
      phase: Math.random() * Math.PI * 2,
      spd: 6 + Math.random() * 14,
    });
  }
  loadDeck(state, deckIndex, false);
  return state;
}

export function loadDeck(state, deckIndex, preserve = true) {
  const dk = DECKS[deckIndex] || DECKS[0];
  state.deckIndex = deckIndex;
  state.deck = dk;
  state.status = 'playing';
  state.cameraX = 0;
  state.clearTimer = 0;
  state.checkpointX = 110;
  state.doorOpen = false;
  if (!preserve) state.caughtCount = 0;
  state.player = {
    x: 110,
    y: FLOOR_Y,
    vx: 0,
    vy: 0,
    w: 22,
    h: 40,
    facing: 1,
    grounded: true,
    crouching: false,
    underTable: false,
    lighterOn: true,
    exposure: 0, // 0..1 searchlight detection buildup
    stepTimer: 0,
    runCycle: 0,
    pushing: false,
  };
  state.crates = dk.crates.map((c, i) => ({ id: i + 1, x: c.x, y: c.y, w: c.w, h: c.h }));
  state.levers = dk.levers.map((l, i) => ({ id: i + 1, x: l.x, y: l.y, pulled: false }));
  state.lanterns = dk.lanterns.map((l, i) => ({ id: i + 1, x: l.x, y: l.y, lit: i === 0 }));
  state.searchlights = dk.searchlights.map((s, i) => ({ id: i + 1, ...s, angle: 1.57, alert: false }));
  state.hands = dk.hands.map((h, i) => ({ id: i + 1, ...h, dir: 1, grabY: 160 }));
  state.particles = [];
  state.floatTexts = [];
}

function addFloat(state, x, y, text, color) {
  state.floatTexts.push({ x, y, vy: -38, text, color, life: 1.0, maxLife: 1.0 });
}

function burst(state, x, y, color, n, spd = 110) {
  const pScale = typeof window !== 'undefined' ? (window.GamesParkGraphics?.getProfile?.()?.particleScale ?? 1) : 1;
  const maxParticles = Math.max(24, Math.round(160 * pScale));
  const count = Math.max(1, Math.round(n * pScale));
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.25 + Math.random() * 0.75) * spd;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 24,
      size: 2 + Math.random() * 2.5,
      color,
      life: 0.35 + Math.random() * 0.4,
      maxLife: 0.75,
    });
  }
  if (state.particles.length > maxParticles) {
    state.particles.splice(0, state.particles.length - maxParticles);
  }
}

export function stepSimulation(state, input, dt = FIXED_DT) {
  const events = [];
  state.elapsed += dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 20);

  if (state.status === 'stage_clear') {
    state.clearTimer -= dt;
    if (state.clearTimer <= 0) {
      if (state.deckIndex + 1 < DECKS.length) {
        loadDeck(state, state.deckIndex + 1, true);
        events.push({ type: 'deck_enter', stage: state.deckIndex + 1 });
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
  const lighterPressed = !!input.lighter && !state.prevInput.lighter;
  const actPressed = !!input.act && !state.prevInput.act;
  state.prevInput = { jump: !!input.jump, lighter: !!input.lighter, act: !!input.act };

  // Toggle Brass Lighter
  if (lighterPressed) {
    p.lighterOn = !p.lighterOn;
    events.push({ type: 'lighter', on: p.lighterOn });
  }

  p.crouching = !!input.crouch;
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (dir !== 0) p.facing = dir;

  const speed = p.crouching ? 112 : 198;
  const targetVx = dir * speed;
  p.vx += (targetVx - p.vx) * Math.min(1, dt * 16);

  if (jumpPressed && p.grounded && !p.crouching) {
    p.vy = -510;
    p.grounded = false;
    events.push({ type: 'jump' });
  }

  p.vy = Math.min(780, p.vy + GRAVITY * dt);

  const prevY = p.y;
  p.x = Math.max(24, Math.min(state.deck.width - 28, p.x + p.vx * dt));
  p.y += p.vy * dt;
  p.pushing = false;

  // Pushable Wooden Crates (horizontal push + stand on top!)
  for (const c of state.crates) {
    const withinX = p.x + p.w * 0.5 > c.x && p.x - p.w * 0.5 < c.x + c.w;
    const prevAbove = prevY <= c.y + 10;
    if (withinX && p.vy >= 0 && prevAbove && p.y >= c.y) {
      p.y = c.y;
      p.vy = 0;
      p.grounded = true;
    } else if (withinX && p.y > c.y + 8 && p.y - p.h < c.y + c.h) {
      // Push crate smoothly along wood planks
      const pushDir = p.x < c.x + c.w * 0.5 ? 1 : -1;
      c.x = Math.max(40, Math.min(state.deck.width - 140, c.x + pushDir * 118 * dt));
      if (pushDir > 0) p.x = c.x - p.w * 0.5;
      else p.x = c.x + c.w + p.w * 0.5;
      p.pushing = true;
    }
  }

  // Floor, Tables (one-way top so you walk UNDER them freely!), and Shelves
  p.grounded = p.grounded || false;
  if (p.y >= FLOOR_Y) {
    p.y = FLOOR_Y;
    p.vy = 0;
    p.grounded = true;
  }

  const tops = [...state.deck.tables, ...state.deck.shelves];
  for (const surf of tops) {
    if (p.x + p.w * 0.4 > surf.x && p.x - p.w * 0.4 < surf.x + surf.w) {
      if (p.vy >= 0 && prevY <= surf.y + 10 && p.y >= surf.y && !p.crouching) {
        p.y = surf.y;
        p.vy = 0;
        p.grounded = true;
      }
    }
  }

  // Check if hero is safely tucked underneath a giant wooden table
  p.underTable = false;
  for (const tb of state.deck.tables) {
    if (p.x > tb.x + 12 && p.x < tb.x + tb.w - 12 && p.y > tb.y + 24) {
      p.underTable = true;
      break;
    }
  }

  // Footsteps
  if (p.grounded && Math.abs(p.vx) > 30) {
    p.runCycle += dt * (p.crouching ? 6 : 11);
    p.stepTimer -= dt;
    if (p.stepTimer <= 0) {
      p.stepTimer = p.crouching ? 0.48 : 0.3;
      events.push({ type: 'step' });
    }
  }

  // Light Brass Lanterns (pass near with lighter ON, or press Act/E)
  for (const l of state.lanterns) {
    if (!l.lit && Math.abs(p.x - l.x) < 42 && Math.abs(p.y - l.y) < 52 && (p.lighterOn || actPressed)) {
      l.lit = true;
      state.checkpointX = l.x;
      state.totalLanterns += 1;
      state.score += 180;
      burst(state, l.x, l.y - 34, '#fef08a', 12, 120);
      addFloat(state, l.x, l.y - 54, 'LANTERN LIT +180', '#fef08a');
      events.push({ type: 'lantern' });
    }
  }

  // Pull Brass Wall Levers (press Act/E OR jump right onto lever!)
  for (const lv of state.levers) {
    if (!lv.pulled && Math.abs(p.x - lv.x) < 42 && Math.abs(p.y - lv.y) < 46 && (actPressed || Math.abs(p.x - lv.x) < 22)) {
      lv.pulled = true;
      state.score += 260;
      burst(state, lv.x, lv.y - 26, '#fbbf24', 14, 150);
      addFloat(state, lv.x, lv.y - 50, 'LEVER PULLED +260', '#fcd34d');
      events.push({ type: 'lever' });
    }
  }

  const allPulled = state.levers.every((lv) => lv.pulled);
  if (allPulled && !state.doorOpen) {
    state.doorOpen = true;
    addFloat(state, p.x, p.y - 68, 'EYE DOOR UNLOCKED!', '#facc15');
  }

  // Sweeping Eye Searchlights
  const safelyHidden = p.underTable && (p.crouching || !p.lighterOn);
  let spotted = false;
  for (const sl of state.searchlights) {
    const mid = (sl.minA + sl.maxA) * 0.5;
    const amp = (sl.maxA - sl.minA) * 0.5;
    sl.angle = mid + Math.sin(state.elapsed * sl.speed + sl.phase) * amp;
    // Beam hits floor at beamX
    const beamX = sl.pivotX + Math.cos(sl.angle) / Math.max(0.15, Math.sin(sl.angle)) * (FLOOR_Y - sl.pivotY);
    const halfBeam = 46;
    const inCone = Math.abs(p.x - beamX) < halfBeam && p.y > 260;
    sl.alert = inCone && !safelyHidden;
    if (sl.alert) spotted = true;
  }

  // Giant Shadow-Hands patrolling over tables & floor
  for (const h of state.hands) {
    h.x += h.dir * h.speed * dt;
    if (h.x > h.maxX) { h.x = h.maxX; h.dir = -1; }
    if (h.x < h.minX) { h.x = h.minX; h.dir = 1; }
    // Rhythmic downward reach (stops above table top so hiding under table is 100% safe!)
    const reachWave = 0.5 + 0.5 * Math.sin(state.elapsed * 2.1 + h.phase);
    h.grabY = 175 + reachWave * (h.reachY - 175);

    const touchingHand = Math.abs(p.x - h.x) < 28 && p.y - p.h < h.grabY + 14 && p.y > h.grabY - 30;
    if (touchingHand && !p.underTable) {
      spotted = true;
      p.exposure = 1;
    }
  }

  if (spotted) {
    p.exposure = Math.min(1, p.exposure + dt * (p.lighterOn ? 2.1 : 1.15));
    if (p.exposure >= 1) {
      state.caughtCount += 1;
      state.shake = 10;
      events.push({ type: 'alert' });
      if (state.caughtCount >= state.maxCatches) {
        state.status = 'gameover';
        events.push({ type: 'gameover' });
      } else {
        p.x = state.checkpointX;
        p.y = FLOOR_Y;
        p.vx = 0;
        p.vy = 0;
        p.exposure = 0;
        addFloat(state, p.x, p.y - 60, `SPOTTED! (${state.maxCatches - state.caughtCount} TRIES LEFT)`, '#fb7185');
      }
    }
  } else {
    p.exposure = Math.max(0, p.exposure - dt * 1.4);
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

  // Escape through Giant Eye-Carved Door
  const doorX = state.deck.width - 115;
  if (p.x >= doorX - 24 && state.status === 'playing') {
    if (state.doorOpen) {
      state.status = 'stage_clear';
      state.clearTimer = 1.6;
      state.score += 650;
      addFloat(state, doorX, FLOOR_Y - 95, 'DECK ESCAPED +650', '#facc15');
      events.push({ type: 'stage_clear', stage: state.deckIndex + 1 });
    } else if (actPressed) {
      addFloat(state, doorX, FLOOR_Y - 95, 'PULL ALL LEVERS FIRST!', '#fb923c');
    }
  }

  const targetCam = Math.max(0, Math.min(state.deck.width - 960, p.x - 340));
  state.cameraX += (targetCam - state.cameraX) * Math.min(1, dt * 6);

  return events;
}
