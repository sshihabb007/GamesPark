# GamesPark Universal Realism & Anti-Cartoon Standards

The permanent, engine-backed visual quality specification for **every** game in **MHS Arcade · GamesPark**—covering both **3D WebGL** (`Three.js r170` via [`../js/three-realism-suite.js`](../js/three-realism-suite.js)) and **2D / 2.5D Canvas** ([`../js/gfx-2d-realism.js`](../js/gfx-2d-realism.js)).

> **Related Docs:** For shader internals, render passes, weathered patina/handheld camera recipes, and full API signatures, see [GRAPHICS_AND_VFX_GUIDE.md](./GRAPHICS_AND_VFX_GUIDE.md). For the end-to-end build, branding, mobile, and QA checklist for Game `#47+`, see [NEW_GAME_CONTRACT.md](./NEW_GAME_CONTRACT.md).

---

## 1. Universal Realism Philosophy

Passing a technical checklist on paper is **not** enough. A game that attaches a flat noise texture to a single-color slope, plants green cone primitives as "trees," and floods the scene with high ambient light still reads immediately as a **low-poly cartoon prototype**—even if `normalMap !== null`.

GamesPark holds every title to a **physically grounded, high-detail realism bar**:

1. **Physical Light Transport First:** Directional key light, PMREM HDR sky image-based lighting (IBL), hardware depth-buffer SSAO, and grounded contact shadows do the shading work—never flat ambient washout (`ambientIntensity <= 0.14`).
2. **Authentic Material Separation:** Glossy clearcoat paint (`roughness 0.16–0.30`), smoked Fresnel glass (`roughness 0.04`, `ior 1.52`), and wet standing puddles (`roughness 0.12–0.28`) must contrast sharply against matte rubber tires (`roughness 0.90–0.96`), matte splat terrain (`roughness 0.92–0.98`), weathered bark (`0.84–0.97`), and fibrous foliage (`0.78–0.94`).
3. **Natural Desaturated Albedos:** Real outdoor environments never use neon `#00ff00` grass or `#ffffff` pure-white plaster. Foliage, soil, asphalt, and stone live in grounded, naturally desaturated luminance ranges so directional sunlight, sky bounce, and ACES filmic tone mapping produce photographic contrast.
4. **Silhouettes With Real Botanical, Mechanical, and Architectural Craft:** Every tree must show airy branch clusters and sky gaps; every car or motorcycle must use lofted bodywork, visible interior cabins, concave multi-spoke wheels with brake rotors/calipers, and sculpted riders; every track or arena must sit inside a believable, furnished world or layered atmospheric horizon.
5. **Measured & Machine-Audited:** Visual realism is verified both **programmatically** (`getRealismAudit().score === 10` plus all 6 v2 telemetry flags) and **visually** via multi-viewport Playwright screenshots before sign-off.

### 1.1 Camera-First Scene Direction — Stop Guessing Plastic

Never rely on vague instructions like *"make it realistic"* — when an engine or AI has to guess what "realistic" means, **it defaults to smooth, sterile plastic**. Every GamesPark scene must be built and directed by **naming concrete phenomena a physical cinema camera actually captures**, in strict layered order:

1. **Plain Shapes & Proportions First (Before Lighting):** Lock silhouette, architectural/mechanical proportions, focal framing, and uncluttered sightlines on the plain scene first. Lighting and post-FX amplify strong geometry—they never fix boxy toy proportions.
2. **Direct One Camera-Observable Layer at a Time (The 6 Cinematic Realism Laws):**

| # | Camera-First Phrase | What a Real Camera Sees | Mandatory GamesPark Implementation |
| :-: | :--- | :--- | :--- |
| **1** | **Wet Reflections** | Rain-slicked streets, puddle streaks, and specular ground mirrors catching warm headlights, signage, and twilight sky. | `createDirectionalPlanarManager` (`<= 1` active mirror pass/frame) + varied wet/dry roughness breakup (`0.12–0.28` wet streaks vs. `0.86–0.96` dry stone/asphalt), never uniform plastic glaze. |
| **2** | **Volumetric Fog** | Layered atmospheric scattering and visible light beams carving crisp depth separation between foreground hero, midground structures, and distant skyline. | `createVolumetricHeadlightRig` + fixture-anchored lamp/sun shafts + depth-aware Aerial Perspective (`uAerialColor`, `uAerialStart..uAerialEnd`) in `createRealismPostPipeline`. |
| **3** | **Low Sun, Long Shadows** | Grazing raking directional key light (`~14°–28°` elevation) casting dramatic long soft shadows across textured cobblestones, roads, and terrain. | `createShadowSunRig` (`PCFSoftShadowMap`, `2048` texel-snapped) with low-angle key light & `ambientIntensity <= 0.14`, letting directional sun + IBL + Depth SSAO sculpt real form. |
| **4** | **Worn Edges** | Chipped paint along window frames, roof trim, bumpers, and armor seams; subtle rust/grime in corners; micro-scuffs and patina breaking up uniform fills. | Bake procedural edge-wear, corner crevice grime, subtle rust/scuff variation, and local roughness variance directly into every canvas/Sobel PBR map (`createGaussianSobelPBR` / custom PBR builders) so zero surfaces look factory-toy sterile. |
| **5** | **Handheld Camera** | Living physical camera operator presence—micro-breathing, inertia lag on turns/acceleration, subtle Dutch bank, and impact shock impulses. | Critically damped spring-follow tracking + subtle multi-frequency organic breathing (`0.008–0.025 m` low-frequency sway, disabled on static UI menus when distracting) + recoil/landing/boost impulse + crisp inner focus window (`smoothstep(0.22, 0.86, dist)`). |
| **6** | **Blue Hour / Cohesive Color Script** | Intentional warm-vs-cool cinematic contrast (e.g., deep cobalt-indigo twilight sky paired with warm tungsten interior windows, streetlamps, and headlights reflecting across wet ground). | Deliberate biome HDRI + warm-key / cool-shadow split lighting unified by ACES Filmic split-tone color grading (`createRealismPostPipeline`) with zero crushed-black shadows (`shadowLift: 0.015–0.028`). |

---

## 2. Mandatory 10-Point Core Realism Specification

> Consolidated and expanded from GamesPark's universal 10-point 3D realism specification (`Three.js`, `Unity`, `Godot`, `Unreal Engine`) with concrete GamesPark PBR & lighting acceptance thresholds.

### Implementation Workflow

1. **Declare the target engine upfront** (e.g., Three.js, Unity, Godot, or Unreal Engine) before applying any requirement.
2. **Apply one requirement at a time** in the order listed below (terrain/materials → lighting/shadows → reflections/VFX → physics → post-processing).
3. **Run and verify after every step** to confirm visual quality, physics stability, and frame rate before moving to the next requirement.

> **GamesPark Default Target:** All GamesPark 3D titles target **Three.js r170** via [`../js/three-realism-suite.js`](../js/three-realism-suite.js) and verify `55–60 FPS` and `glErr === 0` after every step.

### Core Technical Requirements & Numeric Acceptance Criteria

| Priority | Category | Requirement | Universal Objective / Acceptance Criteria | GamesPark 3D Numeric & Module Standard |
| :---: | :--- | :--- | :--- | :--- |
| **1** | Terrain & Geometry | **Procedural Noise** | Break up flat, uniform ground planes so terrain has natural surface variation instead of looking flat like paper. | `PerlinNoise2D` (`fbm2D` / `ridge2D`) + `SplineRoad` micro-undulation & `getSurfaceBump(x, z)`; 4-layer `createBiomeSplatTerrain` (`roughness 0.92–0.98`, zero paper-flat planes). |
| **2** | Surface Detail | **Normal Maps** | Add surface micro-detail and imprints (such as tire tracks, dirt ruts, or surface grain) without adding excessive polygon count. | Gaussian-smoothed Sobel normal maps (`createGaussianSobelPBR`, `createPhotorealRoadPBR`, `createBiomeSplatTerrain`, `createBotanicalFoliageFactory`); `1–2` 3×3 Gaussian passes before Sobel to eliminate specular fireflies. |
| **3** | PBR Materials | **Roughness Maps** | Differentiate glossy and matte surfaces realistically (e.g., reflective painted metal vs. matte rubber tires or rough dirt). | `createPhysicalAutoMaterial` clearcoat paint (`roughness 0.16–0.30`, `clearcoat 1.0`, `clearcoatRoughness 0.06–0.10`), wet puddles/tarmac (`0.12–0.28`), chrome (`0.10–0.18`), glass (`0.04`, `ior 1.52`) vs. matte rubber tires (`0.90–0.96`), matte terrain (`0.92–0.98`), bark (`0.84–0.97`). |
| **4** | Environment Lighting | **HDRI Sky (IBL)** | Replace flat ambient lighting with an HDRI sky environment map for realistic natural lighting (e.g., authentic evening/dusk illumination). | `buildBiomeHdriEnvironment` PMREM HDR sky dome + volumetric clouds (`createVolumetricCloudLayer`); ambient fill **`<= 0.14`**, HDR sun core radiance clamped `<= 6.8` in PMREM shader; natural desaturated albedos. |
| **5** | Grounding & Depth | **Soft Shadows & Ambient Occlusion (AO)** | Eliminate the "floating object" effect by casting soft shadows and contact AO under vehicles, characters, props, and foliage. | `createShadowSunRig` (`PCFSoftShadowMap`, `2048`/`1024`/`512` texel-snapped frustum) + WebGL2 hardware `DepthTexture` 8-tap spiral SSAO (`createRealismPostPipeline`) + counter-rotated `createGroundedContactAo` (chassis + 2/4 wheel footprints). |
| **6** | Water & Wet Surfaces | **Planar Reflections** | Render accurate real-time reflections of vehicles, characters, and scenery on flat reflective surfaces like water puddles or wet roads. | `createDirectionalPlanarManager` wrapping `createPlanarReflector` with frustum + directional culling (**`<= 1` active mirror pass/frame** budget; `384`/`256`/`192` RT scaling; Fresnel sky fallback on `eco`). |
| **7** | Visual Effects (VFX) | **Dynamic Dust / Surface Particles** | Emit responsive particle plumes (e.g., dust kicked up from each wheel/contact point) to communicate movement and surface interaction. | Zero-GC instanced `createTireVfxPool` supporting 8 surface types (`dirt`, `wet`, `smoke`, `gravel`, `sparks`, `flour`, `petals`, `stars`) + ring-buffered ground-hugging skidmark decals. |
| **8** | Gameplay Physics | **Suspension & Drift Physics** | Add spring/damper suspension (bounce, weight transfer) and traction/drift behavior (controlled sliding) so movement feels physical rather than rigid. | `RallySuspension4W` (240 Hz sub-stepped 4-wheel spring/damper heave, pitch, roll) or 2W fork/shock + lean/trail-brake/slip physics (`SpringSuspension` for simplified rigs); zero rigid sliding bricks. |
| **9** | Atmosphere | **Volumetric Lighting** | Render visible light beams and atmospheric scattering (e.g., headlight beams cutting through dust, fog, or night air). | Grazing-safe `createVolumetricHeadlightRig` (dual-layer Fresnel outer/core cones + tapered `floorSpill`) + fixture-anchored shafts + screen-space crepuscular sun shafts; intensity calibrated per time-of-day. |
| **10** | Post-Processing | **Motion Blur & Color Grading** | Apply directional/camera motion blur and cohesive color grading to heighten the sense of speed and unify the final image. | Unified HDR `createRealismPostPipeline`: `HalfFloatType` RT + 2-pass Kawase selective bloom (daylight threshold `1.28–1.42`, firefly radiance clamp `6.0`) + radial velocity/drift motion blur (crisp inner focus window `smoothstep(0.22, 0.86, dist)`) + depth aerial perspective + ACES Filmic split-tone grade + Subpixel FXAA 3.11. |

### Numeric PBR, Lighting & Post-Processing Targets

| Parameter | Required Range / Rule | Rationale |
| :--- | :--- | :--- |
| **Ambient Light Fill (`ambientIntensity`)** | `<= 0.14` (typical `0.10–0.12`) | Prevents flat cartoon shadow lift; forces directional sun, hemisphere bounce, IBL, and Depth SSAO to carve real volume. |
| **Natural Surface Albedos (sRGB 0–255)** | Dry asphalt `38–58`; wet tarmac `25–32`; foliage `20–98` (green channel desaturated); granite/limestone `92–168`; soil `48–144` | Prevents neon plastic saturation and blown-out highlights under ACES Filmic exposure (`1.12–1.18`). |
| **Clearcoat Automotive Paint** | `MeshPhysicalMaterial`, `clearcoat: 1.0`, `clearcoatRoughness: 0.06–0.10`, `roughness: 0.16–0.30`, `metalness: 0.48–0.72` | Delivers crisp sky/horizon reflection streaks distinct from underlying metallic flake. |
| **Matte Rubber Tires** | `roughness: 0.90–0.96` (street/offroad; racing slicks `0.62–0.74`), `metalness: 0.0–0.04` | Keeps tires visibly matte against glossy bodywork and wet tarmac. |
| **Matte Terrain (`createBiomeSplatTerrain`)** | Clamped in shader to `0.92–0.98`, `metalness: 0.0` | Eliminates "plastic hill" specular sheen on grass, soil, rock, and snow slopes. |
| **Wet Road / Standing Puddles** | `roughness: 0.12–0.28` + real planar reflection pass | Produces sharp mirrored silhouettes and Fresnel grazing reflections. |
| **Selective HDR Bloom Threshold** | Daylight / bright scenes: **`1.28–1.42`** (dusk/combat/night may tune `0.90–1.22` when sky luminance stays below threshold) | Keeps clouds, white roads, and paint crisp while blooming only specular glints, sun cores, brake lights, muzzle flashes, and neon emissives. |
| **Bloom Firefly Radiance Clamp** | `min(sample.rgb, vec3(6.0))` in extract & sun-shaft passes; PMREM sun core clamped `<= 6.8` | Stops single-pixel sub-pixel specular spikes from exploding into square bloom artifacts. |
| **Depth SSAO (WebGL2)** | `8` spiral taps (`ultra`/`high`), `5` taps (`medium`), radius `0.80–0.95m`, strength `0.60–0.72`, emissive protection `smoothstep(1.15, 2.85, peakLum)` | Grounds crevices, wheel wells, barriers, and interiors without darkening glowing lights. |

### Detailed Specification & Implementation Checklist

#### 1. Terrain & Materials
- [ ] **Procedural Noise:** Apply procedural noise to terrain height/detail so ground surfaces avoid a flat, paper-like look.
- [ ] **Normal Maps:** Apply normal maps to ground and prop materials to render fine relief details such as tire tracks, ruts, and surface texture.
- [ ] **Roughness Maps:** Configure PBR roughness maps per material so glossy parts (e.g., vehicle paint, wet surfaces) reflect light while matte parts (e.g., tires, dry dirt, foliage) remain diffuse.

#### 2. Lighting, Shadows & Reflections
- [ ] **HDRI Sky:** Load an HDRI environment map to drive skybox visuals and image-based lighting (IBL) for realistic time-of-day lighting.
- [ ] **Soft Shadows & Ambient Occlusion:** Enable soft shadow filtering and screen-space or baked ambient occlusion (SSAO/AO) so all dynamic and static objects sit firmly grounded on the surface.
- [ ] **Planar Reflections:** Add planar reflection passes to water puddles, wet roads, or still water planes so moving objects and surroundings reflect accurately.

#### 3. VFX, Physics & Atmosphere
- [ ] **Dust / Surface Particles:** Attach dynamic particle emitters to contact points (such as each tire) to spawn surface-appropriate dust or debris plumes during movement.
- [ ] **Suspension & Drift Physics:** Implement suspension physics (compression, rebound, body roll) and drift/slip physics so vehicles or moving entities bounce over uneven terrain and slide naturally through turns.
- [ ] **Volumetric Lighting:** Add volumetric light shafts/cones to key light sources (such as headlights or streetlights) so beams are visibly rendered through haze and dust.

#### 4. Post-Processing
- [ ] **Motion Blur:** Enable velocity- or camera-based motion blur tuned to convey speed without obscuring readability.
- [ ] **Color Grading:** Apply a final color-grading pass (tone mapping, contrast, temperature, saturation) to unify lighting, shadows, and VFX into a cohesive look.

---

## 3. Hard Anti-Cartoon Rejection Rules

Any game build exhibiting **even one** of the banned patterns below is **rejected during visual QA** and must be rebuilt with the mandated photorealistic replacement before merge.

| Domain | BANNED (Instant Reject) | MANDATORY Replacement |
| :--- | :--- | :--- |
| **Trees & Foliage** | Solid `ConeGeometry`, `SphereGeometry`, `IcosahedronGeometry`, or `DodecahedronGeometry` lollipop/pyramid trees; untextured green cones; opaque blob canopies with zero sky visibility. | **`createBotanicalFoliageFactory`** (`512×512` RGB-bleed-dilated alpha-cutout branch sprays, `alphaTest: 0.44`, `DoubleSide`, curved cambered branch cards with **`~45–55%` airy sky gaps** on `alpine-pine` and individual jagged/lobed leaves on `autumn-birch`, `autumn-oak`, `tuscan-cypress`, `street-maple`) mounted on gnarled buttressed trunks with bark normal/roughness maps (`pine-bark`, `birch-bark`, `oak-bark`) and vertex wind sway (`applyWindShader`). |
| **Roadside Ecology** | Bare single-plane roadsides with nothing between the tarmac edge and distant trees. | **`createRoadsideUndergrowthAssets`** (`alpine`, `autumn-uk`, `california`, `tuscan-gp`): instanced wind-swaying grass & fern tufts, polygon-offset ground scatter decals (fallen autumn leaves, pine needles, gravel pebbles), and craggy moss-veined rock boulders with Sobel normals. |
| **Terrain & Slopes** | Single-color green/brown plastic hills, untextured vertex-colored ramps, or specular-shiny dirt/grass. | **4-layer matte `createBiomeSplatTerrain`** (`alpine`, `autumn-uk`, `california`, `tuscan-gp`) blending meadow/drygrass, soil, triplanar-mapped cliff rock (eliminating UV stretching on steep slopes), and altitude snow / leaf-litter / gravel ridges with shader roughness strictly clamped to `0.92–0.98`. |
| **Roads & Tarmac** | Double-tiled wavy/streaked road textures (`repeatY > 1` creating repetitive horizontal banding), solid grey strips, or harsh razor edges. | **`createPhotorealRoadPBR`** with **`repeatY: 1`** per tiled road segment (`alpine-asphalt`, `uk-autumn-tarmac`, `sf-city-asphalt`, `gp-circuit-tarmac`, `wet-gp-tarmac`) featuring coarse basalt mineral grain, subtle wheel wear tracks, tar cracks, chipped lane markings, and feathered dusty shoulders. |
| **Cars & Vehicles** | Flat angular box wedges, opaque painted blocks for windshields, plain cylinders for wheels, or flat `MeshLambertMaterial` paint. | Multi-station lofted bodywork with **`createPhysicalAutoMaterial`** (`clearcoat` `MeshPhysicalMaterial` `clearcoat: 1.0`, `carbon`, `chrome`, `leather`), **recessed dark smoked Fresnel glass cabins** (`kind: 'glass'`, `ior: 1.52`, `roughness: 0.04`) revealing interior seats, steering wheel/dash, and A/B/C pillars, plus **`createDetailedWheelAssembly`** (lathe-profiled tire with Sobel tread normals, concave multi-spoke rim, spinning slotted/drilled brake rotor, and stationary painted brake caliper). |
| **Motorcycles & Riders** | "Lego" sphere-head / cylinder-torso / detached-stick-limb riders, flat untextured bike fairings, or rigid non-leaning mannequins. | **`createPhotorealRiderRig`** (`style: 'classic' | 'outlaw' | 'gp'`) with sculpted anatomical torso, seamless deltoid/elbow/knee joints, leather PBR roughness/normal grain, aerodynamic helmet with reflective smoked visor (`kind: 'glass'`), race number badge, and live pose animation (`lean`, `tuck`, `steer`, `kneeOut`, `punchSide`/`kickSide`). |
| **Environments & Rooms** | Empty void horizons, floating arenas with cut-off sky edges, flat unlit room boxes, or washed-out ambient light (`ambientIntensity > 0.14`). | Furnished architectural storytelling (walls, wainscoting, ceiling beams, window light shafts, kitchen/bedroom/garden props for indoor tracks; pit garages, grandstands, gantries, barriers, layered mountain silhouettes for outdoor tracks), ambient fill `<= 0.14`, and depth-aware aerial perspective haze. |
| **Surface Weathering (`Worn Edges`)** | Sterile, spotless, factory-plastic surfaces with uniform zero-wear solid paint, pristine untextured CG corners, or identical flat roughness across trim and bodywork. | Procedural edge-chipping along seams/window frames/bumpers, darkened crevice grime, subtle rust/oil patina, scuffed trim, and organic roughness breakup baked into Sobel PBR maps so every vehicle, facade, weapon, and prop feels physically lived-in. |
| **Camera Presence (`Handheld Camera`)** | Dead-rigid mathematical tripod offsets with zero inertia, zero turn/impact response, or foreground foliage/poles blocking the camera corridor. | Spring-damped inertia tracking with subtle organic handheld micro-breathing (`0.008–0.025 m`), dynamic banking/boost FOV kick/impact recoil shock, and **100% unobstructed camera sightlines** verified across all corners of the playfield. |

---

## 4. Universal 2D / 2.5D High-Quality Realism Standard

Every future **2D or 2.5D Canvas** game in GamesPark must apply the exact same visual realism principles using [`../js/gfx-2d-realism.js`](../js/gfx-2d-realism.js) (which re-exports [`../js/gfx-2d.js`](../js/gfx-2d.js)) and optional [`../js/folio-fx.js`](../js/folio-fx.js) WebGL2 atmospheric overlays. Flat solid-color rectangles, raw `ctx.shadowBlur` calls (which stall mobile GPUs), and bare single-gradient backgrounds are banned.

| Realism Pillar | Mandatory 2D / 2.5D Implementation (`js/gfx-2d-realism.js` & `js/gfx-2d.js`) |
| :--- | :--- |
| **1. Procedural Terrain & Scatter** | `perlin1D`, `fbm1D`, and `poissonScatter1D` for non-repeating ground profiles and organic prop placement; `drawPerlinSplatMountains` for multi-layer parallax elevation/slope splat mountains with snowlines, cliff shadows, and valley haze. |
| **2. Procedural Surface Materials** | `createMaterialPattern(ctx, kind)` across all 9 beveled/textured `MATERIAL_KINDS` (`'stone'`, `'brick'`, `'wood'`, `'bark'`, `'metal'`, `'wet-asphalt'`, `'snow'`, `'sand'`, `'moss'`) and `getAsphaltPattern(ctx, variant)`—never flat solid-color platform blocks. |
| **3. Atmospheric Sky & Scattering** | `drawAtmosphericSky(ctx, w, h, preset, time)` across all 5 `SKY_PRESETS` (`'sunset'`, `'twilight'`, `'storm'`, `'noir'`, `'arctic'`) with Mie solar halos, twinkling stars, polar aurora, multi-layer clouds, and `drawGodRays`. |
| **4. Grounding & Soft Lighting** | `drawContactShadow` under every character, vehicle, and prop; pre-baked cached `getGlowSprite` / `drawGlow` / `drawUnderglowPool` instead of `ctx.shadowBlur`. |
| **5. Live Water & Wet Reflections** | `drawLiveWaterReflection(ctx, sourceCanvas, waterY, waterH, time)` for animated horizontal scanline-rippled live canvas reflections, or `drawWetPuddleReflection` for street puddles. |
| **6. Dynamic Foliage, Cloth & IK** | `drawWindFoliage` (`grass`, `reed`, `tree`, `banner`, bush), analytical 2-bone `solve2DLimbIK` for grounded legs/arms, and Verlet `create2DClothRibbon` for trailing scarves, capes, and pennants. |
| **7. Volumetric Beams, Weather & Motion** | `drawVolumetricBeam` for headlamps/searchlights, single-path `drawBatchedRain`, `drawMotionAfterimage` + `drawSpeedLines` for dash/speed sensation, and `drawCinematicGrade` for filmic color cohesion. |
| **8. Optional WebGL2 Atmosphere Overlay** | `mountFolioEffect(container, id)` from [`../js/folio-fx.js`](../js/folio-fx.js) (`'downpour'`, `'neon-fog'`, `'boreal'`, `'abyssal'`, `'obsidian'`, `'starforge'`, `'tidepool'`, `'cometfall'`) with automatic `GamesParkGraphics` quality tier scaling (`eco` auto-disables). |
| **9. Live Before/After FX Controls** | `create2DFxDrawer(container, layers, onToggle)` providing collapsible live FX toggling and instant `All ON (After)` / `Classic (Before)` comparison. |

---

## 5. Machine-Verifiable `getRealismAudit()` JSON Contract

Every 3D WebGL game **must** expose `getRealismAudit()` on its global QA hook (`window.__GAME__.getRealismAudit()` or `window.__GA__.getRealismAudit()`) backed by `buildRealismAuditReport(ctx)` from [`../js/three-realism-suite.js`](../js/three-realism-suite.js).

### Pass Gate

- `report.score === 10` (every single check in `report.checks` has `ok: true`)
- All 6 v2 photorealism telemetry booleans verified:
  - `ssaoActive === true` (WebGL2 `DepthTexture` 8-tap spiral SSAO active on `ultra`/`high`/`medium`)
  - `fxaaActive === true` (Subpixel FXAA 3.11 active)
  - `depthTextureActive === true` (`THREE.DepthTexture` bound to `sceneRT`)
  - `physicalClearcoat === true` (`MeshPhysicalMaterial` with `clearcoat > 0.05` detected in scene)
  - `botanicalFoliage === true` (alpha-cutout botanical foliage detected in outdoor/garden scenes)
  - `splatTerrain === true` (4-layer `createBiomeSplatTerrain` / splat terrain detected in outdoor worlds)

> *Note for purely indoor architectural tracks (e.g., kitchen tabletop circuit without outdoor hills):* `ssaoActive`, `fxaaActive`, `depthTextureActive`, and `physicalClearcoat` remain strictly `true`; outdoor biomes and circuits **must** pass all 6 v2 flags as `true`.

### Exact Output Schema (`buildRealismAuditReport`)

```json
{
  "engine": "Three.js",
  "score": 10,
  "checks": {
    "proceduralNoise": { "ok": true, "hasSurfaceBumpFn": true, "sampleBump": 0.0412 },
    "normalMaps": { "ok": true, "total": 12 },
    "roughnessMaps": { "ok": true, "total": 12 },
    "hdriSkyIbl": {
      "ok": true,
      "hasEnvironment": true,
      "hasSkyDome": true,
      "hasClouds": true,
      "isHdrEnvironment": true,
      "environmentIntensity": 1.12
    },
    "softShadowsAndAo": {
      "ok": true,
      "shadowMapEnabled": true,
      "shadowType": "PCFSoftShadowMap",
      "shadowMapSize": 2048,
      "contactAoActive": true,
      "ssaoActive": true,
      "depthTextureActive": true
    },
    "planarReflections": { "ok": true, "reflectorCount": 3, "renderedReflectors": 1, "active": true },
    "dynamicDustParticles": { "ok": true, "dustActive": 48, "skidMarksActive": 24, "enabled": true },
    "suspensionAndDrift": {
      "ok": true,
      "suspHeave": 0.0124,
      "suspRoll": -0.0418,
      "suspPitch": 0.0192,
      "slipAngle": 0.215,
      "isDrifting": true,
      "wheelCompression": [0.02, 0.018, 0.025, 0.022],
      "surfaceType": "asphalt"
    },
    "volumetricLighting": {
      "ok": true,
      "vehicleBeams": 2,
      "trackShafts": 4,
      "headlightIntensity": 0.65,
      "sunShaftStrength": 0.184,
      "active": true
    },
    "motionBlurAndColorGrading": {
      "ok": true,
      "postPassActive": true,
      "motionBlurEnabled": true,
      "motionBlurStrength": 0.342,
      "blurTaps": 8,
      "msaaSamples": 0,
      "colorGradeActive": true,
      "toneMapping": "ACESFilmic",
      "hdrTarget": true,
      "ssaoActive": true,
      "fxaaActive": true,
      "depthTextureActive": true
    }
  },
  "ssaoActive": true,
  "fxaaActive": true,
  "depthTextureActive": true,
  "physicalClearcoat": true,
  "botanicalFoliage": true,
  "splatTerrain": true
}
```

---

## 6. Reusable Incremental 10-Step Prompt Sequence

Use these prompts one at a time when building or upgrading a 3D game incrementally. Replace `[ENGINE]` with **Three.js** (using GamesPark's [`../js/three-realism-suite.js`](../js/three-realism-suite.js)), **Unity**, **Godot**, or **Unreal Engine**, and verify visually and via telemetry after every step.

```text
Context: I am building a 3D game in [ENGINE]. Apply only the single upgrade requested below, keep existing gameplay intact, and let me test before moving on.
```

1. **Procedural Noise:** `Add procedural noise to the ground/terrain in my [ENGINE] game so surfaces have natural variation and don't look flat like paper.`
2. **Normal Maps:** `Add normal maps to the ground and key surfaces in my [ENGINE] game so fine surface details like tire tracks and ruts are clearly visible.`
3. **Roughness Maps:** `Add PBR roughness maps to my [ENGINE] game materials so glossy surfaces (like vehicle paint) shine while matte surfaces (like tires and dirt) stay non-reflective.`
4. **HDRI Sky:** `Add an HDRI sky and image-based lighting to my [ENGINE] game to achieve realistic natural lighting.`
5. **Soft Shadows & AO:** `Enable soft shadows and ambient occlusion in my [ENGINE] game so vehicles and objects feel firmly grounded instead of floating.`
6. **Planar Reflections:** `Add planar reflections to water puddles and reflective ground surfaces in my [ENGINE] game so nearby objects reflect clearly.`
7. **Dust Particles:** `Add dynamic dust particle emitters to each contact point/tire in my [ENGINE] game so dust kicks up naturally during movement.`
8. **Suspension & Drift Physics:** `Implement realistic suspension and drift physics in my [ENGINE] game so vehicles bounce over uneven terrain and slide naturally through turns.`
9. **Volumetric Lighting:** `Add volumetric lighting to the headlights/key light sources in my [ENGINE] game so light beams visibly cut through the air and dust.`
10. **Motion Blur & Color Grading:** `Add motion blur and color grading post-processing in my [ENGINE] game to enhance the sense of speed and cinematic polish.`

### 6.1 Camera-First 6-Phrase Scene Directing Sequence (Anti-Plastic Pass)

Whenever designing or polishing a new 3D game scene, apply this concise camera-first pass **after** plain shapes and proportions are verified (one visual layer at a time, visually verifying each step):

1. **Plain Shapes & Proportions First:** Lock vehicle/character/architecture silhouettes, scale, and 4-corner camera sightlines before layering lighting.
2. **`Wet Reflections`:** Add specular wet/dry roughness contrast and directional planar reflections (`<= 1`/frame) catching lights, signage, and sky.
3. **`Volumetric Fog`:** Layer depth-aware aerial perspective and grazing-safe volumetric light cones/shafts to separate foreground, midground, and horizon.
4. **`Low Sun, Long Shadows`:** Angle the directional sun (`14°–28°`) to carve long soft `PCFSoftShadowMap` shadows across textured ground with `ambientIntensity <= 0.14`.
5. **`Worn Edges`:** Add chipped paint along trims/corners, crevice grime, patina, scuffs, and micro-roughness breakup so zero surfaces look like fresh plastic.
6. **`Handheld Camera` & `Blue Hour` Grade:** Add spring-damped inertia, subtle handheld micro-breathing, dynamic turn/impact feel, and a cohesive warm-vs-cool ACES Filmic color script.
