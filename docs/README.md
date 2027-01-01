# MHS Arcade · GamesPark — Documentation Suite

Welcome to the engineering, graphics, VFX, and universal realism documentation for **MHS Arcade · GamesPark (`v4.0.0`)** — a zero-build, offline-first **HTML5 Canvas & 3D WebGL** Game Hub uniting **39 playable web games** (`9` Flagship 3D WebGL + `30` 2D/2.5D Canvas), **40 standalone installable PWAs**, **120 verified raster PNG icons**, a **4-layer durable Save Vault**, and **3 v2-signed offline Android APKs** — styled with the `v5 shihabCV` Dark & Warm Light design system and tuned for Desktop, Tablet, iPhone, and Android touchscreens.

> **Auto-Enforced Rule for Future Games (`#40+`):** Every AI coding session and contributor building or upgrading any game inside `GamesPark/` is governed by **[../AGENTS.md](../AGENTS.md)**, which binds **[REALISM_STANDARDS.md](./REALISM_STANDARDS.md)**, **[GRAPHICS_AND_VFX_GUIDE.md](./GRAPHICS_AND_VFX_GUIDE.md)**, and **[NEW_GAME_CONTRACT.md](./NEW_GAME_CONTRACT.md)** automatically.

---

## Documentation Reading Map

| Document | Scope & Primary Audience | Key Topics Covered |
| :--- | :--- | :--- |
| **[../AGENTS.md](../AGENTS.md)** | Persistent project rules *(AI Agents, Contributors)* | Auto-enforced engineering guardrails mandating shared 3D/2D realism engines, anti-cartoon visual standards, Mehedi Hasan Shihab / MHS branding, Pro-Mobile ergonomics, Network-First SWs, and the multi-round QA verification gate for every new game. |
| **[README.md](./README.md)** | Master index & study map *(Everyone)* | Platform Snapshot (`39` games, `40` PWAs, `120` PNG icons, `v3.11.0` Hub SW), complete 8-doc + `AGENTS.md` topology map, and role-specific reading paths. |
| **[REALISM_STANDARDS.md](./REALISM_STANDARDS.md)** | Universal 3D & 2D realism specification *(Game Devs, Artists, QA)* | Mandatory 10-point core realism spec, hard-reject Anti-Cartoon visual rules (botanical alpha-cutout foliage, 4-layer matte splat terrain, clearcoat vehicles, anatomical riders, enclosed worlds), universal 2D/2.5D realism bar (`gfx-2d-realism.js`), and machine-verifiable `10/10` `getRealismAudit()` + 6 v2 boolean contract. |
| **[GRAPHICS_AND_VFX_GUIDE.md](./GRAPHICS_AND_VFX_GUIDE.md)** | Shaders, PBR, VFX & audio manual *(Graphics Engineers, Game Devs)* | End-to-end `HalfFloatType` HDR + `DepthTexture` SSAO + Kawase Bloom + Subpixel FXAA 3.11 render pipeline, complete API reference for `three-realism-suite.js` (`40` exports), `three-realism.js`, `three-cinema.js`, `gfx-2d-realism.js`, `gfx-2d.js`, and `folio-fx.js`, zero-GC particle/debris pooling, `60 FPS` draw-call budgets, and procedural Web Audio synthesis. |
| **[NEW_GAME_CONTRACT.md](./NEW_GAME_CONTRACT.md)** | Mandatory Game `#40+` build & QA checklist *(Game Devs, AI Agents, QA)* | Non-negotiable Mehedi Hasan Shihab / MHS branding, `10/10` realism + `FX Layers (8/8)` drawer, Pro-Mobile Circle D-Pad v2 + MOBA Arc + Play Theatre pull-tab clearance, offline Network-First SW + opaque maskable PNGs + Save Vault bridge, and multi-round Playwright WebGL2/Anti-Cartoon QA gates. |
| **[ARCHITECTURE.md](./ARCHITECTURE.md)** | System & platform architecture *(Engineers, Contributors)* | 39-game topology, Shared 3D WebGL (`r170`) & 2D Realism Engine Stack, 40-PWA dual-scope Network-First (`3000ms`) Service Workers (`61` Hub + `677` game precache entries), `js/pwa-install.js`, Play Theatre `GAMESPARK_EXIT_TO_HUB` iframe bridge, 4-layer Save Vault (`45` managed keys), Android APK sync, and CI release pipeline. |
| **[DESIGN.md](./DESIGN.md)** | Visual design system & Pro-Mobile UX *(UI/UX Engineers, Frontend)* | `v5 shihabCV` Dark & Warm Editorial Light CSS tokens, Hub component & modal anatomy, Pro-Mobile Landscape Circle D-Pad v2 (`L >= 40px, B >= 28px`), MOBA 3-Zone Action Arc (`R >= 28px, B >= 28px`), CW-90 auto-rotation (`--gp-stage-w`), slim `20px` `#theatre-float-expand` pull-tab clearance, side-docked 3D Garage Showcase, `FX Layers (8/8)` drawer, branding tokens, and WCAG 2.2 AA compliance. |
| **[GAME_BEHAVIOR.md](./GAME_BEHAVIOR.md)** | Complete 39-game specification *(Game Devs, QA, Players)* | Exhaustive per-game specification across all `39` titles (`9` Flagship 3D WebGL + `30` 2D/2.5D Canvas across `7` genres): gameplay loop, fleets/circuits, realism/VFX highlights, progression, save keys, desktop/mobile MOBA controls, and `window.__GA__` / `window.__GAME__` QA hooks. |
| **[PLANNING.md](./PLANNING.md)** | Roadmap, releases, QA & ops *(Maintainers, QA Engineers)* | Release history (`v1.0.0` → `v2.0.0` → `v3.0.0` → `v3.1.0` → `v4.0.0`), forward roadmap, Desktop/WebGL2/Mobile/CW-90/Anti-Cartoon QA Verification Matrix, `verify-pwa.mjs` & `sync-games.mjs` maintenance workflows, and Onboarding Game `#40+` handoff. |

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
    CONTRACT["docs/NEW_GAME_CONTRACT.md\n(Mandatory Game #40+ Build & QA Gate)"]
  end

  subgraph PLATFORM["39-Game Platform Reference (v4.0.0)"]
    ARCH["docs/ARCHITECTURE.md\n(39 Games, 40 PWAs, Shared Engine Stack)"]
    DES["docs/DESIGN.md\n(v5 Tokens, Circle D-Pad v2 & MOBA Arc)"]
    GAME["docs/GAME_BEHAVIOR.md\n(All 39 Games Mechanics & Controls)"]
    PLAN["docs/PLANNING.md\n(v4.0 Roadmap, WebGL/Mobile QA Matrix)"]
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
  ARCH -. "39-Title Registry" .-> GAME
  DES -. "Pro-Mobile Ergonomics & Branding" .-> CONTRACT
  DES -. "Touch & Play Theatre Clearance" .-> GAME
  CONTRACT -. "Release & QA Gates" .-> PLAN
```

---

## Platform Snapshot (`v4.0.0`)

| Metric | Value | Source of Truth |
| :--- | :--- | :--- |
| **Playable HTML5 & 3D Games** | `39` self-contained bundles (`9` Flagship 3D WebGL + `30` 2D/2.5D Canvas; `36` landscape + `3` adaptive `any`; zero build step) | [`js/catalog.js`](../js/catalog.js) |
| **Genres / Filter Categories** | `7` genres (`Driving`: 10, `Action`: 8, `Platformer`: 7, `Puzzle`: 6, `Metroidvania`: 5, `Endless & Flight`: 2, `Arcade Math`: 1) + `All Games`, `Favorites ♥`, `Recently Played` (`10` filter pills) | [`index.html`](../index.html), [`js/app.js`](../js/app.js) |
| **Standalone Installable PWAs** | `40` total (`1` Hub PWA + `39` per-game PWAs) | [`manifest.webmanifest`](../manifest.webmanifest), `games/*/manifest.webmanifest` |
| **Raster PWA PNG Icons** | `120` verified PNGs (`3` Hub icons + `117` per-game icons: `192×192`, `512×512`, opaque RGB `maskable-512`) | [`assets/`](../assets/), `games/*/assets/`, [`scripts/verify-pwa.mjs`](../scripts/verify-pwa.mjs) |
| **Offline Service Workers** | `40` scoped SWs — Hub `gamespark-hub-static-v3.11.0` (`61` precache assets) + `39` Network-First `3000ms` per-game SWs (`677` verified precache entries, `0` 404s) | [`sw.js`](../sw.js), `games/*/sw.js` |
| **Shared 3D & 2D Engine Stack** | Offline Three.js `r170` (`js/vendor/three.module.min.mjs`) → `three-cinema.js` → `three-realism.js` → `three-realism-suite.js` (`v2` Photorealism Core, `40` exports) + `gfx-2d.js`, `gfx-2d-realism.js`, `folio-fx.js` | [`js/three-realism-suite.js`](../js/three-realism-suite.js), [`js/gfx-2d-realism.js`](../js/gfx-2d-realism.js) |
| **Pro-Mobile Landscape Runtime** | Shared Circle D-Pad v2 (`L >= 40px, B >= 28px`), MOBA 3-Zone Action Arc (`R >= 28px, B >= 28px`), CW-90 portrait auto-rotation (`--gp-stage-w`), and `GAMESPARK_EXIT_TO_HUB` bridge | [`js/landscape-mode.js`](../js/landscape-mode.js), [`css/landscape-mode.css`](../css/landscape-mode.css) |
| **Persistence Architecture** | 4-Layer Save Vault (`5` Hub pref keys + `39` game keys + `1` legacy key across `localStorage`, IndexedDB `gamespark_cache_v1`, Android Bridge, live `postMessage` + `storage`) | [`js/save-vault.js`](../js/save-vault.js), `games/*/js/storage.js` |
| **Signed Offline Android APKs** | `3` v2-signed APKs (Android 7.0+ / API 24–35) | [`downloads/`](../downloads/) |
| **Design System** | `v5 shihabCV` Dark (`#070B14`) & Warm Editorial Light (`#F2EFE9`) + `GFX: AUTO` & global Haptics toggles | [`css/style.css`](../css/style.css), [`js/pwa-install.js`](../js/pwa-install.js) |

---

## Recommended Reading Paths

### 1. Building Any Future Game (`#40+`) *(AI Agents & Game Developers)*
1. Start with **[../AGENTS.md](../AGENTS.md)** to load the persistent project rules automatically enforced across the repository.
2. Read **[REALISM_STANDARDS.md](./REALISM_STANDARDS.md)** to master the 10-point realism bar, hard-reject Anti-Cartoon rules, and `10/10` `getRealismAudit()` schema (for both 3D WebGL and 2D/2.5D Canvas titles).
3. Study **[GRAPHICS_AND_VFX_GUIDE.md](./GRAPHICS_AND_VFX_GUIDE.md)** to reuse `js/three-realism-suite.js` (`v2`) or `js/gfx-2d-realism.js` instead of writing flat/cartoon shaders from scratch.
4. Execute every single requirement in **[NEW_GAME_CONTRACT.md](./NEW_GAME_CONTRACT.md)** (Mehedi Hasan Shihab / MHS branding, Pro-Mobile Circle D-Pad v2 + MOBA Arc, Play Theatre pull-tab clearance, Network-First `3000ms` SW, opaque maskable PNGs, Save Vault sync, and multi-round Playwright visual QA).

### 2. Platform & Graphics Systems Engineer
1. Read **[ARCHITECTURE.md](./ARCHITECTURE.md)** for the 39-game topology, Shared 3D/2D Engine Stack, 40-PWA dual-scope Network-First (`3000ms`) Service Workers, and 4-Layer Save Vault internals.
2. Deep-dive into **[GRAPHICS_AND_VFX_GUIDE.md](./GRAPHICS_AND_VFX_GUIDE.md)** for GLSL shader stages (`DepthTexture` SSAO, Kawase Bloom, FXAA 3.11), planar mirror budgeting, zero-GC particle/debris pools, and procedural Web Audio synthesis.

### 3. Mobile UX & Touch Ergonomics Engineer
1. Read **[DESIGN.md](./DESIGN.md)** for `v5 shihabCV` visual tokens, Pro-Mobile Circle D-Pad v2 (`L >= 40px, B >= 28px`), MOBA Action Arc (`R >= 28px, B >= 28px`), CW-90 auto-rotation, slim `20px` `#theatre-float-expand` pull-tab clearance, side-docked 3D Garage Showcase modals, and `FX Layers (8/8)` placement.
2. Cross-reference every title's exact desktop bindings, mobile MOBA buttons, and mechanics in **[GAME_BEHAVIOR.md](./GAME_BEHAVIOR.md)**.

### 4. QA & Release Maintainer
1. Follow the **Mobile, 3D WebGL Realism & PWA QA Verification Matrix** and **Maintenance Workflows** in **[PLANNING.md](./PLANNING.md)**.
2. Run `node scripts/verify-pwa.mjs` (`33/33` checks across Hub + all `39` games, `61` Hub + `677` game precache entries, exit `0`) and verify tag release automation in [`.github/workflows/release.yml`](../.github/workflows/release.yml).
