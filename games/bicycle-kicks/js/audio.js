function createPinkNoiseBuffer(audioCtx, durationSec = 2.6) {
  const length = Math.max(1, Math.floor(audioCtx.sampleRate * durationSec));
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.1848) * 0.14));
  }
  return buffer;
}

function createWarmDriveCurve(amount = 10) {
  const samples = 512;
  const curve = new Float32Array(samples);
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

export class BicycleKicksAudio {
  constructor(initialMuted = false) {
    this._ctx = null;
    this._mixBus = null;
    this._compressor = null;
    this._masterGain = null;
    this._noiseBuffer = null;
    this._driveCurve = null;

    this._breezeSrc = null;
    this._breezeFilter = null;
    this._breezeLfo = null;
    this._breezeGain = null;

    this._cricketCarrierA = null;
    this._cricketCarrierB = null;
    this._cricketPulseLfo = null;
    this._cricketPulseGain = null;
    this._cricketMasterGain = null;

    this._ambienceTimer = null;

    this._muted = Boolean(initialMuted);
    this._paused = false;
    this._ambience = 'none';

    this._lastKickAt = -10;
    this._lastPassAt = -10;
    this._lastChipAt = -10;
    this._lastDashAt = -10;
    this._lastFakeAt = -10;
    this._lastStealAt = -10;
    this._lastPostAt = -10;
    this._lastNetAt = -10;
    this._lastStepAt = -10;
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
      this._noiseBuffer = createPinkNoiseBuffer(ctx, 3.0);
      this._driveCurve = createWarmDriveCurve(10);

      this._mixBus = ctx.createGain();
      this._mixBus.gain.value = 1.0;

      this._compressor = ctx.createDynamicsCompressor();
      this._compressor.threshold.value = -14;
      this._compressor.knee.value = 16;
      this._compressor.ratio.value = 4.5;
      this._compressor.attack.value = 0.004;
      this._compressor.release.value = 0.14;

      this._masterGain = ctx.createGain();
      this._masterGain.gain.value = this._muted || this._paused ? 0.0001 : 0.56;

      this._mixBus
        .connect(this._compressor)
        .connect(this._masterGain)
        .connect(ctx.destination);

      this._initAmbienceNodes(ctx);
      this._applyAmbienceTarget();
      this._syncAmbienceScheduler();

      if (ctx.state === 'suspended' && !this._muted && !this._paused) {
        ctx.resume().catch(() => {});
      }
      return true;
    } catch {
      this._ctx = null;
      return false;
    }
  }

  _initAmbienceNodes(ctx) {
    const now = ctx.currentTime;

    this._breezeGain = ctx.createGain();
    this._breezeGain.gain.value = 0.0001;
    this._breezeGain.connect(this._mixBus);

    const breezeSrc = ctx.createBufferSource();
    breezeSrc.buffer = this._noiseBuffer;
    breezeSrc.loop = true;

    const breezeFilter = ctx.createBiquadFilter();
    breezeFilter.type = 'bandpass';
    breezeFilter.frequency.value = 520;
    breezeFilter.Q.value = 0.72;

    const breezeSoft = ctx.createBiquadFilter();
    breezeSoft.type = 'lowpass';
    breezeSoft.frequency.value = 1550;

    const breezeLfo = ctx.createOscillator();
    breezeLfo.type = 'sine';
    breezeLfo.frequency.value = 0.14;
    const breezeDepth = ctx.createGain();
    breezeDepth.gain.value = 165;
    breezeLfo.connect(breezeDepth).connect(breezeFilter.frequency);

    const breezeSubGain = ctx.createGain();
    breezeSubGain.gain.value = 0.12;

    breezeSrc
      .connect(breezeFilter)
      .connect(breezeSoft)
      .connect(breezeSubGain)
      .connect(this._breezeGain);

    this._cricketMasterGain = ctx.createGain();
    this._cricketMasterGain.gain.value = 0.0001;
    this._cricketMasterGain.connect(this._mixBus);

    const cricketCarrierA = ctx.createOscillator();
    cricketCarrierA.type = 'sine';
    cricketCarrierA.frequency.value = 4180;

    const cricketCarrierB = ctx.createOscillator();
    cricketCarrierB.type = 'sine';
    cricketCarrierB.frequency.value = 4395;

    const cricketBand = ctx.createBiquadFilter();
    cricketBand.type = 'bandpass';
    cricketBand.frequency.value = 4280;
    cricketBand.Q.value = 3.2;

    const cricketPulseGain = ctx.createGain();
    cricketPulseGain.gain.value = 0.0;

    const cricketPulseLfo = ctx.createOscillator();
    cricketPulseLfo.type = 'sine';
    cricketPulseLfo.frequency.value = 16.5;

    const cricketLfoScale = ctx.createGain();
    cricketLfoScale.gain.value = 0.015;
    cricketPulseLfo.connect(cricketLfoScale).connect(cricketPulseGain.gain);

    cricketCarrierA.connect(cricketBand);
    cricketCarrierB.connect(cricketBand);
    cricketBand.connect(cricketPulseGain).connect(this._cricketMasterGain);

    breezeSrc.start(now);
    breezeLfo.start(now);
    cricketCarrierA.start(now);
    cricketCarrierB.start(now);
    cricketPulseLfo.start(now);

    this._breezeSrc = breezeSrc;
    this._breezeFilter = breezeFilter;
    this._breezeLfo = breezeLfo;
    this._cricketCarrierA = cricketCarrierA;
    this._cricketCarrierB = cricketCarrierB;
    this._cricketPulseLfo = cricketPulseLfo;
    this._cricketPulseGain = cricketPulseGain;
  }

  _syncMasterState() {
    if (!this._ctx || !this._masterGain) return;
    const now = this._ctx.currentTime;
    const silent = this._muted || this._paused;
    this._masterGain.gain.cancelScheduledValues(now);
    this._masterGain.gain.setTargetAtTime(silent ? 0.0001 : 0.56, now, 0.035);
    if (silent && this._ctx.state === 'running') {
      this._ctx.suspend().catch(() => {});
    } else if (!silent && this._ctx.state === 'suspended') {
      this._ctx.resume().catch(() => {});
    }
    this._syncAmbienceScheduler();
  }

  _applyAmbienceTarget() {
    if (!this._ctx || !this._breezeGain || !this._cricketMasterGain) return;
    const now = this._ctx.currentTime;
    let breezeTarget = 0.0001;
    let breezeFreq = 520;
    let cricketTarget = 0.0001;

    if (this._ambience === 'afternoon' || this._ambience === 'day') {
      breezeTarget = 0.62;
      breezeFreq = 560;
    } else if (this._ambience === 'sunset') {
      breezeTarget = 0.54;
      breezeFreq = 440;
      cricketTarget = 0.14;
    } else if (this._ambience === 'night') {
      breezeTarget = 0.34;
      breezeFreq = 350;
      cricketTarget = 0.52;
    } else if (this._ambience === 'menu') {
      breezeTarget = 0.42;
      breezeFreq = 500;
    }

    this._breezeGain.gain.cancelScheduledValues(now);
    this._cricketMasterGain.gain.cancelScheduledValues(now);
    this._breezeGain.gain.setTargetAtTime(breezeTarget, now, 0.42);
    this._cricketMasterGain.gain.setTargetAtTime(cricketTarget, now, 0.45);
    if (this._breezeFilter) {
      this._breezeFilter.frequency.setTargetAtTime(breezeFreq, now, 0.42);
    }
  }

  _clearAmbienceTimer() {
    if (this._ambienceTimer !== null) {
      clearTimeout(this._ambienceTimer);
      this._ambienceTimer = null;
    }
  }

  _syncAmbienceScheduler() {
    this._clearAmbienceTimer();
    if (!this._ctx || this._muted || this._paused || this._ambience === 'none') return;
    if (typeof setTimeout !== 'function') return;

    const scheduleNext = () => {
      if (!this._ctx || this._muted || this._paused || this._ambience === 'none') {
        this._ambienceTimer = null;
        return;
      }
      const isNight = this._ambience === 'night';
      const delayMs = isNight
        ? 2200 + Math.random() * 2600
        : 2800 + Math.random() * 3600;
      this._ambienceTimer = setTimeout(() => {
        this._ambienceTimer = null;
        if (!this._ctx || this._muted || this._paused || this._ctx.state !== 'running') {
          return;
        }
        if (this._ambience === 'night') {
          this._playEveningCricketAccent();
        } else if (this._ambience === 'afternoon' || this._ambience === 'sunset' || this._ambience === 'menu') {
          this._playMediterraneanBirdChirp(this._ambience === 'sunset' ? 0.65 : 1.0);
        }
        scheduleNext();
      }, delayMs);
    };

    scheduleNext();
  }

  _playMediterraneanBirdChirp(level = 1.0) {
    if (!this._ctx || !this._mixBus) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    const baseFreq = 2250 + Math.random() * 950;
    const chirps = Math.random() > 0.45 ? 2 : 3;

    for (let i = 0; i < chirps; i += 1) {
      const t = now + i * 0.11;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * (0.94 + i * 0.06), t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * (1.26 - i * 0.04), t + 0.045);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.92, t + 0.085);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.018 * level, t + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.092);

      osc.connect(g).connect(this._mixBus);
      osc.start(t);
      osc.stop(t + 0.1);
    }
  }

  _playEveningCricketAccent() {
    if (!this._ctx || !this._mixBus) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    const freq = 4080 + Math.random() * 440;
    for (let i = 0; i < 3; i += 1) {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.013, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.048);
      osc.connect(g).connect(this._mixBus);
      osc.start(t);
      osc.stop(t + 0.055);
    }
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

  setAmbience(mode = 'none') {
    const raw = typeof mode === 'string' ? mode.trim().toLowerCase() : 'none';
    const normalized =
      raw === 'day' ? 'afternoon' : ['afternoon', 'sunset', 'night', 'menu', 'none'].includes(raw) ? raw : 'none';
    this._ambience = normalized;
    if (this._ctx) {
      this._applyAmbienceTarget();
      this._syncAmbienceScheduler();
    }
  }

  playKick(power = 0.7, isGold = false) {
    if (!this._canPlay() || !this._noiseBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastKickAt < 0.055) return;
    this._lastKickAt = now;

    const p = Math.max(0.25, Math.min(1.0, Number(power) || 0.7));
    const gold = Boolean(isGold);

    const body = ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(145 + p * 52, now);
    body.frequency.exponentialRampToValueAtTime(38, now + 0.14 + p * 0.06);

    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.001, now);
    bodyGain.gain.linearRampToValueAtTime((gold ? 0.42 : 0.24 + p * 0.14), now + 0.006);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19 + p * 0.06);
    body.connect(bodyGain).connect(this._mixBus);
    body.start(now);
    body.stop(now + 0.28);

    const slap = ctx.createBufferSource();
    slap.buffer = this._noiseBuffer;
    const slapFilter = ctx.createBiquadFilter();
    slapFilter.type = 'bandpass';
    slapFilter.frequency.setValueAtTime(1050 + p * 700, now);
    slapFilter.frequency.exponentialRampToValueAtTime(340, now + 0.11);
    slapFilter.Q.value = 1.6;
    const slapGain = ctx.createGain();
    slapGain.gain.setValueAtTime(0.001, now);
    slapGain.gain.linearRampToValueAtTime(0.18 + p * 0.15, now + 0.005);
    slapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    slap.connect(slapFilter).connect(slapGain).connect(this._mixBus);
    slap.start(now, Math.random() * 1.4, 0.15);

    if (gold) {
      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(112, now);
      sub.frequency.exponentialRampToValueAtTime(32, now + 0.24);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.32, now);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      sub.connect(sg).connect(this._mixBus);
      sub.start(now);
      sub.stop(now + 0.28);

      const chimes = [783.99, 1174.66, 1567.98];
      for (let i = 0; i < chimes.length; i += 1) {
        const t = now + i * 0.018;
        const osc = ctx.createOscillator();
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(chimes[i], t);
        osc.frequency.exponentialRampToValueAtTime(chimes[i] * 1.04, t + 0.24);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.11 / (1 + i * 0.3), t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
        osc.connect(g).connect(this._mixBus);
        osc.start(t);
        osc.stop(t + 0.31);
      }
    }
  }

  playPass() {
    if (!this._canPlay() || !this._noiseBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastPassAt < 0.045) return;
    this._lastPassAt = now;

    const tap = ctx.createOscillator();
    tap.type = 'sine';
    tap.frequency.setValueAtTime(215, now);
    tap.frequency.exponentialRampToValueAtTime(76, now + 0.075);
    const tapGain = ctx.createGain();
    tapGain.gain.setValueAtTime(0.001, now);
    tapGain.gain.linearRampToValueAtTime(0.24, now + 0.005);
    tapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.088);
    tap.connect(tapGain).connect(this._mixBus);
    tap.start(now);
    tap.stop(now + 0.1);

    const click = ctx.createBufferSource();
    click.buffer = this._noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 1750;
    flt.Q.value = 2.1;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.14, now);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    click.connect(flt).connect(cg).connect(this._mixBus);
    click.start(now, Math.random() * 1.6, 0.07);
  }

  playChip() {
    if (!this._canPlay() || !this._noiseBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastChipAt < 0.06) return;
    this._lastChipAt = now;

    const scoop = ctx.createOscillator();
    scoop.type = 'sine';
    scoop.frequency.setValueAtTime(260, now);
    scoop.frequency.exponentialRampToValueAtTime(640, now + 0.14);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.16, now + 0.014);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    scoop.connect(sg).connect(this._mixBus);
    scoop.start(now);
    scoop.stop(now + 0.18);

    const brush = ctx.createBufferSource();
    brush.buffer = this._noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'highpass';
    flt.frequency.value = 1250;
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.13, now);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    brush.connect(flt).connect(bg).connect(this._mixBus);
    brush.start(now, Math.random() * 1.5, 0.14);
  }

  playBicycleKick() {
    if (!this._canPlay() || !this._noiseBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;

    const swoosh = ctx.createBufferSource();
    swoosh.buffer = this._noiseBuffer;
    const swooshFlt = ctx.createBiquadFilter();
    swooshFlt.type = 'bandpass';
    swooshFlt.frequency.setValueAtTime(420, now);
    swooshFlt.frequency.exponentialRampToValueAtTime(2650, now + 0.12);
    swooshFlt.frequency.exponentialRampToValueAtTime(520, now + 0.34);
    swooshFlt.Q.value = 1.9;
    const swooshGain = ctx.createGain();
    swooshGain.gain.setValueAtTime(0.001, now);
    swooshGain.gain.linearRampToValueAtTime(0.32, now + 0.045);
    swooshGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    swoosh.connect(swooshFlt).connect(swooshGain).connect(this._mixBus);
    swoosh.start(now, Math.random() * 1.2, 0.4);

    const hitAt = now + 0.055;

    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(165, hitAt);
    thump.frequency.exponentialRampToValueAtTime(32, hitAt + 0.32);
    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.001, hitAt);
    thumpGain.gain.linearRampToValueAtTime(0.48, hitAt + 0.008);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, hitAt + 0.36);
    thump.connect(thumpGain).connect(this._mixBus);
    thump.start(hitAt);
    thump.stop(hitAt + 0.38);

    const crack = ctx.createOscillator();
    crack.type = 'sawtooth';
    crack.frequency.setValueAtTime(260, hitAt);
    crack.frequency.exponentialRampToValueAtTime(68, hitAt + 0.16);
    const shaper = ctx.createWaveShaper();
    shaper.curve = this._driveCurve;
    const crackFlt = ctx.createBiquadFilter();
    crackFlt.type = 'lowpass';
    crackFlt.frequency.setValueAtTime(1850, hitAt);
    crackFlt.frequency.exponentialRampToValueAtTime(260, hitAt + 0.18);
    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.24, hitAt);
    crackGain.gain.exponentialRampToValueAtTime(0.0001, hitAt + 0.2);
    crack.connect(shaper).connect(crackFlt).connect(crackGain).connect(this._mixBus);
    crack.start(hitAt);
    crack.stop(hitAt + 0.22);

    const shimmer = [880.0, 1108.73, 1318.51, 1760.0, 2217.46];
    for (let i = 0; i < shimmer.length; i += 1) {
      const t = hitAt + i * 0.026;
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(shimmer[i], t);
      osc.frequency.exponentialRampToValueAtTime(shimmer[i] * 1.03, t + 0.42);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.105 / (1 + i * 0.22), t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
      osc.connect(g).connect(this._mixBus);
      osc.start(t);
      osc.stop(t + 0.52);
    }
  }

  playDash() {
    if (!this._canPlay() || !this._noiseBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastDashAt < 0.08) return;
    this._lastDashAt = now;

    const gust = ctx.createBufferSource();
    gust.buffer = this._noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(520, now);
    flt.frequency.exponentialRampToValueAtTime(2150, now + 0.08);
    flt.frequency.exponentialRampToValueAtTime(640, now + 0.22);
    flt.Q.value = 1.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    gust.connect(flt).connect(g).connect(this._mixBus);
    gust.start(now, Math.random() * 1.6, 0.26);

    const pulse = ctx.createOscillator();
    pulse.type = 'triangle';
    pulse.frequency.setValueAtTime(240, now);
    pulse.frequency.exponentialRampToValueAtTime(420, now + 0.11);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.09, now);
    pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    pulse.connect(pg).connect(this._mixBus);
    pulse.start(now);
    pulse.stop(now + 0.14);
  }

  playFake() {
    if (!this._canPlay() || !this._noiseBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastFakeAt < 0.08) return;
    this._lastFakeAt = now;

    const zip = ctx.createOscillator();
    zip.type = 'triangle';
    zip.frequency.setValueAtTime(520, now);
    zip.frequency.exponentialRampToValueAtTime(980, now + 0.055);
    zip.frequency.exponentialRampToValueAtTime(660, now + 0.14);
    const zg = ctx.createGain();
    zg.gain.setValueAtTime(0.001, now);
    zg.gain.linearRampToValueAtTime(0.16, now + 0.012);
    zg.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    zip.connect(zg).connect(this._mixBus);
    zip.start(now);
    zip.stop(now + 0.18);

    const pivot = ctx.createBufferSource();
    pivot.buffer = this._noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 2300;
    flt.Q.value = 2.6;
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.14, now);
    pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    pivot.connect(flt).connect(pg).connect(this._mixBus);
    pivot.start(now, Math.random() * 1.5, 0.11);
  }

  playSteal() {
    if (!this._canPlay() || !this._noiseBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastStealAt < 0.08) return;
    this._lastStealAt = now;

    const poke = ctx.createOscillator();
    poke.type = 'triangle';
    poke.frequency.setValueAtTime(240, now);
    poke.frequency.exponentialRampToValueAtTime(84, now + 0.08);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.24, now);
    pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    poke.connect(pg).connect(this._mixBus);
    poke.start(now);
    poke.stop(now + 0.11);

    const pingNotes = [587.33, 880.0];
    for (let i = 0; i < pingNotes.length; i += 1) {
      const t = now + i * 0.04;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(pingNotes[i], t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      osc.connect(g).connect(this._mixBus);
      osc.start(t);
      osc.stop(t + 0.13);
    }
  }

  playPostHit() {
    if (!this._canPlay() || !this._noiseBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastPostAt < 0.08) return;
    this._lastPostAt = now;

    const partials = [
      { freq: 392, gain: 0.2, decay: 0.56, type: 'triangle' },
      { freq: 742, gain: 0.15, decay: 0.44, type: 'sine' },
      { freq: 1185, gain: 0.11, decay: 0.34, type: 'sine' },
      { freq: 1890, gain: 0.075, decay: 0.25, type: 'sine' },
      { freq: 2640, gain: 0.045, decay: 0.16, type: 'sine' },
    ];

    for (let i = 0; i < partials.length; i += 1) {
      const p = partials[i];
      const osc = ctx.createOscillator();
      osc.type = p.type;
      osc.frequency.setValueAtTime(p.freq * 1.015, now);
      osc.frequency.exponentialRampToValueAtTime(p.freq, now + 0.04);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(p.gain, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);
      osc.connect(g).connect(this._mixBus);
      osc.start(now);
      osc.stop(now + p.decay + 0.04);
    }

    const impact = ctx.createBufferSource();
    impact.buffer = this._noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 1450;
    flt.Q.value = 2.4;
    const ig = ctx.createGain();
    ig.gain.setValueAtTime(0.22, now);
    ig.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    impact.connect(flt).connect(ig).connect(this._mixBus);
    impact.start(now, Math.random() * 1.5, 0.08);
  }

  playNetSwish() {
    if (!this._canPlay() || !this._noiseBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastNetAt < 0.08) return;
    this._lastNetAt = now;

    const swish = ctx.createBufferSource();
    swish.buffer = this._noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1700, now);
    flt.frequency.exponentialRampToValueAtTime(3400, now + 0.08);
    flt.frequency.exponentialRampToValueAtTime(980, now + 0.32);
    flt.Q.value = 1.3;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.26, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    swish.connect(flt).connect(g).connect(this._mixBus);
    swish.start(now, Math.random() * 1.2, 0.38);

    const cord = ctx.createOscillator();
    cord.type = 'sine';
    cord.frequency.setValueAtTime(160, now);
    cord.frequency.exponentialRampToValueAtTime(72, now + 0.09);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.11, now);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    cord.connect(cg).connect(this._mixBus);
    cord.start(now);
    cord.stop(now + 0.12);
  }

  _playWhistleBlast(startAt, durationSec) {
    const ctx = this._ctx;
    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.setValueAtTime(2740, startAt);
    oscA.frequency.linearRampToValueAtTime(2815, startAt + 0.03);

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(2845, startAt);

    const peaLfo = ctx.createOscillator();
    peaLfo.type = 'sine';
    peaLfo.frequency.value = 34;
    const peaDepth = ctx.createGain();
    peaDepth.gain.value = 95;
    peaLfo.connect(peaDepth).connect(oscA.frequency);

    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 2820;
    flt.Q.value = 2.8;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, startAt);
    g.gain.linearRampToValueAtTime(0.17, startAt + 0.018);
    g.gain.setValueAtTime(0.16, startAt + Math.max(0.025, durationSec - 0.035));
    g.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);

    oscA.connect(flt);
    oscB.connect(flt);
    flt.connect(g).connect(this._mixBus);

    oscA.start(startAt);
    oscB.start(startAt);
    peaLfo.start(startAt);
    oscA.stop(startAt + durationSec + 0.02);
    oscB.stop(startAt + durationSec + 0.02);
    peaLfo.stop(startAt + durationSec + 0.02);

    if (this._noiseBuffer) {
      const air = ctx.createBufferSource();
      air.buffer = this._noiseBuffer;
      const airFlt = ctx.createBiquadFilter();
      airFlt.type = 'bandpass';
      airFlt.frequency.value = 3100;
      airFlt.Q.value = 3.5;
      const ag = ctx.createGain();
      ag.gain.setValueAtTime(0.0001, startAt);
      ag.gain.linearRampToValueAtTime(0.06, startAt + 0.02);
      ag.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);
      air.connect(airFlt).connect(ag).connect(this._mixBus);
      air.start(startAt, Math.random() * 1.4, durationSec + 0.02);
    }
  }

  playWhistle(kind = 'kickoff') {
    if (!this._canPlay()) return;
    const now = this._ctx.currentTime;
    const normalized = typeof kind === 'string' ? kind.trim().toLowerCase() : 'kickoff';

    if (normalized === 'fulltime' || normalized === 'end' || normalized === 'finish') {
      this._playWhistleBlast(now, 0.16);
      this._playWhistleBlast(now + 0.22, 0.16);
      this._playWhistleBlast(now + 0.46, 0.56);
    } else {
      this._playWhistleBlast(now, 0.36);
    }
  }

  _playCheerSwell(startAt, durationSec, intensity = 0.2) {
    if (!this._ctx || !this._noiseBuffer) return;
    const ctx = this._ctx;
    const cheer = ctx.createBufferSource();
    cheer.buffer = this._noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(920, startAt);
    flt.frequency.linearRampToValueAtTime(1420, startAt + durationSec * 0.38);
    flt.frequency.linearRampToValueAtTime(860, startAt + durationSec);
    flt.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, startAt);
    g.gain.linearRampToValueAtTime(intensity, startAt + 0.14);
    g.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);
    cheer.connect(flt).connect(g).connect(this._mixBus);
    cheer.start(startAt, Math.random() * 0.8, durationSec + 0.06);
  }

  playGoalFanfare(isBicycle = false) {
    if (!this._canPlay()) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    const bike = Boolean(isBicycle);

    this._playCheerSwell(now, bike ? 1.55 : 1.1, bike ? 0.24 : 0.18);

    const melody = bike
      ? [
          { f: 523.25, t: 0.0, d: 0.14 },
          { f: 659.25, t: 0.1, d: 0.14 },
          { f: 783.99, t: 0.2, d: 0.14 },
          { f: 987.77, t: 0.3, d: 0.14 },
          { f: 1046.5, t: 0.42, d: 0.42 },
          { f: 1318.51, t: 0.54, d: 0.62 },
        ]
      : [
          { f: 523.25, t: 0.0, d: 0.13 },
          { f: 659.25, t: 0.11, d: 0.13 },
          { f: 783.99, t: 0.22, d: 0.15 },
          { f: 1046.5, t: 0.36, d: 0.52 },
        ];

    for (let i = 0; i < melody.length; i += 1) {
      const note = melody[i];
      const t = now + note.t;

      const brass = ctx.createOscillator();
      brass.type = 'sawtooth';
      brass.frequency.setValueAtTime(note.f * 0.5, t);
      const bFlt = ctx.createBiquadFilter();
      bFlt.type = 'lowpass';
      bFlt.frequency.setValueAtTime(2200, t);
      bFlt.frequency.exponentialRampToValueAtTime(920, t + note.d);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.001, t);
      bg.gain.linearRampToValueAtTime(0.11, t + 0.018);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + note.d + 0.08);
      brass.connect(bFlt).connect(bg).connect(this._mixBus);
      brass.start(t);
      brass.stop(t + note.d + 0.12);

      const chime = ctx.createOscillator();
      chime.type = 'triangle';
      chime.frequency.setValueAtTime(note.f, t);
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.001, t);
      cg.gain.linearRampToValueAtTime(0.13, t + 0.012);
      cg.gain.exponentialRampToValueAtTime(0.0001, t + note.d + 0.14);
      chime.connect(cg).connect(this._mixBus);
      chime.start(t);
      chime.stop(t + note.d + 0.18);
    }

    if (bike) {
      const sparkle = [1567.98, 2093.0, 2637.02];
      for (let i = 0; i < sparkle.length; i += 1) {
        const t = now + 0.44 + i * 0.07;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(sparkle[i], t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.08, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
        osc.connect(g).connect(this._mixBus);
        osc.start(t);
        osc.stop(t + 0.52);
      }
    }
  }

  playCupFanfare() {
    if (!this._canPlay()) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;

    this._playCheerSwell(now, 2.0, 0.25);

    const sequence = [
      { f: 392.0, t: 0.0, d: 0.14 },
      { f: 523.25, t: 0.13, d: 0.14 },
      { f: 659.25, t: 0.26, d: 0.14 },
      { f: 783.99, t: 0.39, d: 0.18 },
      { f: 659.25, t: 0.58, d: 0.12 },
      { f: 783.99, t: 0.72, d: 0.16 },
      { f: 1046.5, t: 0.9, d: 0.85 },
    ];

    for (let i = 0; i < sequence.length; i += 1) {
      const n = sequence[i];
      const t = now + n.t;

      const brass = ctx.createOscillator();
      brass.type = 'sawtooth';
      brass.frequency.setValueAtTime(n.f * 0.5, t);
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(2400, t);
      flt.frequency.exponentialRampToValueAtTime(980, t + n.d);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.001, t);
      bg.gain.linearRampToValueAtTime(0.115, t + 0.02);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + n.d + 0.1);
      brass.connect(flt).connect(bg).connect(this._mixBus);
      brass.start(t);
      brass.stop(t + n.d + 0.14);

      const bell = ctx.createOscillator();
      bell.type = 'triangle';
      bell.frequency.setValueAtTime(n.f, t);
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.001, t);
      cg.gain.linearRampToValueAtTime(0.13, t + 0.014);
      cg.gain.exponentialRampToValueAtTime(0.0001, t + n.d + 0.18);
      bell.connect(cg).connect(this._mixBus);
      bell.start(t);
      bell.stop(t + n.d + 0.22);
    }

    const finalChord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    for (let i = 0; i < finalChord.length; i += 1) {
      const t = now + 0.9 + i * 0.02;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(finalChord[i], t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.065, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.05);
      osc.connect(g).connect(this._mixBus);
      osc.start(t);
      osc.stop(t + 1.1);
    }
  }

  playFootstep() {
    if (!this._canPlay() || !this._noiseBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastStepAt < 0.11) return;
    this._lastStepAt = now;

    const turf = ctx.createBufferSource();
    turf.buffer = this._noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 620 + Math.random() * 260;
    flt.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.055 + Math.random() * 0.025, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    turf.connect(flt).connect(g).connect(this._mixBus);
    turf.start(now, Math.random() * 1.8, 0.07);
  }

  dispose() {
    this._clearAmbienceTimer();
    if (this._ctx) {
      const stopNode = (node) => {
        try {
          if (node && typeof node.stop === 'function') node.stop();
        } catch {
          return;
        }
      };
      stopNode(this._breezeSrc);
      stopNode(this._breezeLfo);
      stopNode(this._cricketCarrierA);
      stopNode(this._cricketCarrierB);
      stopNode(this._cricketPulseLfo);
      this._ctx.close().catch(() => {});
      this._ctx = null;
    }
    this._mixBus = null;
    this._compressor = null;
    this._masterGain = null;
    this._noiseBuffer = null;
    this._driveCurve = null;
    this._breezeSrc = null;
    this._breezeFilter = null;
    this._breezeLfo = null;
    this._breezeGain = null;
    this._cricketCarrierA = null;
    this._cricketCarrierB = null;
    this._cricketPulseLfo = null;
    this._cricketPulseGain = null;
    this._cricketMasterGain = null;
  }
}

export function createBicycleKicksAudio(initialMuted = false) {
  return new BicycleKicksAudio(initialMuted);
}

export default BicycleKicksAudio;
