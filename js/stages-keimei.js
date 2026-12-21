// 啓明高校ステージ（校門前・中庭・テニスコート）
// 足場の数字は KS.defineStage の中。invisible:true の足場は見た目を view で作る（門柱・ひさし・枝・ネット）

// 攻撃中のキャラをひるませる（先生に見られた・ボールが当たった）
function ksFlinch(g, f, stun, say) {
  f.move = null; f.charging = false; f.setState('hitstun'); f.stun = stun; f.kbv = 0; f.vx = 0;
  if (say) g.emit('say', f, say);
  g.emit('hit', f, { x: f.x, y: f.y + 1, d: 0, kb: 0 });
}

// ---------------- 校門前 ----------------
KS.defineStage({
  id: 'gate', name: '啓明高校・校門前', sub: '門柱とひさしが足場。チャイムが鳴ると宮田先生が窓から…',
  solids: [{ x1: -10, x2: 10, y: 0, bottom: -3.5 }],
  plats: [{ x1: -6.3, x2: -4.7, y: 2.7, thin: true, invisible: true }, { x1: 4.7, x2: 6.3, y: 2.7, thin: true, invisible: true },
    { x1: -2.8, x2: 2.8, y: 5.2, thin: true, invisible: true }],
  blast: { l: -21, r: 21, t: 16, b: -10 },
  spawns: [[-5.5, 0], [5.5, 0], [-2, 0], [2, 0]], respawnY: 7.5,
  cam: { l: -16, r: 16, t: 12, b: -7 },
  sky: [0x5d9bd5, 0xd8ecff], fog: 0xcfe2f5, ground: 0x6f6a64, groundTop: 0xb9b2a6, groundTex: 'concrete', topTex: 'tile',
  light: { sun: 0xfff2dc, sunI: 0.9, amb: 0.65, dir: [8, 16, 12] },
  evening: { sky: [0x2b2a5c, 0xff9a5a], fog: 0xe8a27a, light: { sun: 0xffb070, sunI: 0.95, amb: 0.5, sky: 0xffc8a0, groundC: 0x3a3050, dir: [-14, 6, 10] } },
  chime: { every: [900, 1400], ring: 150, look: 90, stun: 30 }, // チャイムの間隔・鳴ってから先生が出るまで・見ている長さ・ひるみ
  init: function (s) { s.cT = 600; s.cPhase = 'quiet'; },
  update: function (g) {
    var s = g.stage, cfg = s.def.chime;
    if (--s.cT > 0) {
      // 先生が見ている間に攻撃を始めたキャラもひるむ
      if (s.cPhase === 'look') g.fighters.forEach(function (f) { if (!f.dead && f.state === 'attack' && f.mf === 1 && f.inv <= 0 && !(f.move && f.move.super)) ksFlinch(g, f, cfg.stun, 'すみません…'); });
      return;
    }
    if (s.cPhase === 'quiet') { s.cPhase = 'ring'; s.cT = cfg.ring; g.emit('chime'); }
    else if (s.cPhase === 'ring') {
      s.cPhase = 'look'; s.cT = cfg.look; g.emit('teacher', 'look');
      g.fighters.forEach(function (f) { if (!f.dead && f.state === 'attack' && f.inv <= 0 && !(f.move && f.move.super)) ksFlinch(g, f, cfg.stun, 'すみません…'); });
    } else { s.cPhase = 'quiet'; s.cT = cfg.every[0] + Math.floor(g.rng() * (cfg.every[1] - cfg.every[0])); }
  },
  view: function (g, st) {
    var V = SV(), T = V.T, d = st.def;
    var brick = KS.pmat('brick', 0xa0523a, 1, 2);
    // 道路（手前）と歩道
    var road = new T.Mesh(new T.BoxGeometry(80, 0.1, 6), KS.pmat('asphalt', 0x3c3d42, 20, 2)); road.position.set(0, -0.3, 7); g.add(road);
    for (var x = -38; x < 40; x += 4) V.box(2, 0.02, 0.18, 0xf2f2f2, x, -0.24, 7, g);
    V.box(80, 0.3, 0.5, 0x9a958c, 0, -0.15, 3.75, g); // 縁石
    // 門柱（レンガ）と門
    [-1, 1].forEach(function (sd) {
      var post = new T.Mesh(new T.BoxGeometry(1.6, 2.7, 1.6), brick); post.position.set(sd * 5.5, 1.35, 0); g.add(post);
      V.box(1.8, 0.16, 1.8, 0x8c8478, sd * 5.5, 2.62, 0, g);                       // 笠石
      var lamp = V.cyl(0.18, 0.3, 0xfff2c4, sd * 5.5, 2.9, 0, g, 10); lamp.material.emissive = new T.Color(0x332a10);
    });
    V.text('啓明高等学校', '#2b2b2b', '#e8e2d2', 0.5, 1.9, -5.5, 1.45, 0.82, g);        // 表札（縦書き風に細長く）
    // 開いている引き戸の門（左の門柱の外へ寄せてある）
    for (var gx = -9.6; gx <= -6.6; gx += 0.3) V.box(0.05, 1.6, 0.05, 0x3a3f46, gx, 0.85, -0.9, g);
    V.box(3.2, 0.08, 0.08, 0x3a3f46, -8.1, 1.62, -0.9, g); V.box(3.2, 0.08, 0.08, 0x3a3f46, -8.1, 0.1, -0.9, g);
    V.box(20, 0.03, 0.12, 0x777777, 0, 0.025, -0.9, g); // レール
    // 生け垣
    var hedgeM = KS.pmat('grass', 0x3f7a3a, 3, 1);
    [[-14, 7], [14, 7]].forEach(function (h) { var m = new T.Mesh(new T.BoxGeometry(h[1], 1.3, 1.2), hedgeM); m.position.set(h[0], 0.65, -1.6); g.add(m); });
    for (var hx = -17; hx <= 17; hx += 1.2) if (Math.abs(hx) > 10.5) { var b = new T.Mesh(new T.SphereGeometry(0.75, 8, 6), hedgeM); b.position.set(hx, 1.2, -1.6); b.scale.y = 0.7; g.add(b); }
    // 校舎（中のレイヤー）
    var mid = KS.layer(g, 0.25);
    var wall = new T.Mesh(new T.BoxGeometry(44, 13, 3), KS.pmat('concrete', 0xe9e1cf, 10, 4)); wall.position.set(0, 6.3, -11); mid.add(wall);
    V.box(44.4, 0.4, 3.4, 0xcfc6b2, 0, 12.9, -11, mid);
    for (var fl = 0; fl < 3; fl++) for (var wx = -20; wx <= 20; wx += 3.2) {
      if (fl === 0 && Math.abs(wx) < 3) continue;
      V.box(2.4, 1.9, 0.1, 0x9fc4de, wx, 2.6 + fl * 3.6, -9.45, mid); V.box(0.08, 1.9, 0.14, 0xffffff, wx, 2.6 + fl * 3.6, -9.4, mid);
      V.box(2.6, 0.1, 0.3, 0xd7cfbd, wx, 1.6 + fl * 3.6, -9.35, mid);
    }
    // 入口とひさし（足場）
    V.box(5, 3.2, 0.2, 0x6b7d8c, 0, 1.6, -9.4, mid);
    var eave = st.plats[2];
    V.box(eave.x2 - eave.x1 + 0.4, 0.3, 3.2, 0xd9d2c3, 0, eave.y - 0.15, -1.2, g);
    V.box(0.25, eave.y, 0.25, 0xbfb7a6, eave.x1 + 0.3, eave.y / 2, -2.5, g); V.box(0.25, eave.y, 0.25, 0xbfb7a6, eave.x2 - 0.3, eave.y / 2, -2.5, g);
    // 時計
    var ck = V.cyl(0.9, 0.15, 0xffffff, 0, 11.3, -9.4, mid, 24); ck.rotation.x = Math.PI / 2;
    var hh = V.box(0.08, 0.5, 0.03, 0x111111, 0, 11.5, -9.3, mid); hh.rotation.z = 2.0; V.box(0.05, 0.7, 0.03, 0x111111, 0, 11.6, -9.29, mid);
    // 宮田先生が顔を出す窓（2階・右）
    var win = new T.Group(); win.position.set(8.0, 6.2, -9.3); mid.add(win);
    var face = new T.Mesh(new T.PlaneGeometry(1.6, 1.6), new T.MeshBasicMaterial({ map: KS.tex('assets/faces/miyata.webp'), transparent: true }));
    face.position.set(0, -0.2, 0.05); face.visible = false; win.add(face);
    var shutter = V.box(2.4, 1.9, 0.08, 0x9fc4de, 0, 0, 0.12, win);
    var ex = V.text('！', '#ff2020', null, 1.2, 0.6, 0, 1.4, 0.2, win); ex.visible = false;
    g.userData.miya = { face: face, shutter: shutter, ex: ex };
    // 奥：木と空（奥のレイヤー）
    var far = KS.layer(g, 0.7);
    for (var tx = -40; tx <= 40; tx += 5) { var tr = new T.Mesh(new T.SphereGeometry(2.2, 8, 6), KS.mat(0x4f8a4a)); tr.position.set(tx + (tx % 3), 9 + (tx % 2), -30); far.add(tr); V.box(0.4, 8, 0.4, 0x5a4030, tx + (tx % 3), 4, -30, far); }
  },
  animate: function (g, game) {
    var m = g.userData.miya, ph = game.stage.cPhase;
    m.face.visible = ph === 'look'; m.shutter.visible = ph !== 'look';
    m.ex.visible = ph === 'look' && (game.frame >> 3) % 2 === 0;
  },
});

// ---------------- 中庭 ----------------
KS.defineStage({
  id: 'courtyard', name: '啓明高校・中庭', sub: '木の枝とベンチが足場。ときどき吹奏楽が聞こえる',
  solids: [{ x1: -9.5, x2: 9.5, y: 0, bottom: -3.5 }],
  plats: [{ x1: -7.6, x2: -5.4, y: 1.0, thin: true, invisible: true }, { x1: 5.4, x2: 7.6, y: 1.0, thin: true, invisible: true },
    { x1: -3.8, x2: -1.0, y: 3.3, thin: true, invisible: true }, { x1: 1.0, x2: 3.8, y: 4.4, thin: true, invisible: true }, { x1: -1.3, x2: 1.3, y: 6.5, thin: true, invisible: true }],
  blast: { l: -20, r: 20, t: 16, b: -10 },
  spawns: [[-5, 0], [5, 0], [-2, 0], [2, 0]], respawnY: 8,
  cam: { l: -16, r: 16, t: 12, b: -7 },
  sky: [0x8fb6d9, 0xe6eef2], fog: 0xd6dde0, ground: 0x7a6a58, groundTop: 0x5f8f45, groundTex: 'brick', topTex: 'grass',
  light: { sun: 0xfff4e0, sunI: 0.85, amb: 0.7, dir: [-8, 15, 10] },
  brass: { every: [700, 1300] },
  init: function (s) { s.bT = 300; s.playT = 0; },
  update: function (g) {
    var s = g.stage;
    if (s.playT > 0) s.playT--;
    if (--s.bT > 0) return;
    s.bT = s.def.brass.every[0] + Math.floor(g.rng() * (s.def.brass.every[1] - s.def.brass.every[0])); s.playT = 200;
    g.emit('brass');
  },
  view: function (g, st) {
    var V = SV(), T = V.T;
    // 遠くの背景：中庭の写真（人が写っていない上の部分だけ。少しぼかしてある）
    var far = KS.layer(g, 0.82);
    KS.photoBackdrop(far, 'assets/stages/courtyard.webp', 128, 34.8, 0, 13, -60, 0xdfe6e4);
    // 写真の下のふちを植え込みでかくす（中のレイヤー）
    var mid = KS.layer(g, 0.4), bush = KS.pmat('grass', 0x47783d, 2, 1);
    for (var bx = -50; bx <= 50; bx += 2.2) { var b = new T.Mesh(new T.SphereGeometry(1.8, 8, 6), bush); b.position.set(bx, -0.4 + (Math.abs(bx * 7) % 3) * 0.4, -20); b.scale.set(1.2, 0.8, 0.7); mid.add(b); }
    var lawn = new T.Mesh(new T.BoxGeometry(120, 0.2, 18), KS.pmat('grass', 0x5f8f45, 30, 5)); lawn.position.set(0, -0.6, -11); mid.add(lawn);
    // 木（真ん中）：幹と枝。枝が足場
    var bark = KS.pmat('wood', 0x6b4a2f, 1, 3), leaf = KS.mat(0x3f7f3a);
    var trunk = new T.Mesh(new T.CylinderGeometry(0.45, 0.6, 7.5, 10), bark); trunk.position.set(0, 3.6, -1.4); g.add(trunk);
    st.plats.slice(2).forEach(function (p) {
      var cx = (p.x1 + p.x2) / 2, len = p.x2 - p.x1;
      var br = new T.Mesh(new T.CylinderGeometry(0.16, 0.24, len + 0.6, 8), bark); br.rotation.z = Math.PI / 2; br.position.set(cx, p.y - 0.18, -0.2); g.add(br);
      var link = new T.Mesh(new T.CylinderGeometry(0.15, 0.2, Math.hypot(cx, 0.5) + 0.4, 6), bark); link.position.set(cx / 2, p.y - 0.4, -0.8); link.rotation.z = Math.atan2(cx, 0.6) * -1; g.add(link);
      for (var k = 0; k < 3; k++) { var lf = new T.Mesh(new T.SphereGeometry(0.9, 8, 6), leaf); lf.position.set(p.x1 + len * (k + 0.5) / 3, p.y + 0.9, -0.9); lf.scale.set(1, 0.7, 0.8); g.add(lf); }
    });
    var crown = new T.Mesh(new T.SphereGeometry(3.2, 10, 8), leaf); crown.position.set(0, 8.6, -2.2); crown.scale.set(1.3, 0.8, 0.6); g.add(crown);
    // ベンチ（足場）
    st.plats.slice(0, 2).forEach(function (p) {
      var cx = (p.x1 + p.x2) / 2, w = p.x2 - p.x1, wood = KS.pmat('wood', 0xa77b4f, 2, 1);
      for (var k = 0; k < 3; k++) { var sl = new T.Mesh(new T.BoxGeometry(w, 0.08, 0.22), wood); sl.position.set(cx, p.y - 0.05, -0.3 + k * 0.26); g.add(sl); }
      var backr = new T.Mesh(new T.BoxGeometry(w, 0.5, 0.08), wood); backr.position.set(cx, p.y + 0.4, -0.55); g.add(backr);
      [p.x1 + 0.2, p.x2 - 0.2].forEach(function (lx) { V.box(0.1, p.y, 0.7, 0x3a3f46, lx, p.y / 2, -0.1, g); });
    });
    // 手前の植え込み
    for (var fx = -11; fx <= 11; fx += 2.4) { var f2 = new T.Mesh(new T.SphereGeometry(0.7, 8, 6), bush); f2.position.set(fx, -0.1, 3.4); f2.scale.y = 0.6; g.add(f2); }
    // 音符（吹奏楽が聞こえているとき）
    var notes = [];
    for (var n = 0; n < 6; n++) { var t = V.text(n % 2 ? '♪' : '♫', '#ffffff', null, 1, 1, 0, 0, -4, g); t.visible = false; notes.push(t); }
    g.userData.notes = notes;
  },
  animate: function (g, game) {
    var s = game.stage, notes = g.userData.notes;
    notes.forEach(function (t, i) {
      t.visible = s.playT > 0;
      if (!t.visible) return;
      var k = ((200 - s.playT) / 200 + i / 6) % 1;
      t.position.set(-12 + i * 4.5 + Math.sin(k * 6 + i) * 0.6, 6 + k * 6, -6); t.material.opacity = Math.sin(k * Math.PI); t.material.transparent = true;
    });
  },
});

// ---------------- テニスコート ----------------
KS.defineStage({
  id: 'tennis', name: '啓明高校・テニスコート', sub: 'ネットの上に立てる。ときどきボールが飛んでくる',
  solids: [{ x1: -10.5, x2: 10.5, y: 0, bottom: -3.5 }],
  plats: [{ x1: -0.5, x2: 0.5, y: 1.1, thin: true, invisible: true }, { x1: -9.4, x2: -7.8, y: 3.2, thin: true, invisible: true },
    { x1: -5.2, x2: -2.4, y: 3.6, thin: true }, { x1: 2.4, x2: 5.2, y: 3.6, thin: true }],
  blast: { l: -21, r: 21, t: 16, b: -10 },
  spawns: [[-5, 0], [5, 0], [-2, 0], [2, 0]], respawnY: 7.5,
  cam: { l: -17, r: 17, t: 12, b: -7 },
  sky: [0x7fb3e6, 0xe8f2fa], fog: 0xd9e6ee, ground: 0x6d6a66, groundTop: 0x2f7d5b, plat: 0xffffff, groundTex: 'concrete', topTex: 'court', platTex: 'concrete',
  light: { sun: 0xfffaf0, sunI: 0.95, amb: 0.65, dir: [6, 18, 12] },
  balls: { every: [240, 480], d: 2, stun: 14, spd: 0.32 }, // テニスボール：間隔・ダメージ・ひるみ・速さ
  init: function (s) { s.balls = []; s.bT = 240; s.ballId = 0; },
  update: function (g) {
    var s = g.stage, cfg = s.def.balls;
    if (--s.bT <= 0) {
      s.bT = cfg.every[0] + Math.floor(g.rng() * (cfg.every[1] - cfg.every[0]));
      var side = g.rng() < 0.5 ? -1 : 1;
      s.balls.push({ id: ++s.ballId, x: side * 16, y: 3 + g.rng() * 4, vx: -side * cfg.spd * (0.8 + g.rng() * 0.4), vy: 0.12, t: 0 });
      g.emit('tennisball');
    }
    for (var i = s.balls.length - 1; i >= 0; i--) {
      var b = s.balls[i]; b.t++;
      b.vy -= 0.012; b.x += b.vx; b.y += b.vy;
      if (b.y < 0.18 && b.vy < 0 && Math.abs(b.x) < 10.5) { b.y = 0.18; b.vy = -b.vy * 0.75; g.emit('sfx', null, 'pop'); }
      var hit = null;
      g.fighters.forEach(function (f) { if (!hit && !f.dead && f.inv <= 0 && f.state !== 'hitstun' && Math.abs(f.x - b.x) < 0.6 && b.y > f.y && b.y < f.y + f.h()) hit = f; });
      if (hit) { hit.pct += cfg.d; ksFlinch(g, hit, cfg.stun, null); hit.vx = Math.sign(b.vx) * 0.08; g.emit('tennisball'); s.balls.splice(i, 1); continue; }
      if (b.t > 300 || b.y < -12 || Math.abs(b.x) > 22) s.balls.splice(i, 1);
    }
  },
  view: function (g, st) {
    var V = SV(), T = V.T;
    // 遠くの背景：テニスコートの写真（小さいので少しぼかしてある）
    var far = KS.layer(g, 0.85);
    KS.photoBackdrop(far, 'assets/stages/tennis.webp', 84, 60, 0, 10, -60, 0xe4ece8);
    // フェンス（中のレイヤー）：写真の下のふちをかくす
    var mid = KS.layer(g, 0.35);
    var c = document.createElement('canvas'); c.width = c.height = 32; var x = c.getContext('2d');
    x.strokeStyle = 'rgba(40,80,60,.9)'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 0); x.lineTo(32, 32); x.moveTo(32, 0); x.lineTo(0, 32); x.stroke();
    var ft = new T.CanvasTexture(c); ft.wrapS = ft.wrapT = T.RepeatWrapping; ft.repeat.set(60, 6);
    var fence = new T.Mesh(new T.PlaneGeometry(120, 8), new T.MeshBasicMaterial({ map: ft, transparent: true })); fence.position.set(0, 3, -16); mid.add(fence);
    for (var px = -60; px <= 60; px += 6) V.box(0.15, 8, 0.15, 0x2f4f3f, px, 3, -16, mid);
    var court2 = new T.Mesh(new T.BoxGeometry(120, 0.2, 14), KS.pmat('court', 0x2a6e8f, 30, 4)); court2.position.set(0, -0.5, -9); mid.add(court2);
    // コートの白線
    V.box(21, 0.02, 0.1, 0xffffff, 0, 0.022, 1.8, g); V.box(21, 0.02, 0.1, 0xffffff, 0, 0.022, -1.8, g); V.box(0.1, 0.02, 3.6, 0xffffff, -6.4, 0.022, 0, g); V.box(0.1, 0.02, 3.6, 0xffffff, 6.4, 0.022, 0, g);
    V.box(12.8, 0.02, 0.08, 0xffffff, 0, 0.022, 0, g);
    // ネット（足場）
    var nc = document.createElement('canvas'); nc.width = nc.height = 16; var nx = nc.getContext('2d');
    nx.strokeStyle = 'rgba(20,20,20,.9)'; nx.lineWidth = 1.5; nx.strokeRect(0, 0, 16, 16);
    var nt = new T.CanvasTexture(nc); nt.wrapS = nt.wrapT = T.RepeatWrapping; nt.repeat.set(1, 6);
    var net = new T.Mesh(new T.PlaneGeometry(4.2, 1.0), new T.MeshBasicMaterial({ map: nt, transparent: true, side: T.DoubleSide })); net.rotation.y = Math.PI / 2; net.position.set(0, 0.55, 0); g.add(net);
    V.box(0.12, 0.1, 4.2, 0xffffff, 0, 1.06, 0, g); V.cyl(0.07, 1.2, 0x555555, 0, 0.6, 2.2, g); V.cyl(0.07, 1.2, 0x555555, 0, 0.6, -2.2, g);
    // 審判台（足場）
    var ch = st.plats[1];
    V.box(ch.x2 - ch.x1, 0.15, 1.2, 0x2f6f4f, (ch.x1 + ch.x2) / 2, ch.y - 0.08, -0.6, g);
    [ch.x1 + 0.15, ch.x2 - 0.15].forEach(function (lx) { V.box(0.12, ch.y, 0.12, 0x2f6f4f, lx, ch.y / 2, -0.6, g); });
    V.box(ch.x2 - ch.x1, 0.8, 0.1, 0x2f6f4f, (ch.x1 + ch.x2) / 2, ch.y + 0.4, -1.15, g);
    // ボール
    g.userData.balls = new Map();
  },
  animate: function (g, game) {
    var map = g.userData.balls, seen = {}, T = THREE;
    game.stage.balls.forEach(function (b) {
      seen[b.id] = 1; var m = map.get(b.id);
      if (!m) {
        m = new T.Mesh(new T.SphereGeometry(0.18, 12, 8), new T.MeshLambertMaterial({ color: 0xd8f03a, emissive: 0x222800 }));
        var ol = new T.Mesh(m.geometry, new T.MeshBasicMaterial({ color: 0x111111, side: T.BackSide })); ol.scale.setScalar(1.25); m.add(ol);
        g.add(m); map.set(b.id, m);
      }
      m.position.set(b.x, b.y, 0.3); m.rotation.z -= b.vx * 0.8;
    });
    map.forEach(function (m, id) { if (!seen[id]) { g.remove(m); map.delete(id); } });
  },
});
