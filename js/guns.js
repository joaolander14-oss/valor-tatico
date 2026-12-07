// Modelos 3D das 5 armas (primeira pessoa) — procedurais, apontando para -Z, origem na empunhadura.
(function (V) {
  const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.45, metalness: 0.7 }, o || {}));
  const EM = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.6 });
  function box(g, w, h, d, m, x, y, z, rx) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); if (rx) o.rotation.x = rx; g.add(o); return o; }
  function cyl(g, r, len, m, x, y, z, seg) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg || 12), m); o.rotation.x = Math.PI / 2; o.position.set(x, y, z); g.add(o); return o; }

  // ---- skins de arma: cor do corpo, cor do cristal/energia, metal ----
  V.SKINS = [
    { id: 'cristal', name: 'Cristal (padrão)', body: 0x222a38, dark: 0x10141c, glow: 0, metal: .75, rough: .35 },
    { id: 'neon', name: 'Neon Rosa', body: 0x2a1030, dark: 0x120818, glow: 0xff3ad0, metal: .8, rough: .3 },
    { id: 'gelo', name: 'Gelo Polar', body: 0x6a8cb0, dark: 0x2a3f58, glow: 0xaee8ff, metal: .6, rough: .25 },
    { id: 'lava', name: 'Lava Viva', body: 0x2a1410, dark: 0x120806, glow: 0xff5a1f, metal: .7, rough: .5 },
    { id: 'toxico', name: 'Tóxico', body: 0x1c2a14, dark: 0x0a1206, glow: 0x7dff3a, metal: .6, rough: .45 },
    { id: 'ouro', name: 'Ouro Real', body: 0xc89b2c, dark: 0x6a4a10, glow: 0xffe27a, metal: 1, rough: .2 },
    { id: 'plat', name: 'Platina', body: 0xc9d4de, dark: 0x6a7684, glow: 0x8fe8ff, metal: 1, rough: .15 },
    { id: 'sangue', name: 'Sangue', body: 0x3a0a10, dark: 0x180408, glow: 0xff2438, metal: .7, rough: .4 },
    { id: 'nebulosa', name: 'Nebulosa', body: 0x1c1440, dark: 0x0a0720, glow: 0xa66bff, metal: .8, rough: .3 },
    { id: 'vacuo', name: 'Vácuo', body: 0x050507, dark: 0x000000, glow: 0xffffff, metal: .9, rough: .2 },
    { id: 'oceano', name: 'Oceano', body: 0x0f3a52, dark: 0x061c2a, glow: 0x3de0ff, metal: .7, rough: .3 },
    { id: 'sakura', name: 'Sakura', body: 0xf0b8cc, dark: 0x8a4a62, glow: 0xff7ab0, metal: .5, rough: .4 },
    { id: 'eletrico', name: 'Elétrico', body: 0x2a2a10, dark: 0x101004, glow: 0xfff04a, metal: .8, rough: .3 },
    { id: 'obsidiana', name: 'Obsidiana', body: 0x14101a, dark: 0x06040a, glow: 0xb040ff, metal: 1, rough: .1 },
    { id: 'esmeralda', name: 'Esmeralda', body: 0x0f4a32, dark: 0x06241a, glow: 0x38ffb0, metal: .8, rough: .25 },
    { id: 'arco', name: 'Arco-íris', body: 0x20222a, dark: 0x0c0d12, glow: -1, metal: .8, rough: .3 },
  ];
  V.SKIN = {}; V.SKINS.forEach(k => V.SKIN[k.id] = k);
  const KCOL = { pistol: 0x38e8d8, smg: 0x7dff7a, shotgun: 0xffa030, rifle: 0xff4655, sniper: 0xc07bff, dmr: 0xffe14a, lmg: 0xff7a3d };
  V.skinMap = (function () { try { return JSON.parse(localStorage.vtSkins || '{}') || {}; } catch (e) { return {}; } })();
  V.skinOf = id => V.skinMap[id] || V.skinMap._all || 'cristal';
  V.saveSkins = () => { try { localStorage.vtSkins = JSON.stringify(V.skinMap); } catch (e) { } };
  const RECV = { pistol: [.06, -.09, .18], revolver: [.075, -.1, .2], smg: [.07, -.12, .28], rifle: [.075, -.1, .4], sniper: [.065, -.1, .5], dmr: [.075, -.1, .4], shotgun: [.065, -.06, .3], lmg: [.075, -.1, .42] };
  // cristais energéticos: núcleo no corpo, estilhaços na boca, faixas de energia e cristal no pente
  function crystals(g, model, glow, muzzleZ, hueMats) {
    const [ty, cz, len] = RECV[model] || RECV.rifle, gm = (o) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color: glow, emissive: glow, emissiveIntensity: 1.7, roughness: .15, metalness: .2 }, o || {})); hueMats.push(m); return m; };
    const shell = () => { const m = new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: .22, blending: THREE.AdditiveBlending, depthWrite: false }); hueMats.push(m); return m; };
    const shard = (r, l, x, y, z, rx, rz) => { const geo = new THREE.OctahedronGeometry(r, 0); const o = new THREE.Mesh(geo, gm()); o.scale.set(1, 1, l / r); o.position.set(x, y, z); if (rx) o.rotation.x = rx; if (rz) o.rotation.z = rz; g.add(o); const h = new THREE.Mesh(geo, shell()); h.scale.set(1.9, 1.9, l / r * 1.5); h.position.copy(o.position); h.rotation.copy(o.rotation); g.add(h); return o; };
    shard(.014, len * .4, .034, .03, cz - len * .05); shard(.014, len * .4, -.034, .03, cz - len * .05); shard(.01, len * .22, .03, ty - .005, cz + len * .12, 0, .5); shard(.01, len * .22, -.03, ty - .005, cz - len * .02, 0, -.5);
    shard(.011, .07, .015, .02, muzzleZ + .05, 0, .35); shard(.011, .07, -.015, .02, muzzleZ + .05, 0, -.35);
    const strip = (x, y, z, l) => { const b = new THREE.Mesh(new THREE.BoxGeometry(.006, .008, l), gm({ roughness: .5 })); b.position.set(x, y, z); g.add(b); };
    strip(.027, .02, cz, len * .9); strip(-.027, .02, cz, len * .9); strip(.0, .002, (cz + muzzleZ) / 2 - .05, Math.abs(muzzleZ - cz) * .6);
    if (model !== 'pistol' && model !== 'revolver') { const m = new THREE.Mesh(new THREE.OctahedronGeometry(.02, 0), gm()); m.scale.set(.8, 2.4, 1.2); m.position.set(0, -.12, cz + .02); g.add(m); }
  }

  V.buildGun = function (w, skinId) {
    const sk = V.SKIN[skinId || V.skinOf(w.id)] || V.SKIN.cristal, glow = sk.glow > 0 ? sk.glow : (sk.glow === -1 ? 0xff4040 : (KCOL[w.klass] || 0x38e8d8)), hueMats = [];
    const g = new THREE.Group(), steel = M(sk.body, { metalness: sk.metal, roughness: sk.rough }), dark = M(sk.dark, { roughness: 0.55, metalness: Math.min(1, sk.metal + .1) }), acc = EM(glow); hueMats.push(acc); let adsY = -0.1;
    const parts = {}; let muzzleZ = -0.3, gripL = [0, -0.02, -0.18];
    switch (w.model) {
      case 'pistol': adsY = -0.06;
        box(g, 0.034, 0.04, 0.21, steel, 0, 0.035, -0.09); box(g, 0.03, 0.03, 0.17, dark, 0, 0.0, -0.07);
        box(g, 0.03, 0.1, 0.045, dark, 0, -0.05, 0.0, 0.18); box(g, 0.008, 0.012, 0.06, acc, 0, 0.058, -0.05);
        cyl(g, 0.009, 0.05, steel, 0, 0.035, -0.21); muzzleZ = -0.24; gripL = [0, -0.07, -0.01]; break;
      case 'revolver': adsY = -0.085;
        cyl(g, 0.038, 0.07, steel, 0, 0.03, -0.07); cyl(g, 0.014, 0.26, steel, 0, 0.045, -0.2); box(g, 0.026, 0.02, 0.24, dark, 0, 0.012, -0.19);
        box(g, 0.03, 0.11, 0.05, dark, 0, -0.05, 0.01, 0.3); box(g, 0.012, 0.025, 0.012, acc, 0, 0.085, -0.31);
        box(g, 0.02, 0.03, 0.05, steel, 0, 0.065, 0.02); muzzleZ = -0.34; gripL = [0, -0.07, 0.0]; break;
      case 'smg': adsY = -0.075;
        box(g, 0.05, 0.075, 0.3, steel, 0, 0.02, -0.12); box(g, 0.036, 0.04, 0.22, dark, 0, 0.015, -0.34); cyl(g, 0.011, 0.1, steel, 0, 0.015, -0.46);
        box(g, 0.034, 0.16, 0.05, dark, 0, -0.1, -0.1, 0.12); box(g, 0.03, 0.09, 0.045, dark, 0, -0.06, 0.04, 0.2);
        box(g, 0.036, 0.05, 0.14, steel, 0, 0.02, 0.2); box(g, 0.01, 0.02, 0.2, acc, 0.026, 0.03, -0.12); box(g, 0.02, 0.025, 0.06, dark, 0, 0.072, -0.1);
        muzzleZ = -0.51; gripL = [0, -0.03, -0.34]; break;
      case 'rifle': adsY = -0.118;
        box(g, 0.052, 0.085, 0.38, steel, 0, 0.02, -0.1); box(g, 0.045, 0.06, 0.3, dark, 0, 0.012, -0.44); cyl(g, 0.012, 0.22, steel, 0, 0.012, -0.7);
        cyl(g, 0.02, 0.06, dark, 0, 0.012, -0.8);
        box(g, 0.036, 0.15, 0.06, dark, 0, -0.1, -0.2, 0.28); box(g, 0.03, 0.1, 0.045, dark, 0, -0.065, 0.06, 0.2);
        box(g, 0.05, 0.075, 0.24, steel, 0, 0.0, 0.32); box(g, 0.054, 0.018, 0.16, acc, 0, 0.065, -0.36);
        box(g, 0.05, 0.05, 0.07, dark, 0, 0.1, -0.1); box(g, 0.012, 0.018, 0.012, EM(0xff2030), 0, 0.118, -0.12);
        muzzleZ = -0.84; gripL = [0, -0.02, -0.46]; break;
      case 'sniper': adsY = -0.115;
        box(g, 0.056, 0.09, 0.5, steel, 0, 0.015, -0.1); cyl(g, 0.014, 0.55, steel, 0, 0.02, -0.62); box(g, 0.05, 0.07, 0.4, dark, 0, 0.015, -0.4);
        cyl(g, 0.034, 0.34, dark, 0, 0.115, -0.14); cyl(g, 0.045, 0.06, dark, 0, 0.115, -0.3); cyl(g, 0.04, 0.05, dark, 0, 0.115, 0.04);
        const lens = cyl(g, 0.03, 0.004, EM(0x4af0ff), 0, 0.115, 0.07); lens.material.emissiveIntensity = 0.4;
        box(g, 0.02, 0.05, 0.03, steel, 0, 0.07, -0.05); box(g, 0.02, 0.05, 0.03, steel, 0, 0.07, -0.25);
        box(g, 0.035, 0.12, 0.05, dark, 0, -0.08, 0.0, 0.2); box(g, 0.055, 0.1, 0.3, dark, 0, -0.005, 0.38);
        box(g, 0.012, 0.012, 0.07, steel, 0.045, 0.045, 0.05).rotation.z = 0.3; box(g, 0.058, 0.02, 0.5, acc, 0, 0.065, -0.1);
        muzzleZ = -0.93; gripL = [0, -0.02, -0.4]; break;
      case 'dmr':
        adsY = -0.12; box(g, 0.052, 0.085, 0.38, steel, 0, 0.02, -0.1); box(g, 0.045, 0.06, 0.3, dark, 0, 0.012, -0.44); cyl(g, 0.012, 0.3, steel, 0, 0.012, -0.78);
        box(g, 0.036, 0.12, 0.05, dark, 0, -0.09, -0.2, 0.2); box(g, 0.03, 0.1, 0.045, dark, 0, -0.065, 0.06, 0.2); box(g, 0.05, 0.075, 0.26, steel, 0, 0.0, 0.33);
        cyl(g, 0.026, 0.2, dark, 0, 0.105, -0.12); box(g, 0.054, 0.018, 0.16, acc, 0, 0.065, -0.4); muzzleZ = -0.93; gripL = [0, -0.02, -0.46]; break;
      case 'shotgun':
        adsY = -0.095; box(g, 0.054, 0.08, 0.3, steel, 0, 0.02, -0.06); cyl(g, 0.02, 0.5, steel, 0, 0.035, -0.45); cyl(g, 0.017, 0.4, dark, 0, -0.005, -0.4);
        box(g, 0.05, 0.05, 0.18, M(0x6a4a2c, { metalness: 0.1, roughness: 0.8 }), 0, -0.012, -0.3); box(g, 0.03, 0.1, 0.045, dark, 0, -0.065, 0.06, 0.2); box(g, 0.05, 0.08, 0.28, M(0x6a4a2c, { metalness: 0.1, roughness: 0.8 }), 0, 0.0, 0.3);
        box(g, 0.012, 0.015, 0.012, acc, 0, 0.062, -0.68); muzzleZ = -0.72; gripL = [0, -0.02, -0.3]; break;
      case 'lmg':
        adsY = -0.115; box(g, 0.06, 0.09, 0.42, steel, 0, 0.02, -0.1); box(g, 0.05, 0.07, 0.32, dark, 0, 0.012, -0.5); cyl(g, 0.014, 0.3, steel, 0, 0.012, -0.84); cyl(g, 0.026, 0.1, dark, 0, 0.012, -1.0);
        box(g, 0.14, 0.12, 0.12, M(0x3a3f2a), 0, -0.1, -0.12); box(g, 0.036, 0.1, 0.05, dark, 0, -0.07, 0.06, 0.2); box(g, 0.056, 0.08, 0.3, steel, 0, 0.0, 0.36);
        box(g, 0.056, 0.02, 0.4, acc, 0, 0.07, -0.3); box(g, 0.012, 0.05, 0.012, steel, 0.03, -0.05, -0.8); box(g, 0.012, 0.05, 0.012, steel, -0.03, -0.05, -0.8); muzzleZ = -1.05; gripL = [0, -0.02, -0.5]; break;
    }
    crystals(g, w.model, glow, muzzleZ, hueMats);
    // clarão de boca
    const flash = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    flash.position.set(0, 0.02, muzzleZ - 0.03); g.add(flash);
    const flash2 = flash.clone(); flash2.rotation.z = Math.PI / 4; flash2.material = flash.material; g.add(flash2);
    g.scale.setScalar(w.scale || 1); g.userData = { flash, flash2, muzzleZ, gripL, gripR: [0, -0.06, 0.0], adsY, glowMats: hueMats, rainbow: sk.glow === -1 };
    return g;
  };

  // braço (cilindro) entre dois pontos
  V.limbBetween = function (a, b, r, mat) {
    const dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.8, len, 10), mat);
    m.position.copy(a).addScaledVector(dir, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()); return m;
  };
})(window.VAL);
