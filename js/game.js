// 試合：ファイター・当たり判定・場外・ルール（描画なし。node でも動く）
(function () {
  var C = KS.CONFIG;

  function Game(opts) {
    this.rules = Object.assign({}, C.rules, opts.rules);
    this.stage = KS.makeStage(opts.stage);
    this.frame = 0; this.events = []; this.over = false; this.timeLeft = this.rules.time * 60;
    this.projs = []; this.items = []; this.objs = [];
    this.rng = opts.seed ? mulberry(opts.seed) : Math.random;
    var self = this;
    this.fighters = opts.players.map(function (p, i) { return new KS.Fighter(self, i, p.char, p); });
  }
  var G = Game.prototype;

  G.emit = function (type, a, b, c) { this.events.push({ type: type, a: a, b: b, c: c }); };

  // inputs[i] = そのフレームの入力（KS.Input の形）
  G.step = function (inputs) {
    if (this.over) return;
    this.frame++;
    var fs = this.fighters;
    if (this.stage.update) this.stage.update(this);
    for (var i = 0; i < fs.length; i++) fs[i].update(inputs[i] || KS.emptyInput());
    if (this.stepExtras) this.stepExtras();
    this.hits();
    this.blast();
    if (this.rules.mode === 'time' && --this.timeLeft <= 0) this.finish();
    this.checkEnd();
  };

  // ---- 当たり判定 ----
  G.hits = function () {
    var fs = this.fighters;
    for (var i = 0; i < fs.length; i++) {
      var a = fs[i]; if (a.dead || a.hitlag > 0) continue;
      var boxes = a.activeHitboxes();
      for (var k = 0; k < boxes.length; k++) {
        var bx = boxes[k];
        for (var j = 0; j < fs.length; j++) {
          var t = fs[j]; if (t === a || t.dead || t.team === a.team) continue;
          if (!this.canRehit(a, t, bx.h)) continue;
          if (!hurtTouch(t, bx.x, bx.y, bx.r)) continue;
          this.applyHit(a, t, bx.h, a.chargeMul(), bx.x, bx.y);
        }
      }
    }
  };

  G.canRehit = function (a, t, h) {
    var rec = a.hitRec;
    for (var i = 0; i < rec.length; i++) {
      var r = rec[i];
      if (r.t === t && (r.k === (h.k || 0))) { if (h.rh && a.game.frame - r.fr >= h.rh) { rec.splice(i, 1); return true; } return false; }
    }
    return true;
  };

  G.applyHit = function (a, t, h, cmul, hx, hy) {
    a.hitRec.push({ t: t, k: h.k || 0, fr: this.frame });
    if (h.grab) { if (a.grabHit) a.grabHit(t, h); return; }
    var before = t.pct;
    var res = t.takeHit(h, a, cmul, a.x);
    if (!res) return;
    var dmg = h.d * cmul;
    var lag = Math.min(C.kb.hitlagMax, Math.round(C.kb.hitlagBase + dmg * C.kb.hitlagPerDmg));
    if (res === 'counter') return;
    a.hitlag = lag; t.hitlag = lag;
    if (res === 'hit' || res === 'armor') a.dealt += t.pct - before;
    if (a.onDealHit) a.onDealHit(t, h, res);
    this.emit(res === 'hit' ? 'hit' : res, t, { x: (hx + t.x) / 2, y: hy, d: dmg, kb: t.kbv || 0, fx: h.fx, by: a });
  };

  // 体の当たり判定はカプセル（足もと〜頭）
  function hurtTouch(t, x, y, r) {
    var y0 = t.y + 0.25 * t.size, y1 = t.y + t.h() - 0.3 * t.size;
    var cy = Math.max(y0, Math.min(y1, y)), dx = x - t.x, dy = y - cy, rr = r + t.w() + 0.12;
    return dx * dx + dy * dy <= rr * rr;
  }
  KS.hurtTouch = hurtTouch;

  // ---- 場外 ----
  G.blast = function () {
    var b = this.stage.blast, fs = this.fighters;
    for (var i = 0; i < fs.length; i++) {
      var f = fs[i]; if (f.dead) continue;
      var out = f.x < b.l || f.x > b.r || f.y < b.b || (f.y > b.t && f.state === 'hitstun');
      if (f.y > b.t && f.state !== 'hitstun') { f.y = b.t; f.vy = Math.min(f.vy, 0); }
      if (!out) continue;
      var killer = f.lastHitBy && this.frame - f.lastHitT < 600 ? f.lastHitBy : null;
      f.die();
      if (killer) { killer.kos++; killer.score++; }
      f.score--;
      this.emit('ko', f, killer);
    }
  };

  G.alive = function () { return this.fighters.filter(function (f) { return f.stocks > 0; }); };

  G.checkEnd = function () {
    if (this.over || this.rules.mode !== 'stock') return;
    var teams = {};
    this.alive().forEach(function (f) { teams[f.team] = 1; });
    if (Object.keys(teams).length <= 1) this.finish();
  };

  G.finish = function () {
    if (this.over) return;
    this.over = true;
    var fs = this.fighters.slice();
    var stock = this.rules.mode === 'stock';
    fs.sort(function (a, b) { return stock ? (b.stocks - a.stocks) || (a.pct - b.pct) : (b.score - a.score) || (a.pct - b.pct); });
    this.ranking = fs; this.winner = fs[0];
    this.emit('end', this.winner);
  };

  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  KS.emptyInput = function () { return { x: 0, y: 0, a: 0, b: 0, jump: 0, shield: 0, grab: 0, smash: 0, taunt: 0, aP: 0, bP: 0, jumpP: 0, shieldP: 0, grabP: 0, smashP: 0, tauntP: 0, flickX: 0, flickY: 0, flickRecent: null }; };
  KS.Game = Game;
})();
