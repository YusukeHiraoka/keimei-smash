// ステージ：足場（solids＝ガケつきの地面、plats＝すり抜け床）と見た目
// x1,x2 = 左右の端、y = 上面の高さ、bottom = 下面。blast = 場外ライン。cam = カメラが動ける範囲
KS.stages = {};
KS.stageOrder = [];
KS.defineStage = function (def) { KS.stages[def.id] = def; KS.stageOrder.push(def.id); };

KS.makeStage = function (id) {
  var d = KS.stages[id] || KS.stages[KS.stageOrder[0]];
  var s = JSON.parse(JSON.stringify({ solids: d.solids, plats: d.plats || [], blast: d.blast, spawns: d.spawns, respawnY: d.respawnY, cam: d.cam }));
  s.id = d.id; s.def = d; s.update = d.update; s.ledges = [];
  s.solids.forEach(function (p) {
    if (p.ledge !== false) { s.ledges.push({ x: p.x1, y: p.y, side: -1, plat: p, by: null }); s.ledges.push({ x: p.x2, y: p.y, side: 1, plat: p, by: null }); }
  });
  if (d.init) d.init(s);
  return s;
};

KS.defineStage({
  id: 'rooftop', name: '屋上', sub: 'シンプルな広い足場',
  solids: [{ x1: -8, x2: 8, y: 0, bottom: -3.5 }],
  plats: [{ x1: -5.6, x2: -2.4, y: 2.6, thin: true }, { x1: 2.4, x2: 5.6, y: 2.6, thin: true }, { x1: -1.6, x2: 1.6, y: 5, thin: true }],
  blast: { l: -19, r: 19, t: 15, b: -10 },
  spawns: [[-4.5, 0], [4.5, 0], [-1.5, 0], [1.5, 0]], respawnY: 7,
  cam: { l: -15, r: 15, t: 12, b: -7 },
  sky: [0x2b5876, 0xf6a96b], // 上・下の空の色
});
