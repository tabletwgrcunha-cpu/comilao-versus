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
      this.id = id || 'anon-' + rid(); this.h = {}; this.conns = {};
      this.ch = new BroadcastChannel('comilao-bus');
      this.ch.onmessage = (ev) => this._msg(ev.data);
      setTimeout(() => this._emit('open', this.id), 20);
    }
    on(e, f) { (this.h[e] = this.h[e] || []).push(f); }
    _emit(e, ...a) { (this.h[e] || []).forEach(f => f(...a)); }
    connect(id) {
      const c = new BCConn(this, id, 'c-' + rid()); this.conns[c.cid] = c;
      this.ch.postMessage({ to: id, from: this.id, cid: c.cid, type: 'open' });
      return c;
    }
    _msg(m) {
      if (m.to !== this.id) return;
      const c = this.conns[m.cid];
      if (m.type === 'open') {
        const nc = new BCConn(this, m.from, m.cid); this.conns[m.cid] = nc;
        this._emit('connection', nc);
        setTimeout(() => { nc.open = true; nc._emit('open'); this.ch.postMessage({ to: m.from, from: this.id, cid: m.cid, type: 'ack' }); }, 10);
      } else if (m.type === 'ack' && c) { c.open = true; c._emit('open'); }
      else if (m.type === 'data' && c) c._emit('data', m.data);
      else if (m.type === 'close' && c) { c._emit('close'); delete this.conns[m.cid]; }
    }
    destroy() { try { this.ch.close(); } catch (e) {} }
  }

  function makePeer(id) {
    if (useBC) return new BCPeer(id);
    if (typeof Peer === 'undefined') throw new Error('Biblioteca de rede não carregou.');
    return id ? new Peer(id, { debug: 1 }) : new Peer({ debug: 1 });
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
    const timeout = setTimeout(() => { if (!conn || !conn.open) cb.onError && cb.onError('Não foi possível encontrar a sala ' + code + '.'); }, 15000);
    peer.on('open', () => {
      conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
      conn.on('open', () => { clearTimeout(timeout); cb.onOpen && cb.onOpen(); });
      conn.on('data', (d) => cb.onData && cb.onData(d));
      conn.on('close', () => { if (!closed) cb.onClose && cb.onClose(); });
      conn.on('error', (e) => cb.onError && cb.onError(describe(e)));
    });
    peer.on('error', (err) => { clearTimeout(timeout); cb.onError && cb.onError(describe(err)); });
    return {
      send(msg) { try { if (conn && conn.open) conn.send(msg); } catch (e) {} },
      close() { closed = true; try { conn && conn.close(); } catch (e) {} try { peer.destroy(); } catch (e) {} },
    };
  }

  function describe(err) {
    if (!err) return 'Erro de rede.';
    const t = err.type || '';
    if (t === 'peer-unavailable') return 'Sala não encontrada. Confira o código.';
    if (t === 'network' || t === 'server-error' || t === 'socket-error') return 'Sem conexão com o servidor de salas. Verifique a internet.';
    if (t === 'browser-incompatible') return 'Seu navegador não suporta jogo online (WebRTC).';
    return 'Erro de rede: ' + (err.message || t || err);
  }

  return { host, join, useBC };
})();
