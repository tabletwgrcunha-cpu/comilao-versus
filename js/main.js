// Fluxo do app: menus, partidas locais, online (anfitrião/convidado) e modo celular
(() => {
  const $ = (s) => document.querySelector(s);
  const canvas = $('#game');
  Render.init(canvas);
  Input.setupTouch(canvas);
  Input.setupDpad($('#dpad'));
  if (Input.isTouch) document.body.classList.add('touch');
  document.querySelectorAll('[data-rotate]').forEach(b => b.addEventListener('click', () => { Sfx.click(); Viewport.toggle(); }));

  // modo: menu | local | classic | host | client
  let mode = 'menu';
  let game = null, S = null, cfgLast = null, paused = false;
  let slots = null;              // [{type:'local'|'bot'|'remote', device, conn, dir}]
  let hostNet = null, clientNet = null;
  let phoneMode = false, phoneConn = null, phoneDir = 0;
  let myRole = null, mySlot = -1;
  let lastSnap = 0, lastRev = -1, pendingEv = [];
  let lastSentDir = -1, lastSentT = 0;
  let resultsShown = false;

  // ------------------------------------------------------------ util de tela
  function show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
    if (id === 'scr-title') animateMascots();
  }
  let toastT = 0;
  function toast(msg, ms = 2800) {
    const t = $('#toast'); t.textContent = msg; t.style.display = 'block';
    clearTimeout(toastT); toastT = setTimeout(() => t.style.display = 'none', ms);
  }
  function fullscreen() {
    const d = document;
    if (!d.fullscreenElement) (d.documentElement.requestFullscreen || d.documentElement.webkitRequestFullscreen || (() => {})).call(d.documentElement);
    else (d.exitFullscreen || d.webkitExitFullscreen).call(d);
  }
  // QR Code com o link que já entra na sala
  function joinUrl(code) {
    const u = location.href.split('#')[0].split('?')[0];
    return u + '?sala=' + code + (Net.useBC ? '&bc=1' : '');
  }
  function drawQR(canvasSel, code) {
    const c = $(canvasSel);
    try {
      const qr = qrcode(0, 'M'); qr.addData(joinUrl(code)); qr.make();
      const n = qr.getModuleCount(), q = 2, cell = Math.floor(c.width / (n + q * 2));
      const off = Math.floor((c.width - cell * (n + q * 2)) / 2);
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = '#000';
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) g.fillRect(off + (x + q) * cell, off + (y + q) * cell, cell, cell);
      c.classList.add('ready');
    } catch (e) { c.classList.remove('ready'); }
  }
  const colorDot = (i) => `<span class="dot" style="background:${PLAYER_COLORS[i]}"></span>`;

  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
    Sfx.unlock(); Sfx.click();
    const go = b.dataset.go;
    if (go === 'title') { cleanupAll(); show('scr-title'); }
    else if (go === 'local') openLocal(false);
    else if (go === 'phonehost') openLocal(true);
    else if (go === 'solo') show('scr-solo');
    else if (go === 'online') { $('#onlineStatus').textContent = ''; show('scr-online'); }
    else if (go === 'join') { $('#onlineStatus').textContent = ''; show('scr-online'); setTimeout(() => $('#joinCode').focus(), 50); }
    else if (go === 'howto') show('scr-howto');
  }));
  $('#btnFsTitle').onclick = fullscreen;
  $('#btnFs').onclick = fullscreen;

  // mascotes animados no título
  let mascotRaf = 0;
  function animateMascots() {
    cancelAnimationFrame(mascotRaf);
    const c = $('#mascots'), g = c.getContext('2d');
    const tick = (now) => {
      if (!$('#scr-title').classList.contains('on')) return;
      const t = now / 1000;
      g.clearRect(0, 0, c.width, c.height);
      const x0 = ((t * 60) % 520) - 60;
      g.save(); g.scale(1.6, 1.6);
      Render.drawEater(g, x0 / 1.6 + 75, 22, 4, PLAYER_COLORS[0], t, null);
      [1, 2, 3].forEach((i, k) => Render.drawGhost(g, x0 / 1.6 + 30 - k * 24, 22, 4, PLAYER_COLORS[i], t, {}));
      g.restore();
      mascotRaf = requestAnimationFrame(tick);
    };
    mascotRaf = requestAnimationFrame(tick);
  }
  animateMascots();

  // ------------------------------------------------------------ config local / modo celular
  MAZE_DEFS.forEach((m, i) => { const o = document.createElement('option'); o.value = i; o.textContent = m.name; $('#localMaze').appendChild(o); });
  let localSlots = [{ type: 'local', device: 'kb:main' }, { type: 'bot' }, { type: 'bot' }, { type: 'bot' }];

  function renderLocalSlots() {
    const box = $('#slots'); box.innerHTML = '';
    localSlots.forEach((s, i) => {
      const row = document.createElement('div'); row.className = 'row';
      const opts = ['<option value="bot">🤖 Bot</option>'].concat(Input.DEVICES.map(d => `<option value="${d.id}">${d.label}</option>`));
      row.innerHTML = `<span class="tag" style="color:${PLAYER_COLORS[i]}">${colorDot(i)}J${i + 1}</span><select>${opts.join('')}</select>`;
      const sel = row.querySelector('select');
      sel.value = s.type === 'bot' ? 'bot' : s.device;
      sel.onchange = () => { localSlots[i] = sel.value === 'bot' ? { type: 'bot' } : { type: 'local', device: sel.value }; checkLocal(); };
      box.appendChild(row);
    });
    checkLocal();
  }
  function deviceConflict(list) {
    const used = [];
    for (const s of list) {
      if (s.type !== 'local') continue;
      const ds = s.device === 'kb:main' ? ['kb:arrows', 'kb:wasd'] : [s.device];
      for (const d of ds) { if (used.includes(d)) return true; used.push(d); }
    }
    return false;
  }
  function setOpt(id, humans) {
    const ok = humans >= 2;
    $('#' + id).disabled = !ok;
    $('#' + id + 'Row').classList.toggle('off', !ok);
  }
  function checkLocal() {
    setOpt('localNoBot', localSlots.filter(s => s.type === 'local').length);
    let w = '';
    if (deviceConflict(localSlots)) w = 'Dois jogadores estão usando as mesmas teclas/controle!';
    if (phoneMode && !phoneConn) w = w || 'Conecte o celular para começar.';
    $('#localWarn').textContent = w;
  }

  function openLocal(phone) {
    cleanupAll();
    phoneMode = phone;
    $('#localTitle').textContent = phone ? 'MODO CELULAR' : 'VERSUS LOCAL';
    $('#phoneBox').style.display = phone ? 'block' : 'none';
    renderLocalSlots();
    show('scr-local');
    if (phone) {
      $('#phoneCode').textContent = '····'; $('#phoneQR').classList.remove('ready');
      $('#phoneStatus').textContent = 'Criando sala...'; $('#phoneStatus').className = 'status';
      hostNet = Net.host({
        onReady: (code) => { $('#phoneCode').textContent = code; drawQR('#phoneQR', code); $('#phoneStatus').textContent = 'Aguardando o celular...'; },
        onData: (conn, m) => {
          if (m.t === 'hello') {
            if (phoneConn && phoneConn !== conn) { hostNet.send(conn, { t: 'full', why: 'Já tem um celular conectado.' }); return; }
            phoneConn = conn;
            hostNet.send(conn, { t: 'welcome', role: 'phone' });
            $('#phoneStatus').textContent = '✔ Celular conectado!';
            checkLocal();
            if (game) hostNet.send(conn, startMsg(-1, 'phone'));
            toast('📱 Celular conectado!');
          } else if (m.t === 'in' && conn === phoneConn) phoneDir = m.d | 0;
          else if (m.t === 'go' && conn === phoneConn && game) game.go();
        },
        onLeave: (conn) => {
          if (conn === phoneConn) {
            phoneConn = null; phoneDir = 0;
            $('#phoneStatus').textContent = 'Celular desconectado. Aguardando...';
            checkLocal();
            toast('📱 Celular desconectou! Use o mesmo código para reconectar.', 4000);
          }
        },
        onError: (msg) => { $('#phoneStatus').textContent = msg; $('#phoneStatus').className = 'status err'; },
      });
    }
  }
  $('#btnBackLocal').onclick = () => { cleanupAll(); show('scr-title'); };
  $('#btnStartLocal').onclick = () => {
    Sfx.unlock();
    if (deviceConflict(localSlots)) { checkLocal(); return; }
    if (phoneMode && !phoneConn) { checkLocal(); return; }
    const mz = +$('#localMaze').value;
    slots = localSlots.map(s => Object.assign({}, s));
    startGame('local', {
      mode: 'versus', target: +$('#localTarget').value, phoneMode,
      noBotPac: $('#localNoBot').checked && !$('#localNoBot').disabled,
      players: slots.map(s => ({ kind: s.type === 'bot' ? 'bot' : 'human' })),
      mazeOrder: mz >= 0 ? [mz] : shuffled([0, 1, 2]),
    });
  };
  function shuffled(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // ------------------------------------------------------------ um jogador
  $('#btnClassic').onclick = () => {
    Sfx.unlock(); phoneMode = false;
    slots = [{ type: 'local', device: 'any' }, { type: 'bot' }, { type: 'bot' }, { type: 'bot' }];
    startGame('classic', { mode: 'classic', players: slots.map((s, i) => ({ kind: i ? 'bot' : 'human' })), mazeOrder: [0, 1, 2] });
  };
  $('#btnModern').onclick = () => {
    Sfx.unlock(); phoneMode = false;
    slots = [{ type: 'local', device: 'any' }, { type: 'bot' }, { type: 'bot' }, { type: 'bot' }];
    startGame('local', { mode: 'versus', target: +$('#soloTarget').value, players: slots.map((s, i) => ({ kind: i ? 'bot' : 'human' })), mazeOrder: shuffled([0, 1, 2]) });
  };

  // ------------------------------------------------------------ online: anfitrião
  $('#btnCreateRoom').onclick = () => {
    Sfx.unlock(); cleanupAll();
    phoneMode = false;
    slots = [{ type: 'local', device: 'any' }, { type: 'bot' }, { type: 'bot' }, { type: 'bot' }];
    $('#lobbyCode').textContent = '····'; $('#lobbyQR').classList.remove('ready');
    $('#lobbyStatus').textContent = 'Criando sala...'; $('#lobbyStatus').className = 'status';
    renderLobby();
    show('scr-lobby');
    hostNet = Net.host({
      onReady: (code) => { $('#lobbyCode').textContent = code; drawQR('#lobbyQR', code); $('#lobbyStatus').textContent = 'Sala aberta! Esperando jogadores...'; broadcastLobby(); },
      onData: (conn, m) => {
        if (m.t === 'hello') {
          if (game) { hostNet.send(conn, { t: 'full', why: 'A partida já começou. Espere a próxima!' }); return; }
          const i = slots.findIndex((s, k) => k > 0 && s.type === 'bot');
          if (i < 0) { hostNet.send(conn, { t: 'full', why: 'A sala está cheia (4 jogadores).' }); return; }
          slots[i] = { type: 'remote', conn, dir: 0, touch: !!m.touch };
          hostNet.send(conn, { t: 'welcome', role: 'player', slot: i });
          renderLobby(); broadcastLobby();
          toast(`J${i + 1} entrou na sala!`);
        } else if (m.t === 'in') {
          const s = slots && slots.find(s => s.conn === conn);
          if (s) s.dir = m.d | 0;
        }
      },
      onLeave: (conn) => {
        if (!slots) return;
        const i = slots.findIndex(s => s.conn === conn);
        if (i < 0) return;
        slots[i] = { type: 'bot' };
        if (game) { game.players[i].kind = 'bot'; toast(`J${i + 1} saiu — um bot assumiu.`, 3500); }
        renderLobby(); broadcastLobby();
      },
      onError: (msg) => { $('#lobbyStatus').textContent = msg; $('#lobbyStatus').className = 'status err'; },
    });
  };
  function lobbyList() { return slots.map((s, i) => ({ kind: i === 0 ? 'host' : s.type })); }
  function slotRowsHtml(list, me) {
    return list.map((s, i) => {
      const what = s.kind === 'host' ? 'Anfitrião' : s.kind === 'remote' ? 'Conectado' : '🤖 Bot (vaga livre)';
      return `<div class="row"><span class="tag" style="color:${PLAYER_COLORS[i]}">${colorDot(i)}J${i + 1}${i === me ? ' (VOCÊ)' : ''}</span><span style="font-size:10px">${what}</span></div>`;
    }).join('');
  }
  function renderLobby() {
    $('#lobbySlots').innerHTML = slotRowsHtml(lobbyList(), 0);
    setOpt('lobbyNoBot', slots.filter(s => s.type !== 'bot').length);
  }
  function broadcastLobby() { if (hostNet) hostNet.broadcast({ t: 'lobby', slots: lobbyList() }); }
  $('#btnLeaveLobby').onclick = () => { cleanupAll(); show('scr-title'); };
  $('#btnStartOnline').onclick = () => {
    Sfx.unlock();
    startGame('host', {
      mode: 'versus', target: +$('#lobbyTarget').value,
      noBotPac: $('#lobbyNoBot').checked && !$('#lobbyNoBot').disabled,
      players: slots.map(s => ({ kind: s.type === 'bot' ? 'bot' : 'human' })),
      mazeOrder: shuffled([0, 1, 2]),
    });
  };

  function startMsg(slot, role) {
    const c = cfgLast;
    return { t: 'start', role, slot, cfg: { mode: c.mode, target: c.target, phoneMode: !!c.phoneMode, players: game.players.map(p => ({ kind: p.kind })) } };
  }

  // ------------------------------------------------------------ online: convidado
  $('#joinCode').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#btnJoin').click(); });
  $('#btnJoin').onclick = () => {
    Sfx.unlock();
    const code = $('#joinCode').value.trim().toUpperCase();
    if (code.length !== 4) { $('#onlineStatus').textContent = 'O código tem 4 letras.'; $('#onlineStatus').className = 'status err'; return; }
    cleanupAll();
    if (Input.isTouch) { try { const el = document.documentElement; (el.requestFullscreen || el.webkitRequestFullscreen || (() => {})).call(el); } catch (e) {} }
    myRole = null; mySlot = -1;
    $('#waitTitle').textContent = 'CONECTANDO...';
    $('#waitStatus').textContent = `Procurando a sala ${code}...`; $('#waitStatus').className = 'status';
    $('#waitSlots').innerHTML = '';
    show('scr-wait');
    clientNet = Net.join(code, {
      onOpen: () => { clientNet.send({ t: 'hello', touch: Input.isTouch }); $('#waitStatus').textContent = 'Conectado! Esperando resposta...'; },
      onData: onClientMsg,
      onClose: () => { if (mode === 'client' || clientNet) { cleanupAll(); show('scr-title'); toast('A conexão com a sala foi encerrada.', 4000); } },
      onError: (msg) => { $('#waitStatus').textContent = msg; $('#waitStatus').className = 'status err'; },
    });
  };
  $('#btnLeaveWait').onclick = () => { cleanupAll(); show('scr-title'); };

  function onClientMsg(m) {
    switch (m.t) {
      case 'welcome':
        myRole = m.role; mySlot = m.slot != null ? m.slot : -1;
        if (myRole === 'phone') {
          Viewport.portrait();
          $('#waitTitle').innerHTML = '📱 CELULAR CONECTADO!';
          $('#waitStatus').textContent = 'Quando você for o Comilão, este celular é o seu controle. Aguardando a TV começar...';
        } else {
          $('#waitTitle').innerHTML = `<span style="color:${PLAYER_COLORS[mySlot]}">VOCÊ É O J${mySlot + 1} (${PLAYER_NAMES[mySlot].toUpperCase()})</span>`;
          $('#waitStatus').textContent = 'Aguardando o anfitrião começar a partida...';
        }
        break;
      case 'full':
        $('#waitStatus').textContent = m.why || 'Sala cheia.'; $('#waitStatus').className = 'status err';
        break;
      case 'lobby':
        if (myRole === 'player') $('#waitSlots').innerHTML = slotRowsHtml(m.slots, mySlot);
        break;
      case 'start': startClient(m); break;
      case 's': applySnapshot(m); break;
      case 'end':
        cleanupAll(); show('scr-title'); toast('O anfitrião encerrou a partida.', 4000);
        break;
    }
  }

  function startClient(m) {
    const c = m.cfg;
    if (m.role) myRole = m.role;
    if (m.slot != null && m.slot >= 0) mySlot = m.slot;
    S = {
      mode: c.mode, target: c.target, phoneMode: c.phoneMode,
      players: c.players.map(p => ({ kind: p.kind, label: '', score: 0 })),
      mazeIndex: -1, maze: null, dots: null,
      ents: [0, 1, 2, 3].map(i => ({ i, x: 0, y: 0, tx: 0, ty: 0, dir: 0, gs: 0, fright: false, role: 'ghost' })),
      pac: 0, phase: 'ready', phaseTimer: 2, power: 0, powerMax: 1, fruit: null, lives: 3, level: 1, round: 0, info: {}, time: 0, _fresh: true,
    };
    mode = 'client'; resultsShown = false; paused = false; lastSnapRecv = performance.now();
    Input.resetTouch();
    show(null);
    updateHudVisibility();
  }

  let lastSnapRecv = 0;
  function applySnapshot(o) {
    if (!S || mode !== 'client') return;
    lastSnapRecv = performance.now();
    if (o.mz !== S.mazeIndex) { S.mazeIndex = o.mz; S.maze = parseMaze(MAZE_DEFS[o.mz]); S.dots = S.maze.dots0.slice(); }
    if (o.d) for (let i = 0; i < S.dots.length; i++) S.dots[i] = o.d.charCodeAt(i) - 48;
    const prevPac = S.pac;
    S.phase = o.ph; S.phaseTimer = o.pt; S.pac = o.pac; S.power = o.pw; S.powerMax = o.pm;
    S.level = o.lv; S.lives = o.li; S.round = o.rd; S.target = o.tg;
    S.fruit = o.fr ? { x: o.fr[0], y: o.fr[1], type: o.fr[2] } : null;
    S.info = { catcher: o.inf.c, winner: o.inf.w, swapTo: o.inf.s, swapFrom: o.inf.f, newPac: o.inf.n, drawn: !!o.inf.d, caughtDur: o.inf.cd };
    o.sc.forEach((v, i) => S.players[i].score = v);
    o.kd.forEach((v, i) => S.players[i].kind = v ? 'human' : 'bot');
    const w = S.maze.w;
    o.e.forEach((a, i) => {
      const e = S.ents[i];
      e.tx = a[0]; e.ty = a[1]; e.dir = a[2]; e.gs = a[3]; e.fright = !!a[4];
      e.role = i === o.pac ? 'pac' : 'ghost';
      if (S._fresh || prevPac !== o.pac || Math.abs(wrapDx(e.tx - e.x, w)) > 3 || Math.abs(e.ty - e.y) > 3) { e.x = e.tx; e.y = e.ty; }
    });
    S._fresh = false;
    if (o.ev && o.ev.length) handleEvents(o.ev);
  }

  function interpolate(dt) {
    if (!S || !S.maze) return;
    const w = S.maze.w, k = Math.min(1, dt * 20);
    for (const e of S.ents) {
      const dx = wrapDx(e.tx - e.x, w);
      e.x += dx * k; e.y += (e.ty - e.y) * k;
      if (e.x < -0.5) e.x += w; else if (e.x >= w - 0.5) e.x -= w;
    }
    if (S.phaseTimer > 0) S.phaseTimer = Math.max(0, S.phaseTimer - dt);
    if (S.power > 0) S.power = Math.max(0, S.power - dt);
  }

  function sendInput(now) {
    if (!clientNet) return;
    const d = Input.read('any');
    if (d !== lastSentDir || (d && now - lastSentT > 250)) {
      clientNet.send({ t: 'in', d });
      lastSentDir = d; lastSentT = now;
    }
  }

  // ------------------------------------------------------------ partida
  function startGame(kind, cfg) {
    cfgLast = cfg;
    mode = kind;
    game = new Game(cfg);
    S = game;
    lastRev = -1; pendingEv = []; paused = false; resultsShown = false; phoneDir = 0;
    Input.resetTouch();
    show(null);
    updateHudVisibility();
    if (hostNet) {
      if (kind === 'host') slots.forEach((s, i) => { if (s.type === 'remote') hostNet.send(s.conn, startMsg(i, 'player')); });
      if (phoneMode && phoneConn) hostNet.send(phoneConn, startMsg(-1, 'phone'));
    }
  }

  function feedInputs() {
    for (let i = 0; i < 4; i++) {
      const s = slots[i];
      let d = 0;
      if (phoneMode && i === game.pac && s.type === 'local' && phoneConn) d = phoneDir;
      else if (s.type === 'local') d = Input.read(s.device);
      else if (s.type === 'remote') d = s.dir;
      game.inputs[i] = d;
    }
  }

  function snapshot() {
    const g = game;
    const o = {
      t: 's', ph: g.phase, pt: +g.phaseTimer.toFixed(2), pac: g.pac, pw: +g.power.toFixed(2), pm: g.powerMax,
      mz: g.mazeIndex, lv: g.level, li: g.lives, rd: g.round, tg: g.target,
      e: g.ents.map(e => [+e.x.toFixed(3), +e.y.toFixed(3), e.dir || e.face || 0, e.gs, e.fright ? 1 : 0]),
      sc: g.players.map(p => p.score), kd: g.players.map(p => p.kind === 'bot' ? 0 : 1),
      fr: g.fruit ? [g.fruit.x, g.fruit.y, g.fruit.type] : 0,
      inf: { c: g.info.catcher, w: g.info.winner, s: g.info.swapTo, f: g.info.swapFrom, n: g.info.newPac, d: g.info.drawn ? 1 : 0, cd: g.info.caughtDur },
      ev: pendingEv,
    };
    if (g.dotsRev !== lastRev) { o.d = Array.from(g.dots).join(''); lastRev = g.dotsRev; }
    return o;
  }

  function handleEvents(evs) {
    for (const ev of evs) {
      switch (ev.k) {
        case 'dot': Sfx.waka(); break;
        case 'power': Sfx.power(); break;
        case 'eatghost': Sfx.eatGhost(); Render.addFx({ x: ev.x, y: ev.y, text: String(ev.pts), color: '#8ecbff' }); break;
        case 'fruit': Sfx.fruit(); Render.addFx({ x: ev.x, y: ev.y, text: String(ev.pts), color: '#ffb3e6' }); break;
        case 'caught':
          Sfx.caught();
          if (S.mode === 'versus') Render.addFx({ x: ev.x, y: ev.y, text: '+' + (ev.pts || PAC_BONUS), color: PLAYER_COLORS[ev.to != null ? ev.to : ev.by] });
          if (navigator.vibrate && (myRole === 'phone' || mySlot === ev.p)) navigator.vibrate(300);
          break;
        case 'swap':
          Sfx.swap(); phoneDir = 0;
          if (mode === 'client' && myRole === 'phone') { Input.resetTouch(); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); }
          break;
        case 'newpac':
          Sfx.swap(); Input.resetTouch();
          if (mode === 'client' && myRole === 'player' && ev.p === mySlot) toast('VOCÊ É O COMILÃO! COMA TUDO!');
          break;
        case 'start': Sfx.start(); break;
        case 'go': Sfx.click(); Sfx.life(); break;
        case 'clear': Sfx.clear(); break;
        case 'life': Sfx.life(); break;
        case 'gameover': Sfx.stopSiren(); Sfx.win(); setTimeout(showResults, 1400); break;
      }
    }
  }

  function computeLayout() {
    if (!S) return { type: 'full' };
    const touchBottom = (Input.isTouch && Render.H > Render.W * 1.15) ? 230 : 0;
    if (mode === 'client') {
      if (myRole === 'phone') {
        return { type: 'full', me: S.players[S.pac].kind === 'human' ? S.pac : null, bottom: touchBottom };
      }
      return S.pac === mySlot ? { type: 'full', me: mySlot, bottom: touchBottom } : { type: 'ghosts', me: mySlot };
    }
    if (mode === 'classic') return { type: 'full', bottom: touchBottom };
    if (mode === 'host') return S.pac === 0 ? { type: 'full', me: 0, bottom: touchBottom } : { type: 'ghosts', me: 0 };
    if (phoneMode) return { type: 'ghosts', noPhone: !phoneConn };
    const humans = slots.filter(s => s.type === 'local').length;
    const pacHuman = slots[S.pac].type === 'local';
    if (humans === 0) return { type: 'split' };
    if (pacHuman) return humans > 1 ? { type: 'split' } : { type: 'full', bottom: touchBottom };
    return { type: 'ghosts' };
  }

  function updateHudVisibility() {
    const inGame = !!S && mode !== 'menu';
    $('#hudBtns').style.display = inGame ? 'flex' : 'none';
    let touchCtl = false;
    if (inGame && Input.isTouch) {
      if (mode === 'client' || mode === 'classic' || mode === 'host') touchCtl = true;
      if (mode === 'local' && slots && slots.filter(s => s.type === 'local').length === 1 && !phoneMode) touchCtl = true;
    }
    $('#dpad').style.display = touchCtl ? 'block' : 'none';
  }

  function showResults() {
    if (!S || resultsShown) return;
    resultsShown = true;
    Sfx.stopSiren();
    const list = $('#resList');
    if (S.mode === 'classic') {
      $('#resTitle').textContent = 'FIM DE JOGO';
      list.innerHTML = `<div class="row">${colorDot(0)}PONTOS<span class="sc">${S.players[0].score}</span></div><div class="row">NIVEL<span class="sc">${S.level}</span></div>`;
    } else {
      const win = S.info.winner;
      $('#resTitle').innerHTML = win != null ? `<span style="color:${PLAYER_COLORS[win]}">J${win + 1} VENCEU!</span>` : 'FIM DE JOGO';
      const order = [0, 1, 2, 3].sort((a, b) => S.players[b].score - S.players[a].score);
      list.innerHTML = order.map((i, k) => `<div class="row" style="border-color:${PLAYER_COLORS[i]}">${k === 0 ? '<span class="crown">👑</span>' : `<span>${k + 1}º</span>`}${colorDot(i)}<span style="color:${PLAYER_COLORS[i]}">J${i + 1}${S.players[i].kind === 'bot' ? ' BOT' : ''}${mode === 'client' && i === mySlot ? ' (VOCÊ)' : ''}</span><span class="sc">${S.players[i].score}</span></div>`).join('');
    }
    const canAgain = mode !== 'client';
    $('#btnAgain').style.display = canAgain ? 'block' : 'none';
    if (!canAgain) $('#resTitle').insertAdjacentHTML('beforeend', '<div class="status">Aguarde o anfitrião começar outra partida...</div>');
    show('scr-results');
  }
  $('#btnAgain').onclick = () => {
    Sfx.unlock();
    if (mode === 'host') {
      cfgLast.players = slots.map(s => ({ kind: s.type === 'bot' ? 'bot' : 'human' }));
      cfgLast.mazeOrder = shuffled([0, 1, 2]);
      cfgLast.noBotPac = $('#lobbyNoBot').checked && slots.filter(s => s.type !== 'bot').length >= 2;
    }
    startGame(mode, cfgLast);
  };
  $('#btnResMenu').onclick = () => { cleanupAll(); show('scr-title'); };

  // ------------------------------------------------------------ pausa / teclas globais
  function canPause() { return S && (mode === 'local' || mode === 'classic' || mode === 'host' || mode === 'client') && !resultsShown; }
  function openPause() {
    if (!canPause()) return;
    if (mode === 'local' || mode === 'classic') paused = true;
    $('#btnMute').textContent = 'SOM: ' + (Sfx.muted ? 'DESLIGADO' : 'LIGADO');
    show('scr-pause'); Sfx.stopSiren();
  }
  function closePause() { paused = false; show(null); }
  $('#btnResume').onclick = closePause;
  $('#hbPause').onclick = openPause;
  $('#btnMute').onclick = () => { const m = Sfx.toggleMute(); $('#btnMute').textContent = 'SOM: ' + (m ? 'DESLIGADO' : 'LIGADO'); };
  $('#btnQuit').onclick = () => { cleanupAll(); show('scr-title'); };
  Input.onKey((e) => {
    if (/INPUT|SELECT/.test((e.target && e.target.tagName) || '')) return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if ($('#scr-pause').classList.contains('on')) closePause(); else openPause();
    } else if (e.code === 'KeyM') { Sfx.toggleMute(); toast(Sfx.muted ? 'Som desligado' : 'Som ligado', 1200); }
    else if (e.code === 'KeyF') fullscreen();
    else if (e.code === 'Enter' && game && phoneMode && !phoneConn && game.phase === 'swap') game.go();
    Sfx.unlock();
  });
  let gpStartPrev = false;
  function pollGamepadStart() {
    let pressed = false;
    for (let i = 0; i < 4; i++) if (Input.gpButton(i, 9)) pressed = true;
    if (pressed && !gpStartPrev) { if ($('#scr-pause').classList.contains('on')) closePause(); else openPause(); }
    gpStartPrev = pressed;
  }

  // qual música deve tocar agora (nunca no celular do modo TV)
  function wantMusic() {
    if (Sfx.muted) return null;
    if (myRole === 'phone') return null;
    if (!S || mode === 'menu') return 'menu';
    if (paused || resultsShown || S.phase === 'gameover' || S.phase === 'caught') return null;
    if (S.power > 0 && S.phase === 'play') return 'power';
    return 'stage' + ((S.round || 0) % 4);
  }

    // tela "sua vez" no celular do modo TV
  let ptShownFor = null;
  let piShownFor = null;
  function updatePhoneIdle(now) {
    const el = $('#phoneIdle');
    const want = mode === 'client' && myRole === 'phone' && S && S.maze && S.players[S.pac].kind === 'bot' && S.phase !== 'gameover' && !resultsShown;
    if (!want) { if (piShownFor != null) { el.classList.remove('on'); piShownFor = null; } return; }
    const p = S.pac;
    if (piShownFor !== p) {
      piShownFor = p;
      $('#piName').innerHTML = `🤖 O BOT <span style="color:${PLAYER_COLORS[p]}">J${p + 1}</span> VAI SER O COMILÃO`;
      el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    }
    const c = $('#piCanvas'), g = c.getContext('2d'), t = now / 1000;
    g.clearRect(0, 0, c.width, c.height);
    // celular "descansando" com zzz e o comilão-bot andando
    g.save(); g.translate(c.width / 2, c.height / 2 + 10);
    g.rotate(-0.25 + Math.sin(t * 1.5) * 0.04);
    g.fillStyle = '#1a1a26'; g.strokeStyle = '#777'; g.lineWidth = 3;
    g.beginPath(); g.roundRect ? g.roundRect(-30, -50, 60, 100, 10) : g.rect(-30, -50, 60, 100); g.fill(); g.stroke();
    g.fillStyle = '#0a0620'; g.fillRect(-24, -40, 48, 78);
    g.restore();
    g.fillStyle = '#ccd'; g.font = '14px "Press Start 2P", monospace';
    for (let i = 0; i < 3; i++) { const k = (t * 0.6 + i / 3) % 1; g.globalAlpha = 1 - k; g.fillText('z', c.width / 2 + 34 + k * 30, c.height / 2 - 20 - k * 40 - i * 4); }
    g.globalAlpha = 1;
    g.save(); const x = ((t * 50) % (c.width + 60)) - 30; g.translate(x, c.height - 18); g.scale(1.1, 1.1);
    Render.drawEater(g, 0, 0, 4, PLAYER_COLORS[p], t, null); g.restore();
  }

  function updatePhoneTurn(now) {
    updatePhoneIdle(now);
    const el = $('#phoneTurn');
    const want = mode === 'client' && myRole === 'phone' && S && S.phase === 'swap' && S.info.swapTo != null;
    if (!want) { if (ptShownFor != null) { el.classList.remove('on'); ptShownFor = null; } return; }
    const to = S.info.swapTo;
    if (ptShownFor !== to) {
      ptShownFor = to;
      el.style.background = `radial-gradient(circle at 50% 40%, ${PLAYER_COLORS[to]}, #000 120%)`;
      $('#ptName').textContent = `JOGADOR ${to + 1} (${PLAYER_NAMES[to].toUpperCase()})`;
      const f = S.info.swapFrom;
      $('#ptFrom').textContent = f != null ? `J${f + 1} passou o celular para você!` : 'Primeiro Comilão da partida!';
      $('#ptGo').disabled = false; $('#ptGo').textContent = '▶ COMEÇAR';
      el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
      Input.resetTouch();
    }
    const c = $('#ptCanvas'), g = c.getContext('2d'), t = now / 1000;
    g.clearRect(0, 0, c.width, c.height);
    g.save(); g.translate(c.width / 2, c.height / 2 + Math.sin(t * 3) * 6); g.scale(3.2, 3.2);
    Render.drawEater(g, 0, 0, Math.floor(t / 1.2) % 2 ? 4 : 3, PLAYER_COLORS[to], t, null);
    g.restore();
  }
  $('#ptGo').onclick = () => {
    Sfx.unlock(); Sfx.click();
    if (clientNet) clientNet.send({ t: 'go' });
    $('#ptGo').disabled = true; $('#ptGo').textContent = 'COMEÇANDO...';
    if (navigator.vibrate) navigator.vibrate(60);
  };

  function cleanupAll() {
    if (hostNet) { try { hostNet.broadcast({ t: 'end' }); } catch (e) {} const h = hostNet; hostNet = null; setTimeout(() => h.close(), 150); }
    if (clientNet) { const c = clientNet; clientNet = null; c.close(); }
    game = null; S = null; mode = 'menu'; paused = false; resultsShown = false;
    phoneConn = null; phoneDir = 0; myRole = null; mySlot = -1;
    Sfx.stopSiren();
    updateHudVisibility();
  }

  // ------------------------------------------------------------ loop principal
  let last = performance.now(), acc = 0;
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    pollGamepadStart();
    if (game && (mode === 'local' || mode === 'classic' || mode === 'host') && !paused) {
      feedInputs();
      acc += dt;
      while (acc >= 1 / 60) { game.update(1 / 60); acc -= 1 / 60; }
      const evs = game.events.splice(0);
      handleEvents(evs);
      if (hostNet) {
        pendingEv.push(...evs);
        if (now - lastSnap > 33) { hostNet.broadcast(snapshot()); lastSnap = now; pendingEv = []; }
      }
    } else acc = 0;
    updatePhoneTurn(now);
    if (mode === 'client' && S) {
      S.time += dt; interpolate(dt); sendInput(now);
      if (lastSnapRecv && now - lastSnapRecv > 6000 && !resultsShown) { cleanupAll(); show('scr-title'); toast('Conexão perdida com o anfitrião.', 4000); }
    }
    Sfx.stopSiren();
    Sfx.music(wantMusic());
    Render.frame(S && S.maze ? S : null, computeLayout(), dt);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  window.addEventListener('beforeunload', () => { if (hostNet) try { hostNet.broadcast({ t: 'end' }); } catch (e) {} });

  // aberto pelo QR Code: entra direto na sala
  const salaParam = new URLSearchParams(location.search).get('sala');
  if (salaParam && /^[A-Z0-9]{4}$/i.test(salaParam)) {
    $('#joinCode').value = salaParam.toUpperCase();
    setTimeout(() => $('#btnJoin').click(), 150);
  }

  // depuração/testes automáticos
  window.__cv = { get game() { return game; }, get S() { return S; }, get mode() { return mode; }, startGame, get slots() { return slots; }, set slots(v) { slots = v; } };
})();
