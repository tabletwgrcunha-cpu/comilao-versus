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
  // giro automático (celular): segue o jeito que a pessoa está segurando o aparelho
  let auto = false, upright = null, pose = null, poseT = 0, pending = null, pendT = 0, lastWinPortrait = null;
  const mobile = () => document.body && document.body.classList.contains('mobile');
  function setRotated(v) { if (v === rotated) return; rotated = v; try { localStorage.setItem('cv-rotate', v ? '1' : '0'); } catch (e) {} apply(); }
  function winPortrait() { return window.innerHeight >= window.innerWidth; }
  function follow() {
    if (!mobile()) return;
    const wp = winPortrait();
    // a janela girou sozinha (o navegador acompanhou o celular): tira o giro manual
    if (lastWinPortrait != null && wp !== lastWinPortrait) setRotated(false);
    lastWinPortrait = wp;
    // o navegador não gira (ex.: travado deitado), mas o sensor diz como o celular está: gira o jogo
    if (auto && upright != null) setRotated(upright !== wp);
  }
  window.addEventListener('deviceorientation', (e) => {
    if (e.beta == null || e.gamma == null) return;
    auto = true;
    const b = Math.abs(e.beta), g = Math.abs(e.gamma);
    let now = null;
    if (b > 55 && g < 30) now = true;        // em pé
    else if (g > 60 && b < 30) now = false;  // deitado
    const p = now === true ? 'up' : now === false ? 'side' : 'flat';
    if (p !== pose) { pose = p; poseT = performance.now(); }
    if (now == null || now === upright) { pending = null; return; }
    // só troca depois de um tempinho segurando na nova posição (evita ficar piscando)
    const t = performance.now();
    if (pending !== now) { pending = now; pendT = t; return; }
    if (t - pendT > 600) { upright = now; pending = null; follow(); listeners.forEach(f => f()); }
  });
  window.addEventListener('resize', () => { apply(); follow(); });
  window.addEventListener('orientationchange', () => setTimeout(() => { apply(); follow(); }, 250));
  document.addEventListener('DOMContentLoaded', apply);
  return {
    get w() { return rotated ? window.innerHeight : window.innerWidth; },
    get h() { return rotated ? window.innerWidth : window.innerHeight; },
    get rotated() { return rotated; },
    toggle() { rotated = !rotated; localStorage.setItem('cv-rotate', rotated ? '1' : '0'); apply(); },
    // celular segurado em pé (pelo sensor); null se o aparelho não informa
    get upright() { return upright; },
    // posição na hora (sem espera): 'up' em pé, 'side' deitado, 'flat' na mesa; e há quantos ms está assim
    get pose() { return pose; },
    get poseFor() { return pose ? performance.now() - poseT : 0; },
    // iPhone: pedir permissão do sensor (precisa de um toque)
    askSensor() { try { if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) DeviceOrientationEvent.requestPermission().catch(() => {}); } catch (e) {} },
    follow,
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
