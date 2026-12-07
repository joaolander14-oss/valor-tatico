// Mapa básico "Cruzamento": spawn atacante (sul), spawn defensor (norte), site A (leste), site B (oeste), meio.
(function (V) {
  function canvasTex(w, h, draw, rep) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.encoding = THREE.sRGBEncoding; if (rep) t.repeat.set(rep, rep); return t;
  }
  const noise = (x, w, h, a) => { for (let i = 0; i < w * h / 30; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? 0 : 255},${Math.random() < .5 ? 0 : 255},${Math.random() < .5 ? 0 : 255},${Math.random() * a})`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); } };

  V.buildMap = function (scene) {
    const solids = [];        // colisão/raios: {x0,x1,y0,y1,z0,z1}
    const tWall = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#d9d2c4'; x.fillRect(0, 0, w, h); noise(x, w, h, .08); x.strokeStyle = 'rgba(70,60,50,.35)'; x.lineWidth = 3; x.strokeRect(2, 2, w - 4, h - 4); x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke(); x.fillStyle = 'rgba(40,150,150,.5)'; x.fillRect(0, h - 28, w, 10); });
    const tDark = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#4a5560'; x.fillRect(0, 0, w, h); noise(x, w, h, .1); x.strokeStyle = 'rgba(0,0,0,.4)'; x.lineWidth = 3; x.strokeRect(2, 2, w - 4, h - 4); x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(0, 0, w, 6); });
    const tCrate = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#b8742f'; x.fillRect(0, 0, w, h); noise(x, w, h, .1); x.strokeStyle = '#5b3513'; x.lineWidth = 10; x.strokeRect(5, 5, w - 10, h - 10); x.beginPath(); x.moveTo(8, 8); x.lineTo(w - 8, h - 8); x.moveTo(w - 8, 8); x.lineTo(8, h - 8); x.lineWidth = 6; x.stroke(); });
    const tFloor = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#6c7178'; x.fillRect(0, 0, w, h); noise(x, w, h, .1); x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 2; x.strokeRect(0, 0, w, h); x.strokeRect(w / 2, 0, 0, h); x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.stroke(); }, 1);
    const mats = {
      wall: new THREE.MeshStandardMaterial({ map: tWall, roughness: .9, metalness: 0 }),
      dark: new THREE.MeshStandardMaterial({ map: tDark, roughness: .8, metalness: .1 }),
      crate: new THREE.MeshStandardMaterial({ map: tCrate, roughness: .85, metalness: 0 }),
      trim: new THREE.MeshBasicMaterial({ color: 0x38e8d8 }),
      trimR: new THREE.MeshBasicMaterial({ color: 0xff4655 }),
    };
    function geo(w, h, d) { // UV proporcional ao tamanho (textura sem esticar)
      const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, S = 3, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
      for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / S, uv.getY(i) * dims[f][1] / S); }
      return g;
    }
    function add(x, z, w, d, h, mat, y0) {
      y0 = y0 || 0; const m = new THREE.Mesh(geo(w, h, d), mats[mat]); m.position.set(x, y0 + h / 2, z); m.castShadow = m.receiveShadow = true; scene.add(m);
      solids.push({ x0: x - w / 2, x1: x + w / 2, y0, y1: y0 + h, z0: z - d / 2, z1: z + d / 2, crate: mat === 'crate' });
      return m;
    }
    function trim(x, z, w, d, y, mat) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, .12, d), mats[mat || 'trim']); m.position.set(x, y, z); scene.add(m); }

    // chão
    tFloor.repeat.set(66 / 4, 82 / 4);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(66, 82), new THREE.MeshStandardMaterial({ map: tFloor, roughness: .95 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    // decalques dos sites
    function siteDecal(x, z, letter, col) {
      const t = canvasTex(256, 256, (c, w, h) => { c.fillStyle = col + '33'; c.fillRect(0, 0, w, h); c.strokeStyle = col; c.lineWidth = 8; c.strokeRect(8, 8, w - 16, h - 16); c.fillStyle = col; c.font = 'bold 150px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(letter, w / 2, h / 2 + 8); });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, z); scene.add(m);
    }
    siteDecal(24, -31, 'A', '#ffcf4a'); siteDecal(-24, -31, 'B', '#4acfff');
    function label(x, z, txt, col, sz) { const t = canvasTex(256, 128, (c, w, h) => { c.fillStyle = col || 'rgba(255,255,255,.55)'; c.font = 'bold 46px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, w / 2, h / 2); }); const m = new THREE.Mesh(new THREE.PlaneGeometry(sz || 8, (sz || 8) / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.025, z); scene.add(m); }
    label(0, 6, 'MEIO'); label(26, 4, 'A LONGO'); label(-26, 4, 'B LONGO'); label(14, 4, 'JARDIM A', null, 7); label(-14, 4, 'JARDIM B', null, 7);
    label(0, 34, 'SPAWN ATACANTE', 'rgba(74,168,255,.6)', 10); label(0, -37, 'SPAWN DEFENSOR', 'rgba(255,70,85,.6)', 10);
    label(20, -10, 'SAGUÃO A', null, 7); label(-20, -10, 'SAGUÃO B', null, 7); label(0, -17, 'TOPO DO MEIO', 'rgba(255,255,255,.4)', 7);
    label(18, -19.5, 'ENTRADA A', null, 5); label(-18, -19.5, 'ENTRADA B', null, 5); label(28, -19.5, 'A LONGO', null, 5); label(-28, -19.5, 'B LONGO', null, 5); label(0, -24, 'CABINE', 'rgba(255,255,255,.4)', 6);
    const sp = (x, z, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .13, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, .015, z); scene.add(m); };
    sp(0, 35, 0x4aa8ff); sp(0, -35, 0xff4655);

    // ---- helpers de parede por retângulo [x0,x1]x[z0,z1]; M espelha em x (lado B) ----
    const W = (x0, x1, z0, z1, h, mat) => add((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, h, mat || 'wall');
    const M = (x0, x1, z0, z1, h, mat) => { W(x0, x1, z0, z1, h, mat); W(-x1, -x0, z0, z1, h, mat); };
    const H = 4.5;
    // paredes externas
    add(0, -40.5, 67, 1, 6, 'dark'); add(0, 40.5, 67, 1, 6, 'dark'); add(-32.5, 0, 1, 82, 6, 'dark'); add(32.5, 0, 1, 82, 6, 'dark');
    trim(0, -40, 66, .1, 3.2); trim(0, 40, 66, .1, 3.2, 'trimR'); trim(-32, 0, .1, 80, 3.2); trim(32, 0, .1, 80, 3.2);

    // ===== SPAWN ATACANTE (z 26..40): 3 saídas estreitas + bafles que cortam a visão =====
    M(2.5, 18.5, 25.25, 26.75, H, 'wall'); M(23.5, 32, 25.25, 26.75, H, 'wall');      // saídas: meio |x|<2.5 e lados 18.5..23.5
    W(-4.5, 4.5, 21.5, 23, H, 'dark'); M(17, 25, 21.5, 23, H, 'dark');                   // bafles à frente das saídas
    // ===== MEIO: corredor |x|<7 com portas laterais e cobertura central =====
    M(7, 8.5, 9, 20, H, 'wall'); M(7, 8.5, -8, 5.5, H, 'wall');                            // porta do meio em z 5.5..9
    W(-2.5, 2.5, -2.5, 2.5, 2.4, 'crate'); W(-1.5, 1.5, 12.5, 14, 1.1, 'crate'); W(-1.5, 1.5, -10, -8.5, 1.1, 'crate'); M(3.5, 5, 2.5, 4, 1.2, 'wall');
    // ===== A LONGO (x 21..32) e JARDIM A (x 8.5..19.5), divididos por D2 com janela baixa =====
    M(19.5, 21, 6.5, 12, H, 'wall'); M(19.5, 21, 2, 6.5, 1.2, 'wall'); M(19.5, 21, -6.5, 2, H, 'wall');
    // gargalos em z=-6: Longo abre em x 28..32, Jardim abre em x 15..19.5
    M(21, 28, -6.5, -5, H, 'dark'); M(8.5, 15, -6.5, -5, H, 'wall');
    // ===== SAGUÃO (z -22..-6): bafles protegem as entradas =====
    M(13, 21, -14.75, -13.25, H, 'wall'); M(25, 32, -14.75, -13.25, H, 'dark');
    M(7, 8.5, -22, -13, H, 'wall');                                                      // fecha o topo do meio, abertura z -13..-8 para o saguão
    // linha dos sites z=-22: entradas curta (16..20) e longa (26..30) para cada site; vão do meio |x|<3
    M(3, 16, -22.75, -21.25, H, 'wall'); M(20, 26, -22.75, -21.25, H, 'wall'); M(30, 32, -22.75, -21.25, H, 'wall');
    // ===== lado defensor =====
    W(-5.5, 5.5, -26.75, -25.25, H, 'dark');                                             // cabine: bafle atrás do vão do meio
    M(4, 9, -30.75, -29.25, H, 'wall');                                                  // topo do spawn defensor (vão central |x|<4)
    M(8.5, 10, -40, -31, H, 'wall');                                                     // laterais do spawn defensor
    // ===== SITES =====
    [[30, -31, 1], [-30, -31, -1]].forEach(p => { add(p[0], p[1], 4, 3, 1.0, 'dark'); add(p[0], -28.3, 3, 1.2, .33, 'dark'); add(p[0], -29.3, 3, .9, .66, 'dark'); });
    add(26, -30, 3.5, 3.5, 2.2, 'crate'); add(20, -27, 2, 2, 1.0, 'crate'); add(30, -37, 3, 3, 3, 'dark'); add(22, -35, 2, 2, 2.2, 'crate'); add(14, -26, 1.6, 3, 1.2, 'crate'); add(17, -36, 3, 1.5, 2.2, 'dark');
    add(-26, -30, 3, 3, 2.2, 'crate'); add(-20, -34, 2, 2, 1.0, 'crate'); add(-30, -37, 4, 3, 3, 'dark'); add(-22, -26, 2, 1.5, 1.0, 'crate'); add(-14, -30, 3, 1.6, 2.2, 'crate'); add(-17, -37, 2, 3, 1.2, 'crate');
    // coberturas espalhadas
    add(-6, 10, 2, 2, 1.0, 'crate'); add(6, -16, 2, 2, 1.0, 'crate'); add(-24, 8, 2.5, 2.5, 2, 'crate'); add(26, 16, 2.5, 2.5, 2, 'crate'); add(14, 0, 3, 1.2, 1.0, 'dark'); add(-14, 12, 1.2, 3, 1.0, 'dark');
    add(-26, -4, 2, 2, 1.0, 'crate'); add(25, -2, 2, 2, 1.0, 'crate'); add(14, 16, 2, 2, 2.0, 'crate'); add(-14, -2, 2, 2, 2.0, 'crate'); add(-16, 30, 2, 2, 1.2, 'crate'); add(16, 30, 2, 2, 1.2, 'crate');
    add(20, -18, 1.5, 1.5, 1.1, 'crate'); add(-20, -18, 1.5, 1.5, 1.1, 'crate'); add(-8, -30, 1.6, 1.6, 1.2, 'crate');
    // faixas neon
    [[3, 16], [20, 26]].forEach(a => { trim((a[0] + a[1]) / 2, -21.2, a[1] - a[0], .05, 3.6); trim(-(a[0] + a[1]) / 2, -21.2, a[1] - a[0], .05, 3.6); });
    trim(0, -25.2, 11, .05, 3.6); trim(-7.7, 5, .05, 8, 3.6); trim(7.7, 5, .05, 8, 3.6);

    // luz
    scene.add(new THREE.HemisphereLight(0xcfe4ff, 0x4a4036, .5));
    const sun = new THREE.DirectionalLight(0xfff0d8, .85); sun.position.set(30, 55, 20); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -50; sc.right = 50; sc.top = 50; sc.bottom = -50; sc.near = 5; sc.far = 130; sun.shadow.bias = -0.0006;
    scene.add(sun);

    const dyn = (x, z, w, d, h, mat) => { const m = add(x, z, w, d, h, mat); return { mesh: m, solid: solids[solids.length - 1] }; };
    const removeDyn = o => { scene.remove(o.mesh); const k = solids.indexOf(o.solid); if (k >= 0) solids.splice(k, 1); };
    return {
      solids, add: dyn, remove: removeDyn, bounds: { x0: -32, x1: 32, z0: -40, z1: 40 },
      sites: { A: { x0: 16, x1: 32, z0: -40, z1: -22.8, plant: [22.5, -25.5] }, B: { x0: -32, x1: -16, z0: -40, z1: -22.8, plant: [-22.5, -25.5] } },
      // variações de rota (waypoints grossos; o A* liga os pontos): longo, jardim, meio
      routeSets: {
        A: [[[26, 30], [26, 16], [26, 0], [30, -9], [28, -18]], [[18, 30], [14, 16], [14, 0], [17, -9], [22, -17], [18, -19]], [[0, 30], [3, 18], [3, 6], [3, -9], [11, -10], [22, -18]]],
        B: [[[-26, 30], [-26, 16], [-26, 0], [-30, -9], [-28, -18]], [[-18, 30], [-14, 16], [-14, 0], [-17, -9], [-22, -17], [-18, -19]], [[0, 30], [-3, 18], [-3, 6], [-3, -9], [-11, -10], [-22, -18]]],
      },
      routes: { A: [[26, 30], [26, 16], [26, 0], [30, -9], [28, -18]], B: [[-26, 30], [-26, 16], [-26, 0], [-30, -9], [-28, -18]] },
      holds: { A: [[25, -25], [18, -30], [29, -26]], B: [[-25, -25], [-18, -30], [-29, -26]], M: [[6.5, -24], [-6.5, -24]] },
      spawns: { A: [[-8, 35], [-4, 35], [0, 35], [4, 35], [8, 35]], D: [[-6, -35], [-3, -35], [0, -35], [3, -35], [6, -35]] },
    };
  };
})(window.VAL);
