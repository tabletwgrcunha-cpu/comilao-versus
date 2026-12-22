// Desenho: mapa inteiro (Comilão), visões dos fantasmas com neblina, radar e HUD
const TS = 32; // tamanho da casa no cache do labirinto
const Render = (() => {
  let cv, ctx, W = 0, H = 0, dpr = 1;
  const mazeCache = {};
  const fx = []; // pontuações flutuantes etc.

  function init(canvas) {
    cv = canvas; ctx = cv.getContext('2d');
    resize(); window.addEventListener('resize', resize); Viewport.onChange(resize);
  }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Viewport.w; H = Viewport.h;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
  }

  // ---------- cache do labirinto
  function mazeImage(maze, idx) {
    const key = idx + ':' + maze.w + 'x' + maze.h;
    if (mazeCache[key]) return mazeCache[key];
    const c = document.createElement('canvas');
    c.width = maze.w * TS; c.height = maze.h * TS;
    const g = c.getContext('2d');
    const isW = (x, y) => x >= 0 && y >= 0 && x < maze.w && y < maze.h && maze.tiles[y * maze.w + x] === T_WALL;
    const pass = (color, lw) => {
      g.strokeStyle = color; g.fillStyle = color; g.lineWidth = lw; g.lineCap = 'round';
      g.beginPath();
      for (let y = 0; y < maze.h; y++) for (let x = 0; x < maze.w; x++) {
        if (!isW(x, y)) continue;
        const cx = x * TS + TS / 2, cy = y * TS + TS / 2;
        let n = 0;
        if (isW(x + 1, y)) { g.moveTo(cx, cy); g.lineTo(cx + TS, cy); n++; }
        if (isW(x, y + 1)) { g.moveTo(cx, cy); g.lineTo(cx, cy + TS); n++; }
        if (!n && !isW(x - 1, y) && !isW(x, y - 1)) { g.moveTo(cx + 0.1, cy); g.lineTo(cx, cy); }
      }
      g.stroke();
      for (let y = 0; y < maze.h - 1; y++) for (let x = 0; x < maze.w - 1; x++) {
        if (isW(x, y) && isW(x + 1, y) && isW(x, y + 1) && isW(x + 1, y + 1)) {
          g.fillRect(x * TS + TS / 2 - lw / 2 + 1, y * TS + TS / 2 - lw / 2 + 1, TS + lw - 2, TS + lw - 2);
        }
      }
    };
    g.shadowColor = maze.wall; g.shadowBlur = 10;
    pass(maze.wall, TS * 0.66);
    g.shadowBlur = 0;
    pass(maze.wallDark, TS * 0.66 - 6);
    // porta
    const d = maze.door;
    g.fillStyle = '#ffb3e6';
    g.fillRect(d.x * TS - 2, d.y * TS + TS * 0.4, TS + 4, TS * 0.2);
    mazeCache[key] = c;
    return c;
  }

  // ---------- personagens
  function dirAngle(dir) { return dir === 3 ? Math.PI : dir === 1 ? -Math.PI / 2 : dir === 2 ? Math.PI / 2 : 0; }
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
    return `rgb(${r | 0},${g | 0},${b | 0})`;
  }

  // laço (Comilona) ou boné (Comilãozinho) no lugar do topete. view: 'side' (olhando para +x), 'front', 'back'
  function drawAccessory(g, r, variant, view, cx, noLash) {
    cx = cx || 0;
    if (variant === 'lady') {
      const bx = view === 'side' ? -r * 0.38 : cx - r * 0.42, by = -r * 0.86, w = r * 0.34;
      g.lineWidth = Math.max(1, r * 0.06); g.strokeStyle = '#3a1070';
      for (const sd of [-1, 1]) {
        const gr = g.createLinearGradient(bx, by - w, bx, by + w);
        gr.addColorStop(0, '#d8b8ff'); gr.addColorStop(1, '#7a2ad8'); g.fillStyle = gr;
        g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + sd * w * 1.3, by - w * 1.1, bx + sd * w * 1.25, by); g.quadraticCurveTo(bx + sd * w * 1.3, by + w * 1.1, bx, by); g.fill(); g.stroke();
      }
      g.fillStyle = '#efe0ff'; g.beginPath(); g.arc(bx, by, w * 0.32, 0, Math.PI * 2); g.fill(); g.stroke();
      if (view === 'side' && !noLash) { g.strokeStyle = '#111'; g.lineWidth = Math.max(1, r * 0.05); for (const a of [-0.2, 0.25]) { g.beginPath(); g.moveTo(r * (0.08 + a * 0.5), -r * 0.72); g.lineTo(r * (0.1 + a * 0.9), -r * 0.88); g.stroke(); } }
      return;
    }
    if (variant === 'kid') {
      const lo = 0.58, a0 = Math.asin(lo);
      const gr = g.createLinearGradient(0, -r, 0, -r * lo);
      gr.addColorStop(0, '#ffc07a'); gr.addColorStop(1, '#e06a10');
      g.fillStyle = gr; g.strokeStyle = '#7a2a00'; g.lineWidth = Math.max(1, r * 0.07);
      const e0 = view === 'side' ? Math.PI * 2 - 0.5 : Math.PI * 2 - a0;
      g.beginPath(); g.arc(cx * 0.3, 0, r * 1.04, Math.PI + a0, e0); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#e06a10';
      if (view === 'side') { g.beginPath(); g.ellipse(r * 0.82, -r * 0.5, r * 0.5, r * 0.1, 0.12, 0, Math.PI * 2); g.fill(); g.stroke(); }
      else if (view === 'front') { g.beginPath(); g.ellipse(cx * 0.3, -r * lo, r * 0.95, r * 0.17, 0, 0, Math.PI * 2); g.fill(); g.stroke(); }
      else { g.fillStyle = '#fff'; g.beginPath(); g.arc(cx * 0.3, -r * 0.66, r * 0.09, 0, Math.PI * 2); g.fill(); }
    }
  }
  // chapéu do fantasma no Versus (o mesmo item do jogador)
  function ghostHat(g, r, color, dir, st) {
    const it = st.eyes ? '' : itemFor(color);
    if (!it) return;
    g.save(); g.translate(0, -r * 0.12);
    if (dir === 3) g.scale(-1, 1);
    drawAccessory(g, r, it, dir === 2 ? 'front' : dir === 1 ? 'back' : 'side', 0, true);
    g.restore();
  }
  // Comilão: bolota com boca, olho e topete — na cor do jogador
  function drawEater(g, px, py, dir, color, t, death, variant) {
    if (variant === undefined) variant = itemFor(color);
    const r = TS * 0.47;
    g.save();
    g.translate(px, py);
    if (dir === 3) g.scale(-1, 1);
    else if (dir === 1) g.rotate(-Math.PI / 2);
    else if (dir === 2) g.rotate(Math.PI / 2);
    let mouth = 0.08 + 0.55 * Math.abs(Math.sin(t * 16));
    let scale = 1;
    if (death != null) { mouth = Math.min(Math.PI * 0.98, 0.3 + death * 3.2); scale = Math.max(0, 1 - Math.max(0, death - 0.7) * 2); g.rotate(death * 6); }
    g.scale(scale, scale);
    // topete
    g.fillStyle = shade(color, -0.35);
    for (let i = variant ? 2 : -1; i <= 1; i++) {
      g.beginPath();
      g.moveTo(-r * 0.25 + i * r * 0.28, -r * 0.82);
      g.lineTo(-r * 0.12 + i * r * 0.28 + i * 4, -r * 1.25);
      g.lineTo(i * r * 0.28 + r * 0.05, -r * 0.85);
      g.fill();
    }
    // corpo
    const grd = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.1);
    grd.addColorStop(0, shade(color, 0.45)); grd.addColorStop(1, color);
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, r, mouth / 2, Math.PI * 2 - mouth / 2);
    g.closePath(); g.fill();
    g.strokeStyle = shade(color, -0.45); g.lineWidth = 2; g.stroke();
    // bochecha
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.beginPath(); g.ellipse(-r * 0.45, r * 0.35, r * 0.18, r * 0.11, 0, 0, Math.PI * 2); g.fill();
    // olho
    if (death == null || death < 0.6) {
      g.fillStyle = '#fff';
      g.beginPath(); g.ellipse(r * 0.05, -r * 0.48, r * 0.22, r * 0.26, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#111';
      g.beginPath(); g.arc(r * 0.13, -r * 0.46, r * 0.11, 0, Math.PI * 2); g.fill();
    }
    if (variant && death == null) drawAccessory(g, r, variant, 'side');
    g.restore();
  }

  // Comilão de frente ou de costas (visão inclinada do Remix)
  function drawEaterFB(g, px, py, view, color, t, variant) {
    if (variant === undefined) variant = itemFor(color);
    const r = TS * 0.47;
    g.save(); g.translate(px, py);
    // topete reto para cima
    g.fillStyle = shade(color, -0.35);
    for (let i = variant ? 2 : -1; i <= 1; i++) {
      g.beginPath();
      g.moveTo(i * r * 0.3 - r * 0.13, -r * 0.82);
      g.lineTo(i * r * 0.34, -r * (i ? 1.2 : 1.32));
      g.lineTo(i * r * 0.3 + r * 0.13, -r * 0.82);
      g.fill();
    }
    const grd = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.1);
    grd.addColorStop(0, shade(color, view === 'back' ? 0.25 : 0.45)); grd.addColorStop(1, view === 'back' ? shade(color, -0.1) : color);
    g.fillStyle = grd;
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = shade(color, -0.45); g.lineWidth = 2; g.stroke();
    if (view === 'front') {
      // dois olhos e a boca abrindo e fechando
      for (const sx of [-1, 1]) {
        g.fillStyle = '#fff';
        g.beginPath(); g.ellipse(sx * r * 0.36, -r * 0.35, r * 0.2, r * 0.25, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#111';
        g.beginPath(); g.arc(sx * r * 0.3, -r * 0.3, r * 0.1, 0, Math.PI * 2); g.fill();
      }
      const open = Math.abs(Math.sin(t * 16));
      g.fillStyle = '#3a0a10';
      g.beginPath(); g.ellipse(0, r * 0.38, r * (0.3 + 0.15 * open), r * (0.06 + 0.26 * open), 0, 0, Math.PI * 2); g.fill();
      if (open > 0.4) { g.fillStyle = '#ff5a6a'; g.beginPath(); g.ellipse(0, r * (0.38 + 0.14 * open), r * 0.2, r * 0.09 * open, 0, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,0.25)';
      for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(sx * r * 0.62, r * 0.15, r * 0.13, r * 0.08, 0, 0, Math.PI * 2); g.fill(); }
    } else {
      g.fillStyle = 'rgba(255,255,255,0.2)';
      g.beginPath(); g.ellipse(-r * 0.35, -r * 0.4, r * 0.25, r * 0.15, -0.5, 0, Math.PI * 2); g.fill();
    }
    if (variant) drawAccessory(g, r, variant, view);
    g.restore();
  }

  // Fantasma: corpo de chama com ondinhas, olhos e pontinha em cima
  function drawGhost(g, px, py, dir, color, t, st) {
    const r = TS * 0.46;
    g.save(); g.translate(px, py);
    const eyesOnly = st.eyes;
    if (!eyesOnly) {
      let body = color;
      if (st.fright) body = st.flash ? '#f2f2ff' : '#2b2bb8';
      // ponta da chama
      const sway = Math.sin(t * 7 + px) * r * 0.25;
      g.fillStyle = body;
      g.beginPath();
      g.moveTo(-r * 0.35, -r * 0.55);
      g.quadraticCurveTo(sway, -r * 1.55, r * 0.35 + sway * 0.3, -r * 0.6);
      g.fill();
      g.beginPath();
      g.arc(0, -r * 0.1, r, Math.PI, 0);
      g.lineTo(r, r * 0.8);
      const waves = 4, ph = t * 10;
      for (let i = waves; i >= 0; i--) {
        const x = -r + (2 * r * i) / waves;
        const y = r * 0.8 + Math.sin(ph + i * 1.7) * r * 0.16 + (i % 2 ? r * 0.12 : 0);
        g.lineTo(x, y);
      }
      g.closePath();
      if (!st.fright) {
        const grd = g.createLinearGradient(0, -r, 0, r);
        grd.addColorStop(0, shade(color, 0.35)); grd.addColorStop(1, shade(color, -0.15));
        g.fillStyle = grd;
      }
      g.fill();
      if (st.fright) { g.strokeStyle = color; g.lineWidth = 3; g.stroke(); }
    }
    if (st.back && !eyesOnly) {
      // de costas (visão inclinada do Remix): sem rosto, só um brilho nas costas
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.beginPath(); g.ellipse(-r * 0.3, -r * 0.45, r * 0.25, r * 0.15, -0.5, 0, Math.PI * 2); g.fill();
    } else if (st.fright && !eyesOnly) {
      g.fillStyle = st.flash ? '#e02020' : '#ffd2a1';
      g.fillRect(-r * 0.42, -r * 0.35, r * 0.24, r * 0.24);
      g.fillRect(r * 0.18, -r * 0.35, r * 0.24, r * 0.24);
      g.strokeStyle = g.fillStyle; g.lineWidth = 2;
      g.beginPath();
      for (let i = 0; i <= 6; i++) g.lineTo(-r * 0.6 + i * r * 0.2, r * 0.3 + (i % 2 ? -r * 0.12 : 0));
      g.stroke();
    } else {
      const ex = DX[dir] * r * 0.16, ey = DY[dir] * r * 0.16;
      for (const s of [-1, 1]) {
        g.fillStyle = '#fff';
        g.beginPath(); g.ellipse(s * r * 0.36 + ex * 0.5, -r * 0.2 + ey * 0.5, r * 0.27, r * 0.33, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = eyesOnly ? color : '#1b1b4a';
        g.beginPath(); g.arc(s * r * 0.36 + ex * 1.4, -r * 0.2 + ey * 1.4, r * 0.14, 0, Math.PI * 2); g.fill();
      }
    }
    ghostHat(g, r, color, dir, st);
    g.restore();
  }

  // ---------- personagens com volume (telas 3D dos fantasmas)
  // dir: 1 = indo para longe (costas), 2 = vindo para a câmera (frente), 3/4 = de lado
  function eyeBall(g, x, y, rx, ry, px, py, pupil) {
    const gr = g.createRadialGradient(x - rx * 0.35, y - ry * 0.4, rx * 0.1, x, y, Math.max(rx, ry) * 1.1);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#eef0ff'); gr.addColorStop(1, '#a9adc8');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = pupil; g.beginPath(); g.ellipse(x + px, y + py, rx * 0.5, ry * 0.45, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(x + px - rx * 0.18, y + py - ry * 0.18, rx * 0.15, 0, Math.PI * 2); g.fill();
  }
  function sphereFill(g, r, color) {
    const gr = g.createRadialGradient(-r * 0.38, -r * 0.42, r * 0.05, -r * 0.1, -r * 0.1, r * 1.15);
    gr.addColorStop(0, shade(color, 0.7)); gr.addColorStop(0.35, shade(color, 0.15)); gr.addColorStop(0.8, color); gr.addColorStop(1, shade(color, -0.6));
    return gr;
  }
  // q: três-quartos (0 = de frente/costas reto; usado no Mania, onde subir/descer é na diagonal da tela)
  function drawEater3D(g, px, py, dir, color, t, death, q, variant) {
    if (variant === undefined) variant = itemFor(color);
    if (death != null) variant = '';
    const r = TS * 0.5; q = q || 0;
    let accX = null, accView = 'side';
    g.save(); g.translate(px, py);
    let mouth = 0.1 + 0.55 * Math.abs(Math.sin(t * 16)), scale = 1;
    if (death != null) { mouth = Math.min(Math.PI * 0.98, 0.3 + death * 3.2); scale = Math.max(0, 1 - Math.max(0, death - 0.7) * 2); }
    g.scale(scale, scale);
    if (death != null) dir = dir === 1 || dir === 2 ? 4 : dir;
    const tuft = (cx, now) => {
      if (variant) { if (now) drawAccessory(g, r, variant, 'back', cx); else accX = cx; return; }
      for (let i = -1; i <= 1; i++) {
        const gx = cx + i * r * 0.26;
        const gr = g.createLinearGradient(gx - r * 0.1, 0, gx + r * 0.1, 0);
        gr.addColorStop(0, shade(color, -0.2)); gr.addColorStop(1, shade(color, -0.6));
        g.fillStyle = gr; g.beginPath();
        g.moveTo(gx - r * 0.13, -r * 0.84); g.lineTo(gx + i * r * 0.08, -r * 1.3); g.lineTo(gx + r * 0.13, -r * 0.86); g.fill();
      }
    };
    if (dir === 3 || dir === 4) {
      if (dir === 3) g.scale(-1, 1);
      tuft(-r * 0.15);
      // cavidade da boca (fundo escuro + língua)
      g.fillStyle = '#2a0008'; g.beginPath(); g.moveTo(-r * 0.05, 0); g.arc(0, 0, r * 0.97, -mouth / 2, mouth / 2); g.closePath(); g.fill();
      g.fillStyle = '#ff6f91'; g.beginPath(); g.ellipse(r * 0.45, r * 0.12 + mouth * r * 0.1, r * 0.35, r * 0.12, 0.2, 0, Math.PI * 2); g.fill();
      // corpo esférico
      g.fillStyle = sphereFill(g, r, color);
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, mouth / 2, Math.PI * 2 - mouth / 2); g.closePath(); g.fill();
      // lábios com espessura
      g.strokeStyle = shade(color, -0.45); g.lineWidth = r * 0.09;
      g.beginPath(); g.moveTo(r * 0.98 * Math.cos(mouth / 2), r * 0.98 * Math.sin(mouth / 2)); g.lineTo(0, 0); g.lineTo(r * 0.98 * Math.cos(mouth / 2), -r * 0.98 * Math.sin(mouth / 2)); g.stroke();
      eyeBall(g, r * 0.12, -r * 0.48, r * 0.2, r * 0.25, r * 0.08, 0, '#111');
    } else if (dir === 2) {
      // de frente: boca abrindo na horizontal
      // (com q, o rosto vira para a esquerda: três-quartos de frente)
      const fx = -q * r * 0.34;
      tuft(fx * 0.5); accView = 'front';
      g.fillStyle = sphereFill(g, r, color); g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
      const mh = r * (0.08 + mouth * 0.75), mw = r * 0.68 * (1 - q * 0.18), mx = fx * 1.05;
      g.fillStyle = '#2a0008'; g.beginPath(); g.ellipse(mx, r * 0.28, mw, mh, q * 0.12, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ff6f91'; g.beginPath(); g.ellipse(mx, r * 0.28 + mh * 0.5, mw * 0.6, mh * 0.4, q * 0.12, 0, Math.PI * 2); g.fill();
      g.strokeStyle = shade(color, -0.45); g.lineWidth = r * 0.08; g.beginPath(); g.ellipse(mx, r * 0.28, mw, mh, q * 0.12, 0, Math.PI * 2); g.stroke();
      eyeBall(g, -r * 0.32 + fx * 1.1, -r * 0.4, r * 0.2 * (1 + q * 0.08), r * 0.25, -q * r * 0.05, r * 0.06, '#111');
      eyeBall(g, r * 0.32 + fx * 0.85, -r * 0.4, r * 0.2 * (1 - q * 0.3), r * 0.25, -q * r * 0.05, r * 0.06, '#111');
    } else {
      // de costas: a cabeça abre para trás ao comer (cantos da boca aparecem nos lados)
      const gap = r * Math.min(0.5, mouth * 0.42), fill = sphereFill(g, r, color);
      // cantos da boca (fundo escuro + língua) nos lados
      // (com q, a cabeça está virada para a direita: o canto direito da boca aparece mais)
      const wk = (sd) => sd > 0 ? 1 + q * 0.5 : 1 - q * 0.6;
      g.fillStyle = '#2a0008';
      for (const sd of [-1, 1]) {
        const k = wk(sd);
        g.beginPath(); g.moveTo(sd * r * (1 - 0.55 * k), 0); g.lineTo(sd * r * 1.0, -gap * 1.15 * k); g.lineTo(sd * r * 1.0, r * 0.05); g.closePath(); g.fill();
      }
      g.fillStyle = '#ff6f91';
      for (const sd of [-1, 1]) { const k = wk(sd); g.beginPath(); g.ellipse(sd * r * 0.84, -gap * 0.15 * k, r * 0.1 * k, Math.max(0.5, gap * 0.35 * k), 0, 0, Math.PI * 2); g.fill(); }
      // queixo (metade de baixo)
      g.save(); g.beginPath(); g.rect(-r * 1.2, 0, r * 2.4, r * 1.2); g.clip();
      g.fillStyle = fill; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.restore();
      // nuca que liga as duas metades
      g.fillStyle = fill; g.beginPath();
      g.moveTo(-r * 0.62, -gap - 1); g.lineTo(r * 0.62, -gap - 1); g.lineTo(r * 0.97, 1); g.lineTo(-r * 0.97, 1); g.closePath(); g.fill();
      // cabeça (metade de cima), levantada pela abertura
      g.save(); g.translate(0, -gap);
      g.beginPath(); g.rect(-r * 1.2, -r * 1.6, r * 2.4, r * 1.6); g.clip();
      g.fillStyle = fill; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.restore();
      g.save(); g.translate(0, -gap); tuft(q * r * 0.22, true);
      // olho espiando pela borda direita (três-quartos de costas)
      if (q > 0) eyeBall(g, r * 0.8, -r * 0.48, r * 0.1 * q + r * 0.02, r * 0.22, r * 0.05, 0, '#111');
      g.restore();
      // dobra da nuca
      g.strokeStyle = shade(color, -0.5); g.lineWidth = r * 0.06;
      g.beginPath(); g.arc(-q * r * 0.15, r * 0.15, r * 0.85, Math.PI * (0.15 + q * 0.05), Math.PI * (0.85 + q * 0.05)); g.stroke();
    }
    if (accX != null) drawAccessory(g, r, variant, accView, accX);
    g.restore();
  }
  function drawGhost3D(g, px, py, dir, color, t, st) {
    const r = TS * 0.48;
    g.save(); g.translate(px, py);
    const eyesOnly = st.eyes;
    let body = color;
    if (st.fright) body = st.flash ? '#f2f2ff' : '#3434d0';
    if (!eyesOnly) {
      const path = () => {
        g.beginPath(); g.arc(0, -r * 0.1, r, Math.PI, 0); g.lineTo(r, r * 0.8);
        const waves = 4, ph = t * 10;
        for (let i = waves; i >= 0; i--) {
          const x = -r + (2 * r * i) / waves;
          g.lineTo(x, r * 0.8 + Math.sin(ph + i * 1.7) * r * 0.16 + (i % 2 ? r * 0.12 : 0));
        }
        g.closePath();
      };
      // ponta da chama
      const sway = Math.sin(t * 7 + px) * r * 0.25;
      g.fillStyle = shade(body, -0.1); g.beginPath(); g.moveTo(-r * 0.35, -r * 0.55);
      g.quadraticCurveTo(sway, -r * 1.55, r * 0.35 + sway * 0.3, -r * 0.6); g.fill();
      // corpo cilíndrico
      path();
      const cyl = g.createLinearGradient(-r, 0, r, 0);
      cyl.addColorStop(0, shade(body, -0.55)); cyl.addColorStop(0.3, shade(body, 0.25)); cyl.addColorStop(0.55, body); cyl.addColorStop(1, shade(body, -0.65));
      g.fillStyle = cyl; g.fill();
      // topo arredondado iluminado e base em sombra
      g.save(); path(); g.clip();
      const top = g.createRadialGradient(-r * 0.35, -r * 0.6, r * 0.05, -r * 0.2, -r * 0.3, r * 1.1);
      top.addColorStop(0, 'rgba(255,255,255,0.55)'); top.addColorStop(0.5, 'rgba(255,255,255,0.08)'); top.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = top; g.fillRect(-r, -r * 1.2, r * 2, r * 2.4);
      const bot = g.createLinearGradient(0, r * 0.3, 0, r);
      bot.addColorStop(0, 'rgba(0,0,0,0)'); bot.addColorStop(1, 'rgba(0,0,0,0.45)');
      g.fillStyle = bot; g.fillRect(-r, r * 0.3, r * 2, r);
      g.restore();
      if (st.fright) { g.strokeStyle = color; g.lineWidth = 3; path(); g.stroke(); }
    }
    // st.q: três-quartos (Mania): de frente o rosto vira para a esquerda, de costas para a direita
    const q = st.q || 0, fx = dir === 2 || dir === 0 ? -q * r * 0.26 : 0;
    if (st.fright && !eyesOnly) {
      if (dir !== 1) {
        g.fillStyle = st.flash ? '#e02020' : '#ffd2a1';
        g.beginPath(); g.arc(-r * 0.3 + fx, -r * 0.25, r * 0.12, 0, Math.PI * 2); g.arc(r * 0.3 + fx * 0.8, -r * 0.25, r * 0.12 * (1 - q * 0.25), 0, Math.PI * 2); g.fill();
        g.strokeStyle = g.fillStyle; g.lineWidth = 2; g.beginPath();
        for (let i = 0; i <= 6; i++) g.lineTo(-r * 0.6 + fx + i * r * 0.2 * (1 - q * 0.12), r * 0.3 + (i % 2 ? -r * 0.12 : 0));
        g.stroke();
      }
    } else {
      const pupil = eyesOnly ? color : '#1b1b4a';
      if (dir === 2 || dir === 0) {
        eyeBall(g, -r * 0.36 + fx * 1.1, -r * 0.18, r * 0.27, r * 0.33, -q * r * 0.07, r * 0.1, pupil);
        eyeBall(g, r * 0.36 + fx * 0.8, -r * 0.18, r * 0.27 * (1 - q * 0.3), r * 0.33, -q * r * 0.07, r * 0.1, pupil);
      } else if (dir === 3 || dir === 4) {
        const sd = dir === 4 ? 1 : -1;
        // olho de trás menor (perspectiva), olho da frente maior
        eyeBall(g, sd * r * 0.05, -r * 0.2, r * 0.2, r * 0.3, sd * r * 0.1, 0, pupil);
        eyeBall(g, sd * r * 0.55, -r * 0.2, r * 0.24, r * 0.33, sd * r * 0.12, 0, pupil);
      } else if (eyesOnly) {
        // de costas, só olhos: aparecem pelas costas
        eyeBall(g, -r * 0.36 + q * r * 0.2, -r * 0.3, r * 0.25 * (1 - q * 0.3), r * 0.3, q * r * 0.06, -r * 0.12, pupil);
        eyeBall(g, r * 0.36 + q * r * 0.2, -r * 0.3, r * 0.25, r * 0.3, q * r * 0.06, -r * 0.12, pupil);
      } else if (q > 0) {
        // três-quartos de costas: um olho espiando pela borda direita
        eyeBall(g, r * 0.82, -r * 0.2, r * 0.08 + r * 0.08 * q, r * 0.3, r * 0.06, 0, pupil);
      }
    }
    ghostHat(g, r, color, dir, st);
    g.restore();
  }

  // ---------- skin 3D: vetorial (padrão) ou sprites 32 bits (pixel = true)
  function drawEaterSkin(g, dir, color, t, death, q, pixel, variant) {
    if (!pixel) return drawEater3D(g, 0, 0, dir, color, t, death, q, variant);
    const fr = Math.floor(t * 12) % 4;
    let spr;
    if (death != null) spr = Gba.eater(color, 4, 0, death, '');
    else if (dir === 1 || dir === 2) spr = Gba.eaterFB(color, dir === 1 ? 'back' : 'front', fr, q ? 1 : 0, variant);
    else spr = Gba.eater(color, dir || 4, fr, null, variant);
    const k = TS / 23, w = spr.width * k, h = spr.height * k;
    const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
    g.drawImage(spr, -w / 2, -h / 2, w, h); g.imageSmoothingEnabled = sm;
  }
  function drawGhostSkin(g, dir, color, t, st, pixel) {
    if (!pixel) return drawGhost3D(g, 0, 0, dir, color, t, st);
    const mode = st.eyes ? 'e' : st.fright ? (st.flash ? 'w' : 'f') : 'n';
    const spr = Gba.ghost(color, dir || 2, Math.floor(t * 8) & 1, mode, dir === 1, st.q ? 1 : 0);
    const k = TS * 0.98 / 23.2, w = spr.width * k, h = spr.height * k;
    const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
    g.drawImage(spr, -w / 2, -h * 0.47, w, h); g.imageSmoothingEnabled = sm;
  }

  function drawFruit(g, px, py, type, t) {
    const r = TS * 0.32;
    const colors = ['#ff2a4a', '#ff3d6e', '#ff9a1f', '#ff4d3d', '#9b4dff', '#3ccf4e'];
    g.save(); g.translate(px, py + Math.sin(t * 4) * 2);
    g.fillStyle = colors[type] || '#fff';
    if (type === 0) { // cereja dupla
      g.beginPath(); g.arc(-r * 0.5, r * 0.3, r * 0.55, 0, Math.PI * 2); g.arc(r * 0.55, r * 0.45, r * 0.55, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#3ccf4e'; g.lineWidth = 2; g.beginPath(); g.moveTo(-r * 0.5, 0); g.quadraticCurveTo(0, -r * 1.2, r * 0.6, -r); g.moveTo(r * 0.55, r * 0.1); g.lineTo(r * 0.6, -r); g.stroke();
    } else {
      g.beginPath(); g.arc(0, r * 0.1, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#3ccf4e'; g.beginPath(); g.ellipse(r * 0.3, -r, r * 0.45, r * 0.2, -0.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.arc(-r * 0.35, -r * 0.2, r * 0.22, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }

  // ---------- mundo
  function drawWorld(S, rect, cam, scale, opt) {
    const m = S.maze;
    const img = mazeImage(m, S.mazeIndex);
    ctx.save();
    ctx.beginPath(); ctx.rect(rect.x, rect.y, rect.w, rect.h); ctx.clip();
    ctx.fillStyle = '#05040c'; ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.translate(rect.x + rect.w / 2, rect.y + rect.h / 2);
    ctx.scale(scale, scale);
    ctx.translate(-(cam.x + 0.5) * TS, -(cam.y + 0.5) * TS);
    const viewHalfW = rect.w / 2 / scale / TS;
    const offs = [0];
    if (opt.wrap) { if (cam.x - viewHalfW < 0) offs.push(-m.w); if (cam.x + viewHalfW > m.w - 1) offs.push(m.w); }
    const flashMaze = S.phase === 'cleared' && Math.floor(S.time * 5) % 2 === 0;
    for (const o of offs) {
      ctx.save(); ctx.translate(o * TS, 0);
      if (flashMaze) { ctx.filter = 'brightness(2.2) saturate(0.2)'; }
      ctx.drawImage(img, 0, 0);
      ctx.filter = 'none';
      // bolinhas
      ctx.fillStyle = m.dotColor;
      const blink = Math.floor(S.time * 4) % 2 === 0;
      for (let i = 0; i < S.dots.length; i++) {
        const d = S.dots[i];
        if (!d) continue;
        const x = (i % m.w) * TS + TS / 2, y = ((i / m.w) | 0) * TS + TS / 2;
        if (d === 1) ctx.fillRect(x - 3, y - 3, 6, 6);
        else if (blink || S.phase !== 'play') { ctx.beginPath(); ctx.arc(x, y, TS * 0.3, 0, Math.PI * 2); ctx.fill(); }
      }
      if (S.fruit) drawFruit(ctx, S.fruit.x * TS + TS / 2, S.fruit.y * TS + TS / 2, S.fruit.type, S.time);
      ctx.restore();
    }
    // personagens (fantasmas primeiro)
    const flash = S.power > 0 && S.power < 2 && Math.floor(S.time * 6) % 2 === 0;
    const drawAt = (fn, e) => {
      const xs = opt.wrap ? [e.x, e.x - m.w, e.x + m.w] : [e.x];
      for (const x of xs) if (!opt.wrap || Math.abs(x - cam.x) < viewHalfW + 2) fn((x + 0.5) * TS, (e.y + 0.5) * TS);
    };
    S.ents.forEach((e, i) => {
      if (e.role !== 'ghost') return;
      const color = PLAYER_COLORS[i];
      drawAt((px, py) => drawGhost(ctx, px, py, e.dir, color, S.time, { fright: e.fright, flash, eyes: e.gs === GS_EYES || e.gs === GS_ENTER }), e);
    });
    const pac = S.ents[S.pac];
    if (pac && (opt.showPac === true || (opt.showPac && opt.showPac(pac)))) {
      const death = S.phase === 'caught' ? Math.min(1, Math.max(0, ((S.info.caughtDur || 1.8) - S.phaseTimer) / 1.8)) : null;
      const moving = S.phase === 'play' && pac.dir !== 0;
      drawAt((px, py) => drawEater(ctx, px, py, pac.dir || pac.face || 4, PLAYER_COLORS[S.pac], moving ? S.time : 0.05, death), pac);
    }
    // efeitos
    ctx.font = `16px "Press Start 2P", monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const f of fx) {
      const a = Math.min(1, f.t / 0.4);
      ctx.globalAlpha = a;
      ctx.fillStyle = f.color;
      ctx.strokeStyle = '#000'; ctx.lineWidth = 4;
      const y = (f.y + 0.5) * TS - (1.3 - f.t) * 18;
      ctx.strokeText(f.text, (f.x + 0.5) * TS, y);
      ctx.fillText(f.text, (f.x + 0.5) * TS, y);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }


  // ---------- ambientações das telas 3D (uma por fase)
  const hash2 = (x, y, k = 0) => {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(k + 1, 2246822519);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const LAVA = Array.from({ length: 8 }, (_, i) => {
    const f = i / 7; return `rgb(255,${Math.round(70 + 150 * f)},${Math.round(20 * f)})`;
  });
  const THEMES = [
    { id: 'grass', sky: ['#06140a', '#0f2a14'], floor: ['#b38652', '#a97c49'], top: '#3a9a33', front: '#21651f', side: '#287628', dot: '#fffbe0', dotEdge: '#5a3a16', pellet: '#fff3a0',
      particle: 'leaf' },
    { id: 'desert', sky: ['#2a1206', '#6e3d17'], floor: ['#efd49a', '#e6c98c'], top: '#c47a3f', front: '#94532a', side: '#7f4624', dot: '#ffffff', dotEdge: '#7a3d12', pellet: '#ffffff',
      particle: 'dust' },
    { id: 'lava', sky: ['#120200', '#330800'], floor: ['#2b2321', '#241d1b'], top: null, front: '#3b2b27', side: '#2f2320', dot: '#ffe9a0', pellet: '#ffd23a',
      particle: 'ember' },
    { id: 'ice', sky: ['#06142a', '#183656'], floor: ['#7fb0d6', '#76a7ce'], top: '#ffffff', front: '#9fd8f6', side: '#7cc0e8', dot: '#ffffff', dotEdge: '#1f4f9a', pellet: '#ffffff',
      particle: 'snow' },
    { id: 'neon', sky: ['#000000', '#0b0820'], floor: ['#120e2c', '#0e0b24'], top: null, front: null, side: null, dot: null, pellet: null, particle: null },
    { id: 'pier', sky: ['#061428', '#1d4f86'], floor: ['#b98a55', '#ae7f4b'], top: '#2b78d8', front: '#1b4f9a', side: '#215ba8', dot: '#fff6cf', dotEdge: '#5a3a16', pellet: '#fff3a0',
      wallH: 0.2, particle: 'spray' },
    { id: 'grave', sky: ['#04060a', '#1a2633'], floor: ['#56634d', '#4f5c47'], top: '#6d7a72', front: '#454f4a', side: '#4d5852', dot: '#e8ffe8', dotEdge: '#1b2a1e', pellet: '#b8ffcf',
      particle: 'wisp' },
    { id: 'mansion', sky: ['#140806', '#33160f'], floor: ['#8e2f36', '#842a31'], top: '#efe6d2', front: '#6e4526', side: '#5d3a1f', dot: '#fff6dc', dotEdge: '#4a1418', pellet: '#ffe9a0',
      particle: 'mote' },
    { id: 'temple', sky: ['#0a0604', '#2b1a0e'], floor: ['#73573b', '#6a4f34'], top: '#958d80', front: '#5f584d', side: '#6e675b', dot: '#fff1b8', dotEdge: '#3a2410', pellet: '#ffe066',
      particle: 'mote' },
  ];
  const WATER = ['#1f63c4', '#2470d2', '#2b78d8', '#3584e0', '#4592ea', '#58a2f2'];
  // ícone pequeno de cada fase (mostra o estilo da ambientação), em pixels 16x16
  function stageIcon(g, stage, x, y, size) {
    const def = MAZE_DEFS[stage] || MAZE_DEFS[0];
    const th = THEMES[def.theme] || THEMES[4];
    const u = size / 16;
    const r = (cx, cy, w, h, c) => { g.fillStyle = c; g.fillRect(x + cx * u, y + cy * u, w * u + 0.5, h * u + 0.5); };
    g.save();
    g.imageSmoothingEnabled = false;
    // céu em faixas e chão
    const sky = { grass: ['#4aa8e8', '#8fd3ff'], desert: ['#f08a3a', '#ffd27a'], lava: ['#1a0300', '#5a1400'], ice: ['#1d3f78', '#6fa8dc'], neon: ['#05030f', '#1a0f3d'],
      pier: ['#0b2350', '#2a5f9e'], grave: ['#05070c', '#1c2836'], mansion: ['#1a0806', '#4a1c12'], temple: ['#120a05', '#3a2412'] }[th.id];
    r(0, 0, 16, 5, sky[0]); r(0, 5, 16, 6, sky[1]);
    if (th.id === 'grass') {
      r(0, 11, 16, 5, '#3a9a33'); r(0, 11, 16, 1, '#5fc24a');
      r(1, 8, 5, 4, '#21651f'); r(1, 7, 5, 1, '#3a9a33');           // sebe
      r(11, 7, 2, 6, '#7a4a22');                                     // tronco
      r(8, 2, 8, 5, '#2f8a2c'); r(9, 1, 6, 1, '#2f8a2c'); r(9, 7, 6, 1, '#2f8a2c'); r(10, 3, 2, 2, '#5fc24a');
      r(2, 13, 1, 1, '#ffe066'); r(6, 14, 1, 1, '#ff79d6');
    } else if (th.id === 'desert') {
      r(10, 1, 4, 4, '#fff1a8'); r(9, 2, 6, 2, '#fff1a8');           // sol
      r(0, 11, 16, 5, '#efd49a'); r(0, 11, 16, 1, '#f6e3b4');
      r(0, 9, 4, 3, '#e6c98c'); r(12, 10, 4, 2, '#e6c98c');          // dunas
      r(2, 9, 5, 3, '#c47a3f'); r(2, 8, 5, 1, '#d99a5c');            // bloco
      r(10, 5, 2, 8, '#2f8a3c'); r(8, 7, 1, 3, '#2f8a3c'); r(9, 9, 1, 1, '#2f8a3c'); r(13, 6, 1, 3, '#2f8a3c'); r(12, 8, 1, 1, '#2f8a3c');
    } else if (th.id === 'lava') {
      r(4, 4, 8, 7, '#3b2b27'); r(3, 7, 10, 4, '#3b2b27'); r(6, 2, 4, 2, '#3b2b27'); // vulcão
      r(6, 1, 4, 2, '#ff8a1a'); r(7, 0, 2, 1, '#ffd23a'); r(7, 3, 2, 4, '#ff5a1a');
      r(0, 11, 16, 5, '#2b2321');
      r(0, 13, 16, 2, '#ff5a1a'); r(2, 13, 4, 1, '#ffd23a'); r(10, 14, 3, 1, '#ffb02e');
      r(13, 4, 1, 1, '#ffb02e'); r(2, 6, 1, 1, '#ff5a1a');
    } else if (th.id === 'ice') {
      r(2, 3, 1, 1, '#fff'); r(13, 2, 1, 1, '#fff'); r(6, 1, 1, 1, '#cfe9ff');
      r(9, 4, 6, 7, '#cfe9ff'); r(11, 2, 2, 2, '#fff'); r(10, 3, 4, 2, '#fff'); // montanha
      r(0, 11, 16, 5, '#7fb0d6'); r(0, 11, 16, 1, '#ffffff');
      r(3, 3, 2, 1, '#1f5a3a'); r(2, 4, 4, 2, '#1f5a3a'); r(1, 6, 6, 2, '#1f5a3a'); r(0, 8, 8, 2, '#1f5a3a'); // pinheiro
      r(3, 4, 1, 1, '#fff'); r(2, 6, 2, 1, '#fff'); r(1, 8, 2, 1, '#fff'); r(5, 8, 2, 1, '#fff');
      r(3, 10, 2, 2, '#5a3a1e');
    } else if (th.id === 'pier') {
      r(12, 1, 2, 2, '#fff6cf'); r(11, 2, 1, 1, '#fff6cf');                        // lua
      r(0, 11, 16, 5, '#2b78d8'); r(2, 13, 3, 1, '#cfe9ff'); r(10, 14, 3, 1, '#cfe9ff');
      r(0, 9, 16, 2, '#b98a55'); r(0, 9, 16, 1, '#d4a46a');                       // tábuas
      for (let px = 1; px < 16; px += 4) r(px, 7, 1, 5, '#5e3b1c');                 // postes
      r(0, 7, 16, 1, '#8a5a2e');
    } else if (th.id === 'grave') {
      r(2, 1, 3, 3, '#e8ffe8'); r(3, 1, 2, 2, '#1c2836');                          // lua minguante
      r(0, 11, 16, 5, '#4f5c47'); r(0, 11, 16, 1, '#6d7a72');
      r(2, 7, 3, 5, '#9aa39b'); r(3, 6, 1, 1, '#9aa39b'); r(3, 8, 1, 2, '#5d665f'); // lápides
      r(7, 8, 3, 4, '#9aa39b'); r(8, 7, 1, 1, '#9aa39b');
      r(12, 4, 1, 8, '#3a2a1e'); r(13, 5, 2, 1, '#3a2a1e'); r(10, 6, 2, 1, '#3a2a1e'); r(14, 4, 1, 1, '#3a2a1e'); // árvore seca
      r(6, 4, 1, 1, '#9dffb0');
    } else if (th.id === 'mansion') {
      r(0, 11, 16, 5, '#8e2f36'); r(0, 11, 16, 1, '#c99a3a');
      r(3, 4, 10, 8, '#3a2214'); r(2, 3, 12, 1, '#5d3a1f'); r(7, 1, 2, 2, '#5d3a1f'); // casarão
      for (const [wx, wy] of [[4, 5], [7, 5], [10, 5], [4, 8], [10, 8]]) r(wx, wy, 2, 2, '#ffcf4a');
      r(7, 8, 2, 3, '#1a0c06');
    } else if (th.id === 'temple') {
      r(0, 11, 16, 5, '#73573b'); r(0, 11, 16, 1, '#958d80');
      r(1, 2, 14, 2, '#958d80'); r(0, 1, 16, 1, '#6e675b');                        // frontão
      for (let px = 2; px < 15; px += 4) { r(px, 4, 2, 7, '#958d80'); r(px, 10, 2, 1, '#3fd0ff'); }
      r(7, 6, 1, 2, '#4a3018'); r(7, 5, 1, 1, '#ffb02e'); r(7, 4, 1, 1, '#fff3b0');  // tocha
    } else {
      const b = [[0, 5, 4, '#2a1a5e'], [4, 3, 3, '#3b1f7a'], [7, 6, 4, '#2a1a5e'], [11, 2, 5, '#3b1f7a']];
      for (const [bx, by, bw, bc] of b) {
        r(bx, by, bw, 11 - by, bc);
        for (let wy = by + 1; wy < 10; wy += 2) for (let wx = bx + 1; wx < bx + bw - 1; wx += 2) r(wx, wy, 1, 1, (wx + wy) % 3 ? '#ffe066' : '#2fe0e0');
      }
      r(0, 11, 16, 5, '#120e2c'); r(0, 11, 16, 1, '#ff3bd6'); r(0, 14, 16, 1, '#8b5cff');
    }
    // moldura na cor das paredes da fase
    g.strokeStyle = def.wall; g.lineWidth = Math.max(1, u);
    g.strokeRect(x + u / 2, y + u / 2, size - u, size - u);
    g.restore();
  }
  function themeOf(S) { return THEMES[((S.theme || 0) % THEMES.length + THEMES.length) % THEMES.length]; }

  // partículas no ar, por cima da cena
  function particles(th, rect, t) {
    if (!th.particle) return;
    const u = Math.min(rect.w, rect.h) / 360, N = 36;
    ctx.save();
    for (let i = 0; i < N; i++) {
      const a = hash2(i, 7), b = hash2(i, 11), c = hash2(i, 13);
      let x, y;
      if (th.particle === 'snow') {
        x = a * rect.w + Math.sin(t * 0.9 + i) * 14 * u; y = (b * rect.h + t * (18 + 30 * c) * u) % rect.h;
        ctx.globalAlpha = 0.85; ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(rect.x + ((x % rect.w) + rect.w) % rect.w, rect.y + y, (1 + c * 1.8) * u, 0, Math.PI * 2); ctx.fill();
      } else if (th.particle === 'ember') {
        x = a * rect.w + Math.sin(t * 1.7 + i * 2) * 10 * u; y = rect.h - (b * rect.h + t * (22 + 40 * c) * u) % rect.h;
        ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(t * 6 + i));
        ctx.fillStyle = c > 0.5 ? '#ffb02e' : '#ff5a1a';
        const r = (1 + c * 1.6) * u;
        ctx.fillRect(rect.x + ((x % rect.w) + rect.w) % rect.w - r, rect.y + y - r, r * 2, r * 2);
      } else if (th.particle === 'dust') {
        x = (a * rect.w + t * (60 + 80 * c) * u) % rect.w; y = b * rect.h + Math.sin(t * 2 + i) * 6 * u;
        ctx.globalAlpha = 0.35; ctx.fillStyle = '#f6dca6';
        ctx.fillRect(rect.x + x, rect.y + y, (2 + c * 5) * u, 1.2 * u);
      } else if (th.particle === 'spray') {
        x = (a * rect.w + t * (20 + 30 * c) * u) % rect.w; y = b * rect.h + Math.sin(t * 1.5 + i) * 8 * u;
        ctx.globalAlpha = 0.35 + 0.35 * Math.abs(Math.sin(t * 3 + i)); ctx.fillStyle = '#e8f6ff';
        ctx.fillRect(rect.x + x, rect.y + y, 1.6 * u, 1.6 * u);
      } else if (th.particle === 'wisp') {
        if (i % 3) continue;
        x = a * rect.w + Math.sin(t * 0.7 + i) * 30 * u; y = b * rect.h + Math.cos(t * 0.9 + i * 1.3) * 20 * u;
        const px = rect.x + ((x % rect.w) + rect.w) % rect.w, py = rect.y + ((y % rect.h) + rect.h) % rect.h, rr = (5 + 4 * c) * u;
        const gr = ctx.createRadialGradient(px, py, 0, px, py, rr);
        gr.addColorStop(0, 'rgba(190,255,200,0.9)'); gr.addColorStop(1, 'rgba(120,255,160,0)');
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 2 + i); ctx.fillStyle = gr; ctx.fillRect(px - rr, py - rr, rr * 2, rr * 2);
      } else if (th.particle === 'mote') {
        x = a * rect.w + Math.sin(t * 0.8 + i) * 10 * u; y = rect.h - (b * rect.h + t * (6 + 10 * c) * u) % rect.h;
        ctx.globalAlpha = 0.25 + 0.4 * Math.abs(Math.sin(t * 2 + i)); ctx.fillStyle = '#ffd98a';
        ctx.beginPath(); ctx.arc(rect.x + ((x % rect.w) + rect.w) % rect.w, rect.y + y, (0.8 + c) * u, 0, Math.PI * 2); ctx.fill();
      } else if (th.particle === 'leaf') {
        x = a * rect.w + t * 12 * u + Math.sin(t * 1.3 + i) * 18 * u; y = (b * rect.h + t * (12 + 16 * c) * u) % rect.h;
        ctx.globalAlpha = 0.8; ctx.fillStyle = c > 0.6 ? '#d9e05a' : c > 0.3 ? '#7fcf4a' : '#e8a23a';
        ctx.beginPath(); ctx.ellipse(rect.x + ((x % rect.w) + rect.w) % rect.w, rect.y + y, 3 * u, 1.4 * u, t * 2 + i, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  // rastro do Comilão (hora em que ele passou por cada casa)
  const TRAIL_T = 4.5;
  let trail = null, trailKey = '', trailCol = '#f00';
  function updTrail(S) {
    const m = S.maze, key = S.mazeIndex + ':' + S.pac + ':' + m.w + 'x' + m.h;
    if (!trail || trail.length !== m.w * m.h) trail = new Float64Array(m.w * m.h);
    if (trailKey !== key || S.phase === 'ready' || S.phase === 'gameover') { trail.fill(-1e9); trailKey = key; }
    trailCol = PLAYER_COLORS[S.pac] || '#f00';
    const p = S.ents[S.pac];
    if (!p || S.phase !== 'play') return;
    const tx = ((Math.round(p.x) % m.w) + m.w) % m.w, ty = Math.round(p.y);
    if (ty < 0 || ty >= m.h) return;
    const i = ty * m.w + tx;
    if (trail[i] > S.time) trail.fill(-1e9); // relógio voltou (nova partida)
    trail[i] = S.time;
  }
  // 32 bits 3D: a visão 3D é desenhada pequena (pixels grandes) e ampliada sem suavizar
  const pxCanvases = [];
  let pxIdx = 0, pxFrame = -1;
  function world3D(S, rect, eye, visPac) {
    if (gfxStyle !== 'gba3d') return world3DRaw(S, rect, eye, visPac);
    if (pxFrame !== S.time) { pxFrame = S.time; pxIdx = 0; }
    const f = Math.max(1.5, Math.min(rect.w, rect.h) / 170);
    const lw = Math.max(8, Math.ceil(rect.w / f)), lh = Math.max(8, Math.ceil(rect.h / f));
    const c = pxCanvases[pxIdx] || (pxCanvases[pxIdx] = document.createElement('canvas'));
    pxIdx = (pxIdx + 1) % 8;
    if (c.width !== lw || c.height !== lh) { c.width = lw; c.height = lh; }
    const main = ctx;
    ctx = c.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, lw, lh); ctx.imageSmoothingEnabled = false;
    try { world3DRaw(S, { x: 0, y: 0, w: lw, h: lh }, eye, visPac); }
    finally { ctx = main; }
    const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
    ctx.drawImage(c, 0, 0, lw, lh, rect.x, rect.y, lw * f, lh * f);
    ctx.imageSmoothingEnabled = sm;
  }
  function world3DRaw(S, rect, eye, visPac) {
    const m = S.maze;
    const A = 1.02, sinA = Math.sin(A), cosA = Math.cos(A);
    const DIST = 8.5;
    const th = themeOf(S), WALLH = th.wallH || 0.6; // paredes baixas no píer (é água)
    const F = DIST * Math.min(rect.w, rect.h * 1.7) / 10.5;
    const cx = rect.x + rect.w / 2, cy = rect.y + rect.h * 0.62;
    const camX = eye.x, camY = Math.max(3, Math.min(m.h - 3, eye.y));
    const proj = (dx, dy, z) => {
      const depth = DIST - dy * sinA - z * cosA;
      if (depth < 0.6) return null;
      const k = F / depth;
      return { x: cx + dx * k, y: cy + (dy * cosA - z * sinA) * k, k };
    };
    const quad = (pts, color) => {
      if (pts.some(q => !q)) return;
      ctx.fillStyle = color; ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath(); ctx.fill();
    };
    const VR = eye.eagle ? VISION_EAGLE : VISION; // fantasma com visão de águia enxerga mais longe
    const light = (wx, wy) => {
      const dx = wrapDx(wx - eye.x, m.w), dy = wy - eye.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < VR * 0.7) return 1;
      return Math.max(0.13, 1 - (d - VR * 0.7) / (VR * 0.45));
    };
    // fora do labirinto não há repetição: uma coluna de paredes fecha as bordas e o túnel termina num portal
    const out = (x) => x < 0 || x >= m.w;
    const isW = (x, y) => out(x) ? (x >= -1 && x <= m.w) : m.tile(x, y) === T_WALL;
    const flashMaze = S.phase === 'cleared' && Math.floor(S.time * 5) % 2 === 0;
    const cTop = flashMaze ? '#ffffff' : (th.top || m.wall), cFront = th.front || shade(m.wall, -0.5), cSide = th.side || shade(m.wall, -0.32);
    const dotCol = th.dot || m.dotColor, pelCol = th.pellet || m.dotColor;
    const wrapX = (tx) => ((tx % m.w) + m.w) % m.w;
    const line = (a, b, color, w) => { if (!a || !b) return; ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); };

    function floorDetail(th, tx, ty, dx, dy) {
      const h = hash2(tx, ty), h2 = hash2(tx, ty, 1), h3 = hash2(tx, ty, 2);
      const px = dx - 0.35 + h2 * 0.7, py = dy - 0.35 + h3 * 0.7;
      if (th.id === 'grass') {
        if (h < 0.35) { const q = proj(px, py, 0), r = proj(px + 0.04, py, 0.16), r2 = proj(px + 0.12, py + 0.02, 0.12); if (q) { const w = q.k * 0.025; line(q, r, '#3f9a2e', w); line(q, r2, '#3f9a2e', w); } }
        if (h > 0.94) { const q = proj(px, py, 0.02); if (q) { ctx.fillStyle = h2 > 0.5 ? '#fff' : '#ffe14d'; ctx.beginPath(); ctx.arc(q.x, q.y, q.k * 0.045, 0, Math.PI * 2); ctx.fill(); } }
      } else if (th.id === 'desert') {
        if (h < 0.3) { const q = proj(px, py, 0); if (q) { ctx.fillStyle = '#c9a466'; ctx.beginPath(); ctx.ellipse(q.x, q.y, q.k * 0.06, q.k * 0.03, 0, 0, Math.PI * 2); ctx.fill(); } }
        else if (h < 0.55) line(proj(dx - 0.3, py, 0), proj(dx + 0.3, py + 0.05, 0), '#d6b676', proj(dx, dy, 0) ? proj(dx, dy, 0).k * 0.02 : 1);
      } else if (th.id === 'lava') {
        if (h < 0.28) {
          ctx.globalAlpha *= 0.6 + 0.4 * Math.sin(S.time * 3 + tx + ty);
          line(proj(px - 0.2, py - 0.1, 0), proj(px, py + 0.05, 0), '#ff6a1a', Math.max(1, (proj(px, py, 0) || { k: 10 }).k * 0.03));
          line(proj(px, py + 0.05, 0), proj(px + 0.22, py - 0.04, 0), '#ff9a2a', Math.max(1, (proj(px, py, 0) || { k: 10 }).k * 0.025));
        }
      } else if (th.id === 'pier') {
        // tábuas do píer
        const k = (proj(dx, dy, 0) || { k: 10 }).k, w = Math.max(1, k * 0.018);
        for (const oy of [-0.17, 0.17]) line(proj(dx - 0.5, dy + oy, 0), proj(dx + 0.5, dy + oy, 0), '#7e5631', w);
        const sx = dx - 0.5 + ((tx * 7 + ty * 3) % 3) * 0.33 + 0.16;
        line(proj(sx, dy - 0.17, 0), proj(sx, dy + 0.17, 0), '#7e5631', w);
        if (h < 0.4) { const q = proj(px, dy - 0.3, 0.005); if (q) { ctx.fillStyle = '#4a3018'; ctx.fillRect(q.x - k * 0.012, q.y - k * 0.008, k * 0.024, k * 0.016); } }
      } else if (th.id === 'grave') {
        if (h < 0.35) { const q = proj(px, py, 0), r = proj(px + 0.04, py, 0.14), r2 = proj(px - 0.06, py + 0.02, 0.1); if (q) { const w = q.k * 0.022; line(q, r, '#33402e', w); line(q, r2, '#33402e', w); } }
        else if (h < 0.45) { const q = proj(px, py, 0.01); if (q) { ctx.fillStyle = '#7b8478'; ctx.beginPath(); ctx.ellipse(q.x, q.y, q.k * 0.05, q.k * 0.025, 0, 0, Math.PI * 2); ctx.fill(); } }
      } else if (th.id === 'mansion') {
        // desenho do tapete: losango dourado
        const k = (proj(dx, dy, 0) || { k: 10 }).k, w = Math.max(1, k * 0.016), c = '#c99a3a';
        const a1 = proj(dx, dy - 0.3, 0), a2 = proj(dx + 0.3, dy, 0), a3 = proj(dx, dy + 0.3, 0), a4 = proj(dx - 0.3, dy, 0);
        line(a1, a2, c, w); line(a2, a3, c, w); line(a3, a4, c, w); line(a4, a1, c, w);
        const q = proj(dx, dy, 0.003); if (q) { ctx.fillStyle = '#e8c06a'; ctx.fillRect(q.x - k * 0.02, q.y - k * 0.01, k * 0.04, k * 0.02); }
      } else if (th.id === 'temple') {
        const k = (proj(dx, dy, 0) || { k: 10 }).k, w = Math.max(1, k * 0.02), c = '#4f3a26';
        line(proj(dx - 0.5, dy - 0.5, 0), proj(dx + 0.5, dy - 0.5, 0), c, w); line(proj(dx - 0.5, dy - 0.5, 0), proj(dx - 0.5, dy + 0.5, 0), c, w);
        if (h < 0.15) line(proj(px - 0.2, py, 0), proj(px + 0.1, py + 0.12, 0), '#3e2d1d', w * 0.8);
      } else if (th.id === 'ice') {
        if (h < 0.12) {
          const q = proj(px, py, 0.01); if (!q) return;
          const tw = 0.5 + 0.5 * Math.sin(S.time * 4 + h2 * 20), r = q.k * 0.09 * tw;
          ctx.fillStyle = '#ffffff'; ctx.fillRect(q.x - r, q.y - q.k * 0.008, r * 2, q.k * 0.016); ctx.fillRect(q.x - q.k * 0.008, q.y - r * 0.6, q.k * 0.016, r * 1.2);
        } else if (h < 0.3) line(proj(px - 0.25, py, 0), proj(px + 0.2, py + 0.15, 0), '#b9dcf4', Math.max(1, (proj(px, py, 0) || { k: 10 }).k * 0.015));
      }
    }
    function topColor(tx, ty) {
      if (flashMaze) return '#ffffff';
      if (th.id === 'pier') return WATER[Math.max(0, Math.min(5, Math.round(2.5 + 2.5 * Math.sin(S.time * 1.6 + tx * 0.8 + ty * 0.5))))];
      if (th.id === 'lava') return LAVA[Math.max(0, Math.min(7, Math.round(3.5 + 3.5 * Math.sin(S.time * 2.2 + tx * 0.9 + ty * 0.6))))];
      return cTop;
    }
    function topDetail(tx, ty, dx, dy) {
      if (th.id === 'grass') {
        for (let k = 0; k < 3; k++) {
          const q = proj(dx - 0.35 + hash2(tx, ty, 10 + k) * 0.7, dy - 0.35 + hash2(tx, ty, 20 + k) * 0.7, WALLH + 0.01);
          if (q) { ctx.fillStyle = k ? '#4fae3c' : '#1f6a20'; ctx.beginPath(); ctx.arc(q.x, q.y, q.k * 0.08, 0, Math.PI * 2); ctx.fill(); }
        }
      } else if (th.id === 'pier') {
        // marolinhas na água
        const ph = (S.time * 0.6 + hash2(tx, ty, 6)) % 1;
        const q = proj(dx - 0.3 + ph * 0.6, dy + (hash2(tx, ty, 7) - 0.5) * 0.6, WALLH + 0.01);
        if (q) { ctx.strokeStyle = 'rgba(220,240,255,0.7)'; ctx.lineWidth = Math.max(1, q.k * 0.018); ctx.beginPath(); ctx.ellipse(q.x, q.y, q.k * 0.12, q.k * 0.03, 0, Math.PI, Math.PI * 2); ctx.stroke(); }
      } else if (th.id === 'grave') {
        for (let k = 0; k < 2; k++) {
          const q = proj(dx - 0.3 + hash2(tx, ty, 10 + k) * 0.6, dy - 0.3 + hash2(tx, ty, 20 + k) * 0.6, WALLH + 0.01);
          if (q) { ctx.fillStyle = k ? '#4f6a45' : '#3e5636'; ctx.beginPath(); ctx.ellipse(q.x, q.y, q.k * 0.12, q.k * 0.05, 0, 0, Math.PI * 2); ctx.fill(); }
        }
      } else if (th.id === 'mansion') {
        const a = proj(dx - 0.42, dy + 0.42, WALLH + 0.005), b = proj(dx + 0.42, dy + 0.42, WALLH + 0.005);
        if (a && b) line(a, b, '#c99a3a', Math.max(1, a.k * 0.03));
      } else if (th.id === 'temple') {
        const c = '#5a5348', w = Math.max(1, ((proj(dx, dy, WALLH) || { k: 10 }).k) * 0.025);
        const p1 = proj(dx - 0.25, dy - 0.25, WALLH + 0.005), p2 = proj(dx + 0.25, dy - 0.25, WALLH + 0.005), p3 = proj(dx + 0.25, dy + 0.25, WALLH + 0.005), p4 = proj(dx - 0.25, dy + 0.25, WALLH + 0.005);
        line(p1, p2, c, w); line(p2, p3, c, w); line(p3, p4, c, w); line(p4, p1, c, w);
        const e = proj(dx, dy, WALLH + 0.006); if (e) { ctx.fillStyle = '#3fd0ff'; ctx.globalAlpha *= 0.5 + 0.3 * Math.sin(S.time * 2 + tx + ty); ctx.beginPath(); ctx.arc(e.x, e.y, e.k * 0.04, 0, Math.PI * 2); ctx.fill(); }
      } else if (th.id === 'ice') {
        const q = proj(dx - 0.2, dy - 0.15, WALLH + 0.01);
        if (q) { ctx.fillStyle = '#e4f4ff'; ctx.beginPath(); ctx.ellipse(q.x, q.y, q.k * 0.18, q.k * 0.05, 0, 0, Math.PI * 2); ctx.fill(); }
      } else if (th.id === 'lava') {
        const q = proj(dx + hash2(tx, ty, 5) * 0.5 - 0.25, dy, WALLH + 0.01);
        if (q) { ctx.fillStyle = '#fff3b0'; ctx.globalAlpha *= 0.5 + 0.5 * Math.sin(S.time * 5 + tx * 3); ctx.beginPath(); ctx.arc(q.x, q.y, q.k * 0.05, 0, Math.PI * 2); ctx.fill(); }
      }
    }

    // enfeites em alguns blocos: árvores (jardim), pinheiros com neve (gelo), cactos (deserto)
    function decor(tx, ty, dx, dy) {
      if (th.id === 'neon' || th.id === 'lava') return;
      if (hash2(tx, ty, 77) > (th.id === 'pier' ? 0.08 : th.id === 'temple' ? 0.22 : 0.16)) return;
      const ox2 = (hash2(tx, ty, 78) - 0.5) * 0.3, oy2 = (hash2(tx, ty, 79) - 0.5) * 0.3;
      const P = (z, ddx = 0) => proj(dx + ox2 + ddx, dy + oy2, z);
      const b = P(WALLH);
      if (!b) return;
      const k = b.k;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(b.x, b.y, k * 0.22, k * 0.08, 0, 0, Math.PI * 2); ctx.fill();
      ctx.lineCap = 'round';
      const blob = (z, ddx, r, c) => { const q = P(z, ddx); if (q) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(q.x, q.y, q.k * r, 0, Math.PI * 2); ctx.fill(); } };
      const flame = (z, r) => { const f = 0.8 + 0.25 * Math.sin(S.time * 14 + tx * 3 + ty); blob(z + 0.02, 0, r * 1.6 * f, 'rgba(255,170,60,0.35)'); blob(z, 0, r * f, '#ffb02e'); blob(z - 0.01, 0, r * 0.5 * f, '#fff3b0'); };
      if (th.id === 'pier') {
        // poste de amarração saindo da água (às vezes com boia)
        if (hash2(tx, ty, 82) > 0.5) {
          line(b, P(WALLH + 0.45), '#4a2e16', k * 0.14); line(b, P(WALLH + 0.45), '#7a5028', k * 0.08);
          blob(WALLH + 0.46, 0, 0.075, '#5a3a1c');
        } else {
          const q = P(WALLH + 0.04); if (q) { ctx.lineWidth = q.k * 0.06; ctx.strokeStyle = '#ff4a3a'; ctx.beginPath(); ctx.ellipse(q.x, q.y, q.k * 0.17, q.k * 0.07, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = '#fff'; ctx.setLineDash([q.k * 0.08, q.k * 0.1]); ctx.stroke(); ctx.setLineDash([]); }
        }
      } else if (th.id === 'grave') {
        if (hash2(tx, ty, 82) > 0.45) {
          // lápide
          const l = P(WALLH, -0.17), r = P(WALLH, 0.17), lt = P(WALLH + 0.36, -0.17), rt = P(WALLH + 0.36, 0.17), top = P(WALLH + 0.48);
          if (l && r && lt && rt && top) {
            ctx.fillStyle = '#9aa39b'; ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(lt.x, lt.y);
            ctx.quadraticCurveTo(top.x - (rt.x - lt.x) * 0.1, top.y - (lt.y - top.y) * 0.4, rt.x, rt.y); ctx.lineTo(r.x, r.y); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = '#5d665f'; ctx.lineWidth = Math.max(1, k * 0.02); ctx.stroke();
            line(P(WALLH + 0.12), P(WALLH + 0.36), '#5d665f', k * 0.03); line(P(WALLH + 0.28, -0.07), P(WALLH + 0.28, 0.07), '#5d665f', k * 0.03);
          }
        } else {
          // árvore seca
          const c = '#3a2a1e', w = k * 0.07;
          line(b, P(WALLH + 0.6), c, w);
          line(P(WALLH + 0.32), P(WALLH + 0.55, -0.2), c, w * 0.6); line(P(WALLH + 0.55, -0.2), P(WALLH + 0.7, -0.26), c, w * 0.4);
          line(P(WALLH + 0.42), P(WALLH + 0.66, 0.2), c, w * 0.55); line(P(WALLH + 0.6), P(WALLH + 0.78, 0.06), c, w * 0.4);
        }
      } else if (th.id === 'mansion') {
        // castiçal com três velas
        const g = '#d8a840', w = k * 0.035;
        line(b, P(WALLH + 0.32), g, w); line(P(WALLH + 0.3, -0.14), P(WALLH + 0.3, 0.14), g, w);
        for (const o of [-0.14, 0, 0.14]) { line(P(WALLH + 0.3, o), P(WALLH + 0.42, o), '#fff6dc', k * 0.04); const q = P(WALLH + 0.48, o); if (q) { const f = 0.8 + 0.25 * Math.sin(S.time * 13 + o * 40 + tx); ctx.fillStyle = 'rgba(255,170,60,0.35)'; ctx.beginPath(); ctx.arc(q.x, q.y, q.k * 0.08 * f, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ffcf4a'; ctx.beginPath(); ctx.arc(q.x, q.y, q.k * 0.035 * f, 0, Math.PI * 2); ctx.fill(); } }
      } else if (th.id === 'temple') {
        // tocha
        line(b, P(WALLH + 0.3), '#4a3018', k * 0.07);
        flame(WALLH + 0.38, 0.07);
      } else if (th.id === 'desert') {
        const top = P(WALLH + 0.62), a1 = P(WALLH + 0.3, -0.16), a1t = P(WALLH + 0.48, -0.16), a2 = P(WALLH + 0.4, 0.15), a2t = P(WALLH + 0.55, 0.15);
        const body = (w, c) => { line(b, top, c, w); line(P(WALLH + 0.3), a1, c, w * 0.62); line(a1, a1t, c, w * 0.62); line(P(WALLH + 0.4), a2, c, w * 0.62); line(a2, a2t, c, w * 0.62); };
        body(k * 0.2, '#1f6b2c'); body(k * 0.13, '#2f9a3f');
        line(P(WALLH + 0.05, -0.02), P(WALLH + 0.58, -0.02), '#5cc46a', k * 0.03);
        if (hash2(tx, ty, 80) > 0.5) { const f = P(WALLH + 0.66); if (f) { ctx.fillStyle = '#ff6fa8'; ctx.beginPath(); ctx.arc(f.x, f.y, k * 0.05, 0, Math.PI * 2); ctx.fill(); } }
      } else if (th.id === 'grass') {
        line(b, P(WALLH + 0.42), '#5a3a1c', k * 0.13); line(b, P(WALLH + 0.42), '#7a5228', k * 0.07);
        blob(WALLH + 0.62, -0.14, 0.2, '#1f6a22'); blob(WALLH + 0.62, 0.14, 0.2, '#1f6a22'); blob(WALLH + 0.78, 0, 0.24, '#2a8a2c');
        blob(WALLH + 0.66, -0.1, 0.15, '#34a336'); blob(WALLH + 0.84, -0.06, 0.12, '#58c64c');
        if (hash2(tx, ty, 81) > 0.6) { blob(WALLH + 0.7, 0.12, 0.04, '#ff4d4d'); blob(WALLH + 0.82, 0.05, 0.04, '#ff4d4d'); }
      } else {
        line(b, P(WALLH + 0.22), '#5a3a1c', k * 0.1);
        const tri = (z0, z1, half, c, snow) => {
          const l = P(z0, -half), r = P(z0, half), t = P(z1);
          if (!l || !r || !t) return;
          ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(r.x, r.y); ctx.lineTo(t.x, t.y); ctx.closePath(); ctx.fill();
          const ml = P(z1 - (z1 - z0) * 0.4, -half * 0.4), mr = P(z1 - (z1 - z0) * 0.4, half * 0.4);
          if (ml && mr) { ctx.fillStyle = snow; ctx.beginPath(); ctx.moveTo(ml.x, ml.y); ctx.lineTo(mr.x, mr.y); ctx.lineTo(t.x, t.y); ctx.closePath(); ctx.fill(); }
        };
        tri(WALLH + 0.15, WALLH + 0.55, 0.3, '#1d5b3a', '#ffffff');
        tri(WALLH + 0.38, WALLH + 0.78, 0.24, '#24704a', '#ffffff');
        tri(WALLH + 0.6, WALLH + 0.98, 0.17, '#2c8456', '#ffffff');
      }
      ctx.lineCap = 'butt';
    }
    function frontDetail(tx, ty, dx, dy) {
      const yF = dy + 0.5, k = (proj(dx, yF, 0) || { k: 10 }).k;
      if (th.id === 'desert') {
        const w = Math.max(1, k * 0.02), c = '#6a3519';
        line(proj(dx - 0.5, yF, WALLH * 0.5), proj(dx + 0.5, yF, WALLH * 0.5), c, w);
        const o = (tx & 1) ? 0 : 0.5;
        line(proj(dx - 0.5 + o, yF, WALLH * 0.5), proj(dx - 0.5 + o, yF, WALLH), c, w);
        line(proj(dx, yF, 0), proj(dx, yF, WALLH * 0.5), c, w);
      } else if (th.id === 'ice') {
        quad([proj(dx - 0.32, yF, 0.05), proj(dx - 0.2, yF, 0.05), proj(dx - 0.02, yF, WALLH - 0.05), proj(dx - 0.14, yF, WALLH - 0.05)], '#d4f0ff');
      } else if (th.id === 'lava') {
        const a = ctx.globalAlpha;
        ctx.globalAlpha = a * (0.7 + 0.3 * Math.sin(S.time * 3 + tx));
        quad([proj(dx - 0.5, yF, 0), proj(dx + 0.5, yF, 0), proj(dx + 0.5, yF, 0.07), proj(dx - 0.5, yF, 0.07)], '#ff5a12');
        line(proj(dx - 0.2, yF, 0.07), proj(dx - 0.05, yF, 0.32), '#ff7a1a', Math.max(1, k * 0.025));
        ctx.globalAlpha = a;
      } else if (th.id === 'pier') {
        // corrimão de madeira na beira do píer (lado de quem anda, na frente da água)
        const yR = yF + 0.06, w = Math.max(1, k * 0.035);
        line(proj(dx - 0.5, yR, 0.3), proj(dx + 0.5, yR, 0.3), '#8a5a2e', w * 1.3);
        line(proj(dx - 0.5, yR, 0.16), proj(dx + 0.5, yR, 0.16), '#7a4e26', w);
        for (const o of [-0.45, 0.05]) line(proj(dx + o, yR, 0), proj(dx + o, yR, 0.34), '#5e3b1c', w * 1.6);
      } else if (th.id === 'grave') {
        const w = Math.max(1, k * 0.018), c = '#323a35';
        line(proj(dx - 0.5, yF, WALLH * 0.5), proj(dx + 0.5, yF, WALLH * 0.5), c, w);
        const o = (tx & 1) ? 0.25 : -0.25;
        line(proj(dx + o, yF, WALLH * 0.5), proj(dx + o, yF, WALLH), c, w); line(proj(dx - o, yF, 0), proj(dx - o, yF, WALLH * 0.5), c, w);
        if (hash2(tx, ty, 50) < 0.4) quad([proj(dx - 0.4, yF, WALLH * 0.6), proj(dx - 0.1, yF, WALLH * 0.6), proj(dx - 0.15, yF, WALLH), proj(dx - 0.4, yF, WALLH)], '#3f5a38');
      } else if (th.id === 'mansion') {
        const w = Math.max(1, k * 0.018), c = '#4a2c16';
        line(proj(dx - 0.5, yF, 0.12), proj(dx + 0.5, yF, 0.12), '#c99a3a', w * 1.2);
        line(proj(dx - 0.5, yF, WALLH - 0.03), proj(dx + 0.5, yF, WALLH - 0.03), '#c99a3a', w);
        for (const o of [-0.25, 0.25]) { const a1 = proj(dx + o - 0.17, yF, 0.2), a2 = proj(dx + o + 0.17, yF, 0.2), a3 = proj(dx + o + 0.17, yF, WALLH - 0.1), a4 = proj(dx + o - 0.17, yF, WALLH - 0.1); line(a1, a2, c, w); line(a2, a3, c, w); line(a3, a4, c, w); line(a4, a1, c, w); }
      } else if (th.id === 'temple') {
        const a = ctx.globalAlpha;
        ctx.globalAlpha = a * (0.75 + 0.25 * Math.sin(S.time * 2.5 + tx * 0.7));
        quad([proj(dx - 0.5, yF, 0.02), proj(dx + 0.5, yF, 0.02), proj(dx + 0.5, yF, 0.07), proj(dx - 0.5, yF, 0.07)], '#3fd0ff');
        ctx.globalAlpha = a;
        line(proj(dx - 0.3, yF, 0.22), proj(dx + 0.3, yF, 0.22), '#4b453b', Math.max(1, k * 0.02));
        line(proj(dx - 0.3, yF, 0.45), proj(dx + 0.3, yF, 0.45), '#4b453b', Math.max(1, k * 0.02));
      } else if (th.id === 'grass') {
        for (let i = 0; i < 2; i++) {
          const q = proj(dx - 0.3 + hash2(tx, ty, 30 + i) * 0.6, yF, 0.12 + hash2(tx, ty, 40 + i) * 0.4);
          if (q) { ctx.fillStyle = '#2e7f2a'; ctx.beginPath(); ctx.arc(q.x, q.y, q.k * 0.06, 0, Math.PI * 2); ctx.fill(); }
        }
      }
    }
    // portal: um redemoinho brilhante de pé no fim do túnel (sempre virado para a câmera)
    function portal(px, dy, face) {
      const base = proj(px + face * 0.05, dy, 0), c = proj(px + face * 0.05, dy, 0.66);
      if (!base || !c) return;
      const k = c.k, rx = k * 0.36, ry = k * 0.52, a0 = ctx.globalAlpha;
      // sombra/brilho no chão
      ctx.fillStyle = 'rgba(140,90,255,0.45)'; ctx.beginPath(); ctx.ellipse(base.x, base.y, k * 0.5, k * 0.16, 0, 0, Math.PI * 2); ctx.fill();
      // aro de pedra
      ctx.fillStyle = '#3a2a5a'; ctx.beginPath(); ctx.ellipse(c.x, c.y, rx * 1.22, ry * 1.16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = a0 * (0.6 + 0.25 * Math.sin(S.time * 5));
      ctx.fillStyle = '#a066ff'; ctx.beginPath(); ctx.ellipse(c.x, c.y, rx * 1.12, ry * 1.08, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = a0;
      const g = ctx.createRadialGradient(c.x, c.y, 1, c.x, c.y, ry);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.22, '#a8f6ff'); g.addColorStop(0.6, '#3f7bff'); g.addColorStop(1, '#2a0d8a');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
      // espiral girando
      ctx.save(); ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
      ctx.lineWidth = Math.max(1, k * 0.035); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineCap = 'round';
      for (let arm = 0; arm < 3; arm++) {
        ctx.beginPath();
        for (let i = 0; i <= 20; i++) {
          const t = i / 20, an = S.time * 3.2 * face + arm * 2.094 + t * 4.8;
          const x = c.x + Math.cos(an) * rx * t, y = c.y + Math.sin(an) * ry * t;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore(); ctx.lineCap = 'butt';
      ctx.lineWidth = Math.max(1.5, k * 0.04); ctx.strokeStyle = '#e2c8ff'; ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
      // faíscas em volta
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 5; i++) {
        const an = S.time * 2.2 + i * 1.256, r = 1.15 + 0.08 * Math.sin(S.time * 7 + i);
        ctx.beginPath(); ctx.arc(c.x + Math.cos(an) * rx * r, c.y + Math.sin(an) * ry * r, k * 0.028, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = a0;
    }
    ctx.save();
    ctx.beginPath(); ctx.rect(rect.x, rect.y, rect.w, rect.h); ctx.clip();
    // céu/fundo
    const bg = ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.h);
    bg.addColorStop(0, th.sky[0]); bg.addColorStop(1, th.sky[1]);
    ctx.fillStyle = bg; ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    const x0 = Math.floor(camX) - 17, x1 = Math.ceil(camX) + 17;
    const y0 = Math.max(0, Math.floor(camY) - 18), y1 = Math.min(m.h - 1, Math.ceil(camY) + 6);
    const ox = camX, oy = camY;
    // chão
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (isW(tx, ty) || out(tx)) continue;
      const dx = tx - ox, dy = ty - oy;
      ctx.globalAlpha = light(tx, ty);
      quad([proj(dx - 0.5, dy - 0.5, 0), proj(dx + 0.5, dy - 0.5, 0), proj(dx + 0.5, dy + 0.5, 0), proj(dx - 0.5, dy + 0.5, 0)],
        ((tx + ty) & 1) ? th.floor[0] : th.floor[1]);
      // rastro do Comilão: o chão por onde ele passou fica da cor dele e vai apagando
      if (trail && ty >= 0 && ty < m.h) {
        const age = S.time - trail[ty * m.w + wrapX(tx)];
        if (age >= 0 && age < TRAIL_T) {
          const lt = ctx.globalAlpha;
          ctx.globalAlpha = lt * 0.75 * (age < TRAIL_T * 0.6 ? 1 : 1 - (age - TRAIL_T * 0.6) / (TRAIL_T * 0.4));
          quad([proj(dx - 0.5, dy - 0.5, 0.005), proj(dx + 0.5, dy - 0.5, 0.005), proj(dx + 0.5, dy + 0.5, 0.005), proj(dx - 0.5, dy + 0.5, 0.005)], trailCol);
          ctx.globalAlpha = lt;
        }
      }
      floorDetail(th, wrapX(tx), ty, dx, dy);
    }
    // personagens por linha
    const flash = S.power > 0 && S.power < 2 && Math.floor(S.time * 6) % 2 === 0;
    const sprites = [];
    S.ents.forEach((e, i) => {
      if (e.role === 'off') return;
      if (e.role === 'pac') { if (!visPac(e)) return; }
      sprites.push({ e, i, row: Math.round(e.y), y: e.y });
    });
    if (S.fruit) sprites.push({ fruit: S.fruit, row: S.fruit.y, y: S.fruit.y });
    sprites.sort((a, b) => a.y - b.y);
    const drawSprite = (sp) => {
      const o = sp.e || sp.fruit;
      const dx = o.x - ox, dy = o.y - oy; // sem repetir o outro lado: quem está lá aparece só depois do portal
      const base = proj(dx, dy, 0), mid = proj(dx, dy, 0.45);
      if (!base || !mid) return;
      ctx.globalAlpha = sp.e && sp.i === eye.i ? 1 : light(o.x, o.y);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath(); ctx.ellipse(base.x, base.y, base.k * 0.38, base.k * 0.14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.translate(mid.x, mid.y); const sc = mid.k / TS; ctx.scale(sc, sc);
      if (sp.fruit) drawFruit(ctx, 0, 0, sp.fruit.type, S.time);
      else if (sp.e.role === 'pac') {
        const death = S.phase === 'caught' ? Math.min(1, Math.max(0, ((S.info.caughtDur || 1.8) - S.phaseTimer) / 1.8)) : null;
        drawEaterSkin(ctx, sp.e.dir || sp.e.face || 4, PLAYER_COLORS[S.pac], S.phase === 'play' && sp.e.dir ? S.time : 0.05, death, 0, gfxStyle === 'gba3d');
      } else drawGhostSkin(ctx, sp.e.dir, PLAYER_COLORS[sp.i], S.time, { fright: sp.e.fright, flash, eyes: sp.e.gs === GS_EYES || sp.e.gs === GS_ENTER }, gfxStyle === 'gba3d');
      ctx.restore();
    };
    let si = 0;
    for (let ty = y0; ty <= y1; ty++) {
      // bolinhas da linha
      for (let tx = x0; tx <= x1; tx++) {
        if (out(tx)) continue;
        const d = S.dots[m.idx(tx, ty)];
        if (!d) continue;
        const dx = tx - ox, dy = ty - oy;
        ctx.globalAlpha = light(tx, ty);
        if (d === 1) {
          const q = proj(dx, dy, 0.12); if (!q) continue;
          const r = q.k * 0.09;
          if (th.dotEdge) { ctx.fillStyle = th.dotEdge; ctx.fillRect(q.x - r * 1.5, q.y - r * 1.5, r * 3, r * 3); }
          ctx.fillStyle = dotCol; ctx.fillRect(q.x - r, q.y - r, r * 2, r * 2);
        } else {
          const q = proj(dx, dy, 0.3 + Math.sin(S.time * 4 + tx) * 0.08); if (!q) continue;
          const g = ctx.createRadialGradient(q.x - q.k * 0.08, q.y - q.k * 0.08, 1, q.x, q.y, q.k * 0.24);
          g.addColorStop(0, '#fff'); g.addColorStop(1, pelCol);
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q.x, q.y, q.k * 0.22, 0, Math.PI * 2); ctx.fill();
        }
      }
      // porta da casa
      if (m.door.y === ty) {
        const dx = wrapDx(m.door.x - ox, m.w), dy = ty - oy;
        ctx.globalAlpha = light(m.door.x, ty);
        quad([proj(dx - 0.5, dy, 0), proj(dx + 0.5, dy, 0), proj(dx + 0.5, dy, 0.18), proj(dx - 0.5, dy, 0.18)], '#ffb3e6');
      }
      // personagens que estão atrás desta linha de paredes
      while (si < sprites.length && sprites[si].y < ty + 0.5) drawSprite(sprites[si++]);
      // paredes da linha, de fora para dentro
      const xs = [];
      for (let tx = x0; tx <= x1; tx++) if (isW(tx, ty)) xs.push(tx);
      xs.sort((a, b) => Math.abs(b - ox) - Math.abs(a - ox));
      for (const tx of xs) {
        const dx = tx - ox, dy = ty - oy;
        ctx.globalAlpha = light(tx, ty);
        if (dx + 0.5 < 0 && !isW(tx + 1, ty)) quad([proj(dx + 0.5, dy - 0.5, 0), proj(dx + 0.5, dy + 0.5, 0), proj(dx + 0.5, dy + 0.5, WALLH), proj(dx + 0.5, dy - 0.5, WALLH)], cSide);
        if (dx - 0.5 > 0 && !isW(tx - 1, ty)) quad([proj(dx - 0.5, dy - 0.5, 0), proj(dx - 0.5, dy + 0.5, 0), proj(dx - 0.5, dy + 0.5, WALLH), proj(dx - 0.5, dy - 0.5, WALLH)], cSide);
        if (!isW(tx, ty + 1)) { quad([proj(dx - 0.5, dy + 0.5, 0), proj(dx + 0.5, dy + 0.5, 0), proj(dx + 0.5, dy + 0.5, WALLH), proj(dx - 0.5, dy + 0.5, WALLH)], cFront); frontDetail(wrapX(tx), ty, dx, dy); ctx.globalAlpha = light(tx, ty); }
        quad([proj(dx - 0.52, dy - 0.52, WALLH), proj(dx + 0.52, dy - 0.52, WALLH), proj(dx + 0.52, dy + 0.52, WALLH), proj(dx - 0.52, dy + 0.52, WALLH)], topColor(wrapX(tx), ty));
        topDetail(wrapX(tx), ty, dx, dy); ctx.globalAlpha = light(tx, ty);
        decor(wrapX(tx), ty, dx, dy);
        // portal na saída do túnel
        if ((tx === -1 || tx === m.w) && !out(tx === -1 ? 0 : m.w - 1) && m.tile(tx === -1 ? 0 : m.w - 1, ty) !== T_WALL) portal(tx === -1 ? dx + 0.5 : dx - 0.5, dy, tx === -1 ? 1 : -1);
        if (m.door && m.door.y === ty + 1 && m.door.x === tx) {} // porta desenhada abaixo
      }
    }
    while (si < sprites.length) drawSprite(sprites[si++]);
    // "raio-X": o próprio fantasma aparece por cima mesmo atrás de paredes
    const me = sprites.find(sp => sp.e && sp.i === eye.i);
    if (me) {
      const q = proj(wrapDx(eye.x - ox, m.w), eye.y - oy, 0.45);
      if (q) {
        ctx.save(); ctx.globalAlpha = 0.35; ctx.translate(q.x, q.y); const sc = q.k / TS; ctx.scale(sc, sc);
        if (eye.role === 'pac') drawEaterSkin(ctx, eye.dir || eye.face || 4, PLAYER_COLORS[S.pac], S.time, null, 0, gfxStyle === 'gba3d');
        else drawGhostSkin(ctx, eye.dir, PLAYER_COLORS[eye.i], S.time, { fright: eye.fright, flash, eyes: eye.gs === GS_EYES || eye.gs === GS_ENTER }, gfxStyle === 'gba3d');
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    // pontuações flutuantes
    for (const f of fx) {
      const q = proj(wrapDx(f.x - ox, m.w), f.y - oy, 1.2 + (1.3 - f.t) * 0.8);
      if (!q) continue;
      ctx.globalAlpha = Math.min(1, f.t / 0.4);
      textC(f.text, q.x, q.y, Math.max(9, q.k * 0.4), f.color);
    }
    ctx.globalAlpha = 1;
    particles(th, rect, S.time);
    // vinheta
    const vg = ctx.createRadialGradient(cx, cy, Math.min(rect.w, rect.h) * 0.3, cx, cy, Math.max(rect.w, rect.h) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = vg; ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.restore();
  }

  // ---------- tela do Comilão: mapa inteiro
  // estilo da tela do Comilão no jogo normal: 'normal' (desenhos lisos), 'pixel' (sprites 8-bit)
  // ou 'gba' (sprites 32 bits sombreados, estilo portátil avançado)
  let gfxStyle = 'normal';
  try { const v = localStorage.getItem('cv-gfx'); if (v === 'pixel' || v === 'gba' || v === 'gba3d') gfxStyle = v; } catch (e) {}
  // 'gba3d': como o 32 bits no 2D, e nas visões 3D os personagens também viram sprites 32 bits
  function setGfx(v) { gfxStyle = v === 'pixel' || v === 'gba' || v === 'gba3d' ? v : 'normal'; try { localStorage.setItem('cv-gfx', gfxStyle); } catch (e) {} }
  function fullView(S, rect, retro, hidePac) {
    if (retro || gfxStyle !== 'normal') return fullView8(S, rect, !hidePac);
    const m = S.maze;
    const scale = Math.min(rect.w / (m.w * TS), rect.h / (m.h * TS));
    drawWorld(S, rect, { x: (m.w - 1) / 2, y: (m.h - 1) / 2 }, scale, { showPac: !hidePac, wrap: false });
  }

  // fornecedor de sprites dos modos em pixel: Pix (8-bit, casa de 8 px) ou Gba (32 bits, casa de 16 px)
  let SP = Pix, T8 = 8;
  const isGba = () => gfxStyle === 'gba' || gfxStyle === 'gba3d';
  function useSprites() { SP = isGba() ? Gba : Pix; T8 = SP.T8; }
  let lowCv = null, lowCtx = null;
  function fullView8(S, rect, showPac = true) {
    const { ow, oh } = renderLow8(S, showPac);
    blitLow8(rect, ow, oh);
  }
  // desenha o labirinto em pixel no canvas pequeno (showPac: mostra o Comilão?)
  function renderLow8(S, showPac) {
    useSprites();
    const m = S.maze;
    const ow = m.w * T8, oh = m.h * T8;
    if (!lowCv) { lowCv = document.createElement('canvas'); lowCtx = lowCv.getContext('2d'); }
    if (lowCv.width !== ow || lowCv.height !== oh) { lowCv.width = ow; lowCv.height = oh; }
    const g = lowCtx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#000'; g.fillRect(0, 0, ow, oh);
    const flashMaze = S.phase === 'cleared' && Math.floor(S.time * 5) % 2 === 0;
    g.drawImage(SP.mazeImg(m, flashMaze ? '#ffffff' : m.wall), 0, 0);
    // bolinhas
    const dotCol = '#ffcfb0';
    g.fillStyle = dotCol;
    const blink = Math.floor(S.time * 4) % 2 === 0;
    const pel = SP.pellet(dotCol), dsp = SP.dot ? SP.dot(dotCol) : null;
    for (let i = 0; i < S.dots.length; i++) {
      const d = S.dots[i];
      if (!d) continue;
      const x = (i % m.w) * T8, y = ((i / m.w) | 0) * T8;
      if (d === 1) { if (dsp) g.drawImage(dsp, x, y); else g.fillRect(x + 3, y + 3, 2, 2); }
      else if (blink || S.phase !== 'play') g.drawImage(pel, x, y);
    }
    const put = (spr, ex, ey, oy = 0) => {
      const cx = Math.round((ex + 0.5) * T8), cy = Math.round((ey + 0.5) * T8);
      const x = cx - (spr.width >> 1), y = cy - (spr.height >> 1) + oy;
      g.drawImage(spr, x, y);
      if (x < 0) g.drawImage(spr, x + ow, y);
      if (x + spr.width > ow) g.drawImage(spr, x - ow, y);
    };
    if (S.fruit) put(SP.fruit(S.fruit.type), S.fruit.x, S.fruit.y);
    const anim = Math.floor(S.time * 8);
    const flash = S.power > 0 && S.power < 2 && Math.floor(S.time * 6) % 2 === 0;
    S.ents.forEach((e, i) => {
      if (e.role !== 'ghost') return;
      const eyes = e.gs === GS_EYES || e.gs === GS_ENTER;
      const mode = eyes ? 'e' : e.fright ? (flash ? 'w' : 'f') : 'n';
      put(SP.ghost(PLAYER_COLORS[i], e.dir, anim, mode), e.x, e.y, -1);
    });
    const pac = S.ents[S.pac];
    if (pac && showPac) {
      const color = PLAYER_COLORS[S.pac];
      if (S.phase === 'caught') {
        const death = Math.min(1, Math.max(0, ((S.info.caughtDur || 1.8) - S.phaseTimer) / 1.8));
        if (death < 0.85) put(SP.eater(color, 1, 0, death / 0.85), pac.x, pac.y, -1);
        else if (death < 1) put(SP.burst(color, Math.min(2, Math.floor((death - 0.85) / 0.05))), pac.x, pac.y);
      } else {
        const moving = S.phase === 'play' && pac.dir !== 0;
        const fr = moving ? Math.floor(S.time * 14) % 4 : 1;
        put(SP.eater(color, pac.dir || pac.face || 4, fr, null), pac.x, pac.y, -1);
      }
    }
    for (const f of fx) {
      if (f.t < 0.15 && Math.floor(f.t * 30) % 2) continue;
      const y = (f.y + 0.5) * T8 - 4 - Math.floor((1.3 - f.t) * 6);
      Pix.text(g, f.text, (f.x + 0.5) * T8, y, f.color);
    }
    return { ow, oh };
  }
  function blitLow8(rect, ow, oh) {
    // amplia sem suavizar, em escala inteira quando cabe bem
    const kd = Math.min(rect.w / ow, rect.h / oh) * dpr;
    const ki = Math.floor(kd);
    const k = (ki >= 1 && ki / kd >= 0.8 ? ki : kd) / dpr;
    const dw = ow * k, dh = oh * k;
    const dx = Math.round((rect.x + (rect.w - dw) / 2) * dpr) / dpr, dy = Math.round((rect.y + (rect.h - dh) / 2) * dpr) / dpr;
    ctx.save();
    ctx.fillStyle = '#000'; ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(lowCv, dx, dy, dw, dh);
    ctx.restore();
  }

  // ---------- tela dos fantasmas: câmera 3D inclinada atrás do fantasma
  function ghostView(S, rect, p) {
    const m = S.maze, e = S.ents[p];
    const vis = (pac) => {
      if (S.phase === 'caught' || S.phase === 'gameover') return true;
      if (e.gs !== GS_ACTIVE && e.gs !== GS_LEAVING) return false;
      const dx = wrapDx(pac.x - e.x, m.w), dy = pac.y - e.y, vr = e.eagle ? VISION_EAGLE : VISION;
      return dx * dx + dy * dy <= vr * vr;
    };
    world3D(S, rect, e, vis);
    // moldura e rótulo
    const col = PLAYER_COLORS[p];
    const pl = S.players[p];
    const scared = e.fright && S.power > 0;
    ctx.save();
    ctx.lineWidth = 4;
    ctx.strokeStyle = scared && Math.floor(S.time * 6) % 2 ? '#4a4aff' : col;
    ctx.strokeRect(rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4);
    const fs = Math.max(9, Math.min(15, rect.w / 30));
    ctx.font = `${fs}px "Press Start 2P", monospace`;
    ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    const label = `${tr('P')}${p + 1}${pl.kind === 'bot' ? ' BOT' : ''}${pl.label ? ' ' + pl.label : ''}`;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(rect.x + 6, rect.y + 6, ctx.measureText(label).width + 12, fs + 10);
    ctx.fillStyle = col; ctx.fillText(label, rect.x + 12, rect.y + 11);
    ctx.textAlign = 'right';
    const sc = String(pl.score);
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(rect.x + rect.w - ctx.measureText(sc).width - 18, rect.y + 6, ctx.measureText(sc).width + 12, fs + 10);
    ctx.fillStyle = '#fff'; ctx.fillText(sc, rect.x + rect.w - 12, rect.y + 11);
    let status = '';
    if (e.gs === GS_EYES || e.gs === GS_ENTER) status = tr('goingHome');
    else if (e.gs === GS_HOUSE && S.phase === 'play') status = e.hiding ? tr('hiding') + Math.max(0, Math.ceil(HIDE_MAX - (e.hideT || 0))) + 's' : tr('leaving');
    else if (scared) status = tr('run') + Math.ceil(S.power) + 's';
    if (e.eagle) {
      // selo da visão de águia
      const t = tr('eagle') + (e.eagleT > 0 ? ' ' + Math.ceil(e.eagleT) + 's' : ''), bw = ctx.measureText(t).width + 16;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(rect.x + rect.w / 2 - bw / 2, rect.y + fs + 22, bw, fs + 10);
      ctx.fillStyle = Math.floor(S.time * 3) % 2 ? '#ffe066' : '#fff'; ctx.fillText(t, rect.x + rect.w / 2, rect.y + fs + 27);
    }
    if (status) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillStyle = scared ? '#9db4ff' : '#ddd';
      ctx.fillText(status, rect.x + rect.w / 2, rect.y + rect.h - 10);
    }
    ctx.restore();
  }

  // radar: mapa pequeno sem o Comilão + placar
  function radarView(S, rect, opts = {}) {
    const m = S.maze;
    ctx.save();
    ctx.beginPath(); ctx.rect(rect.x, rect.y, rect.w, rect.h); ctx.clip();
    ctx.fillStyle = '#08061a'; ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    const pc = PLAYER_COLORS[S.pac];
    ctx.lineWidth = 4; ctx.strokeStyle = '#333a';
    ctx.strokeRect(rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4);
    const fs = Math.max(8, Math.min(14, rect.w / 34));
    ctx.font = `${fs}px "Press Start 2P", monospace`;
    ctx.textBaseline = 'top';
    // placar
    const listW = Math.min(rect.w * 0.42, 260);
    let y = rect.y + 14;
    ctx.fillStyle = '#ffe066'; ctx.textAlign = 'left';
    ctx.fillText(S.mode === 'versus' ? tr('goalN', S.target) : tr('levelN', S.level), rect.x + 14, y); y += fs * 2.2;
    const order = [0, 1, 2, 3].filter(i => S.players[i].kind !== 'none').sort((a, b) => S.players[b].score - S.players[a].score);
    for (const i of order) {
      const pl = S.players[i];
      ctx.fillStyle = PLAYER_COLORS[i];
      ctx.fillText(`${whoOf(S, i).slice(0, 8)}${i === S.pac ? '*' : ''}`, rect.x + 14, y);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'right';
      ctx.fillText(String(pl.score), rect.x + listW, y); ctx.textAlign = 'left';
      // barra de progresso até a meta
      ctx.fillStyle = '#222'; ctx.fillRect(rect.x + 14, y + fs + 4, listW - 14, 4);
      ctx.fillStyle = PLAYER_COLORS[i]; ctx.fillRect(rect.x + 14, y + fs + 4, (listW - 14) * Math.min(1, pl.score / S.target), 4);
      y += fs * 2.4;
    }
    ctx.fillStyle = '#aaa'; ctx.fillText(tr('starPac'), rect.x + 14, y + 4);
    y += fs * 2;
    // ícone do comilão
    ctx.save();
    const iconY = Math.min(y + 30, rect.y + rect.h - 30);
    ctx.translate(rect.x + 34, iconY); ctx.scale(0.9, 0.9);
    drawEater(ctx, 0, 0, 4, pc, S.time, null);
    ctx.restore();
    ctx.fillStyle = pc; ctx.fillText(tr('pacIs', whoOf(S, S.pac)), rect.x + 62, iconY - fs / 2);
    // mini-mapa (sem o comilão!)
    const mx = rect.x + listW + 18, mw = rect.w - listW - 30, mh = rect.h - 24;
    const sc = Math.min(mw / (m.w * TS), mh / (m.h * TS));
    const ox = mx + (mw - m.w * TS * sc) / 2, oy = rect.y + 12 + (mh - m.h * TS * sc) / 2;
    ctx.save();
    ctx.translate(ox, oy); ctx.scale(sc, sc);
    ctx.globalAlpha = 0.75; ctx.drawImage(mazeImage(m, S.mazeIndex), 0, 0); ctx.globalAlpha = 1;
    ctx.fillStyle = m.dotColor;
    for (let i = 0; i < S.dots.length; i++) {
      const d = S.dots[i]; if (!d) continue;
      const x = (i % m.w) * TS + TS / 2, yy = ((i / m.w) | 0) * TS + TS / 2;
      const s = d === 2 ? 14 : 7; ctx.fillRect(x - s / 2, yy - s / 2, s, s);
    }
    S.ents.forEach((e, i) => {
      if (e.role !== 'ghost') return;
      ctx.fillStyle = e.gs === GS_EYES ? '#fff' : PLAYER_COLORS[i];
      ctx.beginPath(); ctx.arc((e.x + 0.5) * TS, (e.y + 0.5) * TS, TS * 0.7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#000'; ctx.lineWidth = 4; ctx.stroke();
    });
    if (opts.showPac) {
      const p = S.ents[S.pac];
      ctx.fillStyle = pc; ctx.beginPath(); ctx.arc((p.x + 0.5) * TS, (p.y + 0.5) * TS, TS * 0.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    if (S.power > 0) {
      ctx.fillStyle = '#4a4aff'; ctx.textAlign = 'center';
      ctx.fillText(`SUPERBOLINHA! ${Math.ceil(S.power)}s`, mx + mw / 2, rect.y + rect.h - fs - 10);
    }
    ctx.restore();
  }

  // barra de placar no topo da visão do Comilão
  function hud(S, rect, opts = {}) {
    ctx.save();
    ctx.fillStyle = '#000'; ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    const fs = Math.max(8, Math.min(14, rect.h * 0.34, rect.w / 52));
    ctx.font = `${fs}px "Press Start 2P", monospace`;
    ctx.textBaseline = 'middle';
    if (S.mode === 'classic') {
      ctx.textAlign = 'left'; ctx.fillStyle = '#fff';
      ctx.fillText(tr('pointsN', S.players[0].score), rect.x + 10, rect.y + rect.h / 2);
      ctx.textAlign = 'center'; ctx.fillStyle = '#ffe066';
      ctx.fillText(tr('levelN', S.level), rect.x + rect.w / 2, rect.y + rect.h / 2);
      ctx.textAlign = 'right';
      for (let i = 0; i < Math.min(S.lives, 6); i++) {
        if (gfxStyle !== 'normal') {
          const spr = (isGba() ? Gba : Pix).eater(PLAYER_COLORS[0], 4, 1, null), k = Math.max(1, Math.round(fs * 1.9 / spr.height));
          ctx.save(); ctx.imageSmoothingEnabled = false;
          ctx.drawImage(spr, Math.round(rect.x + rect.w - 18 - i * 26 - spr.width * k / 2), Math.round(rect.y + rect.h / 2 - spr.height * k / 2), spr.width * k, spr.height * k);
          ctx.restore();
          continue;
        }
        ctx.save(); ctx.translate(rect.x + rect.w - 18 - i * 26, rect.y + rect.h / 2); ctx.scale(0.55, 0.55);
        drawEater(ctx, 0, 0, 4, PLAYER_COLORS[0], 0.05, null); ctx.restore();
      }
    } else {
      const bw = rect.w / 4;
      for (let i = 0; i < 4; i++) {
        const x = rect.x + i * bw;
        const pl = S.players[i];
        ctx.fillStyle = i === S.pac ? shade(PLAYER_COLORS[i], -0.55) : '#111';
        ctx.fillRect(x + 2, rect.y + 2, bw - 4, rect.h - 4);
        ctx.fillStyle = PLAYER_COLORS[i]; ctx.textAlign = 'left';
        if (pl.kind === 'none') { ctx.fillStyle = '#444'; ctx.fillText('—', x + 8, rect.y + rect.h / 2); continue; }
        ctx.fillText(`${whoOf(S, i).slice(0, 7)}${i === opts.me ? tr('youShort') : ''}`, x + 8, rect.y + rect.h / 2);
        ctx.fillStyle = '#fff'; ctx.textAlign = 'right';
        ctx.fillText(String(pl.score), x + bw - 8, rect.y + rect.h / 2);
      }
    }
    ctx.restore();
  }

  // letreiro "EXCELENTE!" quando um fantasma pega o Comilão no versus
  function excellent(S, c, el) {
    const col = PLAYER_COLORS[c];
    ctx.save();
    // tela escurecida e alaranjada
    ctx.fillStyle = `rgba(40,12,0,${Math.min(0.55, el * 2.5)})`; ctx.fillRect(0, 0, W, H);
    const gr = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.6);
    gr.addColorStop(0, `rgba(255,150,20,${Math.min(0.35, el * 1.6)})`); gr.addColorStop(1, 'rgba(255,90,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    // caixa entra crescendo com um pulinho
    const pop = el < 0.18 ? el / 0.18 * 1.12 : el < 0.3 ? 1.12 - (el - 0.18) / 0.12 * 0.12 : 1;
    const bh = Math.min(H * 0.2, W * 0.13), bw = Math.min(W * 0.92, bh * 4.6);
    ctx.translate(W / 2, H / 2); ctx.scale(pop, pop);
    const x = -bw / 2, y = -bh / 2, rad = bh * 0.22;
    ctx.fillStyle = '#ffb22a'; roundRect(ctx, x - bh * 0.06, y - bh * 0.06, bw + bh * 0.12, bh * 1.12, rad * 1.2); ctx.fill();
    ctx.fillStyle = '#b85400'; roundRect(ctx, x - bh * 0.02, y - bh * 0.02, bw + bh * 0.04, bh * 1.04, rad); ctx.fill();
    ctx.fillStyle = '#0b0b0b'; roundRect(ctx, x + bh * 0.02, y + bh * 0.02, bw - bh * 0.04, bh * 0.96, rad * 0.9); ctx.fill();
    // ícone do fantasma que pegou
    const is = bh * 0.7, ix = x + bw - is - bh * 0.42, iy = -is / 2;
    ctx.fillStyle = col; roundRect(ctx, ix - is * 0.06, iy - is * 0.06, is * 1.12, is * 1.12, is * 0.2); ctx.fill();
    ctx.fillStyle = '#111'; roundRect(ctx, ix + is * 0.04, iy + is * 0.04, is * 0.92, is * 0.92, is * 0.16); ctx.fill();
    ctx.save(); ctx.translate(ix + is / 2, iy + is / 2); const k = is * 0.78 / TS; ctx.scale(k, k);
    drawGhost(ctx, 0, 0, 4, col, S.time, {}); ctx.restore();
    const ps = bh * 0.2;
    arcadeText(tr('P') + (c + 1), ix + is + ps * 0.95, iy + is - ps * 0.2, ps, col, shade(col, -0.25), '#000');
    // texto
    const tx = (x + ix) / 2, fs = Math.min(bh * 0.3, (ix - x - bh * 0.4) / 7);
    const shine = 0.5 + 0.5 * Math.sin(el * 9);
    arcadeText(tr('excellent'), tx, 0, fs, '#fff9b0', shine > 0.5 ? '#ffc21a' : '#ffae00', '#3a1600');
    ctx.restore();
  }
  function overlay(S, ctxOpts) {
    const msgs = [];
    const pcol = PLAYER_COLORS[S.pac];
    if (S.phase === 'ready') {
      if (S.mazeIndex >= 0) msgs.push({ t: (tr('mazes')[S.mazeIndex] || '').toUpperCase(), c: (MAZE_DEFS[S.mazeIndex] || {}).wall || '#fff', s: 0.75, icon: S.mazeIndex });
      msgs.push({ t: tr('ready'), c: '#ffe066', s: 1.3 });
      if (S.mode === 'versus') msgs.push({ t: tr('pacPlayer', whoOf(S, S.pac)), c: pcol, s: 0.8 });
    } else if (S.phase === 'swap') {
      // no celular a tela de troca é feita em HTML; na TV, pela cena animada
    } else if (S.phase === 'caught') {
      const c = S.info.catcher;
      if (S.mode === 'versus' && c != null && S.info.drawn) {
        const dur = S.info.caughtDur || 3.4, el = dur - S.phaseTimer;
        const pool = S.players.map((p, i) => i).filter(i => S.players[i].kind === 'human' && i !== S.pac);
        msgs.push({ t: tr('botCaught', whoOf(S, c)), c: PLAYER_COLORS[c], s: 0.9 });
        msgs.push({ t: tr('draw'), c: '#ffe066', s: 0.7 });
        if (el < 2.2 && pool.length > 1) {
          const k = Math.floor(14 * el - 2.6 * el * el) % pool.length;
          const i = pool[(k + pool.length) % pool.length];
          msgs.push({ t: whoOf(S, i), c: PLAYER_COLORS[i], s: 1.6 });
        } else {
          const n = S.info.newPac;
          const blink = Math.floor(el * 6) % 2 === 0;
          msgs.push({ t: tr('becomes', whoOf(S, n)), c: blink ? PLAYER_COLORS[n] : '#fff', s: 1.1 });
          msgs.push({ t: tr('bonusFor', PAC_BONUS, whoOf(S, n)), c: '#fff', s: 0.8 });
        }
      } else if (S.mode === 'versus' && c != null) {
        excellent(S, c, (S.info.caughtDur || 1.8) - S.phaseTimer); return;
      } else msgs.push({ t: tr('caughtSolo'), c: '#ff5555', s: 1.2 });
    } else if (S.phase === 'cleared') {
      msgs.push({ t: tr('cleared'), c: '#7dffb0', s: 1.2 });
      msgs.push({ t: tr('clearBonus', PAC_BONUS, whoOf(S, S.pac)), c: pcol, s: 0.75 });
    } else if (S.phase === 'tally') {
      tally(S); return;
    } else if (S.phase === 'paused') {
      msgs.push({ t: tr('paused'), c: '#fff', s: 1.3 });
    }
    if (ctxOpts && ctxOpts.extra) msgs.push(...ctxOpts.extra);
    if (!msgs.length) return;
    const base = Math.max(12, Math.min(28, W / 34));
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const totalH = msgs.reduce((a, m) => a + base * m.s * 1.8, 0);
    let y = H / 2 - totalH / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, y - base * 0.6, W, totalH + base * 1.0);
    for (const m of msgs) {
      const fs = base * m.s;
      ctx.font = `${fs}px "Press Start 2P", monospace`;
      y += fs * 0.9;
      let tx = W / 2;
      if (m.icon != null) {
        const is = Math.round(fs * 1.7), tw = ctx.measureText(m.t).width;
        tx = W / 2 + (is + fs * 0.6) / 2;
        stageIcon(ctx, m.icon, Math.round(tx - tw / 2 - fs * 0.6 - is), Math.round(y - is / 2), is);
      }
      ctx.lineWidth = 5; ctx.strokeStyle = '#000'; ctx.strokeText(m.t, tx, y);
      ctx.fillStyle = m.c; ctx.fillText(m.t, tx, y);
      y += fs * 0.9;
    }
    ctx.restore();
  }

  // texto em arco (letras seguindo uma curva por cima de um círculo)
  function arcText(t, cx, cy, radius, size, c1, c2, edge) {
    ctx.save();
    ctx.font = `${size}px "Press Start 2P", monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const ws = [...t].map(ch => ctx.measureText(ch).width * 1.06);
    const total = ws.reduce((a, b) => a + b, 0);
    let ang = -total / radius / 2;
    [...t].forEach((ch, i) => {
      const a = ang + ws[i] / radius / 2;
      ctx.save(); ctx.translate(cx + Math.sin(a) * radius, cy - Math.cos(a) * radius); ctx.rotate(a);
      ctx.lineWidth = size * 0.4; ctx.strokeStyle = edge; ctx.strokeText(ch, 0, size * 0.06);
      const gr = ctx.createLinearGradient(0, -size / 2, 0, size / 2); gr.addColorStop(0, c1); gr.addColorStop(1, c2);
      ctx.fillStyle = gr; ctx.fillText(ch, 0, 0);
      ctx.restore();
      ang += ws[i] / radius;
    });
    ctx.restore();
  }

  // ---------- painel da tela do Comilão: meta no topo e um cartão por jogador
  function playerCard(S, i, r, opts, fs) {
    const pl = S.players[i], col = PLAYER_COLORS[i], none = pl.kind === 'none';
    ctx.save();
    const rad = Math.min(r.h, r.w) * 0.18;
    ctx.fillStyle = '#fff'; roundRect(ctx, r.x, r.y, r.w, r.h, rad); ctx.fill();
    const b = Math.max(2, r.h * 0.05);
    const gr = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    gr.addColorStop(0, none ? '#777' : shade(col, 0.12)); gr.addColorStop(1, none ? '#555' : shade(col, -0.18));
    ctx.fillStyle = gr; roundRect(ctx, r.x + b, r.y + b, r.w - b * 2, r.h - b * 2, rad * 0.8); ctx.fill();
    if (i === opts.me) { ctx.lineWidth = b * 1.5; ctx.strokeStyle = Math.floor(S.time * 3) % 2 ? '#ffe066' : '#fff'; roundRect(ctx, r.x, r.y, r.w, r.h, rad); ctx.stroke(); }
    // rótulo
    ctx.font = `${fs}px "Press Start 2P", monospace`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.lineWidth = Math.max(2, fs * 0.3); ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineJoin = 'round';
    const label = pl.label ? pl.label.slice(0, 8) : tr('playerNum', i + 1) + (pl.kind === 'bot' ? '' : '');
    ctx.strokeText(label, r.x + b * 3, r.y + b * 2.6); ctx.fillStyle = '#fff'; ctx.fillText(label, r.x + b * 3, r.y + b * 2.6);
    if (pl.kind === 'bot') { ctx.textAlign = 'right'; ctx.font = `${fs * 0.7}px "Press Start 2P", monospace`; ctx.strokeText('BOT', r.x + r.w - b * 3, r.y + b * 2.8); ctx.fillText('BOT', r.x + r.w - b * 3, r.y + b * 2.8); }
    // ícone e pontos
    const ih = r.h - fs - b * 6, iy = r.y + fs + b * 4.2;
    if (!none) {
      ctx.save(); ctx.translate(r.x + b * 3 + ih * 0.55, iy + ih / 2); const sc = ih / 34; ctx.scale(sc, sc);
      if (i === S.pac) drawEater(ctx, 0, 0, 4, col, S.time, null); else drawGhost(ctx, 0, 0, 4, col, S.time, {});
      ctx.restore();
    }
    const sx = r.x + b * 3 + ih * 1.2, sw = r.x + r.w - b * 3 - sx;
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; roundRect(ctx, sx, iy, sw, ih, ih * 0.18); ctx.fill();
    ctx.font = `${Math.min(ih * 0.5, sw / 6)}px "Press Start 2P", monospace`; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff'; ctx.fillText(none ? '—' : String(pl.score), sx + sw - ih * 0.25, iy + ih / 2 + 1);
    ctx.restore();
  }
  function infoCard(S, label, r, fs, drawFn) {
    ctx.save();
    const rad = Math.min(r.h, r.w) * 0.18, b = Math.max(2, r.h * 0.05);
    ctx.fillStyle = '#fff'; roundRect(ctx, r.x, r.y, r.w, r.h, rad); ctx.fill();
    ctx.fillStyle = '#2a2160'; roundRect(ctx, r.x + b, r.y + b, r.w - b * 2, r.h - b * 2, rad * 0.8); ctx.fill();
    ctx.font = `${fs}px "Press Start 2P", monospace`; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = '#ffe066';
    ctx.fillText(label, r.x + b * 3, r.y + b * 2.6);
    const ih = r.h - fs - b * 6, iy = r.y + fs + b * 4.2;
    drawFn({ x: r.x + b * 3, y: iy, w: r.w - b * 6, h: ih });
    ctx.restore();
  }
  function eaterPanel(S, r, opts, vertical) {
    ctx.save();
    const gr = ctx.createLinearGradient(r.x, 0, r.x + r.w, 0);
    gr.addColorStop(0, '#ff8a12'); gr.addColorStop(1, '#ffb43a');
    ctx.fillStyle = gr; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let yy = r.y; yy < r.y + r.h; yy += 8) ctx.fillRect(r.x, yy, r.w, 3);
    ctx.fillStyle = '#c45a00'; if (vertical) ctx.fillRect(r.x, r.y, 4, r.h); else ctx.fillRect(r.x, r.y + r.h - 4, r.w, 4);
    const classic = S.mode === 'classic';
    const ids = classic ? [] : [0, 1, 2, 3];
    if (vertical) {
      const s = Math.min(r.w * 0.11, r.h * 0.06);
      if (classic) badge(tr('levelW'), S.level, r.x + r.w / 2, r.y + r.h * 0.015, s);
      else goalBadge(S, r.x + r.w / 2, r.y + r.h * 0.015, s, true);
      const top = r.y + s * 2.1 + r.h * 0.03, pad = r.w * 0.06;
      const n = classic ? 2 : 4, gap = r.h * 0.02;
      const ch = Math.min((r.y + r.h - top - pad - gap * (n - 1)) / n, r.w * 0.5);
      const fs = Math.max(7, Math.min(16, ch * 0.16, r.w / 17));
      for (let k = 0; k < n; k++) {
        const rc = { x: r.x + pad, y: top + k * (ch + gap), w: r.w - pad * 2, h: ch };
        if (!classic) playerCard(S, ids[k], rc, opts, fs);
        else if (k === 0) infoCard(S, tr('scoreW'), rc, fs, (q) => { ctx.font = `${Math.min(q.h * 0.5, q.w / 7)}px "Press Start 2P", monospace`; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(String(S.players[0].score), q.x + q.w, q.y + q.h / 2); });
        else infoCard(S, tr('livesW'), rc, fs, (q) => livesIcons(S, q));
      }
    } else {
      // celular em pé: faixa em cima com a meta e os 4 cartões em 2x2
      const pad = r.h * 0.05, bw = r.w * 0.22;
      const s = Math.min(bw * 0.2, r.h * 0.2);
      if (classic) badge(tr('levelW'), S.level, r.x + bw / 2 + pad, r.y + r.h / 2 - s * 0.95, s);
      else goalBadge(S, r.x + bw / 2 + pad, r.y + r.h / 2 - s * 0.95, s, true);
      const gx = r.x + bw + pad * 2, gw = r.x + r.w - pad - gx;
      const cols = classic ? 1 : 2, rows = 2, gap = pad * 0.6;
      const cw = (gw - gap * (cols - 1)) / cols, ch = (r.h - pad * 2 - gap) / rows;
      const fs = Math.max(6, Math.min(12, ch * 0.2, cw / 14));
      for (let k = 0; k < cols * rows; k++) {
        const rc = { x: gx + (k % cols) * (cw + gap), y: r.y + pad + Math.floor(k / cols) * (ch + gap), w: cw, h: ch };
        if (!classic) playerCard(S, ids[k], rc, opts, fs);
        else if (k === 0) infoCard(S, tr('scoreW'), rc, fs, (q) => { ctx.font = `${Math.min(q.h * 0.6, q.w / 7)}px "Press Start 2P", monospace`; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(String(S.players[0].score), q.x + q.w, q.y + q.h / 2); });
        else infoCard(S, tr('livesW'), rc, fs, (q) => livesIcons(S, q));
      }
    }
    ctx.restore();
  }
  function livesIcons(S, q) {
    const n = Math.min(S.lives, 6), sz = Math.min(q.h, q.w / 6.5);
    for (let i = 0; i < n; i++) {
      if (gfxStyle !== 'normal') {
        const spr = (isGba() ? Gba : Pix).eater(PLAYER_COLORS[0], 4, 1, null), k = Math.max(isGba() ? 0.5 : 1, isGba() ? sz / spr.height : Math.floor(sz / spr.height));
        ctx.save(); ctx.imageSmoothingEnabled = false;
        ctx.drawImage(spr, Math.round(q.x + i * sz * 1.05), Math.round(q.y + q.h / 2 - spr.height * k / 2), spr.width * k, spr.height * k); ctx.restore();
      } else { ctx.save(); ctx.translate(q.x + sz / 2 + i * sz * 1.05, q.y + q.h / 2); const k = sz / 34; ctx.scale(k, k); drawEater(ctx, 0, 0, 4, PLAYER_COLORS[0], 0.05, null); ctx.restore(); }
    }
  }

  // ---------- tela de total (depois de pegar o Comilão ou passar de fase): um círculo por jogador
  function tally(S) {
    const dur = TALLY_TIME, el = Math.max(0, dur - S.phaseTimer);
    const ids = [0, 1, 2, 3].filter(i => S.players[i].kind !== 'none');
    const gain = S.info.gain || [0, 0, 0, 0];
    const k = Math.min(1, Math.max(0, (el - 0.9) / 1.2)); // contagem animada
    const shown = (i) => Math.round(S.players[i].score - gain[i] * (1 - k));
    const clear = S.info.tk === 'clear';
    const winner = clear ? S.pac : (S.info.newPac != null ? S.info.newPac : S.info.catcher);
    const loser = clear ? null : S.pac;
    const order = ids; // sempre na ordem dos jogadores: J1, J2, J3, J4
    const a = Math.min(1, el / 0.35);
    ctx.save();
    ctx.globalAlpha = a; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const G = rowGeom(order);
    goalBadge(S, W / 2, H * 0.02, G.top * 0.42);
    const r = G.r;
    order.forEach((i, idx) => {
      const pl = S.players[i], bot = pl.kind === 'bot', col = PLAYER_COLORS[i];
      const cx = G.at[idx].x, cy = G.at[idx].y;
      const pop = Math.min(1, Math.max(0, (el - 0.1 - idx * 0.12) / 0.35));
      const sc0 = pop < 1 ? 1 - Math.pow(1 - pop, 3) + Math.sin(pop * Math.PI) * 0.15 : 1;
      ctx.save(); ctx.globalAlpha = a * Math.min(1, pop * 2); ctx.translate(cx, cy); ctx.scale(sc0, sc0);
      const fill = col;
      const gr = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
      gr.addColorStop(0, shade(fill, 0.6)); gr.addColorStop(1, shade(fill, 0.22));
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = r * 0.07; ctx.strokeStyle = shade(fill, -0.45); ctx.stroke();
      // personagem: quem ganhou pula, quem perdeu fica tonto
      const isW = i === winner, isL = i === loser;
      ctx.save();
      const hop = isW ? -Math.abs(Math.sin(S.time * 7)) * r * 0.12 : 0;
      ctx.translate(0, hop); const cs = r / 24; ctx.scale(cs, cs);
      if (isW) ctx.rotate(Math.sin(S.time * 7) * 0.12);
      if (isL) { ctx.rotate(Math.sin(S.time * 3) * 0.2); drawEater(ctx, 0, 0, 4, col, 0.08, null); }
      else if (clear && isW) drawEater(ctx, 0, 0, 4, col, S.time, null);
      else drawGhost(ctx, 0, 0, isW ? 4 : 2, col, S.time, {});
      ctx.restore();
      if (isL) for (let st = 0; st < 3; st++) { // estrelinhas de tontura
        const an = S.time * 4 + st * 2.1;
        textC('*', Math.cos(an) * r * 0.55, -r * 0.62 + Math.sin(an) * r * 0.12, r * 0.18, '#ffe066');
      }
      const tag = tr('P') + (i + 1) + (bot ? ' BOT' : '');
      ctx.font = `${r * 0.2}px "Press Start 2P", monospace`; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
      ctx.lineWidth = r * 0.06; ctx.strokeStyle = '#000'; ctx.strokeText(tag, r * 0.98, r * 0.95); ctx.fillStyle = '#fff'; ctx.fillText(tag, r * 0.98, r * 0.95);
      ctx.restore();
      if (isW && pop >= 1) arcText(clear ? tr('clearW') : tr('winnerW'), cx, cy, r * 1.18, r * 0.3, '#fff27a', '#ff8a12', '#5a2200');
      if (isL && pop >= 1) arcText(tr('loserW'), cx, cy, r * 1.18, r * 0.3, '#ffffff', '#4ab8ff', '#0a2a6a');
      // caixa dos pontos e o ganho/perda da rodada
      ctx.save(); ctx.globalAlpha = a * Math.min(1, pop * 2);
      const bw = r * 1.9, bh = r * 0.42, by = cy + r * 1.12;
      ctx.fillStyle = '#000'; roundRect(ctx, cx - bw / 2, by, bw, bh, bh * 0.35); ctx.fill();
      ctx.lineWidth = Math.max(3, r * 0.05); ctx.strokeStyle = col; ctx.stroke();
      ctx.font = `${bh * 0.5}px "Press Start 2P", monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff'; ctx.fillText(String(shown(i)), cx, by + bh / 2 + 1);
      const gv = gain[i];
      if (gv) {
        ctx.font = `${bh * 0.45}px "Press Start 2P", monospace`;
        ctx.fillStyle = gv > 0 ? '#b8b8b8' : '#8a8a8a';
        ctx.fillText((gv > 0 ? '+' : '') + gv, cx, by + bh * 1.6);
      }
      ctx.restore();
    });
    ctx.restore();
  }

  function rowGeom(order) {
    const portrait = W < H * 0.9;
    const n = order.length;
    const cols = portrait ? Math.min(2, n) : n, rows = Math.ceil(n / cols);
    const top = Math.min(H * 0.2, W * 0.16);
    const cellW = W / cols, cellH = (H - top) / rows;
    const r = Math.min(cellW * 0.36, cellH * 0.27, portrait ? 1e9 : H * 0.17);
    const at = order.map((i, idx) => ({ x: cellW * (idx % cols + 0.5), y: top + cellH * Math.floor(idx / cols) + (portrait ? cellH * 0.45 : Math.min(cellH * 0.45, r * 1.6 + H * 0.06)) }));
    return { top, r, at, portrait, cellH };
  }

  // ---------- modo TV: troca do celular no estilo da tela de total
  // quem pegou o Comilão brilha com raios, quem foi pego treme; seta + celular indo até quem vai pegar o celular
  function drawPhoneIcon(x, y, s, glow, t, mapS, still) {
    ctx.save(); ctx.translate(x, y); if (!still) ctx.rotate(Math.sin(t * 3) * 0.05);
    const w = s * 0.62, h = s;
    ctx.shadowColor = glow; ctx.shadowBlur = s * 0.3;
    ctx.fillStyle = '#2a2550'; roundRect(ctx, -w / 2, -h / 2, w, h, s * 0.1); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(2, s * 0.035); ctx.strokeStyle = '#8b7bff'; ctx.stroke();
    const sg = ctx.createLinearGradient(0, -h / 2, 0, h / 2); sg.addColorStop(0, '#5fe0c8'); sg.addColorStop(1, '#2a7ab0');
    ctx.fillStyle = sg; roundRect(ctx, -w / 2 + s * 0.05, -h / 2 + s * 0.11, w - s * 0.1, h - s * 0.22, s * 0.04); ctx.fill();
    if (mapS && mapS.maze) {
      // a tela do celular já mostra o mapa do Comilão
      const sx = -w / 2 + s * 0.05, sy = -h / 2 + s * 0.11, sw = w - s * 0.1, sh = h - s * 0.22;
      ctx.fillStyle = '#000'; ctx.fillRect(sx, sy, sw, sh);
      const m = mapS.maze, k = Math.min(sw / (m.w * TS), sh / (m.h * TS));
      ctx.drawImage(mazeImage(m, mapS.mazeIndex), sx + (sw - m.w * TS * k) / 2, sy + (sh - m.h * TS * k) / 2, m.w * TS * k, m.h * TS * k);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.moveTo(-w / 2 + s * 0.05, -h / 2 + s * 0.11); ctx.lineTo(w * 0.1, -h / 2 + s * 0.11); ctx.lineTo(-w / 2 + s * 0.05, h * 0.05); ctx.fill();
    }
    ctx.fillStyle = '#111'; roundRect(ctx, -s * 0.08, -h / 2 + s * 0.035, s * 0.16, s * 0.035, s * 0.02); ctx.fill();
    ctx.fillStyle = '#8b7bff'; ctx.beginPath(); ctx.arc(0, h / 2 - s * 0.055, s * 0.03, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function drawMonitor(x, y, s, glow, t) {
    ctx.save(); ctx.translate(x, y);
    const w = s * 1.25, h = s * 0.8;
    ctx.shadowColor = glow; ctx.shadowBlur = s * 0.3;
    ctx.fillStyle = '#2a2550'; roundRect(ctx, -w / 2, -h / 2 - s * 0.1, w, h, s * 0.06); ctx.fill();
    ctx.shadowBlur = 0; ctx.lineWidth = Math.max(2, s * 0.035); ctx.strokeStyle = '#8b7bff'; ctx.stroke();
    const sg = ctx.createLinearGradient(0, -h / 2, 0, h / 2); sg.addColorStop(0, '#5fe0c8'); sg.addColorStop(1, '#2a7ab0');
    ctx.fillStyle = sg; roundRect(ctx, -w / 2 + s * 0.06, -h / 2 - s * 0.04, w - s * 0.12, h - s * 0.13, s * 0.03); ctx.fill();
    ctx.fillStyle = '#2a2550'; ctx.fillRect(-s * 0.07, h / 2 - s * 0.1, s * 0.14, s * 0.16);
    roundRect(ctx, -s * 0.32, h / 2 + s * 0.05, s * 0.64, s * 0.08, s * 0.03); ctx.fill();
    ctx.restore();
  }
  function bigArrow(x, y, s, ang) {
    ctx.save(); ctx.translate(x, y); if (ang) ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(-s, -s * 0.12); ctx.lineTo(s * 0.45, -s * 0.12); ctx.lineTo(s * 0.45, -s * 0.32); ctx.lineTo(s, 0);
    ctx.lineTo(s * 0.45, s * 0.32); ctx.lineTo(s * 0.45, s * 0.12); ctx.lineTo(-s, s * 0.12); ctx.closePath();
    const g = ctx.createLinearGradient(0, -s * 0.3, 0, s * 0.3); g.addColorStop(0, '#fff27a'); g.addColorStop(1, '#ff9a12');
    ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = Math.max(2, s * 0.07); ctx.strokeStyle = '#d42a1e'; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
  }
  function sunburst(cx, cy, r, col, t) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 0.8);
    for (let i = 0; i < 20; i++) {
      ctx.rotate(Math.PI * 2 / 20);
      const len = r * (1.45 + 0.12 * Math.sin(t * 8 + i * 1.7));
      ctx.fillStyle = i % 2 ? '#fff27a' : shade(col, 0.5);
      ctx.beginPath(); ctx.moveTo(r * 0.9, -r * 0.07); ctx.lineTo(len, -r * 0.02); ctx.lineTo(len, r * 0.02); ctx.lineTo(r * 0.9, r * 0.07); ctx.fill();
    }
    ctx.restore();
  }
  function rowCircle(S, i, cx, cy, r, who, t, scale, noTag) {
    // who: 'ghost' | 'eater' | 'eaterDizzy'
    const col = PLAYER_COLORS[i];
    ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
    const gr = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
    gr.addColorStop(0, shade(col, 0.6)); gr.addColorStop(1, shade(col, 0.22));
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = r * 0.07; ctx.strokeStyle = shade(col, -0.45); ctx.stroke();
    ctx.save(); const cs = r / 24; ctx.scale(cs, cs);
    if (who === 'ghost') drawGhost(ctx, 0, 0, 4, col, t, {});
    else { ctx.rotate(who === 'eaterDizzy' ? Math.sin(t * 3) * 0.2 : 0); drawEater(ctx, 0, 0, 4, col, who === 'eater' ? t : 0.08, null); }
    ctx.restore();
    if (!noTag) {
      const tag = tr('P') + (i + 1) + (S.players[i].kind === 'bot' ? ' BOT' : '');
      ctx.font = `${r * 0.2}px "Press Start 2P", monospace`; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
      ctx.lineWidth = r * 0.06; ctx.strokeStyle = '#000'; ctx.strokeText(tag, r * 0.98, r * 0.95); ctx.fillStyle = '#fff'; ctx.fillText(tag, r * 0.98, r * 0.95);
    }
    ctx.restore();
  }
  function scoreBox(S, i, cx, cy, r, alpha) {
    ctx.save(); ctx.globalAlpha *= alpha;
    const bw = r * 1.9, bh = r * 0.42, by = cy + r * 1.12;
    ctx.fillStyle = '#000'; roundRect(ctx, cx - bw / 2, by, bw, bh, bh * 0.35); ctx.fill();
    ctx.lineWidth = Math.max(3, r * 0.05); ctx.strokeStyle = PLAYER_COLORS[i]; ctx.stroke();
    ctx.font = `${bh * 0.5}px "Press Start 2P", monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff'; ctx.fillText(String(S.players[i].score), cx, by + bh / 2 + 1);
    ctx.restore();
  }
  function phoneSwap(S, layout, a, t) {
    const to = a.to, prev = a.prev, dev = a.dev || 'phone';
    const morphed = dev !== 'phone' && t > 1.35; // local/online: troca os personagens sozinho
    const ids = [0, 1, 2, 3].filter(i => S.players[i].kind !== 'none');
    const G = rowGeom(ids), r = G.r;
    const fade = a.end ? Math.max(0, 1 - (performance.now() / 1000 - a.end) / 0.25) : Math.min(1, t / 0.25);
    ctx.save(); ctx.globalAlpha = fade;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    goalBadge(S, W / 2, H * 0.02, G.top * 0.42);
    ids.forEach((i, k) => {
      const p = G.at[k];
      if (i === to) {
        sunburst(p.x, p.y, r, PLAYER_COLORS[i], t);
        rowCircle(S, i, p.x, p.y, r, prev == null || morphed ? 'eater' : 'ghost', t, 1 + 0.03 * Math.sin(t * 6));
        arcText(prev == null ? tr('pacW') : tr('winnerW'), p.x, p.y, r * 1.18, r * 0.3, '#fff27a', '#ff8a12', '#5a2200');
      } else if (i === prev) {
        const jx = Math.sin(t * 50) * r * 0.025;
        rowCircle(S, i, p.x + (morphed ? 0 : jx), p.y, r, morphed ? 'ghost' : 'eaterDizzy', t, 1);
        // linhas de choque
        ctx.save(); ctx.strokeStyle = shade(PLAYER_COLORS[i], 0.6); ctx.lineWidth = Math.max(2, r * 0.03);
        for (let q = 0; q < 8; q++) {
          if (morphed || hash2(q, Math.floor(t * 14)) < 0.45) continue;
          const lx = p.x + (q < 4 ? -1 : 1) * r * (0.75 + (q % 4) * 0.09), ly = p.y + (hash2(q, 7) - 0.5) * r * 0.9;
          ctx.beginPath(); ctx.moveTo(lx, ly - r * 0.35); ctx.lineTo(lx, ly + r * 0.35); ctx.stroke();
        }
        ctx.restore();
        arcText(tr('loserW'), p.x, p.y, r * 1.18, r * 0.3, '#ffffff', '#4ab8ff', '#0a2a6a');
      } else rowCircle(S, i, p.x, p.y, r, 'ghost', t, 1);
      scoreBox(S, i, p.x, p.y, r, 1);
    });
    // seta e celular saindo de quem estava com o Comilão e indo até quem pegou
    const k = ids.indexOf(to), target = G.at[Math.max(0, k)];
    const pk = prev != null ? ids.indexOf(prev) : -1, from = pk >= 0 ? G.at[pk] : null;
    const devY = (p) => Math.min(H - H * 0.17, p.y + r * 2.15);
    const rowY = devY(target);
    const sx0 = from ? from.x : W * 0.06, sy0 = from ? devY(from) : rowY;
    const slide = Math.min(1, Math.max(0, (t - 0.5) / 0.7)), ease = slide < 0.5 ? 2 * slide * slide : 1 - Math.pow(-2 * slide + 2, 2) / 2;
    const ps = Math.min(r * 0.75, H * 0.12);
    let phx = sx0 + (target.x - sx0) * ease, phy = sy0 + (rowY - sy0) * ease;
    const ang = Math.atan2(rowY - sy0, target.x - sx0);
    // seta: entre a origem e o celular, apontando para onde ele vai
    if (t > 0.35 && t < (dev === 'phone' ? 1e9 : 1.6) && Math.hypot(target.x - sx0, rowY - sy0) > ps) {
      const pulse = (t * 1.2) % 1;
      const ax = sx0 + (target.x - sx0) * (0.25 + 0.5 * pulse), ay = sy0 + (rowY - sy0) * (0.25 + 0.5 * pulse);
      ctx.save(); ctx.globalAlpha *= Math.min(1, (t - 0.35) / 0.2) * (pulse < 0.85 ? 1 : (1 - pulse) / 0.15);
      bigArrow(ax, ay - (Math.abs(rowY - sy0) < 1 ? ps * 0.9 : 0), ps * 0.6, ang);
      ctx.restore();
    }
    if (dev === 'monitor') {
      // monitor: chega em quem pegou o Comilão e depois sai de cena pela direita
      const out = Math.max(0, (t - 1.6) / 0.7);
      phx += out * out * (W - phx + ps * 2);
      drawMonitor(phx, phy, ps, PLAYER_COLORS[to], t);
    } else if (dev === 'rotate') {
      // celular: gira para ficar em pé e vai até o lugar da tela do Comilão, já mostrando o mapa
      const rot = Math.min(1, Math.max(0, (t - 1.25) / 0.35));
      const g = Math.min(1, Math.max(0, (t - 1.6) / 0.9)), ge = g < 0.5 ? 2 * g * g : 1 - Math.pow(-2 * g + 2, 2) / 2;
      const T = phoneTarget(a.eater, ps);
      const gx = phx + (T.x - phx) * ge, gy = phy + (T.y - phy) * ge, gs = ps + (T.s - ps) * ge;
      ctx.save(); ctx.translate(gx, gy); ctx.rotate(-Math.PI / 2 * (1 - rot));
      drawPhoneIcon(0, 0, gs, PLAYER_COLORS[to], t, rot >= 1 ? S : null, g > 0);
      ctx.restore();
    } else drawPhoneIcon(phx, phy, ps, PLAYER_COLORS[to], t);
    // texto piscando com sublinhado vermelho
    if (t > 0.9) {
      const fs = Math.max(10, Math.min(W / 42, H * 0.035));
      const ty = Math.min(H - fs * 1.4, rowY + ps * 0.75 + fs);
      const msg = dev !== 'phone' ? tr(prev == null ? 'isThePac' : 'newPacIs', whoOf(S, to)) : layout.noPhone ? tr('noPhone') : tr('takePhone2');
      ctx.save(); ctx.globalAlpha *= Math.floor(t * 2.5) % 2 ? 1 : 0.45;
      ctx.font = `${fs}px "Press Start 2P", monospace`;
      const tw = ctx.measureText(msg).width;
      textC(msg, W / 2, ty, fs, layout.noPhone ? '#ff6b6b' : '#ffe066');
      ctx.fillStyle = '#d42a1e'; ctx.fillRect(W / 2 - tw / 2 - fs, ty + fs * 0.85, tw + fs * 2, Math.max(2, fs * 0.2));
      ctx.restore();
      if (layout.noPhone && dev === 'phone') textC(tr('noPhoneHint'), W / 2, ty + fs * 1.9, fs * 0.7, '#ffb3b3');
    }
    ctx.restore();
  }
  // para onde o celular vai no versus local: o lugar da tela do Comilão (ou some pela esquerda)
  function phoneTarget(er, ps) {
    if (!er) return { x: -ps * 3, y: H / 2, s: ps * 1.5 };
    const s = Math.min(er.h * 0.92, er.w * 0.92 / 0.62);
    return { x: er.x + er.w / 2, y: er.y + er.h / 2, s };
  }
  // depois do COMEÇAR: troca dos personagens, o círculo do novo Comilão sai e os fantasmas voam para os seus lugares
  const OUTRO = 1.9;
  function phoneOutro(S, a, t) {
    const ids = [0, 1, 2, 3].filter(i => S.players[i].kind !== 'none');
    const G = rowGeom(ids), r = G.r;
    const L = a.rect ? ghostLayout(S, a.rect) : { ghosts: [], circles: [] };
    if (a.morphed) t = Math.max(t, 0.13);
    const rotDev = a.dev === 'rotate';
    const bg = rotDev ? Math.max(0, 1 - Math.max(0, t - 0.25) / 0.7) : t < 0.8 ? 1 : Math.max(0, 1 - (t - 0.8) / 0.9);
    ctx.save();
    ctx.globalAlpha = bg; ctx.fillStyle = '#000';
    if (rotDev && a.eater) {
      // a área da tela do Comilão aparece logo (o celular vira ela); o resto escurece e clareia
      const e = a.eater; ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(e.x + e.w, e.y, -e.w, e.h); ctx.clip('evenodd'); ctx.fillRect(0, 0, W, H); ctx.restore();
    } else ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    if (rotDev) {
      const ps = Math.min(r * 0.75, H * 0.12), T = phoneTarget(a.eater, ps);
      const z = Math.min(1, t / 0.55);
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - z);
      drawPhoneIcon(T.x, T.y, T.s * (1 + z * 0.6), PLAYER_COLORS[a.to], t, S, true);
      ctx.restore();
    }
    if (t < 0.8) goalBadge(S, W / 2, H * 0.02, G.top * 0.42);
    const flash = Math.max(0, 1 - Math.abs(t - 0.12) / 0.12);
    ids.forEach((i, k) => {
      const p = G.at[k];
      if (i === a.to) {
        const sc = t < 0.45 ? 1 : Math.max(0, 1 - (t - 0.45) / 0.3);
        if (sc <= 0) return;
        ctx.save(); ctx.globalAlpha = sc;
        sunburst(p.x, p.y, r * sc, PLAYER_COLORS[i], t);
        rowCircle(S, i, p.x, p.y, r, t < 0.12 ? 'ghost' : 'eater', t, sc);
        scoreBox(S, i, p.x, p.y, r, sc);
        if (!a.morphed) drawPhoneIcon(p.x, Math.min(H - H * 0.17, p.y + r * 2.15) + Math.max(0, t - 0.3) * H * 1.5, Math.min(r * 0.75, H * 0.12), PLAYER_COLORS[i], t);
        ctx.restore();
        return;
      }
      // fantasmas: da fileira para o seu círculo na tela dos fantasmas
      const dst = a.targets ? a.targets[i] : L.circles[L.ghosts.indexOf(i)];
      const m = !dst ? 0 : Math.min(1, Math.max(0, (t - 0.75) / 0.85));
      const e = m < 0.5 ? 2 * m * m : 1 - Math.pow(-2 * m + 2, 2) / 2;
      const cx = dst ? p.x + (dst.x - p.x) * e : p.x, cy = dst ? p.y + (dst.y - p.y) * e : p.y;
      const rr = dst ? r + (dst.r - r) * e : r;
      const alpha = dst ? (m < 0.75 ? 1 : Math.max(0, 1 - (m - 0.75) / 0.25)) : Math.max(0, 1 - Math.max(0, t - 0.6) / 0.5);
      ctx.save(); ctx.globalAlpha = alpha;
      rowCircle(S, i, cx, cy, rr, t < 0.12 && i === a.prev ? 'eaterDizzy' : 'ghost', t, 1);
      if (t < 0.75) scoreBox(S, i, p.x, p.y, r, Math.max(0, 1 - t / 0.75));
      ctx.restore();
    });
    if (flash > 0) { ctx.globalAlpha = flash * 0.8; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
  }
  // celular do modo TV durante o total: tela azul pedindo para olhar a TV
  function lookAtTv(S, neutral) {
    ctx.save();
    const bgc = neutral ? '#1d2a6b' : shade(PLAYER_COLORS[S.pac], -0.3); // cor de quem estava com o Comilão
    ctx.fillStyle = bgc; ctx.fillRect(0, 0, W, H);
    const u = Math.max(3, Math.floor(Math.min(W, H) / 60));
    const cx = W / 2, cy = H * 0.42;
    // TV em blocos de pixel
    ctx.fillStyle = '#fff'; ctx.fillRect(cx - u * 7, cy - u * 6, u * 14, u * 10);
    ctx.fillStyle = bgc; ctx.fillRect(cx - u * 6, cy - u * 5, u * 12, u * 8);
    ctx.fillStyle = '#fff'; ctx.fillRect(cx - u * 2, cy + u * 4, u * 4, u); ctx.fillRect(cx - u * 4, cy + u * 5, u * 8, u);
    ctx.font = `${u * 3}px "Press Start 2P", monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('TV', cx, cy - u);
    // setinha pulando
    const ay = cy + u * 9 + (Math.floor(S.time * 3) % 2) * u;
    ctx.fillRect(cx - u, ay, u * 2, u); ctx.fillRect(cx - u * 2, ay + u, u * 4, u);
    const fs = Math.max(8, Math.min(W / 22, u * 2.6));
    ctx.font = `${fs}px "Press Start 2P", monospace`; ctx.fillStyle = '#ffe066';
    ctx.fillText(tr('lookTv'), cx, ay + u * 5);
    ctx.restore();
  }

  // ---------- tela de vitória: letras saltitantes, o vencedor pulando em cima dos outros e a lista de pontos
  function halftone(x, y, w, h, bg, dot, up) {
    ctx.fillStyle = bg; ctx.fillRect(x, y, w, h);
    const s = Math.max(8, Math.min(w, 900) / 40);
    ctx.fillStyle = dot;
    for (let yy = 0; yy * s < h + s; yy++) {
      const f = up ? 1 - yy * s / h : yy * s / h;
      const rr = s * 0.48 * Math.max(0.08, Math.min(1, f * 1.25));
      for (let xx = 0; xx * s < w + s; xx++) {
        ctx.beginPath(); ctx.arc(x + xx * s + (yy % 2) * s / 2, y + yy * s, rr, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  function crown(x, y, s) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#ffd21f'; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = Math.max(2, s * 0.08); ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-s * 0.6, s * 0.35); ctx.lineTo(-s * 0.7, -s * 0.3); ctx.lineTo(-s * 0.3, s * 0.02); ctx.lineTo(0, -s * 0.5);
    ctx.lineTo(s * 0.3, s * 0.02); ctx.lineTo(s * 0.7, -s * 0.3); ctx.lineTo(s * 0.6, s * 0.35); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff3b6b'; ctx.beginPath(); ctx.arc(0, s * 0.12, s * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  let vicStart = null;
  const CLEAR_T = 2.8; // duração do letreiro "JOGO ZERADO!!" antes da tela de vitória
  // letreiro quando alguém chega na meta do versus
  function gameCleared(S, t) {
    const out = t > CLEAR_T - 0.35 ? Math.max(0, (CLEAR_T - t) / 0.35) : 1;
    ctx.save();
    ctx.globalAlpha = out;
    ctx.fillStyle = `rgba(50,18,0,${Math.min(0.55, t * 1.5)})`; ctx.fillRect(0, 0, W, H);
    const gr = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.65);
    gr.addColorStop(0, `rgba(255,170,40,${Math.min(0.45, t * 1.2)})`); gr.addColorStop(1, 'rgba(255,100,0,0.08)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    const txt = tr('gameCleared'), n = txt.length;
    const fs = Math.min(W / (n * 1.05), H * 0.12);
    ctx.font = `${fs}px "Press Start 2P", monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const cw = fs * 1.0, x0 = W / 2 - (n - 1) * cw / 2;
    ctx.translate(W / 2, H / 2); ctx.rotate(-0.04); ctx.translate(-W / 2, -H / 2);
    for (let i = 0; i < n; i++) {
      const ch = txt[i]; if (ch === ' ') continue;
      const ti = t - i * 0.045; if (ti <= 0) continue;
      // cada letra cai e quica, depois ondula de leve
      const drop = ti < 0.35 ? (1 - ti / 0.35) : 0, bounce = ti < 0.55 && ti >= 0.35 ? Math.sin((ti - 0.35) / 0.2 * Math.PI) * 0.18 : 0;
      const y = H / 2 - drop * H * 0.6 - bounce * fs + Math.sin(t * 5 + i * 0.6) * fs * 0.06 * (ti > 0.6 ? 1 : 0);
      const x = x0 + i * cw;
      ctx.lineWidth = fs * 0.42; ctx.strokeStyle = '#13207a'; ctx.strokeText(ch, x + fs * 0.07, y + fs * 0.09);
      ctx.lineWidth = fs * 0.26; ctx.strokeStyle = '#2e4fd8'; ctx.strokeText(ch, x, y);
      const g = ctx.createLinearGradient(0, y - fs / 2, 0, y + fs / 2); g.addColorStop(0, '#fffbb0'); g.addColorStop(0.55, '#ffe11f'); g.addColorStop(1, '#ffb400');
      ctx.fillStyle = g; ctx.fillText(ch, x, y);
    }
    ctx.restore();
  }
  function victory(S, t) {
    const win = S.info.winner;
    const ids = [0, 1, 2, 3].filter(i => S.players[i].kind !== 'none');
    const a = Math.min(1, t / 0.5);
    ctx.save();
    ctx.globalAlpha = a;
    const wide = W > H * 1.15;
    const art = wide ? { x: 0, y: 0, w: W * 0.5, h: H } : { x: 0, y: 0, w: W, h: H * 0.42 };
    const list = wide ? { x: W * 0.5, y: 0, w: W * 0.5, h: H * 0.9 } : { x: 0, y: H * 0.43, w: W, h: H * 0.43 };
    // fundo creme com faixas pontilhadas
    ctx.fillStyle = '#fff4d8'; ctx.fillRect(0, 0, W, H);
    const band = Math.min(art.h, art.w) * 0.1;
    halftone(art.x, art.y, art.w, band, '#ffe8a6', '#ffbf2e', true);
    halftone(art.x, art.y + art.h - band, art.w, band, '#ffe8a6', '#ffbf2e', false);
    ctx.fillStyle = '#ffb21f'; ctx.fillRect(art.x, art.y + art.h - band * 0.25, art.w, band * 0.25);
    if (wide) { ctx.fillStyle = '#ffb21f'; ctx.fillRect(list.x - 3, 0, 6, H); }
    // confete
    for (let i = 0; i < 40; i++) {
      const hx = hash2(i, 3), hy = hash2(i, 5), hc = hash2(i, 9);
      const cx = art.x + ((hx * art.w + Math.sin(t * 2 + i) * 20) % art.w), cy = art.y + ((hy * art.h + t * (60 + hc * 80)) % art.h);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 3 + i);
      ctx.fillStyle = PLAYER_COLORS[ids[i % ids.length]]; ctx.fillRect(-4, -2, 8, 4); ctx.restore();
    }
    // letras saltitantes em arco
    const word = tr('winnerBig');
    const lc = ['#7ed957', '#ffd23a', '#5ec8ff', '#6fe0b0', '#ff8fb1', '#ffa94d', '#b58cff', '#ff6b6b'];
    const ls = Math.min(art.w / (word.length + 1.5), art.h * 0.15);
    [...word].forEach((ch, i) => {
      const drop = Math.min(1, Math.max(0, (t - 0.3 - i * 0.08) / 0.4));
      if (drop <= 0) return;
      const off = i - (word.length - 1) / 2;
      const lx = art.x + art.w / 2 + off * ls * 1.08;
      const ly = art.y + band + ls * 0.9 + Math.pow(off / word.length, 2) * ls * 2.2 - Math.abs(Math.sin(t * 4 + i * 0.7)) * ls * 0.18 - (1 - drop) * art.h * 0.4;
      ctx.save(); ctx.translate(lx, ly); ctx.rotate(off * 0.06 + Math.sin(t * 3 + i) * 0.06);
      ctx.font = `${ls}px "Press Start 2P", monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      ctx.fillStyle = 'rgba(90,60,0,0.25)'; ctx.fillText(ch, ls * 0.08, ls * 0.12);
      ctx.lineWidth = ls * 0.28; ctx.strokeStyle = '#4a3a2a'; ctx.strokeText(ch, 0, 0);
      ctx.fillStyle = lc[i % lc.length]; ctx.fillText(ch, 0, 0);
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(-ls * 0.3, -ls * 0.38, ls * 0.25, ls * 0.12);
      ctx.restore();
    });
    // vencedor pulando em cima dos outros (achatados e tontos)
    const gy = art.y + art.h - band * 1.4, unit = Math.min(art.w, art.h * 0.9) / 240;
    const losers = ids.filter(i => i !== win);
    losers.forEach((i, k) => {
      const lx = art.x + art.w / 2 + (k - (losers.length - 1) / 2) * 34 * unit;
      ctx.save(); ctx.translate(lx, gy); ctx.scale(unit * 1.3, unit * 0.55); ctx.rotate((k - 1) * 0.15);
      drawGhost(ctx, 0, -12, 2, PLAYER_COLORS[i], 0, {}); ctx.restore();
      textC('@', lx, gy - 22 * unit + Math.sin(t * 5 + k) * 2, 8 * unit, '#fff', null);
    });
    const ph = Math.abs(Math.sin(t * 3.2));
    const squash = ph < 0.25 ? 1 - (0.25 - ph) * 0.8 : 1;
    const wy = gy - 26 * unit - ph * 36 * unit;
    ctx.save(); ctx.translate(art.x + art.w / 2, wy); ctx.scale(unit * 2.2 / squash * 0.95, unit * 2.2 * squash);
    if (win === S.pac) drawEater(ctx, 0, 0, 4, PLAYER_COLORS[win], S.time, null);
    else drawGhost(ctx, 0, 0, 2, PLAYER_COLORS[win], S.time, {});
    ctx.restore();
    // lista de jogadores
    const rows = ids.length, rh = Math.min(list.h * 0.8 / rows, list.w * 0.2);
    const x0 = list.x + list.w * 0.05, rw = list.w * 0.9, y0 = list.y + (list.h - rh * rows) / 2;
    const fs = Math.max(7, Math.min(16, rh * 0.18, rw / 34));
    const k = Math.min(1, Math.max(0, (t - 1.2) / 1.4));
    ids.forEach((i, n) => {
      const pl = S.players[i], bot = pl.kind === 'bot', col = PLAYER_COLORS[i];
      const slide = Math.min(1, Math.max(0, (t - 0.6 - n * 0.15) / 0.4));
      const y = y0 + n * rh;
      ctx.save(); ctx.globalAlpha = a * slide; ctx.translate((1 - slide) * list.w * 0.4, 0);
      // ícone
      const is = rh * 0.78, ix = x0, iy = y + rh * 0.11;
      ctx.fillStyle = '#4a3fb5'; roundRect(ctx, ix, iy, is, is, is * 0.18); ctx.fill();
      ctx.fillStyle = shade(col, -0.1); roundRect(ctx, ix + is * 0.08, iy + is * 0.08, is * 0.84, is * 0.84, is * 0.12); ctx.fill();
      ctx.save(); ctx.translate(ix + is / 2, iy + is / 2); const cs = is / 40; ctx.scale(cs, cs);
      if (i === win && win === S.pac) drawEater(ctx, 0, 0, 4, col, 0.08, null); else drawGhost(ctx, 0, 0, 2, col, 0, {});
      ctx.restore();
      if (i === win) crown(ix + is * 0.25, iy - is * 0.02, is * 0.4);
      // textos e barras
      const tx = ix + is + rw * 0.04, nw = rw * 0.5, sx = tx + nw + rw * 0.04, sw = x0 + rw - sx;
      ctx.font = `${fs}px "Press Start 2P", monospace`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = '#6a5a8a'; ctx.font = `${Math.min(fs, nw / 13)}px "Press Start 2P", monospace`; ctx.fillText(tr('playerNum', i + 1), tx, y + rh * 0.08);
      ctx.fillText(tr('scoreW'), sx, y + rh * 0.08);
      const bh = rh * 0.42, bby = y + rh * 0.36;
      ctx.fillStyle = '#c47a1e'; roundRect(ctx, tx, bby, nw, bh, bh * 0.2); ctx.fill();
      ctx.fillStyle = shade(col, 0.45); roundRect(ctx, tx + 3, bby + 3, nw - 6, bh - 6, bh * 0.16); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
      for (let ly = bby + 6; ly < bby + bh - 4; ly += 4) { ctx.beginPath(); ctx.moveTo(tx + 6, ly); ctx.lineTo(tx + nw - 6, ly); ctx.stroke(); }
      const nm = (pl.label || (bot ? 'BOT' : tr('userW'))).slice(0, 10);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `${Math.min(bh * 0.42, fs * 1.2)}px "Press Start 2P", monospace`;
      ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.strokeText(nm, tx + nw / 2, bby + bh / 2); ctx.fillStyle = '#2a2a3a'; ctx.fillText(nm, tx + nw / 2, bby + bh / 2);
      ctx.fillStyle = '#c47a1e'; roundRect(ctx, sx, bby, sw, bh, bh * 0.2); ctx.fill();
      ctx.fillStyle = '#fff04a'; roundRect(ctx, sx + 3, bby + 3, sw - 6, bh - 6, bh * 0.16); ctx.fill();
      ctx.textAlign = 'right'; ctx.font = `${Math.min(bh * 0.5, fs * 1.5)}px "Press Start 2P", monospace`;
      ctx.lineWidth = 5; ctx.strokeStyle = '#3a2a1a'; ctx.strokeText(String(Math.round(pl.score * k)), sx + sw - bh * 0.3, bby + bh / 2 + 1);
      ctx.fillStyle = '#fff'; ctx.fillText(String(Math.round(pl.score * k)), sx + sw - bh * 0.3, bby + bh / 2 + 1);
      ctx.restore();
    });
    // desfile no rodapé: fantasmas correndo atrás do Comilão
    const fy = H - Math.min(H * 0.04, 22), fsz = Math.min(H * 0.035, 18) / 16;
    const span = W + 300, px = (t * 120) % span - 150;
    ctx.save(); ctx.translate(px, fy); ctx.scale(fsz, fsz); drawEater(ctx, 0, 0, 4, PLAYER_COLORS[win], S.time, null); ctx.restore();
    losers.concat([win]).slice(0, 4).forEach((i, k2) => { ctx.save(); ctx.translate(px - (k2 + 1) * 34 * fsz, fy); ctx.scale(fsz, fsz); drawGhost(ctx, 0, 0, 4, PLAYER_COLORS[i], S.time, {}); ctx.restore(); });
    ctx.restore();
  }

  // ---------- cena animada de troca entre TV e celular (modo TV)
  let swapAnim = null, outroAnim = null, ghostRect = null, eaterRect = null, dsTargets = null;
  function roundRect(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function textC(t, x, y, size, color, glow) {
    ctx.font = `${size}px "Press Start 2P", monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(3, size / 4); ctx.strokeStyle = '#000'; ctx.strokeText(t, x, y);
    if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = size; }
    ctx.fillStyle = color; ctx.fillText(t, x, y); ctx.shadowBlur = 0;
  }
  function swapScene(S, layout, a) {
    const now = performance.now() / 1000, t = now - a.start;
    const to = a.to, from = a.from, col = PLAYER_COLORS[to];
    // abertura/fechamento em círculo
    let rad = Math.hypot(W, H);
    if (a.end) rad *= Math.max(0, 1 - (now - a.end) / 0.45);
    else rad *= Math.min(1, t / 0.55) ** 2;
    ctx.save();
    ctx.beginPath(); ctx.arc(W / 2, H / 2, Math.max(1, rad), 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#06030f'; ctx.fillRect(0, 0, W, H);
    // raios girando
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(t * 0.25);
    for (let i = 0; i < 18; i++) {
      ctx.rotate(Math.PI * 2 / 18);
      ctx.fillStyle = i % 2 ? col + '18' : '#ffffff06';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.hypot(W, H), -90); ctx.lineTo(Math.hypot(W, H), 90); ctx.fill();
    }
    ctx.restore();
    const glow = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.6);
    glow.addColorStop(0, col + '40'); glow.addColorStop(1, '#0000');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);

    const portrait = W < H;
    const u = Math.min(W, H) / (portrait ? 7.5 : 9);
    const tv = portrait ? { x: W / 2, y: H * 0.36 } : { x: W * 0.28, y: H * 0.53 };
    const ph = portrait ? { x: W / 2, y: H * 0.68 } : { x: W * 0.72, y: H * 0.53 };
    // TV
    const tw = u * 3.8, th = u * 2.5;
    ctx.fillStyle = '#2a2a3a'; ctx.fillRect(tv.x - u * 0.15, tv.y + th / 2, u * 0.3, u * 0.5);
    ctx.fillRect(tv.x - u * 0.8, tv.y + th / 2 + u * 0.45, u * 1.6, u * 0.15);
    roundRect(ctx, tv.x - tw / 2, tv.y - th / 2, tw, th, u * 0.2); ctx.fillStyle = '#1b1b28'; ctx.fill();
    ctx.strokeStyle = '#5a5a7a'; ctx.lineWidth = 3; ctx.stroke();
    roundRect(ctx, tv.x - tw / 2 + u * 0.15, tv.y - th / 2 + u * 0.15, tw - u * 0.3, th - u * 0.3, u * 0.1);
    const sg = ctx.createLinearGradient(0, tv.y - th / 2, 0, tv.y + th / 2);
    sg.addColorStop(0, '#16124a'); sg.addColorStop(1, '#070418'); ctx.fillStyle = sg; ctx.fill();
    const ghosts = [0, 1, 2, 3].filter(i => i !== to);
    const gs = (u * 0.42) / (TS * 0.46);
    ghosts.forEach((gi, k) => {
      ctx.save();
      ctx.translate(tv.x + (k - 1) * u * 1.0, tv.y + Math.sin(now * 4 + k) * u * 0.08); ctx.scale(gs, gs);
      drawGhost(ctx, 0, 0, k === 0 ? 4 : k === 2 ? 3 : 2, PLAYER_COLORS[gi], now, {});
      ctx.restore();
    });
    textC('TV', tv.x, tv.y - th / 2 - u * 0.35, Math.max(10, u * 0.22), '#aab');
    // celular
    const pw = u * 1.55, phh = u * 2.9, pulse = 0.5 + 0.5 * Math.sin(now * 5);
    ctx.save();
    ctx.translate(ph.x, ph.y); ctx.rotate(Math.sin(now * 2.2) * 0.06);
    ctx.shadowColor = col; ctx.shadowBlur = 20 + pulse * 25;
    roundRect(ctx, -pw / 2, -phh / 2, pw, phh, u * 0.22); ctx.fillStyle = '#111'; ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.stroke();
    roundRect(ctx, -pw / 2 + u * 0.1, -phh / 2 + u * 0.25, pw - u * 0.2, phh - u * 0.5, u * 0.08);
    ctx.fillStyle = '#0a0620'; ctx.fill();
    ctx.save(); const es = (u * 0.5) / (TS * 0.47); ctx.translate(0, -u * 0.35); ctx.scale(es, es);
    drawEater(ctx, 0, 0, 4, col, now, null); ctx.restore();
    roundRect(ctx, -pw * 0.36, u * 0.55, pw * 0.72, u * 0.42, u * 0.1);
    ctx.fillStyle = pulse > 0.5 ? col : shade(col, -0.3); ctx.fill();
    textC(tr('startBtn').replace('▶ ', ''), 0, u * 0.76, Math.max(6, u * 0.11), '#fff');
    ctx.restore();
    textC('CELULAR', ph.x, ph.y - phh / 2 - u * 0.35, Math.max(10, u * 0.22), '#aab');
    // brilhos ao redor do celular
    for (let i = 0; i < 10; i++) {
      const ang = i / 10 * Math.PI * 2 + now * 0.6, rr = u * (1.9 + 0.2 * Math.sin(now * 3 + i));
      const sz = u * 0.07 * (0.5 + 0.5 * Math.sin(now * 6 + i * 2));
      ctx.fillStyle = i % 2 ? '#fff' : col;
      ctx.save(); ctx.translate(ph.x + Math.cos(ang) * rr * 0.75, ph.y + Math.sin(ang) * rr); ctx.rotate(Math.PI / 4);
      ctx.fillRect(-sz, -sz, sz * 2, sz * 2); ctx.restore();
    }
    // jogadores trocando de lugar em arco
    const P = 2.4, p = (t % P) / P, e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    const arc = (A, B, up, k) => {
      const cx = (A.x + B.x) / 2 + (portrait ? (up ? -u * 2.6 : u * 2.6) : 0);
      const cy = (A.y + B.y) / 2 + (portrait ? 0 : (up ? -u * 2.6 : u * 2.6));
      const x = (1 - k) * (1 - k) * A.x + 2 * (1 - k) * k * cx + k * k * B.x;
      const y = (1 - k) * (1 - k) * A.y + 2 * (1 - k) * k * cy + k * k * B.y;
      return { x, y };
    };
    const trail = (A, B, up, c) => {
      for (let i = 0; i <= 24; i++) {
        const q = arc(A, B, up, i / 24);
        ctx.fillStyle = c + '55'; ctx.beginPath(); ctx.arc(q.x, q.y, 2.5, 0, Math.PI * 2); ctx.fill();
      }
    };
    const tvEdge = portrait ? { x: tv.x, y: tv.y + th / 2 } : { x: tv.x + tw / 2, y: tv.y };
    const phEdge = portrait ? { x: ph.x, y: ph.y - phh / 2 } : { x: ph.x - pw / 2, y: ph.y };
    trail(tvEdge, phEdge, true, col);
    const s1 = arc(tvEdge, phEdge, true, e);
    ctx.save(); ctx.translate(s1.x, s1.y);
    const sc = (u * 0.38) / (TS * 0.46);
    ctx.scale(sc, sc);
    if (e < 0.5) drawGhost(ctx, 0, 0, 4, col, now, {}); else drawEater(ctx, 0, 0, 4, col, now, null);
    ctx.restore();
    textC(`${tr('P')}${to + 1}`, s1.x, s1.y - u * 0.55, Math.max(9, u * 0.2), col);
    if (from != null) {
      const fc = PLAYER_COLORS[from];
      trail(phEdge, tvEdge, false, fc);
      const s2 = arc(phEdge, tvEdge, false, e);
      ctx.save(); ctx.translate(s2.x, s2.y); ctx.scale(sc, sc);
      if (e < 0.5) drawEater(ctx, 0, 0, 3, fc, now, null); else drawGhost(ctx, 0, 0, 3, fc, now, {});
      ctx.restore();
      textC(`${tr('P')}${from + 1}`, s2.x, s2.y + u * 0.6, Math.max(9, u * 0.2), fc);
    }
    // textos
    const big = Math.max(14, Math.min(W / 18, u * 0.5));
    textC(a.first ? tr('grabPhone') : tr('swapPhone'), W / 2, H * 0.1, big * (1 + 0.04 * Math.sin(now * 4)), '#fff', col);
    textC(tr('becomesLong', to + 1, pname(to).toUpperCase()), W / 2, H * 0.1 + big * 1.4, big * 0.5, col);
    const bottomY = portrait ? H * 0.9 : H * 0.86;
    if (layout.noPhone) {
      textC(tr('noPhone'), W / 2, bottomY, big * 0.5, '#ff6b6b');
      textC(tr('noPhoneHint'), W / 2, bottomY + big * 0.8, big * 0.36, '#ffb3b3');
    } else {
      textC(tr('takePhone', to + 1), W / 2, bottomY, big * 0.46, pulse > 0.3 ? '#ffe066' : '#c9a800');
      if (from != null) textC(tr('backCtl', from + 1), W / 2, bottomY + big * 0.8, big * 0.38, PLAYER_COLORS[from]);
    }
    ctx.restore();
  }

  // grade 2x2: cada jogador tem seu quadrante fixo; o do Comilão vira radar
  // quadrante de vaga vazia (online sem bots)
  function emptyView(r) {
    ctx.save();
    ctx.fillStyle = '#07061a'; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = '#222'; ctx.lineWidth = 4; ctx.strokeRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    textC(tr('emptySlot'), r.x + r.w / 2, r.y + r.h / 2, Math.max(9, Math.min(16, r.w / 24)), '#555');
    ctx.restore();
  }
  // ---------- tela dos fantasmas no estilo "3 círculos": cada fantasma num círculo,
  // placar à esquerda, meta no topo, contador de bolinhas e radar à direita
  let bgTile = null, bgPat = null;
  function bgPattern() {
    if (bgPat) return bgPat;
    bgTile = document.createElement('canvas'); bgTile.width = 360; bgTile.height = 360;
    const g = bgTile.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 360, 360);
    const cols = ['#ff3b3b', '#3b8bff', '#ff79d6', '#ff9f1c', '#3bd16f', '#ffe23b', '#9b5cff', '#2fe0e0'];
    let n = 0;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const px = x * 90 + 45 + (y % 2) * 30 - 15, py = y * 90 + 45;
      g.save(); g.globalAlpha = 0.22; g.translate(px, py); g.rotate((hash2(x, y) - 0.5) * 0.8); g.scale(1.1, 1.1);
      const c = cols[n++ % cols.length];
      if ((x + y * 3) % 5 === 4) drawEater(g, 0, 0, 4, c, 0.1, null);
      else drawGhost(g, 0, 0, 4, c, 0, {});
      g.restore();
    }
    bgPat = ctx.createPattern(bgTile, 'repeat');
    return bgPat;
  }
  // letras de fliperama: degradê com contorno grosso
  function arcadeText(t, x, y, size, c1, c2, edge, align) {
    ctx.save();
    ctx.font = `${size}px "Press Start 2P", monospace`;
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.42; ctx.strokeStyle = edge || '#3a1600'; ctx.strokeText(t, x, y + size * 0.08);
    ctx.lineWidth = size * 0.3; ctx.strokeText(t, x, y);
    const gr = ctx.createLinearGradient(0, y - size / 2, 0, y + size / 2);
    gr.addColorStop(0, c1); gr.addColorStop(1, c2);
    ctx.fillStyle = gr; ctx.fillText(t, x, y);
    ctx.restore();
  }
  // placa da meta no topo (rótulo + número numa caixa)
  function goalBadge(S, cx, y, s, noFruit) { badge(tr('goalW'), S.target, cx, y, s); if (!noFruit) fruitBox(S, cx, y + s * 1.98, s * 1.4); }
  // quadrinho com a fruta, embaixo da pontuação, enquanto ela estiver no mapa
  function fruitBox(S, cx, y, bs) {
    const f = S.fruit;
    if (!f || (S.phase !== 'play' && S.phase !== 'freeze')) return;
    if (f.t != null && f.t < 2 && Math.floor(S.time * 6) % 2) return; // pisca quando está para sumir
    ctx.save();
    const x = cx - bs / 2, rad = bs * 0.2;
    ctx.fillStyle = '#ffd21f'; roundRect(ctx, x - bs * 0.07, y - bs * 0.07, bs * 1.14, bs * 1.14, rad * 1.2); ctx.fill();
    ctx.fillStyle = '#7a3a00'; roundRect(ctx, x - bs * 0.02, y - bs * 0.02, bs * 1.04, bs * 1.04, rad); ctx.fill();
    const gr = ctx.createLinearGradient(0, y, 0, y + bs); gr.addColorStop(0, '#2a5fc0'); gr.addColorStop(1, '#122d6a');
    ctx.fillStyle = gr; roundRect(ctx, x + bs * 0.03, y + bs * 0.03, bs * 0.94, bs * 0.94, rad * 0.8); ctx.fill();
    // brilhinhos
    ctx.fillStyle = '#fff';
    for (let k = 0; k < 3; k++) {
      const a = S.time * 2 + k * 2.1, sx = cx + Math.cos(a) * bs * 0.33, sy = y + bs / 2 + Math.sin(a * 1.3) * bs * 0.33;
      const r = bs * 0.035 * (1 + Math.sin(S.time * 8 + k));
      ctx.fillRect(sx - r, sy - r * 0.25, r * 2, r * 0.5); ctx.fillRect(sx - r * 0.25, sy - r, r * 0.5, r * 2);
    }
    ctx.translate(cx, y + bs / 2); const k = bs * 0.62 / (TS * 0.64); ctx.scale(k, k);
    drawFruit(ctx, 0, 0, f.type, S.time);
    ctx.restore();
  }
  function badge(label, value, cx, y, s) {
    arcadeText(label, cx, y + s * 0.42, s * 0.62, '#ffe66b', '#ff9a1c');
    ctx.save();
    ctx.font = `${s * 0.55}px "Press Start 2P", monospace`;
    const tw = Math.max(ctx.measureText(String(value)).width, s * 2) + s * 0.7;
    const bx = cx - tw / 2, by = y + s * 0.82, bh = s * 0.95;
    ctx.fillStyle = '#d42a1e'; roundRect(ctx, bx - s * 0.08, by - s * 0.08, tw + s * 0.16, bh + s * 0.16, s * 0.22); ctx.fill();
    const gr = ctx.createLinearGradient(0, by, 0, by + bh); gr.addColorStop(0, '#ffb43a'); gr.addColorStop(1, '#ff7a12');
    ctx.fillStyle = gr; roundRect(ctx, bx, by, tw, bh, s * 0.16); ctx.fill();
    ctx.restore();
    arcadeText(String(value), cx, by + bh / 2 + s * 0.04, s * 0.55, '#5a2a00', '#3a1600', '#ffd68a');
  }
  let fruitSeen = null; // quando a fruta apareceu (para o aviso piscar)
  function circleView(S, c, p, tab) {
    const e = S.ents[p], pl = S.players[p], bot = pl.kind === 'bot';
    const rim = PLAYER_COLORS[p];
    const scared = e.fright && S.power > 0;
    const vis = (pac) => {
      if (S.phase === 'caught' || S.phase === 'gameover') return true;
      if (e.gs !== GS_ACTIVE && e.gs !== GS_LEAVING) return false;
      const dx = wrapDx(pac.x - e.x, S.maze.w), dy = pac.y - e.y, vr = e.eagle ? VISION_EAGLE : VISION;
      return dx * dx + dy * dy <= vr * vr;
    };
    const fs = Math.max(8, Math.min(18, c.r * 0.12));
    ctx.save();
    // aba com o nome, atrás do círculo
    const label = pl.label ? pl.label.slice(0, 6) : tr('P') + (p + 1) + (bot ? ' BOT' : '');
    ctx.font = `${fs * 1.15}px "Press Start 2P", monospace`;
    const lwid = ctx.measureText(label).width;
    const ts = c.r * 0.66;
    let tx, ty;
    if (tab === 'r') { tx = c.x + c.r - ts; ty = c.y - c.r; }
    else if (tab === 'c') { tx = c.x - ts * 0.75; ty = c.y - c.r - ts * 0.32; }
    else { tx = c.x - c.r; ty = c.y - c.r; }
    const tw = Math.max(tab === 'c' ? ts * 1.5 : ts, lwid + fs * (tab === 'c' ? 2 : 1.2));
    if (tab === 'r') tx = c.x + c.r - tw;
    else if (tab === 'c') tx = c.x - tw / 2;
    if (tab !== 'n') { ctx.fillStyle = rim; roundRect(ctx, tx, ty, tw, ts, ts * 0.22); ctx.fill(); }
    ctx.textBaseline = 'top';
    ctx.lineWidth = 4; ctx.strokeStyle = '#000';
    const lx = tab === 'r' ? tx + tw - fs * 0.5 : tab === 'c' ? tx + tw / 2 : tx + fs * 0.5;
    ctx.textAlign = tab === 'r' ? 'right' : tab === 'c' ? 'center' : 'left';
    const tabAlign = ctx.textAlign;
    // visão 3D recortada no círculo
    ctx.save();
    ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.clip();
    world3D(S, { x: c.x - c.r, y: c.y - c.r, w: c.r * 2, h: c.r * 2 }, e, vis);
    ctx.font = `${fs}px "Press Start 2P", monospace`; ctx.textAlign = 'center';
    let topY = c.y - c.r * 0.72;
    if (e.eagle) {
      const t = tr('eagle'), bw = ctx.measureText(t).width + 14;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(c.x - bw / 2, topY - fs, bw, fs * 2);
      ctx.textBaseline = 'middle'; ctx.fillStyle = Math.floor(S.time * 3) % 2 ? '#ffe066' : '#fff'; ctx.fillText(t, c.x, topY);
      topY += fs * 2.4;
    }
    if (S.fruit && S.phase === 'play') {
      // aviso: os fantasmas não enxergam o mapa todo, então avisamos que a fruta apareceu
      const fresh = fruitSeen != null && S.time - fruitSeen < 2.5;
      if (!fresh || Math.floor(S.time * 6) % 2 === 0) {
        const t = tr('fruitUp'), bw = ctx.measureText(t).width + fs * 3.2;
        ctx.fillStyle = 'rgba(80,0,40,0.75)'; roundRect(ctx, c.x - bw / 2, topY - fs * 1.1, bw, fs * 2.2, fs * 0.5); ctx.fill();
        ctx.strokeStyle = '#ffb3e6'; ctx.lineWidth = 2; ctx.stroke();
        ctx.save(); ctx.translate(c.x - bw / 2 + fs * 1.3, topY); const k = fs / 11; ctx.scale(k, k); drawFruit(ctx, 0, 0, S.fruit.type, S.time); ctx.restore();
        ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffd6f0'; ctx.fillText(t, c.x + fs * 0.9, topY);
      }
    }
    let status = '';
    if (e.gs === GS_EYES || e.gs === GS_ENTER) status = tr('goingHome');
    else if (e.gs === GS_HOUSE && S.phase === 'play') status = e.hiding ? tr('hiding') + Math.max(0, Math.ceil(HIDE_MAX - (e.hideT || 0))) + 's' : tr('leaving');
    else if (scared) status = tr('run') + Math.ceil(S.power) + 's';
    if (status) {
      ctx.textBaseline = 'middle';
      const bw = ctx.measureText(status).width + 16;
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(c.x - bw / 2, c.y + c.r * 0.7 - fs, bw, fs * 2);
      ctx.fillStyle = scared ? '#9db4ff' : '#ddd'; ctx.fillText(status, c.x, c.y + c.r * 0.7);
    }
    ctx.restore();
    // aro
    ctx.lineWidth = Math.max(4, c.r * 0.055);
    ctx.strokeStyle = scared && Math.floor(S.time * 6) % 2 ? '#4a4aff' : rim;
    ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath(); ctx.arc(c.x, c.y, c.r - ctx.lineWidth * 2, 0, Math.PI * 2); ctx.stroke();
    // nome da aba por cima de tudo
    ctx.font = `${fs * 1.15}px "Press Start 2P", monospace`; ctx.textBaseline = 'top'; ctx.textAlign = tabAlign;
    ctx.lineWidth = 4; ctx.strokeStyle = '#000';
    if (tab !== 'n') { ctx.strokeText(label, lx, ty + fs * 0.5); ctx.fillStyle = '#fff'; ctx.fillText(label, lx, ty + fs * 0.5); }
    ctx.restore();
  }
  // placar: uma pílula por jogador
  function scorePanel(S, r, opts) {
    const ids = [0, 1, 2, 3].filter(i => S.players[i].kind !== 'none');
    const gap = r.h * 0.04, rh = Math.min((r.h - gap * (ids.length - 1)) / ids.length, r.w * 0.24);
    const fs = Math.max(8, Math.min(20, rh * 0.36, r.w / 15));
    ids.forEach((i, k) => {
      const pl = S.players[i], bot = pl.kind === 'bot', col = PLAYER_COLORS[i], isPac = i === S.pac;
      const y = r.y + k * (rh + gap);
      ctx.save();
      ctx.fillStyle = isPac ? shade(col, -0.55) : '#1b1b1f';
      roundRect(ctx, r.x, y, r.w, rh, rh * 0.32); ctx.fill();
      ctx.lineWidth = Math.max(3, rh * 0.08); ctx.strokeStyle = col; ctx.stroke();
      ctx.font = `${fs}px "Press Start 2P", monospace`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      const label = bot ? 'BOT' : (pl.label ? pl.label.slice(0, 5) : tr('P') + (i + 1));
      ctx.fillStyle = col; ctx.fillText(label, r.x + rh * 0.3, y + rh / 2);
      const lw = ctx.measureText('MMMMM').width;
      ctx.save(); ctx.translate(r.x + rh * 0.3 + lw + rh * 0.45, y + rh / 2); const sc = rh / 44; ctx.scale(sc, sc);
      if (isPac) drawEater(ctx, 0, 0, 4, col, S.time, null); else drawGhost(ctx, 0, 0, 4, col, S.time, {});
      ctx.restore();
      ctx.textAlign = 'right'; ctx.fillStyle = '#fff';
      ctx.fillText(String(pl.score), r.x + r.w - rh * 0.3, y + rh / 2 - (i === opts.me ? fs * 0.35 : 0));
      if (i === opts.me) { ctx.font = `${fs * 0.55}px "Press Start 2P", monospace`; ctx.fillStyle = '#ffe066'; ctx.fillText(tr('youShort'), r.x + r.w - rh * 0.3, y + rh / 2 + fs * 0.6); }
      ctx.restore();
    });
  }
  // contador de bolinhas + radar (sem o Comilão; só fantasmas, bolinhas e a fruta)
  function radarBox(S, r, opts) {
    const m = S.maze;
    let left = 0; for (let i = 0; i < S.dots.length; i++) if (S.dots[i]) left++;
    const ph = Math.min(r.h * 0.2, r.w * 0.24), fs = Math.max(9, Math.min(26, ph * 0.55));
    ctx.save();
    ctx.fillStyle = '#000'; roundRect(ctx, r.x, r.y, r.w, ph, ph / 2); ctx.fill();
    ctx.lineWidth = Math.max(3, ph * 0.1); ctx.strokeStyle = '#ffd21f'; ctx.stroke();
    ctx.fillStyle = '#ffd21f'; ctx.beginPath(); ctx.arc(r.x + ph * 0.6, r.y + ph / 2, ph * 0.18, 0, Math.PI * 2); ctx.fill();
    arcadeText(String(left), r.x + r.w / 2 + ph * 0.3, r.y + ph / 2, fs, '#ffcf3a', '#ff6a12', '#000');
    const by = r.y + ph + r.h * 0.04, bh = r.y + r.h - by;
    ctx.fillStyle = '#ffd21f'; roundRect(ctx, r.x, by, r.w, bh, Math.min(r.w, bh) * 0.08); ctx.fill();
    const pad = Math.max(4, Math.min(r.w, bh) * 0.05);
    ctx.fillStyle = '#0c1b8f'; roundRect(ctx, r.x + pad, by + pad, r.w - pad * 2, bh - pad * 2, Math.min(r.w, bh) * 0.05); ctx.fill();
    const sc = Math.min((r.w - pad * 4) / m.w, (bh - pad * 4) / m.h);
    const ox = r.x + (r.w - m.w * sc) / 2, oy = by + (bh - m.h * sc) / 2;
    ctx.fillStyle = '#3a52d6';
    for (let i = 0; i < S.dots.length; i++) {
      const d = S.dots[i]; if (!d) continue;
      const s2 = d === 2 ? sc * 0.7 : Math.max(1, sc * 0.28);
      ctx.fillRect(ox + ((i % m.w) + 0.5) * sc - s2 / 2, oy + (((i / m.w) | 0) + 0.5) * sc - s2 / 2, s2, s2);
    }
    if (S.fruit) { ctx.save(); ctx.translate(ox + (S.fruit.x + 0.5) * sc, oy + (S.fruit.y + 0.5) * sc); const k = sc * 1.6 / TS; ctx.scale(k, k); drawFruit(ctx, 0, 0, S.fruit.type, S.time); ctx.restore(); }
    S.ents.forEach((e, i) => {
      if (e.role !== 'ghost') return;
      const q = sc * 1.2;
      ctx.fillStyle = e.gs === GS_EYES || e.gs === GS_ENTER ? '#fff' : e.fright && S.power > 0 ? '#4a4aff' : PLAYER_COLORS[i];
      ctx.fillRect(ox + (e.x + 0.5) * sc - q / 2, oy + (e.y + 0.5) * sc - q / 2, q, q);
    });
    if (opts.showPac) { const p = S.ents[S.pac]; ctx.fillStyle = PLAYER_COLORS[S.pac]; ctx.beginPath(); ctx.arc(ox + (p.x + 0.5) * sc, oy + (p.y + 0.5) * sc, sc * 0.8, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  function ghostGrid(S, rect, opts = {}) {
    if (S.fruit && fruitSeen == null) fruitSeen = S.time; else if (!S.fruit) fruitSeen = null;
    const { x, y, w, h } = rect;
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = bgPattern(); ctx.save(); ctx.translate(x, y); ctx.fillRect(0, 0, w, h); ctx.restore();
    const { ghosts, circles, panel, radar, badge } = ghostLayout(S, rect);
    goalBadge(S, badge.x, badge.y, badge.s);
    ghosts.forEach((i, k) => { if (circles[k]) circleView(S, circles[k], i, circles[k].tab); });
    scorePanel(S, panel, opts);
    radarBox(S, radar, opts);
    if (S.power > 0 && S.phase === 'play') {
      const fs = Math.max(9, badge.s * 0.4);
      textC(`${tr('powerOn')} ${Math.ceil(S.power)}s`, radar.x + radar.w / 2, radar.y - fs * 1.2, fs, '#8ea0ff');
    }
    ctx.restore();
  }
  // posições dos círculos, placar, radar e meta na tela dos fantasmas
  function ghostLayout(S, rect) {
    const { x, y, w, h } = rect;
    const ghosts = [0, 1, 2, 3].filter(i => S.players[i].kind !== 'none' && i !== S.pac);
    const n = ghosts.length;
    let circles, panel, radar, badge;
    if (w >= h * 1.05) {
      if (n >= 3) {
        const r = Math.min(h * 0.27, w * 0.2);
        circles = [{ x: x + w * 0.215, y: y + h * 0.3, r, tab: 'l' }, { x: x + w * 0.785, y: y + h * 0.3, r, tab: 'r' }, { x: x + w * 0.5, y: y + h * 0.7, r, tab: 'c' }];
      } else if (n === 2) {
        const r = Math.min(h * 0.32, w * 0.21);
        circles = [{ x: x + w * 0.26, y: y + h * 0.4, r, tab: 'l' }, { x: x + w * 0.74, y: y + h * 0.4, r, tab: 'r' }];
      } else {
        const r = Math.min(h * 0.4, w * 0.22);
        circles = [{ x: x + w * 0.5, y: y + h * 0.52, r, tab: 'l' }];
      }
      panel = { x: x + w * 0.015, y: y + h * 0.58, w: w * 0.265, h: h * 0.39 };
      radar = { x: x + w * 0.755, y: y + h * 0.6, w: w * 0.225, h: h * 0.37 };
      badge = { x: x + w * 0.5, y: y + h * 0.012, s: Math.min(h * 0.075, w * 0.045) };
    } else {
      const r = Math.min(w * 0.27, h * 0.13);
      const pos = n >= 3 ? [[0.3, 0.17, 'l'], [0.7, 0.36, 'r'], [0.3, 0.55, 'l']] : n === 2 ? [[0.32, 0.22, 'l'], [0.68, 0.48, 'r']] : [[0.5, 0.36, 'l']];
      const rr = n === 1 ? Math.min(w * 0.42, h * 0.2) : r;
      circles = pos.map(([a, b, t]) => ({ x: x + w * a, y: y + h * b, r: rr, tab: t }));
      panel = { x: x + w * 0.02, y: y + h * 0.72, w: w * 0.55, h: h * 0.26 };
      radar = { x: x + w * 0.6, y: y + h * 0.72, w: w * 0.38, h: h * 0.26 };
      badge = { x: x + w * 0.77, y: y + h * 0.01, s: Math.min(w * 0.06, h * 0.035) };
    }
    return { ghosts, circles, panel, radar, badge };
  }


  // ================= modo online: telas no estilo do portátil de duas telas =================
  let eater3D = true;
  try { if (localStorage.getItem('cv-eater3d') === '0') eater3D = false; } catch (e) {}
  function setEater3D(v) { eater3D = !!v; try { localStorage.setItem('cv-eater3d', eater3D ? '1' : '0'); } catch (e) {} }
  function orangeBg(r) {
    const gr = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    gr.addColorStop(0, '#ffc040'); gr.addColorStop(1, '#ff9a1a');
    ctx.fillStyle = gr; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    for (let yy = r.y; yy < r.y + r.h; yy += 8) ctx.fillRect(r.x, yy, r.w, 3);
  }
  function ellPath(o) { ctx.beginPath(); ctx.ellipse(o.x, o.y, o.rx, o.ry, 0, 0, Math.PI * 2); }
  // moldura de oval azul (vazia ou com conteúdo desenhado por fn)
  function dsOval(o, fn, rim) {
    ctx.save();
    ellPath({ x: o.x, y: o.y, rx: o.rx + o.b * 1.6, ry: o.ry + o.b * 1.6 }); ctx.fillStyle = '#ffd36b'; ctx.fill();
    ellPath({ x: o.x, y: o.y, rx: o.rx + o.b * 0.7, ry: o.ry + o.b * 0.7 }); ctx.fillStyle = rim || '#c86a00'; ctx.fill();
    ellPath(o); ctx.fillStyle = '#1d4f96'; ctx.fill();
    if (fn) { ctx.save(); ellPath(o); ctx.clip(); fn(); ctx.restore(); }
    ellPath(o); ctx.lineWidth = Math.max(2, o.b * 0.5); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.stroke();
    ctx.restore();
  }
  function canSee(S, e) {
    if (S.phase === 'caught' || S.phase === 'gameover') return true;
    if (!e || (e.gs !== GS_ACTIVE && e.gs !== GS_LEAVING)) return false;
    const pac = S.ents[S.pac]; if (!pac) return false;
    const dx = wrapDx(pac.x - e.x, S.maze.w), dy = pac.y - e.y, vr = e.eagle ? VISION_EAGLE : VISION;
    return dx * dx + dy * dy <= vr * vr;
  }
  // visão de cima (2D ou sprites 8-bit, conforme os gráficos) em volta de um fantasma
  const miniZoom = [];
  function miniView(S, o, p) {
    const e = S.ents[p], m = S.maze, see = canSee(S, e);
    // com a visão de águia a janelinha se afasta (zoom suave) para mostrar tudo o que o fantasma enxerga
    const want = e.eagle ? VISION_EAGLE * 1.9 : 7.5;
    const z = miniZoom[p] == null ? want : miniZoom[p];
    const tiles = miniZoom[p] = z + (want - z) * 0.08;
    if (gfxStyle !== 'normal') {
      const { ow, oh } = renderLow8(S, see);
      const k = (o.rx * 2) / (tiles * T8);
      const dx = o.x - (e.x + 0.5) * T8 * k, dy = o.y - (e.y + 0.5) * T8 * k;
      ctx.fillStyle = '#000'; ctx.fillRect(o.x - o.rx, o.y - o.ry, o.rx * 2, o.ry * 2);
      ctx.imageSmoothingEnabled = false;
      for (const off of [-ow * k, 0, ow * k]) ctx.drawImage(lowCv, dx + off, dy, ow * k, oh * k);
      ctx.imageSmoothingEnabled = true;
    } else {
      drawWorld(S, { x: o.x - o.rx, y: o.y - o.ry, w: o.rx * 2, h: o.ry * 2 }, { x: e.x, y: Math.max(0, Math.min(m.h - 1, e.y)) }, (o.rx * 2) / (tiles * TS), { showPac: see, wrap: true });
    }
    // escurece o que está fora da visão do fantasma
    const vr = (e.eagle ? VISION_EAGLE : VISION) * (o.rx * 2 / tiles);
    const g = ctx.createRadialGradient(o.x, o.y, vr * 0.55, o.x, o.y, vr);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = g; ctx.fillRect(o.x - o.rx, o.y - o.ry, o.rx * 2, o.ry * 2);
    if (e.eagle) {
      // selo da visão de águia com os segundos que faltam
      const efs = Math.max(6, Math.min(10, o.rx * 0.13));
      const t = tr('eagle') + (e.eagleT > 0 ? ' ' + Math.ceil(e.eagleT) + 's' : '');
      ctx.font = `${efs}px "Press Start 2P", monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const bw = Math.min(o.rx * 1.7, ctx.measureText(t).width + efs);
      ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(o.x - bw / 2, o.y - o.ry * 0.72, bw, efs * 1.8);
      ctx.fillStyle = Math.floor(S.time * 3) % 2 ? '#ffe066' : '#fff'; ctx.fillText(t, o.x, o.y - o.ry * 0.72 + efs * 0.95, bw - 4);
    }
    const pl = S.players[p], fs = Math.max(7, Math.min(12, o.rx * 0.17));
    const label = pl.label ? pl.label.slice(0, 6) : tr('P') + (p + 1) + (pl.kind === 'bot' ? ' BOT' : '');
    ctx.font = `${fs}px "Press Start 2P", monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const bw = ctx.measureText(label).width + fs;
    ctx.fillStyle = PLAYER_COLORS[p]; roundRect(ctx, o.x - bw / 2, o.y + o.ry * 0.62, bw, fs * 1.8, fs * 0.4); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(label, o.x, o.y + o.ry * 0.62 + fs * 0.95);
    ctx.fillStyle = '#fff'; ctx.fillText(label, o.x, o.y + o.ry * 0.62 + fs * 0.95);
  }
  // visão 3D atrás do Comilão, recortada no círculo grande
  function eaterCircle(S, c) {
    const pac = S.ents[S.pac];
    ctx.save();
    ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.clip();
    world3D(S, { x: c.x - c.r, y: c.y - c.r, w: c.r * 2, h: c.r * 2 }, Object.assign({}, pac, { eagle: true }), () => true);
    if (S.power > 0 && S.phase === 'play') textC(`${tr('powerOn')} ${Math.ceil(S.power)}s`, c.x, c.y + c.r * 0.72, Math.max(8, c.r * 0.09), '#8ea0ff');
    ctx.restore();
    ctx.save();
    ctx.lineWidth = Math.max(4, c.r * 0.055); ctx.strokeStyle = PLAYER_COLORS[S.pac];
    ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  function dotsLeft(S) { let n = 0; for (let i = 0; i < S.dots.length; i++) if (S.dots[i]) n++; return n; }
  // geometria da tela de cima
  function dsTopGeom(S, r, me) {
    const eater = me === S.pac;
    const s = Math.min(r.h * 0.085, r.w * 0.075);
    const badge = { x: r.x + r.w / 2, y: r.y + r.h * 0.01, s };
    const top = r.y + s * 2.05;
    const cr = eater ? Math.min((r.y + r.h - top) * 0.47, r.w * 0.31) : Math.min((r.y + r.h - top) * 0.46, r.w * 0.3);
    const circle = { x: r.x + r.w / 2, y: top + (r.y + r.h - top) / 2 + r.h * 0.005, r: cr };
    const side = (r.w / 2 - cr) ;
    const orx = Math.max(16, Math.min(side * 0.78, r.w * 0.16)), b = Math.max(3, orx * 0.07);
    const ox = (k) => k ? r.x + r.w - orx - b * 2.2 : r.x + orx + b * 2.2;
    const ory = Math.min(r.h * 0.22, orx * 2.1);
    const ovals = [0, 1].map(k => ({ x: ox(k), y: r.y + b * 2 + ory + r.h * 0.02, rx: orx, ry: ory, b }));
    const lry = Math.min(r.h * 0.17, orx * 1.6);
    const lows = [0, 1].map(k => ({ x: ox(k), y: r.y + r.h - lry - b * 2.5, rx: orx * 0.9, ry: lry, b }));
    const others = [0, 1, 2, 3].filter(i => S.players[i].kind !== 'none' && i !== S.pac && i !== me);
    return { badge, circle, ovals, lows, others, eater };
  }
  function dsTop(S, r, me) {
    const G = dsTopGeom(S, r, me);
    ctx.save();
    ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
    orangeBg(r);
    // faixas decorativas atrás do círculo
    ctx.fillStyle = 'rgba(200,100,0,0.35)';
    ctx.fillRect(r.x, G.circle.y - G.circle.r * 0.18, r.w, G.circle.r * 0.36);
    if (!G.eater) G.ovals.forEach((o, k) => { const p = G.others[k]; dsOval(o, p != null ? () => miniView(S, o, p) : null, p == null ? null : S.ents[p].eagle && Math.floor(S.time * 4) % 2 ? '#fff27a' : PLAYER_COLORS[p]); });
    // ovais de baixo: personagem do jogador (esq.) e bolinhas restantes (dir.)
    const [lo, ro] = G.lows;
    dsOval(lo, () => {
      const e = S.ents[me], col = PLAYER_COLORS[me];
      ctx.save(); ctx.translate(lo.x, lo.y - lo.ry * 0.12); const k = lo.rx * 1.05 / TS; ctx.scale(k, k);
      if (me === S.pac) drawEater(ctx, 0, 0, 4, col, S.time, null);
      else drawGhost(ctx, 0, 0, 4, col, S.time, { fright: e && e.fright && S.power > 0, eyes: e && (e.gs === GS_EYES || e.gs === GS_ENTER) });
      ctx.restore();
      const fs = Math.max(7, Math.min(13, lo.rx * 0.22));
      ctx.font = `${fs}px "Press Start 2P", monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      let t = tr('youShort'), c = '#ffe066';
      if (e && e.eagle) { t = Math.ceil(e.eagleT || 0) + 's'; c = Math.floor(S.time * 3) % 2 ? '#ffe066' : '#fff'; }
      else if (me !== S.pac && e && e.fright && S.power > 0) { t = Math.ceil(S.power) + 's'; c = '#9db4ff'; }
      ctx.fillStyle = c; ctx.fillText(t, lo.x, lo.y + lo.ry * 0.62);
    });
    dsOval(ro, () => {
      ctx.fillStyle = '#ffd21f'; ctx.beginPath(); ctx.arc(ro.x, ro.y - ro.ry * 0.38, ro.rx * 0.18, 0, Math.PI * 2); ctx.fill();
      arcadeText(String(dotsLeft(S)), ro.x, ro.y + ro.ry * 0.15, Math.max(8, Math.min(ro.rx * 0.42, ro.ry * 0.36)), '#ffe66b', '#ffb21a', '#3a1600');
    });
    // círculo grande: a minha visão
    const c = G.circle;
    ctx.save(); ctx.beginPath(); ctx.arc(c.x, c.y, c.r * 1.07, 0, Math.PI * 2); ctx.fillStyle = '#ffd36b'; ctx.fill();
    ctx.beginPath(); ctx.arc(c.x, c.y, c.r * 1.035, 0, Math.PI * 2); ctx.fillStyle = '#c86a00'; ctx.fill(); ctx.restore();
    if (G.eater) eaterCircle(S, c); else circleView(S, c, me, 'n');
    goalBadge(S, G.badge.x, G.badge.y, G.badge.s);
    ctx.restore();
    return G;
  }
  function dsBottom(S, r, me) {
    ctx.save();
    ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
    orangeBg(r);
    ctx.fillStyle = '#c45a00'; ctx.fillRect(r.x, r.y, r.w, Math.max(3, r.h * 0.008));
    const pad = Math.max(4, Math.min(r.w, r.h) * 0.02);
    const cw = Math.min(r.w * 0.34, Math.max(r.w * 0.26, r.w - r.h * 0.95));
    const mapR = { x: r.x + pad, y: r.y + pad * 1.5, w: r.w - cw - pad * 2.5, h: r.h - pad * 2.5 };
    ctx.fillStyle = '#000'; roundRect(ctx, mapR.x - 3, mapR.y - 3, mapR.w + 6, mapR.h + 6, 6); ctx.fill();
    fullView(S, mapR, false, me !== S.pac); // fantasmas: o mesmo mapa, mas sem o Comilão
    const ids = [0, 1, 2, 3], gap = pad * 0.8;
    const ch = Math.min((r.h - pad * 2.5 - gap * 3) / 4, cw * 0.62);
    const fs = Math.max(6, Math.min(14, ch * 0.17, cw / 14));
    const x0 = r.x + r.w - cw - pad * 0.5, y0 = r.y + pad * 1.5 + (r.h - pad * 2.5 - (ch * 4 + gap * 3)) / 2;
    ids.forEach((i, k) => playerCard(S, i, { x: x0, y: y0 + k * (ch + gap), w: cw, h: ch }, { me }, fs));
    ctx.restore();
    return mapR;
  }
  // monta as duas "telas": deitado lado a lado, em pé uma em cima da outra
  function dsPane(S, A, me, side) {
    let topR, botR;
    if (A.w >= A.h * (side || 1.1)) { const tw = Math.round(A.w * 0.53); topR = { x: A.x, y: A.y, w: tw, h: A.h }; botR = { x: A.x + tw, y: A.y, w: A.w - tw, h: A.h }; }
    else { const th = Math.round(A.h * 0.5); topR = { x: A.x, y: A.y, w: A.w, h: th }; botR = { x: A.x, y: A.y + th, w: A.w, h: A.h - th }; }
    const G = dsTop(S, topR, me);
    const mapR = dsBottom(S, botR, me);
    ctx.fillStyle = '#7a3a00';
    if (botR.x > A.x) ctx.fillRect(botR.x - 2, A.y, 4, A.h); else ctx.fillRect(A.x, botR.y - 2, A.w, 4);
    // destinos dos fantasmas na animação de troca
    const targets = {};
    if (!G.eater) { targets[me] = G.circle; G.others.forEach((p, k) => { const o = G.ovals[k]; if (o) targets[p] = { x: o.x, y: o.y, r: o.rx }; }); }
    return { mapR, targets, G };
  }
  function dsScreen(S, layout) {
    return dsPane(S, { x: 0, y: 0, w: W, h: H - (layout.bottom || 0) }, layout.me);
  }
  // modo local com tela dividida: à esquerda a tela do Comilão, à direita a dos fantasmas (que se veem e se ajudam)
  function dsLocal(S, layout) {
    let a, b;
    if (W >= H) { const hw = Math.floor(W / 2); a = { x: 0, y: 0, w: hw - 3, h: H }; b = { x: hw + 3, y: 0, w: W - hw - 3, h: H }; }
    else { const hh = Math.floor(H / 2); a = { x: 0, y: 0, w: W, h: hh - 3 }; b = { x: 0, y: hh + 3, w: W, h: H - hh - 3 }; }
    let gm = layout.ghostMe;
    if (gm == null || gm === S.pac || S.players[gm].kind === 'none') gm = [0, 1, 2, 3].find(i => i !== S.pac && S.players[i].kind !== 'none');
    const E = dsPane(S, a, S.pac, 1.6);
    const Gh = gm != null ? dsPane(S, b, gm, 1.6) : null;
    ctx.fillStyle = '#000';
    if (b.x > 0) ctx.fillRect(a.x + a.w, 0, b.x - a.x - a.w, H); else ctx.fillRect(0, a.y + a.h, W, b.y - a.y - a.h);
    return { mapR: E.mapR, targets: Gh ? Gh.targets : {} };
  }


  // ---------- roleta do primeiro Comilão: uma plaquinha pula entre os jogadores, vai desacelerando e para no sorteado
  let roul = null;
  const ROUL_SPIN = 3.6, ROUL_BANNER = 5.15;
  function makeRoulette(S, now) {
    const ids = [0, 1, 2, 3].filter(i => S.players[i].kind !== 'none');
    const pick = ids.indexOf(S.pac);
    const N = 15 + Math.floor(Math.random() * 4);
    const seq = []; let last = -1;
    for (let k = 0; k < N - 1; k++) {
      // pula sempre para outro jogador; o penúltimo pulo evita o sorteado (com 3+ jogadores), para a parada ter suspense
      const bad = (v) => v === last || (k === N - 2 && ids.length > 2 && v === pick);
      const opts = ids.map((_, j) => j).filter(j => !bad(j));
      const v = opts.length ? opts[Math.floor(Math.random() * opts.length)] : (last + 1) % ids.length;
      seq.push(v); last = v;
    }
    seq.push(pick);
    // intervalos que vão crescendo (desacelera), somando ROUL_SPIN
    const iv = seq.map((_, k) => 0.06 + Math.pow(k / (N - 1), 2.4));
    const tot = iv.reduce((a, b) => a + b, 0);
    const times = []; let acc = 0;
    iv.forEach(v => { times.push(acc); acc += v / tot * ROUL_SPIN; });
    return { start: now - Math.max(0, ROULETTE_TIME - (S.phaseTimer || ROULETTE_TIME)), ids, seq, times, lastHop: -1, stopped: false };
  }
  function sfx(name) { try { if (typeof Sfx !== 'undefined' && Sfx[name]) Sfx[name](); } catch (e) {} }
  function marker(x, y, s, alpha, t) {
    ctx.save(); ctx.globalAlpha = alpha;
    const bw = s, bh = s;
    ctx.fillStyle = '#7a3a00'; roundRect(ctx, x - bw / 2 - s * 0.06, y - bh - s * 0.06, bw + s * 0.12, bh + s * 0.12, s * 0.2); ctx.fill();
    const gr = ctx.createLinearGradient(0, y - bh, 0, y); gr.addColorStop(0, '#ffb43a'); gr.addColorStop(1, '#ff7a12');
    ctx.fillStyle = gr; roundRect(ctx, x - bw / 2, y - bh, bw, bh, s * 0.16); ctx.fill();
    ctx.save(); ctx.translate(x, y - bh / 2); const k = s * 0.6 / TS; ctx.scale(k, k); drawEater(ctx, 0, 0, 4, '#ffd21f', t, null); ctx.restore();
    // setinha para baixo
    ctx.fillStyle = '#ff9a1a'; ctx.strokeStyle = '#7a3a00'; ctx.lineWidth = Math.max(2, s * 0.06);
    const ay = y + s * 0.12;
    ctx.beginPath(); ctx.moveTo(x - s * 0.13, ay); ctx.lineTo(x + s * 0.13, ay); ctx.lineTo(x + s * 0.13, ay + s * 0.22); ctx.lineTo(x + s * 0.3, ay + s * 0.22);
    ctx.lineTo(x, ay + s * 0.5); ctx.lineTo(x - s * 0.3, ay + s * 0.22); ctx.lineTo(x - s * 0.13, ay + s * 0.22); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function rouletteScene(S, layout, now) {
    if (!roul) roul = makeRoulette(S, now);
    const t = now - roul.start;
    const { ids, seq, times } = roul;
    let hop = 0; while (hop + 1 < times.length && t >= times[hop + 1]) hop++;
    if (hop !== roul.lastHop && t < ROUL_SPIN + 0.05) { roul.lastHop = hop; sfx('click'); }
    const stopped = t >= ROUL_SPIN;
    if (stopped && !roul.stopped) { roul.stopped = true; sfx('life'); }
    const G = rowGeom(ids), r = G.r;
    const fade = t < 0.3 ? t / 0.3 : t > ROUL_BANNER ? Math.max(0, 1 - (t - ROUL_BANNER) / (ROULETTE_TIME - ROUL_BANNER - 0.05)) : 1;
    ctx.save();
    ctx.fillStyle = '#0a0a0c'; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = fade;
    const fs = Math.max(9, r * 0.2);
    ids.forEach((i, k) => {
      const p = G.at[k], chosen = stopped && k === seq[seq.length - 1];
      const sc = chosen ? 1 + 0.04 * Math.sin(t * 10) : 1;
      rowCircle(S, i, p.x, p.y, r, 'ghost', t, sc, true);
      // etiqueta J1..J4 embaixo
      const lab = whoOf(S, i).slice(0, 8) + (S.players[i].kind === 'bot' ? ' BOT' : '');
      ctx.font = `${fs}px "Press Start 2P", monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const tw = ctx.measureText(lab).width + fs * 1.4, ty = p.y + r * 1.22;
      ctx.fillStyle = '#000'; roundRect(ctx, p.x - tw / 2, ty - fs * 0.85, tw, fs * 1.7, fs * 0.8); ctx.fill();
      ctx.lineWidth = Math.max(2, fs * 0.2); ctx.strokeStyle = PLAYER_COLORS[i]; ctx.stroke();
      ctx.fillStyle = PLAYER_COLORS[i]; ctx.fillText(lab, p.x, ty + 1);
    });
    // plaquinha do sorteio
    const ms = Math.min(r * 0.62, H * 0.1), my = (k) => G.at[k].y - r - ms * 0.62;
    const cur = seq[stopped ? seq.length - 1 : hop];
    const bob = stopped ? Math.abs(Math.sin(t * 6)) * ms * 0.12 : 0;
    marker(G.at[cur].x, my(cur) - bob, ms, 1, t);
    // faixa "VOCÊ É O COMILÃO!"
    if (stopped) {
      const bt = t - ROUL_SPIN, z = Math.min(1, bt / 0.28);
      const who = S.pac;
      const msg = layout.me === who ? tr('youArePac') : tr('isThePac', whoOf(S, who));
      const bfs = Math.max(10, Math.min(W / 28, r * 0.24));
      ctx.font = `${bfs}px "Press Start 2P", monospace`;
      const bw = ctx.measureText(msg).width + bfs * 2.4, bh = bfs * 2.3;
      const by = Math.min(H - bh - 8, G.at[0].y + r * 1.22 + fs * 2.2);
      ctx.save();
      ctx.translate(W / 2, by + bh / 2); const k = 1 + (1 - z) * 1.6; ctx.scale(k, k); ctx.globalAlpha = fade * z;
      ctx.fillStyle = '#7a3a00'; roundRect(ctx, -bw / 2 - 4, -bh / 2 - 4, bw + 8, bh + 8, bh * 0.25); ctx.fill();
      const gr = ctx.createLinearGradient(0, -bh / 2, 0, bh / 2); gr.addColorStop(0, '#ffb43a'); gr.addColorStop(1, '#ff7a12');
      ctx.fillStyle = gr; roundRect(ctx, -bw / 2, -bh / 2, bw, bh, bh * 0.2); ctx.fill();
      ctx.restore();
      ctx.save(); ctx.globalAlpha = fade * z;
      const tx = W / 2, tyy = by + bh / 2;
      ctx.translate(tx, tyy); const k2 = 1 + (1 - z) * 1.6; ctx.scale(k2, k2);
      arcadeText(msg, 0, 0, bfs, '#fff27a', '#ffd21f', '#5a2a00');
      ctx.restore();
    }
    ctx.restore();
  }

  function addFx(f) { fx.push(Object.assign({ t: 1.3, color: '#fff' }, f)); }

  function frame(S, layout, dt) { ITEMS_ON = true; try { return frame0(S, layout, dt); } finally { ITEMS_ON = false; } }
  function frame0(S, layout, dt) {
    for (let i = fx.length - 1; i >= 0; i--) { fx[i].t -= dt; if (fx[i].t <= 0) fx.splice(i, 1); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    if (!S) return;
    const full = { x: 0, y: 0, w: W, h: H };
    const hudH = Math.max(26, Math.min(40, H * 0.06));
    const L = layout.type;
    ghostRect = L === 'ghosts' ? full : null;
    eaterRect = null; dsTargets = null;
    updTrail(S);
    if (L === 'full') {
      const bottom = layout.bottom || 0;
      if (W >= H * 1.15) {
        // deitado: mapa à esquerda e painel com a meta e os jogadores à direita
        const pw = Math.min(W * 0.3, Math.max(H * 0.42, W - H * 1.1));
        eaterPanel(S, { x: W - pw, y: 0, w: pw, h: H }, layout, true);
        eaterRect = { x: 0, y: 0, w: W - pw, h: H - bottom };
        fullView(S, eaterRect, layout.retro);
      } else {
        // em pé (celular): faixa com a meta e os cartões em cima, mapa embaixo
        const ph = Math.min(H * 0.2, W * 0.4);
        eaterPanel(S, { x: 0, y: 0, w: W, h: ph }, layout, false);
        eaterRect = { x: 0, y: ph, w: W, h: H - ph - bottom };
        fullView(S, eaterRect, layout.retro);
      }
    } else if (L === 'ds') {
      const D = dsScreen(S, layout);
      eaterRect = D.mapR; dsTargets = D.targets; ghostRect = null;
    } else if (L === 'dslocal') {
      const D = dsLocal(S, layout);
      eaterRect = D.mapR; dsTargets = D.targets; ghostRect = null;
    } else if (L === 'ghosts') {
      ghostGrid(S, full, layout);
    } else if (L === 'split') {
      const vertical = W >= H;
      if (vertical) {
        const lw = Math.min(W * 0.45, (H - hudH) * (S.maze.w / S.maze.h));
        hud(S, { x: 0, y: 0, w: lw, h: hudH }, layout);
        eaterRect = { x: 0, y: hudH, w: lw, h: H - hudH };
        fullView(S, eaterRect);
        ctx.fillStyle = '#222'; ctx.fillRect(lw, 0, 3, H);
        ghostRect = { x: lw + 3, y: 0, w: W - lw - 3, h: H };
        ghostGrid(S, ghostRect, layout);
      } else {
        const th = H * 0.45;
        hud(S, { x: 0, y: 0, w: W, h: hudH }, layout);
        eaterRect = { x: 0, y: hudH, w: W, h: th - hudH };
        fullView(S, eaterRect);
        ghostRect = { x: 0, y: th + 3, w: W, h: H - th - 3 };
        ghostGrid(S, ghostRect, layout);
      }
    }
    // cena de troca do modo TV (não aparece no celular, que tem sua própria tela)
    const now = performance.now() / 1000;
    if (S.phase === 'swap' && S.info.swapTo != null && layout.type !== 'full') {
      if (!swapAnim || swapAnim.end) swapAnim = { start: now, to: S.info.swapTo, from: S.info.swapFrom, prev: S.info.swapPrev, first: S.info.swapFrom == null };
      swapAnim.to = S.info.swapTo;
    } else if (S.phase === 'handoff' && S.info.swapTo != null) {
      if (!swapAnim || swapAnim.end) swapAnim = { start: now - Math.max(0, HANDOFF_TIME - S.phaseTimer), to: S.info.swapTo, prev: S.info.swapPrev, dev: S.info.hdev || 'rotate' };
      swapAnim.eater = eaterRect;
    } else if (swapAnim && !swapAnim.end) {
      swapAnim.end = now;
      if (S.phase === 'ready') outroAnim = { start: now, to: swapAnim.to, prev: swapAnim.prev, morphed: !!swapAnim.dev, dev: swapAnim.dev, rect: ghostRect, eater: eaterRect, targets: dsTargets };
    }
    if (outroAnim && (now - outroAnim.start > OUTRO || S.phase === 'swap')) outroAnim = null;
    if (outroAnim) phoneOutro(S, outroAnim, now - outroAnim.start);
    if (S.phase === 'roulette') {
      if (layout.retro) lookAtTv(S, true); else rouletteScene(S, layout, now);
      return;
    }
    roul = null;
    if (layout.retro && S.phase === 'tally') lookAtTv(S);
    else if (!outroAnim || now - outroAnim.start > 1.55) overlay(S, layout);
    if (swapAnim && (!swapAnim.end || now - swapAnim.end < 0.25)) phoneSwap(S, layout, swapAnim, now - swapAnim.start);
    if (S.phase === 'gameover' && S.mode === 'versus' && S.info.winner != null) {
      if (vicStart == null) vicStart = now;
      const tv = now - vicStart;
      if (tv < CLEAR_T) gameCleared(S, tv);
      else victory(S, tv - CLEAR_T);
    } else vicStart = null;
  }

  return { stageIcon, mazeImage, drawFruit, TS, setGfx, get gfx() { return gfxStyle; }, setEater3D, get eater3D() { return eater3D; }, init, frame, addFx, drawEater, drawEaterFB, drawGhost, drawEater3D, drawGhost3D, drawEaterSkin, drawGhostSkin, get W() { return W; }, get H() { return H; } };
})();
