import {
  THREE,
  getQualityProfile,
  createCinemaRenderer,
  bindWebGLRecovery,
  getRendererStats,
  createFxToggleHud,
  buildBiomeHdriEnvironment,
  createShadowSunRig,
  createDirectionalPlanarManager,
  createTireVfxPool,
  createRealismPostPipeline,
  buildRealismAuditReport,
} from '../../../js/three-realism-suite.js';

import {
  AI_ROSTER,
  getLiveryById,
  createBikeMaterialLibrary,
  createSuperbikeRig,
} from './gp-bikes.js';
import { getCircuitConfig, createCircuit } from './gp-circuits.js';
import { createGpSimulation } from './gp-physics.js';
import { createGpAudio } from './audio.js';
import {
  PLAYER_RIDER,
  VALID_LIVERIES,
  VALID_CIRCUITS,
  VALID_CAMS,
  loadSave,
  savePrefs,
  recordRace,
  getCircuitBestLap,
  formatLapTime,
} from './storage.js';

const FX_LAYERS = Object.freeze([
  { id: 'pbr', label: '1. PBR Normal + Roughness', defaultOn: true },
  { id: 'sky', label: '2. HDRI Sky + Clouds', defaultOn: true },
  { id: 'shadows', label: '3. Soft Shadows + AO', defaultOn: true },
  { id: 'water', label: '4. Planar Reflections', defaultOn: true },
  { id: 'dust', label: '5. Tire Plumes + Skids', defaultOn: true },
  { id: 'volumetric', label: '6. Volumetric Lights', defaultOn: true },
  { id: 'bloom', label: '7. HDR Bloom + Shafts', defaultOn: true },
  { id: 'motion', label: '8. Motion Blur + Grade', defaultOn: true },
]);

const CAM_LABELS = Object.freeze({
  chase: 'CAM: CHASE',
  visor: 'CAM: VISOR',
  tank: 'CAM: TANK',
});

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function createMonsoonRainStreaks(count = 420) {
  const positions = new Float32Array(count * 6);
  const speeds = new Float32Array(count);
  let seed = 39099;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < count; i += 1) {
    const x = (rand() - 0.5) * 44;
    const y = rand() * 22;
    const z = (rand() - 0.5) * 58;
    speeds[i] = 24 + rand() * 14;
    const o = i * 6;
    positions[o] = x;
    positions[o + 1] = y;
    positions[o + 2] = z;
    positions[o + 3] = x - 0.14;
    positions[o + 4] = y - 1.05;
    positions[o + 5] = z + 0.32;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.LineBasicMaterial({
    color: 0xbce6ff,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.LineSegments(geo, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return {
    mesh,
    setVisible(on) {
      mesh.visible = Boolean(on);
    },
    update(dt, ax, ay, az, speedMs) {
      if (!mesh.visible) return;
      const arr = geo.attributes.position.array;
      const halfW = 22;
      const halfD = 29;
      for (let i = 0; i < count; i += 1) {
        const o = i * 6;
        let x = arr[o] - 1.1 * dt;
        let y = arr[o + 1] - speeds[i] * dt;
        let z = arr[o + 2] + speedMs * dt * 0.45;
        if (y < ay - 1) y = ay + 19 + (i % 5);
        if (x < ax - halfW) x += 44;
        else if (x > ax + halfW) x -= 44;
        if (z < az - halfD) z += 58;
        else if (z > az + halfD) z -= 58;
        arr[o] = x;
        arr[o + 1] = y;
        arr[o + 2] = z;
        arr[o + 3] = x - 0.14;
        arr[o + 4] = y - 1.05;
        arr[o + 5] = z + 0.32;
      }
      geo.attributes.position.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

export function createApexGpApp({ headless = false, renderer: customRenderer = null } = {}) {
  const hasBrowserDom =
    !headless &&
    typeof document !== 'undefined' &&
    Boolean(document.getElementById('game-canvas'));

  const canvas = hasBrowserDom ? document.getElementById('game-canvas') : null;
  const worldEl = hasBrowserDom ? document.getElementById('world') : null;
  const profile = getQualityProfile();
  const qualityTier = profile && profile.tier ? profile.tier : 'high';

  const save = loadSave();
  let selectedLiveryId = VALID_LIVERIES.includes(save.liveryId) ? save.liveryId : 'mhs-07';
  let selectedCircuitId = VALID_CIRCUITS.includes(save.circuitId)
    ? save.circuitId
    : 'mugello-tuscany';
  let selectedTcs = Number.isFinite(save.tcsLevel) ? clamp(save.tcsLevel, 0, 4) : 2;
  let selectedLine = save.racingLine !== false;
  let selectedLength = save.raceLength || '3';
  let camMode = VALID_CAMS.includes(save.camMode) ? save.camMode : 'chase';

  const fxState = {
    pbr: true,
    sky: true,
    shadows: true,
    water: true,
    dust: true,
    volumetric: true,
    bloom: true,
    motion: true,
  };

  let renderer = customRenderer || null;
  let unbindWebglRecovery = null;
  if (!renderer && canvas) {
    renderer = createCinemaRenderer(canvas, { exposure: 1.12 });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.14, 950);

  const initCircuitCfg = getCircuitConfig(selectedCircuitId);
  scene.fog = new THREE.FogExp2(initCircuitCfg.fogColor, initCircuitCfg.fogDensity);

  const biomeEnv = buildBiomeHdriEnvironment(renderer, scene, initCircuitCfg.biomePreset, {
    radius: 360,
    clouds: true,
    cloudCount: qualityTier === 'eco' ? 24 : 44,
    cloudMinY: 56,
    cloudMaxY: 112,
    cloudSpread: 360,
    seed: 3939,
  });

  const shadowRig = createShadowSunRig(scene, qualityTier, {
    renderer,
    sunDir: biomeEnv.sunDir,
    sunColor: initCircuitCfg.sunColor,
    sunIntensity: initCircuitCfg.sunIntensity,
    hemiSky: initCircuitCfg.hemiSky,
    hemiGround: initCircuitCfg.hemiGround,
    hemiIntensity: initCircuitCfg.hemiIntensity,
    ambientColor: initCircuitCfg.ambientColor,
    ambientIntensity: Math.min(initCircuitCfg.ambientIntensity, 0.14),
    frustumRadius: 34,
    lightDistance: 84,
    lookAhead: 12,
    minSunY: 0.34,
  });

  let planarManager = createDirectionalPlanarManager(renderer, qualityTier);
  const tireVfx = createTireVfxPool(scene, qualityTier);
  const postPipeline = createRealismPostPipeline(renderer, scene, camera, {
    tier: qualityTier,
    gradePreset: initCircuitCfg.gradePreset,
    bloomEnabled: true,
    motionEnabled: true,
    colorGradingEnabled: true,
    sunShaftsEnabled: true,
    ssaoEnabled: true,
    fxaaEnabled: true,
    ssaoStrength: 0.62,
    ssaoRadius: 0.82,
    aerialStrength: initCircuitCfg.aerialStrength ?? 0.22,
    aerialColor: initCircuitCfg.aerialColor ?? 0x9ab4cc,
    aerialStart: initCircuitCfg.aerialStart ?? 64,
    aerialEnd: initCircuitCfg.aerialEnd ?? 340,
    bloomStrength: initCircuitCfg.id === 'sepang-wet' ? 0.16 : 0.24,
  });

  const rainSystem = createMonsoonRainStreaks(qualityTier === 'eco' ? 220 : 420);
  scene.add(rainSystem.mesh);

  const bikeLib = createBikeMaterialLibrary(qualityTier);
  const playerRig = createSuperbikeRig({
    lib: bikeLib,
    livery: getLiveryById(selectedLiveryId),
    plateNumber: selectedLiveryId === 'mhs-07' ? '07' : getLiveryById(selectedLiveryId).plateNumber,
    isPlayer: true,
    withHeadlight: true,
    castShadows: true,
  });
  scene.add(playerRig.root);

  const aiRigs = AI_ROSTER.map((rider, idx) => {
    const rig = createSuperbikeRig({
      lib: bikeLib,
      livery: rider,
      plateNumber: rider.number,
      isPlayer: false,
      withHeadlight: false,
      castShadows: idx < 2,
    });
    scene.add(rig.root);
    return rig;
  });

  let circuit = createCircuit({
    circuitId: selectedCircuitId,
    scene,
    planarManager,
    qualityTier,
  });
  circuit.setRacingLineVisible(selectedLine);

  const audio = createGpAudio(Boolean(save.muted));

  const dom = hasBrowserDom
    ? {
        body: document.body,
        visorOverlay: document.getElementById('visor-overlay'),
        fxAnchor: document.getElementById('fx-hud-anchor'),
        hudSeriesBadge: document.getElementById('hud-series-badge'),
        hudLap: document.getElementById('hud-lap'),
        hudRiderPill: document.getElementById('hud-rider-pill'),
        hudPos: document.getElementById('hud-pos'),
        hudTimer: document.getElementById('hud-timer'),
        hudGap: document.getElementById('hud-gap'),
        btnCam: document.getElementById('btn-cam'),
        btnLine: document.getElementById('btn-line'),
        btnTouchToggle: document.getElementById('btn-touch-toggle'),
        btnMute: document.getElementById('btn-mute'),
        iconSndOn: document.getElementById('icon-snd-on'),
        iconSndOff: document.getElementById('icon-snd-off'),
        btnRestart: document.getElementById('btn-restart'),
        btnPause: document.getElementById('btn-pause'),
        startLights: document.getElementById('start-lights'),
        startLightEls: Array.from(document.querySelectorAll('#start-lights .start-light')),
        startLightsLabel: document.getElementById('start-lights-label'),
        overtakeTicker: document.getElementById('overtake-ticker'),
        overtakeTickerText: document.getElementById('overtake-ticker-text'),
        hudCornerName: document.getElementById('hud-corner-name'),
        minimapCanvas: document.getElementById('minimap-canvas'),
        eventCallout: document.getElementById('event-callout'),
        gpTelemetry: document.getElementById('gp-telemetry'),
        hudRiderNum: document.getElementById('hud-rider-num'),
        hudRiderName: document.getElementById('hud-rider-name'),
        hudTeamName: document.getElementById('hud-team-name'),
        hudScore: document.getElementById('hud-score'),
        hudRpmFill: document.getElementById('hud-rpm-fill'),
        hudRpmVal: document.getElementById('hud-rpm-val'),
        hudSpeed: document.getElementById('hud-speed'),
        hudGear: document.getElementById('hud-gear'),
        barTcs: document.getElementById('bar-tcs'),
        barAw: document.getElementById('bar-aw'),
        barEb: document.getElementById('bar-eb'),
        hudLean: document.getElementById('hud-lean'),
        hudDraft: document.getElementById('hud-draft'),
        tireF: document.getElementById('tire-f'),
        tireR: document.getElementById('tire-r'),
        touchControls: document.getElementById('touch-controls'),
        startModal: document.getElementById('start-modal'),
        liveryGrid: document.getElementById('livery-grid'),
        liveryTagline: document.getElementById('livery-tagline'),
        bikeStatSpeed: document.getElementById('bike-stat-speed'),
        bikeValSpeed: document.getElementById('bike-val-speed'),
        bikeStatAccel: document.getElementById('bike-stat-accel'),
        bikeValAccel: document.getElementById('bike-val-accel'),
        bikeStatAero: document.getElementById('bike-stat-aero'),
        bikeValAero: document.getElementById('bike-val-aero'),
        circuitGrid: document.getElementById('circuit-grid'),
        circuitTagline: document.getElementById('circuit-tagline'),
        tcsPills: document.getElementById('tcs-pills'),
        linePills: document.getElementById('line-pills'),
        lengthPills: document.getElementById('length-pills'),
        btnStart: document.getElementById('btn-start'),
        readyBestLap: document.getElementById('ready-best-lap'),
        readyTopSpeed: document.getElementById('ready-top-speed'),
        readyWins: document.getElementById('ready-wins'),
        readyPodiums: document.getElementById('ready-podiums'),
        readyPlays: document.getElementById('ready-plays'),
        pauseModal: document.getElementById('pause-modal'),
        pauseModeLabel: document.getElementById('pause-mode-label'),
        btnResume: document.getElementById('btn-resume'),
        btnPauseRestart: document.getElementById('btn-pause-restart'),
        btnPausePaddock: document.getElementById('btn-pause-paddock'),
        finishModal: document.getElementById('finish-modal'),
        finishKicker: document.getElementById('finish-kicker'),
        finishTitle: document.getElementById('finish-title'),
        finishSub: document.getElementById('finish-sub'),
        finishPos: document.getElementById('finish-pos'),
        finishTime: document.getElementById('finish-time'),
        finishBestLap: document.getElementById('finish-best-lap'),
        finishTopSpeed: document.getElementById('finish-top-speed'),
        finishScore: document.getElementById('finish-score'),
        finishStandings: document.getElementById('finish-standings'),
        finishCircuitRecord: document.getElementById('finish-circuit-record'),
        finishSplits: document.getElementById('finish-splits'),
        btnFinishRestart: document.getElementById('btn-finish-restart'),
        btnFinishPaddock: document.getElementById('btn-finish-paddock'),
      }
    : null;

  let calloutTimer = 0;
  let overtakeTimer = 0;
  let goLightHideTimer = 0;
  let lastOvertakeText = '';
  let contextLost = false;
  let rafId = 0;
  let lastFrameMs = 0;
  let totalTime = 0;
  let vfxAccum = 0;
  let skidAccum = 0;
  let aiVfxAccum = 0;

  function showCallout(text, cls = '', duration = 1.9) {
    if (!dom || !dom.eventCallout) return;
    const el = dom.eventCallout;
    el.textContent = text;
    el.className = `event-callout${cls ? ` ${cls}` : ''}`;
    calloutTimer = duration;
  }

  function showOvertake(isGain, rival) {
    const num = playerRig.plateNumber || '07';
    const arrow = isGain ? '↑' : '↓';
    const text = `${num} M. Shihab ${arrow} ${rival.number} ${rival.name}`;
    lastOvertakeText = text;
    if (!dom || !dom.overtakeTicker || !dom.overtakeTickerText) return;
    const tagEl = dom.overtakeTicker.querySelector('.ticker-tag');
    if (tagEl) tagEl.textContent = isGain ? 'OVERTAKE' : 'PASSED';
    dom.overtakeTickerText.textContent = text;
    dom.overtakeTicker.classList.remove('is-hidden');
    dom.overtakeTicker.classList.toggle('is-loss', !isGain);
    overtakeTimer = 2.6;
  }

  function updateStartLightsUi(step, isGo = false, visible = true) {
    if (!dom || !dom.startLights) return;
    dom.startLights.hidden = !visible;
    dom.startLights.classList.toggle('is-go', Boolean(isGo));
    for (let i = 0; i < dom.startLightEls.length; i += 1) {
      dom.startLightEls[i].classList.toggle('is-lit', !isGo && i < step);
    }
    if (dom.startLightsLabel) {
      dom.startLightsLabel.textContent = isGo
        ? 'LIGHTS OUT!'
        : step > 0
          ? `RED LIGHTS ${step} / 5`
          : 'HOLD THROTTLE';
    }
  }

  const sim = createGpSimulation({
    circuit,
    liveryId: selectedLiveryId,
    tcsLevel: selectedTcs,
    raceLength: selectedLength,
    callbacks: {
      onStartLight(step) {
        audio.playStartLight(step);
        updateStartLightsUi(step, false, true);
      },
      onLightsOut() {
        audio.playLightsOut();
        updateStartLightsUi(5, true, true);
        goLightHideTimer = 1.15;
        showCallout('LIGHTS OUT! FULL GAS!', 'is-start', 1.6);
      },
      onGearShift(dir) {
        audio.playGearShift(dir, 0.85);
      },
      onOvertake({ isGain, passedRider }) {
        audio.playOvertakeChime(isGain);
        showOvertake(isGain, passedRider);
      },
      onSlipstreamEnter(targetName) {
        audio.playSlipstreamWhoosh(0.82);
        showCallout(`SLIPSTREAM · ${targetName}`, 'is-draft', 1.35);
      },
      onKerbHit(intensity) {
        audio.playKerbRumble(intensity);
      },
      onGravelHit(intensity) {
        audio.playGravelCrunch(intensity);
        showCallout('GRAVEL TRAP — GET BACK ON TRACK', 'is-warn', 1.2);
      },
      onImpact(intensity) {
        audio.playImpact(intensity);
      },
      onLapComplete({ completedLap, nextLap, totalLaps, lapMs, isFastest, isFinalLap }) {
        audio.playLapChime(isFastest, false);
        if (sim.getSnapshot().isTimeAttack) {
          recordRace({
            circuitId: selectedCircuitId,
            liveryId: selectedLiveryId,
            lapTimeMs: lapMs,
            bestLapMs: sim.getSnapshot().bestLapMs,
            topSpeedKmh: sim.getSnapshot().topSpeedKmh,
            position: 1,
            score: sim.getSnapshot().score,
            overtakes: 0,
            completed: true,
            raceLength: 'time-attack',
          });
          refreshCareerStatsUi();
        }
        if (isFinalLap) {
          showCallout(`FINAL LAP · ${formatLapTime(lapMs)}`, 'is-final', 2.4);
        } else if (isFastest) {
          showCallout(`FASTEST LAP ${completedLap} · ${formatLapTime(lapMs)}`, 'is-fastest', 2.4);
        } else {
          showCallout(`LAP ${nextLap} / ${totalLaps}`, '', 1.8);
        }
      },
      onFinish(summary) {
        audio.playLapChime(true, true);
        const updatedSave = recordRace({
          circuitId: summary.circuitId,
          liveryId: summary.liveryId,
          bestLapMs: summary.bestLapMs,
          topSpeedKmh: summary.topSpeedKmh,
          position: summary.position,
          score: summary.score,
          overtakes: summary.overtakes,
          won: summary.won,
          podium: summary.podium,
          completed: true,
          raceLength: summary.raceLength,
        });
        refreshCareerStatsUi(updatedSave);
        openFinishModal(summary, updatedSave);
      },
    },
  });

  function applyBiomeForCircuit(cfg) {
    biomeEnv.setPreset(cfg.biomePreset, 1);
    shadowRig.setSunDir(biomeEnv.sunDir);
    shadowRig.setColors({
      sun: cfg.sunColor,
      sunIntensity: cfg.sunIntensity,
      hemiSky: cfg.hemiSky,
      hemiGround: cfg.hemiGround,
      hemiIntensity: cfg.hemiIntensity,
      ambient: cfg.ambientColor,
      ambientIntensity: Math.min(cfg.ambientIntensity, 0.14),
    });
    postPipeline.setGradePreset(cfg.gradePreset);
    postPipeline.setAerialPerspective({
      strength: cfg.aerialStrength ?? 0.22,
      color: cfg.aerialColor ?? cfg.fogColor,
      start: cfg.aerialStart ?? 64,
      end: cfg.aerialEnd ?? 340,
    });
    if (scene.fog) {
      scene.fog.color.setHex(cfg.fogColor);
      scene.fog.density = cfg.fogDensity;
    }
    const hlInt = fxState.volumetric ? cfg.headlightIntensity : 0;
    playerRig.setHeadlightIntensity(hlInt);
    rainSystem.setVisible(cfg.wetness > 0.65 && fxState.dust);
  }

  function applyAllFx() {
    bikeLib.setPbrEnabled(fxState.pbr);
    playerRig.setPbrEnabled(fxState.pbr);
    for (let i = 0; i < aiRigs.length; i += 1) {
      aiRigs[i].setPbrEnabled(fxState.pbr);
    }
    circuit.setPbrEnabled(fxState.pbr);

    biomeEnv.setSkyVisible(fxState.sky);

    shadowRig.setEnabled(fxState.shadows);
    circuit.setShadowsEnabled(fxState.shadows);
    playerRig.setContactAoVisible(fxState.shadows);
    playerRig.setShadowDetail(fxState.shadows);
    for (let i = 0; i < aiRigs.length; i += 1) {
      aiRigs[i].setContactAoVisible(fxState.shadows);
      aiRigs[i].setShadowDetail(fxState.shadows && i < 2);
    }

    circuit.setPlanarEnabled(fxState.water);
    tireVfx.setEnabled(fxState.dust);
    rainSystem.setVisible(circuit.config.wetness > 0.65 && fxState.dust);

    circuit.setVolumetricEnabled(fxState.volumetric);
    playerRig.setHeadlightIntensity(fxState.volumetric ? circuit.config.headlightIntensity : 0);

    postPipeline.setBloomEnabled(fxState.bloom);
    postPipeline.setSunShaftsEnabled(fxState.bloom && fxState.volumetric);
    postPipeline.setMotionEnabled(fxState.motion);
    postPipeline.setColorGradingEnabled(fxState.motion);
    postPipeline.setSsaoEnabled(fxState.shadows);
    postPipeline.setFxaaEnabled(true);
  }

  let fxHud = null;
  if (hasBrowserDom) {
    const fxHost = (dom && dom.fxAnchor) || worldEl || document.body;
    fxHud = createFxToggleHud(fxHost, FX_LAYERS, (nextState) => {
      for (const layer of FX_LAYERS) {
        fxState[layer.id] = Boolean(nextState[layer.id]);
      }
      applyAllFx();
    });
  }

  function syncFxHudDom() {
    if (!fxHud || !hasBrowserDom) return;
    let activeCount = 0;
    for (let i = 0; i < FX_LAYERS.length; i += 1) {
      const id = FX_LAYERS[i].id;
      const val = Boolean(fxState[id]);
      fxHud.state[id] = val;
      if (val) activeCount += 1;
      const pill = document.querySelector(`.gp-fx-pill[data-gp-fx-toggle="${id}"]`);
      if (pill) {
        pill.classList.toggle('is-on', val);
        const stEl = pill.querySelector('.gp-fx-pill-state');
        if (stEl) stEl.textContent = val ? 'ON' : 'OFF';
      }
    }
    const btn = document.querySelector('.gp-fx-toggle-btn');
    if (btn) {
      btn.innerHTML = `<span class="gp-fx-dot"></span><span>FX Layers (${activeCount}/${FX_LAYERS.length})</span>`;
    }
  }

  function setFxLayer(id, on) {
    if (!(id in fxState)) return { ...fxState };
    fxState[id] = Boolean(on);
    applyAllFx();
    syncFxHudDom();
    return { ...fxState };
  }

  function setFxAll(on) {
    const val = Boolean(on);
    for (let i = 0; i < FX_LAYERS.length; i += 1) {
      fxState[FX_LAYERS[i].id] = val;
    }
    applyAllFx();
    syncFxHudDom();
    return { ...fxState };
  }

  function updateLiveryUi() {
    const liv = getLiveryById(selectedLiveryId);
    const displayNum = liv.id === 'mhs-07' ? '07' : liv.plateNumber;
    if (!dom) return;
    if (dom.liveryGrid) {
      const cards = dom.liveryGrid.querySelectorAll('.livery-card');
      for (let i = 0; i < cards.length; i += 1) {
        const active = cards[i].dataset.livery === liv.id;
        cards[i].classList.toggle('is-active', active);
        cards[i].setAttribute('aria-checked', String(active));
      }
    }
    if (dom.liveryTagline) dom.liveryTagline.textContent = liv.tagline;
    if (dom.bikeStatSpeed) dom.bikeStatSpeed.style.width = `${liv.stats.speed}%`;
    if (dom.bikeValSpeed) dom.bikeValSpeed.textContent = String(liv.stats.speed);
    if (dom.bikeStatAccel) dom.bikeStatAccel.style.width = `${liv.stats.accel}%`;
    if (dom.bikeValAccel) dom.bikeValAccel.textContent = String(liv.stats.accel);
    if (dom.bikeStatAero) dom.bikeStatAero.style.width = `${liv.stats.aero}%`;
    if (dom.bikeValAero) dom.bikeValAero.textContent = String(liv.stats.aero);
    if (dom.hudRiderNum) dom.hudRiderNum.textContent = displayNum;
    if (dom.hudRiderName) dom.hudRiderName.textContent = PLAYER_RIDER.name;
    if (dom.hudTeamName) dom.hudTeamName.textContent = liv.team;
    if (dom.hudRiderPill) {
      const numEl = dom.hudRiderPill.querySelector('.hud-rider-num');
      if (numEl) numEl.textContent = displayNum;
    }
  }

  function updateCircuitUi() {
    const cfg = getCircuitConfig(selectedCircuitId);
    if (!dom) return;
    if (dom.circuitGrid) {
      const cards = dom.circuitGrid.querySelectorAll('.circuit-card');
      for (let i = 0; i < cards.length; i += 1) {
        const active = cards[i].dataset.circuit === cfg.id;
        cards[i].classList.toggle('is-active', active);
        cards[i].setAttribute('aria-checked', String(active));
      }
    }
    if (dom.circuitTagline) dom.circuitTagline.textContent = cfg.tagline;
    if (dom.hudSeriesBadge) {
      dom.hudSeriesBadge.textContent =
        cfg.id === 'mugello-tuscany'
          ? 'MUGELLO GP'
          : cfg.id === 'silverstone-dusk'
            ? 'SILVERSTONE'
            : 'SEPANG WET';
    }
  }

  function updateElectronicsUi() {
    if (!dom) return;
    if (dom.tcsPills) {
      const pills = dom.tcsPills.querySelectorAll('[data-tcs]');
      for (let i = 0; i < pills.length; i += 1) {
        const active = Number(pills[i].dataset.tcs) === selectedTcs;
        pills[i].classList.toggle('is-active', active);
        pills[i].setAttribute('aria-checked', String(active));
      }
    }
    if (dom.linePills) {
      const pills = dom.linePills.querySelectorAll('[data-line]');
      for (let i = 0; i < pills.length; i += 1) {
        const active = (pills[i].dataset.line === 'on') === selectedLine;
        pills[i].classList.toggle('is-active', active);
        pills[i].setAttribute('aria-checked', String(active));
      }
    }
    if (dom.lengthPills) {
      const pills = dom.lengthPills.querySelectorAll('[data-length]');
      for (let i = 0; i < pills.length; i += 1) {
        const active = pills[i].dataset.length === selectedLength;
        pills[i].classList.toggle('is-active', active);
        pills[i].setAttribute('aria-checked', String(active));
      }
    }
    if (dom.btnLine) {
      dom.btnLine.textContent = selectedLine ? 'LINE: ON' : 'LINE: OFF';
      dom.btnLine.classList.toggle('is-on', selectedLine);
      dom.btnLine.setAttribute('aria-pressed', String(selectedLine));
    }
  }

  function updateCamUi() {
    if (!dom) return;
    if (dom.btnCam) {
      dom.btnCam.textContent = CAM_LABELS[camMode] || 'CAM: CHASE';
      dom.btnCam.classList.toggle('is-visor', camMode === 'visor');
      dom.btnCam.classList.toggle('is-tank', camMode === 'tank');
    }
    const isVisor = camMode === 'visor';
    if (dom.visorOverlay) dom.visorOverlay.classList.toggle('is-active', isVisor);
    if (dom.body) dom.body.classList.toggle('cam-visor', isVisor);
  }

  function updateMuteUi() {
    if (!dom) return;
    const muted = audio.isMuted();
    if (dom.btnMute) dom.btnMute.setAttribute('aria-pressed', String(muted));
    if (dom.iconSndOn) dom.iconSndOn.hidden = muted;
    if (dom.iconSndOff) dom.iconSndOff.hidden = !muted;
  }

  function refreshCareerStatsUi(srcSave = null) {
    if (!dom) return;
    const s = srcSave || loadSave();
    const circuitBest = getCircuitBestLap(s, selectedCircuitId) || s.bestLapMs;
    if (dom.readyBestLap) dom.readyBestLap.textContent = formatLapTime(circuitBest);
    if (dom.readyTopSpeed) dom.readyTopSpeed.textContent = `${s.topSpeedKmh || 0} km/h`;
    if (dom.readyWins) dom.readyWins.textContent = String(s.wins || 0);
    if (dom.readyPodiums) dom.readyPodiums.textContent = String(s.podiums || 0);
    if (dom.readyPlays) dom.readyPlays.textContent = String(s.plays || 0);
  }

  function selectLivery(id) {
    const liv = getLiveryById(id);
    selectedLiveryId = liv.id;
    playerRig.setLivery(liv, liv.id === 'mhs-07' ? '07' : liv.plateNumber);
    sim.setLivery(liv.id);
    savePrefs({ liveryId: liv.id });
    updateLiveryUi();
    return liv;
  }

  function prewarmRenderer() {
    if (!renderer || contextLost) return;
    if (typeof renderer.compile === 'function') {
      try {
        renderer.compile(scene, camera);
      } catch {
        return;
      }
    }
    const cfg = circuit.config;
    postPipeline.render({
      speedRatio: 0,
      boost: 0,
      drift: 0,
      sunDir: biomeEnv.sunDir,
      sunShaftColor: cfg.sunColor,
      sunShaftWeight: cfg.id === 'silverstone-dusk' ? 0.58 : cfg.id === 'sepang-wet' ? 0.32 : 0.46,
      bloomStrength: cfg.id === 'sepang-wet' ? 0.16 : cfg.id === 'silverstone-dusk' ? 0.28 : 0.24,
      exposure: cfg.id === 'sepang-wet' ? 1.02 : cfg.id === 'silverstone-dusk' ? 1.06 : 1.08,
      aerialStrength: cfg.aerialStrength ?? 0.22,
      aerialColor: cfg.aerialColor ?? cfg.fogColor,
      aerialStart: cfg.aerialStart ?? 64,
      aerialEnd: cfg.aerialEnd ?? 340,
    });
  }

  function selectCircuit(id) {
    const cfg = getCircuitConfig(id);
    selectedCircuitId = cfg.id;
    circuit.dispose();
    planarManager.dispose();
    planarManager = createDirectionalPlanarManager(renderer, qualityTier);
    circuit = createCircuit({
      circuitId: cfg.id,
      scene,
      planarManager,
      qualityTier,
    });
    circuit.setRacingLineVisible(selectedLine);
    sim.setCircuit(circuit);
    tireVfx.clear();
    applyBiomeForCircuit(cfg);
    applyAllFx();
    savePrefs({ circuitId: cfg.id });
    updateCircuitUi();
    refreshCareerStatsUi();
    syncAllBikeTransforms();
    prewarmRenderer();
    return cfg;
  }

  function setCamera(mode) {
    const next = VALID_CAMS.includes(mode) ? mode : 'chase';
    camMode = next;
    savePrefs({ camMode });
    updateCamUi();
    return camMode;
  }

  function cycleCamera() {
    const idx = VALID_CAMS.indexOf(camMode);
    return setCamera(VALID_CAMS[(idx + 1) % VALID_CAMS.length]);
  }

  function toggleRacingLine(on = undefined) {
    selectedLine = on === undefined ? !selectedLine : Boolean(on);
    circuit.setRacingLineVisible(selectedLine);
    savePrefs({ racingLine: selectedLine });
    updateElectronicsUi();
    return selectedLine;
  }

  function setModalOpen(mode) {
    if (!dom) return;
    const isStart = mode === 'start';
    const isPause = mode === 'pause';
    const isFinish = mode === 'finish';
    const anyModal = isStart || isPause || isFinish;
    if (dom.startModal) dom.startModal.hidden = !isStart;
    if (dom.pauseModal) dom.pauseModal.hidden = !isPause;
    if (dom.finishModal) dom.finishModal.hidden = !isFinish;
    if (dom.body) dom.body.classList.toggle('modal-open', anyModal);
    if (dom.btnRestart) dom.btnRestart.hidden = isStart;
    if (dom.btnPause) dom.btnPause.hidden = anyModal;
  }

  function openFinishModal(summary, updatedSave) {
    setModalOpen('finish');
    if (!dom) return;
    const cfg = getCircuitConfig(summary.circuitId);
    if (dom.finishKicker) {
      dom.finishKicker.textContent = `${cfg.shortTitle} · OFFICIAL CLASSIFICATION`;
    }
    if (dom.finishTitle) {
      dom.finishTitle.textContent = summary.won
        ? 'GRAND PRIX VICTORY!'
        : summary.podium
          ? 'GRAND PRIX PODIUM!'
          : 'CHECKERED FLAG!';
    }
    if (dom.finishSub) {
      dom.finishSub.textContent = `${playerRig.plateNumber} M. Shihab (${getLiveryById(summary.liveryId).team}) finished P${summary.position} / ${summary.totalRacers} with ${summary.overtakes} overtakes.`;
    }
    if (dom.finishPos) dom.finishPos.textContent = `P${summary.position} / ${summary.totalRacers}`;
    if (dom.finishTime) dom.finishTime.textContent = formatLapTime(summary.raceTimeMs);
    if (dom.finishBestLap) dom.finishBestLap.textContent = formatLapTime(summary.bestLapMs);
    if (dom.finishTopSpeed) dom.finishTopSpeed.textContent = `${summary.topSpeedKmh} KM/H`;
    if (dom.finishScore) dom.finishScore.textContent = `${summary.score.toLocaleString()} PTS`;

    const cRec = getCircuitBestLap(updatedSave, summary.circuitId) || summary.bestLapMs;
    if (dom.finishCircuitRecord) {
      dom.finishCircuitRecord.textContent = `CIRCUIT REC ${formatLapTime(cRec)}`;
    }

    if (dom.finishStandings) {
      const topRows = summary.standings.slice(0, 8);
      if (!topRows.some((r) => r.isPlayer)) {
        const pRow = summary.standings.find((r) => r.isPlayer);
        if (pRow) topRows[topRows.length - 1] = pRow;
      }
      dom.finishStandings.innerHTML = topRows
        .map(
          (r) =>
            `<li class="standings-row${r.isPlayer ? ' is-player' : ''}"><span class="st-pos">P${r.pos}</span><span class="st-num">${r.number}</span><strong class="st-rider">${r.name}</strong><span class="st-team">${r.team}</span><span class="st-gap">${r.pos === 1 ? 'WINNER' : `+${r.gapSec.toFixed(2)}s`}</span></li>`
        )
        .join('');
    }

    if (dom.finishSplits) {
      const splits = summary.lapSplitsMs.length > 0 ? summary.lapSplitsMs : [summary.bestLapMs];
      dom.finishSplits.innerHTML = splits
        .map(
          (ms, idx) =>
            `<li class="split-row${ms === summary.bestLapMs ? ' is-best' : ''}"><span>LAP ${idx + 1}</span><strong>${formatLapTime(ms)}</strong></li>`
        )
        .join('');
    }
  }

  function startRace(opts = {}) {
    audio.unlock();
    if (opts && opts.circuitId && opts.circuitId !== selectedCircuitId) {
      selectCircuit(opts.circuitId);
    }
    if (opts && opts.liveryId && opts.liveryId !== selectedLiveryId) {
      selectLivery(opts.liveryId);
    }
    if (opts && opts.tcsLevel !== undefined) {
      selectedTcs = clamp(Math.round(Number(opts.tcsLevel) || 0), 0, 4);
      sim.setTcsLevel(selectedTcs);
      updateElectronicsUi();
    }
    if (opts && opts.raceLength !== undefined) {
      selectedLength = String(opts.raceLength);
      sim.setRaceLength(selectedLength);
      updateElectronicsUi();
    }
    tireVfx.clear();
    goLightHideTimer = 0;
    overtakeTimer = 0;
    if (dom && dom.overtakeTicker) dom.overtakeTicker.classList.add('is-hidden');
    setModalOpen('none');
    sim.startRace({ skipCountdown: Boolean(opts && opts.skipCountdown) });
    if (!(opts && opts.skipCountdown)) {
      updateStartLightsUi(0, false, true);
    } else {
      updateStartLightsUi(5, true, false);
    }
    syncAllBikeTransforms();
    return getState();
  }

  function togglePause() {
    const snap = sim.getSnapshot();
    if (snap.phase === 'racing' || snap.phase === 'countdown') {
      sim.setPaused(true);
      audio.setPaused(true);
      setModalOpen('pause');
      if (dom && dom.pauseModeLabel) {
        const liv = getLiveryById(selectedLiveryId);
        dom.pauseModeLabel.textContent = `${liv.team} #${playerRig.plateNumber} idling in pit box at ${circuit.config.name}.`;
      }
    } else if (snap.phase === 'paused') {
      sim.setPaused(false);
      audio.setPaused(false);
      setModalOpen('none');
    }
  }

  function returnToPaddock() {
    audio.setPaused(false);
    sim.enterShowcase();
    updateStartLightsUi(0, false, false);
    setModalOpen('start');
    refreshCareerStatsUi();
    syncAllBikeTransforms();
  }

  const keys = Object.create(null);
  const touchHold = {
    left: false,
    right: false,
    gas: false,
    brake: false,
    tuck: false,
    rearbrake: false,
  };
  let analogSteerX = 0;
  let touchOverride = null;

  function syncTouchVisibility() {
    if (!dom || !dom.touchControls || !dom.body) return;
    const isTouchDev = Boolean(
      typeof window !== 'undefined' &&
        window.GamesParkLandscape &&
        typeof window.GamesParkLandscape.isTouchDevice === 'function' &&
        window.GamesParkLandscape.isTouchDevice()
    );
    const show = touchOverride === null ? isTouchDev : touchOverride;
    dom.touchControls.classList.toggle('is-visible', show);
    dom.touchControls.classList.toggle('is-forced-off', touchOverride === false);
    dom.body.classList.toggle('touch-forced-on', touchOverride === true);
    dom.body.classList.toggle('touch-forced-off', touchOverride === false);
    if (dom.btnTouchToggle) {
      dom.btnTouchToggle.setAttribute('aria-pressed', String(show));
      dom.btnTouchToggle.classList.toggle('is-on', show);
    }
    if (
      typeof window !== 'undefined' &&
      window.GamesParkLandscape &&
      typeof window.GamesParkLandscape.syncMobaActionArc === 'function'
    ) {
      window.GamesParkLandscape.syncMobaActionArc();
    }
  }

  function readInputs() {
    const kLeft = Boolean(keys.KeyA || keys.ArrowLeft);
    const kRight = Boolean(keys.KeyD || keys.ArrowRight);
    const kGas = Boolean(keys.KeyW || keys.ArrowUp);
    const kBrake = Boolean(keys.KeyS || keys.ArrowDown);
    const kTuck = Boolean(keys.Space);
    const kRear = Boolean(keys.ShiftLeft || keys.ShiftRight);

    let steer = (kRight || touchHold.right ? 1 : 0) - (kLeft || touchHold.left ? 1 : 0);
    if (Math.abs(analogSteerX) > 0.08) {
      steer = clamp(analogSteerX, -1, 1);
    }

    return {
      throttle: kGas || touchHold.gas ? 1 : 0,
      brake: kBrake || touchHold.brake ? 1 : 0,
      rearBrake: kRear || touchHold.rearbrake ? 1 : 0,
      tuck: kTuck || touchHold.tuck ? 1 : 0,
      steer,
    };
  }

  const cleanupListeners = [];
  function listen(target, evt, fn, opts) {
    if (!target || typeof target.addEventListener !== 'function') return;
    target.addEventListener(evt, fn, opts);
    cleanupListeners.push(() => target.removeEventListener(evt, fn, opts));
  }

  if (hasBrowserDom) {
    listen(window, 'keydown', (e) => {
      audio.unlock();
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)
      ) {
        e.preventDefault();
      }
      keys[e.code] = true;
      if (e.repeat) return;
      if (e.code === 'KeyC') cycleCamera();
      else if (e.code === 'KeyL') toggleRacingLine();
      else if (e.code === 'KeyM') {
        audio.setMuted(!audio.isMuted());
        savePrefs({ muted: audio.isMuted() });
        updateMuteUi();
      } else if (e.code === 'KeyR') {
        const ph = sim.getSnapshot().phase;
        if (ph === 'racing' || ph === 'countdown' || ph === 'paused' || ph === 'finished') {
          startRace();
        }
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        const ph = sim.getSnapshot().phase;
        if (ph === 'racing' || ph === 'countdown' || ph === 'paused') {
          togglePause();
        }
      }
    });

    listen(window, 'keyup', (e) => {
      keys[e.code] = false;
    });

    listen(window, 'blur', () => {
      for (const k of Object.keys(keys)) keys[k] = false;
      for (const k of Object.keys(touchHold)) touchHold[k] = false;
      analogSteerX = 0;
    });

    const touchButtons = document.querySelectorAll('#touch-controls [data-touch]');
    for (let i = 0; i < touchButtons.length; i += 1) {
      const btn = touchButtons[i];
      const act = btn.dataset.touch;
      if (!(act in touchHold)) continue;
      listen(btn, 'pointerdown', (e) => {
        e.preventDefault();
        audio.unlock();
        touchHold[act] = true;
        btn.classList.add('is-pressed');
      });
      const release = () => {
        touchHold[act] = false;
        btn.classList.remove('is-pressed');
      };
      listen(btn, 'pointerup', release);
      listen(btn, 'pointercancel', release);
      listen(btn, 'pointerleave', release);
    }

    if (dom.liveryGrid) {
      listen(dom.liveryGrid, 'click', (e) => {
        const card = e.target.closest('.livery-card[data-livery]');
        if (!card) return;
        audio.unlock();
        selectLivery(card.dataset.livery);
      });
    }

    if (dom.circuitGrid) {
      listen(dom.circuitGrid, 'click', (e) => {
        const card = e.target.closest('.circuit-card[data-circuit]');
        if (!card) return;
        audio.unlock();
        selectCircuit(card.dataset.circuit);
      });
    }

    if (dom.tcsPills) {
      listen(dom.tcsPills, 'click', (e) => {
        const pill = e.target.closest('[data-tcs]');
        if (!pill) return;
        selectedTcs = clamp(Number(pill.dataset.tcs) || 0, 0, 4);
        sim.setTcsLevel(selectedTcs);
        savePrefs({ tcsLevel: selectedTcs });
        updateElectronicsUi();
      });
    }

    if (dom.linePills) {
      listen(dom.linePills, 'click', (e) => {
        const pill = e.target.closest('[data-line]');
        if (!pill) return;
        toggleRacingLine(pill.dataset.line === 'on');
      });
    }

    if (dom.lengthPills) {
      listen(dom.lengthPills, 'click', (e) => {
        const pill = e.target.closest('[data-length]');
        if (!pill) return;
        selectedLength = String(pill.dataset.length);
        sim.setRaceLength(selectedLength);
        savePrefs({ raceLength: selectedLength });
        updateElectronicsUi();
      });
    }

    listen(dom.btnStart, 'click', () => startRace());
    listen(dom.btnCam, 'click', () => cycleCamera());
    listen(dom.btnLine, 'click', () => toggleRacingLine());
    listen(dom.btnTouchToggle, 'click', () => {
      const currentlyOn = dom.touchControls && dom.touchControls.classList.contains('is-visible');
      touchOverride = !currentlyOn;
      syncTouchVisibility();
    });
    listen(dom.btnMute, 'click', () => {
      audio.unlock();
      audio.setMuted(!audio.isMuted());
      savePrefs({ muted: audio.isMuted() });
      updateMuteUi();
    });
    listen(dom.btnRestart, 'click', () => startRace());
    listen(dom.btnPause, 'click', () => togglePause());
    listen(dom.btnResume, 'click', () => togglePause());
    listen(dom.btnPauseRestart, 'click', () => startRace());
    listen(dom.btnPausePaddock, 'click', () => returnToPaddock());
    listen(dom.btnFinishRestart, 'click', () => startRace());
    listen(dom.btnFinishPaddock, 'click', () => returnToPaddock());

    if (typeof window !== 'undefined' && window.GamesParkLandscape) {
      if (typeof window.GamesParkLandscape.onDpadAnalog === 'function') {
        const unsubAnalog = window.GamesParkLandscape.onDpadAnalog((vec) => {
          analogSteerX = vec && Number.isFinite(vec.x) ? vec.x : 0;
        });
        if (typeof unsubAnalog === 'function') cleanupListeners.push(unsubAnalog);
      }
      if (typeof window.GamesParkLandscape.onChange === 'function') {
        const unsubLandscape = window.GamesParkLandscape.onChange(() => {
          handleResize();
          syncTouchVisibility();
        });
        if (typeof unsubLandscape === 'function') cleanupListeners.push(unsubLandscape);
      }
    }

    listen(window, 'resize', handleResize);
    if (canvas) {
      unbindWebglRecovery = bindWebGLRecovery(
        canvas,
        () => {
          contextLost = true;
        },
        () => {
          contextLost = false;
          postPipeline.recreateTargets();
          handleResize();
        }
      );
    }
  }

  function handleResize() {
    if (!renderer || !canvas) return;
    let w = window.innerWidth || 1280;
    let h = window.innerHeight || 720;
    if (
      window.GamesParkLandscape &&
      typeof window.GamesParkLandscape.getStageSize === 'function'
    ) {
      const sz = window.GamesParkLandscape.getStageSize(worldEl || canvas);
      if (sz && sz.width > 0 && sz.height > 0) {
        w = sz.width;
        h = sz.height;
      }
    } else if (worldEl && worldEl.clientWidth > 0 && worldEl.clientHeight > 0) {
      w = worldEl.clientWidth;
      h = worldEl.clientHeight;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, profile.dprCap || 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    postPipeline.setSize(w, h, dpr);
    planarManager.resize(Math.floor(w * dpr), Math.floor(h * dpr));
  }

  const _contactPts = {
    front: { x: 0, y: 0, z: 0 },
    rear: { x: 0, y: 0, z: 0 },
    knee: { x: 0, y: 0, z: 0, touching: false, side: 0 },
  };
  const _aiContactPts = {
    front: { x: 0, y: 0, z: 0 },
    rear: { x: 0, y: 0, z: 0 },
    knee: { x: 0, y: 0, z: 0, touching: false, side: 0 },
  };
  const _camTargetPos = new THREE.Vector3();
  const _camLookAt = new THREE.Vector3();
  const _camSmoothedPos = new THREE.Vector3();
  const _camSmoothedLook = new THREE.Vector3();
  const _playerForward = new THREE.Vector3();
  let camInitialized = false;

  function syncAllBikeTransforms() {
    const p = sim.player;
    playerRig.root.position.set(p.x, p.y, p.z);
    playerRig.root.rotation.y = p.visualYaw;
    playerRig.updateVisuals({
      wheelSpin: p.wheelSpin,
      leanRad: p.leanRad,
      pitchRad: p.pitchRad,
      heave: p.heave,
      frontComp: p.frontComp,
      rearComp: p.rearComp,
      steerAngle: p.steerAngle,
      tuckAmt: p.tuck,
      brakeIntensity: Math.max(p.brake, p.rearBrake * 0.6),
      exhaustPop: p.exhaustPop,
      groundY: p.groundY,
      wetFactor: circuit.config.wetness,
    });

    const aiList = sim.aiRacers;
    const snap = sim.getSnapshot();
    const isTA = snap.isTimeAttack;
    const isShowcase = snap.phase === 'showcase';
    let shadowQuota = fxState.shadows ? 2 : 0;
    for (let i = 0; i < aiRigs.length; i += 1) {
      const ai = aiList[i];
      const rig = aiRigs[i];
      const ds = Math.abs(circuit.signedDeltaS(ai.s, p.s));
      const tooCloseInShowcase =
        isShowcase && Math.hypot(ai.x - p.x, ai.z - p.z) < 7.5;
      const beyondCullRange = !isShowcase && ds > 220;
      rig.root.visible = !isTA && ai.active && !tooCloseInShowcase && !beyondCullRange;
      if (!rig.root.visible) continue;
      rig.root.position.set(ai.x, ai.y, ai.z);
      rig.root.rotation.y = ai.visualYaw;
      rig.updateVisuals({
        wheelSpin: ai.wheelSpin,
        leanRad: ai.leanRad,
        pitchRad: ai.pitchRad,
        heave: ai.heave,
        frontComp: Math.max(0, ai.brakeIntensity * 0.08),
        rearComp: 0.015,
        steerAngle: -ai.leanRad * 0.2,
        tuckAmt: ai.tuck,
        brakeIntensity: ai.brakeIntensity,
        exhaustPop: ai.exhaustPop,
        groundY: ai.groundY,
        wetFactor: circuit.config.wetness,
      });
      rig.setDetailLod(isShowcase || ds < 46);
      if (fxState.shadows) {
        const allowShadow = ds < 24 && shadowQuota > 0;
        if (allowShadow) shadowQuota -= 1;
        rig.setShadowDetail(allowShadow);
        rig.setContactAoVisible(ds < 48);
      }
    }
  }

  function updateCamera(dt) {
    const snap = sim.getSnapshot();
    const p = sim.player;

    if (snap.phase === 'showcase') {
      playerRig.setFirstPersonMode(false);
      const angle = totalTime * 0.34 + 0.55;
      const dist = 4.65;
      camera.position.set(
        p.x + Math.sin(angle) * dist,
        p.y + 1.55 + Math.sin(totalTime * 0.6) * 0.14,
        p.z + Math.cos(angle) * dist
      );
      camera.lookAt(p.x, p.y + 0.88, p.z - 0.25);
      camera.rotation.z = 0;
      camera.fov = 50;
      camera.updateProjectionMatrix();
      camInitialized = false;
      return;
    }

    playerRig.setFirstPersonMode(camMode === 'visor');

    const fwdX = p.tx;
    const fwdZ = p.tz;
    const rightX = p.rx;
    const rightZ = p.rz;
    const speedRatio = clamp(p.speedKmh / 335, 0, 1);

    if (camMode === 'visor') {
      const hangX = Math.sin(p.leanRad) * 0.52;
      const heightY = 1.24 - Math.abs(Math.sin(p.leanRad)) * 0.26 - p.tuck * 0.18 + p.heave;
      _camTargetPos.set(
        p.x + rightX * hangX - fwdX * 0.08,
        p.y + heightY,
        p.z + rightZ * hangX - fwdZ * 0.08
      );
      _camLookAt.set(
        p.x + fwdX * 26 + rightX * (hangX * 0.65),
        p.y + heightY - 0.35 + p.pitchRad * 4.5,
        p.z + fwdZ * 26 + rightZ * (hangX * 0.65)
      );
      camera.position.copy(_camTargetPos);
      camera.lookAt(_camLookAt);
      camera.rotateZ(-p.leanRad * 0.52);
      const targetFov = 70 + speedRatio * 14 + p.draftAmount * 5;
      camera.fov = lerp(camera.fov, targetFov, 1 - Math.exp(-8 * dt));
      camera.updateProjectionMatrix();
      return;
    }

    if (camMode === 'tank') {
      const offX = Math.sin(p.leanRad) * 0.28;
      const heightY = 1.12 - Math.abs(Math.sin(p.leanRad)) * 0.16 + p.heave;
      _camTargetPos.set(
        p.x + rightX * offX + fwdX * 0.26,
        p.y + heightY,
        p.z + rightZ * offX + fwdZ * 0.26
      );
      _camLookAt.set(
        p.x + fwdX * 30 + rightX * (offX * 0.5),
        p.y + heightY - 0.45 + p.pitchRad * 4.0,
        p.z + fwdZ * 30 + rightZ * (offX * 0.5)
      );
      camera.position.copy(_camTargetPos);
      camera.lookAt(_camLookAt);
      camera.rotateZ(-p.leanRad * 0.35);
      const targetFov = 66 + speedRatio * 12 + p.draftAmount * 4;
      camera.fov = lerp(camera.fov, targetFov, 1 - Math.exp(-8 * dt));
      camera.updateProjectionMatrix();
      return;
    }

    const trailDist = 4.35 + speedRatio * 1.15 - p.draftAmount * 0.35;
    const trailH = 1.92 + speedRatio * 0.18;
    const latOffset = Math.sin(p.leanRad) * 0.72;
    _camTargetPos.set(
      p.x - fwdX * trailDist + rightX * latOffset,
      p.y + trailH + p.heave * 0.35,
      p.z - fwdZ * trailDist + rightZ * latOffset
    );
    _camLookAt.set(
      p.x + fwdX * 13 + rightX * (latOffset * 0.35),
      p.y + 0.96,
      p.z + fwdZ * 13 + rightZ * (latOffset * 0.35)
    );

    if (!camInitialized) {
      _camSmoothedPos.copy(_camTargetPos);
      _camSmoothedLook.copy(_camLookAt);
      camInitialized = true;
    } else {
      const k = 1 - Math.exp(-10.5 * dt);
      _camSmoothedPos.lerp(_camTargetPos, k);
      _camSmoothedLook.lerp(_camLookAt, k);
    }

    camera.position.copy(_camSmoothedPos);
    camera.lookAt(_camSmoothedLook);
    camera.rotateZ(-p.leanRad * 0.24);
    const targetFov = 58 + speedRatio * 16 + p.draftAmount * 5.5;
    camera.fov = lerp(camera.fov, targetFov, 1 - Math.exp(-6.5 * dt));
    camera.updateProjectionMatrix();
  }

  function emitTireEffects(dt) {
    if (!fxState.dust) return;
    const p = sim.player;
    const snap = sim.getSnapshot();
    if (snap.phase !== 'racing') return;

    vfxAccum += dt;
    skidAccum += dt;
    aiVfxAccum += dt;

    playerRig.getWheelContactPoints(_contactPts);
    const backVx = -p.tx * p.speedMs * 0.16;
    const backVz = -p.tz * p.speedMs * 0.16;

    if (p.isDrifting && p.speedKmh > 35) {
      if (vfxAccum >= 0.085) {
        vfxAccum = 0;
        const surfVfx = p.surfaceType === 'wet' ? 'wet' : p.surfaceType === 'gravel' ? 'gravel' : 'smoke';
        const driftInt =
          surfVfx === 'smoke'
            ? clamp(0.14 + Math.abs(p.slipAngle) * 0.45, 0.14, 0.30)
            : clamp(0.24 + Math.abs(p.slipAngle) * 0.72, 0.24, 0.56);
        tireVfx.emitPlume(
          _contactPts.rear.x,
          _contactPts.rear.y,
          _contactPts.rear.z,
          backVx * 0.85,
          surfVfx === 'smoke' ? 0.24 : 0.62,
          backVz * 0.85,
          surfVfx,
          driftInt
        );
      }
      if (skidAccum >= 0.028) {
        skidAccum = 0;
        const skidSurf = p.surfaceType === 'wet' ? 'wet' : p.surfaceType === 'gravel' ? 'gravel' : 'smoke';
        tireVfx.emitSkid(
          _contactPts.rear.x,
          p.groundY,
          _contactPts.rear.z,
          p.visualYaw,
          0.30,
          0.68,
          skidSurf,
          Math.max(0.65, p.speedMs * 0.045)
        );
      }
    } else if (p.surfaceType === 'gravel' && p.speedKmh > 20) {
      if (vfxAccum >= 0.055) {
        vfxAccum = 0;
        tireVfx.emitPlume(
          _contactPts.rear.x,
          _contactPts.rear.y,
          _contactPts.rear.z,
          backVx,
          0.95,
          backVz,
          'gravel',
          clamp(p.speedKmh / 165, 0.26, 0.75)
        );
      }
      if (skidAccum >= 0.04) {
        skidAccum = 0;
        tireVfx.emitSkid(_contactPts.rear.x, p.groundY, _contactPts.rear.z, p.yaw, 0.34, 0.55, 'gravel', 0.85);
      }
    } else if (p.surfaceType === 'wet' && p.speedKmh > 35) {
      if (vfxAccum >= 0.042) {
        vfxAccum = 0;
        const wetInt = clamp(p.speedKmh / 340, 0.18, 0.42);
        tireVfx.emitPlume(
          _contactPts.rear.x,
          _contactPts.rear.y + 0.05,
          _contactPts.rear.z,
          backVx * 1.15,
          0.55 + p.speedKmh * 0.004,
          backVz * 1.15,
          'wet',
          wetInt
        );
      }
    }

    if (_contactPts.knee.touching && p.surfaceType === 'kerb' && p.speedKmh > 85) {
      tireVfx.emitPlume(
        _contactPts.knee.x,
        p.groundY + 0.06,
        _contactPts.knee.z,
        backVx * 0.6,
        0.75,
        backVz * 0.6,
        'sparks',
        0.72
      );
    }

    if (circuit.config.wetness > 0.65 && aiVfxAccum >= 0.075 && !snap.isTimeAttack) {
      aiVfxAccum = 0;
      for (let i = 0; i < aiRigs.length; i += 1) {
        const ai = sim.aiRacers[i];
        if (!ai.active || ai.speedKmh < 45) continue;
        const ds = circuit.signedDeltaS(ai.s, p.s);
        if (ds < -10 || ds > 84) continue;
        aiRigs[i].getWheelContactPoints(_aiContactPts);
        const aiInt = clamp(ai.speedKmh / 380, 0.16, 0.34);
        tireVfx.emitPlume(
          _aiContactPts.rear.x,
          _aiContactPts.rear.y + 0.06,
          _aiContactPts.rear.z,
          0,
          0.65,
          0,
          'wet',
          aiInt
        );
      }
    }
  }

  let minimapCtx = null;
  if (dom && dom.minimapCanvas) {
    minimapCtx = dom.minimapCanvas.getContext('2d');
  }

  function renderMinimap() {
    if (!minimapCtx || !dom || !dom.minimapCanvas) return;
    const w = dom.minimapCanvas.width;
    const h = dom.minimapCanvas.height;
    const pad = 12;
    const spanW = w - pad * 2;
    const spanH = h - pad * 2;

    minimapCtx.clearRect(0, 0, w, h);
    const pts = circuit.getMinimapPoints();
    if (pts.length > 2) {
      minimapCtx.beginPath();
      for (let i = 0; i < pts.length; i += 1) {
        const px = pad + pts[i].u * spanW;
        const py = pad + pts[i].v * spanH;
        if (i === 0) minimapCtx.moveTo(px, py);
        else minimapCtx.lineTo(px, py);
      }
      minimapCtx.closePath();
      minimapCtx.strokeStyle = 'rgba(148,163,184,0.42)';
      minimapCtx.lineWidth = 5;
      minimapCtx.stroke();
      minimapCtx.strokeStyle = 'rgba(226,232,240,0.85)';
      minimapCtx.lineWidth = 2;
      minimapCtx.stroke();

      const startPt = pts[0];
      minimapCtx.fillStyle = '#e11d48';
      minimapCtx.fillRect(pad + startPt.u * spanW - 4, pad + startPt.v * spanH - 2, 8, 4);
    }

    const snap = sim.getSnapshot();
    if (!snap.isTimeAttack) {
      for (let i = 0; i < sim.aiRacers.length; i += 1) {
        const ai = sim.aiRacers[i];
        if (!ai.active) continue;
        const mp = circuit.worldToMinimap(ai.x, ai.z);
        minimapCtx.fillStyle = i < 3 ? '#facc15' : '#94a3b8';
        minimapCtx.beginPath();
        minimapCtx.arc(pad + mp.u * spanW, pad + mp.v * spanH, 2.6, 0, Math.PI * 2);
        minimapCtx.fill();
      }
    }

    const pMp = circuit.worldToMinimap(sim.player.x, sim.player.z);
    const px = pad + pMp.u * spanW;
    const py = pad + pMp.v * spanH;
    minimapCtx.fillStyle = '#38bdf8';
    minimapCtx.beginPath();
    minimapCtx.arc(px, py, 5.2, 0, Math.PI * 2);
    minimapCtx.fill();
    minimapCtx.strokeStyle = '#ffffff';
    minimapCtx.lineWidth = 1.6;
    minimapCtx.stroke();
  }

  function updateHud(dt) {
    if (!dom) return;
    const snap = sim.getSnapshot();
    const p = sim.player;

    if (calloutTimer > 0) {
      calloutTimer -= dt;
      if (calloutTimer <= 0 && dom.eventCallout) {
        dom.eventCallout.classList.add('is-hidden');
      }
    }
    if (overtakeTimer > 0) {
      overtakeTimer -= dt;
      if (overtakeTimer <= 0 && dom.overtakeTicker) {
        dom.overtakeTicker.classList.add('is-hidden');
      }
    }
    if (goLightHideTimer > 0) {
      goLightHideTimer -= dt;
      if (goLightHideTimer <= 0) {
        updateStartLightsUi(0, false, false);
      }
    } else if (
      dom.startLights &&
      !dom.startLights.hidden &&
      (snap.phase === 'racing' || snap.phase === 'finished' || snap.phase === 'showcase')
    ) {
      updateStartLightsUi(0, false, false);
    }

    if (dom.hudLap) {
      dom.hudLap.textContent = snap.isTimeAttack
        ? `LAP ${p.lap} · TA`
        : `LAP ${Math.min(p.lap, snap.totalLaps)} / ${snap.totalLaps}`;
    }
    if (dom.hudPos) {
      const total = snap.isTimeAttack ? 1 : snap.standings.length;
      dom.hudPos.textContent = `${String(p.position).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    }
    if (dom.hudTimer) {
      dom.hudTimer.textContent = formatLapTime(snap.raceTimeMs);
    }
    if (dom.hudGap) {
      const g = p.gapSec;
      const sign = g <= -0.005 ? '-' : '+';
      dom.hudGap.textContent = `${sign}${Math.abs(g).toFixed(3)}s`;
      dom.hudGap.classList.toggle('is-ahead', g < -0.02);
      dom.hudGap.classList.toggle('is-behind', g > 0.02);
      dom.hudGap.classList.toggle('is-best', snap.bestLapMs > 0 && p.position === 1);
    }
    if (dom.hudCornerName) dom.hudCornerName.textContent = p.cornerName;
    if (dom.hudScore) dom.hudScore.textContent = String(snap.score);
    if (dom.hudSpeed) dom.hudSpeed.textContent = String(Math.round(p.speedKmh));

    const rpmPct = clamp(((p.rpm - 5500) / (17500 - 5500)) * 100, 6, 100);
    const shiftNow = p.rpm >= 16300;
    if (dom.hudRpmFill) {
      dom.hudRpmFill.style.width = `${rpmPct.toFixed(1)}%`;
      dom.hudRpmFill.classList.toggle('is-shift', shiftNow);
    }
    if (dom.gpTelemetry) dom.gpTelemetry.classList.toggle('is-shift', shiftNow);
    if (dom.hudRpmVal) dom.hudRpmVal.textContent = `${(p.rpm / 1000).toFixed(1)}k`;

    if (dom.hudGear) {
      const isNeutral = snap.phase === 'countdown' && p.speedKmh < 1;
      dom.hudGear.textContent = isNeutral ? 'N' : String(p.gear);
      dom.hudGear.classList.toggle('is-neutral', isNeutral);
      dom.hudGear.classList.toggle('is-redline', shiftNow);
    }

    if (dom.barTcs) dom.barTcs.style.width = `${Math.round(p.tcsBar * 100)}%`;
    if (dom.barAw) dom.barAw.style.width = `${Math.round(p.awBar * 100)}%`;
    if (dom.barEb) dom.barEb.style.width = `${Math.round(p.ebBar * 100)}%`;
    if (dom.hudLean) dom.hudLean.textContent = `${Math.round(Math.abs(p.leanDeg))}°`;
    if (dom.hudDraft) dom.hudDraft.classList.toggle('is-active', p.inSlipstream);

    if (dom.tireF) dom.tireF.className = `tire-dot ${p.tireClassF}`;
    if (dom.tireR) dom.tireR.className = `tire-dot ${p.tireClassR}`;

    renderMinimap();
  }

  function stepFrame(dt) {
    const cdt = clamp(Number(dt) || 0.016, 0.001, 0.05);
    totalTime += cdt;

    const input = readInputs();
    const snap = sim.step(cdt, input);
    const p = sim.player;

    syncAllBikeTransforms();
    updateCamera(cdt);
    emitTireEffects(cdt);
    tireVfx.update(cdt);

    _playerForward.set(p.tx, 0, p.tz);
    shadowRig.updateTarget(playerRig.root.position, _playerForward, 34);
    biomeEnv.update(cdt, camera.position);
    rainSystem.update(cdt, p.x, p.y, p.z, p.speedMs);
    if (circuit.foliageFactory) {
      circuit.foliageFactory.updateWind(cdt);
    }
    circuit.update(cdt, totalTime, p.s, camera);

    audio.updateEngine({
      rpm: p.rpm,
      minRpm: 6000,
      maxRpm: 17500,
      speedKmh: p.speedKmh,
      throttle: p.throttle,
      brake: p.brake,
      rearBrake: p.rearBrake,
      gear: p.gear,
      tuck: p.tuck,
      draft: p.draftAmount,
      slipstream: p.draftAmount,
      kerb: p.surfaceType === 'kerb' ? 1 : 0,
      gravel: p.surfaceType === 'gravel' ? 1 : 0,
      wet: p.surfaceType === 'wet' ? 1 : 0,
      leanDeg: p.leanDeg,
      tcsActive: p.tcsBar,
      camMode,
      active: snap.phase === 'racing' || snap.phase === 'countdown',
      paused: snap.phase === 'paused',
      dt: cdt,
    });

    updateHud(cdt);

    if (renderer && !contextLost) {
      const speedRatio = clamp(p.speedKmh / 330, 0, 1);
      const cfg = circuit.config;
      postPipeline.render({
        speedRatio,
        boost: p.draftAmount * 0.85,
        drift: clamp(p.slipAngle * 2.4, -1, 1),
        sunDir: biomeEnv.sunDir,
        sunShaftColor: cfg.sunColor,
        sunShaftWeight: cfg.id === 'silverstone-dusk' ? 0.58 : cfg.id === 'sepang-wet' ? 0.32 : 0.46,
        bloomStrength: cfg.id === 'sepang-wet' ? 0.16 : cfg.id === 'silverstone-dusk' ? 0.28 : 0.24,
        exposure: cfg.id === 'sepang-wet' ? 1.02 : cfg.id === 'silverstone-dusk' ? 1.06 : 1.08,
        aerialStrength: cfg.aerialStrength ?? 0.22,
        aerialColor: cfg.aerialColor ?? cfg.fogColor,
        aerialStart: cfg.aerialStart ?? 64,
        aerialEnd: cfg.aerialEnd ?? 340,
      });
    }
  }

  function loop(nowMs) {
    rafId = requestAnimationFrame(loop);
    if (!lastFrameMs) lastFrameMs = nowMs;
    const dt = clamp((nowMs - lastFrameMs) / 1000, 0.001, 0.05);
    lastFrameMs = nowMs;
    stepFrame(dt);
  }

  function getRealismAudit() {
    const p = sim.player;
    return buildRealismAuditReport({
      scene,
      renderer,
      proceduralNoise: true,
      noise: circuit.noise,
      getSurfaceBump: circuit.getSurfaceBump,
      env: biomeEnv,
      shadowRig,
      planarManager,
      tireVfx,
      headlightRig: playerRig.headlightRig,
      contactAo: playerRig.contactAo,
      postPipeline,
      trackShafts: circuit.getTrackShaftCount(),
      suspension: {
        heave: p.heave,
        roll: p.leanRad,
        pitch: p.pitchRad,
        slipAngle: p.slipAngle,
        isDrifting: p.isDrifting,
        compressions: [p.frontComp, p.frontComp, p.rearComp, p.rearComp],
      },
      surfaceType: p.surfaceType,
      pbrSets: [...bikeLib.pbrSets, ...circuit.pbrSets],
      fx: fxState,
    });
  }

  function getState() {
    const snap = sim.getSnapshot();
    const p = sim.player;
    return {
      phase: snap.phase,
      circuitId: selectedCircuitId,
      liveryId: selectedLiveryId,
      camMode,
      racingLine: selectedLine,
      tcsLevel: selectedTcs,
      raceLength: selectedLength,
      lap: p.lap,
      totalLaps: snap.totalLaps,
      position: p.position,
      totalRacers: snap.standings.length,
      speedKmh: Number(p.speedKmh.toFixed(1)),
      topSpeedKmh: snap.topSpeedKmh,
      gear: p.gear,
      rpm: Math.round(p.rpm),
      leanDeg: Number(p.leanDeg.toFixed(1)),
      slipAngle: Number(p.slipAngle.toFixed(4)),
      isDrifting: p.isDrifting,
      inSlipstream: p.inSlipstream,
      draftAmount: Number(p.draftAmount.toFixed(3)),
      surfaceType: p.surfaceType,
      cornerName: p.cornerName,
      cornerIndex: p.cornerIndex,
      tcsBar: Number(p.tcsBar.toFixed(3)),
      awBar: Number(p.awBar.toFixed(3)),
      ebBar: Number(p.ebBar.toFixed(3)),
      tireTempF: Number(p.tireTempF.toFixed(1)),
      tireTempR: Number(p.tireTempR.toFixed(1)),
      score: snap.score,
      overtakes: snap.overtakes,
      lastOvertakeText,
      raceTimeMs: snap.raceTimeMs,
      bestLapMs: snap.bestLapMs,
      fx: { ...fxState },
      rendererStats: getRendererStats(renderer),
    };
  }

  function teleportToCorner(idx = 0) {
    const res = sim.teleportToCorner(idx);
    goLightHideTimer = 0;
    updateStartLightsUi(0, false, false);
    syncAllBikeTransforms();
    camInitialized = false;
    updateCamera(0.016);
    updateHud(0.016);
    return res;
  }

  function triggerDrift(dur = 1.2) {
    const res = sim.triggerDrift(dur);
    goLightHideTimer = 0;
    updateStartLightsUi(0, false, false);
    syncAllBikeTransforms();
    emitTireEffects(0.05);
    updateHud(0.016);
    return res;
  }

  function dispose() {
    if (rafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    for (let i = 0; i < cleanupListeners.length; i += 1) {
      cleanupListeners[i]();
    }
    cleanupListeners.length = 0;
    if (unbindWebglRecovery) unbindWebglRecovery();
    if (fxHud) fxHud.dispose();
    audio.dispose();
    circuit.dispose();
    playerRig.dispose();
    for (let i = 0; i < aiRigs.length; i += 1) {
      aiRigs[i].dispose();
    }
    bikeLib.dispose();
    rainSystem.dispose();
    tireVfx.dispose();
    planarManager.dispose();
    shadowRig.dispose();
    biomeEnv.dispose();
    postPipeline.dispose();
    if (renderer && !customRenderer && typeof renderer.dispose === 'function') {
      renderer.dispose();
    }
  }

  applyBiomeForCircuit(circuit.config);
  applyAllFx();
  updateLiveryUi();
  updateCircuitUi();
  updateElectronicsUi();
  updateCamUi();
  updateMuteUi();
  refreshCareerStatsUi();
  syncTouchVisibility();
  setModalOpen('start');
  syncAllBikeTransforms();

  if (hasBrowserDom) {
    handleResize();
    prewarmRenderer();
    rafId = requestAnimationFrame(loop);
  }

  const publicApi = {
    getState,
    getRealismAudit,
    selectLivery,
    selectCircuit,
    startRace,
    setCamera,
    toggleRacingLine,
    teleportToCorner,
    triggerDrift,
    setFxLayer,
    setFxAll,
    stepFrame,
    dispose,
  };

  if (typeof window !== 'undefined' && hasBrowserDom) {
    window.__APEX_GP__ = publicApi;
    window.__GAME__ = publicApi;
    window.__GA_READY__ = true;
  }

  return publicApi;
}

if (typeof document !== 'undefined' && document.getElementById('game-canvas')) {
  createApexGpApp();
}
