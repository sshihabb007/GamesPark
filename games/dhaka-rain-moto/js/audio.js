export class DhakaMotoAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engineGain = null;
    this.engineFilter = null;
    this.oscMain = null;
    this.oscSub = null;
    this.oscHarm = null;
    this.rainGain = null;
    this.rainFilter = null;
    this.rainSource = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.paused = false;
    this.unlocked = false;
    this.lastHornAt = 0;
    this.lastSplashAt = 0;
    this.lastLowFuelAt = 0;
  }

  ensureContext() {
    if (this.ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.72;
      master.connect(ctx.destination);
      this.master = master;

      const bufLen = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufLen; i += 1) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.22) * 0.7));
      }
      this.noiseBuffer = noiseBuf;

      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 190;
      engineFilter.Q.value = 2.6;

      const engineGain = ctx.createGain();
      engineGain.gain.value = 0.0001;
      engineFilter.connect(engineGain);
      engineGain.connect(master);

      const oscMain = ctx.createOscillator();
      oscMain.type = 'sawtooth';
      oscMain.frequency.value = 54;
      const mainGain = ctx.createGain();
      mainGain.gain.value = 0.42;
      oscMain.connect(mainGain);
      mainGain.connect(engineFilter);

      const oscSub = ctx.createOscillator();
      oscSub.type = 'triangle';
      oscSub.frequency.value = 27;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.52;
      oscSub.connect(subGain);
      subGain.connect(engineFilter);

      const oscHarm = ctx.createOscillator();
      oscHarm.type = 'square';
      oscHarm.frequency.value = 108;
      const harmGain = ctx.createGain();
      harmGain.gain.value = 0.14;
      oscHarm.connect(harmGain);
      harmGain.connect(engineFilter);

      oscMain.start();
      oscSub.start();
      oscHarm.start();

      this.engineFilter = engineFilter;
      this.engineGain = engineGain;
      this.oscMain = oscMain;
      this.oscSub = oscSub;
      this.oscHarm = oscHarm;

      const rainSource = ctx.createBufferSource();
      rainSource.buffer = noiseBuf;
      rainSource.loop = true;

      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1450;
      rainFilter.Q.value = 0.55;

      const rainGain = ctx.createGain();
      rainGain.gain.value = 0.0001;

      rainSource.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      rainSource.start();

      this.rainSource = rainSource;
      this.rainFilter = rainFilter;
      this.rainGain = rainGain;

      this.unlocked = true;
      return true;
    } catch {
      return false;
    }
  }

  unlock() {
    if (!this.ensureContext()) return;
    if (this.ctx && this.ctx.state === 'suspended' && !this.paused) {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
    if (!this.ctx) return;
    if (this.paused) {
      if (this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else if (!this.muted && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  updateEngine({ speedKmh = 0, boosting = false, braking = false, rainIntensity = 1, active = false } = {}) {
    if (!this.ctx || !this.engineGain || !this.rainGain) return;
    const now = this.ctx.currentTime;

    const targetRain = active && !this.muted ? Math.max(0.015, 0.11 * rainIntensity) : 0.03 * rainIntensity;
    this.rainGain.gain.setTargetAtTime(this.muted ? 0.0001 : targetRain, now, 0.14);
    if (this.rainFilter) {
      this.rainFilter.frequency.setTargetAtTime(1150 + speedKmh * 7.5, now, 0.12);
    }

    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0.0001, now, 0.08);
      return;
    }

    const clamped = Math.max(0, Math.min(130, speedKmh));
    let gearRatio = clamped / 34;
    if (clamped > 82) gearRatio = 0.62 + (clamped - 82) / 56;
    else if (clamped > 52) gearRatio = 0.56 + (clamped - 52) / 48;
    else if (clamped > 26) gearRatio = 0.48 + (clamped - 26) / 44;

    const baseHz = 44 + gearRatio * 68 + (boosting ? 16 : 0) - (braking ? 8 : 0);
    const cutoff = 180 + clamped * 5.8 + (boosting ? 260 : 0);
    const vol = 0.12 + (clamped / 130) * 0.09 + (boosting ? 0.06 : 0);

    this.oscMain.frequency.setTargetAtTime(baseHz, now, 0.05);
    this.oscSub.frequency.setTargetAtTime(baseHz * 0.5, now, 0.05);
    this.oscHarm.frequency.setTargetAtTime(baseHz * 2.02, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.06);
    this.engineGain.gain.setTargetAtTime(vol, now, 0.06);
  }

  playCngHorn() {
    if (this.muted || this.paused || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastHornAt < 0.45) return;
    this.lastHornAt = now;

    for (let p = 0; p < 2; p += 1) {
      const start = now + p * 0.16;
      const oscA = this.ctx.createOscillator();
      const oscB = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      oscA.type = 'sawtooth';
      oscB.type = 'square';
      oscA.frequency.setValueAtTime(640, start);
      oscB.frequency.setValueAtTime(815, start);
      filter.type = 'bandpass';
      filter.frequency.value = 920;
      filter.Q.value = 2.2;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);
      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      oscA.start(start);
      oscB.start(start);
      oscA.stop(start + 0.12);
      oscB.stop(start + 0.12);
    }
  }

  playBusHorn() {
    if (this.muted || this.paused || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastHornAt < 0.65) return;
    this.lastHornAt = now;

    const freqs = [208, 262];
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 680;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.18, now + 0.04);
    gain.gain.setValueAtTime(0.16, now + 0.28);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
    filter.connect(gain);
    gain.connect(this.master);

    for (let i = 0; i < freqs.length; i += 1) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freqs[i], now);
      osc.frequency.linearRampToValueAtTime(freqs[i] * 0.96, now + 0.44);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + 0.46);
    }
  }

  playRickshawBell() {
    if (this.muted || this.paused || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastHornAt < 0.35) return;
    this.lastHornAt = now;

    for (let hit = 0; hit < 2; hit += 1) {
      const start = now + hit * 0.095;
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(2480, start);
      osc2.frequency.setValueAtTime(3160, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.11, start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.14);
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(this.master);
      osc1.start(start);
      osc2.start(start);
      osc1.stop(start + 0.15);
      osc2.stop(start + 0.15);
    }
  }

  playFuelPickup() {
    if (this.muted || this.paused || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 880];
    for (let i = 0; i < notes.length; i += 1) {
      const start = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[i], start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(start);
      osc.stop(start + 0.2);
    }
  }

  playNearMiss(combo = 1) {
    if (this.muted || this.paused || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    const pitch = 440 * Math.pow(1.08, Math.min(10, combo));

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch * 0.85, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.25, now + 0.11);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.17);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400, now);
      bp.frequency.exponentialRampToValueAtTime(340, now + 0.16);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.exponentialRampToValueAtTime(0.12, now + 0.025);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.master);
      src.start(now);
      src.stop(now + 0.19);
    }
  }

  playPuddleSplash() {
    if (this.muted || this.paused || !this.ensureContext() || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastSplashAt < 0.25) return;
    this.lastSplashAt = now;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1850, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + 0.24);
    bp.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + 0.28);
  }

  playPotholeJolt() {
    if (this.muted || this.paused || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playCrash() {
    if (this.muted || this.paused || !this.ensureContext()) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.28);
    og.gain.setValueAtTime(0.32, now);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    osc.connect(og);
    og.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.32);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2200, now);
      lp.frequency.exponentialRampToValueAtTime(260, now + 0.32);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.28, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      src.connect(lp);
      lp.connect(ng);
      ng.connect(this.master);
      src.start(now);
      src.stop(now + 0.35);
    }
  }

  playLowFuelBeep() {
    if (this.muted || this.paused || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastLowFuelAt < 1.35) return;
    this.lastLowFuelAt = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playStageClear() {
    if (this.muted || this.paused || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    const notes = [392, 523.25, 659.25, 783.99];
    for (let i = 0; i < notes.length; i += 1) {
      const start = now + i * 0.08;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[i], start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(start);
      osc.stop(start + 0.45);
    }
  }
}
