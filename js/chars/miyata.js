// 隠しキャラ：宮田寛太（CPU戦で10勝で解放）
(function () {
  var H = KS.H, M = KS.M;
  KS.defineChar({
    id: 'miyata', name: '宮田寛太', face: 'assets/faces/miyata.webp', title: '啓明の先生', hidden: true,
    unlock: '1人用（CPU戦）で10勝',
    stats: { weight: 108 },
    look: { outfit: 'suit', extras: ['tie', 'chalk'], noGakuran: true,
      colors: [{ top: 0x4a4f5c, bottom: 0x3a3e48, acc: 0x8b1c1c }, { top: 0x1f2a44, bottom: 0x1f2a44, acc: 0xd4af37 }, { top: 0x5a4632, bottom: 0x4a3a2a, acc: 0x2e5d3a }, { top: 0x1a1a1a, bottom: 0x1a1a1a, acc: 0xc4161c }] },
    lines: { select: '授業中だぞ。', win: '今日の早弁は見逃してやる' },
    moves: {
      ftilt: M('ftilt', { prop: 'book', pose: 'swing' }),
      fsmash: M('fsmash', { prop: 'book', pose: 'overhead', hb: [H(14, 17, 1.05, 0.9, 0.7, 18, 38, 10, 15)] }),
      // B：チョーク投げ
      nb: { len: 26, pose: 'throw', prop: 'chalk', ev: [{ f: 8, t: 'proj', p: { kind: 'chalk', spd: 0.7, life: 40, r: 0.2, d: 5, a: 30, b: 4, g: 4 } }] },
      // 横B：「出ていけ！」（つかんでステージの外に放り出すコマンド投げ）
      sb: { len: 40, pose: 'grab', cmdThrow: 'getout', hb: [H(8, 11, 0.9, 0.9, 0.55, 0, 0, 0, 0, { grab: true })] },
      getout: { len: 40, pose: 'push', ev: [{ f: 2, t: 'say', s: '出ていけ！' }, { f: 14, t: 'release' }], thr: { d: 10, a: 15, b: 14, g: 13, out: true } },
      // 上B：天井からロープ
      ub: { len: 50, pose: 'rise', prop: 'rope', once: true, helpless: true, ledgeOk: true, keepVel: true, ev: [{ f: 6, t: 'vel', vy: 0.55, vx: 0 }], hb: [H(6, 14, 0, 1.5, 0.7, 6, 85, 7, 5)] },
      // 下B：振り向き（振り向いた瞬間に攻撃していた相手をひるませる）
      db: { len: 40, pose: 'taunt', ev: [{ f: 12, t: 'say', s: 'コラッ！' }, { f: 12, t: 'area', r: 6, onlyAttacking: true, stun: 40 }] },
    },
  });
})();
