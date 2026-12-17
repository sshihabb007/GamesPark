// Little Orpheus: Core Quest — Procedural Web Audio Synthesizer
export class OrpheusAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.28;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.28, this.ctx.currentTime, 0.02);
    }
  }

  isMuted() {
    return this.muted;
  }

  _tone(freq, endFreq, dur, type = 'triangle', gainPeak = 0.28, delay = 0) {
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    }
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.015, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  _noise(dur, freq = 900, q = 1.5, gainPeak = 0.22, delay = 0) {
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.setValueAtTime(q, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  playJump() {
    this._tone(210, 480, 0.14, 'triangle', 0.26);
    this._tone(320, 620, 0.09, 'sine', 0.14, 0.02);
  }

  playParachute() {
    this._noise(0.24, 620, 1.1, 0.28);
    this._tone(160, 290, 0.16, 'sine', 0.18);
  }

  playVineGrab() {
    this._noise(0.08, 1200, 2.2, 0.2);
    this._tone(260, 190, 0.08, 'triangle', 0.2);
  }

  playVineLaunch() {
    this._tone(280, 660, 0.18, 'triangle', 0.25);
    this._noise(0.14, 1500, 1.4, 0.16);
  }

  playBounce() {
    this._tone(140, 560, 0.22, 'sine', 0.34);
    this._tone(280, 740, 0.16, 'triangle', 0.2, 0.03);
  }

  playBlossom(combo = 1) {
    const semitone = Math.min(12, (combo - 1) * 2);
    const root = 523.25 * Math.pow(2, semitone / 12);
    this._tone(root, root * 1.02, 0.15, 'sine', 0.24);
    this._tone(root * 1.5, root * 1.52, 0.18, 'triangle', 0.16, 0.045);
  }

  playCoreCell() {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, idx) => {
      this._tone(n, n * 1.01, 0.22, 'triangle', 0.24, idx * 0.055);
    });
  }

  playFlare() {
    this._tone(780, 220, 0.22, 'sawtooth', 0.18);
    this._noise(0.18, 2000, 1.2, 0.24);
  }

  playCheckpoint() {
    this._tone(660, 660, 0.09, 'square', 0.15, 0);
    this._tone(880, 880, 0.09, 'square', 0.15, 0.11);
    this._tone(1174.66, 1174.66, 0.2, 'triangle', 0.22, 0.22);
  }

  playHurt() {
    this._tone(220, 72, 0.28, 'sawtooth', 0.3);
    this._noise(0.2, 340, 1.0, 0.25);
  }

  playActClear() {
    const chord = [392, 493.88, 587.33, 783.99, 987.77];
    chord.forEach((f, i) => {
      this._tone(f, f * 1.005, 0.34, 'triangle', 0.22, i * 0.075);
    });
  }

  playVictory() {
    const fanfare = [392, 523.25, 659.25, 783.99, 659.25, 1046.5];
    const times = [0, 0.1, 0.2, 0.32, 0.48, 0.6];
    fanfare.forEach((f, i) => {
      this._tone(f, f, i === 5 ? 0.65 : 0.22, 'sawtooth', 0.16, times[i]);
      this._tone(f * 0.5, f * 0.5, i === 5 ? 0.65 : 0.22, 'triangle', 0.2, times[i]);
    });
  }
}
