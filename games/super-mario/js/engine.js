// Pure deterministic 60 Hz Mario-style 2D platformer simulation kernel.
// Zero DOM dependencies — drives browser Canvas, unit tests, and window.__GA__ identically.

import {
  TILE,
  VIEW_ROWS,
  WORLD_H,
  T,
  PHYS,
  isSolidTile,
  isOneWayTile,
  isBumpableTile,
} from './constants.js';
import { buildLevel, buildSecretBonusRoom, TOTAL_WORLDS } from './levels.js';

function cloneLevelGrid(grid) {
  return grid.map((row) => Uint8Array.from(row));
}

function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function makeEnemyFromSpec(spec, id) {
  const base = {
    id,
    type: spec.type,
    x: spec.x,
    y: spec.y,
    vx: 0,
    vy: 0,
    w: 32,
    h: 32,
    dir: -1,
    alive: true,
    squashed: 0,
    state: 'walk',
    timer: 0,
    onGround: false,
    baseX: spec.x,
    baseY: spec.y,
    shellCombo: 0,
  };

  if (spec.type === 'goomba') {
    base.vx = -78;
    base.w = 32;
    base.h = 32;
  } else if (spec.type === 'koopa') {
    base.vx = -82;
    base.w = 32;
    base.h = 44;
    base.y = spec.y - 12;
  } else if (spec.type === 'buzzy') {
    base.vx = -86;
    base.w = 32;
    base.h = 28;
    base.y = spec.y + 4;
  } else if (spec.type === 'paratroopa') {
    base.vx = -65;
    base.w = 34;
    base.h = 44;
    base.state = 'fly';
  } else if (spec.type === 'piranha') {
    base.w = 34;
    base.h = 46;
    base.x = spec.x + 23 - 17; // center inside 2-tile (80px) pipe
    base.baseY = spec.y;
    base.y = spec.y + 46;
    base.state = 'hidden';
    base.timer = 1.0;
  } else if (spec.type === 'cheep') {
    base.w = 32;
    base.h = 28;
    base.state = 'swim';
    base.timer = 0.6 + (id % 3) * 0.7;
  } else if (spec.type === 'thwomp') {
    base.w = 52;
    base.h = 62;
    base.state = 'idle';
    base.timer = 0;
  } else if (spec.type === 'bowser') {
    base.w = 68;
    base.h = 74;
    base.hp = 6;
    base.maxHp = 6;
    base.minX = spec.minX ?? (spec.x - 240);
    base.maxX = spec.maxX ?? (spec.x + 180);
    base.vx = -72;
    base.fireTimer = 1.8;
    base.jumpTimer = 2.6;
    base.hitFlash = 0;
  }
  return base;
}

export function createGameState(options = {}) {
  const worldIndex = Math.max(0, Math.min(TOTAL_WORLDS - 1, options.worldIndex | 0));
  const S = {
    seed: (Number(options.seed) >>> 0) || 1985,
    worldIndex,
    totalWorlds: TOTAL_WORLDS,
    status: 'playing', // 'playing' | 'stage_clear' | 'won' | 'lost'
    score: options.score ?? 0,
    coins: options.coins ?? 0,
    lives: options.lives ?? 5,
    timeSec: 300,
    elapsedSec: 0,
    level: null,
    grid: null,
    inBonus: false,
    savedOverworld: null,
    checkpointReached: false,
    cameraX: 0,
    shake: 0,
    stageClearTimer: 0,
    bridgeCollapseX: -1,
    bridgeCollapseTimer: 0,
    axeTaken: false,
    nextId: 1,
    player: {
      x: 120,
      y: 440,
      vx: 0,
      vy: 0,
      w: 26,
      h: 34,
      facing: 1,
      power: options.power || 'small', // 'small' | 'big' | 'fire'
      onGround: false,
      onIce: false,
      wallDir: 0,
      coyote: 0,
      jumpBuf: 0,
      jumpHeld: false,
      prevJump: false,
      prevFire: false,
      invuln: 0,
      starTimer: 0,
      skidding: false,
      crouching: false,
      groundPounding: false,
      bounceAir: false,
      animFrame: 0,
      fireCooldown: 0,
      stompChain: 0,
      dead: false,
      deathTimer: 0,
      flagSlide: false,
    },
    enemies: [],
    items: [],
    fireballs: [],
    enemyFlames: [],
    platforms: [],
    firebars: [],
    cannons: [],
    bumps: [],
    particles: [],
    popups: [],
    events: [],
  };

  loadWorldIntoState(S, worldIndex, { keepCheckpoint: false, preservePower: Boolean(options.power) });
  return S;
}

export function loadWorldIntoState(S, worldIndex, { keepCheckpoint = false, preservePower = true } = {}) {
  const lvl = buildLevel(worldIndex);
  S.worldIndex = worldIndex;
  S.level = lvl;
  S.grid = cloneLevelGrid(lvl.grid);
  S.inBonus = false;
  S.savedOverworld = null;
  S.timeSec = lvl.timeLimit || 300;
  S.status = 'playing';
  S.stageClearTimer = 0;
  S.axeTaken = false;
  S.bridgeCollapseX = -1;
  S.bridgeCollapseTimer = 0;

  if (!keepCheckpoint) S.checkpointReached = false;

  const spawnX = keepCheckpoint && S.checkpointReached ? lvl.checkpointX : lvl.spawn.x;
  const spawnY = keepCheckpoint && S.checkpointReached ? 10 * TILE : lvl.spawn.y;
  const keepPow = preservePower ? S.player.power : 'small';

  S.player = {
    x: spawnX,
    y: keepPow === 'small' ? spawnY : spawnY - 20,
    vx: 0,
    vy: 0,
    w: 26,
    h: keepPow === 'small' ? 34 : 54,
    facing: 1,
    power: keepPow,
    onGround: false,
    onIce: false,
    wallDir: 0,
    coyote: 0,
    jumpBuf: 0,
    jumpHeld: false,
    prevJump: false,
    prevFire: false,
    invuln: 1.0,
    starTimer: 0,
    skidding: false,
    crouching: false,
    groundPounding: false,
    bounceAir: false,
    animFrame: 0,
    fireCooldown: 0,
    stompChain: 0,
    dead: false,
    deathTimer: 0,
    flagSlide: false,
  };

  S.nextId = 1;
  S.enemies = lvl.entities.map((e) => makeEnemyFromSpec(e, S.nextId++));
  S.platforms = lvl.platforms.map((p) => ({ ...p, prevX: p.x, prevY: p.y }));
  S.firebars = lvl.firebars.map((f) => ({ ...f }));
  S.cannons = lvl.cannons.map((c) => ({ ...c }));
  S.items = [];
  S.fireballs = [];
  S.enemyFlames = [];
  S.bumps = [];
  S.particles = [];
  S.popups = [];
  const minCamX = typeof S.cameraMinX === 'number' ? S.cameraMinX : 0;
  const anchorX = typeof S.cameraAnchorX === 'number' ? S.cameraAnchorX : 240;
  S.cameraX = Math.max(minCamX, spawnX - anchorX);
  S.events.push({ kind: 'world_load', worldIndex, code: lvl.code, name: lvl.name });
}

function enterBonusRoom(S) {
  S.savedOverworld = {
    level: S.level,
    grid: S.grid,
    enemies: S.enemies,
    platforms: S.platforms,
    firebars: S.firebars,
    cannons: S.cannons,
    items: S.items,
    checkpointReached: S.checkpointReached,
    timeSec: S.timeSec,
  };
  const bonus = buildSecretBonusRoom();
  S.inBonus = true;
  S.level = bonus;
  S.grid = cloneLevelGrid(bonus.grid);
  S.enemies = [];
  S.platforms = [];
  S.firebars = [];
  S.cannons = [];
  S.items = [];
  S.fireballs = [];
  S.enemyFlames = [];
  S.player.x = bonus.spawn.x;
  S.player.y = bonus.spawn.y;
  S.player.vx = 0;
  S.player.vy = 0;
  S.player.bounceAir = false;
  S.cameraX = 0;
  S.events.push({ kind: 'pipe_warp', to: 'bonus' });
  addPopup(S, bonus.spawn.x + 20, bonus.spawn.y, 'SECRET VAULT!', '#5df2ff');
}

function exitBonusRoom(S) {
  if (!S.savedOverworld) return;
  const ret = S.level.exitReturn || { x: 112 * TILE, y: 10 * TILE };
  const sv = S.savedOverworld;
  S.inBonus = false;
  S.level = sv.level;
  S.grid = sv.grid;
  S.enemies = sv.enemies;
  S.platforms = sv.platforms;
  S.firebars = sv.firebars;
  S.cannons = sv.cannons;
  S.items = sv.items;
  S.checkpointReached = sv.checkpointReached;
  S.savedOverworld = null;
  S.fireballs = [];
  S.enemyFlames = [];
  S.player.x = ret.x + 24;
  S.player.y = ret.y - S.player.h - 4;
  S.player.vx = 0;
  S.player.vy = -260;
  S.player.bounceAir = false;
  S.cameraX = Math.max(0, S.player.x - 260);
  S.events.push({ kind: 'pipe_warp', to: 'overworld' });
}

function addPopup(S, x, y, text, color = '#ffe566') {
  S.popups.push({ x, y, text, color, age: 0, maxAge: 0.95 });
}

function spawnParticles(S, x, y, color, count = 8, speed = 180) {
  const particleScale =
    typeof window !== 'undefined' && window.GamesParkGraphics
      ? window.GamesParkGraphics.getProfile().particleScale
      : 1;
  const maxParticles = Math.max(16, Math.floor(160 * particleScale));
  const emitCount = Math.min(maxParticles, Math.max(1, Math.round(count * particleScale)));
  if (S.particles.length + emitCount > maxParticles) {
    S.particles.splice(0, S.particles.length + emitCount - maxParticles);
  }
  for (let i = 0; i < emitCount; i++) {
    const a = (i / emitCount) * Math.PI * 2 + (i % 2) * 0.25;
    const sp = speed * (0.55 + (i % 3) * 0.25);
    S.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 70,
      size: 4 + (i % 3) * 2,
      color,
      age: 0,
      maxAge: 0.48 + (i % 3) * 0.12,
      gravity: 560,
    });
  }
}

function awardCoin(S, x, y) {
  S.coins += 1;
  S.score += 100;
  S.events.push({ kind: 'coin', x, y });
  if (S.coins >= 100) {
    S.coins -= 100;
    S.lives += 1;
    S.events.push({ kind: '1up' });
    addPopup(S, x, y - 14, '1-UP!', '#4aff80');
  }
}

function awardScore(S, pts, x, y, color = '#fff2a8') {
  S.score += pts;
  addPopup(S, x, y, `+${pts}`, color);
}

function tileAt(S, tx, ty) {
  if (ty < 0) return T.EMPTY;
  if (ty >= VIEW_ROWS) return T.EMPTY;
  if (tx < 0 || tx >= S.level.width) return T.HARD;
  return S.grid[ty][tx];
}

function setTile(S, tx, ty, val) {
  if (tx >= 0 && tx < S.level.width && ty >= 0 && ty < VIEW_ROWS) {
    S.grid[ty][tx] = val;
  }
}

function bumpTile(S, tx, ty) {
  const tile = tileAt(S, tx, ty);
  if (!isBumpableTile(tile)) return;

  const px = tx * TILE + TILE * 0.5;
  const py = ty * TILE;
  S.bumps.push({ tx, ty, age: 0, maxAge: 0.18 });

  // Damage any enemy standing directly on top of the bumped block!
  for (const e of S.enemies) {
    if (!e.alive || e.type === 'thwomp' || e.type === 'bowser' || e.type === 'piranha') continue;
    if (rectsOverlap(e.x, e.y, e.w, e.h, tx * TILE - 4, ty * TILE - 18, TILE + 8, 22)) {
      e.alive = false;
      awardScore(S, 200, e.x + e.w / 2, e.y);
      spawnParticles(S, e.x + e.w / 2, e.y + e.h / 2, '#ffd53d', 8, 200);
      S.events.push({ kind: 'stomp' });
    }
  }

  if (tile === T.Q_COIN) {
    setTile(S, tx, ty, T.USED);
    awardCoin(S, px, py - 8);
    spawnParticles(S, px, py - 10, '#ffd53d', 6, 150);
    addPopup(S, px, py - 24, '+100', '#ffd53d');
  } else if (tile === T.Q_POWER) {
    setTile(S, tx, ty, T.USED);
    const kind = S.player.power === 'small' ? 'mushroom' : 'flower';
    S.items.push({
      id: S.nextId++,
      kind,
      x: tx * TILE + 4,
      y: ty * TILE - 32,
      vx: kind === 'mushroom' ? 112 : 0,
      vy: -120,
      w: 32,
      h: 32,
      alive: true,
    });
    S.events.push({ kind: 'powerup_spawn' });
  } else if (tile === T.Q_STAR) {
    setTile(S, tx, ty, T.USED);
    S.items.push({
      id: S.nextId++,
      kind: 'star',
      x: tx * TILE + 4,
      y: ty * TILE - 34,
      vx: 145,
      vy: -340,
      w: 32,
      h: 32,
      alive: true,
    });
    S.events.push({ kind: 'powerup_spawn' });
  } else if (tile === T.Q_1UP) {
    setTile(S, tx, ty, T.USED);
    S.items.push({
      id: S.nextId++,
      kind: '1up',
      x: tx * TILE + 4,
      y: ty * TILE - 32,
      vx: 108,
      vy: -120,
      w: 32,
      h: 32,
      alive: true,
    });
    S.events.push({ kind: 'powerup_spawn' });
  } else if (tile === T.BRICK) {
    if (S.player.power !== 'small') {
      setTile(S, tx, ty, T.EMPTY);
      S.score += 50;
      S.events.push({ kind: 'brick_break' });
      spawnParticles(S, px, py + 16, S.level.theme.brickMain, 10, 260);
    } else {
      S.events.push({ kind: 'bump' });
    }
  }
}

function hurtPlayer(S) {
  const p = S.player;
  if (p.dead || p.invuln > 0 || p.starTimer > 0 || S.status !== 'playing') return;
  if (p.power === 'fire') {
    p.power = 'big';
    p.invuln = 1.9;
    S.shake = 7;
    S.events.push({ kind: 'power_down' });
    spawnParticles(S, p.x + p.w / 2, p.y + p.h / 2, '#ff6b4a', 10, 180);
  } else if (p.power === 'big') {
    p.power = 'small';
    p.y += 20;
    p.h = 34;
    p.invuln = 1.9;
    S.shake = 7;
    S.events.push({ kind: 'power_down' });
    spawnParticles(S, p.x + p.w / 2, p.y + p.h / 2, '#ff4558', 10, 180);
  } else {
    killPlayer(S);
  }
}

function killPlayer(S) {
  const p = S.player;
  if (p.dead) return;
  p.dead = true;
  p.deathTimer = 1.5;
  p.vx = 0;
  p.vy = -480;
  p.bounceAir = false;
  S.lives -= 1;
  S.shake = 9;
  S.events.push({ kind: 'die', livesLeft: S.lives });
}

const HEAD_CORNER_NUDGE_PX = 8;
const LEDGE_LIP_STEP_PX = 6;

function tryAirborneLedgeStepUp(S, ent, col, bot) {
  if (ent.onGround || ent.vy < -220) return false;
  const footPen = ent.y + ent.h - bot * TILE;
  if (footPen <= 0 || footPen > LEDGE_LIP_STEP_PX) return false;
  const above = tileAt(S, col, bot - 1);
  if (isSolidTile(above) || above === T.SPIKE) return false;
  const newY = bot * TILE - ent.h;
  if (newY < 0) return false;
  const checkLeft = Math.floor(ent.x / TILE);
  const checkRight = Math.floor((ent.x + ent.w) / TILE);
  const checkTop = Math.floor(newY / TILE);
  const checkBot = Math.floor((newY + ent.h - 3) / TILE);
  for (let ty = checkTop; ty <= checkBot; ty++) {
    for (let tx = checkLeft; tx <= checkRight; tx++) {
      if (isSolidTile(tileAt(S, tx, ty))) return false;
    }
  }
  ent.y = newY;
  if (ent.vy > 0) ent.vy = 0;
  return true;
}

function resolveEntityTilesX(S, ent, isPlayer = false) {
  const top = Math.floor((ent.y + 3) / TILE);
  const bot = Math.floor((ent.y + ent.h - 3) / TILE);
  if (ent.vx > 0) {
    const right = Math.floor((ent.x + ent.w) / TILE);
    for (let ty = top; ty <= bot; ty++) {
      if (isSolidTile(tileAt(S, right, ty))) {
        if (isPlayer && ty === bot && tryAirborneLedgeStepUp(S, ent, right, bot)) {
          return -1;
        }
        ent.x = right * TILE - ent.w - 0.01;
        if (isPlayer) ent.wallDir = 1;
        return right;
      }
    }
  } else if (ent.vx < 0) {
    const left = Math.floor(ent.x / TILE);
    for (let ty = top; ty <= bot; ty++) {
      if (isSolidTile(tileAt(S, left, ty))) {
        if (isPlayer && ty === bot && tryAirborneLedgeStepUp(S, ent, left, bot)) {
          return -1;
        }
        ent.x = (left + 1) * TILE + 0.01;
        if (isPlayer) ent.wallDir = -1;
        return left;
      }
    }
  }
  return -1;
}

function resolveEntityTilesY(S, ent, isPlayer = false) {
  const left = Math.floor((ent.x + 3) / TILE);
  const right = Math.floor((ent.x + ent.w - 3) / TILE);
  ent.onGround = false;
  if (isPlayer) ent.onIce = false;

  if (ent.vy >= 0) {
    const prevBot = ent.y + ent.h - ent.vy * (1 / 60);
    const bot = Math.floor((ent.y + ent.h) / TILE);
    for (let tx = left; tx <= right; tx++) {
      const tile = tileAt(S, tx, bot);
      if (isSolidTile(tile)) {
        ent.y = bot * TILE - ent.h;
        ent.vy = 0;
        ent.onGround = true;
        if (isPlayer && tile === T.ICE) ent.onIce = true;
        if (isPlayer && tile === T.BOUNCE) {
          ent.vy = PHYS.BOUNCE_VEL;
          ent.onGround = false;
          ent.groundPounding = false;
          ent.bounceAir = true;
          S.bumps.push({ tx, ty: bot, age: 0, maxAge: 0.22 });
          S.events.push({ kind: 'bounce' });
          spawnParticles(S, ent.x + ent.w / 2, bot * TILE, '#ffd53d', 8, 160);
        }
        return bot;
      }
      if (isOneWayTile(tile) && prevBot <= bot * TILE + 8) {
        ent.y = bot * TILE - ent.h;
        ent.vy = 0;
        ent.onGround = true;
        return bot;
      }
    }
  } else if (ent.vy < 0) {
    const top = Math.floor(ent.y / TILE);
    // Classic upward corner-correction (head nudge) when only an outer edge grazes a solid corner
    if (isPlayer && right === left + 1) {
      const leftSolid = isSolidTile(tileAt(S, left, top));
      const rightSolid = isSolidTile(tileAt(S, right, top));
      if (leftSolid !== rightSolid) {
        const centerTx = Math.floor((ent.x + ent.w / 2) / TILE);
        const bodyBot = Math.floor((ent.y + ent.h - 3) / TILE);
        const maxX = S.level.width * TILE - ent.w - 4;
        if (rightSolid && centerTx === left) {
          const clip = (ent.x + ent.w - 3) - right * TILE;
          const newX = right * TILE - ent.w - 0.01;
          if (clip >= 0 && clip <= HEAD_CORNER_NUDGE_PX && newX >= 4) {
            let clear = true;
            for (let ty = top; ty <= bodyBot; ty++) {
              if (isSolidTile(tileAt(S, left, ty))) { clear = false; break; }
            }
            if (clear) {
              ent.x = newX;
              return -1;
            }
          }
        } else if (leftSolid && centerTx === right) {
          const clip = (left + 1) * TILE - (ent.x + 3);
          const newX = (left + 1) * TILE + 0.01;
          if (clip >= 0 && clip <= HEAD_CORNER_NUDGE_PX && newX <= maxX) {
            let clear = true;
            for (let ty = top; ty <= bodyBot; ty++) {
              if (isSolidTile(tileAt(S, right, ty))) { clear = false; break; }
            }
            if (clear) {
              ent.x = newX;
              return -1;
            }
          }
        }
      }
    }
    for (let tx = left; tx <= right; tx++) {
      const tile = tileAt(S, tx, top);
      if (isSolidTile(tile)) {
        ent.y = (top + 1) * TILE + 0.01;
        ent.vy = 0;
        if (isPlayer) {
          ent.bounceAir = false;
          // Bump the tile closest to player center X
          const centerTx = Math.floor((ent.x + ent.w / 2) / TILE);
          if (isBumpableTile(tileAt(S, centerTx, top))) bumpTile(S, centerTx, top);
          else bumpTile(S, tx, top);
        }
        return top;
      }
    }
  }
  return -1;
}

export function stepSimulation(S, input = {}, dt = 1 / 60) {
  S.events = [];
  S.elapsedSec += dt;
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 28);

  // Advance VFX even during stage clear / victory celebrations
  S.bumps = S.bumps.filter((b) => { b.age += dt; return b.age < b.maxAge; });
  S.particles = S.particles.filter((pt) => {
    pt.age += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += (pt.gravity ?? 500) * dt;
    return pt.age < pt.maxAge;
  });
  S.popups = S.popups.filter((pp) => {
    pp.age += dt;
    pp.y -= 42 * dt;
    return pp.age < pp.maxAge;
  });

  // Boss Lava Bridge dramatic collapse sequence!
  if (S.bridgeCollapseX >= 0) {
    S.bridgeCollapseTimer -= dt;
    if (S.bridgeCollapseTimer <= 0) {
      S.bridgeCollapseTimer = 0.045;
      if (S.bridgeCollapseX >= 118) {
        setTile(S, S.bridgeCollapseX, 11, T.EMPTY);
        spawnParticles(S, S.bridgeCollapseX * TILE + 20, 11 * TILE, '#ff7a2e', 5, 180);
        S.bridgeCollapseX -= 1;
      } else {
        S.bridgeCollapseX = -1;
      }
    }
  }

  if (S.status === 'stage_clear') {
    S.stageClearTimer -= dt;
    const p = S.player;
    if (p.flagSlide) {
      p.y = Math.min(12 * TILE - p.h + TILE, p.y + 220 * dt);
      if (p.y >= 12 * TILE - p.h + TILE) p.flagSlide = false;
    } else if (S.level.goal.type === 'flagpole' && p.x < S.level.goal.castleX) {
      p.x += 125 * dt;
      p.facing = 1;
      p.animFrame += dt * 10;
    }
    if (S.stageClearTimer <= 0) {
      if (S.worldIndex + 1 < TOTAL_WORLDS) {
        loadWorldIntoState(S, S.worldIndex + 1, { keepCheckpoint: false, preservePower: true });
      } else {
        S.status = 'won';
        S.events.push({ kind: 'campaign_won', score: S.score });
      }
    }
    return S.events;
  }

  if (S.status !== 'playing') return S.events;

  const p = S.player;

  // Handle death bounce & respawn/game-over
  if (p.dead) {
    p.deathTimer -= dt;
    p.y += p.vy * dt;
    p.vy += 1500 * dt;
    if (p.deathTimer <= 0) {
      if (S.lives > 0) {
        loadWorldIntoState(S, S.worldIndex, { keepCheckpoint: true, preservePower: false });
      } else {
        S.status = 'lost';
        S.events.push({ kind: 'game_over', score: S.score });
      }
    }
    return S.events;
  }

  // Stage countdown clock
  S.timeSec = Math.max(0, S.timeSec - dt * 0.7);
  if (S.timeSec <= 0) {
    killPlayer(S);
    return S.events;
  }

  // Update moving platforms FIRST so riding player/enemies move cleanly with them
  for (const plat of S.platforms) {
    plat.prevX = plat.x;
    plat.prevY = plat.y;
    plat.phase += dt * plat.speed;
    const wave = Math.sin(plat.phase);
    plat.x = plat.baseX + plat.dx * 0.5 * (1 + wave);
    plat.y = plat.baseY + plat.dy * 0.5 * (1 + wave);
  }

  // Update player timers
  if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
  if (p.starTimer > 0) p.starTimer = Math.max(0, p.starTimer - dt);
  if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);

  const left = Boolean(input.left);
  const right = Boolean(input.right);
  const down = Boolean(input.down);
  const jump = Boolean(input.jump);
  const run = Boolean(input.run);
  const fire = Boolean(input.fire || input.run);

  const jumpJustPressed = jump && !p.prevJump;
  const fireJustPressed = fire && !p.prevFire;
  p.prevJump = jump;
  p.prevFire = fire;
  p.jumpHeld = jump;

  if (jumpJustPressed) p.jumpBuf = PHYS.JUMP_BUFFER;
  else if (p.jumpBuf > 0) p.jumpBuf = Math.max(0, p.jumpBuf - dt);

  if (p.onGround) {
    p.coyote = PHYS.COYOTE_TIME;
    p.stompChain = 0;
    p.groundPounding = false;
    p.bounceAir = false;
  } else if (p.coyote > 0) {
    p.coyote = Math.max(0, p.coyote - dt);
  }

  // Horizontal Movement
  const maxSpd = (run ? PHYS.RUN_MAX : PHYS.WALK_MAX) * (p.starTimer > 0 ? PHYS.STAR_BONUS : 1);
  const accel = p.onGround ? (p.onIce ? PHYS.ACCEL_GROUND * 0.42 : PHYS.ACCEL_GROUND) : PHYS.ACCEL_AIR;
  const decel = p.onGround ? (p.onIce ? PHYS.DECEL_ICE : PHYS.DECEL_GROUND) : 260;

  p.crouching = down && p.onGround;
  p.skidding = false;

  if (left && !right && !p.crouching) {
    if (p.vx > 70 && p.onGround) {
      p.skidding = true;
      p.vx = Math.max(0, p.vx - PHYS.SKID_DECEL * dt);
      if (Math.floor(S.elapsedSec * 30) % 3 === 0) {
        spawnParticles(S, p.x + p.w / 2, p.y + p.h, '#eef6ff', 1, 55);
      }
    } else {
      p.vx = Math.max(-maxSpd, p.vx - accel * dt);
    }
    p.facing = -1;
  } else if (right && !left && !p.crouching) {
    if (p.vx < -70 && p.onGround) {
      p.skidding = true;
      p.vx = Math.min(0, p.vx + PHYS.SKID_DECEL * dt);
      if (Math.floor(S.elapsedSec * 30) % 3 === 0) {
        spawnParticles(S, p.x + p.w / 2, p.y + p.h, '#eef6ff', 1, 55);
      }
    } else {
      p.vx = Math.min(maxSpd, p.vx + accel * dt);
    }
    p.facing = 1;
  } else {
    if (Math.abs(p.vx) <= decel * dt) p.vx = 0;
    else p.vx -= Math.sign(p.vx) * decel * dt;
  }

  // Ground-Pound if Down tapped mid-air while falling
  if (down && !p.onGround && p.vy > -120 && !p.groundPounding && !p.wallDir) {
    p.groundPounding = true;
    p.bounceAir = false;
    p.vx *= 0.25;
    p.vy = 620;
    S.events.push({ kind: 'bump' });
  }

  // Jump (Coyote + Buffer + Wall-Jump!)
  if (p.jumpBuf > 0) {
    if (p.coyote > 0) {
      const runBonus = Math.abs(p.vx) > PHYS.WALK_MAX * 0.9 ? PHYS.RUN_JUMP_BONUS : 0;
      p.vy = PHYS.JUMP_VEL + runBonus;
      p.onGround = false;
      p.bounceAir = false;
      p.coyote = 0;
      p.jumpBuf = 0;
      S.events.push({ kind: 'jump', big: p.power !== 'small' });
      spawnParticles(S, p.x + p.w / 2, p.y + p.h, '#ffffff', 4, 80);
    } else if (p.wallDir !== 0 && !p.onGround) {
      // Modern Mario Wall-Jump!
      p.vx = -p.wallDir * PHYS.WALL_JUMP_X;
      p.vy = PHYS.WALL_JUMP_Y;
      p.facing = -p.wallDir;
      p.wallDir = 0;
      p.bounceAir = false;
      p.jumpBuf = 0;
      S.events.push({ kind: 'jump', big: true });
      spawnParticles(S, p.x + p.w / 2, p.y + p.h / 2, '#d8f4ff', 6, 110);
    }
  }

  // Fireball Launch (Fire Flower Form)
  if (fireJustPressed && p.power === 'fire' && p.fireCooldown <= 0 && S.fireballs.length < 2) {
    p.fireCooldown = 0.22;
    S.fireballs.push({
      id: S.nextId++,
      x: p.facing > 0 ? p.x + p.w : p.x - 14,
      y: p.y + 18,
      vx: p.facing * PHYS.FIREBALL_SPEED,
      vy: 90,
      w: 14,
      h: 14,
      bounces: 0,
      alive: true,
    });
    S.events.push({ kind: 'fireball' });
  }

  // Gravity & Variable Jump Arc
  if (p.vy >= 0 || p.onGround) p.bounceAir = false;
  let grav = p.vy < 0
    ? (jump || p.bounceAir ? PHYS.GRAVITY_UP : PHYS.GRAVITY_HOLD_CUT)
    : PHYS.GRAVITY_DOWN;
  p.vy = Math.min(PHYS.MAX_FALL, p.vy + grav * dt);

  // Move X & Resolve Solid Tiles
  p.wallDir = 0;
  p.x += p.vx * dt;
  if (p.x < 4) { p.x = 4; p.vx = 0; }
  const maxX = S.level.width * TILE - p.w - 4;
  if (p.x > maxX) { p.x = maxX; p.vx = 0; }
  if (resolveEntityTilesX(S, p, true) !== -1) {
    p.vx = 0;
    // Wall-slide damping when holding into wall mid-air
    if (!p.onGround && p.vy > PHYS.WALL_SLIDE_MAX && ((p.wallDir === 1 && right) || (p.wallDir === -1 && left))) {
      p.vy = PHYS.WALL_SLIDE_MAX;
    } else {
      p.wallDir = 0;
    }
  }

  // Move Y & Resolve Solid Tiles
  const prevY = p.y;
  p.y += p.vy * dt;
  resolveEntityTilesY(S, p, true);

  // Moving Platform Landing & Carry
  for (const plat of S.platforms) {
    const prevBot = prevY + p.h;
    const curBot = p.y + p.h;
    if (
      p.vy >= 0 &&
      p.x + p.w > plat.x + 2 &&
      p.x < plat.x + plat.w - 2 &&
      prevBot <= plat.prevY + 10 &&
      curBot >= plat.y - 2
    ) {
      p.y = plat.y - p.h;
      p.vy = 0;
      p.onGround = true;
      p.x += plat.x - plat.prevX;
    }
  }

  // Ground-pound brick break on landing
  if (p.onGround && p.groundPounding) {
    p.groundPounding = false;
    S.shake = 5;
    const underTy = Math.floor((p.y + p.h + 2) / TILE);
    const underTx = Math.floor((p.x + p.w / 2) / TILE);
    if (tileAt(S, underTx, underTy) === T.BRICK && p.power !== 'small') {
      setTile(S, underTx, underTy, T.EMPTY);
      spawnParticles(S, underTx * TILE + 20, underTy * TILE + 12, S.level.theme.brickMain, 8, 220);
      S.events.push({ kind: 'brick_break' });
    }
  }

  // Animation stride phase
  if (p.onGround && Math.abs(p.vx) > 15) {
    p.animFrame += (Math.abs(p.vx) / 140) * dt * 7;
  } else if (p.onGround) {
    p.animFrame = 0;
  }

  // Collect Floating Coins & Check Hazards (Lava, Water, Spikes) + Warp Pipes
  const tLeft = Math.floor((p.x + 2) / TILE);
  const tRight = Math.floor((p.x + p.w - 2) / TILE);
  const tTop = Math.floor((p.y + 2) / TILE);
  const tBot = Math.floor((p.y + p.h - 2) / TILE);
  for (let ty = tTop; ty <= tBot; ty++) {
    for (let tx = tLeft; tx <= tRight; tx++) {
      const tile = tileAt(S, tx, ty);
      if (tile === T.COIN) {
        setTile(S, tx, ty, T.EMPTY);
        awardCoin(S, tx * TILE + 20, ty * TILE + 20);
        spawnParticles(S, tx * TILE + 20, ty * TILE + 20, '#ffd53d', 5, 110);
      } else if (tile === T.LAVA || tile === T.WATER) {
        killPlayer(S);
        return S.events;
      } else if (tile === T.SPIKE) {
        hurtPlayer(S);
      }
    }
  }

  // Pit Fall Death
  if (p.y > WORLD_H + 56) {
    killPlayer(S);
    return S.events;
  }

  // Secret Warp Pipe Entry / Exit (Down on WARP or EXIT pipe!)
  if (down && p.onGround) {
    const footTy = Math.floor((p.y + p.h + 4) / TILE);
    const centerTx = Math.floor((p.x + p.w / 2) / TILE);
    const under = tileAt(S, centerTx, footTy);
    if (!S.inBonus && (under === T.WARP_TL || under === T.WARP_TR)) {
      enterBonusRoom(S);
      return S.events;
    }
    if (S.inBonus && (under === T.EXIT_TL || under === T.EXIT_TR)) {
      exitBonusRoom(S);
      return S.events;
    }
  }

  // Mid-level Checkpoint Activation
  if (!S.inBonus && !S.checkpointReached && S.level.checkpointX && p.x >= S.level.checkpointX) {
    S.checkpointReached = true;
    S.score += 500;
    S.events.push({ kind: 'checkpoint' });
    addPopup(S, S.level.checkpointX, 9 * TILE, 'CHECKPOINT!', '#4dff9b');
  }

  // Update Bullet Bill Cannons
  for (const can of S.cannons) {
    can.timer -= dt;
    const dist = Math.abs(p.x - can.x);
    if (can.timer <= 0 && dist > 100 && dist < 720) {
      can.timer = can.interval;
      const dir = p.x < can.x ? -1 : 1;
      S.enemies.push({
        id: S.nextId++,
        type: 'bullet',
        x: can.x + (dir > 0 ? TILE : -34),
        y: can.y + 4,
        vx: dir * 245,
        vy: 0,
        w: 34,
        h: 28,
        dir,
        alive: true,
        squashed: 0,
        state: 'fly',
        timer: 0,
        onGround: false,
      });
      S.events.push({ kind: 'cannon' });
      spawnParticles(S, can.x + (dir > 0 ? TILE : 0), can.y + 18, '#e8eef7', 6, 120);
    }
  }

  // Update Rotating Firebars (World 8)
  for (const fb of S.firebars) {
    fb.angle += fb.speed * dt;
    for (let i = 1; i <= fb.orbs; i++) {
      const ox = fb.x + Math.cos(fb.angle) * (i * 22);
      const oy = fb.y + Math.sin(fb.angle) * (i * 22);
      if (rectsOverlap(p.x + 3, p.y + 3, p.w - 6, p.h - 6, ox - 8, oy - 8, 16, 16)) {
        hurtPlayer(S);
      }
    }
  }

  // Update Power-Up Items
  for (const it of S.items) {
    if (!it.alive) continue;
    if (it.kind === 'mushroom' || it.kind === '1up' || it.kind === 'star') {
      it.vy = Math.min(600, it.vy + 1450 * dt);
      it.x += it.vx * dt;
      if (resolveEntityTilesX(S, it) !== -1) it.vx = -it.vx;
      it.y += it.vy * dt;
      if (resolveEntityTilesY(S, it) !== -1 && it.kind === 'star') {
        it.vy = -380; // Bouncy Super Star!
      }
    }
    if (rectsOverlap(p.x, p.y, p.w, p.h, it.x, it.y, it.w, it.h)) {
      it.alive = false;
      if (it.kind === 'mushroom') {
        if (p.power === 'small') {
          p.power = 'big';
          p.y -= 20;
          p.h = 54;
        }
        awardScore(S, 1000, p.x + p.w / 2, p.y - 10, '#ff8596');
        S.events.push({ kind: 'powerup' });
        spawnParticles(S, p.x + p.w / 2, p.y + p.h / 2, '#ff4d6d', 12, 200);
      } else if (it.kind === 'flower') {
        if (p.power === 'small') {
          p.y -= 20;
          p.h = 54;
        }
        p.power = 'fire';
        awardScore(S, 1000, p.x + p.w / 2, p.y - 10, '#ffae42');
        S.events.push({ kind: 'powerup' });
        spawnParticles(S, p.x + p.w / 2, p.y + p.h / 2, '#ff982b', 14, 220);
      } else if (it.kind === 'star') {
        p.starTimer = 10.0;
        awardScore(S, 1000, p.x + p.w / 2, p.y - 10, '#ffe566');
        S.events.push({ kind: 'star_power' });
        spawnParticles(S, p.x + p.w / 2, p.y + p.h / 2, '#ffd53d', 18, 260);
      } else if (it.kind === '1up') {
        S.lives += 1;
        addPopup(S, p.x + p.w / 2, p.y - 14, '1-UP!', '#4aff80');
        S.events.push({ kind: '1up' });
      }
    }
  }
  S.items = S.items.filter((i) => i.alive && i.y < WORLD_H + 80);

  // Update Player Fireballs
  for (const fb of S.fireballs) {
    if (!fb.alive) continue;
    fb.vy = Math.min(620, fb.vy + 1600 * dt);
    fb.x += fb.vx * dt;
    if (resolveEntityTilesX(S, fb) !== -1) {
      fb.alive = false;
      spawnParticles(S, fb.x, fb.y, '#ff8e3c', 6, 130);
      continue;
    }
    fb.y += fb.vy * dt;
    if (resolveEntityTilesY(S, fb) !== -1) {
      fb.vy = PHYS.FIREBALL_BOUNCE;
      fb.bounces += 1;
      if (fb.bounces > 5) fb.alive = false;
    }
    if (Math.abs(fb.x - p.x) > 900 || fb.y > WORLD_H + 40) fb.alive = false;

    // Fireball vs Enemies
    for (const e of S.enemies) {
      if (!e.alive || e.squashed > 0 || !fb.alive) continue;
      if (e.type === 'thwomp') continue;
      if (rectsOverlap(fb.x, fb.y, fb.w, fb.h, e.x, e.y, e.w, e.h)) {
        fb.alive = false;
        if (e.type === 'buzzy') {
          // Buzzy Beetle shells deflect fireballs!
          S.events.push({ kind: 'bump' });
          spawnParticles(S, fb.x, fb.y, '#9be2ff', 6, 140);
        } else if (e.type === 'bowser') {
          e.hp -= 1;
          e.hitFlash = 0.25;
          S.events.push({ kind: 'boss_hit' });
          spawnParticles(S, fb.x, fb.y, '#ff9f43', 10, 200);
          if (e.hp <= 0) {
            e.alive = false;
            awardScore(S, 5000, e.x + e.w / 2, e.y, '#ffd53d');
            S.events.push({ kind: 'boss_defeat' });
            spawnParticles(S, e.x + e.w / 2, e.y + e.h / 2, '#ff6b35', 28, 320);
          }
        } else {
          e.alive = false;
          awardScore(S, 200, e.x + e.w / 2, e.y);
          S.events.push({ kind: 'stomp' });
          spawnParticles(S, e.x + e.w / 2, e.y + e.h / 2, '#ff8e3c', 10, 190);
        }
      }
    }
  }
  S.fireballs = S.fireballs.filter((f) => f.alive);

  // Update Enemy Flames (Bowser breath)
  for (const ef of S.enemyFlames) {
    if (!ef.alive) continue;
    ef.x += ef.vx * dt;
    ef.y += ef.vy * dt;
    ef.age += dt;
    if (ef.age > 3.6) ef.alive = false;
    if (rectsOverlap(p.x + 4, p.y + 4, p.w - 8, p.h - 8, ef.x, ef.y, ef.w, ef.h)) {
      ef.alive = false;
      hurtPlayer(S);
    }
  }
  S.enemyFlames = S.enemyFlames.filter((f) => f.alive);

  // Update Enemies
  for (const e of S.enemies) {
    if (!e.alive) continue;
    if (e.squashed > 0) {
      e.squashed -= dt;
      if (e.squashed <= 0) e.alive = false;
      continue;
    }

    // Only simulate enemies near viewport (prevents off-screen enemies falling into pits early!)
    const distToPlayer = Math.abs(e.x - p.x);
    if (e.type !== 'bowser' && e.type !== 'bullet' && distToPlayer > 780) continue;

    if (e.type === 'piranha') {
      e.timer -= dt;
      const playerOnPipe = Math.abs((p.x + p.w / 2) - (e.x + e.w / 2)) < 54;
      if (e.state === 'hidden') {
        if (e.timer <= 0 && !playerOnPipe) { e.state = 'rising'; e.timer = 0.7; }
      } else if (e.state === 'rising') {
        e.y = Math.max(e.baseY - e.h + 4, e.y - 68 * dt);
        if (e.y <= e.baseY - e.h + 4) { e.state = 'up'; e.timer = 1.45; }
      } else if (e.state === 'up') {
        if (e.timer <= 0) e.state = 'sinking';
      } else if (e.state === 'sinking') {
        e.y = Math.min(e.baseY + 8, e.y + 68 * dt);
        if (e.y >= e.baseY + 8) { e.state = 'hidden'; e.timer = 1.6; }
      }
    } else if (e.type === 'paratroopa') {
      e.timer += dt;
      e.x += e.vx * dt;
      e.y = e.baseY + Math.sin(e.timer * 3.2) * 58;
      if (Math.abs(e.x - e.baseX) > 120) e.vx = -e.vx;
      e.dir = Math.sign(e.vx) || -1;
    } else if (e.type === 'cheep') {
      e.timer -= dt;
      if (e.state === 'swim') {
        if (e.timer <= 0 && distToPlayer < 460) {
          e.state = 'leap';
          e.y = 14 * TILE;
          e.vy = -660;
          e.vx = p.x < e.x ? -95 : 95;
          e.dir = Math.sign(e.vx);
        }
      } else {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.vy += 1250 * dt;
        if (e.y > 14.5 * TILE) {
          e.state = 'swim';
          e.x = e.baseX;
          e.timer = 1.8;
        }
      }
    } else if (e.type === 'bullet') {
      e.x += e.vx * dt;
      if (distToPlayer > 980) e.alive = false;
    } else if (e.type === 'thwomp') {
      if (e.state === 'idle') {
        if (Math.abs((p.x + p.w / 2) - (e.x + e.w / 2)) < 88 && p.y > e.y) {
          e.state = 'slam';
          e.vy = 540;
        }
      } else if (e.state === 'slam') {
        e.y += e.vy * dt;
        if (resolveEntityTilesY(S, e) !== -1) {
          e.state = 'rest';
          e.timer = 0.85;
          S.shake = 6;
          S.events.push({ kind: 'bump' });
          spawnParticles(S, e.x + e.w / 2, e.y + e.h, '#c2c8d6', 8, 130);
        }
      } else if (e.state === 'rest') {
        e.timer -= dt;
        if (e.timer <= 0) e.state = 'rise';
      } else if (e.state === 'rise') {
        e.y -= 130 * dt;
        if (e.y <= e.baseY) { e.y = e.baseY; e.state = 'idle'; }
      }
    } else if (e.type === 'bowser') {
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.vy = Math.min(680, e.vy + 1450 * dt);
      e.x += e.vx * dt;
      if (e.x < e.minX) { e.x = e.minX; e.vx = Math.abs(e.vx); }
      if (e.x > e.maxX) { e.x = e.maxX; e.vx = -Math.abs(e.vx); }
      e.dir = p.x < e.x ? -1 : 1;
      e.y += e.vy * dt;
      resolveEntityTilesY(S, e);
      if (e.y > WORLD_H + 30) {
        // Plunged into lava after bridge collapse!
        e.alive = false;
        awardScore(S, 5000, e.x + e.w / 2, 12 * TILE, '#ffd53d');
        S.events.push({ kind: 'boss_defeat' });
        spawnParticles(S, e.x + e.w / 2, 13 * TILE, '#ff5126', 24, 300);
        continue;
      }
      e.jumpTimer -= dt;
      if (e.jumpTimer <= 0 && e.onGround && !S.axeTaken) {
        e.vy = -490;
        e.jumpTimer = 2.4;
      }
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && distToPlayer < 640 && !S.axeTaken) {
        e.fireTimer = 2.05;
        S.enemyFlames.push({
          x: e.dir < 0 ? e.x - 16 : e.x + e.w,
          y: e.y + 22,
          vx: e.dir * 270,
          vy: ((p.y - e.y) * 0.25),
          w: 24,
          h: 16,
          age: 0,
          alive: true,
        });
        S.events.push({ kind: 'fireball' });
      }
    } else {
      // Standard walking / sliding shell enemies (goomba, koopa, buzzy, shell)
      e.vy = Math.min(680, e.vy + 1500 * dt);
      e.x += e.vx * dt;
      if (resolveEntityTilesX(S, e) !== -1) {
        e.vx = -e.vx;
        e.dir = Math.sign(e.vx) || -1;
        if (e.state === 'shell_slide') S.events.push({ kind: 'bump' });
      }
      e.y += e.vy * dt;
      resolveEntityTilesY(S, e);
      if (e.y > WORLD_H + 60) { e.alive = false; continue; }

      // Turn at pit edges for walking koopas (not sliding shells!)
      if (e.onGround && e.type === 'koopa' && e.state === 'walk') {
        const aheadX = e.vx > 0 ? e.x + e.w + 4 : e.x - 4;
        const aheadTx = Math.floor(aheadX / TILE);
        const footTy = Math.floor((e.y + e.h + 4) / TILE);
        if (!isSolidTile(tileAt(S, aheadTx, footTy)) && !isOneWayTile(tileAt(S, aheadTx, footTy))) {
          e.vx = -e.vx;
          e.dir = Math.sign(e.vx);
        }
      }

      // Sliding Shell hits other enemies for chain score combos!
      if (e.state === 'shell_slide') {
        for (const other of S.enemies) {
          if (other === e || !other.alive || other.squashed > 0) continue;
          if (other.type === 'thwomp' || other.type === 'bowser') continue;
          if (rectsOverlap(e.x, e.y, e.w, e.h, other.x, other.y, other.w, other.h)) {
            other.alive = false;
            e.shellCombo += 1;
            const table = [200, 400, 800, 1000, 2000];
            const pts = table[Math.min(table.length - 1, e.shellCombo - 1)];
            awardScore(S, pts, other.x + other.w / 2, other.y, '#6ff3ff');
            S.events.push({ kind: 'stomp' });
            spawnParticles(S, other.x + other.w / 2, other.y + other.h / 2, '#ffd53d', 9, 200);
          }
        }
      }
    }

    // Player vs Enemy Collision
    if (!e.alive || e.squashed > 0) continue;
    if (e.type === 'piranha' && e.state === 'hidden') continue;
    if (e.type === 'cheep' && e.state === 'swim') continue;

    if (rectsOverlap(p.x + 2, p.y + 2, p.w - 4, p.h - 2, e.x + 2, e.y + 2, e.w - 4, e.h - 4)) {
      // Star Power instant KO!
      if (p.starTimer > 0 && e.type !== 'thwomp') {
        e.alive = false;
        awardScore(S, 500, e.x + e.w / 2, e.y, '#ffe566');
        S.events.push({ kind: 'stomp' });
        spawnParticles(S, e.x + e.w / 2, e.y + e.h / 2, '#ffd53d', 12, 240);
        continue;
      }

      // Kicking a stationary shell safely from the side
      if (e.state === 'shell_idle') {
        e.state = 'shell_slide';
        e.shellCombo = 0;
        e.vx = (p.x + p.w / 2 < e.x + e.w / 2 ? 1 : -1) * PHYS.SHELL_SPEED;
        e.x += Math.sign(e.vx) * 10;
        S.events.push({ kind: 'kick' });
        awardScore(S, 200, e.x + e.w / 2, e.y);
        continue;
      }

      // Stomp detection (falling onto upper half of stompable enemy!)
      const stompable = e.type !== 'piranha' && e.type !== 'thwomp' && e.type !== 'bowser';
      const fallingOnto = p.vy > 0 && (p.y + p.h - p.vy * dt) <= e.y + e.h * 0.58;

      if (stompable && fallingOnto) {
        p.vy = jump ? PHYS.STOMP_HOLD_BOUNCE : PHYS.STOMP_BOUNCE;
        p.groundPounding = false;
        p.stompChain += 1;
        const pts = Math.min(1000, 100 * Math.pow(2, p.stompChain - 1));
        S.events.push({ kind: 'stomp' });

        if (e.type === 'goomba') {
          e.squashed = 0.28;
          e.vx = 0;
          awardScore(S, pts, e.x + e.w / 2, e.y);
          spawnParticles(S, e.x + e.w / 2, e.y + 16, '#ffd53d', 6, 150);
        } else if (e.type === 'paratroopa') {
          e.type = 'koopa';
          e.state = 'walk';
          e.vx = -80;
          awardScore(S, 200, e.x + e.w / 2, e.y);
          spawnParticles(S, e.x + e.w / 2, e.y + 10, '#ffffff', 8, 160);
        } else if (e.type === 'koopa' || e.type === 'buzzy') {
          if (e.state === 'shell_slide') {
            e.state = 'shell_idle';
            e.vx = 0;
          } else {
            e.state = 'shell_idle';
            e.vx = 0;
            e.h = 28;
            e.y += 14;
          }
          awardScore(S, 200, e.x + e.w / 2, e.y);
        } else if (e.type === 'bullet' || e.type === 'cheep') {
          e.alive = false;
          awardScore(S, 200, e.x + e.w / 2, e.y);
          spawnParticles(S, e.x + e.w / 2, e.y + 12, '#ffd53d', 8, 180);
        }
      } else {
        hurtPlayer(S);
      }
    }
  }
  S.enemies = S.enemies.filter((e) => e.alive);

  // Check Goal: Flagpole (Worlds 1-7) or Golden Axe Boss Bridge Collapse (World 8)
  if (!S.inBonus && S.level.goal.type === 'flagpole') {
    if (p.x + p.w >= S.level.goal.x - 10) {
      const heightFrac = Math.max(0, Math.min(1, 1 - (p.y / (12 * TILE))));
      const polePts = heightFrac > 0.8 ? 5000 : Math.round(400 + heightFrac * 2600);
      awardScore(S, polePts, S.level.goal.x, p.y, '#ffe566');
      S.status = 'stage_clear';
      S.stageClearTimer = 2.6;
      p.flagSlide = true;
      p.vx = 0;
      p.vy = 0;
      p.x = S.level.goal.x - p.w * 0.6;
      S.events.push({ kind: 'flagpole', score: polePts, worldIndex: S.worldIndex });
      // Celebratory fireworks!
      spawnParticles(S, S.level.goal.x + 80, 3 * TILE, '#ff4f79', 16, 260);
      spawnParticles(S, S.level.goal.x + 150, 4 * TILE, '#4ef2ff', 16, 260);
      spawnParticles(S, S.level.goal.x + 110, 2.5 * TILE, '#ffd53d', 16, 260);
    }
  } else if (!S.inBonus && S.level.goal.type === 'axe' && !S.axeTaken) {
    const g = S.level.goal;
    if (rectsOverlap(p.x, p.y, p.w, p.h, g.x - 20, g.y - 24, 48, 56)) {
      S.axeTaken = true;
      S.bridgeCollapseX = 138;
      S.bridgeCollapseTimer = 0.02;
      S.shake = 12;
      awardScore(S, 5000, g.x, g.y - 20, '#ffd53d');
      S.events.push({ kind: 'axe_chop' });
      S.status = 'stage_clear';
      S.stageClearTimer = 3.2;
      p.vx = 0;
      spawnParticles(S, g.x, g.y, '#ffd53d', 22, 280);
    }
  }

  const minCamX = typeof S.cameraMinX === 'number' ? S.cameraMinX : 0;
  const viewSpan = typeof S.viewW === 'number' && S.viewW > 320 ? S.viewW : 920;
  const anchorX = typeof S.cameraAnchorX === 'number' ? S.cameraAnchorX : 310;
  const maxCamX = Math.max(0, S.level.width * TILE - viewSpan);
  const targetCam = Math.max(minCamX, Math.min(maxCamX, p.x - anchorX + p.facing * 60));
  S.cameraX += (targetCam - S.cameraX) * Math.min(1, dt * 8.5);

  return S.events;
}

export function computeCampaignProgress(S) {
  if (S.status === 'won') return 1;
  const stageFrac = S.level ? Math.max(0, Math.min(1, S.player.x / Math.max(1, S.level.goal.x))) : 0;
  return Math.max(0, Math.min(1, (S.worldIndex + stageFrac) / TOTAL_WORLDS));
}
