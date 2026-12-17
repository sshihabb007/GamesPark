// Block Buster: Hex & Square — Procedural Web Audio Synthesizer
// Tactile arcade snaps, ascending harmonic chords, glass ice cracks, and deep bomb booms.

const MUTE_KEY = 'blockbuster_hexsq_muted_v1';

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = this._loadMute();
  }

  _loadMute() {
    try {
      return localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      return false;
    }
  }

  isMuted() {
    return this.muted;
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignore storage failure
    }
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  unlock() {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone({
    type = 'triangle',
    freq = 440,
    freqEnd = null,
    duration = 0.12,
    gain = 0.16,
    delay = 0,
    attack = 0.006,
  }) {
    const ctx = this.unlock();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime + delay;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), now + duration);
    }

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(env);
    env.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _noise({ duration = 0.18, gain = 0.14, delay = 0, filterFreq = 1200, filterType = 'bandpass' }) {
    const ctx = this.unlock();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime + delay;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / sampleCount, 1.4);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(gain, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  playPickup() {
    this._tone({ type: 'sine', freq: 340, freqEnd: 520, duration: 0.07, gain: 0.09 });
  }

  playRotate() {
    this._tone({ type: 'triangle', freq: 580, freqEnd: 880, duration: 0.065, gain: 0.11 });
    this._tone({ type: 'sine', freq: 1120, freqEnd: 920, duration: 0.045, gain: 0.06, delay: 0.02 });
  }

  playPlace(cellCount = 3) {
    const base = 175 + Math.min(cellCount, 9) * 14;
    this._tone({ type: 'triangle', freq: base, freqEnd: base * 0.62, duration: 0.095, gain: 0.18 });
    this._tone({ type: 'sine', freq: base * 2.1, freqEnd: base * 2.5, duration: 0.065, gain: 0.08, delay: 0.01 });
  }

  playClear(linesCleared = 1, combo = 1) {
    // Ascending radiant pentatonic chord that climbs with combo & multi-line clears
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];
    const startIdx = Math.min(scale.length - 4, Math.max(0, combo - 1));
    const notes = Math.min(5, 2 + linesCleared);

    for (let i = 0; i < notes; i++) {
      const freq = scale[Math.min(scale.length - 1, startIdx + i)];
      this._tone({
        type: 'triangle',
        freq,
        freqEnd: freq * 1.015,
        duration: 0.24 + i * 0.03,
        gain: 0.15,
        delay: i * 0.045,
      });
      this._tone({
        type: 'sine',
        freq: freq * 2,
        duration: 0.18,
        gain: 0.055,
        delay: i * 0.045 + 0.01,
      });
    }
  }

  playIceCrack() {
    this._noise({ duration: 0.11, gain: 0.15, filterFreq: 3800, filterType: 'highpass' });
    this._tone({ type: 'sine', freq: 1760, freqEnd: 1180, duration: 0.12, gain: 0.12 });
    this._tone({ type: 'triangle', freq: 2349, freqEnd: 1975, duration: 0.09, gain: 0.08, delay: 0.025 });
  }

  playIceShatter() {
    this._noise({ duration: 0.2, gain: 0.18, filterFreq: 3200, filterType: 'highpass' });
    const freqs = [1567.98, 2093.0, 2637.02, 3135.96];
    freqs.forEach((f, i) => {
      this._tone({ type: 'sine', freq: f, freqEnd: f * 0.92, duration: 0.18, gain: 0.1, delay: i * 0.028 });
    });
  }

  playBombArm() {
    this._tone({ type: 'sawtooth', freq: 240, freqEnd: 380, duration: 0.09, gain: 0.09 });
    this._tone({ type: 'sine', freq: 520, freqEnd: 640, duration: 0.08, gain: 0.09, delay: 0.05 });
  }

  playBombDetonate() {
    // Deep punchy sub-bass boom + explosive crackle
    this._tone({ type: 'sine', freq: 145, freqEnd: 32, duration: 0.42, gain: 0.34, attack: 0.004 });
    this._tone({ type: 'sawtooth', freq: 95, freqEnd: 28, duration: 0.32, gain: 0.16, attack: 0.004 });
    this._noise({ duration: 0.36, gain: 0.24, filterFreq: 680, filterType: 'lowpass' });
    this._noise({ duration: 0.14, gain: 0.14, delay: 0.03, filterFreq: 2200, filterType: 'bandpass' });
  }

  playLevelUp() {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, idx) => {
      this._tone({
        type: 'triangle',
        freq: f,
        duration: 0.26,
        gain: 0.14,
        delay: idx * 0.065,
      });
    });
  }

  playRevive() {
    const notes = [392.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this._tone({ type: 'sine', freq: f, duration: 0.25, gain: 0.14, delay: i * 0.05 });
    });
  }

  playSkinSelect() {
    this._tone({ type: 'sine', freq: 660, freqEnd: 990, duration: 0.1, gain: 0.1 });
  }

  playInvalid() {
    this._tone({ type: 'square', freq: 165, freqEnd: 120, duration: 0.08, gain: 0.07 });
    this._tone({ type: 'square', freq: 135, freqEnd: 105, duration: 0.08, gain: 0.06, delay: 0.07 });
  }

  playGameOver() {
    const notes = [440, 392, 349.23, 293.66];
    notes.forEach((f, i) => {
      this._tone({ type: 'triangle', freq: f, freqEnd: f * 0.96, duration: 0.28, gain: 0.13, delay: i * 0.11 });
    });
  }
}
