// Área de jogo lógica. Permite girar todo o jogo 90° (para usar o celular em pé
// quando o navegador/itch.io deixa a tela deitada) e tenta travar a orientação.
const Viewport = (() => {
  let rotated = localStorage.getItem('cv-rotate') === '1';
  const listeners = [];
  function root() { return document.getElementById('root'); }
  function apply() {
    const r = root(); if (!r) return;
    const iw = window.innerWidth, ih = window.innerHeight;
    if (rotated) {
      Object.assign(r.style, { width: ih + 'px', height: iw + 'px', transform: `translateX(${iw}px) rotate(90deg)` });
    } else {
      Object.assign(r.style, { width: iw + 'px', height: ih + 'px', transform: 'none' });
    }
    listeners.forEach(f => f());
  }
  window.addEventListener('resize', apply);
  window.addEventListener('orientationchange', () => setTimeout(apply, 250));
  document.addEventListener('DOMContentLoaded', apply);
  return {
    get w() { return rotated ? window.innerHeight : window.innerWidth; },
    get h() { return rotated ? window.innerWidth : window.innerHeight; },
    get rotated() { return rotated; },
    toggle() { rotated = !rotated; localStorage.setItem('cv-rotate', rotated ? '1' : '0'); apply(); },
    onChange(f) { listeners.push(f); },
    apply,
    // converte um deslocamento na tela real para o sistema do jogo
    toLogical(dx, dy) { return rotated ? [dy, -dx] : [dx, dy]; },
    // tela cheia + trava em pé (funciona no Android; no iPhone o navegador ignora)
    async portrait() {
      try {
        const el = document.documentElement;
        if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen();
      } catch (e) {}
      try { if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('portrait-primary'); } catch (e) {}
    },
  };
})();
