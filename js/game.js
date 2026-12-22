// Simulação do Comilão Versus (roda no computador local ou no anfitrião online)
const PLAYER_COLORS = ['#ff3b3b', '#3b8bff', '#ff79d6', '#ff9f1c'];
const PLAYER_NAMES = ['Vermelho', 'Azul', 'Rosa', 'Laranja'];
// cores padrão por número de jogador; no online cada um pode escolher outra da paleta
const DEFAULT_COLORS = PLAYER_COLORS.slice();
const COLOR_PALETTE = ['#ff3b3b', '#3b8bff', '#ff79d6', '#ff9f1c', '#ffe23b', '#3bd16f', '#2fe0e0', '#9b5cff', '#f2f2f2', '#b6ff3b', '#b5733b', '#9aa0b4'];
// item de cada jogador no Versus ('' topete, 'lady' laço, 'kid' boné): aparece no Comilão e como chapéu no fantasma
const PLAYER_ITEMS = ['', '', '', ''];
var ITEMS_ON = false; // só ligado enquanto desenha o Versus
function setPlayerItems(a) { for (let i = 0; i < 4; i++) PLAYER_ITEMS[i] = a && (a[i] === 'lady' || a[i] === 'kid') ? a[i] : ''; }
function itemFor(color) { if (!ITEMS_ON) return ''; const i = PLAYER_COLORS.indexOf(color); return i >= 0 ? PLAYER_ITEMS[i] : ''; }
function setPlayerColors(cols) { for (let i = 0; i < 4; i++) PLAYER_COLORS[i] = (cols && cols[i]) || DEFAULT_COLORS[i]; }
// nome do jogador para mostrar (apelido do online, ou J1/P1)
function whoOf(S, i) { const l = S && S.players && S.players[i] && S.players[i].label; return l || (tr('P') + (i + 1)); }
const GS_HOUSE = 0, GS_LEAVING = 1, GS_ACTIVE = 2, GS_EYES = 3, GS_ENTER = 4;
const PAC_BONUS = 1600;
const VISION = 5.5; // raio de visão dos fantasmas (em casas)
const VISION_EAGLE = 10; // visão de águia: fantasma que comeu a fruta enxerga bem mais longe
const HIDE_MAX = 10; // segundos máximos escondido na casinha (versus)
const EAGLE_TIME = 15; // segundos que a visão de águia dura
const TALLY_TIME = 4.2;
const ROULETTE_TIME = 6.0; // roleta que sorteia o primeiro Comilão
const HANDOFF_TIME = 2.6; // animação de passar a vez (local/online) // tela de total depois de pegar o Comilão / passar de fase
const FRUITS = [
  { name: 'Cereja', pts: 100 }, { name: 'Morango', pts: 300 }, { name: 'Laranja', pts: 500 },
  { name: 'Maçã', pts: 700 }, { name: 'Uva', pts: 1000 }, { name: 'Melancia', pts: 2000 },
];

function wrapDx(dx, w) { if (dx > w / 2) dx -= w; else if (dx < -w / 2) dx += w; return dx; }

class Game {
  // cada fase tem a sua ambientação fixa
  get theme() { return this.maze ? this.maze.theme : 0; }
  constructor(cfg) {
    this.cfg = cfg;
    this.mode = cfg.mode || 'versus';
    this.target = cfg.target || 7000;
    this.phoneMode = !!cfg.phoneMode;
    this.online = !!cfg.online;
    this.players = cfg.players.map((p, i) => ({ i, kind: p.kind, score: 0, label: p.label || '' }));
    this.mazeOrder = cfg.mazeOrder || MAZE_DEFS.map((d, i) => i);
    this.round = 0;
    this.time = 0;
    this.events = [];
    this.inputs = [0, 0, 0, 0];
    this.ents = [0, 1, 2, 3].map(i => ({ i, x: 0, y: 0, dir: 0, next: 0, role: 'ghost', gs: GS_HOUSE, fright: false, timer: 0, slow: 0, ai: {} }));
    this.power = 0; this.powerMax = 1; this.combo = 0;
    this.fruit = null; this.fruitCount = 0;
    this.info = {};
    this.intel = { seen: null, seenT: -99, dot: null, dotT: -99 };
    this.level = 1; this.lives = 3; this.nextLife = 10000;
    this.modeTimer = 0; this.modeIdx = 0; this.scatter = true;
    this.loadMaze(this.mazeOrder[0]);
    // opção: bots nunca viram Comilão (precisa de pelo menos 2 humanos)
    this.noBotPac = this.mode === 'versus' && !!cfg.noBotPac && this.humans().length >= 2;
    if (this.mode === 'versus') {
      const pool = this.noBotPac ? this.humans() : this.present();
      this.pac = cfg.pacStart != null ? cfg.pacStart : pool[Math.floor(Math.random() * pool.length)];
      this.players[this.pac].score += PAC_BONUS;
      this.emit({ k: 'pacstart', p: this.pac });
    } else {
      this.pac = 0;
    }
    this.resetPositions();
    this.setPhase('ready', 2.4);
    this.emit({ k: 'start' });
    this.info.swapPrev = null;
    // versus: primeiro a roleta mostra quem foi sorteado; depois segue como uma troca normal
    if (this.mode === 'versus') this.setPhase('roulette', ROULETTE_TIME);
  }
  // fim da roleta: modo TV com humano espera o celular; senão, animação de passar a vez
  afterRoulette() {
    const next = this.pac;
    this.info.swapPrev = null;
    if (this.phoneMode && this.players[next].kind === 'human') { this.waitPhone(null, next); return; }
    this.info.swapTo = next;
    this.info.hdev = this.online || this.phoneMode ? 'monitor' : 'rotate';
    this.setPhase('handoff', HANDOFF_TIME);
  }

  humans() { return this.players.filter(p => p.kind === 'human').map(p => p.i); }
  // jogadores na partida (sem as vagas vazias do online sem bots)
  present() { return this.players.filter(p => p.kind !== 'none').map(p => p.i); }

  waitPhone(from, to) {
    this.info.swapFrom = from; this.info.swapTo = to;
    this.setPhase('swap', 0);
    this.emit({ k: 'swap', p: to, from });
  }

  // chamado quando a pessoa do celular aperta COMEÇAR
  go() {
    if (this.phase !== 'swap') return;
    this.info.swapTo = null;
    this.setPhase('ready', 3.0); // tempo para a animação dos círculos voltando para o lugar
    this.emit({ k: 'go', p: this.pac });
  }

  emit(ev) { this.events.push(ev); }
  setPhase(p, t) { this.phase = p; this.phaseTimer = t || 0; }

  loadMaze(idx) {
    this.mazeIndex = idx;
    this.maze = parseMaze(MAZE_DEFS[idx]);
    this.dots = this.maze.dots0.slice();
    this.remaining = this.maze.total;
    this.eaten = 0; this.fruitCount = 0; this.fruit = null;
    this.dotsRev = (this.dotsRev || 0) + 1;
    this.pacGraphPass = (t) => t === T_PATH;
    this.ghostGraphPass = (t) => t === T_PATH;
  }

  refillDots() {
    this.dots = this.maze.dots0.slice();
    this.remaining = this.maze.total;
    this.eaten = 0; this.fruitCount = 0; this.fruit = null;
    this.dotsRev = (this.dotsRev || 0) + 1;
  }

  // ---- velocidades (casas por segundo)
  speedScale() { return this.mode === 'classic' ? Math.min(1 + 0.05 * (this.level - 1), 1.3) : 1; }
  pacSpeed(e) { return 7.0 * this.speedScale() * (e.slow > 0 ? 0.86 : 1) * (this.power > 0 ? 1.08 : 1); }
  ghostSpeed(e) {
    const m = this.maze;
    if (e.gs === GS_EYES) return 15;
    if (e.gs === GS_HOUSE || e.gs === GS_LEAVING || e.gs === GS_ENTER) return this.mode === 'versus' ? 7 : 3.5;
    const ty = Math.round(e.y), tx = Math.round(e.x);
    const inTunnel = (tx <= 4 || tx >= m.w - 5) && m.tile(0, ty) === T_PATH;
    let s = (this.mode === 'classic' ? 6.6 : 6.85) * this.speedScale();
    // online sem bots: com menos fantasmas, eles ficam mais rápidos para equilibrar
    const nGhosts = this.present().length - 1;
    if (!e.fright && nGhosts < 3) s *= nGhosts <= 1 ? 1.2 : 1.1;
    if (e.fright) s = 4.1;
    if (inTunnel) s *= 0.55;
    return s;
  }
  frightTime() { return this.mode === 'classic' ? Math.max(6.5 - (this.level - 1) * 0.7, 1.5) : 7; }

  resetPositions() {
    const m = this.maze;
    let k = 0;
    const releases = this.mode === 'classic' ? [0.3, 3.5, 7.5] : [0.2, 1.0, 1.8];
    for (const e of this.ents) {
      e.dir = 0; e.next = 0; e.fright = false; e.slow = 0; e.ai = {}; e.eagle = false; e.hiding = false;
      if (this.players[e.i].kind === 'none') { e.role = 'off'; e.x = -50; e.y = -50; e.gs = GS_HOUSE; continue; }
      if (e.i === this.pac) {
        e.role = 'pac'; e.x = m.pac.x; e.y = m.pac.y; e.dir = 3; e.next = 3; e.gs = GS_ACTIVE;
      } else {
        e.role = 'ghost';
        e.homeX = m.door.x + (k - 1);
        e.x = e.homeX; e.y = m.houseY; e.gs = GS_HOUSE; e.timer = releases[k]; e.k = k;
        if (this.mode === 'versus') {
          // versus: como nos fliperamas, os fantasmas já começam fora da casinha, na fileira de cima da porta
          const sp = this.outsideSpot(k);
          e.x = sp.x; e.y = sp.y; e.gs = GS_ACTIVE; e.dir = 0; e.next = 0;
        }
        k++;
      }
    }
    this.power = 0; this.combo = 0; this.fruit = null;
    this.intel.seenT = -99; this.intel.dotT = -99;
    this.modeTimer = 0; this.modeIdx = 0; this.scatter = true;
    // pontos no começo da rodada (para a tela de total)
    this.roundStart = this.players.map(p => p.score);
  }

  // lugar de largada fora da casinha: meio, esquerda e direita da fileira acima da porta
  outsideSpot(k) {
    const m = this.maze, y = m.door.y - 1, off = [0, -3, 3][k] || 0;
    const ok = (x) => x > 0 && x < m.w - 1 && m.tile(x, y) === T_PATH;
    let x = m.door.x + off;
    for (let d = 0; d <= 6 && !ok(x); d++) {
      const a = m.door.x + off - Math.sign(off || 1) * d, b = m.door.x + off + Math.sign(off || 1) * d;
      if (ok(a)) { x = a; break; } if (ok(b)) { x = b; break; }
    }
    return ok(x) ? { x, y } : { x: m.door.x, y };
  }

  get pacEnt() { return this.ents[this.pac]; }

  // ------------------------------------------------------------------ loop
  update(dt) {
    this.time += dt;
    switch (this.phase) {
      case 'swap':
        this.idleGhosts(dt);
        break;
      case 'ready':
        this.phaseTimer -= dt;
        this.idleGhosts(dt);
        if (this.phaseTimer <= 0) this.setPhase('play');
        break;
      case 'play': this.step(dt); break;
      case 'freeze':
        this.phaseTimer -= dt;
        if (this.phaseTimer <= 0) this.setPhase('play');
        break;
      case 'caught':
        this.phaseTimer -= dt;
        if (this.phaseTimer <= 0) this.afterCatch();
        break;
      case 'cleared':
        this.phaseTimer -= dt;
        if (this.phaseTimer <= 0) {
          if (this.mode === 'versus') { if (!this.checkWin()) this.startTally('clear'); }
          else this.nextMaze();
        }
        break;
      case 'tally':
        this.phaseTimer -= dt;
        this.idleGhosts(dt);
        if (this.phaseTimer <= 0) { if (this.info.tk === 'clear') this.nextMaze(); else this.swapPac(); }
        break;
      case 'roulette':
        this.phaseTimer -= dt;
        this.idleGhosts(dt);
        if (this.phaseTimer <= 0) this.afterRoulette();
        break;
      case 'handoff':
        this.phaseTimer -= dt;
        this.idleGhosts(dt);
        if (this.phaseTimer <= 0) { this.info.swapTo = null; this.setPhase('ready', 3.0); }
        break;
      case 'gameover': break;
    }
  }

  idleGhosts(dt) {
    for (const e of this.ents) if (e.role === 'ghost' && e.gs === GS_HOUSE) e.y = this.maze.houseY + Math.sin(this.time * 6 + e.i) * 0.2;
  }

  step(dt) {
    const m = this.maze;
    // modos dispersar/perseguir do clássico
    if (this.mode === 'classic' && this.power <= 0) {
      const seq = [7, 20, 7, 20, 5, 20, 5, 1e9];
      this.modeTimer += dt;
      if (this.modeTimer >= seq[this.modeIdx]) {
        this.modeTimer = 0; this.modeIdx = Math.min(this.modeIdx + 1, seq.length - 1);
        this.scatter = this.modeIdx % 2 === 0;
        for (const g of this.ents) if (g.role === 'ghost' && g.gs === GS_ACTIVE) g.forceReverse = true;
      }
    }
    if (this.power > 0) {
      this.power -= dt;
      if (this.power <= 0) { this.power = 0; this.combo = 0; for (const g of this.ents) g.fright = false; }
    }
    if (this.fruit) { this.fruit.t -= dt; if (this.fruit.t <= 0) this.fruit = null; }
    // a visão de águia dura só alguns segundos
    for (const g of this.ents) if (g.eagle) { g.eagleT = (g.eagleT || EAGLE_TIME) - dt; if (g.eagleT <= 0) { g.eagle = false; g.eagleT = 0; } }

    const pac = this.pacEnt;
    // sub-passos para colisões precisas
    const sub = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / sub;
    for (let s = 0; s < sub && this.phase === 'play'; s++) {
      if (pac.slow > 0) pac.slow -= h;
      if (this.players[this.pac].kind === 'human' && this.inputs[this.pac]) pac.next = this.inputs[this.pac];
      this.moveEnt(pac, this.pacSpeed(pac) * h, (x, y) => m.tile(x, y) === T_PATH, (e, cx, cy) => {
        if (this.players[e.i].kind === 'bot') e.next = this.pacBot(e, cx, cy);
      });
      this.eatAt(pac);
      for (const g of this.ents) {
        if (g.role !== 'ghost') continue;
        this.updateGhost(g, h);
      }
      this.ghostFruit();
      this.updateIntel();
      this.collide();
      this.lateWinCheck();
    }
  }

  // movimento em grade com fila de direção (curva quando possível)
  moveEnt(e, dist, can, onCenter) {
    const m = this.maze;
    let guard = 0;
    while (dist > 1e-7 && guard++ < 12) {
      const cx = Math.round(e.x), cy = Math.round(e.y);
      const atC = Math.abs(e.x - cx) < 1e-4 && Math.abs(e.y - cy) < 1e-4;
      if (atC) {
        e.x = cx; e.y = cy;
        if (onCenter) onCenter(e, cx, cy);
        if (e.next && can(cx + DX[e.next], cy + DY[e.next])) e.dir = e.next;
        else if (!e.dir || !can(cx + DX[e.dir], cy + DY[e.dir])) { e.dir = 0; break; }
      } else if (e.next && e.next === OPP[e.dir] && this.canReverse(e)) {
        e.dir = e.next;
      }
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
  canReverse(e) {
    if (e.role === 'pac') return true;
    return this.players[e.i].kind === 'human' || e.gs === GS_EYES;
  }

  ghostCan(g) {
    const m = this.maze;
    return (x, y) => {
      const t = m.tile(x, y);
      if (t === T_WALL) return false;
      if (t === T_DOOR || t === T_HOUSE) return g.gs === GS_EYES;
      return true;
    };
  }

  updateGhost(g, h) {
    const m = this.maze;
    const sp = this.ghostSpeed(g) * h;
    if (g.gs === GS_HOUSE) {
      g.y = m.houseY + Math.sin(this.time * 6 + g.i) * 0.2;
      if (g.hiding) {
        // escondido na casinha: o Comilão não entra aqui. Sai apertando para cima (bot: quando o perigo passa)
        g.hideT += h;
        const human = this.players[g.i].kind === 'human';
        const out = human ? this.inputs[g.i] === 1 : (this.power <= 0 || g.hideT > 4);
        if (out || g.hideT >= HIDE_MAX) { g.hiding = false; g.gs = GS_LEAVING; }
        return;
      }
      g.timer -= h;
      if (g.timer <= 0) g.gs = GS_LEAVING;
      return;
    }
    if (g.gs === GS_LEAVING) {
      if (Math.abs(g.x - m.door.x) > 0.01) {
        g.x += Math.sign(m.door.x - g.x) * Math.min(sp, Math.abs(m.door.x - g.x));
        g.y += (m.houseY - g.y) * 0.2;
      } else {
        g.x = m.door.x; g.y -= sp;
        if (g.y <= m.door.y - 1) {
          g.y = m.door.y - 1; g.gs = GS_ACTIVE;
          g.dir = Math.random() < 0.5 ? 3 : 4; g.next = g.dir;
          if (this.players[g.i].kind === 'human' && this.inputs[g.i]) g.next = this.inputs[g.i];
        }
      }
      return;
    }
    if (g.gs === GS_ENTER) {
      const ty = m.houseY;
      if (g.y < ty - 0.01) { g.y = Math.min(ty, g.y + sp); g.x = m.door.x; }
      else if (Math.abs(g.x - g.homeX) > 0.01) g.x += Math.sign(g.homeX - g.x) * Math.min(sp, Math.abs(g.homeX - g.x));
      else if (g.hiding) { g.gs = GS_HOUSE; g.hideT = 0; } // continua assustado se a superbolinha ainda valer
      else { g.gs = GS_HOUSE; g.timer = this.mode === 'classic' ? 0.6 : 0.1; g.fright = false; } // versus: sai quase na hora
      return;
    }
    if (g.gs === GS_EYES) {
      this.moveEnt(g, sp, this.ghostCan(g), (e, cx, cy) => {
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
    // ativo
    const human = this.players[g.i].kind === 'human';
    if (human && this.inputs[g.i]) g.next = this.inputs[g.i];
    this.moveEnt(g, sp, this.ghostCan(g), (e, cx, cy) => {
      if (!human) e.next = this.mode === 'classic' ? this.classicGhost(e, cx, cy) : this.vsGhostBot(e, cx, cy);
      e.forceReverse = false;
    });
    if (g.forceReverse && !human && g.dir) { g.dir = OPP[g.dir]; g.next = g.dir; g.forceReverse = false; }
    // versus: em cima da porta, apertar para baixo esconde o fantasma na casinha (bot assustado também se esconde)
    if (this.mode === 'versus' && Math.abs(g.x - m.door.x) < 0.08 && Math.abs(g.y - (m.door.y - 1)) < 0.08) {
      const want = human ? this.inputs[g.i] === 2 : (g.fright && this.power > 2);
      if (want) { g.x = m.door.x; g.y = m.door.y - 1; g.hiding = true; g.hideT = 0; g.gs = GS_ENTER; g.dir = 0; g.next = 0; this.emit({ k: 'hide', p: g.i }); }
    }
  }

  eatAt(pac) {
    const m = this.maze;
    const tx = ((Math.round(pac.x) % m.w) + m.w) % m.w, ty = Math.round(pac.y);
    const i = ty * m.w + tx;
    const d = this.dots[i];
    const pl = this.players[this.pac];
    if (d) {
      this.dots[i] = 0; this.remaining--; this.eaten++; this.dotsRev++;
      pac.slow = 1 / 7;
      this.intel.dot = { x: tx, y: ty }; this.intel.dotT = this.time;
      if (d === 1) { this.addScore(this.pac, 10); this.emit({ k: 'dot' }); }
      else {
        this.addScore(this.pac, 50);
        this.power = this.powerMax = this.frightTime(); this.combo = 0;
        for (const g of this.ents) {
          if (g.role !== 'ghost' || g.gs === GS_EYES || g.gs === GS_ENTER) continue;
          g.fright = true;
          if (this.players[g.i].kind === 'bot' && g.gs === GS_ACTIVE && g.dir) g.forceReverse = true;
        }
        this.emit({ k: 'power' });
      }
      if ((this.eaten === 70 || this.eaten === 170) && !this.fruit) {
        const f = Math.min(this.mode === 'classic' ? this.level - 1 : this.round, FRUITS.length - 1);
        this.fruit = { x: m.pac.x, y: m.pac.y, type: f, t: 9.5 };
        this.emit({ k: 'fruitspawn', type: f });
      }
      if (this.remaining <= 0) {
        // passou de fase: o Comilão ganha 1600 de brinde
        this.addScore(this.pac, PAC_BONUS);
        this.setPhase('cleared', 2.6);
        this.emit({ k: 'clear', p: this.pac, pts: PAC_BONUS, x: pac.x, y: pac.y });
      }
    }
    if (this.fruit && Math.abs(pac.x - this.fruit.x) < 0.6 && Math.abs(pac.y - this.fruit.y) < 0.6) {
      const pts = FRUITS[this.fruit.type].pts;
      this.addScore(this.pac, pts);
      this.emit({ k: 'fruit', x: this.fruit.x, y: this.fruit.y, pts, p: this.pac });
      this.fruit = null;
    }
  }

  // no versus os fantasmas também comem a fruta: ganham os pontos e a visão de águia
  ghostFruit() {
    if (this.mode !== 'versus' || !this.fruit) return;
    const w = this.maze.w;
    for (const g of this.ents) {
      if (g.role !== 'ghost' || g.gs !== GS_ACTIVE) continue; // mesmo assustado o fantasma pode pegar a fruta
      if (Math.abs(wrapDx(g.x - this.fruit.x, w)) < 0.6 && Math.abs(g.y - this.fruit.y) < 0.6) {
        const pts = FRUITS[this.fruit.type].pts;
        this.addScore(g.i, pts);
        g.eagle = true; g.eagleT = EAGLE_TIME;
        this.emit({ k: 'gfruit', x: this.fruit.x, y: this.fruit.y, pts, p: g.i });
        this.fruit = null;
        return;
      }
    }
  }
  visionOf(g) { return g.eagle ? VISION_EAGLE : VISION; }

  addScore(p, n) {
    const pl = this.players[p];
    pl.score = Math.max(0, pl.score + n);
    if (this.mode === 'classic' && pl.score >= this.nextLife) {
      this.nextLife += 10000; this.lives++; this.emit({ k: 'life' });
    }
  }

  updateIntel() {
    const pac = this.pacEnt, w = this.maze.w;
    for (const g of this.ents) {
      if (g.role !== 'ghost' || g.gs !== GS_ACTIVE) continue;
      const dx = wrapDx(pac.x - g.x, w), dy = pac.y - g.y;
      const r = this.visionOf(g);
      if (dx * dx + dy * dy <= r * r) {
        this.intel.seen = { x: Math.round(pac.x), y: Math.round(pac.y), dir: pac.dir };
        this.intel.seenT = this.time;
      }
    }
  }

  collide() {
    const pac = this.pacEnt, w = this.maze.w;
    for (const g of this.ents) {
      if (g.role !== 'ghost' || g.gs !== GS_ACTIVE) continue;
      const dx = wrapDx(pac.x - g.x, w), dy = pac.y - g.y;
      if (dx * dx + dy * dy > 0.62 * 0.62) continue;
      if (g.fright) {
        const pts = Math.min(200 << this.combo, 1600);
        this.combo++;
        this.addScore(this.pac, pts);
        g.fright = false; g.gs = GS_EYES;
        this.emit({ k: 'eatghost', x: g.x, y: g.y, pts, p: this.pac, g: g.i });
        this.setPhase('freeze', 0.45);
        return;
      } else {
        this.info.catcher = g.i;
        this.info.prevPac = this.pac;
        let newPac = g.i, drawn = false;
        // bot pegou e a opção está ligada: sorteia um jogador humano que era fantasma
        if (this.noBotPac && this.players[g.i].kind === 'bot') {
          const pool = this.humans().filter(i => i !== this.pac);
          if (pool.length) { newPac = pool[Math.floor(Math.random() * pool.length)]; drawn = true; }
        }
        this.info.newPac = newPac; this.info.drawn = drawn;
        if (this.mode === 'versus') {
          const give = Math.min(PAC_BONUS, this.players[this.pac].score);
          this.players[this.pac].score -= give;
          this.players[newPac].score += PAC_BONUS;
          this.emit({ k: 'caught', p: this.pac, by: g.i, to: newPac, drawn, x: pac.x, y: pac.y, pts: PAC_BONUS });
        } else {
          this.emit({ k: 'caught', p: this.pac, by: g.i, to: g.i, x: pac.x, y: pac.y });
        }
        this.info.caughtDur = drawn ? 3.4 : 1.8;
        this.setPhase('caught', this.info.caughtDur);
        return;
      }
    }
  }

  // tela de total: mostra o que cada um ganhou na rodada
  startTally(kind) {
    this.info.tk = kind;
    this.info.gain = this.players.map((p, i) => p.score - (this.roundStart ? this.roundStart[i] : 0));
    this.setPhase('tally', TALLY_TIME);
    this.emit({ k: 'tally' });
  }

  afterCatch() {
    if (this.mode === 'versus') {
      if (this.checkWin()) return;
      this.startTally('caught');
    } else {
      this.lives--;
      if (this.lives <= 0) { this.setPhase('gameover'); this.info.winner = null; this.emit({ k: 'gameover' }); return; }
      this.resetPositions();
      this.setPhase('ready', 2.0);
    }
  }

  swapPac() {
    {
      const prev = this.pac, next = this.info.newPac != null ? this.info.newPac : this.info.catcher;
      this.pac = next;
      // como no Versus original: quando o Comilão é pego, o labirinto volta cheio
      this.refillDots();
      this.resetPositions();
      this.info.drawn = false;
      this.info.swapPrev = prev;
      if (this.phoneMode && this.players[next].kind === 'human') this.waitPhone(this.players[prev].kind === 'human' ? prev : null, next);
      else {
        // animação de passar a vez: no local o celular vira a tela do Comilão; no online (e na TV com bot) um monitor sai de cena
        this.info.swapTo = next;
        this.info.hdev = this.online || this.phoneMode ? 'monitor' : 'rotate';
        this.setPhase('handoff', HANDOFF_TIME);
        this.emit({ k: 'newpac', p: next, from: prev });
      }
    }
  }

  checkWin() {
    if (this.mode !== 'versus') return false;
    let best = -1, bs = -1;
    this.players.forEach((p, i) => { if (p.score >= this.target && p.score > bs) { bs = p.score; best = i; } });
    if (best >= 0) {
      this.info.winner = best;
      this.setPhase('gameover');
      this.emit({ k: 'gameover', p: best });
      return true;
    }
    return false;
  }

  nextMaze() {
    this.round++;
    if (this.mode === 'classic') this.level++;
    if (this.checkWin()) return;
    this.loadMaze(this.mazeOrder[this.round % this.mazeOrder.length]);
    this.resetPositions();
    this.setPhase('ready', 2.2);
    this.emit({ k: 'start' });
  }

  // vitória por pontos durante o jogo (ao comer coisas)
  lateWinCheck() {
    if (this.mode === 'versus' && this.phase !== 'gameover' && this.phase !== 'caught') {
      if (this.players.some(p => p.score >= this.target)) this.checkWin();
    }
  }

  // ------------------------------------------------------------------ IA
  options(e, cx, cy, can, allowReverse) {
    const out = [];
    for (let k = 1; k <= 4; k++) {
      if (!allowReverse && k === OPP[e.dir] && e.dir) continue;
      if (can(cx + DX[k], cy + DY[k])) out.push(k);
    }
    if (!out.length && e.dir && can(cx + DX[OPP[e.dir]], cy + DY[OPP[e.dir]])) out.push(OPP[e.dir]);
    return out;
  }

  pickByDist(opts, cx, cy, distMap, maximize) {
    const m = this.maze;
    let best = opts[0], bv = maximize ? -1e9 : 1e9;
    for (const k of opts) {
      let d = distMap[m.idx(cx + DX[k], cy + DY[k])];
      if (d < 0) d = 999;
      if (maximize ? d > bv : d < bv) { bv = d; best = k; }
    }
    return best;
  }

  fleeDir(e, cx, cy, opts) {
    const pac = this.pacEnt, m = this.maze;
    let best = opts[0], bv = -1e9;
    for (const k of opts) {
      const dx = wrapDx(pac.x - (cx + DX[k]), m.w), dy = pac.y - (cy + DY[k]);
      const v = dx * dx + dy * dy + Math.random() * 3;
      if (v > bv) { bv = v; best = k; }
    }
    return best;
  }

  classicGhost(e, cx, cy) {
    const m = this.maze, can = this.ghostCan(e);
    const opts = this.options(e, cx, cy, can, false);
    if (!opts.length) return 0;
    if (e.fright) return opts[Math.floor(Math.random() * opts.length)];
    const pac = this.pacEnt;
    let tx, ty;
    const corners = [{ x: m.w - 2, y: -2 }, { x: 1, y: -2 }, { x: 0, y: m.h + 1 }];
    if (this.scatter) { tx = corners[e.k].x; ty = corners[e.k].y; }
    else if (e.k === 0) { tx = pac.x; ty = pac.y; }
    else if (e.k === 1) { tx = pac.x + DX[pac.dir] * 4; ty = pac.y + DY[pac.dir] * 4; }
    else {
      const dx = pac.x - cx, dy = pac.y - cy;
      if (dx * dx + dy * dy > 64) { tx = pac.x; ty = pac.y; } else { tx = corners[2].x; ty = corners[2].y; }
    }
    let best = opts[0], bd = 1e9;
    for (const k of opts) {
      const dx = cx + DX[k] - tx, dy = cy + DY[k] - ty;
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  }

  // fantasma-bot do versus: só sabe o que os fantasmas enxergam + bolinhas sumindo (radar)
  vsGhostBot(e, cx, cy) {
    const m = this.maze, can = this.ghostCan(e);
    const opts = this.options(e, cx, cy, can, false);
    if (!opts.length) return 0;
    if (opts.length === 1) return opts[0];
    if (e.fright) return this.fleeDir(e, cx, cy, opts);
    if (Math.random() < 0.06) return opts[Math.floor(Math.random() * opts.length)];
    const I = this.intel, t = this.time;
    let target = null;
    if (t - I.seenT < 0.3 && I.seen) {
      const p = I.seen;
      if (e.k === 0) target = p;
      else if (e.k === 1) target = { x: p.x + DX[p.dir] * 4, y: p.y + DY[p.dir] * 4 };
      else target = { x: p.x - DX[p.dir] * 3, y: p.y - DY[p.dir] * 3 };
      // se o alvo estiver em parede, usa o próprio comilão
      if (m.tile(Math.round(target.x), Math.round(target.y)) !== T_PATH) target = p;
      const dx = wrapDx(p.x - cx, m.w), dy = p.y - cy;
      if (dx * dx + dy * dy < 9) target = p;
    } else if (t - I.seenT < 4 && I.seen) {
      target = I.seen;
    } else if (this.fruit && !e.eagle && e.k !== 0) {
      target = this.fruit;
    } else if (I.dot && t - I.dotT < 6) {
      target = I.dot;
      if (e.k === 1) target = { x: m.w - 1 - I.dot.x, y: I.dot.y };
    } else {
      if (!e.ai.wander || (cx === e.ai.wander.x && cy === e.ai.wander.y) || t > e.ai.wanderT) {
        e.ai.wander = this.randomPath(); e.ai.wanderT = t + 7;
      }
      target = e.ai.wander;
    }
    const key = Math.round(target.x) + ',' + Math.round(target.y);
    if (e.ai.mapKey !== key) {
      e.ai.map = bfs(m, [{ x: Math.round(target.x), y: Math.round(target.y) }], (tt) => tt === T_PATH);
      e.ai.mapKey = key;
    }
    return this.pickByDist(opts, cx, cy, e.ai.map, false);
  }

  randomPath() {
    const m = this.maze;
    for (let n = 0; n < 200; n++) {
      const x = Math.floor(Math.random() * m.w), y = Math.floor(Math.random() * m.h);
      if (m.tile(x, y) === T_PATH && x > 0 && x < m.w - 1) return { x, y };
    }
    return { x: m.pac.x, y: m.pac.y };
  }

  // comilão-bot: vê o mapa inteiro
  pacBot(e, cx, cy) {
    const m = this.maze;
    const can = (x, y) => m.tile(x, y) === T_PATH;
    const opts = this.options(e, cx, cy, can, true);
    if (!opts.length) return 0;
    const pass = (t) => t === T_PATH;
    const dotSrc = [], powSrc = [];
    for (let i = 0; i < this.dots.length; i++) {
      if (!this.dots[i]) continue;
      const p = { x: i % m.w, y: (i / m.w) | 0 };
      dotSrc.push(p); if (this.dots[i] === 2) powSrc.push(p);
    }
    if (this.fruit) dotSrc.push({ x: this.fruit.x, y: this.fruit.y });
    const danger = [], scared = [];
    for (const g of this.ents) {
      if (g.role !== 'ghost') continue;
      if (g.gs === GS_ACTIVE && !g.fright) danger.push(g);
      else if (g.gs === GS_ACTIVE && g.fright) scared.push(g);
      else if (g.gs === GS_LEAVING) danger.push({ x: m.door.x, y: m.door.y - 1 });
    }
    const dotD = dotSrc.length ? bfs(m, dotSrc, pass) : null;
    const gD = danger.length ? bfs(m, danger, pass) : null;
    const pD = powSrc.length ? bfs(m, powSrc, pass) : null;
    const fD = scared.length && this.power > 1.2 ? bfs(m, scared, pass) : null;
    const here = m.idx(cx, cy);
    const gHere = gD ? (gD[here] < 0 ? 99 : gD[here]) : 99;
    let best = opts[0], bv = -1e9;
    for (const k of opts) {
      const n = m.idx(cx + DX[k], cy + DY[k]);
      let s = 0;
      if (dotD) s -= (dotD[n] < 0 ? 60 : dotD[n]);
      const g = gD ? (gD[n] < 0 ? 99 : gD[n]) : 99;
      if (g <= 1) s -= 600; else if (g <= 3) s -= (4 - g) * 45; else if (g <= 6) s -= (7 - g) * 5;
      if (g < gHere) s -= 8;
      if (pD && gHere <= 7 && pD[n] >= 0 && pD[here] >= 0) s += (pD[here] - pD[n]) * 14;
      if (fD && fD[n] >= 0 && fD[here] >= 0 && fD[here] < 14) s += (fD[here] - fD[n]) * 25;
      // fuga: quanto do labirinto o comilão alcança antes dos fantasmas indo por aqui?
      // (evita entrar ou ficar preso em becos e anéis com uma saída só)
      if (gD && gHere <= 6) {
        const pd = bfs(m, [{ x: cx + DX[k], y: cy + DY[k] }], (t, x, y) => t === T_PATH && !(x === ((cx % m.w) + m.w) % m.w && y === cy));
        let area = 0;
        for (let i = 0; i < pd.length; i++) if (pd[i] >= 0 && (gD[i] < 0 || pd[i] + 1 < gD[i])) area++;
        s += Math.min(area, 12) * 0.5;
        if (area < 8) s -= 120;
      }
      if (k === OPP[e.dir]) s -= 2.5;
      s += Math.random() * 1.2;
      if (s > bv) { bv = s; best = k; }
    }
    return best;
  }
}
