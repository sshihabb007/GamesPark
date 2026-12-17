// Shank Fury 2 — Procedural Web Audio SFX & Gritty Surf-Noir Guitar Bass Engine

export class ShankAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuf = null;
    this.muted = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bossMode = false;
  }

  _ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.34;
        this.master.connect(this.ctx.destination);
        this.noiseBuf = this._makeNoiseBuffer(this.ctx);
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _makeNoiseBuffer(ctx) {
    const len = Math.floor(ctx.sampleRate * 1.0);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let seed = 918273;
    for (let i = 0; i < len; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      data[i] = (seed / 0xffffffff) * 2 - 1;
    }
    return buf;
  }

  unlock() {
    this._ensureCtx();
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.34, this.ctx.currentTime, 0.02);
    }
    if (this.muted) this.stopBgm();
  }

  _tone({ type = 'sawtooth', f0 = 220, f1 = 110, dur = 0.12, gain = 0.2, filter = 1600, q = 2, delay = 0 }) {
    const ctx = this._ensureCtx();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(24, f0), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, f1), t + dur);

    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(filter, t);
    flt.Q.value = q;

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(flt);
    flt.connect(g);
    g.connect(this.master);

    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise({ dur = 0.14, gain = 0.22, filterType = 'bandpass', f0 = 1800, f1 = 600, q = 1.4, delay = 0 }) {
    const ctx = this._ensureCtx();
    if (!ctx || !this.master || !this.noiseBuf) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;

    const flt = ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(Math.max(60, f0), t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(60, f1), t + dur);
    flt.Q.value = q;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(flt);
    flt.connect(g);
    g.connect(this.master);

    src.start(t);
    src.stop(t + dur + 0.02);
  }

  // Dual Knives rapid metallic shing
  knifeSlash(comboStep = 0) {
    const pitch = 1 + (comboStep % 4) * 0.09;
    this._noise({ dur: 0.09, gain: 0.26, filterType: 'bandpass', f0: 4200 * pitch, f1: 1500, q: 3.0 });
    this._tone({ type: 'triangle', f0: 2100 * pitch, f1: 720, dur: 0.075, gain: 0.14, filter: 5500, q: 4 });
  }

  // Heavy Machete & Launcher cleave
  macheteCleave(isLauncher = false) {
    const boost = isLauncher ? 1.18 : 1.0;
    this._noise({ dur: 0.21, gain: 0.34, filterType: 'bandpass', f0: 2400 * boost, f1: 420, q: 1.8 });
    this._tone({ type: 'sawtooth', f0: 280 * boost, f1: 68, dur: 0.19, gain: 0.24, filter: 1400, q: 3 });
    this._tone({ type: 'triangle', f0: 1480 * boost, f1: 480, dur: 0.14, gain: 0.13, filter: 4200, q: 5 });
  }

  // Chain-whip metallic lash & snap
  whipCrack() {
    this._noise({ dur: 0.11, gain: 0.22, filterType: 'bandpass', f0: 3100, f1: 1200, q: 4.5 });
    this._tone({ type: 'square', f0: 1200, f1: 460, dur: 0.06, gain: 0.1, filter: 3200 });
    this._noise({ dur: 0.07, gain: 0.36, filterType: 'highpass', f0: 3600, f1: 1800, q: 1.5, delay: 0.055 });
    this._tone({ type: 'sawtooth', f0: 760, f1: 150, dur: 0.08, gain: 0.18, filter: 2200, delay: 0.055 });
  }

  // Red ! Counter warning chime
  counterAlert() {
    this._tone({ type: 'square', f0: 1180, f1: 1320, dur: 0.06, gain: 0.14, filter: 3400 });
    this._tone({ type: 'square', f0: 1540, f1: 1680, dur: 0.075, gain: 0.16, filter: 3800, delay: 0.065 });
  }

  // Stylish slow-mo Counter Takedown boom!
  counterBoom() {
    this._tone({ type: 'sine', f0: 165, f1: 36, dur: 0.38, gain: 0.42, filter: 500 });
    this._tone({ type: 'sawtooth', f0: 880, f1: 220, dur: 0.24, gain: 0.22, filter: 3400, q: 5 });
    this._noise({ dur: 0.26, gain: 0.38, filterType: 'bandpass', f0: 2600, f1: 380, q: 1.6 });
    this._tone({ type: 'triangle', f0: 1960, f1: 1320, dur: 0.18, gain: 0.16, filter: 5200, delay: 0.03 });
  }

  // Frag Grenade toss & blast
  grenadeToss() {
    this._tone({ type: 'triangle', f0: 1600, f1: 920, dur: 0.04, gain: 0.12, filter: 3600 });
    this._noise({ dur: 0.09, gain: 0.14, filterType: 'bandpass', f0: 1200, f1: 500, q: 1.5, delay: 0.03 });
  }

  grenadeBlast() {
    this._tone({ type: 'sine', f0: 125, f1: 28, dur: 0.48, gain: 0.48, filter: 420 });
    this._tone({ type: 'sawtooth', f0: 190, f1: 38, dur: 0.36, gain: 0.28, filter: 680 });
    this._noise({ dur: 0.52, gain: 0.44, filterType: 'lowpass', f0: 1600, f1: 180, q: 1.1 });
  }

  // Enemy impact (scales pitch crisply during JUGGLE chains!)
  enemyHit(heavy = false, juggleCount = 0) {
    const jMul = 1 + Math.min(8, juggleCount) * 0.075;
    if (heavy) {
      this._tone({ type: 'sine', f0: 145 * jMul, f1: 42, dur: 0.16, gain: 0.34, filter: 700 });
      this._noise({ dur: 0.13, gain: 0.3, filterType: 'bandpass', f0: 1900 * jMul, f1: 450, q: 1.8 });
    } else {
      this._tone({ type: 'triangle', f0: 190 * jMul, f1: 58, dur: 0.1, gain: 0.24, filter: 950 });
      this._noise({ dur: 0.08, gain: 0.22, filterType: 'bandpass', f0: 2500 * jMul, f1: 700, q: 2.2 });
    }
  }

  crateBreak() {
    this._noise({ dur: 0.18, gain: 0.28, filterType: 'bandpass', f0: 1400, f1: 320, q: 1.3 });
    this._tone({ type: 'square', f0: 260, f1: 72, dur: 0.12, gain: 0.16, filter: 900 });
  }

  pickup() {
    this._tone({ type: 'triangle', f0: 440, f1: 554, dur: 0.1, gain: 0.18, filter: 2800 });
    this._tone({ type: 'triangle', f0: 659, f1: 880, dur: 0.14, gain: 0.2, filter: 3200, delay: 0.07 });
  }

  playerHurt() {
    this._tone({ type: 'sawtooth', f0: 160, f1: 48, dur: 0.22, gain: 0.32, filter: 780 });
    this._noise({ dur: 0.16, gain: 0.26, filterType: 'lowpass', f0: 1100, f1: 240, q: 1.2 });
  }

  jump() {
    this._tone({ type: 'triangle', f0: 170, f1: 350, dur: 0.09, gain: 0.14, filter: 1400 });
  }

  land() {
    this._tone({ type: 'sine', f0: 95, f1: 38, dur: 0.075, gain: 0.16, filter: 360 });
  }

  bossRoar() {
    this._tone({ type: 'sawtooth', f0: 140, f1: 54, dur: 0.55, gain: 0.3, filter: 620, q: 4 });
    this._noise({ dur: 0.45, gain: 0.26, filterType: 'bandpass', f0: 780, f1: 240, q: 2.5 });
  }

  zoneClear() {
    const notes = [330, 392, 494, 659];
    notes.forEach((n, i) => {
      this._tone({ type: 'sawtooth', f0: n, f1: n * 0.99, dur: 0.18, gain: 0.16, filter: 2200, delay: i * 0.08 });
    });
  }

  victory() {
    const notes = [330, 440, 494, 659, 880];
    notes.forEach((n, i) => {
      this._tone({ type: 'sawtooth', f0: n, f1: n * 1.005, dur: 0.26, gain: 0.18, filter: 2600, delay: i * 0.1 });
    });
  }

  defeat() {
    const notes = [247, 220, 196, 147];
    notes.forEach((n, i) => {
      this._tone({ type: 'sawtooth', f0: n, f1: n * 0.95, dur: 0.24, gain: 0.18, filter: 1200, delay: i * 0.12 });
    });
  }

  // Gritty Spaghetti-Western Surf-Noir Guitar & Bass Groove (E Phrygian Dominant!)
  startBgm(bossMode = false) {
    this.bossMode = bossMode;
    if (this.muted) return;
    if (this.bgmTimer) return;
    this._ensureCtx();

    // Bass riff (Hz): E2=82.4, F2=87.3, G#2=103.8, A2=110, B2=123.5, C3=130.8
    const normalBass = [82.4, 0, 82.4, 87.3, 103.8, 0, 87.3, 82.4, 82.4, 0, 110.0, 103.8, 87.3, 0, 123.5, 87.3];
    const bossBass = [82.4, 82.4, 87.3, 82.4, 103.8, 87.3, 123.5, 103.8, 82.4, 82.4, 130.8, 123.5, 103.8, 87.3, 82.4, 73.4];
    // Surf-noir twang stabs (E4=329.6, F4=349.2, G#4=415.3, B4=493.9)
    const surfLead = [329.6, 0, 0, 349.2, 415.3, 0, 349.2, 0, 329.6, 0, 493.9, 0, 415.3, 349.2, 329.6, 0];

    const tick = () => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const idx = this.bgmStep % 16;
      const bassArr = this.bossMode ? bossBass : normalBass;
      const bf = bassArr[idx];

      // Gritty plucked surf bass
      if (bf > 0) {
        this._tone({
          type: 'sawtooth',
          f0: bf,
          f1: bf * 0.992,
          dur: this.bossMode ? 0.14 : 0.17,
          gain: 0.125,
          filter: this.bossMode ? 760 : 580,
          q: 2.6,
        });
      }

      // Kick drum on 0, 6, 8, 12
      if (idx === 0 || idx === 6 || idx === 8 || (this.bossMode && idx === 12)) {
        this._tone({ type: 'sine', f0: 112, f1: 38, dur: 0.11, gain: 0.16, filter: 320 });
      }
      // Brushed dry snare on 4, 12
      if (idx === 4 || idx === 12) {
        this._noise({ dur: 0.085, gain: 0.11, filterType: 'bandpass', f0: 2100, f1: 900, q: 1.5 });
      }
      // Crisp hi-hat tick
      if (idx % 2 === 1) {
        this._noise({ dur: 0.03, gain: 0.045, filterType: 'highpass', f0: 5400, f1: 4000, q: 1.0 });
      }

      // Twangy surf-noir guitar lead every 2nd bar or during boss
      const bar = Math.floor(this.bgmStep / 16);
      const lf = surfLead[idx];
      if (lf > 0 && (this.bossMode || bar % 2 === 1)) {
        this._tone({
          type: 'triangle',
          f0: lf,
          f1: lf * 0.995,
          dur: 0.15,
          gain: 0.068,
          filter: 2600,
          q: 3.5,
        });
      }

      this.bgmStep++;
    };

    const intervalMs = this.bossMode ? 148 : 176;
    this.bgmTimer = window.setInterval(tick, intervalMs);
  }

  setBossMode(flag) {
    const next = Boolean(flag);
    if (this.bossMode === next) return;
    this.bossMode = next;
    if (this.bgmTimer) {
      this.stopBgm();
      this.startBgm(this.bossMode);
    }
  }

  stopBgm() {
    if (this.bgmTimer) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}
