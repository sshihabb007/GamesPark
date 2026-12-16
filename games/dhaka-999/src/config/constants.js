// Core physical constants, road geometry, vehicle specs, and visual palette tokens
// for Dhaka 999: N3 Ambulance Rush.

export const FIXED_DT = 1 / 60;

// 12.5 world units = 1 meter (1 world unit = 0.08 m)
export const WORLD_METERS_PER_UNIT = 0.08;

// Bangladesh Left-Hand Traffic (LHT):
// Lanes 0 & 1 (x = -135, -45) travel northbound (dir = +1, same direction as ambulance).
// Lanes 2 & 3 (x = +45, +135) travel southbound (dir = -1, oncoming traffic).
export const ROAD = Object.freeze({
  width: 360,
  halfWidth: 180,
  laneCount: 4,
  laneWidth: 90,
  laneCenters: Object.freeze([-135, -45, 45, 135]),
  sidewalkWidth: 78,
  hospitalBayX: -278,
  hospitalBayWidth: 156,
  hospitalBayHeight: 220,
});

export const LANE_DIRECTIONS = Object.freeze([1, 1, -1, -1]);

export const AMBULANCE_SPEC = Object.freeze({
  width: 44,
  height: 84,
  maxSpeed: 640,
  boostMaxSpeed: 840,
  minSpeed: -110,
  accel: 460,
  boostAccel: 760,
  brake: 680,
  drag: 165,
  steerSpeed: 310,
  sirenRadius: 195,
  boostSirenRadius: 315,
  maxStability: 100,
  maxBoost: 100,
});

export const VEHICLE_TYPES = Object.freeze({
  cng: Object.freeze({
    id: 'cng',
    labelEn: 'CNG Auto',
    labelBn: 'সিএনজি অটো',
    width: 34,
    height: 54,
    baseSpeed: 195,
    yieldRate: 1.35,
    mass: 0.75,
    colors: Object.freeze(['#1F8E54', '#269D5E', '#1B7D49']),
    accentColors: Object.freeze(['#F2C94C', '#F7D85E', '#E8B838']),
    scoreNearMiss: 50,
  }),
  bus: Object.freeze({
    id: 'bus',
    labelEn: 'City Bus',
    labelBn: 'সিটি বাস',
    width: 54,
    height: 126,
    baseSpeed: 170,
    yieldRate: 0.55,
    mass: 2.4,
    colors: Object.freeze(['#3E9B63', '#2F7CB8', '#D96A38', '#488B7C']),
    accentColors: Object.freeze(['#F5F7FA', '#F2C94C', '#E8EEF5', '#D9E5EC']),
    scoreNearMiss: 50,
  }),
  truck: Object.freeze({
    id: 'truck',
    labelEn: 'Cargo Truck',
    labelBn: 'পণ্যবাহী ট্রাক',
    width: 56,
    height: 118,
    baseSpeed: 155,
    yieldRate: 0.45,
    mass: 2.8,
    colors: Object.freeze(['#E25838', '#D97B29', '#2E809E']),
    accentColors: Object.freeze(['#F2C94C', '#26A69A', '#E84393', '#FFFFFF']),
    scoreNearMiss: 50,
  }),
  car: Object.freeze({
    id: 'car',
    labelEn: 'Private Car',
    labelBn: 'প্রাইভেট কার',
    width: 42,
    height: 74,
    baseSpeed: 235,
    yieldRate: 1.15,
    mass: 1.1,
    colors: Object.freeze(['#8B62B8', '#3DA372', '#476AC4', '#C4CAD4', '#D95B66', '#E5B24C']),
    accentColors: Object.freeze(['#2B3140', '#384254', '#1F2633']),
    scoreNearMiss: 50,
  }),
  bike: Object.freeze({
    id: 'bike',
    labelEn: 'Motorbike',
    labelBn: 'মোটরবাইক',
    width: 22,
    height: 42,
    baseSpeed: 260,
    yieldRate: 1.75,
    mass: 0.45,
    colors: Object.freeze(['#2F3542', '#C0392B', '#2980B9']),
    accentColors: Object.freeze(['#F2994A', '#27AE60', '#E74C3C', '#2D9CDB']),
    scoreNearMiss: 50,
  }),
  rickshaw: Object.freeze({
    id: 'rickshaw',
    labelEn: 'Cycle Rickshaw',
    labelBn: 'রিকশা',
    width: 28,
    height: 52,
    baseSpeed: 98,
    yieldRate: 1.25,
    mass: 0.5,
    colors: Object.freeze(['#263238', '#37474F', '#1F2A30']),
    accentColors: Object.freeze(['#E53935', '#F39C12', '#8E44AD', '#00ACC1']),
    scoreNearMiss: 50,
  }),
  leguna: Object.freeze({
    id: 'leguna',
    labelEn: 'Leguna',
    labelBn: 'লেগুনা',
    width: 44,
    height: 78,
    baseSpeed: 215,
    yieldRate: 0.95,
    mass: 1.35,
    colors: Object.freeze(['#2E74B5', '#2E9B8B', '#D49A2A']),
    accentColors: Object.freeze(['#F2C94C', '#FFFFFF', '#E53935']),
    scoreNearMiss: 50,
  }),
});

export const PALETTE = Object.freeze({
  // Road & markings
  asphalt: '#5A5D66',
  asphaltWear: '#50535C',
  asphaltDark: '#474A52',
  puddle: '#6E94B8',
  puddleHighlight: '#96B8D6',
  dividerYellow: '#F2C94C',
  laneYellow: '#F2C94C',
  laneWhite: '#ECEFF4',
  curbYellow: '#F2C94C',
  curbDark: '#2B2E36',
  laneDash: '#E4E7EE',

  // Sidewalks, ground & foliage
  groundGreen: '#7EA468',
  sidewalk: '#D8C7A8',
  sidewalkTile: '#C4B18F',
  sidewalkLine: '#C4B18F',
  sidewalkShadow: '#B5A17E',
  treeCanopy: '#5FA85A',
  treeHighlight: '#7EC472',
  treeShadow: '#3E7A3C',

  // Urban rooftops (extruded Dhaka skyline)
  roofOchre: '#D8B86A',
  roofTerracotta: '#D48A72',
  roofSage: '#8EB47A',
  roofConcrete: '#DED8CC',
  roofSlate: '#6B7D92',
  roofWallShade: '#4B5563',
  roofs: Object.freeze(['#D8B86A', '#D48A72', '#8EB47A', '#DED8CC', '#6B7D92']),

  // Turag River bridge (Tongi)
  riverWater: '#4B7FA3',
  riverRipple: '#6CA2C4',
  bridgeDeck: '#6A6E78',
  bridgeRail: '#C5CCD6',

  // Emergency & Hospital compound
  medicalRed: '#E53935',
  sirenBlue: '#1E88E5',
  sirenCyan: '#4FC3F7',
  sirenGlow: '#E3F2FD',
  dropZoneGreen: '#2ECC71',
  dropZoneFill: 'rgba(46, 204, 113, 0.24)',
  hospitalWhite: '#F4F6F8',
  hospitalTrim: '#D0D7DE',
  hospitalBlue: '#2563EB',
  white: '#FFFFFF',
  inkDark: '#1F242D',

  // Festive street bunting triangles
  bunting: Object.freeze(['#E53935', '#F2C94C', '#1E88E5', '#2ECC71', '#F59E0B', '#EC4899']),
});
