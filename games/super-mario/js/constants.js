// Shared constants, tile IDs, Nintendo-tuned 2D platformer physics, and 8 vivid world palettes.

export const TILE = 40;          // World tile size in logical pixels
export const VIEW_ROWS = 15;     // 15 * 40 = 600px vertical logical stage height
export const WORLD_H = TILE * VIEW_ROWS;
export const FIXED_DT = 1 / 60;

// Tile IDs
export const T = {
  EMPTY: 0,
  GROUND: 1,       // Top grass/sand/snow/stone surface
  SUBGROUND: 2,    // Deep earth/rock filler
  BRICK: 3,        // Breakable brick (Big/Fire)
  Q_COIN: 4,       // ? Block -> Coin
  Q_POWER: 5,      // ? Block -> Mushroom (if small) or Fire Flower (if big/fire)
  Q_STAR: 6,       // ? Block -> Super Star
  Q_1UP: 7,        // ? Block -> 1-UP Green Mushroom
  USED: 8,         // Hit/empty solid block
  HARD: 9,         // Indestructible beveled stone/stair block
  PIPE_TL: 10,     // Pipe top-left lip
  PIPE_TR: 11,     // Pipe top-right lip
  PIPE_BL: 12,     // Pipe body-left
  PIPE_BR: 13,     // Pipe body-right
  COIN: 14,        // Floating collectible coin (non-solid)
  LAVA: 15,        // Instant hazard magma (non-solid)
  WATER: 16,       // Decorative/hazard ocean surface (non-solid)
  CLOUD_PLAT: 17,  // One-way pass-through colorful platform (mushroom cap / bridge / cloud)
  ICE: 18,         // Low-friction slippery ice ground
  BOUNCE: 19,      // Musical bouncy Note / Spring block
  BRIDGE: 20,      // Collapsible boss lava bridge
  SPIKE: 21,       // Desert cactus / ice crystal spike hazard
  WARP_TL: 22,     // Enterable warp pipe top-left
  WARP_TR: 23,     // Enterable warp pipe top-right
  EXIT_TL: 24,     // Exit pipe from secret bonus room top-left
  EXIT_TR: 25,     // Exit pipe from secret bonus room top-right
};

export function isSolidTile(t) {
  return (
    t === T.GROUND ||
    t === T.SUBGROUND ||
    t === T.BRICK ||
    t === T.Q_COIN ||
    t === T.Q_POWER ||
    t === T.Q_STAR ||
    t === T.Q_1UP ||
    t === T.USED ||
    t === T.HARD ||
    t === T.PIPE_TL ||
    t === T.PIPE_TR ||
    t === T.PIPE_BL ||
    t === T.PIPE_BR ||
    t === T.ICE ||
    t === T.BOUNCE ||
    t === T.BRIDGE ||
    t === T.WARP_TL ||
    t === T.WARP_TR ||
    t === T.EXIT_TL ||
    t === T.EXIT_TR
  );
}

export function isOneWayTile(t) {
  return t === T.CLOUD_PLAT;
}

export function isBumpableTile(t) {
  return (
    t === T.BRICK ||
    t === T.Q_COIN ||
    t === T.Q_POWER ||
    t === T.Q_STAR ||
    t === T.Q_1UP
  );
}

// Tuned 2D Mario physics (pixels/sec & pixels/sec^2 at TILE=40)
export const PHYS = {
  WALK_MAX: 248,
  RUN_MAX: 356,
  STAR_BONUS: 1.18,
  ACCEL_GROUND: 1480,
  ACCEL_AIR: 1060,
  DECEL_GROUND: 1580,
  DECEL_ICE: 240,
  SKID_DECEL: 2450,
  GRAVITY_UP: 1480,
  GRAVITY_DOWN: 2360,
  GRAVITY_HOLD_CUT: 5000,
  MAX_FALL: 780,
  JUMP_VEL: -752,
  RUN_JUMP_BONUS: -56,
  BOUNCE_VEL: -890,
  STOMP_BOUNCE: -560,
  STOMP_HOLD_BOUNCE: -715,
  WALL_SLIDE_MAX: 135,
  WALL_JUMP_X: 305,
  WALL_JUMP_Y: -700,
  COYOTE_TIME: 0.11,
  JUMP_BUFFER: 0.13,
  FIREBALL_SPEED: 460,
  FIREBALL_BOUNCE: -320,
  SHELL_SPEED: 430,
};

// 8 Ultra-Colorful World Visual Themes
export const WORLD_THEMES = [
  {
    id: 'plains',
    code: '1-1',
    name: 'Sunlit Mushroom Plains',
    badge: 'WORLD 1',
    music: 'overworld',
    skyTop: '#168eff',
    skyMid: '#4fd1ff',
    skyBot: '#bdf0ff',
    hillFar: '#39c27c',
    hillNear: '#23a65e',
    groundTop: '#28d664',
    groundEdge: '#159c47',
    groundFill: '#c9763c',
    groundDark: '#8f4c22',
    brickMain: '#d96b38',
    brickLight: '#f79c63',
    brickDark: '#7a3316',
    pipeMain: '#22cf5f',
    pipeHi: '#8effa8',
    pipeDark: '#0c7a35',
    platMain: '#ff5268',
    platSpots: '#fff5f7',
    accent: '#ffd53d',
    weather: 'pollen',
  },
  {
    id: 'cavern',
    code: '1-2',
    name: 'Crystal Cavern',
    badge: 'WORLD 2',
    music: 'underground',
    skyTop: '#0b1033',
    skyMid: '#18245c',
    skyBot: '#273a82',
    hillFar: '#1e327a',
    hillNear: '#142359',
    groundTop: '#4cc9f0',
    groundEdge: '#2780b8',
    groundFill: '#243c7a',
    groundDark: '#13224d',
    brickMain: '#3b67c4',
    brickLight: '#76a9ff',
    brickDark: '#1d3670',
    pipeMain: '#28c9b8',
    pipeHi: '#96fff4',
    pipeDark: '#0e6f67',
    platMain: '#9d6cff',
    platSpots: '#e8dbff',
    accent: '#5df2ff',
    weather: 'crystal',
  },
  {
    id: 'treetops',
    code: '1-3',
    name: 'Treetop Sky Bridges',
    badge: 'WORLD 3',
    music: 'sky',
    skyTop: '#1d7ef2',
    skyMid: '#58d5f5',
    skyBot: '#ffe7a8',
    hillFar: '#3ca37c',
    hillNear: '#26785e',
    groundTop: '#42d96b',
    groundEdge: '#1c9644',
    groundFill: '#9c5a2b',
    groundDark: '#633515',
    brickMain: '#e07a3f',
    brickLight: '#ffb37d',
    brickDark: '#853c17',
    pipeMain: '#ffb627',
    pipeHi: '#fff0a8',
    pipeDark: '#b36b00',
    platMain: '#ff4f79',
    platSpots: '#ffffff',
    accent: '#ffcf48',
    weather: 'leaves',
  },
  {
    id: 'desert',
    code: '2-1',
    name: 'Golden Sunburst Desert',
    badge: 'WORLD 4',
    music: 'desert',
    skyTop: '#ff6b4a',
    skyMid: '#ffa84c',
    skyBot: '#fff0a6',
    hillFar: '#e59247',
    hillNear: '#cc7432',
    groundTop: '#ffd166',
    groundEdge: '#d99326',
    groundFill: '#d98a3b',
    groundDark: '#99541b',
    brickMain: '#c96f2d',
    brickLight: '#f5a962',
    brickDark: '#7a3c12',
    pipeMain: '#27b875',
    pipeHi: '#8effc7',
    pipeDark: '#0e6e42',
    platMain: '#ff8a3d',
    platSpots: '#fff2cc',
    accent: '#ffe066',
    weather: 'sand',
  },
  {
    id: 'reef',
    code: '3-1',
    name: 'Coral Reef Docks',
    badge: 'WORLD 5',
    music: 'overworld',
    skyTop: '#0096e6',
    skyMid: '#3be0eb',
    skyBot: '#c4fff9',
    hillFar: '#16a3b8',
    hillNear: '#0f7d99',
    groundTop: '#ff9666',
    groundEdge: '#d65d38',
    groundFill: '#e8be84',
    groundDark: '#b5844c',
    brickMain: '#e06652',
    brickLight: '#ffa494',
    brickDark: '#8a3226',
    pipeMain: '#1fd68a',
    pipeHi: '#9effd4',
    pipeDark: '#0a7a4d',
    platMain: '#ff6b9d',
    platSpots: '#ffe6f0',
    accent: '#4df7ff',
    weather: 'bubbles',
  },
  {
    id: 'glacier',
    code: '4-1',
    name: 'Frostpeak Glacier',
    badge: 'WORLD 6',
    music: 'sky',
    skyTop: '#16276e',
    skyMid: '#3b82d6',
    skyBot: '#c9f6ff',
    hillFar: '#67b0e8',
    hillNear: '#4789c7',
    groundTop: '#e8fbff',
    groundEdge: '#80d8f7',
    groundFill: '#4d9de0',
    groundDark: '#2a629c',
    brickMain: '#5eb6f5',
    brickLight: '#c4ecff',
    brickDark: '#2b6da3',
    pipeMain: '#47b8ff',
    pipeHi: '#d4f3ff',
    pipeDark: '#1b649c',
    platMain: '#52e3ff',
    platSpots: '#ffffff',
    accent: '#9cf2ff',
    weather: 'snow',
  },
  {
    id: 'sky',
    code: '5-1',
    name: 'Starlight Cloud Kingdom',
    badge: 'WORLD 7',
    music: 'sky',
    skyTop: '#3e218f',
    skyMid: '#8a4fff',
    skyBot: '#ff94c8',
    hillFar: '#b57dff',
    hillNear: '#8f52e8',
    groundTop: '#ffffff',
    groundEdge: '#d4c2ff',
    groundFill: '#b79eff',
    groundDark: '#7a5cc7',
    brickMain: '#ff66a3',
    brickLight: '#ffb8d6',
    brickDark: '#a62b5f',
    pipeMain: '#ffd43b',
    pipeHi: '#fff7ba',
    pipeDark: '#b8860b',
    platMain: '#47e8c4',
    platSpots: '#e8fff9',
    accent: '#ffe566',
    weather: 'stars',
  },
  {
    id: 'fortress',
    code: '6-1',
    name: 'Obsidian Lava Fortress',
    badge: 'WORLD 8 · BOSS',
    music: 'castle',
    skyTop: '#170712',
    skyMid: '#3d0c1c',
    skyBot: '#8f1e14',
    hillFar: '#33111d',
    hillNear: '#210a12',
    groundTop: '#7a758a',
    groundEdge: '#484457',
    groundFill: '#3b3747',
    groundDark: '#1f1c29',
    brickMain: '#635c73',
    brickLight: '#978fa8',
    brickDark: '#2f2b3a',
    pipeMain: '#d9483b',
    pipeHi: '#ff968a',
    pipeDark: '#781d15',
    platMain: '#ff7a2e',
    platSpots: '#ffe18f',
    accent: '#ff5126',
    weather: 'embers',
  },
];
