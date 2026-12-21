// Coletânea: jogos de arcade para 1 ou 2 jogadores cooperando (cada um é um Comilão).
// Por enquanto: COMILÃO CLÁSSICO — labirinto fixo original, 4 fantasmas com
// personalidades, níveis infinitos (só a velocidade, o tempo da superbolinha e a
// cor do labirinto mudam). Desenho em pixel art 8-bit ou 32 bits.
const Arcade = (() => {
  // ------------------------------------------------------------------ labirinto
  const CLASSIC_HALF = [
    '##############',
    '#.............',
    '#o###.#####.#.',
    '#.###.#####.#.',
    '#.............',
    '#.###.#.######',
    '#.....#...#...',
    '#####.###.#.##',
    '#####.#...#.##',
    '#####.#.##....',
    '#####...##.##-',
    '#####.#.##.#GG',
    '     .#....#GG',
    '#####.#.##.###',
    '#.....#.##...P',
    '#.###.#.##.###',
    '#o..#.......##',
    '###.#.###.#...',
    '#.....#...#.##',
    '#.###.#.#...##',
    '#...#.#.#.####',
    '###.#...#.....',
    '#...#.####.#.#',
    '#.###.####.#.#',
    '#.............',
    '##############',
  ];
  const mirror = (half) => half.map(s => s + s.slice(0, 13).split('').reverse().join(''));

  // personalidades: 0 perseguidor, 1 emboscada (4 casas à frente), 2 flanqueador, 3 tímido
  const DEF_GHOSTS = ['#ff3b3b', '#ff79d6', '#3b8bff', '#ff9f1c'];
  const DEF_EATERS = ['#3bd16f', '#2fe0e0'];
  const MODES = [7, 20, 7, 20, 5, 20, 5, 1e9]; // dispersar / perseguir alternados
  const GHOST_PTS = [200, 400, 800, 1600];

  function hsl2hex(h, s, l) {
    s /= 100; l /= 100;
    const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
    const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
    return '#' + [f(0), f(8), f(4)].map(v => v.toString(16).padStart(2, '0')).join('');
  }
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };

  let A = null; // estado da partida
  let canvas = null, ctx = null, low = null, lowG = null;
  let onOver = null;

  // ------------------------------------------------------------------ partida
  function start(cfg) {
    A = {
      game: cfg.game || 'classic', style: cfg.style === 'gba' ? 'gba' : 'pixel',
      players: cfg.players.map((p, i) => ({ color: p.color || DEF_EATERS[i], dev: p.dev, score: 0, lives: 3, nextLife: 10000 })),
      ghostCols: (cfg.ghosts || DEF_GHOSTS).slice(0, 4),
      level: 1, time: 0, outNote: -1,
      phase: 'ready', phaseT: 4.2, freeze: 0, fx: [], hi: store.get('cv-hi-' + (cfg.game || 'classic'), 0),
      overSent: false,
    };
    loadLevel(true);
    Sfx.start();
  }
  function stop() { A = null; Sfx.stopSiren(); }

  function loadLevel(first) {
    const L = A.level;
    const hue = (225 + 30 * (L - 1)) % 360;
    const def = { name: 'Classic', theme: 0, wall: hsl2hex(hue, 85, 62), wallDark: hsl2hex(hue, 70, 14), dot: '#ffcfb0', rows: mirror(CLASSIC_HALF) };
    A.maze = parseMaze(def);
    A.dots = A.maze.dots0.slice();
    A.remaining = A.maze.total; A.eatenDots = 0; A.fruitN = 0;
    if (!first) { A.phase = 'ready'; A.phaseT = 2.2; }
    resetPositions();
  }
  function resetPositions() {
    const m = A.maze;
    const n = A.players.length;
    // cada jogador tem as suas vidas; quem ficou sem vidas não volta para o labirinto
    A.eaters = A.players.map((p, i) => {
      const x = n === 1 ? m.pac.x : m.pac.x + (i ? 1 : -1);
      return { x, y: m.pac.y, dir: 0, next: 0, face: i ? 4 : 3, p: i, alive: true, deadT: 0 };
    }).filter(e => A.players[e.p].lives > 0);
    const rel = [0, 1.5, 4, 7].map(t => t * Math.max(0.3, 1 - (A.level - 1) * 0.08));
    A.ghosts = A.ghostCols.map((c, k) => {
      const g = { k, x: m.door.x + (k === 0 ? 0 : k - 2), y: k === 0 ? m.door.y - 1 : m.houseY, dir: 3, next: 3, gs: k === 0 ? GS_ACTIVE : GS_HOUSE, timer: rel[k], fright: false, rev: false, eatenT: 0 };
      g.homeX = k === 0 ? m.door.x : g.x;
      return g;
    });
    A.power = 0; A.combo = 0; A.fruit = null;
    A.modeIdx = 0; A.modeT = MODES[0] * Math.max(0.45, 1 - (A.level - 1) * 0.05); A.scatter = true;
  }

  // velocidades (casas por segundo)
  const lvScale = () => Math.min(1 + 0.04 * (A.level - 1), 1.34);
  const eaterSpeed = () => 7.2 * Math.min(1 + 0.02 * (A.level - 1), 1.12) * (A.power > 0 ? 1.06 : 1);
  function ghostSpeed(g) {
    const m = A.maze;
    if (g.gs === GS_EYES) return 14;
    if (g.gs !== GS_ACTIVE) return 3.2;
    const ty = Math.round(g.y), tx = Math.round(g.x);
    const tunnel = (tx <= 4 || tx >= m.w - 5) && m.tile(0, ty) === T_PATH;
    let s = g.fright ? 4.0 : 6.6 * lvScale();
    if (tunnel) s *= 0.5;
    return s;
  }
  const frightTime = () => Math.max(0.8, 6.5 - 0.5 * (A.level - 1));

  // ------------------------------------------------------------------ movimento
  function moveEnt(e, dist, can, onCenter, canRev) {
    const m = A.maze;
    let guard = 0;
    while (dist > 1e-7 && guard++ < 12) {
      const cx = Math.round(e.x), cy = Math.round(e.y);
      const atC = Math.abs(e.x - cx) < 1e-4 && Math.abs(e.y - cy) < 1e-4;
      if (atC) {
        e.x = cx; e.y = cy;
        if (onCenter) onCenter(e, cx, cy);
        if (e.next && can(cx + DX[e.next], cy + DY[e.next])) e.dir = e.next;
        else if (!e.dir || !can(cx + DX[e.dir], cy + DY[e.dir])) { e.dir = 0; break; }
      } else if (canRev && e.next && e.next === OPP[e.dir]) e.dir = e.next;
      if (!e.dir) break;
      e.face = e.dir;
      let d;
      if (DX[e.dir] > 0) d = Math.floor(e.x + 1e-4) + 1 - e.x;
      else if (DX[e.dir] < 0) d = e.x - (Math.ceil(e.x - 1e-4) - 1);
      else if (DY[e.dir] > 0) d = Math.floor(e.y + 1e-4) + 1 - e.y;
      else d = e.y - (Math.ceil(e.y - 1e-4) - 1);
      const st = Math.min(dist, d);
      e.x += DX[e.dir] * st; e.y += DY[e.dir] * st; dist -= st;
      if (e.x < -0.5) e.x += m.w; else if (e.x >= m.w - 0.5) e.x -= m.w;
    }
  }
  const eaterCan = (x, y) => A.maze.tile(x, y) === T_PATH;
  function ghostCan(g) {
    return (x, y) => {
      const t = A.maze.tile(x, y);
      if (t === T_WALL) return false;
      if (t === T_DOOR || t === T_HOUSE) return g.gs === GS_EYES;
      return true;
    };
  }

  // ------------------------------------------------------------------ inteligência
  function nearestEater(x, y) {
    let best = null, bd = 1e9;
    for (const e of A.eaters) {
      if (!e.alive) continue;
      const dx = wrapDx(e.x - x, A.maze.w), dy = e.y - y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = e; }
    }
    return best || A.eaters[0];
  }
  function ghostAI(g, cx, cy) {
    const m = A.maze, can = ghostCan(g);
    const opts = [];
    for (let k = 1; k <= 4; k++) {
      if (g.dir && k === OPP[g.dir]) continue;
      if (k === 1 && cy === m.door.y - 1 && Math.abs(cx - m.door.x) <= 2 && !g.fright) continue; // não sobe logo acima da casa
      if (can(cx + DX[k], cy + DY[k])) opts.push(k);
    }
    if (!opts.length) return OPP[g.dir] || 0;
    if (g.fright) return opts[Math.floor(Math.random() * opts.length)];
    const e = nearestEater(cx, cy);
    const corners = [{ x: m.w - 3, y: -3 }, { x: 2, y: -3 }, { x: m.w, y: m.h + 1 }, { x: -1, y: m.h + 1 }];
    let tx, ty;
    if (A.scatter) ({ x: tx, y: ty } = corners[g.k]);
    else if (g.k === 0) { tx = e.x; ty = e.y; }
    else if (g.k === 1) { tx = e.x + DX[e.face] * 4; ty = e.y + DY[e.face] * 4; }
    else if (g.k === 2) {
      const red = A.ghosts[0], vx = e.x + DX[e.face] * 2, vy = e.y + DY[e.face] * 2;
      tx = vx + (vx - red.x); ty = vy + (vy - red.y);
    } else {
      const dx = e.x - cx, dy = e.y - cy;
      if (dx * dx + dy * dy > 64) { tx = e.x; ty = e.y; } else ({ x: tx, y: ty } = corners[3]);
    }
    let best = opts[0], bd = 1e9;
    for (const k of opts) {
      const dx = cx + DX[k] - tx, dy = cy + DY[k] - ty, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  }

  function updateGhost(g, h) {
    const m = A.maze, sp = ghostSpeed(g) * h;
    if (g.gs === GS_HOUSE) {
      g.timer -= h;
      g.y = m.houseY + Math.sin(A.time * 6 + g.k) * 0.25;
      if (g.timer <= 0) g.gs = GS_LEAVING;
      return;
    }
    if (g.gs === GS_LEAVING) {
      if (Math.abs(g.x - m.door.x) > 0.01) {
        g.x += Math.sign(m.door.x - g.x) * Math.min(sp, Math.abs(m.door.x - g.x));
        g.y += (m.houseY - g.y) * 0.2;
      } else {
        g.x = m.door.x; g.y -= sp;
        if (g.y <= m.door.y - 1) { g.y = m.door.y - 1; g.gs = GS_ACTIVE; g.dir = Math.random() < 0.5 ? 3 : 4; g.next = g.dir; }
      }
      return;
    }
    if (g.gs === GS_ENTER) {
      if (g.y < m.houseY - 0.01) { g.y = Math.min(m.houseY, g.y + sp); g.x = m.door.x; }
      else if (Math.abs(g.x - g.homeX) > 0.01) g.x += Math.sign(g.homeX - g.x) * Math.min(sp, Math.abs(g.homeX - g.x));
      else { g.gs = GS_HOUSE; g.timer = 0.5; g.fright = false; }
      return;
    }
    if (g.gs === GS_EYES) {
      moveEnt(g, sp, ghostCan(g), (e, cx, cy) => {
        if (cx === m.door.x && cy === m.door.y) { e.gs = GS_ENTER; e.dir = 0; e.next = 0; return; }
        let best = 0, bd = 1e9;
        for (let k = 1; k <= 4; k++) {
          const nx = cx + DX[k], ny = cy + DY[k];
          if (m.tile(nx, ny) === T_WALL) continue;
          const d = m.doorDist[m.idx(nx, ny)];
          if (d >= 0 && d < bd) { bd = d; best = k; }
        }
        e.next = best;
      });
      return;
    }
    if (g.rev && g.dir) { g.dir = OPP[g.dir]; g.next = g.dir; g.rev = false; }
    moveEnt(g, sp, ghostCan(g), (e, cx, cy) => { e.next = ghostAI(e, cx, cy); });
  }

  // ------------------------------------------------------------------ regras
  function addScore(p, n) {
    const pl = A.players[p];
    pl.score += n;
    if (pl.score >= pl.nextLife) { pl.lives++; pl.nextLife += pl.nextLife === 10000 ? 20000 : 30000; Sfx.life(); }
  }
  function popup(x, y, text, color) { A.fx.push({ x, y, text, color, t: 1.3 }); }

  function eat(e) {
    const m = A.maze;
    const tx = ((Math.round(e.x) % m.w) + m.w) % m.w, ty = Math.round(e.y);
    const i = ty * m.w + tx, d = A.dots[i];
    if (!d) return;
    A.dots[i] = 0; A.remaining--; A.eatenDots++;
    if (d === 1) { addScore(e.p, 10); Sfx.waka(); }
    else {
      addScore(e.p, 50); Sfx.power();
      A.power = frightTime(); A.combo = 0;
      for (const g of A.ghosts) {
        if (g.gs === GS_EYES || g.gs === GS_ENTER) continue;
        g.fright = true; if (g.gs === GS_ACTIVE) g.rev = true;
      }
    }
    if ((A.eatenDots === 70 || A.eatenDots === 170) && !A.fruit) {
      A.fruit = { x: m.pac.x, y: m.pac.y, type: Math.min(A.level - 1, FRUITS.length - 1), t: 9.5 };
    }
  }

  function collide() {
    const w = A.maze.w;
    for (const e of A.eaters) {
      if (!e.alive) continue;
      if (A.fruit && Math.abs(wrapDx(A.fruit.x - e.x, w)) < 0.7 && Math.abs(A.fruit.y - e.y) < 0.7) {
        const pts = FRUITS[A.fruit.type].pts;
        addScore(e.p, pts); popup(A.fruit.x, A.fruit.y, '' + pts, '#ffb8ff'); Sfx.fruit(); A.fruit = null;
      }
      for (const g of A.ghosts) {
        if (g.gs !== GS_ACTIVE && g.gs !== GS_LEAVING) continue;
        if (Math.abs(wrapDx(g.x - e.x, w)) > 0.6 || Math.abs(g.y - e.y) > 0.6) continue;
        if (g.fright) {
          const pts = GHOST_PTS[Math.min(A.combo, 3)]; A.combo++;
          addScore(e.p, pts); popup(g.x, g.y, '' + pts, '#7fe9ff');
          g.fright = false; g.gs = GS_EYES; g.eatenT = 0.6; g.rev = false;
          A.freeze = 0.6; Sfx.eatGhost();
        } else {
          e.alive = false; e.deadT = 0;
          A.phase = 'dying'; A.phaseT = 2.2; A.dying = e; Sfx.stopSiren(); Sfx.caught();
          return;
        }
      }
    }
  }

  // ------------------------------------------------------------------ passo
  const STEP = 1 / 60;
  let acc = 0;
  function update(dt) {
    if (!A) return;
    acc += dt;
    while (acc >= STEP) { step(STEP); acc -= STEP; }
  }
  function step(h) {
    A.time += h;
    for (const f of A.fx) f.t -= h;
    A.fx = A.fx.filter(f => f.t > 0);
    if (A.phase === 'ready') {
      A.phaseT -= h;
      if (A.phaseT <= 0) A.phase = 'play';
      return;
    }
    if (A.phase === 'dying') {
      A.phaseT -= h; if (A.dying) A.dying.deadT += h;
      if (A.phaseT <= 0) {
        // Clássico: só quem morreu perde a vida, mas os dois voltam para o começo da fase
        const pl = A.players[A.dying.p];
        pl.lives--;
        A.outNote = pl.lives <= 0 && A.players.length > 1 ? A.dying.p : -1;
        if (A.players.every(q => q.lives <= 0)) { A.phase = 'gameover'; A.phaseT = 3; saveHi(); }
        else { resetPositions(); A.phase = 'ready'; A.phaseT = A.outNote >= 0 ? 3 : 2.2; }
      }
      return;
    }
    if (A.phase === 'cleared') {
      A.phaseT -= h;
      if (A.phaseT <= 0) { A.level++; loadLevel(false); }
      return;
    }
    if (A.phase === 'gameover') {
      A.phaseT -= h;
      if (A.phaseT <= 0 && !A.overSent) { A.overSent = true; if (onOver) onOver(summary()); }
      return;
    }
    // jogando
    if (A.freeze > 0) {
      A.freeze -= h;
      for (const g of A.ghosts) if (g.gs === GS_EYES && g.eatenT > 0) g.eatenT -= h;
      return;
    }
    if (A.power > 0) {
      A.power -= h;
      if (A.power <= 0) { A.power = 0; for (const g of A.ghosts) g.fright = false; }
    } else {
      A.modeT -= h;
      if (A.modeT <= 0 && A.modeIdx < MODES.length - 1) {
        A.modeIdx++; A.scatter = A.modeIdx % 2 === 0;
        A.modeT = MODES[A.modeIdx] * (A.scatter ? Math.max(0.45, 1 - (A.level - 1) * 0.05) : 1);
        for (const g of A.ghosts) if (g.gs === GS_ACTIVE) g.rev = true;
      }
    }
    if (A.fruit) { A.fruit.t -= h; if (A.fruit.t <= 0) A.fruit = null; }
    const sp = eaterSpeed() * h;
    for (const e of A.eaters) {
      if (!e.alive) continue;
      const d = Input.read(A.players[e.p].dev);
      if (d) e.next = d;
      moveEnt(e, sp, eaterCan, null, true);
      eat(e);
    }
    collide();
    if (A.phase !== 'play') return;
    for (const g of A.ghosts) updateGhost(g, h);
    collide();
    if (A.phase === 'play' && A.remaining <= 0) {
      A.phase = 'cleared'; A.phaseT = 2.4; A.power = 0; Sfx.stopSiren(); Sfx.clear();
    }
  }
  function saveHi() {
    const best = Math.max(...A.players.map(p => p.score));
    if (best > A.hi) { A.hi = best; store.set('cv-hi-' + A.game, best); }
  }
  function summary() {
    return { game: A.game, level: A.level, scores: A.players.map(p => ({ score: p.score, color: p.color })), hi: A.hi };
  }

  // ------------------------------------------------------------------ desenho
  function init(cv) { canvas = cv; ctx = cv.getContext('2d'); }
  function sprites() { return A.style === 'gba' ? Gba : Pix; }

  function drawLow() {
    const SP = sprites(), T = SP.T8, m = A.maze;
    const ow = m.w * T, oh = m.h * T;
    if (!low) { low = document.createElement('canvas'); lowG = low.getContext('2d'); }
    if (low.width !== ow || low.height !== oh) { low.width = ow; low.height = oh; }
    const g = lowG;
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    g.fillStyle = '#000'; g.fillRect(0, 0, ow, oh);
    const flash = A.phase === 'cleared' && A.phaseT < 1.9 && Math.floor(A.time * 5) % 2 === 0;
    g.drawImage(SP.mazeImg(m, flash ? '#ffffff' : m.wall), 0, 0);
    const dotCol = m.dotColor || '#ffcfb0';
    const pel = SP.pellet(dotCol), dsp = SP.dot ? SP.dot(dotCol) : null;
    const blink = Math.floor(A.time * 4) % 2 === 0 || A.phase !== 'play';
    g.fillStyle = dotCol;
    for (let i = 0; i < A.dots.length; i++) {
      const d = A.dots[i]; if (!d) continue;
      const x = (i % m.w) * T, y = ((i / m.w) | 0) * T;
      if (d === 1) { if (dsp) g.drawImage(dsp, x, y); else g.fillRect(x + 3, y + 3, 2, 2); }
      else if (blink) g.drawImage(pel, x, y);
    }
    const put = (spr, ex, ey, oy = 0) => {
      const cx = Math.round((ex + 0.5) * T), cy = Math.round((ey + 0.5) * T);
      const x = cx - (spr.width >> 1), y = cy - (spr.height >> 1) + oy;
      g.drawImage(spr, x, y);
      if (x < 0) g.drawImage(spr, x + ow, y);
      if (x + spr.width > ow) g.drawImage(spr, x - ow, y);
    };
    if (A.fruit) put(SP.fruit(A.fruit.type), A.fruit.x, A.fruit.y);
    const showGhosts = A.phase === 'play' || A.phase === 'ready' || (A.phase === 'dying' && A.phaseT > 1.6);
    if (showGhosts) {
      const anim = Math.floor(A.time * 8);
      const white = A.power > 0 && A.power < 2 && Math.floor(A.time * 6) % 2 === 0;
      A.ghosts.forEach((gh) => {
        if (gh.gs === GS_EYES && gh.eatenT > 0) return; // mostrando os pontos
        const eyes = gh.gs === GS_EYES || gh.gs === GS_ENTER;
        const mode = eyes ? 'e' : gh.fright ? (white ? 'w' : 'f') : 'n';
        put(SP.ghost(A.ghostCols[gh.k], gh.dir || 3, anim, mode), gh.x, gh.y, -1);
      });
    }
    if (A.phase !== 'cleared' || A.phaseT > 0) {
      for (const e of A.eaters) {
        const col = A.players[e.p].color;
        if (!e.alive) {
          const dth = Math.max(0, (e.deadT - 0.6) / 1.4);
          if (e.deadT < 0.6) put(SP.eater(col, e.face || 4, 1, null), e.x, e.y, -1);
          else if (dth < 0.85) put(SP.eater(col, 1, 0, dth / 0.85), e.x, e.y, -1);
          else if (dth < 1) put(SP.burst(col, Math.min(2, Math.floor((dth - 0.85) / 0.05))), e.x, e.y);
          continue;
        }
        if (A.phase === 'dying' && A.phaseT < 1.6) continue;
        if (A.freeze > 0 && A.fx.length && A.fx[A.fx.length - 1].t > 0.7 && Math.abs(wrapDx(A.fx[A.fx.length - 1].x - e.x, m.w)) < 1 && Math.abs(A.fx[A.fx.length - 1].y - e.y) < 1) continue;
        const moving = A.phase === 'play' && e.dir !== 0 && A.freeze <= 0;
        const fr = moving ? Math.floor(A.time * 14) % 4 : 1;
        put(SP.eater(col, e.dir || e.face || 4, fr, null), e.x, e.y, -1);
      }
    }
    for (const f of A.fx) {
      const y = (f.y + 0.5) * T - 4 - Math.floor((1.3 - f.t) * 6);
      Pix.text(g, f.text, (f.x + 0.5) * T, y, f.color);
    }
    return { ow, oh };
  }

  function frame(dt, paused) {
    if (!A || !ctx) return;
    if (!paused) update(dt); else acc = 0;
    // som contínuo de sirene (mais grave com os fantasmas assustados)
    if (!paused && A.phase === 'play') Sfx.sirenOn(A.power > 0); else Sfx.stopSiren();

    const W = Render.W, H = Render.H, dpr = canvas.width / Math.max(1, W);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const touchBottom = (Input.isTouch && H > W * 1.15) ? 230 : 0;
    const top = Math.max(30, Math.min(64, H * 0.08)), bot = Math.max(28, Math.min(56, H * 0.07));
    const area = { x: 6, y: top, w: W - 12, h: H - top - bot - touchBottom };
    const { ow, oh } = drawLow();
    const kd = Math.min(area.w / ow, area.h / oh) * dpr, ki = Math.floor(kd);
    const k = (ki >= 1 && ki / kd >= 0.8 ? ki : kd) / dpr;
    const dw = ow * k, dh = oh * k;
    const dx = Math.round((area.x + (area.w - dw) / 2) * dpr) / dpr, dy = Math.round((area.y + (area.h - dh) / 2) * dpr) / dpr;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(low, dx, dy, dw, dh);
    ctx.imageSmoothingEnabled = true;
    const tile = dw / A.maze.w;

    // placar em cima
    const fs = Math.max(8, Math.min(18, top * 0.3));
    ctx.font = `${fs}px "Press Start 2P", monospace`; ctx.textBaseline = 'top';
    const two = A.players.length > 1;
    const cols = two ? [dx + dw * 0.17, dx + dw * 0.5, dx + dw * 0.83] : [dx + dw * 0.2, dx + dw * 0.55];
    const head = (txt, x, color) => { ctx.textAlign = 'center'; ctx.fillStyle = color; ctx.fillText(txt, x, top * 0.12); };
    const val = (txt, x) => { ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(txt, x, top * 0.12 + fs * 1.5); };
    const blink = Math.floor(A.time * 3) % 2 === 0 || A.phase !== 'play';
    if (blink) head(two ? tr('arcP', 1) : '1UP', cols[0], A.players[0].color);
    val('' + A.players[0].score, cols[0]);
    head(tr('arcHi'), cols[1], '#ff4b4b');
    val('' + Math.max(A.hi, ...A.players.map(p => p.score)), cols[1]);
    if (two) { if (blink) head(tr('arcP', 2), cols[2], A.players[1].color); val('' + A.players[1].score, cols[2]); }

    // vidas e nível embaixo
    const by = dy + dh + 4, bh = Math.min(bot - 6, tile * 1.6);
    const SP = sprites();
    ctx.imageSmoothingEnabled = false;
    // vidas de reserva de cada jogador, na cor dele (J1 à esquerda, J2 à direita)
    A.players.forEach((pl, pi) => {
      const spr = SP.eater(pl.color, pi ? 4 : 3, 1, null), lk = bh / spr.height;
      const onField = A.eaters.some(e => e.p === pi && e.alive) && (A.phase === 'ready' || A.phase === 'play');
      const n = Math.max(0, Math.min(pl.lives - (onField ? 1 : 0), 6));
      for (let i = 0; i < n; i++) {
        const x = pi ? dx + dw - tile * 1.5 - (i + 1) * bh * 1.05 : dx + tile * 1.5 + i * bh * 1.05;
        ctx.drawImage(spr, x, by, spr.width * lk, spr.height * lk);
      }
    });
    // frutinhas dos últimos níveis (com 2 jogadores, só a do nível atual, ao lado do nível)
    if (A.players.length > 1) {
      const f = SP.fruit(Math.min(A.level - 1, FRUITS.length - 1)), fk = bh * 0.8 / f.height;
      ctx.drawImage(f, dx + dw / 2 + dw * 0.14, by + bh * 0.1, f.width * fk, f.height * fk);
    } else for (let i = 0; i < Math.min(A.level, 7); i++) {
      const f = SP.fruit(Math.min(A.level - 1 - i, FRUITS.length - 1)), fk = bh * 0.8 / f.height;
      ctx.drawImage(f, dx + dw - tile * 1.5 - (i + 1) * bh * 1.05, by + bh * 0.1, f.width * fk, f.height * fk);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.font = `${Math.max(7, fs * 0.8)}px "Press Start 2P", monospace`; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe066'; ctx.textBaseline = 'middle';
    ctx.fillText(tr('levelN', A.level), dx + dw / 2, by + bh / 2);

    // avisos no labirinto
    const label = (txt, color) => {
      const s = Math.max(9, tile * 0.85);
      ctx.font = `${s}px "Press Start 2P", monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const x = dx + dw / 2, y = dy + (A.maze.door.y + 6) * tile;
      ctx.lineWidth = Math.max(2, s * 0.25); ctx.strokeStyle = '#000'; ctx.strokeText(txt, x, y);
      ctx.fillStyle = color; ctx.fillText(txt, x, y);
    };
    if (A.phase === 'ready') label(tr('arcReady'), '#ffe23b');
    if (A.phase === 'ready' && A.outNote >= 0) {
      const s2 = Math.max(9, tile * 0.85);
      ctx.font = `${s2}px "Press Start 2P", monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const t2 = tr('arcP', A.outNote + 1) + ' GAME OVER', y2 = dy + (A.maze.door.y - 2.3) * tile;
      ctx.lineWidth = Math.max(2, s2 * 0.25); ctx.strokeStyle = '#000'; ctx.strokeText(t2, dx + dw / 2, y2);
      ctx.fillStyle = A.players[A.outNote].color; ctx.fillText(t2, dx + dw / 2, y2);
    }
    if (A.phase === 'gameover') label('GAME OVER', '#ff3b3b');
  }

  function music() {
    if (!A) return null;
    return null; // no Clássico toca a sirene, como nos fliperamas
  }

  return {
    start, stop, init, frame, music, DEF_GHOSTS, DEF_EATERS,
    set onOver(f) { onOver = f; },
    get style() { return A ? A.style : 'pixel'; }, set style(v) { if (A) A.style = v; },
    get active() { return !!A; }, get state() { return A; },
    hiscore: (game) => store.get('cv-hi-' + game, 0),
  };
})();
