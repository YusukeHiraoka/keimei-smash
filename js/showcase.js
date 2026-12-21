// ?moves=1 ワザ見本：選んだキャラが全部のワザを順番に自動で出す（画面の上にワザ名）
// ?moves=1&chars=satake で佐竹。相手は動かない練習相手
(function () {
  var NAMES = {
    jab: '弱1', jab2: '弱2', jab3: '弱3', ftilt: '横強', utilt: '上強', dtilt: '下強', dashatk: 'ダッシュ攻撃',
    nair: '空N', fair: '空前', bair: '空後', uair: '空上', dair: '空下',
    fsmash: '横スマッシュ', usmash: '上スマッシュ', dsmash: '下スマッシュ',
    nb: 'NB', sb: '横B', ub: '上B', db: '下B',
    fthrow: '前投げ', bthrow: '後投げ', uthrow: '上投げ', dthrow: '下投げ', super: '超必殺技',
  };
  var ORDER = ['jab', 'jab2', 'jab3', 'ftilt', 'utilt', 'dtilt', 'dashatk', 'nair', 'fair', 'bair', 'uair', 'dair',
    'fsmash', 'usmash', 'dsmash', 'nb', 'sb', 'ub', 'db', 'fthrow', 'bthrow', 'uthrow', 'dthrow', 'super'];

  function Showcase(label) { this.i = -1; this.t = 0; this.label = label; this.phase = 'reset'; KS.showcase = this; }
  KS.Showcase = Showcase;
  Showcase.ORDER = ORDER;
  Showcase.prototype.jump = function (name) { this.i = ORDER.indexOf(name) - 1; this.phase = 'reset'; }; // 確認用：そのワザから
  Showcase.prototype.poll = function (f, g) {
    var inp = KS.emptyInput(), name = ORDER[this.i], t = this.t++;
    var dummy = g.fighters[1];
    if (this.phase === 'reset') {
      // 次のワザ：真ん中に立って、相手を目の前に置く
      this.i = (this.i + 1) % ORDER.length; name = ORDER[this.i];
      if (!f.def.moves[name]) return inp;
      var sx = (g.stage.solids[0].x1 + g.stage.solids[0].x2) / 2 - 1;
      [f, dummy].forEach(function (o, k) {
        if (!o) return;
        o.move = null; o.charging = false; o.setState('idle'); o.lvx = o.lvy = o.vx = o.vy = 0; o.stun = 0; o.hitlag = 0;
        o.x = sx + (k ? (name === 'bair' ? -1.2 : name === 'bthrow' ? 0.9 : 1.2) : 0); o.y = g.stage.solids[0].y; o.grounded = true; o.plat = g.stage.solids[0];
        o.facing = k ? -1 : 1; o.pct = k ? 40 : 0; o.helpless = false; o.jumps = o.st.jumps;
      });
      if (dummy && /throw/.test(name)) dummy.x = sx + 0.8;
      f.meter = name === 'super' ? 100 : 0;
      this.label.textContent = (NAMES[name] || name) + (KS.SPECIAL_NAMES[f.id] && KS.SPECIAL_NAMES[f.id][name] ? '　' + KS.SPECIAL_NAMES[f.id][name] : '') + (name === 'super' ? '　' + (f.def.moves.super.superName || '') : '');
      this.phase = 'go'; this.t = 0; return inp;
    }
    if (!f.def.moves[name]) { this.phase = 'reset'; return inp; }
    var air = /air$/.test(name);
    if (t < 20) return inp; // 一息
    if (name === 'dashatk') {
      if (t < 30) { inp.x = 1; if (t === 20) inp.flickX = 1, f.wantDash = 1; }
      else if (t === 30) { inp.x = 1; inp.a = inp.aP = 1; }
    } else if (air) {
      if (t === 20) inp.jump = inp.jumpP = 1;
      else if (t < 26) inp.jump = 1;
      else if (t === 32) f.startMove(name);
    } else if (/throw/.test(name)) {
      if (t === 20) f.startMove('grab');
      else if (f.state === 'grabbing' && t > 40) { inp.x = name === 'fthrow' ? 1 : name === 'bthrow' ? -1 : 0; inp.y = name === 'uthrow' ? 1 : name === 'dthrow' ? -1 : 0; }
    } else if (name === 'super') {
      if (t === 20) inp.sp = inp.spP = 1;
    } else if (/smash/.test(name)) {
      if (t === 20) f.startMove(name);
      if (t < 55) inp.a = 1; // ためて光らせる
    } else if (/^(nb|sb|ub|db)$/.test(name)) {
      if (t === 20) f.startMove(name);
      if (t < 50) inp.b = 1;
    } else if (/^jab[23]$/.test(name)) {
      if (t === 20) f.startMove(name);
    } else if (t === 20) f.startMove(name);
    var busy = f.state === 'attack' || f.state === 'grabbing' || f.state === 'land' || !f.grounded || f.state === 'jumpsquat' || f.state === 'dash' || g.cutin;
    if (t > 45 && !busy) this.phase = 'reset';
    if (t > 400) this.phase = 'reset';
    if (dummy) { dummy.pct = Math.min(dummy.pct, 60); dummy.stocks = 99; }
    f.stocks = 99;
    return inp;
  };
})();
