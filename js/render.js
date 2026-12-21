// 描画：Three.js でステージ・キャラ・エフェクトを出す。ゲームの中身（game.js）は読むだけ
(function () {
  var T = THREE;
  var PCOLOR = KS.PCOLOR = ['#ff4757', '#3d8bff', '#ffc93c', '#3ddc84'];
  var texCache = {};
  KS.tex = function (url) {
    if (!texCache[url]) { var t = new T.TextureLoader().load(url); t.encoding = T.sRGBEncoding; t.anisotropy = 4; texCache[url] = t; }
    return texCache[url];
  };
  function mat(c, o) { return new T.MeshLambertMaterial(Object.assign({ color: c, flatShading: true }, o)); }
  KS.mat = mat;

  function Renderer(canvas) {
    this.r = new T.WebGLRenderer({ canvas: canvas, antialias: true });
    this.r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.r.outputEncoding = T.sRGBEncoding;
    this.cam = new T.PerspectiveCamera(30, 1, 1, 230); // near を大きく・far を小さく（奥行きの精度を上げてちらつきを防ぐ）
    this.cam.position.set(0, 4, 40);
    this.camT = { x: 0, y: 3, z: 40 };
    this.shakeT = 0;
    this.resize();
    var self = this;
    window.addEventListener('resize', function () { self.resize(); });
  }
  var R = Renderer.prototype;

  R.resize = function () {
    var w = window.innerWidth, h = window.innerHeight;
    this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  };

  // 試合ごとにシーンを作り直す
  R.setup = function (game, opt) {
    this.game = game; this.camOverride = null; this.hideTags = false;
    var sc = this.scene = new T.Scene();
    var sd = game.stage.def;
    if (opt && opt.evening && sd.evening) sd = Object.assign({}, sd, sd.evening); // タイトル：夕方の光
    sc.background = skyTexture(sd.sky || [0x223, 0x556]);
    sc.fog = new T.Fog(sd.fog || sd.sky[1], 40, 140);
    var hi = KS.quality() === 'high';
    this.r.setPixelRatio(hi ? Math.min(2, window.devicePixelRatio || 1) : 1);
    KS.setupLights(this, sc, sd);
    this.stageGroup = new T.Group(); sc.add(this.stageGroup);
    buildStage(this.stageGroup, game.stage);
    KS.enableShadows(this.stageGroup, true, true);
    this.views = game.fighters.map(function (f) { var v = KS.buildFighterView(f); sc.add(v.root); KS.enableShadows(v.body, true, false); v.shadow.visible = false; v.noBlob = hi; return v; });
    this.fx = []; this.projViews = new Map();
    this.camT = { x: 0, y: 3, z: 40 }; this.snap = 2; this.fxF = null;
    this.cam.position.set(0, 3, 40);
  };

  R.draw = function (dt) {
    var g = this.game; if (!g) return;
    var evs = g.events.splice(0);
    for (var i = 0; i < evs.length; i++) this.onEvent(evs[i]);
    if (KS.audio) for (i = 0; i < evs.length; i++) KS.audio.onEvent(evs[i], g);
    if (KS.ui) for (i = 0; i < evs.length; i++) KS.ui.onEvent(evs[i], g);
    for (i = 0; i < this.views.length; i++) KS.updateFighterView(this.views[i], g.fighters[i], g, this);
    if (this.attackFx && !g.cutin) this.attackFx(g);
    if (this.syncWorld) this.syncWorld(g);
    if (g.stage.def.animate) g.stage.def.animate(this.stageGroup, g, this);
    this.updateFx();
    this.updateCamera();
    KS.updateParallax(this.stageGroup, this.cam);
    this.r.render(this.scene, this.cam);
  };

  // 全員が入るようにカメラを動かす
  // ---- 超必殺のカットイン：止まった時間の中で、技ごとの角度から本人を映し、技名を立体の文字で出す ----
  function cutTex(text, color) {
    var c = document.createElement('canvas'); c.width = 1024; c.height = 256; var x = c.getContext('2d');
    var fs = Math.min(170, 940 / Math.max(4, text.length));
    x.font = '900 ' + fs + 'px "Dela Gothic One", "Hiragino Sans", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineJoin = 'round'; x.lineWidth = 22; x.strokeStyle = '#000'; x.strokeText(text, 512, 128);
    var gr = x.createLinearGradient(0, 40, 0, 220); gr.addColorStop(0, '#fff'); gr.addColorStop(0.45, color); gr.addColorStop(1, '#000');
    x.fillStyle = gr; x.fillText(text, 512, 128);
    x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,.9)'; x.strokeText(text, 512, 124);
    var t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
  }
  function lineTex(color) {
    var c = document.createElement('canvas'); c.width = c.height = 512; var x = c.getContext('2d');
    var g = x.createRadialGradient(256, 256, 20, 256, 256, 256); g.addColorStop(0, color); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    x.strokeStyle = 'rgba(255,255,255,.55)';
    for (var i = 0; i < 90; i++) { var a = Math.random() * Math.PI * 2, r0 = 60 + Math.random() * 90; x.lineWidth = 1 + Math.random() * 4; x.beginPath(); x.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0); x.lineTo(256 + Math.cos(a) * 400, 256 + Math.sin(a) * 400); x.stroke(); }
    return new T.CanvasTexture(c);
  }
  R.updateCutin = function () {
    var g = this.game, ci = g.cutin;
    if (!ci) { if (this.cutGroup) { this.scene.remove(this.cutGroup); this.cutGroup = null; this.cutFor = null; } return false; }
    var f = ci.f, cut = ci.mv.cut || {}, k = 1 - ci.t / ci.max;
    if (this.cutFor !== ci) {
      if (this.cutGroup) this.scene.remove(this.cutGroup);
      var grp = this.cutGroup = new T.Group(); this.cutFor = ci;
      var bg = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshBasicMaterial({ map: lineTex(cut.color || '#ffcc00'), transparent: true, opacity: 0.92, depthWrite: false }));
      grp.add(bg); grp.userData.bg = bg;
      // 文字に厚みを出す：同じ文字を少しずつずらして重ねる（奥ほど暗い）
      var tex = cutTex(ci.mv.superName, cut.color || '#ffcc00'), txt = new T.Group();
      for (var i = 7; i >= 0; i--) {
        var m = new T.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, color: i ? new T.Color(0.25 + 0.05 * (7 - i), 0.2, 0.1) : 0xffffff });
        var pl = new T.Mesh(new T.PlaneGeometry(4, 1), m); pl.position.set(i * 0.012, -i * 0.012, -i * 0.02); pl.renderOrder = 30 + (7 - i); txt.add(pl);
      }
      grp.add(txt); grp.userData.txt = txt;
      this.scene.add(grp);
    }
    var yaw = (cut.yaw || 0) * Math.PI / 180 * f.facing, pitch = (cut.pitch || 0) * Math.PI / 180, dist = (cut.dist || 3.4) * 1.9 * (1.12 - k * 0.15) * f.size;
    var cx = f.x, cy = f.y + 1.0 * f.size;
    var px = cx + Math.sin(yaw) * Math.cos(pitch) * dist, py = cy + Math.sin(pitch) * dist, pz = Math.cos(yaw) * Math.cos(pitch) * dist;
    this.cam.position.set(px, py, pz); this.cam.lookAt(cx, cy, 0);
    var grp2 = this.cutGroup, back = this.cam.position.clone().sub(new T.Vector3(cx, cy, 0)).normalize();
    grp2.userData.bg.position.set(cx - back.x * 6, cy - back.y * 6, -back.z * 6); grp2.userData.bg.lookAt(this.cam.position);
    // 技名：叩きつけるように大きく出て、カメラの手前の下側に
    var txt2 = grp2.userData.txt, s0 = k < 0.15 ? 2.6 - k / 0.15 * 1.6 : 1, d0 = dist * 0.55;
    var dir = new T.Vector3(); this.cam.getWorldDirection(dir);
    var up = this.cam.up.clone(), right = new T.Vector3().crossVectors(dir, up).normalize(); up = new T.Vector3().crossVectors(right, dir).normalize();
    txt2.position.copy(this.cam.position).addScaledVector(dir, d0).addScaledVector(up, d0 * 0.15);
    txt2.quaternion.copy(this.cam.quaternion); txt2.scale.setScalar(s0 * d0 * 0.15 * Math.min(1, this.cam.aspect / 1.6));
    if (k < 0.2) { var sh = (0.2 - k) * 0.06; txt2.position.x += (Math.random() - 0.5) * sh; txt2.position.y += (Math.random() - 0.5) * sh; }
    return true;
  };

  R.updateCamera = function () {
    if (this.camOverride) { this.camOverride(this.cam); return; }
    if (this.updateCutin()) return;
    if (this.showFocus) { var sf = this.showFocus, c0 = this.camT; c0.x += (sf.x + 0.8 - c0.x) * 0.1; c0.y += (sf.y + 1.6 - c0.y) * 0.1; this.cam.position.set(c0.x, c0.y + 0.6, 14); this.cam.lookAt(c0.x, c0.y, 0); return; } // ?moves=1：近くで見せる
    if (this.winFocus) { var w = this.winFocus, t0 = this.camT; t0.x += (w.x - t0.x) * 0.08; t0.y += (w.y + 1.2 - t0.y) * 0.08; t0.z += (13 - t0.z) * 0.06; this.cam.position.set(t0.x, t0.y + 0.5, t0.z); this.cam.lookAt(t0.x, t0.y - 1.6, 0); return; } // 勝者を画面の上半分に
    var g = this.game, b = g.stage.cam, minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9, n = 0;
    g.fighters.forEach(function (f) {
      if (f.dead && f.stocks <= 0) return;
      var x = f.dead ? 0 : f.x, y = f.dead ? 2 : f.y;
      x = Math.max(b.l, Math.min(b.r, x)); y = Math.max(b.b, Math.min(b.t, y));
      minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y + 2); n++;
    });
    if (!n) { minx = -6; maxx = 6; miny = 0; maxy = 4; }
    var cx = (minx + maxx) / 2, cy = (miny + maxy) / 2;
    var w = Math.max(15, maxx - minx + 8), h = Math.max(8, maxy - miny + 5);
    var vf = Math.tan(this.cam.fov * Math.PI / 360);
    var z = Math.max(h / 2 / vf, w / 2 / vf / this.cam.aspect);
    z = Math.min(Math.max(z, 22), 75);
    var t = this.camT, k = 0;
    if (this.snap) { this.snap--; k = 1; } // 試合開始直後はすぐ合わせる
    t.x += (cx - t.x) * (k || 0.08); t.y += (cy + 0.6 - t.y) * (k || 0.08); t.z += (z - t.z) * (k || 0.06);
    var sx = 0, sy = 0;
    if (this.shakeT > 0) { this.shakeT--; sx = (Math.random() - 0.5) * this.shakeA; sy = (Math.random() - 0.5) * this.shakeA; this.shakeA *= 0.9; }
    this.cam.position.set(t.x + sx, t.y + 2.5 + sy, t.z);
    this.cam.lookAt(t.x + sx, t.y + sy, 0);
  };
  R.shake = function (a, n) { this.shakeA = Math.max(this.shakeA || 0, a); this.shakeT = Math.max(this.shakeT, n); };

  // ---- 出来事ごとの演出 ----
  R.onEvent = function (e) {
    var g = this.game;
    if (e.type === 'hit') {
      var p = e.b, big = p.kb > 18;
      this.spark(p.x, p.y, 0.5 + p.d * 0.06, big ? 0xffe14d : 0xffffff, p.fx);
      if (big) this.shake(Math.min(0.8, p.kb * 0.02), 12);
      if (p.kb > 30) this.ring(p.x, p.y, 0xffffff);
      if (p.proj && p.by) this.burst(p.x, p.y, (KS.CONFIG.projLook.burst[p.by.id] || 0xffffff));
    } else if (e.type === 'shield') { this.spark(e.a.x, e.a.y + 0.9, 0.5, 0x88ccff); }
    else if (e.type === 'break') { this.ring(e.a.x, e.a.y + 0.9, 0x88ccff); this.shake(0.4, 15); }
    else if (e.type === 'ko') { this.koBlast(e.a); }
    else if (e.type === 'proj' && !e.a.def.nohit) { var o0 = e.a.owner; this.spark(e.a.x, e.a.y, 0.6, new T.Color(KS.PCOLOR[o0.slot] || '#fff'), null); this.ring(e.a.x, e.a.y, 0xffffff, 0.35); }
    else if (e.type === 'meterFull') { this.ring(e.a.x, e.a.y + 1, 0xffe14d, 1.4); }
    else if (e.type === 'cutin') { this.shake(0.3, 10); }
    else if (e.type === 'jump' || e.type === 'land') { this.puff(e.a.x, e.a.y, 0.3); }
    else if (e.type === 'djump') { this.ring(e.a.x, e.a.y, 0xffffff, 0.6); }
    else if (e.type === 'heal') { this.spark(e.a.x, e.a.y + 1.4, 0.7, 0x7dff9a); }
    else if (e.type === 'say') { this.bubble(e.a, e.b); }
    else if (e.type === 'counter') { this.ring(e.a.x, e.a.y + 1, 0x7fd3ff, 1.2); this.bubble(e.a, 'カウンター！'); }
    else if (e.type === 'tp') { this.puff(e.a.x, e.a.y + 0.5, 0.4); }
    else if (e.type === 'area') { this.ring(e.a.x, e.a.y + 0.8, e.b.buff === 'slow' ? 0x9b7bff : 0xffe14d, e.b.r * 0.9); }
    else if (e.type === 'armor' || e.type === 'block') { this.spark(e.a.x, e.a.y + 1, 0.6, 0xffaa33); }
  };

  var sparkTex;
  function getSparkTex() {
    if (sparkTex) return sparkTex;
    var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d');
    x.translate(64, 64); x.fillStyle = '#fff';
    x.beginPath();
    for (var i = 0; i < 16; i++) { var a = i / 16 * Math.PI * 2, r = i % 2 ? 22 : 62; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    x.fill();
    sparkTex = new T.CanvasTexture(c); return sparkTex;
  }
  R.spark = function (x, y, s, color, kind) {
    var m = new T.Sprite(new T.SpriteMaterial({ map: getSparkTex(), color: color, transparent: true, depthTest: false }));
    m.position.set(x, y, 1); m.scale.set(s, s, 1); m.material.rotation = Math.random() * 3;
    this.scene.add(m); this.fx.push({ o: m, t: 0, life: 10, grow: 1.05 });
  };
  R.ring = function (x, y, color, s) {
    var m = new T.Mesh(new T.RingGeometry(0.8, 1, 24), new T.MeshBasicMaterial({ color: color, transparent: true, side: T.DoubleSide, depthTest: false }));
    m.position.set(x, y, 1); m.scale.setScalar(s || 1); this.scene.add(m); this.fx.push({ o: m, t: 0, life: 16, grow: 1.15 });
  };
  R.puff = function (x, y, s) {
    for (var i = -1; i <= 1; i += 2) {
      var m = new T.Mesh(new T.SphereGeometry(s, 6, 4), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }));
      m.position.set(x + i * 0.3, y + 0.1, 0.4); this.scene.add(m); this.fx.push({ o: m, t: 0, life: 14, grow: 1.05, vx: i * 0.03 });
    }
  };
  // 飛び道具が当たったときのはじけ方（キャラごとの色の粒）
  R.burst = function (x, y, color) {
    for (var i = 0; i < 8; i++) {
      var a = i / 8 * Math.PI * 2, m = new T.Sprite(new T.SpriteMaterial({ map: getGlowTex(), color: color, transparent: true, depthTest: false }));
      m.position.set(x, y, 1); m.scale.setScalar(0.35); this.scene.add(m);
      this.fx.push({ o: m, t: 0, life: 16, grow: 0.95, vx: Math.cos(a) * 0.09, vy: Math.sin(a) * 0.09 });
    }
    this.ring(x, y, color, 0.6);
  };
  R.trail = function (x, y, color) {
    var m = new T.Mesh(new T.SphereGeometry(0.22, 6, 4), new T.MeshBasicMaterial({ color: color || 0xdddddd, transparent: true, opacity: 0.7 }));
    m.position.set(x, y, 0); this.scene.add(m); this.fx.push({ o: m, t: 0, life: 24, grow: 1.03 });
  };
  R.koBlast = function (f) {
    var b = this.game.stage.blast;
    var x = Math.max(b.l + 1, Math.min(b.r - 1, f.x)), y = Math.max(b.b + 1, Math.min(b.t - 1, f.y));
    var ang = Math.atan2(-y + 3, -x);
    var col = new T.Color(PCOLOR[f.slot]);
    var geo = new T.ConeGeometry(2.4, 26, 12, 1, true);
    var m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, side: T.DoubleSide, depthTest: false }));
    m.position.set(x + Math.cos(ang) * 12, y + Math.sin(ang) * 12, 0);
    m.rotation.z = ang - Math.PI / 2 + Math.PI;
    this.scene.add(m); this.fx.push({ o: m, t: 0, life: 40, grow: 1.0, fade: true });
    this.ring(x, y, 0xffffff, 3);
    this.shake(1.2, 25);
  };
  // 吹き出しのセリフ
  R.bubble = function (f, text, dx, dy, life) {
    var c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 512; c.height = 128;
    x.font = '56px "Dela Gothic One", sans-serif'; var w = Math.min(500, x.measureText(text).width + 50);
    x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 6;
    roundRect(x, (512 - w) / 2, 8, w, 90, 30); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(240, 96); x.lineTo(256, 124); x.lineTo(272, 96); x.fill();
    x.fillStyle = '#111'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 55);
    var sp = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthTest: false }));
    sp.scale.set(3.2, 0.8, 1); sp.renderOrder = 20; this.scene.add(sp);
    this.fx.push({ o: sp, t: 0, life: life || 70, grow: 1, follow: f, dx: dx || 0, dy: dy || 3.4 * f.size });
  };
  function roundRect(x, l, t, w, h, r) { x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath(); }

  R.updateFx = function () {
    if (KS.showcase && KS.showcase.held) return; // 確認用に止めているあいだは演出も止める
    // 演出はゲームのフレームで進める（画面のリフレッシュレートや重さで長さが変わらないように）
    var gf = this.game ? this.game.frame : 0, n = Math.max(0, Math.min(6, gf - (this.fxF == null ? gf - 1 : this.fxF))); this.fxF = gf;
    if (!n && this.game && this.game.over) n = 1; // 試合終了後も消えていく
    if (!n) return;
    for (var i = this.fx.length - 1; i >= 0; i--) {
      var e = this.fx[i]; e.t += n;
      e.o.scale.multiplyScalar(Math.pow(e.grow, n));
      if (e.follow) e.o.position.set(e.follow.x + e.dx, e.follow.y + e.dy, 2);
      if (e.vx) e.o.position.x += e.vx * n;
      if (e.vy) e.o.position.y += e.vy * n;
      var k = e.follow ? Math.min(1, (e.life - e.t) / 15) : 1 - e.t / e.life;
      if (e.group) e.o.traverse(function (o) { if (o.material) { if (o.userData.op0 == null) o.userData.op0 = o.material.opacity; o.material.opacity = Math.max(0, k) * o.userData.op0; } });
      else e.o.material.opacity = Math.max(0, k) * (e.fade ? 0.9 : 1);
      if (e.t >= e.life) {
        this.scene.remove(e.o);
        if (e.group) e.o.traverse(function (o) { if (o.material) o.material.dispose(); if (o.geometry && o.geometry.type === 'RingGeometry') o.geometry.dispose(); });
        else { e.o.geometry && e.o.geometry.type !== 'ShapeGeometry' && e.o.geometry.dispose(); e.o.material.dispose(); }
        this.fx.splice(i, 1);
      }
    }
  };

  // 飛び道具・アイテム・設置物を描く（種類ごとの形は js/props.js の PROJ_BUILD）
  // ---- 飛び道具を見やすく：縁取り・光・持ち主の色の輪・進む向きの軌跡・地面の影（遅く大きい弾は落ちる場所を先に） ----
  var glowTex;
  function getGlowTex() {
    if (glowTex) return glowTex;
    var c = document.createElement('canvas'); c.width = c.height = 64; var x = c.getContext('2d');
    var gr = x.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return (glowTex = new T.CanvasTexture(c));
  }
  R.decorateProj = function (v, p) {
    var L = KS.CONFIG.projLook, pc = new T.Color(KS.PCOLOR[p.owner.slot] || '#fff'), r = p.r / (p.scale || 1);
    // 縁取り：同じ形を少し大きくして裏面だけ描く（暗い弾は白、明るい弾は黒）
    var outs = [];
    v.traverse(function (o) {
      if (!o.isMesh || o.userData.isOutline) return;
      var c = o.material && o.material.color, lum = c ? c.r * 0.3 + c.g * 0.59 + c.b * 0.11 : 1;
      var m = new T.Mesh(o.geometry, new T.MeshBasicMaterial({ color: lum < 0.35 ? 0xffffff : 0x111111, side: T.BackSide }));
      m.userData.isOutline = true; m.scale.setScalar(L.outline); outs.push([o, m]);
    });
    outs.forEach(function (a) { a[0].add(a[1]); });
    var glow = new T.Sprite(new T.SpriteMaterial({ map: getGlowTex(), color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }));
    glow.scale.setScalar(r * 4.2); v.add(glow);
    var ring = new T.Mesh(new T.RingGeometry(r * 1.45, r * 1.75, 28), new T.MeshBasicMaterial({ color: pc, transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false }));
    ring.position.z = 0.05; v.add(ring);
    var shadow = new T.Mesh(new T.CircleGeometry(1, 20), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; this.scene.add(shadow);
    var warn = new T.Mesh(new T.RingGeometry(0.85, 1, 28), new T.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.8, side: T.DoubleSide, depthWrite: false }));
    warn.position.z = 0.01; shadow.add(warn);
    v.userData.deco = { glow: glow, ring: ring, shadow: shadow, warn: warn, r: r, color: pc };
  };
  R.projDeco = function (v, p, g) {
    var d = v.userData.deco, gy = KS.groundBelow(g.stage, p.x, p.y);
    d.ring.lookAt(this.cam.position); d.ring.rotation.z += 0.05;
    d.glow.material.opacity = 0.45 + Math.sin(g.frame * 0.4) * 0.12;
    var h = p.y - gy, sz = d.r * (p.scale || 1) * KS.CONFIG.projLook.scale;
    d.shadow.visible = gy > -50 && h < 14;
    d.shadow.position.set(p.x, gy + 0.03, 0.2);
    var ss = Math.max(0.35, 1.3 - h * 0.06) * sz; d.shadow.scale.setScalar(ss);
    // 遅くて大きい弾・上から降る弾は、落ちる場所を赤い輪で先に見せる
    var slow = Math.hypot(p.vx, p.vy) < 0.25 && sz > 0.45, falling = p.vy < -0.05;
    d.warn.visible = d.shadow.visible && (slow || falling) && h > 0.8;
    if (d.warn.visible) { var k = 1 + Math.sin(g.frame * 0.5) * 0.12; d.warn.scale.setScalar(k * (1.4 / Math.max(0.35, 1.3 - h * 0.06))); }
    // 軌跡
    if ((Math.abs(p.vx) + Math.abs(p.vy) > 0.05) && g.frame % 2 === 0) {
      var m = new T.Sprite(new T.SpriteMaterial({ map: getGlowTex(), color: d.color, transparent: true, opacity: 0.7, depthWrite: false }));
      m.position.set(p.x - p.vx * 1.5, p.y - p.vy * 1.5, 0.15); m.scale.setScalar(sz * 2.2);
      this.scene.add(m); this.fx.push({ o: m, t: 0, life: 14, grow: 0.9 });
    }
  };

  R.syncWorld = function (g) {
    var seen = new Set(), self = this;
    function sync(list, keyPre) {
      list.forEach(function (p) {
        var key = keyPre + p.id; seen.add(key);
        var v = self.projViews.get(key);
        if (!v) {
          var fn = KS.PROJ_BUILD[p.kind] || KS.PROJ_BUILD.ball;
          v = fn(p); self.scene.add(v); self.projViews.set(key, v);
          if (keyPre === 'p' && !p.def.nohit) self.decorateProj(v, p);
        }
        v.position.set(p.x, p.y, 0.2);
        var s = (p.scale || 1) * (v.userData.deco ? KS.CONFIG.projLook.scale : 1); v.scale.setScalar(s);
        if (v.userData.deco) self.projDeco(v, p, g);
        if (v.userData.spin) v.rotation.z += v.userData.spin;
        else if (v.userData.face) v.rotation.y = (p.facing || 1) > 0 ? 0 : Math.PI;
        if (v.userData.tick) v.userData.tick(v, p, g);
      });
    }
    sync(g.projs, 'p'); sync(g.items, 'i');
    this.projViews.forEach(function (v, k) { if (!seen.has(k)) { self.scene.remove(v); if (v.userData.deco) self.scene.remove(v.userData.deco.shadow); self.projViews.delete(k); } });
  };

  function skyTexture(cols) {
    var c = document.createElement('canvas'); c.width = 2; c.height = 256; var x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#' + new T.Color(cols[0]).getHexString()); g.addColorStop(1, '#' + new T.Color(cols[1]).getHexString());
    x.fillStyle = g; x.fillRect(0, 0, 2, 256);
    var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
  }

  // ステージの見た目（stage.def.view があればそれを使う）
  function buildStage(grp, stage) {
    var d = stage.def;
    stage.solids.forEach(function (s) {
      var W = s.x2 - s.x1, H = s.y - s.bottom;
      // 本体は上面より少し下で止め、上面の板と同じ高さで重ならないようにする（Zファイティング対策）
      var m = new T.Mesh(new T.BoxGeometry(W, H - 0.14, 6), d.groundTex ? KS.pmat(d.groundTex, d.ground || 0x8a8f99, W / 3, H / 3) : mat(d.ground || 0x8a8f99));
      m.position.set((s.x1 + s.x2) / 2, (s.y - 0.14 + s.bottom) / 2, 0); grp.add(m);
      var tm = d.topTex ? KS.pmat(d.topTex, d.groundTop || 0xb9bec6, W / 2, 3) : mat(d.groundTop || 0xb9bec6);
      tm.polygonOffset = true; tm.polygonOffsetFactor = -1; tm.polygonOffsetUnits = -1;
      var top = new T.Mesh(new T.BoxGeometry(W + 0.1, 0.14, 6.1), tm);
      top.position.set((s.x1 + s.x2) / 2, s.y - 0.07 + 0.004, 0); grp.add(top);
    });
    stage.plats.forEach(function (p) {
      var m = new T.Mesh(new T.BoxGeometry(p.x2 - p.x1, 0.18, 2.4), d.platTex ? KS.pmat(d.platTex, d.plat || 0xd8dde4, (p.x2 - p.x1) / 2, 1) : mat(d.plat || 0xd8dde4));
      if (p.invisible) m.visible = false; // 見た目は view で作る足場（枝・門柱など）
      m.position.set((p.x1 + p.x2) / 2, p.y - 0.09, 0); grp.add(m); p.mesh = m;
    });
    if (d.view) d.view(grp, stage);
  }

  KS.Renderer = Renderer;
})();
