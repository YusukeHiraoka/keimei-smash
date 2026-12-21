// ゆうたさん：回転寿司みさきを辞めてニート。のろいけれど一撃が重い
(function () {
  var H = KS.H, M = KS.M;
  function boxTouch(f, p, g) { if (!p.ground) return false; f.eat('gift'); return true; } // 落ちた箱は食べて回復
  KS.defineChar({
    id: 'yuta', name: 'ゆうたさん', face: 'assets/faces/yuta.webp', title: 'みさきを辞めた男',
    stats: { weight: 120, walk: 0.06, dash: 0.115, air: 0.075, jump: 0.28, djump: 0.25, gravity: 0.017, fall: 0.24, ffall: 0.34 },
    look: { outfit: 'sweat', shoes: 'sandal', extras: ['bedhead'], gakuranKeep: ['bedhead'],
      colors: [{ top: 0x8c8c99, bottom: 0x6c6c78, shoes: 0x2a5aa8 }, { top: 0x1f2a44, bottom: 0x1f2a44, shoes: 0x222222 }, { top: 0x7a2f3a, bottom: 0x5a2430, shoes: 0x111111 }, { top: 0x4a6a3a, bottom: 0x3a4a2a, shoes: 0x8a6a3a }] },
    lines: { select: 'え、オレ出るの？', win: 'お土産あるよ〜' },
    moves: {
      ftilt: M('ftilt', { prop: 'pillow', pose: 'swing', len: 30, hb: [H(9, 11, 0.95, 0.9, 0.6, 10, 35, 7, 10)] }),
      // スマッシュ全般：のろいけれど大きく飛ぶ
      fsmash: { len: 62, pose: 'overhead', prop: 'pillow', charge: { at: 14 }, hb: [H(20, 23, 1.1, 0.8, 0.75, 20, 36, 12, 17)] },
      usmash: { len: 58, pose: 'upswing', prop: 'pillow', charge: { at: 12 }, hb: [H(17, 21, 0.1, 2.0, 0.85, 19, 88, 11, 16)] },
      dsmash: { len: 60, pose: 'rollatk', charge: { at: 10 }, hb: [H(15, 18, 0.95, 0.35, 0.6, 17, 30, 11, 16, { rev: true }), H(15, 18, -0.95, 0.35, 0.6, 17, 30, 11, 16, { rev: true })] },
      // B：お土産投げ（落ちた箱は拾って食べると回復）
      nb: { len: 36, pose: 'throw', prop: 'box_hand', cool: 240,
        ev: [{ f: 12, t: 'proj', p: { kind: 'gift', spd: 0.25, ang: 40, grav: 0.012, life: 600, r: 0.3, d: 7, a: 45, b: 5, g: 5, rest: true, onTouch: boxTouch, ownerTouch: boxTouch } }] },
      // 横B：寝返りゴロゴロ
      sb: { len: 46, pose: 'rollatk', once: true, grav: 0.5, keepVel: true, ev: [{ f: 6, t: 'vel', vx: 0.3 }, { f: 36, t: 'vel', vx: 0.03 }],
        hb: [H(6, 34, 0.2, 0.5, 0.65, 4, 40, 5, 3, { rh: 10 }), H(35, 38, 0.4, 0.5, 0.7, 6, 40, 9, 8, { k: 1 })] },
      // 上B：布団ふわり（ゆっくり浮いて長く滞空）
      ub: { len: 120, pose: 'rise', prop: 'futon', once: true, helpless: true, ledgeOk: true, keepVel: true,
        hb: [H(4, 10, 0, 1.0, 0.8, 5, 80, 6, 4)],
        tick: function (f, inp) { if (f.mf < 95) f.vy = f.mf < 20 ? 0.16 : Math.max(f.vy, 0.02); } },
      // 下B：ニートタイム（まわりの相手をスローに）
      db: { len: 50, pose: 'eat', cool: 600, ev: [{ f: 4, t: 'say', s: 'ニートタイム…' }, { f: 15, t: 'area', r: 5, buff: 'slow', n: 180 }] },
    },
  });
})();
