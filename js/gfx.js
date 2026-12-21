// グラフィック強化：画質設定・光と影・手で描いた模様（木目・タイル・コンクリート・芝生・レンガ・アスファルト）・奥行きの動き
(function () {
  var T = THREE;

  // ---- 画質：高／軽い（スマホははじめ「軽い」） ----
  KS.quality = function () {
    var q = KS.save && KS.save.quality;
    if (q) return q;
    return (window.matchMedia && matchMedia('(pointer: coarse)').matches) ? 'low' : 'high';
  };

  // ---- 模様（canvasで描いてくり返し貼る） ----
  var cache = {};
  function rnd(seed) { return function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }; }
  function hex(c) { return '#' + new T.Color(c).getHexString(); }
  function shade(c, k) { var o = new T.Color(c); o.offsetHSL(0, 0, k); return hex(o); }
  var PAINT = {
    wood: function (x, S, c, r) {
      x.fillStyle = hex(c); x.fillRect(0, 0, S, S);
      for (var b = 0; b < 4; b++) { x.fillStyle = shade(c, (r() - 0.5) * 0.06); x.fillRect(0, b * S / 4, S, S / 4); x.fillStyle = shade(c, -0.15); x.fillRect(0, b * S / 4, S, 2); }
      x.strokeStyle = shade(c, -0.1); x.globalAlpha = 0.5;
      for (var i = 0; i < 40; i++) { var y = r() * S; x.lineWidth = 0.5 + r() * 1.5; x.beginPath(); x.moveTo(0, y); for (var k = 0; k <= 8; k++) x.lineTo(k * S / 8, y + Math.sin(k + i) * 3 * r()); x.stroke(); }
      x.globalAlpha = 1;
    },
    tile: function (x, S, c, r) {
      x.fillStyle = shade(c, -0.12); x.fillRect(0, 0, S, S);
      var n = 4, w = S / n;
      for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) { x.fillStyle = shade(c, (r() - 0.5) * 0.05); x.fillRect(i * w + 2, j * w + 2, w - 4, w - 4); }
    },
    concrete: function (x, S, c, r) {
      x.fillStyle = hex(c); x.fillRect(0, 0, S, S);
      for (var i = 0; i < 1400; i++) { x.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.07)'; x.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2); }
      x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 2; x.strokeRect(0, 0, S, S);
    },
    grass: function (x, S, c, r) {
      x.fillStyle = hex(c); x.fillRect(0, 0, S, S);
      for (var i = 0; i < 900; i++) { x.strokeStyle = shade(c, (r() - 0.45) * 0.2); x.lineWidth = 1; var px = r() * S, py = r() * S; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 3, py - 3 - r() * 5); x.stroke(); }
    },
    brick: function (x, S, c, r) {
      x.fillStyle = '#d8d0c0'; x.fillRect(0, 0, S, S);
      var rows = 8, h = S / rows, w = S / 4;
      for (var j = 0; j < rows; j++) for (var i = -1; i < 5; i++) { x.fillStyle = shade(c, (r() - 0.5) * 0.12); x.fillRect(i * w + (j % 2) * w / 2 + 2, j * h + 2, w - 4, h - 4); }
    },
    asphalt: function (x, S, c, r) {
      x.fillStyle = hex(c); x.fillRect(0, 0, S, S);
      for (var i = 0; i < 2000; i++) { var k = r(); x.fillStyle = k < 0.5 ? 'rgba(0,0,0,.15)' : 'rgba(255,255,255,.1)'; x.fillRect(r() * S, r() * S, 1.5, 1.5); }
    },
    court: function (x, S, c, r) { // テニスコートの人工芝
      x.fillStyle = hex(c); x.fillRect(0, 0, S, S);
      for (var i = 0; i < 1600; i++) { x.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.06)' : 'rgba(255,255,255,.05)'; x.fillRect(r() * S, r() * S, 1, 2); }
    },
  };
  KS.ptex = function (kind, color, rx, ry) {
    var key = kind + color;
    if (!cache[key]) {
      var S = 128, c = document.createElement('canvas'); c.width = c.height = S;
      PAINT[kind](c.getContext('2d'), S, color, rnd(kind.length * 31 + (color & 0xff)));
      var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = KS.maxAniso || 4; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter;
      cache[key] = t;
    }
    var tx = cache[key].clone(); tx.needsUpdate = true; tx.repeat.set(rx || 1, ry || 1); return tx;
  };
  // 模様つきの材質
  KS.pmat = function (kind, color, rx, ry) { return new T.MeshLambertMaterial({ map: KS.ptex(kind, color, rx, ry) }); };

  // ---- 光：太陽（屋内は蛍光灯）＋まわりの光、やわらかい影 ----
  KS.setupLights = function (rend, sc, sd) {
    var L = Object.assign({ sky: 0xffffff, groundC: 0x445566, amb: 0.7, sun: 0xffffff, sunI: 0.75, dir: [6, 14, 10] }, sd.light || {});
    if (L.indoor) { L.sky = 0xf4f8ff; L.amb = L.amb || 0.65; L.sun = 0xf2f6ff; L.dir = [1, 18, 6]; }
    sc.add(new T.HemisphereLight(L.sky, L.groundC, L.amb));
    var sun = new T.DirectionalLight(L.sun, L.sunI); sun.position.set(L.dir[0], L.dir[1], L.dir[2]);
    KS.maxAniso = rend.r.capabilities.getMaxAnisotropy();
    sc.add(sun); sc.add(sun.target);
    var hi = KS.quality() === 'high';
    rend.r.shadowMap.enabled = hi;
    if (hi) {
      rend.r.shadowMap.type = T.PCFSoftShadowMap;
      // 影のちらつき（シャドウアクネ）対策：bias と normalBias、影のカメラはステージの広さに合わせて狭く
      sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 3; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.035;
      var st = rend.game && rend.game.stage, x1 = -12, x2 = 12;
      if (st) st.solids.concat(st.plats).forEach(function (p) { x1 = Math.min(x1, p.x1 - 3); x2 = Math.max(x2, p.x2 + 3); });
      var cm = sun.shadow.camera, d = new T.Vector3(L.dir[0], L.dir[1], L.dir[2]).normalize();
      sun.position.set(d.x * 30, d.y * 30, d.z * 30); sun.target.position.set(0, 2, 0);
      var half = Math.max(-x1, x2); cm.left = -half; cm.right = half; cm.top = 13; cm.bottom = -9; cm.near = 5; cm.far = 70; cm.updateProjectionMatrix();
    }
    if (L.indoor && hi) { // 蛍光灯の列
      [-6, 0, 6].forEach(function (x) { var p = new T.PointLight(0xeef4ff, 0.25, 22); p.position.set(x, 9, 3); sc.add(p); });
    }
    return sun;
  };
  // 影を落とす・受ける設定（高画質のときだけ）
  KS.enableShadows = function (root, cast, receive) {
    if (KS.quality() !== 'high') return;
    root.traverse(function (o) { if (o.isMesh && !o.userData.noShadow && !(o.material && o.material.transparent && o.material.opacity < 0.6)) { o.castShadow = cast; o.receiveShadow = receive; } });
  };

  // ---- 奥行き：手前・中・奥のレイヤーをカメラに合わせて少しずつずらす ----
  // k: カメラが1動いたときにレイヤーが一緒に動く割合（奥ほど1に近い＝ゆっくり見える）
  KS.layer = function (g, k, z) {
    var l = new T.Group(); l.userData.parallax = k; if (z != null) l.position.z = z; g.add(l);
    (g.userData.layers = g.userData.layers || []).push(l); return l;
  };
  KS.updateParallax = function (g, cam) {
    (g.userData.layers || []).forEach(function (l) { l.position.x = cam.position.x * l.userData.parallax; l.position.y = (cam.position.y - 3) * l.userData.parallax * 0.5; });
  };

  // ---- 写真を遠くの背景に：少しぼかして、手前の色・明るさに寄せる ----
  KS.photoBackdrop = function (g, url, w, h, x, y, z, tint) {
    var tex = KS.tex(url);
    var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, color: tint || 0xffffff, fog: true }));
    m.position.set(x, y, z); m.userData.noShadow = true; g.add(m); return m;
  };
})();
