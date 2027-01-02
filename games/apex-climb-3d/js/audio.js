function createDirtNoiseBuffer(audioCtx) {
  const length = Math.max(1, Math.floor(audioCtx.sampleRate * 2.4));
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  let pink = 0;
  let grit = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    pink = pink * 0.66 + white * 0.34;
    grit = grit * 0.84 + white * 0.16;
    const pebble = Math.random() < 0.015 ? (Math.random() * 2 - 1) * 0.7 : 0;
    data[i] = Math.max(-1, Math.min(1, pink * 0.95 + grit * 0.45 + pebble));
  }
  return buffer;
}

function createExhaustSaturationCurve(drive = 18) {
  const samples = 512;
  const curve = new Float32Array(samples);
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / samples - 1;
    const asym = x + 0.1 * x * x;
    curve[i] = ((3 + drive) * asym * 20 * deg) / (Math.PI + drive * Math.abs(asym));
  }
  return curve;
}

const VEHICLE_AUDIO_PROFILES = Object.freeze({
  'crimson-jeep': Object.freeze({
    baseHz: 32,
    spanHz: 112,
    cylBRatio: 1.498,
    subRatio: 0.5,
    intakeRatio: 2.02,
    waveA: 'sawtooth',
    waveB: 'sawtooth',
    lopeRate: 0.32,
    lopeDepth: 0.11,
    cutoffBase: 220,
    cutoffSpan: 1350,
    resonance: 2.2,
    gainScale: 1.0,
  }),
  'baja-buggy': Object.freeze({
    baseHz: 40,
    spanHz: 145,
    cylBRatio: 1.335,
    subRatio: 0.5,
    intakeRatio: 2.5,
    waveA: 'sawtooth',
    waveB: 'sawtooth',
    lopeRate: 0.38,
    lopeDepth: 0.08,
    cutoffBase: 290,
    cutoffSpan: 1720,
    resonance: 2.7,
    gainScale: 0.96,
  }),
  'dirt-moto': Object.freeze({
    baseHz: 52,
    spanHz: 178,
    cylBRatio: 1.994,
    subRatio: 0.5,
    intakeRatio: 3.01,
    waveA: 'sawtooth',
    waveB: 'square',
    lopeRate: 0.52,
    lopeDepth: 0.07,
    cutoffBase: 380,
    cutoffSpan: 2150,
    resonance: 3.6,
    gainScale: 0.88,
  }),
  'monster-6x6': Object.freeze({
    baseHz: 24,
    spanHz: 88,
    cylBRatio: 1.252,
    subRatio: 0.5,
    intakeRatio: 1.505,
    waveA: 'sawtooth',
    waveB: 'sawtooth',
    lopeRate: 0.24,
    lopeDepth: 0.16,
    cutoffBase: 175,
    cutoffSpan: 1080,
    resonance: 2.5,
    gainScale: 1.08,
  }),
  'arctic-cat': Object.freeze({
    baseHz: 28,
    spanHz: 96,
    cylBRatio: 1.414,
    subRatio: 0.5,
    intakeRatio: 2.0,
    waveA: 'sawtooth',
    waveB: 'triangle',
    lopeRate: 0.28,
    lopeDepth: 0.13,
    cutoffBase: 205,
    cutoffSpan: 1180,
    resonance: 2.1,
    gainScale: 1.02,
  }),
});

export class ApexClimbAudio {
  constructor(initialMuted = false) {
    this.ctx = null;
    this.mixBus = null;
    this.compressor = null;
    this.masterGain = null;
    this.noiseBuffer = null;
    this.exhaustCurve = null;

    this.cylAOsc = null;
    this.cylBOsc = null;
    this.subOsc = null;
    this.intakeOsc = null;
    this.lopeLfo = null;
    this.lopeDepth = null;
    this.cylBGain = null;
    this.intakeFilter = null;
    this.intakeGain = null;
    this.exhaustShaper = null;
    this.exhaustFilter = null;
    this.engineGain = null;

    this.dirtSrc = null;
    this.dirtBand = null;
    this.dirtLow = null;
    this.dirtGain = null;

    this.windSrc = null;
    this.windFilter = null;
    this.windGain = null;

    this.muted = Boolean(initialMuted);
    this.paused = false;
    this.started = false;
    this.engineActive = true;
    this.currentVehicle = 'crimson-jeep';

    this.lastLandingAt = -10;
    this.lastLowFuelAt = -10;
    this.lastCoinAt = -10;
    this.lastCrashAt = -10;
    this.lastBoostAt = -10;
  }

  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !this.muted && !this.paused) {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }

    const AudioCtx =
      typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AudioCtx) return false;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;
      this.noiseBuffer = createDirtNoiseBuffer(ctx);
      this.exhaustCurve = createExhaustSaturationCurve(18);

      this.mixBus = ctx.createGain();
      this.mixBus.gain.value = 1.0;

      this.compressor = ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -13;
      this.compressor.knee.value = 16;
      this.compressor.ratio.value = 5.5;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.14;

      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.muted || this.paused ? 0.0001 : 0.48;

      this.mixBus.connect(this.compressor).connect(this.masterGain).connect(ctx.destination);

      this.cylAOsc = ctx.createOscillator();
      this.cylAOsc.type = 'sawtooth';
      this.cylAOsc.frequency.value = 34;

      this.cylBOsc = ctx.createOscillator();
      this.cylBOsc.type = 'sawtooth';
      this.cylBOsc.frequency.value = 51;

      this.subOsc = ctx.createOscillator();
      this.subOsc.type = 'triangle';
      this.subOsc.frequency.value = 18;

      this.intakeOsc = ctx.createOscillator();
      this.intakeOsc.type = 'sawtooth';
      this.intakeOsc.frequency.value = 68;

      const cylAGain = ctx.createGain();
      cylAGain.gain.value = 0.36;

      this.cylBGain = ctx.createGain();
      this.cylBGain.gain.value = 0.28;

      const subGain = ctx.createGain();
      subGain.gain.value = 0.48;

      this.lopeLfo = ctx.createOscillator();
      this.lopeLfo.type = 'sine';
      this.lopeLfo.frequency.value = 10.5;

      this.lopeDepth = ctx.createGain();
      this.lopeDepth.gain.value = 0.11;

      this.intakeFilter = ctx.createBiquadFilter();
      this.intakeFilter.type = 'bandpass';
      this.intakeFilter.frequency.value = 480;
      this.intakeFilter.Q.value = 2.0;

      this.intakeGain = ctx.createGain();
      this.intakeGain.gain.value = 0.06;

      this.exhaustShaper = ctx.createWaveShaper();
      this.exhaustShaper.curve = this.exhaustCurve;
      this.exhaustShaper.oversample = '2x';

      this.exhaustFilter = ctx.createBiquadFilter();
      this.exhaustFilter.type = 'lowpass';
      this.exhaustFilter.frequency.value = 260;
      this.exhaustFilter.Q.value = 2.2;

      this.engineGain = ctx.createGain();
      this.engineGain.gain.value = 0.0001;

      this.cylAOsc.connect(cylAGain).connect(this.exhaustShaper);
      this.cylBOsc.connect(this.cylBGain).connect(this.exhaustShaper);
      this.lopeLfo.connect(this.lopeDepth).connect(this.cylBGain.gain);
      this.subOsc.connect(subGain).connect(this.exhaustFilter);
      this.intakeOsc.connect(this.intakeFilter).connect(this.intakeGain).connect(this.exhaustShaper);
      this.exhaustShaper.connect(this.exhaustFilter).connect(this.engineGain).connect(this.mixBus);

      this.dirtSrc = ctx.createBufferSource();
      this.dirtSrc.buffer = this.noiseBuffer;
      this.dirtSrc.loop = true;

      this.dirtBand = ctx.createBiquadFilter();
      this.dirtBand.type = 'bandpass';
      this.dirtBand.frequency.value = 620;
      this.dirtBand.Q.value = 1.15;

      this.dirtLow = ctx.createBiquadFilter();
      this.dirtLow.type = 'lowpass';
      this.dirtLow.frequency.value = 1650;

      this.dirtGain = ctx.createGain();
      this.dirtGain.gain.value = 0.0001;
      this.dirtSrc.connect(this.dirtBand).connect(this.dirtLow).connect(this.dirtGain).connect(this.mixBus);

      this.windSrc = ctx.createBufferSource();
      this.windSrc.buffer = this.noiseBuffer;
      this.windSrc.loop = true;

      this.windFilter = ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 440;
      this.windFilter.Q.value = 0.85;

      this.windGain = ctx.createGain();
      this.windGain.gain.value = 0.0001;
      this.windSrc.connect(this.windFilter).connect(this.windGain).connect(this.mixBus);

      const now = ctx.currentTime;
      this.cylAOsc.start(now);
      this.cylBOsc.start(now);
      this.subOsc.start(now);
      this.intakeOsc.start(now);
      this.lopeLfo.start(now);
      this.dirtSrc.start(now);
      this.windSrc.start(now);
      this.started = true;

      if (ctx.state === 'suspended' && !this.muted && !this.paused) {
        ctx.resume().catch(() => {});
      }
      return true;
    } catch {
      this.ctx = null;
      this.started = false;
      return false;
    }
  }

  syncMasterState() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const silent = this.muted || this.paused;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(silent ? 0.0001 : 0.48, now, 0.03);
    if (silent && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    } else if (!silent && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  canPlaySfx() {
    if (this.muted || this.paused) return false;
    return this.ensureContext() && Boolean(this.ctx && this.mixBus);
  }

  unlock() {
    this.ensureContext();
    this.syncMasterState();
  }

  setMuted(nextMuted) {
    this.muted = Boolean(nextMuted);
    this.syncMasterState();
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  isMuted() {
    return this.muted;
  }

  setPaused(nextPaused) {
    this.paused = Boolean(nextPaused);
    this.syncMasterState();
    return this.paused;
  }

  setEngineActive(active) {
    this.engineActive = Boolean(active);
    if (!this.engineActive && this.started && this.ctx) {
      const now = this.ctx.currentTime;
      this.engineGain.gain.setTargetAtTime(0.0001, now, 0.06);
      this.dirtGain.gain.setTargetAtTime(0.0001, now, 0.05);
      this.windGain.gain.setTargetAtTime(0.0001, now, 0.06);
    }
  }

  stopEngine() {
    this.setEngineActive(false);
  }

  updateEngine(rpmOrOpts = 0, throttle = 0, grounded = true, vehicleType = 'crimson-jeep', extra = null) {
    let rpm = rpmOrOpts;
    let load = throttle;
    let isGrounded = grounded;
    let veh = vehicleType;
    let active = this.engineActive;
    let speedNorm = null;
    let dirtSlip = null;
    let boost = false;

    if (rpmOrOpts && typeof rpmOrOpts === 'object') {
      rpm = rpmOrOpts.rpm ?? 0;
      load = rpmOrOpts.throttle ?? 0;
      isGrounded = rpmOrOpts.grounded !== undefined ? Boolean(rpmOrOpts.grounded) : true;
      veh = rpmOrOpts.vehicleType || rpmOrOpts.vehicle || this.currentVehicle;
      if (rpmOrOpts.active !== undefined) active = Boolean(rpmOrOpts.active);
      if (rpmOrOpts.paused !== undefined && Boolean(rpmOrOpts.paused) !== this.paused) {
        this.setPaused(Boolean(rpmOrOpts.paused));
      }
      if (Number.isFinite(Number(rpmOrOpts.speedKmh))) {
        speedNorm = Math.max(0, Math.min(1.4, Number(rpmOrOpts.speedKmh) / 95));
      }
      if (Number.isFinite(Number(rpmOrOpts.dirtSlip))) {
        dirtSlip = Math.max(0, Math.min(1.2, Number(rpmOrOpts.dirtSlip)));
      }
      boost = Boolean(rpmOrOpts.boost);
    } else if (extra && typeof extra === 'object') {
      if (extra.active !== undefined) active = Boolean(extra.active);
      if (Number.isFinite(Number(extra.speedKmh))) {
        speedNorm = Math.max(0, Math.min(1.4, Number(extra.speedKmh) / 95));
      }
      if (Number.isFinite(Number(extra.dirtSlip))) {
        dirtSlip = Math.max(0, Math.min(1.2, Number(extra.dirtSlip)));
      }
      boost = Boolean(extra.boost);
    }

    if (!this.started || !this.ctx || this.muted || this.paused) return;
    const now = this.ctx.currentTime;

    if (!active) {
      this.engineGain.gain.setTargetAtTime(0.0001, now, 0.06);
      this.dirtGain.gain.setTargetAtTime(0.0001, now, 0.05);
      this.windGain.gain.setTargetAtTime(0.0001, now, 0.06);
      return;
    }

    const profileKey = VEHICLE_AUDIO_PROFILES[veh] ? veh : 'crimson-jeep';
    const profile = VEHICLE_AUDIO_PROFILES[profileKey];
    if (this.currentVehicle !== profileKey) {
      this.currentVehicle = profileKey;
      this.cylAOsc.type = profile.waveA;
      this.cylBOsc.type = profile.waveB;
    }

    const rawRpm = Number(rpm);
    const rpmNorm = Number.isFinite(rawRpm)
      ? rawRpm > 2.5
        ? Math.max(0, Math.min(1.15, (rawRpm - 900) / 6800))
        : Math.max(0, Math.min(1.15, rawRpm))
      : 0;
    const thr = Math.max(0, Math.min(1, Math.abs(Number(load) || 0)));
    const airLift = isGrounded ? 0 : 0.14 * thr + 0.04;
    const boostLift = boost ? 0.12 : 0;

    const f0 = profile.baseHz + (rpmNorm + airLift + boostLift) * profile.spanHz;
    this.cylAOsc.frequency.setTargetAtTime(f0, now, 0.028);
    this.cylBOsc.frequency.setTargetAtTime(f0 * profile.cylBRatio, now, 0.028);
    this.subOsc.frequency.setTargetAtTime(f0 * profile.subRatio, now, 0.032);
    this.intakeOsc.frequency.setTargetAtTime(f0 * profile.intakeRatio, now, 0.028);

    const lopeHz = Math.max(5.5, Math.min(26, f0 * profile.lopeRate));
    this.lopeLfo.frequency.setTargetAtTime(lopeHz, now, 0.05);
    this.lopeDepth.gain.setTargetAtTime(
      Math.max(0.02, profile.lopeDepth * (1.15 - rpmNorm * 0.72)),
      now,
      0.06
    );

    const cutoff =
      profile.cutoffBase +
      rpmNorm * profile.cutoffSpan +
      thr * 580 +
      (isGrounded ? 0 : 290) +
      (boost ? 340 : 0);
    this.exhaustFilter.frequency.setTargetAtTime(cutoff, now, 0.035);
    this.exhaustFilter.Q.setTargetAtTime(profile.resonance + (isGrounded ? 0.25 : -0.2), now, 0.05);

    this.intakeFilter.frequency.setTargetAtTime(
      360 + rpmNorm * 1350 + thr * 480 + (isGrounded ? 0 : 280),
      now,
      0.04
    );
    this.intakeGain.gain.setTargetAtTime(
      (0.035 + thr * 0.17 + (isGrounded ? 0 : 0.055) + (boost ? 0.06 : 0)) * profile.gainScale,
      now,
      0.035
    );

    const targetEngineGain =
      (0.11 + thr * 0.11 + rpmNorm * 0.095 + (isGrounded ? 0.02 : -0.015) + (boost ? 0.04 : 0)) *
      profile.gainScale;
    this.engineGain.gain.setTargetAtTime(Math.max(0.055, targetEngineGain), now, 0.04);

    const effectiveSpeed = speedNorm !== null ? speedNorm : Math.min(1.1, rpmNorm * 0.85 + thr * 0.2);
    const effectiveSlip =
      dirtSlip !== null
        ? dirtSlip
        : isGrounded
          ? Math.min(1.0, effectiveSpeed * 0.65 + thr * 0.45)
          : 0;

    if (isGrounded && effectiveSlip > 0.06) {
      this.dirtBand.frequency.setTargetAtTime(420 + effectiveSpeed * 680 + thr * 220, now, 0.05);
      this.dirtLow.frequency.setTargetAtTime(1280 + effectiveSpeed * 1100, now, 0.05);
      this.dirtGain.gain.setTargetAtTime(Math.min(0.18, effectiveSlip * 0.145), now, 0.05);
    } else {
      this.dirtGain.gain.setTargetAtTime(0.0001, now, 0.06);
    }

    const airWind = isGrounded ? effectiveSpeed * 0.35 : Math.max(0.35, effectiveSpeed * 0.95);
    this.windFilter.frequency.setTargetAtTime(300 + airWind * 920, now, 0.08);
    this.windGain.gain.setTargetAtTime(Math.max(0.0001, Math.pow(airWind, 1.4) * 0.11), now, 0.08);
  }

  playLanding(force = 0.7) {
    if (!this.canPlaySfx() || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastLandingAt < 0.08) return;
    this.lastLandingAt = now;

    const lvl = Math.max(0.2, Math.min(1.5, Number(force) || 0.7));

    const thud = this.ctx.createOscillator();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(118 + lvl * 28, now);
    thud.frequency.exponentialRampToValueAtTime(32, now + 0.14);
    const thudGain = this.ctx.createGain();
    thudGain.gain.setValueAtTime(0.26 * lvl, now);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    thud.connect(thudGain).connect(this.mixBus);
    thud.start(now);
    thud.stop(now + 0.18);

    const spring = this.ctx.createOscillator();
    spring.type = 'sine';
    spring.frequency.setValueAtTime(195, now + 0.012);
    spring.frequency.exponentialRampToValueAtTime(310, now + 0.075);
    spring.frequency.exponentialRampToValueAtTime(160, now + 0.15);
    const springFlt = this.ctx.createBiquadFilter();
    springFlt.type = 'bandpass';
    springFlt.frequency.value = 260;
    springFlt.Q.value = 3.5;
    const springGain = this.ctx.createGain();
    springGain.gain.setValueAtTime(0.075 * lvl, now + 0.012);
    springGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    spring.connect(springFlt).connect(springGain).connect(this.mixBus);
    spring.start(now + 0.012);
    spring.stop(now + 0.18);

    const dirt = this.ctx.createBufferSource();
    dirt.buffer = this.noiseBuffer;
    const dirtFlt = this.ctx.createBiquadFilter();
    dirtFlt.type = 'bandpass';
    dirtFlt.frequency.setValueAtTime(840 + lvl * 300, now);
    dirtFlt.frequency.exponentialRampToValueAtTime(280, now + 0.14);
    dirtFlt.Q.value = 1.4;
    const dirtGain = this.ctx.createGain();
    dirtGain.gain.setValueAtTime(0.18 * lvl, now);
    dirtGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    dirt.connect(dirtFlt).connect(dirtGain).connect(this.mixBus);
    dirt.start(now, Math.random() * 1.5, 0.18);
  }

  playCoin(value = 25) {
    if (!this.canPlaySfx()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCoinAt < 0.035) return;
    this.lastCoinAt = now;

    const val = Math.max(5, Number(value) || 25);
    const pitchBoost = val >= 500 ? 1.26 : val >= 100 ? 1.14 : val >= 25 ? 1.05 : 1.0;
    const notes = [987.77 * pitchBoost, 1318.51 * pitchBoost];

    for (let i = 0; i < notes.length; i += 1) {
      const t = now + i * 0.048;
      const osc = this.ctx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(notes[i], t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(i === 0 ? 0.14 : 0.12, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + (i === 0 ? 0.11 : 0.22));
      osc.connect(gain).connect(this.mixBus);
      osc.start(t);
      osc.stop(t + 0.24);
    }
  }

  playFuel() {
    if (!this.canPlaySfx()) return;
    const now = this.ctx.currentTime;

    for (let i = 0; i < 3; i += 1) {
      const t = now + i * 0.068;
      const glug = this.ctx.createOscillator();
      glug.type = 'sine';
      const base = 240 + i * 65;
      glug.frequency.setValueAtTime(base, t);
      glug.frequency.exponentialRampToValueAtTime(base * 1.65, t + 0.052);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
      glug.connect(g).connect(this.mixBus);
      glug.start(t);
      glug.stop(t + 0.065);
    }

    const chordAt = now + 0.19;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < chord.length; i += 1) {
      const t = chordAt + i * 0.032;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(chord[i], t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.1, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(g).connect(this.mixBus);
      osc.start(t);
      osc.stop(t + 0.3);
    }
  }

  playStunt(kind = 'flip') {
    if (!this.canPlaySfx()) return;
    const now = this.ctx.currentTime;
    const isFlip = kind === 'flip' || kind === 'backflip' || kind === 'frontflip';
    const notes = isFlip
      ? [587.33, 739.99, 880.0, 1174.66]
      : [523.25, 659.25, 783.99];

    for (let i = 0; i < notes.length; i += 1) {
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      osc.type = i === notes.length - 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(notes[i], t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (i === notes.length - 1 ? 0.38 : 0.2));
      osc.connect(g).connect(this.mixBus);
      osc.start(t);
      osc.stop(t + 0.4);
    }
  }

  playLowFuel() {
    if (!this.canPlaySfx()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastLowFuelAt < 0.72) return;
    this.lastLowFuelAt = now;

    for (let i = 0; i < 2; i += 1) {
      const t = now + i * 0.12;
      const beep = this.ctx.createOscillator();
      beep.type = 'square';
      beep.frequency.setValueAtTime(i === 0 ? 880 : 740, t);
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 1800;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.075, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
      beep.connect(flt).connect(g).connect(this.mixBus);
      beep.start(t);
      beep.stop(t + 0.095);
    }
  }

  playCrash() {
    if (!this.canPlaySfx() || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCrashAt < 0.18) return;
    this.lastCrashAt = now;

    const impact = this.ctx.createOscillator();
    impact.type = 'triangle';
    impact.frequency.setValueAtTime(145, now);
    impact.frequency.exponentialRampToValueAtTime(28, now + 0.24);
    const impactGain = this.ctx.createGain();
    impactGain.gain.setValueAtTime(0.36, now);
    impactGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.27);
    impact.connect(impactGain).connect(this.mixBus);
    impact.start(now);
    impact.stop(now + 0.29);

    const clang = this.ctx.createOscillator();
    clang.type = 'sawtooth';
    clang.frequency.setValueAtTime(420, now);
    clang.frequency.exponentialRampToValueAtTime(155, now + 0.22);
    const clangFlt = this.ctx.createBiquadFilter();
    clangFlt.type = 'bandpass';
    clangFlt.frequency.value = 920;
    clangFlt.Q.value = 4.2;
    const clangGain = this.ctx.createGain();
    clangGain.gain.setValueAtTime(0.18, now);
    clangGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    clang.connect(clangFlt).connect(clangGain).connect(this.mixBus);
    clang.start(now);
    clang.stop(now + 0.26);

    const crunch = this.ctx.createBufferSource();
    crunch.buffer = this.noiseBuffer;
    const crunchFlt = this.ctx.createBiquadFilter();
    crunchFlt.type = 'bandpass';
    crunchFlt.frequency.setValueAtTime(1450, now);
    crunchFlt.frequency.exponentialRampToValueAtTime(340, now + 0.28);
    crunchFlt.Q.value = 1.6;
    const crunchGain = this.ctx.createGain();
    crunchGain.gain.setValueAtTime(0.28, now);
    crunchGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    crunch.connect(crunchFlt).connect(crunchGain).connect(this.mixBus);
    crunch.start(now, Math.random() * 1.4, 0.32);
  }

  playUpgrade() {
    if (!this.canPlaySfx() || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    for (let i = 0; i < 4; i += 1) {
      const t = now + i * 0.036;
      const tick = this.ctx.createOscillator();
      tick.type = 'square';
      tick.frequency.setValueAtTime(1320 + i * 110, t);
      tick.frequency.exponentialRampToValueAtTime(520, t + 0.022);
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = 1600;
      flt.Q.value = 3.0;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.095, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.026);
      tick.connect(flt).connect(g).connect(this.mixBus);
      tick.start(t);
      tick.stop(t + 0.03);
    }

    const doneAt = now + 0.16;
    const chime = [659.25, 987.77];
    for (let i = 0; i < chime.length; i += 1) {
      const t = doneAt + i * 0.055;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(chime[i], t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      osc.connect(g).connect(this.mixBus);
      osc.start(t);
      osc.stop(t + 0.26);
    }
  }

  playBoost() {
    if (!this.canPlaySfx() || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastBoostAt < 0.22) return;
    this.lastBoostAt = now;

    const whoosh = this.ctx.createBufferSource();
    whoosh.buffer = this.noiseBuffer;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(420, now);
    flt.frequency.exponentialRampToValueAtTime(1950, now + 0.16);
    flt.frequency.exponentialRampToValueAtTime(620, now + 0.34);
    flt.Q.value = 2.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    whoosh.connect(flt).connect(g).connect(this.mixBus);
    whoosh.start(now, Math.random() * 1.2, 0.38);
  }

  playUiClick() {
    if (!this.canPlaySfx()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.032);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);
    osc.connect(g).connect(this.mixBus);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  dispose() {
    if (this.ctx) {
      const stopNode = (node) => {
        try {
          if (node && typeof node.stop === 'function') node.stop();
        } catch {
          return;
        }
      };
      stopNode(this.cylAOsc);
      stopNode(this.cylBOsc);
      stopNode(this.subOsc);
      stopNode(this.intakeOsc);
      stopNode(this.lopeLfo);
      stopNode(this.dirtSrc);
      stopNode(this.windSrc);
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.mixBus = null;
    this.compressor = null;
    this.masterGain = null;
    this.noiseBuffer = null;
    this.exhaustCurve = null;
    this.cylAOsc = null;
    this.cylBOsc = null;
    this.subOsc = null;
    this.intakeOsc = null;
    this.lopeLfo = null;
    this.lopeDepth = null;
    this.cylBGain = null;
    this.intakeFilter = null;
    this.intakeGain = null;
    this.exhaustShaper = null;
    this.exhaustFilter = null;
    this.engineGain = null;
    this.dirtSrc = null;
    this.dirtBand = null;
    this.dirtLow = null;
    this.dirtGain = null;
    this.windSrc = null;
    this.windFilter = null;
    this.windGain = null;
    this.started = false;
  }
}

export function createApexClimbAudio(initialMuted = false) {
  return new ApexClimbAudio(initialMuted);
}

export default ApexClimbAudio;
