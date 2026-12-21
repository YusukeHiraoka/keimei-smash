// ゆうすけ：塾講師・集団授業。チョークと黒板で場をコントロール
(function () {
  var H = KS.H, M = KS.M;
  var chalk = { kind: 'chalk', spd: 0.5, ang: 0, spread: 12, life: 45, r: 0.2, d: 3, a: 30, b: 3, g: 3 };
  var student = { kind: 'student', walker: true, walkSpd: 0.07, spd: 0, life: 300, r: 0.35, y: 0.5, d: 2, a: 60, b: 4, g: 1, rh: 40, pierce: true, grav: 0.015 };
  KS.defineChar({
    id: 'yusuke', name: 'ゆうすけ', face: 'assets/faces/yusuke.webp', title: '集団授業の塾講師',
    stats: {},
    look: { outfit: 'shirt', sleeve: 'rolled', extras: ['tie', 'nametag'], gakuranKeep: ['nametag'],
      colors: [{ top: 0xffffff, bottom: 0x2b3142, acc: 0x2b59c3 }, { top: 0xd6e6ff, bottom: 0x3a3a3a, acc: 0xc4161c }, { top: 0xfff3d6, bottom: 0x1f2a44, acc: 0x2e7d32 }, { top: 0xf0e6ff, bottom: 0x4a3a2a, acc: 0x6a1b9a }] },
    lines: { select: '授業を始めます！', win: 'はい、ここテストに出ます。' },
    moves: {
      ftilt: M('ftilt', { prop: 'pointer', pose: 'punch', hb: [H(6, 8, 1.3, 1.0, 0.35, 7, 35, 6, 9)] }),
      fsmash: M('fsmash', { prop: 'pointer', pose: 'punch', hb: [H(13, 16, 1.45, 1.0, 0.45, 15, 36, 9, 15)] }),
      uair: M('uair', { prop: 'pointer', pose: 'upswing' }),
      // B：チョーク投げ（3本まとめて扇形）
      nb: { len: 30, pose: 'throw', prop: 'chalk', ev: [-1, 0, 1].map(function (i) { return { f: 10, t: 'proj', p: chalk, i: i }; }) },
      // 横B：黒板アタック（押し出して攻撃・弾を防ぐ盾にもなる）
      sb: { len: 40, pose: 'push', cool: 90, ev: [{ f: 10, t: 'proj', p: { kind: 'board', spd: 0.12, life: 120, r: 0.5, h: 1.2, y: 0.85, x: 1.0, d: 9, a: 40, b: 8, g: 8, block: true, pierce: true, maxHits: 2 } }] },
      // 上B：指し棒ジャンプ（棒高跳び）
      ub: { len: 40, pose: 'rise', prop: 'pointer', once: true, helpless: true, ledgeOk: true, keepVel: true, ev: [{ f: 8, t: 'vel', vy: 0.5, vx: 0.12 }], hb: [H(8, 14, 0.4, 1.2, 0.6, 7, 80, 7, 6)] },
      // 下B：集団授業（ミニ生徒が数秒援護）
      db: { len: 40, pose: 'taunt', cool: 600, ev: [{ f: 2, t: 'say', s: 'はい、みんな！' }].concat([-1, 0, 1].map(function (i) { return { f: 12, t: 'proj', p: student, dx: i * 0.8 }; })) },
    },
  });
})();
