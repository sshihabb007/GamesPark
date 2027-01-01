# MHS Arcade · GamesPark — Engineering Roadmap, QA Matrix & Maintenance Runbook

> **Related Docs:** [Documentation Index](./README.md) · [Project Rules (AGENTS.md)](../AGENTS.md) · [Realism Standards](./REALISM_STANDARDS.md) · [Graphics & VFX Guide](./GRAPHICS_AND_VFX_GUIDE.md) · [New Game Contract](./NEW_GAME_CONTRACT.md) · [System Architecture](./ARCHITECTURE.md) · [Design System & Mobile UX](./DESIGN.md) · [39-Game Behavior Spec](./GAME_BEHAVIOR.md)

## 1. Release History & Milestones

| Version | Date / Cycle | Milestone Summary | Key Shipped Deliverables |
| :--- | :--- | :--- | :--- |
| **`v1.0.0`** | 2026-12-17 | **Initial 3-Game Hub & Android APK Suite** | Unified Hub Dashboard (`index.html`, `css/style.css`, `js/app.js`, `js/catalog.js`), Play Theatre iframe shell, Dark/Light themes, favorites/search/sort, **3 flagship originals** (`super-mario`, `space-shoot-math`, `dhaka-999`), and **3 v2-signed offline Android APKs** (API 24–35). |
| **`v2.0.0`** | 2026-12-17 | **30-Game Expansion & 4-Layer Save Vault** | Added **27 new HTML5 Canvas games** across Puzzle (`block-buster`, `color-arrow-escape`, `teslagrad-spark`, `lost-words`, `little-nightmares`, `typoman-words`), Action (8 titles), Platformer (6 titles), Metroidvania (5 titles), and Endless & Flight (2 titles). Captured real `960×540` live gameplay covers. Shipped **4-layer persistence** (`localStorage` + IndexedDB `gamespark_cache_v1` + Android Bridge + live `GAMESPARK_STATS_UPDATE` sync), `Saves` Export/Import modal, `v1.1.0` physics/resume fixes on Core 3, and GitHub Actions tag release pipeline (`.github/workflows/release.yml`). |
| **`v3.0.0`** | 2026-12-18 | **`v5 shihabCV` Theme, Standalone PWAs & Full Mobile Touch Overhaul** | Restyled Hub to `v5 shihabCV` Dark (`#070B14`) & Warm Editorial Light (`#F2EFE9`) tokens; built standalone installable PWAs (Hub + per-game manifests & scoped SWs, raster PNG icons, reusable `js/pwa-install.js` runtime, `scripts/verify-pwa.mjs`); upgraded all 30 games for iPhone & Android Safari/Chrome (`viewport-fit=cover`, `100dvh`, `safe-area-inset-*`, `≥48px` multi-touch Pointer Capture controls, standalone `← Hub` vs Play Theatre handling). |
| **`v3.1.0`** | 2026-12 – 2027-01 | **Pro-Mobile Circle D-Pad v2, MOBA Arc, Network-First SWs & Flagship 3D Suite (`#31–#33`)** | Built the shared Pro-Mobile Landscape runtime (`js/landscape-mode.js` + `css/landscape-mode.css`) with 4-way inline SVG Circle D-Pad v2 (`L >= 40px, B >= 28px`), MOBA 3-Zone Action Arc (`R >= 28px, B >= 28px`), CW-90 portrait auto-rotation (`--gp-stage-w`), slim `20px` Play Theatre `#theatre-float-expand` pull-tab, and `GAMESPARK_EXIT_TO_HUB` iframe bridge. Upgraded Hub & per-game Service Workers to **Network-First (`3000ms` timeout)** with immutable `three.module.min.mjs` `Cache-First`. Added global `GFX: AUTO` quality switcher (`mhs_arcade_quality_v1`) and shared offline engines (`three.module.min.mjs` r170, `three-cinema.js`, `three-realism.js`, `gfx-2d.js`, `gfx-2d-realism.js`, `folio-fx.js`). Shipped Flagship 3D WebGL Suite **`#31–#33`** (`night-highway-racing`, `rainy-forest-offroad`, `dhaka-rain-moto`). |
| **`v4.0.0`** | 2027-01 *(Current Cycle)* | **39-Game Library, `three-realism-suite.js` v2 Photorealism Core & Universal Realism Docs** | Shipped Flagship 3D WebGL Suite **`#34–#39`** (`fury-gauntlet`, `alpine-moto-sim`, `micro-turbo-gp`, `horizon-autumn-gt`, `road-rash-outlaws`, `apex-gp-superbike`), uniting **39 playable games / 40 standalone PWAs / 120 PNG icons**. Engineered **`js/three-realism-suite.js` (`v2` Photorealism Core, `40` exports)** delivering `HalfFloatType` HDR + real hardware `DepthTexture` 8-tap SSAO + Subpixel FXAA 3.11 + `512×512` alpha-cutout Botanical Foliage + 4-layer Matte Splat Terrain + `MeshPhysicalMaterial` automotive clearcoat + `10/10` `getRealismAudit()`. Upgraded Hub SW to `v3.11.0` (`61` precache assets) and verified all `39/39` per-game Network-First `3000ms` SWs (`677` precache entries, `verify-pwa.mjs` `33/33` checks). Published the authoritative **8-doc Engineering, Graphics/VFX & Universal Realism Suite** (`docs/`) plus persistent auto-enforced [`AGENTS.md`](../AGENTS.md). |

*(Full chronological change entries live in [../CHANGELOG.md](../CHANGELOG.md).)*

---

## 2. Engineering Roadmap

```mermaid
flowchart LR
  V1["v1.0.0\n3 Originals + APKs"] --> V2["v2.0.0\n30 Games + 4-Layer Save Vault"]
  V2 --> V3["v3.0.0\nv5 Theme + PWAs + Touch"]
  V3 --> V31["v3.1.0\nCircle D-Pad v2, MOBA Arc,\nNF SWs & 3D Suite #31-#33"]
  V31 --> V4["v4.0.0 (Current)\n39 Games, v2 Photorealism Core\n(Depth SSAO, FXAA, Foliage)"]
  V4 --> V41["v4.1 (Next)\nSuite v2 Backport (#31-#34)\n+ WebGL2/Mobile CI Gate"]
  V41 --> V5["v5.0 (Future)\nGame #40+ Expansion\n+ 2D Realism Pass & QR Sync"]
```

### Near-Term (`v4.1.x`)
- **Automated Playwright WebGL2, Realism & Mobile CI Gate:** Add a headless GitHub Actions workflow executing `node scripts/verify-pwa.mjs` (`33/33` checks) alongside Playwright WebGL2 sweeps (`1280×720`, `915×412`, `844×390`, `390×844` CW-90, Play Theatre `#theatre-float-expand` pull-tab clearance, `glErr === 0`, and `10/10` `getRealismAudit()` verification).
- **Backport `three-realism-suite.js` v2 to Early 3D Suite (`#31–#34`):** Upgrade `night-highway-racing`, `rainy-forest-offroad`, `dhaka-rain-moto`, and `fury-gauntlet` onto the unified `v2` Depth-Buffer SSAO + FXAA 3.11 + Botanical Foliage pipeline so all `9` 3D titles share one `10/10` photoreal pass.
- **Unified Hardware Gamepad API Mapping:** Extend standard Xbox/PlayStation/Bluetooth controller polling across all Flagship 3D Driving/Moto titles and 2D Action/Platformer/Metroidvania games.

### Mid-Term (`v4.2.x` – `v5.0`)
- **2D / 2.5D Realism Upgrade Wave (`js/gfx-2d-realism.js`):** Bring Perlin splat parallax, procedural material patterns, live water reflection strips, and `FX Layers` drawers to flagship 2D originals and all new `#40+` 2D games.
- **Catalog Expansion (`Game #40+`):** Ship new 3D and 2D genres strictly governed by **[NEW_GAME_CONTRACT.md](./NEW_GAME_CONTRACT.md)**, **[REALISM_STANDARDS.md](./REALISM_STANDARDS.md)**, and **[../AGENTS.md](../AGENTS.md)**.
- **Cross-Device QR / Compressed Link Save Transfer & Expanded APKs:** Add server-free QR/link transfer inside `#saves-modal` and optionally package additional high-demand titles as signed Android APKs alongside their standalone PWAs.

---

## 3. Mobile, 3D WebGL Realism & PWA QA Verification Matrix

Every release candidate and every new Game `#40+` MUST pass all checks across the following device, WebGL realism, performance, and PWA gates before merge or tag release.

### 3.1 Device, Orientation & Play Theatre Test Matrix

| Target Profile | Viewport | Emulated Environment | Required Verification Checks |
| :--- | :--- | :--- | :--- |
| **Desktop WebGL2 & Dark/Light Hub** | `1280×720` & `1440×900` | Mouse + Keyboard + WebGL 2.0 | `0` console/page/WebGL errors (`gl.getError() === 0`); Hub 3-col grid & Dark (`#070B14`) / Warm Light (`#F2EFE9`) parity; side-docked 3D Garage Showcase leaves right `55%+` clear; `FX Layers (8/8)` drawer toggles cleanly; `about:blank` teardown halts WebGL/rAF/audio on Theatre close. |
| **Android Landscape** | `915×412` | `hasTouch: true`, `isMobile: true`, Android Chrome UA | Zero horizontal overflow (`scrollWidth <= innerWidth`); Circle D-Pad v2 (`L >= 40px, B >= 28px`) and MOBA Arc (`R >= 28px, B >= 28px`) live-responsive; `0` HUD/control overlaps; top-center Play Theatre pull-tab clearance **`top >= 24px` across `x ∈ [430..485]`**; `navigator.vibrate` safe; `?install=1` pill unclipped. |
| **iPhone Landscape** | `844×390` | `hasTouch: true`, `isMobile: true`, iOS Safari UA | Zero horizontal overflow; Title/Garage/Pause/Finish modals scroll cleanly without button clipping; top-center pull-tab clearance **`top >= 24px` across `x ∈ [395..450]`**; Circle D-Pad v2 + MOBA Arc inside safe-area bounds; first-gesture `AudioContext.resume()` active; Install modal defaults to `iOS Safari` tab. |
| **iPhone Portrait CW-90 Auto-Rotation** | `390×844` | `hasTouch: true`, `isMobile: true`, iOS Safari UA | For all `36` landscape games: `html.gp-landscape-rotated` applies CW-90 stage via `--gp-stage-w: 844px` & `--gp-stage-h: 390px`; safe-area edges remap cleanly; `mapPointer()` aligns touches to buttons & canvas; `0` overlaps; adaptive `any` titles (`block-buster`, `color-arrow-escape`, `space-shoot-math`) render native portrait cleanly. |
| **Hub Play Theatre Integration** | `915×412` & `390×844` (Embedded) | `#theatre-iframe` inside Hub | `.theatre-bar` auto-collapses to slim `20px` `#theatre-float-expand` pull-tab (aligned to physical right-center edge when `data-embedded-rotated="true"`); tapping in-game `#btn-hub` sends `GAMESPARK_EXIT_TO_HUB` and closes Theatre cleanly; `.hub-dev-watermark` hidden during play; `js/pwa-install.js` suppresses floating pill inside iframe. |
| **Tablet** | `768×1024` / `1024×768` | Touch-capable | Hub renders 2-col grid, scroll-snap filter pills, and full-bleed `100vw × 100dvh` Theatre; games show enlarged discrete touch controls (`68px` / `76px`) anchored safely in corners. |

### 3.2 Static, Realism, Performance & Offline PWA Gates

| Audit Gate | Verification Method | Pass Criteria |
| :--- | :--- | :--- |
| **JS Syntax & Node ESM Smoke** | `node --check` on every `.js`/`.mjs` file + headless ESM simulation test on new game physics/storage modules | `0` syntax errors across 100% of JS files; `0` `NaN`/`Infinity` physics or save outputs |
| **WebGL 2.0 & WebGL 1.0 Shader Compile** | Playwright WebGL2 run (`gl.getError() === 0`) + WebGL1 fallback pipeline smoke check | `0` shader compilation/link errors, `0` `GL_INVALID_*` warnings, graceful WebGL1 fallback when WebGL2/float depth textures are unavailable |
| **`10/10` Realism Telemetry (`getRealismAudit()`)** | Inspect `window.__GAME__.getRealismAudit()` on all `v2` 3D games + toggle `FX Layers (8/8)` drawer (`All ON` ↔ `Blocky`) | `score === 10` AND all `6` v2 booleans strictly `true` (`ssaoActive`, `fxaaActive`, `depthTextureActive`, `physicalClearcoat`, `botanicalFoliage`, `splatTerrain`) |
| **60 FPS & Draw-Call Performance Budget** | Live Playwright/DevTools frame & `renderer.info.render` telemetry sampling under active driving/combat | Sustained `55–60 FPS` on desktop WebGL2; **`<= 600` draw calls/frame**; **`<= 1` active planar mirror pass/frame**; **`<= 14` shadow casters** per hero vehicle; zero hot-loop GC stalls |
| **Mandatory Anti-Cartoon Visual Screenshot Review** | Capture & visually inspect rendered `1280×720` + mobile screenshots (Garage + Active Gameplay) against [REALISM_STANDARDS.md](./REALISM_STANDARDS.md) | Hard-reject any solid cone/sphere/dodecahedron trees, single-color plastic terrain, double-tiled wavy roads, boxy wedge vehicles, floating wheels/missing contact AO, or washed-out flat ambient lighting |
| **40-PWA Static & Offline Gate** | `node scripts/verify-pwa.mjs` + offline reload test on `/` and `games/<slug>/index.html?install=1` | Exit `0` (`ALL 33 HUB & GAME PWA STATIC CHECKS PASSED.`); `40/40` valid manifests; `120/120` verified PNGs (opaque RGB `hasAlpha: false` on every `maskable-512`); Hub `v3.11.0` (`61` assets) + `39` Network-First `3000ms` game SWs (`677` precache entries, `0` 404s) |
| **4-Layer Save Vault Integrity** | Play game → verify `localStorage` + IndexedDB `gamespark_cache_v1` + `GAMESPARK_STATS_UPDATE` live Hub refresh → wipe `localStorage` → reload Hub → Export/Import `.json` merge | Higher scores, stages, unlocked fleets, and all `5` Hub prefs survive wipe and merge non-destructively |
| **Documentation & Link Integrity** | Audit all `8` files under `docs/`, root `AGENTS.md`, and `README.md` | `0` broken relative markdown links; `39/39` slugs documented in `GAME_BEHAVIOR.md` & `ARCHITECTURE.md`; every cited shared API export exists in source |

---

## 4. Maintenance Workflows & CLI Scripts

### 4.1 Local Development Server
GamesPark requires zero build tooling, but Service Workers, ES Modules, and WebGL textures require an HTTP(S) origin (`localhost` or `127.0.0.1`):
```bash
# Option A: Node.js
npx serve .

# Option B: Python 3
python -m http.server 8080

# Option C: XAMPP
# Serve from d:\xampp\htdocs\REA\GamesPark via Apache
```

### 4.2 Hub & 39-Game PWA Static Verification (`scripts/verify-pwa.mjs`)
Validates syntax of Hub & shared 3D/2D/mobile JS modules, Hub `manifest.webmanifest` required fields (`id`, `start_url`, `scope`, `display`, `display_override`, `categories`, `shortcuts`), Hub PNG icon dimensions & opaque maskable RGB check (`192`, `512`, `maskable-512`), all **`61` Hub `PRECACHE_ASSETS`** in `sw.js`, `39/39` `js/catalog.js` ↔ `games/` directory parity, all **`39` per-game manifests & orientations**, and all **`39` per-game `sw.js` files (`677` precache entries)**:
```bash
node scripts/verify-pwa.mjs
```
Expected exit code: `0` (`ALL 33 HUB & GAME PWA STATIC CHECKS PASSED.`).

### 4.3 Syncing Android-Backed Flagship Originals (`scripts/sync-games.mjs`)
Pulls updated web builds and v2-signed `.apk` binaries from sibling repositories (`../SuperMario`, `../SpaceShootMath`, `../CarAmbu`) into `games/<slug>/` and `downloads/`, while automatically excluding `.git`, `node_modules`, `.DS_Store`, `Thumbs.db`, `.jks`, `.keystore`, `.p12`, `.pem`, and `.key`:
```bash
# Always preview first
node scripts/sync-games.mjs --dry-run

# Apply sync
node scripts/sync-games.mjs
```
> **Post-Sync Reminder:** After running `sync-games.mjs`, confirm that each synced game retains its GamesPark standalone PWA files (`manifest.webmanifest`, Network-First `3000ms` `sw.js`, PNG icons, `../../js/pwa-install.js`, `../../js/landscape-mode.js`) and run `node scripts/verify-pwa.mjs`.

### 4.4 Publishing a Semver Release (`.github/workflows/release.yml`)
1. Add the new `## [X.Y.Z] - YYYY-MM-DD` section to [../CHANGELOG.md](../CHANGELOG.md) and update version markers if applicable.
2. Run `node scripts/verify-pwa.mjs` and execute the QA Verification Matrix in Section 3.
3. Commit, tag `vX.Y.Z`, and push the tag — GitHub Actions automatically verifies every `.js`/`.mjs` and all `40` `.webmanifest` files, builds `GamesPark-vX.Y.Z-web.zip` with SHA-256 checksum, extracts `CHANGELOG.md` notes, and publishes the GitHub Release.

---

## 5. Onboarding Game `#40+`

Every future game built for GamesPark (whether **3D WebGL** or **2D/2.5D Canvas**) is governed automatically by **[../AGENTS.md](../AGENTS.md)** and MUST follow the full authoritative checklist in **[NEW_GAME_CONTRACT.md](./NEW_GAME_CONTRACT.md)** and **[REALISM_STANDARDS.md](./REALISM_STANDARDS.md)** (using the shared engines documented in **[GRAPHICS_AND_VFX_GUIDE.md](./GRAPHICS_AND_VFX_GUIDE.md)**).

At a glance, onboarding Game `#40+` requires completing all 5 mandatory contract gates:

1. **Realism, Anti-Cartoon & Branding Gate ([REALISM_STANDARDS.md](./REALISM_STANDARDS.md), [NEW_GAME_CONTRACT.md](./NEW_GAME_CONTRACT.md)):** Build on `js/three-realism-suite.js` (`v2`, passing `10/10` `getRealismAudit()` + all `6` v2 booleans) for 3D games or `js/gfx-2d-realism.js` for 2D games, wire the `FX Layers (8/8)` live drawer, and include **Mehedi Hasan Shihab / MHS** attribution (`.dev-watermark`, `.dev-credit`, manifest metadata, and subtle diegetic world plates/liveries).
2. **Pro-Mobile Ergonomics & Play Theatre Gate ([DESIGN.md](./DESIGN.md)):** Load `../../css/landscape-mode.css` + `../../js/landscape-mode.js` (`L >= 40px, R >= 28px, B >= 28px`), dock 3D Garage modals left (`<= 44%`, leaving right `55%+` clear), maintain `top >= 24px` top-center pull-tab clearance for `#theatre-float-expand`, and verify `#btn-hub` → `GAMESPARK_EXIT_TO_HUB`.
3. **Offline-First Network-First PWA & Save Vault Gate ([ARCHITECTURE.md](./ARCHITECTURE.md)):** Ship zero external CDNs, a Network-First `3000ms` `games/<slug>/sw.js` precaching all local + shared files, valid `manifest.webmanifest`, `sharp`-generated `icon-192.png`, `icon-512.png`, and **opaque RGB (`hasAlpha: false`)** `icon-maskable-512.png`, plus 4-layer `gamespark_<slug>_save_v1` storage emitting `GAMESPARK_STATS_UPDATE` / `GAMESPARK_SAVE_UPDATED`.
4. **Hub Registration & Cover Capture:** Capture a clutter-free `960×540` live gameplay cover to `assets/covers/<slug>.jpg`, register the title in [`js/catalog.js`](../js/catalog.js), add the cover to root [`sw.js`](../sw.js) (`PRECACHE_ASSETS` + cache version bump), and update `index.html`, `README.md`, `docs/GAME_BEHAVIOR.md`, `docs/ARCHITECTURE.md`, and `CHANGELOG.md`.
5. **Multi-Round Automated & Visual Verification:** Pass `node --check`, Node ESM smoke (`0` NaNs), `node scripts/verify-pwa.mjs` (exit `0`), Playwright WebGL2 + Mobile (`1280×720`, `915×412`, `844×390`, `390×844` CW-90, Play Theatre: `0` errors, `glErr === 0`, `55–60 FPS`), and mandatory Anti-Cartoon visual screenshot review before sign-off.
