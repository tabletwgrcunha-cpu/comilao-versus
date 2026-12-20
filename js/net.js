// Rede: WebRTC via PeerJS (servidor público de sinalização), anfitrião autoritativo.
// Para testes locais use ?bc=1 na URL: troca mensagens entre abas via BroadcastChannel.
const Net = (() => {
  const PREFIX = 'comilao-versus-v1-';
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const useBC = /[?&]bc=1/.test(location.search);

  function randCode() { let s = ''; for (let i = 0; i < 4; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]; return s; }
  function rid() { return Math.random().toString(36).slice(2, 10); }

  // ---------- transporte falso para testes (mesma máquina, abas diferentes)
  class BCConn {
    constructor(peer, remote, cid) { this.peer = peer; this.peerId = remote; this.cid = cid; this.h = {}; this.open = false; }
    on(e, f) { (this.h[e] = this.h[e] || []).push(f); }
    _emit(e, ...a) { (this.h[e] || []).forEach(f => f(...a)); }
    send(d) { this.peer.ch.postMessage({ to: this.peerId, from: this.peer.id, cid: this.cid, type: 'data', data: JSON.parse(JSON.stringify(d)) }); }
    close() { this.peer.ch.postMessage({ to: this.peerId, from: this.peer.id, cid: this.cid, type: 'close' }); this._emit('close'); }
  }
  class BCPeer {
    constructor(id) {
      this.id = id || 'anon-' + rid(); this.h = {}; this.conns = {}; this.ready = false; this.dead = false;
      this.ch = new BroadcastChannel('comilao-bus');
      this.ch.onmessage = (ev) => this._msg(ev.data);
      // simula o servidor: id já usado por outra aba?
      this._taken = false;
      this.ch.postMessage({ type: 'who', id: this.id, from: this.id + '#' + rid() });
      setTimeout(() => {
        if (this.dead) return;
        if (this._taken) { this.dead = true; this._emit('error', { type: 'unavailable-id', message: 'ID taken' }); return; }
        this.ready = true; this._emit('open', this.id);
      }, 150);
    }
    on(e, f) { (this.h[e] = this.h[e] || []).push(f); }
    _emit(e, ...a) { (this.h[e] || []).forEach(f => f(...a)); }
    connect(id) {
      const c = new BCConn(this, id, 'c-' + rid()); this.conns[c.cid] = c;
      this.ch.postMessage({ to: id, from: this.id, cid: c.cid, type: 'open' });
      setTimeout(() => { if (!c.open && !this.dead) this._emit('error', { type: 'peer-unavailable', message: 'Could not connect to peer ' + id }); }, 400);
      return c;
    }
    _msg(m) {
      if (m.type === 'who') { if (m.id === this.id && this.ready && !this.dead) this.ch.postMessage({ type: 'taken', id: m.id }); return; }
      if (m.type === 'taken') { if (m.id === this.id && !this.ready) this._taken = true; return; }
      if (m.to !== this.id || this.dead) return;
      const c = this.conns[m.cid];
      if (m.type === 'open') {
        const nc = new BCConn(this, m.from, m.cid); this.conns[m.cid] = nc;
        this._emit('connection', nc);
        setTimeout(() => { nc.open = true; nc._emit('open'); this.ch.postMessage({ to: m.from, from: this.id, cid: m.cid, type: 'ack' }); }, 10);
      } else if (m.type === 'ack' && c) { c.open = true; c._emit('open'); }
      else if (m.type === 'data' && c) c._emit('data', m.data);
      else if (m.type === 'close' && c) { c._emit('close'); delete this.conns[m.cid]; }
    }
    destroy() { this.dead = true; try { this.ch.close(); } catch (e) {} }
  }

  function makePeer(id) {
    if (useBC) return new BCPeer(id);
    if (typeof Peer === 'undefined') throw new Error(tr('netLib'));
    return id ? new Peer(id, peerOpts()) : new Peer(peerOpts());
  }
  // servidores STUN/TURN: STUN descobre o endereço público; TURN retransmite quando as redes
  // (4G com NAT da operadora, roteadores restritos) não deixam os jogadores se ligarem direto.
  // Inclui TURN por TCP/443, que passa pela maioria dos bloqueios.
  function peerOpts() {
    return { debug: 1, config: { iceServers: [
      { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] },
      { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' },
      { urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turn:openrelay.metered.ca:443?transport=tcp', 'turns:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' },
    ], sdpSemantics: 'unified-plan' } };
  }
  // avisa quando a ligação WebRTC falha de vez (sala existe, mas a rede bloqueou)
  function watchIce(conn, onFail) {
    let n = 0;
    const iv = setInterval(() => {
      const pc = conn.peerConnection;
      if (pc) { clearInterval(iv); pc.addEventListener('iceconnectionstatechange', () => { if (pc.iceConnectionState === 'failed') onFail(); }); }
      else if (++n > 100) clearInterval(iv);
    }, 100);
  }

  // ---------- anfitrião
  function host(cb) {
    let peer = null, code = null, tries = 0, closed = false;
    const conns = new Set();
    function start() {
      code = randCode();
      try { peer = makePeer(PREFIX + code); } catch (e) { cb.onError && cb.onError(e.message); return; }
      peer.on('open', () => cb.onReady && cb.onReady(code));
      peer.on('connection', (conn) => {
        conn.on('open', () => { conns.add(conn); });
        conn.on('data', (d) => cb.onData && cb.onData(conn, d));
        conn.on('close', () => { conns.delete(conn); cb.onLeave && cb.onLeave(conn); });
        conn.on('error', () => { conns.delete(conn); cb.onLeave && cb.onLeave(conn); });
      });
      peer.on('error', (err) => {
        if (err && err.type === 'unavailable-id' && tries++ < 5) { try { peer.destroy(); } catch (e) {} start(); return; }
        cb.onError && cb.onError(describe(err));
      });
      peer.on('disconnected', () => { if (!closed) { try { peer.reconnect(); } catch (e) {} } });
    }
    start();
    return {
      get code() { return code; },
      send(conn, msg) { try { if (conn.open) conn.send(msg); } catch (e) {} },
      broadcast(msg) { for (const c of conns) { try { if (c.open) c.send(msg); } catch (e) {} } },
      kick(conn) { try { conn.close(); } catch (e) {} conns.delete(conn); },
      close() { closed = true; for (const c of conns) { try { c.close(); } catch (e) {} } try { peer && peer.destroy(); } catch (e) {} },
    };
  }

  // ---------- convidado
  function join(code, cb) {
    let peer, conn, closed = false;
    code = (code || '').trim().toUpperCase();
    try { peer = makePeer(null); } catch (e) { setTimeout(() => cb.onError && cb.onError(e.message), 0); return { send() {}, close() {} }; }
    let signaled = false, failed = false;
    const fail = (msg) => { if (failed || (conn && conn.open)) return; failed = true; clearTimeout(timeout); cb.onError && cb.onError(msg); };
    // sem resposta do servidor = sala não existe; com resposta mas sem ligar = rede bloqueou
    const timeout = setTimeout(() => fail(signaled ? tr('netNoLink') : tr('netNotFoundCode', code)), 20000);
    peer.on('open', () => {
      conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
      setTimeout(() => { if (!failed) signaled = true; }, 4000);
      watchIce(conn, () => fail(tr('netNoLink')));
      conn.on('open', () => { clearTimeout(timeout); cb.onOpen && cb.onOpen(); });
      conn.on('data', (d) => cb.onData && cb.onData(d));
      conn.on('close', () => { if (!closed) cb.onClose && cb.onClose(); });
      conn.on('error', (e) => cb.onError && cb.onError(describe(e)));
    });
    peer.on('error', (err) => fail(describe(err)));
    return {
      send(msg) { try { if (conn && conn.open) conn.send(msg); } catch (e) {} },
      close() { closed = true; try { conn && conn.close(); } catch (e) {} try { peer.destroy(); } catch (e) {} },
    };
  }

  // ---------- salas públicas: o anfitrião ocupa uma "mesa" pub-0..pub-(N-1) e responde quem perguntar
  const PUB_N = 12;
  function publish(getInfo) {
    let peer = null, closed = false, tries = 0;
    let k = Math.floor(Math.random() * PUB_N);
    function start() {
      if (closed) return;
      try { peer = makePeer(PREFIX + 'pub-' + k); } catch (e) { return; }
      peer.on('connection', (conn) => {
        conn.on('open', () => { try { conn.send(Object.assign({ t: 'info' }, getInfo())); } catch (e) {} setTimeout(() => { try { conn.close(); } catch (e) {} }, 1500); });
      });
      peer.on('error', (err) => {
        if (err && err.type === 'unavailable-id' && tries++ < PUB_N) { try { peer.destroy(); } catch (e) {} k = (k + 1) % PUB_N; start(); }
      });
      peer.on('disconnected', () => { if (!closed) { try { peer.reconnect(); } catch (e) {} } });
    }
    start();
    return { close() { closed = true; try { peer && peer.destroy(); } catch (e) {} } };
  }
  // procura salas públicas abertas; chama done(lista) em poucos segundos
  function scan(done) {
    let peer, finished = false, pending = PUB_N;
    const rooms = [];
    const missing = new Set();
    const finish = () => { if (finished) return; finished = true; try { peer.destroy(); } catch (e) {} done(rooms, missing.size); };
    try { peer = makePeer(null); } catch (e) { setTimeout(() => done([]), 0); return; }
    const timer = setTimeout(finish, 9000);
    const one = () => { if (--pending <= 0) { clearTimeout(timer); setTimeout(finish, 50); } };
    peer.on('open', () => {
      for (let k = 0; k < PUB_N; k++) {
        const conn = peer.connect(PREFIX + 'pub-' + k, { reliable: true, serialization: 'json' });
        let got = false;
        const id = PREFIX + 'pub-' + k;
        missing.add(id);   // fica como "existe mas não respondeu" até chegar a info ou o servidor dizer que não existe
        conn.on('data', (d) => { if (got || !d || d.t !== 'info') return; got = true; missing.delete(id); rooms.push(d); one(); try { conn.close(); } catch (e) {} });
        conn.on('error', () => { if (!got) { got = true; one(); } });
        conn._pubDone = () => { missing.delete(id); if (!got) { got = true; one(); } };
        (peer._pubConns = peer._pubConns || {})[PREFIX + 'pub-' + k] = conn;
      }
    });
    peer.on('error', (err) => {
      if (err && err.type === 'peer-unavailable') {
        const mm = (err.message || '').match(/peer\s+(\S+?)\.?\s*$/), id = mm && mm[1];
        if (id && peer._pubConns && peer._pubConns[id]) peer._pubConns[id]._pubDone();
      } else { clearTimeout(timer); finish(); }
    });
  }

  function describe(err) {
    if (!err) return tr('netErr');
    const t = err.type || '';
    if (t === 'peer-unavailable') return tr('netNoRoom');
    if (t === 'network' || t === 'server-error' || t === 'socket-error') return tr('netServer');
    if (t === 'browser-incompatible') return tr('netBrowser');
    return tr('netErrX', err.message || t || err);
  }

  return { host, join, publish, scan, useBC };
})();
