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
  // ---------------------------------------------------------------- música (chiptune original)
  const midi = (n) => {
    const m = /^([A-G])([#b]?)(-?\d)$/.exec(n); if (!m) return null;
    const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    return 12 * (+m[3] + 1) + base;
  };
  const hz = (mn) => 440 * Math.pow(2, (mn - 69) / 12);
  const chordTones = (c) => {
    const m = /^([A-G][#b]?)(m|dim)?$/.exec(c);
    const r = midi(m[1] + '3');
    return m[2] === 'm' ? [r, r + 3, r + 7] : m[2] === 'dim' ? [r, r + 3, r + 6] : [r, r + 4, r + 7];
  };
  const L = (str) => str.trim().split(/\s*\|\s*/).map(b => b.split(/\s+/));
  const TRACKS = {
    menu: { bpm: 112, chords: ['F', 'Dm', 'Bb', 'C', 'F', 'Dm', 'Bb', 'C'], drums: 'soft',
      lead: L(`A4 . C5 . F5 . E5 C5 | D5 . F5 . A5 . F5 . | D5 . Bb4 . F4 . Bb4 D5 | C5 . E5 . G5 - - . |
               A5 . G5 F5 C5 . F5 . | A5 . G5 F5 D5 . F5 . | Bb5 . A5 G5 F5 . D5 . | E5 . G5 . C6 - - .`) },
    stage0: { bpm: 140, chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'E'], drums: 'rock',
      lead: L(`A4 . C5 E5 D5 C5 B4 C5 | A4 . F4 A4 C5 . A4 . | G4 . C5 E5 G5 . E5 C5 | D5 . B4 G4 B4 D5 G5 . |
               A5 . E5 . C5 . A4 C5 | F5 . C5 A4 F5 E5 D5 C5 | B4 . D5 G5 F5 . D5 B4 | G#4 . B4 E5 G#5 - - .`) },
    stage1: { bpm: 128, chords: ['C', 'Am', 'F', 'G', 'C', 'Am', 'Dm', 'G'], drums: 'pop',
      lead: L(`E5 . G5 . C6 . G5 E5 | A5 . E5 . C5 . E5 . | F5 . A5 . C6 . A5 F5 | G5 . F5 E5 D5 . B4 . |
               C5 E5 G5 C6 B5 G5 E5 C5 | A4 C5 E5 A5 G5 E5 C5 . | D5 F5 A5 D6 C6 A5 F5 D5 | B4 D5 G5 . G5 - - .`) },
    stage2: { bpm: 156, chords: ['Em', 'C', 'D', 'Bm', 'Em', 'C', 'D', 'B'], drums: 'rock',
      lead: L(`E5 E5 . G5 . B5 . G5 | E5 . C5 . G4 . C5 E5 | F#5 F#5 . A5 . D6 . A5 | F#5 . D5 . B4 . D5 F#5 |
               G5 . F#5 . E5 . B4 . | C5 . E5 . G5 . E5 C5 | D5 . F#5 . A5 G5 F#5 D5 | D#5 . F#5 . B5 - - .`) },
    stage3: { bpm: 120, chords: ['Dm', 'G', 'Dm', 'G', 'Bb', 'C', 'Dm', 'A'], drums: 'pop',
      lead: L(`D5 . . F5 . G5 A5 . | B4 . D5 . G5 F5 D5 . | D5 . . F5 . A5 C6 . | B5 A5 G5 . D5 . G5 . |
               F5 . D5 . Bb4 . D5 F5 | G5 . E5 . C5 . E5 G5 | A5 G5 F5 E5 D5 . A4 . | C#5 . E5 . A5 - - .`) },
    stage4: { bpm: 116, chords: ['Bm', 'G', 'D', 'A', 'Bm', 'G', 'Em', 'F#'], drums: 'soft',
      lead: L(`B5 . F#5 . D5 . F#5 B5 | G5 . D5 . B4 . D5 G5 | A5 . F#5 . D5 . A4 D5 | C#5 . E5 . A5 . E5 . |
               D6 . B5 . F#5 . B5 D6 | B5 . G5 . D5 . G5 B5 | G5 F#5 E5 . B4 . E5 G5 | A#5 . F#5 . C#5 - - .`) },
    // píer: música de marinheiro, alegre e saltitante
    stage5: { bpm: 132, chords: ['G', 'C', 'G', 'D', 'G', 'C', 'D', 'G'], drums: 'pop',
      lead: L(`D5 . G5 G5 . B5 . G5 | E5 . C5 . E5 G5 C6 . | B5 . G5 . D5 . G5 B5 | A5 . F#5 . D5 . A5 . |
               B5 . D6 . B5 . G5 . | C6 . E5 . G5 . C6 . | A5 G5 F#5 E5 D5 . F#5 A5 | G5 . D5 . G5 - - .`) },
    power: { bpm: 172, chords: ['Cm', 'Bdim', 'Cm', 'Bdim'], drums: 'fast',
      lead: L(`C5 Eb5 F#5 Eb5 C5 Eb5 F#5 A5 | B4 D5 F5 D5 B4 D5 F5 G#5 | C5 Eb5 G5 C6 G5 Eb5 C5 Eb5 | B4 D5 F5 G#5 F5 D5 B4 D5`) },
  };
  let mGain = null, noiseBuf = null, curTrack = null, mTimer = null, mStep = 0, mNext = 0;
  function note(freq, t, dur, type, vol, dest) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.setValueAtTime(vol, t + Math.max(0.01, dur - 0.04)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(t, dur, vol, hp) {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = hp;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(mGain); src.start(t); src.stop(t + dur + 0.02);
  }
  function kick(t, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    o.connect(g); g.connect(mGain); o.start(t); o.stop(t + 0.17);
  }
  function scheduleStep(tr, step, t) {
    const s16 = step % 16, bar = Math.floor(step / 16), e8 = 60 / tr.bpm / 2;
    const tones = chordTones(tr.chords[bar % tr.chords.length]);
    // melodia (colcheias, '-' segura a nota)
    if (s16 % 2 === 0) {
      const row = tr.lead[bar % tr.lead.length], i = s16 / 2, tok = row[i];
      const mn = midi(tok);
      if (mn != null) {
        let len = 1; while (row[i + len] === '-') len++;
        note(hz(mn), t, e8 * len * 0.92, 'square', 0.055, mGain);
        note(hz(mn) * 1.004, t, e8 * len * 0.92, 'square', 0.02, mGain); // leve "chorus"
      }
      // baixo
      const bn = tones[0] - 12 + (s16 % 4 === 2 ? 12 : 0);
      note(hz(bn), t, e8 * 0.85, 'triangle', 0.16, mGain);
    }
    // arpejo bem baixinho
    note(hz(tones[s16 % 3] + 12 + (s16 >= 8 ? 12 : 0)), t, e8 * 0.4, 'square', 0.012, mGain);
    // bateria
    const d = tr.drums;
    if (d === 'soft') { if (s16 % 8 === 0) kick(t, 0.18); if (s16 % 4 === 2) noise(t, 0.03, 0.025, 7000); }
    else {
      if (s16 % 4 === 0 || (d === 'rock' && s16 === 10) || (d === 'fast' && s16 % 2 === 0)) kick(t, d === 'fast' ? 0.14 : 0.22);
      if (s16 === 4 || s16 === 12) noise(t, 0.12, 0.09, 1500);
      if (s16 % 2 === 1 || d === 'fast') noise(t, 0.03, 0.035, 8000);
    }
  }
  function playMusic(id) {
    if (id === curTrack) return;
    stopMusic();
    if (!id || muted || !ensure()) return;
    if (!mGain) { mGain = ctx.createGain(); mGain.gain.value = 0.55; mGain.connect(master); }
    curTrack = id; mStep = 0; mNext = ctx.currentTime + 0.08;
    const tr = TRACKS[id], total = tr.lead.length * 16;
    mTimer = setInterval(() => {
      if (ctx.state !== 'running') { mNext = ctx.currentTime + 0.08; return; }
      while (mNext < ctx.currentTime + 0.18) {
        scheduleStep(tr, mStep, mNext);
        mNext += 60 / tr.bpm / 4; mStep = (mStep + 1) % total;
      }
    }, 25);
  }
  function stopMusic() {
    if (mTimer) clearInterval(mTimer); mTimer = null; curTrack = null;
    if (mGain) { // corta o que já estava agendado
      const old = mGain; old.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      setTimeout(() => { try { old.disconnect(); } catch (e) {} }, 300);
      mGain = null;
    }
  }

  return {
    unlock: ensure,
    music: playMusic, stopMusic,
    get track() { return curTrack; },
    toggleMute() { muted = !muted; if (muted) { this.stopSiren(); stopMusic(); } return muted; },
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
