// 宮里：神奈川大学・中華街モード。やけど・反射・設置
(function () {
  var H = KS.H, M = KS.M;
  var xlb = { kind: 'xlb', spd: 0.35, ang: 5, grav: 0.006, life: 60, r: 0.25, d: 3, a: 35, b: 2, g: 2, burn: 120 };
  KS.defineChar({
    id: 'miyazato', name: '宮里', face: 'assets/faces/miyazato.webp', title: '中華街モード',
    stats: { weight: 100 },
    look: { outfit: 'china',
      colors: [{ top: 0xc4161c, bottom: 0x111111 }, { top: 0x1f4fa8, bottom: 0x111111 }, { top: 0x111111, bottom: 0x111111 }, { top: 0xf2f2f2, bottom: 0x2a2a2a }] },
    lines: { select: '中華街で待ってる！', win: '小籠包、熱いうちにどうぞ。' },
    moves: {
      ftilt: M('ftilt', { prop: 'spoon', pose: 'punch' }),
      fsmash: M('fsmash', { prop: 'wok', hb: [H(13, 16, 1.1, 0.9, 0.7, 17, 38, 9, 15, { burn: 90 })] }),
      dsmash: M('dsmash', { prop: 'wok', pose: 'sweep' }),
      // B：小籠包連射（やけど）
      nb: { len: 40, pose: 'cast', ev: [8, 14, 20].map(function (f) { return { f: f, t: 'proj', p: xlb }; }) },
      // 横B：中華鍋スイング（飛び道具をはね返す）
      sb: { len: 40, pose: 'swing', prop: 'wok', reflect: [6, 20], once: true, grav: 0.5, hb: [H(10, 13, 0.9, 0.9, 0.7, 10, 40, 7, 8)] },
      // 上B：龍の舞
      ub: { len: 46, pose: 'spin', prop: 'dragon', once: true, helpless: true, ledgeOk: true, keepVel: true, ev: [{ f: 3, t: 'vel', vy: 0.46, vx: 0.08 }],
        hb: [H(3, 24, 0, 1.0, 0.8, 2, 85, 4, 1, { rh: 5 }), H(25, 28, 0, 1.2, 0.85, 5, 85, 8, 8, { k: 1 })] },
      // 下B：肉まんトラップ（相手が踏むとはじける。自分が取ると回復）
      db: { len: 30, pose: 'throw', cool: 180, ev: [{ f: 10, t: 'proj', p: { kind: 'nikuman', spd: 0.15, ang: 60, grav: 0.015, life: 900, r: 0.3, d: 10, a: 75, b: 9, g: 8, rest: true,
        ownerTouch: function (f, p) { if (!p.ground) return false; f.eat('nikuman'); return true; } } }] },
    },
  });
})();
