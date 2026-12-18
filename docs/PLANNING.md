# MHS Arcade · GamesPark — Engineering Roadmap, QA Matrix & Maintenance Runbook

> **Related Docs:** [Documentation Index](./README.md) · [System Architecture](./ARCHITECTURE.md) · [Design System & Mobile UX](./DESIGN.md) · [30-Game Behavior Spec](./GAME_BEHAVIOR.md)

## 1. Release History & Milestones

| Version | Date / Cycle | Milestone Summary | Key Shipped Deliverables |
| :--- | :--- | :--- | :--- |
| **`v1.0.0`** | 2026-12-17 | **Initial 3-Game Hub & Android APK Suite** | Unified Hub Dashboard (`index.html`, `css/style.css`, `js/app.js`, `js/catalog.js`), Play Theatre iframe shell, Dark/Light themes, favorites/search/sort, **3 flagship originals** (`super-mario`, `space-shoot-math`, `dhaka-999`), and **3 v2-signed offline Android APKs** (API 24–35). |
| **`v2.0.0`** | 2026-12-17 | **30-Game Expansion & 4-Layer Save Vault** | Added **27 new HTML5 Canvas games** across Puzzle (`block-buster`, `color-arrow-escape`, `teslagrad-spark`, `lost-words`, `little-nightmares`, `typoman-words`), Action (8 titles), Adventure/Platformer (6 titles), Metroidvania (5 titles), and Endless & Flight (2 titles). Captured 30 real `960×540` live gameplay covers. Shipped **4-layer persistence** (`localStorage` + IndexedDB `gamespark_cache_v1` + Android Bridge + live `GAMESPARK_STATS_UPDATE` sync), `💾 Saves` Export/Import modal, `v1.1.0` physics/resume fixes on Core 3, and GitHub Actions tag release pipeline (`.github/workflows/release.yml`). |
| **`v3.0.0`** | 2026-12-18 *(Current Cycle)* | **`v5 shihabCV` Theme, 31 Standalone PWAs & Full 30-Game Mobile Touch Overhaul** | Restyled Hub to `v5 shihabCV` Dark (`#070B14`) & Warm Editorial Light (`#F2EFE9`) tokens; built **31 standalone installable PWAs** (1 Hub + 30 per-game manifests & scoped SWs, 93 raster PNG icons, reusable `js/pwa-install.js` runtime, `scripts/verify-pwa.mjs`); upgraded all 30 games for iPhone & Android Safari/Chrome (`viewport-fit=cover`, `100dvh`, `safe-area-inset-*`, `≥48px` multi-touch Pointer Capture controls, standalone `← Hub` vs Play Theatre auto-hide); published comprehensive 5-doc engineering suite under `docs/`. |

*(Full chronological change entries live in [../CHANGELOG.md](../CHANGELOG.md).)*

---

## 2. Engineering Roadmap

```mermaid
flowchart LR
  V1["v1.0.0\n3 Originals + APKs"] --> V2["v2.0.0\n30 Games + 4-Layer Save Vault"]
  V2 --> V3["v3.0.0 (Current)\nv5 Theme + 31 PWAs + Mobile Touch"]
  V3 --> V31["v3.1 (Next)\nGamepad API + Playwright CI"]
  V31 --> V4["v4.0 (Future)\nGame #31+ Expansion + Cloud Sync"]
```

### Near-Term (`v3.1.x`)
- **Automated Playwright Mobile & PWA CI Gate:** Add a headless GitHub Actions job executing the 30-game iPhone/Android viewport audit (`0` console errors, `0px` horizontal overflow, touch control visibility) alongside `scripts/verify-pwa.mjs` on pull requests.
- **Unified Hardware Gamepad API Mapping:** Extend standard Xbox/PlayStation/Bluetooth controller polling (currently built into `super-mario` and `neon-rage`) across all 24 virtual-gamepad Action, Platformer, and Metroidvania titles.
- **Per-Game SW Cache Bump Automation:** Extend `scripts/verify-pwa.mjs` to validate all 30 per-game manifests, 90 per-game PNG icons, and all per-game `sw.js` precache arrays in a single CLI command.

### Mid-Term (`v3.2.x` – `v4.0`)
- **Cross-Device QR / Encrypted Link Save Transfer:** Supplement JSON file backup in `#saves-modal` with a compact compressed payload/QR transfer mode for moving progress between Desktop and Mobile PWAs without a backend server.
- **Catalog Expansion (`Game #31+`):** Support onboarding new genres (e.g., Strategy, Rhythm, Tower Defense) using the standardized 5-step onboarding runbook below.
- **Trusted Web Activity (TWA) / Expanded Android APKs:** Package high-demand puzzle and action hits (`block-buster`, `color-arrow-escape`, `lost-crown`, `altos-adventure`) as optional signed Android APKs alongside their standalone PWAs.

---

## 3. Mobile & PWA QA Verification Matrix

Every release candidate MUST pass all checks across the following device and capability matrix before tagging.

### 3.1 Device & Orientation Test Matrix

| Target Profile | Viewport | Emulated Environment | Required Verification Checks |
| :--- | :--- | :--- | :--- |
| **iPhone Portrait** | `390×844` | `hasTouch: true`, `isMobile: true`, iOS Safari UA | Zero horizontal overflow (`scrollWidth <= innerWidth`) on Hub, Title, Active Gameplay, Pause, Victory/Game Over; `100dvh` fills screen; notch/home-bar safe-area clearance; touch controls visible & `≥48px` (HUD `≥44px`); multi-touch move+jump/action with zero stuck keys; `← Hub` visible standalone, hidden in Play Theatre; PWA Install modal defaults to `iOS Safari` tab. |
| **iPhone Landscape** | `844×390` | `hasTouch: true`, `isMobile: true`, iOS Safari UA | Zero horizontal overflow; Title/Pause/Stage-Select modals scroll cleanly with zero button clipping; compact top HUD does not overlap canvas action; bottom thumb pads remain inside viewport & safe-area bounds without obscuring center playfield. |
| **Android Portrait** | `412×915` | `hasTouch: true`, `isMobile: true`, Android Chrome UA | Zero horizontal overflow; all touch controls responsive via Pointer Events (`pointerdown` → `pointerup` / `pointercancel`); `navigator.vibrate` calls safe; PWA Install modal defaults to `Android` tab; `?install=1` floating pill never clips viewport (`width: calc(100vw - 20px)`). |
| **Tablet** | `768×1024` / `1024×768` | Touch-capable | Hub renders 2-column grid, horizontal scroll-snap filter pills, and full-bleed `100vw × 100dvh` Play Theatre; game touch pads stay cleanly anchored in corners. |
| **Desktop Dark & Light** | `1440×900` | Mouse + Keyboard | Hub 3-column grid; Dark (`#070B14`) & Warm Light (`#F2EFE9`) theme parity (`<meta name="theme-color">` switches); `/` search & `Esc` modal cascade; keyboard focus hands off to `#theatre-iframe` on open; `about:blank` teardown halts audio & rAF on close. |

### 3.2 Static, Persistence & Offline PWA Gates

| Audit Gate | Verification Method | Pass Criteria |
| :--- | :--- | :--- |
| **JS Syntax Integrity** | `node --check` on every `.js` and `.mjs` file (Hub + all 30 games + scripts) | `0` syntax errors across 100% of JS files |
| **31-PWA Manifest & Icon Integrity** | `node scripts/verify-pwa.mjs` + per-game manifest & 90-icon audit | `31/31` valid JSON manifests; `93/93` valid PNG dimensions (`192×192`, `512×512`, opaque `512×512` maskable); `0` broken precache URLs |
| **Offline Hub & Game Reload** | Activate SW → toggle offline network → reload `/` and `games/<slug>/index.html?install=1` | Hub (`gamespark-hub-static-v3.0.0`, 43 assets) and all 30 game SWs (`gamespark-pwa-<slug>-v2`) boot cleanly offline with zero HTTP `>= 400` errors |
| **4-Layer Save Vault Integrity** | Play game → verify `localStorage` + IndexedDB `gamespark_cache_v1` → wipe `localStorage` → reload Hub → verify auto-hydration + Export/Import `.json` merge | Higher scores, unlocked stages/skins, and Hub prefs survive wipe and merge non-destructively |
| **Documentation Audit** | Verify all 5 files under `docs/` (`README.md`, `ARCHITECTURE.md`, `DESIGN.md`, `GAME_BEHAVIOR.md`, `PLANNING.md`) | All 30 slugs & titles accurately documented; control specs match shipped code; zero broken internal markdown links |

---

## 4. Maintenance Workflows & CLI Scripts

### 4.1 Local Development Server
GamesPark requires zero build tooling, but Service Workers and ES Modules require an HTTP(S) origin (`localhost` or `127.0.0.1`):
```bash
# Option A: Node.js
npx serve .

# Option B: Python 3
python -m http.server 8080

# Option C: XAMPP
# Serve from d:\xampp\htdocs\REA\GamesPark via Apache
```

### 4.2 Hub PWA Static Verification (`scripts/verify-pwa.mjs`)
Validates `sw.js` and `js/pwa-install.js` syntax, `manifest.webmanifest` required fields (`id`, `start_url`, `scope`, `display`, `display_override`, `categories`, `shortcuts`), Hub PNG icon dimensions/opacity (`192`, `512`, opaque `maskable-512`), and verifies all **43** `PRECACHE_ASSETS` entries in `sw.js` exist on disk:
```bash
node scripts/verify-pwa.mjs
```
Expected exit code: `0` (`ALL 19 HUB PWA STATIC CHECKS PASSED.`).

### 4.3 Syncing Android-Backed Flagship Originals (`scripts/sync-games.mjs`)
Pulls updated web builds and v2-signed `.apk` binaries from sibling repositories (`../SuperMario`, `../SpaceShootMath`, `../CarAmbu`) into `games/<slug>/` and `downloads/`, while automatically excluding `.git`, `node_modules`, `.DS_Store`, `Thumbs.db`, `.jks`, `.keystore`, `.p12`, `.pem`, and `.key`:
```bash
# Always preview first
node scripts/sync-games.mjs --dry-run

# Apply sync
node scripts/sync-games.mjs
```
> **Post-Sync Reminder:** After running `sync-games.mjs`, confirm that each synced game retains its GamesPark standalone PWA files (`manifest.webmanifest`, `sw.js`, `assets/icon-*.png`, `../../js/pwa-install.js` script tag) and mobile touch enhancements before committing.

### 4.4 Publishing a Semver Release (`.github/workflows/release.yml`)
1. Add the new `## [X.Y.Z] - YYYY-MM-DD` section to [../CHANGELOG.md](../CHANGELOG.md) and update version labels if applicable.
2. Run `node scripts/verify-pwa.mjs` and the full Playwright mobile/desktop verification suite.
3. Commit, tag `vX.Y.Z`, and push the tag — GitHub Actions automatically verifies every `.js`/`.mjs` and `.webmanifest`, builds `GamesPark-vX.Y.Z-web.zip` with SHA-256 checksum, extracts `CHANGELOG.md` notes, and publishes the GitHub Release.

---

## 5. 5-Step Checklist for Onboarding Game #31+

Follow this exact runbook whenever adding a new playable game (`<new-slug>`) to GamesPark:

### Step 1 — Build the Self-Contained Game Bundle (`games/<new-slug>/`)
- [ ] Place all HTML/CSS/JS/assets under `games/<new-slug>/` (`index.html`, `css/style.css`, `js/{engine,renderer,audio,storage,main}.js`). Keep zero parent-path leaks except `../../js/pwa-install.js` and the standalone `../../index.html` `← Hub` button.
- [ ] Implement the **Mobile Touch & Safari Contract** from [DESIGN.md](./DESIGN.md): `viewport-fit=cover`, `100dvh`, `overscroll-behavior: none`, `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none`, `env(safe-area-inset-*)`, `≥48px` multi-touch Pointer Capture controls (`pointercancel`/`blur`/`visibilitychange` release-all), iOS `AudioContext.resume()`, and auto-hidden `← Hub` inside iframes (`window.self !== window.top`).
- [ ] Wire 4-layer persistence (`js/storage.js` writing to `gamespark_<slug_underscored>_save_v1`, mirroring to IndexedDB `gamespark_cache_v1` / `saves`, optional Android Bridge, and `window.parent.postMessage({ type: 'GAMESPARK_STATS_UPDATE', ... })`).
- [ ] Expose `window.__GA__ = { version: 1, getState(), start(), reset(), status }` and `data-ga-*` UI hooks.

### Step 2 — Configure Standalone Per-Game PWA
- [ ] Generate 3 raster PNG icons under `games/<new-slug>/assets/`: `icon-192.png` (`192×192`), `icon-512.png` (`512×512`), and `icon-maskable-512.png` (`512×512`, opaque background, ~14% safe-zone padding).
- [ ] Create `games/<new-slug>/manifest.webmanifest` (`id: "./"`, `start_url: "./index.html"`, `scope: "./"`, `display: "standalone"`, `orientation: "any"`, `categories: ["games"]`, 3 PNG icons).
- [ ] Create `games/<new-slug>/sw.js` with unique `CACHE_PREFIX = 'gamespark-pwa-<new-slug>-'`, `CACHE_NAME = 'gamespark-pwa-<new-slug>-v1'`, listing every local game file + `../../js/pwa-install.js` (excluding `sw.js`), with `ignoreSearch: true` navigation fallback.
- [ ] Add full PWA `<head>` tags and `<script defer src="../../js/pwa-install.js" data-pwa-app="<Game Title>"></script>` before `</body>`.

### Step 3 — Capture Live Gameplay Cover & Update Hub Precache
- [ ] Capture a crisp `960×540` (16:9) live gameplay JPEG to `assets/covers/<new-slug>.jpg`.
- [ ] Add `'./assets/covers/<new-slug>.jpg'` to `PRECACHE_ASSETS` in root [`sw.js`](../sw.js) and bump `CACHE_NAME` (e.g., `v3.0.0` → `v3.1.0`).
- [ ] *(Optional)* If shipping a signed Android build, place it under `downloads/<GameName>-v1.0.0.apk` and register it in `scripts/sync-games.mjs`.

### Step 4 — Register Single Metadata Entry in `js/catalog.js`
- [ ] Append one object to `GAME_CATALOG` in [`js/catalog.js`](../js/catalog.js) containing `id`, `title`, `shortTitle`, `tagline`, `description`, `genre`, `category`, `accent`, `accentSoft`, `version`, `languages`, `playTime`, `playUrl`, `coverUrl`, `apkUrl`/`apkName`/`apkSize`/`androidPkg` (or `null`), `tags`, `highlights`, `controls`, `saveKey`, and `readProgress: makeSaveReader('gamespark_<slug_underscored>_save_v1', '<Default Summary>', '<StageUnit>', <TotalStages>)`.
- [ ] Verify that Hero Spotlight (`1 / N`), Telemetry tile, Category pill counts, Card grid, Details modal, Play Theatre Controls drawer, and Save Vault allowlist all auto-update without editing `js/app.js`.

### Step 5 — Verify & Update Documentation
- [ ] Run `node --check` on all new/modified `.js` files and `node scripts/verify-pwa.mjs`.
- [ ] Run Playwright live verification across Desktop (`1440×900` Dark/Light), iPhone Portrait (`390×844`), iPhone Landscape (`844×390`), Android Portrait (`412×915`), Play Theatre iframe, standalone `?install=1`, and offline reload (`0` console/page/HTTP errors, `0px` overflow).
- [ ] Add the new title to [GAME_BEHAVIOR.md](./GAME_BEHAVIOR.md), [ARCHITECTURE.md](./ARCHITECTURE.md) (Save Key Registry), [../README.md](../README.md), and [../CHANGELOG.md](../CHANGELOG.md).
