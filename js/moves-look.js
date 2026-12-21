// ワザの見せ方：必殺ワザの名前（頭の上に出す）・キャラごとの動き（ポーズ）・全キャラ専用のダッシュ攻撃
// ポーズの形は js/model.js の KS.POSES。ここではキャラごとにどのポーズを使うかを決める
(function () {
  var H = KS.H;

  // 必殺ワザの名前
  KS.SPECIAL_NAMES = {
    yusuke: { nb: 'チョーク投げ！', sb: '黒板アタック！', ub: '指し棒ジャンプ！', db: '集団授業！' },
    kano: { nb: '赤ペン採点！', sb: '参考書アタック！', ub: '答案ひこうき！', db: '定期テスト3位！' },
    satake: { nb: '軍艦投げ！', sb: '回転寿司レーン！', ub: 'いくら噴射！', db: 'へいお待ち！' },
    endo: { nb: 'お皿投げ！', sb: '新幹線配膳！', ub: 'ピンポーン！', db: 'ほらこいよ' },
    yuta: { nb: 'ダンボール投げ！', sb: '寝返りゴロゴロ！', ub: '布団ふわり', db: 'ニートタイム…' },
    fujita: { nb: 'ヘルメットガード！', sb: 'バイク突進！', ub: 'ウィリージャンプ！', db: 'バイク便！' },
    miyazato: { nb: '中華の気！', sb: '中華鍋スイング！', ub: '龍の舞！', db: '肉まんトラップ！' },
    komiya: { nb: 'おにぎり投げ！', sb: '赤本アタック！', ub: '合格祈願！', db: 'ベテランの勘！' },
    okada: { nb: '影の手', sb: '気配消しダッシュ', ub: '影ワープ', db: '存在感ゼロ' },
    hoshino: { nb: '星くずショット！', sb: '星座ラッシュ！', ub: '彗星ジャンプ！', db: '大食い！' },
    hirashima: { nb: '学ラン旋風！', sb: '番長キック！', ub: '昇り蹴り！', db: 'メンチ切り！' },
    miyata: { nb: 'チョーク投げ！', sb: '出ていけ！', ub: '天井ロープ！', db: '振り向き！' },
    mukai: { nb: '人質パネル投げ！', sb: 'パネル突進！', ub: 'パネル踏み台！', db: '人質ガード！' },
  };

  // キャラごとの動き：必殺ワザ4種・スマッシュ3種・ダッシュ攻撃でポーズが重ならないように
  KS.MOVE_POSES = {
    yusuke: { nb: 'dart', sb: 'boardpush', ub: 'polevault', db: 'pointup', fsmash: 'lunge', usmash: 'pray', dsmash: 'pointsweep', dashatk: 'divepoint', jab3: 'chop' },
    kano: { nb: 'fanswing', sb: 'hammer', ub: 'ride', db: 'pose', fsmash: 'chop', usmash: 'scoop', dsmash: 'sweep', dashatk: 'divepen' },
    satake: { nb: 'dart', sb: 'surf', ub: 'rise', db: 'eat', fsmash: 'hammer', usmash: 'tubup', dsmash: 'twirl', dashatk: 'slide' },
    endo: { nb: 'discus', sb: 'shoulder', ub: 'pray', db: 'pose', fsmash: 'overhead', usmash: 'scoop', dsmash: 'twirl', dashatk: 'traycharge' },
    yuta: { nb: 'throw', sb: 'rollatk', ub: 'float', db: 'eat', fsmash: 'overhead', usmash: 'upswing', dsmash: 'sleepkick', dashatk: 'sleepslide' },
    fujita: { nb: 'guard', sb: 'ride', ub: 'wheelie', db: 'pointup', fsmash: 'lunge', usmash: 'uppercut', dsmash: 'stompdown', dashatk: 'ride' },
    miyazato: { nb: 'cast', sb: 'fanswing', ub: 'twirlup', db: 'present', fsmash: 'hammer', usmash: 'scoop', dsmash: 'sweep', dashatk: 'wokslide' },
    komiya: { nb: 'dart', sb: 'shoulder', ub: 'ride', db: 'guard', fsmash: 'overhead', usmash: 'pray', dsmash: 'clap', dashatk: 'shoulder' },
    okada: { nb: 'cast', sb: 'lunge', ub: 'rise', db: 'shrink', fsmash: 'chop', usmash: 'uppercut', dsmash: 'sweep', dashatk: 'shadowslide' },
    hoshino: { nb: 'pose', sb: 'jabrush', ub: 'comet', db: 'eat', fsmash: 'bodyslam', usmash: 'scoop', dsmash: 'stompdown', dashatk: 'bellyslide' },
    hirashima: { nb: 'twirl', sb: 'jumpkick', ub: 'ukick', db: 'glare', fsmash: 'kick', usmash: 'highkick', dsmash: 'sweep', dashatk: 'jumpkick' },
    miyata: { nb: 'dart', sb: 'grab', ub: 'rise', db: 'turnaround', fsmash: 'overhead', usmash: 'pointup', dsmash: 'stompdown', dashatk: 'chop' },
    mukai: { nb: 'discus', sb: 'boardpush', ub: 'polevault', db: 'guard', fsmash: 'hammer', usmash: 'tubup', dsmash: 'twirl', dashatk: 'boardpush' },
  };

  // 全キャラ専用のダッシュ攻撃：勢いのまま前にすべりながら攻撃、終わり際にすき
  function dash(pose, prop, o) {
    o = o || {};
    var slide = o.slide || 0.2, f0 = o.f0 || 5, f1 = o.f1 || 16;
    return {
      len: o.len || 38, pose: pose, prop: prop, keepVel: true, dashAttack: true,
      ev: [{ f: 1, t: 'vel', vx: slide }, { f: 1, t: 'sfx', s: 'swing' }],
      tick: function (f) { if (f.mf > 1 && f.grounded) { f.vx *= f.mf < f1 ? 0.97 : 0.85; if (f.mf % 3 === 0 && f.mf < f1 + 4) f.game.emit('dust', f, 0.5); } },
      hb: [H(f0, f1, o.x || 0.8, o.y || 0.8, o.r || 0.6, o.d || 9, o.a || 45, o.b || 7, o.g || 8)],
    };
  }
  var DASH = {
    yusuke: dash('divepoint', 'pointer', { x: 1.3, y: 0.9, r: 0.5, d: 8 }),
    kano: dash('divepen', 'pen', { x: 1.1, y: 0.7, d: 8 }),
    satake: dash('slide', 'tub', { slide: 0.24, x: 0.8, y: 0.35, r: 0.65, d: 10, a: 60 }),        // 寿司桶を抱えてスライディング
    endo: dash('traycharge', 'plate', { slide: 0.25, x: 0.9, d: 9 }),                                // お盆を持って突進
    yuta: dash('sleepslide', 'pillow', { slide: 0.22, x: 0.7, y: 0.3, r: 0.7, d: 9, a: 70 }),        // 寝転がって滑り込む
    fujita: dash('ride', 'bike', { slide: 0.28, x: 0.8, y: 0.6, r: 0.7, d: 11, len: 40 }),           // バイクで体当たり
    miyazato: dash('wokslide', 'wok', { x: 0.9, y: 0.6, d: 10 }),
    komiya: dash('shoulder', 'redbook', { slide: 0.24, x: 0.85, y: 0.9, d: 10 }),                    // 赤本を構えてタックル
    okada: dash('shadowslide', null, { slide: 0.27, x: 0.7, y: 0.5, d: 8, a: 35 }),
    hoshino: dash('bellyslide', null, { slide: 0.2, x: 0.7, y: 0.5, r: 0.8, d: 11, a: 50 }),
    hirashima: dash('jumpkick', null, { slide: 0.24, x: 1.0, y: 1.1, d: 10, a: 40 }),
    miyata: dash('chop', 'book', { x: 1.0, y: 1.0, d: 10, a: 55 }),
    mukai: dash('boardpush', 'panel', { slide: 0.23, x: 0.9, y: 0.9, r: 0.7, d: 9 }),
  };
  for (var id in DASH) if (KS.chars[id]) KS.chars[id].moves.dashatk = DASH[id];
})();
