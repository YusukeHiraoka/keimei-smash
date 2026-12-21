// 古宮：4浪・受験飯。ジャンプが5回（4浪＋1）
(function () {
  var H = KS.H, M = KS.M;
  KS.defineChar({
    id: 'komiya', name: '古宮', face: 'assets/faces/komiya.webp', title: '4浪の受験生',
    stats: { weight: 90, jumps: 5, djump: 0.24, air: 0.088 },
    look: { outfit: 'hoodie', extras: ['gokaku', 'backpack'], gakuranKeep: ['gokaku', 'backpack'],
      colors: [{ top: 0x2e7d32, bottom: 0x2b3142, acc: 0xc4161c }, { top: 0x3a6ea8, bottom: 0x2a2a2a, acc: 0x222222 }, { top: 0xd9a400, bottom: 0x2b3142, acc: 0x1f2a44 }, { top: 0x6b6b6b, bottom: 0x1f1f1f, acc: 0xc4161c }] },
    lines: { select: '今年こそ受かる！', win: '合格…したかった…！' },
    moves: {
      ftilt: M('ftilt', { prop: 'redbook', pose: 'swing' }),
      fsmash: M('fsmash', { prop: 'redbook', pose: 'overhead', hb: [H(14, 17, 1.0, 0.9, 0.7, 17, 40, 9, 15)] }),
      // B：おにぎり投げ（たまに大きいおにぎり）
      nb: { len: 32, pose: 'throw', prop: 'onigiri', ev: [{ f: 10, t: 'proj', p: { kind: 'onigiri', spd: 0.3, ang: 20, grav: 0.01, life: 80, r: 0.3, d: 6, a: 40, b: 5, g: 5, random: 0.15 } }] },
      // 横B：赤本アタック
      sb: { len: 44, pose: 'dashatk', prop: 'redbook', once: true, grav: 0.4, keepVel: true, ev: [{ f: 8, t: 'vel', vx: 0.38 }, { f: 22, t: 'vel', vx: 0.05 }], hb: [H(8, 20, 0.7, 0.9, 0.6, 11, 38, 8, 9)] },
      // 上B：合格祈願（だるまに乗って上昇）
      ub: { len: 50, pose: 'ride', prop: 'daruma', once: true, helpless: true, ledgeOk: true, keepVel: true, ev: [{ f: 5, t: 'vel', vy: 0.44 }, { f: 3, t: 'say', s: '合格祈願！' }], hb: [H(5, 15, 0, 0.5, 0.75, 8, 85, 7, 6)] },
      // 下B：ベテランの勘（相手の攻撃が予告線で見えるカウンター）
      db: { len: 60, pose: 'guard', predict: true, counter: { f: [3, 45], then: 'dbhit', mult: 1.2 } },
      dbhit: { len: 30, pose: 'swing', prop: 'redbook', counterHit: true, hb: [H(3, 6, 0.9, 0.9, 0.75, 9, 40, 10, 9)] },
    },
  });
})();
