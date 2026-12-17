# Changelog

All notable changes to **MHS Arcade · GamesPark** are documented in this file.

## [2.0.0] - 2026-12-17

### Added — 27 New HTML5 / Tailwind / Canvas Games (30 Total Playable Titles)
- **Puzzle Pack (2 games):**
  - **Block Buster: Hex & Square** (`games/block-buster/`) — 10×10 Square & 61-cell 3-axis Honeycomb Hexagon modes, per-piece `90°`/`60°` rotate buttons, 2-stage frosted Ice Blocks, radial Blast Bombs, 6 procedural block skins, and exact mid-board reload resume.
  - **Color Arrow Escape** (`games/color-arrow-escape/`) — 100% DAG-verified solvable colored arrow maze untangler scaling from Warmup up to dense `24×28` Viral Master labyrinths, arc-length path-following slither exit animations, heart lives, zoom/pan slider, smart Hint spotlight, Light/Dark themes, and mid-board reload resume.
- **PC Action & Brawler Pack (5 games):**
  - **Lost Crown: Sands of Time** (`games/lost-crown/`) — Persian temple dual-scimitar platformer with air-dash, wall-kick, Athra parry, and boss battle.
  - **Cannoli Fury 2** (`games/cannoli-fury/`) — 1940s comic-inked gangster run-and-gun with 360° aiming, Tommy Gun / Shotgun / Grenades, and explosive barrels.
  - **Neon Rage 4** (`games/neon-rage/`) — Cel-shaded neon-noir 2.5D belt-scroller with 4-hit combos, jump-kicks, and Electric Guitar Lightning AoE.
  - **Yomi Blade** (`games/yomi-blade/`) — High-contrast Kurosawa monochrome samurai duels in rain/fog with directional parry stagger and finishers.
  - **Shank Fury 2** (`games/shank-fury/`) — Graphic-novel industrial brawler with dual knives, machete launchers, aerial `JUGGLE` chains, and `!` Counter takedowns.
- **High-Graphics 2D Adventure, Roguelite, Gothic & Indie Pack (20 games):**
  - **Little Orpheus: Core Quest** (`games/little-orpheus/`), **Unruly Heroes: Jade Path** (`games/unruly-heroes/`), **Oddmar: Viking Forest** (`games/oddmar-viking/`), **Huntdown: Neon Bounty** (`games/huntdown-cyber/`), **Leo's Fortune: Gold Trail** (`games/leos-fortune/`)
  - **Dead Cells: Crypt Run** (`games/dead-cells-crypt/`), **Teslagrad: Polarity Tower** (`games/teslagrad-spark/`), **GRIS: Watercolor Bloom** (`games/gris-bloom/`), **Never Alone: Spirit Fox** (`games/never-alone/`), **Lost Words: Living Journal** (`games/lost-words/`)
  - **Dead Rain 2: Storm Outbreak** (`games/dead-rain/`), **Ebenezer: Phantom London** (`games/ebenezer-ghosts/`), **NyxQuest: Wings of Sun** (`games/nyxquest-wings/`), **Little Nightmares: Lantern Run** (`games/little-nightmares/`), **Ninja Arashi: Shadow Blade** (`games/ninja-arashi/`)
  - **Alto's Adventure: Alpine Rush** (`games/altos-adventure/`), **Grimvalor: Dark Citadel** (`games/grimvalor-souls/`), **Typoman: Living Letters** (`games/typoman-words/`), **HAAK: Hook of Ruins** (`games/haak-wasteland/`), **Grayland: Noir Wings** (`games/grayland-flight/`)
- **Live Gameplay Covers:** Captured 27 crisp `960×540` live gameplay cover JPEGs under `assets/covers/` (30 covers total).

### Added — Durable Browser & Android APK Persistence + Save Vault
- **4-Layer Caching Across All 30 Games:** Every standalone game now includes a zero-leak `storage.js` module combining synchronous `localStorage`, durable **IndexedDB (`gamespark_cache_v1`)** automatic mirror & wipe recovery, optional native Android APK WebView bridges (`window.GamesParkStorage` / `window.AndroidStorage`), and live `GAMESPARK_STATS_UPDATE` Hub iframe sync.
- **Lifecycle Flushes & Stage/Board Resume:** Automatic saves on stage transitions, throttled mid-run scores, Pause, `visibilitychange`, `pagehide`, and `beforeunload`. Returning players see cached Best Score, Current Stage/World/Wave/Zone/Level, Cleared count, and Plays on every title screen with one-click **Continue** at their current stage (or exact live board for Block Buster & Color Arrow Escape).
- **30-Game Hub Dashboard Upgrade:** Added 10 live-counted category filter pills, swipeable `1 / 30` hero spotlight switcher, cached stage & `▶ Continue` badges across Hero/Cards/Details, topbar **`💾 Saves` Save Vault & Backup** modal (Export/Import `.json`), multi-tab/iframe live sync, and offline-first Service Worker (`sw.js`).

### Fixed
- **Super Mario: Prism Kingdom (`v1.1.0`):** Retuned 60Hz jump physics (`4.62` tiles standing / `5.35` tiles running / `6.51` tiles bounce pad with `bounceAir` protection) plus Nintendo-style 8px upward head corner-correction and 6px airborne ledge-lip step-up so Mario cleanly rides on top of all row-9, row-5, row-8, warp-pipe, Secret Vault, and World 8 boss upper blocks.
- **Dhaka 999 (`v1.1.0`):** Fixed Hub high-score rollup reader, fixed menu `Enter` key stage selection mismatch, and added an inline SVG favicon to eliminate `/favicon.ico` 404 console errors.
- **SpaceShootMath (`v1.1.0`):** Added wave-resume (`startWave`), saved difficulty/mode/op restoration, and rich JSON stats alongside backwards-compatible `spaceshootmath_best_v1`.

## [1.0.0] - 2026-12-17

### Added
- Initial **MHS Arcade · GamesPark** unified Game Hub Dashboard with **Super Mario: Prism Kingdom**, **SpaceShootMath**, and **Dhaka 999: N3 Ambulance Rush**, Play Theatre, dark/light themes, favorites, search/sort, and 3 v2-signed offline Android APKs.
