# MHS Arcade — Architecture & Extension Guide

## Overview

**MHS Arcade** is a 100% static, zero-build, offline-ready unified Game Hub Dashboard built with vanilla HTML5, CSS3, and ES Modules. It consolidates three complete playable web games and their v2-signed Android APKs into a single deployable directory (`d:\xampp\htdocs\REA\Games`) that runs identically on XAMPP, local Node/Python static servers, or GitHub Pages.

## Directory Layout

```text
Games/
├── index.html                  # Semantic dashboard shell, Play Theatre & Details modal
├── manifest.webmanifest        # PWA metadata & icon registration
├── css/
│   └── style.css               # Dark & Light theme tokens, responsive 3/2/1-col grids, modals
├── js/
│   ├── catalog.js              # Single source of truth for all games + live localStorage readers
│   └── app.js                  # Search, filter, sort, spotlight, favorites, recents & Theatre controller
├── assets/
│   ├── hub-icon.svg            # Vector hub emblem
│   ├── hub-icon.png            # 512x512 app & favicon emblem
│   └── covers/                 # Real 960x540 gameplay captures for each title
│       ├── super-mario.jpg
│       ├── space-shoot-math.jpg
│       └── dhaka-999.jpg
├── games/                      # Standalone, self-contained HTML5 game bundles (zero ../ leaks)
│   ├── super-mario/            # Super Mario: Prism Kingdom (12 files)
│   ├── space-shoot-math/       # SpaceShootMath (12 files)
│   └── dhaka-999/              # Dhaka 999: N3 Ambulance Rush (16 files)
├── downloads/                  # Signed offline Android APKs (API 24–35)
│   ├── SuperMario-v1.0.0.apk
│   ├── SpaceShootMath-v1.0.0.apk
│   └── Dhaka999-AmbulanceRush.apk
├── scripts/
│   └── sync-games.mjs          # One-command re-sync from sibling source projects
└── docs/
    └── ARCHITECTURE.md
```

## Key Architectural Choices

### 1. Same-Origin Live Progress Telemetry
Because every bundled game runs under `./games/<id>/index.html` on the exact same origin as `index.html`, each game's existing `localStorage` save slot is readable directly by `js/catalog.js` without modifying a single line of game code:
- **Super Mario: Prism Kingdom** → `supermario_prism_save_v1` (`bestScore`, `cleared[]`)
- **SpaceShootMath** → `spaceshootmath_best_v1` (integer high score)
- **Dhaka 999: N3 Ambulance Rush** → `dhaka999_n3_save_v1` (`bestScore` / `highScore`)

Closing the Play Theatre (`closeTheatre()`) automatically calls `updateMetrics()` and `renderGrid()`, immediately updating card status badges and the Combined High Score telemetry tile.

### 2. Built-In Fullscreen Play Theatre
Launching any title loads `./games/<id>/index.html` inside `#theatre-iframe` (`allow="fullscreen; autoplay; gamepad"`) with:
- Automatic `iframe.contentWindow.focus()` on load so keyboard controls work immediately without an extra click.
- Slide-over Controls drawer populated from `catalog.js`.
- One-click **Restart**, **Fullscreen**, **New Tab ↗**, and **APK ⬇** controls.
- Clean teardown (`iframe.src = 'about:blank'`) on exit so game audio and `requestAnimationFrame` loops halt immediately with zero background CPU usage.

### 3. Clean Separation from Android Source Repos
The original sibling repositories (`../CarAmbu`, `../SuperMario`, `../SpaceShootMath`) retain their own `.git` histories, Gradle wrappers, and private Android release signing keystores (`*.jks`). `Games/` holds only the clean distributable web builds and signed APKs, kept in sync whenever needed via `node scripts/sync-games.mjs`.

## Adding a 4th Game (3 Steps)

1. Place the standalone web build under `games/<new-id>/index.html` (and optional signed APK under `downloads/<NewGame>.apk`).
2. Add a 16:9 cover image under `assets/covers/<new-id>.jpg`.
3. Append one metadata object to `GAME_CATALOG` in `js/catalog.js` (and add a filter pill in `index.html` if introducing a new category). The hero switcher, metrics strip, game card grid, Details modal, Play Theatre, and APK download list update automatically.
