function createNoiseBuffer(audioCtx) {
  const length = Math.max(1, Math.floor(audioCtx.sampleRate * 2));
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function createV8DriveCurve(amount = 18) {
  const samples = 512;
  const curve = new Float32Array(samples);
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

export function createWastelandAudio(initialMuted = false) {
  let ctx = null;
  let mixBus = null;
  let compressor = null;
  let masterGain = null;
  let noiseBuffer = null;
  let driveCurve = null;

  let engineOscA = null;
  let engineOscB = null;
  let engineSubOsc = null;
  let engineShaper = null;
  let engineFilter = null;
  let engineGain = null;

  let nitroNoiseSrc = null;
  let nitroFilter = null;
  let nitroNoiseGain = null;
  let turboWhineOsc = null;
  let turboWhineGain = null;

  let sawOsc = null;
  let sawFilter = null;
  let sawGain = null;

  let muted = Boolean(initialMuted);
  let paused = false;
  let started = false;
  let lastGear = 1;
  let barrelToggle = 0;

  let lastGunshotAt = -10;
  let lastOverheatAt = -10;
  let lastExplosionAt = -10;
  let lastImpactAt = -10;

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
      driveCurve = createV8DriveCurve(20);

      mixBus = ctx.createGain();
      mixBus.gain.value = 1.0;

      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.16;

      masterGain = ctx.createGain();
      masterGain.gain.value = muted || paused ? 0.0001 : 0.44;

      mixBus.connect(compressor).connect(masterGain).connect(ctx.destination);

      engineOscA = ctx.createOscillator();
      engineOscA.type = 'sawtooth';
      engineOscA.frequency.value = 46;

      engineOscB = ctx.createOscillator();
      engineOscB.type = 'sawtooth';
      engineOscB.frequency.value = 69;

      engineSubOsc = ctx.createOscillator();
      engineSubOsc.type = 'sine';
      engineSubOsc.frequency.value = 28;

      const oscAGain = ctx.createGain();
      oscAGain.gain.value = 0.34;
      const oscBGain = ctx.createGain();
      oscBGain.gain.value = 0.24;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.42;

      engineShaper = ctx.createWaveShaper();
      engineShaper.curve = driveCurve;
      engineShaper.oversample = '2x';

      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 280;
      engineFilter.Q.value = 2.6;

      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0001;

      engineOscA.connect(oscAGain).connect(engineShaper);
      engineOscB.connect(oscBGain).connect(engineShaper);
      engineSubOsc.connect(subGain).connect(engineFilter);
      engineShaper.connect(engineFilter);
      engineFilter.connect(engineGain).connect(mixBus);

      nitroNoiseSrc = ctx.createBufferSource();
      nitroNoiseSrc.buffer = noiseBuffer;
      nitroNoiseSrc.loop = true;

      nitroFilter = ctx.createBiquadFilter();
      nitroFilter.type = 'bandpass';
      nitroFilter.frequency.value = 520;
      nitroFilter.Q.value = 1.1;

      nitroNoiseGain = ctx.createGain();
      nitroNoiseGain.gain.value = 0.0001;
      nitroNoiseSrc.connect(nitroFilter).connect(nitroNoiseGain).connect(mixBus);

      turboWhineOsc = ctx.createOscillator();
      turboWhineOsc.type = 'sine';
      turboWhineOsc.frequency.value = 720;

      turboWhineGain = ctx.createGain();
      turboWhineGain.gain.value = 0.0001;
      turboWhineOsc.connect(turboWhineGain).connect(mixBus);

      sawOsc = ctx.createOscillator();
      sawOsc.type = 'sawtooth';
      sawOsc.frequency.value = 92;

      sawFilter = ctx.createBiquadFilter();
      sawFilter.type = 'bandpass';
      sawFilter.frequency.value = 340;
      sawFilter.Q.value = 4.5;

      sawGain = ctx.createGain();
      sawGain.gain.value = 0.0001;
      sawOsc.connect(sawFilter).connect(sawGain).connect(mixBus);

      const now = ctx.currentTime;
      engineOscA.start(now);
      engineOscB.start(now);
      engineSubOsc.start(now);
      nitroNoiseSrc.start(now);
      turboWhineOsc.start(now);
      sawOsc.start(now);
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

  function setMuted(m) {
    muted = Boolean(m);
    syncMasterState();
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function playGearShiftBurp() {
    if (!ctx || !noiseBuffer || muted || paused) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(620, now);
    flt.frequency.exponentialRampToValueAtTime(190, now + 0.1);
    flt.Q.value = 2.4;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.085, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    src.connect(flt).connect(g).connect(mixBus);
    src.start(now);
    src.stop(now + 0.12);
  }

  function updateEngine({
    speedKmh = 0,
    throttle = 0,
    nitro = false,
    active = false,
    paused: nextPaused = false,
    hazardProximity = 0,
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
      nitroNoiseGain.gain.setTargetAtTime(0.0001, now, 0.05);
      turboWhineGain.gain.setTargetAtTime(0.0001, now, 0.05);
      sawGain.gain.setTargetAtTime(0.0001, now, 0.05);
      lastGear = 1;
      return;
    }

    const speed = Math.max(0, Math.min(260, Number(speedKmh) || 0));
    const load = Math.max(0, Math.min(1, Number(throttle) || 0));
    const nitroOn = Boolean(nitro);

    const gears = [0, 46, 88, 130, 168, 208, 265];
    let gear = 1;
    for (let i = 1; i < gears.length; i += 1) {
      if (speed >= gears[i - 1]) gear = i;
    }
    if (gear > lastGear && speed > 58) {
      playGearShiftBurp();
    }
    lastGear = gear;

    const gMin = gears[gear - 1];
    const gMax = gears[gear];
    const gFrac = Math.max(0, Math.min(1, (speed - gMin) / Math.max(1, gMax - gMin)));
    const rpmNorm = Math.min(1.15, 0.24 + gFrac * 0.72 + load * 0.14 + (nitroOn ? 0.16 : 0));
    const speedNorm = speed / 220;

    const baseFreq = 38 + rpmNorm * 68 + speedNorm * 34 + (nitroOn ? 18 : 0);
    engineOscA.frequency.setTargetAtTime(baseFreq, now, 0.04);
    engineOscB.frequency.setTargetAtTime(baseFreq * 1.495, now, 0.04);
    engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.04);

    const cutoff = 190 + rpmNorm * 780 + load * 340 + (nitroOn ? 580 : 0);
    engineFilter.frequency.setTargetAtTime(cutoff, now, 0.05);

    const targetEngineGain = 0.13 + load * 0.09 + speedNorm * 0.09 + (nitroOn ? 0.05 : 0);
    engineGain.gain.setTargetAtTime(targetEngineGain, now, 0.05);

    const targetNitroNoise = nitroOn ? 0.21 : speedNorm * 0.022;
    nitroNoiseGain.gain.setTargetAtTime(targetNitroNoise, now, 0.05);
    nitroFilter.frequency.setTargetAtTime(
      nitroOn ? 560 + speedNorm * 820 : 320,
      now,
      0.06
    );

    const targetWhine = nitroOn ? 0.072 : speedNorm > 0.62 ? 0.016 : 0.0001;
    turboWhineGain.gain.setTargetAtTime(targetWhine, now, 0.06);
    turboWhineOsc.frequency.setTargetAtTime(
      680 + speedNorm * 1050 + (nitroOn ? 460 : 0),
      now,
      0.05
    );

    const prox = Math.max(0, Math.min(1, Number(hazardProximity) || 0));
    if (prox > 0.04) {
      sawOsc.frequency.setTargetAtTime(76 + prox * 58, now, 0.06);
      sawFilter.frequency.setTargetAtTime(280 + prox * 620, now, 0.06);
      sawGain.gain.setTargetAtTime(prox * 0.14, now, 0.06);
    } else {
      sawGain.gain.setTargetAtTime(0.0001, now, 0.08);
    }
  }

  function playGunshot() {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastGunshotAt < 0.052) return;
    lastGunshotAt = now;

    barrelToggle = barrelToggle ? 0 : 1;
    const pitchJitter = (barrelToggle ? 1.04 : 0.96) * (0.97 + Math.random() * 0.06);

    const punchOsc = ctx.createOscillator();
    punchOsc.type = 'triangle';
    punchOsc.frequency.setValueAtTime(235 * pitchJitter, now);
    punchOsc.frequency.exponentialRampToValueAtTime(58, now + 0.052);
    const punchGain = ctx.createGain();
    punchGain.gain.setValueAtTime(0.24, now);
    punchGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.058);
    punchOsc.connect(punchGain).connect(mixBus);
    punchOsc.start(now);
    punchOsc.stop(now + 0.062);

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;
    const offset = Math.random() * 1.4;
    const crackFilter = ctx.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.setValueAtTime(2150 * pitchJitter, now);
    crackFilter.Q.value = 1.1;
    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.28, now);
    crackGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.044);
    noiseSrc.connect(crackFilter).connect(crackGain).connect(mixBus);
    noiseSrc.start(now, offset, 0.05);

    const clinkOsc = ctx.createOscillator();
    clinkOsc.type = 'sine';
    clinkOsc.frequency.setValueAtTime(4400 * pitchJitter, now + 0.008);
    clinkOsc.frequency.exponentialRampToValueAtTime(3200 * pitchJitter, now + 0.032);
    const clinkGain = ctx.createGain();
    clinkGain.gain.setValueAtTime(0.04, now + 0.008);
    clinkGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
    clinkOsc.connect(clinkGain).connect(mixBus);
    clinkOsc.start(now + 0.008);
    clinkOsc.stop(now + 0.038);
  }

  function playOverheat() {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastOverheatAt < 0.35) return;
    lastOverheatAt = now;

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(3600, now);
    flt.frequency.exponentialRampToValueAtTime(980, now + 0.62);
    flt.Q.value = 2.8;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.66);

    src.connect(flt).connect(g).connect(mixBus);
    src.start(now);
    src.stop(now + 0.68);

    const chirp = ctx.createOscillator();
    chirp.type = 'sawtooth';
    chirp.frequency.setValueAtTime(840, now);
    chirp.frequency.setValueAtTime(620, now + 0.09);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.07, now);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    chirp.connect(cg).connect(mixBus);
    chirp.start(now);
    chirp.stop(now + 0.22);
  }

  function playRocketLaunch() {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;

    const pop = ctx.createOscillator();
    pop.type = 'triangle';
    pop.frequency.setValueAtTime(195, now);
    pop.frequency.exponentialRampToValueAtTime(48, now + 0.14);
    const popGain = ctx.createGain();
    popGain.gain.setValueAtTime(0.32, now);
    popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    pop.connect(popGain).connect(mixBus);
    pop.start(now);
    pop.stop(now + 0.18);

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(420, now);
    flt.frequency.exponentialRampToValueAtTime(1750, now + 0.14);
    flt.frequency.exponentialRampToValueAtTime(460, now + 0.52);
    flt.Q.value = 1.6;

    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.01, now);
    wg.gain.linearRampToValueAtTime(0.32, now + 0.05);
    wg.gain.exponentialRampToValueAtTime(0.0001, now + 0.54);

    src.connect(flt).connect(wg).connect(mixBus);
    src.start(now);
    src.stop(now + 0.56);
  }

  function playExplosion(distFactor = 1) {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastExplosionAt < 0.045) return;
    lastExplosionAt = now;

    const att = Math.max(0.08, Math.min(1.4, Number(distFactor) || 1));

    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(112, now);
    subOsc.frequency.exponentialRampToValueAtTime(24, now + 0.62);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.56 * att, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.68);
    subOsc.connect(subGain).connect(mixBus);
    subOsc.start(now);
    subOsc.stop(now + 0.72);

    const crunchOsc = ctx.createOscillator();
    crunchOsc.type = 'sawtooth';
    crunchOsc.frequency.setValueAtTime(175, now);
    crunchOsc.frequency.exponentialRampToValueAtTime(32, now + 0.36);
    const crunchFlt = ctx.createBiquadFilter();
    crunchFlt.type = 'lowpass';
    crunchFlt.frequency.setValueAtTime(640 * att + 180, now);
    crunchFlt.frequency.exponentialRampToValueAtTime(95, now + 0.38);
    const crunchGain = ctx.createGain();
    crunchGain.gain.setValueAtTime(0.32 * att, now);
    crunchGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
    crunchOsc.connect(crunchFlt).connect(crunchGain).connect(mixBus);
    crunchOsc.start(now);
    crunchOsc.stop(now + 0.42);

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;
    const blastFlt = ctx.createBiquadFilter();
    blastFlt.type = 'lowpass';
    blastFlt.frequency.setValueAtTime(Math.max(420, 2200 * att), now);
    blastFlt.frequency.exponentialRampToValueAtTime(135, now + 0.82);
    const blastGain = ctx.createGain();
    blastGain.gain.setValueAtTime(0.46 * att, now);
    blastGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.88);
    noiseSrc.connect(blastFlt).connect(blastGain).connect(mixBus);
    noiseSrc.start(now);
    noiseSrc.stop(now + 0.9);
  }

  function playMetalImpact(intensity = 1) {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastImpactAt < 0.065) return;
    lastImpactAt = now;

    const lvl = Math.max(0.2, Math.min(1.5, Number(intensity) || 1));

    const thud = ctx.createOscillator();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(140 * (0.85 + lvl * 0.2), now);
    thud.frequency.exponentialRampToValueAtTime(34, now + 0.22);
    const thudGain = ctx.createGain();
    thudGain.gain.setValueAtTime(0.34 * lvl, now);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    thud.connect(thudGain).connect(mixBus);
    thud.start(now);
    thud.stop(now + 0.26);

    const clangFreqs = [490, 745];
    for (let i = 0; i < clangFreqs.length; i += 1) {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'square' : 'triangle';
      const base = clangFreqs[i] * (0.92 + Math.random() * 0.16);
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.72, now + 0.18);
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = base * 1.1;
      flt.Q.value = 5.0;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11 * lvl, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      osc.connect(flt).connect(g).connect(mixBus);
      osc.start(now);
      osc.stop(now + 0.22);
    }

    const scrapeSrc = ctx.createBufferSource();
    scrapeSrc.buffer = noiseBuffer;
    const scrapeFlt = ctx.createBiquadFilter();
    scrapeFlt.type = 'bandpass';
    scrapeFlt.frequency.setValueAtTime(1950, now);
    scrapeFlt.frequency.exponentialRampToValueAtTime(580, now + 0.22);
    scrapeFlt.Q.value = 2.2;
    const scrapeGain = ctx.createGain();
    scrapeGain.gain.setValueAtTime(0.24 * lvl, now);
    scrapeGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    scrapeSrc.connect(scrapeFlt).connect(scrapeGain).connect(mixBus);
    scrapeSrc.start(now, Math.random() * 1.2, 0.26);
  }

  function playTirePop() {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;

    const pop = ctx.createOscillator();
    pop.type = 'sawtooth';
    pop.frequency.setValueAtTime(280, now);
    pop.frequency.exponentialRampToValueAtTime(42, now + 0.08);
    const popGain = ctx.createGain();
    popGain.gain.setValueAtTime(0.36, now);
    popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    pop.connect(popGain).connect(mixBus);
    pop.start(now);
    pop.stop(now + 0.11);

    const hissSrc = ctx.createBufferSource();
    hissSrc.buffer = noiseBuffer;
    const hissFlt = ctx.createBiquadFilter();
    hissFlt.type = 'bandpass';
    hissFlt.frequency.setValueAtTime(3400, now + 0.02);
    hissFlt.frequency.exponentialRampToValueAtTime(760, now + 0.56);
    hissFlt.Q.value = 2.6;
    const hissGain = ctx.createGain();
    hissGain.gain.setValueAtTime(0.26, now + 0.02);
    hissGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);
    hissSrc.connect(hissFlt).connect(hissGain).connect(mixBus);
    hissSrc.start(now + 0.02);
    hissSrc.stop(now + 0.6);
  }

  function playRepair() {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;

    const weldSrc = ctx.createBufferSource();
    weldSrc.buffer = noiseBuffer;
    const weldFlt = ctx.createBiquadFilter();
    weldFlt.type = 'bandpass';
    weldFlt.frequency.setValueAtTime(2900, now);
    weldFlt.frequency.exponentialRampToValueAtTime(1600, now + 0.22);
    weldFlt.Q.value = 3.5;
    const weldGain = ctx.createGain();
    weldGain.gain.setValueAtTime(0.18, now);
    weldGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    weldSrc.connect(weldFlt).connect(weldGain).connect(mixBus);
    weldSrc.start(now);
    weldSrc.stop(now + 0.26);

    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < notes.length; i += 1) {
      const startAt = now + 0.04 + i * 0.06;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[i], startAt);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, startAt);
      g.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.28);
      osc.connect(g).connect(mixBus);
      osc.start(startAt);
      osc.stop(startAt + 0.3);
    }
  }

  function playKoSting() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(130, now);
    sub.frequency.exponentialRampToValueAtTime(48, now + 0.32);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.36, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    sub.connect(subGain).connect(mixBus);
    sub.start(now);
    sub.stop(now + 0.37);

    const chord = [293.66, 440.0, 587.33, 739.99];
    for (let i = 0; i < chord.length; i += 1) {
      const startAt = now + i * 0.032;
      const osc = ctx.createOscillator();
      osc.type = i < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(chord[i], startAt);
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(2400, startAt);
      flt.frequency.exponentialRampToValueAtTime(620, startAt + 0.38);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.13, startAt);
      g.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.42);
      osc.connect(flt).connect(g).connect(mixBus);
      osc.start(startAt);
      osc.stop(startAt + 0.44);
    }
  }

  function playStartHorn() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;

    const freqs = [185.0, 233.08, 370.0];
    for (let i = 0; i < freqs.length; i += 1) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freqs[i] * 0.96, now);
      osc.frequency.exponentialRampToValueAtTime(freqs[i], now + 0.08);
      osc.frequency.setValueAtTime(freqs[i], now + 0.56);
      osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.94, now + 0.82);

      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(1150, now);
      flt.Q.value = 2.4;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(i === 2 ? 0.09 : 0.16, now + 0.06);
      g.gain.setValueAtTime(i === 2 ? 0.085 : 0.15, now + 0.54);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.86);

      osc.connect(flt).connect(g).connect(mixBus);
      osc.start(now);
      osc.stop(now + 0.88);
    }
  }

  function playVictory() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;

    const melody = [
      { f: 392.0, t: 0.0, d: 0.18 },
      { f: 523.25, t: 0.11, d: 0.18 },
      { f: 659.25, t: 0.22, d: 0.2 },
      { f: 783.99, t: 0.34, d: 0.26 },
      { f: 1046.5, t: 0.48, d: 0.56 },
    ];
    for (let i = 0; i < melody.length; i += 1) {
      const note = melody[i];
      const startAt = now + note.t;
      const osc = ctx.createOscillator();
      osc.type = i === melody.length - 1 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(note.f, startAt);

      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 2600;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, startAt);
      g.gain.linearRampToValueAtTime(0.16, startAt + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, startAt + note.d);

      osc.connect(flt).connect(g).connect(mixBus);
      osc.start(startAt);
      osc.stop(startAt + note.d + 0.03);
    }

    const chord = [523.25, 659.25, 783.99];
    for (let i = 0; i < chord.length; i += 1) {
      const startAt = now + 0.48;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(chord[i], startAt);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.09, startAt);
      g.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.62);
      osc.connect(g).connect(mixBus);
      osc.start(startAt);
      osc.stop(startAt + 0.66);
    }
  }

  function playWreck() {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;

    const stall = ctx.createOscillator();
    stall.type = 'sawtooth';
    stall.frequency.setValueAtTime(175, now);
    stall.frequency.exponentialRampToValueAtTime(24, now + 0.82);
    const stallFlt = ctx.createBiquadFilter();
    stallFlt.type = 'lowpass';
    stallFlt.frequency.setValueAtTime(920, now);
    stallFlt.frequency.exponentialRampToValueAtTime(110, now + 0.82);
    const stallGain = ctx.createGain();
    stallGain.gain.setValueAtTime(0.28, now);
    stallGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.86);
    stall.connect(stallFlt).connect(stallGain).connect(mixBus);
    stall.start(now);
    stall.stop(now + 0.9);

    const crunchSrc = ctx.createBufferSource();
    crunchSrc.buffer = noiseBuffer;
    const crunchFlt = ctx.createBiquadFilter();
    crunchFlt.type = 'lowpass';
    crunchFlt.frequency.setValueAtTime(1400, now);
    crunchFlt.frequency.exponentialRampToValueAtTime(160, now + 0.46);
    const crunchGain = ctx.createGain();
    crunchGain.gain.setValueAtTime(0.32, now);
    crunchGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    crunchSrc.connect(crunchFlt).connect(crunchGain).connect(mixBus);
    crunchSrc.start(now);
    crunchSrc.stop(now + 0.5);

    const drop = [261.63, 220.0, 174.61, 130.81];
    for (let i = 0; i < drop.length; i += 1) {
      const startAt = now + 0.1 + i * 0.14;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(drop[i], startAt);
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 780;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, startAt);
      g.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.24);
      osc.connect(flt).connect(g).connect(mixBus);
      osc.start(startAt);
      osc.stop(startAt + 0.26);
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
      stopNode(engineOscA);
      stopNode(engineOscB);
      stopNode(engineSubOsc);
      stopNode(nitroNoiseSrc);
      stopNode(turboWhineOsc);
      stopNode(sawOsc);
      ctx.close().catch(() => {});
      ctx = null;
    }
    mixBus = null;
    compressor = null;
    masterGain = null;
    noiseBuffer = null;
    engineOscA = null;
    engineOscB = null;
    engineSubOsc = null;
    engineShaper = null;
    engineFilter = null;
    engineGain = null;
    nitroNoiseSrc = null;
    nitroFilter = null;
    nitroNoiseGain = null;
    turboWhineOsc = null;
    turboWhineGain = null;
    sawOsc = null;
    sawFilter = null;
    sawGain = null;
    started = false;
  }

  return {
    unlock,
    setMuted,
    isMuted,
    updateEngine,
    playGunshot,
    playOverheat,
    playRocketLaunch,
    playExplosion,
    playMetalImpact,
    playTirePop,
    playRepair,
    playKoSting,
    playStartHorn,
    playVictory,
    playWreck,
    dispose,
  };
}
