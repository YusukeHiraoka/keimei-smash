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
      '</div><div class="menu"><button class="btn gray">もどる</button></div>');
    s.querySelectorAll('.chip').forEach(function (b) {
      b.onclick = function () { var v = b.dataset.v; r[b.dataset.k] = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v; store(); KS.audio.sfx('select'); ui.rules(back); };
    });
    s.querySelector('.btn').onclick = back;
  };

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
          if (KS.chars[id].voiceSelect) KS.audio.voice(KS.chars[id].voiceSelect); else KS.audio.sfx('decide');
          var next = slots.findIndex(function (y) { return !y.char; }); if (next >= 0) active = next;
          render();
        };
      });
      s.querySelectorAll('.slot[data-i]').forEach(function (el) { el.onclick = function (e) { if (e.target.closest('button')) return; active = +el.dataset.i; render(); }; });
      s.querySelectorAll('[data-lv]').forEach(function (b) { b.onclick = function () { var x = slots[+b.closest('.slot').dataset.i]; x.lv = Math.max(1, Math.min(9, x.lv + +b.dataset.lv)); render(); }; });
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
        ui.startMatch({ players: slots.map(function (x) { return { char: x.char, cpu: x.cpu ? x.lv : 0 }; }), stage: id, rules: save.rules, humans: humans });
      };
    });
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
    var hi = 0;
    ctrls = opts.players.map(function (p, i) {
      if (p.cpu) return new KS.AI(p.cpu);
      if (humans >= 2) return KS.Input.controller(hi++ === 0 ? ['kb:left', 'pad:0', 'touch:'] : ['kb:right', 'pad:1']);
      return KS.Input.controller(['kb:solo', 'pad:0', 'pad:1', 'touch:']);
    });
    rend.winFocus = null; rend.setup(game); KS.game = game;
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
      rules: { mode: Q.get('mode') || 'stock', stocks: +(Q.get('stocks') || 3), items: Q.get('items') !== '0', itemRate: +(Q.get('itemRate') || KS.CONFIG.rules.itemRate) }, seed: +(Q.get('seed') || 0) || undefined });
  } else ui.title();
})();
