// 入力：キーボード（1人用／2人で左右に分ける）・スマホのタッチ・ゲームパッド
(function () {
  var C = KS.CONFIG;
  // キーの割り当て（KeyboardEvent.code）
  var LAYOUTS = KS.KEYMAPS = {
    solo: { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'],
      a: ['KeyJ'], b: ['KeyK'], jump: ['Space'], shield: ['KeyL'], grab: ['KeyU'], smash: ['KeyI'], taunt: ['KeyT'] },
    left: { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'],
      a: ['KeyF'], b: ['KeyG'], jump: ['Space', 'KeyR'], shield: ['KeyT'], grab: ['KeyH'], smash: ['KeyY'], taunt: ['KeyQ'] },
    right: { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
      a: ['Period', 'Numpad1'], b: ['Slash', 'Numpad2'], jump: ['ShiftRight', 'Numpad3', 'Enter'], shield: ['Semicolon', 'Numpad0'], grab: ['Quote', 'Numpad4'], smash: ['Comma', 'Numpad5'], taunt: ['KeyP'] },
  };
  var keys = {};
  var touch = { x: 0, y: 0, a: 0, b: 0, jump: 0, shield: 0, grab: 0, smash: 0, sp: 0, active: false };

  function Device(kind, n) { this.kind = kind; this.n = n; }
  Device.prototype.raw = function () {
    var r = { x: 0, y: 0, a: 0, b: 0, jump: 0, shield: 0, grab: 0, smash: 0, taunt: 0, sp: 0, cx: 0, cy: 0, digital: false };
    if (this.kind === 'kb') {
      var L = LAYOUTS[this.n], any = function (k) { return L[k] && L[k].some(function (c) { return keys[c]; }) ? 1 : 0; };
      r.x = any('right') - any('left'); r.y = any('up') - any('down'); r.digital = true;
      ['a', 'b', 'jump', 'shield', 'grab', 'smash', 'taunt', 'sp'].forEach(function (k) { r[k] = any(k); });
    } else if (this.kind === 'touch') {
      r.x = touch.x; r.y = touch.y; r.a = touch.a; r.b = touch.b; r.jump = touch.jump; r.shield = touch.shield; r.grab = touch.grab; r.smash = touch.smash; r.sp = touch.sp;
    } else if (this.kind === 'pad') {
      var pads = navigator.getGamepads ? navigator.getGamepads() : [], p = pads && pads[this.n];
      if (!p) return r;
      var B = function (i) { return p.buttons[i] && p.buttons[i].pressed ? 1 : 0; };
      r.x = dz(p.axes[0] || 0); r.y = -dz(p.axes[1] || 0);
      if (B(14)) r.x = -1; if (B(15)) r.x = 1; if (B(12)) r.y = 1; if (B(13)) r.y = -1;
      r.cx = dz(p.axes[2] || 0); r.cy = -dz(p.axes[3] || 0);
      // 下ボタン＝A、右・左ボタン＝B、上ボタン＝ジャンプ、LB＝つかみ、RB/LT/RT＝ガード、SELECT＝挑発
      r.a = B(0); r.b = B(1) || B(2) ? 1 : 0; r.jump = B(3);
      r.shield = B(5) || B(6) || B(7) ? 1 : 0; r.grab = B(4); r.taunt = B(8);
    }
    return r;
  };
  function dz(v) { return Math.abs(v) < 0.18 ? 0 : v; }

  // プレイヤー1人分：複数の機器をまとめて、押した瞬間・はじきを計算する
  function Controller(devs) { this.devs = devs; this.prev = KS.emptyInput(); this.hist = []; this.cPrev = 0; }
  Controller.prototype.poll = function () {
    var r = { x: 0, y: 0, a: 0, b: 0, jump: 0, shield: 0, grab: 0, smash: 0, taunt: 0, sp: 0, cx: 0, cy: 0, digital: false };
    this.devs.forEach(function (d) {
      var q = d.raw();
      if (Math.abs(q.x) > Math.abs(r.x)) { r.x = q.x; r.digital = q.digital; }
      if (Math.abs(q.y) > Math.abs(r.y)) { r.y = q.y; if (q.y) r.digital = q.digital; }
      if (Math.abs(q.cx) > Math.abs(r.cx)) r.cx = q.cx; if (Math.abs(q.cy) > Math.abs(r.cy)) r.cy = q.cy;
      ['a', 'b', 'jump', 'shield', 'grab', 'smash', 'taunt', 'sp'].forEach(function (k) { r[k] = r[k] || q[k]; });
    });
    return this.frame(r);
  };
  Controller.prototype.frame = function (r) {
    var p = this.prev, o = r;
    ['a', 'b', 'jump', 'shield', 'grab', 'smash', 'taunt', 'sp'].forEach(function (k) { o[k + 'P'] = r[k] && !p[k] ? 1 : 0; });
    // はじき：少し前まで真ん中近くにあったスティックが一気に倒れた
    this.hist.push({ x: r.x, y: r.y }); if (this.hist.length > C.flick.frames + 1) this.hist.shift();
    o.flickX = 0; o.flickY = 0;
    if (!r.digital) {
      var old = this.hist[0];
      if (Math.abs(r.x) >= C.flick.to && Math.abs(old.x) <= C.flick.from && Math.abs(p.x) < C.flick.to) o.flickX = Math.sign(r.x);
      if (Math.abs(r.y) >= C.flick.to && Math.abs(old.y) <= C.flick.from && Math.abs(p.y) < C.flick.to) o.flickY = Math.sign(r.y);
    } else {
      // キーボード：下を押した瞬間はすり抜け・急降下に使う
      if (r.y < 0 && p.y >= 0) o.flickY = -1;
    }
    if (o.flickX || o.flickY) this.flickT = 0, this.flickDir = { x: o.flickX, y: o.flickY };
    else this.flickT = (this.flickT || 0) + 1;
    o.flickRecent = !r.digital && this.flickT <= C.flick.frames ? this.flickDir : null;
    // 右スティック（ゲームパッド）＝その向きのスマッシュ／空中攻撃
    var cm = Math.max(Math.abs(r.cx), Math.abs(r.cy));
    if (cm > 0.7 && this.cPrev <= 0.7) {
      var cdx = Math.abs(r.cx) > Math.abs(r.cy) ? Math.sign(r.cx) : 0, cdy = cdx ? 0 : Math.sign(r.cy);
      o.smashP = 1; o.x = cdx || (cdy ? 0 : o.x); o.y = cdy; o.flickRecent = { x: cdx, y: cdy };
    }
    this.cPrev = cm;
    this.prev = o;
    return o;
  };

  KS.Input = {
    keys: keys, touch: touch,
    controller: function (names) {
      return new Controller(names.map(function (n) {
        var s = n.split(':'); return new Device(s[0], s[0] === 'pad' ? +s[1] : s[1]);
      }));
    },
    Controller: Controller,
  };

  if (typeof window === 'undefined') return;
  window.addEventListener('keydown', function (e) {
    if (e.target && e.target.tagName === 'INPUT') return;
    keys[e.code] = true;
    if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });
  window.addEventListener('blur', function () { for (var k in keys) keys[k] = false; });

  // ---- スマホ：左にスティック、右にボタン ----
  KS.setupTouch = function (root) {
    var stick = root.querySelector('.stick'), knob = root.querySelector('.knob');
    var sid = null, cx = 0, cy = 0, R = 60;
    function setKnob(dx, dy) { knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; }
    root.addEventListener('touchstart', function (e) {
      e.preventDefault(); touch.active = true; document.body.classList.add('touching');
      for (var i = 0; i < e.changedTouches.length; i++) {
        var t = e.changedTouches[i], btn = t.target.closest && t.target.closest('[data-btn]');
        if (btn) { touch[btn.dataset.btn] = 1; btn.classList.add('on'); btn._tid = t.identifier; continue; }
        if (t.clientX < window.innerWidth * 0.5 && sid === null) {
          sid = t.identifier; cx = t.clientX; cy = t.clientY;
          stick.style.left = (cx - 70) + 'px'; stick.style.top = (cy - 70) + 'px'; stick.classList.add('on'); setKnob(0, 0);
        }
      }
    }, { passive: false });
    root.addEventListener('touchmove', function (e) {
      e.preventDefault();
      for (var i = 0; i < e.changedTouches.length; i++) {
        var t = e.changedTouches[i];
        if (t.identifier !== sid) continue;
        var dx = t.clientX - cx, dy = t.clientY - cy, d = Math.hypot(dx, dy);
        if (d > R) { dx = dx / d * R; dy = dy / d * R; }
        touch.x = dx / R; touch.y = -dy / R; setKnob(dx, dy);
      }
    }, { passive: false });
    function end(e) {
      e.preventDefault();
      for (var i = 0; i < e.changedTouches.length; i++) {
        var t = e.changedTouches[i];
        if (t.identifier === sid) { sid = null; touch.x = touch.y = 0; stick.classList.remove('on'); setKnob(0, 0); }
        root.querySelectorAll('[data-btn]').forEach(function (b) { if (b._tid === t.identifier) { touch[b.dataset.btn] = 0; b.classList.remove('on'); b._tid = null; } });
      }
    }
    root.addEventListener('touchend', end, { passive: false });
    root.addEventListener('touchcancel', end, { passive: false });
  };
})();
