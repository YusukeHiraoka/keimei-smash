// ステージ：足場（solids＝ガケつきの地面、plats＝すり抜け床）と見た目
// x1,x2 = 左右の端、y = 上面の高さ、bottom = 下面。blast = 場外ライン。cam = カメラが動ける範囲
KS.stages = {};
KS.stageOrder = [];
KS.defineStage = function (def) { KS.stages[def.id] = def; KS.stageOrder.push(def.id); };

KS.makeStage = function (id) {
  var d = KS.stages[id] || KS.stages[KS.stageOrder[0]];
  var s = JSON.parse(JSON.stringify({ solids: d.solids, plats: d.plats || [], blast: d.blast, spawns: d.spawns, respawnY: d.respawnY, cam: d.cam }));
  s.id = d.id; s.def = d; s.update = d.update; s.ledges = [];
  s.solids.forEach(function (p) {
    if (p.ledge !== false) { s.ledges.push({ x: p.x1, y: p.y, side: -1, plat: p, by: null }); s.ledges.push({ x: p.x2, y: p.y, side: 1, plat: p, by: null }); }
  });
  if (d.init) d.init(s);
  return s;
};

// ---- 見た目の部品（ステージの view から使う。THREE が必要なので描画のときだけ呼ばれる） ----
function SV() {
  var T = THREE, mat = KS.mat;
  function box(w, h, d, c, x, y, z, g) { var m = new T.Mesh(new T.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); if (g) g.add(m); return m; }
  function cyl(r, h, c, x, y, z, g, n) { var m = new T.Mesh(new T.CylinderGeometry(r, r, h, n || 8), mat(c)); m.position.set(x, y, z); if (g) g.add(m); return m; }
  function plane(w, h, tex, x, y, z, g) { var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.05 })); m.position.set(x, y, z); if (g) g.add(m); return m; }
  function text(t, color, bg, w, h, x, y, z, g) { var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: KS.textTex(t, color, bg), transparent: !bg })); m.position.set(x, y, z); if (g) g.add(m); return m; }
  return { T: T, box: box, cyl: cyl, plane: plane, text: text };
}

KS.defineStage({
  id: 'rooftop', name: '屋上', sub: 'シンプルな広い足場',
  solids: [{ x1: -8, x2: 8, y: 0, bottom: -3.5 }],
  plats: [{ x1: -5.6, x2: -2.4, y: 2.6, thin: true }, { x1: 2.4, x2: 5.6, y: 2.6, thin: true }, { x1: -1.6, x2: 1.6, y: 5, thin: true }],
  blast: { l: -19, r: 19, t: 15, b: -10 },
  spawns: [[-4.5, 0], [4.5, 0], [-1.5, 0], [1.5, 0]], respawnY: 7,
  cam: { l: -15, r: 15, t: 12, b: -7 },
  sky: [0x2b5876, 0xf6a96b], ground: 0x8d939c, groundTop: 0xc9ced6, plat: 0xd0d6de, groundTex: 'concrete', topTex: 'concrete', platTex: 'concrete',
  light: { sun: 0xffe0c0, sunI: 0.85, dir: [10, 12, 8] },
  view: rooftopView,
});
KS.defineStage({
  id: 'final', name: '屋上（終点）', sub: '足場なしの平らなステージ',
  solids: [{ x1: -8.5, x2: 8.5, y: 0, bottom: -3.5 }], plats: [],
  blast: { l: -19, r: 19, t: 15, b: -10 },
  spawns: [[-4.5, 0], [4.5, 0], [-1.5, 0], [1.5, 0]], respawnY: 6,
  cam: { l: -15, r: 15, t: 12, b: -7 },
  sky: [0x0d1b3d, 0x5a3f8c], fog: 0x2a2350, ground: 0x6b6f80, groundTop: 0xa7abc0, groundTex: 'concrete', topTex: 'concrete',
  light: { sun: 0xb8c4ff, sunI: 0.6, amb: 0.6, sky: 0x9aa8ff, dir: [-6, 14, 10] },
  view: function (g, st) { rooftopView(g, st, true); },
});
function rooftopView(g, st, night) {
  var V = SV();
  // フェンス・給水塔・街
  for (var x = -8; x <= 8; x += 1) V.box(0.06, 1.2, 0.06, 0x9aa3ad, x, 0.6, -2.6, g);
  V.box(16, 0.06, 0.06, 0x9aa3ad, 0, 1.2, -2.6, g); V.box(16, 0.06, 0.06, 0x9aa3ad, 0, 0.6, -2.6, g);
  var mid = KS.layer(g, 0.35), far = KS.layer(g, 0.8);
  V.cyl(1.2, 2, 0x7d8894, -11, 3, -8, mid, 10); V.box(0.2, 2, 0.2, 0x555, -11.6, 1, -8, mid); V.box(0.2, 2, 0.2, 0x555, -10.4, 1, -8, mid);
  V.box(2.4, 1.2, 1.6, 0x8a929c, 11, 0.6, -7, mid); V.box(0.8, 0.8, 0.8, 0x6d757e, 10, 1.6, -7, mid); // 室外機
  var seed = 7;
  function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
  for (var i = 0; i < 26; i++) {
    var h = 4 + rnd() * 14, w = 3 + rnd() * 4, bx = -60 + i * 4.8;
    V.box(w, h, 3, night ? 0x1b1f3a : 0x6c7a91, bx, -8 + h / 2, -30 - rnd() * 20, far);
    if (night) for (var k = 0; k < 6; k++) V.box(0.4, 0.4, 0.1, 0xffe9a3, bx - w / 3 + rnd() * w * 0.6, -6 + rnd() * h, -28.4, far);
  }
  V.text('啓明', night ? '#ffe14d' : '#ffffff', null, 4, 2, 0, -1.8, 3.02, g);
}

KS.defineStage({
  id: 'classroom', name: '啓明の教室', sub: '机が足場。宮田先生がときどき振り向く',
  solids: [{ x1: -9, x2: 9, y: 0, bottom: -4 }],
  plats: [{ x1: -7.2, x2: -4.8, y: 1.3, thin: true }, { x1: 4.8, x2: 7.2, y: 1.3, thin: true }, { x1: -1.4, x2: 1.4, y: 1.6, thin: true },
    { x1: -4.4, x2: -2.0, y: 3.7, thin: true }, { x1: 2.0, x2: 4.4, y: 3.7, thin: true }],
  blast: { l: -20, r: 20, t: 15, b: -10 },
  spawns: [[-5, 0], [5, 0], [-2.5, 0], [2.5, 0]], respawnY: 6.5,
  cam: { l: -16, r: 16, t: 12, b: -7 },
  sky: [0xd9e6f2, 0xf3efe6], fog: 0xf3efe6, ground: 0x8b6a4a, groundTop: 0xb48a5c, plat: 0x9c7b52, groundTex: 'wood', topTex: 'wood', platTex: 'wood',
  light: { indoor: true, sunI: 0.55, amb: 0.7 },
  teacher: { every: [480, 780], warn: 50, look: 70, stun: 25 }, // 宮田先生：何フレームごとに振り向くか・予告・見ている長さ・ひるみ
  init: function (s) { s.tT = 400; s.tPhase = 'board'; },
  update: function (g) {
    var s = g.stage, cfg = s.def.teacher;
    if (--s.tT > 0) return;
    if (s.tPhase === 'board') { s.tPhase = 'warn'; s.tT = cfg.warn; g.emit('teacher', 'warn'); }
    else if (s.tPhase === 'warn') {
      s.tPhase = 'look'; s.tT = cfg.look; g.emit('teacher', 'look');
      // 振り向いた瞬間に攻撃していたキャラはひるむ
      g.fighters.forEach(function (f) {
        if (f.dead || f.state !== 'attack' || f.inv > 0) return;
        f.move = null; f.charging = false; f.setState('hitstun'); f.stun = cfg.stun; f.kbv = 0; f.vx = 0;
        g.emit('say', f, 'すみません…'); g.emit('hit', f, { x: f.x, y: f.y + 1, d: 0, kb: 0 });
      });
    } else { s.tPhase = 'board'; s.tT = cfg.every[0] + Math.floor(g.rng() * (cfg.every[1] - cfg.every[0])); g.emit('teacher', 'board'); }
  },
  view: function (g, st) {
    var V = SV(), T = V.T;
    V.box(40, 16, 0.4, 0xf1ead8, 0, 5, -6, g);                        // かべ
    V.box(14, 4.2, 0.2, 0x1f4d3a, 0, 5.2, -5.6, g); V.box(14.6, 4.8, 0.15, 0x8b5a2b, 0, 5.2, -5.7, g); // 黒板
    V.text('静かに！', '#ffffff', null, 5, 2.5, -3.5, 5.8, -5.45, g);
    V.box(16, 0.3, 4, 0x8b6a4a, 0, -0.1, -4, g);
    for (var i = -1; i <= 1; i += 2) {
      V.box(3, 4, 0.2, 0xbfe3ff, i * 12, 6, -5.7, g); V.box(0.1, 4, 0.25, 0xffffff, i * 12, 6, -5.65, g); // 窓
      [-1, 1].forEach(function (sd) { var c = V.box(1.1, 4.6, 0.12, 0xe9e2c6, i * 12 + sd * 2.0, 6, -5.45, g); c.scale.x = 1; }); // カーテン
      for (var k = 0; k < 6; k++) V.box(0.06, 4.6, 0.16, 0xd8cfae, i * 12 + (k < 3 ? -2.4 + k * 0.4 : 1.6 + (k - 3) * 0.4), 6, -5.38, g);
    }
    // 時計
    var clock = V.cyl(0.7, 0.12, 0xffffff, 0, 8.6, -5.6, g, 24); clock.rotation.x = Math.PI / 2;
    var rim = new T.Mesh(new T.TorusGeometry(0.7, 0.07, 6, 24), KS.mat(0x333333)); rim.position.set(0, 8.6, -5.5); g.add(rim);
    var hh = V.box(0.06, 0.4, 0.03, 0x111111, 0, 8.75, -5.48, g); hh.rotation.z = 0.9; var mh = V.box(0.04, 0.55, 0.03, 0x111111, 0.1, 8.85, -5.47, g); mh.rotation.z = -0.4;
    // 掲示物
    [[-9, 7.6, '#ffe0e0', '時間割'], [-7.6, 7.8, '#e0f0ff', 'お知らせ'], [7.6, 7.7, '#fff6c8', '模試日程'], [9.1, 7.5, '#e4ffe0', '目標']].forEach(function (n, k) {
      var p = V.text(n[3], '#333333', n[2], 1.2, 1.5, n[0], n[1], -5.6, g); p.rotation.z = (k % 2 ? 0.05 : -0.04);
      V.box(0.12, 0.12, 0.04, 0xd81b1b, n[0], n[1] + 0.68, -5.55, g);
    });
    // 後ろのロッカー（奥のレイヤー）
    var back = KS.layer(g, 0.15);
    for (var lx = -16; lx <= 16; lx += 1.6) { V.box(1.5, 2.2, 0.6, 0x9aa7b4, lx, 1.1, -5.4, back); V.box(0.3, 0.08, 0.05, 0x55606b, lx + 0.4, 1.5, -5.08, back); }
    // 机（足場の下に脚）
    st.plats.forEach(function (p) { if (p.y < 2) { V.box(0.12, p.y, 0.12, 0x555, p.x1 + 0.2, p.y / 2, 0.6, g); V.box(0.12, p.y, 0.12, 0x555, p.x2 - 0.2, p.y / 2, 0.6, g); } });
    // 宮田先生（ふだんは黒板のほう＝背中、振り向くと顔）
    var tex = KS.tex('assets/faces/miyata_body.webp');
    var t = V.plane(2.6, 5.3, tex, 4.2, 2.65, -5.2, g);
    t.material = t.material.clone(); g.userData.teacher = t;
    var ex = V.text('！', '#ff2020', null, 1.6, 0.8, 4.2, 6.2, -5, g); ex.visible = false; g.userData.excl = ex;
  },
  animate: function (g, game, rend) {
    var t = g.userData.teacher, ph = game.stage.tPhase;
    t.material.color.setHex(ph === 'look' ? 0xffffff : 0x1c1c22);   // 背中は黒いシルエット
    t.scale.x = ph === 'look' ? 1 : -1;
    g.userData.excl.visible = ph === 'warn' && (game.frame >> 3) % 2 === 0;
  },
});

KS.defineStage({
  id: 'sushi', name: '回転寿司みさき', sub: 'レーンは流れていて、ときどき皿が流れてくる',
  solids: [{ x1: -8.5, x2: 8.5, y: 0, bottom: -3.5 }],
  plats: [{ x1: -7, x2: 7, y: 2.6, thin: true, conv: 0.03, lane: true }, { x1: -2, x2: 2, y: 5, thin: true }],
  blast: { l: -19, r: 19, t: 15, b: -10 },
  spawns: [[-4.5, 0], [4.5, 0], [-1.5, 0], [1.5, 0]], respawnY: 7,
  cam: { l: -15, r: 15, t: 12, b: -7 },
  sky: [0x6b2d1f, 0xf0c27b], fog: 0xd9a066, ground: 0x6b3f1d, groundTop: 0xc9a06b, plat: 0x555a63, groundTex: 'wood', topTex: 'wood',
  light: { indoor: true, sun: 0xfff0d8, sunI: 0.6, amb: 0.65, groundC: 0x6b3f1d },
  plates: { every: 300, sushi: 0.6 }, // 何フレームごとに皿が来るか・寿司（回復）の割合（残りは投げ皿）
  init: function (s) { s.pT = 120; },
  update: function (g) {
    var s = g.stage, lane = s.plats[0];
    if (--s.pT > 0) return;
    s.pT = s.def.plates.every;
    var it = g.spawnItem(g.rng() < s.def.plates.sushi ? 'sushi' : 'plate', lane.x1 + 0.2, lane.y + 0.3, 0, 0);
    it.ground = true; it.plat = lane; it.y = lane.y + it.r;
  },
  view: function (g, st) {
    var V = SV(), T = V.T, lane = st.plats[0];
    V.box(40, 16, 0.4, 0x8b2d1f, 0, 5, -7, g);
    for (var i = -3; i <= 3; i++) { V.cyl(0.6, 1.2, 0xff4d2e, i * 5, 7.5, -6.4, g, 10); } // ちょうちん
    V.text('回転寿司 みさき', '#ffffff', '#1f2a44', 9, 1.6, 0, 9.5, -6.7, g);
    // レーン（縞が流れる）
    var belt = new T.Group(); g.add(belt); g.userData.belt = belt;
    V.box(lane.x2 - lane.x1, 0.3, 1.6, 0x3d4148, 0, lane.y - 0.25, 0, g);
    for (var x = lane.x1; x < lane.x2; x += 0.6) V.box(0.25, 0.04, 1.5, 0x9aa3ad, x, lane.y + 0.01, 0, belt);
    V.box(0.3, lane.y, 0.3, 0x3d4148, -5, lane.y / 2, 0, g); V.box(0.3, lane.y, 0.3, 0x3d4148, 5, lane.y / 2, 0, g);
    V.box(17, 1.2, 1, 0xc9a06b, 0, -0.6, 2.6, g);
    // のれん
    for (var n = 0; n < 4; n++) { V.text('すし'.charAt(n % 2) || '', '#ffffff', '#1f2a44', 1.1, 2.0, -12.6 + n * 1.2, 7.6, -6.6, g); }
    [-1, 1].forEach(function (sd) { for (var k = 0; k < 3; k++) V.text(['み', 'さ', 'き'][k], '#ffffff', '#8b1c1c', 1.0, 1.8, sd * 11.5 + (k - 1) * 1.05, 7.7, -6.6, g); });
    // 湯のみ・タッチパネル（席ごと）
    for (var sx = -7; sx <= 7; sx += 3.5) {
      var cup = V.cyl(0.18, 0.36, 0x6b8f6b, sx + 0.5, 0.18, 2.4, g, 12); V.cyl(0.14, 0.02, 0x7a5a2a, sx + 0.5, 0.36, 2.4, g, 12);
      var pnl = V.box(0.9, 0.6, 0.06, 0x1a1a1a, sx - 0.4, 0.55, 2.2, g); pnl.rotation.x = -0.4;
      var scr = V.text('ご注文', '#ffffff', '#2a6cd8', 0.8, 0.5, sx - 0.4, 0.56, 2.24, g); scr.rotation.x = -0.4;
      V.box(0.08, 0.35, 0.08, 0x333333, sx - 0.4, 0.2, 2.1, g);
    }
    // 奥の調理場（奥のレイヤー）
    var back = KS.layer(g, 0.2);
    V.box(30, 2.4, 1, 0xd9d2c3, 0, 1.2, -6.2, back);
    for (var b2 = -12; b2 <= 12; b2 += 3) V.cyl(0.3, 0.8, 0xe9e2d0, b2, 2.8, -6.2, back, 10);
  },
  animate: function (g, game) {
    var b = g.userData.belt, lane = game.stage.plats[0];
    b.children.forEach(function (m) { m.position.x += lane.conv; if (m.position.x > lane.x2) m.position.x = lane.x1; });
  },
});

KS.defineStage({
  id: 'gym', name: '体育館', sub: 'バスケットゴールが足場',
  solids: [{ x1: -10, x2: 10, y: 0, bottom: -3 }],
  plats: [{ x1: -9, x2: -7.4, y: 4.6, thin: true }, { x1: 7.4, x2: 9, y: 4.6, thin: true }, { x1: -4.2, x2: -2, y: 1.8, thin: true }, { x1: 2, x2: 4.2, y: 1.8, thin: true }],
  blast: { l: -21, r: 21, t: 16, b: -10 },
  spawns: [[-5, 0], [5, 0], [-1.5, 0], [1.5, 0]], respawnY: 7,
  cam: { l: -17, r: 17, t: 13, b: -7 },
  sky: [0x3a3f52, 0x7d6b55], fog: 0x6b5f50, ground: 0x7a5530, groundTop: 0xd7a96b, plat: 0xffffff, groundTex: 'wood', topTex: 'wood',
  light: { indoor: true, sunI: 0.5, amb: 0.75 },
  view: function (g, st) {
    var V = SV();
    V.box(50, 18, 0.4, 0xd9cdb8, 0, 6, -9, g);
    for (var x = -20; x <= 20; x += 4) V.box(0.3, 18, 0.5, 0xbfae92, x, 6, -8.7, g);
    V.text('啓明', '#c4161c', null, 6, 3, 0, 9, -8.6, g);
    V.box(20, 0.02, 0.1, 0xffffff, 0, 0.022, 0.5, g); V.cyl(2, 0.03, 0xffffff, 0, 0.022, 0, g, 24);
    [-1, 1].forEach(function (sd) {
      var bx = sd * 8.2;
      V.box(2.2, 1.6, 0.1, 0xffffff, sd * 9.4, 5.8, -0.6, g);               // ボード
      V.box(0.12, 6, 0.12, 0x888888, sd * 9.9, 3, -0.8, g);
      var ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.05, 6, 16), KS.mat(0xff6a00)); ring.rotation.x = Math.PI / 2; ring.position.set(bx, 4.55, 0); g.add(ring);
    });
    st.plats.forEach(function (p) { if (p.y < 3) { V.box(0.15, p.y, 0.15, 0x666, p.x1 + 0.2, p.y / 2, 0, g); V.box(0.15, p.y, 0.15, 0x666, p.x2 - 0.2, p.y / 2, 0, g); } });
  },
});
