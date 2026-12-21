// 遠藤：はま寿司勤務。足が速いスピード型。下B・挑発で「ほらこいよ」
(function () {
  var H = KS.H, M = KS.M;
  KS.defineChar({
    id: 'endo', name: '遠藤', face: 'assets/faces/endo.webp', title: 'はま寿司のスピードスター',
    stats: { weight: 94, walk: 0.08, dash: 0.155, air: 0.09 },
    look: { outfit: 'polo', sleeve: 'short', extras: ['apron', 'cap'], gakuranKeep: ['cap'],
      colors: [{ top: 0x1f2a52, bottom: 0x222222, acc: 0x111111 }, { top: 0x8b1c1c, bottom: 0x222222, acc: 0x111111 }, { top: 0x1f5a3a, bottom: 0x2a2a2a, acc: 0x111111 }, { top: 0x3a3a3a, bottom: 0x1a1a1a, acc: 0x5a3a1a }] },
    lines: { select: 'ほらこいよ', win: 'なんでいんの？' },
    voiceKO: 'nandeinno', // 相手を場外に飛ばしたときときどき
    voiceSelect: 'horakoiyo', // キャラ選択で決定したとき
    moves: {
      ftilt: M('ftilt', { prop: 'plate', pose: 'push' }),
      fsmash: M('fsmash', { prop: 'plate', pose: 'overhead', hb: [H(13, 16, 1.0, 0.8, 0.65, 16, 40, 9, 15)] }),
      dsmash: M('dsmash', { prop: 'plate' }),
      // B：皿手裏剣（床・壁で1回はねる）
      nb: { len: 30, pose: 'throw', prop: 'plate', ev: [{ f: 9, t: 'proj', p: { kind: 'plate', spd: 0.38, ang: -4, life: 80, r: 0.3, d: 6, a: 40, b: 4, g: 5, bounce: 1 } }] },
      // 横B：新幹線配膳（レールの上を高速で突進）
      sb: { len: 48, pose: 'dashatk', prop: 'plate', once: true, grav: 0.1, keepVel: true,
        ev: [{ f: 4, t: 'proj', p: { kind: 'rail', nohit: true, spd: 0, life: 36, x: -0.3, y: 0.05, thru: true } }, { f: 8, t: 'vel', vx: 0.55 }, { f: 26, t: 'vel', vx: 0.08 }],
        hb: [H(8, 26, 0.6, 0.8, 0.6, 11, 38, 8, 9)] },
      // 上B：タッチパネル「ピンポーン」
      ub: { len: 42, pose: 'rise', prop: 'touchpanel', once: true, helpless: true, ledgeOk: true, keepVel: true,
        ev: [{ f: 2, t: 'sfx', s: 'ding' }, { f: 2, t: 'say', s: 'ピンポーン♪' }, { f: 5, t: 'vel', vy: 0.48, vx: 0.05 }],
        hb: [H(5, 10, 0.3, 1.6, 0.7, 8, 88, 8, 7)] },
      // 下B：ほらこいよ（挑発カウンター）
      db: { len: 56, pose: 'taunt', counter: { f: [5, 38], then: 'dbhit', mult: 1.5 }, ev: [{ f: 1, t: 'voice', v: 'horakoiyo' }, { f: 1, t: 'say', s: 'ほらこいよ' }] },
      dbhit: { len: 30, pose: 'kick', counterHit: true, hb: [H(3, 6, 0.9, 0.9, 0.75, 12, 40, 12, 10)] },
      taunt: { len: 60, pose: 'taunt', ev: [{ f: 1, t: 'voice', v: 'horakoiyo' }, { f: 1, t: 'say', s: 'ほらこいよ' }] },
    },
  });
})();
