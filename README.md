# MHS Arcade — Unified Game Hub Dashboard

A single, standalone HTML5/CSS3/JS Game Hub Dashboard unifying **Super Mario: Prism Kingdom**, **SpaceShootMath**, and **Dhaka 999: N3 Ambulance Rush** — complete with an embedded Fullscreen Play Theatre, live high-score telemetry, dark/light themes, favorites, search/filtering, and offline signed Android APK downloads.

## Included Games & Android APKs

| Game | Genre | Languages | Web Bundle | Signed Offline Android APK |
| :--- | :--- | :--- | :--- | :--- |
| **Super Mario: Prism Kingdom** | Platformer (8 Worlds + Boss) | EN | `games/super-mario/` | `downloads/SuperMario-v1.0.0.apk` (2.57 MB) |
| **SpaceShootMath** | Orbital Arcade Math | EN | `games/space-shoot-math/` | `downloads/SpaceShootMath-v1.0.0.apk` (2.67 MB) |
| **Dhaka 999: N3 Ambulance Rush** | Top-Down Emergency Driving | EN / বাংলা | `games/dhaka-999/` | `downloads/Dhaka999-AmbulanceRush.apk` (0.17 MB) |

## Dashboard Features

- **Featured Spotlight Hero** with instant 3-game switcher and one-click Play / Full Tab / APK actions.
- **Built-In Play Theatre** — launch any game inside an embedded fullscreen stage with a toggleable Controls drawer, Restart, Fullscreen, and automatic audio/loop teardown on exit.
- **Live Telemetry Strip** — aggregates playable count, ready APKs, combined high scores (read live from shared-origin `localStorage`), and favorites.
- **Search, Filter & Sort** — press `/` to search by title, genre, or tag; filter by category, Favorites, or Recently Played; sort by Featured, Title (A–Z), or Your Best Score.
- **Dark & Light Themes** — persisted locally in `localStorage`.
- **Offline Android APK Center** — direct download buttons for all 3 v2-signed offline APKs (Android 7.0+ / API 24–35).

## Quick Start

### Option 1 — XAMPP (Apache)
Start Apache in XAMPP and open:
```text
http://localhost/REA/Games/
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
Upload the entire `Games/` folder to GitHub Pages, Netlify, Cloudflare Pages, or any static host — there is no build step and zero external CDN dependencies.

## Syncing Updates from Source Game Projects

After updating any game in the sibling repositories (`../SuperMario`, `../SpaceShootMath`, or `../CarAmbu`), run:

```bash
node scripts/sync-games.mjs
```

Use `--dry-run` to preview what would be synced without modifying files:

```bash
node scripts/sync-games.mjs --dry-run
```

> **Note on Original Source Folders:** The original `CarAmbu`, `SuperMario`, and `SpaceShootMath` folders are intentionally kept outside `Games/` because they maintain separate Git repositories, Android Gradle projects, and private release signing keystores (`*.jks`). `Games/` is 100% self-contained and safe to publish or deploy independently.

## Architecture & Adding More Games

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the folder layout, shared `localStorage` telemetry design, and how to add new games to `js/catalog.js`.
