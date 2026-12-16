// Hand-crafted level blueprints for all 8 Prism Kingdom worlds + World 1 Secret Underground Vault.
// Every gap, jump height, pipe, enemy, moving lift, firebar, thwomp, and boss arena is cleanly parameterized.

import { T, TILE, VIEW_ROWS, WORLD_THEMES } from './constants.js';

function createBuilder(width, themeIndex) {
  const grid = Array.from({ length: VIEW_ROWS }, () => new Uint8Array(width));
  const entities = [];
  const platforms = [];
  const firebars = [];
  const cannons = [];

  const set = (x, y, tile) => {
    if (x >= 0 && x < width && y >= 0 && y < VIEW_ROWS) grid[y][x] = tile;
  };
  const rect = (x0, y0, w, h, tile) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) set(x, y, tile);
    }
  };
  const ground = (x0, x1, surfaceTile = T.GROUND, fillTile = T.SUBGROUND, topRow = 13) => {
    for (let x = x0; x <= x1; x++) {
      set(x, topRow, surfaceTile);
      for (let y = topRow + 1; y < VIEW_ROWS; y++) set(x, y, fillTile);
    }
  };
  const gap = (x0, x1, hazardTile = T.EMPTY) => {
    for (let x = x0; x <= x1; x++) {
      for (let y = 13; y < VIEW_ROWS; y++) set(x, y, y === 14 ? hazardTile : (hazardTile === T.LAVA || hazardTile === T.WATER ? hazardTile : T.EMPTY));
    }
  };
  const pipe = (x, topY, height, kind = 'normal') => {
    const tl = kind === 'warp' ? T.WARP_TL : kind === 'exit' ? T.EXIT_TL : T.PIPE_TL;
    const tr = kind === 'warp' ? T.WARP_TR : kind === 'exit' ? T.EXIT_TR : T.PIPE_TR;
    set(x, topY, tl);
    set(x + 1, topY, tr);
    for (let y = topY + 1; y < topY + height; y++) {
      set(x, y, T.PIPE_BL);
      set(x + 1, y, T.PIPE_BR);
    }
  };
  const stairs = (startX, height, dir = 1, baseRow = 12) => {
    for (let step = 0; step < height; step++) {
      const col = dir > 0 ? startX + step : startX + (height - 1 - step);
      for (let h = 0; h <= step; h++) {
        set(col, baseRow - h, T.HARD);
      }
    }
  };
  const coinsArc = (x0, yBase, count, peak = 2) => {
    for (let i = 0; i < count; i++) {
      const t = count > 1 ? i / (count - 1) : 0.5;
      const dy = Math.round(Math.sin(t * Math.PI) * peak);
      set(x0 + i, yBase - dy, T.COIN);
    }
  };
  const coinsRow = (x0, y, count) => {
    for (let i = 0; i < count; i++) set(x0 + i, y, T.COIN);
  };
  const mushroomCap = (x0, y, w) => {
    for (let x = x0; x < x0 + w; x++) set(x, y, T.CLOUD_PLAT);
  };
  const enemy = (type, tx, ty, extra = {}) => {
    entities.push({ type, x: tx * TILE, y: ty * TILE, ...extra });
  };
  const movingPlatform = (tx, ty, widthTiles, dxTiles, dyTiles, speed = 1.6) => {
    platforms.push({
      x: tx * TILE,
      y: ty * TILE,
      baseX: tx * TILE,
      baseY: ty * TILE,
      w: widthTiles * TILE,
      h: 16,
      dx: dxTiles * TILE,
      dy: dyTiles * TILE,
      speed,
      phase: 0,
    });
  };
  const firebar = (tx, ty, orbs = 5, speed = 1.9, dir = 1) => {
    set(tx, ty, T.USED);
    firebars.push({
      x: (tx + 0.5) * TILE,
      y: (ty + 0.5) * TILE,
      orbs,
      speed: speed * dir,
      angle: 0,
    });
  };
  const cannon = (tx, ty, interval = 3.1) => {
    set(tx, ty, T.HARD);
    set(tx, ty + 1, T.HARD);
    cannons.push({ x: tx * TILE, y: ty * TILE, interval, timer: 1.4 });
  };

  return {
    width,
    themeIndex,
    grid,
    entities,
    platforms,
    firebars,
    cannons,
    set,
    rect,
    ground,
    gap,
    pipe,
    stairs,
    coinsArc,
    coinsRow,
    mushroomCap,
    enemy,
    movingPlatform,
    firebar,
    cannon,
  };
}

// Secret Underground Coin Vault reached from World 1-1 Warp Pipe
export function buildSecretBonusRoom() {
  const b = createBuilder(26, 1); // Cavern theme
  b.ground(0, 25, T.GROUND, T.SUBGROUND, 13);
  // Roof & walls
  b.rect(0, 0, 26, 2, T.BRICK);
  b.rect(0, 2, 2, 11, T.BRICK);
  b.rect(24, 2, 2, 11, T.BRICK);

  // Towering treasure platform loaded with golden coins + Fire Flower!
  b.rect(6, 9, 10, 4, T.BRICK);
  b.coinsRow(7, 8, 8);
  b.coinsRow(7, 6, 8);
  b.coinsRow(8, 4, 6);
  b.set(11, 5, T.Q_POWER);

  // Exit warp pipe back to World 1-1
  b.pipe(20, 10, 3, 'exit');
  b.set(19, 12, T.HARD);

  return {
    id: 'secret-vault',
    code: 'BONUS',
    name: 'Sapphire Coin Vault',
    theme: WORLD_THEMES[1],
    width: b.width,
    height: VIEW_ROWS,
    grid: b.grid,
    spawn: { x: 3 * TILE, y: 4 * TILE },
    checkpointX: 3 * TILE,
    goal: { type: 'bonus_exit', x: 20.5 * TILE, y: 10 * TILE },
    entities: [],
    platforms: [],
    firebars: [],
    cannons: [],
    timeLimit: 99,
    isBonus: true,
    exitReturn: { x: 112 * TILE, y: 10 * TILE },
  };
}

// ============================================================================
// WORLD 1 (1-1): SUNLIT MUSHROOM PLAINS
// ============================================================================
function buildWorld1() {
  const b = createBuilder(150, 0);
  b.ground(0, 149);

  // Opening sightline: classic ? block, brick row with Mushroom/Fire Flower, Goomba
  b.set(12, 9, T.Q_COIN);
  b.set(16, 9, T.BRICK);
  b.set(17, 9, T.Q_POWER);
  b.set(18, 9, T.BRICK);
  b.set(19, 9, T.Q_COIN);
  b.set(20, 9, T.BRICK);
  b.set(18, 5, T.Q_COIN);
  b.coinsArc(16, 4, 5, 1);
  b.enemy('goomba', 18, 12);

  // Pipe valley with Goombas & Piranha Plant + Secret Warp Pipe!
  b.pipe(26, 11, 2);
  b.pipe(34, 10, 3);
  b.enemy('piranha', 34.5, 10);
  b.enemy('goomba', 30, 12);
  b.pipe(43, 9, 4, 'warp'); // Enterable Secret Coin Vault pipe (press Down!)
  b.coinsRow(43, 7, 2);
  b.enemy('koopa', 49, 12);

  // First pit + coin bridge + 1-UP secret block
  b.gap(55, 57);
  b.coinsArc(55, 10, 3, 2);
  b.set(60, 9, T.BRICK);
  b.set(61, 9, T.Q_1UP);
  b.set(62, 9, T.BRICK);

  // High brick skyway + Super Star block
  b.rect(65, 9, 5, 1, T.BRICK);
  b.rect(70, 5, 8, 1, T.BRICK);
  b.coinsRow(71, 4, 6);
  b.set(74, 9, T.Q_STAR);
  b.enemy('goomba', 68, 12);
  b.enemy('goomba', 71, 12);
  b.enemy('koopa', 77, 12);

  // Mid-level Checkpoint + Bounce pad shortcut
  b.set(84, 12, T.BOUNCE);
  b.mushroomCap(87, 8, 5);
  b.coinsRow(88, 7, 3);
  b.enemy('goomba', 90, 12);

  // Second pit + twin brick stairs
  b.gap(95, 97);
  b.coinsArc(95, 10, 3, 2);
  b.stairs(100, 4, 1);
  b.gap(104, 105);
  b.stairs(106, 4, -1);

  // Warp exit pipe landing zone + final Koopa patrol
  b.pipe(112, 11, 2);
  b.enemy('koopa', 117, 12);
  b.enemy('goomba', 120, 12);
  b.set(118, 9, T.Q_POWER);

  // Classic ascending flagpole staircase
  b.stairs(126, 7, 1);
  b.set(133, 6, T.HARD);
  for (let y = 7; y <= 12; y++) b.set(133, y, T.HARD);

  return {
    id: 'w1-plains',
    index: 0,
    code: WORLD_THEMES[0].code,
    name: WORLD_THEMES[0].name,
    theme: WORLD_THEMES[0],
    width: b.width,
    height: VIEW_ROWS,
    grid: b.grid,
    spawn: { x: 3 * TILE, y: 11 * TILE },
    checkpointX: 81 * TILE,
    goal: { type: 'flagpole', x: 139 * TILE, castleX: 144 * TILE },
    entities: b.entities,
    platforms: b.platforms,
    firebars: b.firebars,
    cannons: b.cannons,
    timeLimit: 300,
    hasSecretVault: true,
  };
}

// ============================================================================
// WORLD 2 (1-2): CRYSTAL CAVERN UNDERGROUND
// ============================================================================
function buildWorld2() {
  const b = createBuilder(154, 1);
  b.ground(0, 153);
  // Cavern brick roof with a secret upper coin highway!
  b.rect(4, 1, 134, 1, T.BRICK);

  // Opening crystals & ? blocks
  b.set(10, 9, T.Q_POWER);
  b.set(11, 9, T.Q_COIN);
  b.set(12, 9, T.Q_COIN);
  b.set(13, 9, T.Q_COIN);
  b.enemy('buzzy', 15, 12);
  b.enemy('goomba', 20, 12);

  // Stepped crystal pillars + coins
  b.rect(24, 11, 2, 2, T.HARD);
  b.rect(29, 10, 2, 3, T.HARD);
  b.rect(34, 9, 2, 4, T.HARD);
  b.coinsArc(26, 8, 7, 2);
  b.enemy('buzzy', 31, 12);

  // Brick alcoves with ceiling coins & Piranha pipes
  b.rect(42, 7, 7, 1, T.BRICK);
  b.set(45, 7, T.Q_COIN);
  b.coinsRow(43, 6, 5);
  b.enemy('koopa', 46, 12);

  b.gap(53, 55);
  b.coinsArc(53, 10, 3, 2);
  b.pipe(59, 10, 3);
  b.enemy('piranha', 59.5, 10);
  b.pipe(66, 9, 4);
  b.enemy('piranha', 66.5, 9);
  b.set(63, 7, T.Q_STAR);
  b.enemy('buzzy', 71, 12);
  b.enemy('buzzy', 74, 12);

  // Checkpoint + vertical moving crystal elevator
  b.gap(85, 92);
  b.movingPlatform(86, 10, 3, 0, -3.2, 1.5);
  b.coinsArc(87, 6, 4, 1);
  b.movingPlatform(90, 9, 2.5, 0, 2.8, 1.8);

  // Subterranean brick maze + bounce pad up to treasure
  b.set(96, 12, T.BOUNCE);
  b.rect(99, 6, 9, 1, T.CLOUD_PLAT);
  b.coinsRow(100, 5, 7);
  b.set(103, 9, T.Q_POWER);
  b.enemy('koopa', 102, 12);
  b.enemy('buzzy', 108, 12);

  // Pipe canyon & pit before exit staircase
  b.pipe(114, 10, 3);
  b.enemy('piranha', 114.5, 10);
  b.gap(119, 121);
  b.movingPlatform(119, 11, 2.5, 1.2, 0, 1.6);
  b.enemy('goomba', 124, 12);

  b.stairs(130, 7, 1);

  return {
    id: 'w2-cavern',
    index: 1,
    code: WORLD_THEMES[1].code,
    name: WORLD_THEMES[1].name,
    theme: WORLD_THEMES[1],
    width: b.width,
    height: VIEW_ROWS,
    grid: b.grid,
    spawn: { x: 3 * TILE, y: 11 * TILE },
    checkpointX: 80 * TILE,
    goal: { type: 'flagpole', x: 143 * TILE, castleX: 148 * TILE },
    entities: b.entities,
    platforms: b.platforms,
    firebars: b.firebars,
    cannons: b.cannons,
    timeLimit: 300,
  };
}

// ============================================================================
// WORLD 3 (1-3): TREETOP SKY BRIDGES
// ============================================================================
function buildWorld3() {
  const b = createBuilder(156, 2);
  // Start island
  b.ground(0, 16);
  b.set(9, 9, T.Q_POWER);
  b.set(10, 9, T.Q_COIN);
  b.enemy('goomba', 12, 12);

  // Giant floating mushroom canopies across the sky!
  b.mushroomCap(19, 11, 7);
  b.coinsArc(20, 9, 5, 1);
  b.enemy('koopa', 22, 10);

  b.mushroomCap(28, 9, 6);
  b.set(30, 5, T.Q_COIN);
  b.set(31, 5, T.Q_COIN);
  b.enemy('paratroopa', 36, 8);

  b.mushroomCap(37, 11, 7);
  b.coinsRow(38, 10, 5);
  b.enemy('goomba', 40, 10);

  // High & low split mushroom routes
  b.mushroomCap(46, 8, 8);
  b.coinsRow(47, 7, 6);
  b.set(50, 4, T.Q_1UP);
  b.mushroomCap(47, 12, 9);
  b.enemy('koopa', 51, 11);

  // Horizontal moving sky lift
  b.movingPlatform(58, 10, 3.5, 4.5, 0, 1.3);
  b.coinsArc(60, 7, 5, 2);
  b.enemy('paratroopa', 64, 7);

  // Mid-stage treetop island + Checkpoint
  b.ground(69, 83);
  b.set(74, 9, T.Q_POWER);
  b.set(75, 9, T.BRICK);
  b.set(76, 9, T.Q_COIN);
  b.set(81, 12, T.BOUNCE);
  b.enemy('goomba', 78, 12);

  // High canopy leaps with bounce pads & Paratroopas
  b.mushroomCap(85, 7, 7);
  b.coinsRow(86, 6, 5);
  b.enemy('koopa', 88, 6);

  b.mushroomCap(94, 10, 6);
  b.set(97, 9, T.BOUNCE);
  b.enemy('paratroopa', 102, 7);

  b.mushroomCap(103, 7, 8);
  b.coinsArc(104, 5, 6, 1);
  b.set(107, 3, T.Q_STAR);

  // Twin moving lifts to finish island
  b.movingPlatform(114, 9, 3, 3.2, 0, 1.5);
  b.movingPlatform(121, 10, 3, 0, -2.5, 1.6);
  b.coinsArc(116, 6, 5, 1);

  b.ground(127, 155);
  b.enemy('goomba', 131, 12);
  b.enemy('koopa', 134, 12);
  b.stairs(137, 6, 1);

  return {
    id: 'w3-treetops',
    index: 2,
    code: WORLD_THEMES[2].code,
    name: WORLD_THEMES[2].name,
    theme: WORLD_THEMES[2],
    width: b.width,
    height: VIEW_ROWS,
    grid: b.grid,
    spawn: { x: 3 * TILE, y: 11 * TILE },
    checkpointX: 72 * TILE,
    goal: { type: 'flagpole', x: 146 * TILE, castleX: 151 * TILE },
    entities: b.entities,
    platforms: b.platforms,
    firebars: b.firebars,
    cannons: b.cannons,
    timeLimit: 300,
  };
}

// ============================================================================
// WORLD 4 (2-1): GOLDEN SUNBURST DESERT
// ============================================================================
function buildWorld4() {
  const b = createBuilder(158, 3);
  b.ground(0, 157);

  // Opening desert ruin blocks + Power-Up
  b.set(11, 9, T.Q_POWER);
  b.set(12, 9, T.BRICK);
  b.set(13, 9, T.Q_COIN);
  b.enemy('goomba', 16, 12);

  // First Sandstone Pyramid
  b.stairs(20, 4, 1);
  b.stairs(24, 4, -1);
  b.coinsArc(21, 7, 6, 2);
  b.enemy('koopa', 30, 12);

  // Cactus spike trench + bouncy Note Blocks!
  b.set(35, 12, T.BOUNCE);
  b.set(37, 12, T.SPIKE);
  b.set(38, 12, T.SPIKE);
  b.set(39, 12, T.SPIKE);
  b.mushroomCap(37, 8, 5);
  b.coinsRow(38, 7, 3);
  b.enemy('goomba', 44, 12);

  // Desert Pit + Pipe Oasis
  b.gap(48, 50);
  b.coinsArc(48, 10, 3, 2);
  b.pipe(53, 10, 3);
  b.enemy('piranha', 53.5, 10);
  b.set(57, 9, T.Q_STAR); // Super Star desert sprint!
  b.enemy('goomba', 61, 12);
  b.enemy('koopa', 64, 12);
  b.enemy('goomba', 67, 12);
  b.enemy('buzzy', 70, 12);
  b.coinsRow(61, 11, 9);

  // Grand Double Pyramid + Checkpoint
  b.stairs(82, 5, 1);
  b.gap(87, 89);
  b.set(86, 7, T.Q_POWER);
  b.stairs(90, 5, -1);
  b.coinsArc(86, 5, 5, 2);

  // Note-block bounce chain over spike canyon
  b.set(99, 12, T.BOUNCE);
  b.gap(101, 109);
  b.set(104, 11, T.BOUNCE);
  b.set(108, 10, T.BOUNCE);
  b.coinsArc(101, 6, 8, 2);
  b.enemy('paratroopa', 106, 6);

  // Koopa shell bowling alley
  b.enemy('koopa', 114, 12);
  b.enemy('goomba', 119, 12);
  b.enemy('goomba', 122, 12);
  b.enemy('goomba', 125, 12);
  b.set(121, 9, T.Q_COIN);
  b.set(122, 9, T.Q_1UP);

  b.pipe(130, 10, 3);
  b.enemy('piranha', 130.5, 10);
  b.stairs(135, 7, 1);

  return {
    id: 'w4-desert',
    index: 3,
    code: WORLD_THEMES[3].code,
    name: WORLD_THEMES[3].name,
    theme: WORLD_THEMES[3],
    width: b.width,
    height: VIEW_ROWS,
    grid: b.grid,
    spawn: { x: 3 * TILE, y: 11 * TILE },
    checkpointX: 77 * TILE,
    goal: { type: 'flagpole', x: 147 * TILE, castleX: 152 * TILE },
    entities: b.entities,
    platforms: b.platforms,
    firebars: b.firebars,
    cannons: b.cannons,
    timeLimit: 300,
  };
}

// ============================================================================
// WORLD 5 (3-1): CORAL REEF DOCKS
// ============================================================================
function buildWorld5() {
  const b = createBuilder(156, 4);
  b.ground(0, 155);

  // Beachfront start
  b.set(10, 9, T.Q_POWER);
  b.set(11, 9, T.Q_COIN);
  b.enemy('koopa', 15, 12);

  // Lagoon 1 with leaping Cheep-Cheeps & coral bridge
  b.gap(20, 34, T.WATER);
  b.mushroomCap(21, 11, 6);
  b.mushroomCap(29, 10, 5);
  b.coinsArc(22, 8, 5, 2);
  b.enemy('cheep', 27, 13.5);
  b.enemy('cheep', 33, 13.5);

  // Pier island + Pipe + Power-up
  b.pipe(38, 10, 3);
  b.enemy('piranha', 38.5, 10);
  b.set(42, 9, T.BRICK);
  b.set(43, 9, T.Q_COIN);
  b.set(44, 9, T.BRICK);
  b.enemy('koopa', 45, 12);

  // Lagoon 2 with Moving Dock Ferry & Cheep-Cheeps
  b.gap(50, 68, T.WATER);
  b.movingPlatform(52, 11, 3.5, 4.5, 0, 1.4);
  b.mushroomCap(59, 9, 4);
  b.coinsRow(59, 7, 4);
  b.movingPlatform(64, 11, 3, 2.5, 0, 1.6);
  b.enemy('cheep', 56, 13.5);
  b.enemy('cheep', 63, 13.5);

  // Checkpoint Island + Springboard Reef
  b.set(76, 9, T.Q_POWER);
  b.enemy('goomba', 78, 12);
  b.set(82, 12, T.BOUNCE);

  // Lagoon 3 high-bridge dash with leaping fish + Star
  b.gap(85, 108, T.WATER);
  b.mushroomCap(86, 8, 8);
  b.set(90, 4, T.Q_STAR);
  b.coinsRow(87, 7, 6);
  b.mushroomCap(96, 10, 6);
  b.mushroomCap(103, 9, 5);
  b.enemy('cheep', 94, 13.5);
  b.enemy('cheep', 101, 13.5);
  b.enemy('paratroopa', 99, 6);

  // Dockside shell-chain sprint
  b.enemy('koopa', 113, 12);
  b.enemy('goomba', 118, 12);
  b.enemy('goomba', 121, 12);
  b.enemy('buzzy', 125, 12);
  b.set(119, 9, T.Q_1UP);
  b.coinsRow(115, 11, 6);

  b.stairs(133, 7, 1);

  return {
    id: 'w5-reef',
    index: 4,
    code: WORLD_THEMES[4].code,
    name: WORLD_THEMES[4].name,
    theme: WORLD_THEMES[4],
    width: b.width,
    height: VIEW_ROWS,
    grid: b.grid,
    spawn: { x: 3 * TILE, y: 11 * TILE },
    checkpointX: 73 * TILE,
    goal: { type: 'flagpole', x: 145 * TILE, castleX: 150 * TILE },
    entities: b.entities,
    platforms: b.platforms,
    firebars: b.firebars,
    cannons: b.cannons,
    timeLimit: 300,
  };
}

// ============================================================================
// WORLD 6 (4-1): FROSTPEAK GLACIER
// ============================================================================
function buildWorld6() {
  const b = createBuilder(158, 5);
  b.ground(0, 157, T.ICE, T.SUBGROUND);

  // Warm-up ice slide + Fire Flower
  b.set(10, 9, T.Q_POWER);
  b.set(11, 9, T.Q_COIN);
  b.set(12, 9, T.Q_COIN);
  b.enemy('goomba', 16, 12);
  b.enemy('buzzy', 22, 12);

  // Glacier crevasses with crisp ice platforms
  b.gap(27, 29);
  b.coinsArc(27, 10, 3, 2);
  b.pipe(33, 10, 3);
  b.enemy('piranha', 33.5, 10);
  b.set(37, 12, T.SPIKE);
  b.set(38, 12, T.SPIKE);
  b.mushroomCap(36, 9, 5);
  b.coinsRow(37, 8, 3);

  b.enemy('koopa', 44, 12);
  b.gap(49, 52);
  b.set(48, 12, T.BOUNCE);
  b.coinsArc(49, 8, 4, 2);

  // Elevated glacier bridge + armored beetles
  b.rect(56, 8, 10, 1, T.ICE);
  b.coinsRow(57, 7, 8);
  b.set(61, 4, T.Q_STAR);
  b.enemy('buzzy', 59, 12);
  b.enemy('koopa', 64, 12);
  b.enemy('goomba', 69, 12);

  // Checkpoint + vertical aurora ice lifts
  b.set(78, 9, T.Q_POWER);
  b.gap(84, 96);
  b.movingPlatform(85, 11, 3, 0, -3.5, 1.4);
  b.mushroomCap(90, 8, 4);
  b.coinsRow(90, 6, 4);
  b.movingPlatform(94, 9, 2.5, 0, 2.8, 1.7);
  b.enemy('paratroopa', 92, 5);

  // Ice fortress staircase & frozen spike hurdles
  b.enemy('buzzy', 102, 12);
  b.set(106, 12, T.SPIKE);
  b.set(107, 12, T.SPIKE);
  b.set(112, 12, T.SPIKE);
  b.set(113, 12, T.SPIKE);
  b.coinsArc(105, 9, 4, 1);
  b.coinsArc(111, 9, 4, 1);
  b.enemy('koopa', 118, 12);
  b.enemy('buzzy', 124, 12);
  b.set(121, 9, T.Q_1UP);

  b.stairs(134, 7, 1);

  return {
    id: 'w6-glacier',
    index: 5,
    code: WORLD_THEMES[5].code,
    name: WORLD_THEMES[5].name,
    theme: WORLD_THEMES[5],
    width: b.width,
    height: VIEW_ROWS,
    grid: b.grid,
    spawn: { x: 3 * TILE, y: 11 * TILE },
    checkpointX: 76 * TILE,
    goal: { type: 'flagpole', x: 147 * TILE, castleX: 152 * TILE },
    entities: b.entities,
    platforms: b.platforms,
    firebars: b.firebars,
    cannons: b.cannons,
    timeLimit: 300,
  };
}

// ============================================================================
// WORLD 7 (5-1): STARLIGHT CLOUD KINGDOM
// ============================================================================
function buildWorld7() {
  const b = createBuilder(162, 6);
  b.ground(0, 15);
  b.set(9, 9, T.Q_POWER);
  b.set(10, 9, T.Q_COIN);
  b.coinsArc(11, 7, 4, 1);

  // Floating starlight cloud islands + Bullet Bill Blasters!
  b.mushroomCap(18, 11, 7);
  b.cannon(23, 9, 3.0);
  b.enemy('koopa', 20, 10);

  b.mushroomCap(28, 9, 8);
  b.coinsRow(29, 8, 6);
  b.enemy('paratroopa', 37, 7);

  b.movingPlatform(38, 10, 3.5, 4.5, 0, 1.45);
  b.coinsArc(40, 6, 5, 2);

  b.ground(48, 60);
  b.cannon(55, 11, 2.8);
  b.set(52, 8, T.Q_STAR);
  b.enemy('goomba', 51, 12);
  b.enemy('koopa', 58, 12);

  // Rainbow bounce leap
  b.set(60, 12, T.BOUNCE);
  b.mushroomCap(63, 8, 7);
  b.coinsRow(64, 7, 5);
  b.enemy('paratroopa', 71, 6);

  // Checkpoint Cloud Haven
  b.ground(73, 86);
  b.set(78, 9, T.Q_POWER);
  b.set(79, 9, T.Q_1UP);
  b.cannon(84, 11, 2.7);

  // Sky Lift Armada + Paratroopa gauntlet
  b.movingPlatform(89, 10, 3.5, 4.0, 0, 1.5);
  b.mushroomCap(97, 8, 6);
  b.coinsRow(98, 7, 4);
  b.enemy('paratroopa', 105, 6);
  b.movingPlatform(106, 9, 3.5, 0, -2.8, 1.65);
  b.mushroomCap(112, 10, 7);
  b.cannon(117, 8, 2.8);
  b.coinsArc(113, 6, 5, 1);

  b.movingPlatform(122, 10, 3.5, 3.8, 0, 1.5);

  // Final Cloud Citadel
  b.ground(130, 161);
  b.enemy('koopa', 135, 12);
  b.enemy('goomba', 138, 12);
  b.stairs(141, 7, 1);

  return {
    id: 'w7-sky',
    index: 6,
    code: WORLD_THEMES[6].code,
    name: WORLD_THEMES[6].name,
    theme: WORLD_THEMES[6],
    width: b.width,
    height: VIEW_ROWS,
    grid: b.grid,
    spawn: { x: 3 * TILE, y: 11 * TILE },
    checkpointX: 75 * TILE,
    goal: { type: 'flagpole', x: 152 * TILE, castleX: 157 * TILE },
    entities: b.entities,
    platforms: b.platforms,
    firebars: b.firebars,
    cannons: b.cannons,
    timeLimit: 320,
  };
}

// ============================================================================
// WORLD 8 (6-1): OBSIDIAN LAVA FORTRESS — FINAL BOSS SHOWDOWN
// ============================================================================
function buildWorld8() {
  const b = createBuilder(164, 7);
  b.ground(0, 163);
  // Fortress ceiling
  b.rect(0, 0, 164, 2, T.HARD);

  // Entrance + Power-Up
  b.set(10, 9, T.Q_POWER);
  b.set(11, 9, T.Q_COIN);
  b.enemy('buzzy', 15, 12);

  // Lava Pit 1 + Stone Bridge + Rotating Firebar!
  b.gap(20, 29, T.LAVA);
  b.rect(22, 11, 5, 1, T.HARD);
  b.firebar(24, 11, 5, 1.9, 1);
  b.coinsArc(21, 8, 7, 2);

  // Thwomp Corridor!
  b.enemy('thwomp', 35, 3);
  b.coinsRow(34, 12, 3);
  b.enemy('thwomp', 43, 3);
  b.coinsRow(42, 12, 3);
  b.set(39, 9, T.Q_COIN);

  // Lava Pit 2 + Moving Basalt Ferry + Firebar
  b.gap(49, 63, T.LAVA);
  b.movingPlatform(51, 11, 3.5, 4.0, 0, 1.45);
  b.rect(58, 10, 2, 1, T.HARD);
  b.firebar(58, 10, 4, 2.1, -1);
  b.coinsArc(52, 7, 6, 2);

  // Fortress Mid-Checkpoint + Fire Flower Prep
  b.set(70, 9, T.Q_POWER);
  b.set(71, 9, T.Q_POWER);
  b.enemy('buzzy', 75, 12);
  b.enemy('koopa', 79, 12);

  // Twin Thwomp & Lava Gauntlet
  b.gap(85, 92, T.LAVA);
  b.mushroomCap(87, 10, 4);
  b.enemy('thwomp', 96, 3);
  b.firebar(102, 10, 5, 2.2, 1);
  b.set(107, 9, T.Q_POWER); // Pre-boss Fire Flower!
  b.coinsRow(105, 8, 5);

  // Boss Gate & Epic Lava Bridge Arena (tiles 116..140)
  b.rect(114, 2, 2, 7, T.HARD); // Dramatic archway before boss bridge
  b.gap(118, 139, T.LAVA);
  for (let x = 118; x <= 138; x++) b.set(x, 11, T.BRIDGE); // Collapsible lava bridge!
  b.rect(139, 11, 25, 4, T.HARD); // Victory sanctuary behind the Golden Axe!
  b.mushroomCap(124, 7, 6); // Overhead tactical jump ledge to leap over Bowser!

  // King Magma Bowser Boss patrolling the bridge
  b.enemy('bowser', 132, 8.5, { minX: 121 * TILE, maxX: 136 * TILE });

  return {
    id: 'w8-fortress',
    index: 7,
    code: WORLD_THEMES[7].code,
    name: WORLD_THEMES[7].name,
    theme: WORLD_THEMES[7],
    width: b.width,
    height: VIEW_ROWS,
    grid: b.grid,
    spawn: { x: 3 * TILE, y: 11 * TILE },
    checkpointX: 68 * TILE,
    goal: { type: 'axe', x: 139.5 * TILE, y: 9.8 * TILE, princessX: 148 * TILE },
    entities: b.entities,
    platforms: b.platforms,
    firebars: b.firebars,
    cannons: b.cannons,
    timeLimit: 360,
    isBossStage: true,
  };
}

const BUILDERS = [
  buildWorld1,
  buildWorld2,
  buildWorld3,
  buildWorld4,
  buildWorld5,
  buildWorld6,
  buildWorld7,
  buildWorld8,
];

export const TOTAL_WORLDS = BUILDERS.length;

export function buildLevel(worldIndex) {
  const idx = Math.max(0, Math.min(BUILDERS.length - 1, worldIndex | 0));
  return BUILDERS[idx]();
}
