// Modelos 3D das 5 armas (primeira pessoa) — procedurais, apontando para -Z, origem na empunhadura.
(function (V) {
  const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.45, metalness: 0.7 }, o || {}));
  const EM = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.6 });
  function box(g, w, h, d, m, x, y, z, rx) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); if (rx) o.rotation.x = rx; g.add(o); return o; }
  function cyl(g, r, len, m, x, y, z, seg) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg || 12), m); o.rotation.x = Math.PI / 2; o.position.set(x, y, z); g.add(o); return o; }

  V.buildGun = function (w) {
    const g = new THREE.Group(), steel = M(0x2a2d33), dark = M(0x14161a, { roughness: 0.6 }), acc = EM(new THREE.Color().setHSL((w.tint || 0) / 360, 0.85, 0.55).getHex()); let adsY = -0.1;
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
    // clarão de boca
    const flash = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    flash.position.set(0, 0.02, muzzleZ - 0.03); g.add(flash);
    const flash2 = flash.clone(); flash2.rotation.z = Math.PI / 4; flash2.material = flash.material; g.add(flash2);
    g.scale.setScalar(w.scale || 1); g.userData = { flash, flash2, muzzleZ, gripL, gripR: [0, -0.06, 0.0], adsY };
    return g;
  };

  // braço (cilindro) entre dois pontos
  V.limbBetween = function (a, b, r, mat) {
    const dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.8, len, 10), mat);
    m.position.copy(a).addScaledVector(dir, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()); return m;
  };
})(window.VAL);
