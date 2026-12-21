// 描画なしで試合を回して壊れていないか確かめる：node tests/sim.test.js
var fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
globalThis.KS = undefined;
// index.html に並んでいる js のうち、描画・画面以外を順に読む
var skip = /render|model|props|outfits|gfx|attackfx|ui\.js|audio|three/;
html.replace(/<script src="([^"?]+)/g, function (_, src) {
  if (skip.test(src)) return;
  vm.runInThisContext(fs.readFileSync(path.join(root, src), 'utf8'), { filename: src });
});
var KS = globalThis.KS;

function runMatch(chars, stage, frames, lv, seed) {
  var g = new KS.Game({ players: chars.map(function (c) { return { char: c, cpu: lv }; }), stage: stage, rules: { stocks: 2 }, seed: seed });
  var ais = chars.map(function () { return new KS.AI(lv); });
  for (var i = 0; i < frames && !g.over; i++) {
    g.step(ais.map(function (a, k) { return a.poll(g.fighters[k], g); }));
    g.events.length = 0;
    g.fighters.forEach(function (f) { assert(isFinite(f.x) && isFinite(f.y) && isFinite(f.pct), f.id + ' の座標がおかしい (' + f.state + ')'); });
    g.fighters.forEach(function (f) { f._same = f.state === 'attack' && f.mf === f._lastMf ? (f._same || 0) + 1 : 0; f._lastMf = f.mf; assert(f._same < 300, f.id + ' が ' + f.moveName + ' のまま止まっている'); });
  }
  return g;
}

var chars = KS.charOrder.length ? KS.charOrder : ["_base"];
var stages = KS.stageOrder;
var ended = 0, total = 0;
for (var i = 0; i < Math.max(chars.length, stages.length) * 2; i++) {
  var a = chars[i % chars.length], b = chars[(i * 7 + 3) % chars.length];
  var g = runMatch([a, b], stages[i % stages.length], 60 * 60 * 4, 9, 1000 + i);
  total++; if (g.over) ended++;
  var lost = g.fighters.reduce(function (s, f) { return s + f.falls; }, 0);
  console.log((g.over ? '決着 ' : '時間切れ ') + a + ' vs ' + b + ' @' + stages[i % stages.length] + '  ' + (g.frame / 60).toFixed(0) + '秒  場外' + lost + '回  ' + g.fighters.map(function (f) { return Math.round(f.pct) + '%'; }).join(' '));
  assert(lost > 0, 'CPUどうしで1回も場外にならない');
}
assert(ended >= total / 2, '決着がつかない試合が多すぎる');
// 4人乱闘（全ステージ）
stages.forEach(function (st, i) {
  var four = [0, 1, 2, 3].map(function (k) { return chars[(i * 4 + k) % chars.length]; });
  var g4 = runMatch(four, st, 60 * 60 * 3, 7, 77 + i);
  console.log('4人 @' + st + ' ' + four.join(',') + '  ' + (g4.frame / 60).toFixed(0) + '秒');
});

// ふっとばしの目安：最大ため横スマッシュがステージ中央から何％で撃墜できるか
function killPct(charId, moveName, charge) {
  for (var p = 0; p <= 300; p += 5) {
    var g = new KS.Game({ players: [{ char: charId }, { char: charId }], stage: 'rooftop' });
    var A = g.fighters[0], B = g.fighters[1];
    A.x = 0; B.x = 1; A.y = B.y = 0; A.grounded = B.grounded = true; A.plat = B.plat = g.stage.solids[0]; A.state = B.state = 'idle'; A.facing = 1; B.pct = p;
    var h = A.def.moves[moveName].hb[0];
    B.takeHit(h, A, charge ? KS.CONFIG.kb.smashChargeMult : 1, A.x);
    var none = KS.emptyInput();
    for (var i = 0; i < 300 && !B.dead && (i < 2 || B.state === 'hitstun'); i++) { B.update(none); g.blast(); }
    if (B.dead) return p;
  }
  return 999;
}
if (KS.chars._base.moves.fsmash) {
  var kp = killPct('_base', 'fsmash', true);
  console.log('最大ため横スマッシュの撃墜％（中央・ずらしなし）：' + kp + '%');
  assert(kp > 60 && kp < 160, '撃墜％が極端');
}

// 超必殺：0％では撃墜しない・だいたい60〜80％台で撃墜する（ふつうのふっとばしの式で）
function superKill(id) {
  for (var p = 0; p <= 200; p += 5) {
    var g = new KS.Game({ players: [{ char: id, meter: 100 }, { char: 'yusuke' }], stage: 'final' });
    var A = g.fighters[0], B = g.fighters[1];
    A.x = -1; B.x = 0.4; B.pct = p; A.facing = 1; B.facing = -1;
    var none = KS.emptyInput(), sp = Object.assign(KS.emptyInput(), { sp: 1, spP: 1 });
    for (var i = 0; i < 30; i++) g.step([none, none]);
    assert(B.stocks === 2 || B.stocks === g.rules.stocks, 'はじめから落ちている');
    var st0 = B.stocks;
    for (i = 0; i < 400; i++) {
      g.step([i === 0 ? sp : none, none]); if (B.stocks < st0 || B.dead) return p;
      if (B.noHitFrom && B.state !== 'hitstun') break; // ふっとびが終わった＝復帰できる（落下は数えない）
    }
    if (i === 400 && A.meter >= 100) throw new Error(id + ' の超必殺が出ない');
  }
  return 999;
}
KS.charOrder.forEach(function (id) {
  if (!KS.chars[id].moves.super) throw new Error(id + ' に超必殺がない');
  var kp = superKill(id);
  console.log('超必殺 ' + id + '（' + KS.chars[id].moves.super.superName + '）撃墜％：' + kp);
  assert(kp >= 45 && kp <= 110, id + ' の超必殺の撃墜％が目安(60〜80％台)から外れた');
});

// A長押しでスマッシュのため：その場＝横スマ、上＋A＝上スマ。ためは約1秒で最大
[[0, 'fsmash'], [1, 'usmash'], [-1, 'dsmash']].forEach(function (c) {
  var g = new KS.Game({ players: [{ char: 'yusuke' }, { char: 'kano' }], stage: 'final' }), A = g.fighters[0], none = KS.emptyInput();
  for (var i = 0; i < 30; i++) g.step([none, none]);
  var mv = null, maxC = 0;
  for (i = 0; i < 90; i++) {
    var inp = Object.assign(KS.emptyInput(), { a: 1, aP: i === 0 ? 1 : 0, y: i === 0 ? 0 : c[0] });
    g.step([inp, none]); if (A.charging) { mv = A.moveName; maxC = A.charge; }
  }
  assert.strictEqual(mv, c[1], 'A長押しで ' + c[1] + ' にならない（' + mv + '）');
  assert(maxC >= 55, 'ためが最大まで行かない ' + maxC);
  console.log('A長押し → ' + mv + ' ため' + maxC + 'F');
});
// 軽く押しただけなら弱攻撃のまま
(function () {
  var g = new KS.Game({ players: [{ char: 'yusuke' }, { char: 'kano' }], stage: 'final' }), A = g.fighters[0], none = KS.emptyInput();
  for (var i = 0; i < 30; i++) g.step([none, none]);
  g.step([Object.assign(KS.emptyInput(), { a: 1, aP: 1 }), none]); g.step([Object.assign(KS.emptyInput(), { a: 1 }), none]);
  for (i = 0; i < 10; i++) g.step([none, none]);
  assert.strictEqual(A.moveName, 'jab', '短く押したのに弱にならない');
})();
// 走り始めてすぐのAでもダッシュ攻撃／走りながら反対に入れるとブレーキ（turn）／床にぶつかる直前のガードで受け身
(function () {
  var none = KS.emptyInput();
  KS.charOrder.forEach(function (id) {
    var g = new KS.Game({ players: [{ char: id }, { char: 'kano' }], stage: 'final' }), A = g.fighters[0];
    for (var i = 0; i < 30; i++) g.step([none, none]);
    g.step([Object.assign(KS.emptyInput(), { x: 1, flickX: 1 }), none]); A.wantDash = 1;
    g.step([Object.assign(KS.emptyInput(), { x: 1 }), none]);
    assert.strictEqual(A.state, 'dash', id + ' がダッシュにならない');
    g.step([Object.assign(KS.emptyInput(), { x: 1, a: 1, aP: 1 }), none]);
    assert.strictEqual(A.moveName, 'dashatk', id + ' 走り始めのAでダッシュ攻撃が出ない（' + A.moveName + '）');
    for (i = 0; i < 80 && A.state === 'attack'; i++) g.step([none, none]);
    assert(i < 80, id + ' のダッシュ攻撃が終わらない');
  });
  var g = new KS.Game({ players: [{ char: 'hoshino' }, { char: 'okada' }], stage: 'final' }), A = g.fighters[0];
  for (var i = 0; i < 30; i++) g.step([none, none]);
  A.setState('dash'); A.vx = 0.12;
  for (i = 0; i < 6; i++) g.step([Object.assign(KS.emptyInput(), { x: 1 }), none]);
  g.step([Object.assign(KS.emptyInput(), { x: -1 }), none]);
  assert.strictEqual(A.state, 'turn', '走りながら反対でブレーキにならない（' + A.state + '）');
  // 重い星野は軽い岡田より止まるまで長くすべる
  function slide(f) { var g2 = new KS.Game({ players: [{ char: f }, { char: 'kano' }], stage: 'final' }), B = g2.fighters[0]; for (var k = 0; k < 30; k++) g2.step([none, none]); B.setState('dash'); B.vx = 0.13; var x0 = B.x; for (k = 0; k < 60; k++) g2.step([none, none]); return B.x - x0; }
  var sh = slide('hoshino'), so = slide('okada');
  assert(sh > so * 1.15, '重さですべり方が変わらない ' + sh.toFixed(2) + ' / ' + so.toFixed(2));
  console.log('すべり（星野／岡田）：' + sh.toFixed(2) + ' / ' + so.toFixed(2));
  // 受け身
  g = new KS.Game({ players: [{ char: 'yusuke' }, { char: 'kano' }], stage: 'final' }); A = g.fighters[0];
  for (i = 0; i < 30; i++) g.step([none, none]);
  A.y = 3; A.grounded = false; A.plat = null; A.setState('hitstun'); A.stun = 60; A.lvy = -0.5; A.vy = 0;
  for (i = 0; i < 40 && A.state === 'hitstun'; i++) g.step([Object.assign(KS.emptyInput(), { shield: 1, shieldP: A.y < 1.2 && A.y > 0.3 ? 1 : 0 }), none]);
  assert.strictEqual(A.state, 'tech', '床の直前のガードで受け身にならない（' + A.state + '）');
  console.log('ダッシュ攻撃・ブレーキ・受け身 OK');
})();
console.log('OK');
