/* Huntdown: Neon Bounty — Procedural Web Audio Cyberpunk SFX & Synthwave Pulse */
(function (global) {
  'use strict';

  class HuntdownAudio {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.noiseBuffer = null;
      this.muted = false;
      this.bassTimer = null;
      this.bassStep = 0;
      this.bassActive = false;
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        try {
          this.ctx = new AudioCtx();
          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.value = 0.42;
          this.masterGain.connect(this.ctx.destination);
          this.noiseBuffer = this.createNoiseBuffer(this.ctx);
        } catch (_) {
          return null;
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(function () {});
      }
      return this.ctx;
    }

    unlock() {
      const ctx = this.ensureContext();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
    }

    createNoiseBuffer(ctx) {
      const length = Math.floor(ctx.sampleRate * 0.6);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    setMuted(muted) {
      this.muted = !!muted;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.02);
      }
      if (this.muted) {
        this.stopBass();
      } else if (this.bassActive) {
        this.startBassLoop();
      }
      return this.muted;
    }

    toggleMute() {
      return this.setMuted(!this.muted);
    }

    isMuted() {
      return this.muted;
    }

    setMusicActive(active) {
      this.bassActive = !!active;
      if (this.bassActive && !this.muted) {
        this.startBassLoop();
      } else {
        this.stopBass();
      }
    }

    startBassLoop() {
      if (this.bassTimer || this.muted) return;
      const pattern = [55, 55, 65.41, 55, 82.41, 55, 73.42, 65.41, 55, 55, 65.41, 82.41, 98.0, 82.41, 73.42, 61.74];
      this.bassTimer = global.setInterval(() => {
        if (this.muted || !this.bassActive) return;
        const ctx = this.ctx;
        if (!ctx || ctx.state !== 'running') return;
        const freq = pattern[this.bassStep % pattern.length];
        this.bassStep++;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(340, now);
        filter.frequency.exponentialRampToValueAtTime(115, now + 0.14);
        gain.gain.setValueAtTime(0.085, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.155);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.16);
      }, 172);
    }

    stopBass() {
      if (this.bassTimer) {
        global.clearInterval(this.bassTimer);
        this.bassTimer = null;
      }
    }

    playNoise(duration, filterType, startFreq, endFreq, vol) {
      const ctx = this.ensureContext();
      if (!ctx || !this.noiseBuffer) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(startFreq, now);
      if (endFreq && endFreq > 0) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(now);
      src.stop(now + duration + 0.01);
    }

    playTone(type, startFreq, endFreq, duration, vol, delay) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime + (delay || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(startFreq, now);
      if (endFreq && endFreq > 0) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.015);
    }

    playBlaster() {
      this.playTone('square', 680, 115, 0.085, 0.24);
      this.playTone('triangle', 260, 70, 0.09, 0.2);
      this.playNoise(0.065, 'bandpass', 2400, 680, 0.22);
    }

    playShotgun() {
      this.playTone('triangle', 175, 36, 0.22, 0.45);
      this.playNoise(0.24, 'lowpass', 2800, 260, 0.48);
      this.playNoise(0.12, 'highpass', 1800, 900, 0.22);
      // Crisp pump clack
      this.playTone('square', 420, 240, 0.04, 0.12, 0.14);
      this.playTone('square', 580, 340, 0.035, 0.1, 0.19);
    }

    playSmg() {
      this.playTone('sawtooth', 460, 125, 0.055, 0.19);
      this.playNoise(0.045, 'bandpass', 3000, 900, 0.2);
    }

    playPlasma() {
      this.playTone('sawtooth', 1420, 310, 0.11, 0.22);
      this.playTone('sine', 780, 190, 0.12, 0.18);
      this.playNoise(0.05, 'highpass', 3400, 1600, 0.1);
    }

    playEnemyShot() {
      this.playTone('square', 410, 130, 0.07, 0.12);
      this.playNoise(0.05, 'bandpass', 1800, 500, 0.12);
    }

    playRicochet(material) {
      if (material === 'steel') {
        const base = 1750 + Math.random() * 550;
        this.playTone('sine', base, base * 1.48, 0.09, 0.19);
        this.playTone('triangle', base * 0.65, base * 0.9, 0.07, 0.12);
      } else {
        this.playNoise(0.075, 'bandpass', 950, 240, 0.22);
        this.playTone('triangle', 220, 85, 0.06, 0.16);
      }
    }

    playExplosion() {
      this.playTone('sawtooth', 145, 24, 0.46, 0.45);
      this.playTone('sine', 95, 22, 0.5, 0.4);
      this.playNoise(0.52, 'lowpass', 1900, 140, 0.55);
    }

    playReload() {
      this.playTone('square', 640, 320, 0.045, 0.16, 0);
      this.playTone('square', 920, 540, 0.055, 0.16, 0.075);
    }

    playPickup() {
      this.playTone('square', 523.25, 523.25, 0.07, 0.14, 0);
      this.playTone('square', 659.25, 659.25, 0.07, 0.14, 0.06);
      this.playTone('square', 783.99, 783.99, 0.08, 0.15, 0.12);
      this.playTone('triangle', 1046.5, 1046.5, 0.14, 0.16, 0.18);
    }

    playDash() {
      this.playNoise(0.14, 'bandpass', 2200, 520, 0.2);
      this.playTone('sine', 420, 150, 0.13, 0.16);
    }

    playAxeThrow() {
      this.playTone('sawtooth', 880, 340, 0.11, 0.18);
      this.playTone('triangle', 1200, 620, 0.08, 0.12, 0.05);
    }

    playJump() {
      this.playTone('triangle', 190, 410, 0.09, 0.14);
    }

    playHit(isPlayer) {
      if (isPlayer) {
        this.playTone('sawtooth', 190, 65, 0.16, 0.3);
        this.playNoise(0.12, 'lowpass', 1100, 220, 0.25);
      } else {
        this.playTone('square', 280, 95, 0.055, 0.14);
        this.playNoise(0.04, 'bandpass', 1500, 400, 0.14);
      }
    }

    playBossTelegraph() {
      this.playTone('sawtooth', 420, 1160, 0.42, 0.2);
      this.playTone('square', 840, 1680, 0.25, 0.11, 0.18);
    }

    playBossSlam() {
      this.playTone('sine', 120, 26, 0.38, 0.48);
      this.playNoise(0.32, 'lowpass', 1200, 160, 0.42);
    }

    playStageClear() {
      const notes = [392, 493.88, 587.33, 783.99];
      notes.forEach((n, idx) => {
        this.playTone('square', n, n, 0.13, 0.16, idx * 0.09);
      });
    }

    playVictory() {
      const notes = [392, 523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this.playTone('sawtooth', n, n, 0.18, 0.17, idx * 0.1);
      });
    }

    playGameOver() {
      const notes = [329.63, 293.66, 246.94, 174.61];
      notes.forEach((n, idx) => {
        this.playTone('sawtooth', n, n * 0.92, 0.2, 0.18, idx * 0.13);
      });
    }
  }

  global.HuntdownAudio = HuntdownAudio;
})(window);
