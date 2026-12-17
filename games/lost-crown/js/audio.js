// Lost Crown: Sands of Time — Procedural Web Audio Engine (Persian Hijaz Scale & Combat SFX)

export class CitadelAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.noiseBuffer = null;
  }

  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this._buildNoise();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch {
      // ignore audio context restrictions
    }
  }

  _buildNoise() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 0.6;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;
  }

  isMuted() { return this.muted; }
  setMuted(v) {
    this.muted = Boolean(v);
    if (this.muted) this.stopBgm();
  }

  _tone(freq, dur, type = 'triangle', gainPeak = 0.12, endFreq = null, delay = 0) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  _noise(dur, filterFreq = 1800, q = 1.4, gainPeak = 0.14, delay = 0) {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(filterFreq, now);
    filt.Q.setValueAtTime(q, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainPeak, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  playEvent(ev) {
    if (!ev || this.muted) return;
    switch (ev.kind) {
      case 'slash': {
        const pitch = ev.combo === 3 ? 620 : ev.combo === 2 ? 520 : 440;
        this._noise(0.11, 2400 + (ev.combo || 1) * 450, 2.2, 0.14);
        this._tone(pitch, 0.09, 'sawtooth', 0.06, pitch * 2.1);
        break;
      }
      case 'hit':
        this._noise(0.08, 1200, 1.1, 0.16);
        this._tone(180, 0.09, 'square', 0.1, 68);
        break;
      case 'parry':
        // Iconic ringing Persian steel clash + Athra chime
        this._tone(1320, 0.34, 'sine', 0.16, 1760);
        this._tone(1980, 0.28, 'triangle', 0.12, 2640, 0.02);
        this._tone(110, 0.24, 'sine', 0.18, 42);
        this._noise(0.1, 4200, 3.0, 0.14);
        break;
      case 'parry_attempt':
        this._tone(740, 0.07, 'triangle', 0.05, 520);
        break;
      case 'dash':
        this._noise(0.16, 3200, 1.5, 0.13);
        this._tone(340, 0.15, 'sine', 0.09, 980);
        break;
      case 'surge':
        this._tone(260, 0.38, 'sawtooth', 0.12, 880);
        this._tone(520, 0.42, 'triangle', 0.11, 1320, 0.04);
        this._noise(0.24, 2800, 1.6, 0.14);
        break;
      case 'jump':
        this._tone(210, 0.11, 'sine', 0.08, 420);
        break;
      case 'wall_kick':
        this._tone(280, 0.12, 'triangle', 0.1, 560);
        this._noise(0.06, 1500, 1.4, 0.09);
        break;
      case 'crumble':
        this._noise(0.28, 360, 0.8, 0.16);
        this._tone(92, 0.26, 'sawtooth', 0.1, 44);
        break;
      case 'hurt':
        this._tone(160, 0.18, 'sawtooth', 0.14, 58);
        this._noise(0.12, 700, 1.0, 0.14);
        break;
      case 'shrine':
        this._tone(587.3, 0.26, 'sine', 0.1, 587.3);
        this._tone(739.9, 0.28, 'sine', 0.1, 739.9, 0.09);
        this._tone(880, 0.36, 'triangle', 0.11, 880, 0.18);
        break;
      case 'boss_slam':
        this._tone(96, 0.36, 'sawtooth', 0.18, 34);
        this._noise(0.32, 420, 0.9, 0.2);
        break;
      case 'stage_clear':
      case 'victory': {
        const notes = [293.66, 369.99, 440, 587.33, 739.99];
        notes.forEach((n, i) => this._tone(n, 0.28, 'triangle', 0.11, n, i * 0.09));
        break;
      }
      case 'defeat': {
        const notes = [329.6, 293.6, 233.1, 196];
        notes.forEach((n, i) => this._tone(n, 0.3, 'sawtooth', 0.09, n * 0.96, i * 0.12));
        break;
      }
      default:
        break;
    }
  }

  startBgm(boss = false) {
    this.stopBgm();
    if (this.muted) return;
    // D Hijaz Persian motif: D, Eb, F#, G, A, Bb, C, D
    const scale = boss
      ? [146.8, 155.6, 185.0, 196.0, 220.0, 233.1, 185.0, 155.6]
      : [293.7, 311.1, 370.0, 392.0, 440.0, 392.0, 370.0, 311.1];
    const tempoMs = boss ? 210 : 280;
    this.bgmStep = 0;
    this.bgmTimer = setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const step = this.bgmStep++;
      // Subtle darbuka low pulse on beats
      if (step % 4 === 0) this._tone(73.4, 0.14, 'sine', 0.06, 52);
      else if (step % 4 === 2) this._noise(0.05, 1900, 2.0, 0.035);
      // Oud-like plucked Hijaz phrase
      if (step % 2 === 0 || (boss && step % 3 === 0)) {
        const freq = scale[step % scale.length];
        this._tone(freq, 0.2, 'triangle', boss ? 0.045 : 0.034, freq * 0.996);
      }
    }, tempoMs);
  }

  stopBgm() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}
