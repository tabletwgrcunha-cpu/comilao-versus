// Sprites estilo "32 bits" (portátil avançado): casa de 16 px, volume sombreado em
// rampa de tons, contorno escuro e brilho. Mesma interface do Pix (pixel.js),
// assim o desenho troca de estilo só trocando o fornecedor de sprites.
const Gba = (() => {
  const cache = new Map();
  const T8 = 16; // pixels por casa (o nome T8 é o mesmo do Pix para os dois servirem igual)
  const { tone, make } = Pix;
  function cached(key, build) {
    let c = cache.get(key);
    if (!c) { c = build(); cache.set(key, c); }
    return c;
  }
  // rampa de 7 tons a partir da cor base; v de 0 (sombra) a 1 (luz).
  // Um pontilhado 2×2 suaviza a passagem entre os tons (sem faixas duras).
  const RAMP = [-0.66, -0.46, -0.26, -0.06, 0.16, 0.4, 0.66];
  const BAYER = [-0.25, 0.25, 0.375, -0.125];
  function ramp(color, v, x, y) {
    let f = v * 6;
    if (x != null) f += BAYER[(x & 1) + ((y & 1) << 1)] * 0.6;
    const i = Math.max(0, Math.min(6, Math.round(f)));
    return tone(color, RAMP[i]);
  }
  // luz de cima à esquerda, como em esfera (nx, ny em -1..1)
  const L = (() => { const v = [-0.5, -0.65, 0.58], n = Math.hypot(...v); return v.map(a => a / n); })();
  function sphereLight(nx, ny) {
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const d = nx * L[0] + ny * L[1] + nz * L[2];
    return Math.max(0, Math.min(1, d * 0.9 + 0.12));
  }
  const DARK = '#0c0c18';

  // ---------------------------------------------------------------- Comilão (29×29)
  const S_E = 29, C_E = 14, R_E = 11.6;
  const MOUTH = [0.05, 0.42, 0.75, 0.42];
  // variante 'lady' (Comilona): laço vermelho no lugar do topete e cílios.
  // variante 'kid' (Comilãozinho): boné azul com aba para a frente.
  function eaterPixel(dx, dy, half, color, death, variant) {
    const d = Math.hypot(dx, dy);
    const eyeOn = death == null || death < 0.55;
    if (variant === 'lady') {
      const bx = dx + 5.2, by = dy + 10.2;
      if (bx * bx + by * by <= 2.1) return by < -0.4 ? '#efe0ff' : '#7a2ad8'; // nó
      for (const sd of [-1, 1]) {
        const lx = bx - sd * 3.2, ly = by + Math.abs(lx) * 0.18 * 0;
        const ov = (lx * lx) / 9.5 + (ly * ly) / (5.2 + Math.abs(bx) * 0.9);
        if (ov <= 1 && sd * bx > 0.8) return ov > 0.62 ? '#3a1070' : (ly < -0.8 ? '#c9a0ff' : '#9b4dff');
      }
      if (eyeOn && death == null && dy > -10.6 && dy < -8.6 && dx > -0.6 && dx < 4 && ((dx | 0) % 2 === 0)) return '#141428'; // cílios
    } else if (variant === 'kid') {
      if (dy < -5.2 && d <= R_E + 0.5 && dx < 7) { // boné
        if (d > R_E - 0.7 || dy > -6.3) return '#7a2a00';
        return ramp('#ff8a1f', sphereLight(dx / R_E, dy / R_E), dx | 0, dy | 0);
      }
      if (dy >= -6.6 && dy <= -4.8 && dx >= 6 && dx <= 14) return dx > 13 || dy > -5.3 ? '#7a2a00' : '#e06a10'; // aba
    } else
    // topete: 3 pontinhas inclinadas para trás
    if (death == null && dy < -9 && dy > -16) {
      for (const [bx, len] of [[-4.5, 5], [-1.5, 6], [1.5, 4.5]]) {
        const t = (-dy - 9.5) / len; // 0 na base, 1 na ponta
        if (t < 0 || t > 1) continue;
        const cx = bx - t * 2.2, w = 1.6 * (1 - t) + 0.3;
        if (Math.abs(dx - cx) <= w) return Math.abs(dx - cx) > w - 0.8 ? tone(color, -0.7) : (dx < cx ? tone(color, -0.15) : tone(color, -0.4));
      }
    }
    if (d > R_E + 0.5) return null;
    if (death != null) {
      const a = Math.atan2(dx, -dy);
      if (Math.abs(a) < half && d > 0.4) return null;
    } else if (half > 0.06 && dx > -0.5 && Math.abs(Math.atan2(dy, dx + 0.5)) < half) {
      // boca: interior escuro na borda do corte
      return null;
    }
    // olho grande com brilho
    if (eyeOn) {
      const ex = dx - 1.2, ey = dy + 5.6;
      if ((ex * ex) / 6.2 + (ey * ey) / 9.5 <= 1) {
        if ((ex - 0.9) * (ex - 0.9) + (ey - 0.6) * (ey - 0.6) <= 2.4) return (ex > 0.4 && ex < 1.4 && ey > -0.4 && ey < 0.6) ? '#ffffff' : '#141428';
        return ey > 1.6 ? '#c8d0e8' : '#ffffff';
      }
      if ((ex * ex) / 6.2 + (ey * ey) / 9.5 <= 1.45) return tone(color, -0.65);
    }
    if (d > R_E - 0.7) return tone(color, -0.72); // contorno
    // borda da boca escurecida
    if (death == null && half > 0.06 && dx > -0.5 && Math.abs(Math.atan2(dy, dx + 0.5)) < half + 0.16) return tone(color, -0.55);
    return ramp(color, sphereLight(dx / R_E, dy / R_E), dx | 0, dy | 0);
  }
  function eater(color, dir, frame, death, variant) {
    let half = MOUTH[frame % 4];
    let dq = null;
    if (death != null) { dq = Math.round(Math.min(1, death) * 16) / 16; half = Math.min(Math.PI + 0.1, 0.25 + dq * 3.5); }
    if (death == null && dir === 0) dir = 4;
    if (variant === undefined) variant = itemFor(color);
    const key = `e|${color}|${dir}|${death == null ? frame % 4 : 'd' + dq}|${variant || ''}`;
    return cached(key, () => make(S_E, S_E, (x, y) => {
      const dx = x - C_E, dy = y - C_E;
      let bx = dx, by = dy;
      if (death == null) {
        if (dir === 3) bx = -dx;
        else if (dir === 1) { bx = -dy; by = dx; }
        else if (dir === 2) { bx = dy; by = -dx; }
      }
      return eaterPixel(bx, by, half, color, dq, variant);
    }));
  }
  // Comilão de frente / de costas (câmera inclinada do Remix)
  const FB_MOUTH = [null, [3, 2], [4.6, 3.3], [3, 2]];
  // turn = 1: três-quartos (Mania): de frente o rosto vira para a esquerda; de costas
  // a cabeça aponta para a direita (canto da boca e um olho aparecem na borda direita)
  function eaterFB(color, view, frame, turn, variant) {
    frame %= 4; turn = turn ? 1 : 0;
    if (variant === undefined) variant = itemFor(color);
    return cached(`efb|${color}|${view}|${frame}|${turn}|${variant || ''}`, () => make(S_E, S_E, (x, y) => {
      const dx = x - C_E, dy = y - C_E, d = Math.hypot(dx, dy);
      const sh = turn ? (view === 'front' ? -1.2 : 1.2) : 0;
      if (variant === 'lady') { // laço no alto da cabeça
        const bx = dx + 4 - sh, by = dy + 10.4;
        if (bx * bx + by * by <= 2.1) return by < -0.4 ? '#efe0ff' : '#7a2ad8';
        for (const sd of [-1, 1]) {
          const lx = bx - sd * 3.2, ov = (lx * lx) / 9.5 + (by * by) / (5.2 + Math.abs(bx) * 0.9);
          if (ov <= 1 && sd * bx > 0.8) return ov > 0.62 ? '#3a1070' : (by < -0.8 ? '#c9a0ff' : '#9b4dff');
        }
      } else if (variant === 'kid') { // boné; de frente a aba cobre a testa
        if (dy < -6.6 && d <= R_E + 0.5) return d > R_E - 0.7 || dy > -7.6 ? '#7a2a00' : ramp('#ff8a1f', sphereLight(dx / R_E, dy / R_E), dx | 0, dy | 0);
        if (view === 'front' && dy >= -6.6 && dy <= -5 && Math.abs(dx - sh) <= 12) return Math.abs(dx - sh) > 11 || dy > -5.6 ? '#7a2a00' : '#e06a10';
      }
      // topete: 3 pontinhas retas para cima
      if (!variant && dy < -9 && dy > -16) {
        for (const [bx, len] of [[-3, 4.5], [0, 6], [3, 4.5]]) {
          const t = (-dy - 9.5) / len;
          if (t < 0 || t > 1) continue;
          const w = 1.6 * (1 - t) + 0.3;
          if (Math.abs(dx - bx - sh) <= w) return Math.abs(dx - bx - sh) > w - 0.8 ? tone(color, -0.7) : tone(color, -0.25);
        }
      }
      if (d > R_E + 0.5) return null;
      if (d > R_E - 0.7) return tone(color, -0.72);
      if (view === 'back') {
        // cantos da boca abrindo nos lados (o direito maior quando virado)
        const open = [0.6, 1.8, 3, 1.8][frame];
        for (const sd of [-1, 1]) {
          const k = turn ? (sd > 0 ? 1.5 : 0.5) : 1, depth = 3.2 * k + 1;
          if (sd * dx > R_E - depth && Math.abs(dy - 1) <= open * k * ((sd * dx - (R_E - depth)) / depth)) return '#3a0a10';
        }
        if (turn) { // olho espiando pela borda direita
          const lx = dx - 8.4, ly = dy + 4.4;
          if ((lx * lx) / 2.6 + (ly * ly) / 7 <= 1) return lx > 0.5 ? '#141428' : '#ffffff';
          if ((lx * lx) / 4 + (ly * ly) / 10 <= 1) return tone(color, -0.65);
        }
      }
      if (view === 'front') {
        for (const ex0 of [-4.3, 4.3]) {
          const ex = ex0 + (turn ? (ex0 < 0 ? -1.7 : -1.5) : 0);
          const far = turn && ex0 > 0, wx = far ? 3.4 : 4.8;
          const lx = dx - ex, ly = dy + 4;
          const ov = (lx * lx) / wx + (ly * ly) / 9;
          if (ov <= 1) {
            const px = lx - (turn ? 0.6 : (ex < 0 ? 0.5 : -0.5)), py = ly - 0.8;
            if (px * px + py * py <= 2.1) return (px < -0.2 && py < -0.2 && px > -1.2 && py > -1.2) ? '#ffffff' : '#141428';
            return ly > 1.6 ? '#c8d0e8' : '#ffffff';
          }
          if (ov <= 1.45) return tone(color, -0.65);
        }
        const mo = FB_MOUTH[frame], mx = turn ? -1.8 : 0, mk = turn ? 0.85 : 1;
        if (!mo) { if (Math.abs(dy - 4) < 0.8 && Math.abs(dx - mx) <= 3.6 * mk) return tone(color, -0.65); }
        else {
          const u = (dx - mx) / (mo[0] * mk), v = (dy - 4) / mo[1], q = u * u + v * v;
          if (q <= 1) return (frame === 2 && dy - 4 > 0.8) ? '#ff5a6a' : '#3a0a10';
          if (q <= 1.5) return tone(color, -0.55);
        }
      }
      const v = sphereLight(dx / R_E, dy / R_E) - (view === 'back' ? 0.08 : 0);
      return ramp(color, v, dx | 0, dy | 0);
    }));
  }
  function burst(color, k) {
    return cached(`b|${color}|${k}`, () => make(S_E, S_E, (x, y) => {
      const dx = x - C_E, dy = y - C_E, r = 5 + k * 3.5;
      const a = Math.atan2(dy, dx), d = Math.hypot(dx, dy);
      const ray = Math.abs(((a / (Math.PI / 4)) % 1 + 1) % 1 - 0.5) > 0.38;
      if (ray && d >= r && d <= r + 3) return d < r + 1.2 ? '#ffffff' : color;
      return null;
    }));
  }

  // ---------------------------------------------------------------- Fantasmas (28×31)
  // Silhueta redonda: pontinha de chama, cúpula, laterais levemente abauladas e
  // saia de bolinhas arredondadas que ondulam.
  const GW = 28, GH = 31, GCX = 13.5, GDY = 15.5, GR = 11.6, GSK = 25;
  function ghostHalfW(y) {
    if (y < GDY) { const d = y - GDY; return d * d <= GR * GR ? Math.sqrt(GR * GR - d * d) : -1; }
    return GR + 0.9 * Math.sin(Math.min(1, (y - GDY) / (GSK - GDY)) * Math.PI * 0.5);
  }
  function ghostIn(x, y, frame) {
    // pontinha de chama no alto da cabeça
    const top = GDY - GR;
    if (y < top + 1.2) {
      if (y < top - 4.5) return false;
      const t = (top + 1.2 - y) / 5.7; // 0 embaixo, 1 em cima
      const sway = frame ? 1.3 : -1.3;
      const c = GCX + 0.4 + sway * t * t, w = 2.6 * (1 - t) + 0.35;
      if (Math.abs(x - c) <= w) return true;
      if (y < top) return false;
    }
    const hw = ghostHalfW(Math.min(y, GSK));
    if (hw < 0 || Math.abs(x - GCX) > hw) return false;
    if (y <= GSK) return true;
    // saia: bolinhas redondas lado a lado, deslocadas meio passo a cada quadro
    const left = GCX - hw, bw = (hw * 2) / 3, ph = frame ? 0.5 : 0;
    const k = Math.floor((x - left) / bw - ph + 0.5);
    let best = -1;
    for (let j = k - 1; j <= k + 1; j++) {
      const c = left + (j + 0.5 + ph) * bw, dx = x - c, rr = bw / 2;
      if (Math.abs(dx) <= rr) best = Math.max(best, Math.sqrt(rr * rr - dx * dx));
    }
    return best >= 0 && y <= GSK + best * 0.95;
  }
  // back: visto de costas (câmera inclinada do Remix): sem rosto
  // turn = 1: três-quartos (Mania): de frente o rosto vira para a esquerda; de costas, um olho espia na borda direita
  function ghost(color, dir, frame, mode, back, turn) {
    const it = mode === 'e' ? '' : itemFor(color);
    if (it) return cached(`gh|${it}|${color}|${dir}|${frame & 1}|${mode}|${back ? 1 : 0}|${turn ? 1 : 0}`, () => hatOverlay(ghost0(color, dir, frame, mode, back, turn), it, dir, back));
    return ghost0(color, dir, frame, mode, back, turn);
  }
  function ghost0(color, dir, frame, mode, back, turn) {
    frame &= 1; turn = turn ? 1 : 0;
    return cached(`g|${color}|${dir}|${frame}|${mode}|${back ? 1 : 0}|${turn}`, () => {
      const ex = dir === 3 ? -1.6 : dir === 4 ? 1.6 : turn && !back ? -1.4 : 0, ey = dir === 1 ? -1.6 : dir === 2 ? 1.6 : 0;
      const eyesAt = turn && !back && dir !== 3 && dir !== 4 ? [[7.0, 1], [16.4, 0.75]] : turn && back ? [[23.4, 0.6]] : [[8.6, 1], [18.4, 1]];
      const faceX = turn && !back ? -2.4 : 0;
      const inside = (x, y) => x >= 0 && y >= 0 && x < GW && y < GH && ghostIn(x + 0.5, y + 0.5, frame);
      const fr = mode === 'f' || mode === 'w';
      const body = mode === 'f' ? '#2a32e0' : mode === 'w' ? '#e8ecff' : color;
      return make(GW, GH, (x, y) => {
        const px = x + 0.5, py = y + 0.5;
        if (!fr && (!back || mode === 'e' || turn)) {
          for (const [e0, ew] of (back && mode === 'e' ? [[8.6 + turn * 1.6, 1], [18.4 + turn * 1.6, 1]] : eyesAt)) {
            const lx = px - (e0 + ex * 0.6), ly = py - (15 + ey * 0.6);
            if (back && turn && mode !== 'e' && !inside(x, y)) continue;
            const ov = (lx * lx) / (8.4 * ew * ew) + (ly * ly) / 13.5;
            if (ov <= 1) {
              const qx = lx - ex * 0.9, qy = ly - ey * 0.9;
              const glint = qx < -0.2 && qy < -0.2 && qx > -1.5 && qy > -1.5;
              if (qx * qx + qy * qy <= 3.4) {
                if (mode === 'e') return glint ? '#ffffff' : tone(color, -0.2);
                return glint ? '#9ab0ff' : '#1a1e78';
              }
              return ly > 2 ? '#c4cce6' : '#ffffff';
            }
            if (ov <= 1.4 && mode === 'e') return DARK;
          }
          if (mode === 'e') return null;
        }
        if (mode === 'e') return null;
        if (!inside(x, y)) return null;
        const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
        if (edge) return fr ? color : tone(color, -0.72); // assustado: contorno na cor do jogador
        if (fr && !back) {
          const face = mode === 'f' ? '#ffd2a8' : '#e8202a';
          const qx = px - faceX;
          const fx = (qx - 9.6) * (qx - 9.6) + (py - 14.5) * (py - 14.5), fy = (qx - 17.4) * (qx - 17.4) + (py - 14.5) * (py - 14.5);
          if (fx <= 3.6 || fy <= 3.6) return face;
          if (qx > 6 && qx < 21.5 && py > 19.5 && py < 23.5) {
            const zig = Math.abs(((qx - 6) % 4) - 2) - 1; // ziguezague
            if (Math.abs(py - 21.5 - zig * 0.9) < 0.75) return face;
          }
        }
        // brilho na cúpula
        const hx = px - 9, hy = py - 8.2;
        if ((hx * hx) / 5 + (hy * hy) / 2.2 <= 1) return tone(body, 0.72);
        // volume: cúpula como esfera, corpo como cilindro arredondado
        const hw = ghostHalfW(Math.min(py, GSK)) || GR;
        const nx = Math.max(-0.98, Math.min(0.98, (px - GCX) / (hw + 0.6)));
        let ny = py < GDY ? (py - GDY) / (GR + 0.6) : 0.12 + (py - GDY) / 40;
        ny = Math.max(-0.97, Math.min(0.97, ny));
        let v = sphereLight(nx, ny * Math.sqrt(Math.max(0, 1 - nx * nx * 0.5)));
        if (py > GSK) v -= 0.14;
        return ramp(body, v, x, y);
      });
    });
  }

  // ---------------------------------------------------------------- frutas (20×20)
  const FRUIT_COL = ['#ff2a4a', '#ff3d6e', '#ff9a1f', '#ff4d3d', '#9b4dff', '#3ccf4e'];
  function ball(dx, dy, r, color) {
    const d = Math.hypot(dx, dy);
    if (d > r + 0.4) return null;
    if (d > r - 0.6) return tone(color, -0.7);
    return ramp(color, sphereLight(dx / r, dy / r));
  }
  function fruit(type) {
    return cached('f|' + type, () => {
      const c = FRUIT_COL[type] || '#fff';
      return make(20, 20, (x, y) => {
        const px = x + 0.5, py = y + 0.5;
        if (type === 0) {
          const a = ball(px - 6, py - 14, 4.6, c) || ball(px - 14.5, py - 13, 4.6, c);
          if (a) return a;
          // cabinhos
          const s1 = Math.abs(px - (6 + (14 - py) * 0.55)) < 0.8 && py > 3 && py < 9.5;
          const s2 = Math.abs(px - (14.5 - (13 - py) * 0.12)) < 0.8 && py > 3 && py < 8.5;
          if (s1 || s2) return '#2f9a3e';
          if (py > 2 && py < 4.5 && px > 9 && px < 15) return '#3ccf4e';
          return null;
        }
        const b = ball(px - 10, py - 11.5, 7.4, c);
        if (b) return b;
        if (Math.abs(px - 10.5) < 0.9 && py > 1.5 && py < 5) return '#7a4a1a';
        const lx = px - 13.5, ly = py - 3;
        if ((lx * lx) / 9 + (ly * ly) / 2.2 <= 1) return lx < 0 ? '#5ee070' : '#2f9a3e';
        return null;
      });
    });
  }

  // ---------------------------------------------------------------- labirinto
  // Paredes grossas com chanfro (luz em cima/esquerda, sombra embaixo/direita),
  // contorno escuro e chão com ladrilhos discretos.
  // wallsOnly: só as paredes, fundo transparente (para levantar as paredes na visão inclinada)
  function mazeImg(m, color, wallsOnly) {
    const key = `m|${m.w}x${m.h}|${color}|${wallsOnly ? 1 : 0}|${m.tiles.join('')}`;
    return cached(key, () => {
      const W = m.w * T8, H = m.h * T8;
      const isWall = (tx, ty) => {
        if (ty < 0 || ty >= m.h) return true;
        tx = ((tx % m.w) + m.w) % m.w;
        return m.tiles[ty * m.w + tx] === T_WALL;
      };
      const R = 3.5;
      const D = new Float32Array(W * H);
      for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
        const tx = Math.floor(px / T8), ty = Math.floor(py / T8);
        if (!isWall(tx, ty)) continue;
        const cx = px + 0.5, cy = py + 0.5;
        let dmin = 99;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          if (isWall(tx + ox, ty + oy)) continue;
          const x0 = (tx + ox) * T8, y0 = (ty + oy) * T8;
          const ddx = Math.max(x0 - cx, 0, cx - (x0 + T8)), ddy = Math.max(y0 - cy, 0, cy - (y0 + T8));
          dmin = Math.min(dmin, Math.hypot(ddx, ddy));
        }
        D[py * W + px] = Math.max(0, dmin - R);
      }
      const at = (x, y) => {
        if (y < 0 || y >= H) return 30;
        x = ((x % W) + W) % W;
        return D[y * W + x];
      };
      const floorA = tone(color, -0.9), floorB = tone(color, -0.86), seam = tone(color, -0.8);
      const hi = tone(color, 0.5), lit = tone(color, 0.22), base = tone(color, -0.08), top2 = tone(color, -0.2), sh = tone(color, -0.5), line = tone(color, -0.82);
      const c = make(W, H, (x, y) => {
        const e = D[y * W + x];
        if (e <= 0) {
          if (wallsOnly) return null;
          // chão: ladrilhos com sombra das paredes vizinhas
          const lx = x % T8, ly = y % T8;
          const shadow = at(x, y - 2) > 0 || at(x - 2, y) > 0;
          let col = ((Math.floor(x / T8) + Math.floor(y / T8)) & 1) ? floorA : floorB;
          if (lx === 0 || ly === 0) col = seam;
          if (shadow) col = tone(col, -0.5);
          return col;
        }
        if (e < 1.1) return line;
        if (e < 3.2) {
          const gx = at(x + 1, y) - at(x - 1, y), gy = at(x, y + 1) - at(x, y - 1);
          const n = Math.hypot(gx, gy) || 1;
          const l = (gx * 0.6 + gy * 0.8) / n; // >0: borda virada para a luz
          if (l > 0.35) return e < 2.1 ? hi : lit;
          if (l < -0.35) return sh;
          return lit;
        }
        // tampo com pontilhado suave
        return ((x + y * 3) % 7 === 0) ? top2 : base;
      });
      const g = c.getContext('2d');
      for (let ty = 0; ty < m.h; ty++) for (let tx = 0; tx < m.w; tx++) {
        if (m.tiles[ty * m.w + tx] !== T_DOOR) continue;
        g.fillStyle = '#7a3060'; g.fillRect(tx * T8, ty * T8 + 5, T8, 6);
        g.fillStyle = '#ff9ed2'; g.fillRect(tx * T8, ty * T8 + 6, T8, 3);
        g.fillStyle = '#ffe0f0'; g.fillRect(tx * T8, ty * T8 + 6, T8, 1);
      }
      return c;
    });
  }

  // ---------------------------------------------------------------- bolinhas
  function pellet(color) {
    return cached('p|' + color, () => make(16, 16, (x, y) => ball(x + 0.5 - 8, y + 0.5 - 8, 5.6, color)));
  }
  function dot(color) {
    return cached('d|' + color, () => make(16, 16, (x, y) => {
      const dx = x + 0.5 - 8, dy = y + 0.5 - 8, d = Math.hypot(dx, dy);
      if (d > 2.4) return null;
      return dx + dy < -1 ? '#ffffff' : d > 1.7 ? tone(color, -0.35) : color;
    }));
  }

  return { T8, eater, eaterFB, burst, ghost, fruit, mazeImg, pellet, dot, text: Pix.text, phone: Pix.phone, tone, make };
})();
