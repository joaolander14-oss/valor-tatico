// Núcleo v2: renderer, raios, colisão, efeitos, dano, jogador (inventário, tiro, câmera, viewmodel).
(function (V) {
  const C = V.C = {};
  const $ = id => document.getElementById(id);
  const D2R = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
  const wrapA = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  Object.assign(C, { $, D2R, clamp, rnd, wrapA });

  // ---------- renderer / cenas ----------
  const canvas = $('c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.autoClear = false;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputEncoding = THREE.sRGBEncoding;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fc4e8); scene.fog = new THREE.Fog(0x9fc4e8, 60, 140);
  const camera = new THREE.PerspectiveCamera(75, 1, 0.05, 200); camera.rotation.order = 'YXZ'; scene.add(camera);
  const vmScene = new THREE.Scene(), vmCam = new THREE.PerspectiveCamera(58, 1, 0.01, 5);
  vmScene.add(new THREE.HemisphereLight(0xffffff, 0x556070, 1.1)); const vl = new THREE.DirectionalLight(0xffffff, 1.1); vl.position.set(1, 2, 1); vmScene.add(vl);
  const pvScene = new THREE.Scene(), pvCam = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
  pvScene.background = new THREE.Color(0x0d1117); pvScene.add(new THREE.HemisphereLight(0xbfd8ff, 0x202530, 1.0));
  const pl = new THREE.DirectionalLight(0xffffff, 1.4); pl.position.set(2, 4, 3); pvScene.add(pl);
  const rim = new THREE.DirectionalLight(0xff4655, 1.2); rim.position.set(-3, 2, -3); pvScene.add(rim);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.08, 40), new THREE.MeshStandardMaterial({ color: 0x1b2330, metalness: .6, roughness: .4 })); ped.position.set(1.0, -0.04, 0); pvScene.add(ped);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.012, 8, 60), new THREE.MeshBasicMaterial({ color: 0xff4655 })); ring.rotation.x = Math.PI / 2; ring.position.set(1.0, 0.01, 0); pvScene.add(ring);
  const MAP = V.buildMap(scene), solids = MAP.solids;
  Object.assign(C, { canvas, renderer, scene, camera, vmScene, vmCam, pvScene, pvCam, MAP, solids });

  // ---------- estado ----------
  const S = C.S = { mode: 'menu', phase: 'none', T: 0, agent: 0, sens: +(localStorage.vtSens || 0.09), hfov: +(localStorage.vtFov || 103), mySide: 'A', round: 0, sc: { me: 0, enemy: 0 }, kills: 0, deaths: 0, loadout: [] };
  const P = C.P = { team: 'me', isP: true, x: 0, y: 0, z: 35, vx: 0, vz: 0, vy: 0, yaw: 0, pitch: 0, hp: 100, shield: 0, alive: true, cr: 0, onGround: true, speed: 0,
    inv: { primary: null, side: null }, ammo: {}, cur: 'side', last: 'side', adsHold: false, adsTog: false, ads: false, zoom: 1, recP: 0, recY: 0, shotIdx: 0, lastShot: -9,
    fire: V.Fire.newState(), reloadT: 0, equipT: 1, kick: 0, flashT: 0, deadT: 0, held: false, semi: 0, bob: 0, money: 800, hasBomb: false, slowT: 0, blindT: 0, boostT: 0, boostK: 1, fireK: 1, revealT: 0, focusT: 0, dashT: 0, dx: 0, dz: 0,
    abil: [], ult: 0, agent: 0, diedAt: 0, deathPos: [0, 0] };
  const keys = C.keys = {};
  C.bots = []; C.zones = [];
  const bots = C.bots, hipV = C.hipV = () => V.hToVFov(S.hfov * D2R, camera.aspect), eyeH = () => 1.62 - 0.45 * P.cr;
  C.curW = () => (P.cur === 'bomb' ? null : P.inv[P.cur]);
  C.actors = () => [P].concat(bots);
  C.nameOf = a => a.isP ? 'VOCÊ' : (a.pname || 'BOT-' + a.def.name);
  C.eyeOf = a => a.isP ? a.y + eyeH() : a.y + 1.55 * a.def.h;
  C.isAtk = a => (a.team === 'me') === (S.mySide === 'A');

  C.resize = function () {
    const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    camera.aspect = w / h; vmCam.aspect = w / h; vmCam.updateProjectionMatrix(); pvCam.aspect = w / h; pvCam.updateProjectionMatrix(); camera.fov = hipV() / D2R; camera.updateProjectionMatrix();
  };
  addEventListener('resize', C.resize);

  // ---------- áudio sintético ----------
  let AC = null, noiseBuf = null;
  C.audio = function () { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); const n = AC.sampleRate; noiseBuf = AC.createBuffer(1, n, n); const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; } catch (e) { } } return AC; };
  const tone = C.tone = function (f0, f1, dur, vol, type, pan) {
    if (!AC) return; const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime; o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); let n = g;
    if (AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = pan || 0; g.connect(p); n = p; } n.connect(AC.destination); o.start(t); o.stop(t + dur + .02);
  };
  const noise = C.noise = function (dur, vol, f, q, pan) {
    if (!AC) return; const s = AC.createBufferSource(); s.buffer = noiseBuf; const g = AC.createGain(), bp = AC.createBiquadFilter(), t = AC.currentTime; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q || 0.7;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(bp); bp.connect(g); let n = g;
    if (AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = pan || 0; g.connect(p); n = p; } n.connect(AC.destination); s.start(t, Math.random() * .5, dur + .05);
  };
  const SND = { pistol: [2200, .13, 160, .3], revolver: [900, .3, 90, .6], smg: [2800, .09, 190, .22], rifle: [1500, .16, 110, .4], dmr: [1200, .22, 90, .5], lmg: [1300, .2, 80, .45], shotgun: [700, .35, 70, .7], sniper: [700, .5, 60, .75] };
  C.shotSound = function (w, vol, pan) { const s = SND[w.model] || SND.rifle; vol = vol == null ? 1 : vol; noise(s[1], s[3] * vol, s[0], .6, pan); tone(s[2] * 1.6, s[2] * .5, s[1] * 1.2, s[3] * .9 * vol, 'triangle', pan); };
  C.sfxHit = head => { tone(head ? 1900 : 1200, head ? 1400 : 900, .08, .18, 'square'); if (head) setTimeout(() => tone(2600, 2000, .1, .15, 'square'), 55); };
  C.sfxClick = () => tone(900, 400, .04, .12, 'square');

  // ---------- raios ----------
  const Hit = { t: 0, type: '', nx: 0, ny: 0, nz: 0 };
  function slab(ox, oy, oz, dx, dy, dz, b, out) {
    let tmin = 0, tmax = 1e9, ax = -1, sg = 0; const o = [ox, oy, oz], d = [dx, dy, dz], lo = [b.x0, b.y0, b.z0], hi = [b.x1, b.y1, b.z1];
    for (let i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) return false; continue; }
      let t1 = (lo[i] - o[i]) / d[i], t2 = (hi[i] - o[i]) / d[i], s = -1; if (t1 > t2) { const k = t1; t1 = t2; t2 = k; s = 1; }
      if (t1 > tmin) { tmin = t1; ax = i; sg = s; } if (t2 < tmax) tmax = t2; if (tmin > tmax) return false;
    }
    if (out) { out.t = tmin; out.ax = ax; out.sg = sg; } return true;
  }
  const _o = { t: 0, ax: -1, sg: 0 };
  const rayWorld = C.rayWorld = function (ox, oy, oz, dx, dy, dz, maxT) {
    let best = maxT, ax = -1, sg = 0, type = 'none';
    for (const b of solids) if (slab(ox, oy, oz, dx, dy, dz, b, _o) && _o.t < best && _o.t >= 0) { best = _o.t; ax = _o.ax; sg = _o.sg; type = 'wall'; }
    if (dy < -1e-6) { const t = -oy / dy; if (t >= 0 && t < best) { best = t; ax = 1; sg = 1; type = 'floor'; } }
    Hit.t = best; Hit.type = type; Hit.nx = Hit.ny = Hit.nz = 0; if (ax === 0) Hit.nx = sg; else if (ax === 1) Hit.ny = sg; else if (ax === 2) Hit.nz = sg; return Hit;
  };
  function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
    const lx = cx - ox, ly = cy - oy, lz = cz - oz, tca = lx * dx + ly * dy + lz * dz; if (tca < 0) return -1;
    const d2 = lx * lx + ly * ly + lz * lz - tca * tca; if (d2 > r * r) return -1; return tca - Math.sqrt(r * r - d2);
  }
  // visão livre entre dois pontos: paredes (inclui muros de habilidade) e fumaças
  C.los = function (ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz) || 1e-6, ux = dx / l, uy = dy / l, uz = dz / l;
    rayWorld(ax, ay, az, ux, uy, uz, l); if (Hit.t < l - 0.05) return false;
    for (const z of C.zones) if (z.type === 'smoke') {
      const r2 = z.r * z.r, ia = (ax - z.x) ** 2 + (ay - z.y) ** 2 + (az - z.z) ** 2, ib = (bx - z.x) ** 2 + (by - z.y) ** 2 + (bz - z.z) ** 2;
      if (ia < r2 || ib < r2) return false;                                   // quem está dentro da fumaça não vê (nem é visto)
      const t = raySphere(ax, ay, az, ux, uy, uz, z.x, z.y, z.z, z.r); if (t >= 0 && t < l) return false;
    }
    return true;
  };
  const _b = { x0: 0, x1: 0, y0: 0, y1: 0, z0: 0, z1: 0 };
  function rayBot(ox, oy, oz, dx, dy, dz, b, maxT) {
    const s = b.def.h, bw = b.root.userData.bw; let best = -1, zone = -1;
    const cr = (b.cr || 0) * .3 * s, th = raySphere(ox, oy, oz, dx, dy, dz, b.x, b.y + 1.66 * s - cr * 1.3, b.z, 0.155 * s); if (th >= 0 && th < maxT) { best = th; zone = 0; }
    _b.x0 = b.x - 0.3 * bw * s; _b.x1 = b.x + 0.3 * bw * s; _b.z0 = b.z - 0.22 * s; _b.z1 = b.z + 0.22 * s; _b.y0 = b.y + 0.88 * s - cr; _b.y1 = b.y + 1.52 * s - cr;
    if (slab(ox, oy, oz, dx, dy, dz, _b, _o) && _o.t < maxT && (best < 0 || _o.t < best)) { best = _o.t; zone = 1; }
    _b.y0 = b.y; _b.y1 = b.y + 0.88 * s - cr; _b.x0 = b.x - 0.2 * s; _b.x1 = b.x + 0.2 * s; _b.z0 = b.z - .18 * s; _b.z1 = b.z + .18 * s;
    if (slab(ox, oy, oz, dx, dy, dz, _b, _o) && _o.t < maxT && (best < 0 || _o.t < best)) { best = _o.t; zone = 2; }
    Hit.zone = zone; return best;
  }
  const R = C.R = { t: 0, type: '', bot: null, zone: -1, nx: 0, ny: 0, nz: 0 };
  C.castShot = function (ox, oy, oz, dx, dy, dz, maxT, myTeam) {
    rayWorld(ox, oy, oz, dx, dy, dz, maxT); R.t = Hit.t; R.type = Hit.type; R.nx = Hit.nx; R.ny = Hit.ny; R.nz = Hit.nz; R.bot = null; R.zone = -1;
    for (const b of bots) if (b.alive && b.team !== myTeam) { const t = rayBot(ox, oy, oz, dx, dy, dz, b, R.t); if (t >= 0 && t < R.t) { R.t = t; R.type = 'bot'; R.bot = b; R.zone = Hit.zone; } }
    return R;
  };

  // ---------- colisão ----------
  C.collide = function (x, z, r, feetY, out) {
    for (let it = 0; it < 2; it++) for (const b of solids) {
      if (b.y1 <= feetY + 0.35) continue;
      const cx = clamp(x, b.x0, b.x1), cz = clamp(z, b.z0, b.z1); let dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz; if (d2 >= r * r) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2), p = r - d; x += dx / d * p; z += dz / d * p; }
      else { const l = x - b.x0, rr = b.x1 - x, f = z - b.z0, bk = b.z1 - z, m = Math.min(l, rr, f, bk); if (m === l) x = b.x0 - r; else if (m === rr) x = b.x1 + r; else if (m === f) z = b.z0 - r; else z = b.z1 + r; }
    }
    out.x = clamp(x, MAP.bounds.x0 + r, MAP.bounds.x1 - r); out.z = clamp(z, MAP.bounds.z0 + r, MAP.bounds.z1 - r);
  };
  const groundAt = (x, z, feetY) => { let g = 0; for (const b of solids) if (b.y1 <= feetY + 0.35 && b.y1 > g && x > b.x0 - 0.2 && x < b.x1 + 0.2 && z > b.z0 - 0.2 && z < b.z1 + 0.2) g = b.y1; return g; };
  const _c = C._c = { x: 0, z: 0 };

  // ---------- efeitos visuais ----------
  const tracers = [], decals = [], sparks = [], booms = [];
  const trMat = new THREE.LineBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: .9 });
  const trGeo = new THREE.BoxGeometry(1, 1, 1);
  C.addTracer = function (a, b, col) {
    const len = a.distanceTo(b); if (len < .05) return; const m = new THREE.Mesh(trGeo, new THREE.MeshBasicMaterial({ color: col || 0xffe9a8, transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.scale.set(.03, .03, len); m.position.copy(a).add(b).multiplyScalar(.5); m.lookAt(b); scene.add(m); tracers.push({ m, life: .13, max: .13 }); if (len > 3) C.puff(b.x, b.y, b.z, col || 0xffe9a8, .35, .1, 0, 0, 0, true);
  };
  const decalGeo = new THREE.CircleGeometry(0.07, 10), decalMat = new THREE.MeshBasicMaterial({ color: 0x15171a, transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  C.addImpact = function (p, n, bot) {
    if (!bot) { const d = new THREE.Mesh(decalGeo, decalMat); d.position.set(p.x + n.x * .012, p.y + n.y * .012, p.z + n.z * .012); d.lookAt(p.x + n.x, p.y + n.y, p.z + n.z); scene.add(d); decals.push({ m: d, life: 10 }); if (decals.length > 70) scene.remove(decals.shift().m); }
    if (!bot) C.puff(p.x + n.x * .05, p.y + n.y * .05, p.z + n.z * .05, 0xb9b2a4, .7, .55, n.x * .6, .5, n.z * .6); else C.puff(p.x, p.y, p.z, 0xffffff, .5, .25, 0, 0, 0, true);
    if (!bot) { C.puff(p.x + n.x * .05, p.y + n.y * .05, p.z + n.z * .05, 0xffc070, .55, .1, 0, 0, 0, true); if (Math.random() < .4) C.flashLight(p.x + n.x * .2, p.y + n.y * .2, p.z + n.z * .2, 0xffb060, 1.4, .06); } else C.puff(p.x, p.y, p.z, 0xff4a4a, .7, .22, n.x * .5, .3, n.z * .5, true);
    const cnt = bot ? 8 : 9; for (let i = 0; i < cnt; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(.025, .025, .025), new THREE.MeshBasicMaterial({ color: bot ? 0x38e8d8 : 0xffd9a0 })); m.position.copy(p); scene.add(m);
      sparks.push({ m, vx: n.x * 2 + rnd(-1.5, 1.5), vy: n.y * 2 + rnd(0, 2.5), vz: n.z * 2 + rnd(-1.5, 1.5), life: .35 });
    }
  };
  C.boom = function (x, y, z, r, col, life) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: col || 0xffa040, transparent: true, opacity: .8, depthWrite: false })); m.position.set(x, y, z); scene.add(m); booms.push({ m, r, t: 0, life: life || .5 });
  };
  C.updateFx = function (dt) {
    for (let i = tracers.length - 1; i >= 0; i--) { const t = tracers[i]; t.life -= dt; t.m.material.opacity = Math.max(0, t.life / t.max); t.m.scale.x = t.m.scale.y = .03 * Math.max(.2, t.life / t.max); if (t.life <= 0) { scene.remove(t.m); t.m.material.dispose(); tracers.splice(i, 1); } }
    for (let i = decals.length - 1; i >= 0; i--) { const d = decals[i]; d.life -= dt; if (d.life <= 0) { scene.remove(d.m); decals.splice(i, 1); } }
    for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.life -= dt; s.vy -= 9 * dt; s.m.position.x += s.vx * dt; s.m.position.y += s.vy * dt; s.m.position.z += s.vz * dt; if (s.life <= 0) { scene.remove(s.m); s.m.geometry.dispose(); s.m.material.dispose(); sparks.splice(i, 1); } }
    for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.life -= dt; const k = 1 - p.life / p.max; p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt; p.vx *= .96; p.vz *= .96; p.vy *= .96; p.m.scale.setScalar(p.size * (.3 + .7 * Math.min(1, k * 2))); p.m.material.opacity = Math.max(0, p.op * (1 - k)); if (p.life <= 0) { scene.remove(p.m); p.m.material.dispose(); puffs.splice(i, 1); } }
    lights.forEach(o => { if (o.life > 0) { o.life -= dt; o.l.intensity = Math.max(0, o.I * o.life / o.max); } else o.l.intensity = 0; });
    for (let i = shells.length - 1; i >= 0; i--) { const s = shells[i]; s.life -= dt; s.vy -= 9.8 * dt; s.m.position.x += s.vx * dt; s.m.position.y += s.vy * dt; s.m.position.z += s.vz * dt; s.m.rotation.x += 12 * dt; if (s.m.position.y < .02) { s.m.position.y = .02; s.vy *= -.35; s.vx *= .6; s.vz *= .6; } if (s.life <= 0) { scene.remove(s.m); shells.splice(i, 1); } }
    for (let i = booms.length - 1; i >= 0; i--) { const b = booms[i]; b.t += dt; const k = b.t / b.life; b.m.scale.setScalar(b.r * Math.min(1, k * 1.6)); b.m.material.opacity = Math.max(0, .8 * (1 - k)); if (k >= 1) { scene.remove(b.m); booms.splice(i, 1); } }
  };
  // fumaça/poeira/brilho (sprites)
  const puffTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.5, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const puffs = [], shells = [], lights = [];
  C.puff = function (x, y, z, col, size, life, vx, vy, vz, add) {
    if (puffs.length > 240) { const o = puffs.shift(); scene.remove(o.m); o.m.material.dispose(); }
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: col, transparent: true, opacity: add ? .9 : .55, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); m.position.set(x, y, z); m.scale.setScalar(size * .3); scene.add(m);
    puffs.push({ m, size, life, max: life, vx: vx || 0, vy: vy || 0, vz: vz || 0, op: add ? .9 : .55 });
  };
  for (let i = 0; i < 5; i++) { const l = new THREE.PointLight(0xffc070, 0, 14, 2); scene.add(l); lights.push({ l, life: 0, max: 1, I: 0 }); }
  C.flashLight = function (x, y, z, col, I, life) { const o = lights.find(q => q.life <= 0) || lights[0]; o.l.position.set(x, y, z); o.l.color.setHex(col); o.I = I; o.life = life; o.max = life; };
  C.eject = function (x, y, z, rx, rz) { const m = new THREE.Mesh(new THREE.BoxGeometry(.012, .012, .035), new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: .8, roughness: .3 })); m.position.set(x, y, z); scene.add(m); shells.push({ m, vx: rx * rnd(1.2, 2.2) + rnd(-.3, .3), vy: rnd(1.5, 2.6), vz: rz * rnd(1.2, 2.2) + rnd(-.3, .3), life: 1.6 }); if (shells.length > 30) scene.remove(shells.shift().m); };
  C.shake = function (a) { P.shake = Math.min(1, (P.shake || 0) + a); };
  // ---- efeitos extras de tiro / compra ----
  const MZ = { pistol: .8, revolver: 1.3, smg: .85, rifle: 1.1, sniper: 1.7, dmr: 1.2, shotgun: 1.8, lmg: 1.3 };
  C.muzzleFx = function (x, y, z, dx, dy, dz, w, near) {
    const k = MZ[w && w.model] || 1, n = near ? 1 : .6;
    C.puff(x, y, z, 0xfff1c8, 1.1 * k, .06, 0, 0, 0, true);                                   // núcleo branco
    C.puff(x + dx * .25, y + dy * .25, z + dz * .25, 0xffa030, .9 * k, .09, dx * 2, dy * 2, dz * 2, true);   // chama alongada
    const cnt = Math.round((w && w.klass === 'shotgun' ? 9 : 5) * n);
    for (let i = 0; i < cnt; i++) { const sp = (w && w.klass === 'shotgun') ? 2.6 : 1.3, v = rnd(5, 11); C.puff(x, y, z, i % 2 ? 0xffd070 : 0xff8a30, .13 * k, rnd(.1, .22), dx * v + rnd(-sp, sp), dy * v + rnd(-sp, sp), dz * v + rnd(-sp, sp), true); }
    if (near) { C.puff(x, y, z, 0x8a8a8a, .55 * k, .55, dx * .8, .4, dz * .8); }
    if (w && (w.klass === 'sniper' || w.klass === 'shotgun')) C.puff(x + dx * .4, y, z + dz * .4, 0xffffff, 1.6 * k, .1, 0, 0, 0, true);   // anel de choque
  };
  C.dropMag = function (x, y, z, rx, rz) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(.035, .1, .06), new THREE.MeshStandardMaterial({ color: 0x2b2f36, metalness: .6, roughness: .5 })); m.position.set(x, y, z); scene.add(m);
    shells.push({ m, vx: rx * rnd(.2, .5), vy: .3, vz: rz * rnd(.2, .5), life: 2.5 });
  };
  // flash de compra no 3D: coluna de luz + faíscas que sobem em volta do jogador
  C.weaponFx = function (col) {
    col = col || 0x38e8d8; const x = P.x, z = P.z;
    C.flashLight(x, P.y + 1.4, z, col, 5, .45); C.boom(x, .08, z, 1.6, col, .5);
    for (let i = 0; i < 16; i++) { const a = Math.random() * 6.283, r = rnd(.2, .9); C.puff(x + Math.cos(a) * r, .1, z + Math.sin(a) * r, col, rnd(.15, .35), rnd(.5, .9), 0, rnd(1.5, 3.4), 0, true); }
    C.puff(x, 1.0, z, 0xffffff, 1.6, .25, 0, .4, 0, true);
  };
  C.flashBot = function (b, col, k) { b.hitFlash = .14; b.hitCol = col || 0xffffff; b.hitK = k || .9; };
  function botMats(b) { if (!b.mats) { b.mats = []; b.root.traverse(o => { if (o.isMesh && o.material && o.material.emissive) b.mats.push({ m: o.material, e: o.material.emissive.getHex(), i: o.material.emissiveIntensity }); }); } return b.mats; }
  C.updateBotFlash = function (b, dt) {
    if (!(b.hitFlash > 0) && !b.hitOn) return; b.hitFlash = Math.max(0, (b.hitFlash || 0) - dt); const on = b.hitFlash > 0;
    if (on) { botMats(b).forEach(o => { o.m.emissive.setHex(b.hitCol); o.m.emissiveIntensity = b.hitK * (b.hitFlash / .14); }); b.hitOn = true; }
    else if (b.hitOn) { botMats(b).forEach(o => { o.m.emissive.setHex(o.e); o.m.emissiveIntensity = o.i; }); b.hitOn = false; }
  };
  // abate: estilhaços, anel de choque, câmera lenta e aviso
  C.killFx = function (t, src, head) {
    const x = t.x, z = t.z, h = (t.def ? t.def.h : 1), col = t.team === 'me' ? 0x4aa8ff : 0xff4655, acc = t.def ? t.def.accent : 0xffffff;
    for (let i = 0; i < 14; i++) C.puff(x + rnd(-.2, .2), 1.1 * h + rnd(-.3, .3), z + rnd(-.2, .2), i % 2 ? col : acc, rnd(.5, 1.1), rnd(.5, .9), rnd(-3, 3), rnd(1, 4.5), rnd(-3, 3), true);
    for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, .05), new THREE.MeshBasicMaterial({ color: i % 2 ? col : acc })); m.position.set(x, 1.1 * h, z); scene.add(m); sparks.push({ m, vx: rnd(-3.5, 3.5), vy: rnd(1.5, 5), vz: rnd(-3.5, 3.5), life: .7 }); }
    C.boom(x, .15, z, 1.8, col, .45); C.boom(x, 1.2 * h, z, 1.0, 0xffffff, .2); C.flashLight(x, 1.4, z, col, 4, .3);
    if (head) { for (let i = 0; i < 8; i++) C.puff(x, 1.7 * h, z, 0xffd23c, .7, .6, rnd(-2, 2), rnd(1, 4), rnd(-2, 2), true); }
    if (src && src.isP) {
      C.slowmo = .3; C.shake(.35); $('hitm').className = 'on kill'; clearTimeout(C.killFx.k); C.killFx.k = setTimeout(() => $('hitm').className = '', 260);
      const e = document.createElement('div'); e.className = 'kp' + (head ? ' head' : ''); e.innerHTML = (head ? 'HEADSHOT ' : 'ELIMINADO ') + '<b>' + C.nameOf(t) + '</b> <span>+200</span>'; $('fx').appendChild(e); setTimeout(() => e.remove(), 1500);
      C.tone(700, 1400, .12, .25, 'square'); setTimeout(() => C.tone(1400, 1800, .15, .2, 'square'), 90);
    }
  };
  const v3 = new THREE.Vector3();
  C.dmgNumber = function (p, dmg, head) {
    v3.copy(p).project(camera); if (v3.z > 1) return; const e = document.createElement('div'); e.className = 'dmg' + (head ? ' head' : ''); e.textContent = dmg;
    e.style.left = ((v3.x * .5 + .5) * innerWidth + rnd(-14, 14)) + 'px'; e.style.top = ((-v3.y * .5 + .5) * innerHeight) + 'px'; $('fx').appendChild(e); setTimeout(() => e.remove(), 750);
  };
  C.feed = function (a, w, b, head, mine) {
    const e = document.createElement('div'); e.className = 'kf' + (mine ? ' mine' : ''); e.innerHTML = `<b>${a}</b> <i>${w}${head ? ' ⌖' : ''}</i> <b>${b}</b>`; $('feed').prepend(e);
    setTimeout(() => e.classList.add('out'), 4200); setTimeout(() => e.remove(), 4800); while ($('feed').children.length > 5) $('feed').lastChild.remove();
  };
  C.toast = function (txt) { const e = $('toast'); e.textContent = txt; e.style.opacity = 1; clearTimeout(C.toast.t); C.toast.t = setTimeout(() => e.style.opacity = 0, 2200); };

  // ---------- dano / morte (valem para jogador e bots) ----------
  C.damage = function (t, dmg, src, wname, head) {
    if (!t.alive || dmg <= 0 || S.guest) return;
    if (t.shield > 0) { const ab = Math.min(t.shield, dmg); t.shield -= ab; dmg -= ab; }
    t.hp -= dmg;
    if (t.isP) { P.flashT = .35; C.shake(.3); tone(180, 90, .15, .25, 'sawtooth'); if (src && src.x !== undefined) { const a = wrapA(Math.atan2(-(src.x - P.x), -(src.z - P.z)) - P.yaw); $('dir').style.transform = `rotate(${-a}rad)`; $('dir').style.opacity = 1; clearTimeout(C.damage.t); C.damage.t = setTimeout(() => $('dir').style.opacity = 0, 700); } C.updateHP(); }
    else { t.flinch = .18; t.alertT = 3; C.flashBot(t, head ? 0xffd23c : 0xffffff, head ? 1.2 : .8); if (src) t.lastHurtBy = src; }
    if (t.hp <= 0) {
      t.hp = 0; t.alive = false; t.diedAt = S.T; t.deathPos = [t.x, t.z]; t.deathT = 0; t.root && (t.root.userData.dead = true);
      if (src && src !== t) { src.money = (src.money || 0) + 200; if (src.isP) { S.kills++; P.ult = Math.min(99, P.ult + 1); C.updateAbil(); } else src.ult = (src.ult || 0) + 1; }
      C.killFx(t, src, head);
      if (t.isP) { S.deaths++; P.deadT = 0; P.ads = false; $('dead').style.display = 'flex'; $('deadby').textContent = src ? `Abatido por ${C.nameOf(src)}` : 'Abatido'; C.updateHP(); }
      C.feed(src ? C.nameOf(src) : '—', wname || '', C.nameOf(t), head, !!(src && src.isP));
      if (V.Net && V.Net.host) V.Net.kill(src, t, wname, head);
      if (C.onKill) C.onKill(t, src);
    }
  };

  // ---------- inventário / tiro do jogador ----------
  const W = V.WEAPONS, gunCache = {}, vmRoot = new THREE.Group(); vmScene.add(vmRoot); C.vmRoot = vmRoot;
  let bombVM = null;
  C.buildVM = function () { // reconstrói viewmodels (mudou o agente: cor das mangas)
    while (vmRoot.children.length) vmRoot.remove(vmRoot.children[0]); for (const k in gunCache) delete gunCache[k]; bombVM = null;
  };
  function armsFor(g, u) {
    const def = V.AGENTS[S.agent], sleeve = new THREE.MeshStandardMaterial({ color: def.suit, roughness: .7 }), glove = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: .6 }), acc = new THREE.MeshStandardMaterial({ color: def.accent, emissive: def.accent, emissiveIntensity: .8 });
    const gr = new THREE.Vector3(...u.gripR), gl = new THREE.Vector3(...u.gripL);
    g.add(V.limbBetween(new THREE.Vector3(0.12, -0.28, 0.42), gr.clone().add(new THREE.Vector3(0, -0.02, 0.03)), 0.034, sleeve)); g.add(V.limbBetween(new THREE.Vector3(-0.24, -0.3, 0.34), gl.clone().add(new THREE.Vector3(0, -0.015, 0)), 0.032, sleeve));
    const hr = new THREE.Mesh(new THREE.BoxGeometry(.06, .06, .08), glove); hr.position.copy(gr); g.add(hr); const hl = new THREE.Mesh(new THREE.BoxGeometry(.06, .05, .09), glove); hl.position.copy(gl); g.add(hl);
    const band = new THREE.Mesh(new THREE.BoxGeometry(.07, .012, .05), acc); band.position.copy(gr).add(new THREE.Vector3(0, .033, .06)); g.add(band);
  }
  function vmFor(w) {
    const key = w ? w.id : 'bomb'; if (gunCache[key]) return gunCache[key];
    let g; if (w) g = V.buildGun(w); else {
      g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(.1, .08, .22), new THREE.MeshStandardMaterial({ color: 0x2a2d33, metalness: .7, roughness: .4 })); g.add(m);
      const l = new THREE.Mesh(new THREE.BoxGeometry(.06, .015, .1), new THREE.MeshBasicMaterial({ color: 0xff4655 })); l.position.set(0, .05, 0); g.add(l);
      g.userData = { flash: l, flash2: l, adsY: -.1, gripR: [.0, -.05, .05], gripL: [-.03, -.05, -.02], muzzleZ: 0 };
    }
    armsFor(g, g.userData); g.visible = false; vmRoot.add(g); gunCache[key] = g; return g;
  }
  const slotOf = w => w.slot;
  C.giveWeapon = function (w) { const s = slotOf(w); P.inv[s] = w; P.ammo[s] = { mag: w.mag, res: w.reserve }; if (P.cur === s || !P.alive) { P.equipT = 0; } C.updateSlots(); };
  C.selectWeapon = function (slot) {
    if (slot === P.cur || !P.alive || S.phase === 'none') return; if (slot === 'bomb' ? !P.hasBomb : !P.inv[slot]) return;
    P.last = P.cur; P.cur = slot; P.reloadT = 0; P.equipT = 0; P.adsHold = P.adsTog = P.ads = false; P.semi = 0; P.fire = V.Fire.newState(); P.shotIdx = 0; C.sfxClick(); C.updateSlots();
  };
  C.startReload = function () {
    const w = C.curW(); if (!w) return; const a = P.ammo[P.cur];
    if (P.reloadT > 0 || a.mag >= w.mag || a.res <= 0 || !P.alive || P.equipT < 1) return; P.reloadT = w.reload; P.adsHold = P.adsTog = false; { const fw3 = [-Math.sin(P.yaw), -Math.cos(P.yaw)]; setTimeout(() => { if (P.alive) C.dropMag(P.x + fw3[0] * .4 + Math.cos(P.yaw) * .25, P.y + .9, P.z + fw3[1] * .4 - Math.sin(P.yaw) * .25, Math.cos(P.yaw), -Math.sin(P.yaw)); }, w.reload * 250); } tone(500, 300, .05, .15, 'square'); setTimeout(() => tone(700, 400, .05, .15, 'square'), w.reload * 600);
  };
  C.currentSpread = function () {
    const w = C.curW(); if (!w) return 0; const sp = w.spread, mv = clamp(P.speed / 5.4, 0, 1.2); let s = sp.base + Math.min(P.shotIdx * sp.shot, sp.max);
    if (P.zoom > 1.05 || P.ads) s *= w.adsSpread; if (P.cr > .5) s *= sp.crouch; s += sp.move * mv; if (!P.onGround) s += sp.air; return s;
  };
  const _e = new THREE.Vector3();
  const eyePos = C.eyePos = out => out.set(P.x, P.y + eyeH(), P.z);
  function fireShot() {
    const w = C.curW(), a = P.ammo[P.cur], sp = C.currentSpread(); eyePos(_e); const n = w.pellets || 1, perBot = new Map(); let lastEnd = null;
    for (let k = 0; k < n; k++) {
      const r = sp * Math.sqrt(Math.random()), th = Math.random() * 2 * Math.PI, ox = r * Math.cos(th) * D2R, oy = r * Math.sin(th) * D2R;
      const yaw = P.yaw + P.recY + ox, pit = P.pitch + P.recP + oy, cp = Math.cos(pit), dx = -Math.sin(yaw) * cp, dy = Math.sin(pit), dz = -Math.cos(yaw) * cp;
      const hit = C.castShot(_e.x, _e.y, _e.z, dx, dy, dz, 200, P.team), end = new THREE.Vector3(_e.x + dx * hit.t, _e.y + dy * hit.t, _e.z + dz * hit.t); lastEnd = end;
      if (n === 1 || k < 3) { const fw = new THREE.Vector3(-Math.sin(P.yaw + P.recY), 0, -Math.cos(P.yaw + P.recY)), rt = new THREE.Vector3(Math.cos(P.yaw), 0, -Math.sin(P.yaw)); const adsK = clamp((P.zoom - 1) / (w.zoom - 1 + 1e-6), 0, 1); C.addTracer(new THREE.Vector3(_e.x, _e.y - 0.1 + adsK * .05, _e.z).addScaledVector(fw, 0.7).addScaledVector(rt, 0.16 * (1 - adsK)), end); }
      if (hit.type === 'bot') { const d = V.dmgAt(w, hit.zone, hit.t), e = perBot.get(hit.bot) || { d: 0, head: false, end }; e.d += d; e.head = e.head || hit.zone === 0; e.end = end; perBot.set(hit.bot, e); C.addImpact(end, { x: -dx, y: 0.3, z: -dz }, true); }
      else if (hit.type === 'wall' || hit.type === 'floor') C.addImpact(end, { x: hit.nx, y: hit.ny, z: hit.nz }, false);
    }
    perBot.forEach((e, b) => {
      $('hitm').className = 'on' + (e.head ? ' head' : ''); clearTimeout(fireShot.ht); fireShot.ht = setTimeout(() => $('hitm').className = '', 120);
      C.dmgNumber(e.end, e.d, e.head); C.sfxHit(e.head); b.react = Math.min(b.react || 0, .15); if (S.guest) V.Net.hit(b, e.d, e.head, w.name); else C.damage(b, e.d, P, w.name, e.head);
    });
    a.mag--; P.shotIdx++; P.lastShot = S.T; P.kick = 1; C.shake(w.klass === 'sniper' ? .4 : w.klass === 'shotgun' ? .3 : .1);
    { const fw2 = new THREE.Vector3(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)), rt2 = new THREE.Vector3(Math.cos(P.yaw), 0, -Math.sin(P.yaw)); const mx = _e.x + fw2.x * .8 + rt2.x * .15, mz = _e.z + fw2.z * .8 + rt2.z * .15; C.flashLight(mx, _e.y - .1, mz, 0xffc070, 3.5, .06); C.puff(mx, _e.y - .1, mz, 0xaaaaaa, .5, .5, fw2.x * .8, .3, fw2.z * .8); if (w.klass !== 'shotgun' || P.shotIdx % 1 === 0) C.eject(_e.x + fw2.x * .35 + rt2.x * .12, _e.y - .15, _e.z + fw2.z * .35 + rt2.z * .12, rt2.x, rt2.z); }
    { const cp2 = Math.cos(P.pitch + P.recP), yw = P.yaw + P.recY, ddx = -Math.sin(yw) * cp2, ddy = Math.sin(P.pitch + P.recP), ddz = -Math.cos(yw) * cp2; C.muzzleFx(_e.x + ddx * .85 + Math.cos(P.yaw) * .14, _e.y + ddy * .85 - .1, _e.z + ddz * .85 - Math.sin(P.yaw) * .14, ddx, ddy, ddz, w, true); P.fovK = Math.min(1.6, (P.fovK || 0) + (w.klass === 'sniper' ? 1.4 : w.klass === 'shotgun' ? 1.1 : .5)); P.chPulse = 1; }
    if (V.Net && V.Net.on && lastEnd) { const cp3 = Math.cos(P.pitch), f3 = new THREE.Vector3(-Math.sin(P.yaw) * cp3, Math.sin(P.pitch), -Math.cos(P.yaw) * cp3); const st3 = new THREE.Vector3(_e.x, _e.y - .1, _e.z).addScaledVector(f3, .7); if (S.guest) V.Net.sendShot(st3, lastEnd, w); else V.Net.shot(0, st3, lastEnd, w); }
    const rp = w.rec[Math.min(P.shotIdx - 1, w.rec.length - 1)]; P.recP += rp[0] * D2R * (1 + rnd(-.06, .06)); P.recY += rp[1] * D2R;
    const u = vmFor(w).userData; u.flash.material.opacity = 1; u.flash.rotation.z = Math.random() * 6; C.shotSound(w, 1, 0); C.updateAmmo();
  }
  C.fireShot = fireShot;

  // ---------- HUD ----------
  C.updateHP = function () { $('hp').textContent = Math.ceil(P.hp); $('hpbar').style.width = P.hp + '%'; $('shbar').style.width = P.shield * 2 + '%'; $('shv').textContent = P.shield > 0 ? 'ESCUDO ' + Math.ceil(P.shield) : ''; };
  C.updateAmmo = function () { const w = C.curW(); if (!w) { $('mag').textContent = '▣'; $('res').textContent = ''; $('wname').textContent = 'SPIKE'; return; } const a = P.ammo[P.cur]; $('mag').textContent = a.mag; $('res').textContent = '/ ' + a.res; $('wname').textContent = w.name; };
  C.updateSlots = function () {
    const nm = (s, i) => { const w = P.inv[s]; return `<div class="slot${P.cur === s ? ' on' : ''}"><span>${i}</span>${w ? w.name : '—'}<small>${w ? w.cls : 'vazio'}</small></div>`; };
    $('slots').innerHTML = nm('primary', 1) + nm('side', 2) + (P.hasBomb ? `<div class="slot${P.cur === 'bomb' ? ' on' : ''}"><span>3</span>SPIKE<small>Bomba</small></div>` : ''); C.updateAmmo(); $('money').textContent = '$ ' + P.money;
  };
  C.updateAbil = function () {
    $('abil').innerHTML = P.abil.map((a, i) => { const key = ['C', 'Q', 'E'][i]; const rdy = a.def.ult ? P.ult >= a.def.cost : a.charges > 0; const info = a.def.ult ? `${Math.min(P.ult, a.def.cost)}/${a.def.cost}` : '●'.repeat(a.charges) + '○'.repeat(Math.max(0, a.max - a.charges));
      return `<div class="ab${rdy ? ' rdy' : ''}${a.def.ult ? ' ult' : ''}"><b>${key}</b>${a.def.name}<small>${info}</small></div>`; }).join('');
    $('money').textContent = '$ ' + P.money;
  };

  // ---------- jogador ----------
  C.stepPlayer = function (dt) {
    if (!P.alive) { P.deadT += dt; return; }
    const w = C.curW(), frozen = S.phase === 'buy' || S.mode !== 'play';
    P.blindT = Math.max(0, P.blindT - dt); P.slowT = Math.max(0, P.slowT - dt); P.boostT = Math.max(0, P.boostT - dt); P.focusT = Math.max(0, P.focusT - dt); P.revealT = Math.max(0, P.revealT - dt);
    const fw = frozen ? 0 : (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), st = frozen ? 0 : (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    let wx = -Math.sin(P.yaw) * fw + Math.cos(P.yaw) * st, wz = -Math.cos(P.yaw) * fw - Math.sin(P.yaw) * st; const wl = Math.hypot(wx, wz); if (wl > 0) { wx /= wl; wz /= wl; }
    const crouch = keys.ControlLeft, walk = keys.ShiftLeft; P.cr += ((crouch ? 1 : 0) - P.cr) * Math.min(1, dt * 12);
    let ms = crouch ? 2.0 : walk ? 3.0 : 5.4; if (P.ads) ms *= .85; if (P.slowT > 0) ms *= .5; if (P.boostT > 0) ms *= P.boostK; if (P.cur === 'bomb' && S.planting) ms = 0;
    if (P.dashT > 0) { P.dashT -= dt; P.vx = P.dx * 36; P.vz = P.dz * 36; } else { const ac = P.onGround ? 14 : 2.5; P.vx += (wx * ms - P.vx) * Math.min(1, dt * ac); P.vz += (wz * ms - P.vz) * Math.min(1, dt * ac); }
    if (!frozen && keys.Space && P.onGround) { P.vy = 5.6; P.onGround = false; }
    P.vy -= 15 * dt; P.y += P.vy * dt; const g = groundAt(P.x, P.z, P.y - .01); if (P.y <= g) { P.y = g; P.vy = 0; P.onGround = true; } else P.onGround = false;
    C.collide(P.x + P.vx * dt, P.z, .4, P.y, _c); P.x = _c.x; C.collide(P.x, P.z + P.vz * dt, .4, P.y, _c); P.z = _c.z; P.speed = Math.hypot(P.vx, P.vz); P.bob += dt * P.speed * 1.9;
    P.ads = (P.adsHold || P.adsTog) && !!w && P.reloadT <= 0 && !frozen; const wantZ = P.ads ? w.zoom : 1; P.zoom += (wantZ - P.zoom) * Math.min(1, dt * 14);
    const firing = S.T - P.lastShot < 0.09; if (!firing) { const k = Math.exp(-dt * 9); P.recP *= k; P.recY *= k; }
    if (w && S.T - P.lastShot > w.resetT) P.shotIdx = 0;
    P.equipT = Math.min(1, P.equipT + dt / (w ? w.equip : .4));
    if (w) {
      const a = P.ammo[P.cur]; if (P.reloadT > 0) { P.reloadT -= dt * (P.focusT > 0 ? 1.5 : 1); if (P.reloadT <= 0) { const n = Math.min(w.mag - a.mag, a.res); a.mag += n; a.res -= n; C.updateAmmo(); } }
      if (a.mag <= 0 && (P.held || P.semi > 0) && P.reloadT <= 0 && !frozen) C.startReload();
      if (P.reloadT <= 0 && P.equipT >= 1 && !frozen) {
        const trig = w.auto ? P.held : P.semi > 0, before = a.mag; a.mag = V.Fire.step(P.fire, S.T, trig, a.mag, w.rate * (P.boostT > 0 ? P.fireK : 1), w.auto, fireShot); if (a.mag !== before && !w.auto) P.semi = 0;
      }
    }
    if (P.semi > 0) P.semi -= dt; P.kick *= Math.exp(-dt * 12); P.flashT = Math.max(0, P.flashT - dt);
  };
  C.updateCamera = function (dt) {
    const w = C.curW();
    camera.position.set(P.x, P.y + (P.alive ? eyeH() : 0.3), P.z);
    const sh = (P.shake || 0) * (P.shake || 0); P.shake = Math.max(0, (P.shake || 0) - dt * 2.2);
    if (P.alive) { camera.position.y += Math.sin(P.bob) * 0.012 * Math.min(1, P.speed / 5); camera.rotation.set(P.pitch + P.recP + (Math.random() - .5) * sh * .06, P.yaw + P.recY + (Math.random() - .5) * sh * .06, (Math.random() - .5) * sh * .05); }
    else camera.rotation.set(-.35 + Math.min(.5, P.deadT), P.yaw, Math.min(1.2, P.deadT * 1.5));
    camera.fov = 2 * Math.atan(Math.tan(hipV() / 2) / P.zoom) / D2R * (1 - (P.fovK || 0) * .012); P.fovK = Math.max(0, (P.fovK || 0) - .016 * 7); camera.updateProjectionMatrix(); vmCam.fov = 58; vmCam.updateProjectionMatrix();
    vmRoot.children.forEach(o => o.visible = false); if (!P.alive || S.mode !== 'play') return;
    const g = vmFor(w); g.visible = !(w && w.scope && P.zoom > w.zoom * .85); const u = g.userData;
    const adsK = w ? clamp((P.zoom - 1) / (w.zoom - 1 + 1e-6), 0, 1) : 0, eq = 1 - P.equipT, rl = P.reloadT > 0 ? Math.sin((1 - P.reloadT / w.reload) * Math.PI) : 0, bobx = Math.sin(P.bob) * .006 * (1 - adsK), boby = Math.abs(Math.cos(P.bob)) * .005 * (1 - adsK), k = P.kick;
    vmRoot.position.set(0.19 * (1 - adsK) + bobx, (-0.17 * (1 - adsK) + (u.adsY || -.1) * adsK) - eq * .35 - rl * .22 - boby, -0.38 + (1 - adsK) * -.03 + k * .06 * (1 - adsK * .5));
    vmRoot.rotation.set(k * .1 + rl * .7 + eq * .6, rl * .3, -rl * .25 - bobx * 2); u.flash.material.opacity = Math.max(0, u.flash.material.opacity - dt * 14); if (u.glowMats) { const pu = 1.5 + .45 * Math.sin(S.T * 3.2); for (const gm of u.glowMats) { if (gm.emissiveIntensity !== undefined) gm.emissiveIntensity = pu; if (u.rainbow) { gm.color.setHSL((S.T * .25) % 1, .9, .55); if (gm.emissive) gm.emissive.copy(gm.color); } } } u.flash2.rotation.z = u.flash.rotation.z + .8;
    $('scope').style.display = (w && w.scope && adsK > .85) ? 'block' : 'none';
  };
  C.updateCrosshair = function () {
    const w = C.curW(), ppd = innerHeight / camera.fov, sp = C.currentSpread(), gap = 5 + sp * ppd + (P.chPulse || 0) * 7; P.chPulse = Math.max(0, (P.chPulse || 0) - .12); const ch = $('ch'); ch.style.setProperty('--g', gap + 'px'); ch.style.opacity = (!P.alive || !w || (w.scope && P.zoom > w.zoom * .9)) ? 0 : 1;
  };
  C.lookScale = () => V.adsScale(hipV(), P.zoom);
  C.renderFrame = function () {
    renderer.clear(); if (S.mode === 'menu') { renderer.render(pvScene, pvCam); return; }
    renderer.render(scene, camera); renderer.clearDepth(); renderer.render(vmScene, vmCam);
  };
})(window.VAL);
