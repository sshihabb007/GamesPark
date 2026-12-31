// Teslagrad: Polarity Tower — Core Simulation Engine, Electromagnetic Physics & 4 Tower Chambers

export const FIXED_DT = 1 / 60;
export const TOTAL_CHAMBERS = 4;

export const COLORS = {
  blue: '#1eb8ff',
  blueGlow: '#8be6ff',
  blueDeep: '#0a5e9c',
  red: '#ff3b4e',
  redGlow: '#ff96a1',
  redDeep: '#9f1325',
  gold: '#f5c76b',
  amber: '#f58a1f',
};

export const CHAMBER_META = [
  {
    index: 0,
    code: 'I',
    id: 'induction-hall',
    name: 'Induction Hall',
    subtitle: 'Blue lifts, Red ceilings & first Blink grate',
    accentGrad: 'linear-gradient(90deg, #1eb8ff, #d49854, #ff3b4e)',
    bgTop: '#0b1525',
    bgMid: '#14263f',
    bgBot: '#1c2c3f',
    domeTint: 'rgba(116, 174, 224, 0.16)',
  },
  {
    index: 1,
    code: 'II',
    id: 'coil-shaft',
    name: 'Coil Shaft',
    subtitle: 'Soaring vertical Blue/Red shaft relay',
    accentGrad: 'linear-gradient(90deg, #1eb8ff, #4287c8, #ff3b4e)',
    bgTop: '#091220',
    bgMid: '#102138',
    bgBot: '#152538',
    domeTint: 'rgba(66, 176, 240, 0.18)',
  },
  {
    index: 2,
    code: 'III',
    id: 'dynamo-conduit',
    name: 'Dynamo Conduit',
    subtitle: 'Moving ferries, wind tunnels & twin grates',
    accentGrad: 'linear-gradient(90deg, #d99142, #ff3b4e, #1eb8ff)',
    bgTop: '#131624',
    bgMid: '#212236',
    bgBot: '#292226',
    domeTint: 'rgba(226, 166, 98, 0.16)',
  },
  {
    index: 3,
    code: 'IV',
    id: 'crown-spire',
    name: 'Crown Spire',
    subtitle: 'Stormlit cupola & the Crown Sentinel',
    accentGrad: 'linear-gradient(90deg, #ff3b4e, #f5c76b, #1eb8ff)',
    bgTop: '#0b1122',
    bgMid: '#182442',
    bgBot: '#242336',
    domeTint: 'rgba(245, 200, 112, 0.18)',
  },
];

function buildChamberBlueprint(index) {
  if (index === 0) {
    // Chamber I — Induction Hall (2400 x 960)
    return {
      ...CHAMBER_META[0],
      width: 2400,
      height: 960,
      spawn: { x: 138, y: 726 },
      solids: [
        // Perimeter shell
        { x: 0, y: 0, w: 40, h: 960, style: 'stone' },
        { x: 2360, y: 0, w: 40, h: 960, style: 'stone' },
        { x: 0, y: 0, w: 2400, h: 42, style: 'iron' },
        // Starting stone deck & plank bridge into the Blue shaft
        { x: 40, y: 780, w: 220, h: 180, style: 'stone' },
        { x: 260, y: 780, w: 210, h: 26, style: 'bridge' },
        { x: 260, y: 806, w: 210, h: 154, style: 'iron' },
        // Upper balcony & lower safety ledge
        { x: 470, y: 490, w: 200, h: 42, style: 'stone' },
        { x: 470, y: 780, w: 180, h: 180, style: 'stone' },
        // Overhead Red magnet ceiling beam over spike chasm (fully visible in 960x540 & 844x390!)
        { x: 670, y: 332, w: 420, h: 40, style: 'iron' },
        // Pit floor beneath Red ceiling glide
        { x: 650, y: 862, w: 460, h: 98, style: 'stone' },
        // Mid landing hall with Checkpoint + Electric Grate overhang
        { x: 1110, y: 520, w: 460, h: 440, style: 'stone' },
        { x: 1295, y: 210, w: 120, h: 100, style: 'stone' },
        // Second chasm floor + moving coil track girder
        { x: 1570, y: 862, w: 470, h: 98, style: 'stone' },
        { x: 1610, y: 760, w: 390, h: 24, style: 'iron' },
        // Exit sanctuary
        { x: 2040, y: 520, w: 320, h: 440, style: 'stone' },
      ],
      fields: [
        // Towering iconic Blue (−) lift shaft visible right on spawn
        { id: 'c1-f1', x: 270, y: 400, w: 190, h: 380, polarity: 'blue', dir: 'up', strength: 1.0 },
        // Vivid Red (+) ceiling magnet visible in opening frame (Blue cloak attracts UP!)
        { id: 'c1-f2', x: 682, y: 372, w: 396, h: 266, polarity: 'red', dir: 'down', strength: 1.05 },
        // Moving Blue (−) coil ferry across second spike pit
        {
          id: 'c1-f3', x: 1625, y: 460, w: 145, h: 300,
          polarity: 'blue', dir: 'up', strength: 1.05,
          moveAxis: 'x', moveRange: 215, moveSpeed: 0.7, phase: 0,
        },
      ],
      grates: [
        { id: 'c1-g1', x: 1344, y: 310, w: 22, h: 210 },
      ],
      switches: [],
      doors: [],
      spikes: [
        { x: 660, y: 836, w: 440, h: 26 },
        { x: 1580, y: 836, w: 450, h: 26 },
      ],
      checkpoints: [
        { id: 'c1-cp1', x: 1185, y: 520, activated: false },
      ],
      scrolls: [
        { id: 'c1-s1', x: 365, y: 530, collected: false },
        { id: 'c1-s2', x: 880, y: 446, collected: false },
        { id: 'c1-s3', x: 1455, y: 448, collected: false },
        { id: 'c1-s4', x: 1835, y: 420, collected: false },
      ],
      drones: [
        { id: 'c1-d1', x: 760, y: 635, minX: 680, maxX: 1030, baseY: 635, ampY: 22, speed: 92, dir: 1, boss: false },
        { id: 'c1-d2', x: 1790, y: 465, minX: 1640, maxX: 1990, baseY: 465, ampY: 28, speed: 108, dir: -1, boss: false },
      ],
      goal: { x: 2220, y: 520, isFinale: false },
      decorPipes: [
        { x: 52, y: 120, h: 660 },
        { x: 1124, y: 120, h: 400 },
        { x: 2305, y: 110, h: 410 },
      ],
    };
  }

  if (index === 1) {
    // Chamber II — Coil Shaft (1760 x 1560)
    return {
      ...CHAMBER_META[1],
      width: 1760,
      height: 1560,
      spawn: { x: 132, y: 1326 },
      solids: [
        // Perimeter
        { x: 0, y: 0, w: 40, h: 1560, style: 'stone' },
        { x: 1720, y: 0, w: 40, h: 1560, style: 'stone' },
        { x: 0, y: 0, w: 1760, h: 42, style: 'iron' },
        { x: 0, y: 1490, w: 1760, h: 70, style: 'stone' },
        // Bottom entrance floor
        { x: 40, y: 1380, w: 460, h: 110, style: 'stone' },
        // Left mid balcony (behind Electric Grate 1 for Scroll 1)
        { x: 40, y: 1040, w: 230, h: 44, style: 'stone' },
        { x: 195, y: 840, w: 75, h: 52, style: 'iron' },
        // Mid central gallery bridge
        { x: 500, y: 1080, w: 450, h: 40, style: 'bridge' },
        // Floor under Red lift shaft
        { x: 950, y: 1100, w: 240, h: 390, style: 'stone' },
        // Right checkpoint hall
        { x: 1190, y: 740, w: 530, h: 46, style: 'stone' },
        // Upper central shaft deck (connected to right hall by horizontal boost field)
        { x: 700, y: 740, w: 300, h: 44, style: 'stone' },
        // Top left spire sanctuary
        { x: 40, y: 380, w: 640, h: 46, style: 'stone' },
        { x: 520, y: 140, w: 100, h: 70, style: 'stone' },
        // Small brass scroll alcove right
        { x: 1480, y: 575, w: 200, h: 30, style: 'iron' },
      ],
      fields: [
        // First Blue vertical shaft (bottom -> mid gallery)
        { id: 'c2-f1', x: 280, y: 970, w: 210, h: 410, polarity: 'blue', dir: 'up', strength: 1.05 },
        // Second Red vertical shaft (mid gallery -> right checkpoint hall)
        { id: 'c2-f2', x: 960, y: 660, w: 220, h: 440, polarity: 'red', dir: 'up', strength: 1.08 },
        // Switchable horizontal bridge assist from right hall to central shaft
        { id: 'c2-f3', x: 1000, y: 580, w: 190, h: 160, polarity: 'blue', dir: 'left', strength: 1.0, switchId: 'c2-sw1' },
        // Tall central ascent shaft (central deck -> top sanctuary)
        { id: 'c2-f4', x: 710, y: 310, w: 260, h: 430, polarity: 'red', dir: 'up', strength: 1.1, switchId: 'c2-sw1' },
        // Mini Blue booster on right deck up to Scroll 3 ledge
        { id: 'c2-f5', x: 1330, y: 515, w: 135, h: 225, polarity: 'blue', dir: 'up', strength: 1.0 },
      ],
      grates: [
        { id: 'c2-g1', x: 222, y: 892, w: 22, h: 148 },
        { id: 'c2-g2', x: 558, y: 210, w: 22, h: 170 },
      ],
      switches: [
        { id: 'c2-s1', switchId: 'c2-sw1', x: 1585, y: 740, active: false, cooldown: 0 },
      ],
      doors: [
        { id: 'c2-door1', switchId: 'c2-sw1', x: 682, y: 210, w: 30, h: 170, openAmt: 0 },
      ],
      spikes: [
        { x: 500, y: 1464, w: 450, h: 26 },
        { x: 1190, y: 1464, w: 520, h: 26 },
      ],
      checkpoints: [
        { id: 'c2-cp1', x: 1265, y: 740, activated: false },
      ],
      scrolls: [
        { id: 'c2-s1', x: 122, y: 968, collected: false },
        { id: 'c2-s2', x: 1070, y: 820, collected: false },
        { id: 'c2-s3', x: 1585, y: 512, collected: false },
        { id: 'c2-s4', x: 435, y: 305, collected: false },
      ],
      drones: [
        { id: 'c2-d1', x: 700, y: 985, minX: 540, maxX: 900, baseY: 985, ampY: 20, speed: 102, dir: 1, boss: false },
        { id: 'c2-d2', x: 840, y: 560, minX: 700, maxX: 1020, baseY: 560, ampY: 24, speed: 112, dir: -1, boss: false },
        { id: 'c2-d3', x: 340, y: 278, minX: 220, maxX: 510, baseY: 278, ampY: 18, speed: 115, dir: 1, boss: false },
      ],
      goal: { x: 145, y: 380, isFinale: false },
      decorPipes: [
        { x: 52, y: 100, h: 1280 },
        { x: 1665, y: 100, h: 1320 },
      ],
    };
  }

  if (index === 2) {
    // Chamber III — Dynamo Conduit (2680 x 1080)
    return {
      ...CHAMBER_META[2],
      width: 2680,
      height: 1080,
      spawn: { x: 126, y: 826 },
      solids: [
        // Perimeter
        { x: 0, y: 0, w: 40, h: 1080, style: 'stone' },
        { x: 2640, y: 0, w: 40, h: 1080, style: 'stone' },
        { x: 0, y: 0, w: 2680, h: 42, style: 'iron' },
        // Entry deck
        { x: 40, y: 880, w: 280, h: 200, style: 'stone' },
        // Chasm 1 floor
        { x: 320, y: 980, w: 400, h: 100, style: 'stone' },
        // Mid-west dynamo island
        { x: 720, y: 830, w: 310, h: 250, style: 'stone' },
        // Upper central catwalk (split with hatch above switch bay)
        { x: 1030, y: 540, w: 310, h: 40, style: 'bridge' },
        { x: 1470, y: 540, w: 125, h: 40, style: 'bridge' },
        { x: 1135, y: 270, w: 115, h: 90, style: 'stone' },
        // Lower switch bay beneath catwalk hatch
        { x: 1330, y: 740, w: 265, h: 40, style: 'iron' },
        // Wide Chasm 2 floor + moving rail
        { x: 1030, y: 980, w: 1150, h: 100, style: 'stone' },
        { x: 1605, y: 850, w: 340, h: 22, style: 'iron' },
        // Overhead rail for moving Red ceiling magnet
        { x: 1830, y: 230, w: 360, h: 36, style: 'iron' },
        // East Blink-Gauntlet sanctuary
        { x: 2180, y: 560, w: 460, h: 520, style: 'stone' },
        { x: 2295, y: 290, w: 230, h: 80, style: 'stone' },
      ],
      fields: [
        // Horizontal Blue propulsion tunnel across Chasm 1
        { id: 'c3-f1', x: 320, y: 705, w: 385, h: 175, polarity: 'blue', dir: 'right', strength: 1.15 },
        // Oscillating Red vertical lift from dynamo island up to catwalk
        {
          id: 'c3-f2', x: 835, y: 455, w: 175, h: 375,
          polarity: 'red', dir: 'up', strength: 1.08,
          moveAxis: 'y', moveRange: 45, moveSpeed: 1.0, phase: 0,
        },
        // Blue lift back up from lower switch bay to catwalk
        { id: 'c3-f3', x: 1345, y: 490, w: 120, h: 250, polarity: 'blue', dir: 'up', strength: 1.05 },
        // Moving Blue ferry across first half of Chasm 2
        {
          id: 'c3-f4', x: 1620, y: 500, w: 140, h: 350,
          polarity: 'blue', dir: 'up', strength: 1.08,
          moveAxis: 'x', moveRange: 170, moveSpeed: 0.85, phase: 0,
        },
        // Moving ceiling magnet (flips to Red when Switch 1 is activated!)
        {
          id: 'c3-f5', x: 1845, y: 266, w: 220, h: 300,
          polarity: 'blue', dir: 'down', strength: 1.12,
          moveAxis: 'x', moveRange: 110, moveSpeed: 0.78, phase: 1.4,
          switchId: 'c3-sw1',
        },
      ],
      grates: [
        { id: 'c3-g1', x: 1182, y: 360, w: 22, h: 180 },
        { id: 'c3-g2', x: 2338, y: 370, w: 22, h: 190 },
        { id: 'c3-g3', x: 2470, y: 370, w: 22, h: 190 },
      ],
      switches: [
        { id: 'c3-s1', switchId: 'c3-sw1', x: 1525, y: 740, active: false, cooldown: 0 },
      ],
      doors: [
        { id: 'c3-door1', switchId: 'c3-sw1', x: 1560, y: 360, w: 30, h: 180, openAmt: 0 },
      ],
      spikes: [
        { x: 330, y: 954, w: 380, h: 26 },
        { x: 1040, y: 954, w: 1130, h: 26 },
      ],
      checkpoints: [
        { id: 'c3-cp1', x: 1085, y: 540, activated: false },
        { id: 'c3-cp2', x: 2245, y: 560, activated: false },
      ],
      scrolls: [
        { id: 'c3-s1', x: 515, y: 765, collected: false },
        { id: 'c3-s2', x: 1300, y: 452, collected: false },
        { id: 'c3-s3', x: 1975, y: 375, collected: false },
        { id: 'c3-s4', x: 2414, y: 465, collected: false },
      ],
      drones: [
        { id: 'c3-d1', x: 510, y: 650, minX: 370, maxX: 670, baseY: 650, ampY: 20, speed: 108, dir: 1, boss: false },
        { id: 'c3-d2', x: 1380, y: 458, minX: 1230, maxX: 1520, baseY: 458, ampY: 18, speed: 116, dir: -1, boss: false },
        { id: 'c3-d3', x: 1860, y: 625, minX: 1650, maxX: 2110, baseY: 625, ampY: 32, speed: 122, dir: 1, boss: false },
        { id: 'c3-d4', x: 2410, y: 400, minX: 2350, maxX: 2560, baseY: 400, ampY: 16, speed: 95, dir: -1, boss: false },
      ],
      goal: { x: 2575, y: 560, isFinale: false },
      decorPipes: [
        { x: 52, y: 120, h: 760 },
        { x: 735, y: 120, h: 710 },
        { x: 2590, y: 120, h: 440 },
      ],
    };
  }

  // Chamber IV — Crown Spire (2120 x 1680)
  return {
    ...CHAMBER_META[3],
    width: 2120,
    height: 1680,
    spawn: { x: 132, y: 1446 },
    solids: [
      // Perimeter
      { x: 0, y: 0, w: 40, h: 1680, style: 'stone' },
      { x: 2080, y: 0, w: 40, h: 1680, style: 'stone' },
      { x: 0, y: 0, w: 2120, h: 42, style: 'iron' },
      { x: 0, y: 1610, w: 2120, h: 70, style: 'stone' },
      // Entry stone floor
      { x: 40, y: 1500, w: 420, h: 110, style: 'stone' },
      // Tier 1 twin-shaft separator pillar & coil bases
      { x: 460, y: 1500, w: 170, h: 110, style: 'iron' },
      { x: 630, y: 1240, w: 150, h: 370, style: 'stone' },
      { x: 780, y: 1400, w: 180, h: 210, style: 'iron' },
      // Tier 1 upper right gallery (Checkpoint 1 + Grate 1 + Switch 1)
      { x: 960, y: 1080, w: 720, h: 46, style: 'stone' },
      { x: 1125, y: 820, w: 100, h: 80, style: 'stone' },
      // Coil base for east ascent column
      { x: 1680, y: 1100, w: 320, h: 46, style: 'iron' },
      // Tier 2 east deck (stops before east ascent shaft at x=1740!)
      { x: 1320, y: 660, w: 410, h: 46, style: 'stone' },
      // Overhead steel arch for high Red ceiling sky-bridge
      { x: 760, y: 380, w: 540, h: 40, style: 'iron' },
      // Tier 2 west landing (Grate 2 + Checkpoint 2)
      { x: 320, y: 660, w: 430, h: 46, style: 'stone' },
      { x: 630, y: 400, w: 100, h: 72, style: 'stone' },
      // Elevator base west
      { x: 100, y: 680, w: 220, h: 44, style: 'iron' },
      // Tier 3 — Crown Cupola Summit Bridge!
      { x: 320, y: 320, w: 1440, h: 46, style: 'bridge' },
      { x: 470, y: 90, w: 110, h: 52, style: 'stone' },
    ],
    fields: [
      // Tier 1 Blue lift shaft
      { id: 'c4-f1', x: 465, y: 1110, w: 160, h: 390, polarity: 'blue', dir: 'up', strength: 1.08 },
      // Tier 1 Red lift shaft right beside it
      { id: 'c4-f2', x: 785, y: 980, w: 170, h: 420, polarity: 'red', dir: 'up', strength: 1.1 },
      // Tier 1->2 East Ascent Column
      { id: 'c4-f3', x: 1740, y: 600, w: 200, h: 500, polarity: 'blue', dir: 'up', strength: 1.12 },
      // Tier 2 High Red Ceiling Magnet Bridge (East -> West)
      { id: 'c4-f4', x: 768, y: 420, w: 524, h: 250, polarity: 'red', dir: 'down', strength: 1.12 },
      // Tier 2->3 Crown Cupola Elevator (Moving oscillated Blue lift!)
      {
        id: 'c4-f5', x: 115, y: 245, w: 195, h: 435,
        polarity: 'blue', dir: 'up', strength: 1.12,
        moveAxis: 'y', moveRange: 24, moveSpeed: 1.1, phase: 0,
      },
    ],
    grates: [
      { id: 'c4-g1', x: 1164, y: 900, w: 22, h: 180 },
      { id: 'c4-g2', x: 668, y: 472, w: 22, h: 188 },
      { id: 'c4-g3', x: 514, y: 142, w: 22, h: 178 },
    ],
    switches: [
      { id: 'c4-s1', switchId: 'c4-spire', x: 1520, y: 1080, active: false, cooldown: 0 },
    ],
    doors: [
      { id: 'c4-door1', switchId: 'c4-spire', x: 1665, y: 880, w: 32, h: 200, openAmt: 0 },
    ],
    spikes: [
      { x: 960, y: 1584, w: 1110, h: 26 },
    ],
    checkpoints: [
      { id: 'c4-cp1', x: 1025, y: 1080, activated: false },
      { id: 'c4-cp2', x: 435, y: 660, activated: false },
    ],
    scrolls: [
      { id: 'c4-s1', x: 870, y: 1105, collected: false },
      { id: 'c4-s2', x: 1345, y: 965, collected: false },
      { id: 'c4-s3', x: 1030, y: 492, collected: false },
      { id: 'c4-s4', x: 1055, y: 206, collected: false },
    ],
    drones: [
      { id: 'c4-d1', x: 690, y: 1060, minX: 490, maxX: 920, baseY: 1060, ampY: 22, speed: 115, dir: 1, boss: false },
      { id: 'c4-d2', x: 1380, y: 985, minX: 1220, maxX: 1590, baseY: 985, ampY: 20, speed: 120, dir: -1, boss: false },
      { id: 'c4-d3', x: 1020, y: 585, minX: 810, maxX: 1250, baseY: 585, ampY: 26, speed: 128, dir: 1, boss: false },
      // Crown Clockwork Sentinel guarding the Summit Dynamo!
      { id: 'c4-boss', x: 1080, y: 228, minX: 720, maxX: 1390, baseY: 228, ampY: 36, speed: 148, dir: -1, boss: true },
    ],
    goal: { x: 1585, y: 320, isFinale: true },
    decorPipes: [
      { x: 52, y: 100, h: 1400 },
      { x: 2020, y: 100, h: 1400 },
    ],
  };
}

function hydrateChamber(index) {
  const bp = buildChamberBlueprint(index);
  return {
    ...bp,
    solids: bp.solids.map((s) => ({ ...s })),
    fields: bp.fields.map((f) => ({
      ...f,
      baseX: f.x,
      baseY: f.y,
      curX: f.x,
      curY: f.y,
      activePolarity: f.polarity,
    })),
    grates: bp.grates.map((g) => ({ ...g })),
    switches: bp.switches.map((sw) => ({ ...sw })),
    doors: bp.doors.map((d) => ({ ...d, baseY: d.y, curY: d.y, openAmt: 0 })),
    spikes: bp.spikes.map((sp) => ({ ...sp })),
    checkpoints: bp.checkpoints.map((cp) => ({ ...cp })),
    scrolls: bp.scrolls.map((sc) => ({ ...sc })),
    drones: bp.drones.map((dr) => ({
      ...dr,
      w: dr.boss ? 56 : 36,
      h: dr.boss ? 38 : 26,
      flapPhase: Math.random() * Math.PI * 2,
      stunTimer: 0,
    })),
    goal: { ...bp.goal },
    decorPipes: bp.decorPipes.map((p) => ({ ...p })),
  };
}

export function createGameState({ seed = 1895, stageIndex = 0 } = {}) {
  const clampedStage = Math.max(0, Math.min(TOTAL_CHAMBERS - 1, stageIndex | 0));
  const level = hydrateChamber(clampedStage);
  const state = {
    seed,
    stageIndex: clampedStage,
    status: 'playing', // 'playing' | 'chamber_clear' | 'won' | 'gameover'
    score: 0,
    totalScrollsCollected: 0,
    chamberScrolls: 0,
    health: 4,
    maxHealth: 4,
    elapsedSec: 0,
    clearTimer: 0,
    shakeTimer: 0,
    shakeMag: 0,
    level,
    checkpoint: { x: level.spawn.x, y: level.spawn.y },
    player: {
      x: level.spawn.x,
      y: level.spawn.y,
      w: 28,
      h: 44,
      vx: 0,
      vy: 0,
      facing: 1,
      polarity: 'blue', // 'blue' (−) | 'red' (+)
      onGround: false,
      onWall: 0, // -1 left wall, 1 right wall, 0 none
      coyoteTimer: 0,
      jumpBuffer: 0,
      blinkTimer: 0,
      blinkCooldown: 0,
      blinkDirX: 1,
      blinkDirY: 0,
      invulnTimer: 0,
      pulseTimer: 0,
      pulsePolarity: 'blue',
      inFieldMode: null, // null | 'repel' | 'attract'
      inFieldDir: null,
      inFieldPolarity: null,
      runCycle: 0,
      cloakSway: 0,
    },
    prevInputs: { jump: false, polarity: false, blink: false },
    camera: { x: 0, y: Math.max(0, level.spawn.y - 460) },
    particles: [],
    afterimages: [],
    arcs: [],
    floatingTexts: [],
  };
  return state;
}

export function loadChamberIntoState(S, stageIndex, { preserveScore = true } = {}) {
  const clamped = Math.max(0, Math.min(TOTAL_CHAMBERS - 1, stageIndex | 0));
  const level = hydrateChamber(clamped);
  S.stageIndex = clamped;
  S.level = level;
  S.status = 'playing';
  S.clearTimer = 0;
  S.chamberScrolls = 0;
  if (!preserveScore) {
    S.score = 0;
    S.totalScrollsCollected = 0;
  }
  S.health = S.maxHealth;
  S.checkpoint = { x: level.spawn.x, y: level.spawn.y };
  const p = S.player;
  p.x = level.spawn.x;
  p.y = level.spawn.y;
  p.vx = 0;
  p.vy = 0;
  p.facing = 1;
  p.polarity = 'blue';
  p.onGround = false;
  p.onWall = 0;
  p.coyoteTimer = 0;
  p.jumpBuffer = 0;
  p.blinkTimer = 0;
  p.blinkCooldown = 0;
  p.invulnTimer = 0;
  p.pulseTimer = 0;
  p.inFieldMode = null;
  p.inFieldDir = null;
  p.inFieldPolarity = null;
  S.particles.length = 0;
  S.afterimages.length = 0;
  S.arcs.length = 0;
  S.floatingTexts.length = 0;
  S.camera.x = Math.max(0, p.x - 240);
  S.camera.y = Math.max(0, Math.min(level.height - 600, p.y - 420));
  return S;
}

function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function spawnParticles(S, x, y, count, color, speedMin = 40, speedMax = 180, life = 0.45, size = 3.5) {
  const pScale = typeof window !== 'undefined' ? (window.GamesParkGraphics?.getProfile?.()?.particleScale ?? 1) : 1;
  const maxParticles = Math.max(24, Math.round(160 * pScale));
  const scaledCount = Math.max(1, Math.round(count * pScale));
  for (let i = 0; i < scaledCount; i++) {
    if (S.particles.length >= maxParticles) S.particles.shift();
    const ang = Math.random() * Math.PI * 2;
    const spd = speedMin + Math.random() * (speedMax - speedMin);
    S.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 20,
      life,
      maxLife: life,
      color,
      size: size * (0.65 + Math.random() * 0.7),
    });
  }
}

function spawnFloatingText(S, x, y, text, color) {
  S.floatingTexts.push({ x, y, vy: -42, text, color, life: 1.05, maxLife: 1.05 });
}

function spawnArc(S, x1, y1, x2, y2, color, life = 0.22) {
  S.arcs.push({ x1, y1, x2, y2, color, life, maxLife: life, seed: Math.random() * 100 });
}

function getActiveColliders(S) {
  const list = [];
  const solids = S.level.solids;
  for (let i = 0; i < solids.length; i++) list.push(solids[i]);
  const doors = S.level.doors;
  for (let i = 0; i < doors.length; i++) {
    const d = doors[i];
    if (d.openAmt < 0.85) {
      list.push({ x: d.x, y: d.curY, w: d.w, h: d.h * (1 - d.openAmt * 0.92), style: 'door' });
    }
  }
  return list;
}

function triggerSwitch(S, sw, events) {
  if (sw.cooldown > 0) return;
  sw.cooldown = 0.5;
  sw.active = !sw.active;
  S.score += 100;
  S.shakeTimer = 0.16;
  S.shakeMag = 4;

  // Flip linked polarity fields
  for (const f of S.level.fields) {
    if (f.switchId === sw.switchId) {
      f.activePolarity = f.activePolarity === 'blue' ? 'red' : 'blue';
      spawnArc(
        S,
        sw.x,
        sw.y - 26,
        f.curX + f.w * 0.5,
        f.curY + f.h * 0.5,
        f.activePolarity === 'blue' ? COLORS.blueGlow : COLORS.redGlow,
        0.38,
      );
    }
  }

  // Open linked doors
  for (const d of S.level.doors) {
    if (d.switchId === sw.switchId) {
      d.targetOpen = sw.active ? 1 : 0;
      spawnArc(S, sw.x, sw.y - 26, d.x + d.w * 0.5, d.y + d.h * 0.5, COLORS.gold, 0.42);
    }
  }

  spawnParticles(S, sw.x, sw.y - 28, 18, COLORS.gold, 60, 210, 0.5, 4);
  spawnFloatingText(S, sw.x, sw.y - 54, 'RELAY FLIPPED!', COLORS.gold);
  events.push({ type: 'switch' });
}

function hurtPlayer(S, events, respawnToCheckpoint = false, reason = 'Shocked') {
  const p = S.player;
  if (p.invulnTimer > 0 && !respawnToCheckpoint) return;

  S.health = Math.max(0, S.health - 1);
  p.invulnTimer = 1.3;
  p.blinkTimer = 0;
  S.shakeTimer = 0.25;
  S.shakeMag = 7;

  spawnParticles(S, p.x + p.w * 0.5, p.y + p.h * 0.5, 22, '#ff6a78', 80, 260, 0.55, 4.5);
  spawnFloatingText(S, p.x + p.w * 0.5, p.y - 12, reason, '#ff8e99');
  events.push({ type: 'hurt' });

  if (S.health <= 0) {
    S.status = 'gameover';
    events.push({ type: 'gameover' });
    return;
  }

  if (respawnToCheckpoint) {
    p.x = S.checkpoint.x;
    p.y = S.checkpoint.y;
    p.vx = 0;
    p.vy = 0;
    p.onGround = false;
    spawnParticles(S, p.x + p.w * 0.5, p.y + p.h * 0.5, 16, COLORS.blueGlow, 50, 170, 0.45, 3.5);
  } else {
    p.vy = -280;
    p.vx = -p.facing * 220;
  }
}

export function stepSimulation(S, input, dt = FIXED_DT) {
  const events = [];
  S.elapsedSec += dt;

  // Screen shake decay
  if (S.shakeTimer > 0) {
    S.shakeTimer = Math.max(0, S.shakeTimer - dt);
  }

  // Update visual particles / arcs / floating texts even during clear celebration
  for (let i = S.particles.length - 1; i >= 0; i--) {
    const pt = S.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      S.particles.splice(i, 1);
      continue;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.96;
    pt.vy += 120 * dt;
  }
  for (let i = S.afterimages.length - 1; i >= 0; i--) {
    S.afterimages[i].life -= dt;
    if (S.afterimages[i].life <= 0) S.afterimages.splice(i, 1);
  }
  for (let i = S.arcs.length - 1; i >= 0; i--) {
    S.arcs[i].life -= dt;
    if (S.arcs[i].life <= 0) S.arcs.splice(i, 1);
  }
  for (let i = S.floatingTexts.length - 1; i >= 0; i--) {
    const ft = S.floatingTexts[i];
    ft.life -= dt;
    ft.y += ft.vy * dt;
    if (ft.life <= 0) S.floatingTexts.splice(i, 1);
  }

  // Chamber clear brief transition into next chamber
  if (S.status === 'chamber_clear') {
    S.clearTimer -= dt;
    if (S.clearTimer <= 0) {
      const nextIdx = S.stageIndex + 1;
      if (nextIdx < TOTAL_CHAMBERS) {
        loadChamberIntoState(S, nextIdx, { preserveScore: true });
        events.push({ type: 'chamber_entered', stageIndex: nextIdx, level: S.level });
      } else {
        S.status = 'won';
        events.push({ type: 'victory' });
      }
    }
    return events;
  }

  if (S.status !== 'playing') {
    return events;
  }

  const L = S.level;
  const p = S.player;

  // Update moving magnetic fields
  for (const f of L.fields) {
    if (f.moveAxis === 'x' && f.moveRange) {
      const t = (Math.sin(S.elapsedSec * f.moveSpeed + (f.phase || 0)) + 1) * 0.5;
      f.curX = f.baseX + t * f.moveRange;
      f.curY = f.baseY;
    } else if (f.moveAxis === 'y' && f.moveRange) {
      const t = (Math.sin(S.elapsedSec * f.moveSpeed + (f.phase || 0)) + 1) * 0.5;
      f.curX = f.baseX;
      f.curY = f.baseY - t * f.moveRange;
    } else {
      f.curX = f.baseX;
      f.curY = f.baseY;
    }
  }

  // Update retracting brass doors
  for (const d of L.doors) {
    const target = d.targetOpen || 0;
    d.openAmt += (target - d.openAmt) * Math.min(1, dt * 7);
    d.curY = d.baseY - d.openAmt * d.h * 0.92;
  }

  // Update switches cooldown
  for (const sw of L.switches) {
    if (sw.cooldown > 0) sw.cooldown = Math.max(0, sw.cooldown - dt);
  }

  // Update Clockwork Birds / Drones
  for (const dr of L.drones) {
    dr.flapPhase += dt * (dr.boss ? 11 : 14);
    if (dr.stunTimer > 0) {
      dr.stunTimer = Math.max(0, dr.stunTimer - dt);
      if (Math.random() < 0.25) {
        spawnParticles(S, dr.x, dr.y, 1, COLORS.blueGlow, 25, 85, 0.25, 2.6);
      }
      continue;
    }
    dr.x += dr.dir * dr.speed * dt;
    if (dr.x <= dr.minX) { dr.x = dr.minX; dr.dir = 1; }
    if (dr.x >= dr.maxX) { dr.x = dr.maxX; dr.dir = -1; }
    dr.y = dr.baseY + Math.sin(S.elapsedSec * (dr.boss ? 2.6 : 2.1) + dr.minX * 0.01) * dr.ampY;
  }

  // Edge-triggered inputs
  const jumpPressed = Boolean(input.jump) && !S.prevInputs.jump;
  const polarityPressed = Boolean(input.polarity) && !S.prevInputs.polarity;
  const blinkPressed = Boolean(input.blink) && !S.prevInputs.blink;
  const downHeld = Boolean(input.down);
  const downPressed = downHeld && !S.prevInputs.down;
  S.prevInputs.jump = Boolean(input.jump);
  S.prevInputs.polarity = Boolean(input.polarity);
  S.prevInputs.blink = Boolean(input.blink);
  S.prevInputs.down = downHeld;

  // Cooldowns & timers
  if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  if (p.blinkCooldown > 0) p.blinkCooldown = Math.max(0, p.blinkCooldown - dt);
  if (p.pulseTimer > 0) p.pulseTimer = Math.max(0, p.pulseTimer - dt);
  if (p.coyoteTimer > 0) p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
  if (p.jumpBuffer > 0) p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
  if (jumpPressed) p.jumpBuffer = 0.13;

  // Polarity Toggle (Blue <-> Red) + Electromagnetic Pulse Wave
  if (polarityPressed) {
    p.polarity = p.polarity === 'blue' ? 'red' : 'blue';
    p.pulseTimer = 0.34;
    p.pulsePolarity = p.polarity;
    const cx = p.x + p.w * 0.5;
    const cy = p.y + p.h * 0.5;
    const col = p.polarity === 'blue' ? COLORS.blue : COLORS.red;
    spawnParticles(S, cx, cy, 14, col, 70, 210, 0.38, 3.6);
    events.push({ type: 'polarity', polarity: p.polarity });

    // Stun nearby clockwork drones with magnetic pulse
    for (const dr of L.drones) {
      const dist = Math.hypot(dr.x - cx, dr.y - cy);
      if (dist <= 112 && dr.stunTimer <= 0) {
        dr.stunTimer = dr.boss ? 1.55 : 2.2;
        S.score += dr.boss ? 150 : 75;
        spawnArc(S, cx, cy, dr.x, dr.y, col, 0.28);
        spawnParticles(S, dr.x, dr.y, 12, COLORS.amber, 50, 180, 0.4, 3.5);
        spawnFloatingText(S, dr.x, dr.y - 24, 'STUNNED +75', COLORS.gold);
        events.push({ type: 'stun_drone' });
      }
    }
    // Also activate nearby polarity switch
    for (const sw of L.switches) {
      if (Math.hypot(sw.x - cx, (sw.y - 24) - cy) <= 88) {
        triggerSwitch(S, sw, events);
      }
    }
  }

  // Horizontal movement intention
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveDir !== 0) p.facing = moveDir;

  // Blink-Dash trigger (phases safely through electric barrier grates & drones; supports downward magnetic blink!)
  const wantsDownBlink = (blinkPressed && downHeld && !p.onGround) || (downPressed && !p.onGround && p.vy > 180 && p.blinkCooldown <= 0 && !p.inFieldMode);
  if ((blinkPressed || wantsDownBlink) && p.blinkCooldown <= 0 && p.blinkTimer <= 0) {
    p.blinkTimer = 0.14;
    p.blinkCooldown = 0.65;
    if (wantsDownBlink) {
      p.blinkDirX = moveDir * 0.32;
      p.blinkDirY = 1;
      p.vx = p.blinkDirX * 920;
      p.vy = 860;
    } else {
      p.blinkDirX = moveDir !== 0 ? moveDir : p.facing;
      p.blinkDirY = 0;
      p.vx = p.blinkDirX * 980;
      p.vy = 0;
    }
    p.invulnTimer = Math.max(p.invulnTimer, 0.22);
    S.shakeTimer = 0.1;
    S.shakeMag = 3;
    const cx = p.x + p.w * 0.5;
    const cy = p.y + p.h * 0.5;
    const col = p.polarity === 'blue' ? COLORS.blueGlow : COLORS.redGlow;
    spawnParticles(S, cx, cy, 16, col, 90, 260, 0.34, 3.8);
    spawnArc(S, cx, cy, cx + p.blinkDirX * 96, cy + p.blinkDirY * 88, '#ffffff', 0.2);
    events.push({ type: 'blink' });
  }

  // Compute active electromagnetic field forces
  p.inFieldMode = null;
  p.inFieldDir = null;
  p.inFieldPolarity = null;
  let fieldFx = 0;
  let fieldFy = 0;
  let hoveringUp = false;
  let clingingCeiling = false;

  const pcx = p.x + p.w * 0.5;
  const pcy = p.y + p.h * 0.5;

  for (const f of L.fields) {
    if (rectsOverlap(p.x, p.y, p.w, p.h, f.curX, f.curY, f.w, f.h)) {
      const samePolarity = p.polarity === f.activePolarity;
      const mode = samePolarity ? 'repel' : 'attract';
      const sign = samePolarity ? 1 : -1;
      const str = f.strength || 1.0;

      p.inFieldMode = mode;
      p.inFieldDir = f.dir;
      p.inFieldPolarity = f.activePolarity;

      // Emitter dir points AWAY from coil (repel direction)
      if (f.dir === 'up') {
        if (sign > 0 && !downHeld) {
          // SAME polarity over floor coil -> smooth buoyant levitation UP!
          hoveringUp = true;
          const distFromTop = Math.max(0, pcy - f.curY);
          const nearTopFactor = Math.min(1, distFromTop / 72);
          const targetVy = -300 * str * nearTopFactor + Math.sin(S.elapsedSec * 7.5) * 18;
          fieldFy += (targetVy - p.vy) * 9.5;
        } else if (sign < 0) {
          // OPPOSITE polarity -> pull downward toward floor coil
          fieldFy += 920 * str;
        }
      } else if (f.dir === 'down') {
        if (sign < 0 && !downHeld) {
          // OPPOSITE polarity under ceiling coil -> ATTRACT smoothly UP to glide along ceiling!
          clingingCeiling = true;
          const distFromCoil = Math.max(0, pcy - (f.curY + 34));
          const targetVy = distFromCoil > 18 ? -325 * str : Math.sin(S.elapsedSec * 6.8) * 18;
          fieldFy += (targetVy - p.vy) * 9.8;
        } else if (sign > 0) {
          // SAME polarity under ceiling coil -> repel downward
          fieldFy += 860 * str;
        }
      } else if (f.dir === 'right') {
        fieldFx += sign * 1250 * str;
        if (sign > 0) {
          // Gentle anti-gravity glide support in horizontal wind tunnel
          fieldFy += (-60 - p.vy) * 5.2;
        }
      } else if (f.dir === 'left') {
        fieldFx -= sign * 1250 * str;
        if (sign > 0) {
          fieldFy += (-60 - p.vy) * 5.2;
        }
      }

      // Magnetic field sparks + subtle sound hum
      if (Math.random() < 0.35) {
        const sparkCol = f.activePolarity === 'blue' ? COLORS.blueGlow : COLORS.redGlow;
        spawnParticles(S, pcx + (Math.random() - 0.5) * 24, pcy + (Math.random() - 0.5) * 28, 1, sparkCol, 20, 75, 0.32, 2.8);
      }
      events.push({ type: 'field_hum', mode });
    }
  }

  // Movement & Gravity integration
  if (p.blinkTimer > 0) {
    p.blinkTimer = Math.max(0, p.blinkTimer - dt);
    p.vx = p.blinkDirX * (p.blinkDirY ? 920 : 980);
    p.vy = p.blinkDirY ? p.blinkDirY * 860 : 0;
    S.afterimages.push({
      x: p.x,
      y: p.y,
      facing: p.facing,
      polarity: p.polarity,
      life: 0.22,
      maxLife: 0.22,
    });
    if (p.blinkTimer <= 0) {
      p.vx = p.blinkDirX * 210;
      if (p.blinkDirY) p.vy = 260;
      p.blinkDirY = 0;
    }
  } else {
    const maxSpeed = 280;
    const accel = p.onGround ? 2100 : 1450;
    const friction = p.onGround ? 1950 : 520;

    if (moveDir !== 0) {
      p.vx += moveDir * accel * dt;
      if (Math.abs(p.vx) > maxSpeed && Math.abs(fieldFx) < 10) {
        p.vx = Math.sign(p.vx) * maxSpeed;
      }
    } else if (Math.abs(fieldFx) < 10) {
      const decel = friction * dt;
      if (Math.abs(p.vx) <= decel) p.vx = 0;
      else p.vx -= Math.sign(p.vx) * decel;
    }

    // Apply horizontal magnetic force
    if (fieldFx !== 0) {
      p.vx += fieldFx * dt;
      p.vx = Math.max(-440, Math.min(440, p.vx));
    }

    // Jump / Wall-Jump execution
    if (p.jumpBuffer > 0) {
      if (p.coyoteTimer > 0 || hoveringUp || clingingCeiling) {
        p.vy = clingingCeiling ? 140 : -525;
        p.onGround = false;
        p.coyoteTimer = 0;
        p.jumpBuffer = 0;
        spawnParticles(S, pcx, p.y + p.h, 7, '#c6dff8', 40, 120, 0.28, 2.8);
        events.push({ type: 'jump' });
      } else if (p.onWall !== 0) {
        p.vy = -485;
        p.vx = -p.onWall * 310;
        p.facing = -p.onWall;
        p.jumpBuffer = 0;
        spawnParticles(S, p.onWall > 0 ? p.x + p.w : p.x, pcy, 8, '#d4e4f7', 50, 140, 0.28, 3);
        events.push({ type: 'wall_jump' });
      }
    }

    // Variable jump release damping
    if (!input.jump && p.vy < -180 && !hoveringUp && !clingingCeiling) {
      p.vy *= 0.88;
    }

    // Gravity + Vertical magnetic forces (+ downward fast-fall when holding Down)
    if (!hoveringUp && !clingingCeiling) {
      const fastFallMult = downHeld && !p.onGround ? 1.85 : 1.0;
      p.vy += 1180 * fastFallMult * dt;
    }
    p.vy += fieldFy * dt;

    // Wall slide cap (holding Down releases wall-slide for quick drop)
    if (p.onWall !== 0 && p.vy > 190 && moveDir === p.onWall && !hoveringUp && !downHeld) {
      p.vy = 190;
    }
    p.vy = Math.max(-540, Math.min(downHeld ? 760 : 640, p.vy));
  }

  // Axis-separated AABB collision resolution against solids + closed doors
  const colliders = getActiveColliders(S);

  // Move X
  p.x += p.vx * dt;
  p.onWall = 0;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (rectsOverlap(p.x, p.y, p.w, p.h, c.x, c.y, c.w, c.h)) {
      if (p.vx > 0) {
        p.x = c.x - p.w;
        p.vx = 0;
        p.onWall = 1;
        if (p.blinkTimer > 0) p.blinkTimer = 0;
      } else if (p.vx < 0) {
        p.x = c.x + c.w;
        p.vx = 0;
        p.onWall = -1;
        if (p.blinkTimer > 0) p.blinkTimer = 0;
      }
    }
  }

  // Move Y
  p.y += p.vy * dt;
  p.onGround = false;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (rectsOverlap(p.x, p.y, p.w, p.h, c.x, c.y, c.w, c.h)) {
      if (p.vy > 0) {
        p.y = c.y - p.h;
        p.vy = 0;
        p.onGround = true;
        if (p.blinkTimer > 0 && p.blinkDirY > 0) { p.blinkTimer = 0; p.blinkDirY = 0; }
      } else if (p.vy < 0) {
        p.y = c.y + c.h;
        p.vy = 0;
        if (p.blinkTimer > 0 && p.blinkDirY < 0) { p.blinkTimer = 0; p.blinkDirY = 0; }
      }
    }
  }

  if (p.onGround) {
    p.coyoteTimer = 0.12;
  }

  // Animation states
  if (p.onGround && Math.abs(p.vx) > 20) {
    p.runCycle += dt * Math.abs(p.vx) * 0.055;
  }
  const targetSway = Math.max(-1, Math.min(1, -p.vx / 260));
  p.cloakSway += (targetSway - p.cloakSway) * Math.min(1, dt * 10);

  // Electric Barrier Grates (solid+shock unless currently Blink-Dashing!)
  for (const g of L.grates) {
    if (rectsOverlap(p.x, p.y, p.w, p.h, g.x, g.y, g.w, g.h)) {
      if (p.blinkTimer > 0) {
        // Phasing safely through! Visual spark celebration
        if (Math.random() < 0.5) {
          spawnParticles(S, g.x + g.w * 0.5, p.y + p.h * 0.5, 4, '#fff4b8', 60, 190, 0.3, 3);
        }
      } else {
        // Bounce back & shock!
        const pushDir = (p.x + p.w * 0.5) < (g.x + g.w * 0.5) ? -1 : 1;
        p.x = pushDir < 0 ? g.x - p.w - 4 : g.x + g.w + 4;
        p.vx = pushDir * 240;
        p.vy = -210;
        hurtPlayer(S, events, false, 'BLINK THROUGH!');
      }
    }
  }

  // Spikes & Pit fall
  for (const sp of L.spikes) {
    if (rectsOverlap(p.x + 4, p.y + 6, p.w - 8, p.h - 6, sp.x, sp.y, sp.w, sp.h)) {
      hurtPlayer(S, events, true, 'VOLTAGE THORNS');
      break;
    }
  }
  if (p.y > L.height + 60) {
    hurtPlayer(S, events, true, 'TOWER CHASM');
  }

  // Clockwork Drones collision
  for (const dr of L.drones) {
    if (dr.stunTimer > 0) continue;
    const dx = dr.x - dr.w * 0.42;
    const dy = dr.y - dr.h * 0.42;
    if (rectsOverlap(p.x + 3, p.y + 3, p.w - 6, p.h - 6, dx, dy, dr.w * 0.84, dr.h * 0.84)) {
      if (p.blinkTimer <= 0 && p.invulnTimer <= 0) {
        hurtPlayer(S, events, false, dr.boss ? 'CROWN SENTINEL' : 'CLOCKWORK DRONE');
      }
    }
  }

  // Polarity Switches (walk/touch trigger)
  for (const sw of L.switches) {
    if (rectsOverlap(p.x, p.y, p.w, p.h, sw.x - 22, sw.y - 54, 44, 54)) {
      triggerSwitch(S, sw, events);
    }
  }

  // Checkpoints
  for (const cp of L.checkpoints) {
    if (!cp.activated && rectsOverlap(p.x, p.y, p.w, p.h, cp.x - 24, cp.y - 76, 48, 76)) {
      cp.activated = true;
      S.checkpoint = { x: cp.x - p.w * 0.5, y: cp.y - p.h - 2 };
      S.health = Math.min(S.maxHealth, S.health + 1);
      S.score += 150;
      spawnParticles(S, cp.x, cp.y - 52, 20, COLORS.gold, 55, 195, 0.55, 4);
      spawnFloatingText(S, cp.x, cp.y - 84, 'CHECKPOINT LIT', COLORS.gold);
      events.push({ type: 'checkpoint' });
    }
  }

  // Tesla Scrolls
  for (const sc of L.scrolls) {
    if (!sc.collected && rectsOverlap(p.x, p.y, p.w, p.h, sc.x - 18, sc.y - 22, 36, 44)) {
      sc.collected = true;
      S.chamberScrolls += 1;
      S.totalScrollsCollected += 1;
      S.score += 250;
      spawnParticles(S, sc.x, sc.y, 20, COLORS.gold, 60, 210, 0.55, 3.8);
      spawnFloatingText(S, sc.x, sc.y - 22, 'TESLA SCROLL +250', '#ffe39c');
      events.push({ type: 'scroll' });
    }
  }

  // Chamber Exit Beacon / Crown Finale Core
  const g = L.goal;
  if (rectsOverlap(p.x, p.y, p.w, p.h, g.x - 36, g.y - 110, 72, 110)) {
    const bonus = g.isFinale ? 1000 + S.health * 150 : 500 + S.health * 50;
    S.score += bonus;
    spawnParticles(S, g.x, g.y - 55, 42, COLORS.blueGlow, 90, 320, 0.85, 4.8);
    spawnParticles(S, g.x, g.y - 55, 32, COLORS.redGlow, 80, 290, 0.85, 4.5);
    spawnParticles(S, g.x, g.y - 55, 28, COLORS.gold, 70, 260, 0.85, 4.2);

    if (g.isFinale || S.stageIndex >= TOTAL_CHAMBERS - 1) {
      S.status = 'won';
      spawnFloatingText(S, g.x, g.y - 120, `CROWN LIT! +${bonus}`, COLORS.gold);
      events.push({ type: 'chamber_clear', stageIndex: S.stageIndex, isFinale: true });
      events.push({ type: 'victory' });
    } else {
      S.status = 'chamber_clear';
      S.clearTimer = 1.45;
      spawnFloatingText(S, g.x, g.y - 120, `CHAMBER CLEAR +${bonus}`, COLORS.gold);
      events.push({ type: 'chamber_clear', stageIndex: S.stageIndex, isFinale: false });
    }
  }

  return events;
}

export function computeProgress(S) {
  if (S.status === 'won') return 1;
  const L = S.level;
  if (!L) return 0;
  const p = S.player;
  const distStart = Math.hypot(L.goal.x - L.spawn.x, L.goal.y - L.spawn.y);
  const distNow = Math.hypot(L.goal.x - p.x, L.goal.y - p.y);
  const stageFrac = distStart > 1 ? Math.max(0, Math.min(1, 1 - distNow / distStart)) : 0;
  return Math.max(0, Math.min(1, (S.stageIndex + stageFrac) / TOTAL_CHAMBERS));
}
