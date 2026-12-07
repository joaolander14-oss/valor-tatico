// Modo online cooperativo (PeerJS): o ANFITRIÃO simula tudo (bots inimigos, rounds, dano, economia, bomba, habilidades).
// Até 4 CONVIDADOS entram no lugar de aliados: mandam o próprio movimento/tiros/ações e recebem o estado ~15x/s + eventos.
(function (V) {
  const C = V.C, P = C.P, S = C.S, $ = C.$, bots = C.bots, MAP = C.MAP, clamp = C.clamp, wrapA = C.wrapA;
  const Net = V.Net; Object.assign(Net, { peer: null, guests: [], hostConn: null, code: '', name: '', agent: 0, myIdx: -1, nmap: {}, snapT: 0, stT: 0 });
  const PREFIX = 'valor-', r2 = v => Math.round(v * 100) / 100;
  const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }, { urls: 'stun:stun.cloudflare.com:3478' }] };
  const nameInput = () => ($('nname').value || 'Jogador').trim().slice(0, 14);
  const setStatus = t => { $('nstat').textContent = t; };
  const fmt = t => { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

  function loadPeer() {
    return new Promise((res, rej) => {
      if (localStorage.vtNoP2P) return rej(new Error('p2p desligado')); if (window.Peer) return res(); const s = document.createElement('script'); s.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
      s.onload = () => res(); s.onerror = () => rej(new Error('Sem internet: a biblioteca de rede não carregou.')); document.head.appendChild(s);
    });
  }
  const send = (conn, m) => { try { if (conn && conn.open) conn.send(m); } catch (e) { } };
  const bcast = (m, except) => Net.guests.forEach(g => { if (g.conn !== except) send(g.conn, m); });

  const te = new TextEncoder(), td = new TextDecoder();
  const cat = (...parts) => { let n = 0; for (const q of parts) n += q.length; const o = new Uint8Array(n); let i = 0; for (const q of parts) { o.set(q, i); i += q.length; } return o; };
  const u16s = str => { const b = te.encode(str); return cat(new Uint8Array([b.length >> 8, b.length & 255]), b); };
  const remLen = n => { const a = []; do { let d = n & 127; n >>= 7; if (n) d |= 128; a.push(d); } while (n); return new Uint8Array(a); };
  const mqPacket = (b0, body) => cat(new Uint8Array([b0]), remLen(body.length), body);
  // cliente MQTT 3.1.1 mínimo (QoS 0) sobre WebSocket
  class Mq {
    constructor(url, onMsg, onClose) { this.url = url; this.onMsg = onMsg; this.onClose = onClose; this.ws = null; this.ok = false; this.buf = new Uint8Array(0); this.pid = 1; this.waiters = {}; this.pt = 0; }
    connect(ms) {
      return new Promise(res => {
        let done = false, tm = 0; const fin = v => { if (!done) { done = true; clearTimeout(tm); res(v); } };
        tm = setTimeout(() => { fin(false); try { this.ws.close(); } catch (e) { } }, ms || 6000);
        let ws; try { ws = new WebSocket(this.url, 'mqtt'); } catch (e) { return fin(false); }
        ws.binaryType = 'arraybuffer'; this.ws = ws;
        ws.onopen = () => ws.send(mqPacket(0x10, cat(u16s('MQTT'), new Uint8Array([4, 2, 0, 30]), u16s('et' + Math.random().toString(36).slice(2, 10)))));
        ws.onmessage = e => this.feed(new Uint8Array(e.data), fin);
        ws.onerror = () => fin(false);
        ws.onclose = () => { const was = this.ok; this.ok = false; clearInterval(this.pt); fin(false); if (was && this.onClose) this.onClose(this); };
      });
    }
    feed(chunk, fin) {
      this.buf = cat(this.buf, chunk);
      for (;;) {
        const b = this.buf; if (b.length < 2) return;
        let mul = 1, len = 0, i = 1, c;
        do { if (i >= b.length) return; c = b[i++]; len += (c & 127) * mul; mul *= 128; } while ((c & 128) && i < 5);
        if (b.length < i + len) return;
        const type = b[0] >> 4, qos = (b[0] >> 1) & 3, body = b.subarray(i, i + len);
        this.buf = b.slice(i + len);
        if (type === 2) {
          if (body[1] === 0) { this.ok = true; this.pt = setInterval(() => { try { this.ws.send(new Uint8Array([0xC0, 0])); } catch (e) { } }, 15000); fin(true); } else fin(false);
        } else if (type === 9) { const w = this.waiters[(body[0] << 8) | body[1]]; if (w) w(); }
        else if (type === 3) {
          const tl = (body[0] << 8) | body[1]; let q = 2 + tl; if (qos) q += 2;
          try { if (this.onMsg) this.onMsg(td.decode(body.subarray(2, 2 + tl)), td.decode(body.subarray(q))); } catch (e) { }
        }
      }
    }
    sub(topic) {
      return new Promise(res => {
        const id = this.pid++; const t = setTimeout(res, 3000); this.waiters[id] = () => { clearTimeout(t); res(); };
        try { this.ws.send(mqPacket(0x82, cat(new Uint8Array([id >> 8, id & 255]), u16s(topic), new Uint8Array([0])))); } catch (e) { res(); }
      });
    }
    pub(topic, str) { const w = this.ws; if (!w || w.readyState !== 1 || w.bufferedAmount > 300000) return; try { w.send(mqPacket(0x30, cat(u16s(topic), te.encode(str)))); } catch (e) { } }
    close() { this.ok = false; clearInterval(this.pt); try { this.ws.send(new Uint8Array([0xE0, 0])); } catch (e) { } try { this.ws.close(); } catch (e) { } }
  }
  const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  const TP = 'valor1/';
  const Relay = {
    host(code, onUp) {
      const list = []; let closed = false;
      const open = async bi => {
        if (closed) return false;
        const mq = new Mq(BROKERS[bi], (t, pl) => { let m; try { m = JSON.parse(pl); } catch (e) { return; } onUp(bi, m); }, () => { if (!closed) setTimeout(() => open(bi), 3000); });
        list[bi] = mq; if (!(await mq.connect(6000))) { if (!closed) setTimeout(() => open(bi), 8000); return false; }
        await mq.sub(TP + code + '/up'); return true;
      };
      return { start: async () => (await Promise.all(BROKERS.map((_, i) => open(i)))).filter(Boolean).length, pub(bi, topic, str) { const mq = list[bi]; if (mq && mq.ok) mq.pub(topic, str); }, close() { closed = true; for (const m of list) if (m) m.close(); } };
    },
    guest(code, gid, onMsg) {
      const list = []; let chosen = -1; const up = TP + code + '/up', dn = TP + code + '/to/' + gid;
      return {
        async ready() { const r = await Promise.all(BROKERS.map(async (u, i) => { const mq = new Mq(u, (t, pl) => { let m; try { m = JSON.parse(pl); } catch (e) { return; } onMsg(i, m); }, () => { }); list[i] = mq; if (!(await mq.connect(6000))) return false; await mq.sub(dn); return true; })); return r.filter(Boolean).length; },
        sendAll(m) { m.g = gid; const str = JSON.stringify(m); for (const q of list) if (q && q.ok) q.pub(up, str); },
        choose(i) { chosen = i; for (let k = 0; k < list.length; k++) if (k !== i && list[k]) list[k].close(); },
        conn: { open: true, relay: true, send(m) { m.g = gid; const q = list[chosen]; if (q && q.ok) q.pub(up, JSON.stringify(m)); }, close() { } },
        close() { for (const q of list) if (q) q.close(); }
      };
    }
  };
  let relayH = null, relayG = null; const relayConns = new Map();

  // ================= LOBBY =================
  function renderLobby(list) {
    $('nlist').innerHTML = list.map(p => `<div class="np"><b>${p.name}</b><span>${V.AGENTS[p.agent].name}${p.host ? ' · ANFITRIÃO' : ''}</span></div>`).join('');
  }
  function lobbyList() { return [{ name: Net.name, agent: S.agent, host: true }].concat(Net.guests.map(g => ({ name: g.name, agent: g.agent }))); }
  function pushLobby() { const l = lobbyList(); renderLobby(l); bcast({ t: 'lobby', list: l }); }

  Net.createRoom = async function () {
    try { await loadPeer(); } catch (e) { }
    Net.name = nameInput(); localStorage.vtName = Net.name; Net.guests = []; Net.host = true; Net.guest = false; setStatus('Criando sala…');
    const code = Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random() * 32 | 0]).join('');
    let p2p = false;
    if (window.Peer) p2p = await new Promise(res => {
      let done = false; const fin = v => { if (!done) { done = true; res(v); } }; setTimeout(() => fin(false), 8000);
      const p = new Peer(PREFIX + code, { config: ICE, debug: 0 }); Net.peer = p;
      p.on('open', () => fin(true)); p.on('error', e => fin(false));
      p.on('connection', conn => { conn.on('data', m => hostMsg(conn, m)); conn.on('close', () => dropGuest(conn)); conn.on('error', () => dropGuest(conn)); });
    });
    relayH = Relay.host(code, relayUp); const nb = await relayH.start();
    if (!p2p && !nb) { setStatus('Sem conexão com os servidores de sala. Verifique a internet e tente de novo.'); return; }
    Net.code = code; $('ncode').textContent = code; $('nroom').style.display = 'block'; $('njoinbox').style.display = 'none'; $('nhostbtns').style.display = 'flex';
    setStatus(p2p && nb ? 'Sala criada! Passe o código para os amigos (até 4).' : nb ? 'Sala criada (modo retransmissão — funciona entre redes diferentes).' : 'Sala criada (só conexão direta).'); pushLobby();
    clearInterval(Net.hostTimer); Net.hostTimer = setInterval(() => { const now = performance.now(); for (const g of Net.guests.slice()) if (g.conn && g.conn.relay) { if (now - g.conn.last > 20000) dropGuest(g.conn); else send(g.conn, { t: 'hb' }); } }, 3000);
  };
  function relayUp(bi, m) {
    if (!m || !m.g || !m.t || !Net.host) return; let c = relayConns.get(m.g);
    if (!c) { if (m.t !== 'join') return; c = { peer: m.g, relay: true, open: true, bi, last: performance.now(), send: x => relayH && relayH.pub(c.bi, TP + Net.code + '/to/' + m.g, JSON.stringify(x)), close: () => { c.open = false; } }; relayConns.set(m.g, c); }
    else if (m.t === 'join' && c.bi !== bi) return;
    c.last = performance.now(); if (m.t !== 'join') c.bi = bi; hostMsg(c, m);
  }
  function dropGuest(conn) {
    const k = Net.guests.findIndex(g => g.conn === conn); if (k < 0) return; const g = Net.guests[k]; Net.guests.splice(k, 1); if (conn.relay) relayConns.delete(conn.peer);
    if (g.bot) { g.bot.remote = false; g.bot.pname = null; g.bot.net = null; C.toast(g.name + ' saiu — um bot assumiu'); } else pushLobby();
  }
  function hostMsg(conn, m) {
    if (!m || !m.t) return; let g = Net.guests.find(x => x.conn === conn);
    if (m.t === 'hb') return;
    if (m.t === 'use') { const gg = Net.guests.find(x => x.gid === (m.g || conn.peer)); if (gg) gg.conn = conn; return; }
    if (m.t === 'join') {
      const gid0 = m.g || conn.peer || m.gid; const ex = Net.guests.find(x => x.gid === gid0); if (ex) { send(conn, { t: 'joined' }); return; }
      if (Net.started || Net.guests.length >= 4) { send(conn, { t: 'full' }); return; }
      Net.guests.push({ gid: gid0, conn, name: String(m.name || 'Jogador').slice(0, 14), agent: clamp(m.agent | 0, 0, V.AGENTS.length - 1), id: Math.random().toString(36).slice(2, 7) }); pushLobby(); send(conn, { t: 'joined' }); return;
    }
    if (!g || !g.bot) return; const rb = g.bot;
    if (m.t === 'st') { rb.net = { x: m.x, y: m.y, z: m.z, yaw: m.yaw, sp: m.sp, cr: m.cr, aim: m.h }; rb.pitch = m.p; if (!rb.alive) return; }
    else if (m.t === 'hit') { const a = C.actors()[m.i]; if (a && a.alive && a.team !== rb.team && rb.alive) C.damage(a, clamp(+m.d || 0, 0, 300), rb, m.w || '', !!m.h); }
    else if (m.t === 'shot') { const w = V.WBY[m.w]; if (!w) return; netShotFx(g.idx, m.f, m.to, w); bcast({ t: 'shot', who: g.idx, f: m.f, to: m.to, w: m.w }, conn); }
    else if (m.t === 'abil') {
      const i = m.i | 0, a = rb.abil[i]; if (!a || !rb.alive || S.phase !== 'live') return; rb.aimPt = m.pt || { x: rb.x, y: 0, z: rb.z }; const d = a.def;
      if (d.ult) { if (rb.ult < d.cost) rb.ult = d.cost; } else if (a.charges <= 0) a.charges = 1; a.cd = 0;
      C.castAbility(rb, i);
    }
    else if (m.t === 'buy') hostBuy(g, m);
    else if (m.t === 'pickup') { const b = S.bomb; if (b.state === 'dropped' && rb.alive && Math.hypot(rb.x - b.x, rb.z - b.z) < 3 && C.isAtk(rb)) C.pickupBomb(rb); }
    else if (m.t === 'plant') { const b = S.bomb; if (b.state === 'carried' && b.carrier === rb && rb.alive && S.phase === 'live') C.plantBomb(rb); }
    else if (m.t === 'defuse') { const b = S.bomb; if (b.state === 'planted' && rb.alive && Math.hypot(rb.x - b.x, rb.z - b.z) < 3.5 && !C.isAtk(rb)) C.defuseBomb(rb); }
  }
  function hostBuy(g, m) {
    const rb = g.bot; if (S.phase !== 'buy' || !rb.alive) return;
    if (m.id) {
      const w = V.WBY[m.id]; if (!w || rb.money < w.price || (rb.inv[w.slot] && rb.inv[w.slot].id === w.id)) { send(g.conn, { t: 'deny' }); return; }
      rb.money -= w.price; rb.inv[w.slot] = w; rb.w = rb.inv.primary || rb.inv.side; send(g.conn, { t: 'bought', id: w.id, price: w.price, money: rb.money });
    } else if (m.s) {
      const cost = m.s === 1 ? 400 : 1000, amt = m.s === 1 ? 25 : 50; if (rb.money < cost || rb.shield >= amt) { send(g.conn, { t: 'deny' }); return; }
      rb.money -= cost; rb.shield = amt; send(g.conn, { t: 'bought', s: m.s, price: cost, money: rb.money, sh: amt });
    }
  }

  // chamado por rules.startMatch (anfitrião): troca aliados bots por humanos e manda o início aos convidados
  Net.assignRemotes = function () {
    Net.started = true; Net.on = true; Net.host = true; Net.guest = false; S.net = true; S.guest = false;
    Net.guests.forEach((g, i) => {
      const b = bots[i]; if (!b) return; C.scene.remove(b.root); b.ai = g.agent; b.def = V.AGENTS[g.agent]; b.root = V.makeAgent(b.def, 0x4aa8ff); C.scene.add(b.root); C.initBotAbil(b);
      b.remote = true; b.pname = g.name; b.inv = { side: V.WBY.p9 }; b.net = null; g.bot = b; g.idx = 1 + b.idx;
    });
    const roster = [{ ai: S.agent, team: 'me', pname: Net.name }].concat(bots.map(b => ({ ai: b.ai, team: b.team, pname: b.pname || null })));
    Net.guests.forEach(g => send(g.conn, { t: 'start', roster, me: g.idx, diff: S.diff }));
  };
  // ---- eventos do anfitrião ----
  const aidx = a => a.isP ? 0 : a.idx + 1;
  Net.shot = function (who, from, to, w) { if (!Net.guests.length) return; bcast({ t: 'shot', who, f: [r2(from.x), r2(from.y), r2(from.z)], to: [r2(to.x), r2(to.y), r2(to.z)], w: w.id }); };
  Net.cast = function (c, i, zn) { if (!Net.guests.length) return; bcast({ t: 'cast', who: aidx(c), i, pt: zn ? { x: zn.x, y: zn.y, z: zn.z } : { x: c.x, y: 0, z: c.z } }); };
  Net.kill = function (src, t, wname, head) { bcast({ t: 'kill', k: src ? aidx(src) : -1, v: aidx(t), w: wname || '', h: head ? 1 : 0 }); };
  Net.banner = function (a, b, ms) { bcast({ t: 'banner', a, b, ms }); };
  Net.over = function (win) { bcast({ t: 'over', win, sc: [S.sc.me, S.sc.enemy] }); };
  Net.roundStart = function () {
    const b = S.bomb;
    Net.guests.forEach(g => {
      const rb = g.bot; if (!rb) return; rb.net = null;
      send(g.conn, { t: 'round', x: rb.x, z: rb.z, yaw: rb.yaw, money: rb.money, pri: rb.inv.primary ? rb.inv.primary.id : null, side: rb.inv.side ? rb.inv.side.id : 'p9', sh: rb.shield || 0, ult: rb.ult || 0, bomb: rb.hasBomb ? 1 : 0, r: S.round, ms: S.mySide, site: S.plan.site });
    });
  };
  Net.hostTick = function (dt) {
    Net.snapT -= dt; if (Net.snapT > 0 || !Net.guests.length) return; Net.snapT = .066;
    const A = C.actors().map(a => a.isP ? [r2(P.x), r2(P.y), r2(P.z), r2(P.yaw), Math.round(P.hp), Math.round(P.shield), P.alive ? 1 : 0, r2(clamp(P.speed / 5.4, 0, 1.2)), r2(P.cr || 0), P.held ? 1 : 0, 0, P.hasBomb ? 1 : 0] :
      [r2(a.x), r2(a.y || 0), r2(a.z), r2(a.yaw), Math.round(a.hp), Math.round(a.shield || 0), a.alive ? 1 : 0, r2(a.speed || 0), r2(a.cr || 0), a.aim > .5 ? 1 : 0, a.revealT > 0 ? 1 : 0, a.hasBomb ? 1 : 0]);
    const b = S.bomb, B = { s: b.state, x: r2(b.x || 0), z: r2(b.z || 0), t: r2(b.t || 0), site: b.site || '', c: b.carrier ? aidx(b.carrier) : -1 };
    Net.guests.forEach(g => {
      const rb = g.bot; if (!rb) return;
      send(g.conn, { t: 's', ph: S.phase, pt: r2(S.phaseT), r: S.round, sc: [S.sc.me, S.sc.enemy], ms: S.mySide, A, B, me: { money: rb.money, ult: rb.ult || 0, hp: Math.round(rb.hp), sh: Math.round(rb.shield || 0), al: rb.alive ? 1 : 0, bl: r2(rb.blindT), sl: r2(rb.slowT), bo: r2(rb.boostT), bk: rb.boostK || 1, fk: rb.fireK || 1, hb: rb.hasBomb ? 1 : 0 } });
    });
    if (S.over && !Net._sentOver) Net._sentOver = true;
  };
  // efeito de tiro vindo de rede (tracer + clarão + som posicional)
  function netShotFx(who, f, to, w) {
    const s = new THREE.Vector3(f[0], f[1], f[2]), e = new THREE.Vector3(to[0], to[1], to[2]), l = s.distanceTo(e) || 1, d = Math.hypot(s.x - P.x, s.z - P.z);
    C.addTracer(s, e, 0xffd0a0); C.flashLight(s.x, s.y, s.z, 0xffc070, 2.2, .05); if (d < 40) C.muzzleFx(s.x, s.y, s.z, (e.x - s.x) / l, (e.y - s.y) / l, (e.z - s.z) / l, w, d < 18);
    const pan = P.alive ? clamp(Math.sin(wrapA(Math.atan2(-(s.x - P.x), -(s.z - P.z)) - P.yaw)) * .9, -1, 1) : 0, vol = clamp(1 - d / 70, .08, .7); C.shotSound(w, vol * .6, pan);
  }

  // ================= CONVIDADO =================
  Net.joinRoom = async function () {
    const code = ($('ncodein').value || '').trim().toUpperCase(); if (code.length < 4) { setStatus('Digite o código da sala.'); return; }
    try { await loadPeer(); } catch (e) { }
    Net.name = nameInput(); localStorage.vtName = Net.name; Net.host = false; Net.guest = false; setStatus('Conectando…');
    const gid = Math.random().toString(36).slice(2, 10); let chosen = false, tries = 0;
    const joinMsg = () => ({ t: 'join', name: Net.name, agent: S.agent, gid });
    const choose = (via, conn) => { if (chosen) return; chosen = true; Net.hostConn = conn; if (via === 'relay') relayG.choose(conn.bi); conn.send({ t: 'use', g: gid }); guestMsg({ t: 'joined' }); };
    const onMsg = (via, bi) => m => { if (typeof m === 'string') { try { m = JSON.parse(m); } catch (e) { return; } } if (!chosen && m.t === 'joined') { const c = via === 'relay' ? Object.assign(relayG.conn, { bi }) : p2pConn; choose(via, c); return; } if (chosen) guestMsg(m); else if (m.t === 'full') guestMsg(m); };
    let p2pConn = null;
    relayG = Relay.guest(code, gid, (bi, m) => onMsg('relay', bi)(m));
    const rr = relayG.ready().then(n => { if (n) { const sendJoin = () => { if (!chosen && tries++ < 6) { relayG.sendAll(joinMsg()); setTimeout(sendJoin, 2500); } }; sendJoin(); } return n; });
    if (window.Peer) {
      const p = new Peer({ config: ICE, debug: 0 }); Net.peer = p;
      p.on('open', () => { const conn = p.connect(PREFIX + code, { reliable: true }); p2pConn = conn; conn.on('open', () => { conn.send(joinMsg()); }); conn.on('data', onMsg('p2p', 0)); conn.on('close', () => { if (chosen && Net.hostConn === conn) hostGone(); }); });
      p.on('error', () => { });
    }
    setTimeout(() => { if (!chosen) setStatus('Não foi possível encontrar a sala. Confira o código, a internet e se o anfitrião criou a sala.'); }, 16000);
  };
  const hostGone = () => { if (Net.on) { C.toast('O anfitrião saiu da partida'); setTimeout(() => location.reload(), 1500); } else setStatus('Conexão encerrada.'); };
  setInterval(() => { if (Net.hostConn && Net.hostConn.relay && !Net.on) Net.hostConn.send({ t: 'hb' }); }, 3000);
  function guestMsg(m) {
    if (!m || !m.t) return;
    switch (m.t) {
      case 'hb': break;
      case 'joined': $('nroom').style.display = 'block'; $('njoinbox').style.display = 'none'; $('nhostbtns').style.display = 'none'; $('ncodewrap').style.display = 'none'; setStatus('Conectado! Aguardando o anfitrião iniciar…'); break;
      case 'full': setStatus('Sala cheia ou partida já começou.'); break;
      case 'lobby': renderLobby(m.list); break;
      case 'start': startGuest(m); break;
      case 's': applySnap(m); break;
      case 'round': guestRound(m); break;
      case 'shot': { const w = V.WBY[m.w]; if (w) netShotFx(m.who, m.f, m.to, w); break; }
      case 'cast': guestCast(m); break;
      case 'kill': guestKill(m); break;
      case 'banner': C.banner(m.a, m.b, m.ms); break;
      case 'over': S.sc = { me: m.sc[0], enemy: m.sc[1] }; S.over = true; setTimeout(() => C.showOver(m.win), 2500); break;
      case 'bought': guestBought(m); break;
      case 'deny': { C.toast('Compra negada'); C.tone(160, 110, .12, .2, 'square'); break; }
    }
  }
  function startGuest(m) {
    Net.on = true; Net.guest = true; Net.host = false; S.guest = true; S.net = true; Net.myIdx = m.me; S.diff = m.diff; Net.nmap = {};
    $('net').style.display = 'none'; C.audio();
    while (bots.length) { const b = bots.pop(); C.scene.remove(b.root); if (b.marker) C.scene.remove(b.marker); }
    m.roster.forEach((r, i) => { if (i === m.me) return; const b = C.mkBot(r.team, r.ai, i - 1); b.nidx = i; b.pname = r.pname; b.tx = null; b.net = null; bots.push(b); Net.nmap[i] = b; });
    S.mode = 'play'; S.paused = false; $('menu').style.display = 'none'; $('hud').style.display = 'block'; $('pause').style.display = 'none'; $('over').style.display = 'none';
    for (const k in C.keys) C.keys[k] = false;
    S.sc = { me: 0, enemy: 0 }; S.round = 0; S.mySide = 'A'; S.kills = S.deaths = 0; S.over = false; S.bomb = { state: 'carried', carrier: null, x: 0, z: 0 }; S.plan = { site: 'A' }; S.phase = 'buy'; S.phaseT = S.BUY_T;
    P.money = 800; P.ult = 3; P.agent = S.agent; P.inv = { primary: null, side: V.WBY.p9 }; P.ammo = { side: { mag: 12, res: 36 } }; P.alive = true; P.hp = 100; P.shield = 0; C.buildVM(); C.initAbilities(S.agent); C.updateHP(); C.updateSlots();
    Net.sinceRound = false;
  }
  function guestRound(m) {
    Net.sinceRound = true; S.round = m.r; S.mySide = m.ms; S.plan = { site: m.site }; C.clearZones(); S.planting = S.defusing = false; S.prog = 0;
    P.x = m.x; P.z = m.z; P.y = 0; P.vx = P.vz = P.vy = 0; P.yaw = m.yaw; P.pitch = 0; P.alive = true; P.hp = 100; P.recP = P.recY = 0; P.reloadT = 0; P.dashT = 0; P.held = false; P.adsHold = P.adsTog = false; P.zoom = 1; $('dead').style.display = 'none';
    P.money = m.money; P.shield = m.sh; P.ult = m.ult; P.inv = { primary: m.pri ? V.WBY[m.pri] : null, side: V.WBY[m.side] || V.WBY.p9 }; P.ammo = {};
    ['primary', 'side'].forEach(k => { if (P.inv[k]) P.ammo[k] = { mag: P.inv[k].mag, res: P.inv[k].reserve }; });
    P.abil.forEach(a => { if (!a.def.ult) a.charges = a.max; a.cd = 0; }); P.hasBomb = !!m.bomb; P.cur = P.inv.primary ? 'primary' : 'side'; P.last = 'side'; P.equipT = 0; P.fire = V.Fire.newState();
    S.phase = 'buy'; S.phaseT = S.BUY_T; S.roundStart = S.T; C.updateHP(); C.updateSlots(); C.updateAbil(); C.updateAmmo(); if (C.openBuy) C.openBuy();
  }
  function applySnap(m) {
    if (!S.guest) return; const phPrev = S.phase; S.phase = m.ph; S.phaseT = m.pt; S.round = m.r; S.sc = { me: m.sc[0], enemy: m.sc[1] }; S.mySide = m.ms;
    const b = m.B; S.bomb = { state: b.s, x: b.x, z: b.z, t: b.t, site: b.site, carrier: b.c === Net.myIdx ? P : (Net.nmap[b.c] || null) };
    C.bombVis(b.s === 'planted' || b.s === 'dropped', b.x, b.z);
    m.A.forEach((a, i) => {
      if (i === Net.myIdx) return; const o = Net.nmap[i]; if (!o) return;
      o.net = { x: a[0], y: a[1], z: a[2], yaw: a[3], sp: a[7], cr: a[8], aim: a[9] }; o.hp = a[4]; o.shield = a[5]; o.revealT = a[10] ? 1 : 0; o.hasBomb = !!a[11]; o.aim = a[9] ? 1 : 0;
      if (o.alive && !a[6]) { o.alive = false; o.deathT = 0; o.diedAt = S.T; o.deathPos = [o.x, o.z]; o.root.userData.dead = true; }
      else if (!o.alive && a[6]) { o.alive = true; o.deathT = 0; o.root.userData.dead = false; o.root.rotation.x = 0; o.x = a[0]; o.z = a[2]; o.root.visible = true; }
      if (o.tx === null || o.tx === undefined) { o.x = a[0]; o.y = a[1]; o.z = a[2]; o.yaw = a[3]; o.tx = 1; }
    });
    const q = m.me; P.money = q.money; P.ult = q.ult; P.blindT = q.bl; P.slowT = q.sl; P.boostT = q.bo; P.boostK = q.bk; P.fireK = q.fk; P.hasBomb = !!q.hb;
    if (P.alive && q.al && q.hp < P.hp - .5) { P.flashT = .35; C.shake(.3); C.tone(180, 90, .15, .25, 'sawtooth'); }
    P.hp = q.hp; P.shield = q.sh;
    if (P.alive && !q.al) { P.alive = false; P.deadT = 0; P.ads = false; P.held = false; S.deaths++; $('dead').style.display = 'flex'; $('deadby').textContent = 'Abatido'; }
    else if (!P.alive && q.al && Net.sinceRound) { P.alive = true; $('dead').style.display = 'none'; }
    C.updateHP(); if (phPrev === 'buy' && m.ph === 'live') { C.closeBuy(true); }
  }
  function guestKill(m) {
    const who = i => i === Net.myIdx ? P : (i === 0 ? Net.nmap[0] : Net.nmap[i]), k = m.k < 0 ? null : who(m.k), v = who(m.v);
    if (v && v !== P) { v.alive = false; C.killFx(v, k, !!m.h); }
    C.feed(k ? C.nameOf(k) : '—', m.w || '', v ? C.nameOf(v) : '?', !!m.h, k === P); if (k === P) S.kills++;
  }
  // habilidade conjurada por qualquer jogador/bot: cria zonas e efeitos aqui também
  function guestCast(m) {
    let c = Net.nmap[m.who];
    if (m.who === Net.myIdx) { c = { isP: false, isSelf: true, team: 'me', x: P.x, y: P.y, z: P.z, yaw: P.yaw, def: V.AGENTS[P.agent], pname: Net.name, hp: P.hp, shield: P.shield, abil: C.mkAbil(V.ABIL[V.AGENTS[P.agent].id]), ult: 99, alive: true, idx: -1 }; c.abil.forEach(a => a.charges = 9); }
    if (!c) return; c.aimPt = m.pt; c.ult = 99; c.abil.forEach(a => { a.charges = Math.max(a.charges, 1); a.cd = 0; });
    const dd = c.abil[m.i] && c.abil[m.i].def; if (dd && (dd.type === 'dash' || dd.type === 'jump') && m.who === Net.myIdx) return;
    C.castAbility(c, m.i);
  }
  // pontos de mira para habilidades do convidado: raio da câmera
  function aimPoint() {
    const e = C.eyePos(new THREE.Vector3()), cp = Math.cos(P.pitch), dx = -Math.sin(P.yaw) * cp, dy = Math.sin(P.pitch), dz = -Math.cos(P.yaw) * cp, h = C.rayWorld(e.x, e.y, e.z, dx, dy, dz, 40), t = Math.max(.3, Math.min(h.t, 40) - (h.type === 'wall' ? .35 : 0));
    return { x: e.x + dx * t, y: Math.max(0, e.y + dy * t), z: e.z + dz * t };
  }
  Net.guestAbility = function (i, a, d) {
    if (['dash', 'jump', 'ammo'].includes(d.type)) { C.castAbility(P, i); }
    else { if (d.ult) P.ult -= d.cost; else a.charges--; a.cd = .6; C.toast(d.name); C.updateAbil(); }
    send(Net.hostConn, { t: 'abil', i, pt: aimPoint() });
  };
  Net.hit = function (b, d, head, wname) { send(Net.hostConn, { t: 'hit', i: b.nidx, d: Math.round(d), h: head ? 1 : 0, w: wname }); };
  Net.sendShot = function (from, to, w) { send(Net.hostConn, { t: 'shot', f: [r2(from.x), r2(from.y), r2(from.z)], to: [r2(to.x), r2(to.y), r2(to.z)], w: w.id }); };
  // compra (o convidado pede; o anfitrião valida e responde)
  Net.buyReq = function (card) {
    Net.lastRect = card.getBoundingClientRect();
    if (card.dataset.id) { const w = V.WBY[card.dataset.id]; if (w && !(P.inv[w.slot] && P.inv[w.slot].id === w.id) && P.money < w.price) { C.toast('Créditos insuficientes ($' + w.price + ')'); C.tone(160, 110, .12, .2, 'square'); return; } }
    if (card.dataset.id) { Net.lastKey = `[data-id="${card.dataset.id}"]`; send(Net.hostConn, { t: 'buy', id: card.dataset.id }); } else if (card.dataset.s) { Net.lastKey = `[data-s="${card.dataset.s}"]`; send(Net.hostConn, { t: 'buy', s: +card.dataset.s }); }
  };
  function guestBought(m) {
    P.money = m.money; let kind = 'pistol';
    if (m.id) { const w = V.WBY[m.id]; C.giveWeapon(w); if (P.cur !== w.slot) { P.last = P.cur; P.cur = w.slot; P.equipT = 0; } kind = w.klass; C.toast('Comprou ' + w.name); }
    else { P.shield = m.sh; kind = 'shield'; C.updateHP(); C.toast(m.s === 1 ? 'Escudo leve' : 'Escudo pesado'); }
    C.updateSlots(); C.updateAbil(); C.renderBuy(); C.buyFx(Net.lastKey, m.price, Net.lastRect || { left: 400, top: 300, width: 100, height: 40 }, kind);
  }
  const inSite = () => { for (const k in MAP.sites) { const s = MAP.sites[k]; if (P.x > s.x0 && P.x < s.x1 && P.z > s.z0 && P.z < s.z1) return k; } return null; };
  // laço do convidado: marionetes, interação com a bomba, HUD, envio do estado
  Net.guestStep = function (dt) {
    bots.forEach(o => {
      if (!o.alive) { o.deathT += dt; const k = Math.min(1, o.deathT / .45); o.root.rotation.x = -k * 1.5; o.root.position.y = -k * .05; V.poseAgent(o.root, 0, 0, 0, 0); if (o.marker) o.marker.visible = false; return; }
      C.remoteStep(o, dt);
    });
    S.phaseT -= dt; if (S.bomb.state === 'planted') { S.bomb.t -= dt; S.beep = (S.beep || 0) - dt; if (S.beep <= 0) { S.beep = Math.max(.12, S.bomb.t / 45 * .9); C.tone(1500, 1500, .06, .15, 'square'); } }
    C.bombLed();
    // interação com a spike
    const b = S.bomb; let label = '', prog = 0; S.T0 = (S.T0 || 0) + dt;
    if (P.alive && S.phase === 'live') {
      const dB = Math.hypot(P.x - b.x, P.z - b.z), still = P.speed < .6 && P.onGround && !C.inFire(P), f = P.focusT > 0 ? 2 : 1;
      if (b.state === 'dropped' && C.isAtk(P) && dB < 1.6) { Net.pk = (Net.pk || 0) - dt; if (Net.pk <= 0) { Net.pk = .5; send(Net.hostConn, { t: 'pickup' }); } }
      if (b.state === 'carried' && P.hasBomb && P.cur === 'bomb' && P.held) {
        if (inSite() && still) { S.planting = true; S.prog += dt * f / 4; label = 'PLANTANDO'; if (S.prog >= 1) { S.prog = 0; S.planting = false; send(Net.hostConn, { t: 'plant' }); } }
        else { S.planting = false; S.prog = 0; label = inSite() ? 'Fique parado' : 'Vá até um site (A ou B)'; prog = -1; }
      } else if (!C.isAtk(P) && b.state === 'planted' && C.keys.KeyG && dB < 2.2 && still) { S.defusing = true; S.prog += dt * f / 7; label = 'DESARMANDO'; if (S.prog >= 1) { S.prog = 0; S.defusing = false; send(Net.hostConn, { t: 'defuse' }); } }
      else { S.planting = S.defusing = false; S.prog = 0; }
      if (!C.isAtk(P) && b.state === 'planted' && dB < 2.2 && !S.defusing) label = 'Segure G para desarmar';
    } else { S.planting = S.defusing = false; S.prog = 0; }
    const bar = $('prog'); if (label) { bar.style.display = 'block'; $('progl').textContent = label; $('progf').style.width = (prog < 0 ? 0 : S.prog * 100) + '%'; } else bar.style.display = 'none';
    // HUD de round
    const all = C.actors(), alive = t => all.filter(a => a.team === t && a.alive).length;
    $('rinfo').textContent = `RODADA ${S.round} · ${C.isAtk(P) ? 'ATAQUE' : 'DEFESA'}`; $('rscore').innerHTML = `<b style="color:#4aa8ff">${S.sc.me}</b> : <b style="color:#ff4655">${S.sc.enemy}</b>`;
    $('rtimer').textContent = S.phase === 'buy' ? 'COMPRA ' + fmt(S.phaseT) : S.bomb.state === 'planted' ? 'SPIKE ' + fmt(S.bomb.t) : fmt(S.phaseT); $('rtimer').style.color = S.bomb.state === 'planted' ? '#ff4655' : '#ece8e1';
    $('alive').innerHTML = `<span style="color:#4aa8ff">${alive('me')}</span> vs <span style="color:#ff4655">${alive('enemy')}</span>`;
    // envia estado a 20 Hz
    Net.stT -= dt; if (Net.stT <= 0) { Net.stT = .05; send(Net.hostConn, { t: 'st', x: r2(P.x), y: r2(P.y), z: r2(P.z), yaw: r2(P.yaw), p: r2(P.pitch), sp: r2(clamp(P.speed / 5.4, 0, 1.2)), cr: r2(P.cr || 0), h: P.held ? 1 : 0 }); }
  };

  // ================= remoto no anfitrião: chamado a cada frame do anfitrião =================
  // (o movimento do convidado é aplicado em C.remoteStep; aqui só garante hp/alive coerentes após reviver)

  // ================= UI =================
  $('nname').value = localStorage.vtName || '';
  $('onopen').onclick = () => { $('net').style.display = 'flex'; $('nroom').style.display = 'none'; $('njoinbox').style.display = 'block'; $('ncodewrap').style.display = 'block'; setStatus('Crie uma sala ou entre com um código. Cooperativo: até 5 jogadores contra 5 bots.'); };
  $('nclose').onclick = () => { $('net').style.display = 'none'; if (!Net.on && Net.peer) { try { Net.peer.destroy(); } catch (e) { } Net.peer = null; Net.guests = []; Net.host = false; } };
  $('ncreate').onclick = () => Net.createRoom();
  $('njoin').onclick = () => Net.joinRoom();
  $('nstart').onclick = () => { if (!Net.host || !Net.code) return; $('net').style.display = 'none'; V.G.start(); };
  $('ncopy').onclick = () => { try { navigator.clipboard.writeText(Net.code); } catch (e) { } setStatus('Código copiado: ' + Net.code); };
})(window.VAL);
