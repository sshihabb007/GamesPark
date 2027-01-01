function createNoiseBuffer(audioCtx) {
  const length = Math.max(1, Math.floor(audioCtx.sampleRate * 2.5));
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  let pink = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    pink = pink * 0.62 + white * 0.38;
    data[i] = Math.max(-1, Math.min(1, pink * 1.35));
  }
  return buffer;
}

function createTwinExhaustCurve(amount = 16) {
  const samples = 512;
  const curve = new Float32Array(samples);
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / samples - 1;
    const asym = x + 0.08 * x * x;
    curve[i] = ((3 + amount) * asym * 20 * deg) / (Math.PI + amount * Math.abs(asym));
  }
  return curve;
}

export function createMotoAudio(initialMuted = false) {
  let ctx = null;
  let mixBus = null;
  let compressor = null;
  let masterGain = null;
  let noiseBuffer = null;
  let exhaustCurve = null;

  let cylAOsc = null;
  let cylBOsc = null;
  let subThumpOsc = null;
  let intakeOsc = null;
  let lopeLfo = null;
  let lopeDepth = null;
  let intakeFilter = null;
  let intakeGain = null;
  let exhaustShaper = null;
  let exhaustFilter = null;
  let engineGain = null;

  let windSrc = null;
  let windBand = null;
  let windLow = null;
  let windGain = null;

  let scrubSrc = null;
  let scrubFilter = null;
  let scrubGain = null;

  let tireSquealOsc = null;
  let tireSquealFilter = null;
  let tireSquealGain = null;

  let muted = Boolean(initialMuted);
  let paused = false;
  let started = false;
  let prevThrottle = 0;
  let prevGear = 0;
  let lastPopAt = -10;
  let lastChirpAt = -10;
  let lastAbsAt = -10;
  let lastImpactAt = -10;
  let lastHornAt = -10;
  let decelBurbleTimer = 0;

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
      exhaustCurve = createTwinExhaustCurve(17);

      mixBus = ctx.createGain();
      mixBus.gain.value = 1.0;

      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -13;
      compressor.knee.value = 16;
      compressor.ratio.value = 5.5;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.14;

      masterGain = ctx.createGain();
      masterGain.gain.value = muted || paused ? 0.0001 : 0.46;

      mixBus.connect(compressor).connect(masterGain).connect(ctx.destination);

      cylAOsc = ctx.createOscillator();
      cylAOsc.type = 'sawtooth';
      cylAOsc.frequency.value = 36;

      cylBOsc = ctx.createOscillator();
      cylBOsc.type = 'sawtooth';
      cylBOsc.frequency.value = 54;

      subThumpOsc = ctx.createOscillator();
      subThumpOsc.type = 'triangle';
      subThumpOsc.frequency.value = 24;

      intakeOsc = ctx.createOscillator();
      intakeOsc.type = 'sawtooth';
      intakeOsc.frequency.value = 72;

      const cylAGain = ctx.createGain();
      cylAGain.gain.value = 0.36;
      const cylBGain = ctx.createGain();
      cylBGain.gain.value = 0.28;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.44;

      lopeLfo = ctx.createOscillator();
      lopeLfo.type = 'sine';
      lopeLfo.frequency.value = 11.5;

      lopeDepth = ctx.createGain();
      lopeDepth.gain.value = 0.11;

      intakeFilter = ctx.createBiquadFilter();
      intakeFilter.type = 'bandpass';
      intakeFilter.frequency.value = 460;
      intakeFilter.Q.value = 1.9;

      intakeGain = ctx.createGain();
      intakeGain.gain.value = 0.06;

      exhaustShaper = ctx.createWaveShaper();
      exhaustShaper.curve = exhaustCurve;
      exhaustShaper.oversample = '2x';

      exhaustFilter = ctx.createBiquadFilter();
      exhaustFilter.type = 'lowpass';
      exhaustFilter.frequency.value = 260;
      exhaustFilter.Q.value = 2.4;

      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0001;

      cylAOsc.connect(cylAGain).connect(exhaustShaper);
      cylBOsc.connect(cylBGain).connect(exhaustShaper);
      lopeLfo.connect(lopeDepth).connect(cylBGain.gain);
      subThumpOsc.connect(subGain).connect(exhaustFilter);
      intakeOsc.connect(intakeFilter).connect(intakeGain).connect(exhaustShaper);
      exhaustShaper.connect(exhaustFilter).connect(engineGain).connect(mixBus);

      windSrc = ctx.createBufferSource();
      windSrc.buffer = noiseBuffer;
      windSrc.loop = true;

      windBand = ctx.createBiquadFilter();
      windBand.type = 'bandpass';
      windBand.frequency.value = 420;
      windBand.Q.value = 0.75;

      windLow = ctx.createBiquadFilter();
      windLow.type = 'lowpass';
      windLow.frequency.value = 1800;

      windGain = ctx.createGain();
      windGain.gain.value = 0.0001;
      windSrc.connect(windBand).connect(windLow).connect(windGain).connect(mixBus);

      scrubSrc = ctx.createBufferSource();
      scrubSrc.buffer = noiseBuffer;
      scrubSrc.loop = true;

      scrubFilter = ctx.createBiquadFilter();
      scrubFilter.type = 'bandpass';
      scrubFilter.frequency.value = 1250;
      scrubFilter.Q.value = 1.6;

      scrubGain = ctx.createGain();
      scrubGain.gain.value = 0.0001;
      scrubSrc.connect(scrubFilter).connect(scrubGain).connect(mixBus);

      tireSquealOsc = ctx.createOscillator();
      tireSquealOsc.type = 'triangle';
      tireSquealOsc.frequency.value = 920;

      tireSquealFilter = ctx.createBiquadFilter();
      tireSquealFilter.type = 'bandpass';
      tireSquealFilter.frequency.value = 1480;
      tireSquealFilter.Q.value = 4.2;

      tireSquealGain = ctx.createGain();
      tireSquealGain.gain.value = 0.0001;
      tireSquealOsc.connect(tireSquealFilter).connect(tireSquealGain).connect(mixBus);

      const now = ctx.currentTime;
      cylAOsc.start(now);
      cylBOsc.start(now);
      subThumpOsc.start(now);
      intakeOsc.start(now);
      lopeLfo.start(now);
      windSrc.start(now);
      scrubSrc.start(now);
      tireSquealOsc.start(now);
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

  function playExhaustPop(intensity = 0.75) {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastPopAt < 0.065) return;
    lastPopAt = now;

    const lvl = Math.max(0.2, Math.min(1.25, Number(intensity) || 0.75));
    const jitter = 0.86 + Math.random() * 0.28;

    const popOsc = ctx.createOscillator();
    popOsc.type = 'triangle';
    popOsc.frequency.setValueAtTime(168 * jitter, now);
    popOsc.frequency.exponentialRampToValueAtTime(42, now + 0.065);
    const popGain = ctx.createGain();
    popGain.gain.setValueAtTime(0.22 * lvl, now);
    popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    popOsc.connect(popGain).connect(mixBus);
    popOsc.start(now);
    popOsc.stop(now + 0.085);

    const puffSrc = ctx.createBufferSource();
    puffSrc.buffer = noiseBuffer;
    const puffFlt = ctx.createBiquadFilter();
    puffFlt.type = 'bandpass';
    puffFlt.frequency.setValueAtTime(520 * jitter, now);
    puffFlt.frequency.exponentialRampToValueAtTime(175, now + 0.08);
    puffFlt.Q.value = 2.1;
    const puffGain = ctx.createGain();
    puffGain.gain.setValueAtTime(0.18 * lvl, now);
    puffGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    puffSrc.connect(puffFlt).connect(puffGain).connect(mixBus);
    puffSrc.start(now, Math.random() * 1.6, 0.1);
  }

  function playGearShift(direction = 1) {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;
    const up = Number(direction) >= 0;

    const clunk = ctx.createOscillator();
    clunk.type = 'triangle';
    clunk.frequency.setValueAtTime(up ? 310 : 240, now);
    clunk.frequency.exponentialRampToValueAtTime(up ? 95 : 74, now + 0.045);
    const clunkGain = ctx.createGain();
    clunkGain.gain.setValueAtTime(0.18, now);
    clunkGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.052);
    clunk.connect(clunkGain).connect(mixBus);
    clunk.start(now);
    clunk.stop(now + 0.058);

    const click = ctx.createOscillator();
    click.type = 'square';
    click.frequency.setValueAtTime(up ? 1420 : 1080, now);
    click.frequency.exponentialRampToValueAtTime(640, now + 0.022);
    const clickFlt = ctx.createBiquadFilter();
    clickFlt.type = 'bandpass';
    clickFlt.frequency.value = 1260;
    clickFlt.Q.value = 3.2;
    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.085, now);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
    click.connect(clickFlt).connect(clickGain).connect(mixBus);
    click.start(now);
    click.stop(now + 0.032);

    if (!up) {
      const blip = ctx.createOscillator();
      blip.type = 'sawtooth';
      blip.frequency.setValueAtTime(92, now + 0.015);
      blip.frequency.exponentialRampToValueAtTime(148, now + 0.08);
      blip.frequency.exponentialRampToValueAtTime(104, now + 0.16);
      const blipFlt = ctx.createBiquadFilter();
      blipFlt.type = 'lowpass';
      blipFlt.frequency.value = 640;
      const blipGain = ctx.createGain();
      blipGain.gain.setValueAtTime(0.09, now + 0.015);
      blipGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
      blip.connect(blipFlt).connect(blipGain).connect(mixBus);
      blip.start(now + 0.015);
      blip.stop(now + 0.18);
    }
  }

  function playStarterCrank(durationSec = 0.65) {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;
    const dur = Math.max(0.35, Math.min(1.2, Number(durationSec) || 0.65));

    const motor = ctx.createOscillator();
    motor.type = 'sawtooth';
    motor.frequency.setValueAtTime(195, now);
    motor.frequency.linearRampToValueAtTime(245, now + dur * 0.85);
    const motorFlt = ctx.createBiquadFilter();
    motorFlt.type = 'bandpass';
    motorFlt.frequency.value = 720;
    motorFlt.Q.value = 3.2;

    const motorGain = ctx.createGain();
    motorGain.gain.setValueAtTime(0.001, now);
    const strokes = 3;
    const step = (dur * 0.82) / strokes;
    for (let i = 0; i < strokes; i += 1) {
      const t0 = now + i * step;
      motorGain.gain.linearRampToValueAtTime(0.16, t0 + step * 0.35);
      motorGain.gain.linearRampToValueAtTime(0.06, t0 + step * 0.92);
    }
    motorGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    motor.connect(motorFlt).connect(motorGain).connect(mixBus);
    motor.start(now);
    motor.stop(now + dur + 0.02);

    const catchAt = now + dur * 0.74;
    const bark = ctx.createOscillator();
    bark.type = 'sawtooth';
    bark.frequency.setValueAtTime(48, catchAt);
    bark.frequency.exponentialRampToValueAtTime(98, catchAt + 0.13);
    bark.frequency.exponentialRampToValueAtTime(44, catchAt + 0.44);
    const barkFlt = ctx.createBiquadFilter();
    barkFlt.type = 'lowpass';
    barkFlt.frequency.setValueAtTime(840, catchAt);
    barkFlt.frequency.exponentialRampToValueAtTime(280, catchAt + 0.44);
    const barkGain = ctx.createGain();
    barkGain.gain.setValueAtTime(0.001, catchAt);
    barkGain.gain.linearRampToValueAtTime(0.28, catchAt + 0.06);
    barkGain.gain.exponentialRampToValueAtTime(0.0001, catchAt + 0.48);
    bark.connect(barkFlt).connect(barkGain).connect(mixBus);
    bark.start(catchAt);
    bark.stop(catchAt + 0.5);
  }

  function playEngineKill() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(52, now);
    osc.frequency.exponentialRampToValueAtTime(19, now + 0.28);
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(280, now);
    flt.frequency.exponentialRampToValueAtTime(90, now + 0.28);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    osc.connect(flt).connect(g).connect(mixBus);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  function playTireChirp(intensity = 0.7) {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastChirpAt < 0.09) return;
    lastChirpAt = now;

    const lvl = Math.max(0.2, Math.min(1.2, Number(intensity) || 0.7));
    const chirp = ctx.createOscillator();
    chirp.type = 'triangle';
    chirp.frequency.setValueAtTime(1180, now);
    chirp.frequency.exponentialRampToValueAtTime(760, now + 0.13);
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 1120;
    flt.Q.value = 5.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12 * lvl, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    chirp.connect(flt).connect(g).connect(mixBus);
    chirp.start(now);
    chirp.stop(now + 0.15);
  }

  function playHorn(durationSec = 0.26) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    if (now - lastHornAt < 0.16) return;
    lastHornAt = now;

    const dur = Math.max(0.12, Math.min(0.6, Number(durationSec) || 0.26));
    const tones = [412, 518];
    for (let i = 0; i < tones.length; i += 1) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(tones[i], now);
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = tones[i] * 2.1;
      flt.Q.value = 2.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.018);
      g.gain.setValueAtTime(0.13, now + dur - 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(flt).connect(g).connect(mixBus);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }
  }

  function playAbsPulse() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    if (now - lastAbsAt < 0.075) return;
    lastAbsAt = now;

    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.025);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
    osc.connect(g).connect(mixBus);
    osc.start(now);
    osc.stop(now + 0.032);
  }

  function playBonusChime() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const notes = [587.33, 880.0];
    for (let i = 0; i < notes.length; i += 1) {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[i], t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      osc.connect(g).connect(mixBus);
      osc.start(t);
      osc.stop(t + 0.26);
    }
  }

  function playLapChime(isFinish = false) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const notes = isFinish
      ? [523.25, 659.25, 783.99, 1046.5]
      : [523.25, 659.25, 783.99];
    for (let i = 0; i < notes.length; i += 1) {
      const t = now + i * 0.085;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[i], t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (isFinish && i === notes.length - 1 ? 0.52 : 0.24));
      osc.connect(g).connect(mixBus);
      osc.start(t);
      osc.stop(t + 0.56);
    }
  }

  function playImpact(intensity = 0.8) {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastImpactAt < 0.09) return;
    lastImpactAt = now;

    const lvl = Math.max(0.2, Math.min(1.4, Number(intensity) || 0.8));
    const thud = ctx.createOscillator();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(132, now);
    thud.frequency.exponentialRampToValueAtTime(34, now + 0.18);
    const thudGain = ctx.createGain();
    thudGain.gain.setValueAtTime(0.32 * lvl, now);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    thud.connect(thudGain).connect(mixBus);
    thud.start(now);
    thud.stop(now + 0.22);

    const scrape = ctx.createBufferSource();
    scrape.buffer = noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1680, now);
    flt.frequency.exponentialRampToValueAtTime(480, now + 0.18);
    flt.Q.value = 2.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22 * lvl, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    scrape.connect(flt).connect(g).connect(mixBus);
    scrape.start(now, Math.random() * 1.4, 0.22);
  }

  function updateEngine({
    rpm,
    maxRpm = 9000,
    speedKmh = 0,
    throttle = 0,
    clutch = 0,
    gear = 1,
    engineRunning = true,
    driftSlip = 0,
    offRoad = 0,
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
      scrubGain.gain.setTargetAtTime(0.0001, now, 0.05);
      tireSquealGain.gain.setTargetAtTime(0.0001, now, 0.05);
      return;
    }

    const speed = Math.max(0, Math.min(280, Number(speedKmh) || 0));
    const load = Math.max(0, Math.min(1, Number(throttle) || 0));
    const clutchAmt = Math.max(0, Math.min(1, Number(clutch) || 0));
    const safeGear = Math.max(0, Math.min(6, Math.round(Number(gear) || 0)));
    const capRpm = Math.max(5000, Number(maxRpm) || 9000);
    const running = Boolean(engineRunning);

    let effectiveRpm = Number(rpm);
    if (!Number.isFinite(effectiveRpm)) {
      const gearRanges = [
        [1150, 8600],
        [1200, 62],
        [34, 96],
        [66, 134],
        [98, 172],
        [130, 212],
        [162, 252],
      ];
      if (safeGear === 0) {
        effectiveRpm = 1200 + load * (capRpm * 0.78);
      } else {
        const [lo, hi] = gearRanges[safeGear] || [0, 240];
        const frac = Math.max(0, Math.min(1.08, (speed - lo * 0.45) / Math.max(25, hi - lo * 0.45)));
        effectiveRpm = 1250 + frac * (capRpm - 1400) + load * 480 + clutchAmt * load * 2600;
      }
    }
    effectiveRpm = Math.max(0, Math.min(capRpm * 1.06, effectiveRpm));
    const rpmNorm = Math.max(0, Math.min(1.08, effectiveRpm / capRpm));
    const freeRev = safeGear === 0 || clutchAmt > 0.22;

    if (safeGear !== prevGear && prevGear > 0 && safeGear > 0 && running) {
      playGearShift(safeGear > prevGear ? 1 : -1);
    }
    prevGear = safeGear;

    if (running && prevThrottle > 0.36 && load < 0.08 && rpmNorm > 0.48) {
      decelBurbleTimer = 0.42;
      playExhaustPop(0.55 + rpmNorm * 0.45);
    } else if (decelBurbleTimer > 0) {
      decelBurbleTimer -= Math.max(0.008, Number(dt) || 0.016);
      if (running && load < 0.08 && rpmNorm > 0.36 && Math.random() < 0.09) {
        playExhaustPop(0.32 + rpmNorm * 0.35);
      }
    }
    prevThrottle = load;

    if (!running) {
      engineGain.gain.setTargetAtTime(0.0001, now, 0.07);
    } else {
      const f0 = 26 + rpmNorm * 124 + (freeRev ? load * 16 : 0);
      cylAOsc.frequency.setTargetAtTime(f0, now, 0.028);
      cylBOsc.frequency.setTargetAtTime(f0 * 1.496, now, 0.028);
      subThumpOsc.frequency.setTargetAtTime(f0 * 0.5, now, 0.03);
      intakeOsc.frequency.setTargetAtTime(f0 * 2.015, now, 0.028);

      const lopeRate = Math.max(6, Math.min(28, f0 * 0.34));
      lopeLfo.frequency.setTargetAtTime(lopeRate, now, 0.05);
      lopeDepth.gain.setTargetAtTime(Math.max(0.02, 0.14 - rpmNorm * 0.09), now, 0.06);

      const cockpitScale = camMode === 'cockpit' ? 0.86 : 1.0;
      const cutoff = (185 + rpmNorm * 1450 + load * 620 + (freeRev ? 240 : 0)) * cockpitScale;
      exhaustFilter.frequency.setTargetAtTime(cutoff, now, 0.035);

      intakeFilter.frequency.setTargetAtTime(340 + rpmNorm * 1380 + load * 440, now, 0.04);
      intakeGain.gain.setTargetAtTime((0.03 + load * 0.18 + (freeRev ? 0.06 : 0)) * cockpitScale, now, 0.035);

      const targetEngineGain = (0.14 + load * 0.11 + rpmNorm * 0.1 + (freeRev ? -0.02 : 0.02)) * cockpitScale;
      engineGain.gain.setTargetAtTime(Math.max(0.06, targetEngineGain), now, 0.04);
    }

    const speedNorm = Math.min(1.2, speed / 185);
    const windAmt = Math.pow(speedNorm, 1.55);
    const helmetDamp = camMode === 'cockpit' ? 0.72 : 1.0;
    windBand.frequency.setTargetAtTime(280 + windAmt * 980, now, 0.08);
    windLow.frequency.setTargetAtTime(camMode === 'cockpit' ? 1150 : 2100, now, 0.08);
    windGain.gain.setTargetAtTime(Math.max(0.0001, windAmt * 0.14 * helmetDamp), now, 0.08);

    const slip = Math.max(0, Math.min(1, Number(driftSlip) || 0));
    const gravel = Math.max(0, Math.min(1, Number(offRoad) || 0));
    const moveFactor = Math.min(1, speed / 28);

    if (gravel > 0.05 && moveFactor > 0.08) {
      scrubFilter.frequency.setTargetAtTime(780 + speed * 5.2, now, 0.05);
      scrubGain.gain.setTargetAtTime(gravel * moveFactor * 0.16, now, 0.05);
    } else if (slip > 0.12 && moveFactor > 0.12) {
      scrubFilter.frequency.setTargetAtTime(1650 + slip * 720, now, 0.04);
      scrubGain.gain.setTargetAtTime(slip * moveFactor * 0.11, now, 0.04);
    } else {
      scrubGain.gain.setTargetAtTime(0.0001, now, 0.06);
    }

    if (slip > 0.18 && gravel < 0.35 && moveFactor > 0.18) {
      tireSquealOsc.frequency.setTargetAtTime(760 + slip * 420 + speedNorm * 180, now, 0.04);
      tireSquealFilter.frequency.setTargetAtTime(1180 + slip * 540, now, 0.04);
      tireSquealGain.gain.setTargetAtTime(slip * moveFactor * 0.075, now, 0.04);
    } else {
      tireSquealGain.gain.setTargetAtTime(0.0001, now, 0.06);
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
      stopNode(subThumpOsc);
      stopNode(intakeOsc);
      stopNode(lopeLfo);
      stopNode(windSrc);
      stopNode(scrubSrc);
      stopNode(tireSquealOsc);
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
    subThumpOsc = null;
    intakeOsc = null;
    lopeLfo = null;
    lopeDepth = null;
    intakeFilter = null;
    intakeGain = null;
    exhaustShaper = null;
    exhaustFilter = null;
    engineGain = null;
    windSrc = null;
    windBand = null;
    windLow = null;
    windGain = null;
    scrubSrc = null;
    scrubFilter = null;
    scrubGain = null;
    tireSquealOsc = null;
    tireSquealFilter = null;
    tireSquealGain = null;
    started = false;
  }

  return {
    unlock,
    setMuted,
    isMuted,
    setPaused,
    updateEngine,
    playStarterCrank,
    playEngineKill,
    playExhaustPop,
    playGearShift,
    playTireChirp,
    playHorn,
    playAbsPulse,
    playBonusChime,
    playLapChime,
    playImpact,
    dispose,
  };
}
