// 星野：大食い・天文学部。食べ物を取るほど大きく重くなる
(function () {
  var H = KS.H, M = KS.M;
  KS.defineChar({
    id: 'hoshino', name: '星野', face: 'assets/faces/hoshino.webp', title: '大食いの天文学部',
    stats: { weight: 130, walk: 0.065, dash: 0.125, jump: 0.28, gravity: 0.018, fall: 0.25, ffall: 0.36 },
    look: { outfit: 'hoodie', belly: 1.3, extras: ['stars'],
      colors: [{ top: 0x1a2a5a, bottom: 0x2b2b2b }, { top: 0x4a2a6a, bottom: 0x222222 }, { top: 0x111318, bottom: 0x2b2b2b }, { top: 0x1f5a5a, bottom: 0x1f2a2a }] },
    lines: { select: 'いただきます！', win: 'ごちそうさまでした！' },
    // 特性：食べるたびに大きく・重く・遅くなる（復活でもとに戻る）
    grow: { size: 0.08, max: 1.6, weight: 8, speed: 0.96 },
    onEat: function (f) {
      var gr = f.def.grow; if (f.size >= gr.max) return;
      f.size = Math.min(gr.max, f.size + gr.size); f.st.weight += gr.weight;
      f.st.walk *= gr.speed; f.st.dash *= gr.speed; f.st.air *= gr.speed;
    },
    moves: {
      // B：流れ星（ためると大きな流れ星が斜めに落ちてくる）
      nb: { len: 34, pose: 'taunt', charge: { at: 10, max: 60, btn: 'b', mult: 1.6 },
        ev: [{ f: 11, t: 'proj', p: { kind: 'bigstar', from: 'sky', x: 1.5, spd: 0.3, svx: 0.15, life: 120, r: 0.5, d: 9, a: 50, b: 6, g: 8, thru: true, scaleCharge: true } }] },
      // 横B：星座ラッシュ
      sb: { len: 50, pose: 'punch', once: true, grav: 0.4, hb: [H(8, 30, 1.0, 1.0, 0.7, 1.5, 60, 3, 1, { rh: 5 }), H(32, 35, 1.2, 1.0, 0.8, 6, 40, 8, 9, { k: 1 })] },
      // 上B：彗星ジャンプ
      ub: { len: 44, pose: 'rise', once: true, helpless: true, ledgeOk: true, keepVel: true, ev: [{ f: 4, t: 'vel', vy: 0.5, vx: 0.1 }], hb: [H(4, 18, 0.2, 1.0, 0.8, 9, 80, 7, 7)] },
      // 下B：大食い（目の前の相手を食べてはき出す。つかみ判定）
      db: { len: 40, pose: 'eat', airGrab: true, cmdThrow: 'eatthrow', hb: [H(6, 9, 0.8, 0.9, 0.6, 0, 0, 0, 0, { grab: true })] },
      eatthrow: { len: 50, pose: 'eat', ev: [{ f: 2, t: 'say', s: 'いただきます！' }, { f: 10, t: 'heal', n: 3 }, { f: 30, t: 'release' }], thr: { d: 10, a: 30, b: 9, g: 10 } },
    },
  });
})();
