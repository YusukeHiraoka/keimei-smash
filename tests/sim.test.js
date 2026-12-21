// 描画なしで試合を回して壊れていないか確かめる：node tests/sim.test.js
var fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
globalThis.KS = undefined;
// index.html に並んでいる js のうち、描画・画面以外を順に読む
var skip = /render|model|props|ui\.js|audio|three/;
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
console.log('OK');
