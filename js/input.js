// Entrada: teclados (vários jogadores no mesmo teclado), controles e toque
const Input = (() => {
  const KEYSETS = {
    arrows: { ArrowUp: 1, ArrowDown: 2, ArrowLeft: 3, ArrowRight: 4 },
    wasd: { KeyW: 1, KeyS: 2, KeyA: 3, KeyD: 4 },
    ijkl: { KeyI: 1, KeyK: 2, KeyJ: 3, KeyL: 4 },
    numpad: { Numpad8: 1, Numpad5: 2, Numpad2: 2, Numpad4: 3, Numpad6: 4 },
  };
  const DEVICES = [
    { id: 'kb:main', label: 'Teclado: Setas + WASD' },
    { id: 'kb:arrows', label: 'Teclado: Setas' },
    { id: 'kb:wasd', label: 'Teclado: WASD' },
    { id: 'kb:ijkl', label: 'Teclado: IJKL' },
    { id: 'kb:numpad', label: 'Teclado: Numpad 8456' },
    { id: 'gp:0', label: 'Controle 1' },
    { id: 'gp:1', label: 'Controle 2' },
    { id: 'gp:2', label: 'Controle 3' },
    { id: 'gp:3', label: 'Controle 4' },
  ];
  // pilha de teclas pressionadas por conjunto (a última vence)
  const stacks = { arrows: [], wasd: [], ijkl: [], numpad: [] };
  let touchDir = 0;
  const hasTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  let touchMode = hasTouch;
  const listeners = [];

  window.addEventListener('keydown', (e) => {
    // digitando no chat/campos de texto: não move o personagem
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'checkbox') { listeners.forEach(f => f(e)); return; }
    for (const set in KEYSETS) {
      const d = KEYSETS[set][e.code];
      if (d) {
        const st = stacks[set];
        const i = st.indexOf(d); if (i >= 0) st.splice(i, 1);
        st.push(d);
        if (!e.target || !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) e.preventDefault();
      }
    }
    listeners.forEach(f => f(e));
  });
  window.addEventListener('keyup', (e) => {
    for (const set in KEYSETS) {
      const d = KEYSETS[set][e.code];
      if (d) { const st = stacks[set]; const i = st.indexOf(d); if (i >= 0) st.splice(i, 1); }
    }
  });
  window.addEventListener('blur', () => { for (const s in stacks) stacks[s].length = 0; held.clear(); });
  // teclas de pulo (Comilão Mania)
  const held = new Set(), pressT = {};
  const JUMPKEYS = {
    arrows: ['Enter', 'ShiftRight', 'ControlRight', 'Slash'],
    wasd: ['Space', 'ShiftLeft', 'KeyQ', 'KeyE'],
    ijkl: ['KeyU', 'KeyO', 'KeyH'],
    numpad: ['Numpad0', 'NumpadEnter'],
  };
  window.addEventListener('keydown', (e) => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    held.add(e.code); if (!e.repeat) pressT[e.code] = performance.now();
    if (jumpOn && (e.code === 'Space' || e.code === 'Enter')) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));

  function kb(set) { const st = stacks[set]; return st.length ? st[st.length - 1] : 0; }
  function gp(i) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const p = pads && pads[i];
    if (!p) return 0;
    const b = (n) => p.buttons[n] && p.buttons[n].pressed;
    if (b(12)) return 1; if (b(13)) return 2; if (b(14)) return 3; if (b(15)) return 4;
    const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    if (Math.max(Math.abs(ax), Math.abs(ay)) > 0.5) {
      if (Math.abs(ax) > Math.abs(ay)) return ax < 0 ? 3 : 4;
      return ay < 0 ? 1 : 2;
    }
    return 0;
  }
  function gpButton(i, n) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const p = pads && pads[i];
    return !!(p && p.buttons[n] && p.buttons[n].pressed);
  }

  let jumpOn = false, tapT = -1;
  const kbJump = (set) => { const now = performance.now(); return JUMPKEYS[set].some(c => held.has(c) || now - (pressT[c] || -1e9) < 120); };
  const gpJump = (i) => gpButton(i, 0) || gpButton(i, 1) || gpButton(i, 2) || gpButton(i, 3);
  const tapJump = () => performance.now() - tapT < 160;
  // botão de pulo segurado? (quem chama detecta o apertar)
  function jump(dev) {
    if (!dev) return false;
    if (dev === 'kb:main') return kbJump('arrows') || kbJump('wasd');
    if (dev.startsWith('kb:')) return kbJump(dev.slice(3));
    if (dev.startsWith('gp:')) return gpJump(+dev.slice(3));
    if (dev === 'touch') return tapJump();
    if (dev === 'any') return kbJump('arrows') || kbJump('wasd') || gpJump(0) || tapJump();
    return false;
  }
  function read(dev) {
    if (!dev) return 0;
    if (dev === 'kb:main') return kb('arrows') || kb('wasd');
    if (dev.startsWith('kb:')) return kb(dev.slice(3));
    if (dev.startsWith('gp:')) return gp(+dev.slice(3));
    if (dev === 'touch') return touchDir;
    if (dev === 'any') return kb('arrows') || kb('wasd') || gp(0) || touchDir;
    return 0;
  }

  // --- toque: deslizar o dedo em qualquer lugar da tela muda a direção (só durante o jogo)
  let swipeOn = false;
  function setupTouch(el) {
    let sx = 0, sy = 0, active = false, t0 = 0, moved = false;
    const skip = (t) => t && t.closest && t.closest('button, select, input, textarea, a, label, #dpad, .screen.on');
    el.addEventListener('touchstart', (e) => {
      if (!swipeOn || skip(e.target)) { active = false; return; }
      const t = e.changedTouches[0]; sx = t.clientX; sy = t.clientY; active = true; t0 = performance.now(); moved = false;
    }, { passive: true });
    el.addEventListener('touchmove', (e) => {
      if (!active) return;
      const t = e.changedTouches[0];
      const [dx, dy] = (typeof Viewport !== 'undefined') ? Viewport.toLogical(t.clientX - sx, t.clientY - sy) : [t.clientX - sx, t.clientY - sy];
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 16) {
        touchDir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 3 : 4) : (dy < 0 ? 1 : 2);
        sx = t.clientX; sy = t.clientY; moved = true;
      }
      e.preventDefault();
    }, { passive: false });
    // toque rápido sem deslizar = pular (no Mania)
    const end = () => { if (active && !moved && performance.now() - t0 < 280) tapT = performance.now(); active = false; };
    el.addEventListener('touchend', end, { passive: true });
    el.addEventListener('touchcancel', end, { passive: true });
  }
  function setupDpad(root) {
    root.querySelectorAll('[data-dir]').forEach(btn => {
      const d = +btn.dataset.dir;
      const on = (e) => { touchDir = d; btn.classList.add('on'); e.preventDefault(); };
      const off = () => btn.classList.remove('on');
      btn.addEventListener('touchstart', on, { passive: false });
      btn.addEventListener('mousedown', on);
      btn.addEventListener('touchend', off); btn.addEventListener('mouseup', off); btn.addEventListener('mouseleave', off);
    });
  }

  return {
    DEVICES, read, jump, gpButton, setupTouch, setupDpad,
    setJump(v) { jumpOn = !!v; },
    tapJump() { tapT = performance.now(); },
    onKey(f) { listeners.push(f); },
    resetTouch() { touchDir = 0; },
    hasTouch,
    // "celular" ou "computador": escolhido na abertura (padrão: detecta pelo aparelho)
    get isTouch() { return touchMode; },
    setTouchMode(v) { touchMode = !!v; },
    setSwipe(v) { swipeOn = !!v; },
  };
})();
