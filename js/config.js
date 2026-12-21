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
    hitlagBase: 3, hitlagPerDmg: 0.35, hitlagMax: 14,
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
  flick: { from: 0.3, to: 0.8, frames: 4 }, // スティックはじき判定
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
  rules: { mode: 'stock', stocks: 3, time: 180, items: true, itemRate: 600 },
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
