export class OffroadAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engineGain = null;
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineSub = null;
    this.engineFilter = null;
    this.turboOsc = null;
    this.turboGain = null;
    this.rainGain = null;
    this.rainFilter = null;
    this.noiseBuffer = null;

    this.muted = false;
    this.paused = false;
    this.started = false;
    this.rainLevel = 1;
    this.lastSplashTime = 0;
    this.lastThumpTime = 0;
  }

  init() {
    if (this.started || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.72;
      master.connect(ctx.destination);
      this.master = master;

      this.noiseBuffer = this._createNoiseBuffer(ctx, 2.5);

      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 180;
      engineFilter.Q.value = 2.4;

      const engineGain = ctx.createGain();
      engineGain.gain.value = 0.0001;
      engineFilter.connect(engineGain);
      engineGain.connect(master);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 46;

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 92;

      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.value = 31;

      const osc1Gain = ctx.createGain();
      osc1Gain.gain.value = 0.34;
      const osc2Gain = ctx.createGain();
      osc2Gain.gain.value = 0.22;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.42;

      osc1.connect(osc1Gain);
      osc2.connect(osc2Gain);
      sub.connect(subGain);
      osc1Gain.connect(engineFilter);
      osc2Gain.connect(engineFilter);
      subGain.connect(engineFilter);

      osc1.start();
      osc2.start();
      sub.start();

      this.engineOsc1 = osc1;
      this.engineOsc2 = osc2;
      this.engineSub = sub;
      this.engineFilter = engineFilter;
      this.engineGain = engineGain;

      const turboOsc = ctx.createOscillator();
      turboOsc.type = 'sine';
      turboOsc.frequency.value = 420;
      const turboGain = ctx.createGain();
      turboGain.gain.value = 0.0001;
      turboOsc.connect(turboGain);
      turboGain.connect(master);
      turboOsc.start();
      this.turboOsc = turboOsc;
      this.turboGain = turboGain;

      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = this.noiseBuffer;
      rainSrc.loop = true;

      const rainBP = ctx.createBiquadFilter();
      rainBP.type = 'bandpass';
      rainBP.frequency.value = 1450;
      rainBP.Q.value = 0.55;

      const rainLP = ctx.createBiquadFilter();
      rainLP.type = 'lowpass';
      rainLP.frequency.value = 3800;

      const rainGain = ctx.createGain();
      rainGain.gain.value = 0.095;

      rainSrc.connect(rainBP);
      rainBP.connect(rainLP);
      rainLP.connect(rainGain);
      rainGain.connect(master);
      rainSrc.start();

      this.rainFilter = rainBP;
      this.rainGain = rainGain;
      this.started = true;
    } catch {
      this.started = false;
    }
  }

  _createNoiseBuffer(ctx, durationSec) {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.4));
    }
    return buffer;
  }

  unlock() {
    if (!this.started) this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  isMuted() {
    return this.muted;
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
    if (!this.ctx) return;
    if (this.paused) {
      if (this.engineGain) {
        this.engineGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.06);
      }
      if (this.turboGain) {
        this.turboGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
      }
      if (this.rainGain) {
        this.rainGain.gain.setTargetAtTime(0.02 * this.rainLevel, this.ctx.currentTime, 0.08);
      }
    }
  }

  setRainIntensity(level) {
    this.rainLevel = Math.max(0, Math.min(1.4, Number(level) || 0));
    if (this.rainGain && this.ctx && !this.paused) {
      this.rainGain.gain.setTargetAtTime(0.095 * this.rainLevel, this.ctx.currentTime, 0.12);
    }
  }

  updateEngine({ speedRatio = 0, throttle = 0, diffLock = false, inMud = false, active = true }) {
    if (!this.started || !this.ctx || this.paused) return;
    const now = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0.045, now, 0.08);
      this.engineOsc1.frequency.setTargetAtTime(38, now, 0.08);
      this.engineOsc2.frequency.setTargetAtTime(76, now, 0.08);
      this.engineSub.frequency.setTargetAtTime(26, now, 0.08);
      this.engineFilter.frequency.setTargetAtTime(140, now, 0.08);
      this.turboGain.gain.setTargetAtTime(0.0001, now, 0.08);
      this.rainGain.gain.setTargetAtTime(0.075 * this.rainLevel, now, 0.12);
      return;
    }

    const load = Math.max(0, Math.min(1.3, speedRatio * 0.85 + throttle * 0.35 + (diffLock ? 0.25 : 0)));
    const mudDrag = inMud && !diffLock ? -8 : 0;
    const baseFreq = 42 + load * 56 + mudDrag;
    this.engineOsc1.frequency.setTargetAtTime(Math.max(30, baseFreq), now, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(Math.max(60, baseFreq * 1.98), now, 0.06);
    this.engineSub.frequency.setTargetAtTime(Math.max(22, baseFreq * 0.65), now, 0.06);
    this.engineFilter.frequency.setTargetAtTime(160 + load * 340 + (diffLock ? 150 : 0), now, 0.07);
    this.engineGain.gain.setTargetAtTime(0.11 + load * 0.11, now, 0.06);

    const turboTargetGain = diffLock ? 0.032 : 0.0001;
    this.turboOsc.frequency.setTargetAtTime(480 + load * 420, now, 0.08);
    this.turboGain.gain.setTargetAtTime(turboTargetGain, now, 0.08);

    this.rainGain.gain.setTargetAtTime((0.095 + speedRatio * 0.035) * this.rainLevel, now, 0.12);
    this.rainFilter.frequency.setTargetAtTime(1350 + speedRatio * 550, now, 0.12);
  }

  playMudSplash(intensity = 0.8) {
    if (!this.started || !this.ctx || this.muted || this.paused) return;
    const now = this.ctx.currentTime;
    if (now - this.lastSplashTime < 0.22) return;
    this.lastSplashTime = now;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520 + intensity * 380, now);
    bp.frequency.exponentialRampToValueAtTime(1850 + intensity * 600, now + 0.09);
    bp.frequency.exponentialRampToValueAtTime(340, now + 0.34);
    bp.Q.value = 1.25;

    const gain = this.ctx.createGain();
    const peak = Math.min(0.42, 0.16 + intensity * 0.22);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.master);

    src.start(now, Math.random() * 1.1, 0.4);
    src.stop(now + 0.42);
  }

  playSuspensionThump(strength = 0.7) {
    if (!this.started || !this.ctx || this.muted || this.paused) return;
    const now = this.ctx.currentTime;
    if (now - this.lastThumpTime < 0.14) return;
    this.lastThumpTime = now;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    const startHz = 92 + strength * 35;
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.16);

    const gain = this.ctx.createGain();
    const peak = Math.min(0.38, 0.14 + strength * 0.2);
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  playImpact(heavy = true) {
    if (!this.started || !this.ctx || this.muted || this.paused) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(heavy ? 128 : 165, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + (heavy ? 0.28 : 0.15));

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(heavy ? 520 : 380, now);
    lp.frequency.exponentialRampToValueAtTime(90, now + 0.25);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.42 : 0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.3 : 0.17));

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.32);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const nbp = this.ctx.createBiquadFilter();
    nbp.type = 'bandpass';
    nbp.frequency.value = heavy ? 420 : 780;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(heavy ? 0.28 : 0.12, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    noise.connect(nbp);
    nbp.connect(ng);
    ng.connect(this.master);
    noise.start(now, Math.random() * 1.2, 0.24);
    noise.stop(now + 0.25);
  }

  playDiffLock(engage = true) {
    if (!this.started || !this.ctx || this.muted || this.paused) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(engage ? 180 : 320, now);
    osc.frequency.exponentialRampToValueAtTime(engage ? 420 : 140, now + 0.08);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 950;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playThunder() {
    if (!this.started || !this.ctx || this.muted || this.paused || this.rainLevel < 0.2) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(220, now);
    lp.frequency.exponentialRampToValueAtTime(62, now + 2.2);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28 * this.rainLevel, now + 0.18);
    gain.gain.linearRampToValueAtTime(0.16 * this.rainLevel, now + 0.65);
    gain.gain.linearRampToValueAtTime(0.22 * this.rainLevel, now + 1.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.5);

    src.connect(lp);
    lp.connect(gain);
    gain.connect(this.master);
    src.start(now, Math.random(), 2.6);
    src.stop(now + 2.65);
  }

  playCheckpoint(isVictory = false) {
    if (!this.started || !this.ctx || this.muted || this.paused) return;
    const now = this.ctx.currentTime;
    const notes = isVictory ? [330, 440, 554.37, 659.25, 880] : [330, 440, 554.37, 659.25];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.08;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.16, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }
}
