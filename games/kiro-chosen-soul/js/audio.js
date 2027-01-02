function createNoiseBuffer(audioCtx, durationSec = 2.5) {
  const length = Math.max(1, Math.floor(audioCtx.sampleRate * durationSec));
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  let pink = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    pink = pink * 0.64 + white * 0.36;
    data[i] = Math.max(-1, Math.min(1, pink * 1.38));
  }
  return buffer;
}

function createWarmSaturationCurve(amount = 14) {
  const samples = 512;
  const curve = new Float32Array(samples);
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

export class KiroAudio {
  constructor(initialMuted = false) {
    this._ctx = null;
    this._mixBus = null;
    this._compressor = null;
    this._masterGain = null;
    this._noiseBuffer = null;
    this._satCurve = null;

    this._sanctuaryWaterSrc = null;
    this._sanctuaryPadA = null;
    this._sanctuaryPadB = null;
    this._sanctuaryLfo = null;
    this._sanctuaryGain = null;

    this._abyssDroneA = null;
    this._abyssDroneB = null;
    this._abyssRumbleSrc = null;
    this._abyssLfo = null;
    this._abyssGain = null;

    this._muted = Boolean(initialMuted);
    this._paused = false;
    this._ambience = 'none';
    this._lastSlashAt = -10;
    this._lastHitAt = -10;
    this._lastDashAt = -10;
    this._lastParryAt = -10;
    this._lastFlameAt = -10;
    this._lastBossSlamAt = -10;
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
      this._noiseBuffer = createNoiseBuffer(ctx, 3.0);
      this._satCurve = createWarmSaturationCurve(14);

      this._mixBus = ctx.createGain();
      this._mixBus.gain.value = 1.0;

      this._compressor = ctx.createDynamicsCompressor();
      this._compressor.threshold.value = -14;
      this._compressor.knee.value = 18;
      this._compressor.ratio.value = 5.0;
      this._compressor.attack.value = 0.004;
      this._compressor.release.value = 0.16;

      this._masterGain = ctx.createGain();
      this._masterGain.gain.value = this._muted || this._paused ? 0.0001 : 0.52;

      this._mixBus
        .connect(this._compressor)
        .connect(this._masterGain)
        .connect(ctx.destination);

      this._initAmbienceNodes(ctx);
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

  _initAmbienceNodes(ctx) {
    const now = ctx.currentTime;

    this._sanctuaryGain = ctx.createGain();
    this._sanctuaryGain.gain.value = 0.0001;
    this._sanctuaryGain.connect(this._mixBus);

    const waterSrc = ctx.createBufferSource();
    waterSrc.buffer = this._noiseBuffer;
    waterSrc.loop = true;

    const waterBand = ctx.createBiquadFilter();
    waterBand.type = 'bandpass';
    waterBand.frequency.value = 640;
    waterBand.Q.value = 0.65;

    const waterLow = ctx.createBiquadFilter();
    waterLow.type = 'lowpass';
    waterLow.frequency.value = 2100;

    const waterSubGain = ctx.createGain();
    waterSubGain.gain.value = 0.14;

    const sanctLfo = ctx.createOscillator();
    sanctLfo.type = 'sine';
    sanctLfo.frequency.value = 0.16;
    const sanctLfoDepth = ctx.createGain();
    sanctLfoDepth.gain.value = 140;
    sanctLfo.connect(sanctLfoDepth).connect(waterBand.frequency);

    waterSrc.connect(waterBand).connect(waterLow).connect(waterSubGain).connect(this._sanctuaryGain);

    const padA = ctx.createOscillator();
    padA.type = 'sine';
    padA.frequency.value = 293.66;
    const padB = ctx.createOscillator();
    padB.type = 'triangle';
    padB.frequency.value = 440.0;
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 780;
    const padGain = ctx.createGain();
    padGain.gain.value = 0.032;

    padA.connect(padFilter);
    padB.connect(padFilter);
    padFilter.connect(padGain).connect(this._sanctuaryGain);

    this._abyssGain = ctx.createGain();
    this._abyssGain.gain.value = 0.0001;
    this._abyssGain.connect(this._mixBus);

    const droneA = ctx.createOscillator();
    droneA.type = 'sawtooth';
    droneA.frequency.value = 36.71;
    const droneB = ctx.createOscillator();
    droneB.type = 'triangle';
    droneB.frequency.value = 55.0;
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 145;
    droneFilter.Q.value = 2.4;

    const abyssLfo = ctx.createOscillator();
    abyssLfo.type = 'sine';
    abyssLfo.frequency.value = 0.11;
    const abyssLfoDepth = ctx.createGain();
    abyssLfoDepth.gain.value = 45;
    abyssLfo.connect(abyssLfoDepth).connect(droneFilter.frequency);

    const droneSubGain = ctx.createGain();
    droneSubGain.gain.value = 0.16;
    droneA.connect(droneFilter);
    droneB.connect(droneFilter);
    droneFilter.connect(droneSubGain).connect(this._abyssGain);

    const rumbleSrc = ctx.createBufferSource();
    rumbleSrc.buffer = this._noiseBuffer;
    rumbleSrc.loop = true;
    const rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.value = 210;
    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.11;
    rumbleSrc.connect(rumbleFilter).connect(rumbleGain).connect(this._abyssGain);

    waterSrc.start(now);
    sanctLfo.start(now);
    padA.start(now);
    padB.start(now);
    droneA.start(now);
    droneB.start(now);
    abyssLfo.start(now);
    rumbleSrc.start(now);

    this._sanctuaryWaterSrc = waterSrc;
    this._sanctuaryPadA = padA;
    this._sanctuaryPadB = padB;
    this._sanctuaryLfo = sanctLfo;
    this._abyssDroneA = droneA;
    this._abyssDroneB = droneB;
    this._abyssRumbleSrc = rumbleSrc;
    this._abyssLfo = abyssLfo;
  }

  _syncMasterState() {
    if (!this._ctx || !this._masterGain) return;
    const now = this._ctx.currentTime;
    const silent = this._muted || this._paused;
    this._masterGain.gain.cancelScheduledValues(now);
    this._masterGain.gain.setTargetAtTime(silent ? 0.0001 : 0.52, now, 0.035);
    if (silent && this._ctx.state === 'running') {
      this._ctx.suspend().catch(() => {});
    } else if (!silent && this._ctx.state === 'suspended') {
      this._ctx.resume().catch(() => {});
    }
  }

  _applyAmbienceTarget() {
    if (!this._ctx || !this._sanctuaryGain || !this._abyssGain) return;
    const now = this._ctx.currentTime;
    let sanctuaryTarget = 0.0001;
    let abyssTarget = 0.0001;

    if (this._ambience === 'sanctuary' || this._ambience === 'sky' || this._ambience === 'stage1') {
      sanctuaryTarget = 0.72;
    } else if (this._ambience === 'abyss' || this._ambience === 'boss' || this._ambience === 'stage2') {
      abyssTarget = 0.78;
    } else if (this._ambience === 'menu') {
      sanctuaryTarget = 0.34;
    }

    this._sanctuaryGain.gain.cancelScheduledValues(now);
    this._abyssGain.gain.cancelScheduledValues(now);
    this._sanctuaryGain.gain.setTargetAtTime(sanctuaryTarget, now, 0.45);
    this._abyssGain.gain.setTargetAtTime(abyssTarget, now, 0.45);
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

  setAmbience(stage = 'none') {
    const normalized =
      typeof stage === 'string' && stage.trim() ? stage.trim().toLowerCase() : 'none';
    this._ambience = normalized;
    if (this._ctx) {
      this._applyAmbienceTarget();
    }
  }

  playSlash(step = 0) {
    if (!this._canPlay() || !this._noiseBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastSlashAt < 0.05) return;
    this._lastSlashAt = now;

    const comboIdx = Math.max(0, Math.min(2, Math.floor(Number(step) || 0)));
    const heavy = comboIdx === 2;
    const pitchScale = comboIdx === 0 ? 1.0 : comboIdx === 1 ? 1.18 : 0.88;
    const dur = heavy ? 0.28 : 0.19;

    const whoosh = ctx.createBufferSource();
    whoosh.buffer = this._noiseBuffer;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime((heavy ? 2400 : 1950) * pitchScale, now);
    band.frequency.exponentialRampToValueAtTime(heavy ? 320 : 480, now + dur);
    band.Q.value = heavy ? 1.9 : 2.5;
    const whooshGain = ctx.createGain();
    whooshGain.gain.setValueAtTime(0.001, now);
    whooshGain.gain.linearRampToValueAtTime(heavy ? 0.34 : 0.24, now + 0.022);
    whooshGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    whoosh.connect(band).connect(whooshGain).connect(this._mixBus);
    whoosh.start(now, Math.random() * 1.8, dur + 0.03);

    const bladeFreqs = heavy ? [587.33, 880, 1318.5] : [740 * pitchScale, 1110 * pitchScale];
    for (let i = 0; i < bladeFreqs.length; i += 1) {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(bladeFreqs[i] * 1.16, now);
      osc.frequency.exponentialRampToValueAtTime(bladeFreqs[i] * 0.72, now + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime((heavy ? 0.12 : 0.085) / (i + 1), now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.04);
      osc.connect(g).connect(this._mixBus);
      osc.start(now);
      osc.stop(now + dur + 0.06);
    }

    if (heavy) {
      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(148, now);
      sub.frequency.exponentialRampToValueAtTime(48, now + 0.18);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.24, now);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      sub.connect(sg).connect(this._mixBus);
      sub.start(now);
      sub.stop(now + 0.22);
    }
  }

  playHit(heavy = false) {
    if (!this._canPlay() || !this._noiseBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastHitAt < 0.045) return;
    this._lastHitAt = now;

    const isHeavy = Boolean(heavy);

    const punch = ctx.createOscillator();
    punch.type = 'triangle';
    punch.frequency.setValueAtTime(isHeavy ? 156 : 195, now);
    punch.frequency.exponentialRampToValueAtTime(isHeavy ? 34 : 58, now + (isHeavy ? 0.2 : 0.11));
    const punchGain = ctx.createGain();
    punchGain.gain.setValueAtTime(isHeavy ? 0.36 : 0.22, now);
    punchGain.gain.exponentialRampToValueAtTime(0.0001, now + (isHeavy ? 0.22 : 0.12));
    punch.connect(punchGain).connect(this._mixBus);
    punch.start(now);
    punch.stop(now + (isHeavy ? 0.24 : 0.14));

    const snap = ctx.createBufferSource();
    snap.buffer = this._noiseBuffer;
    const snapFlt = ctx.createBiquadFilter();
    snapFlt.type = 'bandpass';
    snapFlt.frequency.setValueAtTime(isHeavy ? 1350 : 2100, now);
    snapFlt.frequency.exponentialRampToValueAtTime(isHeavy ? 260 : 620, now + (isHeavy ? 0.26 : 0.11));
    snapFlt.Q.value = 1.7;
    const snapGain = ctx.createGain();
    snapGain.gain.setValueAtTime(isHeavy ? 0.28 : 0.17, now);
    snapGain.gain.exponentialRampToValueAtTime(0.0001, now + (isHeavy ? 0.28 : 0.12));
    snap.connect(snapFlt).connect(snapGain).connect(this._mixBus);
    snap.start(now, Math.random() * 1.5, isHeavy ? 0.3 : 0.14);

    if (isHeavy) {
      const dissolve = ctx.createOscillator();
      dissolve.type = 'sawtooth';
      dissolve.frequency.setValueAtTime(640, now + 0.02);
      dissolve.frequency.exponentialRampToValueAtTime(140, now + 0.38);
      const disFlt = ctx.createBiquadFilter();
      disFlt.type = 'bandpass';
      disFlt.frequency.setValueAtTime(1180, now + 0.02);
      disFlt.frequency.exponentialRampToValueAtTime(240, now + 0.38);
      disFlt.Q.value = 3.4;
      const disGain = ctx.createGain();
      disGain.gain.setValueAtTime(0.001, now + 0.02);
      disGain.gain.linearRampToValueAtTime(0.14, now + 0.06);
      disGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
      dissolve.connect(disFlt).connect(disGain).connect(this._mixBus);
      dissolve.start(now + 0.02);
      dissolve.stop(now + 0.42);
    }
  }

  playFlame() {
    if (!this._canPlay() || !this._noiseBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastFlameAt < 0.09) return;
    this._lastFlameAt = now;

    const blast = ctx.createOscillator();
    blast.type = 'sawtooth';
    blast.frequency.setValueAtTime(155, now);
    blast.frequency.exponentialRampToValueAtTime(42, now + 0.28);
    const shaper = ctx.createWaveShaper();
    shaper.curve = this._satCurve;
    const blastFlt = ctx.createBiquadFilter();
    blastFlt.type = 'lowpass';
    blastFlt.frequency.setValueAtTime(860, now);
    blastFlt.frequency.exponentialRampToValueAtTime(190, now + 0.34);
    const blastGain = ctx.createGain();
    blastGain.gain.setValueAtTime(0.001, now);
    blastGain.gain.linearRampToValueAtTime(0.28, now + 0.025);
    blastGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    blast.connect(shaper).connect(blastFlt).connect(blastGain).connect(this._mixBus);
    blast.start(now);
    blast.stop(now + 0.38);

    const roar = ctx.createBufferSource();
    roar.buffer = this._noiseBuffer;
    const roarFlt = ctx.createBiquadFilter();
    roarFlt.type = 'bandpass';
    roarFlt.frequency.setValueAtTime(1120, now);
    roarFlt.frequency.exponentialRampToValueAtTime(240, now + 0.46);
    roarFlt.Q.value = 1.1;
    const roarGain = ctx.createGain();
    roarGain.gain.setValueAtTime(0.001, now);
    roarGain.gain.linearRampToValueAtTime(0.36, now + 0.035);
    roarGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    roar.connect(roarFlt).connect(roarGain).connect(this._mixBus);
    roar.start(now, Math.random() * 1.4, 0.5);

    const emberNotes = [392.0, 587.33];
    for (let i = 0; i < emberNotes.length; i += 1) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(emberNotes[i], now + i * 0.03);
      osc.frequency.exponentialRampToValueAtTime(emberNotes[i] * 1.12, now + 0.28);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.075, now + i * 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
      osc.connect(g).connect(this._mixBus);
      osc.start(now + i * 0.03);
      osc.stop(now + 0.34);
    }
  }

  playDash() {
    if (!this._canPlay() || !this._noiseBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastDashAt < 0.08) return;
    this._lastDashAt = now;

    const air = ctx.createBufferSource();
    air.buffer = this._noiseBuffer;
    const airFlt = ctx.createBiquadFilter();
    airFlt.type = 'bandpass';
    airFlt.frequency.setValueAtTime(520, now);
    airFlt.frequency.exponentialRampToValueAtTime(2400, now + 0.09);
    airFlt.frequency.exponentialRampToValueAtTime(640, now + 0.26);
    airFlt.Q.value = 2.0;
    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.001, now);
    airGain.gain.linearRampToValueAtTime(0.24, now + 0.035);
    airGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    air.connect(airFlt).connect(airGain).connect(this._mixBus);
    air.start(now, Math.random() * 1.6, 0.3);

    const chimes = [1046.5, 1318.5, 1567.98];
    for (let i = 0; i < chimes.length; i += 1) {
      const t = now + i * 0.028;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(chimes[i], t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.085, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(g).connect(this._mixBus);
      osc.start(t);
      osc.stop(t + 0.24);
    }
  }

  playParry() {
    if (!this._canPlay()) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastParryAt < 0.08) return;
    this._lastParryAt = now;

    const partials = [
      { freq: 1480, gain: 0.17, decay: 0.52, type: 'triangle' },
      { freq: 2295, gain: 0.13, decay: 0.44, type: 'sine' },
      { freq: 3420, gain: 0.085, decay: 0.34, type: 'sine' },
      { freq: 880, gain: 0.12, decay: 0.58, type: 'sine' },
    ];

    for (let i = 0; i < partials.length; i += 1) {
      const p = partials[i];
      const osc = ctx.createOscillator();
      osc.type = p.type;
      osc.frequency.setValueAtTime(p.freq * 1.03, now);
      osc.frequency.exponentialRampToValueAtTime(p.freq, now + 0.05);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(p.gain, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);
      osc.connect(g).connect(this._mixBus);
      osc.start(now);
      osc.stop(now + p.decay + 0.03);
    }

    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(210, now);
    thump.frequency.exponentialRampToValueAtTime(62, now + 0.11);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.24, now);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    thump.connect(tg).connect(this._mixBus);
    thump.start(now);
    thump.stop(now + 0.14);
  }

  playJump() {
    if (!this._canPlay() || !this._noiseBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;

    const hop = ctx.createOscillator();
    hop.type = 'sine';
    hop.frequency.setValueAtTime(260, now);
    hop.frequency.exponentialRampToValueAtTime(590, now + 0.12);
    const hg = ctx.createGain();
    hg.gain.setValueAtTime(0.001, now);
    hg.gain.linearRampToValueAtTime(0.11, now + 0.015);
    hg.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    hop.connect(hg).connect(this._mixBus);
    hop.start(now);
    hop.stop(now + 0.16);

    const rustle = ctx.createBufferSource();
    rustle.buffer = this._noiseBuffer;
    const rf = ctx.createBiquadFilter();
    rf.type = 'highpass';
    rf.frequency.value = 1100;
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.09, now);
    rg.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    rustle.connect(rf).connect(rg).connect(this._mixBus);
    rustle.start(now, Math.random() * 1.8, 0.13);
  }

  playFinisher() {
    if (!this._canPlay() || !this._noiseBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;

    const rise = ctx.createOscillator();
    rise.type = 'sine';
    rise.frequency.setValueAtTime(420, now);
    rise.frequency.exponentialRampToValueAtTime(1760, now + 0.24);
    const riseGain = ctx.createGain();
    riseGain.gain.setValueAtTime(0.001, now);
    riseGain.gain.linearRampToValueAtTime(0.16, now + 0.06);
    riseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    rise.connect(riseGain).connect(this._mixBus);
    rise.start(now);
    rise.stop(now + 0.3);

    const impactAt = now + 0.22;

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(118, impactAt);
    sub.frequency.exponentialRampToValueAtTime(24, impactAt + 0.65);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.001, impactAt);
    subGain.gain.linearRampToValueAtTime(0.48, impactAt + 0.015);
    subGain.gain.exponentialRampToValueAtTime(0.0001, impactAt + 0.72);
    sub.connect(subGain).connect(this._mixBus);
    sub.start(impactAt);
    sub.stop(impactAt + 0.76);

    const thunder = ctx.createBufferSource();
    thunder.buffer = this._noiseBuffer;
    const shaper = ctx.createWaveShaper();
    shaper.curve = this._satCurve;
    const thunderFlt = ctx.createBiquadFilter();
    thunderFlt.type = 'lowpass';
    thunderFlt.frequency.setValueAtTime(2800, impactAt);
    thunderFlt.frequency.exponentialRampToValueAtTime(160, impactAt + 0.85);
    const thunderGain = ctx.createGain();
    thunderGain.gain.setValueAtTime(0.001, impactAt);
    thunderGain.gain.linearRampToValueAtTime(0.42, impactAt + 0.018);
    thunderGain.gain.exponentialRampToValueAtTime(0.0001, impactAt + 0.9);
    thunder.connect(shaper).connect(thunderFlt).connect(thunderGain).connect(this._mixBus);
    thunder.start(impactAt, 0, 0.95);

    const chord = [587.33, 880.0, 1174.66, 1760.0];
    for (let i = 0; i < chord.length; i += 1) {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(chord[i], impactAt);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, impactAt);
      g.gain.linearRampToValueAtTime(0.11 / (1 + i * 0.35), impactAt + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, impactAt + 0.88);
      osc.connect(g).connect(this._mixBus);
      osc.start(impactAt);
      osc.stop(impactAt + 0.92);
    }
  }

  playBossSlam() {
    if (!this._canPlay() || !this._noiseBuffer) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastBossSlamAt < 0.12) return;
    this._lastBossSlamAt = now;

    const slam = ctx.createOscillator();
    slam.type = 'sine';
    slam.frequency.setValueAtTime(86, now);
    slam.frequency.exponentialRampToValueAtTime(22, now + 0.56);
    const slamGain = ctx.createGain();
    slamGain.gain.setValueAtTime(0.46, now);
    slamGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
    slam.connect(slamGain).connect(this._mixBus);
    slam.start(now);
    slam.stop(now + 0.66);

    const roarA = ctx.createOscillator();
    roarA.type = 'sawtooth';
    roarA.frequency.setValueAtTime(62, now);
    roarA.frequency.exponentialRampToValueAtTime(38, now + 0.68);
    const roarB = ctx.createOscillator();
    roarB.type = 'sawtooth';
    roarB.frequency.setValueAtTime(66.5, now);
    roarB.frequency.exponentialRampToValueAtTime(41, now + 0.68);

    const growlLfo = ctx.createOscillator();
    growlLfo.type = 'sine';
    growlLfo.frequency.value = 18;
    const growlDepth = ctx.createGain();
    growlDepth.gain.value = 14;
    growlLfo.connect(growlDepth).connect(roarA.frequency);

    const roarFlt = ctx.createBiquadFilter();
    roarFlt.type = 'bandpass';
    roarFlt.frequency.setValueAtTime(360, now);
    roarFlt.frequency.exponentialRampToValueAtTime(115, now + 0.68);
    roarFlt.Q.value = 2.4;

    const roarGain = ctx.createGain();
    roarGain.gain.setValueAtTime(0.001, now);
    roarGain.gain.linearRampToValueAtTime(0.28, now + 0.05);
    roarGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);

    roarA.connect(roarFlt);
    roarB.connect(roarFlt);
    roarFlt.connect(roarGain).connect(this._mixBus);

    roarA.start(now);
    roarB.start(now);
    growlLfo.start(now);
    roarA.stop(now + 0.75);
    roarB.stop(now + 0.75);
    growlLfo.stop(now + 0.75);

    const shock = ctx.createBufferSource();
    shock.buffer = this._noiseBuffer;
    const shockFlt = ctx.createBiquadFilter();
    shockFlt.type = 'lowpass';
    shockFlt.frequency.setValueAtTime(620, now);
    shockFlt.frequency.exponentialRampToValueAtTime(95, now + 0.62);
    const shockGain = ctx.createGain();
    shockGain.gain.setValueAtTime(0.36, now);
    shockGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.66);
    shock.connect(shockFlt).connect(shockGain).connect(this._mixBus);
    shock.start(now, Math.random() * 1.2, 0.7);
  }

  playPortal() {
    if (!this._canPlay()) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;

    const hum = ctx.createOscillator();
    hum.type = 'triangle';
    hum.frequency.setValueAtTime(73.42, now);
    hum.frequency.exponentialRampToValueAtTime(146.83, now + 0.95);
    const humGain = ctx.createGain();
    humGain.gain.setValueAtTime(0.001, now);
    humGain.gain.linearRampToValueAtTime(0.22, now + 0.45);
    humGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
    hum.connect(humGain).connect(this._mixBus);
    hum.start(now);
    hum.stop(now + 1.3);

    const notes = [293.66, 440.0, 587.33, 880.0, 1174.66];
    for (let i = 0; i < notes.length; i += 1) {
      const t = now + i * 0.09;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[i], t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.095, t + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
      osc.connect(g).connect(this._mixBus);
      osc.start(t);
      osc.stop(t + 0.9);
    }
  }

  playHurt() {
    if (!this._canPlay()) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now - this._lastHurtAt < 0.12) return;
    this._lastHurtAt = now;

    const thud = ctx.createOscillator();
    thud.type = 'sawtooth';
    thud.frequency.setValueAtTime(142, now);
    thud.frequency.exponentialRampToValueAtTime(44, now + 0.18);
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    thud.connect(flt).connect(g).connect(this._mixBus);
    thud.start(now);
    thud.stop(now + 0.22);
  }

  playVictory() {
    if (!this._canPlay()) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    const fanfare = [293.66, 369.99, 440.0, 587.33, 739.99, 880.0];
    for (let i = 0; i < fanfare.length; i += 1) {
      const t = now + i * 0.085;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(fanfare[i], t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (i === fanfare.length - 1 ? 0.85 : 0.34));
      osc.connect(g).connect(this._mixBus);
      osc.start(t);
      osc.stop(t + 0.9);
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
      stopNode(this._sanctuaryWaterSrc);
      stopNode(this._sanctuaryPadA);
      stopNode(this._sanctuaryPadB);
      stopNode(this._sanctuaryLfo);
      stopNode(this._abyssDroneA);
      stopNode(this._abyssDroneB);
      stopNode(this._abyssRumbleSrc);
      stopNode(this._abyssLfo);
      this._ctx.close().catch(() => {});
      this._ctx = null;
    }
    this._mixBus = null;
    this._compressor = null;
    this._masterGain = null;
    this._noiseBuffer = null;
    this._satCurve = null;
    this._sanctuaryWaterSrc = null;
    this._sanctuaryPadA = null;
    this._sanctuaryPadB = null;
    this._sanctuaryLfo = null;
    this._sanctuaryGain = null;
    this._abyssDroneA = null;
    this._abyssDroneB = null;
    this._abyssRumbleSrc = null;
    this._abyssLfo = null;
    this._abyssGain = null;
  }
}

export function createKiroAudio(initialMuted = false) {
  return new KiroAudio(initialMuted);
}

export default KiroAudio;
