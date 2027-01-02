# GamesPark — AI Agent & Engineering Rules

Authoritative repository rules for **MHS Arcade · GamesPark**. Every AI coding agent working inside `GamesPark` **must** read and enforce these rules automatically for **every** new game (`#47+`), visual upgrade, engine change, or Hub update—without waiting for the user to repeat them.

---

## 1. Mandatory Pre-Build Reading

Before writing code for any new game or visual/UI upgrade, read and strictly apply:

1. **[`docs/REALISM_STANDARDS.md`](./docs/REALISM_STANDARDS.md)** — Universal 10-point realism specification, numeric PBR/lighting budgets, **Hard Anti-Cartoon Rejection Rules**, 2D/2.5D realism equivalents, and the `getRealismAudit()` JSON contract.
2. **[`docs/GRAPHICS_AND_VFX_GUIDE.md`](./docs/GRAPHICS_AND_VFX_GUIDE.md)** — Unified HDR render pipeline (DepthTexture SSAO, FXAA 3.11, Aerial Perspective, Kawase Bloom, Radial Motion Blur, ACES Filmic), verified API exports across all shared JS modules, zero-GC VFX pooling, 60 FPS budgets, and procedural Web Audio architecture.
3. **[`docs/NEW_GAME_CONTRACT.md`](./docs/NEW_GAME_CONTRACT.md)** — Step-by-step build, attribution, Pro-Mobile, offline PWA, Save Vault, Hub registration, and multi-round Playwright QA contract.
4. **[`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md)** & **[`docs/DESIGN.md`](./docs/DESIGN.md)** — Platform topology, dual-scope Service Workers, Play Theatre iframe protocol, `v5 shihabCV` theme tokens, and Pro-Mobile ergonomics.

---

## 2. Realism First — Reuse Shared Engines & Hard-Ban Cartoon Artifacts

- **3D WebGL Games:** Always build on [`js/three-realism-suite.js`](./js/three-realism-suite.js) (offline Three.js r170). Never reinvent flat materials or single-pass non-graded renders.
  - Use `createRealismPostPipeline` (HDR `HalfFloatType` + WebGL2 `DepthTexture` 8-tap spiral SSAO + Subpixel FXAA 3.11 + Depth Aerial Perspective + 2-pass Kawase Bloom w/ `6.0` radiance clamp & daylight threshold `1.28–1.42` + Velocity Radial Motion Blur + ACES Filmic grade).
  - Use `buildBiomeHdriEnvironment`, `createShadowSunRig` (`ambientIntensity <= 0.14`, `PCFSoftShadowMap`), `createDirectionalPlanarManager` (`<= 1` mirror pass/frame), `createGroundedContactAo`, `createTireVfxPool`, and `createVolumetricHeadlightRig`.
  - Use v2 photoreal asset factories: `createBotanicalFoliageFactory`, `createRoadsideUndergrowthAssets`, `createPhotorealRoadPBR` (`repeatY: 1`), `createBiomeSplatTerrain` (`roughness 0.92–0.98`), `createPhysicalAutoMaterial` (`MeshPhysicalMaterial` clearcoat `1.0`, smoked Fresnel glass `ior: 1.52`), `createDetailedWheelAssembly` (lathe tires + concave rims + slotted rotors + stationary calipers), and `createPhotorealRiderRig`.
  - Expose `getRealismAudit()` via `buildRealismAuditReport(...)` passing **`score === 10`** and all applicable **6 v2 flags** (`ssaoActive`, `fxaaActive`, `depthTextureActive`, `physicalClearcoat`, `botanicalFoliage`, `splatTerrain`).
- **2D / 2.5D Canvas Games:** Always build on [`js/gfx-2d-realism.js`](./js/gfx-2d-realism.js) (`drawAtmosphericSky`, `drawPerlinSplatMountains`, `createMaterialPattern`, `drawLiveWaterReflection`, `drawWindFoliage`, `solve2DLimbIK`, `create2DClothRibbon`, `drawMotionAfterimage`, `drawUnderglowPool`, `create2DFxDrawer`) + optional [`js/folio-fx.js`](./js/folio-fx.js). Never use raw `ctx.shadowBlur`.
- **Hard Anti-Cartoon Rejection Rules (Zero Exceptions):**
  - **NO** solid `ConeGeometry` / `SphereGeometry` / `DodecahedronGeometry` trees → mandatory `512×512` alpha-cutout botanical foliage with ~45–55% airy sky gaps on pines + bark normals + roadside undergrowth.
  - **NO** flat single-color plastic slopes or double-tiled wavy roads → mandatory 4-layer matte splat terrain + `repeatY: 1` coarse basalt road PBR.
  - **NO** angular box-wedge cars, painted solid windshields, cylinder wheels, or Lego riders → mandatory lofted `MeshPhysicalMaterial` bodywork, recessed Fresnel glass cabins revealing interiors, concave rotor/caliper wheels, and sculpted riders.
  - **NO** empty void rooms/horizons or ambient washout (`ambientIntensity <= 0.14`).
  - **NO** sterile spotless factory-plastic surfaces or vague *"make it realistic"* guessing → enforce **Camera-First Scene Direction**: lock plain silhouettes/proportions first, then layer concrete camera-observable craft: **`Wet Reflections`**, **`Volumetric Fog`**, **`Low Sun, Long Shadows`** (`14°–28°` raking sun), **`Worn Edges`** (procedural edge chipping, crevice grime, rust/scuff patina & roughness breakup), **`Handheld Camera`** (spring-damped inertia, subtle breathing, dynamic banking/recoil), and cohesive **`Blue Hour` / warm-cool color scripts**.
  - **NO** runtime `PointLight` toggle shader-compile stalls (`maxDelta < 40 ms`) and **NO** trees, poles, or props entering camera sightlines across any playfield corner.
- **Live FX Drawer:** Mount `createFxToggleHud` (`FX Layers (8/8)`) or `create2DFxDrawer` with working `All ON (After)` / `Blocky (Before)` comparison.

---

## 3. Non-Negotiable Mehedi Hasan Shihab / MHS Branding

Every game must include:

- In-game `.dev-watermark` linking to `https://sshihabb007.github.io/` displaying **Mehedi Hasan Shihab**.
- Start / Garage modal `.dev-credit` (`Developed by Mehedi Hasan Shihab`).
- `manifest.webmanifest` attribution to **Mehedi Hasan Shihab (MHS Arcade · GamesPark)**.
- Authentic subtle in-world branding where appropriate (`SHIHAB 07` / `MHS 07` license plates, `M. Shihab #07` / `MHS Factory` default rider/driver identity, `MHS` circuit/garage signage).

---

## 4. Pro-Mobile Ergonomics, Offline PWA & Save Vault

- **Zero External CDNs:** 100% offline assets and procedural Web Audio synthesis (with iOS Safari first-gesture `AudioContext.resume()`).
- **Pro-Mobile (`GamesParkLandscape`):** Load `../../css/landscape-mode.css` + `../../js/landscape-mode.js`. Enforce Circle D-Pad v2 (`L >= 40px, B >= 28px`), MOBA Action Arc (`R >= 28px, B >= 28px`), CW-90 portrait rotation (`390×844` using `--gp-stage-w` & `mapPointer`), top-center clearance (`top >= 24px` for `#theatre-float-expand` across `[430..485]` on `915px` and `[395..450]` on `844px`), `#btn-hub` + `GAMESPARK_EXIT_TO_HUB`, and side-docked 3D showcase modals (`55%+` open live viewport).
- **Offline PWA & Save Vault:** Network-First `3000ms` `sw.js`, aligned `manifest.webmanifest`, `icon-192.png`, `icon-512.png`, **opaque RGB** (`hasAlpha: false`) `icon-maskable-512.png`, `gamespark_<slug>_save_v1` mirrored to `localStorage` + IndexedDB (`gamespark_cache_v1`) + Android bridge + `GAMESPARK_STATS_UPDATE` & `GAMESPARK_SAVE_UPDATED` iframe messages, live `960×540` cover JPEG, and Hub registration (`js/catalog.js`, Hub `sw.js`, `README.md`, `docs/GAME_BEHAVIOR.md`).

---

## 5. Mandatory Verification Gate Before Sign-Off

Never sign off a game or graphics change without running and passing:

1. `node --check` on every new/modified `.js` file and `sw.js` + Node ESM simulation smoke test (`0` `NaN`s).
2. `node scripts/verify-pwa.mjs` exiting **`0`** (`0` missing files, `0` 404s).
3. **Playwright WebGL 2.0 Multi-Viewport QA** across `1280×720`, `915×412`, `844×390`, `390×844` (CW-90), and Hub Play Theatre confirming:
   - `0` console/page/HTTP errors, `glErr === 0`, **`55–60 FPS`**, **`<= 600` draws/frame**, `<= 14` shadow casters/hero, `<= 1` planar pass/frame.
   - `getRealismAudit().score === 10` (+ all applicable 6 v2 flags `true`) and `0` mobile HUD/control overlaps.
4. **Visual Anti-Cartoon Screenshot Inspection:** Manually inspect captured screenshots across desktop and mobile viewports to confirm photorealistic craft before reporting done.

---

## 6. Documentation Index

| Document | Purpose |
| :--- | :--- |
| [`docs/README.md`](./docs/README.md) | Master documentation index & reading paths |
| [`docs/REALISM_STANDARDS.md`](./docs/REALISM_STANDARDS.md) | Universal 3D & 2D realism rules, anti-cartoon gates & 10-step prompt sequence |
| [`docs/GRAPHICS_AND_VFX_GUIDE.md`](./docs/GRAPHICS_AND_VFX_GUIDE.md) | Shaders, PBR, SSAO, FXAA, API tables, VFX pooling, 60 FPS budgets & Web Audio |
| [`docs/NEW_GAME_CONTRACT.md`](./docs/NEW_GAME_CONTRACT.md) | Mandatory Game `#47+` build, branding, mobile, PWA & QA checklist |
| [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) | Platform topology, 47 PWAs, Save Vault, Play Theatre & engine stack |
| [`docs/DESIGN.md`](./docs/DESIGN.md) | `v5 shihabCV` visual system & Pro-Mobile Circle D-Pad v2 / MOBA Arc spec |
| [`docs/GAME_BEHAVIOR.md`](./docs/GAME_BEHAVIOR.md) | Complete per-game mechanics, fleets, controls & QA hooks |
| [`docs/PLANNING.md`](./docs/PLANNING.md) | Release roadmap, QA matrix & maintenance workflows |
