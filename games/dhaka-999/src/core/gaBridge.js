// GAMEany window.__GA__ v1 contract bridge for Dhaka 999: N3 Ambulance Rush.

import { FIXED_DT } from '../config/constants.js';

export const GA_STEP_TICKS = 12; // 12 * (1/60) = 0.2s deterministic action chunk

const ACTION_DEFINITIONS = Object.freeze([
  Object.freeze({
    id: 'steer-left',
    label: 'Steer Left',
    type: 'steer',
    mappedInput: Object.freeze({ steer: -1, throttle: 0.75, brake: 0, boost: false }),
  }),
  Object.freeze({
    id: 'steer-right',
    label: 'Steer Right',
    type: 'steer',
    mappedInput: Object.freeze({ steer: 1, throttle: 0.75, brake: 0, boost: false }),
  }),
  Object.freeze({
    id: 'accelerate',
    label: 'Accelerate',
    type: 'drive',
    mappedInput: Object.freeze({ steer: 0, throttle: 1, brake: 0, boost: false }),
  }),
  Object.freeze({
    id: 'brake',
    label: 'Brake',
    type: 'brake',
    mappedInput: Object.freeze({ steer: 0, throttle: 0, brake: 1, boost: false }),
  }),
  Object.freeze({
    id: 'siren-boost',
    label: 'Siren Boost',
    type: 'boost',
    mappedInput: Object.freeze({ steer: 0, throttle: 1, brake: 0, boost: true }),
  }),
  Object.freeze({
    id: 'cruise',
    label: 'Cruise',
    type: 'cruise',
    idle: true,
    input: Object.freeze({ kind: 'time', everyMs: 200 }),
    mappedInput: Object.freeze({ steer: 0, throttle: 0, brake: 0, boost: false }),
  }),
]);

const START_ACTION = Object.freeze({
  id: 'start-dispatch',
  label: 'Start Dispatch',
  type: 'start',
});

const ACTION_MAP = new Map(ACTION_DEFINITIONS.map((def) => [def.id, def]));

function toPublicAction(def) {
  const out = {
    id: def.id,
    label: def.label,
    type: def.type,
  };
  if (def.idle) {
    out.idle = true;
  }
  if (def.input) {
    out.input = { ...def.input };
  }
  return out;
}

function resolveActionId(action) {
  if (typeof action === 'string') return action;
  if (action && typeof action === 'object' && typeof action.id === 'string') {
    return action.id;
  }
  return '';
}

export function parseUrlParams(search = '') {
  const query = typeof search === 'string'
    ? search
    : (typeof window !== 'undefined' ? window.location.search : '');
  const params = new URLSearchParams(query);
  const rawSeed = params.get('seed');
  const parsedSeed = rawSeed !== null && rawSeed !== '' && Number.isFinite(Number(rawSeed))
    ? Math.trunc(Number(rawSeed))
    : null;
  const fast = params.get('fast') === '1' || params.get('fast') === 'true';
  const lang = params.get('lang') || null;
  const stage = params.get('stage') || null;
  return { seed: parsedSeed, fast, lang, stage };
}

export function installGaBridge(engine, callbacks = {}) {
  if (!engine || typeof engine.step !== 'function') {
    throw new Error('installGaBridge requires a valid game engine instance');
  }

  const stepTicks = Number.isInteger(callbacks.stepTicks) && callbacks.stepTicks > 0
    ? callbacks.stepTicks
    : GA_STEP_TICKS;

  const gaApi = {
    version: 1,

    reset(seed = 1337) {
      const parsedSeed = Number.isFinite(Number(seed)) ? Math.trunc(Number(seed)) : 1337;
      if (typeof callbacks.onBeforeReset === 'function') {
        callbacks.onBeforeReset(parsedSeed);
      }
      const current = engine.getState();
      const stageId = typeof callbacks.getStageId === 'function'
        ? callbacks.getStageId()
        : (current?.stageId ?? 'banani');
      const nextState = engine.startStage(stageId, parsedSeed);
      if (typeof callbacks.onReset === 'function') {
        callbacks.onReset(parsedSeed, nextState);
      }
      return nextState;
    },

    state() {
      return engine.getState();
    },

    status() {
      const raw = engine.getState().status;
      if (raw === 'won' || raw === 'lost') return raw;
      return 'playing';
    },

    legalActions() {
      const raw = engine.getState().status;
      if (raw === 'won' || raw === 'lost') {
        return [];
      }
      if (raw === 'menu') {
        return [
          toPublicAction(START_ACTION),
          {
            id: 'cruise',
            label: 'Start Dispatch',
            type: 'start',
            idle: true,
            input: { kind: 'key', key: 'Enter' },
          },
        ];
      }
      return ACTION_DEFINITIONS.map(toPublicAction);
    },

    step(action) {
      let current = engine.getState();
      if (current.status === 'won' || current.status === 'lost') {
        return current;
      }

      const actionId = resolveActionId(action);
      if (actionId === START_ACTION.id) {
        const started = engine.startStage(current.stageId || 'banani', current.seed || 1337);
        if (typeof callbacks.onStepEvents === 'function') {
          callbacks.onStepEvents([], started, actionId);
        }
        if (typeof callbacks.onStep === 'function') {
          callbacks.onStep([], started, actionId);
        }
        return started;
      }

      const def = ACTION_MAP.get(actionId);
      if (!def) {
        throw new Error(`Illegal action for Dhaka 999: "${actionId}"`);
      }

      if (current.status === 'menu') {
        current = engine.startStage(current.stageId || 'banani', current.seed || 1337);
      } else if (current.status === 'paused' || current.paused) {
        engine.setPaused(false);
      }

      engine.setInput(def.mappedInput);

      const collectedEvents = [];
      for (let i = 0; i < stepTicks; i += 1) {
        const tickEvents = engine.step(FIXED_DT);
        for (let j = 0; j < tickEvents.length; j += 1) {
          collectedEvents.push(tickEvents[j]);
        }
        if (engine.getState().status !== 'playing') {
          break;
        }
      }

      const nextState = engine.getState();
      if (typeof callbacks.onStepEvents === 'function') {
        callbacks.onStepEvents(collectedEvents, nextState, actionId);
      }
      if (typeof callbacks.onStep === 'function') {
        callbacks.onStep(collectedEvents, nextState, actionId);
      }
      return nextState;
    },

    progress() {
      return engine.getState().progress;
    },

    snapshot() {
      return engine.snapshot();
    },

    restore(snap) {
      const restored = engine.restore(snap);
      if (typeof callbacks.onRestore === 'function') {
        callbacks.onRestore(restored);
      }
      return restored;
    },

    actionTags(_action) {
      return [];
    },

    phase() {
      const s = engine.getState();
      return s.zoneId || s.stageId || 'banani';
    },
  };

  const host = callbacks.target ?? (typeof window !== 'undefined' ? window : null);
  if (host) {
    host.__GA__ = gaApi;
    host.__GA_READY__ = true;
  }

  return gaApi;
}
