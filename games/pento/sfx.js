// [D31-01] 싹쓸이 펜토미노 — 소리 (파일 없이 코드로 만드는 효과음) + 진동
window.PentoSfx = (function () {
  'use strict';
  let ac = null, master = null, on = true, vibOn = true, wood = false, cheerEl = null;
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
  const S = {
    pick() { tone('sine', 420, 640, 0, .07, .22); },
    rot() { noise(wood ? 1400 : 2600, 3, 0, .03, .35); tone('triangle', wood ? 620 : 980, wood ? 520 : 820, 0, .05, .18); },
    place() { noise(wood ? 900 : 2100, wood ? 1.2 : 2, 0, .05, .6); tone('sine', wood ? 150 : 210, wood ? 70 : 95, 0, .11, .5); if (!wood) tone('square', 1250, 900, 0, .025, .06); },
    back() { tone('sine', 300, 180, 0, .12, .18); },
    bad() { tone('sawtooth', 150, 110, 0, .09, .14); tone('sawtooth', 130, 95, .1, .12, .14); },
    clear(n, streak) {
      const base = Math.min(4, (streak || 1) - 1), cnt = Math.min(7, 2 + n * 2);
      for (let i = 0; i < cnt; i++) { const f = SCALE[Math.min(SCALE.length - 1, base + i)]; tone('triangle', f, f, i * .055, .26, .3); tone('sine', f * 2, f * 2, i * .055, .2, .1); }
      noise(5200, .8, 0, .28, .16); if (n >= 3) tone('sine', 110, 55, 0, .35, .5);
    },
    fanfare() { [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5].forEach((f, i) => { tone('square', f, f, i * .09, .2, .11); tone('triangle', f, f, i * .09, .3, .28); }); noise(6000, .7, .55, .5, .14); },
    set() { [659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone('triangle', f, f, i * .07, .25, .26)); },
    over() { [392, 329.63, 261.63, 196].forEach((f, i) => tone('triangle', f, f * .97, i * .17, .34, .28)); },
    tap() { tone('sine', 700, 560, 0, .05, .14); },
    record() { [783.99, 987.77, 1174.66, 1568].forEach((f, i) => { tone('triangle', f, f, i * .1, .3, .26); tone('sine', f * 2, f * 2, i * .1, .2, .08); }); }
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
    setWood(v) { wood = !!v; }
  };
})();
