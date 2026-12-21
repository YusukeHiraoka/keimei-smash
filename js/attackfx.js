// 攻撃の見せ方（描画だけ）：色つきの弧の帯（スウッシュ）・手足の残像・風切り音・スマッシュの衝撃波・
// ヒットエフェクト・ふっとびの集中線・必殺ワザ名・砂ぼこり
(function () {
  var T = THREE, R = KS.Renderer.prototype;

  // 攻撃の種類ごとの帯の色
  function kindOf(name) {
    if (!name) return 'normal';
    if (name === 'super') return 'super';
    if (/smash/.test(name)) return 'smash';
    if (/air$/.test(name)) return 'air';
    if (/^(nb|sb|ub|db)/.test(name)) return 'special';
    if (/grab|throw/.test(name)) return 'grab';
    if (name === 'dashatk') return 'dash';
    return 'normal';
  }
  KS.attackKind = kindOf;
  function bandColor(f, kind) {
    var C = KS.CONFIG.swoosh.colors;
    if (kind === 'special') return KS.CONFIG.projLook.burst[f.id] || 0xffffff;
    return C[kind] || 0xffffff;
  }

  // 弧の帯：体の中心から当たり判定までの距離を半径にして、当たり判定の大きさを太さにする
  R.swoosh = function (f, box, kind, big) {
    var S = KS.CONFIG.swoosh, px = f.x, py = f.y + 0.95 * f.size;
    var dx = box.x - px, dy = box.y - py, dist = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
    var thick = box.r * (big ? 1.5 : 1.05), col = new T.Color(bandColor(f, kind)), pc = new T.Color(KS.PCOLOR[f.slot] || '#fff');
    var grp = new T.Group(); grp.position.set(px, py, 0.6);
    var len, start, r0, r1;
    if (dist < box.r * 0.8) { // 体のまわり全体（空中N攻撃など）：円の帯
      r0 = Math.max(0.2, box.r - thick * 0.5); r1 = box.r + thick * 0.4; start = 0; len = Math.PI * 2;
      grp.position.set(box.x, box.y, 0.6);
    } else {
      var sweep = S.sweep * (kind === 'smash' || big ? 1.35 : 1), dir = f.facing * (dy > 0.3 ? -1 : 1);
      r0 = Math.max(0.15, dist - thick * 0.6); r1 = dist + thick * 0.6;
      start = dir > 0 ? ang : ang - sweep; len = sweep;
    }
    // 中の色の帯＋ふちにプレイヤー色
    // 内側に細い影のふち → 明るい背景でも見える
    var shade = new T.Mesh(new T.RingGeometry(Math.max(0.05, r0 - 0.06), r0, 28, 1, start, len), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, side: T.DoubleSide, depthWrite: false, depthTest: false }));
    var core = new T.Mesh(new T.RingGeometry(r0, r1, 28, 1, start, len), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.88, side: T.DoubleSide, depthWrite: false, depthTest: false }));
    var edge = new T.Mesh(new T.RingGeometry(r1, r1 + 0.1 + thick * 0.1, 28, 1, start, len), new T.MeshBasicMaterial({ color: pc, transparent: true, opacity: 0.95, side: T.DoubleSide, depthWrite: false, depthTest: false }));
    [shade, core, edge].forEach(function (m, k) { m.renderOrder = 12 + k; grp.add(m); });
    this.scene.add(grp);
    this.fx.push({ o: grp, t: 0, life: big ? 14 : 10, grow: 1.02, group: true });
  };

  // 手足の残像（半透明のコピーを2〜3枚）
  R.ghostLimb = function (v, f) {
    var c = v.cur, cand = [['aF', v.arms[0].piv], ['aB', v.arms[1].piv], ['lF', v.legs[0]], ['lB', v.legs[1]]], best = cand[0];
    cand.forEach(function (k) { if (Math.abs(c[k[0]] || 0) > Math.abs(c[best[0]] || 0)) best = k; });
    var src = best[1]; src.updateWorldMatrix(true, true);
    var mat = v.ghostMat || (v.ghostMat = new T.MeshBasicMaterial({ color: new T.Color(KS.PCOLOR[f.slot] || '#fff').lerp(new T.Color(0xffffff), 0.5), transparent: true, opacity: 0.45, depthWrite: false }));
    var g = new T.Group();
    src.traverse(function (o) {
      if (!o.isMesh) return;
      var m = new T.Mesh(o.geometry, mat.clone()); o.matrixWorld.decompose(m.position, m.quaternion, m.scale); g.add(m);
    });
    this.scene.add(g); this.fx.push({ o: g, t: 0, life: 9, grow: 1, group: true });
  };

  // 毎フレーム：攻撃が出た瞬間に帯・残像・風切り音
  // 試合の準備のときに物理の小物も用意
  var baseSetup = R.setup;
  R.setup = function (game, o) { var r = baseSetup.apply(this, arguments); if (KS.PhysProps && !(o && o.noProps)) KS.PhysProps.setup(this, game); return r; };

  R.attackFx = function (g) {
    var self = this;
    if (KS.showcase && KS.showcase.held) return;
    if (KS.PhysProps) KS.PhysProps.update(g);
    g.fighters.forEach(function (f, i) {
      var v = self.views[i]; if (!v || f.dead) return;
      // 速くふっとんでいる間は煙の尾
      var newF = v.fxF !== g.frame; v.fxF = g.frame; if (!newF) return; // ゲームのフレームごとに1回
      if (f.state === 'hitstun' && g.frame % 2 === 0 && Math.hypot(f.lvx, f.lvy) > KS.CONFIG.swoosh.smokeSpeed) self.smoke(f.x, f.y + 0.8);
      var boxes = f.activeHitboxes ? f.activeHitboxes().filter(function (b) { return !b.h.grab; }) : [];
      f.activeNow = boxes.length > 0;
      var key = f.moveName + ':' + (f.move && f.move.len) + ':' + (f.moveStartF || 0);
      if (!f.activeNow) { if (f.state !== 'attack') v.lastSwoosh = null; return; }
      var kind = kindOf(f.moveName), heavy = boxes.reduce(function (m, b) { return Math.max(m, b.h.d || 0); }, 0);
      var fresh = v.lastSwoosh !== key;
      // 出た瞬間：帯と風切り音。長く出ている攻撃（連続ヒット）はときどき出しなおす
      if (fresh || (g.frame - (v.swooshF || 0) >= 7)) {
        boxes.forEach(function (b) { self.swoosh(f, b, kind, kind === 'smash' || kind === 'super' || heavy >= 13); });
        if (fresh) KS.audio.sfx('whoosh', { d: heavy, kind: kind });
        v.lastSwoosh = key; v.swooshF = g.frame;
      }
      // 速い攻撃は残像
      if (g.frame % 2 === 0 && (kind !== 'special' || heavy < 13)) self.ghostLimb(v, f);
    });
  };

  // ---- 出来事ごとの演出 ----
  var baseOnEvent = R.onEvent;
  R.onEvent = function (e) {
    baseOnEvent.call(this, e);
    var S = KS.CONFIG.swoosh;
    if (e.type === 'chargeEnd' && e.a && e.a.state === 'attack' && /smash/.test(e.a.moveName || '')) {
      // スマッシュを離した瞬間：衝撃波の輪
      this.ring(e.a.x, e.a.y + 0.2, 0xffa040, 1.3); this.ring(e.a.x, e.a.y + 0.9, 0xffffff, 0.8); this.shake(0.15, 6);
    } else if (e.type === 'hit' && e.b && e.b.by) {
      var p = e.b, d = p.d || 0, kind = p.proj ? 'proj' : kindOf(p.by.moveName);
      this.shake(Math.min(1.1, 0.04 + d * S.shakePerDmg), Math.round(4 + d * 0.6));
      if (kind === 'smash' || d >= 14) this.sparkBurst(p.x, p.y, 0xffb040, 12);
      else if (kind === 'special') this.starBurst(p.x, p.y, KS.CONFIG.projLook.burst[p.by.id] || 0xffffff);
      else if (kind === 'air') this.starBurst(p.x, p.y, 0x8fe8ff);
      else this.starBurst(p.x, p.y, 0xffffff);
      if (p.kb > S.speedLinesKb) this.speedLines(e.a);
      if (KS.PhysProps && !p.proj) KS.PhysProps.onHit(p.by, p.x, p.y, d);
    } else if (e.type === 'move' && e.a && /^(nb|sb|ub|db)$/.test(e.b) && KS.save && KS.save.rules.moveNames !== false) {
      var nm = KS.SPECIAL_NAMES && KS.SPECIAL_NAMES[e.a.id] && KS.SPECIAL_NAMES[e.a.id][e.b];
      if (nm) this.moveLabel(e.a, nm);
    } else if (e.type === 'dust') this.dust(e.a.x, e.a.y, e.b || 0.6, e.a.facing);
    else if (e.type === 'thud') { this.dust(e.a.x, e.a.y, 1.2, 1); this.dust(e.a.x, e.a.y, 1.2, -1); this.shake(0.12 * (e.b || 1), 6); }
    else if (e.type === 'bounce') { this.dust(e.a.x, e.a.y, 1, 1); this.dust(e.a.x, e.a.y, 1, -1); this.shake(0.3, 8); }
    else if (e.type === 'tech') { this.ring(e.a.x, e.a.y + 0.6, 0x7dff9a, 0.9); this.bubble(e.a, '受け身！', 0, 0, 40); }
  };

  // 星形のはじけ
  R.starBurst = function (x, y, color) {
    for (var i = 0; i < 6; i++) {
      var a = i / 6 * Math.PI * 2 + Math.random() * 0.4, m = new T.Mesh(starGeo(), new T.MeshBasicMaterial({ color: color, transparent: true, depthTest: false }));
      m.position.set(x, y, 1.2); m.scale.setScalar(0.9);
      this.scene.add(m); this.fx.push({ o: m, t: 0, life: 14, grow: 0.94, vx: Math.cos(a) * 0.11, vy: Math.sin(a) * 0.11 });
    }
  };
  // 火花
  R.sparkBurst = function (x, y, color, n) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, s = 0.12 + Math.random() * 0.14;
      var m = new T.Mesh(new T.BoxGeometry(0.28, 0.05, 0.05), new T.MeshBasicMaterial({ color: i % 3 ? color : 0xffffff, transparent: true, depthTest: false }));
      m.position.set(x, y, 1.2); m.rotation.z = a; this.scene.add(m);
      this.fx.push({ o: m, t: 0, life: 12 + (i % 5), grow: 0.95, vx: Math.cos(a) * s, vy: Math.sin(a) * s });
    }
  };
  // 集中線（ふっとぶ相手のまわり）
  var lineTex;
  R.speedLines = function (f) {
    if (!lineTex) {
      var c = document.createElement('canvas'); c.width = c.height = 256; var x = c.getContext('2d');
      x.strokeStyle = 'rgba(255,255,255,.9)';
      for (var i = 0; i < 46; i++) { var a = Math.random() * Math.PI * 2, r0 = 60 + Math.random() * 30; x.lineWidth = 1 + Math.random() * 3; x.beginPath(); x.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0); x.lineTo(128 + Math.cos(a) * 128, 128 + Math.sin(a) * 128); x.stroke(); }
      lineTex = new T.CanvasTexture(c);
    }
    var m = new T.Sprite(new T.SpriteMaterial({ map: lineTex, transparent: true, depthTest: false }));
    m.scale.setScalar(4.5); m.renderOrder = 15; this.scene.add(m);
    this.fx.push({ o: m, t: 0, life: 22, grow: 1.02, follow: f, dx: 0, dy: 0.9 });
  };
  // 必殺ワザ名（頭の上に小さく）
  R.moveLabel = function (f, text) {
    var c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 512; c.height = 96;
    x.font = '52px "Dela Gothic One", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 10; x.strokeStyle = '#000'; x.strokeText(text, 256, 50);
    x.fillStyle = '#' + new T.Color(KS.CONFIG.projLook.burst[f.id] || 0xffffff).getHexString(); x.fillText(text, 256, 50);
    var sp = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthTest: false }));
    sp.scale.set(2.3, 0.43, 1); sp.renderOrder = 21; this.scene.add(sp);
    this.fx.push({ o: sp, t: 0, life: 50, grow: 1, follow: f, dx: 0, dy: 2.45 * f.size });
  };
  R.smoke = function (x, y) {
    var m = new T.Mesh(new T.SphereGeometry(0.22 + Math.random() * 0.12, 6, 4), new T.MeshBasicMaterial({ color: 0xbfbfbf, transparent: true, opacity: 0.6, depthWrite: false }));
    m.position.set(x, y, 0.2); this.scene.add(m); this.fx.push({ o: m, t: 0, life: 26, grow: 1.05, vy: 0.008 });
  };
  // 砂ぼこり
  R.dust = function (x, y, s, dir) {
    for (var i = 0; i < 3; i++) {
      var m = new T.Mesh(new T.SphereGeometry(0.16 * s + Math.random() * 0.08, 6, 4), new T.MeshBasicMaterial({ color: 0xd9c9a8, transparent: true, opacity: 0.75, depthWrite: false }));
      m.position.set(x - dir * (0.2 + i * 0.15), y + 0.1, 0.3 + (i - 1) * 0.3); this.scene.add(m);
      this.fx.push({ o: m, t: 0, life: 18, grow: 1.06, vx: -dir * (0.02 + Math.random() * 0.03), vy: 0.012 });
    }
  };

  var _sg;
  function starGeo() {
    if (_sg) return _sg;
    var s = new T.Shape();
    for (var i = 0; i < 10; i++) { var a = i / 10 * Math.PI * 2, r = i % 2 ? 0.09 : 0.22; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    return (_sg = new T.ShapeGeometry(s));
  }
})();
