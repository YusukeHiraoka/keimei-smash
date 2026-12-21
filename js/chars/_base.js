// 全キャラ共通のひな形。各キャラのファイルで上書きする。
// ワザの書き方：
//   len: 全体のフレーム数 / pose: 見た目 / prop: 手に持つ物
//   hb: 攻撃判定 [{ f:[出始め,終わり], x:前方向の位置, y:高さ, r:半径, d:ダメージ, a:ふっとぶ角度(度), b:基本ふっとばし, g:％でのびるふっとばし }]
//   ev: イベント [{ f:フレーム, t:'vel'|'proj'|'heal'|'inv'|... }]
//   next/nextWin: 連打で次のワザへ / charge: ため / air: 空中ワザ / land: 着地すき / helpless: 使ったら無防備
KS.defineChar({
  id: '_base', name: '仮キャラ', face: 'assets/faces/yusuke.webp',
  stats: {},
  look: { shirt: 0xeeeeee, pants: 0x2c3e50 },
  moves: {
    jab: { len: 16, pose: 'punch', hb: [{ f: [3, 4], x: 0.65, y: 1.0, r: 0.4, d: 2.5, a: 75, b: 3, g: 1 }], next: 'jab2', nextWin: [5, 16] },
    jab2: { len: 16, pose: 'punch2', hb: [{ f: [3, 4], x: 0.7, y: 1.0, r: 0.4, d: 2, a: 75, b: 3, g: 1 }], next: 'jab3', nextWin: [5, 16] },
    jab3: { len: 26, pose: 'kick', hb: [{ f: [5, 7], x: 0.8, y: 0.8, r: 0.5, d: 4, a: 40, b: 8, g: 7 }] },
  },
});
