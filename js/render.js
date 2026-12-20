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

  // Comilão: bolota com boca, olho e topete — na cor do jogador
  function drawEater(g, px, py, dir, color, t, death) {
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
    for (let i = -1; i <= 1; i++) {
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
    if (st.fright && !eyesOnly) {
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
  function drawEater3D(g, px, py, dir, color, t, death) {
    const r = TS * 0.5;
    g.save(); g.translate(px, py);
    let mouth = 0.1 + 0.55 * Math.abs(Math.sin(t * 16)), scale = 1;
    if (death != null) { mouth = Math.min(Math.PI * 0.98, 0.3 + death * 3.2); scale = Math.max(0, 1 - Math.max(0, death - 0.7) * 2); }
    g.scale(scale, scale);
    if (death != null) dir = dir === 1 || dir === 2 ? 4 : dir;
    const tuft = (cx) => {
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
      tuft(0);
      g.fillStyle = sphereFill(g, r, color); g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
      const mh = r * (0.08 + mouth * 0.75);
      g.fillStyle = '#2a0008'; g.beginPath(); g.ellipse(0, r * 0.28, r * 0.68, mh, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ff6f91'; g.beginPath(); g.ellipse(0, r * 0.28 + mh * 0.5, r * 0.4, mh * 0.4, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = shade(color, -0.45); g.lineWidth = r * 0.08; g.beginPath(); g.ellipse(0, r * 0.28, r * 0.68, mh, 0, 0, Math.PI * 2); g.stroke();
      eyeBall(g, -r * 0.32, -r * 0.4, r * 0.2, r * 0.25, 0, r * 0.06, '#111');
      eyeBall(g, r * 0.32, -r * 0.4, r * 0.2, r * 0.25, 0, r * 0.06, '#111');
    } else {
      // de costas: só o corpo e o topete
      g.fillStyle = sphereFill(g, r, color); g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
      tuft(0);
      g.strokeStyle = shade(color, -0.5); g.lineWidth = r * 0.06;
      g.beginPath(); g.arc(0, r * 0.15, r * 0.85, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
    }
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
    if (st.fright && !eyesOnly) {
      if (dir !== 1) {
        g.fillStyle = st.flash ? '#e02020' : '#ffd2a1';
        g.beginPath(); g.arc(-r * 0.3, -r * 0.25, r * 0.12, 0, Math.PI * 2); g.arc(r * 0.3, -r * 0.25, r * 0.12, 0, Math.PI * 2); g.fill();
        g.strokeStyle = g.fillStyle; g.lineWidth = 2; g.beginPath();
        for (let i = 0; i <= 6; i++) g.lineTo(-r * 0.6 + i * r * 0.2, r * 0.3 + (i % 2 ? -r * 0.12 : 0));
        g.stroke();
      }
    } else {
      const pupil = eyesOnly ? color : '#1b1b4a';
      if (dir === 2 || dir === 0) {
        eyeBall(g, -r * 0.36, -r * 0.18, r * 0.27, r * 0.33, 0, r * 0.1, pupil);
        eyeBall(g, r * 0.36, -r * 0.18, r * 0.27, r * 0.33, 0, r * 0.1, pupil);
      } else if (dir === 3 || dir === 4) {
        const sd = dir === 4 ? 1 : -1;
        // olho de trás menor (perspectiva), olho da frente maior
        eyeBall(g, sd * r * 0.05, -r * 0.2, r * 0.2, r * 0.3, sd * r * 0.1, 0, pupil);
        eyeBall(g, sd * r * 0.55, -r * 0.2, r * 0.24, r * 0.33, sd * r * 0.12, 0, pupil);
      } else if (eyesOnly) {
        // de costas, só olhos: aparecem pelas costas
        eyeBall(g, -r * 0.36, -r * 0.3, r * 0.25, r * 0.3, 0, -r * 0.12, pupil);
        eyeBall(g, r * 0.36, -r * 0.3, r * 0.25, r * 0.3, 0, -r * 0.12, pupil);
      }
    }
    g.restore();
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
  ];
  // ícone pequeno de cada fase (mostra o estilo da ambientação), em pixels 16x16
  function stageIcon(g, stage, x, y, size) {
    const def = MAZE_DEFS[stage] || MAZE_DEFS[0];
    const th = THEMES[def.theme] || THEMES[4];
    const u = size / 16;
    const r = (cx, cy, w, h, c) => { g.fillStyle = c; g.fillRect(x + cx * u, y + cy * u, w * u + 0.5, h * u + 0.5); };
    g.save();
    g.imageSmoothingEnabled = false;
    // céu em faixas e chão
    const sky = { grass: ['#4aa8e8', '#8fd3ff'], desert: ['#f08a3a', '#ffd27a'], lava: ['#1a0300', '#5a1400'], ice: ['#1d3f78', '#6fa8dc'], neon: ['#05030f', '#1a0f3d'] }[th.id];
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
      } else if (th.particle === 'leaf') {
        x = a * rect.w + t * 12 * u + Math.sin(t * 1.3 + i) * 18 * u; y = (b * rect.h + t * (12 + 16 * c) * u) % rect.h;
        ctx.globalAlpha = 0.8; ctx.fillStyle = c > 0.6 ? '#d9e05a' : c > 0.3 ? '#7fcf4a' : '#e8a23a';
        ctx.beginPath(); ctx.ellipse(rect.x + ((x % rect.w) + rect.w) % rect.w, rect.y + y, 3 * u, 1.4 * u, t * 2 + i, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  function world3D(S, rect, eye, visPac) {
    const m = S.maze;
    const A = 1.02, sinA = Math.sin(A), cosA = Math.cos(A);
    const DIST = 8.5, WALLH = 0.6;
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
    const isW = (x, y) => m.tile(x, y) === T_WALL;
    const flashMaze = S.phase === 'cleared' && Math.floor(S.time * 5) % 2 === 0;
    const th = themeOf(S);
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
      if (th.id === 'lava') return LAVA[Math.max(0, Math.min(7, Math.round(3.5 + 3.5 * Math.sin(S.time * 2.2 + tx * 0.9 + ty * 0.6))))];
      return cTop;
    }
    function topDetail(tx, ty, dx, dy) {
      if (th.id === 'grass') {
        for (let k = 0; k < 3; k++) {
          const q = proj(dx - 0.35 + hash2(tx, ty, 10 + k) * 0.7, dy - 0.35 + hash2(tx, ty, 20 + k) * 0.7, WALLH + 0.01);
          if (q) { ctx.fillStyle = k ? '#4fae3c' : '#1f6a20'; ctx.beginPath(); ctx.arc(q.x, q.y, q.k * 0.08, 0, Math.PI * 2); ctx.fill(); }
        }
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
      if (th.id !== 'grass' && th.id !== 'ice' && th.id !== 'desert') return;
      if (hash2(tx, ty, 77) > 0.16) return;
      const ox2 = (hash2(tx, ty, 78) - 0.5) * 0.3, oy2 = (hash2(tx, ty, 79) - 0.5) * 0.3;
      const P = (z, ddx = 0) => proj(dx + ox2 + ddx, dy + oy2, z);
      const b = P(WALLH);
      if (!b) return;
      const k = b.k;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(b.x, b.y, k * 0.22, k * 0.08, 0, 0, Math.PI * 2); ctx.fill();
      ctx.lineCap = 'round';
      if (th.id === 'desert') {
        const top = P(WALLH + 0.62), a1 = P(WALLH + 0.3, -0.16), a1t = P(WALLH + 0.48, -0.16), a2 = P(WALLH + 0.4, 0.15), a2t = P(WALLH + 0.55, 0.15);
        const body = (w, c) => { line(b, top, c, w); line(P(WALLH + 0.3), a1, c, w * 0.62); line(a1, a1t, c, w * 0.62); line(P(WALLH + 0.4), a2, c, w * 0.62); line(a2, a2t, c, w * 0.62); };
        body(k * 0.2, '#1f6b2c'); body(k * 0.13, '#2f9a3f');
        line(P(WALLH + 0.05, -0.02), P(WALLH + 0.58, -0.02), '#5cc46a', k * 0.03);
        if (hash2(tx, ty, 80) > 0.5) { const f = P(WALLH + 0.66); if (f) { ctx.fillStyle = '#ff6fa8'; ctx.beginPath(); ctx.arc(f.x, f.y, k * 0.05, 0, Math.PI * 2); ctx.fill(); } }
      } else if (th.id === 'grass') {
        line(b, P(WALLH + 0.42), '#5a3a1c', k * 0.13); line(b, P(WALLH + 0.42), '#7a5228', k * 0.07);
        const blob = (z, ddx, r, c) => { const q = P(z, ddx); if (q) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(q.x, q.y, q.k * r, 0, Math.PI * 2); ctx.fill(); } };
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
      } else if (th.id === 'grass') {
        for (let i = 0; i < 2; i++) {
          const q = proj(dx - 0.3 + hash2(tx, ty, 30 + i) * 0.6, yF, 0.12 + hash2(tx, ty, 40 + i) * 0.4);
          if (q) { ctx.fillStyle = '#2e7f2a'; ctx.beginPath(); ctx.arc(q.x, q.y, q.k * 0.06, 0, Math.PI * 2); ctx.fill(); }
        }
      }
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
      if (isW(tx, ty)) continue;
      const dx = tx - ox, dy = ty - oy;
      ctx.globalAlpha = light(tx, ty);
      quad([proj(dx - 0.5, dy - 0.5, 0), proj(dx + 0.5, dy - 0.5, 0), proj(dx + 0.5, dy + 0.5, 0), proj(dx - 0.5, dy + 0.5, 0)],
        ((tx + ty) & 1) ? th.floor[0] : th.floor[1]);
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
      const dx = wrapDx(o.x - ox, m.w), dy = o.y - oy;
      const base = proj(dx, dy, 0), mid = proj(dx, dy, 0.45);
      if (!base || !mid) return;
      ctx.globalAlpha = sp.e && sp.i === eye.i ? 1 : light(o.x, o.y);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath(); ctx.ellipse(base.x, base.y, base.k * 0.38, base.k * 0.14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.translate(mid.x, mid.y); const sc = mid.k / TS; ctx.scale(sc, sc);
      if (sp.fruit) drawFruit(ctx, 0, 0, sp.fruit.type, S.time);
      else if (sp.e.role === 'pac') {
        const death = S.phase === 'caught' ? Math.min(1, Math.max(0, ((S.info.caughtDur || 1.8) - S.phaseTimer) / 1.8)) : null;
        drawEater3D(ctx, 0, 0, sp.e.dir || sp.e.face || 4, PLAYER_COLORS[S.pac], S.phase === 'play' && sp.e.dir ? S.time : 0.05, death);
      } else drawGhost3D(ctx, 0, 0, sp.e.dir, PLAYER_COLORS[sp.i], S.time, { fright: sp.e.fright, flash, eyes: sp.e.gs === GS_EYES || sp.e.gs === GS_ENTER });
      ctx.restore();
    };
    let si = 0;
    for (let ty = y0; ty <= y1; ty++) {
      // bolinhas da linha
      for (let tx = x0; tx <= x1; tx++) {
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
        drawGhost3D(ctx, 0, 0, eye.dir, PLAYER_COLORS[eye.i], S.time, { fright: eye.fright, flash, eyes: eye.gs === GS_EYES || eye.gs === GS_ENTER });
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
  // normal: os desenhos lisos de sempre; retro (celular do modo TV): sprites 8-bit
  // estilo da tela do Comilão no jogo normal: 'normal' (desenhos lisos) ou 'pixel' (sprites 8-bit)
  let gfxStyle = 'normal';
  try { if (localStorage.getItem('cv-gfx') === 'pixel') gfxStyle = 'pixel'; } catch (e) {}
  function setGfx(v) { gfxStyle = v === 'pixel' ? 'pixel' : 'normal'; try { localStorage.setItem('cv-gfx', gfxStyle); } catch (e) {} }
  function fullView(S, rect, retro) {
    if (retro || gfxStyle === 'pixel') return fullView8(S, rect);
    const m = S.maze;
    const scale = Math.min(rect.w / (m.w * TS), rect.h / (m.h * TS));
    drawWorld(S, rect, { x: (m.w - 1) / 2, y: (m.h - 1) / 2 }, scale, { showPac: true, wrap: false });
  }

  const T8 = 8;
  let lowCv = null, lowCtx = null;
  function fullView8(S, rect) {
    const m = S.maze;
    const ow = m.w * T8, oh = m.h * T8;
    if (!lowCv) { lowCv = document.createElement('canvas'); lowCtx = lowCv.getContext('2d'); }
    if (lowCv.width !== ow || lowCv.height !== oh) { lowCv.width = ow; lowCv.height = oh; }
    const g = lowCtx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#000'; g.fillRect(0, 0, ow, oh);
    const flashMaze = S.phase === 'cleared' && Math.floor(S.time * 5) % 2 === 0;
    g.drawImage(Pix.mazeImg(m, flashMaze ? '#ffffff' : m.wall), 0, 0);
    // bolinhas
    const dotCol = '#ffcfb0';
    g.fillStyle = dotCol;
    const blink = Math.floor(S.time * 4) % 2 === 0;
    const pel = Pix.pellet(dotCol);
    for (let i = 0; i < S.dots.length; i++) {
      const d = S.dots[i];
      if (!d) continue;
      const x = (i % m.w) * T8, y = ((i / m.w) | 0) * T8;
      if (d === 1) g.fillRect(x + 3, y + 3, 2, 2);
      else if (blink || S.phase !== 'play') g.drawImage(pel, x, y);
    }
    const put = (spr, ex, ey, oy = 0) => {
      const cx = Math.round((ex + 0.5) * T8), cy = Math.round((ey + 0.5) * T8);
      const x = cx - (spr.width >> 1), y = cy - (spr.height >> 1) + oy;
      g.drawImage(spr, x, y);
      if (x < 0) g.drawImage(spr, x + ow, y);
      if (x + spr.width > ow) g.drawImage(spr, x - ow, y);
    };
    if (S.fruit) put(Pix.fruit(S.fruit.type), S.fruit.x, S.fruit.y);
    const anim = Math.floor(S.time * 8);
    const flash = S.power > 0 && S.power < 2 && Math.floor(S.time * 6) % 2 === 0;
    S.ents.forEach((e, i) => {
      if (e.role !== 'ghost') return;
      const eyes = e.gs === GS_EYES || e.gs === GS_ENTER;
      const mode = eyes ? 'e' : e.fright ? (flash ? 'w' : 'f') : 'n';
      put(Pix.ghost(PLAYER_COLORS[i], e.dir, anim, mode), e.x, e.y, -1);
    });
    const pac = S.ents[S.pac];
    if (pac) {
      const color = PLAYER_COLORS[S.pac];
      if (S.phase === 'caught') {
        const death = Math.min(1, Math.max(0, ((S.info.caughtDur || 1.8) - S.phaseTimer) / 1.8));
        if (death < 0.85) put(Pix.eater(color, 1, 0, death / 0.85), pac.x, pac.y, -1);
        else if (death < 1) put(Pix.burst(color, Math.min(2, Math.floor((death - 0.85) / 0.05))), pac.x, pac.y);
      } else {
        const moving = S.phase === 'play' && pac.dir !== 0;
        const fr = moving ? Math.floor(S.time * 14) % 4 : 1;
        put(Pix.eater(color, pac.dir || pac.face || 4, fr, null), pac.x, pac.y, -1);
      }
    }
    for (const f of fx) {
      if (f.t < 0.15 && Math.floor(f.t * 30) % 2) continue;
      const y = (f.y + 0.5) * T8 - 4 - Math.floor((1.3 - f.t) * 6);
      Pix.text(g, f.text, (f.x + 0.5) * T8, y, f.color);
    }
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
    else if (e.gs === GS_HOUSE && S.phase === 'play') status = tr('leaving');
    else if (scared) status = tr('run') + Math.ceil(S.power) + 's';
    if (e.eagle) {
      // selo da visão de águia
      const t = tr('eagle'), bw = ctx.measureText(t).width + 16;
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
        if (gfxStyle === 'pixel') {
          const spr = Pix.eater(PLAYER_COLORS[0], 4, 1, null), k = Math.max(1, Math.round(fs / 9));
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
        msgs.push({ t: tr('caught', whoOf(S, c)), c: PLAYER_COLORS[c], s: 1.1 });
        msgs.push({ t: `+${PAC_BONUS}`, c: '#fff', s: 0.9 });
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

  // ---------- tela de total (depois de pegar o Comilão ou passar de fase)
  function tally(S) {
    const dur = TALLY_TIME, el = Math.max(0, dur - S.phaseTimer);
    const ids = [0, 1, 2, 3].filter(i => S.players[i].kind !== 'none');
    const gain = S.info.gain || [0, 0, 0, 0];
    const k = Math.min(1, Math.max(0, (el - 0.5) / 1.3)); // contagem animada
    const shown = (i) => Math.round(S.players[i].score - gain[i] * (1 - k));
    const order = ids.slice().sort((a, b) => S.players[b].score - S.players[a].score);
    const pw = Math.min(W * 0.92, 620), rowH = Math.max(30, Math.min(56, H * 0.075));
    const fs = Math.max(9, Math.min(18, pw / 30));
    const ph = rowH * (order.length + 2.6);
    const px = (W - pw) / 2, py = (H - ph) / 2;
    const a = Math.min(1, el / 0.3);
    ctx.save();
    ctx.fillStyle = `rgba(0,0,0,${0.6 * a})`; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = a;
    ctx.translate(0, (1 - a) * 30);
    ctx.fillStyle = '#0b0820'; roundRect(ctx, px, py, pw, ph, 14); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = S.info.tk === 'clear' ? '#7dffb0' : PLAYER_COLORS[S.info.catcher != null ? S.info.catcher : S.pac]; ctx.stroke();
    const title = S.info.tk === 'clear' ? tr('tallyClear') : tr('tallyCaught');
    textC(title, W / 2, py + rowH * 0.75, fs * 1.25, '#ffe066');
    ctx.font = `${fs * 0.7}px "Press Start 2P", monospace`; ctx.fillStyle = '#888'; ctx.textAlign = 'center';
    ctx.fillText(tr('goalN', S.target), W / 2, py + rowH * 1.4);
    order.forEach((i, n) => {
      const y = py + rowH * (n + 1.9);
      const col = PLAYER_COLORS[i];
      const slide = Math.min(1, Math.max(0, (el - 0.15 - n * 0.12) / 0.3));
      ctx.save(); ctx.globalAlpha = a * slide; ctx.translate((1 - slide) * -40, 0);
      ctx.fillStyle = '#ffffff0d'; roundRect(ctx, px + 12, y, pw - 24, rowH - 6, 8); ctx.fill();
      ctx.save(); ctx.translate(px + 12 + rowH * 0.5, y + (rowH - 6) / 2); const sc = (rowH - 10) / 34; ctx.scale(sc, sc);
      if (i === S.pac) drawEater(ctx, 0, 0, 4, col, 0.05, null); else drawGhost(ctx, 0, 0, 4, col, S.time, {});
      ctx.restore();
      ctx.font = `${fs}px "Press Start 2P", monospace`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      const cy = y + (rowH - 6) / 2 - fs * 0.25;
      ctx.fillStyle = col; ctx.fillText(whoOf(S, i).slice(0, 10) + (S.players[i].kind === 'bot' ? ' BOT' : ''), px + 12 + rowH, cy);
      ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.fillText(String(shown(i)), px + pw - 24, cy);
      const gv = gain[i];
      if (gv) {
        ctx.font = `${fs * 0.75}px "Press Start 2P", monospace`;
        ctx.fillStyle = gv > 0 ? '#7dffb0' : '#ff6b6b';
        ctx.fillText((gv > 0 ? '+' : '') + gv, px + pw - 24 - pw * 0.24, cy);
      }
      // barra até a meta
      const bx = px + 12 + rowH, bw = pw - 36 - rowH, by = y + rowH - 16;
      ctx.fillStyle = '#222'; ctx.fillRect(bx, by, bw, 4);
      ctx.fillStyle = col; ctx.fillRect(bx, by, bw * Math.min(1, shown(i) / S.target), 4);
      ctx.restore();
    });
    ctx.restore();
  }

  // ---------- cena animada de troca entre TV e celular (modo TV)
  let swapAnim = null;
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
  function ghostGrid(S, rect, opts = {}) {
    // só 2 jogadores (online sem bots): tela dividida em duas metades
    const present = [0, 1, 2, 3].filter(i => S.players[i].kind !== 'none');
    if (present.length === 2) {
      const vert = rect.w >= rect.h;
      present.forEach((i, k) => {
        const r = vert ? { x: rect.x + k * rect.w / 2, y: rect.y, w: rect.w / 2, h: rect.h } : { x: rect.x, y: rect.y + k * rect.h / 2, w: rect.w, h: rect.h / 2 };
        if (i === S.pac) radarView(S, r, opts); else ghostView(S, r, i);
      });
      return;
    }
    const hw = rect.w / 2, hh = rect.h / 2;
    for (let i = 0; i < 4; i++) {
      const r = { x: rect.x + (i % 2) * hw, y: rect.y + Math.floor(i / 2) * hh, w: hw, h: hh };
      if (i === S.pac) radarView(S, r, opts);
      else if (S.players[i].kind === 'none') emptyView(r);
      else ghostView(S, r, i);
    }
  }

  function addFx(f) { fx.push(Object.assign({ t: 1.3, color: '#fff' }, f)); }

  function frame(S, layout, dt) {
    for (let i = fx.length - 1; i >= 0; i--) { fx[i].t -= dt; if (fx[i].t <= 0) fx.splice(i, 1); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    if (!S) return;
    const full = { x: 0, y: 0, w: W, h: H };
    const hudH = Math.max(26, Math.min(40, H * 0.06));
    const L = layout.type;
    if (L === 'full') {
      const bottom = layout.bottom || 0;
      hud(S, { x: 0, y: 0, w: W, h: hudH }, layout);
      fullView(S, { x: 0, y: hudH, w: W, h: H - hudH - bottom }, layout.retro);
    } else if (L === 'ghosts') {
      ghostGrid(S, full, layout);
    } else if (L === 'split') {
      const vertical = W >= H;
      if (vertical) {
        const lw = Math.min(W * 0.45, (H - hudH) * (S.maze.w / S.maze.h));
        hud(S, { x: 0, y: 0, w: lw, h: hudH }, layout);
        fullView(S, { x: 0, y: hudH, w: lw, h: H - hudH });
        ctx.fillStyle = '#222'; ctx.fillRect(lw, 0, 3, H);
        ghostGrid(S, { x: lw + 3, y: 0, w: W - lw - 3, h: H }, layout);
      } else {
        const th = H * 0.45;
        hud(S, { x: 0, y: 0, w: W, h: hudH }, layout);
        fullView(S, { x: 0, y: hudH, w: W, h: th - hudH });
        ghostGrid(S, { x: 0, y: th + 3, w: W, h: H - th - 3 }, layout);
      }
    }
    // cena de troca do modo TV (não aparece no celular, que tem sua própria tela)
    const now = performance.now() / 1000;
    if (S.phase === 'swap' && S.info.swapTo != null && layout.type !== 'full') {
      if (!swapAnim || swapAnim.end) swapAnim = { start: now, to: S.info.swapTo, from: S.info.swapFrom, first: S.info.swapFrom == null };
      swapAnim.to = S.info.swapTo;
    } else if (swapAnim && !swapAnim.end) swapAnim.end = now;
    overlay(S, layout);
    if (swapAnim && (!swapAnim.end || now - swapAnim.end < 0.45)) swapScene(S, layout, swapAnim);
  }

  return { stageIcon, setGfx, get gfx() { return gfxStyle; }, init, frame, addFx, drawEater, drawGhost, drawEater3D, drawGhost3D, get W() { return W; }, get H() { return H; } };
})();
