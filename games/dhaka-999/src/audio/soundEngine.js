/**
 * Dhaka 999: N3 Ambulance Rush — Procedural Offline Web Audio Engine
 *
 * Zero-dependency, 100% offline Web Audio synthesizer providing:
 * - Continuous Bangladeshi 999 hi-lo wail ambulance siren (normal & boost modes)
 * - Speed-reactive filtered ambulance engine hum
 * - Urgent hospital ECG double-beep monitor alert when time <= 10s
 * - Authentic Dhaka traffic horns (CNG, bus, truck, bike, rickshaw, sedan/leguna)
 * - Collision crunch, near-miss whoosh + glint, medical chime, radar blip, fanfare, game over, UI click
 *
 * Designed to never throw in headless environments or when Web Audio is unavailable,
 * and to cleanly disconnect all one-shot audio nodes on completion.
 */

const clamp = (value, min, max) => {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
};

const safeDisconnect = (node) => {
  if (!node) return;
  try {
    node.disconnect();
  } catch {
    // Node may already be disconnected or context closed.
  }
};

const safeStop = (source, when) => {
  if (!source) return;
  try {
    if (typeof when === 'number') {
      source.stop(when);
    } else {
      source.stop();
    }
  } catch {
    // Source may have already stopped.
  }
};

/**
 * Resolve the platform AudioContext constructor without throwing in non-browser runtimes.
 */
function getAudioContextCtor() {
  if (typeof globalThis === 'undefined') return null;
  return globalThis.AudioContext || globalThis.webkitAudioContext || null;
}

/**
 * Build a reusable white-noise AudioBuffer once per AudioContext so one-shot SFX
 * (collision bursts, near-miss whooshes, UI clicks) allocate zero sample buffers at runtime.
 */
function createNoiseBuffer(ctx, durationSec = 0.45) {
  const sampleRate = ctx.sampleRate || 44100;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const channel = buffer.getChannelData(0);
  // Deterministic LCG avoids Math.random spikes while producing clean white noise.
  let seed = 0x51a7c93d;
  for (let i = 0; i < length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    channel[i] = (seed / 0x80000000) - 1;
  }
  return buffer;
}

/**
 * Create a self-contained procedural sound engine instance.
 */
export function createSoundEngine() {
  let ctx = null;
  let masterGain = null;
  let continuousGain = null;
  let sfxGain = null;
  let compressor = null;
  let noiseBuffer = null;

  // Persistent continuous voice nodes (created lazily alongside AudioContext).
  let sirenMainOsc = null;
  let sirenHarmOsc = null;
  let sirenHarmGain = null;
  let sirenFilter = null;
  let sirenGain = null;

  let engineMainOsc = null;
  let engineSubOsc = null;
  let engineFilter = null;
  let engineGain = null;

  let muted = false;
  let suspended = false;
  let suspendToken = 0;
  let suspendTimer = null;

  // Continuous synthesis state.
  let sirenPhase = 0;
  let lastUpdateCtxTime = null;
  let lastEcgBucket = null;
  let lastEcgCtxTime = -10;
  let lastHornCtxTime = -10;

  const MASTER_LEVEL = 0.82;

  function canEmitAudio() {
    return Boolean(ctx && ctx.state === 'running' && !muted && !suspended);
  }

  function applyMasterGain(timeConstant = 0.03) {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    const target = muted || suspended ? 0 : MASTER_LEVEL;
    try {
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(target, now, timeConstant);
    } catch {
      // Ignore audio param errors during teardown.
    }
  }

  function initGraph() {
    if (ctx) return true;
    const AudioCtx = getAudioContextCtor();
    if (!AudioCtx) return false;

    try {
      ctx = new AudioCtx();

      // Gentle master safety limiter keeps overlapping siren + horn + crash clean.
      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -12;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.14;

      masterGain = ctx.createGain();
      masterGain.gain.value = muted || suspended ? 0 : MASTER_LEVEL;

      continuousGain = ctx.createGain();
      continuousGain.gain.value = 0;

      sfxGain = ctx.createGain();
      sfxGain.gain.value = 1;

      continuousGain.connect(masterGain);
      sfxGain.connect(masterGain);
      masterGain.connect(compressor);
      compressor.connect(ctx.destination);

      noiseBuffer = createNoiseBuffer(ctx, 0.45);

      // --- Continuous Voice 1: Bangladeshi 999 Emergency Ambulance Siren ---
      sirenFilter = ctx.createBiquadFilter();
      sirenFilter.type = 'lowpass';
      sirenFilter.frequency.value = 1650;
      sirenFilter.Q.value = 1.1;

      sirenGain = ctx.createGain();
      sirenGain.gain.value = 0;

      sirenMainOsc = ctx.createOscillator();
      sirenMainOsc.type = 'triangle';
      sirenMainOsc.frequency.value = 660;

      sirenHarmOsc = ctx.createOscillator();
      sirenHarmOsc.type = 'sawtooth';
      sirenHarmOsc.frequency.value = 660;

      sirenHarmGain = ctx.createGain();
      sirenHarmGain.gain.value = 0.22;

      sirenMainOsc.connect(sirenFilter);
      sirenHarmOsc.connect(sirenHarmGain);
      sirenHarmGain.connect(sirenFilter);
      sirenFilter.connect(sirenGain);
      sirenGain.connect(continuousGain);

      sirenMainOsc.start();
      sirenHarmOsc.start();

      // --- Continuous Voice 2: Subtle Ambulance Engine Hum ---
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 170;
      engineFilter.Q.value = 1.5;

      engineGain = ctx.createGain();
      engineGain.gain.value = 0;

      engineMainOsc = ctx.createOscillator();
      engineMainOsc.type = 'sawtooth';
      engineMainOsc.frequency.value = 52;

      engineSubOsc = ctx.createOscillator();
      engineSubOsc.type = 'triangle';
      engineSubOsc.frequency.value = 26;

      const engineSubGain = ctx.createGain();
      engineSubGain.gain.value = 0.7;

      engineMainOsc.connect(engineFilter);
      engineSubOsc.connect(engineSubGain);
      engineSubGain.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(continuousGain);

      engineMainOsc.start();
      engineSubOsc.start();

      lastUpdateCtxTime = ctx.currentTime;
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  /**
   * Register cleanup on an audio source so every node in a one-shot voice disconnects cleanly.
   */
  function attachAutoCleanup(primarySource, nodes) {
    if (!primarySource) return;
    primarySource.onended = () => {
      primarySource.onended = null;
      for (let i = 0; i < nodes.length; i++) {
        safeDisconnect(nodes[i]);
      }
    };
  }

  /**
   * Schedule a simple enveloped tone into sfxGain with automatic cleanup.
   */
  function scheduleTone({
    type = 'sine',
    freqStart,
    freqEnd = freqStart,
    startTime,
    duration,
    attack = 0.008,
    peakGain = 0.14,
    filterType = null,
    filterFreq = 2000,
    filterEndFreq = filterFreq,
    filterQ = 1,
    detune = 0,
    destination = sfxGain,
  }) {
    if (!ctx || !destination) return;
    const t0 = Math.max(ctx.currentTime, startTime);
    const dur = Math.max(0.015, duration);
    const tEnd = t0 + dur;

    const osc = ctx.createOscillator();
    osc.type = type;
    osc.detune.setValueAtTime(detune, t0);
    osc.frequency.setValueAtTime(Math.max(20, freqStart), t0);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), tEnd);
    }

    const gain = ctx.createGain();
    const atk = Math.min(attack, dur * 0.45);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, peakGain), t0 + atk);
    gain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

    const nodes = [osc, gain];
    if (filterType) {
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.setValueAtTime(filterQ, t0);
      filter.frequency.setValueAtTime(Math.max(40, filterFreq), t0);
      if (filterEndFreq !== filterFreq) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, filterEndFreq), tEnd);
      }
      osc.connect(filter);
      filter.connect(gain);
      nodes.push(filter);
    } else {
      osc.connect(gain);
    }

    gain.connect(destination);
    attachAutoCleanup(osc, nodes);

    osc.start(t0);
    safeStop(osc, tEnd + 0.015);
  }

  /**
   * Schedule a filtered white-noise burst into sfxGain with automatic cleanup.
   */
  function scheduleNoise({
    startTime,
    duration,
    attack = 0.005,
    peakGain = 0.14,
    filterType = 'bandpass',
    filterFreqStart = 1000,
    filterFreqEnd = filterFreqStart,
    filterQ = 1.2,
    destination = sfxGain,
  }) {
    if (!ctx || !noiseBuffer || !destination) return;
    const t0 = Math.max(ctx.currentTime, startTime);
    const dur = Math.max(0.015, duration);
    const tEnd = t0 + dur;

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = dur > noiseBuffer.duration;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(filterQ, t0);
    filter.frequency.setValueAtTime(Math.max(50, filterFreqStart), t0);
    if (filterFreqEnd !== filterFreqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(50, filterFreqEnd), tEnd);
    }

    const gain = ctx.createGain();
    const atk = Math.min(attack, dur * 0.4);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, peakGain), t0 + atk);
    gain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(destination);

    attachAutoCleanup(src, [src, filter, gain]);
    src.start(t0);
    safeStop(src, tEnd + 0.015);
  }

  /**
   * Soft urgent hospital ECG cardiac monitor double-beep (lub-dub).
   */
  function playEcgDoubleBeep(urgent = false) {
    if (!canEmitAudio()) return;
    const now = ctx.currentTime;
    const freq = urgent ? 1174.66 : 1046.5; // D6 when <= 3s, C6 otherwise
    const peak = urgent ? 0.072 : 0.056;
    scheduleTone({
      type: 'sine',
      freqStart: freq,
      startTime: now,
      duration: 0.055,
      attack: 0.005,
      peakGain: peak,
    });
    scheduleTone({
      type: 'sine',
      freqStart: freq * 1.015,
      startTime: now + 0.115,
      duration: 0.052,
      attack: 0.005,
      peakGain: peak * 0.85,
    });
  }

  /**
   * Authentic South Asian / Dhaka vehicle horns differentiated by vehicleType.
   */
  function playDhakaHorn(vehicleType) {
    if (!canEmitAudio()) return;
    const now = ctx.currentTime;
    // Prevent overlapping horn pile-ups when multiple vehicles yield simultaneously.
    if (now - lastHornCtxTime < 0.13) return;
    lastHornCtxTime = now;

    const kind = String(vehicleType || 'car').toLowerCase();

    if (kind === 'cng' || kind === 'auto' || kind === 'autorickshaw') {
      // Classic Dhaka green CNG double quick pip-pip!
      const offsets = [0, 0.11];
      for (const dt of offsets) {
        scheduleTone({
          type: 'square',
          freqStart: 740,
          freqEnd: 755,
          startTime: now + dt,
          duration: 0.072,
          attack: 0.005,
          peakGain: 0.068,
          filterType: 'bandpass',
          filterFreq: 1350,
          filterQ: 2.2,
        });
        scheduleTone({
          type: 'sawtooth',
          freqStart: 752,
          startTime: now + dt,
          duration: 0.072,
          attack: 0.005,
          peakGain: 0.036,
          filterType: 'bandpass',
          filterFreq: 1450,
          filterQ: 1.8,
        });
      }
      return;
    }

    if (kind === 'bus') {
      // Deep dual-tone Bangladeshi highway bus air horn (Bb3 + D4).
      scheduleTone({
        type: 'sawtooth',
        freqStart: 224,
        freqEnd: 233.08,
        startTime: now,
        duration: 0.27,
        attack: 0.016,
        peakGain: 0.09,
        filterType: 'lowpass',
        filterFreq: 1050,
        filterQ: 1.4,
      });
      scheduleTone({
        type: 'sawtooth',
        freqStart: 284,
        freqEnd: 293.66,
        startTime: now + 0.008,
        duration: 0.26,
        attack: 0.016,
        peakGain: 0.082,
        filterType: 'lowpass',
        filterFreq: 1180,
        filterQ: 1.3,
      });
      return;
    }

    if (kind === 'truck') {
      // Warm heavy low cargo truck horn (F#3 + A3).
      scheduleTone({
        type: 'sawtooth',
        freqStart: 185,
        freqEnd: 181,
        startTime: now,
        duration: 0.24,
        attack: 0.018,
        peakGain: 0.095,
        filterType: 'lowpass',
        filterFreq: 780,
        filterQ: 1.6,
      });
      scheduleTone({
        type: 'triangle',
        freqStart: 220,
        freqEnd: 217,
        startTime: now,
        duration: 0.24,
        attack: 0.018,
        peakGain: 0.075,
        filterType: 'lowpass',
        filterFreq: 860,
        filterQ: 1.2,
      });
      return;
    }

    if (kind === 'bike' || kind === 'motorbike' || kind === 'motorcycle') {
      // Crisp short motorcycle beep.
      scheduleTone({
        type: 'square',
        freqStart: 988,
        freqEnd: 975,
        startTime: now,
        duration: 0.09,
        attack: 0.005,
        peakGain: 0.062,
        filterType: 'bandpass',
        filterFreq: 1650,
        filterQ: 2.0,
      });
      return;
    }

    if (kind === 'rickshaw') {
      // Dhaka cycle-rickshaw metallic double bell (tring-tring).
      for (const dt of [0, 0.085]) {
        scheduleTone({
          type: 'sine',
          freqStart: 2480,
          startTime: now + dt,
          duration: 0.075,
          attack: 0.003,
          peakGain: 0.052,
        });
        scheduleTone({
          type: 'sine',
          freqStart: 3140,
          startTime: now + dt,
          duration: 0.065,
          attack: 0.003,
          peakGain: 0.032,
        });
      }
      return;
    }

    // Default: sedan / car / leguna dual-tone horn (G#4 + C5).
    scheduleTone({
      type: 'sawtooth',
      freqStart: 415.3,
      startTime: now,
      duration: 0.145,
      attack: 0.01,
      peakGain: 0.068,
      filterType: 'lowpass',
      filterFreq: 1400,
      filterQ: 1.2,
    });
    scheduleTone({
      type: 'sawtooth',
      freqStart: 523.25,
      startTime: now,
      duration: 0.145,
      attack: 0.01,
      peakGain: 0.055,
      filterType: 'lowpass',
      filterFreq: 1550,
      filterQ: 1.2,
    });
  }

  // --- Public API ---

  function unlock() {
    if (!initGraph() || !ctx) return false;
    if (suspended) return true;
    try {
      if (ctx.state === 'suspended') {
        const result = ctx.resume();
        if (result && typeof result.catch === 'function') {
          result.catch(() => {});
        }
      }
      applyMasterGain(0.025);
      return true;
    } catch {
      return false;
    }
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    applyMasterGain(0.025);
  }

  function isMuted() {
    return muted;
  }

  function setSuspended(nextSuspended) {
    const flag = Boolean(nextSuspended);
    if (flag === suspended && !suspendTimer) return;
    suspended = flag;
    suspendToken += 1;
    const token = suspendToken;

    if (suspendTimer !== null) {
      clearTimeout(suspendTimer);
      suspendTimer = null;
    }

    if (!ctx) return;

    if (suspended) {
      // Smoothly fade out before suspending the AudioContext to prevent clicks.
      applyMasterGain(0.015);
      if (continuousGain) {
        try {
          continuousGain.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
        } catch {
          // Ignore errors during suspend transition.
        }
      }
      suspendTimer = setTimeout(() => {
        suspendTimer = null;
        if (token !== suspendToken || !suspended || !ctx) return;
        try {
          if (ctx.state === 'running') {
            const p = ctx.suspend();
            if (p && typeof p.catch === 'function') {
              p.catch(() => {});
            }
          }
        } catch {
          // Ignore errors if context is already closed/suspended.
        }
      }, 65);
    } else {
      lastUpdateCtxTime = ctx.currentTime;
      try {
        if (ctx.state === 'suspended') {
          const p = ctx.resume();
          if (p && typeof p.catch === 'function') {
            p.catch(() => {});
          }
        }
      } catch {
        // Ignore resume errors before user gesture.
      }
      applyMasterGain(0.03);
    }
  }

  function updateContinuous(params = {}) {
    if (!ctx || !continuousGain || !sirenGain || !engineGain) return;
    if (ctx.state !== 'running' || suspended) return;

    const now = ctx.currentTime;
    const dt = lastUpdateCtxTime === null
      ? 1 / 60
      : clamp(now - lastUpdateCtxTime, 0, 0.1);
    lastUpdateCtxTime = now;

    const playing = Boolean(params && params.playing);
    const speedKmh = clamp(Number(params && params.speedKmh) || 0, 0, 180);
    const sirenOn = Boolean(params && params.sirenOn);
    const boostActive = Boolean(params && params.boostActive);
    const rawTimeLeft = params ? Number(params.timeLeft) : NaN;

    try {
      // Gate overall continuous bus smoothly based on active gameplay state.
      const contTarget = playing && !muted ? 1 : 0;
      continuousGain.gain.setTargetAtTime(contTarget, now, playing ? 0.035 : 0.045);

      // 1. Bangladeshi 999 Ambulance Siren (smooth hi-lo alternating ~660Hz <-> 880Hz)
      if (playing && sirenOn) {
        // Normal: ~1.25 Hz steady alternating hi-lo; Boost: ~2.4 Hz urgent wail + bright harmonic edge.
        const cycleHz = boostActive ? 2.4 : 1.25;
        sirenPhase = (sirenPhase + dt * cycleHz * Math.PI * 2) % (Math.PI * 2);

        // Soft-clipped sine yields authentic held hi/lo tones with smooth glide transitions.
        const shape = Math.tanh(2.5 * Math.sin(sirenPhase));
        const loFreq = boostActive ? 690 : 660;
        const hiFreq = boostActive ? 950 : 880;
        const midFreq = (loFreq + hiFreq) * 0.5;
        const halfSpan = (hiFreq - loFreq) * 0.5;
        const targetFreq = midFreq + shape * halfSpan;

        sirenMainOsc.frequency.setTargetAtTime(targetFreq, now, 0.02);
        // Subtle +0.5% harmonic richness in boost mode for siren presence without harshness.
        sirenHarmOsc.frequency.setTargetAtTime(boostActive ? targetFreq * 1.004 : targetFreq, now, 0.02);
        sirenHarmGain.gain.setTargetAtTime(boostActive ? 0.42 : 0.2, now, 0.04);
        sirenFilter.frequency.setTargetAtTime(boostActive ? 2900 : 1650, now, 0.04);
        sirenGain.gain.setTargetAtTime(boostActive ? 0.1 : 0.078, now, 0.045);
      } else {
        sirenGain.gain.setTargetAtTime(0, now, 0.045);
      }

      // 2. Subtle Filtered Ambulance Engine Hum scaling cleanly with speedKmh
      if (playing) {
        const normSpeed = clamp(speedKmh / 140, 0, 1.2);
        const baseFreq = 46 + normSpeed * 66 + (boostActive ? 10 : 0);
        const cutoff = 145 + normSpeed * 260 + (boostActive ? 75 : 0);
        const engLevel = 0.032 + normSpeed * 0.036 + (boostActive ? 0.01 : 0);

        engineMainOsc.frequency.setTargetAtTime(baseFreq, now, 0.05);
        engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.05);
        engineFilter.frequency.setTargetAtTime(cutoff, now, 0.06);
        engineGain.gain.setTargetAtTime(engLevel, now, 0.05);
      } else {
        engineGain.gain.setTargetAtTime(0, now, 0.05);
      }

      // 3. Soft Urgent ECG Monitor Double-Beep every second when 0 < timeLeft <= 10
      if (playing && Number.isFinite(rawTimeLeft) && rawTimeLeft > 0 && rawTimeLeft <= 10) {
        const secBucket = Math.ceil(rawTimeLeft);
        const elapsedSinceEcg = now - lastEcgCtxTime;
        if (
          (secBucket !== lastEcgBucket && elapsedSinceEcg >= 0.45) ||
          elapsedSinceEcg >= 1.0
        ) {
          lastEcgBucket = secBucket;
          lastEcgCtxTime = now;
          playEcgDoubleBeep(rawTimeLeft <= 3.5);
        }
      } else {
        lastEcgBucket = null;
      }
    } catch {
      // Never fail the render/game loop on audio parameter scheduling.
    }
  }

  function playEvent(event) {
    if (!event) return;
    const payload = typeof event === 'string' ? { type: event } : event;
    const type = String(payload.type || payload.name || '').toLowerCase();
    if (!type) return;

    if (!canEmitAudio()) return;

    const now = ctx.currentTime;

    try {
      switch (type) {
        case 'collision': {
          const intensity = clamp(Number(payload.intensity ?? 1), 0.45, 1.4);
          // Low punchy impact thud.
          scheduleTone({
            type: 'triangle',
            freqStart: 155,
            freqEnd: 38,
            startTime: now,
            duration: 0.2,
            attack: 0.004,
            peakGain: 0.24 * intensity,
            filterType: 'lowpass',
            filterFreq: 420,
          });
          scheduleTone({
            type: 'sine',
            freqStart: 95,
            freqEnd: 30,
            startTime: now,
            duration: 0.18,
            attack: 0.004,
            peakGain: 0.18 * intensity,
          });
          // Short filtered noise crunch burst.
          scheduleNoise({
            startTime: now,
            duration: 0.16,
            attack: 0.003,
            peakGain: 0.18 * intensity,
            filterType: 'bandpass',
            filterFreqStart: 1050,
            filterFreqEnd: 260,
            filterQ: 1.0,
          });
          break;
        }

        case 'near_miss': {
          // Crisp airy Doppler bandpass whoosh.
          scheduleNoise({
            startTime: now,
            duration: 0.19,
            attack: 0.025,
            peakGain: 0.11,
            filterType: 'bandpass',
            filterFreqStart: 1450,
            filterFreqEnd: 380,
            filterQ: 2.4,
          });
          // Bright ascending two-note glint (E6 -> B6).
          scheduleTone({
            type: 'sine',
            freqStart: 1318.51,
            startTime: now + 0.02,
            duration: 0.11,
            attack: 0.006,
            peakGain: 0.085,
          });
          scheduleTone({
            type: 'triangle',
            freqStart: 1975.53,
            startTime: now + 0.075,
            duration: 0.15,
            attack: 0.006,
            peakGain: 0.075,
          });
          break;
        }

        case 'pickup': {
          // Cheerful bright medical chime arpeggio (C5 -> E5 -> G5 -> C6).
          const notes = [523.25, 659.25, 783.99, 1046.5];
          notes.forEach((freq, idx) => {
            const t = now + idx * 0.052;
            scheduleTone({
              type: 'sine',
              freqStart: freq,
              startTime: t,
              duration: 0.19,
              attack: 0.006,
              peakGain: 0.095,
            });
            scheduleTone({
              type: 'triangle',
              freqStart: freq * 2,
              startTime: t,
              duration: 0.11,
              attack: 0.005,
              peakGain: 0.032,
            });
          });
          break;
        }

        case 'yield_horn':
        case 'horn': {
          playDhakaHorn(payload.vehicleType || payload.vehicle || payload.kind);
          break;
        }

        case 'siren_boost': {
          // Energizing rising sweep pulse + peak shimmer.
          scheduleTone({
            type: 'sawtooth',
            freqStart: 330,
            freqEnd: 1180,
            startTime: now,
            duration: 0.25,
            attack: 0.015,
            peakGain: 0.085,
            filterType: 'bandpass',
            filterFreq: 950,
            filterEndFreq: 2600,
            filterQ: 1.5,
          });
          scheduleTone({
            type: 'triangle',
            freqStart: 440,
            freqEnd: 1320,
            startTime: now,
            duration: 0.24,
            attack: 0.012,
            peakGain: 0.095,
          });
          scheduleTone({
            type: 'sine',
            freqStart: 1760,
            startTime: now + 0.16,
            duration: 0.14,
            attack: 0.008,
            peakGain: 0.06,
          });
          break;
        }

        case 'bay_enter': {
          // Soft hospital radar confirmation blip.
          scheduleTone({
            type: 'sine',
            freqStart: 880,
            startTime: now,
            duration: 0.11,
            attack: 0.008,
            peakGain: 0.09,
          });
          scheduleTone({
            type: 'sine',
            freqStart: 1318.51,
            startTime: now + 0.095,
            duration: 0.2,
            attack: 0.008,
            peakGain: 0.1,
          });
          break;
        }

        case 'delivered':
        case 'stage_cleared': {
          // Uplifting hospital arrival major triad fanfare (C5 - E5 - G5 - C6).
          const lead = [
            { freq: 523.25, offset: 0.0, dur: 0.22 },
            { freq: 659.25, offset: 0.1, dur: 0.22 },
            { freq: 783.99, offset: 0.2, dur: 0.24 },
            { freq: 1046.5, offset: 0.31, dur: 0.52 },
          ];
          for (const note of lead) {
            scheduleTone({
              type: 'triangle',
              freqStart: note.freq,
              startTime: now + note.offset,
              duration: note.dur,
              attack: 0.012,
              peakGain: 0.11,
              filterType: 'lowpass',
              filterFreq: 3200,
            });
            scheduleTone({
              type: 'sine',
              freqStart: note.freq * 0.5,
              startTime: now + note.offset,
              duration: note.dur,
              attack: 0.015,
              peakGain: 0.05,
            });
          }
          // Warm resolving major chord swell on the final note.
          for (const chordFreq of [523.25, 659.25, 783.99]) {
            scheduleTone({
              type: 'sine',
              freqStart: chordFreq,
              startTime: now + 0.31,
              duration: 0.54,
              attack: 0.025,
              peakGain: 0.055,
            });
          }
          break;
        }

        case 'game_over': {
          // Somber emergency monitor descending alert resolving into soft flatline tone.
          scheduleTone({
            type: 'sine',
            freqStart: 880,
            startTime: now,
            duration: 0.13,
            attack: 0.008,
            peakGain: 0.085,
          });
          scheduleTone({
            type: 'sine',
            freqStart: 659.25,
            startTime: now + 0.18,
            duration: 0.15,
            attack: 0.008,
            peakGain: 0.085,
          });
          scheduleTone({
            type: 'sine',
            freqStart: 523.25,
            freqEnd: 493.88,
            startTime: now + 0.38,
            duration: 0.85,
            attack: 0.02,
            peakGain: 0.09,
          });
          scheduleTone({
            type: 'triangle',
            freqStart: 261.63,
            freqEnd: 246.94,
            startTime: now + 0.38,
            duration: 0.82,
            attack: 0.03,
            peakGain: 0.045,
            filterType: 'lowpass',
            filterFreq: 900,
          });
          break;
        }

        case 'ui_click': {
          // Crisp short tactile click.
          scheduleTone({
            type: 'sine',
            freqStart: 1180,
            freqEnd: 620,
            startTime: now,
            duration: 0.032,
            attack: 0.003,
            peakGain: 0.085,
          });
          scheduleNoise({
            startTime: now,
            duration: 0.022,
            attack: 0.002,
            peakGain: 0.045,
            filterType: 'highpass',
            filterFreqStart: 2400,
            filterQ: 0.9,
          });
          break;
        }

        default:
          break;
      }
    } catch {
      // Never throw from SFX playback.
    }
  }

  return {
    unlock,
    setMuted,
    isMuted,
    setSuspended,
    updateContinuous,
    playEvent,
  };
}

export default createSoundEngine;
