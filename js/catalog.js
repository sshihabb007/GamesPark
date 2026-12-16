// Unified Game Catalog for MHS Arcade Hub.
// Adding a future game is a single entry here (place web build under games/<id>/ and optional APK under downloads/).

export const GAME_CATALOG = [
  {
    id: 'super-mario',
    title: 'Super Mario: Prism Kingdom',
    shortTitle: 'Super Mario',
    tagline: 'Run, wall-jump, power up, and conquer 8 colorful 2D worlds to topple King Magma Bowser.',
    description:
      'An ultra-colorful 60 FPS HD 2D side-scrolling platformer spanning 8 hand-crafted themed worlds — from Sunlit Mushroom Plains (with a secret Golden Warp Pipe Coin Vault) through Crystal Cavern, Sunburst Desert, Coral Reef, Frostpeak Glacier, and Starlight Cloud Kingdom to the Obsidian Lava Fortress Boss Fight.',
    genre: 'Platformer',
    category: 'platformer',
    accent: '#ff3b4e',
    accentSoft: 'rgba(255, 59, 78, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '10–20 min',
    playUrl: './games/super-mario/index.html',
    coverUrl: './assets/covers/super-mario.jpg',
    apkUrl: './downloads/SuperMario-v1.0.0.apk',
    apkName: 'SuperMario-v1.0.0.apk',
    apkSize: '2.57 MB',
    androidPkg: 'com.supermario.prism',
    tags: ['8 Worlds', 'Boss Fight', 'Power-Ups', 'Gamepad'],
    highlights: [
      '8 unique parallax worlds + Secret Sapphire Coin Vault',
      'Super Mushroom, Fire Flower fireballs, Super Star & 1-UP',
      'Variable jump, coyote time, wall-jump, ground-pound & shell combos',
      'Procedural world soundtracks, multi-touch gamepad & offline APK',
    ],
    controls: [
      { key: '← → / A D', action: 'Move left & right' },
      { key: 'Space / W / ↑', action: 'Variable jump & wall-jump' },
      { key: 'Shift / X / F', action: 'Sprint & throw fireballs' },
      { key: '↓ / S', action: 'Crouch, warp pipe, ground-pound' },
      { key: 'Esc / M', action: 'Pause / Mute audio' },
    ],
    readProgress() {
      try {
        const raw = JSON.parse(localStorage.getItem('supermario_prism_save_v1') || '{}');
        const best = Number(raw.bestScore) || 0;
        const cleared = Array.isArray(raw.cleared) ? raw.cleared.length : 0;
        return {
          bestScore: best,
          summary: best > 0 || cleared > 0 ? `Best ${best.toLocaleString()} · ${cleared}/8 Worlds` : '8 Worlds Ready',
        };
      } catch {
        return { bestScore: 0, summary: '8 Worlds Ready' };
      }
    },
  },
  {
    id: 'space-shoot-math',
    title: 'SpaceShootMath',
    shortTitle: 'SpaceShootMath',
    tagline: 'Solve descending mental-math meteors to pivot your interceptor and defend Earth with plasma lasers.',
    description:
      'A high-velocity orbital math arcade shooter set above a sunlit Earth horizon. Enter exact answers to rotate your metallic starship, lock on, and blast rocky and golden-veined meteors with combo multipliers up to ×8, shield repairs, and cryo-slow waves across 5 Campaign waves or Endless Arcade.',
    genre: 'Arcade Math',
    category: 'arcade',
    accent: '#4ef2ff',
    accentSoft: 'rgba(78, 242, 255, 0.15)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '3–8 min',
    playUrl: './games/space-shoot-math/index.html',
    coverUrl: './assets/covers/space-shoot-math.jpg',
    apkUrl: './downloads/SpaceShootMath-v1.0.0.apk',
    apkName: 'SpaceShootMath-v1.0.0.apk',
    apkSize: '2.67 MB',
    androidPkg: 'com.spaceshootmath.game',
    tags: ['Mental Math', '5 Waves + Endless', 'Touch Numpad', 'Combo ×8'],
    highlights: [
      'Instant auto-fire on exact match with zero duplicate active answers',
      'Cadet / Pilot / Ace difficulty + Mix, +−, ×, ÷ operation filters',
      'Golden plasma meteors grant 2× score + Shield Repair or Cryo Slow',
      'Built-in mobile 4×3 numeric keypad & procedural Web Audio SFX',
    ],
    controls: [
      { key: '0 – 9', action: 'Type answer (auto-fires on match)' },
      { key: 'Backspace / Del', action: 'Edit or clear typed answer' },
      { key: 'Enter', action: 'Manual submit / launch mission' },
      { key: 'Esc / M', action: 'Pause / Mute audio' },
    ],
    readProgress() {
      try {
        const best = parseInt(localStorage.getItem('spaceshootmath_best_v1') || '0', 10) || 0;
        return {
          bestScore: best,
          summary: best > 0 ? `High Score ${best.toLocaleString()}` : '5 Waves + Endless',
        };
      } catch {
        return { bestScore: 0, summary: '5 Waves + Endless' };
      }
    },
  },
  {
    id: 'dhaka-999',
    title: 'Dhaka 999: N3 Ambulance Rush',
    shortTitle: 'Dhaka 999',
    tagline: 'Part Dhaka–Mymensingh N3 highway traffic with your 999 siren and reach the hospital bay in time.',
    description:
      'A cel-shaded top-down emergency driving rush set along Bangladesh’s iconic Dhaka–Mymensingh Highway (N3) from Banani through Tongi Bridge to Joydebpur. Trigger your 999 siren boost to part buses, CNGs, and rickshaws, weave through busy intersections, and deliver patients safely in English or Bengali.',
    genre: 'Driving',
    category: 'driving',
    accent: '#f2c94c',
    accentSoft: 'rgba(242, 201, 76, 0.16)',
    version: '1.0.0',
    languages: ['EN', 'বাংলা'],
    playTime: '5–10 min',
    playUrl: './games/dhaka-999/index.html',
    coverUrl: './assets/covers/dhaka-999.jpg',
    apkUrl: './downloads/Dhaka999-AmbulanceRush.apk',
    apkName: 'Dhaka999-AmbulanceRush.apk',
    apkSize: '0.17 MB',
    androidPkg: 'com.carambu.dhaka999',
    tags: ['Dhaka N3 Highway', 'EN / বাংলা', '999 Siren Boost', 'Top-Down'],
    highlights: [
      'Authentic Dhaka–Mymensingh N3 route: Banani, Kurmitola, Tongi Bridge & Joydebpur',
      'Full English and Bengali (বাংলা) live language switching',
      'Interactive 999 siren wave parts nearby traffic lanes dynamically',
      'Ultra-lightweight 178 KB offline signed Android APK',
    ],
    controls: [
      { key: '← → / A D', action: 'Steer ambulance across lanes' },
      { key: '↑ ↓ / W S', action: 'Accelerate / Brake' },
      { key: 'Space', action: 'Trigger 999 Siren Boost' },
      { key: 'H / P', action: 'Horn / Pause' },
    ],
    readProgress() {
      try {
        const raw = JSON.parse(localStorage.getItem('dhaka999_n3_save_v1') || '{}');
        const best = Number(raw.bestScore || raw.highScore || 0);
        return {
          bestScore: best,
          summary: best > 0 ? `Best ${best.toLocaleString()}` : 'EN / বাংলা Ready',
        };
      } catch {
        return { bestScore: 0, summary: 'EN / বাংলা Ready' };
      }
    },
  },
];
