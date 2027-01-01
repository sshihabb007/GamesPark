# MHS Arcade · GamesPark — Complete 39-Game Behavior, Realism, VFX & Control Specification

> **Related Docs:** [Documentation Index](./README.md) · [System Architecture](./ARCHITECTURE.md) · [Design System & Mobile UX](./DESIGN.md) · [Realism Standards](./REALISM_STANDARDS.md) · [Graphics & VFX Guide](./GRAPHICS_AND_VFX_GUIDE.md) · [New Game Contract](./NEW_GAME_CONTRACT.md) · [Planning & QA Matrix](./PLANNING.md)

This specification documents the gameplay loop, physics, rules, scoring, progression, 3D WebGL realism & VFX architecture, Mehedi Hasan Shihab / MHS branding, save keys, keyboard/mouse bindings, mobile Circle D-Pad v2 & MOBA Action Arc controls, and QA automation hooks for **all 39 games** in GamesPark (**30 2D HTML5 Canvas titles + 9 Flagship 3D WebGL Cinema Driving, Riding & Combat titles**), organized by the Hub's **7 canonical genres** (`Platformer`, `Action`, `Metroidvania`, `Puzzle`, `Endless & Flight`, `Arcade Math`, `Driving`).

---

## 1. Universal Contracts Across All 39 Games

Before diving into individual games, every title under `games/<slug>/` shares these baseline behaviors:

- **Deterministic Simulation Loop:** All 30 2D titles run a fixed-timestep `60 Hz` (`FIXED_DT = 1 / 60`) Canvas 2D loop decoupled from DOM/HUD rendering (`DPR <= 2`). All 9 Flagship 3D WebGL titles run a Three.js WebGL 2.0 ACESFilmic HDR simulation (`createCinemaRenderer` + `bindWebGLRecovery`) with clamped-`dt` physics, dynamic quality tiers (`eco` / `medium` / `high` / `ultra` via `getQualityProfile`), and clean WebGL context-loss recovery.
- **4-Layer Save Persistence:** Synchronous `localStorage` + async IndexedDB mirror (`gamespark_cache_v1` / store `saves`) + optional Android APK bridge (`window.GamesParkStorage` / `window.AndroidStorage`) + live `window.parent.postMessage({ type: 'GAMESPARK_STATS_UPDATE', ... })` Hub updates. Automatic flushes run on stage/race clear, pause, `visibilitychange`, `pagehide`, and `beforeunload`.
- **Standalone vs. Play Theatre Navigation:** Opening a game directly (`window.self === window.top`) displays a reachable **`← Hub`** top-HUD link to `../../index.html` plus Pause, Restart, and Sound/Mute controls. Inside `#theatre-iframe` (`window.self !== window.top`), the in-game `← Hub` button and `js/pwa-install.js` floating banner stay hidden so there are zero duplicate bars.
- **Multi-Touch Safety & Pro-Mobile Circle D-Pad v2 + MOBA Action Arc:** Virtual touch controls auto-enable on coarse/touch devices (`(hover: none), (pointer: coarse)` + JS touch detection) with `≥48×48px` primary buttons, `touch-action: none`, `env(safe-area-inset-*)` safe-area clearance, `setPointerCapture` / per-pointerId multi-touch tracking, iOS Safari first-gesture `AudioContext.resume()`, and `pointercancel`/`blur`/`visibilitychange` key-release guards. All 9 Flagship 3D WebGL titles additionally integrate **`js/landscape-mode.js` + `css/landscape-mode.css`** (`window.GamesParkLandscape`), delivering forced-landscape safe play insets, left-thumb enlarged **Circle D-Pad v2** analog steering (`onDpadAnalog` / `getDpadVector`), and a right-thumb **MOBA Action Arc** (`data-gp-arc-slot="primary | arc-1 | arc-2 | arc-3"` + optional `data-gp-moba-util="true"` utility buttons).
- **10-Point 3D WebGL Realism & `three-realism-suite.js` v2 Contract (9 Flagship 3D Games):** Every Flagship 3D title builds on the shared Three.js cinema/realism pipeline (`js/three-cinema.js`, `js/three-realism.js`, and — on the 5 v2 suite flagships `alpine-moto-sim`, `micro-turbo-gp`, `horizon-autumn-gt`, `road-rash-outlaws`, and `apex-gp-superbike` — `js/three-realism-suite.js` v2) targeting the 10-point realism audit (`buildRealismAuditReport`):
  1. `proceduralNoise` (Perlin/fBM terrain & micro-bump functions)
  2. `normalMaps` (Gaussian-Sobel & photoreal PBR normal maps)
  3. `roughnessMaps` (micro-roughness & wet-surface PBR roughness maps)
  4. `hdriSkyIbl` (PMREM HDRI biome environment + atmospheric sky dome + volumetric clouds)
  5. `softShadowsAndAo` (`PCFSoftShadowMap` + grounded contact AO, upgraded with screen-space **Depth SSAO** in `three-realism-suite.js` v2)
  6. `planarReflections` (real-time directional planar water/puddle/wet-road/floor reflections)
  7. `dynamicDustParticles` (pooled per-wheel tire dust, smoke, spray plumes & skid ribbons)
  8. `suspensionAndDrift` (4-wheel suspension heave/roll/pitch or lean/wheelie kinematics & drift slip)
  9. `volumetricLighting` (volumetric headlight cones, sun shafts & lamp/foundry beams)
  10. `motionBlurAndColorGrading` (HDR post-pipeline, ACESFilmic tone mapping, selective bloom, speed motion blur & v2 luma-guided **FXAA**)
  - The 5 `three-realism-suite.js` v2 flagships additionally report `ssaoActive`, `fxaaActive`, `depthTextureActive`, `physicalClearcoat` (`createPhysicalAutoMaterial`), `botanicalFoliage` (`createBotanicalFoliageFactory` + `createRoadsideUndergrowthAssets`), and `splatTerrain` (`createBiomeSplatTerrain` + `createPhotorealRoadPBR`).
- **Live `FX Layers (8/8)` Runtime Toggle Contract:** Powered by `createFxToggleHud`, 8 of the 9 Flagship 3D WebGL titles expose **8/8 live toggleable 3D FX layers** (`rainy-forest-offroad` exposes **7/7 live FX layers**; `dhaka-rain-moto` renders bilingual EN/বাংলা layer labels) with All-On / All-Off switches so players and QA can inspect visual impact in real time without resetting a run.
- **Mehedi Hasan Shihab / MHS Branding Contract:** All 9 Flagship 3D WebGL titles feature a subtle clickable `.dev-watermark` HUD pill (and modal `.dev-credit` attribution on 8 of 9 ready overlays) linking to **`https://sshihabb007.github.io/`**, complemented by diegetic in-world **MHS / Mehedi Hasan Shihab** branding (license plates, rider identity, factory liveries, pass gantries, garage signs, and household props).
- **Automation & Telemetry Hooks:** All 30 2D games expose `window.__GA__` (`version: 1`, `getState()`, `start()`, `reset()`, `status`) and `data-ga-*` attributes. The 9 Flagship 3D WebGL titles expose `window.__GA__` and/or `window.__GAME__` (plus dedicated per-game namespaces such as `window.__FURY_GAUNTLET__`, `window.__ALPINE_MOTO__`, `window.__MICRO_TURBO__`, `window.__HORIZON_AUTUMN__`, `window.__ROAD_RASH__`, and `window.__APEX_GP__`), offering live `getState()`, `getRealismAudit()` (on the 5 v2 suite flagships), `setFxAll()` / `setFxLayer()` / `toggleFx()`, camera switching, and selector methods.

---

## 2. Master 39-Game Control & Progression Index

| # | Slug | Title | Genre | Progression Structure | Save Key | Control Archetype | APK |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :-: |
| 1 | `super-mario` | Super Mario: Prism Kingdom | Platformer | 8 Worlds (`1-1`..`6-1`) + Secret Vault | `supermario_prism_save_v1` | Dual-Thumb Gamepad + Gamepad API | Yes |
| 2 | `little-orpheus` | Little Orpheus: Core Quest | Platformer | 3 Acts | `gamespark_little_orpheus_save_v1` | Dual-Thumb Gamepad | — |
| 3 | `oddmar-viking` | Oddmar: Viking Forest | Platformer | 3 Stages + Boss | `gamespark_oddmar_viking_save_v1` | Dual-Thumb Gamepad | — |
| 4 | `leos-fortune` | Leo's Fortune: Gold Trail | Platformer | 3 Stages | `gamespark_leos_fortune_save_v1` | Dual-Thumb Gamepad | — |
| 5 | `gris-bloom` | GRIS: Watercolor Bloom | Platformer | 4 Color Chapters | `gamespark_gris_bloom_save_v1` | Dual-Thumb Gamepad | — |
| 6 | `never-alone` | Never Alone: Spirit Fox | Platformer | 4 Tundra Chapters | `gamespark_never_alone_save_v1` | Dual-Thumb Gamepad | — |
| 7 | `nyxquest-wings` | NyxQuest: Wings of Sun | Platformer | 3 Temples | `gamespark_nyxquest_wings_save_v1` | Dual-Thumb + Touch-Drag Telekinesis | — |
| 8 | `cannoli-fury` | Cannoli Fury 2 | Action | 3 Stages + Boss | `gamespark_cannoli_fury_save_v1` | Dual-Thumb + 360° Aim / Auto-Lock | — |
| 9 | `neon-rage` | Neon Rage 4 | Action | 3 Zones + Boss | `gamespark_neon_rage_save_v1` | 4-Way 2.5D D-Pad + Combat Arc | — |
| 10 | `yomi-blade` | Yomi Blade | Action | 3 Acts + Ronin Boss | `gamespark_yomi_blade_save_v1` | Dual-Thumb Stamina Duel Pad | — |
| 11 | `shank-fury` | Shank Fury 2 | Action | 3 Zones + Boss | `gamespark_shank_fury_save_v1` | Dual-Thumb Multi-Weapon Pad | — |
| 12 | `unruly-heroes` | Unruly Heroes: Jade Path | Action | 3 Stages + Boss | `gamespark_unruly_heroes_save_v1` | Dual-Thumb Gamepad | — |
| 13 | `huntdown-cyber` | Huntdown: Neon Bounty | Action | 3 Districts + Boss | `gamespark_huntdown_cyber_save_v1` | Dual-Thumb Cover + Gun Pad | — |
| 14 | `dead-rain` | Dead Rain 2: Storm Outbreak | Action | 3 Urban Zones | `gamespark_dead_rain_save_v1` | Dual-Thumb Gamepad | — |
| 15 | `ninja-arashi` | Ninja Arashi: Shadow Blade | Action | 3 Shadow Realms | `gamespark_ninja_arashi_save_v1` | Dual-Thumb Shinobi Pad | — |
| 16 | `lost-crown` | Lost Crown: Sands of Time | Metroidvania | 3 Stages + Boss | `gamespark_lost_crown_save_v1` | Dual-Thumb Acrobatic Combat Pad | — |
| 17 | `dead-cells-crypt` | Dead Cells: Crypt Run | Metroidvania | 4 Procedural Biomes + Boss | `gamespark_dead_cells_crypt_save_v1` | Dual-Thumb Roguelite Loadout Pad | — |
| 18 | `ebenezer-ghosts` | Ebenezer: Phantom London | Metroidvania | 3 Victorian Chapters | `gamespark_ebenezer_ghosts_save_v1` | Dual-Thumb Gothic Combat Pad | — |
| 19 | `grimvalor-souls` | Grimvalor: Dark Citadel | Metroidvania | 3 Citadel Zones + Boss | `gamespark_grimvalor_souls_save_v1` | Dual-Thumb Souls-Like Pad | — |
| 20 | `haak-wasteland` | HAAK: Hook of Ruins | Metroidvania | 3 Wasteland Sectors + Boss | `gamespark_haak_wasteland_save_v1` | Dual-Thumb Grapple + Dash Pad | — |
| 21 | `block-buster` | Block Buster: Hex & Square | Puzzle | Endless Levels (Square + Hex, 6 Skins) | `blockbuster_hexsq_save_v1` | Direct Drag-and-Drop + Rotate/Bomb | — |
| 22 | `color-arrow-escape` | Color Arrow Escape | Puzzle | 50+ Campaign Levels & 5 Quick Tiers | `colorarrow_escape_save_v1` | Direct Tap + Pan/Pinch-Zoom + Hint | — |
| 23 | `teslagrad-spark` | Teslagrad: Polarity Tower | Puzzle | 4 Tower Chambers + Sentinel | `gamespark_teslagrad_spark_save_v1` | Dual-Thumb Polarity/Blink Pad | — |
| 24 | `lost-words` | Lost Words: Living Journal | Puzzle | 4 Diary Chapters | `gamespark_lost_words_save_v1` | Dual-Thumb + Touch-Drag Words | — |
| 25 | `little-nightmares` | Little Nightmares: Lantern Run | Puzzle | 3 Ship Decks | `gamespark_little_nightmares_save_v1` | Dual-Thumb Stealth/Lighter Pad | — |
| 26 | `typoman-words` | Typoman: Living Letters | Puzzle | 5 Word Puzzles | `gamespark_typoman_words_save_v1` | Dual-Thumb + Word Scrambler (`AZ`) | — |
| 27 | `altos-adventure` | Alto's Adventure: Alpine Rush | Endless & Flight | Endless Weather Cycles | `gamespark_altos_adventure_save_v1` | One-Touch Canvas + `JUMP / FLIP` Pad | — |
| 28 | `grayland-flight` | Grayland: Noir Wings | Endless & Flight | 4 Noir Zones | `gamespark_grayland_flight_save_v1` | Tap/Hold Flap-Glide + Pace/Dash Pads | — |
| 29 | `space-shoot-math` | SpaceShootMath | Arcade Math | 5 Campaign Waves + Endless | `gamespark_space_shoot_math_save_v1` *(+ `spaceshootmath_best_v1`)* | Docked 4×3 Mobile Numeric Keypad | Yes |
| 30 | `dhaka-999` | Dhaka 999: N3 Ambulance Rush | Driving *(EN / বাংলা)* | 7 N3 Highway Zones + Endless | `dhaka999_n3_save_v1` | Steer/Pedals/999 Siren + Canvas Drag | Yes |
| 31 | `night-highway-racing` | Night Highway Racing: Neon Apex | 3D Racing *(Driving)* | 3 Circuits + Endless | `gamespark_night_highway_racing_save_v1` | Circle D-Pad v2 + MOBA Arc (`GAS`/`BRAKE`/`NITRO`) | — |
| 32 | `rainy-forest-offroad` | Rainy Forest 4×4: Mud Trail | 3D Off-Road *(Driving)* | 5 Checkpoints + Endless Trail | `gamespark_rainy_forest_offroad_save_v1` | Circle D-Pad v2 + MOBA Arc (`GAS`/`BRAKE`/`4×4 DIFF`) | — |
| 33 | `dhaka-rain-moto` | Dhaka Rain Rider: Monsoon Street | 3D Moto Ride *(Driving · EN / বাংলা)* | 5 Dhaka Corridors + Endless Monsoon | `gamespark_dhaka_rain_moto_save_v1` | 4-Way Circle D-Pad v2 + Bilingual MOBA Arc (`GAS`/`BRAKE`/`BOOST`) | — |
| 34 | `fury-gauntlet` | Fury Gauntlet: Wasteland Combat | 3D Combat Racing *(Driving)* | 5 Canyon Zones (1,559 m: 1-Lap, 3-Lap & Endless) | `gamespark_fury_gauntlet_save_v1` | Circle D-Pad v2 + MOBA Combat Arc (`FIRE`/`BRAKE`/`NITRO`/`ROCKET` + `REPAIR`) | — |
| 35 | `alpine-moto-sim` | Alpine Ride: Classic Moto Sim | 3D Moto Sim *(Driving)* | Alpine Pass (Cruise, Time Trial & 8-Rider Pack) | `gamespark_alpine_moto_save_v1` | Circle D-Pad v2 + MOBA Arc (`GAS`/`BRAKE`/`WHEELIE`/`SHIFT+` + `GEAR−`) & Clutch Slider | — |
| 36 | `micro-turbo-gp` | Micro Turbo: Toy House Grand Prix | 3D Toy Racer *(Driving)* | 3 House Tracks + Grand Prix Cup (Sprint & Stunt) | `gamespark_micro_turbo_save_v1` | Circle D-Pad v2 + MOBA Stunt Arc (`OVERDRIVE`/`DRIFT`/`STUNT`/`SHIELD`) | — |
| 37 | `horizon-autumn-gt` | Horizon Autumn: Open Road GT | 3D Open-Road GT *(Driving)* | 4 Autumn Zones (Free-Roam, Drift & Street Race) | `gamespark_horizon_autumn_save_v1` | Circle D-Pad v2 + MOBA Arc (`GAS`/`BRAKE`/`DRIFT`/`BOOST`) | — |
| 38 | `road-rash-outlaws` | Road Rash: Asphalt Outlaws | 3D Moto Combat *(Driving)* | 5 California Tracks (12-Rider Brawl + Bike Shop) | `gamespark_road_rash_save_v1` | Circle D-Pad v2 + MOBA Combat Arc (`STRIKE`/`KICK`/`NITRO`/`BRAKE`) | — |
| 39 | `apex-gp-superbike` | Apex GP: Pro Superbike | 3D Grand Prix *(Driving)* | 3 GP Circuits (16-Bike Grid: 3-Lap, 5-Lap & Time Attack) | `gamespark_apex_gp_save_v1` | Circle D-Pad v2 + MOBA Arc (`GAS`/`BRAKE`/`TUCK`/`TRAIL`) | — |

---

## 3. Genre 1 — Platformer (7 Games)

### 3.1 Super Mario: Prism Kingdom (`super-mario`)
- **Path:** `games/super-mario/` · **Version:** `1.1.0` · **Save Key:** `supermario_prism_save_v1` · **Android APK:** `SuperMario-v1.0.0.apk` (`com.supermario.prism`, `2.57 MB`) · **SW Cache:** `gamespark-pwa-super-mario-v2`
- **Core Gameplay Loop:** Side-scrolling HD platformer across 8 themed parallax worlds culminating in an Obsidian Lava Fortress duel against **King Magma Bowser**. Run, wall-jump, stomp enemies, trigger `?` blocks for power-ups, enter the World 1-1 Golden Warp Pipe to loot the **Sapphire Coin Vault**, and reach the castle flagpole or boss axe bridge.
- **Physics, Rules & Scoring:**
  - `TILE = 40px`, `VIEW_ROWS = 15` (`600px` logical height). Nintendo-tuned asymmetric gravity (`GRAVITY_UP: 1480`, `GRAVITY_DOWN: 2360`, `GRAVITY_HOLD_CUT: 5000`), `JUMP_VEL: -752` (`4.62` tiles standing / `5.35` tiles running / `6.51` tiles bounce pad with `bounceAir` protection), `COYOTE_TIME: 0.11s`, `JUMP_BUFFER: 0.13s`, plus 8px head corner-correction and 6px airborne ledge-lip step-up.
  - Power-up tiers: Small → Super Mushroom (breaks bricks) → Fire Flower (throws bouncing fireballs) + Super Star invincibility + 1-UP Green Mushroom. Enemies include Goombas, Koopa shells (chain-kick combos), firebars, cannons, moving lifts, and King Magma Bowser (`6 HP`).
  - Scoring: coins (`+100`), brick/enemy stomps (`+50`..`+500` escalating shell combos), power-ups, and flagpole/boss clear bonuses.
- **Win / Loss & Progression:** 8 worlds (`1-1 Sunlit Mushroom Plains`, `1-2 Crystal Cavern`, `1-3 Treetop Sky Bridges`, `2-1 Golden Sunburst Desert`, `3-1 Coral Reef Docks`, `4-1 Frostpeak Glacier`, `5-1 Starlight Cloud Kingdom`, `6-1 Obsidian Lava Fortress`). Tracks `cleared[]` world indices (`0..7`), `worldIndex`, `bestScore`, and lives; falling into pits/lava or losing all lives ends the run with retry/world select.
- **Desktop Controls:** `← →` / `A D` Move · `Space` / `W` / `↑` Variable Jump & Wall-Jump · `Shift` / `X` / `F` Sprint & Fireball · `↓` / `S` Crouch / Enter Warp Pipe / Ground-Pound · `Esc` Pause · `M` Mute. Also supports HTML5 Gamepad API.
- **Mobile Touch Controls & HUD:** Left cluster: `◀`, `▼` (Crouch/Pipe, `50–54px`), `▶`; Right cluster: `B FIRE` (Sprint/Fireball) and `A JUMP`. Top HUD (`≥44×44px`): `← Hub` (standalone), World Select (`btn-map`), Touch Toggle, Mute, Restart, Pause; full `lostpointercapture`/`pointercancel`/`visibilitychange` key-release safety.

---

### 3.2 Little Orpheus: Core Quest (`little-orpheus`)
- **Path:** `games/little-orpheus/` · **Version:** `1.0.0` · **Save Key:** `gamespark_little_orpheus_save_v1` · **SW Cache:** `gamespark-pwa-little-orpheus-v2`
- **Core Gameplay Loop:** Retro-Soviet technicolor subterranean expedition across giant glowing flora, dinosaur jungles, and crumbling idols. Leap chasms, hold jump/glide to pop open your crimson parachute in thermal updrafts, swing from jungle vines, dodge rolling boulders, and collect luminous blossoms.
- **Physics, Rules & Scoring:** `FIXED_DT = 1/60`, `3 HP` (`maxHp: 3`). Features hold-to-open parachute deceleration over chasms, pendulum vine grab/release momentum, elastic mushroom bounces, flare pulses, and checkpoints. Collectibles and act clears grant `+75`, `+150`, `+200`, `+350`, plus act completion bonuses.
- **Win / Loss & Progression:** 3 Acts — `ACT 1: Emerald Mushroom Cavern`, `ACT 2: Sunken Idol Ruins`, `ACT 3: Sunrise Dino Gorge`. Clearing Act 3 triggers Victory; depleting all `3 HP` triggers Game Over with act retry.
- **Desktop Controls:** `← →` / `A D` Run & Swing Momentum · `Space` / `W` / `↑` Jump & Hold for Parachute · `J` / `Shift` / `E` / `K` / `X` Flare Pulse / Grab Vine / Sprint · `Esc` Pause · `M` Mute · `R` Restart.
- **Mobile Touch Controls & HUD:** Left cluster: `◀`, `▶`; Right cluster: `FLARE / GRAB` (stuns critters + expanded 58px vine-grab reach), `CHUTE` (hold parachute), `JUMP / GLIDE` (tap jump, hold after apex for parachute, tap on vine to launch). Top HUD (`≥44×44px`): `← Hub` (`#btn-hub`, standalone), Blossoms & HP counters, Touch Toggle, Mute, Restart (`#btn-restart`), Pause.

---

### 3.3 Oddmar: Viking Forest (`oddmar-viking`)
- **Path:** `games/oddmar-viking/` · **Version:** `1.0.0` · **Save Key:** `gamespark_oddmar_viking_save_v1` · **SW Cache:** `gamespark-pwa-oddmar-viking-v2`
- **Core Gameplay Loop:** Hand-painted Nordic storybook platformer. Leap across foaming rapids, chain super-bounces off glowing crimson giant mushrooms, crush crates and amplify mushroom launches with a heavy mid-air Viking Shield-Slam, cleave forest creatures with your battle-axe, collect golden Valhalla runes, and topple **Skogsrå · Horned Mushroom-Golem**.
- **Physics, Rules & Scoring:** `GRAVITY = 1480`, `MOVE_ACCEL = 2250`, `JUMP_VY = -568`, `3 Hearts` (`maxHp: 3`, Boss `8 HP`). Shield-Slam converts downward velocity into higher elastic bounce impulses on mushrooms and breaks armored floor crates. Scores award `+60`..`+250` for runes/enemies, `+1500` for boss defeat, plus stage clear bonuses.
- **Win / Loss & Progression:** 3 Stages — `STAGE 1: Sunlit Pine Creek`, `STAGE 2: Dragon-Prow Rapids` (Longship Rapids), `STAGE 3: Ancient Valhalla Grove` (Boss). Stage selector persists unlocked stages and highest score.
- **Desktop Controls:** `← →` / `A D` Run · `Space` / `W` / `↑` Jump / Super-Bounce · `J` / `X` Viking Axe Slash · `↓` / `S` / `K` / `Shift` Heavy Shield-Slam · `Esc` Pause · `M` Mute · `R` Restart.
- **Mobile Touch Controls & HUD:** Left cluster: `◀`, `▶`; Right cluster: `⛨ SLAM` (Shield-Slam / mushroom super-bounce), `⚔ AXE` (Nordic axe slash), `▲ JUMP`. Top HUD (`≥44×44px`): `← Hub` (`#btn-hub`, standalone), Touch Toggle, Mute, Restart (`#btn-restart`), Shield Pause button.

---

### 3.4 Leo's Fortune: Gold Trail (`leos-fortune`)
- **Path:** `games/leos-fortune/` · **Version:** `1.0.0` · **Save Key:** `gamespark_leos_fortune_save_v1` · **SW Cache:** `gamespark-pwa-leos-fortune-v2`
- **Core Gameplay Loop:** Curved-terrain momentum physics platformer starring Leo, a green mustachioed fuzzball following trails of stolen gold coins through mossy woods and clockwork mines. Puff up to float over thorns and gears, then heavy-drop onto downward slopes to build blazing momentum and trigger floor weight switches.
- **Physics, Rules & Scoring:** Smooth spline-slope momentum physics with continuous buoyancy control (inflate-to-float reduces gravity and lifts over spikes; heavy-drop slams downward to accelerate on concave slopes and smash switches). Starts with `3 Lives`. Gold coins, speed bonuses, and `+2500` stage clears tally total score.
- **Win / Loss & Progression:** 3 Stages — `STAGE 1: Mossy Lantern Woods`, `STAGE 2: Clockwork Gear Mine`, `STAGE 3: Deep Steampunk Vault`. Losing all `3 Lives` to spikes/gears/chasms ends the run; stage chips let players replay any unlocked stage.
- **Desktop Controls:** `← →` / `A D` Roll along slopes · `Space` / `W` / `↑` Jump & Hold to Inflate/Float · `↓` / `S` / `K` / `Shift` Heavy-Drop Slam · `Esc` Pause · `M` Mute · `R` Restart.
- **Mobile Touch Controls & HUD:** Left cluster: `◀` (`touch-left`), `▶` (`touch-right`); Right cluster: `SLAM` (`touch-drop`, heavy-drop / downhill boost) and `FLOAT` (`touch-inflate`, hold to inflate & ride steam drafts). Top HUD (`≥44×44px`): `← Hub` (`#btn-hub`, standalone), Touch Toggle, Mute, Restart (`#btn-restart`), Pause.

---

### 3.5 GRIS: Watercolor Bloom (`gris-bloom`)
- **Path:** `games/gris-bloom/` · **Version:** `1.0.0` · **Save Key:** `gamespark_gris_bloom_save_v1` · **SW Cache:** `gamespark-pwa-gris-bloom-v2`
- **Core Gameplay Loop:** Atmospheric, non-violent watercolor platformer where gathering Starlight orbs blooms color back into delicate monochrome ruins across five hues (`Monochrome Ivory & Ink` → `Crimson Rose` → `Emerald Forest` → `Azure Sky` → `Celestial Gold`). Transform your cloak into a Heavy Geometric Stone Block to resist desert windstorms and smash cracked floors, resonate chimes to bloom flora bridges, and glide on Star-Wings.
- **Physics, Rules & Scoring:** `GRAVITY = 1260`, `JUMP_VY = -518`, `GLIDE_FALL_MAX = 86`, `COYOTE_TIME = 0.13s`, `JUMP_BUFFER = 0.13s`. Zero combat defeat—players cannot die, encouraging meditative exploration. Starlight orbs (`+75`/`+100`), resonated blooms, and chapter restoration bonuses build total score.
- **Win / Loss & Progression:** 4 Handcrafted Chapters — `Chapter I: Silent Ruins`, `Chapter II: Windblown Desert`, `Chapter III: Botanical Sanctuary`, `Chapter IV: Starlight Spire`. Completing Chapter IV restores Celestial Gold and reaches Victory.
- **Desktop Controls:** `← →` / `A D` Move · `Space` / `W` / `↑` Jump, Double-Jump & Hold to Star-Wing Glide · `↓` / `S` / `J` / `Shift` Heavy Stone Block / Slam · `E` / `K` Resonance Chime · `Esc` Pause · `M` Mute · `R` Restart Chapter.
- **Mobile Touch Controls & HUD:** Left cluster: `◀`, `▶`; Right cluster: `✦ CHIME` (Resonance Chime), `◆ HEAVY` (hold Heavy Stone Block wind anchor & floor smash; touch-aware Wind Alert cue `HOLD HEAVY ◆`), `▲ GLIDE` (tap jump/double-jump, hold Star-Wing glide). Top HUD (`≥44×44px`): `← Hub` (`#btn-hub`, standalone), Starlight orb counter, Touch Toggle, Mute, Restart (`#btn-restart`), Pause.

---

### 3.6 Never Alone: Spirit Fox (`never-alone`)
- **Path:** `games/never-alone/` · **Version:** `1.0.0` · **Save Key:** `gamespark_never_alone_save_v1` · **SW Cache:** `gamespark-pwa-never-alone-v2`
- **Core Gameplay Loop:** Arctic folklore platformer under undulating Aurora Borealis skies. Guide Nuna alongside her autonomous luminous Spirit Fox: call the fox to awaken glowing cyan spirit platforms across glacial chasms, crouch-brace whenever howling blizzard gusts sweep the ridge (or jump with tailwinds for massive distance), and hurl your carved bone bola to shatter ice barriers.
- **Physics, Rules & Scoring:** `GRAVITY = 1280`, `JUMP_VEL = -525`, heart health (`MAX_HEARTS` system with warm campfire checkpoints). Blizzard cycles alternate calm intervals, incoming wind warnings, and full gusts that knock unbraced players backward. Breaking ice locks (`+75`..`+150`), spirit shrines, and chapter clears build score.
- **Win / Loss & Progression:** 4 Chapters — `Chapter 1: Frost Tundra`, `Chapter 2: Whispering Ice Caves`, `Chapter 3: Aurora Ridge`, `Chapter 4: Blizzard Summit` (Ancient Aurora Spirit Shrine). Depleting hearts triggers Game Over; campfires preserve progress within chapters.
- **Desktop Controls:** `← →` / `A D` Move Nuna · `Space` / `W` / `↑` Jump / Ride Tailwind · `↓` / `S` Crouch & Brace Against Blizzard · `K` / `E` / `F` Command Spirit Fox (reveal spirit platforms) · `J` / `Shift` Throw Bola · `Esc` Pause · `M` Mute · `R` Restart Chapter.
- **Mobile Touch Controls & HUD:** Ergonomic 2-row portrait thumb clusters — Left: `BRACE` (hold blizzard crouch; touch-aware banner `HOLD BRACE ↓`) stacked above `◀` / `▶`; Right: `BOLA` & `FOX` (Spirit Fox guide toggle) stacked above `JUMP`. Top HUD (`≥44×44px`): `← Hub` (`#btn-hub`, standalone), Touch Toggle, Mute, Restart (`#btn-restart-hud`), Pause.

---

### 3.7 NyxQuest: Wings of Sun (`nyxquest-wings`)
- **Path:** `games/nyxquest-wings/` · **Version:** `1.0.0` · **Save Key:** `gamespark_nyxquest_wings_save_v1` · **SW Cache:** `gamespark-pwa-nyxquest-wings-v2`
- **Core Gameplay Loop:** Sun-drenched ancient Greek ruins platformer searching for Icarus. Flap your wings and glide across rising warm desert thermals to stay above scorching sand (`SAND_Y = 492`), channel golden **Zeus Telekinesis** to lift and drag heavy marble pillars into stepping stones, and hurl solar fireballs at swooping harpies.
- **Physics, Rules & Scoring:** `GRAVITY = 1040`, `GLIDE_MAX_FALL = 115` (vs `680` normal fall), multi-flap wing stamina recharged on solid surfaces/thermals, `5 HP` (`maxHp: 5`). Direct canvas pointer drag grabs glowing marble pillars (`tryGrabMarble`) smoothly on both mouse and touchscreens, while button-based shift provides quick accessibility. Harpy defeats (`+120`/`+250`) and temple clears (`+700`) accumulate score.
- **Win / Loss & Progression:** 3 Temples — `Temple 1: TEMPLE OF HELIOS`, `Temple 2: SANDS OF ICARUS`, `Temple 3: ALTAR OF ZEUS`. Surviving all 3 temples wins the quest; losing all `5 HP` triggers Game Over.
- **Desktop Controls:** `← →` / `A D` Run & Steer Flight · `Space` / `W` / `↑` Multi-Flap & Hold to Glide · `Click / Drag` or `E` / `K` Zeus Telekinesis (move marble columns) · `J` Hurl Solar Fireball · `Esc` Pause · `M` Mute · `R` Restart.
- **Mobile Touch Controls & HUD:** Left cluster (`◀`, `▶`) and Right cluster (`ZEUS SHIFT` auto-levitate nearest marble column, `SOLAR FIRE` auto-aim fireball, `WING GLIDE` 5 midair flaps + hold glide) PLUS direct canvas touch-drag on glowing marble pillars (expanded 48px touch grab pad + haptic lock-on) or sky tap for aimed Solar Fire. Top HUD (`≥44×44px`): `← Hub` (`#btn-hub`, standalone), Touch Toggle, Mute, Restart (`#btn-restart`), Pause.

---

## 4. Genre 2 — Action & Brawlers (8 Games)

### 4.1 Cannoli Fury 2 (`cannoli-fury`)
- **Path:** `games/cannoli-fury/` · **Version:** `1.0.0` · **Save Key:** `gamespark_cannoli_fury_save_v1` · **SW Cache:** `gamespark-pwa-cannoli-fury-v2`
- **Core Gameplay Loop:** Hand-inked 1940s gangster run-and-gun across multi-tier steel catwalks lit by swaying Edison lamps. Sweep 360° aim on desktop or smart target-lock on mobile, switch between **Tommy Gun**, **Pump Shotgun**, and parabolic **Dynamite** grenades, dodge-roll past gunfire, detonate red explosive barrels in chain reactions, and bring down **Capo Don Ironclad**.
- **Physics, Rules & Scoring:** `GRAVITY = 1380`, player `100 HP`, drop-through catwalk platforms (`↓` + jump/drop), flying brass shell physics, enemy roster (`65`–`135 HP` thugs/enforcers + `780 HP` Capo Don Ironclad boss). Explosive barrel chains and rapid kills build combo scores (`+75`, `+100`, `+500`+).
- **Win / Loss & Progression:** 3 Stages — `STAGE 1: Pier 19 Warehouse`, `STAGE 2: Midtown Foundry`, `STAGE 3 · BOSS: Don Ironclad Vault`. Clearing Stage 3 defeats the Capo for Victory; `0 HP` triggers Game Over.
- **Desktop Controls:** `← →` / `A D` Run · `↓` / `S` Drop through catwalk · `Space` / `W` / `↑` Jump & Double-Jump · `Mouse Aim + Click` / `J` Fire 360° · `K` / `Q` / `1–3` Switch Weapon · `L` / `G` Throw Dynamite · `Shift` Roll Dash · `Esc` Pause · `M` Mute · `R` Restart.
- **Mobile Touch Controls & HUD:** Left cluster: `◀ LEFT`, `▼ DROP`, `▶ RIGHT`, `💨 ROLL`, `GUN SWAP`; Right cluster: `TNT BOMB`, `UP JUMP`, `FIRE 360°` (smart auto-aim plus simultaneous drag-to-aim on open canvas). Top HUD (`≥44×44px`): `← Hub` (`#btn-hub`, standalone), HP/Weapon/Grenade badges, Touch Toggle, Mute, Restart (`#btn-restart`), Pause.

---

### 4.2 Neon Rage 4 (`neon-rage`)
- **Path:** `games/neon-rage/` · **Version:** `1.0.0` · **Save Key:** `gamespark_neon_rage_save_v1` · **SW Cache:** `gamespark-pwa-neon-rage-v2`
- **Core Gameplay Loop:** Cel-shaded 2.5D neon-noir belt-scroller beat-’em-up with true horizontal `X`, depth-lane `Y`, and jump elevation `Z`. Chain 4-hit punch-kick combos, launch flying jump-kicks, grab/throw thugs, smash destructible street crates for food heals, unleash the **Electric Guitar Lightning AoE** special when surrounded, and dethrone **King Volt**.
- **Physics, Rules & Scoring:** `GRAVITY = 1540`, `100 HP` × `3 Lives`. Enemies: `Mohawk Punk` (`56 HP`), `Yellow Hoodlum` (`64 HP`), `Bat Thug` (`78 HP`), `Armored Bruiser` (`135 HP`), and Boss `KING VOLT` (`420 HP`). Scoring scales dynamically with damage & combos (`dmg * 4 + comboBonus`), pickups (`+150`..`+500`), and victory bonus (`+3000 + lives * 500`).
- **Win / Loss & Progression:** 3 Zones — `ZONE 1: NEON ARCADE ALLEY`, `ZONE 2: PULSE CLUB DISTRICT`, `ZONE 3: SYNDICATE PLAZA` (Boss Wave: King Volt). Losing all 3 lives ends the run.
- **Desktop Controls:** `WASD` / `Arrow Keys` 4-way X & depth-Y street movement · `Space` Jump & Flying Jump-Kick · `J` 4-Hit Punch/Kick Combo · `K` / `Shift` Electric Guitar Lightning AoE Special · `L` Grab/Throw / Heavy Guitar Smash · `Esc` Pause · `M` Mute · `R` Restart. Supports Gamepad API.
- **Mobile Touch Controls & HUD:** Left cluster: full **4-way depth-lane cross D-pad** (`▲`, `◀`, `▶`, `▼`); Right cluster: `⚡ AMP` (Special AoE), `✊ GRAB` (Grab/Heavy), `💨 DASH` (Dash Knee), wide `👊 HIT` (Combo), `▲ JUMP`. Top HUD (`≥44×44px`): `← Hub` (`#btn-hub`, standalone), Touch Toggle, Mute, Restart (`#btn-restart`), Pause.

---

### 4.3 Yomi Blade (`yomi-blade`)
- **Path:** `games/yomi-blade/` · **Version:** `1.0.0` · **Save Key:** `gamespark_yomi_blade_save_v1` · **SW Cache:** `gamespark-pwa-yomi-blade-v2`
- **Core Gameplay Loop:** Pure monochrome Kurosawa samurai cinema (`#050505`–`#f4f4f0`) drenched in slanting rain, drifting fog, and film grain. Read enemy attack telegraphs, manage a `100`-point stamina bar across 3-hit light katana chains and guard-breaking heavy cleaves, deflect strikes at the final instant to stagger foes for lethal finishers, heal at wayside shrines, and duel the **Shadow Ronin**.
- **Physics, Rules & Scoring:** `5 HP` (`maxHp: 5`), `100` Stamina (regenerates when not attacking/blocking). Enemies: `Bandit Swordsman` (`44 HP`), `Yari Spearman` (`56 HP`), `Samurai Captain` (`94 HP`), Boss `Shadow Ronin` (`180 HP`). Perfect parries (`+120`), finisher kills (`+180`..`+500`), combo bonuses, and remaining HP act bonuses (`hp * 200`) determine score.
- **Win / Loss & Progression:** 3 Acts — `ACT I: Burning Village`, `ACT II: Rainy Bamboo Torii`, `ACT III: Moonlit Bridge` (Shadow Ronin duel). Reaching `0 HP` triggers Defeat with act retry.
- **Desktop Controls:** `← →` / `A D` Advance / Retreat · `↑` / `W` / `F` Turn/Face · `J` Light Katana Slash · `K` Heavy Guard-Break Cleave · `L` / `Shift` Directional Parry / Guard · `Space` Evade Roll · `Esc` Pause · `M` Mute · `R` Restart Act.
- **Mobile Touch Controls & HUD:** Left cluster: `⇄ TURN`, `◀ LEFT`, `▶ RIGHT`; Right cluster: `L PARRY`, `K CLEAVE`, `⤿ ROLL`, `J SLASH`. Top HUD (`≥44×44px`): `← Hub` (`#btn-hub`, standalone), Touch Toggle, Mute, Restart (`#btn-restart`), Pause.

---

### 4.4 Shank Fury 2 (`shank-fury`)
- **Path:** `games/shank-fury/` · **Version:** `1.0.0` · **Save Key:** `gamespark_shank_fury_save_v1` · **SW Cache:** `gamespark-pwa-shank-fury-v2`
- **Core Gameplay Loop:** Gritty comic-noir industrial scrapyard brawler built around relentless weapon flow. Slice foes with rapid **Dual Knives**, launch armored targets skyward with **Heavy Machete** swings for soaring aerial `JUGGLE` combos, catch flashing red **`! COUNTER`** prompts above lunging enemies for slow-motion chain-whip reversals, toss frag grenades, and defeat **El Carnicero**.
- **Physics, Rules & Scoring:** `GRAVITY = 1880`, `JUMP_VEL = -735`, `100 HP`, `3` Frag Grenades (replenished by drops). Enemies: `Cartel Thug` (`60 HP`), `Blade Raider` (`72 HP`), `Enforcer` (`98 HP`), Boss `El Carnicero` (`460 HP`). Live `HIT` counter multiplies combo points, counter takedowns, and zone clears (`+75`, `+150`, `+500`+).
- **Win / Loss & Progression:** 3 Zones — `Zone 1: Shanty Outskirts`, `Zone 2: Gantry Freight Yard`, `Zone 3: Cartel Refinery (Boss)`. Defeating El Carnicero wins; `0 HP` triggers Defeat.
- **Desktop Controls:** `← →` / `A D` Move · `Space` / `W` / `↑` Jump & Aerial Juggle Follow-Up · `J` Dual Knives Rapid Chain · `K` Heavy Machete Launcher · `L` / `Shift` Red `!` Counter / Chain-Whip Lash · `G` / `E` Toss Frag Grenade · `Esc` Pause · `M` Mute · `R` Restart.
- **Mobile Touch Controls & HUD:** Left cluster: `◀ LEFT`, `▶ RIGHT`; Right cluster: `GREN` (live ammo badge), `! WHIP` (flashes on counter window), `J KNIFE`, `K LAUNCH`, `▲ JUMP`. Top HUD (`≥44×44px`): `← Hub` (`#btn-hub`, standalone), Touch Toggle, Mute, Restart (`#btn-restart`), Pause.

---

### 4.5 Unruly Heroes: Jade Path (`unruly-heroes`)
- **Path:** `games/unruly-heroes/` · **Version:** `1.0.0` · **Save Key:** `gamespark_unruly_heroes_save_v1` · **SW Cache:** `gamespark-pwa-unruly-heroes-v2`
- **Core Gameplay Loop:** Painterly misty Chinese mountain action-platformer starring the agile Monkey King. Leap across vermilion cliff scaffolding and floating jade pagodas, weave golden bo-staff combos, trigger airborne **Whirlwind Spin** vortices to cross wide gaps and shred stone demons, gather radiant spirit orbs, and clash with the **Stone Demon Guardian · Sun-Gate Warden**.
- **Physics, Rules & Scoring:** `GRAVITY = 1480`, `MAX_FALL_SPEED = 740`, `HERO_MOVE_SPEED = 335`, `100 HP`, agile double-jump, shrine checkpoints, and `460 HP` Sun-Gate Boss. Spirit orbs, martial combo chains, and boss takedowns award score.
- **Win / Loss & Progression:** 3 Stages — `STAGE 1: Vermilion Cliff Scaffolding`, `STAGE 2: Misty Pagoda Ridge`, `STAGE 3: Sun-Gate Demon Shrine` (Boss). Stage chips allow replaying unlocked stages.
- **Desktop Controls:** `← →` / `A D` Move · `Space` / `W` / `↑` Jump & Double-Jump · `J` / `Z` Golden Staff Kung-Fu Combo · `K` / `X` / `Shift` Whirlwind Air-Spin Special · `Esc` / `P` Pause · `M` Mute · `R` Restart.
- **Mobile Touch Controls & HUD:** Left cluster: `◀ LEFT`, `▶ RIGHT`; Right cluster: `❂ SPIN`, `⚡ STAFF`, `▲ JUMP`. Top HUD (`≥44×44px`): `← Hub` (`#btn-hub`, standalone), Touch Toggle, Mute, Restart (`#btn-restart`), Pause.

---

### 4.6 Huntdown: Neon Bounty (`huntdown-cyber`)
- **Path:** `games/huntdown-cyber/` · **Version:** `1.0.0` · **Save Key:** `gamespark_huntdown_cyber_save_v1` · **SW Cache:** `gamespark-pwa-huntdown-cyber-v2`
- **Core Gameplay Loop:** 16-bit rain-soaked cyberpunk bounty run-and-gun with wet neon reflections. Duck behind tactical cover crates (`COVER`) to evade red enemy laser sights, scoop up dropped weapons (**Blaster** infinite ammo, **Shotgun**, **Pulse SMG**, **Plasma Rifle**), combat-dash past rockets, and collect the bounty on **Iron Warden MK-IX**.
- **Physics, Rules & Scoring:** `GRAVITY = 1520`, `100 HP`. Enemies: `Mohawk Punk` (`90–115 HP`), `Rooftop Sniper`, `Alley Bruiser` (`240–280 HP`), `Riot Shield`, `District Captain`, and Boss `Iron Warden MK-IX` (`300 HP`). Eliminations, remaining HP bonuses (`hpBonus + 500`), and boss bounty (`+5000`) tally final score.
- **Win / Loss & Progression:** 3 Districts — `DISTRICT 01: NEON ROCK ALLEY`, `DISTRICT 02: SUBWAY GRAFFITI`, `DISTRICT 03: SKYBRIDGE PENTHOUSE` (Mech-Enforcer Bounty).
- **Desktop Controls:** `← →` / `A D` Move · `↓` / `S` Duck Behind Cover Crates · `Space` / `W` / `↑` Jump · `J` / `X` / `Enter` Fire Active Weapon · `K` / `Z` / `Shift` Dash Roll / Cyber Axe Special · `Esc` / `P` Pause · `M` Mute · `R` Restart.
- **Mobile Touch Controls & HUD:** Left cluster: `◀ LEFT`, `▼ COVER`, `▶ RIGHT`; Right cluster: `DASH` (Roll/Cyber Axe), `FIRE`, `JUMP`. Top HUD (`≥44×44px`): `← Hub` (`#btn-hub`, standalone), Touch Toggle, Mute, Restart (`#btn-restart`), Pause.

---

### 4.7 Dead Rain 2: Storm Outbreak (`dead-rain`)
- **Path:** `games/dead-rain/` · **Version:** `1.0.0` · **Save Key:** `gamespark_dead_rain_save_v1` · **SW Cache:** `gamespark-pwa-dead-rain-v2`
- **Core Gameplay Loop:** Lightning-lit storm survival action-platformer battling eerie tree-infected zombies across overturned streetcars and shattered viaducts. Chain pipe-blade melee combos, unload heavy pump-shotgun blasts, launch flying jump-kicks, crack supply crates for ammo/health, and rack up combo star ratings.
- **Physics, Rules & Scoring:** `GRAVITY = 1580`, `GROUND_Y = 470`, `100 HP`, shotgun shell inventory replenished by supply drops. Enemy HP tiers (`48`, `62`, `110 HP`). Melee/shotgun/jump-kick streaks (`+50`, `+75`, combo multipliers) and zone clear bonuses build score.
- **Win / Loss & Progression:** 3 Zones — `Zone 1: SUBMERGED TRANSIT`, `Zone 2: OVERGROWN VIADUCT`, `Zone 3: STORMBREAKER STATION`. Surviving Zone 3 wins; `0 HP` ends the run.
- **Desktop Controls:** `← →` / `A D` Move · `Space` / `W` / `↑` Jump / Climb / Jump-Kick · `J` / `Z` Pipe Melee Combo (or airborne Jump-Kick) · `K` / `X` / `E` / `Shift` Pump-Shotgun Blast · `Esc` Pause · `M` Mute · `R` Restart.
- **Mobile Touch Controls & HUD:** Left cluster: `◀ LEFT`, `▼ DROP` (drop ledges / climb down ropes), `▶ RIGHT`; Right cluster: `PIPE MELEE`, `SHOT BLAST`, `JUMP KICK` (jump / climb ropes). Top HUD (`≥44×44px`): `← Hub` (`#btn-hub`, standalone), Touch Toggle, Mute, Restart (`#btn-restart`), Pause.

---

### 4.8 Ninja Arashi: Shadow Blade (`ninja-arashi`)
- **Path:** `games/ninja-arashi/` · **Version:** `1.0.0` · **Save Key:** `gamespark_ninja_arashi_save_v1` · **SW Cache:** `gamespark-pwa-ninja-arashi-v2`
- **Core Gameplay Loop:** High-contrast crimson, jade, and indigo moonlit silhouette shinobi platformer with fluttering red scarf physics. Execute double-jumps and wall-slides/wall-jumps past spinning sawblades, spike pits, and arrow traps; snipe enemies from afar with razor shurikens; and cleave straight through foes and wooden barricades with a blinding **Lightning Dash-Slash**.
- **Physics, Rules & Scoring:** `GRAVITY = 1620`, `DEATH_Y = 585`, `3 Lives` with scroll checkpoints. Instant-kill environmental traps demand crisp timing; dash-slash grants lethal burst momentum on cooldown. Scroll collectibles and enemy cleaves award `+90`..`+300`, plus `+750` realm clears.
- **Win / Loss & Progression:** 3 Shadow Realms — `Realm 1: CRIMSON PAGODA`, `Realm 2: JADE BAMBOO MIST`, `Realm 3: INDIGO ECLIPSE CASTLE`. Clearing Realm 3 achieves Victory; losing all `3 Lives` triggers Game Over.
- **Desktop Controls:** `← →` / `A D` Sprint & Wall-Slide · `Space` / `W` / `↑` Double-Jump & Wall-Jump · `J` Throw Razor Shuriken · `K` / `Shift` Lightning Dash-Slash · `Esc` Pause · `M` Mute · `R` Restart.
- **Mobile Touch Controls & HUD:** Left cluster: `◀ LEFT`, `▶ RIGHT`; Right cluster: `✦ STAR` (Shuriken), `⚡ DASH` (Lightning Dash-Slash with cooldown indicator), `▲ JUMP` (Double/Wall-Jump). Top HUD (`≥44×44px`): `← Hub` (`#btn-hub`, standalone), Touch Toggle, Mute, Restart (`#btn-restart`), Pause.

---

## 5. Genre 3 — Metroidvania & Gothic (5 Games)

### 5.1 Lost Crown: Sands of Time (`lost-crown`)
- **Path:** `games/lost-crown/` · **Version:** `1.0.0` · **Save Key:** `gamespark_lost_crown_save_v1` · **SW Cache:** `gamespark-pwa-lost-crown-v2`
- **Core Gameplay Loop:** Acrobatic Persian sandstone temple adventure wielding glowing cyan dual scimitars. Chain blade slashes with hitstop impact, climb walls via wall-kicks, dart across spike pits using directional **Air-Dash**, land timed golden **Parry** counters to stagger guardians and build **Athra Surge** meter, and duel the armored Palace Boss.
- **Physics, Rules & Scoring:** `GRAVITY = 1580`, `MAX_FALL = 880`, `100 HP`. Successful timed parries stun attackers and charge Athra Surge for high-damage bursts. Scores accumulate from combo kills (`pts + combo * 25`), parries (`+250`/`+350`), and stage clears (`+1000`).
- **Win / Loss & Progression:** 3 Stages — `STAGE 1: Sunlit Citadel`, `STAGE 2: Sky Aqueducts`, `STAGE 3: Throne of the Sands` (Throne Boss). Stage chips persist unlocks; `0 HP` triggers Defeat.
- **Desktop Controls:** `← →` / `A D` Run & Wall-Slide · `↓` / `S` Drop Down · `Space` / `W` / `↑` Jump, Double-Jump & Wall-Kick · `J` Dual-Scimitar Slash · `K` / `Shift` Air-Dash · `L` Timed Golden Parry · `U` / `E` Athra Surge · `Esc` Pause · `M` Mute · `R` Restart.
- **Mobile Touch Controls & HUD:** Left cluster: `◀ LEFT`, `▼ DROP`, `▶ RIGHT`; Right cluster: `⚡ DASH`, `✦ PARRY`, `◈ SURGE` (glows when Athra Surge is ready), `⚔ SLASH`, `▲ JUMP`. Top HUD (`≥44×44px`): `← Hub` (`#btn-hub`, standalone), Touch Toggle, Mute, Restart (`#btn-restart`), Pause.

---

### 5.2 Dead Cells: Crypt Run (`dead-cells-crypt`)
- **Path:** `games/dead-cells-crypt/` · **Version:** `1.0.0` · **Save Key:** `gamespark_dead_cells_crypt_save_v1` · **SW Cache:** `gamespark-pwa-dead-cells-crypt-v2`
- **Core Gameplay Loop:** Seeded procedural torchlit roguelite dungeon run as a blazing-flame-headed prisoner. Phase cleanly through enemy swings using an i-frame **Dodge-Roll**, combine melee sword combos with ranged **Bow** shots and cooldown **Bombs**, pick up scrolls to boost max HP (`100 + starterScrolls * 15`), harvest glowing blue **Cells** from slain foes, and defeat the **Elite Crypt Warden** on the Black Bridge.
- **Physics, Rules & Scoring:** `FIXED_DT = 1/60`, `TILE = 40px`. Dodge-roll grants invulnerability frames; Boss Warden has `420 HP`. Score formula weights enemy multipliers (`Math.round(scoreVal * mult)`), blue Cell pickups (`pk.value * 50`), scroll pickups (`+150`/`+350`), and biome clears (`+1500 + cells * 25`).
- **Win / Loss & Progression:** 4 Procedural Biomes — `Biome 1: Prisoners' Quarters`, `Biome 2: Promenade of the Crypt`, `Biome 3: Ossuary Depths`, `Biome 4: Black Bridge · Warden` (Boss). Supports continuing depth or starting a fresh seeded procedural run (`New Run`).
- **Desktop Controls:** `← →` / `A D` Move · `Space` / `W` / `↑` Jump & Double-Jump · `J` / `Z` Sword Slash Combo · `K` / `X` Shoot Bow · `E` / `C` Throw Grenade Bomb · `Shift` / `L` I-Frame Dodge-Roll · `Esc` Pause · `M` Mute · `R` New Run.
- **Mobile Touch Controls & HUD:** Left cluster: `💨 ROLL`, `◀ LEFT`, `▼ DROP` (drop through bridges), `▶ RIGHT`; Right cluster: `💣 BOMB` & `🏹 BOW` (live cooldown indicators), `⚔ SLASH`, `▲ JUMP`. Top HUD (`≥44×44px`): `← Hub` (`#btn-hub`, standalone), Touch Toggle, Mute, Restart (`#btn-restart`), Pause.

---

### 5.3 Ebenezer: Phantom London (`ebenezer-ghosts`)
- **Path:** `games/ebenezer-ghosts/` · **Version:** `1.0.0` · **Save Key:** `gamespark_ebenezer_ghosts_save_v1` · **SW Cache:** `gamespark-pwa-ebenezer-ghosts-v2`
- **Core Gameplay Loop:** Snowy, gas-lit Victorian gothic Metroidvania beneath Big Ben's silhouette. Banish greed-phantoms (`50`–`82 HP` + `160 HP` boss) with Ebenezer's enchanted cane, summon your luminous **Spectral Ghost Ally** to unleash ranged spirit-blasts, **Phase-Dash** straight through locked iron gates and enemy projectiles, and kindle warm lantern checkpoints.
- **Physics, Rules & Scoring:** `GRAVITY = 1520`, `FLOOR_Y = 468`, `100 HP` (lantern checkpoints restore health). Phase-Dash grants momentary barrier-passing invulnerability on cooldown. Banishing phantoms, lighting lanterns (`+65`/`+200`), and clearing districts (`+600`) build score.
- **Win / Loss & Progression:** 3 Victorian Chapters — `Chapter 1: LAMPLIT COBBLESTONES`, `Chapter 2: MANSION OF GREED`, `Chapter 3: BIG BEN SANCTUM`. Defeating Big Ben Sanctum wins; `0 HP` ends the run.
- **Desktop Controls:** `← →` / `A D` Move · `Space` / `W` / `↑` Jump & Double-Jump · `J` Enchanted Cane Slash · `K` / `E` Summon Spectral Ghost Ally Blast · `Shift` Spectral Phase-Dash · `Esc` Pause · `M` Mute · `R` Restart.
- **Mobile Touch Controls & HUD:** Left cluster: `◀`, `▶`; Right 2×2 action grid (`54–56px` targets): `CANE SLASH`, `ALLY BLAST`, `PHASE DASH`, `JUMP LEAP`. Top HUD (`≥44×44px`): `← Hub` (`#btn-hub`, standalone), Touch Toggle, Mute, Restart (`#btn-restart`), Pause.

---

### 5.4 Grimvalor: Dark Citadel (`grimvalor-souls`)
- **Path:** `games/grimvalor-souls/` · **Version:** `1.0.0` · **Save Key:** `gamespark_grimvalor_souls_save_v1` · **SW Cache:** `gamespark-pwa-grimvalor-souls-v2`
- **Core Gameplay Loop:** Torchlit 2.5D gothic souls-like action-Metroidvania through the halls of Vallaris. Master crisp 3-hit greatsword combos, armor-breaking **Heavy Charge-Cleaves**, directional **Shadow-Dodges** (timing a dodge through telegraphed strikes triggers a golden Perfect-Dodge counter flash), drink **Soul-Shard Healing Flasks** (`3` charges), and confront the **Iron Guardian Knight**.
- **Physics, Rules & Scoring:** `GRAVITY = 1580`, `JUMP_VY = -605`, player `120 HP` + `3` Healing Flasks (`maxFlasks: 3`). Enemies: `Hollow Stalker`, `Shielded Sentinel`, `Cinder Archer`, and multi-phase Boss `Iron Guardian Knight` (`560 HP`). Soul shards (`orb.value * 10`), perfect-dodge bonuses (`+50`/`+300`), and multiplier-weighted kills determine score.
- **Win / Loss & Progression:** 3 Citadel Zones — `ZONE I: HALL OF LANTERNS (Outer Colonnade)`, `ZONE II: SUNKEN NAVE (Ashen Cathedral)`, `ZONE III: IRON WARDEN (Sanctum of Ash)`. Supports continuing from unlocked zones (`Continue Zone N`) or full citadel runs.
- **Desktop Controls:** `← →` / `A D` Move · `Space` / `W` / `↑` Jump & Aerial Strike · `J` 3-Hit Greatsword Slash · `K` Heavy Charge-Cleave · `Shift` / `L` Directional Shadow-Dodge · `E` / `H` / `Q` Drink Soul Flask · `Esc` / `P` Pause · `M` Mute · `R` Restart.
- **Mobile Touch Controls & HUD:** Left cluster: `◀`, `▶`; Right 2-row combat pad: `HEAL` (Soul Flask with live charge badge `3`), `HVY` (Heavy Charge-Cleave), `JMP`, `DASH` (Shadow-Dodge), `SLASH` (3-hit greatsword combo). Top HUD (`44×44px`): `← Hub` (`#btn-hub`, standalone), Touch Toggle, Mute, Restart (`#btn-restart`), Pause.

---

### 5.5 HAAK: Hook of Ruins (`haak-wasteland`)
- **Path:** `games/haak-wasteland/` · **Version:** `1.0.0` · **Save Key:** `gamespark_haak_wasteland_save_v1` · **SW Cache:** `gamespark-pwa-haak-wasteland-v2`
- **Core Gameplay Loop:** Post-apocalyptic neon-cyber wasteland Metroidvania equipped with an **Energy Grappling Hook** and plasma blade. Latch onto overhead anchor nodes to zip and swing above bubbling acid pits, yank distant power switches to open security gates, deflect projectiles and dismantle patrolling rogue drones, chain directional air-dashes, and defeat the **Reactor Warden** boss.
- **Physics, Rules & Scoring:** `GRAVITY = 1480`, `RUN_SPEED = 325`, `JUMP_VY = -575`, `DASH_SPEED = 780` (`DASH_DURATION = 0.16s`, `DASH_COST = 34` energy), player `5 HP` (`maxHp: 5`), Boss `24 HP`. Energy cubes, grapple stuns, deflected shots, checkpoints (full heal), and sector clears award score.
- **Win / Loss & Progression:** 3 Wasteland Sectors — `Sector 1: SHATTERED OVERPASS`, `Sector 2: NEON SUBSTATION`, `Sector 3: REACTOR CORE` (Reactor Warden boss). Supports retrying current sector or continuing from last unlocked sector.
- **Desktop Controls:** `← →` / `A D` Run & Steer Grapple · `Space` / `W` / `↑` Jump / Wall-Jump / Release Grapple Boost · `J` / `Z` Plasma Blade Slash · `K` / `E` Fire Energy Grappling Hook · `Shift` / `L` Directional Air-Dash · `Esc` Pause · `M` Mute · `R` Restart.
- **Mobile Touch Controls & HUD:** Left cluster: `◀`, `▶`; Right 2×2 action grid: `HOOK CLAW` (smart-aim grapple), `SLASH BLADE`, `DASH SHIFT`, `JUMP WALL` (canvas tap attack/hook restricted to mouse so touch stays cleanly on pads; touch-aware boss cue `CORE EXPOSED · TAP HOOK!`). Top HUD (`≥44×44px`): `← Hub` (`#btn-hub`, standalone), Touch Toggle, Mute, Restart (`#btn-hud-restart`), Pause.

---

## 6. Genre 4 — Puzzle (6 Games)

### 6.1 Block Buster: Hex & Square (`block-buster`)
- **Path:** `games/block-buster/` · **Version:** `1.0.0` · **Save Key:** `blockbuster_hexsq_save_v1` · **SW Cache:** `gamespark-pwa-block-buster-v2`
- **Core Gameplay Loop:** Zero-timer geometric block puzzle combining a classic **10×10 Square** board (rows & columns) and a **61-cell 3-Axis Honeycomb Hexagon** board (`HEX_RADIUS = 4`, clearing along all 3 axial lines). Drag pieces from the 3-slot tray, rotate any piece on demand (`90°` Square / `60°` Hex), shatter optional 2-stage frosted **Ice Blocks**, and detonate radial **Blast Bombs** (`3×3` square / `7-hex` ring) to survive tight boards and unlock **6 procedural skins**.
- **Physics, Rules & Scoring:** Pure deterministic Mulberry32 PRNG smart dealer (`INITIAL_BOMBS = 3`, `MAX_BOMBS = 5`). Clearing multiple lines simultaneously or chaining consecutive clears multiplies score and fills Level/XP progression. 6 unlockable procedural skins: `Classic Matte`, `3D Faceted Gem`, `Neon Wireframe`, `Glossy Ceramic`, `Holo Prism`, `Retro Arcade`. Exact live board state persists across reloads (`Continue Saved Game`).
- **Win / Loss & Progression:** Endless high-score & skin-unlock progression tracking separate `bestSquare`, `bestHex`, `level`, `gamesPlayed`, and `unlockedSkins[]`. Game Over triggers only when no remaining tray piece (in any rotation) fits and the player declines/exhausts Blast Bomb revives.
- **Desktop Controls:** `Drag / Click` Place pieces · `R` (or slot `↻` button) Rotate piece (`90°`/`60°`) · `1 / 2 / 3` Quick-select tray slot · `B` Arm/Cancel Blast Bomb · `Esc` Menu & Mode Switch · `M` Mute.
- **Mobile Touch Controls & HUD:** Direct finger drag from tray with elevated **92px finger-offset lift** (`TOUCH_DRAG_Y_OFFSET = 92px`, floating pieces cleanly above thumb so ghost line-clear previews stay visible), per-slot `↻` rotate buttons (`44px`), side-by-side landscape layout, `Arm Bomb` / `Cancel` pill, Mode Switch (`Square 10×10` / `Hex 61-Cell`), Ice Challenge toggle, and a 2-row `44px` mobile HUD (`← Hub` standalone, Skins, Bomb, Mute, Help) with `lostpointercapture`/`visibilitychange` `cancelDrag()` safety.

---

### 6.2 Color Arrow Escape (`color-arrow-escape`)
- **Path:** `games/color-arrow-escape/` · **Version:** `1.0.0` · **Save Key:** `colorarrow_escape_save_v1` · **SW Cache:** `gamespark-pwa-color-arrow-escape-v2`
- **Core Gameplay Loop:** Hypnotic, **100% mathematically guaranteed-solvable** colored arrow maze untangler on a dot-matrix board (with both Gallery Light and Midnight Dark themes). Tap any arrow whose forward ray is unobstructed to watch it smoothly slither around its own bends along its arc-length path and shoot off the grid with kalimba chimes. Tapping a blocked arrow causes a bonk rebound, pulses the blocking arrow, and costs 1 Heart (disabled in Zen Mode).
- **Physics, Rules & Scoring:** Incremental ray-watcher DAG generator + greedy 12-color palette coloring + independent peeling proof guarantees zero deadlocks on every level and seed. `MAX_HEARTS = 3`, `BONK_DURATION = 0.36s`, `HINT_DURATION = 6.0s`. Streak multiplier scales `1×` to `8×` (`Math.min(8, 1 + Math.floor((streak - 1) / 2))`); 3-star ratings reward zero-mistake clears (`computeStars`). Exact mid-maze state saves automatically for reload resume.
- **Win / Loss & Progression:** 50+ Campaign Levels scaling across 5 difficulty tiers (`Warmup 9×10`, `Classic 13×15`, `Tangled`, `Labyrinth`, up to `24×28 Viral Master`) plus Quick Difficulty selector and Zen Mode. Clearing every arrow wins; losing all 3 hearts triggers retry.
- **Desktop Controls:** `Click` Release arrow · `Drag / Mouse Wheel` Pan & Zoom · `H` Smart Hint (highlights a guaranteed-free arrow) · `+ / −` Zoom In/Out · `0` Fit Board (`100%`) · `T` Toggle Light/Dark Theme · `R` Restart · `M` Mute · `Esc` Menu & Level Select.
- **Mobile Touch Controls & HUD:** Direct single-finger tap to release arrows, single-finger drag to pan, two-finger pinch-to-zoom (with clean pointer reset), `100dvh` full-viewport layout, plus bottom ergonomic toolbar (`Peek`, `−`, `+`, `100%` Fit, `Hint`, all `≥44px`) and top HUD (`← Hub` standalone + ready modal, Menu, Level Pill `LV N`, Sound, Theme, Restart, all `≥44px`) with scrollable landscape modals.

---

### 6.3 Teslagrad: Polarity Tower (`teslagrad-spark`)
- **Path:** `games/teslagrad-spark/` · **Version:** `1.0.0` · **Save Key:** `gamespark_teslagrad_spark_save_v1` · **SW Cache:** `gamespark-pwa-teslagrad-spark-v2`
- **Core Gameplay Loop:** Hand-painted European steampunk puzzle-platformer ascending an electrified Tesla Tower. Flip your Teslamancer cloak between **Red (+)** and **Blue (−)** electromagnetic polarity to ride upward inside matching/opposing magnetic fields, cling to energized ceilings, repel across copper coils, **Electric Blink-Dash** through lethal barrier grates, gather hidden tower scrolls, and defeat the **Crown Sentinel**.
- **Physics, Rules & Scoring:** `FIXED_DT = 1/60`, `maxHealth: 4`, real-time polarity field attraction/repulsion vectors, and blink-dash invulnerability frames across energized grates. Scrolls (`+100`/`+250`), sentry disables (`+75`/`+150`), and chamber clears build score.
- **Win / Loss & Progression:** 4 Tower Chambers — `Floor 1: Induction Hall`, `Floor 2: Coil Shaft`, `Floor 3: Dynamo Conduit`, `Floor 4: Crown Spire` (Crown Sentinel). Clearing Floor 4 wins; depleting `4` health triggers Game Over.
- **Desktop Controls:** `← →` / `A D` Move & Steer in Fields · `Space` / `W` / `↑` Jump · `J` / `E` Toggle Red (+) / Blue (−) Polarity Cloak · `K` / `Shift` / `L` Electric Blink-Dash · `Esc` Pause · `M` Mute · `R` Restart Chamber.
- **Mobile Touch Controls & HUD:** Left cluster (`≥50px`): `◀`, `▶`; Right cluster (`≥50px`): `− POLAR` / `+ POLAR` (color-coded live polarity indicator), `⚡ BLINK`, `▲ JUMP` with haptics and `visibilitychange` `clearTransientInputs()`. Top HUD (2-row `44px` narrow portrait): `← Hub` (standalone), Health & Scrolls, Touch Toggle, Mute, Restart, Pause.

---

### 6.4 Lost Words: Living Journal (`lost-words`)
- **Path:** `games/lost-words/` · **Version:** `1.0.0` · **Save Key:** `gamespark_lost_words_save_v1` · **SW Cache:** `gamespark-pwa-lost-words-v2`
- **Core Gameplay Loop:** Playable open watercolor diary (`WORLD_W = 1920`, `WORLD_H = 760`, center book spine at `SPINE_X = 960`) where handwritten sentences form walkable platforms. Collect drifting golden fireflies and cast or drag 4 living magic words — **`RISE`**, **`BREAK`**, **`BRIGHT`**, and **`REPAIR`** — onto inked obstacles to lift platforms, shatter dark ink stones, banish shadow margins, and mend broken bridges.
- **Physics, Rules & Scoring:** `GRAVITY = 1280`, `JUMP_VEL = -562`, `COYOTE_TIME = 0.12s`, `JUMP_BUFFER = 0.13s`. Non-violent story puzzle with zero Game Over; solving word interactions (`+100`..`+400`) and gathering fireflies advances total score.
- **Win / Loss & Progression:** 4 Diary Chapters (Pages) — `Page 1: The Quiet Meadow`, `Page 2: Cracked Ink Stones`, `Page 3: Shadowed Margins`, `Page 4: The Golden Finale`. Completing Page 4 triggers Victory; players can revisit any page via the Chapters picker.
- **Desktop Controls:** `← →` / `A D` Run along journal sentences · `Space` / `W` / `↑` Jump · `Click / Drag` Drag glowing word directly onto obstacle · `1–4` Select magic word (`RISE`/`BREAK`/`BRIGHT`/`REPAIR`) · `E` / `J` Quick-cast active word onto nearest target · `Esc` Pause · `M` Mute · `R` Restart Page.
- **Mobile Touch Controls & HUD:** Direct touch-drag of magic words from the Magic Word Ribbon (positioned cleanly below the mobile HUD at `topY: 94` portrait / `56` landscape) onto canvas obstacles PLUS Left cluster (`◀`, `▶`) and Right cluster (`✦ CAST` quick-cast, `▲ JUMP`) with haptics and `lostpointercapture`/`blur`/`visibilitychange` drag cleanup. Top HUD (2-row `44px` narrow portrait): `← Hub` (standalone), Chapters (`btn-chapters`), Firefly counter, Touch Toggle, Mute, Restart, Pause.

---

### 6.5 Little Nightmares: Lantern Run (`little-nightmares`)
- **Path:** `games/little-nightmares/` · **Version:** `1.0.0` · **Save Key:** `gamespark_little_nightmares_save_v1` · **SW Cache:** `gamespark-pwa-little-nightmares-v2`
- **Core Gameplay Loop:** Eerie dark-fantasy stealth-puzzle platformer in a yellow raincoat traversing towering shadowed ship corridors. Flick on your flickering brass lighter to carve dynamic radial light through darkness, sneak and crouch-hide beneath wooden tables (`HIDE SNEAK`) to evade sweeping searchlights and reaching shadow-hands, push crates to reach high ledges, pull door levers, and kindle checkpoint lanterns.
- **Physics, Rules & Scoring:** `GRAVITY = 1320`, `FLOOR_Y = 472`. Dynamic radial shadow-mask lighting illuminates hidden switches and hazards while stealth tables shield the player from detection cones. Lighting lanterns (`+180`), pulling levers (`+260`), and escaping decks (`+650`) earn score.
- **Win / Loss & Progression:** 3 Ship Decks — `Deck 1: THE LOWER HULL`, `Deck 2: THE LARDER KITCHEN`, `Deck 3: THE EYE GALLERY`. Caught by searchlights/shadow-hands resets to checkpoint or Game Over; escaping Deck 3 wins.
- **Desktop Controls:** `← →` / `A D` Walk & Push Crates · `↓` / `S` Crouch & Hide Beneath Tables · `Space` / `W` / `↑` Jump & Climb Ledges · `E` / `J` Toggle Brass Lighter / Pull Lever · `K` / `Shift` Pull Lever / Sprint · `Esc` Pause · `M` Mute · `R` Restart.
- **Mobile Touch Controls & HUD:** All 6 stealth buttons `≥48px` with `lostpointercapture`, haptics, and first-gesture audio unlock — Left cluster: `◀`, `HIDE SNEAK` (`crouch`), `▶`; Right cluster: `FLAME LIGHT` (`lighter`), `PULL LEVER` (`act`), `JUMP CLIMB`. Top HUD (2-row `44px` portrait): `← Hub` (standalone), Touch Toggle, Mute, Restart, Pause.

---

### 6.6 Typoman: Living Letters (`typoman-words`)
- **Path:** `games/typoman-words/` · **Version:** `1.0.0` · **Save Key:** `gamespark_typoman_words_save_v1` · **SW Cache:** `gamespark-pwa-typoman-words-v2`
- **Core Gameplay Loop:** Ink-silhouette industrial linguistic puzzle-platformer starring **H-E-R-O**. Push, carry, and swap physical 3D-shaded Letter Blocks—or open the built-in one-tap **Word Scrambler (`AZ`)**—to spell reality-altering words (`ON`, `UP`, `OPEN`, `RISE`, `BRIDGE`, `GOOD`, `DAWN`) that power relays, lift platforms, extend bridges, and purify shadowy `DOOM` and `HATE` monsters.
- **Physics, Rules & Scoring:** `GRAVITY = 1480`, `JUMP_VEL = -595`, `WORLD_HEIGHT = 720`, `GROUND_Y = 580`. Real-time word recognition evaluates adjacent letter-block sequences on relays/altars to trigger environmental state machines. Tap the top goal pill for a subtle contextual hint.
- **Win / Loss & Progression:** 5 Handcrafted Puzzles — `Puzzle 1: The Dark Gate` (`ON` / `OPEN`), `Puzzle 2: The Rising Shaft` (`UP` / `RISE`), `Puzzle 3: The Broken Chasm` (`BRIDGE`), `Puzzle 4: Shadow of Doom` (Purification Altar), `Puzzle 5: Citadel of Hate` (`DAWN`). Completing Puzzle 5 achieves Victory.
- **Desktop Controls:** `← →` / `A D` Move & Push Letter Blocks · `Space` / `W` / `↑` Jump · `E` / `J` Grab / Carry / Drop Letter Block · `K` / `Q` Swap Adjacent Letters · `Tab` Toggle Interactive Word Scrambler · `Esc` Pause · `M` Mute · `R` Restart Stage.
- **Mobile Touch Controls & HUD:** Left cluster: `← LEFT`, `→ RIGHT`; Right cluster: `⇄ SWAP`, `E GRAB`, `↑ JUMP` + interactive tap-to-reorder **Word Scrambler (`AZ`)** tray drawer (close & letter tiles `≥44px`), haptics, and `activePointers`/`is-pressed` release on `blur`/`visibilitychange`. Top HUD (`44px` controls): `← Hub` (standalone, iframe auto-hidden), `44px` Goal Hint Pill, `AZ` Scrambler Toggle, Touch Toggle, Mute, Restart, Pause.

---

## 7. Genre 5 — Endless & Flight (2 Games)

### 7.1 Alto's Adventure: Alpine Rush (`altos-adventure`)
- **Path:** `games/altos-adventure/` · **Version:** `1.0.0` · **Save Key:** `gamespark_altos_adventure_save_v1` · **SW Cache:** `gamespark-pwa-altos-adventure-v2`
- **Core Gameplay Loop:** Serene endless downhill snowboarding across smooth Bezier alpine slopes (`SEG_WIDTH = 130`). Tap to leap boulders and chasms, **hold mid-air** to spin graceful backflips (landing cleanly unleashes a golden scarf speed boost that smashes rocks), grind village bunting ropes and rooftops, round up runaway llamas, and ride seamlessly through 5 dynamic weather/time cycles (`GLACIAL NOON` → `AMBER SUNSET` → `STARRY NIGHT` → `SNOWSTORM` → `ALPINE DAWN`).
- **Physics, Rules & Scoring:** `GRAVITY = 1280`, `JUMP_IMPULSE = 545`, `BASE_SPEED = 355`, `MAX_SPEED = 740`. Distance (`dx * 0.08`), llamas (`+250`), bunting grinds, backflip combos (`+500`+ multiplied by trick chains) accumulate score. Crashing headfirst on an incomplete backflip, hitting a boulder without scarf boost, or falling into a chasm ends the run.
- **Win / Loss & Progression:** Endless high-score & weather-cycle progression (`Cycle N`, `bestScore`, `plays`) with instant Restart (`R`).
- **Desktop Controls:** `Space` / `↑` / `W` / `Click` Tap to Jump · `Hold in Air` Spin Backflip (release to land flat) · `Esc` / `P` Pause · `M` Mute · `R` Quick Restart.
- **Mobile Touch Controls & HUD:** One-finger tap & hold **anywhere on the canvas** AND dedicated ergonomic `JUMP / HOLD · FLIP` touch button active on coarse/touch devices, with Android haptics on jump, backflip, boost, llama catch, rock smash, and wipeout. Top HUD (`44px` icons): `← Hub` (standalone), Touch Toggle, Mute, Restart, Pause.

---

### 7.2 Grayland: Noir Wings (`grayland-flight`)
- **Path:** `games/grayland-flight/` · **Version:** `1.0.0` · **Save Key:** `gamespark_grayland_flight_save_v1` · **SW Cache:** `gamespark-pwa-grayland-flight-v2`
- **Core Gameplay Loop:** Silhouetted rainy neon-noir twilight bird flight across industrial smokestacks and cranes to reunite with your partner bird. Tap to flap upward, hold to gently glide, adjust horizontal pace (`◀`/`▶`), spend dash energy for a swift **Wing-Dash** burst past sweeping factory lasers and hostile shadow-crows, and collect luminous golden light feathers across 4 zones.
- **Physics, Rules & Scoring:** `WORLD_H = 640`, `GROUND_Y = 576`, `CEILING_Y = 38`, `GRAVITY = 810`, `GLIDE_GRAVITY = 225`, `GLIDE_MAX_FALL = 86`, `FLAP_VY = -295`, `DASH_COST = 34`, `DASH_DURATION = 0.36s`, `3 Lives` (`maxLives: 3`). Golden feathers (`+50`/`+120`/`+150`), continuous flight distance, and final reunion bonus tally score.
- **Win / Loss & Progression:** 4 Noir Zones — `Zone 1: RAINY OUTSKIRTS`, `Zone 2: NEON FOUNDRY`, `Zone 3: SHADOW SKYLINE`, `Zone 4: SPIRE OF LIGHT`. Completing Zone 4 reunites the birds for Victory; losing all `3 Lives` offers zone retry or full replay.
- **Desktop Controls:** `Space` / `↑` / `W` / `Click` Flap Wings (Hold to Glide) · `↓` / `S` Dive · `← →` / `A D` Slow / Surge Flight Pace · `Shift` / `E` Wing-Dash Burst · `Esc` / `P` Pause · `M` Mute · `R` Restart.
- **Mobile Touch Controls & HUD:** Left cluster: `◀` / `▶` airspeed pace nudges (stacked above `FLAP` on portrait) + `FLAP / HOLD GLIDE`; Right cluster: `DIVE` (`#btn-touch-dive`) + `DASH` (Wing-Dash burst); PLUS direct sky canvas touch supporting tap=flap, hold=glide, vertical drag (`>10px`) = smooth altitude steering, and 2nd-finger tap = Wing-Dash. Top HUD (`≥44×44px`): `← Hub` (`#btn-hub`, standalone), Touch Toggle, Mute, Restart (`#btn-restart`), Pause.

---

## 8. Genre 6 — Arcade Math (1 Game)

### 8.1 SpaceShootMath (`space-shoot-math`)
- **Path:** `games/space-shoot-math/` · **Version:** `1.1.0` · **Save Key:** `gamespark_space_shoot_math_save_v1` *(legacy fallback: `spaceshootmath_best_v1`)* · **Android APK:** `SpaceShootMath-v1.0.0.apk` (`com.spaceshootmath.game`, `2.67 MB`) · **SW Cache:** `gamespark-pwa-space-shoot-math-v2`
- **Core Gameplay Loop:** High-velocity orbital mental-arithmetic arcade shooter defending a sunlit Earth horizon. Descending rocky and golden-veined meteors carry guaranteed whole-number math equations with **zero duplicate active answers** on screen. Typing the exact answer automatically locks on (`LOCK_FLIGHT_MS = 115ms`), pivots the metallic starship, and blasts the meteor with plasma lasers—building combo multipliers up to **`×8`** and triggering **Shield Repair** or **Cryo-Slow** waves from golden meteors.
- **Physics, Rules & Scoring:**
  - Pure deterministic Mulberry32 kernel (`js/rules.js`, `js/math-gen.js`). Atmosphere impact line at `ATMOSPHERE_Y = 0.835`, danger warning pulse at `DANGER_Y = 0.62`, starts with `4 Shields`.
  - **3 Difficulties:** `Cadet` (`maxActive: 3`, `0.85×` score, `7.8s` combo window), `Pilot` (`maxActive: 4`, `1.0×` score, `6.5s` combo), `Ace` (`maxActive: 5`, `1.35×` score, `5.4s` combo).
  - **4 Operation Filters:** `Mix (+ − × ÷)`, `Add & Sub (+ −)`, `Multiply (×)`, `Divide (÷)`.
  - Golden plasma meteors grant `2×` score plus either `+1` Shield Repair or temporary Cryo-Slow.
- **Win / Loss & Progression:**
  - **Campaign Mode:** 5 Waves with kill targets `[8, 10, 12, 14, 16]` (`60` meteors total) → Victory!
  - **Endless Mode:** Unbounded waves (`16 + (wave - 5) * 2` kills/wave) for leaderboard chasing.
  - Persists `bestScore`, `wave`/`startWave` resume (`Continue Wave N`), saved difficulty/mode/op preferences, and legacy `spaceshootmath_best_v1`. Depleting all `4 Shields` triggers Game Over.
- **Desktop Controls:** `0–9` Type Answer (auto-fires immediately on exact match) · `Backspace` / `Delete` Edit or Clear input · `Enter` Manual submit / Launch mission · `Esc` Pause · `M` Mute.
- **Mobile Touch Controls & HUD:** Adaptive thumb-friendly numeric keypad — **4×3 grid (`52px` keys)** in portrait and **compact 6×2 grid (`48px` keys)** in landscape — docked cleanly beneath the Earth horizon so incoming math meteors remain unobstructed on `390×844`, `844×390`, and `412×915`. Top HUD (`44px` icons): `← Hub` (standalone), Keypad Toggle, Mute, Restart, Pause, Wave/Score/Shields readout.

---

## 9. Genre 7 — Driving, Racing & 3D WebGL Combat (10 Games)

### 9.1 Dhaka 999: N3 Ambulance Rush (`dhaka-999`)
- **Path:** `games/dhaka-999/` · **Version:** `1.1.0` · **Languages:** English (`EN`) & Bengali (`বাংলা`) live toggle · **Save Key:** `dhaka999_n3_save_v1` · **Android APK:** `Dhaka999-AmbulanceRush.apk` (`com.carambu.dhaka999`, `0.17 MB`) · **SW Cache:** `gamespark-pwa-dhaka-999-v2`
- **Core Gameplay Loop:** Cel-shaded top-down emergency driving rush along Bangladesh's **Dhaka–Mymensingh Highway (N3)** from Banani across Tongi Bridge to Joydebpur. Navigate authentic **Bangladesh Left-Hand Traffic (LHT)**—weaving past CNG auto-rickshaws, buses, trucks, rickshaws, and pickups—while firing your **999 Siren Boost** to dynamically part surrounding traffic lanes and reach each zone's hospital bay before the patient timer or stability expires.
- **Physics, Rules & Scoring:**
  - `FIXED_DT = 1/60`, `12.5 world units = 1 meter`. 4-lane road (`width = 360`, `laneWidth = 90`, `laneCenters = [-135, -45, 45, 135]`): Lanes 0 & 1 travel northbound (`+1`), Lanes 2 & 3 carry oncoming southbound traffic (`-1`).
  - Ambulance spec: `maxSpeed: 640`, `boostMaxSpeed: 840`, `accel: 460`, `boostAccel: 760`, `brake: 680`, `steerSpeed: 310`, `sirenRadius: 195` (`boostSirenRadius: 315`), `maxStability: 100`, `maxBoost: 100`.
  - Features dynamic weather/rain puddles, flyover shadows, bazaar density, river bridges, pickups, Auto-Gas toggle (`AUTO GAS`), and Siren toggle (`999 SIREN`). Near-misses, pickups (`+100`/`+120`), speed distance, and timely hospital bay deliveries award score and 1–3 Zone Stars.
- **Win / Loss & Progression:** **7 Authentic N3 Campaign Zones** (`1. Banani`, `2. Airport`, `3. Uttara`, `4. Tongi`, `5. Board Bazar`, `6. Gazipur Chowrasta`, `7. Joydebpur`) plus **Endless N3 Rush**. Tracks per-zone `bestScores{}`, `stars{}`, `endlessBest`, `currentStageId`, and language preference. Running out of time or losing all ambulance stability fails the dispatch.
- **Desktop Controls:** `← →` / `A D` Steer Across Lanes · `↑ ↓` / `W S` Accelerate / Brake · `Space` Trigger 999 Siren Boost · `H` Horn / Siren Toggle · `P` / `Esc` Pause · `M` Mute.
- **Mobile Touch Controls & HUD:** Dual input support — direct **horizontal canvas swipe/drag-to-steer** PLUS explicit bilingual **EN / বাংলা** thumb-zone buttons with haptics and `lostpointercapture`/`visibilitychange` `clearAll()`: Left (`◀ LEFT / বামে`, `▶ RIGHT / ডানে`, `999 SIREN` toggle, `AUTO GAS` toggle) and Right (`BRAKE / ব্রেক`, `GAS / গ্যাস`, `⚡ 999 / ৯৯৯` Siren Boost). Top HUD (`≥44px`): `← Hub` / `হাব` (standalone), Sound (`🔊`), Language (`বাং` / `EN`), Restart, Pause (`❚❚`).

---

### 9.2 Night Highway Racing: Neon Apex (`night-highway-racing`)
- **Path:** `games/night-highway-racing/` · **Version:** `2.0.0` · **Orientation:** Landscape · **Save Key:** `gamespark_night_highway_racing_save_v1` · **SW Cache:** `gamespark-pwa-night-highway-racing-v3`
- **Core Gameplay Loop & Modes:** True world-space 3D WebGL midnight highway racing along a chunk-streamed curving 3D Spline Highway (`SplineRoad` + `WorldChunkStreamer`) with zero UV-scroll faking. Launch from standstill with manual throttle, brake/reverse, or 1-tap `AUTO-GAS`, weave cleanly through night traffic to stack `NEAR MISS` combo multipliers, engage Nitro boost up to **292 km/h**, and outrun 3 rival GT racers across **3 Campaign Circuits** plus **Endless Mode (`Neon Apex Endless`)**, with an interactive `COMPARE BEFORE / AFTER` visual-realism preview toggle on the title screen.
- **Fleet / Circuits / Zones:**
  - **Circuits (3 + Endless):** `1. Midnight Expressway` (`3,600 m` / `3.60 km`), `2. Neon Bay Bridge` (`4,800 m` with animated bay water below), `3. Apex Tunnel` (`6,000 m`), and `∞ Neon Apex Endless`.
  - **Custom Garage:** **3 Body Kits** (`Apex GT`, `Cyber GT-R`, `Phantom V12`), **4 Neon Underglow Colors** (`Cyan`, `Magenta`, `Emerald`, `Amber`), and **3 License Plates** (`MEGH 07`, `TEZ 24`, `RAAT 11`).
- **10-Point Realism & VFX Architecture:** Built on `js/three-cinema.js` + `js/three-realism.js` (`createCinemaRenderer`, `PerlinNoise2D`, `SplineRoad`, `PoissonDisk2D`, `createProceduralPBR`, `createPlanarReflector`, `createWaterShaderMaterial`, `createAtmosphericSkyDome`, `createVolumetricCloudLayer`, `createSelectiveBloomPass`, `RallySuspension4W`, `createVolumetricBeam`, `createRainSystem`, `createScreenFxOverlay`). Exposes **8/8 live toggleable `FX Layers`** via `createFxToggleHud`:
  1. `hdri` — `1. HDRI Sky & Clouds`
  2. `normal` — `2. Wet Asphalt PBR & Normal`
  3. `planar` — `3. Planar Reflections & Water`
  4. `contact` — `4. 4-Tire Contact Shadows`
  5. `bodykit` — `5. Custom Body Kit`
  6. `underglow` — `6. Neon Underglow & Bloom`
  7. `suspension` — `7. 4-Wheel Suspension`
  8. `motionblur` — `8. Volumetric & 292 Motion Blur`
- **Mehedi Hasan Shihab / MHS Branding:** Persistent clickable `.dev-watermark` HUD pill and ready-modal `.dev-credit` (`Developed by Mehedi Hasan Shihab`, linking to `https://sshihabb007.github.io/`), plus default Bengali-inspired custom plate **`MEGH 07`** rendered on both the 3D rear license plate and the bottom-right speedometer cluster (`#hud-plate-tag`).
- **Persistence (`saveKey`):** `gamespark_night_highway_racing_save_v1` persists `bestScore`, `stage`, `cleared`, `clearedCount`, `circuitsCleared[]`, `plays`, `bestSpeedKmh`, `bestDistanceM`, `bestCombo`, `totalNearMisses`, `selectedKit`, `selectedNeon`, `selectedPlate`, `selectedCircuit`, `muted`, and `lastPlayed`.
- **Desktop & Pro-Mobile Circle D-Pad v2 / MOBA Controls:**
  - **Desktop:** `W` / `↑` Manual Gas · `S` / `↓` Brake & Reverse (front dive) · `A` / `D` or `←` / `→` Steer Lanes & Drifts · `Space` / `Shift` Nitro Boost (`292 km/h`) · `G` Auto-Gas Toggle · `C` Camera (`CAM: CHASE` / `HOOD`) · `P` / `Esc` Pause · `M` Mute · `R` Restart.
  - **Pro-Mobile (`landscape-mode.js`):** Left enlarged **Circle D-Pad v2** analog steering (`◀`, `▶`); Right **MOBA Action Arc** — `primary`: **`▲ GAS`**, `arc-1`: **`■ BRAKE`**, `arc-2`: **`⚡ NITRO`**. Top HUD: `← Hub` (standalone), `CIRCUIT` / `POS` / `DIST` telemetry strip, `SCORE`, `AUTO-GAS`, `CAM: CHASE`, Touch Toggle, Mute, Restart, Pause; Bottom-right SVG Speedometer (`NITRO`, `HULL`, `GOAL`, gear, `KM/H`, plate).
- **QA / `window.__GA__` Hooks:** Exposes `window.__GA__` (`version: 1`, `getState()`, `start()`, `reset()`, `setFxAll()`, `toggleFx()`, `setCameraMode()`, `setPlate()`) and `window.__GA_READY__ = true`.

---

### 9.3 Rainy Forest 4×4: Mud Trail (`rainy-forest-offroad`)
- **Path:** `games/rainy-forest-offroad/` · **Version:** `2.0.0` · **Orientation:** Landscape · **Save Key:** `gamespark_rainy_forest_offroad_save_v1` · **SW Cache:** `gamespark-pwa-rainy-forest-offroad-v3`
- **Core Gameplay Loop & Modes:** True world-space 3D WebGL storm-drenched off-road expedition piloting a rugged 4×4 SUV through chunk-streamed mud ruts, bog pits, timber creek bridges, and reflective mountain puddles. Modulate manual throttle, brake/reverse, or 1-tap `AUTO-GAS`, protect rig `STABILITY`, and engage **4×4 Diff-Lock** to power out of deep `MUD BOG` stretches across **5 Campaign Checkpoints** (`3,750 m`) or **Endless Trail** (`950 m` endless checkpoint intervals).
- **Fleet / Circuits / Zones:**
  - **Vehicle:** Sculpted heavy **4×4 Off-Road SUV** (`FOREST 4X4` rear plate) with independent `RallySuspension4W` articulation, triple volumetric beam rig (twin headlights + amber roof bar), mud traction meter, and Diff-Lock gauge.
  - **5 Checkpoints + Endless:** `CP 1/5 Pine Ridge` (`0–550 m`), `CP 2/5 Mud Basin` (`550–1,200 m`), `CP 3/5 Mist Creek` (`1,200–1,950 m`), `CP 4/5 Timber Gorge` (`1,950–2,800 m`), and `CP 5/5 Summit Camp` (`2,800–3,750 m`), with progressively denser rain (`0.92×` → `1.38×`) and fog (`0.0135` → `0.019`), followed by **Endless Trail**.
- **10-Point Realism & VFX Architecture:** Built on `js/three-cinema.js` + `js/three-realism.js` (`PerlinNoise2D`, `SplineRoad`, `PoissonDisk2D`, `createTerrainLayerTextures`, `createSplatTerrainMaterial`, `buildSplatChunkGeometry`, `createPlanarReflector`, `WaterRippleGrid`, `createWaterShaderMaterial`, `applyWindShader`, `createAtmosphericSkyDome`, `createVolumetricCloudLayer`, `createSelectiveBloomPass`, `RallySuspension4W`, `WorldChunkStreamer`, `createRainSystem`, `createScreenFxOverlay`). Exposes **7/7 live toggleable `FX Layers`** via `createFxToggleHud`:
  1. `geometry` — `1. Detailed Geometry`
  2. `pbr` — `2. Perlin Splat PBR`
  3. `reflections` — `3. Planar & Water`
  4. `windclouds` — `4. Wind & Clouds`
  5. `bloom` — `5. Selective Bloom`
  6. `fog` — `6. Volumetric Fog`
  7. `raingrade` — `7. Color Grade + Rain`
- **Mehedi Hasan Shihab / MHS Branding:** Persistent clickable `.dev-watermark` HUD pill and ready-modal `.dev-credit` (`Developed by Mehedi Hasan Shihab`, linking to `https://sshihabb007.github.io/`), paired with the 3D rear license plate **`FOREST 4X4`**.
- **Persistence (`saveKey`):** `gamespark_rainy_forest_offroad_save_v1` persists `bestScore`, `bestDistance`, `stage`, `cleared`, `clearedCount`, `plays`, and settings across the 4-layer Save Vault.
- **Desktop & Pro-Mobile Circle D-Pad v2 / MOBA Controls:**
  - **Desktop:** `W` / `↑` Manual Gas · `S` / `↓` Brake & Reverse · `A` / `D` or `←` / `→` Steer 4×4 · `Space` 4×4 Diff-Lock Boost · `G` Auto-Gas Toggle · `C` Camera (`CAM: CHASE` / `HOOD`) · `P` Pause · `M` Mute · `R` Restart.
  - **Pro-Mobile (`landscape-mode.js`):** Left enlarged **Circle D-Pad v2** steering (`◀`, `▶`); Right **MOBA Action Arc** — `primary`: **`▲ GAS`**, `arc-1`: **`■ BRAKE`**, `arc-2`: **`4×4 DIFF`**. Top HUD: `← Hub` (standalone), `4×4 TRACTION` & `DIFF-LOCK` meters (`MUD BOG` alert), `CP 1/5` & `STABILITY` bar, `SPEED` / `TRAIL` / `SCORE`, `AUTO-GAS`, `CAM: CHASE`, Touch Toggle, Mute, Restart, Pause.
- **QA / `window.__GA__` Hooks:** Exposes `window.__GA__` (`version: 1`, `getState()`, `start(opts)`, `reset(opts)`, `setFxAll()`, `toggleFx()`, `setCameraMode()`) and `window.__GA_READY__ = true`.

---

### 9.4 Dhaka Rain Rider: Monsoon Street (`dhaka-rain-moto`)
- **Path:** `games/dhaka-rain-moto/` · **Version:** `2.0.0` · **Languages:** English (`EN`) & Bengali (`বাংলা`) live toggle · **Orientation:** Landscape · **Save Key:** `gamespark_dhaka_rain_moto_save_v1` · **SW Cache:** `gamespark-pwa-dhaka-rain-moto-v3`
- **Core Gameplay Loop & Modes:** True world-space 3D WebGL monsoon-night motorcycle ride across curving rain-slicked Dhaka avenues (`SplineRoad` + `448 m` `WorldChunkStreamer` chunks). Launch from standstill with manual throttle, walk-back reverse (`-12 km/h`), or 1-tap `AUTO-GAS`, weave past rickshaws, CNGs, and oncoming twin-beam buses, scoop up glowing fuel cans (**"তেল / FUEL"**) to sustain fuel and bike integrity, chain close-pass combos, and ignite Monsoon Boost (`112–128 km/h`) across **5 Dhaka Corridors** plus **Endless Monsoon**.
- **Fleet / Circuits / Zones:**
  - **Bike & Rider:** Sculpted Dhaka commuter motorcycle (`DHAKA LA-15` rear plate) featuring **live 3D 2-Bone Rider Inverse Kinematics** (hands locked to steering handlebars, boots planted on footpegs) and a crimson-gold Bengali **Verlet wind scarf** (`createWindScarf`).
  - **5 Dhaka Night Corridors + Endless:** `1. Farmgate · ফার্মগেট` (`1,400 m`), `2. Gulistan · গুলিস্তান` (`1,700 m`), `3. Dhanmondi · ধানমন্ডি` (`2,000 m`), `4. Mirpur 10 · মিরপুর ১০` (`2,300 m`), and `5. Old Dhaka · পুরান ঢাকা` (`2,600 m`), plus **Endless Ride**, lined with 8 authentic Bangla glowing shop signs (`মায়ের দোয়া`, `ঢাকা বিরিয়ানি`, `চা ঘর`, `ফার্মেসি`, `মোটর পার্টস`, `নুরুল স্টোর`, `বিসমিল্লাহ অটো`, `পুরান ঢাকা বেকারি`).
- **10-Point Realism & VFX Architecture:** Built on `js/three-cinema.js` + `js/three-realism.js` (`SplineRoad`, `PoissonDisk2D`, `createProceduralPBR`, `createPlanarReflector`, `WaterRippleGrid`, `createWaterShaderMaterial`, `applyWindShader`, `createAtmosphericSkyDome`, `createVolumetricCloudLayer`, `createSelectiveBloomPass`, `RallySuspension4W`, `WorldChunkStreamer`, `createRainSystem`, `createScreenFxOverlay`, `createVolumetricBeam`). Exposes **8/8 live bilingual EN/বাংলা `FX Layers`** via `createFxToggleHud` plus a live `♻ Props · DC` instancing/draw-call HUD pill:
  1. `instancing` — `1. Dhaka Instancing & Trees` / `১. ঢাকা ইনস্ট্যান্সিং ও গাছ`
  2. `pbr` — `2. Wet Brick & Asphalt PBR` / `২. ভেজা ইট ও রাস্তা PBR`
  3. `reflections` — `3. Planar & Water Puddles` / `৩. প্ল্যানার ও জলের প্রতিফলন`
  4. `ikscarf` — `4. Rider IK & Wind Scarf` / `৪. রাইডার IK ও স্কার্ফ`
  5. `bloom` — `5. Bangla Sign & Light Bloom` / `৫. বাংলা সাইন ও লাইট ব্লুম`
  6. `volumetric` — `6. Volumetric Fog & Shafts` / `৬. ভলিউমেট্রিক কুয়াশা ও আলো`
  7. `clouds` — `7. Monsoon Sky & Clouds` / `৭. বর্ষার আকাশ ও মেঘ`
  8. `raingrade` — `8. Rain & Cinema Grade` / `৮. বৃষ্টি ও সিনেমা গ্রেড`
- **Mehedi Hasan Shihab / MHS Branding:** Persistent clickable `.dev-watermark` HUD pill (`Mehedi Hasan Shihab`, linking to `https://sshihabb007.github.io/`), paired with authentic Dhaka plate **`DHAKA LA-15`** and Bengali street-culture signage.
- **Persistence (`saveKey`):** `gamespark_dhaka_rain_moto_save_v1` persists `bestScore`, `bestDist`, `cleared` / cleared corridors (`0/5`), `plays`, language preference (`EN`/`বাংলা`), and camera/audio settings across the 4-layer Save Vault.
- **Desktop & Pro-Mobile Circle D-Pad v2 / MOBA Controls:**
  - **Desktop:** `W` / `↑` Manual Gas · `S` / `↓` Brake & Reverse · `A` / `D` or `←` / `→` Steer & Lean · `Space` / `Shift` Monsoon Boost (`128 km/h`) · `G` Auto-Gas Toggle · `C` Camera (`CAM: CHASE` / `RIDER`) · `L` Switch `EN` / `বাংলা` · `P` Pause · `M` Mute · `R` Restart.
  - **Pro-Mobile (`landscape-mode.js`):** Left **4-Way Circle D-Pad v2** (`▲`, `◀`, `▶`, `▼`); Right **MOBA Action Arc** — `primary`: **`▲ GAS`**, `arc-1`: **`■ BRAKE`**, `arc-2`: **`⚡ BOOST`** (dynamically localized on language toggle). Top HUD: `← Hub` (standalone), `তেল / FUEL` & `BIKE` integrity gauges, Corridor progress pill, live InstancedMesh/Draw-Call counter, Speed/Score, `AUTO-GAS`, `CAM: CHASE`, `বাং`/`EN`, Mute, Restart, Pause.
- **QA / `window.__GA__` Hooks:** Exposes `window.__GA__` (`version: 1`, `getState()`, `start(opts)`, `reset(opts)`, `setFxAll()`, `toggleFx()`, `setCameraMode()`) and `window.__GA_READY__ = true`.

---

### 9.5 Fury Gauntlet: Wasteland Combat (`fury-gauntlet`)
- **Path:** `games/fury-gauntlet/` · **Version:** `1.0.0` · **Orientation:** Landscape · **Save Key:** `gamespark_fury_gauntlet_save_v1` · **SW Cache:** `gamespark-pwa-fury-gauntlet-v1`
- **Core Gameplay Loop & Modes:** High-octane 3D WebGL industrial canyon combat racing across a **1,559 m closed-loop wasteland gauntlet**. Battle 7 rival war-rigs simultaneously using twin roof-mounted gatling guns with heat management & soft lock-on (`E`), 3 rechargeable explosive rockets refilled by KOs (`Q`), Nitro bursts up to **195 km/h**, and on-the-fly **Field Repair (`T`)** (`+40%` hull, clears `FLAT TIRE` & engine fire). Detonate 28 explosive fuel barrels, dodge lethal Saw-Gear Crushers, Foundry Spike Drums, and falling canyon boulders, and watch 6-DOF detachable armor/wheels scatter on impact across **3 Run Modes**: `1 Lap · 1,559 m` (`gauntlet`), `3 Laps · Circuit` (`circuit`), and `∞ Endless Survival` (`endless`).
- **Fleet / Circuits / Zones:**
  - **8 Sculpted Armed War-Rigs:** `Red Viper` (`192 km/h` crimson tube-buggy), `Kostolom` (`184 km/h` yellow V8 brawler), `Blue Thunder` (`188 km/h` cyan turbo-radar pickup), `Bastion` (`179 km/h` olive armored skull-turret tank-buggy), `Pilorez` (`196 km/h` magenta sawblade interceptor), `Toxic Crusher` (`183 km/h` lifted purple/lime monster truck), `Scorch` (`194 km/h` burnt-orange V8 plow interceptor), and `Reaper` (`186 km/h` gunmetal heavy rocket-pod war-rig).
  - **5 Continuous Canyon Zones (`1,559 m` loop):** `1. Jaw Gate · Rotor Ridge` (`0–240 m`), `2. Rivet Bridge` (`240–530 m`, steel deck & waterfall gorge), `3. Foundry 09` (`530–880 m`, molten slag tunnel), `4. Chain Gorge` (`880–1,220 m`), and `5. Rockfall Pass` (`1,220–1,559 m`).
- **10-Point Realism & VFX Architecture:** Built on `js/three-cinema.js` + `js/three-realism.js` + custom `js/vfx.js` & zone-blended HDR post-grade (smooth desert/bridge/foundry/rockfall fog, recess AO `uRecessAo`, planar bridge water/puddles via `createPlanarReflector` + `createWaterShaderMaterial`, volumetric beams & clouds, 6-DOF rigid-body destruction debris, and per-wheel dust/skids). Exposes **8/8 live toggleable `FX Layers`** via `createFxToggleHud` (with compatibility aliases `road→pbr`, `foundry→volumetric`, `debris→dust`):
  1. `sky` — `1. HDRI Sky & Clouds`
  2. `pbr` — `2. PBR Terrain & Road`
  3. `shadows` — `3. Soft Shadows & AO`
  4. `water` — `4. Planar Water & Puddles`
  5. `volumetric` — `5. Volumetric Beams & Foundry`
  6. `dust` — `6. Per-Wheel Dust & Skids`
  7. `bloom` — `7. Selective Bloom`
  8. `motion` — `8. Motion Blur & Filmic Grade`
- **Mehedi Hasan Shihab / MHS Branding:** Persistent clickable `.dev-watermark` HUD pill and hangar-modal `.dev-credit` (`Developed by Mehedi Hasan Shihab`, linking to `https://sshihabb007.github.io/`).
- **Persistence (`saveKey`):** `gamespark_fury_gauntlet_save_v1` persists `bestScore`, `bestTimeMs`, `totalKos`, `bestKos`, `wins`, `plays`, `cleared`, `clearedModes[]`, `rigId`, `mode`, `autoGas`, `camMode`, `muted`, and `lastPlayed`.
- **Desktop & Pro-Mobile Circle D-Pad v2 / MOBA Controls:**
  - **Desktop:** `W` / `↑` Manual Gas · `S` / `↓` Brake & Reverse · `A` / `D` or `←` / `→` Steer · `E` / `Left-Click` Twin Roof Gatling Guns · `Q` / `Right-Click` Explosive Rockets · `Shift` / `Space` Nitro (`195 km/h`) · `T` Field Repair · `G` Auto-Gas · `C` Camera (`CAM: CHASE` / `BUMPER`) · `P` / `Esc` Pause · `M` Mute · `R` Restart.
  - **Pro-Mobile (`landscape-mode.js`):** Left enlarged **Circle D-Pad v2** steering (`◀`, `▶`); Utility row (`data-gp-moba-util="true"`): **`🔧 REPAIR`**; Right **MOBA Combat Arc** — `primary`: **`🔫 FIRE`**, `arc-1`: **`■ BRAKE`**, `arc-2`: **`⚡ NITRO`**, `arc-3`: **`🚀 ROCKET`**. Top HUD: `← Hub` (standalone), `POSITION` / `TIMER` / `TO FINISH`, `HULL` / `KO`, `REPAIR [T]` & `FLAT TIRE` alert, hazard warning banner, live soft-lock crosshair, track minimap, `TWIN GUNS` heat & 3 `ROCKETS` pips, `KM/H` + `NITRO`, `AUTO-GAS`, `CAM: CHASE`, Touch Toggle, Mute, Restart, Pause.
- **QA / `window.__GA__` Hooks:** Exposes both `window.__FURY_GAUNTLET__` and `window.__GA__` (`selectRig(id)`, `selectMode()`, `startRace()` / `start()`, `pauseRace()`, `resumeRace()`, `resetToGarage()` / `reset()`, `setFxAll()`, `toggleFx()`, `setCameraMode()`, `getState()`) plus `window.__GA_READY__ = true`.

---

### 9.6 Alpine Ride: Classic Moto Sim (`alpine-moto-sim`)
- **Path:** `games/alpine-moto-sim/` · **Version:** `1.0.0` · **Orientation:** Landscape · **Save Key:** `gamespark_alpine_moto_save_v1` · **SW Cache:** `gamespark-pwa-alpine-moto-sim-v1`
- **Core Gameplay Loop & Modes:** Golden-hour 3D WebGL alpine motorcycle simulator along a winding mountain pass circuit framed by emerald pine ridges, snow-capped peaks, timber guardrails, alpine lake vistas, and reflective runoff puddles. Master realistic **6-speed shifting** (`Auto Clutch` or `Manual Clutch` with interactive on-screen clutch slider & engine starter ignition), counter-steering lean physics, towering balance wheelies, and live-toggleable rider assists (`ABS`, `TCS`, `WHEELIE` control) across **3 Ride Modes**: `Alpine Cruise`, `Mountain Time Trial`, and `8-Rider Pack Race` (competing against 7 named alpine riders: `STELVIO`, `FURKA`, `TIROL`, `GRIMSEL`, `BERNINA`, `SUSTEN`, `GOTTHARD`).
- **Fleet / Circuits / Zones:**
  - **4 Sculpted Heritage Motorcycles:** `Bonneville 1200` (`Classic Twin` · British Racing Green · `MHS 07`), `Himalaya 450` (`Alpine Scrambler` · `ALP 45`), `Thruxton RS` (`Cafe Racer` · `THR 99`), and `Alpen 900` (`Pass Tourer` · `PAS 09`), all with live 2-bone Rider IK (`createPhotorealRiderRig`) and twin-cylinder procedural audio.
  - **Circuit:** Closed-loop **MHS Alpine Pass** (`ROAD_WIDTH = 11.4 m`) featuring sweeping switchbacks, alpine lake shoreline, timber barriers, stone tunnels/pullouts, and mirrored mountain puddles.
- **10-Point Realism & VFX Architecture (`three-realism-suite.js` v2):** Full **v2 Realism Suite** integration — `buildBiomeHdriEnvironment`, `createShadowSunRig`, `createDirectionalPlanarManager`, `createTireVfxPool`, `createRealismPostPipeline` (**Depth SSAO** `ssaoRadius: 0.85` / `0.34` cockpit, `ssaoStrength: 0.64–0.68`, **FXAA** enabled, ACESFilmic HDR + selective bloom + motion blur), `createBotanicalFoliageFactory`, `createRoadsideUndergrowthAssets`, `createPhotorealRoadPBR`, `createBiomeSplatTerrain`, `createPhysicalAutoMaterial` (clearcoat tank/chrome), `createDetailedWheelAssembly`, `createPhotorealRiderRig`, `createVolumetricHeadlightRig`, and `createGroundedContactAo`. Exposes **8/8 live toggleable `FX Layers`** via `createFxToggleHud`:
  1. `sky` — `1. HDRI Alpine Sky & Clouds`
  2. `pbr` — `2. PBR Asphalt & Chrome`
  3. `shadows` — `3. Soft Shadows & Contact AO` *(also drives Depth SSAO)*
  4. `water` — `4. Planar Lake & Puddles`
  5. `volumetric` — `5. Sun Shafts & Halogen Beam`
  6. `dust` — `6. Tire Smoke, Spray & Skids`
  7. `bloom` — `7. Selective Bloom`
  8. `motion` — `8. Motion Blur & Alpine Grade`
- **Mehedi Hasan Shihab / MHS Branding:** Persistent `.dev-watermark` HUD pill & garage `.dev-credit` (`Mehedi Hasan Shihab` → `https://sshihabb007.github.io/`), overhead **`MHS ALPINE PASS`** wooden pass gantry (`mhs-alpine-pass-gantry`), **`MHS 07`** default Bonneville license plate & instrument readout, **`MHS · ALPINE · EST 07`** fuel-tank emblem, and **`MHS ALPINE`** tachometer dial branding.
- **Persistence (`saveKey`):** `gamespark_alpine_moto_save_v1` persists `bestLapMs`, `bestTimeMs`, `totalKm`, `bestDistanceKm`, `bestStuntScore`, `bestScore`, `bestWheelieSec`, `wins`, `plays`, `cleared`, `clearedModes[]`, `favoriteBike`, `bikeId`, and `bikeCounts{}`.
- **Desktop & Pro-Mobile Circle D-Pad v2 / MOBA Controls:**
  - **Desktop:** `W` / `↑` Throttle Gas · `S` / `↓` Brake · `A` / `D` or `←` / `→` Counter-Steer Lean · `Space` Pop/Hold Wheelie · `Q` / `E` Shift Down / Up · `Shift` Manual Clutch · `X` Auto/Manual Clutch Mode · `1` / `2` / `3` Toggle `ABS` / `TCS` / `WHEELIE` assists · `I` Engine Starter Ignition · `L` High Beam · `H` Horn · `C` Camera (`CAM: CHASE` / `COCKPIT`) · `P` / `Esc` Pause · `M` Mute · `R` Restart.
  - **Pro-Mobile (`landscape-mode.js`):** Left enlarged **Circle D-Pad v2** lean pad (`◀`, `▶`) + interactive vertical **CLUTCH** slider & **`START`** ignition button; Utility row (`data-gp-moba-util="true"`, shown in Manual Clutch mode): **`− GEAR−`**; Right **MOBA Action Arc** — `primary`: **`▲ GAS`**, `arc-1`: **`■ BRAKE`**, `arc-2`: **`⤴ WHEELIE`**, `arc-3`: **`+ SHIFT+`**. Top HUD: `← Hub` (standalone), `LAP`/`TIME`/`DIST`/`STUNT`, `CAM: CHASE`, `AUTO CLUTCH`, live assist strip (`ABS: ON`, `TCS: ON`, `WHEELIE: ON`, `BEAM`), minimap (`8 riders`), SVG RPM/Speedometer (`MHS 07`, `0° LEAN`), Touch Toggle, Mute, Restart, Pause.
- **QA / `window.__GA__` & `window.__GAME__` Hooks:** Exposes `window.__ALPINE_MOTO__`, `window.__GAME__`, and `window.__GA__` (`version: 1`, `getState()`, `getRealismAudit()`, `selectBike()`, `selectMode()`, `selectGearbox()`, `startRide()` / `start()`, `setCamera()` / `setCameraMode()`, `toggleAssist()`, `toggleStarter()`, `setFxLayer()`, `setFxAll()`, `pauseRide()`, `resumeRide()`, `resetToGarage()`) plus `window.__GA_READY__ = true`.

---

### 9.7 Micro Turbo: Toy House Grand Prix (`micro-turbo-gp`)
- **Path:** `games/micro-turbo-gp/` · **Version:** `1.0.0` · **Orientation:** Landscape · **Save Key:** `gamespark_micro_turbo_save_v1` · **SW Cache:** `gamespark-pwa-micro-turbo-gp-v1`
- **Core Gameplay Loop & Modes:** Vibrant 1:43 scale 3D WebGL toy-house stunt racing across giant everyday household environments. Launch off kitchen, garden, and playroom stunt ramps to pull mid-air **Stunt Flips (`F`/`E`)** for Overdrive boost charges and landing bonuses, drift tight tabletop corners, collect floating stars, and trigger a **Bubble Shield pulse (`Q`)** to deflect giant interactive household hazards — sweeping tabby kitten paws and crossing wooden toy trains — across **Sprint Race**, **★ Stunt Run**, and the **🏆 3-Track Grand Prix Cup**.
- **Fleet / Circuits / Zones:**
  - **4 Sculpted Animal Racers (`MHS 01`–`MHS 04`):** `Pip` (`Mouse · Red Roadster` · `MHS 01`), `Clover` (`Bunny · Buggy` · `MHS 02`), `Mochi` (`Hamster · Jeep` · `MHS 03`), and `Bramble` (`Bear · Muscle Kart` · `MHS 04`), featuring wind-scarf physics (`createWindScarf`), 4-wheel toy suspension (`RallySuspension4W`), and sculpted animal pilots.
  - **3 Giant Household Tracks + Grand Prix Cup:** `1. Kitchen · Breakfast Bash` (`toy-morning` sunlit countertop with giant pancake stacks, cereal boxes, honey jars & kitten paw swipes), `2. Garden · Petal Park` (`toy-garden` backyard flowerbeds, botanical foliage & stepping-stone puddles), and `3. Playroom · Midnight Express` (`toy-midnight` fairy-lit bedroom, giant teddy bears & wooden toy train crossings), plus `🏆 Grand Prix (All 3)`.
- **10-Point Realism & VFX Architecture (`three-realism-suite.js` v2):** Full **v2 Realism Suite** pipeline — `buildBiomeHdriEnvironment`, `createShadowSunRig`, `createDirectionalPlanarManager` (glossy countertop/floor & garden puddle planar reflections), `createTireVfxPool`, `createRealismPostPipeline` (**Depth SSAO** `0.64–0.68`, **FXAA** enabled, ACESFilmic HDR, bloom, speed blur), `createBotanicalFoliageFactory`, `createRoadsideUndergrowthAssets`, `createBiomeSplatTerrain`, `createPhysicalAutoMaterial` (glossy clearcoat toy enamel & porcelain), `createDetailedWheelAssembly`, `createVolumetricHeadlightRig`, `createVolumetricBeam` (window sunbeams, lamp cones, moonlight shafts), and `createGroundedContactAo`. Exposes **8/8 live toggleable `FX Layers`** via `createFxToggleHud`:
  1. `pbr` — `PBR Normal & Roughness`
  2. `sky` — `HDRI Sky & IBL`
  3. `shadows` — `Soft Shadows & Contact AO` *(also drives Depth SSAO)*
  4. `water` — `Planar Reflections`
  5. `dust` — `Tire Plumes & Skids`
  6. `volumetric` — `Volumetric Shafts & Lamps`
  7. `bloom` — `HDR Bloom Glow`
  8. `motion` — `Motion Blur & ACES Grade`
- **Mehedi Hasan Shihab / MHS Branding:** Persistent `.dev-watermark` HUD pill & Toy Box `.dev-credit` (`Mehedi Hasan Shihab` → `https://sshihabb007.github.io/`), diegetic **`MHS 01`–`MHS 04`** kart plates, and custom giant household brand props throughout all 3 rooms: **`MHS TOYS · GRAND PRIX`** start gantry, **`+ MHS PIT CREW +`** repair arch, **`SHIHAB HONEY · MHS GOLDEN NECTAR`** jar, **`MHS CEREAL · ★ BY SHIHAB ★`** cereal box, **`MHS FOODS`** tin, **`MHS TOYS`** wooden plaque, and **`MHS GARDEN SEEDS · SHIHAB PETAL PARK`** seed packets.
- **Persistence (`saveKey`):** `gamespark_micro_turbo_save_v1` persists `bestScore`, `bestScoresByTrack{}`, `bestTimesByTrack{}`, `bestStuntCombo`, `bestStuntChain`, `totalStars`, `bestStars`, `cupsWon`, `wins`, `plays`, `cleared`, `clearedTracks[]`, `racerPlayCounts{}`, `favoriteRacer`, `racerId`, `trackId`, `mode`, `camMode`, `muted`, and `lastPlayed`.
- **Desktop & Pro-Mobile Circle D-Pad v2 / MOBA Controls:**
  - **Desktop:** `W` / `S` / `A` / `D` (or Arrow keys) Drive, Steer & Drift · `Space` / `Shift` Overdrive Turbo Boost · `F` / `E` Mid-Air Stunt Flip · `Q` Bubble Shield Pulse · `C` Cycle 4 Cameras (`CAM: CHASE` / `LOW RC` / `HOOD` / `CINEMA`) · `P` / `Esc` Pause · `M` Mute · `R` Restart.
  - **Pro-Mobile (`landscape-mode.js`):** Left enlarged **Circle D-Pad v2** steering (`◀`, `▶`); Right **MOBA Stunt Arc** — `primary`: **`⚡ OVERDRIVE`**, `arc-1`: **`↺ DRIFT`**, `arc-2`: **`★ STUNT`**, `arc-3`: **`◉ SHIELD`**. Top HUD: `← Hub` (standalone), `POS`/`★ STARS`/`PTS`, live objective & track progress bar, `⚠ PAW SWIPE` / train hazard alert banner, `OVERDRIVE` & `BUBBLE SHIELD READY [Q]` gauges, stunt launch card, speedometer (`KM/H`), `TIME`, `CAM`, Touch Toggle, Mute, Restart, Pause.
- **QA / `window.__GAME__` Hooks:** Exposes `window.__MICRO_TURBO__` and `window.__GAME__` (`getState()`, `getRealismAudit()`, `selectRacer()`, `selectTrack()`, `selectMode()`, `startRace()`, `setFxLayer()`, `setFxAll()`).

---

### 9.8 Horizon Autumn: Open Road GT (`horizon-autumn-gt`)
- **Path:** `games/horizon-autumn-gt/` · **Version:** `1.0.0` · **Orientation:** Landscape · **Save Key:** `gamespark_horizon_autumn_save_v1` · **SW Cache:** `gamespark-pwa-horizon-autumn-gt-v1`
- **Core Gameplay Loop & Modes:** Cinematic 3D WebGL open-road British autumn festival driving across four seamless golden countryside zones. Initiate high-angle handbrake drifts (`Space`), thread near misses, trigger 3 countryside **Speed Traps** (`AUTUMN WOODS TRAP` `195 km/h`, `VILLAGE LANE TRAP` `175 km/h`, `HIGHLAND RIDGE TRAP` `210 km/h`), and splash through the shallow stone-bridge **River Ford** (triggering dynamic water plumes and canvas/CSS camera **lens droplets**) to bank stacked **Horizon Skill Chain** multipliers across **3 Festival Events**: `Autumn Free-Roam`, `Drift Challenge`, and `Horizon Street Race` (6-car festival grid).
- **Fleet / Circuits / Zones:**
  - **5 Sculpted GT & Rally Machines:** `RS6 Avant` (`4.0L Twin-Turbo V8 · AWD Sport Wagon`), `Apex GT-R` (`GT-R Coupe`), `V10 Huracan` (`Super V10`), `Rally Evo IX` (`Rally Spec`), and `Highland 4x4` (`Defender Off-Road GT`), with independent `RallySuspension4W` physics and **3 Custom License Plates** (`SHIHAB 07`, `MHS 007`, `HORIZON`).
  - **4 Interconnected British Autumn Zones:** `AUTUMN WOODS`, `STONE VILLAGE`, `LAKE JETTY` (Misty Lake Jetty), and `RIVER FORD` (Stone-Bridge River Ford).
- **10-Point Realism & VFX Architecture (`three-realism-suite.js` v2):** Full **v2 Realism Suite** pipeline — `buildBiomeHdriEnvironment`, `createShadowSunRig`, `createDirectionalPlanarManager` (river & misty lake planar reflections), `createTireVfxPool` (drift smoke, ford water spray & skid marks), `createRealismPostPipeline` (**Depth SSAO** `ssaoStrength: 0.68`, `ssaoRadius: 0.90`, **FXAA** enabled, ACESFilmic HDR, selective bloom, speed blur), `createBotanicalFoliageFactory` (golden autumn birch & oak canopy), `createRoadsideUndergrowthAssets`, `createPhotorealRoadPBR`, `createBiomeSplatTerrain`, `createPhysicalAutoMaterial` (clearcoat automotive paint), `createDetailedWheelAssembly`, `createVolumetricHeadlightRig`, `createVolumetricBeam`, and `createGroundedContactAo`, plus live canvas `#lens-droplets` river-splash overlay. Exposes **8/8 live toggleable `FX Layers`** via `createFxToggleHud`:
  1. `pbr` — `PBR Normals & Roughness`
  2. `sky` — `HDRI Autumn Sky & IBL`
  3. `shadows` — `Soft Shadows & Contact AO` *(also drives Depth SSAO)*
  4. `water` — `Planar Water Reflections`
  5. `dust` — `Tire Smoke & Ford Spray`
  6. `volumetric` — `Volumetric Beams & Sun`
  7. `bloom` — `Selective Emissive Bloom`
  8. `motion` — `Motion Blur & ACES Grade`
- **Mehedi Hasan Shihab / MHS Branding:** Persistent `.dev-watermark` HUD pill & Festival Garage `.dev-credit` (`Mehedi Hasan Shihab` → `https://sshihabb007.github.io/`), overhead **`MHS HORIZON FESTIVAL · AUTUMN OPEN ROAD GT · LAKE DISTRICT`** start gantry (`mhs-horizon-festival-gantry`), and default custom plates **`SHIHAB 07`** and **`MHS 007`** displayed on both the 3D GT rear bumper and tachometer cluster (`#hud-plate-tag`).
- **Persistence (`saveKey`):** `gamespark_horizon_autumn_save_v1` persists `bestSkillChain`, `bestDriftScore`, `topSpeedKmh`, `bestScore`, `bestRaceTimeMs`, `bestTimeMs`, `totalKm`, `bestDistanceKm`, `totalWaterSplashes`, `raceWins`, `wins`, `plays`, `cleared`, `clearedModes[]`, `favoriteCar`, `carId`, `carCounts{}`, `favoritePlate`, and `plate`.
- **Desktop & Pro-Mobile Circle D-Pad v2 / MOBA Controls:**
  - **Desktop:** `W` / `↑` Gas · `S` / `↓` Brake & Reverse · `A` / `D` or `←` / `→` Steer & Counter-Steer · `Space` Handbrake Drift · `Shift` Turbo Boost · `C` Camera (`Chase` · `Hood` · `Orbit`) · `L` Headlights · `H` Car Horn · `P` / `Esc` Pause · `M` Mute · `R` Restart.
  - **Pro-Mobile (`landscape-mode.js`):** Left enlarged **Circle D-Pad v2** steering (`◀`, `▶`); Right **MOBA Action Arc** — `primary`: **`▲ GAS`**, `arc-1`: **`■ BRAKE`**, `arc-2`: **`⚡ DRIFT`** (handbrake), `arc-3`: **`🔥 BOOST`**. Top HUD: `← Hub` (standalone), Event badge / Timer / `POS`, GPS compass minimap with live zone name & `km`, Horizon Skill Chain banner (`×1.0`+), SVG twin-arc Tachometer/Boost cluster (`SHIHAB 07`, `PTS`), `CAM: CHASE`, Horn, Headlights, Touch Toggle, Mute, Restart, Pause.
- **QA / `window.__GAME__` Hooks:** Exposes `window.__HORIZON_AUTUMN__` and `window.__GAME__` (`getState()`, `getRealismAudit()`, `selectCar()`, `selectPlate()`, `startDrive()`, `setCamera()`, `setFxLayer()`, `setFxAll()`, `pause()`, `resume()`).

---

### 9.9 Road Rash: Asphalt Outlaws (`road-rash-outlaws`)
- **Path:** `games/road-rash-outlaws/` · **Version:** `1.0.0` · **Orientation:** Landscape · **Save Key:** `gamespark_road_rash_save_v1` · **SW Cache:** `gamespark-pwa-road-rash-outlaws-v1`
- **Core Gameplay Loop & Modes:** High-velocity 3D WebGL street motorcycle combat racer inspired by classic California highway brawlers. Ride as **Shihab** in **12-rider outlaw races** (against 11 named rivals: `Sam`, `Pearl`, `Chino`, `Cydney`, `Roz`, `Mike`, `Bose`, `Slater`, `Felix`, `Buffy`, `Jim`) at up to **160 MPH** while weaving past oncoming cars and outrunning **Officer O'Leary** (avoiding a `BUSTED!` arrest, or wrecking his patrol interceptor for `+$250`). Trade punches, side-kicks, heavy **chains (`31 dmg`)**, and **crowbars (`38 dmg`)** with mid-brawl **weapon steals**, tumble & jog back to your bike on wrecks, and spend earned race purses in the **MHS Outlaw Bike Shop** to repair bike integrity or purchase faster iron.
- **Fleet / Circuits / Zones:**
  - **4 Unlockable Outlaw Motorcycles:** `Shuriken 400` (`Rat Bike · FREE`), `Diablo 750` (`Streetfighter · $1,200`), `Kamikaze 1000` (`Superbike · $2,800`), and `Viper GT Nitro` (`1200cc Twin-Nitro Hyperbike · MHS Factory · $5,000` with `MHS 01` plate & fairing decal).
  - **5 California Highway Tracks:** `1. The City` (`San Francisco Hills · 5.3 mi · $600 1st`), `2. The Peninsula` (`Suburban Hills & Sweepers · 5.5 mi · $900 1st`), `3. Pacific Hwy` (`Coastal Cliffs & Ocean Cove · 5.8 mi · $1,300 1st`), `4. Napa Valley` (`Golden Vineyard Switchbacks · 5.6 mi · $1,700 1st`), and `5. Sierra Nevada` (`Twilight Pine Mountain Pass · 6.2 mi · $2,400 1st`).
- **10-Point Realism & VFX Architecture (`three-realism-suite.js` v2):** Full **v2 Realism Suite** pipeline — `buildBiomeHdriEnvironment`, `createShadowSunRig`, `createDirectionalPlanarManager` (sunset wet highway & Pacific Cove reflections), `createTireVfxPool` (tire plumes & metal melee sparks), `createRealismPostPipeline` (**Depth SSAO** `ssaoStrength: 0.68`, `ssaoRadius: 0.88`, **FXAA** enabled, ACESFilmic sunset grading, selective bloom, speed blur), `createBotanicalFoliageFactory`, `createRoadsideUndergrowthAssets`, `createPhotorealRoadPBR`, `createBiomeSplatTerrain`, `createPhysicalAutoMaterial`, `createDetailedWheelAssembly`, `createPhotorealRiderRig`, `createVolumetricHeadlightRig`, and `createGroundedContactAo`. Exposes **8/8 live toggleable `FX Layers`** via `createFxToggleHud`:
  1. `pbr` — `PBR Normals & Roughness`
  2. `sky` — `HDRI Sky & IBL`
  3. `shadows` — `Soft Shadows & Contact AO` *(also drives Depth SSAO)*
  4. `water` — `Planar Reflections`
  5. `dust` — `Tire Plumes & Sparks`
  6. `volumetric` — `Headlights & Sun Shafts`
  7. `motion` — `Speed Blur & Bloom`
  8. `grade` — `ACES Sunset Grade`
- **Mehedi Hasan Shihab / MHS Branding:** Persistent `.dev-watermark` HUD pill & shop `.dev-credit` (`Mehedi Hasan Shihab` → `https://sshihabb007.github.io/`), player rider canonically named **`Shihab`** across the fairing dashboard and finish podium, **`MHS OUTLAW BIKE SHOP`** title header, weathered roadside **`MHS GARAGE · OUTLAW MOTO SHOP · SAN FRANCISCO`** 3D signage, and flagship **`Viper GT Nitro`** wearing the **`MHS`** fairing decal and **`MHS 01`** license plate.
- **Persistence (`saveKey`):** `gamespark_road_rash_save_v1` persists `cash` (starts `$500`), `ownedBikes[]`, `clearedTracks[]`, `bestFinishes{}`, bike integrity/repair status, `totalKos`, and selected track/bike across the 4-layer Save Vault.
- **Desktop & Pro-Mobile Circle D-Pad v2 / MOBA Controls:**
  - **Desktop:** `W` / `↑` Gas · `S` / `↓` Brake · `A` / `D` or `←` / `→` Lean & Weave · `Space` / `J` Punch / Swing Stolen Weapon · `K` / `X` Side-Kick Rival · `Shift` Nitro Boost · `G` Auto-Gas · `C` Camera (`Chase` / `Fairing` / `Helmet`) · `P` / `Esc` Pause · `M` Mute · `R` Restart.
  - **Pro-Mobile (`landscape-mode.js`):** Left enlarged **Circle D-Pad v2** steering + throttle pad (`◀`, `▲ GAS`, `▶`); Right **MOBA Combat Arc** — `primary`: **`👊 STRIKE`** (dynamically reflects active weapon), `arc-1`: **`🥾 KICK`**, `arc-2`: **`🔥 NITRO`**, `arc-3`: **`■ BRAKE`**. Bottom signature **Road Rash Dual-Dial Fairing Dashboard** (`Shihab` Rider/Bike HP + active weapon pill, analog `MPH` & `×1000 RPM`/Gear needles, `POS 1/12`, miles, `NITRO`, nearest Rival delta/HP); Top HUD: `← Hub` (standalone), Track/`CASH`/`SCORE`, `AUTO-GAS`, `CAM: CHASE`, Touch Toggle, Mute, Restart, Pause, plus red/blue police flash overlay.
- **QA / `window.__GAME__` Hooks:** Exposes `window.__ROAD_RASH__` and `window.__GAME__` (`getState()`, `getRealismAudit()`, `selectBike()`, `selectTrack()`, `startRace()`, `setFxLayer()`, `setFxAll()`).

---

### 9.10 Apex GP: Pro Superbike (`apex-gp-superbike`)
- **Path:** `games/apex-gp-superbike/` · **Version:** `1.0.0` · **Orientation:** Landscape · **Save Key:** `gamespark_apex_gp_save_v1` · **SW Cache:** `gamespark-pwa-apex-gp-superbike-v1`
- **Core Gameplay Loop & Modes:** Pro-grade 3D WebGL 1000cc Grand Prix superbike racing simulator on a **16-bike grid** (player **`#07 M. Shihab`** vs. 15 AI factory/satellite prototypes led by `#73 A. Marquez`, `#46`, etc.). Launch off a **5-red-light start gantry**, hit **355 km/h** at **17,500 RPM** by tucking into aerodynamic slipstream drafts (`Space`), carve **60° knee-down apexes** using rear **Trail Braking (`Shift`)**, tune **Traction Control (`TCS`: `OFF`, `1`, `2`, `3`, `4`)** and toggle the **Dynamic Racing Line (`L`)**, and monitor MotoGP-style broadcast telemetry (`TCS`/`AW`/`EB` assist bars, front/rear tire temperature indicators, LED RPM shift strip, live corner radar, and overtake ticker) across **3 Race Formats**: `3 Laps`, `5 Laps`, and `Time Attack`.
- **Fleet / Circuits / Zones:**
  - **6 Factory Prototype Liveries (all ridden by `M. Shihab`):** `MHS Racing` (`#07 M. Shihab · MHS Factory Cyan-Red Prototype`), `Crimson Factory` (`#93 Desmo Red`), `Royal Blue GP` (`#46 Cobalt Volt`), `Emerald Pro` (`#20 Apex Mint`), `Orange Factory` (`#88 RC16 Aero`), and `Carbon Stealth` (`#01 Titanium GP`).
  - **3 World Grand Prix Circuits:** `1. Mugello Tuscany` (`5.25 km · 15 Turns · Tuscan Sun` — San Donato → Bucine), `2. Silverstone Dusk` (`5.90 km · 18 Turns · Golden Dusk` — Abbey → Club), and `3. Sepang Wet` (`5.54 km · 15 Turns · Monsoon Spray` — `wetness: 0.95` twilight wet tarmac).
- **10-Point Realism & VFX Architecture (`three-realism-suite.js` v2):** Full **v2 Realism Suite** pipeline — `buildBiomeHdriEnvironment`, `createShadowSunRig`, `createDirectionalPlanarManager` (wet Sepang & kerbside planar reflections), `createTireVfxPool` (tire smoke, monsoon spray plumes & rubber skid ribbons), `createRealismPostPipeline` (**Depth SSAO** `ssaoStrength: 0.62`, `ssaoRadius: 0.82`, **FXAA** enabled, ACESFilmic HDR, selective bloom, speed blur), `createBotanicalFoliageFactory` (Tuscan cypress & maple trees), `createRoadsideUndergrowthAssets`, `createPhotorealRoadPBR` (`wet-gp-tarmac` / dry GP asphalt), `createBiomeSplatTerrain`, `createPhysicalAutoMaterial`, `createDetailedWheelAssembly`, `createPhotorealRiderRig`, `createVolumetricHeadlightRig`, `createVolumetricBeam`, and `createGroundedContactAo`, plus an authentic SVG carbon-fiber **Helmet Visor** overlay in `CAM: VISOR`. Exposes **8/8 live toggleable `FX Layers`** via `createFxToggleHud`:
  1. `pbr` — `1. PBR Normal + Roughness`
  2. `sky` — `2. HDRI Sky + Clouds`
  3. `shadows` — `3. Soft Shadows + AO` *(also drives Depth SSAO)*
  4. `water` — `4. Planar Reflections`
  5. `dust` — `5. Tire Plumes + Skids`
  6. `volumetric` — `6. Volumetric Lights`
  7. `bloom` — `7. HDR Bloom + Shafts`
  8. `motion` — `8. Motion Blur + Grade`
- **Mehedi Hasan Shihab / MHS Branding:** Persistent `.dev-watermark` HUD pill & Paddock `.dev-credit` (`Mehedi Hasan Shihab` → `https://sshihabb007.github.io/`), player canonically racing as **`#07 M. Shihab (SHI)`** for **`MHS Factory Racing`**, fairing decal **`MHS #07`**, overhead circuit bridges **`MHS GP · MUGELLO`** / **`MHS GP · SILVERSTONE`** / **`MHS GP · SEPANG WET`**, **`APEX GP · PRO SUPERBIKE · MHS RACING`**, **`MHS RACING · #07`**, **`MHS GP CHAMPIONSHIP`**, trackside **`MHS FACTORY #07`** & **`MHS RACING`** billboards, and **`MHS GP LIVE`** broadcast tower signage.
- **Persistence (`saveKey`):** `gamespark_apex_gp_save_v1` persists `bestLapByCircuit{}`, `topSpeedKmh`, `wins`, `podiums`, `plays`, `liveryId`, `favoriteLivery`, selected circuit, TCS level, racing line toggle, camera mode, and race length across the 4-layer Save Vault.
- **Desktop & Pro-Mobile Circle D-Pad v2 / MOBA Controls:**
  - **Desktop:** `W` / `↑` Full Throttle · `S` / `↓` Front Carbon Brake · `A` / `D` or `←` / `→` 60° Knee-Down Lean · `Space` Aero Tuck & Slipstream Draft · `Shift` Rear Trail Brake · `C` Camera (`CAM: CHASE` / `VISOR` / `TANK`) · `L` Toggle Dynamic Racing Line · `R` Restart Grid · `P` / `Esc` Pause · `M` Mute.
  - **Pro-Mobile (`landscape-mode.js`):** Left enlarged **Circle D-Pad v2** lean steering (`◀`, `▶`); Right **MOBA Action Arc** — `primary`: **`▲ GAS`**, `arc-1`: **`■ BRAKE`**, `arc-2`: **`⚡ TUCK`**, `arc-3`: **`◎ TRAIL`**. Broadcast HUD: `← Hub` (standalone), `APEX GP` / `LAP`, `07 SHI | 01/16 | TIMER | GAP`, 5-light start gantry, Overtake Ticker, Corner Radar (`1 · San Donato`), Bottom-right MotoGP Telemetry Cluster (LED `6K–17.5K RPM` strip, `KM/H`, Gear, `TCS`/`AW`/`EB` bars, `LEAN°`, `SLIPSTREAM`, Front/Rear tire temps), `CAM`, `LINE: ON`, Touch Toggle, Mute, Restart, Pause.
- **QA / `window.__GAME__` Hooks:** Exposes `window.__APEX_GP__` and `window.__GAME__` (`getState()`, `getRealismAudit()`, `selectLivery()`, `selectCircuit()`, `startRace()`, `setCamera()`, `toggleRacingLine()`, `setFxLayer()`, `setFxAll()`, `stepFrame()`) plus `window.__GA_READY__ = true`.
