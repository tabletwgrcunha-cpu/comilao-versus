// Sprites 8-bit desenhados pixel a pixel (usados no celular do modo TV, estilo portátil).
// Cada sprite é um canvas pequeno, guardado em cache; quem desenha amplia sem suavizar.
// meu item no Versus, escolhido nas configurações ou no online ('' topete, 'lady' laço, 'kid' boné)
var EATER_SKIN = (() => { try { return localStorage.getItem('cv-skin') || ''; } catch (e) { return ''; } })();
function setEaterSkin(v) { EATER_SKIN = v === 'lady' || v === 'kid' ? v : ''; try { localStorage.setItem('cv-skin', EATER_SKIN); } catch (e) {} }
// coloca o laço ou o boné em cima de um sprite de fantasma (acha a cabeça pelos pixels)
function hatOverlay(base, item, dir, back) {
  const W = base.width, H = base.height, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.drawImage(base, 0, 0);
  const img = g.getImageData(0, 0, W, H), d = img.data;
  const op = (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 0;
  let top = 0, x0 = 0, x1 = W - 1;
  for (let y = 0; y < H; y++) {
    let a = -1, b = -1;
    for (let x = 0; x < W; x++) if (op(x, y)) { if (a < 0) a = x; b = x; }
    if (a >= 0 && b - a + 1 >= W * 0.45) { top = y; x0 = a; x1 = b; break; }
  }
  const cx = (x0 + x1) / 2, hw = (x1 - x0) / 2, u = W / 17;
  const out = [];
  const set = (x, y, col) => out.push([x, y, col]);
  if (item === 'kid') {
    const capH = Math.max(2, Math.round(2.6 * u)), y0 = top - Math.max(1, Math.round(u));
    for (let y = y0; y <= top + capH; y++) for (let x = 0; x < W; x++) {
      const inC = y < top ? Math.abs(x + 0.5 - cx) <= hw * 0.62 : op(x, y);
      if (!inC) continue;
      const edge = y === y0 || y === top + capH || (y < top ? Math.abs(x + 0.5 - cx) > hw * 0.62 - 1 : !op(x - 1, y) || !op(x + 1, y));
      set(x, y, edge ? '#9a3a00' : (x < cx - hw * 0.3 && y <= top ? '#ffc07a' : '#ff8a1f'));
    }
    const by = top + capH;
    let a = cx - hw - u, b = cx + hw + u;
    if (back) { a = b = -99; }
    else if (dir === 4) { a = cx; b = cx + hw + 3 * u; }
    else if (dir === 3) { a = cx - hw - 3 * u; b = cx; }
    for (let x = Math.floor(a); x <= b; x++) { set(x, by, '#e06a10'); set(x, by + 1, '#9a3a00'); }
  } else if (item === 'lady') {
    const bx = cx - hw * 0.42, by = top + 0.6 * u;
    for (let y = Math.floor(by - 3 * u); y <= by + 3 * u; y++) for (let x = Math.floor(bx - 4 * u); x <= bx + 4 * u; x++) {
      const dx = Math.abs(x + 0.5 - bx), dy = Math.abs(y + 0.5 - by);
      if (dx <= 0.8 * u && dy <= 0.8 * u) { set(x, y, '#efe0ff'); continue; }
      if (dx >= 0.8 * u && dx <= 3 * u && dy <= 0.7 * u + (dx - 0.8 * u) * 0.55) set(x, y, dx > 2.2 * u || dy > 0.4 * u + (dx - 0.8 * u) * 0.55 ? '#4a1a8a' : (y < by ? '#c9a0ff' : '#9b4dff'));
    }
  }
  for (const [x, y, col] of out) {
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const i = (y * W + x) * 4, n = parseInt(col.slice(1), 16);
    d[i] = n >> 16; d[i + 1] = (n >> 8) & 255; d[i + 2] = n & 255; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}
const Pix = (() => {
  const cache = new Map();
  const T8 = 8; // pixels por casa

  function hexRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  }
  function tone(hex, f) {
    let [r, g, b] = hexRgb(hex);
    if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
    return '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  }
  // cria um canvas w×h a partir de uma função (x,y) -> cor ou null
  function make(w, h, fn) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const col = fn(x, y);
      if (!col) continue;
      const [r, gg, b] = hexRgb(col), i = (y * w + x) * 4;
      img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = b; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c;
  }
  function cached(key, build) {
    let c = cache.get(key);
    if (!c) { c = build(); cache.set(key, c); }
    return c;
  }
  // a partir de uma grade (array de strings) com legenda de cores
  function fromRows(rows, pal) {
    return make(rows[0].length, rows.length, (x, y) => pal[rows[y][x]] || null);
  }

  // ---------------------------------------------------------------- Comilão
  // 17×17, centro (8,8). Corpo redondo, boca, olho e topete. Gerado virado
  // para a direita e depois espelhado/girado para as outras direções.
  const EATER_MOUTH = [0, 0.4, 0.7, 0.4]; // meia-abertura da boca por quadro (rad)
  // variante 'lady' (Comilona): laço vermelho no lugar do topete e cílios.
  // variante 'kid' (Comilãozinho): boné azul com aba para a frente.
  function eaterPixel(dx, dy, half, color, death, variant) {
    const d = Math.hypot(dx, dy);
    const eyeOn = death == null || death < 0.55;
    if (variant === 'lady') {
      // laço roxo atrás da cabeça: duas laçadas e o nó no meio
      if (dy >= -7 && dy <= -5) {
        if (dx === -3) return dy === -6 ? '#e8d0ff' : null;
        if (dx === -5 || dx === -1) return '#4a1a8a';
        if (dx === -4 || dx === -2) return dy === -7 ? '#c9a0ff' : '#9b4dff';
      }
      if (eyeOn && death == null && dy === -6 && (dx === 0 || dx === 1)) return '#101018'; // cílios
    } else if (variant === 'kid') {
      if (dy <= -4 && d <= 6.5 && dx <= 2) { if (d > 5.6 || dy === -4) return '#9a3a00'; return dx < -2 && dy === -5 ? '#ffc07a' : '#ff8a1f'; }
      if (dy === -4 && dx >= 3 && dx <= 7) return dx === 7 ? '#9a3a00' : '#e06a10'; // aba
    } else
    // topete: base em cima da cabeça e 3 pontinhas inclinadas para trás
    if (death == null) {
      if (dy === -7 && dx >= -2 && dx <= 1) return tone(color, -0.35);
      if (dy === -8 && (dx === -3 || dx === -1 || dx === 1)) return tone(color, -0.35);
    }
    if (d > 6.5) return null;
    // boca: abertura em cunha para a direita (na morte abre para cima e some)
    if (death != null) {
      const a = Math.atan2(dx, -dy); // 0 = para cima
      if (Math.abs(a) < half && d > 0.3) return null;
    } else if (half > 0 && dx > 0 && Math.abs(Math.atan2(dy, dx)) < half) return null;
    // olho
    if (eyeOn) {
      if (dx >= -1 && dx <= 1 && dy >= -5 && dy <= -3) {
        if (dx === 1 && (dy === -4 || dy === -3)) return '#101018';
        if (!(dx === -1 && dy === -5)) return '#ffffff';
      }
    }
    // brilho
    if ((dx === -4 && dy === -2) || (dx === -3 && dy === -3) || (dx === -4 && dy === -1)) return tone(color, 0.55);
    if (d > 5.6) return tone(color, -0.35); // contorno escuro
    if (dy >= 3 && dx <= -1 && d > 4.4) return tone(color, -0.15); // sombrinha embaixo
    return color;
  }
  function eater(color, dir, frame, death, variant) {
    let half = EATER_MOUTH[frame % 4];
    let dq = null;
    if (death != null) { dq = Math.round(Math.min(1, death) * 16) / 16; half = Math.min(Math.PI + 0.1, 0.25 + dq * 3.5); }
    if (death == null && dir === 0) dir = 4;
    if (variant === undefined) variant = itemFor(color);
    const key = `e|${color}|${dir}|${death == null ? frame % 4 : 'd' + dq}|${variant || ''}`;
    return cached(key, () => make(17, 17, (x, y) => {
      let dx = x - 8, dy = y - 8, bx = dx, by = dy;
      if (death == null) {
        if (dir === 3) bx = -dx;
        else if (dir === 1) { bx = -dy; by = dx; }
        else if (dir === 2) { bx = dy; by = -dx; }
      }
      return eaterPixel(bx, by, half, color, dq, variant);
    }));
  }
  // Comilão de frente / de costas (câmera inclinada do Remix)
  const FB_MOUTH = [null, [1.7, 1.1], [2.7, 1.9], [1.7, 1.1]];
  function eaterFB(color, view, frame, variant) {
    frame %= 4;
    if (variant === undefined) variant = itemFor(color);
    return cached(`efb|${color}|${view}|${frame}|${variant || ''}`, () => make(17, 17, (x, y) => {
      const dx = x - 8, dy = y - 8, d = Math.hypot(dx, dy);
      const dark = tone(color, -0.35);
      if (variant === 'lady') { // laço no alto da cabeça
        if (dy >= -8 && dy <= -6 && dx >= -5 && dx <= 1) {
          if (dx === -2) return dy === -7 ? '#e8d0ff' : null;
          if (dx === -5 || dx === 1) return '#4a1a8a';
          return dy === -8 ? '#c9a0ff' : '#9b4dff';
        }
        if (view === 'front' && dy === -5 && (dx === -4 || dx === -2 || dx === 2 || dx === 4)) return '#101018'; // cílios
      } else if (variant === 'kid') { // boné (aba para a frente quando de frente)
        if (dy <= -5 && d <= 6.6) return d > 5.7 ? '#9a3a00' : (dx < -2 && dy === -6 ? '#ffc07a' : '#ff8a1f');
        if (view === 'front' && dy === -4 && Math.abs(dx) <= 5) return Math.abs(dx) === 5 ? '#9a3a00' : '#e06a10';
      } else {
        if (dy === -7 && dx >= -1 && dx <= 1) return dark;
        if (dy === -8 && (dx === -2 || dx === 0 || dx === 2)) return dark;
      }
      if (d > 6.5) return null;
      if (view === 'front') {
        for (const ex of [-3, 2]) {
          if (dx >= ex && dx <= ex + 1 && dy >= -4 && dy <= -2) return (dy >= -3 && dx === (ex < 0 ? ex + 1 : ex)) ? '#101018' : '#ffffff';
        }
        const mo = FB_MOUTH[frame];
        if (!mo) { if (dy === 2 && Math.abs(dx) <= 2) return tone(color, -0.6); }
        else {
          const u = dx / mo[0], v = (dy - 2.3) / mo[1];
          if (u * u + v * v <= 1) return (frame === 2 && dy - 2.3 > 0.5) ? '#ff5a6a' : '#3a0a10';
        }
        if ((dx === -4 && dy === -1) || (dx === -5 && dy === 0)) return tone(color, 0.55);
      } else if ((dx === -3 && dy === -4) || (dx === -4 && dy === -3)) return tone(color, 0.45);
      if (d > 5.6) return dark;
      if (dy >= 3 && d > 4.4) return tone(color, -0.15);
      return view === 'back' ? tone(color, -0.08) : color;
    }));
  }
  // estouro no fim da morte
  function burst(color, k) {
    const key = `b|${color}|${k}`;
    return cached(key, () => make(17, 17, (x, y) => {
      const dx = x - 8, dy = y - 8;
      const r = 3 + k * 2;
      const ax = Math.abs(dx), ay = Math.abs(dy);
      const onRay = (dx === 0 || dy === 0 || ax === ay);
      if (onRay && Math.max(ax, ay) >= r && Math.max(ax, ay) <= r + 1) return color;
      return null;
    }));
  }

  // ---------------------------------------------------------------- Fantasmas
  // 14×16: pontinha de chama (3 linhas) + corpo de 13 linhas
  const G_TIP = [
    ['......X.......', '.....XX.......', '.....XXX......'],
    ['.......X......', '.......XX.....', '......XXX.....'],
  ];
  const G_BODY = [
    '.....XXXX.....',
    '...XXXXXXXX...',
    '..XXXXXXXXXX..',
    '.XXXXXXXXXXXX.',
    '.XXXXXXXXXXXX.',
    'XXXXXXXXXXXXXX',
    'XXXXXXXXXXXXXX',
    'XXXXXXXXXXXXXX',
    'XXXXXXXXXXXXXX',
    'XXXXXXXXXXXXXX',
    'XXXXXXXXXXXXXX',
  ];
  const G_SKIRT = [
    ['XXXX.XXXX.XXXX', '.XX...XX...XX.'],
    ['XX.XXX..XXX.XX', 'X...XX..XX...X'],
  ];
  function ghostMask(frame) {
    return [...G_TIP[frame], ...G_BODY, ...G_SKIRT[frame]];
  }
  const EYE = ['.XX.', 'XXXX', 'XXXX', 'XXXX', '.XX.'];
  // mode: 'n' normal, 'f' assustado, 'w' piscando branco, 'e' só olhos
  // back: visto de costas (câmera inclinada do Remix): sem rosto
  function ghost(color, dir, frame, mode, back) {
    const it = mode === 'e' ? '' : itemFor(color);
    if (it) return cached(`gh|${it}|${color}|${dir}|${frame & 1}|${mode}|${back ? 1 : 0}`, () => hatOverlay(ghost0(color, dir, frame, mode, back), it, dir, back));
    return ghost0(color, dir, frame, mode, back);
  }
  function ghost0(color, dir, frame, mode, back) {
    frame &= 1;
    const key = `g|${color}|${dir}|${frame}|${mode}|${back ? 1 : 0}`;
    return cached(key, () => {
      const mask = ghostMask(frame);
      const inMask = (x, y) => y >= 0 && y < mask.length && x >= 0 && x < 14 && mask[y][x] === 'X';
      const ex = dir === 3 ? -1 : dir === 4 ? 1 : 0, ey = dir === 1 ? -1 : dir === 2 ? 1 : 0;
      const ppx = dir === 3 ? 0 : dir === 4 ? 2 : 1, ppy = dir === 1 ? 0 : dir === 2 ? 3 : 2;
      return make(14, 16, (x, y) => {
        const by = y - 3; // linha dentro do corpo
        if (mode === 'f' || mode === 'w') {
          if (!inMask(x, y)) return null;
          const body = mode === 'f' ? '#2121de' : '#eeeeff';
          const face = mode === 'f' ? '#ffcf9e' : '#e8202a';
          const edge = !inMask(x - 1, y) || !inMask(x + 1, y) || !inMask(x, y - 1) || !inMask(x, y + 1);
          if (edge) return color; // contorno na cor do jogador: dá para saber quem é
          if (back) return body;
          if (by >= 5 && by <= 6 && (x === 4 || x === 5 || x === 8 || x === 9)) return face;
          if (x >= 2 && x <= 11 && ((by === 9 && x % 2 === 1) || (by === 10 && x % 2 === 0))) return face;
          return body;
        }
        // olhos
        if (!back || mode === 'e') for (const e0 of [2, 8]) {
          const lx = x - (e0 + ex), ly = by - (3 + ey);
          if (lx >= 0 && lx < 4 && ly >= 0 && ly < 5 && EYE[ly][lx] === 'X') {
            if (lx >= ppx && lx < ppx + 2 && ly >= ppy && ly < ppy + 2) return mode === 'e' ? color : '#1d1d6e';
            return '#ffffff';
          }
        }
        if (mode === 'e' || !inMask(x, y)) return null;
        if ((by === 1 && (x === 4 || x === 5)) || (by === 2 && x === 3) || (by === 3 && x === 2)) return tone(color, 0.5);
        if (by >= 10 || x === 13 || (x === 12 && by >= 3)) return tone(color, -0.25);
        return color;
      });
    });
  }

  // ---------------------------------------------------------------- frutas (12×12)
  const FRUIT_COL = ['#ff2a4a', '#ff3d6e', '#ff9a1f', '#ff4d3d', '#9b4dff', '#3ccf4e'];
  function fruit(type) {
    return cached('f|' + type, () => {
      const c = FRUIT_COL[type] || '#fff';
      if (type === 0) {
        return fromRows([
          '.........GG.',
          '.......GG.G.',
          '......G...G.',
          '.....G....G.',
          '....G....G..',
          '..RRR...RRR.',
          '.RWRRR.RWRRR',
          '.RRRRR.RRRRR',
          '.RRRRR.RRRRR',
          '.RRRRD.RRRRD',
          '..RRD...RRD.',
          '............',
        ], { G: '#3ccf4e', R: c, W: '#ffffff', D: tone(c, -0.35) });
      }
      return fromRows([
        '.......GG...',
        '.....GGG....',
        '......B.....',
        '...RRRBRR...',
        '..RRRRRRRR..',
        '.RWWRRRRRRR.',
        '.RWRRRRRRRR.',
        '.RRRRRRRRRD.',
        '.RRRRRRRRRD.',
        '..RRRRRRRD..',
        '...RRRRDD...',
        '............',
      ], { G: '#3ccf4e', B: '#7a4a1a', R: c, W: '#ffffff', D: tone(c, -0.35) });
    });
  }

  // ---------------------------------------------------------------- labirinto
  // Paredes em linha fina de 1 pixel, com cantos arredondados, como nos fliperamas.
  function mazeImg(m, color) {
    const key = `m|${m.w}x${m.h}|${color}|${m.tiles.join('')}`;
    return cached(key, () => {
      const W = m.w * T8, H = m.h * T8;
      const isWall = (tx, ty) => {
        if (ty < 0 || ty >= m.h) return true;
        tx = ((tx % m.w) + m.w) % m.w;
        return m.tiles[ty * m.w + tx] === T_WALL;
      };
      const R = 2.5;
      const body = new Uint8Array(W * H);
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
        if (dmin >= R) body[py * W + px] = 1;
      }
      const B = (x, y) => {
        if (y < 0 || y >= H) return 1;
        x = ((x % W) + W) % W;
        return body[y * W + x];
      };
      const inner = tone(color, -0.82);
      const c = make(W, H, (x, y) => {
        if (!body[y * W + x]) return null;
        if (!B(x - 1, y) || !B(x + 1, y) || !B(x, y - 1) || !B(x, y + 1)) return color;
        return inner;
      });
      // porta da casa dos fantasmas
      const g = c.getContext('2d');
      g.fillStyle = '#ffb8de';
      for (let ty = 0; ty < m.h; ty++) for (let tx = 0; tx < m.w; tx++) {
        if (m.tiles[ty * m.w + tx] === T_DOOR) g.fillRect(tx * T8, ty * T8 + 3, T8, 2);
      }
      return c;
    });
  }

  // ---------------------------------------------------------------- bolinhas
  const PELLET = ['..XXXX..', '.XXXXXX.', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', '.XXXXXX.', '..XXXX..'];
  function pellet(color) {
    return cached('p|' + color, () => fromRows(PELLET, { X: color }));
  }

  // celular (16×24), para as animações
  function phone(screen) {
    return cached('ph|' + screen, () => fromRows([
      '..XXXXXXXXXXXX..',
      '.XLLLLLLLLLLLLX.',
      'XLLLLLDDDDLLLLLX',
      'XLSSSSSSSSSSSSDX',
      'XLSSSSSSSSSSSSDX',
      'XLSSSSSSSSSSSSDX',
      'XLSSSSSSSSSSSSDX',
      'XLSSSSSSSSSSSSDX',
      'XLSSSSSSSSSSSSDX',
      'XLSSSSSSSSSSSSDX',
      'XLSSSSSSSSSSSSDX',
      'XLSSSSSSSSSSSSDX',
      'XLSSSSSSSSSSSSDX',
      'XLSSSSSSSSSSSSDX',
      'XLSSSSSSSSSSSSDX',
      'XLSSSSSSSSSSSSDX',
      'XLSSSSSSSSSSSSDX',
      'XLSSSSSSSSSSSSDX',
      'XLSSSSSSSSSSSSDX',
      'XLDDDDDDDDDDDDDX',
      'XLLLLLLLLLLLLLDX',
      'XLLLLLLDDLLLLLDX',
      '.XDDDDDDDDDDDDX.',
      '..XXXXXXXXXXXX..',
    ], { X: '#0a0a12', L: '#8a8aa0', D: '#55556a', S: screen }));
  }

  // texto em pixels (fonte do jogo em 8px, em posição inteira) com contorno
  function text(g, str, x, y, color, align) {
    g.font = '8px "Press Start 2P", monospace';
    g.textBaseline = 'top';
    g.textAlign = align || 'center';
    x = Math.round(x); y = Math.round(y);
    g.fillStyle = '#000';
    for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) g.fillText(str, x + ox, y + oy);
    g.fillStyle = color;
    g.fillText(str, x, y);
  }

  return { T8, tone, make, eater, eaterFB, burst, ghost, fruit, mazeImg, pellet, phone, text };
})();
