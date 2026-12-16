// Procedural Web Audio API soundtrack sequencer & classic Mario-inspired SFX engine.
// Zero external MP3/WAV files — 100% offline, ultra-responsive, world-themed melodies.

const NOTE_FREQ = {
  C3: 130.81, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, Fs3: 185.00, G3: 196.00, Ab3: 207.65, A3: 220.00, Bb3: 233.08, B3: 246.94,
  C4: 261.63, Cs4: 277.18, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, Ab4: 415.30, A4: 440.00, Bb4: 466.16, B4: 493.88,
  C5: 523.25, Cs5: 554.37, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, Ab5: 830.61, A5: 880.00, Bb5: 932.33, B5: 987.77,
  C6: 1046.50, E6: 1318.51,
};

// Original upbeat chiptune-inspired world themes (melody + bass)
const TRACKS = {
  overworld: {
    stepMs: 165,
    melody: ['E5', 'E5', null, 'E5', null, 'C5', 'E5', null, 'G5', null, null, null, 'G4', null, null, null,
             'C5', null, null, 'G4', null, null, 'E4', null, null, 'A4', null, 'B4', null, 'Bb4', 'A4', null],
    bass:   ['C3', null, 'G3', null, 'C3', null, 'G3', null, 'G3', null, 'D3', null, 'G3', null, 'B3', null,
             'C3', null, 'E3', null, 'G3', null, 'C3', null, 'F3', null, 'C3', null, 'G3', null, 'D3', null],
  },
  underground: {
    stepMs: 155,
    melody: ['C4', 'C5', 'A3', 'A4', 'Bb3', 'Bb4', null, null, 'C4', 'C5', 'A3', 'A4', 'Bb3', 'Bb4', null, null,
             'F3', 'F4', 'D3', 'D4', 'Eb3', 'Eb4', null, null, 'Eb4', 'D4', 'C4', null, 'G3', null, null, null],
    bass:   ['C3', null, 'C3', null, 'G3', null, null, null, 'C3', null, 'C3', null, 'G3', null, null, null,
             'F3', null, 'F3', null, 'C3', null, null, null, 'G3', null, 'F3', null, 'C3', null, null, null],
  },
  sky: {
    stepMs: 175,
    melody: ['G5', 'E5', 'C5', 'D5', 'E5', null, 'G5', null, 'A5', 'G5', 'E5', 'D5', 'C5', null, null, null,
             'F5', 'E5', 'D5', 'C5', 'D5', 'E5', 'G5', null, 'E5', 'D5', 'C5', null, 'G4', null, null, null],
    bass:   ['C3', null, 'E3', 'G3', 'C3', null, 'E3', 'G3', 'F3', null, 'A3', 'C4', 'G3', null, 'B3', 'D4',
             'F3', null, 'A3', 'C4', 'E3', null, 'G3', 'B3', 'D3', null, 'G3', null, 'C3', null, null, null],
  },
  desert: {
    stepMs: 155,
    melody: ['E5', 'F5', 'E5', 'Cs5', 'D5', null, 'A4', null, 'E5', 'F5', 'G5', 'F5', 'E5', null, null, null,
             'D5', 'E5', 'F5', 'D5', 'Cs5', null, 'A4', null, 'B4', 'Cs5', 'D5', 'E5', 'D5', null, null, null],
    bass:   ['D3', null, 'A3', null, 'D3', null, 'A3', null, 'D3', null, 'A3', null, 'E3', null, 'A3', null,
             'G3', null, 'D3', null, 'A3', null, 'E3', null, 'G3', null, 'A3', null, 'D3', null, null, null],
  },
  castle: {
    stepMs: 135,
    melody: ['D4', 'Eb4', 'D4', 'Fs4', 'G4', 'Fs4', 'Eb4', 'D4', 'A4', 'Bb4', 'A4', 'G4', 'Fs4', null, 'D4', null,
             'D5', 'C5', 'Bb4', 'A4', 'G4', 'Fs4', 'Eb4', 'D4', 'Cs4', 'D4', 'Eb4', 'Fs4', 'G4', null, null, null],
    bass:   ['D3', 'D3', 'A3', 'D3', 'Eb3', 'Eb3', 'Bb3', 'Eb3', 'D3', 'D3', 'A3', 'D3', 'C3', 'C3', 'G3', 'C3',
             'Bb3', 'Bb3', 'F3', 'Bb3', 'A3', 'A3', 'E3', 'A3', 'G3', 'G3', 'A3', 'A3', 'D3', null, null, null],
  },
  star: {
    stepMs: 108,
    melody: ['C5', 'C5', 'C5', null, 'C5', 'D5', 'E5', 'C5', 'B4', 'B4', 'B4', null, 'B4', 'C5', 'D5', 'B4',
             'A4', 'A4', 'A4', null, 'A4', 'B4', 'C5', 'A4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F5', 'G5'],
    bass:   ['F3', 'C4', 'F3', 'C4', 'F3', 'C4', 'F3', 'C4', 'E3', 'B3', 'E3', 'B3', 'E3', 'B3', 'E3', 'B3',
             'D3', 'A3', 'D3', 'A3', 'D3', 'A3', 'D3', 'A3', 'G3', 'D4', 'G3', 'D4', 'G3', 'B3', 'D4', 'G4'],
  },
};

export class RetroAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.musicTrack = 'overworld';
    this.stepIdx = 0;
    this.bgmTimer = null;
    this.bgmPlaying = false;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.45;
      this.master.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.24;
      this.musicGain.connect(this.master);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.65;
      this.sfxGain.connect(this.master);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.45, this.ctx.currentTime, 0.02);
    }
  }

  isMuted() {
    return this.muted;
  }

  setTrack(trackName) {
    const next = TRACKS[trackName] ? trackName : 'overworld';
    if (next === this.musicTrack && this.bgmPlaying) return;
    this.musicTrack = next;
    this.stepIdx = 0;
    if (this.bgmPlaying) this.startBgm(next);
  }

  startBgm(trackName) {
    if (trackName && TRACKS[trackName]) this.musicTrack = trackName;
    this.stopBgm();
    this.bgmPlaying = true;
    const schedule = () => {
      if (!this.bgmPlaying) return;
      const tr = TRACKS[this.musicTrack] || TRACKS.overworld;
      if (!this.muted && this.ctx && this.ctx.state === 'running') {
        const mNote = tr.melody[this.stepIdx % tr.melody.length];
        const bNote = tr.bass[this.stepIdx % tr.bass.length];
        if (mNote && NOTE_FREQ[mNote]) this._tone(NOTE_FREQ[mNote], tr.stepMs / 1000 * 0.85, 'square', 0.22, this.musicGain);
        if (bNote && NOTE_FREQ[bNote]) this._tone(NOTE_FREQ[bNote], tr.stepMs / 1000 * 0.9, 'triangle', 0.34, this.musicGain);
      }
      this.stepIdx = (this.stepIdx + 1) % 32;
      this.bgmTimer = window.setTimeout(schedule, tr.stepMs);
    };
    schedule();
  }

  stopBgm() {
    this.bgmPlaying = false;
    if (this.bgmTimer) {
      clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  _ready() {
    if (this.muted) return false;
    this.unlock();
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  _tone(freq, dur, type = 'square', vol = 0.25, dest = null, delay = 0) {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(dest || this.sfxGain);
    o.start(t);
    o.stop(t + dur + 0.01);
  }

  _sweep(f0, f1, dur, type = 'square', vol = 0.28, delay = 0) {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.sfxGain);
    o.start(t);
    o.stop(t + dur + 0.01);
  }

  playEvent(ev) {
    if (!this._ready() || !ev) return;
    switch (ev.kind) {
      case 'jump':
        this._sweep(ev.big ? 210 : 280, ev.big ? 580 : 720, 0.14, 'square', 0.22);
        break;
      case 'bounce':
        this._sweep(220, 960, 0.22, 'triangle', 0.32);
        break;
      case 'coin':
        this._tone(987.77, 0.075, 'square', 0.22, null, 0);
        this._tone(1318.51, 0.22, 'square', 0.22, null, 0.07);
        break;
      case 'bump':
        this._sweep(160, 75, 0.09, 'triangle', 0.34);
        break;
      case 'brick_break':
        this._sweep(260, 65, 0.14, 'sawtooth', 0.32);
        this._sweep(180, 50, 0.16, 'square', 0.22, 0.03);
        break;
      case 'powerup_spawn':
        [330, 392, 494, 587, 659].forEach((f, i) => this._tone(f, 0.06, 'square', 0.18, null, i * 0.045));
        break;
      case 'powerup':
      case 'star_power':
        [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this._tone(f, 0.11, 'square', 0.22, null, i * 0.06));
        break;
      case '1up':
        [329.63, 392, 659.25, 523.25, 587.33, 783.99].forEach((f, i) => this._tone(f, 0.09, 'triangle', 0.32, null, i * 0.07));
        break;
      case 'fireball':
        this._sweep(760, 220, 0.10, 'sawtooth', 0.22);
        break;
      case 'stomp':
        this._sweep(420, 140, 0.09, 'square', 0.26);
        this._tone(620, 0.07, 'triangle', 0.22, null, 0.05);
        break;
      case 'kick':
        this._sweep(320, 780, 0.09, 'square', 0.28);
        break;
      case 'pipe_warp':
        [440, 330, 262, 196].forEach((f, i) => this._tone(f, 0.09, 'square', 0.22, null, i * 0.075));
        break;
      case 'checkpoint':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this._tone(f, 0.14, 'triangle', 0.28, null, i * 0.07));
        break;
      case 'cannon':
        this._sweep(145, 38, 0.20, 'sawtooth', 0.36);
        break;
      case 'boss_hit':
        this._sweep(280, 95, 0.18, 'sawtooth', 0.34);
        break;
      case 'boss_defeat':
      case 'axe_chop':
        [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => this._tone(f, 0.18, 'square', 0.24, null, i * 0.08));
        break;
      case 'flagpole':
        [392, 523.25, 659.25, 783.99, 659.25, 783.99, 1046.5].forEach((f, i) => this._tone(f, 0.14, 'square', 0.23, null, i * 0.09));
        break;
      case 'power_down':
        [440, 349, 261, 196].forEach((f, i) => this._tone(f, 0.08, 'sawtooth', 0.24, null, i * 0.065));
        break;
      case 'die':
        [494, 523, 494, 440, 392, 330, 262].forEach((f, i) => this._tone(f, 0.12, 'square', 0.24, null, i * 0.085));
        break;
      case 'campaign_won':
        [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51].forEach((f, i) => this._tone(f, 0.22, 'triangle', 0.32, null, i * 0.11));
        break;
      default:
        break;
    }
  }
}
