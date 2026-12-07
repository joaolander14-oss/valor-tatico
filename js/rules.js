// Regras: partida (primeiro a 7), rounds, fase de compra, economia, bomba (spike).
(function (V) {
  const C = V.C, P = C.P, S = C.S, $ = C.$, bots = C.bots, MAP = C.MAP, clamp = C.clamp;
  const atkTeam = () => S.mySide === 'A' ? 'me' : 'enemy', defTeam = () => S.mySide === 'A' ? 'enemy' : 'me';
  const fmt = t => { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  S.BUY_T = 20; S.LIVE_T = 100; S.PLANT_T = 45; S.WIN = 7;

  // ---- bomba ----
  const bombMesh = new THREE.Group(); (function () {
    const b = new THREE.Mesh(new THREE.BoxGeometry(.5, .22, .34), new THREE.MeshStandardMaterial({ color: 0x20242b, metalness: .7, roughness: .4 })); b.position.y = .11; bombMesh.add(b);
    const l = new THREE.Mesh(new THREE.BoxGeometry(.14, .05, .1), new THREE.MeshBasicMaterial({ color: 0xff2030 })); l.position.y = .24; bombMesh.add(l); bombMesh.userData.led = l; bombMesh.visible = false; C.scene.add(bombMesh);
  })();
  C.bombVis = (v, x, z) => { bombMesh.visible = v; bombMesh.position.set(x, 0, z); };
  C.bombLed = () => { const led = bombMesh.userData.led; led.visible = S.bomb.state !== 'planted' || Math.floor(S.T * (S.bomb.state === 'planted' ? 3 + (45 - S.bomb.t) / 6 : 1)) % 2 === 0; };
  C.banner = function (t, sub, ms) { if (V.Net && V.Net.host) V.Net.banner(t, sub, ms); const e = $('banner'); e.innerHTML = `<h2>${t}</h2><p>${sub || ''}</p>`; e.style.opacity = 1; clearTimeout(C.banner.t); C.banner.t = setTimeout(() => e.style.opacity = 0, ms || 2600); };
  C.pickupBomb = function (a) { const b = S.bomb; if (b.state !== 'dropped') return; b.state = 'carried'; b.carrier = a; a.hasBomb = true; bombMesh.visible = false; if (a.isP) { P.hasBomb = true; C.toast('Você pegou a spike'); C.updateSlots(); } };
  C.plantBomb = function (a) {
    const b = S.bomb; if (b.state !== 'carried' || S.phase !== 'live') return; b.state = 'planted'; b.x = a.x; b.z = a.z; b.t = S.PLANT_T; b.site = a.x > 0 ? 'A' : 'B'; a.hasBomb = false; a.money += 300; S.planting = false; S.prog = 0;
    if (a.isP) { P.hasBomb = false; P.ult++; if (P.cur === 'bomb') { P.cur = P.inv.primary ? 'primary' : 'side'; P.equipT = 0; } C.updateSlots(); C.updateAbil(); }
    bombMesh.position.set(b.x, 0, b.z); bombMesh.visible = true; C.banner('SPIKE PLANTADA', 'Site ' + b.site + ' · ' + (C.isAtk(P) ? 'defenda a spike' : 'desarme em 45 s'), 2400); C.tone(800, 800, .6, .35, 'square');
  };
  C.defuseBomb = function (a) { const b = S.bomb; if (b.state !== 'planted') return; b.state = 'defused'; S.defusing = false; S.prog = 0; if (a.isP) P.ult++; endRound(defTeam(), 'Spike desarmada'); };
  function explode() {
    const b = S.bomb; b.state = 'exploded'; C.boom(b.x, 1, b.z, 14, 0xffa040, 1.2); C.boom(b.x, 1, b.z, 8, 0xffffff, .5); C.noise(1.4, 1, 120, .4, 0); P.flashT = .8;
    C.actors().forEach(a => { if (!a.alive) return; const d = Math.hypot(a.x - b.x, a.z - b.z); if (d < 14) C.damage(a, 260 * (1 - d / 14) + 20, null, 'Spike', false); });
    bombMesh.visible = false; endRound(atkTeam(), 'Spike explodiu');
  }
  C.onKill = function (t) {
    if (t.hasBomb) { t.hasBomb = false; if (t.isP) P.hasBomb = false; S.bomb.state = 'dropped'; S.bomb.carrier = null; S.bomb.x = t.x; S.bomb.z = t.z; bombMesh.position.set(t.x, 0, t.z); bombMesh.visible = true; if (t.isP && P.cur === 'bomb') P.cur = P.inv.primary ? 'primary' : 'side'; C.updateSlots(); }
  };

  // ---- economia / compra ----
  C.buyWeapon = function (w) {
    if (S.phase !== 'buy' || !P.alive) return false; const cur = P.inv[w.slot];
    if (cur && cur.id === w.id) { C.toast('Você já tem esta arma'); return false; }
    if (P.money < w.price) { C.toast('Créditos insuficientes'); return false; }
    P.money -= w.price; C.giveWeapon(w); if (P.cur !== w.slot) { P.last = P.cur; P.cur = w.slot; P.equipT = 0; } C.updateSlots(); C.updateAbil(); C.toast('Comprou ' + w.name); return true;
  };
  C.buyShield = function (lvl) {
    const cost = lvl === 1 ? 400 : 1000, amt = lvl === 1 ? 25 : 50; if (S.phase !== 'buy') return false; if (P.shield >= amt) { C.toast('Você já tem este escudo'); return false; }
    if (P.money < cost) { C.toast('Créditos insuficientes'); return false; } P.money -= cost; P.shield = amt; C.updateHP(); C.updateAbil(); C.toast(lvl === 1 ? 'Escudo leve' : 'Escudo pesado'); return true;
  };

  // ---- rounds ----
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  C.startMatch = function () {
    S.sc = { me: 0, enemy: 0 }; S.round = 0; S.mySide = 'A'; S.kills = S.deaths = 0; S.loss = { me: 0, enemy: 0 }; S.over = false; S.bomb = { state: 'carried', carrier: null, x: 0, z: 0 }; S.plan = { site: 'A' };
    C.makeBots(); if (V.Net && V.Net.host) V.Net.assignRemotes(); P.money = 800; P.ult = 3; P.agent = S.agent; P.inv = { primary: null, side: V.WBY.p9 }; P.ammo = { side: { mag: 12, res: 36 } }; P.alive = true; C.buildVM(); C.initAbilities(S.agent); C.nextRound(true);
  };
  C.nextRound = function (first) {
    S.round++; const swap = S.round === 7; if (swap) { S.mySide = S.mySide === 'A' ? 'D' : 'A'; S.loss = { me: 0, enemy: 0 }; C.banner('TROCA DE LADO', 'Economia reiniciada', 3000); }
    const reset = first === true || swap; S.plan = { site: Math.random() < .5 ? 'A' : 'B' }; C.clearZones(); bombMesh.visible = false; S.planting = S.defusing = false; S.prog = 0;
    if (first !== true) { P.ult++; } C.resetCharges();
    const all = C.actors();
    ['A', 'D'].forEach(side => {
      const team = side === 'A' ? atkTeam() : defTeam(), list = shuffle(all.filter(a => a.team === team)), spawns = MAP.spawns[side], yaw = side === 'A' ? 0 : Math.PI;
      const pi = list.indexOf(P); if (pi >= 0) { list.splice(pi, 1); list.splice(2, 0, P); }
      list.forEach((a, i) => {
        const sp = spawns[i % spawns.length], died = !a.alive;
        if (!a.isP) C.placeBot(a, sp[0], sp[1], yaw);
        if (a.remote && (reset || died)) { a.inv = { side: V.WBY.p9 }; a.w = V.WBY.p9; }
        if (reset || died) { a.shield = 0; if (a.isP) { P.inv = { primary: null, side: V.WBY.p9 }; P.ammo = { side: { mag: 12, res: 36 } }; } else a.w = V.WBY.p9; if (reset) a.money = 800; }
        a.hp = 100; a.hasBomb = false; a.slowT = a.blindT = a.boostT = a.revealT = a.focusT = 0;
        if (a.isP) { P.x = sp[0]; P.z = sp[1]; P.y = 0; P.vx = P.vz = P.vy = 0; P.yaw = yaw; P.pitch = 0; P.alive = true; P.recP = P.recY = 0; P.reloadT = 0; P.dashT = 0; P.held = false; P.adsHold = P.adsTog = false; P.zoom = 1; $('dead').style.display = 'none'; }
      });
    });
    const atk = all.filter(a => C.isAtk(a)); const carrier = atk[Math.floor(Math.random() * atk.length)]; S.bomb = { state: 'carried', carrier, x: 0, z: 0 }; all.forEach(a => a.hasBomb = a === carrier); P.hasBomb = carrier === P;
    C.assignRoles(); bots.forEach(b => C.botBuy(b));
    P.cur = P.inv.primary ? 'primary' : 'side'; P.last = 'side'; P.equipT = 0; P.fire = V.Fire.newState(); P.reloadT = 0;
    S.phase = 'buy'; S.phaseT = S.BUY_T; S.roundStart = S.T; C.updateHP(); C.updateSlots(); C.updateAbil();
    if (V.Net && V.Net.host) V.Net.roundStart();
    C.banner('RODADA ' + S.round, C.isAtk(P) ? 'Você ATACA — plante a spike no site A ou B' : 'Você DEFENDE — impeça o plant da spike', 2800); if (C.openBuy) C.openBuy();
  };
  function goLive() { S.phase = 'live'; S.phaseT = S.LIVE_T; if (C.closeBuy) C.closeBuy(true); C.banner('VALENDO!', '', 1200); C.tone(600, 900, .3, .3, 'square'); }
  C.skipBuy = () => { if (S.phase === 'buy') S.phaseT = 0; };
  function endRound(win, why) {
    if (S.phase !== 'live') return; S.phase = 'post'; S.phaseT = 5.5; S.planting = S.defusing = false; S.prog = 0; const lose = win === 'me' ? 'enemy' : 'me';
    S.sc[win]++; S.loss[win] = 0; S.loss[lose] = Math.min(3, S.loss[lose] + 1); const lb = 1900 + 500 * (S.loss[lose] - 1);
    C.actors().forEach(a => { a.money = Math.min(9000, (a.money || 0) + (a.team === win ? 3000 : lb)); }); C.updateAbil();
    const over = S.sc[win] >= S.WIN; S.over = over;
    C.banner(win === 'me' ? 'ROUND VENCIDO' : 'ROUND PERDIDO', why + ` · ${S.sc.me} x ${S.sc.enemy}`, 4800);
    if (over && V.Net && V.Net.host) V.Net.over(win === 'me');
    if (over && C.showOver) setTimeout(() => C.showOver(win === 'me'), 2500);
  }
  function checkEnd() {
    const all = C.actors(), atk = all.filter(C.isAtk), def = all.filter(a => !C.isAtk(a)), b = S.bomb;
    if (b.state === 'exploded') return endRound(atkTeam(), 'Spike explodiu');
    if (b.state === 'defused') return endRound(defTeam(), 'Spike desarmada');
    if (!def.some(a => a.alive)) return endRound(atkTeam(), 'Defensores eliminados');
    if (!atk.some(a => a.alive) && b.state !== 'planted') return endRound(defTeam(), 'Atacantes eliminados');
    if (S.phaseT <= 0 && b.state !== 'planted') return endRound(defTeam(), 'Tempo esgotado');
  }
  const inSite = () => { for (const k in MAP.sites) { const s = MAP.sites[k]; if (P.x > s.x0 && P.x < s.x1 && P.z > s.z0 && P.z < s.z1) return k; } return null; };
  function interact(dt) {
    const b = S.bomb; let label = '', prog = 0;
    if (P.alive) {
      const dB = Math.hypot(P.x - b.x, P.z - b.z), still = P.speed < .6 && P.onGround && !C.inFire(P), f = P.focusT > 0 ? 2 : 1;
      if (b.state === 'dropped' && C.isAtk(P) && dB < 1.6) C.pickupBomb(P);
      if (b.state === 'carried' && b.carrier === P && P.cur === 'bomb' && P.held) {
        if (inSite() && still) { S.planting = true; S.prog += dt * f / 4; label = 'PLANTANDO'; if (S.prog >= 1) C.plantBomb(P); }
        else { S.planting = false; S.prog = 0; if (!inSite()) label = 'Vá até um site (A ou B)'; else label = 'Fique parado'; prog = -1; }
      } else if (!C.isAtk(P) && b.state === 'planted' && keys.KeyG && dB < 2.2 && still) { S.defusing = true; S.prog += dt * f / 7; label = 'DESARMANDO'; if (S.prog >= 1) C.defuseBomb(P); }
      else { S.planting = S.defusing = false; S.prog = 0; }
      if (!C.isAtk(P) && b.state === 'planted' && dB < 2.2 && !S.defusing) label = 'Segure G para desarmar';
    }
    const bar = $('prog'); if (label) { bar.style.display = 'block'; $('progl').textContent = label; $('progf').style.width = (prog < 0 ? 0 : S.prog * 100) + '%'; } else bar.style.display = 'none';
  }
  const keys = C.keys;
  C.rulesStep = function (dt) {
    if (S.mode !== 'play') return;
    if (S.phase === 'buy') { S.phaseT -= dt; if (S.phaseT <= 0) goLive(); }
    else if (S.phase === 'live') {
      if (S.bomb.state === 'planted') { S.bomb.t -= dt; S.beep = (S.beep || 0) - dt; if (S.beep <= 0) { S.beep = Math.max(.12, S.bomb.t / 45 * .9); C.tone(1500, 1500, .06, .15, 'square'); } if (S.bomb.t <= 0) explode(); } else S.phaseT -= dt;
      interact(dt); checkEnd();
    } else if (S.phase === 'post') { S.phaseT -= dt; if (S.phaseT <= 0 && !S.over) C.nextRound(); }
    const led = bombMesh.userData.led; led.visible = S.bomb.state !== 'planted' || Math.floor(S.T * (S.bomb.state === 'planted' ? 3 + (45 - S.bomb.t) / 6 : 1)) % 2 === 0;
    // HUD
    const all = C.actors(), alive = t => all.filter(a => a.team === t && a.alive).length;
    $('rinfo').textContent = `RODADA ${S.round} · ${C.isAtk(P) ? 'ATAQUE' : 'DEFESA'}`; $('rscore').innerHTML = `<b style="color:#4aa8ff">${S.sc.me}</b> : <b style="color:#ff4655">${S.sc.enemy}</b>`;
    $('rtimer').textContent = S.phase === 'buy' ? 'COMPRA ' + fmt(S.phaseT) : S.bomb.state === 'planted' ? 'SPIKE ' + fmt(S.bomb.t) : fmt(S.phaseT); $('rtimer').style.color = S.bomb.state === 'planted' ? '#ff4655' : '#ece8e1';
    $('alive').innerHTML = `<span style="color:#4aa8ff">${alive('me')}</span> vs <span style="color:#ff4655">${alive('enemy')}</span>`;
    if (!P.alive) $('respawn').textContent = '';
  };
})(window.VAL);
