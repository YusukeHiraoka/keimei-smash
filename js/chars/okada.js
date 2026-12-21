// 岡田：インキャ。軽くて速い。見えにくい弾・ワープ・透明化
(function () {
  var H = KS.H, M = KS.M;
  KS.defineChar({
    id: 'okada', name: '岡田', face: 'assets/faces/okada.webp', title: '存在感ゼロ',
    stats: { weight: 76, dash: 0.16, air: 0.095, walk: 0.08, gravity: 0.013, fall: 0.17, ffall: 0.26 },
    look: { outfit: 'hoodie', hunch: 0.28, gakuranKeep: [],
      colors: [{ top: 0x1c1d24, bottom: 0x2a2b33 }, { top: 0x3a3a40, bottom: 0x1c1c1c }, { top: 0x4a4f3a, bottom: 0x2a2a22 }, { top: 0x1f2540, bottom: 0x15182a }] },
    lines: { select: '……よろしく。', win: '……あ、勝った。' },
    moves: {
      // B：小声ビーム（細くて見えにくい）
      nb: { len: 30, pose: 'cast', ev: [{ f: 8, t: 'proj', p: { kind: 'beam', spd: 0.6, life: 50, r: 0.15, d: 4, a: 30, b: 2, g: 3 } }] },
      // 横B：気配消しダッシュ（消えて相手の後ろへ）
      sb: { len: 40, pose: 'punch', once: true, grav: 0.3, ev: [{ f: 2, t: 'buff', k: 'invis', n: 14 }, { f: 2, t: 'inv', n: 14 }, { f: 12, t: 'tp', mode: 'behind', range: 7 }], hb: [H(14, 17, 0.7, 1.0, 0.5, 9, 40, 7, 8)] },
      // 上B：影ワープ
      ub: { len: 36, pose: 'rise', once: true, helpless: true, ledgeOk: true, ev: [{ f: 2, t: 'inv', n: 20 }, { f: 2, t: 'buff', k: 'invis', n: 16 }, { f: 16, t: 'tp', mode: 'up', dy: 4.2, dx: 2.0 }], hb: [H(17, 20, 0, 1.0, 0.7, 6, 80, 7, 5)] },
      // 下B：存在感ゼロ（数秒ほぼ透明。CPUは見失う）
      db: { len: 24, pose: 'guard', cool: 720, ev: [{ f: 8, t: 'buff', k: 'invis', n: 300 }] },
    },
  });
})();
