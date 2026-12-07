// Personagens 3D procedurais: corpo articulado com proporções diferentes por agente.
(function (V) {
  const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.65, metalness: 0.15 }, o || {}));
  const E = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.4, roughness: 0.4 });

  // membro cilíndrico com pivô no topo (gira em torno da articulação)
  function limb(rt, rb, len, mat, seg) {
    const g = new THREE.CylinderGeometry(rt, rb, len, seg || 10); g.translate(0, -len / 2, 0);
    const m = new THREE.Mesh(g, mat); m.castShadow = true; return m;
  }
  function box(w, h, d, mat, x, y, z, parent) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true; if (parent) parent.add(m); return m;
  }
  function sph(r, mat, x, y, z, parent, sx, sy, sz) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat); m.position.set(x || 0, y || 0, z || 0);
    m.scale.set(sx || 1, sy || 1, sz || 1); m.castShadow = true; if (parent) parent.add(m); return m;
  }

  // team: cor de identificação (listra no peito / ombro) — 0x4aa8ff aliado, 0xff4655 inimigo
  V.makeAgent = function (def, teamColor) {
    def = Object.assign({}, def, (V.LOOK || {})[def.id] || {});
    const root = new THREE.Group(); const j = {};
    const suit = M(def.suit), armor = M(def.armor, { roughness: 0.5, metalness: 0.3 }), skin = M(def.skin, { roughness: 0.8, metalness: 0 });
    const accent = E(def.accent), team = E(teamColor || def.accent), hair = M(def.hair, { roughness: 0.9, metalness: 0 });
    const boot = M(0x16181c, { roughness: 0.8 }), glove = M(0x1a1c20, { roughness: 0.7 });
    const b = def.b, hw = def.hw, sw = def.sw;

    // ---- quadril ----
    const hips = new THREE.Group(); hips.position.y = 0.93; root.add(hips); j.hips = hips;
    box(0.34 * hw, 0.16, 0.22 + 0.02 * b, suit, 0, 0, 0, hips);                       // pélvis
    box(0.36 * hw, 0.04, 0.24 + 0.02 * b, armor, 0, 0.07, 0, hips);                    // cinto
    box(0.05, 0.04, 0.012, accent, 0, 0.07, -0.125 - 0.01 * b, hips);                  // fivela luminosa
    box(0.08, 0.1, 0.06, armor, 0.2 * hw, -0.02, 0.0, hips); box(0.08, 0.1, 0.06, armor, -0.2 * hw, -0.02, 0.0, hips); // bolsos

    // ---- pernas: coxa, joelho (pivô), canela, bota ----
    ['L', 'R'].forEach((s, i) => {
      const sg = i === 0 ? -1 : 1;
      const leg = new THREE.Group(); leg.position.set(sg * 0.095 * hw, -0.04, 0); hips.add(leg);
      leg.add(limb(0.092 * b, 0.068 * b, 0.45, suit));
      const knee = new THREE.Group(); knee.position.y = -0.45; leg.add(knee);
      sph(0.066 * b, armor, 0, 0, -0.04, knee, 1, 1, 0.8);                             // joelheira
      knee.add(limb(0.064 * b, 0.045 * b, 0.42, suit));
      const foot = new THREE.Group(); foot.position.y = -0.42; knee.add(foot);
      box(0.1 * b + 0.02, 0.09, 0.27, boot, 0, -0.035, -0.05, foot);                   // bota
      box(0.09 * b + 0.02, 0.05, 0.08, armor, 0, -0.07, -0.17, foot);                  // biqueira
      j['leg' + s] = leg; j['knee' + s] = knee;
    });

    // ---- tronco: abdômen + peitoral afilado (V) ----
    const torso = new THREE.Group(); torso.position.y = 0.08; hips.add(torso); j.torso = torso;
    const abs = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * def.chest, 0.15 * hw, 0.2, 10), suit);
    abs.position.y = 0.12; abs.scale.z = 0.7; abs.castShadow = true; torso.add(abs);
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * sw * def.chest, 0.14 * def.chest, 0.34, 10), suit);
    chest.position.y = 0.37; chest.scale.z = 0.62; chest.castShadow = true; torso.add(chest);
    // colete tático (placas frente/costas) + listra do time
    box(0.27 * sw * def.chest, 0.28, 0.05, armor, 0, 0.36, -0.1 * def.chest - 0.025, torso);
    box(0.25 * sw * def.chest, 0.26, 0.05, armor, 0, 0.36, 0.1 * def.chest + 0.025, torso);
    box(0.03, 0.2, 0.012, team, -0.07 * sw, 0.38, -0.2 * def.chest - 0.0, torso);
    box(0.1, 0.018, 0.012, accent, 0.05, 0.34, -0.153 * def.chest - 0.03, torso);
    // pescoço
    const neck = limb(0.05, 0.055, 0.1, skin, 8); neck.position.y = 0.6; torso.add(neck);

    // ---- braços ----
    ['L', 'R'].forEach((s, i) => {
      const sg = i === 0 ? -1 : 1;
      const arm = new THREE.Group(); arm.position.set(sg * (0.2 * sw * def.chest + 0.07), 0.53, 0); torso.add(arm);
      sph(0.075 * b + 0.01, armor, 0, 0.01, 0, arm);                                    // ombro
      arm.add(limb(0.062 * b, 0.05 * b, 0.28, suit));
      const el = new THREE.Group(); el.position.y = -0.28; arm.add(el);
      sph(0.05 * b, armor, 0, 0, 0, el);
      el.add(limb(0.05 * b, 0.04 * b, 0.26, suit));
      const hand = new THREE.Group(); hand.position.y = -0.27; el.add(hand);
      box(0.085, 0.09, 0.1, glove, 0, -0.03, 0, hand);                                  // luva
      j['arm' + s] = arm; j['elbow' + s] = el; j['hand' + s] = hand;
    });

    // ---- cabeça ----
    const head = new THREE.Group(); head.position.y = 0.7; torso.add(head); j.head = head;
    const hd = def.hd;
    sph(0.105 * hd, skin, 0, 0.1 * hd, 0, head, 1, 1.12, 1.05);                         // crânio
    box(0.1 * hd, 0.06 * hd, 0.09 * hd, skin, 0, 0.02 * hd, -0.04 * hd, head);          // mandíbula
    box(0.02, 0.035, 0.03, skin, 0, 0.09 * hd, -0.115 * hd, head);                      // nariz
    box(0.1 * hd, 0.025, 0.01, E(0x101418), 0, 0.125 * hd, -0.1 * hd, head);            // sombra dos olhos
    const gear = def.gear;
    if (gear === 'visor') {
      box(0.205 * hd, 0.05 * hd, 0.05, E(def.accent), 0, 0.125 * hd, -0.092 * hd, head);
      sph(0.108 * hd, hair, 0, 0.14 * hd, 0.012, head, 1, 0.75, 1.0);
      box(0.12 * hd, 0.03, 0.2 * hd, hair, 0, 0.215 * hd, 0.0, head);
    } else if (gear === 'helmet') {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.125 * hd, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), armor);
      dome.position.set(0, 0.115 * hd, 0); dome.castShadow = true; head.add(dome);
      box(0.22 * hd, 0.04, 0.05, E(0x111111), 0, 0.12 * hd, -0.105 * hd, head);          // fenda do visor
      box(0.02, 0.08, 0.2 * hd, accent.clone(), 0, 0.235 * hd, 0, head);                  // crista
      box(0.24 * hd, 0.03, 0.04, armor, 0, 0.035 * hd, -0.095 * hd, head);                // protetor facial
    } else if (gear === 'hood') {
      sph(0.135 * hd, M(def.armor, { roughness: 0.95, metalness: 0 }), 0, 0.105 * hd, 0.012, head, 1, 1.12, 1.08);
      box(0.17 * hd, 0.11 * hd, 0.05, M(0x0c0c10), 0, 0.045 * hd, -0.1 * hd, head);       // máscara
      box(0.02, 0.02, 0.012, E(def.accent), -0.035 * hd, 0.125 * hd, -0.122 * hd, head);
      box(0.02, 0.02, 0.012, E(def.accent), 0.035 * hd, 0.125 * hd, -0.122 * hd, head);
    } else if (gear === 'mohawk') {
      for (let k = 0; k < 7; k++) box(0.025, 0.07 - Math.abs(k - 3) * 0.006, 0.04, hair, 0, 0.215 * hd, (-0.08 + k * 0.027) * hd, head);
      const pony = limb(0.03, 0.015, 0.2, hair, 6); pony.position.set(0, 0.19 * hd, 0.12 * hd); pony.rotation.x = -0.5; head.add(pony);
      box(0.2 * hd, 0.02, 0.1, E(def.accent), 0, 0.2 * hd, -0.06 * hd, head);              // faixa
    } else if (gear === 'goggles') {
      sph(0.11 * hd, hair, 0, 0.14 * hd, 0.015, head, 1, 0.8, 1.0);
      box(0.22 * hd, 0.06 * hd, 0.05, M(0x15181d), 0, 0.125 * hd, -0.09 * hd, head);
      box(0.07 * hd, 0.045 * hd, 0.02, E(def.accent), -0.052 * hd, 0.125 * hd, -0.12 * hd, head); box(0.07 * hd, 0.045 * hd, 0.02, E(def.accent), 0.052 * hd, 0.125 * hd, -0.12 * hd, head);
      box(0.015, 0.4 * hd, 0.015, hair, 0.1 * hd, 0.0, 0.1 * hd, head);
    } else if (gear === 'mask') {
      sph(0.108 * hd, M(0x1a1a1e), 0, 0.15 * hd, 0.01, head, 1, 0.85, 1.0);
      box(0.17 * hd, 0.1 * hd, 0.06, M(def.armor), 0, 0.03 * hd, -0.085 * hd, head);
      box(0.2 * hd, 0.03 * hd, 0.02, E(def.accent), 0, 0.12 * hd, -0.11 * hd, head);
      box(0.12 * hd, 0.02, 0.02, E(def.accent), 0, 0.03 * hd, -0.125 * hd, head);
    } else if (gear === 'cap') {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.116 * hd, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), M(def.armor));
      dome.position.set(0, 0.145 * hd, 0); dome.castShadow = true; head.add(dome);
      box(0.15 * hd, 0.012, 0.11, M(def.armor), 0, 0.15 * hd, -0.14 * hd, head);          // aba
      box(0.21 * hd, 0.05, 0.05, accent, 0, 0.065 * hd, -0.07 * hd, head);                // bandana
      sph(0.1 * hd, hair, 0, 0.12 * hd, 0.035, head, 1, 0.8, 0.9);
    } else if (gear === 'headset') {
      sph(0.108 * hd, hair, 0, 0.14 * hd, 0.012, head, 1, 0.8, 1.02);
      [-1, 1].forEach(sg => { const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 12), armor); cup.rotation.z = Math.PI / 2; cup.position.set(sg * 0.108 * hd, 0.1 * hd, 0); head.add(cup); box(0.012, 0.02, 0.02, E(def.accent), sg * 0.132 * hd, 0.1 * hd, 0, head); });
      const mic = limb(0.008, 0.008, 0.1, M(0x111111), 5); mic.position.set(0.12 * hd, 0.08 * hd, -0.02); mic.rotation.set(-1.3, 0, 0.4); head.add(mic); sph(0.015, E(def.accent), 0.14 * hd, 0.0, -0.1, head);
    } else if (gear === 'beret') {
      sph(0.11 * hd, hair, 0, 0.12 * hd, 0.012, head, 1, 0.8, 1.02); sph(0.125 * hd, M(def.armor), 0.02, 0.2 * hd, 0.0, head, 1, 0.3, 1.05); box(0.02, 0.04, 0.02, accent, 0.0, 0.245 * hd, 0.0, head);
    } else if (gear === 'halfmask') {
      sph(0.108 * hd, hair, 0, 0.14 * hd, 0.012, head, 1, 0.85, 1.02); box(0.2 * hd, 0.08 * hd, 0.07, M(def.armor), 0, 0.02 * hd, -0.082 * hd, head); box(0.14 * hd, 0.012, 0.012, E(def.accent), 0, 0.03 * hd, -0.12 * hd, head);
    } else if (gear === 'tiara') {
      sph(0.108 * hd, hair, 0, 0.14 * hd, 0.012, head, 1, 0.85, 1.02); const tb = new THREE.Mesh(new THREE.TorusGeometry(0.105 * hd, 0.009, 6, 20), E(def.accent)); tb.rotation.x = Math.PI / 2; tb.position.set(0, 0.2 * hd, 0); tb.scale.set(1, 1.05, 1); head.add(tb); const gm = new THREE.Mesh(new THREE.OctahedronGeometry(0.025), E(def.accent)); gm.position.set(0, 0.215 * hd, -0.105 * hd); head.add(gm);
    } else if (gear === 'horns') {
      sph(0.108 * hd, hair, 0, 0.14 * hd, 0.012, head, 1, 0.8, 1.02); [-1, 1].forEach(sg => { const h = limb(0.03, 0.004, 0.2, M(def.armor, { metalness: .6 }), 7); h.position.set(sg * 0.08 * hd, 0.24 * hd, 0); h.rotation.set(Math.PI, 0, sg * 0.7); head.add(h); box(0.035, 0.015, 0.035, accent, sg * 0.085 * hd, 0.22 * hd, 0, head); });
    } else if (gear === 'none') { /* só cabelo */ }
    // cabelo por estilo (quando o equipamento não traz cabelo próprio)
    const hs = def.hairStyle;
    if (hs) {
      if (hs === 'short') sph(0.112 * hd, hair, 0, 0.15 * hd, 0.012, head, 1, 0.82, 1.03);
      else if (hs === 'long') { sph(0.112 * hd, hair, 0, 0.15 * hd, 0.02, head, 1, 0.85, 1.05); const l = limb(0.1 * hd, 0.05 * hd, 0.36, hair, 8); l.position.set(0, 0.2 * hd, 0.07 * hd); l.scale.z = 0.5; head.add(l); }
      else if (hs === 'bob') { sph(0.125 * hd, hair, 0, 0.12 * hd, 0.02, head, 1, 0.95, 1.1); box(0.2 * hd, 0.05 * hd, 0.01, hair, 0, 0.23 * hd, -0.1 * hd, head); }
      else if (hs === 'bun') { sph(0.11 * hd, hair, 0, 0.15 * hd, 0.015, head, 1, 0.82, 1.03); sph(0.06 * hd, hair, 0, 0.3 * hd, 0.02, head); }
      else if (hs === 'braid') { sph(0.112 * hd, hair, 0, 0.15 * hd, 0.015, head, 1, 0.85, 1.04); const br = limb(0.04, 0.02, 0.4, hair, 6); br.position.set(0, 0.17 * hd, 0.11 * hd); br.rotation.x = -0.15; head.add(br); sph(0.025, E(def.accent), 0, -0.2, 0.15 * hd, head); }
      else if (hs === 'spiky') { sph(0.108 * hd, hair, 0, 0.14 * hd, 0.012, head, 1, 0.8, 1.02); for (let k = 0; k < 7; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 5), hair); const a = k / 7 * 6.283; c.position.set(Math.cos(a) * 0.07 * hd, 0.24 * hd, Math.sin(a) * 0.07 * hd); c.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); head.add(c); } }
      else if (hs === 'afro') sph(0.16 * hd, hair, 0, 0.17 * hd, 0.03, head, 1, 0.95, 1.0);
      else if (hs === 'tail') { sph(0.11 * hd, hair, 0, 0.15 * hd, 0.015, head, 1, 0.83, 1.03); const tl = limb(0.04, 0.012, 0.34, hair, 6); tl.position.set(0, 0.23 * hd, 0.1 * hd); tl.rotation.x = -0.9; head.add(tl); }
      else if (hs === 'bald') { /* nada */ }
    }
    // rosto: olhos com íris colorida + sobrancelha + boca (se o equipamento não cobre)
    if (!['visor', 'hood', 'goggles', 'mask', 'halfmask'].includes(gear)) {
      [-1, 1].forEach(sg => { box(0.034 * hd, 0.02 * hd, 0.01, M(0xf2f2f2, { roughness: .4, metalness: 0 }), sg * 0.04 * hd, 0.11 * hd, -0.112 * hd, head); box(0.016 * hd, 0.02 * hd, 0.012, E(def.eye || def.accent), sg * 0.04 * hd, 0.11 * hd, -0.117 * hd, head); box(0.05 * hd, 0.008, 0.012, hair, sg * 0.04 * hd, 0.14 * hd, -0.112 * hd, head).rotation.z = sg * -0.15; });
      box(0.05 * hd, 0.008, 0.01, M(0x5a2a2a, { roughness: .5, metalness: 0 }), 0, 0.045 * hd, -0.108 * hd, head);
    }

    // ---- extras por agente ----
    if (def.extra === 'scarf') {
      const sc = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.03, 8, 14), E(def.accent)); sc.rotation.x = Math.PI / 2; sc.position.y = 0.62; torso.add(sc);
      box(0.06, 0.28, 0.02, E(def.accent), 0.05, 0.45, 0.11, torso);
    } else if (def.extra === 'pads') {
      [-1, 1].forEach(sg => { sph(0.12, armor, sg * (0.2 * sw * def.chest + 0.08), 0.57, 0, torso, 1, 0.7, 1.1); box(0.14, 0.012, 0.16, accent, sg * (0.2 * sw * def.chest + 0.08), 0.62, 0, torso); });
      box(0.3 * sw, 0.1, 0.12, armor, 0, 0.5, 0.08, torso);
    } else if (def.extra === 'cape') {
      const cape = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, 0.025), M(def.armor, { roughness: 0.95, metalness: 0 })); cape.geometry.translate(0, -0.25, 0);
      cape.position.set(0, 0.58, 0.14); cape.rotation.x = 0.1; cape.castShadow = true; torso.add(cape); j.cape = cape;
    } else if (def.extra === 'belt') {
      box(0.5, 0.025, 0.012, E(def.accent), 0, 0.02, -0.123, torso).rotation.z = 0.5;
      sph(0.045, accent, 0.2, 0.0, -0.1, hips);
    } else if (def.extra === 'tank') {
      [-1, 1].forEach(sg => { const c = limb(0.07, 0.07, 0.5, armor, 10); c.position.set(sg * 0.1, 0.62, 0.2); torso.add(c); box(0.14, 0.03, 0.02, accent, sg * 0.1, 0.4, 0.27, torso); });
      box(0.3, 0.1, 0.1, suit, 0, 0.3, 0.2, torso);
    } else if (def.extra === 'lamp') {
      [-1, 1].forEach(sg => { sph(0.03, E(def.accent), sg * 0.13 * sw, 0.5, -0.12, torso); });
      sph(0.035, E(def.accent), 0, 0.2, -0.12, torso);
    } else if (def.extra === 'wings') {
      [-1, 1].forEach(sg => { const wg = box(0.04, 0.34, 0.22, E(def.accent), sg * 0.16, 0.42, 0.18, torso); wg.rotation.z = sg * 0.35; wg.rotation.x = 0.2; });
    } else if (def.extra === 'backpack') {
      box(0.28, 0.36, 0.16, armor, 0, 0.36, 0.2, torso); box(0.22, 0.12, 0.05, suit, 0, 0.22, 0.3, torso);
      box(0.04, 0.3, 0.012, accent, 0.09, 0.38, 0.285, torso);
    }

    // ---- visual estilizado: ombreiras, linhas de energia, emblema, roupa e acessórios ----
    const glowM = E(def.accent), gl = (w, h, d, x, y, z, par) => box(w, h, d, glowM, x, y, z, par);
    [-1, 1].forEach((sg, i) => {
      const arm = j[i === 0 ? 'armL' : 'armR'], el = j[i === 0 ? 'elbowL' : 'elbowR'], leg = j[i === 0 ? 'legL' : 'legR'], knee = j[i === 0 ? 'kneeL' : 'kneeR'];
      const pd = sph(0.1 * b + 0.02, armor, sg * 0.015, 0.045, 0, arm, 1.15, .62, 1.1); gl(0.14 * b, 0.012, 0.012, sg * .015, .02, -0.1 * b, arm);       // ombreira + friso
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.056 * b, 0.052 * b, 0.1, 10), armor); br.position.y = -0.17; br.castShadow = true; el.add(br);   // braçadeira
      const brg = new THREE.Mesh(new THREE.TorusGeometry(0.055 * b, 0.007, 5, 14), glowM); brg.rotation.x = Math.PI / 2; brg.position.y = -0.12; el.add(brg);
      gl(0.012, 0.3, 0.012, sg * 0.082 * b, -0.18, 0, leg);                                                                                          // linha na coxa
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * b, 0.05 * b, 0.22, 8), armor); sh.position.set(0, -0.2, -0.015); sh.scale.z = 0.9; knee.add(sh);     // caneleira
      gl(0.012, 0.16, 0.012, sg * 0.05 * b, -0.2, -0.062, knee);
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.058 * b, 0.066 * b, 0.07, 8), M(0x101216)); cuff.position.y = -0.36; knee.add(cuff);        // cano da bota
    });
    const em = def.emblem || 'circle', ez = -0.153 * def.chest - 0.035;
    if (em === 'circle') { const r = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.01, 6, 16), glowM); r.position.set(0.06 * sw, 0.45, ez); torso.add(r); }
    else if (em === 'diamond') { const d = box(0.06, 0.06, 0.012, glowM, 0.06 * sw, 0.45, ez, torso); d.rotation.z = Math.PI / 4; }
    else if (em === 'chevron') { const a = box(0.07, 0.014, 0.012, glowM, 0.06 * sw - 0.025, 0.45, ez, torso); a.rotation.z = 0.6; const c = box(0.07, 0.014, 0.012, glowM, 0.06 * sw + 0.025, 0.45, ez, torso); c.rotation.z = -0.6; }
    else if (em === 'bars') { for (let k = 0; k < 3; k++) gl(0.07, 0.012, 0.012, 0.06 * sw, 0.42 + k * 0.025, ez, torso); }
    else if (em === 'cross') { gl(0.07, 0.016, 0.012, 0.06 * sw, 0.45, ez, torso); gl(0.016, 0.07, 0.012, 0.06 * sw, 0.45, ez, torso); }
    else if (em === 'tri') { const t = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.07, 3), glowM); t.rotation.x = Math.PI / 2; t.rotation.z = Math.PI; t.position.set(0.06 * sw, 0.45, ez); torso.add(t); }
    // roupa
    const ot = def.outfit || 'vest', cm = M(def.suit, { roughness: .85, metalness: 0 });
    if (ot === 'jacket' || ot === 'coat') {
      const len = ot === 'coat' ? 0.62 : 0.3;
      [[0, 0.115 * b, 0.0, .3 * hw, len, .02], [-0.16 * hw, 0.115 * b, 0, .02, len, .22], [0.16 * hw, 0.115 * b, 0, .02, len, .22]].forEach(p => { const f = box(p[3], p[4], p[5], cm, p[0], p[1] - p[4] / 2 + 0.02, p[2], hips); });
      const bk = box(0.32 * hw, len * 1.1, 0.02, cm, 0, -len * .55 + 0.05, 0.12 * b, hips); bk.rotation.x = ot === 'coat' ? 0.08 : 0.04; j.coatBack = bk;
      gl(0.32 * hw, 0.012, 0.012, 0, -len * 1.1 + 0.07, 0.125 * b, hips);
      box(0.2 * sw, 0.05, 0.14, cm, 0, 0.64, 0.0, torso);                                                    // gola alta
    } else if (ot === 'hoodie') {
      sph(0.12, cm, 0, 0.62, 0.1, torso, 1.1, .8, 1); box(0.22, 0.1, 0.03, cm, 0, 0.18, -0.14, torso);
    } else if (ot === 'bodysuit') {
      gl(0.012, 0.5, 0.012, -0.1, 0.36, -0.205 * def.chest, torso); gl(0.012, 0.5, 0.012, 0.1, 0.36, -0.205 * def.chest, torso);
    }
    // acessórios extras
    const exs = [def.extra].concat(def.extra2 || []);
    exs.forEach(ex => {
      if (ex === 'drone') { const o = new THREE.Group(); sph(0.06, armor, 0, 0, 0, o); const rg = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.008, 5, 16), glowM); o.add(rg); sph(0.025, glowM, 0, 0, -0.05, o); o.position.set(0.3 * sw, 0.85, 0.05); torso.add(o); j.orb = o; }
      else if (ex === 'blades') { [-1, 1].forEach(sg => { const bl = box(0.025, 0.7, 0.03, M(0x2a2f38, { metalness: .8 }), 0, 0, 0, torso); bl.position.set(sg * 0.05, 0.5, 0.2); bl.rotation.z = sg * 0.7; gl(0.012, 0.5, 0.012, sg * 0.05, 0.5, 0.222, torso).rotation.z = sg * 0.7; }); }
      else if (ex === 'halo') { const h = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.015, 6, 28), glowM); h.position.set(0, 0.5, 0.25); torso.add(h); j.halo = h; }
      else if (ex === 'jetpack') { box(0.3, 0.3, 0.14, armor, 0, 0.38, 0.2, torso); [-1, 1].forEach(sg => { const n = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.1, 8), M(0x15171c)); n.position.set(sg * 0.09, 0.2, 0.22); torso.add(n); sph(0.035, glowM, sg * 0.09, 0.14, 0.22, torso); }); }
      else if (ex === 'cannon') { const c = limb(0.05, 0.04, 0.32, armor, 8); c.position.set(0.3 * sw, 0.7, 0.0); c.rotation.x = Math.PI / 2 + 0.2; torso.add(c); sph(0.045, glowM, 0.3 * sw, 0.7, -0.32, torso); }
      else if (ex === 'bandolier') { const bd = box(0.5, 0.05, 0.012, M(0x3a2e22, { roughness: .9 }), 0, 0.4, -0.16 * def.chest - 0.02, torso); bd.rotation.z = -0.7; for (let k = 0; k < 5; k++) { const bb = box(0.025, 0.05, 0.02, glowM, -0.12 + k * 0.06, 0.4 + (-0.12 + k * 0.06) * -1.2, -0.16 * def.chest - 0.03, torso); bb.rotation.z = -0.7; } }
      else if (ex === 'antenna') { const a = limb(0.006, 0.006, 0.35, M(0x15171c), 5); a.position.set(0.12, 0.5, 0.22); a.rotation.z = -0.2; torso.add(a); sph(0.02, glowM, 0.19, 0.17, 0.22, torso); j.antenna = a; }
      else if (ex === 'shield') { const sd = box(0.04, 0.4, 0.26, armor, 0, 0, 0, torso); sd.position.set(-0.3 * sw, 0.38, -0.02); gl(0.01, 0.34, 0.01, -0.325 * sw, 0.38, -0.02, torso); }
      else if (ex === 'tail') { const tl = box(0.06, 0.6, 0.012, glowM, 0, 0.3, 0.17, torso); tl.rotation.x = 0.15; j.cape = tl; }
    });

    // arma de mão (bots / pose de mira) — modelo simples
    const gun = new THREE.Group(); const gmat = M(0x1b1d22, { roughness: 0.5, metalness: 0.6 });
    box(0.05, 0.08, 0.5, gmat, 0, 0, -0.2, gun); box(0.04, 0.12, 0.05, gmat, 0, -0.08, -0.05, gun); box(0.03, 0.04, 0.1, E(def.accent), 0, 0.05, -0.2, gun);
    gun.visible = false; j.handR.add(gun); gun.position.set(0, -0.05, -0.02); gun.rotation.x = -Math.PI / 2; j.gun = gun;

    root.scale.setScalar(def.h);
    root.userData = { j, def, bw: sw * def.chest };
    return root;
  };

  // pose: t = fase da caminhada, speed 0..1, aim = 0..1 (arma levantada), crouch 0..1
  V.poseAgent = function (root, t, speed, aim, crouch) {
    const j = root.userData.j; const sw = Math.sin(t) * speed, sw2 = Math.sin(t + Math.PI) * speed;
    const cr = crouch || 0;
    j.hips.position.y = 0.93 - cr * 0.28 + Math.abs(Math.cos(t)) * 0.03 * speed;
    j.legL.rotation.x = sw * 0.75 - cr * 0.9; j.legR.rotation.x = sw2 * 0.75 - cr * 0.9;
    j.kneeL.rotation.x = Math.max(0, -sw) * 0.9 + cr * 1.5; j.kneeR.rotation.x = Math.max(0, -sw2) * 0.9 + cr * 1.5;
    j.torso.rotation.x = 0.05 * speed + cr * 0.35; j.torso.rotation.y = Math.sin(t) * 0.12 * speed * (1 - aim);
    j.head.rotation.x = -cr * 0.25;
    // braços: balançam; com mira, dois braços seguram a arma
    const aL = sw2 * 0.6, aR = sw * 0.6;
    j.armL.rotation.set(THREE.MathUtils.lerp(aL, -1.35, aim), 0, THREE.MathUtils.lerp(0.06, -0.38, aim));
    j.armR.rotation.set(THREE.MathUtils.lerp(aR, -1.45, aim), 0, THREE.MathUtils.lerp(-0.06, 0.1, aim));
    j.elbowL.rotation.x = THREE.MathUtils.lerp(-0.2 - Math.max(0, aL) * 0.4, -0.5, aim);
    j.elbowR.rotation.x = THREE.MathUtils.lerp(-0.2 - Math.max(0, aR) * 0.4, -0.25, aim);
    j.gun.visible = aim > 0.3;
    if (j.cape) j.cape.rotation.x = 0.12 + speed * 0.35 + Math.sin(t * 2) * 0.04 * speed;
    const tt = performance.now() / 1000; if (j.orb) { j.orb.position.y = 0.85 + Math.sin(tt * 2) * 0.03; j.orb.rotation.y = tt * 2; } if (j.halo) { j.halo.rotation.z = tt * 1.2; j.halo.rotation.x = Math.sin(tt) * 0.2; } if (j.antenna) j.antenna.rotation.x = Math.sin(tt * 3) * 0.1; if (j.coatBack) j.coatBack.rotation.x = 0.05 + speed * 0.3;
  };
})(window.VAL);
