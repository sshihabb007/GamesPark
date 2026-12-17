// GRIS: Watercolor Bloom — Procedural Web Audio Soundscape & SFX
// Ethereal crystalline piano/harp chimes, watercolor bloom swells,
// resonant stone thuds/smashes, wind whisper, and star-wing flutter.
// Completely safe when AudioContext is unavailable or suspended.

const LYDIAN_SCALE = [
  293.66, // D4
  329.63, // E4
  369.99, // F#4
  415.30, // G#4
  440.00, // A4
  493.88, // B4
  554.37, // C#5
  587.33, // D5
  659.25, // E5
  739.99, // F#5
  880.00, // A5
  987.77, // B5
  1174.66, // D6
  1318.51, // E6
  1479.98, // F#6
];

const BLOOM_CHORDS = [
  [293.66, 440.00, 587.33, 739.99],         // 0 Ivory -> Dawn
  [293.66, 369.99, 440.00, 659.25, 880.00], // 1 Crimson Rose
  [329.63, 493.88, 659.25, 739.99, 987.77], // 2 Emerald Forest
  [246.94, 369.99, 493.88, 739.99, 1174.66],// 3 Azure Sky
  [293.66, 440.00, 587.33, 739.99, 987.77, 1318.51], // 4 Celestial Gold
];

export class GrisAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.windSource = null;
    this.windFilter = null;
    this.windGain = null;
    this.muted = false;
    this.ambientTimer = 1.4;
    this.ambientStep = 0;
  }

  _ensureContext() {
    if (this.ctx) return this.ctx;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.65;
      this.master.connect(this.ctx.destination);
      this._buildNoiseBuffer();
      this._initWindChain();
      return this.ctx;
    } catch {
      return null;
    }
  }

  _buildNoiseBuffer() {
    if (!this.ctx || this.noiseBuffer) return;
    try {
      const len = Math.floor(this.ctx.sampleRate * 2);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.08) * 1.4));
      }
      this.noiseBuffer = buf;
    } catch {
      // ignore
    }
  }

  _initWindChain() {
    if (!this.ctx || !this.noiseBuffer || this.windGain) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 340;
      filter.Q.value = 1.9;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.0001;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start();

      this.windSource = src;
      this.windFilter = filter;
      this.windGain = gain;
    } catch {
      // ignore
    }
  }

  unlock() {
    try {
      const ctx = this._ensureContext();
      if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        const p = ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch {
      // Never throw even if AudioContext is restricted or suspended
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    try {
      if (this.master && this.ctx) {
        const now = this.ctx.currentTime;
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.65, now, 0.03);
      }
    } catch {
      // ignore
    }
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  _isReady() {
    return Boolean(!this.muted && this.ctx && this.master && this.ctx.state === 'running');
  }

  _playTone(freq, {
    type = 'sine',
    attack = 0.015,
    decay = 0.85,
    gain = 0.14,
    delay = 0,
    detune = 0,
    filterFreq = 2600,
    freqEnd = null,
  } = {}) {
    if (!this._isReady()) return;
    try {
      const ctx = this.ctx;
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const env = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (freqEnd !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + decay);
      }
      if (detune) osc.detune.setValueAtTime(detune, t0);

      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(filterFreq, t0);

      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(gain, t0 + attack);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);

      osc.connect(flt);
      flt.connect(env);
      env.connect(this.master);

      osc.start(t0);
      osc.stop(t0 + attack + decay + 0.04);
    } catch {
      // ignore
    }
  }

  _playNoiseBurst({
    duration = 0.25,
    gain = 0.14,
    filterType = 'bandpass',
    freq = 600,
    q = 1.2,
    delay = 0,
  } = {}) {
    if (!this._isReady() || !this.noiseBuffer) return;
    try {
      const ctx = this.ctx;
      const t0 = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const flt = ctx.createBiquadFilter();
      flt.type = filterType;
      flt.frequency.setValueAtTime(freq, t0);
      flt.Q.setValueAtTime(q, t0);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(gain, t0 + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      src.connect(flt);
      flt.connect(env);
      env.connect(this.master);

      src.start(t0, Math.random() * 0.8, duration + 0.05);
    } catch {
      // ignore
    }
  }

  playOrb(comboIndex = 0) {
    const baseIdx = 7 + (Math.abs(comboIndex) % 8);
    const root = LYDIAN_SCALE[baseIdx] || 587.33;
    // Crystalline celesta + harmonic overtone + gentle fifth echo
    this._playTone(root, { type: 'sine', attack: 0.008, decay: 1.15, gain: 0.17, filterFreq: 3800 });
    this._playTone(root * 2, { type: 'triangle', attack: 0.01, decay: 0.62, gain: 0.065, filterFreq: 4200 });
    this._playTone(root * 1.5, { type: 'sine', attack: 0.02, decay: 1.1, gain: 0.09, delay: 0.075, filterFreq: 3200 });
  }

  playBloom(stageIndex = 1) {
    const chord = BLOOM_CHORDS[Math.max(0, Math.min(BLOOM_CHORDS.length - 1, stageIndex))];
    chord.forEach((freq, i) => {
      this._playTone(freq, {
        type: i % 2 === 0 ? 'triangle' : 'sine',
        attack: 0.35 + i * 0.08,
        decay: 2.4,
        gain: 0.11 / Math.sqrt(i + 1),
        delay: i * 0.09,
        detune: (i - 2) * 3.5,
        filterFreq: 1850 + i * 320,
      });
    });
    // High luminous watercolor shimmer bell
    const top = chord[chord.length - 1] * 2;
    this._playTone(top, { type: 'sine', attack: 0.04, decay: 1.8, gain: 0.07, delay: 0.36, filterFreq: 4600 });
  }

  playJump() {
    this._playTone(392.0, { type: 'triangle', attack: 0.008, decay: 0.24, gain: 0.085, freqEnd: 554.37, filterFreq: 1800 });
    this._playNoiseBurst({ duration: 0.12, gain: 0.045, filterType: 'highpass', freq: 1400, q: 0.8 });
  }

  playDoubleJump() {
    this._playTone(587.33, { type: 'sine', attack: 0.008, decay: 0.45, gain: 0.11, freqEnd: 880.0, filterFreq: 3200 });
    this._playTone(880.0, { type: 'triangle', attack: 0.014, decay: 0.55, gain: 0.07, delay: 0.05, filterFreq: 3600 });
    this._playNoiseBurst({ duration: 0.18, gain: 0.06, filterType: 'bandpass', freq: 1950, q: 1.5 });
  }

  playGlideFlutter() {
    this._playNoiseBurst({ duration: 0.22, gain: 0.05, filterType: 'bandpass', freq: 1650, q: 2.1 });
    this._playTone(739.99, { type: 'sine', attack: 0.04, decay: 0.4, gain: 0.045, filterFreq: 2400 });
  }

  playHeavyMorph() {
    this._playTone(220.0, { type: 'triangle', attack: 0.006, decay: 0.26, gain: 0.13, freqEnd: 138.59, filterFreq: 900 });
    this._playTone(146.83, { type: 'sine', attack: 0.01, decay: 0.34, gain: 0.12, filterFreq: 640 });
  }

  playStoneThud(intensity = 0.8) {
    const g = Math.max(0.06, Math.min(0.28, 0.22 * intensity));
    this._playTone(126, { type: 'sine', attack: 0.005, decay: 0.36, gain: g, freqEnd: 44, filterFreq: 420 });
    this._playTone(188, { type: 'triangle', attack: 0.006, decay: 0.18, gain: g * 0.55, freqEnd: 74, filterFreq: 520 });
    this._playNoiseBurst({ duration: 0.18, gain: g * 0.45, filterType: 'lowpass', freq: 380, q: 0.8 });
  }

  playFloorSmash() {
    this.playStoneThud(1.15);
    this._playNoiseBurst({ duration: 0.42, gain: 0.19, filterType: 'bandpass', freq: 460, q: 0.9, delay: 0.02 });
    this._playNoiseBurst({ duration: 0.28, gain: 0.12, filterType: 'highpass', freq: 1100, q: 0.7, delay: 0.05 });
    // Resonant hidden-path crystal reveal
    this._playTone(587.33, { type: 'sine', attack: 0.02, decay: 0.95, gain: 0.09, delay: 0.09, filterFreq: 3200 });
    this._playTone(880.0, { type: 'sine', attack: 0.03, decay: 1.1, gain: 0.08, delay: 0.16, filterFreq: 3600 });
  }

  playChime() {
    this._playTone(587.33, { type: 'sine', attack: 0.015, decay: 1.65, gain: 0.12, filterFreq: 3600 });
    this._playTone(880.00, { type: 'sine', attack: 0.025, decay: 1.75, gain: 0.09, delay: 0.06, filterFreq: 3800 });
    this._playTone(1318.51, { type: 'triangle', attack: 0.03, decay: 1.4, gain: 0.055, delay: 0.12, filterFreq: 4200 });
  }

  playConstellation() {
    [587.33, 739.99, 880.0, 1174.66, 1479.98].forEach((f, idx) => {
      this._playTone(f, {
        type: 'sine',
        attack: 0.015,
        decay: 1.15,
        gain: 0.1,
        delay: idx * 0.085,
        filterFreq: 4200,
      });
    });
  }

  playReturnLight() {
    this._playTone(440.0, { type: 'sine', attack: 0.04, decay: 0.8, gain: 0.09, freqEnd: 587.33, filterFreq: 2100 });
    this._playTone(659.25, { type: 'sine', attack: 0.05, decay: 0.9, gain: 0.07, delay: 0.08, filterFreq: 2600 });
  }

  updateWind(strength = 0) {
    if (!this.ctx || !this.windGain || !this.windFilter) return;
    try {
      const now = this.ctx.currentTime;
      const active = this._isReady() ? Math.max(0, Math.min(1, strength)) : 0;
      const targetGain = active > 0.01 ? 0.015 + active * 0.16 : 0.0001;
      const targetFreq = 260 + active * 520;
      this.windGain.gain.setTargetAtTime(targetGain, now, 0.12);
      this.windFilter.frequency.setTargetAtTime(targetFreq, now, 0.16);
    } catch {
      // ignore
    }
  }

  silenceWind() {
    this.updateWind(0);
  }

  tickAmbient(dt, bloomStage = 0, isPlaying = false) {
    if (!isPlaying || !this._isReady()) return;
    this.ambientTimer -= dt;
    if (this.ambientTimer > 0) return;

    this.ambientTimer = 2.3 + Math.random() * 1.8;
    const baseOffset = Math.min(5, bloomStage);
    const pattern = [0, 4, 7, 9, 4, 10, 7, 2];
    const idx = Math.min(LYDIAN_SCALE.length - 1, pattern[this.ambientStep % pattern.length] + (baseOffset >= 3 ? 2 : 0));
    this.ambientStep++;

    const freq = LYDIAN_SCALE[idx];
    this._playTone(freq, {
      type: 'sine',
      attack: 0.14,
      decay: 2.3,
      gain: 0.036,
      filterFreq: 1400 + bloomStage * 260,
    });
    if (this.ambientStep % 3 === 0) {
      this._playTone(freq * 0.5, {
        type: 'triangle',
        attack: 0.25,
        decay: 2.8,
        gain: 0.028,
        delay: 0.18,
        filterFreq: 750,
      });
    }
  }
}
