# MHS Arcade · GamesPark — Unified 30-Game Hub Dashboard

A single, standalone HTML5/CSS3/Tailwind/JS Game Hub Dashboard unifying **30 playable web games** across Action, Platformer, Metroidvania, Puzzle, Endless & Flight, Arcade Math, and Driving — complete with a responsive Desktop/Tablet/Mobile interface, horizontally scrollable 30-title Featured Spotlight, embedded Fullscreen Play Theatre, live high-score telemetry, dark/light themes, favorites, search/filtering, and offline signed Android APK downloads.

## Included 30 Games & Android APKs

| # | Game | Category | Genre | Web Bundle | Signed Offline Android APK |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | **Super Mario: Prism Kingdom** | `platformer` | Platformer (8 Worlds + Boss) | `games/super-mario/` | `downloads/SuperMario-v1.0.0.apk` (2.57 MB) |
| 2 | **SpaceShootMath** | `arcade` | Orbital Arcade Math | `games/space-shoot-math/` | `downloads/SpaceShootMath-v1.0.0.apk` (2.67 MB) |
| 3 | **Dhaka 999: N3 Ambulance Rush** | `driving` | Top-Down Emergency Driving (EN / বাংলা) | `games/dhaka-999/` | `downloads/Dhaka999-AmbulanceRush.apk` (0.17 MB) |
| 4 | **Block Buster: Hex & Square** | `puzzle` | Geometric Block Puzzle (Square + Hex) | `games/block-buster/` | Instant Web Play |
| 5 | **Color Arrow Escape** | `puzzle` | Untangling Arrow Maze Puzzle | `games/color-arrow-escape/` | Instant Web Play |
| 6 | **Lost Crown: Sands of Time** | `metroidvania` | Persian Dual-Scimitar Metroidvania | `games/lost-crown/` | Instant Web Play |
| 7 | **Cannoli Fury 2** | `action` | 1940s Comic Gangster 360° Shooter | `games/cannoli-fury/` | Instant Web Play |
| 8 | **Neon Rage 4** | `action` | 2.5D Neon-Noir Belt-Scroller Brawler | `games/neon-rage/` | Instant Web Play |
| 9 | **Yomi Blade** | `action` | Kurosawa Monochrome Samurai Duel | `games/yomi-blade/` | Instant Web Play |
| 10 | **Shank Fury 2** | `action` | Comic-Noir Aerial Juggle Brawler | `games/shank-fury/` | Instant Web Play |
| 11 | **Little Orpheus: Core Quest** | `platformer` | Technicolor Cosmonaut Jungle Platformer | `games/little-orpheus/` | Instant Web Play |
| 12 | **Unruly Heroes: Jade Path** | `action` | Chinese Mythology Kung-Fu Platformer | `games/unruly-heroes/` | Instant Web Play |
| 13 | **Oddmar: Viking Forest** | `platformer` | Hand-Painted Nordic Mushroom Platformer | `games/oddmar-viking/` | Instant Web Play |
| 14 | **Huntdown: Neon Bounty** | `action` | 16-Bit Cyberpunk Cover Run-and-Gun | `games/huntdown-cyber/` | Instant Web Play |
| 15 | **Leo's Fortune: Gold Trail** | `platformer` | Inflate-Float Physics Slope Platformer | `games/leos-fortune/` | Instant Web Play |
| 16 | **Dead Cells: Crypt Run** | `metroidvania` | Torchlit Dungeon Roguelite Action | `games/dead-cells-crypt/` | Instant Web Play |
| 17 | **Teslagrad: Polarity Tower** | `puzzle` | Steampunk Electromagnetic Polarity Puzzle | `games/teslagrad-spark/` | Instant Web Play |
| 18 | **GRIS: Watercolor Bloom** | `platformer` | Watercolor Color-Restoration Platformer | `games/gris-bloom/` | Instant Web Play |
| 19 | **Never Alone: Spirit Fox** | `platformer` | Arctic Tundra & Spirit Fox Platformer | `games/never-alone/` | Instant Web Play |
| 20 | **Lost Words: Living Journal** | `puzzle` | Interactive Storybook Word Platformer | `games/lost-words/` | Instant Web Play |
| 21 | **Dead Rain 2: Storm Outbreak** | `action` | Rain-Lashed Zombie Combat Platformer | `games/dead-rain/` | Instant Web Play |
| 22 | **Ebenezer: Phantom London** | `metroidvania` | Victorian Gothic Ghost-Ally Metroidvania | `games/ebenezer-ghosts/` | Instant Web Play |
| 23 | **NyxQuest: Wings of Sun** | `platformer` | Greek Desert Flight & Telekinesis | `games/nyxquest-wings/` | Instant Web Play |
| 24 | **Little Nightmares: Lantern Run** | `puzzle` | Dynamic-Lantern Stealth Horror Platformer | `games/little-nightmares/` | Instant Web Play |
| 25 | **Ninja Arashi: Shadow Blade** | `action` | Silhouette Shinobi Dash-Slash Action | `games/ninja-arashi/` | Instant Web Play |
| 26 | **Alto's Adventure: Alpine Rush** | `endless` | Alpine Snowboarding Endless Runner | `games/altos-adventure/` | Instant Web Play |
| 27 | **Grimvalor: Dark Citadel** | `metroidvania` | Dark-Fantasy Souls-Like Hack-and-Slash | `games/grimvalor-souls/` | Instant Web Play |
| 28 | **Typoman: Living Letters** | `puzzle` | Ink-Silhouette Letter-Block Word Puzzle | `games/typoman-words/` | Instant Web Play |
| 29 | **HAAK: Hook of Ruins** | `metroidvania` | Neon-Cyber Energy Grapple Metroidvania | `games/haak-wasteland/` | Instant Web Play |
| 30 | **Grayland: Noir Wings** | `endless` | Silhouetted Noir Bird Flight Adventure | `games/grayland-flight/` | Instant Web Play |

## Dashboard Features

- **Featured Spotlight Hero** with a sleek horizontally scrollable 30-title snap switcher, prev/next buttons, touch-swipe navigation, live `1 / 30` indicator, a live cached progress strip (`Current Stage`, `Best Score`, `Plays`, `Cleared`), and one-click Play / Continue / Full Tab / APK actions.
- **Built-In Play Theatre** — launch any game inside an embedded stage (full-bleed `100dvh` on tablets and mobile phones) with a toggleable Controls drawer, Restart, Fullscreen, live `GAMESPARK_STATS_UPDATE` telemetry sync, and automatic audio/loop teardown on exit.
- **Durable Multi-Layer Caching & Save Vault (`💾 Saves`)** — mirrors Hub preferences (`theme`, `favorites`, `recents`) and all 30 games' save slots across `localStorage`, **IndexedDB (`gamespark_cache_v1` / `saves`)**, and optional native **Android APK WebView bridges** (`window.GamesParkStorage` / `window.AndroidStorage`). Automatically hydrates cleared or stale browser storage on load/resume, shows cached current stage & `▶ Continue` buttons across Hero, Cards, and Details, and includes one-click **Export Backup (`.json`)** and non-destructive **Import Backup (`.json`)**.
- **Offline-First Service Worker (`sw.js`)** — caches static Hub and same-origin game assets with Cache-First / Stale-While-Revalidate strategies on `https:` and `localhost` (safely skipped on `file://` and restricted WebViews) without interfering with `localStorage` or IndexedDB saves.
- **Live Telemetry Strip & Multi-Tab Sync** — aggregates playable count (30 titles), ready APKs, combined high scores, and favorites; updates instantaneously across Play Theatre (`postMessage`), Full Tabs (`storage` events), and WebView resumes (`focus` / `visibilitychange`).
- **Search, Filter & Sort** — press `/` to search by title, genre, or tag; filter across `All Games`, `Action`, `Platformer`, `Metroidvania`, `Puzzle`, `Endless & Flight`, `Arcade Math`, `Driving`, `Favorites ♥`, and `Recently Played` with live badge counts and horizontal touch scrolling on mobile/tablet; sort by Featured, Title (A–Z), or Your Best Score.
- **Desktop, Tablet & Mobile Responsive** — fluid 3 / 2 / 1-column grids, landscape phone layout tuning, and touch-friendly `>=44px` controls throughout.
- **Dark & Light Themes** — persisted durably across Browser + IndexedDB + APK Bridge.
- **Offline Android APK Center** — direct download buttons for all 3 v2-signed offline APKs (Android 7.0+ / API 24–35).

## Quick Start

### Option 1 — XAMPP (Apache)
Start Apache in XAMPP and open:
```text
http://localhost/REA/GamesPark/
```

### Option 2 — Local Static Server (Node or Python)
```bash
# Using Node
npx serve .

# Or using Python 3
python -m http.server 8080
```
Then visit `http://localhost:8080/`.

### Option 3 — Deploy Anywhere
Upload the entire `GamesPark/` folder to GitHub Pages, Netlify, Cloudflare Pages, or any static host — zero build step required, and every game includes complete self-contained offline fallback styles.

## Syncing Updates from Original Android Source Projects

After updating any of the 3 Android-backed originals (`../SuperMario`, `../SpaceShootMath`, or `../CarAmbu`), run:

```bash
node scripts/sync-games.mjs
```

Use `--dry-run` to preview what would be synced without modifying files:

```bash
node scripts/sync-games.mjs --dry-run
```

## Architecture & Adding More Games

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the folder layout, shared `localStorage` telemetry design across all 30 games, and how to add new games to `js/catalog.js`.
