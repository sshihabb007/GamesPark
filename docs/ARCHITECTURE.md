# MHS Arcade · GamesPark — System Architecture

> **Related Docs:** [Documentation Index](./README.md) · [Design System & Mobile UX](./DESIGN.md) · [30-Game Behavior Spec](./GAME_BEHAVIOR.md) · [Planning & QA Matrix](./PLANNING.md)

## 1. Executive Overview

**MHS Arcade · GamesPark** is a 100% static, zero-build, offline-first HTML5 Game Hub engineered with vanilla HTML5, CSS3 (`v5 shihabCV` theme tokens), Canvas 2D, Web Audio API, and native ES Modules. It consolidates:

- **30 self-contained playable HTML5 games** spanning 7 genres (`Platformer`, `Action`, `Metroidvania`, `Puzzle`, `Endless & Flight`, `Arcade Math`, `Driving`).
- **31 independently installable Progressive Web Apps (PWAs)** — 1 Hub shell PWA plus 30 standalone per-game PWAs backed by **93 verified raster PNG icons** (`192×192`, `512×512`, and `512×512` opaque maskable).
- **A 4-Layer Durable Save Vault** synchronizing Hub preferences and all 30 game save slots across synchronous `localStorage`, IndexedDB (`gamespark_cache_v1`), optional Android WebView native bridges, and real-time iframe/cross-tab messaging.
- **Built-In Fullscreen Play Theatre** with clean iframe focus/teardown, Controls drawer, and automatic standalone-vs-embedded navigation handling.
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
    CAT["js/catalog.js\n(30-Game Registry & Progress Readers)"]
    VAULT["js/save-vault.js\n(Merge Engine, Backup Export/Import)"]
    PWAJS["js/pwa-install.js\n(Shared SW Registrar & Install Modal)"]
    HUBSW["sw.js\n(gamespark-hub-static-v3.3.0)\nBypasses ./games/* & .apk"]
  end

  subgraph GAMES["30 Standalone Game PWAs (Scope: ./games/{slug}/)"]
    IFRAME["#theatre-iframe OR Direct Full Tab / Home-Screen PWA"]
    GENGINE["games/{slug}/js/engine.js + renderer.js + audio.js\n(60 Hz Fixed-Step Canvas2D + Multi-Touch)"]
    GSTORE["games/{slug}/js/storage.js\n(4-Layer Persistence Helper)"]
    GSW["games/{slug}/sw.js\n(gamespark-pwa-{slug}-v4)"]
  end

  subgraph PERSIST["4-Layer Persistence Backends"]
    LS["Layer 1: localStorage\n(Sync instant reads/writes)"]
    IDB["Layer 2: IndexedDB\n(gamespark_cache_v1 / saves)"]
    APKBRIDGE["Layer 3: Native Android Bridge\n(GamesParkStorage / AndroidStorage)"]
    MSG["Layer 4: Live Sync Bus\n(postMessage GAMESPARK_STATS_UPDATE + storage)"]
  end

  USER --> HTML
  HTML --> APP
  APP --> CAT
  APP --> VAULT
  HTML --> PWAJS
  PWAJS --> HUBSW

  APP -- "Launch ./games/{slug}/index.html" --> IFRAME
  IFRAME --> GENGINE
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
  MSG -- "Real-time dashboard refresh" --> APP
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
├── index.html                        # Semantic 30-game Hub dashboard, Play Theatre, Details & Save Vault modals
├── manifest.webmanifest              # Hub PWA manifest (window-controls-overlay, 3 PNG icons, 3 game shortcuts)
├── sw.js                             # Hub offline Service Worker (gamespark-hub-static-v3.3.0, 45 precache assets)
├── README.md                         # Player-facing showcase, 30-game tables & self-hosting guide
├── CHANGELOG.md                      # Chronological release notes (v1.0.0, v2.0.0, ...)
├── css/
│   ├── style.css                     # v5 shihabCV Dark & Warm Light tokens, responsive 3/2/1-col grids, modals
│   └── landscape-mode.css            # Shared mobile/tablet landscape rotation, phone Circle D-Pad & thumb-zone CSS
├── js/
│   ├── catalog.js                    # Single source of truth for all 30 games, orientation, saveKey allowlist & readers
│   ├── save-vault.js                 # 4-layer cache reconciliation, non-destructive merge engine & JSON backup
│   ├── app.js                        # Dashboard state, spotlight swipe, 10 filter pills, Theatre, Vault & live sync
│   ├── pwa-install.js                # Cross-game PWA SW registrar, Install Guide & global GamesParkHaptics toggle
│   └── landscape-mode.js             # Shared horizontal runtime (orientation lock, 90deg fallback, Circle D-Pad, insets)
├── assets/
│   ├── hub-icon.svg                  # Vector source emblem
│   ├── hub-icon.png                  # Legacy 512×512 PNG emblem
│   ├── hub-icon-192.png              # Hub PWA 192×192 PNG icon (purpose: any)
│   ├── hub-icon-512.png              # Hub PWA 512×512 PNG icon (purpose: any)
│   ├── hub-icon-maskable-512.png     # Hub PWA 512×512 opaque maskable PNG (~14% safe-zone on #070B14)
│   └── covers/                       # 30 live 960×540 16:9 gameplay JPEG captures (<slug>.jpg)
├── games/                            # 30 standalone HTML5 game bundles & PWAs
│   ├── <standard-game-slug>/         # 29 games follow this clean modular layout:
│   │   ├── index.html                #   PWA head, viewport-fit=cover, canvas, HUD, touch pad, ../../js/pwa-install.js
│   │   ├── manifest.webmanifest      #   Per-game standalone PWA manifest (scope "./", 3 PNG icons)
│   │   ├── sw.js                     #   Per-game offline SW (gamespark-pwa-<slug>-v2)
│   │   ├── assets/                   #   icon.svg + icon-192.png, icon-512.png, icon-maskable-512.png
│   │   ├── css/style.css             #   100dvh layout, safe-area insets, touch-action: none, responsive overlays
│   │   └── js/                       #   engine.js (or rules.js), renderer.js, audio.js, storage.js, main.js (+ helpers)
│   └── dhaka-999/                    # Modular subfolder layout synced from sibling CarAmbu Android project:
│       ├── index.html, manifest.webmanifest, sw.js, assets/icon-*.png
│       ├── styles/main.css
│       └── src/                      #   main.js, config/{constants,i18n,stages}.js, core/{engine,gaBridge,rng,storage}.js,
│                                     #   render/{world,vehicle,effects}Renderer.js, ui/{hud,input}Controller.js, audio/soundEngine.js
├── downloads/                        # Signed offline Android APKs (v2-signed, API 24–35)
│   ├── SuperMario-v1.0.0.apk         #   2.57 MB (2,690,302 B) · com.supermario.prism
│   ├── SpaceShootMath-v1.0.0.apk     #   2.67 MB (2,797,486 B) · com.spaceshootmath.game
│   └── Dhaka999-AmbulanceRush.apk    #   0.17 MB (178,583 B)   · com.carambu.dhaka999
├── scripts/
│   ├── sync-games.mjs                # Syncs 3 Android-backed originals + APKs from sibling repos (strips keys/.git)
│   └── verify-pwa.mjs                # Static verifier for Hub + all 30 game manifests, icons, orientations & SW precaches
└── docs/
    ├── README.md                     # Documentation index & reading map
    ├── ARCHITECTURE.md               # This system architecture specification
    ├── DESIGN.md                     # v5 shihabCV design tokens & mobile touch UX guidelines
    ├── GAME_BEHAVIOR.md              # Complete 30-game rules, physics, scoring & control manual
    └── PLANNING.md                   # Release history, roadmap, QA matrix & Game #31+ onboarding runbook
```

> **Path Isolation Rule:** Each game bundle under `games/<slug>/` is self-contained for all gameplay code, styles, and icons. The **only** sanctioned parent-relative references are:
> 1. `../../js/pwa-install.js` — shared zero-dependency PWA install runtime (explicitly precached by every game's `sw.js`).
> 2. `../../js/landscape-mode.js` and `../../css/landscape-mode.css` — shared mobile/tablet horizontal play runtime and ergonomic touch stylesheet for the 26 landscape games (explicitly precached by each landscape game's `sw.js`).
> 3. `../../index.html` — standalone `← Hub` navigation back-link (automatically hidden when embedded inside the Hub Play Theatre iframe).

---

## 4. Dual-Scope 31-PWA Architecture

GamesPark lets players install either the **entire 30-game Hub** (`./index.html`) or **any single game individually** (`./games/<slug>/index.html?install=1`) as an independent full-screen Home Screen app on Android, iOS Safari, or Desktop Chromium.

### 4.1 Scope Isolation Strategy (Zero Hijacking)

Browsers resolve Service Worker control by longest matching scope prefix. To guarantee that the root Hub Service Worker never intercepts or serves stale caches for individual game PWAs:

1. **Hub Service Worker (`sw.js`, scope `./`):**
   - Cache name: `gamespark-hub-static-v3.3.0` (`CACHE_PREFIX = 'gamespark-hub-static-'`).
   - Precaches **45 verified Hub assets**: `./`, `./index.html`, `./manifest.webmanifest`, `./css/{style,landscape-mode}.css`, `./js/{app,catalog,save-vault,pwa-install,landscape-mode}.js`, all 5 Hub icon files, and all 30 `assets/covers/<slug>.jpg` captures.
   - **Strict fetch bypasses** (lines 180–183 of `sw.js`):
     - `relPath.startsWith('games/')` → bypassed (delegated to each game's own scoped SW).
     - `relPath === 'sw.js' || relPath.endsWith('/sw.js')` → bypassed (prevents SW self-caching).
     - `url.pathname.toLowerCase().endsWith('.apk')` → bypassed (prevents caching multi-MB binaries in Cache Storage).
     - Cross-origin requests & non-`GET` methods → bypassed.
   - **Caching strategies for Hub assets:**
     - HTML navigations (`mode === 'navigate'` / `destination === 'document'`): **Network-First** with `ignoreSearch` cache fallback → `./index.html` → `./` → `503` offline text response.
     - Media (`png|jpg|jpeg|webp|gif|svg|ico|woff2?|ttf|mp3|ogg|wav`): **Cache-First** with network fill.
     - JS/CSS/JSON: **Stale-While-Revalidate (SWR)** with `event.waitUntil()` background refresh.

2. **Per-Game Service Workers (`games/<slug>/sw.js`, scope `./games/<slug>/`):**
   - Each of the 30 games maintains its own versioned cache (`CACHE_PREFIX = 'gamespark-pwa-<slug>-'`, `CACHE_NAME = 'gamespark-pwa-<slug>-v3'` on landscape-mode updated games / `-v2` on unchanged adaptive titles).
   - Precaches `./`, `./index.html`, `./manifest.webmanifest`, `../../js/pwa-install.js` (plus `../../css/landscape-mode.css` and `../../js/landscape-mode.js` on the 26 landscape titles), all 3 raster PNG icons (`assets/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`), plus every CSS/JS/i18n asset in that game directory (zero duplicates, zero missing paths, never caches `sw.js`).
   - Uses **Network-First** for navigations with `caches.match(request, { ignoreSearch: true })` so standalone `?install=1` deep-links still boot offline!
   - Uses **Stale-While-Revalidate** for all static game assets and cleans up older `CACHE_PREFIX` versions on `activate` with `skipWaiting()` + `clients.claim()`.

### 4.2 Shared Zero-Dependency Install Runtime (`js/pwa-install.js`)

Loaded with `defer` by both `index.html` (`data-pwa-hub="true"`) and all 30 `games/<slug>/index.html` files (`data-pwa-app="<Game Title>"`), `js/pwa-install.js` provides:

- **Safe SW Registration:** Registers `./sw.js` (`scope: './'`) only on `https:` or `http:` localhost (`localhost`, `127.0.0.1`, `[::1]`, `*.localhost`); silently skips `file://` and restricted WebViews.
- **Context Detection:**
  - `isStandalone()`: Checks `navigator.standalone === true`, `(display-mode: standalone | window-controls-overlay | fullscreen)`, and `android-app://` referrer.
  - `inIframe`: Checks `window.self !== window.top`. Inside the Hub Play Theatre iframe, **floating install banners are 100% suppressed** so gameplay is never obscured.
  - `?install=1` query flag: Linked from every Hub card's `Install` button, Hero Spotlight, Details modal, and Play Theatre bar (`./games/<slug>/index.html?install=1`). Forces the compact floating install pill to display even if dismissed earlier in the session.
- **Native + Fallback Install UX:**
  - Stashes `beforeinstallprompt` (`e.preventDefault()`) and invokes `deferredPrompt.prompt()` on `[data-pwa-install]` click.
  - On browsers without `beforeinstallprompt` (iOS Safari, Firefox, or dismissed desktop prompts), opens `#gp-pwa-modal` — a self-styled, `v5 shihabCV` Dark/Light adaptive modal with platform tabs (`Android`, `iOS Safari`, `Desktop`) and exact step-by-step instructions.
  - Exposes `window.GamesParkPWA = { promptInstall, openGuide, closeGuide, isStandalone, canNativePrompt }`.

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
  SW-->>PWA: Precaches game bundle + ../../js/pwa-install.js
  PWA-->>Player: Mounts floating bottom install pill (respects safe-area-inset-bottom)
  Player->>PWA: Taps "Install" button
  alt Chromium Android / Desktop (beforeinstallprompt available)
    PWA->>Player: Triggers native OS install sheet (deferredPrompt.prompt)
    Player-->>PWA: Accepts -> appinstalled toast & standalone Home Screen icon
  else iOS Safari / Unsupported browser
    PWA->>Player: Opens v5-themed Install Guide modal (auto-selects iOS Safari tab)
  end
```

---

## 5. Hub Play Theatre Iframe Protocol & Standalone Game Contract

### 5.1 Play Theatre Lifecycle (`js/app.js`)

Launching any game from the Hero Spotlight, Game Grid, Details modal, or Save Vault opens `#theatre-modal`:

1. **Setup:** Records the game in `mhs_arcade_recent_v1` (capped at 16 entries), populates title/genre/Install Shortcut/Tab/APK toolbar links, builds the slide-out Controls drawer directly from `GAME_CATALOG[i].controls`, and assigns `theatreIframe.src = g.playUrl` (`allow="fullscreen; autoplay; gamepad"`).
2. **Focus Handoff:** On `iframe.onload`, calls `theatreIframe.contentWindow?.focus()` so keyboard bindings work immediately without an extra click.
3. **Body & Watermark Hygiene:** Locks body scroll (`document.body.style.overflow = 'hidden'`), and CSS `body:has(#theatre-modal:not([hidden])) .hub-dev-watermark { display: none !important; }` hides the Hub corner watermark so the embedded game owns the viewport.
4. **Responsive Full-Bleed & Mobile/Tablet Landscape Mode:** Below `1024px` and on coarse/touch tablets up to `1366px`, `.theatre-shell` expands full-bleed (`100vw × 100dvh`) and collapses `.theatre-bar` into a sleek floating corner/edge `← Hub | ⋮` pill (auto-oriented along the virtual top-center edge when an embedded landscape game is CSS-rotated 90° in portrait). Expanding the bar overlays `.theatre-stage` without resizing the game canvas. For `orientation: 'landscape'` titles on touch devices, `openTheatre()` attempts native Fullscreen (standard + `webkitRequestFullscreen`) and `screen.orientation.lock('landscape')` synchronously inside the launch click gesture, while `GamesParkLandscape` inside the game provides an instant CSS 90° fallback on iOS Safari / rotation-locked devices and syncs live state via `GAMESPARK_LANDSCAPE_STATE` / `GAMESPARK_REQUEST_LANDSCAPE` / `GAMESPARK_EXIT_TO_HUB` messages.
5. **Clean Teardown (`closeTheatre()`):** Unlocks screen orientation (`screen.orientation.unlock()`), exits Document Fullscreen if active, resets `theatreIframe.src = 'about:blank'` (immediately halting game `requestAnimationFrame` loops and Web Audio contexts for zero background CPU), mirrors the game's `saveKey` (and optional `legacySaveKey`) to IndexedDB & Android Bridge, and calls `refreshDashboard()`.

### 5.2 Standalone vs. Embedded Navigation Contract

Every game inspects `window.self === window.top` on boot:
- **Standalone / Direct Tab / Installed PWA (`window.self === window.top`):** Renders a crisp `← Hub` navigation anchor linking to `../../index.html` in the top HUD so players can effortlessly return to the 30-game catalog.
- **Embedded in Hub Play Theatre (`window.self !== window.top`):** Automatically hides the in-game `← Hub` link because the Play Theatre top bar already provides `#theatre-close` (`← Hub`), eliminating duplicate navigation controls.

### 5.3 Deterministic Verification Contract (`window.__GA__`)

All 30 games implement a standardized runtime inspection & automation interface:
- `window.__GA__` (`version: 1`): Exposes `getState()` (and alias `state`), `start(...)`, `reset(...)`, and `status` (plus optional `step(...)` / `progress()` on compatible engines) for headless simulation checks, Playwright QA sweeps, and deterministic `960×540` live cover capture.
- Semantic `data-ga-*` DOM hooks (`data-ga-ui="start|pause|resume|restart|reset"`, `data-ga-score`, `data-ga-title`, etc.) allow QA automation to drive UI state transitions reliably without brittle CSS selector assumptions.

```mermaid
sequenceDiagram
  actor Player
  participant App as Hub (js/app.js)
  participant Vault as js/save-vault.js
  participant Iframe as #theatre-iframe (Game)
  participant GStore as Game storage.js

  Player->>App: Clicks Play / Continue on Game Card
  App->>App: recordRecent(id) + set iframe.src + lock scroll
  Iframe-->>App: iframe.onload -> contentWindow.focus()
  loop Active Gameplay
    Player->>Iframe: Keyboard / Mouse / Multi-Touch input
    Iframe->>GStore: Save stage, score, plays (on stage clear / pause / throttle)
    GStore->>GStore: Write Layer 1 (localStorage) + Layer 2 (IDB) + Layer 3 (APK Bridge)
    GStore->>App: window.parent.postMessage({ type: 'GAMESPARK_STATS_UPDATE', gameId, saveKey, data })
    App->>Vault: syncLiveUpdate(saveKey, payload)
    App->>App: refreshDashboard() (live score, Continue badge, metrics)
  end
  Player->>App: Clicks "← Hub" or presses Esc
  App->>Iframe: iframe.src = 'about:blank' (stops rAF + audio)
  App->>Vault: mirrorKeyToCache(saveKey)
  App->>App: refreshDashboard()
```

---

## 6. 4-Layer Save Vault Persistence Architecture

Both the Hub (`js/save-vault.js`) and every standalone game (`games/<slug>/js/storage.js`, or `src/core/storage.js` in `dhaka-999`) share a unified 4-layer persistence protocol:

| Layer | Mechanism | Store / Identifier | Role & Failure Resilience |
| :--- | :--- | :--- | :--- |
| **Layer 1** | Synchronous `localStorage` | 3 Hub pref keys + 31 game/legacy keys | Zero-latency synchronous boot paint and same-origin game state reads. |
| **Layer 2** | Asynchronous IndexedDB | DB `gamespark_cache_v1` (v1), object store `saves` | Durable mirror that automatically restores wiped or stale `localStorage` on boot/resume. |
| **Layer 3** | Native Android WebView Bridge *(optional)* | `window.GamesParkStorage` or `window.AndroidStorage` (`getItem`/`setItem`, `get`/`set`, `load`/`save`) | Persists progress directly to native Android SharedPreferences / files inside offline APK wrappers. |
| **Layer 4** | Live Cross-Context Event Bus | `window.postMessage('GAMESPARK_STATS_UPDATE')` + `window.storage` + `focus`/`visibilitychange` (80 ms debounce) | Real-time Hub updates during Play Theatre sessions, full-tab returns, and mobile app resume. |

### 6.1 Non-Destructive Reconciliation & Backup Engine (`js/save-vault.js`)

When hydrating on boot/resume (`hydrateAllFromCache()`) or importing a backup (`importAllSaves()`), `reconcileKeyValues()` and `mergeGameObjects()` never clobber higher progress:

- **Monotonic High-Water Marks (`Math.max`):** `bestScore`, `highScore`, `bestSquare`, `bestHex`, `endlessBest`, `level`, `maxLevel`, `stage`, `bestStage`, `bestWave`, `plays`, `gamesPlayed`, `totalArrows`, `bestStreak`, `lastPlayed`, `updatedAt`.
- **Set-Union Collections:**
  - Numeric unions: `cleared[]`, `clearedLevels[]`, `clearedPages[]`, `clearedStages[]`.
  - String unions: `unlockedSkins[]`, `mhs_arcade_favs_v1`, `mhs_arcade_recent_v1` (capped at 16).
  - Map max-merges: `bestScores{}`, `stars{}` (used by `dhaka-999`).
- **Backup Format (`mhs-arcade-saves-v1`):** The topbar **`Saves`** modal exports `MHS-Arcade-Saves-YYYY-MM-DD.json` containing `{ schema, app, exportedAt, hub, games, raw }` and imports either structured backups or flat key-value JSON strictly filtered against the `ALL_MANAGED_KEYS_SET` allowlist.

### 6.2 Canonical Storage Key Registry (3 Hub Keys + 30 Games)

**Hub Preferences (`HUB_PREF_KEYS`):**
- `mhs_arcade_theme_v1` — `'dark'` | `'light'`
- `mhs_arcade_haptics_v1` — `'on'` | `'off'` (global vibration/haptics preference synced live across Hub, Play Theatre, and all 30 games via `window.GamesParkHaptics`)
- `mhs_arcade_favs_v1` — JSON array of favorite game slugs
- `mhs_arcade_recent_v1` — JSON array of up to 16 recently launched game slugs

**All 30 Game Save Keys (`js/catalog.js`):**

| # | Slug | Save Key | Legacy / Special Fields | Progress Unit |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `super-mario` | `supermario_prism_save_v1` | `cleared[]` (0..7), `worldIndex`, `bestScore` | `World 1-1`..`World 6-1` (8 Worlds) |
| 2 | `space-shoot-math` | `gamespark_space_shoot_math_save_v1` | Legacy `spaceshootmath_best_v1`, `mode`, `wave` | `Wave N` / `Endless · Wave N` |
| 3 | `dhaka-999` | `dhaka999_n3_save_v1` | `bestScores{}`, `stars{}`, `endlessBest`, `currentStageId` | `Zone 1..7` / `Endless N3 Rush` |
| 4 | `block-buster` | `blockbuster_hexsq_save_v1` | `bestSquare`, `bestHex`, `unlockedSkins[]`, live mid-board snapshot | `Square/Hex · Lv.N` |
| 5 | `color-arrow-escape` | `colorarrow_escape_save_v1` | `clearedLevels[]`, `maxLevel`, `totalArrows`, live mid-board snapshot | `Level N` (50+ Mazes) |
| 6 | `lost-crown` | `gamespark_lost_crown_save_v1` | `makeSaveReader` unified schema | `Stage 1/3`..`3/3` |
| 7 | `cannoli-fury` | `gamespark_cannoli_fury_save_v1` | `makeSaveReader` unified schema | `Stage 1/3`..`3/3` |
| 8 | `neon-rage` | `gamespark_neon_rage_save_v1` | `makeSaveReader` unified schema | `Stage 1/3`..`3/3` |
| 9 | `yomi-blade` | `gamespark_yomi_blade_save_v1` | `makeSaveReader` unified schema | `Act 1/3`..`3/3` |
| 10 | `shank-fury` | `gamespark_shank_fury_save_v1` | `makeSaveReader` unified schema | `Stage 1/3`..`3/3` |
| 11 | `little-orpheus` | `gamespark_little_orpheus_save_v1` | `makeSaveReader` unified schema | `Act 1/3`..`3/3` |
| 12 | `unruly-heroes` | `gamespark_unruly_heroes_save_v1` | `makeSaveReader` unified schema | `Stage 1/3`..`3/3` |
| 13 | `oddmar-viking` | `gamespark_oddmar_viking_save_v1` | `makeSaveReader` unified schema | `Stage 1/3`..`3/3` |
| 14 | `huntdown-cyber` | `gamespark_huntdown_cyber_save_v1` | `makeSaveReader` unified schema | `Sector 1/3`..`3/3` |
| 15 | `leos-fortune` | `gamespark_leos_fortune_save_v1` | `makeSaveReader` unified schema | `Stage 1/3`..`3/3` |
| 16 | `dead-cells-crypt` | `gamespark_dead_cells_crypt_save_v1` | `makeSaveReader` unified schema | `Biome 1/4`..`4/4` |
| 17 | `teslagrad-spark` | `gamespark_teslagrad_spark_save_v1` | `makeSaveReader` unified schema | `Floor 1/4`..`4/4` |
| 18 | `gris-bloom` | `gamespark_gris_bloom_save_v1` | `makeSaveReader` unified schema | `Chapter 1/4`..`4/4` |
| 19 | `never-alone` | `gamespark_never_alone_save_v1` | `makeSaveReader` unified schema | `Chapter 1/4`..`4/4` |
| 20 | `lost-words` | `gamespark_lost_words_save_v1` | `makeSaveReader` unified schema | `Page 1/4`..`4/4` |
| 21 | `dead-rain` | `gamespark_dead_rain_save_v1` | `makeSaveReader` unified schema | `Stage 1/3`..`3/3` |
| 22 | `ebenezer-ghosts` | `gamespark_ebenezer_ghosts_save_v1` | `makeSaveReader` unified schema | `District 1/3`..`3/3` |
| 23 | `nyxquest-wings` | `gamespark_nyxquest_wings_save_v1` | `makeSaveReader` unified schema | `Temple 1/3`..`3/3` |
| 24 | `little-nightmares` | `gamespark_little_nightmares_save_v1` | `makeSaveReader` unified schema | `Deck 1/3`..`3/3` |
| 25 | `ninja-arashi` | `gamespark_ninja_arashi_save_v1` | `makeSaveReader` unified schema | `Stage 1/3`..`3/3` |
| 26 | `altos-adventure` | `gamespark_altos_adventure_save_v1` | `makeSaveReader` unified schema | `Cycle N` (Endless) |
| 27 | `grimvalor-souls` | `gamespark_grimvalor_souls_save_v1` | `makeSaveReader` unified schema | `Act 1/3`..`3/3` |
| 28 | `typoman-words` | `gamespark_typoman_words_save_v1` | `makeSaveReader` unified schema | `Puzzle 1/5`..`5/5` |
| 29 | `haak-wasteland` | `gamespark_haak_wasteland_save_v1` | `makeSaveReader` unified schema | `Zone 1/3`..`3/3` |
| 30 | `grayland-flight` | `gamespark_grayland_flight_save_v1` | `makeSaveReader` unified schema | `Zone 1/4`..`4/4` |

---

## 7. Mobile Touch & Game Engine Architecture

Every game under `games/<slug>/` runs a deterministic fixed-timestep (`FIXED_DT = 1 / 60`) Canvas 2D loop decoupled from DOM/input handling:

- **HiDPI Responsive Viewport:** Uses `100dvh` (with `100vh` fallback), `viewport-fit=cover`, and `window.devicePixelRatio` clamped (`≤ 2`) for crisp retina rendering without mobile GPU memory spikes.
- **Unified Pointer Event Multi-Touch Pipeline:** Virtual gamepad and direct-touch controls bind `pointerdown`, `pointerup`, `pointercancel`, and `lostpointercapture` with `setPointerCapture(e.pointerId)` or per-`pointerId` tracking maps so left-thumb movement and right-thumb combat/jump/ability inputs operate simultaneously with zero dropped releases.
- **Stuck-Key & Lifecycle Safety:** Global `window` `blur`, `visibilitychange`, and `pagehide` listeners flush active input maps and persist saves immediately.
- **iOS Safari & Android Chrome Hardening:** Enforces `overscroll-behavior: none`, `touch-action: none` on game surfaces/controls, `-webkit-touch-callout: none` + `user-select: none` to block long-press text menus, `env(safe-area-inset-*)` padding for Dynamic Island/home bar clearance, and first-gesture Web Audio `AudioContext.resume()` unlocking.

*(See [DESIGN.md](./DESIGN.md) for exact touch sizing, thumb-zone schematics, and Pointer Capture state diagrams.)*

---

## 8. Android APK Sync & CI Release Pipeline

### 8.1 Sibling Android Repository Sync (`scripts/sync-games.mjs`)

Three flagship titles (`super-mario`, `space-shoot-math`, `dhaka-999`) have companion native Android WebView wrapper projects in sibling directories (`../SuperMario`, `../SpaceShootMath`, `../CarAmbu`). Running `node scripts/sync-games.mjs` (or `--dry-run`) copies their `game/` web bundles into `games/<slug>/` and their v2-signed APKs into `downloads/`, while strictly filtering out `.git`, `node_modules`, `.DS_Store`, `Thumbs.db`, and all signing secret extensions (`.jks`, `.keystore`, `.p12`, `.pem`, `.key`).

> **Caution:** Because `sync-games.mjs` replaces `games/<slug>/` from sibling repos, re-apply or preserve GamesPark's per-game `manifest.webmanifest`, `sw.js`, PNG icons, and mobile enhancements after running a full sync.

### 8.2 Automated GitHub Release Workflow (`.github/workflows/release.yml`)

Pushing a semver tag (`vX.Y.Z`) or triggering `workflow_dispatch` runs `verify-and-release` on `ubuntu-latest` (Node.js 20):

1. **Tag Format Gate:** Enforces `^v[0-9]+\.[0-9]+\.[0-9]+$`.
2. **Static Syntax & Manifest Verification:** Recursively walks the repository, executes `node --check` on every `.js`/`.mjs` file, and validates `JSON.parse()` on every `.webmanifest` (all 31 manifests).
3. **Offline Web Hub Archive:** Packages `GamesPark-vX.Y.Z-web.zip` (excluding `.git/*`, `.github/*`, `scripts/*`, `downloads/*.apk`) and computes its `SHA-256` checksum.
4. **Release Notes & Publish:** Extracts the matching `## [X.Y.Z]` section from `CHANGELOG.md`, appends the SHA-256 digest, and creates or updates the GitHub Release via `gh release`.
