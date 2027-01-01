function createPinkNoiseBuffer(audioCtx, durationSec = 2.6) {
  const length = Math.max(1, Math.floor(audioCtx.sampleRate * durationSec));
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.04;
    b1 = 0.96 * b1 + white * 0.14;
    b2 = 0.68 * b2 + white * 0.36;
    data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.22) * 0.95));
  }
  return buffer;
}

function createGravelNoiseBuffer(audioCtx, durationSec = 2.2) {
  const length = Math.max(1, Math.floor(audioCtx.sampleRate * durationSec));
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  let env = 0;
  for (let i = 0; i < length; i += 1) {
    const burst = Math.random() < 0.018 ? 0.55 + Math.random() * 0.95 : 0;
    env = Math.max(burst, env * 0.965);
    const grain = (Math.random() * 2 - 1) * (0.32 + env * 0.95);
    data[i] = Math.max(-1, Math.min(1, grain));
  }
  return buffer;
}

function createGtExhaustCurve(amount = 19) {
  const samples = 512;
  const curve = new Float32Array(samples);
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / samples - 1;
    const asym = x + 0.1 * x * x - 0.04 * x * x * x;
    curve[i] = ((3 + amount) * asym * 20 * deg) / (Math.PI + amount * Math.abs(asym));
  }
  return curve;
}

const ENGINE_PROFILES = Object.freeze({
  'rs6-avant': Object.freeze({
    baseHz: 29,
    spanHz: 118,
    bankRatio: 1.504,
    harmRatio: 2.01,
    subRatio: 0.5,
    cutoffBase: 210,
    cutoffSpan: 1580,
    turboScale: 1.05,
    lopeBase: 14,
  }),
  'apex-gtr': Object.freeze({
    baseHz: 34,
    spanHz: 146,
    bankRatio: 1.498,
    harmRatio: 2.502,
    subRatio: 0.5,
    cutoffBase: 240,
    cutoffSpan: 1850,
    turboScale: 1.25,
    lopeBase: 16,
  }),
  'v10-huracan': Object.freeze({
    baseHz: 42,
    spanHz: 188,
    bankRatio: 1.252,
    harmRatio: 2.505,
    subRatio: 0.5,
    cutoffBase: 290,
    cutoffSpan: 2240,
    turboScale: 0.45,
    lopeBase: 22,
  }),
  'rally-evo': Object.freeze({
    baseHz: 36,
    spanHz: 148,
    bankRatio: 1.335,
    harmRatio: 2.005,
    subRatio: 0.5,
    cutoffBase: 225,
    cutoffSpan: 1680,
    turboScale: 1.38,
    lopeBase: 18,
  }),
  'highland-4x4': Object.freeze({
    baseHz: 24,
    spanHz: 94,
    bankRatio: 1.512,
    harmRatio: 1.99,
    subRatio: 0.5,
    cutoffBase: 175,
    cutoffSpan: 1220,
    turboScale: 0.82,
    lopeBase: 11,
  }),
  v8: Object.freeze({
    baseHz: 29,
    spanHz: 118,
    bankRatio: 1.504,
    harmRatio: 2.01,
    subRatio: 0.5,
    cutoffBase: 210,
    cutoffSpan: 1580,
    turboScale: 1.05,
    lopeBase: 14,
  }),
  flat6: Object.freeze({
    baseHz: 35,
    spanHz: 152,
    bankRatio: 1.498,
    harmRatio: 2.5,
    subRatio: 0.5,
    cutoffBase: 245,
    cutoffSpan: 1880,
    turboScale: 1.15,
    lopeBase: 17,
  }),
});

function resolveEngineProfile(carId, engineType) {
  if (typeof carId === 'string' && ENGINE_PROFILES[carId]) {
    return ENGINE_PROFILES[carId];
  }
  if (typeof engineType === 'string' && ENGINE_PROFILES[engineType]) {
    return ENGINE_PROFILES[engineType];
  }
  return ENGINE_PROFILES['rs6-avant'];
}

export function createHorizonAudio(initialMuted = false) {
  let ctx = null;
  let mixBus = null;
  let compressor = null;
  let masterGain = null;
  let pinkNoiseBuffer = null;
  let gravelNoiseBuffer = null;
  let exhaustCurve = null;

  let bankAOsc = null;
  let bankBOsc = null;
  let subOsc = null;
  let harmOsc = null;
  let rumbleLfo = null;
  let rumbleDepth = null;
  let exhaustShaper = null;
  let exhaustFilter = null;
  let intakeFilter = null;
  let intakeGain = null;
  let engineGain = null;

  let turboOsc = null;
  let turboFilter = null;
  let turboGain = null;

  let windSrc = null;
  let windBand = null;
  let windGain = null;

  let tireOscA = null;
  let tireOscB = null;
  let tireFilter = null;
  let tireOscGain = null;
  let tireNoiseSrc = null;
  let tireNoiseFilter = null;
  let tireNoiseGain = null;

  let waterSrc = null;
  let waterBand = null;
  let waterLow = null;
  let waterGain = null;

  let gravelSrc = null;
  let gravelFilter = null;
  let gravelGain = null;

  let muted = Boolean(initialMuted);
  let paused = false;
  let started = false;
  let prevThrottle = 0;
  let prevGear = 1;
  let prevWaterDepth = 0;
  let boostPressure = 0;
  let lastFlutterAt = -10;
  let lastCrackleAt = -10;
  let lastSplashAt = -10;
  let lastHornAt = -10;
  let lastImpactAt = -10;
  let lastSpeedTrapAt = -10;
  let lastScreechAt = -10;
  let overrunTimer = 0;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended' && !muted && !paused) {
        ctx.resume().catch(() => {});
      }
      return true;
    }

    const AudioCtx =
      typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AudioCtx) return false;

    try {
      ctx = new AudioCtx();
      pinkNoiseBuffer = createPinkNoiseBuffer(ctx, 2.6);
      gravelNoiseBuffer = createGravelNoiseBuffer(ctx, 2.2);
      exhaustCurve = createGtExhaustCurve(19);

      mixBus = ctx.createGain();
      mixBus.gain.value = 1.0;

      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -12;
      compressor.knee.value = 15;
      compressor.ratio.value = 5.5;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.14;

      masterGain = ctx.createGain();
      masterGain.gain.value = muted || paused ? 0.0001 : 0.48;

      mixBus.connect(compressor).connect(masterGain).connect(ctx.destination);

      bankAOsc = ctx.createOscillator();
      bankAOsc.type = 'sawtooth';
      bankAOsc.frequency.value = 34;

      bankBOsc = ctx.createOscillator();
      bankBOsc.type = 'sawtooth';
      bankBOsc.frequency.value = 51;

      subOsc = ctx.createOscillator();
      subOsc.type = 'triangle';
      subOsc.frequency.value = 17;

      harmOsc = ctx.createOscillator();
      harmOsc.type = 'sawtooth';
      harmOsc.frequency.value = 68;

      const bankAGain = ctx.createGain();
      bankAGain.gain.value = 0.36;
      const bankBGain = ctx.createGain();
      bankBGain.gain.value = 0.3;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.46;

      rumbleLfo = ctx.createOscillator();
      rumbleLfo.type = 'sine';
      rumbleLfo.frequency.value = 14;
      rumbleDepth = ctx.createGain();
      rumbleDepth.gain.value = 0.09;

      intakeFilter = ctx.createBiquadFilter();
      intakeFilter.type = 'bandpass';
      intakeFilter.frequency.value = 520;
      intakeFilter.Q.value = 2.1;

      intakeGain = ctx.createGain();
      intakeGain.gain.value = 0.07;

      exhaustShaper = ctx.createWaveShaper();
      exhaustShaper.curve = exhaustCurve;
      exhaustShaper.oversample = '2x';

      exhaustFilter = ctx.createBiquadFilter();
      exhaustFilter.type = 'lowpass';
      exhaustFilter.frequency.value = 260;
      exhaustFilter.Q.value = 2.2;

      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0001;

      bankAOsc.connect(bankAGain).connect(exhaustShaper);
      bankBOsc.connect(bankBGain).connect(exhaustShaper);
      rumbleLfo.connect(rumbleDepth).connect(bankBGain.gain);
      subOsc.connect(subGain).connect(exhaustFilter);
      harmOsc.connect(intakeFilter).connect(intakeGain).connect(exhaustShaper);
      exhaustShaper.connect(exhaustFilter).connect(engineGain).connect(mixBus);

      turboOsc = ctx.createOscillator();
      turboOsc.type = 'sine';
      turboOsc.frequency.value = 1650;
      turboFilter = ctx.createBiquadFilter();
      turboFilter.type = 'bandpass';
      turboFilter.frequency.value = 2400;
      turboFilter.Q.value = 3.5;
      turboGain = ctx.createGain();
      turboGain.gain.value = 0.0001;
      turboOsc.connect(turboFilter).connect(turboGain).connect(mixBus);

      windSrc = ctx.createBufferSource();
      windSrc.buffer = pinkNoiseBuffer;
      windSrc.loop = true;
      windBand = ctx.createBiquadFilter();
      windBand.type = 'bandpass';
      windBand.frequency.value = 460;
      windBand.Q.value = 0.8;
      windGain = ctx.createGain();
      windGain.gain.value = 0.0001;
      windSrc.connect(windBand).connect(windGain).connect(mixBus);

      tireOscA = ctx.createOscillator();
      tireOscA.type = 'triangle';
      tireOscA.frequency.value = 880;
      tireOscB = ctx.createOscillator();
      tireOscB.type = 'sawtooth';
      tireOscB.frequency.value = 1280;
      tireFilter = ctx.createBiquadFilter();
      tireFilter.type = 'bandpass';
      tireFilter.frequency.value = 1380;
      tireFilter.Q.value = 4.6;
      tireOscGain = ctx.createGain();
      tireOscGain.gain.value = 0.0001;
      const tireOscBMix = ctx.createGain();
      tireOscBMix.gain.value = 0.42;
      tireOscA.connect(tireFilter);
      tireOscB.connect(tireOscBMix).connect(tireFilter);
      tireFilter.connect(tireOscGain).connect(mixBus);

      tireNoiseSrc = ctx.createBufferSource();
      tireNoiseSrc.buffer = pinkNoiseBuffer;
      tireNoiseSrc.loop = true;
      tireNoiseFilter = ctx.createBiquadFilter();
      tireNoiseFilter.type = 'bandpass';
      tireNoiseFilter.frequency.value = 1720;
      tireNoiseFilter.Q.value = 2.4;
      tireNoiseGain = ctx.createGain();
      tireNoiseGain.gain.value = 0.0001;
      tireNoiseSrc.connect(tireNoiseFilter).connect(tireNoiseGain).connect(mixBus);

      waterSrc = ctx.createBufferSource();
      waterSrc.buffer = pinkNoiseBuffer;
      waterSrc.loop = true;
      waterBand = ctx.createBiquadFilter();
      waterBand.type = 'bandpass';
      waterBand.frequency.value = 640;
      waterBand.Q.value = 0.72;
      waterLow = ctx.createBiquadFilter();
      waterLow.type = 'lowpass';
      waterLow.frequency.value = 2400;
      waterGain = ctx.createGain();
      waterGain.gain.value = 0.0001;
      waterSrc.connect(waterBand).connect(waterLow).connect(waterGain).connect(mixBus);

      gravelSrc = ctx.createBufferSource();
      gravelSrc.buffer = gravelNoiseBuffer;
      gravelSrc.loop = true;
      gravelFilter = ctx.createBiquadFilter();
      gravelFilter.type = 'bandpass';
      gravelFilter.frequency.value = 980;
      gravelFilter.Q.value = 1.4;
      gravelGain = ctx.createGain();
      gravelGain.gain.value = 0.0001;
      gravelSrc.connect(gravelFilter).connect(gravelGain).connect(mixBus);

      const now = ctx.currentTime;
      bankAOsc.start(now);
      bankBOsc.start(now);
      subOsc.start(now);
      harmOsc.start(now);
      rumbleLfo.start(now);
      turboOsc.start(now);
      windSrc.start(now);
      tireOscA.start(now);
      tireOscB.start(now);
      tireNoiseSrc.start(now);
      waterSrc.start(now);
      gravelSrc.start(now);
      started = true;

      if (ctx.state === 'suspended' && !muted && !paused) {
        ctx.resume().catch(() => {});
      }
      return true;
    } catch {
      ctx = null;
      started = false;
      return false;
    }
  }

  function syncMasterState() {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    const silent = muted || paused;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(silent ? 0.0001 : 0.48, now, 0.03);
    if (silent && ctx.state === 'running') {
      ctx.suspend().catch(() => {});
    } else if (!silent && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function canPlaySfx() {
    if (muted || paused) return false;
    return ensureContext() && Boolean(ctx && mixBus);
  }

  function unlock() {
    ensureContext();
    syncMasterState();
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    syncMasterState();
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function setPaused(nextPaused) {
    paused = Boolean(nextPaused);
    syncMasterState();
    return paused;
  }

  function playTurboFlutter(intensity = 0.85) {
    if (!canPlaySfx() || !pinkNoiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastFlutterAt < 0.14) return;
    lastFlutterAt = now;

    const lvl = Math.max(0.25, Math.min(1.3, Number(intensity) || 0.85));
    const pulses = 4;
    const step = 0.064;
    const total = pulses * step + 0.05;

    const airSrc = ctx.createBufferSource();
    airSrc.buffer = pinkNoiseBuffer;
    const airFlt = ctx.createBiquadFilter();
    airFlt.type = 'bandpass';
    airFlt.frequency.setValueAtTime(2450, now);
    airFlt.frequency.exponentialRampToValueAtTime(1120, now + total);
    airFlt.Q.value = 5.4;

    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.0001, now);
    for (let i = 0; i < pulses; i += 1) {
      const t0 = now + i * step;
      const decay = 1 - i * 0.2;
      airGain.gain.linearRampToValueAtTime(0.14 * lvl * decay, t0 + 0.015);
      airGain.gain.exponentialRampToValueAtTime(0.006, t0 + step * 0.88);
    }
    airGain.gain.exponentialRampToValueAtTime(0.0001, now + total);
    airSrc.connect(airFlt).connect(airGain).connect(mixBus);
    airSrc.start(now, Math.random() * 1.4, total + 0.02);

    const chirpOsc = ctx.createOscillator();
    chirpOsc.type = 'sine';
    chirpOsc.frequency.setValueAtTime(2880, now);
    chirpOsc.frequency.exponentialRampToValueAtTime(1340, now + total);
    const chirpGain = ctx.createGain();
    chirpGain.gain.setValueAtTime(0.0001, now);
    for (let i = 0; i < pulses; i += 1) {
      const t0 = now + i * step;
      const decay = 1 - i * 0.22;
      chirpGain.gain.linearRampToValueAtTime(0.048 * lvl * decay, t0 + 0.012);
      chirpGain.gain.exponentialRampToValueAtTime(0.002, t0 + step * 0.82);
    }
    chirpGain.gain.exponentialRampToValueAtTime(0.0001, now + total);
    chirpOsc.connect(chirpGain).connect(mixBus);
    chirpOsc.start(now);
    chirpOsc.stop(now + total + 0.02);
  }

  function playExhaustCrackle(intensity = 0.7) {
    if (!canPlaySfx() || !pinkNoiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastCrackleAt < 0.06) return;
    lastCrackleAt = now;

    const lvl = Math.max(0.2, Math.min(1.25, Number(intensity) || 0.7));
    const jitter = 0.84 + Math.random() * 0.34;

    const thump = ctx.createOscillator();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(175 * jitter, now);
    thump.frequency.exponentialRampToValueAtTime(44, now + 0.06);
    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.2 * lvl, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    thump.connect(thumpGain).connect(mixBus);
    thump.start(now);
    thump.stop(now + 0.08);

    const crack = ctx.createBufferSource();
    crack.buffer = pinkNoiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(640 * jitter, now);
    flt.frequency.exponentialRampToValueAtTime(210, now + 0.075);
    flt.Q.value = 2.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16 * lvl, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.082);
    crack.connect(flt).connect(g).connect(mixBus);
    crack.start(now, Math.random() * 1.5, 0.09);
  }

  function playGearShift(direction = 1, intensity = 0.85) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const up = Number(direction) >= 0;
    const lvl = Math.max(0.3, Math.min(1.2, Number(intensity) || 0.85));

    const bark = ctx.createOscillator();
    bark.type = 'triangle';
    bark.frequency.setValueAtTime(up ? 210 : 165, now);
    bark.frequency.exponentialRampToValueAtTime(up ? 64 : 52, now + 0.055);
    const barkGain = ctx.createGain();
    barkGain.gain.setValueAtTime(0.2 * lvl, now);
    barkGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    bark.connect(barkGain).connect(mixBus);
    bark.start(now);
    bark.stop(now + 0.07);

    if (up) {
      playExhaustCrackle(0.55 * lvl);
      if (boostPressure > 0.32 || lvl >= 0.7) {
        playTurboFlutter(0.75 * lvl);
      }
    } else {
      const blip = ctx.createOscillator();
      blip.type = 'sawtooth';
      blip.frequency.setValueAtTime(86, now + 0.012);
      blip.frequency.exponentialRampToValueAtTime(156, now + 0.075);
      blip.frequency.exponentialRampToValueAtTime(102, now + 0.165);
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 680;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11 * lvl, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.175);
      blip.connect(flt).connect(g).connect(mixBus);
      blip.start(now + 0.012);
      blip.stop(now + 0.185);
    }
  }

  function playHandbrakeScreech(intensity = 0.85) {
    if (!canPlaySfx() || !pinkNoiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastScreechAt < 0.12) return;
    lastScreechAt = now;

    const lvl = Math.max(0.25, Math.min(1.25, Number(intensity) || 0.85));
    const freqs = [960, 1340];
    for (let i = 0; i < freqs.length; i += 1) {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freqs[i], now);
      osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.78, now + 0.24);
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = freqs[i] * 1.08;
      flt.Q.value = 5.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime((i === 0 ? 0.12 : 0.06) * lvl, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      osc.connect(flt).connect(g).connect(mixBus);
      osc.start(now);
      osc.stop(now + 0.28);
    }
  }

  function playWaterSplash(intensity = 1.0) {
    if (!canPlaySfx() || !pinkNoiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastSplashAt < 0.18) return;
    lastSplashAt = now;

    const lvl = Math.max(0.25, Math.min(1.4, Number(intensity) || 1.0));

    const hydroThump = ctx.createOscillator();
    hydroThump.type = 'sine';
    hydroThump.frequency.setValueAtTime(145, now);
    hydroThump.frequency.exponentialRampToValueAtTime(38, now + 0.22);
    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.26 * lvl, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    hydroThump.connect(thumpGain).connect(mixBus);
    hydroThump.start(now);
    hydroThump.stop(now + 0.27);

    const waveSrc = ctx.createBufferSource();
    waveSrc.buffer = pinkNoiseBuffer;
    const waveFlt = ctx.createBiquadFilter();
    waveFlt.type = 'bandpass';
    waveFlt.frequency.setValueAtTime(420, now);
    waveFlt.frequency.exponentialRampToValueAtTime(1920, now + 0.18);
    waveFlt.frequency.exponentialRampToValueAtTime(520, now + 0.72);
    waveFlt.Q.value = 0.85;
    const waveGain = ctx.createGain();
    waveGain.gain.setValueAtTime(0.001, now);
    waveGain.gain.linearRampToValueAtTime(0.32 * lvl, now + 0.055);
    waveGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.76);
    waveSrc.connect(waveFlt).connect(waveGain).connect(mixBus);
    waveSrc.start(now, Math.random() * 1.1, 0.8);

    const spraySrc = ctx.createBufferSource();
    spraySrc.buffer = pinkNoiseBuffer;
    const sprayFlt = ctx.createBiquadFilter();
    sprayFlt.type = 'highpass';
    sprayFlt.frequency.setValueAtTime(2200, now + 0.04);
    const sprayGain = ctx.createGain();
    sprayGain.gain.setValueAtTime(0.001, now + 0.04);
    sprayGain.gain.linearRampToValueAtTime(0.14 * lvl, now + 0.14);
    sprayGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
    spraySrc.connect(sprayFlt).connect(sprayGain).connect(mixBus);
    spraySrc.start(now + 0.04, Math.random() * 1.2, 0.66);
  }

  function playHorn(durationSec = 0.28) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    if (now - lastHornAt < 0.18) return;
    lastHornAt = now;

    const dur = Math.max(0.12, Math.min(0.65, Number(durationSec) || 0.28));
    const tones = [392, 494];
    for (let i = 0; i < tones.length; i += 1) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(tones[i], now);
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = tones[i] * 2.15;
      flt.Q.value = 2.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.15, now + 0.018);
      g.gain.setValueAtTime(0.14, now + dur - 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(flt).connect(g).connect(mixBus);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }
  }

  function playSkillTick(multiplier = 1) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const pitchBoost = Math.min(1.6, 1 + Math.max(0, Number(multiplier) - 1) * 0.12);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(523.25 * pitchBoost, now);
    osc.frequency.exponentialRampToValueAtTime(783.99 * pitchBoost, now + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g).connect(mixBus);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  function playSkillBank(multiplier = 1) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const big = Number(multiplier) >= 3;
    const notes = big
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
      : [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < notes.length; i += 1) {
      const t = now + i * 0.052;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[i], t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (i === notes.length - 1 ? 0.44 : 0.22));
      osc.connect(g).connect(mixBus);
      osc.start(t);
      osc.stop(t + 0.48);
    }
  }

  function playSkillBreak() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(82, now + 0.24);
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 520;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.13, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    osc.connect(flt).connect(g).connect(mixBus);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  function playSpeedTrap(isRecord = false) {
    if (!canPlaySfx() || !pinkNoiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastSpeedTrapAt < 0.25) return;
    lastSpeedTrapAt = now;

    const whoosh = ctx.createBufferSource();
    whoosh.buffer = pinkNoiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(280, now);
    flt.frequency.exponentialRampToValueAtTime(2600, now + 0.14);
    flt.frequency.exponentialRampToValueAtTime(340, now + 0.44);
    flt.Q.value = 1.6;
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.001, now);
    wg.gain.linearRampToValueAtTime(0.24, now + 0.13);
    wg.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);
    whoosh.connect(flt).connect(wg).connect(mixBus);
    whoosh.start(now, Math.random() * 1.1, 0.5);

    const flashNotes = isRecord ? [880, 1174.66, 1567.98] : [783.99, 1046.5];
    for (let i = 0; i < flashNotes.length; i += 1) {
      const t = now + 0.08 + i * 0.06;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(flashNotes[i], t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      osc.connect(g).connect(mixBus);
      osc.start(t);
      osc.stop(t + 0.28);
    }
  }

  function playBoostBurst() {
    if (!canPlaySfx() || !pinkNoiseBuffer) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.28);
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(540, now);
    flt.frequency.exponentialRampToValueAtTime(2200, now + 0.28);
    flt.Q.value = 1.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    osc.connect(flt).connect(g).connect(mixBus);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  function playCheckpointChime(isFinish = false) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const notes = isFinish
      ? [523.25, 659.25, 783.99, 1046.5]
      : [587.33, 880.0];
    for (let i = 0; i < notes.length; i += 1) {
      const t = now + i * 0.08;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[i], t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (isFinish && i === notes.length - 1 ? 0.5 : 0.22));
      osc.connect(g).connect(mixBus);
      osc.start(t);
      osc.stop(t + 0.54);
    }
  }

  function playCountdownBeep(step = 3) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const isGo = step === 'go' || step === 0;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(isGo ? 0.16 : 0.12, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (isGo ? 0.32 : 0.16));
    osc.connect(g).connect(mixBus);
    osc.start(now);
    osc.stop(now + (isGo ? 0.34 : 0.18));
  }

  function playImpact(intensity = 0.8) {
    if (!canPlaySfx() || !pinkNoiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastImpactAt < 0.09) return;
    lastImpactAt = now;

    const lvl = Math.max(0.2, Math.min(1.4, Number(intensity) || 0.8));
    const thud = ctx.createOscillator();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(124, now);
    thud.frequency.exponentialRampToValueAtTime(32, now + 0.19);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.32 * lvl, now);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);
    thud.connect(tg).connect(mixBus);
    thud.start(now);
    thud.stop(now + 0.23);

    const crunch = ctx.createBufferSource();
    crunch.buffer = pinkNoiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1480, now);
    flt.frequency.exponentialRampToValueAtTime(360, now + 0.18);
    flt.Q.value = 1.9;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.22 * lvl, now);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    crunch.connect(flt).connect(cg).connect(mixBus);
    crunch.start(now, Math.random() * 1.4, 0.22);
  }

  function playUiClick() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.032);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
    osc.connect(g).connect(mixBus);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  function updateEngine({
    rpm,
    maxRpm = 8000,
    speedKmh = 0,
    throttle = 0,
    brake = 0,
    boost = 0,
    handbrake = false,
    gear = 1,
    driftSlip = 0,
    waterDepth = 0,
    offRoad = 0,
    surface = 'tarmac',
    carId = 'rs6-avant',
    engineType = 'v8',
    camMode = 'chase',
    active = false,
    paused: nextPaused = false,
    dt = 0.016,
  } = {}) {
    const wantPaused = Boolean(nextPaused);
    if (wantPaused !== paused) {
      paused = wantPaused;
      syncMasterState();
    }

    if (!started || !ctx || muted || paused) return;
    const now = ctx.currentTime;

    if (!active) {
      engineGain.gain.setTargetAtTime(0.0001, now, 0.06);
      turboGain.gain.setTargetAtTime(0.0001, now, 0.06);
      windGain.gain.setTargetAtTime(0.0001, now, 0.06);
      tireOscGain.gain.setTargetAtTime(0.0001, now, 0.05);
      tireNoiseGain.gain.setTargetAtTime(0.0001, now, 0.05);
      waterGain.gain.setTargetAtTime(0.0001, now, 0.06);
      gravelGain.gain.setTargetAtTime(0.0001, now, 0.05);
      return;
    }

    const profile = resolveEngineProfile(carId, engineType);
    const stepDt = Math.max(0.008, Math.min(0.1, Number(dt) || 0.016));
    const speed = Math.max(0, Math.min(360, Number(speedKmh) || 0));
    const load = Math.max(0, Math.min(1, Number(throttle) || 0));
    const boostAmt = Math.max(0, Math.min(1, Number(boost) || 0));
    const brakeAmt = Math.max(0, Math.min(1, Number(brake) || 0));
    const safeGear = Math.max(-1, Math.min(6, Math.round(Number(gear) || 0)));
    const capRpm = Math.max(5500, Number(maxRpm) || 8000);

    let effectiveRpm = Number(rpm);
    if (!Number.isFinite(effectiveRpm)) {
      const gearCeil = [70, 118, 168, 220, 274, 332];
      if (safeGear <= 0) {
        effectiveRpm = 950 + load * (capRpm * 0.72) + speed * 26;
      } else {
        const hi = gearCeil[safeGear - 1] || 320;
        const lo = safeGear === 1 ? 0 : (gearCeil[safeGear - 2] || 0) * 0.52;
        const frac = Math.max(0, Math.min(1.06, (speed - lo) / Math.max(36, hi - lo)));
        effectiveRpm = 1050 + frac * (capRpm - 1200) + load * 420 + boostAmt * 550;
      }
    }
    effectiveRpm = Math.max(700, Math.min(capRpm * 1.08, effectiveRpm));
    const rpmNorm = Math.max(0, Math.min(1.08, effectiveRpm / capRpm));

    const targetBoost = Math.min(1, load * rpmNorm * 1.1 + boostAmt * 0.65);
    boostPressure += (targetBoost - boostPressure) * Math.min(1, stepDt * 6.5);

    if (safeGear !== prevGear && prevGear > 0 && safeGear > 0) {
      playGearShift(safeGear > prevGear ? 1 : -1, 0.55 + boostPressure * 0.55);
    }
    prevGear = safeGear;

    if (prevThrottle > 0.42 && load < 0.08 && rpmNorm > 0.46) {
      overrunTimer = 0.45;
      if (boostPressure > 0.42 && profile.turboScale > 0.6) {
        playTurboFlutter(0.55 + boostPressure * 0.55);
      }
      playExhaustCrackle(0.45 + rpmNorm * 0.48);
    } else if (overrunTimer > 0) {
      overrunTimer -= stepDt;
      if (load < 0.08 && rpmNorm > 0.34 && Math.random() < 0.08) {
        playExhaustCrackle(0.32 + rpmNorm * 0.36);
      }
    }
    prevThrottle = load;

    const f0 = profile.baseHz + rpmNorm * profile.spanHz + boostAmt * 12;
    bankAOsc.frequency.setTargetAtTime(f0, now, 0.026);
    bankBOsc.frequency.setTargetAtTime(f0 * profile.bankRatio, now, 0.026);
    subOsc.frequency.setTargetAtTime(f0 * profile.subRatio, now, 0.028);
    harmOsc.frequency.setTargetAtTime(f0 * profile.harmRatio, now, 0.026);

    rumbleLfo.frequency.setTargetAtTime(
      Math.max(7, Math.min(34, profile.lopeBase + rpmNorm * 12)),
      now,
      0.05
    );
    rumbleDepth.gain.setTargetAtTime(Math.max(0.02, 0.12 - rpmNorm * 0.08), now, 0.05);

    const hoodScale = camMode === 'hood' ? 0.92 : 1.0;
    const cutoff =
      (profile.cutoffBase + rpmNorm * profile.cutoffSpan + load * 640 + boostAmt * 420) * hoodScale;
    exhaustFilter.frequency.setTargetAtTime(cutoff, now, 0.032);
    intakeFilter.frequency.setTargetAtTime(380 + rpmNorm * 1550 + load * 480, now, 0.036);
    intakeGain.gain.setTargetAtTime((0.035 + load * 0.17 + boostAmt * 0.08) * hoodScale, now, 0.035);

    const targetEngineGain = (0.145 + load * 0.105 + rpmNorm * 0.095 + boostAmt * 0.04) * hoodScale;
    engineGain.gain.setTargetAtTime(Math.max(0.06, targetEngineGain), now, 0.04);

    const turboSpool = Math.max(0, boostPressure - 0.18) * profile.turboScale;
    turboOsc.frequency.setTargetAtTime(1550 + rpmNorm * 2250 + boostAmt * 900, now, 0.045);
    turboFilter.frequency.setTargetAtTime(1950 + rpmNorm * 2100 + boostAmt * 800, now, 0.045);
    turboGain.gain.setTargetAtTime(Math.max(0.0001, Math.min(0.085, turboSpool * 0.062)), now, 0.05);

    const speedNorm = Math.min(1.25, speed / 220);
    const windAmt = Math.pow(speedNorm, 1.55);
    windBand.frequency.setTargetAtTime(290 + windAmt * 1120, now, 0.08);
    windGain.gain.setTargetAtTime(Math.max(0.0001, windAmt * 0.145), now, 0.08);

    const moveFactor = Math.min(1, speed / 24);
    const water = Math.max(0, Math.min(1, Number(waterDepth) || (surface === 'water' ? 0.75 : 0)));
    const gravel = Math.max(
      0,
      Math.min(1, Number(offRoad) || (surface === 'gravel' || surface === 'grass' ? 0.8 : 0))
    );
    const rawSlip = Math.max(0, Math.min(1, Number(driftSlip) || 0));
    const hbFactor = handbrake && speed > 18 ? 0.65 : 0;
    const slip = Math.min(1, Math.max(rawSlip, hbFactor + brakeAmt * rawSlip * 0.35));

    if (water > 0.18 && prevWaterDepth <= 0.14 && speed > 22) {
      playWaterSplash(Math.min(1.35, 0.45 + (speed / 120) * 0.9));
    }
    prevWaterDepth = water;

    if (water > 0.05 && moveFactor > 0.08) {
      waterBand.frequency.setTargetAtTime(420 + speed * 5.8 + water * 320, now, 0.05);
      waterLow.frequency.setTargetAtTime(1600 + speed * 11, now, 0.05);
      waterGain.gain.setTargetAtTime(Math.min(0.28, water * moveFactor * (0.14 + speedNorm * 0.22)), now, 0.05);
    } else {
      waterGain.gain.setTargetAtTime(0.0001, now, 0.08);
    }

    if (gravel > 0.06 && water < 0.2 && moveFactor > 0.08) {
      gravelFilter.frequency.setTargetAtTime(720 + speed * 5.6, now, 0.05);
      gravelGain.gain.setTargetAtTime(Math.min(0.22, gravel * moveFactor * 0.18), now, 0.05);
    } else {
      gravelGain.gain.setTargetAtTime(0.0001, now, 0.06);
    }

    const dryGripSurface = gravel < 0.38 && water < 0.2;
    if (slip > 0.15 && dryGripSurface && moveFactor > 0.15) {
      const screech = Math.min(1, (slip - 0.12) / 0.88) * moveFactor;
      const baseSqueal = 780 + screech * 420 + speedNorm * 190 + (handbrake ? 110 : 0);
      tireOscA.frequency.setTargetAtTime(baseSqueal, now, 0.035);
      tireOscB.frequency.setTargetAtTime(baseSqueal * 1.385, now, 0.035);
      tireFilter.frequency.setTargetAtTime(1180 + screech * 680, now, 0.035);
      tireOscGain.gain.setTargetAtTime(screech * (handbrake ? 0.115 : 0.082), now, 0.035);
      tireNoiseFilter.frequency.setTargetAtTime(1580 + screech * 860, now, 0.04);
      tireNoiseGain.gain.setTargetAtTime(screech * (handbrake ? 0.13 : 0.095), now, 0.04);
    } else {
      tireOscGain.gain.setTargetAtTime(0.0001, now, 0.055);
      tireNoiseGain.gain.setTargetAtTime(0.0001, now, 0.055);
    }
  }

  function dispose() {
    if (ctx) {
      const stopNode = (node) => {
        try {
          if (node && typeof node.stop === 'function') node.stop();
        } catch {
          return;
        }
      };
      stopNode(bankAOsc);
      stopNode(bankBOsc);
      stopNode(subOsc);
      stopNode(harmOsc);
      stopNode(rumbleLfo);
      stopNode(turboOsc);
      stopNode(windSrc);
      stopNode(tireOscA);
      stopNode(tireOscB);
      stopNode(tireNoiseSrc);
      stopNode(waterSrc);
      stopNode(gravelSrc);
      ctx.close().catch(() => {});
      ctx = null;
    }
    mixBus = null;
    compressor = null;
    masterGain = null;
    pinkNoiseBuffer = null;
    gravelNoiseBuffer = null;
    exhaustCurve = null;
    bankAOsc = null;
    bankBOsc = null;
    subOsc = null;
    harmOsc = null;
    rumbleLfo = null;
    rumbleDepth = null;
    exhaustShaper = null;
    exhaustFilter = null;
    intakeFilter = null;
    intakeGain = null;
    engineGain = null;
    turboOsc = null;
    turboFilter = null;
    turboGain = null;
    windSrc = null;
    windBand = null;
    windGain = null;
    tireOscA = null;
    tireOscB = null;
    tireFilter = null;
    tireOscGain = null;
    tireNoiseSrc = null;
    tireNoiseFilter = null;
    tireNoiseGain = null;
    waterSrc = null;
    waterBand = null;
    waterLow = null;
    waterGain = null;
    gravelSrc = null;
    gravelFilter = null;
    gravelGain = null;
    started = false;
  }

  return {
    unlock,
    setMuted,
    isMuted,
    setPaused,
    updateEngine,
    playTurboFlutter,
    playExhaustCrackle,
    playGearShift,
    playHandbrakeScreech,
    playWaterSplash,
    playHorn,
    playSkillTick,
    playSkillBank,
    playSkillBreak,
    playSpeedTrap,
    playBoostBurst,
    playCheckpointChime,
    playCountdownBeep,
    playImpact,
    playUiClick,
    dispose,
  };
}
