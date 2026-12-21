// CPU：レベル1〜9。反応の速さ・ガード・ワザ選びがレベルで変わる
(function () {
  function AI(level) { this.lv = level < 0 ? 0 : level || 3; this.ctrl = new KS.Input.Controller([]); this.wait = 0; this.hold = {}; this.plan = null; this.planT = 0; }

  AI.prototype.poll = function (f, g) {
    var r = { x: 0, y: 0, a: 0, b: 0, jump: 0, shield: 0, grab: 0, smash: 0, taunt: 0, cx: 0, cy: 0, digital: false };
    if (f.dead || this.lv === 0) return this.ctrl.frame(r); // レベル0＝動かない練習相手
    var lv = this.lv, st = g.stage, edgeL = st.solids[0].x1, edgeR = st.solids[0].x2;
    st.solids.forEach(function (s) { edgeL = Math.min(edgeL, s.x1); edgeR = Math.max(edgeR, s.x2); });
    var t = this.target(f, g);
    var onStage = f.x > edgeL - 0.2 && f.x < edgeR + 0.2 && f.y > -0.5;

    // ---- 復帰 ----
    if (!f.grounded && !onStage && f.state !== 'hitstun' && f.state !== 'ledge' && f.state !== 'respawn') return this.recover(f, g, r, edgeL, edgeR);
    if (f.state === 'ledge') { if (f.sf > 12 + (9 - lv) * 4) { var k = g.rng(); if (k < 0.4) r.jump = 1; else if (k < 0.7) r.x = -f.ledge.side; else r.a = 1; } return this.out(r); }
    if (f.state === 'respawn') { if (f.sf > 40) r.x = t ? Math.sign(t.x - f.x) || 1 : 1; return this.out(r); }
    if (f.state === 'grabbing') { var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]], d = dirs[(g.rng() * 4) | 0]; if (f.sf > 10) { r.x = d[0] * f.facing; r.y = d[1]; } return this.out(r); }
    if (f.state === 'grabbed' || f.state === 'dizzy') { if (g.frame % 4 < 2) r.x = 1; return this.out(r); }
    if (f.state === 'hitstun') { r.x = f.x < 0 ? 1 : -1; r.y = 0.6; return this.out(r); } // ずらし
    if (!t) return this.out(r);
    // 超必殺：ゲージがまんタンで相手が近いとき
    if (f.canSuper && f.canSuper() && f.grounded && f.canAct() && Math.abs(t.x - f.x) < 2.2 && Math.abs(t.y - f.y) < 1.5 && !this.ctrl.prev.sp) { f.facing = Math.sign(t.x - f.x) || f.facing; r.sp = 1; return this.out(r); }

    // 反応の遅れ：レベルが低いほど判断がゆっくり
    if (this.wait-- > 0 && this.plan) { this.plan.cont(r); return this.out(r, true); }
    this.wait = Math.max(0, (9 - lv) * 2 + ((g.rng() * 6) | 0));

    var dx = t.x - f.x, dy = t.y - f.y, adx = Math.abs(dx), face = Math.sign(dx) || 1;
    var threat = t.state === 'attack' && adx < 2.6 && Math.abs(dy) < 2;
    var projNear = g.projs && g.projs.some(function (p) { return p.owner !== f && Math.abs(p.x - f.x) < 2.5 && Math.abs(p.y - f.y - 0.8) < 1.5; });
    // ガード・回避
    if ((threat || projNear) && f.grounded && g.rng() < lv * 0.07) {
      var roll = g.rng() < 0.25;
      this.plan = { cont: function (q) { q.shield = 1; } };
      r.shield = 1; if (roll) r.x = -face;
      this.wait = 8 + ((g.rng() * 10) | 0); return this.out(r);
    }
    // 端から落ちないように
    var nearEdge = (f.x < edgeL + 1.2 && dx < 0) || (f.x > edgeR - 1.2 && dx > 0);
    var range = 1.3 + (f.size - 1);
    if (adx < range && Math.abs(dy) < 1.6) {
      // 近い：攻撃
      r.x = face * 0.25; // 向きだけ合わせる
      var pick = g.rng(), kill = t.pct > 90;
      if (f.grounded) {
        if (pick < 0.12 * (lv / 5)) { r.grab = 1; }
        else if (kill && pick < 0.45) { r.smash = 1; r.x = face; this.plan = { cont: function (q) { q.smash = 1; } }; this.wait = 10 + ((g.rng() * 30) | 0); }
        else if (pick < 0.55) r.a = 1;
        else if (pick < 0.7) { r.a = 1; r.x = face; }
        else if (pick < 0.8) { r.a = 1; r.y = dy > 0.8 ? 1 : -1; r.x = 0; }
        else if (pick < 0.9) { r.b = 1; r.x = g.rng() < 0.5 ? face : 0; r.y = g.rng() < 0.3 ? -1 : 0; if (r.y) r.x = 0; }
        else { r.jump = 1; }
      } else {
        r.a = 1; r.x = Math.abs(dy) > 0.8 ? 0 : face; r.y = dy > 0.8 ? 1 : dy < -0.8 ? -1 : 0;
      }
      this.plan = this.plan && this.plan.cont && r.smash ? this.plan : { cont: function () {} };
      return this.out(r);
    }
    // 遠い：近づく・飛び道具
    if (adx > 5 && f.grounded && g.rng() < 0.12) { r.b = 1; r.x = 0; this.plan = { cont: function () {} }; return this.out(r); }
    if (!nearEdge || t.grounded) r.x = face;
    if (adx > 3 && f.grounded && f.state !== 'dash') this.wantDash = true;
    if (dy > 1.5 && f.grounded && g.rng() < 0.3) r.jump = 1;
    if (!f.grounded && dy > 1 && f.jumps > 0 && f.vy < 0 && g.rng() < 0.2) r.jump = 1;
    if (f.plat && f.plat.thin && dy < -1 && g.rng() < 0.3) { r.y = -1; }
    var fx = r.x;
    this.plan = { cont: function (q) { q.x = fx; } };
    var o = this.out(r);
    if (this.wantDash && f.state !== 'dash') { o.flickX = face; this.wantDash = false; }
    return o;
  };

  AI.prototype.recover = function (f, g, r, edgeL, edgeR) {
    var side = f.x < 0 ? -1 : 1, ex = side < 0 ? edgeL : edgeR, ledgeY = g.stage.solids[0].y;
    // ステージより低いときは真下にもぐらないようにガケの外側をねらう
    var aimX = f.y < ledgeY - 0.3 ? ex + side * 0.4 : ex - side * 1.5;
    r.x = Math.abs(aimX - f.x) < 0.2 ? 0 : Math.sign(aimX - f.x);
    var below = f.y < ledgeY - 0.3, far = Math.abs(f.x - ex);
    if (f.helpless) return this.out(r);
    if (f.vy <= 0.02 && (below || far > 3)) {
      if (f.jumps > 0 && (f.y < ledgeY + 1.5)) r.jump = 1;
      else if (f.jumps <= 0 && f.y < ledgeY + 0.5 && !(f.usedOnce && f.usedOnce.ub)) { r.b = 1; r.y = 1; r.x = Math.abs(f.x - ex) > 1 ? -side * 0.4 : 0; }
      else if (f.jumps <= 0 && f.def.moves.sb && far > 2.5 && f.y > ledgeY - 1 && !(f.usedOnce && f.usedOnce.sb)) { r.b = 1; r.x = -side; r.y = 0; }
    }
    this.plan = null;
    return this.out(r);
  };

  AI.prototype.target = function (f, g) {
    var best = null, bd = 1e9;
    g.fighters.forEach(function (o) {
      if (o === f || o.dead || o.team === f.team || o.stocks <= 0) return;
      if (o.buffs.invis && Math.abs(o.x - f.x) > 1.5) return; // 存在感ゼロ：見失う
      var d = Math.abs(o.x - f.x) + Math.abs(o.y - f.y) * 0.5; if (d < bd) { bd = d; best = o; }
    });
    return best;
  };

  AI.prototype.out = function (r, keep) {
    // ため以外は押しっぱなしにしない（毎回「押した瞬間」になるように、前のフレームで押していたら一度離す）
    var p = this.ctrl.prev;
    if (!keep) ['a', 'b', 'jump', 'grab', 'smash', 'sp'].forEach(function (k) { if (p[k]) r[k] = 0; });
    return this.ctrl.frame(r);
  };

  KS.AI = AI;
})();
