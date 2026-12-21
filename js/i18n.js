// Idiomas: inglês é o padrão; português pode ser escolhido nas configurações (fica salvo).
// No HTML, elementos com data-i18n="chave" guardam o texto em português e trocam para o inglês.
const I18N = (() => {
  let lang = 'en';
  try { lang = localStorage.getItem('cv-lang') === 'pt' ? 'pt' : 'en'; } catch (e) {}

  // textos do HTML em inglês (o português fica no próprio index.html)
  const HTML_EN = {
    h1: 'CHOMPER<br>VERSUS',
    sub: '1 chomper vs 3 ghosts — catch the chomper to become the chomper!',
    mLocal: '👥 LOCAL VERSUS (SAME SCREEN)',
    mSolo: '🕹️ SINGLE PLAYER',
    mPhone: '📺 PHONE MODE (TV + PHONE)',
    mJoin: '📱 JOIN WITH CODE',
    howto: 'HOW TO PLAY',
    fs: 'FULLSCREEN',
    settings: '⚙️ SETTINGS',
    rotate: '↻ ROTATE SCREEN',
    foot: 'Original game. Characters, mazes and sounds made for this game.<br>Press Start 2P font (SIL OFL).',
    hSolo: 'SINGLE PLAYER',
    classic: 'CLASSIC<br><span style="font-size:9px;color:#ccc">You are always the Chomper, with lives and levels</span>',
    modern: 'MODERN (VERSUS WITH BOTS)<br><span style="font-size:9px;color:#ccc">Random Chomper; catch the chomper to become it</span>',
    goal: 'GOAL',
    control: 'CONTROLS',
    controlDesc: 'Arrows / WASD / Gamepad / Swipe',
    back: '◀ BACK',
    phoneQr: '📷 Point your phone camera at the QR Code:',
    phoneOr: 'or open the game on your phone, tap <b>JOIN WITH CODE</b> and type:',
    phoneNote: 'The ghosts play here on the TV/computer. Whoever is the Chomper grabs the phone!',
    maze: 'MAZE',
    rotation: 'Rotation',
    stageVote: 'STAGE VOTE',
    stageModern: 'STAGE (MODERN MODE)',
    voteHint: 'Click a stage to vote. Bots do not vote. The stage is drawn from the votes.',
    voteHintLocal: 'Each player picks a stage next to their controller. Bots do not vote. The stage is drawn from the votes.',
    nobot: '🎲 BOTS NEVER BECOME CHOMPER<br><span style="color:#aab;font-size:8px">If a bot catches the chomper, a random human ghost becomes it. Needs 2+ players.</span>',
    start: '▶ START',
    onlineP: 'Create a room and share the code with your friends. Empty spots become bots.',
    createRoom: 'CREATE ROOM',
    onlineOr: 'Or join a room:',
    join: 'JOIN',
    hLobby: 'ONLINE ROOM',
    lobbyP: 'Scan the QR Code or use the room code:',
    leave: '◀ LEAVE',
    howtoBody: `
    <p>• One player is the <b>Chomper</b> and the other three are <b>ghosts</b>. The first Chomper is <b>picked at random</b> and starts with <b>1600 points</b>.</p>
    <p>• Each player always keeps the same color: <span style="color:#ff3b3b">P1 red</span>, <span style="color:#3b8bff">P2 blue</span>, <span style="color:#ff79d6">P3 pink</span>, <span style="color:#ff9f1c">P4 orange</span> — chomper or ghost.</p>
    <p>• The <b>Chomper sees the whole maze</b>. <b>Ghosts only see around themselves</b> (each in their own little screen). Watch the radar: disappearing dots show where the chomper is!</p>
    <p>• Dot = 10, power dot = 50 (scares the ghosts), ghosts = 200/400/800/1600, fruits give a bonus.</p>
    <p>• The ghost that <b>catches the Chomper</b> steals its <b>1600 points</b> and <b>becomes the new Chomper</b>.</p>
    <p>• Clearing a maze gives the Chomper a <b>1600 bonus</b>. After each catch or cleared stage, a <b>total screen</b> shows everyone's points.</p>
    <p>• Ghosts can eat the <b>fruit</b> too: they get its points and <b>EAGLE EYE</b>, a much wider view until the round ends.</p>
    <p>• 6 stages, each with its own look: Neon City, Enchanted Grove, Wooden Pier, Haunted Graveyard, Old Mansion and Pillar Temple. Each player <b>votes</b> for a stage (bots don't vote) and the game draws one from the votes.</p>
    <p>• First to reach the <b>points goal</b> wins!</p>
    <p>• <b>Phone Mode:</b> the ghosts play on the TV/computer and the Chomper plays on the phone, like the old days of a handheld plugged into the console. Scan the TV's <b>QR Code</b> with the phone to connect. When someone becomes the Chomper, they grab the phone and press <b>START</b>.</p>
    <p>• <b>Bots never become Chomper</b> (option with 2+ players): if a bot catches the Chomper, a random human ghost becomes the Chomper and gets the 1600 points.</p>
    <p>• On a phone, if the screen is sideways, use <b>↻ ROTATE SCREEN</b>.</p>
    <p>• <b>Controls:</b> Arrows, WASD, IJKL, Numpad (8 4 5 6), gamepads (d-pad/stick) or swipe. <b>Esc/P</b> pauses. <b>M</b> toggles sound. <b>F</b> fullscreen.</p>`,
    again: 'PLAY AGAIN',
    hPaused: 'PAUSED',
    resume: 'RESUME',
    quit: 'QUIT TO MENU',
    piP1: 'You don\'t need the phone now.<br>Put it down and watch!',
    piP2: 'When a player becomes the Chomper, the phone vibrates and lets you know.',
    ptP: 'YOU ARE THE CHOMPER!<br>Turn the phone upright: the game starts by itself.',
    hSettings: 'SETTINGS',
    language: 'LANGUAGE',
    sound: 'SOUND',
    phJoin: 'CODE',
    chatPh: 'Message...',
    gfx: 'GRAPHICS',
    gfxNormal: 'Normal',
    gfxPixel: '8-bit sprites',
    gfxGba: '32-bit sprites',
    hubTitle: 'CHOMPER<br>COLLECTION',
    hubSub: 'Pick a game',
    devQ: 'WHERE ARE YOU PLAYING?',
    devSub: 'The screen and controls adapt to your device. You can change it later in settings.',
    devPc: 'COMPUTER',
    devPcD: 'Keyboard or gamepad, up to 4 on one screen',
    devMobile: 'PHONE',
    devMobileD: 'Swipe your finger to move the Chomper',
    device: 'DEVICE',
    devPcOpt: '💻 Computer',
    devMobileOpt: '📱 Phone',
    gVersus: 'CHOMPER VERSUS',
    gVersusD: '1 chomper against 3 ghosts, up to 4 players',
    gClassic: 'CHOMPER CLASSIC',
    gClassicD: 'Pixel-art arcade, endless levels, 1 or 2 players',
    gMania: 'CHOMPER MANIA',
    gManiaD: 'Full-screen 3D, jump over ghosts, new jumping ghost. 2 players in split screen',
    gRemix: 'CHOMPER REMIX',
    gRemixD: '15 rounds, golden ghost, mega ghost, boss and credits. 1 or 2 players',
    backGames: '◀ GAMES',
    arcPlayers: 'PLAYERS',
    arcGhostCols: '🎨 GHOST COLORS',
    arcPlay: '▶ PLAY',
    eater3d: 'CHOMPER 3D (ONLINE)',
    e3dOn: 'Map + 3D',
    e3dOff: 'Map only',
    name: 'NAME',
    color: 'COLOR',
    random: '🎲 RANDOM MATCH',
    openRooms: 'OPEN ROOMS',
    refresh: '↻ REFRESH',
    room: 'ROOM',
    visPrivate: '🔒 PRIVATE (CODE)',
    visPublic: '🌐 PUBLIC',
    bots: '🤖 FILL EMPTY SPOTS WITH BOTS<br><span style="color:#aab;font-size:8px">Off: only people play (at least 2 players).</span>',
  };

  // textos usados pelo código: [inglês, português]; funções recebem parâmetros
  const D = {
    gClassic: ['CHOMPER CLASSIC', 'COMILÃO CLÁSSICO'],
    gRemix: ['CHOMPER REMIX', 'COMILÃO REMIX'],
    gMania: ['CHOMPER MANIA', 'COMILÃO MANIA'],
    maniaJumpHint: ['JUMP: SPACE / ENTER / A / TAP', 'PULAR: ESPAÇO / ENTER / A / TOQUE'],
    maniaClear: ['STAGE CLEAR!', 'FASE COMPLETA!'],
    maniaHelp: ['Jump over the ghosts! The purple ghost jumps too, and the lime one is fast. You only see around you.', 'Pule por cima dos fantasmas! O fantasma roxo também pula, e o verde-limão é rápido. Você só enxerga em volta de você.'],
    arcP: [(n) => 'P' + n, (n) => 'J' + n],
    arcHi: ['HIGH SCORE', 'RECORDE'],
    arcReady: ['READY!', 'PRONTO!'],
    soon: ['Coming soon!', 'Em breve!'],
    ctlAny: ['Any (keys / pad / touch)', 'Qualquer (teclado / controle / toque)'],
    ghostPers: [['Chaser', 'Ambusher', 'Flanker', 'Shy'], ['Perseguidor', 'Emboscador', 'Flanqueador', 'Tímido']],
    resetColors: ['↺ DEFAULT COLORS', '↺ CORES PADRÃO'],
    gfxName: [(v) => ({ normal: 'Modern', pixel: '8-bit', gba: '32-bit' }[v]), (v) => ({ normal: 'Moderno', pixel: '8-bit', gba: '32 bits' }[v])],
    newRecord: ['NEW RECORD!', 'NOVO RECORDE!'],
    roundN: [(n, t) => `ROUND ${n}/${t}`, (n, t) => `ROUND ${n}/${t}`],
    crN: [(n) => `CR ${n}`, (n) => `CR ${n}`],
    credits: [(n) => `CREDITS: ${n}`, (n) => `CRÉDITOS: ${n}`],
    bossTitle: ['THE GHOST KING!', 'O REI FANTASMA!'],
    bossDown: ['KING DEFEATED!', 'REI DERROTADO!'],
    achUnlocked: ['ACHIEVEMENT!', 'CONQUISTA!'],
    achTitle: ['ACHIEVEMENTS', 'CONQUISTAS'],
    achBtn: ['🏆 ACHIEVEMENTS', '🏆 CONQUISTAS'],
    contBtn: [(n) => `▶ CONTINUE (1 CREDIT) — YOU HAVE ${n}`, (n) => `▶ CONTINUAR (1 CRÉDITO) — VOCÊ TEM ${n}`],
    contQ: ['CONTINUE?', 'CONTINUAR?'],
    contYes: ['▲ UP: YES (1 CREDIT)', '▲ CIMA: SIM (1 CRÉDITO)'],
    contNo: ['▼ DOWN: NO', '▼ BAIXO: NÃO'],
    noCredits: ['No credits left: you cannot continue.', 'Sem créditos: não dá para continuar.'],
    crEarned: [(n) => `Credits earned this game: ${n}`, (n) => `Créditos ganhos nesta partida: ${n}`],
    theEnd: ['THE END', 'FIM'],
    remixHelp: ['Each ghost you eat = +1 credit. Achievements give extra credits. 1 credit = continue after game over.', 'Cada fantasma comido = +1 crédito. Conquistas dão créditos extras. 1 crédito = continuar depois do game over.'],
    endingLines: [['CONGRATULATIONS!', '', 'THE GHOST KING', 'HAS FALLEN', '', 'THE GHOSTS ARE BACK', 'TO PLAYING TAG', '', 'THANKS FOR PLAYING', 'CHOMPER REMIX', '', 'THE END'],
      ['PARABÉNS!', '', 'O REI FANTASMA', 'FOI DERROTADO', '', 'OS FANTASMAS VOLTARAM', 'A BRINCAR DE PEGA-PEGA', '', 'OBRIGADO POR JOGAR', 'COMILÃO REMIX', '', 'FIM']],
    pname: [['Red', 'Blue', 'Pink', 'Orange'], ['Vermelho', 'Azul', 'Rosa', 'Laranja']],
    mazes: [['Neon City', 'Enchanted Grove', 'Wooden Pier', 'Haunted Graveyard', 'Old Mansion', 'Pillar Temple'], ['Cidade Neon', 'Bosque Encantado', 'Píer de Madeira', 'Cemitério Assombrado', 'Casarão Antigo', 'Templo dos Pilares']],
    eagle: ['EAGLE EYE', 'VISÃO DE ÁGUIA'],
    fruitUp: ['FRUIT!', 'FRUTA!'],
    lookTv: ['LOOK AT THE TV SCREEN!', 'OLHE PARA A TELA DA TV!'],
    pacW: ['CHOMPER', 'COMILÃO'],
    youArePac: ["YOU'RE THE CHOMPER!", 'VOCÊ É O COMILÃO!'],
    isThePac: [(n) => `${n} IS THE CHOMPER!`, (n) => `${n} É O COMILÃO!`],
    newPacIs: [(n) => `${n} IS THE NEW CHOMPER!`, (n) => `${n} É O NOVO COMILÃO!`],
    takePhone2: ['Take the phone and press START.', 'Pegue o celular e aperte COMEÇAR.'],
    goalW: ['GOAL', 'META'],
    powerOn: ['POWER!', 'SUPER!'],
    winnerW: ['WINNER', 'GANHOU'],
    loserW: ['LOSER', 'PERDEU'],
    clearW: ['CLEAR!', 'LIMPOU!'],
    winnerBig: ['WINNER', 'VENCEDOR'],
    playerNum: [(n) => `PLAYER ${n}`, (n) => `JOGADOR ${n}`],
    levelW: ['LEVEL', 'NIVEL'],
    livesW: ['LIVES', 'VIDAS'],
    scoreW: ['SCORE', 'PONTOS'],
    userW: ['PLAYER', 'JOGADOR'],
    eagleGot: [(n) => `${n} ate the fruit: EAGLE EYE!`, (n) => `${n} comeu a fruta: VISÃO DE ÁGUIA!`],
    clearBonus: [(p, n) => `+${p} ${n}`, (p, n) => `+${p} ${n}`],
    tallyClear: ['STAGE CLEAR!', 'FASE CONCLUIDA!'],
    tallyCaught: ['TOTAL', 'TOTAL'],
    stageVote: ['STAGE VOTE', 'VOTAÇÃO DA FASE'],
    voteHint: ['Click a stage to vote. Bots do not vote. The stage is drawn from the votes.', 'Clique numa fase para votar. Bots não votam. A fase é sorteada entre os votos.'],
    voteRandom: ['Random', 'Aleatória'],
    votesN: [(n) => n === 1 ? '1 vote' : `${n} votes`, (n) => n === 1 ? '1 voto' : `${n} votos`],
    stageDrawn: [(n) => `STAGE: ${n}`, (n) => `FASE: ${n}`],
    title: ['Chomper Collection', 'Coletânea Comilão'],
    on: ['ON', 'LIGADO'], off: ['OFF', 'DESLIGADO'],
    soundBtn: [(on) => 'SOUND: ' + (on ? 'ON' : 'OFF'), (on) => 'SOM: ' + (on ? 'LIGADO' : 'DESLIGADO')],
    soundToast: [(on) => on ? 'Sound on' : 'Sound off', (on) => on ? 'Som ligado' : 'Som desligado'],
    eater3dBtn: [(on) => '🧊 CHOMPER 3D (V): ' + (on ? 'ON' : 'OFF'), (on) => '🧊 COMILÃO 3D (V): ' + (on ? 'LIGADO' : 'DESLIGADO')],
    gfxBtn: [(p) => '🎨 GRAPHICS: ' + ({ pixel: '8-BIT', gba: '32-BIT' }[p] || 'NORMAL'), (p) => '🎨 GRÁFICOS: ' + ({ pixel: '8-BIT', gba: '32 BITS' }[p] || 'NORMAL')],
    langBtn: ['🌐 LANGUAGE: ENGLISH', '🌐 IDIOMA: PORTUGUÊS'],
    localTitle: ['LOCAL VERSUS', 'VERSUS LOCAL'],
    phoneTitle: ['PHONE MODE', 'MODO CELULAR'],
    devConflict: ['Two players are using the same keys/gamepad!', 'Dois jogadores estão usando as mesmas teclas/controle!'],
    needPhone: ['Connect the phone to start.', 'Conecte o celular para começar.'],
    creating: ['Creating room...', 'Criando sala...'],
    waitPhone: ['Waiting for the phone...', 'Aguardando o celular...'],
    phoneOk: ['✔ Phone connected!', '✔ Celular conectado!'],
    phoneOkToast: ['📱 Phone connected!', '📱 Celular conectado!'],
    phoneLost: ['Phone disconnected. Waiting...', 'Celular desconectado. Aguardando...'],
    phoneLostToast: ['📱 Phone disconnected! Use the same code to reconnect.', '📱 Celular desconectou! Use o mesmo código para reconectar.'],
    roomOpen: ['Room open! Waiting for players...', 'Sala aberta! Esperando jogadores...'],
    joined: [(n) => `${n} joined the room!`, (n) => `${n} entrou na sala!`],
    left: [(n) => `${n} left — a bot took over.`, (n) => `${n} saiu — um bot assumiu.`],
    host: ['Host', 'Anfitrião'],
    connected: ['Connected', 'Conectado'],
    botFree: ['🤖 Bot (open spot)', '🤖 Bot (vaga livre)'],
    you: [' (YOU)', ' (VOCÊ)'],
    youShort: ['(YOU)', '(VC)'],
    code4: ['The code has 4 letters.', 'O código tem 4 letras.'],
    connecting: ['CONNECTING...', 'CONECTANDO...'],
    looking: [(c) => `Looking for room ${c}...`, (c) => `Procurando a sala ${c}...`],
    gotConn: ['Connected! Waiting for an answer...', 'Conectado! Esperando resposta...'],
    connClosed: ['The connection to the room was closed.', 'A conexão com a sala foi encerrada.'],
    phoneJoined: ['📱 PHONE CONNECTED!', '📱 CELULAR CONECTADO!'],
    phoneJoinedP: ['When you are the Chomper, this phone is your controller. Waiting for the TV to start...', 'Quando você for o Comilão, este celular é o seu controle. Aguardando a TV começar...'],
    youAre: [(n, name) => `YOU ARE P${n}${name ? ' (' + name + ')' : ''}`, (n, name) => `VOCÊ É O J${n}${name ? ' (' + name + ')' : ''}`],
    waitHost: ['Waiting for the host to start the match...', 'Aguardando o anfitrião começar a partida...'],
    full_phone: ['A phone is already connected.', 'Já tem um celular conectado.'],
    full_started: ['The match already started. Wait for the next one!', 'A partida já começou. Espere a próxima!'],
    full_room: ['The room is full (4 players).', 'A sala está cheia (4 jogadores).'],
    full_: ['Room full.', 'Sala cheia.'],
    hostEnded: ['The host ended the match.', 'O anfitrião encerrou a partida.'],
    hostLost: ['Lost connection to the host.', 'Conexão perdida com o anfitrião.'],
    gameOver: ['GAME OVER', 'FIM DE JOGO'],
    points: ['SCORE', 'PONTOS'],
    level: ['LEVEL', 'NIVEL'],
    won: [(n) => `${n} WINS!`, (n) => `${n} VENCEU!`],
    place: [(k) => ['1st', '2nd', '3rd', '4th'][k - 1], (k) => k + 'º'],
    waitAgain: ['Wait for the host to start another match...', 'Aguarde o anfitrião começar outra partida...'],
    botIsPac: [(c, n) => `THE BOT <span style="color:${c}">P${n}</span> WILL BE THE CHOMPER`, (c, n) => `O BOT <span style="color:${c}">J${n}</span> VAI SER O COMILÃO`],
    playerN: [(n, name) => `PLAYER ${n} (${name})`, (n, name) => `JOGADOR ${n} (${name})`],
    passedTo: [(n) => `P${n} passed the phone to you!`, (n) => `J${n} passou o celular para você!`],
    firstPac: ['First Chomper of the match!', 'Primeiro Comilão da partida!'],
    youPac: ['YOU ARE THE CHOMPER! EAT EVERYTHING!', 'VOCÊ É O COMILÃO! COMA TUDO!'],
    startBtn: ['▶ START', '▶ COMEÇAR'],
    starting: ['STARTING...', 'COMEÇANDO...'],
    // online: salas públicas, nomes e cores
    searching: ['Looking for open matches...', 'Procurando partidas abertas...'],
    noneOpen: ['No open match found — creating a public room!', 'Nenhuma partida aberta — criando uma sala pública!'],
    scanningList: ['Looking for rooms...', 'Procurando salas...'],
    noRooms: ['No open rooms right now. Create one!', 'Nenhuma sala aberta agora. Crie uma!'],
    roomOf: [(n) => `${n}'s room`, (n) => `Sala de ${n}`],
    playing: ['IN GAME', 'JOGANDO'],
    joinBtn: ['JOIN', 'ENTRAR'],
    emptySlot: ['— empty —', '— vaga vazia —'],
    needTwo: ['With bots off you need at least 2 players.', 'Sem bots, precisa de pelo menos 2 jogadores.'],
    colorTaken: ['That color is taken — you got your default color.', 'Essa cor já é de outro jogador — você ficou com a sua cor padrão.'],
    // telas do jogo (canvas)
    P: ['P', 'J'],
    bot: [' BOT', ' BOT'],
    goingHome: ['GOING HOME...', 'VOLTANDO PRA CASA...'],
    leaving: ['LEAVING...', 'SAINDO...'],
    hiding: ['HIDING ▲ ', 'ESCONDIDO ▲ '],
    run: ['RUN! ', 'FUJA! '],
    goalN: [(n) => `GOAL ${n}`, (n) => `META ${n}`],
    levelN: [(n) => `LEVEL ${n}`, (n) => `NIVEL ${n}`],
    pointsN: [(n) => `SCORE ${n}`, (n) => `PONTOS ${n}`],
    starPac: ['* = CHOMPER', '* = COMILÃO'],
    pacIs: [(n) => `CHOMPER: ${n}`, (n) => `COMILÃO: ${n}`],
    ready: ['READY!', 'PRONTO!'],
    pacPlayer: [(n) => `CHOMPER: ${n}`, (n) => `COMILÃO: ${n}`],
    botCaught: [(n) => `${n} (BOT) CAUGHT THE CHOMPER!`, (n) => `${n} (BOT) PEGOU O COMILÃO!`],
    draw: ['🎲 DRAWING THE NEW CHOMPER', '🎲 SORTEIO DO NOVO COMILÃO'],
    becomes: [(n) => `${n} IS THE CHOMPER!`, (n) => `${n} VIRA O COMILÃO!`],
    bonusFor: [(b, n) => `+${b} FOR ${n}`, (b, n) => `+${b} PARA ${n}`],
    excellent: ['EXCELLENT!', 'EXCELENTE!'],
    gameCleared: ['GAME CLEARED!!', 'JOGO ZERADO!!'],
    caught: [(n) => `${n} CAUGHT THE CHOMPER!`, (n) => `${n} PEGOU O COMILÃO!`],
    caughtSolo: ['CAUGHT!', 'PEGO!'],
    cleared: ['MAZE CLEARED!', 'LABIRINTO LIMPO!'],
    paused: ['PAUSED', 'PAUSADO'],
    grabPhone: ['GRAB THE PHONE!', 'PEGUE O CELULAR!'],
    swapPhone: ['PHONE SWAP!', 'TROCA DE CELULAR!'],
    becomesLong: [(n, name) => `PLAYER ${n} (${name}) IS THE CHOMPER`, (n, name) => `JOGADOR ${n} (${name}) VIRA O COMILÃO`],
    noPhone: ['PHONE DISCONNECTED!', 'CELULAR DESCONECTADO!'],
    noPhoneHint: ['RECONNECT OR PRESS ENTER TO PLAY HERE', 'CONECTE DE NOVO OU APERTE ENTER PARA JOGAR AQUI'],
    takePhone: [(n) => `P${n}: GRAB THE PHONE AND PRESS START`, (n) => `J${n}: PEGUE O CELULAR E APERTE COMEÇAR`],
    backCtl: [(n) => `P${n}: GO BACK TO YOUR CONTROLLER`, (n) => `J${n}: VOLTE PARA O SEU CONTROLE`],
    // dispositivos
    'kb:main': ['Keyboard: Arrows + WASD', 'Teclado: Setas + WASD'],
    'kb:arrows': ['Keyboard: Arrows', 'Teclado: Setas'],
    'kb:wasd': ['Keyboard: WASD', 'Teclado: WASD'],
    'kb:ijkl': ['Keyboard: IJKL', 'Teclado: IJKL'],
    'kb:numpad': ['Keyboard: Numpad 8456', 'Teclado: Numpad 8456'],
    gp: [(n) => `Gamepad ${n}`, (n) => `Controle ${n}`],
    // rede
    netLib: ['The network library did not load.', 'Biblioteca de rede não carregou.'],
    netNotFoundCode: [(c) => `Could not find room ${c}.`, (c) => `Não foi possível encontrar a sala ${c}.`],
    netErr: ['Network error.', 'Erro de rede.'],
    netNoLink: ['The room exists, but your network blocked the connection. Try another Wi-Fi or mobile data, or both players on the same Wi-Fi.', 'A sala existe, mas a rede bloqueou a conexão. Tente outro Wi-Fi ou os dados móveis, ou os dois jogadores no mesmo Wi-Fi.'],
    roomsHidden: [(n) => `${n} room(s) found, but your network could not reach them. Try another network, or join with the code.`, (n) => `${n} sala(s) encontrada(s), mas a rede não conseguiu alcançá-las. Tente outra rede ou entre pelo código.`],
    netNoRoom: ['Room not found. Check the code.', 'Sala não encontrada. Confira o código.'],
    netServer: ['No connection to the room server. Check your internet.', 'Sem conexão com o servidor de salas. Verifique a internet.'],
    netBrowser: ['Your browser does not support online play (WebRTC).', 'Seu navegador não suporta jogo online (WebRTC).'],
    netErrX: [(x) => 'Network error: ' + x, (x) => 'Erro de rede: ' + x],
  };

  function tr(key, ...args) {
    const e = D[key];
    if (!e) return key;
    const v = e[lang === 'pt' ? 1 : 0];
    return typeof v === 'function' ? v(...args) : v;
  }

  const listeners = [];
  function apply() {
    document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
    document.title = tr('title');
    document.querySelectorAll('[data-i18n]').forEach(el => {
      if (el.dataset.pt == null) el.dataset.pt = el.innerHTML;
      const en = HTML_EN[el.dataset.i18n];
      el.innerHTML = lang === 'pt' || en == null ? el.dataset.pt : en;
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(el => {
      if (el.dataset.ptPh == null) el.dataset.ptPh = el.placeholder;
      el.placeholder = lang === 'pt' ? el.dataset.ptPh : (HTML_EN[el.dataset.i18nPh] || el.dataset.ptPh);
    });
    listeners.forEach(f => f(lang));
  }
  function set(l) {
    lang = l === 'pt' ? 'pt' : 'en';
    try { localStorage.setItem('cv-lang', lang); } catch (e) {}
    apply();
  }
  apply(); // o script fica no fim do <body>, então o HTML já existe

  return { tr, set, apply, onChange: (f) => listeners.push(f), get lang() { return lang; } };
})();
const tr = I18N.tr;
const pname = (i) => tr('pname')[i];
