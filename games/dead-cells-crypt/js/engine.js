// Dead Cells: Crypt Run — Seeded Procedural 4-Crypt Roguelite Physics & Combat Engine

export const FIXED_DT = 1 / 60;
export const TILE = 40;

export const CRYPT_BIOMES = [
  {
    id: 'prisoners-quarters',
    stage: 1,
    name: "Prisoners' Quarters",
    banner: "CRYPT 1 · PRISONERS' QUARTERS",
    skyTop: '#081a26',
    skyMid: '#185c72',
    skyLow: '#6cf0f8',
    fogTint: 'rgba(104, 244, 255, 0.22)',
    stoneDark: '#120a24',
    stoneMid: '#21143d',
    stoneRim: '#4b3678',
    torchColor: '#ff9d32',
    length: 2560,
  },
  {
    id: 'promenade-crypt',
    stage: 2,
    name: 'Promenade of the Crypt',
    banner: 'CRYPT 2 · PROMENADE OF THE CRYPT',
    skyTop: '#091f2a',
    skyMid: '#1e6e7d',
    skyLow: '#8bf8e6',
    fogTint: 'rgba(130, 250, 224, 0.2)',
    stoneDark: '#100c26',
    stoneMid: '#1d1842',
    stoneRim: '#3f518c',
    torchColor: '#ffb13d',
    length: 2800,
  },
  {
    id: 'ossuary-depths',
    stage: 3,
    name: 'Ossuary Depths',
    banner: 'CRYPT 3 · OSSUARY DEPTHS',
    skyTop: '#160b26',
    skyMid: '#3a1b54',
    skyLow: '#79d2e8',
    fogTint: 'rgba(148, 122, 240, 0.2)',
    stoneDark: '#12091e',
    stoneMid: '#26133a',
    stoneRim: '#6e3b82',
    torchColor: '#ff7b33',
    length: 2960,
  },
  {
    id: 'black-bridge',
    stage: 4,
    name: 'Black Bridge · Warden',
    banner: 'CRYPT 4 · ELITE WARDEN ARENA',
    skyTop: '#160718',
    skyMid: '#4c1438',
    skyLow: '#88e2f5',
    fogTint: 'rgba(255, 76, 112, 0.16)',
    stoneDark: '#120718',
    stoneMid: '#26102e',
    stoneRim: '#7a2f58',
    torchColor: '#ff5d38',
    length: 1480,
    isBoss: true,
  },
];

function createRng(seed) {
  let s = (Number(seed) || 4096) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function buildCryptStage(stageIdx, seed) {
  const biome = CRYPT_BIOMES[clamp(stageIdx, 0, CRYPT_BIOMES.length - 1)];
  const rng = createRng(seed + stageIdx * 7919);
  const floorY = 560;
  const worldH = 760;
  const worldW = biome.length;

  const solids = [];
  const bridges = [];
  const spikes = [];
  const torches = [];
  const props = []; // chains, cages, banners, pillars
  const enemies = [];
  const pickups = [];

  // Boundary walls
  solids.push({ x: -80, y: -200, w: 80, h: worldH + 400 });
  solids.push({ x: worldW, y: -200, w: 80, h: worldH + 400 });

  // Ceiling stone overhangs
  solids.push({ x: 0, y: -80, w: worldW, h: 120 });

  if (biome.isBoss) {
    // Black Bridge Boss Arena
    solids.push({ x: 0, y: floorY, w: worldW, h: 900 });
    // Two elevated wooden dodge bridges for avoiding shockwave slams
    bridges.push({ x: 240, y: floorY - 115, w: 220, h: 14 });
    bridges.push({ x: worldW - 460, y: floorY - 115, w: 220, h: 14 });
    bridges.push({ x: worldW * 0.5 - 120, y: floorY - 210, w: 240, h: 14 });

    for (let x = 140; x < worldW - 100; x += 220) {
      torches.push({ x, y: floorY - 140, phase: rng() * 6.28 });
      props.push({ type: 'banner', x: x + 70, y: 120, h: 110 });
      props.push({ type: 'chain', x: x - 40, y: 40, h: 170 + rng() * 90 });
    }
    // Pre-fight roast pickup on left bridge
    pickups.push({
      id: 'roast-boss',
      kind: 'food',
      x: 350,
      y: floorY - 146,
      vx: 0,
      vy: 0,
      value: 35,
      bob: rng() * 6,
    });
    // Elite Crypt Warden Boss
    enemies.push({
      id: 'elite-warden',
      kind: 'warden',
      x: worldW - 340,
      y: floorY - 104,
      w: 62,
      h: 104,
      vx: 0,
      vy: 0,
      facing: -1,
      hp: 420,
      maxHp: 420,
      state: 'idle',
      timer: 1.0,
      attackCd: 1.4,
      hurtFlash: 0,
      auraTimer: 0,
      onGround: true,
      patrolMin: 120,
      patrolMax: worldW - 140,
      cellsDrop: 24,
      scoreVal: 1800,
    });

    return {
      biome,
      stageIdx,
      worldW,
      worldH,
      floorY,
      spawn: { x: 140, y: floorY - 56 },
      portal: { x: worldW - 120, y: floorY - 106, w: 54, h: 106, locked: true },
      solids,
      bridges,
      spikes,
      torches,
      props,
      enemies,
      pickups,
    };
  }

  // Procedural multi-room crypt layout
  // Starting safe ledge
  let cursorX = 0;
  const startW = 360;
  solids.push({ x: cursorX, y: floorY, w: startW, h: 900 });
  torches.push({ x: 120, y: floorY - 120, phase: 0.4 });
  torches.push({ x: 290, y: floorY - 120, phase: 2.1 });
  props.push({ type: 'cage', x: 200, y: 40, h: 195 });
  props.push({ type: 'banner', x: 56, y: 125, h: 105 });
  // Welcoming cluster of glowing blue Cells right ahead of spawn
  pickups.push(
    { id: `intro-c1-${stageIdx}`, kind: 'cell', x: 245, y: floorY - 30, vx: 0, vy: 0, value: 1, bob: 0.2 },
    { id: `intro-c2-${stageIdx}`, kind: 'cell', x: 282, y: floorY - 46, vx: 0, vy: 0, value: 1, bob: 1.4 },
    { id: `intro-c3-${stageIdx}`, kind: 'cell', x: 318, y: floorY - 30, vx: 0, vy: 0, value: 1, bob: 2.6 }
  );
  cursorX += startW;

  let roomIdx = 0;
  while (cursorX < worldW - 460) {
    roomIdx++;
    const roll = rng();

    if (roll < 0.32 && roomIdx > 1) {
      // Spike pit chasm with overhanging stone ceiling block + suspended bridge
      const pitW = 160 + Math.floor(rng() * 3) * 40;
      const pitDepth = 64;
      solids.push({ x: cursorX, y: floorY + pitDepth, w: pitW, h: 900 });
      spikes.push({ x: cursorX + 6, y: floorY + pitDepth - 22, w: pitW - 12, h: 22 });
      // Elevated platform above spikes
      if (rng() < 0.72) {
        solids.push({
          x: cursorX + pitW * 0.25,
          y: floorY - 145 - Math.floor(rng() * 2) * 30,
          w: Math.max(96, pitW * 0.52),
          h: 44,
        });
      } else {
        bridges.push({ x: cursorX + 18, y: floorY - 24, w: pitW - 36, h: 14 });
      }
      props.push({ type: 'chain', x: cursorX + pitW * 0.5, y: 40, h: 180 + rng() * 80 });
      cursorX += pitW;
    }

    // Main stone chamber segment
    const segW = 320 + Math.floor(rng() * 4) * 80;
    const stepDelta = rng() < 0.4 ? (rng() < 0.5 ? -40 : 40) : 0;
    const segY = clamp(floorY + stepDelta, 480, 580);
    solids.push({ x: cursorX, y: segY, w: segW, h: worldH - segY + 700 });

    // Torches & atmospheric props
    torches.push({ x: cursorX + 70, y: segY - 125, phase: rng() * 6.28 });
    if (segW >= 420) {
      torches.push({ x: cursorX + segW - 90, y: segY - 125, phase: rng() * 6.28 });
    }
    if (rng() < 0.65) props.push({ type: 'chain', x: cursorX + segW * 0.35, y: 40, h: 160 + rng() * 110 });
    if (rng() < 0.5) props.push({ type: 'banner', x: cursorX + segW * 0.65, y: 110, h: 95 });
    if (rng() < 0.45) props.push({ type: 'cage', x: cursorX + segW * 0.5, y: 40, h: 185 + rng() * 40 });

    // Multi-level wooden bridges / crypt balconies
    if (segW >= 360) {
      const bY = segY - 110;
      const bW = Math.min(220, segW - 110);
      const bX = cursorX + 55;
      bridges.push({ x: bX, y: bY, w: bW, h: 14 });

      // Upper alcove or second tier
      if (rng() < 0.55) {
        bridges.push({ x: bX + 40, y: bY - 105, w: Math.max(110, bW - 50), h: 14 });
        if (rng() < 0.6) {
          pickups.push({
            id: `cell-${roomIdx}`,
            kind: 'cell',
            x: bX + bW * 0.5,
            y: bY - 134,
            vx: 0,
            vy: 0,
            value: 2,
            bob: rng() * 6,
          });
        }
      }
    }

    // Spawn 1–2 enemies on this chamber segment
    const count = segW >= 480 ? 2 : 1;
    for (let e = 0; e < count; e++) {
      const ex = cursorX + 110 + e * 180 + rng() * 60;
      const eRoll = rng();
      let kind = 'slasher';
      if (stageIdx >= 2 && eRoll > 0.72) kind = 'knight';
      else if (stageIdx >= 1 && eRoll > 0.52) kind = 'ghoul';
      else if (eRoll > 0.36) kind = 'archer';
      else if (eRoll > 0.2) kind = 'shield';

      const isTall = kind === 'knight' || kind === 'shield';
      const maxHp =
        kind === 'knight' ? 115 + stageIdx * 20 :
        kind === 'shield' ? 85 + stageIdx * 15 :
        kind === 'ghoul' ? 68 + stageIdx * 12 :
        kind === 'archer' ? 54 + stageIdx * 10 :
        64 + stageIdx * 12;

      enemies.push({
        id: `e-${stageIdx}-${roomIdx}-${e}`,
        kind,
        x: clamp(ex, cursorX + 50, cursorX + segW - 70),
        y: segY - (isTall ? 56 : 48),
        w: isTall ? 34 : 30,
        h: isTall ? 56 : 48,
        vx: 0,
        vy: 0,
        facing: -1,
        hp: maxHp,
        maxHp,
        state: 'patrol',
        timer: 0.4 + rng() * 0.8,
        attackCd: 0.9 + rng() * 0.6,
        hurtFlash: 0,
        onGround: true,
        patrolMin: cursorX + 24,
        patrolMax: cursorX + segW - 56,
        cellsDrop: kind === 'knight' ? 5 : kind === 'shield' ? 3 : 2,
        scoreVal: kind === 'knight' ? 340 : kind === 'shield' ? 240 : 180,
      });
    }

    // Mid-crypt Scroll of Power chest or food
    if (roomIdx === 2) {
      pickups.push({
        id: `scroll-${stageIdx}`,
        kind: 'scroll',
        x: cursorX + segW * 0.5,
        y: segY - 34,
        vx: 0,
        vy: 0,
        value: 1,
        bob: 0,
      });
    } else if (roomIdx === 4) {
      pickups.push({
        id: `food-${stageIdx}`,
        kind: 'food',
        x: cursorX + segW * 0.5,
        y: segY - 26,
        vx: 0,
        vy: 0,
        value: 30,
        bob: 1.5,
      });
    }

    cursorX += segW;
  }

  // Final Exit Sanctum platform
  const endW = Math.max(320, worldW - cursorX);
  solids.push({ x: cursorX, y: floorY, w: endW, h: 900 });
  torches.push({ x: cursorX + 90, y: floorY - 125, phase: 1.1 });
  torches.push({ x: worldW - 70, y: floorY - 125, phase: 4.2 });
  props.push({ type: 'banner', x: worldW - 170, y: 120, h: 110 });

  return {
    biome,
    stageIdx,
    worldW,
    worldH,
    floorY,
    spawn: { x: 110, y: floorY - 56 },
    portal: { x: worldW - 140, y: floorY - 106, w: 54, h: 106, locked: false },
    solids,
    bridges,
    spikes,
    torches,
    props,
    enemies,
    pickups,
  };
}

export function createGameState({ seed = 4096, stageIdx = 0 } = {}) {
  const startIdx = clamp(Math.floor(Number(stageIdx) || 0), 0, CRYPT_BIOMES.length - 1);
  const stage = buildCryptStage(startIdx, seed);
  const starterScrolls = startIdx;
  const maxHp = 100 + starterScrolls * 15;
  const dmgMult = Number((1 + starterScrolls * 0.25).toFixed(2));
  return {
    seed,
    status: 'playing', // 'playing' | 'victory' | 'gameover'
    stageIdx: startIdx,
    stage,
    score: 0,
    cells: 0,
    kills: 0,
    comboKills: 0,
    comboTimer: 0,
    elapsedSec: 0,
    hitstop: 0,
    shake: 0,
    victoryDelay: 0,
    cause: '',
    camera: { x: 0, y: 40 },
    player: {
      x: stage.spawn.x,
      y: stage.spawn.y,
      w: 26,
      h: 46,
      vx: 0,
      vy: 0,
      facing: 1,
      hp: maxHp,
      maxHp,
      dmgMult,
      onGround: false,
      wallDir: 0,
      coyoteTimer: 0,
      jumpBuf: 0,
      jumpsLeft: 2,
      rollTimer: 0,
      rollCd: 0,
      invulnTimer: 0,
      hurtFlash: 0,
      attackTimer: 0,
      attackCd: 0,
      comboStep: 0,
      comboWindow: 0,
      bowCd: 0,
      grenadeCd: 0,
      runCycle: 0,
      scarf: Array.from({ length: 6 }, () => ({ x: stage.spawn.x, y: stage.spawn.y + 12 })),
      afterimages: [],
    },
    slashes: [],
    projectiles: [],
    grenades: [],
    shockwaves: [],
    particles: [],
    floatTexts: [],
    prevInput: { jump: false, slash: false, bow: false, grenade: false, roll: false },
  };
}

function spawnParticles(S, x, y, count, color, speedMin, speedMax, lifeMin, lifeMax, gravity = 520, sizeMin = 2, sizeMax = 5) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = speedMin + Math.random() * (speedMax - speedMin);
    S.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 40,
      life: lifeMin + Math.random() * (lifeMax - lifeMin),
      maxLife: lifeMax,
      color,
      size: sizeMin + Math.random() * (sizeMax - sizeMin),
      gravity,
    });
  }
}

function spawnFloatText(S, x, y, text, color = '#ffffff', scale = 1) {
  S.floatTexts.push({ x, y, vy: -58, text, color, scale, life: 0.85, maxLife: 0.85 });
}

function resolveAxisSolids(ent, solids, bridges, dx, dy, dropThrough = false) {
  ent.x += dx;
  for (const s of solids) {
    if (rectsOverlap(ent, s)) {
      if (dx > 0) ent.x = s.x - ent.w;
      else if (dx < 0) ent.x = s.x + s.w;
      ent.vx = 0;
    }
  }

  const prevBottom = ent.y + ent.h;
  ent.y += dy;
  ent.onGround = false;

  for (const s of solids) {
    if (rectsOverlap(ent, s)) {
      if (dy >= 0) {
        ent.y = s.y - ent.h;
        ent.vy = 0;
        ent.onGround = true;
      } else {
        ent.y = s.y + s.h;
        ent.vy = 0;
      }
    }
  }

  if (!dropThrough && dy >= 0) {
    for (const b of bridges) {
      if (
        ent.x + ent.w > b.x + 2 &&
        ent.x < b.x + b.w - 2 &&
        prevBottom <= b.y + 8 &&
        ent.y + ent.h >= b.y
      ) {
        ent.y = b.y - ent.h;
        ent.vy = 0;
        ent.onGround = true;
      }
    }
  }
}

function damageEnemy(S, e, dmg, knockDir, isCrit, events, pierceShield = false) {
  if (e.hp <= 0) return;

  // Shieldbearer blocks frontal normal hits unless pierced by crit/grenade/backstab
  if (e.kind === 'shield' && !pierceShield && !isCrit && knockDir === -e.facing) {
    e.vx = knockDir * 110;
    spawnFloatText(S, e.x + e.w * 0.5, e.y - 8, 'BLOCKED', '#9ae4ff', 0.85);
    spawnParticles(S, e.x + e.w * 0.5, e.y + e.h * 0.4, 7, '#a8e8ff', 60, 180, 0.15, 0.3);
    events.push({ type: 'hit', crit: false });
    return;
  }

  const finalDmg = Math.round(dmg);
  e.hp -= finalDmg;
  e.hurtFlash = 0.16;
  e.vx = knockDir * (e.kind === 'warden' ? 75 : isCrit ? 290 : 175);
  if (e.kind !== 'warden') e.vy = -120;

  spawnFloatText(
    S,
    e.x + e.w * 0.5 + (Math.random() - 0.5) * 14,
    e.y - 6,
    isCrit ? `${finalDmg}!` : `${finalDmg}`,
    isCrit ? '#ffd166' : '#ffffff',
    isCrit ? 1.32 : 1
  );
  spawnParticles(
    S,
    e.x + e.w * 0.5,
    e.y + e.h * 0.45,
    isCrit ? 16 : 9,
    isCrit ? '#ff5c7a' : '#ff9944',
    90,
    300,
    0.2,
    0.45
  );

  if (isCrit) {
    S.hitstop = Math.max(S.hitstop, 0.045);
    S.shake = Math.max(S.shake, 7);
  } else {
    S.shake = Math.max(S.shake, 3);
  }
  events.push({ type: 'hit', crit: isCrit });

  if (e.hp <= 0) {
    S.kills += 1;
    S.comboKills += 1;
    S.comboTimer = 4.2;
    const mult = Math.min(4, 1 + Math.floor(S.comboKills / 3) * 0.5);
    S.score += Math.round(e.scoreVal * mult);
    S.hitstop = Math.max(S.hitstop, e.kind === 'warden' ? 0.12 : 0.05);
    S.shake = Math.max(S.shake, e.kind === 'warden' ? 16 : 8);

    // Burst glowing blue Cells + gold embers!
    for (let c = 0; c < e.cellsDrop; c++) {
      S.stage.pickups.push({
        id: `drop-${S.elapsedSec}-${Math.random()}`,
        kind: 'cell',
        x: e.x + e.w * 0.5,
        y: e.y + e.h * 0.35,
        vx: (Math.random() - 0.5) * 280,
        vy: -180 - Math.random() * 190,
        value: 1,
        bob: Math.random() * 6,
      });
    }
    spawnParticles(S, e.x + e.w * 0.5, e.y + e.h * 0.5, e.kind === 'warden' ? 46 : 20, '#3ef2ff', 80, 360, 0.35, 0.85, 220, 3, 7);
    spawnParticles(S, e.x + e.w * 0.5, e.y + e.h * 0.5, 16, '#ff3355', 70, 290, 0.25, 0.6, 480, 3, 6);

    if (e.kind === 'warden') {
      S.stage.portal.locked = false;
      S.victoryDelay = 1.65;
      S.score += 1500 + S.cells * 25;
      spawnFloatText(S, e.x + e.w * 0.5, e.y - 20, 'WARDEN SLAIN!', '#3ef2ff', 1.5);
      events.push({ type: 'explosion' });
      events.push({ type: 'victory_soon' });
    }
  }
}

function hurtPlayer(S, dmg, knockDir, causeText, events) {
  const p = S.player;
  if (p.invulnTimer > 0 || S.status !== 'playing') return;
  p.hp = Math.max(0, p.hp - dmg);
  p.invulnTimer = 0.85;
  p.hurtFlash = 0.28;
  p.vx = knockDir * 240;
  p.vy = -210;
  S.comboKills = 0;
  S.comboTimer = 0;
  S.shake = Math.max(S.shake, 9);
  spawnFloatText(S, p.x + p.w * 0.5, p.y - 10, `-${dmg}`, '#ff4d6d', 1.15);
  spawnParticles(S, p.x + p.w * 0.5, p.y + p.h * 0.5, 14, '#ff3355', 80, 260, 0.2, 0.48);
  events.push({ type: 'player_hurt' });

  if (p.hp <= 0) {
    S.status = 'gameover';
    S.cause = causeText || 'Overwhelmed in the depths of the crypt.';
    events.push({ type: 'gameover' });
  }
}

export function advanceToNextStage(S, events) {
  const nextIdx = S.stageIdx + 1;
  if (nextIdx >= CRYPT_BIOMES.length) {
    S.status = 'victory';
    S.cause = `Conquered all 4 crypts and harvested ${S.cells} glowing Cells!`;
    events.push({ type: 'victory' });
    return;
  }
  S.stageIdx = nextIdx;
  S.stage = buildCryptStage(nextIdx, S.seed);
  S.score += 500;
  const p = S.player;
  p.x = S.stage.spawn.x;
  p.y = S.stage.spawn.y;
  p.vx = 0;
  p.vy = 0;
  p.hp = Math.min(p.maxHp, p.hp + 25); // crypt fountain heal
  p.invulnTimer = 0.6;
  p.scarf.forEach((n) => { n.x = p.x; n.y = p.y + 12; });
  S.slashes = [];
  S.projectiles = [];
  S.grenades = [];
  S.shockwaves = [];
  S.particles = [];
  events.push({ type: 'stage_change', stageIdx: nextIdx, banner: S.stage.biome.banner });
  if (S.stage.biome.isBoss) events.push({ type: 'boss_roar' });
}

export function stepSimulation(S, input, dt = FIXED_DT) {
  const events = [];
  if (S.status !== 'playing') return events;

  S.elapsedSec += dt;
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 36);

  if (S.hitstop > 0) {
    S.hitstop = Math.max(0, S.hitstop - dt);
    return events;
  }

  if (S.victoryDelay > 0) {
    S.victoryDelay -= dt;
    if (S.victoryDelay <= 0) {
      S.status = 'victory';
      S.cause = `Vanquished the Elite Crypt Warden and harvested ${S.cells} glowing Cells!`;
      events.push({ type: 'victory' });
      return events;
    }
  }

  if (S.comboTimer > 0) {
    S.comboTimer -= dt;
    if (S.comboTimer <= 0) S.comboKills = 0;
  }

  const p = S.player;
  const stage = S.stage;
  const jumpPressed = Boolean(input.jump) && !S.prevInput.jump;
  const slashPressed = Boolean(input.slash) && !S.prevInput.slash;
  const bowPressed = Boolean(input.bow) && !S.prevInput.bow;
  const grenadePressed = Boolean(input.grenade) && !S.prevInput.grenade;
  const rollPressed = Boolean(input.roll) && !S.prevInput.roll;
  S.prevInput = {
    jump: Boolean(input.jump),
    slash: Boolean(input.slash),
    bow: Boolean(input.bow),
    grenade: Boolean(input.grenade),
    roll: Boolean(input.roll),
  };

  // Timers
  p.coyoteTimer = p.onGround ? 0.11 : Math.max(0, p.coyoteTimer - dt);
  p.jumpBuf = jumpPressed ? 0.12 : Math.max(0, p.jumpBuf - dt);
  if (p.rollTimer > 0) p.rollTimer = Math.max(0, p.rollTimer - dt);
  if (p.rollCd > 0) p.rollCd = Math.max(0, p.rollCd - dt);
  if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  if (p.hurtFlash > 0) p.hurtFlash = Math.max(0, p.hurtFlash - dt);
  if (p.attackTimer > 0) p.attackTimer = Math.max(0, p.attackTimer - dt);
  if (p.attackCd > 0) p.attackCd = Math.max(0, p.attackCd - dt);
  if (p.comboWindow > 0) {
    p.comboWindow -= dt;
    if (p.comboWindow <= 0) p.comboStep = 0;
  }
  if (p.bowCd > 0) p.bowCd = Math.max(0, p.bowCd - dt);
  if (p.grenadeCd > 0) p.grenadeCd = Math.max(0, p.grenadeCd - dt);

  // Dodge Roll (i-frame burst through attacks)
  if (rollPressed && p.rollCd <= 0) {
    const dir = input.left ? -1 : input.right ? 1 : p.facing;
    p.facing = dir;
    p.rollTimer = 0.3;
    p.rollCd = 0.52;
    p.invulnTimer = Math.max(p.invulnTimer, 0.34);
    p.vx = dir * 510;
    p.vy = Math.min(p.vy, 0);
    spawnParticles(S, p.x + p.w * 0.5, p.y + p.h, 8, '#3ef2ff', 40, 160, 0.16, 0.32, 80);
    events.push({ type: 'roll' });
  }

  // Horizontal Movement
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (p.rollTimer > 0) {
    p.vx = p.facing * 490;
    if (Math.floor(S.elapsedSec * 60) % 3 === 0) {
      p.afterimages.push({ x: p.x, y: p.y, facing: p.facing, life: 0.22 });
    }
  } else {
    const maxSpeed = 305;
    const accel = p.onGround ? 2500 : 1700;
    const friction = p.onGround ? 2300 : 650;
    if (moveDir !== 0) {
      p.facing = moveDir;
      p.vx = clamp(p.vx + moveDir * accel * dt, -maxSpeed, maxSpeed);
      p.runCycle += dt * 14;
    } else {
      if (Math.abs(p.vx) <= friction * dt) p.vx = 0;
      else p.vx -= Math.sign(p.vx) * friction * dt;
    }
  }

  // Wall detection for wall-kick
  p.wallDir = 0;
  if (!p.onGround) {
    const probeL = { x: p.x - 4, y: p.y + 6, w: 4, h: p.h - 12 };
    const probeR = { x: p.x + p.w, y: p.y + 6, w: 4, h: p.h - 12 };
    for (const s of stage.solids) {
      if (rectsOverlap(probeL, s)) p.wallDir = -1;
      else if (rectsOverlap(probeR, s)) p.wallDir = 1;
    }
  }

  // Jump / Double Jump / Wall Kick
  if (p.jumpBuf > 0) {
    if (p.coyoteTimer > 0) {
      p.vy = -565;
      p.onGround = false;
      p.coyoteTimer = 0;
      p.jumpBuf = 0;
      p.jumpsLeft = 1;
      spawnParticles(S, p.x + p.w * 0.5, p.y + p.h, 6, '#a5f3fc', 30, 110, 0.14, 0.28, 120);
      events.push({ type: 'jump', double: false });
    } else if (p.wallDir !== 0) {
      p.vy = -540;
      p.vx = -p.wallDir * 330;
      p.facing = -p.wallDir;
      p.jumpBuf = 0;
      p.jumpsLeft = 1;
      spawnParticles(S, p.x + (p.wallDir > 0 ? p.w : 0), p.y + p.h * 0.5, 8, '#3ef2ff', 50, 160, 0.16, 0.3, 120);
      events.push({ type: 'jump', double: true });
    } else if (p.jumpsLeft > 0) {
      p.vy = -510;
      p.jumpsLeft -= 1;
      p.jumpBuf = 0;
      spawnParticles(S, p.x + p.w * 0.5, p.y + p.h, 10, '#3ef2ff', 60, 180, 0.18, 0.35, 60);
      events.push({ type: 'jump', double: true });
    }
  }

  // Variable jump height cut
  if (!input.jump && p.vy < -220) {
    p.vy += 900 * dt;
  }

  // Gravity & wall slide clamp
  const grav = p.wallDir !== 0 && p.vy > 0 && moveDir === p.wallDir ? 480 : 1420;
  p.vy = Math.min(720, p.vy + grav * dt);

  resolveAxisSolids(p, stage.solids, stage.bridges, p.vx * dt, p.vy * dt, Boolean(input.down));
  if (p.onGround) p.jumpsLeft = 2;

  // Sword 3-hit combo
  if (slashPressed && p.attackCd <= 0 && p.rollTimer <= 0) {
    p.comboStep = p.comboWindow > 0 ? (p.comboStep % 3) + 1 : 1;
    p.comboWindow = 0.65;
    p.attackTimer = p.comboStep === 3 ? 0.24 : 0.17;
    p.attackCd = p.comboStep === 3 ? 0.28 : 0.18;
    const isCrit = p.comboStep === 3;
    const reach = isCrit ? 76 : 62;
    const box = {
      x: p.facing > 0 ? p.x + p.w - 4 : p.x - reach + 4,
      y: p.y - (isCrit ? 12 : 4),
      w: reach,
      h: p.h + (isCrit ? 16 : 8),
    };
    const dmg = (isCrit ? 48 : p.comboStep === 2 ? 28 : 22) * p.dmgMult;
    S.slashes.push({
      x: p.x + p.w * 0.5 + p.facing * 26,
      y: p.y + p.h * 0.45,
      facing: p.facing,
      step: p.comboStep,
      life: p.attackTimer,
      maxLife: p.attackTimer,
    });
    // Forward combat lunge
    p.vx += p.facing * (isCrit ? 165 : 90);
    events.push({ type: 'slash', step: p.comboStep });

    for (const e of stage.enemies) {
      if (e.hp > 0 && rectsOverlap(box, e)) {
        damageEnemy(S, e, dmg, p.facing, isCrit, events, isCrit);
      }
    }
  }

  // Bow Shot
  if (bowPressed && p.bowCd <= 0) {
    p.bowCd = 0.44;
    S.projectiles.push({
      friendly: true,
      kind: 'arrow',
      x: p.x + (p.facing > 0 ? p.w + 2 : -18),
      y: p.y + 18,
      w: 22,
      h: 6,
      vx: p.facing * 740,
      vy: 0,
      dmg: 22 * p.dmgMult,
      pierce: 2,
      hitIds: new Set(),
      life: 0.9,
    });
    spawnParticles(S, p.x + p.w * 0.5 + p.facing * 14, p.y + 20, 5, '#7ef8ff', 40, 130, 0.1, 0.22, 0);
    events.push({ type: 'bow' });
  }

  // Explosive Grenade
  if (grenadePressed && p.grenadeCd <= 0) {
    p.grenadeCd = 3.0;
    S.grenades.push({
      x: p.x + p.w * 0.5,
      y: p.y + 12,
      w: 14,
      h: 14,
      vx: p.facing * 350 + p.vx * 0.25,
      vy: -360,
      fuse: 0.85,
      dmg: 68 * p.dmgMult,
    });
    events.push({ type: 'grenade_throw' });
  }

  // Update scarf trail
  let tx = p.x + p.w * 0.5 - p.facing * 4;
  let ty = p.y + 14;
  for (let i = 0; i < p.scarf.length; i++) {
    const n = p.scarf[i];
    const wave = Math.sin(S.elapsedSec * 12 - i * 0.8) * 2.5;
    n.x += (tx - p.facing * 7 - n.x) * Math.min(1, dt * 20);
    n.y += (ty + wave - n.y) * Math.min(1, dt * 20);
    tx = n.x;
    ty = n.y;
  }

  // Afterimages
  for (let i = p.afterimages.length - 1; i >= 0; i--) {
    p.afterimages[i].life -= dt;
    if (p.afterimages[i].life <= 0) p.afterimages.splice(i, 1);
  }

  // Floor Spikes check
  for (const sp of stage.spikes) {
    if (rectsOverlap(p, sp)) {
      hurtPlayer(S, 16, -p.facing || -1, 'Impaled on the crypt iron spikes.', events);
      if (p.hp > 0) p.vy = -420;
    }
  }

  // Update Slashes
  for (let i = S.slashes.length - 1; i >= 0; i--) {
    S.slashes[i].life -= dt;
    if (S.slashes[i].life <= 0) S.slashes.splice(i, 1);
  }

  // Update Grenades
  for (let i = S.grenades.length - 1; i >= 0; i--) {
    const g = S.grenades[i];
    g.fuse -= dt;
    g.vy += 1180 * dt;
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    let explode = g.fuse <= 0;
    for (const s of stage.solids) {
      if (rectsOverlap(g, s)) {
        g.y = s.y - g.h;
        g.vy = -g.vy * 0.42;
        g.vx *= 0.65;
      }
    }
    for (const e of stage.enemies) {
      if (e.hp > 0 && rectsOverlap(g, e)) explode = true;
    }
    if (explode) {
      const cx = g.x + g.w * 0.5;
      const cy = g.y + g.h * 0.5;
      S.shake = Math.max(S.shake, 11);
      S.shockwaves.push({ x: cx, y: cy, r: 12, maxR: 120, color: '#ff8533', life: 0.32, maxLife: 0.32, friendly: true });
      spawnParticles(S, cx, cy, 30, '#ff8c24', 110, 420, 0.25, 0.65, 240, 3, 8);
      spawnParticles(S, cx, cy, 16, '#fff2b2', 90, 280, 0.15, 0.4, 80, 2, 5);
      events.push({ type: 'explosion' });
      for (const e of stage.enemies) {
        if (e.hp > 0) {
          const dx = e.x + e.w * 0.5 - cx;
          const dy = e.y + e.h * 0.5 - cy;
          if (Math.hypot(dx, dy) <= 130) {
            damageEnemy(S, e, g.dmg, Math.sign(dx) || 1, true, events, true);
          }
        }
      }
      S.grenades.splice(i, 1);
    }
  }

  // Update Projectiles
  for (let i = S.projectiles.length - 1; i >= 0; i--) {
    const pr = S.projectiles[i];
    pr.life -= dt;
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    if (pr.kind === 'bomb') pr.vy += 860 * dt;

    let dead = pr.life <= 0;
    for (const s of stage.solids) {
      if (rectsOverlap(pr, s)) {
        dead = true;
        spawnParticles(S, pr.x, pr.y, 5, pr.friendly ? '#7ef8ff' : '#ff6b4a', 40, 140, 0.1, 0.25);
        break;
      }
    }
    if (!dead && pr.friendly) {
      for (const e of stage.enemies) {
        if (e.hp > 0 && !pr.hitIds.has(e.id) && rectsOverlap(pr, e)) {
          pr.hitIds.add(e.id);
          damageEnemy(S, e, pr.dmg, Math.sign(pr.vx) || 1, false, events, false);
          pr.pierce -= 1;
          if (pr.pierce <= 0) { dead = true; break; }
        }
      }
    } else if (!dead && !pr.friendly) {
      if (rectsOverlap(pr, p)) {
        hurtPlayer(S, pr.dmg, Math.sign(pr.vx) || -1, 'Struck down by a crypt projectile.', events);
        dead = true;
      }
    }
    if (dead) S.projectiles.splice(i, 1);
  }

  // Update Shockwaves
  for (let i = S.shockwaves.length - 1; i >= 0; i--) {
    const sw = S.shockwaves[i];
    sw.life -= dt;
    if (sw.waveVx) {
      sw.x += sw.waveVx * dt;
      if (!sw.friendly && rectsOverlap({ x: sw.x - 18, y: sw.y - 34, w: 36, h: 34 }, p)) {
        hurtPlayer(S, 18, Math.sign(sw.waveVx) || -1, 'Scorched by the Warden flame shockwave.', events);
      }
    } else {
      sw.r = sw.maxR * (1 - sw.life / sw.maxLife);
    }
    if (sw.life <= 0) S.shockwaves.splice(i, 1);
  }

  // Update Enemies & Elite Warden AI
  for (let i = stage.enemies.length - 1; i >= 0; i--) {
    const e = stage.enemies[i];
    if (e.hp <= 0) {
      stage.enemies.splice(i, 1);
      continue;
    }
    if (e.hurtFlash > 0) e.hurtFlash = Math.max(0, e.hurtFlash - dt);
    if (e.attackCd > 0) e.attackCd = Math.max(0, e.attackCd - dt);
    const dx = p.x + p.w * 0.5 - (e.x + e.w * 0.5);
    const dy = p.y + p.h * 0.5 - (e.y + e.h * 0.5);
    const dist = Math.hypot(dx, dy);

    if (e.kind === 'warden') {
      // Multi-phase Elite Warden Boss
      if (e.auraTimer > 0) {
        e.auraTimer -= dt;
        if (dist < 105) {
          hurtPlayer(S, 14, Math.sign(dx) || -1, 'Burned by the Warden crimson aura.', events);
        }
      }
      e.timer -= dt;
      if (e.state === 'idle' || e.state === 'chase') {
        e.facing = Math.sign(dx) || -1;
        e.vx += (e.facing * 125 - e.vx) * Math.min(1, dt * 6);
        if (e.attackCd <= 0) {
          const rage = e.hp < e.maxHp * 0.5;
          const r = Math.random();
          if (r < 0.38) {
            e.state = 'tele_slam';
            e.timer = rage ? 0.45 : 0.62;
            e.vx = 0;
          } else if (r < 0.74) {
            e.state = 'tele_leap';
            e.timer = rage ? 0.42 : 0.55;
            e.vx = 0;
          } else {
            e.state = 'aura';
            e.timer = 1.1;
            e.auraTimer = 1.6;
            e.attackCd = rage ? 1.5 : 2.1;
            S.shockwaves.push({ x: e.x + e.w * 0.5, y: e.y + e.h * 0.5, r: 10, maxR: 110, color: '#ff3355', life: 0.4, maxLife: 0.4, friendly: false });
            events.push({ type: 'boss_roar' });
          }
        }
      } else if (e.state === 'tele_slam' && e.timer <= 0) {
        e.state = 'idle';
        e.attackCd = e.hp < e.maxHp * 0.5 ? 1.35 : 1.9;
        S.shake = Math.max(S.shake, 10);
        // Launch twin ground flame shockwaves left & right!
        S.shockwaves.push({ x: e.x + e.w * 0.5, y: e.y + e.h, waveVx: -340, color: '#ff5d38', life: 2.2, maxLife: 2.2, friendly: false });
        S.shockwaves.push({ x: e.x + e.w * 0.5, y: e.y + e.h, waveVx: 340, color: '#ff5d38', life: 2.2, maxLife: 2.2, friendly: false });
        spawnParticles(S, e.x + e.w * 0.5, e.y + e.h, 22, '#ff7733', 90, 280, 0.25, 0.55);
        events.push({ type: 'explosion' });
      } else if (e.state === 'tele_leap' && e.timer <= 0) {
        e.state = 'leaping';
        e.timer = 0.75;
        e.facing = Math.sign(dx) || -1;
        e.vx = e.facing * 430;
        e.vy = -440;
        e.attackCd = e.hp < e.maxHp * 0.5 ? 1.35 : 1.95;
      } else if ((e.state === 'leaping' || e.state === 'aura') && e.timer <= 0) {
        e.state = 'idle';
      }
    } else {
      // Standard Crypt Enemies
      if (dist < 380 && Math.abs(dy) < 160) {
        e.facing = Math.sign(dx) || -1;
        if (e.kind === 'archer') {
          e.vx *= 0.85;
          if (e.attackCd <= 0) {
            e.attackCd = 1.9;
            S.projectiles.push({
              friendly: false,
              kind: 'enemy_arrow',
              x: e.x + (e.facing > 0 ? e.w : -14),
              y: e.y + 18,
              w: 16,
              h: 5,
              vx: e.facing * 410,
              vy: 0,
              dmg: 14,
              life: 1.6,
            });
            events.push({ type: 'bow' });
          }
        } else if (e.kind === 'ghoul') {
          if (e.onGround && e.attackCd <= 0 && dist < 240) {
            e.vx = e.facing * 310;
            e.vy = -340;
            e.attackCd = 1.45;
          } else {
            e.vx += (e.facing * 145 - e.vx) * Math.min(1, dt * 6);
          }
        } else {
          const spd = e.kind === 'knight' ? 118 : e.kind === 'shield' ? 95 : 138;
          e.vx += (e.facing * spd - e.vx) * Math.min(1, dt * 8);
        }
      } else {
        // Patrol
        const patSpd = e.kind === 'archer' ? 50 : 74;
        if (e.x <= e.patrolMin) e.facing = 1;
        else if (e.x >= e.patrolMax) e.facing = -1;
        e.vx += (e.facing * patSpd - e.vx) * Math.min(1, dt * 5);
      }
    }

    e.vy = Math.min(680, e.vy + 1350 * dt);
    resolveAxisSolids(e, stage.solids, [], e.vx * dt, e.vy * dt, false);
    e.x = clamp(e.x, e.patrolMin - 40, e.patrolMax + 40);

    // Contact damage to player (dodge roll i-frames pass safely through!)
    if (rectsOverlap(p, e)) {
      const dmg = e.kind === 'warden' ? 20 : e.kind === 'knight' ? 16 : 12;
      hurtPlayer(S, dmg, Math.sign(dx) || 1, `Felled by a ${e.kind === 'warden' ? 'Crypt Warden' : 'crypt monster'}.`, events);
    }
  }

  // Pickups (Glowing Blue Cells, Scrolls of Power, Roast Food)
  for (let i = stage.pickups.length - 1; i >= 0; i--) {
    const pk = stage.pickups[i];
    pk.bob += dt * 4.5;
    if (pk.kind === 'cell') {
      const dx = p.x + p.w * 0.5 - pk.x;
      const dy = p.y + p.h * 0.5 - pk.y;
      const d = Math.hypot(dx, dy);
      if (d < 155) {
        pk.vx += (dx / Math.max(1, d)) * 1350 * dt;
        pk.vy += (dy / Math.max(1, d)) * 1350 * dt;
        pk.vx *= 0.92;
        pk.vy *= 0.92;
      } else {
        pk.vy = Math.min(480, pk.vy + 900 * dt);
        pk.vx *= 0.96;
      }
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      for (const s of stage.solids) {
        if (rectsOverlap({ x: pk.x - 6, y: pk.y - 6, w: 12, h: 12 }, s)) {
          pk.y = s.y - 8;
          pk.vy = -Math.abs(pk.vy) * 0.35;
          pk.vx *= 0.7;
        }
      }
    }

    const box = { x: pk.x - 16, y: pk.y - 16, w: 32, h: 32 };
    if (rectsOverlap(p, box)) {
      if (pk.kind === 'cell') {
        S.cells += pk.value;
        S.score += pk.value * 50;
        spawnParticles(S, pk.x, pk.y, 7, '#3ef2ff', 40, 140, 0.16, 0.35, 0);
        events.push({ type: 'cell' });
      } else if (pk.kind === 'scroll') {
        p.dmgMult = Number((p.dmgMult + 0.25).toFixed(2));
        p.maxHp += 15;
        p.hp = Math.min(p.maxHp, p.hp + 20);
        S.score += 350;
        spawnFloatText(S, pk.x, pk.y - 14, '+25% DMG · +15 HP', '#ffd166', 1.15);
        spawnParticles(S, pk.x, pk.y, 18, '#ffd166', 60, 220, 0.25, 0.55, 60);
        events.push({ type: 'pickup' });
      } else if (pk.kind === 'food') {
        p.hp = Math.min(p.maxHp, p.hp + pk.value);
        S.score += 150;
        spawnFloatText(S, pk.x, pk.y - 14, `+${pk.value} HP`, '#39e58c', 1.15);
        spawnParticles(S, pk.x, pk.y, 14, '#39e58c', 50, 180, 0.2, 0.5, 40);
        events.push({ type: 'pickup' });
      }
      stage.pickups.splice(i, 1);
    }
  }

  // Exit Portal transition (for Crypts 1-3)
  if (!stage.portal.locked && rectsOverlap(p, stage.portal)) {
    events.push({ type: 'portal' });
    advanceToNextStage(S, events);
    return events;
  }

  // Update Particles
  for (let i = S.particles.length - 1; i >= 0; i--) {
    const pt = S.particles[i];
    pt.life -= dt;
    pt.vy += pt.gravity * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.life <= 0) S.particles.splice(i, 1);
  }

  // Update Floating Combat Numbers
  for (let i = S.floatTexts.length - 1; i >= 0; i--) {
    const ft = S.floatTexts[i];
    ft.life -= dt;
    ft.y += ft.vy * dt;
    ft.vy *= 0.94;
    if (ft.life <= 0) S.floatTexts.splice(i, 1);
  }

  // Smooth Camera Lead
  const targetCamX = clamp(p.x + p.facing * 90 - 440, 0, Math.max(0, stage.worldW - 960));
  const targetCamY = clamp(p.y - 310, 0, Math.max(0, stage.worldH - 600));
  S.camera.x += (targetCamX - S.camera.x) * Math.min(1, dt * 8);
  S.camera.y += (targetCamY - S.camera.y) * Math.min(1, dt * 6);

  return events;
}
