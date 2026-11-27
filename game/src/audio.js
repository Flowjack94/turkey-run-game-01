// Tiny synthesized sound effects (WebAudio oscillators, no audio files, no network). The
// context is created lazily on the first user gesture; until then every call is a silent no-op,
// so the deterministic screenshot scenes stay silent too.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context !== null) return context;
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      context = null;
    }
    return context;
  }

  /** Call from the first gesture so later sounds are allowed to play. */
  function unlock() {
    const ctx = ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = 0) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    try {
      const t0 = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      amp.gain.setValueAtTime(gain, t0);
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(amp).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    unlock,
    /** A short hop blip. */
    jump() {
      tone(280, 0.14, 'square', 0.05, 0, 620);
    },
    /** Two bright notes for a corn cob. */
    corn() {
      tone(880, 0.09, 'sine', 0.07);
      tone(1318, 0.12, 'sine', 0.06, 0.07);
    },
    /** A low thud for a hit. */
    hit() {
      tone(160, 0.22, 'sawtooth', 0.09, 0, 60);
    },
    /** A little fanfare for escaping. */
    win() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'triangle', 0.08, i * 0.11));
    },
    /** A descending groan for being caught. */
    caught() {
      tone(220, 0.3, 'sawtooth', 0.07, 0, 110);
      tone(147, 0.4, 'sawtooth', 0.06, 0.18, 73);
    },
    setMuted(value) {
      muted = value;
    },
  };
}
