// ファイター：1人分の動き・状態・ワザの実行（描画とは切り離してある）
(function () {
  var C = KS.CONFIG;
  var BODY_W = 0.35; // 体の半分の幅

  function Fighter(game, slot, charId, opts) {
    this.game = game; this.slot = slot; this.id = charId;
    this.def = KS.chars[charId];
    this.st = Object.assign({}, this.def.stats);
    this.cpu = opts.cpu || 0; this.team = slot;
    this.stocks = game.rules.mode === 'stock' ? game.rules.stocks : Infinity;
    this.score = 0; this.dealt = 0; this.kos = 0; this.falls = 0; this.lastHitBy = null;
    this.size = this.st.size;
    this.spawn(game.stage.spawns[slot % game.stage.spawns.length], false);
  }
  var P = Fighter.prototype;

  P.spawn = function (sp, respawn) {
    this.x = sp[0]; this.y = sp[1]; this.vx = 0; this.vy = 0; this.lvx = 0; this.lvy = 0;
    this.facing = sp[0] > 0 ? -1 : 1;
    this.pct = 0; this.state = 'air'; this.sf = 0; this.grounded = false; this.plat = null;
    this.jumps = this.st.jumps; this.move = null; this.mf = 0; this.hitlag = 0; this.stun = 0;
    this.inv = 0; this.fastfall = false; this.dropT = 0; this.airDodged = false; this.helpless = false;
    this.shieldHp = C.shield.hp; this.charge = 0; this.ledge = null; this.ledgeWait = 0; this.armor = 0;
    this.buffs = {}; this.dead = false; this.prevX = this.x; this.prevY = this.y;
    if (respawn) {
      this.state = 'respawn'; this.sf = 0; this.inv = C.respawn.inv;
      this.x = 0; this.y = this.game.stage.respawnY; this.grounded = true;
    }
    this.lastDir = 0; this.tapT = 99;
  };

  P.h = function () { return 1.7 * this.size; };
  P.w = function () { return BODY_W * Math.sqrt(this.size); };
  P.weight = function () { return this.st.weight; };
  P.speedMul = function () { return this.buffs.slow ? 0.45 : 1; };

  P.setState = function (s) { this.state = s; this.sf = 0; };

  P.canAct = function () {
    return ['idle', 'walk', 'dash', 'crouch', 'air', 'land0'].indexOf(this.state) >= 0;
  };

  // ---- 1フレーム進める ----
  P.update = function (inp) {
    if (this.dead) { this.sf++; if (this.sf > C.respawn.wait && this.stocks > 0) this.spawn([0, 0], true); return; }
    this.inp = inp;
    if (this.hitlag > 0) { this.hitlag--; this.shake = this.hitlag; return; }
    this.shake = 0;
    var sm = this.speedMul();
    if (sm < 1 && (this.game.frame % 2)) { this.tickBuffs(); return; } // スローは半分のフレームだけ動く
    this.prevX = this.x; this.prevY = this.y;
    if (this.inv > 0) this.inv--;
    if (this.ledgeWait > 0) this.ledgeWait--;
    if (this.dropT > 0) this.dropT--;
    this.tickBuffs();
    this.sf++;
    this.think(inp);
    this.physics();
  };

  P.tickBuffs = function () {
    for (var k in this.buffs) { if (--this.buffs[k] <= 0) delete this.buffs[k]; }
    if (this.buffs.burn && this.game.frame % 20 === 0) this.pct += 1;
  };

  // ---- 入力から次の状態を決める ----
  P.think = function (inp) {
    var s = this.state, st = this.st;
    // キーボード2回押しダッシュ／スティックはじきダッシュ
    if (inp.flickX) this.wantDash = inp.flickX;
    var dir = inp.x > 0.3 ? 1 : inp.x < -0.3 ? -1 : 0;
    if (dir && dir !== this.lastDir) { if (this.tapT < C.doubleTapFrames && this.tapDir === dir && inp.digital) this.wantDash = dir; this.tapT = 0; this.tapDir = dir; }
    this.tapT++; this.lastDir = dir;

    switch (s) {
      case 'respawn':
        this.vx = this.vy = 0;
        if (this.sf > C.respawn.platMax || Math.abs(inp.x) > 0.5 || inp.jumpP || inp.aP || inp.bP || inp.y < -0.5) {
          this.setState('air'); this.grounded = false; this.inv = Math.max(this.inv, 60);
          if (inp.jumpP) this.jump(false);
        }
        return;
      case 'idle': case 'walk': case 'dash': case 'crouch': case 'land0':
        if (this.groundActions(inp, dir)) return;
        this.groundMove(inp, dir);
        return;
      case 'jumpsquat':
        if (this.sf >= C.jumpSquat) this.jump(!inp.jump);
        return;
      case 'air':
        this.airActions(inp, dir);
        return;
      case 'land':
        this.vx *= 0.8;
        if (this.sf >= this.landLag) this.setState('idle');
        return;
      case 'attack':
        this.runMove(inp);
        return;
      case 'hitstun':
        if (this.sf >= this.stun) { this.setState(this.grounded ? 'idle' : 'air'); }
        else if (this.grounded && this.sf > 3 && this.lvy <= 0 && this.stun > C.kb.tumble) { this.setState('land'); this.landLag = 14; this.lvx *= 0.3; }
        return;
      default:
        if (this.stateHook && this.stateHook(inp, dir)) return;
    }
  };

  P.groundActions = function (inp, dir) {
    if (inp.jumpP) { this.setState('jumpsquat'); return true; }
    if (this.tryAttack(inp, dir, true)) return true;
    if (this.extraGround && this.extraGround(inp, dir)) return true;
    if (inp.tauntP && this.def.moves.taunt) { this.startMove('taunt'); return true; }
    // すり抜け床から降りる
    if (inp.flickY < 0 && this.plat && this.plat.thin) { this.grounded = false; this.plat = null; this.dropT = 12; this.setState('air'); return true; }
    return false;
  };

  P.groundMove = function (inp, dir) {
    var st = this.st, sm = this.size > 1 ? 1 / Math.sqrt(this.size) : 1;
    if (inp.y < -0.6 && Math.abs(inp.x) < 0.5) { if (this.state !== 'crouch') this.setState('crouch'); this.vx *= 0.7; return; }
    if (this.wantDash && dir === this.wantDash && this.state !== 'dash') { this.facing = dir; this.setState('dash'); this.vx = dir * st.dash * 0.8 * sm; }
    this.wantDash = 0;
    if (this.state === 'dash') {
      if (!dir) { this.setState('idle'); }
      else if (dir !== this.facing && this.sf > 4) { this.facing = dir; this.vx *= -0.3; this.sf = 0; }
      else { this.vx += (dir * st.dash * sm - this.vx) * 0.3; return; }
    }
    if (dir) {
      this.facing = dir;
      var target = dir * st.walk * Math.min(1, Math.abs(inp.x) * 1.4) * sm;
      this.vx += Math.max(-0.02, Math.min(0.02, target - this.vx));
      if (this.state !== 'walk') this.setState('walk');
    } else {
      this.vx = approach(this.vx, 0, st.friction * 2);
      if (this.state !== 'idle') this.setState('idle');
    }
  };

  P.airActions = function (inp, dir) {
    var st = this.st;
    if (this.tryAttack(inp, dir, false)) return;
    if (this.extraAir && this.extraAir(inp, dir)) return;
    if (inp.jumpP && this.jumps > 0 && !this.helpless) { this.jump(false, true); return; }
    this.airDrift(inp);
    if (inp.flickY < 0 && this.vy < 0.05 && !this.helpless) this.fastfall = true;
  };

  P.airDrift = function (inp) {
    var st = this.st, max = st.air * (this.helpless ? 0.7 : 1);
    if (Math.abs(inp.x) > 0.2) this.vx = approach(this.vx, inp.x * max, st.airAccel);
    else this.vx = approach(this.vx, 0, st.airAccel * 0.4);
  };

  P.jump = function (short, dbl) {
    var st = this.st;
    if (dbl) { this.jumps--; this.vy = st.djump; this.vx = this.inp.x * st.air; this.game.emit('djump', this); }
    else { this.vy = short ? st.shortHop : st.jump; this.jumps = st.jumps - 1; this.game.emit('jump', this); }
    this.grounded = false; this.plat = null; this.fastfall = false;
    this.setState('air');
  };

  // ---- ワザ ----
  P.pickMove = function (inp, dir, ground) {
    var M = this.def.moves, up = inp.y > 0.5 && inp.y > Math.abs(inp.x), down = inp.y < -0.5 && -inp.y > Math.abs(inp.x);
    var side = !up && !down && dir !== 0;
    var flick = inp.flickRecent; // 直前にはじいた向き {x,y}
    if (inp.bP) {
      if (up) return 'ub'; if (down) return 'db';
      if (side) { this.facing = dir; return 'sb'; }
      return 'nb';
    }
    if (inp.grabP || (inp.aP && inp.shield)) {
      if (ground) return this.state === 'dash' ? 'dashgrab' : 'grab';
      if (this.def.moves.zair) return 'zair';
      return null;
    }
    var smash = inp.smashP || (inp.aP && flick);
    if (inp.aP || inp.smashP) {
      if (!ground) {
        if (up) return 'uair'; if (down) return 'dair';
        if (dir) return dir === this.facing ? 'fair' : 'bair';
        return 'nair';
      }
      if (smash) {
        var fx = flick ? flick.x : dir, fy = flick ? flick.y : (up ? 1 : down ? -1 : 0);
        if (fy > 0) return 'usmash'; if (fy < 0) return 'dsmash';
        if (fx) this.facing = fx;
        return 'fsmash';
      }
      if (this.state === 'dash') return 'dashatk';
      if (up) return 'utilt'; if (down || this.state === 'crouch') return 'dtilt';
      if (side) { this.facing = dir; return 'ftilt'; }
      return 'jab';
    }
    return null;
  };

  P.tryAttack = function (inp, dir, ground) {
    if (!(inp.aP || inp.bP || inp.grabP || inp.smashP)) return false;
    var name = this.pickMove(inp, dir, ground);
    if (name === 'dashgrab' && !this.def.moves.dashgrab) name = 'grab';
    if (!name || !this.def.moves[name]) name = ground && (inp.aP || inp.smashP) ? 'jab' : null;
    if (!name || !this.def.moves[name]) return false;
    if (this.helpless && !ground) return false;
    var mv = this.def.moves[name];
    if (mv.once && this.usedOnce && this.usedOnce[name]) return false; // 空中で1回だけ（上必殺など）
    if (mv.cool && this.cool && this.cool[name] > this.game.frame) return false;
    this.startMove(name);
    return true;
  };

  P.startMove = function (name) {
    var mv = this.def.moves[name];
    this.move = mv; this.moveName = name; this.mf = 0; this.hitRec = []; this.charge = 0; this.chargeHold = true;
    this.setState('attack');
    if (mv.once && !this.grounded) { this.usedOnce = this.usedOnce || {}; this.usedOnce[name] = true; }
    if (mv.cool) { this.cool = this.cool || {}; this.cool[name] = this.game.frame + mv.cool; }
    if (this.grounded && !mv.keepVel) this.vx *= mv.slide != null ? mv.slide : 0.5;
    this.game.emit('move', this, name);
  };

  // 今のワザを1フレーム進める（ため・イベント・終了）
  P.runMove = function (inp) {
    var mv = this.move;
    if (mv.charge && this.mf === mv.charge.at && this.chargeHold) {
      var held = mv.charge.btn === 'b' ? inp.b : (inp.a || inp.smash);
      if (held && this.charge < (mv.charge.max || C.kb.smashChargeMax)) { this.charge++; this.charging = true; this.groundOrAirFric(); return; }
      this.chargeHold = false; this.charging = false;
    }
    this.mf++;
    var evs = mv.ev;
    if (evs) for (var i = 0; i < evs.length; i++) if (evs[i].f === this.mf) KS.doEvent(this, evs[i]);
    if (mv.tick) mv.tick(this, inp);
    if (mv.drift !== false && !this.grounded) this.airDrift(inp);
    else if (this.grounded && !mv.keepVel) this.groundOrAirFric();
    if (!this.grounded && inp.flickY < 0 && mv.air && this.vy < 0.05) this.fastfall = true;
    // 連打でつながる（弱攻撃など）
    if (mv.next && inp.aP && this.mf >= mv.nextWin[0] && this.mf <= mv.nextWin[1]) { this.startMove(mv.next); return; }
    if (mv.rapid && inp.a && this.mf >= mv.rapid[1]) { this.mf = mv.rapid[0]; this.hitRec = []; }
    if (this.mf >= mv.len) this.endMove();
  };

  P.groundOrAirFric = function () {
    if (this.grounded) this.vx = approach(this.vx, 0, this.st.friction);
  };

  P.endMove = function () {
    var mv = this.move;
    this.move = null; this.charging = false;
    if (mv && mv.end) mv.end(this);
    if (mv && mv.helpless && !this.grounded) { this.helpless = true; this.setState('air'); return; }
    if (this.state === 'attack') this.setState(this.grounded ? 'idle' : 'air');
  };

  P.chargeMul = function () {
    var mv = this.move; if (!mv || !mv.charge) return 1;
    var max = mv.charge.max || C.kb.smashChargeMax, mul = mv.charge.mult || C.kb.smashChargeMult;
    return 1 + (mul - 1) * this.charge / max;
  };

  // 今アクティブな攻撃判定（ワールド座標）
  P.activeHitboxes = function () {
    var mv = this.move, out = [];
    if (!mv || !mv.hb || this.state !== 'attack' || this.charging) return out;
    for (var i = 0; i < mv.hb.length; i++) {
      var h = mv.hb[i];
      if (this.mf >= h.f[0] && this.mf <= h.f[1]) out.push({ h: h, x: this.x + h.x * this.facing * this.size, y: this.y + h.y * this.size, r: h.r * this.size });
    }
    return out;
  };

  // ---- 物理 ----
  P.physics = function () {
    var st = this.st, g = this.game;
    if (this.state === 'respawn' || this.state === 'ledge' || this.frozen) return;
    var grav = st.gravity, maxFall = this.fastfall ? st.ffall : st.fall;
    if (this.move && this.move.grav != null) grav *= this.move.grav;
    if (this.state === 'hitstun') maxFall = st.fall * 1.2;
    if (!this.grounded) {
      if (this.fastfall && this.vy < 0) this.vy = -st.ffall;
      else this.vy = Math.max(this.vy - grav, -maxFall);
    }
    this.lvx *= C.kb.decay; this.lvy *= C.kb.decay;
    if (Math.abs(this.lvx) < 0.002) this.lvx = 0; if (Math.abs(this.lvy) < 0.002) this.lvy = 0;
    var conv = this.grounded && this.plat && this.plat.conv ? this.plat.conv : 0;
    var nx = this.x + this.vx + this.lvx + conv, ny = this.y + this.vy + this.lvy;
    this.collide(nx, ny);
  };

  P.collide = function (nx, ny) {
    var stage = this.game.stage, w = this.w(), h = this.h(), ox = this.x, oy = this.y;
    var wasGround = this.grounded;
    // 床にいるとき：床の端から外れたら落ちる
    if (this.grounded && this.plat) {
      var p = this.plat;
      var top = KS.platTop(p, nx);
      if (nx < p.x1 - 0.05 || nx > p.x2 + 0.05 || this.vy + this.lvy > 0.001) {
        this.grounded = false; this.plat = null;
        if (this.state === 'idle' || this.state === 'walk' || this.state === 'dash' || this.state === 'crouch') this.setState('air');
        if (this.state === 'air' && this.vy <= 0) this.jumps = Math.min(this.jumps, this.st.jumps - 1);
      } else ny = top;
    }
    // 横の壁（ソリッドの側面）
    for (var i = 0; i < stage.solids.length; i++) {
      var s = stage.solids[i];
      if (ny + h > s.bottom && ny < s.y - 0.05) {
        if (ox + w <= s.x1 + 0.01 && nx + w > s.x1) { nx = s.x1 - w; this.hitWall(-1); }
        else if (ox - w >= s.x2 - 0.01 && nx - w < s.x2) { nx = s.x2 + w; this.hitWall(1); }
      }
      // 天井
      if (nx + w > s.x1 && nx - w < s.x2 && oy + h <= s.bottom + 0.01 && ny + h > s.bottom) { ny = s.bottom - h; if (this.vy > 0) this.vy = 0; if (this.lvy > 0) this.lvy = -this.lvy * 0.5; }
    }
    // 着地
    if (!this.grounded && this.vy + this.lvy <= 0) {
      var all = stage.solids.concat(stage.plats);
      for (var j = 0; j < all.length; j++) {
        var q = all[j];
        // すり抜け床：降りている途中・下を押しっぱなしならすり抜ける
        if (q.thin && (this.dropT > 0 || (this.inp && this.inp.y < -0.6 && this.state !== 'hitstun'))) continue;
        if (nx < q.x1 || nx > q.x2) continue;
        var t = KS.platTop(q, nx), t0 = KS.platTop(q, ox);
        if (oy >= t0 - 0.02 && ny <= t) { ny = t; this.land(q); break; }
      }
    }
    this.x = nx; this.y = ny;
  };

  P.hitWall = function (side) {
    if (this.state === 'hitstun' && Math.abs(this.lvx) > 0.25) { this.lvx = -this.lvx * 0.6; this.game.emit('techwall', this); }
    else { this.vx = 0; this.lvx = 0; }
  };

  P.land = function (plat) {
    this.grounded = true; this.plat = plat; this.vy = 0; this.fastfall = false;
    this.jumps = this.st.jumps; this.airDodged = false; this.usedOnce = null;
    var wasHelpless = this.helpless; this.helpless = false;
    if (this.lvy < 0) this.lvy = 0;
    if (this.state === 'attack') {
      var mv = this.move;
      if (mv.air && !mv.landKeep) { this.move = null; this.charging = false; this.setState('land'); this.landLag = mv.land || 8; this.game.emit('land', this); }
      return;
    }
    if (this.state === 'hitstun') {
      if (this.lvy < -0.3 && this.stun > C.kb.tumble) { this.lvy = -this.lvy * 0.4; this.grounded = false; this.plat = null; return; } // 地面でバウンド
      return;
    }
    if (this.landHook && this.landHook()) return;
    this.setState('land'); this.landLag = wasHelpless ? C.helplessLand : C.landLag;
    this.game.emit('land', this);
  };

  // ---- 攻撃を受けた ----
  // 戻り値：'hit' | 'shield' | 'counter' | null
  P.takeHit = function (h, attacker, cmul, hx) {
    if (this.inv > 0 || this.dead || this.state === 'respawn') return null;
    if (this.onHitHook) { var r = this.onHitHook(h, attacker, cmul, hx); if (r) return r; }
    var dmg = h.d * cmul * (this.buffs.mark ? 1.1 : 1);
    if (this.state === 'shield' && this.shieldOk(hx)) {
      this.shieldHp -= dmg * C.shield.dmgMult;
      this.vx = (this.x < hx ? -1 : 1) * Math.min(0.2, 0.02 + dmg * 0.006);
      if (this.shieldHp <= 0) { this.shieldBreak(); return 'break'; }
      this.setState('shieldstun'); this.stun = Math.ceil(dmg * C.shield.stunPerDmg);
      return 'shield';
    }
    this.pct = Math.min(999, this.pct + dmg);
    if (this.armor > 0 && h.d < this.armor) return 'armor';
    var dirSign = h.rev ? (this.x < hx ? -1 : 1) : attacker ? attacker.facing : (this.x < hx ? -1 : 1);
    var w = 2 / (1 + this.weight() / 100);
    var kb = h.set ? h.set : (h.b + h.g * (this.pct / 100) * (0.5 + h.d / 16)) * w * cmul;
    var ang = (h.a == null ? 45 : h.a) * Math.PI / 180;
    // ずらし
    if (this.inp && kb > 8) {
      var perpX = -Math.sin(ang) * dirSign, perpY = Math.cos(ang);
      var d = (this.inp.x * perpX + this.inp.y * perpY);
      ang += d * C.kb.di * Math.PI / 180 * (dirSign > 0 ? 1 : -1);
    }
    var v = kb * C.kb.speed;
    this.lvx = Math.cos(ang) * v * dirSign; this.lvy = Math.sin(ang) * v;
    this.vx = 0; this.vy = 0;
    if (this.lvy > 0.05) { this.grounded = false; this.plat = null; }
    this.move = null; this.charging = false; this.fastfall = false; this.helpless = false;
    this.stun = Math.max(4, Math.round(kb * C.kb.stun * (h.hs || 1)));
    this.setState('hitstun'); this.kbv = kb;
    if (this.grabbedBy) this.releaseGrab();
    if (this.grabbing) this.grabbing.releaseGrab();
    if (this.lvx) this.facing = this.lvx > 0 ? -1 : 1;
    if (h.burn) this.buffs.burn = h.burn;
    if (h.mark) this.buffs.mark = h.mark;
    this.lastHitBy = attacker; this.lastHitT = this.game.frame;
    return 'hit';
  };
  P.shieldOk = function () { return true; };
  P.releaseGrab = function () {};

  P.die = function () {
    this.dead = true; this.sf = 0; this.state = 'dead'; this.move = null;
    if (this.stocks !== Infinity) this.stocks--;
    this.falls++;
    if (this.grabbing) this.grabbing.releaseGrab && this.grabbing.releaseGrab();
  };

  function approach(v, t, a) { return v < t ? Math.min(t, v + a) : Math.max(t, v - a); }
  KS.approach = approach;
  KS.Fighter = Fighter;

  // 斜めの床にも対応できるように高さを関数で取る
  KS.platTop = function (p, x) { return p.y; };

  // ワザのイベント（ev: [{f:フレーム, t:種類, ...}]）
  KS.events = {
    vel: function (f, e) { if (e.vx != null) f.vx = e.vx * f.facing; if (e.vy != null) { f.vy = e.vy; if (e.vy > 0) { f.grounded = false; f.plat = null; } } },
    addvel: function (f, e) { if (e.vx) f.vx += e.vx * f.facing; if (e.vy) f.vy += e.vy; },
    inv: function (f, e) { f.inv = Math.max(f.inv, e.n); },
    heal: function (f, e) { f.pct = Math.max(0, f.pct - e.n); f.game.emit('heal', f); },
    sfx: function (f, e) { f.game.emit('sfx', f, e.s); },
    voice: function (f, e) { f.game.emit('voice', f, e.v); },
    proj: function (f, e) { f.game.spawnProj(f, e.p, e); },
  };
  KS.doEvent = function (f, e) { var fn = KS.events[e.t]; if (fn) fn(f, e); };
})();
