/* Leo's Fortune: Gold Trail — Procedural Web Audio Synthesizer */
(function (global) {
  'use strict';

  var PENTATONIC_HZ = [
    523.25, // C5
    587.33, // D5
    659.25, // E5
    783.99, // G5
    880.00, // A5
    1046.50, // C6
    1174.66, // D6
    1318.51, // E6
    1567.98  // G6
  ];

  function createAudioEngine() {
    var ctx = null;
    var masterGain = null;
    var noiseBuffer = null;
    var muted = false;
    var rollGain = null;
    var rollFilter = null;
    var rollStarted = false;
    var gearTickAccum = 0;
    var updraftCooldown = 0;

    function ensureContext() {
      if (muted) return null;
      if (!ctx) {
        var AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        try {
          ctx = new AudioCtx();
          masterGain = ctx.createGain();
          masterGain.gain.value = 0.42;
          masterGain.connect(ctx.destination);
          noiseBuffer = buildNoiseBuffer(ctx);
        } catch (_) {
          ctx = null;
          return null;
        }
      }
      if (ctx.state === 'suspended') {
        try {
          ctx.resume();
        } catch (_) {
          // Ignore resume rejection prior to user gesture
        }
      }
      return ctx;
    }

    function buildNoiseBuffer(audioCtx) {
      var sampleRate = audioCtx.sampleRate || 44100;
      var length = Math.floor(sampleRate * 1.0);
      var buffer = audioCtx.createBuffer(1, length, sampleRate);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    function ensureRollLoop(audioCtx) {
      if (rollStarted || !noiseBuffer || !masterGain) return;
      try {
        var src = audioCtx.createBufferSource();
        src.buffer = noiseBuffer;
        src.loop = true;

        var filter = audioCtx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 180;
        filter.Q.value = 1.6;

        var gain = audioCtx.createGain();
        gain.gain.value = 0.0001;

        src.connect(filter);
        filter.connect(gain);
        gain.connect(masterGain);
        src.start();

        rollFilter = filter;
        rollGain = gain;
        rollStarted = true;
      } catch (_) {
        rollStarted = false;
      }
    }

    function unlock() {
      var audioCtx = ensureContext();
      if (audioCtx && audioCtx.state === 'suspended') {
        try {
          audioCtx.resume();
        } catch (_) {}
      }
    }

    function setMuted(nextMuted) {
      muted = !!nextMuted;
      if (masterGain && ctx) {
        try {
          masterGain.gain.setTargetAtTime(muted ? 0.0001 : 0.42, ctx.currentTime, 0.02);
        } catch (_) {}
      }
      return muted;
    }

    function toggleMute() {
      return setMuted(!muted);
    }

    function isMuted() {
      return muted;
    }

    function playInflate() {
      var audioCtx = ensureContext();
      if (!audioCtx || !masterGain) return;
      var now = audioCtx.currentTime;

      // Plush airy puff noise sweep
      if (noiseBuffer) {
        var nSrc = audioCtx.createBufferSource();
        nSrc.buffer = noiseBuffer;
        var bp = audioCtx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(420, now);
        bp.frequency.exponentialRampToValueAtTime(1450, now + 0.16);
        bp.Q.value = 2.2;

        var nGain = audioCtx.createGain();
        nGain.gain.setValueAtTime(0.001, now);
        nGain.gain.linearRampToValueAtTime(0.24, now + 0.025);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

        nSrc.connect(bp);
        bp.connect(nGain);
        nGain.connect(masterGain);
        nSrc.start(now);
        nSrc.stop(now + 0.24);
      }

      // Soft buoyant upward body tone
      var osc = audioCtx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(185, now);
      osc.frequency.exponentialRampToValueAtTime(410, now + 0.16);

      var oGain = audioCtx.createGain();
      oGain.gain.setValueAtTime(0.001, now);
      oGain.gain.linearRampToValueAtTime(0.18, now + 0.02);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

      osc.connect(oGain);
      oGain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.22);
    }

    function playHeavyDrop() {
      var audioCtx = ensureContext();
      if (!audioCtx || !masterGain) return;
      var now = audioCtx.currentTime;

      var osc = audioCtx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(72, now + 0.17);

      var gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.2);
    }

    function playHeavyImpact(strength) {
      var audioCtx = ensureContext();
      if (!audioCtx || !masterGain) return;
      var now = audioCtx.currentTime;
      var intensity = Math.max(0.35, Math.min(1.2, strength || 0.8));

      // Sub punch thud
      var osc = audioCtx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(125 * intensity, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.18);

      var gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.36 * intensity, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.22);

      // Woody / earthy impact burst
      if (noiseBuffer) {
        var nSrc = audioCtx.createBufferSource();
        nSrc.buffer = noiseBuffer;
        var lp = audioCtx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(420, now);
        lp.frequency.exponentialRampToValueAtTime(90, now + 0.14);

        var nGain = audioCtx.createGain();
        nGain.gain.setValueAtTime(0.26 * intensity, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

        nSrc.connect(lp);
        lp.connect(nGain);
        nGain.connect(masterGain);
        nSrc.start(now);
        nSrc.stop(now + 0.18);
      }
    }

    function playCoin(combo) {
      var audioCtx = ensureContext();
      if (!audioCtx || !masterGain) return;
      var now = audioCtx.currentTime;
      var idx = Math.max(0, Math.min(PENTATONIC_HZ.length - 1, (combo || 1) - 1));
      var baseFreq = PENTATONIC_HZ[idx];

      // Fundamental metallic chime
      var osc1 = audioCtx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(baseFreq, now);
      osc1.frequency.exponentialRampToValueAtTime(baseFreq * 1.008, now + 0.08);

      // Metallic bell overtone (~2.756x harmonic)
      var osc2 = audioCtx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(baseFreq * 2.5, now);

      // Sparkle shimmer fifth
      var osc3 = audioCtx.createOscillator();
      osc3.type = 'sine';
      osc3.frequency.setValueAtTime(baseFreq * 1.5, now + 0.045);

      var g1 = audioCtx.createGain();
      g1.gain.setValueAtTime(0.001, now);
      g1.gain.linearRampToValueAtTime(0.24, now + 0.008);
      g1.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

      var g2 = audioCtx.createGain();
      g2.gain.setValueAtTime(0.001, now);
      g2.gain.linearRampToValueAtTime(0.09, now + 0.005);
      g2.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      var g3 = audioCtx.createGain();
      g3.gain.setValueAtTime(0.001, now + 0.045);
      g3.gain.linearRampToValueAtTime(0.14, now + 0.058);
      g3.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

      osc1.connect(g1); g1.connect(masterGain);
      osc2.connect(g2); g2.connect(masterGain);
      osc3.connect(g3); g3.connect(masterGain);

      osc1.start(now); osc1.stop(now + 0.38);
      osc2.start(now); osc2.stop(now + 0.18);
      osc3.start(now + 0.045); osc3.stop(now + 0.36);
    }

    function playPressurePlate() {
      var audioCtx = ensureContext();
      if (!audioCtx || !masterGain) return;
      var now = audioCtx.currentTime;

      // Brass mechanism CLUNK
      var osc = audioCtx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(170, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.16);

      var lp = audioCtx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 650;

      var gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      osc.connect(lp); lp.connect(gain); gain.connect(masterGain);
      osc.start(now); osc.stop(now + 0.24);

      // Pneumatic steam release & gate slide
      if (noiseBuffer) {
        var steam = audioCtx.createBufferSource();
        steam.buffer = noiseBuffer;
        var hp = audioCtx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.setValueAtTime(1600, now + 0.06);
        hp.frequency.exponentialRampToValueAtTime(520, now + 0.48);
        hp.Q.value = 1.4;

        var sGain = audioCtx.createGain();
        sGain.gain.setValueAtTime(0.001, now + 0.05);
        sGain.gain.linearRampToValueAtTime(0.2, now + 0.12);
        sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);

        steam.connect(hp); hp.connect(sGain); sGain.connect(masterGain);
        steam.start(now + 0.05); steam.stop(now + 0.55);
      }
    }

    function playPlankBreak() {
      var audioCtx = ensureContext();
      if (!audioCtx || !masterGain) return;
      var now = audioCtx.currentTime;

      for (var i = 0; i < 3; i++) {
        var t = now + i * 0.032;
        if (noiseBuffer) {
          var nSrc = audioCtx.createBufferSource();
          nSrc.buffer = noiseBuffer;
          var bp = audioCtx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 580 + i * 240;
          bp.Q.value = 2.6;

          var g = audioCtx.createGain();
          g.gain.setValueAtTime(0.3 - i * 0.06, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);

          nSrc.connect(bp); bp.connect(g); g.connect(masterGain);
          nSrc.start(t); nSrc.stop(t + 0.12);
        }
      }
    }

    function playCheckpoint() {
      var audioCtx = ensureContext();
      if (!audioCtx || !masterGain) return;
      var now = audioCtx.currentTime;
      var notes = [392.0, 493.88, 587.33, 783.99];
      for (var i = 0; i < notes.length; i++) {
        var t = now + i * 0.065;
        var osc = audioCtx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(notes[i], t);

        var gain = audioCtx.createGain();
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.16, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);

        osc.connect(gain); gain.connect(masterGain);
        osc.start(t); osc.stop(t + 0.45);
      }
    }

    function playHurt() {
      var audioCtx = ensureContext();
      if (!audioCtx || !masterGain) return;
      var now = audioCtx.currentTime;

      var osc = audioCtx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.28);

      var lp = audioCtx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 800;

      var gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

      osc.connect(lp); lp.connect(gain); gain.connect(masterGain);
      osc.start(now); osc.stop(now + 0.32);
    }

    function playStageClear(isFinalVictory) {
      var audioCtx = ensureContext();
      if (!audioCtx || !masterGain) return;
      var now = audioCtx.currentTime;
      var chord = isFinalVictory
        ? [523.25, 659.25, 783.99, 1046.5, 1174.66, 1318.51, 1567.98]
        : [440.0, 554.37, 659.25, 880.0, 1108.73];

      for (var i = 0; i < chord.length; i++) {
        var t = now + i * 0.085;
        var osc = audioCtx.createOscillator();
        osc.type = i % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(chord[i], t);

        var gain = audioCtx.createGain();
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.2, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);

        osc.connect(gain); gain.connect(masterGain);
        osc.start(t); osc.stop(t + 0.68);
      }
    }

    function playGearTick(volume) {
      var audioCtx = ensureContext();
      if (!audioCtx || !masterGain) return;
      var now = audioCtx.currentTime;

      var osc = audioCtx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.025);

      var bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 950;
      bp.Q.value = 3.0;

      var gain = audioCtx.createGain();
      gain.gain.setValueAtTime(Math.min(0.06, (volume || 0.03)), now);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.032);

      osc.connect(bp); bp.connect(gain); gain.connect(masterGain);
      osc.start(now); osc.stop(now + 0.035);
    }

    function playUpdraftPulse() {
      var audioCtx = ensureContext();
      if (!audioCtx || !masterGain || !noiseBuffer) return;
      var now = audioCtx.currentTime;

      var nSrc = audioCtx.createBufferSource();
      nSrc.buffer = noiseBuffer;
      var bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(520, now);
      bp.frequency.exponentialRampToValueAtTime(1180, now + 0.24);
      bp.Q.value = 1.8;

      var gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      nSrc.connect(bp); bp.connect(gain); gain.connect(masterGain);
      nSrc.start(now); nSrc.stop(now + 0.3);
    }

    function updateMotionAudio(dt, speedRatio, onTrack, nearGearFactor, inUpdraft) {
      if (muted || !ctx || ctx.state !== 'running') return;
      ensureRollLoop(ctx);
      if (rollGain && rollFilter) {
        var targetGain = onTrack && speedRatio > 0.08 ? Math.min(0.095, speedRatio * 0.085) : 0.0001;
        var targetFreq = 120 + speedRatio * 340;
        try {
          rollGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.05);
          rollFilter.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.05);
        } catch (_) {}
      }

      if (nearGearFactor > 0.12) {
        gearTickAccum += dt * (2.6 + nearGearFactor * 2.2);
        if (gearTickAccum >= 1) {
          gearTickAccum -= 1;
          playGearTick(0.025 + nearGearFactor * 0.03);
        }
      }

      if (updraftCooldown > 0) updraftCooldown -= dt;
      if (inUpdraft && updraftCooldown <= 0) {
        updraftCooldown = 0.34;
        playUpdraftPulse();
      }
    }

    function silenceLoop() {
      if (rollGain && ctx) {
        try {
          rollGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04);
        } catch (_) {}
      }
    }

    return {
      unlock: unlock,
      setMuted: setMuted,
      toggleMute: toggleMute,
      isMuted: isMuted,
      playInflate: playInflate,
      playHeavyDrop: playHeavyDrop,
      playHeavyImpact: playHeavyImpact,
      playCoin: playCoin,
      playPressurePlate: playPressurePlate,
      playPlankBreak: playPlankBreak,
      playCheckpoint: playCheckpoint,
      playHurt: playHurt,
      playStageClear: playStageClear,
      updateMotionAudio: updateMotionAudio,
      silenceLoop: silenceLoop
    };
  }

  global.LeosAudio = {
    create: createAudioEngine
  };
})(window);
