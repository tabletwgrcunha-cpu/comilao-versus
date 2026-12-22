// Coletânea: jogos de arcade para 1 ou 2 jogadores cooperando (cada um é um Comilão).
//
// COMILÃO CLÁSSICO — labirinto fixo original, 4 fantasmas com personalidades,
//   níveis infinitos (só a velocidade, o tempo da superbolinha e a cor mudam).
//   Quando alguém morre, todos voltam ao começo da fase; só quem morreu perde a vida.
//   Pixel art 8-bit ou 32 bits. Sem créditos.
// COMILÃO REMIX — 15 rounds com labirintos diferentes, 5º fantasma dourado (sempre
//   comestível; comer ele assusta todos), fusão em MEGAFANTASMA, chefão no round 15
//   e final. Quem morre renasce e o jogo segue. Cada fantasma comido e cada conquista
//   dão créditos; um crédito continua a partida depois do game over.
//   Gráficos moderno, 8-bit ou 32 bits.
const Arcade = (() => {
  // ------------------------------------------------------------------ labirintos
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
  // arena do chefão: aberta, com pilares (o Rei Fantasma voa por cima das paredes)
  const ARENA_HALF = [
    '##############',
    '#o            ',
    '# ##  ###  ## ',
    '# ##  ###  ## ',
    '#             ',
    '#   #     #   ',
    '#   #     #   ',
    '#             ',
    '# ##   ###    ',
    '#             ',
    '#          ##-',
    '#  ##      #GG',
    '#  ##      #GG',
    '#          ###',
    '#            P',
    '#             ',
    '# ##  ###  ## ',
    '# ##  ###  ## ',
    '#             ',
    '#   #     #   ',
    '#   #     #   ',
    '#             ',
    '# ##  ###  ## ',
    '#             ',
    '#o            ',
    '##############',
  ];
  const mirror = (half) => half.map(s => s + s.slice(0, 13).split('').reverse().join(''));
  // Remix: labirinto de cada round (número = fase do Versus; 'c' = o do Clássico)
  const REMIX_ROUNDS = [0, 1, 2, 3, 4, 5, 'c', 0, 1, 2, 3, 4, 5, 'c', 'boss'];
  const LAST_ROUND = 15;

  // personalidades: 0 perseguidor, 1 emboscador (4 casas à frente), 2 flanqueador, 3 tímido
  const DEF_GHOSTS = ['#ff3b3b', '#ff79d6', '#3b8bff', '#ff9f1c'];
  const DEF_EATERS = ['#3bd16f', '#2fe0e0'];
  // Comilona: ela (laço) e o Comilãozinho (boné), labirintos próprios que mudam com as fases
  const DEF_LADY = ['#ff8ab8', '#3bd1ff'];
  const LADY_CORE = ['.###.#.##', '.#...#.##', '.#.##....', '...##.##-', '.#.##.#GG', '.#....#GG', '.#.##.###', '.#.##...P', '.#.##.###']; // linhas 7..15, colunas 5..13
  const ladyBuild = (top, mid, bot) => top.concat(mid.map((r, i) => r + LADY_CORE[i]), bot);
  const LADY_TOPB = ['##############', '#.....#.......', '#o###.#.#####.', '#.###.#.#####.', '..............', '###.#.#.###.##', '#...#.....#...'];
  const LADY_TOPC = ['##############', '#........#....', '#.##.###.#.##.', '#o##.###.#.##.', '#.............', '#.##.#.##.#.##', '#.........#...'];
  const LADY_HALVES = [
    ladyBuild(['##############', '#......#......', '#o####.#.####.', '#.####.#.####.', '#.............', '#.###.#.###.##', '#.........#...'],
      ['#.###', '#.###', '.....', '###.#', '###.#', '.....', '###.#', '#...#', '#.#.#'],
      ['#o..........##', '#.###.#.###.##', '#.........#...', '###.###.#.#.##', '#.....#...#...', '#.###.#.#.#.##', '#o..#...#...##', '#.#.#.#####.##', '#.............', '##############']),
    ladyBuild(LADY_TOPB, ['#.###', '#...#', '###.#', '#....', '#.#.#', '#.#..', '#.#.#', '#...#', '###.#'],
      ['#...........##', '#.###.###.#.##', '#.###.###.#.##'].concat(LADY_TOPB.slice().reverse())),
    ladyBuild(LADY_TOPC, ['#.#.#', '#.#.#', '..#..', '#.###', '#.###', '.....', '###.#', '#...#', '#.#.#'],
      ['#...........##', '#.#.#.#.#.#.##', '#.#.#.#.#.#.##'].concat(LADY_TOPC.slice().reverse())),
  ];
  // [labirinto, parede, fundo da parede, bolinha] por grupo de fases
  const LADY_SETS = [
    [0, '#ff5fa2', '#3a0a26', '#ffd6e8'], [1, '#3bd1ff', '#06263a', '#fff1a8'], [2, '#ff9a3b', '#3a1806', '#e8f4ff'],
    [1, '#b56bff', '#1e0a3a', '#c8ffd8'], [2, '#4dff8a', '#0a3a1a', '#ffd0a0'],
  ];
  const ladySet = (n) => n <= 2 ? 0 : n <= 5 ? 1 : n <= 9 ? 2 : 3 + (Math.floor((n - 10) / 4) % 2);
  const LADY_CUTS = { 2: 1, 5: 2, 9: 3 }; // cenas entre as fases (depois do nível)
  const GOLD = '#ffd23b', BOSS = '#b04dff';
  // Comilão Mania: dois fantasmas novos e cenários próprios
  const MANIA_EXTRA = ['#a45bff', '#b6ff3b']; // Saltador (pula) e Veloz (corre nas retas)
  const MANIA_MAZES = [0, 'c', 1, 2, 3, 4, 5];
  const MANIA_THEMES = [
    { id: 'candy', bg: ['#3a1440', '#14061a'], floor: ['#4a2050', '#421c48'], blocks: ['#ff8fc8', '#ffd9a8', '#9ef0d0'], dot: '#fff4c8', music: 'stage0' },
    { id: 'garden', bg: ['#123a1e', '#06140b'], floor: ['#2a5a30', '#24522a'], blocks: ['#3fae4a', '#2e8f3a', '#86d65e'], dot: '#ffe9a8', music: 'stage1' },
    { id: 'ice', bg: ['#123050', '#04101c'], floor: ['#284c70', '#234468'], blocks: ['#c8ecff', '#8fd0ff', '#eefaff'], dot: '#ffffff', music: 'stage2' },
    { id: 'oasis', bg: ['#4a2e10', '#1c1006'], floor: ['#8a6a38', '#806232'], blocks: ['#e8b860', '#d49a48', '#f4d892'], dot: '#fff3c0', music: 'stage5' },
    { id: 'neon', bg: ['#140a36', '#000000'], floor: ['#1c1240', '#180f38'], blocks: ['#ff3bd4', '#3bd8ff', '#b04dff'], dot: '#ffffff', music: 'stage3' },
    { id: 'volcano', bg: ['#3a0c02', '#100300'], floor: ['#4a1a0c', '#42160a'], blocks: ['#ff6a2a', '#c43a1a', '#ffb02e'], dot: '#ffe0a0', music: 'stage4' },
    { id: 'clouds', bg: ['#5a7ac0', '#22336a'], floor: ['#6a88c8', '#6280c0'], blocks: ['#ffffff', '#e4ecff', '#ffe4f2'], dot: '#ffd23b', music: 'stage2' },
  ];
  const JUMP_V = 7.6, GRAV = 24; // pulo: sobe ~1,2 casa e fica uns 0,6 s no ar
  const MODES = [7, 20, 7, 20, 5, 20, 5, 1e9]; // dispersar / perseguir alternados
  const GHOST_PTS = [200, 400, 800, 1600];

  // conquistas do Remix (uma vez só, guardadas no aparelho) e os créditos que dão
  const ACH = [
    { id: 'firstBite', cr: 1, n: ['First Bite', 'Primeira Mordida'], d: ['Eat a ghost', 'Coma um fantasma'] },
    { id: 'gold', cr: 1, n: ['Gold Hunter', 'Caçador Dourado'], d: ['Eat the golden ghost', 'Coma o fantasma dourado'] },
    { id: 'mega', cr: 2, n: ['Giant Slayer', 'Gigante Abatido'], d: ['Eat a mega ghost', 'Coma um megafantasma'] },
    { id: 'combo4', cr: 1, n: ['Full Combo', 'Combo Total'], d: ['Eat 4 ghosts with one super pellet', 'Coma 4 fantasmas com uma superbolinha'] },
    { id: 'perfect', cr: 1, n: ['Not a Scratch', 'Sem Arranhão'], d: ['Clear a round with no deaths', 'Passe um round sem ninguém morrer'] },
    { id: 'duo', cr: 1, n: ['Dynamic Duo', 'Dupla Dinâmica'], d: ['Clear a round with 2 players', 'Passe um round com 2 jogadores'] },
    { id: 'fruits10', cr: 1, n: ['Fruit Basket', 'Fruteira'], d: ['Eat 10 fruits (total)', 'Coma 10 frutas (no total)'] },
    { id: 'half', cr: 2, n: ['Halfway There', 'Metade do Caminho'], d: ['Reach round 8', 'Chegue ao round 8'] },
    { id: 'score100k', cr: 2, n: ['Big Score', 'Pontuação Gorda'], d: ['Score 100,000 in one game', 'Faça 100.000 pontos numa partida'] },
    { id: 'dots5k', cr: 2, n: ['Bottomless', 'Saco sem Fundo'], d: ['Eat 5,000 dots (total)', 'Coma 5.000 bolinhas (no total)'] },
    { id: 'boss', cr: 3, n: ['Kingslayer', 'Rei Derrubado'], d: ['Defeat the Ghost King', 'Derrote o Rei Fantasma'] },
    { id: 'noCont', cr: 3, n: ['One Go', 'De Primeira'], d: ['Beat the game without continuing', 'Zere o jogo sem continuar'] },
  ];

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
  const L = () => (typeof I18N !== 'undefined' && I18N.lang === 'pt') ? 1 : 0;

  // ------------------------------------------------------------------ créditos e conquistas
  let credits = store.get('cv-remix-credits', 3);
  let achDone = store.get('cv-remix-ach', []);
  let stats = store.get('cv-remix-stats', { fruits: 0, dots: 0 });
  function addCredits(n) { credits += n; store.set('cv-remix-credits', credits); }
  function unlock(id) {
    if (!A || A.game !== 'remix' || achDone.includes(id)) return;
    const a = ACH.find(x => x.id === id); if (!a) return;
    achDone.push(id); store.set('cv-remix-ach', achDone);
    addCredits(a.cr);
    A.banners.push({ text: a.n[L()], cr: a.cr, t: 3.2 });
    Sfx.life();
  }

  let A = null; // estado da partida
  let canvas = null, ctx = null, low = null, lowG = null;
  let onOver = null;
  const remix = () => A.game === 'remix';
  const mania = () => A.game === 'mania';
  const lady = () => A.game === 'lady';
  const bossRound = () => remix() && A.level === LAST_ROUND;

  // ------------------------------------------------------------------ partida
  function start(cfg) {
    const game = ['remix', 'mania', 'lady'].includes(cfg.game) ? cfg.game : 'classic';
    let style = cfg.style;
    if (game === 'mania') { if (style !== 'gba3d') style = 'normal'; } // Mania: moderno ou 32 bits 3D
    else if (!['normal', 'pixel', 'gba'].includes(style) || ((game === 'classic' || game === 'lady') && style === 'normal')) style = game === 'classic' ? 'pixel' : 'gba';
    A = {
      game, style,
      players: cfg.players.map((p, i) => ({ color: p.color || (game === 'lady' ? DEF_LADY : DEF_EATERS)[i], dev: p.dev, score: 0, lives: 3, nextLife: 10000, variant: p.skin != null ? (p.skin || null) : game === 'lady' ? (i ? 'kid' : 'lady') : null })),
      ghostCols: (cfg.ghosts || DEF_GHOSTS).slice(0, 4),
      level: cfg.round && game === 'remix' ? Math.max(1, Math.min(LAST_ROUND, cfg.round)) : 1,
      time: 0, outNote: -1, continues: 0, banners: [], crEarned: 0,
      phase: 'ready', phaseT: 4.2, freeze: 0, fx: [], hi: store.get('cv-hi-' + game, 0),
      overSent: false, ended: false,
      // Clássico com 2 jogadores: por turnos, como no fliperama (cada um com o seu labirinto)
      turns: game === 'classic' && cfg.players.length > 1, cur: 0, turnNote: -1,
    };
    loadLevel(true);
    Sfx.start();
  }
  function stop() { A = null; Sfx.stopSiren(); }

  function loadLevel(first) {
    const n = A.level;
    for (const p of A.players || []) p.deathPos = null;
    let def;
    if (remix()) {
      const r = REMIX_ROUNDS[(n - 1) % REMIX_ROUNDS.length];
      if (r === 'boss') def = { name: 'Arena', wall: '#c03bff', wallDark: '#2a0a3d', dot: '#ffe9c7', rows: mirror(ARENA_HALF), music: 'stage3' };
      else if (r === 'c') def = { name: 'Classic', wall: hsl2hex((150 + 40 * n) % 360, 80, 60), wallDark: '#0a1430', dot: '#ffcfb0', rows: mirror(CLASSIC_HALF), music: 'stage0' };
      else { const d = MAZE_DEFS[r]; def = { name: d.name, wall: d.wall, wallDark: d.wallDark, dot: d.dot, rows: d.rows, music: d.music }; }
      A.mazeKey = 'rx' + n;
    } else if (mania()) {
      const r = MANIA_MAZES[(n - 1) % MANIA_MAZES.length];
      const th = A.theme = MANIA_THEMES[(n - 1) % MANIA_THEMES.length];
      const rows = r === 'c' ? mirror(CLASSIC_HALF) : MAZE_DEFS[r].rows;
      def = { name: th.id, wall: th.blocks[0], wallDark: th.floor[0], dot: th.dot, rows, music: th.music };
      A.mazeKey = 'mn' + n;
    } else if (lady()) {
      const st = LADY_SETS[ladySet(n)];
      def = { name: 'Lady', wall: st[1], wallDark: st[2], dot: st[3], rows: mirror(LADY_HALVES[st[0]]), music: null };
      A.mazeKey = 'ld' + ladySet(n);
    } else {
      const hue = (225 + 30 * (n - 1)) % 360;
      def = { name: 'Classic', wall: hsl2hex(hue, 85, 62), wallDark: hsl2hex(hue, 70, 14), dot: '#ffcfb0', rows: mirror(CLASSIC_HALF), music: null };
      A.mazeKey = 'cl' + hue;
    }
    def.theme = 0;
    A.maze = parseMaze(def);
    A.dots = A.maze.dots0.slice();
    A.remaining = A.maze.total; A.eatenDots = 0;
    A.roundDeaths = 0;
    A.pelletRespawn = [];
    A.boss = bossRound() ? { x: A.maze.door.x, y: 5, hp: A.players.length > 1 ? 10 : 8, max: A.players.length > 1 ? 10 : 8, inv: 0, fright: false, immune: false, dead: false } : null;
    if (!first) { A.phase = 'ready'; A.phaseT = bossRound() ? 3.5 : 2.2; }
    resetPositions();
    if (remix() && n === 8) unlock('half');
  }
  function startPos(i) {
    const m = A.maze, n = A.players.length;
    let x = n === 1 ? m.pac.x : m.pac.x + (i ? 1 : -1);
    if (m.tile(x, m.pac.y) !== T_PATH) x = m.pac.x;
    return { x, y: m.pac.y };
  }
  function resetPositions() {
    const m = A.maze;
    // cada jogador tem as suas vidas; quem ficou sem vidas não volta para o labirinto
    A.eaters = A.players.map((p, i) => {
      const s = A.turns ? { x: m.pac.x, y: m.pac.y } : startPos(i);
      return { x: s.x, y: s.y, z: 0, vz: 0, jp: true, dir: 0, next: 0, face: i ? 4 : 3, p: i, alive: true, deadT: 0, inv: 0 };
    }).filter(e => A.players[e.p].lives > 0 && (!A.turns || e.p === A.cur));
    const rel = [0, 1.5, 4, 7].map(t => t * Math.max(0.3, 1 - (A.level - 1) * 0.08));
    let cols = A.ghostCols;
    if (bossRound()) cols = cols.slice(0, 2); // no chefão só 2 ajudantes
    A.ghosts = cols.map((c, k) => {
      const g = { k, gold: false, x: m.door.x + (k === 0 ? 0 : k - 2), y: k === 0 ? m.door.y - 1 : m.houseY, dir: 3, next: 3, gs: k === 0 ? GS_ACTIVE : GS_HOUSE, timer: rel[k] + (bossRound() ? 3 : 0), fright: false, rev: false, eatenT: 0, mega: 0 };
      g.homeX = k === 0 ? m.door.x : g.x;
      g.z = 0; g.vz = 0;
      return g;
    });
    // Mania: Saltador (a partir da fase 2) e Veloz (a partir da fase 3)
    if (mania()) {
      MANIA_EXTRA.forEach((c, j) => {
        if (A.level < 2 + j) return;
        const x = m.door.x + (j ? 1 : -1);
        A.ghosts.push({ k: 4 + j, gold: false, x, y: m.houseY, homeX: x, dir: 3, next: 3, gs: GS_HOUSE, timer: (5 + j * 3) * Math.max(0.4, 1 - (A.level - 1) * 0.06), fright: false, rev: false, eatenT: 0, mega: 0, z: 0, vz: 0, jcd: 2, color: c });
      });
    }
    // Remix: 5º fantasma dourado, sempre comestível
    if (remix() && !bossRound()) {
      A.ghosts.push({ k: 4, gold: true, x: m.door.x, y: m.houseY, homeX: m.door.x, dir: 4, next: 4, gs: GS_HOUSE, timer: 8, fright: true, rev: false, eatenT: 0, mega: 0, merged: false, seek: false });
    }
    A.power = 0; A.combo = 0; A.fruit = null;
    // superbolinha bônus que aparece de vez em quando no meio do mapa (Remix e Mania)
    A.bonus = null; A.bonusCD = 18 + Math.random() * 10;
    A.megaCD = remix() && A.level >= 3 ? 14 : 1e9;
    A.modeIdx = 0; A.modeT = MODES[0] * Math.max(0.45, 1 - (A.level - 1) * 0.05) * (lady() ? 0.6 : 1); A.scatter = true;
  }

  // velocidades (casas por segundo)
  const lvScale = () => Math.min(1 + 0.04 * (A.level - 1), 1.34);
  // Mania: tudo um pouco mais lento, para dar tempo de reagir com a visão de perto
  const MANIA_SPEED = 0.8;
  const eaterSpeed = () => 7.2 * Math.min(1 + 0.02 * (A.level - 1), 1.12) * (A.power > 0 ? 1.06 : 1) * (mania() ? MANIA_SPEED : 1);
  function ghostSpeed(g) { return ghostSpeed0(g) * (mania() ? MANIA_SPEED : 1); }
  function ghostSpeed0(g) {
    const m = A.maze;
    if (g.gs === GS_EYES) return 14;
    if (g.gs !== GS_ACTIVE) return 3.2;
    const ty = Math.round(g.y), tx = Math.round(g.x);
    const tunnel = (tx <= 4 || tx >= m.w - 5) && m.tile(0, ty) === T_PATH;
    let s = g.gold ? 5.4 * lvScale() : g.fright ? 4.0 : 6.6 * lvScale();
    if (g.mega > 0 && !g.fright) s *= 1.1;
    if (g.k === 5 && !g.fright) s *= 1.16; // Veloz
    if (lady() && !g.fright) { s *= 1.04; if (g.k === 0 && A.remaining < 40) s *= 1.1; } // Comilona: um pouco mais rápidos; o vermelho acelera no fim
    if (tunnel) s *= 0.5;
    return s;
  }
  // no Mania o jogo é mais lento, então o susto dura mais na mesma proporção
  const frightTime = () => remix() ? Math.max(2, 7 - 0.35 * (A.level - 1)) : Math.max(0.8, 6.5 - 0.5 * (A.level - 1)) / (mania() ? MANIA_SPEED : 1);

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
  const liveEaters = () => A.eaters.filter(e => e.alive);
  function nearestEater(x, y) {
    let best = null, bd = 1e9;
    for (const e of liveEaters()) {
      const dx = wrapDx(e.x - x, A.maze.w), dy = e.y - y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  function ghostOpts(g, cx, cy) {
    const m = A.maze, can = ghostCan(g), opts = [];
    for (let k = 1; k <= 4; k++) {
      if (g.dir && k === OPP[g.dir]) continue;
      if (k === 1 && cy === m.door.y - 1 && Math.abs(cx - m.door.x) <= 2 && !g.fright) continue; // não sobe logo acima da casa
      if (can(cx + DX[k], cy + DY[k])) opts.push(k);
    }
    return opts;
  }
  function towards(opts, cx, cy, tx, ty, far) {
    let best = opts[0], bd = far ? -1e9 : 1e9;
    for (const k of opts) {
      const dx = wrapDx(cx + DX[k] - tx, A.maze.w), dy = cy + DY[k] - ty, d = dx * dx + dy * dy + (far ? Math.random() * 4 : 0);
      if (far ? d > bd : d < bd) { bd = d; best = k; }
    }
    return best;
  }
  // Comilona: IA aprimorada. Os fantasmas seguem o caminho mais curto de verdade (BFS) até o alvo,
  // dividem-se entre os dois jogadores e fecham as rotas de fuga.
  function bfsTowards(opts, cx, cy, tx, ty) {
    const m = A.maze;
    tx = ((Math.round(tx) % m.w) + m.w) % m.w; ty = Math.max(0, Math.min(m.h - 1, Math.round(ty)));
    if (A.bfsT !== A.time) { A.bfsT = A.time; A.bfsC = {}; }
    const key = tx + ',' + ty;
    const dist = A.bfsC[key] || (A.bfsC[key] = bfs(m, [{ x: tx, y: ty }], (t) => t !== T_WALL && t !== T_HOUSE && t !== T_DOOR));
    let best = -1, bd = 1e9;
    for (const k of opts) { const d = dist[m.idx(cx + DX[k], cy + DY[k])]; if (d >= 0 && d < bd) { bd = d; best = k; } }
    return best >= 0 ? best : towards(opts, cx, cy, tx, ty, false);
  }
  function ladyAI(g, cx, cy, opts) {
    const m = A.maze, live = liveEaters();
    const corners = [{ x: m.w - 3, y: 1 }, { x: 2, y: 1 }, { x: m.w - 2, y: m.h - 2 }, { x: 1, y: m.h - 2 }];
    const elroy = g.k === 0 && A.remaining < 40;
    if ((A.scatter && !elroy) || !live.length) { const c = corners[g.k % 4]; return bfsTowards(opts, cx, cy, c.x, c.y); }
    // com dois jogadores, metade do bando vai atrás de cada um
    const near = nearestEater(cx, cy);
    const e = g.k % 2 === 0 || live.length < 2 ? near : (live.find(q => q !== near) || near);
    const f = e.dir || e.face || 4;
    let tx = e.x, ty = e.y;
    if (g.k === 1) { tx = e.x + DX[f] * 4; ty = e.y + DY[f] * 4; }
    else if (g.k === 2) { const red = A.ghosts[0], vx = e.x + DX[f] * 2, vy = e.y + DY[f] * 2; tx = vx + (vx - red.x) * 0.6; ty = vy + (vy - red.y) * 0.6; }
    else if (g.k === 3) {
      const dx = wrapDx(e.x - cx, m.w), dy = e.y - cy;
      if (dx * dx + dy * dy > 36) { tx = e.x - DX[f] * 3; ty = e.y - DY[f] * 3; } // corta a volta por trás
    }
    return bfsTowards(opts, cx, cy, tx, ty);
  }
  function ghostAI(g, cx, cy) {
    const m = A.maze;
    const opts = ghostOpts(g, cx, cy);
    if (!opts.length) return OPP[g.dir] || 0;
    if (g.gold) return goldAI(g, cx, cy, opts);
    if (g.fright) return opts[Math.floor(Math.random() * opts.length)];
    if (lady()) return ladyAI(g, cx, cy, opts);
    const e = nearestEater(cx, cy);
    const corners = [{ x: m.w - 3, y: -3 }, { x: 2, y: -3 }, { x: m.w, y: m.h + 1 }, { x: -1, y: m.h + 1 }];
    let tx, ty;
    if (A.scatter || !e) ({ x: tx, y: ty } = corners[g.k % 4]);
    else if (g.k === 4) { tx = e.x + DX[e.face] * 2; ty = e.y + DY[e.face] * 2; } // Saltador: corta a frente
    else if (g.k === 5) { tx = e.x; ty = e.y; } // Veloz: vai direto
    else if (g.k === 0) { tx = e.x; ty = e.y; }
    else if (g.k === 1) { tx = e.x + DX[e.face] * 4; ty = e.y + DY[e.face] * 4; }
    else if (g.k === 2) {
      const red = A.ghosts[0], vx = e.x + DX[e.face] * 2, vy = e.y + DY[e.face] * 2;
      tx = vx + (vx - red.x); ty = vy + (vy - red.y);
    } else {
      const dx = e.x - cx, dy = e.y - cy;
      if (dx * dx + dy * dy > 64) { tx = e.x; ty = e.y; } else ({ x: tx, y: ty } = corners[3]);
    }
    return towards(opts, cx, cy, tx, ty, false);
  }
  // dourado: foge dos Comilões; quando chega a hora, procura um fantasma para se fundir
  function megaTarget() {
    const gd = A.ghosts.find(x => x.gold);
    let best = null, bd = 1e9;
    for (const o of A.ghosts) {
      if (o.gold || o.gs !== GS_ACTIVE || o.fright || o.mega > 0) continue;
      const dx = wrapDx(o.x - gd.x, A.maze.w), dy = o.y - gd.y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }
  function goldAI(g, cx, cy, opts) {
    if (g.seek) { const t = megaTarget(); if (t) return towards(opts, cx, cy, t.x, t.y, false); }
    const e = nearestEater(cx, cy);
    if (e) {
      const dx = wrapDx(e.x - cx, A.maze.w), dy = e.y - cy;
      if (dx * dx + dy * dy < 100) return towards(opts, cx, cy, e.x, e.y, true);
    }
    return opts[Math.floor(Math.random() * opts.length)];
  }

  function ghostJump(g, h) {
    if (g.z > 0 || g.vz > 0) { g.vz -= GRAV * h; g.z += g.vz * h; if (g.z <= 0) { g.z = 0; g.vz = 0; g.landT = A.time; } }
    if (g.k !== 4 || g.gs !== GS_ACTIVE) return; // pula normal ou azul (assustado)
    g.jcd -= h;
    if (g.jcd > 0 || g.z > 0) return;
    // pula sempre que um Comilão está perto (tenha ele pulado ou não)
    for (const e of liveEaters()) {
      const dx = Math.abs(wrapDx(e.x - g.x, A.maze.w)), dy = Math.abs(e.y - g.y);
      if (dx + dy < 2.4) { g.vz = JUMP_V * 0.95; g.jcd = 0.25; Sfx.click(); return; } // mesma distância, com o Comilão no chão ou no ar
    }
  }
  function updateGhost(g, h) {
    const m = A.maze, sp = ghostSpeed(g) * h;
    if (g.merged) return;
    if (mania()) ghostJump(g, h);
    if (g.mega > 0) {
      g.mega -= h;
      if (g.mega <= 0) splitMega(g, false);
    }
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
      else { g.gs = GS_HOUSE; g.timer = g.gold ? 7 : 0.5; g.fright = g.gold; }
      return;
    }
    if (g.gs === GS_EYES) {
      // segurança: se os olhos demorarem demais para chegar, entram direto na casa
      g.eyesT = (g.eyesT || 0) + h;
      if (g.eyesT > 9) { g.gs = GS_ENTER; g.x = m.door.x; g.y = m.door.y - 0.5; g.dir = 0; return; }
      if (Math.abs(g.x - Math.round(g.x)) > 1e-4 && Math.abs(g.y - Math.round(g.y)) > 1e-4) { g.x = Math.round(g.x); g.y = Math.round(g.y); }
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

  // fantasma comido vira olhinhos. Se estava saindo/entrando da casa (fora da grade),
  // vai direto para dentro; senão, encaixa na grade para os olhos acharem a porta.
  function toEyes(g) {
    const m = A.maze;
    g.fright = false; g.rev = false; g.seek = false; g.eyesT = 0;
    if (g.gs === GS_LEAVING || g.gs === GS_HOUSE || g.gs === GS_ENTER || (Math.abs(g.x - m.door.x) < 0.6 && g.y > m.door.y - 1)) {
      g.gs = GS_ENTER; g.x = m.door.x; g.dir = 0; g.next = 0;
      if (g.y > m.houseY) g.y = m.houseY;
      return;
    }
    g.gs = GS_EYES;
    const offX = Math.abs(g.x - Math.round(g.x)) > 1e-4, offY = Math.abs(g.y - Math.round(g.y)) > 1e-4;
    if (offX && offY) { g.x = Math.round(g.x); g.y = Math.round(g.y); }
    else if (offY && (g.dir === 3 || g.dir === 4 || !g.dir)) g.y = Math.round(g.y);
    else if (offX && (g.dir === 1 || g.dir === 2 || !g.dir)) g.x = Math.round(g.x);
    if (A.maze.tile(Math.round(g.x), Math.round(g.y)) === T_WALL) { g.x = Math.round(g.x); g.y = Math.round(g.y); }
  }

  // ------------------------------------------------------------------ megafantasma
  function tryMerge() {
    const gd = A.ghosts.find(x => x.gold);
    if (!gd || gd.merged || gd.gs !== GS_ACTIVE) return;
    if (A.megaCD > 0) { gd.seek = false; return; }
    gd.seek = A.power <= 0;
    if (!gd.seek) return;
    for (const o of A.ghosts) {
      if (o.gold || o.gs !== GS_ACTIVE || o.fright || o.mega > 0) continue;
      if (Math.abs(wrapDx(o.x - gd.x, A.maze.w)) < 0.8 && Math.abs(o.y - gd.y) < 0.8) {
        o.mega = 10; gd.merged = true; gd.seek = false; gd.x = -50; gd.y = -50;
        popup(o.x, o.y - 1, 'MEGA!', GOLD); Sfx.swap();
        return;
      }
    }
  }
  // desfaz a fusão (eaten: o megafantasma foi comido)
  function splitMega(o, eaten) {
    o.mega = 0;
    const gd = A.ghosts.find(x => x.gold);
    if (gd && gd.merged) {
      gd.merged = false; gd.x = Math.round(o.x); gd.y = Math.round(o.y);
      if (eaten) { gd.gs = GS_ACTIVE; gd.dir = 0; toEyes(gd); }
      else { gd.gs = GS_ACTIVE; gd.dir = OPP[o.dir] || 3; gd.next = gd.dir; gd.fright = true; }
    }
    A.megaCD = 18;
  }

  // ------------------------------------------------------------------ chefão
  function updateBoss(h) {
    const b = A.boss; if (!b || b.dead) return;
    const m = A.maze;
    if (b.inv > 0) b.inv -= h;
    b.fright = A.power > 0 && !b.immune && b.inv <= 0;
    const e = nearestEater(b.x, b.y);
    let vx = 0, vy = 0;
    if (e) {
      vx = e.x - b.x; vy = e.y - b.y;
      const d = Math.hypot(vx, vy) || 1;
      const sp = b.fright ? -2.3 : 2.3 + (b.max - b.hp) * 0.16;
      vx = vx / d * sp; vy = vy / d * sp;
    } else { vx = (m.door.x - b.x) * 0.5; vy = (5 - b.y) * 0.5; }
    // um leve balanço para parecer que flutua
    vx += Math.cos(A.time * 1.7) * 0.6; vy += Math.sin(A.time * 2.3) * 0.6;
    b.x = Math.max(1.6, Math.min(m.w - 2.6, b.x + vx * h));
    b.y = Math.max(1.6, Math.min(m.h - 2.6, b.y + vy * h));
    b.face = vx < 0 ? 3 : 4;
    // superbolinhas voltam depois de um tempo
    for (const r of A.pelletRespawn) r.t -= h;
    A.pelletRespawn = A.pelletRespawn.filter(r => { if (r.t <= 0 && !A.dots[r.i]) { A.dots[r.i] = 2; return false; } return r.t > 0; });
  }
  function bossCollide() {
    const b = A.boss; if (!b || b.dead) return;
    for (const e of A.eaters) {
      if (!e.alive || e.inv > 0) continue;
      if (Math.hypot(wrapDx(b.x - e.x, A.maze.w), b.y - e.y) > 1.6) continue;
      if (b.fright) {
        b.hp--; b.inv = 2.2; b.immune = true; b.fright = false;
        addScore(e.p, 2000); popup(b.x, b.y - 1.5, '2000', '#7fe9ff'); gainCredit(b.x, b.y);
        Sfx.eatGhost(); A.freeze = 0.15;
        if (b.hp <= 0) {
          b.dead = true; A.phase = 'bossdown'; A.phaseT = 3.6; A.power = 0;
          Sfx.stopSiren(); Sfx.clear();
          for (const g of A.ghosts) toEyes(g);
        }
        return;
      }
      if (b.inv <= 0) killEater(e);
    }
  }

  // ------------------------------------------------------------------ regras
  function addScore(p, n) {
    const pl = A.players[p];
    pl.score += n;
    if (pl.score >= pl.nextLife) { pl.lives++; pl.nextLife += pl.nextLife === 10000 ? 20000 : 30000; Sfx.life(); }
    if (remix() && pl.score >= 100000) unlock('score100k');
  }
  function popup(x, y, text, color) { A.fx.push({ x, y, text, color, t: 1.3 }); }
  // aviso na tela (no Mania não dá para ver o mapa inteiro)
  function notice(text, color) { A.notice = { text, color, t: 2.6 }; }
  function bonusSpot() {
    const m = A.maze, y = m.door.y - 1;
    for (const dx of [0, -1, 1, -2, 2, -3, 3]) { const x = m.door.x + dx; if (m.tile(x, y) !== T_WALL) return { x, y }; }
    return { x: m.pac.x, y: m.pac.y };
  }
  // Remix: cada fantasma comido vale 1 crédito
  function gainCredit(x, y) {
    if (!remix()) return;
    addCredits(1); A.crEarned++;
    A.fx.push({ x, y: y + 0.9, text: '+1CR', color: GOLD, t: 1.3 });
  }

  function startPower(byGold) {
    A.power = frightTime(); if (!byGold) A.combo = 0;
    if (A.boss) A.boss.immune = false;
    for (const g of A.ghosts) {
      if (g.gs === GS_EYES || g.gs === GS_ENTER || g.merged) continue;
      g.fright = true; if (g.gs === GS_ACTIVE && !g.gold) g.rev = true;
    }
  }

  function eat(e) {
    const m = A.maze;
    const tx = ((Math.round(e.x) % m.w) + m.w) % m.w, ty = Math.round(e.y);
    const i = ty * m.w + tx, d = A.dots[i];
    if (!d) return;
    A.dots[i] = 0;
    if (!bossRound()) { A.remaining--; A.eatenDots++; }
    if (d === 1) {
      addScore(e.p, 10); Sfx.waka();
      if (remix()) { stats.dots++; if (stats.dots % 50 === 0) store.set('cv-remix-stats', stats); if (stats.dots >= 5000) unlock('dots5k'); }
    } else {
      addScore(e.p, 50); Sfx.power();
      startPower(false);
      if (bossRound()) { A.remaining = 1; A.pelletRespawn.push({ i, t: 7 }); }
    }
    if ((A.eatenDots === 70 || A.eatenDots === 170) && !A.fruit && !bossRound()) {
      if (lady()) spawnWalkingFruit();
      else A.fruit = { x: m.pac.x, y: m.pac.y, type: Math.min(A.level - 1, FRUITS.length - 1), t: 9.5 };
      if (mania()) notice(tr('noticeFruit'), '#ffb8ff');
    }
  }

  // Comilona: a fruta entra por um túnel, passeia pelo labirinto pulando e sai por outro túnel
  function spawnWalkingFruit() {
    const m = A.maze, rows = [];
    for (let y = 0; y < m.h; y++) if (m.tile(0, y) !== T_WALL && m.tile(m.w - 1, y) !== T_WALL) rows.push(y);
    const type = A.level <= FRUITS.length ? A.level - 1 : Math.floor(Math.random() * FRUITS.length);
    if (!rows.length) { A.fruit = { x: m.pac.x, y: m.pac.y, type, t: 9.5 }; return; }
    const y = rows[Math.floor(Math.random() * rows.length)], left = Math.random() < 0.5;
    A.fruit = { x: left ? 0 : m.w - 1, y, type, t: 99, walk: true, dir: left ? 4 : 3, next: left ? 4 : 3, life: 0, exit: null, goal: { x: m.door.x, y: m.door.y - 1 } };
  }
  function updateWalkingFruit(h) {
    const f = A.fruit, m = A.maze;
    f.life += h;
    if (!f.exit && (f.life > 9 || (Math.abs(f.x - f.goal.x) < 0.5 && Math.abs(f.y - f.goal.y) < 0.5 && f.life > 3))) {
      const rows = []; for (let y = 0; y < m.h; y++) if (m.tile(0, y) !== T_WALL) rows.push(y);
      const y = rows[Math.floor(Math.random() * rows.length)];
      f.exit = { x: Math.random() < 0.5 ? 0 : m.w - 1, y };
    }
    const can = (x, y) => { const t = m.tile(x, y); return t !== T_WALL && t !== T_HOUSE && t !== T_DOOR; };
    moveEnt(f, 3.4 * h, can, (o, cx, cy) => {
      const opts = [];
      for (let k = 1; k <= 4; k++) { if (o.dir && k === OPP[o.dir]) continue; if (can(cx + DX[k], cy + DY[k])) opts.push(k); }
      if (!opts.length) { o.next = OPP[o.dir] || 0; return; }
      if (o.exit && cy === o.exit.y && (cx === 0 || cx === m.w - 1)) { o.gone = true; return; }
      const tg = o.exit || o.goal;
      // de vez em quando escolhe um caminho qualquer, para passear
      o.next = Math.random() < 0.25 && !o.exit ? opts[Math.floor(Math.random() * opts.length)] : bfsTowards(opts, cx, cy, tg.x, tg.y);
    });
    if (f.gone) A.fruit = null;
  }
  // Comilona: com dois jogadores, um pode empurrar o outro (quem está correndo empurra; de frente, os dois quicam)
  function bumpEaters() {
    const live = A.eaters.filter(e => e.alive);
    if (live.length < 2) return;
    const [a, b] = live, w = A.maze.w;
    const dx = wrapDx(b.x - a.x, w), dy = b.y - a.y;
    if (Math.abs(dx) > 0.9 || Math.abs(dy) > 0.9 || (Math.abs(dx) > 0.35 && Math.abs(dy) > 0.35)) return;
    if ((a.bumpT || 0) > 0 || (b.bumpT || 0) > 0) return;
    const horiz = Math.abs(dx) >= Math.abs(dy);
    const toward = (e, sx, sy) => e.dir && (horiz ? DX[e.dir] === sx : DY[e.dir] === sy);
    const aIn = toward(a, Math.sign(dx), Math.sign(dy)), bIn = toward(b, -Math.sign(dx), -Math.sign(dy));
    if (!aIn && !bIn) return;
    const push = (from, to) => { to.knock = { dir: from.dir, t: 0.32 }; to.dir = from.dir; to.next = from.dir; from.bumpT = to.bumpT = 0.45; };
    if (aIn && bIn) {
      if (a.turbo && !b.turbo) push(a, b);
      else if (b.turbo && !a.turbo) push(b, a);
      else { a.dir = OPP[a.dir]; a.next = a.dir; b.dir = OPP[b.dir]; b.next = b.dir; a.bumpT = b.bumpT = 0.4; }
    } else if (aIn) push(a, b); else push(b, a);
    Sfx.click();
    popup((a.x + b.x) / 2, (a.y + b.y) / 2 - 0.6, 'POF!', '#ffffff');
  }
  function killEater(e) {
    if (!remix()) {
      e.alive = false; e.deadT = 0;
      A.phase = 'dying'; A.phaseT = 2.2; A.dying = e; Sfx.stopSiren(); Sfx.caught();
      return;
    }
    // Remix: o jogo continua; quem morreu renasce no começo (se ainda tiver vidas)
    e.alive = false; e.deadT = 0; A.roundDeaths++;
    A.players[e.p].lives--;
    A.players[e.p].deathPos = { x: e.x, y: e.y }; // o "continuar" volta exatamente daqui
    Sfx.caught();
  }

  function collide() {
    const w = A.maze.w;
    for (const e of A.eaters) {
      if (!e.alive) continue;
      if (A.fruit && Math.abs(wrapDx(A.fruit.x - e.x, w)) < 0.7 && Math.abs(A.fruit.y - e.y) < 0.7) {
        const pts = FRUITS[A.fruit.type].pts;
        addScore(e.p, pts); popup(A.fruit.x, A.fruit.y, '' + pts, '#ffb8ff'); Sfx.fruit(); A.fruit = null;
        if (remix()) { stats.fruits++; store.set('cv-remix-stats', stats); if (stats.fruits >= 10) unlock('fruits10'); }
      }
      if (A.bonus && (!mania() || (e.z || 0) < 0.35) && Math.abs(wrapDx(A.bonus.x - e.x, w)) < 0.7 && Math.abs(A.bonus.y - e.y) < 0.7) {
        addScore(e.p, 50); popup(A.bonus.x, A.bonus.y, 'POWER!', '#7fe9ff'); Sfx.power(); startPower(false);
        A.bonus = null; A.bonusCD = 22 + Math.random() * 12;
      }
      if (e.inv > 0) continue;
      for (const g of A.ghosts) {
        if (g.merged || (g.gs !== GS_ACTIVE && g.gs !== GS_LEAVING)) continue;
        const r = g.mega > 0 ? 1.2 : 0.6;
        if (Math.abs(wrapDx(g.x - e.x, w)) > r || Math.abs(g.y - e.y) > r) continue;
        if (mania() && Math.abs((e.z || 0) - (g.z || 0)) > 0.5) continue; // pulou por cima
        if (g.gold) {
          // o dourado é sempre comestível: comer ele assusta todos os outros
          addScore(e.p, 500); popup(g.x, g.y, '500', GOLD); gainCredit(g.x, g.y);
          toEyes(g); g.eatenT = 0.5; A.freeze = 0.12; Sfx.eatGhost();
          unlock('gold'); unlock('firstBite');
          startPower(true);
          continue;
        }
        if (g.fright) {
          let pts = GHOST_PTS[Math.min(A.combo, 3)]; A.combo++;
          if (g.mega > 0) { pts = 3000; splitMega(g, true); unlock('mega'); }
          addScore(e.p, pts); popup(g.x, g.y, '' + pts, '#7fe9ff'); gainCredit(g.x, g.y);
          toEyes(g); g.eatenT = 0.6;
          A.freeze = remix() ? 0.12 : 0.6; Sfx.eatGhost();
          unlock('firstBite'); if (A.combo >= 4) unlock('combo4');
        } else {
          killEater(e);
          if (A.phase !== 'play') return;
          break;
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
    if (A.banners.length) { A.banners[0].t -= h; if (A.banners[0].t <= 0) A.banners.shift(); }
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
        if (A.players.every(q => q.lives <= 0)) gameOver();
        else if (A.turns) nextTurn();
        else { resetPositions(); A.phase = 'ready'; A.phaseT = A.outNote >= 0 ? 3 : 2.2; }
      }
      return;
    }
    if (A.phase === 'cleared') {
      A.phaseT -= h;
      if (A.phaseT <= 0) {
        if (lady() && LADY_CUTS[A.level] && !A.cutDone) { A.phase = 'cutscene'; A.cut = LADY_CUTS[A.level]; A.phaseT = 7.5; A.cutT = 0; A.cutPrev = true; return; }
        A.cutDone = false; A.level++; loadLevel(false);
      }
      return;
    }
    if (A.phase === 'cutscene') { // cena entre as fases (qualquer botão pula)
      A.phaseT -= h; A.cutT += h;
      let k = false;
      for (const p of A.players) k = k || !!Input.read(p.dev) || Input.jump(p.dev);
      const skip = k && !A.cutPrev && A.cutT > 0.6; A.cutPrev = k;
      if (A.phaseT <= 0 || skip) { A.cutDone = true; A.phase = 'cleared'; A.phaseT = 0; }
      return;
    }
    if (A.phase === 'bossdown') {
      A.phaseT -= h;
      if (A.phaseT <= 0) {
        A.phase = 'ending'; A.phaseT = 16; A.ended = true;
        unlock('boss'); if (!A.continues) unlock('noCont');
        saveHi();
      }
      return;
    }
    if (A.phase === 'continue') { stepContinue(h); return; }
    if (A.phase === 'ending' || A.phase === 'gameover') {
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
      if (A.power <= 0) { A.power = 0; for (const g of A.ghosts) if (!g.gold) g.fright = false; }
    } else {
      A.modeT -= h;
      if (A.modeT <= 0 && A.modeIdx < MODES.length - 1) {
        A.modeIdx++; A.scatter = A.modeIdx % 2 === 0;
        A.modeT = MODES[A.modeIdx] * (A.scatter ? Math.max(0.45, 1 - (A.level - 1) * 0.05) * (lady() ? 0.6 : 1) : 1);
        for (const g of A.ghosts) if (g.gs === GS_ACTIVE && !g.gold) g.rev = true;
      }
      A.megaCD -= h;
    }
    if (A.fruit && !A.fruit.walk) { A.fruit.t -= h; if (A.fruit.t <= 0) A.fruit = null; }
    if (A.notice) { A.notice.t -= h; if (A.notice.t <= 0) A.notice = null; }
    if ((remix() || mania()) && !bossRound()) {
      if (A.bonus) { A.bonus.t -= h; if (A.bonus.t <= 0) { A.bonus = null; A.bonusCD = 22 + Math.random() * 12; } }
      else if ((A.bonusCD -= h) <= 0 && A.remaining > 20) {
        const sp = bonusSpot(); A.bonus = { x: sp.x, y: sp.y, t: 10 };
        notice(tr('noticePower'), '#7fe9ff'); Sfx.click();
      }
    }
    // Remix: quem morreu renasce depois da animação
    for (const e of A.eaters) {
      if (e.alive) { if (e.inv > 0) e.inv -= h; continue; }
      e.deadT += h;
      if (remix() && e.deadT >= 1.8 && A.players[e.p].lives > 0) {
        const s = startPos(e.p);
        Object.assign(e, { x: s.x, y: s.y, dir: 0, next: 0, alive: true, deadT: 0, inv: 2.5 });
      }
    }
    if (remix()) {
      A.eaters = A.eaters.filter(e => e.alive || A.players[e.p].lives > 0 || e.deadT < 1.8);
      if (!A.eaters.length) { gameOver(); return; }
    }
    const sp = eaterSpeed() * h;
    for (const e of A.eaters) {
      if (!e.alive) continue;
      if (lady()) {
        if (e.bumpT > 0) e.bumpT -= h;
        // correr: segurando o botão de ação, como nos jogos de console
        e.turbo = Input.jump(A.players[e.p].dev);
        if (e.knock) { // empurrado: vai na direção do empurrão sem controle por um instante
          e.knock.t -= h; e.next = e.knock.dir;
          moveEnt(e, sp * 1.9, eaterCan, null, true); eat(e);
          if (e.knock.t <= 0) e.knock = null;
          continue;
        }
        const d = Input.read(A.players[e.p].dev);
        if (d) e.next = d;
        moveEnt(e, sp * (e.turbo ? 1.45 : 1), eaterCan, null, true);
        eat(e);
        continue;
      }
      const d = Input.read(A.players[e.p].dev);
      if (d) e.next = d;
      if (mania()) {
        // pulo: aperta para pular (segurar não pula de novo)
        const j = Input.jump(A.players[e.p].dev);
        if (j && !e.jp && e.z <= 0) { e.vz = JUMP_V; e.jumpT = A.time; Sfx.click(); }
        e.jp = j;
        if (e.z > 0 || e.vz > 0) { e.vz -= GRAV * h; e.z += e.vz * h; if (e.z <= 0) { e.z = 0; e.vz = 0; e.landT = A.time; } }
      }
      moveEnt(e, sp, eaterCan, null, true);
      if (!e.z || e.z < 0.35) eat(e);
    }
    if (lady()) { bumpEaters(); if (A.fruit && A.fruit.walk) updateWalkingFruit(h); }
    collide();
    if (A.phase !== 'play') return;
    for (const g of A.ghosts) updateGhost(g, h);
    if (remix()) tryMerge();
    if (A.boss) { updateBoss(h); bossCollide(); if (A.phase !== 'play') return; }
    collide();
    if (A.phase === 'play' && A.remaining <= 0 && !bossRound()) {
      A.phase = 'cleared'; A.phaseT = 2.4; A.power = 0; Sfx.stopSiren(); Sfx.clear();
      if (remix()) {
        if (!A.roundDeaths) unlock('perfect');
        if (A.players.length > 1 && A.players.every(p => p.lives > 0)) unlock('duo');
      }
    }
  }
  // turnos: guarda o labirinto de quem morreu e passa a vez para o próximo com vidas
  function nextTurn() {
    const n = A.players.length;
    A.players[A.cur].board = { level: A.level, dots: A.dots.slice(), remaining: A.remaining, eatenDots: A.eatenDots };
    let nx = A.cur;
    for (let k = 1; k <= n; k++) { const j = (A.cur + k) % n; if (A.players[j].lives > 0) { nx = j; break; } }
    const changed = nx !== A.cur;
    A.cur = nx;
    const b = A.players[nx].board;
    if (changed) {
      A.level = b ? b.level : 1;
      loadLevel(false);
      if (b) { A.dots = b.dots; A.remaining = b.remaining; A.eatenDots = b.eatenDots; }
    } else resetPositions();
    A.turnNote = n > 1 ? nx : -1;
    A.phase = 'ready'; A.phaseT = A.outNote >= 0 || changed ? 3.2 : 2.2;
  }
  function gameOver() {
    Sfx.stopSiren();
    // Remix: o jogo não para — pergunta na hora se quer continuar (▲ sim, ▼ não)
    if (remix() && !A.ended) { A.phase = 'continue'; A.phaseT = 10; A.contDelay = 0.8; A.contPrev = true; return; }
    A.phase = 'gameover'; A.phaseT = 3; A.overSent = false; saveHi();
  }
  function declineContinue() { A.phase = 'gameover'; A.phaseT = 1.2; A.overSent = false; A.declined = true; saveHi(); }
  function stepContinue(h) {
    A.phaseT -= h; A.contDelay -= h;
    if (credits <= 0) { if (A.phaseT < 8) declineContinue(); return; }
    let d = 0;
    for (const p of A.players) d = d || Input.read(p.dev);
    d = d || Input.read('any');
    const fresh = d && !A.contPrev && A.contDelay <= 0;
    A.contPrev = !!d;
    if (fresh && d === 1) { continueGame(); return; }
    if (fresh && d === 2) { declineContinue(); return; }
    if (A.phaseT <= 0) declineContinue();
  }
  function saveHi() {
    const best = Math.max(...A.players.map(p => p.score));
    if (best > A.hi) { A.hi = best; store.set('cv-hi-' + A.game, best); }
  }
  function summary() {
    return {
      game: A.game, level: A.level, ended: A.ended, scores: A.players.map(p => ({ score: p.score, color: p.color })), hi: A.hi,
      credits, crEarned: A.crEarned, canContinue: false,
    };
  }
  // Remix: gasta 1 crédito e continua exatamente de onde parou (fantasmas e bolinhas
  // ficam como estavam); os Comilões renascem piscando
  // ponto do labirinto mais perto de onde o jogador morreu (cai no começo se não houver)
  function deathSpot(p, i) {
    const d = p.deathPos, m = A.maze;
    if (d) {
      const bx = Math.round(d.x), by = Math.round(d.y);
      for (let r = 0; r <= 3; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = bx + dx, y = by + dy;
        if (x >= 0 && x < m.w && y >= 0 && y < m.h && eaterCan(x, y)) return { x, y };
      }
    }
    return startPos(i);
  }
  function continueGame() {
    if (!A || !remix() || credits <= 0 || A.ended) return false;
    addCredits(-1); A.continues++;
    A.eaters = A.players.map((p, i) => {
      p.lives = 3;
      const s = deathSpot(p, i);
      return { x: s.x, y: s.y, dir: 0, next: 0, face: i ? 4 : 3, p: i, alive: true, deadT: 0, inv: 3 };
    });
    if (A.boss) A.boss.inv = Math.max(A.boss.inv, 1.5);
    A.phase = 'play'; A.overSent = false;
    Sfx.life();
    return true;
  }

  // ------------------------------------------------------------------ desenho
  function init(cv) { canvas = cv; ctx = cv.getContext('2d'); }

  // paredes escurecidas para a frente dos muros (visão inclinada)
  const tintCache = new WeakMap();
  function tinted(img, color) {
    let c = tintCache.get(img);
    if (!c) {
      c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
      tintCache.set(img, c);
    }
    return c;
  }
  // levanta as paredes: fatias escuras empilhadas (a frente do muro) e o topo claro por cima
  function raiseWalls(g, img, hgt, color) {
    const side = tinted(img, Pix.tone(color, -0.55));
    for (let y = hgt; y >= 1; y--) g.drawImage(side, 0, y);
    g.drawImage(img, 0, 0);
  }

  // desenhistas: pixel (Pix 8-bit / Gba 32 bits) ou moderno (desenhos lisos do Versus).
  // No Remix a câmera é inclinada ("meio 3D"): paredes com altura, personagens de pé,
  // de frente quando descem e de costas quando sobem. O mapa inteiro continua na tela.
  function drawer() {
    const tiltOn = remix();
    if (A.style === 'normal') {
      const T = Render.TS, tilt = tiltOn ? Math.round(T * 0.38) : 0;
      // centro (x) e pé (y) do personagem no canvas
      const foot = (x, y) => [(x + 0.5) * T, tilt ? tilt + (y + 0.42) * T : (y + 0.5) * T];
      return {
        T, tilt, modern: true,
        maze(g, m, flash) {
          const mm = flash ? Object.assign({}, m, { wall: '#ffffff', wallDark: '#555555' }) : m;
          const img = Render.mazeImage(mm, A.mazeKey + (flash ? 'f' : ''));
          if (tilt) { g.fillStyle = '#07071a'; g.fillRect(0, tilt, img.width, img.height); raiseWalls(g, img, tilt, flash ? '#ffffff' : m.wall); }
          else g.drawImage(img, 0, 0);
        },
        dots(g, m, blink) {
          g.fillStyle = m.dotColor || '#ffcfb0';
          for (let i = 0; i < A.dots.length; i++) {
            const d = A.dots[i]; if (!d) continue;
            const [x, y0] = foot(i % m.w, (i / m.w) | 0), y = tilt ? y0 - T * 0.12 : y0;
            if (d === 1) { g.beginPath(); g.arc(x, y, T * 0.1, 0, Math.PI * 2); g.fill(); }
            else if (blink) { g.beginPath(); g.arc(x, y - (tilt ? T * 0.15 : 0), T * (0.26 + 0.04 * Math.sin(A.time * 8)), 0, Math.PI * 2); g.fill(); }
          }
        },
        shadow(g, x, y, s = 1) { if (!tilt) return; const [cx, cy] = foot(x, y); g.fillStyle = '#0008'; g.beginPath(); g.ellipse(cx, cy, T * 0.38 * s, T * 0.13 * s, 0, 0, Math.PI * 2); g.fill(); },
        eater(g, x, y, col, dir, fr, death, s = 1, variant = null) {
          const [cx, cy] = foot(x, y);
          g.save(); g.translate(cx, tilt ? cy - T * 0.45 * s : cy); g.scale(s, s);
          if (tilt && death == null && (dir === 1 || dir === 2)) Render.drawEaterFB(g, 0, 0, dir === 1 ? 'back' : 'front', col, fr ? A.time : 0, variant);
          else Render.drawEater(g, 0, 0, dir || 4, col, death == null ? (fr ? A.time : 0.05) : 0, death, variant);
          g.restore();
        },
        burst() {},
        ghost(g, x, y, col, dir, mode, s = 1, glow) {
          const [cx, cy] = foot(x, y), yy = tilt ? cy - T * 0.5 * s : cy;
          g.save(); g.translate(cx, yy); g.scale(s, s);
          if (glow) { g.shadowColor = glow; g.shadowBlur = 16; }
          Render.drawGhost(g, 0, 0, dir || 3, col, A.time, { fright: mode === 'f' || mode === 'w', flash: mode === 'w', eyes: mode === 'e', back: tilt && dir === 1 });
          g.restore();
          return yy - T * 0.62 * s;
        },
        fruit(g, x, y, type) { const [cx, cy] = foot(x, y); Render.drawFruit(g, cx, tilt ? cy - T * 0.35 : cy, type, A.time); },
        bonus(g, x, y, left) {
          const [cx, cy0] = foot(x, y), cy = (tilt ? cy0 - T * 0.4 : cy0) + Math.sin(A.time * 4) * 2;
          if (left < 3 && Math.floor(A.time * 8) % 2) return;
          const r = T * (0.36 + 0.05 * Math.sin(A.time * 9));
          const gl = g.createRadialGradient(cx, cy, 0, cx, cy, r * 2); gl.addColorStop(0, 'rgba(127,233,255,0.6)'); gl.addColorStop(1, 'rgba(127,233,255,0)');
          g.fillStyle = gl; g.beginPath(); g.arc(cx, cy, r * 2, 0, Math.PI * 2); g.fill();
          const bd = g.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
          bd.addColorStop(0, '#ffffff'); bd.addColorStop(0.5, '#bff6ff'); bd.addColorStop(1, '#39b8e6');
          g.fillStyle = bd; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
        },
        text(g, str, x, y, color) {
          g.font = '14px "Press Start 2P", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.lineWidth = 4; g.strokeStyle = '#000'; g.strokeText(str, x * T, y * T + tilt); g.fillStyle = color; g.fillText(str, x * T, y * T + tilt);
        },
      };
    }
    const SP = A.style === 'gba' ? Gba : Pix, T = SP.T8, tilt = tiltOn ? Math.round(T * 0.5) : 0;
    const ow = () => A.maze.w * T;
    // tilt: o sprite fica de pé, com a base no pé do personagem
    const put = (g, spr, ex, ey, oy = 0, s = 1) => {
      const w = spr.width * s, hh = spr.height * s;
      const cx = Math.round((ex + 0.5) * T);
      let y;
      if (tilt) y = Math.round(tilt + (ey + 0.42) * T + T * 0.3 - hh);
      else y = Math.round((ey + 0.5) * T) - Math.round(hh / 2) + oy * s;
      const x = cx - Math.round(w / 2);
      g.drawImage(spr, x, y, w, hh);
      if (x < 0) g.drawImage(spr, x + ow(), y, w, hh);
      if (x + w > ow()) g.drawImage(spr, x - ow(), y, w, hh);
      return y;
    };
    return {
      T, tilt, modern: false,
      maze(g, m, flash) {
        const col = flash ? '#ffffff' : m.wall;
        if (!tilt) { g.drawImage(SP.mazeImg(m, col), 0, 0); return; }
        if (SP === Gba) g.drawImage(Gba.mazeImg(m, col), 0, tilt);
        else { g.fillStyle = '#05050f'; g.fillRect(0, tilt, m.w * T, m.h * T); }
        raiseWalls(g, SP === Gba ? Gba.mazeImg(m, col, true) : Pix.mazeImg(m, col), tilt, col);
      },
      dots(g, m, blink) {
        const col = m.dotColor || '#ffcfb0', pel = SP.pellet(col), dsp = SP.dot ? SP.dot(col) : null;
        g.fillStyle = col;
        const oy = tilt ? tilt - Math.round(T * 0.2) : 0;
        for (let i = 0; i < A.dots.length; i++) {
          const d = A.dots[i]; if (!d) continue;
          const x = (i % m.w) * T, y = ((i / m.w) | 0) * T + oy;
          if (d === 1) { if (dsp) g.drawImage(dsp, x, y); else g.fillRect(x + 3, y + 3, 2, 2); }
          else if (blink) g.drawImage(pel, x, y - (tilt ? Math.round(T * 0.2) : 0));
        }
      },
      shadow(g, x, y, s = 1) {
        if (!tilt) return;
        const cx = (x + 0.5) * T, cy = tilt + (y + 0.42) * T + T * 0.18;
        g.fillStyle = '#0009';
        const rw = Math.round(T * 0.4 * s), rh = Math.max(1, Math.round(T * 0.13 * s));
        g.fillRect(Math.round(cx - rw), Math.round(cy - rh / 2), rw * 2, rh);
        g.fillRect(Math.round(cx - rw * 0.7), Math.round(cy - rh / 2) - 1, Math.round(rw * 1.4), rh + 2);
      },
      eater(g, x, y, col, dir, fr, death, s = 1, variant = null) {
        let spr;
        if (tilt && death == null && (dir === 1 || dir === 2)) spr = SP.eaterFB(col, dir === 1 ? 'back' : 'front', fr, SP === Gba ? 0 : variant, variant);
        else spr = SP.eater(col, tilt && death == null && (dir === 1 || dir === 2) ? 4 : (dir || 4), fr, death, variant);
        put(g, spr, x, y, -1, s);
      },
      burst(g, x, y, col, k) { put(g, SP.burst(col, k), x, y); },
      ghost(g, x, y, col, dir, mode, s = 1) {
        const back = tilt && dir === 1;
        const spr = SP.ghost(col, dir || 3, Math.floor(A.time * 8), mode, back);
        return put(g, spr, x, y, -1, s);
      },
      fruit(g, x, y, type) { put(g, SP.fruit(type), x, y); },
      bonus(g, x, y, left) {
        if (left < 3 && Math.floor(A.time * 8) % 2) return;
        const cx = Math.round((x + 0.5) * T), cy = Math.round(tilt ? tilt + (y + 0.42) * T - T * 0.45 : (y + 0.5) * T) + (Math.floor(A.time * 4) % 2);
        const big = Math.floor(A.time * 6) % 2, rr = Math.round(T * 0.42) + big;
        g.fillStyle = '#39b8e6'; g.fillRect(cx - rr, cy - rr + 2, rr * 2, rr * 2 - 4); g.fillRect(cx - rr + 2, cy - rr, rr * 2 - 4, rr * 2);
        g.fillStyle = '#bff6ff'; g.fillRect(cx - rr + 2, cy - rr + 2, rr * 2 - 5, rr * 2 - 5);
        g.fillStyle = '#ffffff'; g.fillRect(cx - rr + 3, cy - rr + 3, 2, 2);
      },
      text(g, str, x, y, color) { Pix.text(g, str, x * T, y * T - 4 + tilt, color); },
    };
  }

  function drawLow() {
    const D = drawer(), T = D.T, m = A.maze;
    const ow = m.w * T, oh = m.h * T + D.tilt;
    if (!low) { low = document.createElement('canvas'); lowG = low.getContext('2d'); }
    if (low.width !== ow || low.height !== oh) { low.width = ow; low.height = oh; }
    const g = lowG;
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = D.modern;
    g.fillStyle = '#000'; g.fillRect(0, 0, ow, oh);
    const flash = A.phase === 'cleared' && A.phaseT < 1.9 && Math.floor(A.time * 5) % 2 === 0;
    D.maze(g, m, flash);
    D.dots(g, m, Math.floor(A.time * 4) % 2 === 0 || A.phase !== 'play');
    // personagens: na visão inclinada, desenhados de trás para a frente (por y)
    const items = [];
    const add = (y, fn) => items.push({ y, fn });
    if (A.fruit) add(A.fruit.y, () => D.fruit(g, A.fruit.x, A.fruit.y - (A.fruit.walk ? Math.abs(Math.sin(A.time * 7)) * 0.35 : 0), A.fruit.type));
    if (A.bonus) { const b = A.bonus; add(b.y, () => D.bonus(g, b.x, b.y, b.t)); }
    const showGhosts = A.phase === 'play' || A.phase === 'ready' || (A.phase === 'dying' && A.phaseT > 1.6);
    if (showGhosts) {
      const white = A.power > 0 && A.power < 2 && Math.floor(A.time * 6) % 2 === 0;
      for (const gh of A.ghosts) {
        if (gh.merged) continue;
        if (gh.gs === GS_EYES && gh.eatenT > 0) continue; // mostrando os pontos
        const eyes = gh.gs === GS_EYES || gh.gs === GS_ENTER;
        if (gh.gold) { add(gh.y, () => { if (!eyes) D.shadow(g, gh.x, gh.y); D.ghost(g, gh.x, gh.y, GOLD, gh.dir, eyes ? 'e' : 'f', 1, GOLD); }); continue; }
        const mode = eyes ? 'e' : gh.fright ? (white ? 'w' : 'f') : 'n';
        let sc = 1;
        if (gh.mega > 0) sc = gh.mega < 1.5 && Math.floor(A.time * 10) % 2 ? 1.5 : 2;
        add(gh.y + (gh.mega > 0 ? 0.01 : 0), () => { if (!eyes) D.shadow(g, gh.x, gh.y, sc); D.ghost(g, gh.x, gh.y, A.ghostCols[gh.k], gh.dir, mode, sc, gh.mega > 0 && !gh.fright ? GOLD : null); });
      }
    }
    // Rei Fantasma
    const b = A.boss;
    if (b && (!b.dead || (A.phase === 'bossdown' && Math.floor(A.time * 12) % 2))) {
      if (!(b.inv > 0 && Math.floor(A.time * 12) % 2)) {
        add(b.y + 0.02, () => {
          const mode = b.dead ? 'w' : b.fright ? (white2() ? 'w' : 'f') : 'n';
          const sc = D.modern ? 3.2 : 3;
          D.shadow(g, b.x, b.y, 3);
          const top = D.ghost(g, b.x, b.y, BOSS, b.face || 4, mode, sc, mode === 'n' ? '#ff4bd8' : null);
          const cy = D.tilt ? top + T * 0.35 : (b.y + 0.5) * T - T * 2.15;
          drawCrown(g, (b.x + 0.5) * T, cy, T);
        });
      }
    }
    if (A.phase !== 'cleared' || A.phaseT > 0) {
      for (const e of A.eaters) {
        const col = A.players[e.p].color, vr = A.players[e.p].variant, ks = vr === 'kid' ? 0.85 : 1;
        add(e.y, () => {
          if (!e.alive && lady()) {
            // Comilona: gira cada vez mais rápido e cai, como nos consoles
            const t = e.deadT;
            if (t < 0.5) { D.eater(g, e.x, e.y, col, e.face || 4, 1, null, ks, vr); return; }
            if (t < 1.7) { const spin = [4, 2, 3, 1]; const sp = Math.floor((t - 0.5) * (6 + (t - 0.5) * 14)) % 4; D.eater(g, e.x, e.y, col, spin[sp], 0, null, ks, vr); return; }
            if (t < 2.05) { D.eater(g, e.x, e.y + (t - 1.7) * 0.6, col, 2, 0, null, ks * (1 - (t - 1.7) * 1.4), vr); return; }
            return;
          }
          if (!e.alive) {
            const dth = Math.max(0, (e.deadT - 0.6) / 1.4);
            if (e.deadT < 0.6) D.eater(g, e.x, e.y, col, e.face || 4, 1, null, 1, vr);
            else if (dth < 0.85) D.eater(g, e.x, e.y, col, 1, 0, dth / 0.85, 1, vr);
            else if (dth < 1) D.burst(g, e.x, e.y, col, Math.min(2, Math.floor((dth - 0.85) / 0.05)));
            return;
          }
          if (A.phase === 'dying' && A.phaseT < 1.6) return;
          D.shadow(g, e.x, e.y);
          if (A.phase === 'bossdown' || A.phase === 'ending') { D.eater(g, e.x, e.y, col, e.face || 4, 1, null, ks, vr); return; }
          if (e.inv > 0 && Math.floor(A.time * 10) % 2) return; // piscando ao renascer
          const moving = A.phase === 'play' && e.dir !== 0 && A.freeze <= 0;
          const fr = moving ? Math.floor(A.time * (e.turbo ? 22 : 14)) % 4 : 1;
          if (lady() && e.turbo && moving) { // rastro de velocidade ao correr
            g.globalAlpha = 0.3; D.eater(g, e.x - DX[e.dir] * 0.7, e.y - DY[e.dir] * 0.7, col, e.dir, fr, null, ks, vr);
            g.globalAlpha = 0.55; D.eater(g, e.x - DX[e.dir] * 0.35, e.y - DY[e.dir] * 0.35, col, e.dir, fr, null, ks, vr); g.globalAlpha = 1;
          }
          D.eater(g, e.x, e.y, col, e.dir || e.face || 4, fr, null, ks, vr);
        });
      }
    }
    if (D.tilt) items.sort((p, q) => p.y - q.y);
    for (const it of items) it.fn();
    for (const f of A.fx) D.text(g, f.text, f.x + 0.5, f.y + 0.5 - (1.3 - f.t) * 0.6, f.color);
    return { ow, oh, modern: D.modern, tilt: D.tilt, T };
  }
  const white2 = () => A.power > 0 && A.power < 2 && Math.floor(A.time * 6) % 2 === 0;
  function drawCrown(g, x, y, T) {
    const w = T * 1.6, h = T * 0.9;
    g.save(); g.translate(Math.round(x), Math.round(y));
    g.fillStyle = '#ffd23b'; g.strokeStyle = '#7a4a00'; g.lineWidth = Math.max(1, T / 12);
    g.beginPath();
    g.moveTo(-w / 2, h / 2); g.lineTo(-w / 2, -h / 4); g.lineTo(-w / 4, h / 8); g.lineTo(0, -h / 2); g.lineTo(w / 4, h / 8); g.lineTo(w / 2, -h / 4); g.lineTo(w / 2, h / 2);
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#ff3b6b'; g.fillRect(-T * 0.12, h * 0.05, T * 0.24, T * 0.24);
    g.restore();
  }

  function txt(s, x, y, color, size, align = 'center', base = 'middle') {
    ctx.font = `${size}px "Press Start 2P", monospace`; ctx.textAlign = align; ctx.textBaseline = base;
    ctx.lineWidth = Math.max(2, size * 0.25); ctx.strokeStyle = '#000'; ctx.strokeText(s, x, y);
    ctx.fillStyle = color; ctx.fillText(s, x, y);
  }

  function frame(dt, paused) {
    if (!A || !ctx) return;
    if (!paused) update(dt); else acc = 0;
    // Clássico: sirene contínua (mais grave com os fantasmas assustados)
    if (!paused && A.phase === 'play' && (A.game === 'classic' || A.game === 'lady')) Sfx.sirenOn(A.power > 0); else Sfx.stopSiren();

    const W = Render.W, H = Render.H, dpr = canvas.width / Math.max(1, W);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    if (A.phase === 'ending') { drawEnding(W, H); return; }
    if (A.phase === 'cutscene') { drawCutscene(W, H); return; }
    if (mania()) { drawMania(W, H, dt, paused); return; }
    const touchBottom = (Input.isTouch && H > W * 1.15) ? 230 : 0;
    const top = Math.max(30, Math.min(64, H * 0.08)), bot = Math.max(28, Math.min(56, H * 0.07));
    const area = { x: 6, y: top, w: W - 12, h: H - top - bot - touchBottom };
    const { ow, oh, modern, tilt: tiltPx } = drawLow();
    let k;
    if (modern) k = Math.min(area.w / ow, area.h / oh);
    else {
      const kd = Math.min(area.w / ow, area.h / oh) * dpr, ki = Math.floor(kd);
      k = (ki >= 1 && ki / kd >= 0.8 ? ki : kd) / dpr;
    }
    const dw = ow * k, dh = oh * k;
    const dx = Math.round((area.x + (area.w - dw) / 2) * dpr) / dpr, dy = Math.round((area.y + (area.h - dh) / 2) * dpr) / dpr;
    ctx.imageSmoothingEnabled = modern;
    ctx.drawImage(low, dx, dy, dw, dh);
    ctx.imageSmoothingEnabled = true;
    const tile = dw / A.maze.w;
    const dyM = dy + tiltPx * k; // topo do chão do labirinto (na visão inclinada fica mais baixo)

    // placar em cima
    const fs = Math.max(8, Math.min(18, top * 0.3));
    ctx.font = `${fs}px "Press Start 2P", monospace`; ctx.textBaseline = 'top';
    const two = A.players.length > 1;
    const cols = two ? [dx + dw * 0.17, dx + dw * 0.5, dx + dw * 0.83] : [dx + dw * 0.2, dx + dw * 0.55];
    const head = (s, x, color) => { ctx.textAlign = 'center'; ctx.fillStyle = color; ctx.fillText(s, x, top * 0.12); };
    const val = (s, x) => { ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(s, x, top * 0.12 + fs * 1.5); };
    const blink = Math.floor(A.time * 3) % 2 === 0 || A.phase !== 'play';
    const blink2 = (pi) => A.turns ? (A.cur !== pi || blink) : blink; // turnos: só quem está jogando pisca
    if (blink2(0)) head(two ? tr('arcP', 1) : '1UP', cols[0], A.players[0].color);
    val('' + A.players[0].score, cols[0]);
    head(tr('arcHi'), cols[1], '#ff4b4b');
    val('' + Math.max(A.hi, ...A.players.map(p => p.score)), cols[1]);
    if (two) { if (blink2(1)) head(tr('arcP', 2), cols[2], A.players[1].color); val('' + A.players[1].score, cols[2]); }

    // vidas, nível/round e créditos embaixo
    const by = dy + dh + 4, bh = Math.min(bot - 6, tile * 1.6);
    const SP = A.style === 'gba' ? Gba : Pix;
    ctx.imageSmoothingEnabled = false;
    A.players.forEach((pl, pi) => {
      const spr = SP.eater(pl.color, pi ? 4 : 3, 1, null, pl.variant), lk = bh / spr.height;
      const onField = A.eaters.some(e => e.p === pi && e.alive) && (A.phase === 'ready' || A.phase === 'play');
      const n = Math.max(0, Math.min(pl.lives - (onField && !remix() ? 1 : 0), 6));
      for (let i = 0; i < n; i++) {
        const x = pi ? dx + dw - tile * 1.5 - (i + 1) * bh * 1.05 : dx + tile * 1.5 + i * bh * 1.05;
        ctx.drawImage(spr, x, by, spr.width * lk, spr.height * lk);
      }
    });
    if (!remix()) {
      if (two) {
        const f = SP.fruit(Math.min(A.level - 1, FRUITS.length - 1)), fk = bh * 0.8 / f.height;
        ctx.drawImage(f, dx + dw / 2 + dw * 0.14, by + bh * 0.1, f.width * fk, f.height * fk);
      } else for (let i = 0; i < Math.min(A.level, 7); i++) {
        const f = SP.fruit(Math.min(A.level - 1 - i, FRUITS.length - 1)), fk = bh * 0.8 / f.height;
        ctx.drawImage(f, dx + dw - tile * 1.5 - (i + 1) * bh * 1.05, by + bh * 0.1, f.width * fk, f.height * fk);
      }
    }
    ctx.imageSmoothingEnabled = true;
    const fs2 = Math.max(7, fs * 0.8);
    ctx.font = `${fs2}px "Press Start 2P", monospace`; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe066'; ctx.textBaseline = 'middle';
    if (remix()) {
      ctx.fillText(tr('roundN', A.level, LAST_ROUND), dx + dw / 2 - fs2 * 4, by + bh / 2);
      ctx.fillStyle = GOLD; ctx.fillText(tr('crN', credits), dx + dw / 2 + fs2 * 5, by + bh / 2);
    } else ctx.fillText(tr('levelN', A.level), dx + dw / 2, by + bh / 2);

    // avisos no labirinto
    const s1 = Math.max(9, tile * 0.85);
    const cx = dx + dw / 2;
    if (A.phase === 'ready') {
      if (bossRound()) txt(tr('bossTitle'), cx, dyM + 9 * tile, '#ff4bd8', s1 * 1.1);
      else if (remix()) txt(tr('roundN', A.level, LAST_ROUND), cx, dyM + (A.maze.door.y - 2.3) * tile, '#7fe9ff', s1);
      else if (A.turns && A.outNote < 0) txt(tr('arcPlayerN', A.cur + 1), cx, dyM + (A.maze.door.y - 2.3) * tile, A.players[A.cur].color, s1);
      txt(tr('arcReady'), cx, dyM + (A.maze.door.y + 6) * tile, '#ffe23b', s1);
    }
    if (A.phase === 'ready' && A.outNote >= 0) txt(tr('arcP', A.outNote + 1) + ' GAME OVER', cx, dyM + (A.maze.door.y - 2.3) * tile, A.players[A.outNote].color, s1);
    if (A.phase === 'gameover') txt('GAME OVER', cx, dyM + (A.maze.door.y + 6) * tile, '#ff3b3b', s1);
    if (A.phase === 'continue') {
      const bw = Math.min(dw * 0.9, s1 * 26), bh2 = s1 * 9.8, bx = cx - bw / 2, byy = dy + dh / 2 - bh2 / 2;
      ctx.fillStyle = '#000000d0'; ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, byy, bw, bh2, 10) : ctx.rect(bx, byy, bw, bh2); ctx.fill(); ctx.stroke();
      txt(tr('contQ'), cx, byy + s1 * 1.6, '#ffffff', s1 * 1.1);
      if (credits > 0) {
        txt(String(Math.max(0, Math.ceil(A.phaseT))), cx, byy + s1 * 3.6, '#ff3b3b', s1 * 1.6);
        txt(tr('contYes'), cx, byy + s1 * 5.7, '#7fff8a', s1 * 0.8);
        txt(tr('contNo'), cx, byy + s1 * 7.3, '#ff8a8a', s1 * 0.8);
      } else txt(tr('noCredits'), cx, byy + s1 * 4.8, '#ff8a8a', s1 * 0.6);
      txt(tr('crN', credits), cx, byy + bh2 - s1 * 0.9, GOLD, s1 * 0.6);
    }
    if (A.phase === 'bossdown') txt(tr('bossDown'), cx, dyM + 9 * tile, '#ffd23b', s1 * 1.1);
    // jogador fora (Remix, com o outro ainda jogando)
    if (remix() && two && A.phase === 'play') {
      A.players.forEach((p, i) => { if (p.lives <= 0 && Math.floor(A.time * 2) % 2) txt(tr('arcP', i + 1) + ' GAME OVER', i ? dx + dw * 0.8 : dx + dw * 0.2, dy + tile * 0.6, p.color, s1 * 0.7); });
    }
    // vida do chefão
    if (A.boss && !A.boss.dead) {
      const bw = dw * 0.5, bx = cx - bw / 2, byy = dy + tile * 0.25, bhh = Math.max(6, tile * 0.45);
      ctx.fillStyle = '#000a'; ctx.fillRect(bx - 3, byy - 3, bw + 6, bhh + 6);
      ctx.fillStyle = '#3a1040'; ctx.fillRect(bx, byy, bw, bhh);
      ctx.fillStyle = A.boss.fright ? '#3b6bff' : '#ff4bd8'; ctx.fillRect(bx, byy, bw * A.boss.hp / A.boss.max, bhh);
    }
    // conquista desbloqueada
    if (A.banners.length) {
      const bn = A.banners[0], a = Math.min(1, bn.t * 3, (3.2 - bn.t) * 4);
      ctx.save(); ctx.globalAlpha = Math.max(0, a);
      const s = Math.max(8, Math.min(14, tile * 0.6)), bw = Math.min(dw * 0.95, s * 34), bx = cx - bw / 2, byy = dy + tile * 1.2;
      ctx.fillStyle = '#1a1030ee'; ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, byy, bw, s * 4, 8) : ctx.rect(bx, byy, bw, s * 4); ctx.fill(); ctx.stroke();
      txt('🏆 ' + tr('achUnlocked'), cx, byy + s * 1.2, GOLD, s * 0.8);
      txt(bn.text + '  +' + bn.cr + 'CR', cx, byy + s * 2.8, '#fff', s);
      ctx.restore();
    }
  }


  // ------------------------------------------------------------------ Comilão Mania: 3D na diagonal, câmera seguindo cada jogador
  function shadeHex(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
    return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  }
  const hashT = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  const SHX = 0.3, SQY = 0.8, ZUP = 0.78, ZSX = 0.3, WALLH = 0.7;
  function drawMania(W, H, dt, paused) {
    const two = A.players.length > 1;
    const views = [];
    if (!two) views.push({ r: { x: 0, y: 0, w: W, h: H }, p: 0 });
    else if (W >= H) { const hw = Math.floor(W / 2); views.push({ r: { x: 0, y: 0, w: hw - 2, h: H }, p: 0 }, { r: { x: hw + 2, y: 0, w: W - hw - 2, h: H }, p: 1 }); }
    else { const hh = Math.floor(H / 2); views.push({ r: { x: 0, y: 0, w: W, h: hh - 2 }, p: 0 }, { r: { x: 0, y: hh + 2, w: W, h: H - hh - 2 }, p: 1 }); }
    if (!A.cams) A.cams = [];
    for (const v of views) maniaView(v.r, v.p, dt);
    if (two) { ctx.fillStyle = '#000'; if (W >= H) ctx.fillRect(views[0].r.w, 0, 4, H); else ctx.fillRect(0, views[0].r.h, W, 4); }
  }
  function maniaView(R, pi, dt) {
    const m = A.maze, th = A.theme || MANIA_THEMES[0];
    // câmera: segue o Comilão do jogador (se ele saiu, segue o outro)
    const e = A.eaters.find(q => q.p === pi) || A.eaters[0];
    const cam = A.cams[pi] || (A.cams[pi] = { x: e ? e.x : m.pac.x, y: e ? e.y : m.pac.y });
    if (e) {
      if (Math.abs(e.x - cam.x) > m.w / 2) cam.x = e.x; // passou pelo portal
      const k = Math.min(1, dt * 7);
      cam.x += (e.x - cam.x) * k; cam.y += (e.y - cam.y) * k;
    }
    let T = Math.max(R.w, R.h * 1.15) / (A.players.length > 1 ? 11.5 : 14.5);
    let ox = R.x + R.w / 2, oy = R.y + R.h * 0.56;
    // 32 bits 3D: o cenário é desenhado em baixa resolução (1 casa ≈ 23 px, o tamanho dos
    // sprites 32 bits) e ampliado sem suavizar, com cara de pixel art
    const pixel = A.style === 'gba3d', fullR = R, fullT = T, mainCtx = ctx;
    let pf = 1;
    if (pixel) {
      pf = Math.max(1, T / 23);
      const lw = Math.ceil(R.w / pf), lh = Math.ceil(R.h / pf);
      if (!A.pxCv) A.pxCv = [];
      const c = A.pxCv[pi] || (A.pxCv[pi] = document.createElement('canvas'));
      if (c.width !== lw || c.height !== lh) { c.width = lw; c.height = lh; }
      ctx = c.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
      R = { x: 0, y: 0, w: lw, h: lh }; T = T / pf; ox = lw / 2; oy = lh * 0.56;
    }
    const P = (x, y, z) => ({ x: ox + ((x - cam.x) + (cam.y - y) * SHX + z * ZSX) * T, y: oy + ((y - cam.y) * SQY - z * ZUP) * T });
    const poly = (pts, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.closePath(); ctx.fill(); };
    ctx.save();
    ctx.beginPath(); ctx.rect(R.x, R.y, R.w, R.h); ctx.clip();
    const bg = ctx.createLinearGradient(0, R.y, 0, R.y + R.h); bg.addColorStop(0, th.bg[0]); bg.addColorStop(1, th.bg[1]);
    ctx.fillStyle = bg; ctx.fillRect(R.x, R.y, R.w, R.h);
    const tunnelRow = (y) => y >= 0 && y < m.h && m.tile(0, y) !== T_WALL;
    const out = (x) => x < 0 || x >= m.w;
    const isW = (x, y) => { if (y < 0 || y >= m.h) return false; if (out(x)) return (x === -1 || x === m.w) && !tunnelRow(y); return m.tile(x, y) === T_WALL; };
    const halfW = R.w / 2 / T, halfH = R.h / T / SQY;
    const y0 = Math.max(0, Math.floor(cam.y - halfH * 0.62) - 2), y1 = Math.min(m.h - 1, Math.ceil(cam.y + halfH * 0.5) + 2);
    const xr = (y) => { const c = cam.x - (cam.y - y) * SHX; return [Math.max(-1, Math.floor(c - halfW) - 2), Math.min(m.w, Math.ceil(c + halfW) + 2)]; };
    const flashMaze = A.phase === 'cleared' && Math.floor(A.time * 5) % 2 === 0;
    // chão
    for (let y = y0; y <= y1; y++) {
      const [a, b] = xr(y);
      for (let x = a; x <= b; x++) {
        if (out(x) || isW(x, y)) continue;
        const t = m.tile(x, y);
        poly([P(x - 0.5, y - 0.5, 0), P(x + 0.5, y - 0.5, 0), P(x + 0.5, y + 0.5, 0), P(x - 0.5, y + 0.5, 0)], t === T_HOUSE || t === T_DOOR ? shadeHex(th.floor[0], -0.3) : ((x + y) & 1) ? th.floor[0] : th.floor[1]);
      }
    }
    // sombras no chão (antes das paredes, que podem tapar): quanto mais alto, menor e mais clara
    const shadow = (it) => {
      if (Math.abs(it.x - cam.x) > m.w / 2) return;
      if (it.alive === false && !(A.phase === 'dying' && A.dying === it)) return;
      const z = it.z || 0, b = P(it.x, it.y, 0), k = Math.max(0.45, 1 - z * 0.35);
      ctx.fillStyle = `rgba(0,0,0,${(0.6 - Math.min(0.2, z * 0.15)).toFixed(3)})`;
      ctx.beginPath(); ctx.ellipse(b.x, b.y, T * 0.4 * k, T * 0.15 * k, 0, 0, Math.PI * 2); ctx.fill();
      if (z > 0.05) { // no ar: contorno claro marca o lugar onde vai cair
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = Math.max(1.5, T * 0.05);
        ctx.beginPath(); ctx.ellipse(b.x, b.y, T * 0.4 * k, T * 0.15 * k, 0, 0, Math.PI * 2); ctx.stroke();
      }
    };
    for (const q of A.eaters) shadow(q);
    for (const g of A.ghosts) if (!g.merged && !(g.gs === GS_EYES || g.gs === GS_ENTER)) shadow(g);
    // personagens (ordenados por fileira)
    const spr = [];
    for (const q of A.eaters) spr.push({ e: q, y: q.y });
    for (const g of A.ghosts) if (!g.merged) spr.push({ g, y: g.y });
    if (A.fruit) spr.push({ f: A.fruit, y: A.fruit.y });
    if (A.bonus) spr.push({ b: A.bonus, y: A.bonus.y });
    spr.sort((a, b) => a.y - b.y);
    let si = 0;
    const flash = A.power > 0 && A.power < 2 && Math.floor(A.time * 6) % 2 === 0;
    const drawSpr = (o) => {
      const it = o.e || o.g || o.f || o.b;
      let x = it.x;
      if (Math.abs(x - cam.x) > m.w / 2) return; // do outro lado do portal
      const z = it.z || 0, sc = T / Render.TS;
      if (o.f || o.b) { const b = P(x, it.y, 0); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(b.x, b.y, T * 0.3, T * 0.11, 0, 0, Math.PI * 2); ctx.fill(); }
      // esticar ao subir, amassar ao aterrissar; andando, um quique leve
      let sx = 1, sy = 1, bob = 0;
      const sinceLand = A.time - (it.landT == null ? -9 : it.landT);
      if (z > 0) { const st = Math.max(-0.12, Math.min(0.2, (it.vz || 0) * 0.026)); sy = 1 + st; sx = 1 - st * 0.6; }
      else if (sinceLand < 0.2) { const a = Math.sin((sinceLand / 0.2) * Math.PI) * 0.22; sy = 1 - a; sx = 1 + a * 0.8; }
      else if (o.e && it.dir && A.phase === 'play') bob = Math.abs(Math.sin(A.time * 12)) * 0.06;
      if (sinceLand < 0.3 && !o.f && !o.b) { // poeirinha da aterrissagem
        const b = P(x, it.y, 0), u = sinceLand / 0.3;
        ctx.fillStyle = `rgba(255,255,255,${(0.5 * (1 - u)).toFixed(3)})`;
        for (let i = 0; i < 6; i++) { const an = (i / 6) * Math.PI * 2; ctx.beginPath(); ctx.arc(b.x + Math.cos(an) * T * (0.3 + u * 0.35), b.y + Math.sin(an) * T * (0.11 + u * 0.13), T * 0.07 * (1 - u * 0.5), 0, Math.PI * 2); ctx.fill(); }
      }
      // Saltador: fica em cima de uma mola (comprime ao cair, estica pendurada no ar)
      let lift = 0;
      if (o.g && it.k === 4 && !(it.gs === GS_EYES || it.gs === GS_ENTER)) {
        let L;
        if (z > 0) L = 0.4 + Math.min(0.2, Math.max(0, it.vz || 0) * 0.03);
        else {
          const c = sinceLand < 0.25 ? Math.sin((sinceLand / 0.25) * Math.PI) * 0.18 : 0;
          const ready = it.jcd != null && it.jcd < 0.2 ? 0.05 : 0; // agacha antes de pular
          L = 0.42 - c - ready + Math.sin(A.time * 9 + it.x) * 0.02; lift = L + 0.12;
          sx = 1; sy = 1;
        }
        const top = z + lift - 0.12, n = pixel ? 4 : 7, rx = T * 0.21, ry = T * 0.08;
        ctx.lineCap = 'round';
        for (let i = n - 1; i >= 0; i--) {
          const c = P(x, it.y, top - (i / (n - 1)) * L);
          ctx.strokeStyle = '#3a3f55'; ctx.lineWidth = Math.max(2.5, T * 0.075);
          ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = i % 2 ? '#c9cee0' : '#eef1ff'; ctx.lineWidth = Math.max(1.2, T * 0.04);
          ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, ry, 0, 0.15, Math.PI - 0.15); ctx.stroke();
          ctx.strokeStyle = '#8a90a8';
          ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, ry, 0, Math.PI + 0.15, Math.PI * 2 - 0.15); ctx.stroke();
        }
        const bp = P(x, it.y, top - L); // base da mola
        ctx.fillStyle = '#4a4f66'; ctx.beginPath(); ctx.ellipse(bp.x, bp.y, rx * 1.15, ry * 1.2, 0, 0, Math.PI * 2); ctx.fill();
      }
      const foot = P(x, it.y, z + bob + lift);
      ctx.save(); ctx.translate(foot.x, foot.y); ctx.scale(sx, sy); ctx.translate(0.5 * ZSX * T, -0.5 * ZUP * T);
      ctx.scale(sc, sc);
      if (o.f && pixel) { const fs = Gba.fruit(o.f.type), k = Render.TS * 0.75 / fs.width; ctx.imageSmoothingEnabled = false; ctx.drawImage(fs, -fs.width * k / 2, -fs.height * k / 2 + Math.sin(A.time * 4) * 2, fs.width * k, fs.height * k); }
      else if (o.f) Render.drawFruit(ctx, 0, 0, o.f.type, A.time);
      else if (o.b) {
        if (!(o.b.t < 3 && Math.floor(A.time * 8) % 2)) {
          const TS = Render.TS, r = TS * (0.32 + 0.04 * Math.sin(A.time * 9)), yy = Math.sin(A.time * 4) * TS * 0.1;
          const gl = ctx.createRadialGradient(0, yy, 0, 0, yy, r * 2.2); gl.addColorStop(0, 'rgba(127,233,255,0.65)'); gl.addColorStop(1, 'rgba(127,233,255,0)');
          ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, yy, r * 2.2, 0, Math.PI * 2); ctx.fill();
          const bd = ctx.createRadialGradient(-r * 0.35, yy - r * 0.35, r * 0.1, 0, yy, r);
          bd.addColorStop(0, '#ffffff'); bd.addColorStop(0.5, '#bff6ff'); bd.addColorStop(1, '#39b8e6');
          ctx.fillStyle = bd; ctx.beginPath(); ctx.arc(0, yy, r, 0, Math.PI * 2); ctx.fill();
        }
      }
      else if (o.e) {
        const pl = A.players[it.p];
        if (it.inv > 0 && Math.floor(A.time * 10) % 2) { ctx.restore(); return; }
        const dying = !it.alive && A.phase === 'dying' && A.dying === it;
        if (!it.alive && !dying) { ctx.restore(); return; }
        const death = dying ? Math.min(1, (2.2 - A.phaseT) / 1.8) : null;
        Render.drawEaterSkin(ctx, it.face || 4, pl.color, A.phase === 'play' && it.dir ? A.time : 0.05, death, 0.8, pixel, pl.variant);
      } else {
        const g = it, col = g.color || A.ghostCols[g.k] || '#fff';
        Render.drawGhostSkin(ctx, g.dir || 2, col, A.time, { fright: g.fright && A.power > 0, flash, eyes: g.gs === GS_EYES || g.gs === GS_ENTER, q: 0.8 }, pixel);
      }
      ctx.restore();
    };
    for (let y = y0; y <= y1; y++) {
      const [a, b] = xr(y);
      // bolinhas da fileira
      for (let x = a; x <= b; x++) {
        if (out(x)) continue;
        const d = A.dots[m.idx(x, y)]; if (!d) continue;
        if (d === 1) {
          const q = P(x, y, 0.18); ctx.fillStyle = th.dot; ctx.beginPath(); ctx.arc(q.x, q.y, T * 0.08, 0, Math.PI * 2); ctx.fill();
        } else {
          const q = P(x, y, 0.32 + Math.sin(A.time * 4 + x) * 0.08);
          const gr = ctx.createRadialGradient(q.x - T * 0.06, q.y - T * 0.06, 1, q.x, q.y, T * 0.22);
          gr.addColorStop(0, '#fff'); gr.addColorStop(1, th.dot);
          ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(q.x, q.y, T * 0.2, 0, Math.PI * 2); ctx.fill();
        }
      }
      // porta da casinha
      if (m.door.y === y) poly([P(m.door.x - 0.5, y, 0), P(m.door.x + 0.5, y, 0), P(m.door.x + 0.5, y, 0.22), P(m.door.x - 0.5, y, 0.22)], '#ffb3e6');
      // personagens atrás desta fileira de blocos
      while (si < spr.length && spr[si].y < y - 0.5) drawSpr(spr[si++]);
      // blocos da fileira: da direita para a esquerda (a câmera está à esquerda)
      for (let x = b; x >= a; x--) {
        if (!isW(x, y)) continue;
        const pick = th.blocks[Math.floor(hashT(x, y) * th.blocks.length)];
        const top = flashMaze ? '#ffffff' : pick;
        if (!isW(x, y + 1)) poly([P(x - 0.5, y + 0.5, 0), P(x + 0.5, y + 0.5, 0), P(x + 0.5, y + 0.5, WALLH), P(x - 0.5, y + 0.5, WALLH)], shadeHex(top, -0.28));
        if (!isW(x - 1, y)) poly([P(x - 0.5, y - 0.5, 0), P(x - 0.5, y + 0.5, 0), P(x - 0.5, y + 0.5, WALLH), P(x - 0.5, y - 0.5, WALLH)], shadeHex(top, -0.45));
        poly([P(x - 0.5, y - 0.5, WALLH), P(x + 0.5, y - 0.5, WALLH), P(x + 0.5, y + 0.5, WALLH), P(x - 0.5, y + 0.5, WALLH)], top);
        // borda chanfrada: faixa clara atrás e à esquerda do topo, faixa escura na frente
        if (!isW(x, y - 1)) poly([P(x - 0.5, y - 0.5, WALLH), P(x + 0.5, y - 0.5, WALLH), P(x + 0.5, y - 0.38, WALLH), P(x - 0.5, y - 0.38, WALLH)], shadeHex(top, 0.35));
        if (!isW(x - 1, y)) poly([P(x - 0.5, y - 0.5, WALLH), P(x - 0.38, y - 0.5, WALLH), P(x - 0.38, y + 0.5, WALLH), P(x - 0.5, y + 0.5, WALLH)], shadeHex(top, 0.22));
        if (!isW(x, y + 1)) poly([P(x - 0.5, y + 0.4, WALLH), P(x + 0.5, y + 0.4, WALLH), P(x + 0.5, y + 0.5, WALLH), P(x - 0.5, y + 0.5, WALLH)], shadeHex(top, -0.12));
        if (pixel) { // contorno escuro de pixel art nas bordas expostas
          ctx.strokeStyle = shadeHex(top, -0.7); ctx.lineWidth = 1; ctx.beginPath();
          const ln = (p1, p2) => { ctx.moveTo(Math.round(p1.x) + 0.5, Math.round(p1.y) + 0.5); ctx.lineTo(Math.round(p2.x) + 0.5, Math.round(p2.y) + 0.5); };
          if (!isW(x, y + 1)) { ln(P(x - 0.5, y + 0.5, 0), P(x + 0.5, y + 0.5, 0)); ln(P(x - 0.5, y + 0.5, WALLH), P(x + 0.5, y + 0.5, WALLH)); }
          if (!isW(x - 1, y)) { ln(P(x - 0.5, y - 0.5, WALLH), P(x - 0.5, y + 0.5, WALLH)); ln(P(x - 0.5, y + 0.5, 0), P(x - 0.5, y + 0.5, WALLH)); }
          if (!isW(x, y - 1)) ln(P(x - 0.5, y - 0.5, WALLH), P(x + 0.5, y - 0.5, WALLH));
          if (!isW(x + 1, y)) ln(P(x + 0.5, y - 0.5, WALLH), P(x + 0.5, y + 0.5, WALLH));
          ctx.stroke();
        }
      }
      // portal no fim do túnel
      if (tunnelRow(y)) for (const px of [-0.55, m.w - 0.45]) {
        if (Math.abs(px - cam.x) > halfW + 3) continue;
        const c = P(px, y, 0.6), rx = T * 0.34, ry = T * 0.5;
        ctx.fillStyle = 'rgba(160,100,255,0.45)'; const bq = P(px, y, 0); ctx.beginPath(); ctx.ellipse(bq.x, bq.y, T * 0.45, T * 0.14, 0, 0, Math.PI * 2); ctx.fill();
        const gr = ctx.createRadialGradient(c.x, c.y, 1, c.x, c.y, ry);
        gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.3, '#a8f6ff'); gr.addColorStop(0.7, '#3f7bff'); gr.addColorStop(1, '#2a0d8a');
        ctx.fillStyle = '#3a2a5a'; ctx.beginPath(); ctx.ellipse(c.x, c.y, rx * 1.2, ry * 1.15, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = Math.max(1, T * 0.035);
        for (let arm = 0; arm < 3; arm++) { ctx.beginPath(); for (let i = 0; i <= 16; i++) { const t = i / 16, an = A.time * 3 + arm * 2.094 + t * 4.6; ctx.lineTo(c.x + Math.cos(an) * rx * t, c.y + Math.sin(an) * ry * t); } ctx.stroke(); }
      }
    }
    while (si < spr.length) drawSpr(spr[si++]);
    if (pixel) { // amplia a imagem pequena para a tela, sem suavizar
      ctx.restore(); const low = ctx.canvas; ctx = mainCtx;
      R = fullR; T = fullT; ox = R.x + R.w / 2; oy = R.y + R.h * 0.56;
      ctx.save(); ctx.beginPath(); ctx.rect(R.x, R.y, R.w, R.h); ctx.clip();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(low, 0, 0, low.width, low.height, R.x, R.y, low.width * pf, low.height * pf);
      ctx.imageSmoothingEnabled = true;
    }
    // pontuações flutuantes
    for (const f of A.fx) {
      if (Math.abs(f.x - cam.x) > halfW + 2) continue;
      const q = P(f.x, f.y, 1.4 + (1.3 - f.t) * 0.8);
      ctx.globalAlpha = Math.min(1, f.t / 0.4);
      txt(f.text, q.x, q.y, f.color, Math.max(9, T * 0.32));
      ctx.globalAlpha = 1;
    }
    // setas na borda apontando para fruta / superbolinha fora da tela
    const pointTo = (it, col, draw) => {
      let dx = wrapDx(it.x - cam.x, m.w);
      const hf = Math.max(9, Math.min(20, Math.min(R.w, R.h) * 0.035));
      const q = P(cam.x + dx, it.y, 0.5), mg = Math.max(22, T * 0.7), mx = Math.max(mg, hf * 2.2), my = Math.max(mg, hf * 4.6);
      if (q.x > R.x + mg && q.x < R.x + R.w - mg && q.y > R.y + mg && q.y < R.y + R.h - mg) return;
      const vx = q.x - ox, vy = q.y - oy;
      const kx = vx > 0 ? (R.x + R.w - mx - ox) / vx : vx < 0 ? (R.x + mx - ox) / vx : 1e9;
      const ky = vy > 0 ? (R.y + R.h - my - oy) / vy : vy < 0 ? (R.y + my - oy) / vy : 1e9;
      const k = Math.max(0, Math.min(kx, ky));
      const ax = ox + vx * k, ay = oy + vy * k, an = Math.atan2(vy, vx), sz = Math.max(10, T * 0.32) * (1 + 0.12 * Math.sin(A.time * 8));
      ctx.save(); ctx.translate(ax, ay);
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.arc(0, 0, sz * 1.25, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, sz * 0.14); ctx.stroke();
      draw(sz);
      ctx.rotate(an); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(sz * 1.95, 0); ctx.lineTo(sz * 1.35, -sz * 0.5); ctx.lineTo(sz * 1.35, sz * 0.5); ctx.closePath(); ctx.fill();
      ctx.restore();
    };
    if (A.phase === 'play') {
      if (A.fruit) pointTo(A.fruit, '#ffb8ff', (sz) => { ctx.save(); const k = sz * 1.5 / Render.TS; ctx.scale(k, k); Render.drawFruit(ctx, 0, 0, A.fruit.type, 0); ctx.restore(); });
      if (A.bonus) pointTo(A.bonus, '#7fe9ff', (sz) => { ctx.fillStyle = '#bff6ff'; ctx.beginPath(); ctx.arc(0, 0, sz * 0.55, 0, Math.PI * 2); ctx.fill(); });
    }
    // vinheta
    const vg = ctx.createRadialGradient(ox, oy, Math.min(R.w, R.h) * 0.35, ox, oy, Math.max(R.w, R.h) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = vg; ctx.fillRect(R.x, R.y, R.w, R.h);
    // placar desta tela
    const pl = A.players[pi], fs = Math.max(9, Math.min(20, Math.min(R.w, R.h) * 0.035));
    const pad = fs * 0.8;
    ctx.textBaseline = 'top';
    const blink = Math.floor(A.time * 3) % 2 === 0 || A.phase !== 'play';
    ctx.font = `${fs}px "Press Start 2P", monospace`; ctx.textAlign = 'left';
    const lab = A.players.length > 1 ? tr('arcP', pi + 1) : '1UP';
    ctx.lineWidth = 4; ctx.strokeStyle = '#000'; ctx.lineJoin = 'round';
    const outT = (t, x, y, c) => { ctx.strokeText(t, x, y); ctx.fillStyle = c; ctx.fillText(t, x, y); };
    if (blink) outT(lab, R.x + pad, R.y + pad, pl.color);
    outT(String(pl.score), R.x + pad, R.y + pad + fs * 1.4, '#fff');
    ctx.textAlign = 'right';
    outT(tr('arcHi'), R.x + R.w - pad, R.y + pad, '#ff4b4b');
    outT(String(Math.max(A.hi, ...A.players.map(q => q.score))), R.x + R.w - pad, R.y + pad + fs * 1.4, '#fff');
    // vidas e fase embaixo
    const onField = A.eaters.some(q => q.p === pi && q.alive) && (A.phase === 'ready' || A.phase === 'play');
    const lives = Math.max(0, Math.min(pl.lives - (onField ? 1 : 0), 6)), ls = fs * 1.6;
    for (let i = 0; i < lives; i++) {
      ctx.save(); ctx.translate(R.x + pad + ls * 0.6 + i * ls * 1.15, R.y + R.h - pad - ls * 0.6); const k = ls / Render.TS; ctx.scale(k, k);
      Render.drawEaterSkin(ctx, 4, pl.color, 0.1, null, 0, pixel, pl.variant); ctx.restore();
    }
    ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    outT(tr('levelN', A.level), R.x + R.w - pad, R.y + R.h - pad, '#ffe066');
    // quantas bolinhas ainda faltam (não dá para ver o mapa inteiro)
    {
      const left = Math.max(0, A.remaining), bx = R.x + R.w / 2, by = R.y + R.h - pad - fs * 0.5;
      const label = tr('maniaDotsLeft', left);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const tw = ctx.measureText(label).width + fs * 2.2;
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(bx - tw / 2, by - fs * 0.95, tw, fs * 1.9);
      ctx.fillStyle = A.theme ? A.theme.dot : '#ffe0b0';
      ctx.beginPath(); ctx.arc(bx - tw / 2 + fs * 0.85, by, fs * 0.32, 0, Math.PI * 2); ctx.fill();
      outT(label, bx + fs * 0.45, by + 1, left <= 20 ? '#ff8a5c' : '#ffffff');
    }
    // avisos
    const cx = R.x + R.w / 2, cyy = R.y + R.h * 0.42, s1 = Math.max(12, Math.min(30, R.w / 18));
    if (A.phase === 'ready') {
      txt(tr('levelN', A.level), cx, cyy - s1 * 1.6, '#7fe9ff', s1 * 0.75);
      txt(tr('arcReady'), cx, cyy, '#ffe23b', s1);
      if (A.level === 1 || A.phaseT > 3) txt(tr('maniaJumpHint'), cx, cyy + s1 * 1.8, '#ffffff', s1 * 0.45);
      if (A.outNote >= 0) txt(tr('arcP', A.outNote + 1) + ' GAME OVER', cx, cyy + s1 * 3, A.players[A.outNote].color, s1 * 0.6);
    }
    if (A.phase === 'gameover') txt('GAME OVER', cx, cyy, '#ff3b3b', s1);
    if (A.phase === 'cleared') txt(tr('maniaClear'), cx, cyy, '#7dffb0', s1 * 0.9);
    if (A.notice && A.phase === 'play' && Math.floor(A.notice.t * 4) % 2 === 0 || (A.notice && A.notice.t < 1.6 && A.phase === 'play')) {
      const ns = Math.max(10, Math.min(22, R.w / 30)), ny = R.y + R.h * 0.2;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(R.x, ny - ns * 1.1, R.w, ns * 2.2);
      txt(A.notice.text, cx, ny, A.notice.color, ns);
    }
    if (pl.lives <= 0 && A.phase === 'play' && A.players.length > 1) txt(tr('arcP', pi + 1) + ' GAME OVER', cx, cyy, pl.color, s1 * 0.7);
    ctx.restore();
  }

  // Comilona: cenas curtas entre as fases (originais)
  function drawCutscene(W, H) {
    const g = ctx, t = A.cutT, SP = A.style === 'gba' ? Gba : Pix;
    const ts = Math.max(8, Math.min(W / 18, H / 11)), k = ts / SP.T8, cy = H * 0.55;
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    g.imageSmoothingEnabled = false;
    const put = (spr, x, y, sc = 1) => { const w = spr.width * k * sc, hh = spr.height * k * sc; g.drawImage(spr, Math.round(x - w / 2), Math.round(y - hh / 2), w, hh); };
    const P1 = A.players[0].color, P2 = (A.players[1] || {}).color || DEF_LADY[1];
    const lady = (x, y, d) => put(SP.eater(P1, d, Math.floor(A.time * 14) % 4, null, 'lady'), x, y);
    const kid = (x, y, d) => put(SP.eater(P2, d, Math.floor(A.time * 14) % 4, null, 'kid'), x, y, 0.85);
    const ghost = (x, y, k2, d, mode) => put(SP.ghost(A.ghostCols[k2], d, Math.floor(A.time * 8), mode || 'n'), x, y);
    const L = -ts * 2, R = W + ts * 2, lerp = (a, b, u) => a + (b - a) * Math.max(0, Math.min(1, u));
    let title = '';
    if (A.cut === 1) { // pega-pega: fogem dela, depois ela persegue
      title = tr('cut1');
      if (t < 3.4) { const x = lerp(L, R, t / 3.2); lady(x, cy, 4); ghost(x - ts * 2.6, cy, 0, 4); ghost(x - ts * 4.6, cy, 1, 4); }
      else { const u = (t - 3.6) / 3.2, x = lerp(R + ts * 4, L - ts * 4, u); ghost(x - ts * 4.2, cy, 0, 3, 'f'); ghost(x - ts * 2.4, cy, 1, 3, 'f'); lady(x, cy, 3); }
    } else if (A.cut === 2) { // a fruta fujona
      title = tr('cut2');
      if (t < 3.6) { const x = lerp(L, R, t / 3.4); put(SP.fruit(Math.floor(A.level / 2) % FRUITS.length), x + ts * 2.6, cy - Math.abs(Math.sin(A.time * 7)) * ts * 1.2); kid(x, cy, 4); ghost(x - ts * 3, cy, 3, 4); }
      else { const u = (t - 3.8) / 3.2, x = lerp(R + ts * 3, L - ts * 3, u); ghost(x - ts * 2.6, cy, 3, 3, 'f'); kid(x, cy, 3); }
    } else { // piquenique: os dois se encontram e espantam os fantasmas
      title = tr('cut3');
      const mx = W / 2, u = t / 2.6;
      lady(lerp(L, mx - ts * 1.4, u), cy, 4); kid(lerp(R, mx + ts * 1.4, u), cy, 3);
      if (t > 2.6) { // coração
        const hs = Math.max(2, Math.round(ts / 5)), hx = mx, hy = cy - ts * 2.4 - Math.min(1, t - 2.6) * ts * 0.6;
        const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
        g.fillStyle = '#ff4b8b';
        HEART.forEach((row, yy) => [...row].forEach((c, xx) => { if (c === '#') g.fillRect(hx + (xx - 3.5) * hs, hy + yy * hs, hs, hs); }));
      }
      if (t > 3.4) {
        const v = (t - 3.4) / 1.4, scared = t > 4.9;
        const gx1 = scared ? lerp(mx - ts * 4.5, L, (t - 4.9) / 1.4) : lerp(L, mx - ts * 4.5, v), gx2 = scared ? lerp(mx + ts * 4.5, R, (t - 4.9) / 1.4) : lerp(R, mx + ts * 4.5, v);
        ghost(gx1, cy, 0, scared ? 3 : 4, scared ? 'f' : 'n'); ghost(gx2, cy, 2, scared ? 4 : 3, scared ? 'f' : 'n');
      }
    }
    g.imageSmoothingEnabled = true;
    txt(title, W / 2, H * 0.22, '#ffe066', Math.max(10, Math.min(26, W / 30)));
    if (A.cutT > 0.6) txt(tr('cutSkip'), W / 2, H * 0.88, '#8890b0', Math.max(8, Math.min(14, W / 60)));
  }

  // final: depois de derrotar o Rei Fantasma
  function drawEnding(W, H) {
    const t = 16 - A.phaseT;
    const g = ctx;
    const grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, '#120830'); grd.addColorStop(1, '#2a0a3d');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    // estrelinhas
    for (let i = 0; i < 70; i++) {
      const x = (i * 97.3) % W, y = (i * 53.7 + t * 12 * (1 + i % 3)) % H;
      g.fillStyle = i % 5 ? '#ffffff66' : '#ffd23b'; g.fillRect(x, y, 2, 2);
    }
    const s = Math.max(10, Math.min(26, W / 30));
    const lines = tr('endingLines');
    lines.forEach((ln, i) => {
      const y = H * 0.95 - t * H * 0.075 + i * s * 2.4;
      if (y < -s || y > H + s) return;
      txt(ln, W / 2, y, i === 0 ? '#ffd23b' : '#fff', i === 0 ? s * 1.4 : s * 0.75);
    });
    // desfile: Comilões correndo atrás dos fantasmas assustados
    const SP = A.style === 'gba' ? Gba : Pix;
    const k = Math.max(2, Math.round(H / 220)), y0 = H * 0.18;
    const x0 = ((t * W * 0.14) % (W * 1.6)) - W * 0.3;
    g.imageSmoothingEnabled = false;
    const putS = (spr, x) => g.drawImage(spr, Math.round(x - spr.width * k / 2), Math.round(y0 - spr.height * k / 2), spr.width * k, spr.height * k);
    A.players.forEach((p, i) => putS(SP.eater(p.color, 4, Math.floor(t * 14) % 4, null, p.variant), x0 - i * 24 * k));
    A.ghostCols.concat([GOLD]).forEach((c, i) => putS(SP.ghost(c, 4, Math.floor(t * 8), 'f'), x0 + (30 + i * 22) * k));
    g.imageSmoothingEnabled = true;
  }

  function music() {
    if (!A || A.game === 'classic' || A.game === 'lady') return null; // no Clássico (e na Comilona) toca a sirene, como nos fliperamas
    if (A.phase === 'ending') return 'menu';
    if (A.phase !== 'play' && A.phase !== 'ready') return null;
    if (A.power > 0 && A.phase === 'play') return 'power';
    return A.maze.music || 'stage0';
  }

  function achievements() {
    const l = L();
    return ACH.map(a => ({ id: a.id, name: a.n[l], desc: a.d[l], cr: a.cr, done: achDone.includes(a.id) }));
  }

  return {
    start, stop, init, frame, music, continueGame, achievements, DEF_GHOSTS, DEF_EATERS, DEF_LADY, GOLD,
    set onOver(f) { onOver = f; },
    get credits() { return credits; },
    get style() { return A ? A.style : 'pixel'; }, set style(v) { if (A) A.style = v; },
    get active() { return !!A; }, get state() { return A; },
    hiscore: (game) => store.get('cv-hi-' + game, 0),
  };
})();
