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
  // rampa de 5 tons a partir da cor base; v de 0 (sombra) a 1 (luz)
  const RAMP = [-0.6, -0.32, 0, 0.3, 0.62];
  function ramp(color, v) {
    const i = Math.max(0, Math.min(4, Math.round(v * 4)));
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
  function eaterPixel(dx, dy, half, color, death) {
    const d = Math.hypot(dx, dy);
    const eyeOn = death == null || death < 0.55;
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
    return ramp(color, sphereLight(dx / R_E, dy / R_E));
  }
  function eater(color, dir, frame, death) {
    let half = MOUTH[frame % 4];
    let dq = null;
    if (death != null) { dq = Math.round(Math.min(1, death) * 16) / 16; half = Math.min(Math.PI + 0.1, 0.25 + dq * 3.5); }
    if (death == null && dir === 0) dir = 4;
    const key = `e|${color}|${dir}|${death == null ? frame % 4 : 'd' + dq}`;
    return cached(key, () => make(S_E, S_E, (x, y) => {
      const dx = x - C_E, dy = y - C_E;
      let bx = dx, by = dy;
      if (death == null) {
        if (dir === 3) bx = -dx;
        else if (dir === 1) { bx = -dy; by = dx; }
        else if (dir === 2) { bx = dy; by = -dx; }
      }
      return eaterPixel(bx, by, half, color, dq);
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
  const GW = 28, GH = 31;
  function ghostIn(x, y, frame) {
    const cx = 13.5, top = 7.5, r = 12;
    if (y < 3) return false;
    // pontinha de chama no alto da cabeça
    if (y < top - 0.5) {
      const t = (top - y) / 5; // 0 embaixo, 1 em cima
      const sway = frame ? 1.2 : -1.2;
      const c = cx + 0.5 + sway * t, w = 3.2 * (1 - t) + 0.4;
      return Math.abs(x - c) <= w;
    }
    if (y < top + r) {
      const dy = y - (top + r);
      return (x - cx) * (x - cx) + dy * dy <= r * r;
    }
    if (x < 1.5 || x > 25.5) return false;
    if (y <= 25) return true;
    // saia ondulada
    const ph = frame ? Math.PI : 0;
    const wav = 26.5 + 2.5 * Math.cos((x - 1.5) / 24 * Math.PI * 4 + ph);
    return y <= wav;
  }
  function ghost(color, dir, frame, mode) {
    frame &= 1;
    return cached(`g|${color}|${dir}|${frame}|${mode}`, () => {
      const ex = dir === 3 ? -1.6 : dir === 4 ? 1.6 : 0, ey = dir === 1 ? -1.6 : dir === 2 ? 1.6 : 0;
      const inside = (x, y) => x >= 0 && y >= 0 && x < GW && y < GH && ghostIn(x + 0.5, y + 0.5, frame);
      const fr = mode === 'f' || mode === 'w';
      const body = mode === 'f' ? '#2a32e0' : mode === 'w' ? '#e8ecff' : color;
      return make(GW, GH, (x, y) => {
        const px = x + 0.5, py = y + 0.5;
        if (!fr) {
          for (const e0 of [8.5, 18.5]) {
            const lx = px - (e0 + ex * 0.6), ly = py - (15 + ey * 0.6);
            const ov = (lx * lx) / 9 + (ly * ly) / 16;
            if (ov <= 1) {
              const qx = lx - ex * 0.9, qy = ly - ey * 0.9;
              if (qx * qx + qy * qy <= 3.6) {
                if (mode === 'e') return (qx < -0.3 && qy < -0.3 && qx > -1.4 && qy > -1.4) ? '#ffffff' : tone(color, -0.2);
                return (qx < -0.3 && qy < -0.3 && qx > -1.4 && qy > -1.4) ? '#9ab0ff' : '#1a1e78';
              }
              return ly > 2.2 ? '#c4cce6' : '#ffffff';
            }
            if (ov <= 1.35 && mode === 'e') return DARK;
          }
          if (mode === 'e') return null;
        }
        if (!inside(x, y)) return null;
        const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
        if (edge) return fr ? color : tone(color, -0.72); // assustado: contorno na cor do jogador
        if (fr) {
          const face = mode === 'f' ? '#ffd2a8' : '#e8202a';
          if ((Math.abs(px - 9.5) < 1.6 || Math.abs(px - 18.5) < 1.6) && py > 12 && py < 16.5) return face;
          if (px > 5 && px < 23 && py > 20 && py < 23) {
            const zig = Math.abs(((px - 5) % 4) - 2) - 1; // ziguezague
            if (Math.abs(py - 21.5 - zig * 0.9) < 0.8) return face;
          }
        }
        // volume: cúpula como esfera, corpo como cilindro
        const nx = (px - 13.5) / 13;
        const ny = py < 19.5 ? (py - 19.5) / 13 : 0.15 + (py - 19.5) / 30;
        let v = sphereLight(nx, Math.min(0.95, ny));
        if (py > 25) v -= 0.18;
        return ramp(body, v);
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
  function mazeImg(m, color) {
    const key = `m|${m.w}x${m.h}|${color}|${m.tiles.join('')}`;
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

  return { T8, eater, burst, ghost, fruit, mazeImg, pellet, dot, text: Pix.text, phone: Pix.phone, tone, make };
})();
