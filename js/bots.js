// Bots 5v5: dificuldade, mira natural (erro angular gaussiano), movimento com inércia, uso de habilidades.
(function (V) {
  const C = V.C, P = C.P, S = C.S, D2R = C.D2R, clamp = C.clamp, rnd = C.rnd, wrapA = C.wrapA, bots = C.bots, MAP = C.MAP;
  const COL = { me: 0x4aa8ff, enemy: 0xff4655 };
  // sigma = erro de mira (graus, 1 desvio-padrão); turn = velocidade máx. de giro (rad/s)
  C.DIFF = {
    facil: { name: 'Fácil', react: [.7, 1.1], sigma: 3.6, turn: 4, dmg: .7, sight: 40, abil: .25, burst: .8 },
    normal: { name: 'Normal', react: [.4, .65], sigma: 2.1, turn: 7, dmg: 1, sight: 55, abil: .55, burst: 1 },
    dificil: { name: 'Difícil', react: [.25, .4], sigma: 1.3, turn: 11, dmg: 1.1, sight: 62, abil: .8, burst: 1.1 },
    elite: { name: 'Elite', react: [.15, .27], sigma: .7, turn: 16, dmg: 1.2, sight: 70, abil: 1, burst: 1.2 },
  };
  const diffOf = b => b.team === 'me' ? C.DIFF.normal : (C.DIFF[S.diff] || C.DIFF.normal);
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2;   // ~N(0,1)

  C.makeBots = function () {
    while (bots.length) { const b = bots.pop(); C.scene.remove(b.root); if (b.marker) C.scene.remove(b.marker); }
    const used = new Set([S.agent]), pick = () => { let i; do { i = Math.floor(Math.random() * V.AGENTS.length); } while (used.has(i) && used.size < V.AGENTS.length); used.add(i); return i; };
    ['me', 'me', 'me', 'me', 'enemy', 'enemy', 'enemy', 'enemy', 'enemy'].forEach((team, n) => { const ai = pick(); bots.push(C.mkBot(team, ai, n)); });
  };
  C.mkBot = function (team, ai, n) {
    const def = V.AGENTS[ai], root = V.makeAgent(def, COL[team]); C.scene.add(root);
    const b = { isP: false, team, ai, def, root, x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, hp: 100, shield: 0, alive: true, state: 'nav', react: 0, cool: 0, burst: 0, pause: 0, walkT: Math.random() * 6, deathT: 0, flinch: 0, strafe: 1, strafeT: 0, lostT: 0, stuck: 0, alertT: 0,
      aim: 0, speed: 0, cr: 0, crT: 0, senseT: Math.random() * .1, money: 800, slowT: 0, blindT: 0, boostT: 0, boostK: 1, fireK: 1, revealT: 0, focusT: 0, tgt: null, vis: null, plantP: 0, defP: 0, route: [], ri: 0, hold: null, w: V.WBY.p9, diedAt: 0, deathPos: [0, 0], hasBomb: false, idx: n,
      focus: 0, still: 0, moveT: 0, lastSeen: null, searchT: 0, dashT: 0, dx: 0, dz: 0, rushTo: null, rushUntil: 0, hitFlash: 0, seenAt: 0, glance: 0 };
    C.initBotAbil(b); return b;
  };
  // jogador humano remoto (online): posição vem da rede, sem IA
  C.remoteStep = function (b, dt) {
    const n = b.net; if (n) { const k = Math.min(1, dt * 14); b.x += (n.x - b.x) * k; b.z += (n.z - b.z) * k; b.y += (n.y - b.y) * k; b.yaw += wrapA(n.yaw - b.yaw) * k; b.speed = n.sp; b.cr = n.cr; b.aim = n.aim ? 1 : 0; }
    b.walkT += dt * (3 + b.speed * 4 * 1.7); b.root.rotation.x = 0; b.root.position.set(b.x, b.y, b.z); b.root.rotation.y = b.yaw; V.poseAgent(b.root, b.walkT, b.speed, b.aim, b.cr);
    b.vx = b.vz = 0; if (b.marker) b.marker.visible = b.revealT > 0;
  };
  C.botGiveDefault = b => { b.w = V.WBY.p9; };
  const byClass = (arr, k) => arr.filter(w => w.klass === k);
  C.botBuy = function (b) {
    if (b.remote) return;
    const all = V.WEAPONS; let m = b.money, w = b.w;
    const pick = list => { const ok = list.filter(x => x.price <= m - 400 && x.price > 0); return ok.length ? ok[Math.floor(Math.random() * ok.length)] : null; };
    if (!b.alive || b.w.slot === 'side' || b.w.price < 1000) {
      if (m >= 3900) w = pick(all.filter(x => ['rifle', 'sniper', 'lmg'].includes(x.klass) && x.price >= 2300)) || w;
      else if (m >= 2600) w = pick(all.filter(x => ['rifle', 'dmr', 'shotgun'].includes(x.klass))) || w;
      else if (m >= 1500) w = pick(all.filter(x => ['smg', 'shotgun'].includes(x.klass))) || w;
      else if (m >= 700) w = pick(byClass(all, 'pistol')) || w;
    }
    if (w !== b.w) { m -= w.price; b.w = w; }
    if (m >= 1400 && b.shield < 50 && Math.random() < .7) { m -= 1000; b.shield = 50; } else if (m >= 800 && b.shield < 25 && Math.random() < .7) { m -= 400; b.shield = 25; }
    b.money = m;
  };
  C.placeBot = function (b, x, z, yaw) {
    b.x = x; b.z = z; b.y = 0; b.yaw = yaw; b.vx = b.vz = 0; b.root.position.set(x, 0, z); b.root.rotation.set(0, yaw, 0); b.root.userData.dead = false; b.root.visible = true; b.alive = true; b.hp = 100; b.state = 'nav'; b.tgt = null; b.vis = null;
    b.plantP = b.defP = 0; b.stuck = 0; b.deathT = 0; b.flinch = 0; b.blindT = b.slowT = b.boostT = b.revealT = 0; b.cool = 0; b.pause = 0; b.burst = 0; b.cr = 0; b.focus = 0; b.still = 0; b.lastSeen = null; b.rushTo = null; b.dashT = 0; b.lastCast = -9;
  };

  // ---- navegação: grade 1 m + A* + suavização (string pulling) ----
  const NX = 64, NZ = 80, OX = -32, OZ = -40; let blocked = null;
  C.buildNav = function () {
    blocked = new Uint8Array(NX * NZ); const R = .52;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const x = OX + i + .5, z = OZ + j + .5;
      for (const s of MAP.solids) { if (s.y1 > .4 && s.y0 < 1.4 && x > s.x0 - R && x < s.x1 + R && z > s.z0 - R && z < s.z1 + R) { blocked[j * NX + i] = 1; break; } }
    }
  };
  const cellOf = (x, z) => [clamp(Math.floor(x - OX), 0, NX - 1), clamp(Math.floor(z - OZ), 0, NZ - 1)];
  const isB = (x, z) => { const c = cellOf(x, z); return blocked[c[1] * NX + c[0]] === 1; };
  function clearLine(x0, z0, x1, z1) { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / .4); for (let k = 1; k < n; k++) { const t = k / n; if (isB(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)) return false; } return true; }
  function freeCell(x, z) { const c = cellOf(x, z); if (!blocked[c[1] * NX + c[0]]) return c; for (let r = 1; r < 8; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const i = c[0] + di, j = c[1] + dj; if (i >= 0 && j >= 0 && i < NX && j < NZ && !blocked[j * NX + i]) return [i, j]; } return c; }
  C.findPath = function (x0, z0, x1, z1) {
    if (!blocked) C.buildNav();
    if (clearLine(x0, z0, x1, z1)) return [[x1, z1]];
    const s = freeCell(x0, z0), g = freeCell(x1, z1), N = NX * NZ, gs = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const open = [], push = (id, f) => { open.push([f, id]); let k = open.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (open[p][0] <= open[k][0]) break; const t = open[p]; open[p] = open[k]; open[k] = t; k = p; } };
    const pop = () => { const top = open[0], last = open.pop(); if (open.length) { open[0] = last; let k = 0; for (;;) { let l = 2 * k + 1, r = l + 1, m = k; if (l < open.length && open[l][0] < open[m][0]) m = l; if (r < open.length && open[r][0] < open[m][0]) m = r; if (m === k) break; const t = open[m]; open[m] = open[k]; open[k] = t; k = m; } } return top; };
    const sid = s[1] * NX + s[0], gid = g[1] * NX + g[0]; gs[sid] = 0; push(sid, 0);
    const h = (i, j) => { const dx = Math.abs(i - g[0]), dz = Math.abs(j - g[1]); return Math.max(dx, dz) + .414 * Math.min(dx, dz); };
    while (open.length) {
      const id = pop()[1]; if (closed[id]) continue; closed[id] = 1; if (id === gid) break;
      const ci = id % NX, cj = (id / NX) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= NX || j >= NZ) continue; const nid = j * NX + i; if (blocked[nid] || closed[nid]) continue;
        if (di && dj && (blocked[cj * NX + i] || blocked[j * NX + ci])) continue;
        const ng = gs[id] + (di && dj ? 1.414 : 1); if (ng < gs[nid]) { gs[nid] = ng; from[nid] = id; push(nid, ng + h(i, j)); }
      }
    }
    if (from[gid] < 0 && sid !== gid) return [[x1, z1]];
    const cells = []; for (let id = gid; id !== -1; id = from[id]) cells.push([OX + (id % NX) + .5, OZ + ((id / NX) | 0) + .5]); cells.reverse();
    const pts = [[x0, z0]].concat(cells.slice(1)); pts.push([x1, z1]);
    const out = []; let a = 0;
    while (a < pts.length - 1) { let bI = a + 1; for (let k = pts.length - 1; k > a + 1; k--) if (clearLine(pts[a][0], pts[a][1], pts[k][0], pts[k][1])) { bI = k; break; } out.push(pts[bI]); a = bI; }
    return out;
  };
  function nextPoint(b, gx, gz) {
    if (!b.path || !b.pg || Math.hypot(b.pg[0] - gx, b.pg[1] - gz) > 2.5 || S.T > b.pathT) { b.path = C.findPath(b.x, b.z, gx, gz); b.pg = [gx, gz]; b.pathT = S.T + .8; }
    while (b.path.length > 1 && Math.hypot(b.path[0][0] - b.x, b.path[0][1] - b.z) < 1.1) b.path.shift();
    return b.path[0] || [gx, gz];
  }
  const sideAtk = b => C.isAtk(b);
  function goalFor(b) {
    const bomb = S.bomb; if (!bomb) return null;
    if (sideAtk(b)) {
      if (bomb.state === 'dropped') { const a = bots.filter(o => o.alive && sideAtk(o) && o.team === b.team).sort((p, q) => Math.hypot(p.x - bomb.x, p.z - bomb.z) - Math.hypot(q.x - bomb.x, q.z - bomb.z))[0]; if (a === b) return { p: [bomb.x, bomb.z], pickup: true }; }
      if (bomb.state === 'carried' && bomb.carrier === b) { const s = MAP.sites[S.plan.site]; return { p: s.plant, plant: true, route: true }; }
      if (bomb.state === 'planted') return { p: b.hold || [bomb.x, bomb.z] };
      return { p: b.hold || MAP.sites[S.plan.site].plant, route: true };
    }
    if (bomb.state === 'planted') return { p: [bomb.x, bomb.z], defuse: true };
    return { p: b.hold || [0, -27], hold: true };
  }
  C.assignRoles = function () {
    const A = S.plan.site, site = MAP.sites[A], atk = bots.filter(b => sideAtk(b)), def = bots.filter(b => !sideAtk(b));
    atk.forEach((b, i) => { b.route = MAP.routeSets[A][[0, 1, 0, 2, 1][i % 5]].map(p => [p[0] + rnd(-1.2, 1.2), p[1] + rnd(-1, 1)]); b.ri = 0; b.hold = [site.plant[0] + [-3.5, 3.5, 0, 5][i % 4] * 0.9, site.plant[1] + [3, 3, 6, -2][i % 4] * 0.9]; b.hold[0] = clamp(b.hold[0], site.x0 + 1.5, site.x1 - 1.5); b.hold[1] = clamp(b.hold[1], site.z0 + 1.5, site.z1 - 1); });
    const spots = [MAP.holds.A[0], MAP.holds.A[1], MAP.holds.B[0], MAP.holds.B[1], MAP.holds.M[0], MAP.holds.A[2], MAP.holds.B[2]];
    def.forEach((b, i) => { b.hold = spots[i % spots.length]; b.route = []; b.ri = 0; });
    bots.forEach(b => { b.ult = (b.ult || 0) + 1; });
  };
  C.callout = function (team, x, z, from) {
    bots.forEach(o => { if (o !== from && o.alive && o.team === team && !o.tgt && Math.hypot(o.x - x, o.z - z) < 45 && !(o.hasBomb && S.bomb.state === 'carried')) { o.rushTo = [x, z]; o.rushUntil = S.T + 9; } });
  };

  // ---- tiro com erro angular real: acerta cabeça/corpo/perna conforme onde a mira cai ----
  function botShoot(b, e, dist, D) {
    const w = b.w, cr = e.cr || 0, ey = e.isP ? e.y + 1.62 - .45 * cr : e.y + 1.5 * e.def.h - .3 * cr, chest = ey - .38;                // centro do peito
    const moving = e.isP ? P.speed > 1.5 : (e.speed || 0) > .35, selfMove = Math.hypot(b.vx, b.vz) > .8;
    let sig = D.sigma * (moving ? 1.45 : 1) * (selfMove ? 1.9 : 1) * (1.7 - .8 * b.focus) * (cr > .5 ? .85 : 1) * (b.blindT > 0 ? 4 : 1) * (w.klass === 'sniper' ? .6 : 1) * (b.boostT > 0 ? 1 : 1);
    const n = w.pellets || 1; if (n > 1) sig = sig * 1.6 + 2.2; if (w.klass === 'lmg') sig *= 1.3;
    const bw = e.isP ? 1 : (e.root.userData.bw || 1); let dmg = 0, head = false, hx = e.x, hy = chest, hz = e.z, hit = false;
    for (let k = 0; k < n; k++) {
      const exd = gauss() * sig * D2R, eyd = gauss() * sig * D2R, lx = Math.tan(exd) * dist, ly = Math.tan(eyd) * dist, vy = ly + .3 * cr; let zone = -1;
      if (Math.abs(lx) < .15 && vy > .3 && vy < .58) zone = 0; else if (Math.abs(lx) < .3 * bw && vy > -.42 && vy <= .3) zone = 1; else if (Math.abs(lx) < .2 && vy > -.95 && vy <= -.42) zone = 2;
      if (zone >= 0) { dmg += V.dmgAt(w, zone, dist) * .5 * D.dmg; if (zone === 0) head = true; hit = true; hx = e.x + lx; hy = chest + ly; hz = e.z; }
      else if (k === 0) { hx = e.x + lx; hy = chest + ly; hz = e.z; }
    }
    const start = new THREE.Vector3(b.x - Math.sin(b.yaw) * .55, b.y + 1.35 * b.def.h, b.z - Math.cos(b.yaw) * .55), end = new THREE.Vector3(hx, hy, hz);
    const pan = P.alive ? clamp(Math.sin(wrapA(Math.atan2(-(b.x - P.x), -(b.z - P.z)) - P.yaw)) * .9, -1, 1) : 0, vol = clamp(1 - Math.hypot(b.x - P.x, b.z - P.z) / 70, .08, .7);
    if (V.Net && V.Net.host) V.Net.shot(b.idx + 1, start, end, w); C.shotSound(w, vol * .6, pan); C.addTracer(start, end, hit ? 0xff8a8a : 0xffd0a0); C.flashLight(start.x, start.y, start.z, 0xffc070, 2.2, .05); { const dd = Math.hypot(b.x - P.x, b.z - P.z); if (dd < 40) { const l = Math.hypot(end.x - start.x, end.y - start.y, end.z - start.z) || 1; C.muzzleFx(start.x, start.y, start.z, (end.x - start.x) / l, (end.y - start.y) / l, (end.z - start.z) / l, w, dd < 18); } }
    if (Math.hypot(b.x - P.x, b.z - P.z) < 24) C.eject(start.x, start.y - .1, start.z, Math.cos(b.yaw), -Math.sin(b.yaw));
    if (hit) { C.addImpact(end, { x: 0, y: .3, z: 0 }, true); C.damage(e, Math.round(dmg), b, w.name, head); }
    else if (e.isP && P.alive) { C.addImpact(end, { x: 0, y: 0, z: 0 }, false); if (dist < 40) C.tone(2200, 1200, .12, .08 * vol, 'sine', pan); }   // zunido de bala perdida
  }

  // ---- habilidades dos bots: decisão por situação ----
  function botAbil(b, dt) {
    if (!b.abil || S.phase !== 'live') return; b.abT -= dt; if (b.abT > 0 || b.blindT > 0) return; b.abT = .4 + Math.random() * .4;
    const D = diffOf(b); if (Math.random() > D.abil || S.T - b.lastCast < 3.2) return;
    const e = b.tgt && b.tgt.alive ? b.tgt : null, dist = e ? Math.hypot(e.x - b.x, e.z - b.z) : 0, bomb = S.bomb, atk = sideAtk(b), self = { x: b.x, y: 0, z: b.z };
    const allyEng = bots.some(o => o !== b && o.alive && o.team === b.team && o.tgt), dead = bots.some(o => !o.alive && o.team === b.team && o.diedAt > S.roundStart);
    const toward = (k) => e ? { x: b.x + (e.x - b.x) / dist * k, y: 0, z: b.z + (e.z - b.z) / dist * k } : self;
    for (let i = 0; i < 3; i++) {
      const a = b.abil[i], d = a.def; if (a.cd > 0 || (d.ult ? b.ult < d.cost : a.charges <= 0)) continue; let pt = null;
      switch (d.type) {
        case 'smoke': if (e && dist > 9 && (b.hp < 75 || Math.random() < .3)) pt = toward(Math.min(dist * .55, 12)); else if (atk && bomb.state === 'planted' && Math.hypot(bomb.x - b.x, bomb.z - b.z) < 12 && Math.random() < .3) pt = toward(7); break;
        case 'flash': if (e && dist > 5 && dist < 26 && !(e.blindT > 0) && b.state === 'engage') pt = { x: e.x, y: 1.6, z: e.z }; break;
        case 'wall': if (e && b.hp < 70 && dist > 4) pt = toward(3); break;
        case 'armor': if (e && b.shield < 30 && allyEng) pt = self; break;
        case 'heal': if (!e && b.hp < 65) pt = self; break;
        case 'focus': if (b.plantP > 0 || b.defP > 0) pt = self; break;
        case 'scan': if (!e && ((atk && bomb.state !== 'planted' && b.ri >= b.route.length - 1) || (!atk && bomb.state === 'planted'))) pt = self; break;
        case 'tag': if (e && !(e.revealT > 0)) pt = { x: e.x, y: C.eyeOf(e) - .3, z: e.z }; break;
        case 'slow': if (e && dist > 5 && dist < 22) pt = { x: e.x, y: 0, z: e.z }; break;
        case 'shock': if (e && dist < 18) pt = { x: e.x, y: 0, z: e.z }; break;
        case 'fire': if (e && !atk && dist > 5 && dist < 24) pt = { x: e.x, y: 0, z: e.z }; else if (atk && bomb.state === 'planted' && Math.hypot(bomb.x - b.x, bomb.z - b.z) < 14) pt = { x: bomb.x + rnd(-1.5, 1.5), y: 0, z: bomb.z + rnd(-1.5, 1.5) }; break;
        case 'trap': if (!e && b.speed < .2 && S.T - S.roundStart > 22) pt = toward(2.5); break;
        case 'turret': if (b.state === 'engage' || (b.speed < .2 && !e && S.T - S.roundStart > 22)) pt = e ? toward(2) : { x: b.x - Math.sin(b.yaw) * 2, y: 0, z: b.z - Math.cos(b.yaw) * 2 }; break;
        case 'dash': case 'jump': if (e && b.hp < 35 && dist > 5) pt = { x: e.x, y: 0, z: e.z }; break;
        case 'boost': if (e && allyEng) pt = self; break;
        case 'haste': if (e && dist < 28) pt = self; break;
        case 'selfheal': if (b.hp < 55 && !(e && dist < 6)) pt = self; break;
        case 'strike': if (e && dist > 8) pt = { x: e.x, y: 0, z: e.z }; break;
        case 'blind': if (e && dist < 20) pt = self; break;
        case 'revealAll': if (!e && S.T - S.roundStart > 40) pt = self; break;
        case 'revive': if (dead) pt = self; break;
        case 'megaArmor': if (e && (b.hp < 70 || allyEng)) pt = self; break;
      }
      if (pt) { b.aimPt = pt; if (C.castAbility(b, i)) { b.lastCast = S.T; return; } }
    }
  }

  C.botStep = function (b, dt) {
    b.slowT = Math.max(0, b.slowT - dt); b.blindT = Math.max(0, b.blindT - dt); b.boostT = Math.max(0, b.boostT - dt); b.revealT = Math.max(0, b.revealT - dt); b.focusT = Math.max(0, b.focusT - dt);
    C.updateBotFlash(b, dt);
    if (!b.alive) { b.deathT += dt; const k = Math.min(1, b.deathT / .45); b.root.rotation.x = -k * 1.5; b.root.position.y = -k * .05; V.poseAgent(b.root, 0, 0, 0, 0); if (b.marker) b.marker.visible = false; return; }
    if (b.remote) { C.remoteStep(b, dt); return; }
    b.root.rotation.x = 0;
    if (S.phase !== 'live' && S.phase !== 'post') { V.poseAgent(b.root, 0, 0, 0, 0); b.root.position.set(b.x, 0, b.z); b.root.rotation.y = b.yaw; return; }
    const D = diffOf(b);
    // ---- percepção (~0.12 s) ----
    b.senseT -= dt; b.alertT = Math.max(0, b.alertT - dt); b.flinch = Math.max(0, b.flinch - dt);
    if (b.senseT <= 0) {
      b.senseT = .12; let best = null, bd = 1e9; const ey = C.eyeOf(b);
      for (const e of C.actors()) {
        if (!e.alive || e.team === b.team) continue; const dx = e.x - b.x, dz = e.z - b.z, d = Math.hypot(dx, dz);
        if (b.blindT <= 0 && d < D.sight && d < bd && (Math.abs(wrapA(Math.atan2(-dx, -dz) - b.yaw)) < 1.15 || b.tgt === e || b.alertT > 0) && C.los(b.x, ey, b.z, e.x, C.eyeOf(e) - .25, e.z)) { best = e; bd = d; }
        else if (e.revealT > 0 && d < 50 && !b.tgt && S.T - (b.revCall || 0) > 3) { b.revCall = S.T; C.callout(b.team, e.x, e.z, null); }   // inimigo revelado: o time vai até ele
      }
      b.vis = best;
    }
    if (b.vis && !b.vis.alive) b.vis = null;
    let tvx = 0, tvz = 0, spd = 0, still = false; const bomb = S.bomb;
    if (b.vis) {
      if (b.tgt !== b.vis) { if (!b.tgt) { b.state = 'alert'; b.react = rnd(D.react[0], D.react[1]); b.focus = 0; C.callout(b.team, b.vis.x, b.vis.z, b); } else b.focus *= .3; b.tgt = b.vis; }
      b.lostT = 0; b.plantP = 0; b.defP = 0; b.lastSeen = [b.vis.x, b.vis.z]; b.searchT = 0;
    } else if (b.tgt) { b.lostT += dt; if (b.lostT > 1.2 || !b.tgt.alive) { if (b.tgt.alive && b.lastSeen) { b.state = 'search'; b.searchT = 5; } else b.state = 'nav'; b.tgt = null; } }
    let desiredYaw = null, lookRate = 6;
    if (b.tgt && b.blindT <= 0) {
      const e = b.tgt, dx = e.x - b.x, dz = e.z - b.z, dist = Math.hypot(dx, dz), want = Math.atan2(-dx, -dz);
      desiredYaw = want; lookRate = D.turn; b.aim = Math.min(1, b.aim + dt * 4);
      const diff = Math.abs(wrapA(want - b.yaw)); b.focus = diff < .06 && b.vis ? Math.min(1, b.focus + dt * .9) : Math.max(0, b.focus - dt * 1.5);
      if (b.state === 'alert') { b.react -= dt; still = true; if (b.react <= 0) b.state = 'engage'; }
      else {
        // ciclo: andar de lado (strafe) -> parar (counter-strafe) -> rajada -> repete
        if (b.still > 0) { b.still -= dt; still = true; } else { b.moveT -= dt; if (b.moveT <= 0) { b.moveT = rnd(.5, 1.0); b.strafe = Math.random() < .5 ? -b.strafe : b.strafe; b.still = rnd(.3, .6) * D.burst; b.crT = dist > 12 && Math.random() < .4 ? 1 : 0; } }
        if (!still) { tvx = Math.cos(want) * b.strafe; tvz = -Math.sin(want) * b.strafe; spd = dist > 26 ? 2.0 : 1.9; if (dist > 30) { tvx -= Math.sin(want) * .8; tvz -= Math.cos(want) * .8; } else if (dist < 5) { tvx += Math.sin(want) * .8; tvz += Math.cos(want) * .8; } }
        b.cool -= dt; const slow = Math.hypot(b.vx, b.vz) < .9;
        if (b.vis && slow && b.pause <= 0 && b.cool <= 0 && e.alive && diff < .35 && C.los(b.x, C.eyeOf(b), b.z, e.x, C.eyeOf(e) - .25, e.z)) {
          const w = b.w, iv = (w.auto ? 1 / Math.min(w.rate, 9) : Math.max(1 / w.rate, w.klass === 'sniper' ? 1.5 : .3)) / (b.boostT > 0 ? b.fireK : 1);
          botShoot(b, e, dist, D); b.cool = iv; b.burst++; if (w.auto && b.burst >= 3 + Math.floor(Math.random() * 3)) { b.burst = 0; b.pause = rnd(.35, .8); b.still = 0; b.moveT = 0; }
        }
        if (b.pause > 0) b.pause -= dt;
      }
    } else if (b.blindT > 0) { b.aim = Math.max(0, b.aim - dt * 3); still = true; }
    else {
      b.aim = Math.max(0, b.aim - dt * 3); b.crT = 0;
      let g = null;
      if (b.state === 'search' && b.lastSeen) { b.searchT -= dt; g = { p: b.lastSeen, search: true }; if (b.searchT <= 0 || Math.hypot(b.lastSeen[0] - b.x, b.lastSeen[1] - b.z) < 1.5) { b.state = 'nav'; b.lastSeen = null; g = null; } }
      if (!g) { g = goalFor(b); if (b.rushTo && S.T < b.rushUntil && !(g && (g.plant || g.defuse || g.pickup))) g = { p: b.rushTo, rush: true }; }
      if (g) {
        let tx = g.p[0], tz = g.p[1];
        if (g.route && b.route && b.ri < b.route.length) { const r = b.route[b.ri]; tx = r[0]; tz = r[1]; if (Math.hypot(r[0] - b.x, r[1] - b.z) < 1.8) b.ri++; }
        const dGoal = Math.hypot(g.p[0] - b.x, g.p[1] - b.z);
        if (g.pickup && dGoal < 1.2 && C.pickupBomb) C.pickupBomb(b);
        else if (g.plant && dGoal < 1.5 && b.ri >= b.route.length) { b.plantP += dt * (b.focusT > 0 ? 2 : 1) / 4; still = true; b.aim = 0; if (C.inFire(b)) b.plantP = 0; if (b.plantP >= 1 && C.plantBomb) { b.plantP = 0; C.plantBomb(b); } }
        else if (g.defuse && dGoal < 1.8) { b.defP += dt * (b.focusT > 0 ? 2 : 1) / 7; still = true; if (C.inFire(b)) b.defP = 0; if (b.defP >= 1 && C.defuseBomb) { b.defP = 0; C.defuseBomb(b); } }
        else if (dGoal < 1.3 && !g.plant && !g.pickup && !g.defuse) { still = true; b.glance -= dt; if (b.glance <= 0) { b.glance = rnd(1.2, 2.8); b.glYaw = (g.hold ? Math.PI : 0) + rnd(-1.0, 1.0); } desiredYaw = b.glYaw; lookRate = 2.2; if (g.rush || g.search) { b.rushTo = null; } }
        else {
          const np = nextPoint(b, tx, tz), wx = np[0] - b.x, wz = np[1] - b.z, wl = Math.hypot(wx, wz) || 1; tvx = wx / wl; tvz = wz / wl;
          const cautious = b.alertT > 0 || g.search || (bomb.state === 'planted' && !sideAtk(b) && dGoal < 14); spd = cautious ? 2.3 : 4.1; desiredYaw = Math.atan2(-tvx, -tvz) + (Math.sin(S.T * 1.3 + b.idx) * .25); lookRate = 6;
        }
        if (b.stuck > 1.2 && b.route && b.ri < b.route.length) { b.ri++; b.stuck = 0; }
      }
    }
    // ---- giro suave com velocidade máxima ----
    if (desiredYaw !== null) { const dlt = wrapA(desiredYaw - b.yaw), step = clamp(dlt * Math.min(1, dt * 10), -lookRate * dt, lookRate * dt); b.yaw += step; }
    // ---- movimento com inércia ----
    if (b.dashT > 0) { b.dashT -= dt; tvx = b.dx; tvz = b.dz; spd = 9; b.vx = b.dx * 9; b.vz = b.dz * 9; }
    const k = (b.slowT > 0 ? .45 : 1) * (b.boostT > 0 ? b.boostK : 1), l = Math.hypot(tvx, tvz) || 1, wantVx = still ? 0 : tvx / l * spd * k, wantVz = still ? 0 : tvz / l * spd * k;
    const acc = (still || spd === 0) ? 38 : 20, ax = wantVx - b.vx, az = wantVz - b.vz, am = Math.hypot(ax, az) || 1, st = Math.min(am, acc * dt); if (b.dashT <= 0) { b.vx += ax / am * st; b.vz += az / am * st; }
    const sp = Math.hypot(b.vx, b.vz);
    if (sp > .02) {
      C.collide(b.x + b.vx * dt, b.z + b.vz * dt, .38, 0, C._c); const moved = Math.hypot(C._c.x - b.x, C._c.z - b.z); b.stuck = (moved < sp * dt * .3 && spd > 0) ? b.stuck + dt : 0; b.x = C._c.x; b.z = C._c.z;
      if (b.stuck > 2.5) { b.stuck = 0; b.x += rnd(-1, 1); b.z += rnd(-1, 1); }
    }
    b.speed += (Math.min(1, sp / 4.1) - b.speed) * Math.min(1, dt * 8); b.walkT += dt * (3 + sp * 1.7);
    b.cr += ((b.crT && b.tgt ? 1 : 0) - b.cr) * Math.min(1, dt * 9);
    botAbil(b, dt);
    b.root.position.set(b.x, 0, b.z); b.root.rotation.set(-b.flinch * .8, b.yaw, 0); V.poseAgent(b.root, b.walkT, b.speed, b.aim, b.cr);
  };
})(window.VAL);
