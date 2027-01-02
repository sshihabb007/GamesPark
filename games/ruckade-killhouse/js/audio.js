function createNoiseBuffer(audioCtx, durationSec = 2.6) {
  const length = Math.max(1, Math.floor(audioCtx.sampleRate * durationSec));
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  let pink = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    pink = pink * 0.58 + white * 0.42;
    data[i] = Math.max(-1, Math.min(1, pink * 1.42));
  }
  return buffer;
}

function createWhiteNoiseBuffer(audioCtx, durationSec = 1.4) {
  const length = Math.max(1, Math.floor(audioCtx.sampleRate * durationSec));
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function createSaturationCurve(amount = 18) {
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

export class RuckadeAudio {
  constructor(initialMuted = false) {
    this._ctx = null;
    this._mixBus = null;
    this._compressor = null;
    this._masterGain = null;
    this._noiseBuffer = null;
    this._whiteBuffer = null;
    this._satCurve = null;

    this._ambienceGain = null;
    this._humOscA = null;
    this._humOscB = null;
    this._ventSrc = null;
    this._ambienceLfo = null;

    this._muted = Boolean(initialMuted);
    this._paused = false;
    this._ambienceActive = false;

    this._lastShotAt = -10;
    this._lastEnemyShotAt = -10;
    this._lastShellAt = -10;
    this._lastHitAt = -10;
    this._lastThudAt = -10;
    this._lastWoodAt = -10;
    this._lastConcreteAt = -10;
    this._lastExplosionAt = -10;
    this._lastBounceAt = -10;
    this._lastStepAt = -10;
    this._lastRollAt = -10;
    this._lastHurtAt = -10;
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
      this._noiseBuffer = createNoiseBuffer(ctx, 2.8);
      this._whiteBuffer = createWhiteNoiseBuffer(ctx, 1.4);
      this._satCurve = createSaturationCurve(18);

      this._mixBus = ctx.createGain();
      this._mixBus.gain.value = 1.0;

      this._compressor = ctx.createDynamicsCompressor();
      this._compressor.threshold.value = -13;
      this._compressor.knee.value = 16;
      this._compressor.ratio.value = 5.5;
      this._compressor.attack.value = 0.0025;
      this._compressor.release.value = 0.14;

      this._masterGain = ctx.createGain();
      this._masterGain.gain.value = this._muted || this._paused ? 0.0001 : 0.56;

      this._mixBus
        .connect(this._compressor)
        .connect(this._masterGain)
        .connect(ctx.destination);

      this._initAmbience(ctx);
      this._applyAmbienceTarget();

      if (ctx.state === 'suspended' && !this._muted && !this._paused) {
        ctx.resume().catch(() => {});
      }
      return true;
    } catch {
      this._ctx = null;
      return false;
    }
  }

  _initAmbience(ctx) {
    const now = ctx.currentTime;

    this._ambienceGain = ctx.createGain();
    this._ambienceGain.gain.value = 0.0001;
    this._ambienceGain.connect(this._mixBus);

    const humA = ctx.createOscillator();
    humA.type = 'triangle';
    humA.frequency.value = 58.0;

    const humB = ctx.createOscillator();
    humB.type = 'sine';
    humB.frequency.value = 116.5;

    const humFilter = ctx.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.value = 155;
    humFilter.Q.value = 1.8;

    const humGain = ctx.createGain();
    humGain.gain.value = 0.072;

    humA.connect(humFilter);
    humB.connect(humFilter);
    humFilter.connect(humGain).connect(this._ambienceGain);

    const ventSrc = ctx.createBufferSource();
    ventSrc.buffer = this._noiseBuffer;
    ventSrc.loop = true;

    const ventFilter = ctx.createBiquadFilter();
    ventFilter.type = 'bandpass';
    ventFilter.frequency.value = 280;
    ventFilter.Q.value = 0.9;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.13;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 46;
    lfo.connect(lfoDepth).connect(ventFilter.frequency);

    const ventGain = ctx.createGain();
    ventGain.gain.value = 0.055;
    ventSrc.connect(ventFilter).connect(ventGain).connect(this._ambienceGain);

    humA.start(now);
    humB.start(now);
    ventSrc.start(now);
    lfo.start(now);

    this._humOscA = humA;
    this._humOscB = humB;
    this._ventSrc = ventSrc;
    this._ambienceLfo = lfo;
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

  _applyAmbienceTarget() {
    if (!this._ctx || !this._ambienceGain) return;
    const now = this._ctx.currentTime;
    const target = this._ambienceActive ? 0.65 : 0.0001;
    this._ambienceGain.gain.cancelScheduledValues(now);
    this._ambienceGain.gain.setTargetAtTime(target, now, 0.35);
  }

  _canPlay() {
    if (this._muted || this._paused) return false;
    return this._ensureContext() && Boolean(this._ctx && this._mixBus);
  }

  unlock() {
    this._ensureContext();
    this._syncMasterState();
    this._applyAmbienceTarget();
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

  setAmbience(active) {
    if (typeof active === 'string') {
      const s = active.trim().toLowerCase();
      this._ambienceActive = Boolean(s && s !== 'none' && s !== 'off' && s !== 'false');
    } else {
      this._ambienceActive = Boolean(active);
    }
    if (this._ctx) {
      this._applyAmbienceTarget();
    }
  }

  playShot(weaponId = 'as-val', isEnemy = false) {
    if (!this._canPlay() || !this._noiseBuffer || !this._whiteBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;

    if (isEnemy) {
      if (now - this._lastEnemyShotAt < 0.055) return;
      this._lastEnemyShotAt = now;
    } else {
      if (now - this._lastShotAt < 0.032) return;
      this._lastShotAt = now;
    }

    const wpn = typeof weaponId === 'string' ? weaponId.toLowerCase() : 'as-val';
    const gainScale = isEnemy ? 0.54 : 1.0;
    const jitter = 0.96 + Math.random() * 0.08;

    if (wpn === 'spas12') {
      const boom = ctx.createOscillator();
      boom.type = 'triangle';
      boom.frequency.setValueAtTime(148 * jitter, now);
      boom.frequency.exponentialRampToValueAtTime(31, now + 0.22);
      const boomGain = ctx.createGain();
      boomGain.gain.setValueAtTime(0.46 * gainScale, now);
      boomGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      boom.connect(boomGain).connect(this._mixBus);
      boom.start(now);
      boom.stop(now + 0.26);

      const blast = ctx.createBufferSource();
      blast.buffer = this._whiteBuffer;
      const shaper = ctx.createWaveShaper();
      shaper.curve = this._satCurve;
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(isEnemy ? 1900 : 2850, now);
      flt.frequency.exponentialRampToValueAtTime(210, now + 0.26);
      const bGain = ctx.createGain();
      bGain.gain.setValueAtTime(0.42 * gainScale, now);
      bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      blast.connect(shaper).connect(flt).connect(bGain).connect(this._mixBus);
      blast.start(now, Math.random() * 0.6, 0.3);

      if (!isEnemy) {
        const rackAt = now + 0.19;
        const clack = ctx.createBufferSource();
        clack.buffer = this._whiteBuffer;
        const cf = ctx.createBiquadFilter();
        cf.type = 'bandpass';
        cf.frequency.value = 2100;
        cf.Q.value = 3.2;
        const cg = ctx.createGain();
        cg.gain.setValueAtTime(0.09, rackAt);
        cg.gain.exponentialRampToValueAtTime(0.0001, rackAt + 0.055);
        clack.connect(cf).connect(cg).connect(this._mixBus);
        clack.start(rackAt, Math.random() * 0.5, 0.065);
      }
      return;
    }

    if (wpn === 'm4a1') {
      const body = ctx.createOscillator();
      body.type = 'sawtooth';
      body.frequency.setValueAtTime(218 * jitter, now);
      body.frequency.exponentialRampToValueAtTime(54, now + 0.09);
      const bodyFlt = ctx.createBiquadFilter();
      bodyFlt.type = 'lowpass';
      bodyFlt.frequency.value = 920;
      const bodyGain = ctx.createGain();
      bodyGain.gain.setValueAtTime(0.28 * gainScale, now);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.105);
      body.connect(bodyFlt).connect(bodyGain).connect(this._mixBus);
      body.start(now);
      body.stop(now + 0.12);

      const crack = ctx.createBufferSource();
      crack.buffer = this._whiteBuffer;
      const cFlt = ctx.createBiquadFilter();
      cFlt.type = 'bandpass';
      cFlt.frequency.setValueAtTime((isEnemy ? 2100 : 3200) * jitter, now);
      cFlt.frequency.exponentialRampToValueAtTime(640, now + 0.11);
      cFlt.Q.value = 1.15;
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.34 * gainScale, now);
      cGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      crack.connect(cFlt).connect(cGain).connect(this._mixBus);
      crack.start(now, Math.random() * 0.7, 0.14);
      return;
    }

    if (wpn === 'mp7') {
      const pulse = ctx.createOscillator();
      pulse.type = 'triangle';
      pulse.frequency.setValueAtTime(205 * jitter, now);
      pulse.frequency.exponentialRampToValueAtTime(76, now + 0.052);
      const pGain = ctx.createGain();
      pGain.gain.setValueAtTime(0.22 * gainScale, now);
      pGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.058);
      pulse.connect(pGain).connect(this._mixBus);
      pulse.start(now);
      pulse.stop(now + 0.065);

      const snap = ctx.createBufferSource();
      snap.buffer = this._whiteBuffer;
      const sFlt = ctx.createBiquadFilter();
      sFlt.type = 'bandpass';
      sFlt.frequency.setValueAtTime(2550 * jitter, now);
      sFlt.frequency.exponentialRampToValueAtTime(880, now + 0.055);
      sFlt.Q.value = 1.9;
      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.25 * gainScale, now);
      sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.062);
      snap.connect(sFlt).connect(sGain).connect(this._mixBus);
      snap.start(now, Math.random() * 0.7, 0.07);
      return;
    }

    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(142 * jitter, now);
    thump.frequency.exponentialRampToValueAtTime(46, now + 0.068);
    const tGain = ctx.createGain();
    tGain.gain.setValueAtTime(0.3 * gainScale, now);
    tGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.076);
    thump.connect(tGain).connect(this._mixBus);
    thump.start(now);
    thump.stop(now + 0.085);

    const puff = ctx.createBufferSource();
    puff.buffer = this._noiseBuffer;
    const pFlt = ctx.createBiquadFilter();
    pFlt.type = 'bandpass';
    pFlt.frequency.setValueAtTime(760 * jitter, now);
    pFlt.frequency.exponentialRampToValueAtTime(220, now + 0.08);
    pFlt.Q.value = 1.3;
    const pGain = ctx.createGain();
    pGain.gain.setValueAtTime(0.24 * gainScale, now);
    pGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.088);
    puff.connect(pFlt).connect(pGain).connect(this._mixBus);
    puff.start(now, Math.random() * 1.4, 0.095);

    const bolt = ctx.createBufferSource();
    bolt.buffer = this._whiteBuffer;
    const bFlt = ctx.createBiquadFilter();
    bFlt.type = 'bandpass';
    bFlt.frequency.setValueAtTime(2150 * jitter, now);
    bFlt.frequency.exponentialRampToValueAtTime(1180, now + 0.036);
    bFlt.Q.value = 3.6;
    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(0.18 * gainScale, now);
    bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);
    bolt.connect(bFlt).connect(bGain).connect(this._mixBus);
    bolt.start(now, Math.random() * 0.7, 0.05);
  }

  playShellClink() {
    if (!this._canPlay()) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastShellAt < 0.065) return;
    this._lastShellAt = now;

    const baseFreq = 4400 + Math.random() * 1450;
    const bounceDelays = [0, 0.068 + Math.random() * 0.035];
    const bounceGains = [0.048, 0.028];

    for (let b = 0; b < bounceDelays.length; b += 1) {
      const t = now + bounceDelays[b];
      const freqs = [baseFreq, baseFreq * 1.48];
      for (let i = 0; i < freqs.length; i += 1) {
        const osc = ctx.createOscillator();
        osc.type = i === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freqs[i], t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(bounceGains[b] / (i + 1), t + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.034 - b * 0.008);
        osc.connect(g).connect(this._mixBus);
        osc.start(t);
        osc.stop(t + 0.042);
      }
    }
  }

  playHitTick(isKill = false) {
    if (!this._canPlay() || !this._whiteBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (!isKill && now - this._lastHitAt < 0.038) return;
    this._lastHitAt = now;

    const tick = ctx.createBufferSource();
    tick.buffer = this._whiteBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = isKill ? 3150 : 2650;
    flt.Q.value = 3.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(isKill ? 0.24 : 0.16, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);
    tick.connect(flt).connect(g).connect(this._mixBus);
    tick.start(now, Math.random() * 0.5, 0.032);

    if (isKill) {
      const snapAt = now + 0.032;
      const confirmOsc = ctx.createOscillator();
      confirmOsc.type = 'triangle';
      confirmOsc.frequency.setValueAtTime(1680, snapAt);
      confirmOsc.frequency.exponentialRampToValueAtTime(920, snapAt + 0.055);
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.18, snapAt);
      cg.gain.exponentialRampToValueAtTime(0.0001, snapAt + 0.062);
      confirmOsc.connect(cg).connect(this._mixBus);
      confirmOsc.start(snapAt);
      confirmOsc.stop(snapAt + 0.07);

      const punch = ctx.createOscillator();
      punch.type = 'sine';
      punch.frequency.setValueAtTime(195, now);
      punch.frequency.exponentialRampToValueAtTime(72, now + 0.07);
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(0.17, now);
      pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.078);
      punch.connect(pg).connect(this._mixBus);
      punch.start(now);
      punch.stop(now + 0.085);
    }
  }

  playBodyThud(force = 0.8) {
    if (!this._canPlay() || !this._noiseBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastThudAt < 0.06) return;
    this._lastThudAt = now;

    const f = clamp(Number.isFinite(Number(force)) ? Number(force) : 0.8, 0.25, 1.5);
    const vol = 0.34 * f;

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(94 + f * 12, now);
    sub.frequency.exponentialRampToValueAtTime(27, now + 0.17);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(Math.min(0.54, vol * 1.15), now + 0.008);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
    sub.connect(subGain).connect(this._mixBus);
    sub.start(now);
    sub.stop(now + 0.21);

    const slap = ctx.createBufferSource();
    slap.buffer = this._noiseBuffer;
    const slapFlt = ctx.createBiquadFilter();
    slapFlt.type = 'lowpass';
    slapFlt.frequency.setValueAtTime(360 + f * 120, now);
    slapFlt.frequency.exponentialRampToValueAtTime(88, now + 0.12);
    const slapGain = ctx.createGain();
    slapGain.gain.setValueAtTime(Math.min(0.42, vol * 0.82), now);
    slapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.135);
    slap.connect(slapFlt).connect(slapGain).connect(this._mixBus);
    slap.start(now, Math.random() * 1.2, 0.15);

    const gear = ctx.createBufferSource();
    gear.buffer = this._noiseBuffer;
    const gFlt = ctx.createBiquadFilter();
    gFlt.type = 'bandpass';
    gFlt.frequency.value = 1080;
    gFlt.Q.value = 2.4;
    const gGain = ctx.createGain();
    gGain.gain.setValueAtTime(Math.min(0.14, vol * 0.26), now + 0.012);
    gGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.068);
    gear.connect(gFlt).connect(gGain).connect(this._mixBus);
    gear.start(now + 0.012, Math.random() * 1.2, 0.07);
  }

  playWoodBreak() {
    if (!this._canPlay() || !this._noiseBuffer || !this._whiteBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastWoodAt < 0.06) return;
    this._lastWoodAt = now;

    const box = ctx.createOscillator();
    box.type = 'triangle';
    box.frequency.setValueAtTime(215, now);
    box.frequency.exponentialRampToValueAtTime(74, now + 0.11);
    const boxGain = ctx.createGain();
    boxGain.gain.setValueAtTime(0.24, now);
    boxGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    box.connect(boxGain).connect(this._mixBus);
    box.start(now);
    box.stop(now + 0.13);

    const snaps = [0, 0.024, 0.056];
    for (let i = 0; i < snaps.length; i += 1) {
      const t = now + snaps[i];
      const src = ctx.createBufferSource();
      src.buffer = this._whiteBuffer;
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(1520 - i * 240, t);
      flt.frequency.exponentialRampToValueAtTime(420, t + 0.085);
      flt.Q.value = 1.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.26 / (1 + i * 0.32), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);
      src.connect(flt).connect(g).connect(this._mixBus);
      src.start(t, Math.random() * 0.7, 0.11);
    }
  }

  playConcreteBreak() {
    if (!this._canPlay() || !this._noiseBuffer || !this._whiteBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastConcreteAt < 0.07) return;
    this._lastConcreteAt = now;

    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(118, now);
    thump.frequency.exponentialRampToValueAtTime(34, now + 0.22);
    const tGain = ctx.createGain();
    tGain.gain.setValueAtTime(0.36, now);
    tGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    thump.connect(tGain).connect(this._mixBus);
    thump.start(now);
    thump.stop(now + 0.26);

    const crack = ctx.createBufferSource();
    crack.buffer = this._noiseBuffer;
    const cFlt = ctx.createBiquadFilter();
    cFlt.type = 'lowpass';
    cFlt.frequency.setValueAtTime(980, now);
    cFlt.frequency.exponentialRampToValueAtTime(185, now + 0.28);
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.32, now);
    cGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    crack.connect(cFlt).connect(cGain).connect(this._mixBus);
    crack.start(now, Math.random() * 1.1, 0.32);

    for (let i = 0; i < 4; i += 1) {
      const t = now + 0.045 + i * 0.042 + Math.random() * 0.02;
      const chunk = ctx.createBufferSource();
      chunk.buffer = this._whiteBuffer;
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = 1100 + Math.random() * 1200;
      flt.Q.value = 2.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11 / (1 + i * 0.25), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      chunk.connect(flt).connect(g).connect(this._mixBus);
      chunk.start(t, Math.random() * 0.6, 0.055);
    }
  }

  playExplosion(dist = 0) {
    if (!this._canPlay() || !this._noiseBuffer || !this._whiteBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastExplosionAt < 0.07) return;
    this._lastExplosionAt = now;

    const d = Math.max(0, Number.isFinite(Number(dist)) ? Number(dist) : 0);
    const atten = clamp(1 / (1 + d * 0.042), 0.24, 1.0);

    const shock = ctx.createOscillator();
    shock.type = 'sine';
    shock.frequency.setValueAtTime(112, now);
    shock.frequency.exponentialRampToValueAtTime(21, now + 0.58);
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.001, now);
    sGain.gain.linearRampToValueAtTime(0.56 * atten, now + 0.01);
    sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
    shock.connect(sGain).connect(this._mixBus);
    shock.start(now);
    shock.stop(now + 0.68);

    const roar = ctx.createBufferSource();
    roar.buffer = this._noiseBuffer;
    const shaper = ctx.createWaveShaper();
    shaper.curve = this._satCurve;
    const rFlt = ctx.createBiquadFilter();
    rFlt.type = 'lowpass';
    rFlt.frequency.setValueAtTime(2400, now);
    rFlt.frequency.exponentialRampToValueAtTime(125, now + 0.76);
    const rGain = ctx.createGain();
    rGain.gain.setValueAtTime(0.001, now);
    rGain.gain.linearRampToValueAtTime(0.46 * atten, now + 0.014);
    rGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.82);
    roar.connect(shaper).connect(rFlt).connect(rGain).connect(this._mixBus);
    roar.start(now, Math.random() * 0.8, 0.86);

    const snap = ctx.createBufferSource();
    snap.buffer = this._whiteBuffer;
    const snFlt = ctx.createBiquadFilter();
    snFlt.type = 'highpass';
    snFlt.frequency.value = 1400;
    const snGain = ctx.createGain();
    snGain.gain.setValueAtTime(0.32 * atten, now);
    snGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    snap.connect(snFlt).connect(snGain).connect(this._mixBus);
    snap.start(now, Math.random() * 0.5, 0.11);

    for (let i = 0; i < 5; i += 1) {
      const t = now + 0.09 + i * 0.068 + Math.random() * 0.03;
      const deb = ctx.createBufferSource();
      deb.buffer = this._whiteBuffer;
      const dFlt = ctx.createBiquadFilter();
      dFlt.type = 'bandpass';
      dFlt.frequency.value = 1600 + Math.random() * 2400;
      dFlt.Q.value = 2.8;
      const dGain = ctx.createGain();
      dGain.gain.setValueAtTime(0.11 * atten / (1 + i * 0.2), t);
      dGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      deb.connect(dFlt).connect(dGain).connect(this._mixBus);
      deb.start(t, Math.random() * 0.5, 0.06);
    }
  }

  playGrenadeBounce() {
    if (!this._canPlay()) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastBounceAt < 0.055) return;
    this._lastBounceAt = now;

    const partials = [960, 1620, 2480];
    for (let i = 0; i < partials.length; i += 1) {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(partials[i] * (0.96 + Math.random() * 0.08), now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11 / (i + 1), now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075 - i * 0.015);
      osc.connect(g).connect(this._mixBus);
      osc.start(now);
      osc.stop(now + 0.085);
    }

    const tap = ctx.createOscillator();
    tap.type = 'sine';
    tap.frequency.setValueAtTime(240, now);
    tap.frequency.exponentialRampToValueAtTime(95, now + 0.045);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.14, now);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    tap.connect(tg).connect(this._mixBus);
    tap.start(now);
    tap.stop(now + 0.06);
  }

  playReload(stage = 'start') {
    if (!this._canPlay() || !this._whiteBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    const st = typeof stage === 'string' ? stage.toLowerCase() : 'start';

    if (st === 'finish' || st === 'end' || st === 'complete') {
      const seat = ctx.createOscillator();
      seat.type = 'triangle';
      seat.frequency.setValueAtTime(245, now);
      seat.frequency.exponentialRampToValueAtTime(88, now + 0.065);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.2, now);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.072);
      seat.connect(sg).connect(this._mixBus);
      seat.start(now);
      seat.stop(now + 0.08);

      const rackTimes = [now + 0.065, now + 0.13];
      const rackFreqs = [2150, 2950];
      for (let i = 0; i < rackTimes.length; i += 1) {
        const src = ctx.createBufferSource();
        src.buffer = this._whiteBuffer;
        const flt = ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.value = rackFreqs[i];
        flt.Q.value = 3.8;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.17, rackTimes[i]);
        g.gain.exponentialRampToValueAtTime(0.0001, rackTimes[i] + 0.045);
        src.connect(flt).connect(g).connect(this._mixBus);
        src.start(rackTimes[i], Math.random() * 0.5, 0.055);
      }
      return;
    }

    const click = ctx.createBufferSource();
    click.buffer = this._whiteBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1950, now);
    flt.frequency.exponentialRampToValueAtTime(920, now + 0.075);
    flt.Q.value = 3.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.082);
    click.connect(flt).connect(g).connect(this._mixBus);
    click.start(now, Math.random() * 0.5, 0.09);
  }

  playRoll() {
    if (!this._canPlay() || !this._noiseBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastRollAt < 0.12) return;
    this._lastRollAt = now;

    const whoosh = ctx.createBufferSource();
    whoosh.buffer = this._noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(720, now);
    flt.frequency.exponentialRampToValueAtTime(220, now + 0.24);
    flt.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    whoosh.connect(flt).connect(g).connect(this._mixBus);
    whoosh.start(now, Math.random() * 1.4, 0.28);

    const scuff = ctx.createOscillator();
    scuff.type = 'sine';
    scuff.frequency.setValueAtTime(155, now + 0.05);
    scuff.frequency.exponentialRampToValueAtTime(58, now + 0.18);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.12, now + 0.05);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
    scuff.connect(sg).connect(this._mixBus);
    scuff.start(now + 0.05);
    scuff.stop(now + 0.21);
  }

  playFootstep() {
    if (!this._canPlay() || !this._noiseBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastStepAt < 0.16) return;
    this._lastStepAt = now;

    const tap = ctx.createOscillator();
    tap.type = 'sine';
    tap.frequency.setValueAtTime(160 + Math.random() * 30, now);
    tap.frequency.exponentialRampToValueAtTime(62, now + 0.042);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.065, now);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);
    tap.connect(tg).connect(this._mixBus);
    tap.start(now);
    tap.stop(now + 0.055);

    const grit = ctx.createBufferSource();
    grit.buffer = this._noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 1350;
    flt.Q.value = 2.0;
    const gg = ctx.createGain();
    gg.gain.setValueAtTime(0.036, now);
    gg.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    grit.connect(flt).connect(gg).connect(this._mixBus);
    grit.start(now, Math.random() * 1.4, 0.04);
  }

  playHurt() {
    if (!this._canPlay() || !this._noiseBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastHurtAt < 0.11) return;
    this._lastHurtAt = now;

    const thud = ctx.createOscillator();
    thud.type = 'sawtooth';
    thud.frequency.setValueAtTime(152, now);
    thud.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 380;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    thud.connect(flt).connect(g).connect(this._mixBus);
    thud.start(now);
    thud.stop(now + 0.2);

    const plate = ctx.createBufferSource();
    plate.buffer = this._noiseBuffer;
    const pf = ctx.createBiquadFilter();
    pf.type = 'bandpass';
    pf.frequency.value = 820;
    pf.Q.value = 1.6;
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.18, now);
    pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    plate.connect(pf).connect(pg).connect(this._mixBus);
    plate.start(now, Math.random() * 1.2, 0.1);
  }

  playPickup() {
    if (!this._canPlay()) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;

    const tones = [660, 990];
    for (let i = 0; i < tones.length; i += 1) {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(tones[i], t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      osc.connect(g).connect(this._mixBus);
      osc.start(t);
      osc.stop(t + 0.17);
    }
  }

  playSectorClear() {
    if (!this._canPlay()) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;

    const notes = [293.66, 440.0, 587.33, 880.0];
    for (let i = 0; i < notes.length; i += 1) {
      const t = now + i * 0.085;
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(notes[i], t);
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 1850;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (i === notes.length - 1 ? 0.72 : 0.3));
      osc.connect(flt).connect(g).connect(this._mixBus);
      osc.start(t);
      osc.stop(t + 0.78);
    }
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
      stopNode(this._humOscA);
      stopNode(this._humOscB);
      stopNode(this._ventSrc);
      stopNode(this._ambienceLfo);
      this._ctx.close().catch(() => {});
      this._ctx = null;
    }
    this._mixBus = null;
    this._compressor = null;
    this._masterGain = null;
    this._noiseBuffer = null;
    this._whiteBuffer = null;
    this._satCurve = null;
    this._ambienceGain = null;
    this._humOscA = null;
    this._humOscB = null;
    this._ventSrc = null;
    this._ambienceLfo = null;
  }
}

export function createRuckadeAudio(initialMuted = false) {
  return new RuckadeAudio(initialMuted);
}

export default RuckadeAudio;
