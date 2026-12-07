// Dados v2: 50 armas (dados puros), 10 agentes, habilidades, utilitários testáveis.
window.VAL = window.VAL || {};
(function (V) {
  // ---- modelos de classe (padrões de spread/recuo/zoom) ----
  const RIFLE_REC = [[0.5, 0.0], [0.7, 0.1], [0.8, 0.25], [0.85, 0.4], [0.9, 0.5], [0.8, 0.2], [0.7, -0.2], [0.65, -0.5], [0.6, -0.7], [0.6, -0.5], [0.55, -0.1], [0.5, 0.3], [0.5, 0.6]];
  const SMG_REC = [[0.35, 0.15], [0.4, 0.3], [0.45, 0.4], [0.5, 0.2], [0.5, -0.1], [0.5, -0.35], [0.55, -0.5], [0.5, -0.3], [0.5, 0.1], [0.5, 0.35]];
  const NOF = { start: 999, end: 1000, floor: 1 };
  V.CLASSES = {
    pistol: { name: 'Pistola', slot: 'side', model: 'pistol', falloff: { start: 15, end: 30, floor: 0.8 }, spread: { base: 0, move: 3.2, air: 4, shot: 0.35, max: 2.2, crouch: 0.6 }, rec: [[0.9, 0.1], [1.0, -0.2], [1.1, 0.25]], resetT: 0.3, zoom: 1.2, adsSpread: 0.6, equip: 0.4, color: 0x44d6c8 },
    smg: { name: 'Submetralhadora', slot: 'primary', model: 'smg', falloff: { start: 12, end: 25, floor: 0.7 }, spread: { base: 0.15, move: 2.6, air: 4, shot: 0.12, max: 2.4, crouch: 0.7 }, rec: SMG_REC, resetT: 0.35, zoom: 1.4, adsSpread: 0.75, equip: 0.5, color: 0xb36bff },
    shotgun: { name: 'Escopeta', slot: 'primary', model: 'shotgun', falloff: { start: 6, end: 16, floor: 0.2 }, spread: { base: 3.4, move: 2, air: 4, shot: 0, max: 3.4, crouch: 0.8 }, rec: [[3.0, 0.3]], resetT: 0.5, zoom: 1.15, adsSpread: 0.85, equip: 0.6, color: 0xff9a2e },
    rifle: { name: 'Rifle de Assalto', slot: 'primary', model: 'rifle', falloff: NOF, spread: { base: 0, move: 3.6, air: 5, shot: 0.18, max: 2.6, crouch: 0.6 }, rec: RIFLE_REC, resetT: 0.45, zoom: 1.5, adsSpread: 0.7, equip: 0.75, color: 0xff4655 },
    lmg: { name: 'Metralhadora', slot: 'primary', model: 'lmg', falloff: NOF, spread: { base: 0.3, move: 5, air: 6, shot: 0.25, max: 5, crouch: 0.7 }, rec: RIFLE_REC.map(r => [r[0] * 1.15, r[1] * 1.4]), resetT: 0.5, zoom: 1.3, adsSpread: 0.75, equip: 1.1, color: 0xe0c040 },
    dmr: { name: 'Precisão', slot: 'primary', model: 'dmr', falloff: NOF, spread: { base: 0, move: 5, air: 6, shot: 0.5, max: 2, crouch: 0.6 }, rec: [[1.6, 0.2], [1.7, -0.2]], resetT: 0.5, zoom: 1.9, adsSpread: 0.5, equip: 0.8, color: 0x3fb7ff },
    sniper: { name: 'Sniper', slot: 'primary', model: 'sniper', falloff: NOF, spread: { base: 4.2, move: 8, air: 10, shot: 0, max: 4.2, crouch: 0.8 }, rec: [[3.2, 0.2]], resetT: 0.9, zoom: 2.4, adsSpread: 0, scope: true, equip: 1.0, color: 0x6ad65a },
  };
  // [classe, id, nome, cabeça, corpo, perna, cadência, auto, carregador, reserva, recarga, preço, extras]
  const ROWS = [
    ['pistol', 'p9', 'P-9 Padrão', 78, 26, 22, 6.75, 0, 12, 36, 1.5, 0],
    ['pistol', 'xerife', 'Xerife .45', 159, 55, 46, 2.0, 0, 6, 24, 2.2, 800, { model: 'revolver', zoom: 1.35 }],
    ['pistol', 'lince', 'Lince 7', 90, 30, 25, 5.5, 0, 10, 30, 1.6, 400],
    ['pistol', 'compacta', 'Compacta C-3', 70, 22, 19, 8, 0, 15, 45, 1.4, 300],
    ['pistol', 'rajada', 'Rajada B-3', 66, 22, 18, 8.5, 1, 18, 54, 1.8, 500],
    ['pistol', 'titan', 'Titã .50', 195, 75, 60, 1.3, 0, 5, 20, 2.6, 1100, { model: 'revolver', zoom: 1.35 }],
    ['pistol', 'mamba', 'Mamba Auto', 60, 20, 17, 11, 1, 20, 60, 1.7, 600],
    ['pistol', 'fenix', 'Fênix 9mm', 84, 28, 24, 6.2, 0, 14, 42, 1.5, 450],
    ['pistol', 'sombra', 'Sombra S', 80, 27, 23, 5.8, 0, 12, 36, 1.5, 550],
    ['pistol', 'gemea', 'Gêmea', 76, 25, 21, 7.2, 0, 16, 48, 1.6, 500],
    ['pistol', 'as', 'Ás', 100, 33, 28, 4.6, 0, 8, 24, 1.7, 700],
    ['smg', 'spectro', 'Spectro-12', 78, 26, 22, 13.3, 1, 30, 90, 2.25, 1600],
    ['smg', 'vespa', 'Vespa 5', 66, 22, 19, 15, 1, 30, 90, 2.0, 1000],
    ['smg', 'cobra', 'Cobra MP', 82, 27, 23, 11.5, 1, 25, 75, 2.1, 1300],
    ['smg', 'pulga', 'Pulga', 60, 20, 17, 17, 1, 35, 105, 2.3, 900],
    ['smg', 'furao', 'Furão', 88, 29, 25, 10, 1, 25, 75, 2.2, 1400],
    ['smg', 'tufao', 'Tufão', 72, 24, 20, 14, 1, 32, 96, 2.4, 1200],
    ['smg', 'aranha', 'Aranha', 90, 30, 26, 9.5, 1, 20, 60, 2.0, 1500],
    ['smg', 'raio40', 'Raio-40', 70, 23, 20, 16, 1, 40, 120, 2.8, 1100],
    ['shotgun', 'trovao', 'Pump Trovão', 34, 17, 14, 1.1, 0, 5, 20, 2.4, 900, { pellets: 8 }],
    ['shotgun', 'bandido', 'Bandido Duplo', 30, 15, 12, 1.5, 0, 2, 16, 2.6, 800, { pellets: 10 }],
    ['shotgun', 'furia', 'Auto-12 Fúria', 24, 12, 10, 3.6, 1, 8, 24, 2.8, 1900, { pellets: 6 }],
    ['shotgun', 'serrado', 'Cano Serrado', 28, 14, 11, 0.9, 0, 1, 12, 1.8, 700, { pellets: 12 }],
    ['shotgun', 'marreta', 'Marreta', 40, 20, 16, 1.2, 0, 6, 18, 2.6, 1300, { pellets: 7 }],
    ['shotgun', 'tempestade', 'Tempestade', 26, 13, 11, 2.2, 0, 7, 21, 2.5, 1600, { pellets: 9 }],
    ['rifle', 'vanguarda', 'Vanguarda R-9', 160, 40, 34, 9.75, 1, 25, 75, 2.5, 2900],
    ['rifle', 'ranger', 'Ranger A4', 156, 39, 33, 11, 1, 30, 90, 2.4, 2700],
    ['rifle', 'falcao', 'Falcão FR', 150, 37, 31, 12.5, 1, 30, 90, 2.5, 2500],
    ['rifle', 'lobo', 'Lobo L-16', 145, 36, 30, 13.5, 1, 30, 90, 2.3, 2300],
    ['rifle', 'serpente', 'Serpente S3', 170, 42, 36, 8.5, 1, 20, 60, 2.6, 3000],
    ['rifle', 'bastiao', 'Bastião B-7', 140, 35, 30, 10.5, 1, 35, 105, 2.8, 2200],
    ['rifle', 'alvorada', 'Alvorada', 165, 41, 35, 9, 1, 25, 75, 2.4, 2800],
    ['rifle', 'carbine', 'Carbine C-5', 135, 34, 29, 14, 1, 30, 90, 2.2, 2100],
    ['rifle', 'escudeiro', 'Escudeiro', 155, 38, 32, 10, 1, 28, 84, 2.5, 2400],
    ['rifle', 'marechal', 'Marechal', 180, 45, 38, 7.5, 1, 20, 60, 2.7, 3100],
    ['rifle', 'furiax', 'Fúria X', 130, 32, 27, 15, 1, 40, 120, 2.6, 2000],
    ['rifle', 'tigre', 'Tigre T-9', 158, 40, 34, 10.2, 1, 25, 75, 2.5, 2850],
    ['rifle', 'predador', 'Predador', 175, 44, 37, 8, 1, 25, 75, 2.5, 3200],
    ['lmg', 'metralha', 'Metralha M-60', 140, 35, 30, 12, 1, 75, 150, 5.0, 3200],
    ['lmg', 'gigante', 'Gigante G-2', 150, 38, 32, 10.5, 1, 100, 200, 5.5, 3400],
    ['lmg', 'furacao', 'Furacão', 120, 30, 26, 16, 1, 120, 240, 5.5, 3000],
    ['lmg', 'martelo', 'Martelo', 170, 45, 38, 8.5, 1, 50, 100, 4.8, 3300],
    ['sniper', 'operador', 'Operador-S', 255, 150, 120, 0.6, 0, 5, 15, 3.7, 4700],
    ['sniper', 'guardiao', 'Guardião', 195, 105, 85, 1.4, 0, 5, 20, 2.8, 3500, { zoom: 2.2 }],
    ['sniper', 'aguia', 'Águia', 240, 140, 110, 0.8, 0, 5, 15, 3.4, 4500],
    ['sniper', 'coruja', 'Coruja', 230, 130, 105, 1.0, 0, 6, 18, 3.2, 4000],
    ['sniper', 'rastro', 'Rastro', 215, 118, 95, 1.2, 0, 5, 20, 3.0, 3800, { zoom: 2.2 }],
    ['dmr', 'dmr1', 'DMR Precisão', 190, 60, 50, 3.5, 0, 10, 30, 2.8, 3000],
    ['dmr', 'dmr2', 'Atirador-X', 205, 70, 58, 3.0, 0, 8, 24, 2.8, 3300],
    ['sniper', 'passaro', 'Pássaro', 200, 110, 90, 1.6, 0, 7, 21, 2.7, 3600, { zoom: 2.2 }],
    ['pistol', 'brisa', 'Brisa 8', 74, 24, 21, 6.6, 0, 13, 39, 1.5, 350],
    ['pistol', 'cinza', 'Cinza K', 82, 27, 23, 5.2, 0, 11, 33, 1.6, 500],
    ['pistol', 'estilete', 'Estilete', 68, 21, 18, 9, 1, 16, 48, 1.7, 650],
    ['pistol', 'dragao', 'Dragão .44', 175, 62, 50, 1.6, 0, 6, 24, 2.4, 950, { model: 'revolver', zoom: 1.35 }],
    ['pistol', 'pulsar', 'Pulsar P1', 88, 29, 24, 5.0, 0, 9, 27, 1.5, 600],
    ['pistol', 'vespao', 'Vespão', 64, 21, 18, 10, 1, 22, 66, 1.9, 700],
    ['smg', 'zumbi', 'Zumbido Z4', 74, 25, 21, 14.5, 1, 30, 90, 2.1, 1050],
    ['smg', 'lamina', 'Lâmina LX', 80, 27, 22, 12, 1, 28, 84, 2.2, 1450],
    ['smg', 'faisca', 'Faísca', 68, 22, 19, 16, 1, 34, 102, 2.3, 950],
    ['smg', 'corvo', 'Corvo C9', 84, 28, 24, 10.8, 1, 24, 72, 2.0, 1350],
    ['smg', 'ciclone', 'Ciclone', 62, 21, 18, 18, 1, 45, 135, 2.9, 1150],
    ['smg', 'mosca', 'Mosca MP', 76, 25, 21, 13, 1, 26, 78, 2.0, 1250],
    ['smg', 'jaguar', 'Jaguar J2', 86, 29, 25, 11, 1, 30, 90, 2.3, 1550],
    ['smg', 'pirita', 'Pirita', 70, 24, 20, 15.5, 1, 32, 96, 2.2, 1000],
    ['shotgun', 'rugido', 'Rugido', 36, 18, 15, 1.0, 0, 4, 16, 2.4, 1000, { pellets: 9 }],
    ['shotgun', 'vendaval', 'Vendaval', 22, 11, 9, 4.2, 1, 10, 30, 3.0, 2000, { pellets: 6 }],
    ['shotgun', 'canhao', 'Canhão de Mão', 44, 22, 18, 0.8, 0, 2, 14, 2.5, 1100, { pellets: 8 }],
    ['shotgun', 'aguaceiro', 'Aguaceiro', 25, 12, 10, 2.8, 0, 8, 24, 2.7, 1700, { pellets: 8 }],
    ['shotgun', 'ceifa', 'Ceifa', 32, 16, 13, 1.3, 0, 6, 18, 2.5, 1250, { pellets: 9 }],
    ['shotgun', 'fornalha', 'Fornalha', 27, 13, 11, 3.2, 1, 9, 27, 2.8, 1800, { pellets: 7 }],
    ['rifle', 'aurora', 'Aurora AR', 162, 41, 35, 9.5, 1, 25, 75, 2.4, 2950],
    ['rifle', 'cometa', 'Cometa C-1', 148, 37, 31, 12, 1, 30, 90, 2.4, 2450],
    ['rifle', 'trovejo', 'Trovejo T-4', 172, 43, 36, 8.2, 1, 22, 66, 2.6, 3050],
    ['rifle', 'safira', 'Safira S-7', 152, 38, 32, 11.5, 1, 30, 90, 2.3, 2550],
    ['rifle', 'basalto', 'Basalto', 138, 35, 30, 10, 1, 35, 105, 2.8, 2250],
    ['rifle', 'lince2', 'Lince Pesado', 168, 42, 36, 8.8, 1, 25, 75, 2.6, 2900],
    ['rifle', 'aco', 'Aço A-3', 150, 38, 32, 11, 1, 30, 90, 2.5, 2400],
    ['rifle', 'neblina', 'Neblina NB', 142, 36, 30, 13, 1, 30, 90, 2.2, 2150],
    ['rifle', 'oraculo', 'Oráculo', 178, 44, 37, 7.8, 1, 20, 60, 2.7, 3150],
    ['rifle', 'tempo', 'Tempo T-0', 154, 39, 33, 10.5, 1, 28, 84, 2.4, 2650],
    ['rifle', 'cristal', 'Cristal CR', 158, 40, 34, 10, 1, 25, 75, 2.3, 2800],
    ['rifle', 'quasar', 'Quasar', 146, 37, 31, 12.8, 1, 32, 96, 2.5, 2350],
    ['rifle', 'atlas', 'Atlas AT', 165, 41, 35, 9.2, 1, 30, 90, 2.7, 2850],
    ['rifle', 'espectro', 'Espectro X', 136, 34, 29, 14.5, 1, 36, 108, 2.4, 2050],
    ['lmg', 'colosso', 'Colosso', 160, 42, 35, 9.5, 1, 90, 180, 5.2, 3350],
    ['lmg', 'tormenta', 'Tormenta', 125, 31, 27, 15, 1, 110, 220, 5.4, 3050],
    ['lmg', 'bigorna', 'Bigorna', 175, 46, 39, 8, 1, 60, 120, 4.9, 3250],
    ['lmg', 'enxame', 'Enxame', 118, 29, 25, 17, 1, 130, 260, 5.6, 2950],
    ['sniper', 'falcao2', 'Falcão Real', 245, 145, 115, 0.7, 0, 5, 15, 3.5, 4600],
    ['sniper', 'gelo', 'Gélido', 220, 125, 100, 1.1, 0, 6, 18, 3.1, 3900, { zoom: 2.2 }],
    ['sniper', 'sentinela', 'Sentinela S', 210, 115, 92, 1.3, 0, 6, 18, 2.9, 3700, { zoom: 2.2 }],
    ['sniper', 'obus', 'Obus', 260, 155, 125, 0.55, 0, 4, 12, 3.9, 4900],
    ['sniper', 'miragem', 'Miragem', 205, 112, 90, 1.5, 0, 7, 21, 2.8, 3500, { zoom: 2.2 }],
    ['dmr', 'dmr3', 'Preciso P-5', 185, 58, 48, 3.8, 0, 12, 36, 2.7, 2900],
    ['dmr', 'dmr4', 'Batedor B-2', 195, 64, 53, 3.3, 0, 10, 30, 2.8, 3100],
    ['dmr', 'dmr5', 'Mirante', 200, 68, 56, 3.1, 0, 9, 27, 2.9, 3250],
    ['dmr', 'dmr6', 'Lanceiro', 180, 56, 47, 4.0, 0, 14, 42, 2.6, 2750],
    ['dmr', 'dmr7', 'Caçador', 210, 72, 60, 2.8, 0, 8, 24, 3.0, 3400],
    ['dmr', 'dmr8', 'Prisma DM', 192, 62, 51, 3.4, 0, 10, 30, 2.7, 3050],
    ['dmr', 'dmr9', 'Arauto', 188, 60, 50, 3.6, 0, 11, 33, 2.8, 2950],
  ];
  V.WEAPONS = ROWS.map((r, i) => {
    const c = V.CLASSES[r[0]], ex = r[12] || {};
    const w = Object.assign({}, c, { cls: c.name, klass: r[0], id: r[1], name: r[2], dmg: [r[3], r[4], r[5]], rate: r[6], auto: !!r[7], mag: r[8], reserve: r[9], reload: r[10], price: r[11], idx: i, pellets: 1 }, ex);
    const h = (i * 47 % 360); w.tint = h; w.scale = 0.92 + ((i * 13) % 17) / 100; return w;
  });
  V.WBY = {}; V.WEAPONS.forEach(w => V.WBY[w.id] = w);
  V.DEFAULT_LOADOUT = ['p9', 'xerife', 'lince', 'fenix', 'spectro', 'vespa', 'trovao', 'furia', 'vanguarda', 'ranger', 'lobo', 'metralha', 'operador', 'guardiao', 'dmr1'];

  // ---- agentes: formato do corpo + 3 habilidades (C, Q = básicas; E = suprema) ----
  V.Net = { on: false, host: false, guest: false };
  V.AGENTS = [
    { id: 'kira', name: 'KIRA', role: 'Duelista', desc: 'Esguia e alta, ombros estreitos, visor ciano.', h: 1.05, sw: 0.9, b: 0.82, hw: 0.9, hd: 0.95, chest: 0.85, suit: 0x1c2733, armor: 0x2b3b4d, accent: 0x38e8d8, skin: 0xe0b08a, hair: 0x15181d, gear: 'visor', extra: 'scarf' },
    { id: 'bruno', name: 'BRUNO', role: 'Sentinela', desc: 'Largo e pesado, ombreiras, capacete.', h: 1.0, sw: 1.22, b: 1.3, hw: 1.15, hd: 1.0, chest: 1.3, suit: 0x39322a, armor: 0x594b3b, accent: 0xff9a2e, skin: 0x8a5a3c, hair: 0x111111, gear: 'helmet', extra: 'pads' },
    { id: 'nix', name: 'NIX', role: 'Infiltrada', desc: 'Compacta e ágil, capuz, máscara e capa.', h: 0.9, sw: 0.95, b: 0.9, hw: 0.95, hd: 1.05, chest: 0.9, suit: 0x241c33, armor: 0x362a4d, accent: 0xb36bff, skin: 0xf0cfb0, hair: 0x2a1740, gear: 'hood', extra: 'cape' },
    { id: 'zara', name: 'ZARA', role: 'Iniciadora', desc: 'Atlética, ombros e quadril equilibrados, moicano.', h: 0.98, sw: 1.05, b: 1.0, hw: 1.08, hd: 0.98, chest: 1.0, suit: 0x2c1620, armor: 0x4a2234, accent: 0xff4f7a, skin: 0xc68a63, hair: 0xff4f7a, gear: 'mohawk', extra: 'belt' },
    { id: 'taro', name: 'TARO', role: 'Controlador', desc: 'Porte médio, boné, bandana e mochila.', h: 1.02, sw: 1.05, b: 1.08, hw: 1.0, hd: 1.0, chest: 1.1, suit: 0x23301f, armor: 0x384b32, accent: 0x9be15a, skin: 0xd9a77e, hair: 0x2b1d12, gear: 'cap', extra: 'backpack' },
    { id: 'luna', name: 'LUNA', role: 'Suporte', desc: 'Alta e elegante, cintura fina, óculos e luzes de cura.', h: 1.01, sw: 0.86, b: 0.78, hw: 1.1, hd: 0.94, chest: 0.8, suit: 0x2e3442, armor: 0x4a5368, accent: 0x6ef0a0, skin: 0xf2d2b6, hair: 0xeaf2ff, gear: 'goggles', extra: 'lamp' },
    { id: 'rex', name: 'REX', role: 'Sentinela', desc: 'O maior de todos: tronco enorme, pescoço grosso, tanque nas costas.', h: 1.1, sw: 1.32, b: 1.42, hw: 1.2, hd: 1.08, chest: 1.42, suit: 0x2d2d33, armor: 0x4f535c, accent: 0xf2d000, skin: 0xb7835b, hair: 0x222222, gear: 'mask', extra: 'tank' },
    { id: 'viktor', name: 'VIKTOR', role: 'Iniciador', desc: 'Magro e comprido, ombros caídos, boné e rastreador.', h: 1.07, sw: 0.88, b: 0.76, hw: 0.88, hd: 0.9, chest: 0.82, suit: 0x303828, armor: 0x4a5236, accent: 0xffb13b, skin: 0xcaa07a, hair: 0x6b4a2a, gear: 'cap', extra: 'lamp' },
    { id: 'sora', name: 'SORA', role: 'Duelista aérea', desc: 'Pequena e leve, pernas longas, viseira e asas de impulso.', h: 0.88, sw: 0.92, b: 0.86, hw: 0.9, hd: 1.08, chest: 0.88, suit: 0x2f3a58, armor: 0x4a5a86, accent: 0x7fb4ff, skin: 0xf0d6bc, hair: 0x16203a, gear: 'visor', extra: 'wings' },
    { id: 'mara', name: 'MARA', role: 'Controladora', desc: 'Forte e robusta, quadril largo, capacete aberto, bolsa de munição.', h: 0.96, sw: 1.12, b: 1.18, hw: 1.22, hd: 1.0, chest: 1.12, suit: 0x40251f, armor: 0x6a3d32, accent: 0xff7a45, skin: 0x9a6542, hair: 0x1a0f0a, gear: 'helmet', extra: 'backpack' },
    { id: 'akio', name: 'AKIO', role: 'Duelista', desc: 'Espadachim ágil, rabo de cavalo e lâminas nas costas.', h: 1.03, sw: 0.96, b: 0.9, hw: 0.96, hd: 0.97, chest: 0.92, suit: 0x20222b, armor: 0x3a1e24, accent: 0xff3b4e, skin: 0xe2b995, hair: 0x0d0d12, gear: 'none', extra: 'blades' },
    { id: 'ember', name: 'EMBER', role: 'Controladora', desc: 'Forte, cabelo de brasa e casaco de cinzas.', h: 0.97, sw: 1.04, b: 1.05, hw: 1.1, hd: 0.98, chest: 1.0, suit: 0x2a1c18, armor: 0x5a2a1a, accent: 0xff8a2a, skin: 0xb77752, hair: 0xff5a1f, gear: 'none', extra: 'cannon' },
    { id: 'orion', name: 'ORION', role: 'Iniciador', desc: 'Alto e calmo, fone de rastreio e drone orbital.', h: 1.08, sw: 0.98, b: 0.9, hw: 0.95, hd: 0.96, chest: 0.95, suit: 0x1b2a3a, armor: 0x2f4a66, accent: 0x5ab8ff, skin: 0xc99a74, hair: 0x23160e, gear: 'headset', extra: 'drone' },
    { id: 'yuki', name: 'YUKI', role: 'Suporte', desc: 'Leve e serena, cabelo branco longo e halo de gelo.', h: 0.94, sw: 0.84, b: 0.8, hw: 1.06, hd: 0.96, chest: 0.82, suit: 0x2c3a4e, armor: 0x7aa8d0, accent: 0xaee8ff, skin: 0xf6e4d6, hair: 0xf2f6ff, gear: 'tiara', extra: 'halo' },
    { id: 'drako', name: 'DRAKO', role: 'Sentinela', desc: 'Gigante de pedra com chifres tecnológicos e escudo no braço.', h: 1.12, sw: 1.36, b: 1.4, hw: 1.22, hd: 1.08, chest: 1.45, suit: 0x2c2a28, armor: 0x504a44, accent: 0xffb02e, skin: 0x8e5b3d, hair: 0x1a120c, gear: 'horns', extra: 'shield' },
    { id: 'vega', name: 'VEGA', role: 'Duelista', desc: 'Atleta com jetpack, tranças e visor estelar.', h: 1.0, sw: 1.02, b: 0.95, hw: 1.02, hd: 0.98, chest: 0.98, suit: 0x241a38, armor: 0x3c2a62, accent: 0xc27bff, skin: 0x7a4a30, hair: 0x120a1e, gear: 'goggles', extra: 'jetpack' },
    { id: 'omar', name: 'OMAR', role: 'Controlador', desc: 'Corpulento, barbudo, boina e bandoleira de cápsulas.', h: 1.02, sw: 1.12, b: 1.2, hw: 1.1, hd: 1.04, chest: 1.18, suit: 0x3a3226, armor: 0x5e5238, accent: 0xe8c14a, skin: 0xa8734f, hair: 0x181008, gear: 'beret', extra: 'bandolier' },
    { id: 'lia', name: 'LIA', role: 'Infiltrada', desc: 'Pequena e silenciosa, meia máscara e cachecol longo.', h: 0.89, sw: 0.9, b: 0.84, hw: 0.94, hd: 1.04, chest: 0.84, suit: 0x16202a, armor: 0x203a44, accent: 0x38ffb0, skin: 0xefd0b4, hair: 0x2a4a44, gear: 'halfmask', extra: 'tail' },
    { id: 'bolt', name: 'BOLT', role: 'Iniciador', desc: 'Magricela elétrico, cabelo arrepiado e antena nas costas.', h: 1.0, sw: 0.94, b: 0.84, hw: 0.9, hd: 1.0, chest: 0.88, suit: 0x2a2a14, armor: 0x4a4a1e, accent: 0xfff04a, skin: 0xd8a47a, hair: 0xfff04a, gear: 'none', extra: 'antenna' },
    { id: 'cinder', name: 'CINDER', role: 'Sentinela', desc: 'Robusta, capuz de oficina, mochila de torretas.', h: 0.95, sw: 1.1, b: 1.16, hw: 1.16, hd: 1.0, chest: 1.1, suit: 0x32261e, armor: 0x4e3a2c, accent: 0xff9a5a, skin: 0xa8765a, hair: 0x30180e, gear: 'headset', extra: 'backpack' },
    { id: 'sable', name: 'SABLE', role: 'Duelista', desc: 'Capa negra, moicano violeta e passos de sombra.', h: 1.02, sw: 0.94, b: 0.88, hw: 0.95, hd: 0.96, chest: 0.9, suit: 0x18141f, armor: 0x2e2342, accent: 0xa66bff, skin: 0xd3a27d, hair: 0xa66bff, gear: 'mohawk', extra: 'cape' },
    { id: 'tide', name: 'TIDE', role: 'Controlador', desc: 'Surfista tático: boné, tanque de água nas costas.', h: 1.0, sw: 1.08, b: 1.12, hw: 1.04, hd: 1.0, chest: 1.1, suit: 0x16303a, armor: 0x21505e, accent: 0x3de0ff, skin: 0xc78f68, hair: 0x0f2a33, gear: 'cap', extra: 'tank' },
    { id: 'gale', name: 'GALE', role: 'Duelista aérea', desc: 'Leve e rápida, visor de vento e jetpack branco.', h: 0.92, sw: 0.9, b: 0.82, hw: 0.92, hd: 1.04, chest: 0.84, suit: 0x26313f, armor: 0x8da4bd, accent: 0xd8f1ff, skin: 0xf1d3b8, hair: 0xdce8f5, gear: 'visor', extra: 'jetpack' },
    { id: 'flint', name: 'FLINT', role: 'Sentinela', desc: 'Veterano blindado, capacete e escudo de ombro.', h: 1.06, sw: 1.28, b: 1.32, hw: 1.16, hd: 1.04, chest: 1.34, suit: 0x2e2a22, armor: 0x5f5846, accent: 0xd8a640, skin: 0x9a6a46, hair: 0x181410, gear: 'helmet', extra: 'shield' },
    { id: 'mira', name: 'MIRA', role: 'Iniciadora', desc: 'Operadora de campo com fone e drone de busca.', h: 0.97, sw: 0.96, b: 0.88, hw: 1.0, hd: 0.98, chest: 0.9, suit: 0x2a2038, armor: 0x4a3566, accent: 0xff7ad9, skin: 0xe3b693, hair: 0x3b1f4a, gear: 'headset', extra: 'drone' },
    { id: 'zed', name: 'ZED', role: 'Infiltrado', desc: 'Silencioso, meia máscara e cachecol preto.', h: 1.0, sw: 0.92, b: 0.86, hw: 0.92, hd: 0.98, chest: 0.86, suit: 0x14181c, armor: 0x262e36, accent: 0xff5a5a, skin: 0xcfa07c, hair: 0x0c0c10, gear: 'halfmask', extra: 'scarf' },
    { id: 'pyra', name: 'PYRA', role: 'Duelista', desc: 'Canhão de plasma no braço e cabelo de chama.', h: 0.98, sw: 1.06, b: 1.0, hw: 1.06, hd: 0.98, chest: 1.02, suit: 0x321a14, armor: 0x6b2f1e, accent: 0xffd23a, skin: 0xb98058, hair: 0xffb02e, gear: 'none', extra: 'cannon' },
    { id: 'noor', name: 'NOOR', role: 'Suporte', desc: 'Serena, tiara luminosa e halo dourado.', h: 0.99, sw: 0.88, b: 0.8, hw: 1.06, hd: 0.95, chest: 0.82, suit: 0x3a2f1a, armor: 0x7a6430, accent: 0xffe27a, skin: 0xa8734f, hair: 0x1c1208, gear: 'tiara', extra: 'halo' },
    { id: 'kodo', name: 'KODO', role: 'Controlador', desc: 'Ancião de chifres e bandoleira de cápsulas.', h: 1.04, sw: 1.14, b: 1.22, hw: 1.1, hd: 1.04, chest: 1.2, suit: 0x23282a, armor: 0x425054, accent: 0x74e0a0, skin: 0x8a5b3a, hair: 0x20201e, gear: 'horns', extra: 'bandolier' },
    { id: 'echo', name: 'ECHO', role: 'Iniciador', desc: 'Óculos de rastreio e antena de sinais nas costas.', h: 1.03, sw: 0.96, b: 0.86, hw: 0.94, hd: 0.98, chest: 0.9, suit: 0x1c2a2a, armor: 0x2f4f4c, accent: 0x5affd8, skin: 0xe0b18e, hair: 0x14302c, gear: 'goggles', extra: 'antenna' },
  ];
  // type define o efeito (ver abilities.js). Cada uma ajuda o time de um jeito.

  // detalhes visuais extras (estilo hero-shooter): cabelo, roupa, emblema, olhos
  V.LOOK = {
    kira: { hairStyle: 'short', outfit: 'bodysuit', emblem: 'chevron', extra2: ['halo'] },
    bruno: { hairStyle: 'bald', outfit: 'vest', emblem: 'bars', eye: 0xffb060 },
    nix: { outfit: 'coat', emblem: 'diamond', extra2: ['blades'] },
    zara: { outfit: 'jacket', emblem: 'cross', eye: 0xff4f7a },
    taro: { hairStyle: 'short', outfit: 'hoodie', emblem: 'circle' },
    luna: { hairStyle: 'long', outfit: 'bodysuit', emblem: 'cross' },
    rex: { outfit: 'vest', emblem: 'bars' },
    viktor: { hairStyle: 'short', outfit: 'jacket', emblem: 'tri', extra2: ['antenna'] },
    sora: { hairStyle: 'tail', outfit: 'bodysuit', emblem: 'chevron' },
    mara: { hairStyle: 'braid', outfit: 'jacket', emblem: 'circle' },
    akio: { hairStyle: 'tail', outfit: 'coat', emblem: 'tri', eye: 0xff3b4e },
    ember: { hairStyle: 'long', outfit: 'coat', emblem: 'circle' },
    orion: { hairStyle: 'short', outfit: 'jacket', emblem: 'diamond' },
    yuki: { hairStyle: 'long', outfit: 'bodysuit', emblem: 'cross' },
    drako: { hairStyle: 'bald', outfit: 'vest', emblem: 'bars', eye: 0xffb02e },
    vega: { hairStyle: 'braid', outfit: 'bodysuit', emblem: 'chevron' },
    omar: { outfit: 'jacket', emblem: 'circle' },
    lia: { outfit: 'hoodie', emblem: 'diamond' },
    bolt: { hairStyle: 'spiky', outfit: 'jacket', emblem: 'bars' },
    cinder: { hairStyle: 'bob', outfit: 'hoodie', emblem: 'tri' },
    sable: { hairStyle: 'spiky', outfit: 'coat', emblem: 'tri', eye: 0xa66bff },
    tide: { hairStyle: 'short', outfit: 'hoodie', emblem: 'circle' },
    gale: { hairStyle: 'tail', outfit: 'bodysuit', emblem: 'chevron', extra2: ['halo'] },
    flint: { hairStyle: 'bald', outfit: 'vest', emblem: 'bars' },
    mira: { hairStyle: 'bob', outfit: 'jacket', emblem: 'diamond' },
    zed: { outfit: 'hoodie', emblem: 'cross', eye: 0xff5a5a },
    pyra: { hairStyle: 'long', outfit: 'jacket', emblem: 'tri', eye: 0xffd23a },
    noor: { hairStyle: 'braid', outfit: 'bodysuit', emblem: 'circle' },
    kodo: { hairStyle: 'bald', outfit: 'coat', emblem: 'bars' },
    echo: { hairStyle: 'short', outfit: 'jacket', emblem: 'chevron', extra2: ['antenna'] },
  };
  V.ABIL = {
    kira: [
      { name: 'Impulso', type: 'dash', charges: 1, desc: 'Avanço rápido de 9 m: entrar no site antes da reação inimiga.' },
      { name: 'Flash Prisma', type: 'flash', charges: 2, desc: 'Cega inimigos que olham para o clarão: abre espaço para o time entrar.' },
      { name: 'Sincronia', type: 'boost', ult: true, dur: 10, speed: 1.2, fire: 1.0, desc: 'Todo o time corre 20% mais por 10 s.' }],
    bruno: [
      { name: 'Barreira', type: 'wall', charges: 1, w: 7, h: 3.5, life: 9, desc: 'Muro sólido de 9 s: bloqueia passagem e tiros. Corta ângulos.' },
      { name: 'Armadura de Campo', type: 'armor', charges: 1, r: 6, amount: 30, desc: '+30 de escudo para aliados num raio de 6 m.' },
      { name: 'Torre', type: 'turret', ult: true, life: 22, desc: 'Torre automática de 22 s que atira em inimigos visíveis.' }],
    nix: [
      { name: 'Cortina', type: 'smoke', charges: 2, r: 3.2, life: 13, desc: 'Fumaça que bloqueia a visão: cobre plant, defuse e travessias.' },
      { name: 'Armadilha', type: 'trap', charges: 1, desc: 'Mina no chão: dano, lentidão e revela quem pisar.' },
      { name: 'Pesadelo', type: 'blind', ult: true, r: 22, dur: 2.5, desc: 'Cega todos os inimigos que ela alcança com a vista.' }],
    zara: [
      { name: 'Pulso Sônico', type: 'scan', charges: 1, r: 20, dur: 4, desc: 'Revela inimigos por 4 s num raio de 20 m — mesmo atrás de paredes.' },
      { name: 'Coquetel', type: 'fire', charges: 1, r: 3.4, life: 7, desc: 'Fogo no chão: nega área e interrompe plant e defuse.' },
      { name: 'Radar Total', type: 'revealAll', ult: true, dur: 6, desc: 'Revela todos os inimigos do mapa por 6 s.' }],
    taro: [
      { name: 'Névoa', type: 'smoke', charges: 2, r: 3.6, life: 14, desc: 'Fumaça longa para dividir o mapa e proteger o plant.' },
      { name: 'Lodo', type: 'slow', charges: 1, r: 4, life: 9, desc: 'Zona que reduz a velocidade dos inimigos em 55%.' },
      { name: 'Eclipse', type: 'smoke', ult: true, r: 7, life: 18, desc: 'Domo de fumaça gigante por 18 s.' }],
    luna: [
      { name: 'Aura de Cura', type: 'heal', charges: 1, r: 4, life: 10, desc: 'Zona que cura aliados 10 PV/s por 10 s.' },
      { name: 'Foco', type: 'focus', charges: 1, r: 4.5, life: 12, desc: 'Aliados na zona plantam/desarmam 2× mais rápido e recarregam mais rápido.' },
      { name: 'Ressurgir', type: 'revive', ult: true, desc: 'Traz de volta o último aliado abatido neste round.' }],
    rex: [
      { name: 'Sentinela', type: 'turret', charges: 1, life: 14, desc: 'Torreta de 14 s que cobre um ângulo sozinha.' },
      { name: 'Mina de Aviso', type: 'trap', charges: 2, desc: 'Minas: dano, lentidão e revelação de quem passar.' },
      { name: 'Blindagem Total', type: 'megaArmor', ult: true, r: 14, desc: 'Aliados próximos: vida cheia e +50 de escudo.' }],
    viktor: [
      { name: 'Dardo Rastreador', type: 'tag', charges: 2, dur: 8, desc: 'Dardo no alvo: revela o inimigo por 8 s para todo o time.' },
      { name: 'Flash Dardo', type: 'flash', charges: 1, desc: 'Cega inimigos no ponto — ideal para um retake.' },
      { name: 'Marca da Morte', type: 'revealAll', ult: true, dur: 5, slow: 3, desc: 'Revela todos e os atrasa por 3 s.' }],
    sora: [
      { name: 'Salto', type: 'jump', charges: 1, desc: 'Impulso para cima e à frente: alcança ângulos altos.' },
      { name: 'Concussão', type: 'shock', charges: 2, r: 4.5, desc: 'Explosão: 35 de dano e lentidão nos inimigos próximos.' },
      { name: 'Ataque Aéreo', type: 'strike', ult: true, r: 8, desc: 'Bombardeio após 1,5 s: até 90 de dano em área.' }],
    mara: [
      { name: 'Muro Rápido', type: 'wall', charges: 1, w: 5, h: 3, life: 7, desc: 'Muro curto de 7 s para cobrir o plant ou o defuse.' },
      { name: 'Suprimentos', type: 'ammo', charges: 1, desc: 'Reabastece a munição de todas as armas (aliados próximos recebem também).' },
      { name: 'Sobrecarga', type: 'boost', ult: true, dur: 10, speed: 1.1, fire: 1.2, desc: 'Time atira 20% mais rápido e corre 10% mais por 10 s.' }],
    akio: [
      { name: 'Passo Sombra', type: 'dash', charges: 1, col: 0xff3b4e, desc: 'Avanço-relâmpago com rastro de sombra: entra e sai de duelos.' },
      { name: 'Corte Elétrico', type: 'shock', charges: 2, r: 5, col: 0xff3b4e, desc: 'Onda cortante: 35 de dano e lentidão em quem estiver perto.' },
      { name: 'Fúria Carmesim', type: 'haste', ult: true, dur: 12, speed: 1.25, fire: 1.3, col: 0xff3b4e, desc: 'Por 12 s corre 25% mais e atira 30% mais rápido.' }],
    ember: [
      { name: 'Brasa', type: 'fire', charges: 1, r: 3.8, life: 8, col: 0xff8a2a, desc: 'Chão em chamas: nega área e interrompe plant/defuse.' },
      { name: 'Cinzas', type: 'smoke', charges: 2, r: 3.3, life: 12, col: 0x8a7a70, desc: 'Nuvem de cinzas que bloqueia visão.' },
      { name: 'Erupção', type: 'strike', ult: true, r: 10, col: 0xff5a1f, desc: 'Vulcão após 1,5 s: até 90 de dano numa área enorme.' }],
    orion: [
      { name: 'Sonar', type: 'scan', charges: 1, r: 24, dur: 3, col: 0x5ab8ff, desc: 'Pulso de 24 m: revela inimigos por 3 s, mesmo atrás de paredes.' },
      { name: 'Dardo Estelar', type: 'tag', charges: 2, dur: 9, col: 0x5ab8ff, desc: 'Marca o inimigo atingido por 9 s para o time inteiro.' },
      { name: 'Constelação', type: 'revealAll', ult: true, dur: 7, col: 0x5ab8ff, desc: 'Mostra todos os inimigos por 7 s.' }],
    yuki: [
      { name: 'Neve Curativa', type: 'heal', charges: 1, r: 5, life: 12, col: 0xaee8ff, desc: 'Flocos curam aliados 10 PV/s por 12 s.' },
      { name: 'Escudo de Gelo', type: 'armor', charges: 1, r: 8, amount: 25, col: 0xaee8ff, desc: '+25 de escudo para aliados num raio de 8 m.' },
      { name: 'Aurora', type: 'megaArmor', ult: true, r: 18, col: 0xaee8ff, desc: 'Aliados em 18 m: vida cheia e +50 de escudo.' }],
    drako: [
      { name: 'Muro de Pedra', type: 'wall', charges: 1, w: 9, h: 4, life: 12, desc: 'Muralha de 12 s: bloqueia passagem e tiros.' },
      { name: 'Espinhos', type: 'trap', charges: 2, col: 0xffb02e, desc: 'Espinhos no chão: dano, lentidão e revelação.' },
      { name: 'Gêmeos de Pedra', type: 'turret', ult: true, life: 28, desc: 'Torre de pedra de 28 s que atira em quem aparecer.' }],
    vega: [
      { name: 'Salto Estelar', type: 'jump', charges: 1, col: 0xc27bff, desc: 'Jatos do jetpack: alcança ângulos altos.' },
      { name: 'Flash Nova', type: 'flash', charges: 2, col: 0xc27bff, desc: 'Clarão que cega quem estiver olhando.' },
      { name: 'Supernova', type: 'strike', ult: true, r: 9, col: 0xc27bff, desc: 'Explosão estelar após 1,5 s: até 90 de dano.' }],
    omar: [
      { name: 'Poeira', type: 'smoke', charges: 3, r: 3, life: 10, col: 0xc9b48a, desc: 'Três nuvens curtas de poeira para travessias.' },
      { name: 'Lodo Denso', type: 'slow', charges: 1, r: 5, life: 10, col: 0x8a7a30, desc: 'Zona grande: reduz a velocidade dos inimigos em 55%.' },
      { name: 'Tempestade de Areia', type: 'smoke', ult: true, r: 8, life: 20, col: 0xc9b48a, desc: 'Domo gigante de areia por 20 s.' }],
    lia: [
      { name: 'Passo Fantasma', type: 'dash', charges: 1, col: 0x38ffb0, desc: 'Esquiva veloz para trocar de posição.' },
      { name: 'Vigor', type: 'selfheal', charges: 1, col: 0x38ffb0, desc: 'Recupera 50 PV imediatamente.' },
      { name: 'Eclipse de Neon', type: 'blind', ult: true, r: 26, dur: 3, col: 0x38ffb0, desc: 'Cega todos os inimigos que ela enxerga por 3 s.' }],
    bolt: [
      { name: 'Choque', type: 'shock', charges: 2, r: 4, col: 0xfff04a, desc: 'Descarga: 35 de dano e lentidão em área.' },
      { name: 'Adrenalina', type: 'haste', charges: 1, dur: 5, speed: 1.2, fire: 1.15, col: 0xfff04a, desc: 'Por 5 s corre e atira mais rápido (só ele).' },
      { name: 'Raio Rastreador', type: 'revealAll', ult: true, dur: 5, slow: 2, col: 0xfff04a, desc: 'Revela todos os inimigos e os atrasa por 2 s.' }],
    cinder: [
      { name: 'Mini Torre', type: 'turret', charges: 2, life: 10, col: 0xff9a5a, desc: 'Duas torretas curtas (10 s) para cobrir ângulos.' },
      { name: 'Suprimentos', type: 'ammo', charges: 1, desc: 'Reabastece a munição.' },
      { name: 'Linha de Montagem', type: 'boost', ult: true, dur: 12, speed: 1.12, fire: 1.2, col: 0xff9a5a, desc: 'Time atira 20% mais rápido e corre 12% mais por 12 s.' }],
    sable: [
      { name: 'Salto Umbral', type: 'dash', charges: 1, col: 0xa66bff, desc: 'Avanço de sombra para entrar ou sair de duelos.' },
      { name: 'Véu Roxo', type: 'smoke', charges: 2, r: 3.2, life: 12, col: 0x7a4acb, desc: 'Fumaça violeta que bloqueia visão.' },
      { name: 'Noite Eterna', type: 'blind', ult: true, r: 24, dur: 3, col: 0xa66bff, desc: 'Cega todos os inimigos que ela enxerga por 3 s.' }],
    tide: [
      { name: 'Maré Lenta', type: 'slow', charges: 1, r: 4.5, life: 10, col: 0x3de0ff, desc: 'Poça que reduz a velocidade dos inimigos em 55%.' },
      { name: 'Neblina Marinha', type: 'smoke', charges: 2, r: 3.4, life: 13, col: 0x9fe8ff, desc: 'Cortina de névoa para dividir o mapa.' },
      { name: 'Tsunami', type: 'smoke', ult: true, r: 7.5, life: 19, col: 0x3de0ff, desc: 'Domo gigante de névoa por 19 s.' }],
    gale: [
      { name: 'Rajada', type: 'jump', charges: 1, col: 0xd8f1ff, desc: 'Impulso aéreo: alcança ângulos altos.' },
      { name: 'Clarão Polar', type: 'flash', charges: 2, col: 0xd8f1ff, desc: 'Cega quem olhar para o clarão.' },
      { name: 'Furacão', type: 'strike', ult: true, r: 9, col: 0xd8f1ff, desc: 'Tempestade após 1,5 s: até 90 de dano em área.' }],
    flint: [
      { name: 'Escudo de Campo', type: 'wall', charges: 1, w: 6, h: 3.4, life: 10, col: 0xd8a640, desc: 'Muro sólido de 10 s que bloqueia passagem e tiros.' },
      { name: 'Placa Extra', type: 'armor', charges: 1, r: 6, amount: 30, col: 0xd8a640, desc: '+30 de escudo para aliados num raio de 6 m.' },
      { name: 'Posto Avançado', type: 'turret', ult: true, life: 24, col: 0xd8a640, desc: 'Torre automática de 24 s.' }],
    mira: [
      { name: 'Drone Batedor', type: 'scan', charges: 1, r: 22, dur: 3.5, col: 0xff7ad9, desc: 'Revela inimigos num raio de 22 m por 3,5 s.' },
      { name: 'Dardo Rosa', type: 'tag', charges: 2, dur: 8, col: 0xff7ad9, desc: 'Marca o inimigo por 8 s para todo o time.' },
      { name: 'Satélite', type: 'revealAll', ult: true, dur: 6, col: 0xff7ad9, desc: 'Revela todos os inimigos por 6 s.' }],
    zed: [
      { name: 'Passo Mudo', type: 'dash', charges: 1, col: 0xff5a5a, desc: 'Esquiva veloz para trocar de posição.' },
      { name: 'Mina Silenciosa', type: 'trap', charges: 2, col: 0xff5a5a, desc: 'Mina: dano, lentidão e revelação de quem pisar.' },
      { name: 'Execução', type: 'haste', ult: true, dur: 11, speed: 1.22, fire: 1.25, col: 0xff5a5a, desc: 'Por 11 s corre 22% mais e atira 25% mais rápido.' }],
    pyra: [
      { name: 'Bola de Fogo', type: 'fire', charges: 1, r: 3.6, life: 8, col: 0xffd23a, desc: 'Chão em chamas: nega área e interrompe plant/defuse.' },
      { name: 'Onda de Choque', type: 'shock', charges: 2, r: 4.5, col: 0xffd23a, desc: '35 de dano e lentidão nos inimigos próximos.' },
      { name: 'Sol Caído', type: 'strike', ult: true, r: 10, col: 0xffd23a, desc: 'Explosão solar após 1,5 s: até 90 de dano.' }],
    noor: [
      { name: 'Luz Dourada', type: 'heal', charges: 1, r: 4.5, life: 11, col: 0xffe27a, desc: 'Zona que cura aliados 10 PV/s por 11 s.' },
      { name: 'Bênção', type: 'focus', charges: 1, r: 4.5, life: 12, col: 0xffe27a, desc: 'Aliados na zona plantam/desarmam 2× mais rápido.' },
      { name: 'Ressurreição', type: 'revive', ult: true, col: 0xffe27a, desc: 'Traz de volta o último aliado abatido neste round.' }],
    kodo: [
      { name: 'Cápsula de Gás', type: 'smoke', charges: 3, r: 3, life: 10, col: 0x74e0a0, desc: 'Três cápsulas curtas de fumaça.' },
      { name: 'Raízes', type: 'slow', charges: 1, r: 5, life: 10, col: 0x74e0a0, desc: 'Zona grande que reduz a velocidade em 55%.' },
      { name: 'Muralha Viva', type: 'wall', ult: true, w: 10, h: 4, life: 14, col: 0x74e0a0, desc: 'Muralha gigante de 14 s.' }],
    echo: [
      { name: 'Eco', type: 'scan', charges: 1, r: 24, dur: 3, col: 0x5affd8, desc: 'Pulso de 24 m: revela inimigos por 3 s.' },
      { name: 'Flash Sonoro', type: 'flash', charges: 1, col: 0x5affd8, desc: 'Cega inimigos no ponto — ideal para retake.' },
      { name: 'Frequência', type: 'revealAll', ult: true, dur: 5, slow: 2, col: 0x5affd8, desc: 'Revela todos e os atrasa por 2 s.' }]
  };

  // ---- cadência agendada (Pattern 1) ----
  V.Fire = {
    newState() { return { next: -Infinity }; },
    step(st, now, held, ammo, rate, auto, cb) {
      const interval = 1 / rate;
      if (!held || ammo <= 0) return ammo;
      if (st.next < now - interval) st.next = now;
      while (st.next <= now + 1e-9 && ammo > 0) {
        cb(); ammo--; st.next += interval;
        if (!auto) { if (st.next < now) st.next = now; break; }
      }
      return ammo;
    },
  };
  V.dmgAt = function (w, zone, dist) {
    const f = w.falloff; let m = 1;
    if (dist > f.start) m = Math.max(f.floor, 1 - (1 - f.floor) * (dist - f.start) / Math.max(1, f.end - f.start));
    return Math.round(w.dmg[zone] * m);
  };
  V.ttkTable = function (hps) {
    hps = hps || [100, 150]; const rows = [];
    V.WEAPONS.forEach(w => hps.forEach(hp => ['head', 'body', 'legs'].forEach((z, i) => {
      const d = w.dmg[i] * (w.pellets > 1 ? Math.ceil(w.pellets * 0.6) : 1), shots = Math.ceil(hp / d); // escopeta: ~60% dos chumbos a curta distância
      rows.push({ w: w.id, hp, zone: z, dmg: d, shots, ttk: +((shots - 1) / w.rate).toFixed(3) });
    })));
    return rows;
  };
  V.adsScale = function (hipFovV, zoom) { const ads = 2 * Math.atan(Math.tan(hipFovV / 2) / zoom); return Math.tan(ads / 2) / Math.tan(hipFovV / 2); };
  V.hToVFov = (h, aspect) => 2 * Math.atan(Math.tan(h / 2) / aspect);
})(window.VAL);
