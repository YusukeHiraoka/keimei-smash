// ファイター：1人分の動き・状態・ワザの実行（描画とは切り離してある）
(function () {
  var C = KS.CONFIG;
  var BODY_W = 0.35; // 体の半分の幅
  KS.events = KS.events || {};

  function Fighter(game, slot, charId, opts) {
    this.game = game; this.slot = slot; this.id = charId;
    this.def = KS.chars[charId];
    this.st = Object.assign({}, this.def.stats);
    this.cpu = opts.cpu || 0; this.team = slot; this.color = opts.color || 0; this.gakuran = !!opts.gakuran; this.meter = opts.meter || 0;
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
    this.shieldHp = C.shield.hp; this.charge = 0; this.ledge = null; this.ledgeWait = 0;
    this.buffs = {}; this.dead = false; this.prevX = this.x; this.prevY = this.y;
    if (respawn) {
      this.st = Object.assign({}, this.def.stats); this.size = this.st.size;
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
    if (inp.shieldP) this.techT = this.game.frame; // 受け身の受付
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
    inp = this.inp = this.buffer(inp);
    this.think(inp);
    this.physics();
    if (this.grabbing) this.holdVictim();
    if (this.held) { this.held.x = this.x + this.facing * 0.5; this.held.y = this.y + 1.0; }
    if (this.state === 'air' || this.state === 'attack') this.checkLedge();
  };

  // 入力バッファ：動けない間に押したボタンを少しの間おぼえておき、動けるようになったら出す
  var PKEYS = ['aP', 'bP', 'jumpP', 'grabP', 'smashP', 'shieldP', 'spP'];
  P.buffer = function (inp) {
    var ready = this.canAct() || this.state === 'shield' || this.state === 'ledge' || (this.state === 'attack' && this.move && this.move.next);
    var pressed = PKEYS.some(function (k) { return inp[k]; });
    if (pressed) { this.buf = ready ? null : { inp: inp, t: this.game.frame }; return inp; }
    if (ready && this.buf && this.game.frame - this.buf.t <= 9) {
      var o = Object.assign({}, inp), b = this.buf.inp;
      PKEYS.forEach(function (k) { o[k] = b[k]; }); o.flickRecent = b.flickRecent;
      if (b.smashP || (b.aP && b.flickRecent)) { o.x = b.x; o.y = b.y; }
      this.buf = null; return o;
    }
    return inp;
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
    this.dirPressed = dir && dir !== this.lastDir;
    var down = inp.y < -0.5; this.downPressed = down && !this.lastDown; this.lastDown = down;
    if (this.dirPressed) { if (this.tapT < C.doubleTapFrames && this.tapDir === dir && inp.digital) this.wantDash = dir; this.tapT = 0; this.tapDir = dir; }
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
      case 'shield': return this.shieldState(inp, dir);
      case 'shieldstun': if (this.sf >= this.stun) this.setState('shield'); return;
      case 'dizzy': this.vx = approach(this.vx, 0, this.st.friction); if (this.sf >= this.stun) this.setState('idle'); return;
      case 'roll': return this.rollState();
      case 'turn': return this.turnState(inp, dir);
      case 'tech': this.vx = 0; if (this.sf >= C.tech.frames) this.setState('idle'); return;
      case 'spotdodge':
        this.inv = this.sf >= C.spotDodge.inv[0] && this.sf <= C.spotDodge.inv[1] ? 2 : this.inv;
        if (this.sf >= C.spotDodge.frames) this.setState('idle'); return;
      case 'airdodge': return this.airDodgeState(inp);
      case 'grabbing': return this.grabState(inp, dir);
      case 'grabbed': return this.grabbedState(inp);
      case 'ledge': return this.ledgeState(inp, dir);
      case 'ledgeup': return this.ledgeUpState();
      default:
        if (this.stateHook && this.stateHook(inp, dir)) return;
    }
  };

  // ---- ガード・回避 ----
  P.shieldState = function (inp, dir) {
    var S = C.shield;
    this.vx = approach(this.vx, 0, this.st.friction);
    this.shieldHp -= S.drain;
    if (this.shieldHp <= 0) { this.shieldBreak(); return; }
    if ((inp.bP || inp.spP) && this.canSuper()) { this.startMove('super'); return; } // ガード＋B＝超必殺
    if (inp.jumpP) { this.setState('jumpsquat'); return; }
    if (inp.aP || inp.grabP) { this.startMove(this.def.moves.grab ? 'grab' : 'jab'); return; }
    if (inp.flickX || (dir && this.dirPressed)) { this.startRoll(dir || inp.flickX); return; }
    if (inp.flickY < 0 || (inp.y < -0.5 && this.downPressed)) { this.setState('spotdodge'); return; }
    if (!inp.shield) { this.setState('land'); this.landLag = 6; }
  };
  P.shieldBreak = function () {
    this.shieldHp = C.shield.hp * 0.4; this.setState('dizzy'); this.stun = C.shield.breakStun;
    this.vy = 0.28; this.grounded = false; this.plat = null; this.game.emit('break', this);
  };
  P.startRoll = function (d) { this.rollDir = d; this.setState('roll'); };
  P.rollState = function () {
    var R = C.roll, k = this.sf / R.frames;
    this.vx = this.rollDir * (R.dist / R.frames) * 1.6 * (1 - k) ;
    if (this.sf >= R.inv[0] && this.sf <= R.inv[1]) this.inv = Math.max(this.inv, 2);
    if (this.sf >= R.frames) { this.facing = -this.rollDir; this.vx = 0; this.setState('idle'); }
  };
  P.airDodgeState = function (inp) {
    var A = C.airDodge;
    if (this.sf >= A.inv[0] && this.sf <= A.inv[1]) this.inv = Math.max(this.inv, 2);
    if (this.adDir) { this.vx *= 0.9; this.vy *= 0.9; }
    else this.airDrift(inp);
    if (this.sf >= A.frames) this.setState('air');
  };
  P.extraAir = function (inp, dir) {
    if (inp.shieldP && !this.airDodged && !this.helpless) {
      this.airDodged = true; this.setState('airdodge'); this.fastfall = false;
      var m = Math.hypot(inp.x, inp.y);
      if (m > 0.4) { this.adDir = true; this.vx = inp.x / m * C.airDodge.speed; this.vy = inp.y / m * C.airDodge.speed; }
      else { this.adDir = false; this.vy = Math.max(this.vy, 0); }
      return true;
    }
    return false;
  };
  P.extraGround = function (inp, dir) {
    if (inp.shield && !inp.aP && !inp.grabP) { this.setState('shield'); return true; }
    return false;
  };

  // ---- つかみ・投げ ----
  P.grabHit = function (t) {
    if (!this.move || this.grabbing) return; // 同じフレームで2人目はつかまない
    if (t.inv > 0 || t.dead || t.state === 'grabbed' || t.state === 'ledge' || !t.grounded && !this.move.airGrab) return;
    if (this.move && this.move.cmdThrow) { this.grabbing = t; t.grabbedBy = this; t.setState('grabbed'); t.move = null; this.startMove(this.move.cmdThrow); return; }
    this.move = null; this.setState('grabbing'); this.grabbing = t; this.pummelT = 0;
    t.move = null; t.charging = false; t.setState('grabbed'); t.grabbedBy = this; t.vx = t.vy = t.lvx = t.lvy = 0;
    t.escape = C.grab.holdBase + t.pct * C.grab.holdPerPct;
    this.game.emit('sfx', this, 'pop');
  };
  P.holdVictim = function () {
    var t = this.grabbing; if (!t) return;
    t.x = this.x + this.facing * (0.75 * this.size + 0.2); t.y = this.y + (this.grounded ? 0 : 0.2); t.facing = -this.facing;
    t.grounded = this.grounded; t.plat = this.plat;
  };
  P.grabState = function (inp, dir) {
    var t = this.grabbing;
    if (!t || t.state !== 'grabbed') { this.grabbing = null; this.setState('idle'); return; }
    this.vx = 0; this.holdVictim();
    if (this.pummelT > 0) this.pummelT--;
    var up = inp.y > 0.5, down = inp.y < -0.5, side = !up && !down && dir;
    var thr = up ? 'uthrow' : down ? 'dthrow' : side ? (dir === this.facing ? 'fthrow' : 'bthrow') : null;
    if (this.sf > 4 && thr && this.def.moves[thr]) { this.startMove(thr); return; }
    if (inp.aP && this.pummelT <= 0) { t.pct += C.grab.pummelDmg; this.pummelT = C.grab.pummelLag; t.hitlag = 4; this.game.emit('hit', t, { x: t.x, y: t.y + 1, d: 2, kb: 0, by: this }); }
    if (this.sf > 300) this.releaseGrab();
  };
  P.grabbedState = function (inp) {
    var g = this.grabbedBy;
    if (!g || (g.state !== 'grabbing' && g.state !== 'attack')) { this.grabbedBy = null; this.setState(this.grounded ? 'idle' : 'air'); return; }
    if (g.state !== 'grabbing') return; // 投げの途中
    if (inp.aP || inp.bP || inp.jumpP || inp.flickX || inp.flickY || inp.shieldP || this.dirPressed) this.escape -= 8;
    this.escape--;
    if (this.escape <= 0) g.releaseGrab();
  };
  P.releaseGrab = function () {
    var t = this.grabbing || this, holder = this.grabbing ? this : this.grabbedBy;
    if (!holder) return;
    var v = holder.grabbing;
    holder.grabbing = null; if (holder.state === 'grabbing') holder.setState('idle');
    if (v) { v.grabbedBy = null; if (v.state === 'grabbed') { v.setState(v.grounded ? 'idle' : 'air'); v.lvx = -holder.facing * -0.18; v.inv = Math.max(v.inv, 10); } }
    holder.lvx = -holder.facing * 0.12;
  };
  // 投げ：ワザの throwAt フレームで相手を放す
  KS.events.release = function (f, e) {
    var t = f.grabbing; if (!t) return;
    f.grabbing = null; t.grabbedBy = null;
    var h = f.move.thr, back = f.moveName === 'bthrow' && !f.move.noFlip;
    if (back) { f.facing = -f.facing; t.x = f.x + f.facing * 0.8; }
    t.inv = 0; t.state = 'idle';
    var res = t.takeHit(h, f, 1, f.x);
    f.dealt += h.d; f.game.emit('hit', t, { x: t.x, y: t.y + 1, d: h.d, kb: t.kbv || 0, by: f });
    if (h.out && f.game) t.lvx *= 1.2; // 出ていけ！
  };

  // ---- ガケ ----
  P.checkLedge = function () {
    if (this.grounded || this.ledgeWait > 0 || this.vy + this.lvy > 0.02 && !(this.move && this.move.helpless)) return;
    if (this.state !== 'air' && !(this.state === 'attack' && this.move && (this.move.helpless || this.move.ledgeOk))) return;
    var L = C.ledge, ls = this.game.stage.ledges;
    for (var i = 0; i < ls.length; i++) {
      var l = ls[i];
      if (l.by && l.by.state === 'ledge' && l.by.ledge === l) continue;
      var dx = (this.x - l.x) * l.side;
      if (dx < -0.25 || dx > L.reach) continue;
      if (this.y > l.y - 0.15 || this.y < l.y - L.below - 0.4) continue;
      this.grabLedge(l); return;
    }
  };
  P.grabLedge = function (l) {
    this.move = null; this.charging = false; this.setState('ledge'); this.ledge = l; l.by = this;
    this.x = l.x + l.side * 0.38; this.y = l.y - 1.25 * this.size; this.facing = -l.side;
    this.vx = this.vy = this.lvx = this.lvy = 0; this.fastfall = false; this.helpless = false;
    this.jumps = this.st.jumps; this.airDodged = false; this.usedOnce = null;
    this.ledgeCount = (this.ledgeCount || 0) + 1;
    this.inv = Math.max(this.inv, Math.max(8, C.ledge.inv - (this.ledgeCount - 1) * 10));
    this.game.emit('ledge', this);
  };
  P.ledgeState = function (inp, dir) {
    var l = this.ledge, L = C.ledge;
    if (this.sf < 8) return;
    var toward = dir === -l.side, away = dir === l.side;
    if (this.sf > L.hangMax || inp.y < -0.6 || (away && this.dirPressed)) { this.leaveLedge(); this.ledgeWait = L.regrabWait; return; }
    if (inp.jumpP) { this.leaveLedge(); this.vy = L.jump; this.jumps = this.st.jumps - 1; this.x = l.x - l.side * 0.1; this.game.emit('jump', this); return; }
    if (inp.aP || inp.bP) { this.climbTo = 'ledgeatk'; this.setState('ledgeup'); return; }
    if (inp.shieldP) { this.climbTo = 'roll'; this.setState('ledgeup'); return; }
    if (inp.y > 0.6 || (toward && (this.dirPressed || Math.abs(inp.x) > 0.6))) { this.climbTo = null; this.setState('ledgeup'); }
  };
  P.leaveLedge = function () { if (this.ledge) this.ledge.by = null; this.setState('air'); this.ledge = null; };
  P.ledgeUpState = function () {
    var l = this.ledge, n = 14;
    this.inv = Math.max(this.inv, 2);
    var k = Math.min(1, this.sf / n);
    this.x = l.x + l.side * 0.38 * (1 - k) - l.side * 0.55 * k; this.y = l.y - 1.25 * this.size * (1 - k);
    if (this.sf >= n) {
      l.by = null; this.ledge = null; this.grounded = true; this.plat = l.plat; this.y = l.y; this.vy = 0;
      var to = this.climbTo; this.setState('idle');
      if (to === 'ledgeatk' && this.def.moves.ledgeatk) this.startMove('ledgeatk');
      else if (to === 'roll') this.startRoll(-l.side);
    }
  };

  // アイテム：持っていれば A で投げる、近くにあれば A で拾う
  P.itemAction = function (inp, dir, ground) {
    if (!inp.aP && !inp.smashP) return false;
    if (this.held) { this.throwItem(inp, dir); return true; }
    if (!ground || inp.shield) return false;
    var it = this.game.nearItem(this); if (!it) return false;
    it.held = this; this.held = it; this.startMove('pickup'); return true;
  };
  P.throwItem = function (inp, dir) {
    var it = this.held, I = C.items[it.kind] || {}, g = this.game;
    this.held = null; g.items.splice(g.items.indexOf(it), 1);
    if (dir) this.facing = dir;
    this.startMove('itemthrow');
    if (it.kind === 'star') { g.spawnProj(this, { kind: 'bigstar', from: 'sky', x: 3, spd: 0.3, svx: 0.18, life: 120, r: 0.6, d: I.d, a: I.a, b: I.b, g: I.g, thru: true }, {}); return; }
    var up = inp.y > 0.5, down = inp.y < -0.5;
    g.spawnProj(this, { kind: it.kind, spd: I.spd || 0.4, ang: up ? 80 : down ? -60 : 8, grav: 0.008, life: 90, r: 0.3, d: I.d, a: I.a, b: I.b, g: I.g, x: 0.5, y: 1.1 }, {});
  };
  P.eat = function (kind) {
    var I = C.items[kind] || {}; this.pct = Math.max(0, this.pct - (I.heal || 5));
    this.game.emit('heal', this);
    if (this.def.onEat) this.def.onEat(this, kind);
  };
  P.dropItem = function () { var it = this.held; if (!it) return; this.held = null; it.held = null; it.ground = false; it.vy = 0.15; it.x = this.x; it.y = this.y + 1; };

  P.groundActions = function (inp, dir) {
    if (inp.jumpP) { this.setState('jumpsquat'); return true; }
    if (this.itemAction(inp, dir, true)) return true;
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
    if (this.wantDash && dir === this.wantDash && this.state !== 'dash') { this.facing = dir; this.setState('dash'); this.dashF = this.game.frame; this.vx = dir * Math.max(Math.abs(this.vx), st.dash * 0.45) * sm; this.game.emit('dust', this, 0.6); }
    this.wantDash = 0;
    if (this.state === 'dash') {
      if (!dir) { this.setState('idle'); if (Math.abs(this.vx) > st.dash * 0.6) this.game.emit('dust', this, 0.5); }
      else if (dir !== this.facing && this.sf > 2) { this.setState('turn'); this.turnDir = dir; this.game.emit('dust', this, 1); return; } // ブレーキをかけてから振り向く
      else { this.vx += (dir * st.dash * sm - this.vx) * C.move.dashAccel; return; } // 少しずつ加速
    }
    if (dir) {
      this.facing = dir;
      var target = dir * st.walk * Math.min(1, Math.abs(inp.x) * 1.4) * sm;
      this.vx += Math.max(-0.02, Math.min(0.02, target - this.vx));
      if (this.state !== 'walk') this.setState('walk');
    } else {
      this.vx = approach(this.vx, 0, this.slideFric());
      if (this.state !== 'idle') this.setState('idle');
    }
  };
  // 止まるときのすべり：重いキャラほどすべる
  P.slideFric = function () { return this.st.friction * 2 * Math.pow(100 / this.st.weight, C.move.slideWeight); };
  P.turnState = function (inp, dir) {
    this.vx = approach(this.vx, 0, this.slideFric() * 1.6);
    if (this.sf % 3 === 0) this.game.emit('dust', this, 0.6);
    if (inp.jumpP) { this.facing = this.turnDir; this.setState('jumpsquat'); return; }
    if (this.sf >= C.move.turnFrames || Math.abs(this.vx) < 0.01) {
      this.facing = this.turnDir;
      if (dir === this.turnDir) { this.setState('dash'); this.vx = dir * this.st.dash * 0.4; } else this.setState('idle');
    }
  };

  P.airActions = function (inp, dir) {
    var st = this.st;
    if (this.held && this.itemAction(inp, dir, false)) return;
    if (this.tryAttack(inp, dir, false)) return;
    if (this.extraAir && this.extraAir(inp, dir)) return;
    if (inp.jumpP && this.jumps > 0 && !this.helpless) { this.jump(false, true); return; }
    this.airDrift(inp);
    if (inp.flickY < 0 && this.vy < 0.05 && !this.helpless) this.fastfall = true;
  };

  P.airDrift = function (inp) {
    var st = this.st, max = st.air * (this.helpless ? 0.7 : 1);
    if (Math.abs(inp.x) > 0.2) this.vx = approach(this.vx, inp.x * max, st.airAccel);
    else this.vx = approach(this.vx, 0, st.airAccel * C.move.airDrag); // 空中は慣性が残る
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
    if ((inp.spP || (inp.bP && inp.shield)) && this.canSuper()) return 'super';
    if (inp.spP) return null;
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
    // 走っているとき（走り始め直後も）のAは必ずダッシュ攻撃
    if (ground && inp.aP && !inp.smashP && (this.state === 'dash' || this.game.frame - (this.dashF || -99) <= 8) && M.dashatk) return 'dashatk';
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
    if (!(inp.aP || inp.bP || inp.grabP || inp.smashP || inp.spP)) return false;
    var name = this.pickMove(inp, dir, ground);
    if (name === 'dashgrab' && !this.def.moves.dashgrab) name = 'grab';
    if (!name || !this.def.moves[name]) name = ground && (inp.aP || inp.smashP) ? 'jab' : null;
    if (!name || !this.def.moves[name]) return false;
    if (this.helpless && !ground) return false;
    var mv = this.def.moves[name];
    if (mv.once && this.usedOnce && this.usedOnce[name]) return false; // 空中で1回だけ（上必殺など）
    if (mv.cool && this.cool && this.cool[name] > this.game.frame) return false;
    this.startMove(name);
    // A長押しでスマッシュ：地上の弱・強攻撃はAを押し続けるとスマッシュのために変わる
    this.holdA = ground && inp.aP && !inp.smashP && SMASH_FROM[name];
    return true;
  };
  var SMASH_FROM = { jab: 1, ftilt: 1, utilt: 1, dtilt: 1 };

  P.startMove = function (name) {
    var mv = this.def.moves[name];
    this.move = mv; this.moveName = name; this.moveStartF = this.game.frame; this.mf = 0; this.hitRec = []; this.charge = 0; this.chargeHold = true;
    if (mv.super) { this.meter = 0; this.inv = Math.max(this.inv, mv.len); this.game.startCutin(this, mv); if (mv.voiceStart) this.game.emit('voice', this, mv.voiceStart); }
    this.setState('attack');
    if (mv.once && !this.grounded) { this.usedOnce = this.usedOnce || {}; this.usedOnce[name] = true; }
    if (mv.cool) { this.cool = this.cool || {}; this.cool[name] = this.game.frame + mv.cool; }
    if (this.grounded && !mv.keepVel) this.vx *= mv.slide != null ? mv.slide : 0.5;
    this.game.emit('move', this, name);
  };

  // 今のワザを1フレーム進める（ため・イベント・終了）
  P.runMove = function (inp) {
    var mv = this.move;
    if (this.holdA) {
      if (!inp.a) this.holdA = false;
      else if (this.mf >= C.holdSmash && this.hitRec.length === 0) {
        var sm = inp.y > 0.5 ? 'usmash' : inp.y < -0.5 ? 'dsmash' : 'fsmash';
        if (Math.abs(inp.x) > 0.3 && sm === 'fsmash') this.facing = Math.sign(inp.x);
        this.holdA = false;
        if (this.def.moves[sm]) { this.startMove(sm); this.mf = this.move.charge ? this.move.charge.at : 0; mv = this.move; }
      }
    }
    if (mv.charge && this.mf === mv.charge.at && this.chargeHold) {
      var held = mv.charge.btn === 'b' ? inp.b : (inp.a || inp.smash);
      if (held && this.charge < (mv.charge.max || C.kb.smashChargeMax)) {
        if (++this.charge === 1) this.game.emit('charge', this);
        this.charging = true; this.groundOrAirFric(); return;
      }
      if (this.charging) this.game.emit('chargeEnd', this);
      this.chargeHold = false; this.charging = false;
    }
    this.mf++;
    var evs = mv.ev;
    if (evs) for (var i = 0; i < evs.length; i++) if (evs[i].f === this.mf) KS.doEvent(this, evs[i]);
    if (mv.tick) mv.tick(this, inp);
    if (mv.drift !== false && !this.grounded) this.airDrift(inp);
    else if (this.grounded) this.vx = approach(this.vx, 0, this.st.friction * (mv.keepVel ? 0.35 : 1));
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
    this.move = null; this.charging = false; this.vehicle = null;
    if (mv && mv.end) mv.end(this);
    if (mv && mv.helpless && !this.grounded) { this.helpless = true; this.setState('air'); return; }
    if (this.state === 'attack') this.setState(this.grounded ? 'idle' : 'air');
  };

  P.addMeter = function (n) {
    if (this.game.rules.supers === false || (this.move && this.move.super)) return;
    var was = this.meter; this.meter = Math.min(100, this.meter + n);
    if (was < 100 && this.meter >= 100) this.game.emit('meterFull', this);
  };
  P.canSuper = function () { return this.meter >= 100 && this.game.rules.supers !== false && this.def.moves.super; };
  P.chargeMul = function () {
    var mv = this.move; if (mv && mv.counterHit) return this.counterMul || 1;
    if (mv && mv.super) return C.super.power;
    if (!mv || !mv.charge) return 1;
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
    if (this.state === 'respawn' || this.state === 'ledge' || this.state === 'ledgeup' || this.state === 'grabbed' || this.frozen) return;
    var grav = st.gravity, maxFall = this.fastfall ? st.ffall : st.fall;
    if (this.move && this.move.grav != null) grav *= this.move.grav;
    if (this.state === 'hitstun') maxFall = st.fall * 1.2;
    if (this.state === 'airdodge' && this.adDir && this.sf < C.airDodge.inv[1]) grav = 0;
    this.lastVy = this.vy + this.lvy; this.wasFastfall = this.fastfall;
    if (!this.grounded) {
      if (this.fastfall && this.vy < 0) this.vy = -st.ffall;
      else this.vy = Math.max(this.vy - grav, -maxFall);
    }
    this.lvx *= this.grounded ? 0.8 : C.kb.decay; this.lvy *= C.kb.decay;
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
      // 歩き・ダッシュ・のけぞり（と offEdge のワザ）以外は床の端で止まる
      var canFall = this.state === 'walk' || this.state === 'dash' || this.state === 'hitstun' || this.state === 'air' || (this.state === 'attack' && this.move && (this.move.offEdge || this.move.keepVel || this.move.air));
      if (!canFall && this.vy + this.lvy <= 0.001) { nx = Math.max(p.x1, Math.min(p.x2, nx)); }
      if (nx < p.x1 - 0.05 || nx > p.x2 + 0.05 || this.vy + this.lvy > 0.001) {
        this.grounded = false; this.plat = null;
        if (this.state === 'idle' || this.state === 'walk' || this.state === 'dash' || this.state === 'crouch') this.setState('air');
        this.jumps = Math.min(this.jumps, this.st.jumps - 1);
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
    if (this.state === 'hitstun' && this.techT != null && this.game.frame - this.techT <= C.tech.window) { this.lvx = 0; this.lvy = 0; this.vx = 0; this.vy = 0.12; this.inv = Math.max(this.inv, C.tech.inv); this.setState('air'); this.techT = null; this.game.emit('tech', this); return; } // 壁受け身
    if (this.state === 'hitstun' && Math.abs(this.lvx) > 0.25) { this.lvx = -this.lvx * 0.6; this.game.emit('techwall', this); this.game.emit('bounce', this, Math.abs(this.lvx)); }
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
      var techOk = this.techT != null && this.game.frame - this.techT <= C.tech.window;
      if (techOk && this.stun > 8) { // 受け身：その場で起き上がる／左右に転がる
        this.lvx = this.lvy = 0; this.vx = 0; this.inv = Math.max(this.inv, C.tech.inv); this.techT = null;
        var tx = this.inp ? this.inp.x : 0;
        if (Math.abs(tx) > 0.5) this.startRoll(Math.sign(tx)); else this.setState('tech');
        this.game.emit('tech', this); return;
      }
      if (this.lvy < -0.3 && this.stun > C.kb.tumble) { this.game.emit('bounce', this, -this.lvy); this.lvy = -this.lvy * 0.4; this.grounded = false; this.plat = null; return; } // 地面でバウンド
      return;
    }
    if (this.landHook && this.landHook()) return;
    if (this.state === 'dizzy' || this.state === 'grabbed') return;
    var dodge = this.state === 'airdodge', fv = this.lastVy || 0;
    this.setState('land'); this.landLag = wasHelpless ? C.helplessLand : dodge ? C.airDodge.landLag : C.landLag;
    if (fv < -this.st.fall * 0.9) this.landLag += C.move.hardLand; // 高いところから：少しかがむ
    this.landHard = fv < -this.st.fall * 0.9;
    this.game.emit('land', this);
    if (this.wasFastfall || fv < -this.st.fall * 1.05) this.game.emit('thud', this, Math.min(1.5, -fv * 4)); // 急降下のあとはズシン
  };

  // ---- 攻撃を受けた ----
  // 戻り値：'hit' | 'shield' | 'counter' | null
  P.takeHit = function (h, attacker, cmul, hx) {
    if (this.inv > 0 || this.dead || this.state === 'respawn') return null;
    var mv = this.state === 'attack' ? this.move : null;
    // カウンター：構えている間に攻撃されたら反撃ワザへ
    if (mv && mv.counter && this.mf >= mv.counter.f[0] && this.mf <= mv.counter.f[1]) {
      var c = mv.counter, then = this.def.moves[c.then], base = then.hb[0].d;
      this.counterMul = Math.max(1, h.d * cmul * (c.mult || 1.3) / base);
      this.facing = hx > this.x ? 1 : -1; this.inv = 24;
      if (attacker) attacker.hitlag = 18;
      this.startMove(c.then); this.game.emit('counter', this);
      if (c.voice) this.game.emit('voice', this, c.voice);
      return 'counter';
    }
    // 受け止め：前からの攻撃をダメージなしで止める
    if (mv && mv.block && this.mf >= mv.block[0] && this.mf <= mv.block[1] && (hx - this.x) * this.facing > -0.2) {
      if (attacker && Math.abs(attacker.x - this.x) < 2.5) attacker.lvx = this.facing * 0.2;
      this.game.emit('shield', this); return 'block';
    }
    var dmg = h.d * cmul * (this.buffs.mark ? 1.1 : 1);
    // スーパーアーマー：ダメージだけ受けてのけぞらない
    if (mv && mv.armor && this.mf >= mv.armor[0] && this.mf <= mv.armor[1]) { this.pct = Math.min(999, this.pct + dmg); return 'armor'; }
    if (this.state === 'shield' && this.shieldOk(hx)) {
      this.shieldHp -= dmg * C.shield.dmgMult;
      this.vx = (this.x < hx ? -1 : 1) * Math.min(0.2, 0.02 + dmg * 0.006);
      if (this.shieldHp <= 0) { this.shieldBreak(); return 'break'; }
      this.setState('shieldstun'); this.stun = Math.ceil(dmg * C.shield.stunPerDmg);
      return 'shield';
    }
    this.pct = Math.min(999, this.pct + dmg);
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
    if (this.charging) this.game.emit('chargeEnd', this);
    this.move = null; this.charging = false; this.fastfall = false; this.helpless = false; this.vehicle = null; this.holdA = false;
    this.stun = Math.max(4, Math.round(kb * C.kb.stun * (h.hs || 1)));
    this.setState('hitstun'); this.kbv = kb;
    if (this.grabbedBy) this.releaseGrab();
    if (this.grabbing) this.grabbing.releaseGrab();
    if (this.lvx) this.facing = this.lvx > 0 ? -1 : 1;
    if (h.burn) this.buffs.burn = h.burn;
    if (this.held && kb > 10) this.dropItem();
    if (this.vehicle && this.def.onVehicleHit) this.def.onVehicleHit(this);
    if (h.mark) this.buffs.mark = h.mark;
    this.lastHitBy = attacker; this.lastHitT = this.game.frame;
    return 'hit';
  };
  P.shieldOk = function () { return true; };
  P.releaseGrab = function () {};

  P.die = function () {
    this.dead = true; this.sf = 0; this.state = 'dead'; this.move = null; this.vehicle = null; this.buffs = {};
    if (this.held) { var its = this.game.items; its.splice(its.indexOf(this.held), 1); this.held = null; }
    if (this.ledge) { this.ledge.by = null; this.ledge = null; }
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
  Object.assign(KS.events, {
    vel: function (f, e) { if (e.vx != null) f.vx = e.vx * f.facing; if (e.vy != null) { f.vy = e.vy; if (e.vy > 0) { f.grounded = false; f.plat = null; } } },
    addvel: function (f, e) { if (e.vx) f.vx += e.vx * f.facing; if (e.vy) f.vy += e.vy; },
    inv: function (f, e) { f.inv = Math.max(f.inv, e.n); },
    heal: function (f, e) { f.pct = Math.max(0, f.pct - e.n); f.game.emit('heal', f); },
    sfx: function (f, e) { f.game.emit('sfx', f, e.s); },
    voice: function (f, e) { f.game.emit('voice', f, e.v); },
    proj: function (f, e) { f.game.spawnProj(f, e.p, e); },
    buff: function (f, e) { f.buffs[e.k] = e.n; },
    // 相手の後ろ・上にワープ
    tp: function (f, e) {
      if (e.mode === 'behind') {
        var t = nearestFoe(f); if (!t || Math.abs(t.x - f.x) > (e.range || 8)) { f.x += f.facing * (e.dx || 3); return; }
        f.x = t.x - t.facing * 1.0; f.y = t.y; f.facing = t.facing; f.vx = 0;
      } else {
        f.x += (f.inp.x || 0) * (e.dx || 0); f.y += e.dy || 0; f.vy = 0; f.grounded = false; f.plat = null;
        // ステージの中に入ったら上に出す
        f.game.stage.solids.forEach(function (s) { if (f.x > s.x1 && f.x < s.x2 && f.y < s.y && f.y + f.h() > s.bottom) f.y = s.y + 0.02; });
      }
      f.game.emit('tp', f);
    },
    // まわりの相手に効果（スロー・ひるみ）
    area: function (f, e) {
      f.game.fighters.forEach(function (t) {
        if (t === f || t.dead || t.team === f.team || Math.abs(t.x - f.x) > e.r || Math.abs(t.y - f.y) > e.r) return;
        if (e.onlyAttacking && t.state !== 'attack') return;
        if (e.buff) t.buffs[e.buff] = e.n;
        if (e.stun && t.inv <= 0) { t.move = null; t.charging = false; t.setState('hitstun'); t.stun = e.stun; t.vx = 0; t.kbv = 0; f.game.emit('hit', t, { x: t.x, y: t.y + 1, d: 0, kb: 0, by: f }); }
      });
      f.game.emit('area', f, e);
    },
    say: function (f, e) { f.game.emit('say', f, e.s); },
    item: function (f, e) { f.game.spawnItem(e.kind, f.x + f.facing * (e.dx || 0.8), f.y + (e.dy || 1), f.facing * (e.vx || 0), e.vy || 0); },
  });
  function nearestFoe(f) { var b = null, bd = 1e9; f.game.fighters.forEach(function (t) { if (t === f || t.dead || t.team === f.team) return; var d = Math.abs(t.x - f.x) + Math.abs(t.y - f.y); if (d < bd) { bd = d; b = t; } }); return b; }
  KS.nearestFoe = nearestFoe;
  KS.doEvent = function (f, e) { var fn = KS.events[e.t]; if (fn) fn(f, e); };
})();
