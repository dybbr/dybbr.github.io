/* [D8-01] 부캉이 홈인! — 길 건너기 방식 오리지널 게임
   서버 호출 없음(기록은 기기 저장). 팀 캐릭터·이름·색·음악은 config.js 에서 바꿈.
   화면 구성 3가지: ?v=a 한 화면 이닝 · ?v=b 따라 올라가기 · ?v=c 입체 구장 */
(() => {
'use strict';
const CFG = window.CROSSING_CONFIG, RULE = CFG.rules;
const QS = new URLSearchParams(location.search);
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const LS = {
  get(k, d) { try { const v = localStorage.getItem(CFG.storagePrefix + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(CFG.storagePrefix + k, JSON.stringify(v)); } catch (e) {} },
};
const TOUCH = QS.has('touch') ? QS.get('touch') !== '0' : (matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window);
const SHOT = QS.get('shot');                       // 시안 캡처용: 타이틀 건너뛰고 정해진 장면
const VIEWS = ['a', 'b', 'c'];
let VIEW = VIEWS.includes(QS.get('v')) ? QS.get('v') : (VIEWS.includes(CFG.defaultView) ? CFG.defaultView : 'c');
// [D8-02] 조작: 터치 3가지(swipe 톡·밀기 / zone 칸 터치 / hold 꾹 달리기) + 예전 버튼(split·dpad)
const CTLS = ['swipe', 'zone', 'hold', 'split', 'dpad'];
let CTL = [QS.get('ctl'), LS.get('ctl2'), CFG.control, 'swipe'].find(v => CTLS.includes(v));
const PADS = { split: 1, dpad: 1 };
const BASES = ['1루', '2루', '3루', '홈'];

/* ---------- 그림 불러오기 ---------- */
const IMG = {};
function loadImg(key, url) {
  return new Promise(res => { const i = new Image(); i.onload = () => { IMG[key] = i; res(); }; i.onerror = () => res(); i.src = url; });
}
function loadAll() {
  const jobs = [];
  for (const [k, u] of Object.entries(CFG.sprites)) jobs.push(loadImg('p_' + k, u));
  for (const [k, u] of Object.entries(CFG.art)) {
    if (Array.isArray(u)) u.forEach((x, i) => jobs.push(loadImg(k + i, x))); else jobs.push(loadImg(k, u));
  }
  jobs.push(document.fonts && document.fonts.load ? document.fonts.load('20px BRGame').catch(() => {}) : 0);
  return Promise.all(jobs);
}

/* ---------- 소리 (코드로 만드는 효과음·음악) ---------- */
const AU = { ctx: null, master: null, sfxOn: LS.get('snd', true), bgmOn: LS.get('bgm', true), bgm: null, timer: 0, step: 0, next: 0, noiseBuf: null };
function auInit() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  try {
    AU.ctx = new C();
    const comp = AU.ctx.createDynamicsCompressor(); comp.connect(AU.ctx.destination);
    AU.master = AU.ctx.createGain(); AU.master.gain.value = 0.9; AU.master.connect(comp);
    AU.bgm = AU.ctx.createGain(); AU.bgm.gain.value = 0; AU.bgm.connect(AU.master);
    const n = AU.ctx.sampleRate * 0.5, b = AU.ctx.createBuffer(1, n, AU.ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    AU.noiseBuf = b;
  } catch (e) { AU.ctx = null; }
}
function tone(type, f0, f1, dur, vol, when = 0, dest) {
  if (!AU.ctx) return; const c = AU.ctx, t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest || AU.master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, when = 0, type = 'highpass', freq = 4000, dest) {
  if (!AU.ctx) return; const c = AU.ctx, t = c.currentTime + when, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = AU.noiseBuf; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest || AU.master); s.start(t); s.stop(t + dur + 0.02);
}
const N = n => 440 * Math.pow(2, n / 12);
const SFX = {
  hop() { tone('square', 430, 690, 0.06, 0.07); },
  side() { tone('square', 360, 480, 0.05, 0.06); },
  item() { [12, 19, 24].forEach((n, i) => tone('square', N(n), N(n), 0.09, 0.09, i * 0.06)); },
  shield() { [7, 12, 16, 19].forEach((n, i) => tone('triangle', N(n), N(n), 0.12, 0.14, i * 0.05)); },
  save() { tone('triangle', 900, 300, 0.25, 0.16); noise(0.12, 0.12, 0, 'bandpass', 2000); },
  hit() { noise(0.28, 0.4, 0, 'lowpass', 1400); tone('sawtooth', 320, 50, 0.45, 0.22); },
  base() { [0, 4, 7, 12].forEach((n, i) => tone('square', N(n + 3), N(n + 3), 0.12, 0.09, i * 0.07)); },
  clear() { [0, 4, 7, 12, 7, 12, 16].forEach((n, i) => tone('square', N(n + 3), N(n + 3), i === 6 ? 0.5 : 0.12, 0.1, i * 0.1)); [0, 7].forEach(n => tone('triangle', N(n - 9), N(n - 9), 0.9, 0.12, 0.6)); },
  warn() { tone('square', 990, 990, 0.07, 0.06); tone('square', 990, 990, 0.07, 0.06, 0.14); },
  whoosh() { noise(0.35, 0.16, 0, 'bandpass', 2600); },
  tick() { tone('square', 1200, 1200, 0.04, 0.05); },
  start() { [0, 7, 12].forEach((n, i) => tone('square', N(n), N(n), 0.14, 0.1, i * 0.12)); },
  over() { [7, 3, 0, -5].forEach((n, i) => tone('triangle', N(n), N(n), 0.3, 0.14, i * 0.22)); },
  ui() { tone('square', 660, 880, 0.05, 0.05); },
};
function sfx(name) { if (AU.sfxOn && AU.ctx && SFX[name]) { try { SFX[name](); } catch (e) {} } }
function bgmSched(step, t) {
  const c = AU.ctx, M = CFG.music, s = step % 16, bar = Math.floor(step / 16) % M.roots.length, root = M.roots[bar], spb = 60 / M.bpm / 4, when = t - c.currentTime;
  if (s % 4 === 0) { tone('sine', 150, 42, 0.14, 0.6, when, AU.bgm); }
  if (s % 8 === 4) noise(0.11, 0.22, when, 'bandpass', 1800, AU.bgm);
  if (s % 4 === 2) noise(0.06, 0.1, when, 'highpass', 7000, AU.bgm); else if (s % 2 === 1) noise(0.025, 0.04, when, 'highpass', 8000, AU.bgm);
  if (s % 4 === 2 || s % 4 === 3) tone('sawtooth', N(root - 24) * (s % 4 === 3 ? 2 : 1), N(root - 24) * (s % 4 === 3 ? 2 : 1), spb * 0.9, 0.16, when, AU.bgm);
  if (s === 0 || s === 6 || s === 12) [0, 7, 12].forEach(n => tone('sawtooth', N(root - 12 + n), N(root - 12 + n), spb * 1.6, 0.035, when, AU.bgm));
  if (Math.floor(step / 64) % 4 !== 0) { const n = M.lead[s]; if (n != null) tone('square', N(n), N(n), spb * 0.8, 0.04, when, AU.bgm); }
}
function bgmStart() {
  if (!AU.ctx || !AU.bgmOn || AU.timer) return;
  AU.bgm.gain.cancelScheduledValues(AU.ctx.currentTime); AU.bgm.gain.setTargetAtTime(0.5, AU.ctx.currentTime, 0.3);
  AU.next = AU.ctx.currentTime + 0.06; AU.step = 0;
  AU.timer = setInterval(() => { const spb = 60 / CFG.music.bpm / 4; while (AU.next < AU.ctx.currentTime + 0.25) { bgmSched(AU.step, AU.next); AU.next += spb; AU.step++; } }, 70);
}
function bgmStop() { if (AU.timer) { clearInterval(AU.timer); AU.timer = 0; } if (AU.ctx) AU.bgm.gain.setTargetAtTime(0, AU.ctx.currentTime, 0.08); }

/* ---------- 화면 크기·투영 ---------- */
const cv = $('#cv'), g = cv.getContext('2d');
let W = 0, H = 0, DPR = 1;
const QUAL = { dpr: 2, slice: 2.6, acc: 0, n: 0 };   // 느린 기기면 자동으로 낮춤
let P3D = null;                     // 3D 카메라가 정한 자리 (view3d.js)
const L = {};                      // 화면 배치
const cam = { y: 0 };
let G = null;                      // 게임 상태
function pickCols() { return VIEW === 'a' ? 9 : (innerWidth < 600 ? 7 : 9); }
function safe(side) { const v = getComputedStyle(document.documentElement).getPropertyValue(side === 't' ? '--st' : '--sb'); return parseFloat(v) || 0; }
function layout() {
  W = innerWidth; H = innerHeight; DPR = Math.min(window.devicePixelRatio || 1, QUAL.dpr);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  const st = safe('t'), sb = safe('b'), top = 60 + st;
  L.cols = G ? G.cols : pickCols(); L.top = top; L.persp = VIEW === 'c';
  const padOn = TOUCH && !!PADS[CTL];
  if (VIEW === 'a') {
    L.rows = 13;
    const bot = (padOn && CTL === 'dpad' ? (W >= 700 ? 214 : 176) : (TOUCH ? 10 : 58)) + sb, avail = H - top - bot, block = L.rows + 0.3;
    L.cell = Math.floor(Math.min(W / L.cols, avail / block, 110));
    L.fx = Math.round((W - L.cols * L.cell) / 2);
    L.by = Math.round(top + (avail - block * L.cell) / 2 + block * L.cell);
    L.vis = L.rows;
  } else if (VIEW === 'b') {
    L.cell = Math.floor(Math.min(W / L.cols, 100, (H - top) / 9));
    L.fx = Math.round((W - L.cols * L.cell) / 2); L.by = H; L.vis = H / L.cell;
  } else {
    L.z0 = 7.5; L.far = 11; L.back = 1.6; L.vis = 12;
    const kp = L.z0 / (L.back + L.z0), kf = L.z0 / (L.far + 1 + L.z0);      // 주인공 줄·가장 먼 줄의 축소 비율
    L.S0 = Math.min(W / L.cols / kp, 150, H / 5.2); L.cell = L.S0 * kp;
    L.cx = W / 2; L.by = H + L.S0 * 0.12;
    const yFar = top + (H - top) * 0.15; L.hy = (yFar - L.by * kf) / (1 - kf);  // 먼 줄이 화면 위 15% 지점에 오도록
    L.M = clamp(Math.ceil((W / (L.S0 * kf) - L.cols) / 2), 3, 10);
  }
  if (!L.persp) L.M = clamp(Math.ceil(((W - L.cols * L.cell) / 2) / L.cell), 0, 10);
  const tex = clamp(Math.round((L.persp ? L.S0 : L.cell) * DPR), 48, 128);
  if (tex !== L.tex || L.sig !== L.cols + ':' + L.M) { L.tex = tex; L.sig = L.cols + ':' + L.M; STRIPS.clear(); PATS.clear(); }
  const pad = $('#pad'); pad.className = 'm-' + CTL; pad.hidden = !(padOn && G && G.state !== 'title');
}
function P(wx, wy) {
  if (P3D && on3()) return P3D(wx, wy);      // 3D 화면: view3d.js 의 카메라로 본 자리
  if (!L.persp) return { x: L.fx + wx * L.cell, y: L.by - (wy - cam.y) * L.cell, s: L.cell };
  const k = L.z0 / Math.max(wy - cam.y + L.z0, 0.2);
  return { x: L.cx + (wx - L.cols / 2) * L.S0 * k, y: L.hy + (L.by - L.hy) * k, s: L.S0 * k };
}

/* ---------- 바닥 그림 (줄마다 한 장, 종류별로 한 번만 만듦) ---------- */
const STRIPS = new Map(), PATS = new Map();
function pat(x, key, cells) {
  const img = IMG[key]; if (!img) return null;
  const id = key + cells; let c = PATS.get(id);
  if (!c) { const s = Math.max(32, Math.round(cells * L.tex)); c = document.createElement('canvas'); c.width = c.height = s; c.getContext('2d').drawImage(img, 0, 0, s, s); PATS.set(id, c); }
  return x.createPattern(c, 'repeat');
}
const on3 = () => !!(window.D3 && D3.on);   // [D53-03] 3D 화면이면 바닥 · 사람 · 공은 view3d.js 가 그림 (점수 글자 · 터치 표시만 여기서)
function strip(row, par, bare) {          // bare = 베이스 · 홈 그림 빼고 (3D 는 진짜 물건을 놓음)
  const key = [row.type, row.label || '', row.dir || 0, par, row.v || 0, bare ? 1 : 0].join('|');
  let c = STRIPS.get(key); if (c) return c;
  const t = L.tex, n = L.cols + 2 * L.M, w = n * t, x0 = L.M * t, fw = L.cols * t, mid = x0 + fw / 2;
  c = document.createElement('canvas'); c.width = w; c.height = t; const x = c.getContext('2d');
  const tile = (k, cells, fb, off = 0, a = 1) => { const p = pat(x, k, cells); x.fillStyle = fb; x.fillRect(0, 0, w, t); x.save(); x.globalAlpha = p ? a : 0; x.translate(off, off * 0.7); x.fillStyle = p || fb; x.fillRect(-off, -off * 0.7, w, t); x.restore(); };
  const tint = (col) => { x.fillStyle = col; x.fillRect(0, 0, w, t); };
  const chalk = (a = 0.85) => `rgba(255,255,255,${a})`;
  const text = (s, cx, size, a = 0.8) => { x.save(); x.font = `900 ${Math.round(t * size)}px "BRGame","Noto Sans KR",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = chalk(a); x.fillText(s, cx, t * 0.54); x.restore(); };
  const ty = row.type, off = ((row.v || 0) * 37 + par * 61) % 97;
  if (ty === 'grass' || ty === 'start' || ty === 'base') {
    tile('grass', 3, '#2f9a3a', off); tint(par ? 'rgba(255,255,220,.07)' : 'rgba(0,20,10,.13)');
  } else if (ty === 'run') {
    tile('dirt', 3, '#b4673a', off, 0.6); x.fillStyle = chalk(0.5); x.fillRect(0, t * 0.07, w, t * 0.035); x.fillRect(0, t * 0.9, w, t * 0.035);
  } else if (ty === 'ball') {
    tile('dirt', 3, '#c08a52', off, 0.5); tint('rgba(255,224,170,.3)');
    x.strokeStyle = 'rgba(90,50,20,.16)'; x.lineWidth = t * 0.03; for (let i = 0; i < n; i++) { x.beginPath(); x.moveTo(i * t + t * 0.1, t * (0.35 + (i % 3) * 0.14)); x.lineTo(i * t + t * 0.8, t * (0.35 + (i % 3) * 0.14)); x.stroke(); }
  } else if (ty === 'cart') {
    tile('track', 2.5, '#8f4435', off); x.fillStyle = 'rgba(20,6,4,.2)'; x.fillRect(0, t * 0.26, w, t * 0.07); x.fillRect(0, t * 0.68, w, t * 0.07);
  } else if (ty === 'fast') {
    tile('mat', 2, '#16224f', off); tint('rgba(10,16,60,.25)');
    x.strokeStyle = 'rgba(255,210,63,.5)'; x.lineWidth = t * 0.07; x.lineJoin = 'miter';
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const cx = i * t + t * (0.3 + j * 0.34), d = row.dir * t * 0.13; x.beginPath(); x.moveTo(cx - d, t * 0.3); x.lineTo(cx + d, t * 0.5); x.lineTo(cx - d, t * 0.7); x.stroke(); }
    for (const yy of [0, t * 0.91]) { x.save(); x.beginPath(); x.rect(0, yy, w, t * 0.09); x.clip(); x.fillStyle = '#ffd23f'; x.fillRect(0, yy, w, t * 0.09); x.fillStyle = '#141414'; for (let i = -1; i < w / (t * 0.2) + 1; i++) { x.beginPath(); const bx = i * t * 0.2; x.moveTo(bx, yy + t * 0.09); x.lineTo(bx + t * 0.1, yy + t * 0.09); x.lineTo(bx + t * 0.19, yy); x.lineTo(bx + t * 0.09, yy); x.fill(); } x.restore(); }
  } else if (ty === 'home') {
    tile('dirt', 3, '#b4673a', off, 0.6); tint('rgba(255,220,180,.08)');
  } else if (ty === 'under') {
    const gr = x.createLinearGradient(0, 0, 0, t); gr.addColorStop(0, '#111a44'); gr.addColorStop(1, '#070b22'); x.fillStyle = gr; x.fillRect(0, 0, w, t);
    x.fillStyle = '#36e6ff'; x.globalAlpha = 0.5; x.fillRect(0, 0, w, t * 0.04); x.globalAlpha = 1;
  } else if (ty === 'wall') {
    const gr = x.createLinearGradient(0, 0, 0, t); gr.addColorStop(0, '#0a1238'); gr.addColorStop(1, '#18245e'); x.fillStyle = gr; x.fillRect(0, 0, w, t);
    x.fillStyle = '#ffd23f'; x.fillRect(0, t * 0.88, w, t * 0.06);
    x.fillStyle = 'rgba(255,255,255,.06)'; for (let i = 0; i < n * 2; i++) x.fillRect(i * t / 2, 0, 2, t * 0.88);
  } else { x.fillStyle = '#070b22'; x.fillRect(0, 0, w, t); }
  // 줄별 무늬
  if (ty === 'base' || ty === 'start') {
    if (ty === 'base' || row.label !== 'START') {
      const p = pat(x, 'dirt', 3); x.save(); x.beginPath(); x.ellipse(mid, t * 0.52, t * 1.25, t * 0.46, 0, 0, 6.3); x.fillStyle = p || '#b06a3a'; x.fill(); x.restore();
      if (IMG.base && !bare) { const bw = t * 0.86, bh = bw * IMG.base.height / IMG.base.width; x.drawImage(IMG.base, mid - bw / 2, t * 0.5 - bh / 2, bw, bh); }
      text(row.label, mid - t * 2.3, 0.5); text(row.label, mid + t * 2.3, 0.5);
    } else {
      x.strokeStyle = chalk(0.7); x.lineWidth = t * 0.05; x.beginPath(); x.ellipse(mid, t * 0.5, t * 0.62, t * 0.36, 0, 0, 6.3); x.stroke();
      text('START', mid - t * 2.2, 0.36, 0.7); text('START', mid + t * 2.2, 0.36, 0.7);
    }
  }
  if (ty === 'home') {
    x.strokeStyle = chalk(0.85); x.lineWidth = t * 0.055;
    x.strokeRect(mid - t * 1.75, t * 0.12, t * 1.0, t * 0.76); x.strokeRect(mid + t * 0.75, t * 0.12, t * 1.0, t * 0.76);
    if (IMG.plate && !bare) { const bw = t * 0.92, bh = bw * IMG.plate.height / IMG.plate.width; x.drawImage(IMG.plate, mid - bw / 2, t * 0.52 - bh / 2, bw, bh); }
    text('HOME', mid - t * 3.1, 0.42, 0.9); text('HOME', mid + t * 3.1, 0.42, 0.9);
  }
  // 위쪽 그늘(줄이 살짝 파인 느낌) + 경기장 밖 어둡게 + 옆줄
  if (row.dir) { const sh = x.createLinearGradient(0, 0, 0, t * 0.16); sh.addColorStop(0, 'rgba(0,0,0,.34)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = sh; x.fillRect(0, 0, w, t * 0.16); }
  if (L.M > 0 && ty !== 'under' && ty !== 'void') {
    x.fillStyle = 'rgba(4,7,26,.56)'; x.fillRect(0, 0, x0, t); x.fillRect(x0 + fw, 0, w - x0 - fw, t);
    x.fillStyle = chalk(0.9); x.fillRect(x0 - t * 0.05, 0, t * 0.05, t); x.fillRect(x0 + fw, 0, t * 0.05, t);
  }
  STRIPS.set(key, c); return c;
}
const ROW_UNDER = { type: 'under' }, ROW_WALL = { type: 'wall' }, ROW_VOID = { type: 'void' };
function rowAt(r) { if (r < 0) return r === -1 ? ROW_UNDER : ROW_VOID; if (r >= G.rows.length) return r === G.rows.length ? ROW_WALL : ROW_VOID; return G.rows[r]; }

/* ---------- 코스 만들기 ---------- */
function mkRng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function mkLane(type, level, rng, dir) {
  const d = Math.min(1, level / 12), row = { type, dir, obs: [], t0: rng() * 20, v: Math.floor(rng() * 4), span: G.cols + 6, items: [] };
  if (type === 'fast') { row.period = lerp(5.4, 3.8, d) + rng() * 1.2; row.speed = 18; row.cyc = -1; return row; }
  let len, gmin, gmax;
  if (type === 'run') { len = 0.6; row.speed = lerp(1.5, 2.9, d) + rng() * 0.6; gmin = lerp(2.5, 1.8, d); gmax = lerp(5, 3.2, d); row.team = Math.floor(rng() * CFG.art.runners.length); }
  else if (type === 'ball') { len = 0.42; row.speed = lerp(2.2, 3.8, d) + rng() * 0.8; gmin = lerp(2.3, 1.7, d); gmax = lerp(5, 3, d); }
  else { len = 1.7; row.speed = lerp(0.8, 1.4, d) + rng() * 0.3; gmin = lerp(3.2, 2.5, d); gmax = lerp(6, 4, d); }
  let x = rng() * 1.5;
  while (x + len < row.span - gmin * 0.7) {
    row.obs.push({ x, len, ph: rng() * 10 });
    if (type === 'run' && rng() < 0.2 + 0.25 * d && x + len * 2 + 0.6 < row.span - gmin * 0.7) { x += len + 0.45; row.obs.push({ x, len, ph: rng() * 10 }); }
    x += len + gmin + rng() * (gmax - gmin);
  }
  return row;
}
function mkSeg(n, level, rng) {
  const out = [], pool = ['run', 'ball']; if (level >= 1) pool.push('cart'); if (level >= 2) pool.push('fast'); if (level >= 4) pool.push('run', 'ball');
  const maxStreak = level < 2 ? 2 : level < 6 ? 3 : 4; let streak = 0, dir = rng() < 0.5 ? 1 : -1, last = '';
  for (let i = 0; i < n; i++) {
    if (streak >= maxStreak || (streak >= 2 && level < 4 && rng() < 0.3 && i < n - 1)) { out.push({ type: 'grass', items: [], v: Math.floor(rng() * 4) }); streak = 0; continue; }
    let t; do { t = pool[Math.floor(rng() * pool.length)]; } while (t === last && rng() < 0.75);
    if (t === 'fast' && last === 'fast') t = 'run';
    dir = rng() < 0.75 ? -dir : dir; out.push(mkLane(t, level, rng, dir)); last = t; streak++;
  }
  // 아이템: 황금공 1~2개(위험한 줄 위), 글러브는 가끔 잔디에
  const hz = out.filter(r => r.dir), gr = out.filter(r => !r.dir);
  for (let k = 0; k < (n > 8 ? 2 : 1) && hz.length; k++) { const r = hz[Math.floor(rng() * hz.length)]; if (!r.items.length) r.items.push({ col: Math.floor(rng() * G.cols), type: 'gold' }); }
  if (gr.length && rng() < 0.3) gr[Math.floor(rng() * gr.length)].items.push({ col: Math.floor(rng() * G.cols), type: 'glove' });
  return out;
}
function buildCourse() {
  const rng = mkRng(G.seed + G.inning * 977 + G.leg * 131), rows = [];
  if (VIEW === 'a') {
    const level = Math.floor((G.inning - 1) * 2 + G.leg / 2);
    rows.push({ type: 'start', label: G.leg ? BASES[G.leg - 1] : 'START', items: [] });
    rows.push(...mkSeg(11, level, rng));
    rows.push(G.leg < 3 ? { type: 'base', label: BASES[G.leg], items: [], base: G.leg } : { type: 'home', label: 'HOME', items: [], base: 3 });
  } else {
    rows.push({ type: 'start', label: 'START', items: [] });
    for (let b = 0; b < 4; b++) {
      rows.push(...mkSeg(6 + (G.inning > 2 ? 1 : 0), Math.floor((G.inning - 1) * 2 + b / 2), rng));
      rows.push(b < 3 ? { type: 'base', label: BASES[b], items: [], base: b } : { type: 'home', label: 'HOME', items: [], base: 3 });
    }
  }
  G.rows = rows; G.cp = 0; G.maxRow = 0;
}
function obsX(row, o, t) { const sp = row.span; let x = (o.x + row.dir * row.speed * (t + row.t0)) % sp; if (x < 0) x += sp; return x - (sp - G.cols) / 2; }
function fastState(row, t) {            // 강속구 줄: 쉬는 중 → 경고 → 지나감
  const Md = Math.max(5, L.M + 1), D = G.cols + 2 * Md + 3, pass = D / row.speed, P_ = Math.max(row.period, pass + 2.1), u = (t + row.t0) % P_, u0 = P_ - pass;
  const cyc = Math.floor((t + row.t0) / P_);
  if (u >= u0) { const d = row.speed * (u - u0); return { cyc, phase: 'pass', hx: row.dir > 0 ? -Md - 1 + d : G.cols + Md + 1 - d }; }
  if (u >= u0 - 1.15) return { cyc, phase: 'warn', k: (u - (u0 - 1.15)) / 1.15 };
  return { cyc, phase: 'idle' };
}

/* ---------- 게임 흐름 ---------- */
const hud = { score: $('#hScore'), inn: $('#hInn'), goal: $('#hGoal'), time: $('#hTime'), bar: $('.h-bar'), outs: $('#hOuts'), chain: $('#chain') };
function newGame(tut) {
  G = { state: 'ready', t: 0, st: 0, seed: (Math.random() * 1e9) | 0, inning: 1, leg: 0, score: 0, outs: 0, runs: 0, gold: 0, cols: pickCols(), rows: [],
    p: null, chain: 0, chainT: 0, bestChain: 0, segT: RULE.segTime, shake: 0, fade: 1, flash: 0, parts: [], pops: [], conf: [], cleanInning: true, buf: null, lowTick: 0, tut: tut ? { step: 0, ups: [], done: 0 } : null };
  if (SHOT) { G.seed = parseInt(QS.get('seed') || '20261203', 10); G.inning = parseInt(QS.get('inn') || '1', 10); G.leg = parseInt(QS.get('leg') || '0', 10); }
  layout(); buildCourse(); spawn(0); cam.y = camTarget(); enterReady(true);
  $('#title').hidden = true; $('#hud').hidden = false; $('#result').hidden = true; $('#pause').hidden = true;
  if (!SHOT && !(history.state && history.state.g)) { try { history.pushState({ g: 1 }, ''); } catch (e) {} }
  keepAwake(true);
  hud.outs.innerHTML = '<i></i>'.repeat(RULE.outs); layout(); syncHud(true); showHint(); tutShow();
  bgmStart();
}
function spawn(row) { G.p = { col: Math.floor(G.cols / 2), row, fc: Math.floor(G.cols / 2), fr: row, hop: 1, face: 'up', land: 0, inv: 0, shield: G.p ? G.p.shield : false, pose: '', poseT: 0, idle: 0 }; }
function goalName() { if (VIEW === 'a') return BASES[G.leg]; let b = 0; for (let r = 0; r <= G.p.row && r < G.rows.length; r++) if (G.rows[r].type === 'base') b = G.rows[r].base + 1; return BASES[Math.min(3, b)]; }
function enterReady(first) {
  HOLD = null; G.state = 'ready'; G.st = 0; G.segT = RULE.segTime;
  const gn = goalName();
  big(first || (VIEW !== 'a') || G.leg === 0 ? `${G.inning}회` : gn, G.inning === 1 && G.leg === 0 ? 'PLAY BALL! ' + gn + '까지 달려요' : gn + (gn === '홈' ? '으로!' : '까지!'), CFG.colors.cyan);
  if (first) sfx('start');
}
function big(txt, sub, color) { const b = $('#big'); b.innerHTML = ''; const d = document.createElement('div'); d.style.setProperty('--c', color || CFG.colors.cyan); d.textContent = txt; if (sub) { const s = document.createElement('small'); s.textContent = sub; d.appendChild(s); } b.appendChild(d); }
function syncHud(force) {
  if (force || hud._s !== G.score) { hud._s = G.score; hud.score.textContent = G.score.toLocaleString('en-US'); }
  const gl = G.inning + '|' + goalName(); if (force || hud._g !== gl) { hud._g = gl; hud.inn.textContent = G.inning; hud.goal.textContent = '회 · ' + goalName() + (goalName() === '홈' ? '으로' : '까지'); }
  const k = clamp(G.segT / RULE.segTime, 0, 1); hud.time.style.transform = `scaleX(${k.toFixed(3)})`; hud.bar.classList.toggle('low', G.segT < 6 && G.state === 'play');
  if (force || hud._o !== G.outs) { hud._o = G.outs; [...hud.outs.children].forEach((e, i) => e.classList.toggle('on', i < G.outs)); }
  const ch = G.chain >= 3 ? G.chain : 0; if (hud._c !== ch) { hud._c = ch; hud.chain.hidden = !ch; if (ch) { hud.chain.firstElementChild.textContent = ch; hud.chain.classList.remove('pop'); void hud.chain.offsetWidth; hud.chain.classList.add('pop'); } }
}
function showHint() {
  const h = $('#hint'); if (G && G.tut) { h.hidden = true; gestShow(); return; }
  if (!TOUCH) { h.innerHTML = '<kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd> 방향키로 움직여요 · <kbd>P</kbd> 잠깐 멈춤'; h.hidden = false; }
  else if (CTL === 'swipe') { h.innerHTML = '<b>톡</b> = 앞으로 · <b>밀기</b> = 옆·뒤로 · <b>누르고 있으면</b> 계속 가요'; h.hidden = false; }
  else if (CTL === 'zone') { h.innerHTML = '<b>가운데</b> = 앞으로 · <b>양쪽 끝</b> = 옆으로 · <b>맨 아래</b> = 뒤로'; h.hidden = false; }
  else if (CTL === 'hold') { h.innerHTML = '<b>꾹 누르면</b> 달리고 · <b>떼면</b> 멈춰요 · 누른 채 <b>좌우로 끌기</b>'; h.hidden = false; }
  else h.hidden = true;
  gestShow();
  if (!SHOT) setTimeout(() => { h.hidden = true; }, 6000);
}
function camTarget() {
  const p = G.p, e = ease(p.hop), py = lerp(p.fr, p.row, e);
  if (VIEW === 'a') return 0;
  if (VIEW === 'b') return clamp(py - L.vis * 0.3, -0.6, Math.max(-0.6, G.rows.length + 1.3 - L.vis));
  return py - L.back;
}
const ease = t => t < 1 ? 1 - (1 - t) * (1 - t) : 1;
function tryMove(dir) {
  if (!G || G.state !== 'play') return;
  const p = G.p; if (p.hop < 1) { G.buf = dir; return; }
  let c = p.col, r = p.row;
  if (dir === 'up') r++; else if (dir === 'down') r--; else if (dir === 'left') c--; else c++;
  p.face = dir; p.idle = 0; if (GEST_ON) gestHide();
  const minRow = Math.max(0, VIEW === 'a' ? 0 : VIEW === 'c' ? Math.max(G.cp, p.row - 1) : Math.ceil(cam.y + 0.3));
  if (c < 0 || c >= G.cols || r < minRow || r >= G.rows.length) { p.land = 0.08; return; }
  p.fc = p.col; p.fr = p.row; p.col = c; p.row = r; p.hop = 0; p.pose = '';
  if (G.tut) tutMove(dir);
  sfx(dir === 'up' ? 'hop' : 'side');
}
function landed() {
  const p = G.p, row = G.rows[p.row]; p.land = 0.09; dust(p.col + 0.5, p.row + 0.2, 3);
  if (p.row > G.maxRow) {
    G.maxRow = p.row; G.chain = G.chainT > 0 ? G.chain + 1 : 1; G.chainT = 0.75; G.bestChain = Math.max(G.bestChain, G.chain);
    const mult = 1 + Math.min(4, Math.floor(G.chain / 5)); G.score += 10 * mult;
    if (G.chain > 0 && G.chain % 5 === 0) pop(p.col + 0.5, p.row + 1.2, 'x' + (mult) + ' DASH', CFG.colors.yellow);
  }
  for (const it of row.items) if (!it.got && it.col === p.col) {
    it.got = true;
    if (it.type === 'gold') { G.score += 300; G.gold++; pop(p.col + 0.5, p.row + 1.1, '+300', CFG.colors.yellow); sfx('item'); spark(p.col + 0.5, p.row + 0.6, '#ffd23f', 10); }
    else { p.shield = true; pop(p.col + 0.5, p.row + 1.1, '글러브 보호막!', CFG.colors.cyan); sfx('shield'); spark(p.col + 0.5, p.row + 0.6, '#36e6ff', 10); }
  }
  if (row.type === 'base' && !row.done) {
    row.done = true; G.cp = p.row; G.score += 200; G.segT = RULE.segTime; p.pose = 'win'; p.poseT = 0.9; sfx('base'); spark(p.col + 0.5, p.row + 0.6, '#ffffff', 14);
    if (VIEW === 'a') { G.state = 'legclear'; G.st = 0; big('SAFE!', row.label + ' 도착 +200', CFG.colors.cyan); }
    else big('SAFE!', row.label + ' 도착 +200', CFG.colors.cyan);
  } else if (row.type === 'home') {
    const tb = Math.round(G.segT) * 20, perfect = G.cleanInning ? 1000 : 0;
    G.score += 1000 + tb + perfect; G.runs++; G.state = 'clear'; G.st = 0; p.pose = 'slide'; p.poseT = 9; sfx('clear'); confetti(); G.flash = 0.5;
    big('HOME IN!', (perfect ? '퍼펙트 이닝! ' : '') + '+' + (1000 + tb + perfect).toLocaleString('en-US'), CFG.colors.pink);
  }
}
function out(why) {
  const p = G.p;
  if (p.shield && why !== 'time') { p.shield = false; p.inv = 1.3; G.shake = 0.25; sfx('save'); pop(p.col + 0.5, p.row + 1.2, 'SAVE!', CFG.colors.cyan); spark(p.col + 0.5, p.row + 0.6, '#36e6ff', 12); return; }
  HOLD = null; G.outs++; G.cleanInning = false; G.chain = 0; G.state = 'out'; G.st = 0; G.shake = 0.5; G.flash = 0.6; G.buf = null; sfx('hit');
  if (LS.get('vib', true) && navigator.vibrate) { try { navigator.vibrate(60); } catch (e) {} }
  big('OUT!', why === 'time' ? '시간 초과! 견제에 걸렸어요' : (G.outs >= RULE.outs ? '쓰리 아웃!' : RULE.outs - G.outs + '번 더 기회가 있어요'), '#ff3355');
  spark(p.col + 0.5, p.row + 0.6, '#ffffff', 16);
}
function gameOver() {
  G.state = 'over'; bgmStop(); sfx('over'); $('#pad').hidden = true; $('#hint').hidden = true; hud.chain.hidden = true; gestHide(); HOLD = null;
  const best = LS.get('best', 0), isBest = G.score > best && G.score > 0; if (isBest) LS.set('best', G.score);
  const rk = LS.get('rank', []), qual = !window.DYRank && G.score > 0 && (rk.length < 5 || G.score > rk[rk.length - 1].s);   // [D16-01] 순위 · 이름은 rank.js 가 맡음
  const sc = G.score, r = sc >= 20000 ? 'S' : sc >= 11000 ? 'A' : sc >= 5500 ? 'B' : sc >= 2000 ? 'C' : 'D';
  $('#rsRank').textContent = r; $('#rsScore').textContent = sc.toLocaleString('en-US'); $('#rsNew').hidden = !isBest;
  $('#rsInn').textContent = G.inning; $('#rsRuns').textContent = G.runs; $('#rsChain').textContent = G.bestChain; $('#rsGold').textContent = G.gold;
  $('#rsTitle').textContent = isBest ? '신기록이에요!' : r === 'S' || r === 'A' ? '멋진 경기였어요!' : '경기 종료';
  $('#rsImg').src = isBest ? CFG.sprites.cheer : (r === 'D' || r === 'C' ? CFG.sprites.sad : CFG.sprites.win);
  const nm = $('#rsName'); nm.hidden = !qual; G.qual = qual; G.saved = false;
  if (qual) { const last = LS.get('name', 'AAA'); [...nm.querySelectorAll('.ini b')].forEach((b, i) => { b.textContent = last[i] || 'A'; }); }
  setTimeout(() => { $('#result').hidden = false; if (window.DYRank && G && !G.tut) DYRank.submit({ score: sc }); }, 650);
}
function saveRank() {
  if (!G || !G.qual || G.saved) return; G.saved = true;
  const name = [...$('#rsName').querySelectorAll('.ini b')].map(b => b.textContent).join(''); LS.set('name', name);
  const rk = LS.get('rank', []); rk.push({ n: name, s: G.score, i: G.inning, d: Date.now() }); rk.sort((a, b) => b.s - a.s); LS.set('rank', rk.slice(0, 5)); G.myStamp = rk.find(x => x.s === G.score && x.n === name);
}
function toTitle() { $('#tut').hidden = true; saveRank(); bgmStop(); keepAwake(false); G = null; $('#title').hidden = false; $('#hud').hidden = true; $('#pad').hidden = true; $('#result').hidden = true; $('#pause').hidden = true; $('#hint').hidden = true; gestHide(); $('#chain').hidden = true; $('#big').innerHTML = ''; $('#tHi').textContent = LS.get('best', 0).toLocaleString('en-US'); }
function setPause(on) {
  if (!G || (G.state !== 'play' && G.state !== 'ready' && G.state !== 'pause')) return;
  if (on && G.state !== 'pause') { G.prev = G.state; G.state = 'pause'; $('#pause').hidden = false; bgmStop(); }
  else if (!on && G.state === 'pause') { G.state = G.prev; $('#pause').hidden = true; bgmStart(); }
}

/* ---------- 효과 ---------- */
function dust(wx, wy, n) { if (on3()) { const q = P(wx, wy); D3.fx.dust(q.x, q.y, n * 2, '#d9b48c'); } for (let i = 0; i < n; i++) G.parts.push({ wx, wy, ox: 0, oy: 0, vx: (Math.random() - 0.5) * 1.6, vy: -0.3 - Math.random() * 0.6, life: 0, max: 0.35, size: 0.1 + Math.random() * 0.08, col: 'rgba(230,200,160,', kind: 'dust' }); }
function spark(wx, wy, col, n) { if (on3()) { const q = P(wx, wy); D3.fx.sparks(q.x, q.y, n + 6, [col, '#ffffff']); } for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 1.5 + Math.random() * 2.5; G.parts.push({ wx, wy, ox: 0, oy: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 0, max: 0.5 + Math.random() * 0.2, size: 0.07 + Math.random() * 0.06, col, kind: 'spark' }); } }
function pop(wx, wy, text, col) { G.pops.push({ wx, wy, text, col, life: 0 }); }
function confetti() { if (on3()) { D3.fx.confetti(110); return; } const cs = ['#36e6ff', '#ff2e88', '#ffd23f', '#7dffb0', '#ffffff']; for (let i = 0; i < 90; i++) G.conf.push({ x: Math.random() * W, y: -20 - Math.random() * H * 0.4, vx: (Math.random() - 0.5) * 120, vy: 180 + Math.random() * 260, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 10, c: cs[i % cs.length], s: 5 + Math.random() * 6 }); }

/* ---------- 한 프레임 계산 ---------- */
function update(dt) {
  const p = G.p; G.st += dt;
  if (G.state === 'pause') return;
  G.t += dt;
  if (G.fade > 0 && G.state !== 'legclear' && G.state !== 'clear') G.fade = Math.max(0, G.fade - dt * 3);
  G.shake = Math.max(0, G.shake - dt); G.flash = Math.max(0, G.flash - dt * 1.6);
  for (const a of G.parts) { a.life += dt; a.ox += a.vx * dt; a.oy += a.vy * dt; if (a.kind === 'spark') a.vy += 6 * dt; }
  G.parts = G.parts.filter(a => a.life < a.max);
  for (const f of TFX) f.life += dt; while (TFX.length && TFX[0].life > 0.5) TFX.shift();
  for (const a of G.pops) a.life += dt; G.pops = G.pops.filter(a => a.life < 0.9);
  for (const c of G.conf) { c.x += c.vx * dt; c.y += c.vy * dt; c.r += c.vr * dt; } G.conf = G.conf.filter(c => c.y < H + 30);
  if (p.land > 0) p.land -= dt; if (p.inv > 0 && p.inv < 100) p.inv -= dt; if (p.poseT > 0) { p.poseT -= dt; if (p.poseT <= 0) p.pose = ''; }
  p.idle += dt;
  if (p.hop < 1) { p.hop = Math.min(1, p.hop + dt * 1000 / RULE.hopMs); if (p.hop >= 1 && (G.state === 'play')) landed(); }
  cam.y += (camTarget() - cam.y) * Math.min(1, dt * (VIEW === 'c' ? 9 : 6));
  // 강속구 경고음
  for (let r = Math.max(0, Math.floor(cam.y)); r < Math.min(G.rows.length, Math.floor(cam.y) + L.vis + 2); r++) {
    const row = G.rows[r]; if (row.type !== 'fast') continue; const fs = fastState(row, G.t);
    if (fs.phase === 'warn' && row.cyc !== fs.cyc) { row.cyc = fs.cyc; if (G.state === 'play') sfx('warn'); }
    if (fs.phase === 'pass' && row.cyc2 !== fs.cyc) { row.cyc2 = fs.cyc; if (G.state === 'play') sfx('whoosh'); }
  }
  if (G.state === 'ready') { if (G.st > (SHOT ? 0 : 1.15)) { G.state = 'play'; G.st = 0; } }
  else if (G.state === 'play') {
    if (G.buf && p.hop >= 1) { const d = G.buf; G.buf = null; tryMove(d); }
    if (sw && p.hop >= 1 && !G.buf) {   // [D8-03] 누르고 있으면 계속 가기: 손가락을 멈추고 대고 있으면 마지막 방향(처음엔 앞)으로 이어서
      const now = performance.now(), still = now - sw.mt;
      if (still > (sw.n ? SENS.hold * 0.8 : SENS.hold) && now - sw.last > (sw.rep ? SENS.rep : 0)) { sw.last = now; sw.rep++; if (!sw.n && sw.rep === 1) fx('tap', sw.x, sw.y); tryMove(sw.dir); }
    }
    if (HOLD && !HOLD.back && p.hop >= 1 && !G.buf) { const now = performance.now(); if (now - HOLD.last > SENS.rep && now - HOLD.side > SENS.rep) { HOLD.last = now; tryMove('up'); } }
    if (G.st > 2.6 && $('#gest').classList.contains('on') && !SHOT) gestHide();
    if (G.chainT > 0) { G.chainT -= dt; if (G.chainT <= 0) G.chain = 0; }
    if (G.tut) { p.inv = 99; G.segT = RULE.segTime; } else if (!SHOT) G.segT -= dt;
    if (G.segT < 6 && G.segT > 0) { G.lowTick -= dt; if (G.lowTick <= 0) { G.lowTick = G.segT < 3 ? 0.25 : 0.5; sfx('tick'); } }
    if (G.segT <= 0) { out('time'); return; }
    if (p.inv <= 0) { const h = hitTest(); if (h) out(h); }
  } else if (G.state === 'out') {
    if (G.st > 1.25) {
      if (G.outs >= RULE.outs) gameOver();
      else { const sh = p.shield; spawn(G.cp); G.p.shield = sh; G.p.inv = 1.8; G.state = 'play'; G.segT = RULE.segTime; }
    }
  } else if (G.state === 'legclear') {
    if (G.st > 0.9) G.fade = Math.min(1, G.fade + dt * 4);
    if (G.st > 1.2) { G.leg++; buildCourse(); spawn(0); cam.y = camTarget(); enterReady(false); }
  } else if (G.state === 'clear') {
    if (G.st > 2.0) G.fade = Math.min(1, G.fade + dt * 4);
    if (G.st > 2.3) { G.inning++; G.leg = 0; G.cleanInning = true; buildCourse(); spawn(0); cam.y = camTarget(); enterReady(true); sfx('start'); }
  }
  syncHud();
}
function hitTest() {
  const p = G.p, e = p.hop, r = e < 0.5 ? p.fr : p.row, row = G.rows[r]; if (!row || !row.dir) return null;
  const px = lerp(p.fc, p.col, ease(e)) + 0.5;
  if (row.type === 'fast') { const fs = fastState(row, G.t); if (fs.phase !== 'pass') return null; const bx = fs.hx - row.dir * 0.45; return Math.abs(px - bx) < 0.62 ? 'fast' : null; }
  for (const o of row.obs) { const ox = obsX(row, o, G.t); if (px + 0.24 > ox + 0.06 && px - 0.24 < ox + o.len - 0.06) return row.type; }
  return null;
}

/* ---------- 그리기 ---------- */
function drawGround() {
  const r0 = Math.floor(cam.y) - 1, r1 = L.persp ? Math.floor(cam.y + L.far) : Math.floor(cam.y + L.by / L.cell) + 1;
  const n = L.cols + 2 * L.M;
  if (!L.persp) {
    for (let r = r0; r <= r1; r++) { const c = strip(rowAt(r), ((r % 2) + 2) % 2), y = L.by - (r + 1 - cam.y) * L.cell; g.drawImage(c, L.fx - L.M * L.cell, Math.floor(y), n * L.cell, L.cell + 1); }
    return;
  }
  const span = L.by - L.hy, wyOf = y => cam.y + L.z0 * span / (y - L.hy) - L.z0, yCut = P(0, cam.y + L.far + 1).y;
  for (let r = r1; r >= r0; r--) {
    const c = strip(rowAt(r), ((r % 2) + 2) % 2), t = c.height, yT = Math.max(P(0, r + 1).y, yCut), yB = Math.min(P(0, r).y, H + 2);
    if (yB <= yT || yT > H) continue; const h = yB - yT, k = clamp(Math.ceil(h / QUAL.slice), 1, 60);
    for (let i = 0; i < k; i++) {
      const ya = yT + h * i / k, yb = ya + h / k, va = clamp(r + 1 - wyOf(ya), 0, 1), vb = clamp(r + 1 - wyOf(yb), 0, 1);
      const s = L.S0 * ((ya + yb) / 2 - L.hy) / span, dw = n * s;
      g.drawImage(c, 0, va * t, c.width, Math.max(0.5, (vb - va) * t), L.cx - dw / 2, ya, dw, yb - ya + 0.7);
    }
  }
}
function drawBackdrop() {
  g.fillStyle = '#04071a'; g.fillRect(0, 0, W, H);
  const im = IMG.sky, yFar = P(0, cam.y + L.far + 1).y;
  if (im) { const sc = Math.max(W / im.width, (yFar + 10) / (im.height * 0.94)), dw = im.width * sc, dh = im.height * sc; g.drawImage(im, (W - dw) / 2, yFar + 10 - dh * 0.94, dw, dh); }
}
function shadow(wx, wy, wCells, a = 0.34) { const p = P(wx, wy), rx = wCells * p.s * 0.5; g.fillStyle = `rgba(0,0,10,${a})`; g.beginPath(); g.ellipse(p.x, p.y, rx, rx * 0.3, 0, 0, 6.3); g.fill(); }
function bb(img, sx, sy, sw, sh, wx, wy, hCells, o = {}) {       // 세워 그리는 그림 (발이 wx,wy)
  if (!img) return; const p = P(wx, wy), h = hCells * p.s * (o.sy || 1), w = hCells * p.s * sw / sh * (o.sx || 1), lift = (o.lift || 0) * p.s;
  g.save(); g.translate(p.x, p.y - lift); if (o.rot) { g.translate(0, -h / 2); g.rotate(o.rot); g.translate(0, h / 2); } if (o.flip) g.scale(-1, 1); if (o.alpha != null) g.globalAlpha = o.alpha;
  g.drawImage(img, sx, sy, sw, sh, -w / 2, -h, w, h); g.restore();
}
function glow(x, y, r, col, a) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col + a + ')'); gr.addColorStop(1, col + '0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
function drawWorld() {
  const p = G.p, t = G.t, list = [];
  const r0 = Math.max(0, Math.floor(cam.y) - 1), r1 = Math.min(G.rows.length - 1, L.persp ? Math.floor(cam.y + L.far) : Math.floor(cam.y + L.by / L.cell) + 1);
  const xMin = -L.M - 2, xMax = G.cols + L.M + 2;
  // 바닥 위 효과: 강속구 경고, 도착 줄 빛
  for (let r = r0; r <= r1; r++) {
    const row = G.rows[r];
    if (row.type === 'fast') {
      const fs = fastState(row, t);
      if (fs.phase !== 'idle') {
        const a = fs.phase === 'warn' ? 0.16 + 0.26 * Math.abs(Math.sin(t * 16)) : 0.2, A = P(xMin, r), B = P(xMax, r), C = P(xMax, r + 1), D = P(xMin, r + 1);
        g.fillStyle = `rgba(255,60,90,${a})`; g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.lineTo(C.x, C.y); g.lineTo(D.x, D.y); g.fill();
        if (fs.phase === 'warn') { const ex = row.dir > 0 ? 0.5 : G.cols - 0.5, q = P(ex, r + 0.5), s = q.s * (0.34 + 0.05 * Math.sin(t * 16)); g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(q.x, q.y - s); g.lineTo(q.x + s, q.y + s * 0.8); g.lineTo(q.x - s, q.y + s * 0.8); g.fill(); g.fillStyle = '#1a1300'; g.font = `900 ${Math.round(s * 1.2)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', q.x, q.y + s * 0.2); }
      }
    }
    if ((row.type === 'home' || (row.type === 'base' && !row.done))) {
      const A = P(0, r), B = P(G.cols, r), C = P(G.cols, r + 1), D = P(0, r + 1), a = 0.1 + 0.08 * Math.sin(t * 4);
      g.fillStyle = row.type === 'home' ? `rgba(255,46,136,${a + 0.04})` : `rgba(54,230,255,${a})`; g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.lineTo(C.x, C.y); g.lineTo(D.x, D.y); g.fill();
    }
  }
  // 세워 그리는 것들 모으기
  for (let r = r0; r <= r1; r++) {
    const row = G.rows[r];
    for (const it of row.items) if (!it.got) list.push({ wy: r + 0.34, f() { const bob = 0.1 + 0.06 * Math.sin(t * 4 + it.col), im = IMG[it.type], q = P(it.col + 0.5, r + 0.3); shadow(it.col + 0.5, r + 0.3, 0.4, 0.28); glow(q.x, q.y - q.s * 0.4, q.s * 0.75, it.type === 'gold' ? 'rgba(255,210,63,' : 'rgba(54,230,255,', 0.4 + 0.15 * Math.sin(t * 5)); if (im) bb(im, 0, 0, im.width, im.height, it.col + 0.5, r + 0.3, 0.58, { lift: bob }); } });
    if (!row.dir) continue;
    if (row.type === 'fast') {
      const fs = fastState(row, t); if (fs.phase !== 'pass') continue; const im = IMG.fast; if (!im) continue;
      list.push({ wy: r + 0.3, f() { const hC = 0.62, len = hC * im.width / im.height, cx = fs.hx - row.dir * len / 2, q = P(fs.hx - row.dir * 0.4, r + 0.55); glow(q.x, q.y - q.s * 0.2, q.s * 1.3, 'rgba(120,200,255,', 0.55); bb(im, 0, 0, im.width, im.height, cx, r + 0.3, hC, { flip: row.dir < 0, lift: 0.1 }); } });
      continue;
    }
    for (const o of row.obs) {
      const base = obsX(row, o, t);
      for (let k = -2; k <= 2; k++) {
        const ox = base + k * row.span, cx = ox + o.len / 2; if (cx < xMin || cx > xMax) continue;
        if (row.type === 'run') list.push({ wy: r + 0.22, f() { const im = IMG['runners' + row.team]; if (!im) return; const fw = im.width / 4, fr = Math.floor((t * row.speed * 2.6 + o.ph) % 4); shadow(cx, r + 0.2, 0.62); bb(im, fr * fw, 0, fw, im.height, cx, r + 0.2, 1.12, { flip: row.dir < 0, lift: fr % 2 ? 0.03 : 0 }); } });
        else if (row.type === 'ball') list.push({ wy: r + 0.25, f() { const im = IMG.ball; if (!im) return; shadow(cx, r + 0.24, 0.42, 0.4); bb(im, 0, 0, im.width, im.height, cx, r + 0.24, 0.44, { rot: (ox / 0.22) % 6.283, lift: 0.02 + 0.04 * Math.abs(Math.sin(ox * 2.4 + o.ph)) }); } });
        else list.push({ wy: r + 0.2, f() { const im = IMG.cart; if (!im) return; const hC = 1.14, wC = hC * im.width / im.height; shadow(cx, r + 0.18, wC * 0.95, 0.4); const fx = cx + row.dir * wC * 0.38, q = P(fx, r + 0.5); g.save(); g.globalCompositeOperation = 'lighter'; glow(q.x + row.dir * q.s * 0.7, q.y, q.s * 1.1, 'rgba(255,240,170,', 0.3); g.restore(); bb(im, 0, 0, im.width, im.height, cx, r + 0.18, hC, { flip: row.dir < 0, lift: 0.01 * Math.sin(t * 30) }); if (Math.sin(t * 9 + o.ph) > 0) { const b = P(cx - row.dir * wC * 0.2, r + 0.18); glow(b.x, b.y - b.s * 1.1, b.s * 0.4, 'rgba(255,150,40,', 0.8); } } });
      }
    }
  }
  // 주인공
  const e = ease(p.hop), px = lerp(p.fc, p.col, e) + 0.5, py = lerp(p.fr, p.row, e) + 0.2;
  list.push({ wy: py - 0.01, f() { drawPlayer(px, py, e); } });
  list.sort((a, b) => b.wy - a.wy);
  for (const s of list) s.f();
  drawParts(); drawPops();
}
function drawParts() {
  // 먼지·반짝이
  for (const a of G.parts) { const q = P(a.wx, a.wy), k = 1 - a.life / a.max, x = q.x + a.ox * q.s, y = q.y + a.oy * q.s, s = a.size * q.s * (a.kind === 'dust' ? 1 + a.life * 3 : k); g.fillStyle = a.kind === 'dust' ? a.col + (0.5 * k) + ')' : a.col; g.globalAlpha = a.kind === 'dust' ? 1 : k; g.beginPath(); g.arc(x, y, s, 0, 6.3); g.fill(); g.globalAlpha = 1; }
}
function drawPops() {   // 점수 글자
  for (const a of G.pops) { const q = P(a.wx, a.wy + a.life * 0.9), k = a.life < 0.6 ? 1 : 1 - (a.life - 0.6) / 0.3, fs = Math.max(15, Math.round(q.s * 0.36)); g.globalAlpha = k; g.font = `900 ${fs}px "BRGame","Noto Sans KR",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = 'rgba(5,8,30,.85)'; g.strokeText(a.text, clamp(q.x, 50, W - 50), q.y); g.fillStyle = a.col; g.fillText(a.text, clamp(q.x, 50, W - 50), q.y); g.globalAlpha = 1; }
}
function drawPlayer(px, py, e) {
  const p = G.p, t = G.t; let im, flip = false, hC = 1.22, o = {};
  if (G.state === 'out') {
    im = IMG.p_hit || IMG.p_front; const k = G.st; o.lift = Math.max(0, 1.6 * k - 1.9 * k * k) * 1.4; o.rot = k * 9; o.alpha = k > 1 ? Math.max(0, 1 - (k - 1) * 4) : 1;
    shadow(px, py, 0.7, 0.3); bb(im, 0, 0, im.width, im.height, px, py, hC, o); return;
  }
  if (p.pose === 'slide' && IMG.p_slide) { im = IMG.p_slide; hC = 0.78; o.lift = 0.02; }
  else if (p.pose === 'win' && IMG.p_win) { im = IMG.p_win; o.lift = 0.12 * Math.abs(Math.sin(t * 10)); }
  else if (p.face === 'up') im = IMG.p_back || IMG.p_front;
  else if (p.face === 'left' || p.face === 'right') { im = IMG.p_side || IMG.p_front; flip = p.face === 'left'; }
  else im = IMG.p_front;
  if (!im) return;
  if (!p.pose) {
    if (p.idle > 1.6 && p.hop >= 1) im = IMG.p_front || im, flip = false;
    const hop = Math.sin(Math.PI * e); o.lift = (p.hop < 1 ? hop * 0.34 : 0);
    if (p.hop < 1) { o.sy = 1 + 0.1 * hop; o.sx = 1 - 0.06 * hop; } else if (p.land > 0) { o.sy = 0.88; o.sx = 1.1; } else { o.sy = 1 + 0.02 * Math.sin(t * 5); }
  }
  if (p.inv > 0 && p.inv < 100 && Math.floor(t * 14) % 2) o.alpha = 0.35;
  o.flip = flip;
  { const q = P(px, py), a = 0.55 + 0.25 * Math.sin(t * 5); g.strokeStyle = `rgba(54,230,255,${a})`; g.lineWidth = Math.max(2, q.s * 0.045); g.beginPath(); g.ellipse(q.x, q.y, q.s * 0.44, q.s * 0.15, 0, 0, 6.3); g.stroke(); }
  shadow(px, py, 0.7 * (1 - (o.lift || 0) * 0.6), 0.36);
  if (p.shield) { const q = P(px, py); g.strokeStyle = `rgba(54,230,255,${0.6 + 0.3 * Math.sin(t * 6)})`; g.lineWidth = Math.max(2, q.s * 0.05); g.beginPath(); g.ellipse(q.x, q.y - q.s * 0.55, q.s * 0.62, q.s * 0.72, 0, 0, 6.3); g.stroke(); glow(q.x, q.y - q.s * 0.55, q.s * 0.9, 'rgba(54,230,255,', 0.22); }
  bb(im, 0, 0, im.width, im.height, px, py, hC, o);
}
function drawOverlay() {
  if (on3()) { drawFront(); return; }
  // 조명·가장자리 어둡게
  if (L.persp) {
    const yFar = P(0, cam.y + L.far + 1).y, fh = (H - yFar) * 0.22, fog = g.createLinearGradient(0, yFar - 6, 0, yFar + fh);
    fog.addColorStop(0, 'rgba(7,11,34,.92)'); fog.addColorStop(0.3, 'rgba(10,18,50,.5)'); fog.addColorStop(1, 'rgba(10,18,50,0)'); g.fillStyle = fog; g.fillRect(0, yFar - 6, W, fh + 6);
    const v = g.createLinearGradient(0, H * 0.8, 0, H); v.addColorStop(0, 'rgba(3,5,18,0)'); v.addColorStop(1, 'rgba(3,5,18,.5)'); g.fillStyle = v; g.fillRect(0, H * 0.8, W, H * 0.2);
  } else {
    const v = g.createRadialGradient(W / 2, H * 0.5, Math.min(W, H) * 0.35, W / 2, H * 0.5, Math.max(W, H) * 0.75); v.addColorStop(0, 'rgba(3,5,18,0)'); v.addColorStop(1, 'rgba(3,5,18,.55)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
    if (VIEW === 'a') {  // 위·아래 남는 자리: 관중석 느낌
      const yT = L.by - (L.rows + 1) * L.cell, yB = L.by + L.cell;
      if (yT > 0) { const gr = g.createLinearGradient(0, 0, 0, yT); gr.addColorStop(0, '#04071a'); gr.addColorStop(1, '#0a1238'); g.fillStyle = gr; g.fillRect(0, 0, W, yT + 1); }
      if (yB < H) { g.fillStyle = '#060a20'; g.fillRect(0, yB - 1, W, H - yB + 1); }
    }
  }
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const sx of [0.08, 0.92]) { const gr = g.createRadialGradient(W * sx, L.top - 30, 0, W * sx, L.top - 30, Math.max(W, H) * 0.7); gr.addColorStop(0, 'rgba(170,215,255,.20)'); gr.addColorStop(0.5, 'rgba(120,170,255,.05)'); gr.addColorStop(1, 'rgba(120,170,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  g.restore();
  drawFront();
}
function drawFront() {
  if (!on3()) for (const c of G.conf) { g.save(); g.translate(c.x, c.y); g.rotate(c.r); g.fillStyle = c.c; g.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2); g.restore(); }
  drawTouch();
  if (G.flash > 0) { g.fillStyle = G.state === 'clear' ? `rgba(255,255,255,${G.flash * 0.5})` : `rgba(255,40,70,${G.flash * 0.45})`; g.fillRect(0, 0, W, H); }
  if (G.fade > 0) { g.fillStyle = `rgba(4,7,26,${G.fade})`; g.fillRect(0, 0, W, H); }
}
function draw() {
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.imageSmoothingQuality = 'high';
  if (!G) { g.clearRect(0, 0, W, H); return; }
  if (on3()) { g.clearRect(0, 0, W, H); drawPops(); drawOverlay(); return; }
  g.fillStyle = '#04071a'; g.fillRect(0, 0, W, H);
  g.save(); if (G.shake > 0) { const m = G.shake * 16; g.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m); }
  if (L.persp) drawBackdrop();
  drawGround(); drawWorld(); g.restore(); drawOverlay();
}
let lastT = 0;
function frame(ts) {
  const raw = (ts - lastT) / 1000 || 0, dt = Math.min(0.05, raw); lastT = ts;
  if (G && G.state === 'play' && raw < 0.25 && !SHOT) { QUAL.acc += raw; if (++QUAL.n >= 80) { const avg = QUAL.acc / QUAL.n; QUAL.acc = QUAL.n = 0; if (avg > 1 / 40) { if (QUAL.dpr > 1.01) { QUAL.dpr = Math.max(1, QUAL.dpr - 0.5); layout(); } else if (QUAL.slice < 5) QUAL.slice += 1.2; } } }
  if (G && G.state !== 'over') update(dt); else if (G) { G.st += dt; for (const c of G.conf) { c.y += c.vy * dt; } }
  draw(); requestAnimationFrame(frame);
}

/* ---------- 조작 ---------- */
const KEY = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
addEventListener('keydown', e => {
  if (e.code === 'Escape' || e.code === 'KeyP') { if (G && G.state === 'pause') setPause(false); else setPause(true); return; }
  if (!$('#title').hidden && !$('#sheet').hidden) return;
  if (!$('#title').hidden && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); start(); return; }
  if (!$('#result').hidden && e.code === 'Enter') { again(); return; }
  const d = KEY[e.code] || (e.code === 'Space' ? 'up' : null); if (d) { e.preventDefault(); auInit(); tryMove(d); }
});
/* [D8-02] 터치 조작 — 버튼 없이 화면 전체로 */
// [D8-06] 터치 민감도: 순위가 공평하도록 모두 같은 값(설정에서 바꾸지 않음, 하코 12-03)
// 밀기 시작 거리(px)·한 칸 더 가는 거리·누르고 있으면 계속 가기까지 시간(ms)·계속 갈 때 간격(ms)·떼고 바로 다시 누를 때 즉시 출발 시간(ms)
const SENS = { sw: 32, step: 0.16, stepMin: 60, hold: 300, rep: 195, quick: 500 };
let sw = null, HOLD = null, SW_END = 0; const ZP = new Map(), TFX = [];
const fx = (kind, x, y, x2, y2) => { TFX.push({ kind, x, y, x2, y2, life: 0 }); if (TFX.length > 24) TFX.shift(); };
const ZONE = { side: 0.27, bot: () => Math.max(96, H * 0.15) };
function zoneDir(x, y) { if (x < W * ZONE.side) return 'left'; if (x > W * (1 - ZONE.side)) return 'right'; if (y > H - ZONE.bot()) return 'down'; return 'up'; }
const ctlNow = e => (e.pointerType === 'mouse' || !TOUCH) ? 'swipe' : CTL;
const playing = () => G && G.state === 'play';
cv.addEventListener('pointerdown', e => {
  auInit(); if (!G || (G.state !== 'play' && G.state !== 'ready')) return;
  const m = ctlNow(e); if (PADS[m]) return;
  try { cv.setPointerCapture(e.pointerId); } catch (er) {}
  if (m === 'zone') {
    const d = zoneDir(e.clientX, e.clientY); fx('zone', e.clientX, e.clientY, d); fx('tap', e.clientX, e.clientY); if (playing()) tryMove(d);
    const z = { d, rep: 0 }; z.rep = setTimeout(() => { z.rep = setInterval(() => { if (playing()) tryMove(d); }, SENS.rep); }, SENS.hold); ZP.set(e.pointerId, z); return;
  }
  if (m === 'hold') { HOLD = { id: e.pointerId, x: e.clientX, y: e.clientY, ax: e.clientX, ay: e.clientY, last: 0, side: 0, back: false }; fx('tap', e.clientX, e.clientY); return; }
  sw = { x: e.clientX, y: e.clientY, ax: e.clientX, ay: e.clientY, id: e.pointerId, axis: null, n: 0, t: performance.now(), mt: performance.now(), dir: 'up', rep: 0, last: 0, quick: performance.now() - SW_END < SENS.quick };
  if (sw.quick && playing()) { sw.rep = 1; sw.last = performance.now(); fx('tap', sw.x, sw.y); tryMove('up'); }   // [D8-04] 달리다 떼고 바로 다시 누르면 기다리지 않고 출발
});
cv.addEventListener('pointermove', e => {
  if (HOLD && e.pointerId === HOLD.id) {
    HOLD.x = e.clientX; HOLD.y = e.clientY; const dx = e.clientX - HOLD.ax, dy = e.clientY - HOLD.ay, step = Math.max(SENS.stepMin * 0.75, Math.min(W, 700) * SENS.step * 0.75);
    if (Math.abs(dx) > step && Math.abs(dx) > Math.abs(dy)) { const d = dx > 0 ? 'right' : 'left'; fx('swipe', HOLD.ax, HOLD.ay, e.clientX, e.clientY); HOLD.ax += Math.sign(dx) * step; HOLD.ay = e.clientY; HOLD.side = performance.now(); if (playing()) tryMove(d); }
    else if (dy > 60 && Math.abs(dy) > Math.abs(dx) * 1.4 && !HOLD.back) { HOLD.back = true; fx('swipe', HOLD.ax, HOLD.ay, e.clientX, e.clientY); if (playing()) tryMove('down'); }
    else if (HOLD.back && dy < 20) { HOLD.back = false; HOLD.ay = e.clientY; }
    return;
  }
  if (!sw || e.pointerId !== sw.id) return;
  if (Math.hypot(e.clientX - (sw.lx ?? sw.x), e.clientY - (sw.ly ?? sw.y)) > 6) { sw.mt = performance.now(); sw.lx = e.clientX; sw.ly = e.clientY; }   // 손가락이 움직이는 중이면 「가만히 누르기」로 보지 않음
  const dx = e.clientX - sw.ax, dy = e.clientY - sw.ay;
  if (!sw.axis) {
    if (Math.hypot(dx, dy) < SENS.sw) return;
    sw.axis = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
  } else if ((sw.axis === 'h' ? Math.abs(dx) : Math.abs(dy)) < Math.max(SENS.stepMin, Math.min(W, 700) * SENS.step)) return;   // 계속 밀면 한 칸 더
  const d = sw.axis === 'h' ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  fx('swipe', sw.ax, sw.ay, e.clientX, e.clientY); sw.ax = e.clientX; sw.ay = e.clientY; sw.n++; sw.dir = d; sw.mt = sw.last = performance.now(); if (playing()) tryMove(d);
});
const ptrEnd = e => {
  const z = ZP.get(e.pointerId); if (z) { clearTimeout(z.rep); clearInterval(z.rep); ZP.delete(e.pointerId); }
  if (HOLD && e.pointerId === HOLD.id) { HOLD = null; return; }
  if (!sw || e.pointerId !== sw.id) return;
  if (sw.rep) SW_END = performance.now();
  if (!sw.n && !sw.rep && e.type === 'pointerup' && performance.now() - sw.t < 450) { fx('tap', sw.x, sw.y); if (playing()) tryMove('up'); }
  sw = null;
};
cv.addEventListener('pointerup', ptrEnd); cv.addEventListener('pointercancel', ptrEnd);
function drawTouch() {
  if (!G) return;
  const live = G.state === 'play' || G.state === 'ready' || SHOT;
  g.save();
  if (TOUCH && CTL === 'zone' && live) {      // 칸 터치: 화면 가장자리에 옅은 안내
    const zs = W * ZONE.side, zb = ZONE.bot(), hit = d => TFX.some(f => f.kind === 'zone' && f.x2 === d && f.life < 0.22) ? 1 : 0;
    const band = (x, y, w, h, gx0, gy0, gx1, gy1, on) => { const gr = g.createLinearGradient(gx0, gy0, gx1, gy1); gr.addColorStop(0, `rgba(54,230,255,${0.16 + on * 0.22})`); gr.addColorStop(1, 'rgba(54,230,255,0)'); g.fillStyle = gr; g.fillRect(x, y, w, h); };
    band(0, L.top, zs, H - L.top - zb, 0, 0, zs, 0, hit('left')); band(W - zs, L.top, zs, H - L.top - zb, W, 0, W - zs, 0, hit('right')); band(0, H - zb, W, zb, 0, H, 0, H - zb, hit('down'));
    g.strokeStyle = 'rgba(54,230,255,.35)'; g.setLineDash([6, 8]); g.lineWidth = 1.5; g.beginPath(); g.moveTo(zs, L.top + 20); g.lineTo(zs, H - zb); g.moveTo(W - zs, L.top + 20); g.lineTo(W - zs, H - zb); g.moveTo(16, H - zb); g.lineTo(W - 16, H - zb); g.stroke(); g.setLineDash([]);
    const chev = (x, y, d, a) => { g.save(); g.translate(x, y); g.rotate({ left: Math.PI, right: 0, down: Math.PI / 2, up: -Math.PI / 2 }[d]); g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = 5; g.lineCap = g.lineJoin = 'round'; for (const o of [-9, 7]) { g.beginPath(); g.moveTo(o - 7, -13); g.lineTo(o + 6, 0); g.lineTo(o - 7, 13); g.stroke(); } g.restore(); };
    const my = L.top + (H - L.top - zb) * 0.62; chev(zs * 0.42, my, 'left', 0.55 + hit('left') * 0.4); chev(W - zs * 0.42, my, 'right', 0.55 + hit('right') * 0.4); chev(W / 2, H - zb * 0.5, 'down', 0.55 + hit('down') * 0.4);
  }
  if (HOLD) {                                // 꾹 달리기: 손가락 자리에 달리는 표시
    const k = (performance.now() / 380) % 1; g.strokeStyle = `rgba(255,46,136,${0.9 - k * 0.8})`; g.lineWidth = 4; g.beginPath(); g.arc(HOLD.x, HOLD.y, 34 + k * 26, 0, 7); g.stroke();
    g.fillStyle = 'rgba(255,46,136,.28)'; g.beginPath(); g.arc(HOLD.x, HOLD.y, 30, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.font = '900 13px "Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.fillText(HOLD.back ? '뒤로' : '달리는 중', HOLD.x, HOLD.y - 48);
  }
  for (const f of TFX) {
    const k = clamp(f.life / 0.42, 0, 1);
    if (f.kind === 'tap') { g.strokeStyle = `rgba(54,230,255,${1 - k})`; g.lineWidth = 4 * (1 - k) + 1; g.beginPath(); g.arc(f.x, f.y, 14 + k * 46, 0, 7); g.stroke(); }
    else if (f.kind === 'swipe') {
      const a = 1 - k, ang = Math.atan2(f.y2 - f.y, f.x2 - f.x), gr = g.createLinearGradient(f.x, f.y, f.x2, f.y2);
      gr.addColorStop(0, 'rgba(255,46,136,0)'); gr.addColorStop(1, `rgba(255,46,136,${a})`); g.strokeStyle = gr; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(f.x, f.y); g.lineTo(f.x2, f.y2); g.stroke();
      g.save(); g.translate(f.x2, f.y2); g.rotate(ang); g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.moveTo(16, 0); g.lineTo(-6, -13); g.lineTo(-6, 13); g.closePath(); g.fill(); g.restore();
    }
  }
  g.restore();
}
/* 처음 안내 (조작 그림) */
let GEST_ON = false;
const ICO = {
  tap: '<svg viewBox="0 0 64 64"><circle cx="32" cy="34" r="8" fill="#36e6ff"/><circle cx="32" cy="34" r="16" fill="none" stroke="#36e6ff" stroke-width="3" opacity=".7"/><circle cx="32" cy="34" r="25" fill="none" stroke="#36e6ff" stroke-width="2" opacity=".35"/><path d="M32 4l7 9h-14z" fill="#fff"/></svg>',
  lr: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="8" fill="#ff2e88"/><path d="M6 32h52M6 32l9-8M6 32l9 8M58 32l-9-8M58 32l-9 8" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/></svg>',
  dn: '<svg viewBox="0 0 64 64"><circle cx="32" cy="18" r="8" fill="#ff2e88"/><path d="M32 22v34M32 56l-9-9M32 56l9-9" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/></svg>',
  zone: '<svg viewBox="0 0 64 64"><rect x="12" y="4" width="40" height="56" rx="7" fill="#0b1236" stroke="#fff" stroke-width="2.5"/><rect x="14" y="8" width="10" height="38" fill="#36e6ff" opacity=".45"/><rect x="40" y="8" width="10" height="38" fill="#36e6ff" opacity=".45"/><rect x="14" y="46" width="36" height="11" fill="#36e6ff" opacity=".3"/><path d="M32 36V18M32 18l-6 6M32 18l6 6" stroke="#ffd23f" stroke-width="3.5" stroke-linecap="round" fill="none"/></svg>',
  hold: '<svg viewBox="0 0 64 64"><circle cx="32" cy="44" r="10" fill="#ff2e88"/><circle cx="32" cy="44" r="17" fill="none" stroke="#ff2e88" stroke-width="3" opacity=".6"/><path d="M22 22l10-10 10 10M22 32l10-10 10 10" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>',
  up: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="10" fill="#fff" opacity=".25"/><path d="M14 42l18 18 18-18M32 60V36" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" transform="rotate(180 32 40)"/></svg>',
};
function gestShow() {
  const el = $('#gest'); if (!el) return;
  if (!TOUCH || PADS[CTL] || (G && G.tut)) { el.classList.remove('on'); GEST_ON = false; return; }
  const it = (i, b, t) => `<div class="gi"><i>${ICO[i]}</i><b>${b}</b><small>${t}</small></div>`;
  el.innerHTML = '<div class="gw">' + (CTL === 'zone'
    ? it('zone', '가운데 톡', '앞으로') + it('lr', '양쪽 끝 톡', '옆으로') + it('dn', '맨 아래 톡', '뒤로')
    : CTL === 'hold' ? it('hold', '꾹 누르기', '계속 달려요') + it('lr', '누른 채 끌기', '옆으로') + it('tap', '손 떼기', '멈춰요')
    : it('tap', '톡 (꾹 누르면 계속)', '앞으로') + it('lr', '좌우로 밀기', '옆으로 (밀고 멈춰 있으면 계속)') + it('dn', '아래로 밀기', '뒤로')) + '</div>';
  el.classList.add('on'); GEST_ON = true;
}
function gestHide() { const el = $('#gest'); if (el && !SHOT) { el.classList.remove('on'); GEST_ON = false; } }
for (const b of document.querySelectorAll('#pad button')) {
  let rep = 0; const stop = () => { clearTimeout(rep); clearInterval(rep); rep = 0; b.classList.remove('on'); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); auInit(); b.classList.add('on'); tryMove(b.dataset.d); clearTimeout(rep); rep = setTimeout(() => { rep = setInterval(() => tryMove(b.dataset.d), 135); }, 260); });
  b.addEventListener('pointerup', stop); b.addEventListener('pointerleave', stop); b.addEventListener('pointercancel', stop);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) setPause(true); else if (G && G.state !== 'over') keepAwake(true); });
addEventListener('resize', () => { layout(); });
addEventListener('contextmenu', e => e.preventDefault());

/* ---------- 창·버튼 ---------- */
let wake = null;
async function keepAwake(on) { try { if (on && navigator.wakeLock && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } else if (!on && wake) { await wake.release(); wake = null; } } catch (e) {} }
function goFull() { if (!TOUCH || SHOT) return; const el = document.documentElement; try { if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); } catch (e) {} }
let READY = false;
function start() {
  if (!READY) return;
  auInit(); sfx('ui');
  if (!LS.get('tut', false)) { goFull(); newGame(true); return; }   // [D8-05] 처음이면 조작 연습부터
  goFull(); newGame();
}
// 뒤로 가기: 게임 중이면 나가지 않고 잠깐 멈춤 → 한 번 더 누르면 타이틀
addEventListener('popstate', () => {
  if (!G) return;
  if (!$('#sheet').hidden) { $('#sheet').hidden = true; history.pushState({ g: 1 }, ''); return; }
  if (G.state === 'play' || G.state === 'ready') { setPause(true); history.pushState({ g: 1 }, ''); return; }
  toTitle();
});
function again() { if (!READY) return; saveRank(); auInit(); newGame(); }
function sheet(html, onClose, label, extra) { $('#sheetBox').innerHTML = html + (extra || '') + `<button class="btn-main" id="shClose">${label || '닫기'}</button>`; $('#sheet').hidden = false; $('#shClose').onclick = () => { $('#sheet').hidden = true; if (onClose) onClose(); }; }
function showHow(onClose, label) {
  const A = CFG.art, S = CFG.sprites;
  sheet(`<h2>하는 법</h2><div class="how">
    <img src="${S.side}" alt=""><div><b>${CFG.team.mascot}를 홈까지!</b><span>1루 → 2루 → 3루 → 홈. 베이스에 닿으면 SAFE, 거기서 다시 시작해요.</span></div>
    <img src="${A.cart}" alt=""><div><b>주자·공·정비차를 피해요</b><span>부딪히면 OUT! 쓰리 아웃이면 경기가 끝나요. 빨갛게 깜빡이는 줄은 강속구가 지나가요.</span></div>
    <img src="${A.gold}" alt=""><div><b>황금공 +300</b><span>쉬지 않고 앞으로 가면 「연속 진루」로 점수가 커져요.</span></div>
    <img src="${A.glove}" alt=""><div><b>글러브 보호막</b><span>한 번 부딪혀도 막아 줘요.</span></div></div>
    <p>${!TOUCH ? '조작: 방향키(또는 W A S D). 마우스로 클릭 = 앞으로, 끌기 = 옆·뒤. P 는 잠깐 멈춤.' : CTL === 'zone' ? '조작: 화면 가운데 톡 = 앞으로, 양쪽 끝 톡 = 옆으로, 맨 아래 띠 톡 = 뒤로.' : CTL === 'hold' ? '조작: 화면을 꾹 누르고 있으면 계속 달려요. 누른 채 좌우로 끌면 옆으로, 떼면 멈춰요.' : PADS[CTL] ? '조작: 화면 아래 버튼으로 움직여요.' : '조작: 화면 아무 데나 톡 = 앞으로, 좌우로 밀기 = 옆으로, 아래로 밀기 = 뒤로. 손을 떼지 않고 누르고 있으면 그 방향으로 계속 가요.'} 설정에서 바꿀 수 있어요.</p>`, typeof onClose === 'function' ? onClose : null, label, tutBtn());
  tutBind();
}
/* [D8-05] 조작 연습: 장애물에 부딪혀도 괜찮고 시간도 안 가요. 한 단계씩 직접 해 보면 다음으로 */
function tutSteps() {
  const k = !TOUCH ? 'key' : CTL;
  const T = {
    swipe: [['up', '화면을 톡!', '아무 데나 한 번 톡 치면 앞으로 한 칸 가요'], ['right', '오른쪽으로 쓱 밀기', '손가락을 오른쪽으로 밀면 옆으로 가요'], ['left', '왼쪽으로 쓱 밀기', '이번엔 왼쪽으로 밀어 보세요'], ['down', '아래로 쓱 밀기', '아래로 밀면 한 칸 뒤로 물러나요'], ['run', '꾹 누르고 있기', '손을 떼지 말고 누르고 있으면 계속 달려요. 떼면 멈춰요']],
    zone: [['up', '가운데를 톡!', '화면 가운데를 누르면 앞으로 가요'], ['right', '오른쪽 끝을 톡', '오른쪽 파란 띠를 누르면 옆으로 가요'], ['left', '왼쪽 끝을 톡', '왼쪽 파란 띠를 눌러 보세요'], ['down', '맨 아래 띠를 톡', '맨 아래를 누르면 뒤로 가요'], ['run', '가운데를 꾹', '누르고 있으면 계속 가요']],
    hold: [['run', '꾹 누르고 있기', '누르는 동안 계속 달려요. 떼면 멈춰요'], ['right', '누른 채 오른쪽으로 끌기', '손을 떼지 말고 오른쪽으로 끌어 보세요'], ['left', '누른 채 왼쪽으로 끌기', '이번엔 왼쪽으로 끌어 보세요'], ['down', '누른 채 아래로 끌기', '아래로 끌면 뒤로 가요']],
    split: [['up', '▲ 버튼', '오른쪽 아래 ▲를 누르면 앞으로 가요'], ['right', '▶ 버튼', '왼쪽 아래 ▶를 누르면 옆으로 가요'], ['left', '◀ 버튼', '◀를 눌러 보세요'], ['run', '▲ 꾹 누르기', '누르고 있으면 계속 가요']],
    key: [['up', '↑ 키', '위 방향키(또는 W)를 누르면 앞으로 가요'], ['right', '→ 키', '오른쪽 방향키로 옆으로'], ['left', '← 키', '왼쪽 방향키로 옆으로'], ['down', '↓ 키', '아래 방향키로 뒤로'], ['run', '↑ 키 꾹 누르기', '누르고 있으면 계속 가요']],
  };
  return T[k] || T.split;
}
function tutShow() {
  const el = $('#tut'); if (!el) return;
  if (!G || !G.tut) { el.hidden = true; return; }
  const S = tutSteps(), t = G.tut;
  if (t.step >= S.length) {
    el.innerHTML = `<div class="tw done"><small>연습 끝!</small><b>잘했어요 👍</b><span>이제 진짜 경기예요. 주자와 공을 피해서 홈까지!</span></div>`; el.hidden = false; return;
  }
  const [, title, sub] = S[t.step];
  el.innerHTML = `<div class="tw"><small>조작 연습 ${t.step + 1} / ${S.length}</small><b>${title}</b><span>${sub}</span><div class="dots">${S.map((_, i) => `<i class="${i < t.step ? 'ok' : i === t.step ? 'now' : ''}"></i>`).join('')}</div><button id="tutSkip">건너뛰기 ›</button></div>`;
  el.hidden = false; $('#tutSkip').onclick = e => { e.stopPropagation(); tutEnd(true); };
}
function tutMove(dir) {
  const S = tutSteps(), t = G.tut; if (!t || t.step >= S.length || t.wait) return;
  const need = S[t.step][0], now = performance.now();
  if (dir === 'up') { t.ups.push(now); t.ups = t.ups.filter(x => now - x < 1300); }
  const ok = need === 'run' ? (dir === 'up' && t.ups.length >= 4) : dir === need;
  if (!ok) return;
  t.wait = 1; sfx('item'); pop(G.p.col + 0.5, G.p.row + 1.2, 'GOOD!', CFG.colors.yellow); $('#tut').classList.add('ok');
  setTimeout(() => { if (!G || G.tut !== t) return; t.wait = 0; t.step++; t.ups = []; $('#tut').classList.remove('ok'); tutShow(); if (t.step >= S.length) setTimeout(() => { if (G && G.tut === t) tutEnd(false); }, 1500); }, 550);
}
const tutBtn = () => (!G && READY) ? '<button class="btn-sub" id="shTut">🎯 조작 연습 다시 하기</button>' : '';
function tutBind() { const b = $('#shTut'); if (b) b.onclick = () => { $('#sheet').hidden = true; auInit(); goFull(); newGame(true); }; }
function tutEnd(skip) {
  LS.set('tut', true); $('#tut').hidden = true;
  if (!G || !G.tut) return; G.tut = null; newGame();
}
function showRank() {
  const rk = LS.get('rank', []), me = G && G.myStamp;
  sheet(`<h2>🏆 이 기기 순위</h2><table class="rank">${rk.length ? rk.map((r, i) => `<tr class="${me && r.d === me.d ? 'me' : ''}"><td>${i + 1}</td><td>${String(r.n).replace(/[<>&]/g, '')}</td><td>${Number(r.s).toLocaleString('en-US')}</td><td>${r.i}회</td></tr>`).join('') : '<tr class="empty"><td colspan="4">아직 기록이 없어요. 첫 기록의 주인공이 되어 보세요!</td></tr>'}</table><p style="font-size:13px;color:#a9b3d9">기록은 이 휴대폰·컴퓨터 안에만 저장돼요.</p>`);
}
function showSet() {
  const seg = (id, opts, cur) => `<div class="seg" id="${id}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(v) === String(cur) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  sheet(`<h2>⚙ 설정</h2>
    <h3>효과음</h3>${seg('sSnd', [[1, '켜기'], [0, '끄기']], AU.sfxOn ? 1 : 0)}
    <h3>배경 음악</h3>${seg('sBgm', [[1, '켜기'], [0, '끄기']], AU.bgmOn ? 1 : 0)}
    ${TOUCH ? `<h3>조작 방식</h3>${seg('sCtl', [['swipe', '톡·밀기'], ['zone', '칸 터치'], ['hold', '꾹 달리기'], ['split', '버튼']], CTL === 'dpad' ? 'split' : CTL)}<h3>부딪힐 때 진동</h3>${seg('sVib', [[1, '켜기'], [0, '끄기']], LS.get('vib', true) ? 1 : 0)}` : ''}`, null, null, tutBtn());
  tutBind();
  const bind = (id, fn) => { const el = $('#' + id); if (!el) return; el.onclick = e => { const b = e.target.closest('button'); if (!b) return; [...el.children].forEach(c => c.classList.toggle('on', c === b)); fn(b.dataset.v); auInit(); sfx('ui'); }; };
  bind('sSnd', v => { AU.sfxOn = v === '1'; LS.set('snd', AU.sfxOn); syncSnd(); });
  bind('sBgm', v => { AU.bgmOn = v === '1'; LS.set('bgm', AU.bgmOn); syncSnd(); });
  bind('sCtl', v => { CTL = v; LS.set('ctl2', v); layout(); if (G) showHint(); });
  bind('sVib', v => LS.set('vib', v === '1'));
}
function syncSnd() { const on = AU.sfxOn || AU.bgmOn; $('#tSnd').textContent = on ? '🔊' : '🔇'; $('#bPSnd').textContent = on ? '🔊 소리 켜짐' : '🔇 소리 꺼짐'; }
function toggleSnd() { const on = !(AU.sfxOn || AU.bgmOn); AU.sfxOn = AU.bgmOn = on; LS.set('snd', on); LS.set('bgm', on); syncSnd(); if (on) { auInit(); sfx('ui'); } }
$('#bStart').onclick = start; $('#bHow').onclick = () => showHow(() => {}, '닫기'); $('#bRank').onclick = () => window.DYRank ? DYRank.open() : showRank(); $('#bSet').onclick = showSet; $('#tSnd').onclick = toggleSnd;
$('#bPause').onclick = () => setPause(true); $('#bResume').onclick = () => setPause(false);
$('#bRetry').onclick = () => { $('#pause').hidden = true; newGame(); }; $('#bQuit').onclick = toTitle; $('#bPSnd').onclick = toggleSnd;
$('#bAgain').onclick = again; $('#bRsHome').onclick = toTitle; $('#bRsRank').onclick = () => { saveRank(); if (window.DYRank) DYRank.open(); else showRank(); };
if (window.DYRank) { DYRank.setup({ game: 'crossing', unit: '점' }); DYRank.importLocal('main', LS.get('rank', [])); }   // [D16-01]
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789♥★';
for (const w of document.querySelectorAll('.ini > div')) { const b = w.querySelector('b'); w.onclick = e => { const btn = e.target.closest('button'); if (!btn) return; const i = ABC.indexOf(b.textContent), d = btn.dataset.s === '-' ? -1 : 1; b.textContent = ABC[(i + d + ABC.length) % ABC.length]; sfx('ui'); }; }

/* ---------- 시작 ---------- */
function initTitle() {
  document.title = CFG.title.ko + ' · ' + CFG.team.name + ' 게임';
  $('#tKo').textContent = CFG.title.ko; $('#tEn').textContent = CFG.title.en; $('#tSub').textContent = CFG.title.sub;
  $('#tBack').href = CFG.backUrl; $('#tHi').textContent = LS.get('best', 0).toLocaleString('en-US');
  $('#tStartHint').textContent = TOUCH ? 'TOUCH START' : 'PRESS ENTER';
  const setBg = () => { $('.t-bg').style.backgroundImage = `url(${innerWidth > innerHeight ? CFG.photos.titleW : CFG.photos.titleT})`; }; setBg(); addEventListener('resize', setBg);
  syncSnd();
}
initTitle(); layout();
window.__crossing = { get G() { return G; }, get L() { return L; }, tryMove, start: s => { newGame(); if (s) { G.seed = s; buildCourse(); } }, update, draw, v3: { cam, rowAt, strip, obsX, fastState, P, ease, get W() { return W; }, get H() { return H; }, set P3(f) { P3D = f; } } };
window.D3NO = VIEW !== 'c';
$('#bStart').classList.add('wait'); $('#bStart span').textContent = '불러오는 중…';
loadAll().then(() => {
  READY = true; $('#bStart').classList.remove('wait'); $('#bStart span').textContent = '▶ 게임 시작';
  requestAnimationFrame(frame);
  if (SHOT) {   // 시안 캡처용 장면
    newGame(); G.fade = 0; G.state = 'play'; $('#big').innerHTML = '';
    const row = parseInt(QS.get('row') || '3', 10); G.p.row = G.p.fr = row; G.maxRow = row; G.p.inv = 999; G.p.face = QS.get('face') || 'up'; G.p.col = G.p.fc = parseInt(QS.get('col') || G.p.col, 10);
    G.score = parseInt(QS.get('score') || '1280', 10); G.outs = parseInt(QS.get('outs') || '1', 10); G.chain = parseInt(QS.get('chain') || '7', 10); G.chainT = 999; G.segT = 21; G.t = parseFloat(QS.get('t') || '3');
    if (QS.get('shield')) G.p.shield = true; cam.y = camTarget(); syncHud(true); window.__G = G;
    if (QS.get('guide') !== '1') $('#gest').classList.remove('on');
    const demo = QS.get('demo');   // 시안 캡처: 손가락 자국 보여 주기
    if (demo) { G.t0 = G.t; const DX = W * 0.5, DY = H * 0.62; const keep = () => { for (const f of TFX) f.life = 0.12; requestAnimationFrame(keep); };
      if (demo === 'swipe') { fx('swipe', DX - W * 0.05, DY, DX + W * 0.27, DY + 6); fx('tap', W * 0.34, H * 0.42); }
      if (demo === 'zone') { fx('zone', W * 0.9, H * 0.6, 'right'); fx('tap', W * 0.9, H * 0.6); }
      if (demo === 'hold') { HOLD = { id: -1, x: W * 0.62, y: H * 0.74, ax: W * 0.62, ay: H * 0.74, last: 1e12, side: 1e12, back: false }; fx('swipe', W * 0.42, H * 0.745, W * 0.6, H * 0.74); }
      keep(); }
  }
});
})();
