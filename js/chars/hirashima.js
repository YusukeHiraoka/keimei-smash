// 平島：まだ特徴が決まっていないので仮に「学ラン番長」（裾をひるがえすキックが得意なバランス型）
// 差し替えるときはこのファイルだけ書き直せばよい（id と face はそのまま）
(function () {
  var H = KS.H, M = KS.M;
  KS.defineChar({
    id: 'hirashima', name: '平島', face: 'assets/faces/hirashima.webp', title: '学ラン番長（仮）',
    stats: {},
    look: { outfit: 'gakuran', length: 'long',
      colors: [{ top: 0x111318, bottom: 0x111318, acc: 0xd4af37 }, { top: 0x18213d, bottom: 0x18213d, acc: 0xd9d9d9 }, { top: 0x2a1a33, bottom: 0x2a1a33, acc: 0xd4af37 }, { top: 0xf0f0ea, bottom: 0xf0f0ea, acc: 0xd4af37 }] },
    lines: { select: '文句あるか。', win: '番長をなめるなよ。' },
    moves: {
      ftilt: M('ftilt', { pose: 'highkick', hb: [H(6, 9, 0.95, 1.2, 0.5, 9, 40, 6, 9)] }),
      fsmash: M('fsmash', { pose: 'kick', hb: [H(13, 16, 1.05, 0.8, 0.65, 17, 36, 9, 15)] }),
      // B：裾ひるがえし回転蹴り
      nb: { len: 34, pose: 'spin', hb: [H(6, 16, 0, 0.8, 0.9, 3, 60, 4, 1, { rh: 5 }), H(17, 19, 0, 0.8, 0.95, 5, 40, 7, 7, { k: 1 })] },
      // 横B：番長キック
      sb: { len: 40, pose: 'kick', once: true, grav: 0.6, ev: [{ f: 6, t: 'vel', vx: 0.32, vy: 0.12 }], hb: [H(8, 18, 0.8, 0.6, 0.6, 12, 40, 8, 9)] },
      // 上B：昇り蹴り
      ub: { len: 40, pose: 'ukick', once: true, helpless: true, ledgeOk: true, keepVel: true, ev: [{ f: 4, t: 'vel', vy: 0.46, vx: 0.06 }], hb: [H(4, 12, 0.2, 1.6, 0.7, 9, 85, 8, 7)] },
      // 下B：メンチ切り（にらんで受け止め、蹴り返す）
      db: { len: 44, pose: 'guard', counter: { f: [4, 26], then: 'dbhit', mult: 1.3 }, ev: [{ f: 2, t: 'say', s: 'あ゛？' }] },
      dbhit: { len: 30, pose: 'highkick', counterHit: true, hb: [H(3, 6, 0.9, 1.0, 0.75, 9, 40, 10, 9)] },
    },
  });
})();
