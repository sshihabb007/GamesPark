# MHS Arcade · GamesPark — Design System & Pro-Mobile UX Specification

> **Related Docs:** [Documentation Index](./README.md) · [Project Rules (AGENTS.md)](../AGENTS.md) · [Realism Standards](./REALISM_STANDARDS.md) · [Graphics & VFX Guide](./GRAPHICS_AND_VFX_GUIDE.md) · [New Game Contract](./NEW_GAME_CONTRACT.md) · [System Architecture](./ARCHITECTURE.md) · [39-Game Behavior Spec](./GAME_BEHAVIOR.md) · [Planning & QA Matrix](./PLANNING.md)

## 1. Visual Identity & `v5 shihabCV` Theme System

The GamesPark Hub (`index.html`, `css/style.css`) and cross-game PWA install UI (`js/pwa-install.js`) strictly implement the **`v5 shihabCV`** design language—featuring a crisp deep-midnight **Dark Mode** (default) and a warm editorial parchment **Light Mode** (`body.light-mode`).

Theme state persists under `mhs_arcade_theme_v1` in the 4-layer Save Vault. Toggling the theme via `#btn-theme` updates `document.body.classList`, `document.documentElement.style.colorScheme`, `aria-pressed`, and `<meta name="theme-color">` (`#070B14` in Dark Mode ↔ `#F2EFE9` in Light Mode) so browser chrome and mobile status bars stay visually seamless.

### 1.1 Core Surface & Typography Tokens (`css/style.css`)

| Semantic Role | CSS Custom Property | Dark Mode (`:root`) | Warm Light Mode (`body.light-mode`) |
| :--- | :--- | :--- | :--- |
| **Canvas / Page Background** | `--bg-dark` | `#070B14` | `#F2EFE9` |
| **Card / Section Surface** | `--bg-card` | `#111526` | `#FAF8F2` |
| **Interactive Hover Surface** | `--bg-hover` | `#1A2033` | `#E8E4DB` |
| **Elevated Header / Footer Surface** | `--surface-elevated` | `color-mix(in srgb, #111526 82%, #1A2033 18%)` | `color-mix(in srgb, #FAF8F2 70%, #E8E4DB 30%)` |
| **Primary Hairline Border** | `--border-color` | `#1F293B` | `#D5CFC4` |
| **Strong / Control Border** | `--border-strong` | `#2E3B52` | `#BEB6A7` |
| **Primary Ink / Text** | `--text-main` | `#F8FAFC` | `#36312B` |
| **Muted / Secondary Text** | `--text-muted` | `#94A3B8` | `#736C61` |
| **Modal Backdrop Overlay** | `--overlay-bg` | `rgba(7, 11, 20, 0.78)` | `rgba(54, 49, 43, 0.48)` |
| **Card Shadow** | `--shadow-card` | `0 10px 28px rgba(0, 0, 0, 0.26)` | `0 8px 24px rgba(54, 49, 43, 0.08)` |
| **Modal Shadow** | `--shadow-modal` | `0 24px 64px rgba(0, 0, 0, 0.58)` | `0 24px 64px rgba(54, 49, 43, 0.22)` |

### 1.2 Brand Accents, Ambient Glows & Semantic Tag Palette

| Token Group | CSS Variable | Dark Mode Value | Light Mode Value | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Primary Brand** | `--primary-color` | `#3B82F6` | `#3B82F6` | Focus rings, active borders, links, Install CTA |
| **Secondary Brand** | `--secondary-purple` | `#8B5CF6` | `#8B5CF6` | Signature flagship gradient accents |
| **Brand Gradient** | `--brand-gradient` | `linear-gradient(135deg, #3B82F6 0%, #8B5CF6 100%)` | `linear-gradient(135deg, #3B82F6 0%, #6366F1 100%)` | Hero Play FAB, flagship 3px top accent bars |
| **Ambient Glow 1 / 2** | `--hero-glow-1`, `--hero-glow-2` | `rgba(168,85,247,0.25)` / `rgba(59,130,246,0.15)` | `rgba(168,85,247,0.15)` / `rgba(59,130,246,0.10)` | Fixed top radial `.bg-ambient` glow |
| **Green (APK / Cleared)** | `--tag-green-bg` / `--green-fg` | `rgba(16,185,129,0.12)` / `#34D399` | `rgba(16,185,129,0.12)` / `#047857` | APK buttons, cleared badges, PWA installed state |
| **Orange (Score / Gold)** | `--tag-orange-bg` / `--orange-fg` | `rgba(245,158,11,0.12)` / `#FBBF24` | `rgba(245,158,11,0.12)` / `#B45309` | High scores, combined telemetry score |
| **Blue (Stage / PWA)** | `--tag-blue-bg` / `--blue-fg` | `rgba(59,130,246,0.12)` / `#60A5FA` | `rgba(59,130,246,0.12)` / `#1D4ED8` | Stage pills, PWA Install buttons, developer links |
| **Purple (Feature Tag)** | `--tag-purple-bg` / `--purple-fg` | `rgba(168,85,247,0.12)` / `#C084FC` | `rgba(168,85,247,0.12)` / `#7E22CE` | Hero spotlight semantic tag variant |
| **Pink / Rose (Favorites)** | `--tag-pink-bg` / `--pink-fg` / `--rose-fg` | `rgba(236,72,153,0.12)` / `#F472B6` / `#FB7185` | `rgba(236,72,153,0.12)` / `#BE185D` / `#BE123C` | Favorites, Theatre `← Hub` button, error notices |

> **Theme Strictness Rule:** Structural UI elements never hardcode hex surfaces; they consume CSS custom properties so toggling `.light-mode` updates every component cleanly (including the injected `.gp-pwa-banner` and `#gp-pwa-modal` via matching `--gp-pwa-*` tokens in `js/pwa-install.js`).

---

## 2. Typography, Spacing & Elevation

- **Primary Font Stack:** `'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif` (loaded with weights `400`, `500`, `600`, `700`, `800`).
- **Monospace Keycaps (`<kbd>`):** `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` at `0.72rem` / `700`.
- **Tabular Numerals:** All counters, scores, hero pagination (`1 / 39`), speedometers/lap timers, pill counts, and telemetry tiles use `font-variant-numeric: tabular-nums` to eliminate layout jitter during live updates.
- **Scale & Radius Tokens:**
  - Hero Title (`h1`): `clamp(1.45rem, 2.5vw, 2.05rem)`, `800` weight, `-0.025em` tracking, `1.18` line-height.
  - Section Headers (`h2`): `1.32rem`, `800` weight, `-0.02em` tracking.
  - Card Titles (`.card-title`): `1.04rem`, `700` weight, `1.28` line-height.
  - Body / Descriptions: `0.84rem`–`0.90rem`, `1.54`–`1.64` line-height.
  - Radii: `--radius-sm: 6px` (buttons, pills, tags), `--radius-md: 8px` (inputs, stat boxes, inner panels), `--radius-lg: 12px` (cards, spotlight, toolbar), `14px` (Details, Garage & Save Vault modals), `999px` (category pills, watermarks & badges).

---

## 3. Hub UI Component Anatomy & Responsive Breakpoints

### 3.1 Component Structure

1. **Sticky Glass Topbar (`.topbar`):** `backdrop-filter: blur(14px)` over `88%` `--bg-dark`. Houses the `MHS Arcade · GamesPark` brand + `by Mehedi Hasan Shihab ↗` link, instant search (`/` shortcut + clear button), `39 Games` live status pill, **`Install App`** (`data-pwa-install="hub"`), **`Saves`** vault button with live count badge, **`GFX: AUTO`** quality toggle (`data-gp-quality-toggle="hub"`), **`Haptics`** toggle (`data-gp-haptics-toggle="hub"`), and Dark/Light theme toggle.
2. **Hero Featured Spotlight (`.hero-spotlight`):** Two-column (`1.15fr : 1fr`) flagship showcase capped by a 3px Blue→Purple gradient bar. Features a 16:9 live cover with scrim, genre badge, `1 / 39` counter, circular Play FAB, horizontal touch swipe (`|dx| > 45px`), cached progress pills, primary `Play Now` / `Continue` CTA, `Install Shortcut` (`?install=1`), `Open Full Tab`, conditional `Android APK`, and a horizontal scroll-snap 39-game thumbnail strip with prev/next steppers.
3. **Telemetry Metrics Strip (`.metrics-strip`):** 4 equal cards showing Playable Titles (`39`), Signed Android APKs (`3 Ready`), Combined High Score (live), and Favorites count.
4. **Filter & Sort Shell (`.toolbar`):** 10 live-counted pills (`All Games`, `Action`, `Platformer`, `Metroidvania`, `Puzzle`, `Endless & Flight`, `Arcade Math`, `Driving`, `Favorites ♥`, `Recently Played`), live filtered count (`39 titles`), and sort dropdown (`Featured`, `Title (A–Z)`, `Your Best Score`).
5. **Curated 39-Game Grid (`.games-grid`):**
   - Media header: `16:9` cover (`960×540`), hover zoom (`scale(1.04)`), genre pill, `PWA · HTML5` or `APK · <size>` badge, circular Favorite toggle (`♡` / `♥`).
   - Card body: Title + language chip (`EN` / `EN · বাংলা`), 3-line clamped tagline, cached progress bar (`stageLabel` + `Best` / `Plays` / `Cleared`), and separated footer actions: primary **`▶ Play` / `▶ Continue`** button, **`Info`**, **`Install`** (`?install=1`), and conditional **`APK ⬇`**.
6. **Modals & Overlays:**
   - **Built-In Play Theatre (`#theatre-modal`):** Dark stage (`#070B14`) with single-row `.theatre-bar` (`← Hub`, Title, Genre, Developer link, `GFX: AUTO`, `Vibe`, Controls drawer toggle, Restart, Fullscreen, Install, Tab ↗, APK ⬇, collapse `▲`), slim `20px` `#theatre-float-expand` pull-tab on touch devices, and full-flex `#theatre-iframe`.
   - **Game Details Modal (`#details-modal`):** 16:9 cover header, cached 4-stat progress grid, 2-column Highlights & Controls cards, and a pinned bottom `.details-actions` bar.
   - **Save Vault Modal (`#saves-modal`):** 4 summary stats (`Games Played 0 / 39`, `Total Plays`, `Combined High Score`, active `Cache Status`), Export/Import `.json` buttons, status feedback banner, and scrollable per-game resume list.
   - **PWA Install UI (`js/pwa-install.js`):** Compact floating bottom `.gp-pwa-banner` (standalone games only; never inside iframes) and tabbed `#gp-pwa-modal` (`Android`, `iOS Safari`, `Desktop`).

### 3.2 Hub Responsive Breakpoints (`css/style.css`)

| Breakpoint | Grid & Spotlight | Navigation & Controls | Play Theatre |
| :--- | :--- | :--- | :--- |
| **Desktop (`> 1024px`)** | 3-col grid, 2-col spotlight, 4-col metrics | Single-row topbar, wrapped filter pills | Centered `max-width: 1440px`, `12px` padding, rounded frame |
| **Tablet (`≤ 1024px`)** | 2-col grid, 1-col stacked spotlight | Filter pills switch to horizontal `scroll-snap` rail (hidden scrollbar) | Full-bleed `100vw × 100dvh`, `0px` radius/border, collapsible bar |
| **Mobile Portrait (`≤ 768px`)** | 1-col grid, 2×2 metrics, 2×2 modal stats | 2-row topbar (search wraps full width), hides `stat-pill` & `/` kbd hint | Full-bleed stage with collapsed `20px` `#theatre-float-expand` pull-tab |
| **Compact Phone (`≤ 500px`)** | 1-col grid | Icon-only `Saves` button (`34×34px`), compact `Install App` pill, compact watermark | Hides `Install` text label (icon stays visible) |
| **Phone Landscape (`max-height: 500px` & `max-width: 960px`)** | 2-col grid, 2-col compact spotlight, 4-col metrics | Hides `.hub-intro-bar` to maximize above-the-fold density | Ultra-compact overlay bar + `20px` top-center pull-tab |

---

## 4. Universal Mobile UX & Touch Interaction Contract (All 39 Games)

Every standalone game under `games/<slug>/` adheres to a unified mobile-first interaction specification engineered for **iPhone Safari** (`390×844` portrait, `844×390` landscape) and **Android Chrome** (`412×915` portrait, `915×412` landscape).

### 4.1 Viewport, Safe Areas & Browser Gesture Lock

1. **Meta Viewport:**
   ```html
   <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
   ```
2. **Dynamic Full-Viewport Sizing:** Root container uses `height: 100vh; height: 100dvh; overflow: hidden; overscroll-behavior: none;` so iOS Safari's collapsing URL bar never clips touch controls and pull-to-refresh / rubber-banding are eliminated.
3. **Notch, Dynamic Island & Home Indicator Safe Areas:** Top HUD bars apply `padding-top: max(6px, env(safe-area-inset-top))` and horizontal safe-area clearance; bottom virtual gamepads consume `--gp-pad-left`, `--gp-pad-right`, and `--gp-pad-bottom` safe-margin tokens.
4. **Native Touch Hygiene (Zero Selection / Callout Popups):** Canvas and all control layers enforce `touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent;`.
5. **iOS Safari Web Audio Unlock:** Every game binds a first-gesture unlock handler (`pointerdown`, `touchstart`, `mousedown`) calling `audioContext.resume()` so synthesized soundtracks and engine audio play immediately on iOS.

### 4.2 Control Archetypes Across All 39 Games

1. **Dual-Thumb Pro-Mobile Circle D-Pad v2 + MOBA Action Arc (`33` games):** All `9` Flagship 3D WebGL Driving/Moto/Combat titles + `24` Action, Platformer, Metroidvania, and Driving titles. Bottom-left renders the shared 4-way inline SVG Circle D-Pad v2 (analog steering/movement on phones; discrete `68px` buttons on tablets); bottom-right renders the MOBA Quarter-Circle Action Arc (`GAS`/`ATTACK`/`JUMP`, `BRAKE`/`DASH`, `NITRO`/`BOOST`/`WHEELIE`, `WEAPON`/`FLIP`).
2. **Direct-Touch Canvas + Ergonomic Toolbar (`4` games):**
   - `block-buster` (`any`): Direct drag from 3-piece tray with `TOUCH_DRAG_Y_OFFSET = 92px` thumb lift, per-slot `44px` `↻` rotate buttons, and Bomb toggle.
   - `color-arrow-escape` (`any`): Direct tap-to-release arrows, drag-to-pan, pinch-to-zoom, and `≥44px` bottom toolbar (`Peek`, `−`, `+`, `100%`, `Hint`).
   - `altos-adventure` & `grayland-flight`: Direct canvas touch paired with dedicated labeled touch pads.
3. **Adaptive Numeric Keypad (`1` game):**
   - `space-shoot-math` (`any`): Switches between a **4×3 portrait grid (`52px` keys)** and a **6×2 landscape grid (`48px` keys)** docked below `ATMOSPHERE_Y = 0.835`.
4. **Hybrid Movement + Touch-Drag / Word Scrambler (`3` games):**
   - `lost-words`, `nyxquest-wings`, and `typoman-words` combine dual-thumb movement with direct touch-drag magic words / marble pillars / one-tap `≥44px` letter scrambler tiles.

### 4.3 Multi-Touch Pointer Capture & Reference-Counter Shield

To guarantee simultaneous left-thumb steering/movement and right-thumb gas/brake/combat/jump with **zero stuck keys** across iOS Safari and Android Chrome, `js/landscape-mode.js` layers a global capture-phase multi-pointer reference-counter shield atop per-control Pointer Capture:

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Active: pointerdown (e.preventDefault, audio unlock, optional vibrate 12ms)
  Active --> Active: setPointerCapture(pointerId) + track pointerId in guarded Set
  Active --> Active: Second thumb pointerdown on opposite zone (simultaneous)
  Active --> Released: pointerup / pointercancel / lostpointercapture (delete pointerId)
  Active --> ForceCleared: window blur / visibilitychange hidden / Pause / Modal open
  Released --> Idle: Set size === 0 -> clear action state and remove .pressed
  ForceCleared --> Idle: Clear ALL pointer Sets, D-Pad analog vector & virtual keys
```

---

## 5. Pro-Mobile Landscape Circle D-Pad v2, MOBA Action Arc & 3D UI Ergonomics

All `36` landscape titles (including all `9` Flagship 3D WebGL games) and `3` `dpad-only` adaptive titles load **`css/landscape-mode.css`** (after their own `css/style.css`) and **`js/landscape-mode.js`**, enforcing a unified, ergonomic mobile gaming layout inspired by flagship console-on-mobile standards.

```mermaid
flowchart TD
  subgraph STAGE["Virtual Landscape Stage (915x412 · 844x390 · or CW-90 Rotated 390x844 via --gp-stage-w)"]
    PULLTAB["Slim 20px Play Theatre Pull-Tab (#theatre-float-expand)\nTop-Center Clearance: top >= 24px across x=[430..485] / [395..450]"]

    subgraph TOPHUD["Top Single-Row HUD (padding-top: var(--gp-hud-pad-top))"]
      HUBBTN["<- Hub (#btn-hub)\nVisible standalone & embedded touch\n(emits GAMESPARK_EXIT_TO_HUB)"]
      FXBTN["FX Layers (8/8)\nCollapsible Drawer (top-left below HUD)"]
      RIGHTHUD["CAM · Assists · Touch · Mute · Pause"]
    end

    PLAYFIELD["Unobstructed Center 3D/2D Playfield\n(Side-Docked Garage leaves right 55%+ clear)"]

    subgraph BOTTOM["Corner-Free Bottom Thumb Zones (B >= 28px)"]
      DPAD["Zone 1 (Bottom-Left · L >= 40px, B >= 28px)\n4-Way Inline SVG Circle D-Pad v2\n(142-166px ring · 54-66px puck · -22px catch halo)"]
      UTIL["Zone 2 (Bottom-Center)\nOptional 50x50px Utility Row\n+ Subtle .dev-watermark (Mehedi Hasan Shihab)"]
      MOBA["Zone 3 (Bottom-Right · R >= 28px, B >= 28px)\nMOBA Quarter-Circle Action Arc (200x184px)\nprimary 76px · arc-1/2 58px · arc-3 56px · arc-4 52px"]
    end
  end

  PULLTAB --> TOPHUD --> PLAYFIELD --> BOTTOM
```

### 5.1 4-Way Inline SVG Circle D-Pad v2 (`js/landscape-mode.js` + `css/landscape-mode.css`)

| Property / Token | Live Value (`css/landscape-mode.css`) | Purpose & Ergonomic Guarantee |
| :--- | :--- | :--- |
| **Left Safe Margin (`--gp-pad-left`)** | `max(40px, clamp(36px, 5.2vw, 56px), calc(var(--gp-safe-left) + 32px))` | Enforces **`L >= 40px`** inward clearance from curved screen corners, camera cutouts, and OS back-swipe edges. |
| **Bottom Safe Margin (`--gp-pad-bottom`)** | `max(30px, clamp(26px, 7.2vh, 42px), calc(var(--gp-safe-bottom) + 24px))` | Enforces **`B >= 28px`** (`30px` floor) above the iOS Home Indicator and Android gesture bar. |
| **Outer Ring Diameter (`--gp-dpad-size`)** | `clamp(142px, 36.5vmin, 166px)` | Generous left-thumb travel radius for smooth analog steering & crisp 4-way holds. |
| **Sculpted Puck (`--gp-dpad-puck`)** | `clamp(54px, 14vmin, 66px)` | Glossy spherical thumbstick puck with spring-back transition & active cyan rim highlight. |
| **Forgiving Touch-Catch Halo** | `.gp-circle-dpad::before { inset: -22px; }` | Invisible `-22px` expanded touch capture ring preventing missed left-thumb landings. |
| **Directional Visuals & Feedback** | 4 inline SVG chevrons (`.gp-dpad-arrow svg`), conic glow arc (`--gp-dpad-angle`, `--gp-dpad-mag`), press-ripple pulse, axis hysteresis (`enter: 0.34`, `exit: 0.26`) | Crisp resolution-independent arrows (never broken Unicode glyphs), live analog angle feedback via `getDpadVector()` / `onDpadAnalog()`, and zero chattering on diagonal transitions. |
| **Form-Factor Scoping** | Auto-mounts on `formFactor === 'phone'` (`html.gp-dpad-phone`); tablets keep enlarged discrete buttons (`68px` / `76px`); desktop stays untouched | Tailored ergonomics per screen class with zero desktop clutter. |

### 5.2 MOBA 3-Zone Action Arc Ergonomics (`.gp-moba-arc` & `.gp-moba-util-row`)

On phones, right-hand action clusters automatically transform into a **200×184px Quarter-Circle Radial Arc** anchored inward at **`R >= 28px`** (`--gp-pad-right: max(30px, clamp(26px, 3.8vw, 44px), calc(var(--gp-safe-right) + 24px))`) and **`B >= 28px`** (`--gp-pad-bottom`):

| Arc Slot (`data-gp-arc-slot`) | Diameter | Position inside `.gp-moba-arc` | Typical Binding |
| :--- | :---: | :--- | :--- |
| **`primary`** | `76×76px` | `right: 2px; bottom: 2px;` | Gas / Throttle / Primary Attack / Fire / Jump |
| **`arc-1`** | `58×58px` | `right: 92px; bottom: 6px;` | Brake / Reverse / Dash / Dodge / Crouch |
| **`arc-2`** | `58×58px` | `right: 74px; bottom: 78px;` | Nitro / Boost / Special / Siren |
| **`arc-3`** | `56×56px` | `right: 4px; bottom: 92px;` | Wheelie / Rocket / Stunt Flip / Melee Kick |
| **`arc-4`** | `52×52px` | `right: 144px; bottom: 68px;` | Optional 5th Secondary Action |
| **Zone 2 Utility Row** (`.gp-moba-util-row`) | `50×50px` each | `left: 50%; bottom: max(26px, calc(var(--gp-pad-bottom) - 2px));` | Bottom-center overflow row for 5+ button games (e.g., Shift− / Shift+, Repair, Shield) |

### 5.3 CW-90 Portrait Auto-Rotation (`--gp-stage-w` & `--gp-stage-h`)

When any of the `36` `orientation: 'landscape'` games opens on a portrait-locked mobile viewport (such as `390×844` iPhone Safari where `screen.orientation.lock('landscape')` is unsupported):

1. `js/landscape-mode.js` sets `html.gp-landscape-active.gp-landscape-rotated` and writes CSS variables `--gp-stage-w: <vh>px` (`844px`) and `--gp-stage-h: <vw>px` (`390px`).
2. `css/landscape-mode.css` fixes `body` to `width: var(--gp-stage-w); height: var(--gp-stage-h); transform: translate(-50%, -50%) rotate(90deg);` so every `100%` container, WebGL/2D canvas, HUD, and modal renders in crisp native landscape aspect ratio.
3. Physical safe-area insets are remapped automatically to virtual rotated edges:
   - Physical Top (notch/Dynamic Island) → Virtual Left (`--gp-safe-left`)
   - Physical Bottom (home indicator) → Virtual Right (`--gp-safe-right`)
   - Physical Right → Virtual Top (`--gp-safe-top`)
   - Physical Left → Virtual Bottom (`--gp-safe-bottom`)
4. Pointer coordinates are transformed seamlessly through `window.GamesParkLandscape.mapPointer(el, clientX, clientY)`.

### 5.4 Slim `20px` Play Theatre Top-Center Pull-Tab Clearance (`#theatre-float-expand`)

When a game runs inside the Hub Play Theatre on touch devices, `.theatre-bar` collapses into `.theatre-floating-hub` (`#theatre-float-expand`) — a subtle **`20px`-tall** (`opacity: 0.62`, centered at `top: 0; left: 50%`) pull-tab (or flush against the physical right-center edge when `data-embedded-rotated="true"`).

- **Mandatory Top-Center HUD Clearance Contract:** No in-game HUD badge, lap timer, position pill, or button may occupy the top-center pull-tab zone. All center-top HUD elements MUST keep **`top >= 24px`** across horizontal bands **`x ∈ [430..485]` on `915px`-wide viewports** and **`x ∈ [395..450]` on `844px`-wide viewports** (or dock telemetry cleanly into top-left and top-right clusters, leaving the center clear).

### 5.5 Side-Docked 3D Garage Showcase Modal & `FX Layers (8/8)` Drawer

- **Side-Docked 3D Garage Showcase (`.modal-backdrop--showcase` & `.modal-card--garage`):**
  - Flagship 3D titles dock their Start/Garage modal to the **left `≤ 44%` of the viewport (`width: min(462px, 44vw)`)** over a directional left-to-right gradient backdrop (`rgba(8,16,22,0.88)` → `rgba(10,20,26,0.12)` at `62%`), leaving the **right `55%+` completely unobstructed** so the live rotating 3D vehicle/motorcycle, clearcoat reflections, and world biome shine immediately on load.
  - On short landscape phones (`max-height: 500px`), modals tighten padding and enable smooth internal scrolling (`max-height: calc(100% - 16px); overflow-y: auto; overscroll-behavior: contain;`) so `START` is always immediately reachable.
- **Collapsible `FX Layers (8/8)` Drawer (`createFxToggleHud` in `js/three-cinema.js`):**
  - Anchored safely below the top-left HUD (`top: max(58px, env(safe-area-inset-top) + 52px); left: 12px` on desktop; `top: max(50px, env(safe-area-inset-top) + 46px); left: 8px` below `740px` width) with a compact glowing toggle pill (`FX Layers (8/8)`) expanding into **`All ON (After)`**, **`Blocky (Before)`**, and `8` individual layer toggles (`data-gp-fx-toggle`).
  - Stops pointer/touch propagation so toggling visual layers never triggers unintended canvas/steering input.

### 5.6 Standard Developer Branding Tokens (**Mehedi Hasan Shihab / MHS**)

Every game in GamesPark carries consistent, unobtrusive, non-negotiable developer attribution (see **[NEW_GAME_CONTRACT.md](./NEW_GAME_CONTRACT.md)**):

| Component | CSS Selector / Attribute | Placement & Responsive Behavior |
| :--- | :--- | :--- |
| **In-Game Watermark** | `.dev-watermark` linking to `https://sshihabb007.github.io/` (`Mehedi Hasan Shihab`) | Desktop: anchored subtle bottom-left (`opacity: 0.74`, `10.5px`, pill with glowing `.dev-wm-dot`). Mobile landscape (`landscape-mode.css`): automatically centered gently at bottom-center (`left: 50%; bottom: max(3px, var(--gp-safe-bottom)); font-size: 9px; opacity: 0.45; z-index: 15`) between thumb zones with zero overlap on D-Pad or MOBA Arc. |
| **Start / Garage Credit** | `.dev-credit` inside Start/Garage modal | Displays `Developed by Mehedi Hasan Shihab` (clickable link to `https://sshihabb007.github.io/`) cleanly at the footer of the modal card. |
| **Hub Watermark** | `.hub-dev-watermark` | Fixed bottom-right on the Hub dashboard; automatically hidden (`display: none !important`) whenever `#theatre-modal` is open so embedded games own the viewport without double watermarks. |
| **In-World Identity** | `SHIHAB 07` / `MHS 07` license plates, `#07 M. Shihab` / `MHS Factory Racing` defaults | Subtle, authentic diegetic branding inside 3D vehicles, racing jerseys, and trackside signage where appropriate to the world theme. |

---

## 6. Accessibility (WCAG 2.2 AA) Compliance

| Criterion | Implementation in GamesPark |
| :--- | :--- |
| **Color Contrast (1.4.3 / 1.4.11)** | Dark Mode (`#F8FAFC` on `#070B14` ≈ `18.6:1`; `#94A3B8` on `#111526` ≈ `6.6:1`) and Warm Light Mode (`#36312B` on `#FAF8F2` ≈ `12.3:1`; darkened semantic `--green-fg: #047857`, `--orange-fg: #B45309`, `--blue-fg: #1D4ED8`) exceed WCAG AA `4.5:1` text and `3:1` UI component contrast ratios. |
| **Keyboard Focus Indicators (2.4.7)** | Explicit `:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }` applied to every interactive Hub element, modal button, Play Theatre pull-tab, and PWA control. |
| **Keyboard Shortcuts & Modal Escape (2.1.1 / 2.1.2)** | `/` focuses Hub search; `Esc` closes Save Vault → Details → Play Theatre → PWA Install Guide in priority order and restores `lastFocusedEl` on PWA modal close. |
| **Semantic ARIA Landmarks & Live Regions (4.1.2 / 4.1.3)** | Modals declare `role="dialog" aria-modal="true" aria-labelledby`; filter pills, haptics, and theme toggles maintain `aria-pressed`; tabs use `role="tablist"` / `role="tab"` / `aria-selected`; results count, hero counter, vault feedback, event callouts, and PWA toast use `aria-live="polite"`. |
| **Reduced Motion (2.3.3)** | `@media (prefers-reduced-motion: reduce)` collapses CSS transitions/animations (including Circle D-Pad ripple animations) globally. |
| **Touch Target Size (2.5.8)** | Mobile MOBA action buttons (`52–76px`), Circle D-Pad (`142–166px` + `-22px` catch halo), and utility buttons (`44–50px`) exceed WCAG 2.2 AA (`24×24px`) and Apple HIG / Material Design (`44–48px`) guidelines. |
