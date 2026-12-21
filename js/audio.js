// 音：効果音はその場で合成（オリジナル）。ボイスは重ならないように1本ずつ鳴らす
(function () {
  var ctx = null, master = null, voiceEl = null, voiceBusy = false;
  var VOICES = { horakoiyo: 'assets/voices/endo_horakoiyo.mp3', nandeinno: 'assets/voices/endo_nandeinno.mp3', abunai: 'assets/voices/abunai.mp3' };
  var cache = {};

  function unlock() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    for (var k in VOICES) if (!cache[k]) { cache[k] = new Audio(VOICES[k]); cache[k].preload = 'auto'; }
  }
  ['touchstart', 'mousedown', 'keydown'].forEach(function (ev) { window.addEventListener(ev, unlock, { passive: true }); });

  function tone(freq, dur, type, vol, slide) {
    if (!ctx) return;
    var t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(vol || 0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur);
  }
  function noise(dur, vol, hp) {
    if (!ctx) return;
    var n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = hp || 400;
    s.buffer = b; g.gain.value = vol || 0.3; s.connect(f); f.connect(g); g.connect(master); s.start();
  }

  var SFX = {
    hit: function (p) { var s = Math.min(1, p.d / 18); noise(0.08 + s * 0.15, 0.25 + s * 0.3, 900 - s * 600); tone(220 - s * 120, 0.1 + s * 0.1, 'square', 0.15, 0.5); },
    big: function () { noise(0.4, 0.5, 150); tone(90, 0.4, 'sawtooth', 0.25, 0.3); },
    swing: function () { noise(0.07, 0.08, 2500); },
    jump: function () { tone(330, 0.08, 'triangle', 0.12, 1.8); },
    shield: function () { tone(880, 0.06, 'sine', 0.15); },
    break: function () { tone(1200, 0.5, 'square', 0.15, 0.2); },
    ko: function () { noise(0.8, 0.5, 80); tone(60, 0.8, 'sawtooth', 0.3, 0.5); },
    heal: function () { tone(660, 0.1, 'sine', 0.15); setTimeout(function () { tone(990, 0.15, 'sine', 0.15); }, 90); },
    select: function () { tone(520, 0.06, 'square', 0.1); },
    decide: function () { tone(660, 0.08, 'square', 0.12); setTimeout(function () { tone(990, 0.12, 'square', 0.12); }, 70); },
    pop: function () { tone(500, 0.06, 'triangle', 0.15, 2); },
    boom: function () { noise(0.3, 0.35, 200); },
    shoot: function () { tone(700, 0.08, 'square', 0.08, 0.5); },
    ding: function () { tone(1320, 0.25, 'sine', 0.18); setTimeout(function () { tone(990, 0.3, 'sine', 0.18); }, 160); },
    // 風を切る音：軽い攻撃は高く短く、重い攻撃は低く長く
    whoosh: function (p) {
      if (!ctx) return;
      var d = Math.min(20, p.d || 5), dur = 0.06 + d * 0.012, f0 = 3600 - d * 140;
      var n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), x = b.getChannelData(0);
      for (var i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
      var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
      f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(200, f0 * 0.35), t + dur);
      s.buffer = b; g.gain.value = 0.25 + d * 0.012; s.connect(f); f.connect(g); g.connect(master); s.start();
    },
    vroom: function () { tone(70, 0.5, 'sawtooth', 0.25, 2.2); },
  };

  // ため音「ギュイーン」：ためている間だけ音が上がっていく
  var charges = {};
  function chargeStart(id) {
    if (!ctx) return; chargeStop(id);
    var t = ctx.currentTime, o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.setValueAtTime(600, t); f.frequency.linearRampToValueAtTime(3000, t + 1);
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(900, t + 1);
    o2.frequency.setValueAtTime(70, t); o2.frequency.exponentialRampToValueAtTime(450, t + 1);
    g.gain.setValueAtTime(0.0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.05);
    o.connect(f); o2.connect(f); f.connect(g); g.connect(master); o.start(t); o2.start(t);
    o.stop(t + 1.3); o2.stop(t + 1.3);
    charges[id] = { o: o, o2: o2, g: g };
  }
  function chargeStop(id) {
    var c = charges[id]; if (!c || !ctx) return; delete charges[id];
    var t = ctx.currentTime; c.g.gain.cancelScheduledValues(t); c.g.gain.setValueAtTime(c.g.gain.value, t); c.g.gain.linearRampToValueAtTime(0, t + 0.05);
    try { c.o.stop(t + 0.06); c.o2.stop(t + 0.06); } catch (e) {}
  }

  // 時間を決めて音を鳴らす（メロディ用）。type: 'brass'＝のこぎり波をこもらせた金管っぽい音
  function note(f, at, dur, type, vol, dest) {
    if (!ctx) return;
    var t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(), out = g;
    if (type === 'brass' || type === 'bell') {
      var fl = ctx.createBiquadFilter(); fl.type = 'lowpass';
      fl.frequency.setValueAtTime(type === 'brass' ? 700 : 4000, t); if (type === 'brass') fl.frequency.linearRampToValueAtTime(2200, t + 0.06);
      o.connect(fl); fl.connect(g);
    } else o.connect(g);
    o.type = type === 'brass' ? 'sawtooth' : type === 'bell' ? 'sine' : (type || 'square');
    o.frequency.setValueAtTime(f, t);
    var v = vol || 0.1;
    if (type === 'bell') { g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); }
    else { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.03); g.gain.setValueAtTime(v, t + Math.max(0.04, dur - 0.06)); g.gain.linearRampToValueAtTime(0.0001, t + dur); }
    g.connect(dest || master); o.start(t); o.stop(t + dur + 0.05);
    if (type === 'bell') { var o2 = ctx.createOscillator(), g2 = ctx.createGain(); o2.type = 'sine'; o2.frequency.value = f * 2.76; g2.gain.setValueAtTime(v * 0.3, t); g2.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.5); o2.connect(g2); g2.connect(dest || master); o2.start(t); o2.stop(t + dur); }
  }
  var NOTE = function (n) { return 440 * Math.pow(2, (n - 69) / 12); }; // MIDI番号→周波数
  // 学校のチャイム（キーンコーンカーンコーン：昔からある鐘の旋律）
  function chime() { [[64, 0], [60, 0.7], [62, 1.4], [55, 2.1], [55, 3.2], [62, 3.9], [64, 4.6], [60, 5.3]].forEach(function (n) { note(NOTE(n[0] + 12), n[1], 1.6, 'bell', 0.12); }); }
  // 吹奏楽の練習（オリジナルの短いフレーズ。遠くから聞こえるように小さめ）
  function brass() {
    var ph = [[67, 0, .3], [72, .3, .3], [76, .6, .3], [79, .9, .6], [77, 1.5, .3], [76, 1.8, .3], [74, 2.1, .3], [72, 2.4, .9]];
    ph.forEach(function (n) { note(NOTE(n[0] - 12), n[1], n[2], 'brass', 0.05); note(NOTE(n[0] - 24), n[1], n[2], 'brass', 0.035); });
    [[48, 0, 1.5], [53, 1.5, 1.8]].forEach(function (n) { note(NOTE(n[0]), n[1], n[2], 'brass', 0.03); note(NOTE(n[0] + 4), n[1], n[2], 'brass', 0.025); });
  }

  KS.audio = {
    note: note, NOTE: NOTE, ctx: function () { return ctx; }, master: function () { return master; },
    unlock: unlock,
    sfx: function (n, p) { if (SFX[n]) SFX[n](p || {}); },
    // ボイスは1本だけ。鳴っている間は次を鳴らさない
    voice: function (name) {
      unlock(); var a = cache[name]; if (!a || voiceBusy) return false;
      voiceBusy = true; a.currentTime = 0;
      var done = function () { voiceBusy = false; };
      a.onended = done; a.onerror = done; setTimeout(done, 4000);
      var p = a.play(); if (p && p.catch) p.catch(done);
      return true;
    },
    onEvent: function (e, g) {
      var t = e.type;
      if (t === 'hit') SFX[e.b.kb > 28 ? 'big' : 'hit'](e.b);
      else if (t === 'shield' || t === 'break' || t === 'ko' || t === 'heal') SFX[t]();
      else if (t === 'jump' || t === 'djump') SFX.jump();
      else if (t === 'move') {}
      else if (t === 'sfx') KS.audio.sfx(e.b);
      else if (t === 'voice') KS.audio.voice(e.b);
      // 遠藤が場外に飛ばしたとき「なんでいんの？」
      if (t === 'ko' && e.b && e.b.def.voiceKO && Math.random() < KS.CONFIG.voice.nandeChance) setTimeout(function () { KS.audio.voice(e.b.def.voiceKO); }, 400);
      // ガケつかまりで復帰したとき（ふっとばされた後）ときどき「危ない！危ない！」
      if (t === 'ledge' && e.a.lastHitT && g.frame - e.a.lastHitT < 300 && Math.random() < KS.CONFIG.voice.abunaiChance) KS.audio.voice('abunai');
      if (t === 'counter') SFX.ding();
      if (t === 'chime') chime();
      if (t === 'brass') brass();
      if (t === 'tennisball') tone(900, 0.05, 'square', 0.12, 0.6);
      if (t === 'charge') chargeStart(e.a.slot);
      if (t === 'proj' && e.a.def && !e.a.def.nohit) SFX.shoot();
      if (t === 'cutin') { SFX.big(); setTimeout(function () { tone(220, 0.6, 'sawtooth', 0.2, 4); }, 60); }
      if (t === 'meterFull') { tone(880, 0.1, 'square', 0.12); setTimeout(function () { tone(1320, 0.2, 'square', 0.12); }, 90); }
      if (t === 'chargeEnd' || t === 'ko') chargeStop(e.a.slot);
    },
  };
})();
