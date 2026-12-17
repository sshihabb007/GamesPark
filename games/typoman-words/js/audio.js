/* Typoman: Living Letters — Procedural Web Audio SFX Engine */
(function (global) {
  'use strict';

  function createTypomanAudio() {
    let ctx = null;
    let masterGain = null;
    let noiseBuffer = null;
    let muted = false;
    let lastStepAt = 0;
    let lastClunkAt = 0;

    function ensureContext() {
      if (muted) return null;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ctx) {
        try {
          ctx = new AudioCtx();
          masterGain = ctx.createGain();
          masterGain.gain.value = 0.42;
          masterGain.connect(ctx.destination);
          noiseBuffer = buildNoiseBuffer(ctx);
        } catch (_err) {
          return null;
        }
      }
      if (ctx && ctx.state === 'suspended') {
        try {
          ctx.resume();
        } catch (_err) {
          /* ignore autoplay suspension */
        }
      }
      return ctx;
    }

    function buildNoiseBuffer(audioCtx) {
      const length = Math.floor(audioCtx.sampleRate * 0.6);
      const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    function playTone(opts) {
      const c = ensureContext();
      if (!c || !masterGain) return;
      const now = c.currentTime + (opts.delay || 0);
      const dur = opts.duration || 0.2;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = opts.type || 'sine';
      osc.frequency.setValueAtTime(opts.freq || 220, now);
      if (opts.freqEnd !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), now + dur);
      }
      const peak = opts.volume !== undefined ? opts.volume : 0.18;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + Math.min(0.015, dur * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      if (opts.filterFreq) {
        const filter = c.createBiquadFilter();
        filter.type = opts.filterType || 'lowpass';
        filter.frequency.setValueAtTime(opts.filterFreq, now);
        if (opts.q) filter.Q.value = opts.q;
        osc.connect(filter);
        filter.connect(gain);
      } else {
        osc.connect(gain);
      }

      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    function playNoise(opts) {
      const c = ensureContext();
      if (!c || !masterGain || !noiseBuffer) return;
      const now = c.currentTime + (opts.delay || 0);
      const dur = opts.duration || 0.12;
      const src = c.createBufferSource();
      src.buffer = noiseBuffer;

      const filter = c.createBiquadFilter();
      filter.type = opts.filterType || 'bandpass';
      filter.frequency.setValueAtTime(opts.freq || 1200, now);
      if (opts.freqEnd !== undefined) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(60, opts.freqEnd), now + dur);
      }
      filter.Q.value = opts.q || 1.4;

      const gain = c.createGain();
      const peak = opts.volume !== undefined ? opts.volume : 0.14;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + Math.min(0.012, dur * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);
      src.start(now);
      src.stop(now + dur + 0.02);
    }

    function unlock() {
      ensureContext();
    }

    function setMuted(value) {
      muted = Boolean(value);
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, ctx.currentTime, 0.02);
      }
    }

    function toggleMute() {
      setMuted(!muted);
      return muted;
    }

    function isMuted() {
      return muted;
    }

    function playStep() {
      const nowMs = performance.now();
      if (nowMs - lastStepAt < 150) return;
      lastStepAt = nowMs;
      const pitch = 155 + Math.random() * 45;
      playTone({ type: 'triangle', freq: pitch, freqEnd: 82, duration: 0.055, volume: 0.06, filterFreq: 680 });
      playNoise({ freq: 950, duration: 0.035, volume: 0.04, q: 2.2 });
    }

    function playJump() {
      playTone({ type: 'triangle', freq: 180, freqEnd: 390, duration: 0.14, volume: 0.13, filterFreq: 1400 });
      playNoise({ freq: 720, freqEnd: 1800, duration: 0.09, volume: 0.05, filterType: 'bandpass', q: 1.5 });
    }

    function playLand() {
      playTone({ type: 'sine', freq: 118, freqEnd: 52, duration: 0.09, volume: 0.12 });
      playNoise({ freq: 520, duration: 0.06, volume: 0.06, filterType: 'lowpass' });
    }

    function playClunk(intensity) {
      const nowMs = performance.now();
      if (nowMs - lastClunkAt < 65) return;
      lastClunkAt = nowMs;
      const amp = Math.max(0.4, Math.min(1.2, intensity || 0.8));
      const base = 165 + Math.random() * 35;
      playTone({ type: 'triangle', freq: base, freqEnd: base * 0.54, duration: 0.14, volume: 0.16 * amp, filterFreq: 1100 });
      playTone({ type: 'square', freq: base * 2.71, freqEnd: base * 2.1, duration: 0.08, volume: 0.055 * amp, filterFreq: 1900 });
      playNoise({ freq: 1450, freqEnd: 460, duration: 0.075, volume: 0.09 * amp, q: 2.0 });
    }

    function playTypewriter() {
      playNoise({ freq: 2900, freqEnd: 1100, duration: 0.042, volume: 0.15, filterType: 'bandpass', q: 2.8 });
      playTone({ type: 'square', freq: 860, freqEnd: 240, duration: 0.036, volume: 0.08, filterFreq: 2200 });
      playTone({ type: 'triangle', freq: 290, freqEnd: 130, duration: 0.05, volume: 0.09 });
    }

    function playGrab() {
      playTypewriter();
      playTone({ type: 'triangle', freq: 260, freqEnd: 410, duration: 0.09, volume: 0.1 });
    }

    function playDrop() {
      playClunk(0.95);
    }

    function playSwap() {
      playTypewriter();
      playTone({ type: 'triangle', freq: 330, freqEnd: 520, duration: 0.11, volume: 0.11, delay: 0.02 });
      playClunk(0.7);
    }

    function playWordActivate(isMajor) {
      const notes = isMajor ? [293.66, 369.99, 440.0, 587.33, 739.99] : [329.63, 440.0, 554.37, 659.25];
      notes.forEach(function (freq, idx) {
        playTone({
          type: 'triangle',
          freq: freq,
          duration: 0.58,
          delay: idx * 0.055,
          volume: 0.14 - idx * 0.015,
          filterFreq: 2600
        });
        playTone({
          type: 'sine',
          freq: freq * 2,
          duration: 0.42,
          delay: idx * 0.055 + 0.015,
          volume: 0.055
        });
      });
      playNoise({ freq: 2100, freqEnd: 3600, duration: 0.24, delay: 0.04, volume: 0.045, filterType: 'bandpass', q: 3.0 });
    }

    function playBonusWord() {
      playTone({ type: 'sine', freq: 523.25, duration: 0.22, volume: 0.09 });
      playTone({ type: 'sine', freq: 659.25, duration: 0.28, delay: 0.06, volume: 0.08 });
    }

    function playGateRumble() {
      playTone({ type: 'sawtooth', freq: 72, freqEnd: 46, duration: 0.62, volume: 0.14, filterFreq: 240 });
      playTone({ type: 'triangle', freq: 108, freqEnd: 74, duration: 0.56, volume: 0.1, filterFreq: 340 });
      playNoise({ freq: 320, freqEnd: 160, duration: 0.52, volume: 0.12, filterType: 'lowpass', q: 1.0 });
      playClunk(0.85);
    }

    function playBridgeForge() {
      for (let i = 0; i < 4; i++) {
        const d = i * 0.09;
        playTone({ type: 'triangle', freq: 185 + i * 52, freqEnd: 98 + i * 24, duration: 0.18, delay: d, volume: 0.13, filterFreq: 1300 });
        playNoise({ freq: 1350 + i * 240, freqEnd: 520, duration: 0.09, delay: d, volume: 0.08, q: 2.2 });
      }
      playGateRumble();
    }

    function playMonsterHiss() {
      playNoise({ freq: 1800, freqEnd: 420, duration: 0.42, volume: 0.18, filterType: 'bandpass', q: 2.4 });
      playTone({ type: 'sawtooth', freq: 116, freqEnd: 58, duration: 0.38, volume: 0.16, filterFreq: 420 });
      playTone({ type: 'sawtooth', freq: 123, freqEnd: 63, duration: 0.36, volume: 0.12, filterFreq: 380 });
    }

    function playPurify() {
      const chord = [261.63, 329.63, 392.0, 493.88, 587.33, 783.99, 1046.5];
      chord.forEach(function (freq, idx) {
        playTone({
          type: 'sine',
          freq: freq,
          duration: 0.95,
          delay: idx * 0.045,
          volume: 0.12 - idx * 0.01
        });
        playTone({
          type: 'triangle',
          freq: freq * 1.5,
          duration: 0.55,
          delay: idx * 0.045 + 0.02,
          volume: 0.045,
          filterFreq: 3000
        });
      });
      playNoise({ freq: 1600, freqEnd: 4200, duration: 0.5, volume: 0.07, filterType: 'bandpass', q: 2.0 });
    }

    function playStageClear() {
      const seq = [392.0, 493.88, 587.33, 783.99];
      seq.forEach(function (freq, idx) {
        playTone({ type: 'triangle', freq: freq, duration: 0.48, delay: idx * 0.09, volume: 0.14, filterFreq: 2600 });
        playTone({ type: 'sine', freq: freq * 2, duration: 0.36, delay: idx * 0.09, volume: 0.05 });
      });
    }

    function playVictory() {
      const seq = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
      seq.forEach(function (freq, idx) {
        playTone({ type: 'triangle', freq: freq, duration: 0.85, delay: idx * 0.08, volume: 0.13, filterFreq: 3200 });
        playTone({ type: 'sine', freq: freq * 0.5, duration: 0.9, delay: idx * 0.08, volume: 0.08 });
      });
    }

    return {
      unlock: unlock,
      setMuted: setMuted,
      toggleMute: toggleMute,
      isMuted: isMuted,
      playStep: playStep,
      playJump: playJump,
      playLand: playLand,
      playClunk: playClunk,
      playTypewriter: playTypewriter,
      playGrab: playGrab,
      playDrop: playDrop,
      playSwap: playSwap,
      playWordActivate: playWordActivate,
      playBonusWord: playBonusWord,
      playGateRumble: playGateRumble,
      playBridgeForge: playBridgeForge,
      playMonsterHiss: playMonsterHiss,
      playPurify: playPurify,
      playStageClear: playStageClear,
      playVictory: playVictory
    };
  }

  global.TypomanAudio = { create: createTypomanAudio };
})(window);
