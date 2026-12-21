// ステージの小物（物理エンジン cannon-es を CDN から読む）：机・いす・寿司皿・湯のみ・テニスボール・コーン
// 見た目だけ：キャラは小物にぶつからない（キャラ→小物は押す・飛ばすが、小物→キャラは何もしない）
// 多すぎたら古いものから消す。画質「軽い」では少なめ
(function () {
  var T = THREE, CANNON = null, loading = null;
  var URL_ = 'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js';
  function load() {
    if (!loading) loading = import(URL_).then(function (m) { CANNON = m; return m; }).catch(function () { return null; });
    return loading;
  }

  // ステージごとの小物：[種類, x, z]
  var LAYOUT = {
    classroom: [['desk', -6, -1.2], ['chair', -5.2, -0.6], ['desk', 3.5, -1.3], ['chair', 4.3, -0.5], ['desk', -1.5, -1.6], ['chair', 0.8, -0.8], ['desk', 7, -1.2]],
    sushi: [['plate', -5, -0.8], ['cup', -4.4, -0.6], ['plate', -1.5, -0.9], ['cup', 1, -0.7], ['plate', 3, -0.9], ['cup', 5.5, -0.6], ['plate', 6.2, -1]],
    tennis: [['ball', -6, -0.7], ['ball', -3.5, -1], ['ball', -1, -0.6], ['ball', 2.4, -0.9], ['ball', 5, -0.7], ['ball', 7, -1.1]],
    gate: [['cone', -7.5, -0.9], ['cone', -4, -1.1], ['cone', 4, -1.1], ['cone', 7.5, -0.9]],
  };
  // ヒットで飛び散るキャラの持ち物
  var SCATTER = { satake: 'plate', endo: 'plate', komiya: 'book', kano: 'book', miyata: 'book', yusuke: 'chalk', miyazato: 'cup', hoshino: 'ball' };

  function mk(kind) {
    var g = new T.Group(), m = function (geo, c, x, y, z) { var o = new T.Mesh(geo, KS.mat(c)); o.position.set(x || 0, y || 0, z || 0); o.castShadow = true; g.add(o); return o; };
    var B = function (w, h, d) { return new T.BoxGeometry(w, h, d); }, shape, mass, size;
    switch (kind) {
      case 'desk': m(B(1.1, 0.06, 0.7), 0xc89b63, 0, 0.36); [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sz) { m(B(0.05, 0.7, 0.05), 0x9aa3ad, sx * 0.48, 0, sz * 0.3); }); }); size = [0.55, 0.39, 0.35]; mass = 4; break;
      case 'chair': m(B(0.5, 0.05, 0.5), 0xc89b63, 0, 0.0); m(B(0.5, 0.5, 0.05), 0xc89b63, 0, 0.27, -0.23); [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sz) { m(B(0.04, 0.45, 0.04), 0x9aa3ad, sx * 0.22, -0.24, sz * 0.22); }); }); size = [0.25, 0.48, 0.25]; mass = 2; break;
      case 'plate': m(new T.CylinderGeometry(0.28, 0.2, 0.06, 14), 0xffffff); m(new T.CylinderGeometry(0.12, 0.12, 0.08, 10), 0xff7f50, 0, 0.05); size = [0.28, 0.06, 0.28]; mass = 0.4; break;
      case 'cup': m(new T.CylinderGeometry(0.13, 0.11, 0.26, 10), 0x6b8f71); size = [0.13, 0.13, 0.13]; mass = 0.3; break;
      case 'ball': m(new T.SphereGeometry(0.13, 10, 8), 0xd7f53b); shape = 'sphere'; size = [0.13]; mass = 0.06; break;
      case 'cone': m(new T.ConeGeometry(0.22, 0.6, 10), 0xff6a1f, 0, 0.03); m(new T.CylinderGeometry(0.15, 0.17, 0.1, 10), 0xffffff, 0, 0.05); m(B(0.5, 0.05, 0.5), 0xff6a1f, 0, -0.28); size = [0.25, 0.3, 0.25]; mass = 0.8; break;
      case 'book': m(B(0.36, 0.08, 0.5), 0xc4161c); size = [0.18, 0.04, 0.25]; mass = 0.4; break;
      case 'chalk': m(B(0.22, 0.05, 0.05), 0xffffff); size = [0.11, 0.025, 0.025]; mass = 0.05; break;
    }
    return { g: g, shape: shape || 'box', size: size, mass: mass };
  }

  var P = KS.PhysProps = { list: [], world: null };
  P.setup = function (rend, game) {
    P.clear();
    P.rend = rend; P.game = game;
    var lay = LAYOUT[game.stage.id];
    load().then(function (C) {
      if (!C || P.game !== game) return;
      var w = P.world = new C.World({ gravity: new C.Vec3(0, -30, 0) });
      w.defaultContactMaterial.friction = 0.4; w.defaultContactMaterial.restitution = 0.3;
      game.stage.solids.concat(game.stage.plats.filter(function (q) { return !q.invisible; })).forEach(function (s) {
        var h = s.bottom != null ? Math.max(0.2, s.y - s.bottom) : 0.2, b = new C.Body({ mass: 0 });
        b.addShape(new C.Box(new C.Vec3((s.x2 - s.x1) / 2, h / 2, 3))); b.position.set((s.x1 + s.x2) / 2, s.y - h / 2, 0); w.addBody(b);
      });
      // キャラは動かされない体（小物だけ押される）
      P.kin = game.fighters.map(function () { var b = new C.Body({ mass: 0, type: C.Body.KINEMATIC }); b.addShape(new C.Sphere(0.55), new C.Vec3(0, 0.5, 0)); b.addShape(new C.Sphere(0.5), new C.Vec3(0, 1.3, 0)); w.addBody(b); return b; });
      var n = KS.quality() === 'low' ? Math.ceil((lay || []).length / 2) : (lay || []).length;
      (lay || []).slice(0, n).forEach(function (L, i) {
        var x = L[1], s0 = game.stage.solids[0]; if (x < s0.x1 + 0.5 || x > s0.x2 - 0.5) return;
        P.add(L[0], x, KS.platTop ? KS.platTop(s0, x) : s0.y, L[2]);
      });
      P.lastF = game.frame;
    });
  };
  P.max = function () { return KS.quality() === 'low' ? KS.CONFIG.physProps.maxLow : KS.CONFIG.physProps.max; };
  P.add = function (kind, x, y, z, vel) {
    if (!P.world || !CANNON) return null;
    var C = CANNON, d = mk(kind), b = new C.Body({ mass: d.mass, linearDamping: 0.05, angularDamping: 0.1 });
    b.addShape(d.shape === 'sphere' ? new C.Sphere(d.size[0]) : new C.Box(new C.Vec3(d.size[0], d.size[1], d.size[2])));
    b.position.set(x, y + (d.size[1] || d.size[0]) + 0.01, z); if (vel) { b.velocity.set(vel[0], vel[1], vel[2]); b.angularVelocity.set(Math.random() * 10 - 5, Math.random() * 10 - 5, Math.random() * 10 - 5); }
    if (kind === 'ball') b.material = new C.Material({ restitution: 0.8 });
    P.world.addBody(b); P.rend.scene.add(d.g);
    P.list.push({ b: b, g: d.g, born: P.game.frame });
    while (P.list.length > P.max()) P.remove(P.list[0]); // 多すぎたら古いものから消す
    return b;
  };
  P.remove = function (o) {
    var i = P.list.indexOf(o); if (i >= 0) P.list.splice(i, 1);
    P.world && P.world.removeBody(o.b); o.g.parent && o.g.parent.remove(o.g);
  };
  P.clear = function () { P.list.slice().forEach(P.remove); P.world = null; P.kin = null; P.game = null; };

  // 毎フレーム（描画のときに、進んだゲームのフレーム数だけ計算）
  P.update = function (g) {
    if (!P.world || P.game !== g) return;
    var steps = Math.min(4, g.frame - P.lastF); P.lastF = g.frame;
    if (steps <= 0 || g.cutin) { sync(); return; }
    g.fighters.forEach(function (f, i) {
      var k = P.kin[i]; if (!k) return;
      var nx = f.dead ? 999 : f.x, ny = f.dead ? 999 : f.y;
      k.velocity.set((nx - k.position.x) * 60, (ny - k.position.y) * 60, 0); k.position.set(nx, ny, 0);
      if (Math.abs(k.velocity.x) > 100) k.velocity.set(0, 0, 0);
      // 攻撃が当たる場所にある小物は飛ぶ
      (f.activeHitboxes ? f.activeHitboxes() : []).forEach(function (hb) {
        P.list.forEach(function (o) {
          var dx = o.b.position.x - hb.x, dy = o.b.position.y - hb.y;
          if (Math.hypot(dx, dy) < hb.r + 0.45 && !o.hitBy) {
            var pow = 3 + (hb.h.d || 5) * 0.7, a = (hb.h.a || 45) * Math.PI / 180;
            o.b.velocity.set(Math.cos(a) * f.facing * pow, Math.sin(a) * pow + 3, (Math.random() - 0.5) * 4);
            o.b.angularVelocity.set(Math.random() * 16 - 8, Math.random() * 16 - 8, Math.random() * 16 - 8);
            o.hitBy = 8;
          }
        });
      });
    });
    P.list.forEach(function (o) { if (o.hitBy) o.hitBy--; });
    for (var s = 0; s < steps; s++) P.world.step(1 / 60);
    P.list.slice().forEach(function (o) { if (o.b.position.y < -25 || Math.abs(o.b.position.x) > 60) P.remove(o); });
    sync();
  };
  function sync() { P.list.forEach(function (o) { o.g.position.copy(o.b.position); o.g.quaternion.copy(o.b.quaternion); }); }

  // 強いヒット：キャラの持ち物が飛び散る
  P.onHit = function (by, x, y, d) {
    if (!P.world || d < 8) return;
    var kind = SCATTER[by.id]; if (!kind) return;
    var n = KS.quality() === 'low' ? 1 : 2;
    for (var i = 0; i < n; i++) P.add(kind, x, y, 0.6 + Math.random() * 0.5, [by.facing * (3 + Math.random() * 4), 5 + Math.random() * 4, (Math.random() - 0.3) * 3]);
  };
})();
