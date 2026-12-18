# MHS Arcade · GamesPark — Design System & Mobile UX Specification

> **Related Docs:** [Documentation Index](./README.md) · [System Architecture](./ARCHITECTURE.md) · [30-Game Behavior Spec](./GAME_BEHAVIOR.md) · [Planning & QA Matrix](./PLANNING.md)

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
- **Tabular Numerals:** All counters, scores, hero pagination (`1 / 30`), pill counts, and telemetry tiles use `font-variant-numeric: tabular-nums` to eliminate layout jitter during live updates.
- **Scale & Radius Tokens:**
  - Hero Title (`h1`): `clamp(1.45rem, 2.5vw, 2.05rem)`, `800` weight, `-0.025em` tracking, `1.18` line-height.
  - Section Headers (`h2`): `1.32rem`, `800` weight, `-0.02em` tracking.
  - Card Titles (`.card-title`): `1.04rem`, `700` weight, `1.28` line-height.
  - Body / Descriptions: `0.84rem`–`0.90rem`, `1.54`–`1.64` line-height.
  - Radii: `--radius-sm: 6px` (buttons, pills, tags), `--radius-md: 8px` (inputs, stat boxes, inner panels), `--radius-lg: 12px` (cards, spotlight, toolbar), `14px` (Details & Save Vault modals), `999px` (category pills & badges).

---

## 3. Hub UI Component Anatomy & Responsive Breakpoints

### 3.1 Component Structure

1. **Sticky Glass Topbar (`.topbar`):** `backdrop-filter: blur(14px)` over `88%` `--bg-dark`. Houses the `MHS Arcade · GamesPark` brand + `by Mehedi Hasan Shihab ↗` link, instant search (`/` keyboard shortcut + clear button), `30 Games` live status pill, **`Install App`** (`data-pwa-install="hub"`), **`Saves`** vault button with live count badge, and Dark/Light theme toggle.
2. **Hero Featured Spotlight (`.hero-spotlight`):** Two-column (`1.15fr : 1fr`) flagship showcase capped by a 3px Blue→Purple gradient bar. Features a 16:9 live cover with scrim, genre badge, `1 / 30` counter, circular Play FAB, horizontal touch swipe (`|dx| > 45px`), cached progress pills, primary `Play Now` / `Continue` CTA, `Install Shortcut` (`?install=1`), `Open Full Tab`, conditional `Android APK`, and a horizontal scroll-snap 30-game thumbnail strip with prev/next steppers.
3. **Telemetry Metrics Strip (`.metrics-strip`):** 4 equal cards showing Playable Titles (`30`), Signed Android APKs (`3 Ready`), Combined High Score (live), and Favorites count.
4. **Filter & Sort Shell (`.toolbar`):** 10 live-counted pills (`All Games`, `Action`, `Platformer`, `Metroidvania`, `Puzzle`, `Endless & Flight`, `Arcade Math`, `Driving`, `Favorites ♥`, `Recently Played`), live filtered count, and sort dropdown (`Featured`, `Title (A–Z)`, `Your Best Score`).
5. **Curated 30-Game Grid (`.games-grid`):**
   - Media header: `16:9` cover (`960×540`), hover zoom (`scale(1.04)`), genre pill, `PWA · HTML5` or `APK · <size>` badge, circular Favorite toggle (`♡` / `♥`).
   - Card body: Title + language chip (`EN` / `EN · বাংলা`), 3-line clamped tagline, cached progress bar (`stageLabel` + `Best` / `Plays` / `Cleared`), and separated footer actions: primary **`▶ Play` / `▶ Continue`** button, **`Info`**, **`Install`** (`?install=1`), and conditional **`APK ⬇`**.
6. **Modals & Overlays:**
   - **Built-In Play Theatre (`#theatre-modal`):** Dark stage (`#070B14`) with single-row `.theatre-bar` (`← Hub`, Title, Genre, Controls drawer toggle, Restart, Fullscreen, Install, Tab ↗, APK ⬇) and full-flex `#theatre-iframe`.
   - **Game Details Modal (`#details-modal`):** 16:9 cover header, cached 4-stat progress grid, 2-column Highlights & Controls cards, and a **pinned bottom `.details-actions` bar** so Launch/Install CTAs stay reachable on short mobile screens.
   - **Save Vault Modal (`#saves-modal`):** 4 summary stats (`Games Played`, `Total Plays`, `Combined High Score`, active `Cache Status`), Export/Import `.json` buttons, status feedback banner, and scrollable per-game resume list.
   - **PWA Install UI (`js/pwa-install.js`):** Compact floating bottom `.gp-pwa-banner` (standalone games only; never inside iframes) and tabbed `#gp-pwa-modal` (`Android`, `iOS Safari`, `Desktop`).

### 3.2 Hub Responsive Breakpoints (`css/style.css`)

| Breakpoint | Grid & Spotlight | Navigation & Controls | Play Theatre |
| :--- | :--- | :--- | :--- |
| **Desktop (`> 1024px`)** | 3-col grid, 2-col spotlight, 4-col metrics | Single-row topbar, wrapped filter pills | Centered `max-width: 1440px`, `12px` padding, rounded frame |
| **Tablet (`≤ 1024px`)** | 2-col grid, 1-col stacked spotlight | Filter pills switch to horizontal `scroll-snap` rail (hidden scrollbar) | Full-bleed `100vw × 100dvh`, `0px` radius/border |
| **Mobile Portrait (`≤ 768px`)** | 1-col grid, 2×2 metrics, 2×2 modal stats | 2-row topbar (search wraps full width), hides `stat-pill` & `/` kbd hint | Compact top bar (`padding-top: max(6px, env(safe-area-inset-top))`), hides genre & fullscreen btn |
| **Compact Phone (`≤ 500px`)** | 1-col grid | Icon-only `Saves` button (`34×34px`), compact `Install App` pill, compact watermark | Hides `Install` text label (icon stays visible) |
| **Phone Landscape (`max-height: 500px` & `max-width: 960px`)** | 2-col grid, 2-col compact spotlight, 4-col metrics | Hides `.hub-intro-bar` to maximize above-the-fold density | Ultra-compact `40px` theatre bar |

---

## 4. Mobile UX & Touch Ergonomics Specification (All 30 Games)

Every standalone game under `games/<slug>/` adheres to a unified mobile-first interaction specification engineered for **iPhone Safari** (`390×844` portrait, `844×390` landscape) and **Android Chrome** (`412×915` portrait).

### 4.1 Viewport, Safe Areas & Browser Gesture Lock

1. **Meta Viewport:**
   ```html
   <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
   ```
2. **Dynamic Full-Viewport Sizing:**
   - Root container uses `height: 100vh; height: 100dvh;` so iOS Safari's collapsing URL bar never clips bottom touch pads or leaves dead vertical whitespace.
   - `overflow: hidden;` and `overscroll-behavior: none;` eliminate iOS rubber-band bounce and Android pull-to-refresh during frantic swipes.
3. **Notch, Dynamic Island & Home Indicator Safe Areas:**
   - Top HUD bars apply `padding-top: max(8px, env(safe-area-inset-top))` and horizontal `env(safe-area-inset-left/right)` clearance.
   - Bottom virtual gamepads, numeric keypads, and puzzle toolbars apply `padding-bottom: max(10px, env(safe-area-inset-bottom))` plus horizontal safe-area insets in landscape so iPhone home-indicator swipes and camera cutouts never block buttons.
4. **Native Touch Hygiene (Zero Selection / Callout Popups):**
   - Canvas and all control layers enforce:
     ```css
     touch-action: none;
     user-select: none;
     -webkit-user-select: none;
     -webkit-touch-callout: none;
     -webkit-tap-highlight-color: transparent;
     ```
5. **iOS Safari Web Audio Unlock:**
   - Every game binds a first-gesture unlock handler (`pointerdown`, `touchstart`, `mousedown`) that calls `audioContext.resume()` so synthesized soundtracks and SFX play immediately on iOS devices.

### 4.2 Mobile Thumb-Zone Ergonomics & Target Sizing

Games fall into three ergonomic control archetypes across the 30-title catalog:

1. **Dual-Thumb Virtual Gamepad (24 games):** Platformers, Action Brawlers, Metroidvanias, and Driving (`dhaka-999`).
   - **Bottom-Left Thumb Zone:** Movement controls (`◀` / `▶`, plus `▲`/`▼` for 2.5D depth-lane `neon-rage`, or `▼` Crouch/Cover/Drop for `super-mario`, `cannoli-fury`, `lost-crown`, `huntdown-cyber`, `never-alone`, `little-nightmares`).
   - **Bottom-Right Thumb Zone:** Primary Jump/Action button in the natural thumb arc, flanked by secondary combat/ability buttons (`SLASH`, `DASH`, `PARRY`, `FIRE`, `ROLL`, `HOOK`, `GRENADE`, `FLASK`, etc.) with crisp iconography + short uppercase labels.
2. **Direct-Touch Canvas + Ergonomic Toolbar (4 games):**
   - `block-buster`: Direct finger drag from the 3-piece tray with vertical **92px finger-offset lift** (`TOUCH_DRAG_Y_OFFSET = 92px`, floating pieces cleanly above thumb so the drop preview stays visible), per-slot `44px` `↻` rotate buttons (`90°`/`60°`), side-by-side landscape layout, and Bomb toggle.
   - `color-arrow-escape`: Direct tap-to-release arrows, drag-to-pan, pinch-to-zoom, plus `≥44px` bottom toolbar (`Peek`, `−`, `+`, `100%` Fit, `Hint`).
   - `altos-adventure` & `grayland-flight`: Direct canvas touch (tap/hold anywhere on canvas to Jump/Backflip in `altos-adventure`, or tap=flap, hold=glide, vertical drag `>10px`=smooth altitude steering, and 2nd-finger tap=Wing-Dash in `grayland-flight`) paired with dedicated labeled touch pads (`JUMP / HOLD · FLIP`, `FLAP / HOLD GLIDE`, `DIVE`, `DASH`, `◀`/`▶` speed nudge).
3. **Adaptive Numeric Keypad (1 game):**
   - `space-shoot-math`: Adaptive mobile numeric keypad switching cleanly between a **4×3 grid (`52px` keys)** in portrait and a **compact 6×2 grid (`48px` keys)** in landscape, docked beneath the Earth horizon atmosphere line (`ATMOSPHERE_Y = 0.835`) so incoming math meteors remain fully visible above the player's thumbs.
4. **Hybrid Movement + Touch-Drag / Word Scrambler (3 games):**
   - `lost-words` (Left/Right/Jump + direct touch-drag of magic words `RISE`/`BREAK`/`BRIGHT`/`REPAIR` from the Magic Word Ribbon positioned cleanly below mobile HUD at `topY: 94` portrait / `56` landscape + `✦ CAST` quick-cast).
   - `nyxquest-wings` (Left/Right + `WING GLIDE` + direct touch-drag of glowing marble pillars with expanded `48px` touch grab pad + `ZEUS SHIFT` & `SOLAR FIRE`).
   - `typoman-words` (Left/Right/Jump/Grab/Swap + toggleable one-tap interactive Word Scrambler tray `AZ` with `≥44px` letter tiles).

```mermaid
flowchart TD
  subgraph SCREEN["Mobile Viewport (100dvh · viewport-fit=cover · Zero Horizontal Overflow)"]
    subgraph TOPHUD["Top HUD Bar (padding-top: env(safe-area-inset-top))"]
      HUBBTN["← Hub (Standalone Only)\nHidden inside Play Theatre iframe"]
      STATS["Score · Stage · HP / Hearts / Shields"]
      UTIL["≥44px Icons: Touch Toggle · Mute · Restart · Pause"]
    end

    STAGE["Unobstructed Center Canvas Playfield\n(HiDPI DPR ≤ 2 · touch-action: none)"]

    subgraph BOTTOM["Bottom Thumb-Zone Controls (padding-bottom: env(safe-area-inset-bottom))"]
      LEFT["Left Thumb Zone\nMovement D-Pad / Steer\n(≥48×48px targets)"]
      GAP["Center Clear Sightline"]
      RIGHT["Right Thumb Zone\nJump + Combat / Ability Arc\n(≥48×48px targets)"]
    end
  end

  TOPHUD --> STAGE
  STAGE --> BOTTOM
```

**Mandatory Target Dimensions & Visibility:**
- **Primary Virtual Gamepad / Keypad Buttons:** Minimum **`48×48px`** hit area with `≥ 8px` inter-button spacing to prevent accidental double-triggers.
- **Top HUD Utility Buttons (`← Hub`, `Pause`, `Restart`, `Mute`, `Touch Toggle`):** Minimum **`44×44px`** (compact landscape minimum `40–44px`), non-overlapping, inside safe-area bounds.
- **Touch Visibility Rule:** Touch controls auto-display whenever `@media (hover: none), (pointer: coarse)` matches **OR** JavaScript detects touch capabilities (`'ontouchstart' in window || navigator.maxTouchPoints > 0`), with a manual HUD toggle override for hybrid laptops/tablets.

### 4.3 Multi-Touch Pointer Capture Contract

To guarantee simultaneous movement + jump + attack/dash with **zero stuck keys** across iOS Safari and Android Chrome, all virtual controls implement the following state machine:

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Active: pointerdown (e.preventDefault, audio unlock, optional vibrate 12ms)
  Active --> Active: setPointerCapture(e.pointerId) / Track pointerId in per-action Set
  Active --> Active: Second thumb pointerdown on another action button (simultaneous)
  Active --> Released: pointerup / pointercancel / lostpointercapture (delete pointerId)
  Active --> ForceCleared: window blur / visibilitychange hidden / Pause / Modal open
  Released --> Idle: Set size === 0 → clear action state and remove .pressed
  ForceCleared --> Idle: Clear ALL pointer Sets & virtual key states
```

**Tactile & Haptic Feedback:**
- Visual press state: `.pressed` / `:active` applies immediate scale feedback (`transform: scale(0.92–0.95)`) and accented border glow (`opacity` boost).
- Progressive haptics: Android Chrome triggers subtle `navigator.vibrate?.(12)` on primary button taps (and patterned bursts for hits/victories in `space-shoot-math`, `block-buster`, `color-arrow-escape`, `cannoli-fury`, `neon-rage`, `oddmar-viking`, `teslagrad-spark`), while iOS Safari safely no-ops without errors.

### 4.4 Orientation & Modal Overflow Standards

- **Portrait (`390×844`, `412×915`) & Landscape (`844×390`):** Both orientations MUST maintain `document.documentElement.scrollWidth <= window.innerWidth` on Title screens, Active Gameplay, Pause modals, and Victory/Game Over overlays.
- **Short Landscape Modals (`max-height: 500px`):** Title, Stage Select, Pause, and Result panels use `max-height: calc(100dvh - 24px); overflow-y: auto; overscroll-behavior: contain;` with tightened spacing so primary Start/Resume/Restart buttons are never clipped off-screen.
- **Standalone vs. Play Theatre Navigation:**
  - When `window.self === window.top`, each game displays a single reachable **`← Hub`** button linking to `../../index.html`.
  - When embedded inside `#theatre-iframe` (`window.self !== window.top`), the in-game `← Hub` button is hidden (`display: none`) and `js/pwa-install.js` suppresses its floating install pill.

---

## 5. Accessibility (WCAG 2.2 AA) Compliance

| Criterion | Implementation in GamesPark |
| :--- | :--- |
| **Color Contrast (1.4.3 / 1.4.11)** | Dark Mode (`#F8FAFC` on `#070B14` ≈ `18.6:1`; `#94A3B8` on `#111526` ≈ `6.6:1`) and Warm Light Mode (`#36312B` on `#FAF8F2` ≈ `12.3:1`; darkened semantic `--green-fg: #047857`, `--orange-fg: #B45309`, `--blue-fg: #1D4ED8`) exceed WCAG AA `4.5:1` text and `3:1` UI component contrast ratios. |
| **Keyboard Focus Indicators (2.4.7)** | Explicit `:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }` applied to every interactive Hub element, modal button, and PWA control. |
| **Keyboard Shortcuts & Modal Escape (2.1.1 / 2.1.2)** | `/` focuses Hub search; `Esc` closes Save Vault → Details → Play Theatre → PWA Install Guide in priority order and restores `lastFocusedEl` on PWA modal close. |
| **Semantic ARIA Landmarks & Live Regions (4.1.2 / 4.1.3)** | Modals declare `role="dialog" aria-modal="true" aria-labelledby`; filter pills & theme toggles maintain `aria-pressed`; tabs use `role="tablist"` / `role="tab"` / `aria-selected`; results count, hero counter, vault feedback, and PWA toast use `aria-live="polite"`. |
| **Reduced Motion (2.3.3)** | `@media (prefers-reduced-motion: reduce)` collapses all CSS transitions/animations to `0.01ms` and disables smooth scrolling globally in `css/style.css`. |
| **Touch Target Size (2.5.8)** | Mobile game controls (`≥48×48px`) and HUD utility icons (`≥44×44px`) exceed both WCAG 2.2 AA (`24×24px`) and Apple HIG / Material Design (`44–48px`) guidelines. |
