# MHS Arcade · GamesPark — Documentation Suite

Welcome to the engineering, graphics, VFX, and universal realism documentation for **MHS Arcade · GamesPark (`v4.4.0`)** — a zero-build, offline-first **HTML5 Canvas & 3D WebGL** Game Hub uniting **46 playable web games** (`16` Flagship 3D WebGL + `30` 2D/2.5D Canvas), **47 standalone installable PWAs**, **141 verified raster PNG icons**, a **4-layer durable Save Vault**, and **3 v2-signed offline Android APKs** — styled with the `v5 shihabCV` Dark & Warm Light design system and tuned for Desktop, Tablet, iPhone, and Android touchscreens.

> **Auto-Enforced Rule for Future Games (`#47+`):** Every AI coding session and contributor building or upgrading any game inside `GamesPark/` is governed by **[../AGENTS.md](../AGENTS.md)**, which binds **[REALISM_STANDARDS.md](./REALISM_STANDARDS.md)**, **[GRAPHICS_AND_VFX_GUIDE.md](./GRAPHICS_AND_VFX_GUIDE.md)**, and **[NEW_GAME_CONTRACT.md](./NEW_GAME_CONTRACT.md)** automatically.

---

## Documentation Reading Map

| Document | Scope & Primary Audience | Key Topics Covered |
| :--- | :--- | :--- |
| **[../AGENTS.md](../AGENTS.md)** | Persistent project rules *(AI Agents, Contributors)* | Auto-enforced engineering guardrails mandating shared 3D/2D realism engines, anti-cartoon visual standards, Mehedi Hasan Shihab / MHS branding, Pro-Mobile ergonomics, Network-First SWs, and the multi-round QA verification gate for every new game. |
| **[README.md](./README.md)** | Master index & study map *(Everyone)* | Platform Snapshot (`46` games, `47` PWAs, `141` PNG icons, `10` biome presets in `three-realism-suite.js`, `v3.15.0` Hub SW), complete 8-doc + `AGENTS.md` topology map, and role-specific reading paths. |
| **[REALISM_STANDARDS.md](./REALISM_STANDARDS.md)** | Universal 3D & 2D realism specification *(Game Devs, Artists, QA)* | Mandatory 10-point core realism spec, **Camera-First Scene Direction** (plain shapes first + `Wet Reflections`, `Volumetric Fog`, `Low Sun & Long Shadows`, `Worn Edges` patina, `Handheld Camera`, `Blue Hour` color script), hard-reject Anti-Cartoon visual rules (botanical alpha-cutout foliage, 4-layer matte splat terrain, clearcoat vehicles, anatomical riders, enclosed worlds), universal 2D/2.5D realism bar (`gfx-2d-realism.js`), and machine-verifiable `10/10` `getRealismAudit()` + 6 v2 boolean contract. |
| **[GRAPHICS_AND_VFX_GUIDE.md](./GRAPHICS_AND_VFX_GUIDE.md)** | Shaders, PBR, VFX & audio manual *(Graphics Engineers, Game Devs)* | End-to-end `HalfFloatType` HDR + `DepthTexture` SSAO + Kawase Bloom + Subpixel FXAA 3.11 + optional `uPixelScale` / `setPixelScale()` render pipeline, complete API reference for `three-realism-suite.js` (`40` exports, `10` biome presets, `6` terrain splat biomes), `three-realism.js`, `three-cinema.js`, `gfx-2d-realism.js`, `gfx-2d.js`, and `folio-fx.js`, zero-GC particle/debris pooling, `60 FPS` draw-call budgets, and procedural Web Audio synthesis. |
| **[NEW_GAME_CONTRACT.md](./NEW_GAME_CONTRACT.md)** | Mandatory Game `#47+` build & QA checklist *(Game Devs, AI Agents, QA)* | Non-negotiable Mehedi Hasan Shihab / MHS branding, `10/10` realism + `FX Layers (8/8)` drawer, Pro-Mobile Circle D-Pad v2 + MOBA Arc + Play Theatre pull-tab clearance, offline Network-First SW + opaque maskable PNGs + Save Vault bridge, and multi-round Playwright WebGL2/Anti-Cartoon QA gates. |
| **[ARCHITECTURE.md](./ARCHITECTURE.md)** | System & platform architecture *(Engineers, Contributors)* | 46-game topology, Shared 3D WebGL (`r170`) & 2D Realism Engine Stack, 47-PWA dual-scope Network-First (`3000ms`) Service Workers (`68` Hub + `824` game precache entries), `js/pwa-install.js`, Play Theatre `GAMESPARK_EXIT_TO_HUB` iframe bridge, 4-layer Save Vault (`52` managed keys), Android APK sync, and CI release pipeline. |
| **[DESIGN.md](./DESIGN.md)** | Visual design system & Pro-Mobile UX *(UI/UX Engineers, Frontend)* | `v5 shihabCV` Dark & Warm Editorial Light CSS tokens, Hub component & modal anatomy, Pro-Mobile Landscape Circle D-Pad v2 (`L >= 40px, B >= 28px`), MOBA 3-Zone Action Arc (`R >= 28px, B >= 28px`), CW-90 auto-rotation (`--gp-stage-w`), slim `20px` `#theatre-float-expand` pull-tab clearance, side-docked 3D Garage Showcase, `FX Layers (8/8)` drawer, branding tokens, and WCAG 2.2 AA compliance. |
| **[GAME_BEHAVIOR.md](./GAME_BEHAVIOR.md)** | Complete 46-game specification *(Game Devs, QA, Players)* | Exhaustive per-game specification across all `46` titles (`16` Flagship 3D WebGL + `30` 2D/2.5D Canvas across `7` genres): gameplay loop, fleets/circuits/stages, realism/VFX highlights, progression, save keys, desktop/mobile MOBA controls, verified 60 FPS / `10/10` QA telemetry, and `window.__GA__` / `window.__GAME__` hooks. |
| **[PLANNING.md](./PLANNING.md)** | Roadmap, releases, QA & ops *(Maintainers, QA Engineers)* | Release history (`v1.0.0` → `v2.0.0` → `v3.0.0` → `v3.1.0` → `v4.0.0` → `v4.1.0` → `v4.2.0` → `v4.3.0` → `v4.4.0`), forward roadmap, Desktop/WebGL2/Mobile/CW-90/Anti-Cartoon QA Verification Matrix, `verify-pwa.mjs` & `sync-games.mjs` maintenance workflows, and Onboarding Game `#47+` handoff. |

> **Root Project Files:** For the player-facing showcase and quick-start hosting guide, see [../README.md](../README.md). For chronological release notes, see [../CHANGELOG.md](../CHANGELOG.md).

---

## Documentation Architecture Map

```mermaid
flowchart LR
  AGENTS["AGENTS.md\n(Auto-Enforced Project Rule\nfor Every Future Game)"]
  INDEX["docs/README.md\n(Master Study & Reading Map)"]

  subgraph STANDARDS["Mandatory Quality & Realism Standards"]
    REAL["docs/REALISM_STANDARDS.md\n(10-Point + Anti-Cartoon 3D & 2D Spec)"]
    VFX["docs/GRAPHICS_AND_VFX_GUIDE.md\n(Shaders, PBR, SSAO, FXAA, VFX & Audio)"]
    CONTRACT["docs/NEW_GAME_CONTRACT.md\n(Mandatory Game #47+ Build & QA Gate)"]
  end

  subgraph PLATFORM["46-Game Platform Reference (v4.4.0)"]
    ARCH["docs/ARCHITECTURE.md\n(46 Games, 47 PWAs, Shared Engine Stack)"]
    DES["docs/DESIGN.md\n(v5 Tokens, Circle D-Pad v2 & MOBA Arc)"]
    GAME["docs/GAME_BEHAVIOR.md\n(All 46 Games Mechanics & Controls)"]
    PLAN["docs/PLANNING.md\n(v4.4 Roadmap, WebGL/Mobile QA Matrix)"]
  end

  AGENTS --> REAL
  AGENTS --> VFX
  AGENTS --> CONTRACT

  INDEX --> REAL
  INDEX --> VFX
  INDEX --> CONTRACT
  INDEX --> ARCH
  INDEX --> DES
  INDEX --> GAME
  INDEX --> PLAN

  REAL -. "Audited by getRealismAudit()" .-> VFX
  VFX -. "Consumed by" .-> CONTRACT
  ARCH -. "Save Keys, SW Scopes & Engine Imports" .-> CONTRACT
  ARCH -. "46-Title Registry" .-> GAME
  DES -. "Pro-Mobile Ergonomics & Branding" .-> CONTRACT
  DES -. "Touch & Play Theatre Clearance" .-> GAME
  CONTRACT -. "Release & QA Gates" .-> PLAN
```

---

## Platform Snapshot (`v4.4.0`)

| Metric | Value | Source of Truth |
| :--- | :--- | :--- |
| **Playable HTML5 & 3D Games** | `46` self-contained bundles (`16` Flagship 3D WebGL + `30` 2D/2.5D Canvas; `43` landscape + `3` adaptive `any`; zero build step) | [`js/catalog.js`](../js/catalog.js) |
| **Genres / Filter Categories** | `7` genres (`Driving`: 12, `Action`: 11, `Platformer`: 7, `Puzzle`: 6, `Metroidvania`: 5, `Endless & Flight`: 4, `Arcade Math`: 1) + `All Games`, `Favorites ♥`, `Recently Played` (`10` filter pills) | [`index.html`](../index.html), [`js/app.js`](../js/app.js) |
| **Standalone Installable PWAs** | `47` total (`1` Hub PWA + `46` per-game PWAs) | [`manifest.webmanifest`](../manifest.webmanifest), `games/*/manifest.webmanifest` |
| **Raster PWA PNG Icons** | `141` verified PNGs (`3` Hub icons + `138` per-game icons: `192×192`, `512×512`, opaque RGB `maskable-512`) | [`assets/`](../assets/), `games/*/assets/`, [`scripts/verify-pwa.mjs`](../scripts/verify-pwa.mjs) |
| **Offline Service Workers** | `47` scoped SWs — Hub `gamespark-hub-static-v3.15.0` (`68` precache assets) + `46` Network-First `3000ms` per-game SWs (`824` verified precache entries, `0` 404s) | [`sw.js`](../sw.js), `games/*/sw.js` |
| **Shared 3D & 2D Engine Stack** | Offline Three.js `r170` (`js/vendor/three.module.min.mjs`) → `three-cinema.js` → `three-realism.js` → `three-realism-suite.js` (`v2` Photorealism Core: `40` exports, `10` biome presets, `6` terrain splat biomes, optional `setPixelScale()` post-FX) + `gfx-2d.js`, `gfx-2d-realism.js`, `folio-fx.js` | [`js/three-realism-suite.js`](../js/three-realism-suite.js), [`js/gfx-2d-realism.js`](../js/gfx-2d-realism.js) |
| **Pro-Mobile Landscape Runtime** | Shared Circle D-Pad v2 (`L >= 40px, B >= 28px`), MOBA 3-Zone Action Arc (`R >= 28px, B >= 28px`), CW-90 portrait auto-rotation (`--gp-stage-w`), and `GAMESPARK_EXIT_TO_HUB` bridge | [`js/landscape-mode.js`](../js/landscape-mode.js), [`css/landscape-mode.css`](../css/landscape-mode.css) |
| **Persistence Architecture** | 4-Layer Save Vault (`5` Hub pref keys + `46` game keys + `1` legacy key = `52` managed keys across `localStorage`, IndexedDB `gamespark_cache_v1`, Android Bridge, live `postMessage` + `storage`) | [`js/save-vault.js`](../js/save-vault.js), `games/*/js/storage.js` |
| **Signed Offline Android APKs** | `3` v2-signed APKs (Android 7.0+ / API 24–35) | [`downloads/`](../downloads/) |
| **Design System** | `v5 shihabCV` Dark (`#070B14`) & Warm Editorial Light (`#F2EFE9`) + `GFX: AUTO` & global Haptics toggles | [`css/style.css`](../css/style.css), [`js/pwa-install.js`](../js/pwa-install.js) |

---

## Recommended Reading Paths

### 1. Building Any Future Game (`#47+`) *(AI Agents & Game Developers)*
1. Start with **[../AGENTS.md](../AGENTS.md)** to load the persistent project rules automatically enforced across the repository.
2. Read **[REALISM_STANDARDS.md](./REALISM_STANDARDS.md)** to master the 10-point realism bar, hard-reject Anti-Cartoon rules, and `10/10` `getRealismAudit()` schema (for both 3D WebGL and 2D/2.5D Canvas titles).
3. Study **[GRAPHICS_AND_VFX_GUIDE.md](./GRAPHICS_AND_VFX_GUIDE.md)** to reuse `js/three-realism-suite.js` (`v2`) or `js/gfx-2d-realism.js` instead of writing flat/cartoon shaders from scratch.
4. Execute every single requirement in **[NEW_GAME_CONTRACT.md](./NEW_GAME_CONTRACT.md)** (Mehedi Hasan Shihab / MHS branding, Pro-Mobile Circle D-Pad v2 + MOBA Arc, Play Theatre pull-tab clearance, Network-First `3000ms` SW, opaque maskable PNGs, Save Vault sync, and multi-round Playwright visual QA).

### 2. Platform & Graphics Systems Engineer
1. Read **[ARCHITECTURE.md](./ARCHITECTURE.md)** for the 46-game topology, Shared 3D/2D Engine Stack, 47-PWA dual-scope Network-First (`3000ms`) Service Workers, and 4-Layer Save Vault internals.
2. Deep-dive into **[GRAPHICS_AND_VFX_GUIDE.md](./GRAPHICS_AND_VFX_GUIDE.md)** for GLSL shader stages (`DepthTexture` SSAO, Kawase Bloom, FXAA 3.11, optional `uPixelScale`), planar mirror budgeting, zero-GC particle/debris pools, and procedural Web Audio synthesis.

### 3. Mobile UX & Touch Ergonomics Engineer
1. Read **[DESIGN.md](./DESIGN.md)** for `v5 shihabCV` visual tokens, Pro-Mobile Circle D-Pad v2 (`L >= 40px, B >= 28px`), MOBA Action Arc (`R >= 28px, B >= 28px`), CW-90 auto-rotation, slim `20px` `#theatre-float-expand` pull-tab clearance, side-docked 3D Garage Showcase modals, and `FX Layers (8/8)` placement.
2. Cross-reference every title's exact desktop bindings, mobile MOBA buttons, and mechanics in **[GAME_BEHAVIOR.md](./GAME_BEHAVIOR.md)**.

### 4. QA & Release Maintainer
1. Follow the **Mobile, 3D WebGL Realism & PWA QA Verification Matrix** and **Maintenance Workflows** in **[PLANNING.md](./PLANNING.md)**.
2. Run `node scripts/verify-pwa.mjs` (`33/33` checks across Hub + all `46` games, `68` Hub + `824` game precache entries, exit `0`) and verify tag release automation in [`.github/workflows/release.yml`](../.github/workflows/release.yml).
