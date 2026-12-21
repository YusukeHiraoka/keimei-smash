// キャラの3Dモデル（2〜3頭身。頭は顔写真のビルボード）とポーズ
(function () {
  var T = THREE;
  var mat = KS.mat;

  // ---- ポーズ：wind＝ため・振りかぶり、hit＝攻撃が出ている間 ----
  // aF/aB＝手前/奥の腕、lF/lB＝脚（＋で前に振る、ラジアン）、lean＝体の傾き（＋で前のめり）、y＝しゃがみ、spin/flip＝回転
  var POSES = KS.POSES = {
    punch: { wind: { aF: -0.7, lean: -0.1 }, hit: { aF: 1.7, aB: -0.6, lean: 0.25 } },
    punch2: { wind: { aB: -0.6 }, hit: { aB: 1.7, aF: -0.5, lean: 0.25 } },
    kick: { wind: { lF: -0.5 }, hit: { lF: 1.6, aF: -0.6, aB: -0.6, lean: -0.3 } },
    highkick: { wind: { lF: -0.4 }, hit: { lF: 2.6, lean: -0.6, aF: -1 } },
    uppercut: { wind: { aF: -0.4, y: -0.12 }, hit: { aF: 3.1, lean: -0.15 } },
    low: { wind: { y: -0.3 }, hit: { lF: 1.5, y: -0.4, lean: 0.4, aF: 0.5 } },
    swing: { wind: { aF: -2.3, aB: -2.3, lean: -0.3 }, hit: { aF: 1.4, aB: 1.4, lean: 0.4 } },
    overhead: { wind: { aF: 3.2, aB: 3.2, lean: -0.3 }, hit: { aF: 0.9, aB: 0.9, lean: 0.4 } },
    upswing: { wind: { aF: 0.2, aB: 0.2, y: -0.2 }, hit: { aF: 3.1, aB: 3.1, lean: -0.2 } },
    sweep: { wind: { y: -0.3, aF: -0.8, aB: -0.8 }, hit: { y: -0.45, aF: 1.6, aB: -1.6, lean: 0.2 } },
    throw: { wind: { aF: -2.6, lean: -0.2 }, hit: { aF: 1.3, lean: 0.25 } },
    push: { wind: { aF: -0.3, aB: -0.3 }, hit: { aF: 1.6, aB: 1.6, lean: 0.3 } },
    dashatk: { wind: { lean: 0.3 }, hit: { lean: 0.6, aF: 1.5, aB: 1.5, lF: 0.9, lB: -0.6, y: -0.1 } },
    slide: { hit: { lF: 1.6, lB: 0.6, lean: -0.9, y: -0.45, aF: -1.2 } },
    spin: { hit: { aF: 1.6, aB: 1.6, spin: 2 } },
    flip: { hit: { lF: 1.2, lB: 1.2, flip: 1 } },
    bflip: { hit: { lF: -1.2, lB: -1.2, flip: -1 } },
    nair: { hit: { lF: 1.3, lB: -1.1, aF: 1.4, aB: -1.4 } },
    bkick: { wind: { lB: 0.5 }, hit: { lB: -1.8, lean: 0.5, aF: 0.8 } },
    ukick: { hit: { lF: 2.8, lB: 0.3, lean: -0.3, flip: 0.4 } },
    stomp: { wind: { lF: 1.2, lB: 1.2, y: 0.2 }, hit: { lF: -0.1, lB: -0.1, aF: 2.6, aB: 2.6 } },
    spike: { wind: { aF: 3, aB: 3 }, hit: { aF: 0.2, aB: 0.2, lean: 0.5 } },
    rise: { hit: { aF: 3.1, aB: 3.1, lF: -0.3, lB: 0.3 } },
    eat: { hit: { aF: 2.3, aB: 2.3, y: -0.05 } },
    guard: { hit: { aF: 2.0, aB: 1.6, lean: -0.2, y: -0.1 } },
    taunt: { hit: { aF: 2.9, aB: -1.2, lean: -0.15 } },
    grab: { hit: { aF: 1.6, aB: 1.6, lean: 0.25 } },
    hold: { hit: { aF: 1.4, aB: 1.4 } },
    cast: { wind: { aF: -0.5, aB: -0.5 }, hit: { aF: 1.6, aB: 1.6, lean: 0.2 } },
    rollatk: { hit: { flip: 3, y: -0.4, aF: 2, aB: 2, lF: 1.5, lB: 1.5 } },
    ride: { hit: { aF: 1.3, aB: 1.3, lF: 1.2, lB: 1.2, y: -0.15, lean: 0.3 } },
  };

  var STATE_POSE = {
    crouch: { y: -0.35, lean: 0.3, aF: 0.4, aB: 0.4, lF: 0.6, lB: 0.6 },
    air: { lF: 0.5, lB: -0.3, aF: 0.6, aB: -0.6 },
    jumpsquat: { y: -0.25, aF: -0.4, aB: -0.4 },
    land: { y: -0.25, aF: 0.3, aB: 0.3 },
    hitstun: { aF: 2.6, aB: 2.2, lF: -0.5, lB: 0.6, lean: -0.5 },
    shield: { aF: 1.8, aB: 1.6, y: -0.08 },
    shieldstun: { aF: 1.8, aB: 1.6, y: -0.15, lean: -0.2 },
    dizzy: { aF: -0.5, aB: 0.5, lean: -0.2 },
    ledge: { aF: 3.1, aB: 3.1, lF: 0.2, lB: -0.2 },
    grabbing: { aF: 1.4, aB: 1.4, lean: 0.15 },
    grabbed: { aF: 2.4, aB: 2.6, lF: -0.3, lB: 0.4 },
    respawn: { aF: 0.3, aB: 0.3 },
    roll: { y: -0.3, flip: 1 }, spotdodge: { y: -0.1 }, airdodge: { lF: 0.8, lB: 0.8, aF: 0.6, aB: 0.6 },
  };

  // ---- 持ち物（ワザの prop / 見た目の acc で使う） ----
  var PROPS = KS.PROPS = {
    box: function (w, h, d, c) { return new T.Mesh(new T.BoxGeometry(w, h, d), mat(c)); },
  };
  KS.makeProp = function (name, look) {
    var fn = KS.PROP_BUILD[name]; if (!fn) return null;
    var o = fn(look || {}); o.name = name; return o;
  };
  KS.PROP_BUILD = {};

  KS.buildFighterView = function (f) {
    var look = f.def.look || {};
    var root = new T.Group();
    var body = new T.Group(); root.add(body);
    var mats = [];
    function m(c) { var x = mat(c); mats.push(x); return x; }
    var skin = m(look.skin || 0xf1c7a1), shirt = m(look.shirt || 0xffffff), pants = m(look.pants || 0x334455), shoe = m(look.shoes || 0x222222);
    var bs = look.belly || 1;
    // 脚
    var legs = [];
    [0.14, -0.14].forEach(function (z) {
      var piv = new T.Group(); piv.position.set(0, 0.48, z);
      var leg = new T.Mesh(new T.CylinderGeometry(0.12, 0.11, 0.42, 6), pants); leg.position.y = -0.21; piv.add(leg);
      var s = new T.Mesh(new T.BoxGeometry(0.3, 0.12, 0.2), shoe); s.position.set(0.06, -0.44, 0); piv.add(s);
      body.add(piv); legs.push(piv);
    });
    // 胴
    var torso = new T.Mesh(new T.CylinderGeometry(0.3 * bs, 0.34 * bs, 0.62, 8), shirt); torso.position.y = 0.78; body.add(torso);
    var hips = new T.Mesh(new T.CylinderGeometry(0.34 * bs, 0.3, 0.14, 8), pants); hips.position.y = 0.48; body.add(hips);
    // 腕
    var arms = [];
    [0.4 * bs, -0.4 * bs].forEach(function (z) {
      var piv = new T.Group(); piv.position.set(0, 1.0, z);
      var a = new T.Mesh(new T.CylinderGeometry(0.09, 0.08, 0.42, 6), look.sleeve === 'skin' ? skin : shirt); a.position.y = -0.2; piv.add(a);
      var hand = new T.Group(); hand.position.y = -0.44; piv.add(hand);
      var hm = new T.Mesh(new T.SphereGeometry(0.11, 6, 5), skin); hand.add(hm);
      body.add(piv); arms.push({ piv: piv, hand: hand });
    });
    // 頭（顔写真のビルボード）
    var faceTex = KS.tex(look.faceUrl || f.def.face);
    if (look.faceZoom) { var zz = 1 / look.faceZoom; look.faceCrop = [(1 - zz) / 2, (1 - zz) / 2 - 0.03, zz, zz]; } // 写真の中で顔が小さいキャラを拡大
    if (look.faceCrop) {
      faceTex = faceTex.clone(); faceTex.needsUpdate = true;
      var cr = look.faceCrop; faceTex.repeat.set(cr[2], cr[3]); faceTex.offset.set(cr[0], 1 - cr[1] - cr[3]);
    }
    var headMat = new T.SpriteMaterial({ map: faceTex, transparent: true });
    var head = new T.Sprite(headMat);
    var hs = (look.headSize || 1.4);
    head.scale.set(hs, hs, 1); head.position.set(0, 1.05 + hs * 0.42, 0.05); root.add(head);
    // 影
    var shadow = new T.Mesh(new T.CircleGeometry(0.45, 16), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    // 見た目の飾り
    (look.acc || []).forEach(function (a) { var o = KS.makeProp(a, look); if (o) { (o.userData.attach === 'hand' ? arms[0].hand : body).add(o); } });
    // シールド
    var shield = new T.Mesh(new T.SphereGeometry(1, 16, 12), new T.MeshBasicMaterial({ color: new T.Color(KS.PCOLOR[f.slot]), transparent: true, opacity: 0.35, depthWrite: false }));
    shield.visible = false; root.add(shield);
    // プレイヤー表示
    var tag = makeTag(f);
    root.add(tag);
    var v = { root: root, body: body, legs: legs, arms: arms, head: head, headBase: head.position.y, mats: mats, shadow: shadow, shield: shield, tag: tag, props: {}, cur: {}, look: look, hs: hs };
    v.shadowAdded = false;
    return v;
  };

  function makeTag(f) {
    var c = document.createElement('canvas'); c.width = 128; c.height = 64; var x = c.getContext('2d');
    var label = f.cpu ? 'CPU' : (f.slot + 1) + 'P';
    x.fillStyle = KS.PCOLOR[f.slot]; x.font = 'bold 40px "Dela Gothic One", sans-serif'; x.textAlign = 'center';
    x.strokeStyle = '#000'; x.lineWidth = 6; x.strokeText(label, 64, 40); x.fillText(label, 64, 40);
    x.beginPath(); x.moveTo(52, 48); x.lineTo(76, 48); x.lineTo(64, 62); x.fill();
    var s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthTest: false }));
    s.scale.set(0.9, 0.45, 1); s.renderOrder = 10; return s;
  }

  var ZERO = { aF: 0, aB: 0, lF: 0, lB: 0, lean: 0, y: 0, spin: 0, flip: 0 };

  KS.updateFighterView = function (v, f, g, rend) {
    if (!v.shadowAdded) { rend.scene.add(v.shadow); v.shadowAdded = true; }
    v.root.visible = !f.dead && (!rend.winFocus || rend.winFocus === f);
    v.shadow.visible = v.root.visible;
    if (!v.root.visible) { v.tag.visible = false; return; }
    var sz = f.size;
    v.root.scale.setScalar(sz);
    var sx = f.shake ? (Math.random() - 0.5) * 0.12 : 0;
    if (f.charging) sx += (Math.random() - 0.5) * 0.08;
    v.root.position.set(f.x + sx, f.y, 0);
    v.body.rotation.y = f.facing > 0 ? -0.5 : Math.PI + 0.5;
    // 影：真下の床
    var gy = groundBelow(g.stage, f.x, f.y);
    v.shadow.position.set(f.x, gy + 0.02, 0); v.shadow.visible = gy > -50;
    var sc = Math.max(0.3, 1 - (f.y - gy) * 0.08) * sz; v.shadow.scale.set(sc, sc, sc);

    // ポーズ
    var tgt = poseFor(f, g), t = Date.now();
    var c = v.cur, k = f.state === 'attack' ? 0.5 : 0.25;
    for (var key in ZERO) { var goal = tgt[key] || 0; c[key] = (c[key] || 0) + (goal - (c[key] || 0)) * (key === 'spin' || key === 'flip' ? 1 : k); }
    var walk = 0;
    if (f.state === 'walk' || f.state === 'dash') walk = Math.sin(g.frame * (f.state === 'dash' ? 0.45 : 0.3)) * (f.state === 'dash' ? 1.0 : 0.6);
    v.arms[0].piv.rotation.z = (c.aF + walk * 0.8 * (f.state === 'attack' ? 0 : 1));
    v.arms[1].piv.rotation.z = (c.aB - walk * 0.8 * (f.state === 'attack' ? 0 : 1));
    v.legs[0].rotation.z = (c.lF + walk);
    v.legs[1].rotation.z = (c.lB - walk);
    // 体の傾き（向きに合わせて）
    var bob = f.state === 'idle' ? Math.sin(g.frame * 0.08) * 0.03 : 0;
    v.body.position.y = c.y * 0.6 + bob;
    v.body.rotation.z = 0;
    v.body.rotation.x = 0;
    var lean = c.lean + (f.state === 'dash' ? 0.25 : 0);
    v.root.rotation.z = -lean * 0.6 * f.facing;
    if (c.flip) v.root.rotation.z += -c.flip * Math.PI * 2 * f.facing;
    if (c.spin) v.body.rotation.y += c.spin * Math.PI * 2;
    if (f.state === 'hitstun' && f.stun > KS.CONFIG.kb.tumble) v.root.rotation.z = g.frame * 0.35 * f.facing;
    v.head.position.y = v.headBase + c.y * 0.6 + bob * 1.4;
    v.head.material.rotation = -v.root.rotation.z * 0.4;
    // 色：ため・無敵・やけど・存在感ゼロ
    var em = 0;
    if (f.charging) em = 0.35 + Math.sin(g.frame * 0.8) * 0.25;
    if (f.inv > 0 && f.state !== 'ledge' && (g.frame >> 2) % 2) em = 0.4;
    var op = f.buffs.invis ? 0.12 : 1;
    for (var i = 0; i < v.mats.length; i++) {
      var mt = v.mats[i]; mt.emissive.setRGB(em, em, em * (f.charging ? 0.6 : 1));
      if (f.buffs.burn) mt.emissive.r = Math.max(mt.emissive.r, 0.35 + Math.sin(g.frame * 0.5) * 0.15);
      mt.transparent = op < 1; mt.opacity = op;
    }
    v.head.material.opacity = op;
    v.head.material.color.setRGB(1 + em, 1 + em, 1 + em);
    v.shadow.material.opacity = 0.28 * op;
    // シールド
    var sh = f.state === 'shield' || f.state === 'shieldstun';
    v.shield.visible = sh;
    if (sh) { var r = (KS.CONFIG.shield.minSize + (1 - KS.CONFIG.shield.minSize) * f.shieldHp / KS.CONFIG.shield.hp) * 1.25; v.shield.scale.setScalar(r); v.shield.position.set(0, 0.9, 0); }
    // 持ち物
    var want = {};
    if (f.state === 'attack' && f.move && f.move.prop) want[f.move.prop] = 1;
    if (f.held) want['item_' + f.held.kind] = 1;
    if (f.vehicle) want[f.vehicle] = 1;
    for (var p in want) if (!v.props[p]) { var o = KS.makeProp(p, v.look); if (o) { (o.userData.attach === 'body' ? v.body : v.arms[0].hand).add(o); v.props[p] = o; } else v.props[p] = null; }
    for (var q in v.props) if (v.props[q]) v.props[q].visible = !!want[q];
    // ×マークなど頭の上
    v.tag.position.set(0, v.headBase + v.hs * 0.75 + 0.2, 0.2);
    v.tag.visible = (!f.buffs.invis || !f.cpu) && !f.winPose;
    if (f.mark !== v.lastMark) v.lastMark = f.mark;
    // ×マーク・予告線・彗星の光
    if (f.buffs.mark && !v.markSp) { v.markSp = KS.PROJ_BUILD.label('×', '#ff2020', 0.9, 0.45); v.markSp.position.set(0.55, v.headBase + 0.3, 0.6); v.root.add(v.markSp); }
    if (v.markSp) v.markSp.visible = !!f.buffs.mark;
    if (f.buffs.gold) for (var gi = 0; gi < v.mats.length; gi++) v.mats[gi].emissive.setRGB(0.5, 0.4, 0.05);
    if (f.buffs.slow) for (var si = 0; si < v.mats.length; si++) v.mats[si].emissive.setRGB(0.15, 0.1, 0.4);
    if (f.state === 'attack' && f.moveName === 'ub' && g.frame % 2 === 0 && f.mf < 30) rend.trail(f.x, f.y + 0.6, f.id === 'hoshino' ? 0xfff2a0 : 0xffffff);
    if (f.state === 'hitstun' && f.kbv > 20 && g.frame % 3 === 0) rend.trail(f.x, f.y + 0.8);
    predictLines(v, f, g, rend);
  };

  // 古宮の下B：相手の攻撃が来る向きに赤い予告線
  function predictLines(v, f, g, rend) {
    var on = f.state === 'attack' && f.move && f.move.predict;
    if (!v.lines) { v.lines = []; }
    var i = 0;
    if (on) g.fighters.forEach(function (t) {
      if (t === f || t.dead || t.state !== 'attack' || Math.abs(t.x - f.x) > 8) return;
      var ln = v.lines[i];
      if (!ln) { ln = new T.Mesh(new T.BoxGeometry(1, 0.06, 0.06), new T.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.8, depthTest: false })); rend.scene.add(ln); v.lines[i] = ln; }
      var dx = f.x - t.x, dy = f.y - t.y, len = Math.hypot(dx, dy);
      ln.scale.x = len; ln.position.set((f.x + t.x) / 2, (f.y + t.y) / 2 + 1, 1); ln.rotation.z = Math.atan2(dy, dx); ln.visible = true; i++;
    });
    for (; i < v.lines.length; i++) v.lines[i].visible = false;
  }

  function poseFor(f, g) {
    if (f.winPose) { var k = Math.sin(g.frame * 0.15); return { aF: 3.0, aB: 1.5 + k * 1.2, lF: 0.3 * k, lB: -0.3 * k, y: Math.abs(k) * 0.3, lean: -0.15 }; }
    if (f.state === 'attack' && f.move) {
      var mv = f.move, P = POSES[mv.pose] || POSES.punch;
      var first = 1e9, last = 0;
      (mv.hb || []).forEach(function (h) { first = Math.min(first, h.f[0]); last = Math.max(last, h.f[1]); });
      if (first === 1e9) { first = Math.min(6, mv.len / 3); last = mv.len * 0.7; }
      var p;
      if (f.mf < first) p = P.wind || {};
      else if (f.mf <= last + 3) p = P.hit;
      else p = f.mf < mv.len - 4 ? P.hit : {};
      var out = Object.assign({}, p);
      if (P.hit.spin && f.mf >= first) out.spin = Math.min(1, (f.mf - first) / Math.max(1, last - first + 2)) * P.hit.spin;
      if (P.hit.flip && f.mf >= first) out.flip = Math.min(1, (f.mf - first) / Math.max(1, last - first + 4)) * P.hit.flip;
      if (f.mf < first) { out.spin = 0; out.flip = 0; }
      return out;
    }
    var s = STATE_POSE[f.state];
    if (f.state === 'roll' || f.state === 'airdodge') { var o = Object.assign({}, s); o.flip = s.flip ? f.sf / KS.CONFIG.roll.frames : 0; return o; }
    if (f.state === 'air' && f.helpless) return { aF: 3.0, aB: 2.8, lF: -0.2, lB: 0.3 };
    return s || ZERO;
  }

  function groundBelow(stage, x, y) {
    var best = -99;
    stage.solids.concat(stage.plats).forEach(function (p) { if (x >= p.x1 && x <= p.x2 && p.y <= y + 0.05 && p.y > best) best = p.y; });
    return best;
  }
})();
