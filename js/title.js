// タイトル画面：夕方の校門前（3D）・キャラが1人ずつ飛びこんで並ぶ・金属の3Dロゴ・PRESS START・傾いたメニューカード・BGM
(function () {
  var Title = KS.Title = { started: false };
  var tg = null, t0 = 0, lineup = [], bgm = null;

  function isTouch() { return window.matchMedia && matchMedia('(pointer: coarse)').matches; }

  // ---- 3Dの背景とキャラの登場 ----
  function build3D(rend, skip) {
    var chars = KS.charOrder.filter(KS.unlocked);
    tg = new KS.Game({ players: chars.map(function (c, i) { return { char: c, cpu: 1, color: 0 }; }), stage: 'gate', rules: { items: false } });
    rend.setup(tg, { evening: true, noProps: true }); rend.hideTags = true; KS.game = null;
    var n = chars.length, span = Math.min(17, n * 1.45);
    lineup = tg.fighters.map(function (f, i) {
      var tx = -span / 2 + span * (i + 0.5) / n, from = i % 2 ? 1 : -1;
      f.x = from * 16; f.y = 8; f.facing = 1; f.state = 'air'; f.silhouette = true; f.winPose = false;
      return { f: f, tx: tx, sx: from * 16, delay: 0.12 * i, landed: false };
    });
    t0 = performance.now() / 1000;
    if (skip) t0 -= 10;
    rend.camOverride = function (cam) {
      var t = performance.now() / 1000;
      var zoom = Math.pow(Math.max(1, 1.5 / cam.aspect), 0.85); // 縦画面では引いて全員を入れる
      cam.position.set(Math.sin(t * 0.12) * 5 / zoom, 3.2 + Math.sin(t * 0.07) * 0.4, 21 * zoom);
      cam.lookAt(Math.sin(t * 0.12) * 2.2, 2.4, 0);
    };
    KS.titleTick = function (dt) {
      var t = performance.now() / 1000 - t0;
      tg.frame++;
      lineup.forEach(function (L) {
        var f = L.f, k = (t - L.delay) / 0.55;
        if (k < 0) { f.x = L.sx; f.y = 30; return; }
        if (k >= 1) {
          if (!L.landed) { L.landed = true; f.silhouette = false; f.state = 'idle'; f.winPose = true; f.x = L.tx; f.y = 0; f.grounded = true; rend.puff(f.x, 0, 0.5); if (t < 4) KS.audio.sfx('pop'); }
          return;
        }
        f.x = L.sx + (L.tx - L.sx) * k; f.y = Math.max(0, 7 * (1 - k) + 6 * k * (1 - k));
      });
      rend.draw(dt);
    };
  }

  // ---- BGM：明るい短いループ（Web Audioで作る。最初のタップのあとに鳴らす） ----
  function startBGM() {
    var A = KS.audio, ctx = A.ctx && A.ctx(); if (!ctx || bgm) return;
    var out = ctx.createGain(); out.gain.value = 0.55; out.connect(A.master());
    var N = A.NOTE, step = 0.19, bar = step * 8;
    // メロディ（オリジナル）：[音（MIDI）, 何拍目（8分）, 長さ（8分）]
    var mel = [[72, 0, 1], [74, 1, 1], [76, 2, 2], [79, 4, 1], [76, 5, 1], [74, 6, 2], [72, 8, 1], [74, 9, 1], [76, 10, 1], [77, 11, 1], [79, 12, 3], [81, 15, 1],
      [79, 16, 1], [77, 17, 1], [76, 18, 2], [74, 20, 1], [72, 21, 1], [69, 22, 2], [71, 24, 1], [72, 25, 1], [74, 26, 1], [76, 27, 1], [74, 28, 2], [79, 30, 2]];
    var bass = [48, 48, 45, 45, 41, 41, 43, 43]; // C C A A F F G G（2拍ずつ）
    var chords = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]];
    function noiseHit(at, dur, vol, hp) {
      var n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      var s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
      s.buffer = b; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(out); s.start(ctx.currentTime + at);
    }
    function kick(at) { var t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.2); }
    function loop() {
      if (!bgm) return;
      var lead = 0.05;
      mel.forEach(function (m) { A.note(N(m[0]), lead + m[1] * step, m[2] * step * 0.95, 'square', 0.05, out); });
      bass.forEach(function (b, i) { for (var k = 0; k < 4; k++) A.note(N(b - 12 + (k % 2 ? 12 : 0)), lead + (i * 4 + k) * step, step * 0.9, 'triangle', 0.13, out); });
      chords.forEach(function (c, i) { [2, 6].forEach(function (off) { c.forEach(function (n) { A.note(N(n), lead + i * 8 * step + off * step, step * 0.7, 'square', 0.018, out); }); }); });
      for (var s = 0; s < 32; s++) { if (s % 4 === 0) kick(lead + s * step); if (s % 8 === 4) noiseHit(lead + s * step, 0.12, 0.25, 1500); noiseHit(lead + s * step, 0.03, 0.06, 7000); }
      bgm.timer = setTimeout(loop, bar * 4 * 1000 - 20);
    }
    bgm = { out: out }; loop();
  }
  function stopBGM() {
    if (!bgm) return; clearTimeout(bgm.timer);
    var ctx = KS.audio.ctx(); if (ctx) { bgm.out.gain.setValueAtTime(bgm.out.gain.value, ctx.currentTime); bgm.out.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4); }
    var o = bgm.out; setTimeout(function () { o.disconnect(); }, 600); bgm = null;
  }
  Title.stop = function () { stopBGM(); KS.titleTick = null; KS.menuKey = null; KS.menuPad = null; };

  // ---- 画面（ロゴ・PRESS START・メニュー・右下の状況） ----
  Title.open = function (ui, save) {
    var rend = KS.rend, intro = !Title.started;
    build3D(rend, !intro);
    var U = KS.CONFIG.unlock;
    function hiddenFace(id, ok, need) {
      var d = KS.chars[id];
      return '<div class="hface' + (ok ? ' ok' : '') + '"><img src="' + d.face + '"><span>' + (ok ? d.name : need) + '</span></div>';
    }
    var status = '<div class="tstatus"><div class="wins">CPU戦の勝利数 <b>' + save.cpuWins + '</b></div><div class="hfaces">' +
      hiddenFace('miyata', KS.unlocked('miyata'), 'あと' + Math.max(0, U.miyata - save.cpuWins) + '勝') +
      hiddenFace('mukai', KS.unlocked('mukai'), KS.unlocked('miyata') ? '宮田に' + Math.max(0, U.mukai - save.miyataWins) + '勝' : '？？？') + '</div></div>';
    var logo = '<div class="logo3d" data-text="啓明大乱闘"><span>啓明大乱闘</span></div><div class="logo-sub"><i></i><em>KEIMEI DAIRANTO</em><i></i></div>';
    var cards = [['1', 'ひとりで', 'CPUと対戦', '-5deg', 'red'], ['2', 'ふたりで', '1台で対戦', '3deg', 'blue'], ['rules', 'ルール', 'ストック・画質など', '-3deg', 'gray'], ['help', '操作方法', 'スマッシュ・超必殺', '4deg', 'gray']]
      .map(function (c) { return '<button class="tcard ' + c[4] + '" data-go="' + c[0] + '" style="--r:' + c[3] + '"><b>' + c[1] + '</b><small>' + c[2] + '</small></button>'; }).join('');
    var s = ui.show('<div class="tlogo">' + logo + '</div><div class="press">' + (isTouch() ? 'TAP TO START' : 'PRESS START') + '</div>' +
      '<div class="tmenu">' + cards + '</div>' + status, 'titlescr' + (intro ? ' intro' : ' ready'));
    var lg = s.querySelector('.tlogo');
    s.querySelector('[data-go="1"]').onclick = function () { KS.audio.sfx('decide'); ui.select(1); };
    s.querySelector('[data-go="2"]').onclick = function () { KS.audio.sfx('decide'); ui.select(2); };
    s.querySelector('[data-go=rules]').onclick = function () { ui.rules(ui.title); };
    s.querySelector('[data-go=help]').onclick = ui.help;

    var phase = intro ? 'intro' : 'menu';
    function slam() {
      phase = 'press'; s.classList.add('slammed'); lg.classList.add('slam');
      KS.audio.sfx('big');
      setTimeout(function () { sparks(lg); }, 230);
    }
    function toMenu() {
      if (phase === 'menu') return;
      phase = 'menu'; Title.started = true; save.introSeen = true; ui.store();
      KS.audio.unlock(); startBGM(); KS.audio.sfx('decide');
      shatter(lg);
      s.classList.add('ready');
      var first = s.querySelector('.tcard'); KS.menuNav.focus(first);
    }
    if (intro) {
      var tSlam = setTimeout(slam, Math.min(2600, 600 + lineup.length * 120 + 600));
      s.onclick = function (e) {
        if (phase === 'intro') { if (save.introSeen) { clearTimeout(tSlam); t0 -= 10; slam(); } KS.audio.unlock(); return; }
        if (phase === 'press' && !e.target.closest('.tcard')) toMenu();
      };
      KS.menuKey = function (e) { if (phase === 'menu') return false; if (phase === 'intro') { if (save.introSeen) { clearTimeout(tSlam); t0 -= 10; slam(); } } else toMenu(); e.preventDefault(); return true; };
      KS.menuPad = function () { if (phase === 'menu') return false; if (phase === 'intro') { if (save.introSeen) { clearTimeout(tSlam); t0 -= 10; slam(); } } else toMenu(); return true; };
    } else {
      KS.menuKey = null; KS.menuPad = null; startBGM();
      KS.menuNav.focus(s.querySelector('.tcard'));
    }
  };

  // ロゴが着地したときの火花
  function sparks(el) {
    for (var i = 0; i < 26; i++) {
      var sp = document.createElement('i'); sp.className = 'tspark';
      var a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 260;
      sp.style.setProperty('--dx', Math.cos(a) * d + 'px'); sp.style.setProperty('--dy', (Math.sin(a) * d * 0.6 + 40) + 'px');
      sp.style.left = (20 + Math.random() * 60) + '%'; sp.style.animationDelay = (Math.random() * 0.08) + 's';
      el.appendChild(sp); setTimeout(function (x) { x.remove(); }.bind(null, sp), 900);
    }
  }
  // PRESS START でロゴが割れる
  function shatter(el) {
    var logo = el.querySelector('.logo3d'), box = logo.getBoundingClientRect();
    var cols = 5, rows = 3;
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      var p = logo.cloneNode(true); p.classList.add('shard');
      var x0 = c / cols * 100, x1 = (c + 1) / cols * 100, y0 = r / rows * 100, y1 = (r + 1) / rows * 100, j = function () { return (Math.random() - 0.5) * 8; };
      p.style.clipPath = 'polygon(' + (x0 + j()) + '% ' + y0 + '%,' + (x1 + j()) + '% ' + (y0 + j()) + '%,' + x1 + '% ' + (y1 + j()) + '%,' + (x0 + j()) + '% ' + y1 + '%)';
      p.style.setProperty('--sx', ((c - cols / 2 + 0.5) * 140 + (Math.random() - 0.5) * 80) + 'px');
      p.style.setProperty('--sy', ((r - rows / 2 + 0.5) * 120 + 80 + Math.random() * 120) + 'px');
      p.style.setProperty('--sr', ((Math.random() - 0.5) * 120) + 'deg');
      el.appendChild(p); setTimeout(function (x) { x.remove(); }.bind(null, p), 900);
    }
    logo.classList.add('broken');
  }
})();
