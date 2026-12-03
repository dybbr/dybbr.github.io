// [D15-01] 연타! 도루왕 — 소리. 파일 없이 게임이 직접 소리를 만든다 (효과음 + 응원 소리 + 배경 음악)
// 음악은 이 게임을 위해 새로 지은 곡 (다장조, 운동회 행진곡 느낌)

const N = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const hz = n => { const m = /^([A-G]#?)(\d)$/.exec(n); return 440 * Math.pow(2, (N[m[1]] + (m[2] - 4) * 12 - 9) / 12); };

// 16분음표 16칸 × 8마디. '.' = 쉼
const LEAD = [
  'G4 . C5 . E5 . G5 . E5 . C5 . E5 . . .',
  'A4 . C5 . F5 . A5 . F5 . C5 . F5 . . .',
  'B4 . D5 . G5 . B5 . G5 . D5 . G5 . A5 .',
  'G5 . . E5 . . C5 . . . G4 . C5 . . .',
  'A4 . C5 . E5 . A5 . G5 . E5 . C5 . E5 .',
  'F5 . . A5 . . C6 . A5 . F5 . A5 . . .',
  'G5 . G5 . A5 . B5 . D6 . B5 . G5 . B5 .',
  'D6 . . . B5 . G5 . D5 . G5 . B5 . D6 .',
].map(b => b.split(' '));
const CHORDS = [
  ['C3', ['G3', 'C4', 'E4']], ['F2', ['A3', 'C4', 'F4']], ['G2', ['G3', 'B3', 'D4']], ['C3', ['G3', 'C4', 'E4']],
  ['A2', ['A3', 'C4', 'E4']], ['F2', ['A3', 'C4', 'F4']], ['G2', ['G3', 'B3', 'D4']], ['G2', ['G3', 'B3', 'D4']],
];

export class Sound {
  constructor(cfg) {
    this.cfg = cfg; this.on = true; this.ctx = null; this.playing = false; this.step = 0;
    this.bpm = (cfg.music && cfg.music.bpm) || 138; this.vol = 0.5;
  }
  // 첫 터치 때 호출 (브라우저 규칙: 사용자가 눌러야 소리가 남)
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.on ? 1 : 0;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5;
    this.master.connect(comp); comp.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.gain.value = 0.7; this.sfx.connect(this.master);
    this.mus = c.createGain(); this.mus.gain.value = this.vol; this.mus.connect(this.master);
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    // 응원 소리: 계속 깔리는 잡음, 달리는 속도에 따라 커진다
    const s = c.createBufferSource(); s.buffer = buf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.4;
    this.cg = c.createGain(); this.cg.gain.value = 0; this.cf = f;
    s.connect(f); f.connect(this.cg); this.cg.connect(this.master); s.start();
    if (this.cfg.music && this.cfg.music.type === 'url') { this.tag = new Audio(this.cfg.music.src); this.tag.loop = true; this.tag.muted = !this.on; }
  }
  setOn(v) { this.on = v; if (this.master) this.master.gain.setTargetAtTime(v ? 1 : 0, this.ctx.currentTime, 0.02); if (this.tag) this.tag.muted = !v; }
  crowdLevel(f) { if (!this.ctx) return; const t = this.ctx.currentTime; this.cg.gain.setTargetAtTime(0.03 + f * 0.22, t, 0.15); this.cf.frequency.setTargetAtTime(800 + f * 900, t, 0.2); }
  duck(v) { this.vol = v; if (this.mus) this.mus.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1); if (this.tag) this.tag.volume = Math.min(1, v * 1.6); }

  // ---------- 악기 ----------
  tone(type, f0, f1, dur, vol, out, at = 0, attack = 0.005) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out || this.sfx); o.start(t); o.stop(t + dur + 0.02);
  }
  hiss(dur, vol, type, freq, q, out, at = 0, f1) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + at, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q || 1;
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(out || this.sfx); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  cheer(dur = 1.6, vol = 0.5) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1600, t + dur * 0.3); f.frequency.linearRampToValueAtTime(900, t + dur); f.Q.value = 0.5;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.18); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfx); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  // ---------- 효과음 ----------
  play(name, e = {}) {
    if (!this.ctx || !this.on) return;
    const T = (...a) => this.tone(...a), v = e.v || 0;
    switch (name) {
      case 'tapL': T('square', 260 + v * 46, 180 + v * 30, 0.05, 0.1); this.hiss(0.04, 0.16, 'lowpass', 500 + v * 80, 1); break;
      case 'tapR': T('square', 330 + v * 46, 230 + v * 30, 0.05, 0.1); this.hiss(0.04, 0.16, 'lowpass', 600 + v * 80, 1); break;
      case 'tapX': this.hiss(0.04, 0.1, 'lowpass', 300, 1); break;
      case 'count': T('square', 660, 660, 0.12, 0.14); break;
      case 'go': T('square', 1320, 1320, 0.1, 0.14); T('square', 1760, 1760, 0.4, 0.16, null, 0.08); this.cheer(1.4, 0.35); break;
      case 'foul': T('sawtooth', 220, 180, 0.22, 0.2); T('sawtooth', 220, 180, 0.22, 0.2, null, 0.26); break;
      case 'slide': this.hiss(0.5, 0.4, 'bandpass', 2800, 0.8, null, 0, 500); T('sawtooth', 200, 520, 0.25, 0.1); break;
      case 'catch': this.hiss(0.08, 0.5, 'lowpass', 1400, 1); T('sine', 220, 90, 0.1, 0.4); break;
      case 'safe': [0, 4, 7, 12, 16, 19].forEach((s, i) => T('triangle', 784 * Math.pow(2, s / 12), 0, 0.22, 0.2, null, i * 0.05)); this.cheer(1.8, 0.5); break;
      case 'home': [0, 0, 4, 7, 12, 7, 12, 16].forEach((s, i) => T('square', 523 * Math.pow(2, s / 12), 0, 0.2, 0.12, null, i * 0.09)); [0, 4, 7, 12].forEach(s => T('sawtooth', 261 * Math.pow(2, s / 12), 0, 0.9, 0.06, null, 0.72)); this.cheer(2.6, 0.6); break;
      case 'out': T('sawtooth', 300, 70, 0.45, 0.28); this.hiss(0.25, 0.4, 'lowpass', 900, 1); T('square', 196, 98, 0.5, 0.1, null, 0.08); break;
      case 'over': [12, 7, 4, 0, -5].forEach((s, i) => T('square', 440 * Math.pow(2, s / 12), 0, 0.3, 0.13, null, 0.2 + i * 0.18)); break;
      case 'rank': [0, 7, 12, 19, 24].forEach((s, i) => T('triangle', 523 * Math.pow(2, s / 12), 0, 0.3, 0.2, null, i * 0.07)); this.cheer(1.6, 0.35); break;
      case 'click': T('square', 660, 990, 0.06, 0.13); break;
    }
  }

  // ---------- 배경 음악 ----------
  startMusic() {
    if (!this.ctx || this.playing) return;
    if (this.tag) { this.tag.currentTime = 0; this.tag.play().catch(() => { }); this.playing = true; return; }
    this.playing = true; this.step = 0; this.next = this.ctx.currentTime + 0.08;
    this.timer = setInterval(() => this.tick(), 25);
  }
  stopMusic() { this.playing = false; clearInterval(this.timer); if (this.tag) this.tag.pause(); }
  tick() {
    const c = this.ctx;
    if (!this.playing || c.state !== 'running') return;
    if (this.next < c.currentTime - 0.3) this.next = c.currentTime + 0.05;   // 화면이 멈췄다 돌아왔을 때
    const sd = 60 / this.bpm / 4;
    while (this.next < c.currentTime + 0.14) { this.note(this.step, this.next - c.currentTime, sd); this.next += sd; this.step++; }
  }
  note(step, at, sd) {
    const M = this.mus, s16 = step % 16, bar = (step >> 4) % 8, [root, chord] = CHORDS[bar];
    // 북 · 작은북 (행진 리듬)
    if (s16 % 4 === 0) this.tone('sine', 140, 44, 0.2, 0.8, M, at, 0.002);
    if (s16 % 8 === 4 || s16 === 14 || (bar % 4 === 3 && s16 >= 12)) { this.hiss(0.1, 0.3, 'bandpass', 2100, 0.7, M, at); this.tone('triangle', 200, 160, 0.06, 0.16, M, at); }
    if (s16 % 2 === 0) this.hiss(0.03, 0.08, 'highpass', 8000, 1, M, at);
    // 베이스: 쿵짝
    const rf = hz(root);
    if (s16 % 8 === 0) this.bass(rf, sd * 1.8, at); else if (s16 % 8 === 4) this.bass(rf * 1.5, sd * 1.8, at);
    // 화음 (엇박)
    if (s16 % 4 === 2) for (const n of chord) this.tone('square', hz(n), 0, sd * 1.3, 0.03, M, at, 0.006);
    // 멜로디 (나팔 느낌)
    const n = LEAD[bar][s16];
    if (n && n !== '.') { const f = hz(n); this.tone('sawtooth', f, 0, sd * 2.4, 0.06, M, at, 0.012); this.tone('square', f * 2, 0, sd * 1.6, 0.022, M, at, 0.012); }
  }
  bass(f, dur, at) {
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), fl = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.value = f;
    fl.type = 'lowpass'; fl.frequency.setValueAtTime(700, t); fl.frequency.exponentialRampToValueAtTime(160, t + dur); fl.Q.value = 4;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.28, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(fl); fl.connect(g); g.connect(this.mus); o.start(t); o.stop(t + dur + 0.02);
  }
}
