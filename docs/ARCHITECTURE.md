# MHS Arcade · GamesPark — System Architecture

> **Related Docs:** [Documentation Index](./README.md) · [Project Rules (AGENTS.md)](../AGENTS.md) · [Realism Standards](./REALISM_STANDARDS.md) · [Graphics & VFX Guide](./GRAPHICS_AND_VFX_GUIDE.md) · [New Game Contract](./NEW_GAME_CONTRACT.md) · [Design System & Mobile UX](./DESIGN.md) · [46-Game Behavior Spec](./GAME_BEHAVIOR.md) · [Planning & QA Matrix](./PLANNING.md)

## 1. Executive Overview

**MHS Arcade · GamesPark (`v4.4.0`)** is a 100% static, zero-build, offline-first **HTML5 Canvas & 3D WebGL** Game Hub engineered with vanilla HTML5, CSS3 (`v5 shihabCV` theme tokens), Three.js `r170`, Canvas 2D, Web Audio API, and native ES Modules. It consolidates:

- **46 self-contained playable games** spanning 7 genres (`Driving`: 12, `Action`: 11, `Platformer`: 7, `Puzzle`: 6, `Metroidvania`: 5, `Endless & Flight`: 4, `Arcade Math`: 1) — uniting **16 Flagship 3D WebGL Driving, Riding, Flight, Sports, Tactical Shooter & Action-RPG titles** with **30 high-craft 2D/2.5D Canvas games** (`43` landscape + `3` adaptive `any` orientation).
- **Shared Offline 3D WebGL & 2D Realism Engine Stack** (`js/vendor/three.module.min.mjs` r170 → `js/three-cinema.js` → `js/three-realism.js` → `js/three-realism-suite.js` v2 Photorealism Core with `10` biome presets, `6` terrain splat biomes & optional `setPixelScale()` post-FX, plus `js/gfx-2d.js`, `js/gfx-2d-realism.js`, and `js/folio-fx.js`) with zero external CDNs.
- **47 independently installable Progressive Web Apps (PWAs)** — `1` Hub shell PWA (`v3.15.0`, `68` precache assets) plus `46` standalone per-game PWAs (`824` verified precache entries across `46` Network-First `3000ms` Service Workers) backed by **141 verified raster PNG icons** (`3` Hub + `138` per-game: `192×192`, `512×512`, and opaque RGB `512×512` maskable).
- **A 4-Layer Durable Save Vault** synchronizing `5` Hub preference keys and all `46` game save slots (`+1` legacy key = `52` managed keys) across synchronous `localStorage`, IndexedDB (`gamespark_cache_v1`), optional Android WebView native bridges, and real-time iframe/cross-tab messaging.
- **Built-In Fullscreen Play Theatre & Pro-Mobile Landscape Runtime** (`js/landscape-mode.js` / `css/landscape-mode.css`) delivering CW-90 portrait auto-rotation, Circle D-Pad v2, MOBA 3-Zone Action Arc, slim `20px` `#theatre-float-expand` pull-tab, and the `GAMESPARK_EXIT_TO_HUB` iframe exit bridge.
- **3 v2-signed offline Android APKs** (Android 7.0+ / API 24–35) synced from sibling Android repositories via `scripts/sync-games.mjs`.

The entire repository deploys identically with zero compilation on **GitHub Pages** (`.nojekyll` included), **XAMPP**, or any local static HTTP server (`npx serve .`, `python -m http.server`).

---

## 2. High-Level System Architecture

```mermaid
flowchart TD
  USER["Player Device\n(Desktop · Tablet · iPhone · Android)"]

  subgraph HUB["GamesPark Hub Shell (Scope: ./)"]
    HTML["index.html + css/style.css\n(v5 shihabCV Dark & Light UI)"]
    APP["js/app.js\n(Spotlight, 10 Filters, Search, Modals, Theatre)"]
    CAT["js/catalog.js\n(46-Game Registry & Progress Readers)"]
    VAULT["js/save-vault.js\n(Merge Engine, Backup Export/Import)"]
    PWAJS["js/pwa-install.js\n(Shared SW Registrar, GFX Quality & Haptics)"]
    HUBSW["sw.js (gamespark-hub-static-v3.15.0)\n68 Precache Assets · Network-First 3000ms\nBypasses ./games/* & .apk"]
  end

  subgraph SHARED["Shared Offline 3D WebGL, 2D Realism & Mobile Engines"]
    THREE["js/vendor/three.module.min.mjs (Three.js r170)\n-> three-cinema.js -> three-realism.js\n-> three-realism-suite.js (v2 Photorealism Core)"]
    GFX2D["js/gfx-2d.js -> js/gfx-2d-realism.js\n+ js/folio-fx.js (WebGL2 Atmospheric Lens)"]
    LAND["js/landscape-mode.js + css/landscape-mode.css\n(CW-90 Stage, Circle D-Pad v2, MOBA Arc, Exit Bridge)"]
  end

  subgraph GAMES["46 Standalone Game PWAs (Scope: ./games/{slug}/)"]
    IFRAME["#theatre-iframe OR Direct Full Tab / Home-Screen PWA"]
    GENGINE["16 3D WebGL + 30 2D/2.5D Canvas Engines\n(60 Hz Loop, Procedural Web Audio, FX Layers 8/8)"]
    GSTORE["games/{slug}/js/storage.js\n(4-Layer Persistence Helper)"]
    GSW["games/{slug}/sw.js\n(46 Network-First 3000ms SWs · 824 Precache Entries)"]
  end

  subgraph PERSIST["4-Layer Persistence Backends (52 Managed Keys)"]
    LS["Layer 1: localStorage\n(Sync instant reads/writes)"]
    IDB["Layer 2: IndexedDB\n(gamespark_cache_v1 / saves)"]
    APKBRIDGE["Layer 3: Native Android Bridge\n(GamesParkStorage / AndroidStorage)"]
    MSG["Layer 4: Live Sync & Theatre Bus\n(GAMESPARK_STATS_UPDATE / SAVE_UPDATED / EXIT_TO_HUB)"]
  end

  USER --> HTML
  HTML --> APP
  APP --> CAT
  APP --> VAULT
  HTML --> PWAJS
  PWAJS --> HUBSW

  APP -- "Launch ./games/{slug}/index.html" --> IFRAME
  IFRAME --> GENGINE
  GENGINE --> THREE
  GENGINE --> GFX2D
  GENGINE --> LAND
  GENGINE --> GSTORE
  IFRAME --> PWAJS
  PWAJS --> GSW

  VAULT <--> LS
  VAULT <--> IDB
  VAULT <--> APKBRIDGE
  GSTORE <--> LS
  GSTORE <--> IDB
  GSTORE <--> APKBRIDGE
  GSTORE -- "postMessage()" --> MSG
  LAND -- "GAMESPARK_EXIT_TO_HUB / LANDSCAPE_STATE" --> MSG
  MSG -- "Live dashboard & Theatre control" --> APP
```

---

## 3. Repository Directory Topology

Every file listed below corresponds directly to the live workspace under `GamesPark/`:

```text
GamesPark/
├── .nojekyll                         # Prevents GitHub Pages Jekyll filtering
├── .github/
│   └── workflows/
│       └── release.yml               # Tag-triggered CI: syntax/manifest check, web zip, SHA-256, GitHub Release
├── AGENTS.md                         # Persistent auto-enforced realism, VFX, branding & QA rules for all future games
├── index.html                        # Semantic 46-game Hub dashboard, Play Theatre, Details & Save Vault modals
├── manifest.webmanifest              # Hub PWA manifest (window-controls-overlay, 3 PNG icons, 3 game shortcuts)
├── sw.js                             # Hub offline SW (gamespark-hub-static-v3.15.0, 68 precache assets, NF 3000ms)
├── README.md                         # Player-facing showcase, 46-game tables, self-hosting & docs hub
├── CHANGELOG.md                      # Chronological release notes
├── css/
│   ├── style.css                     # v5 shihabCV Dark & Warm Light tokens, responsive grids, Play Theatre pull-tab
│   └── landscape-mode.css            # Shared CW-90 rotation, Circle D-Pad v2, MOBA 3-Zone Action Arc & safe margins
├── js/
│   ├── catalog.js                    # Single source of truth for all 46 games, orientations, saveKeys & progress readers
│   ├── save-vault.js                 # 4-layer cache reconciliation, non-destructive merge engine & JSON backup
│   ├── app.js                        # Dashboard state, spotlight swipe, 10 filter pills, Theatre bridge & Vault
│   ├── pwa-install.js                # Shared SW registrar, Install Guide, global GamesParkHaptics & GamesParkGraphics
│   ├── landscape-mode.js             # Shared horizontal runtime (orientation lock, CW-90, Circle D-Pad v2, MOBA Arc, Exit)
│   ├── three-cinema.js               # Base 3D cinema renderer, WebGL recovery, PBR/contact decals, volumetric beams, FX HUD
│   ├── three-realism.js              # World-space 3D realism: Perlin/Spline/Poisson, planar reflectors, water, IK, suspension
│   ├── three-realism-suite.js        # v2 Photorealism Core (40 exports, 10 biomes, 6 terrain splats, setPixelScale)
│   ├── gfx-2d.js                     # Shared 2D cinema FX & anti-lag helpers (pre-baked glow sprites, DPR capping, patterns)
│   ├── gfx-2d-realism.js             # Shared 2.5D Canvas realism toolkit (splat parallax, 2D IK, Verlet cloth, water reflections)
│   ├── folio-fx.js                   # Optional WebGL2 atmospheric shader overlay lens for 2D/2.5D games
│   └── vendor/
│       └── three.module.min.mjs      # Offline vendored Three.js r170 ES Module (zero external CDN; cached Cache-First)
├── assets/
│   ├── hub-icon.svg                  # Vector source emblem
│   ├── hub-icon.png                  # Legacy 512×512 PNG emblem
│   ├── hub-icon-192.png              # Hub PWA 192×192 PNG icon (purpose: any)
│   ├── hub-icon-512.png              # Hub PWA 512×512 PNG icon (purpose: any)
│   ├── hub-icon-maskable-512.png     # Hub PWA 512×512 opaque RGB maskable PNG (~14% safe-zone on #070B14)
│   └── covers/                       # 46 live 960×540 16:9 gameplay JPEG captures (<slug>.jpg)
├── games/                            # 46 standalone HTML5/3D WebGL game bundles & PWAs
│   ├── <3d-game-slug>/               # 16 Flagship 3D WebGL titles (#31-#46):
│   │   ├── index.html                #   PWA head, viewport-fit=cover, canvas, side-docked Garage/Hangar modal, FX HUD anchor
│   │   ├── manifest.webmanifest      #   Per-game standalone PWA manifest (scope "./", orientation "landscape", 3 PNGs)
│   │   ├── sw.js                     #   Network-First 3000ms SW precaching local bundle + shared 3D/mobile runtimes
│   │   ├── assets/                   #   icon.svg + icon-192.png, icon-512.png, opaque RGB icon-maskable-512.png
│   │   ├── css/style.css             #   100dvh layout, side-docked showcase modal, top-center pull-tab clearance
│   │   └── js/                       #   World/route/archipelago/sanctuary, vehicles/jets/characters, physics, audio, storage, main
│   ├── ladakh-rider/                 #   #40 Ladakh Rider: Himalayan Pass (6 bikes, 5 Manali–Leh sectors, 'ladakh-pass' biome)
│   ├── skyfront-tomcat/              #   #41 Skyfront Tomcat: Island Strike (4 jets, 3D cockpit, optional setPixelScale retro FX)
│   ├── kiro-chosen-soul/             #   #42 Kiro: The Chosen Soul (Sky Sanctuary + 'abyss-sanctum' Abyss Guardian Action-RPG)
│   ├── apex-climb-3d/                #   #43 Apex Climb: 3D Hill Physics (5 coilover climbers, 4 streaming biomes, MHS Garage)
│   ├── bicycle-kicks/                #   #44 Bicycle Kicks: Sunset Pitch (3v3/4v4 Mediterranean park soccer, 3 ToDs, Local 2P)
│   ├── ruckade-killhouse/            #   #45 Ruckade: Killhouse Protocol (4 firearms, destructible kill-house, ragdolls, window.__RUCKADE__)
│   ├── skybreakers-armada/           #   #46 Skybreakers: Dieselpunk Armada (3 warplanes, 24 destructibles, 78m Leviathan, window.__SKYBREAKERS__)
│   ├── <standard-2d-slug>/           # 29 modular 2D/2.5D Canvas titles:
│   │   ├── index.html, manifest.webmanifest, sw.js, assets/icon-*.png, css/style.css, js/*.js
│   └── dhaka-999/                    # Modular subfolder layout synced from sibling CarAmbu Android project:
│       ├── index.html, manifest.webmanifest, sw.js, assets/icon-*.png, styles/main.css, src/**
├── downloads/                        # Signed offline Android APKs (v2-signed, API 24–35)
│   ├── SuperMario-v1.0.0.apk         #   2.57 MB (2,690,302 B) · com.supermario.prism
│   ├── SpaceShootMath-v1.0.0.apk     #   2.67 MB (2,797,486 B) · com.spaceshootmath.game
│   └── Dhaka999-AmbulanceRush.apk    #   0.17 MB (178,583 B)   · com.carambu.dhaka999
├── scripts/
│   ├── sync-games.mjs                # Syncs 3 Android-backed originals + APKs from sibling repos (strips keys/.git)
│   └── verify-pwa.mjs                # Static verifier for Hub + all 46 games (33 checks: manifests, icons, SW precaches)
└── docs/
    ├── README.md                     # Master documentation index & reading paths
    ├── REALISM_STANDARDS.md          # Universal 3D & 2D realism + Anti-Cartoon specification
    ├── GRAPHICS_AND_VFX_GUIDE.md     # Complete shader, PBR, SSAO, FXAA, VFX & Web Audio engineering manual
    ├── NEW_GAME_CONTRACT.md          # Mandatory checklist & QA gates for Game #47+
    ├── ARCHITECTURE.md               # This system architecture specification
    ├── DESIGN.md                     # v5 shihabCV design tokens, Pro-Mobile Circle D-Pad v2 & MOBA Arc spec
    ├── GAME_BEHAVIOR.md              # Complete 46-game rules, mechanics, controls & QA hooks
    └── PLANNING.md                   # Release history (v1–v4.4), roadmap, QA matrix & Game #47+ handoff
```

### 3.1 Path Isolation Rule & Sanctioned Parent-Relative Imports

Each game bundle under `games/<slug>/` is self-contained for all game-specific logic, styles, icons, and save storage. The **only** sanctioned parent-relative references are shared platform runtimes and libraries — and **every imported parent file MUST be explicitly listed in that game's `sw.js` `PRECACHE_ASSETS` array** so standalone offline PWAs boot with zero 404s:

1. **Universal Hub & PWA Runtime (all `46` games):**
   - `../../js/pwa-install.js` — zero-dependency SW registrar, Install Guide modal, global `GamesParkHaptics`, and global `GamesParkGraphics` quality switcher.
   - `../../index.html` — standalone `← Hub` navigation link (intercepted via `GAMESPARK_EXIT_TO_HUB` when embedded in the Hub Play Theatre).
2. **Pro-Mobile Landscape & Touch Runtime (all `46` games — `43` landscape + `3` `dpad-only` adaptive):**
   - `../../js/landscape-mode.js` and `../../css/landscape-mode.css` — CW-90 auto-rotation, Circle D-Pad v2, MOBA 3-Zone Action Arc, and embedded Hub exit bridge.
3. **Shared 3D WebGL Engine Stack (all `16` 3D games & all future 3D titles):**
   - `../../js/vendor/three.module.min.mjs` (offline Three.js `r170`)
   - `../../js/three-cinema.js`
   - `../../js/three-realism.js`
   - `../../js/three-realism-suite.js` (`v2` Photorealism Core — used by all `12` v2 flagships: `alpine-moto-sim`, `micro-turbo-gp`, `horizon-autumn-gt`, `road-rash-outlaws`, `apex-gp-superbike`, `ladakh-rider`, `skyfront-tomcat`, `kiro-chosen-soul`, `apex-climb-3d`, `bicycle-kicks`, `ruckade-killhouse`, `skybreakers-armada`, and mandatory for all new `#47+` 3D titles)
4. **Shared 2D / 2.5D Realism Engine Stack (opt-in / mandatory for future `#47+` 2D titles):**
   - `../../js/gfx-2d.js`, `../../js/gfx-2d-realism.js`, and optional `../../js/folio-fx.js`

---

## 4. Shared 3D WebGL & 2D Realism Engine Stack

To keep GamesPark 100% offline, zero-build, and visually cohesive without duplicating shader pipelines across 46 games, all shared rendering, physics, PBR material, and VFX capabilities live in layered ES modules under `js/`:

```mermaid
flowchart LR
  subgraph STACK3D["3D WebGL Photorealism Stack"]
    V["js/vendor/three.module.min.mjs\n(Offline Three.js r170)"]
    CIN["js/three-cinema.js\n(Renderer, Recovery, Quality,\nContact Decals, FX HUD)"]
    REAL3D["js/three-realism.js\n(Perlin/Spline/Poisson, Planar,\nWater, IK, Scarf, Suspension)"]
    SUITE["js/three-realism-suite.js\n(v2 Core · 40 Exports:\nDepth SSAO, FXAA 3.11, setPixelScale,\n10 Biomes, Foliage, Splat Terrain)"]
    V --> CIN --> REAL3D --> SUITE
  end

  subgraph STACK2D["2D / 2.5D Canvas Realism Stack"]
    G2D["js/gfx-2d.js\n(Pre-Baked Glows, Patterns,\nDPR Cap, Contact Shadows)"]
    G2DR["js/gfx-2d-realism.js\n(Perlin Parallax, Water Strips,\n2D IK, Verlet Cloth, Grade)"]
    FOLIO["js/folio-fx.js\n(Optional WebGL2 Lens Overlay)"]
    G2D --> G2DR
    G2DR -. "Optional atmospheric pass" .-> FOLIO
  end

  G3["16 Flagship 3D Games + Future 3D #47+"] --> SUITE
  G2["30 2D/2.5D Games + Future 2D #47+"] --> G2DR
```

### 4.1 3D WebGL Layered Architecture (`r170` → `v2` Photorealism Core)

| Module | Layer Role | Key Capabilities & Exports |
| :--- | :--- | :--- |
| **`js/vendor/three.module.min.mjs`** | Vendored WebGL Core | Offline Three.js `r170` ES module; zero CDN requests; matched by `IMMUTABLE_VENDOR_RE` for instant `Cache-First` loading across Hub & game SWs. |
| **`js/three-cinema.js`** | Base Cinema Runtime | `createCinemaRenderer` (ACES Filmic + `SRGBColorSpace` + `PCFSoftShadowMap`), `bindWebGLRecovery`, `getQualityProfile` (linked to `window.GamesParkGraphics`), `createProceduralPBR`, `createContactShadowDecal`, `createEmissiveHalo`, `createVolumetricBeam`, `createFxToggleHud` (`FX Layers (8/8)` collapsible drawer), and `createLicensePlateTexture`. |
| **`js/three-realism.js`** | World-Space Simulation & Realism | `PerlinNoise2D`, `SplineRoad`, `PoissonDisk2D`, `createSplatTerrainMaterial`, `createPlanarReflector`, `WaterRippleGrid`, `createWaterShaderMaterial`, `applyWindShader`, `createAtmosphericSkyDome`, `createVolumetricCloudLayer`, `createSelectiveBloomPass`, `RallySuspension4W`, `solveTwoBoneIK`, `createWindScarf`, and `WorldChunkStreamer`. |
| **`js/three-realism-suite.js`** | **`v2` Photorealism Core (`40` total exports)** | Unifies `22` direct v2 builders + `18` curated re-exports into one backwards-compatible import: `createRealismPostPipeline` (`HalfFloatType` HDR RT + hardware `DepthTexture` 8-tap spiral SSAO + 2-pass Kawase Bloom + Depth Aerial Perspective + Speed/Drift Radial Motion Blur + ACES Split-Tone Grade + Subpixel FXAA 3.11 + optional `uPixelScale` / `setPixelScale(scale)` post-ACES retro-pixel quantization + `getStatus()` alias + WebGL1 fallback), `createGaussianSobelPBR` (`PBR_PRESET_NAMES`, 15), `buildBiomeHdriEnvironment` (`BIOME_PRESET_NAMES`, **10** — including additive `'ladakh-pass'` & `'abyss-sanctum'` plus `fogColor`/`fogDensity` getters), `createShadowSunRig` (optional `preset`/`biome` lighting defaults), `createDirectionalPlanarManager` (`<= 1` active mirror pass/frame), `createTireVfxPool`, `createVolumetricHeadlightRig`, `createGroundedContactAo`, `createBotanicalFoliageFactory` (`BOTANICAL_SPECIES_NAMES`, 5), `createRoadsideUndergrowthAssets` (`6` biomes incl. `'ladakh-pass'` & `'abyss-sanctum'`), `createPhotorealRoadPBR` (`PHOTOREAL_ROAD_STYLES`, 5), `createBiomeSplatTerrain` (`TERRAIN_BIOME_NAMES`, **6** incl. `'ladakh-pass'` & `'abyss-sanctum'`), `createPhysicalAutoMaterial` (`PHYSICAL_AUTO_KINDS`, 5), `createDetailedWheelAssembly`, `createPhotorealRiderRig`, and `buildRealismAuditReport`. |

### 4.2 2D / 2.5D Canvas Realism Stack

| Module | Layer Role | Key Capabilities |
| :--- | :--- | :--- |
| **`js/gfx-2d.js`** | High-FPS 2D FX Core | Replaces slow `shadowBlur`/`ctx.filter` calls with cached radial glow sprites (`getGlowSprite`), procedural surface patterns, grounded contact shadows (`drawContactShadow`), volumetric cones, batched rain, and quality-tier DPR capping (`getEffectiveDpr`, `onQualityChange`). |
| **`js/gfx-2d-realism.js`** | 2.5D Realism Toolkit | Re-exports `gfx-2d.js` and adds `MATERIAL_KINDS` (`9` procedural materials), `SKY_PRESETS` (`5` atmospheric sky grades + crepuscular rays), Perlin parallax terrains, live water reflection strips, analytical 2D two-bone limb IK, Verlet cloth ribbons, motion afterimages, and cinematic grading. |
| **`js/folio-fx.js`** | Atmospheric WebGL2 Overlay | Zero-dependency WebGL2 full-screen shader lens runtime for rain/fog/aurora/noir atmospheric overlays on compatible 2D/2.5D titles. |

> **Deep Engineering Study:** For complete GLSL pass diagrams, parameter tables for all `40` `three-realism-suite.js` exports, zero-GC instanced pooling, draw-call budgets, and procedural Web Audio architecture, see **[GRAPHICS_AND_VFX_GUIDE.md](./GRAPHICS_AND_VFX_GUIDE.md)** and **[REALISM_STANDARDS.md](./REALISM_STANDARDS.md)**.

---

## 5. Dual-Scope 47-PWA Architecture & Network-First (`3000ms`) Service Workers

GamesPark lets players install either the **entire 46-game Hub** (`./index.html`) or **any single game individually** (`./games/<slug>/index.html?install=1`) as an independent full-screen Home Screen app on Android, iOS Safari, or Desktop Chromium.

### 5.1 Scope Isolation & Network-First (`3000ms`) Strategy

Browsers resolve Service Worker control by longest matching scope prefix. Both the Hub SW and all `46` per-game SWs run **Network-First with a `3000ms` `AbortController` timeout** (`fetchWithTimeout(request, 3000)` with `cache: 'no-cache'`) for code/CSS/JSON so online players never get stuck on stale JS builds, while slow or offline devices fall back seamlessly to Cache Storage:

1. **Hub Service Worker (`sw.js`, scope `./`):**
   - Cache name: `gamespark-hub-static-v3.15.0` (`CACHE_PREFIX = 'gamespark-hub-static-'`).
   - Precaches **68 verified Hub assets**: `./`, `./index.html`, `./manifest.webmanifest`, `./css/{style,landscape-mode}.css`, `./js/{app,catalog,save-vault,pwa-install,landscape-mode,gfx-2d,gfx-2d-realism,folio-fx,three-cinema,three-realism,three-realism-suite}.js`, `./js/vendor/three.module.min.mjs`, all `5` Hub icon files (`hub-icon.{png,svg}`, `hub-icon-{192,512,maskable-512}.png`), and all `46` `assets/covers/<slug>.jpg` captures.
   - **Strict fetch bypasses (`sw.js`):**
     - `relPath.startsWith('games/')` → bypassed (delegated to each game's own scoped SW).
     - `relPath === 'sw.js' || relPath.endsWith('/sw.js')` → bypassed (prevents SW self-caching).
     - `url.pathname.toLowerCase().endsWith('.apk')` → bypassed (prevents caching multi-MB APK binaries in Cache Storage).
     - Cross-origin requests & non-`GET` methods → bypassed.
   - **Caching strategies for Hub assets:**
     - HTML navigations (`mode === 'navigate'` / `destination === 'document'`): **Network-First** with `ignoreSearch` cache fallback → `./index.html` → `./` → `503` offline text response.
     - Media (`MEDIA_EXT_RE`) & immutable vendor Three.js (`IMMUTABLE_VENDOR_RE` matching `three.module.min.mjs`): **Cache-First** with network fill.
     - JS/CSS/JSON: **Network-First (`3000ms` timeout)** with instant cache fallback on timeout or offline error.

2. **Per-Game Service Workers (`games/<slug>/sw.js`, scope `./games/<slug>/`):**
   - All **46/46 games** run a dedicated scoped SW (`CACHE_PREFIX = 'gamespark-pwa-<slug>-'`) totaling **824 verified precache entries** (`0` missing paths, verified by `scripts/verify-pwa.mjs`).
   - Every game's `PRECACHE_ASSETS` includes `./`, `./index.html`, `./manifest.webmanifest`, `../../js/pwa-install.js`, `../../css/landscape-mode.css`, `../../js/landscape-mode.js`, all `3` raster PNG icons (`assets/icon-192.png`, `icon-512.png`, opaque RGB `icon-maskable-512.png`), all local JS/CSS assets, and (for 3D games) the exact shared 3D modules (`three.module.min.mjs`, `three-cinema.js`, `three-realism.js`, `three-realism-suite.js`).
   - Uses **Network-First** for navigations with `ignoreSearch: true` (so standalone `?install=1` deep-links boot offline), **Cache-First** for media & immutable `three.module.min.mjs`, and **Network-First (`3000ms` timeout)** for all game JS/CSS/JSON files.
   - Cleans up older `CACHE_PREFIX` versions on `activate` with `skipWaiting()` + `clients.claim()` and supports `SKIP_WAITING` messages.

### 5.2 Shared Zero-Dependency Runtime (`js/pwa-install.js`)

Loaded with `defer` by both `index.html` (`data-pwa-hub="true"`) and all `46` `games/<slug>/index.html` files (`data-pwa-app="<Game Title>"`), `js/pwa-install.js` provides:

- **Safe SW Registration:** Registers `./sw.js` (`scope: './'`) only on `https:` or `http:` localhost; silently skips `file://` and restricted WebViews.
- **Context Detection:** Suppresses floating install banners inside `#theatre-iframe` (`window.self !== window.top`), honors standalone detection (`display-mode: standalone | window-controls-overlay | fullscreen`), and forces the compact install pill on `?install=1`.
- **Native + Fallback Install UX:** Stashes `beforeinstallprompt` or opens the `v5 shihabCV`-themed tabbed `#gp-pwa-modal` (`Android`, `iOS Safari`, `Desktop`) via `window.GamesParkPWA`.
- **Global Haptics & Graphics Quality Controllers:** Exposes `window.GamesParkHaptics` (`mhs_arcade_haptics_v1`) and `window.GamesParkGraphics` (`mhs_arcade_quality_v1` — `GFX: AUTO` / `HIGH` / `MED` / `ECO` tier profiles), keeping Hub topbar, Play Theatre controls, and embedded iframes synchronized live via `GAMESPARK_HAPTICS_CHANGE` and `GAMESPARK_QUALITY_CHANGE`.

```mermaid
sequenceDiagram
  actor Player
  participant Hub as Hub Card / Details / Theatre
  participant Game as games/{slug}/index.html?install=1
  participant PWA as js/pwa-install.js
  participant SW as games/{slug}/sw.js

  Player->>Hub: Clicks "Install" / "Install Shortcut"
  Hub->>Game: Opens new tab (window.self === window.top)
  Game->>PWA: Loads deferred script (data-pwa-app="{Title}")
  PWA->>SW: navigator.serviceWorker.register('./sw.js', { scope: './' })
  SW-->>PWA: Precaches game bundle + shared 3D/mobile runtimes (Network-First 3000ms)
  PWA-->>Player: Mounts floating install pill (respects safe-area insets)
  Player->>PWA: Taps "Install" button
  alt Chromium Android / Desktop (beforeinstallprompt available)
    PWA->>Player: Triggers native OS install sheet (deferredPrompt.prompt)
    Player-->>PWA: Accepts -> appinstalled toast & standalone Home Screen icon
  else iOS Safari / Unsupported browser
    PWA->>Player: Opens v5-themed Install Guide modal (auto-selects iOS Safari tab)
  end
```

---

## 6. Hub Play Theatre Iframe Protocol & Standalone Game Contract

### 6.1 Play Theatre Lifecycle & Bidirectional `postMessage` Bridge (`js/app.js` ↔ `js/landscape-mode.js`)

Launching any of the 46 games from the Hero Spotlight, Game Grid, Details modal, or Save Vault opens `#theatre-modal`:

1. **Setup:** Records the game in `mhs_arcade_recent_v1` (capped at 16 entries), populates title/genre/Install Shortcut/Tab/APK toolbar links, builds the slide-out Controls drawer from `GAME_CATALOG[i].controls`, and assigns `theatreIframe.src = g.playUrl` (`allow="fullscreen; autoplay; gamepad"`).
2. **Focus & Settings Handoff:** On `iframe.onload`, calls `theatreIframe.contentWindow?.focus()` and broadcasts the active `GAMESPARK_HAPTICS_CHANGE` and `GAMESPARK_QUALITY_CHANGE` states into the iframe.
3. **Body & Watermark Hygiene:** Locks body scroll and hides the Hub corner watermark via `body:has(#theatre-modal:not([hidden])) .hub-dev-watermark { display: none !important; }` so the embedded game owns the viewport cleanly.
4. **Full-Bleed Mobile Play Theatre & Slim `20px` Pull-Tab (`#theatre-float-expand`):** On touch viewports (`.is-touch-theatre`), `.theatre-shell` expands full-bleed (`100vw × 100dvh`) and auto-collapses `.theatre-bar` into the ultra-slim `20px`-tall top-center pull-tab `.theatre-floating-hub` (`#theatre-float-expand`). When an embedded landscape game is CSS-rotated CW 90° (`data-embedded-rotated="true"`), the pull-tab docks flush against the physical right-center edge (= virtual top-center edge of the rotated stage).
5. **Embedded `← Hub` Exit Bridge (`GAMESPARK_EXIT_TO_HUB`):** On embedded mobile/tablet touch viewports (`html.gp-embedded-touch`), `js/landscape-mode.js` keeps each game's `#btn-hub` visible and intercepts its click to send `{ type: 'GAMESPARK_EXIT_TO_HUB' }` to `window.parent`. `js/app.js` receives `GAMESPARK_EXIT_TO_HUB` and calls `closeTheatre()` cleanly rather than nesting `../../index.html` inside the iframe.
6. **Clean Teardown (`closeTheatre()`):** Unlocks screen orientation (`screen.orientation.unlock()`), exits Document Fullscreen if active, resets `theatreIframe.src = 'about:blank'` (immediately halting `requestAnimationFrame` loops, WebGL contexts, and Web Audio graphs for zero background CPU/GPU drain), mirrors `saveKey` (and optional `legacySaveKey`) to IndexedDB & Android Bridge, and refreshes the Hub dashboard.

### 6.2 Bidirectional Iframe Message Contract

| Message `type` | Direction | Payload & Behavior |
| :--- | :--- | :--- |
| `GAMESPARK_EXIT_TO_HUB` | Game → Hub | Closes Play Theatre cleanly (`closeTheatre()`) from an embedded `#btn-hub` tap on mobile/tablet. |
| `GAMESPARK_LANDSCAPE_STATE` | Game → Hub | Reports `{ active, rotated, formFactor, stageWidth, stageHeight }` so Play Theatre aligns `#theatre-floating-hub` with CW-90 rotated stages. |
| `GAMESPARK_REQUEST_LANDSCAPE` | Game → Hub | Requests shell fullscreen + `screen.orientation.lock('landscape')` from the parent Theatre shell. |
| `GAMESPARK_STATS_UPDATE` | Game → Hub | Live save sync `{ gameId, saveKey, data/stats/raw }`; merges via `syncLiveUpdate()` and refreshes Hub cards & telemetry immediately. |
| `GAMESPARK_SAVE_UPDATED` | Game → Hub | Dual-broadcast save notification emitted alongside `GAMESPARK_STATS_UPDATE` by flagship 3D `storage.js` modules for external wrappers/listeners. |
| `GAMESPARK_HAPTICS_CHANGE` | Bidirectional | Syncs `{ enabled }` across Hub topbar, Play Theatre bar, and embedded game. |
| `GAMESPARK_QUALITY_CHANGE` | Bidirectional | Syncs `{ mode }` (`auto`/`high`/`medium`/`eco`) across Hub, Play Theatre, and embedded 3D/2D renderers. |

### 6.3 Deterministic Verification Contracts (`window.__GA__` & `window.__GAME__`)

- **All `46` games** expose `window.__GA__` (`version: 1`: `getState()`, `start()`, `reset()`, `status`) and semantic `data-ga-*` DOM hooks (`data-ga-ui="start|pause|resume|restart|reset"`, `data-ga-meter="score"`, etc.) for automated Playwright QA sweeps and deterministic `960×540` live cover captures.
- **All `12` Flagship 3D `v2` games (`three-realism-suite.js` v2)** additionally expose `window.__GAME__` (plus dedicated per-game debug globals such as `window.__LADAKH_RIDER__`, `window.__SKYFRONT_TOMCAT__`, `window.__KIRO_SOUL__`, `window.__APEX_CLIMB__`, `window.__BICYCLE_KICKS__`, `window.__RUCKADE__`, `window.__SKYBREAKERS__`, and `window.__GAME_DEBUG__`) with `getRealismAudit()` returning the machine-verifiable `10/10` realism score + 6 v2 boolean flags (`ssaoActive`, `fxaaActive`, `depthTextureActive`, `physicalClearcoat`, `botanicalFoliage`, `splatTerrain`) and live renderer telemetry (`drawCalls`, `triangles`, `fps`, `activePlanarPasses`).

```mermaid
sequenceDiagram
  actor Player
  participant App as Hub (js/app.js)
  participant Vault as js/save-vault.js
  participant Iframe as #theatre-iframe (Game)
  participant Land as js/landscape-mode.js
  participant GStore as Game storage.js

  Player->>App: Clicks Play / Continue on Game Card
  App->>App: recordRecent(id) + openTheatre() + collapse mobile bar to 20px pull-tab
  Iframe-->>App: iframe.onload -> focus() + sync Haptics & GFX Quality
  Land->>App: postMessage(GAMESPARK_LANDSCAPE_STATE { rotated, stageWidth, stageHeight })
  loop Active Gameplay
    Player->>Iframe: Keyboard / Mouse / Circle D-Pad v2 + MOBA Arc input
    Iframe->>GStore: Save progress, best lap/score, plays
    GStore->>GStore: Write Layer 1 (localStorage) + Layer 2 (IDB) + Layer 3 (APK Bridge)
    GStore->>App: postMessage(GAMESPARK_STATS_UPDATE + GAMESPARK_SAVE_UPDATED)
    App->>Vault: syncLiveUpdate(saveKey, payload)
    App->>App: refreshDashboard() (live score, Continue badge, metrics)
  end
  alt Tap in-game "<- Hub" button (embedded touch)
    Player->>Land: Taps #btn-hub
    Land->>App: postMessage(GAMESPARK_EXIT_TO_HUB)
  else Click Theatre "<- Hub" or press Esc
    Player->>App: Clicks #theatre-close / Esc
  end
  App->>Iframe: iframe.src = 'about:blank' (stops WebGL, rAF & audio)
  App->>Vault: mirrorKeyToCache(saveKey)
  App->>App: refreshDashboard()
```

---

## 7. 4-Layer Save Vault Persistence Architecture

Both the Hub (`js/save-vault.js`) and every standalone game (`games/<slug>/js/storage.js`, or `src/core/storage.js` in `dhaka-999`) share a unified 4-layer persistence protocol managing **52 keys** (`5` Hub preferences + `46` game keys + `1` legacy key):

| Layer | Mechanism | Store / Identifier | Role & Failure Resilience |
| :--- | :--- | :--- | :--- |
| **Layer 1** | Synchronous `localStorage` | `5` Hub pref keys + `47` game/legacy keys | Zero-latency synchronous boot paint and same-origin game state reads. |
| **Layer 2** | Asynchronous IndexedDB | DB `gamespark_cache_v1` (v1), object store `saves` | Durable mirror that automatically restores wiped or stale `localStorage` on boot/resume. |
| **Layer 3** | Native Android WebView Bridge *(optional)* | `window.GamesParkStorage` or `window.AndroidStorage` (`getItem`/`setItem`, `get`/`set`, `load`/`save`) | Persists progress directly to native Android SharedPreferences / files inside offline APK wrappers. |
| **Layer 4** | Live Cross-Context Event Bus | `window.postMessage('GAMESPARK_STATS_UPDATE')` + `window.storage` + `focus`/`visibilitychange` (80 ms debounce) | Real-time Hub updates during Play Theatre sessions, full-tab returns, and mobile app resume. |

### 7.1 Non-Destructive Reconciliation & Backup Engine (`js/save-vault.js`)

When hydrating on boot/resume (`hydrateAllFromCache()`) or importing a backup (`importAllSaves()`), `reconcileKeyValues()` and `mergeGameObjects()` never clobber higher progress:

- **Monotonic High-Water Marks (`Math.max`):** `bestScore`, `highScore`, `bestSquare`, `bestHex`, `endlessBest`, `level`, `maxLevel`, `stage`, `bestStage`, `bestWave`, `plays`, `gamesPlayed`, `totalArrows`, `bestStreak`, `lastPlayed`, `updatedAt`.
- **Set-Union Collections:** Numeric unions (`cleared[]`, `clearedLevels[]`, `clearedPages[]`, `clearedStages[]`), string unions (`unlockedSkins[]`, `mhs_arcade_favs_v1`, `mhs_arcade_recent_v1` capped at 16), and map max-merges (`bestScores{}`, `stars{}`).
- **Backup Format (`mhs-arcade-saves-v1`):** The topbar **`Saves`** modal exports `MHS-Arcade-Saves-YYYY-MM-DD.json` containing `{ schema, app, exportedAt, hub, games, raw }` and imports either structured backups or flat key-value JSON strictly filtered against the `ALL_MANAGED_KEYS_SET` allowlist.

### 7.2 Canonical Storage Key Registry (`5` Hub Keys + `46` Games)

**Hub Preferences (`HUB_PREF_KEYS` in `js/save-vault.js`):**
- `mhs_arcade_theme_v1` — `'dark'` | `'light'`
- `mhs_arcade_haptics_v1` — `'on'` | `'off'` (synced via `window.GamesParkHaptics`)
- `mhs_arcade_quality_v1` — `'auto'` | `'high'` | `'medium'` | `'eco'` (synced via `window.GamesParkGraphics`)
- `mhs_arcade_favs_v1` — JSON array of favorite game slugs
- `mhs_arcade_recent_v1` — JSON array of up to 16 recently launched game slugs

**All 46 Game Save Keys (`js/catalog.js`):**

| # | Slug | Genre | Orientation | Save Key | Legacy / Special Fields | Progress Unit |
| :-: | :--- | :--- | :---: | :--- | :--- | :--- |
| 1 | `alpine-moto-sim` | 3D Moto Sim | `landscape` | `gamespark_alpine_moto_save_v1` | `bestLapMs`, `totalKm`, `bikeId`, `gearbox`, `assists` | `Mode 1/3`..`3/3` |
| 2 | `micro-turbo-gp` | 3D Toy Racer | `landscape` | `gamespark_micro_turbo_save_v1` | `makeSaveReader` + GP trophies/stunt bests | `Track 1/3`..`3/3` |
| 3 | `horizon-autumn-gt` | 3D Open-Road GT | `landscape` | `gamespark_horizon_autumn_save_v1` | `makeSaveReader` + GT cars/plates/skill chains | `Zone 1/4`..`4/4` |
| 4 | `road-rash-outlaws` | 3D Moto Combat | `landscape` | `gamespark_road_rash_save_v1` | `makeSaveReader` + Bike Shop cash/unlocks | `Track 1/5`..`5/5` |
| 5 | `apex-gp-superbike` | 3D Grand Prix | `landscape` | `gamespark_apex_gp_save_v1` | `makeSaveReader` + lap records/liveries/TCS | `Circuit 1/3`..`3/3` |
| 6 | `fury-gauntlet` | 3D Combat Racing | `landscape` | `gamespark_fury_gauntlet_save_v1` | `makeSaveReader` + 8 war-rigs/canyon records | `Zone 1/5`..`5/5` |
| 7 | `night-highway-racing` | 3D Racing | `landscape` | `gamespark_night_highway_racing_save_v1` | `makeSaveReader` + body kits/neon/circuits | `Circuit 1/3`..`3/3` |
| 8 | `rainy-forest-offroad` | 3D Off-Road | `landscape` | `gamespark_rainy_forest_offroad_save_v1` | `makeSaveReader` + checkpoints/diff-lock runs | `Stage 1/5`..`5/5` |
| 9 | `dhaka-rain-moto` | 3D Moto Ride | `landscape` | `gamespark_dhaka_rain_moto_save_v1` | `makeSaveReader` + EN/বাংলা corridor saves | `Corridor 1/5`..`5/5` |
| 10 | `super-mario` | Platformer | `landscape` | `supermario_prism_save_v1` | `cleared[]` (0..7), `worldIndex`, `bestScore` | `World 1-1`..`World 6-1` |
| 11 | `space-shoot-math` | Arcade Math | `any` | `gamespark_space_shoot_math_save_v1` | Legacy `spaceshootmath_best_v1`, `mode`, `wave` | `Wave N` / `Endless` |
| 12 | `dhaka-999` | Driving | `landscape` | `dhaka999_n3_save_v1` | `bestScores{}`, `stars{}`, `endlessBest`, `currentStageId` | `Zone 1..7` / `Endless` |
| 13 | `block-buster` | Puzzle | `any` | `blockbuster_hexsq_save_v1` | `bestSquare`, `bestHex`, `unlockedSkins[]`, live mid-board | `Square/Hex · Lv.N` |
| 14 | `color-arrow-escape` | Puzzle | `any` | `colorarrow_escape_save_v1` | `clearedLevels[]`, `maxLevel`, `totalArrows`, live board | `Level N` (50+ Mazes) |
| 15 | `lost-crown` | Metroidvania | `landscape` | `gamespark_lost_crown_save_v1` | `makeSaveReader` unified schema | `Stage 1/3`..`3/3` |
| 16 | `cannoli-fury` | Action | `landscape` | `gamespark_cannoli_fury_save_v1` | `makeSaveReader` unified schema | `Stage 1/3`..`3/3` |
| 17 | `neon-rage` | Action | `landscape` | `gamespark_neon_rage_save_v1` | `makeSaveReader` unified schema | `Stage 1/3`..`3/3` |
| 18 | `yomi-blade` | Action | `landscape` | `gamespark_yomi_blade_save_v1` | `makeSaveReader` unified schema | `Act 1/3`..`3/3` |
| 19 | `shank-fury` | Action | `landscape` | `gamespark_shank_fury_save_v1` | `makeSaveReader` unified schema | `Stage 1/3`..`3/3` |
| 20 | `little-orpheus` | Platformer | `landscape` | `gamespark_little_orpheus_save_v1` | `makeSaveReader` unified schema | `Act 1/3`..`3/3` |
| 21 | `unruly-heroes` | Action | `landscape` | `gamespark_unruly_heroes_save_v1` | `makeSaveReader` unified schema | `Stage 1/3`..`3/3` |
| 22 | `oddmar-viking` | Platformer | `landscape` | `gamespark_oddmar_viking_save_v1` | `makeSaveReader` unified schema | `Stage 1/3`..`3/3` |
| 23 | `huntdown-cyber` | Action | `landscape` | `gamespark_huntdown_cyber_save_v1` | `makeSaveReader` unified schema | `Sector 1/3`..`3/3` |
| 24 | `leos-fortune` | Platformer | `landscape` | `gamespark_leos_fortune_save_v1` | `makeSaveReader` unified schema | `Stage 1/3`..`3/3` |
| 25 | `dead-cells-crypt` | Metroidvania | `landscape` | `gamespark_dead_cells_crypt_save_v1` | `makeSaveReader` unified schema | `Biome 1/4`..`4/4` |
| 26 | `teslagrad-spark` | Puzzle | `landscape` | `gamespark_teslagrad_spark_save_v1` | `makeSaveReader` unified schema | `Floor 1/4`..`4/4` |
| 27 | `gris-bloom` | Platformer | `landscape` | `gamespark_gris_bloom_save_v1` | `makeSaveReader` unified schema | `Chapter 1/4`..`4/4` |
| 28 | `never-alone` | Platformer | `landscape` | `gamespark_never_alone_save_v1` | `makeSaveReader` unified schema | `Chapter 1/4`..`4/4` |
| 29 | `lost-words` | Puzzle | `landscape` | `gamespark_lost_words_save_v1` | `makeSaveReader` unified schema | `Page 1/4`..`4/4` |
| 30 | `dead-rain` | Action | `landscape` | `gamespark_dead_rain_save_v1` | `makeSaveReader` unified schema | `Stage 1/3`..`3/3` |
| 31 | `ebenezer-ghosts` | Metroidvania | `landscape` | `gamespark_ebenezer_ghosts_save_v1` | `makeSaveReader` unified schema | `District 1/3`..`3/3` |
| 32 | `nyxquest-wings` | Platformer | `landscape` | `gamespark_nyxquest_wings_save_v1` | `makeSaveReader` unified schema | `Temple 1/3`..`3/3` |
| 33 | `little-nightmares` | Puzzle | `landscape` | `gamespark_little_nightmares_save_v1` | `makeSaveReader` unified schema | `Deck 1/3`..`3/3` |
| 34 | `ninja-arashi` | Action | `landscape` | `gamespark_ninja_arashi_save_v1` | `makeSaveReader` unified schema | `Stage 1/3`..`3/3` |
| 35 | `altos-adventure` | Endless & Flight | `landscape` | `gamespark_altos_adventure_save_v1` | `makeSaveReader` unified schema | `Cycle N` (Endless) |
| 36 | `grimvalor-souls` | Metroidvania | `landscape` | `gamespark_grimvalor_souls_save_v1` | `makeSaveReader` unified schema | `Act 1/3`..`3/3` |
| 37 | `typoman-words` | Puzzle | `landscape` | `gamespark_typoman_words_save_v1` | `makeSaveReader` unified schema | `Puzzle 1/5`..`5/5` |
| 38 | `haak-wasteland` | Metroidvania | `landscape` | `gamespark_haak_wasteland_save_v1` | `makeSaveReader` unified schema | `Zone 1/3`..`3/3` |
| 39 | `grayland-flight` | Endless & Flight | `landscape` | `gamespark_grayland_flight_save_v1` | `makeSaveReader` unified schema | `Zone 1/4`..`4/4` |
| 40 | `ladakh-rider` | 3D Moto Expedition *(Driving)* | `landscape` | `gamespark_ladakh_rider_save_v1` | `bestDistanceKm`, `highestAltitudeM`, `landmarksDiscovered[]`, `expeditionsCompleted`, `selectedBike`, `selectedSector` | `Sector 1/5`..`5/5` |
| 41 | `skyfront-tomcat` | 3D Jet Combat *(Endless & Flight)* | `landscape` | `gamespark_skyfront_tomcat_save_v1` | `bestScore`, `totalKills`, `highestWave`, `ringsCleared`, `selectedJet`, `selectedMode`, `retroPixel` | `Wave N` / `3 Modes` |
| 42 | `kiro-chosen-soul` | 3D Action-RPG *(Action)* | `landscape` | `gamespark_kiro_soul_save_v1` | `bestScore`, `bossesDefeated`, `wraithsSlain`, `bestCombo`, `fastestBossSec`, `selectedAspect`, `selectedMode` | `Stage 1/2`..`2/2` |
| 43 | `apex-climb-3d` | 3D Hill Climb *(Driving)* | `landscape` | `gamespark_apex_climb_save_v1` | `coins` (starter `250`), `bestDistanceByBiome{}`, `bestDistanceOverall`, `totalFlips`, `upgrades{engine,suspension,tires,fuel}` | `Biome 1/4`..`4/4` |
| 44 | `bicycle-kicks` | 3D Park Soccer *(Sports · Action)* | `landscape` | `gamespark_bicycle_kicks_save_v1` | `bestScore`, `goalsScored`, `bicycleGoals`, `goldShots`, `matchesWon`, `cupsWon`, `plays`, `selectedFormat`, `selectedTime`, `selectedCam` | `5 Modes / 3-Rd Cup` |
| 45 | `ruckade-killhouse` | 3D Tactical Shooter *(Action)* | `landscape` | `gamespark_ruckade_killhouse_save_v1` | `bestScore`, `highestWave`, `totalKills`, `barrelKills`, `sectorsCleared`, `plays`, `selectedWeapon`, `selectedMode` | `Waves / 3-Sector Raid / Sandbox` |
| 46 | `skybreakers-armada` | 3D Dieselpunk Flight *(Endless & Flight)* | `landscape` | `gamespark_skybreakers_armada_save_v1` | `bestScore`, `totalKills`, `structuresDestroyed`, `bossesSunk`, `highestCombo`, `plays`, `cleared`, `selectedPlane`, `selectedMode` | `4 Modes / 78m Leviathan` |

---

## 8. Mobile Touch & Game Engine Architecture

Every game under `games/<slug>/` runs a deterministic fixed-timestep (`FIXED_DT = 1 / 60`, clamped delta) WebGL or Canvas 2D loop decoupled from DOM/input handling:

- **HiDPI Responsive Viewport:** Uses `100dvh` (`100vh` fallback), `viewport-fit=cover`, quality-tier DPR capping (`window.GamesParkGraphics.getDpr()` / `≤ 2`), and CW-90 virtual stage sizing (`--gp-stage-w`, `--gp-stage-h`) via `js/landscape-mode.js` on portrait-locked phones.
- **Unified Pointer Event Multi-Touch & Reference-Counter Shield:** `js/landscape-mode.js` installs a global multi-pointer reference-counter shield across guarded controls while virtual gamepads, Circle D-Pad v2 (`getDpadVector()`, `onDpadAnalog()`), and MOBA Action Arc buttons bind `pointerdown`, `pointerup`, `pointercancel`, and `lostpointercapture` so simultaneous left-thumb steering/movement and right-thumb gas/brake/combat/jump work with zero dropped releases.
- **Stuck-Key & WebGL Lifecycle Safety:** Global `window` `blur`, `visibilitychange`, and `pagehide` listeners flush all active input/D-Pad states and persist saves immediately; 3D titles also bind `webglcontextlost` / `webglcontextrestored` recovery via `bindWebGLRecovery()`.
- **iOS Safari & Android Chrome Hardening:** Enforces `overscroll-behavior: none`, `touch-action: none` on canvases/controls, `-webkit-touch-callout: none` + `user-select: none`, `env(safe-area-inset-*)` padding, and first-gesture Web Audio `AudioContext.resume()` unlocking.

*(See [DESIGN.md](./DESIGN.md) for exact Circle D-Pad v2, MOBA Arc coordinates, Play Theatre pull-tab clearance, and Pointer Capture schematics.)*

---

## 9. Android APK Sync & CI Release Pipeline

### 9.1 Sibling Android Repository Sync (`scripts/sync-games.mjs`)

Three flagship titles (`super-mario`, `space-shoot-math`, `dhaka-999`) have companion native Android WebView wrapper projects in sibling directories (`../SuperMario`, `../SpaceShootMath`, `../CarAmbu`). Running `node scripts/sync-games.mjs` (or `--dry-run`) copies their `game/` web bundles into `games/<slug>/` and their v2-signed APKs into `downloads/`, while strictly filtering out `.git`, `node_modules`, `.DS_Store`, `Thumbs.db`, and all signing secret extensions (`.jks`, `.keystore`, `.p12`, `.pem`, `.key`).

> **Caution:** Because `sync-games.mjs` replaces `games/<slug>/` from sibling repos, re-apply or preserve GamesPark's per-game `manifest.webmanifest`, Network-First `sw.js`, PNG icons, and mobile landscape enhancements after running a full sync, then run `node scripts/verify-pwa.mjs`.

### 9.2 Automated Static PWA Gate (`scripts/verify-pwa.mjs`) & GitHub Release Workflow (`.github/workflows/release.yml`)

- **`node scripts/verify-pwa.mjs`** executes **33 automated static checks** covering syntax of all Hub & shared 3D/2D/mobile runtimes, Hub manifest & opaque maskable PNG validation, all `68` Hub `PRECACHE_ASSETS`, `46/46` `catalog.js` ↔ `games/` directory parity, all `46` per-game manifests & orientation alignments, and all `46` per-game `sw.js` files (`824` precache entries, zero 404s).
- **`.github/workflows/release.yml`** runs `verify-and-release` on `ubuntu-latest` (Node.js 20) for semver tags (`^v[0-9]+\.[0-9]+\.[0-9]+$`): validates every `.js`/`.mjs` with `node --check` and every `.webmanifest` (all `47` manifests) with `JSON.parse()`, builds `GamesPark-vX.Y.Z-web.zip` with `SHA-256` digest, extracts matching `CHANGELOG.md` notes, and publishes the GitHub Release via `gh release`.
