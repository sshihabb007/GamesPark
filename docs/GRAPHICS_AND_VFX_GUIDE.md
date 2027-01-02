# GamesPark Graphics, Shader, Lighting, VFX & Procedural Audio Guide

Deep technical engineering reference for **MHS Arcade · GamesPark**'s zero-build, 100% offline **3D WebGL (`Three.js r170`)** and **2D/2.5D Canvas** graphics stack, real-time VFX pooling architecture, 60 FPS GPU budgets, and procedural Web Audio synthesizers.

> **Companion Specs:** For acceptance rules and anti-cartoon criteria, see [REALISM_STANDARDS.md](./REALISM_STANDARDS.md). For new-game onboarding and QA gates, see [NEW_GAME_CONTRACT.md](./NEW_GAME_CONTRACT.md). For platform topology, see [ARCHITECTURE.md](./ARCHITECTURE.md).

---

## 1. 3D Rendering Pipeline Deep Dive

GamesPark's flagship 3D games render through a unified multi-pass HDR pipeline owned by `createRealismPostPipeline` and `createDirectionalPlanarManager` in [`../js/three-realism-suite.js`](../js/three-realism-suite.js).

```mermaid
flowchart LR
    PLANAR["1. Directional Planar Mirror Pass\n(<= 1 active reflector/frame\n384/256/192 RT + clipBias)"]
    SCENE["2. Main 3D HDR Scene Pass\n(HalfFloatType sceneRT +\nWebGL2 DepthTexture, samples: 0)"]
    EXTRACT["3a. Selective Bloom Extract\n(Firefly clamp <= 6.0 +\nsoft-knee uThreshold/uKnee)"]
    KAWASE["3b. 2-Pass Kawase Blur\n(Ping-pong bloomA <-> bloomB\noffsets 1.25 & 2.75 @ 0.30x-0.20x)"]
    COMP["4. Unified Composite Pass\n(Radial Velocity Motion Blur ->\n8-Tap Spiral Depth SSAO via dFdx/dFdy ->\nDepth Aerial Perspective ->\n5-Tap Sun Shafts ->\nACES Filmic + Split-Tone Grade)"]
    LDR["ldrRT\n(RGBA8 + Rec.601 Luma in Alpha)"]
    FXAA["5. Subpixel FXAA 3.11 / Optional uPixelScale Pass\n(uPixelScale <= 0.5: 5-step FXAA edge span;\nuPixelScale > 0.5: Post-ACES Block Quantization)"]
    SCREEN["Final Screen Output"]
    FALLBACK["WebGL 1.0 / Non-HDR Fallback\n(UnsignedByteType RT, no DepthTexture SSAO,\nCanvas2D Equirect Sky PMREM)"]

    PLANAR --> SCENE
    SCENE --> EXTRACT
    EXTRACT --> KAWASE
    SCENE --> COMP
    KAWASE --> COMP
    COMP --> LDR
    LDR --> FXAA
    FXAA --> SCREEN
    COMP -. "FXAA & uPixelScale both off" .-> SCREEN
    SCENE -. "WebGL 1.0 / no EXT_color_buffer_float" .-> FALLBACK
    FALLBACK --> SCREEN
```

### Pass-by-Pass Technical Breakdown

1. **Directional Planar Mirror Pass (`createDirectionalPlanarManager`):**
   - Runs **before** the main scene pass (`update(scene, camera, playerPosOrS, signedDeltaFn, dt)`).
   - Evaluates camera-above-plane (`camY > planeY + 0.03`), signed track or forward/back range (`forwardRange`, `backRange`), and `THREE.Frustum` sphere intersection so **at most 1 reflector renders per frame** on typical courses.
   - Hides all reflective surfaces during the mirrored draw (`hideList`) and writes into a `384×384` (large water, high/ultra), `256×256` (puddles high/ultra, large water medium), or `192×192` (puddles medium) target. On `eco`, planar passes disable automatically and `PLANAR_REFLECT_FRAG` falls back seamlessly to Fresnel sky reflection.
2. **Main HDR Scene Pass (`sceneRT` + `DepthTexture`):**
   - Uses `THREE.HalfFloatType` whenever WebGL2 supports `EXT_color_buffer_float` or `EXT_color_buffer_half_float`; otherwise falls back to `THREE.UnsignedByteType`.
   - Attaches a hardware `THREE.DepthTexture(w, h, THREE.UnsignedIntType)` (`THREE.DepthFormat`, `NearestFilter`). Because WebGL2 cannot simultaneously resolve a multisampled depth texture directly into a sampler without an extra blit, `samples` is set to `0` when `depthTextureActive` is `true`, and anti-aliasing is handled cleanly by the dedicated post-tonemap **Subpixel FXAA 3.11** pass.
   - `renderer.toneMapping` is temporarily switched to `THREE.NoToneMapping` during the offscreen scene render so linear HDR values survive intact into bloom, SSAO, and the unified ACES Filmic composite pass.
3. **2-Pass Kawase Selective Bloom (`POST_EXTRACT_FRAG` + `POST_KAWASE_FRAG`):**
   - Operates on downsampled half-float ping-pong targets (`bloomA` / `bloomB`) at `0.30×` (`ultra`/`high`), `0.24×` (`medium`), or `0.20×` (`eco`) resolution.
   - `POST_EXTRACT_FRAG` averages a 4-tap box sample where every sample is clamped via `min(rgb, vec3(6.0))` (the **firefly radiance clamp**) before applying a quadratic soft knee (`uKnee = 0.36`) above `uThreshold` (default `0.90` HDR / `0.76` LDR; tuned to **`1.28–1.42`** on bright daylight scenes and `1.22` on overcast autumn scenes).
   - `POST_KAWASE_FRAG` performs two 5-tap diagonal Kawase passes (`uOffset = 1.25`, then `uOffset = 2.75`) for wide, artifact-free glow at minimal fragment cost.
4. **Unified Composite Shader (`POST_COMPOSITE_FRAG`):**
   - **Radial Velocity / Drift Motion Blur:** Uses `8` taps (`ultra`/`high`) or `5` taps (`medium`/`eco`) outside a crisp inner focus window (`blurMask = smoothstep(0.22, 0.86, dist)`). Adds tangential + horizontal drift shear (`uDriftShear`) and subtle radial R/B chromatic aberration (`uBoost * blurMask * 0.0036`) under boost.
   - **Hardware Depth-Buffer SSAO (`#ifdef USE_DEPTH_SSAO`):** Linearizes hardware depth `tDepth`, reconstructs view-space positions via `uViewRayScale`, derives flat-free view-space normals with `cross(dFdx(viewPos), dFdy(viewPos))`, and runs an **8-tap golden-angle spiral** (`2.39996323 rad`, `5` taps on `medium`, `0` on `eco`) jittered with Interleaved Gradient Noise (IGN). Distance-fades past `72–114m` and protects emissive headlights/taillights via `smoothstep(1.15, 2.85, peakLum)`.
   - **Depth-Aware Aerial Perspective:** Blends distant terrain and architecture smoothly toward `uAerialColor` over `[uAerialStart, uAerialEnd]` with vertical height attenuation so horizons gain real atmospheric depth without washing out nearby vehicles.
   - **Crepuscular Sun Shafts:** Projects `sunDir` into screen space and runs 5 decaying radial samples clamped to `vec3(6.0)`.
   - **ACES Filmic Tone Map + Split-Tone Color Grade:** Applies Narkowicz ACES filmic tone mapping (`acesFilm`), linear-to-sRGB gamma, subtle recess AO, shadow lift, S-curve contrast, white-balance temperature/tint, shadow/highlight split-toning, saturation, and vignette—packing Rec.601 luma (`dot(col, vec3(0.299, 0.587, 0.114))`) into `gl_FragColor.a` when FXAA is active.
5. **Subpixel FXAA 3.11 & Optional `uPixelScale` Quantization (`POST_FXAA_FRAG`):**
   - **Default Photoreal Mode (`uPixelScale <= 0.5`, default `0.0`):** Reads `ldrRT` (sRGB color + precomputed alpha luma), exits early on low-contrast pixels (`range < max(0.0312, rangeMax * 0.125)`), classifies horizontal vs. vertical edges via 3×3 neighborhood contrast, searches up to 5 variable-stride steps (`1.5, 1.5, 2.0, 2.0, 4.0`) along the edge, and blends using `max(edgeOffset, subpixOffset)`.
   - **Optional Retro-Pixel Quantization Mode (`uPixelScale > 0.5`):** Quantizes `ldrRT` UV coordinates to crisp pixel-block centers `(floor(vUv * res / uPixelScale) + vec2(0.5)) * uPixelScale / res` using `uResolution` **after** HDR Depth SSAO, Kawase bloom, aerial perspective, and ACES filmic grading have completed. When `uPixelScale > 0.5`, the final pass still runs even if FXAA is toggled off. Controlled via constructor `opts.pixelScale`, `pipeline.setPixelScale(scale)` (clamped `[0, 16]`, non-positive/`NaN` resets to `0.0`), or per-frame `render({ pixelScale })`, and reported on `getState()` / `getStatus()`. Used in `#41 Skyfront Tomcat` as an opt-in retro-pixel toggle (`2.6` when checked, `0.0` by default).
6. **WebGL 1.0 / Context-Fallback Path:**
   - When WebGL 2.0 or half-float render targets are unavailable, `detectPostCapabilities` downgrades cleanly to `THREE.UnsignedByteType` without `USE_DEPTH_SSAO`, `bakeBiomeHdriPmrem` falls back to `bakeBiomeEquirectFallback` (512×256 equirectangular Canvas2D sky or 32×16 headless `DataTexture`), and `bindWebGLRecovery` handles GPU context loss/restore cleanly.

---

## 2. Complete Shared Module API Reference

Every identifier below is verified directly against the live ES modules in [`../js/`](../js/).

### 2.1 `js/three-realism-suite.js` (All 40 Exports)

Primary entry point for all GamesPark 3D games. Consolidates v1 cinema/realism helpers and v2 photorealism factories into one offline import.

#### Re-Exported Primitives (18 Exports)

| Source Module | Re-Exported Identifiers |
| :--- | :--- |
| [`../js/three-realism.js`](../js/three-realism.js) | `THREE`, `getQualityProfile`, `PerlinNoise2D`, `SplineRoad`, `RallySuspension4W`, `createPlanarReflector`, `createAtmosphericSkyDome`, `createVolumetricCloudLayer`, `createWindScarf`, `applyWindShader` |
| [`../js/three-cinema.js`](../js/three-cinema.js) | `createCinemaRenderer`, `bindWebGLRecovery`, `getRendererStats`, `createContactShadowDecal`, `createEmissiveHalo`, `createVolumetricBeam`, `createFxToggleHud`, `createLicensePlateTexture` |

#### Suite Constants & Preset Registries (6 Exports)

| Export | Exact Frozen Values |
| :--- | :--- |
| `PBR_PRESET_NAMES` | `'asphalt-worn'`, `'asphalt-gp'`, `'dirt-ruts'`, `'wood-counter'`, `'wood-polished'`, `'sandstone'`, `'brick-wall'`, `'cobble-wet'`, `'clearcoat-paint'`, `'chrome-metal'`, `'carbon-weave'`, `'rubber-tire'`, `'rubber-slick'`, `'plush-fabric'`, `'terracotta'` *(15 presets)* |
| `BIOME_PRESET_NAMES` | `'alpine-gold'`, `'toy-morning'`, `'toy-garden'`, `'toy-midnight'`, `'autumn-uk'`, `'california-sunset'`, `'tuscan-gp'`, `'wet-twilight'`, `'ladakh-pass'`, `'abyss-sanctum'` *(10 presets)* |
| `BOTANICAL_SPECIES_NAMES` | `'alpine-pine'`, `'autumn-birch'`, `'autumn-oak'`, `'tuscan-cypress'`, `'street-maple'` *(5 species; 3 bark sets: `pine-bark`, `birch-bark`, `oak-bark`)* |
| `PHOTOREAL_ROAD_STYLES` | `'alpine-asphalt'`, `'uk-autumn-tarmac'`, `'sf-city-asphalt'`, `'gp-circuit-tarmac'`, `'wet-gp-tarmac'` *(5 styles)* |
| `TERRAIN_BIOME_NAMES` | `'alpine'`, `'autumn-uk'`, `'california'`, `'tuscan-gp'`, `'ladakh-pass'`, `'abyss-sanctum'` *(6 biomes)* |
| `PHYSICAL_AUTO_KINDS` | `'clearcoat'`, `'glass'`, `'carbon'`, `'chrome'`, `'leather'` *(5 `MeshPhysicalMaterial` kinds)* |

#### Suite Factories & Pipeline Functions (16 Exports)

| Export | Signature & Key Options | Returns / Behavior |
| :--- | :--- | :--- |
| `createGaussianSobelPBR` | `(opts = {})` — `preset` (15 built-ins) or custom `draw(ctx, w, h, helpers)`, `size` (`512`), `repeatX`/`repeatY`, `anisotropy` (`8`), `smoothPasses` (`1–2`), `normalStrength`, `color`, `metalnessMap`, `seed` | `{ map, normalMap, roughnessMap, metalnessMap?, preset, size, dispose() }`. Smooths height field via 3×3 Gaussian before Sobel to prevent sparkling fireflies. |
| `buildBiomeHdriEnvironment` | `(renderer, scene, preset = 'alpine-gold', opts = {})` — `intensity`, `radius` (`220`), `skyVisible`, `clouds`, `cloudCount` (`48`), `cloudMinY`, `cloudMaxY`, `cloudSpread`, `windX`, `windZ`, `seed` | `{ skyDome, cloudLayer, sunDir, preset, envMap, isHdrEnvironment, fogColor, fogDensity, setPreset(name, blend), setIntensity(v), setSkyVisible(on), update(dt, camPos), dispose() }`. Bakes HDR PMREM sky clamped `<= 6.8` across all `10` `BIOME_PRESET_NAMES`. |
| `createShadowSunRig` | `(scene, qualityTier = 'high', opts = {})` — `renderer`, `preset`/`biome` (optional `BIOME_PRESETS` lighting defaults; explicit `opts.*` always override), `sunDir`, `sunColor`, `sunIntensity`, `hemiSky`, `hemiGround`, `hemiIntensity`, `ambientColor`, `ambientIntensity` (keep `<= 0.14`), `frustumRadius` (`40`), `lookAhead` (`8`), `bias`, `normalBias`, `radius` | `{ dirLight, hemiLight, ambientLight, sunDir, updateTarget(worldPos, forwardVec, frustumRadius), setEnabled(on), setQuality(tier), setColors(cfg), setSunDir(dir), getShadowMapSize(), getShadowType(), isEnabled(), dispose() }`. Texel-snapped `PCFSoftShadowMap` (`2048`/`1024`/`512`). |
| `createDirectionalPlanarManager` | `(renderer, qualityTier = 'high')` | `{ addReflector(opts), update(scene, camera, playerPosOrS, signedDeltaFn, dt), setEnabled(on), setQuality(tier), resize(w, h), getCount(), getActiveCount(), isEnabled(), dispose() }`. `addReflector` accepts `id`, `meshOrGeo`, `width`, `height`, `planeY`, `position`, `rotation`, `isLargeWater`, `puddleShape`, `trackS`, `forwardRange` (`135`), `backRange` (`40`), `activePredicate`. |
| `createTireVfxPool` | `(scene, qualityTier = 'high')` | `{ group, emitPlume(x, y, z, vx, vy, vz, surfaceType, intensity), emitSkid(x, y, z, yaw, width, opacity, surfaceType, length), update(dt), setEnabled(on), setQuality(tier), clear(), getStats(), dispose() }`. Supports 8 surface types: `'dirt'`, `'wet'`, `'smoke'`, `'gravel'`, `'sparks'`, `'flour'`, `'petals'`, `'stars'`. |
| `createVolumetricHeadlightRig` | `(opts = {})` — `single`, `offsetX`, `height`, `z`, `pitch`, `toeIn`, `floorOffset`, `length` (`20.5`), `coreLength`, `spillLength`, `nearRadius`, `farRadius`, `color`, `coreColor`, `spillColor`, `intensity` | `{ group, beams, beamCount, setIntensity(val), setColors(cfg), getIntensity(), dispose() }`. Dual Fresnel cones + tapered ground `floorSpill`. |
| `createGroundedContactAo` | `(opts = {})` — `motorcycle` / `wheels` (`2` or `4`), `width`, `length`, `wheelBase`, `trackWidth`, `tireWidth`, `tireLength`, `wheelPositions`, `opacity`, `tireOpacity`, `groundOffset` | `{ group, chassisDecal, tireDecals, decalCount, updateGrounded(worldY, pitch, roll, steerAngle), setVisible(on), dispose() }`. Counter-rotates pitch/roll so footprints stay flush on uneven roads. |
| `createRealismPostPipeline` | `(renderer, scene, camera, opts = {})` — `tier`, `gradePreset` (`10` biome presets + `'neutral'`), `threshold`, `bloomStrength`, `bloomEnabled`, `motionEnabled`, `colorGradingEnabled`, `sunShaftsEnabled`, `ssaoEnabled`, `fxaaEnabled`, `pixelScale` (`0.0` default, `[0..16]`), `ssaoStrength` (`0.64`), `ssaoRadius` (`0.85`), `aerialStrength`, `aerialColor`, `aerialStart`, `aerialEnd` | `{ render(arg1, arg2, arg3), setSize(w, h, dpr), resize, setQuality(tier), setBloomEnabled, setMotionEnabled, setMotionBlurEnabled, setColorGradingEnabled, setSunShaftsEnabled, setSsaoEnabled, setFxaaEnabled, setPixelScale(scale), setAerialPerspective(cfg), setGradePreset(preset), recreateTargets(), getState(), getStatus(), dispose() }`. `getStatus` aliases `getState` and reports `pixelScale`. |
| `buildRealismAuditReport` | `(ctx = {})` — `fx`, `scene`/`sceneRoots`, `renderer`, `env`, `shadowRig`, `planarManager`, `tireVfx`, `suspension`, `headlightRig`, `postPipeline`, `getSurfaceBump`, `pbrSets` | Standardized 10-point audit object `{ engine, score, checks, ssaoActive, fxaaActive, depthTextureActive, physicalClearcoat, botanicalFoliage, splatTerrain }`. |
| `createBotanicalFoliageFactory` | `(opts = {})` — `size` (`512`), `anisotropy` (`4`), `sharedWindUniforms`, `windStrength` | `{ speciesNames, windUniforms, getBarkPBR(barkType), getFoliagePBR(species), buildTreeSpec(species, specOpts), updateWind(dt), dispose() }`. Each tree spec returns `{ species, barkType, height, trunkGeo, trunkMat, canopyGeo, canopyMat, windUniforms, contactAoRadius, dispose() }`. |
| `createRoadsideUndergrowthAssets` | `(biome = 'alpine', opts = {})` — `biome` (`'alpine'`, `'autumn-uk'`, `'california'`, `'tuscan-gp'`, `'ladakh-pass'`, `'abyss-sanctum'`), `size` (`512`), `sharedWindUniforms`, `windStrength`, `grassWidth`, `grassHeight`, `scatterSize` | `{ biome, grassGeo, grassMat, scatterGeo, scatterMat, rockGeo, rockMat, windUniforms, dispose() }`. |
| `createPhotorealRoadPBR` | `(style = 'alpine-asphalt', opts = {})` — `size` (`512`), `repeatX` (`1`), `repeatY` (`1`), `anisotropy` (`8`), `markings` (`true`), `seed` | `{ map, normalMap, roughnessMap, style, size, dispose() }`. Coarse basalt grain, tire wear tracks, tar cracks, shoulders, chipped markings. |
| `createBiomeSplatTerrain` | `(biome = 'alpine', opts = {})` — `size` (`512`), `uvScale`, `cliffUvScale`, `slopeStart`, `slopeEnd`, `peakHeightStart`, `peakHeightEnd`, `normalStrength`, `roughness` (`0.92–0.98`), `vertexColors`, `side` | Patched `THREE.MeshStandardMaterial` across all `6` `TERRAIN_BIOME_NAMES` with `material.splatUniforms`, `material.applyToMesh(mesh)`, `material.userData._splatTerrain = true`, and managed texture `dispose()`. |
| `createPhysicalAutoMaterial` | `(opts = {})` — `kind` (`'clearcoat'`, `'glass'`, `'carbon'`, `'chrome'`, `'leather'`), `color`, `map`, `normalMap`, `roughnessMap`, `roughness`, `metalness`, `clearcoat`, `clearcoatRoughness`, `ior`, `opacity`, `envMapIntensity`, `emissive`, `emissiveIntensity` | `THREE.MeshPhysicalMaterial` tagged with `userData._physicalAutoMaterial = kind` using cached micro-flake/carbon/chrome/leather PBR maps. |
| `createDetailedWheelAssembly` | `(opts = {})` — `radius` (`0.34`), `width`, `spokes` (`3–24`, wire spokes `>= 12`), `tireStyle` (`'street'`, `'slick'`, `'knobby'`), `rimColor`, `caliperColor`, `hasRotor` (`true`), `side` (`'left' | 'right'`) | `{ wheelGroup, spinGroup, caliperMesh, rotorMesh, tireMesh, rimMesh, radius, width, setSpin(angleRad), dispose() }`. Spins tire/rim/rotor while brake caliper stays stationary. |
| `createPhotorealRiderRig` | `(opts = {})` — `style` (`'classic'`, `'outlaw'`, `'gp'`), `suitColor`, `accentColor`, `helmetColor`, `visorColor`, `bootColor`, `gloveColor`, `number` | `{ group, pelvisGroup, torsoGroup, headGroup, helmetMesh, visorMesh, leftArm, rightArm, leftLeg, rightLeg, style, setPose({ lean, tuck, steer, punchSide, punchAmt, kickSide, kickAmt, kneeOut }), dispose() }`. |

#### Additive `v2.1` Extensions (`'ladakh-pass'`, `'abyss-sanctum'`, & `setPixelScale()`)

All additions preserve 100% backwards compatibility across the `40` exported symbols and all existing games:

| Extension | Target Subsystems | Tuned Parameters & Shipped Usage |
| :--- | :--- | :--- |
| **`'ladakh-pass'`** | `BIOME_PRESET_NAMES` (`10`), `TERRAIN_BIOME_NAMES` (`6`), `GRADE_PRESETS`, `createRoadsideUndergrowthAssets`, `createShadowSunRig` | High-altitude Himalayan daylight: cobalt zenith (`#0b2e75`), thin-air horizon (`#d9ecfa`), `36°` sun (`[-0.39, 0.59, -0.71]`), `fogColor: 0xb9d2ec`, `fogDensity: 0.00115`, `ambientIntensity: 0.12`, grade `shadowLift: 0.015`, aerial haze `64–340 m`, 4-layer matte gravel/soil/granite/snow terrain (`roughness: 0.95`). Powers `#40 Ladakh Rider` & `#43 Apex Climb 3D` (`arctic-ridge`). |
| **`'abyss-sanctum'`** | `BIOME_PRESET_NAMES` (`10`), `TERRAIN_BIOME_NAMES` (`6`), `GRADE_PRESETS`, `createRoadsideUndergrowthAssets`, `createShadowSunRig` | Subterranean obsidian cavern: deep slate-teal vault (`#071422` → `#0e2b3d`), cool cyan-emerald key (`0x7ef2e2`), `fogColor: 0x0b2435`, `fogDensity: 0.0042`, `ambientIntensity: 0.13`, grade `shadowLift: 0.028`, tight cavernous aerial mist `22–155 m`, matte limestone/granite/bioluminescent-gravel splat terrain (`roughness: 0.93`). Powers `#42 Kiro: The Chosen Soul` Stage 2 (`Abyss Sanctum`). |
| **`uPixelScale` / `setPixelScale(scale)`** | `POST_FXAA_FRAG`, `createRealismPostPipeline` (`opts.pixelScale`, `render({ pixelScale })`, `setPixelScale`, `getState` / `getStatus`) | Default `0.0` runs untouched Subpixel FXAA 3.11 photorealism; setting `scale > 0.5` (clamped `[0, 16]`) quantizes post-ACES/SSAO/bloom `ldrRT` output into crisp retro pixel blocks via `uResolution`. Powers `#41 Skyfront Tomcat`'s opt-in `#fx-retro-pixel` toggle (`2.6` on / `0.0` off). |

---

### 2.2 `js/three-realism.js` (19 Exports)

Core 3D procedural geometry, spline road, terrain splatting, water simulation, wind, cloth, IK, and suspension primitives (re-exported selectively by `three-realism-suite.js`).

| Export | Type | Role & Key Signature |
| :--- | :--- | :--- |
| `THREE` | Re-export | Offline Three.js r170 ES module (`js/vendor/three.module.min.mjs`). |
| `getQualityProfile` | Re-export | Reads live `window.GamesParkGraphics.getProfile()` tier budget. |
| `PerlinNoise2D` | Class | `new PerlinNoise2D(seed)` → `noise2D(x, z)`, `fbm2D(x, z, octaves, lacunarity, gain)`, `ridge2D(x, z, octaves, lacunarity, gain)`. |
| `SplineRoad` | Class | `new SplineRoad({ seed, width, curveAmp, elevAmp, closed, points, xFn, yFn, zFn })` → `sampleAt(dist, out)` & `nearestSample(wx, wz, hintDist, out)` with golden-section + Newton refinement. |
| `PoissonDisk2D` | Class | Deterministic Bridson Poisson-disk 2D scatter (`new PoissonDisk2D(opts).generate()`, `PoissonDisk2D.sample(opts)`). |
| `createTerrainLayerTextures` | Function | `(size = 256)` → `{ mud, grass, rock }` procedural albedo/normal/roughness sets. |
| `createSplatTerrainMaterial` | Function | `(textures, opts)` → custom mud/grass/rock triplanar splat shader material with headlight projection uniforms. |
| `buildSplatChunkGeometry` | Function | `(opts)` → builds or updates reusable spline-aligned terrain `BufferGeometry` with rut profiles & wetness attributes. |
| `createPlanarReflector` | Function | `(renderer, opts)` → low-level oblique-clipped mirror camera + `WebGLRenderTarget` (`update(scene, camera, hideList, planeY)`, `resize`, `setEnabled`, `dispose`). |
| `WaterRippleGrid` | Class | 2D shallow-water heightfield wave simulator (`step`, `drop`, `getHeight`, `updateTexture`) for interactive puddles/lakes. |
| `createWaterShaderMaterial` | Function | `(opts)` → animated Fresnel water shader combining `WaterRippleGrid` ripples + planar reflection texture. |
| `applyWindShader` | Function | `(material, opts)` → injects GPU vertex wind sway (`onBeforeCompile`) supporting `InstancedMesh` and shared `uTime` uniforms. |
| `createAtmosphericSkyDome` | Function | `(renderer, preset = 'rainy-forest', opts)` → Rayleigh/Mie sky dome + PMREM IBL generator. |
| `createVolumetricCloudLayer` | Function | `(opts)` → instanced drifting soft-lit 3D cloud deck (`update(dt, camPos, windShift)`, `setVisible`, `dispose`). |
| `createSelectiveBloomPass` | Function | `(renderer, opts)` → legacy standalone selective bloom post pass (superseded for v2 builds by `createRealismPostPipeline`). |
| `RallySuspension4W` | Class | 240 Hz sub-stepped 4-wheel spring/damper chassis physics (`mass`, `springStiffness`, `damping`, `maxTravel`, `brakeDiveGain`, `accelSquatGain`, `cornerRollGain`) computing live `heave`, `pitch`, `roll`, and per-wheel `compressions`. |
| `solveTwoBoneIK` | Function | `(rootPos, targetPos, poleVec, len1, len2, out)` → zero-allocation analytical 3D two-bone IK solver for limbs/suspensions. |
| `createWindScarf` | Function | `(opts)` → Verlet cloth ribbon mesh (`segments`, `length`, `width`, `windGain`, `substepDt`) updated in world/local space. |
| `WorldChunkStreamer` | Class | Fixed-slot ring-buffer streaming manager (`slotCount`, `chunkLen`, `behindSlots`, `buildChunk`, `onRecycle`) for infinite spline worlds without runtime GC churn. |

---

### 2.3 `js/three-cinema.js` (20 Exports)

Lightweight cinema renderer bootstrap, recovery, sprites, decals, rain, signage, and live FX HUD utilities.

| Export | Type | Role & Key Signature |
| :--- | :--- | :--- |
| `THREE` | Re-export | Offline Three.js r170 ES module. |
| `getQualityProfile` | Function | Returns live `GamesParkGraphics` quality profile (or `high` default). |
| `createCinemaRenderer` | Function | `(canvas, opts)` → `WebGLRenderer` configured with `SRGBColorSpace`, `ACESFilmicToneMapping`, `PCFSoftShadowMap`, `powerPreference: 'high-performance'`, and tier-capped DPR. |
| `bindWebGLRecovery` | Function | `(canvas, onLost, onRestored)` → binds `webglcontextlost` (`preventDefault`) & `webglcontextrestored`; returns unsubscribe fn. |
| `getRendererStats` | Function | `(renderer)` → `{ calls, triangles, geometries, textures }`. |
| `createProceduralPBR` | Function | `(kind = 'asphalt-wet', size = 256, repeatX = 1, repeatY = 1)` → Canvas2D + Sobel PBR maps (`'asphalt-wet'`, `'asphalt-dhaka'`, `'mud-trail'`, `'dhaka-brick'`, `'bark'`, `'metal-weathered'`). |
| `createNightHdriDome` | Function | `(renderer, preset = 'night-highway')` → equirectangular PMREM night environment (`'night-highway'`, `'rainy-forest'`, `'dhaka-monsoon'`). |
| `createContactShadowDecal` | Function | `(width = 2.2, length = 4.5, opacity = 0.86)` → polygon-offset radial AO decal mesh. |
| `getGlowSpriteTexture` | Function | Returns cached 128×128 radial white glow `CanvasTexture`. |
| `createEmissiveHalo` | Function | `(color, scale, opacity)` → additive `THREE.Sprite` light halo. |
| `createUnderglowDecal` | Function | `(color, width, length, opacity)` → zero-PointLight additive ground neon decal. |
| `createWetReflectionStreak` | Function | `(color, width, length, opacity)` → fake-planar wet reflection streak decal for dense traffic corridors. |
| `createVolumetricBeam` | Function | `(color, length, radius, opacity)` → single-cone analytical Fresnel volumetric beam. |
| `createRainSystem` | Function | `(maxCount = 700, box)` → single-draw-call `THREE.LineSegments` GPU rain (`setRatio`, `update`, `dispose`). |
| `createScreenFxOverlay` | Function | `(container, opts)` → lightweight 2D overlay canvas for speed streaks, windshield droplets, and color wash (`resize`, `render`, `dispose`). |
| `SpringSuspension` | Class | Lightweight analytical spring-damper roll/pitch/heave solver (`update(dt, { steer, accel, brake, bump, enabled })`). |
| `createLicensePlateTexture` | Function | `(text = 'MEGH 07', bg, fg, accent)` → crisp 256×64 sRGB license plate texture (`SHIHAB 07`, `MHS 07`, etc.). |
| `createBanglaSignTexture` | Function | `(title, sub, bg, borderColor, textColor)` → 512×160 Bangla/English roadside signboard texture. |
| `createWheelTextures` | Function | `()` → `{ crisp, blurred }` 128×128 spoke-wheel textures for lightweight traffic cars. |
| `createFxToggleHud` | Function | `(container, layers, onToggle)` → collapsible `FX Layers (N/N)` drawer with `All ON (After)` / `Blocky (Before)` buttons (`setAll`, `getState`, `setOpen`, `dispose`). |

---

### 2.4 `js/gfx-2d-realism.js`, `js/gfx-2d.js`, and `js/folio-fx.js`

#### `js/gfx-2d-realism.js` (16 Direct Exports + `export * from './gfx-2d.js'`)

| Export | Role & Parameters |
| :--- | :--- |
| `MATERIAL_KINDS` | Frozen array: `['stone', 'brick', 'wood', 'bark', 'metal', 'wet-asphalt', 'snow', 'sand', 'moss']` |
| `SKY_PRESETS` | Frozen array: `['sunset', 'twilight', 'storm', 'noir', 'arctic']` |
| `perlin1D` / `fbm1D` | `(x, seed)` / `(x, octaves, seed, lacunarity, gain)` — deterministic seeded 1D Perlin & fBm noise in `[-1, 1]`. |
| `poissonScatter1D` | `(minX, maxX, minDist, seed)` — blue-noise 1D prop spacing with zero crowding. |
| `createMaterialPattern` | `(ctx, kind = 'stone', opts)` — cached procedural beveled/textured `CanvasPattern` tiles (`32–256px`). |
| `drawPerlinSplatMountains` | `(ctx, w, h, scrollX, opts)` — 1–4 parallax layers with elevation snowline, slope cliff shadows, rim highlights, and atmospheric haze (`alpine`, `sunset`, `twilight`, `storm`, `noir`, `arctic`). |
| `drawGodRays` | `(ctx, w, h, sunX, sunY, opts)` — additive swaying crepuscular light shafts. |
| `drawAtmosphericSky` | `(ctx, w, h, preset, time, opts)` — multi-stop sky gradient, twinkling stars, polar aurora, Mie sun halo, drifting 3-tone clouds, and god rays. |
| `drawWindFoliage` | `(ctx, items, time, windStrength)` — gust-animated `grass`, `reed`, `tree`, `banner`, and bush silhouettes with contact shadows. |
| `drawLiveWaterReflection` | `(ctx, sourceCanvas, waterY, waterH, time, opts)` — vertically flipped live scanline-rippled water reflection + Fresnel gradient + shoreline shimmer. |
| `solve2DLimbIK` | `(hipX, hipY, footX, footY, upperLen, lowerLen, bendDir)` — analytical 2-bone 2D limb IK returning knee/foot coordinates and joint angles. |
| `create2DClothRibbon` | `(segments, segLen, opts)` — Verlet cloth ribbon (`reset`, `update(dt, anchorX, anchorY, windX, gravity)`, `draw(ctx, style)`). |
| `drawMotionAfterimage` | `(ctx, drawFn, trail, opts)` — velocity ghosting trail respecting `GamesParkGraphics.motionBlur`. |
| `drawUnderglowPool` | `(ctx, x, y, rx, ry, color, alpha)` — dual-pass additive radial glow pool using pre-baked `getGlowSprite`. |
| `create2DFxDrawer` | `(container, layers, onToggle, opts)` — collapsible 2D `FX Layers` drawer with `All ON (After)` / `Classic (Before)`. |

#### `js/gfx-2d.js` (12 Exports)

| Export | Role |
| :--- | :--- |
| `getQualityProfile`, `getEffectiveDpr`, `onQualityChange` | Quality tier lookup, DPR capping, and live mode change subscription. |
| `getGlowSprite`, `drawGlow` | Pre-baked radial glow sprite cache replacing costly `ctx.shadowBlur`. |
| `drawContactShadow` | Soft elliptical grounding shadow under 2D actors and props. |
| `drawVolumetricBeam` | Additive tapered volumetric light beam (`x1, y1, x2, y2, spreadEnd, color, alpha`). |
| `drawBatchedRain` | Single-`stroke()` batched rain streak renderer. |
| `drawCinematicGrade` | Delegates to `window.GamesParkGraphics.drawCinematicGrade(ctx, w, h, preset)`. |
| `getAsphaltPattern`, `drawWetPuddleReflection`, `drawSpeedLines` | Procedural wet/dry asphalt `CanvasPattern`, clipped glossy puddle reflection ellipse, and radial speed streaks. |

#### `js/folio-fx.js` (4 Exports — WebGL2 Atmospheric Shader Overlays)

| Export | Role & Details |
| :--- | :--- |
| `FOLIO_EFFECTS` / `FOLIO_EFFECT_IDS` | 8 procedural WebGL2 fragment-shader atmospheres: `'downpour'`, `'neon-fog'`, `'boreal'`, `'abyssal'`, `'obsidian'`, `'starforge'`, `'tidepool'`, `'cometfall'`. |
| `createFolioLens` | `(canvas, sourceOrId, opts)` → full-screen triangle WebGL2 renderer (`draw(dt)`, `walk(nx, ny)`, `action()`, `setAction(next)`, `dispose()`). |
| `mountFolioEffect` | `(container, id, opts)` → self-managing overlay respecting `prefers-reduced-motion`, `visibilitychange`, WebGL context loss, and `GamesParkGraphics` tier budgets (`ultra`/`high`: `30 FPS`, `720px`; `medium`: `18 FPS`, `420px`; `eco`: auto-disabled). |

---

## 3. VFX Architecture & Zero-GC Pooling Guide

Real-time WebGL games at `60 FPS` cannot allocate `THREE.Mesh`, `THREE.Vector3`, or `THREE.Matrix4` objects inside `requestAnimationFrame`. GamesPark enforces **pre-allocated Structure-of-Arrays (SOA) instanced pools**.

### 3.1 Multi-Surface Tire Plumes & Ring-Buffered Skidmarks (`createTireVfxPool`)

- **3 Draw Calls Total** regardless of particle count:
  1. `plumePool`: `InstancedMesh` (`MAX_PLUMES = 360`) of 3-axis ortho-star cards with custom `aTint` (`InstancedBufferAttribute`, `DynamicDrawUsage`), soft multi-lobe puff texture, exponential drag, vertical rise/gravity, ease-out scale growth, and `O(1)` swap-remove retirement.
  2. `sparkPool`: `InstancedMesh` (`MAX_ADDITIVE = 144`) of velocity-aligned crossed streak cards (`AdditiveBlending`) with ground bounce restitution.
  3. `skidPool`: `InstancedMesh` (`MAX_SKIDS = 320`) polygon-offset dual-tread decals managed as a zero-allocation circular ring buffer (`ringHead`) fading gracefully during the final `28%` of lifetime.
- **8 Built-In Surface Profiles:**

| Surface Key | Plume Palette | Physics Profile | Blending | Skidmark Lifetime |
| :--- | :--- | :--- | :--- | :---: |
| `'dirt'` | Terracotta / ochre (`0xd99a5d` → `0xe6c190`) | Rising dusty cloud (`rise: 1.7`) | Normal | `16s` |
| `'wet'` | Aqua / white spray (`0xeafcff` → `0x8adce8`) | Ballistic falling droplets (`rise: -4.8`, `stretchY: 1.36`) | Normal | `11s` |
| `'smoke'` | Dense white/grey rubber (`0xf2f5f8` → `0x9aa4b0`) | Wide expanding drift cloud (`s1: 2.35`, `rise: 1.95`) | Normal | `20s` |
| `'gravel'` | Warm limestone/pebble (`0xb4aa9c` → `0xa89f92`) | Heavy falling grit (`rise: -3.2`) | Normal | `14s` |
| `'sparks'` | White-gold → hot ember (`0xfff2a8` → `0xff3b08`) | Velocity-aligned gravity arcs (`rise: -16.5`) with floor bounce | Additive | `14s` |
| `'flour'` | Bright kitchen flour (`0xfffefb` → `0xe4ddd0`) | High-drag billow (`drag: 3.0`, `rise: 0.85`) | Normal | `16s` |
| `'petals'` | Cherry/floral petals (`0xff8cb8`, `0xffd262`, `0xc49eff`) | Fluttering slow fall (`rise: -1.65`, `stretchY: 0.62`) | Normal | `12s` |
| `'stars'` | Toy-room sparkle (`0xfff08a`, `0x8beeff`, `0xf7a8ff`) | Rising glitter (`rise: 1.45`) | Additive | `14s` |

### 3.2 6-DOF Destructible Debris Pools

Breakable roadside fences, stone walls, traffic cones, crates, and barricades (as used in `horizon-autumn-gt`, `micro-turbo-gp`, and `fury-gauntlet`) follow one shared zero-GC pattern:

- Pre-allocate `InstancedMesh` shard pools (`64–180` instances) with SOA typed arrays: position `(x, y, z)`, linear velocity `(vx, vy, vz)`, Euler/quaternion spin `(rx, ry, rz, wx, wy, wz)`, scale, and `age / life`.
- On collision, hide the intact static prop instance (scale-0 matrix) and spawn `4–10` debris shards inheriting `0.55×–1.15×` vehicle impulse + random upward kick and angular tumble.
- Integrate gravity (`-18` to `-22 m/s²`), clamp ground contact (`y >= groundY + halfH`) with restitution (`0.32–0.45`) and friction damping, and zero-scale expired shards without allocating objects.

### 3.3 Combat VFX Pools (Tracers, Shells, Explosions, Shockwaves)

Reference architecture in [`../games/fury-gauntlet/js/vfx.js`](../games/fury-gauntlet/js/vfx.js):

- Pre-allocates 11 dedicated `InstancedMesh` pools scaled by quality tier (`ultra: 1.0`, `high: 0.78`, `medium: 0.52`, `eco: 0.28`): `tracers (96)`, `muzzles (48)`, `shells (96)`, `fire (260)`, `smoke (220)`, `dust (180)`, `tirePlumes (360)`, `skidMarks (288)`, `sparks (280)`, `nitro (120)`, and expanding ground `shockwaves (28)`.
- All scratch transforms (`_vPos`, `_vScale`, `_qRot`, `_m4`, `_cTmp`) are hoisted at module/factory scope so hot `update(dt)` loops generate **0 B/frame** of heap garbage.

### 3.4 Verlet Cloth & Camera Lens Droplets

- **3D Cloth (`createWindScarf`):** Verlet point-mass strip anchored to a rider collar, flagpole, or antenna (`segments: 12`, `substepDt: 1/90`, `iterations: 5`) driven by apparent wind vector (`-vehicleVelocity + ambientWind`).
- **Camera Lens Splash (`#lens-droplets` / `createScreenFxOverlay`):** Lightweight 2D overlay canvas mounted over `#game-canvas` (`pointer-events: none`) rendering refractive water beads and gravity trails when driving through rivers, puddles, or monsoon rain.

### 3.5 Standardized `FX Layers (8/8)` Live Toggle Drawer

Every flagship 3D game mounts `createFxToggleHud(anchor, FX_LAYERS, onToggle)` with 8 standardized toggle layers so players and reviewers can inspect individual passes or click **`All ON (After)`** vs. **`Blocky (Before)`**:

| # | Layer ID | Typical Label | Connected Subsystems |
| :-: | :--- | :--- | :--- |
| 1 | `pbr` | `1. PBR Normal + Roughness` | Toggles normal/roughness maps across terrain, roads, and vehicles |
| 2 | `sky` | `2. HDRI Sky + Clouds` | `env.setSkyVisible(on)` + scene fog toggle |
| 3 | `shadows` | `3. Soft Shadows + AO` | `shadowRig.setEnabled(on)` + `postPipeline.setSsaoEnabled(on)` + Contact AO decals |
| 4 | `water` | `4. Planar Reflections` | `planarManager.setEnabled(on)` |
| 5 | `dust` | `5. Tire Plumes + Skids` | `tireVfx.setEnabled(on)` |
| 6 | `volumetric` | `6. Volumetric Lights` | `headlightRig.setIntensity(...)` + track light shafts |
| 7 | `bloom` | `7. HDR Bloom + Shafts` | `postPipeline.setBloomEnabled(on)` + `setSunShaftsEnabled(on)` |
| 8 | `motion` | `8. Motion Blur + Grade` | `postPipeline.setMotionEnabled(on)` + `setColorGradingEnabled(on)` |

### 3.6 Camera-First Craft Patterns (`Worn Edges`, Low-Sun / Blue-Hour, `Handheld Camera`)

To prevent sterile "plastic CG" output in every new 3D game (`#47+`), combine the shared v2 suite with these concrete scene-craft recipes:

- **Procedural `Worn Edges` & Patina in Canvas/Sobel PBR Builders:**
  - When authoring custom textures or wrapping `createGaussianSobelPBR`, paint darker grime/AO occlusion strips along panel borders, window sills, baseboards, and wheel-arch seams (`rgba(18,16,14,0.22–0.38)`), scatter subtle metallic/primer edge-chipping ticks along bevels and roof trim, and raise roughness locally (`+0.12–0.24`) over dust/rust/scuff patches while keeping untouched paint clearcoated (`clearcoat: 1.0`).
  - Use world-space or `repeatY: 1` detail breakup on large floors, concrete pads, and walls so repeating crack/plaster tiling never betrays procedural synthesis.
- **Raking `Low Sun, Long Shadows` & `Blue Hour` Warm/Cool Lighting Split:**
  - Position primary outdoor directional suns at grazing raking elevations (`14°–28°`) so buildings, trees, wheels, and curbs cast long, readable soft shadows across normal-mapped surfaces (`ambientIntensity <= 0.14`).
  - In twilight, night, or `Blue Hour` stages (`'abyss-sanctum'`, `'wet-twilight'`), pair a cool cobalt/indigo sky & shadow fill (`shadowLift: 0.025–0.028`, zero crushed black!) with warm tungsten interior windows, amber sodium lamps, or glowing headlights (`#ffb84d`–`#ffd480`) reflected across wet planar ground.
- **Zero-Stall Invariant `PointLight`s & Single Boot Pre-Warm:**
  - Never add, remove, or toggle `.visible` on `THREE.PointLight` instances during active gameplay (changing `NUM_POINT_LIGHTS` forces Three.js to recompile every lit shader mid-frame, causing multi-second frame freezes). Keep dynamic explosion/muzzle/flash `PointLight`s permanently attached to `scene` with `visible = true` and modulate `.intensity = 0` when idle, running a single warm-up `renderer.compile(scene, camera)` + 1 warm-up `postPipeline.render(...)` at boot.
- **Organic `Handheld Camera` Presence Rig:**
  - Drive follow cameras through critically damped springs (`1 - Math.exp(-stiffness * dt)`) rather than hard position copies, adding subtle dual-sine handheld breathing (`Math.sin(t * 1.7) * 0.014`, `Math.cos(t * 2.3) * 0.010`), subtle Dutch roll proportional to lateral velocity/banking (`±0.015–0.045 rad`), dynamic boost FOV kick (`+3°–6°`), and decaying trauma shake on impacts/explosions/landings—while verifying 100% unobstructed camera corridors across all corners of the playfield.

---

## 4. 60 FPS Performance & WebGL Stability Budgets

Every GamesPark game must hold **`55–60 FPS`** on desktop and smooth mobile frame pacing across phones and tablets with **`gl.getError() === 0`**.

| Budget Category | Hard Limit / Rule | Implementation Pattern |
| :--- | :--- | :--- |
| **Draw Calls per Frame** | **`<= 600` draws/frame** (target `150–450`) | Use `InstancedMesh` for foliage, barriers, buildings, streetlights, and particles; statically merge non-moving track props by material. |
| **Static Material Batching & Mirrored Winding** | Zero inside-out meshes after merging | Group static meshes by `${material.uuid}\|${castShadow ? 1 : 0}\|${receiveShadow ? 1 : 0}`. When baking `mesh.matrixWorld` into a merged `BufferGeometry`, check `matrix.determinant() < 0` and swap triangle indices `(i1, i2)` (flip winding) so negative-scaled mirrored parts keep outward normals and `FrontSide` culling. |
| **Hero & AI Shadow-Caster Budget** | **`<= 14` shadow casters** per hero vehicle; **nearest 2–3 AI** only | Merge static hero bodywork panels per material (`batchBodyMeshesByMaterial`); dynamically toggle `castShadow` on only the nearest 2–3 rival vehicles each frame while keeping `createGroundedContactAo` visible on all rivals. |
| **Directional Planar Reflections** | **`<= 1` active mirror pass/frame** | Use `createDirectionalPlanarManager` with frustum + forward/back range culling and `eco` auto-off. Never render multiple offscreen reflections simultaneously every frame. |
| **Shader Compile & `glErr === 0`** | Zero mid-frame stalls; `gl.getError() === 0` | Avoid mutating `material.defines` or recreating `ShaderMaterial` pipelines during gameplay; keep `customProgramCacheKey` stable; pre-warm materials during initialization rather than calling `renderer.compile` mid-race; wire `bindWebGLRecovery`. |
| **Hot-Loop Allocations** | `0` per-frame `new THREE.*` or `Array` churn | Hoist scratch `Vector3`, `Quaternion`, `Matrix4`, `Euler`, and `Color` instances outside `tick(dt)`. |

### `window.GamesParkGraphics` Quality Tier Scaling Matrix

Defined in [`../js/pwa-install.js`](../js/pwa-install.js) and consumed by `getQualityProfile()` across all 3D and 2D engines:

| Property | `ultra` | `high` *(default)* | `medium` | `eco` *(Anti-Lag)* |
| :--- | :---: | :---: | :---: | :---: |
| **DPR Cap (`dprCap`)** | `2.0` | `1.5` | `1.2` | `1.0` |
| **Shadow Map (`createShadowSunRig`)** | `2048×2048` | `2048×2048` | `1024×1024` | `512×512` *(legacy `cinema`: `0`)* |
| **Depth SSAO Taps** | `8` | `8` | `5` | `0` *(off)* |
| **Motion Blur Taps** | `8` | `8` | `5` | `5` *(or disabled)* |
| **Bloom Resolution Scale** | `0.30×` | `0.30×` | `0.24×` | `0.20×` |
| **Planar Reflector RT (Water / Puddle)** | `384` / `256` | `384` / `256` | `256` / `192` | `0` *(Fresnel sky fallback)* |
| **Tire VFX Pool Cap Scale** | `1.00×` | `0.82×` | `0.56×` | `0.30×` |
| **Folio WebGL2 Overlay** | `30 FPS`, `720px` | `30 FPS`, `720px` | `18 FPS`, `420px` | Disabled |
| **Auto FPS Governor (`createFpsGovernor`)** | Steps down automatically via `stepDownAuto()` if sustained frame time lags | Active | Active | Floor tier |

---

## 5. Procedural Web Audio Synthesis Architecture

GamesPark ships **zero external MP3/OGG/WAV audio downloads** for gameplay engines. Every engine roar, exhaust crackle, tire screech, river splash, gunshot, siren, and crowd swell is synthesized live via the browser's **Web Audio API** for instant offline loading and continuous physics coupling.

### Reference Engine & Environment Audio Graph

Modelled after [`../games/horizon-autumn-gt/js/audio.js`](../games/horizon-autumn-gt/js/audio.js) and shared across the 3D driving/racing suite:

1. **Master Dynamics Bus:** `mixBus (GainNode)` → `DynamicsCompressorNode` (`threshold: -12 dB`, `knee: 15`, `ratio: 5.5`, `attack: 0.004s`, `release: 0.14s`) → `masterGain` → `ctx.destination`. Prevents clipping when engine redline, tire squeal, impacts, and boost stack simultaneously.
2. **Multi-Oscillator RPM Engine Bank:**
   - Dual detuned `sawtooth` cylinder banks (`bankAOsc`, `bankBOsc` tuned by per-vehicle harmonic ratios—e.g. V8 `1.504`, V10 `1.252`, inline-4 `1.335`, flat-6 `1.498`, superbike inline-4/V4) + `triangle` sub-octave (`0.5×`) + upper harmonic sawtooth (`2.0×–2.5×`).
   - Low-frequency sine `rumbleLfo` modulating idle lope; asymmetric `WaveShaperNode` exhaust curve (`createGtExhaustCurve`) feeding an RPM-tracking lowpass `exhaustFilter` (`cutoffBase + rpm * cutoffSpan`) and parallel bandpass `intakeFilter`.
3. **Turbo, Wastegate & Overrun Crackles:**
   - High-frequency pitched sine/triangle `turboOsc` tracking boost pressure; sudden throttle lift (`prevThrottle - throttle > 0.35`) triggers modulated bandpass noise **wastegate flutter** and short randomized lowpass-pop **exhaust overrun crackles** with cooldown guards.
4. **Surface-Coupled Tire, Gravel & Water Layers:**
   - Pre-generated looping pink noise (`createPinkNoiseBuffer`) and bursty pebble noise (`createGravelNoiseBuffer`) buffers avoid per-frame noise allocation.
   - **Asphalt Drift:** dual detuned resonant oscillators + bandpass pink noise scaled by lateral slip angle and speed.
   - **Gravel / Dirt:** bandpass bursty gravel noise scaled by wheel speed and off-road contact weight.
   - **Water Splash / Wakes:** dual bandpass + lowpass filtered pink noise modulated by water depth, plus transient splash whooshes on entry.
   - **Impacts, Weapons & Sirens:** one-shot pitched sine/triangle body thuds + filtered metallic crunch noise + cooldown-throttled collision/weapon triggers.
5. **iOS Safari & Mobile First-Gesture Unlock (Mandatory):**
   - Never construct or start an `AudioContext` at module load; lazily initialize inside `ensureContext()` invoked on the first user gesture (`pointerdown`, `touchstart`, or `keydown` on Start / Canvas).
   - Whenever `ctx.state === 'suspended'` and `!muted && !paused`, call `ctx.resume().catch(() => {})`.
   - Always ramp gain changes with `setTargetAtTime(target, now, 0.02–0.04)` (never hard `gain.value = 0` jumps) and suspend/mute cleanly on `document.visibilitychange === 'hidden'` and pause modal open.
