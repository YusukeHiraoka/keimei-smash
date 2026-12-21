// 超必殺技。ゲージ（0〜100）がたまると B＋ガード（スマホは超必殺ボタン／パッドは R＋B）で出せる。
// 強さはふつうのふっとばしの式に CONFIG.super.power を掛けるだけ（決め打ちの撃墜はしない）。
// cut: カットインのカメラ { yaw:左右の角度(度), pitch:上下(度), dist:距離 } と技名の色
(function () {
  var H = KS.H;
  // 連続ヒット（弱いふっとばし）＋最後の一撃、の形を作る
  function rush(f0, f1, x, y, r, d) { return H(f0, f1, x, y, r, d, 70, 2, 0, { rh: 6, k: 0, lock: true }); }
  function fin(f, x, y, r, a, o) { return H(f, f + 3, x, y, r, 20, a == null ? 40 : a, 12, 21, Object.assign({ k: 1 }, o)); } // 最後の一撃：ここの数字でだいたい70％前後で撃墜
  // 走りながらの技：数フレームごとに前へ（ステージの端では止まる）
  function dash(f0, f1, v) { var e = []; for (var f = f0; f < f1; f += 3) e.push({ f: f, t: 'vel', vx: v }); return e; }
  function S(name, cut, mv) { return Object.assign({ super: true, superName: name, cut: cut, len: 80, inv: true }, mv); }

  var SUP = {
    satake: S('特上軍艦ラッシュ', { yaw: 35, pitch: 8, dist: 3.4, color: '#ff5a3c' }, {
      pose: 'throw', prop: 'gunkan', len: 76,
      ev: [0, 1, 2, 3, 4].map(function (i) { return { f: 6 + i * 7, t: 'proj', p: { kind: 'gunkan', spd: 0.42, r: 0.5, d: 2, a: 60, b: 3, g: 0, life: 40, ang: (i % 2 ? 6 : -4) }, i: i }; })
        .concat([{ f: 50, t: 'proj', p: { kind: 'gunkan', spd: 0.36, r: 1.0, d: 0, a: 40, b: 0, g: 0, life: 30, big: true, nohit: true } }]),
      hb: [rush(4, 44, 1.2, 1.0, 1.0, 1.5), fin(50, 1.4, 1.0, 1.4)],
    }),
    endo: S('配膳新幹線', { yaw: -40, pitch: 4, dist: 3.6, color: '#4fc3ff' }, {
      pose: 'dashatk', len: 70, voiceStart: 'horakoiyo',
      ev: dash(10, 44, 0.07).concat([{ f: 12, t: 'proj', p: { kind: 'rail', spd: 0.5, r: 0.7, d: 3, a: 50, b: 4, g: 0, life: 40, y: 0.6 } }]),
      hb: [rush(10, 44, 0.9, 0.8, 1.1, 1.5), fin(44, 1.2, 0.9, 1.5, 35)],
    }),
    yuta: S('無限ニートタイム', { yaw: 20, pitch: 25, dist: 3.8, color: '#b388ff' }, {
      pose: 'eat', len: 90,
      ev: [{ f: 4, t: 'area', r: 7, buff: 'slow', n: 240 }, { f: 4, t: 'say', s: 'あと5分…' }],
      hb: [rush(10, 60, 0.4, 0.9, 2.2, 1.2), fin(64, 0.4, 0.9, 2.6, 40)],
    }),
    kano: S('定期テスト3位の採点', { yaw: 50, pitch: -5, dist: 3.2, color: '#ff3b3b' }, {
      pose: 'swing', len: 78,
      ev: [0, 1, 2, 3].map(function (i) { return { f: 6 + i * 9, t: 'proj', p: { kind: 'redslash', spd: 0.4, r: 0.6, d: 2, a: 60, b: 3, g: 0, life: 36, ang: i * 8 - 12 } }; })
        .concat([{ f: 50, t: 'say', s: '0点！' }]),
      hb: [rush(6, 44, 1.2, 1.0, 1.2, 1.5), fin(52, 1.3, 1.0, 1.6, 30)],
    }),
    yusuke: S('全員集合の集団授業', { yaw: -25, pitch: 15, dist: 4.0, color: '#ffd54a' }, {
      pose: 'cast', len: 92,
      ev: [{ f: 4, t: 'say', s: '全員集合！' }].concat([-3, -1.5, 0, 1.5, 3, 4.5].map(function (x, i) { return { f: 10 + i * 6, t: 'proj', p: { kind: 'student', from: 'sky', x: x, spd: 0.4, r: 0.6, d: 3, a: 70, b: 4, g: 0, life: 60 } }; })),
      hb: [rush(14, 60, 1.5, 1.0, 2.2, 1.2), fin(66, 1.0, 1.0, 2.8, 38)],
    }),
    fujita: S('フルスロットル', { yaw: -55, pitch: 2, dist: 3.4, color: '#ff8a00' }, {
      pose: 'ride', prop: 'bike', len: 70,
      ev: dash(8, 42, 0.07).concat([{ f: 8, t: 'sfx', s: 'vroom' }]),
      hb: [rush(8, 42, 0.9, 0.7, 1.1, 1.6), fin(42, 1.1, 0.8, 1.5, 32)],
    }),
    miyazato: S('中華街大爆発', { yaw: 30, pitch: 20, dist: 4.0, color: '#ff2d2d' }, {
      pose: 'throw', len: 84,
      ev: [0, 1, 2].map(function (i) { return { f: 6 + i * 8, t: 'proj', p: { kind: 'nikuman', spd: 0.3, r: 0.5, d: 3, a: 60, b: 3, g: 0, life: 30, ang: 20 - i * 15 } }; })
        .concat([{ f: 50, t: 'sfx', s: 'boom' }]),
      hb: [rush(8, 46, 1.4, 1.0, 1.5, 1.4), fin(52, 0.8, 1.0, 3.0, 40)],
    }),
    komiya: S('5浪目の覚悟', { yaw: -30, pitch: -8, dist: 3.0, color: '#66ff7a' }, {
      pose: 'punch', len: 80,
      ev: [{ f: 2, t: 'say', s: '今年こそ…！' }, { f: 46, t: 'vel', vx: 0.2 }],
      hb: [rush(6, 46, 1.0, 1.0, 1.2, 1.6), fin(50, 1.1, 1.0, 1.5, 40)],
    }),
    okada: S('完全に影が薄い', { yaw: 60, pitch: 10, dist: 3.6, color: '#9e9e9e' }, {
      pose: 'punch', len: 76,
      ev: [{ f: 2, t: 'buff', k: 'invis', n: 40 }, { f: 30, t: 'tp', mode: 'behind', range: 12 }],
      hb: [rush(32, 46, 0.9, 1.0, 1.1, 2), fin(48, 1.0, 1.0, 1.5, 36)],
    }),
    hoshino: S('流星群', { yaw: 15, pitch: 35, dist: 4.4, color: '#fff27a' }, {
      pose: 'cast', len: 96,
      ev: [-4, -2, 0, 2, 4, -3, 3, 1].map(function (x, i) { return { f: 6 + i * 6, t: 'proj', p: { kind: 'bigstar', from: 'sky', x: x, spd: 0.45, r: 0.6, d: 3, a: 70, b: 3, g: 0, life: 60 } }; }),
      hb: [rush(10, 64, 1.0, 1.2, 2.6, 1.2), fin(70, 0.6, 1.2, 3.0, 45)],
    }),
    hirashima: S('学ラン番長の一喝', { yaw: -20, pitch: -12, dist: 3.2, color: '#ffeb3b' }, {
      pose: 'taunt', len: 74,
      ev: [{ f: 10, t: 'say', s: 'コラァ！！' }, { f: 12, t: 'area', r: 6, stun: 30 }, { f: 40, t: 'proj', p: { kind: 'shock', spd: 0.4, r: 0.8, d: 4, a: 50, b: 5, g: 0, life: 30, y: 0.4 } }],
      hb: [rush(14, 36, 0.5, 1.0, 2.0, 1.5), fin(40, 0.6, 1.0, 2.8, 38)],
    }),
    miyata: S('出ていけ！！', { yaw: 40, pitch: -15, dist: 3.0, color: '#ff1744' }, {
      pose: 'push', len: 74,
      ev: [{ f: 6, t: 'say', s: '出ていけ！！' }, { f: 8, t: 'area', r: 8, stun: 24 }],
      hb: [rush(10, 36, 1.3, 1.0, 1.6, 1.6), fin(40, 1.6, 1.0, 2.2, 25)],
    }),
    mukai: S('人質パネル大回転', { yaw: -45, pitch: 12, dist: 3.6, color: '#ffffff' }, {
      pose: 'spin', prop: 'panel', len: 80,
      hb: [rush(6, 50, 0, 1.0, 1.8, 1.5), fin(54, 0, 1.0, 2.4, 38)],
    }),
  };
  for (var id in SUP) {
    // 連続ヒットは最後の一撃の少し前で終わらせる（重なると捕まえ直してしまう）
    var hb = SUP[id].hb, fh = hb.filter(function (h) { return h.k === 1; })[0];
    hb.forEach(function (h) { if (h.lock) { h.f = [h.f[0], Math.min(h.f[1], fh.f[0] - 3)]; h.d = 1; } });
    (SUP[id].ev || []).forEach(function (e) { if (e.t === 'proj' && !e.p.big) { e.p.d = 1; e.p.b = 2; e.p.g = 0; e.p.nohitAfterFin = true; } });
    fh.fin = true;
    if (KS.chars[id]) KS.chars[id].moves.super = SUP[id];
  }
  KS.SUPERS = SUP;
})();
