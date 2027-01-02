function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

function createNoiseBuffer(audioCtx, seconds = 2.5) {
  const length = Math.max(1, Math.floor(audioCtx.sampleRate * seconds));
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  let pink = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    pink = pink * 0.66 + white * 0.34;
    data[i] = clamp(pink * 1.4, -1, 1);
  }
  return buffer;
}

function createWhiteNoiseBuffer(audioCtx, seconds = 1.5) {
  const length = Math.max(1, Math.floor(audioCtx.sampleRate * seconds));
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

export class TomcatAudio {
  constructor(initialMuted = false) {
    this._ctx = null;
    this._mixBus = null;
    this._compressor = null;
    this._masterGain = null;
    this._pinkBuffer = null;
    this._whiteBuffer = null;
    this._satCurve = null;

    this._turbineAOsc = null;
    this._turbineBOsc = null;
    this._turbineFilter = null;
    this._turbineGain = null;

    this._coreHumOsc = null;
    this._coreNoiseSrc = null;
    this._coreFilter = null;
    this._coreGain = null;

    this._abSubOsc = null;
    this._abNoiseSrc = null;
    this._abShaper = null;
    this._abFilter = null;
    this._abGain = null;

    this._windSrc = null;
    this._windFilter = null;
    this._windGain = null;

    this._lockOsc = null;
    this._lockSubOsc = null;
    this._lockLfo = null;
    this._lockLfoGain = null;
    this._lockFilter = null;
    this._lockGain = null;

    this._muted = Boolean(initialMuted);
    this._paused = false;
    this._started = false;
    this._lockState = 'none';
    this._prevAfterburner = false;

    this._lastCannonAt = -10;
    this._lastMissileAt = -10;
    this._lastExplosionAt = -10;
    this._lastFlareAt = -10;
    this._lastWarningAt = -10;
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
      this._pinkBuffer = createNoiseBuffer(ctx, 2.5);
      this._whiteBuffer = createWhiteNoiseBuffer(ctx, 1.5);
      this._satCurve = createSaturationCurve(19);

      const mixBus = ctx.createGain();
      mixBus.gain.value = 1.0;
      this._mixBus = mixBus;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -13;
      compressor.knee.value = 16;
      compressor.ratio.value = 5.5;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.14;
      this._compressor = compressor;

      const masterGain = ctx.createGain();
      masterGain.gain.value = this._muted || this._paused ? 0.0001 : 0.44;
      this._masterGain = masterGain;

      mixBus.connect(compressor).connect(masterGain).connect(ctx.destination);

      const turbineA = ctx.createOscillator();
      turbineA.type = 'sine';
      turbineA.frequency.value = 460;
      this._turbineAOsc = turbineA;

      const turbineB = ctx.createOscillator();
      turbineB.type = 'triangle';
      turbineB.frequency.value = 695;
      this._turbineBOsc = turbineB;

      const turbineBGain = ctx.createGain();
      turbineBGain.gain.value = 0.42;

      const turbineFilter = ctx.createBiquadFilter();
      turbineFilter.type = 'bandpass';
      turbineFilter.frequency.value = 820;
      turbineFilter.Q.value = 2.6;
      this._turbineFilter = turbineFilter;

      const turbineGain = ctx.createGain();
      turbineGain.gain.value = 0.0001;
      this._turbineGain = turbineGain;

      turbineA.connect(turbineFilter);
      turbineB.connect(turbineBGain).connect(turbineFilter);
      turbineFilter.connect(turbineGain).connect(mixBus);

      const coreHum = ctx.createOscillator();
      coreHum.type = 'sawtooth';
      coreHum.frequency.value = 86;
      this._coreHumOsc = coreHum;

      const coreHumGain = ctx.createGain();
      coreHumGain.gain.value = 0.24;

      const coreNoise = ctx.createBufferSource();
      coreNoise.buffer = this._pinkBuffer;
      coreNoise.loop = true;
      this._coreNoiseSrc = coreNoise;

      const coreFilter = ctx.createBiquadFilter();
      coreFilter.type = 'lowpass';
      coreFilter.frequency.value = 480;
      coreFilter.Q.value = 1.4;
      this._coreFilter = coreFilter;

      const coreGain = ctx.createGain();
      coreGain.gain.value = 0.0001;
      this._coreGain = coreGain;

      coreHum.connect(coreHumGain).connect(coreFilter);
      coreNoise.connect(coreFilter);
      coreFilter.connect(coreGain).connect(mixBus);

      const abSub = ctx.createOscillator();
      abSub.type = 'sawtooth';
      abSub.frequency.value = 54;
      this._abSubOsc = abSub;

      const abSubGain = ctx.createGain();
      abSubGain.gain.value = 0.48;

      const abNoise = ctx.createBufferSource();
      abNoise.buffer = this._pinkBuffer;
      abNoise.loop = true;
      this._abNoiseSrc = abNoise;

      const abShaper = ctx.createWaveShaper();
      abShaper.curve = this._satCurve;
      abShaper.oversample = '2x';
      this._abShaper = abShaper;

      const abFilter = ctx.createBiquadFilter();
      abFilter.type = 'lowpass';
      abFilter.frequency.value = 340;
      abFilter.Q.value = 1.9;
      this._abFilter = abFilter;

      const abGain = ctx.createGain();
      abGain.gain.value = 0.0001;
      this._abGain = abGain;

      abSub.connect(abSubGain).connect(abShaper);
      abNoise.connect(abShaper);
      abShaper.connect(abFilter).connect(abGain).connect(mixBus);

      const windSrc = ctx.createBufferSource();
      windSrc.buffer = this._whiteBuffer;
      windSrc.loop = true;
      this._windSrc = windSrc;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 920;
      windFilter.Q.value = 0.8;
      this._windFilter = windFilter;

      const windGain = ctx.createGain();
      windGain.gain.value = 0.0001;
      this._windGain = windGain;

      windSrc.connect(windFilter).connect(windGain).connect(mixBus);

      const lockOsc = ctx.createOscillator();
      lockOsc.type = 'sawtooth';
      lockOsc.frequency.value = 240;
      this._lockOsc = lockOsc;

      const lockSubOsc = ctx.createOscillator();
      lockSubOsc.type = 'square';
      lockSubOsc.frequency.value = 120;
      this._lockSubOsc = lockSubOsc;

      const lockSubMix = ctx.createGain();
      lockSubMix.gain.value = 0.32;

      const lockLfo = ctx.createOscillator();
      lockLfo.type = 'square';
      lockLfo.frequency.value = 6.5;
      this._lockLfo = lockLfo;

      const lockLfoGain = ctx.createGain();
      lockLfoGain.gain.value = 0.0;
      this._lockLfoGain = lockLfoGain;

      const lockFilter = ctx.createBiquadFilter();
      lockFilter.type = 'bandpass';
      lockFilter.frequency.value = 640;
      lockFilter.Q.value = 3.6;
      this._lockFilter = lockFilter;

      const lockGain = ctx.createGain();
      lockGain.gain.value = 0.0001;
      this._lockGain = lockGain;

      lockOsc.connect(lockFilter);
      lockSubOsc.connect(lockSubMix).connect(lockFilter);
      lockLfo.connect(lockLfoGain).connect(lockOsc.frequency);
      lockFilter.connect(lockGain).connect(mixBus);

      const now = ctx.currentTime;
      turbineA.start(now);
      turbineB.start(now);
      coreHum.start(now);
      coreNoise.start(now);
      abSub.start(now);
      abNoise.start(now);
      windSrc.start(now);
      lockOsc.start(now);
      lockSubOsc.start(now);
      lockLfo.start(now);
      this._started = true;

      if (ctx.state === 'suspended' && !this._muted && !this._paused) {
        ctx.resume().catch(() => {});
      }
      return true;
    } catch {
      this._ctx = null;
      this._started = false;
      return false;
    }
  }

  _syncMaster() {
    if (!this._ctx || !this._masterGain) return;
    const now = this._ctx.currentTime;
    const silent = this._muted || this._paused;
    this._masterGain.gain.cancelScheduledValues(now);
    this._masterGain.gain.setTargetAtTime(silent ? 0.0001 : 0.44, now, 0.03);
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
    this._syncMaster();
  }

  setMuted(nextMuted) {
    this._muted = Boolean(nextMuted);
    this._syncMaster();
    return this._muted;
  }

  toggleMute() {
    return this.setMuted(!this._muted);
  }

  isMuted() {
    return this._muted;
  }

  setPaused(nextPaused) {
    this._paused = Boolean(nextPaused);
    this._syncMaster();
    return this._paused;
  }

  _playAfterburnerLightoff() {
    if (!this._canPlay() || !this._pinkBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;

    const thump = ctx.createOscillator();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(118, now);
    thump.frequency.exponentialRampToValueAtTime(34, now + 0.22);
    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.28, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    thump.connect(thumpGain).connect(this._mixBus);
    thump.start(now);
    thump.stop(now + 0.27);

    const whoosh = ctx.createBufferSource();
    whoosh.buffer = this._pinkBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(760, now);
    flt.frequency.exponentialRampToValueAtTime(220, now + 0.28);
    const wGain = ctx.createGain();
    wGain.gain.setValueAtTime(0.22, now);
    wGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    whoosh.connect(flt).connect(wGain).connect(this._mixBus);
    whoosh.start(now, Math.random() * 1.4, 0.32);
  }

  updateEngine(throttle = 0.5, afterburner = false, mach = 0.65, opts = null) {
    let thr = throttle;
    let ab = afterburner;
    let m = mach;
    let active = true;
    let cockpit = false;
    let wantPaused = this._paused;

    if (throttle && typeof throttle === 'object') {
      const cfg = throttle;
      thr = cfg.throttle !== undefined ? cfg.throttle : 0.5;
      ab = Boolean(cfg.afterburner);
      m = cfg.mach !== undefined ? cfg.mach : 0.65;
      active = cfg.active !== false;
      cockpit = Boolean(cfg.cockpit || cfg.camMode === 'cockpit');
      if (cfg.paused !== undefined) wantPaused = Boolean(cfg.paused);
    } else if (opts && typeof opts === 'object') {
      active = opts.active !== false;
      cockpit = Boolean(opts.cockpit || opts.camMode === 'cockpit');
      if (opts.paused !== undefined) wantPaused = Boolean(opts.paused);
    }

    if (wantPaused !== this._paused) {
      this._paused = wantPaused;
      this._syncMaster();
    }

    if (!this._started || !this._ctx || this._muted || this._paused) return;
    const now = this._ctx.currentTime;

    if (!active) {
      this._turbineGain.gain.setTargetAtTime(0.0001, now, 0.08);
      this._coreGain.gain.setTargetAtTime(0.0001, now, 0.08);
      this._abGain.gain.setTargetAtTime(0.0001, now, 0.08);
      this._windGain.gain.setTargetAtTime(0.0001, now, 0.08);
      this._prevAfterburner = false;
      return;
    }

    const safeThr = clamp(Number(thr) || 0, 0, 1.25);
    const safeMach = clamp(Number(m) || 0, 0, 2.4);
    const isAb = Boolean(ab);
    const cockpitDamp = cockpit ? 0.72 : 1.0;

    if (isAb && !this._prevAfterburner) {
      this._playAfterburnerLightoff();
    }
    this._prevAfterburner = isAb;

    const turbineBase = 360 + safeThr * 520 + safeMach * 290 + (isAb ? 140 : 0);
    this._turbineAOsc.frequency.setTargetAtTime(turbineBase, now, 0.045);
    this._turbineBOsc.frequency.setTargetAtTime(turbineBase * 1.498, now, 0.045);
    this._turbineFilter.frequency.setTargetAtTime(turbineBase * 1.35, now, 0.05);
    this._turbineGain.gain.setTargetAtTime(
      (0.032 + safeThr * 0.042 + (isAb ? 0.018 : 0)) * cockpitDamp,
      now,
      0.05
    );

    const coreHz = 68 + safeThr * 72 + safeMach * 36;
    this._coreHumOsc.frequency.setTargetAtTime(coreHz, now, 0.05);
    this._coreFilter.frequency.setTargetAtTime(
      (310 + safeThr * 580 + safeMach * 460 + (isAb ? 320 : 0)) * (cockpit ? 0.76 : 1.0),
      now,
      0.05
    );
    this._coreGain.gain.setTargetAtTime(
      (0.085 + safeThr * 0.11 + safeMach * 0.04) * cockpitDamp,
      now,
      0.055
    );

    const abLevel = isAb ? clamp(0.18 + safeThr * 0.13 + safeMach * 0.04, 0.16, 0.34) : 0.0001;
    this._abSubOsc.frequency.setTargetAtTime(isAb ? 44 + safeMach * 24 : 42, now, 0.05);
    this._abFilter.frequency.setTargetAtTime(
      isAb ? (260 + safeMach * 280) * (cockpit ? 0.8 : 1.0) : 180,
      now,
      0.06
    );
    this._abGain.gain.setTargetAtTime(abLevel * cockpitDamp, now, 0.06);

    const airFlow = Math.pow(clamp(safeMach / 1.4, 0, 1.3), 1.6);
    this._windFilter.frequency.setTargetAtTime(520 + airFlow * 1650, now, 0.07);
    this._windGain.gain.setTargetAtTime(
      Math.max(0.0001, airFlow * 0.095 * (cockpit ? 0.65 : 1.0)),
      now,
      0.07
    );
  }

  playCannon() {
    if (!this._canPlay() || !this._whiteBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastCannonAt < 0.05) return;
    this._lastCannonAt = now;

    const jitter = 0.94 + Math.random() * 0.12;

    const punch = ctx.createOscillator();
    punch.type = 'sawtooth';
    punch.frequency.setValueAtTime(165 * jitter, now);
    punch.frequency.exponentialRampToValueAtTime(52, now + 0.048);
    const punchGain = ctx.createGain();
    punchGain.gain.setValueAtTime(0.24, now);
    punchGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    punch.connect(punchGain).connect(this._mixBus);
    punch.start(now);
    punch.stop(now + 0.06);

    const crack = ctx.createBufferSource();
    crack.buffer = this._whiteBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1850 * jitter, now);
    flt.frequency.exponentialRampToValueAtTime(620, now + 0.045);
    flt.Q.value = 1.6;
    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.21, now);
    crackGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.052);
    crack.connect(flt).connect(crackGain).connect(this._mixBus);
    crack.start(now, Math.random() * 0.9, 0.06);
  }

  setLockTone(state = 'none') {
    let normalized = 'none';
    if (state === 'locked' || state === 'lock' || state === 2 || state === true) {
      normalized = 'locked';
    } else if (state === 'search' || state === 'acquiring' || state === 'tracking' || state === 1) {
      normalized = 'search';
    }
    this._lockState = normalized;

    if (!this._started || !this._ctx) {
      if (normalized === 'none' || this._muted || this._paused) return;
      if (!this._ensureContext()) return;
    }

    const now = this._ctx.currentTime;
    if (normalized === 'none' || this._muted || this._paused) {
      this._lockGain.gain.setTargetAtTime(0.0001, now, 0.03);
      return;
    }

    if (normalized === 'search') {
      this._lockOsc.frequency.setTargetAtTime(245, now, 0.03);
      this._lockSubOsc.frequency.setTargetAtTime(122, now, 0.03);
      this._lockLfo.frequency.setTargetAtTime(6.2, now, 0.03);
      this._lockLfoGain.gain.setTargetAtTime(26, now, 0.03);
      this._lockFilter.frequency.setTargetAtTime(620, now, 0.03);
      this._lockFilter.Q.setTargetAtTime(3.0, now, 0.03);
      this._lockGain.gain.setTargetAtTime(0.058, now, 0.035);
    } else {
      this._lockOsc.frequency.setTargetAtTime(1240, now, 0.02);
      this._lockSubOsc.frequency.setTargetAtTime(620, now, 0.02);
      this._lockLfo.frequency.setTargetAtTime(19.5, now, 0.02);
      this._lockLfoGain.gain.setTargetAtTime(95, now, 0.02);
      this._lockFilter.frequency.setTargetAtTime(1580, now, 0.02);
      this._lockFilter.Q.setTargetAtTime(4.2, now, 0.02);
      this._lockGain.gain.setTargetAtTime(0.072, now, 0.025);
    }
  }

  playMissile() {
    if (!this._canPlay() || !this._pinkBuffer || !this._whiteBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastMissileAt < 0.14) return;
    this._lastMissileAt = now;

    const igniter = ctx.createOscillator();
    igniter.type = 'triangle';
    igniter.frequency.setValueAtTime(195, now);
    igniter.frequency.exponentialRampToValueAtTime(48, now + 0.18);
    const ignGain = ctx.createGain();
    ignGain.gain.setValueAtTime(0.28, now);
    ignGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    igniter.connect(ignGain).connect(this._mixBus);
    igniter.start(now);
    igniter.stop(now + 0.24);

    const railHiss = ctx.createBufferSource();
    railHiss.buffer = this._whiteBuffer;
    const hissFlt = ctx.createBiquadFilter();
    hissFlt.type = 'bandpass';
    hissFlt.frequency.setValueAtTime(2900, now);
    hissFlt.frequency.exponentialRampToValueAtTime(540, now + 0.62);
    hissFlt.Q.value = 1.25;
    const hissGain = ctx.createGain();
    hissGain.gain.setValueAtTime(0.001, now);
    hissGain.gain.linearRampToValueAtTime(0.28, now + 0.045);
    hissGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.68);
    railHiss.connect(hissFlt).connect(hissGain).connect(this._mixBus);
    railHiss.start(now, Math.random() * 0.5, 0.7);

    const rocketBody = ctx.createBufferSource();
    rocketBody.buffer = this._pinkBuffer;
    const bodyFlt = ctx.createBiquadFilter();
    bodyFlt.type = 'lowpass';
    bodyFlt.frequency.setValueAtTime(640, now);
    bodyFlt.frequency.exponentialRampToValueAtTime(180, now + 0.72);
    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.24, now + 0.02);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
    rocketBody.connect(bodyFlt).connect(bodyGain).connect(this._mixBus);
    rocketBody.start(now, Math.random() * 1.2, 0.78);
  }

  playExplosion(dist = 0) {
    if (!this._canPlay() || !this._pinkBuffer || !this._whiteBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastExplosionAt < 0.07) return;
    this._lastExplosionAt = now;

    const d = Math.max(0, Number(dist) || 0);
    const att = clamp(1 / (1 + d / 200), 0.14, 1.0);

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(118, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.56);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.52 * att, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
    sub.connect(subGain).connect(this._mixBus);
    sub.start(now);
    sub.stop(now + 0.65);

    const blast = ctx.createBufferSource();
    blast.buffer = this._pinkBuffer;
    const blastFlt = ctx.createBiquadFilter();
    blastFlt.type = 'lowpass';
    blastFlt.frequency.setValueAtTime(980 * (0.45 + 0.55 * att), now);
    blastFlt.frequency.exponentialRampToValueAtTime(115, now + 0.85);
    blastFlt.Q.value = 1.6;
    const blastGain = ctx.createGain();
    blastGain.gain.setValueAtTime(0.46 * att, now);
    blastGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.92);
    blast.connect(blastFlt).connect(blastGain).connect(this._mixBus);
    blast.start(now, Math.random() * 1.1, 0.96);

    const ringAt = now + 0.085;
    const ring = ctx.createBufferSource();
    ring.buffer = this._whiteBuffer;
    const ringFlt = ctx.createBiquadFilter();
    ringFlt.type = 'bandpass';
    ringFlt.frequency.setValueAtTime(1420 * att + 320, ringAt);
    ringFlt.frequency.exponentialRampToValueAtTime(240, ringAt + 0.42);
    ringFlt.Q.value = 2.0;
    const ringGain = ctx.createGain();
    ringGain.gain.setValueAtTime(0.2 * att, ringAt);
    ringGain.gain.exponentialRampToValueAtTime(0.0001, ringAt + 0.46);
    ring.connect(ringFlt).connect(ringGain).connect(this._mixBus);
    ring.start(ringAt, Math.random() * 0.7, 0.5);
  }

  playFlare() {
    if (!this._canPlay() || !this._whiteBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastFlareAt < 0.08) return;
    this._lastFlareAt = now;

    const pop = ctx.createOscillator();
    pop.type = 'triangle';
    pop.frequency.setValueAtTime(320, now);
    pop.frequency.exponentialRampToValueAtTime(86, now + 0.065);
    const popGain = ctx.createGain();
    popGain.gain.setValueAtTime(0.24, now);
    popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    pop.connect(popGain).connect(this._mixBus);
    pop.start(now);
    pop.stop(now + 0.085);

    const sizzle = ctx.createBufferSource();
    sizzle.buffer = this._whiteBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'highpass';
    flt.frequency.value = 2400;
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.14, now + 0.015);
    sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    sizzle.connect(flt).connect(sGain).connect(this._mixBus);
    sizzle.start(now + 0.015, Math.random() * 0.8, 0.26);
  }

  playWarning(kind = 'missile') {
    if (!this._canPlay()) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastWarningAt < 0.24) return;
    this._lastWarningAt = now;

    const isStall = kind === 'stall';
    const freqs = isStall ? [880, 660] : [1540, 1220];
    for (let i = 0; i < freqs.length; i += 1) {
      const t = now + i * 0.095;
      const osc = ctx.createOscillator();
      osc.type = isStall ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(freqs[i], t);
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = freqs[i];
      flt.Q.value = 2.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.082);
      osc.connect(flt).connect(g).connect(this._mixBus);
      osc.start(t);
      osc.stop(t + 0.09);
    }
  }

  playRingClear() {
    if (!this._canPlay()) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    const notes = [587.33, 880.0, 1174.66];
    for (let i = 0; i < notes.length; i += 1) {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[i], t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      osc.connect(g).connect(this._mixBus);
      osc.start(t);
      osc.stop(t + 0.26);
    }
  }

  playSonicBoom() {
    if (!this._canPlay() || !this._pinkBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    for (let i = 0; i < 2; i += 1) {
      const t = now + i * 0.075;
      const boom = ctx.createOscillator();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(92 - i * 16, t);
      boom.frequency.exponentialRampToValueAtTime(24, t + 0.26);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.32 - i * 0.08, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      boom.connect(g).connect(this._mixBus);
      boom.start(t);
      boom.stop(t + 0.32);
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
      stopNode(this._turbineAOsc);
      stopNode(this._turbineBOsc);
      stopNode(this._coreHumOsc);
      stopNode(this._coreNoiseSrc);
      stopNode(this._abSubOsc);
      stopNode(this._abNoiseSrc);
      stopNode(this._windSrc);
      stopNode(this._lockOsc);
      stopNode(this._lockSubOsc);
      stopNode(this._lockLfo);
      this._ctx.close().catch(() => {});
      this._ctx = null;
    }
    this._mixBus = null;
    this._compressor = null;
    this._masterGain = null;
    this._pinkBuffer = null;
    this._whiteBuffer = null;
    this._satCurve = null;
    this._turbineAOsc = null;
    this._turbineBOsc = null;
    this._turbineFilter = null;
    this._turbineGain = null;
    this._coreHumOsc = null;
    this._coreNoiseSrc = null;
    this._coreFilter = null;
    this._coreGain = null;
    this._abSubOsc = null;
    this._abNoiseSrc = null;
    this._abShaper = null;
    this._abFilter = null;
    this._abGain = null;
    this._windSrc = null;
    this._windFilter = null;
    this._windGain = null;
    this._lockOsc = null;
    this._lockSubOsc = null;
    this._lockLfo = null;
    this._lockLfoGain = null;
    this._lockFilter = null;
    this._lockGain = null;
    this._started = false;
  }
}

export function createTomcatAudio(initialMuted = false) {
  return new TomcatAudio(initialMuted);
}

export default TomcatAudio;
