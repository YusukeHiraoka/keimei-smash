// 全キャラ共通のひな形。各キャラのファイルで上書きする（書かなかったワザはここのものになる）。
// ワザの書き方：
//   len: 全体のフレーム数 / pose: 見た目（js/model.js の POSES）/ prop: 手に持つ物
//   hb: 攻撃判定 [{ f:[出始め,終わり], x:前方向の位置, y:高さ, r:半径, d:ダメージ, a:ふっとぶ角度(度・0=前 90=上 -90=下),
//                   b:基本ふっとばし, g:％でのびるふっとばし, rev:中心から外向きに飛ばす, k:別判定の番号, rh:連続ヒット間隔 }]
//   ev: イベント [{ f:フレーム, t:'vel'(速さ) | 'proj'(飛び道具) | 'heal'(回復) | 'inv'(無敵) | 'release'(投げ) | 'sfx' | 'voice' | ... }]
//   next/nextWin: 連打で次のワザ / charge:{at:ためるフレーム, max, btn} / air: 空中ワザ（着地で中断）/ land: 着地すき
//   helpless: 使ったあと着地まで無防備 / once: 空中で1回だけ / cool: 次に使えるまでのフレーム
//   counter:{f:[受付], then:反撃ワザ, mult} / reflect:[はね返しフレーム] / armor:[アーマーフレーム]
// M('fsmash', {...}) … ひな形のワザを一部だけ変えて使う
KS.M = function (name, over) { return Object.assign({}, KS.chars._base.moves[name], over); };
var H = function (f0, f1, x, y, r, d, a, b, g, o) { return Object.assign({ f: [f0, f1], x: x, y: y, r: r, d: d, a: a, b: b, g: g }, o); };
KS.H = H;

KS.defineChar({
  id: '_base', name: '仮キャラ', face: 'assets/faces/yusuke.webp',
  stats: {},
  look: { shirt: 0xeeeeee, pants: 0x2c3e50 },
  lines: { select: 'よろしく！', win: 'まだまだ！' },
  moves: {
    // 弱（3段）
    jab: { len: 16, pose: 'punch', hb: [H(3, 4, 0.65, 1.0, 0.4, 2.5, 75, 3, 1)], next: 'jab2', nextWin: [5, 16] },
    jab2: { len: 16, pose: 'punch2', hb: [H(3, 4, 0.7, 1.0, 0.4, 2, 75, 3, 1)], next: 'jab3', nextWin: [5, 16] },
    jab3: { len: 26, pose: 'kick', hb: [H(5, 7, 0.8, 0.8, 0.5, 4, 40, 8, 7)] },
    // 強攻撃
    ftilt: { len: 26, pose: 'kick', hb: [H(6, 8, 0.9, 0.9, 0.5, 8, 35, 6, 9)] },
    utilt: { len: 28, pose: 'uppercut', hb: [H(6, 10, 0.25, 1.9, 0.6, 7, 88, 7, 8)] },
    dtilt: { len: 20, pose: 'low', hb: [H(5, 7, 0.95, 0.25, 0.45, 6, 25, 5, 6)] },
    dashatk: { len: 34, pose: 'dashatk', keepVel: true, hb: [H(6, 12, 0.75, 0.8, 0.55, 9, 50, 7, 8)], ev: [{ f: 14, t: 'vel', vx: 0.03 }] },
    // 空中攻撃
    nair: { len: 30, air: true, land: 6, pose: 'nair', hb: [H(4, 14, 0, 0.9, 0.85, 7, 45, 5, 7)] },
    fair: { len: 32, air: true, land: 12, pose: 'flip', hb: [H(8, 11, 0.85, 0.8, 0.55, 10, 40, 6, 9)] },
    bair: { len: 30, air: true, land: 10, pose: 'bkick', hb: [H(6, 9, -0.9, 0.85, 0.5, 11, 145, 8, 10)] },
    uair: { len: 28, air: true, land: 8, pose: 'ukick', hb: [H(5, 9, 0.1, 1.9, 0.6, 8, 85, 6, 8)] },
    dair: { len: 40, air: true, land: 18, pose: 'stomp', hb: [H(12, 16, 0, -0.1, 0.55, 13, -80, 6, 8)] },
    // スマッシュ（at のフレームで止まってためる）
    fsmash: { len: 48, pose: 'swing', charge: { at: 10 }, hb: [H(13, 16, 1.0, 0.9, 0.6, 16, 38, 9, 15)] },
    usmash: { len: 46, pose: 'upswing', charge: { at: 8 }, hb: [H(11, 15, 0.1, 1.9, 0.75, 15, 88, 9, 14)] },
    dsmash: { len: 50, pose: 'sweep', charge: { at: 6 }, hb: [H(9, 11, 0.95, 0.3, 0.5, 13, 30, 8, 13, { rev: true }), H(9, 11, -0.95, 0.3, 0.5, 13, 30, 8, 13, { rev: true })] },
    // つかみ・投げ（release のフレームで投げる。thr が投げの強さ）
    grab: { len: 30, pose: 'grab', hb: [H(6, 8, 0.75, 0.9, 0.45, 0, 0, 0, 0, { grab: true })] },
    dashgrab: { len: 36, pose: 'grab', keepVel: true, hb: [H(8, 10, 0.9, 0.9, 0.5, 0, 0, 0, 0, { grab: true })] },
    fthrow: { len: 24, pose: 'push', ev: [{ f: 8, t: 'release' }], thr: { d: 8, a: 40, b: 7, g: 8.5 } },
    bthrow: { len: 26, pose: 'throw', ev: [{ f: 9, t: 'release' }], thr: { d: 10, a: 45, b: 7, g: 9.5 } },
    uthrow: { len: 26, pose: 'upswing', ev: [{ f: 9, t: 'release' }], thr: { d: 7, a: 90, b: 8, g: 8 } },
    dthrow: { len: 26, pose: 'spike', ev: [{ f: 9, t: 'release' }], thr: { d: 6, a: 75, b: 5, g: 5 } },
    // ガケから攻撃して上がる
    ledgeatk: { len: 30, pose: 'sweep', hb: [H(8, 12, 0.8, 0.6, 0.6, 8, 40, 6, 4)] },
    // 必殺ワザ（ひな形）
    nb: { len: 36, pose: 'cast', ev: [{ f: 12, t: 'proj', p: { kind: 'ball', spd: 0.32, life: 70, r: 0.28, d: 5, a: 30, b: 3, g: 3 } }] },
    sb: { len: 40, pose: 'dashatk', once: true, grav: 0.4, keepVel: true, ev: [{ f: 8, t: 'vel', vx: 0.35, vy: 0.05 }, { f: 22, t: 'vel', vx: 0.05 }], hb: [H(8, 20, 0.5, 0.9, 0.55, 10, 40, 7, 9)] },
    ub: { len: 40, pose: 'rise', once: true, helpless: true, ledgeOk: true, keepVel: true, ev: [{ f: 3, t: 'vel', vy: 0.42, vx: 0.08 }], hb: [H(3, 14, 0.2, 1.4, 0.6, 7, 80, 7, 6)] },
    db: { len: 40, pose: 'guard', counter: { f: [4, 22], then: 'dbhit', mult: 1.3 } },
    dbhit: { len: 30, pose: 'punch', counterHit: true, hb: [H(3, 6, 0.9, 0.9, 0.7, 8, 40, 10, 9)] },
    taunt: { len: 60, pose: 'taunt' },
    pickup: { len: 8, pose: 'low' },
    itemthrow: { len: 18, pose: 'throw' },
  },
});
