// 持ち物・飾り・飛び道具の見た目（ローポリ）
(function () {
  var T = THREE, mat = KS.mat;
  function mesh(geo, c, o) { return new T.Mesh(geo, mat(c, o)); }
  function grp() { var g = new T.Group(); for (var i = 0; i < arguments.length; i++) g.add(arguments[i]); return g; }
  function at(o, x, y, z, rz) { o.position.set(x || 0, y || 0, z || 0); if (rz) o.rotation.z = rz; return o; }
  function box(w, h, d, c) { return mesh(new T.BoxGeometry(w, h, d), c); }
  function cyl(r1, r2, h, c, n) { return mesh(new T.CylinderGeometry(r1, r2, h, n || 8), c); }
  function ball(r, c, o) { return mesh(new T.SphereGeometry(r, 8, 6), c, o); }
  function glow(c) { return new T.MeshBasicMaterial({ color: c }); }
  function body(o) { o.userData.attach = 'body'; return o; }
  var texCache = {};
  function textTex(text, color, bg) {
    var k = text + color + bg; if (texCache[k]) return texCache[k];
    var c = document.createElement('canvas'); c.width = 256; c.height = 128; var x = c.getContext('2d');
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, 256, 128); }
    x.fillStyle = color; x.font = '72px "Dela Gothic One", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 68);
    return (texCache[k] = new T.CanvasTexture(c));
  }
  KS.textTex = textTex;
  function label(text, color, w, h, bg) { return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: textTex(text, color, bg), transparent: !bg })); }

  // ---- 手に持つ物（手の位置が原点。腕は下向きなので -y が腕の先） ----
  var B = KS.PROP_BUILD;
  B.tub = function () { return grp(at(cyl(0.45, 0.38, 0.3, 0x8b4a1f, 10), 0, -0.25, 0, Math.PI / 2), at(cyl(0.4, 0.4, 0.05, 0xffffff, 10), 0.13, -0.25, 0, Math.PI / 2)); };
  B.plate = function () { return at(cyl(0.32, 0.22, 0.06, 0xffffff, 12), 0, -0.12, 0, Math.PI / 2); };
  B.pen = function () { return grp(at(cyl(0.05, 0.05, 0.9, 0xd81b1b), 0, -0.4), at(cyl(0.05, 0.0, 0.12, 0x222222), 0, -0.9)); };
  B.book = function () { return at(box(0.18, 0.7, 0.55, 0x2563c9), 0, -0.4); };
  B.redbook = function () { return grp(at(box(0.2, 0.75, 0.55, 0xc4161c), 0, -0.4), at(box(0.21, 0.12, 0.56, 0xffffff), 0, -0.2)); };
  B.pointer = function () { return at(cyl(0.025, 0.04, 1.6, 0xd9b26f), 0, -0.75); };
  B.chalk = function () { return at(cyl(0.04, 0.04, 0.22, 0xffffff), 0, -0.1); };
  B.wok = function () { return grp(at(mesh(new T.SphereGeometry(0.55, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.2), 0x333333, { side: T.DoubleSide }), 0, -0.7, 0, Math.PI / 2), at(cyl(0.04, 0.04, 0.5, 0x6b3f1d), 0, -0.25)); };
  B.pillow = function () { return at(box(0.3, 0.6, 0.5, 0xf4f0e6), 0, -0.35); };
  B.futon = function () { return body(at(box(1.0, 0.9, 0.8, 0x7fb3e6), 0, 0.75)); };
  B.board = function () { return grp(at(box(0.12, 1.3, 1.6, 0x214d36), 0.1, -0.2), at(box(0.14, 1.4, 1.7, 0x8b5a2b), 0.08, -0.2)); };
  B.onigiri = function () { return grp(at(mesh(new T.ConeGeometry(0.24, 0.32, 3), 0xffffff), 0, -0.15), at(box(0.2, 0.1, 0.06, 0x1d2b1d), 0, -0.25)); };
  B.gunkan = function () { return grp(at(cyl(0.18, 0.18, 0.16, 0x1d2b1d, 10), 0, -0.1), at(cyl(0.16, 0.16, 0.05, 0xff7a1a, 10), 0, -0.01)); };
  B.bat = function () { return at(cyl(0.05, 0.09, 1.1, 0x8b5a2b), 0, -0.55); };
  B.mic = function () { return grp(at(cyl(0.04, 0.03, 0.3, 0x333333), 0, -0.15), at(ball(0.07, 0x888888), 0, -0.3)); };
  B.spoon = function () { return at(cyl(0.04, 0.04, 0.7, 0xc0c0c0), 0, -0.35); };
  B.dragon = function () { return body(grp(at(cyl(0.18, 0.18, 1.8, 0xd81b1b, 8), 0, 0.9, 0, 0.4), at(ball(0.35, 0xffc107), 0.4, 1.8))); };
  B.daruma = function () { return body(grp(at(ball(0.55, 0xd81b1b), 0, -0.35), at(ball(0.3, 0xffffff), 0.3, -0.2))); };
  B.plane = function () { var g = new T.Group(); var m = mesh(new T.ConeGeometry(0.6, 1.4, 3), 0xffffff); m.rotation.z = -Math.PI / 2; m.scale.z = 0.25; g.add(at(m, 0, -0.1)); return body(g); };
  B.rope = function () { return body(at(cyl(0.04, 0.04, 8, 0xc9a66b), 0, 5)); };
  B.panel = function (look) {
    var m = new T.Mesh(new T.PlaneGeometry(1.0, 2.0), new T.MeshLambertMaterial({ map: KS.tex('assets/faces/miyata_body.webp'), transparent: true, side: T.DoubleSide, alphaTest: 0.1 }));
    m.rotation.y = Math.PI / 2 - 0.5; return at(grp(m), 0.15, -0.3);
  };
  B.bike = function () {
    var g = new T.Group();
    g.add(at(box(1.4, 0.3, 0.3, 0x111111), 0, 0.5));
    g.add(at(box(0.6, 0.25, 0.35, 0xff6a00), 0.1, 0.72));
    [-0.55, 0.55].forEach(function (x) { var w = cyl(0.3, 0.3, 0.16, 0x222222, 12); w.rotation.x = Math.PI / 2; g.add(at(w, x, 0.3)); });
    g.add(at(cyl(0.03, 0.03, 0.6, 0x999999), 0.55, 0.85, 0, 0.3));
    return body(g);
  };
  B.touchpanel = function () { return grp(at(box(0.08, 0.5, 0.7, 0x222222), 0, -0.3), at(box(0.09, 0.4, 0.6, 0x7fd3ff), 0.01, -0.3)); };
  B.box_hand = function () { return grp(at(box(0.4, 0.3, 0.35, 0xf2c14e), 0, -0.2), at(box(0.42, 0.06, 0.37, 0xd8432b), 0, -0.15)); };

  // ---- 体の飾り（look.acc） ----
  B.apron = function (l) { return body(at(box(0.08, 0.6, 0.55, l.accColor || 0x1f2a44), 0.3, 0.6)); };
  B.tie = function (l) { return body(at(box(0.06, 0.45, 0.1, l.accColor || 0x2b59c3), 0.31, 0.82)); };
  B.hood = function (l) { return body(at(box(0.3, 0.35, 0.6, l.shirt || 0x333333), -0.25, 1.1)); };
  B.backpack = function (l) { return body(at(box(0.3, 0.5, 0.5, l.accColor || 0xc4161c), -0.38, 0.85)); };
  B.helmet = function (l) { return body(at(ball(0.3, l.accColor || 0xff6a00), -0.42, 0.85)); };
  B.gold = function () { var g = new T.Group(); [0.95, 0.8, 0.65].forEach(function (y) { g.add(at(ball(0.04, 0xffd54a), 0.32, y)); }); return body(g); };
  B.coat = function (l) { return body(at(cyl(0.36, 0.5, 0.45, l.shirt || 0x111111, 8), 0, 0.42)); };
  B.stars = function () { var g = new T.Group(); [[0.32, 0.9], [0.3, 0.65]].forEach(function (p) { g.add(at(mesh(new T.OctahedronGeometry(0.07), 0xffe14d), p[0], p[1])); }); return body(g); };
  B.china = function () { return body(grp(at(box(0.06, 0.55, 0.06, 0xffd54a), 0.32, 0.8), at(box(0.07, 0.06, 0.4, 0xffd54a), 0.31, 1.05))); };
  B.sweat = function (l) { return body(at(box(0.07, 0.25, 0.4, l.accColor || 0xffffff), 0.31, 0.92)); };
  B.chef = function () { return body(grp(at(box(0.06, 0.08, 0.6, 0x1f2a44), 0.3, 1.05), at(box(0.05, 0.4, 0.06, 0x1f2a44), 0.31, 0.8))); };
  B.vest = function (l) { return body(at(cyl(0.33, 0.37, 0.5, l.accColor || 0x222222, 8), -0.02, 0.8)); };
  B.blanket = function (l) { return body(at(box(0.1, 0.75, 0.75, l.accColor || 0x9ec5e6), -0.36, 0.78)); };

  // ---- 飛び道具・アイテム（原点が中心） ----
  var P = KS.PROJ_BUILD = {};
  P.ball = function () { return ball(0.28, 0xffe14d, { emissive: 0x886600 }); };
  P.gunkan = function () { var g = grp(at(cyl(0.3, 0.3, 0.28, 0x1d2b1d, 10)), at(cyl(0.27, 0.27, 0.08, 0xff7a1a, 10), 0, 0.17)); g.userData.spin = 0.12; return g; };
  P.plate = function () { var g = grp(at(cyl(0.34, 0.24, 0.06, 0xffffff, 12), 0, 0, 0)); g.children[0].rotation.x = Math.PI / 2 - 0.4; g.userData.spin = 0; g.userData.tick = function (v) { v.rotation.y += 0.4; }; return g; };
  P.chalk = function () { var g = grp(at(cyl(0.05, 0.05, 0.3, 0xffffff), 0, 0, 0, Math.PI / 2)); g.userData.spin = 0.4; return g; };
  P.box = function () { var g = grp(box(0.55, 0.4, 0.45, 0xf2c14e), at(box(0.57, 0.08, 0.47, 0xd8432b), 0, 0.05)); g.userData.spin = 0.1; g.userData.tick = function (v, p) { if (p.ground) v.rotation.z = 0; }; return g; };
  P.redslash = function () { var m = new T.Mesh(new T.TorusGeometry(0.5, 0.06, 4, 12, Math.PI), glow(0xff2020)); m.rotation.z = -Math.PI / 2; var g = grp(m); g.userData.face = true; return g; };
  P.onigiri = function () { var g = grp(at(mesh(new T.ConeGeometry(0.3, 0.42, 3), 0xffffff)), at(box(0.25, 0.14, 0.1, 0x1d2b1d), 0, -0.1, 0.1)); g.userData.spin = 0.2; return g; };
  P.beam = function () { var m = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.9, 4), new T.MeshBasicMaterial({ color: 0xcfd8ff, transparent: true, opacity: 0.35 })); m.rotation.z = Math.PI / 2; return grp(m); };
  P.star = function () { var m = mesh(new T.OctahedronGeometry(0.4, 0), 0xffe14d, { emissive: 0xaa8800 }); var g = grp(m); g.userData.spin = 0.3; return g; };
  P.bigstar = function () { var g = grp(mesh(new T.OctahedronGeometry(0.6, 0), 0xffe14d, { emissive: 0xffaa00 })); g.userData.spin = 0.2; g.userData.tick = function (v, p, gm) { if (gm.frame % 2 === 0 && KS.rend) KS.rend.trail(p.x, p.y, 0xfff2a0); }; return g; };
  P.xlb = function () { var g = grp(at(ball(0.24, 0xfff3e0)), at(mesh(new T.ConeGeometry(0.12, 0.15, 6), 0xfff3e0), 0, 0.2)); return g; };
  P.shock = function () { var m = new T.Mesh(new T.TorusGeometry(0.6, 0.08, 4, 16), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 })); m.rotation.y = Math.PI / 2; var g = grp(m); g.userData.tick = function (v) { v.children[0].scale.multiplyScalar(1.04); }; return g; };
  P.package = function () { var g = grp(box(0.8, 0.6, 0.6, 0xc69c6d), at(box(0.82, 0.1, 0.62, 0x6b4b2b), 0, 0.1)); g.userData.spin = 0.05; return g; };
  P.nikuman = function () { return grp(at(ball(0.3, 0xfffaf0)), at(mesh(new T.ConeGeometry(0.1, 0.12, 6), 0xf4e4c8), 0, 0.27)); };
  P.panel = function () { var g = grp(B.panel()); g.children[0].position.set(0, 0, 0); g.userData.spin = 0.35; return g; };
  P.board = function () { var g = grp(at(box(0.2, 1.6, 0.8, 0x214d36), 0, 0.8), at(box(0.22, 1.7, 0.9, 0x8b5a2b), -0.02, 0.8)); g.userData.face = true; return g; };
  P.student = function () { var g = grp(at(cyl(0.18, 0.2, 0.45, 0x1a2340), 0, 0.15), at(ball(0.2, 0xf1c7a1), 0, 0.52), at(box(0.06, 0.2, 0.3, 0xffffff), 0.2, 0.25)); g.userData.face = true; return g; };
  P.lane = function () { var g = grp(at(box(3, 0.12, 1.2, 0x666b73), 1.5, 0)); g.userData.face = true; return g; };
  P.rail = function () { var g = grp(at(box(4, 0.08, 0.15, 0x9aa3ad), 2, 0, 0.3), at(box(4, 0.08, 0.15, 0x9aa3ad), 2, 0, -0.3), at(box(4, 0.04, 0.9, 0x5b4636), 2, -0.05)); g.userData.face = true; return g; };
  P.bike = function () { var g = grp(B.bike()); g.children[0].position.y = -0.4; g.userData.spin = 0.15; return g; };
  P.meatball = function () { var g = grp(ball(0.26, 0x7a3b1b)); g.userData.spin = 0.2; return g; };
  P.bento = function () { return grp(box(0.7, 0.25, 0.45, 0x222222), at(box(0.66, 0.06, 0.41, 0xd8432b), 0, 0.14), at(box(0.3, 0.05, 0.4, 0xffffff), -0.15, 0.13)); };
  P.sushi = function () { return grp(at(cyl(0.3, 0.22, 0.05, 0xffffff, 12)), at(box(0.3, 0.12, 0.16, 0xfffaf0), 0, 0.08), at(box(0.32, 0.05, 0.18, 0xff6a4d), 0, 0.16)); };
  P.gift = P.box;
  P.ikura = function () { return ball(0.12, 0xff5a1f, { emissive: 0x661800 }); };
  P.dust = function () { return ball(0.2, 0xdddddd); };
  P.mark = function () { return label('×', '#ff2020', 0.8, 0.4); };
  P.push = function () { var m = new T.Mesh(new T.SphereGeometry(0.5, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3 })); return grp(m); };
  P.label = label;
})();
