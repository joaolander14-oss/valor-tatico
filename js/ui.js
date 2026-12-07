// Interface: menu de agentes, arsenal (loadout 15/50), compra, entrada, laço principal e testes.
(function (V) {
  const C = V.C, P = C.P, S = C.S, $ = C.$, D2R = C.D2R, clamp = C.clamp, bots = C.bots, keys = C.keys, W = V.WEAPONS;
  const LOAD_MAX = 15;
  S.loadout = (function () { try { const l = JSON.parse(localStorage.vtLoad || 'null'); if (Array.isArray(l) && l.length && l.every(id => V.WBY[id])) return l.slice(0, LOAD_MAX); } catch (e) { } return V.DEFAULT_LOADOUT.slice(); })();
  const saveLoad = () => localStorage.vtLoad = JSON.stringify(S.loadout);

  // ---------- menu / agentes ----------
  let pvAgent = null;
  function setAgent(i) {
    S.agent = (i + V.AGENTS.length) % V.AGENTS.length; const d = V.AGENTS[S.agent];
    if (pvAgent) C.pvScene.remove(pvAgent); pvAgent = V.makeAgent(d, 0x4aa8ff); pvAgent.position.set(1.0, 0, 0); V.poseAgent(pvAgent, 0, 0, 0, 0); C.pvScene.add(pvAgent);
    $('an').textContent = d.name; $('ar').textContent = d.role; $('ad').textContent = d.desc;
    const stat = (l, v, max) => `<div class="st"><span>${l}</span><div><i style="width:${clamp(v / max, 0, 1) * 100}%"></i></div></div>`;
    $('stats').innerHTML = stat(`Altura ${(1.77 * d.h).toFixed(2)} m`, d.h, 1.15) + stat('Ombros', d.sw, 1.35) + stat('Volume corporal', d.b, 1.45) + stat('Quadril', d.hw, 1.25);
    $('abl').innerHTML = V.ABIL[d.id].map((a, k) => `<div class="al${a.ult ? ' ult' : ''}"><b>${['C', 'Q', 'E'][k]}</b><div><strong>${a.name}</strong>${a.ult ? ' <em>SUPREMA</em>' : ` <em>${a.charges} carga${a.charges > 1 ? 's' : ''}</em>`}<br><small>${a.desc}</small></div></div>`).join('');
    C.pvCam.position.set(0.5, 1.2, 6.2); C.pvCam.lookAt(1.0, 0.95, 0);
    $('roster').innerHTML = V.AGENTS.map((a, k) => `<button data-i="${k}" title="${a.name} · ${a.role}" class="${k === S.agent ? 'on' : ''}" style="--c:#${a.accent.toString(16).padStart(6, '0')}">${a.name.slice(0, 2)}</button>`).join('');
  }
  $('roster').onclick = e => { const b = e.target.closest('button'); if (b) setAgent(+b.dataset.i); };

  // ---------- dificuldade ----------
  S.diff = localStorage.vtDiff || 'normal'; if (!C.DIFF[S.diff]) S.diff = 'normal';
  function renderDiff() { $('diff').innerHTML = Object.keys(C.DIFF).map(k => `<button data-d="${k}" class="${k === S.diff ? 'on' : ''}">${C.DIFF[k].name}</button>`).join(''); }
  $('diff').onclick = e => { const d = e.target.dataset.d; if (d) { S.diff = d; localStorage.vtDiff = d; renderDiff(); } };

  // ---------- arsenal (loadout) ----------
  let loTab = 'all';
  const CL = ['all', 'pistol', 'smg', 'shotgun', 'rifle', 'dmr', 'sniper', 'lmg'];
  function renderLoadout() {
    $('lotabs').innerHTML = CL.map(c => `<button class="tab${c === loTab ? ' on' : ''}" data-t="${c}">${c === 'all' ? 'TODAS' : V.CLASSES[c].name.toUpperCase()}</button>`).join('');
    $('locnt').textContent = `${S.loadout.length} / ${LOAD_MAX}`; $('locnt').style.color = S.loadout.length === LOAD_MAX ? '#3dffe0' : '#ff9a2e';
    $('logrid').innerHTML = W.filter(w => loTab === 'all' || w.klass === loTab).map(w => {
      const on = S.loadout.includes(w.id); return `<div class="wc${on ? ' on' : ''}" data-id="${w.id}"><b>${w.name}</b><small>${w.cls}</small><span>Dano ${w.dmg[1]}${w.pellets > 1 ? '×' + w.pellets : ''} · ${w.rate}/s · ${w.mag} tiros</span><i>$${w.price}</i></div>`;
    }).join('');
  }
  $('lotabs').onclick = e => { const t = e.target.dataset.t; if (t) { loTab = t; renderLoadout(); } };
  $('logrid').onclick = e => {
    const c = e.target.closest('.wc'); if (!c) return; const id = c.dataset.id, k = S.loadout.indexOf(id);
    if (k >= 0) S.loadout.splice(k, 1); else if (S.loadout.length < LOAD_MAX) S.loadout.push(id); else { $('lohint').textContent = 'Limite de 15 armas — remova uma antes.'; setTimeout(() => $('lohint').textContent = '', 1800); }
    renderLoadout();
  };
  $('lodef').onclick = () => { S.loadout = V.DEFAULT_LOADOUT.slice(); renderLoadout(); };
  $('loclr').onclick = () => { S.loadout = []; renderLoadout(); };
  $('lorand').onclick = () => { const ids = W.map(w => w.id).sort(() => Math.random() - .5); S.loadout = ids.slice(0, LOAD_MAX); renderLoadout(); };

  // ---------- skins ----------
  let skTab = 'all', skW = V.WEAPONS[0].id, skR = null;
  const skCol = k => '#' + (k.glow > 0 ? k.glow : 0xff4040).toString(16).padStart(6, '0'), skBody = k => '#' + k.body.toString(16).padStart(6, '0');
  function skPrev() {
    if (!skR) { skR = new THREE.WebGLRenderer({ canvas: $('skcv'), antialias: true, alpha: true }); skR.setSize(520, 260, false); skR.setClearColor(0, 0); skR.scene = new THREE.Scene(); skR.cam = new THREE.PerspectiveCamera(32, 2, .05, 20); skR.cam.position.set(0, .12, 1.7); skR.cam.lookAt(0, 0, -.1);
      skR.scene.add(new THREE.AmbientLight(0xffffff, .7)); const dl = new THREE.DirectionalLight(0xffffff, 1.1); dl.position.set(1, 2, 2); skR.scene.add(dl); const dl2 = new THREE.DirectionalLight(0x6ab0ff, .6); dl2.position.set(-2, 0, -1); skR.scene.add(dl2); }
    if (skR.g) skR.scene.remove(skR.g); const w = V.WBY[skW]; skR.g = V.buildGun(w); skR.g.rotation.y = -.6; skR.g.scale.multiplyScalar(1.5); skR.scene.add(skR.g); skRender(0);
  }
  function skRender(t) { if (!skR || !skR.g) return; skR.g.rotation.y = -.6 + Math.sin(t) * .5; const u = skR.g.userData; if (u.glowMats) { const pu = 1.5 + .45 * Math.sin(t * 3.2); u.glowMats.forEach(m => { if (m.emissiveIntensity !== undefined) m.emissiveIntensity = pu; if (u.rainbow) { m.color.setHSL((t * .25) % 1, .9, .55); if (m.emissive) m.emissive.copy(m.color); } }); } skR.render(skR.scene, skR.cam); }
  C.skRender = skRender;
  function skLoop(ts) { if ($('skn').style.display !== 'flex') return; skRender(ts / 1000); requestAnimationFrame(skLoop); }
  function renderSkins() {
    $('sktabs').innerHTML = CL.map(c => `<button class="tab${c === skTab ? ' on' : ''}" data-t="${c}">${c === 'all' ? 'TODAS' : V.CLASSES[c].name.toUpperCase()}</button>`).join('');
    $('skwl').innerHTML = W.filter(w => skTab === 'all' || w.klass === skTab).map(w => { const k = V.SKIN[V.skinOf(w.id)]; return `<div class="wc${w.id === skW ? ' on' : ''}" data-id="${w.id}"><b>${w.name}</b><small>${w.cls} · <em>${k.name}</em></small></div>`; }).join('');
    const cur = V.skinOf(skW); $('sksw').innerHTML = V.SKINS.map(k => `<div class="sw${k.id === cur ? ' on' : ''}" data-k="${k.id}"><i style="background:linear-gradient(90deg,${skBody(k)} 55%,${k.glow === -1 ? '#ff4040' : k.glow > 0 ? skCol(k) : '#38e8d8'} 55%);box-shadow:0 0 8px ${k.glow > 0 ? skCol(k) : '#38e8d8'}"></i>${k.name}</div>`).join('');
    $('skname').textContent = V.WBY[skW].name.toUpperCase(); $('skinfo').textContent = 'Skin: ' + V.SKIN[cur].name;
  }
  $('skopen').onclick = () => { $('skn').style.display = 'flex'; renderSkins(); skPrev(); requestAnimationFrame(skLoop); };
  $('skclose').onclick = () => { V.saveSkins(); $('skn').style.display = 'none'; };
  $('sktabs').onclick = e => { const t = e.target.dataset.t; if (t) { skTab = t; renderSkins(); } };
  $('skwl').onclick = e => { const c = e.target.closest('.wc'); if (c) { skW = c.dataset.id; renderSkins(); skPrev(); } };
  $('sksw').onclick = e => { const c = e.target.closest('.sw'); if (!c) return; V.skinMap[skW] = c.dataset.k; V.saveSkins(); renderSkins(); skPrev(); };
  $('skall').onclick = () => { const k = V.skinOf(skW); V.skinMap = Object.assign({}, { _all: k }); V.SKINS.length; V.saveSkins(); $('skhint').textContent = 'Skin aplicada em todas as armas'; setTimeout(() => $('skhint').textContent = '', 1800); renderSkins(); skPrev(); };
  $('skrst').onclick = () => { V.skinMap = {}; V.saveSkins(); renderSkins(); skPrev(); };
  $('loopen').onclick = () => { $('lo').style.display = 'flex'; renderLoadout(); };
  $('loclose').onclick = () => { if (!S.loadout.length) { S.loadout = V.DEFAULT_LOADOUT.slice(); } saveLoad(); $('lo').style.display = 'none'; $('loopen').textContent = `ARSENAL ${S.loadout.length}/${LOAD_MAX}`; };

  // ---------- compra ----------
  C.openBuy = function () { S.buyOpen = true; renderBuy(); $('buy').style.display = 'flex'; if (document.pointerLockElement) document.exitPointerLock(); };
  C.closeBuy = function (auto) { S.buyOpen = false; $('buy').style.display = 'none'; if (!auto && S.mode === 'play') { try { C.canvas.requestPointerLock(); } catch (e) { } } };
  C.renderBuy = renderBuy;
  function renderBuy() {
    $('bmoney').textContent = '$ ' + P.money; $('bt').textContent = 'FASE DE COMPRA · ' + Math.max(0, Math.ceil(S.phaseT)) + 's';
    const groups = {}; S.loadout.map(id => V.WBY[id]).forEach(w => (groups[w.klass] = groups[w.klass] || []).push(w));
    $('bgrid').innerHTML = CL.slice(1).filter(c => groups[c]).map(c => `<div class="bcol"><h4>${V.CLASSES[c].name}</h4>${groups[c].sort((a, b) => a.price - b.price).map(w => {
      const own = P.inv[w.slot] && P.inv[w.slot].id === w.id, no = P.money < w.price && !own;
      return `<div class="bw${own ? ' own' : ''}${no ? ' no' : ''}" data-id="${w.id}"><b>${w.name}</b><span>${w.dmg[1]}${w.pellets > 1 ? '×' + w.pellets : ''} · ${w.rate}/s</span><i>${own ? 'EQUIPADA' : '$' + w.price}</i></div>`;
    }).join('')}</div>`).join('') +
      `<div class="bcol"><h4>Escudo</h4><div class="bw${P.shield >= 25 ? ' own' : ''}" data-s="1"><b>Escudo leve</b><span>+25 de escudo</span><i>${P.shield >= 25 ? 'TEM' : '$400'}</i></div><div class="bw${P.shield >= 50 ? ' own' : ''}" data-s="2"><b>Escudo pesado</b><span>+50 de escudo</span><i>${P.shield >= 50 ? 'TEM' : '$1000'}</i></div></div>`;
  }
  // efeitos da compra: brilho no cartão, "-$" flutuante, faíscas, anel, contador de dinheiro, som e clarão 3D
  const KCOL = { pistol: 0x38e8d8, smg: 0x7dff7a, shotgun: 0xffa030, rifle: 0xff4655, sniper: 0xc07bff, dmr: 0xffe14a, lmg: 0xff7a3d, shield: 0x4aa8ff };
  const hex = n => '#' + n.toString(16).padStart(6, '0');
  C.buyFx = function (key, cost, rect, kind) {
    const col = KCOL[kind] || 0x38e8d8, ch = hex(col), card = key ? $('bgrid').querySelector(key) : null;
    if (card) { card.classList.remove('bought'); void card.offsetWidth; card.classList.add('bought'); card.style.setProperty('--bc', ch); }
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2, mk = (cls, x, y, css, txt) => { const d = document.createElement('div'); d.className = cls; d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.cssText += css || ''; if (txt) d.textContent = txt; document.body.appendChild(d); setTimeout(() => d.remove(), 1100); return d; };
    mk('bfloat', cx, rect.top, '--bc:' + ch, '-$' + cost); mk('bring', cx, cy, '--bc:' + ch);
    for (let i = 0; i < 18; i++) { const a = Math.random() * 6.283, r = 50 + Math.random() * 90; mk('bsp', cx, cy, `--bc:${ch};--dx:${Math.cos(a) * r}px;--dy:${Math.sin(a) * r - 30}px;animation-delay:${Math.random() * .05}s`); }
    const mn = $('bmoney'); mn.classList.remove('tick'); void mn.offsetWidth; mn.classList.add('tick');
    const mr = mn.getBoundingClientRect(); mk('bfloat money', mr.left + mr.width / 2, mr.bottom, '', '-$' + cost);
    C.sfxBuy && C.sfxBuy(kind === 'shield'); if (C.weaponFx) C.weaponFx(col);
  };
  C.sfxBuy = function (shield) { const t = C.tone; if (!t) return; t(1200, 1800, .07, .16, 'square'); setTimeout(() => t(1800, 2400, .09, .16, 'square'), 70); setTimeout(() => t(2400, 3200, .16, .14, 'triangle'), 150); if (shield) setTimeout(() => t(300, 600, .22, .18, 'sawtooth'), 40); else setTimeout(() => t(200, 90, .1, .22, 'square'), 20); };
  $('bgrid').onclick = e => {
    const c = e.target.closest('.bw'); if (!c) return; if (S.guest) { V.Net.buyReq(c); return; } const m0 = P.money, r = c.getBoundingClientRect(); let ok = false, key = null, kind = 'pistol';
    if (c.dataset.id) { const w = V.WBY[c.dataset.id]; ok = C.buyWeapon(w); key = `[data-id="${w.id}"]`; kind = w.klass; } else if (c.dataset.s) { ok = C.buyShield(+c.dataset.s); key = `[data-s="${c.dataset.s}"]`; kind = 'shield'; }
    renderBuy();
    if (ok) C.buyFx(key, m0 - P.money, r, kind); else { const n = key && $('bgrid').querySelector(key); if (n) { n.classList.add('deny'); setTimeout(() => n.classList.remove('deny'), 400); } if (C.tone) C.tone(160, 110, .12, .2, 'square'); }
  };
  $('bready').onclick = () => { C.closeBuy(false); };
  $('bskip').onclick = () => { C.skipBuy(); };

  // ---------- fluxo ----------
  function startGame() {
    C.audio(); if (!S.loadout.length) S.loadout = V.DEFAULT_LOADOUT.slice(); saveLoad(); S.mode = 'play'; S.paused = false; $('menu').style.display = 'none'; $('hud').style.display = 'block'; $('pause').style.display = 'none'; $('over').style.display = 'none';
    for (const k in keys) keys[k] = false; C.startMatch();
  }
  C.showOver = function (won) { $('overt').textContent = won ? 'VITÓRIA' : 'DERROTA'; $('overt').style.color = won ? '#3dffe0' : '#ff4655'; $('overs').textContent = `Placar final ${S.sc.me} x ${S.sc.enemy} · ${S.kills} abates · ${S.deaths} mortes`; $('over').style.display = 'flex'; if (document.pointerLockElement) document.exitPointerLock(); };
  function toMenu() { if (V.Net.on) { location.reload(); return; } S.mode = 'menu'; S.paused = false; $('menu').style.display = 'flex'; $('hud').style.display = 'none'; $('pause').style.display = 'none'; $('dead').style.display = 'none'; $('buy').style.display = 'none'; $('over').style.display = 'none'; S.buyOpen = false; if (document.pointerLockElement) document.exitPointerLock(); }
  function pause() { if (S.mode !== 'play' || S.buyOpen || S.over) return; S.paused = true; $('pause').style.display = 'flex'; P.held = false; P.adsHold = false; for (const k in keys) keys[k] = false; }
  $('prev').onclick = () => setAgent(S.agent - 1); $('next').onclick = () => setAgent(S.agent + 1); $('play').onclick = startGame; $('again').onclick = () => { if (V.Net.on) location.reload(); else startGame(); }; $('overmenu').onclick = toMenu;
  $('resume').onclick = () => { S.paused = false; $('pause').style.display = 'none'; try { C.canvas.requestPointerLock(); } catch (e) { } };
  $('tomenu').onclick = toMenu;
  const sS = $('sens'), sF = $('fovr'); sS.value = S.sens; sF.value = S.hfov; $('sensv').textContent = S.sens.toFixed(3); $('fovv').textContent = S.hfov;
  sS.oninput = () => { S.sens = +sS.value; $('sensv').textContent = S.sens.toFixed(3); localStorage.vtSens = S.sens; };
  sF.oninput = () => { S.hfov = +sF.value; $('fovv').textContent = S.hfov; localStorage.vtFov = S.hfov; C.resize(); };

  // ---------- entrada ----------
  addEventListener('keydown', e => {
    if (e.repeat) return; keys[e.code] = true; if (S.mode !== 'play' || S.paused) return;
    if (e.code === 'KeyB') { if (S.phase === 'buy') { S.buyOpen ? C.closeBuy(false) : C.openBuy(); } else C.toast('Compra só na fase de compra'); return; }
    if (S.buyOpen) return;
    if (e.code === 'Digit1') C.selectWeapon('primary'); if (e.code === 'Digit2') C.selectWeapon('side'); if (e.code === 'Digit3') C.selectWeapon('bomb');
    if (e.code === 'KeyR') C.startReload(); if (e.code === 'KeyX') C.selectWeapon(P.last);
    if (e.code === 'KeyC') C.useAbility(0); if (e.code === 'KeyQ') C.useAbility(1); if (e.code === 'KeyE') C.useAbility(2);
    if (e.code === 'KeyF' && P.alive && C.curW() && P.reloadT <= 0) P.adsTog = !P.adsTog;   // F: mira (liga/desliga)
    if (e.code === 'Space') e.preventDefault();
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('mousedown', e => {
    C.audio(); if (S.mode !== 'play' || S.paused || S.buyOpen || S.over) return; if (e.target.closest && e.target.closest('.overlay,#buy,#lo')) return;
    if (!document.pointerLockElement) { try { C.canvas.requestPointerLock(); } catch (er) { } }
    if (!P.alive) return; if (e.button === 0) { P.held = true; P.semi = 0.2; } if (e.button === 2 && C.curW() && P.reloadT <= 0) P.adsHold = true;   // botão direito: mira (segurar)
  });
  addEventListener('mouseup', e => { if (e.button === 0) P.held = false; if (e.button === 2) P.adsHold = false; });
  addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('wheel', e => { if (S.mode !== 'play' || S.buyOpen) return; const order = ['primary', 'side', 'bomb'].filter(s => s === 'bomb' ? P.hasBomb : P.inv[s]); const i = order.indexOf(P.cur); C.selectWeapon(order[(i + (e.deltaY > 0 ? 1 : -1) + order.length) % order.length]); });
  addEventListener('mousemove', e => {
    if (S.mode !== 'play' || !P.alive || S.paused || document.pointerLockElement !== C.canvas) return;
    const k = S.sens * D2R * C.lookScale(); P.yaw -= e.movementX * k; P.pitch = clamp(P.pitch - e.movementY * k, -89 * D2R, 89 * D2R);
  });
  document.addEventListener('pointerlockchange', () => { if (S.mode === 'play' && !document.pointerLockElement) pause(); });

  // ---------- minimapa ----------
  const mm = $('mm').getContext('2d'), MS = 2.4;
  function drawMinimap() {
    const w = $('mm').width, h = $('mm').height; mm.clearRect(0, 0, w, h); mm.fillStyle = 'rgba(8,12,18,.7)'; mm.fillRect(0, 0, w, h);
    const X = x => (x + 33) * MS, Z = z => (z + 41) * MS; mm.fillStyle = '#566170'; for (const b of C.solids) mm.fillRect(X(b.x0), Z(b.z0), (b.x1 - b.x0) * MS, (b.z1 - b.z0) * MS);
    mm.font = 'bold 22px sans-serif'; mm.fillStyle = '#ffcf4a88'; mm.fillText('A', X(24) - 7, Z(-31) + 8); mm.fillStyle = '#4acfff88'; mm.fillText('B', X(-24) - 7, Z(-31) + 8);
    for (const z of C.zones) if (z.type === 'smoke') { mm.fillStyle = 'rgba(210,215,225,.6)'; mm.beginPath(); mm.arc(X(z.x), Z(z.z), z.r * MS, 0, 7); mm.fill(); }
    const bb = S.bomb; if (bb && (bb.state === 'planted' || bb.state === 'dropped')) { mm.fillStyle = bb.state === 'planted' ? '#ff4655' : '#ffcf4a'; mm.fillRect(X(bb.x) - 4, Z(bb.z) - 4, 8, 8); }
    const ex = C.eyePos(new THREE.Vector3());
    bots.forEach(b => {
      if (!b.alive) return; if (b.team === 'me') { mm.fillStyle = '#4aa8ff'; mm.beginPath(); mm.arc(X(b.x), Z(b.z), 3.5, 0, 7); mm.fill(); return; }
      const vis = b.revealT > 0 || C.los(ex.x, ex.y, ex.z, b.x, b.y + 1.4, b.z); if (vis) { mm.fillStyle = '#ff4655'; mm.beginPath(); mm.arc(X(b.x), Z(b.z), 4, 0, 7); mm.fill(); }
    });
    mm.save(); mm.translate(X(P.x), Z(P.z)); mm.rotate(-P.yaw); mm.fillStyle = 'rgba(80,200,255,.18)'; mm.beginPath(); mm.moveTo(0, 0); mm.arc(0, 0, 40, -Math.PI / 2 - .8, -Math.PI / 2 + .8); mm.fill(); mm.fillStyle = '#9fe8ff'; mm.beginPath(); mm.moveTo(0, -6); mm.lineTo(5, 5); mm.lineTo(-5, 5); mm.fill(); mm.restore();
  }

  // ---------- laço ----------
  let pvRot = 0;
  function stepGame(dt) {
    dt = Math.min(dt, 0.05); if (C.slowmo > 0) { C.slowmo -= dt; dt *= .35; }
    if (S.mode === 'play' && (!S.paused || V.Net.on)) {
      S.T += dt; C.stepPlayer(dt); if (S.guest) V.Net.guestStep(dt); else { bots.forEach(b => C.botStep(b, dt)); C.rulesStep(dt); if (V.Net.host) V.Net.hostTick(dt); } C.updateZones(dt); C.updateFx(dt); C.updateCamera(dt); C.updateCrosshair(); drawMinimap();
      $('flash').style.opacity = P.flashT > 0 ? Math.min(.6, P.flashT * 1.5) : 0; $('blind').style.opacity = clamp(P.blindT, 0, 1);
      if (S.buyOpen) { $('bt').textContent = 'FASE DE COMPRA · ' + Math.max(0, Math.ceil(S.phaseT)) + 's'; }
      $('respawn').textContent = P.alive ? '' : (S.phase === 'post' ? 'Próximo round em instantes' : 'Aguarde o fim do round'); $('dead').style.display = P.alive ? 'none' : 'flex';
    } else if (S.mode === 'menu') { S.T += dt; pvRot += dt * .6; if (pvAgent) pvAgent.rotation.y = pvRot; }
  }
  let lastT = performance.now();
  function loop(t) { requestAnimationFrame(loop); const dt = (t - lastT) / 1000; lastT = t; stepGame(dt); C.renderFrame(); }

  // ---------- testes (console: VAL.selfTest(), VAL.simRounds(n)) ----------
  V.selfTest = function () {
    const out = {};
    out.counts = { weapons: W.length, agents: V.AGENTS.length, abilities: V.AGENTS.map(a => V.ABIL[a.id].length), ult: V.AGENTS.map(a => V.ABIL[a.id].filter(x => x.ult).length), loadout: S.loadout.length };
    out.dupIds = W.length - new Set(W.map(w => w.id)).size;
    out.ttkFlags = W.map(w => { const r = V.ttkTable([100]).find(x => x.w === w.id && x.zone === 'body'); return { w: w.id, ttk: r.ttk, shots: r.shots }; }).filter(x => x.ttk > 0.9);
    out.fire = [30, 60, 144].map(fps => { const st = V.Fire.newState(), w = V.WBY.vanguarda; let n = 0; for (let f = 0; f <= 10 * fps; f++) V.Fire.step(st, f / fps, true, 1e9, w.rate, true, () => n++); return { fps, shots: n, ok: Math.abs(n - w.rate * 10) <= 1 }; });
    const sx = P.x, sy = P.y, sz = P.z; let r = C.castShot(-31, 1.62, 0, -1, 0, 0, 100, 'me'); out.rayWall = { t: +r.t.toFixed(3), type: r.type, ok: r.type === 'wall' && Math.abs(r.t - 1) < .02 };
    const hv = C.hipV(), sv = P.zoom; P.zoom = V.WBY.vanguarda.zoom; const sc = C.lookScale(); P.zoom = sv; out.ads = { scale: +sc.toFixed(4), ok: Math.abs(sc - 1 / V.WBY.vanguarda.zoom) < 1e-6 };
    P.x = sx; P.y = sy; P.z = sz; out.diff = Object.keys(C.DIFF); out.pass = out.counts.weapons === 100 && out.counts.agents === 30 && out.counts.abilities.every(n => n === 3) && out.counts.ult.every(n => n === 1) && out.dupIds === 0 && out.fire.every(f => f.ok) && out.rayWall.ok && out.ads.ok; return out;
  };
  // simula rounds sem jogador ativo (para verificar fluxo da bomba)
  V.simRounds = function (n, maxSec) {
    if (S.mode !== 'play') { startGame(); } const log = []; let t = 0, lastRound = S.round; C.closeBuy(true); const start = S.round;
    while (t < (maxSec || 900) && S.round < start + n) { C.skipBuy(); V.G.step(0.05); t += 0.05; if (S.round !== lastRound) { log.push({ round: S.round - 1, sc: { ...S.sc }, bomb: S.bomb.state }); lastRound = S.round; } if (S.over) break; }
    return { simSeconds: +t.toFixed(0), round: S.round, sc: S.sc, over: S.over, log };
  };
  V.G = { S, P, C, bots, step: stepGame, render: C.renderFrame, start: startGame, setAgent };
  C.resize(); renderDiff(); setAgent(0); $('loopen').textContent = `ARSENAL ${S.loadout.length}/${LOAD_MAX}`; requestAnimationFrame(loop);
})(window.VAL);
