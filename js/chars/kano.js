// 加納：定期テスト最高3位の実力者・塾講師。赤ペンと参考書
(function () {
  var H = KS.H, M = KS.M;
  KS.defineChar({
    id: 'kano', name: '加納', face: 'assets/faces/kano.webp', title: '定期テスト最高3位',
    stats: { weight: 96, dash: 0.145 },
    look: { outfit: 'cardigan', extras: ['redpen'], gakuranKeep: ['redpen'], faceZoom: 1.3,
      colors: [{ top: 0x4a5a7a, inner: 0xffffff, bottom: 0x2a2e36 }, { top: 0x8b6b4a, inner: 0xffffff, bottom: 0x3a3226 }, { top: 0x2f5a46, inner: 0xf3f3f3, bottom: 0x2a2e36 }, { top: 0x7a2f3a, inner: 0xffffff, bottom: 0x222222 }] },
    lines: { select: '定期テスト、最高3位。', win: '採点終了。' },
    moves: {
      ftilt: M('ftilt', { prop: 'pen', pose: 'punch', hb: [H(6, 8, 1.1, 1.0, 0.4, 8, 35, 6, 9)] }),
      utilt: M('utilt', { prop: 'pen' }),
      fair: M('fair', { prop: 'pen', pose: 'swing' }),
      fsmash: M('fsmash', { prop: 'book', hb: [H(14, 17, 1.05, 0.9, 0.7, 17, 38, 9, 15)] }),
      // B：赤ペン採点（当たると「×」マーク。少しダメージを受けやすくなる）
      nb: { len: 32, pose: 'swing', prop: 'pen', ev: [{ f: 10, t: 'proj', p: { kind: 'redslash', spd: 0.45, life: 40, r: 0.45, d: 7, a: 40, b: 4, g: 4, mark: 300 } }] },
      // 横B：参考書アタック
      sb: { len: 42, pose: 'overhead', prop: 'book', once: true, grav: 0.5, ev: [{ f: 5, t: 'vel', vx: 0.15 }], hb: [H(12, 15, 1.0, 0.9, 0.7, 14, 40, 9, 12)] },
      // 上B：答案用紙の紙飛行機（上昇・横にも動ける）
      ub: { len: 90, pose: 'ride', prop: 'plane', once: true, helpless: true, ledgeOk: true, drift: false, keepVel: true,
        hb: [H(4, 10, 0.3, 0.9, 0.6, 6, 80, 7, 5)],
        tick: function (f, inp) { if (f.mf > 4) { f.vy = Math.max(0.05, 0.24 - f.mf * 0.0025); f.vx = KS.approach(f.vx, inp.x * 0.14, 0.01); if (inp.x) f.facing = Math.sign(inp.x); } } },
      // 下B：過去3位をとった実力者（1.5秒無敵。長めに使えない）
      db: { len: 30, pose: 'taunt', cool: 900, ev: [{ f: 3, t: 'say', s: '3位の実力！' }, { f: 5, t: 'inv', n: 90 }, { f: 5, t: 'buff', k: 'gold', n: 90 }] },
    },
  });
})();
