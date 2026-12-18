# MHS Arcade · GamesPark — Documentation Suite

Welcome to the engineering documentation for **MHS Arcade · GamesPark**, a zero-build, offline-first HTML5 Canvas & ES Modules Game Hub uniting **30 playable web games**, **31 standalone installable PWAs**, a **4-layer durable Save Vault**, and **3 v2-signed offline Android APKs**—styled with the `v5 shihabCV` Dark & Warm Light design system and tuned for Desktop, Tablet, iPhone, and Android touchscreens.

---

## Documentation Reading Map

| Document | Scope & Primary Audience | Key Topics Covered |
| :--- | :--- | :--- |
| **[ARCHITECTURE.md](./ARCHITECTURE.md)** | System & platform architecture *(Engineers, Contributors)* | 30-game topology, 31-PWA dual-scope Service Worker design, `js/pwa-install.js` runtime, Play Theatre iframe protocol, 4-layer Save Vault (`localStorage` + IndexedDB + APK Bridge + live iframe sync), mobile touch engine architecture, Android APK sync & CI release pipeline. |
| **[DESIGN.md](./DESIGN.md)** | Visual design system & mobile UX *(UI/UX Engineers, Frontend)* | `v5 shihabCV` Dark & Warm Editorial Light CSS tokens, typography, Hub card/modal/theatre anatomy, mobile thumb-zone ergonomics, `≥48px` touch target guidelines, iOS Safari notch/home-bar safe areas, multi-touch Pointer Capture contract, orientation handling, haptics, and WCAG 2.2 AA accessibility. |
| **[GAME_BEHAVIOR.md](./GAME_BEHAVIOR.md)** | Complete 30-game specification *(Game Devs, QA, Players)* | Exhaustive per-game specification across all 30 titles organized by all 7 genres: core gameplay loop, physics/rules/scoring, win/loss/progression, save keys, keyboard/mouse bindings, verified mobile touch/gesture/HUD controls, and `window.__GA__` hooks. |
| **[PLANNING.md](./PLANNING.md)** | Roadmap, releases, QA & ops *(Maintainers, QA Engineers)* | Release history (`v1.0.0` → `v2.0.0` → `v3.0.0`), forward roadmap, Desktop/iPhone/Android/Offline PWA QA verification matrix, `sync-games.mjs` & `verify-pwa.mjs` workflows, and the 5-step checklist for onboarding Game #31+. |

> **Root Project Files:** For the player-facing showcase and quick-start hosting guide, see [../README.md](../README.md). For chronological release notes, see [../CHANGELOG.md](../CHANGELOG.md).

---

## Documentation Architecture Map

```mermaid
flowchart LR
  INDEX["docs/README.md\n(Documentation Index)"]
  ARCH["docs/ARCHITECTURE.md\n(31 PWAs, Save Vault, Iframe, APKs)"]
  DES["docs/DESIGN.md\n(v5 Tokens & Mobile Touch UX)"]
  GAME["docs/GAME_BEHAVIOR.md\n(All 30 Games Rules & Controls)"]
  PLAN["docs/PLANNING.md\n(Releases, QA Matrix, Game #31+ Runbook)"]

  INDEX --> ARCH
  INDEX --> DES
  INDEX --> GAME
  INDEX --> PLAN

  ARCH -. "Save Keys & SW Scopes" .-> GAME
  DES -. "Touch Ergonomics & HUD Spec" .-> GAME
  ARCH -. "Build & Verification Scripts" .-> PLAN
  DES -. "Responsive & WCAG Gates" .-> PLAN
```

---

## Platform Snapshot

| Metric | Value | Source of Truth |
| :--- | :--- | :--- |
| **Playable HTML5 Games** | `30` self-contained bundles (zero build step) | [`js/catalog.js`](../js/catalog.js) |
| **Genres / Filter Categories** | `7` genres (`Platformer`, `Action`, `Metroidvania`, `Puzzle`, `Endless & Flight`, `Arcade Math`, `Driving`) + `All`, `Favorites ♥`, `Recently Played` (`10` filter pills) | [`index.html`](../index.html), [`js/app.js`](../js/app.js) |
| **Standalone Installable PWAs** | `31` total (`1` Hub PWA + `30` per-game PWAs) | [`manifest.webmanifest`](../manifest.webmanifest), `games/*/manifest.webmanifest` |
| **Raster PWA PNG Icons** | `93` PNGs (`3` Hub icons + `90` per-game icons: `192`, `512`, `maskable-512`) | [`assets/`](../assets/), `games/*/assets/` |
| **Offline Service Workers** | `31` scoped SWs (Hub `gamespark-hub-static-v3.0.0` + 30 per-game `gamespark-pwa-<slug>-v2`) | [`sw.js`](../sw.js), `games/*/sw.js` |
| **Persistence Architecture** | 4-Layer Save Vault (`localStorage`, IndexedDB `gamespark_cache_v1`, Android Bridge, live `postMessage` + `storage`) | [`js/save-vault.js`](../js/save-vault.js), `games/*/js/storage.js` |
| **Signed Offline Android APKs** | `3` v2-signed APKs (Android 7.0+ / API 24–35) | [`downloads/`](../downloads/) |
| **Design System** | `v5 shihabCV` Dark (`#070B14`) & Warm Editorial Light (`#F2EFE9`) | [`css/style.css`](../css/style.css), [`js/pwa-install.js`](../js/pwa-install.js) |

---

## Recommended Reading Paths

### 1. New Contributor / Game Developer
1. Start with **[ARCHITECTURE.md](./ARCHITECTURE.md)** to understand the static zero-build architecture, dual-scope Service Workers, and Save Vault contract.
2. Read **[DESIGN.md](./DESIGN.md)** for the `v5 shihabCV` visual tokens and mandatory mobile touch/safe-area standards.
3. Follow the **5-Step Checklist for Onboarding Game #31+** in **[PLANNING.md](./PLANNING.md)**.

### 2. Mobile UX & Touch Engineer
1. Read the **Mobile UX & Touch Ergonomics** section in **[DESIGN.md](./DESIGN.md)** (thumb zones, `≥48px` targets, Pointer Capture contract, iOS Safari safe areas & Web Audio unlock).
2. Cross-reference every title's exact button labels, gestures, and keyboard mappings in **[GAME_BEHAVIOR.md](./GAME_BEHAVIOR.md)**.

### 3. QA & Release Maintainer
1. Review the **Mobile & PWA QA Verification Matrix** and **Maintenance Workflows** in **[PLANNING.md](./PLANNING.md)**.
2. Verify Hub PWA integrity with `node scripts/verify-pwa.mjs` and inspect automated tag release gates in [`.github/workflows/release.yml`](../.github/workflows/release.yml).
