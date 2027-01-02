# MHS Arcade · GamesPark — Engineering Roadmap, QA Matrix & Maintenance Runbook

> **Related Docs:** [Documentation Index](./README.md) · [Project Rules (AGENTS.md)](../AGENTS.md) · [Realism Standards](./REALISM_STANDARDS.md) · [Graphics & VFX Guide](./GRAPHICS_AND_VFX_GUIDE.md) · [New Game Contract](./NEW_GAME_CONTRACT.md) · [System Architecture](./ARCHITECTURE.md) · [Design System & Mobile UX](./DESIGN.md) · [46-Game Behavior Spec](./GAME_BEHAVIOR.md)

## 1. Release History & Milestones

| Version | Date / Cycle | Milestone Summary | Key Shipped Deliverables |
| :--- | :--- | :--- | :--- |
| **`v1.0.0`** | 2026-12-17 | **Initial 3-Game Hub & Android APK Suite** | Unified Hub Dashboard (`index.html`, `css/style.css`, `js/app.js`, `js/catalog.js`), Play Theatre iframe shell, Dark/Light themes, favorites/search/sort, **3 flagship originals** (`super-mario`, `space-shoot-math`, `dhaka-999`), and **3 v2-signed offline Android APKs** (API 24–35). |
| **`v2.0.0`** | 2026-12-17 | **30-Game Expansion & 4-Layer Save Vault** | Added **27 new HTML5 Canvas games** across Puzzle (`block-buster`, `color-arrow-escape`, `teslagrad-spark`, `lost-words`, `little-nightmares`, `typoman-words`), Action (8 titles), Platformer (6 titles), Metroidvania (5 titles), and Endless & Flight (2 titles). Captured real `960×540` live gameplay covers. Shipped **4-layer persistence** (`localStorage` + IndexedDB `gamespark_cache_v1` + Android Bridge + live `GAMESPARK_STATS_UPDATE` sync), `Saves` Export/Import modal, `v1.1.0` physics/resume fixes on Core 3, and GitHub Actions tag release pipeline (`.github/workflows/release.yml`). |
| **`v3.0.0`** | 2026-12-18 | **`v5 shihabCV` Theme, Standalone PWAs & Full Mobile Touch Overhaul** | Restyled Hub to `v5 shihabCV` Dark (`#070B14`) & Warm Editorial Light (`#F2EFE9`) tokens; built standalone installable PWAs (Hub + per-game manifests & scoped SWs, raster PNG icons, reusable `js/pwa-install.js` runtime, `scripts/verify-pwa.mjs`); upgraded all 30 games for iPhone & Android Safari/Chrome (`viewport-fit=cover`, `100dvh`, `safe-area-inset-*`, `≥48px` multi-touch Pointer Capture controls, standalone `← Hub` vs Play Theatre handling). |
| **`v3.1.0`** | 2026-12 – 2027-01 | **Pro-Mobile Circle D-Pad v2, MOBA Arc, Network-First SWs & Flagship 3D Suite (`#31–#33`)** | Built the shared Pro-Mobile Landscape runtime (`js/landscape-mode.js` + `css/landscape-mode.css`) with 4-way inline SVG Circle D-Pad v2 (`L >= 40px, B >= 28px`), MOBA 3-Zone Action Arc (`R >= 28px, B >= 28px`), CW-90 portrait auto-rotation (`--gp-stage-w`), slim `20px` Play Theatre `#theatre-float-expand` pull-tab, and `GAMESPARK_EXIT_TO_HUB` iframe bridge. Upgraded Hub & per-game Service Workers to **Network-First (`3000ms` timeout)** with immutable `three.module.min.mjs` `Cache-First`. Added global `GFX: AUTO` quality switcher (`mhs_arcade_quality_v1`) and shared offline engines (`three.module.min.mjs` r170, `three-cinema.js`, `three-realism.js`, `gfx-2d.js`, `gfx-2d-realism.js`, `folio-fx.js`). Shipped Flagship 3D WebGL Suite **`#31–#33`** (`night-highway-racing`, `rainy-forest-offroad`, `dhaka-rain-moto`). |
| **`v4.0.0`** | 2027-01 | **39-Game Library, `three-realism-suite.js` v2 Photorealism Core & Universal Realism Docs** | Shipped Flagship 3D WebGL Suite **`#34–#39`** (`fury-gauntlet`, `alpine-moto-sim`, `micro-turbo-gp`, `horizon-autumn-gt`, `road-rash-outlaws`, `apex-gp-superbike`), uniting **39 playable games / 40 standalone PWAs / 120 PNG icons**. Engineered **`js/three-realism-suite.js` (`v2` Photorealism Core, `40` exports)** delivering `HalfFloatType` HDR + real hardware `DepthTexture` 8-tap SSAO + Subpixel FXAA 3.11 + `512×512` alpha-cutout Botanical Foliage + 4-layer Matte Splat Terrain + `MeshPhysicalMaterial` automotive clearcoat + `10/10` `getRealismAudit()`. Upgraded Hub SW to `v3.11.0` (`61` precache assets) and published the authoritative **8-doc Engineering, Graphics/VFX & Universal Realism Suite** (`docs/`) plus persistent auto-enforced [`AGENTS.md`](../AGENTS.md). |
| **`v4.1.0`** | 2027-01 | **43-Game Flagship 3D Expansion (`#40–#43` Certified) & Suite `v2.1` Biomes / PixelScale** | Shipped & QA-certified **4 new Flagship 3D WebGL titles (`#40–#43`)**: **`ladakh-rider`** (Driving · Himalayan Expedition), **`skyfront-tomcat`** (Endless & Flight · 3D Jet Combat), **`kiro-chosen-soul`** (Action · 3D Action-RPG), and **`apex-climb-3d`** (Driving · 3D Hill-Climb Physics), expanding the Hub to **43 playable games (`13` 3D WebGL + `30` 2D/2.5D), 44 standalone PWAs, 132 verified PNG icons, and 49 Save Vault managed keys**. Extended `js/three-realism-suite.js` additively (100% backwards-compatible across all `40` exports) with `'ladakh-pass'` & `'abyss-sanctum'` across `BIOME_PRESET_NAMES` (`10`), `TERRAIN_BIOME_NAMES` (`6`), `GRADE_PRESETS`, `createRoadsideUndergrowthAssets`, and `createShadowSunRig` preset defaults, plus optional `uPixelScale` / `setPixelScale(scale)` post-ACES retro-pixel quantization. Bumped Hub SW to `v3.12.0` (`65` Hub + `761` game precache entries, `verify-pwa.mjs` `33/33` checks). |
| **`v4.2.0`** | 2027-01 | **44-Game Flagship 3D Expansion (`#44 Bicycle Kicks: Sunset Pitch` Certified) & Hub SW `v3.13.0`** | Shipped & 3-round QA-certified **Game #44 (`bicycle-kicks` — Bicycle Kicks: Sunset Pitch)** in the Action genre (`Sports · Action · 3D Park Soccer`), expanding GamesPark to **44 playable games (`14` 3D WebGL + `30` 2D/2.5D; `41` landscape + `3` adaptive `any`), 45 standalone PWAs (`45` manifests), 135 verified PNG icons, and 50 Save Vault managed keys**. Built on `three-realism-suite.js` v2 with pre-baked Afternoon/Sunset/Night HDRIs, fixed `120 Hz` `3v3`/`4v4` soccer physics, 5 offline modes (`quick`, `local2p`, `cup` 3-round tournament, `training` auto-cross cannon, `free`), Timed Gold Shots (`68%–84%`), Shot Fakes, `360°` Bicycle Kicks, Mediterranean `MHS CAFÉ` promenade, and verified `60.0 FPS` / `140–197` draws / `10/10` + `6/6` v2 audit. Bumped Hub SW to `v3.13.0` (`66` Hub + `782` game precache entries, `verify-pwa.mjs` `33/33` checks). |
| **`v4.3.0`** | 2027-01 | **45-Game Flagship 3D Expansion (`#45 Ruckade: Killhouse Protocol` Certified) & Hub SW `v3.14.0`** | Shipped & 2-round QA-certified **Game #45 (`ruckade-killhouse` — Ruckade: Killhouse Protocol)** in the Action genre (`Tactical Shooter · 3D Top-Down Kill-House`), expanding GamesPark to **45 playable games (`15` 3D WebGL + `30` 2D/2.5D; `42` landscape + `3` adaptive `any`), 46 standalone PWAs (`46` manifests), 138 verified PNG icons, and 51 Save Vault managed keys**. Built on `three-realism-suite.js` v2 with fixed `120 Hz` ballistic/cover physics, 3 offline modes (`waves`, `raid` 3-sector + Juggernaut Boss, `sandbox`), 4 firearms (`as-val`, `m4a1`, `spas12`, `mp7`), destructible `MHS ARMORY` crates & shattering concrete Jersey barriers, chain-explosive clearcoat fuel barrels, 14-slot articulated multi-limb ragdolls w/ `THUD`, Pro-Mobile Circle D-Pad v2 + Smart Auto-Lock Aim + MOBA Combat Arc, and verified `59.3 FPS` / `306–392` draws / `10/10` + `6/6` v2 audit (`glErr: 0`). Bumped Hub SW to `v3.14.0` (`67` Hub + `803` game precache entries, `verify-pwa.mjs` `33/33` checks). |
| **`v4.4.0`** | 2027-01 *(Current Cycle)* | **46-Game Flagship 3D Expansion (`#46 Skybreakers: Dieselpunk Armada` Certified) & Hub SW `v3.15.0`** | Shipped & 3-round QA-certified **Game #46 (`skybreakers-armada` — Skybreakers: Dieselpunk Armada)** in the Endless & Flight genre (`Dieselpunk Flight · 3D Aerial Combat`), expanding GamesPark to **46 playable games (`16` 3D WebGL + `30` 2D/2.5D; `43` landscape + `3` adaptive `any`), 47 standalone PWAs (`47` manifests), 141 verified PNG icons, and 52 Save Vault managed keys**. Built on `three-realism-suite.js` v2 with fixed `120 Hz` aerial combat physics, 4 offline modes (`patrol`, `boss`, `siege`, `endless`), 3 swappable dieselpunk warplanes (`wasp-07` `SWARM`, `ironclad` `SHOCKWAVE BOMB`, `zephyr` `OVERDRIVE ROLL`), `12` floating sky-islands with `24` destructible fortress targets, `78 m` 6-turret `Dreadnought Leviathan` airship boss, `Q`/`E` `0.55 s` Barrel Roll & `F` `PURSUE`, Pro-Mobile Circle D-Pad v2 + MOBA Flight Arc, and verified `60.3 FPS` (`0` stalls) / `107–325` draws / `10/10` + `6/6` v2 audit (`glErr: 0`). Bumped Hub SW to `v3.15.0` (`68` Hub + `824` game precache entries, `verify-pwa.mjs` `33/33` checks). |

*(Full chronological change entries live in [../CHANGELOG.md](../CHANGELOG.md).)*

---

## 2. Engineering Roadmap

```mermaid
flowchart LR
  V1["v1.0.0\n3 Originals + APKs"] --> V2["v2.0.0\n30 Games + 4-Layer Save Vault"]
  V2 --> V3["v3.0.0\nv5 Theme + PWAs + Touch"]
  V3 --> V31["v3.1.0\nCircle D-Pad v2, MOBA Arc,\nNF SWs & 3D Suite #31-#33"]
  V31 --> V4["v4.0.0\n39 Games, v2 Photorealism Core\n(Depth SSAO, FXAA, Foliage)"]
  V4 --> V41["v4.1.0\n43 Games (#40-#43 Certified)\n+ Suite v2.1 Biomes & PixelScale"]
  V41 --> V42["v4.2.0\n44 Games (#44 Bicycle Kicks)\n+ Hub SW v3.13.0 (45 PWAs)"]
  V42 --> V43["v4.3.0\n45 Games (#45 Ruckade)\n+ Hub SW v3.14.0 (46 PWAs)"]
  V43 --> V44["v4.4.0 (Current)\n46 Games (#46 Skybreakers)\n+ Hub SW v3.15.0 (47 PWAs)"]
  V44 --> V45["v4.5 (Next)\nSuite v2 Backport (#31-#34)\n+ WebGL2/Mobile CI Gate"]
  V45 --> V5["v5.0 (Future)\nGame #47+ Expansion\n+ 2D Realism Pass & QR Sync"]
```

### Near-Term (`v4.5.x`)
- **Automated Playwright WebGL2, Realism & Mobile CI Gate:** Add a headless GitHub Actions workflow executing `node scripts/verify-pwa.mjs` (`33/33` checks across `46` games) alongside Playwright WebGL2 sweeps (`1280×720`, `915×412`, `844×390`, `390×844` CW-90, Play Theatre `#theatre-float-expand` pull-tab clearance, `glErr === 0`, and `10/10` `getRealismAudit()` verification).
- **Backport `three-realism-suite.js` v2 to Early 3D Suite (`#31–#34`):** Upgrade `night-highway-racing`, `rainy-forest-offroad`, `dhaka-rain-moto`, and `fury-gauntlet` onto the unified `v2` Depth-Buffer SSAO + FXAA 3.11 + Botanical Foliage pipeline so all `16` Flagship 3D titles share one `10/10` photoreal pass.
- **Unified Hardware Gamepad API Mapping:** Extend standard Xbox/PlayStation/Bluetooth controller polling across all Flagship 3D Driving/Flight/Sports/Tactical-Shooter/Action-RPG titles and 2D Action/Platformer/Metroidvania games.

### Mid-Term (`v4.6.x` – `v5.0`)
- **2D / 2.5D Realism Upgrade Wave (`js/gfx-2d-realism.js`):** Bring Perlin splat parallax, procedural material patterns, live water reflection strips, and `FX Layers` drawers to flagship 2D originals and all new `#47+` 2D games.
- **Catalog Expansion (`Game #47+`):** Ship new 3D and 2D genres strictly governed by **[NEW_GAME_CONTRACT.md](./NEW_GAME_CONTRACT.md)**, **[REALISM_STANDARDS.md](./REALISM_STANDARDS.md)**, and **[../AGENTS.md](../AGENTS.md)**.
- **Cross-Device QR / Compressed Link Save Transfer & Expanded APKs:** Add server-free QR/link transfer inside `#saves-modal` and optionally package additional high-demand titles as signed Android APKs alongside their standalone PWAs.

---

## 3. Mobile, 3D WebGL Realism & PWA QA Verification Matrix

Every release candidate and every new Game `#47+` MUST pass all checks across the following device, WebGL realism, performance, and PWA gates before merge or tag release.

### 3.1 Device, Orientation & Play Theatre Test Matrix

| Target Profile | Viewport | Emulated Environment | Required Verification Checks |
| :--- | :--- | :--- | :--- |
| **Desktop WebGL2 & Dark/Light Hub** | `1280×720` & `1440×900` | Mouse + Keyboard + WebGL 2.0 | `0` console/page/WebGL errors (`gl.getError() === 0`); Hub 3-col grid & Dark (`#070B14`) / Warm Light (`#F2EFE9`) parity; side-docked 3D Garage Showcase leaves right `55%+` clear; `FX Layers (8/8)` drawer toggles cleanly; `about:blank` teardown halts WebGL/rAF/audio on Theatre close. |
| **Android Landscape** | `915×412` | `hasTouch: true`, `isMobile: true`, Android Chrome UA | Zero horizontal overflow (`scrollWidth <= innerWidth`); Circle D-Pad v2 (`L >= 40px, B >= 28px`) and MOBA Arc (`R >= 28px, B >= 28px`) live-responsive; `0` HUD/control overlaps; top-center Play Theatre pull-tab clearance **`top >= 24px` across `x ∈ [430..485]`**; `navigator.vibrate` safe; `?install=1` pill unclipped. |
| **iPhone Landscape** | `844×390` | `hasTouch: true`, `isMobile: true`, iOS Safari UA | Zero horizontal overflow; Title/Garage/Pause/Finish modals scroll cleanly without button clipping; top-center pull-tab clearance **`top >= 24px` across `x ∈ [395..450]`**; Circle D-Pad v2 + MOBA Arc inside safe-area bounds; first-gesture `AudioContext.resume()` active; Install modal defaults to `iOS Safari` tab. |
| **iPhone Portrait CW-90 Auto-Rotation** | `390×844` | `hasTouch: true`, `isMobile: true`, iOS Safari UA | For all `43` landscape games: `html.gp-landscape-rotated` applies CW-90 stage via `--gp-stage-w: 844px` & `--gp-stage-h: 390px`; safe-area edges remap cleanly; `mapPointer()` aligns touches to buttons & canvas; `0` overlaps; adaptive `any` titles (`block-buster`, `color-arrow-escape`, `space-shoot-math`) render native portrait cleanly. |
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
| **47-PWA Static & Offline Gate** | `node scripts/verify-pwa.mjs` + offline reload test on `/` and `games/<slug>/index.html?install=1` | Exit `0` (`ALL 33 HUB & GAME PWA STATIC CHECKS PASSED.`); `47/47` valid manifests; `141/141` verified PNGs (opaque RGB `hasAlpha: false` on every `maskable-512`); Hub `v3.15.0` (`68` assets) + `46` Network-First `3000ms` game SWs (`824` precache entries, `0` 404s) |
| **4-Layer Save Vault Integrity** | Play game → verify `localStorage` + IndexedDB `gamespark_cache_v1` + `GAMESPARK_STATS_UPDATE` live Hub refresh → wipe `localStorage` → reload Hub → Export/Import `.json` merge | Higher scores, stages, unlocked fleets, and all `5` Hub prefs survive wipe and merge non-destructively |
| **Documentation & Link Integrity** | Audit all `8` files under `docs/`, root `AGENTS.md`, and `README.md` | `0` broken relative markdown links; `46/46` slugs & `46/46` saveKeys documented in `GAME_BEHAVIOR.md` & `ARCHITECTURE.md`; every cited shared API export exists in source |

### 3.3 Certified `v4.1.0–v4.4.0` Expansion Telemetry (`#40–#46` Playwright WebGL 2.0 `ultra` Gate)

All seven `v4.1.0–v4.4.0` flagship 3D titles passed multi-round Playwright WebGL 2.0 (`1280×720`, `915×412`, `844×390`, `390×844` CW-90, and Hub Play Theatre) plus visual Art-Director Anti-Cartoon sign-off:

| # | Slug | Desktop `ultra` FPS | Draw Calls / Frame | Planar / Shadow Casters | `getRealismAudit()` | Errors / `glErr` / Mobile Overlaps |
| :-: | :--- | :---: | :---: | :---: | :---: | :---: |
| 40 | `ladakh-rider` | `60.0 FPS` (`p95 17.1 ms`) | `79–269` | `0–1` / `10` | `10/10` + `6/6` v2 `true` | `0` / `0` / `0` |
| 41 | `skyfront-tomcat` | `60.0 FPS` | `71–89` | `1` / `6` | `10/10` + `6/6` v2 `true` | `0` / `0` / `0` |
| 42 | `kiro-chosen-soul` | `60.0 FPS` (`p95 <= 17.1 ms`) | `219` (S1) / `141` (S2) | `1` / `8` & `8` | `10/10` + `6/6` v2 `true` (S1 & S2) | `0` / `0` / `0` |
| 43 | `apex-climb-3d` | `59.2 FPS` (`p95 16.8 ms`) | `72–148` | `0–1` / `8–11` | `10/10` + `6/6` v2 `true` | `0` / `0` / `0` |
| 44 | `bicycle-kicks` | `60.0 FPS` (`p95 16.9–17.0 ms`; `57` Sunset Pro) | `140–197` | `1` / `8` (`3v3`) & `10` (`4v4`) | `10/10` + `6/6` v2 `true` | `0` / `0` / `0` |
| 45 | `ruckade-killhouse` | `59.3 FPS` (`maxFrameMs 33 ms`, `0` spikes `>40 ms`) | `306–392` | `1` / `11–13` | `10/10` + `6/6` v2 `true` | `0` / `0` / `0` |
| 46 | `skybreakers-armada` | `60.3 FPS` (`p95 16.9 ms`, `0` stalls) | `107–325` | `1` / `3–11` | `10/10` + `6/6` v2 `true` | `0` / `0` / `0` |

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

### 4.2 Hub & 46-Game PWA Static Verification (`scripts/verify-pwa.mjs`)
Validates syntax of Hub & shared 3D/2D/mobile JS modules, Hub `manifest.webmanifest` required fields (`id`, `start_url`, `scope`, `display`, `display_override`, `categories`, `shortcuts`), Hub PNG icon dimensions & opaque maskable RGB check (`192`, `512`, `maskable-512`), all **`68` Hub `PRECACHE_ASSETS`** in `sw.js`, `46/46` `js/catalog.js` ↔ `games/` directory parity, all **`46` per-game manifests & orientations**, and all **`46` per-game `sw.js` files (`824` precache entries)**:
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
3. Commit, tag `vX.Y.Z`, and push the tag — GitHub Actions automatically verifies every `.js`/`.mjs` and all `47` `.webmanifest` files, builds `GamesPark-vX.Y.Z-web.zip` with SHA-256 checksum, extracts `CHANGELOG.md` notes, and publishes the GitHub Release.

---

## 5. Onboarding Game `#47+`

Every future game built for GamesPark (whether **3D WebGL** or **2D/2.5D Canvas**) is governed automatically by **[../AGENTS.md](../AGENTS.md)** and MUST follow the full authoritative checklist in **[NEW_GAME_CONTRACT.md](./NEW_GAME_CONTRACT.md)** and **[REALISM_STANDARDS.md](./REALISM_STANDARDS.md)** (using the shared engines documented in **[GRAPHICS_AND_VFX_GUIDE.md](./GRAPHICS_AND_VFX_GUIDE.md)**).

At a glance, onboarding Game `#47+` requires completing all 5 mandatory contract gates:

1. **Realism, Anti-Cartoon & Branding Gate ([REALISM_STANDARDS.md](./REALISM_STANDARDS.md), [NEW_GAME_CONTRACT.md](./NEW_GAME_CONTRACT.md)):** Build on `js/three-realism-suite.js` (`v2`, passing `10/10` `getRealismAudit()` + all `6` v2 booleans) for 3D games or `js/gfx-2d-realism.js` for 2D games, wire the `FX Layers (8/8)` live drawer, and include **Mehedi Hasan Shihab / MHS** attribution (`.dev-watermark`, `.dev-credit`, manifest metadata, and subtle diegetic world plates/liveries).
2. **Pro-Mobile Ergonomics & Play Theatre Gate ([DESIGN.md](./DESIGN.md)):** Load `../../css/landscape-mode.css` + `../../js/landscape-mode.js` (`L >= 40px, R >= 28px, B >= 28px`), dock 3D Garage modals left (`<= 44%`, leaving right `55%+` clear), maintain `top >= 24px` top-center pull-tab clearance for `#theatre-float-expand`, and verify `#btn-hub` → `GAMESPARK_EXIT_TO_HUB`.
3. **Offline-First Network-First PWA & Save Vault Gate ([ARCHITECTURE.md](./ARCHITECTURE.md)):** Ship zero external CDNs, a Network-First `3000ms` `games/<slug>/sw.js` precaching all local + shared files, valid `manifest.webmanifest`, `sharp`-generated `icon-192.png`, `icon-512.png`, and **opaque RGB (`hasAlpha: false`)** `icon-maskable-512.png`, plus 4-layer `gamespark_<slug>_save_v1` storage emitting `GAMESPARK_STATS_UPDATE` / `GAMESPARK_SAVE_UPDATED`.
4. **Hub Registration & Cover Capture:** Capture a clutter-free `960×540` live gameplay cover to `assets/covers/<slug>.jpg`, register the title in [`js/catalog.js`](../js/catalog.js), add the cover to root [`sw.js`](../sw.js) (`PRECACHE_ASSETS` + cache version bump), and update `index.html`, `README.md`, `docs/GAME_BEHAVIOR.md`, `docs/ARCHITECTURE.md`, and `CHANGELOG.md`.
5. **Multi-Round Automated & Visual Verification:** Pass `node --check`, Node ESM smoke (`0` NaNs), `node scripts/verify-pwa.mjs` (exit `0`), Playwright WebGL2 + Mobile (`1280×720`, `915×412`, `844×390`, `390×844` CW-90, Play Theatre: `0` errors, `glErr === 0`, `55–60 FPS`), and mandatory Anti-Cartoon visual screenshot review before sign-off.
