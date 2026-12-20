// Sons sintetizados (WebAudio) — tudo original, sem arquivos externos
const Sfx = (() => {
  let ctx = null, master = null, muted = false;
  let siren = null, wakaFlip = false, lastWaka = 0;
  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain(); master.gain.value = 0.35; master.connect(ctx.destination);
      } catch (e) { return null; }
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type = 'square', vol = 0.3, slideTo = null, delay = 0) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function melody(notes, step = 0.12, type = 'square', vol = 0.18) {
    notes.forEach((n, i) => { if (n) tone(n, step * 0.9, type, vol, null, i * step); });
  }
  const N = (s) => 440 * Math.pow(2, (s - 9) / 12); // semitons a partir de C4=0
  return {
    unlock: ensure,
    toggleMute() { muted = !muted; if (muted) this.stopSiren(); return muted; },
    get muted() { return muted; },
    waka() {
      const now = performance.now();
      if (now - lastWaka < 90) return; lastWaka = now;
      wakaFlip = !wakaFlip;
      tone(wakaFlip ? 380 : 260, 0.08, 'triangle', 0.22, wakaFlip ? 260 : 380);
    },
    power() { tone(200, 0.35, 'sawtooth', 0.15, 800); },
    eatGhost() { tone(300, 0.3, 'square', 0.2, 1400); },
    fruit() { melody([N(12), N(16), N(19), N(24)], 0.06, 'triangle', 0.22); },
    caught() { tone(900, 0.9, 'sawtooth', 0.2, 80); tone(600, 0.9, 'square', 0.08, 60, 0.1); },
    swap() { melody([N(7), N(12), N(7), N(14)], 0.1, 'triangle', 0.2); },
    start() { melody([N(0), N(7), N(12), N(7), N(4), N(9), N(16), N(9), N(5), N(12), N(17), N(19), N(24)], 0.11, 'square', 0.12); },
    clear() { melody([N(12), N(16), N(19), N(24), N(19), N(24), N(28)], 0.09, 'triangle', 0.2); },
    win() { melody([N(12), N(12), N(19), N(19), N(21), N(21), N(19), 0, N(17), N(16), N(14), N(24)], 0.13, 'square', 0.14); },
    life() { melody([N(19), N(24), N(28), N(31)], 0.07, 'triangle', 0.2); },
    click() { tone(660, 0.05, 'triangle', 0.15); },
    sirenOn(fright) {
      if (muted || !ensure()) return;
      if (!siren) {
        const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
        o.type = 'triangle'; g.gain.value = 0.0;
        lfo.frequency.value = 3; lg.gain.value = 60;
        lfo.connect(lg); lg.connect(o.frequency);
        o.connect(g); g.connect(master); o.start(); lfo.start();
        siren = { o, g, lfo, fright: null };
      }
      if (siren.fright !== fright) {
        siren.fright = fright;
        siren.o.frequency.setTargetAtTime(fright ? 180 : 420, ctx.currentTime, 0.05);
        siren.lfo.frequency.setTargetAtTime(fright ? 9 : 3, ctx.currentTime, 0.05);
        siren.g.gain.setTargetAtTime(fright ? 0.07 : 0.035, ctx.currentTime, 0.05);
      }
    },
    stopSiren() {
      if (siren) { try { siren.o.stop(); siren.lfo.stop(); } catch (e) {} siren = null; }
    },
  };
})();
