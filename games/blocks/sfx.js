// [D9-01] 효과음 — 파일 없이 브라우저에서 바로 만드는 오락실 느낌 소리 (Web Audio)
window.SFX = (() => {
  'use strict';
  let ac = null, master = null, on = true;
  function ctx() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ac = new AC(); master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function tone(f, at, dur, type, vol, slide) {
    const t0 = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.15, t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(at, dur, vol, freq) {
    const t0 = ac.currentTime + at, n = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq || 1200; g.gain.value = vol || 0.1;
    s.connect(f); f.connect(g); g.connect(master); s.start(t0);
  }
  const semi = (f, s) => f * Math.pow(2, s / 12);
  const S = {
    move() { tone(520, 0, 0.04, 'square', 0.06); },
    rot() { tone(760, 0, 0.05, 'square', 0.07); },
    swap() { tone(620, 0, 0.06, 'triangle', 0.14, 240); },
    land() { tone(150, 0, 0.1, 'sine', 0.32, -70); noise(0, 0.05, 0.1, 800); },
    drop() { tone(420, 0, 0.12, 'sawtooth', 0.09, -300); },
    bad() { tone(160, 0, 0.16, 'square', 0.1, -40); },
    pop(n) { const b = semi(392, Math.min(n || 1, 9) * 2 - 2); [0, 4, 7, 12].forEach((s, i) => tone(semi(b, s), i * 0.045, 0.14, 'triangle', 0.2)); noise(0, 0.08, 0.08, 2600); },
    merge(n) { const b = semi(330, Math.min(n || 1, 10) * 2 - 2); tone(b, 0, 0.09, 'triangle', 0.22); tone(semi(b, 7), 0.07, 0.16, 'triangle', 0.22); },
    run() { [0, 4, 7, 12, 16].forEach((s, i) => tone(semi(523, s), i * 0.06, 0.16, 'square', 0.1)); },
    homer() { [0, 4, 7, 12, 7, 12, 16, 19, 24].forEach((s, i) => tone(semi(392, s), i * 0.075, 0.2, 'square', 0.11)); noise(0.2, 0.5, 0.06, 3000); },
    level() { [0, 5, 9, 12].forEach((s, i) => tone(semi(440, s), i * 0.08, 0.18, 'triangle', 0.2)); },
    start() { [0, 7, 12].forEach((s, i) => tone(semi(392, s), i * 0.09, 0.16, 'square', 0.1)); },
    warn() { tone(880, 0, 0.08, 'square', 0.06); },
    over() { [0, -2, -4, -7, -12].forEach((s, i) => tone(semi(392, s), i * 0.16, 0.3, 'triangle', 0.2)); },
  };
  return {
    play(name, n) { if (!on) return; if (!ctx()) return; try { S[name](n); } catch (e) { } },
    unlock() { ctx(); },
    get on() { return on; },
    set on(v) { on = !!v; },
  };
})();
