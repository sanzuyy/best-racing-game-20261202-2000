// Mirage GP — synthesized sound. No audio files: every sound is a WebAudio
// oscillator or filtered noise built at runtime. The engine hum follows speed,
// skids hiss, the countdown beeps, and crossing the line chimes.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let skidSrc = null;
  let skidGain = null;
  let enabled = true;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      skidSrc = ctx.createBufferSource();
      skidSrc.buffer = buffer;
      skidSrc.loop = true;
      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 1100;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skidSrc.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(ctx.destination);
      skidSrc.start();
      return true;
    } catch {
      return false;
    }
  }

  function beep(freq, dur, vol, when = 0) {
    if (!ensure() || !enabled) return;
    try {
      const t = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    } catch {
      // Sound is garnish: a failure here must never stop the game.
    }
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    engine(speedNorm, drifting) {
      if (!ensure() || !enabled) return;
      try {
        engineOsc.frequency.value = 55 + speedNorm * 165;
        engineGain.gain.value = 0.028 + speedNorm * 0.05;
        skidGain.gain.value = drifting ? 0.05 : 0;
      } catch {
        // Ignore audio glitches.
      }
    },
    countdown(final) {
      beep(final ? 880 : 440, final ? 0.5 : 0.18, 0.16);
    },
    chime() {
      beep(660, 0.14, 0.14);
      beep(880, 0.2, 0.14, 0.12);
    },
    thud() {
      beep(110, 0.12, 0.2);
    },
    toggle() {
      enabled = !enabled;
      if (!enabled && ctx) {
        engineGain.gain.value = 0;
        skidGain.gain.value = 0;
      }
      return enabled;
    },
  };
}
