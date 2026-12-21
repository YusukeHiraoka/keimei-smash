// 隠しキャラ：向井謙信（宮田寛太で5勝で解放）。宮田先生のパネルを盾や武器にして戦う
(function () {
  var H = KS.H, M = KS.M;
  KS.defineChar({
    id: 'mukai', name: '向井謙信', face: 'assets/faces/mukai.webp', title: '先生を人質にとる男', hidden: true,
    unlock: '宮田寛太で5勝',
    stats: { weight: 104 },
    look: { outfit: 'tshirt', sleeve: 'short', extras: ['panel'], noGakuran: true,
      colors: [{ top: 0x1a1a1a, bottom: 0x333333 }, { top: 0xf2f2f2, bottom: 0x2b3142 }, { top: 0x6b6b6b, bottom: 0x222222 }, { top: 0x1f2a44, bottom: 0x3a3a3a }] },
    lines: { select: '先生は預かった。', win: '先生、返してほしければ…' },
    moves: {
      ftilt: M('ftilt', { prop: 'panel', pose: 'push', hb: [H(7, 9, 1.0, 1.0, 0.6, 9, 35, 6, 9)] }),
      utilt: M('utilt', { prop: 'panel', pose: 'upswing' }),
      fsmash: M('fsmash', { prop: 'panel', hb: [H(14, 17, 1.15, 0.9, 0.8, 18, 38, 10, 15)] }),
      usmash: M('usmash', { prop: 'panel' }),
      fair: M('fair', { prop: 'panel', pose: 'swing' }),
      // B：パネル投げ（ブーメランのように戻ってくる）
      nb: { len: 36, pose: 'throw', cool: 70, ev: [{ f: 10, t: 'proj', p: { kind: 'panel', spd: 0.4, life: 100, ret: 22, r: 0.55, d: 8, a: 40, b: 6, g: 6, pierce: true, rh: 20, thru: true } }] },
      // 横B：パネル突進
      sb: { len: 44, pose: 'push', prop: 'panel', once: true, grav: 0.4, keepVel: true, ev: [{ f: 8, t: 'vel', vx: 0.36 }, { f: 24, t: 'vel', vx: 0.04 }], hb: [H(8, 22, 0.8, 0.9, 0.7, 11, 40, 8, 9)] },
      // 上B：パネルを踏み台にジャンプ
      ub: { len: 40, pose: 'rise', once: true, helpless: true, ledgeOk: true, keepVel: true, ev: [{ f: 5, t: 'vel', vy: 0.48, vx: 0.08 }], hb: [H(5, 12, 0, 1.2, 0.7, 8, 85, 7, 6)] },
      // 下B：人質ガード（パネルで前からの攻撃を受け止める）
      db: { len: 50, pose: 'guard', prop: 'panel', block: [3, 40], ev: [{ f: 2, t: 'say', s: '先生ガード！' }] },
    },
  });
})();
