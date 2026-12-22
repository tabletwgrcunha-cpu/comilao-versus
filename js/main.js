// Fluxo do app: menus, partidas locais, online (anfitrião/convidado) e modo celular
(() => {
  const $ = (s) => document.querySelector(s);
  const canvas = $('#game');
  Render.init(canvas);
  Input.setupTouch(document);
  Input.setupDpad($('#dpad'));
  // aparelho: computador ou celular (perguntado na primeira vez que o jogo abre)
  function applyDevice(d) {
    const mob = d === 'mobile';
    Input.setTouchMode(mob);
    document.body.classList.toggle('touch', mob);
    document.body.classList.toggle('mobile', mob);
    document.body.classList.toggle('pc', !mob);
    if (!mob && Viewport.rotated) Viewport.toggle(); // no computador não gira
    else Viewport.follow();
  }
  let devChoice = null;
  try { devChoice = localStorage.getItem('cv-device'); } catch (e) {}
  applyDevice(devChoice || (Input.hasTouch ? 'mobile' : 'pc'));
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
    if (id === 'scr-hub') animateHub();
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
  const devLabel = (d) => d.id.startsWith('gp:') ? tr('gp', +d.id.slice(3) + 1) : tr(d.id);
  const colorDot = (i) => `<span class="dot" style="background:${PLAYER_COLORS[i]}"></span>`;

  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
    Sfx.unlock(); Sfx.click();
    const go = b.dataset.go;
    if (go === 'title') { cleanupAll(); show('scr-title'); }
    else if (go === 'hub') { cleanupAll(); show('scr-hub'); }
    else if (go === 'back-settings') show(settingsFrom);
    else if (go === 'local') openLocal(false);
    else if (go === 'phonehost') openLocal(true);
    else if (go === 'solo') show('scr-solo');
    else if (go === 'online') { $('#onlineStatus').textContent = ''; lobbyColors = null; show('scr-online'); renderPickers(); refreshRooms(); }
    else if (go === 'join') { $('#onlineStatus').textContent = ''; lobbyColors = null; show('scr-online'); renderPickers(); refreshRooms(); setTimeout(() => $('#joinCode').focus(), 50); }
    else if (go === 'howto') show('scr-howto');
    else if (go === 'settings') { const cur = document.querySelector('.screen.on'); settingsFrom = cur && cur.id !== 'scr-settings' ? cur.id : 'scr-hub'; $('#setLang').value = I18N.lang; $('#setGfx').value = Render.gfx; $('#setSkin').value = EATER_SKIN; $('#setEater3d').value = Render.eater3D ? '1' : '0'; $('#setDevice').value = Input.isTouch ? 'mobile' : 'pc'; $('#setSound').textContent = tr(Sfx.muted ? 'off' : 'on'); show('scr-settings'); }
  }));
  let settingsFrom = 'scr-hub';
  function setDevice(d) {
    devChoice = d; try { localStorage.setItem('cv-device', d); } catch (e) {}
    applyDevice(d);
  }
  document.querySelectorAll('[data-dev]').forEach(b => b.addEventListener('click', () => {
    Sfx.unlock(); Sfx.click();
    setDevice(b.dataset.dev);
    if (b.dataset.dev === 'mobile') { Viewport.askSensor(); if (!document.fullscreenElement) try { fullscreen(); } catch (e) {} }
    show('scr-hub');
  }));
  $('#setDevice').onchange = () => { setDevice($('#setDevice').value); Sfx.click(); };
  if (!devChoice) {
    const sug = document.querySelector(`[data-dev="${Input.hasTouch ? 'mobile' : 'pc'}"]`);
    if (sug) sug.classList.add('sug');
    show('scr-device');
  }
  $('#btnFsTitle').onclick = fullscreen;
  $('#btnFsHub').onclick = fullscreen;
  $('#setGfx').onchange = () => Render.setGfx($('#setGfx').value);
  $('#setSkin').onchange = () => pickItem($('#setSkin').value);
  $('#setEater3d').onchange = () => Render.setEater3D($('#setEater3d').value === '1');
  $('#btn3dPause').onclick = () => { Render.setEater3D(!Render.eater3D); $('#btn3dPause').textContent = tr('eater3dBtn', Render.eater3D); };
  window.addEventListener('keydown', (e) => {
    if ((e.key === 'v' || e.key === 'V') && S && (mode === 'host' || mode === 'client') && !/INPUT|TEXTAREA/.test((e.target && e.target.tagName) || '')) {
      Render.setEater3D(!Render.eater3D); toast(tr('eater3dBtn', Render.eater3D), 1500);
    }
  });
  $('#btnGfxPause').onclick = () => {
    if (mode === 'arcade') {
      const list = arcGame === 'classic' || arcGame === 'lady' ? ['pixel', 'gba'] : arcGame === 'mania' ? ['normal', 'gba3d'] : ['normal', 'pixel', 'gba'];
      Arcade.style = list[(list.indexOf(Arcade.style) + 1) % list.length]; arcCfg.style = Arcade.style; saveArc();
      $('#btnGfxPause').textContent = tr('gfxBtn', Arcade.style); return;
    }
    Render.setGfx({ normal: 'pixel', pixel: 'gba', gba: 'gba3d', gba3d: 'normal' }[Render.gfx]); $('#btnGfxPause').textContent = tr('gfxBtn', Render.gfx); $('#btn3dPause').textContent = tr('eater3dBtn', Render.eater3D); };
  $('#setLang').onchange = () => { I18N.set($('#setLang').value); $('#setSound').textContent = tr(Sfx.muted ? 'off' : 'on'); };
  $('#setSound').onclick = () => { Sfx.unlock(); const m = Sfx.toggleMute(); $('#setSound').textContent = tr(m ? 'off' : 'on'); };
  $('#btnLangPause').onclick = () => { I18N.set(I18N.lang === 'pt' ? 'en' : 'pt'); $('#btnLangPause').textContent = tr('langBtn'); $('#btnGfxPause').textContent = tr('gfxBtn', Render.gfx); $('#btn3dPause').textContent = tr('eater3dBtn', Render.eater3D); $('#btnMute').textContent = tr('soundBtn', !Sfx.muted); };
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

  // ------------------------------------------------------------ coletânea (escolha do jogo)
  let hubRaf = 0;
  function paintGameIcons() {
    document.querySelectorAll('canvas[data-gicon]').forEach(c => {
      const g = c.getContext('2d'), k = c.dataset.gicon;
      g.imageSmoothingEnabled = false;
      g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
      const put = (spr, x, y, s = 2) => g.drawImage(spr, Math.round(x - spr.width * s / 2), Math.round(y - spr.height * s / 2), spr.width * s, spr.height * s);
      if (k === 'versus') {
        g.save(); g.scale(1.2, 1.2);
        Render.drawEater(g, 76, 34, 3, PLAYER_COLORS[0], 0.1, null);
        Render.drawGhost(g, 24, 34, 4, PLAYER_COLORS[1], 0, {});
        Render.drawGhost(g, 46, 24, 4, PLAYER_COLORS[2], 0, {});
        Render.drawGhost(g, 48, 48, 4, PLAYER_COLORS[3], 0, {});
        g.restore();
      } else if (k === 'classic') {
        g.fillStyle = '#ffcfb0'; for (let i = 0; i < 4; i++) g.fillRect(70 + i * 12, 39, 3, 3);
        g.strokeStyle = '#3b6bff'; g.lineWidth = 2; g.strokeRect(3, 3, c.width - 6, c.height - 6);
        put(Pix.eater(Arcade.DEF_EATERS[0], 4, 1, null), 56, 40);
        put(Pix.ghost(Arcade.DEF_GHOSTS[0], 4, 0, 'n'), 22, 40);
      } else if (k === 'lady') {
        g.fillStyle = '#ffd6e8'; for (let i = 0; i < 3; i++) g.fillRect(14 + i * 10, 39, 3, 3);
        g.strokeStyle = '#ff5fa2'; g.lineWidth = 2; g.strokeRect(3, 3, c.width - 6, c.height - 6);
        put(Pix.eater('#ff8ab8', 4, 1, null, 'lady'), 50, 40);
        put(Pix.eater('#3bd1ff', 4, 2, null, 'kid'), 86, 42, 1.6);
        put(Pix.fruit(1), 108, 22, 1.5);
      } else if (k === 'mania') {
        // blocos na diagonal com o Comilão pulando
        const cols = ['#ff8fc8', '#ffd9a8', '#9ef0d0'];
        g.fillStyle = '#4a2050'; g.fillRect(0, 0, c.width, c.height);
        for (let r = 0; r < 3; r++) for (let q = 0; q < 6; q++) {
          if ((q + r) % 3 === 1) continue;
          const x = q * 24 - 10 + (2 - r) * 8, y = 8 + r * 26, col = cols[(q * 7 + r * 3) % 3];
          g.fillStyle = col; g.fillRect(x, y, 20, 12); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x, y + 12, 20, 8);
        }
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(48, 64, 24, 3); g.fillRect(51, 63, 18, 5);
        put(Gba.eater('#3bd16f', 4, 1, null, ''), 60, 38, 1.3); // 32 bits
        put(Gba.ghost('#a45bff', 3, 0, 'n'), 98, 52, 1);
      } else {
        g.fillStyle = '#2a0a3d'; g.fillRect(0, 56, c.width, 24); g.fillStyle = '#c03bff'; g.fillRect(0, 52, c.width, 5);
        put(Gba.ghost(Arcade.GOLD, 2, 0, 'f'), 30, 36, 1.5);
        put(Gba.ghost('#ff3b3b', 2, 1, 'n'), 92, 34, 1.5);
        put(Gba.eaterFB('#3bd16f', 'front', 2), 61, 40, 1.6);
      }
    });
  }
  function animateHub() {
    cancelAnimationFrame(hubRaf);
    paintGameIcons();
    const c = $('#hubMascots'), g = c.getContext('2d');
    const tick = (now) => {
      if (!$('#scr-hub').classList.contains('on')) return;
      const t = now / 1000;
      g.clearRect(0, 0, c.width, c.height);
      const x0 = ((t * 60) % 560) - 80;
      g.save(); g.scale(1.6, 1.6);
      Render.drawEater(g, x0 / 1.6 + 90, 22, 4, Arcade.DEF_EATERS[0], t, null);
      Arcade.DEF_GHOSTS.forEach((col, k) => Render.drawGhost(g, x0 / 1.6 + 48 - k * 22, 22, 4, col, t, {}));
      g.restore();
      hubRaf = requestAnimationFrame(tick);
    };
    hubRaf = requestAnimationFrame(tick);
  }
  setTimeout(animateHub, 300); // espera a fonte carregar
  document.querySelectorAll('.gameCard').forEach(b => b.addEventListener('click', () => {
    Sfx.unlock(); Sfx.click();
    const gm = b.dataset.game;
    if (gm === 'versus') show('scr-title');
    else if (gm === 'classic') openArc('classic');
    else if (gm === 'mania') openArc('mania');
    else if (gm === 'lady') openArc('lady');
    else openArc('remix');
  }));

  // ------------------------------------------------------------ arcade: configuração
  let arcGame = 'classic', arcCfg = null;
  function arcDefaults(game) {
    const ld = game === 'lady', cols = ld ? Arcade.DEF_LADY : Arcade.DEF_EATERS;
    return { n: 1, players: [{ color: cols[0], dev: 'any', skin: ld ? 'lady' : '' }, { color: cols[1], dev: 'kb:arrows', skin: ld ? 'kid' : '' }], ghosts: Arcade.DEF_GHOSTS.slice(), style: game === 'classic' ? 'pixel' : game === 'mania' ? 'normal' : 'gba' };
  }
  function openArc(game) {
    arcGame = game;
    const d = arcDefaults(game), sv = store.get('cv-arc-' + game);
    arcCfg = d;
    try { if (sv) { const o = JSON.parse(sv); arcCfg = Object.assign(d, o); } } catch (e) {}
    $('#arcTitle').textContent = tr({ classic: 'gClassic', mania: 'gMania', lady: 'gLady' }[game] || 'gRemix');
    for (const [i, p] of arcCfg.players.entries()) if (p.skin == null) p.skin = d.players[i].skin;
    renderArc();
    show('scr-arc');
  }
  const saveArc = () => store.set('cv-arc-' + arcGame, JSON.stringify(arcCfg));
  function swatches(sel, used, onPick) {
    return COLOR_PALETTE.map(c => `<button style="background:${c}" class="${c === sel ? 'sel' : ''}${used.includes(c) && c !== sel ? ' taken' : ''}" data-c="${c}" title="${c}"></button>`).join('');
  }
  function renderArc() {
    const c = arcCfg;
    if (Input.isTouch && c.n === 2) { c.n = 1; c.players[0].dev = 'any'; } // no celular, só 1 jogador
    $('#arcN').querySelectorAll('button').forEach(b => { b.classList.toggle('sel', +b.dataset.n === c.n); b.onclick = () => { Sfx.click(); c.n = +b.dataset.n; if (c.n === 2 && c.players[0].dev === 'any') c.players[0].dev = 'kb:wasd'; if (c.n === 1) c.players[0].dev = 'any'; saveArc(); renderArc(); }; });
    const devOpts = (cur) => [{ id: 'any', lab: tr('ctlAny') }].concat(Input.DEVICES.map(d => ({ id: d.id, lab: devLabel(d) })))
      .map(o => `<option value="${o.id}"${o.id === cur ? ' selected' : ''}>${esc(o.lab)}</option>`).join('');
    let html = '';
    for (let i = 0; i < c.n; i++) {
      const p = c.players[i], other = c.players[1 - i].color;
      const skins = ['', 'lady', 'kid'].map(v => `<option value="${v}"${v === (p.skin || '') ? ' selected' : ''}>${tr('skinName', v)}</option>`).join('');
      html += `<div class="row arcPl" style="border-color:${p.color}"><span class="tag" style="color:${p.color}">${tr('P')}${i + 1}</span><select data-dev="${i}">${devOpts(p.dev)}</select><select data-skin="${i}" title="${tr('skinLbl')}">${skins}</select><div class="colorPick" data-pc="${i}">${swatches(p.color, c.n > 1 ? [other] : [])}</div></div>`;
    }
    $('#arcPl').innerHTML = html;
    $('#arcPl').querySelectorAll('select[data-dev]').forEach(s => s.onchange = () => { c.players[+s.dataset.dev].dev = s.value; saveArc(); });
    $('#arcPl').querySelectorAll('select[data-skin]').forEach(s => s.onchange = () => { c.players[+s.dataset.skin].skin = s.value; saveArc(); });
    $('#arcPl').querySelectorAll('[data-pc] button').forEach(b => b.onclick = () => {
      const i = +b.parentNode.dataset.pc, col = b.dataset.c;
      if (c.n > 1 && c.players[1 - i].color === col) return;
      Sfx.click(); c.players[i].color = col; saveArc(); renderArc();
    });
    const pers = tr('ghostPers');
    $('#arcGh').innerHTML = c.ghosts.map((col, k) => `<div class="row arcPl" style="border-color:${col}"><span class="tag" style="color:${col}">${pers[k]}</span><div class="colorPick" data-gc="${k}">${swatches(col, [])}</div></div>`).join('')
      + `<button class="btn small" id="arcGhReset">${tr('resetColors')}</button>`;
    $('#arcGh').querySelectorAll('[data-gc] button').forEach(b => b.onclick = () => { Sfx.click(); c.ghosts[+b.parentNode.dataset.gc] = b.dataset.c; saveArc(); renderArc(); });
    $('#arcGhReset').onclick = () => { Sfx.click(); c.ghosts = Arcade.DEF_GHOSTS.slice(); saveArc(); renderArc(); };
    const styles = arcGame === 'classic' || arcGame === 'lady' ? ['pixel', 'gba'] : arcGame === 'mania' ? ['normal', 'gba3d'] : ['normal', 'pixel', 'gba'];
    if (!styles.includes(c.style)) c.style = styles[0];
    $('#arcGfx').innerHTML = styles.map(v => `<option value="${v}"${v === c.style ? ' selected' : ''}>${tr('gfxName', v)}</option>`).join('');
    $('#arcGfx').onchange = () => { c.style = $('#arcGfx').value; saveArc(); };
    $('#arcHi').textContent = tr('arcHi') + ': ' + Arcade.hiscore(arcGame);
    $('#arcRemix').style.display = arcGame === 'remix' ? '' : 'none';
    $('#arcManiaHelp').style.display = arcGame === 'mania' || arcGame === 'lady' ? '' : 'none';
    $('#arcManiaHelp').textContent = tr(arcGame === 'lady' ? 'ladyHelp' : 'maniaHelp');
    if (arcGame === 'remix') { $('#arcCr').textContent = tr('credits', Arcade.credits); $('#arcRemixHelp').textContent = tr('remixHelp'); $('#btnAch').textContent = tr('achBtn'); }
  }
  function startArc() {
    cleanupAll();
    const c = arcCfg;
    Arcade.start({ game: arcGame, style: c.style, ghosts: c.ghosts, players: c.players.slice(0, c.n).map(p => ({ color: p.color, dev: p.dev, skin: p.skin || '' })) });
    mode = 'arcade'; paused = false;
    show(null); updateHudVisibility();
  }
  $('#btnArcGo').onclick = () => { Sfx.unlock(); startArc(); };
  function openAch() {
    $('#achTitle').textContent = tr('achTitle');
    $('#achCr').textContent = tr('credits', Arcade.credits);
    $('#achList').innerHTML = Arcade.achievements().map(a => `<div class="row ach${a.done ? '' : ' off'}"><span class="ic">${a.done ? '🏆' : '🔒'}</span><span>${esc(a.name)}<small>${esc(a.desc)}</small></span><span class="cr">+${a.cr} CR</span></div>`).join('');
    show('scr-ach');
  }
  $('#btnAch').onclick = () => { Sfx.click(); openAch(); };
  $('#btnAchBack').onclick = () => { Sfx.click(); openArc(arcGame); };
  Arcade.init(canvas);
  Arcade.onOver = (sum) => {
    const best = Math.max(...sum.scores.map(x => x.score));
    $('#arcOverList').innerHTML = sum.scores.map((x, i) => `<div class="row" style="border-color:${x.color}">${'<span class="dot" style="background:' + x.color + '"></span>'}<span style="color:${x.color}">${tr('P')}${i + 1}</span><span class="sc">${x.score}</span></div>`).join('')
      + `<div class="row">${tr('level')}<span class="sc">${sum.level}</span></div>`
      + `<div class="row" style="color:#ff6b6b">${tr('arcHi')}${best >= sum.hi && best > 0 ? ' ★ ' + tr('newRecord') : ''}<span class="sc">${sum.hi}</span></div>`
      + (sum.game === 'remix' ? `<div class="row" style="color:#ffd23b">${tr('crEarned', sum.crEarned)}</div>` : '');
    $('#arcOverTitle').textContent = sum.ended ? tr('theEnd') : 'GAME OVER';
    const remixOver = sum.game === 'remix' && !sum.ended;
    $('#btnArcCont').style.display = remixOver && sum.canContinue ? 'block' : 'none';
    $('#btnArcCont').textContent = tr('contBtn', sum.credits);
    $('#arcNoCr').style.display = remixOver && sum.credits <= 0 ? 'block' : 'none';
    $('#arcNoCr').textContent = tr('noCredits');
    show('scr-arcover');
  };
  $('#btnArcAgain').onclick = () => { Sfx.unlock(); startArc(); };
  $('#btnArcCont').onclick = () => { Sfx.unlock(); if (Arcade.continueGame()) { paused = false; show(null); } };
  $('#btnArcMenu').onclick = () => { cleanupAll(); openArc(arcGame); };

  // ------------------------------------------------------------ config local / modo celular
  // ------------------------------------------------------------ votação das fases
  // cada pessoa vota numa fase (ou aleatória = -1); bots não votam; a fase é sorteada entre os votos
  const stageName = (i) => tr('mazes')[i] || MAZE_DEFS[i].name;
  function stageVoteHtml(voters, mine, clickable) {
    const cards = MAZE_DEFS.map((d, i) => i).concat([-1]);
    return cards.map(i => {
      const vs = voters.filter(v => v.v === i);
      const dots = vs.map(v => `<i style="background:${v.c}"></i>`).join('');
      const icon = i >= 0 ? `<canvas width="48" height="48" data-sticon="${i}"></canvas>` : '<span class="stDice">🎲</span>';
      const nm = i >= 0 ? esc(stageName(i)) : tr('voteRandom');
      return `<button class="stCard${mine === i ? ' sel' : ''}${clickable ? '' : ' ro'}" data-st="${i}" ${clickable ? '' : 'tabindex="-1"'}>${icon}<span class="stName">${nm}</span><span class="stV" title="${tr('votesN', vs.length)}">${dots}</span></button>`;
    }).join('');
  }
  function paintStageIcons(root) {
    root.querySelectorAll('canvas[data-sticon]').forEach(c => { const g = c.getContext('2d'); g.clearRect(0, 0, 48, 48); Render.stageIcon(g, +c.dataset.sticon, 0, 0, 48); });
  }
  function renderVotes(el, voters, mine, onPick) {
    el.innerHTML = stageVoteHtml(voters, mine, !!onPick);
    paintStageIcons(el);
    if (onPick) el.querySelectorAll('.stCard').forEach(b => b.onclick = () => { Sfx.unlock(); Sfx.click(); onPick(+b.dataset.st); });
  }
  const validVote = (v) => Number.isInteger(v) && v >= -1 && v < MAZE_DEFS.length ? v : -1;
  function drawStage(votes) {
    const all = MAZE_DEFS.map((d, i) => i);
    let pick = votes.length ? votes[Math.floor(Math.random() * votes.length)] : -1;
    if (pick < 0 || pick >= all.length) pick = Math.floor(Math.random() * all.length);
    return [pick].concat(shuffled(all.filter(i => i !== pick)));
  }

  let localSlots = [{ type: 'local', device: 'kb:main', vote: -1 }, { type: 'bot' }, { type: 'bot' }, { type: 'bot' }];
  const voteOpts = () => [`<option value="-1">🎲 ${tr('voteRandom')}</option>`].concat(MAZE_DEFS.map((d, i) => `<option value="${i}">${d.icon} ${esc(stageName(i))}</option>`)).join('');
  function renderLocalVotes() {
    renderVotes($('#localVotes'), localSlots.map((s, i) => s.type === 'local' ? { v: validVote(s.vote), c: PLAYER_COLORS[i] } : null).filter(Boolean), null, null);
  }

  function renderLocalSlots() {
    const box = $('#slots'); box.innerHTML = '';
    localSlots.forEach((s, i) => {
      const row = document.createElement('div'); row.className = 'row';
      const opts = ['<option value="bot">🤖 Bot</option>'].concat(Input.DEVICES.map(d => `<option value="${d.id}">${devLabel(d)}</option>`));
      row.innerHTML = `<span class="tag" style="color:${PLAYER_COLORS[i]}">${colorDot(i)}${tr('P')}${i + 1}</span><select class="devSel">${opts.join('')}</select>` +
        (s.type === 'local' ? `<select class="voteSel" title="${tr('stageVote')}">${voteOpts()}</select>` : '');
      const sel = row.querySelector('.devSel');
      sel.value = s.type === 'bot' ? 'bot' : s.device;
      sel.onchange = () => { localSlots[i] = sel.value === 'bot' ? { type: 'bot' } : { type: 'local', device: sel.value, vote: localSlots[i].vote != null ? localSlots[i].vote : -1 }; renderLocalSlots(); };
      const vs = row.querySelector('.voteSel');
      if (vs) { vs.value = String(validVote(s.vote)); vs.onchange = () => { localSlots[i].vote = +vs.value; renderLocalVotes(); }; }
      box.appendChild(row);
    });
    renderLocalVotes();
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
    if (deviceConflict(localSlots)) w = tr('devConflict');
    if (phoneMode && !phoneConn) w = w || tr('needPhone');
    $('#localWarn').textContent = w;
  }

  function openLocal(phone) {
    cleanupAll();
    phoneMode = phone;
    $('#localTitle').textContent = tr(phone ? 'phoneTitle' : 'localTitle');
    $('#phoneBox').style.display = phone ? 'block' : 'none';
    renderLocalSlots();
    show('scr-local');
    if (phone) {
      $('#phoneCode').textContent = '····'; $('#phoneQR').classList.remove('ready');
      $('#phoneStatus').textContent = tr('creating'); $('#phoneStatus').className = 'status';
      hostNet = Net.host({
        onReady: (code) => { $('#phoneCode').textContent = code; drawQR('#phoneQR', code); $('#phoneStatus').textContent = tr('waitPhone'); },
        onData: (conn, m) => {
          if (m.t === 'hello') {
            if (phoneConn && phoneConn !== conn) { hostNet.send(conn, { t: 'full', why: 'phone' }); return; }
            phoneConn = conn;
            hostNet.send(conn, { t: 'welcome', role: 'phone' });
            $('#phoneStatus').textContent = tr('phoneOk');
            checkLocal();
            if (game) hostNet.send(conn, startMsg(-1, 'phone'));
            toast(tr('phoneOkToast'));
          } else if (m.t === 'in' && conn === phoneConn) phoneDir = m.d | 0;
          else if (m.t === 'go' && conn === phoneConn && game) game.go();
        },
        onLeave: (conn) => {
          if (conn === phoneConn) {
            phoneConn = null; phoneDir = 0;
            $('#phoneStatus').textContent = tr('phoneLost');
            checkLocal();
            toast(tr('phoneLostToast'), 4000);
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
    slots = localSlots.map(s => Object.assign({}, s));
    const votes = slots.filter(s => s.type === 'local').map(s => validVote(s.vote));
    startGame('local', {
      mode: 'versus', target: +$('#localTarget').value, phoneMode,
      noBotPac: $('#localNoBot').checked && !$('#localNoBot').disabled,
      players: slots.map(s => ({ kind: s.type === 'bot' ? 'bot' : 'human' })),
      votes, mazeOrder: drawStage(votes),
    });
  };
  function shuffled(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // ------------------------------------------------------------ um jogador
  $('#btnClassic').onclick = () => {
    Sfx.unlock(); phoneMode = false;
    slots = [{ type: 'local', device: 'any' }, { type: 'bot' }, { type: 'bot' }, { type: 'bot' }];
    startGame('classic', { mode: 'classic', players: slots.map((s, i) => ({ kind: i ? 'bot' : 'human' })), mazeOrder: MAZE_DEFS.map((d, i) => i) });
  };
  $('#btnModern').onclick = () => {
    Sfx.unlock(); phoneMode = false;
    slots = [{ type: 'local', device: 'any' }, { type: 'bot' }, { type: 'bot' }, { type: 'bot' }];
    startGame('local', { mode: 'versus', target: +$('#soloTarget').value, players: slots.map((s, i) => ({ kind: i ? 'bot' : 'human' })), votes: [soloVote], mazeOrder: drawStage([soloVote]) });
  };
  let soloVote = -1;
  function renderSoloVotes() { renderVotes($('#soloVotes'), [{ v: soloVote, c: PLAYER_COLORS[0] }], soloVote, (v) => { soloVote = v; renderSoloVotes(); }); }
  renderSoloVotes();
  I18N.onChange(() => { renderSoloVotes(); if ($('#scr-local').classList.contains('on')) renderLocalSlots(); if (slots && hostNet && !phoneMode && !game) renderLobby(); });

  // ------------------------------------------------------------ online: nome e cor
  function esc(t) { return String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  const cleanName = (t) => String(t || '').toUpperCase().replace(/[^A-Z0-9À-ÖØ-Ý _.!?-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 10);
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  let myColor = COLOR_PALETTE.includes(store.get('cv-color')) ? store.get('cv-color') : null;
  $('#myName').value = cleanName(store.get('cv-name') || '');
  $('#myName').addEventListener('input', () => { const v = cleanName($('#myName').value); store.set('cv-name', v); });
  $('#myName').addEventListener('blur', () => { $('#myName').value = cleanName($('#myName').value); });
  const myName = () => cleanName($('#myName').value);
  let lobbyColors = null; // cores atuais da sala (para marcar as ocupadas)
  function renderPickers() {
    const mine = mode === 'host' || (hostNet && !phoneMode) ? 0 : mySlot;
    document.querySelectorAll('[data-pick]').forEach(box => {
      box.innerHTML = '';
      COLOR_PALETTE.forEach(c => {
        const b = document.createElement('button');
        b.style.background = c; b.title = c;
        if (c === myColor) b.classList.add('sel');
        if (lobbyColors && lobbyColors.some((x, i) => x === c && i !== mine)) b.classList.add('taken');
        b.onclick = () => pickColor(c);
        box.appendChild(b);
      });
    });
    // item: topete, laço ou boné (aparece no Comilão e como chapéu no fantasma)
    document.querySelectorAll('[data-item]').forEach(box => {
      box.innerHTML = '';
      ['', 'lady', 'kid'].forEach(v => {
        const b = document.createElement('button'); b.className = 'itemBtn' + (v === EATER_SKIN ? ' sel' : ''); b.title = tr('itemName', v);
        const cv = document.createElement('canvas'); cv.width = 34; cv.height = 34;
        const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
        g.drawImage(Pix.eater(myColor || DEFAULT_COLORS[Math.max(0, mine)], 4, 1, null, v), 0, 0, 34, 34);
        b.appendChild(cv); b.onclick = () => pickItem(v); box.appendChild(b);
      });
    });
  }
  function pickItem(v) {
    setEaterSkin(v); Sfx.click();
    if (hostNet && slots && !phoneMode && !game) { slots[0].item = EATER_SKIN; }
    else if (clientNet && myRole === 'player') clientNet.send({ t: 'pick', item: EATER_SKIN });
    renderPickers();
  }
  function pickColor(c) {
    myColor = c; store.set('cv-color', c);
    if (hostNet && slots && !phoneMode && !game) { requestColor(0, c); renderLobby(); broadcastLobby(); }
    else if (clientNet && myRole === 'player') clientNet.send({ t: 'pick', color: c });
    renderPickers();
  }
  // primeiro que escolhe fica com a cor; quem pedir uma cor ocupada volta para a cor padrão do seu número
  function requestColor(i, c) {
    const others = slots.map((s, j) => (j !== i && s.type !== 'bot' && s.type !== 'none') ? s.color : null);
    const free = (x) => !others.includes(x);
    const s = slots[i];
    if (c && free(c)) s.color = c;
    else if (free(DEFAULT_COLORS[i])) s.color = DEFAULT_COLORS[i];
    else s.color = COLOR_PALETTE.find(free);
    fixBotColors();
    return s.color === c;
  }
  function fixBotColors() {
    const used = slots.filter(s => s.type !== 'bot').map(s => s.color);
    slots.forEach((s, i) => {
      if (s.type !== 'bot') return;
      s.color = !used.includes(DEFAULT_COLORS[i]) ? DEFAULT_COLORS[i] : COLOR_PALETTE.find(x => !used.includes(x));
      used.push(s.color);
    });
  }

  // ------------------------------------------------------------ online: anfitrião
  let publisher = null;
  function roomInfo() {
    const humans = slots ? slots.filter(s => s.type === 'local' || s.type === 'remote').length : 1;
    return { code: hostNet && hostNet.code, name: slots && slots[0].name || '', n: humans, open: !game && humans < 4, started: !!game };
  }
  function setPublic(on) {
    if (on && !publisher && hostNet) publisher = Net.publish(roomInfo);
    else if (!on && publisher) { publisher.close(); publisher = null; }
  }
  function botsOn() { return $('#lobbyBots').checked; }
  function createRoom(pub) {
    Sfx.unlock(); cleanupAll();
    phoneMode = false;
    slots = [{ type: 'local', device: 'any', name: myName(), color: null, vote: -1 }, { type: 'bot' }, { type: 'bot' }, { type: 'bot' }];
    requestColor(0, myColor);
    $('#lobbyVis').value = pub ? 'public' : 'private';
    $('#lobbyCode').textContent = '····'; $('#lobbyQR').classList.remove('ready');
    $('#lobbyStatus').textContent = tr('creating'); $('#lobbyStatus').className = 'status';
    renderLobby();
    show('scr-lobby');
    hostNet = Net.host({
      onReady: (code) => { $('#lobbyCode').textContent = code; drawQR('#lobbyQR', code); $('#lobbyStatus').textContent = tr('roomOpen'); setPublic($('#lobbyVis').value === 'public'); broadcastLobby(); },
      onData: (conn, m) => {
        if (m.t === 'hello') {
          if (game) { hostNet.send(conn, { t: 'full', why: 'started' }); return; }
          const i = slots.findIndex((s, k) => k > 0 && s.type === 'bot');
          if (i < 0) { hostNet.send(conn, { t: 'full', why: 'room' }); return; }
          slots[i] = { type: 'remote', conn, dir: 0, touch: !!m.touch, name: cleanName(m.name), color: null, vote: -1, item: (m.item === 'lady' || m.item === 'kid' ? m.item : '') };
          const got = requestColor(i, COLOR_PALETTE.includes(m.color) ? m.color : null);
          hostNet.send(conn, { t: 'welcome', role: 'player', slot: i, colorOk: got || !m.color });
          renderLobby(); broadcastLobby();
          toast(tr('joined', slots[i].name || tr('P') + (i + 1)));
        } else if (m.t === 'chat') {
          const i = slots && slots.findIndex(s => s.conn === conn);
          if (i > 0) hostChat(i, m.text);
        } else if (m.t === 'pick') {
          const i = slots && slots.findIndex(s => s.conn === conn);
          if (i > 0 && !game && m.item != null) slots[i].item = (m.item === 'lady' || m.item === 'kid' ? m.item : '');
          if (i > 0 && !game && COLOR_PALETTE.includes(m.color)) {
            const ok = requestColor(i, m.color);
            if (!ok) hostNet.send(conn, { t: 'colorTaken' });
            renderLobby(); broadcastLobby();
          }
        } else if (m.t === 'vote') {
          const i = slots && slots.findIndex(s => s.conn === conn);
          if (i > 0 && !game) { slots[i].vote = validVote(m.s); renderLobby(); broadcastLobby(); }
        } else if (m.t === 'in') {
          const s = slots && slots.find(s => s.conn === conn);
          if (s) s.dir = m.d | 0;
        }
      },
      onLeave: (conn) => {
        if (!slots) return;
        const i = slots.findIndex(s => s.conn === conn);
        if (i < 0) return;
        const nm = slots[i].name || tr('P') + (i + 1);
        slots[i] = { type: 'bot' };
        fixBotColors();
        if (game) { game.players[i].kind = 'bot'; toast(tr('left', nm), 3500); }
        renderLobby(); broadcastLobby();
      },
      onError: (msg) => { $('#lobbyStatus').textContent = msg; $('#lobbyStatus').className = 'status err'; },
    });
  }
  $('#btnCreateRoom').onclick = () => createRoom(true); // nasce pública (dá para trocar para privada na sala)
  $('#lobbyVis').onchange = () => setPublic($('#lobbyVis').value === 'public');
  $('#lobbyBots').onchange = () => { renderLobby(); broadcastLobby(); };
  function lobbyList() {
    const bots = botsOn();
    return slots.map((s, i) => ({ kind: i === 0 ? 'host' : s.type === 'bot' ? (bots ? 'bot' : 'empty') : s.type, name: s.name || '', color: s.color || DEFAULT_COLORS[i], vote: s.type === 'bot' ? null : validVote(s.vote) }));
  }
  const votersOf = (list) => list.filter(x => x.kind === 'host' || x.kind === 'remote').map(x => ({ v: validVote(x.vote), c: x.color }));
  function slotRowsHtml(list, me) {
    return list.map((s, i) => {
      const what = s.kind === 'host' ? tr('host') : s.kind === 'remote' ? tr('connected') : s.kind === 'empty' ? tr('emptySlot') : tr('botFree');
      const nm = s.name ? ' ' + esc(s.name) : '';
      return `<div class="row"><span class="tag" style="color:${s.color}"><span class="dot" style="background:${s.color}"></span>${tr('P')}${i + 1}${nm}${i === me ? tr('you') : ''}</span><span style="font-size:10px">${what}</span></div>`;
    }).join('');
  }
  function humanCount() { return slots.filter(s => s.type !== 'bot').length; }
  function renderLobby() {
    if (!slots) return;
    $('#lobbySlots').innerHTML = slotRowsHtml(lobbyList(), 0);
    setOpt('lobbyNoBot', botsOn() ? humanCount() : 0);
    $('#lobbyWarn').textContent = !botsOn() && humanCount() < 2 ? tr('needTwo') : '';
    lobbyColors = slots.map((s, i) => s.type === 'bot' ? null : (s.color || DEFAULT_COLORS[i]));
    renderPickers();
    renderVotes($('#lobbyVotes'), votersOf(lobbyList()), validVote(slots[0].vote), (v) => { slots[0].vote = v; renderLobby(); broadcastLobby(); });
  }
  function broadcastLobby() { if (hostNet) hostNet.broadcast({ t: 'lobby', slots: lobbyList() }); }
  $('#btnLeaveLobby').onclick = () => { cleanupAll(); show('scr-title'); };
  function onlineCfg() {
    const bots = botsOn();
    slots[0].name = myName();
    return {
      mode: 'versus', online: true, target: +$('#lobbyTarget').value,
      noBotPac: bots && $('#lobbyNoBot').checked && humanCount() >= 2,
      players: slots.map(s => ({ kind: s.type === 'bot' ? (bots ? 'bot' : 'none') : 'human', label: s.name || '' })),
      colors: slots.map((s, i) => s.color || DEFAULT_COLORS[i]),
      items: slots.map((s, i) => i === 0 ? EATER_SKIN : s.type === 'bot' ? '' : (s.item || '')),
      mazeOrder: drawStage(slots.filter(s => s.type !== 'bot').map(s => validVote(s.vote))),
    };
  }
  $('#btnStartOnline').onclick = () => {
    Sfx.unlock();
    if (!botsOn() && humanCount() < 2) { renderLobby(); return; }
    startGame('host', onlineCfg());
  };

  function startMsg(slot, role) {
    const c = cfgLast;
    return { t: 'start', role, slot, cfg: { mode: c.mode, target: c.target, phoneMode: !!c.phoneMode, colors: c.colors || null, items: c.items || null, players: game.players.map(p => ({ kind: p.kind, label: p.label || '' })) } };
  }

  // ------------------------------------------------------------ online: convidado
  $('#joinCode').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#btnJoin').click(); });
  $('#btnJoin').onclick = () => {
    const code = $('#joinCode').value.trim().toUpperCase();
    if (code.length !== 4) { $('#onlineStatus').textContent = tr('code4'); $('#onlineStatus').className = 'status err'; return; }
    joinRoom(code);
  };
  function joinRoom(code) {
    Sfx.unlock();
    cleanupAll();
    if (Input.isTouch) { try { const el = document.documentElement; (el.requestFullscreen || el.webkitRequestFullscreen || (() => {})).call(el); } catch (e) {} }
    myRole = null; mySlot = -1; lobbyColors = null;
    $('#waitTitle').textContent = tr('connecting');
    $('#waitStatus').textContent = tr('looking', code); $('#waitStatus').className = 'status';
    $('#waitSlots').innerHTML = ''; $('#waitColor').style.display = 'none'; $('#waitItem').style.display = 'none'; $('#waitVoteBox').style.display = 'none'; lastLobby = null;
    show('scr-wait');
    clientNet = Net.join(code, {
      onOpen: () => { clientNet.send({ t: 'hello', touch: Input.isTouch, name: myName(), color: myColor, item: EATER_SKIN }); $('#waitStatus').textContent = tr('gotConn'); },
      onData: onClientMsg,
      onClose: () => { if (mode === 'client' || clientNet) { cleanupAll(); show('scr-title'); toast(tr('connClosed'), 4000); } },
      onError: (msg) => { $('#waitStatus').textContent = msg; $('#waitStatus').className = 'status err'; },
    });
  }
  $('#btnLeaveWait').onclick = () => { cleanupAll(); show('scr-title'); };


  // ------------------------------------------------------------ chat (online)
  const chatMsgs = [];
  const chatOn = () => !!((hostNet && !phoneMode) || (clientNet && myRole === 'player'));
  function addChat(m) {
    chatMsgs.push(m); if (chatMsgs.length > 60) chatMsgs.shift();
    const line = () => {
      const d = document.createElement('div');
      const n = document.createElement('b'); n.style.color = m.color || '#fff'; n.textContent = (m.name || (tr('P') + (m.slot + 1))) + ': ';
      d.appendChild(n); d.appendChild(document.createTextNode(m.text));
      return d;
    };
    document.querySelectorAll('[data-chatlog]').forEach(log => { log.appendChild(line()); while (log.children.length > 60) log.firstChild.remove(); log.scrollTop = log.scrollHeight; });
    if (S && mode !== 'menu') {
      const feed = $('#chatFeed'), d = line();
      feed.appendChild(d); while (feed.children.length > 5) feed.firstChild.remove();
      setTimeout(() => { d.style.opacity = '0'; setTimeout(() => d.remove(), 700); }, 8000);
    }
    if (m.slot !== (hostNet ? 0 : mySlot)) Sfx.click();
  }
  const cleanChat = (t) => String(t || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 80);
  let lastChatAt = {};
  function hostChat(slot, text) {
    text = cleanChat(text);
    const now = performance.now();
    if (!text || now - (lastChatAt[slot] || 0) < 400) return;
    lastChatAt[slot] = now;
    const s = slots && slots[slot];
    const color = game ? PLAYER_COLORS[slot] : (s && s.color) || DEFAULT_COLORS[slot];
    const m = { t: 'chat', slot, name: (s && s.name) || '', color, text };
    hostNet.broadcast(m); addChat(m);
  }
  function sendChat(text) {
    text = cleanChat(text);
    if (!text || !chatOn()) return;
    if (hostNet) hostChat(0, text); else clientNet.send({ t: 'chat', text });
  }
  document.querySelectorAll('.chatBox').forEach(box => {
    const inp = box.querySelector('.chatIn');
    const go = () => { sendChat(inp.value); inp.value = ''; };
    box.querySelector('.chatSend').onclick = go;
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  });
  function openChatBar() { if (!chatOn() || !S) return; $('#chatBar').classList.add('on'); setTimeout(() => $('#chatGameIn').focus(), 0); }
  function closeChatBar() { $('#chatBar').classList.remove('on'); $('#chatGameIn').blur(); }
  $('#chatGameIn').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { sendChat($('#chatGameIn').value); $('#chatGameIn').value = ''; closeChatBar(); }
    else if (e.key === 'Escape') { $('#chatGameIn').value = ''; closeChatBar(); }
    e.stopPropagation();
  });
  $('#chatGameSend').onclick = () => { sendChat($('#chatGameIn').value); $('#chatGameIn').value = ''; closeChatBar(); };
  $('#hbChat').onclick = () => { if ($('#chatBar').classList.contains('on')) closeChatBar(); else openChatBar(); };
  function clearChat() {
    chatMsgs.length = 0; lastChatAt = {};
    document.querySelectorAll('[data-chatlog]').forEach(l => l.innerHTML = '');
    $('#chatFeed').innerHTML = ''; closeChatBar();
  }

  // ------------------------------------------------------------ salas públicas
  let scanning = false, randomBusy = false;
  function refreshRooms() {
    if (scanning) return;
    scanning = true;
    $('#pubList').innerHTML = `<div class="status">${tr('scanningList')}</div>`;
    Net.scan((rooms, hidden) => {
      scanning = false;
      if (!$('#scr-online').classList.contains('on')) return;
      rooms.sort((a, b) => (a.started - b.started) || (b.n - a.n));
      const hid = hidden ? `<div class="status err">${tr('roomsHidden', hidden)}</div>` : '';
      if (!rooms.length) { $('#pubList').innerHTML = hid || `<div class="status">${tr('noRooms')}</div>`; return; }
      $('#pubList').innerHTML = hid;
      rooms.forEach(r => {
        const row = document.createElement('div'); row.className = 'row';
        row.innerHTML = `<span style="text-align:left;line-height:1.9">${esc(r.name ? tr('roomOf', r.name) : r.code)}<br><span style="color:#aab">${r.code} · ${r.n}/4</span></span>`;
        if (r.open) { const b = document.createElement('button'); b.className = 'btn small'; b.textContent = tr('joinBtn'); b.onclick = () => joinRoom(r.code); row.appendChild(b); }
        else { const t = document.createElement('span'); t.style.color = '#f99'; t.textContent = r.started ? tr('playing') : tr('full_'); row.appendChild(t); }
        $('#pubList').appendChild(row);
      });
    });
  }
  $('#btnRefresh').onclick = refreshRooms;
  $('#btnRandom').onclick = () => {
    Sfx.unlock();
    if (randomBusy) return;
    randomBusy = true;
    $('#onlineStatus').textContent = tr('searching'); $('#onlineStatus').className = 'status';
    Net.scan((rooms) => {
      randomBusy = false;
      if (!$('#scr-online').classList.contains('on')) return;
      const open = rooms.filter(r => r.open && r.code);
      if (open.length) joinRoom(open[Math.floor(Math.random() * open.length)].code);
      else { toast(tr('noneOpen'), 3500); createRoom(true); }
    });
  };

  let lastLobby = null;
  I18N.onChange(() => { if (lastLobby && myRole === 'player' && !S) renderVotes($('#waitVotes'), votersOf(lastLobby), lastLobby[mySlot] ? validVote(lastLobby[mySlot].vote) : -1, (v) => clientNet && clientNet.send({ t: 'vote', s: v })); });
  function onClientMsg(m) {
    switch (m.t) {
      case 'welcome':
        myRole = m.role; mySlot = m.slot != null ? m.slot : -1;
        if (myRole === 'phone') {
          Viewport.portrait();
          $('#waitTitle').innerHTML = tr('phoneJoined');
          $('#waitStatus').textContent = tr('phoneJoinedP');
        } else {
          $('#waitTitle').innerHTML = `<span id="waitMe" style="color:${DEFAULT_COLORS[mySlot]}">${esc(tr('youAre', mySlot + 1, myName()))}</span>`;
          $('#waitStatus').textContent = tr('waitHost');
          $('#waitColor').style.display = ''; $('#waitItem').style.display = '';
          if (m.colorOk === false) toast(tr('colorTaken'), 3500);
          renderPickers();
        }
        break;
      case 'full':
        $('#waitStatus').textContent = tr('full_' + (m.why || '')); $('#waitStatus').className = 'status err';
        break;
      case 'lobby':
        if (myRole === 'player') {
          $('#waitSlots').innerHTML = slotRowsHtml(m.slots, mySlot);
          lobbyColors = m.slots.map(x => (x.kind === 'host' || x.kind === 'remote') ? x.color : null);
          lastLobby = m.slots;
          renderVotes($('#waitVotes'), votersOf(m.slots), m.slots[mySlot] ? validVote(m.slots[mySlot].vote) : -1, (v) => clientNet && clientNet.send({ t: 'vote', s: v }));
          $('#waitVoteBox').style.display = '';
          if ($('#waitMe') && m.slots[mySlot]) $('#waitMe').style.color = m.slots[mySlot].color;
          renderPickers();
        }
        break;
      case 'colorTaken': toast(tr('colorTaken'), 3500); break;
      case 'chat': addChat(m); break;
      case 'start': startClient(m); break;
      case 's': applySnapshot(m); break;
      case 'end':
        cleanupAll(); show('scr-title'); toast(tr('hostEnded'), 4000);
        break;
    }
  }

  function startClient(m) {
    const c = m.cfg;
    if (m.role) myRole = m.role;
    if (m.slot != null && m.slot >= 0) mySlot = m.slot;
    setPlayerColors(c.colors); setPlayerItems(c.items);
    S = {
      mode: c.mode, target: c.target, phoneMode: c.phoneMode,
      players: c.players.map(p => ({ kind: p.kind, label: p.label || '', score: 0 })),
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
    S.level = o.lv; S.lives = o.li; S.round = o.rd; S.target = o.tg; S.theme = o.th;
    S.fruit = o.fr ? { x: o.fr[0], y: o.fr[1], type: o.fr[2] } : null;
    S.info = { catcher: o.inf.c, winner: o.inf.w, swapTo: o.inf.s, swapFrom: o.inf.f, newPac: o.inf.n, drawn: !!o.inf.d, caughtDur: o.inf.cd, tk: o.inf.tk, gain: o.inf.g, swapPrev: o.inf.sp, hdev: o.inf.hv };
    o.sc.forEach((v, i) => S.players[i].score = v);
    o.kd.forEach((v, i) => S.players[i].kind = v === 2 ? 'none' : v ? 'human' : 'bot');
    const w = S.maze.w;
    o.e.forEach((a, i) => {
      const e = S.ents[i];
      e.tx = a[0]; e.ty = a[1]; e.dir = a[2]; e.gs = a[3]; e.fright = !!a[4]; e.eagle = !!a[5]; e.eagleT = a[5] || 0; e.hiding = !!a[6]; e.hideT = a[6] ? HIDE_MAX - a[6] : 0;
      e.role = S.players[i].kind === 'none' ? 'off' : i === o.pac ? 'pac' : 'ghost';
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
    setPlayerColors(kind === 'host' ? cfg.colors : null);
    setPlayerItems(cfg.items || [EATER_SKIN]); // fora do online, o meu item vai para o J1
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
      mz: g.mazeIndex, lv: g.level, li: g.lives, rd: g.round, tg: g.target, th: g.theme,
      e: g.ents.map(e => [+e.x.toFixed(3), +e.y.toFixed(3), e.dir || e.face || 0, e.gs, e.fright ? 1 : 0, e.eagle ? Math.max(1, Math.ceil(e.eagleT || 1)) : 0, e.hiding ? Math.max(1, Math.ceil(HIDE_MAX - (e.hideT || 0))) : 0]),
      sc: g.players.map(p => p.score), kd: g.players.map(p => p.kind === 'none' ? 2 : p.kind === 'bot' ? 0 : 1),
      fr: g.fruit ? [g.fruit.x, g.fruit.y, g.fruit.type] : 0,
      inf: { c: g.info.catcher, w: g.info.winner, s: g.info.swapTo, f: g.info.swapFrom, n: g.info.newPac, d: g.info.drawn ? 1 : 0, cd: g.info.caughtDur, tk: g.info.tk, g: g.info.gain, sp: g.info.swapPrev, hv: g.info.hdev },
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
        case 'gfruit':
          Sfx.fruit(); Render.addFx({ x: ev.x, y: ev.y, text: String(ev.pts), color: PLAYER_COLORS[ev.p] });
          toast(tr('eagleGot', whoOf(S, ev.p)), 2600);
          break;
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
          if (mode === 'client' && myRole === 'player' && ev.p === mySlot) toast(tr('youPac'));
          break;
        case 'start': Sfx.start(); break;
        case 'go': Sfx.click(); Sfx.life(); break;
        case 'clear':
          Sfx.clear();
          if (S.mode === 'versus' && ev.x != null) Render.addFx({ x: ev.x, y: ev.y, text: '+' + ev.pts, color: PLAYER_COLORS[ev.p] });
          break;
        case 'tally': Sfx.click(); break;
        case 'life': Sfx.life(); break;
        case 'gameover': Sfx.stopSiren(); Sfx.win(); setTimeout(showResults, S.mode === 'versus' && ev.p != null ? 7000 : 1400); break;
        case 'fruitspawn': Sfx.life(); break;
      }
    }
  }

  // online: tela no estilo do portátil de duas telas; o Comilão pode desligar a visão 3D e ver só o mapa
  function onlineLayout(me, bottom) {
    if (S.pac === me && !Render.eater3D) return { type: 'full', me, bottom };
    return { type: 'ds', me, bottom };
  }
  function computeLayout() {
    if (!S) return { type: 'full' };
    const touchBottom = (Input.isTouch && Render.H > Render.W * 1.15) ? 230 : 0;
    if (mode === 'client') {
      if (myRole === 'phone') {
        return { type: 'full', me: S.players[S.pac].kind === 'human' ? S.pac : null, bottom: touchBottom, retro: true };
      }
      return onlineLayout(mySlot, touchBottom);
    }
    if (mode === 'classic') return { type: 'full', bottom: touchBottom };
    if (mode === 'host') return onlineLayout(0, touchBottom);
    if (phoneMode) return { type: 'ghosts', noPhone: !phoneConn };
    const humans = slots.filter(s => s.type === 'local').length;
    const pacHuman = slots[S.pac].type === 'local';
    if (humans === 0) return { type: 'dslocal' }; // só bots: mesma tela dividida estilo portátil
    if (pacHuman) return humans > 1 ? { type: 'dslocal', ghostMe: slots.findIndex((sl, i) => i !== S.pac && sl.type === 'local') } : { type: 'full', bottom: touchBottom };
    return { type: 'ghosts' };
  }

  function updateHudVisibility() {
    const inGame = (!!S && mode !== 'menu') || mode === 'arcade';
    $('#hudBtns').style.display = inGame ? 'flex' : 'none';
    $('#hbChat').style.display = inGame && chatOn() ? '' : 'none';
    let touchCtl = false;
    if (inGame && Input.isTouch) {
      if (mode === 'client' || mode === 'classic' || mode === 'host' || mode === 'arcade') touchCtl = true;
      if (mode === 'local' && slots && slots.filter(s => s.type === 'local').length === 1 && !phoneMode) touchCtl = true;
    }
    $('#dpad').style.display = touchCtl ? 'block' : 'none';
    Input.setJump(mode === 'arcade' && Arcade.active && Arcade.state && (Arcade.state.game === 'mania' || Arcade.state.game === 'lady'));
    Input.setSwipe(inGame && Input.isTouch);
  }

  function showResults() {
    if (!S || resultsShown) return;
    resultsShown = true;
    Sfx.stopSiren();
    const list = $('#resList');
    // versus com vencedor: a tela de vitória é desenhada no canvas; aqui ficam só os botões
    const vic = S.mode === 'versus' && S.info.winner != null;
    $('#scr-results').classList.toggle('vic', vic);
    if (S.mode === 'classic') {
      $('#resTitle').textContent = tr('gameOver');
      list.innerHTML = `<div class="row">${colorDot(0)}${tr('points')}<span class="sc">${S.players[0].score}</span></div><div class="row">${tr('level')}<span class="sc">${S.level}</span></div>`;
    } else {
      const win = S.info.winner;
      $('#resTitle').innerHTML = win != null ? `<span style="color:${PLAYER_COLORS[win]}">${esc(tr('won', whoOf(S, win)))}</span>` : tr('gameOver');
      const order = [0, 1, 2, 3].filter(i => S.players[i].kind !== 'none').sort((a, b) => S.players[b].score - S.players[a].score);
      list.innerHTML = order.map((i, k) => `<div class="row" style="border-color:${PLAYER_COLORS[i]}">${k === 0 ? '<span class="crown">👑</span>' : `<span>${tr('place', k + 1)}</span>`}${colorDot(i)}<span style="color:${PLAYER_COLORS[i]}">${esc(whoOf(S, i))}${S.players[i].kind === 'bot' ? ' BOT' : ''}${mode === 'client' && i === mySlot ? tr('you') : ''}</span><span class="sc">${S.players[i].score}</span></div>`).join('');
    }
    const canAgain = mode !== 'client';
    $('#btnAgain').style.display = canAgain ? 'block' : 'none';
    if (!canAgain) $('#resTitle').insertAdjacentHTML('beforeend', '<div class="status">' + tr('waitAgain') + '</div>');
    show('scr-results');
  }
  $('#btnAgain').onclick = () => {
    Sfx.unlock();
    if (mode === 'host') {
      if (!botsOn() && humanCount() < 2) { toast(tr('needTwo'), 3000); return; }
      cfgLast = onlineCfg();
    } else if (cfgLast.votes) cfgLast.mazeOrder = drawStage(cfgLast.votes);
    startGame(mode, cfgLast);
  };
  $('#btnResMenu').onclick = () => { cleanupAll(); show('scr-title'); };

  // ------------------------------------------------------------ pausa / teclas globais
  function canPause() { if (mode === 'arcade') return Arcade.active && !$('#scr-arcover').classList.contains('on'); return S && (mode === 'local' || mode === 'classic' || mode === 'host' || mode === 'client') && !resultsShown; }
  function openPause() {
    if (!canPause()) return;
    if (mode === 'local' || mode === 'classic' || mode === 'arcade') paused = true;
    $('#btnMute').textContent = tr('soundBtn', !Sfx.muted); $('#btnLangPause').textContent = tr('langBtn'); $('#btnGfxPause').textContent = tr('gfxBtn', Render.gfx); $('#btn3dPause').textContent = tr('eater3dBtn', Render.eater3D);
    $('#btn3dPause').style.display = (mode === 'host' || mode === 'client') ? '' : 'none';
    if (mode === 'arcade') $('#btnGfxPause').textContent = tr('gfxBtn', Arcade.style);
    show('scr-pause'); Sfx.stopSiren();
  }
  function closePause() { paused = false; show(null); }
  $('#btnResume').onclick = closePause;
  $('#hbPause').onclick = openPause;
  $('#btnMute').onclick = () => { const m = Sfx.toggleMute(); $('#btnMute').textContent = tr('soundBtn', !m); };
  $('#btnQuit').onclick = () => { const arc = mode === 'arcade'; cleanupAll(); if (arc) openArc(arcGame); else show('scr-title'); };
  Input.onKey((e) => {
    if (/INPUT|SELECT/.test((e.target && e.target.tagName) || '')) return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if ($('#scr-pause').classList.contains('on')) closePause(); else openPause();
    } else if (e.code === 'KeyM') { Sfx.toggleMute(); toast(tr('soundToast', !Sfx.muted), 1200); }
    else if (e.code === 'KeyF') fullscreen();
    else if (e.code === 'Enter' && game && phoneMode && !phoneConn && game.phase === 'swap') game.go();
    else if ((e.code === 'Enter' || e.code === 'KeyT') && S && mode !== 'menu' && chatOn() && !resultsShown) { e.preventDefault(); openChatBar(); }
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
    if (mode === 'arcade') return paused ? null : Arcade.music();
    if (!S || mode === 'menu') return 'menu';
    if (paused || resultsShown || S.phase === 'gameover' || S.phase === 'caught' || S.phase === 'tally' || S.phase === 'handoff' || S.phase === 'roulette') return null;
    if (S.power > 0 && S.phase === 'play') return 'power';
    return (MAZE_DEFS[S.mazeIndex] && MAZE_DEFS[S.mazeIndex].music) || 'stage0';
  }

  // fundo em pixels: raios girando na cor do jogador, com pontilhado de portátil
  function pxBackground(cv, color, t, rays) {
    const r = cv.getBoundingClientRect();
    const w = Math.max(16, Math.round(r.width / 6)), h = Math.max(16, Math.round(r.height / 6));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; cv._img = null; }
    const g = cv.getContext('2d');
    if (!cv._img) cv._img = g.createImageData(w, h);
    const img = cv._img, d = img.data;
    const n = parseInt(color.slice(1), 16), base = [n >> 16, (n >> 8) & 255, n & 255];
    const cx = w / 2, cy = h * 0.4, maxd = Math.hypot(w, h) * 0.6;
    const rot = Math.floor(t * 8) / 8 * 0.35;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      let band = Math.min(3, Math.floor(Math.hypot(dx, dy) / maxd * 4)); // 0 perto .. 3 longe
      let f = [0.62, 0.42, 0.26, 0.14][band];
      if (rays) {
        const a = (Math.atan2(dy, dx) + rot + Math.PI * 4) % (Math.PI / 6);
        if (a < Math.PI / 12) f *= 1.45;
      }
      if (band > 0 && ((x + y) & 1) && band % 2 === 1) f *= 0.75; // pontilhado
      const i = (y * w + x) * 4;
      d[i] = base[0] * f; d[i + 1] = base[1] * f; d[i + 2] = base[2] * f; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }
  function pxScene(c) {
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, c.width, c.height);
    return g;
  }
  const blit = (g, spr, x, y) => g.drawImage(spr, Math.round(x - spr.width / 2), Math.round(y - spr.height / 2));

  // tela "sua vez" no celular do modo TV
  let ptShownFor = null;
  let piShownFor = null;
  function updatePhoneIdle(now) {
    const el = $('#phoneIdle');
    const want = mode === 'client' && myRole === 'phone' && S && S.maze && S.players[S.pac].kind === 'bot' && S.phase !== 'gameover' && S.phase !== 'roulette' && !resultsShown;
    if (!want) { if (piShownFor != null) { el.classList.remove('on'); piShownFor = null; } return; }
    const p = S.pac;
    if (piShownFor !== p) {
      piShownFor = p;
      $('#piName').innerHTML = tr('botIsPac', PLAYER_COLORS[p], p + 1);
      el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    }
    const t = now / 1000;
    pxBackground($('#piBg'), '#3a3a8a', t, false);
    const c = $('#piCanvas'), g = pxScene(c);
    // celular dormindo com "z" subindo
    blit(g, Pix.phone(Math.floor(t * 2) % 2 ? '#0c1a10' : '#10241a'), 22, 22);
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.5 + i / 3) % 1;
      if (k < 0.85) Pix.text(g, 'z', 36 + k * 18, 14 - k * 14, '#ffffff');
    }
    // comilão-bot andando e comendo bolinhas no chão
    const W = c.width, span = W + 24, x = (t * 30) % span - 12, y = 46;
    g.fillStyle = '#ffcfb0';
    for (let dx = 4; dx < W; dx += 8) if (dx > x + 2 || dx < x - span + W) g.fillRect(dx, y - 1, 2, 2);
    blit(g, Pix.eater(PLAYER_COLORS[p], 4, Math.floor(t * 12) % 4, null), x, y);
    blit(g, Pix.ghost(PLAYER_COLORS[(p + 1) % 4], 4, Math.floor(t * 6), 'n'), x - 26, y);
  }

  function updatePhoneTurn(now) {
    updatePhoneIdle(now);
    const el = $('#phoneTurn');
    const want = mode === 'client' && myRole === 'phone' && S && S.phase === 'swap' && S.info.swapTo != null;
    if (!want) { if (ptShownFor != null) { el.classList.remove('on'); ptShownFor = null; } return; }
    const to = S.info.swapTo, from = S.info.swapFrom;
    if (ptShownFor !== to) {
      ptShownFor = to;
      el._t0 = now; el._sawNotUp = false;
      $('#ptName').textContent = tr('playerN', to + 1, pname(to).toUpperCase());
      $('#ptFrom').textContent = from != null ? tr('passedTo', from + 1) : tr('firstPac');
      $('#ptGo').disabled = false; $('#ptGo').textContent = tr('startBtn');
      $('#ptGo').style.background = PLAYER_COLORS[to];
      el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
      Input.resetTouch();
    }
    const t = now / 1000, tt = (now - (el._t0 || now)) / 1000;
    // virou o celular em pé? começa sozinho, sem precisar tocar no botão
    // (precisa ter visto o celular fora da posição em pé depois que a tela apareceu)
    if (Viewport.pose && Viewport.pose !== 'up') el._sawNotUp = true;
    if (!$('#ptGo').disabled && tt > 1.2 && el._sawNotUp && Viewport.pose === 'up' && Viewport.poseFor > 500) $('#ptGo').click();
    pxBackground($('#ptBg'), PLAYER_COLORS[to], t, true);
    const c = $('#ptCanvas'), g = pxScene(c);
    const col = PLAYER_COLORS[to], W = c.width, gy = 34;
    // animação de entregar o celular: o fantasma (quem pegou) joga o celular para o novo Comilão
    const cyc = tt % 3.2;
    const ex = from != null ? 70 : W / 2;
    const hop = cyc > 1.3 ? Math.abs(Math.sin((cyc - 1.3) * 7)) * 5 : 0;
    if (from != null) {
      const gx = 22;
      blit(g, Pix.ghost(PLAYER_COLORS[from], 4, Math.floor(t * 6), 'n'), gx, gy);
      let px, py;
      if (cyc < 0.4) { px = gx + 10; py = gy - 2; }
      else if (cyc < 1.3) { const k = (cyc - 0.4) / 0.9; px = gx + 10 + (ex - gx - 16) * k; py = gy - 2 - Math.sin(k * Math.PI) * 26; }
      else { px = ex - 6; py = gy - 14 - hop; }
      blit(g, Pix.phone(Math.floor(t * 4) % 2 ? '#3dff8a' : '#1fbf60'), px, py);
    } else {
      blit(g, Pix.phone(Math.floor(t * 4) % 2 ? '#3dff8a' : '#1fbf60'), ex, gy - 20 - hop);
    }
    const look = from != null && cyc < 1.3 ? 3 : (Math.floor(t / 1.2) % 2 ? 4 : 3);
    blit(g, Pix.eater(col, look, Math.floor(t * 10) % 4, null), ex, gy + 6 - hop);
    // estrelinhas quando pega o celular
    if (cyc > 1.3 && cyc < 2.4) {
      const k = Math.floor((cyc - 1.3) * 10);
      g.fillStyle = '#fff';
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3, r = 8 + k * 2;
        g.fillRect(Math.round(ex - 6 + Math.cos(a) * r), Math.round(gy - 14 + Math.sin(a) * r), 2, 2);
      }
    }
    g.fillStyle = '#ffcfb0';
    for (let dx = 4; dx < W; dx += 8) g.fillRect(dx, 52, 2, 2);
  }
  $('#ptGo').onclick = () => {
    Sfx.unlock(); Sfx.click();
    if (clientNet) clientNet.send({ t: 'go' });
    $('#ptGo').disabled = true; $('#ptGo').textContent = tr('starting');
    if (navigator.vibrate) navigator.vibrate(60);
  };

  function cleanupAll() {
    if (hostNet) { try { hostNet.broadcast({ t: 'end' }); } catch (e) {} const h = hostNet; hostNet = null; setTimeout(() => h.close(), 150); }
    if (clientNet) { const c = clientNet; clientNet = null; c.close(); }
    game = null; S = null; mode = 'menu'; paused = false; resultsShown = false;
    if (publisher) { publisher.close(); publisher = null; }
    setPlayerColors(null); setPlayerItems(null); lobbyColors = null;
    if (Arcade.active) Arcade.stop();
    if (mode === 'arcade') mode = 'menu';
    clearChat();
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
    if (document.body.classList.contains('retro') !== (myRole === 'phone')) document.body.classList.toggle('retro', myRole === 'phone');
    if (mode === 'client' && S) {
      S.time += dt; interpolate(dt); sendInput(now);
      if (lastSnapRecv && now - lastSnapRecv > 6000 && !resultsShown) { cleanupAll(); show('scr-title'); toast(tr('hostLost'), 4000); }
    }
    if (mode === 'arcade') {
      Sfx.music(wantMusic());
      Arcade.frame(dt, paused);
      requestAnimationFrame(loop);
      return;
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
  window.__cv = { Arcade, openArc, startArc, get arcCfg() { return arcCfg; }, get game() { return game; }, get S() { return S; }, get mode() { return mode; }, startGame, get slots() { return slots; }, set slots(v) { slots = v; } };
})();
