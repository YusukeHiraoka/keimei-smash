// 啓明大乱闘 — 調整用の数値はここ（共通）と js/chars/*.js（キャラごと）にまとめてある。
// 単位：長さ＝ステージ上のメートルくらい（キャラの背丈≒1.8）、時間＝フレーム（60fps）、速さ＝1フレームあたりの移動量。
var KS = (typeof window !== 'undefined' ? window : globalThis).KS = { chars: {}, charOrder: [] };

KS.CONFIG = {
  fps: 60,
  // ---- ふっとばし ----
  // ふっとばし力 kb = (b + g × 受けた後の％/100 × (0.5 + ダメージ/16)) × 重さ補正 × ため倍率
  // 重さ補正 = 2 / (1 + 重さ/100)   （重さ100で1倍）
  kb: {
    speed: 0.03,      // kb 1 あたりの初速
    decay: 0.94,      // ふっとび速度の減り方（毎フレーム掛ける）
    stun: 1.5,        // kb 1 あたりののけぞりフレーム
    tumble: 22,       // これ以上のkbでくるくる回る
    hitlagBase: 3, hitlagPerDmg: 0.5, hitlagMax: 18,
    di: 12,           // ずらし（スティックで変えられる角度・度）
    smashChargeMax: 60, smashChargeMult: 1.4, // スマッシュ：最大ためフレーム と その時の倍率
  },
  // ---- 動き（キャラの stats に書かなかったときの値） ----
  stats: {
    weight: 100, walk: 0.075, dash: 0.14, dashAccel: 0.03, air: 0.085, airAccel: 0.008,
    jump: 0.3, shortHop: 0.2, djump: 0.27, jumps: 2, gravity: 0.015, fall: 0.2, ffall: 0.3,
    friction: 0.012, size: 1,
  },
  jumpSquat: 3,          // ジャンプのしゃがみフレーム
  landLag: 4,            // 普通の着地すき
  helplessLand: 20,      // 上必殺の後の着地すき
  dashFrames: 12,        // 走り出しのフレーム
  doubleTapFrames: 12,   // キーボードの２回押しでダッシュ
  flick: { from: 0.4, to: 0.7, frames: 6 }, // スティックはじき判定（少しゆるめ）
  holdSmash: 10,         // A（スマホはAボタン）をこのフレーム数押し続けると弱・強攻撃がスマッシュのために変わる
  // ---- ガード・回避・つかみ ----
  shield: { hp: 50, drain: 0.14, regen: 0.07, dmgMult: 1.0, stunPerDmg: 0.8, breakStun: 200, minSize: 0.35 },
  roll: { frames: 26, inv: [4, 18], dist: 2.6 },
  spotDodge: { frames: 22, inv: [3, 17] },
  airDodge: { frames: 34, inv: [3, 25], speed: 0.24, landLag: 10 },
  grab: { holdBase: 90, holdPerPct: 0.6, pummelDmg: 1.5, pummelLag: 14 },
  // ---- ガケ ----
  ledge: { reach: 0.9, below: 1.4, hangMax: 300, inv: 40, regrabWait: 30, getupFrames: 24, attackFrames: 30, jump: 0.3 },
  // ---- 復活 ----
  respawn: { wait: 70, inv: 120, platMax: 240 },
  // ---- ルールの初期値 ----
  rules: { mode: 'stock', stocks: 3, time: 180, items: true, itemRate: 600, supers: true },
  // ---- アイテム ----
  items: {
    bento: { heal: 20 }, gift: { heal: 8 }, nikuman: { heal: 6 }, sushi: { heal: 5 },
    meatball: { d: 8, a: 40, b: 6, g: 8, spd: 0.4 },
    chalk:    { d: 6, a: 30, b: 5, g: 6, spd: 0.55 },
    plate:    { d: 7, a: 45, b: 6, g: 7, spd: 0.45 },
    bike:     { d: 14, a: 40, b: 10, g: 12, spd: 0.35 },
    star:     { d: 16, a: 50, b: 10, g: 13 },
    // 試合中に空から降ってくるアイテムと出やすさ（ルールで「アイテムあり」のとき、rules.itemRate フレームごと）
    spawn: { bento: 2, meatball: 3, chalk: 3, plate: 3, star: 1 },
  },
  // ---- 飛び道具の見た目 ----
  projLook: {
    scale: 1.3,     // 見た目の大きさ（当たり判定は変わらない）
    outline: 1.18,  // 縁取りの太さ
    burst: { satake: 0xff7043, endo: 0x4fc3ff, yuta: 0xb388ff, kano: 0xff3b3b, yusuke: 0xffd54a, fujita: 0xff8a00, miyazato: 0xff2d2d,
      komiya: 0x66ff7a, okada: 0xbdbdbd, hoshino: 0xfff27a, hirashima: 0xffeb3b, miyata: 0xffffff, mukai: 0xff80ab },
  },
  // ---- 攻撃の見せ方 ----
  swoosh: {
    sweep: 1.5,          // 弧の帯の長さ（ラジアン）
    colors: { normal: 0xffffff, dash: 0xfff0a0, air: 0x7fe0ff, smash: 0xff7a1a, grab: 0x9dff9a, super: 0xffe14d },
    shakePerDmg: 0.035,  // ダメージ1あたりの画面の揺れ
    speedLinesKb: 30,    // これ以上のふっとばしで集中線
    smokeSpeed: 0.35,    // これより速くふっとぶと煙の尾
  },
  motion: { wind: 1.5, hit: 1.45, recover: 0.45, propScale: 1.5 }, // 構え・攻撃の瞬間・戻りの大きさ、持ち物の大きさ
  physProps: { max: 24, maxLow: 8 }, // ステージの小物（物理）の最大数（画質：高／軽い）
  // ---- 動きの手ざわり ----
  move: {
    dashAccel: 0.12,   // ダッシュの加速（1に近いほどすぐ最高速）
    slideWeight: 1.3,  // 止まるときのすべりが重さでどれだけ変わるか
    turnFrames: 10,    // 走りながら反対に入れたときのブレーキの長さ
    airDrag: 0.25,     // 空中で手を離したときの横の減り方（小さいほど慣性が残る）
    hardLand: 4,       // 高いところから落ちたときの着地のかがみ（フレーム）
  },
  tech: { window: 12, inv: 20, frames: 22 }, // 受け身：ガードを押してから何フレーム以内・無敵・起き上がり
  // ---- 超必殺技 ----
  super: {
    gainDeal: 0.9,     // 与えたダメージ1％あたりのゲージ増加（100でまんタン）
    gainTake: 0.6,     // 受けたダメージ1％あたりのゲージ増加
    power: 1.0,        // 超必殺のダメージ・ふっとばしの倍率（ふつうの式に掛ける）
    cutinFrames: 80,   // カットインで止まる長さ（60＝1秒）
  },
  // ---- 学ラン（啓明の制服）の色ちがい：黒・紺・白ラン・金ボタン ----
  gakuran: [
    { name: '黒', top: 0x17181f, bottom: 0x17181f, btn: 0xd4af37 },
    { name: '紺', top: 0x1a2340, bottom: 0x1a2340, btn: 0xd9d9d9 },
    { name: '白ラン', top: 0xf0f0ea, bottom: 0xf0f0ea, btn: 0xd4af37 },
    { name: '金ボタン', top: 0x0d0d10, bottom: 0x0d0d10, btn: 0xffd700, trim: 0xffd700 },
  ],
  // ---- ボイス ----
  voice: { nandeChance: 0.4, abunaiChance: 0.35 },
  // ---- 隠しキャラの解放条件 ----
  unlock: { miyata: 10, mukai: 5 },
};

// stats を省略した分は CONFIG.stats から埋める。moves は base キャラ（_base）の上に重ねる。
KS.defineChar = function (def) {
  var base = KS.chars[def.base || '_base'];
  if (base && def.id !== '_base') {
    def.stats = Object.assign({}, base.stats, def.stats);
    var moves = {};
    for (var k in base.moves) moves[k] = base.moves[k];
    for (var m in def.moves) moves[m] = def.moves[m];
    def.moves = moves;
    def.look = Object.assign({}, base.look, def.look);
  } else {
    def.stats = Object.assign({}, KS.CONFIG.stats, def.stats);
  }
  KS.chars[def.id] = def;
  if (def.id[0] !== '_') KS.charOrder.push(def.id);
  return def;
};
