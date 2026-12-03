// [D9-01] 소리 — 음악 파일 없이 브라우저에서 바로 만드는 오락실 느낌 효과음 + 배경 음악 (Web Audio)
// 배경 음악은 이 게임을 위해 새로 지은 곡(코드로 연주). config.js 의 music 에 음악 파일 주소를 넣으면 그 곡을 대신 튼다.
window.SFX = (() => {
  'use strict';
  const CFG = window.BLOCKS_CONFIG || {};
  let ac = null, master = null, sfxBus = null, musBus = null, nbuf = null;
  let on = true, sfxOn = true, musOn = true;
  const MUS_VOL = 0.62, SFX_VOL = 0.55;
  function ctx() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ac = new AC();
      master = ac.createGain(); master.gain.value = 0.9;
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 6; comp.attack.value = 0.004; comp.release.value = 0.16;
      master.connect(comp); comp.connect(ac.destination);
      sfxBus = ac.createGain(); sfxBus.gain.value = SFX_VOL; sfxBus.connect(master);
      musBus = ac.createGain(); musBus.gain.value = MUS_VOL; musBus.connect(master);
      const n = ac.sampleRate; nbuf = ac.createBuffer(1, n, n); const d = nbuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  // ---------- 효과음 ----------
  function tone(f, at, dur, type, vol, slide) {
    const t0 = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.15, t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(sfxBus); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(at, dur, vol, freq, bus, type) {
    const t0 = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = nbuf; f.type = type || 'bandpass'; f.frequency.value = freq || 1200;
    g.gain.setValueAtTime(vol || 0.1, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(bus || sfxBus); s.start(t0, Math.random() * 0.5, dur + 0.02);
  }
  const semi = (f, s) => f * Math.pow(2, s / 12);
  const S = {
    move() { tone(520, 0, 0.04, 'square', 0.06); },
    rot() { tone(760, 0, 0.05, 'square', 0.07); },
    land() { tone(150, 0, 0.1, 'sine', 0.32, -70); noise(0, 0.05, 0.1, 800); },
    drop() { tone(420, 0, 0.12, 'sawtooth', 0.09, -300); },
    bad() { tone(196, 0, 0.14, 'triangle', 0.16, -30); tone(165, 0.12, 0.2, 'triangle', 0.16, -30); },
    pop(n) { const b = semi(392, Math.min(n || 1, 9) * 2 - 2); [0, 4, 7, 12].forEach((s, i) => tone(semi(b, s), i * 0.045, 0.14, 'triangle', 0.2)); noise(0, 0.08, 0.08, 2600); },
    run() { [0, 4, 7, 12, 16].forEach((s, i) => tone(semi(523, s), i * 0.06, 0.16, 'square', 0.1)); },
    homer() { [0, 4, 7, 12, 7, 12, 16, 19, 24].forEach((s, i) => tone(semi(392, s), i * 0.075, 0.2, 'square', 0.11)); noise(0.2, 0.5, 0.06, 3000); },
    gold() { [0, 7, 12, 16, 19, 24, 28].forEach((s, i) => tone(semi(880, s), i * 0.04, 0.22, 'triangle', 0.12)); noise(0, 0.3, 0.04, 6000, null, 'highpass'); },
    gift() { [0, 5, 9, 12, 17].forEach((s, i) => tone(semi(660, s), i * 0.05, 0.14, 'triangle', 0.14)); },
    clear() { [0, 4, 7, 11, 12, 16, 19, 23, 24].forEach((s, i) => tone(semi(523, s), i * 0.05, 0.2, 'triangle', 0.14)); },
    level() { [0, 5, 9, 12].forEach((s, i) => tone(semi(440, s), i * 0.08, 0.18, 'triangle', 0.2)); },
    start() { [0, 7, 12].forEach((s, i) => tone(semi(392, s), i * 0.09, 0.16, 'square', 0.1)); },
    ok() { [0, 4, 7, 12].forEach((s, i) => tone(semi(587, s), i * 0.07, 0.18, 'triangle', 0.18)); },
    tick() { tone(1100, 0, 0.03, 'square', 0.05); },
    sel() { tone(660, 0, 0.05, 'square', 0.08); tone(990, 0.05, 0.08, 'square', 0.08); },
    grade() { tone(196, 0, 0.3, 'sawtooth', 0.14, -60); noise(0, 0.25, 0.14, 500); [0, 7, 12, 19].forEach((s, i) => tone(semi(523, s), 0.08 + i * 0.05, 0.3, 'triangle', 0.14)); },
    warn() { tone(880, 0, 0.07, 'square', 0.05); tone(880, 0.12, 0.07, 'square', 0.05); },
    over() { [0, -2, -4, -7, -12].forEach((s, i) => tone(semi(392, s), i * 0.16, 0.3, 'triangle', 0.2)); },
  };

  // ---------- 배경 음악 (16분음표 단위로 미리 예약해 가며 연주) ----------
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  // 코드 4마디가 한 바퀴: Am - F - C - G. b = 베이스 음, a = 아르페지오 3음
  const CH = [{ b: 45, a: [69, 72, 76] }, { b: 41, a: [65, 69, 72] }, { b: 48, a: [67, 72, 76] }, { b: 43, a: [67, 71, 74] }];
  // 주선율 [시작 칸(0~15), 음 높이, 길이(칸)] — 두 가지 모양을 번갈아
  const LEAD = [
    [[[0, 76, 2], [3, 76, 1], [4, 81, 3], [8, 79, 2], [10, 76, 2], [12, 74, 2], [14, 76, 2]],
     [[0, 72, 3], [3, 72, 1], [4, 77, 3], [8, 76, 2], [10, 72, 2], [12, 69, 4]],
     [[0, 76, 2], [3, 76, 1], [4, 79, 3], [8, 84, 2], [10, 83, 2], [12, 79, 2], [14, 76, 2]],
     [[0, 74, 3], [4, 79, 2], [6, 83, 2], [8, 81, 2], [10, 79, 2], [12, 74, 2], [14, 71, 2]]],
    [[[0, 81, 2], [2, 84, 2], [4, 88, 3], [8, 86, 2], [10, 84, 2], [12, 81, 4]],
     [[0, 77, 2], [2, 81, 2], [4, 84, 3], [8, 81, 2], [10, 77, 2], [12, 76, 2], [14, 77, 2]],
     [[0, 79, 2], [2, 84, 2], [4, 88, 3], [8, 91, 2], [10, 88, 2], [12, 84, 4]],
     [[0, 74, 2], [2, 79, 2], [4, 83, 4], [8, 86, 4], [12, 83, 2], [14, 79, 2]]],
  ];
  const M = { playing: false, bpm: 136, step: 0, next: 0, timer: 0, el: null };
  function voice(t, f, dur, type, vol, cut, det) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (det) o.detune.value = det;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (cut) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = cut; fl.Q.value = 1; o.connect(fl); fl.connect(g); } else o.connect(g);
    g.connect(musBus); o.start(t); o.stop(t + dur + 0.02);
  }
  function kick(t) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(155, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.11);
    g.gain.setValueAtTime(0.75, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.connect(g); g.connect(musBus); o.start(t); o.stop(t + 0.22);
  }
  function nz(t, dur, vol, freq, type) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nbuf; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(musBus); s.start(t, Math.random() * 0.5, dur + 0.02);
  }
  function mStep(step, t) {
    const d16 = 60 / M.bpm / 4, bar = (step >> 4) % 16, s = step & 15, ch = CH[bar % 4], sec = bar >> 2;   // sec 0 준비, 1 리듬, 2·3 선율
    if (s % 4 === 0) kick(t);
    if (sec >= 1 && (s === 4 || s === 12)) nz(t, 0.13, 0.26, 1700, 'bandpass');                       // 박수
    if (s % 4 === 2) nz(t, 0.05, 0.1, 7500, 'highpass'); else if (sec >= 2 && (s & 1)) nz(t, 0.03, 0.04, 8500, 'highpass');   // 하이햇
    if (bar % 4 === 3 && s >= 12 && sec !== 2) nz(t, 0.07, 0.12 + (s - 12) * 0.03, 1300, 'bandpass');   // 넘어가는 마디 끝 연타
    if (s % 4 === 2) voice(t, hz(ch.b + (s === 10 ? 12 : 0)), d16 * 1.9, 'sawtooth', 0.3, 520);          // 엇박 베이스
    if (s === 0 || s === 6 || (sec >= 1 && s === 11)) ch.a.forEach((m, i) => voice(t, hz(m - 12), d16 * (s === 0 ? 3 : 1.6), 'sawtooth', 0.045, 1500, i * 5 - 5));   // 코드
    if (sec >= 1 && s % 2 === 0) voice(t, hz(ch.a[[0, 2, 1, 2][(s >> 1) % 4]] + (s >= 8 ? 12 : 0)), d16 * 1.5, 'square', 0.045, 2600);   // 아르페지오
    if (sec >= 2) for (const n of LEAD[sec - 2][bar % 4]) if (n[0] === s) { voice(t, hz(n[1]), d16 * n[2] * 0.95, 'square', 0.085, 4200); voice(t, hz(n[1] - 12), d16 * n[2] * 0.95, 'triangle', 0.1, 0, 6); }
  }
  function mTick() {
    if (!M.playing || !ac) return;
    if (M.next < ac.currentTime - 0.2) M.next = ac.currentTime + 0.05;   // 화면이 잠깐 멈췄다 돌아온 경우
    while (M.next < ac.currentTime + 0.14) { mStep(M.step, M.next); M.next += 60 / M.bpm / 4; M.step = (M.step + 1) % 256; }
  }
  function mStart(fromTop) {
    if (!on || !musOn) return;
    if (CFG.music) {   // 팀이 넣은 음악 파일
      if (!M.el) { M.el = new Audio(CFG.music); M.el.loop = true; M.el.volume = 0.5; }
      if (fromTop) M.el.currentTime = 0; M.el.play().catch(() => { }); return;
    }
    if (!ctx()) return;
    if (fromTop) M.step = 0;
    musBus.gain.cancelScheduledValues(ac.currentTime); musBus.gain.setValueAtTime(MUS_VOL, ac.currentTime);
    if (M.playing) return;
    M.playing = true; M.next = ac.currentTime + 0.08; clearInterval(M.timer); M.timer = setInterval(mTick, 25); mTick();
  }
  function mStop() {
    if (M.el) M.el.pause();
    if (!M.playing) return; M.playing = false; clearInterval(M.timer);
    if (ac) { M.step = (M.step >> 4) << 4; musBus.gain.cancelScheduledValues(ac.currentTime); musBus.gain.setTargetAtTime(0.0001, ac.currentTime, 0.03); }   // 이미 예약된 소리는 조용히 줄임
  }
  return {
    play(name, n) { if (!on || !sfxOn) return; if (!ctx()) return; try { S[name](n); } catch (e) { } },
    unlock() { ctx(); },
    musicStart: mStart, musicStop: mStop,
    tempo(bpm) { M.bpm = Math.max(90, Math.min(190, bpm)); if (M.el) M.el.playbackRate = 1; },
    get on() { return on; }, set on(v) { on = !!v; if (!on) mStop(); },
    get sfx() { return sfxOn; }, set sfx(v) { sfxOn = !!v; },
    get music() { return musOn; }, set music(v) { musOn = !!v; if (!musOn) mStop(); },
    get playing() { return M.playing || !!(M.el && !M.el.paused); },
    get node() { return master; }, get ac() { return ac; },
  };
})();
