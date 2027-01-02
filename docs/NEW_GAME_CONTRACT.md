# GamesPark Mandatory New-Game Contract (Game `#47+`)

The binding, step-by-step build, branding, ergonomics, offline PWA, and QA checklist executed for **every** new game (`#47+`) or major visual upgrade in **MHS Arcade · GamesPark**. No game may be marked complete or registered in the Hub until every gate below passes.

> **Required Companion References:**
> - [REALISM_STANDARDS.md](./REALISM_STANDARDS.md) — 10-point realism specification, numeric PBR budgets, anti-cartoon reject rules, and `getRealismAudit()` schema
> - [GRAPHICS_AND_VFX_GUIDE.md](./GRAPHICS_AND_VFX_GUIDE.md) — 3D/2D rendering pipelines, all verified shared API exports, VFX pooling, 60 FPS budgets, and Web Audio architecture
> - [ARCHITECTURE.md](./ARCHITECTURE.md) — Hub topology, dual-scope Service Workers, 4-layer Save Vault, and Play Theatre iframe protocol
> - [DESIGN.md](./DESIGN.md) — `v5 shihabCV` design tokens and Pro-Mobile Circle D-Pad v2 / MOBA Action Arc layout rules

---

## Gate 1 — Non-Negotiable Branding & Attribution (Mehedi Hasan Shihab / MHS)

Every game ships with consistent, tasteful, non-negotiable developer attribution:

- [ ] **In-Game `.dev-watermark`:** Persistent subtle link placed inside the game stage pointing to `https://sshihabb007.github.io/` (`target="_blank" rel="noopener noreferrer"`) displaying **Mehedi Hasan Shihab** (automatically parked at bottom-center between mobile thumb zones by [`../css/landscape-mode.css`](../css/landscape-mode.css)).
  ```html
  <a class="dev-watermark" href="https://sshihabb007.github.io/" target="_blank" rel="noopener noreferrer" aria-label="Developed by Mehedi Hasan Shihab — Open Portfolio" title="Mehedi Hasan Shihab — Portfolio"><span class="dev-wm-dot" aria-hidden="true"></span><span>Mehedi Hasan Shihab</span></a>
  ```
- [ ] **Start / Garage / Paddock Modal `.dev-credit`:** Footer credit inside the start/ready card:
  ```html
  <div class="dev-credit">Developed by <a href="https://sshihabb007.github.io/" target="_blank" rel="noopener noreferrer">Mehedi Hasan Shihab</a></div>
  ```
- [ ] **Manifest Attribution:** `games/<slug>/manifest.webmanifest` `description` explicitly attributes the title to **Mehedi Hasan Shihab (MHS Arcade · GamesPark)**.
- [ ] **Authentic In-World Identity (Where Thematic):**
  - Driving / Racing games: default license plates `SHIHAB 07` / `MHS 07` / `MHS 007` (via `createLicensePlateTexture`), default driver/rider identity `M. Shihab #07` (`SHI`, team `MHS Factory`), and subtle trackside `MHS` paddock banners, pit boxes, or signboards.
  - Action / Arcade / Platformer games: subtle `MHS` / `#07` crest, banner, or callsign integrated naturally into the world's visual language without cluttering gameplay.

---

## Gate 2 — Realism, Anti-Cartoon & FX Layers

- [ ] **Read & Apply [`REALISM_STANDARDS.md`](./REALISM_STANDARDS.md):** All 10 realism pillars implemented, **Camera-First Scene Direction** applied (plain silhouettes/proportions verified first, `Wet Reflections`, `Volumetric Fog`, `Low Sun & Long Shadows` / `Blue Hour` warm-cool script, `Worn Edges` surface patina & roughness breakup, and organic spring-damped `Handheld Camera` presence), and all Anti-Cartoon rejection rules satisfied (no cone/sphere/dodecahedron trees, no single-color plastic slopes, no `repeatY > 1` wavy tiled roads, no angular box-wedge cars or Lego riders, no sterile zero-wear factory-plastic surfaces, no empty void horizons, `ambientIntensity <= 0.14`, naturally desaturated albedos).
- [ ] **Zero Runtime Shader Stalls & Unobstructed Camera Corridors:** Keep all dynamic explosion/muzzle/flash `PointLight`s permanently mounted with `visible = true` (`intensity = 0` when idle) and run a single boot `renderer.compile()` + warm-up render pass so live combat/blasts produce `0` shader-compile frame spikes (`maxDelta < 40 ms`); verify zero foreground trees, poles, or walls enter any camera corridor across all corners of the playfield.
- [ ] **Reuse Shared Engine Modules (Zero Reinvention):**
  - **3D WebGL games:** import directly from `../../../js/three-realism-suite.js` (`createCinemaRenderer`, `buildBiomeHdriEnvironment`, `createShadowSunRig`, `createDirectionalPlanarManager`, `createTireVfxPool`, `createVolumetricHeadlightRig`, `createGroundedContactAo`, `createRealismPostPipeline`, `buildRealismAuditReport`, `createBotanicalFoliageFactory`, `createRoadsideUndergrowthAssets`, `createPhotorealRoadPBR`, `createBiomeSplatTerrain`, `createPhysicalAutoMaterial`, `createDetailedWheelAssembly`, `createPhotorealRiderRig`).
  - **2D / 2.5D Canvas games:** import from `../../../js/gfx-2d-realism.js` (and optional `../../../js/folio-fx.js`).
- [ ] **Machine-Verifiable Telemetry (`3D`):** Expose `window.__GAME__.getRealismAudit()` (or `window.__GA__.getRealismAudit()`) backed by `buildRealismAuditReport(...)` returning **`score === 10`** and all applicable **6 v2 booleans `true`** (`ssaoActive`, `fxaaActive`, `depthTextureActive`, `physicalClearcoat`, `botanicalFoliage`, `splatTerrain`).
- [ ] **Live `FX Layers (8/8)` Toggle Drawer:** Mount `createFxToggleHud` (3D) or `create2DFxDrawer` (2D) supporting live per-layer toggling plus `All ON (After)` and `Blocky / Classic (Before)` instant toggles.
- [ ] **Procedural Offline Web Audio:** Zero external audio files; synthesized Web Audio graph with `DynamicsCompressorNode`, smooth `setTargetAtTime` ramps, mute toggle (`#btn-mute` / `M`), pause/visibility suspend, and iOS Safari first-gesture `AudioContext.resume()`.

---

## Gate 3 — Pro-Mobile Ergonomics & Hub Play Theatre Integration

- [ ] **Shared Landscape Runtime:** Load `../../css/landscape-mode.css` **after** `./css/style.css` and include `<script src="../../js/landscape-mode.js"></script>` (or `data-gp-mode="dpad-only"` for portrait-native adaptive games).
- [ ] **Circle D-Pad v2 Safe Margins:** On phones (`data-gp-form="phone"`), Circle D-Pad v2 auto-mounts on the left thumb cluster with safe insets **`L >= 40px, B >= 28px`** (`--gp-pad-left`, `--gp-pad-bottom`). Never override these margins tighter than the floor.
- [ ] **MOBA Action Arc Safe Margins:** Right-hand action buttons use `data-gp-arc-slot="primary | arc-1 | arc-2 | arc-3 | arc-4"` (plus optional bottom-center `data-gp-moba-util` row for 5+ action games) with **`R >= 28px, B >= 28px`** (`--gp-pad-right`, `--gp-pad-bottom`) and `>= 50px` circular targets (`76px` primary).
- [ ] **CW-90 Portrait Auto-Rotation:** On portrait-locked phones (`390×844`), the stage rotates `90° CW` into an `844×390` landscape viewport via `--gp-stage-w` / `--gp-stage-h`. Canvas sizing and pointer coordinates MUST use `window.GamesParkLandscape.getStageSize(worldEl)` and `window.GamesParkLandscape.mapPointer(canvas, clientX, clientY)`.
- [ ] **Hub Play Theatre Slim Pull-Tab Clearance:** Keep the top-center zone clear at **`top >= 24px`** across horizontal coordinates **`[430..485]`** on `915px`-wide viewports and **`[395..450]`** on `844px`-wide viewports so the Hub's floating `#theatre-float-expand` (`⋯ ▾`) tab never overlaps HUD pills or timers.
- [ ] **Zero Overlaps & Multi-Touch Safety:** Zero HUD-to-HUD or HUD-to-control bounding-box collisions across desktop, phone landscape, and CW-90 portrait; `touch-action: none` on controls; live simultaneous steer + throttle/action touch input verified without stuck keys; touch controls muted (`pointer-events: none`) whenever `body.modal-open` is set.
- [ ] **Side-Docked 3D Showcase Modal:** For 3D garage/paddock/start modals, dock the setup panel cleanly on the left so the right **`55%+`** of the viewport remains unobstructed for the live orbiting 3D showcase camera.
- [ ] **Embedded Hub Exit Bridge (`#btn-hub`):** Include `<a id="btn-hub" class="hud-btn hud-hub-btn" href="../../index.html">← Hub</a>` in the top-left HUD. When embedded inside the Hub Play Theatre iframe, `landscape-mode.js` intercepts clicks and posts `{ type: 'GAMESPARK_EXIT_TO_HUB' }` to `window.parent`.

---

## Gate 4 — Offline-First PWA, 4-Layer Save Vault & Hub Registration

- [ ] **Zero External CDNs:** No Google Fonts `<link>`, no unpkg/jsdelivr/cdnjs scripts, no remote image/audio URLs. All Three.js imports resolve locally via `../../../js/vendor/three.module.min.mjs` (or through `three-realism-suite.js`).
- [ ] **Per-Game Service Worker (`games/<slug>/sw.js`):**
  - Scoped `CACHE_PREFIX = 'gamespark-pwa-<slug>-'` and `CACHE_NAME = 'gamespark-pwa-<slug>-v1'`.
  - Complete `PRECACHE_ASSETS` listing every local HTML/CSS/JS/icon asset **plus** all parent-relative shared files (`../../css/landscape-mode.css`, `../../js/landscape-mode.js`, `../../js/pwa-install.js`, and for 3D games `../../js/three-cinema.js`, `../../js/three-realism.js`, `../../js/three-realism-suite.js`, `../../js/vendor/three.module.min.mjs`; for 2D games `../../js/gfx-2d.js`, `../../js/gfx-2d-realism.js`, and `../../js/folio-fx.js` if used).
  - **Network-First with `3000ms` `AbortController` timeout** (`networkFirstAsset`) for JS/CSS/manifest assets, Network-First for navigations, and **Cache-First** for immutable media (`MEDIA_EXT_RE`) and `three.module.min.mjs`.
  - Register via `<script defer src="../../js/pwa-install.js" data-pwa-app="<Short Title>"></script>`.
- [ ] **Valid `games/<slug>/manifest.webmanifest`:** Includes `id: "./"`, `name`, `short_name`, `description` (with Mehedi Hasan Shihab attribution), `start_url: "./index.html"`, `scope: "./"`, `display: "standalone"`, `orientation` matching `js/catalog.js` (`"landscape"` | `"portrait"` | `"any"`), `background_color`, `theme_color`, `categories: ["games", ...]`, and all 3 icons.
- [ ] **Raster PNG Icons (`sharp`-Verified):**
  - `games/<slug>/assets/icon.svg`
  - `games/<slug>/assets/icon-192.png` (`192×192`, `purpose: "any"`)
  - `games/<slug>/assets/icon-512.png` (`512×512`, `purpose: "any"`)
  - `games/<slug>/assets/icon-maskable-512.png` (`512×512`, `purpose: "maskable"`, **opaque RGB with `hasAlpha: false` / PNG colorType 2** so Android adaptive mask shapes never show transparent fringes).
- [ ] **4-Layer Durable Save Vault (`games/<slug>/js/storage.js`):**
  - Unique key `gamespark_<slug>_save_v1` normalized defensively on read/write.
  - Mirrors writes across: (1) `localStorage`, (2) IndexedDB (`gamespark_cache_v1` / store `saves`), (3) native Android WebView bridge (`window.GamesParkStorage` / `window.AndroidStorage`), and (4) live parent Hub iframe `postMessage` dispatching **both** `{ type: 'GAMESPARK_STATS_UPDATE', gameId, saveKey, key, stats }` and `{ type: 'GAMESPARK_SAVE_UPDATED', gameId, saveKey, key, save, stats }`.
- [ ] **Live `960×540` Cover JPEG:** Capture a crisp, clutter-free gameplay screenshot (no start modal, no pause menu, no broken HUD overlays) saved as `assets/covers/<slug>.jpg` at `960×540`.
- [ ] **Hub & Documentation Registration:**
  - Add catalog entry to [`../js/catalog.js`](../js/catalog.js) (matching `id`, `orientation`, `saveKey`, `coverUrl`, `url`, `genre`, `controls`, `badges`).
  - Add `./assets/covers/<slug>.jpg` to Hub [`../sw.js`](../sw.js) `PRECACHE_ASSETS` and bump Hub `CACHE_NAME`.
  - Update game counts & showcase tables in [`../index.html`](../index.html) (if hardcoded counts exist), [`../README.md`](../README.md), and [`./GAME_BEHAVIOR.md`](./GAME_BEHAVIOR.md).
- [ ] **Static PWA Verification Gate:** Run and verify **exit code `0`** (`0` missing files, `0` 404s, `0` orientation/icon failures):
  ```powershell
  node scripts/verify-pwa.mjs
  ```

---

## Gate 5 — Mandatory Multi-Round Anti-Cartoon Playwright QA Protocol

Every game must pass **all 4 verification stages** in order before sign-off. If a visual or runtime defect is found, fix the root cause and re-run the affected round.

### Stage 1 — Syntax & Headless Smoke Checks
1. Run `node --check` on every new/edited `.js` file and `games/<slug>/sw.js`.
2. Run a Node ESM physics/simulation smoke test stepping `300+` ticks across controls, collisions, scoring, lap/wave completion, and `storage.js` round-trip normalization confirming **`0` `NaN` / `Infinity` values** and deterministic state transitions.
3. Run `node scripts/verify-pwa.mjs` and confirm exit `0`.

### Stage 2 — Multi-Viewport Playwright WebGL 2.0 Runtime Matrix

Serve `GamesPark` locally over HTTP and test in Chromium/Playwright with WebGL 2.0 enabled across **all 5 required viewports**:

| # | Viewport | Device Profile | Required Checks |
| :-: | :--- | :--- | :--- |
| **1** | `1280×720` | Desktop Mouse + Keyboard | Live showcase framing (right `55%+` clear), start race/run, keyboard drive/action inputs, camera switch, `FX Layers (8/8)` toggle All ON ↔ Before ↔ All ON, pause/resume/finish flow, Save Vault write. |
| **2** | `915×412` | Android Phone Landscape (`hasTouch: true`) | Circle D-Pad v2 (`L >= 40px, B >= 28px`), MOBA Arc (`R >= 28px, B >= 28px`), `top >= 24px` clearance across `[430..485]`, `0` HUD/control overlaps, live touch response. |
| **3** | `844×390` | iPhone Landscape (`hasTouch: true`) | Circle D-Pad v2 & MOBA Arc safe margins, `top >= 24px` clearance across `[395..450]`, `0` clipped modals or text, live touch steering + action simultaneously. |
| **4** | `390×844` | iPhone Portrait CW-90 Auto-Rotation (`hasTouch: true`) | `html.gp-landscape-rotated` active, `--gp-stage-w: 844px` / `--gp-stage-h: 390px`, `GamesParkLandscape.mapPointer` accuracy, Circle D-Pad v2 & MOBA Arc geometry intact inside rotated stage. |
| **5** | `915×412` & `1280×720` | Embedded Hub Play Theatre (`index.html`) | Launch card from Hub → iframe loads cleanly → `#theatre-float-expand` (`⋯ ▾`) has zero HUD collision → `#btn-hub` fires `GAMESPARK_EXIT_TO_HUB` and closes theatre → Save Vault reflects updated stats live. |

### Stage 3 — Hard Runtime Telemetry Thresholds

| Metric | Pass Threshold |
| :--- | :--- |
| Console errors & uncaught `pageerror`s | **`0`** |
| Failed HTTP requests (`status >= 400`) | **`0`** |
| WebGL error state (`gl.getError()`) | **`0` (`glErr === 0`)** |
| Sustained frame rate (desktop `1280×720`) | **`55–60 FPS`** |
| Draw calls per frame (`getRendererStats`) | **`<= 600` draws/frame** |
| 3D Realism Audit (`getRealismAudit()`) | **`score === 10`** + all applicable **6 v2 flags `true`** (`ssaoActive`, `fxaaActive`, `depthTextureActive`, `physicalClearcoat`, `botanicalFoliage`, `splatTerrain`) |
| Mobile HUD / control bounding-box overlaps | **`0`** |

### Stage 4 — Mandatory Visual Anti-Cartoon Screenshot Audit

Capture and visually inspect screenshots from **Garage/Showcase**, **Mid-Action Gameplay**, **Close-Up Hero/Road/Foliage**, **Phone Landscape (`915×412`)**, and **CW-90 Portrait (`390×844`)**. Explicitly reject and iterate if **any** of the following appears:

- Conical/spherical/blob cartoon trees or dense opaque pine pyramids lacking airy sky gaps
- Single-color shiny plastic terrain slopes or double-tiled wavy/streaked road bands
- Angular box-wedge car hulls, painted solid windshields without interiors, plain cylinder wheels without rotors/calipers, or Lego stick-figure riders
- Floating vehicles/props missing grounded Contact AO or broken shadow seams
- Over-bloomed blown-out sky/road surfaces or washed-out ambient lighting (`ambientIntensity > 0.14`)
- Sterile, spotless factory-plastic surfaces lacking `Worn Edges` patina, crevice grime, or roughness breakup, or flat shadowless high-noon lighting lacking low-sun depth separation
- Any foreground tree, pole, cloud blob, or prop blocking the camera corridor in any corner of the playfield, or dead-rigid zero-inertia camera behavior
- Clipped mobile controls, overlapping HUD badges, `#gp-pwa-banner` colliding with HUD/FX toggles, `#btn-hub` blocked beneath modals, or `#theatre-float-expand` colliding with top-center HUD elements
- Missing **Mehedi Hasan Shihab** `.dev-watermark` or `.dev-credit` attribution
