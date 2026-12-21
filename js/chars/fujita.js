// 藤田：バイク乗り。重くて速い。横Bでバイクに乗って走り回る
(function () {
  var H = KS.H, M = KS.M;
  function ride(f, inp) {
    f.vehicle = 'bike';
    if (f.mf < 10) return;
    var want = inp.x ? Math.sign(inp.x) : 0;
    if (want && want !== f.facing && Math.abs(f.vx) < 0.06) f.facing = want;
    var target = want === f.facing ? 0.24 : want ? 0.02 : 0.14;
    f.vx = KS.approach(f.vx, target * f.facing, 0.012);
    if (inp.jumpP && (f.grounded || !f.bikeJumped)) { if (!f.grounded) f.bikeJumped = true; f.vy = 0.3; f.grounded = false; f.plat = null; f.game.emit('jump', f); }
    if (f.grounded) f.bikeJumped = false;
    if (f.mf > 20 && (inp.bP || inp.shieldP)) { f.game.spawnItem('bike', f.x, f.y + 0.6, f.vx * 0.5, 0.1); f.endMove(); }
  }
  KS.defineChar({
    id: 'fujita', name: '藤田', face: 'assets/faces/fujita.webp', title: '峠のライダー',
    stats: { weight: 116, dash: 0.15, walk: 0.075 },
    look: { outfit: 'riders', shoes: 'boot', extras: ['gloves', 'helmetHip'], gakuranKeep: ['helmetHip'],
      colors: [{ top: 0x1b1b1b, bottom: 0x2e3d5c, acc: 0xff6a00, shoes: 0x2a1a10 }, { top: 0x5a3a22, bottom: 0x2a2a2a, acc: 0xffffff, shoes: 0x1a1a1a }, { top: 0x8b1c1c, bottom: 0x1a1a1a, acc: 0x111111, shoes: 0x111111 }, { top: 0x1f2a44, bottom: 0x3a3a3a, acc: 0xffd54a, shoes: 0x222222 }] },
    lines: { select: 'ブォン！', win: 'ツーリング行く？' },
    onVehicleHit: function (f) { f.game.spawnItem('bike', f.x, f.y + 0.6, -f.facing * 0.1, 0.2); },
    moves: {
      dashatk: M('dashatk', { pose: 'ride', prop: 'bike', hb: [H(6, 16, 0.7, 0.6, 0.65, 11, 45, 8, 9)] }),
      fsmash: M('fsmash', { pose: 'punch', hb: [H(13, 16, 1.0, 1.0, 0.6, 17, 36, 10, 15)] }),
      // B：エンジン空ぶかし（衝撃波で押し返す）
      nb: { len: 40, pose: 'guard', ev: [{ f: 4, t: 'sfx', s: 'vroom' }, { f: 4, t: 'say', s: 'ブォン！' }, { f: 12, t: 'proj', p: { kind: 'shock', spd: 0.25, life: 18, r: 0.8, d: 3, a: 20, b: 14, g: 4, pierce: true, thru: true } }] },
      // 横B：バイク突進（乗ったまま走り回る・ジャンプできる。Bかガードで降りるとバイクは投げ物に）
      sb: { len: 300, pose: 'ride', prop: 'bike', keepVel: true, drift: false, once: true, tick: ride,
        ev: [{ f: 1, t: 'sfx', s: 'vroom' }], hb: [H(10, 300, 0.6, 0.6, 0.7, 9, 40, 7, 7, { rh: 30 })] },
      // 上B：ウィリージャンプ
      ub: { len: 44, pose: 'ride', prop: 'bike', once: true, helpless: true, ledgeOk: true, keepVel: true,
        ev: [{ f: 4, t: 'vel', vy: 0.5, vx: 0.1 }, { f: 4, t: 'sfx', s: 'vroom' }],
        hb: [H(4, 20, 0.4, 0.8, 0.7, 3, 70, 4, 2, { rh: 8 }), H(21, 24, 0.4, 1.0, 0.8, 6, 80, 8, 7, { k: 1 })] },
      // 下B：バイク便（上から荷物が降ってくる）
      db: { len: 40, pose: 'taunt', cool: 240, ev: [{ f: 2, t: 'say', s: 'バイク便でーす' }, { f: 10, t: 'proj', p: { kind: 'package', from: 'sky', x: 2.5, spd: 0.35, life: 80, r: 0.5, d: 14, a: 60, b: 8, g: 11, grav: 0.01 } }] },
    },
  });
})();
