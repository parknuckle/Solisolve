/* SoliSolve — light sound effects, synthesized with Web Audio (no audio files).
 * Browsers only allow sound after the player touches the page, so the audio
 * context is unlocked on the first tap/click. Every call fails silently.
 */
(function (root) {
  let ctx = null, master = null, noise = null, enabled = true;
  const VOLUME = 0.55;

  function unlock() {
    try {
      if (!ctx) {
        const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
        ctx = new AC();
        master = ctx.createGain(); master.gain.value = VOLUME; master.connect(ctx.destination);
        const len = ctx.sampleRate; noise = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    } catch (e) { ctx = null; }
  }
  const ready = () => enabled && ctx && ctx.state === 'running';

  /** Short filtered noise burst — the "paper" part of card sounds. */
  function burst(t, dur, freq, q, vol, sweepTo, type) {
    const src = ctx.createBufferSource(); src.buffer = noise;
    const f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  }
  /** Soft tone — thumps and chimes. */
  function tone(t, freq, dur, vol, type, glideTo) {
    const o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  const NOTE = { C5: 523.25, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, D6: 1174.66, E6: 1318.51, G6: 1567.98, C7: 2093, G4: 392, D4: 293.66 };

  const SOUNDS = {
    place(t) { burst(t, 0.035, 2600, 1.2, 0.45); tone(t, 190, 0.05, 0.18, 'sine', 120); },                 // click into place
    foundation(t) { burst(t, 0.03, 3000, 1.2, 0.4); tone(t + 0.01, NOTE.E6, 0.18, 0.05, 'sine'); },       // click + tiny sparkle
    draw(t) { burst(t, 0.08, 1400, 0.8, 0.25, 4200, 'bandpass'); },                                        // card slide
    flip(t) { burst(t, 0.06, 1800, 1, 0.3, 5000); },                                                       // flick
    recycle(t) { for (let i = 0; i < 5; i++) burst(t + i * 0.035, 0.04, 2200 + i * 150, 1, 0.22); },       // stock gathered back
    shuffle(t) {                                                                                           // riffle shuffle
      let x = t; for (let i = 0; i < 16; i++) { burst(x, 0.03, 2000 + Math.random() * 1600, 1.1, 0.16 + Math.random() * 0.12); x += 0.022 + Math.random() * 0.03; }
      burst(x + 0.05, 0.06, 900, 0.7, 0.3); tone(x + 0.05, 150, 0.07, 0.15);                               // squared-up deck
    },
    deal(t) { for (let i = 0; i < 4; i++) burst(t + i * 0.09, 0.05, 2400, 1, 0.22, 4500); },
    thud(t) { tone(t, 130, 0.09, 0.14, 'sine', 90); },                                                     // move not allowed
    tile(t) { tone(t, NOTE.C7, 0.25, 0.05, 'sine'); tone(t, NOTE.G6, 0.3, 0.04, 'triangle'); },
    reward(t) { [NOTE.C6, NOTE.E6, NOTE.G6].forEach((f, i) => tone(t + i * 0.08, f, 0.45, 0.09, 'triangle')); tone(t + 0.24, NOTE.C7, 0.6, 0.05, 'sine'); },
    miss(t) { tone(t, NOTE.G4, 0.22, 0.08, 'triangle'); tone(t + 0.14, NOTE.D4, 0.32, 0.08, 'triangle'); },
    win(t) { [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6, NOTE.E6].forEach((f, i) => tone(t + i * 0.07, f, 0.5, 0.08, 'triangle')); },
    fanfare(t) {
      [NOTE.C5, NOTE.E5, NOTE.G5].forEach((f, i) => tone(t + i * 0.12, f, 0.3, 0.09, 'triangle'));
      [NOTE.C6, NOTE.E6, NOTE.G6].forEach(f => tone(t + 0.4, f, 1.2, 0.07, 'triangle'));
      [NOTE.C7, NOTE.G6, NOTE.E6, NOTE.C7].forEach((f, i) => tone(t + 0.5 + i * 0.09, f, 0.3, 0.03, 'sine'));
    },
  };

  function play(name, delay) {
    if (!ready() || !SOUNDS[name]) return;
    try { SOUNDS[name](ctx.currentTime + (delay || 0) + 0.005); } catch (e) {}
  }

  root.addEventListener && ['pointerdown', 'keydown', 'touchend'].forEach(ev => root.addEventListener(ev, unlock, { capture: true, passive: true }));
  root.Sound = { play, unlock, setEnabled: v => { enabled = !!v; }, get enabled() { return enabled; } };
})(typeof window !== 'undefined' ? window : globalThis);
