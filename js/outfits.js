// キャラの体と服（2〜3頭身・丸みのある体）。服の形・色ちがい・学ランはここで組み立てる
// キャラのファイルの look に書くもの：
//   outfit: 服の形（shirt/cardigan/chef/polo/sweat/riders/china/hoodie/gakuran/suit/tshirt）
//   sleeve: long/short/rolled、shoes: shoe/sandal/boot、extras: 小物の名前、gakuranKeep: 学ランでも残す小物
//   colors: 色ちがい4つ [{ top, bottom, inner, acc, shoes }]、noGakuran: 学ランなし、hunch: 猫背、belly: 太さ
(function () {
  var T = THREE;
  var SKIN = 0xf1c7a1;

  // 色ちがい・服の選択からその試合の見た目を決める
  KS.resolveLook = function (def, colorIdx, gakuran) {
    var L = def.look || {}, cs = L.colors || [{}], c = cs[(colorIdx || 0) % cs.length];
    var o = {
      outfit: L.outfit || 'shirt', sleeve: L.sleeve || 'long', shoesType: L.shoes || 'shoe', extras: (L.extras || []).slice(),
      top: c.top != null ? c.top : 0xffffff, inner: c.inner != null ? c.inner : 0xffffff, bottom: c.bottom != null ? c.bottom : 0x2b3142,
      acc: c.acc != null ? c.acc : 0x2b59c3, shoes: c.shoes != null ? c.shoes : 0x222222, band: c.band,
      hunch: L.hunch || 0, belly: L.belly || 1, length: L.length || 'normal', bandY: L.bandY,
    };
    if (gakuran && !L.noGakuran) {
      o.capColor = o.acc;
      var G = KS.CONFIG.gakuran[(colorIdx || 0) % KS.CONFIG.gakuran.length];
      var keep = L.gakuranKeep || [];
      var shortRan = o.outfit === 'gakuran'; // もともと学ランのキャラ（平島）は短ランに
      o.outfit = 'gakuran'; o.length = shortRan ? 'short' : 'normal'; o.sleeve = 'long'; o.shoesType = 'shoe';
      o.top = G.top; o.bottom = G.bottom; o.acc = G.btn; o.trim = G.trim; o.shoes = 0x1a1a1a; o.inner = 0xffffff;
      o.extras = o.extras.filter(function (e) { return keep.indexOf(e) >= 0; });
    }
    return o;
  };

  function M(c, o) { return new T.MeshLambertMaterial(Object.assign({ color: c }, o)); }
  function mesh(geo, mat, x, y, z) { var m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; return m; }
  function cap(r, len, mat, x, y, z) { return mesh(new T.CapsuleGeometry(r, len, 4, 10), mat, x, y, z); }
  function sph(r, mat, x, y, z, sx, sy, sz) { var m = mesh(new T.SphereGeometry(r, 12, 8), mat, x, y, z); if (sx) m.scale.set(sx, sy, sz); return m; }
  function cyl(r1, r2, h, mat, x, y, z, seg, open, ts, tl) { return mesh(new T.CylinderGeometry(r1, r2, h, seg || 12, 1, !!open, ts || 0, tl || Math.PI * 2), mat, x, y, z); }
  function torus(r, t, mat, x, y, z) { return mesh(new T.TorusGeometry(r, t, 6, 16), mat, x, y, z); }
  function box(w, h, d, mat, x, y, z) { return mesh(new T.BoxGeometry(w, h, d), mat, x, y, z); }
  var FRONT = Math.PI / 2; // 円柱の角度で前（+x）の向き

  KS.buildBody = function (f) {
    var def = f.def, L = def.look || {}, o = KS.resolveLook(def, f.color, f.gakuran);
    var root = new T.Group(), body = new T.Group(); root.add(body);
    var mats = [];
    function m(c, x) { var mt = M(c, x); mats.push(mt); return mt; }
    var skin = m(L.skin || SKIN), top = m(o.top), bottom = m(o.bottom), shoe = m(o.shoes), acc = m(o.acc), inner = m(o.inner);
    var white = m(0xffffff), dark = m(0x222222), gold = m(0xd4af37);
    var bs = o.belly, legs = [], arms = [];

    // ---- 脚 ----
    [0.14, -0.14].forEach(function (z) {
      var piv = new T.Group(); piv.position.set(0, 0.5, z * bs);
      piv.add(cap(0.115, 0.16, bottom, 0, -0.14, 0));
      piv.add(cap(0.1, 0.12, bottom, 0, -0.31, 0));
      if (o.shoesType === 'sandal') { piv.add(box(0.28, 0.04, 0.16, shoe, 0.05, -0.49, 0)); piv.add(sph(0.08, skin, 0.05, -0.45, 0, 1.6, 0.6, 1)); }
      else if (o.shoesType === 'boot') { piv.add(cyl(0.11, 0.12, 0.18, shoe, 0, -0.4, 0)); piv.add(sph(0.12, shoe, 0.06, -0.47, 0, 1.5, 0.65, 1)); }
      else piv.add(sph(0.12, shoe, 0.06, -0.46, 0, 1.45, 0.7, 1));
      body.add(piv); legs.push(piv);
    });
    body.add(sph(0.3, bottom, 0, 0.52, 0, 1, 0.55, 1.0 * bs)); // 腰

    // ---- 胴 ----
    var torsoMat = o.outfit === 'cardigan' ? inner : top;
    var torso = cap(0.27 * bs, 0.3, torsoMat, 0, 0.82, 0); torso.scale.z = 1.08; body.add(torso);
    body.add(cyl(0.1, 0.11, 0.16, skin, 0, 1.13, 0)); // 首
    // ---- 腕 ----
    [0.36 * bs, -0.36 * bs].forEach(function (z, i) {
      var piv = new T.Group(); piv.position.set(0, 1.0, z);
      var sleeveMat = top;
      piv.add(sph(0.11, sleeveMat, 0, 0, 0));
      piv.add(cap(0.085, 0.16, o.sleeve === 'short' ? (o.outfit === 'polo' || o.outfit === 'tshirt' ? skin : sleeveMat) : sleeveMat, 0, -0.13, 0));
      if (o.sleeve === 'short') piv.add(cyl(0.1, 0.1, 0.1, sleeveMat, 0, -0.1, 0));
      piv.add(cap(0.075, 0.15, o.sleeve === 'long' ? sleeveMat : skin, 0, -0.33, 0));
      if (o.sleeve === 'rolled') { var rc = torus(0.085, 0.035, sleeveMat, 0, -0.24, 0); rc.rotation.x = Math.PI / 2; piv.add(rc); }
      var hand = new T.Group(); hand.position.y = -0.48; piv.add(hand);
      hand.add(sph(0.1, o.extras.indexOf('gloves') >= 0 ? dark : skin, 0, 0, 0));
      body.add(piv); arms.push({ piv: piv, hand: hand });
    });

    // ---- 服の形ごとの部品 ----
    var F = 0.27 * bs + 0.01; // 胴の前の面
    function collar(mt, h) { var c = cyl(0.15, 0.17, h || 0.07, mt, 0, 1.08, 0); body.add(c); return c; }
    function buttons(mt, n, x0, ys, dz) { for (var i = 0; i < n; i++) body.add(sph(0.025, mt, F + 0.005, ys - i * 0.1, dz || 0)); }
    function tie(mt) { var t = mesh(new T.ConeGeometry(0.055, 0.34, 4), mt, F + 0.02, 0.86, 0); t.rotation.z = Math.PI; t.scale.z = 0.5; body.add(t); body.add(sph(0.04, mt, F + 0.01, 1.04, 0)); }
    switch (o.outfit) {
      case 'shirt': collar(white); buttons(m(0xdddddd), 3, 0, 0.98); break;
      case 'cardigan': {
        var cg = cyl(0.3 * bs, 0.31 * bs, 0.52, top, 0, 0.8, 0, 16, true, FRONT + 0.35, Math.PI * 2 - 0.7); top.side = T.DoubleSide; body.add(cg); // 前が開いたカーディガン
        collar(white); buttons(m(0x7a6a55), 3, 0, 0.95, 0.09); break;
      }
      case 'chef': collar(white, 0.09); buttons(m(0xcccccc), 3, 0, 1.0, 0.07); buttons(m(0xcccccc), 3, 0, 1.0, -0.07); break;
      case 'polo': { var pc = collar(top); pc.scale.set(1.1, 1, 1.1); buttons(white, 2, 0, 1.0); break; }
      case 'sweat': { var hem = cyl(0.29 * bs, 0.3 * bs, 0.08, top, 0, 0.58, 0); body.add(hem); collar(top); break; }
      case 'riders': {
        var lap = box(0.04, 0.22, 0.12, top, F, 0.98, 0.06); lap.rotation.x = 0.4; body.add(lap);
        var lap2 = box(0.04, 0.22, 0.12, top, F, 0.98, -0.06); lap2.rotation.x = -0.4; body.add(lap2);
        var zip = box(0.02, 0.4, 0.02, m(0xbbbbbb), F + 0.01, 0.82, 0.04); zip.rotation.x = 0.15; body.add(zip);
        body.add(cyl(0.29 * bs, 0.29 * bs, 0.05, dark, 0, 0.6, 0)); collar(top, 0.1); break;
      }
      case 'china': { collar(top, 0.1); var tr = torus(0.155, 0.02, gold, 0, 1.13, 0); tr.rotation.x = Math.PI / 2; body.add(tr);
        for (var i = 0; i < 3; i++) { var fb = box(0.02, 0.03, 0.14, gold, F + 0.01, 0.98 - i * 0.12, 0.03); body.add(fb); } break; }
      case 'hoodie': {
        body.add(sph(0.2, top, -0.17, 1.12, 0, 0.8, 0.7, 1.4)); // フードを後ろに下ろす
        var pk = cap(0.07, 0.2, top, F - 0.02, 0.68, 0); pk.rotation.x = Math.PI / 2; pk.scale.x = 0.6; body.add(pk);
        body.add(cyl(0.012, 0.012, 0.2, white, F + 0.01, 0.98, 0.06)); body.add(cyl(0.012, 0.012, 0.2, white, F + 0.01, 0.98, -0.06));
        break;
      }
      case 'gakuran': {
        collar(top, 0.14); // 詰襟
        if (o.trim) { var tt = torus(0.16, 0.015, m(o.trim), 0, 1.15, 0); tt.rotation.x = Math.PI / 2; body.add(tt); }
        buttons(acc, 5, 0, 1.03);
        if (o.length === 'long') { var ch = cyl(0.32 * bs, 0.46 * bs, 0.5, top, 0, 0.36, 0, 16, true); ch.material.side = T.DoubleSide; body.add(ch); } // 長ラン
        if (o.length === 'short') { torso.scale.y = 0.8; torso.position.y = 0.88; body.add(cyl(0.27 * bs, 0.29 * bs, 0.12, inner, 0, 0.6, 0)); } // 短ラン：下に白シャツ
        [0, 1].forEach(function (i) { arms[i].piv.add(sph(0.022, acc, 0.06, -0.38, 0)); });
        break;
      }
      case 'suit': {
        body.add(box(0.03, 0.26, 0.14, inner, F - 0.005, 0.95, 0)); collar(inner);
        var l1 = box(0.04, 0.3, 0.07, top, F + 0.01, 0.92, 0.08); l1.rotation.x = 0.3; body.add(l1);
        var l2 = box(0.04, 0.3, 0.07, top, F + 0.01, 0.92, -0.08); l2.rotation.x = -0.3; body.add(l2);
        buttons(dark, 2, 0, 0.72); break;
      }
      case 'tshirt': collar(top, 0.05); break;
    }

    // ---- 頭（顔写真のビルボード）：首にかぶさる高さに置く ----
    var faceTex = KS.tex(def.face);
    if (L.faceZoom) { var zz = 1 / L.faceZoom; faceTex = faceTex.clone(); faceTex.needsUpdate = true; faceTex.repeat.set(zz, zz); faceTex.offset.set((1 - zz) / 2, (1 - zz) / 2 + 0.03); }
    var head = new T.Sprite(new T.SpriteMaterial({ map: faceTex, transparent: true }));
    var hs = L.headSize || 1.35;
    var headY = 1.1 + hs * 0.4;
    head.scale.set(hs, hs, 1); head.position.set(0, headY, 0.12); root.add(head);
    var headGroup = new T.Group(); headGroup.position.set(0, headY, 0); root.add(headGroup); // 頭につける小物（顔と一緒に動く）

    // ---- 小物 ----
    var bandY = (o.bandY != null ? o.bandY : 0.22) * hs, R = hs * 0.3;
    var hideOnProp = [];
    o.extras.forEach(function (e) {
      switch (e) {
        case 'tie': tie(acc); break;
        case 'nametag': {
          var cd = torus(0.17, 0.008, m(0x3355aa), 0.06, 0.98, 0); cd.rotation.y = Math.PI / 2; cd.rotation.x = 0.5; cd.scale.y = 1.4; body.add(cd); // 首ひも
          body.add(box(0.02, 0.13, 0.16, white, F + 0.02, 0.86, 0.06)); body.add(box(0.021, 0.03, 0.16, m(0x3355aa), F + 0.021, 0.915, 0.06)); break;
        }
        case 'redpen': body.add(box(0.02, 0.1, 0.1, m(o.top), F + 0.015, 0.92, 0.1)); body.add(cyl(0.012, 0.012, 0.14, m(0xd81b1b), F + 0.02, 0.98, 0.12)); break;
        case 'apron': { var ap = cyl(0.34 * bs, 0.42 * bs, 0.52, acc, 0, 0.42, 0, 16, true, FRONT - 1.1, 2.2); ap.material.side = T.DoubleSide; body.add(ap);
          var st = torus(0.29 * bs, 0.02, acc, 0, 0.66, 0); st.rotation.x = Math.PI / 2; body.add(st); break; }
        case 'hachimaki': case 'gokaku': {
          var band = torus(R, 0.045, m(e === 'gokaku' ? 0xffffff : (o.band || 0xffffff)), 0, bandY, 0); band.rotation.x = Math.PI / 2; band.rotation.y = 0.08; headGroup.add(band);
          if (e === 'hachimaki') { var b2 = torus(R + 0.01, 0.025, m(0x1f2a44), 0, bandY + 0.02, 0); b2.rotation.x = Math.PI / 2 + 0.06; headGroup.add(b2); }
          headGroup.add(sph(0.07, band.material, -R, bandY, 0));
          if (e === 'gokaku') { var lb = new T.Sprite(new T.SpriteMaterial({ map: KS.textTex('合格', '#d81b1b', '#ffffff'), transparent: true })); lb.scale.set(0.42, 0.18, 1); lb.position.set(0, bandY, 0.6); headGroup.add(lb); }
          break;
        }
        case 'cap': {
          var capM = o.capColor != null ? m(o.capColor) : acc;
          var cp = mesh(new T.SphereGeometry(R * 1.02, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), capM, 0, hs * 0.3, 0); headGroup.add(cp);
          var brim = cyl(R * 0.7, R * 0.7, 0.03, capM, R * 0.75, hs * 0.3, 0); brim.scale.z = 0.8; headGroup.add(brim); break;
        }
        case 'bedhead': [[-0.15, 0.6], [0.05, -0.4], [0.2, 0.9], [-0.25, -0.8]].forEach(function (p) { var c = mesh(new T.ConeGeometry(0.06, 0.22, 5), m(0x2a2018), p[0] * hs, hs * 0.44, 0); c.rotation.z = p[1]; headGroup.add(c); }); break;
        case 'helmetHip': { var hz = -0.34 * bs; var hm = sph(0.2, acc, -0.05, 0.6, hz); body.add(hm); body.add(sph(0.12, m(0x111111), 0.08, 0.6, hz - 0.02, 1, 0.8, 1.3)); break; }
        case 'backpack': { var bp = cap(0.2, 0.22, acc, -0.36 * bs, 0.86, 0); bp.scale.set(0.8, 1, 1.2); body.add(bp); body.add(cyl(0.02, 0.02, 0.4, acc, 0.1, 0.9, 0.18)); body.add(cyl(0.02, 0.02, 0.4, acc, 0.1, 0.9, -0.18)); break; }
        case 'stars': {
          var sm = m(0xffe14d, { emissive: 0x332200 });
          [[F, 0.9, 0.1], [F - 0.02, 0.7, -0.12], [0.1, 0.98, 0.25 * bs], [-0.12, 0.75, 0.26 * bs], [-0.27 * bs, 0.9, 0]].forEach(function (p) { var s = mesh(starGeo(), sm, p[0], p[1], p[2]); s.lookAt(p[0] * 3, p[1], p[2] * 3); body.add(s); });
          break;
        }
        case 'chalk': arms[0].hand.add(cyl(0.025, 0.025, 0.16, white, 0.05, -0.05, 0)); break;
        case 'panel': { var pn = KS.PROP_BUILD.panel(); pn.position.set(-0.1, -0.2, 0); arms[1].hand.add(pn); hideOnProp.push(pn); break; }
      }
    });
    if (o.hunch) { body.rotation.order = 'YXZ'; } // 猫背は update で前に傾ける

    return { root: root, body: body, legs: legs, arms: arms, head: head, headGroup: headGroup, headBase: headY, mats: mats, hs: hs, hunch: o.hunch, hideOnProp: hideOnProp, look: o };
  };

  var _star;
  function starGeo() {
    if (_star) return _star;
    var s = new T.Shape();
    for (var i = 0; i < 10; i++) { var a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 0.035 : 0.08; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    return (_star = new T.ExtrudeGeometry(s, { depth: 0.015, bevelEnabled: false }));
  }
})();
