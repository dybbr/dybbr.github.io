// [D11-01] 베이스 대시 — 소리. 파일 없이 게임이 직접 소리를 만든다 (효과음 + 배경 음악)
// 음악은 이 게임을 위해 새로 지은 곡 (가단조, 4박 댄스 리듬)

const N = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const hz = n => { const m = /^([A-G]#?)(\d)$/.exec(n); return 440 * Math.pow(2, (N[m[1]] + (m[2] - 4) * 12 - 9) / 12); };

// 16분음표 16칸 × 8마디. '.' = 쉼
const LEAD = [
  'A4 . C5 . E5 . A5 . G5 . E5 . C5 . E5 .',
  'F5 . . E5 . . C5 . A4 . C5 . F5 . E5 .',
  'G5 . . E5 . . C5 . E5 . G5 . C6 . B5 .',
  'B5 . . G5 . . D5 . G5 . B5 . D6 . . .',
  'A5 . A5 . C6 . A5 . F5 . . . A5 . C6 .',
  'B5 . B5 . D6 . B5 . G5 . . . B5 . D6 .',
  'E6 . . D6 . . C6 . B5 . C6 . A5 . . .',
  'E5 . A5 . E5 . A5 . B5 . C6 . B5 . G#5 .',
].map(b => b.split(' '));
const CHORDS = [
  ['A2', ['A3', 'C4', 'E4']], ['F2', ['A3', 'C4', 'F4']], ['C3', ['G3', 'C4', 'E4']], ['G2', ['G3', 'B3', 'D4']],
  ['F2', ['A3', 'C4', 'F4']], ['G2', ['G3', 'B3', 'D4']], ['A2', ['A3', 'C4', 'E4']], ['E2', ['G#3', 'B3', 'E4']],
];

export class Sound {
  constructor(cfg) {
    this.cfg = cfg; this.on = true; this.musicOn = true;
    this.ctx = null; this.playing = false; this.step = 0; this.bpm = (cfg.music && cfg.music.bpm) || 152; this.fever = false;
    this.comboNote = 0;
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
    this.mus = c.createGain(); this.mus.gain.value = this.musicOn ? 0.5 : 0; this.mus.connect(this.master);
    // 잔향 대신 가벼운 메아리
    this.delay = c.createDelay(0.6); this.delay.delayTime.value = 60 / this.bpm * 0.75;
    const fb = c.createGain(); fb.gain.value = 0.28; this.delay.connect(fb); fb.connect(this.delay);
    const dg = c.createGain(); dg.gain.value = 0.35; this.delay.connect(dg); dg.connect(this.mus);
    // 잡음 (박수·하이햇·함성)
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    if (this.cfg.music && this.cfg.music.type === 'url') { this.tag = new Audio(this.cfg.music.src); this.tag.loop = true; }
  }
  setOn(v) { this.on = v; if (this.master) this.master.gain.setTargetAtTime(v ? 1 : 0, this.ctx.currentTime, 0.02); if (this.tag) this.tag.muted = !v; }

  // ---------- 악기 ----------
  tone(type, f0, f1, dur, vol, out, at = 0, attack = 0.005) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + at;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out || this.sfx); o.start(t); o.stop(t + dur + 0.02);
    return g;
  }
  hiss(dur, vol, type, freq, q, out, at = 0, f1) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + at;
    const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q || 1;
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(out || this.sfx); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  crowd(dur = 1.6, vol = 0.5) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1500, t + dur * 0.3); f.frequency.linearRampToValueAtTime(900, t + dur); f.Q.value = 0.5;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.18); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 11; lg.gain.value = vol * 0.25; lfo.connect(lg); lg.connect(g.gain);
    s.connect(f); f.connect(g); g.connect(this.sfx); s.start(t, Math.random()); s.stop(t + dur + 0.05); lfo.start(t); lfo.stop(t + dur + 0.05);
  }

  // ---------- 효과음 ----------
  play(name, e = {}) {
    if (!this.ctx || !this.on) return;
    const T = (...a) => this.tone(...a);
    switch (name) {
      case 'jump': T('square', 340, 720, 0.13, 0.16); break;
      case 'jump2': T('triangle', 620, 1320, 0.16, 0.26); T('square', 930, 1500, 0.1, 0.06, null, 0.03); break;
      case 'land': this.hiss(0.09, 0.3, 'lowpass', 300, 1); break;
      case 'slide': this.hiss(0.32, 0.3, 'bandpass', 2400, 0.8, null, 0, 600); break;
      case 'dive': this.hiss(0.4, 0.34, 'bandpass', 3000, 0.8, null, 0, 500); T('sawtooth', 200, 600, 0.25, 0.12); break;
      case 'ball': {
        const sc = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
        this.comboNote = Math.min(sc.length - 1, ((e.combo || 1) - 1) % 22 >> 1);
        const f = 880 * Math.pow(2, sc[this.comboNote] / 12);
        T('triangle', f, f, 0.09, 0.3); T('triangle', f * 1.5, f * 1.5, 0.16, 0.22, null, 0.05);
        break;
      }
      case 'gold': [0, 4, 7, 12, 16].forEach((s, i) => T('triangle', 1046 * Math.pow(2, s / 12), 0, 0.16, 0.26, null, i * 0.05)); break;
      case 'power': [0, 3, 7, 10, 12, 15, 19].forEach((s, i) => T('square', 523 * Math.pow(2, s / 12), 0, 0.12, 0.12, null, i * 0.04)); break;
      case 'smash': this.hiss(0.2, 0.5, 'lowpass', 1800, 1); T('sine', 180, 50, 0.22, 0.5); break;
      case 'near': T('sine', 900, 1800, 0.1, 0.14); break;
      case 'liner': T('square', 1250, 1250, 0.07, 0.14); T('square', 1250, 1250, 0.07, 0.14, null, 0.12); break;
      case 'out': T('sawtooth', 300, 70, 0.45, 0.3); this.hiss(0.25, 0.45, 'lowpass', 900, 1); T('square', 196, 98, 0.5, 0.12, null, 0.08); break;
      case 'base': [0, 4, 7].forEach(s => T('square', 659 * Math.pow(2, s / 12), 0, 0.3, 0.09)); T('triangle', 1318, 0, 0.35, 0.18, null, 0.08); this.crowd(1.2, 0.3); break;
      case 'perfect': [0, 4, 7, 12, 16, 19].forEach((s, i) => T('triangle', 784 * Math.pow(2, s / 12), 0, 0.22, 0.2, null, i * 0.045)); this.crowd(1.6, 0.45); break;
      case 'home': [0, 0, 4, 7, 12, 7, 12, 16].forEach((s, i) => T('square', 523 * Math.pow(2, s / 12), 0, 0.2, 0.13, null, i * 0.09)); [0, 4, 7, 12].forEach(s => T('sawtooth', 261 * Math.pow(2, s / 12), 0, 0.9, 0.06, null, 0.72)); this.crowd(2.6, 0.6); break;
      case 'fever': T('sawtooth', 220, 1760, 0.5, 0.14); this.hiss(0.5, 0.3, 'highpass', 800, 1, null, 0, 6000); this.crowd(1.8, 0.5); break;
      case 'over': [12, 7, 4, 0, -5].forEach((s, i) => T('square', 440 * Math.pow(2, s / 12), 0, 0.3, 0.14, null, 0.3 + i * 0.18)); break;
      case 'count': T('square', 880, 880, 0.09, 0.16); break;
      case 'go': T('square', 1760, 1760, 0.35, 0.16); this.crowd(1.4, 0.35); break;
      case 'click': T('square', 660, 990, 0.06, 0.14); break;
      case 'rank': [0, 7, 12, 19, 24].forEach((s, i) => T('triangle', 523 * Math.pow(2, s / 12), 0, 0.3, 0.2, null, i * 0.07)); break;
    }
  }

  // ---------- 배경 음악 ----------
  startMusic() {
    if (!this.ctx || this.playing) return;
    if (this.tag) { this.tag.currentTime = 0; this.tag.play().catch(() => {}); this.playing = true; return; }
    this.playing = true; this.step = 0; this.next = this.ctx.currentTime + 0.08;
    this.timer = setInterval(() => this.tick(), 25);
  }
  stopMusic() { this.playing = false; clearInterval(this.timer); if (this.tag) this.tag.pause(); }
  setMusicOn(v) { this.musicOn = v; if (this.mus) this.mus.gain.setTargetAtTime(v ? 0.5 : 0, this.ctx.currentTime, 0.05); }
  setTempo(bpm) { this.bpm = bpm; if (this.delay) this.delay.delayTime.setTargetAtTime(60 / bpm * 0.75, this.ctx.currentTime, 0.1); }
  duck(v) { if (this.mus && this.musicOn) this.mus.gain.setTargetAtTime(v, this.ctx.currentTime, 0.08); }

  tick() {
    const c = this.ctx;
    if (!this.playing || c.state !== 'running') return;
    if (this.next < c.currentTime - 0.3) this.next = c.currentTime + 0.05;   // 화면이 멈췄다 돌아왔을 때
    const sd = 60 / this.bpm / 4;
    while (this.next < c.currentTime + 0.14) { this.note(this.step, this.next - c.currentTime, sd); this.next += sd; this.step++; }
  }
  note(step, at, sd) {
    const M = this.mus;
    const s16 = step % 16, bar = (step >> 4) % 8, phrase = (step >> 7) % 4;   // phrase: 8마디 묶음 번호
    const [root, chord] = CHORDS[bar];
    const intro = step < 64;                                // 처음 4마디는 드럼·베이스만
    // 드럼
    if (s16 % 4 === 0) { const g = this.tone('sine', 150, 42, 0.2, 0.85, M, at, 0.002); }
    if (s16 % 8 === 4) { this.hiss(0.14, 0.34, 'bandpass', 1900, 0.7, M, at); this.tone('triangle', 190, 150, 0.08, 0.2, M, at); }
    if (s16 % 4 === 2) this.hiss(0.05, 0.16, 'highpass', 7500, 1, M, at);
    if ((this.fever || phrase >= 2) && s16 % 2 === 1) this.hiss(0.025, 0.07, 'highpass', 9000, 1, M, at);
    if (s16 === 14 && bar % 4 === 3) this.hiss(0.2, 0.2, 'highpass', 5000, 1, M, at);
    // 베이스: 엇박 옥타브
    const rf = hz(root);
    if (s16 % 4 === 2) this.bass(rf * 2, sd * 1.6, at);
    else if (s16 % 4 === 0) this.bass(rf, sd * 1.2, at);
    else if (s16 % 4 === 3 && (bar & 1)) this.bass(rf * 2, sd * 0.9, at);
    // 화음 찌르기
    if (!intro && (s16 === 0 || s16 === 6 || s16 === 12)) for (const n of chord) this.tone('sawtooth', hz(n), 0, sd * 2.2, 0.045, M, at, 0.01);
    // 아르페지오 (피버 또는 뒤쪽 묶음)
    if (!intro && (this.fever || phrase % 2 === 1)) { const n = chord[s16 % 3]; this.tone('square', hz(n) * (s16 % 6 < 3 ? 2 : 4), 0, sd * 0.9, 0.035, M, at); }
    // 멜로디
    if (!intro) {
      const n = LEAD[bar][s16];
      if (n && n !== '.') {
        const f = hz(n) * (this.fever ? 1 : 1);
        const g = this.tone('square', f, 0, sd * 2.6, 0.085, M, at, 0.008);
        const g2 = this.tone('sawtooth', f * 1.004, 0, sd * 2.6, 0.05, this.delay, at, 0.008);
      }
    }
  }
  bass(f, dur, at) {
    const c = this.ctx, t = c.currentTime + at;
    const o = c.createOscillator(), fl = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.value = f;
    fl.type = 'lowpass'; fl.frequency.setValueAtTime(900, t); fl.frequency.exponentialRampToValueAtTime(180, t + dur); fl.Q.value = 6;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.3, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(fl); fl.connect(g); g.connect(this.mus); o.start(t); o.stop(t + dur + 0.02);
  }
}
