// Labirintos originais do Comilão Versus
// '#' parede  '.' bolinha  'o' superbolinha  ' ' caminho vazio
// '-' porta da casa dos fantasmas  'G' casa dos fantasmas  'P' início do Comilão
const T_PATH = 0, T_WALL = 1, T_DOOR = 2, T_HOUSE = 3;

const MAZE_DEFS = [
  {
    name: 'Neon City', theme: 4, icon: '🌃', music: 'stage0',
    wall: '#8b5cff', wallDark: '#1a0f3d', dot: '#ffe9c7',
    rows: [
      '###########################',
      '#o..........###..........o#',
      '#.####.####.###.####.####.#',
      '#.####.####.....####.####.#',
      '#......####.###.####......#',
      '###.##......###......##.###',
      '###.##.####.....####.##.###',
      '#......####.###.####......#',
      '#.####......###......####.#',
      '#.####.###.......###.####.#',
      '#......###.##-##.###......#',
      '######.....#GGG#.....######',
      '      .###.#GGG#.###.      ',
      '######.###.#####.###.######',
      '#......###...P...###......#',
      '#.####.###.#####.###.####.#',
      '#.####.....#####.....####.#',
      '#o..##.###.......###.##..o#',
      '###.##.###.##.##.###.##.###',
      '#......#...........#......#',
      '#.####.#.####.####.#.####.#',
      '#.####.#.####.####.#.####.#',
      '#.........#.....#.........#',
      '#.#######.#.###.#.#######.#',
      '#.........................#',
      '###########################',
    ],
  },
  {
    name: 'Enchanted Grove', theme: 0, icon: '🌳', music: 'stage1',
    wall: '#3fcf5a', wallDark: '#0b3014', dot: '#fff3d1',
    rows: [
      '###########################',
      '#.....#.............#.....#',
      '#o###.#.#####.#####.#.###o#',
      '#.......#.........#.......#',
      '#.###.###.###.###.###.###.#',
      '#...#.....#.....#.....#...#',
      '###.#####.#.###.#.#####.###',
      '#.........#.....#.........#',
      '#.###.###.#.###.#.###.###.#',
      '#.........................#',
      '#.###.###..##-##..###.###.#',
      '#.###.#....#GGG#....#.###.#',
      '     ...####GGG####...     ',
      '#.###.#.###########.#.###.#',
      '#.....#......P......#.....#',
      '#.#.####.###.#.###.####.#.#',
      '#...#.....##...##.....#...#',
      '###.#.###.###.###.###.#.###',
      '#o..#.....#.....#.....#..o#',
      '#.###.###.#.###.#.###.###.#',
      '#.....#.............#.....#',
      '#.###.#.#####.#####.#.###.#',
      '#.###.#.#####.#####.#.###.#',
      '#.......#.........#.......#',
      '#.........................#',
      '###########################',
    ],
  },
  {
    name: 'Wooden Pier', theme: 5, icon: '⚓', music: 'stage5',
    wall: '#3a8cff', wallDark: '#0a2148', dot: '#fff3c4',
    half: [
      '##############',
      '#o.....#......',
      '#.####.#.####.',
      '#......#......',
      '###.##...##.##',
      '#.....#.#.....',
      '#.###.#.#.###.',
      '#.#.......#...',
      '#.#.#####.#.##',
      '#.............',
      '#.##.###.#.##-',
      '#.##.###.#.#GG',
      '  .........#GG',
      '###.##.#.#.###',
      '#......#.....P',
      '#.####.#.#####',
      '#.............',
      '##.#.####.##.#',
      '#o.#......#...',
      '#..#.####.#.##',
      '##.#...#......',
      '#..###.#.####.',
      '#.#....#.#....',
      '#.#.##.#.#.##.',
      '#.............',
      '##############',
    ],
  },
  {
    name: 'Haunted Graveyard', theme: 6, icon: '🪦', music: 'stage3',
    wall: '#8fb39a', wallDark: '#18241c', dot: '#e8ffe8',
    half: [
      '##############',
      '#.............',
      '#o##.##.##.##.',
      '#.............',
      '#.##.#.##.#.##',
      '#....#....#...',
      '##.#.####.#.#.',
      '#..#......#.#.',
      '#.##.####.#.#.',
      '#....#........',
      '#.##.#.###.##-',
      '#.##.#.###.#GG',
      '  .........#GG',
      '#.#.###.##.###',
      '#.#.....#....P',
      '#.###.#.#.####',
      '#o....#.......',
      '###.#.###.#.#.',
      '#...#.....#...',
      '#.#.#.###.##.#',
      '#.#...#.......',
      '#.###.#.#.##.#',
      '#.....#.#....#',
      '#.##.##.####.#',
      '#.............',
      '##############',
    ],
  },
  {
    name: 'Old Mansion', theme: 7, icon: '🕯️', music: 'stage4',
    wall: '#e0a85a', wallDark: '#3a1e0a', dot: '#fff6dc',
    half: [
      '##############',
      '#............#',
      '#.####.#####.#',
      '#.#..#.#...#..',
      '#.#..#.#.#.#.#',
      '#o.....#.#...#',
      '###.#.##.###.#',
      '#...#.........',
      '#.#####.#####.',
      '#.............',
      '#.###.##.#.##-',
      '#.#...##.#.#GG',
      '  ..#....#.#GG',
      '#.#.#.##.#.###',
      '#.....##.....P',
      '###.#....####.',
      '#...####.#....',
      '#.#......#.##.',
      '#o#.####.#....',
      '#...#..#.#.##.',
      '###.#.........',
      '#...####.####.',
      '#.#......#....',
      '#.#.####.#.##.',
      '#.............',
      '##############',
    ],
  },
  {
    name: 'Pillar Temple', theme: 8, icon: '🏛️', music: 'stage2',
    wall: '#3fd0ff', wallDark: '#2a1a0c', dot: '#fff1b8',
    half: [
      '##############',
      '#.............',
      '#.#.#.#.#.#.#.',
      '#o............',
      '#.#.#.#.#.#.#.',
      '#.............',
      '#.#.#.#.#.#.#.',
      '#.............',
      '####.###.###.#',
      '#.............',
      '#.##.#.#.#.##-',
      '#.##.#.#.#.#GG',
      '  ...#...#.#GG',
      '###.##.#.#.###',
      '#............P',
      '#.#.#.#.#.####',
      '#.............',
      '#.#.#.#.#.#.#.',
      '#o............',
      '#.#.#.#.#.#.#.',
      '#.............',
      '#.#.#.#.#.#.#.',
      '#.............',
      '#.###.###.##.#',
      '#.............',
      '##############',
    ],
  },
];

// labirintos descritos pela metade esquerda (coluna 13 = centro) são espelhados
(function () {
  // metades espelhadas (coluna 13 = centro)
  for (const d of MAZE_DEFS) if (d.half) d.rows = d.half.map(s => s + s.slice(0, 13).split('').reverse().join(''));
})();
const N_STAGES = MAZE_DEFS.length;

function parseMaze(def) {
  const rows = def.rows;
  const h = rows.length, w = rows[0].length;
  const tiles = new Uint8Array(w * h);
  const dots0 = new Uint8Array(w * h);
  let pac = null, door = null;
  const house = [];
  let total = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x] || '#';
      const i = y * w + x;
      switch (ch) {
        case '#': tiles[i] = T_WALL; break;
        case '.': tiles[i] = T_PATH; dots0[i] = 1; total++; break;
        case 'o': tiles[i] = T_PATH; dots0[i] = 2; total++; break;
        case 'P': tiles[i] = T_PATH; pac = { x, y }; break;
        case '-': tiles[i] = T_DOOR; door = { x, y }; break;
        case 'G': tiles[i] = T_HOUSE; house.push({ x, y }); break;
        default: tiles[i] = T_PATH;
      }
    }
  }
  const m = {
    name: def.name, theme: def.theme, icon: def.icon, music: def.music, wall: def.wall, wallDark: def.wallDark, dotColor: def.dot,
    w, h, tiles, dots0, pac, door, house, total,
    houseY: door.y + 1.5,
  };
  m.tile = (x, y) => {
    if (y < 0 || y >= h) return T_WALL;
    x = ((x % w) + w) % w;
    return tiles[y * w + x];
  };
  m.idx = (x, y) => y * w + (((x % w) + w) % w);
  // distância até a porta (para os olhinhos voltarem para casa)
  m.doorDist = bfs(m, [door], (t) => t !== T_WALL);
  return m;
}

// BFS genérico no grid (com túnel horizontal)
function bfs(m, sources, pass) {
  const { w, h } = m;
  const dist = new Int16Array(w * h).fill(-1);
  const q = new Int32Array(w * h);
  let qh = 0, qt = 0;
  for (const s of sources) {
    const sx = ((Math.round(s.x) % w) + w) % w, sy = Math.round(s.y);
    if (sy < 0 || sy >= h) continue;
    const i = sy * w + sx;
    if (dist[i] === -1) { dist[i] = 0; q[qt++] = i; }
  }
  while (qh < qt) {
    const i = q[qh++];
    const x = i % w, y = (i / w) | 0;
    const d = dist[i] + 1;
    for (let k = 1; k <= 4; k++) {
      const ny = y + DY[k];
      if (ny < 0 || ny >= h) continue;
      const nx = (x + DX[k] + w) % w;
      const ni = ny * w + nx;
      if (dist[ni] !== -1) continue;
      if (!pass(m.tiles[ni], nx, ny)) continue;
      dist[ni] = d; q[qt++] = ni;
    }
  }
  return dist;
}

// direções: 0 nenhuma, 1 cima, 2 baixo, 3 esquerda, 4 direita
const DX = [0, 0, 0, -1, 1];
const DY = [0, -1, 1, 0, 0];
const OPP = [0, 2, 1, 4, 3];
