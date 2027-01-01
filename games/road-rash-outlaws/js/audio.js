function createNoiseBuffer(audioCtx) {
  const length = Math.max(1, Math.floor(audioCtx.sampleRate * 2.5));
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  let pink = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    pink = pink * 0.58 + white * 0.42;
    data[i] = Math.max(-1, Math.min(1, pink * 1.4));
  }
  return buffer;
}

function createStreetExhaustCurve(amount = 24) {
  const samples = 512;
  const curve = new Float32Array(samples);
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / samples - 1;
    const asym = x + 0.11 * x * x;
    curve[i] = ((3 + amount) * asym * 22 * deg) / (Math.PI + amount * Math.abs(asym));
  }
  return curve;
}

export function createRashAudio(initialMuted = false) {
  let ctx = null;
  let mixBus = null;
  let compressor = null;
  let masterGain = null;
  let noiseBuffer = null;
  let exhaustCurve = null;

  let cylAOsc = null;
  let cylBOsc = null;
  let subOsc = null;
  let howlOsc = null;
  let lopeLfo = null;
  let lopeDepth = null;
  let exhaustShaper = null;
  let exhaustFilter = null;
  let engineGain = null;

  let nitroOsc = null;
  let nitroNoise = null;
  let nitroBand = null;
  let nitroGain = null;

  let sirenOsc = null;
  let sirenHarmOsc = null;
  let sirenFilter = null;
  let sirenGain = null;
  let sirenPhase = 0;
  let sirenLevel = 0;
  let sirenDopplerTarget = 1;

  let windSrc = null;
  let windBand = null;
  let windGain = null;

  let squealOsc = null;
  let squealFilter = null;
  let squealGain = null;

  let scrubSrc = null;
  let scrubFilter = null;
  let scrubGain = null;

  let muted = Boolean(initialMuted);
  let paused = false;
  let started = false;
  let prevThrottle = 0;
  let prevGear = 1;
  let decelCrackleTimer = 0;
  let lastPopAt = -10;
  let lastHitAt = -10;
  let lastSquealAt = -10;
  let lastCrashAt = -10;
  let lastHornAt = -10;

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
      exhaustCurve = createStreetExhaustCurve(25);

      mixBus = ctx.createGain();
      mixBus.gain.value = 1.0;

      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -12;
      compressor.knee.value = 14;
      compressor.ratio.value = 6.0;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.14;

      masterGain = ctx.createGain();
      masterGain.gain.value = muted || paused ? 0.0001 : 0.46;

      mixBus.connect(compressor).connect(masterGain).connect(ctx.destination);

      cylAOsc = ctx.createOscillator();
      cylAOsc.type = 'sawtooth';
      cylAOsc.frequency.value = 46;

      cylBOsc = ctx.createOscillator();
      cylBOsc.type = 'sawtooth';
      cylBOsc.frequency.value = 69;

      subOsc = ctx.createOscillator();
      subOsc.type = 'triangle';
      subOsc.frequency.value = 28;

      howlOsc = ctx.createOscillator();
      howlOsc.type = 'sawtooth';
      howlOsc.frequency.value = 110;

      const cylAGain = ctx.createGain();
      cylAGain.gain.value = 0.38;
      const cylBGain = ctx.createGain();
      cylBGain.gain.value = 0.30;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.42;
      const howlGain = ctx.createGain();
      howlGain.gain.value = 0.16;

      lopeLfo = ctx.createOscillator();
      lopeLfo.type = 'sine';
      lopeLfo.frequency.value = 14;

      lopeDepth = ctx.createGain();
      lopeDepth.gain.value = 0.10;

      exhaustShaper = ctx.createWaveShaper();
      exhaustShaper.curve = exhaustCurve;
      exhaustShaper.oversample = '2x';

      exhaustFilter = ctx.createBiquadFilter();
      exhaustFilter.type = 'lowpass';
      exhaustFilter.frequency.value = 340;
      exhaustFilter.Q.value = 2.6;

      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0001;

      cylAOsc.connect(cylAGain).connect(exhaustShaper);
      cylBOsc.connect(cylBGain).connect(exhaustShaper);
      howlOsc.connect(howlGain).connect(exhaustShaper);
      lopeLfo.connect(lopeDepth).connect(cylBGain.gain);
      subOsc.connect(subGain).connect(exhaustFilter);
      exhaustShaper.connect(exhaustFilter).connect(engineGain).connect(mixBus);

      nitroOsc = ctx.createOscillator();
      nitroOsc.type = 'sawtooth';
      nitroOsc.frequency.value = 240;

      nitroNoise = ctx.createBufferSource();
      nitroNoise.buffer = noiseBuffer;
      nitroNoise.loop = true;

      nitroBand = ctx.createBiquadFilter();
      nitroBand.type = 'bandpass';
      nitroBand.frequency.value = 920;
      nitroBand.Q.value = 1.8;

      nitroGain = ctx.createGain();
      nitroGain.gain.value = 0.0001;

      const nitroToneGain = ctx.createGain();
      nitroToneGain.gain.value = 0.34;
      nitroOsc.connect(nitroToneGain).connect(nitroBand);
      nitroNoise.connect(nitroBand);
      nitroBand.connect(nitroGain).connect(mixBus);

      sirenOsc = ctx.createOscillator();
      sirenOsc.type = 'sawtooth';
      sirenOsc.frequency.value = 720;

      sirenHarmOsc = ctx.createOscillator();
      sirenHarmOsc.type = 'triangle';
      sirenHarmOsc.frequency.value = 1440;

      const sirenHarmGain = ctx.createGain();
      sirenHarmGain.gain.value = 0.28;

      sirenFilter = ctx.createBiquadFilter();
      sirenFilter.type = 'bandpass';
      sirenFilter.frequency.value = 1150;
      sirenFilter.Q.value = 2.4;

      sirenGain = ctx.createGain();
      sirenGain.gain.value = 0.0001;

      sirenOsc.connect(sirenFilter);
      sirenHarmOsc.connect(sirenHarmGain).connect(sirenFilter);
      sirenFilter.connect(sirenGain).connect(mixBus);

      windSrc = ctx.createBufferSource();
      windSrc.buffer = noiseBuffer;
      windSrc.loop = true;

      windBand = ctx.createBiquadFilter();
      windBand.type = 'bandpass';
      windBand.frequency.value = 460;
      windBand.Q.value = 0.8;

      windGain = ctx.createGain();
      windGain.gain.value = 0.0001;
      windSrc.connect(windBand).connect(windGain).connect(mixBus);

      squealOsc = ctx.createOscillator();
      squealOsc.type = 'triangle';
      squealOsc.frequency.value = 980;

      squealFilter = ctx.createBiquadFilter();
      squealFilter.type = 'bandpass';
      squealFilter.frequency.value = 1520;
      squealFilter.Q.value = 4.5;

      squealGain = ctx.createGain();
      squealGain.gain.value = 0.0001;
      squealOsc.connect(squealFilter).connect(squealGain).connect(mixBus);

      scrubSrc = ctx.createBufferSource();
      scrubSrc.buffer = noiseBuffer;
      scrubSrc.loop = true;

      scrubFilter = ctx.createBiquadFilter();
      scrubFilter.type = 'bandpass';
      scrubFilter.frequency.value = 980;
      scrubFilter.Q.value = 1.4;

      scrubGain = ctx.createGain();
      scrubGain.gain.value = 0.0001;
      scrubSrc.connect(scrubFilter).connect(scrubGain).connect(mixBus);

      const now = ctx.currentTime;
      cylAOsc.start(now);
      cylBOsc.start(now);
      subOsc.start(now);
      howlOsc.start(now);
      lopeLfo.start(now);
      nitroOsc.start(now);
      nitroNoise.start(now);
      sirenOsc.start(now);
      sirenHarmOsc.start(now);
      windSrc.start(now);
      squealOsc.start(now);
      scrubSrc.start(now);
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
    masterGain.gain.setTargetAtTime(silent ? 0.0001 : 0.46, now, 0.03);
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

  function setSiren(intensity = 0, doppler = 1) {
    sirenLevel = Math.max(0, Math.min(1, Number(intensity) || 0));
    sirenDopplerTarget = Math.max(0.75, Math.min(1.28, Number(doppler) || 1));
    if (!started || !ctx || !sirenGain) return;
    const now = ctx.currentTime;
    if (sirenLevel <= 0.01 || muted || paused) {
      sirenGain.gain.setTargetAtTime(0.0001, now, 0.06);
    }
  }

  function playExhaustPop(intensity = 0.7) {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastPopAt < 0.07) return;
    lastPopAt = now;

    const lvl = Math.max(0.2, Math.min(1.2, Number(intensity) || 0.7));
    const jitter = 0.85 + Math.random() * 0.3;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(176 * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.065);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.2 * lvl, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    osc.connect(g).connect(mixBus);
    osc.start(now);
    osc.stop(now + 0.085);

    const puff = ctx.createBufferSource();
    puff.buffer = noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(560 * jitter, now);
    flt.frequency.exponentialRampToValueAtTime(180, now + 0.075);
    flt.Q.value = 2.0;
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.16 * lvl, now);
    pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    puff.connect(flt).connect(pg).connect(mixBus);
    puff.start(now, Math.random() * 1.6, 0.095);
  }

  function playGearShift(direction = 1) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const up = Number(direction) >= 0;

    const clunk = ctx.createOscillator();
    clunk.type = 'triangle';
    clunk.frequency.setValueAtTime(up ? 320 : 250, now);
    clunk.frequency.exponentialRampToValueAtTime(up ? 92 : 70, now + 0.045);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.17, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.052);
    clunk.connect(g).connect(mixBus);
    clunk.start(now);
    clunk.stop(now + 0.06);
  }

  function playPunch(hit = true, intensity = 1) {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastHitAt < 0.055) return;
    lastHitAt = now;

    const lvl = Math.max(0.25, Math.min(1.4, Number(intensity) || 1));

    const whoosh = ctx.createBufferSource();
    whoosh.buffer = noiseBuffer;
    const wFlt = ctx.createBiquadFilter();
    wFlt.type = 'bandpass';
    wFlt.frequency.setValueAtTime(920, now);
    wFlt.frequency.exponentialRampToValueAtTime(280, now + 0.09);
    wFlt.Q.value = 1.6;
    const wGain = ctx.createGain();
    wGain.gain.setValueAtTime(0.14 * lvl, now);
    wGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    whoosh.connect(wFlt).connect(wGain).connect(mixBus);
    whoosh.start(now, Math.random() * 1.4, 0.11);

    if (!hit) return;

    const thud = ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(165, now + 0.012);
    thud.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    const thudGain = ctx.createGain();
    thudGain.gain.setValueAtTime(0.44 * lvl, now + 0.012);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.155);
    thud.connect(thudGain).connect(mixBus);
    thud.start(now + 0.012);
    thud.stop(now + 0.17);

    const smack = ctx.createBufferSource();
    smack.buffer = noiseBuffer;
    const sFlt = ctx.createBiquadFilter();
    sFlt.type = 'bandpass';
    sFlt.frequency.setValueAtTime(1850, now + 0.01);
    sFlt.frequency.exponentialRampToValueAtTime(420, now + 0.075);
    sFlt.Q.value = 1.3;
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.32 * lvl, now + 0.01);
    sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    smack.connect(sFlt).connect(sGain).connect(mixBus);
    smack.start(now + 0.01, Math.random() * 1.4, 0.095);
  }

  function playWeaponClang(weapon = 'chain', hit = true, intensity = 1) {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastHitAt < 0.055) return;
    lastHitAt = now;

    const kind = String(weapon || 'chain').toLowerCase();
    const lvl = Math.max(0.25, Math.min(1.4, Number(intensity) || 1));

    if (kind === 'club') {
      const crack = ctx.createOscillator();
      crack.type = 'triangle';
      crack.frequency.setValueAtTime(hit ? 340 : 210, now);
      crack.frequency.exponentialRampToValueAtTime(76, now + 0.12);
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime((hit ? 0.4 : 0.16) * lvl, now);
      cGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      crack.connect(cGain).connect(mixBus);
      crack.start(now);
      crack.stop(now + 0.14);

      const wood = ctx.createBufferSource();
      wood.buffer = noiseBuffer;
      const wFlt = ctx.createBiquadFilter();
      wFlt.type = 'bandpass';
      wFlt.frequency.value = hit ? 1420 : 620;
      wFlt.Q.value = 2.8;
      const wGain = ctx.createGain();
      wGain.gain.setValueAtTime((hit ? 0.34 : 0.14) * lvl, now);
      wGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
      wood.connect(wFlt).connect(wGain).connect(mixBus);
      wood.start(now, Math.random() * 1.5, 0.1);
      return;
    }

    const isCrowbar = kind === 'crowbar';
    const partials = isCrowbar ? [685, 1172, 1894, 2740] : [940, 1510, 2320, 3260];
    const decay = hit ? (isCrowbar ? 0.34 : 0.24) : 0.11;
    for (let i = 0; i < partials.length; i += 1) {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'square' : 'triangle';
      const jitter = 0.96 + Math.random() * 0.08;
      osc.frequency.setValueAtTime(partials[i] * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(partials[i] * 0.91, now + decay);
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = partials[i];
      flt.Q.value = isCrowbar ? 7.5 : 5.2;
      const g = ctx.createGain();
      const amp = (hit ? 0.16 : 0.065) * lvl / (1 + i * 0.45);
      g.gain.setValueAtTime(amp, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + decay);
      osc.connect(flt).connect(g).connect(mixBus);
      osc.start(now);
      osc.stop(now + decay + 0.02);
    }

    if (hit) {
      const body = ctx.createOscillator();
      body.type = 'sine';
      body.frequency.setValueAtTime(145, now);
      body.frequency.exponentialRampToValueAtTime(45, now + 0.12);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.32 * lvl, now);
      bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      body.connect(bg).connect(mixBus);
      body.start(now);
      body.stop(now + 0.14);
    }
  }

  function playKick(hit = true, intensity = 1) {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastHitAt < 0.06) return;
    lastHitAt = now;

    const lvl = Math.max(0.25, Math.min(1.4, Number(intensity) || 1));

    const shove = ctx.createOscillator();
    shove.type = 'triangle';
    shove.frequency.setValueAtTime(hit ? 128 : 155, now);
    shove.frequency.exponentialRampToValueAtTime(34, now + 0.17);
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime((hit ? 0.48 : 0.16) * lvl, now);
    sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.185);
    shove.connect(sGain).connect(mixBus);
    shove.start(now);
    shove.stop(now + 0.2);

    if (hit) {
      const rattle = ctx.createBufferSource();
      rattle.buffer = noiseBuffer;
      const rFlt = ctx.createBiquadFilter();
      rFlt.type = 'bandpass';
      rFlt.frequency.setValueAtTime(1350, now);
      rFlt.frequency.exponentialRampToValueAtTime(340, now + 0.15);
      rFlt.Q.value = 1.9;
      const rGain = ctx.createGain();
      rGain.gain.setValueAtTime(0.28 * lvl, now);
      rGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      rattle.connect(rFlt).connect(rGain).connect(mixBus);
      rattle.start(now, Math.random() * 1.4, 0.17);
    }
  }

  function playGroan(intensity = 0.9) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const lvl = Math.max(0.25, Math.min(1.3, Number(intensity) || 0.9));

    const voice = ctx.createOscillator();
    voice.type = 'sawtooth';
    voice.frequency.setValueAtTime(188 + Math.random() * 28, now);
    voice.frequency.exponentialRampToValueAtTime(92, now + 0.34);

    const formantA = ctx.createBiquadFilter();
    formantA.type = 'bandpass';
    formantA.frequency.setValueAtTime(640, now);
    formantA.frequency.exponentialRampToValueAtTime(360, now + 0.34);
    formantA.Q.value = 4.2;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22 * lvl, now + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

    voice.connect(formantA).connect(g).connect(mixBus);
    voice.start(now);
    voice.stop(now + 0.4);
  }

  function playCrash(intensity = 1) {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastCrashAt < 0.14) return;
    lastCrashAt = now;

    const lvl = Math.max(0.3, Math.min(1.5, Number(intensity) || 1));

    const boom = ctx.createOscillator();
    boom.type = 'triangle';
    boom.frequency.setValueAtTime(138, now);
    boom.frequency.exponentialRampToValueAtTime(28, now + 0.26);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.45 * lvl, now);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.29);
    boom.connect(bg).connect(mixBus);
    boom.start(now);
    boom.stop(now + 0.31);

    const slide = ctx.createBufferSource();
    slide.buffer = noiseBuffer;
    const sFlt = ctx.createBiquadFilter();
    sFlt.type = 'bandpass';
    sFlt.frequency.setValueAtTime(2400, now);
    sFlt.frequency.exponentialRampToValueAtTime(520, now + 0.65);
    sFlt.Q.value = 1.3;
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.36 * lvl, now);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    slide.connect(sFlt).connect(sg).connect(mixBus);
    slide.start(now, Math.random() * 1.1, 0.75);

    playGroan(0.85 * lvl);
  }

  function playWeaponSteal() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const notes = [440, 659.25, 880];
    for (let i = 0; i < notes.length; i += 1) {
      const t = now + i * 0.045;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(notes[i], t);
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 2100;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(flt).connect(g).connect(mixBus);
      osc.start(t);
      osc.stop(t + 0.18);
    }
  }

  function playTireSqueal(intensity = 0.8) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    if (now - lastSquealAt < 0.12) return;
    lastSquealAt = now;

    const lvl = Math.max(0.2, Math.min(1.25, Number(intensity) || 0.8));
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1260, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.18);
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 1320;
    flt.Q.value = 5.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14 * lvl, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    osc.connect(flt).connect(g).connect(mixBus);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  function playNitroBurst() {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;
    const hiss = ctx.createBufferSource();
    hiss.buffer = noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1850, now);
    flt.frequency.exponentialRampToValueAtTime(620, now + 0.28);
    flt.Q.value = 1.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    hiss.connect(flt).connect(g).connect(mixBus);
    hiss.start(now, Math.random() * 1.4, 0.32);

    const surge = ctx.createOscillator();
    surge.type = 'sawtooth';
    surge.frequency.setValueAtTime(140, now);
    surge.frequency.exponentialRampToValueAtTime(420, now + 0.24);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.16, now);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    surge.connect(sg).connect(mixBus);
    surge.start(now);
    surge.stop(now + 0.28);
  }

  function playHorn(durationSec = 0.24) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    if (now - lastHornAt < 0.18) return;
    lastHornAt = now;

    const dur = Math.max(0.12, Math.min(0.55, Number(durationSec) || 0.24));
    const freqs = [392, 493.88];
    for (let i = 0; i < freqs.length; i += 1) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freqs[i], now);
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = freqs[i] * 2.1;
      flt.Q.value = 2.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.13, now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(flt).connect(g).connect(mixBus);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }
  }

  function playCopAlert() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 2; i += 1) {
      const t = now + i * 0.19;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(680, t);
      osc.frequency.exponentialRampToValueAtTime(1420, t + 0.09);
      osc.frequency.exponentialRampToValueAtTime(720, t + 0.17);
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = 1150;
      flt.Q.value = 2.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.15, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      osc.connect(flt).connect(g).connect(mixBus);
      osc.start(t);
      osc.stop(t + 0.19);
    }
  }

  function playBusted() {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;
    const notes = [329.63, 293.66, 246.94, 164.81];
    for (let i = 0; i < notes.length; i += 1) {
      const t = now + i * 0.14;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(notes[i], t);
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 920;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (i === notes.length - 1 ? 0.55 : 0.18));
      osc.connect(flt).connect(g).connect(mixBus);
      osc.start(t);
      osc.stop(t + 0.58);
    }

    const slam = ctx.createBufferSource();
    slam.buffer = noiseBuffer;
    const sFlt = ctx.createBiquadFilter();
    sFlt.type = 'bandpass';
    sFlt.frequency.value = 820;
    sFlt.Q.value = 4.0;
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.28, now + 0.42);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
    slam.connect(sFlt).connect(sg).connect(mixBus);
    slam.start(now + 0.42, 0.2, 0.24);
  }

  function playVictoryRiff() {
    if (!canPlaySfx() || !exhaustCurve) return;
    const now = ctx.currentTime;
    const riff = [
      { root: 164.81, time: 0.0, dur: 0.17 },
      { root: 164.81, time: 0.18, dur: 0.13 },
      { root: 196.0, time: 0.34, dur: 0.17 },
      { root: 220.0, time: 0.54, dur: 0.2 },
      { root: 246.94, time: 0.78, dur: 0.18 },
      { root: 329.63, time: 1.0, dur: 0.62 },
    ];

    for (let i = 0; i < riff.length; i += 1) {
      const step = riff[i];
      const t = now + step.time;
      const freqs = [step.root, step.root * 1.498];
      for (let j = 0; j < freqs.length; j += 1) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freqs[j], t);
        const shaper = ctx.createWaveShaper();
        shaper.curve = exhaustCurve;
        const flt = ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.value = 2200;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.11, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + step.dur);
        osc.connect(shaper).connect(flt).connect(g).connect(mixBus);
        osc.start(t);
        osc.stop(t + step.dur + 0.03);
      }

      const kick = ctx.createOscillator();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(125, t);
      kick.frequency.exponentialRampToValueAtTime(38, t + 0.11);
      const kg = ctx.createGain();
      kg.gain.setValueAtTime(0.22, t);
      kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      kick.connect(kg).connect(mixBus);
      kick.start(t);
      kick.stop(t + 0.13);
    }
  }

  function playCashChime() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const notes = [880, 1318.51];
    for (let i = 0; i < notes.length; i += 1) {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[i], t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      osc.connect(g).connect(mixBus);
      osc.start(t);
      osc.stop(t + 0.26);
    }
  }

  function updateEngine({
    rpm,
    maxRpm = 11500,
    speedMph,
    speedKmh,
    throttle = 0,
    gear = 1,
    nitroActive = false,
    brakeSlip = 0,
    offRoad = 0,
    sirenIntensity,
    sirenDoppler = 1,
    bikeType = 'inline4',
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
    const stepDt = Math.max(0.004, Math.min(0.1, Number(dt) || 0.016));

    if (!active) {
      engineGain.gain.setTargetAtTime(0.0001, now, 0.06);
      nitroGain.gain.setTargetAtTime(0.0001, now, 0.05);
      sirenGain.gain.setTargetAtTime(0.0001, now, 0.06);
      windGain.gain.setTargetAtTime(0.0001, now, 0.06);
      squealGain.gain.setTargetAtTime(0.0001, now, 0.05);
      scrubGain.gain.setTargetAtTime(0.0001, now, 0.05);
      return;
    }

    const mph = Number.isFinite(Number(speedMph))
      ? Math.max(0, Math.min(220, Number(speedMph)))
      : Math.max(0, Math.min(220, (Number(speedKmh) || 0) * 0.621371));
    const load = Math.max(0, Math.min(1, Number(throttle) || 0));
    const safeGear = Math.max(1, Math.min(6, Math.round(Number(gear) || 1)));
    const capRpm = Math.max(7000, Number(maxRpm) || 11500);
    const nitroOn = Boolean(nitroActive);

    let effectiveRpm = Number(rpm);
    if (!Number.isFinite(effectiveRpm)) {
      const topByGear = [0, 42, 74, 108, 140, 170, 200];
      const lo = topByGear[safeGear - 1] * 0.55;
      const hi = topByGear[safeGear] || 200;
      const frac = Math.max(0, Math.min(1.06, (mph - lo) / Math.max(25, hi - lo)));
      effectiveRpm = 1400 + frac * (capRpm - 1600) + load * 600 + (nitroOn ? 900 : 0);
    }
    const rpmNorm = Math.max(0, Math.min(1.1, effectiveRpm / capRpm));

    if (safeGear !== prevGear) {
      playGearShift(safeGear > prevGear ? 1 : -1);
      prevGear = safeGear;
    }

    if (prevThrottle > 0.42 && load < 0.08 && rpmNorm > 0.52) {
      decelCrackleTimer = 0.36;
      playExhaustPop(0.55 + rpmNorm * 0.4);
    } else if (decelCrackleTimer > 0) {
      decelCrackleTimer -= stepDt;
      if (load < 0.08 && rpmNorm > 0.38 && Math.random() < 0.08) {
        playExhaustPop(0.35 + rpmNorm * 0.3);
      }
    }
    prevThrottle = load;

    const isVTwin = bikeType === 'vtwin';
    const f0 = (isVTwin ? 30 : 42) + rpmNorm * (isVTwin ? 132 : 185) + (nitroOn ? 24 : 0);
    const ratioB = isVTwin ? 1.495 : 1.995;
    cylAOsc.frequency.setTargetAtTime(f0, now, 0.025);
    cylBOsc.frequency.setTargetAtTime(f0 * ratioB, now, 0.025);
    subOsc.frequency.setTargetAtTime(f0 * 0.5, now, 0.03);
    howlOsc.frequency.setTargetAtTime(f0 * (isVTwin ? 2.5 : 3.02), now, 0.028);

    lopeLfo.frequency.setTargetAtTime(Math.max(8, Math.min(34, f0 * 0.32)), now, 0.05);
    lopeDepth.gain.setTargetAtTime(Math.max(0.02, (isVTwin ? 0.14 : 0.07) - rpmNorm * 0.07), now, 0.05);

    const helmetScale = camMode === 'helmet' ? 0.84 : 1.0;
    const cutoff = (240 + rpmNorm * 1950 + load * 780 + (nitroOn ? 650 : 0)) * helmetScale;
    exhaustFilter.frequency.setTargetAtTime(cutoff, now, 0.035);
    engineGain.gain.setTargetAtTime((0.15 + load * 0.12 + rpmNorm * 0.1) * helmetScale, now, 0.04);

    if (nitroOn) {
      nitroOsc.frequency.setTargetAtTime(280 + rpmNorm * 320, now, 0.04);
      nitroBand.frequency.setTargetAtTime(980 + mph * 5.2, now, 0.05);
      nitroGain.gain.setTargetAtTime(0.16 * helmetScale, now, 0.04);
    } else {
      nitroGain.gain.setTargetAtTime(0.0001, now, 0.08);
    }

    if (sirenIntensity !== undefined) {
      sirenLevel = Math.max(0, Math.min(1, Number(sirenIntensity) || 0));
    }
    if (sirenDoppler !== undefined) {
      sirenDopplerTarget = Math.max(0.75, Math.min(1.28, Number(sirenDoppler) || 1));
    }
    if (sirenLevel > 0.01) {
      const rate = sirenLevel > 0.65 ? 2.6 : 1.15;
      sirenPhase = (sirenPhase + stepDt * rate) % 1;
      const sweep = 0.5 - 0.5 * Math.cos(sirenPhase * Math.PI * 2);
      const baseHz = (640 + sweep * 820) * sirenDopplerTarget;
      sirenOsc.frequency.setTargetAtTime(baseHz, now, 0.02);
      sirenHarmOsc.frequency.setTargetAtTime(baseHz * 2.0, now, 0.02);
      sirenFilter.frequency.setTargetAtTime(baseHz * 1.45, now, 0.03);
      sirenGain.gain.setTargetAtTime(0.02 + sirenLevel * 0.13, now, 0.05);
    } else {
      sirenGain.gain.setTargetAtTime(0.0001, now, 0.08);
    }

    const speedNorm = Math.min(1.25, mph / 145);
    const windAmt = Math.pow(speedNorm, 1.55);
    windBand.frequency.setTargetAtTime(320 + windAmt * 1120, now, 0.07);
    windGain.gain.setTargetAtTime(Math.max(0.0001, windAmt * 0.14 * helmetScale), now, 0.07);

    const slip = Math.max(0, Math.min(1, Number(brakeSlip) || 0));
    const gravel = Math.max(0, Math.min(1, Number(offRoad) || 0));
    const moveFactor = Math.min(1, mph / 20);

    if (slip > 0.16 && gravel < 0.4 && moveFactor > 0.15) {
      squealOsc.frequency.setTargetAtTime(820 + slip * 460 + speedNorm * 160, now, 0.04);
      squealFilter.frequency.setTargetAtTime(1240 + slip * 540, now, 0.04);
      squealGain.gain.setTargetAtTime(slip * moveFactor * 0.085, now, 0.04);
    } else {
      squealGain.gain.setTargetAtTime(0.0001, now, 0.06);
    }

    if (gravel > 0.06 && moveFactor > 0.1) {
      scrubFilter.frequency.setTargetAtTime(720 + mph * 7.5, now, 0.05);
      scrubGain.gain.setTargetAtTime(gravel * moveFactor * 0.17, now, 0.05);
    } else {
      scrubGain.gain.setTargetAtTime(0.0001, now, 0.06);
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
      stopNode(cylAOsc);
      stopNode(cylBOsc);
      stopNode(subOsc);
      stopNode(howlOsc);
      stopNode(lopeLfo);
      stopNode(nitroOsc);
      stopNode(nitroNoise);
      stopNode(sirenOsc);
      stopNode(sirenHarmOsc);
      stopNode(windSrc);
      stopNode(squealOsc);
      stopNode(scrubSrc);
      ctx.close().catch(() => {});
      ctx = null;
    }
    mixBus = null;
    compressor = null;
    masterGain = null;
    noiseBuffer = null;
    exhaustCurve = null;
    cylAOsc = null;
    cylBOsc = null;
    subOsc = null;
    howlOsc = null;
    lopeLfo = null;
    lopeDepth = null;
    exhaustShaper = null;
    exhaustFilter = null;
    engineGain = null;
    nitroOsc = null;
    nitroNoise = null;
    nitroBand = null;
    nitroGain = null;
    sirenOsc = null;
    sirenHarmOsc = null;
    sirenFilter = null;
    sirenGain = null;
    windSrc = null;
    windBand = null;
    windGain = null;
    squealOsc = null;
    squealFilter = null;
    squealGain = null;
    scrubSrc = null;
    scrubFilter = null;
    scrubGain = null;
    started = false;
  }

  return {
    unlock,
    setMuted,
    isMuted,
    setPaused,
    setSiren,
    updateEngine,
    playExhaustPop,
    playGearShift,
    playPunch,
    playWeaponClang,
    playKick,
    playGroan,
    playCrash,
    playWeaponSteal,
    playTireSqueal,
    playNitroBurst,
    playHorn,
    playCopAlert,
    playBusted,
    playVictoryRiff,
    playCashChime,
    dispose,
  };
}
