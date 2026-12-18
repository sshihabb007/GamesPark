import { FIXED_DT } from './config/constants.js';
import { STAGES } from './config/stages.js';
import { createGameEngine } from './core/engine.js';
import { installGaBridge } from './core/gaBridge.js';
import { createWorldRenderer } from './render/worldRenderer.js';
import { createVehicleRenderer } from './render/vehicleRenderer.js';
import { createEffectsRenderer } from './render/effectsRenderer.js';
import { createSoundEngine } from './audio/soundEngine.js';
import { createInputController } from './ui/inputController.js';
import { createHudController } from './ui/hudController.js';

window.__GA_READY__ = false;

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d', { alpha: false });
const appEl = document.getElementById('app');
const hudEl = document.getElementById('hud');
const hudTopEl = document.querySelector('#hud .hud-top');
const devWatermark = document.querySelector('.dev-watermark');
const btnHub = document.getElementById('btn-hub');

// Hide standalone Hub link when embedded inside Hub Play Theatre iframe
(function syncStandaloneHubLink() {
  if (!btnHub) return;
  let inIframe = false;
  try { inIframe = window.self !== window.top; } catch { inIframe = true; }
  btnHub.hidden = inIframe;
  document.body.classList.toggle('has-hub-btn', !inIframe);
})();

document.querySelectorAll('.dev-watermark, .dev-credit a').forEach((link) => {
  ['pointerdown', 'mousedown', 'touchstart'].forEach((evt) => {
    link.addEventListener(evt, (e) => {
      e.stopPropagation();
    });
  });
});

function syncWatermarkPosition() {
  if (!devWatermark || !hudEl || !hudTopEl || hudEl.classList.contains('hidden')) return;
  const appTop = appEl ? appEl.getBoundingClientRect().top : 0;
  const hudRight = hudTopEl.querySelector('.hud-right');
  const routePill = hudTopEl.querySelector('.route-pill');
  const isCompact = window.innerWidth <= 640;
  let obstacleBottom = 0;
  if (hudRight) {
    obstacleBottom = Math.max(obstacleBottom, hudRight.getBoundingClientRect().bottom - appTop);
  }
  if (isCompact && routePill) {
    obstacleBottom = Math.max(obstacleBottom, routePill.getBoundingClientRect().bottom - appTop);
  }
  if (obstacleBottom > 0) {
    const clearTop = Math.max(66, Math.ceil(obstacleBottom + 8));
    devWatermark.style.setProperty('--wm-top', `${clearTop}px`);
  }
}

const params = new URLSearchParams(window.location.search);
const initialSeed = Number.parseInt(params.get('seed') || '1337', 10) || 1337;
const autostartStage = params.get('stage');

const engine = createGameEngine({ seed: initialSeed });
const worldRenderer = createWorldRenderer();
const vehicleRenderer = createVehicleRenderer();
const effectsRenderer = createEffectsRenderer();
const sound = createSoundEngine();

let viewWidth = window.innerWidth;
let viewHeight = window.innerHeight;
let dpr = Math.min(window.devicePixelRatio || 1, 2);
let accumulator = 0;
let lastTimestamp = performance.now();
let currentStageId = STAGES[0].id;
let currentSeed = initialSeed;
let menuScrollOffset = 0;

function resizeCanvas() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewWidth = window.innerWidth;
  viewHeight = window.innerHeight;
  canvas.width = Math.max(1, Math.floor(viewWidth * dpr));
  canvas.height = Math.max(1, Math.floor(viewHeight * dpr));
  syncWatermarkPosition();
}

resizeCanvas();
window.addEventListener('resize', resizeCanvas);

let lastPersistedScore = -1;

function startStage(stageId, seed = Date.now() % 1000000) {
  currentStageId = stageId || hud.getSelectedStageId() || STAGES[0].id;
  currentSeed = seed;
  lastPersistedScore = -1;
  sound.unlock();
  effectsRenderer.reset();
  input.clearAll();
  hud.recordRunStart(currentStageId);
  engine.startStage(currentStageId, currentSeed);
  hud.setSelectedStage(currentStageId);
  hud.forceRefreshStatus();
  hud.sync(engine.getState());
  syncWatermarkPosition();
}

function openMenu() {
  const prevState = engine.getState();
  if (prevState.status === 'playing' || prevState.status === 'paused') {
    hud.recordLiveProgress(prevState, { immediate: true });
  }
  input.clearAll();
  engine.returnToMenu();
  sound.setSuspended(true);
  hud.forceRefreshStatus();
  hud.sync(engine.getState());
}

function togglePause() {
  const st = engine.getState();
  if (st.status === 'playing') {
    engine.setPaused(true);
    input.clearAll();
    sound.setSuspended(true);
    const pausedState = engine.getState();
    hud.recordLiveProgress(pausedState, { immediate: true });
    hud.sync(pausedState);
  } else if (st.status === 'paused') {
    engine.setPaused(false);
    sound.setSuspended(false);
    hud.sync(engine.getState());
  }
}

const hud = createHudController({
  onStartStage(stageId) {
    sound.unlock();
    sound.playEvent({ type: 'ui_click' });
    sound.setSuspended(false);
    startStage(stageId, params.has('seed') ? initialSeed : ((Date.now() & 0xfffff) + 1));
  },
  onResume() {
    sound.unlock();
    sound.playEvent({ type: 'ui_click' });
    engine.setPaused(false);
    sound.setSuspended(false);
    hud.sync(engine.getState());
  },
  onRestart() {
    sound.unlock();
    sound.playEvent({ type: 'ui_click' });
    sound.setSuspended(false);
    startStage(currentStageId, params.has('seed') ? initialSeed : ((Date.now() & 0xfffff) + 1));
  },
  onOpenMenu() {
    sound.playEvent({ type: 'ui_click' });
    openMenu();
  },
  onTogglePause() {
    sound.playEvent({ type: 'ui_click' });
    togglePause();
  },
  onToggleSiren() {
    sound.unlock();
    sound.playEvent({ type: 'ui_click' });
    engine.toggleSiren();
  },
  onMuteChange(muted) {
    sound.setMuted(muted);
  },
  onAutoGasChange(enabled) {
    input.setAutoGas(enabled);
  },
  onUiClick() {
    sound.unlock();
    sound.playEvent({ type: 'ui_click' });
  },
});

const input = createInputController({
  canvas,
  elements: {
    left: document.getElementById('ctrl-left'),
    right: document.getElementById('ctrl-right'),
    gas: document.getElementById('ctrl-gas'),
    brake: document.getElementById('ctrl-brake'),
    boost: document.getElementById('ctrl-boost'),
  },
  onFirstGesture() {
    sound.unlock();
  },
  onTogglePause() {
    const st = engine.getState();
    if (st.status === 'playing' || st.status === 'paused') {
      togglePause();
    }
  },
  onToggleMute() {
    hud.toggleMute();
  },
  onToggleSiren() {
    engine.toggleSiren();
  },
  onHorn() {
    const evts = engine.triggerHorn();
    sound.playEvent({ type: 'horn' });
    for (const e of evts) {
      sound.playEvent(e);
    }
  },
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Enter' && !e.repeat) {
    const st = engine.getState();
    if (st.status === 'menu') {
      sound.unlock();
      sound.setSuspended(false);
      const chosenStageId = hud.getSelectedStageId() || currentStageId;
      startStage(chosenStageId, params.has('seed') ? initialSeed : ((Date.now() & 0xfffff) + 1));
    }
  }
});

// Restore saved settings & current stage selection
const initialSave = hud.getSave();
currentStageId = hud.getSelectedStageId() || initialSave.currentStageId || STAGES[0].id;
sound.setMuted(initialSave.muted);
input.setAutoGas(initialSave.autoGas);

// Install Game-Anything window.__GA__ verification contract
installGaBridge(engine, {
  onReset(seed) {
    currentSeed = seed;
    effectsRenderer.reset();
    input.clearAll();
    hud.forceRefreshStatus();
    hud.sync(engine.getState());
    syncWatermarkPosition();
  },
  onStepEvents(events) {
    const lang = hud.getLang();
    for (const evt of events) {
      effectsRenderer.emitEvent(evt, lang);
    }
    hud.sync(engine.getState());
  },
});

// Android WebView lifecycle & Back button hooks
window.__CARAMBU_LIFECYCLE__ = (phase) => {
  if (phase === 'pause') {
    sound.setSuspended(true);
    const st = engine.getState();
    if (st.status === 'playing') {
      engine.setPaused(true);
      input.clearAll();
      const pausedState = engine.getState();
      hud.recordLiveProgress(pausedState, { immediate: true });
      hud.sync(pausedState);
    } else if (st.status === 'paused') {
      hud.recordLiveProgress(st, { immediate: true });
    }
  } else if (phase === 'resume') {
    const st = engine.getState();
    if (st.status === 'playing') {
      sound.setSuspended(false);
    }
    resizeCanvas();
  }
};

window.__CARAMBU_BACK__ = () => {
  const st = engine.getState();
  if (st.status === 'playing') {
    togglePause();
    return 'handled';
  }
  if (st.status === 'paused') {
    togglePause();
    return 'handled';
  }
  if (st.status === 'won' || st.status === 'lost') {
    openMenu();
    return 'handled';
  }
  return 'exit';
};

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    window.__CARAMBU_LIFECYCLE__('pause');
  } else {
    window.__CARAMBU_LIFECYCLE__('resume');
  }
});

hud.attachLifecycleFlush(() => engine.getState());

// Render one complete frame
function renderFrame(state) {
  const lang = hud.getLang();
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // If on menu, animate a living Dhaka N3 background backdrop!
  let renderState = state;
  if (state.status === 'menu') {
    renderState = {
      ...state,
      camera: { y: menuScrollOffset, shakeX: 0, shakeY: 0 },
      ambulance: {
        ...state.ambulance,
        x: -45,
        y: menuScrollOffset,
        sirenOn: true,
        boostActive: false,
      },
      elapsed: menuScrollOffset / 120,
    };
  }

  const cam = worldRenderer.computeCamera(renderState, viewWidth, viewHeight);

  // Clear background
  ctx.fillStyle = '#5A5D66';
  ctx.fillRect(0, 0, viewWidth, viewHeight);

  // Transform into world space (world +Y goes UP on screen, so we draw using -worldY!)
  ctx.save();
  ctx.translate(cam.screenCenterX - cam.camX * cam.scale, cam.anchorScreenY + cam.camY * cam.scale);
  ctx.scale(cam.scale, cam.scale);

  // 1. Road, river bridge, sidewalks, lane markings, curbs, puddles
  worldRenderer.drawRoadSurface(ctx, renderState, cam);

  // 2. Dhaka rooftops, trees, awnings, stalls + Hospital Compound
  worldRenderer.drawCityscape(ctx, renderState, cam, lang);
  worldRenderer.drawHospitalCompound(ctx, renderState, cam, lang);

  // 3. Skid marks & world ground decals
  effectsRenderer.drawWorldEffects(ctx);

  // 4. Pickups
  vehicleRenderer.drawPickups(ctx, renderState.pickups, cam, renderState.elapsed || 0);

  // 5. Siren pulse waves under vehicles
  vehicleRenderer.drawSirenPulse(ctx, renderState.ambulance, renderState.elapsed || 0);

  // 6. Traffic vehicles
  if (renderState.vehicles) {
    for (const v of renderState.vehicles) {
      if (v.y < cam.visibleMinY || v.y > cam.visibleMaxY) continue;
      vehicleRenderer.drawTrafficVehicle(ctx, v, renderState.elapsed || 0);
    }
  }

  // 7. Player Ambulance 999
  vehicleRenderer.drawAmbulance(ctx, renderState.ambulance, renderState.elapsed || 0, renderState.stage?.weather);

  // 8. Festive bunting & N3 overhead highway gantries on top of traffic
  worldRenderer.drawOverheadElements(ctx, renderState, cam, lang);

  ctx.restore();

  // 9. Screen-space atmospheric rain, boost vignette, approaching hospital guide
  effectsRenderer.drawScreenOverlay(ctx, renderState, viewWidth, viewHeight, lang);

  ctx.restore();
}

function tickFrame(now) {
  const rawDt = Math.min(0.05, Math.max(0, (now - lastTimestamp) / 1000));
  lastTimestamp = now;

  const stateBefore = engine.getState();
  if (stateBefore.status === 'menu') {
    menuScrollOffset += rawDt * 120;
  } else if (stateBefore.status === 'playing') {
    engine.setInput(input.sample());
    accumulator += rawDt;
    const lang = hud.getLang();
    let steps = 0;
    while (accumulator >= FIXED_DT && steps < 4) {
      const events = engine.step(FIXED_DT);
      const stepState = engine.getState();
      effectsRenderer.update(FIXED_DT, stepState);
      for (const evt of events) {
        effectsRenderer.emitEvent(evt, lang);
        sound.playEvent(evt);
        if (evt.type === 'zone_advance') {
          hud.recordZoneAdvance(stepState, evt.toZoneId);
        }
      }
      accumulator -= FIXED_DT;
      steps++;
    }
  } else {
    accumulator = 0;
    effectsRenderer.update(rawDt, stateBefore);
  }

  const state = engine.getState();
  if (state.status === 'playing') {
    const roundedScore = Math.round(state.score || 0);
    if (roundedScore > lastPersistedScore) {
      lastPersistedScore = roundedScore;
      hud.recordLiveProgress(state, { immediate: false });
    }
  }
  sound.updateContinuous({
    playing: state.status === 'playing',
    speedKmh: state.ambulance?.speedKmh || 0,
    sirenOn: Boolean(state.ambulance?.sirenOn),
    boostActive: Boolean(state.ambulance?.boostActive),
    timeLeft: state.timeLeft || 0,
  });

  renderFrame(state);
  hud.sync(state);

  requestAnimationFrame(tickFrame);
}

// Optional direct stage start via URL query (?stage=banani)
if (autostartStage) {
  startStage(autostartStage, initialSeed);
} else {
  hud.sync(engine.getState());
}

// Paint opening frame immediately and advertise readiness to GAMEany harness
renderFrame(engine.getState());
window.__GA_READY__ = true;
requestAnimationFrame(tickFrame);

// Async IndexedDB hydration (recovers richer/fresher progress if localStorage was cleared)
hud.hydrate((recovered) => {
  sound.setMuted(recovered.muted);
  input.setAutoGas(recovered.autoGas);
  if (engine.getState().status === 'menu') {
    currentStageId = hud.getSelectedStageId() || recovered.currentStageId || STAGES[0].id;
  }
});
