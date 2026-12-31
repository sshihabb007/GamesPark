// Little Orpheus: Core Quest — 60 Hz Subterranean Adventure Platformer Engine

export const FIXED_DT = 1 / 60;

export const ACT_THEMES = [
  {
    id: 'emerald-cavern',
    code: 'ACT 1',
    name: 'Emerald Mushroom Cavern',
    skyTop: '#062624',
    skyMid: '#12645a',
    skyBot: '#29ab92',
    sunColor: '#ffe77a',
    beamColor: 'rgba(255, 232, 122, 0.14)',
    mistColor: 'rgba(41, 184, 158, 0.22)',
    farRock: '#0c3f3a',
    midRock: '#134e45',
    soilTop: '#6ec422',
    soilMid: '#6b4c20',
    soilDark: '#332412',
    dappleGold: '#f7d44e',
    accent: '#60a5fa',
    hasSauropod: false,
  },
  {
    id: 'idol-ruins',
    code: 'ACT 2',
    name: 'Sunken Idol Ruins',
    skyTop: '#0b2238',
    skyMid: '#185461',
    skyBot: '#2d8b7d',
    sunColor: '#ffcf6b',
    beamColor: 'rgba(255, 198, 92, 0.15)',
    mistColor: 'rgba(42, 166, 152, 0.24)',
    farRock: '#103144',
    midRock: '#1a4954',
    soilTop: '#5cb832',
    soilMid: '#5c4b34',
    soilDark: '#26211c',
    dappleGold: '#f2b749',
    accent: '#38d9a9',
    hasSauropod: false,
  },
  {
    id: 'sunrise-gorge',
    code: 'ACT 3',
    name: 'Sunrise Dino Gorge',
    skyTop: '#241638',
    skyMid: '#943243',
    skyBot: '#f0923b',
    sunColor: '#ffea80',
    beamColor: 'rgba(255, 214, 102, 0.18)',
    mistColor: 'rgba(244, 150, 74, 0.24)',
    farRock: '#3b2144',
    midRock: '#592c3e',
    soilTop: '#8cc629',
    soilMid: '#7d4425',
    soilDark: '#361a14',
    dappleGold: '#ffe066',
    accent: '#ff6b4a',
    hasSauropod: true,
  },
];

function buildAct(index) {
  const theme = ACT_THEMES[index] || ACT_THEMES[0];
  const worldH = 660;
  let worldW = 4600;
  let spawn = { x: 130, y: 410 };
  let goal = { x: 4380, y: 380 };
  const platforms = [];
  const mushrooms = [];
  const vines = [];
  const thermals = [];
  const collectibles = [];
  const hazards = [];
  const boulders = [];
  const critters = [];
  const checkpoints = [];
  const idols = [];

  const addBlossomArc = (cx, cy, rx, ry, count, startDeg = -155, endDeg = -25) => {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const a = ((startDeg + (endDeg - startDeg) * t) * Math.PI) / 180;
      collectibles.push({
        id: `b_${collectibles.length}`,
        kind: 'blossom',
        x: cx + Math.cos(a) * rx,
        y: cy + Math.sin(a) * ry,
        collected: false,
        bob: i * 0.65,
      });
    }
  };

  const addCore = (x, y) => {
    collectibles.push({
      id: `c_${collectibles.length}`,
      kind: 'core',
      x,
      y,
      collected: false,
      bob: collectibles.length * 0.9,
    });
  };

  const addHeart = (x, y) => {
    collectibles.push({
      id: `h_${collectibles.length}`,
      kind: 'heart',
      x,
      y,
      collected: false,
      bob: 0.4,
    });
  };

  if (index === 0) {
    // ACT 1: Emerald Mushroom Cavern — Lush mossy terraces, glowing blue star-flowers, giant mushrooms, vine swings
    worldW = 4450;
    spawn = { x: 135, y: 400 };
    goal = { x: 4240, y: 360 };

    platforms.push(
      { x: 0, y: 470, w: 610, h: 210, style: 'stone' },
      { x: 350, y: 365, w: 175, h: 34, style: 'ledge' },
      { x: 700, y: 455, w: 460, h: 225, style: 'stone' },
      { x: 850, y: 330, w: 160, h: 32, style: 'ledge' },
      { x: 1290, y: 425, w: 420, h: 255, style: 'stone' },
      { x: 1890, y: 445, w: 480, h: 235, style: 'stone' },
      { x: 2050, y: 270, w: 190, h: 32, style: 'ledge' },
      { x: 2560, y: 460, w: 500, h: 220, style: 'stone' },
      { x: 3260, y: 390, w: 360, h: 290, style: 'stone' },
      { x: 3740, y: 440, w: 710, h: 240, style: 'stone' }
    );

    mushrooms.push(
      { x: 495, y: 470, w: 82, power: 680, squash: 0 },
      { x: 1095, y: 455, w: 86, power: 710, squash: 0 },
      { x: 1965, y: 445, w: 84, power: 730, squash: 0 },
      { x: 2965, y: 460, w: 88, power: 750, squash: 0 },
      { x: 3825, y: 440, w: 82, power: 670, squash: 0 }
    );

    vines.push(
      { id: 'v0', ax: 650, ay: 48, len: 245, angle: -0.22, angVel: 0 },
      { id: 'v1', ax: 1215, ay: 65, len: 255, angle: 0.28, angVel: 0 },
      { id: 'v2', ax: 1790, ay: 55, len: 265, angle: -0.25, angVel: 0 },
      { id: 'v3', ax: 2465, ay: 60, len: 265, angle: 0.3, angVel: 0 },
      { id: 'v4', ax: 3675, ay: 58, len: 255, angle: -0.22, angVel: 0 }
    );

    thermals.push(
      { x: 615, y: 185, w: 78, h: 360, lift: 560 },
      { x: 3085, y: 170, w: 145, h: 390, lift: 640 }
    );

    hazards.push(
      { x: 895, y: 441, w: 66, h: 16, kind: 'bramble' },
      { x: 2690, y: 446, w: 78, h: 16, kind: 'bramble' }
    );

    boulders.push(
      { x: 2290, y: 420, minX: 1915, maxX: 2345, r: 24, vx: -135, angle: 0, startX: 2290 }
    );

    critters.push(
      { x: 790, y: 432, minX: 720, maxX: 880, w: 40, h: 26, vx: 72, kind: 'beetle', stunTimer: 0, facing: 1 },
      { x: 1520, y: 396, minX: 1320, maxX: 1675, w: 44, h: 32, vx: -92, kind: 'raptor', stunTimer: 0, facing: -1 },
      { x: 2820, y: 431, minX: 2780, maxX: 2940, w: 40, h: 26, vx: 78, kind: 'beetle', stunTimer: 0, facing: 1 },
      { x: 3420, y: 361, minX: 3290, maxX: 3585, w: 44, h: 32, vx: -102, kind: 'raptor', stunTimer: 0, facing: -1 }
    );

    checkpoints.push(
      { x: 1365, y: 425, active: false },
      { x: 2610, y: 460, active: false }
    );

    idols.push(
      { x: 280, y: 470, h: 195, style: 'pillar' },
      { x: 1480, y: 425, h: 225, style: 'idol' },
      { x: 2860, y: 460, h: 210, style: 'pillar' },
      { x: 4050, y: 440, h: 235, style: 'idol' }
    );

    // Rich initial collectibles right in frame 1 for vivid cover & immediate feedback!
    addBlossomArc(320, 395, 115, 78, 5, -165, -20);
    addBlossomArc(650, 340, 95, 70, 4);
    addBlossomArc(1190, 300, 120, 80, 5);
    addBlossomArc(1790, 295, 110, 70, 5);
    addBlossomArc(2460, 305, 110, 65, 4);
    addBlossomArc(3155, 250, 110, 85, 5);
    addBlossomArc(3950, 345, 125, 70, 5);

    addCore(435, 315);
    addCore(2145, 222);
    addCore(3160, 185);
    addHeart(2635, 415);
  } else if (index === 1) {
    // ACT 2: Sunken Idol Ruins — Monumental stone idol heads, chained vine swings, thermal drafts, rolling idol spheres
    worldW = 4750;
    spawn = { x: 125, y: 380 };
    goal = { x: 4530, y: 345 };

    platforms.push(
      { x: 0, y: 455, w: 500, h: 225, style: 'ruin' },
      { x: 700, y: 420, w: 390, h: 260, style: 'ruin' },
      { x: 1320, y: 375, w: 460, h: 305, style: 'ruin' },
      { x: 1470, y: 230, w: 180, h: 30, style: 'ledge' },
      { x: 1990, y: 450, w: 520, h: 230, style: 'ruin' },
      { x: 2740, y: 410, w: 440, h: 270, style: 'ruin' },
      { x: 2880, y: 245, w: 170, h: 30, style: 'ledge' },
      { x: 3430, y: 435, w: 470, h: 245, style: 'ruin' },
      { x: 4090, y: 425, w: 660, h: 255, style: 'ruin' }
    );

    mushrooms.push(
      { x: 420, y: 455, w: 80, power: 710, squash: 0 },
      { x: 1380, y: 375, w: 82, power: 720, squash: 0 },
      { x: 2430, y: 450, w: 86, power: 740, squash: 0 },
      { x: 3820, y: 435, w: 86, power: 750, squash: 0 }
    );

    vines.push(
      { id: 'v21', ax: 595, ay: 55, len: 255, angle: 0.3, angVel: 0 },
      { id: 'v22', ax: 1205, ay: 52, len: 250, angle: -0.28, angVel: 0 },
      { id: 'v23', ax: 1875, ay: 58, len: 265, angle: 0.25, angVel: 0 },
      { id: 'v24', ax: 2625, ay: 52, len: 255, angle: -0.26, angVel: 0 },
      { id: 'v25', ax: 3305, ay: 56, len: 265, angle: 0.28, angVel: 0 }
    );

    thermals.push(
      { x: 1105, y: 165, w: 92, h: 390, lift: 640 },
      { x: 3205, y: 165, w: 92, h: 390, lift: 650 },
      { x: 3925, y: 155, w: 135, h: 400, lift: 670 }
    );

    hazards.push(
      { x: 860, y: 406, w: 72, h: 16, kind: 'bramble' },
      { x: 2170, y: 436, w: 80, h: 16, kind: 'bramble' },
      { x: 3580, y: 421, w: 78, h: 16, kind: 'bramble' }
    );

    boulders.push(
      { x: 1720, y: 350, minX: 1345, maxX: 1760, r: 25, vx: -152, angle: 0, startX: 1720 },
      { x: 3120, y: 385, minX: 2765, maxX: 3155, r: 25, vx: -162, angle: 0, startX: 3120 }
    );

    critters.push(
      { x: 760, y: 391, minX: 720, maxX: 845, w: 40, h: 26, vx: 82, kind: 'beetle', stunTimer: 0, facing: 1 },
      { x: 2045, y: 421, minX: 2010, maxX: 2155, w: 44, h: 32, vx: 98, kind: 'raptor', stunTimer: 0, facing: 1 },
      { x: 2330, y: 421, minX: 2265, maxX: 2410, w: 44, h: 32, vx: -98, kind: 'raptor', stunTimer: 0, facing: -1 },
      { x: 3710, y: 406, minX: 3665, maxX: 3800, w: 44, h: 32, vx: -108, kind: 'raptor', stunTimer: 0, facing: -1 },
      { x: 4250, y: 396, minX: 4135, maxX: 4410, w: 44, h: 32, vx: 112, kind: 'raptor', stunTimer: 0, facing: 1 }
    );

    checkpoints.push(
      { x: 1350, y: 375, active: false },
      { x: 2785, y: 410, active: false }
    );

    idols.push(
      { x: 240, y: 455, h: 230, style: 'idol' },
      { x: 960, y: 420, h: 245, style: 'idol' },
      { x: 2310, y: 450, h: 250, style: 'pillar' },
      { x: 3520, y: 435, h: 240, style: 'idol' },
      { x: 4360, y: 425, h: 255, style: 'idol' }
    );

    addBlossomArc(300, 385, 110, 72, 5);
    addBlossomArc(600, 290, 105, 65, 5);
    addBlossomArc(1180, 250, 115, 75, 5);
    addBlossomArc(1880, 285, 110, 65, 5);
    addBlossomArc(2620, 270, 110, 70, 5);
    addBlossomArc(3300, 275, 115, 70, 5);
    addBlossomArc(3990, 235, 105, 75, 5);

    addCore(1560, 182);
    addCore(2965, 195);
    addCore(3990, 165);
    addHeart(2815, 365);
  } else {
    // ACT 3: Sunrise Dino Gorge — Golden technicolor sunrise cavern, sauropod parallax, chained vines & thermal glides to Orpheus Core!
    worldW = 4950;
    spawn = { x: 130, y: 390 };
    goal = { x: 4720, y: 330 };

    platforms.push(
      { x: 0, y: 460, w: 520, h: 220, style: 'volcanic' },
      { x: 760, y: 420, w: 380, h: 260, style: 'volcanic' },
      { x: 1420, y: 390, w: 470, h: 290, style: 'volcanic' },
      { x: 1580, y: 235, w: 165, h: 30, style: 'ledge' },
      { x: 2160, y: 440, w: 500, h: 240, style: 'volcanic' },
      { x: 2940, y: 395, w: 460, h: 285, style: 'volcanic' },
      { x: 3090, y: 220, w: 175, h: 30, style: 'ledge' },
      { x: 3680, y: 425, w: 450, h: 255, style: 'volcanic' },
      { x: 4320, y: 410, w: 630, h: 270, style: 'volcanic' }
    );

    mushrooms.push(
      { x: 445, y: 460, w: 84, power: 720, squash: 0 },
      { x: 1065, y: 420, w: 84, power: 740, squash: 0 },
      { x: 1490, y: 390, w: 82, power: 730, squash: 0 },
      { x: 2580, y: 440, w: 86, power: 760, squash: 0 },
      { x: 3325, y: 395, w: 86, power: 760, squash: 0 }
    );

    vines.push(
      { id: 'v31', ax: 640, ay: 52, len: 255, angle: 0.3, angVel: 0 },
      { id: 'v32', ax: 1275, ay: 48, len: 250, angle: -0.3, angVel: 0 },
      { id: 'v33', ax: 2020, ay: 55, len: 260, angle: 0.28, angVel: 0 },
      { id: 'v34', ax: 2800, ay: 52, len: 255, angle: -0.28, angVel: 0 },
      { id: 'v35', ax: 3540, ay: 52, len: 255, angle: 0.28, angVel: 0 }
    );

    thermals.push(
      { x: 540, y: 160, w: 90, h: 400, lift: 650 },
      { x: 1900, y: 160, w: 96, h: 400, lift: 660 },
      { x: 2680, y: 150, w: 100, h: 410, lift: 670 },
      { x: 4155, y: 145, w: 140, h: 420, lift: 700 }
    );

    hazards.push(
      { x: 895, y: 406, w: 72, h: 16, kind: 'bramble' },
      { x: 2335, y: 426, w: 86, h: 16, kind: 'bramble' },
      { x: 3860, y: 411, w: 82, h: 16, kind: 'bramble' }
    );

    boulders.push(
      { x: 1840, y: 365, minX: 1450, maxX: 1865, r: 26, vx: -168, angle: 0, startX: 1840 },
      { x: 2540, y: 415, minX: 2190, maxX: 2560, r: 26, vx: -175, angle: 0, startX: 2540 },
      { x: 4070, y: 400, minX: 3710, maxX: 4100, r: 26, vx: -180, angle: 0, startX: 4070 }
    );

    critters.push(
      { x: 810, y: 391, minX: 780, maxX: 880, w: 44, h: 32, vx: 98, kind: 'raptor', stunTimer: 0, facing: 1 },
      { x: 2240, y: 411, minX: 2180, maxX: 2320, w: 44, h: 32, vx: 108, kind: 'raptor', stunTimer: 0, facing: 1 },
      { x: 3020, y: 366, minX: 2965, maxX: 3290, w: 44, h: 32, vx: 118, kind: 'raptor', stunTimer: 0, facing: 1 },
      { x: 3760, y: 396, minX: 3705, maxX: 3845, w: 40, h: 26, vx: 92, kind: 'beetle', stunTimer: 0, facing: 1 },
      { x: 4460, y: 381, minX: 4355, maxX: 4610, w: 44, h: 32, vx: -115, kind: 'raptor', stunTimer: 0, facing: -1 }
    );

    checkpoints.push(
      { x: 1455, y: 390, active: false },
      { x: 2975, y: 395, active: false }
    );

    idols.push(
      { x: 270, y: 460, h: 230, style: 'pillar' },
      { x: 1650, y: 390, h: 250, style: 'idol' },
      { x: 3180, y: 395, h: 245, style: 'idol' },
      { x: 4580, y: 410, h: 260, style: 'idol' }
    );

    addBlossomArc(310, 390, 110, 72, 5);
    addBlossomArc(640, 275, 105, 70, 5);
    addBlossomArc(1275, 250, 115, 75, 5);
    addBlossomArc(2020, 265, 110, 70, 5);
    addBlossomArc(2800, 255, 110, 70, 5);
    addBlossomArc(3540, 255, 110, 70, 5);
    addBlossomArc(4225, 225, 110, 80, 5);

    addCore(1660, 185);
    addCore(3175, 170);
    addCore(4225, 155);
    addHeart(3015, 345);
  }

  // Ambient fireflies / bioluminescent spores for visual richness
  const spores = [];
  for (let i = 0; i < 64; i++) {
    spores.push({
      x: (i * 97) % worldW,
      y: 70 + ((i * 53) % 410),
      r: 1.8 + (i % 4) * 0.9,
      phase: i * 0.7,
      speed: 12 + (i % 5) * 6,
      color: i % 3 === 0 ? theme.accent : theme.sunColor,
    });
  }

  return {
    index,
    theme,
    worldW,
    worldH,
    spawn,
    goal,
    platforms,
    mushrooms,
    vines,
    thermals,
    collectibles,
    hazards,
    boulders,
    critters,
    checkpoints,
    idols,
    spores,
  };
}

export function createGameState({ actIndex = 0 } = {}) {
  const level = buildAct(actIndex);
  return {
    actIndex,
    level,
    status: 'playing', // 'playing' | 'act_clear' | 'victory' | 'gameover'
    elapsed: 0,
    score: 0,
    blossoms: 0,
    coresCollected: 0,
    combo: 0,
    comboTimer: 0,
    actClearTimer: 0,
    shake: 0,
    cameraX: 0,
    cameraY: 0,
    checkpoint: { x: level.spawn.x, y: level.spawn.y },
    player: {
      x: level.spawn.x,
      y: level.spawn.y,
      w: 28,
      h: 44,
      vx: 0,
      vy: 0,
      facing: 1,
      hp: 3,
      maxHp: 3,
      onGround: false,
      onLedge: false,
      crouching: false,
      dropTimer: 0,
      coyoteTimer: 0,
      jumpBuffer: 0,
      jumpHeldPrev: false,
      actionHeldPrev: false,
      downHeldPrev: false,
      parachuteOpen: false,
      parachuteAmount: 0,
      vineId: null,
      vineGrabCooldown: 0,
      invulnTimer: 0,
      flareCooldown: 0,
      flarePulseTimer: 0,
      runPhase: 0,
    },
    particles: [],
    popups: [],
  };
}

export function loadActIntoState(S, actIndex, { keepScore = false } = {}) {
  const prevScore = keepScore ? S.score : 0;
  const prevBlossoms = keepScore ? S.blossoms : 0;
  const fresh = createGameState({ actIndex });
  Object.assign(S, fresh);
  S.score = prevScore;
  S.blossoms = prevBlossoms;
}

function spawnBurst(S, x, y, color, count = 10, speed = 150) {
  const pScale = typeof window !== 'undefined' ? (window.GamesParkGraphics?.getProfile?.()?.particleScale ?? 1) : 1;
  const maxParticles = Math.max(24, Math.round(160 * pScale));
  const scaledCount = Math.max(1, Math.round(count * pScale));
  for (let i = 0; i < scaledCount; i++) {
    const a = (Math.PI * 2 * i) / scaledCount + (Math.random() - 0.5) * 0.4;
    const sp = speed * (0.45 + Math.random() * 0.75);
    S.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 40,
      r: 2.5 + Math.random() * 3.5,
      color,
      life: 0.38 + Math.random() * 0.3,
      maxLife: 0.68,
    });
  }
  if (S.particles.length > maxParticles) {
    S.particles.splice(0, S.particles.length - maxParticles);
  }
}

function addPopup(S, x, y, text, color = '#ffe77a') {
  S.popups.push({ x, y, text, color, life: 0.95, maxLife: 0.95 });
}

function damagePlayer(S, events, knockDir = -1, fellInPit = false) {
  const p = S.player;
  if (!fellInPit && p.invulnTimer > 0) return;

  p.hp -= 1;
  p.vineId = null;
  p.parachuteOpen = false;
  S.combo = 0;
  S.shake = 10;
  events.push({ type: 'hurt' });
  spawnBurst(S, p.x + p.w * 0.5, p.y + p.h * 0.5, '#ff6b57', 14, 190);

  if (p.hp <= 0) {
    S.status = 'gameover';
    events.push({ type: 'gameover', cause: fellInPit ? 'Lost in the subterranean abyss!' : 'Overwhelmed by cavern hazards!' });
    return;
  }

  p.invulnTimer = 1.6;
  if (fellInPit) {
    p.x = S.checkpoint.x;
    p.y = S.checkpoint.y - 12;
    p.vx = 0;
    p.vy = -120;
    addPopup(S, p.x + 14, p.y - 10, 'BEACON RESPAWN', '#93c5fd');
  } else {
    p.vx = knockDir * 240;
    p.vy = -340;
    p.onGround = false;
  }
}

export function stepSimulation(S, input, dt = FIXED_DT) {
  const events = [];
  S.elapsed += dt;

  // Update floating popups & particles even during transitions
  for (let i = S.particles.length - 1; i >= 0; i--) {
    const pt = S.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 320 * dt;
    pt.life -= dt;
    if (pt.life <= 0) S.particles.splice(i, 1);
  }
  for (let i = S.popups.length - 1; i >= 0; i--) {
    const pop = S.popups[i];
    pop.y -= 36 * dt;
    pop.life -= dt;
    if (pop.life <= 0) S.popups.splice(i, 1);
  }
  if (S.shake > 0) S.shake = Math.max(0, S.shake - 28 * dt);

  if (S.status === 'act_clear') {
    S.actClearTimer -= dt;
    if (S.actClearTimer <= 0) {
      if (S.actIndex + 1 < ACT_THEMES.length) {
        const nextAct = S.actIndex + 1;
        loadActIntoState(S, nextAct, { keepScore: true });
        events.push({ type: 'act_start', actIndex: nextAct });
      } else {
        S.status = 'victory';
        events.push({ type: 'victory' });
      }
    }
    return events;
  }

  if (S.status !== 'playing') return events;

  const p = S.player;
  const lvl = S.level;
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const jumpPressed = Boolean(input.jump && !p.jumpHeldPrev);
  const actionPressed = Boolean(input.action && !p.actionHeldPrev);
  const downHeld = Boolean(input.down);
  const downPressed = Boolean(downHeld && !p.downHeldPrev);

  if (moveDir !== 0) p.facing = moveDir;
  if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  if (p.vineGrabCooldown > 0) p.vineGrabCooldown = Math.max(0, p.vineGrabCooldown - dt);
  if (p.flareCooldown > 0) p.flareCooldown = Math.max(0, p.flareCooldown - dt);
  if (p.flarePulseTimer > 0) p.flarePulseTimer = Math.max(0, p.flarePulseTimer - dt);
  if (p.dropTimer > 0) p.dropTimer = Math.max(0, p.dropTimer - dt);
  if (S.comboTimer > 0) {
    S.comboTimer -= dt;
    if (S.comboTimer <= 0) S.combo = 0;
  }

  // Update squash decay on bouncy mushrooms
  for (const m of lvl.mushrooms) {
    if (m.squash > 0) m.squash = Math.max(0, m.squash - 4.2 * dt);
  }

  // Signal Flare Pulse (stuns nearby critters & reveals cavern shimmer)
  if (actionPressed && p.flareCooldown <= 0 && !p.vineId) {
    p.flareCooldown = 0.72;
    p.flarePulseTimer = 0.28;
    events.push({ type: 'flare' });
    const pcx = p.x + p.w * 0.5;
    const pcy = p.y + p.h * 0.5;
    spawnBurst(S, pcx, pcy, '#ffe77a', 14, 210);
    for (const c of lvl.critters) {
      const dx = (c.x + c.w * 0.5) - pcx;
      const dy = (c.y + c.h * 0.5) - pcy;
      if (dx * dx + dy * dy < 155 * 155) {
        c.stunTimer = 3.2;
        S.score += 75;
        addPopup(S, c.x + c.w * 0.5, c.y - 12, 'STUNNED +75', '#ffe77a');
        spawnBurst(S, c.x + c.w * 0.5, c.y + c.h * 0.5, '#60a5fa', 10, 140);
      }
    }
  }

  // Update pendulum vines
  for (const v of lvl.vines) {
    const gravityRatio = 920 / v.len;
    if (p.vineId === v.id) {
      const pump = moveDir * 2.9;
      v.angVel += (-gravityRatio * Math.sin(v.angle) + pump) * dt;
      v.angVel *= 0.994;
      v.angle = Math.max(-1.18, Math.min(1.18, v.angle + v.angVel * dt));
    } else {
      const idleTarget = Math.sin(S.elapsed * 1.45 + v.ax * 0.01) * 0.14;
      v.angVel += (-gravityRatio * Math.sin(v.angle) + (idleTarget - v.angle) * 2.0) * dt;
      v.angVel *= 0.96;
      v.angle += v.angVel * dt;
    }
  }

  // Vine swing handling OR free platformer motion
  if (p.vineId) {
    const v = lvl.vines.find((item) => item.id === p.vineId);
    if (!v) {
      p.vineId = null;
    } else {
      const tipX = v.ax + Math.sin(v.angle) * v.len;
      const tipY = v.ay + Math.cos(v.angle) * v.len;
      p.x = tipX - p.w * 0.5;
      p.y = tipY - p.h * 0.32;
      p.vx = Math.cos(v.angle) * v.angVel * v.len;
      p.vy = -Math.sin(v.angle) * v.angVel * v.len;
      p.onGround = false;
      p.onLedge = false;
      p.crouching = false;
      p.parachuteOpen = false;

      if (jumpPressed) {
        p.vineId = null;
        p.vineGrabCooldown = 0.4;
        const swingBoostX = Math.cos(v.angle) * v.angVel * v.len * 1.15 + moveDir * 145;
        p.vx = Math.max(-440, Math.min(440, swingBoostX));
        p.vy = Math.min(-420, -Math.abs(v.angVel) * v.len * 0.45 - 390);
        events.push({ type: 'vine_launch' });
        spawnBurst(S, tipX, tipY, '#74c824', 8, 130);
      } else if (downPressed) {
        p.vineId = null;
        p.vineGrabCooldown = 0.35;
        p.vy = Math.max(p.vy, 120);
      }
    }
  } else {
    if (downPressed && p.onGround && p.onLedge) {
      p.dropTimer = 0.24;
      p.onGround = false;
      p.onLedge = false;
      p.coyoteTimer = 0;
      p.y += 4;
      p.vy = Math.max(p.vy, 175);
      spawnBurst(S, p.x + p.w * 0.5, p.y + p.h, '#93c5fd', 5, 85);
    }
    p.crouching = Boolean(p.onGround && downHeld);

    // Jump buffer & coyote time
    if (jumpPressed) p.jumpBuffer = 0.13;
    else if (p.jumpBuffer > 0) p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);

    if (p.onGround) p.coyoteTimer = 0.12;
    else if (p.coyoteTimer > 0) p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);

    // Horizontal acceleration
    const maxSpeed = p.crouching ? 132 : (p.parachuteOpen ? 250 : 292);
    const accel = p.onGround ? 1950 : (p.parachuteOpen ? 1250 : 1420);
    const drag = p.onGround ? 1850 : 480;

    if (moveDir !== 0) {
      p.vx += moveDir * accel * dt;
      if (Math.abs(p.vx) > maxSpeed) p.vx = Math.sign(p.vx) * maxSpeed;
    } else {
      if (Math.abs(p.vx) <= drag * dt) p.vx = 0;
      else p.vx -= Math.sign(p.vx) * drag * dt;
    }

    // Execute buffered jump
    if (p.jumpBuffer > 0 && p.coyoteTimer > 0) {
      p.vy = -545;
      p.onGround = false;
      p.onLedge = false;
      p.crouching = false;
      p.coyoteTimer = 0;
      p.jumpBuffer = 0;
      p.parachuteOpen = false;
      events.push({ type: 'jump' });
      spawnBurst(S, p.x + p.w * 0.5, p.y + p.h, '#f7d44e', 6, 95);
    }

    // Variable jump release
    if (!input.jump && p.vy < -220 && !input.glide) {
      p.vy += 900 * dt;
    }

    // Parachute Glide (hold Jump while descending OR hold dedicated Glide button in mid-air)
    const wantsChute = !p.onGround && (input.glide || (!downHeld && input.jump && p.vy > 18));
    if (wantsChute && !p.parachuteOpen) {
      p.parachuteOpen = true;
      events.push({ type: 'parachute' });
    } else if (!wantsChute || p.onGround) {
      p.parachuteOpen = false;
    }

    // Check emerald thermal updrafts
    let inThermal = null;
    const pcx = p.x + p.w * 0.5;
    const pcy = p.y + p.h * 0.5;
    for (const th of lvl.thermals) {
      if (pcx >= th.x && pcx <= th.x + th.w && pcy >= th.y && pcy <= th.y + th.h) {
        inThermal = th;
        break;
      }
    }

    // Gravity + thermal updraft
    if (p.parachuteOpen) {
      if (inThermal) {
        p.vy -= inThermal.lift * dt;
        if (p.vy < -280) p.vy = -280;
        if (Math.random() < 0.35) {
          const pScale = typeof window !== 'undefined' ? (window.GamesParkGraphics?.getProfile?.()?.particleScale ?? 1) : 1;
          const maxParticles = Math.max(24, Math.round(160 * pScale));
          if (S.particles.length < maxParticles) {
            S.particles.push({
              x: p.x + Math.random() * p.w,
              y: p.y + p.h,
              vx: (Math.random() - 0.5) * 35,
              vy: -140 - Math.random() * 80,
              r: 2.5,
              color: '#6ee7b7',
              life: 0.4,
              maxLife: 0.4,
            });
          }
        }
      } else {
        p.vy += 420 * dt;
        if (p.vy > 82) p.vy = 82;
      }
    } else {
      const fastDrop = !p.onGround && downHeld;
      p.vy += (fastDrop ? 2450 : 1320) * dt;
      if (inThermal && !fastDrop) p.vy -= inThermal.lift * 0.28 * dt;
      const maxFall = fastDrop ? 840 : 720;
      if (p.vy > maxFall) p.vy = maxFall;
    }

    // Horizontal motion + platform side collisions
    p.x += p.vx * dt;
    p.x = Math.max(12, Math.min(lvl.worldW - p.w - 12, p.x));
    for (const pl of lvl.platforms) {
      if (pl.style === 'ledge') continue; // one-way semi-solid canopy ledges
      if (p.x + p.w > pl.x && p.x < pl.x + pl.w && p.y + p.h > pl.y + 6 && p.y < pl.y + pl.h) {
        if (p.vx > 0) p.x = pl.x - p.w;
        else if (p.vx < 0) p.x = pl.x + pl.w;
        p.vx = 0;
      }
    }

    // Vertical motion + platform landing collisions
    const prevBottom = p.y + p.h;
    p.y += p.vy * dt;
    p.onGround = false;
    p.onLedge = false;

    for (const pl of lvl.platforms) {
      if (p.x + p.w - 4 > pl.x && p.x + 4 < pl.x + pl.w) {
        if (pl.style === 'ledge') {
          if (p.dropTimer <= 0 && p.vy >= 0 && prevBottom <= pl.y + 10 && p.y + p.h >= pl.y) {
            p.y = pl.y - p.h;
            p.vy = 0;
            p.onGround = true;
            p.onLedge = true;
          }
        } else {
          if (p.vy >= 0 && prevBottom <= pl.y + 16 && p.y + p.h >= pl.y) {
            p.y = pl.y - p.h;
            p.vy = 0;
            p.onGround = true;
            p.onLedge = false;
          } else if (p.vy < 0 && p.y <= pl.y + pl.h && p.y + p.h > pl.y + pl.h) {
            p.y = pl.y + pl.h;
            p.vy = 0;
          }
        }
      }
    }

    // Giant Spotted Bouncy Mushrooms
    for (const m of lvl.mushrooms) {
      const capTop = m.y - 38;
      if (
        p.vy >= -20 &&
        p.x + p.w > m.x - m.w * 0.48 &&
        p.x < m.x + m.w * 0.48 &&
        prevBottom <= capTop + 20 &&
        p.y + p.h >= capTop
      ) {
        p.y = capTop - p.h;
        p.vy = -m.power;
        p.onGround = false;
        p.parachuteOpen = false;
        m.squash = 1.0;
        events.push({ type: 'bounce' });
        spawnBurst(S, m.x, capTop, '#f7ebd4', 12, 165);
        spawnBurst(S, m.x, capTop, '#ff5964', 8, 120);
      }
    }

    // Grab nearby swinging vines in midair
    if (!p.onGround && p.vineGrabCooldown <= 0) {
      const cx = p.x + p.w * 0.5;
      const cy = p.y + p.h * 0.4;
      for (const v of lvl.vines) {
        const tipX = v.ax + Math.sin(v.angle) * v.len;
        const tipY = v.ay + Math.cos(v.angle) * v.len;
        const dx = cx - tipX;
        const dy = cy - tipY;
        const grabR = input.action ? 58 : 48;
        if (dx * dx + dy * dy < grabR * grabR) {
          p.vineId = v.id;
          v.angVel += Math.max(-2.4, Math.min(2.4, p.vx / v.len));
          p.parachuteOpen = false;
          events.push({ type: 'vine_grab' });
          spawnBurst(S, tipX, tipY, '#74c824', 6, 90);
          break;
        }
      }
    }
  }

  // Smooth parachute visual interpolation & run animation
  const chuteTarget = p.parachuteOpen ? 1 : 0;
  p.parachuteAmount += (chuteTarget - p.parachuteAmount) * Math.min(1, 14 * dt);
  if (p.onGround && Math.abs(p.vx) > 25) {
    p.runPhase += Math.abs(p.vx) * dt * 0.045;
  } else {
    p.runPhase += dt * 1.5;
  }

  // Pit fall
  if (p.y > lvl.worldH + 70) {
    damagePlayer(S, events, -p.facing, true);
  }

  // Update Rolling Stone Idol Boulders
  for (const b of lvl.boulders) {
    b.x += b.vx * dt;
    b.angle += (b.vx / b.r) * dt;
    if (b.x < b.minX) {
      b.x = b.maxX;
    } else if (b.x > b.maxX) {
      b.x = b.minX;
    }
    const dx = (p.x + p.w * 0.5) - b.x;
    const dy = (p.y + p.h * 0.5) - b.y;
    const hitDist = b.r + 14;
    if (dx * dx + dy * dy < hitDist * hitDist) {
      damagePlayer(S, events, dx >= 0 ? 1 : -1, false);
    }
  }

  // Update Cavern Critters (Spore Beetles & Subterranean Raptors)
  for (const c of lvl.critters) {
    if (c.stunTimer > 0) {
      c.stunTimer = Math.max(0, c.stunTimer - dt);
      continue;
    }
    c.x += c.vx * dt;
    if (c.x < c.minX) {
      c.x = c.minX;
      c.vx = Math.abs(c.vx);
    } else if (c.x + c.w > c.maxX) {
      c.x = c.maxX - c.w;
      c.vx = -Math.abs(c.vx);
    }
    c.facing = c.vx >= 0 ? 1 : -1;

    if (
      p.x + p.w - 4 > c.x &&
      p.x + 4 < c.x + c.w &&
      p.y + p.h - 4 > c.y &&
      p.y + 6 < c.y + c.h
    ) {
      // Stomping from above bounces & stuns!
      if (p.vy > 40 && p.y + p.h - c.y < 20) {
        c.stunTimer = 3.6;
        p.vy = -440;
        S.score += 150;
        events.push({ type: 'bounce' });
        addPopup(S, c.x + c.w * 0.5, c.y - 10, '+150', '#ffe77a');
        spawnBurst(S, c.x + c.w * 0.5, c.y + 8, '#38d9a9', 10, 150);
      } else {
        damagePlayer(S, events, p.x < c.x ? -1 : 1, false);
      }
    }
  }

  // Thorny Bioluminescent Brambles
  for (const h of lvl.hazards) {
    if (
      p.x + p.w - 6 > h.x &&
      p.x + 6 < h.x + h.w &&
      p.y + p.h > h.y + 3 &&
      p.y < h.y + h.h
    ) {
      damagePlayer(S, events, p.x < h.x ? -1 : 1, false);
    }
  }

  // Collectibles (Blue Star-Blossoms, Atomic Core Cells, Medkit Hearts)
  const pcx = p.x + p.w * 0.5;
  const pcy = p.y + p.h * 0.5;
  for (const item of lvl.collectibles) {
    if (item.collected) continue;
    const dx = pcx - item.x;
    const dy = pcy - item.y;
    const pickR = item.kind === 'core' ? 30 : 25;
    if (dx * dx + dy * dy < pickR * pickR) {
      item.collected = true;
      if (item.kind === 'blossom') {
        S.blossoms += 1;
        S.combo = Math.min(8, S.combo + 1);
        S.comboTimer = 2.6;
        const pts = 100 + (S.combo - 1) * 25;
        S.score += pts;
        events.push({ type: 'blossom', combo: S.combo });
        addPopup(S, item.x, item.y - 10, S.combo > 1 ? `+${pts} ×${S.combo}` : `+${pts}`, '#93c5fd');
        spawnBurst(S, item.x, item.y, '#60a5fa', 10, 130);
      } else if (item.kind === 'core') {
        S.coresCollected += 1;
        S.score += 350;
        events.push({ type: 'core' });
        addPopup(S, item.x, item.y - 12, 'ATOMIC CORE +350', '#6ee7b7');
        spawnBurst(S, item.x, item.y, '#38d9a9', 16, 185);
      } else if (item.kind === 'heart') {
        p.hp = Math.min(p.maxHp, p.hp + 1);
        S.score += 150;
        events.push({ type: 'core' });
        addPopup(S, item.x, item.y - 12, '♥ RATION KIT', '#ff8e85');
        spawnBurst(S, item.x, item.y, '#ff6b57', 12, 145);
      }
    }
  }

  // Soviet Radio Beacon Checkpoints
  for (const cp of lvl.checkpoints) {
    if (!cp.active && Math.abs(pcx - cp.x) < 38 && Math.abs(p.y + p.h - cp.y) < 75) {
      cp.active = true;
      S.checkpoint = { x: cp.x - 14, y: cp.y - 54 };
      S.score += 200;
      events.push({ type: 'checkpoint' });
      addPopup(S, cp.x, cp.y - 68, 'RADIO BEACON SAVED', '#ffe77a');
      spawnBurst(S, cp.x, cp.y - 44, '#f24d41', 14, 160);
    }
  }

  // Act Goal — Orpheus Sub-Probe / Atomic Core Capsule
  if (Math.abs(pcx - lvl.goal.x) < 52 && Math.abs(pcy - lvl.goal.y) < 90) {
    S.status = 'act_clear';
    S.actClearTimer = 1.65;
    const bonus = 500 + p.hp * 150 + S.coresCollected * 200;
    S.score += bonus;
    events.push({ type: S.actIndex === ACT_THEMES.length - 1 ? 'final_clear' : 'act_clear', bonus });
    addPopup(S, lvl.goal.x, lvl.goal.y - 60, `ACT CLEAR +${bonus}!`, '#ffe77a');
    spawnBurst(S, lvl.goal.x, lvl.goal.y - 20, '#ffe77a', 26, 240);
    spawnBurst(S, lvl.goal.x, lvl.goal.y - 20, '#38d9a9', 18, 190);
  }

  // Smooth Camera Look-ahead
  const targetCamX = Math.max(0, Math.min(lvl.worldW - 960, p.x - 320 + p.facing * 75));
  S.cameraX += (targetCamX - S.cameraX) * Math.min(1, 6.5 * dt);
  const targetCamY = Math.max(-70, Math.min(40, (p.y - 310) * 0.28));
  S.cameraY += (targetCamY - S.cameraY) * Math.min(1, 5.5 * dt);

  p.jumpHeldPrev = Boolean(input.jump);
  p.actionHeldPrev = Boolean(input.action);
  p.downHeldPrev = downHeld;

  return events;
}
