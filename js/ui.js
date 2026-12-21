// 画面の流れ（タイトル→試合→結果）とゲームループ・HUD
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var Q = new URLSearchParams(location.search);
  var rend = KS.rend = new KS.Renderer($('#view'));
  var screens = $('#screens'), hud = $('#hud'), touchEl = $('#touch');
  var isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || Q.get('touch') === '1';
  KS.setupTouch(touchEl);
  // ピンチ・ダブルタップ拡大・長押しメニューを止める
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (e) { document.addEventListener(e, function (ev) { ev.preventDefault(); }, { passive: false }); });
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  var lastTouch = 0;
  document.addEventListener('touchend', function (e) { var n = Date.now(); if (n - lastTouch < 350 && !e.target.closest('#touch')) e.preventDefault(); lastTouch = n; }, { passive: false });
  document.addEventListener('dblclick', function (e) { e.preventDefault(); });

  var game = null, ctrls = [], paused = false, freeze = 0, acc = 0, last = performance.now(), endT = 0;
  var ui = KS.ui = {};

  function show(html, cls) { screens.innerHTML = '<div class="screen ' + (cls || '') + '">' + html + '</div>'; return screens.firstChild; }
  function hideScreens() { screens.innerHTML = ''; }
  ui.show = show;

  // ---- 保存（ルール・勝利数・解放） ----
  var save = KS.save = Object.assign({ rules: Object.assign({}, KS.CONFIG.rules), cpuWins: 0, miyataWins: 0, last: null }, JSON.parse(localStorage.getItem('keimei-smash') || '{}'));
  if (save.rules.supers === undefined) save.rules.supers = true;
  if (save.rules.moveNames === undefined) save.rules.moveNames = true;
  ui.store = store;
  function store() { try { localStorage.setItem('keimei-smash', JSON.stringify(save)); } catch (e) {} }
  function unlocked(id) {
    var U = KS.CONFIG.unlock;
    if (id === 'miyata') return save.cpuWins >= U.miyata;
    if (id === 'mukai') return save.miyataWins >= U.mukai;
    return true;
  }
  KS.unlocked = unlocked;

  // ---- タイトル ----
  ui.title = function () {
    game = null; hud.classList.add('hidden'); touchEl.classList.add('hidden');
    if (KS.Title) return KS.Title.open(ui, save);
    var s = show('<div class="title">啓明大乱闘</div><div class="subtitle">KEIMEI DAIRANTO</div>' +
      '<div class="menu"><button class="btn" data-go="1">ひとりで（CPUと対戦）</button>' +
      '<button class="btn blue" data-go="2">ふたりで（1台で対戦）</button>' +
      '<button class="btn gray" data-go="rules">ルール</button>' +
      '<button class="btn gray" data-go="help">操作方法</button></div>' +
      '<div class="subtitle" style="margin-top:20px;letter-spacing:.05em">CPU戦の勝利数 ' + save.cpuWins + '</div>');
    s.querySelector('[data-go="1"]').onclick = function () { KS.audio.sfx('decide'); ui.select(1); };
    s.querySelector('[data-go="2"]').onclick = function () { KS.audio.sfx('decide'); ui.select(2); };
    s.querySelector('[data-go=rules]').onclick = function () { ui.rules(ui.title); };
    s.querySelector('[data-go=help]').onclick = ui.help;
  };

  // ---- ルール ----
  ui.rules = function (back) {
    var r = save.rules;
    function row(label, html) { return '<div class="rrow"><span>' + label + '</span><div>' + html + '</div></div>'; }
    function chips(key, vals, labels) { return vals.map(function (v, i) { return '<button class="chip' + (r[key] === v ? ' on' : '') + '" data-k="' + key + '" data-v="' + v + '">' + (labels ? labels[i] : v) + '</button>'; }).join(''); }
    var s = show('<h2>ルール</h2><div class="rules">' +
      row('ルール', chips('mode', ['stock', 'time'], ['ストック', 'タイム'])) +
      row('ストック', chips('stocks', [1, 2, 3, 4, 5])) +
      row('時間（分）', chips('time', [60, 120, 180, 300], ['1', '2', '3', '5'])) +
      row('アイテム', chips('items', [true, false], ['あり', 'なし'])) +
      row('超必殺技', chips('supers', [true, false], ['あり', 'なし'])) +
      row('ワザ名の表示', chips('moveNames', [true, false], ['あり', 'なし'])) +
      row('画質', ['high', 'low'].map(function (q, i) { return '<button class="chip' + (KS.quality() === q ? ' on' : '') + '" data-q="' + q + '">' + ['高', '軽い'][i] + '</button>'; }).join('')) +
      '</div><div class="menu"><button class="btn gray" data-a="back">もどる</button></div>');
    s.querySelectorAll('[data-q]').forEach(function (b) { b.onclick = function () { save.quality = b.dataset.q; store(); KS.audio.sfx('select'); ui.rules(back); }; });
    s.querySelectorAll('.chip[data-k]').forEach(function (b) {
      b.onclick = function () { var v = b.dataset.v; r[b.dataset.k] = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v; store(); KS.audio.sfx('select'); ui.rules(back); };
    });
    s.querySelector('.btn').onclick = function () { back(); };
  };

  // 服（特徴/学ラン）と色ちがい
  save.outfits = save.outfits || {};
  function outfitRow(x, i) {
    var L = KS.chars[x.char].look || {}, o = x.gakuran && !L.noGakuran, col = x.color || 0;
    var dots = [0, 1, 2, 3].map(function (k) {
      var lk = KS.resolveLook(KS.chars[x.char], k, o), hx = function (n) { return '#' + ('00000' + n.toString(16)).slice(-6); };
      // 上着の色と小物（エプロン・ネクタイなど）の色を半分ずつ
      return '<button class="cdot' + (k === col ? ' on' : '') + '" data-col="' + k + '" style="background:linear-gradient(135deg,' + hx(lk.top) + ' 50%,' + hx(lk.outfit === 'gakuran' ? lk.acc : (lk.acc !== 0x2b59c3 ? lk.acc : lk.bottom)) + ' 50%)"></button>';
    }).join('');
    return '<div class="ofit"><button data-of="0" class="' + (o ? '' : 'on') + '">特徴</button>' +
      (L.noGakuran ? '' : '<button data-of="1" class="' + (o ? 'on' : '') + '">' + (L.outfit === 'gakuran' ? '短ラン' : '学ラン') + '</button>') + '</div><div class="cdots">' + dots + '</div>';
  }

  // ---- キャラ選択 ----
  // slots: [{ char, cpu(0=人), lv }]
  ui.select = function (humans) {
    var slots = humans === 2 ? [{ char: null, cpu: 0 }, { char: null, cpu: 0 }] : [{ char: null, cpu: 0 }, { char: null, cpu: 1, lv: 3 }];
    if (save.last && save.last.humans === humans) slots = save.last.slots.map(function (x) { return Object.assign({}, x); });
    var active = 0;
    function render() {
      var grid = KS.charOrder.map(function (id) {
        var d = KS.chars[id], ok = unlocked(id);
        return '<button class="fbtn' + (ok ? '' : ' locked') + '" data-id="' + id + '">' + (ok ? '<img src="' + d.face + '"><span>' + d.name + '</span>' : '<b>？</b><span>' + d.unlock + '</span>') + '</button>';
      }).join('') + '<button class="fbtn" data-id="random"><b>?</b><span>おまかせ</span></button>';
      var sl = slots.map(function (x, i) {
        var d = x.char && KS.chars[x.char];
        return '<div class="slot' + (i === active ? ' on' : '') + '" data-i="' + i + '" style="--pc:' + KS.PCOLOR[i] + '">' +
          '<div class="who">' + (x.cpu ? 'CPU' : (i + 1) + 'P') + '</div>' +
          (d ? '<img src="' + d.face + '"><div class="nm">' + d.name + '</div><div class="ttl">' + (d.title || '') + '</div>' : '<div class="nm empty">えらんでね</div>') +
          (x.say ? '<div class="say">' + x.say + '</div>' : '') +
          (d ? outfitRow(x, i) : '') +
          (x.cpu ? '<div class="lv"><button data-lv="-1">−</button>Lv ' + x.lv + '<button data-lv="1">＋</button></div>' : '') +
          (x.cpu && slots.length > 2 ? '<button class="rm" data-rm="' + i + '">×</button>' : '') + '</div>';
      }).join('') + (slots.length < 4 ? '<button class="slot add">＋CPU</button>' : '');
      var ready = slots.every(function (x) { return x.char; });
      var s = show('<div class="selhead"><button class="btn gray small" data-a="back">もどる</button><h2>キャラクターをえらぶ</h2><button class="btn gray small" data-a="rules">ルール</button></div>' +
        '<div class="grid">' + grid + '</div><div class="slots">' + sl + '</div>' +
        '<div class="menu" style="margin-top:12px"><button class="btn' + (ready ? '' : ' gray') + '" data-a="go">' + (ready ? 'ステージをえらぶ ▶' : 'キャラをえらんでね') + '</button></div>');
      s.querySelectorAll('.fbtn').forEach(function (b) {
        b.onclick = function () {
          var id = b.dataset.id;
          if (id !== 'random' && !unlocked(id)) { KS.audio.sfx('select'); return; }
          if (id === 'random') { var pool = KS.charOrder.filter(unlocked); id = pool[(Math.random() * pool.length) | 0]; }
          var x = slots[active]; x.char = id; x.say = KS.chars[id].lines.select;
          var so = save.outfits[id] || {}; x.gakuran = !!so.gakuran; x.color = so.color || 0;
          // 同じキャラが重なったら色を変える
          while (slots.some(function (y) { return y !== x && y.char === id && (y.color || 0) === x.color && !!y.gakuran === x.gakuran; }) && x.color < 4) x.color++;
          x.color %= 4;
          if (KS.chars[id].voiceSelect) KS.audio.voice(KS.chars[id].voiceSelect); else KS.audio.sfx('decide');
          var next = slots.findIndex(function (y) { return !y.char; }); if (next >= 0) active = next;
          render();
        };
      });
      s.querySelectorAll('.slot[data-i]').forEach(function (el) { el.onclick = function (e) { if (e.target.closest('button')) return; active = +el.dataset.i; render(); }; });
      s.querySelectorAll('[data-lv]').forEach(function (b) { b.onclick = function () { var x = slots[+b.closest('.slot').dataset.i]; x.lv = Math.max(1, Math.min(9, x.lv + +b.dataset.lv)); render(); }; });
      function setOutfit(b, f) { var x = slots[+b.closest('.slot').dataset.i]; f(x); save.outfits[x.char] = { gakuran: x.gakuran, color: x.color }; store(); KS.audio.sfx('select'); render(); }
      s.querySelectorAll('[data-of]').forEach(function (b) { b.onclick = function () { setOutfit(b, function (x) { x.gakuran = b.dataset.of === '1'; }); }; });
      s.querySelectorAll('[data-col]').forEach(function (b) { b.onclick = function () { setOutfit(b, function (x) { x.color = +b.dataset.col; }); }; });
      s.querySelectorAll('[data-rm]').forEach(function (b) { b.onclick = function () { slots.splice(+b.dataset.rm, 1); active = Math.min(active, slots.length - 1); render(); }; });
      var add = s.querySelector('.add'); if (add) add.onclick = function () { slots.push({ char: null, cpu: 1, lv: 3 }); active = slots.length - 1; render(); };
      s.querySelector('[data-a=back]').onclick = ui.title;
      s.querySelector('[data-a=rules]').onclick = function () { ui.rules(render); };
      s.querySelector('[data-a=go]').onclick = function () {
        if (!ready) return;
        slots.forEach(function (x) { delete x.say; });
        save.last = { humans: humans, slots: slots }; store();
        KS.audio.sfx('decide'); ui.stageSelect(slots, humans);
      };
    }
    render();
  };

  // ---- ステージ選択 ----
  ui.stageSelect = function (slots, humans) {
    var html = KS.stageOrder.map(function (id) {
      var d = KS.stages[id], c0 = '#' + ('00000' + d.sky[0].toString(16)).slice(-6), c1 = '#' + ('00000' + d.sky[1].toString(16)).slice(-6);
      return '<button class="stagecard" data-id="' + id + '" style="background:linear-gradient(' + c0 + ',' + c1 + ')"><b>' + d.name + '</b><span>' + d.sub + '</span></button>';
    }).join('') + '<button class="stagecard" data-id="random" style="background:linear-gradient(#444,#111)"><b>おまかせ</b><span>ランダムに選ぶ</span></button>';
    var s = show('<div class="selhead"><button class="btn gray small" data-a="back">もどる</button><h2>ステージをえらぶ</h2><span></span></div><div class="stages">' + html + '</div>');
    s.querySelector('[data-a=back]').onclick = function () { ui.select(humans); };
    s.querySelectorAll('.stagecard').forEach(function (b) {
      b.onclick = function () {
        var id = b.dataset.id; if (id === 'random') id = KS.stageOrder[(Math.random() * KS.stageOrder.length) | 0];
        KS.audio.sfx('decide');
        ui.startMatch({ players: slots.map(function (x) { return { char: x.char, cpu: x.cpu ? x.lv : 0, color: x.color || 0, gakuran: !!x.gakuran }; }), stage: id, rules: save.rules, humans: humans });
      };
    });
  };

  ui.help = function () {
    var s = show('<h2>操作方法</h2><div class="help">' +
      '<b>PC（ひとり）</b>　移動：WASD／矢印　ジャンプ：スペース　A（攻撃）：J　B（必殺）：K　ガード：L　つかみ：U　スマッシュ：I＋方向　挑発：T<br>' +
      'ダッシュ：左右を2回すばやく押す　急降下：空中で下　すり抜け床から降りる：下<br>' +
      '<b>PC（ふたり）</b>　1P：WASD／F＝A G＝B スペース＝ジャンプ T＝ガード H＝つかみ Y＝スマッシュ　2P：矢印／．＝A ／＝B 右Shift＝ジャンプ ；＝ガード ’＝つかみ ，＝スマッシュ（テンキー1〜5,0でもOK）<br>' +
      '<b>スマホ（横向き）</b><div class="phonemap"><div class="pm-screen"><div class="pm-stick"><span>スティック</span></div>' +
      '<div class="pm-btns"><i class="pm big" style="--cx:140;--cy:128">A</i><i class="pm" style="--cx:50;--cy:110">B</i><i class="pm" style="--cx:226;--cy:82">ジャンプ</i>' +
      '<i class="pm gr" style="--cx:228;--cy:170">つかみ</i><i class="pm" style="--cx:66;--cy:196">ガード</i><i class="pm sm" style="--cx:150;--cy:222">スマッシュ</i><i class="pm spb" style="--cx:150;--cy:36">超必殺</i></div></div>' +
      '<ul><li>左半分のどこかをさわるとスティック</li><li>つかんだあと、スティックを倒した方向に投げる（前・後・上・下）</li>' +
      '<li>ガード中にスティック左右＝回避で転がる／下＝その場回避</li><li>空中でガード＝空中回避</li><li>ふっとばされて地面や壁に当たる直前にガード＝受け身</li></ul></div>' +
      '<b>ゲームパッド</b>　左スティック移動・下ボタンA・右/左ボタンB・上ボタンジャンプ・RB/トリガーでガード・LBつかみ・右スティックでスマッシュ<br>' +
      '<b>ワザ</b>　その場A＝弱（連打）／方向＋A＝強攻撃／ダッシュ中A＝ダッシュ攻撃／空中A＝空中攻撃5種／B＋方向＝必殺4種<br>' +
      '<b>受け身</b>　ふっとんで床・壁にぶつかる直前にガード（左右を入れると転がって起きる）。ふっとび中にスティックを倒すと飛ぶ向きを少しずらせる<br>' +
      '<b>ワザ見本</b>　URLの最後に ?moves=1&chars=satake のように付けると、そのキャラが全部のワザを順番に見せます<br>' +
      '<b>スマッシュの出し方（3通り）</b>　①スティックをはじくのと同時にA　②Aを押しっぱなし（PC：J長押し／スマホ：Aボタン長押し）。方向を入れながらで上・下スマッシュ、その場なら横スマッシュ　③スマッシュボタン（PC：I／パッド：右スティック／スマホ：スマッシュボタン）＋方向<br>' +
      'ためている間は体が光ってふるえ、足もとにゲージが出ます。約1秒で最大、はなすと発射（最大で1.4倍）<br>' +
      '<b>超必殺技</b>　攻撃を当てる・受けるとゲージがたまり、まんタンで体が光ります。B＋ガード（スマホ：光る超必殺ボタン／パッド：RB＋B）で発動。ルールで「なし」にもできます' +
      '</div><div class="menu"><button class="btn gray" data-a="back">もどる</button></div>');
    s.querySelector('[data-a=back]').onclick = function () { ui.title(); };
  };

  // ---- 試合 ----
  ui.startMatch = function (opts) {
    ui.lastOpts = opts;
    if (KS.Title) KS.Title.stop();
    if (Q.get('meter') === 'full') opts.players.forEach(function (p) { p.meter = 100; }); // 確認用：はじめからゲージまんタン
    hideScreens();
    game = new KS.Game(opts);
    var humans = opts.players.filter(function (p) { return !p.cpu; }).length;
    var hi = 0;
    ctrls = opts.players.map(function (p, i) {
      if (p.cpu) return new KS.AI(p.cpu);
      if (humans >= 2) return KS.Input.controller(hi++ === 0 ? ['kb:left', 'pad:0', 'touch:'] : ['kb:right', 'pad:1']);
      return KS.Input.controller(['kb:solo', 'pad:0', 'pad:1', 'touch:']);
    });
    rend.winFocus = null; rend.showFocus = null; rend.setup(game); KS.game = game;
    buildHud();
    hud.classList.remove('hidden');
    touchEl.classList.toggle('hidden', !isTouch || humans === 0);
    paused = false; endT = 0;
    freeze = Q.get('ff') ? 0 : 150; // 3・2・1・GO
    if (Q.get('ff')) for (var i = 0; i < +Q.get('ff'); i++) stepGame();
  };

  function stepGame() {
    var inputs = ctrls.map(function (c, i) { return c instanceof KS.AI || c instanceof KS.Showcase ? c.poll(game.fighters[i], game) : c.poll(); });
    game.step(inputs);
  }

  function buildHud() {
    var html = '';
    game.fighters.forEach(function (f, i) {
      html += '<div class="card" id="card' + i + '" style="--pc:' + KS.PCOLOR[i] + '"><div class="plate"></div>' +
        '<img class="face" src="' + f.def.face + '"><div class="stocks"></div><div class="pct">0<small>%</small></div>' +
        (game.rules.supers !== false ? '<div class="meter"><i></i></div>' : '') +
        '<div class="name">' + f.def.name + (f.cpu ? ' CPU' + (f.cpu > 0 ? f.cpu : '') : '') + '</div></div>';
    });
    $('#cards').innerHTML = html;
    $('#timer').textContent = '';
    updateHud(true);
  }

  var hudCache = [];
  function updateHud(force) {
    game.fighters.forEach(function (f, i) {
      var c = $('#card' + i), p = Math.floor(f.pct), mt = Math.floor(f.meter), key = p + '/' + f.stocks + '/' + f.dead + '/' + mt;
      if (!force && hudCache[i] === key) return;
      hudCache[i] = key;
      var pe = c.querySelector('.pct');
      pe.innerHTML = (f.dead && f.stocks <= 0 ? '−' : p) + '<small>%</small>';
      var hue = Math.max(0, 60 - p * 0.45), light = Math.max(35, 100 - p * 0.35);
      pe.style.color = 'hsl(' + hue + ',100%,' + light + '%)';
      var st = '';
      if (f.stocks !== Infinity) for (var k = 0; k < Math.min(f.stocks, 6); k++) st += '<img src="' + f.def.face + '">';
      else st = '<span style="font-size:14px">' + (f.score >= 0 ? '+' : '') + f.score + '</span>';
      c.querySelector('.stocks').innerHTML = st;
      c.classList.toggle('out', f.stocks <= 0);
      var me = c.querySelector('.meter i'); if (me) { me.style.width = mt + '%'; c.classList.toggle('full', mt >= 100); }
    });
    hud.classList.toggle('cutin', !!game.cutin);
    var me0 = game.fighters.filter(function (f) { return !f.cpu; })[0], spb = touchEl.querySelector('[data-btn=sp]');
    if (spb) spb.classList.toggle('ready', !!(me0 && me0.canSuper()));
    if (game.rules.mode === 'time') { var s = Math.max(0, Math.ceil(game.timeLeft / 60)); $('#timer').textContent = Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  }

  var bannerT = null;
  function banner(text, ms) {
    var b = $('#banner'); b.textContent = text; b.classList.add('show');
    clearTimeout(bannerT); bannerT = setTimeout(function () { b.classList.remove('show'); }, ms || 900);
  }
  ui.banner = banner;

  ui.onEvent = function (e, g) {
    if (e.type === 'hit') { var c = $('#card' + e.a.slot); if (c) { c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); } }
    if (e.type === 'end') { banner('GAME SET', 2200); endT = 150; }
  };

  // ---- 結果 ----
  ui.results = function () {
    var g = game, w = g.winner, humans = g.fighters.filter(function (f) { return !f.cpu; });
    // 勝利数と解放
    var before = { miyata: unlocked('miyata'), mukai: unlocked('mukai') };
    if (humans.length === 1 && g.fighters.length > 1 && !w.cpu) {
      save.cpuWins++;
      if (w.id === 'miyata') save.miyataWins++;
      store();
    }
    var news = ['miyata', 'mukai'].filter(function (id) { return !before[id] && unlocked(id); });
    // 勝ちポーズ：勝ったキャラだけステージの真ん中でアップに
    var st = g.stage.solids[0];
    w.dead = false; w.x = (st.x1 + st.x2) / 2; w.y = st.y; w.facing = 1; w.state = 'idle'; w.buffs = {}; w.winPose = true;
    rend.winFocus = w;
    rend.bubble(w, w.def.lines.win, 2.6, 2.4, 1e6);
    hud.classList.add('hidden'); touchEl.classList.add('hidden');
    var rows = g.ranking.map(function (f, i) {
      return '<tr><td>' + (i + 1) + '</td><td class="nm"><img src="' + f.def.face + '"> ' + f.def.name + (f.cpu ? ' <small>CPU</small>' : '') + '</td><td>' + Math.round(f.dealt) + '%</td><td>' + f.kos + '</td><td>' + f.falls + '</td></tr>';
    }).join('');
    var s = show('<div class="result"><h2 style="color:' + KS.PCOLOR[w.slot] + '">' + w.def.name + ' の勝ち！</h2>' +
      '<table><tr><th>順位</th><th></th><th>与えたダメージ</th><th>撃墜</th><th>場外</th></tr>' + rows + '</table>' +
      news.map(function (id) { return '<div class="unlock">★ 隠しキャラ「' + KS.chars[id].name + '」が使えるようになった！</div>'; }).join('') +
      '<div class="menu row"><button class="btn" data-a="again">もう一回</button><button class="btn blue" data-a="sel">キャラ選択へ</button><button class="btn gray" data-a="title">タイトルへ</button></div></div>', 'clear result-bg');
    s.querySelector('[data-a=again]').onclick = function () { ui.startMatch(ui.lastOpts); };
    s.querySelector('[data-a=sel]').onclick = function () { rend.winFocus = null; ui.select(ui.lastOpts.humans || 1); };
    s.querySelector('[data-a=title]').onclick = function () { rend.winFocus = null; ui.title(); };
  };

  // ---- ポーズ ----
  function togglePause() {
    if (!game || game.over) return;
    paused = !paused;
    if (paused) {
      var s = show('<h2>ポーズ</h2><div class="menu"><button class="btn" data-a="go">つづける</button><button class="btn gray" data-a="quit">やめる</button></div>', 'clear');
      s.querySelector('[data-a=go]').onclick = togglePause;
      s.querySelector('[data-a=quit]').onclick = function () { paused = false; ui.title(); };
    } else hideScreens();
  }
  $('#pauseBtn').onclick = togglePause;
  window.addEventListener('keydown', function (e) { if (e.code === 'Escape' || e.code === 'KeyP' && !game) togglePause(); });

  // ---- メニューを矢印キー・ゲームパッドで動かす ----
  var navCur = null;
  function navItems() { return [].slice.call(screens.querySelectorAll('button, .navi')).filter(function (b) { return b.offsetParent && !b.disabled; }); }
  function navMove(dx, dy) {
    var items = navItems(); if (!items.length) return;
    if (!navCur || items.indexOf(navCur) < 0) { navCur = items[0]; }
    else {
      var r0 = navCur.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2, best = null, bd = 1e9;
      items.forEach(function (b) {
        if (b === navCur) return;
        var r = b.getBoundingClientRect(), x = r.left + r.width / 2 - cx, y = r.top + r.height / 2 - cy;
        var along = x * dx + y * dy, side = Math.abs(x * dy) + Math.abs(y * dx);
        if (along <= 2) return;
        var d = along + side * 2.5; if (d < bd) { bd = d; best = b; }
      });
      if (best) navCur = best;
    }
    items.forEach(function (b) { b.classList.toggle('kfocus', b === navCur); });
    if (navCur.scrollIntoView) navCur.scrollIntoView({ block: 'nearest' });
    KS.audio.sfx('select');
  }
  function navPress() {
    if (!navCur || !document.body.contains(navCur)) return navMove(0, 0);
    function sigOf(x) { return (x.dataset.k || '') + (x.dataset.v || '') + (x.dataset.q || '') + (x.dataset.id || x.dataset.a || x.dataset.go || x.dataset.of || x.dataset.col || x.dataset.lv || x.textContent); }
    var b = navCur, sig = sigOf(b);
    b.click();
    // 押したあと画面が描き直されても同じボタンにフォーカスを残す
    var same = navItems().filter(function (x) { return sigOf(x) === sig; });
    navCur = same[0] || null; if (navCur) navCur.classList.add('kfocus');
  }
  KS.menuNav = { move: navMove, press: navPress, focus: function (el) { navItems().forEach(function (b) { b.classList.remove('kfocus'); }); navCur = el; if (el) el.classList.add('kfocus'); }, back: function () { var b = screens.querySelector('[data-a=back]'); if (b) b.click(); } };
  window.addEventListener('keydown', function (e) {
    if (screens.classList.contains('hidden') || !screens.innerHTML) return;
    if (KS.menuKey && KS.menuKey(e)) return;
    var k = e.code;
    if (k === 'ArrowUp') navMove(0, -1); else if (k === 'ArrowDown') navMove(0, 1);
    else if (k === 'ArrowLeft') navMove(-1, 0); else if (k === 'ArrowRight') navMove(1, 0);
    else if (k === 'Enter' || k === 'Space' || k === 'KeyJ') { if (navCur) { e.preventDefault(); navPress(); } else navMove(0, 0); }
    else if (k === 'Backspace' || k === 'KeyK') KS.menuNav.back();
    else return;
    e.preventDefault();
  });
  var padPrev = {};
  function padMenu() {
    if (screens.classList.contains('hidden') || !screens.innerHTML) return;
    var pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (var i = 0; i < pads.length; i++) {
      var p = pads[i]; if (!p) continue;
      var st = { u: p.axes[1] < -0.6 || (p.buttons[12] && p.buttons[12].pressed), d: p.axes[1] > 0.6 || (p.buttons[13] && p.buttons[13].pressed),
        l: p.axes[0] < -0.6 || (p.buttons[14] && p.buttons[14].pressed), r: p.axes[0] > 0.6 || (p.buttons[15] && p.buttons[15].pressed),
        a: p.buttons[0] && p.buttons[0].pressed, b: p.buttons[1] && p.buttons[1].pressed, s: p.buttons[9] && p.buttons[9].pressed };
      var pv = padPrev[i] || {};
      if (st.u && !pv.u) navMove(0, -1); if (st.d && !pv.d) navMove(0, 1); if (st.l && !pv.l) navMove(-1, 0); if (st.r && !pv.r) navMove(1, 0);
      if ((st.a && !pv.a) || (st.s && !pv.s)) { if (KS.menuPad && KS.menuPad()) {} else navPress(); }
      if (st.b && !pv.b) KS.menuNav.back();
      padPrev[i] = st;
    }
  }
  var padStart = false;

  // ---- ループ（固定60fps で進めて、毎フレーム描く） ----
  function loop() {
    requestAnimationFrame(loop);
    // rAF の時刻は古いことがあるので performance.now を使う（マイナスにしない）
    var now = performance.now(), dt = Math.max(0, Math.min(100, now - last)); last = now;
    padMenu();
    if (!game && KS.titleTick) KS.titleTick(dt);
    if (game) {
      var pads = navigator.getGamepads ? navigator.getGamepads() : [];
      var st = pads && pads[0] && pads[0].buttons[9] && pads[0].buttons[9].pressed;
      if (st && !padStart) togglePause(); padStart = st;
      if (!paused) {
        acc += dt;
        while (acc >= 1000 / 60) {
          acc -= 1000 / 60;
          if (freeze > 0) {
            freeze--;
            if (freeze === 149) banner('3', 600); if (freeze === 100) banner('2', 600); if (freeze === 50) banner('1', 600); if (freeze === 0) banner('GO!', 700);
            continue;
          }
          if (game.over) { if (endT > 0 && --endT === 0) { ui.results(); break; } continue; }
          var sc = KS.showcase; if (sc && sc.held) { acc = 0; break; } // 確認用：見本を止めてスクショ
          stepGame();
          if (sc && sc.stopAt && sc.stopAt(game)) { sc.held = true; sc.stopAt = null; }
        }
        updateHud();
      } else acc = 0;
      rend.draw(dt);
    }
  }
  requestAnimationFrame(loop);

  // ---- URLで直接はじめる（確認・スクショ用）：?chars=a,b&cpu=1,1&lv=5&stage=rooftop&ff=フレーム数 ----
  if (Q.get('chars') || Q.get('stage') || Q.get('moves')) {
    var show = Q.get('moves') === '1';
    var cs = (Q.get('chars') || 'yusuke,kano').split(','), lv = show ? -1 : Q.get('lv') != null ? +Q.get('lv') : 5, allCpu = Q.get('cpu') === 'all';
    if (show && cs.length < 2) cs.push(cs[0] === 'kano' ? 'yusuke' : 'kano');
    ui.startMatch({ players: cs.map(function (c, i) { return { char: c, cpu: allCpu || i > 0 ? (lv || -1) : 0, color: +(Q.get('color') || 0), gakuran: Q.get('outfit') === 'gakuran' }; }), stage: Q.get('stage') || 'rooftop',
      rules: { mode: Q.get('mode') || 'stock', stocks: +(Q.get('stocks') || 3), items: show ? false : Q.get('items') !== '0', itemRate: +(Q.get('itemRate') || KS.CONFIG.rules.itemRate), supers: Q.get('supers') !== '0' }, seed: +(Q.get('seed') || 0) || undefined });
    if (show) { // ワザ見本：1Pを自動操作にして、上にワザ名を出す
      var lab = document.createElement('div'); lab.id = 'moveshow'; document.body.appendChild(lab);
      ctrls[0] = new KS.Showcase(lab); freeze = 0; rend.showFocus = game.fighters[0];
    }
  } else ui.title();
})();
