// 佐竹：回転寿司みさき勤務・軍艦の名人。重めのパワー型
(function () {
  var H = KS.H, M = KS.M;
  KS.defineChar({
    id: 'satake', name: '佐竹', face: 'assets/faces/satake.webp', title: '回転寿司みさきの軍艦名人',
    stats: { weight: 106, walk: 0.072, dash: 0.135 },
    look: { outfit: 'chef', extras: ['hachimaki', 'apron'], gakuranKeep: ['hachimaki'],
      colors: [{ top: 0xffffff, bottom: 0x1f2a44, acc: 0x1f2a44 }, { top: 0xfdf6e3, bottom: 0x222222, acc: 0x8b1c1c }, { top: 0xf2f2f2, bottom: 0x2e3d2e, acc: 0x2e5d3a }, { top: 0xe8f0ff, bottom: 0x111111, acc: 0x111111, band: 0xff5a5a }] },
    lines: { select: 'へいらっしゃい！', win: '軍艦なら誰にも負けねえ！' },
    moves: {
      ftilt: M('ftilt', { pose: 'punch', hb: [H(6, 8, 0.9, 1.0, 0.5, 8, 35, 6, 9)] }),            // 握りチョップ
      utilt: M('utilt', { prop: 'gunkan' }),                                                      // シャリ投げ上げ
      dashatk: M('dashatk', { pose: 'slide', hb: [H(6, 14, 0.7, 0.3, 0.55, 9, 60, 7, 7)] }),      // 出前スライディング
      fair: M('fair', { pose: 'overhead', prop: 'tub', hb: [H(9, 12, 0.85, 0.9, 0.65, 12, 30, 6, 9)] }),
      fsmash: M('fsmash', { prop: 'tub', hb: [H(14, 17, 1.15, 0.9, 0.72, 18, 36, 10, 15.5)] }),  // 寿司桶でフルスイング
      usmash: M('usmash', { prop: 'tub' }),
      // B：軍艦巻き投げ（ためると大きな軍艦）
      nb: { len: 34, pose: 'throw', prop: 'gunkan', charge: { at: 10, max: 60, btn: 'b', mult: 1.6 },
        ev: [{ f: 11, t: 'proj', p: { kind: 'gunkan', spd: 0.3, grav: 0.004, life: 90, r: 0.3, d: 6, a: 35, b: 4, g: 5, scaleCharge: true } }] },
      // 横B：回転寿司レーン（レーンを出して滑って突進）
      sb: { len: 50, pose: 'dashatk', once: true, grav: 0.2, keepVel: true,
        ev: [{ f: 5, t: 'proj', p: { kind: 'lane', nohit: true, spd: 0, life: 40, x: -0.5, y: 0.05, thru: true } }, { f: 8, t: 'vel', vx: 0.42 }, { f: 34, t: 'vel', vx: 0.06 }],
        hb: [H(8, 30, 0.5, 0.7, 0.55, 3, 50, 4, 2, { rh: 8 }), H(31, 34, 0.6, 0.8, 0.6, 6, 40, 8, 8, { k: 1 })] },
      // 上B：いくら噴射
      ub: { len: 44, pose: 'rise', once: true, helpless: true, ledgeOk: true, keepVel: true,
        ev: [{ f: 4, t: 'vel', vy: 0.45, vx: 0.06 }, { f: 4, t: 'say', s: 'いくら！' }].concat([6, 10, 14].map(function (f) { return { f: f, t: 'proj', p: { kind: 'ikura', spd: 0.25, ang: -90, x: 0, y: 0, life: 30, r: 0.22, d: 3, a: -70, b: 3, g: 2, thru: true } }; })),
        hb: [H(4, 14, 0.2, 1.0, 0.6, 5, 85, 6, 5)] },
      // 下B：へいお待ち！（食べている間に攻撃されたらカウンター）
      db: { len: 70, pose: 'eat', prop: 'gunkan', counter: { f: [6, 40], then: 'dbhit', mult: 1.4 },
        ev: [{ f: 2, t: 'say', s: 'へいお待ち！' }, { f: 42, t: 'heal', n: 6 }] },
      dbhit: { len: 32, pose: 'swing', prop: 'tub', counterHit: true, hb: [H(4, 7, 0.9, 0.9, 0.75, 10, 40, 10, 9)] },
    },
  });
})();
