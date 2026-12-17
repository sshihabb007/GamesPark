# MHS Arcade · GamesPark — Architecture & Extension Guide

## Overview

**MHS Arcade (GamesPark)** is a 100% static, zero-build, offline-ready unified Game Hub Dashboard built with vanilla HTML5, CSS3, and ES Modules. It consolidates **30 complete playable web games** (plus 3 v2-signed offline Android APKs) into a single deployable directory (`d:\xampp\htdocs\REA\GamesPark`) that runs identically on XAMPP, local Node/Python static servers, or GitHub Pages across Desktop Tabs, Tablets, and Mobile devices.

## Directory Layout

```text
GamesPark/
├── index.html                  # Semantic 30-game dashboard shell, Play Theatre, Details & Save Vault modal
├── manifest.webmanifest        # PWA metadata & icon registration (30 games + offline caching)
├── sw.js                       # Offline-first static asset Service Worker (Cache-First / SWR)
├── css/
│   └── style.css               # Dark & Light theme tokens, responsive 3/2/1-col grids, progress pills, Save Vault
├── js/
│   ├── catalog.js              # Single source of truth for all 30 games, saveKey metadata & rich progress readers
│   ├── save-vault.js           # Dual-layer Browser + IndexedDB + Android APK bridge cache, hydration & JSON backup
│   └── app.js                  # Search, 10-pill filter, sort, spotlight, live multi-tab/iframe sync, Vault & Theatre
├── assets/
│   ├── hub-icon.svg            # Vector hub emblem
│   ├── hub-icon.png            # 512x512 app & favicon emblem
│   └── covers/                 # Real 960x540 live gameplay JPEG captures for all 30 titles (<slug>.jpg)
├── games/                      # 30 standalone, self-contained HTML5 game bundles (zero ../ path leaks)
│   ├── super-mario/            # 1.  Super Mario: Prism Kingdom
│   ├── space-shoot-math/       # 2.  SpaceShootMath
│   ├── dhaka-999/              # 3.  Dhaka 999: N3 Ambulance Rush
│   ├── block-buster/           # 4.  Block Buster: Hex & Square
│   ├── color-arrow-escape/     # 5.  Color Arrow Escape
│   ├── lost-crown/             # 6.  Lost Crown: Sands of Time
│   ├── cannoli-fury/           # 7.  Cannoli Fury 2
│   ├── neon-rage/              # 8.  Neon Rage 4
│   ├── yomi-blade/             # 9.  Yomi Blade
│   ├── shank-fury/             # 10. Shank Fury 2
│   ├── little-orpheus/         # 11. Little Orpheus: Core Quest
│   ├── unruly-heroes/          # 12. Unruly Heroes: Jade Path
│   ├── oddmar-viking/          # 13. Oddmar: Viking Forest
│   ├── huntdown-cyber/         # 14. Huntdown: Neon Bounty
│   ├── leos-fortune/           # 15. Leo's Fortune: Gold Trail
│   ├── dead-cells-crypt/       # 16. Dead Cells: Crypt Run
│   ├── teslagrad-spark/        # 17. Teslagrad: Polarity Tower
│   ├── gris-bloom/             # 18. GRIS: Watercolor Bloom
│   ├── never-alone/            # 19. Never Alone: Spirit Fox
│   ├── lost-words/             # 20. Lost Words: Living Journal
│   ├── dead-rain/              # 21. Dead Rain 2: Storm Outbreak
│   ├── ebenezer-ghosts/        # 22. Ebenezer: Phantom London
│   ├── nyxquest-wings/         # 23. NyxQuest: Wings of Sun
│   ├── little-nightmares/      # 24. Little Nightmares: Lantern Run
│   ├── ninja-arashi/           # 25. Ninja Arashi: Shadow Blade
│   ├── altos-adventure/        # 26. Alto's Adventure: Alpine Rush
│   ├── grimvalor-souls/        # 27. Grimvalor: Dark Citadel
│   ├── typoman-words/          # 28. Typoman: Living Letters
│   ├── haak-wasteland/         # 29. HAAK: Hook of Ruins
│   └── grayland-flight/        # 30. Grayland: Noir Wings
├── downloads/                  # Signed offline Android APKs (API 24–35)
│   ├── SuperMario-v1.0.0.apk
│   ├── SpaceShootMath-v1.0.0.apk
│   └── Dhaka999-AmbulanceRush.apk
├── scripts/
│   └── sync-games.mjs          # One-command re-sync from sibling Android source projects
└── docs/
    └── ARCHITECTURE.md
```

## Key Architectural Choices

### 1. Dual-Layer Browser + IndexedDB + APK Bridge Caching (`js/save-vault.js`)
Every Hub preference (`mhs_arcade_theme_v1`, `mhs_arcade_favs_v1`, `mhs_arcade_recent_v1`) and all 30 game save keys are mirrored across three layers by `js/save-vault.js`:
1. **Browser `localStorage`** — fast synchronous reads for instant initial paint and same-origin game access.
2. **IndexedDB (`gamespark_cache_v1`, object store `saves`)** — durable backup storage resilient against routine browser cache cleanup.
3. **Optional Native Android APK Bridge (`window.GamesParkStorage` / `window.AndroidStorage`)** — when running inside an Android APK WebView shell, reads and mirrors saves directly to native Android storage.

**Hydration, Live Sync & Save Vault Backup/Restore:**
- On Hub boot, tab `focus`, and `visibilitychange` (e.g. returning from a Full Tab or resuming an Android APK WebView), `hydrateAllFromCache()` reconciles `localStorage`, IndexedDB, and any APK bridge using non-destructive merging (preserving high-water scores, unlocked stages/skins/levels, and latest `currentStage`/`stageLabel`), then live re-renders the Hero Spotlight, telemetry strip, cards, Details modal, and Save Vault.
- Inside Play Theatre, `app.js` listens for same-origin `window.message` events with `{ type: 'GAMESPARK_STATS_UPDATE', ... }` plus cross-tab `window.storage` events to mirror progress immediately and refresh the dashboard live.
- The topbar **`💾 Saves`** button opens the **Save Vault Modal**, displaying overall cached stats (`Games Played / 30`, `Total Plays`, `Combined High Score`, active Cache Layers), a per-game list of cached stage/score entries, and one-click **Export Backup (`MHS-Arcade-Saves-YYYY-MM-DD.json`)** and validated, non-destructive **Import Backup (`.json`)** that merges safely into both `localStorage` and IndexedDB.

### 2. Same-Origin Rich Progress Telemetry (All 30 Games)
Every catalog entry in `js/catalog.js` declares its exact `saveKey` (and optional `legacySaveKey`) as the single source of truth, and its `readProgress()` method returns a unified object:
`{ bestScore, currentStage, stageLabel, plays, cleared, clearedText, summary, hasProgress, inProgress, lastPlayed }`.

**Core 5 Originals:**
- **Super Mario: Prism Kingdom** → `supermario_prism_save_v1` (`bestScore`, `cleared[]`, `currentStage` → `World 1-1`..`World 6-1`)
- **SpaceShootMath** → `gamespark_space_shoot_math_save_v1` with fallback to legacy `spaceshootmath_best_v1` (`bestScore`, `wave`/`currentStage` → `Wave N`)
- **Dhaka 999: N3 Ambulance Rush** → `dhaka999_n3_save_v1` (`bestScores{}`, `stars{}`, `endlessBest` → `Zone N · <Name>`)
- **Block Buster: Hex & Square** → `blockbuster_hexsq_save_v1` (`bestScore`, `bestSquare`, `bestHex`, `level`, `gamesPlayed` → `Hex/Square · Lv.N`)
- **Color Arrow Escape** → `colorarrow_escape_save_v1` (`bestScore`, `clearedLevels[]`, `maxLevel` → `Level N`)

**25 GamesPark Expansion Titles (`{ bestScore, stage, currentStage, stageLabel, plays, cleared }`):**
- `lost-crown` → `gamespark_lost_crown_save_v1`
- `cannoli-fury` → `gamespark_cannoli_fury_save_v1`
- `neon-rage` → `gamespark_neon_rage_save_v1`
- `yomi-blade` → `gamespark_yomi_blade_save_v1`
- `shank-fury` → `gamespark_shank_fury_save_v1`
- `little-orpheus` → `gamespark_little_orpheus_save_v1`
- `unruly-heroes` → `gamespark_unruly_heroes_save_v1`
- `oddmar-viking` → `gamespark_oddmar_viking_save_v1`
- `huntdown-cyber` → `gamespark_huntdown_cyber_save_v1`
- `leos-fortune` → `gamespark_leos_fortune_save_v1`
- `dead-cells-crypt` → `gamespark_dead_cells_crypt_save_v1`
- `teslagrad-spark` → `gamespark_teslagrad_spark_save_v1`
- `gris-bloom` → `gamespark_gris_bloom_save_v1`
- `never-alone` → `gamespark_never_alone_save_v1`
- `lost-words` → `gamespark_lost_words_save_v1`
- `dead-rain` → `gamespark_dead_rain_save_v1`
- `ebenezer-ghosts` → `gamespark_ebenezer_ghosts_save_v1`
- `nyxquest-wings` → `gamespark_nyxquest_wings_save_v1`
- `little-nightmares` → `gamespark_little_nightmares_save_v1`
- `ninja-arashi` → `gamespark_ninja_arashi_save_v1`
- `altos-adventure` → `gamespark_altos_adventure_save_v1`
- `grimvalor-souls` → `gamespark_grimvalor_souls_save_v1`
- `typoman-words` → `gamespark_typoman_words_save_v1`
- `haak-wasteland` → `gamespark_haak_wasteland_save_v1`
- `grayland-flight` → `gamespark_grayland_flight_save_v1`

Closing the Play Theatre (`closeTheatre()`) mirrors the played game's save slot to IndexedDB / APK Bridge and calls `refreshDashboard()`, immediately updating card `▶ Continue` badges, Hero `#hero-progress`, Details `#details-progress`, Save Vault stats, and the Combined High Score telemetry tile.

### 3. Offline-First Service Worker (`sw.js`)
`js/app.js` registers `./sw.js` **only** when `'serviceWorker' in navigator` and the page runs over `https:`, `localhost`, or `127.0.0.1` — ensuring `file://` launches and restricted WebViews never throw registration errors. `sw.js` caches same-origin media via Cache-First and Hub/game code assets via Stale-While-Revalidate, skips `.apk` binaries, and never interferes with `localStorage` or IndexedDB.

### 4. Responsive 30-Title UX (Desktop, Tablet & Mobile)
- **Horizontally Scrollable Hero Spotlight Switcher:** All 30 featured thumbnails live inside a single-row CSS scroll-snap strip with prev/next step controls and horizontal touch-swipe gestures on `.hero-media`, preventing vertical hero bloat as the catalog grows.
- **10-Category Filter Bar:** Category pills (`All Games`, `Action`, `Platformer`, `Metroidvania`, `Puzzle`, `Endless & Flight`, `Arcade Math`, `Driving`, `Favorites ♥`, `Recently Played`) show live count badges and transition into a touch-scrollable horizontal pill rail on tablets and mobile phones with zero horizontal page overflow.
- **Full-Bleed Mobile & Tablet Play Theatre:** Below `1024px`, `#theatre-shell` expands to `100vw × 100dvh` with safe-area insets and a compact single-row action bar so embedded canvases use nearly the full screen in both portrait and landscape orientations.

### 5. Built-In Fullscreen Play Theatre & Game Contract
Launching any title loads `./games/<id>/index.html` inside `#theatre-iframe` (`allow="fullscreen; autoplay; gamepad"`) with:
- Automatic `iframe.contentWindow.focus()` on load so keyboard controls work immediately without an extra click.
- Slide-over Controls drawer populated from `catalog.js`.
- One-click **Restart**, **Fullscreen**, **Tab ↗**, and **APK ⬇** controls.
- Clean teardown (`iframe.src = 'about:blank'`) on exit so game audio and `requestAnimationFrame` loops halt immediately with zero background CPU usage.

Every expansion game under `games/<slug>/` is completely standalone (zero `../` path leaks), renders on a responsive `100dvh` HiDPI `<canvas>` with multi-touch virtual controls, includes `data-ga-*` hooks, and exposes `window.__GA__ = { version: 1, getState(), start(), reset() }` for deterministic testing and automated live cover capture.

## Adding Another Game (3 Steps)

1. Place the standalone web build under `games/<new-id>/index.html` (and optional signed APK under `downloads/<NewGame>.apk`).
2. Capture a 960×540 16:9 live gameplay cover under `assets/covers/<new-id>.jpg`.
3. Append one metadata object to `GAME_CATALOG` in `js/catalog.js` with its `saveKey` and `makeSaveReader('gamespark_<slug>_save_v1', ..., stageUnit, totalStages)`. The hero switcher, Save Vault mirror/backup allowlist, telemetry strip, category pill counts, game card grid, Details modal, Play Theatre, and APK list update automatically.
