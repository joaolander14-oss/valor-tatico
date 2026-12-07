// Habilidades (C, Q = básicas com cargas por round; E = suprema com pontos). Todas servem ao time.
(function (V) {
  const C = V.C, P = C.P, S = C.S, $ = C.$, D2R = C.D2R, clamp = C.clamp;
  const scene = C.scene, zones = C.zones, bots = C.bots;
  const ZCOL = { me: 0x4aa8ff, enemy: 0xff4655 };

  C.mkAbil = defs => defs.map(d => ({ def: Object.assign({ cost: 6 }, d), charges: d.charges || 0, max: d.charges || 0, cd: 0 }));
  C.initAbilities = function (agentIdx) { P.agent = agentIdx; P.abil = C.mkAbil(V.ABIL[V.AGENTS[agentIdx].id]); C.updateAbil(); };
  C.initBotAbil = function (b) { b.abil = C.mkAbil(V.ABIL[b.def.id]); b.ult = 3; b.lastCast = -9; b.abT = Math.random(); };
  C.resetCharges = function () { P.abil.forEach(a => { if (!a.def.ult) a.charges = a.max; a.cd = 0; }); bots.forEach(b => { if (b.abil) b.abil.forEach(a => { if (!a.def.ult) a.charges = a.max; a.cd = 0; }); }); C.updateAbil(); };
  C.clearZones = function () { while (zones.length) killZone(zones[0]); };
  function killZone(z) { const k = zones.indexOf(z); if (k >= 0) zones.splice(k, 1); if (z.mesh) scene.remove(z.mesh); if (z.wall) C.MAP.remove(z.wall); if (z.extra) z.extra.forEach(m => { scene.remove(m); if (m.geometry) m.geometry.dispose(); }); }

  const enemiesOf = team => C.actors().filter(a => a.alive && a.team !== team), alliesOf = team => C.actors().filter(a => a.alive && a.team === team);
  const dist2 = (a, x, z) => Math.hypot(a.x - x, a.z - z);
  const eye = new THREE.Vector3();

  function aim(range, c) {
    if (!c.isP) { const pt = c.aimPt || { x: c.x, y: 0, z: c.z }, dx = pt.x - c.x, dz = pt.z - c.z, d = Math.hypot(dx, dz) || 1, t = Math.min(d, range); return { x: c.x + dx / d * t, y: Math.max(0, pt.y || 0), z: c.z + dz / d * t, dx: dx / d, dy: 0, dz: dz / d, type: 'floor', t }; }
    C.eyePos(eye); const cp = Math.cos(P.pitch), dx = -Math.sin(P.yaw) * cp, dy = Math.sin(P.pitch), dz = -Math.cos(P.yaw) * cp;
    const h = C.rayWorld(eye.x, eye.y, eye.z, dx, dy, dz, range), t = Math.max(0.3, Math.min(h.t, range) - (h.type === 'wall' ? 0.35 : 0));
    return { x: eye.x + dx * t, y: Math.max(0, eye.y + dy * t), z: eye.z + dz * t, dx, dy, dz, type: h.type, t };
  }
  function disc(col, r, op) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.06, 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op || .35, depthWrite: false })); scene.add(m); return m; }
  function addZone(z) { zones.push(z); return z; }
  const sfx = (c, f) => { if (c.isP || Math.hypot(c.x - P.x, c.z - P.z) < 30) f(); };

  function popFlash(z) {
    C.boom(z.x, z.y, z.z, 1.6, 0xffffff, .35); C.puff(z.x, z.y, z.z, 0xffffff, 3, .4, 0, 0, 0, true); C.noise(.25, .4, 3000, .5, 0); C.flashLight(z.x, z.y, z.z, 0xffffff, 6, .3);
    enemiesOf(z.team).forEach(a => {
      const ey = C.eyeOf(a); if (Math.hypot(a.x - z.x, a.z - z.z) > 32 || !C.los(z.x, z.y, z.z, a.x, ey, a.z)) return;
      const yaw = a.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), tx = z.x - a.x, tz = z.z - a.z, l = Math.hypot(tx, tz) || 1, dot = (fx * tx + fz * tz) / l;
      if (dot > -0.2) a.blindT = Math.max(a.blindT || 0, dot > 0.5 ? 2.4 : 1.0);
    });
  }
  function explode(x, y, z, r, dmgMax, dmgMin, team, src, name) {
    C.boom(x, y, z, r, 0xff7a30, .6); C.boom(x, y, z, r * .5, 0xffffff, .3); C.noise(.6, .8, 300, .4, 0); C.shake(.7); C.flashLight(x, 2, z, 0xff8a40, 10, .5);
    for (let i = 0; i < 18; i++) C.puff(x + C.rnd(-r / 3, r / 3), y, z + C.rnd(-r / 3, r / 3), 0x444444, 2.4, 1.1, C.rnd(-2, 2), C.rnd(1, 4), C.rnd(-2, 2));
    enemiesOf(team).forEach(a => { const d = Math.hypot(a.x - x, a.z - z); if (d < r) C.damage(a, Math.round(dmgMax - (dmgMax - dmgMin) * d / r), src, name, false); });
  }
  C.reviveBot = function (b) {
    b.alive = true; b.hp = 100; b.shield = 0; b.x = b.deathPos[0]; b.z = b.deathPos[1]; b.y = 0; b.root.rotation.set(0, b.yaw, 0); b.root.position.set(b.x, 0, b.z); b.root.userData.dead = false; b.deathT = 0; b.state = 'nav'; b.tgt = null; b.revived = true;
    b.root.visible = true; if (C.botGiveDefault) C.botGiveDefault(b);
  };

  function cast(d, c) {
    const T = c.team, you = c.isP;
    switch (d.type) {
      case 'dash': if (!you && c.aimPt) { const dx = c.x - c.aimPt.x, dz = c.z - c.aimPt.z, l = Math.hypot(dx, dz) || 1; c.dx = dx / l; c.dz = dz / l; } else { c.dx = -Math.sin(c.yaw); c.dz = -Math.cos(c.yaw); } c.dashT = .25; C.puff(c.x, .3, c.z, 0xffffff, 1.5, .4); sfx(c, () => C.tone(300, 900, .25, .3, 'sawtooth')); return true;
      case 'jump': if (you) { P.vy = 9.2; P.onGround = false; P.vx = -Math.sin(P.yaw) * 6; P.vz = -Math.cos(P.yaw) * 6; } else { c.dx = -Math.sin(c.yaw); c.dz = -Math.cos(c.yaw); c.dashT = .15; } C.puff(c.x, .2, c.z, 0xffffff, 2, .5); sfx(c, () => C.tone(200, 700, .3, .3, 'sine')); return true;
      case 'flash': { const p = aim(30, c); addZone({ type: 'flash', x: p.x, y: Math.max(p.y, 1.2), z: p.z, fuse: .5, t: .7, team: T }); sfx(c, () => C.tone(900, 1500, .12, .2, 'square')); return true; }
      case 'smoke': { const p = aim(24, c), r = d.r; const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), new THREE.MeshBasicMaterial({ color: d.col || 0xcfd4dc, transparent: true, opacity: .96 })); m.position.set(p.x, r * .85, p.z); m.scale.setScalar(.1); scene.add(m); addZone({ type: 'smoke', x: p.x, y: r * .85, z: p.z, r, t: d.life, life: d.life, mesh: m, team: T }); sfx(c, () => C.noise(.4, .3, 800, .5, 0)); return true; }
      case 'wall': { const p = aim(10, c), alongZ = Math.abs(Math.sin(c.yaw)) > Math.abs(Math.cos(c.yaw)); const w = alongZ ? .5 : d.w, dd = alongZ ? d.w : .5; const o = C.MAP.add(p.x, p.z, w, dd, d.h, 'dark'); o.mesh.material = o.mesh.material.clone(); o.mesh.material.emissive = new THREE.Color(0x103040); addZone({ type: 'wall', wall: o, mesh: null, t: d.life, x: p.x, z: p.z, team: T }); sfx(c, () => C.noise(.3, .4, 200, .5, 0)); return true; }
      case 'armor': { alliesOf(T).forEach(a => { if (dist2(a, c.x, c.z) <= d.r) { a.shield = Math.min(50, (a.shield || 0) + d.amount); if (a.isP) C.updateHP(); } }); C.boom(c.x, c.y + 1, c.z, d.r, 0x4aa8ff, .5); sfx(c, () => C.tone(600, 1000, .25, .2, 'sine')); return true; }
      case 'heal': { const p = aim(14, c); addZone({ type: 'heal', x: p.x, y: 0.05, z: p.z, r: d.r, t: d.life, life: d.life, mesh: disc(d.col || 0x44ff99, d.r, .3), team: T }).mesh.position.set(p.x, .05, p.z); return true; }
      case 'focus': { const p = aim(14, c); addZone({ type: 'focus', x: p.x, y: .05, z: p.z, r: d.r, t: d.life, life: d.life, mesh: disc(d.col || 0x4aa8ff, d.r, .28), team: T }).mesh.position.set(p.x, .05, p.z); return true; }
      case 'slow': { const p = aim(18, c); addZone({ type: 'slow', x: p.x, y: .05, z: p.z, r: d.r, t: d.life, life: d.life, mesh: disc(d.col || 0xb36bff, d.r, .38), team: T }).mesh.position.set(p.x, .05, p.z); return true; }
      case 'fire': { const p = aim(18, c); addZone({ type: 'fire', x: p.x, y: .05, z: p.z, r: d.r, t: d.life, life: d.life, tick: 0, mesh: disc(d.col || 0xff6a20, d.r, .5), team: T, owner: c }).mesh.position.set(p.x, .05, p.z); C.flashLight(p.x, 1, p.z, 0xff7a30, 5, .4); sfx(c, () => C.tone(200, 120, .3, .25, 'sawtooth')); return true; }
      case 'scan': { let n = 0; enemiesOf(T).forEach(a => { if (dist2(a, c.x, c.z) <= d.r) { a.revealT = d.dur; n++; } }); C.boom(c.x, c.y + 1, c.z, d.r, 0x38e8d8, .6); if (you) { C.tone(400, 1200, .4, .25, 'sine'); C.toast(n ? `${n} inimigo(s) revelado(s)` : 'Nenhum inimigo no raio'); } return true; }
      case 'tag': {
        let dir; if (you) { C.eyePos(eye); const cp = Math.cos(P.pitch); dir = [-Math.sin(P.yaw) * cp, Math.sin(P.pitch), -Math.cos(P.yaw) * cp]; } else { eye.set(c.x, C.eyeOf(c), c.z); const pt = c.aimPt || { x: c.x, y: 1, z: c.z - 1 }, l = Math.hypot(pt.x - c.x, (pt.y || 1.2) - eye.y, pt.z - c.z) || 1; dir = [(pt.x - c.x) / l, ((pt.y || 1.2) - eye.y) / l, (pt.z - c.z) / l]; }
        const h = C.castShot(eye.x, eye.y, eye.z, dir[0], dir[1], dir[2], 70, T); if (h.type === 'bot') { h.bot.revealT = d.dur; if (you) { C.toast('Alvo marcado por ' + d.dur + ' s'); C.tone(1500, 900, .1, .2, 'square'); } return true; }
        if (you) C.toast('Sem alvo — dardo não gasto'); return false; }
      case 'shock': { const p = aim(22, c); C.boom(p.x, p.y + .3, p.z, d.r, 0x7fb4ff, .4); C.noise(.3, .6, 500, .5, 0); enemiesOf(T).forEach(a => { if (dist2(a, p.x, p.z) < d.r) { C.damage(a, 35, c, d.name, false); a.slowT = 3; } }); return true; }
      case 'trap': { const p = aim(10, c); const m = disc(d.col || 0xfff04a, .55, .8); m.position.set(p.x, .05, p.z); addZone({ type: 'trap', x: p.x, y: .05, z: p.z, r: 2, t: 999, mesh: m, team: T, owner: c }); sfx(c, () => C.tone(300, 600, .1, .2, 'square')); return true; }
      case 'turret': { const p = aim(12, c); const g = new THREE.Group(); const base = new THREE.Mesh(new THREE.CylinderGeometry(.3, .4, .5, 10), new THREE.MeshStandardMaterial({ color: 0x3a4250 })); base.position.y = .25; g.add(base); const head = new THREE.Group(); head.position.y = .65; const bx = new THREE.Mesh(new THREE.BoxGeometry(.4, .25, .45), new THREE.MeshStandardMaterial({ color: T === 'me' ? 0x4aa8ff : 0xff4655, emissive: T === 'me' ? 0x103060 : 0x601018 })); head.add(bx); const gn = new THREE.Mesh(new THREE.BoxGeometry(.08, .08, .6), new THREE.MeshStandardMaterial({ color: 0x15181d })); gn.position.z = -.4; head.add(gn); g.add(head); g.position.set(p.x, 0, p.z); scene.add(g); addZone({ type: 'turret', x: p.x, y: .65, z: p.z, t: d.life, life: d.life, mesh: g, head, cool: 0, team: T, owner: c }); sfx(c, () => C.tone(200, 500, .3, .3, 'square')); return true; }
      case 'strike': { const p = aim(40, c); const m = disc(0xff2030, d.r, .25); m.position.set(p.x, .06, p.z); addZone({ type: 'strike', x: p.x, y: .06, z: p.z, r: d.r, fuse: 1.5, t: 1.6, mesh: m, team: T, owner: c }); sfx(c, () => C.tone(900, 200, 1.5, .25, 'sawtooth')); return true; }
      case 'boost': { alliesOf(T).forEach(a => { a.boostT = d.dur; a.boostK = d.speed; a.fireK = d.fire; }); sfx(c, () => C.tone(300, 900, .5, .3, 'sine')); if (you) C.toast('Time energizado por ' + d.dur + ' s'); return true; }
      case 'revive': { const dead = bots.filter(b => !b.alive && b.team === T && b.diedAt > S.roundStart).sort((a, b) => b.diedAt - a.diedAt)[0]; if (!dead) { if (you) C.toast('Nenhum aliado abatido neste round'); return false; } C.reviveBot(dead); C.boom(dead.x, 1, dead.z, 2, 0x44ff99, .6); for (let i = 0; i < 12; i++) C.puff(dead.x, 0.3, dead.z, 0x44ff99, .8, .9, C.rnd(-1, 1), C.rnd(2, 5), C.rnd(-1, 1), true); if (you) { C.toast(C.nameOf(dead) + ' ressurgiu!'); C.tone(400, 1400, .6, .3, 'sine'); } return true; }
      case 'blind': { eye.set(c.x, C.eyeOf(c), c.z); enemiesOf(T).forEach(a => { if (dist2(a, c.x, c.z) < d.r && C.los(eye.x, eye.y, eye.z, a.x, C.eyeOf(a), a.z)) a.blindT = d.dur; }); if (you) P.flashT = .15; C.boom(c.x, 1.5, c.z, d.r, 0x7a40ff, .6); sfx(c, () => C.tone(150, 60, .8, .35, 'sawtooth')); return true; }
      case 'revealAll': { enemiesOf(T).forEach(a => { a.revealT = d.dur; if (d.slow) a.slowT = d.slow; }); if (you) { C.tone(300, 1500, .6, .3, 'sine'); C.toast('Inimigos revelados'); } return true; }
      case 'megaArmor': { alliesOf(T).forEach(a => { if (dist2(a, c.x, c.z) <= d.r) { a.hp = 100; a.shield = 50; if (a.isP) C.updateHP(); } }); C.boom(c.x, 1, c.z, d.r, 0xf2d000, .6); sfx(c, () => C.tone(400, 800, .5, .3, 'triangle')); return true; }
      case 'haste': c.boostT = d.dur; c.boostK = d.speed; c.fireK = d.fire; sfx(c, () => C.tone(250, 1000, .35, .3, 'sawtooth')); if (you) C.toast('Aceleração por ' + d.dur + ' s'); return true;
      case 'selfheal': if (c.hp >= 100) { if (you) C.toast('Vida já está cheia'); return false; } c.hp = Math.min(100, c.hp + 50); if (you) C.updateHP(); sfx(c, () => C.tone(500, 1100, .3, .25, 'sine')); return true;
      case 'ammo': { if (!you) return false; ['primary', 'side'].forEach(s => { if (P.inv[s]) P.ammo[s] = { mag: P.inv[s].mag, res: P.inv[s].reserve }; }); C.updateAmmo(); C.toast('Munição reabastecida'); C.tone(500, 700, .15, .2, 'square'); return true; }
    }
    return false;
  }
  C.castAbility = function (c, i) {
    const a = c.abil[i]; if (!a) return false; const d = a.def, n0 = zones.length; if (!cast(d, c)) return false;
    if (d.ult) c.ult -= d.cost; else a.charges--; a.cd = .6; C.abilFx(c, d, zones.length > n0 ? zones[zones.length - 1] : null);
    if (V.Net && V.Net.host) V.Net.cast(c, i, zones.length > n0 ? zones[zones.length - 1] : null);
    if (c.isP) { C.toast(d.name); C.updateAbil(); } else if (d.ult) C.toast(`${C.nameOf(c)} usou ${d.name}!`);
    return true;
  };
  C.useAbility = function (i) {
    const a = P.abil[i]; if (!a || !P.alive) return;
    if (S.phase !== 'live') { C.toast('Habilidades só no round ativo'); return; }
    const d = a.def; if (a.cd > 0) return;
    if (d.ult ? P.ult < d.cost : a.charges <= 0) { C.toast(d.ult ? `Suprema: ${P.ult}/${d.cost} pontos` : 'Sem cargas'); return; }
    if (S.guest) { V.Net.guestAbility(i, a, d); return; }
    C.castAbility(P, i);
  };


  // ================= EFEITOS VISUAIS DE HABILIDADE =================
  const ACOL = { dash: 0xffffff, flash: 0xffffff, smoke: 0xcfd4dc, wall: 0x8fb4ff, armor: 0x4aa8ff, heal: 0x44ff99, focus: 0x4aa8ff, slow: 0xb36bff, fire: 0xff6a20, scan: 0x38e8d8, tag: 0xffe14a, shock: 0x7fb4ff, trap: 0xfff04a, turret: 0xaab4c4, strike: 0xff2030, boost: 0x7fd0ff, revive: 0xffffff, blind: 0x7a40ff, revealAll: 0x38e8d8, megaArmor: 0xf2d000, ammo: 0xffd060, jump: 0xffffff, haste: 0xff8a2a, selfheal: 0x44ff99, tag2: 0xffe14a };
  const rings = [];
  function ringFx(x, y, z, r, col, life, tilt) {
    const m = new THREE.Mesh(new THREE.RingGeometry(.85, 1, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.rotation.x = tilt ? 0 : -Math.PI / 2; m.position.set(x, y, z); m.scale.setScalar(.2); scene.add(m); rings.push({ m, r, t: 0, life: life || .6 });
  }
  C.ringFx = ringFx;
  function column(x, z, col, h, life) { // coluna de luz que sobe
    const m = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, h, 16, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.position.set(x, h / 2, z); scene.add(m); rings.push({ m, col: true, t: 0, life: life || .7, h });
  }
  function updateRings(dt) {
    for (let i = rings.length - 1; i >= 0; i--) {
      const q = rings[i]; q.t += dt; const k = q.t / q.life;
      if (q.col) { q.m.scale.set(1 + k * .4, 1, 1 + k * .4); q.m.material.opacity = .55 * (1 - k); } else { q.m.scale.setScalar(Math.max(.2, q.r * Math.min(1, k * 1.4))); q.m.material.opacity = .9 * (1 - k); }
      if (k >= 1) { scene.remove(q.m); q.m.geometry.dispose(); q.m.material.dispose(); rings.splice(i, 1); }
    }
  }
  // faixa de supremas + flash de tela
  const st = document.createElement('style'); st.textContent = '#ultb{position:fixed;left:0;right:0;top:22%;text-align:center;pointer-events:none;z-index:60;opacity:0;font:900 44px/1 "Arial Black",sans-serif;letter-spacing:6px;text-shadow:0 0 24px currentColor;transform:skewX(-8deg)}#ultb small{display:block;font-size:15px;letter-spacing:5px;opacity:.85;margin-bottom:6px}#ultb.on{animation:ultb 1.8s ease-out}@keyframes ultb{0%{opacity:0;transform:skewX(-8deg) scale(1.6)}12%{opacity:1;transform:skewX(-8deg) scale(1)}80%{opacity:1}100%{opacity:0;transform:skewX(-8deg) translateY(-14px)}}#vfxf{position:fixed;inset:0;pointer-events:none;z-index:55;opacity:0}#vfxf.on{animation:vfxf .5s ease-out}@keyframes vfxf{0%{opacity:.55}100%{opacity:0}}#vfxf{background:radial-gradient(ellipse at center,transparent 35%,var(--vc,#fff) 130%)}';
  document.head.appendChild(st); const ultb = document.createElement('div'); ultb.id = 'ultb'; document.body.appendChild(ultb); const vfxf = document.createElement('div'); vfxf.id = 'vfxf'; document.body.appendChild(vfxf);
  const hx = n => '#' + n.toString(16).padStart(6, '0');
  C.abilFx = function (c, d, zn) {
    const col = d.col || ACOL[d.type] || 0xffffff, near = c.isP || Math.hypot(c.x - P.x, c.z - P.z) < 45, ult = !!d.ult;
    if (!near && !ult) return;
    const x = c.x, z = c.z, y = (c.y || 0);
    // no conjurador: anéis, coluna, espiral de partículas
    ringFx(x, y + .05, z, ult ? 7 : 2.8, col, ult ? .8 : .55); if (ult) { ringFx(x, y + .05, z, 11, col, 1.1); ringFx(x, y + 1, z, 4, 0xffffff, .5, true); }
    column(x, z, col, ult ? 9 : 4, ult ? .9 : .6);
    const n = ult ? 40 : 18; for (let i = 0; i < n; i++) { const a = i / n * 6.283 * 2, r = .3 + (i % 6) * .12; C.puff(x + Math.cos(a) * r, y + .1 + (i / n) * 1.6, z + Math.sin(a) * r, col, ult ? .45 : .3, .7 + Math.random() * .4, -Math.sin(a) * 2, 1.5 + Math.random() * 2.5, Math.cos(a) * 2, true); }
    C.flashLight(x, y + 1.2, z, col, ult ? 9 : 5, ult ? .6 : .35);
    // no ponto de impacto da zona
    if (zn && zn.x !== undefined) {
      const r = Math.min(zn.r || d.r || 3, 12); ringFx(zn.x, (zn.y || 0) + .06, zn.z, r, col, .7); ringFx(zn.x, (zn.y || 0) + .06, zn.z, r * .6, 0xffffff, .5);
      for (let i = 0; i < (ult ? 30 : 14); i++) { const a = Math.random() * 6.283, rr = Math.random() * r * .7; C.puff(zn.x + Math.cos(a) * rr, (zn.y || 0) + .2, zn.z + Math.sin(a) * rr, col, .3 + Math.random() * .3, .5 + Math.random() * .5, 0, 2 + Math.random() * 3, 0, true); }
      C.flashLight(zn.x, (zn.y || 0) + 1, zn.z, col, ult ? 8 : 4, .45);
      if (d.type === 'strike') { const bm = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 40, 8, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); bm.position.set(zn.x, 20, zn.z); scene.add(bm); zn.extra = (zn.extra || []).concat([bm]); zn.beam = bm; }
      if (d.type === 'wall' && zn.wall) { for (let i = 0; i < 20; i++) C.puff(zn.x + C.rnd(-d.w / 2, d.w / 2), C.rnd(.2, d.h), zn.z + C.rnd(-.5, .5), 0xbbbbbb, .7, .8, 0, .5, 0, false); }
    }
    if (c.isP || c.isSelf) { vfxf.style.setProperty('--vc', hx(col)); vfxf.classList.remove('on'); void vfxf.offsetWidth; vfxf.classList.add('on'); C.shake(ult ? .5 : .15); }
    // som por tipo
    sfx(c, () => { const t = C.tone; if (ult) { t(120, 900, .6, .3, 'sawtooth'); setTimeout(() => t(900, 1800, .5, .25, 'triangle'), 140); setTimeout(() => C.noise && C.noise(.35, .5, 2500, .4, 0), 60); } else { t(500 + Math.random() * 200, 1300, .2, .2, 'triangle'); setTimeout(() => t(1300, 2000, .12, .14, 'sine'), 90); } });
    if (ult) { ultb.style.color = hx(col); ultb.innerHTML = `<small>${(c.isP ? V.AGENTS[P.agent].name : C.nameOf(c))}${c.team === P.team ? '' : ' · INIMIGO'}</small>${d.name.toUpperCase()}`; ultb.classList.remove('on'); void ultb.offsetWidth; ultb.classList.add('on'); }
  };
  // partículas contínuas das zonas + atualização dos anéis
  C.zoneFx = function (z, dt) {
    z.fxT = (z.fxT || 0) - dt; if (z.fxT > 0) return; const R = z.r || 1;
    if (z.type === 'heal') { z.fxT = .08; C.puff(z.x + C.rnd(-R, R) * .8, .1, z.z + C.rnd(-R, R) * .8, z.col || 0x66ffaa, .22, 1, 0, 1.6, 0, true); }
    else if (z.type === 'fire') { z.fxT = .04; for (let k = 0; k < 2; k++) { const a = Math.random() * 6.283, r = Math.random() * R; C.puff(z.x + Math.cos(a) * r, .15, z.z + Math.sin(a) * r, Math.random() < .5 ? 0xff7a20 : 0xffc040, .55, .5, 0, 2.2, 0, true); } if (Math.random() < .3) C.puff(z.x + C.rnd(-R, R) * .6, .6, z.z + C.rnd(-R, R) * .6, 0x333333, 1.4, 1.1, 0, 1.8, 0); }
    else if (z.type === 'slow') { z.fxT = .09; C.puff(z.x + C.rnd(-R, R) * .8, .1, z.z + C.rnd(-R, R) * .8, z.col || 0xb36bff, .4, 1, 0, .8, 0, true); }
    else if (z.type === 'focus') { z.fxT = .1; const a = S.T * 2; C.puff(z.x + Math.cos(a) * R * .9, .3, z.z + Math.sin(a) * R * .9, z.col || 0x6ac4ff, .25, .6, 0, 1, 0, true); C.puff(z.x - Math.cos(a) * R * .9, .3, z.z - Math.sin(a) * R * .9, 0xffffff, .2, .6, 0, 1, 0, true); }
    else if (z.type === 'trap') { z.fxT = 1.1; ringFx(z.x, .08, z.z, .9, z.col || 0xfff04a, .7); }
    else if (z.type === 'smoke') { z.fxT = .18; const a = Math.random() * 6.283; C.puff(z.x + Math.cos(a) * R * .9, R * .8, z.z + Math.sin(a) * R * .9, 0xdde2ea, R * .5, 1.4, Math.cos(a) * .6, .3, Math.sin(a) * .6); }
    else if (z.type === 'strike' && z.beam) { z.fxT = .05; z.beam.material.opacity = .3 + Math.random() * .4; z.beam.scale.x = z.beam.scale.z = 1 + Math.sin(S.T * 30) * .3; if (Math.random() < .5) C.puff(z.x + C.rnd(-R, R) * .6, .2, z.z + C.rnd(-R, R) * .6, 0xff6040, .5, .5, 0, 2.5, 0, true); }
    else if (z.type === 'turret') { z.fxT = .25; C.puff(z.x, z.y + .65, z.z, 0x7fd0ff, .12, .5, 0, .8, 0, true); }
  };

  // ---- atualização das zonas ----
  const markerTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#ff4655'; x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.moveTo(32, 60); x.lineTo(6, 8); x.lineTo(58, 8); x.closePath(); x.fill(); x.stroke(); return new THREE.CanvasTexture(c); })();
  function marker(b) { if (!b.marker) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: markerTex, depthTest: false, transparent: true })); s.scale.set(.5, .5, 1); s.renderOrder = 999; scene.add(s); b.marker = s; } return b.marker; }
  C.updateMarkers = function () {
    bots.forEach(b => { const on = b.alive && b.team !== P.team && b.revealT > 0; if (on) { const m = marker(b); m.visible = true; m.position.set(b.x, b.y + 2.25 * b.def.h, b.z); } else if (b.marker) b.marker.visible = false; });
  };
  C.inFire = a => zones.some(z => z.type === 'fire' && z.team !== a.team && Math.hypot(a.x - z.x, a.z - z.z) < z.r + .3);
  C.inFocus = a => a.focusT > 0;
  C.updateZones = function (dt) {
    for (let i = zones.length - 1; i >= 0; i--) {
      const z = zones[i]; z.t -= dt; C.zoneFx(z, dt);
      if (z.type === 'flash') { z.fuse -= dt; if (z.fuse <= 0 && !z.done) { z.done = true; popFlash(z); } }
      else if (z.type === 'smoke') { const k = Math.min(1, (z.life - z.t) / .6, z.t / 1.2 + .001); z.mesh.scale.setScalar(Math.max(.05, k)); z.mesh.material.opacity = .96 * Math.min(1, z.t / 1.2); }
      else if (z.type === 'heal') { alliesOf(z.team).forEach(a => { if (dist2(a, z.x, z.z) < z.r && a.hp < 100) { a.hp = Math.min(100, a.hp + 10 * dt); if (a.isP) C.updateHP(); } }); z.mesh.material.opacity = .22 + .1 * Math.sin(S.T * 4); }
      else if (z.type === 'focus') { alliesOf(z.team).forEach(a => { if (dist2(a, z.x, z.z) < z.r) a.focusT = .25; }); }
      else if (z.type === 'slow') { enemiesOf(z.team).forEach(a => { if (dist2(a, z.x, z.z) < z.r) a.slowT = Math.max(a.slowT || 0, .3); }); }
      else if (z.type === 'fire') { z.tick -= dt; z.mesh.material.opacity = .4 + .2 * Math.sin(S.T * 18); if (z.tick <= 0) { z.tick = .25; enemiesOf(z.team).forEach(a => { if (dist2(a, z.x, z.z) < z.r) C.damage(a, 3.5, z.owner, 'Coquetel', false); }); } }
      else if (z.type === 'trap') { for (const a of enemiesOf(z.team)) if (dist2(a, z.x, z.z) < z.r && a.y < 1) { C.damage(a, 25, z.owner, 'Armadilha', false); a.slowT = 3; a.revealT = 5; C.boom(z.x, .5, z.z, 2, 0xfff04a, .4); C.noise(.2, .5, 1200, .5, 0); z.t = 0; break; } }
      else if (z.type === 'turret') {
        z.cool -= dt; let best = null, bd = 26; enemiesOf(z.team).forEach(a => { const d = dist2(a, z.x, z.z); if (d < bd && C.los(z.x, z.y, z.z, a.x, C.eyeOf(a) - .2, a.z)) { bd = d; best = a; } });
        if (best) { z.head.rotation.y = Math.atan2(-(best.x - z.x), -(best.z - z.z)); if (z.cool <= 0) { z.cool = .22; if (Math.random() < .7) { C.damage(best, 9, z.owner, 'Torre', false); } C.addTracer(new THREE.Vector3(z.x, z.y, z.z), new THREE.Vector3(best.x, C.eyeOf(best) - .3, best.z), 0x7fb4ff); C.noise(.06, .12, 2000, .5, 0); } }
      }
      else if (z.type === 'strike') { z.fuse -= dt; z.mesh.material.opacity = .2 + .2 * Math.abs(Math.sin(S.T * 14)); if (z.fuse <= 0 && !z.done) { z.done = true; explode(z.x, 1, z.z, z.r, 90, 30, z.team, z.owner, 'Ataque Aéreo'); } }
      if (z.t <= 0) killZone(z);
    }
    P.abil.forEach(a => a.cd = Math.max(0, a.cd - dt)); bots.forEach(b => b.abil && b.abil.forEach(a => a.cd = Math.max(0, a.cd - dt)));
    updateRings(dt); C.updateMarkers();
  };
})(window.VAL);
