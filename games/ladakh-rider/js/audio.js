const BIKE_AUDIO_PROFILES = Object.freeze({
  'himalayan-450': { cylinders: 1, baseFreq: 25, maxFreq: 118, lope: 0.24, ratioB: 1.99, cutoffScale: 0.96 },
  'classic-350': { cylinders: 1, baseFreq: 21, maxFreq: 96, lope: 0.30, ratioB: 1.98, cutoffScale: 0.84 },
  'interceptor-650': { cylinders: 2, baseFreq: 28, maxFreq: 132, lope: 0.14, ratioB: 1.498, cutoffScale: 1.06 },
  'adv-390': { cylinders: 1, baseFreq: 29, maxFreq: 138, lope: 0.18, ratioB: 2.01, cutoffScale: 1.12 },
  'scrambler-400x': { cylinders: 1, baseFreq: 26, maxFreq: 124, lope: 0.22, ratioB: 2.0, cutoffScale: 1.0 },
  'ladakh-800gt': { cylinders: 2, baseFreq: 27, maxFreq: 136, lope: 0.12, ratioB: 1.502, cutoffScale: 1.08 },
});

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function createNoiseBuffer(audioCtx, durationSec = 2.6) {
  const length = Math.max(1, Math.floor(audioCtx.sampleRate * durationSec));
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  let pink = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    pink = pink * 0.64 + white * 0.36;
    data[i] = clamp(pink * 1.38, -1, 1);
  }
  return buffer;
}

function createWhiteNoiseBuffer(audioCtx, durationSec = 2.0) {
  const length = Math.max(1, Math.floor(audioCtx.sampleRate * durationSec));
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function createThumperCurve(amount = 19) {
  const samples = 512;
  const curve = new Float32Array(samples);
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / samples - 1;
    const asym = x + 0.11 * x * x;
    curve[i] = ((3 + amount) * asym * 20 * deg) / (Math.PI + amount * Math.abs(asym));
  }
  return curve;
}

function createTunnelImpulseBuffer(audioCtx, seconds = 1.65) {
  const rate = audioCtx.sampleRate;
  const length = Math.max(1, Math.floor(rate * seconds));
  const buffer = audioCtx.createBuffer(2, length, rate);
  const earlyTaps = [0.018, 0.043, 0.071, 0.112, 0.165, 0.232];
  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i += 1) {
      const t = i / rate;
      const decay = Math.exp(-3.1 * t);
      const raw = (Math.random() * 2 - 1) * decay;
      lp = lp * 0.72 + raw * 0.28;
      data[i] = lp * 0.65;
    }
    for (let k = 0; k < earlyTaps.length; k += 1) {
      const idx = Math.floor((earlyTaps[k] + ch * 0.004) * rate);
      if (idx > 0 && idx < length) {
        data[idx] += 0.36 * Math.pow(0.76, k);
      }
    }
  }
  return buffer;
}

export class LadakhAudio {
  constructor(initialMuted = false) {
    this.ctx = null;
    this.mixBus = null;
    this.reverbInput = null;
    this.tunnelConvolver = null;
    this.tunnelFilter = null;
    this.tunnelWetGain = null;
    this.compressor = null;
    this.masterGain = null;

    this.pinkNoiseBuffer = null;
    this.whiteNoiseBuffer = null;
    this.exhaustCurve = null;

    this.cylAOsc = null;
    this.cylBOsc = null;
    this.subThumpOsc = null;
    this.intakeOsc = null;
    this.lopeLfo = null;
    this.lopeDepth = null;
    this.cylAGain = null;
    this.cylBGain = null;
    this.subGain = null;
    this.intakeFilter = null;
    this.intakeGain = null;
    this.exhaustShaper = null;
    this.exhaustFilter = null;
    this.engineGain = null;

    this.windSrc = null;
    this.windBand = null;
    this.windLow = null;
    this.windGain = null;

    this.gravelSrc = null;
    this.gravelFilter = null;
    this.gravelGain = null;

    this.splashSrc = null;
    this.splashBand = null;
    this.splashLow = null;
    this.splashGain = null;

    this.muted = Boolean(initialMuted);
    this.paused = false;
    this.started = false;
    this.tunnelMode = false;
    this.waterSplashLevel = 0;
    this.profile = BIKE_AUDIO_PROFILES['himalayan-450'];

    this.prevThrottle = 0;
    this.prevGear = 0;
    this.decelBurbleTimer = 0;
    this.lastPopAt = -10;
    this.lastHornAt = -10;
    this.lastSplashBurstAt = -10;
    this.lastImpactAt = -10;
    this.lastLowFuelAt = -10;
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
      this.pinkNoiseBuffer = createNoiseBuffer(ctx, 2.6);
      this.whiteNoiseBuffer = createWhiteNoiseBuffer(ctx, 2.0);
      this.exhaustCurve = createThumperCurve(19);

      this.mixBus = ctx.createGain();
      this.mixBus.gain.value = 1.0;

      this.reverbInput = ctx.createGain();
      this.reverbInput.gain.value = 1.0;

      this.tunnelConvolver = ctx.createConvolver();
      this.tunnelConvolver.buffer = createTunnelImpulseBuffer(ctx, 1.65);

      this.tunnelFilter = ctx.createBiquadFilter();
      this.tunnelFilter.type = 'bandpass';
      this.tunnelFilter.frequency.value = 620;
      this.tunnelFilter.Q.value = 0.72;

      this.tunnelWetGain = ctx.createGain();
      this.tunnelWetGain.gain.value = this.tunnelMode ? 0.44 : 0.0001;

      this.compressor = ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -13;
      this.compressor.knee.value = 16;
      this.compressor.ratio.value = 5.2;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.14;

      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.muted || this.paused ? 0.0001 : 0.48;

      this.mixBus.connect(this.compressor);
      this.reverbInput
        .connect(this.tunnelConvolver)
        .connect(this.tunnelFilter)
        .connect(this.tunnelWetGain)
        .connect(this.compressor);
      this.compressor.connect(this.masterGain).connect(ctx.destination);

      this.cylAOsc = ctx.createOscillator();
      this.cylAOsc.type = 'sawtooth';
      this.cylAOsc.frequency.value = 32;

      this.cylBOsc = ctx.createOscillator();
      this.cylBOsc.type = 'sawtooth';
      this.cylBOsc.frequency.value = 64;

      this.subThumpOsc = ctx.createOscillator();
      this.subThumpOsc.type = 'triangle';
      this.subThumpOsc.frequency.value = 18;

      this.intakeOsc = ctx.createOscillator();
      this.intakeOsc.type = 'sawtooth';
      this.intakeOsc.frequency.value = 66;

      this.cylAGain = ctx.createGain();
      this.cylAGain.gain.value = 0.40;
      this.cylBGain = ctx.createGain();
      this.cylBGain.gain.value = 0.26;
      this.subGain = ctx.createGain();
      this.subGain.gain.value = 0.50;

      this.lopeLfo = ctx.createOscillator();
      this.lopeLfo.type = 'sine';
      this.lopeLfo.frequency.value = 10.5;

      this.lopeDepth = ctx.createGain();
      this.lopeDepth.gain.value = 0.18;

      this.intakeFilter = ctx.createBiquadFilter();
      this.intakeFilter.type = 'bandpass';
      this.intakeFilter.frequency.value = 420;
      this.intakeFilter.Q.value = 1.8;

      this.intakeGain = ctx.createGain();
      this.intakeGain.gain.value = 0.06;

      this.exhaustShaper = ctx.createWaveShaper();
      this.exhaustShaper.curve = this.exhaustCurve;
      this.exhaustShaper.oversample = '2x';

      this.exhaustFilter = ctx.createBiquadFilter();
      this.exhaustFilter.type = 'lowpass';
      this.exhaustFilter.frequency.value = 240;
      this.exhaustFilter.Q.value = 2.6;

      this.engineGain = ctx.createGain();
      this.engineGain.gain.value = 0.0001;

      this.cylAOsc.connect(this.cylAGain).connect(this.exhaustShaper);
      this.cylBOsc.connect(this.cylBGain).connect(this.exhaustShaper);
      this.lopeLfo.connect(this.lopeDepth).connect(this.cylAGain.gain);
      this.subThumpOsc.connect(this.subGain).connect(this.exhaustFilter);
      this.intakeOsc.connect(this.intakeFilter).connect(this.intakeGain).connect(this.exhaustShaper);
      this.exhaustShaper.connect(this.exhaustFilter).connect(this.engineGain);
      this.engineGain.connect(this.mixBus);
      this.engineGain.connect(this.reverbInput);

      this.windSrc = ctx.createBufferSource();
      this.windSrc.buffer = this.pinkNoiseBuffer;
      this.windSrc.loop = true;

      this.windBand = ctx.createBiquadFilter();
      this.windBand.type = 'bandpass';
      this.windBand.frequency.value = 380;
      this.windBand.Q.value = 0.7;

      this.windLow = ctx.createBiquadFilter();
      this.windLow.type = 'lowpass';
      this.windLow.frequency.value = 1650;

      this.windGain = ctx.createGain();
      this.windGain.gain.value = 0.0001;
      this.windSrc.connect(this.windBand).connect(this.windLow).connect(this.windGain).connect(this.mixBus);

      this.gravelSrc = ctx.createBufferSource();
      this.gravelSrc.buffer = this.pinkNoiseBuffer;
      this.gravelSrc.loop = true;

      this.gravelFilter = ctx.createBiquadFilter();
      this.gravelFilter.type = 'bandpass';
      this.gravelFilter.frequency.value = 960;
      this.gravelFilter.Q.value = 1.4;

      this.gravelGain = ctx.createGain();
      this.gravelGain.gain.value = 0.0001;
      this.gravelSrc.connect(this.gravelFilter).connect(this.gravelGain).connect(this.mixBus);

      this.splashSrc = ctx.createBufferSource();
      this.splashSrc.buffer = this.whiteNoiseBuffer;
      this.splashSrc.loop = true;

      this.splashBand = ctx.createBiquadFilter();
      this.splashBand.type = 'bandpass';
      this.splashBand.frequency.value = 1480;
      this.splashBand.Q.value = 0.9;

      this.splashLow = ctx.createBiquadFilter();
      this.splashLow.type = 'lowpass';
      this.splashLow.frequency.value = 3600;

      this.splashGain = ctx.createGain();
      this.splashGain.gain.value = 0.0001;
      this.splashSrc
        .connect(this.splashBand)
        .connect(this.splashLow)
        .connect(this.splashGain)
        .connect(this.mixBus);

      const now = ctx.currentTime;
      this.cylAOsc.start(now);
      this.cylBOsc.start(now);
      this.subThumpOsc.start(now);
      this.intakeOsc.start(now);
      this.lopeLfo.start(now);
      this.windSrc.start(now);
      this.gravelSrc.start(now);
      this.splashSrc.start(now);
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

  resume() {
    this.unlock();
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

  setBikeProfile(bikeId) {
    if (typeof bikeId === 'string' && BIKE_AUDIO_PROFILES[bikeId]) {
      this.profile = BIKE_AUDIO_PROFILES[bikeId];
    }
    return this.profile;
  }

  setTunnelMode(enabled) {
    const next = Boolean(enabled);
    this.tunnelMode = next;
    if (!this.ctx || !this.tunnelWetGain || !this.tunnelFilter) return this.tunnelMode;
    const now = this.ctx.currentTime;
    this.tunnelWetGain.gain.setTargetAtTime(next ? 0.48 : 0.0001, now, 0.14);
    this.tunnelFilter.frequency.setTargetAtTime(next ? 640 : 420, now, 0.16);
    return this.tunnelMode;
  }

  setWaterSplash(intensity = 0) {
    const lvl = clamp(Number(intensity) || 0, 0, 1);
    const prev = this.waterSplashLevel;
    this.waterSplashLevel = lvl;

    if (prev < 0.15 && lvl >= 0.28) {
      this.playSplashBurst(lvl);
    }

    if (!this.ctx || !this.splashGain || !this.splashBand) return lvl;
    const now = this.ctx.currentTime;
    this.splashBand.frequency.setTargetAtTime(980 + lvl * 1450, now, 0.04);
    this.splashGain.gain.setTargetAtTime(
      lvl > 0.02 && !this.muted && !this.paused ? Math.max(0.0001, lvl * 0.26) : 0.0001,
      now,
      0.045
    );
    return lvl;
  }

  playSplashBurst(intensity = 0.75) {
    if (!this.canPlaySfx() || !this.whiteNoiseBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastSplashBurstAt < 0.18) return;
    this.lastSplashBurstAt = now;

    const lvl = clamp(Number(intensity) || 0.75, 0.2, 1.25);
    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteNoiseBuffer;

    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1950, now);
    flt.frequency.exponentialRampToValueAtTime(620, now + 0.34);
    flt.Q.value = 1.1;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28 * lvl, now + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

    src.connect(flt).connect(g).connect(this.mixBus);
    src.start(now, Math.random() * 1.1, 0.42);
  }

  playIgnition(durationSec = 0.72) {
    if (!this.canPlaySfx() || !this.pinkNoiseBuffer) return;
    const now = this.ctx.currentTime;
    const dur = clamp(Number(durationSec) || 0.72, 0.4, 1.2);

    const keyClick = this.ctx.createOscillator();
    keyClick.type = 'square';
    keyClick.frequency.setValueAtTime(1850, now);
    keyClick.frequency.exponentialRampToValueAtTime(740, now + 0.025);
    const keyGain = this.ctx.createGain();
    keyGain.gain.setValueAtTime(0.09, now);
    keyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    keyClick.connect(keyGain).connect(this.mixBus);
    keyClick.start(now);
    keyClick.stop(now + 0.036);

    const crankStart = now + 0.04;
    const motor = this.ctx.createOscillator();
    motor.type = 'sawtooth';
    motor.frequency.setValueAtTime(182, crankStart);
    motor.frequency.linearRampToValueAtTime(238, crankStart + dur * 0.78);
    const motorFlt = this.ctx.createBiquadFilter();
    motorFlt.type = 'bandpass';
    motorFlt.frequency.value = 680;
    motorFlt.Q.value = 3.1;

    const motorGain = this.ctx.createGain();
    motorGain.gain.setValueAtTime(0.001, crankStart);
    const strokes = 3;
    const step = (dur * 0.74) / strokes;
    for (let i = 0; i < strokes; i += 1) {
      const t0 = crankStart + i * step;
      motorGain.gain.linearRampToValueAtTime(0.18, t0 + step * 0.34);
      motorGain.gain.linearRampToValueAtTime(0.055, t0 + step * 0.9);
    }
    motorGain.gain.exponentialRampToValueAtTime(0.0001, crankStart + dur * 0.85);
    motor.connect(motorFlt).connect(motorGain).connect(this.mixBus);
    motor.start(crankStart);
    motor.stop(crankStart + dur * 0.88);

    const catchAt = crankStart + dur * 0.68;
    const thump = this.ctx.createOscillator();
    thump.type = 'sawtooth';
    thump.frequency.setValueAtTime(42, catchAt);
    thump.frequency.exponentialRampToValueAtTime(92, catchAt + 0.14);
    thump.frequency.exponentialRampToValueAtTime(36, catchAt + 0.48);

    const thumpFlt = this.ctx.createBiquadFilter();
    thumpFlt.type = 'lowpass';
    thumpFlt.frequency.setValueAtTime(780, catchAt);
    thumpFlt.frequency.exponentialRampToValueAtTime(250, catchAt + 0.48);
    thumpFlt.Q.value = 2.4;

    const thumpGain = this.ctx.createGain();
    thumpGain.gain.setValueAtTime(0.001, catchAt);
    thumpGain.gain.linearRampToValueAtTime(0.32, catchAt + 0.055);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, catchAt + 0.52);

    thump.connect(thumpFlt).connect(thumpGain);
    thumpGain.connect(this.mixBus);
    thumpGain.connect(this.reverbInput);
    thump.start(catchAt);
    thump.stop(catchAt + 0.55);
  }

  playStarterCrank(durationSec = 0.72) {
    this.playIgnition(durationSec);
  }

  playEngineKill() {
    if (!this.canPlaySfx()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(46, now);
    osc.frequency.exponentialRampToValueAtTime(16, now + 0.3);
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(240, now);
    flt.frequency.exponentialRampToValueAtTime(75, now + 0.3);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
    osc.connect(flt).connect(g).connect(this.mixBus);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  playExhaustPop(intensity = 0.72) {
    if (!this.canPlaySfx() || !this.pinkNoiseBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastPopAt < 0.075) return;
    this.lastPopAt = now;

    const lvl = clamp(Number(intensity) || 0.72, 0.2, 1.25);
    const jitter = 0.86 + Math.random() * 0.28;

    const popOsc = this.ctx.createOscillator();
    popOsc.type = 'triangle';
    popOsc.frequency.setValueAtTime(148 * jitter, now);
    popOsc.frequency.exponentialRampToValueAtTime(36, now + 0.07);
    const popGain = this.ctx.createGain();
    popGain.gain.setValueAtTime(0.24 * lvl, now);
    popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.082);
    popOsc.connect(popGain);
    popGain.connect(this.mixBus);
    popGain.connect(this.reverbInput);
    popOsc.start(now);
    popOsc.stop(now + 0.09);

    const puffSrc = this.ctx.createBufferSource();
    puffSrc.buffer = this.pinkNoiseBuffer;
    const puffFlt = this.ctx.createBiquadFilter();
    puffFlt.type = 'bandpass';
    puffFlt.frequency.setValueAtTime(460 * jitter, now);
    puffFlt.frequency.exponentialRampToValueAtTime(155, now + 0.085);
    puffFlt.Q.value = 2.0;
    const puffGain = this.ctx.createGain();
    puffGain.gain.setValueAtTime(0.18 * lvl, now);
    puffGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    puffSrc.connect(puffFlt).connect(puffGain).connect(this.mixBus);
    puffSrc.start(now, Math.random() * 1.5, 0.11);
  }

  playGearShift(direction = 1) {
    if (!this.canPlaySfx()) return;
    const now = this.ctx.currentTime;
    const up = Number(direction) >= 0;

    const clunk = this.ctx.createOscillator();
    clunk.type = 'triangle';
    clunk.frequency.setValueAtTime(up ? 280 : 215, now);
    clunk.frequency.exponentialRampToValueAtTime(up ? 88 : 68, now + 0.048);
    const clunkGain = this.ctx.createGain();
    clunkGain.gain.setValueAtTime(0.18, now);
    clunkGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.056);
    clunk.connect(clunkGain).connect(this.mixBus);
    clunk.start(now);
    clunk.stop(now + 0.06);

    if (!up) {
      const blip = this.ctx.createOscillator();
      blip.type = 'sawtooth';
      blip.frequency.setValueAtTime(84, now + 0.015);
      blip.frequency.exponentialRampToValueAtTime(134, now + 0.08);
      blip.frequency.exponentialRampToValueAtTime(92, now + 0.16);
      const blipFlt = this.ctx.createBiquadFilter();
      blipFlt.type = 'lowpass';
      blipFlt.frequency.value = 540;
      const blipGain = this.ctx.createGain();
      blipGain.gain.setValueAtTime(0.095, now + 0.015);
      blipGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
      blip.connect(blipFlt).connect(blipGain).connect(this.mixBus);
      blip.start(now + 0.015);
      blip.stop(now + 0.18);
    }
  }

  playHorn(durationSec = 0.28, style = 'bike') {
    if (!this.canPlaySfx()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastHornAt < 0.16) return;
    this.lastHornAt = now;

    const dur = clamp(Number(durationSec) || 0.28, 0.12, 0.85);
    const tones = style === 'truck' ? [330, 415, 523] : [418, 524];

    for (let i = 0; i < tones.length; i += 1) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(tones[i], now);
      if (style === 'truck') {
        osc.frequency.setValueAtTime(tones[i] * 1.04, now + dur * 0.45);
      }

      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = tones[i] * 2.05;
      flt.Q.value = 2.8;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(style === 'truck' ? 0.11 : 0.145, now + 0.018);
      g.gain.setValueAtTime(style === 'truck' ? 0.1 : 0.13, now + dur - 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(flt).connect(g);
      g.connect(this.mixBus);
      g.connect(this.reverbInput);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    }
  }

  playRefuel() {
    if (!this.canPlaySfx()) return;
    const now = this.ctx.currentTime;

    const glug = this.ctx.createOscillator();
    glug.type = 'sine';
    glug.frequency.setValueAtTime(220, now);
    glug.frequency.exponentialRampToValueAtTime(340, now + 0.09);
    glug.frequency.exponentialRampToValueAtTime(250, now + 0.16);
    const glugG = this.ctx.createGain();
    glugG.gain.setValueAtTime(0.001, now);
    glugG.gain.linearRampToValueAtTime(0.14, now + 0.02);
    glugG.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    glug.connect(glugG).connect(this.mixBus);
    glug.start(now);
    glug.stop(now + 0.2);

    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < notes.length; i += 1) {
      const t = now + 0.09 + i * 0.065;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[i], t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.125, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(g).connect(this.mixBus);
      osc.start(t);
      osc.stop(t + 0.3);
    }
  }

  playLandmark() {
    if (!this.canPlaySfx()) return;
    const now = this.ctx.currentTime;
    const bowlNotes = [440, 554.37, 659.25, 880, 1318.5];

    for (let i = 0; i < bowlNotes.length; i += 1) {
      const t = now + i * 0.075;
      const osc = this.ctx.createOscillator();
      osc.type = i === bowlNotes.length - 1 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(bowlNotes[i], t);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(i === bowlNotes.length - 1 ? 0.08 : 0.13, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);

      osc.connect(g);
      g.connect(this.mixBus);
      g.connect(this.reverbInput);
      osc.start(t);
      osc.stop(t + 0.76);
    }
  }

  playCruiseChime(enabled = true) {
    if (!this.canPlaySfx()) return;
    const now = this.ctx.currentTime;
    const freqs = enabled ? [587.33, 880] : [783.99, 523.25];
    for (let i = 0; i < freqs.length; i += 1) {
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqs[i], t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.085, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(g).connect(this.mixBus);
      osc.start(t);
      osc.stop(t + 0.18);
    }
  }

  playLowFuelBeep() {
    if (!this.canPlaySfx()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastLowFuelAt < 1.2) return;
    this.lastLowFuelAt = now;

    for (let i = 0; i < 2; i += 1) {
      const t = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(980, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.06, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      osc.connect(g).connect(this.mixBus);
      osc.start(t);
      osc.stop(t + 0.085);
    }
  }

  playImpact(intensity = 0.8) {
    if (!this.canPlaySfx() || !this.pinkNoiseBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastImpactAt < 0.09) return;
    this.lastImpactAt = now;

    const lvl = clamp(Number(intensity) || 0.8, 0.2, 1.4);
    const thud = this.ctx.createOscillator();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(126, now);
    thud.frequency.exponentialRampToValueAtTime(32, now + 0.18);
    const thudGain = this.ctx.createGain();
    thudGain.gain.setValueAtTime(0.32 * lvl, now);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    thud.connect(thudGain).connect(this.mixBus);
    thud.start(now);
    thud.stop(now + 0.22);

    const scrape = this.ctx.createBufferSource();
    scrape.buffer = this.pinkNoiseBuffer;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1480, now);
    flt.frequency.exponentialRampToValueAtTime(420, now + 0.18);
    flt.Q.value = 1.9;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22 * lvl, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    scrape.connect(flt).connect(g).connect(this.mixBus);
    scrape.start(now, Math.random() * 1.4, 0.22);
  }

  updateEngine(stateOrRpm = {}, throttleArg, speedKmhArg, gearArg) {
    const params =
      stateOrRpm && typeof stateOrRpm === 'object'
        ? stateOrRpm
        : {
            rpm: stateOrRpm,
            throttle: throttleArg,
            speedKmh: speedKmhArg,
            gear: gearArg,
            engineRunning: true,
            active: true,
          };

    const {
      rpm,
      maxRpm = 8500,
      speedKmh = 0,
      throttle = 0,
      gear = 1,
      engineRunning = true,
      offRoad = 0,
      gravel = 0,
      slip = 0,
      waterSplash,
      inTunnel,
      altitudeM = 2052,
      camMode = 'chase',
      bikeId,
      active = true,
      paused: nextPaused = false,
      dt = 0.016,
    } = params;

    if (bikeId) {
      this.setBikeProfile(bikeId);
    }
    if (typeof inTunnel === 'boolean' && inTunnel !== this.tunnelMode) {
      this.setTunnelMode(inTunnel);
    }
    if (typeof waterSplash === 'number') {
      this.setWaterSplash(waterSplash);
    }

    const wantPaused = Boolean(nextPaused);
    if (wantPaused !== this.paused) {
      this.paused = wantPaused;
      this.syncMasterState();
    }

    if (!this.started || !this.ctx || this.muted || this.paused) return;
    const now = this.ctx.currentTime;

    if (!active) {
      this.engineGain.gain.setTargetAtTime(0.0001, now, 0.06);
      this.windGain.gain.setTargetAtTime(0.0001, now, 0.06);
      this.gravelGain.gain.setTargetAtTime(0.0001, now, 0.05);
      this.splashGain.gain.setTargetAtTime(0.0001, now, 0.05);
      return;
    }

    const speed = clamp(Number(speedKmh) || 0, 0, 240);
    const load = clamp(Number(throttle) || 0, 0, 1);
    const safeGear = clamp(Math.round(Number(gear) || 0), 0, 6);
    const capRpm = Math.max(4500, Number(maxRpm) || 8500);
    const running = Boolean(engineRunning);
    const altNorm = clamp(((Number(altitudeM) || 2052) - 2000) / 3600, 0, 1);

    let effectiveRpm = Number(rpm);
    if (!Number.isFinite(effectiveRpm)) {
      const gearTops = [0, 42, 72, 104, 134, 162, 192];
      if (safeGear === 0) {
        effectiveRpm = 1150 + load * (capRpm * 0.72);
      } else {
        const hi = gearTops[safeGear] || 180;
        const frac = clamp(speed / Math.max(24, hi), 0, 1.06);
        effectiveRpm = 1200 + frac * (capRpm - 1400) + load * 420;
      }
    }
    effectiveRpm = clamp(effectiveRpm, 0, capRpm * 1.08);
    const rpmNorm = clamp(effectiveRpm / capRpm, 0, 1.08);

    if (safeGear !== this.prevGear && this.prevGear > 0 && safeGear > 0 && running) {
      this.playGearShift(safeGear > this.prevGear ? 1 : -1);
    }
    this.prevGear = safeGear;

    if (running && this.prevThrottle > 0.34 && load < 0.08 && rpmNorm > 0.44) {
      this.decelBurbleTimer = 0.48;
      this.playExhaustPop(0.55 + rpmNorm * 0.45);
    } else if (this.decelBurbleTimer > 0) {
      this.decelBurbleTimer -= Math.max(0.008, Number(dt) || 0.016);
      if (running && load < 0.08 && rpmNorm > 0.34 && Math.random() < 0.085) {
        this.playExhaustPop(0.32 + rpmNorm * 0.34);
      }
    }
    this.prevThrottle = load;

    if (!running) {
      this.engineGain.gain.setTargetAtTime(0.0001, now, 0.07);
    } else {
      const prof = this.profile;
      const f0 = prof.baseFreq + rpmNorm * (prof.maxFreq - prof.baseFreq);
      this.cylAOsc.frequency.setTargetAtTime(f0, now, 0.028);
      this.cylBOsc.frequency.setTargetAtTime(f0 * prof.ratioB, now, 0.028);
      this.subThumpOsc.frequency.setTargetAtTime(f0 * 0.5, now, 0.03);
      this.intakeOsc.frequency.setTargetAtTime(f0 * (prof.cylinders === 1 ? 2.5 : 2.02), now, 0.028);

      const lopeRate = clamp(f0 * (prof.cylinders === 1 ? 0.38 : 0.32), 5.5, 26);
      this.lopeLfo.frequency.setTargetAtTime(lopeRate, now, 0.05);
      this.lopeDepth.gain.setTargetAtTime(Math.max(0.025, prof.lope - rpmNorm * 0.14), now, 0.06);

      const cockpitScale = camMode === 'cockpit' ? 0.85 : 1.0;
      const thinAirScale = 1 - altNorm * 0.08;
      const cutoff =
        (170 + rpmNorm * 1240 + load * 560) * prof.cutoffScale * cockpitScale * thinAirScale;
      this.exhaustFilter.frequency.setTargetAtTime(cutoff, now, 0.035);

      this.intakeFilter.frequency.setTargetAtTime(320 + rpmNorm * 1260 + load * 420, now, 0.04);
      this.intakeGain.gain.setTargetAtTime((0.035 + load * 0.17) * cockpitScale, now, 0.035);

      const targetGain = (0.15 + load * 0.12 + rpmNorm * 0.095) * cockpitScale;
      this.engineGain.gain.setTargetAtTime(Math.max(0.065, targetGain), now, 0.04);
    }

    const speedNorm = clamp(speed / 145, 0, 1.3);
    const windAmt = Math.pow(speedNorm, 1.48) * (1 + altNorm * 0.32);
    const helmetDamp = camMode === 'cockpit' ? 0.72 : 1.0;
    const tunnelWindDamp = this.tunnelMode ? 0.55 : 1.0;
    this.windBand.frequency.setTargetAtTime(260 + windAmt * 940 + altNorm * 140, now, 0.08);
    this.windLow.frequency.setTargetAtTime(camMode === 'cockpit' ? 1150 : 2100, now, 0.08);
    this.windGain.gain.setTargetAtTime(
      Math.max(0.0001, (0.012 * altNorm + windAmt * 0.145) * helmetDamp * tunnelWindDamp),
      now,
      0.08
    );

    const scrubAmt = clamp(Math.max(Number(offRoad) || 0, Number(gravel) || 0, (Number(slip) || 0) * 0.75), 0, 1);
    const moveFactor = clamp(speed / 22, 0, 1);
    if (scrubAmt > 0.04 && moveFactor > 0.08) {
      this.gravelFilter.frequency.setTargetAtTime(720 + speed * 5.6 + scrubAmt * 380, now, 0.05);
      this.gravelGain.gain.setTargetAtTime(scrubAmt * moveFactor * 0.18, now, 0.05);
    } else {
      this.gravelGain.gain.setTargetAtTime(0.0001, now, 0.06);
    }
  }

  dispose() {
    if (this.ctx) {
      const stopNode = (node) => {
        try {
          if (node && typeof node.stop === 'function') node.stop();
        } catch {}
      };
      stopNode(this.cylAOsc);
      stopNode(this.cylBOsc);
      stopNode(this.subThumpOsc);
      stopNode(this.intakeOsc);
      stopNode(this.lopeLfo);
      stopNode(this.windSrc);
      stopNode(this.gravelSrc);
      stopNode(this.splashSrc);
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.mixBus = null;
    this.reverbInput = null;
    this.tunnelConvolver = null;
    this.tunnelFilter = null;
    this.tunnelWetGain = null;
    this.compressor = null;
    this.masterGain = null;
    this.started = false;
  }
}

export function createLadakhAudio(initialMuted = false) {
  return new LadakhAudio(initialMuted);
}

export default LadakhAudio;
