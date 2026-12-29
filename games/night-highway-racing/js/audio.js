export function createRacingAudio(initialMuted = false) {
  let ctx = null;
  let masterGain = null;
  let engineGain = null;
  let engineOscA = null;
  let engineOscB = null;
  let engineSubOsc = null;
  let engineFilter = null;
  let nitroNoiseGain = null;
  let nitroFilter = null;
  let turboWhineOsc = null;
  let turboWhineGain = null;
  let squealGain = null;
  let squealFilter = null;
  let noiseBuffer = null;

  let muted = Boolean(initialMuted);
  let paused = false;
  let started = false;
  let lastGear = 1;

  function buildNoiseBuffer(audioCtx) {
    const length = audioCtx.sampleRate * 2;
    const buf = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended' && !muted && !paused) {
        ctx.resume().catch(() => {});
      }
      return true;
    }
    const AudioCtx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AudioCtx) return false;

    try {
      ctx = new AudioCtx();
      noiseBuffer = buildNoiseBuffer(ctx);

      masterGain = ctx.createGain();
      masterGain.gain.value = muted || paused ? 0.0001 : 0.42;
      masterGain.connect(ctx.destination);

      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 320;
      engineFilter.Q.value = 2.4;

      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0001;

      engineOscA = ctx.createOscillator();
      engineOscA.type = 'sawtooth';
      engineOscA.frequency.value = 58;

      engineOscB = ctx.createOscillator();
      engineOscB.type = 'triangle';
      engineOscB.frequency.value = 116;

      engineSubOsc = ctx.createOscillator();
      engineSubOsc.type = 'sine';
      engineSubOsc.frequency.value = 36;

      const oscAGain = ctx.createGain();
      oscAGain.gain.value = 0.36;
      const oscBGain = ctx.createGain();
      oscBGain.gain.value = 0.28;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.34;

      engineOscA.connect(oscAGain).connect(engineFilter);
      engineOscB.connect(oscBGain).connect(engineFilter);
      engineSubOsc.connect(subGain).connect(engineFilter);
      engineFilter.connect(engineGain).connect(masterGain);

      const nitroSrc = ctx.createBufferSource();
      nitroSrc.buffer = noiseBuffer;
      nitroSrc.loop = true;

      nitroFilter = ctx.createBiquadFilter();
      nitroFilter.type = 'bandpass';
      nitroFilter.frequency.value = 420;
      nitroFilter.Q.value = 1.2;

      nitroNoiseGain = ctx.createGain();
      nitroNoiseGain.gain.value = 0.0001;
      nitroSrc.connect(nitroFilter).connect(nitroNoiseGain).connect(masterGain);

      turboWhineOsc = ctx.createOscillator();
      turboWhineOsc.type = 'sine';
      turboWhineOsc.frequency.value = 680;
      turboWhineGain = ctx.createGain();
      turboWhineGain.gain.value = 0.0001;
      turboWhineOsc.connect(turboWhineGain).connect(masterGain);

      const squealSrc = ctx.createBufferSource();
      squealSrc.buffer = noiseBuffer;
      squealSrc.loop = true;

      squealFilter = ctx.createBiquadFilter();
      squealFilter.type = 'bandpass';
      squealFilter.frequency.value = 1850;
      squealFilter.Q.value = 11.5;

      squealGain = ctx.createGain();
      squealGain.gain.value = 0.0001;
      squealSrc.connect(squealFilter).connect(squealGain).connect(masterGain);

      const now = ctx.currentTime;
      engineOscA.start(now);
      engineOscB.start(now);
      engineSubOsc.start(now);
      nitroSrc.start(now);
      turboWhineOsc.start(now);
      squealSrc.start(now);
      started = true;

      if (ctx.state === 'suspended' && !muted && !paused) {
        ctx.resume().catch(() => {});
      }
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function syncMasterGain() {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    const target = muted || paused ? 0.0001 : 0.42;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(target, now, 0.035);
    if ((muted || paused) && ctx.state === 'running') {
      ctx.suspend().catch(() => {});
    } else if (!muted && !paused && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function unlock() {
    ensureContext();
    syncMasterGain();
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    syncMasterGain();
    return muted;
  }

  function toggleMuted() {
    return setMuted(!muted);
  }

  function isMuted() {
    return muted;
  }

  function setPaused(nextPaused) {
    paused = Boolean(nextPaused);
    syncMasterGain();
  }

  function playGearShift() {
    if (muted || paused || !ctx || !noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1400, now);
    flt.frequency.exponentialRampToValueAtTime(520, now + 0.09);
    flt.Q.value = 3.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    src.connect(flt).connect(g).connect(masterGain);
    src.start(now);
    src.stop(now + 0.1);
  }

  function updateEngine({
    speedKmh = 0,
    nitroActive = false,
    brakeIntensity = 0,
    steerIntensity = 0,
    active = false,
  } = {}) {
    if (!started || !ctx || muted || paused) return;
    const now = ctx.currentTime;

    if (!active) {
      engineGain.gain.setTargetAtTime(0.0001, now, 0.08);
      nitroNoiseGain.gain.setTargetAtTime(0.0001, now, 0.06);
      turboWhineGain.gain.setTargetAtTime(0.0001, now, 0.06);
      squealGain.gain.setTargetAtTime(0.0001, now, 0.05);
      return;
    }

    const clampedSpeed = Math.max(0, Math.min(295, speedKmh));
    const gearThresholds = [0, 58, 108, 155, 202, 245, 296];
    let gear = 1;
    for (let i = 1; i < gearThresholds.length; i += 1) {
      if (clampedSpeed >= gearThresholds[i - 1]) gear = i;
    }
    if (gear > lastGear && clampedSpeed > 75) {
      playGearShift();
    }
    lastGear = gear;

    const gearMin = gearThresholds[gear - 1];
    const gearMax = gearThresholds[gear];
    const gearProgress = Math.max(0, Math.min(1, (clampedSpeed - gearMin) / Math.max(1, gearMax - gearMin)));
    const rpmNorm = 0.28 + gearProgress * 0.72;
    const speedNorm = clampedSpeed / 292;

    const baseFreq = 48 + rpmNorm * 82 + speedNorm * 46 + (nitroActive ? 22 : 0);
    engineOscA.frequency.setTargetAtTime(baseFreq, now, 0.04);
    engineOscB.frequency.setTargetAtTime(baseFreq * 1.99, now, 0.04);
    engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.04);
    engineFilter.frequency.setTargetAtTime(240 + rpmNorm * 950 + (nitroActive ? 650 : 0), now, 0.05);
    engineGain.gain.setTargetAtTime(0.14 + speedNorm * 0.14 + (nitroActive ? 0.05 : 0), now, 0.06);

    const targetNitroNoise = nitroActive ? 0.22 : speedNorm * 0.028;
    nitroNoiseGain.gain.setTargetAtTime(targetNitroNoise, now, 0.06);
    nitroFilter.frequency.setTargetAtTime(nitroActive ? 540 + speedNorm * 780 : 320, now, 0.06);

    turboWhineGain.gain.setTargetAtTime(nitroActive ? 0.065 : speedNorm > 0.65 ? 0.018 : 0.0001, now, 0.07);
    turboWhineOsc.frequency.setTargetAtTime(620 + speedNorm * 1120 + (nitroActive ? 420 : 0), now, 0.05);

    const tireSlip = Math.max(
      brakeIntensity * (clampedSpeed > 75 ? 0.95 : 0.2),
      Math.max(0, steerIntensity - 0.58) * (clampedSpeed > 155 ? 0.75 : 0)
    );
    squealGain.gain.setTargetAtTime(tireSlip > 0.08 ? Math.min(0.16, tireSlip * 0.15) : 0.0001, now, 0.04);
    squealFilter.frequency.setTargetAtTime(1650 + tireSlip * 650, now, 0.04);
  }

  function playNitroIgnite() {
    if (!ensureContext() || muted || paused || !ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.24);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    osc.connect(g).connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  function playNearMiss(combo = 1) {
    if (!ensureContext() || muted || paused || !ctx || !noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1900, now);
    flt.frequency.exponentialRampToValueAtTime(260, now + 0.24);
    flt.Q.value = 2.0;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.linearRampToValueAtTime(0.24, now + 0.05);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    src.connect(flt).connect(ng).connect(masterGain);
    src.start(now);
    src.stop(now + 0.27);

    const semitones = Math.min(14, (Math.max(1, combo) - 1) * 1.5);
    const freq = 523.25 * Math.pow(2, semitones / 12);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + 0.14);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.14, now);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    osc.connect(cg).connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  function playCollision(severity = 1) {
    if (!ensureContext() || muted || paused || !ctx || !noiseBuffer) return;
    const now = ctx.currentTime;
    const level = Math.max(0.35, Math.min(1.2, severity));

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(118 * level, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.28);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.34 * level, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    osc.connect(g).connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.31);

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(1250, now);
    flt.frequency.exponentialRampToValueAtTime(180, now + 0.26);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.28 * level, now);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    src.connect(flt).connect(ng).connect(masterGain);
    src.start(now);
    src.stop(now + 0.29);
  }

  function playUiClick() {
    if (!ensureContext() || muted || paused || !ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.045);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    osc.connect(g).connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  function playFinish(victory = true) {
    if (!ensureContext() || muted || paused || !ctx) return;
    const now = ctx.currentTime;
    const notes = victory ? [523.25, 659.25, 783.99, 1046.5] : [311.13, 277.18, 233.08, 174.61];
    notes.forEach((freq, idx) => {
      const startAt = now + idx * 0.09;
      const osc = ctx.createOscillator();
      osc.type = victory ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, startAt);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, startAt);
      g.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.28);
      osc.connect(g).connect(masterGain);
      osc.start(startAt);
      osc.stop(startAt + 0.3);
    });
  }

  function dispose() {
    if (ctx) {
      ctx.close().catch(() => {});
      ctx = null;
    }
    started = false;
  }

  return {
    unlock,
    setMuted,
    toggleMuted,
    isMuted,
    setPaused,
    updateEngine,
    playNitroIgnite,
    playNearMiss,
    playCollision,
    playUiClick,
    playFinish,
    dispose,
  };
}
