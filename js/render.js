// Desenho: mapa inteiro (Comilão), visões dos fantasmas com neblina, radar e HUD
const TS = 32; // tamanho da casa no cache do labirinto
const Render = (() => {
  let cv, ctx, W = 0, H = 0, dpr = 1;
  const mazeCache = {};
  const fx = []; // pontuações flutuantes etc.

  function init(canvas) {
    cv = canvas; ctx = cv.getContext('2d');
    resize(); window.addEventListener('resize', resize);
  }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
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
      const death = S.phase === 'caught' ? (1.8 - S.phaseTimer) / 1.8 : null;
      const moving = S.phase === 'play' && pac.dir !== 0;
      drawAt((px, py) => drawEater(ctx, px, py, pac.dir || pac.face || 4, PLAYER_COLORS[S.pac], moving ? S.time : 0.05, death), pac);
    }
    // efeitos
    ctx.font = 'bold 16px "Press Start 2P", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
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

  function fullView(S, rect) {
    const m = S.maze;
    const scale = Math.min(rect.w / (m.w * TS), rect.h / (m.h * TS));
    drawWorld(S, rect, { x: (m.w - 1) / 2, y: (m.h - 1) / 2 }, scale, { showPac: true, wrap: false });
  }

  function ghostView(S, rect, p) {
    const m = S.maze, e = S.ents[p];
    const tiles = 12.5;
    const scale = Math.min(rect.w, rect.h * 1.25) / (tiles * TS);
    const cam = { x: e.x, y: Math.max(4, Math.min(m.h - 5, e.y)) };
    const vis = (pac) => {
      if (S.phase === 'caught' || S.phase === 'gameover') return true;
      if (e.gs !== GS_ACTIVE && e.gs !== GS_LEAVING) return false;
      const dx = wrapDx(pac.x - e.x, m.w), dy = pac.y - e.y;
      return dx * dx + dy * dy <= VISION * VISION;
    };
    drawWorld(S, rect, cam, scale, { showPac: vis, wrap: true });
    // neblina
    ctx.save();
    ctx.beginPath(); ctx.rect(rect.x, rect.y, rect.w, rect.h); ctx.clip();
    const sx = rect.x + rect.w / 2 + (e.x - cam.x) * TS * scale;
    const sy = rect.y + rect.h / 2 + (e.y - cam.y) * TS * scale;
    const R = VISION * TS * scale;
    const grd = ctx.createRadialGradient(sx, sy, R * 0.72, sx, sy, R * 1.05);
    grd.addColorStop(0, 'rgba(2,2,10,0)'); grd.addColorStop(1, 'rgba(2,2,10,0.86)');
    ctx.fillStyle = grd; ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.restore();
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
    const label = `J${p + 1}${pl.kind === 'bot' ? ' BOT' : ''}${pl.label ? ' ' + pl.label : ''}`;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(rect.x + 6, rect.y + 6, ctx.measureText(label).width + 12, fs + 10);
    ctx.fillStyle = col; ctx.fillText(label, rect.x + 12, rect.y + 11);
    ctx.textAlign = 'right';
    const sc = String(pl.score);
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(rect.x + rect.w - ctx.measureText(sc).width - 18, rect.y + 6, ctx.measureText(sc).width + 12, fs + 10);
    ctx.fillStyle = '#fff'; ctx.fillText(sc, rect.x + rect.w - 12, rect.y + 11);
    let status = '';
    if (e.gs === GS_EYES || e.gs === GS_ENTER) status = 'VOLTANDO PRA CASA...';
    else if (e.gs === GS_HOUSE && S.phase === 'play') status = 'SAINDO...';
    else if (scared) status = 'FUJA! ' + Math.ceil(S.power) + 's';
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
    ctx.fillText(S.mode === 'versus' ? `META ${S.target}` : `NIVEL ${S.level}`, rect.x + 14, y); y += fs * 2.2;
    const order = [0, 1, 2, 3].sort((a, b) => S.players[b].score - S.players[a].score);
    for (const i of order) {
      const pl = S.players[i];
      ctx.fillStyle = PLAYER_COLORS[i];
      ctx.fillText(`J${i + 1}${i === S.pac ? '*' : ''}`, rect.x + 14, y);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'right';
      ctx.fillText(String(pl.score), rect.x + listW, y); ctx.textAlign = 'left';
      // barra de progresso até a meta
      ctx.fillStyle = '#222'; ctx.fillRect(rect.x + 14, y + fs + 4, listW - 14, 4);
      ctx.fillStyle = PLAYER_COLORS[i]; ctx.fillRect(rect.x + 14, y + fs + 4, (listW - 14) * Math.min(1, pl.score / S.target), 4);
      y += fs * 2.4;
    }
    ctx.fillStyle = '#aaa'; ctx.fillText('* = COMILÃO', rect.x + 14, y + 4);
    y += fs * 2;
    // ícone do comilão
    ctx.save();
    const iconY = Math.min(y + 30, rect.y + rect.h - 30);
    ctx.translate(rect.x + 34, iconY); ctx.scale(0.9, 0.9);
    drawEater(ctx, 0, 0, 4, pc, S.time, null);
    ctx.restore();
    ctx.fillStyle = pc; ctx.fillText(`COMILÃO: J${S.pac + 1}`, rect.x + 62, iconY - fs / 2);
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
      ctx.fillText(`PONTOS ${S.players[0].score}`, rect.x + 10, rect.y + rect.h / 2);
      ctx.textAlign = 'center'; ctx.fillStyle = '#ffe066';
      ctx.fillText(`NIVEL ${S.level}`, rect.x + rect.w / 2, rect.y + rect.h / 2);
      ctx.textAlign = 'right';
      for (let i = 0; i < Math.min(S.lives, 6); i++) {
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
        ctx.fillText(`J${i + 1}${i === opts.me ? '(VC)' : ''}`, x + 8, rect.y + rect.h / 2);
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
      msgs.push({ t: 'PRONTO!', c: '#ffe066', s: 1.3 });
      if (S.mode === 'versus') msgs.push({ t: `COMILÃO: JOGADOR ${S.pac + 1}`, c: pcol, s: 0.8 });
    } else if (S.phase === 'swap') {
      const p = S.info.swapTo;
      msgs.push({ t: '📱 PASSE O CELULAR!', c: '#fff', s: 1.2 });
      msgs.push({ t: `JOGADOR ${p + 1} (${PLAYER_NAMES[p].toUpperCase()}) VIROU O COMILÃO`, c: PLAYER_COLORS[p], s: 0.8 });
      msgs.push({ t: `${Math.ceil(S.phaseTimer)}`, c: '#ffe066', s: 1.4 });
    } else if (S.phase === 'caught') {
      const c = S.info.catcher;
      if (S.mode === 'versus' && c != null) {
        msgs.push({ t: `J${c + 1} PEGOU O COMILÃO!`, c: PLAYER_COLORS[c], s: 1.1 });
        msgs.push({ t: `+${PAC_BONUS}`, c: '#fff', s: 0.9 });
      } else msgs.push({ t: 'PEGO!', c: '#ff5555', s: 1.2 });
    } else if (S.phase === 'cleared') {
      msgs.push({ t: 'LABIRINTO LIMPO!', c: '#7dffb0', s: 1.2 });
    } else if (S.phase === 'paused') {
      msgs.push({ t: 'PAUSADO', c: '#fff', s: 1.3 });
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
      ctx.lineWidth = 5; ctx.strokeStyle = '#000'; ctx.strokeText(m.t, W / 2, y);
      ctx.fillStyle = m.c; ctx.fillText(m.t, W / 2, y);
      y += fs * 0.9;
    }
    ctx.restore();
  }

  // grade 2x2: cada jogador tem seu quadrante fixo; o do Comilão vira radar
  function ghostGrid(S, rect, opts = {}) {
    const hw = rect.w / 2, hh = rect.h / 2;
    for (let i = 0; i < 4; i++) {
      const r = { x: rect.x + (i % 2) * hw, y: rect.y + Math.floor(i / 2) * hh, w: hw, h: hh };
      if (i === S.pac) radarView(S, r, opts); else ghostView(S, r, i);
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
      fullView(S, { x: 0, y: hudH, w: W, h: H - hudH - bottom });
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
    overlay(S, layout);
  }

  return { init, frame, addFx, drawEater, drawGhost, get W() { return W; }, get H() { return H; } };
})();
