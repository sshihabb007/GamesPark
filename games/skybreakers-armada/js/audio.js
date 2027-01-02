function createPinkNoiseBuffer(audioCtx, durationSec = 2.8) {
  const length = Math.max(1, Math.floor(audioCtx.sampleRate * durationSec));
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  let pink = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    pink = pink * 0.62 + white * 0.38;
    data[i] = Math.max(-1, Math.min(1, pink * 1.48));
  }
  return buffer;
}

function createWhiteNoiseBuffer(audioCtx, durationSec = 1.6) {
  const length = Math.max(1, Math.floor(audioCtx.sampleRate * durationSec));
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function createSaturationCurve(amount = 22) {
  const samples = 512;
  const curve = new Float32Array(samples);
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function resolvePlaneProfile(planeId) {
  const id = typeof planeId === 'string' ? planeId.toLowerCase() : 'wasp-07';
  if (id === 'ironclad') {
    return { propBase: 46, propSpan: 34, lfoBase: 14, lfoSpan: 18, filterBase: 260, jetFreq: 680 };
  }
  if (id === 'zephyr') {
    return { propBase: 74, propSpan: 56, lfoBase: 24, lfoSpan: 32, filterBase: 440, jetFreq: 1120 };
  }
  return { propBase: 58, propSpan: 44, lfoBase: 18, lfoSpan: 26, filterBase: 340, jetFreq: 880 };
}

export class SkybreakersAudio {
  constructor(initialMuted = false) {
    this._ctx = null;
    this._mixBus = null;
    this._compressor = null;
    this._masterGain = null;
    this._pinkBuffer = null;
    this._whiteBuffer = null;
    this._satCurve = null;

    this._engineGain = null;
    this._propOscA = null;
    this._propOscB = null;
    this._propFilter = null;
    this._propLfo = null;
    this._propLfoGain = null;
    this._boostGain = null;
    this._boostFilter = null;
    this._boostSrc = null;
    this._turbineOsc = null;
    this._turbineGain = null;

    this._muted = Boolean(initialMuted);
    this._paused = false;

    this._lastGunAt = -10;
    this._lastLockAt = -10;
    this._lastExplosionAt = -10;
    this._lastKrakkAt = -10;
    this._lastRammerAt = -10;
    this._lastRollAt = -10;
    this._lastBossHornAt = -10;
  }

  get muted() {
    return this._muted;
  }

  isMuted() {
    return this._muted;
  }

  _ensureContext() {
    if (this._ctx) {
      if (this._ctx.state === 'suspended' && !this._muted && !this._paused) {
        this._ctx.resume().catch(() => {});
      }
      return true;
    }

    const AudioCtx =
      typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AudioCtx) return false;

    try {
      const ctx = new AudioCtx();
      this._ctx = ctx;
      this._pinkBuffer = createPinkNoiseBuffer(ctx, 2.8);
      this._whiteBuffer = createWhiteNoiseBuffer(ctx, 1.6);
      this._satCurve = createSaturationCurve(22);

      this._mixBus = ctx.createGain();
      this._mixBus.gain.value = 1.0;

      this._compressor = ctx.createDynamicsCompressor();
      this._compressor.threshold.value = -14;
      this._compressor.knee.value = 18;
      this._compressor.ratio.value = 5.5;
      this._compressor.attack.value = 0.003;
      this._compressor.release.value = 0.16;

      this._masterGain = ctx.createGain();
      this._masterGain.gain.value = this._muted || this._paused ? 0.0001 : 0.56;

      this._mixBus
        .connect(this._compressor)
        .connect(this._masterGain)
        .connect(ctx.destination);

      this._initEngineRig(ctx);

      if (ctx.state === 'suspended' && !this._muted && !this._paused) {
        ctx.resume().catch(() => {});
      }
      return true;
    } catch {
      this._ctx = null;
      return false;
    }
  }

  _initEngineRig(ctx) {
    const now = ctx.currentTime;

    this._engineGain = ctx.createGain();
    this._engineGain.gain.value = 0.0001;
    this._engineGain.connect(this._mixBus);

    const propOscA = ctx.createOscillator();
    propOscA.type = 'sawtooth';
    propOscA.frequency.value = 68;

    const propOscB = ctx.createOscillator();
    propOscB.type = 'triangle';
    propOscB.frequency.value = 136.5;

    const shaper = ctx.createWaveShaper();
    shaper.curve = this._satCurve;

    const propFilter = ctx.createBiquadFilter();
    propFilter.type = 'lowpass';
    propFilter.frequency.value = 360;
    propFilter.Q.value = 2.4;

    const propModGain = ctx.createGain();
    propModGain.gain.value = 0.14;

    const propLfo = ctx.createOscillator();
    propLfo.type = 'sine';
    propLfo.frequency.value = 22;

    const propLfoGain = ctx.createGain();
    propLfoGain.gain.value = 0.045;
    propLfo.connect(propLfoGain).connect(propModGain.gain);

    propOscA.connect(shaper);
    propOscB.connect(shaper);
    shaper.connect(propFilter).connect(propModGain).connect(this._engineGain);

    const boostSrc = ctx.createBufferSource();
    boostSrc.buffer = this._pinkBuffer;
    boostSrc.loop = true;

    const boostFilter = ctx.createBiquadFilter();
    boostFilter.type = 'bandpass';
    boostFilter.frequency.value = 880;
    boostFilter.Q.value = 0.95;

    const boostGain = ctx.createGain();
    boostGain.gain.value = 0.0001;
    boostSrc.connect(boostFilter).connect(boostGain).connect(this._engineGain);

    const turbineOsc = ctx.createOscillator();
    turbineOsc.type = 'sine';
    turbineOsc.frequency.value = 540;

    const turbineGain = ctx.createGain();
    turbineGain.gain.value = 0.0001;
    turbineOsc.connect(turbineGain).connect(this._engineGain);

    propOscA.start(now);
    propOscB.start(now);
    propLfo.start(now);
    boostSrc.start(now);
    turbineOsc.start(now);

    this._propOscA = propOscA;
    this._propOscB = propOscB;
    this._propFilter = propFilter;
    this._propLfo = propLfo;
    this._propLfoGain = propLfoGain;
    this._boostGain = boostGain;
    this._boostFilter = boostFilter;
    this._boostSrc = boostSrc;
    this._turbineOsc = turbineOsc;
    this._turbineGain = turbineGain;
  }

  _syncMasterState() {
    if (!this._ctx || !this._masterGain) return;
    const now = this._ctx.currentTime;
    const silent = this._muted || this._paused;
    this._masterGain.gain.cancelScheduledValues(now);
    this._masterGain.gain.setTargetAtTime(silent ? 0.0001 : 0.56, now, 0.03);
    if (silent && this._ctx.state === 'running') {
      this._ctx.suspend().catch(() => {});
    } else if (!silent && this._ctx.state === 'suspended') {
      this._ctx.resume().catch(() => {});
    }
  }

  _canPlay() {
    if (this._muted || this._paused) return false;
    return this._ensureContext() && Boolean(this._ctx && this._mixBus);
  }

  unlock() {
    this._ensureContext();
    this._syncMasterState();
  }

  setMuted(nextMuted) {
    this._muted = Boolean(nextMuted);
    this._syncMasterState();
    return this._muted;
  }

  toggleMute() {
    return this.setMuted(!this._muted);
  }

  setPaused(nextPaused) {
    this._paused = Boolean(nextPaused);
    this._syncMasterState();
    return this._paused;
  }

  updateEngine(speedRatio = 0.5, boosting = false, planeId = 'wasp-07', active = true) {
    if (!this._ctx || !this._engineGain) {
      if (!active || this._muted || this._paused) return;
      if (!this._ensureContext() || !this._engineGain) return;
    }

    const now = this._ctx.currentTime;
    const isLive = Boolean(active) && !this._muted && !this._paused;
    const ratio = clamp(Number.isFinite(Number(speedRatio)) ? Number(speedRatio) : 0.5, 0, 1.5);
    const isBoost = Boolean(boosting) && isLive;
    const profile = resolvePlaneProfile(planeId);

    const baseFreq = profile.propBase + ratio * profile.propSpan + (isBoost ? 14 : 0);
    const bladeHz = profile.lfoBase + ratio * profile.lfoSpan + (isBoost ? 8 : 0);
    const cutoff = profile.filterBase + ratio * 380 + (isBoost ? 460 : 0);

    this._propOscA.frequency.setTargetAtTime(baseFreq, now, 0.08);
    this._propOscB.frequency.setTargetAtTime(baseFreq * 2.015, now, 0.08);
    this._propLfo.frequency.setTargetAtTime(bladeHz, now, 0.08);
    this._propFilter.frequency.setTargetAtTime(cutoff, now, 0.09);

    const targetEngineVol = isLive ? 0.42 + Math.min(0.22, ratio * 0.18) : 0.0001;
    this._engineGain.gain.setTargetAtTime(targetEngineVol, now, isLive ? 0.09 : 0.12);

    const targetBoostGain = isBoost ? 0.28 : isLive ? 0.032 + ratio * 0.028 : 0.0001;
    const targetBoostFreq = isBoost ? profile.jetFreq + ratio * 320 : profile.jetFreq * 0.62;
    this._boostGain.gain.setTargetAtTime(targetBoostGain, now, 0.07);
    this._boostFilter.frequency.setTargetAtTime(targetBoostFreq, now, 0.08);

    const targetTurbineGain = isBoost ? 0.075 : 0.0001;
    const targetTurbineFreq = profile.jetFreq * 0.72 + ratio * 240;
    this._turbineGain.gain.setTargetAtTime(targetTurbineGain, now, 0.07);
    this._turbineOsc.frequency.setTargetAtTime(targetTurbineFreq, now, 0.08);
  }

  playGun(planeId = 'wasp-07') {
    if (!this._canPlay() || !this._whiteBuffer || !this._pinkBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    const id = typeof planeId === 'string' ? planeId.toLowerCase() : 'wasp-07';
    const minInterval = id === 'zephyr' ? 0.036 : id === 'ironclad' ? 0.068 : 0.046;
    if (now - this._lastGunAt < minInterval) return;
    this._lastGunAt = now;

    const jitter = 0.94 + Math.random() * 0.12;

    if (id === 'ironclad') {
      const thump = ctx.createOscillator();
      thump.type = 'sawtooth';
      thump.frequency.setValueAtTime(165 * jitter, now);
      thump.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      const tFlt = ctx.createBiquadFilter();
      tFlt.type = 'lowpass';
      tFlt.frequency.value = 640;
      const tGain = ctx.createGain();
      tGain.gain.setValueAtTime(0.32, now);
      tGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.125);
      thump.connect(tFlt).connect(tGain).connect(this._mixBus);
      thump.start(now);
      thump.stop(now + 0.135);

      const bark = ctx.createBufferSource();
      bark.buffer = this._pinkBuffer;
      const bFlt = ctx.createBiquadFilter();
      bFlt.type = 'bandpass';
      bFlt.frequency.setValueAtTime(1250 * jitter, now);
      bFlt.frequency.exponentialRampToValueAtTime(310, now + 0.12);
      bFlt.Q.value = 1.1;
      const bGain = ctx.createGain();
      bGain.gain.setValueAtTime(0.3, now);
      bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      bark.connect(bFlt).connect(bGain).connect(this._mixBus);
      bark.start(now, Math.random() * 1.4, 0.14);
      return;
    }

    if (id === 'zephyr') {
      const zip = ctx.createOscillator();
      zip.type = 'triangle';
      zip.frequency.setValueAtTime(310 * jitter, now);
      zip.frequency.exponentialRampToValueAtTime(98, now + 0.044);
      const zGain = ctx.createGain();
      zGain.gain.setValueAtTime(0.2, now);
      zGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      zip.connect(zGain).connect(this._mixBus);
      zip.start(now);
      zip.stop(now + 0.055);

      const snap = ctx.createBufferSource();
      snap.buffer = this._whiteBuffer;
      const sFlt = ctx.createBiquadFilter();
      sFlt.type = 'bandpass';
      sFlt.frequency.setValueAtTime(2950 * jitter, now);
      sFlt.frequency.exponentialRampToValueAtTime(980, now + 0.046);
      sFlt.Q.value = 1.8;
      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.23, now);
      sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.052);
      snap.connect(sFlt).connect(sGain).connect(this._mixBus);
      snap.start(now, Math.random() * 0.8, 0.06);
      return;
    }

    const body = ctx.createOscillator();
    body.type = 'sawtooth';
    body.frequency.setValueAtTime(228 * jitter, now);
    body.frequency.exponentialRampToValueAtTime(58, now + 0.064);
    const bodyFlt = ctx.createBiquadFilter();
    bodyFlt.type = 'lowpass';
    bodyFlt.frequency.value = 880;
    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.25, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.072);
    body.connect(bodyFlt).connect(bodyGain).connect(this._mixBus);
    body.start(now);
    body.stop(now + 0.08);

    const rattle = ctx.createBufferSource();
    rattle.buffer = this._whiteBuffer;
    const rFlt = ctx.createBiquadFilter();
    rFlt.type = 'bandpass';
    rFlt.frequency.setValueAtTime(2350 * jitter, now);
    rFlt.frequency.exponentialRampToValueAtTime(720, now + 0.066);
    rFlt.Q.value = 1.35;
    const rGain = ctx.createGain();
    rGain.gain.setValueAtTime(0.27, now);
    rGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    rattle.connect(rFlt).connect(rGain).connect(this._mixBus);
    rattle.start(now, Math.random() * 0.8, 0.085);
  }

  playSwarmLock() {
    if (!this._canPlay()) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastLockAt < 0.075) return;
    this._lastLockAt = now;

    const freqs = [1180, 1760];
    for (let i = 0; i < freqs.length; i += 1) {
      const t = now + i * 0.042;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freqs[i], t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
      osc.connect(g).connect(this._mixBus);
      osc.start(t);
      osc.stop(t + 0.075);
    }
  }

  playSwarmLaunch(count = 2) {
    if (!this._canPlay() || !this._pinkBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    const rockets = clamp(Math.round(Number(count) || 2), 1, 6);

    for (let i = 0; i < rockets; i += 1) {
      const t = now + i * 0.055;
      const whoosh = ctx.createBufferSource();
      whoosh.buffer = this._pinkBuffer;
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(2200 - i * 110, t);
      flt.frequency.exponentialRampToValueAtTime(480, t + 0.28);
      flt.Q.value = 1.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.22 / (1 + i * 0.14), t + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      whoosh.connect(flt).connect(g).connect(this._mixBus);
      whoosh.start(t, Math.random() * 1.4, 0.32);

      const ignite = ctx.createOscillator();
      ignite.type = 'sawtooth';
      ignite.frequency.setValueAtTime(520 + i * 55, t);
      ignite.frequency.exponentialRampToValueAtTime(140, t + 0.14);
      const ig = ctx.createGain();
      ig.gain.setValueAtTime(0.11, t);
      ig.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      ignite.connect(ig).connect(this._mixBus);
      ignite.start(t);
      ignite.stop(t + 0.16);
    }
  }

  playShockwaveBomb() {
    if (!this._canPlay() || !this._pinkBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;

    const drop = ctx.createOscillator();
    drop.type = 'sine';
    drop.frequency.setValueAtTime(180, now);
    drop.frequency.exponentialRampToValueAtTime(24, now + 0.72);
    const dGain = ctx.createGain();
    dGain.gain.setValueAtTime(0.001, now);
    dGain.gain.linearRampToValueAtTime(0.6, now + 0.016);
    dGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.78);
    drop.connect(dGain).connect(this._mixBus);
    drop.start(now);
    drop.stop(now + 0.82);

    const pulse = ctx.createOscillator();
    pulse.type = 'sawtooth';
    pulse.frequency.setValueAtTime(420, now);
    pulse.frequency.exponentialRampToValueAtTime(52, now + 0.56);
    const pFlt = ctx.createBiquadFilter();
    pFlt.type = 'bandpass';
    pFlt.frequency.setValueAtTime(1600, now);
    pFlt.frequency.exponentialRampToValueAtTime(140, now + 0.6);
    pFlt.Q.value = 3.2;
    const pGain = ctx.createGain();
    pGain.gain.setValueAtTime(0.32, now);
    pGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.64);
    pulse.connect(pFlt).connect(pGain).connect(this._mixBus);
    pulse.start(now);
    pulse.stop(now + 0.66);

    const blast = ctx.createBufferSource();
    blast.buffer = this._pinkBuffer;
    const bFlt = ctx.createBiquadFilter();
    bFlt.type = 'lowpass';
    bFlt.frequency.setValueAtTime(2600, now);
    bFlt.frequency.exponentialRampToValueAtTime(150, now + 0.74);
    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(0.44, now);
    bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
    blast.connect(bFlt).connect(bGain).connect(this._mixBus);
    blast.start(now, Math.random() * 0.8, 0.84);
  }

  playRoll() {
    if (!this._canPlay() || !this._pinkBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastRollAt < 0.14) return;
    this._lastRollAt = now;

    const air = ctx.createBufferSource();
    air.buffer = this._pinkBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(420, now);
    flt.frequency.exponentialRampToValueAtTime(1650, now + 0.14);
    flt.frequency.exponentialRampToValueAtTime(340, now + 0.42);
    flt.Q.value = 1.65;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.3, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    air.connect(flt).connect(g).connect(this._mixBus);
    air.start(now, Math.random() * 1.2, 0.48);

    const sweep = ctx.createOscillator();
    sweep.type = 'sine';
    sweep.frequency.setValueAtTime(210, now);
    sweep.frequency.exponentialRampToValueAtTime(460, now + 0.14);
    sweep.frequency.exponentialRampToValueAtTime(165, now + 0.36);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.11, now);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    sweep.connect(sg).connect(this._mixBus);
    sweep.start(now);
    sweep.stop(now + 0.4);
  }

  playExplosion(big = false) {
    if (!this._canPlay() || !this._pinkBuffer || !this._whiteBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    const isBig = Boolean(big);
    if (!isBig && now - this._lastExplosionAt < 0.075) return;
    this._lastExplosionAt = now;

    const dur = isBig ? 1.05 : 0.62;
    const scale = isBig ? 1.0 : 0.72;

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(isBig ? 124 : 108, now);
    sub.frequency.exponentialRampToValueAtTime(isBig ? 19 : 26, now + dur * 0.75);
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.001, now);
    sGain.gain.linearRampToValueAtTime(0.56 * scale, now + 0.012);
    sGain.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.82);
    sub.connect(sGain).connect(this._mixBus);
    sub.start(now);
    sub.stop(now + dur * 0.86);

    const roar = ctx.createBufferSource();
    roar.buffer = this._pinkBuffer;
    const shaper = ctx.createWaveShaper();
    shaper.curve = this._satCurve;
    const rFlt = ctx.createBiquadFilter();
    rFlt.type = 'lowpass';
    rFlt.frequency.setValueAtTime(isBig ? 2600 : 1950, now);
    rFlt.frequency.exponentialRampToValueAtTime(115, now + dur * 0.9);
    const rGain = ctx.createGain();
    rGain.gain.setValueAtTime(0.001, now);
    rGain.gain.linearRampToValueAtTime(0.46 * scale, now + 0.016);
    rGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    roar.connect(shaper).connect(rFlt).connect(rGain).connect(this._mixBus);
    roar.start(now, Math.random() * 0.9, dur + 0.05);

    const crack = ctx.createBufferSource();
    crack.buffer = this._whiteBuffer;
    const cFlt = ctx.createBiquadFilter();
    cFlt.type = 'highpass';
    cFlt.frequency.value = 1450;
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.32 * scale, now);
    cGain.gain.exponentialRampToValueAtTime(0.0001, now + (isBig ? 0.14 : 0.08));
    crack.connect(cFlt).connect(cGain).connect(this._mixBus);
    crack.start(now, Math.random() * 0.5, 0.16);
  }

  playKrakk() {
    if (!this._canPlay() || !this._whiteBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastKrakkAt < 0.08) return;
    this._lastKrakkAt = now;

    const snap = ctx.createBufferSource();
    snap.buffer = this._whiteBuffer;
    const shaper = ctx.createWaveShaper();
    shaper.curve = this._satCurve;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(2800, now);
    flt.frequency.exponentialRampToValueAtTime(520, now + 0.14);
    flt.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.36, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.155);
    snap.connect(shaper).connect(flt).connect(g).connect(this._mixBus);
    snap.start(now, Math.random() * 0.6, 0.17);

    const punch = ctx.createOscillator();
    punch.type = 'triangle';
    punch.frequency.setValueAtTime(340, now);
    punch.frequency.exponentialRampToValueAtTime(72, now + 0.11);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.28, now);
    pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.125);
    punch.connect(pg).connect(this._mixBus);
    punch.start(now);
    punch.stop(now + 0.135);

    const ring = ctx.createOscillator();
    ring.type = 'square';
    ring.frequency.setValueAtTime(1420, now + 0.015);
    ring.frequency.exponentialRampToValueAtTime(840, now + 0.1);
    const rFlt = ctx.createBiquadFilter();
    rFlt.type = 'bandpass';
    rFlt.frequency.value = 1350;
    rFlt.Q.value = 2.6;
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.11, now + 0.015);
    rg.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    ring.connect(rFlt).connect(rg).connect(this._mixBus);
    ring.start(now + 0.015);
    ring.stop(now + 0.12);
  }

  playRammerWarn() {
    if (!this._canPlay()) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastRammerAt < 0.36) return;
    this._lastRammerAt = now;

    const beeps = [
      { offset: 0, freq: 920 },
      { offset: 0.13, freq: 660 },
    ];
    for (let i = 0; i < beeps.length; i += 1) {
      const t = now + beeps[i].offset;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(beeps[i].freq, t);
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = beeps[i].freq * 1.15;
      flt.Q.value = 2.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.105);
      osc.connect(flt).connect(g).connect(this._mixBus);
      osc.start(t);
      osc.stop(t + 0.115);
    }
  }

  playPlaneLost() {
    if (!this._canPlay() || !this._pinkBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;

    const dive = ctx.createOscillator();
    dive.type = 'sawtooth';
    dive.frequency.setValueAtTime(340, now);
    dive.frequency.exponentialRampToValueAtTime(54, now + 0.68);
    const dFlt = ctx.createBiquadFilter();
    dFlt.type = 'lowpass';
    dFlt.frequency.setValueAtTime(1400, now);
    dFlt.frequency.exponentialRampToValueAtTime(220, now + 0.68);
    const dg = ctx.createGain();
    dg.gain.setValueAtTime(0.28, now);
    dg.gain.exponentialRampToValueAtTime(0.0001, now + 0.74);
    dive.connect(dFlt).connect(dg).connect(this._mixBus);
    dive.start(now);
    dive.stop(now + 0.78);

    const crunch = ctx.createBufferSource();
    crunch.buffer = this._pinkBuffer;
    const cFlt = ctx.createBiquadFilter();
    cFlt.type = 'lowpass';
    cFlt.frequency.setValueAtTime(1850, now);
    cFlt.frequency.exponentialRampToValueAtTime(160, now + 0.64);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.38, now);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
    crunch.connect(cFlt).connect(cg).connect(this._mixBus);
    crunch.start(now, Math.random() * 1.1, 0.74);
  }

  playBossHorn() {
    if (!this._canPlay() || !this._pinkBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastBossHornAt < 0.75) return;
    this._lastBossHornAt = now;

    const chord = [65.41, 98.0, 130.81, 131.6];
    for (let i = 0; i < chord.length; i += 1) {
      const osc = ctx.createOscillator();
      osc.type = i < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(chord[i], now);
      osc.frequency.linearRampToValueAtTime(chord[i] * 0.965, now + 1.15);

      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(240, now);
      flt.frequency.linearRampToValueAtTime(520, now + 0.28);
      flt.frequency.exponentialRampToValueAtTime(190, now + 1.25);
      flt.Q.value = 3.1;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.22 : 0.13, now + 0.16);
      g.gain.setValueAtTime(i === 0 ? 0.2 : 0.11, now + 0.84);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.32);

      osc.connect(flt).connect(g).connect(this._mixBus);
      osc.start(now);
      osc.stop(now + 1.36);
    }

    const steam = ctx.createBufferSource();
    steam.buffer = this._pinkBuffer;
    const sFlt = ctx.createBiquadFilter();
    sFlt.type = 'bandpass';
    sFlt.frequency.value = 520;
    sFlt.Q.value = 1.2;
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.12, now + 0.2);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
    steam.connect(sFlt).connect(sg).connect(this._mixBus);
    steam.start(now, Math.random() * 1.0, 1.25);
  }

  playVictory() {
    if (!this._canPlay()) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;

    const notes = [329.63, 440.0, 523.25, 659.25, 880.0];
    for (let i = 0; i < notes.length; i += 1) {
      const t = now + i * 0.085;
      const isLast = i === notes.length - 1;
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(notes[i], t);

      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 2100;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(isLast ? 0.17 : 0.13, t + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (isLast ? 0.78 : 0.28));

      osc.connect(flt).connect(g).connect(this._mixBus);
      osc.start(t);
      osc.stop(t + (isLast ? 0.84 : 0.32));
    }
  }

  playSwapPlane() {
    if (!this._canPlay() || !this._whiteBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;

    const latch = ctx.createBufferSource();
    latch.buffer = this._whiteBuffer;
    const lFlt = ctx.createBiquadFilter();
    lFlt.type = 'bandpass';
    lFlt.frequency.value = 1850;
    lFlt.Q.value = 3.2;
    const lg = ctx.createGain();
    lg.gain.setValueAtTime(0.16, now);
    lg.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    latch.connect(lFlt).connect(lg).connect(this._mixBus);
    latch.start(now, Math.random() * 0.5, 0.065);

    const spool = ctx.createOscillator();
    spool.type = 'triangle';
    spool.frequency.setValueAtTime(260, now + 0.025);
    spool.frequency.exponentialRampToValueAtTime(760, now + 0.2);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, now + 0.025);
    sg.gain.linearRampToValueAtTime(0.15, now + 0.055);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    spool.connect(sg).connect(this._mixBus);
    spool.start(now + 0.025);
    spool.stop(now + 0.26);
  }

  dispose() {
    if (this._ctx) {
      const stopNode = (node) => {
        try {
          if (node && typeof node.stop === 'function') node.stop();
        } catch {
          return;
        }
      };
      stopNode(this._propOscA);
      stopNode(this._propOscB);
      stopNode(this._propLfo);
      stopNode(this._boostSrc);
      stopNode(this._turbineOsc);
      this._ctx.close().catch(() => {});
      this._ctx = null;
    }
    this._mixBus = null;
    this._compressor = null;
    this._masterGain = null;
    this._pinkBuffer = null;
    this._whiteBuffer = null;
    this._satCurve = null;
    this._engineGain = null;
    this._propOscA = null;
    this._propOscB = null;
    this._propFilter = null;
    this._propLfo = null;
    this._propLfoGain = null;
    this._boostGain = null;
    this._boostFilter = null;
    this._boostSrc = null;
    this._turbineOsc = null;
    this._turbineGain = null;
  }
}

export function createSkybreakersAudio(initialMuted = false) {
  return new SkybreakersAudio(initialMuted);
}

export default SkybreakersAudio;
