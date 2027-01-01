function createNoiseBuffer(audioCtx) {
  const length = Math.max(1, Math.floor(audioCtx.sampleRate * 2));
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

export function createToyAudio(initialMuted = false) {
  let ctx = null;
  let mixBus = null;
  let compressor = null;
  let masterGain = null;
  let noiseBuffer = null;

  let motorOscA = null;
  let motorOscB = null;
  let motorWhineOsc = null;
  let motorFilter = null;
  let motorGain = null;
  let motorWhineGain = null;

  let airNoiseSrc = null;
  let airFilter = null;
  let airGain = null;

  let driftOsc = null;
  let driftFilter = null;
  let driftGain = null;

  let muted = Boolean(initialMuted);
  let paused = false;
  let started = false;

  let lastStarAt = -10;
  let lastBumpAt = -10;
  let lastStuntAt = -10;
  let lastStripAt = -10;
  let lastMeowAt = -10;
  let lastWhistleAt = -10;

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

      mixBus = ctx.createGain();
      mixBus.gain.value = 1.0;

      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 16;
      compressor.ratio.value = 5;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.14;

      masterGain = ctx.createGain();
      masterGain.gain.value = muted || paused ? 0.0001 : 0.42;

      mixBus.connect(compressor).connect(masterGain).connect(ctx.destination);

      motorOscA = ctx.createOscillator();
      motorOscA.type = 'triangle';
      motorOscA.frequency.value = 135;

      motorOscB = ctx.createOscillator();
      motorOscB.type = 'sawtooth';
      motorOscB.frequency.value = 270;

      const oscAGain = ctx.createGain();
      oscAGain.gain.value = 0.52;
      const oscBGain = ctx.createGain();
      oscBGain.gain.value = 0.18;

      motorFilter = ctx.createBiquadFilter();
      motorFilter.type = 'lowpass';
      motorFilter.frequency.value = 620;
      motorFilter.Q.value = 2.2;

      motorGain = ctx.createGain();
      motorGain.gain.value = 0.0001;

      motorOscA.connect(oscAGain).connect(motorFilter);
      motorOscB.connect(oscBGain).connect(motorFilter);
      motorFilter.connect(motorGain).connect(mixBus);

      motorWhineOsc = ctx.createOscillator();
      motorWhineOsc.type = 'sine';
      motorWhineOsc.frequency.value = 520;

      motorWhineGain = ctx.createGain();
      motorWhineGain.gain.value = 0.0001;
      motorWhineOsc.connect(motorWhineGain).connect(mixBus);

      airNoiseSrc = ctx.createBufferSource();
      airNoiseSrc.buffer = noiseBuffer;
      airNoiseSrc.loop = true;

      airFilter = ctx.createBiquadFilter();
      airFilter.type = 'bandpass';
      airFilter.frequency.value = 900;
      airFilter.Q.value = 1.4;

      airGain = ctx.createGain();
      airGain.gain.value = 0.0001;
      airNoiseSrc.connect(airFilter).connect(airGain).connect(mixBus);

      driftOsc = ctx.createOscillator();
      driftOsc.type = 'triangle';
      driftOsc.frequency.value = 880;

      driftFilter = ctx.createBiquadFilter();
      driftFilter.type = 'bandpass';
      driftFilter.frequency.value = 1280;
      driftFilter.Q.value = 4.2;

      driftGain = ctx.createGain();
      driftGain.gain.value = 0.0001;
      driftOsc.connect(driftFilter).connect(driftGain).connect(mixBus);

      const now = ctx.currentTime;
      motorOscA.start(now);
      motorOscB.start(now);
      motorWhineOsc.start(now);
      airNoiseSrc.start(now);
      driftOsc.start(now);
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
    masterGain.gain.setTargetAtTime(silent ? 0.0001 : 0.42, now, 0.03);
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
    const want = Boolean(nextPaused);
    if (want !== paused) {
      paused = want;
      syncMasterState();
    }
    return paused;
  }

  function updateEngine({
    speedKmh = 0,
    throttle = 0,
    nitro = false,
    airborne = false,
    drifting = false,
    active = false,
    paused: nextPaused = false,
  } = {}) {
    const wantPaused = Boolean(nextPaused);
    if (wantPaused !== paused) {
      paused = wantPaused;
      syncMasterState();
    }

    if (!started || !ctx || muted || paused) return;
    const now = ctx.currentTime;

    if (!active) {
      motorGain.gain.setTargetAtTime(0.0001, now, 0.06);
      motorWhineGain.gain.setTargetAtTime(0.0001, now, 0.05);
      airGain.gain.setTargetAtTime(0.0001, now, 0.05);
      driftGain.gain.setTargetAtTime(0.0001, now, 0.04);
      return;
    }

    const speed = Math.max(0, Math.min(260, Number(speedKmh) || 0));
    const load = Math.max(0, Math.min(1, Number(throttle) || 0));
    const speedNorm = speed / 180;
    const nitroOn = Boolean(nitro);
    const inAir = Boolean(airborne);
    const isDrift = Boolean(drifting) && !inAir && speed > 36;

    const rcBase = 115 + speedNorm * 195 + load * 42 + (nitroOn ? 58 : 0) + (inAir ? 26 : 0);
    motorOscA.frequency.setTargetAtTime(rcBase, now, 0.035);
    motorOscB.frequency.setTargetAtTime(rcBase * 2.01, now, 0.035);
    motorFilter.frequency.setTargetAtTime(
      480 + speedNorm * 1450 + load * 420 + (nitroOn ? 780 : 0),
      now,
      0.045
    );

    const targetMotorGain = inAir
      ? 0.055 + load * 0.03
      : 0.085 + load * 0.055 + speedNorm * 0.055 + (nitroOn ? 0.03 : 0);
    motorGain.gain.setTargetAtTime(targetMotorGain, now, 0.045);

    const whineFreq = 440 + speedNorm * 1380 + (nitroOn ? 520 : 0);
    motorWhineOsc.frequency.setTargetAtTime(whineFreq, now, 0.04);
    const targetWhine = nitroOn ? 0.068 : 0.014 + speedNorm * 0.028;
    motorWhineGain.gain.setTargetAtTime(targetWhine, now, 0.05);

    const targetAir = inAir ? 0.085 : nitroOn ? 0.11 : speedNorm * 0.018;
    airGain.gain.setTargetAtTime(targetAir, now, 0.05);
    airFilter.frequency.setTargetAtTime(
      inAir ? 1350 : nitroOn ? 920 + speedNorm * 900 : 620 + speedNorm * 440,
      now,
      0.05
    );

    if (isDrift) {
      driftOsc.frequency.setTargetAtTime(760 + speedNorm * 380, now, 0.04);
      driftGain.gain.setTargetAtTime(0.042, now, 0.035);
    } else {
      driftGain.gain.setTargetAtTime(0.0001, now, 0.04);
    }
  }

  function playCountdownBeep(step = 3) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const isGo = step === 'go' || step === 'GO' || step === 0;

    if (isGo) {
      const chord = [523.25, 659.25, 783.99, 1046.5];
      for (let i = 0; i < chord.length; i += 1) {
        const startAt = now + i * 0.022;
        const osc = ctx.createOscillator();
        osc.type = i === chord.length - 1 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(chord[i], startAt);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, startAt);
        g.gain.linearRampToValueAtTime(0.16, startAt + 0.016);
        g.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.42);

        osc.connect(g).connect(mixBus);
        osc.start(startAt);
        osc.stop(startAt + 0.45);
      }
      return;
    }

    const pitchMap = { 3: 440.0, 2: 523.25, 1: 659.25 };
    const freq = pitchMap[Number(step)] || 523.25;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.03, now + 0.09);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);

    osc.connect(g).connect(mixBus);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  function playPerfectLaunch() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const notes = [587.33, 739.99, 880.0, 1174.66, 1479.98];

    for (let i = 0; i < notes.length; i += 1) {
      const startAt = now + i * 0.038;
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(notes[i], startAt);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, startAt);
      g.gain.linearRampToValueAtTime(0.16, startAt + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.34);

      osc.connect(g).connect(mixBus);
      osc.start(startAt);
      osc.stop(startAt + 0.37);
    }

    if (noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(640, now);
      flt.frequency.exponentialRampToValueAtTime(2400, now + 0.28);
      flt.Q.value = 1.6;

      const wg = ctx.createGain();
      wg.gain.setValueAtTime(0.001, now);
      wg.gain.linearRampToValueAtTime(0.16, now + 0.04);
      wg.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

      src.connect(flt).connect(wg).connect(mixBus);
      src.start(now);
      src.stop(now + 0.34);
    }
  }

  function playStuntWhoosh(trickIndex = 0) {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - lastStuntAt < 0.09) return;
    lastStuntAt = now;

    const lift = 1 + (Math.max(0, Number(trickIndex) || 0) % 4) * 0.12;

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(420 * lift, now);
    flt.frequency.exponentialRampToValueAtTime(2300 * lift, now + 0.18);
    flt.frequency.exponentialRampToValueAtTime(760 * lift, now + 0.36);
    flt.Q.value = 2.0;

    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.linearRampToValueAtTime(0.24, now + 0.06);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    src.connect(flt).connect(ng).connect(mixBus);
    src.start(now);
    src.stop(now + 0.4);

    const chirp = ctx.createOscillator();
    chirp.type = 'sine';
    chirp.frequency.setValueAtTime(360 * lift, now);
    chirp.frequency.exponentialRampToValueAtTime(980 * lift, now + 0.22);

    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.001, now);
    cg.gain.linearRampToValueAtTime(0.14, now + 0.03);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    chirp.connect(cg).connect(mixBus);
    chirp.start(now);
    chirp.stop(now + 0.28);
  }

  function playProLanding(combo = 1) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const semitoneBoost = Math.min(6, Math.max(0, (Number(combo) || 1) - 1));
    const ratio = Math.pow(2, semitoneBoost / 12);
    const chord = [523.25, 659.25, 783.99, 1046.5];

    for (let i = 0; i < chord.length; i += 1) {
      const startAt = now + i * 0.03;
      const osc = ctx.createOscillator();
      osc.type = i < 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(chord[i] * ratio, startAt);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, startAt);
      g.gain.linearRampToValueAtTime(0.17, startAt + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.46);

      osc.connect(g).connect(mixBus);
      osc.start(startAt);
      osc.stop(startAt + 0.49);
    }

    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(165, now);
    thump.frequency.exponentialRampToValueAtTime(62, now + 0.12);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.22, now);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    thump.connect(tg).connect(mixBus);
    thump.start(now);
    thump.stop(now + 0.16);
  }

  function playBail() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;

    const boing = ctx.createOscillator();
    boing.type = 'triangle';
    boing.frequency.setValueAtTime(310, now);
    boing.frequency.exponentialRampToValueAtTime(115, now + 0.16);
    boing.frequency.exponentialRampToValueAtTime(205, now + 0.28);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    boing.connect(g).connect(mixBus);
    boing.start(now);
    boing.stop(now + 0.36);
  }

  function playShieldActivate() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;

    const sweep = ctx.createOscillator();
    sweep.type = 'sine';
    sweep.frequency.setValueAtTime(320, now);
    sweep.frequency.exponentialRampToValueAtTime(1180, now + 0.24);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.2, now + 0.04);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    sweep.connect(sg).connect(mixBus);
    sweep.start(now);
    sweep.stop(now + 0.32);

    const shimmer = ctx.createOscillator();
    shimmer.type = 'triangle';
    shimmer.frequency.setValueAtTime(1318.5, now + 0.08);
    shimmer.frequency.exponentialRampToValueAtTime(1567.98, now + 0.28);
    const shg = ctx.createGain();
    shg.gain.setValueAtTime(0.11, now + 0.08);
    shg.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
    shimmer.connect(shg).connect(mixBus);
    shimmer.start(now + 0.08);
    shimmer.stop(now + 0.34);
  }

  function playShieldPop() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;

    const pop = ctx.createOscillator();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(280, now);
    pop.frequency.exponentialRampToValueAtTime(980, now + 0.065);
    pop.frequency.exponentialRampToValueAtTime(190, now + 0.17);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.32, now);
    pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    pop.connect(pg).connect(mixBus);
    pop.start(now);
    pop.stop(now + 0.22);

    const pulse = ctx.createOscillator();
    pulse.type = 'triangle';
    pulse.frequency.setValueAtTime(640, now + 0.02);
    pulse.frequency.exponentialRampToValueAtTime(220, now + 0.28);
    const pug = ctx.createGain();
    pug.gain.setValueAtTime(0.18, now + 0.02);
    pug.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    pulse.connect(pug).connect(mixBus);
    pulse.start(now + 0.02);
    pulse.stop(now + 0.32);
  }

  function playSpeedStrip() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    if (now - lastStripAt < 0.12) return;
    lastStripAt = now;

    const arp = [523.25, 659.25, 783.99, 987.77, 1318.51];
    for (let i = 0; i < arp.length; i += 1) {
      const startAt = now + i * 0.036;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(arp[i], startAt);

      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(2800, startAt);
      flt.frequency.exponentialRampToValueAtTime(900, startAt + 0.16);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, startAt);
      g.gain.linearRampToValueAtTime(0.12, startAt + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.18);

      osc.connect(flt).connect(g).connect(mixBus);
      osc.start(startAt);
      osc.stop(startAt + 0.2);
    }
  }

  function playStarCollect(streak = 1) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    if (now - lastStarAt < 0.045) return;
    lastStarAt = now;

    const pentatonic = [783.99, 880.0, 987.77, 1174.66, 1318.51, 1567.98];
    const idx = Math.max(0, (Number(streak) || 1) - 1) % pentatonic.length;
    const base = pentatonic[idx];

    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.setValueAtTime(base, now);
    oscA.frequency.setValueAtTime(base * 1.25, now + 0.055);
    const gA = ctx.createGain();
    gA.gain.setValueAtTime(0.001, now);
    gA.gain.linearRampToValueAtTime(0.2, now + 0.01);
    gA.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    oscA.connect(gA).connect(mixBus);
    oscA.start(now);
    oscA.stop(now + 0.26);

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(base * 2, now + 0.055);
    const gB = ctx.createGain();
    gB.gain.setValueAtTime(0.09, now + 0.055);
    gB.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    oscB.connect(gB).connect(mixBus);
    oscB.start(now + 0.055);
    oscB.stop(now + 0.28);
  }

  function playDriftBoost() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    osc.connect(g).connect(mixBus);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  function playPawThump(intensity = 1) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const lvl = Math.max(0.25, Math.min(1.4, Number(intensity) || 1));

    const thud = ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(132, now);
    thud.frequency.exponentialRampToValueAtTime(34, now + 0.26);

    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.42 * lvl, now);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    thud.connect(tg).connect(mixBus);
    thud.start(now);
    thud.stop(now + 0.32);

    if (noiseBuffer) {
      const slap = ctx.createBufferSource();
      slap.buffer = noiseBuffer;
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(520, now);
      flt.frequency.exponentialRampToValueAtTime(140, now + 0.16);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.22 * lvl, now);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      slap.connect(flt).connect(sg).connect(mixBus);
      slap.start(now);
      slap.stop(now + 0.2);
    }
  }

  function playKittenMeow() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    if (now - lastMeowAt < 0.45) return;
    lastMeowAt = now;

    const voice = ctx.createOscillator();
    voice.type = 'sawtooth';
    voice.frequency.setValueAtTime(520, now);
    voice.frequency.exponentialRampToValueAtTime(790, now + 0.12);
    voice.frequency.exponentialRampToValueAtTime(640, now + 0.26);
    voice.frequency.exponentialRampToValueAtTime(410, now + 0.42);

    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(1150, now);
    formant.frequency.exponentialRampToValueAtTime(2100, now + 0.13);
    formant.frequency.exponentialRampToValueAtTime(980, now + 0.4);
    formant.Q.value = 3.8;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.2, now + 0.05);
    g.gain.setValueAtTime(0.18, now + 0.24);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);

    voice.connect(formant).connect(g).connect(mixBus);
    voice.start(now);
    voice.stop(now + 0.46);

    playPawThump(0.75);
  }

  function playTrainWhistle() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    if (now - lastWhistleAt < 0.6) return;
    lastWhistleAt = now;

    const tones = [587.33, 739.99, 880.0];
    const blasts = [
      { offset: 0.0, dur: 0.22 },
      { offset: 0.27, dur: 0.36 },
    ];

    for (let b = 0; b < blasts.length; b += 1) {
      const startAt = now + blasts[b].offset;
      const dur = blasts[b].dur;
      for (let i = 0; i < tones.length; i += 1) {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(tones[i] * 0.985, startAt);
        osc.frequency.linearRampToValueAtTime(tones[i], startAt + 0.04);

        const flt = ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.value = tones[i] * 1.15;
        flt.Q.value = 3.0;

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, startAt);
        g.gain.linearRampToValueAtTime(i === 0 ? 0.14 : 0.095, startAt + 0.03);
        g.gain.setValueAtTime(i === 0 ? 0.12 : 0.08, startAt + dur - 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);

        osc.connect(flt).connect(g).connect(mixBus);
        osc.start(startAt);
        osc.stop(startAt + dur + 0.02);
      }
    }
  }

  function playBump(intensity = 0.8) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    if (now - lastBumpAt < 0.07) return;
    lastBumpAt = now;

    const lvl = Math.max(0.2, Math.min(1.4, Number(intensity) || 0.8));

    const clack = ctx.createOscillator();
    clack.type = 'triangle';
    clack.frequency.setValueAtTime(240 * (0.9 + lvl * 0.15), now);
    clack.frequency.exponentialRampToValueAtTime(78, now + 0.11);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.24 * lvl, now);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    clack.connect(cg).connect(mixBus);
    clack.start(now);
    clack.stop(now + 0.15);
  }

  function playUiClick() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.045);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(g).connect(mixBus);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  function playFinishFanfare(won = true) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;

    const melody = won
      ? [
          { f: 523.25, t: 0.0, d: 0.14 },
          { f: 659.25, t: 0.1, d: 0.14 },
          { f: 783.99, t: 0.2, d: 0.16 },
          { f: 1046.5, t: 0.32, d: 0.22 },
          { f: 987.77, t: 0.48, d: 0.14 },
          { f: 1046.5, t: 0.58, d: 0.52 },
        ]
      : [
          { f: 523.25, t: 0.0, d: 0.16 },
          { f: 440.0, t: 0.14, d: 0.16 },
          { f: 392.0, t: 0.28, d: 0.24 },
          { f: 523.25, t: 0.46, d: 0.38 },
        ];

    for (let i = 0; i < melody.length; i += 1) {
      const note = melody[i];
      const startAt = now + note.t;
      const osc = ctx.createOscillator();
      osc.type = i === melody.length - 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(note.f, startAt);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, startAt);
      g.gain.linearRampToValueAtTime(0.18, startAt + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, startAt + note.d);

      osc.connect(g).connect(mixBus);
      osc.start(startAt);
      osc.stop(startAt + note.d + 0.03);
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
      stopNode(motorOscA);
      stopNode(motorOscB);
      stopNode(motorWhineOsc);
      stopNode(airNoiseSrc);
      stopNode(driftOsc);
      ctx.close().catch(() => {});
      ctx = null;
    }
    mixBus = null;
    compressor = null;
    masterGain = null;
    noiseBuffer = null;
    motorOscA = null;
    motorOscB = null;
    motorWhineOsc = null;
    motorFilter = null;
    motorGain = null;
    motorWhineGain = null;
    airNoiseSrc = null;
    airFilter = null;
    airGain = null;
    driftOsc = null;
    driftFilter = null;
    driftGain = null;
    started = false;
  }

  return {
    unlock,
    setMuted,
    isMuted,
    setPaused,
    updateEngine,
    playCountdownBeep,
    playPerfectLaunch,
    playStuntWhoosh,
    playProLanding,
    playBail,
    playShieldActivate,
    playShieldPop,
    playSpeedStrip,
    playStarCollect,
    playDriftBoost,
    playPawThump,
    playKittenMeow,
    playTrainWhistle,
    playBump,
    playUiClick,
    playFinishFanfare,
    dispose,
  };
}
