// [D10-01] STRIKE POP · 야구공 팡팡 — 게임 본체. 서버를 부르지 않고(점수는 기기 저장), 팀·그림·색은 config.js 에서 읽습니다.
(() => {
'use strict';
const CFG = window.BUBBLE_CONFIG || {};
const $ = (s, el) => (el || document).querySelector(s);
const QS = new URLSearchParams(location.search);
const pick = (v, list, d) => (list.includes(v) ? v : d);
const V = pick(QS.get('v'), ['a', 'b', 'c'], pick(CFG.variant, ['a', 'b', 'c'], 'a'));          // 화면 시안
const CTRL = pick(QS.get('ctrl'), ['aim', 'pad', 'sling'], { a: 'aim', b: 'pad', c: 'sling' }[V]); // 조작 방식
const root = document.documentElement; root.dataset.v = V; root.dataset.ctrl = CTRL;
const PRE = CFG.storagePrefix || 'bubble.';
const LS = {
  get(k, d) { try { const v = localStorage.getItem(PRE + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(PRE + k, JSON.stringify(v)); } catch (e) { /* 저장 못 해도 게임은 계속 */ } },
};
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const TAU = Math.PI * 2;
let seed = +QS.get('seed') || 0;
const rand = () => { if (!seed) return Math.random(); seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const rnd = (a, b) => a + Math.random() * (b - a);
const EN = V === 'b';
const T = EN
  ? { strike: 'STRIKE!', nice: 'NICE PITCH!', hit: 'HIT!', long: 'BIG HIT!', hr: 'HOME RUN!', ball: 'BALL', walk: 'BASE ON BALLS', k: 'STRIKE OUT!', clear: 'INNING CLEAR!', ready: 'PLAY BALL!', inn: n => 'ROUND ' + n, innS: n => String(n), fire: 'FIRE BALL', next: 'NEXT' }
  : { strike: '스트라이크!', nice: '나이스 피칭!', hit: '안타!', long: '장타!', hr: '홈런!', ball: '볼', walk: '볼넷! 밀어내기', k: '삼진!', clear: '이닝 종료!', ready: '플레이 볼!', inn: n => n + '회', innS: n => n + '회', fire: '불꽃 강속구', next: 'NEXT' };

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
function buildSprites() {
  const px = Math.max(24, Math.ceil(D * SC * DPR));
  if (px === SPR.px && SPR.balls.length) return;
  SPR.px = px;
  SPR.balls = BALLS.map((b, i) => {
    const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    if (IMG['ball' + i]) g.drawImage(IMG['ball' + i], 0, 0, px, px);
    else { const gr = g.createRadialGradient(px * .35, px * .3, px * .05, px / 2, px / 2, px / 2); gr.addColorStop(0, '#fff'); gr.addColorStop(.5, b.glow); gr.addColorStop(1, '#0008'); g.fillStyle = gr; g.beginPath(); g.arc(px / 2, px / 2, px / 2 - 1, 0, TAU); g.fill(); }
    return c;
  });
  SPR.glow = BALLS.map(b => { const s = Math.ceil(px * 2.4); const c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d'); const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, b.glow + 'cc'); gr.addColorStop(.35, b.glow + '55'); gr.addColorStop(1, b.glow + '00'); g.fillStyle = gr; g.fillRect(0, 0, s, s); return c; });
}

// ---------- 게임 상태 ----------
const G = {
  state: 'load', mode: 'inning', inning: 1, level: 1, score: 0, shown: 0, best: 0,
  grid: [], parity: 0, ceil: 0, shift: 0,
  cur: 0, next: 1, fire: false, ang: 0, aiming: false, pull: 0, shot: null, reload: 1,
  B: 0, S: 0, combo: 0, shots: 0, colors: 3,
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
function pickColor() { const cs = colorsOnBoard(); if (!cs.length) return Math.floor(rand() * G.colors); return cs[Math.floor(rand() * cs.length)]; }

// ---------- 이닝(단계) 만들기 ----------
const INNINGS = [
  { rows: 4, colors: 3 }, { rows: 5, colors: 3 }, { rows: 5, colors: 4 }, { rows: 6, colors: 4 }, { rows: 6, colors: 5 },
  { rows: 7, colors: 5 }, { rows: 7, colors: 6 }, { rows: 8, colors: 6 }, { rows: 8, colors: 7 },
];
function fillRows(rows, colors, clump) {
  G.grid = []; G.parity = 0; G.ceil = 0; G.shift = 0;
  for (let r = 0; r < rows; r++) {
    const row = rowAt(r);
    for (let c = 0; c < row.length; c++) {
      const near = neigh(r, c).map(([rr, cc]) => getB(rr, cc)).filter(Boolean);
      row[c] = mk(near.length && rand() < clump ? near[Math.floor(rand() * near.length)].c : Math.floor(rand() * colors));
    }
  }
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

// ---------- 소리 (게임 안에서 만든 소리) ----------
const AU = {
  ctx: null, on: LS.get('snd', true), out: null,
  init() { if (this.ctx || !this.on) return; try { const AC = window.AudioContext || window.webkitAudioContext; this.ctx = new AC(); this.out = this.ctx.createGain(); this.out.gain.value = .5; this.out.connect(this.ctx.destination); } catch (e) { this.on = false; } },
  tone(f, d, type, vol, to, delay) {
    if (!this.on || !this.ctx) return; const t = this.ctx.currentTime + (delay || 0), o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol || .2, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + d + .02);
  },
  noise(d, vol, hp, delay) {
    if (!this.on || !this.ctx) return; const t = this.ctx.currentTime + (delay || 0), n = Math.floor(this.ctx.sampleRate * d), buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate), a = buf.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp || 800; g.gain.value = vol || .2;
    s.buffer = buf; s.connect(f); f.connect(g); g.connect(this.out); s.start(t);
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
function burst(x, y, col, n) {
  for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(60, 260); G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: rnd(.3, .6), max: .6, size: rnd(1.6, 4), col, g: 320, k: 'dot' }); }
  G.parts.push({ x, y, vx: 0, vy: 0, life: .28, max: .28, size: R * .7, col, g: 0, k: 'ring' });
  for (let i = 0; i < 2; i++) G.parts.push({ x: x + rnd(-12, 12), y: y + rnd(-12, 12), vx: 0, vy: -20, life: rnd(.3, .5), max: .5, size: rnd(5, 9), col: '#ffffff', g: 0, k: 'star' });
}
function addText(x, y, str, col, size) { G.texts.push({ x, y, str, col: col || '#fff', size: size || 18, life: .9, max: .9 }); }
function callout(str, kind) { G.calls.push({ str, kind: kind || 'good', life: 1.15, max: 1.15 }); if (G.calls.length > 2) G.calls.shift(); }
function setBk(name, dur) { G.bk = name; G.bkT = dur || 0; }

// ---------- 진행 ----------
function hud() {
  $('#uiInn').textContent = G.mode === 'endless' ? (EN ? 'LV ' + G.level : 'Lv.' + G.level) : T.innS(G.inning);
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
  const im = IMG['ball' + G.next]; if (im) g.drawImage(im, 6, 6, c.width - 12, c.height - 12);
}
function start(mode, inning) {
  AU.init(); hidePanel();
  G.mode = mode; G.inning = inning || 1; G.level = 1; G.score = 0; G.shown = 0; G.B = 0; G.S = 0; G.combo = 0; G.shots = 0; G.fire = false;
  G.best = LS.get('best.' + mode, 0);
  setupBoard();
  G.state = 'play'; callout(mode === 'endless' ? T.ready : T.inn(G.inning), 'info'); SFX.strike();
}
function setupBoard() {
  const def = G.mode === 'endless' ? { rows: 5, colors: 4 } : INNINGS[Math.min(G.inning, INNINGS.length) - 1];
  G.colors = Math.min(def.colors, BALLS.length);
  fillRows(def.rows, G.colors, .5);
  G.parts = []; G.falls = []; G.pops = []; G.texts = []; G.shot = null; G.ang = 0; G.B = 0; G.S = 0; G.fire = false; G.danger = false;
  G.cur = pickColor(); G.next = pickColor(); G.reload = 0; setBk('idle'); loadBg(); hud();
}
function swap() {
  if (G.state !== 'play' || G.fire || G.cur < 0) return;
  const t = G.cur; G.cur = G.next; G.next = t; G.reload = .5; SFX.ui(); hud();
}
function shoot() {
  if (G.state !== 'play' || G.shot || G.cur < 0) return;
  AU.init();
  G.shot = { x: LX, y: LY, dx: Math.sin(G.ang), dy: -Math.cos(G.ang), c: G.cur, fire: G.fire, rot: 0, trail: [], burned: 0 };
  if (G.fire) SFX.fire(); else SFX.shoot();
  G.fire = false; G.cur = G.next; G.next = pickColor(); G.reload = 0; G.shots++; G.aiming = false; G.pull = 0;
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
  if (!cell) return miss();
  const [r, c] = cell; rowAt(r)[c] = mk(s.c); const nb = G.grid[r][c]; nb.pop = 1;
  const x = cellX(r, c), y = cellY(r);
  eachBall((b, rr, cc) => { const dx = cellX(rr, cc) - x, dy = cellY(rr) - y, d = Math.hypot(dx, dy); if (d > 0 && d < D * 3.2) { const k = 46 / (1 + d / D); b.vx += (s.dx * .6 + dx / d * .4) * k; b.vy += (s.dy * .6 + dy / d * .4) * k; } });
  SFX.stick();
  const grp = flood(r, c);
  if (grp.length >= 3) {
    removeCells(grp, 'pop');
    const fl = floating(); removeCells(fl, 'fall', x, y);
    scorePop(grp.length, fl.length, x, y);
  } else miss();
  afterShot();
}
function scorePop(n, m, x, y) {
  G.combo++;
  const mult = Math.min(G.combo, 5), lv = G.mode === 'endless' ? G.level : G.inning;
  const pts = (n * 10 + m * 30 + (m >= 3 ? m * 20 : 0)) * mult * (1 + (lv - 1) * .1);
  addScore(pts);
  for (let i = 0; i < n; i++) SFX.pop(i);
  if (m) SFX.drop(m);
  addText(x, y - 16, '+' + Math.round(pts), V === 'c' ? '#1f3fd0' : '#fff', 20 + Math.min(m, 6) * 2);
  if (m >= 6) { callout(T.hr, 'hot'); G.shake = .45; G.flash = .5; setBk('cheer', 1.1); }
  else if (m >= 3) { callout(T.long, 'gold'); G.shake = .25; setBk('cheer', .9); }
  else if (m >= 1) callout(T.hit, 'gold');
  else if (n >= 5) callout(T.nice, 'good');
  else callout(T.strike, 'good');
  // 스트라이크 등: 3개 모이면 삼진 → 불꽃 강속구
  G.S++; bump('#lampS'); SFX.strike();
  if (G.S >= 3) { G.S = 0; G.B = 0; G.fire = true; setTimeout(() => { if (G.state === 'play') { callout(T.k, 'hot'); SFX.k(); addScore(300 * lv); G.flash = .4; } }, 420); }
  if (G.mode === 'endless' && G.score > G.level * 2500) { G.level++; G.colors = Math.min(4 + Math.floor(G.level / 2), BALLS.length); }
}
function addScore(p) { G.score += Math.round(p); if (G.score > G.best) { G.best = G.score; LS.set('best.' + G.mode, G.best); } }
function miss() {
  G.combo = 0; G.B++; bump('#lampB');
  if (G.B > 3) { G.B = 0; G.S = 0; callout(T.walk, 'bad'); SFX.walk(); push(); }
  else { SFX.ball(); addText(LX, LY - 44, T.ball + ' ' + G.B, '#3ddc84', 16); }
}
function push() {
  if (G.mode === 'endless') newRowTop(); else G.ceil++;
  G.shift = -ROWH; G.shake = .3;
}
function afterShot() {
  let low = lowestRow();
  if (G.mode === 'endless') { let added = 0; while (lowestRow() < 3 && added < 4) { newRowTop(); added++; } if (added) { G.shift = -ROWH * added; low = lowestRow(); } }
  if (low < 0) return win();
  if (low + G.ceil >= ROWS_DEAD) return lose();
  G.danger = low + G.ceil >= ROWS_DEAD - 2;
  const cs = colorsOnBoard();
  if (!G.fire && !cs.includes(G.cur)) G.cur = pickColor();
  if (!cs.includes(G.next)) G.next = pickColor();
  hud();
}
function win() {
  G.state = 'clear'; G.endT = 0; G.danger = false; setBk('win'); callout(T.clear, 'hot'); SFX.clear();
  const bonus = Math.max(0, 40 - G.shots) * 50 * G.inning; addScore(1000 * G.inning + bonus);
  LS.set('inning', Math.max(LS.get('inning', 1), Math.min(G.inning + 1, 9)));
  for (let i = 0; i < 6; i++) setTimeout(() => burst(rnd(40, W - 40), rnd(60, DEAD_Y - 60), BALLS[i % BALLS.length].glow, 26), i * 180);
  hud();
}
function lose() { G.state = 'over'; G.endT = 0; G.danger = false; setBk('sad'); SFX.over(); G.shake = .5; hud(); }

// ---------- 겹쳐 뜨는 판 ----------
function panel(html, cls, bgKey) {
  const bg = bgKey && CFG.backgrounds[bgKey] ? ` style="background-image:url(${CFG.backgrounds[bgKey]})"` : '';
  ov.innerHTML = `<div class="pn ${cls || ''}"${bg}>${html}</div>`; ov.classList.add('show');
}
function hidePanel() { ov.classList.remove('show'); ov.innerHTML = ''; }
function showTitle() {
  G.state = 'title';
  const t = CFG.title || { en: 'STRIKE POP', ko: '' }, ws = t.en.split(' '), best = Math.max(LS.get('best.inning', 0), LS.get('best.endless', 0));
  panel(`<div class="logo"><span class="en">${ws[0]}<i>${ws.slice(1).join(' ')}</i></span><span class="ko">${t.ko}</span></div>
    ${V === 'c' ? `<img class="hero" src="${CFG.character.idle}" alt="">` : ''}
    <button class="btn pri" data-act="inning">${EN ? 'GAME START' : '게임 시작'}<small>1회부터 9회까지 이닝 도전</small></button>
    <button class="btn" data-act="endless">${EN ? 'ENDLESS' : '끝없이 모드'}<small>최고 점수 ${best.toLocaleString('en-US')}점</small></button>
    <p class="blink">${EN ? 'INSERT COIN · CREDIT 01' : V === 'c' ? '버튼을 눌러 시작해요' : 'PRESS START'}</p>`, 'title', V === 'c' ? 'day' : 'keyart');
}
function showPause() {
  if (G.state !== 'play') return; G.paused = true;
  panel(`<h2>${EN ? 'PAUSE' : '잠깐 멈춤'}</h2><p>${CFG.team ? CFG.team.name : ''}</p>
    <button class="btn pri" data-act="resume">${EN ? 'CONTINUE' : '계속하기'}</button>
    <div class="row"><button class="btn" data-act="retry">${EN ? 'RETRY' : '다시 하기'}</button><button class="btn" data-act="title">${EN ? 'TITLE' : '처음으로'}</button></div>
    <button class="btn sm" data-act="snd">${EN ? 'SOUND ' : '소리 '}${AU.on ? (EN ? 'ON' : '켜짐') : (EN ? 'OFF' : '꺼짐')}</button>`, 'glass');
}
function showEnd() {
  const won = G.state === 'clear', last = G.inning >= 9;
  const stars = G.shots <= 14 + G.inning * 3 ? 3 : G.shots <= 22 + G.inning * 4 ? 2 : 1;
  panel(`<h2>${won ? (last ? (EN ? 'YOU WIN!' : '경기 종료 · 승리!') : T.clear) : 'GAME OVER'}</h2>
    ${won ? `<div class="stars">${'<b>★</b>'.repeat(stars)}${'★'.repeat(3 - stars)}</div>` : ''}
    <p>${G.mode === 'endless' ? 'ENDLESS' : T.inn(G.inning)} · SCORE</p><div class="bigscore">${Math.floor(G.score).toLocaleString('en-US')}</div>
    <p>${G.score >= G.best && G.score > 0 ? (EN ? 'NEW RECORD!' : '최고 기록!') : 'BEST ' + G.best.toLocaleString('en-US')}</p>
    ${won && !last ? `<button class="btn pri" data-act="next">${EN ? 'NEXT ROUND' : '다음 이닝'}</button>` : `<button class="btn pri" data-act="retry">${EN ? 'RETRY' : '다시 하기'}</button>`}
    <div class="row">${won && !last ? `<button class="btn" data-act="retry">${EN ? 'RETRY' : '다시 하기'}</button>` : ''}<button class="btn" data-act="title">${EN ? 'TITLE' : '처음으로'}</button></div>`, 'glass');
}
function act(a) {
  AU.init(); SFX.ui();
  if (a === 'inning') start('inning', 1);
  else if (a === 'endless') start('endless');
  else if (a === 'resume') { G.paused = false; hidePanel(); }
  else if (a === 'retry') { G.paused = false; const sc = 0; start(G.mode, G.inning); G.score = sc; }
  else if (a === 'next') { const keep = G.score; hidePanel(); G.inning++; G.shots = 0; setupBoard(); G.score = keep; G.state = 'play'; callout(T.inn(G.inning), 'info'); }
  else if (a === 'title') { G.paused = false; showTitle(); }
  else if (a === 'snd') { toggleSnd(); showPause(); }
}
ov.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) act(b.dataset.act); });

// ---------- 배경 ----------
let bgCv = null, bgKey = '';
function bgName() {
  if (V === 'c') return 'day';
  if (V === 'b') return 'night';
  if (G.mode === 'endless') return 'night';
  return G.inning <= 3 ? 'sunset' : 'night';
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
  if (Math.hypot(x - (LX - 86), y - (LY + 16)) < 30) return swap();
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
$('#btnPause').addEventListener('click', () => { if (G.paused) act('resume'); else showPause(); });
const sndBtn = $('#btnSnd'); const sndUi = () => sndBtn.classList.toggle('off', !AU.on); sndUi();
function toggleSnd() { AU.on = !AU.on; LS.set('snd', AU.on); if (AU.on) { AU.init(); SFX.ui(); } sndUi(); }
sndBtn.addEventListener('click', toggleSnd);
$('#btnHome').href = CFG.homeUrl || '../';
addEventListener('keydown', e => {
  if (e.repeat && (e.code === 'Space' || e.code === 'KeyX')) return;
  if (e.code === 'ArrowLeft') G.keyDir = -1; else if (e.code === 'ArrowRight') G.keyDir = 1;
  else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'Enter') { if (G.state === 'play' && !G.paused) shoot(); else if (G.state === 'title') act('inning'); e.preventDefault(); }
  else if (e.code === 'KeyX' || e.code === 'ShiftLeft' || e.code === 'ArrowDown') swap();
  else if (e.code === 'KeyP' || e.code === 'Escape') { if (G.paused) act('resume'); else showPause(); }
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
      if (s.y - R <= ceilY()) { G.shot = null; burst(s.x, s.y, '#ffb01a', 24); const fl = floating(); removeCells(fl, 'fall', s.x, s.y); if (fl.length) SFX.drop(fl.length); addScore((s.burned * 20 + fl.length * 40) * (G.mode === 'endless' ? G.level : G.inning)); if (s.burned + fl.length) { callout(fl.length >= 3 ? T.hr : T.nice, 'hot'); G.shake = .35; setBk('cheer', 1); } afterShot(); return; }
    } else if (collideAt(s.x, s.y)) { land(s); return; }
  }
}

// ---------- 그리기 ----------
function ball(c, x, y, k, rot, alpha) {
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
  if (bgCv) ctx.drawImage(bgCv, 0, 0); else { ctx.fillStyle = '#050818'; ctx.fillRect(0, 0, cv.width, cv.height); }
  const sh = G.shake > 0 ? G.shake * 9 : 0;
  ctx.setTransform(k, 0, 0, k, (sh ? rnd(-sh, sh) : 0) * k, (sh ? rnd(-sh, sh) : 0) * k);
  drawFrame(); drawGrid(); drawGuide(); drawLauncher(); drawShot(); drawFx(); drawCalls();
  if (G.flash > 0) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(255,255,255,${G.flash * .35})`; ctx.fillRect(0, 0, cv.width, cv.height); }
}
function drawFrame() {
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
function drawGuide() {
  if (G.state !== 'play' || G.shot || G.cur < 0) return;
  const tr = trace(G.ang), strong = G.aiming || CTRL === 'pad' || G.keyDir || root.dataset.layout === 'wide';
  const col = G.fire ? '#ffb01a' : (BALLS[G.cur] || {}).glow || '#fff', light = V === 'c';
  let acc = (G.t * 60) % 16, total = 0; const a0 = strong ? 1 : .42;
  for (let i = 0; i < tr.pts.length - 1; i++) {
    const [x1, y1] = tr.pts[i], [x2, y2] = tr.pts[i + 1], seg = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / seg, uy = (y2 - y1) / seg;
    for (let d = acc; d < seg; d += 16) {
      const x = x1 + ux * d, y = y1 + uy * d, t = total + d; if (t < 26) continue;
      const al = a0 * clamp(1.1 - t / 900, .25, 1);
      if (V === 'b') { ctx.fillStyle = `rgba(255,225,77,${al})`; ctx.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4); }
      else { if (light) { ctx.fillStyle = `rgba(10,30,90,${al * .55})`; ctx.beginPath(); ctx.arc(x, y, 4.4, 0, TAU); ctx.fill(); } ctx.fillStyle = `rgba(255,255,255,${al})`; ctx.beginPath(); ctx.arc(x, y, light ? 3 : 2.6, 0, TAU); ctx.fill(); }
    }
    acc = (acc - seg) % 16; if (acc < 0) acc += 16; total += seg;
  }
  if (tr.cell) { const x = cellX(tr.cell[0], tr.cell[1]), y = cellY(tr.cell[0]); ctx.save(); ctx.globalAlpha = a0 * .9; ctx.lineWidth = 2; ctx.strokeStyle = light ? '#fff' : col; ctx.setLineDash([5, 4]); ctx.lineDashOffset = -G.t * 30; if (!light) { ctx.shadowColor = col; ctx.shadowBlur = 8; } ctx.beginPath(); ctx.arc(x, y, R - 2, 0, TAU); ctx.stroke(); ctx.restore(); ball(G.cur, x, y, .96, 0, a0 * .28); }
}
function drawLauncher() {
  const light = V === 'c', dx = Math.sin(G.ang), dy = -Math.cos(G.ang);
  // 팀 캐릭터
  const im = IMG['bk_' + G.bk] || IMG.bk_idle;
  if (im) { const bh = clamp(H - DEAD_Y - 24, 96, 132), bw = im.width * bh / im.height, bob = G.bk === 'idle' ? Math.sin(G.t * 3) * 2 : G.bk === 'cheer' || G.bk === 'win' ? -Math.abs(Math.sin(G.t * 9)) * 8 : 0; ctx.drawImage(im, W - 8 - bw, H - 6 - bh + bob, bw, bh); }
  // 던지는 자리
  if (CTRL === 'sling') {
    const px = LX - dx * G.pull * .55, py = LY - dy * G.pull * .55;
    ctx.lineCap = 'round'; ctx.strokeStyle = '#5b3716'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(LX, LY + 46); ctx.lineTo(LX, LY + 22); ctx.moveTo(LX, LY + 24); ctx.lineTo(LX - 30, LY - 6); ctx.moveTo(LX, LY + 24); ctx.lineTo(LX + 30, LY - 6); ctx.stroke();
    ctx.strokeStyle = '#a8723a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(LX - 1, LY + 44); ctx.lineTo(LX - 1, LY + 24); ctx.lineTo(LX - 30, LY - 5); ctx.stroke();
    ctx.strokeStyle = '#e0263c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(LX - 30, LY - 6); ctx.lineTo(px, py); ctx.lineTo(LX + 30, LY - 6); ctx.stroke();
    drawCur(px, py);
  } else {
    ctx.save(); ctx.translate(LX, LY + R + 7); ctx.scale(1, .3);
    const gr = ctx.createRadialGradient(0, 0, 4, 0, 0, 44); gr.addColorStop(0, V === 'b' ? 'rgba(255,225,77,.9)' : 'rgba(54,230,255,.85)'); gr.addColorStop(.6, V === 'b' ? 'rgba(255,46,136,.35)' : 'rgba(255,46,136,.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, 44, 0, TAU); ctx.fill(); ctx.restore();
    // 방향 화살표
    ctx.save(); ctx.translate(LX + dx * 34, LY + dy * 34); ctx.rotate(G.ang); ctx.fillStyle = V === 'b' ? '#ffe14d' : '#fff'; ctx.shadowColor = V === 'b' ? '#ff2e88' : '#36e6ff'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(7, 3); ctx.lineTo(0, 0); ctx.lineTo(-7, 3); ctx.closePath(); ctx.fill(); ctx.restore();
    drawCur(LX, LY + (1 - G.reload) * 14);
  }
  // 다음 공
  const nx = LX - 86, ny = LY + 16;
  ctx.fillStyle = light ? 'rgba(255,255,255,.85)' : 'rgba(5,8,24,.6)'; ctx.beginPath(); ctx.arc(nx, ny, 19, 0, TAU); ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = light ? '#1f3fd0' : V === 'b' ? '#ffe14d' : '#36e6ff'; ctx.stroke();
  ball(G.next, nx, ny, .72);
  otext(T.next, nx, ny + 29, V === 'b' ? 7 : 10, light ? '#fff' : '#cfe0ff', light ? '#0b2a7a' : '#050818', 3, V === 'b' ? FPX : FNUM);
}
function drawCur(x, y) {
  if (G.cur < 0 || G.shot) return;
  const sc = .6 + .4 * G.reload;
  if (G.fire) { ctx.globalCompositeOperation = 'lighter'; const s = D * (2.6 + Math.sin(G.t * 18) * .25); const gr = ctx.createRadialGradient(x, y, 2, x, y, s / 2); gr.addColorStop(0, 'rgba(255,220,120,.95)'); gr.addColorStop(.4, 'rgba(255,110,30,.55)'); gr.addColorStop(1, 'rgba(255,60,0,0)'); ctx.fillStyle = gr; ctx.fillRect(x - s / 2, y - s / 2, s, s); ctx.globalCompositeOperation = 'source-over'; if (Math.random() < .6) G.parts.push({ x: x + rnd(-10, 10), y: y + rnd(-4, 8), vx: rnd(-20, 20), vy: rnd(-110, -50), life: .4, max: .4, size: rnd(3, 7), col: Math.random() < .5 ? '#ffb01a' : '#ff4b2e', g: 0, k: 'dot' }); }
  else if (SPR.glow[G.cur]) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = V === 'c' ? .35 : .6; const s = D * 2.2; ctx.drawImage(SPR.glow[G.cur], x - s / 2, y - s / 2, s, s); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  ball(G.cur, x, y, sc);
}
function drawShot() {
  const s = G.shot;
  if (s) {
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
async function boot() {
  const lb = EN ? ['ROUND', '1UP', 'HI-SCORE'] : V === 'c' ? ['이닝', '점수', '최고'] : ['INNING', 'SCORE', 'BEST'];
  $('#lbInn').textContent = lb[0]; $('#lbScore').textContent = lb[1]; $('#lbBest').textContent = lb[2];
  $('#uiFireTx').textContent = T.fire;
  if (CFG.title) { $('#brandEn').textContent = CFG.title.en; $('#brandKo').textContent = CFG.title.ko; document.title = CFG.title.en + ' · ' + CFG.title.ko; }
  $('#keys').innerHTML = '<kbd>← →</kbd><span>방향 잡기</span><kbd>SPACE</kbd><span>던지기</span><kbd>X</kbd><span>공 바꾸기</span><kbd>P</kbd><span>잠깐 멈춤</span>';
  if (V === 'b') {
    $('#infoL').innerHTML = '<h3>HOW TO PLAY</h3><p><b>← →</b><span>AIM</span></p><p><b>SPACE</b><span>FIRE</span></p><p><b>X</b><span>SWAP</span></p><p><b>P</b><span>PAUSE</span></p><small>같은 색 야구공 3개를 붙이면 터져요. 못 맞히면 볼, 볼 4개면 한 줄 내려와요.</small>';
    const rk = LS.get('rank', []).slice(0, 5); while (rk.length < 5) rk.push({ n: ['BKG', 'DYB', 'ACE', 'HIT', 'RUN'][rk.length], s: [50000, 40000, 30000, 20000, 10000][rk.length] });
    $('#infoR').innerHTML = '<h3>HI-SCORE</h3>' + rk.map((r, i) => `<p><b>${i + 1}. ${r.n}</b><span>${String(r.s).padStart(6, '0')}</span></p>`).join('') + '<small>기록은 이 기기에만 저장돼요.</small>';
  }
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
function bestAng() { // 시험·도움말용: 지금 공으로 가장 많이 터지는 방향
  let best = 0, bn = 0;
  for (let a = -AMAX; a <= AMAX; a += .015) { const tr = trace(a); if (!tr.cell) continue; const [r, c] = tr.cell; rowAt(r)[c] = mk(G.cur); const n = flood(r, c).length; let m = 0; if (n >= 3) { const g = flood(r, c); const keep = g.map(([rr, cc]) => [rr, cc, G.grid[rr][cc]]); keep.forEach(([rr, cc]) => { G.grid[rr][cc] = null; }); m = floating().length; keep.forEach(([rr, cc, b]) => { G.grid[rr][cc] = b; }); } G.grid[r][c] = null; const sc = n >= 3 ? n + m * 2 - tr.pts.length * 2 + 6 : 0; if (sc > bn) { bn = sc; best = a; } }
  return best;
}
window.__bubble = { bestAng, G, start, shoot, swap, callout, burst, hud, fit, land, mk, rowAt, cellX, cellY, setBk, showEnd, T };
boot();
})();
