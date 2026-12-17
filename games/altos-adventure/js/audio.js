// Alto's Adventure: Alpine Rush — Procedural Alpine Web Audio Synthesizer

export class AlpineAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.windGain = null;
    this.windFilter = null;
    this.glideGain = null;
    this.glideFilter = null;
    this.initialized = false;
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.42;
      this.master.connect(this.ctx.destination);

      // Build looped pink-ish noise buffer for serene alpine wind & snow carve
      const sr = this.ctx.sampleRate;
      const len = sr * 2;
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.08) * 0.65;
      }

      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = buf;
      windSrc.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 420;
      this.windFilter.Q.value = 1.6;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.0;
      windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.master);
      windSrc.start();

      const glideSrc = this.ctx.createBufferSource();
      glideSrc.buffer = buf;
      glideSrc.loop = true;
      this.glideFilter = this.ctx.createBiquadFilter();
      this.glideFilter.type = 'highpass';
      this.glideFilter.frequency.value = 1400;
      this.glideGain = this.ctx.createGain();
      this.glideGain.gain.value = 0.0;
      glideSrc.connect(this.glideFilter);
      this.glideFilter.connect(this.glideGain);
      this.glideGain.connect(this.master);
      glideSrc.start();

      this.initialized = true;
    } catch {
      // Audio unavailable
    }
  }

  setMuted(m) {
    this.muted = Boolean(m);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  updateAmbience({ playing, speedNorm, onGround, grinding, stormIntensity }) {
    if (!this.initialized || !this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    if (!playing) {
      this.windGain.gain.setTargetAtTime(0.03, t, 0.2);
      this.glideGain.gain.setTargetAtTime(0.0, t, 0.1);
      return;
    }
    const windVol = 0.06 + speedNorm * 0.09 + stormIntensity * 0.12;
    const windFreq = 320 + speedNorm * 380 + stormIntensity * 260;
    this.windGain.gain.setTargetAtTime(windVol, t, 0.12);
    this.windFilter.frequency.setTargetAtTime(windFreq, t, 0.12);

    const glideVol = onGround ? (0.04 + speedNorm * 0.11) : (grinding ? 0.14 : 0.0);
    const glideFreq = grinding ? 2400 : 1200 + speedNorm * 900;
    this.glideGain.gain.setTargetAtTime(glideVol, t, 0.06);
    this.glideFilter.frequency.setTargetAtTime(glideFreq, t, 0.06);
  }

  _tone(freq, freqEnd, dur, type = 'sine', gain = 0.16, delay = 0) {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playJump(fromGrind = false) {
    this._tone(fromGrind ? 320 : 210, fromGrind ? 620 : 440, 0.16, 'triangle', 0.16);
    this._tone(fromGrind ? 520 : 350, fromGrind ? 780 : 540, 0.12, 'sine', 0.09, 0.02);
  }

  playFlipComplete(count = 1) {
    const base = 523.25 * Math.pow(1.122, Math.min(count - 1, 5));
    this._tone(base, base * 1.25, 0.22, 'sine', 0.18);
    this._tone(base * 1.5, base * 1.5, 0.26, 'triangle', 0.12, 0.04);
  }

  playBoostLand(comboSize = 1) {
    const notes = [392.0, 493.88, 587.33, 783.99];
    const n = Math.min(notes.length, 2 + comboSize);
    for (let i = 0; i < n; i++) {
      this._tone(notes[i], notes[i] * 1.02, 0.45, 'sine', 0.14, i * 0.045);
    }
  }

  playCoin(streak = 0) {
    const pitch = 784 * Math.pow(1.06, Math.min(streak, 8));
    this._tone(pitch, pitch * 1.18, 0.14, 'sine', 0.13);
    this._tone(pitch * 1.5, pitch * 1.5, 0.16, 'triangle', 0.07, 0.03);
  }

  playGrindTick(isBunting = true) {
    const f = isBunting ? 880 + Math.random() * 260 : 420 + Math.random() * 140;
    this._tone(f, f * 0.85, 0.06, isBunting ? 'sine' : 'triangle', 0.065);
  }

  playLlama() {
    this._tone(440, 587.33, 0.18, 'triangle', 0.17, 0);
    this._tone(587.33, 880, 0.28, 'sine', 0.18, 0.08);
    this._tone(1174.66, 1174.66, 0.32, 'sine', 0.11, 0.16);
  }

  playRockSmash() {
    this._tone(150, 46, 0.22, 'sawtooth', 0.2);
    this._tone(240, 95, 0.16, 'triangle', 0.15, 0.02);
  }

  playWipeout() {
    this._tone(190, 52, 0.38, 'sawtooth', 0.2);
    this._tone(130, 38, 0.46, 'triangle', 0.22, 0.04);
  }

  playStart() {
    this._tone(329.63, 329.63, 0.24, 'sine', 0.14, 0);
    this._tone(493.88, 493.88, 0.28, 'sine', 0.14, 0.07);
    this._tone(659.25, 659.25, 0.36, 'triangle', 0.15, 0.14);
  }
}
