// [D31-01] 싹쓸이 펜토미노 — 소리 (파일 없이 코드로 만드는 효과음) + 진동
//   · 효과음 묶음 5가지 (환경설정에서 고름 · 점수와 무관): toy 장난감 · ball 야구장 · wood 나무 · arcade 오락실 · bell 실로폰
window.PentoSfx = (function () {
  'use strict';
  let ac = null, master = null, on = true, vibOn = true, pack = 'toy', cheerEl = null, meterN = null;
  const PACKS = { toy: ['장난감', '딸깍딸깍'], ball: ['야구장', '글러브 팡 · 배트 딱'], wood: ['나무', '또각또각'], arcade: ['오락실', '뿅뿅 8비트'], bell: ['실로폰', '맑은 종소리'] };
  function ctx() {
    if (!ac) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ac = new AC(); master = ac.createGain(); master.gain.value = .55; master.connect(ac.destination); }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function tone(type, f0, f1, t, dur, vol) {
    const a = ctx(); if (!a) return; const o = a.createOscillator(), g = a.createGain(), T = a.currentTime + t;
    o.type = type; o.frequency.setValueAtTime(f0, T); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), T + dur);
    g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(vol, T + .006); g.gain.exponentialRampToValueAtTime(.0008, T + dur);
    o.connect(g); g.connect(master); o.start(T); o.stop(T + dur + .03);
  }
  let nbuf = null;
  function noise(freq, q, t, dur, vol) {
    const a = ctx(); if (!a) return;
    if (!nbuf) { nbuf = a.createBuffer(1, a.sampleRate * .4, a.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), T = a.currentTime + t;
    s.buffer = nbuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, T); g.gain.exponentialRampToValueAtTime(.0008, T + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(T, Math.random() * .2, dur + .02);
  }
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1568, 1760];   // 도 레 미 솔 라 (밝은 5음)
  // 묶음마다 다른 「악기」로 한 음을 냄
  function note(f, t, dur, vol) {
    switch (pack) {
      case 'arcade': tone('square', f, f, t, dur * .8, vol * .62); break;
      case 'bell': tone('sine', f, f, t, dur * 2.2, vol); tone('sine', f * 2.76, f * 2.76, t, dur * .9, vol * .2); break;
      case 'wood': tone('sine', f / 2, f / 2, t, dur * .9, vol * 1.1); tone('triangle', f, f, t, dur * .25, vol * .45); break;
      case 'ball': tone('triangle', f, f, t, dur, vol); tone('square', f / 2, f / 2, t, dur * .9, vol * .15); break;
      default: tone('triangle', f, f, t, dur, vol); tone('sine', f * 2, f * 2, t, dur * .75, vol * .33);
    }
  }
  const S = {
    pick() {
      if (pack === 'ball') noise(1800, .8, 0, .07, .28);
      else if (pack === 'wood') tone('triangle', 300, 390, 0, .05, .2);
      else if (pack === 'arcade') tone('square', 440, 880, 0, .05, .15);
      else if (pack === 'bell') tone('sine', 1046.5, 1046.5, 0, .1, .14);
      else tone('sine', 420, 640, 0, .07, .22);
    },
    rot() {
      if (pack === 'wood') { noise(1400, 3, 0, .03, .35); tone('triangle', 620, 520, 0, .05, .18); }
      else if (pack === 'ball') { noise(3200, 2, 0, .03, .3); tone('sine', 520, 720, 0, .06, .2); }
      else if (pack === 'arcade') { tone('square', 660, 660, 0, .035, .15); tone('square', 990, 990, .04, .04, .15); }
      else if (pack === 'bell') { tone('sine', 1318.5, 1318.5, 0, .12, .16); tone('sine', 1976, 1976, 0, .08, .05); }
      else { noise(2600, 3, 0, .03, .35); tone('triangle', 980, 820, 0, .05, .18); }
    },
    place() {
      if (pack === 'wood') { noise(900, 1.2, 0, .05, .6); tone('sine', 150, 70, 0, .11, .5); }
      else if (pack === 'ball') { noise(700, .9, 0, .09, .8); noise(3000, 1, 0, .02, .25); tone('sine', 120, 60, 0, .14, .55); }   // 글러브에 공이 팡
      else if (pack === 'arcade') { tone('square', 220, 110, 0, .08, .26); tone('square', 880, 880, 0, .02, .1); }
      else if (pack === 'bell') { noise(1500, 1.5, 0, .02, .15); tone('sine', 392, 392, 0, .28, .3); tone('sine', 784, 784, 0, .18, .12); }
      else { noise(2100, 2, 0, .05, .6); tone('sine', 210, 95, 0, .11, .5); tone('square', 1250, 900, 0, .025, .06); }
    },
    back() { if (pack === 'arcade') tone('square', 300, 150, 0, .1, .13); else tone('sine', 300, 180, 0, .12, .18); },
    bad() { const w = pack === 'arcade' ? 'square' : 'sawtooth', v = pack === 'arcade' ? .11 : .14; tone(w, 150, 110, 0, .09, v); tone(w, 130, 95, .1, .12, v); },
    clear(n, streak) {
      const base = Math.min(4, (streak || 1) - 1), cnt = Math.min(7, 2 + n * 2), gap = pack === 'arcade' ? .045 : .055, t0 = pack === 'ball' ? .05 : 0;
      if (pack === 'ball') { noise(2400, .7, 0, .05, .7); tone('triangle', 900, 300, 0, .06, .4); }   // 배트 딱
      if (pack === 'wood') noise(1200, 1.5, 0, .04, .5);
      for (let i = 0; i < cnt; i++) note(SCALE[Math.min(SCALE.length - 1, base + i)], t0 + i * gap, .26, .3);
      if (pack === 'arcade') tone('square', 1760, 3520, cnt * gap, .12, .1);
      else if (pack !== 'wood') noise(5200, .8, 0, .28, pack === 'bell' ? .08 : .16);
      if (n >= 3) tone('sine', 110, 55, 0, .35, .5);
    },
    fanfare() { [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5].forEach((f, i) => note(f, i * .09, .3, .3)); if (pack !== 'arcade') noise(6000, .7, .55, .5, .14); },
    set() { [659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => note(f, i * .07, .25, .26)); },
    over() { [392, 329.63, 261.63, 196].forEach((f, i) => note(f, i * .17, .34, .28)); },
    tap() { if (pack === 'arcade') tone('square', 700, 560, 0, .04, .11); else tone('sine', 700, 560, 0, .05, .14); },
    record() { [783.99, 987.77, 1174.66, 1568].forEach((f, i) => note(f, i * .1, .3, .26)); }
  };
  function cheer(vol) {
    if (!on) return;
    try { if (!cheerEl) { cheerEl = new Audio('../../sfx/cheer.mp3'); cheerEl.preload = 'auto'; } cheerEl.currentTime = 0; cheerEl.volume = vol || .5; const p = cheerEl.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
  }
  return {
    play(name, a, b) { if (!on || !S[name]) return; try { S[name](a, b); } catch (e) {} },
    cheer,
    vib(p) { if (!vibOn) return; try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} },
    unlock() { if (on) ctx(); },
    setOn(v) { on = !!v; if (!on && cheerEl) cheerEl.pause(); }, isOn: () => on,
    setVib(v) { vibOn = !!v; }, isVib: () => vibOn,
    PACKS,
    setPack(v) { pack = PACKS[v] ? v : 'toy'; }, pack: () => pack,
    demo() { if (!on) return; try { S.pick(); setTimeout(() => S.place(), 160); setTimeout(() => S.clear(2, 1), 420); } catch (e) {} },   // 환경설정에서 들어 보기
    meter() {   // 시험용: 지금 나는 소리 크기 (0~1)
      const a = ctx(); if (!a) return 0; if (!meterN) { meterN = a.createAnalyser(); meterN.fftSize = 2048; master.connect(meterN); }
      const d = new Float32Array(meterN.fftSize); meterN.getFloatTimeDomainData(d); let m = 0; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); return m;
    }
  };
})();
