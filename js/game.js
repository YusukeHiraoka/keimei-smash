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
    if (this.cutin) { if (--this.cutin.t <= 0) this.cutin = null; return; } // 超必殺のカットイン中は止まる
    this.frame++;
    var fs = this.fighters;
    if (this.stage.update) this.stage.update(this);
    if (this.rules.items && this.frame % this.rules.itemRate === 0) this.dropRandomItem();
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
    if (h.rh) { t.hitlag = Math.min(lag, 2); } else { a.hitlag = lag; t.hitlag = lag; } // 連続ヒットは攻撃側を止めない（止まり続けて技が終わらなくなる）
    // 超必殺の連続ヒット：相手をその場に捕まえておく（最後の一撃までまとめて当たるように）
    if (res === 'hit' && h.fin) t.noHitFrom = { by: a, until: this.frame + 60 }; // 吹っ飛んだ後は同じ超必殺の弾に当たらない
    if (res === 'hit' && h.lock) { t.vx = 0; t.vy = 0; t.kbv = 0; t.x = a.x + a.facing * (h.lx || 1.1); t.y = a.y; if (a.plat) t.x = Math.max(a.plat.x1 + 0.3, Math.min(a.plat.x2 - 0.3, t.x)); t.stun = Math.max(t.stun, 26); }
    if (res === 'hit' || res === 'armor') { a.dealt += t.pct - before; a.addMeter(dmg * C.super.gainDeal); t.addMeter(dmg * C.super.gainTake); }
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

  // ---- 飛び道具・設置物 ----
  // p: { kind:見た目, spd, ang(度), x, y, grav, life, r, d, a, b, g, bounce:はね返る回数, ret:戻り始めるフレーム,
  //      pierce:貫通, block:相手の弾を消す, walker:地面を歩く, trap:踏むと発動, from:'sky'(上から降る), rh:連続ヒット間隔 }
  G.spawnProj = function (owner, p, e) {
    var mul = owner.move && (owner.move.charge || owner.move.super) ? owner.chargeMul() : 1, sc = p.scaleCharge ? Math.pow(mul, 2.2) : 1;
    var ang = (p.ang || 0) * Math.PI / 180, spd = p.spd || 0;
    if (p.spread) ang += (e.i || 0) * p.spread * Math.PI / 180;
    var o = {
      owner: owner, def: p, kind: p.kind, t: 0, life: p.life || 90, rec: [], hits: 0,
      x: owner.x + ((p.x == null ? 0.6 : p.x) + (e.dx || 0)) * owner.facing, y: owner.y + (p.y == null ? 1 : p.y),
      vx: Math.cos(ang) * spd * owner.facing, vy: Math.sin(ang) * spd, r: (p.r || 0.3) * sc, mul: mul * (p.scaleCharge ? 1 + (sc - 1) * 0.4 : 1), scale: sc,
      facing: owner.facing, id: ++this.projId,
    };
    if (p.from === 'sky') { o.x = owner.x + (p.x || 0) * owner.facing; o.y = owner.y + 10; o.vx = (p.svx || 0) * owner.facing; o.vy = -spd; }
    if (p.random) o.big = this.rng() < p.random;
    if (o.big) { o.r *= 1.8; o.mul *= 1.6; o.scale *= 1.8; }
    this.projs.push(o);
    this.emit('proj', o);
    return o;
  };
  G.projId = 0;
  G.startCutin = function (f, mv) { this.cutin = { f: f, mv: mv, t: C.super.cutinFrames, max: C.super.cutinFrames }; this.emit('cutin', f, mv); };

  G.stepExtras = function () {
    var ps = this.projs, fs = this.fighters, st = this.stage;
    for (var i = ps.length - 1; i >= 0; i--) {
      var p = ps[i], d = p.def;
      p.t++;
      if (d.walker && p.ground) {
        var tg = nearestFoe(p, fs); if (tg) { var dir = Math.sign(tg.x - p.x); p.vx = dir * (d.walkSpd || 0.06); p.facing = dir || p.facing; }
      }
      if (d.ret && p.t > d.ret && !p.owner.dead) {
        var ox = p.owner.x - p.x, oy = p.owner.y + 1 - p.y, dd = Math.hypot(ox, oy) || 1;
        p.vx += ox / dd * 0.035; p.vy += oy / dd * 0.035;
        var sp = Math.hypot(p.vx, p.vy), mx = (d.spd || 0.3) * 1.2; if (sp > mx) { p.vx *= mx / sp; p.vy *= mx / sp; }
        if (dd < 0.8) { this.kill(i); continue; }
      }
      if (!p.ground) p.vy -= d.grav || 0;
      if (d.fric) { p.vx *= d.fric; p.vy *= d.fric; }
      p.x += p.vx; p.y += p.vy;
      if (p.ground && p.groundPlat) { if (p.x < p.groundPlat.x1 || p.x > p.groundPlat.x2) { p.ground = false; } else p.y = p.groundPlat.y + p.r; }
      // 地形
      var hitSolid = false, all = st.solids.concat(d.grav || d.walker ? st.plats : []);
      for (var k = 0; k < all.length; k++) {
        var s = all[k];
        if (p.x + p.r < s.x1 || p.x - p.r > s.x2) continue;
        var bottom = s.thin ? s.y - 0.3 : s.bottom;
        if (p.y - p.r > s.y || p.y + p.r < bottom) continue;
        if (s.thin && p.vy > 0) continue;
        if (p.vy <= 0 && p.y - p.vy - p.r >= s.y - 0.05) { // 上から当たった
          if (d.walker || d.trap || d.rest) { p.y = s.y + p.r; p.vy = 0; p.ground = true; p.groundPlat = s; if (d.rest) p.vx *= 0.8; continue; }
          if (p.bounce == null) p.bounce = d.bounce || 0;
          if (p.bounce > 0) { p.bounce--; p.y = s.y + p.r; p.vy = Math.abs(p.vy) * 0.75; continue; }
        } else if (p.bounce == null ? d.bounce : p.bounce > 0) {
          if (p.bounce == null) p.bounce = d.bounce; p.bounce--; p.vx = -p.vx; p.x += p.vx * 2; continue;
        }
        if (!d.thru) hitSolid = true;
      }
      if (hitSolid || p.t > p.life || p.y < st.blast.b || Math.abs(p.x) > st.blast.r + 5) { this.kill(i, hitSolid); continue; }
      // 相手の弾を消す
      if (d.block) for (var q = ps.length - 1; q >= 0; q--) {
        var o = ps[q]; if (o === p || o.owner.team === p.owner.team || o.def.block) continue;
        if (Math.abs(o.x - p.x) < p.r + o.r && Math.abs(o.y - p.y) < (d.h || 1) + o.r) { this.kill(q); if (q < i) i--; }
      }
      if (!ps[i] || ps[i] !== p) continue;
      // ファイターに当たる
      if (d.nohit) continue;
      for (var j = 0; j < fs.length; j++) {
        var f = fs[j]; if (f.dead) continue;
        var near = KS.hurtTouch(f, p.x, p.y, p.r);
        if (!near) continue;
        if (f === p.owner || f.team === p.owner.team) { if (d.ownerTouch && p.t > 20 && d.ownerTouch(f, p, this)) { this.kill(i); break; } continue; }
        var r = p.rec.find(function (x) { return x.f === f; });
        if (r && (!d.rh || this.frame - r.fr < d.rh)) continue;
        // はね返し
        if (f.state === 'attack' && f.move.reflect && f.mf >= f.move.reflect[0] && f.mf <= f.move.reflect[1]) {
          p.owner = f; p.vx = -p.vx * 1.25 || f.facing * 0.3; p.vy = Math.abs(p.vy) * 0.3; p.rec = []; p.t = Math.min(p.t, 10); p.facing = -p.facing; p.mul *= 1.25;
          this.emit('sfx', f, 'ding'); break;
        }
        if (f.noHitFrom && f.noHitFrom.by === p.owner && this.frame < f.noHitFrom.until) continue;
        if (d.onTouch && d.onTouch(f, p, this)) { this.kill(i); break; }
        if (r) r.fr = this.frame; else p.rec.push({ f: f, fr: this.frame });
        var before = f.pct, dirX = p.vx ? Math.sign(p.vx) : (f.x > p.x ? 1 : -1);
        var res = f.takeHit(p.hb || (p.hb = Object.assign({ rev: true }, d)), null, p.mul, f.x - dirX);
        if (!res) continue;
        if (res === 'hit') { f.lastHitBy = p.owner; p.owner.dealt += f.pct - before; if (p.owner.onDealHit) p.owner.onDealHit(f, d, res); }
        f.hitlag = Math.max(f.hitlag, 4);
        if (res === 'hit' && p.owner.addMeter) { p.owner.addMeter(d.d * p.mul * C.super.gainDeal); f.addMeter(d.d * p.mul * C.super.gainTake); }
        if (res !== 'counter') this.emit(res === 'hit' ? 'hit' : res, f, { x: p.x, y: p.y, d: d.d * p.mul, kb: f.kbv || 0, fx: d.fx, by: p.owner, proj: 1 });
        p.hits++;
        if (!d.pierce || (d.maxHits && p.hits >= d.maxHits)) { this.kill(i); break; }
      }
    }
    if (this.stepItems) this.stepItems();
  };
  G.kill = function (i, solid) { var p = this.projs[i]; this.projs.splice(i, 1); if (p.def.onDie) p.def.onDie(p, this, solid); this.emit('projdie', p); };
  function nearestFoe(p, fs) { var b = null, bd = 1e9; fs.forEach(function (f) { if (f.dead || f.team === p.owner.team) return; var d = Math.abs(f.x - p.x); if (d < bd) { bd = d; b = f; } }); return b; }

  // ---- アイテム ----
  // kind: 食べ物（bento/sushi/gift/nikuman）は触ると回復。投げ物（meatball/chalk/plate/bike）は A で拾って A で投げる。star は拾うと一発撃てる
  var FOOD = { bento: 1, sushi: 1, gift: 1, nikuman: 1 };
  KS.FOOD = FOOD;
  G.spawnItem = function (kind, x, y, vx, vy) {
    var it = { kind: kind, x: x, y: y, vx: vx || 0, vy: vy || 0, t: 0, id: ++this.projId, r: 0.3, ground: false };
    this.items.push(it); this.emit('item', it); return it;
  };
  G.stepItems = function () {
    var st = this.stage, its = this.items, fs = this.fighters;
    for (var i = its.length - 1; i >= 0; i--) {
      var it = its[i];
      if (it.held) continue;
      it.t++;
      if (!it.ground) { it.vy = Math.max(it.vy - 0.012, -0.25); it.x += it.vx; it.y += it.vy; it.vx *= 0.99; }
      else if (it.plat) { it.x += it.plat.conv || 0; if (it.x < it.plat.x1 || it.x > it.plat.x2) it.ground = false; }
      if (!it.ground && it.vy <= 0) {
        var all = st.solids.concat(st.plats);
        for (var k = 0; k < all.length; k++) { var q = all[k]; if (it.x >= q.x1 && it.x <= q.x2 && it.y - it.r <= q.y && it.y - it.r - it.vy >= q.y - 0.05) { it.y = q.y + it.r; it.vy = 0; it.vx = 0; it.ground = true; it.plat = q; break; } }
      }
      if (it.y < st.blast.b || it.t > 60 * 30) { its.splice(i, 1); continue; }
      if (FOOD[it.kind] && it.t > 10) {
        for (var j = 0; j < fs.length; j++) { var f = fs[j]; if (!f.dead && KS.hurtTouch(f, it.x, it.y, it.r)) { f.eat(it.kind); its.splice(i, 1); break; } }
      }
    }
  };
  G.dropRandomItem = function () {
    var w = C.items.spawn, total = 0, k;
    for (k in w) total += w[k];
    var r = this.rng() * total;
    for (k in w) { r -= w[k]; if (r <= 0) break; }
    var s = this.stage.solids[0];
    this.spawnItem(k, s.x1 + 1 + this.rng() * (s.x2 - s.x1 - 2), s.y + 9, 0, 0);
  };
  G.nearItem = function (f) {
    var best = null, bd = 1.3;
    this.items.forEach(function (it) { if (it.held || FOOD[it.kind]) return; var d = Math.hypot(it.x - f.x, it.y - f.y - 0.4); if (d < bd) { bd = d; best = it; } });
    return best;
  };

  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  KS.emptyInput = function () { return { x: 0, y: 0, a: 0, b: 0, jump: 0, shield: 0, grab: 0, smash: 0, taunt: 0, aP: 0, bP: 0, jumpP: 0, shieldP: 0, grabP: 0, smashP: 0, tauntP: 0, sp: 0, spP: 0, flickX: 0, flickY: 0, flickRecent: null }; };
  KS.Game = Game;
})();
