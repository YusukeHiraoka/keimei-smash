// 画面の流れ（タイトル→試合→結果）とゲームループ・HUD
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var Q = new URLSearchParams(location.search);
  var rend = KS.rend = new KS.Renderer($('#view'));
  var screens = $('#screens'), hud = $('#hud'), touchEl = $('#touch');
  var isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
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

  // ---- タイトル ----
  ui.title = function () {
    game = null; hud.classList.add('hidden'); touchEl.classList.add('hidden');
    var s = show('<div class="title">啓明大乱闘</div><div class="subtitle">KEIMEI DAIRANTO</div>' +
      '<div class="menu"><button class="btn" data-go="cpu">ひとりで（CPUと対戦）</button>' +
      '<button class="btn blue" data-go="help">操作方法</button></div>');
    s.querySelector('[data-go=cpu]').onclick = function () { ui.startMatch({ players: [{ char: '_base' }, { char: '_base', cpu: 3 }], stage: 'rooftop' }); };
    s.querySelector('[data-go=help]').onclick = ui.help;
  };

  ui.help = function () {
    var s = show('<h2>操作方法</h2><div class="help">' +
      '<b>PC（ひとり）</b>　移動：WASD／矢印　ジャンプ：スペース　A（攻撃）：J　B（必殺）：K　ガード：L　つかみ：U　スマッシュ：I＋方向　挑発：T<br>' +
      'ダッシュ：左右を2回すばやく押す　急降下：空中で下　すり抜け床から降りる：下<br>' +
      '<b>PC（ふたり）</b>　1P：WASD／F＝A G＝B スペース＝ジャンプ T＝ガード H＝つかみ Y＝スマッシュ　2P：矢印／．＝A ／＝B 右Shift＝ジャンプ ；＝ガード ’＝つかみ ，＝スマッシュ（テンキー1〜5,0でもOK）<br>' +
      '<b>スマホ</b>　左半分をさわるとスティック。右にA・B・ジャンプ・ガード。スティックをはじく＋A＝スマッシュ、ガード＋A＝つかみ<br>' +
      '<b>ゲームパッド</b>　左スティック移動・下ボタンA・右/左ボタンB・上ボタンジャンプ・RB/トリガーでガード・LBつかみ・右スティックでスマッシュ<br>' +
      '<b>ワザ</b>　その場A＝弱（連打）／方向＋A＝強攻撃／はじき＋A＝スマッシュ（押し続けるとため）／ダッシュ中A＝ダッシュ攻撃／空中A＝空中攻撃5種／B＋方向＝必殺4種' +
      '</div><div class="menu"><button class="btn gray">もどる</button></div>');
    s.querySelector('button').onclick = ui.title;
  };

  // ---- 試合 ----
  ui.startMatch = function (opts) {
    ui.lastOpts = opts;
    hideScreens();
    game = new KS.Game(opts);
    var humans = opts.players.filter(function (p) { return !p.cpu; }).length;
    ctrls = opts.players.map(function (p, i) {
      if (p.cpu) return new KS.AI(p.cpu);
      if (humans >= 2) return KS.Input.controller(i === 0 ? ['kb:left', 'pad:0', 'touch:'] : ['kb:right', 'pad:1']);
      return KS.Input.controller(['kb:solo', 'pad:0', 'pad:1', 'touch:']);
    });
    rend.setup(game); KS.game = game;
    buildHud();
    hud.classList.remove('hidden');
    touchEl.classList.toggle('hidden', !isTouch || humans === 0);
    paused = false; endT = 0;
    freeze = Q.get('ff') ? 0 : 150; // 3・2・1・GO
    if (Q.get('ff')) for (var i = 0; i < +Q.get('ff'); i++) stepGame();
  };

  function stepGame() {
    var inputs = ctrls.map(function (c, i) { return c instanceof KS.AI ? c.poll(game.fighters[i], game) : c.poll(); });
    game.step(inputs);
  }

  function buildHud() {
    var html = '';
    game.fighters.forEach(function (f, i) {
      html += '<div class="card" id="card' + i + '" style="--pc:' + KS.PCOLOR[i] + '"><div class="plate"></div>' +
        '<img class="face" src="' + f.def.face + '"><div class="stocks"></div><div class="pct">0<small>%</small></div>' +
        '<div class="name">' + f.def.name + (f.cpu ? ' CPU' + (f.cpu > 0 ? f.cpu : '') : '') + '</div></div>';
    });
    $('#cards').innerHTML = html;
    $('#timer').textContent = '';
    updateHud(true);
  }

  var hudCache = [];
  function updateHud(force) {
    game.fighters.forEach(function (f, i) {
      var c = $('#card' + i), p = Math.floor(f.pct), key = p + '/' + f.stocks + '/' + f.dead;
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
    });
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
    var g = game, w = g.winner;
    hud.classList.add('hidden'); touchEl.classList.add('hidden');
    var rows = g.ranking.map(function (f, i) {
      return '<tr><td>' + (i + 1) + '位</td><td><img src="' + f.def.face + '" style="width:40px;vertical-align:middle"> ' + f.def.name + '</td><td>' + Math.round(f.dealt) + '%</td><td>' + f.kos + '</td><td>' + f.falls + '</td></tr>';
    }).join('');
    var s = show('<h2>' + w.def.name + ' の勝ち！</h2><table class="help" style="width:100%;max-width:560px"><tr><th></th><th></th><th>与えたダメージ</th><th>撃墜</th><th>場外</th></tr>' + rows + '</table>' +
      '<div class="menu"><button class="btn" data-a="again">もう一回</button><button class="btn gray" data-a="title">タイトルへ</button></div>', 'clear');
    s.querySelector('[data-a=again]').onclick = function () { ui.startMatch(ui.lastOpts); };
    s.querySelector('[data-a=title]').onclick = ui.title;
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
  var padStart = false;

  // ---- ループ（固定60fps で進めて、毎フレーム描く） ----
  function loop() {
    requestAnimationFrame(loop);
    // rAF の時刻は古いことがあるので performance.now を使う（マイナスにしない）
    var now = performance.now(), dt = Math.max(0, Math.min(100, now - last)); last = now;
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
          stepGame();
        }
        updateHud();
      } else acc = 0;
      rend.draw(dt);
    }
  }
  requestAnimationFrame(loop);

  // ---- URLで直接はじめる（確認・スクショ用）：?chars=a,b&cpu=1,1&lv=5&stage=rooftop&ff=フレーム数 ----
  if (Q.get('chars')) {
    var cs = Q.get('chars').split(','), lv = Q.get('lv') != null ? +Q.get('lv') : 5, allCpu = Q.get('cpu') === 'all';
    ui.startMatch({ players: cs.map(function (c, i) { return { char: c, cpu: allCpu || i > 0 ? (lv || -1) : 0 }; }), stage: Q.get('stage') || 'rooftop',
      rules: { mode: Q.get('mode') || 'stock', stocks: +(Q.get('stocks') || 3), items: Q.get('items') !== '0' }, seed: +(Q.get('seed') || 0) || undefined });
  } else ui.title();
})();
