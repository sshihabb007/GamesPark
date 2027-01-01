import {
  THREE,
  getQualityProfile,
  createCinemaRenderer,
  bindWebGLRecovery,
  createFxToggleHud,
  buildBiomeHdriEnvironment,
  createShadowSunRig,
  createDirectionalPlanarManager,
  createTireVfxPool,
  createRealismPostPipeline,
  buildRealismAuditReport,
} from '../../../js/three-realism-suite.js';

import {
  OUTLAW_BIKES,
  OUTLAW_BIKE_MAP,
  createBikePbrLibrary,
  createOutlawMotorcycle,
} from './outlaw-bikes.js';
import {
  CALIFORNIA_TRACKS,
  CALIFORNIA_TRACK_MAP,
  createCaliforniaTrack,
} from './california-tracks.js';
import { createBrawlSimulation } from './brawl-physics.js';
import { createRashAudio } from './audio.js';
import {
  VALID_TRACKS,
  VALID_BIKES,
  VALID_CAMS,
  loadSave,
  savePrefs,
  buyBike,
  repairBike,
  recordRace,
} from './storage.js';

const FX_LAYERS = [
  { id: 'pbr', label: 'PBR Normals & Roughness', defaultOn: true },
  { id: 'sky', label: 'HDRI Sky & IBL', defaultOn: true },
  { id: 'shadows', label: 'Soft Shadows & Contact AO', defaultOn: true },
  { id: 'water', label: 'Planar Reflections', defaultOn: true },
  { id: 'dust', label: 'Tire Plumes & Sparks', defaultOn: true },
  { id: 'volumetric', label: 'Headlights & Sun Shafts', defaultOn: true },
  { id: 'motion', label: 'Speed Blur & Bloom', defaultOn: true },
  { id: 'grade', label: 'ACES Sunset Grade', defaultOn: true },
];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function formatCash(amount) {
  return `$${Math.max(0, Math.round(Number(amount) || 0)).toLocaleString('en-US')}`;
}

function formatTimeMs(ms) {
  const safe = Math.max(0, Math.round(Number(ms) || 0));
  const mins = Math.floor(safe / 60000);
  const secs = Math.floor((safe % 60000) / 1000);
  const rem = safe % 1000;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(rem).padStart(3, '0')}`;
}

function formatTimeSecShort(sec) {
  const safe = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(2).padStart(5, '0')}`;
}

function formatMilesReadout(cur, total) {
  const c = Math.max(0, Number(cur) || 0).toFixed(1).padStart(4, '0');
  const t = Math.max(0.1, Number(total) || 5.3).toFixed(1).padStart(4, '0');
  return `${c} / ${t} mi`;
}

function bootRoadRash() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  const canvas = document.getElementById('game-canvas');
  if (!canvas) return null;

  const $ = (id) => document.getElementById(id);
  const dom = {
    world: $('world'),
    canvas,
    copFlash: $('cop-flash'),
    hudTrackName: $('hud-track-name'),
    hudCash: $('hud-cash'),
    hudScore: $('hud-score'),
    btnAutogas: $('btn-autogas'),
    btnCam: $('btn-cam'),
    btnTouchToggle: $('btn-touch-toggle'),
    btnMute: $('btn-mute'),
    iconSndOn: $('icon-snd-on'),
    iconSndOff: $('icon-snd-off'),
    btnRestart: $('btn-restart'),
    btnPause: $('btn-pause'),
    fxAnchor: $('fx-hud-anchor'),
    eventCallout: $('event-callout'),
    rashDash: $('rash-dash'),
    hudPlayerName: $('hud-player-name'),
    hudWeapon: $('hud-weapon'),
    hudHpFill: $('hud-hp-fill'),
    hudHpPct: $('hud-hp-pct'),
    hudBikeHpFill: $('hud-bike-hp-fill'),
    hudBikeHpPct: $('hud-bike-hp-pct'),
    needleMph: $('needle-mph'),
    needleRpm: $('needle-rpm'),
    hudMph: $('hud-mph'),
    hudGear: $('hud-gear'),
    hudPos: $('hud-pos'),
    hudMiles: $('hud-miles'),
    hudNitroFill: $('hud-nitro-fill'),
    hudRivalName: $('hud-rival-name'),
    hudRivalDelta: $('hud-rival-delta'),
    hudRivalHpFill: $('hud-rival-hp-fill'),
    hudRivalHpPct: $('hud-rival-hp-pct'),
    hudRivalTag: $('hud-rival-tag'),
    touchControls: $('touch-controls'),
    btnTouchLeft: $('btn-touch-left'),
    btnTouchUp: $('btn-touch-up'),
    btnTouchRight: $('btn-touch-right'),
    btnTouchStrike: $('btn-touch-strike'),
    touchStrikeLabel: $('touch-strike-label'),
    btnTouchKick: $('btn-touch-kick'),
    btnTouchNitro: $('btn-touch-nitro'),
    btnTouchBrake: $('btn-touch-brake'),
    startModal: $('start-modal'),
    shopCash: $('shop-cash'),
    btnRepairBike: $('btn-repair-bike'),
    repairCostLabel: $('repair-cost-label'),
    trackPills: $('track-pills'),
    trackTagline: $('track-tagline'),
    bikeGrid: $('bike-grid'),
    bikeTagline: $('bike-tagline'),
    bikeStatusNote: $('bike-status-note'),
    btnBuyBike: $('btn-buy-bike'),
    bikeStatSpeed: $('bike-stat-speed'),
    bikeValSpeed: $('bike-val-speed'),
    bikeStatArmor: $('bike-stat-armor'),
    bikeValArmor: $('bike-val-armor'),
    bikeStatHandling: $('bike-stat-handling'),
    bikeValHandling: $('bike-val-handling'),
    bikeStatNitro: $('bike-stat-nitro'),
    bikeValNitro: $('bike-val-nitro'),
    btnStart: $('btn-start'),
    readyBestPos: $('ready-best-pos'),
    readyKos: $('ready-kos'),
    readyTracks: $('ready-tracks'),
    readyPlays: $('ready-plays'),
    pauseModal: $('pause-modal'),
    pauseModeLabel: $('pause-mode-label'),
    btnResume: $('btn-resume'),
    btnPauseRestart: $('btn-pause-restart'),
    btnPauseGarage: $('btn-pause-garage'),
    finishModal: $('finish-modal'),
    finishCard: $('finish-card'),
    finishKicker: $('finish-kicker'),
    finishTitle: $('finish-title'),
    finishSub: $('finish-sub'),
    standing1: $('standing-1'),
    standing2: $('standing-2'),
    standing3: $('standing-3'),
    finishPos: $('finish-pos'),
    finishPrize: $('finish-prize'),
    finishKos: $('finish-kos'),
    finishTime: $('finish-time'),
    finishBestTime: $('finish-best-time'),
    finishWallet: $('finish-wallet'),
    btnFinishNext: $('btn-finish-next'),
    btnFinishRestart: $('btn-finish-restart'),
    btnFinishGarage: $('btn-finish-garage'),
  };

  let save = loadSave();
  let selectedTrackId = VALID_TRACKS.includes(save.trackId) ? save.trackId : 'the-city';
  let selectedBikeId = VALID_BIKES.includes(save.bikeId) ? save.bikeId : 'shuriken-400';
  let camMode = VALID_CAMS.includes(save.camMode) ? save.camMode : 'chase';
  let autoGas = Boolean(save.autoGas);
  let mode = 'garage'; // 'garage' | 'racing' | 'paused' | 'finished'
  let touchForceMode = 'auto'; // 'auto' | 'on' | 'off'

  const audio = createRashAudio(save.muted);
  const profile = getQualityProfile();
  const qualityTier = profile.tier || 'high';

  const renderer = createCinemaRenderer(canvas, { exposure: 1.0 });
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xd98f66, 0.0014);

  const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.2, 420);
  const env = buildBiomeHdriEnvironment(renderer, scene, 'california-sunset', {
    clouds: true,
    cloudCount: 44,
    cloudMinY: 46,
    cloudMaxY: 84,
  });
  const shadowRig = createShadowSunRig(scene, qualityTier, {
    renderer,
    sunDir: env.sunDir,
    frustumRadius: 42,
    sunColor: 0xffc688,
    sunIntensity: 2.35,
    hemiSky: 0xffd2a8,
    hemiGround: 0x2d1e28,
    hemiIntensity: 0.52,
    ambientColor: 0x5c443c,
    ambientIntensity: 0.12,
  });
  let planarManager = createDirectionalPlanarManager(renderer, qualityTier);
  const tireVfx = createTireVfxPool(scene, qualityTier);
  const postPipeline = createRealismPostPipeline(renderer, scene, camera, {
    tier: qualityTier,
    gradePreset: 'california-sunset',
    bloomStrength: 0.38,
    ssaoEnabled: true,
    ssaoStrength: 0.68,
    ssaoRadius: 0.88,
    fxaaEnabled: true,
    aerialStrength: 0.25,
    aerialColor: 0xe2986e,
    aerialStart: 56,
    aerialEnd: 340,
  });

  const pbrLib = createBikePbrLibrary();
  let track = null;
  let sim = null;
  let showcaseBike = null;
  let showcaseAngle = 0.58;
  let contextLost = false;
  let calloutTimer = 0;

  const fx = {
    pbr: true,
    sky: true,
    shadows: true,
    water: true,
    dust: true,
    volumetric: true,
    motion: true,
    grade: true,
  };

  function syncBikeAmbientMode() {
    const isDusk = Boolean(track && track.spec && track.spec.theme === 'sierra');
    if (showcaseBike && typeof showcaseBike.setAmbientMode === 'function') {
      showcaseBike.setAmbientMode(isDusk);
    }
    if (sim) {
      if (sim.playerBike && typeof sim.playerBike.setAmbientMode === 'function') {
        sim.playerBike.setAmbientMode(isDusk);
      }
      if (sim.copBike && typeof sim.copBike.setAmbientMode === 'function') {
        sim.copBike.setAmbientMode(isDusk);
      }
      for (let i = 0; i < sim.rivals.length; i += 1) {
        if (sim.rivals[i].bike && typeof sim.rivals[i].bike.setAmbientMode === 'function') {
          sim.rivals[i].bike.setAmbientMode(isDusk);
        }
      }
    }
  }

  function applyFxState() {
    env.setSkyVisible(fx.sky);
    shadowRig.setEnabled(fx.shadows);
    planarManager.setEnabled(fx.water);
    tireVfx.setEnabled(fx.dust);
    postPipeline.setMotionEnabled(fx.motion);
    postPipeline.setBloomEnabled(fx.motion);
    postPipeline.setColorGradingEnabled(fx.grade);
    postPipeline.setSunShaftsEnabled(fx.volumetric);
    postPipeline.setSsaoEnabled(fx.shadows);
    postPipeline.setFxaaEnabled(true);
    if (track) track.setFxState(fx);
    if (sim) sim.setFxState(fx);
    syncBikeAmbientMode();
    if (showcaseBike) {
      showcaseBike.setPbrEnabled(fx.pbr);
      showcaseBike.setVolumetricEnabled(fx.volumetric);
      showcaseBike.setShadowsEnabled(fx.shadows);
    }
  }

  function syncFxHudDom() {
    if (!dom.fxAnchor) return;
    let activeCount = 0;
    for (let i = 0; i < FX_LAYERS.length; i += 1) {
      const id = FX_LAYERS[i].id;
      const on = Boolean(fx[id]);
      if (on) activeCount += 1;
      const pill = dom.fxAnchor.querySelector(`[data-gp-fx-toggle="${id}"]`);
      if (pill) {
        pill.classList.toggle('is-on', on);
        const badge = pill.querySelector('.gp-fx-pill-state');
        if (badge) badge.textContent = on ? 'ON' : 'OFF';
      }
    }
    const header = dom.fxAnchor.querySelector('[data-gp-fx-toggle="drawer"]');
    if (header) {
      header.innerHTML = `<span class="gp-fx-dot"></span><span>FX Layers (${activeCount}/${FX_LAYERS.length})</span>`;
    }
  }

  const fxHud = createFxToggleHud(dom.fxAnchor || dom.world, FX_LAYERS, (nextState) => {
    for (const k of Object.keys(fx)) {
      if (k in nextState) fx[k] = Boolean(nextState[k]);
    }
    applyFxState();
  });

  function setFxLayer(id, on) {
    if (!(id in fx)) return { ...fx };
    fx[id] = Boolean(on);
    if (fxHud && fxHud.state) fxHud.state[id] = fx[id];
    applyFxState();
    syncFxHudDom();
    return { ...fx };
  }

  function setFxAll(on) {
    const val = Boolean(on);
    if (fxHud && typeof fxHud.setAll === 'function') {
      fxHud.setAll(val);
    } else {
      for (const k of Object.keys(fx)) fx[k] = val;
      applyFxState();
      syncFxHudDom();
    }
    return { ...fx };
  }

  function showCallout(text, kind = 'weapon', duration = 1.9) {
    if (!dom.eventCallout) return;
    dom.eventCallout.textContent = text;
    dom.eventCallout.className = `event-callout is-${kind}`;
    calloutTimer = Math.max(0.4, Number(duration) || 1.8);
  }

  function hideCallout() {
    if (!dom.eventCallout) return;
    dom.eventCallout.textContent = '';
    dom.eventCallout.className = 'event-callout is-hidden';
    calloutTimer = 0;
  }

  function rebuildShowcaseBike(bikeId) {
    if (showcaseBike) {
      if (showcaseBike.root.parent) showcaseBike.root.parent.remove(showcaseBike.root);
      showcaseBike.dispose();
      showcaseBike = null;
    }
    const spec = OUTLAW_BIKE_MAP[bikeId] || OUTLAW_BIKES[0];
    showcaseBike = createOutlawMotorcycle(
      {
        id: `showcase-${spec.id}`,
        bikeId: spec.id,
        spec,
        isPlayer: true,
        rider: {
          name: 'Shihab',
          jacket: 0x16181f,
          stripe: spec.accent,
          helmet: spec.primary,
          weapon: 'chain',
          isCop: false,
        },
      },
      pbrLib
    );
    showcaseBike.root.visible = mode === 'garage';
    scene.add(showcaseBike.root);
    positionShowcaseBike();
    applyFxState();
  }

  const _showSample = {};
  function positionShowcaseBike() {
    if (!showcaseBike || !track) return;
    track.sampleTrack(12, _showSample);
    const groundY = track.getGroundHeight(12, 0);
    showcaseBike.root.position.set(_showSample.x, groundY, _showSample.z);
    showcaseBike.root.rotation.set(0, _showSample.yaw + showcaseAngle, 0);
    showcaseBike.updateVisuals(
      {
        speedMps: 0,
        groundY,
        nitroActive: showcaseBike.spec.hasNitroThrusters,
        weapon: 'chain',
      },
      0.016
    );
  }

  function prewarmSceneShaders() {
    if (!renderer || !track) return;
    if (typeof renderer.compile === 'function') {
      renderer.compile(scene, camera);
    }
    if (planarManager && typeof track.selectActiveReflector === 'function') {
      const firstWet = track.spec.wetZones && track.spec.wetZones.length > 0 ? track.spec.wetZones[0] : 12;
      track.selectActiveReflector(firstWet);
      planarManager.update(scene, camera, firstWet, null, 0.016);
      track.selectActiveReflector(sim ? sim.player.s : 12);
    }
    postPipeline.render({
      speedRatio: 0,
      boost: 0,
      drift: 0,
      sunDir: env.sunDir,
      sunShaftWeight: track.spec.theme === 'sierra' ? 0.48 : 0.78,
      aerialStrength: 0.25,
      aerialColor: track.spec.aerialColor || 0xe2986e,
    });
  }

  function rebuildTrack(trackId) {
    const validId = VALID_TRACKS.includes(trackId) ? trackId : 'the-city';
    selectedTrackId = validId;

    if (sim) {
      sim.dispose();
      sim = null;
    }
    if (track) {
      track.dispose();
      track = null;
    }
    if (planarManager) {
      planarManager.dispose();
    }
    planarManager = createDirectionalPlanarManager(renderer, qualityTier);
    tireVfx.clear();

    track = createCaliforniaTrack(validId, { planarManager });
    scene.add(track.group);

    const spec = track.spec;
    scene.fog = new THREE.FogExp2(spec.fogColor, spec.fogDensity);
    env.setPreset(spec.biome, 1);
    shadowRig.setSunDir(env.sunDir);
    shadowRig.setColors({
      sun: spec.sunColor,
      hemiSky: spec.hemiSky,
      hemiGround: spec.hemiGround,
      ambient: spec.ambient,
      sunIntensity: spec.theme === 'sierra' ? 2.05 : spec.theme === 'city' ? 2.25 : 2.42,
      hemiIntensity: spec.theme === 'sierra' ? 0.44 : 0.52,
      ambientIntensity: spec.theme === 'sierra' ? 0.11 : 0.12,
    });
    postPipeline.setGradePreset(spec.gradePreset);
    postPipeline.setAerialPerspective({
      strength: 0.25,
      color: spec.aerialColor || 0xe2986e,
      start: spec.theme === 'coastal' ? 74 : 46,
      end: spec.theme === 'coastal' ? 380 : 320,
    });
    positionShowcaseBike();
    applyFxState();
    prewarmSceneShaders();
  }

  function getRepairCost(bikeId) {
    const dmg = Number(save.bikeDamage && save.bikeDamage[bikeId]) || 0;
    if (dmg <= 0) return 0;
    return Math.max(40, Math.round(dmg * 1.8));
  }

  function syncGarageUi() {
    save = loadSave();
    const tSpec = CALIFORNIA_TRACK_MAP[selectedTrackId] || CALIFORNIA_TRACKS[0];
    const bSpec = OUTLAW_BIKE_MAP[selectedBikeId] || OUTLAW_BIKES[0];
    const isOwned = save.ownedBikes.includes(bSpec.id);
    const dmg = Number(save.bikeDamage && save.bikeDamage[bSpec.id]) || 0;
    const repairFee = getRepairCost(bSpec.id);

    if (dom.shopCash) dom.shopCash.textContent = formatCash(save.cash);
    if (dom.hudCash) dom.hudCash.textContent = formatCash(save.cash);
    if (dom.hudTrackName) dom.hudTrackName.textContent = tSpec.name;
    if (dom.trackTagline) dom.trackTagline.textContent = tSpec.tagline;
    if (dom.bikeTagline) dom.bikeTagline.textContent = bSpec.tagline;

    if (dom.btnRepairBike && dom.repairCostLabel) {
      if (dmg <= 0) {
        dom.repairCostLabel.textContent = '100% OK';
        dom.btnRepairBike.disabled = true;
        dom.btnRepairBike.classList.add('is-full');
      } else {
        dom.repairCostLabel.textContent = `${100 - dmg}% · FIX ${formatCash(repairFee)}`;
        dom.btnRepairBike.disabled = save.cash < repairFee;
        dom.btnRepairBike.classList.remove('is-full');
      }
    }

    if (dom.trackPills) {
      const pills = dom.trackPills.querySelectorAll('[data-track]');
      for (let i = 0; i < pills.length; i += 1) {
        const pill = pills[i];
        const tid = pill.getAttribute('data-track');
        const active = tid === selectedTrackId;
        pill.classList.toggle('is-active', active);
        pill.classList.toggle('is-cleared', save.clearedTracks.includes(tid));
        pill.setAttribute('aria-checked', String(active));
      }
    }

    if (dom.bikeGrid) {
      const cards = dom.bikeGrid.querySelectorAll('[data-bike]');
      for (let i = 0; i < cards.length; i += 1) {
        const card = cards[i];
        const bid = card.getAttribute('data-bike');
        const owned = save.ownedBikes.includes(bid);
        const active = bid === selectedBikeId;
        card.classList.toggle('is-active', active);
        card.classList.toggle('is-owned', owned);
        card.setAttribute('aria-checked', String(active));
        const priceEl = card.querySelector(`[data-price-for="${bid}"]`);
        if (priceEl) {
          const spec = OUTLAW_BIKE_MAP[bid];
          priceEl.textContent = owned ? 'OWNED' : spec.price === 0 ? 'FREE' : formatCash(spec.price);
        }
      }
    }

    if (dom.bikeStatusNote && dom.btnBuyBike) {
      if (isOwned) {
        dom.bikeStatusNote.textContent = dmg > 0 ? `OWNED · ${100 - dmg}% INTEGRITY` : 'OWNED · READY TO BRAWL';
        dom.bikeStatusNote.classList.remove('is-test');
        dom.btnBuyBike.hidden = true;
      } else {
        dom.bikeStatusNote.textContent = `TEST RIDE READY · BUY FOR ${formatCash(bSpec.price)}`;
        dom.bikeStatusNote.classList.add('is-test');
        dom.btnBuyBike.hidden = false;
        dom.btnBuyBike.textContent = `BUY ${formatCash(bSpec.price)}`;
        dom.btnBuyBike.disabled = save.cash < bSpec.price;
      }
    }

    const s = bSpec.stats;
    if (dom.bikeStatSpeed) dom.bikeStatSpeed.style.width = `${s.speed}%`;
    if (dom.bikeValSpeed) dom.bikeValSpeed.textContent = String(s.speed);
    if (dom.bikeStatArmor) dom.bikeStatArmor.style.width = `${s.armor}%`;
    if (dom.bikeValArmor) dom.bikeValArmor.textContent = String(s.armor);
    if (dom.bikeStatHandling) dom.bikeStatHandling.style.width = `${s.handling}%`;
    if (dom.bikeValHandling) dom.bikeValHandling.textContent = String(s.handling);
    if (dom.bikeStatNitro) dom.bikeStatNitro.style.width = `${s.nitro}%`;
    if (dom.bikeValNitro) dom.bikeValNitro.textContent = String(s.nitro);

    if (dom.readyBestPos) dom.readyBestPos.textContent = save.bestFinishPos > 0 ? `#${save.bestFinishPos}` : '--';
    if (dom.readyKos) dom.readyKos.textContent = String(save.totalKOs || 0);
    if (dom.readyTracks) dom.readyTracks.textContent = `${save.clearedTracks.length} / ${VALID_TRACKS.length}`;
    if (dom.readyPlays) dom.readyPlays.textContent = String(save.plays || 0);

    syncTopControlsUi();
  }

  function syncTopControlsUi() {
    if (dom.btnAutogas) {
      dom.btnAutogas.classList.toggle('is-active', autoGas);
      dom.btnAutogas.setAttribute('aria-pressed', String(autoGas));
    }
    if (dom.btnCam) {
      dom.btnCam.textContent = `CAM: ${camMode.toUpperCase()}`;
    }
    const isMuted = audio.isMuted();
    if (dom.btnMute) dom.btnMute.setAttribute('aria-pressed', String(isMuted));
    if (dom.iconSndOn) dom.iconSndOn.hidden = isMuted;
    if (dom.iconSndOff) dom.iconSndOff.hidden = !isMuted;

    const showRaceBtns = mode === 'racing' || mode === 'paused';
    if (dom.btnRestart) dom.btnRestart.hidden = !showRaceBtns;
    if (dom.btnPause) dom.btnPause.hidden = !showRaceBtns;
  }

  function syncTouchVisibility() {
    const isTouchEnv = Boolean(window.GamesParkLandscape && window.GamesParkLandscape.isTouchDevice());
    const show =
      mode === 'racing' &&
      (touchForceMode === 'on' || (touchForceMode === 'auto' && isTouchEnv));
    if (dom.touchControls) {
      dom.touchControls.classList.toggle('is-visible', show);
      dom.touchControls.classList.toggle('is-forced-off', touchForceMode === 'off');
    }
    document.body.classList.toggle('touch-forced-on', touchForceMode === 'on' && mode === 'racing');
    document.body.classList.toggle('touch-forced-off', touchForceMode === 'off');
    document.body.classList.toggle('touch-active', show);
    if (dom.btnTouchToggle) {
      dom.btnTouchToggle.classList.toggle('is-active', show);
      dom.btnTouchToggle.setAttribute('aria-pressed', String(show));
    }
    if (window.GamesParkLandscape && typeof window.GamesParkLandscape.refresh === 'function') {
      window.GamesParkLandscape.refresh();
    }
  }

  function handleRaceFinish(result) {
    mode = 'finished';
    audio.updateEngine({ active: false, paused: false, dt: 0.016 });
    const isOwned = save.ownedBikes.includes(result.bikeId);
    const effectivePrize = isOwned ? result.prizeCash : Math.round(result.prizeCash * 0.5);

    save = recordRace({
      trackId: result.trackId,
      bikeId: result.bikeId,
      position: result.position,
      timeMs: result.timeMs,
      prizeCash: effectivePrize,
      kos: result.kos,
      score: result.score,
      busted: result.busted,
      wrecked: result.wrecked,
      bikeHealthPct: result.bikeHealthPct,
      qualified: result.qualified,
    });

    if (dom.finishCard) {
      dom.finishCard.classList.toggle('is-win', result.qualified);
      dom.finishCard.classList.toggle('is-busted', result.busted);
      dom.finishCard.classList.toggle('is-wrecked', result.wrecked);
    }

    if (result.busted) {
      if (dom.finishKicker) dom.finishKicker.textContent = "CHP ARREST · OFFICER O'LEARY";
      if (dom.finishTitle) dom.finishTitle.textContent = 'BUSTED!';
      if (dom.finishSub) dom.finishSub.textContent = "Officer O'Leary collared you on the California asphalt. Shake him off next run!";
    } else if (result.wrecked) {
      if (dom.finishKicker) dom.finishKicker.textContent = 'MOTORCYCLE TOTALED';
      if (dom.finishTitle) dom.finishTitle.textContent = 'BIKE WRECKED!';
      if (dom.finishSub) dom.finishSub.textContent = 'Your frame took too many impacts. Repair it in the Outlaw Bike Shop!';
    } else {
      const ord = result.position === 1 ? '1ST' : result.position === 2 ? '2ND' : result.position === 3 ? '3RD' : `${result.position}TH`;
      if (dom.finishKicker) dom.finishKicker.textContent = `${track.spec.name} · CALIFORNIA STANDINGS`;
      if (dom.finishTitle) {
        dom.finishTitle.textContent = result.qualified ? `${ord} PLACE — QUALIFIED!` : `${ord} PLACE FINISH`;
      }
      if (dom.finishSub) {
        dom.finishSub.textContent = result.qualified
          ? isOwned
            ? 'You dominated the California pack and pocketed the outlaw purse.'
            : 'Podium on a test ride! Half purse earned — buy the bike to keep full prizes.'
          : 'Finish top 3 to clear this California track and collect big outlaw purses.';
      }
    }

    const rowEls = [dom.standing1, dom.standing2, dom.standing3];
    const ranks = ['1ST', '2ND', '3RD'];
    for (let i = 0; i < 3; i += 1) {
      const row = rowEls[i];
      const st = result.standings[i];
      if (!row || !st) continue;
      row.classList.toggle('is-player', Boolean(st.isPlayer));
      const rEl = row.querySelector('.st-rank');
      const nEl = row.querySelector('.st-name');
      const tEl = row.querySelector('.st-time');
      if (rEl) rEl.textContent = ranks[i];
      if (nEl) nEl.textContent = st.name;
      if (tEl) tEl.textContent = formatTimeSecShort(st.timeSec);
    }

    if (dom.finishPos) dom.finishPos.textContent = `${result.position} / 12`;
    if (dom.finishPrize) dom.finishPrize.textContent = `+${formatCash(effectivePrize)}`;
    if (dom.finishKos) dom.finishKos.textContent = String(result.kos);
    if (dom.finishTime) dom.finishTime.textContent = formatTimeMs(result.timeMs);
    const trackBest = save.bestTimesMs && save.bestTimesMs[result.trackId];
    if (dom.finishBestTime) dom.finishBestTime.textContent = trackBest ? formatTimeMs(trackBest) : '--:--.---';
    if (dom.finishWallet) dom.finishWallet.textContent = formatCash(save.cash);

    const curIdx = VALID_TRACKS.indexOf(selectedTrackId);
    const hasNext = result.qualified && curIdx >= 0 && curIdx < VALID_TRACKS.length - 1;
    if (dom.btnFinishNext) dom.btnFinishNext.hidden = !hasNext;

    document.body.classList.add('modal-open');
    if (dom.finishModal) dom.finishModal.hidden = false;
    if (dom.copFlash) dom.copFlash.classList.remove('is-active');
    syncTopControlsUi();
    syncTouchVisibility();
    syncGarageUi();
  }

  function startRace(opts = {}) {
    audio.unlock();
    if (opts && opts.trackId && VALID_TRACKS.includes(opts.trackId) && opts.trackId !== selectedTrackId) {
      rebuildTrack(opts.trackId);
    }
    if (opts && opts.bikeId && VALID_BIKES.includes(opts.bikeId)) {
      selectedBikeId = opts.bikeId;
    }

    if (sim) {
      sim.dispose();
      sim = null;
    }
    tireVfx.clear();

    const dmg = Number(save.bikeDamage && save.bikeDamage[selectedBikeId]) || 0;
    sim = createBrawlSimulation({
      scene,
      track,
      bikeId: selectedBikeId,
      initialBikeDamage: dmg,
      pbrLib,
      tireVfx,
      audio,
      onCallout: showCallout,
      onFinish: handleRaceFinish,
    });
    sim.setFxState(fx);
    syncBikeAmbientMode();
    prewarmSceneShaders();

    if (showcaseBike) showcaseBike.root.visible = false;
    mode = 'racing';
    document.body.classList.remove('modal-open');
    if (dom.startModal) dom.startModal.hidden = true;
    if (dom.pauseModal) dom.pauseModal.hidden = true;
    if (dom.finishModal) dom.finishModal.hidden = true;

    hideCallout();
    showCallout(`${track.spec.name} · BRAWL ON!`, 'win', 1.8);
    audio.setPaused(false);
    syncTopControlsUi();
    syncTouchVisibility();
    updateRaceHud(sim.getTelemetry());
    return getState();
  }

  function openGarage() {
    mode = 'garage';
    audio.updateEngine({ active: false, paused: false, dt: 0.016 });
    if (sim) {
      sim.dispose();
      sim = null;
    }
    tireVfx.clear();
    hideCallout();
    if (dom.copFlash) dom.copFlash.classList.remove('is-active');
    if (dom.pauseModal) dom.pauseModal.hidden = true;
    if (dom.finishModal) dom.finishModal.hidden = true;
    if (dom.startModal) dom.startModal.hidden = false;
    document.body.classList.add('modal-open');
    rebuildShowcaseBike(selectedBikeId);
    syncGarageUi();
    syncTouchVisibility();
  }

  function setPaused(nextPaused) {
    if (mode !== 'racing' && mode !== 'paused') return;
    const wantPause = Boolean(nextPaused);
    mode = wantPause ? 'paused' : 'racing';
    audio.setPaused(wantPause);
    if (dom.pauseModal) dom.pauseModal.hidden = !wantPause;
    document.body.classList.toggle('modal-open', wantPause);
    syncTopControlsUi();
    syncTouchVisibility();
  }

  function selectTrack(trackId) {
    if (!VALID_TRACKS.includes(trackId)) return selectedTrackId;
    rebuildTrack(trackId);
    save = savePrefs({ trackId: selectedTrackId });
    syncGarageUi();
    return selectedTrackId;
  }

  function selectBike(bikeId) {
    if (!VALID_BIKES.includes(bikeId)) return selectedBikeId;
    selectedBikeId = bikeId;
    if (save.ownedBikes.includes(bikeId)) {
      save = savePrefs({ bikeId });
    }
    if (mode === 'garage') {
      rebuildShowcaseBike(selectedBikeId);
    } else if (mode === 'racing') {
      startRace({ trackId: selectedTrackId, bikeId: selectedBikeId });
    }
    syncGarageUi();
    return selectedBikeId;
  }

  // Input State (Desktop + Mouse + GamesParkLandscape Circle D-Pad v2 & MOBA Arc)
  const keys = Object.create(null);
  const touchState = { left: false, right: false, up: false, brake: false, nitro: false };
  let analogSteer = 0;
  let analogGas = 0;
  let queuedStrike = false;
  let queuedKick = false;

  function clearInputs() {
    for (const k of Object.keys(keys)) keys[k] = false;
    touchState.left = false;
    touchState.right = false;
    touchState.up = false;
    touchState.brake = false;
    touchState.nitro = false;
    analogSteer = 0;
    analogGas = 0;
    queuedStrike = false;
    queuedKick = false;
  }

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    audio.unlock();
    const firstPress = !keys[code];
    keys[code] = true;

    if (!firstPress) return;
    if (code === 'KeyP' || code === 'Escape') {
      if (mode === 'racing') setPaused(true);
      else if (mode === 'paused') setPaused(false);
    } else if (code === 'KeyM') {
      audio.setMuted(!audio.isMuted());
      save = savePrefs({ muted: audio.isMuted() });
      syncTopControlsUi();
    } else if (code === 'KeyG') {
      autoGas = !autoGas;
      save = savePrefs({ autoGas });
      syncTopControlsUi();
      if (mode === 'racing') showCallout(autoGas ? 'AUTO-GAS ON' : 'AUTO-GAS OFF', 'nitro', 1.1);
    } else if (code === 'KeyC') {
      const idx = (VALID_CAMS.indexOf(camMode) + 1) % VALID_CAMS.length;
      camMode = VALID_CAMS[idx];
      save = savePrefs({ camMode });
      syncTopControlsUi();
    } else if (code === 'KeyR' && (mode === 'racing' || mode === 'paused')) {
      startRace();
    } else if (mode === 'racing' && (code === 'Space' || code === 'KeyJ')) {
      queuedStrike = true;
    } else if (mode === 'racing' && (code === 'KeyK' || code === 'KeyX')) {
      queuedKick = true;
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });
  window.addEventListener('blur', clearInputs);

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mousedown', (e) => {
    if (mode !== 'racing') return;
    audio.unlock();
    if (e.button === 0) queuedStrike = true;
    else if (e.button === 2) queuedKick = true;
  });

  function bindHoldButton(btn, keyName) {
    if (!btn) return;
    const onDown = (e) => {
      e.preventDefault();
      audio.unlock();
      touchState[keyName] = true;
      btn.classList.add('is-pressed');
    };
    const onUp = (e) => {
      if (e) e.preventDefault();
      touchState[keyName] = false;
      btn.classList.remove('is-pressed');
    };
    btn.addEventListener('pointerdown', onDown);
    btn.addEventListener('pointerup', onUp);
    btn.addEventListener('pointercancel', onUp);
    btn.addEventListener('pointerleave', onUp);
  }

  bindHoldButton(dom.btnTouchLeft, 'left');
  bindHoldButton(dom.btnTouchRight, 'right');
  bindHoldButton(dom.btnTouchUp, 'up');
  bindHoldButton(dom.btnTouchBrake, 'brake');
  bindHoldButton(dom.btnTouchNitro, 'nitro');

  if (dom.btnTouchStrike) {
    dom.btnTouchStrike.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      audio.unlock();
      queuedStrike = true;
      dom.btnTouchStrike.classList.add('is-pressed');
    });
    const clearSt = () => dom.btnTouchStrike.classList.remove('is-pressed');
    dom.btnTouchStrike.addEventListener('pointerup', clearSt);
    dom.btnTouchStrike.addEventListener('pointercancel', clearSt);
  }
  if (dom.btnTouchKick) {
    dom.btnTouchKick.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      audio.unlock();
      queuedKick = true;
      dom.btnTouchKick.classList.add('is-pressed');
    });
    const clearKk = () => dom.btnTouchKick.classList.remove('is-pressed');
    dom.btnTouchKick.addEventListener('pointerup', clearKk);
    dom.btnTouchKick.addEventListener('pointercancel', clearKk);
  }

  if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onDpadAnalog === 'function') {
    window.GamesParkLandscape.onDpadAnalog((vec) => {
      if (!vec) return;
      analogSteer = clamp(Number(vec.x) || 0, -1, 1);
      analogGas = vec.y < -0.25 ? clamp(-vec.y, 0, 1) : 0;
    });
  }
  if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onChange === 'function') {
    window.GamesParkLandscape.onChange(() => {
      handleResize();
      syncTouchVisibility();
    });
  }

  // UI Button Listeners
  if (dom.trackPills) {
    dom.trackPills.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-track]');
      if (!btn) return;
      audio.unlock();
      selectTrack(btn.getAttribute('data-track'));
    });
  }
  if (dom.bikeGrid) {
    dom.bikeGrid.addEventListener('click', (e) => {
      const card = e.target.closest('[data-bike]');
      if (!card) return;
      audio.unlock();
      selectBike(card.getAttribute('data-bike'));
    });
  }
  if (dom.btnBuyBike) {
    dom.btnBuyBike.addEventListener('click', () => {
      audio.unlock();
      const res = buyBike(selectedBikeId);
      if (res.ok) {
        save = res.save;
        audio.playCashChime();
        syncGarageUi();
      }
    });
  }
  if (dom.btnRepairBike) {
    dom.btnRepairBike.addEventListener('click', () => {
      audio.unlock();
      const fee = getRepairCost(selectedBikeId);
      const res = repairBike(selectedBikeId, fee);
      if (res.ok) {
        save = res.save;
        audio.playCashChime();
        syncGarageUi();
      }
    });
  }
  if (dom.btnStart) dom.btnStart.addEventListener('click', () => startRace());
  if (dom.btnResume) dom.btnResume.addEventListener('click', () => setPaused(false));
  if (dom.btnPause) dom.btnPause.addEventListener('click', () => setPaused(mode === 'racing'));
  if (dom.btnRestart) dom.btnRestart.addEventListener('click', () => startRace());
  if (dom.btnPauseRestart) dom.btnPauseRestart.addEventListener('click', () => startRace());
  if (dom.btnPauseGarage) dom.btnPauseGarage.addEventListener('click', () => openGarage());
  if (dom.btnFinishRestart) dom.btnFinishRestart.addEventListener('click', () => startRace());
  if (dom.btnFinishGarage) dom.btnFinishGarage.addEventListener('click', () => openGarage());
  if (dom.btnFinishNext) {
    dom.btnFinishNext.addEventListener('click', () => {
      const idx = VALID_TRACKS.indexOf(selectedTrackId);
      if (idx >= 0 && idx < VALID_TRACKS.length - 1) {
        selectTrack(VALID_TRACKS[idx + 1]);
      }
      startRace();
    });
  }
  if (dom.btnAutogas) {
    dom.btnAutogas.addEventListener('click', () => {
      autoGas = !autoGas;
      save = savePrefs({ autoGas });
      syncTopControlsUi();
    });
  }
  if (dom.btnCam) {
    dom.btnCam.addEventListener('click', () => {
      const idx = (VALID_CAMS.indexOf(camMode) + 1) % VALID_CAMS.length;
      camMode = VALID_CAMS[idx];
      save = savePrefs({ camMode });
      syncTopControlsUi();
    });
  }
  if (dom.btnMute) {
    dom.btnMute.addEventListener('click', () => {
      audio.setMuted(!audio.isMuted());
      save = savePrefs({ muted: audio.isMuted() });
      syncTopControlsUi();
    });
  }
  if (dom.btnTouchToggle) {
    dom.btnTouchToggle.addEventListener('click', () => {
      const curVisible = dom.touchControls && dom.touchControls.classList.contains('is-visible');
      touchForceMode = curVisible ? 'off' : 'on';
      syncTouchVisibility();
    });
  }

  function updateRaceHud(tel) {
    if (!tel) return;
    const mphDeg = -130 + clamp(tel.mph / 200, 0, 1) * 260;
    const rpmDeg = -130 + clamp(tel.rpm / 12000, 0, 1) * 260;
    if (dom.needleMph) dom.needleMph.style.transform = `rotate(${mphDeg.toFixed(1)}deg)`;
    if (dom.needleRpm) dom.needleRpm.style.transform = `rotate(${rpmDeg.toFixed(1)}deg)`;
    if (dom.hudMph) dom.hudMph.textContent = String(tel.mph);
    if (dom.hudGear) dom.hudGear.textContent = String(tel.gear);
    if (dom.hudPos) dom.hudPos.textContent = `${tel.pos} / ${tel.totalRiders}`;
    if (dom.hudMiles) dom.hudMiles.textContent = formatMilesReadout(tel.miles, tel.totalMiles);
    if (dom.hudNitroFill) dom.hudNitroFill.style.width = `${clamp(tel.nitroPct, 0, 100)}%`;
    if (dom.hudScore) dom.hudScore.textContent = tel.score.toLocaleString('en-US');

    if (dom.hudWeapon) {
      dom.hudWeapon.textContent = tel.weapon.toUpperCase();
      dom.hudWeapon.setAttribute('data-weapon', tel.weapon);
    }
    if (dom.touchStrikeLabel) {
      dom.touchStrikeLabel.textContent = tel.weapon === 'fists' ? 'STRIKE' : tel.weapon.toUpperCase();
    }

    if (dom.hudHpFill) {
      dom.hudHpFill.style.width = `${clamp(tel.hpPct, 0, 100)}%`;
      dom.hudHpFill.classList.toggle('is-warn', tel.hpPct < 55 && tel.hpPct >= 28);
      dom.hudHpFill.classList.toggle('is-danger', tel.hpPct < 28);
    }
    if (dom.hudHpPct) dom.hudHpPct.textContent = String(tel.hpPct);

    if (dom.hudBikeHpFill) {
      dom.hudBikeHpFill.style.width = `${clamp(tel.bikeHpPct, 0, 100)}%`;
      dom.hudBikeHpFill.classList.toggle('is-warn', tel.bikeHpPct < 55 && tel.bikeHpPct >= 28);
      dom.hudBikeHpFill.classList.toggle('is-danger', tel.bikeHpPct < 28);
    }
    if (dom.hudBikeHpPct) dom.hudBikeHpPct.textContent = String(tel.bikeHpPct);

    if (dom.rashDash) {
      dom.rashDash.classList.toggle('is-nitro', Boolean(tel.nitroActive));
      dom.rashDash.classList.toggle('is-cop-near', Boolean(tel.copNear));
    }
    if (dom.copFlash) {
      dom.copFlash.classList.toggle('is-active', Boolean(tel.copNear));
    }

    const riv = tel.nearestRival;
    if (riv) {
      if (dom.hudRivalName) {
        dom.hudRivalName.textContent = riv.name;
        dom.hudRivalName.classList.toggle('is-cop', riv.isCop);
      }
      if (dom.hudRivalDelta) {
        dom.hudRivalDelta.textContent = riv.deltaText;
        dom.hudRivalDelta.classList.toggle('is-behind', !riv.isAhead);
      }
      if (dom.hudRivalHpFill) {
        dom.hudRivalHpFill.style.width = `${clamp(riv.hpPct, 0, 100)}%`;
        dom.hudRivalHpFill.classList.toggle('is-cop', riv.isCop);
      }
      if (dom.hudRivalHpPct) dom.hudRivalHpPct.textContent = String(riv.hpPct);
      if (dom.hudRivalTag) {
        dom.hudRivalTag.textContent = riv.tag;
        dom.hudRivalTag.classList.toggle('is-cop', riv.isCop);
      }
    }
  }

  // Dynamic Camera Rig (Garage Showcase + Chase / Fairing / Helmet)
  const _camTarget = new THREE.Vector3();
  const _camDesired = new THREE.Vector3();
  const _camFwd = new THREE.Vector3();
  const _camSample = {};
  let smoothCamReady = false;

  function updateCamera(dt) {
    if (mode === 'garage' && track && showcaseBike) {
      showcaseAngle += dt * 0.42;
      positionShowcaseBike();
      track.sampleTrack(12, _camSample);
      const bx = showcaseBike.root.position.x;
      const by = showcaseBike.root.position.y;
      const bz = showcaseBike.root.position.z;
      // Offset look target to the left so the motorcycle sits prominently in the right 55% clear of the left-docked shop card
      const sideOffsetX = -_camSample.rx * 1.15;
      const sideOffsetZ = -_camSample.rz * 1.15;
      camera.fov = 44;
      camera.updateProjectionMatrix();
      camera.position.set(
        bx + _camSample.rx * 2.15 - _camSample.tx * 4.35,
        by + 1.52,
        bz + _camSample.rz * 2.15 - _camSample.tz * 4.35
      );
      camera.lookAt(bx + sideOffsetX, by + 0.85, bz + sideOffsetZ);
      shadowRig.updateTarget(showcaseBike.root.position, _camFwd.set(_camSample.tx, 0, _camSample.tz), 26);
      smoothCamReady = false;
      return;
    }

    if (!sim || !track) return;
    const p = sim.player;
    track.sampleTrack(p.s, _camSample);
    const speedRatio = clamp(p.speed / 85, 0, 1);
    const shakeX = (Math.random() - 0.5) * sim.getTelemetry().cameraShake * 0.25;
    const shakeY = (Math.random() - 0.5) * sim.getTelemetry().cameraShake * 0.2;

    if (camMode === 'fairing' && p.state === 'riding') {
      camera.fov = 68 + speedRatio * 14 + (p.nitroActive ? 7 : 0);
      camera.updateProjectionMatrix();
      _camDesired.set(
        p.worldX + _camSample.tx * 0.35 + shakeX * 0.3,
        p.worldY + 1.24 + shakeY * 0.3,
        p.worldZ + _camSample.tz * 0.35
      );
      _camTarget.set(
        p.worldX + _camSample.tx * 24,
        p.worldY + 1.05 + _camSample.slope * 22,
        p.worldZ + _camSample.tz * 24
      );
      camera.position.copy(_camDesired);
      camera.lookAt(_camTarget);
      camera.rotation.z -= p.leanRoll * 0.28;
    } else if (camMode === 'helmet' && p.state === 'riding') {
      camera.fov = 72 + speedRatio * 12 + (p.nitroActive ? 6 : 0);
      camera.updateProjectionMatrix();
      _camDesired.set(
        p.worldX - _camSample.tx * 0.1 + shakeX * 0.25,
        p.worldY + 1.48 + shakeY * 0.25,
        p.worldZ - _camSample.tz * 0.1
      );
      _camTarget.set(
        p.worldX + _camSample.tx * 26,
        p.worldY + 1.22 + _camSample.slope * 24,
        p.worldZ + _camSample.tz * 26
      );
      camera.position.copy(_camDesired);
      camera.lookAt(_camTarget);
      camera.rotation.z -= p.leanRoll * 0.42;
    } else {
      const targetFov = 60 + speedRatio * 15 + (p.nitroActive ? 8 : 0);
      camera.fov = camera.fov + (targetFov - camera.fov) * clamp(dt * 8, 0, 1);
      camera.updateProjectionMatrix();

      const backDist = p.state === 'sprint_back' ? 6.8 : 5.15 + speedRatio * 0.85;
      const upHeight = p.state === 'sprint_back' ? 2.65 : 2.18 + p.airHeight * 0.22;
      const driftLead = -p.slipAngle * 1.45;
      _camDesired.set(
        p.worldX - _camSample.tx * backDist + _camSample.rx * driftLead + shakeX,
        p.worldY + upHeight + shakeY,
        p.worldZ - _camSample.tz * backDist + _camSample.rz * driftLead
      );
      _camTarget.set(
        p.worldX + _camSample.tx * 16,
        p.worldY + 1.15 + _camSample.slope * 12,
        p.worldZ + _camSample.tz * 16
      );

      if (!smoothCamReady) {
        camera.position.copy(_camDesired);
        smoothCamReady = true;
      } else {
        camera.position.lerp(_camDesired, clamp(dt * 11, 0, 1));
      }
      camera.lookAt(_camTarget);
      camera.rotation.z -= p.leanRoll * 0.14;
    }

    _camFwd.set(_camSample.tx, 0, _camSample.tz);
    shadowRig.updateTarget(sim.playerBike.root.position, _camFwd, 42);
  }

  function handleResize() {
    const stageSize =
      window.GamesParkLandscape && typeof window.GamesParkLandscape.getStageSize === 'function'
        ? window.GamesParkLandscape.getStageSize(dom.world)
        : {
            width: Math.max(1, dom.world ? dom.world.clientWidth : window.innerWidth),
            height: Math.max(1, dom.world ? dom.world.clientHeight : window.innerHeight),
          };
    const w = Math.max(2, Math.round(stageSize.width));
    const h = Math.max(2, Math.round(stageSize.height));
    const dpr = Math.min(window.devicePixelRatio || 1, profile.dprCap || 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    postPipeline.setSize(w, h, dpr);
    if (planarManager) planarManager.resize(w * dpr, h * dpr);
  }

  window.addEventListener('resize', handleResize);
  bindWebGLRecovery(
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

  // Initialize first track & rotating garage showcase
  rebuildTrack(selectedTrackId);
  rebuildShowcaseBike(selectedBikeId);
  syncGarageUi();
  handleResize();
  syncTouchVisibility();

  // Main Animation Loop
  let lastTs = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = clamp((now - lastTs) / 1000, 0.001, 0.05);
    lastTs = now;
    if (contextLost) return;

    if (calloutTimer > 0) {
      calloutTimer -= dt;
      if (calloutTimer <= 0) hideCallout();
    }

    let tel = null;
    if (mode === 'racing' && sim) {
      const steerKey =
        (keys.KeyD || keys.ArrowRight || touchState.right ? 1 : 0) -
        (keys.KeyA || keys.ArrowLeft || touchState.left ? 1 : 0);
      const steer = Math.abs(analogSteer) > 0.08 ? analogSteer : steerKey;
      const gasPressed =
        Boolean(keys.KeyW || keys.ArrowUp || touchState.up) || analogGas > 0.1 || autoGas;
      const brakePressed = Boolean(keys.KeyS || keys.ArrowDown || touchState.brake);
      const nitroPressed = Boolean(keys.ShiftLeft || keys.ShiftRight || touchState.nitro);

      sim.step(dt, {
        throttle: brakePressed && !gasPressed ? 0 : gasPressed ? 1 : 0,
        brake: brakePressed ? 1 : 0,
        steer,
        nitro: nitroPressed,
        strikePressed: queuedStrike,
        kickPressed: queuedKick,
      });
      queuedStrike = false;
      queuedKick = false;

      tel = sim.getTelemetry();
      updateRaceHud(tel);
    }

    updateCamera(dt);
    env.update(dt, camera.position);
    if (track && track.foliageFactory) {
      track.foliageFactory.updateWind(dt);
    }

    if (sim) {
      const pS = sim.player.s;
      const nearbyRivals = [];
      for (let i = 0; i < sim.rivals.length; i += 1) {
        const r = sim.rivals[i];
        const ds = r.s - pS;
        const vis = ds >= -16 && ds <= 215;
        r.bike.root.visible = vis;
        if (vis && Math.abs(ds) <= 28) {
          nearbyRivals.push({ r, absD: Math.abs(ds) });
        } else if (typeof r.bike.setShadowCastEnabled === 'function') {
          r.bike.setShadowCastEnabled(false);
        }
      }
      if (nearbyRivals.length > 3) {
        nearbyRivals.sort((a, b) => a.absD - b.absD);
      }
      for (let i = 0; i < nearbyRivals.length; i += 1) {
        const b = nearbyRivals[i].r.bike;
        if (typeof b.setShadowCastEnabled === 'function') {
          b.setShadowCastEnabled(i < 3);
        }
      }
      if (sim.copBike && typeof sim.copBike.setShadowCastEnabled === 'function') {
        sim.copBike.setShadowCastEnabled(Boolean(sim.cop.active && Math.abs(sim.cop.s - pS) <= 32));
      }
      for (let i = 0; i < sim.traffic.length; i += 1) {
        const car = sim.traffic[i];
        const ds = car.s - pS;
        const vis = ds >= -18 && ds <= 215;
        car.mesh.root.visible = vis;
        if (typeof car.mesh.setShadowCastEnabled === 'function') {
          car.mesh.setShadowCastEnabled(vis && Math.abs(ds) <= 32);
        }
      }
    }

    if (planarManager && track) {
      const playerS = sim ? sim.player.s : 12;
      if (typeof track.selectActiveReflector === 'function') {
        track.selectActiveReflector(playerS);
      }
      const hiddenForReflect = [];
      if (sim) {
        const isDusk = Boolean(track && track.spec && track.spec.theme === 'sierra');
        for (let i = 0; i < sim.rivals.length; i += 1) {
          const r = sim.rivals[i];
          const absDs = Math.abs(r.s - playerS);
          if (isDusk && r.bike.headlightRig && r.bike.headlightRig.group) {
            r.bike.headlightRig.group.visible = fx.volumetric && absDs < 32;
          }
          if (r.bike.root.visible && absDs > 24) {
            r.bike.root.visible = false;
            hiddenForReflect.push(r.bike.root);
          }
        }
        for (let i = 0; i < sim.traffic.length; i += 1) {
          const car = sim.traffic[i];
          if (car.mesh.root.visible && Math.abs(car.s - playerS) > 34) {
            car.mesh.root.visible = false;
            hiddenForReflect.push(car.mesh.root);
          }
        }
      }
      planarManager.update(scene, camera, playerS, null, dt);
      for (let i = 0; i < hiddenForReflect.length; i += 1) {
        hiddenForReflect[i].visible = true;
      }
    }

    const postParams = {
      speedRatio: tel ? tel.speedRatio : 0,
      boost: tel && tel.nitroActive ? 0.85 : 0,
      drift: tel ? clamp(tel.slipAngle * 1.9, -1, 1) : 0,
      sunDir: env.sunDir,
      sunShaftWeight: track && track.spec.theme === 'sierra' ? 0.48 : 0.78,
      aerialStrength: 0.25,
      aerialColor: track && track.spec.aerialColor ? track.spec.aerialColor : 0xe69c6e,
    };
    postPipeline.render(postParams);
  }
  requestAnimationFrame(animate);

  // Public QA & Debug Contract (`window.__ROAD_RASH__` + `window.__GAME__`)
  function getRealismAudit() {
    const activeBike = sim ? sim.playerBike : showcaseBike;
    const pbrSets = [...pbrLib.pbrSets, ...(track ? track.pbrSets : [])];
    return buildRealismAuditReport({
      scene,
      renderer,
      proceduralNoise: true,
      noise: track ? track.noise : null,
      getSurfaceBump: track ? track.getSurfaceBump : null,
      env,
      shadowRig,
      planarManager,
      tireVfx,
      headlightRig: activeBike ? activeBike.headlightRig : null,
      contactAo: activeBike ? activeBike.contactAo : null,
      postPipeline,
      suspension: sim
        ? sim.getSuspensionAudit()
        : { heave: 0, roll: 0, pitch: 0, slipAngle: 0, isDrifting: false, compressions: [0, 0, 0, 0] },
      surfaceType: sim ? sim.getSurfaceType() : 'asphalt',
      trackShafts: track ? track.shaftCount : 0,
      fx,
      pbrSets,
    });
  }

  function getState() {
    const tel = sim ? sim.getTelemetry() : null;
    const audit = getRealismAudit();
    return {
      mode,
      trackId: selectedTrackId,
      bikeId: selectedBikeId,
      camMode,
      autoGas,
      muted: audio.isMuted(),
      cash: save.cash,
      ownedBikes: save.ownedBikes.slice(),
      clearedTracks: save.clearedTracks.slice(),
      speedMph: tel ? tel.mph : 0,
      rpm: tel ? tel.rpm : 0,
      gear: tel ? tel.gear : 1,
      s: tel ? tel.s : 0,
      lat: tel ? tel.lat : 0,
      miles: tel ? tel.miles : 0,
      totalMiles: track ? track.displayMiles : 5.3,
      pos: tel ? tel.pos : 1,
      hp: tel ? tel.hp : 100,
      bikeHp: tel ? tel.bikeHp : 100,
      nitro: tel ? tel.nitroPct : 100,
      weapon: tel ? tel.weapon : 'fists',
      kos: tel ? tel.kos : 0,
      weaponSteals: tel ? tel.weaponSteals : 0,
      score: tel ? tel.score : 0,
      isDrifting: tel ? tel.isDrifting : false,
      slipAngle: tel ? tel.slipAngle : 0,
      airborne: tel ? tel.airborne : false,
      copActive: tel ? tel.copActive : false,
      copDistance: tel ? tel.copDistance : null,
      sprintBackActive: tel ? tel.sprintBackActive : false,
      busted: tel ? tel.busted : false,
      wrecked: tel ? tel.wrecked : false,
      finished: tel ? tel.finished : false,
      nearestRival: tel ? tel.nearestRival : null,
      fx: { ...fx },
      realismScore: audit.score,
    };
  }

  const api = {
    getState,
    getRealismAudit,
    selectBike,
    selectTrack,
    startRace,
    teleportTo(s) {
      if (!sim) startRace();
      return sim.teleportTo(s);
    },
    triggerDrift(dur = 1.2) {
      if (!sim) startRace();
      return sim.triggerDrift(dur);
    },
    triggerMeleeHit() {
      if (!sim) startRace();
      return sim.triggerMeleeHit();
    },
    triggerCopChase() {
      if (!sim) startRace();
      return sim.triggerCopChase();
    },
    setFxLayer,
    setFxAll,
  };

  window.__ROAD_RASH__ = api;
  window.__GAME__ = api;
  return api;
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootRoadRash, { once: true });
  } else {
    bootRoadRash();
  }
}

export { bootRoadRash };
