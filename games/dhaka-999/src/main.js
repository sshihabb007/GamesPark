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
  if (document.documentElement.classList.contains('gp-landscape-active')) return;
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
let dpr = window.GamesParkGraphics?.getDpr(2) ?? Math.min(window.devicePixelRatio || 1, 2);
let accumulator = 0;
let lastTimestamp = performance.now();
let currentStageId = STAGES[0].id;
let currentSeed = initialSeed;
let menuScrollOffset = 0;
let fpsGovernor = null;
let graphicsWired = false;

let cachedState = null;
let cachedStateVersion = -1;
const frameEvents = [];
const menuCamera = { y: 0, shakeX: 0, shakeY: 0 };
const menuAmbulance = {};
const menuRenderState = {};

function captureState(nextState) {
  cachedState = nextState;
  cachedStateVersion = typeof engine.getVersion === 'function' ? engine.getVersion() : -1;
  return nextState;
}

function getFrameState() {
  const version = typeof engine.getVersion === 'function' ? engine.getVersion() : -1;
  if (cachedState && version >= 0 && version === cachedStateVersion) {
    return cachedState;
  }
  return captureState(engine.getState());
}

function getStatusFast() {
  if (typeof engine.getStatus === 'function') {
    return engine.getStatus();
  }
  return getFrameState().status;
}

function resizeCanvas() {
  dpr = window.GamesParkGraphics?.getDpr(2) ?? Math.min(window.devicePixelRatio || 1, 2);
  const stage = window.GamesParkLandscape?.getStageSize?.(appEl || canvas);
  viewWidth = stage?.width || window.innerWidth;
  viewHeight = stage?.height || window.innerHeight;
  canvas.width = Math.max(1, Math.floor(viewWidth * dpr));
  canvas.height = Math.max(1, Math.floor(viewHeight * dpr));
  syncWatermarkPosition();
}

function wireGraphicsQuality() {
  if (graphicsWired || !window.GamesParkGraphics) return;
  graphicsWired = true;
  window.GamesParkGraphics.onChange?.(() => {
    resizeCanvas();
  });
  if (typeof window.GamesParkGraphics.createFpsGovernor === 'function') {
    fpsGovernor = window.GamesParkGraphics.createFpsGovernor({
      thresholdFps: 44,
      windowMs: 2200,
      onStepDown() {
        resizeCanvas();
      },
    });
  }
  resizeCanvas();
}

resizeCanvas();
wireGraphicsQuality();
if (!graphicsWired) {
  document.addEventListener('DOMContentLoaded', wireGraphicsQuality, { once: true });
}
window.addEventListener('resize', resizeCanvas);
window.GamesParkLandscape?.onChange?.(() => resizeCanvas());

let lastPersistedScore = -1;

function startStage(stageId, seed = Date.now() % 1000000) {
  currentStageId = stageId || hud.getSelectedStageId() || STAGES[0].id;
  currentSeed = seed;
  lastPersistedScore = -1;
  sound.unlock();
  effectsRenderer.reset();
  input.clearAll();
  hud.recordRunStart(currentStageId);
  const startedState = captureState(engine.startStage(currentStageId, currentSeed));
  hud.setSelectedStage(currentStageId);
  hud.forceRefreshStatus();
  hud.sync(startedState);
  syncWatermarkPosition();
}

function openMenu() {
  const prevState = getFrameState();
  if (prevState.status === 'playing' || prevState.status === 'paused') {
    hud.recordLiveProgress(prevState, { immediate: true });
  }
  input.clearAll();
  const menuState = captureState(engine.returnToMenu());
  sound.setSuspended(true);
  hud.forceRefreshStatus();
  hud.sync(menuState);
}

function togglePause() {
  const status = getStatusFast();
  if (status === 'playing') {
    engine.setPaused(true);
    input.clearAll();
    sound.setSuspended(true);
    const pausedState = getFrameState();
    hud.recordLiveProgress(pausedState, { immediate: true });
    hud.sync(pausedState);
  } else if (status === 'paused') {
    engine.setPaused(false);
    sound.setSuspended(false);
    hud.sync(getFrameState());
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
    hud.sync(getFrameState());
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
    const status = getStatusFast();
    if (status === 'playing' || status === 'paused') {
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
    if (getStatusFast() === 'menu') {
      sound.unlock();
      sound.setSuspended(false);
      const chosenStageId = hud.getSelectedStageId() || currentStageId;
      startStage(chosenStageId, params.has('seed') ? initialSeed : ((Date.now() & 0xfffff) + 1));
    }
  }
});

const initialSave = hud.getSave();
currentStageId = hud.getSelectedStageId() || initialSave.currentStageId || STAGES[0].id;
sound.setMuted(initialSave.muted);
input.setAutoGas(initialSave.autoGas);

installGaBridge(engine, {
  onReset(seed, nextState) {
    currentSeed = seed;
    effectsRenderer.reset();
    input.clearAll();
    hud.forceRefreshStatus();
    const st = nextState ? captureState(nextState) : getFrameState();
    hud.sync(st);
    syncWatermarkPosition();
  },
  onStepEvents(events, nextState) {
    const lang = hud.getLang();
    for (const evt of events) {
      effectsRenderer.emitEvent(evt, lang);
    }
    const st = nextState ? captureState(nextState) : getFrameState();
    hud.sync(st);
  },
  onRestore(restoredState) {
    effectsRenderer.reset();
    input.clearAll();
    hud.forceRefreshStatus();
    const st = restoredState ? captureState(restoredState) : getFrameState();
    hud.sync(st);
    syncWatermarkPosition();
  },
});

window.__CARAMBU_LIFECYCLE__ = (phase) => {
  if (phase === 'pause') {
    sound.setSuspended(true);
    const status = getStatusFast();
    if (status === 'playing') {
      engine.setPaused(true);
      input.clearAll();
      const pausedState = getFrameState();
      hud.recordLiveProgress(pausedState, { immediate: true });
      hud.sync(pausedState);
    } else if (status === 'paused') {
      hud.recordLiveProgress(getFrameState(), { immediate: true });
    }
  } else if (phase === 'resume') {
    if (getStatusFast() === 'playing') {
      sound.setSuspended(false);
    }
    resizeCanvas();
  }
};

window.__CARAMBU_BACK__ = () => {
  const status = getStatusFast();
  if (status === 'playing') {
    togglePause();
    return 'handled';
  }
  if (status === 'paused') {
    togglePause();
    return 'handled';
  }
  if (status === 'won' || status === 'lost') {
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

hud.attachLifecycleFlush(() => getFrameState());

function buildMenuRenderState(state) {
  Object.assign(menuRenderState, state);
  menuCamera.y = menuScrollOffset;
  menuCamera.shakeX = 0;
  menuCamera.shakeY = 0;
  Object.assign(menuAmbulance, state.ambulance);
  menuAmbulance.x = -45;
  menuAmbulance.y = menuScrollOffset;
  menuAmbulance.sirenOn = true;
  menuAmbulance.boostActive = false;
  menuRenderState.camera = menuCamera;
  menuRenderState.ambulance = menuAmbulance;
  menuRenderState.elapsed = menuScrollOffset / 120;
  return menuRenderState;
}

function renderFrame(state) {
  const lang = hud.getLang();
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const renderState = state.status === 'menu' ? buildMenuRenderState(state) : state;
  const weather = renderState.stage?.weather;
  const elapsed = renderState.elapsed || 0;
  const cam = worldRenderer.computeCamera(renderState, viewWidth, viewHeight);

  ctx.fillStyle = '#5A5D66';
  ctx.fillRect(0, 0, viewWidth, viewHeight);

  ctx.save();
  ctx.translate(cam.screenCenterX - cam.camX * cam.scale, cam.anchorScreenY + cam.camY * cam.scale);
  ctx.scale(cam.scale, cam.scale);

  worldRenderer.drawRoadSurface(ctx, renderState, cam);
  worldRenderer.drawCityscape(ctx, renderState, cam, lang);
  worldRenderer.drawHospitalCompound(ctx, renderState, cam, lang);
  effectsRenderer.drawWorldEffects(ctx);
  vehicleRenderer.drawPickups(ctx, renderState.pickups, cam, elapsed);
  vehicleRenderer.drawSirenPulse(ctx, renderState.ambulance, elapsed);

  if (renderState.vehicles) {
    for (let i = 0; i < renderState.vehicles.length; i += 1) {
      const v = renderState.vehicles[i];
      if (v.y < cam.visibleMinY || v.y > cam.visibleMaxY) continue;
      vehicleRenderer.drawTrafficVehicle(ctx, v, elapsed, weather);
    }
  }

  vehicleRenderer.drawAmbulance(ctx, renderState.ambulance, elapsed, weather, renderState.input);
  worldRenderer.drawOverheadElements(ctx, renderState, cam, lang);

  ctx.restore();

  effectsRenderer.drawScreenOverlay(ctx, renderState, viewWidth, viewHeight, lang);

  ctx.restore();
}

function tickFrame(now) {
  const rawFrameDt = Math.max(0, (now - lastTimestamp) / 1000);
  const rawDt = Math.min(0.05, rawFrameDt);
  lastTimestamp = now;

  if (fpsGovernor) {
    fpsGovernor.sample(rawFrameDt);
  }

  const statusBefore = getStatusFast();
  let steps = 0;
  frameEvents.length = 0;

  if (statusBefore === 'menu') {
    menuScrollOffset += rawDt * 120;
  } else if (statusBefore === 'playing') {
    engine.setInput(input.sample());
    accumulator += rawDt;
    while (accumulator >= FIXED_DT && steps < 4) {
      const events = engine.step(FIXED_DT);
      for (let i = 0; i < events.length; i += 1) {
        frameEvents.push(events[i]);
      }
      accumulator -= FIXED_DT;
      steps += 1;
      if (getStatusFast() !== 'playing') {
        accumulator = 0;
        break;
      }
    }
  } else {
    accumulator = 0;
  }

  const state = getFrameState();

  if (statusBefore === 'playing') {
    if (steps > 0) {
      const lang = hud.getLang();
      effectsRenderer.update(FIXED_DT * steps, state);
      for (let i = 0; i < frameEvents.length; i += 1) {
        const evt = frameEvents[i];
        effectsRenderer.emitEvent(evt, lang);
        sound.playEvent(evt);
        if (evt.type === 'zone_advance') {
          hud.recordZoneAdvance(state, evt.toZoneId);
        }
      }
    }
  } else if (statusBefore !== 'menu') {
    effectsRenderer.update(rawDt, state);
  }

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

if (autostartStage) {
  startStage(autostartStage, initialSeed);
} else {
  hud.sync(getFrameState());
}

renderFrame(getFrameState());
window.__GA_READY__ = true;
requestAnimationFrame(tickFrame);

hud.hydrate((recovered) => {
  sound.setMuted(recovered.muted);
  input.setAutoGas(recovered.autoGas);
  if (getStatusFast() === 'menu') {
    currentStageId = hud.getSelectedStageId() || recovered.currentStageId || STAGES[0].id;
  }
});
