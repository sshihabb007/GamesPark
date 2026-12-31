/* Typoman: Living Letters — Core Simulation, Physics, Word Engine & 5 Stages */
(function (global) {
  'use strict';

  const SAVE_KEY = 'gamespark_typoman_words_save_v1';
  const WORLD_HEIGHT = 720;
  const GROUND_Y = 580;
  const HERO_W = 34;
  const HERO_H = 54;
  const LETTER_W = 44;
  const LETTER_H = 50;
  const GRAVITY = 1480;
  const JUMP_VEL = -595;
  const WALK_SPEED = 248;
  const CARRY_SPEED = 218;
  const PUSH_SPEED = 172;

  const BONUS_WORDS = new Set([
    'ONE', 'PEN', 'END', 'RED', 'RID', 'BED', 'SIR', 'IRE', 'PIE', 'SIN', 'SON',
    'PIN', 'ORE', 'ODE', 'HOP', 'POLE', 'ROPE', 'PORE', 'SORE', 'ROSE', 'POSE',
    'NOSE', 'PINE', 'RIPE', 'SPIRE', 'HERO', 'LONE', 'DONE', 'GOD', 'DOG', 'PAN',
    'NAP', 'SAP', 'SNAP', 'PANS', 'BRED', 'BRIDE', 'GRID', 'RIDGE', 'DIRGE',
    'HELP', 'NOPE', 'PEON', 'PONE', 'SIRE', 'PURE', 'RUSE', 'USER', 'SURE', 'PIER'
  ]);

  const STAGE_DEFS = [
    {
      index: 0,
      name: 'The Dark Gate',
      theme: 'sepia-ruins',
      worldWidth: 1440,
      goal: 'Form ON to power the relay, then OPEN to raise the iron gate',
      hint: 'Swap N and O to form ON, walk right, then unscramble E P N O into OPEN.',
      clearSummary: 'The relay sparked to life and the Dark Gate yielded to OPEN.',
      spawn: { x: 96, y: GROUND_Y - HERO_H },
      requiredWords: ['ON', 'OPEN'],
      powerWords: {
        ON: { score: 250, major: true, action: 'gate_relay' },
        OPEN: { score: 300, major: true, action: 'gate_exit' }
      },
      platforms: [
        { x: 0, y: GROUND_Y, w: 1440, h: 140, kind: 'ground' },
        { x: 184, y: 534, w: 68, h: 46, kind: 'ruin' }
      ],
      zones: [
        { id: 'z1', name: 'Power Relay', x: 315, w: 210, y: GROUND_Y, signX: 335, signY: 382, signLetters: ['N', 'O'], targetWords: ['ON'] },
        { id: 'z2', name: 'Iron Gate Relay', x: 700, w: 330, y: GROUND_Y, signX: 775, signY: 368, signLetters: ['E', 'P', 'N', 'O'], targetWords: ['OPEN'] }
      ],
      letters: [
        { id: 's1_n1', char: 'N', x: 362, y: GROUND_Y - LETTER_H, zoneId: 'z1' },
        { id: 's1_o1', char: 'O', x: 420, y: GROUND_Y - LETTER_H, zoneId: 'z1' },
        { id: 's1_e1', char: 'E', x: 742, y: GROUND_Y - LETTER_H, zoneId: 'z2' },
        { id: 's1_p1', char: 'P', x: 798, y: GROUND_Y - LETTER_H, zoneId: 'z2' },
        { id: 's1_n2', char: 'N', x: 854, y: GROUND_Y - LETTER_H, zoneId: 'z2' },
        { id: 's1_o2', char: 'O', x: 910, y: GROUND_Y - LETTER_H, zoneId: 'z2' }
      ],
      gates: [
        { id: 'relay', x: 590, y: 424, w: 28, h: 156, closedY: 424, openY: 266, openedBy: ['ON'], label: 'RELAY' },
        { id: 'exit_gate', x: 1152, y: 396, w: 36, h: 184, closedY: 396, openY: 224, openedBy: ['OPEN'], label: 'GATE' }
      ],
      beacons: [
        { x: 556, y: GROUND_Y - 26, poweredBy: ['ON'] },
        { x: 1122, y: GROUND_Y - 26, poweredBy: ['OPEN'] }
      ],
      lifts: [],
      bridges: [],
      monsters: [],
      exit: { x: 1286, y: GROUND_Y - 96, w: 68, h: 96, requires: ['OPEN'] },
      scenery: {
        totems: [
          { x: 150, char: 'T', scale: 1.2, tilt: -0.06 },
          { x: 505, char: 'M', scale: 1.45, tilt: 0.02 },
          { x: 1055, char: '?', scale: 1.15, tilt: 0.08 }
        ],
        pipes: false,
        rotor: null
      }
    },
    {
      index: 1,
      name: 'The Rising Shaft',
      theme: 'plum-factory',
      worldWidth: 1440,
      goal: 'Form UP or RISE to power the industrial lift to the high ledge',
      hint: 'Swap P and U into UP (or unscramble I S E R into RISE), then ride the lift on the right.',
      clearSummary: 'The heavy shaft lift carried H-E-R-O high above the factory floor.',
      spawn: { x: 92, y: GROUND_Y - HERO_H },
      requiredWords: ['UP', 'RISE'],
      anyRequired: true,
      powerWords: {
        UP: { score: 250, major: true, action: 'lift' },
        RISE: { score: 350, major: true, action: 'lift' }
      },
      platforms: [
        { x: 0, y: GROUND_Y, w: 854, h: 140, kind: 'steel' },
        { x: 706, y: 486, w: 108, h: 18, kind: 'catwalk' },
        { x: 854, y: 632, w: 192, h: 88, kind: 'shaft' },
        { x: 1046, y: 326, w: 394, h: 394, kind: 'steel' }
      ],
      zones: [
        { id: 'z1', name: 'Lift Aux Switch', x: 210, w: 190, y: GROUND_Y, signX: 224, signY: 364, signLetters: ['P', 'U'], targetWords: ['UP'] },
        { id: 'z2', name: 'Shaft Scrambler', x: 432, w: 286, y: GROUND_Y, signX: 484, signY: 350, signLetters: ['I', 'S', 'E', 'R'], targetWords: ['RISE'] }
      ],
      letters: [
        { id: 's2_p1', char: 'P', x: 252, y: GROUND_Y - LETTER_H, zoneId: 'z1' },
        { id: 's2_u1', char: 'U', x: 310, y: GROUND_Y - LETTER_H, zoneId: 'z1' },
        { id: 's2_i1', char: 'I', x: 466, y: GROUND_Y - LETTER_H, zoneId: 'z2' },
        { id: 's2_s1', char: 'S', x: 522, y: GROUND_Y - LETTER_H, zoneId: 'z2' },
        { id: 's2_e1', char: 'E', x: 578, y: GROUND_Y - LETTER_H, zoneId: 'z2' },
        { id: 's2_r1', char: 'R', x: 634, y: GROUND_Y - LETTER_H, zoneId: 'z2' }
      ],
      gates: [],
      beacons: [
        { x: 824, y: GROUND_Y - 26, poweredBy: ['UP', 'RISE'] }
      ],
      lifts: [
        { id: 'shaft_lift', x: 868, y: 576, w: 164, h: 26, minY: 326, maxY: 576, poweredBy: ['UP', 'RISE'], speed: 140 }
      ],
      bridges: [],
      monsters: [],
      exit: { x: 1296, y: 326 - 96, w: 68, h: 96, requires: [] },
      scenery: {
        totems: [],
        pipes: true,
        rotor: { x: 842, topY: 220, bottomY: 580, letters: ['R', 'O', 'T', 'O', 'R'] }
      }
    },
    {
      index: 2,
      name: 'The Broken Chasm',
      theme: 'slate-chasm',
      worldWidth: 1440,
      goal: 'Form BRIDGE (or SPAN on the upper gantry) to forge a steel crossing',
      hint: 'Unscramble R B D E I G on the main deck into BRIDGE — or jump onto the gantry and spell SPAN.',
      clearSummary: 'Living steel letters locked across the abyss, carrying H-E-R-O safely over.',
      spawn: { x: 70, y: GROUND_Y - HERO_H },
      requiredWords: ['BRIDGE', 'SPAN'],
      anyRequired: true,
      powerWords: {
        BRIDGE: { score: 400, major: true, action: 'bridge' },
        SPAN: { score: 300, major: true, action: 'bridge' }
      },
      platforms: [
        { x: 0, y: GROUND_Y, w: 586, h: 140, kind: 'steel' },
        { x: 108, y: 484, w: 266, h: 18, kind: 'catwalk' },
        { x: 1006, y: GROUND_Y, w: 434, h: 140, kind: 'steel' }
      ],
      zones: [
        { id: 'z1', name: 'Chasm Forge', x: 158, w: 392, y: GROUND_Y, signX: 398, signY: 342, signLetters: ['R', 'B', 'D', 'E', 'I', 'G'], targetWords: ['BRIDGE'] },
        { id: 'z2', name: 'Upper Gantry', x: 116, w: 250, y: 484, signX: 148, signY: 312, signLetters: ['N', 'P', 'A', 'S'], targetWords: ['SPAN'] }
      ],
      letters: [
        { id: 's3_r1', char: 'R', x: 178, y: GROUND_Y - LETTER_H, zoneId: 'z1' },
        { id: 's3_b1', char: 'B', x: 232, y: GROUND_Y - LETTER_H, zoneId: 'z1' },
        { id: 's3_d1', char: 'D', x: 286, y: GROUND_Y - LETTER_H, zoneId: 'z1' },
        { id: 's3_e1', char: 'E', x: 340, y: GROUND_Y - LETTER_H, zoneId: 'z1' },
        { id: 's3_i1', char: 'I', x: 394, y: GROUND_Y - LETTER_H, zoneId: 'z1' },
        { id: 's3_g1', char: 'G', x: 448, y: GROUND_Y - LETTER_H, zoneId: 'z1' },
        { id: 's3_n1', char: 'N', x: 132, y: 484 - LETTER_H, zoneId: 'z2' },
        { id: 's3_p1', char: 'P', x: 186, y: 484 - LETTER_H, zoneId: 'z2' },
        { id: 's3_a1', char: 'A', x: 240, y: 484 - LETTER_H, zoneId: 'z2' },
        { id: 's3_s1', char: 'S', x: 294, y: 484 - LETTER_H, zoneId: 'z2' }
      ],
      gates: [],
      beacons: [
        { x: 560, y: GROUND_Y - 26, poweredBy: ['BRIDGE', 'SPAN'] }
      ],
      lifts: [],
      bridges: [
        { id: 'chasm_bridge', x: 586, y: GROUND_Y, w: 420, h: 28, poweredBy: ['BRIDGE', 'SPAN'] }
      ],
      monsters: [],
      exit: { x: 1290, y: GROUND_Y - 96, w: 68, h: 96, requires: [] },
      scenery: {
        totems: [
          { x: 1090, char: 'T', scale: 1.25, tilt: 0.05 },
          { x: 1185, char: '?', scale: 1.1, tilt: -0.07 }
        ],
        pipes: true,
        rotor: null
      }
    },
    {
      index: 3,
      name: 'Shadow of Doom',
      theme: 'ash-doom',
      worldWidth: 1440,
      goal: 'Bring G down to form GOOD — or carry G to DOOM to purify it into light',
      hint: 'Jump onto the left pedestal, grab or push G down to O D O, then spell GOOD (or carry G right up to DOOM).',
      clearSummary: 'DOOM dissolved into radiant GOOD, shattering the ink thorns.',
      spawn: { x: 76, y: GROUND_Y - HERO_H },
      requiredWords: ['GOOD'],
      powerWords: {
        GOOD: { score: 400, major: true, action: 'purify_doom' }
      },
      platforms: [
        { x: 0, y: GROUND_Y, w: 1440, h: 140, kind: 'ground' },
        { x: 266, y: 532, w: 70, h: 48, kind: 'ruin' },
        { x: 112, y: 478, w: 126, h: 20, kind: 'catwalk' }
      ],
      zones: [
        { id: 'z1', name: 'Purification Altar', x: 356, w: 320, y: GROUND_Y, signX: 432, signY: 360, signLetters: ['G', 'O', 'O', 'D'], targetWords: ['GOOD'] }
      ],
      letters: [
        { id: 's4_g1', char: 'G', x: 152, y: 478 - LETTER_H, zoneId: 'z1', startsRemote: true },
        { id: 's4_o1', char: 'O', x: 420, y: GROUND_Y - LETTER_H, zoneId: 'z1' },
        { id: 's4_d1', char: 'D', x: 478, y: GROUND_Y - LETTER_H, zoneId: 'z1' },
        { id: 's4_o2', char: 'O', x: 536, y: GROUND_Y - LETTER_H, zoneId: 'z1' }
      ],
      gates: [],
      beacons: [
        { x: 696, y: GROUND_Y - 26, poweredBy: ['GOOD'] }
      ],
      lifts: [],
      bridges: [],
      monsters: [
        {
          id: 'doom',
          word: 'DOOM',
          purifiedWord: 'GOOD',
          x: 896,
          y: GROUND_Y,
          minX: 795,
          maxX: 1035,
          w: 186,
          h: 88,
          speed: 58,
          purifiedBy: ['GOOD'],
          directLetter: 'G',
          triggerX: 675,
          barrierX: 1166
        }
      ],
      exit: { x: 1296, y: GROUND_Y - 96, w: 68, h: 96, requiresMonsterPurified: 'doom' },
      scenery: {
        totems: [
          { x: 318, char: 'M', scale: 1.35, tilt: -0.04 },
          { x: 752, char: '?', scale: 1.2, tilt: 0.06 },
          { x: 1218, char: 'T', scale: 1.25, tilt: -0.05 }
        ],
        pipes: false,
        rotor: null
      }
    },
    {
      index: 4,
      name: 'Citadel of Hate',
      theme: 'crimson-citadel',
      worldWidth: 1480,
      goal: 'Purify HATE with LOVE or HOPE, then form RISE or OPEN to reach the dawn',
      hint: 'Form LOVE or HOPE on the left scrambler to banish HATE, then form RISE or OPEN on the right scrambler.',
      clearSummary: 'HATE faded beneath dawn light as the Citadel opened to a new horizon.',
      spawn: { x: 72, y: GROUND_Y - HERO_H },
      requiredWords: ['LOVE', 'HOPE', 'RISE', 'OPEN'],
      customCheck: 'citadel',
      powerWords: {
        LOVE: { score: 400, major: true, action: 'purify_hate' },
        HOPE: { score: 400, major: true, action: 'purify_hate' },
        RISE: { score: 400, major: true, action: 'dawn' },
        OPEN: { score: 400, major: true, action: 'dawn' }
      },
      platforms: [
        { x: 0, y: GROUND_Y, w: 1140, h: 140, kind: 'steel' },
        { x: 1140, y: 634, w: 114, h: 86, kind: 'shaft' },
        { x: 1254, y: 406, w: 226, h: 314, kind: 'steel' }
      ],
      zones: [
        { id: 'z1', name: 'Sanctuary Scrambler', x: 150, w: 376, y: GROUND_Y, signX: 238, signY: 362, signLetters: ['V', 'L', 'E', 'P', 'O', 'H'], targetWords: ['LOVE', 'HOPE'] },
        { id: 'z2', name: 'Final Dawn Scrambler', x: 748, w: 376, y: GROUND_Y, signX: 836, signY: 356, signLetters: ['S', 'P', 'O', 'I', 'N', 'R', 'E'], targetWords: ['RISE', 'OPEN'] }
      ],
      letters: [
        { id: 's5_v1', char: 'V', x: 170, y: GROUND_Y - LETTER_H, zoneId: 'z1' },
        { id: 's5_l1', char: 'L', x: 224, y: GROUND_Y - LETTER_H, zoneId: 'z1' },
        { id: 's5_e1', char: 'E', x: 278, y: GROUND_Y - LETTER_H, zoneId: 'z1' },
        { id: 's5_p1', char: 'P', x: 332, y: GROUND_Y - LETTER_H, zoneId: 'z1' },
        { id: 's5_o1', char: 'O', x: 386, y: GROUND_Y - LETTER_H, zoneId: 'z1' },
        { id: 's5_h1', char: 'H', x: 440, y: GROUND_Y - LETTER_H, zoneId: 'z1' },
        { id: 's5_s2', char: 'S', x: 764, y: GROUND_Y - LETTER_H, zoneId: 'z2' },
        { id: 's5_p2', char: 'P', x: 814, y: GROUND_Y - LETTER_H, zoneId: 'z2' },
        { id: 's5_o2', char: 'O', x: 864, y: GROUND_Y - LETTER_H, zoneId: 'z2' },
        { id: 's5_i2', char: 'I', x: 914, y: GROUND_Y - LETTER_H, zoneId: 'z2' },
        { id: 's5_n2', char: 'N', x: 964, y: GROUND_Y - LETTER_H, zoneId: 'z2' },
        { id: 's5_r2', char: 'R', x: 1014, y: GROUND_Y - LETTER_H, zoneId: 'z2' },
        { id: 's5_e2', char: 'E', x: 1064, y: GROUND_Y - LETTER_H, zoneId: 'z2' }
      ],
      gates: [
        { id: 'dawn_gate', x: 1290, y: 248, w: 30, h: 158, closedY: 248, openY: 94, openedBy: ['RISE', 'OPEN'], label: 'DAWN' }
      ],
      beacons: [
        { x: 544, y: GROUND_Y - 26, poweredBy: ['LOVE', 'HOPE'] },
        { x: 1122, y: GROUND_Y - 26, poweredBy: ['RISE', 'OPEN'] }
      ],
      lifts: [
        { id: 'dawn_lift', x: 1144, y: 576, w: 106, h: 24, minY: 406, maxY: 576, poweredBy: ['RISE', 'OPEN'], speed: 128 }
      ],
      bridges: [],
      monsters: [
        {
          id: 'hate',
          word: 'HATE',
          purifiedWord: 'LOVE',
          x: 590,
          y: GROUND_Y,
          minX: 562,
          maxX: 650,
          w: 162,
          h: 90,
          speed: 44,
          purifiedBy: ['LOVE', 'HOPE'],
          directLetter: null,
          triggerX: 9999,
          barrierX: 730
        }
      ],
      exit: { x: 1378, y: 406 - 96, w: 68, h: 96, requires: ['RISE', 'OPEN'], requiresAny: true, requiresMonsterPurified: 'hate' },
      scenery: {
        totems: [
          { x: 112, char: 'T', scale: 1.3, tilt: -0.05 },
          { x: 702, char: 'M', scale: 1.45, tilt: 0.03 }
        ],
        pipes: true,
        rotor: { x: 1134, topY: 185, bottomY: 580, letters: ['D', 'A', 'W', 'N'] }
      }
    }
  ];

  function formatStageLabel(stageNum) {
    const idx = Math.max(0, Math.min(STAGE_DEFS.length - 1, Math.floor(Number(stageNum) || 1) - 1));
    const def = STAGE_DEFS[idx] || STAGE_DEFS[0];
    return 'Stage ' + (idx + 1) + ' · ' + def.name;
  }

  const DEFAULT_SAVE = {
    bestScore: 0,
    stage: 1,
    currentStage: 1,
    currentStageLabel: formatStageLabel(1),
    totalStages: STAGE_DEFS.length,
    cleared: false,
    clearedCount: 0,
    lastScore: 0,
    plays: 0,
    lastPlayed: null,
    inProgress: false
  };

  function normalizeSave(raw) {
    const bestScore = Number(raw && raw.bestScore) > 0 ? Math.floor(Number(raw.bestScore)) : 0;
    const stage = Math.max(1, Math.min(STAGE_DEFS.length, Math.floor(Number(raw && raw.stage) || 1)));
    const currentStage = Math.max(
      1,
      Math.min(STAGE_DEFS.length, Math.floor(Number(raw && raw.currentStage) || stage))
    );
    const currentStageLabel = (raw && typeof raw.currentStageLabel === 'string' && raw.currentStageLabel.trim())
      ? raw.currentStageLabel.trim()
      : formatStageLabel(currentStage);
    const cleared = Boolean(raw && raw.cleared);
    const rawClearedCount = Number(raw && raw.clearedCount);
    const clearedCount = isFinite(rawClearedCount) && raw && raw.clearedCount !== undefined
      ? Math.max(cleared ? 1 : 0, Math.floor(rawClearedCount))
      : (cleared ? 1 : 0);
    const rawLastScore = Number(raw && raw.lastScore);
    const lastScore = isFinite(rawLastScore) && raw && raw.lastScore !== undefined
      ? Math.max(0, Math.floor(rawLastScore))
      : bestScore;
    const rawPlays = Number(raw && raw.plays);
    const plays = isFinite(rawPlays) && raw && raw.plays !== undefined
      ? Math.max(0, Math.floor(rawPlays))
      : ((bestScore > 0 || stage > 1 || cleared) ? 1 : 0);
    const lastPlayed = (raw && typeof raw.lastPlayed === 'string' && raw.lastPlayed)
      ? raw.lastPlayed
      : null;

    return {
      bestScore: bestScore,
      stage: Math.max(stage, currentStage),
      currentStage: currentStage,
      currentStageLabel: currentStageLabel,
      totalStages: STAGE_DEFS.length,
      cleared: cleared,
      clearedCount: clearedCount,
      lastScore: lastScore,
      plays: plays,
      lastPlayed: lastPlayed,
      inProgress: Boolean(raw && raw.inProgress)
    };
  }

  function createFallbackStorage() {
    let mem = normalizeSave(DEFAULT_SAVE);
    return {
      load: function () {
        try {
          const raw = global.localStorage && global.localStorage.getItem(SAVE_KEY);
          if (!raw) return normalizeSave(DEFAULT_SAVE);
          mem = normalizeSave(JSON.parse(raw));
          return Object.assign({}, mem);
        } catch (_err) {
          return normalizeSave(DEFAULT_SAVE);
        }
      },
      save: function (data) {
        mem = normalizeSave(data);
        try {
          if (global.localStorage) {
            global.localStorage.setItem(SAVE_KEY, JSON.stringify(mem));
          }
        } catch (_err) {
          /* ignore storage errors */
        }
        return Object.assign({}, mem);
      },
      hydrate: function () {
        return Promise.resolve(Object.assign({}, mem));
      },
      attachLifecycleFlush: function () {
        return function () {};
      }
    };
  }

  function createEngine(audio, hooks) {
    const callbacks = hooks || {};
    const storageFactory = typeof global.createGameStorage === 'function'
      ? global.createGameStorage
      : (global.GameStorage && typeof global.GameStorage.createGameStorage === 'function'
        ? global.GameStorage.createGameStorage
        : null);
    const storage = storageFactory
      ? storageFactory({
          gameId: 'typoman-words',
          key: SAVE_KEY,
          defaults: DEFAULT_SAVE,
          normalize: normalizeSave
        })
      : createFallbackStorage();

    const save = storage.load();

    const state = {
      mode: 'ready', // 'ready' | 'playing' | 'paused' | 'stage_clear' | 'victory'
      stageIndex: 0,
      totalStages: STAGE_DEFS.length,
      stageDef: STAGE_DEFS[0],
      score: 0,
      bestScore: save.bestScore,
      savedStage: save.stage,
      currentStage: save.currentStage,
      currentStageLabel: save.currentStageLabel,
      cleared: save.cleared,
      clearedCount: save.clearedCount,
      lastScore: save.lastScore,
      plays: save.plays,
      lastPlayed: save.lastPlayed,
      inProgress: save.inProgress,
      totalWordsForged: 0,
      elapsed: 0,
      time: 0,
      cameraX: 0,
      shakeTime: 0,
      shakeMag: 0,
      flashColor: null,
      flashAlpha: 0,
      dawnFactor: 0,
      hero: null,
      letters: [],
      gates: [],
      lifts: [],
      bridges: [],
      monsters: [],
      beacons: [],
      particles: [],
      floaters: [],
      motes: [],
      activePowerWords: new Set(),
      discoveredWords: new Set(),
      discoveredBonusWords: new Set(),
      activeZoneId: null,
      lastStageBonus: 300,
      input: {
        left: false,
        right: false,
        down: false,
        jump: false,
        jumpPressed: false,
        grabPressed: false,
        swapPressed: false
      }
    };

    function seedMotes(worldWidth) {
      state.motes = [];
      for (let i = 0; i < 64; i++) {
        state.motes.push({
          x: Math.random() * worldWidth,
          y: Math.random() * WORLD_HEIGHT,
          vx: -10 - Math.random() * 18,
          vy: -4 + Math.random() * 10,
          r: 1.1 + Math.random() * 2.4,
          alpha: 0.14 + Math.random() * 0.42,
          phase: Math.random() * Math.PI * 2,
          gold: Math.random() < 0.12
        });
      }
    }

    function loadStage(index, preserveScore) {
      const clamped = Math.max(0, Math.min(STAGE_DEFS.length - 1, index));
      const def = STAGE_DEFS[clamped];
      state.stageIndex = clamped;
      state.stageDef = def;
      if (!preserveScore) {
        state.score = 0;
        state.totalWordsForged = 0;
        state.elapsed = 0;
      }

      state.hero = {
        x: def.spawn.x,
        y: def.spawn.y,
        w: HERO_W,
        h: HERO_H,
        vx: 0,
        vy: 0,
        facing: 1,
        onGround: true,
        coyote: 0,
        jumpBuffer: 0,
        walkPhase: 0,
        pushing: false,
        carryingId: null,
        invuln: 0,
        ridingLiftId: null
      };

      state.letters = def.letters.map(function (l) {
        return {
          id: l.id,
          char: l.char,
          x: l.x,
          y: l.y,
          homeX: l.x,
          homeY: l.y,
          w: LETTER_W,
          h: LETTER_H,
          vx: 0,
          vy: 0,
          onGround: true,
          zoneId: l.zoneId,
          startsRemote: Boolean(l.startsRemote),
          carried: false,
          glow: 0,
          warningGlow: 0,
          activeWord: null,
          swapAnim: null
        };
      });

      state.gates = def.gates.map(function (g) {
        return {
          id: g.id,
          x: g.x,
          y: g.closedY,
          w: g.w,
          h: g.h,
          closedY: g.closedY,
          openY: g.openY,
          openedBy: g.openedBy.slice(),
          label: g.label,
          open: false
        };
      });

      state.lifts = def.lifts.map(function (lf) {
        return {
          id: lf.id,
          x: lf.x,
          y: lf.maxY,
          prevY: lf.maxY,
          dy: 0,
          w: lf.w,
          h: lf.h,
          minY: lf.minY,
          maxY: lf.maxY,
          poweredBy: lf.poweredBy.slice(),
          speed: lf.speed,
          powered: false,
          dir: -1,
          dwell: 0.6,
          heroOn: false
        };
      });

      state.bridges = def.bridges.map(function (br) {
        return {
          id: br.id,
          x: br.x,
          y: br.y,
          w: br.w,
          h: br.h,
          poweredBy: br.poweredBy.slice(),
          active: false,
          progress: 0,
          wordUsed: ''
        };
      });

      state.monsters = def.monsters.map(function (m) {
        return {
          id: m.id,
          word: m.word,
          purifiedWord: m.purifiedWord,
          x: m.x,
          y: m.y,
          minX: m.minX,
          maxX: m.maxX,
          w: m.w,
          h: m.h,
          speed: m.speed,
          dir: -1,
          purifiedBy: m.purifiedBy.slice(),
          directLetter: m.directLetter,
          triggerX: m.triggerX,
          barrierX: m.barrierX,
          purified: false,
          purifyAnim: 0,
          hissCooldown: 0,
          phase: Math.random() * Math.PI * 2
        };
      });

      state.beacons = def.beacons.map(function (b) {
        return { x: b.x, y: b.y, poweredBy: b.poweredBy.slice(), active: false };
      });

      state.particles = [];
      state.floaters = [];
      state.activePowerWords = new Set();
      state.discoveredWords = new Set();
      state.discoveredBonusWords = new Set();
      state.activeZoneId = def.zones.length ? def.zones[0].id : null;
      state.dawnFactor = 0;
      state.shakeTime = 0;
      state.flashAlpha = 0;
      state.cameraX = Math.max(0, def.spawn.x - 240);

      seedMotes(def.worldWidth);
      evaluateWords(true);
      notifyStateChange();
    }

    function notifyStateChange() {
      if (typeof callbacks.onStateChange === 'function') {
        callbacks.onStateChange(getSnapshot());
      }
    }

    function notifyToast(text) {
      if (typeof callbacks.onToast === 'function') {
        callbacks.onToast(text);
      }
    }

    function applyRecoveredSave(recovered) {
      const norm = normalizeSave(recovered);
      state.bestScore = norm.bestScore;
      state.savedStage = norm.stage;
      state.currentStage = norm.currentStage;
      state.currentStageLabel = norm.currentStageLabel;
      state.cleared = norm.cleared;
      state.clearedCount = norm.clearedCount;
      state.lastScore = norm.lastScore;
      state.plays = norm.plays;
      state.lastPlayed = norm.lastPlayed;
      state.inProgress = norm.inProgress;
    }

    function buildSavePayload(overrideInProgress) {
      if (state.score > state.bestScore) {
        state.bestScore = state.score;
      }
      const activeStageNum = (state.mode === 'playing' || state.mode === 'paused')
        ? (state.stageIndex + 1)
        : state.currentStage;
      state.currentStage = Math.max(1, Math.min(STAGE_DEFS.length, activeStageNum || 1));
      state.savedStage = Math.max(state.savedStage, state.currentStage);
      state.currentStageLabel = formatStageLabel(state.currentStage);
      if (state.mode !== 'ready') {
        state.lastScore = state.score;
        state.lastPlayed = new Date().toISOString();
      }
      const inProg = typeof overrideInProgress === 'boolean'
        ? overrideInProgress
        : (state.mode === 'playing' || state.mode === 'paused' || state.mode === 'stage_clear');
      state.inProgress = inProg;

      return {
        bestScore: state.bestScore,
        stage: state.savedStage,
        currentStage: state.currentStage,
        currentStageLabel: state.currentStageLabel,
        totalStages: STAGE_DEFS.length,
        cleared: state.cleared,
        clearedCount: state.clearedCount,
        lastScore: state.lastScore,
        plays: state.plays,
        lastPlayed: state.lastPlayed,
        inProgress: state.inProgress
      };
    }

    function persistProgress(overrideInProgress) {
      const saved = storage.save(buildSavePayload(overrideInProgress));
      applyRecoveredSave(saved);
      return saved;
    }

    function flushSave() {
      if (state.mode === 'playing' || state.mode === 'paused' || state.mode === 'stage_clear') {
        return persistProgress(true);
      }
      return null;
    }

    function hydrateSave(onRecovered) {
      return storage.hydrate(function (recovered) {
        applyRecoveredSave(recovered);
        notifyStateChange();
        if (typeof onRecovered === 'function') {
          onRecovered(recovered);
        }
      });
    }

    function attachLifecycleFlush() {
      return storage.attachLifecycleFlush(function () {
        if (state.mode === 'playing' || state.mode === 'paused' || state.mode === 'stage_clear') {
          return buildSavePayload(true);
        }
        return null;
      });
    }

    function addScore(amount) {
      state.score = Math.max(0, state.score + amount);
      state.lastScore = state.score;
      if (state.score > state.bestScore) {
        state.bestScore = state.score;
      }
      persistProgress(state.mode === 'playing' || state.mode === 'paused' || state.mode === 'stage_clear');
    }

    function addShake(duration, magnitude) {
      state.shakeTime = Math.max(state.shakeTime, duration);
      state.shakeMag = Math.max(state.shakeMag, magnitude);
    }

    function addFlash(color, alpha) {
      state.flashColor = color;
      state.flashAlpha = Math.max(state.flashAlpha, alpha);
    }

    function spawnParticles(x, y, count, opts) {
      const cfg = opts || {};
      const pScale = global.GamesParkGraphics?.getProfile?.()?.particleScale ?? 1;
      const maxParticles = Math.max(24, Math.round(160 * pScale));
      const scaledCount = Math.max(1, Math.round(count * pScale));
      for (let i = 0; i < scaledCount; i++) {
        const angle = cfg.angle !== undefined
          ? cfg.angle + (Math.random() - 0.5) * (cfg.spread || Math.PI)
          : Math.random() * Math.PI * 2;
        const speed = (cfg.speedMin || 30) + Math.random() * ((cfg.speedMax || 140) - (cfg.speedMin || 30));
        state.particles.push({
          x: x + (Math.random() - 0.5) * (cfg.jitterX || 14),
          y: y + (Math.random() - 0.5) * (cfg.jitterY || 14),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed + (cfg.upBias || -30),
          life: 0,
          maxLife: (cfg.lifeMin || 0.35) + Math.random() * ((cfg.lifeMax || 0.85) - (cfg.lifeMin || 0.35)),
          r: (cfg.rMin || 1.8) + Math.random() * ((cfg.rMax || 4.2) - (cfg.rMin || 1.8)),
          color: cfg.color || '#f4c76b',
          gravity: cfg.gravity !== undefined ? cfg.gravity : 240
        });
      }
      if (state.particles.length > maxParticles) {
        state.particles.splice(0, state.particles.length - maxParticles);
      }
    }

    function spawnFloater(x, y, text, color, scale) {
      state.floaters.push({
        x: x,
        y: y,
        text: text,
        color: color || '#ffe8a8',
        scale: scale || 1,
        life: 0,
        maxLife: 1.5
      });
    }

    function getSolidRects(includeMoving) {
      const rects = [];
      const plats = state.stageDef.platforms;
      for (let i = 0; i < plats.length; i++) {
        rects.push(plats[i]);
      }
      for (let i = 0; i < state.gates.length; i++) {
        const g = state.gates[i];
        rects.push({ x: g.x, y: g.y, w: g.w, h: g.h, kind: 'gate' });
      }
      for (let i = 0; i < state.bridges.length; i++) {
        const br = state.bridges[i];
        if (br.active && br.progress > 0.35) {
          rects.push({ x: br.x, y: br.y, w: br.w * Math.min(1, br.progress * 1.15), h: br.h, kind: 'bridge' });
        }
      }
      for (let i = 0; i < state.monsters.length; i++) {
        const m = state.monsters[i];
        if (!m.purified && m.barrierX) {
          rects.push({ x: m.barrierX, y: 360, w: 22, h: 220, kind: 'thorn_barrier' });
        }
      }
      if (includeMoving) {
        for (let i = 0; i < state.lifts.length; i++) {
          const lf = state.lifts[i];
          rects.push({ x: lf.x, y: lf.y, w: lf.w, h: lf.h, kind: 'lift', liftId: lf.id });
        }
      }
      return rects;
    }

    function rectsOverlap(a, b) {
      return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    }

    function isLetterUnlockedInZone(letter, zone) {
      if (!zone || letter.zoneId !== zone.id) return false;
      if (!letter.startsRemote) return true;
      // Remote pedestal letter unlocks in scrambler once brought down to main floor or carried near zone
      if (letter.carried) return true;
      return letter.y + letter.h >= zone.y - 34;
    }

    function getZoneLetters(zoneId) {
      const zone = state.stageDef.zones.find(function (z) { return z.id === zoneId; });
      if (!zone) return [];
      return state.letters
        .filter(function (l) { return l.zoneId === zoneId; })
        .sort(function (a, b) {
          const aOk = isLetterUnlockedInZone(a, zone) ? 0 : 1;
          const bOk = isLetterUnlockedInZone(b, zone) ? 0 : 1;
          if (aOk !== bOk) return aOk - bOk;
          return a.x - b.x;
        });
    }

    function swapLettersById(idA, idB) {
      if (state.mode !== 'playing') return false;
      if (idA === idB) return false;
      const a = state.letters.find(function (l) { return l.id === idA; });
      const b = state.letters.find(function (l) { return l.id === idB; });
      if (!a || !b) return false;
      if (a.swapAnim || b.swapAnim) return false;

      // Drop carried letter if involved in swap
      if (state.hero.carryingId === a.id || state.hero.carryingId === b.id) {
        releaseCarriedLetter(true);
      }

      const zoneA = state.stageDef.zones.find(function (z) { return z.id === a.zoneId; });
      if (zoneA && (!isLetterUnlockedInZone(a, zoneA) || !isLetterUnlockedInZone(b, zoneA))) {
        notifyToast('Bring ' + (isLetterUnlockedInZone(a, zoneA) ? b.char : a.char) + ' down to the altar first.');
        return false;
      }

      const ax = a.x;
      const ay = a.y;
      const bx = b.x;
      const by = b.y;

      a.swapAnim = { fromX: ax, fromY: ay, toX: bx, toY: by, t: 0, dur: 0.21, arc: -34 };
      b.swapAnim = { fromX: bx, fromY: by, toX: ax, toY: ay, t: 0, dur: 0.21, arc: -20 };
      a.vx = 0;
      a.vy = 0;
      b.vx = 0;
      b.vy = 0;

      if (audio) audio.playSwap();
      spawnParticles((ax + bx) * 0.5 + LETTER_W * 0.5, Math.min(ay, by) + 12, 10, {
        color: '#f2cb79',
        speedMin: 25,
        speedMax: 95,
        lifeMax: 0.45
      });
      return true;
    }

    function triggerQuickSwap() {
      const h = state.hero;
      const hcx = h.x + h.w * 0.5;
      const hcy = h.y + h.h * 0.5;

      const candidates = state.letters.filter(function (l) {
        if (l.carried || l.swapAnim) return false;
        const lcx = l.x + l.w * 0.5;
        const lcy = l.y + l.h * 0.5;
        return Math.abs(lcx - hcx) <= 135 && Math.abs(lcy - hcy) <= 68;
      }).sort(function (a, b) { return a.x - b.x; });

      if (candidates.length < 2) return false;

      // Pick the adjacent pair closest to Hero
      let bestPair = null;
      let bestScore = Infinity;
      for (let i = 0; i < candidates.length - 1; i++) {
        const left = candidates[i];
        const right = candidates[i + 1];
        if (Math.abs(right.x - left.x) > 125) continue;
        if (Math.abs(left.y - right.y) > 28) continue;
        const midX = (left.x + right.x + LETTER_W) * 0.5;
        const dist = Math.abs(midX - hcx);
        if (dist < bestScore) {
          bestScore = dist;
          bestPair = [left, right];
        }
      }
      if (!bestPair) return false;
      return swapLettersById(bestPair[0].id, bestPair[1].id);
    }

    function releaseCarriedLetter(snapBelow) {
      const h = state.hero;
      if (!h.carryingId) return false;
      const letter = state.letters.find(function (l) { return l.id === h.carryingId; });
      h.carryingId = null;
      if (!letter) return false;

      letter.carried = false;
      const desiredX = snapBelow
        ? h.x + (h.w - letter.w) * 0.5
        : h.x + (h.facing > 0 ? h.w + 4 : -letter.w - 4);
      let targetX = Math.max(12, Math.min(state.stageDef.worldWidth - letter.w - 12, desiredX));
      let targetY = h.y + h.h - letter.h;

      // Keep outside solid walls
      const solids = getSolidRects(false);
      for (let i = 0; i < solids.length; i++) {
        const s = solids[i];
        const probe = { x: targetX, y: targetY, w: letter.w, h: letter.h };
        if (rectsOverlap(probe, s)) {
          if (h.facing > 0) targetX = s.x - letter.w - 2;
          else targetX = s.x + s.w + 2;
        }
      }

      // Avoid landing directly on top of another letter
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < state.letters.length; i++) {
          const other = state.letters[i];
          if (other.id === letter.id || other.carried) continue;
          if (Math.abs(other.y - targetY) < 36 && Math.abs(other.x - targetX) < LETTER_W + 4) {
            if (targetX >= other.x) targetX = other.x + LETTER_W + 5;
            else targetX = other.x - LETTER_W - 5;
          }
        }
      }

      letter.x = Math.max(12, Math.min(state.stageDef.worldWidth - letter.w - 12, targetX));
      letter.y = targetY;
      letter.vx = 0;
      letter.vy = 20;
      if (audio) audio.playDrop();
      spawnParticles(letter.x + letter.w * 0.5, letter.y + letter.h, 8, {
        color: '#bfb3b9',
        speedMin: 18,
        speedMax: 75,
        upBias: -45,
        lifeMax: 0.4
      });
      return true;
    }

    function triggerGrabOrDrop() {
      const h = state.hero;
      if (h.carryingId) {
        return releaseCarriedLetter(false);
      }

      const hcx = h.x + h.w * 0.5;
      const hcy = h.y + h.h * 0.5;
      let best = null;
      let bestDist = Infinity;
      for (let i = 0; i < state.letters.length; i++) {
        const l = state.letters[i];
        if (l.swapAnim) continue;
        const lcx = l.x + l.w * 0.5;
        const lcy = l.y + l.h * 0.5;
        const dx = lcx - hcx;
        const dy = lcy - hcy;
        const dist = Math.hypot(dx, dy);
        if (dist <= 82) {
          const facingBonus = (dx * h.facing >= -12) ? -14 : 0;
          if (dist + facingBonus < bestDist) {
            bestDist = dist + facingBonus;
            best = l;
          }
        }
      }

      if (!best) return false;
      best.carried = true;
      best.vx = 0;
      best.vy = 0;
      h.carryingId = best.id;
      if (audio) audio.playGrab();
      spawnParticles(best.x + best.w * 0.5, best.y + best.h * 0.5, 6, {
        color: '#e5d4be',
        speedMin: 15,
        speedMax: 65,
        lifeMax: 0.35
      });
      return true;
    }

    function purifyMonster(monster, triggerWord, originX, originY) {
      if (monster.purified) return;
      monster.purified = true;
      monster.purifyAnim = 0.001;
      monster.purifiedWord = triggerWord || monster.purifiedWord;
      addScore(500);
      addShake(0.45, 7);
      addFlash('#ffe7a8', 0.55);
      if (audio) audio.playPurify();
      spawnParticles(monster.x + monster.w * 0.5, monster.y - monster.h * 0.5, 48, {
        color: '#ffe59c',
        speedMin: 45,
        speedMax: 240,
        upBias: -95,
        rMin: 2.2,
        rMax: 5.8,
        lifeMin: 0.55,
        lifeMax: 1.35,
        gravity: 90
      });
      spawnFloater(
        originX || (monster.x + monster.w * 0.5),
        originY || (monster.y - monster.h - 24),
        monster.word + ' \u2192 ' + monster.purifiedWord + '!',
        '#fff0b5',
        1.25
      );
      notifyToast(monster.word + ' purified into ' + monster.purifiedWord + '!');
    }

    function evaluateWords(silent) {
      const def = state.stageDef;
      const activeLetters = state.letters.filter(function (l) {
        return !l.carried && !l.swapAnim;
      });

      for (let i = 0; i < state.letters.length; i++) {
        state.letters[i].activeWord = null;
        state.letters[i].warningGlow = 0;
      }

      // Group letters into horizontal rows and contiguous clusters
      const sorted = activeLetters.slice().sort(function (a, b) { return a.x - b.x; });
      const used = new Set();
      const clusters = [];

      for (let i = 0; i < sorted.length; i++) {
        const seed = sorted[i];
        if (used.has(seed.id)) continue;
        const cluster = [seed];
        used.add(seed.id);
        let tail = seed;
        for (let j = i + 1; j < sorted.length; j++) {
          const cand = sorted[j];
          if (used.has(cand.id)) continue;
          if (Math.abs(cand.y - tail.y) <= 28 && (cand.x - tail.x) <= 78) {
            cluster.push(cand);
            used.add(cand.id);
            tail = cand;
          }
        }
        clusters.push(cluster);
      }

      const newlyActivePower = new Set();

      for (let c = 0; c < clusters.length; c++) {
        const group = clusters[c];
        const str = group.map(function (l) { return l.char; }).join('');

        // Subtle crimson warning when "NO" sits unpowered on Stage 1
        if (str === 'NO' && def.index === 0) {
          group.forEach(function (l) { l.warningGlow = 1; });
        }

        // Check every substring for power words & bonus words
        for (let start = 0; start < str.length; start++) {
          for (let len = 2; len <= str.length - start; len++) {
            const sub = str.slice(start, start + len);
            if (def.powerWords[sub]) {
              newlyActivePower.add(sub);
              const sliceLetters = group.slice(start, start + len);
              sliceLetters.forEach(function (l) { l.activeWord = sub; });

              if (!state.discoveredWords.has(sub)) {
                state.discoveredWords.add(sub);
                state.totalWordsForged += 1;
                if (!silent) {
                  const pw = def.powerWords[sub];
                  addScore(pw.score || 250);
                  const midL = sliceLetters[Math.floor(sliceLetters.length / 2)];
                  const fx = midL.x + LETTER_W * 0.5;
                  const fy = midL.y - 16;
                  spawnFloater(fx, fy, sub + ' +' + (pw.score || 250), '#ffe8a8', 1.15);
                  spawnParticles(fx, midL.y + 18, 22, {
                    color: '#f5cb73',
                    speedMin: 35,
                    speedMax: 165,
                    upBias: -75,
                    lifeMax: 0.95
                  });
                  addFlash('#f5cb73', 0.22);
                  if (audio) audio.playWordActivate(Boolean(pw.major));
                  notifyToast('Power Word formed: ' + sub);
                }
              }
            } else if (!silent && BONUS_WORDS.has(sub) && !state.discoveredBonusWords.has(sub)) {
              state.discoveredBonusWords.add(sub);
              addScore(50);
              const midB = group[start + Math.floor(len / 2)];
              spawnFloater(midB.x + LETTER_W * 0.5, midB.y - 12, sub + ' +50', '#d9d0dc', 0.9);
              if (audio) audio.playBonusWord();
            }
          }
        }
      }

      // Check direct letter confrontation against monsters (e.g., carrying/pushing G up to DOOM!)
      for (let mIdx = 0; mIdx < state.monsters.length; mIdx++) {
        const m = state.monsters[mIdx];
        if (m.purified) continue;
        if (m.directLetter) {
          for (let li = 0; li < state.letters.length; li++) {
            const lt = state.letters[li];
            if (lt.char === m.directLetter && lt.x >= m.triggerX) {
              newlyActivePower.add(m.purifiedWord);
              if (!state.discoveredWords.has(m.purifiedWord)) {
                state.discoveredWords.add(m.purifiedWord);
                state.totalWordsForged += 1;
              }
              if (state.hero.carryingId === lt.id) {
                releaseCarriedLetter(true);
              }
              lt.activeWord = m.purifiedWord;
              purifyMonster(m, m.purifiedWord, m.x + m.w * 0.5, m.y - m.h - 24);
              break;
            }
          }
        }
      }

      // Keep unlocked stage mechanisms active once discovered OR while currently formed
      const effectiveWords = new Set(newlyActivePower);
      state.discoveredWords.forEach(function (w) {
        effectiveWords.add(w);
      });
      state.activePowerWords = effectiveWords;

      // Update beacons
      for (let i = 0; i < state.beacons.length; i++) {
        const b = state.beacons[i];
        b.active = b.poweredBy.some(function (w) { return effectiveWords.has(w); });
      }

      // Update gates
      for (let i = 0; i < state.gates.length; i++) {
        const g = state.gates[i];
        const shouldOpen = g.openedBy.some(function (w) { return effectiveWords.has(w); });
        if (shouldOpen && !g.open) {
          g.open = true;
          if (!silent) {
            addShake(0.32, 4.5);
            if (audio) audio.playGateRumble();
            spawnParticles(g.x + g.w * 0.5, g.y + g.h - 10, 18, {
              color: '#d8c2a6',
              speedMin: 20,
              speedMax: 120,
              upBias: -55,
              lifeMax: 0.75
            });
          }
        }
      }

      // Update lifts
      for (let i = 0; i < state.lifts.length; i++) {
        const lf = state.lifts[i];
        const shouldPower = lf.poweredBy.some(function (w) { return effectiveWords.has(w); });
        if (shouldPower && !lf.powered) {
          lf.powered = true;
          lf.dir = -1;
          lf.dwell = 0.5;
          if (!silent) {
            addShake(0.24, 3.2);
            if (audio) audio.playGateRumble();
            spawnParticles(lf.x + lf.w * 0.5, lf.y + 8, 16, {
              color: '#f2c76e',
              speedMin: 25,
              speedMax: 110,
              upBias: -65,
              lifeMax: 0.65
            });
          }
        }
      }

      // Update bridges
      for (let i = 0; i < state.bridges.length; i++) {
        const br = state.bridges[i];
        const matchingWord = br.poweredBy.find(function (w) { return effectiveWords.has(w); });
        if (matchingWord && !br.active) {
          br.active = true;
          br.wordUsed = matchingWord;
          if (!silent) {
            addShake(0.45, 5.5);
            if (audio) audio.playBridgeForge();
            for (let k = 0; k < 6; k++) {
              spawnParticles(br.x + (br.w / 6) * (k + 0.5), br.y + 6, 8, {
                color: '#f3cb77',
                speedMin: 30,
                speedMax: 140,
                upBias: -80,
                lifeMax: 0.8
              });
            }
          }
        }
      }

      // Update monsters purified by words
      for (let i = 0; i < state.monsters.length; i++) {
        const m = state.monsters[i];
        if (!m.purified) {
          const match = m.purifiedBy.find(function (w) { return effectiveWords.has(w); });
          if (match) {
            purifyMonster(m, match);
          }
        }
      }
    }

    function updateHeroAndPhysics(dt) {
      const h = state.hero;
      const inp = state.input;

      // Update swap animations first
      let swapCompleted = false;
      for (let i = 0; i < state.letters.length; i++) {
        const l = state.letters[i];
        if (l.swapAnim) {
          l.swapAnim.t += dt;
          const p = Math.min(1, l.swapAnim.t / l.swapAnim.dur);
          const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          l.x = l.swapAnim.fromX + (l.swapAnim.toX - l.swapAnim.fromX) * ease;
          l.y = l.swapAnim.fromY + (l.swapAnim.toY - l.swapAnim.fromY) * ease + Math.sin(p * Math.PI) * l.swapAnim.arc;
          if (p >= 1) {
            l.x = l.swapAnim.toX;
            l.y = l.swapAnim.toY;
            l.swapAnim = null;
            swapCompleted = true;
          }
        }
      }
      if (swapCompleted) {
        if (audio) audio.playClunk(0.75);
      }

      // Update gates smoothly
      for (let i = 0; i < state.gates.length; i++) {
        const g = state.gates[i];
        const targetY = g.open ? g.openY : g.closedY;
        const diff = targetY - g.y;
        if (Math.abs(diff) > 0.5) {
          g.y += Math.sign(diff) * Math.min(Math.abs(diff), 190 * dt);
        } else {
          g.y = targetY;
        }
      }

      // Update bridges smoothly
      for (let i = 0; i < state.bridges.length; i++) {
        const br = state.bridges[i];
        if (br.active && br.progress < 1) {
          br.progress = Math.min(1, br.progress + dt * 1.55);
        }
      }

      // Update lifts smoothly
      for (let i = 0; i < state.lifts.length; i++) {
        const lf = state.lifts[i];
        lf.prevY = lf.y;
        if (lf.powered) {
          // If Hero steps onto lift waiting at bottom, start ascending promptly
          if (lf.heroOn && lf.y >= lf.maxY - 2 && lf.dwell > 0.25) {
            lf.dwell = 0.25;
            lf.dir = -1;
          }
          if (lf.dwell > 0) {
            lf.dwell -= dt;
          } else {
            lf.y += lf.dir * lf.speed * dt;
            if (lf.y <= lf.minY) {
              lf.y = lf.minY;
              lf.dir = 1;
              lf.dwell = 2.6;
            } else if (lf.y >= lf.maxY) {
              lf.y = lf.maxY;
              lf.dir = -1;
              lf.dwell = 2.4;
            }
          }
        }
        lf.dy = lf.y - lf.prevY;
        lf.heroOn = false;
      }

      // Process discrete one-shot actions
      if (inp.grabPressed) {
        inp.grabPressed = false;
        triggerGrabOrDrop();
      }
      if (inp.swapPressed) {
        inp.swapPressed = false;
        triggerQuickSwap();
      }
      if (inp.jumpPressed) {
        inp.jumpPressed = false;
        h.jumpBuffer = 0.13;
      }

      if (h.invuln > 0) h.invuln = Math.max(0, h.invuln - dt);
      if (h.jumpBuffer > 0) h.jumpBuffer = Math.max(0, h.jumpBuffer - dt);
      if (h.onGround) h.coyote = 0.11;
      else h.coyote = Math.max(0, h.coyote - dt);

      // Carry Hero along moving lift before horizontal input
      if (h.ridingLiftId) {
        const rideLift = state.lifts.find(function (l) { return l.id === h.ridingLiftId; });
        if (rideLift) {
          h.y += rideLift.dy;
        }
      }

      const moveDir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      const baseSpeed = h.carryingId ? CARRY_SPEED : (h.pushing ? PUSH_SPEED : WALK_SPEED);
      if (h.invuln > 0.52) {
        // Brief knockback slide
        h.vx *= Math.pow(0.08, dt);
      } else if (moveDir !== 0) {
        h.facing = moveDir;
        h.vx = moveDir * baseSpeed;
      } else {
        h.vx *= Math.pow(0.0008, dt);
        if (Math.abs(h.vx) < 4) h.vx = 0;
      }

      // Jump execution
      if (h.jumpBuffer > 0 && h.coyote > 0) {
        h.vy = JUMP_VEL;
        h.onGround = false;
        h.coyote = 0;
        h.jumpBuffer = 0;
        h.ridingLiftId = null;
        if (audio) audio.playJump();
        spawnParticles(h.x + h.w * 0.5, h.y + h.h, 6, {
          color: '#cec3c8',
          speedMin: 18,
          speedMax: 70,
          upBias: -30,
          lifeMax: 0.35
        });
      }

      h.crouching = Boolean(inp.down && h.onGround && !h.carryingId && moveDir === 0);

      // Gravity (+ fast-fall when holding Down in air)
      const gravMult = inp.down && !h.onGround ? 1.65 : 1.0;
      const maxFall = inp.down && !h.onGround ? 1020 : 920;
      h.vy = Math.min(maxFall, h.vy + GRAVITY * gravMult * dt);

      const solids = getSolidRects(true);

      // Horizontal Hero move + pushing letters
      h.pushing = false;
      h.x += h.vx * dt;
      h.x = Math.max(8, Math.min(state.stageDef.worldWidth - h.w - 8, h.x));

      for (let i = 0; i < solids.length; i++) {
        const s = solids[i];
        if (rectsOverlap(h, s)) {
          if (h.vx > 0) h.x = s.x - h.w;
          else if (h.vx < 0) h.x = s.x + s.w;
          h.vx = 0;
        }
      }

      // Push ground letters smoothly when Hero walks against them
      if (moveDir !== 0 && !h.carryingId) {
        for (let i = 0; i < state.letters.length; i++) {
          const lt = state.letters[i];
          if (lt.carried || lt.swapAnim) continue;
          if (rectsOverlap(h, lt)) {
            const verticalOverlap = Math.min(h.y + h.h, lt.y + lt.h) - Math.max(h.y, lt.y);
            if (verticalOverlap > 14) {
              h.pushing = true;
              const pushDelta = moveDir * PUSH_SPEED * dt;
              const pushed = tryPushLetterChain(lt, pushDelta, solids, 0);
              if (pushed) {
                if (moveDir > 0) h.x = Math.min(h.x, lt.x - h.w);
                else h.x = Math.max(h.x, lt.x + lt.w);
                if (audio && Math.random() < 0.08) audio.playClunk(0.45);
              } else {
                if (moveDir > 0) h.x = lt.x - h.w;
                else h.x = lt.x + lt.w;
                h.vx = 0;
              }
            }
          }
        }
      }

      // Vertical Hero move
      const wasOnGround = h.onGround;
      h.onGround = false;
      h.ridingLiftId = null;
      const prevBottom = h.y + h.h;
      h.y += h.vy * dt;

      for (let i = 0; i < solids.length; i++) {
        const s = solids[i];
        if (rectsOverlap(h, s)) {
          if (h.vy >= 0 && prevBottom <= s.y + 18) {
            h.y = s.y - h.h;
            if (!wasOnGround && h.vy > 210 && audio) audio.playLand();
            h.vy = 0;
            h.onGround = true;
            if (s.liftId) {
              h.ridingLiftId = s.liftId;
              const lf = state.lifts.find(function (l) { return l.id === s.liftId; });
              if (lf) lf.heroOn = true;
            }
          } else if (h.vy < 0 && s.kind !== 'catwalk' && s.kind !== 'lift') {
            h.y = s.y + s.h;
            h.vy = 0;
          }
        }
      }

      // Walk animation & subtle footsteps
      if (h.onGround && Math.abs(h.vx) > 22) {
        h.walkPhase += dt * (Math.abs(h.vx) * 0.048);
        if (audio && Math.sin(h.walkPhase * 2) > 0.92) {
          audio.playStep();
        }
      } else if (h.onGround) {
        h.walkPhase += dt * 1.4;
      }

      // Respawn safely if Hero falls into a chasm
      if (h.y > WORLD_HEIGHT + 70) {
        if (h.carryingId) releaseCarriedLetter(true);
        h.x = state.stageDef.spawn.x;
        h.y = state.stageDef.spawn.y - 10;
        h.vx = 0;
        h.vy = 0;
        addFlash('#9c2838', 0.35);
        if (audio) audio.playMonsterHiss();
        notifyToast('Reconstituted from the ink.');
      }

      // Update Letters physics & carried placement
      const staticSolids = getSolidRects(true);
      for (let i = 0; i < state.letters.length; i++) {
        const lt = state.letters[i];
        if (lt.swapAnim) continue;
        if (lt.carried) {
          lt.x = h.x + (h.w - lt.w) * 0.5 + h.facing * 12;
          lt.y = h.y - lt.h + 6;
          lt.onGround = false;
        } else {
          lt.vy = Math.min(820, lt.vy + GRAVITY * dt);
          lt.vx *= Math.pow(0.002, dt);
          if (Math.abs(lt.vx) < 2) lt.vx = 0;
          lt.x += lt.vx * dt;
          lt.x = Math.max(10, Math.min(state.stageDef.worldWidth - lt.w - 10, lt.x));

          const prevLtBottom = lt.y + lt.h;
          const prevOnGround = lt.onGround;
          lt.onGround = false;
          lt.y += lt.vy * dt;

          for (let sIdx = 0; sIdx < staticSolids.length; sIdx++) {
            const s = staticSolids[sIdx];
            if (rectsOverlap(lt, s)) {
              if (lt.vy >= 0 && prevLtBottom <= s.y + 22) {
                lt.y = s.y - lt.h;
                if (!prevOnGround && lt.vy > 180 && audio) audio.playClunk(0.7);
                lt.vy = 0;
                lt.onGround = true;
              } else if (lt.vy < 0) {
                lt.y = s.y + s.h;
                lt.vy = 0;
              }
            }
          }

          // Respawn lost letter cleanly if it ever falls into chasm
          if (lt.y > WORLD_HEIGHT + 40) {
            lt.x = lt.homeX;
            lt.y = lt.homeY - 12;
            lt.vx = 0;
            lt.vy = 0;
            spawnParticles(lt.x + lt.w * 0.5, lt.y + lt.h * 0.5, 12, { color: '#dfd6dc' });
          }
        }

        // Glow interpolation
        const targetGlow = lt.activeWord ? 1 : 0;
        lt.glow += (targetGlow - lt.glow) * Math.min(1, dt * 8);
      }

      // Separate overlapping letters gently on horizontal axis without clipping solids
      for (let i = 0; i < state.letters.length; i++) {
        const a = state.letters[i];
        if (a.carried || a.swapAnim) continue;
        for (let j = i + 1; j < state.letters.length; j++) {
          const b = state.letters[j];
          if (b.carried || b.swapAnim) continue;
          if (Math.abs(a.y - b.y) < 34) {
            const overlap = (LETTER_W + 4) - Math.abs(b.x - a.x);
            if (overlap > 0) {
              const dir = b.x >= a.x ? 1 : -1;
              const nextAx = Math.max(10, Math.min(state.stageDef.worldWidth - a.w - 10, a.x - dir * overlap * 0.5));
              const nextBx = Math.max(10, Math.min(state.stageDef.worldWidth - b.w - 10, b.x + dir * overlap * 0.5));
              const probeA = { x: nextAx, y: a.y, w: a.w, h: a.h };
              const probeB = { x: nextBx, y: b.y, w: b.w, h: b.h };
              let aBlocked = false;
              let bBlocked = false;
              for (let sIdx = 0; sIdx < staticSolids.length; sIdx++) {
                if (rectsOverlap(probeA, staticSolids[sIdx])) aBlocked = true;
                if (rectsOverlap(probeB, staticSolids[sIdx])) bBlocked = true;
              }
              if (!aBlocked) a.x = nextAx;
              if (!bBlocked) b.x = nextBx;
            }
          }
        }
      }

      // Update Monsters
      for (let i = 0; i < state.monsters.length; i++) {
        const m = state.monsters[i];
        m.phase += dt * 3.1;
        if (m.hissCooldown > 0) m.hissCooldown -= dt;
        if (m.purified) {
          m.purifyAnim = Math.min(1, m.purifyAnim + dt * 0.9);
          continue;
        }
        m.x += m.dir * m.speed * dt;
        if (m.x <= m.minX) {
          m.x = m.minX;
          m.dir = 1;
        } else if (m.x >= m.maxX) {
          m.x = m.maxX;
          m.dir = -1;
        }

        // Check hero collision with active shadow monster
        const monsterBox = { x: m.x + 8, y: m.y - m.h + 10, w: m.w - 16, h: m.h - 10 };
        if (h.invuln <= 0 && rectsOverlap(h, monsterBox)) {
          // If carrying the direct purification letter, purify instead of getting knocked back!
          const carriedLetter = h.carryingId
            ? state.letters.find(function (l) { return l.id === h.carryingId; })
            : null;
          if (carriedLetter && m.directLetter && carriedLetter.char === m.directLetter) {
            releaseCarriedLetter(true);
            purifyMonster(m, m.purifiedWord);
          } else {
            h.invuln = 0.85;
            h.vx = -340;
            h.vy = -270;
            h.onGround = false;
            addScore(-25);
            addShake(0.32, 6);
            addFlash('#b82036', 0.42);
            if (audio && m.hissCooldown <= 0) {
              audio.playMonsterHiss();
              m.hissCooldown = 0.7;
            }
            spawnParticles(h.x + h.w * 0.5, h.y + h.h * 0.5, 14, {
              color: '#d9384a',
              speedMin: 40,
              speedMax: 160,
              lifeMax: 0.55
            });
            notifyToast('Form ' + m.purifiedBy.join(' or ') + ' to purify ' + m.word + '!');
          }
        }
      }

      // Evaluate words every tick
      evaluateWords(false);

      // Dawn glow progression on Stage 5 once final mechanism opens
      if (state.stageIndex === STAGE_DEFS.length - 1) {
        const hatePurified = state.monsters.every(function (m) { return m.purified; });
        const dawnOpen = state.gates.some(function (g) { return g.id === 'dawn_gate' && g.open; });
        const targetDawn = (hatePurified ? 0.32 : 0) + (dawnOpen ? 0.68 : 0);
        state.dawnFactor += (targetDawn - state.dawnFactor) * Math.min(1, dt * 1.4);
      } else {
        state.dawnFactor = 0;
      }

      // Track nearest Word Zone for Scrambler auto-focus
      updateActiveZone();

      // Check Exit completion
      checkExitReached();
    }

    function tryPushLetterChain(letter, dx, solids, depth) {
      if (depth > 2) return false;
      const nextX = letter.x + dx;
      if (nextX < 10 || nextX + letter.w > state.stageDef.worldWidth - 10) return false;

      const probe = { x: nextX, y: letter.y, w: letter.w, h: letter.h };
      for (let i = 0; i < solids.length; i++) {
        if (rectsOverlap(probe, solids[i])) return false;
      }

      // Check pushing into neighbor letter
      for (let i = 0; i < state.letters.length; i++) {
        const other = state.letters[i];
        if (other.id === letter.id || other.carried || other.swapAnim) continue;
        if (rectsOverlap(probe, other)) {
          if (!tryPushLetterChain(other, dx, solids, depth + 1)) {
            return false;
          }
        }
      }

      letter.x = nextX;
      return true;
    }

    function updateActiveZone() {
      const h = state.hero;
      const hcx = h.x + h.w * 0.5;
      const hcy = h.y + h.h;
      let nearest = null;
      let bestDist = Infinity;

      const zones = state.stageDef.zones;
      for (let i = 0; i < zones.length; i++) {
        const z = zones[i];
        const zcx = z.x + z.w * 0.5;
        const dx = Math.abs(hcx - zcx);
        const dy = Math.abs(hcy - z.y);
        if (dx <= z.w * 0.72 + 75 && dy <= 76) {
          const d = dx + dy * 1.8;
          if (d < bestDist) {
            bestDist = d;
            nearest = z.id;
          }
        }
      }

      if (nearest !== state.activeZoneId) {
        state.activeZoneId = nearest;
        if (typeof callbacks.onZoneChange === 'function') {
          callbacks.onZoneChange(nearest);
        }
      }
    }

    function isExitUnlocked() {
      const ex = state.stageDef.exit;
      if (ex.requiresMonsterPurified) {
        const m = state.monsters.find(function (mon) { return mon.id === ex.requiresMonsterPurified; });
        if (m && !m.purified) return false;
      }
      if (ex.requires && ex.requires.length > 0) {
        if (ex.requiresAny) {
          return ex.requires.some(function (w) { return state.activePowerWords.has(w); });
        }
        return ex.requires.every(function (w) { return state.activePowerWords.has(w); });
      }
      return true;
    }

    function checkExitReached() {
      if (!isExitUnlocked()) return;
      const h = state.hero;
      const ex = state.stageDef.exit;
      if (rectsOverlap(h, ex)) {
        completeCurrentStage();
      }
    }

    function completeCurrentStage() {
      const bonus = 300 + state.stageIndex * 50;
      state.lastStageBonus = bonus;
      state.score = Math.max(0, state.score + bonus);
      state.lastScore = state.score;
      if (state.score > state.bestScore) {
        state.bestScore = state.score;
      }

      if (state.stageIndex >= STAGE_DEFS.length - 1) {
        state.mode = 'victory';
        state.cleared = true;
        state.clearedCount = Math.max(1, state.clearedCount + 1);
        state.currentStage = STAGE_DEFS.length;
        state.savedStage = STAGE_DEFS.length;
        state.currentStageLabel = formatStageLabel(STAGE_DEFS.length);
        persistProgress(false);
        if (audio) audio.playVictory();
        addFlash('#ffe8a8', 0.65);
        if (typeof callbacks.onVictory === 'function') {
          callbacks.onVictory(getSnapshot());
        }
      } else {
        state.mode = 'stage_clear';
        const nextStageNum = Math.min(STAGE_DEFS.length, state.stageIndex + 2);
        state.currentStage = nextStageNum;
        state.savedStage = Math.max(state.savedStage, nextStageNum);
        state.currentStageLabel = formatStageLabel(nextStageNum);
        persistProgress(true);
        if (audio) audio.playStageClear();
        addFlash('#f4cf7a', 0.35);
        if (typeof callbacks.onStageClear === 'function') {
          callbacks.onStageClear(getSnapshot());
        }
      }
      notifyStateChange();
    }

    function updateAmbientAndFx(dt) {
      state.time += dt;
      if (state.shakeTime > 0) {
        state.shakeTime = Math.max(0, state.shakeTime - dt);
        if (state.shakeTime === 0) state.shakeMag = 0;
      }
      if (state.flashAlpha > 0) {
        state.flashAlpha = Math.max(0, state.flashAlpha - dt * 1.45);
      }

      const ww = state.stageDef.worldWidth;
      for (let i = 0; i < state.motes.length; i++) {
        const m = state.motes[i];
        m.phase += dt * 1.1;
        m.x += m.vx * dt;
        m.y += (m.vy + Math.sin(m.phase) * 8) * dt;
        if (m.x < -12) m.x = ww + 12;
        if (m.y < -12) m.y = WORLD_HEIGHT + 12;
        if (m.y > WORLD_HEIGHT + 12) m.y = -12;
      }

      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          state.particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }

      for (let i = state.floaters.length - 1; i >= 0; i--) {
        const f = state.floaters[i];
        f.life += dt;
        f.y -= 28 * dt;
        if (f.life >= f.maxLife) {
          state.floaters.splice(i, 1);
        }
      }

      // Gentle ready-screen idle breathing & subtle ambient camera drift
      if (state.mode === 'ready' && state.hero) {
        state.hero.walkPhase += dt * 1.6;
        for (let i = 0; i < state.letters.length; i++) {
          const lt = state.letters[i];
          if (lt.char === 'N' || lt.char === 'O') {
            lt.warningGlow = 0.5 + 0.5 * Math.sin(state.time * 2.4);
          }
        }
      }
    }

    function step(dtMs) {
      const clampedMs = Math.max(0, Math.min(250, Number(dtMs) || 16.67));
      const subSteps = Math.max(1, Math.ceil(clampedMs / 25));
      const subDt = (clampedMs / 1000) / subSteps;

      for (let s = 0; s < subSteps; s++) {
        updateAmbientAndFx(subDt);
        if (state.mode === 'playing') {
          state.elapsed += subDt;
          updateHeroAndPhysics(subDt);
        }
      }
    }

    function start(stageOverride) {
      const targetStage = typeof stageOverride === 'number'
        ? Math.max(0, Math.min(STAGE_DEFS.length - 1, Math.floor(stageOverride)))
        : 0;
      loadStage(targetStage, false);
      state.mode = 'playing';
      state.plays += 1;
      state.currentStage = targetStage + 1;
      state.savedStage = Math.max(state.savedStage, state.currentStage);
      state.currentStageLabel = formatStageLabel(state.currentStage);
      state.lastScore = 0;
      persistProgress(true);
      clearInputs();
      notifyStateChange();
      return getSnapshot();
    }

    function nextStage() {
      if (state.stageIndex + 1 < STAGE_DEFS.length) {
        loadStage(state.stageIndex + 1, true);
        state.mode = 'playing';
        state.currentStage = state.stageIndex + 1;
        state.savedStage = Math.max(state.savedStage, state.currentStage);
        state.currentStageLabel = formatStageLabel(state.currentStage);
        persistProgress(true);
        clearInputs();
        notifyStateChange();
      } else {
        state.mode = 'victory';
        persistProgress(false);
        notifyStateChange();
      }
      return getSnapshot();
    }

    function restartStage() {
      loadStage(state.stageIndex, true);
      state.mode = 'playing';
      state.currentStage = state.stageIndex + 1;
      state.currentStageLabel = formatStageLabel(state.currentStage);
      persistProgress(true);
      clearInputs();
      notifyStateChange();
      return getSnapshot();
    }

    function reset() {
      const wasReady = state.mode === 'ready';
      loadStage(0, false);
      state.mode = wasReady ? 'ready' : 'playing';
      clearInputs();
      notifyStateChange();
      return getSnapshot();
    }

    function setPaused(paused) {
      if (paused && state.mode === 'playing') {
        state.mode = 'paused';
        clearInputs();
        persistProgress(true);
        notifyStateChange();
      } else if (!paused && state.mode === 'paused') {
        state.mode = 'playing';
        notifyStateChange();
      }
    }

    function goToMenu() {
      if (state.mode === 'playing' || state.mode === 'paused' || state.mode === 'stage_clear') {
        persistProgress(true);
      }
      loadStage(0, false);
      state.mode = 'ready';
      clearInputs();
      notifyStateChange();
    }

    function clearInputs() {
      state.input.left = false;
      state.input.right = false;
      state.input.jump = false;
      state.input.jumpPressed = false;
      state.input.grabPressed = false;
      state.input.swapPressed = false;
    }

    function computeProgress() {
      if (state.mode === 'victory') return 1;
      const base = state.stageIndex / STAGE_DEFS.length;
      const def = state.stageDef;
      let sub = 0;
      if (def.customCheck === 'citadel') {
        const hateDone = state.monsters.every(function (m) { return m.purified; });
        const dawnDone = state.gates.some(function (g) { return g.open; });
        sub = (hateDone ? 0.45 : 0) + (dawnDone ? 0.45 : 0);
      } else if (def.anyRequired) {
        const done = def.requiredWords.some(function (w) { return state.activePowerWords.has(w); });
        sub = done ? 0.8 : 0;
      } else if (def.requiredWords.length > 0) {
        let count = 0;
        def.requiredWords.forEach(function (w) {
          if (state.activePowerWords.has(w)) count++;
        });
        sub = (count / def.requiredWords.length) * 0.85;
      }
      return Number(Math.min(1, base + sub / STAGE_DEFS.length).toFixed(3));
    }

    function getSnapshot() {
      const h = state.hero || { x: 0, y: 0, vx: 0, vy: 0, onGround: true, carryingId: null };
      const monstersPurified = state.monsters.filter(function (m) { return m.purified; }).length;
      return {
        mode: state.mode,
        status: state.mode,
        running: state.mode === 'playing',
        paused: state.mode === 'paused',
        stage: state.stageIndex + 1,
        totalStages: STAGE_DEFS.length,
        stageName: state.stageDef.name,
        goal: state.stageDef.goal,
        hint: state.stageDef.hint,
        score: state.score,
        bestScore: state.bestScore,
        savedStage: state.savedStage,
        currentStage: state.currentStage,
        currentStageLabel: state.currentStageLabel,
        cleared: state.cleared,
        clearedCount: state.clearedCount,
        lastScore: state.lastScore,
        plays: state.plays,
        lastPlayed: state.lastPlayed,
        inProgress: state.inProgress,
        lastStageBonus: state.lastStageBonus,
        totalWordsForged: state.totalWordsForged,
        formedWords: Array.from(state.activePowerWords),
        requiredWords: state.stageDef.requiredWords.slice(),
        activeZoneId: state.activeZoneId,
        exitUnlocked: isExitUnlocked(),
        monstersPurified: monstersPurified,
        monstersTotal: state.monsters.length,
        progress: computeProgress(),
        elapsed: Number(state.elapsed.toFixed(2)),
        player: {
          x: Math.round(h.x),
          y: Math.round(h.y),
          vx: Math.round(h.vx),
          vy: Math.round(h.vy),
          onGround: h.onGround,
          carrying: h.carryingId
        }
      };
    }

    // Initialize Stage 1 live ready scene right away
    loadStage(0, false);

    return {
      state: state,
      STAGE_DEFS: STAGE_DEFS,
      WORLD_HEIGHT: WORLD_HEIGHT,
      GROUND_Y: GROUND_Y,
      start: start,
      reset: reset,
      nextStage: nextStage,
      restartStage: restartStage,
      setPaused: setPaused,
      goToMenu: goToMenu,
      step: step,
      swapLettersById: swapLettersById,
      getZoneLetters: getZoneLetters,
      isLetterUnlockedInZone: isLetterUnlockedInZone,
      isExitUnlocked: isExitUnlocked,
      getSnapshot: getSnapshot,
      computeProgress: computeProgress,
      flushSave: flushSave,
      hydrateSave: hydrateSave,
      attachLifecycleFlush: attachLifecycleFlush,
      storage: storage
    };
  }

  global.TypomanEngine = {
    create: createEngine,
    STAGE_DEFS: STAGE_DEFS,
    SAVE_KEY: SAVE_KEY
  };
})(window);
