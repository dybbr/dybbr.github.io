// [D10-01] STRIKE POP · 야구공 팡팡 — 게임 본체. 서버를 부르지 않고(점수는 기기 저장), 팀·그림·색은 config.js 에서 읽습니다.
(() => {
'use strict';
const CFG = window.BUBBLE_CONFIG || {};
const $ = (s, el) => (el || document).querySelector(s);
const QS = new URLSearchParams(location.search);
const pick = (v, list, d) => (list.includes(v) ? v : d);
const V = pick(QS.get('v'), ['a', 'b', 'c'], pick(CFG.variant, ['a', 'b', 'c'], 'a'));          // 화면 모양
const PRE = CFG.storagePrefix || 'bubble.';
const LS = {
  get(k, d) { try { const v = localStorage.getItem(PRE + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(PRE + k, JSON.stringify(v)); } catch (e) { /* 저장 못 해도 게임은 계속 */ } },
};
const CTRLS = ['aim', 'pad', 'sling'], CC = CFG.controls || {};
const CTRL0 = pick(CC.default, CTRLS, { a: 'aim', b: 'pad', c: 'sling' }[V]);
let CTRL = pick(QS.get('ctrl'), CTRLS, CC.choose ? pick(LS.get('ctrl'), CTRLS, CTRL0) : CTRL0);  // 조작 방식
const root = document.documentElement; root.dataset.v = V; root.dataset.ctrl = CTRL;
const OPT = { shape: !!LS.get('shape', false) };                                                 // 색 구별 돕는 모양 표시
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const TAU = Math.PI * 2;
let seed = +QS.get('seed') || 0;
const rand = () => { if (!seed) return Math.random(); seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const rnd = (a, b) => a + Math.random() * (b - a);
const EN = V === 'b';
const T = EN
  ? { strike: 'STRIKE!', nice: 'NICE PITCH!', hit: 'HIT!', long: 'BIG HIT!', hr: 'HOME RUN!', ball: 'BALL', walk: 'BASE ON BALLS', k: 'STRIKE OUT!', clear: 'INNING CLEAR!', ready: 'PLAY BALL!', inn: n => 'ROUND ' + n, innS: n => String(n), fire: 'FIRE BALL', next: 'NEXT', foul: 'FOUL' }
  : { strike: '스트라이크!', nice: '나이스 피칭!', hit: '안타!', long: '장타!', hr: '홈런!', ball: '볼', walk: '볼넷! 밀어내기', k: '삼진!', clear: '이닝 종료!', ready: '플레이 볼!', inn: n => n + '회', innS: n => n + '회', fire: '불꽃 강속구', next: 'NEXT', foul: '파울' };

// ---------- 판 크기 (논리 좌표) ----------
const D = 40, R = 20, ROWH = D * 0.8660254, COLS = 9, W = COLS * D;
const CEIL0 = 10, ROWS_DEAD = 11;                 // 11줄을 넘으면 끝
const DEAD_Y = CEIL0 + ROWS_DEAD * ROWH + 4;
const HMIN = DEAD_Y + 135, HMAX = DEAD_Y + 215;
const AMAX = 1.36, SPEED = 1050, HIT2 = (D * 0.84) ** 2;
let H = HMIN, SC = 1, DPR = 1, LX = W / 2, LY = DEAD_Y + 62;

const cv = $('#cv'), ctx = cv.getContext('2d');
const elApp = $('#app'), elField = $('#field'), elTop = $('#top'), elDock = $('#dock'), ov = $('#ov');
const FNUM = '"BRGame","Noto Sans KR",sans-serif', FKO = '"BHS","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif', FPX = '"PS2P","BRGame",monospace';

// ---------- 그림 ----------
const IMG = {};
const loadImg = (key, src) => new Promise(res => { if (!src) return res(); const im = new Image(); im.onload = () => { IMG[key] = im; res(); }; im.onerror = () => res(); im.src = src; });
const BALLS = CFG.balls || [];
const SPR = { px: 0, balls: [], glow: [] };
function mark(g, i, x, y, r) {   // 색 구별을 돕는 모양 (색마다 다른 모양)
  g.save(); g.translate(x, y); g.beginPath();
  const k = i % 7;
  if (k === 0) g.arc(0, 0, r * .9, 0, TAU);
  else if (k === 1) { g.moveTo(0, -r); g.lineTo(r, r * .8); g.lineTo(-r, r * .8); g.closePath(); }
  else if (k === 2) g.rect(-r * .82, -r * .82, r * 1.64, r * 1.64);
  else if (k === 3) { g.moveTo(0, -r * 1.1); g.lineTo(r * .9, 0); g.lineTo(0, r * 1.1); g.lineTo(-r * .9, 0); g.closePath(); }
  else if (k === 4) { for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j * Math.PI / 5, q = j & 1 ? r * .5 : r * 1.15; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); }
  else if (k === 5) { const w = r * .36; g.rect(-w, -r, w * 2, r * 2); g.rect(-r, -w, r * 2, w * 2); }
  else { g.moveTo(-r, -r * .5); g.lineTo(r, -r * .5); g.lineTo(r, r * .5); g.lineTo(-r, r * .5); g.closePath(); }
  g.fillStyle = '#fff'; g.strokeStyle = '#0b1030'; g.lineWidth = Math.max(1.5, r * .32); g.lineJoin = 'round'; g.stroke(); g.fill(); g.restore();
}
function buildSprites() {
  const px = Math.max(24, Math.ceil(D * SC * DPR));
  if (px === SPR.px && SPR.balls.length) return;
  SPR.px = px;
  SPR.balls = BALLS.map((b, i) => {
    const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    if (IMG['ball' + i]) g.drawImage(IMG['ball' + i], 0, 0, px, px);
    else { const gr = g.createRadialGradient(px * .35, px * .3, px * .05, px / 2, px / 2, px / 2); gr.addColorStop(0, '#fff'); gr.addColorStop(.5, b.glow); gr.addColorStop(1, '#0008'); g.fillStyle = gr; g.beginPath(); g.arc(px / 2, px / 2, px / 2 - 1, 0, TAU); g.fill(); }
    if (OPT.shape) mark(g, i, px / 2, px / 2, px * .19);
    return c;
  });
  SPR.glow = BALLS.map(b => { const s = Math.ceil(px * 2.4); const c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d'); const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, b.glow + 'cc'); gr.addColorStop(.35, b.glow + '55'); gr.addColorStop(1, b.glow + '00'); g.fillStyle = gr; g.fillRect(0, 0, s, s); return c; });
}

// ---------- 게임 상태 ----------
const G = {
  state: 'load', mode: 'inning', inning: 1, level: 1, score: 0, shown: 0, best: 0,
  grid: [], parity: 0, ceil: 0, shift: 0,
  cur: 0, next: 1, fire: false, ang: 0, aiming: false, pull: 0, shot: null, reload: 1,
  B: 0, S: 0, combo: 0, colors: 3, startScore: 0, recorded: false, ringOffT: 1, sinceRow: 0, st: null, run: null,
  parts: [], falls: [], pops: [], texts: [], calls: [],
  shake: 0, t: 0, bk: 'idle', bkT: 0, danger: false, flash: 0, padDir: 0, keyDir: 0, keyHold: 0, paused: false, endT: 0,
};
const rowOdd = r => ((r + G.parity) & 1) === 1;
const rowLen = r => (rowOdd(r) ? COLS - 1 : COLS);
const cellX = (r, c) => R + c * D + (rowOdd(r) ? R : 0);
const ceilY = () => CEIL0 + G.ceil * ROWH;
const cellY = r => ceilY() + R + r * ROWH;
const rowAt = r => { while (G.grid.length <= r) G.grid.push(new Array(rowLen(G.grid.length)).fill(null)); return G.grid[r]; };
const getB = (r, c) => (r >= 0 && r < G.grid.length ? G.grid[r][c] || null : null);
const mk = c => ({ c, ox: 0, oy: 0, vx: 0, vy: 0, pop: 0 });
function neigh(r, c) {
  const o = rowOdd(r), a = o ? c : c - 1, out = [];
  for (const [rr, cc] of [[r, c - 1], [r, c + 1], [r - 1, a], [r - 1, a + 1], [r + 1, a], [r + 1, a + 1]]) if (rr >= 0 && cc >= 0 && cc < rowLen(rr)) out.push([rr, cc]);
  return out;
}
function eachBall(fn) { for (let r = 0; r < G.grid.length; r++) { const row = G.grid[r]; for (let c = 0; c < row.length; c++) if (row[c]) fn(row[c], r, c); } }
function lowestRow() { for (let r = G.grid.length - 1; r >= 0; r--) if (G.grid[r].some(Boolean)) return r; return -1; }
function colorsOnBoard() { const s = new Set(); eachBall(b => s.add(b.c)); return [...s]; }
function pickColor() {   // 다음 공 색: 아래쪽으로 드러난 공의 색을 더 자주 줘서 던질 곳이 없는 일을 줄임
  const cs = colorsOnBoard(); if (!cs.length) return Math.floor(rand() * G.colors);
  const open = []; eachBall((b, r, c) => { const a = rowOdd(r) ? c : c - 1; if (!getB(r + 1, a) || !getB(r + 1, a + 1)) open.push(b.c); });
  if (open.length && rand() < .8) return open[Math.floor(rand() * open.length)];
  return cs[Math.floor(rand() * cs.length)];
}

// ---------- 이닝(단계) 만들기 ----------
// f(x, r): x = 가로 자리(0.5~8.5), r = 줄 번호. 돌려주는 값: 수 = 색 차례(색 수에 맞춰 돌려 씀), -1 = 빈 칸, null = 무작위(가까운 색끼리 뭉침)
const INNINGS = [
  { ko: '몸풀기', en: 'WARM UP', rows: 4, colors: 3, f: (x, r) => Math.floor(x / 3) + (r >> 1) },
  { ko: '커브볼', en: 'CURVE BALL', rows: 5, colors: 3, f: (x, r) => Math.floor(x + r * .5) },
  { ko: '다이아몬드', en: 'DIAMOND', rows: 5, colors: 4, f: (x, r) => Math.floor((Math.abs(x - 4.5) + r * .75) / 1.2) },
  { ko: '기둥 무너뜨리기', en: 'PILLARS', rows: 6, colors: 4, f: (x, r) => (r < 2 ? Math.floor(x / 2.25) + r : Math.floor(x) % 3 === 2 ? -1 : Math.floor(x / 3) + ((r - 2) >> 1) + 1) },
  { ko: '과녁 맞히기', en: 'BULLSEYE', rows: 7, colors: 5, f: (x, r) => Math.floor(Math.hypot(x - 4.5, (r - 3) * .866) / 1.05) },
  { ko: '지그재그', en: 'ZIGZAG', rows: 8, colors: 5, f: (x, r) => Math.floor((x + Math.abs((r % 4) - 2) * .8) / 1.6) },
  { ko: '럭키 세븐', en: 'LUCKY SEVEN', rows: 7, colors: 6, f: (x, r) => (Math.abs(x - 4.5) > (r <= 3 ? .9 + 1.25 * (3 - r) : .9 + .65 * (r - 3)) ? -1 : r === 3 ? 0 : null) },
  { ko: '철벽 수비', en: 'IRON WALL', rows: 7, colors: 6, f: (x, r) => Math.floor(x / 3) + r * 2 },
  { ko: '9회말 투아웃', en: 'LAST INNING', rows: 8, colors: 7, clump: .45, f: null },
];
const ENDLESS = { rows: 5, colors: 4, f: null };
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function buildBoard(def) {
  G.grid = []; G.parity = 0; G.ceil = 0; G.shift = 0;
  const n = G.colors, perm = shuffle([...Array(n).keys()]), clump = def.clump == null ? .5 : def.clump;
  for (let r = 0; r < def.rows; r++) {
    const row = rowAt(r);
    for (let c = 0; c < row.length; c++) {
      const v = def.f ? def.f(cellX(r, c) / D, r) : null;
      if (v === -1) continue;
      if (v == null) { const near = neigh(r, c).map(([rr, cc]) => getB(rr, cc)).filter(Boolean); row[c] = mk(near.length && rand() < clump ? near[Math.floor(rand() * near.length)].c : Math.floor(rand() * n)); }
      else row[c] = mk(perm[((v % n) + n) % n]);
    }
  }
  floating().forEach(([r, c]) => { G.grid[r][c] = null; });   // 혹시 떠 있는 공이 생기면 지움
}
function newRowTop() {
  G.parity ^= 1; const len = rowLen(0), row = [];
  for (let c = 0; c < len; c++) row.push(mk(c > 0 && rand() < .45 ? row[c - 1].c : Math.floor(rand() * G.colors)));
  G.grid.unshift(row);
}

// ---------- 충돌·자리 찾기 ----------
function collideAt(x, y) {
  const cy0 = ceilY();
  if (y - R <= cy0) return true;
  const r0 = Math.round((y - cy0 - R) / ROWH);
  for (let r = Math.max(0, r0 - 1); r <= r0 + 1 && r < G.grid.length; r++) {
    const row = G.grid[r], yy = cellY(r) - y;
    for (let c = 0; c < row.length; c++) { if (!row[c]) continue; const xx = cellX(r, c) - x; if (xx * xx + yy * yy < HIT2) return true; }
  }
  return false;
}
function snapCell(x, y) {
  const r0 = Math.round((y - ceilY() - R) / ROWH);
  let best = null, bd = 1e9;
  for (let span = 1; span <= 2 && !best; span++) {
    for (let r = Math.max(0, r0 - span); r <= r0 + span; r++) {
      const len = rowLen(r);
      for (let c = 0; c < len; c++) {
        if (getB(r, c)) continue;
        if (r > 0 && !neigh(r, c).some(([rr, cc]) => getB(rr, cc))) continue;
        const dx = cellX(r, c) - x, dy = cellY(r) - y, d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = [r, c]; }
      }
    }
  }
  return best;
}
function trace(ang) {
  let x = LX, y = LY, dx = Math.sin(ang), dy = -Math.cos(ang), len = 0;
  const pts = [[x, y]], fire = G.fire;
  while (len < 1600) {
    x += dx * 5; y += dy * 5; len += 5;
    if (x < R) { x = 2 * R - x; dx = -dx; pts.push([R, y]); } else if (x > W - R) { x = 2 * (W - R) - x; dx = -dx; pts.push([W - R, y]); }
    if (fire ? y - R <= ceilY() : collideAt(x, y)) break;
  }
  pts.push([x, y]);
  return { pts, x, y, cell: fire ? null : snapCell(x, y) };
}
function flood(r, c) {
  const col = getB(r, c).c, seen = new Set([r + ',' + c]), q = [[r, c, 0]], out = [];
  while (q.length) { const [rr, cc, d] = q.shift(); out.push([rr, cc, d]); for (const [nr, nc] of neigh(rr, cc)) { const k = nr + ',' + nc, b = getB(nr, nc); if (b && b.c === col && !seen.has(k)) { seen.add(k); q.push([nr, nc, d + 1]); } } }
  return out;
}
function floating() {
  const seen = new Set(), q = [];
  if (G.grid.length) G.grid[0].forEach((b, c) => { if (b) { seen.add('0,' + c); q.push([0, c]); } });
  while (q.length) { const [r, c] = q.pop(); for (const [nr, nc] of neigh(r, c)) { const k = nr + ',' + nc; if (getB(nr, nc) && !seen.has(k)) { seen.add(k); q.push([nr, nc]); } } }
  const out = []; eachBall((b, r, c) => { if (!seen.has(r + ',' + c)) out.push([r, c]); });
  return out;
}

// ---------- 소리 (게임 안에서 만든 소리. 음악 파일을 config.js 에 넣으면 그 파일을 씀) ----------
const AU = {
  ctx: null, on: LS.get('snd', true), out: null, mus: null, nbuf: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => 0); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; this.ctx = new AC();
      this.out = this.ctx.createGain(); this.out.gain.value = .5; this.out.connect(this.ctx.destination);
      this.mus = this.ctx.createGain(); this.mus.gain.value = clamp((CFG.music && CFG.music.volume) == null ? .5 : CFG.music.volume, 0, 1) * .8; this.mus.connect(this.ctx.destination);
      const n = this.ctx.sampleRate; this.nbuf = this.ctx.createBuffer(1, n, n); const a = this.nbuf.getChannelData(0); for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
    } catch (e) { this.ctx = null; this.on = false; }
  },
  tone(f, d, type, vol, to, delay, dest) {
    if (!this.ctx || (!dest && !this.on)) return; const t = this.ctx.currentTime + (delay || 0), o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol || .2, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d);
    o.connect(g); g.connect(dest || this.out); o.start(t); o.stop(t + d + .02);
  },
  noise(d, vol, hp, delay, dest) {
    if (!this.ctx || (!dest && !this.on)) return; const t = this.ctx.currentTime + (delay || 0);
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp || 800;
    g.gain.setValueAtTime(vol || .2, t); g.gain.exponentialRampToValueAtTime(.0008, t + d);
    s.buffer = this.nbuf; s.connect(f); f.connect(g); g.connect(dest || this.out); s.start(t, Math.random() * .5, d + .02);
  },
};
// 배경 음악: 16분음표 단위로 미리 조금씩 예약해서 연주 (8마디 반복, 직접 지은 가락)
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
const BGM = {
  on: LS.get('bgm', true), kind: '', timer: 0, step: 0, t: 0, el: null,
  CH: [[45, 3], [41, 4], [48, 4], [43, 4], [45, 3], [41, 4], [43, 4], [40, 4]],          // 마디마다 [낮은 뿌리음, 3 = 단조 · 4 = 장조]
  ARP: [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 1, 0, 1, 2, 3],
  LEAD: [
    [76, 0, 0, 76, 0, 74, 76, 0, 79, 0, 0, 76, 0, 0, 0, 0], [77, 0, 0, 77, 0, 76, 77, 0, 81, 0, 0, 77, 0, 0, 72, 0],
    [79, 0, 0, 79, 0, 76, 79, 0, 84, 0, 0, 83, 0, 0, 79, 0], [74, 0, 0, 74, 0, 71, 74, 0, 79, 0, 81, 0, 83, 0, 0, 0],
    [81, 0, 0, 0, 0, 0, 0, 0, 79, 0, 0, 0, 76, 0, 0, 0], [77, 0, 0, 0, 0, 0, 0, 0, 81, 0, 0, 0, 84, 0, 0, 0],
    [83, 0, 0, 0, 0, 0, 79, 0, 74, 0, 0, 0, 71, 0, 0, 0], [76, 0, 0, 0, 0, 0, 0, 0, 80, 0, 0, 0, 83, 0, 86, 0],
  ],
  file() { if (this.el === null) { const src = CFG.music && CFG.music.bgm; if (src) { this.el = new Audio(src); this.el.loop = true; this.el.volume = clamp(CFG.music.volume == null ? .5 : CFG.music.volume, 0, 1); } else this.el = false; } return this.el; },
  play(kind) {
    if (this.kind !== kind) { this.kind = kind; this.step = 0; this.t = 0; }
    const el = this.file(); if (el) { if (this.on && kind) el.play().catch(() => 0); else el.pause(); return; }
    if (!this.timer) this.timer = setInterval(() => this.tick(), 50);
  },
  stop() { this.kind = ''; const el = this.file(); if (el) el.pause(); },
  hold(p) { const el = this.file(); if (el) { if (p || !this.on || !this.kind) el.pause(); else el.play().catch(() => 0); } },
  bpm() { if (this.kind === 'title') return 116; const b = G.mode === 'endless' ? 130 + Math.min(G.level, 12) * 2 : 126 + G.inning * 2; return b + (G.danger ? 8 : 0); },
  tick() {
    if (!AU.ctx || !this.on || !this.kind || G.paused || document.hidden || AU.ctx.state !== 'running') return;
    const now = AU.ctx.currentTime; if (this.t < now) this.t = now + .06;
    while (this.t < now + .24) { this.note(this.step, this.t - now); this.t += 15 / this.bpm(); this.step = (this.step + 1) % 128; }
  },
  note(st, dl) {
    const bar = st >> 4, s = st & 15, [root, q] = this.CH[bar], M = AU.mus, calm = this.kind === 'title', sd = 15 / this.bpm();
    if (s % 4 === 0) { AU.tone(150, .13, 'sine', calm ? .32 : .5, 42, dl, M); }                                   // 큰북
    if (!calm && (s === 4 || s === 12)) { AU.noise(.11, .2, 1600, dl, M); AU.tone(190, .07, 'triangle', .14, 120, dl, M); }   // 작은북
    if (s % 4 === 2) AU.noise(.045, calm ? .05 : .09, 7000, dl, M); else if (!calm && G.danger && (s & 1)) AU.noise(.025, .05, 8000, dl, M);
    if (s % 4 === 2) AU.tone(midi(root + 12), sd * 1.1, 'sawtooth', .085, 0, dl, M); else if (s === 0 || s === 8 || s === 11) AU.tone(midi(root), sd * 1.4, 'sawtooth', .1, 0, dl, M);   // 베이스
    const tones = [0, q, 7, 12]; AU.tone(midi(root + 24 + tones[this.ARP[s]]), sd * .9, 'triangle', calm ? .05 : .04, 0, dl, M);
    const L = this.LEAD[bar & 7][s];
    if (L && (!calm || bar >= 4)) { let len = 1; while (len < 6 && s + len < 16 && !this.LEAD[bar & 7][s + len]) len++; AU.tone(midi(L), sd * len * .92, 'square', .045, 0, dl, M); AU.tone(midi(L) * 1.006, sd * len * .92, 'square', .025, 0, dl, M); }
  },
};
const SFX = {
  ui() { AU.tone(660, .06, 'square', .12); },
  shoot() { AU.noise(.12, .22, 1200); AU.tone(520, .12, 'triangle', .18, 180); },
  wall() { AU.tone(980, .04, 'square', .08); },
  stick() { AU.tone(190, .07, 'sine', .3, 110); },
  pop(i) { AU.tone(440 * Math.pow(2, Math.min(i, 14) / 7), .09, 'square', .13, 0, i * .045); AU.noise(.05, .1, 3000, i * .045); },
  drop(n) { for (let i = 0; i < Math.min(n, 6); i++) AU.tone(700 - i * 60, .16, 'triangle', .14, 240, .2 + i * .05); },
  strike() { AU.tone(880, .09, 'square', .12); AU.tone(1320, .14, 'square', .12, 0, .08); },
  ball() { AU.tone(160, .16, 'sawtooth', .12, 120); },
  walk() { AU.tone(330, .14, 'square', .16); AU.tone(247, .22, 'square', .16, 0, .15); AU.noise(.3, .18, 300, .1); },
  k() { [523, 659, 784, 1047, 1319].forEach((f, i) => AU.tone(f, .14, 'square', .14, 0, i * .07)); },
  clear() { [523, 659, 784, 659, 784, 1047].forEach((f, i) => AU.tone(f, .2, 'square', .15, 0, i * .12)); },
  over() { [392, 330, 262, 196].forEach((f, i) => AU.tone(f, .3, 'triangle', .2, 0, i * .22)); },
  fire() { AU.noise(.5, .3, 500); AU.tone(140, .5, 'sawtooth', .2, 60); },
};

// ---------- 효과 ----------
const on3 = () => !!(window.D3 && D3.on);   // [D53-02] 3D 화면이면 공 · 부캉이 · 불꽃은 view3d.js 가 그림 (글자 · 조준점 · 손가락만 여기서)
function burst(x, y, col, n) {
  if (on3()) { D3.fx.sparks(x, y, Math.min(n + 4, 18), [col, col, '#ffffff'], 24); return; }
  for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(60, 260); G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: rnd(.3, .6), max: .6, size: rnd(1.6, 4), col, g: 320, k: 'dot' }); }
  G.parts.push({ x, y, vx: 0, vy: 0, life: .28, max: .28, size: R * .7, col, g: 0, k: 'ring' });
  for (let i = 0; i < 2; i++) G.parts.push({ x: x + rnd(-12, 12), y: y + rnd(-12, 12), vx: 0, vy: -20, life: rnd(.3, .5), max: .5, size: rnd(5, 9), col: '#ffffff', g: 0, k: 'star' });
}
function addText(x, y, str, col, size) { G.texts.push({ x, y, str, col: col || '#fff', size: size || 18, life: .9, max: .9 }); }
function callout(str, kind) { G.calls.push({ str, kind: kind || 'good', life: 1.15, max: 1.15 }); if (G.calls.length > 2) G.calls.shift(); }
function setBk(name, dur) { G.bk = name; G.bkT = dur || 0; }

// ---------- 진행 ----------
function hud() {
  $('#uiInn').textContent = G.mode === 'tutorial' ? L('연습', 'TRY') : G.mode === 'endless' ? (EN ? 'LV ' + G.level : 'Lv.' + G.level) : T.innS(G.inning);
  $('#uiBest').textContent = fmt(Math.max(G.best, G.score));
  [...$('#lampB').querySelectorAll('span')].forEach((s, i) => s.classList.toggle('on', i < G.B));
  [...$('#lampS').querySelectorAll('span')].forEach((s, i) => s.classList.toggle('on', i < G.S));
  $('#uiFire').classList.toggle('on', G.fire);
  drawNext();
}
const fmt = n => (EN ? String(Math.floor(n)).padStart(6, '0') : Math.floor(n).toLocaleString('en-US'));
function bump(id) { const e = $(id); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }
function drawNext() {
  const c = $('#cvNext'), g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
  const im = SPR.balls[G.next]; if (im) g.drawImage(im, 6, 6, c.width - 12, c.height - 12);
}
const newStat = () => ({ shots: 0, hits: 0, maxCombo: 0, hr: 0, k: 0 });
G.st = newStat(); G.run = newStat();
function start(mode, inning) {
  AU.init();
  G.mode = mode; G.inning = inning || 1; G.level = 1; G.score = 0; G.shown = 0; G.combo = 0; G.run = newStat(); G.recorded = false;
  G.best = LS.get('best.' + mode, 0);
  beginInning();
}
function beginInning() {
  hidePanel(); G.paused = false; setupBoard(); G.startScore = G.score; G.st = newStat(); G.combo = 0; G.state = 'play'; BGM.play('play');
  if (G.mode === 'endless') callout(T.ready, 'info');
  else { const d = INNINGS[Math.min(G.inning, INNINGS.length) - 1]; callout(T.inn(G.inning), 'info'); callout(EN ? d.en : d.ko, 'gold'); }
  SFX.strike();
}
function setupBoard() {
  const def = G.mode === 'endless' ? ENDLESS : INNINGS[Math.min(G.inning, INNINGS.length) - 1];
  G.colors = Math.min(def.colors, BALLS.length);
  buildBoard(def);
  G.parts = []; G.falls = []; G.pops = []; G.texts = []; G.calls = []; G.shot = null; G.ang = 0; G.B = 0; G.S = 0; G.fire = false; G.danger = false;
  G.cur = pickColor(); G.next = pickColor(); G.reload = 0; G.sinceRow = 0; setBk('idle'); loadBg(); hud();
}
const SWAP = !!CFG.allowSwap;   // [D10-04] 공 바꾸기: 하코 결정으로 끔(다음 공 표시만). 팀 설정 config.js allowSwap 에서만 켬
function swap() {
  if (!SWAP || G.state !== 'play' || G.fire || G.cur < 0 || (G.mode === 'tutorial' && G.tut.busy)) return;
  const t = G.cur; G.cur = G.next; G.next = t; G.reload = .5; SFX.ui(); hud();
  if (G.mode === 'tutorial') tutSwapped();
}
function ringNotice() { if (G.st.shots === ringLimit() && G.mode !== 'tutorial') { G.ringOffT = 0; addText(W / 2, DEAD_Y - 24, L('이제 예상 위치 표시가 사라져요!', 'GUIDE OFF!'), '#ffd23f', 15); } }
function shoot() {
  if (G.state !== 'play' || G.shot || G.cur < 0 || (G.mode === 'tutorial' && G.tut.busy)) return;
  AU.init();
  G.shot = { x: LX, y: LY, dx: Math.sin(G.ang), dy: -Math.cos(G.ang), c: G.cur, fire: G.fire, rot: 0, trail: [], burned: 0 };
  if (G.fire) SFX.fire(); else SFX.shoot();
  G.fire = false; G.cur = G.next; G.next = G.mode === 'tutorial' ? G.cur : pickColor(); G.reload = 0; G.st.shots++; ringNotice(); G.aiming = false; G.pull = 0;
  setBk('throw', .32); hud();
}
function removeCells(list, how, ox, oy) {
  let maxD = 0;
  list.forEach(([r, c, d], i) => {
    const b = G.grid[r][c]; if (!b) return; G.grid[r][c] = null;
    const x = cellX(r, c), y = cellY(r);
    if (how === 'pop') { const delay = (d == null ? i : d) * .05; maxD = Math.max(maxD, delay); G.pops.push({ x, y, c: b.c, delay, i }); }
    else G.falls.push({ x, y, c: b.c, vx: rnd(-70, 70) + (x - ox) * .6, vy: rnd(-160, -20), rot: 0, vr: rnd(-8, 8), delay: (oy == null ? 0 : .12) + rnd(0, .12) });
  });
  return maxD;
}
function land(s) {
  const cell = snapCell(s.x, s.y) || snapCell(s.x - s.dx * 12, s.y - s.dy * 12);
  G.shot = null;
  if (!cell) return G.mode === 'tutorial' ? tutLand([], s.x, s.y) : miss();
  const [r, c] = cell; rowAt(r)[c] = mk(s.c); const nb = G.grid[r][c]; nb.pop = 1;
  const x = cellX(r, c), y = cellY(r);
  eachBall((b, rr, cc) => { const dx = cellX(rr, cc) - x, dy = cellY(rr) - y, d = Math.hypot(dx, dy); if (d > 0 && d < D * 3.2) { const k = 46 / (1 + d / D); b.vx += (s.dx * .6 + dx / d * .4) * k; b.vy += (s.dy * .6 + dy / d * .4) * k; } });
  SFX.stick();
  const grp = flood(r, c);
  if (G.mode === 'tutorial') return tutLand(grp, x, y);
  if (grp.length >= 3) {
    removeCells(grp, 'pop');
    const fl = floating(); removeCells(fl, 'fall', x, y);
    scorePop(grp.length, fl.length, x, y);
  } else if (grp.length === 2) foul(x, y);
  else miss();
  afterShot();
}
function scorePop(n, m, x, y) {
  G.combo++; G.st.hits++; G.st.maxCombo = Math.max(G.st.maxCombo, G.combo);
  const mult = Math.min(G.combo, 5), lv = G.mode === 'endless' ? Math.min(G.level, 15) : G.inning;
  const pts = (n * 10 + m * 30 + (m >= 3 ? m * 20 : 0)) * mult * (1 + (lv - 1) * .1);
  addScore(pts);
  for (let i = 0; i < n; i++) SFX.pop(i);
  if (m) SFX.drop(m);
  addText(x, y - 16, '+' + Math.round(pts), V === 'c' ? '#1f3fd0' : '#fff', 20 + Math.min(m, 6) * 2);
  if (G.combo >= 2) addText(LX, LY - 66, EN ? G.combo + ' COMBO' : G.combo + '연속!', '#ffd23f', 15);
  if (m >= 6) { callout(T.hr, 'hot'); G.shake = .45; G.flash = .5; setBk('cheer', 1.1); G.st.hr++; }
  else if (m >= 3) { callout(T.long, 'gold'); G.shake = .25; setBk('cheer', .9); }
  else if (m >= 1) callout(T.hit, 'gold');
  else if (n >= 5) callout(T.nice, 'good');
  else callout(T.strike, 'good');
  // 스트라이크 등: 3개 모이면 삼진 → 불꽃 강속구. [D10-05] 조건은 config.js fireRule (streak: 못 터뜨리면 0으로, minPop: 이만큼 터뜨리거나 공을 떨어뜨려야 스트라이크)
  const strike = n >= FR.minPop || m > 0;
  if (strike) { G.S++; bump('#lampS'); SFX.strike(); }
  if (strike && G.S >= 3) { G.S = 0; G.B = 0; G.fire = true; setTimeout(() => { if (G.state === 'play') { callout(T.k, 'hot'); SFX.k(); addScore(300 * lv); G.flash = .4; G.st.k++; } }, 420); }
  if (G.mode === 'endless' && G.score > 1500 * G.level * (G.level + 1)) { G.level++; G.colors = Math.min(4 + Math.floor(G.level / 2), BALLS.length); callout(EN ? 'LEVEL ' + G.level : '레벨 ' + G.level, 'info'); loadBg(); }
}
function addScore(p) { G.score += Math.round(p); if (G.score > G.best) { G.best = G.score; LS.set('best.' + G.mode, G.best); } }
const FR = Object.assign({ streak: true, minPop: 3 }, CFG.fireRule || {});
function strikeReset() { if (FR.streak && G.S) { G.S = 0; hud(); } }
function miss() {
  G.combo = 0; strikeReset(); G.B++; bump('#lampB');
  if (G.B > 3) { G.B = 0; G.S = 0; callout(T.walk, 'bad'); SFX.walk(); push(); }
  else { SFX.ball(); addText(LX, LY - 44, T.ball + ' ' + G.B, '#3ddc84', 16); }
}
function foul(x, y) { strikeReset(); SFX.wall(); addText(x, y - 20, T.foul, '#ffd23f', 16); }   // 같은 색 옆에 붙이면 파울: 볼로 세지 않음
function push() {
  if (G.mode === 'endless') newRowTop(); else G.ceil++;
  G.shift = -ROWH; G.shake = .3;
}
function afterShot() {
  let low = lowestRow();
  while (G.grid.length > low + 1) G.grid.pop();   // 빈 줄 정리
  if (G.mode === 'endless') {   // 끝없이 모드: 몇 번 던질 때마다 새 줄이 내려옴 (레벨이 오를수록 자주)
    let added = 0; G.sinceRow++;
    if (G.sinceRow >= Math.max(G.level >= 16 ? 2 : 3, 9 - Math.floor(G.level / 2))) { G.sinceRow = 0; newRowTop(); added++; SFX.wall(); }
    while (lowestRow() < 3 && added < 4) { newRowTop(); added++; }
    if (added) { G.shift = -ROWH * added; low = lowestRow(); }
  }
  if (low < 0) return win();
  if (low + G.ceil >= ROWS_DEAD) return lose();
  G.danger = low + G.ceil >= ROWS_DEAD - 2;
  const cs = colorsOnBoard();
  if (!G.fire && !cs.includes(G.cur)) G.cur = pickColor();
  if (!cs.includes(G.next)) G.next = pickColor();
  hud();
}

// ---------- 연습 판(튜토리얼): 직접 따라 하며 조작 익히기 ----------
// 색 번호: 0 빨강 · 1 파랑 · 2 노랑 · 3 초록. 칸 = [줄, 칸], 줄 0 은 9칸, 줄 1 은 8칸(반 칸 밀림)
const TUT = [
  { rows: [[2, 0, 0, 2, 1, 1, 3, 3, 2]], cur: 0, next: 0, tgt: [1, 1] },
  { rows: [[3, 3, 2, 0, 0, 3, 1, 1, 3]], cur: 0, next: 2, tgt: [1, 3] },
  { rows: [[-1, -1, -1, 1, 1, -1, -1, -1, -1], [-1, -1, 2, 2, -1, -1, -1, -1], [-1, -1, 3, 3, -1, -1, -1, -1, -1]], cur: 1, next: 1, tgt: [0, 5], drop: true },
];
const coach = document.createElement('div'); coach.className = 'coach'; coach.hidden = true; $('#screen').appendChild(coach);
let tutNext = '';
function aimText(what) {
  const wide = root.dataset.layout === 'wide';
  if (CTRL === 'sling') return `공을 <b>아래로 당겼다가</b> 놓으면 반대쪽으로 날아가요. ${what}`;
  if (CTRL === 'pad') return `<b>레버</b>로 방향을 잡고 빨간 <b>발사</b> 버튼! ${what}`;
  if (wide) return `<b>마우스</b>로 방향을 잡고 <b>클릭</b>! ${what} <small>키보드 ← → 와 스페이스도 돼요</small>`;
  return `화면을 <b>누른 채</b> 손가락을 움직여 겨누고, <b>손을 떼면</b> 던져요. ${what}`;
}
function tutSay(html, n) {
  coach.innerHTML = `<i>${L('연습', 'PRACTICE')} ${n}/3</i><p>${html}</p><button type="button" data-skip>${L('건너뛰기', 'SKIP')}</button>`;
  coach.hidden = false; coach.classList.remove('pop'); void coach.offsetWidth; coach.classList.add('pop');
}
coach.addEventListener('click', e => { if (e.target.closest('[data-skip]')) { SFX.ui(); tutEnd(); } });
function startTut(next) {
  AU.init(); tutNext = next || '';
  G.mode = 'tutorial'; G.inning = 1; G.level = 1; G.score = 0; G.shown = 0; G.combo = 0; G.best = 0; G.run = newStat(); G.recorded = true;
  G.tut = { step: 0, phase: 0, busy: false }; hidePanel(); G.paused = false; G.state = 'play'; BGM.play('play'); tutStep(0);
}
function tutStep(i) {
  const d = TUT[i]; G.tut.step = i; G.tut.phase = d.swap ? 0 : 1; G.tut.busy = false;
  G.colors = 4; G.grid = []; G.parity = 0; G.ceil = 0; G.shift = 0;
  d.rows.forEach((cols, r) => { const row = rowAt(r); cols.forEach((v, c) => { if (v >= 0 && c < row.length) row[c] = mk(v); }); });
  G.parts = []; G.falls = []; G.pops = []; G.texts = []; G.shot = null; G.ang = 0; G.B = 0; G.S = 0; G.fire = false; G.danger = false;
  G.cur = d.cur; G.next = d.next; G.reload = 0; setBk('idle'); loadBg(); hud(); tutText();
}
function tutText() {
  const i = G.tut.step, d = TUT[i];
  if (i === 0) tutSay(aimText('<b>빨간 공 2개</b> 옆에 맞혀서 3개를 만들어요!'), 1);
  else if (i === 1 && G.tut.phase === 0) tutSay(`지금 공은 <b>노란색</b>이라 맞는 짝이 없어요. ${CTRL === 'pad' ? '노란 <b>바꾸기</b> 버튼' : root.dataset.layout === 'wide' ? '왼쪽 <b>공 바꾸기</b>(또는 X 키)' : '아래 <b>공 바꾸기</b>나 왼쪽 작은 공'}을 눌러 다음 공과 바꿔요.`, 2);
  else if (i === 1) tutSay(`왼쪽 아래 <b>NEXT</b>는 다음에 나올 공이에요(이번엔 노랑). 공은 바꿀 수 없으니 미리 보고 계획해요! 지금은 <b>빨간 공 2개</b> 옆으로 던져요.`, 2);
  else tutSay('파란 공 3개를 터뜨리면 <b>밑에 매달린 공</b>까지 한꺼번에 떨어져요. 많이 떨어뜨리면 <b>홈런</b>!', 3);
}
function tutSwapped() { if (G.tut && G.tut.step === 1 && G.tut.phase === 0 && G.cur === 0) { G.tut.phase = 1; tutText(); } }
function tutLand(grp, x, y) {
  const d = TUT[G.tut.step]; G.tut.busy = true;
  if (grp.length >= 3) {
    removeCells(grp, 'pop'); const fl = floating(); removeCells(fl, 'fall', x, y);
    grp.forEach((g, i) => SFX.pop(i)); if (fl.length) SFX.drop(fl.length);
    callout(fl.length ? T.hit : T.strike, fl.length ? 'gold' : 'good'); setBk('cheer', 1); G.S = Math.min(2, G.S + 1); hud();
    if (d.drop && fl.length) G.shake = .3;
    coach.innerHTML = `<i>${L('연습', 'PRACTICE')} ${G.tut.step + 1}/3</i><p><b>${L('잘했어요!', 'NICE!')}</b> ${G.tut.step < 2 ? '다음으로 넘어가요.' : '연습 끝!'}</p>`;
    setTimeout(() => { if (G.mode !== 'tutorial') return; if (G.tut.step < TUT.length - 1) tutStep(G.tut.step + 1); else tutEnd(true); }, 1300);
  } else {
    SFX.ball(); addText(x, y - 20, L('아깝다!', 'MISS'), '#3ddc84', 18); setBk('surprise', .8);
    coach.innerHTML = `<i>${L('연습', 'PRACTICE')} ${G.tut.step + 1}/3</i><p>${G.tut.step === 1 && G.tut.phase === 0 ? '먼저 <b>공 바꾸기</b>를 눌러요.' : '<b>점선</b>이 같은 색 공에 닿게 겨눠 봐요.'} 다시 해 볼게요!</p>`;
    setTimeout(() => { if (G.mode === 'tutorial') tutStep(G.tut.step); }, 1100);
  }
}
function tutEnd(done) {
  coach.hidden = true; LS.set('seenTut', 1); LS.set('seenHow', 1);
  G.state = 'title'; G.mode = 'inning'; BGM.stop();
  if (done) SFX.clear();
  const nx = tutNext; tutNext = '';
  panel(`<h2>${done ? L('연습 끝!', 'READY!') : L('연습 건너뜀', 'SKIPPED')}</h2>
    <p>${L('경기에서는 이것도 기억해요', 'REMEMBER')}</p>
    <ol class="how">
      <li><span class="pic lampx b"><u></u><u></u><u></u></span><div><b>못 터뜨리면 볼</b><p>볼 4개면 볼넷, 한 줄이 내려와요. 같은 색 옆에 붙이면 파울이라 괜찮아요</p></div></li>
      <li><span class="pic lampx s"><u></u><u></u><u></u></span><div><b>스트라이크 3개면 삼진</b><p>못 터뜨리지 않고 연속 3번 터뜨리면 다음 공이 불꽃 강속구!</p></div></li>
    </ol>
    <button class="btn pri" data-act="${nx === 'endless' ? 'endless' : 'inn'}" data-n="1">${nx === 'endless' ? L('끝없이 모드 시작', 'START ENDLESS') : L('1회 시작!', 'PLAY BALL')}</button>
    <div class="row"><button class="btn" data-act="tut">${L('다시 연습', 'PRACTICE')}</button><button class="btn" data-act="title">${L('처음으로', 'TITLE')}</button></div>`, 'glass');
}
function drawTut() {   // 겨눌 곳 표시 + 손가락 따라 하기 그림
  if (G.mode !== 'tutorial' || G.state !== 'play' || G.tut.busy || G.shot) return;
  if (G.tut.step === 1) {   // 다음 공(NEXT)을 반짝
    const q = .5 + .5 * Math.sin(G.t * 6); ctx.save(); ctx.strokeStyle = `rgba(255,210,63,${.5 + q * .5})`; ctx.lineWidth = 3; ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(LX - 86, LY + 16, 24 + q * 5, 0, TAU); ctx.stroke(); ctx.restore();
  }
  if (G.tut.step === 1 && G.tut.phase === 0) {
    const p = .5 + .5 * Math.sin(G.t * 6); ctx.save(); ctx.strokeStyle = `rgba(255,210,63,${.5 + p * .5})`; ctx.lineWidth = 3; ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(LX - 86, LY + 16, 24 + p * 5, 0, TAU); ctx.stroke(); ctx.restore(); return;
  }
  const [r, c] = TUT[G.tut.step].tgt, tx = cellX(r, c), ty = cellY(r), p = (G.t * .7) % 1;
  ctx.save(); ctx.setLineDash([5, 5]); ctx.lineDashOffset = -G.t * 30; ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffd23f'; ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.arc(tx, ty, R + 2 + Math.sin(G.t * 6) * 2, 0, TAU); ctx.stroke(); ctx.restore();
  if (G.aiming) return;
  // 손가락: 겨누기 = 공에서 목표 쪽으로 밀기, 새총 = 공에서 반대쪽 아래로 당기기, 레버 = 목표만 표시
  if (CTRL === 'pad') return;
  const a = Math.atan2(tx - LX, -(ty - LY)), dist = CTRL === 'sling' ? 60 : 120, dir = CTRL === 'sling' ? -1 : 1;
  const k = p < .7 ? p / .7 : 1, fx = LX + Math.sin(a) * dist * k * dir, fy = LY - Math.cos(a) * dist * k * dir - (CTRL === 'sling' ? 0 : 20 * k);
  const al = p < .7 ? 1 : 1 - (p - .7) / .3;
  ctx.save(); ctx.globalAlpha = al * .9;
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(fx, fy, 22, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.shadowColor = '#36e6ff'; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(fx, fy, 10, 0, TAU); ctx.fill();
  if (p >= .7) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(fx, fy, 12 + (p - .7) * 80, 0, TAU); ctx.stroke(); }
  ctx.restore();
}

const GRADES = ['D', 'C', 'B', 'A', 'S'];
function gradeOf(st) {
  const acc = st.shots ? st.hits / st.shots : 0, p = acc * 75 + Math.min(st.maxCombo, 5) / 5 * 15 + Math.min(st.hr, 2) * 5;
  return p >= 86 ? 'S' : p >= 70 ? 'A' : p >= 54 ? 'B' : p >= 38 ? 'C' : 'D';
}
function sumRun() { const a = G.run, b = G.st; a.shots += b.shots; a.hits += b.hits; a.hr += b.hr; a.k += b.k; a.maxCombo = Math.max(a.maxCombo, b.maxCombo); }
function win() {
  G.state = 'clear'; G.endT = 0; G.danger = false; setBk('win'); callout(T.clear, 'hot'); BGM.stop(); SFX.clear();
  const bonus = Math.max(0, 40 - G.st.shots) * 50 * G.inning; addScore(1000 * G.inning + bonus);
  LS.set('inning', Math.max(LS.get('inning', 1), Math.min(G.inning + 1, INNINGS.length)));
  const gs = LS.get('grades', {}), g = gradeOf(G.st); if (GRADES.indexOf(g) > GRADES.indexOf(gs[G.inning] || '')) { gs[G.inning] = g; LS.set('grades', gs); }
  sumRun();
  for (let i = 0; i < 6; i++) setTimeout(() => burst(rnd(40, W - 40), rnd(60, DEAD_Y - 60), BALLS[i % BALLS.length].glow, 26), i * 180);
  hud();
}
function lose() { G.state = 'over'; G.endT = 0; G.danger = false; setBk('sad'); BGM.stop(); SFX.over(); G.shake = .5; sumRun(); hud(); }

// ---------- 기기 순위 (이름 대신 글자 3개, 이 기기에만 저장) ----------
const rankGet = m => { const a = LS.get('rank.' + m, []); return Array.isArray(a) ? a : []; };
const rankQual = (m, sc) => sc > 0 && (rankGet(m).length < 5 || sc > rankGet(m)[4].s);
function rankAdd(m, n, sc, at) {
  const a = rankGet(m), d = new Date(), e = { n, s: sc, at, d: (d.getMonth() + 1) + '.' + d.getDate() };
  a.push(e); a.sort((x, y) => y.s - x.s); if (a.length > 5) a.length = 5; LS.set('rank.' + m, a); return a.indexOf(e);
}

// ---------- 겹쳐 뜨는 판 ----------
function panel(html, cls, bgKey) {
  const bg = bgKey && CFG.backgrounds[bgKey] ? ` style="background-image:url(${CFG.backgrounds[bgKey]})"` : '';
  ov.innerHTML = `<div class="pn ${cls || ''}"${bg}>${html}</div>`; ov.classList.add('show');
}
function hidePanel() { ov.classList.remove('show'); ov.innerHTML = ''; }
const num = n => Math.floor(n).toLocaleString('en-US');
const L = (ko, en) => (EN ? en : ko);
function countUp(el) {
  const to = +el.dataset.count, t0 = performance.now();
  (function f(t) { const k = clamp((t - t0) / 900, 0, 1); el.textContent = num(to * (1 - Math.pow(1 - k, 3))); if (k < 1 && el.isConnected) requestAnimationFrame(f); })(t0);
}
function showTitle() {
  G.state = 'title'; G.paused = false; BGM.play('title');
  const t = CFG.title || { en: 'STRIKE POP', ko: '' }, ws = t.en.split(' '), best = Math.max(LS.get('best.inning', 0), LS.get('best.endless', 0)), un = LS.get('inning', 1);
  panel(`<div class="logo"><span class="en">${ws[0]}<i>${ws.slice(1).join(' ')}</i></span><span class="ko">${t.ko}</span></div>
    ${V === 'c' ? `<img class="hero" src="${CFG.character.idle}" alt="">` : ''}
    <button class="btn pri" data-act="go">${L('게임 시작', 'GAME START')}<small>${un > 1 ? `이닝 고르기 · ${un}회까지 열림` : '1회부터 9회까지 이닝 도전'}</small></button>
    <button class="btn" data-act="endless">${L('끝없이 모드', 'ENDLESS')}<small>최고 점수 ${num(best)}점</small></button>
    <div class="row three"><button class="btn" data-act="rank">${L('순위', 'RANK')}</button><button class="btn" data-act="how">${L('놀이 방법', 'HOW TO')}</button><button class="btn" data-act="set">${L('설정', 'OPTION')}</button></div>
    <p class="blink">${EN ? 'INSERT COIN · CREDIT 01' : V === 'c' ? '버튼을 눌러 시작해요' : 'PRESS START'}</p>`, 'title', V === 'c' ? 'day' : 'keyart');
}
const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10.5V8a5 5 0 0 1 10 0v2.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/></svg>';
function showSelect() {
  const un = LS.get('inning', 1), gs = LS.get('grades', {});
  panel(`<h2>${L('이닝 고르기', 'SELECT ROUND')}</h2>
    <div class="inns">${INNINGS.map((d, i) => { const n = i + 1, lock = n > un; return `<button class="innb${lock ? ' lock' : ''}${n === un ? ' now' : ''}" data-act="inn" data-n="${n}"${lock ? ' disabled' : ''}><b>${n}</b><small>${EN ? d.en : d.ko}</small><i class="g g-${gs[n] || 'x'}">${lock ? LOCK : gs[n] || '-'}</i></button>`; }).join('')}</div>
    <p>${L('이닝을 끝내면 다음 이닝이 열려요', 'CLEAR A ROUND TO UNLOCK THE NEXT')}</p>
    <button class="btn sm" data-act="title">${L('처음으로', 'TITLE')}</button>`, 'glass');
}
let howNext = '';
function showHow(next) {
  howNext = next || '';
  const b = i => `<img src="${(BALLS[i] || BALLS[0] || {}).img || ''}" alt="">`;
  const wide = root.dataset.layout === 'wide';
  const ctl = CTRL === 'sling' ? ['당겼다 놓기', '공을 아래로 당겼다 놓으면 반대쪽으로 날아가요'] : CTRL === 'pad' ? ['레버와 버튼', '레버로 방향을 잡고 빨간 버튼으로 던져요'] : wide ? ['겨누고 클릭', '마우스로 방향을 잡고 클릭하면 던져요'] : ['겨누고 손 떼기', '화면을 누른 채 방향을 잡고 손을 떼면 던져요'];
  panel(`<h2>${L('놀이 방법', 'HOW TO PLAY')}</h2>
    <ol class="how">
      <li><span class="pic aim">${b(0)}<i></i></span><div><b>${ctl[0]}</b><p>${ctl[1]}</p></div></li>
      <li><span class="pic tri">${b(1)}${b(1)}${b(1)}</span><div><b>같은 색 3개면 팡!</b><p>매달린 공까지 떨어뜨리면 안타, 많이 떨어뜨리면 홈런</p></div></li>
      <li><span class="pic lampx b"><u></u><u></u><u></u></span><div><b>못 터뜨리면 볼</b><p>볼 4개면 볼넷, 한 줄이 내려와요. 같은 색 옆에 붙이면 파울이라 괜찮아요</p></div></li>
      <li><span class="pic lampx s"><u></u><u></u><u></u></span><div><b>스트라이크 3개면 삼진</b><p>못 터뜨리지 않고 연속 3번 터뜨리면 다음 공이 불꽃 강속구!</p></div></li>
    </ol>
    <button class="btn pri" data-act="howok">${next ? L('시작하기', 'PLAY BALL') : L('알겠어요', 'OK')}</button>
    ${G.paused ? '' : `<button class="btn sm" data-act="tut">${L('연습 판에서 직접 해 보기', 'PRACTICE')}</button>`}`, 'glass');
}
const CTRL_NAME = { aim: '겨누고 손 떼기', pad: '레버와 버튼', sling: '당겼다 놓기(새총)' };
function showSet() {
  const onoff = v => (v ? L('켜짐', 'ON') : L('꺼짐', 'OFF'));
  panel(`<h2>${L('설정', 'OPTION')}</h2>
    <div class="sets">
      <button class="setb${AU.on ? ' on' : ''}" data-act="snd"><span>${L('효과음', 'SOUND')}</span><b>${onoff(AU.on)}</b></button>
      <button class="setb${BGM.on ? ' on' : ''}" data-act="bgm"><span>${L('배경 음악', 'MUSIC')}</span><b>${onoff(BGM.on)}</b></button>
      <button class="setb" data-act="tut"><span>${L('연습 판 다시 하기', 'PRACTICE')}<small>조준·발사·다음 공 보기 따라 하기</small></span><b>${L('시작', 'GO')}</b></button>
      <button class="setb${OPT.shape ? ' on' : ''}" data-act="shape"><span>${L('공에 모양 표시', 'SHAPES')}<small>색 구별이 어려울 때</small></span><b>${onoff(OPT.shape)}</b></button>
      ${CC.choose ? `<button class="setb on" data-act="ctrl"><span>${L('조작 방식', 'CONTROL')}<small>누를 때마다 바뀌어요</small></span><b>${CTRL_NAME[CTRL]}</b></button>` : ''}
    </div>
    <p>${L('기록과 설정은 이 기기에만 저장돼요', 'SAVED ON THIS DEVICE ONLY')}</p>
    <button class="btn pri" data-act="setok">${L('닫기', 'CLOSE')}</button>`, 'glass');
}
function showPause() {
  if (G.state !== 'play') return; G.paused = true; BGM.hold(true);
  panel(`<h2>${L('잠깐 멈춤', 'PAUSE')}</h2><p>${CFG.team ? CFG.team.name : ''}</p>
    <button class="btn pri" data-act="resume">${L('계속하기', 'CONTINUE')}</button>
    <div class="row"><button class="btn" data-act="retry">${L('다시 하기', 'RETRY')}</button><button class="btn" data-act="title">${L('처음으로', 'TITLE')}</button></div>
    <div class="row"><button class="btn" data-act="set">${L('설정', 'OPTION')}</button><button class="btn" data-act="how">${L('놀이 방법', 'HOW TO')}</button></div>`, 'glass');
}
function showEnd() {
  const won = G.state === 'clear', endless = G.mode === 'endless', last = !endless && G.inning >= INNINGS.length, fin = !won || last;   // fin = 경기가 끝남
  const st = fin ? G.run : G.st, g = gradeOf(st), acc = st.shots ? Math.round(st.hits / st.shots * 100) : 0;
  const d = INNINGS[Math.min(G.inning, INNINGS.length) - 1], qual = !window.DYRank && fin && !G.recorded && rankQual(G.mode, G.score), rec = G.score > 0 && G.score >= G.best;
  const head = won ? (last ? L('경기 종료 · 승리!', 'YOU WIN!') : T.clear) : 'GAME OVER';
  const sub = endless ? L('끝없이 모드 · 레벨 ' + G.level, 'ENDLESS · LV ' + G.level) : T.inn(G.inning) + ' · ' + (EN ? d.en : d.ko);
  const B = (a, ko, en, cls, sm) => `<button class="btn ${cls || ''}" data-act="${a}">${L(ko, en)}${sm ? `<small>${sm}</small>` : ''}</button>`;
  let btns;
  if (won && !last) btns = B('next', '다음 이닝', 'NEXT ROUND', 'pri') + `<div class="row">${B('retry', '다시 하기', 'RETRY')}${B('title', '처음으로', 'TITLE')}</div>`;
  else if (won) btns = (qual ? B('reg', '기록 남기기', 'ENTER NAME', 'pri') : B('rank', '순위 보기', 'RANKING', 'pri')) + `<div class="row">${B('endless', '끝없이 모드', 'ENDLESS')}${B('title', '처음으로', 'TITLE')}</div>`;
  else if (!endless) btns = B('retry', '이어하기', 'CONTINUE', 'pri', G.inning + '회부터 다시 도전') + `<div class="row">${qual ? B('reg', '기록 남기기', 'ENTER NAME') : B('rank', '순위', 'RANK')}${B('title', '처음으로', 'TITLE')}</div>`;
  else btns = (qual ? B('reg', '기록 남기기', 'ENTER NAME', 'pri') : B('retry', '다시 하기', 'RETRY', 'pri')) + `<div class="row">${qual ? B('retry', '다시 하기', 'RETRY') : B('rank', '순위', 'RANK')}${B('title', '처음으로', 'TITLE')}</div>`;
  panel(`<div class="res ${won ? 'won' : 'lost'}">
    <p class="res-sub">${sub}</p><h2>${head}</h2>
    <div class="grade g-${g}"><small>${L('등급', 'RANK')}</small><b>${g}</b></div>
    <div class="bigscore" data-count="${Math.floor(G.score)}">0</div>
    <p class="newrec${rec ? ' on' : ''}">${rec ? L('최고 기록!', 'NEW RECORD!') : 'BEST ' + num(G.best)}</p>
    <div class="stats"><div><small>${L('명중률', 'HIT %')}</small><b>${acc}%</b></div><div><small>${L('연속 최고', 'COMBO')}</small><b>${st.maxCombo}</b></div><div><small>${L('홈런', 'HR')}</small><b>${st.hr}</b></div><div><small>${L('삼진', 'K')}</small><b>${st.k}</b></div></div>
    ${btns}</div>`, won && last ? 'fin' : 'glass', won && last ? 'fireworks' : '');
  countUp($('.bigscore', ov));
  if (window.DYRank && fin && !G.recorded && G.mode !== 'tutorial') { G.recorded = true; DYRank.submit({ score: Math.floor(G.score), mode: G.mode }); }   // [D16-01] 팀 순위
  if (won && last) SFX.k();
}
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
let ini = [0, 0, 0];
function showName() {
  const sv = String(LS.get('ini', (CFG.team && CFG.team.initials) || 'AAA')).toUpperCase().padEnd(3, 'A');
  ini = [0, 1, 2].map(i => Math.max(0, ABC.indexOf(sv[i])));
  panel(`<h2>${L('기록 남기기', 'ENTER NAME')}</h2><p>${L('이름 대신 글자 3개를 골라요', 'PICK 3 LETTERS')}</p>
    <div class="ini">${[0, 1, 2].map(i => `<div class="ic"><button data-act="iu" data-n="${i}" aria-label="앞 글자">▲</button><b id="ini${i}">${ABC[ini[i]]}</b><button data-act="id" data-n="${i}" aria-label="다음 글자">▼</button></div>`).join('')}</div>
    <div class="bigscore">${num(G.score)}</div>
    <button class="btn pri" data-act="iok">${L('등록', 'OK')}</button>
    <button class="btn sm" data-act="title">${L('남기지 않기', 'SKIP')}</button>`, 'glass');
}
function showRank(mode, me) {
  const list = (m, title) => { const a = rankGet(m); return `<div class="rk"><h3>${title}</h3><ol>${[0, 1, 2, 3, 4].map(i => { const e = a[i]; return `<li class="${m === mode && i === me ? 'me' : ''}${e ? '' : ' none'}"><i>${i + 1}</i><b>${e ? String(e.n).replace(/[^A-Z0-9]/g, '').slice(0, 3) || '---' : '---'}</b><span>${e ? num(+e.s || 0) : '-'}</span><em>${e ? (m === 'endless' ? 'Lv.' + (+e.at || 1) : (+e.at || 1) + L('회', 'R')) : ''}</em></li>`; }).join('')}</ol></div>`; };
  panel(`<h2>${L('순위', 'RANKING')}</h2>${list('inning', L('이닝 도전', '9 ROUNDS'))}${list('endless', L('끝없이 모드', 'ENDLESS'))}
    <p>${L('기록은 이 기기에만 저장돼요', 'SAVED ON THIS DEVICE ONLY')}</p>
    <button class="btn pri" data-act="title">${L('처음으로', 'TITLE')}</button>`, 'glass');
}
function setCtrl(c) { CTRL = c; root.dataset.ctrl = c; LS.set('ctrl', c); fit(); }
function act(a, n) {
  AU.init(); SFX.ui();
  if (a === 'go') { if (!LS.get('seenTut', 0)) startTut('go'); else if (LS.get('inning', 1) > 1) showSelect(); else start('inning', 1); }
  else if (a === 'inn') start('inning', clamp(n | 0, 1, Math.min(LS.get('inning', 1), INNINGS.length)));
  else if (a === 'endless') { if (!LS.get('seenTut', 0)) startTut('endless'); else start('endless'); }
  else if (a === 'resume') { G.paused = false; BGM.hold(false); hidePanel(); }
  else if (a === 'tut') startTut('');
  else if (a === 'retry') { if (G.mode === 'tutorial') startTut(tutNext); else if (G.mode === 'endless') start('endless'); else { G.score = G.shown = G.startScore; beginInning(); } }
  else if (a === 'next') { G.inning++; beginInning(); }
  else if (a === 'title') { coach.hidden = true; if (G.mode === 'tutorial') G.mode = 'inning'; showTitle(); }
  else if (a === 'rank') { if (window.DYRank) DYRank.open({ mode: G.mode === 'endless' ? 'endless' : 'inning' }); else showRank(); }
  else if (a === 'how') showHow('');
  else if (a === 'howok') { LS.set('seenHow', 1); const nx = howNext; howNext = ''; if (nx) act(nx); else if (G.paused) showPause(); else showTitle(); }
  else if (a === 'set') showSet();
  else if (a === 'setok') { if (G.paused) showPause(); else showTitle(); }
  else if (a === 'snd') { toggleSnd(); showSet(); }
  else if (a === 'bgm') { BGM.on = !BGM.on; LS.set('bgm', BGM.on); BGM.play(BGM.kind); if (G.paused) BGM.hold(true); showSet(); }
  else if (a === 'shape') { OPT.shape = !OPT.shape; LS.set('shape', OPT.shape); SPR.px = 0; buildSprites(); hud(); showSet(); }
  else if (a === 'ctrl') { setCtrl(CTRLS[(CTRLS.indexOf(CTRL) + 1) % CTRLS.length]); showSet(); }
  else if (a === 'reg') showName();
  else if (a === 'iu' || a === 'id') { const i = clamp(n | 0, 0, 2); ini[i] = (ini[i] + (a === 'iu' ? -1 : 1) + ABC.length) % ABC.length; $('#ini' + i).textContent = ABC[ini[i]]; }
  else if (a === 'iok') { const nm = ini.map(i => ABC[i]).join(''); LS.set('ini', nm); const at = G.mode === 'endless' ? G.level : G.inning; const me = rankAdd(G.mode, nm, Math.floor(G.score), at); G.recorded = true; signs(); showRank(G.mode, me); }
}
ov.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) act(b.dataset.act, b.dataset.n); });
if (window.DYRank) { DYRank.setup({ game: 'bubble', modes: { inning: '9이닝', endless: '끝없이' }, unit: '점' }); ['inning', 'endless'].forEach(m => DYRank.importLocal(m, rankGet(m))); }   // [D16-01]

// ---------- 배경 ----------
let bgCv = null, bgKey = '';
function bgName() {
  if (V === 'b') return 'night';
  if (V === 'c') return G.mode !== 'endless' && G.inning >= 7 ? 'sunset' : 'day';
  if (G.mode === 'endless') return G.level >= 6 ? 'fireworks' : 'night';
  return G.inning <= 3 ? 'sunset' : G.inning >= 9 ? 'fireworks' : 'night';
}
function loadBg() { const k = bgName(); if (k === bgKey && bgCv) return; bgKey = k; if (IMG['bg_' + k]) buildBg(); else loadImg('bg_' + k, CFG.backgrounds[k]).then(buildBg); }
function buildBg() {
  const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d');
  const im = IMG['bg_' + bgKey], cw = c.width, ch = c.height;
  g.fillStyle = V === 'c' ? '#58b4f0' : '#050818'; g.fillRect(0, 0, cw, ch);
  if (im) {
    const s = Math.max(cw / im.width, ch / im.height), w = im.width * s, h = im.height * s;
    if (V === 'b') { const t = document.createElement('canvas'), k = Math.max(3, Math.round(SC * DPR * 3.2)); t.width = Math.ceil(cw / k); t.height = Math.ceil(ch / k); const tg = t.getContext('2d'); tg.drawImage(im, (cw - w) / 2 / k, (ch - h) / k, w / k, h / k); g.imageSmoothingEnabled = false; g.drawImage(t, 0, 0, t.width * k, t.height * k); g.imageSmoothingEnabled = true; }
    else g.drawImage(im, (cw - w) / 2, ch - h, w, h);
  }
  const gr = g.createLinearGradient(0, 0, 0, ch);
  if (V === 'c') { gr.addColorStop(0, 'rgba(8,40,120,.34)'); gr.addColorStop(.6, 'rgba(8,40,120,.08)'); gr.addColorStop(1, 'rgba(8,40,120,0)'); }
  else if (V === 'b') { gr.addColorStop(0, 'rgba(2,3,16,.74)'); gr.addColorStop(.7, 'rgba(2,3,16,.5)'); gr.addColorStop(1, 'rgba(2,3,16,.3)'); }
  else { gr.addColorStop(0, 'rgba(3,6,24,.66)'); gr.addColorStop(.5, 'rgba(3,6,24,.38)'); gr.addColorStop(.78, 'rgba(3,6,24,.05)'); gr.addColorStop(1, 'rgba(3,6,24,.2)'); }
  g.fillStyle = gr; g.fillRect(0, 0, cw, ch);
  bgCv = c;
}

// ---------- 화면 맞추기 ----------
function fit() {
  const iw = window.innerWidth, ih = window.innerHeight;
  const wide = V !== 'b' && iw >= 900 && iw / ih >= 1.15;
  root.dataset.layout = wide ? 'wide' : 'tall';
  $('#tip').innerHTML = CTRL === 'sling' ? '공을 <b>아래로 당겼다 놓으면</b> 반대쪽으로 날아가요' : wide ? '마우스로 방향을 잡고 <b>클릭</b>하면 던져요. 같은 색 <b>3개</b>가 모이면 터져요!' : '화면을 <b>누른 채</b> 방향을 잡고 <b>손을 떼면</b> 던져요';
  let aw, ah;
  if (wide) { aw = iw - 2 * 228 - 56; ah = ih - 32; }
  else if (V === 'b') { elApp.style.setProperty('--fw', Math.min(iw - 44, 640) + 'px'); const r = elField.getBoundingClientRect(); aw = Math.min(iw - 44, 640); ah = r.height - 12; }
  else { const r = elField.getBoundingClientRect(); aw = r.width; ah = r.height - (V === 'c' ? 8 : 0); if (V === 'c') aw -= 16; }
  SC = Math.max(.4, Math.min(aw / W, ah / HMIN));
  H = clamp(ah / SC, HMIN, HMAX);
  LY = DEAD_Y + 62 + (H - HMIN) * .32;
  DPR = Math.min(window.devicePixelRatio || 1, 3); if (W * SC * DPR > 1500) DPR = 1500 / (W * SC);
  const cw = Math.round(W * SC), chh = Math.round(H * SC);
  cv.style.width = cw + 'px'; cv.style.height = chh + 'px'; $('#screen').style.width = cw + 'px'; $('#screen').style.height = chh + 'px'; cv.width = Math.round(cw * DPR); cv.height = Math.round(chh * DPR);
  elApp.style.setProperty('--fw', cw + 'px');
  root.style.setProperty('--pz', clamp(Math.min(cw / 370, chh / 590), .7, 1.8).toFixed(3));   // 겹쳐 뜨는 판 글자 크기를 화면에 맞춤
  buildSprites(); if (bgKey) buildBg();
}

// ---------- 조작 ----------
const toField = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / SC, (e.clientY - r.top) / SC]; };
const P = { id: null, x0: 0, y0: 0, ok: false };
function aimAt(x, y) { const dx = x - LX, dy = y - LY; if (dy > -6) return false; G.ang = clamp(Math.atan2(dx, -dy), -AMAX, AMAX); return true; }
function slingAt(x, y) { const dx = P.x0 - x, dy = P.y0 - y, d = Math.hypot(dx, dy); G.pull = Math.min(d, 70); if (d < 12 || dy > -4) return false; G.ang = clamp(Math.atan2(dx, -dy), -AMAX, AMAX); return true; }
elApp.addEventListener('pointerdown', e => {
  if (e.target.closest('button,a,.stick,.ov')) return;
  AU.init();
  if (G.state !== 'play' || G.paused || CTRL === 'pad') return;
  const [x, y] = toField(e);
  if (SWAP && Math.hypot(x - (LX - 86), y - (LY + 16)) < 30) return swap();
  P.id = e.pointerId; P.x0 = x; P.y0 = y; G.aiming = true;
  try { elApp.setPointerCapture(e.pointerId); } catch (er) { /* 오래된 브라우저 */ }
  P.ok = CTRL === 'sling' ? false : aimAt(x, y);
  if (!G.shot && G.cur >= 0) setBk('windup');
  e.preventDefault();
});
elApp.addEventListener('pointermove', e => {
  if (G.state !== 'play' || G.paused || CTRL === 'pad') return;
  const [x, y] = toField(e);
  if (P.id === e.pointerId) P.ok = CTRL === 'sling' ? slingAt(x, y) : aimAt(x, y);
  else if (e.pointerType === 'mouse' && CTRL === 'aim' && P.id == null) aimAt(x, y);
});
const endPtr = e => {
  if (P.id !== e.pointerId) return; P.id = null;
  const ok = P.ok && e.type === 'pointerup'; G.aiming = false; G.pull = 0;
  if (ok) shoot(); else if (G.bk === 'windup') setBk('idle');
};
elApp.addEventListener('pointerup', endPtr); elApp.addEventListener('pointercancel', endPtr);
// 레버(가상 조이스틱)·버튼
const stick = $('#stick'); let stickId = null, stickX0 = 0;
const setStick = v => { G.padDir = v; stick.style.setProperty('--kx', v * 26 + 'px'); stick.style.setProperty('--ky', Math.abs(v) * 5 + 'px'); stick.style.setProperty('--tilt', v * 30 + 'deg'); };
stick.addEventListener('pointerdown', e => { AU.init(); stickId = e.pointerId; const r = stick.getBoundingClientRect(); stickX0 = r.left + r.width / 2; try { stick.setPointerCapture(e.pointerId); } catch (er) { /* */ } setStick(clamp((e.clientX - stickX0) / 30, -1, 1)); });
stick.addEventListener('pointermove', e => { if (e.pointerId === stickId) setStick(clamp((e.clientX - stickX0) / 30, -1, 1)); });
const stickEnd = e => { if (e.pointerId === stickId) { stickId = null; setStick(0); } };
stick.addEventListener('pointerup', stickEnd); stick.addEventListener('pointercancel', stickEnd);
$('#padFire').addEventListener('pointerdown', e => { e.preventDefault(); shoot(); });
$('#padSwap').addEventListener('pointerdown', e => { e.preventDefault(); swap(); });
$('#btnSwap').addEventListener('click', swap);
$('#btnPause').addEventListener('click', () => { if (G.paused) act('resume'); else if (G.state === 'play') showPause(); else if (G.state === 'title') act('set'); });
const sndBtn = $('#btnSnd'); const sndUi = () => sndBtn.classList.toggle('off', !AU.on); sndUi();
function toggleSnd() { AU.on = !AU.on; LS.set('snd', AU.on); if (AU.on) { AU.init(); SFX.ui(); } sndUi(); }
const panelOpen = () => ov.classList.contains('show');
sndBtn.addEventListener('click', () => { AU.init(); toggleSnd(); });
$('#btnHome').href = CFG.homeUrl || '../';
addEventListener('keydown', e => {
  if (e.repeat && (e.code === 'Space' || e.code === 'KeyX')) return;
  if (e.code === 'ArrowLeft') G.keyDir = -1; else if (e.code === 'ArrowRight') G.keyDir = 1;
  else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'Enter') { if (panelOpen()) { if (e.code !== 'ArrowUp' && !e.repeat) { const b = $('.btn.pri', ov); if (b) b.click(); } } else if (G.state === 'play' && !G.paused) shoot(); e.preventDefault(); }
  else if (e.code === 'KeyX' || e.code === 'ShiftLeft' || e.code === 'ArrowDown') swap();
  else if (e.code === 'KeyP' || e.code === 'Escape') { if (G.paused) act('resume'); else if (G.state === 'play') showPause(); }
});
addEventListener('keyup', e => { if ((e.code === 'ArrowLeft' && G.keyDir < 0) || (e.code === 'ArrowRight' && G.keyDir > 0)) { G.keyDir = 0; G.keyHold = 0; } });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play' && !G.paused) showPause(); });
addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 200));
document.addEventListener('contextmenu', e => e.preventDefault());

// ---------- 움직임 ----------
function update(dt) {
  G.t += dt;
  if (G.bkT > 0) { G.bkT -= dt; if (G.bkT <= 0 && G.state === 'play') setBk(G.aiming ? 'windup' : 'idle'); }
  if (G.state === 'play' && !G.paused) {
    const dir = G.keyDir || G.padDir;
    if (dir) { G.keyHold += dt; G.ang = clamp(G.ang + dir * dt * (0.5 + Math.min(G.keyHold * 2.4, 1.5)) * (Math.abs(dir) < 1 ? Math.abs(dir) : 1), -AMAX, AMAX); } else G.keyHold = 0;
    if (G.reload < 1) G.reload = Math.min(1, G.reload + dt * 6);
    if (G.shot) updShot(dt);
  }
  if (G.ringOffT < 1) G.ringOffT = Math.min(1, G.ringOffT + dt * .8);
  if (G.shift) { G.shift += dt * 220; if (G.shift > 0) G.shift = 0; }
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt);
  if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 1.6);
  if (G.shown !== G.score) { G.shown += (G.score - G.shown) * Math.min(1, dt * 10); if (Math.abs(G.score - G.shown) < 1) G.shown = G.score; $('#uiScore').textContent = fmt(G.shown); }
  eachBall(b => {
    if (b.pop > 0) b.pop = Math.max(0, b.pop - dt * 5);
    if (b.vx || b.vy || b.ox || b.oy) { b.vx += (-b.ox * 260 - b.vx * 14) * dt; b.vy += (-b.oy * 260 - b.vy * 14) * dt; b.ox += b.vx * dt; b.oy += b.vy * dt; if (Math.abs(b.ox) + Math.abs(b.oy) + Math.abs(b.vx) + Math.abs(b.vy) < .05) b.ox = b.oy = b.vx = b.vy = 0; }
  });
  for (let i = G.pops.length - 1; i >= 0; i--) { const p = G.pops[i]; p.delay -= dt; if (p.delay <= 0) { burst(p.x, p.y, BALLS[p.c].glow, 9); G.pops.splice(i, 1); } }
  for (let i = G.falls.length - 1; i >= 0; i--) { const f = G.falls[i]; if (f.delay > 0) { f.delay -= dt; continue; } f.vy += 1500 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt; if (f.x < R || f.x > W - R) { f.vx = -f.vx * .6; f.x = clamp(f.x, R, W - R); } if (f.y > H + R) { burst(f.x, H - 6, BALLS[f.c].glow, 6); G.falls.splice(i, 1); } }
  for (let i = G.parts.length - 1; i >= 0; i--) { const p = G.parts[i]; p.life -= dt; if (p.life <= 0) { G.parts.splice(i, 1); continue; } p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  for (let i = G.texts.length - 1; i >= 0; i--) { const t = G.texts[i]; t.life -= dt; t.y -= 34 * dt; if (t.life <= 0) G.texts.splice(i, 1); }
  for (let i = G.calls.length - 1; i >= 0; i--) { G.calls[i].life -= dt; if (G.calls[i].life <= 0) G.calls.splice(i, 1); }
  if ((G.state === 'clear' || G.state === 'over') && !ov.classList.contains('show')) { G.endT += dt; if (G.endT > (G.state === 'clear' ? 1.6 : 1.1)) showEnd(); }
}
function updShot(dt) {
  const s = G.shot; let dist = SPEED * dt;
  s.trail.push([s.x, s.y]); if (s.trail.length > 9) s.trail.shift();
  s.rot += dt * 16 * (s.dx >= 0 ? 1 : -1);
  while (dist > 0) {
    const st = Math.min(5, dist); dist -= st; s.x += s.dx * st; s.y += s.dy * st;
    if (s.x < R) { s.x = 2 * R - s.x; s.dx = -s.dx; SFX.wall(); burst(R - 12, s.y, '#ffffff', 3); } else if (s.x > W - R) { s.x = 2 * (W - R) - s.x; s.dx = -s.dx; SFX.wall(); burst(W - R + 12, s.y, '#ffffff', 3); }
    if (s.fire) {
      const hit = []; eachBall((b, r, c) => { if (Math.hypot(cellX(r, c) - s.x, cellY(r) - s.y) < D * .95) hit.push([r, c, 0]); });
      if (hit.length) { s.burned += hit.length; removeCells(hit, 'pop'); hit.forEach((h, i) => SFX.pop(i + s.burned)); }
      G.parts.push({ x: s.x + rnd(-6, 6), y: s.y + rnd(-6, 6), vx: rnd(-30, 30), vy: rnd(20, 90), life: .35, max: .35, size: rnd(4, 9), col: Math.random() < .5 ? '#ffb01a' : '#ff4b2e', g: 0, k: 'dot' });
      if (s.y - R <= ceilY()) { G.shot = null; burst(s.x, s.y, '#ffb01a', 24); const fl = floating(); removeCells(fl, 'fall', s.x, s.y); if (fl.length) SFX.drop(fl.length); addScore((s.burned * 20 + fl.length * 40) * (G.mode === 'endless' ? Math.min(G.level, 15) : G.inning)); if (s.burned + fl.length) { G.st.hits++; if (fl.length >= 6) G.st.hr++; callout(fl.length >= 3 ? T.hr : T.nice, 'hot'); G.shake = .35; setBk('cheer', 1); } afterShot(); return; }
    } else if (collideAt(s.x, s.y)) { land(s); return; }
  }
}

// ---------- 그리기 ----------
function ball(c, x, y, k, rot, alpha) {
  if (on3()) return;
  const sp = SPR.balls[c]; if (!sp) return; const s = D * (k || 1) * 1.02;
  if (alpha != null) ctx.globalAlpha = alpha;
  if (rot) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.drawImage(sp, -s / 2, -s / 2, s, s); ctx.restore(); } else ctx.drawImage(sp, x - s / 2, y - s / 2, s, s);
  if (alpha != null) ctx.globalAlpha = 1;
}
function otext(str, x, y, size, fill, stroke, lw, font, align) {
  ctx.font = `400 ${size}px ${font || FKO}`; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  if (stroke) { ctx.lineWidth = lw || size * .22; ctx.strokeStyle = stroke; ctx.strokeText(str, x, y); }
  ctx.fillStyle = fill; ctx.fillText(str, x, y);
}
function render() {
  const k = SC * DPR; ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (on3()) ctx.clearRect(0, 0, cv.width, cv.height); else if (bgCv) ctx.drawImage(bgCv, 0, 0); else { ctx.fillStyle = '#050818'; ctx.fillRect(0, 0, cv.width, cv.height); }
  const sh = G.shake > 0 ? G.shake * 9 : 0;
  ctx.setTransform(k, 0, 0, k, (sh ? rnd(-sh, sh) : 0) * k, (sh ? rnd(-sh, sh) : 0) * k);
  drawFrame(); drawGrid(); drawGuide(); drawLauncher(); drawShot(); drawTut(); drawFx(); drawCalls();
  if (G.flash > 0) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(255,255,255,${G.flash * .35})`; ctx.fillRect(0, 0, cv.width, cv.height); }
}
function drawFrame() {
  if (on3()) return;
  const cy = ceilY() + G.shift * (G.mode === 'endless' ? 0 : 1), light = V === 'c';
  // 천장(전광판 받침)
  if (cy > 1) {
    const gr = ctx.createLinearGradient(0, 0, 0, cy); gr.addColorStop(0, light ? '#0b2a7a' : '#0a0f2e'); gr.addColorStop(1, light ? '#1f3fd0' : '#1b2460');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, cy);
    ctx.fillStyle = V === 'a' ? '#36e6ff' : light ? '#fff' : '#ffe14d'; ctx.fillRect(0, cy - 3, W, 3);
    if (G.ceil > 0) { ctx.save(); ctx.beginPath(); ctx.rect(0, cy - 11, W, 7); ctx.clip(); ctx.fillStyle = '#ffd23f'; ctx.fillRect(0, cy - 11, W, 7); ctx.fillStyle = '#14183a'; for (let x = -10; x < W + 10; x += 16) { ctx.beginPath(); ctx.moveTo(x, cy - 4); ctx.lineTo(x + 8, cy - 4); ctx.lineTo(x + 15, cy - 11); ctx.lineTo(x + 7, cy - 11); ctx.fill(); } ctx.restore(); }
  }
  // 위험선
  const pulse = G.danger ? .55 + .45 * Math.sin(G.t * 10) : .5;
  ctx.save(); ctx.setLineDash(V === 'b' ? [6, 6] : [10, 8]); ctx.lineWidth = V === 'b' ? 2 : 2.2;
  ctx.strokeStyle = light ? `rgba(255,255,255,${.55 + pulse * .4})` : `rgba(255,70,100,${pulse})`;
  if (!light) { ctx.shadowColor = '#ff2e60'; ctx.shadowBlur = G.danger ? 12 : 5; }
  ctx.beginPath(); ctx.moveTo(6, DEAD_Y); ctx.lineTo(W - 6, DEAD_Y); ctx.stroke(); ctx.restore();
  if (G.danger && G.state === 'play') { const gr = ctx.createLinearGradient(0, DEAD_Y - 90, 0, DEAD_Y + 10); gr.addColorStop(0, 'rgba(255,40,80,0)'); gr.addColorStop(1, `rgba(255,40,80,${.1 + pulse * .16})`); ctx.fillStyle = gr; ctx.fillRect(0, DEAD_Y - 90, W, 100); }
  // 양옆 벽
  if (V === 'a') { ctx.save(); ctx.shadowColor = '#36e6ff'; ctx.shadowBlur = 8; ctx.fillStyle = 'rgba(54,230,255,.75)'; ctx.fillRect(0, 0, 1.5, H); ctx.fillRect(W - 1.5, 0, 1.5, H); ctx.restore(); }
}
function drawGrid() {
  const light = V === 'c', low = lowestRow();
  if (light) { ctx.fillStyle = 'rgba(6,24,80,.2)'; eachBall((b, r, c) => { ctx.beginPath(); ctx.arc(cellX(r, c) + b.ox + 2, cellY(r) + G.shift + b.oy + 4, R * .98, 0, TAU); ctx.fill(); }); }
  eachBall((b, r, c) => {
    let x = cellX(r, c) + b.ox, y = cellY(r) + G.shift + b.oy;
    if (G.danger && r >= low - 1 && G.state === 'play') { x += Math.sin(G.t * 34 + c * 2) * .8; }
    ball(b.c, x, y, 1 + Math.sin(b.pop * Math.PI) * .14);
  });
  for (const p of G.pops) { const w = 1 + Math.sin(G.t * 40 + p.i) * .05; ball(p.c, p.x, p.y, w); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .45; ball(p.c, p.x, p.y, w); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
}
// [D10-03] 착지 예상 위치(점선 원)는 초반에만: 모두 같은 조건(개인 설정 없음). 값은 팀 설정 config.js assist 에서만 바꿈
const AS = Object.assign({ ringInnings: 2, ringShots: 3, endlessShots: 5, fireGuide: 220 }, CFG.assist || {});
function ringLimit() { if (G.mode === 'tutorial') return Infinity; if (G.mode === 'endless') return AS.endlessShots; return G.inning <= AS.ringInnings ? Infinity : AS.ringShots; }
function ringK() { const lim = ringLimit(), n = G.st.shots; if (n < lim) return 1; if (!G.shot && n === lim && G.ringOffT < 1) return 1 - G.ringOffT; return 0; }
function drawGuide() {
  if (G.state !== 'play' || G.shot || G.cur < 0) return;
  const tr = trace(G.ang), strong = G.aiming || CTRL === 'pad' || G.keyDir || root.dataset.layout === 'wide';
  const col = G.fire ? '#ffb01a' : (BALLS[G.cur] || {}).glow || '#fff', light = V === 'c';
  let acc = (G.t * 60) % 16, total = 0; const a0 = strong ? 1 : .42, lim = G.fire ? AS.fireGuide : Infinity; // [D10-06] 불꽃 강속구는 조준선을 짧게만
  for (let i = 0; i < tr.pts.length - 1; i++) {
    const [x1, y1] = tr.pts[i], [x2, y2] = tr.pts[i + 1], seg = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / seg, uy = (y2 - y1) / seg;
    for (let d = acc; d < seg; d += 16) {
      const x = x1 + ux * d, y = y1 + uy * d, t = total + d; if (t < 26) continue; if (t > lim) break;
      const al = a0 * clamp(1.1 - t / 900, .25, 1) * (lim < Infinity ? clamp((lim - t) / 80, 0, 1) : 1);
      if (V === 'b') { ctx.fillStyle = `rgba(255,225,77,${al})`; ctx.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4); }
      else { if (light) { ctx.fillStyle = `rgba(10,30,90,${al * .55})`; ctx.beginPath(); ctx.arc(x, y, 4.4, 0, TAU); ctx.fill(); } ctx.fillStyle = `rgba(255,255,255,${al})`; ctx.beginPath(); ctx.arc(x, y, light ? 3 : 2.6, 0, TAU); ctx.fill(); }
    }
    acc = (acc - seg) % 16; if (acc < 0) acc += 16; total += seg;
  }
  const rk = ringK();
  if (tr.cell && rk > 0) { const x = cellX(tr.cell[0], tr.cell[1]), y = cellY(tr.cell[0]); ctx.save(); ctx.globalAlpha = a0 * .9 * rk; ctx.lineWidth = 2; ctx.strokeStyle = light ? '#fff' : col; ctx.setLineDash([5, 4]); ctx.lineDashOffset = -G.t * 30; if (!light) { ctx.shadowColor = col; ctx.shadowBlur = 8; } ctx.beginPath(); ctx.arc(x, y, R - 2, 0, TAU); ctx.stroke(); ctx.restore(); ball(G.cur, x, y, .96, 0, a0 * .28 * rk); }
}
function drawLauncher() {
  const light = V === 'c', dx = Math.sin(G.ang), dy = -Math.cos(G.ang);
  // 팀 캐릭터
  const im = IMG['bk_' + G.bk] || IMG.bk_idle;
  if (im && !on3()) { const bh = clamp(H - DEAD_Y - 24, 96, 132), bw = im.width * bh / im.height, bob = G.bk === 'idle' ? Math.sin(G.t * 3) * 2 : G.bk === 'cheer' || G.bk === 'win' ? -Math.abs(Math.sin(G.t * 9)) * 8 : 0; ctx.drawImage(im, W - 8 - bw, H - 6 - bh + bob, bw, bh); }
  // 던지는 자리
  if (CTRL === 'sling') {
    const px = LX - dx * G.pull * .55, py = LY - dy * G.pull * .55;
    ctx.lineCap = 'round'; ctx.strokeStyle = '#5b3716'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(LX, LY + 46); ctx.lineTo(LX, LY + 22); ctx.moveTo(LX, LY + 24); ctx.lineTo(LX - 30, LY - 6); ctx.moveTo(LX, LY + 24); ctx.lineTo(LX + 30, LY - 6); ctx.stroke();
    ctx.strokeStyle = '#a8723a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(LX - 1, LY + 44); ctx.lineTo(LX - 1, LY + 24); ctx.lineTo(LX - 30, LY - 5); ctx.stroke();
    ctx.strokeStyle = '#e0263c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(LX - 30, LY - 6); ctx.lineTo(px, py); ctx.lineTo(LX + 30, LY - 6); ctx.stroke();
    drawCur(px, py);
  } else if (!on3()) {
    ctx.save(); ctx.translate(LX, LY + R + 7); ctx.scale(1, .3);
    const gr = ctx.createRadialGradient(0, 0, 4, 0, 0, 44); gr.addColorStop(0, V === 'b' ? 'rgba(255,225,77,.9)' : 'rgba(54,230,255,.85)'); gr.addColorStop(.6, V === 'b' ? 'rgba(255,46,136,.35)' : 'rgba(255,46,136,.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, 44, 0, TAU); ctx.fill(); ctx.restore();
    // 방향 화살표
    ctx.save(); ctx.translate(LX + dx * 34, LY + dy * 34); ctx.rotate(G.ang); ctx.fillStyle = V === 'b' ? '#ffe14d' : '#fff'; ctx.shadowColor = V === 'b' ? '#ff2e88' : '#36e6ff'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(7, 3); ctx.lineTo(0, 0); ctx.lineTo(-7, 3); ctx.closePath(); ctx.fill(); ctx.restore();
    drawCur(LX, LY + (1 - G.reload) * 14);
  }
  // 다음 공
  const nx = LX - 86, ny = LY + 16;
  if (!on3()) { ctx.fillStyle = light ? 'rgba(255,255,255,.85)' : 'rgba(5,8,24,.6)'; ctx.beginPath(); ctx.arc(nx, ny, 19, 0, TAU); ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = light ? '#1f3fd0' : V === 'b' ? '#ffe14d' : '#36e6ff'; ctx.stroke(); }
  ball(G.next, nx, ny, .72);
  otext(T.next, nx, ny + 29, V === 'b' ? 7 : 10, light ? '#fff' : '#cfe0ff', light ? '#0b2a7a' : '#050818', 3, V === 'b' ? FPX : FNUM);
}
function drawCur(x, y) {
  if (G.cur < 0 || G.shot || on3()) return;
  const sc = .6 + .4 * G.reload;
  if (G.fire) { ctx.globalCompositeOperation = 'lighter'; const s = D * (2.6 + Math.sin(G.t * 18) * .25); const gr = ctx.createRadialGradient(x, y, 2, x, y, s / 2); gr.addColorStop(0, 'rgba(255,220,120,.95)'); gr.addColorStop(.4, 'rgba(255,110,30,.55)'); gr.addColorStop(1, 'rgba(255,60,0,0)'); ctx.fillStyle = gr; ctx.fillRect(x - s / 2, y - s / 2, s, s); ctx.globalCompositeOperation = 'source-over'; if (Math.random() < .6) G.parts.push({ x: x + rnd(-10, 10), y: y + rnd(-4, 8), vx: rnd(-20, 20), vy: rnd(-110, -50), life: .4, max: .4, size: rnd(3, 7), col: Math.random() < .5 ? '#ffb01a' : '#ff4b2e', g: 0, k: 'dot' }); }
  else if (SPR.glow[G.cur]) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = V === 'c' ? .35 : .6; const s = D * 2.2; ctx.drawImage(SPR.glow[G.cur], x - s / 2, y - s / 2, s, s); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  ball(G.cur, x, y, sc);
}
function drawShot() {
  const s = G.shot;
  if (s && !on3()) {
    ctx.globalCompositeOperation = 'lighter';
    s.trail.forEach(([x, y], i) => { const a = (i + 1) / s.trail.length, g = SPR.glow[s.c], sz = D * (s.fire ? 2.6 : 1.5) * a; if (g) { ctx.globalAlpha = a * (V === 'c' ? .4 : .55); ctx.drawImage(g, x - sz / 2, y - sz / 2, sz, sz); } });
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ball(s.c, s.x, s.y, 1, s.rot);
  }
  for (const f of G.falls) ball(f.c, f.x, f.y, 1, f.rot);
}
function drawFx() {
  ctx.globalCompositeOperation = V === 'c' ? 'source-over' : 'lighter';
  for (const p of G.parts) {
    const a = clamp(p.life / p.max, 0, 1);
    if (p.k === 'ring') { ctx.globalAlpha = a; ctx.strokeStyle = p.col; ctx.lineWidth = 3 * a + .5; ctx.beginPath(); ctx.arc(p.x, p.y, p.size + (1 - a) * 26, 0, TAU); ctx.stroke(); }
    else if (p.k === 'star') { ctx.globalAlpha = a; ctx.fillStyle = p.col; const s = p.size * (.4 + a * .6); ctx.beginPath(); ctx.moveTo(p.x, p.y - s); ctx.quadraticCurveTo(p.x, p.y, p.x + s, p.y); ctx.quadraticCurveTo(p.x, p.y, p.x, p.y + s); ctx.quadraticCurveTo(p.x, p.y, p.x - s, p.y); ctx.quadraticCurveTo(p.x, p.y, p.x, p.y - s); ctx.fill(); }
    else { ctx.globalAlpha = a; ctx.fillStyle = p.col; if (V === 'b') ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (.5 + a * .5), 0, TAU); ctx.fill(); } }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  for (const t of G.texts) { const a = clamp(t.life / t.max * 2, 0, 1); ctx.globalAlpha = a; otext(t.str, t.x, t.y, t.size, t.col, V === 'c' ? '#fff' : '#050818', 4, V === 'b' ? FPX : /^[+\d ,]+$/.test(t.str) ? FNUM : FKO); }
  ctx.globalAlpha = 1;
}
const CALL_COL = { good: ['#ffffff', '#36e6ff'], gold: ['#fff7c2', '#ffb01a'], hot: ['#ffe3f0', '#ff2e88'], bad: ['#ffd6d6', '#ff3d4d'], info: ['#ffffff', '#9fb0e6'] };
function drawCalls() {
  G.calls.forEach((c, i) => {
    const age = c.max - c.life, sc = age < .16 ? .4 + age / .16 * .75 : age < .26 ? 1.15 - (age - .16) / .1 * .15 : 1, a = clamp(c.life / .25, 0, 1);
    const y = DEAD_Y * .5 + i * 46 - (1 - a) * 12, [c1, c2] = CALL_COL[c.kind] || CALL_COL.good;
    let size = V === 'b' ? 20 : 40; ctx.font = `400 ${size}px ${V === 'b' ? FPX : FKO}`; const w = ctx.measureText(c.str).width; if (w > W - 36) size *= (W - 36) / w;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, y); ctx.scale(sc, sc); if (V !== 'b') ctx.transform(1, 0, -.12, 1, 0, 0);
    if (V === 'b') { otext(c.str, 3, 3, size, '#1f3fd0', null, 0, FPX); otext(c.str, 0, 0, size, c2, '#000', 4, FPX); }
    else if (V === 'c') { otext(c.str, 0, 3, size, '#0b2a7a', '#0b2a7a', 10); otext(c.str, 0, 0, size, c.kind === 'bad' ? '#e0263c' : c.kind === 'gold' ? '#ff9f1a' : c.kind === 'hot' ? '#e0263c' : '#1f6bff', '#fff', 7); }
    else { const gr = ctx.createLinearGradient(0, -size / 2, 0, size / 2); gr.addColorStop(.25, c1); gr.addColorStop(1, c2); ctx.shadowColor = c2; ctx.shadowBlur = 18; otext(c.str, 0, 0, size, gr, '#070b22', 7); ctx.shadowBlur = 0; otext(c.str, 0, 0, size, gr); }
    ctx.restore();
  });
}

// ---------- 시작 ----------
let last = 0;
function loop(ts) {
  const dt = Math.min(.034, (ts - last) / 1000 || 0); last = ts;
  if (!G.paused && G.state !== 'load') update(dt);
  render(); requestAnimationFrame(loop);
}
function signs() {   // B안 PC 화면 양옆 안내판
  if (V !== 'b') return; {
    $('#infoL').innerHTML = '<h3>HOW TO PLAY</h3><p><b>← →</b><span>AIM</span></p><p><b>SPACE</b><span>FIRE</span></p><p><b>P</b><span>PAUSE</span></p><small>같은 색 야구공 3개를 붙이면 터져요. 못 맞히면 볼, 볼 4개면 한 줄 내려와요.</small>';
    const rk = rankGet('inning').slice(0, 5); while (rk.length < 5) rk.push({ n: '---', s: 0 });
    $('#infoR').innerHTML = '<h3>HI-SCORE</h3>' + rk.map((r, i) => `<p><b>${i + 1}. ${String(r.n).replace(/[^A-Z0-9-]/g, '').slice(0, 3)}</b><span>${String(Math.floor(+r.s || 0)).padStart(6, '0')}</span></p>`).join('') + '<small>기록은 이 기기에만 저장돼요.</small>';
  }
}
async function boot() {
  const lb = EN ? ['ROUND', '1UP', 'HI-SCORE'] : V === 'c' ? ['이닝', '점수', '최고'] : ['INNING', 'SCORE', 'BEST'];
  $('#lbInn').textContent = lb[0]; $('#lbScore').textContent = lb[1]; $('#lbBest').textContent = lb[2];
  $('#uiFireTx').textContent = T.fire;
  if (CFG.title) { $('#brandEn').textContent = CFG.title.en; $('#brandKo').textContent = CFG.title.ko; document.title = CFG.title.en + ' · ' + CFG.title.ko; }
  $('#keys').innerHTML = '<kbd>← →</kbd><span>방향 잡기</span><kbd>SPACE</kbd><span>던지기</span><kbd>P</kbd><span>잠깐 멈춤</span>';
  signs();
  $('#bg').style.backgroundImage = `url(${CFG.backgrounds[V === 'b' ? 'arcade' : V === 'c' ? 'day' : 'wide']})`;
  fit();
  const jobs = BALLS.map((b, i) => loadImg('ball' + i, b.img));
  for (const k in CFG.character) jobs.push(loadImg('bk_' + k, CFG.character[k]));
  jobs.push(loadImg('bg_' + bgName(), CFG.backgrounds[bgName()]));
  if (document.fonts && document.fonts.load) jobs.push(Promise.race([Promise.all([document.fonts.load('20px "BRGame"'), document.fonts.load('20px "BHS"', '스트라이크'), EN ? document.fonts.load('12px "PS2P"') : 0]), new Promise(r => setTimeout(r, 2500))]).catch(() => 0));
  await Promise.all(jobs);
  SPR.px = 0; fit(); bgKey = bgName(); buildBg();
  G.best = Math.max(LS.get('best.inning', 0), LS.get('best.endless', 0)); hud(); $('#uiScore').textContent = fmt(0);
  showTitle(); requestAnimationFrame(loop);
  if (QS.get('play')) start(QS.get('play') === 'endless' ? 'endless' : 'inning', +QS.get('inn') || 1);
}
function bestMove(col) { // 시험용: 그 색 공으로 가장 많이 터지는 방향과 점수 (못 터뜨리면 같은 색 옆에 붙이는 파울 자리)
  let best = 0, bn = 0;
  for (let a = -AMAX; a <= AMAX; a += .015) {
    const tr = trace(a); if (!tr.cell) continue; const [r, c] = tr.cell; rowAt(r)[c] = mk(col); const n = flood(r, c).length; let m = 0;
    if (n >= 3) { const g = flood(r, c); const keep = g.map(([rr, cc]) => [rr, cc, G.grid[rr][cc]]); keep.forEach(([rr, cc]) => { G.grid[rr][cc] = null; }); m = floating().length; keep.forEach(([rr, cc, b]) => { G.grid[rr][cc] = b; }); }
    G.grid[r][c] = null; const sc = n >= 3 ? n + m * 2 - tr.pts.length * 2 + 10 : n === 2 ? 1 + (20 - r) * .01 : 0; if (sc > bn) { bn = sc; best = a; }
  }
  return { ang: best, score: bn };
}
const bestAng = () => bestMove(G.cur).ang;
window.__bubble = { v3: { get SC() { return SC; }, get H() { return H; }, get LX() { return LX; }, get LY() { return LY; }, W, R, D, DEAD_Y, BALLS, CTRL: () => CTRL, eachBall, ceilY, render: () => render() }, ringK: () => ringK(), bestAng, bestMove, G, update, INNINGS, start, shoot, swap, callout, burst, hud, fit, land, mk, rowAt, cellX, cellY, setBk, showEnd, T };
boot();
})();
