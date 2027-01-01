function createNoiseBuffer(audioCtx) {
  const length = Math.max(1, Math.floor(audioCtx.sampleRate * 2.5));
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  let pink = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    pink = pink * 0.54 + white * 0.46;
    data[i] = Math.max(-1, Math.min(1, pink * 1.4));
  }
  return buffer;
}

function createTitaniumExhaustCurve(amount = 22) {
  const samples = 512;
  const curve = new Float32Array(samples);
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / samples - 1;
    const asym = x + 0.11 * x * x - 0.04 * x * x * x;
    curve[i] = ((3 + amount) * asym * 20 * deg) / (Math.PI + amount * Math.abs(asym));
  }
  return curve;
}

export function createGpAudio(initialMuted = false) {
  let ctx = null;
  let mixBus = null;
  let compressor = null;
  let masterGain = null;
  let noiseBuffer = null;
  let exhaustCurve = null;

  let fireFundOsc = null;
  let harmonic2Osc = null;
  let shriek3Osc = null;
  let v4GrowlOsc = null;
  let airboxOsc = null;
  let revPulseLfo = null;
  let revPulseGain = null;

  let fireFundGain = null;
  let harmonic2Gain = null;
  let shriek3Gain = null;
  let v4GrowlGain = null;
  let airboxFilter = null;
  let airboxGain = null;

  let exhaustShaper = null;
  let exhaustResFilter = null;
  let exhaustLowpass = null;
  let engineGain = null;

  let windSrc = null;
  let windBand = null;
  let windLow = null;
  let windGain = null;

  let draftSrc = null;
  let draftFilter = null;
  let draftGain = null;

  let brakeOsc = null;
  let brakeHarmOsc = null;
  let brakeFilter = null;
  let brakeGain = null;

  let kerbOsc = null;
  let kerbFilter = null;
  let kerbGain = null;

  let surfaceSrc = null;
  let surfaceFilter = null;
  let surfaceGain = null;

  let muted = Boolean(initialMuted);
  let paused = false;
  let started = false;
  let prevGear = 1;
  let prevThrottle = 0;
  let lastShiftAt = -10;
  let lastPopAt = -10;
  let lastDraftAt = -10;
  let lastBrakeSquealAt = -10;
  let lastKerbAt = -10;
  let lastGravelAt = -10;
  let lastImpactAt = -10;
  let lastTcsAt = -10;
  let decelCrackleTimer = 0;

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
      noiseBuffer = createNoiseBuffer(ctx);
      exhaustCurve = createTitaniumExhaustCurve(22);

      mixBus = ctx.createGain();
      mixBus.gain.value = 1.0;

      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -12;
      compressor.knee.value = 14;
      compressor.ratio.value = 6.0;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.12;

      masterGain = ctx.createGain();
      masterGain.gain.value = muted || paused ? 0.0001 : 0.44;

      mixBus.connect(compressor).connect(masterGain).connect(ctx.destination);

      fireFundOsc = ctx.createOscillator();
      fireFundOsc.type = 'sawtooth';
      fireFundOsc.frequency.value = 180;

      harmonic2Osc = ctx.createOscillator();
      harmonic2Osc.type = 'sawtooth';
      harmonic2Osc.frequency.value = 360;

      shriek3Osc = ctx.createOscillator();
      shriek3Osc.type = 'triangle';
      shriek3Osc.frequency.value = 540;

      v4GrowlOsc = ctx.createOscillator();
      v4GrowlOsc.type = 'sawtooth';
      v4GrowlOsc.frequency.value = 90;

      airboxOsc = ctx.createOscillator();
      airboxOsc.type = 'square';
      airboxOsc.frequency.value = 720;

      fireFundGain = ctx.createGain();
      fireFundGain.gain.value = 0.36;

      harmonic2Gain = ctx.createGain();
      harmonic2Gain.gain.value = 0.28;

      shriek3Gain = ctx.createGain();
      shriek3Gain.gain.value = 0.14;

      v4GrowlGain = ctx.createGain();
      v4GrowlGain.gain.value = 0.22;

      airboxFilter = ctx.createBiquadFilter();
      airboxFilter.type = 'bandpass';
      airboxFilter.frequency.value = 1250;
      airboxFilter.Q.value = 2.6;

      airboxGain = ctx.createGain();
      airboxGain.gain.value = 0.04;

      exhaustShaper = ctx.createWaveShaper();
      exhaustShaper.curve = exhaustCurve;
      exhaustShaper.oversample = '2x';

      exhaustResFilter = ctx.createBiquadFilter();
      exhaustResFilter.type = 'peaking';
      exhaustResFilter.frequency.value = 920;
      exhaustResFilter.Q.value = 2.2;
      exhaustResFilter.gain.value = 5.5;

      exhaustLowpass = ctx.createBiquadFilter();
      exhaustLowpass.type = 'lowpass';
      exhaustLowpass.frequency.value = 1400;
      exhaustLowpass.Q.value = 1.6;

      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0001;

      revPulseLfo = ctx.createOscillator();
      revPulseLfo.type = 'square';
      revPulseLfo.frequency.value = 26;

      revPulseGain = ctx.createGain();
      revPulseGain.gain.value = 0.0;

      fireFundOsc.connect(fireFundGain).connect(exhaustShaper);
      harmonic2Osc.connect(harmonic2Gain).connect(exhaustShaper);
      shriek3Osc.connect(shriek3Gain).connect(exhaustShaper);
      v4GrowlOsc.connect(v4GrowlGain).connect(exhaustResFilter);
      airboxOsc.connect(airboxFilter).connect(airboxGain).connect(exhaustShaper);
      exhaustShaper
        .connect(exhaustResFilter)
        .connect(exhaustLowpass)
        .connect(engineGain)
        .connect(mixBus);
      revPulseLfo.connect(revPulseGain).connect(engineGain.gain);

      windSrc = ctx.createBufferSource();
      windSrc.buffer = noiseBuffer;
      windSrc.loop = true;

      windBand = ctx.createBiquadFilter();
      windBand.type = 'bandpass';
      windBand.frequency.value = 540;
      windBand.Q.value = 0.85;

      windLow = ctx.createBiquadFilter();
      windLow.type = 'lowpass';
      windLow.frequency.value = 2400;

      windGain = ctx.createGain();
      windGain.gain.value = 0.0001;
      windSrc.connect(windBand).connect(windLow).connect(windGain).connect(mixBus);

      draftSrc = ctx.createBufferSource();
      draftSrc.buffer = noiseBuffer;
      draftSrc.loop = true;

      draftFilter = ctx.createBiquadFilter();
      draftFilter.type = 'bandpass';
      draftFilter.frequency.value = 980;
      draftFilter.Q.value = 1.9;

      draftGain = ctx.createGain();
      draftGain.gain.value = 0.0001;
      draftSrc.connect(draftFilter).connect(draftGain).connect(mixBus);

      brakeOsc = ctx.createOscillator();
      brakeOsc.type = 'sine';
      brakeOsc.frequency.value = 2580;

      brakeHarmOsc = ctx.createOscillator();
      brakeHarmOsc.type = 'triangle';
      brakeHarmOsc.frequency.value = 3440;

      brakeFilter = ctx.createBiquadFilter();
      brakeFilter.type = 'bandpass';
      brakeFilter.frequency.value = 2780;
      brakeFilter.Q.value = 7.5;

      brakeGain = ctx.createGain();
      brakeGain.gain.value = 0.0001;
      brakeOsc.connect(brakeFilter);
      brakeHarmOsc.connect(brakeFilter);
      brakeFilter.connect(brakeGain).connect(mixBus);

      kerbOsc = ctx.createOscillator();
      kerbOsc.type = 'sawtooth';
      kerbOsc.frequency.value = 48;

      kerbFilter = ctx.createBiquadFilter();
      kerbFilter.type = 'lowpass';
      kerbFilter.frequency.value = 240;
      kerbFilter.Q.value = 2.8;

      kerbGain = ctx.createGain();
      kerbGain.gain.value = 0.0001;
      kerbOsc.connect(kerbFilter).connect(kerbGain).connect(mixBus);

      surfaceSrc = ctx.createBufferSource();
      surfaceSrc.buffer = noiseBuffer;
      surfaceSrc.loop = true;

      surfaceFilter = ctx.createBiquadFilter();
      surfaceFilter.type = 'bandpass';
      surfaceFilter.frequency.value = 1150;
      surfaceFilter.Q.value = 1.5;

      surfaceGain = ctx.createGain();
      surfaceGain.gain.value = 0.0001;
      surfaceSrc.connect(surfaceFilter).connect(surfaceGain).connect(mixBus);

      const now = ctx.currentTime;
      fireFundOsc.start(now);
      harmonic2Osc.start(now);
      shriek3Osc.start(now);
      v4GrowlOsc.start(now);
      airboxOsc.start(now);
      revPulseLfo.start(now);
      windSrc.start(now);
      draftSrc.start(now);
      brakeOsc.start(now);
      brakeHarmOsc.start(now);
      kerbOsc.start(now);
      surfaceSrc.start(now);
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
    masterGain.gain.setTargetAtTime(silent ? 0.0001 : 0.44, now, 0.03);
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

  function playQuickshiftUp(intensity = 0.85) {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastShiftAt < 0.055) return;
    lastShiftAt = now;

    const lvl = Math.max(0.25, Math.min(1.25, Number(intensity) || 0.85));

    if (engineGain) {
      engineGain.gain.cancelScheduledValues(now);
      engineGain.gain.setTargetAtTime(0.015, now, 0.004);
      engineGain.gain.setTargetAtTime(0.24, now + 0.042, 0.014);
    }

    const popSrc = ctx.createBufferSource();
    popSrc.buffer = noiseBuffer;
    const popFlt = ctx.createBiquadFilter();
    popFlt.type = 'bandpass';
    popFlt.frequency.setValueAtTime(980, now);
    popFlt.frequency.exponentialRampToValueAtTime(240, now + 0.068);
    popFlt.Q.value = 1.9;
    const popGain = ctx.createGain();
    popGain.gain.setValueAtTime(0.28 * lvl, now);
    popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.072);
    popSrc.connect(popFlt).connect(popGain).connect(mixBus);
    popSrc.start(now, Math.random() * 1.6, 0.08);

    const bangOsc = ctx.createOscillator();
    bangOsc.type = 'triangle';
    bangOsc.frequency.setValueAtTime(230, now);
    bangOsc.frequency.exponentialRampToValueAtTime(62, now + 0.052);
    const bangGain = ctx.createGain();
    bangGain.gain.setValueAtTime(0.24 * lvl, now);
    bangGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    bangOsc.connect(bangGain).connect(mixBus);
    bangOsc.start(now);
    bangOsc.stop(now + 0.065);

    const snick = ctx.createOscillator();
    snick.type = 'square';
    snick.frequency.setValueAtTime(1920, now);
    snick.frequency.exponentialRampToValueAtTime(840, now + 0.02);
    const snickFlt = ctx.createBiquadFilter();
    snickFlt.type = 'bandpass';
    snickFlt.frequency.value = 1580;
    snickFlt.Q.value = 3.6;
    const snickGain = ctx.createGain();
    snickGain.gain.setValueAtTime(0.075 * lvl, now);
    snickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);
    snick.connect(snickFlt).connect(snickGain).connect(mixBus);
    snick.start(now);
    snick.stop(now + 0.03);
  }

  function playDownshiftBlip(intensity = 0.85) {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastShiftAt < 0.055) return;
    lastShiftAt = now;

    const lvl = Math.max(0.25, Math.min(1.25, Number(intensity) || 0.85));

    const bark = ctx.createOscillator();
    bark.type = 'sawtooth';
    bark.frequency.setValueAtTime(260, now);
    bark.frequency.exponentialRampToValueAtTime(510, now + 0.055);
    bark.frequency.exponentialRampToValueAtTime(310, now + 0.145);

    const barkHarm = ctx.createOscillator();
    barkHarm.type = 'sawtooth';
    barkHarm.frequency.setValueAtTime(520, now);
    barkHarm.frequency.exponentialRampToValueAtTime(1020, now + 0.055);
    barkHarm.frequency.exponentialRampToValueAtTime(620, now + 0.145);

    const barkFlt = ctx.createBiquadFilter();
    barkFlt.type = 'bandpass';
    barkFlt.frequency.setValueAtTime(1280, now);
    barkFlt.frequency.exponentialRampToValueAtTime(640, now + 0.15);
    barkFlt.Q.value = 1.6;

    const barkGain = ctx.createGain();
    barkGain.gain.setValueAtTime(0.001, now);
    barkGain.gain.linearRampToValueAtTime(0.18 * lvl, now + 0.025);
    barkGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    bark.connect(barkFlt);
    barkHarm.connect(barkFlt);
    barkFlt.connect(barkGain).connect(mixBus);
    bark.start(now);
    barkHarm.start(now);
    bark.stop(now + 0.17);
    barkHarm.stop(now + 0.17);

    const clunk = ctx.createOscillator();
    clunk.type = 'triangle';
    clunk.frequency.setValueAtTime(260, now);
    clunk.frequency.exponentialRampToValueAtTime(84, now + 0.042);
    const clunkGain = ctx.createGain();
    clunkGain.gain.setValueAtTime(0.16 * lvl, now);
    clunkGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);
    clunk.connect(clunkGain).connect(mixBus);
    clunk.start(now);
    clunk.stop(now + 0.052);
  }

  function playGearShift(direction = 1, intensity = 0.85) {
    if (Number(direction) >= 0) {
      playQuickshiftUp(intensity);
    } else {
      playDownshiftBlip(intensity);
    }
  }

  function playExhaustPop(intensity = 0.65) {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastPopAt < 0.055) return;
    lastPopAt = now;

    const lvl = Math.max(0.2, Math.min(1.2, Number(intensity) || 0.65));
    const jitter = 0.86 + Math.random() * 0.28;

    const puff = ctx.createBufferSource();
    puff.buffer = noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(760 * jitter, now);
    flt.frequency.exponentialRampToValueAtTime(220, now + 0.065);
    flt.Q.value = 2.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16 * lvl, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.072);
    puff.connect(flt).connect(g).connect(mixBus);
    puff.start(now, Math.random() * 1.5, 0.08);
  }

  function playSlipstreamWhoosh(intensity = 0.8) {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastDraftAt < 0.28) return;
    lastDraftAt = now;

    const lvl = Math.max(0.2, Math.min(1.2, Number(intensity) || 0.8));
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(420, now);
    flt.frequency.exponentialRampToValueAtTime(1750, now + 0.16);
    flt.frequency.exponentialRampToValueAtTime(520, now + 0.42);
    flt.Q.value = 2.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16 * lvl, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
    src.connect(flt).connect(g).connect(mixBus);
    src.start(now, Math.random() * 1.3, 0.46);
  }

  function playBrakeSqueal(intensity = 0.7) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    if (now - lastBrakeSquealAt < 0.16) return;
    lastBrakeSquealAt = now;

    const lvl = Math.max(0.2, Math.min(1.1, Number(intensity) || 0.7));
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2950, now);
    osc.frequency.exponentialRampToValueAtTime(2280, now + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.045 * lvl, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    osc.connect(g).connect(mixBus);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  function playKerbRumble(intensity = 0.75) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    if (now - lastKerbAt < 0.08) return;
    lastKerbAt = now;

    const lvl = Math.max(0.2, Math.min(1.2, Number(intensity) || 0.75));
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(58, now);
    osc.frequency.linearRampToValueAtTime(44, now + 0.09);
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 210;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16 * lvl, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    osc.connect(flt).connect(g).connect(mixBus);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  function playGravelCrunch(intensity = 0.8) {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastGravelAt < 0.1) return;
    lastGravelAt = now;

    const lvl = Math.max(0.2, Math.min(1.2, Number(intensity) || 0.8));
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1450, now);
    flt.frequency.exponentialRampToValueAtTime(720, now + 0.15);
    flt.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.2 * lvl, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    src.connect(flt).connect(g).connect(mixBus);
    src.start(now, Math.random() * 1.4, 0.18);
  }

  function playStartLight(step = 1) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const idx = Math.max(1, Math.min(5, Math.round(Number(step) || 1)));
    const baseFreq = 620 + idx * 24;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);

    const harm = ctx.createOscillator();
    harm.type = 'triangle';
    harm.frequency.setValueAtTime(baseFreq * 2, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.01);
    g.gain.setValueAtTime(0.14, now + 0.11);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);

    const harmGain = ctx.createGain();
    harmGain.gain.value = 0.28;

    osc.connect(g);
    harm.connect(harmGain).connect(g);
    g.connect(mixBus);

    osc.start(now);
    harm.start(now);
    osc.stop(now + 0.18);
    harm.stop(now + 0.18);
  }

  function playLightsOut() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const freqs = [1046.5, 1318.5, 1567.98];
    for (let i = 0; i < freqs.length; i += 1) {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freqs[i], now);
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 3400;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.14 : 0.09, now + 0.012);
      g.gain.setValueAtTime(i === 0 ? 0.12 : 0.075, now + 0.24);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
      osc.connect(flt).connect(g).connect(mixBus);
      osc.start(now);
      osc.stop(now + 0.46);
    }
  }

  function playOvertakeChime(isGain = true) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const notes = isGain ? [659.25, 987.77] : [523.25, 392.0];
    for (let i = 0; i < notes.length; i += 1) {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[i], t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      osc.connect(g).connect(mixBus);
      osc.start(t);
      osc.stop(t + 0.2);
    }
  }

  function playLapChime(isFastest = false, isFinish = false) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const notes = isFinish
      ? [587.33, 739.99, 880.0, 1174.66]
      : isFastest
        ? [659.25, 880.0, 1318.5]
        : [587.33, 880.0];
    for (let i = 0; i < notes.length; i += 1) {
      const t = now + i * 0.075;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[i], t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.014);
      g.gain.exponentialRampToValueAtTime(
        0.0001,
        t + (isFinish && i === notes.length - 1 ? 0.54 : 0.24)
      );
      osc.connect(g).connect(mixBus);
      osc.start(t);
      osc.stop(t + 0.58);
    }
  }

  function playTcsPulse() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    if (now - lastTcsAt < 0.055) return;
    lastTcsAt = now;

    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.022);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.05, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);
    osc.connect(g).connect(mixBus);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  function playImpact(intensity = 0.8) {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastImpactAt < 0.09) return;
    lastImpactAt = now;

    const lvl = Math.max(0.2, Math.min(1.4, Number(intensity) || 0.8));
    const thud = ctx.createOscillator();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(145, now);
    thud.frequency.exponentialRampToValueAtTime(36, now + 0.16);
    const thudGain = ctx.createGain();
    thudGain.gain.setValueAtTime(0.3 * lvl, now);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    thud.connect(thudGain).connect(mixBus);
    thud.start(now);
    thud.stop(now + 0.2);

    const scrape = ctx.createBufferSource();
    scrape.buffer = noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1850, now);
    flt.frequency.exponentialRampToValueAtTime(520, now + 0.18);
    flt.Q.value = 1.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22 * lvl, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    scrape.connect(flt).connect(g).connect(mixBus);
    scrape.start(now, Math.random() * 1.4, 0.22);
  }

  function updateEngine({
    rpm,
    minRpm = 6000,
    maxRpm = 17500,
    speedKmh = 0,
    throttle = 0,
    brake = 0,
    rearBrake = 0,
    gear = 1,
    tuck = 0,
    draft = 0,
    slipstream = 0,
    kerb = 0,
    gravel = 0,
    offRoad = 0,
    wet = 0,
    leanDeg = 0,
    tcsActive = 0,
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
      windGain.gain.setTargetAtTime(0.0001, now, 0.06);
      draftGain.gain.setTargetAtTime(0.0001, now, 0.05);
      brakeGain.gain.setTargetAtTime(0.0001, now, 0.05);
      kerbGain.gain.setTargetAtTime(0.0001, now, 0.05);
      surfaceGain.gain.setTargetAtTime(0.0001, now, 0.05);
      revPulseGain.gain.setTargetAtTime(0.0, now, 0.02);
      return;
    }

    const speed = Math.max(0, Math.min(390, Number(speedKmh) || 0));
    const load = Math.max(0, Math.min(1, Number(throttle) || 0));
    const brk = Math.max(0, Math.min(1, Math.max(Number(brake) || 0, (Number(rearBrake) || 0) * 0.7)));
    const safeGear = Math.max(0, Math.min(6, Math.round(Number(gear) || 1)));
    const loRpm = Math.max(3500, Number(minRpm) || 6000);
    const hiRpm = Math.max(12000, Number(maxRpm) || 17500);

    let effectiveRpm = Number(rpm);
    if (!Number.isFinite(effectiveRpm)) {
      const gearTops = [0, 145, 198, 245, 288, 325, 362];
      const gearBase = safeGear <= 1 ? 0 : gearTops[safeGear - 1] * 0.62;
      const gearMax = gearTops[safeGear] || 360;
      const frac = Math.max(0, Math.min(1.04, (speed - gearBase) / Math.max(60, gearMax - gearBase)));
      effectiveRpm = loRpm + frac * (hiRpm - loRpm) + load * 650;
    }
    effectiveRpm = Math.max(3800, Math.min(hiRpm * 1.04, effectiveRpm));
    const rpmNorm = Math.max(0, Math.min(1.05, (effectiveRpm - 4500) / Math.max(1000, hiRpm - 4500)));

    if (safeGear !== prevGear && prevGear > 0 && safeGear > 0) {
      if (safeGear > prevGear) {
        playQuickshiftUp(0.7 + load * 0.35);
      } else {
        playDownshiftBlip(0.7 + brk * 0.35);
      }
    }
    prevGear = safeGear;

    if (prevThrottle > 0.45 && load < 0.08 && rpmNorm > 0.52) {
      decelCrackleTimer = 0.36;
      playExhaustPop(0.5 + rpmNorm * 0.4);
    } else if (decelCrackleTimer > 0) {
      decelCrackleTimer -= Math.max(0.008, Number(dt) || 0.016);
      if (load < 0.08 && rpmNorm > 0.4 && Math.random() < 0.08) {
        playExhaustPop(0.28 + rpmNorm * 0.35);
      }
    }
    prevThrottle = load;

    const firingHz = Math.max(125, (effectiveRpm / 60) * 2.0);
    fireFundOsc.frequency.setTargetAtTime(firingHz, now, 0.022);
    harmonic2Osc.frequency.setTargetAtTime(firingHz * 2.0, now, 0.022);
    shriek3Osc.frequency.setTargetAtTime(firingHz * 3.012, now, 0.022);
    v4GrowlOsc.frequency.setTargetAtTime(firingHz * 0.502, now, 0.024);
    airboxOsc.frequency.setTargetAtTime(firingHz * 4.01, now, 0.024);

    const shriekPresence = Math.max(0, Math.min(1, (rpmNorm - 0.35) / 0.65));
    fireFundGain.gain.setTargetAtTime(0.32 + load * 0.08, now, 0.03);
    harmonic2Gain.gain.setTargetAtTime(0.24 + shriekPresence * 0.18 + load * 0.08, now, 0.03);
    shriek3Gain.gain.setTargetAtTime(0.05 + shriekPresence * 0.24, now, 0.03);
    v4GrowlGain.gain.setTargetAtTime(0.24 - shriekPresence * 0.09, now, 0.03);

    const visorDamp = camMode === 'visor' ? 0.8 : camMode === 'tank' ? 1.06 : 1.0;
    airboxFilter.frequency.setTargetAtTime(820 + rpmNorm * 2400 + load * 600, now, 0.03);
    airboxGain.gain.setTargetAtTime((0.025 + load * 0.12 + shriekPresence * 0.07) * visorDamp, now, 0.03);

    exhaustResFilter.frequency.setTargetAtTime(640 + rpmNorm * 1420, now, 0.03);
    exhaustLowpass.frequency.setTargetAtTime(
      (920 + rpmNorm * 3400 + load * 1250) * (camMode === 'visor' ? 0.72 : 1.0),
      now,
      0.03
    );

    const baseEngineVol = (0.14 + load * 0.09 + rpmNorm * 0.11) * visorDamp;
    engineGain.gain.setTargetAtTime(Math.max(0.06, baseEngineVol), now, 0.035);

    const hitLimiter = rpmNorm >= 0.99;
    const tcsCut = Number(tcsActive) > 0.35;
    if (hitLimiter) {
      revPulseLfo.frequency.setTargetAtTime(30, now, 0.02);
      revPulseGain.gain.setTargetAtTime(0.085, now, 0.015);
    } else if (tcsCut) {
      revPulseLfo.frequency.setTargetAtTime(22, now, 0.02);
      revPulseGain.gain.setTargetAtTime(0.045, now, 0.02);
    } else {
      revPulseGain.gain.setTargetAtTime(0.0, now, 0.025);
    }

    const speedNorm = Math.min(1.2, speed / 320);
    const tuckAmt = Math.max(0, Math.min(1, Number(tuck) || 0));
    const windAmt = Math.pow(speedNorm, 1.55) * (1 - tuckAmt * 0.18);
    const helmetWindScale = camMode === 'visor' ? 0.74 : 1.0;
    windBand.frequency.setTargetAtTime(340 + speedNorm * 1350 - tuckAmt * 180, now, 0.07);
    windLow.frequency.setTargetAtTime(camMode === 'visor' ? 1450 : 2800, now, 0.07);
    windGain.gain.setTargetAtTime(Math.max(0.0001, windAmt * 0.16 * helmetWindScale), now, 0.07);

    const draftAmt = Math.max(0, Math.min(1, Math.max(Number(draft) || 0, Number(slipstream) || 0)));
    if (draftAmt > 0.06 && speed > 90) {
      draftFilter.frequency.setTargetAtTime(760 + draftAmt * 980 + speedNorm * 420, now, 0.05);
      draftGain.gain.setTargetAtTime(draftAmt * speedNorm * 0.14, now, 0.05);
    } else {
      draftGain.gain.setTargetAtTime(0.0001, now, 0.07);
    }

    if (brk > 0.25 && speed > 55) {
      const heatPitch = 2350 + speedNorm * 950 + brk * 360;
      brakeOsc.frequency.setTargetAtTime(heatPitch, now, 0.04);
      brakeHarmOsc.frequency.setTargetAtTime(heatPitch * 1.33, now, 0.04);
      brakeFilter.frequency.setTargetAtTime(heatPitch * 1.08, now, 0.04);
      brakeGain.gain.setTargetAtTime(brk * Math.min(1, speed / 180) * 0.055, now, 0.04);
    } else {
      brakeGain.gain.setTargetAtTime(0.0001, now, 0.05);
    }

    const kerbAmt = Math.max(0, Math.min(1, Number(kerb) || 0));
    const leanAbs = Math.abs(Number(leanDeg) || 0);
    const kneeDrag = leanAbs > 48 && speed > 65 ? Math.min(1, (leanAbs - 48) / 14) : 0;
    const moveFactor = Math.min(1, speed / 40);

    if (kerbAmt > 0.05 && moveFactor > 0.1) {
      kerbOsc.frequency.setTargetAtTime(34 + speedNorm * 44, now, 0.03);
      kerbGain.gain.setTargetAtTime(kerbAmt * moveFactor * 0.16, now, 0.03);
    } else {
      kerbGain.gain.setTargetAtTime(0.0001, now, 0.05);
    }

    const gravelAmt = Math.max(0, Math.min(1, Math.max(Number(gravel) || 0, Number(offRoad) || 0)));
    const wetAmt = Math.max(0, Math.min(1, Number(wet) || 0));

    if (gravelAmt > 0.05 && moveFactor > 0.08) {
      surfaceFilter.frequency.setTargetAtTime(860 + speed * 4.2, now, 0.04);
      surfaceFilter.Q.setTargetAtTime(1.4, now, 0.04);
      surfaceGain.gain.setTargetAtTime(gravelAmt * moveFactor * 0.21, now, 0.04);
    } else if (kneeDrag > 0.08 && kerbAmt > 0.04) {
      surfaceFilter.frequency.setTargetAtTime(2250 + speed * 3.1, now, 0.04);
      surfaceFilter.Q.setTargetAtTime(3.2, now, 0.04);
      surfaceGain.gain.setTargetAtTime(kneeDrag * moveFactor * 0.075, now, 0.04);
    } else if (wetAmt > 0.08 && speed > 45) {
      surfaceFilter.frequency.setTargetAtTime(2400 + speedNorm * 1400, now, 0.06);
      surfaceFilter.Q.setTargetAtTime(0.9, now, 0.06);
      surfaceGain.gain.setTargetAtTime(wetAmt * speedNorm * 0.09, now, 0.06);
    } else {
      surfaceGain.gain.setTargetAtTime(0.0001, now, 0.06);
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
      stopNode(fireFundOsc);
      stopNode(harmonic2Osc);
      stopNode(shriek3Osc);
      stopNode(v4GrowlOsc);
      stopNode(airboxOsc);
      stopNode(revPulseLfo);
      stopNode(windSrc);
      stopNode(draftSrc);
      stopNode(brakeOsc);
      stopNode(brakeHarmOsc);
      stopNode(kerbOsc);
      stopNode(surfaceSrc);
      ctx.close().catch(() => {});
      ctx = null;
    }
    mixBus = null;
    compressor = null;
    masterGain = null;
    noiseBuffer = null;
    exhaustCurve = null;
    fireFundOsc = null;
    harmonic2Osc = null;
    shriek3Osc = null;
    v4GrowlOsc = null;
    airboxOsc = null;
    revPulseLfo = null;
    revPulseGain = null;
    fireFundGain = null;
    harmonic2Gain = null;
    shriek3Gain = null;
    v4GrowlGain = null;
    airboxFilter = null;
    airboxGain = null;
    exhaustShaper = null;
    exhaustResFilter = null;
    exhaustLowpass = null;
    engineGain = null;
    windSrc = null;
    windBand = null;
    windLow = null;
    windGain = null;
    draftSrc = null;
    draftFilter = null;
    draftGain = null;
    brakeOsc = null;
    brakeHarmOsc = null;
    brakeFilter = null;
    brakeGain = null;
    kerbOsc = null;
    kerbFilter = null;
    kerbGain = null;
    surfaceSrc = null;
    surfaceFilter = null;
    surfaceGain = null;
    started = false;
  }

  return {
    unlock,
    setMuted,
    isMuted,
    setPaused,
    updateEngine,
    playQuickshiftUp,
    playDownshiftBlip,
    playGearShift,
    playExhaustPop,
    playSlipstreamWhoosh,
    playBrakeSqueal,
    playKerbRumble,
    playGravelCrunch,
    playStartLight,
    playLightsOut,
    playOvertakeChime,
    playLapChime,
    playTcsPulse,
    playImpact,
    dispose,
  };
}
