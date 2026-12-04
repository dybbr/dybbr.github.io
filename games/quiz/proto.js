// [D25-01] 스피드 계산 타석 시안 시제품
//   ?v=a 세 개 중 고르기 · ?v=b 맞다 틀리다(스윙 · 참기) · ?v=c 숫자판 직접 입력 · ?v=d 이닝마다 방식 섞기
//   실사 그림은 다른 게임 것을 그대로 불러 씀 (고치지 않음): 홈런 더비 투수 · 타자 연속 그림, 구장 사진, 야구공 · 배트
//   시험용: ?seed=N 같은 문제 · ?demo=play|title|result 차려 놓은 장면 · window.__q (자동 플레이)
(() => {
'use strict';
const QD = window.QUIZ_DATA, QS = new URLSearchParams(location.search);
const VAR = ['a', 'b', 'c', 'd'].includes(QS.get('v')) ? QS.get('v') : 'a';
const DEMO = QS.get('demo') || '';
if (QS.get('seed') || DEMO) QD.setSeed(+QS.get('seed') || 7);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
const smooth = k => k * k * (3 - 2 * k), easeOut = k => 1 - Math.pow(1 - k, 2.2), easeIn = k => k * k;
const rnd = (a, b) => a + Math.random() * (b - a);
const fmtN = n => Number(n).toLocaleString('ko-KR');

// ---------- 방식 · 시안 ----------
const FMT = {
  pick: { ko: '세 개 중 고르기', short: '고르기', scene: 'arena', base: 5600, min: 2700, step: 330, hint: '정답 공을 <b>톡!</b> 빠를수록 큰 타구' },
  ox:   { ko: '맞다 틀리다', short: '스윙 · 참기', scene: 'crowd', base: 4700, min: 2300, step: 280, fp: true, hint: '<b>맞으면</b> 스윙 · <b>틀리면</b> 참기' },
  pad:  { ko: '숫자판', short: '숫자판', scene: 'sunset', base: 7600, min: 4000, step: 400, hint: '답을 눌러요 · 칸이 차면 <b>바로 스윙</b>' }
};
const EXTRA = { gugu: 0, calc: 800, base: 1900 };          // 읽는 시간 (종류마다 모두 같음)
const PLAN = { a: ['pick', 'pick', 'pick'], b: ['ox', 'ox', 'ox'], c: ['pad', 'pad', 'pad'], d: ['pick', 'ox', 'pad'] }[VAR];
const INFO = {
  a: { tag: '시안 A · 세 개 중 고르기', sub: '정답 공을 골라 쳐라!', how: ['투수가 던지면 <b>전광판에 문제</b>가 떠요', '아래 공 3개 중 <b>정답</b>을 톡', '<b>빨리</b> 맞힐수록 안타 → 2루타 → 홈런'] },
  b: { tag: '시안 B · 맞다 틀리다', sub: '맞으면 스윙! 틀리면 참기!', how: ['전광판 문장이 <b>맞으면 스윙</b>', '<b>틀리면 참기</b> · 볼 4개면 걸어 나가요', '<b>빨리</b> 고를수록 큰 타구'] },
  c: { tag: '시안 C · 숫자판', sub: '답을 직접 눌러 쳐라!', how: ['전광판 문제의 <b>답을 숫자판으로</b> 톡톡', '칸이 다 차면 <b>바로 스윙</b> · 지우기도 돼요', '<b>빨리</b> 맞힐수록 큰 타구'] },
  d: { tag: '시안 D · 이닝마다 섞기', sub: '이닝마다 방식이 바뀌어요', how: ['<b>1회</b> 세 개 중 고르기', '<b>2회</b> 맞으면 스윙, 틀리면 참기', '<b>3회</b> 숫자판으로 직접 입력'] }
}[VAR];
const TIER = [null, { ko: '안타!', pts: 100, cls: 'h1' }, { ko: '2루타!', pts: 200, cls: 'h2' }, { ko: '3루타!', pts: 300, cls: 'h3' }, { ko: '홈런!', pts: 500, cls: 'hr' }];
const WIND = 950, FF = 190, INNINGS = 3, MAXBAT = 9;

// ---------- 그림 ----------
const A_H = '../homerun/assets/', A_C = '../catch/assets/', A_B = '../brick/assets/';
// 사진 위 자리 (가로 · 세로 비율 0~1): plate 홈, mound 투수판, wall 담장 높이, pit 투수 크기, zoom 확대
const SCN = {
  arena: { w: { src: A_H + 'arena_w.webp', plate: [.499, .905], mound: [.5, .692], wall: .645, pit: .56, zoom: 1.1 }, t: { src: A_H + 'arena_t.webp', plate: [.5, .878], mound: [.5, .74], wall: .672, pit: .66, zoom: 1.45 } },
  crowd: { w: { src: A_C + 'b-bg-w.jpg', plate: [.5, .86], mound: [.5, .462], wall: .4, pit: .3 }, t: { src: A_C + 'b-bg-t.jpg', plate: [.5, .86], mound: [.5, .412], wall: .345, pit: .27 } },
  sunset: { w: { src: A_B + 'bg-sunset.jpg', plate: [.5, .945], mound: [.5, .806], wall: .748, pit: .6, win: .58 }, t: { src: A_B + 'bg-sunset.jpg', plate: [.5, .945], mound: [.5, .806], wall: .748, pit: .62, zoom: 1.25 } }
};
// 투수 던지는 동작 (홈런 더비 pv_over.webp 연속 그림): [영상 프레임, x, y, 너비, 높이, 발 기준 x, y] · 몸 높이 220px
const PV = { rel: 84, M: [[0,0,0,69,220,-34.1,-220.0],[18,71,0,69,218,-33.3,-220.0],[20,142,0,69,217,-32.4,-220.0],[22,213,0,69,217,-30.7,-220.0],[24,284,0,72,217,-30.7,-220.0],[26,358,0,75,215,-30.7,-220.0],[28,435,0,76,214,-31.6,-220.0],[30,513,0,83,215,-39.3,-220.0],[32,598,0,84,214,-42.7,-219.1],[34,684,0,86,214,-50.4,-218.3],[36,772,0,88,216,-57.3,-218.3],[38,862,0,87,214,-59.0,-218.3],[40,951,0,71,214,-55.6,-217.4],[42,1024,0,64,214,-57.3,-218.3],[44,1090,0,75,214,-68.4,-218.3],[46,1167,0,85,214,-78.7,-218.3],[48,1254,0,93,214,-87.3,-218.3],[50,1349,0,90,212,-84.7,-217.4],[52,1441,0,78,212,-72.7,-218.3],[54,1521,0,73,212,-67.6,-218.3],[56,1596,0,73,210,-66.7,-216.6],[58,1671,0,71,208,-65.0,-214.0],[60,1744,0,81,204,-74.4,-209.7],[62,1827,0,97,199,-90.7,-204.6],[64,1926,0,110,192,-102.7,-196.0],[66,0,222,112,187,-103.6,-190.8],[68,114,222,114,186,-103.6,-187.4],[70,230,222,125,195,-111.3,-185.7],[72,357,222,119,199,-104.5,-184.0],[74,478,222,100,209,-83.0,-185.7],[76,580,222,66,211,-55.6,-188.3],[78,648,222,84,216,-53.0,-189.1],[80,734,222,101,216,-67.6,-184.0],[82,837,222,87,250,-55.6,-218.3],[84,926,222,100,199,-61.6,-166.8],[86,1028,222,113,196,-68.4,-163.4],[88,1143,222,137,191,-87.3,-159.1],[90,1282,222,162,190,-107.9,-157.4],[92,1446,222,188,190,-131.0,-158.2],[94,1636,222,200,196,-142.2,-164.2],[96,1838,222,203,202,-147.3,-170.3],[98,0,474,198,208,-143.9,-176.3],[100,200,474,176,214,-123.3,-182.3],[102,378,474,143,220,-92.5,-187.4],[104,523,474,97,221,-48.7,-190.8],[106,622,474,104,226,-48.7,-194.3],[108,728,474,123,230,-47.9,-197.7],[110,853,474,129,233,-47.9,-201.1],[112,984,474,120,235,-47.0,-202.8],[114,1106,474,107,237,-46.1,-204.6],[116,1215,474,93,238,-45.3,-205.4]] };
PV.ri = PV.M.findIndex(m => m[0] >= PV.rel);
// 타자 스윙 (홈런 더비 swing.webp 연속 그림) · 몸 높이 480px
const SW_META = [[0,0,0,270,560,-124.4,-560.9],[38,272,0,318,588,-110.2,-589.3],[40,592,0,306,597,-88.9,-598.2],[42,900,0,279,603,-60.4,-603.6],[44,1181,0,256,608,-37.3,-608.9],[46,1439,0,254,610,-35.6,-610.7],[48,1695,0,254,608,-35.6,-608.9],[50,0,612,256,604,-37.3,-605.3],[52,258,612,258,599,-37.3,-600.0],[54,518,612,260,587,-39.1,-587.6],[56,780,612,284,569,-64.0,-569.8],[58,1066,612,311,553,-97.8,-553.8],[60,1379,612,327,537,-124.4,-537.8],[62,1708,612,318,532,-131.6,-532.4],[64,0,1218,299,532,-135.1,-532.4],[66,301,1218,272,539,-135.1,-541.3],[68,575,1218,254,524,-135.1,-543.1],[70,831,1218,240,500,-135.1,-532.4],[71,1073,1218,244,482,-135.1,-514.7],[72,1319,1218,245,468,-133.3,-500.4],[73,1566,1218,247,469,-133.3,-504.0],[74,0,1759,249,473,-135.1,-507.6],[75,251,1759,407,476,-147.6,-511.1],[76,660,1759,466,480,-167.1,-512.9],[77,1128,1759,434,484,-177.8,-514.7],[78,1564,1759,279,487,-181.3,-516.4],[79,0,2248,233,492,-183.1,-520.0],[80,235,2248,244,492,-184.9,-520.0],[81,481,2248,302,492,-236.4,-520.0],[82,785,2248,361,517,-288.0,-544.9],[83,1148,2248,414,544,-334.2,-571.6],[84,1564,2248,457,558,-371.6,-585.8],[85,0,2808,526,560,-392.9,-587.6],[86,528,2808,528,548,-373.3,-575.1],[87,1058,2808,471,526,-309.3,-553.8],[88,1531,2808,396,498,-232.9,-525.3],[89,0,3370,327,494,-163.6,-521.8],[90,329,3370,292,498,-128.0,-525.3],[91,623,3370,288,503,-124.4,-528.9],[92,913,3370,288,503,-126.2,-528.9],[93,1203,3370,290,505,-128.0,-530.7],[94,1495,3370,293,505,-131.6,-530.7],[95,0,3877,293,505,-131.6,-530.7],[96,295,3877,295,505,-129.8,-530.7],[97,592,3877,297,507,-129.8,-532.4],[98,891,3877,299,507,-129.8,-532.4],[99,1192,3877,300,508,-129.8,-534.2],[100,1494,3877,300,508,-129.8,-534.2],[103,0,4387,300,514,-129.8,-539.6],[106,302,4387,302,523,-131.6,-548.4],[109,606,4387,299,528,-129.8,-553.8],[112,907,4387,293,530,-129.8,-555.6],[115,1202,4387,293,532,-131.6,-557.3],[118,1497,4387,293,532,-131.6,-557.3]];
const SW_BODY = 480, SWF = { idle: 0, load0: 38, load1: 70, hit: 76, ext: 82, end: 100 }, SW_HIT = [.533, -.624];
const SW_NUMS = SW_META.map(m => m[0]);
function swTile(f) { let best = 0, d = 1e9; for (let i = 0; i < SW_NUMS.length; i++) { const e = Math.abs(SW_NUMS[i] - f); if (e < d) { d = e; best = i; } } return SW_META[best]; }

const IMG = {};
const loadImg = (k, src) => new Promise(res => { const i = new Image(); i.onload = () => { IMG[k] = i; res(i); }; i.onerror = () => res(null); i.src = src; });
const sceneKeys = [...new Set(PLAN.map(f => FMT[f].scene))];
const ready = Promise.all([
  ...sceneKeys.flatMap(k => [loadImg('bg_' + k + 'w', SCN[k].w.src), loadImg('bg_' + k + 't', SCN[k].t.src)]),
  loadImg('pit', A_H + 'pv_over.webp?v=2'), loadImg('swing', A_H + 'swing.webp?v=3'), loadImg('ball', A_C + 'ball.webp'), loadImg('bat', A_B + 'bat.webp'),
  document.fonts ? Promise.race([document.fonts.load('20px "QZ Round"').catch(() => 0), new Promise(r => setTimeout(r, 2500))]) : 0
]);

// ---------- 화면 ----------
const cv = $('cv'), g = cv.getContext('2d');
let W = 0, H = 0, VH = 0, DPR = 1, PORT = true, SC = 1, V = null, sceneKey = FMT[PLAN[0]].scene;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; PORT = W / H < 1.05;
  SC = clamp(PORT ? Math.min(W / 400, H / 800) : Math.min(W / 1000, H / 720), .76, 1.8);
  const ph = Math.round(SC * (PORT ? 196 : 178));
  document.documentElement.style.setProperty('--s', SC.toFixed(3)); document.documentElement.style.setProperty('--ph', ph + 'px');
  VH = H - ph + Math.round(SC * 20);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  layout();
}
function layout() {
  const sc = SCN[sceneKey][PORT ? 't' : 'w'], im = IMG['bg_' + sceneKey + (PORT ? 't' : 'w')]; if (!im) return;
  const fp = !!FMT[S.fmt].fp;
  const mir = !!sc.win;   // 세로 사진뿐인 구장은 가로 화면에서 양옆을 거울처럼 이어 붙임
  const s0 = mir ? VH / (im.height * sc.win) : Math.max(W / im.width, VH / im.height) * (sc.zoom || 1), iw = im.width * s0, ih = im.height * s0;
  const ox = mir ? W * .5 - sc.plate[0] * iw : clamp(W * (fp || !PORT ? .5 : .57) - sc.plate[0] * iw, W - iw, 0), oy = clamp(VH * (fp ? 1 : .9) - sc.plate[1] * ih, VH - ih, 0);
  const P = (u, v) => ({ x: ox + u * iw, y: oy + v * ih });
  V = { im, ox, oy, iw, ih, fp, mir, plate: P(...sc.plate), mound: P(...sc.mound), wallY: oy + sc.wall * ih, md: Math.min(W, VH) };
  V.pitH = (V.plate.y - V.mound.y) * sc.pit;
  V.batH = VH * (PORT ? .43 : .54);
  V.batFoot = { x: V.plate.x - V.batH * (PORT ? .4 : .42), y: V.plate.y + V.batH * .08 };
  if (fp) { V.zone = { x: W * .5, y: VH * .7 }; V.rNear = V.md * .105; }
  else { V.zone = { x: V.batFoot.x + V.batH * SW_HIT[0], y: V.batFoot.y + V.batH * SW_HIT[1] }; V.rNear = V.md * .056; }
  V.rFar = Math.max(1.6, V.pitH * .034);
  V.rel = { x: V.mound.x - .15 * V.pitH, y: V.mound.y - .84 * V.pitH };
  motes.length = 0;
}
addEventListener('resize', resize);

// ---------- 소리 (코드로 만든 효과음 + 사이트 함성) ----------
const AU = {
  ctx: null, crowd: null, nz: null,
  unlock() {
    if (!this.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC || DEMO) return;
      this.ctx = new AC({ latencyHint: 'interactive' }); this.bus = this.ctx.createGain(); this.bus.gain.value = .8; this.bus.connect(this.ctx.destination);
      fetch('../../sfx/cheer.mp3').then(r => r.arrayBuffer()).then(b => this.ctx.decodeAudioData(b)).then(b => { this.crowd = b; }).catch(() => {}); }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  },
  tone(f, d = .1, type = 'sine', vol = .12, slide = 0, at = 0) { const c = this.ctx; if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), v = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(v).connect(this.bus); o.start(t); o.stop(t + d + .02); },
  noise(d, freq, q, vol, type = 'bandpass', at = 0) { const c = this.ctx; if (!c) return; if (!this.nz) { this.nz = c.createBuffer(1, c.sampleRate, c.sampleRate); const a = this.nz.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
    const t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), v = c.createGain(); s.buffer = this.nz; f.type = type; f.frequency.value = freq; f.Q.value = q; v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(f).connect(v).connect(this.bus); s.start(t, Math.random() * .5, d + .05); },
  crack(big) { this.noise(.07, 2600, 1.2, big ? .9 : .6); this.tone(big ? 1250 : 1050, .09, 'triangle', .35, -500); this.tone(190, .12, 'sine', .3, -90); },
  whoosh() { this.noise(.28, 900, .8, .12); },
  mitt() { this.noise(.08, 380, 1, .5, 'lowpass'); this.tone(120, .1, 'sine', .3, -50); },
  out() { this.tone(210, .22, 'sawtooth', .1, -90); this.tone(140, .3, 'sawtooth', .1, -60, .16); },
  good(tier) { [660, 880, 1100, 1320].slice(0, tier).forEach((f, i) => this.tone(f, .14, 'triangle', .13, 0, i * .07)); },
  tick() { this.tone(900, .04, 'square', .04); },
  cheer(vol = .7) { const c = this.ctx; if (!c) return; if (this.crowd) { const s = c.createBufferSource(), v = c.createGain(); s.buffer = this.crowd; v.gain.value = vol; s.connect(v).connect(this.bus); s.start(0, 0, 3.2); v.gain.setValueAtTime(vol, c.currentTime + 2.2); v.gain.linearRampToValueAtTime(0, c.currentTime + 3.2); } else this.noise(1.4, 1100, .5, .25); },
  fanfare() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, .22, 'triangle', .14, 0, i * .12)); }
};

// ---------- 상태 ----------
const S = { phase: 'title', inn: 0, fmt: PLAN[0], outs: 0, balls: 0, bases: [0, 0, 0], runs: 0, score: 0, combo: 0, best: 0, nQ: 0, nOK: 0, bat: 0, hits: [0, 0, 0, 0, 0], walks: 0,
  q: null, ball: null, swing: null, hit: null, res: null, lock: true, phaseT: 0, typed: '', pitPrev: null };
let T = 0, lastNow = 0, queue = [];
const later = (ms, fn) => queue.push({ t: T + ms, fn });
const cam = { z: 1, x: 0, y: 0, tz: 1, tx: 0, ty: 0, shake: 0 };
const parts = [], motes = [], trail = [];

// ---------- 위쪽 점수판 ----------
function hud() {
  $('hInn').textContent = (S.inn + 1) + '회'; $('hFmt').textContent = FMT[S.fmt].short;
  ['b1', 'b2', 'b3'].forEach((id, i) => $(id).classList.toggle('on', !!S.bases[i]));
  document.querySelectorAll('.cnt .row.o i').forEach((el, i) => el.classList.toggle('on', i < S.outs));
  $('rowB').hidden = S.fmt !== 'ox'; document.querySelectorAll('#rowB i').forEach((el, i) => el.classList.toggle('on', i < S.balls));
  $('hRun').textContent = S.runs; $('hScore').textContent = fmtN(S.score);
}
let sayTm = 0;
function say(big, cls, small) { const el = $('say'); el.className = cls || ''; el.innerHTML = `<b>${big}</b>` + (small ? `<small>${small}</small>` : ''); clearTimeout(sayTm); sayTm = setTimeout(() => { el.innerHTML = ''; }, cls === 'hr' ? 1900 : 1150); }
function band(small, title, desc, ms, fn) { const b = $('band'); $('bandS').textContent = small; $('bandT').textContent = title; $('bandD').textContent = desc; b.className = ''; b.hidden = false; later(ms - 300, () => { b.className = 'bye'; }); later(ms, () => { b.hidden = true; fn && fn(); }); }

// ---------- 문제 띄우기 ----------
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
function slotHtml(n) { return `<span class="slot" id="slot">${'<i></i>'.repeat(n)}</span>`; }
function showQ(q) {
  const qb = $('qb'); qb.classList.add('out'); void qb.offsetWidth; qb.classList.remove('out');
  $('qCat').textContent = q.catKo; $('qCat').className = 'cat ' + q.cat; $('qNo').textContent = S.bat + '번 타자';
  const c = $('qCombo'); c.hidden = S.combo < 2; if (S.combo >= 2) { c.textContent = S.combo + '연속!'; }
  const qt = $('qText'), wordy = q.cat === 'base'; qt.className = 'qtext' + (wordy ? ' w' : '') + (wordy && q.fmt === 'ox' ? ' oxq' : '');
  if (q.fmt === 'pad') { const n = q.ans.length;
    if (wordy) qt.innerHTML = `<span>${esc(q.text)}</span><span class="slotrow">${slotHtml(n)}<span class="unit">${esc(q.unit)}</span></span>`;
    else if (q.hole) { const [l, r] = q.text.split('□'); qt.innerHTML = `<span>${esc(l)}</span>${slotHtml(n)}<span>${esc(r)}</span>`; }
    else qt.innerHTML = `<span>${esc(q.text)}</span>${slotHtml(n)}`;
  } else qt.textContent = q.text;
  const a = $('ans'); a.className = q.fmt + (q.wordy ? ' w' : ''); $('hint').innerHTML = FMT[q.fmt].hint;
  if (q.fmt === 'pick') a.innerHTML = q.choices.map((ch, i) => `<button class="ab" style="--i:${i}" data-v="${esc(ch)}">${esc(ch)}</button>`).join('');
  else if (q.fmt === 'ox') a.innerHTML = `<button class="oxb o" style="--i:0" data-v="o"><b>O</b><span>맞다 · 스윙!</span></button><button class="oxb x" style="--i:1" data-v="x"><b>X</b><span>틀리다 · 참기</span></button>`;
  else a.innerHTML = [1, 2, 3, 4, 5].map((n, i) => `<button class="key" style="--i:${i}" data-v="${n}">${n}</button>`).join('') + `<button class="key del" style="--i:5" data-v="del"><b>←</b>지우기</button>` + [6, 7, 8, 9, 0].map((n, i) => `<button class="key" style="--i:${i + 5}" data-v="${n}">${n}</button>`).join('');
  S.typed = ''; drawSlots();
}
function drawSlots(state) { const sl = $('slot'); if (!sl) return; const cells = sl.children, t = S.typed; for (let i = 0; i < cells.length; i++) { cells[i].textContent = t[i] || ''; cells[i].className = !state && i === t.length ? 'cur' : ''; } sl.className = 'slot' + (state ? ' ' + state : ''); }

// ---------- 한 타석 ----------
function nextPitch() {
  if (S.phase === 'over') return;
  if (S.outs >= 3 || S.bat >= MAXBAT) return endInning();
  const cat = QD.ORDER[S.bat % QD.ORDER.length]; S.bat++; S.nQ++;
  const q = S.q = QD.make(S.fmt, cat, S.inn + 1), f = FMT[S.fmt];
  q.flight = Math.max(f.min, f.base - f.step * (S.bat - 1) - 450 * S.inn) + EXTRA[cat]; q.limit = WIND + q.flight; q.t0 = T;
  S.pitPrev = { tile: pitTile(), t: T }; S.phase = 'windup'; S.phaseT = T; S.ball = null; S.hit = null; S.res = null; S.lock = false; S.quick = false;
  if (S.swing && T - S.swing.t > 900) S.swing = null;
  showQ(q); AU.tick();
}
function release() { S.phase = 'flight'; S.ball = { rel: T, T: S.quick ? FF : S.q.flight, u0: null, aim: [0, 0] }; AU.whoosh(); }
function ballU() { const b = S.ball; if (!b) return 0; if (DEMO === 'play') return +(QS.get('u') || .9); if (b.u0 != null) return b.u0 + (1 - b.u0) * easeIn(clamp((T - b.ffT) / b.ffD, 0, 1)) + (b.gone ? clamp((T - b.gone) / 130, 0, 1) * .14 : 0); return (T - b.rel) / b.T; }

function answer(val, el) {
  if (S.lock || !S.q || (S.phase !== 'windup' && S.phase !== 'flight')) return;
  const q = S.q; AU.unlock();
  if (q.fmt === 'pad') {
    if (val === 'del') { S.typed = S.typed.slice(0, -1); drawSlots(); AU.tick(); return; }
    if (S.typed.length >= q.ans.length) return; S.typed += val; drawSlots(); AU.tick();
    if (S.typed.length < q.ans.length) return;
    const ok = S.typed === q.ans; drawSlots(ok ? 'ok' : 'no'); if (!ok) later(420, () => { S.typed = q.ans; drawSlots('ok'); });
    return judge(ok, true);
  }
  const btns = [...$('ans').children];
  if (q.fmt === 'pick') { const ok = val === q.ans; btns.forEach(b => { if (b.dataset.v === q.ans) b.classList.add('right'); else if (b === el) b.classList.add('wrong'); else b.classList.add('dim'); }); return judge(ok, true); }
  const ok = (val === 'o') === q.truth; btns.forEach(b => { const mine = b.dataset.v === val; if (mine) b.classList.add(ok ? 'right' : 'wrong'); else b.classList.add('dim'); });
  if (!ok || !q.truth) showFix(q, ok);
  if (ok && !q.truth) return resolve({ kind: 'ball' });
  judge(ok, val === 'o', val === 'o' ? '헛스윙!' : '지켜봤어요!');
}
function showFix(q, ok) { const qt = $('qText'); qt.insertAdjacentHTML('beforeend', `<span class="fix">${ok ? '맞아요, 틀린 문장! → ' : '정답 → '}${esc(q.fix)}</span>`); }
function judge(ok, swing, why) {
  const q = S.q, k = clamp((T - q.t0) / q.limit, 0, 1);
  if (ok) return resolve({ kind: 'hit', tier: k < .3 ? 4 : k < .5 ? 3 : k < .7 ? 2 : 1 });
  resolve({ kind: 'out', swing, why: why || '헛스윙!' });
}
function timeout() {
  const q = S.q; S.lock = true; $('ans').classList.add('lock');
  if (q.fmt === 'pick') [...$('ans').children].forEach(b => b.classList.add(b.dataset.v === q.ans ? 'right' : 'dim'));
  else if (q.fmt === 'pad') { S.typed = q.ans; drawSlots('ok'); } else showFix(q, false);
  S.res = { kind: 'out', swing: false, why: '시간 초과!' }; impact();
}
function resolve(R) {
  S.lock = true; S.res = R; $('ans').classList.add('lock');
  let wait = FF;
  if (S.phase === 'windup') { const left = 120; S.phaseT = T - WIND + left; S.quick = true; wait = left + FF; }
  else { const b = S.ball; b.u0 = ballU(); b.ffT = T; b.ffD = FF; if (R.kind === 'ball') b.wide = 1; }
  if (R.kind === 'ball') S.wide = true;
  if (R.swing !== false && R.kind !== 'ball') S.swing = { t: T + wait - FF, lead: FF, from: batNow(), stop: R.kind === 'hit' ? (R.tier === 4 ? 130 : 70) : 0, miss: R.kind === 'out' };
  later(wait, impact);
}
function advance(n, walk) { const b = S.bases; let r = 0;
  if (walk) { if (b[0]) { if (b[1]) { if (b[2]) r++; b[2] = 1; } b[1] = 1; } b[0] = 1; }
  else { for (let i = 2; i >= 0; i--) if (b[i]) { b[i] = 0; if (i + n >= 3) r++; else b[i + n] = 1; } if (n >= 4) r++; else b[n - 1] = 1; }
  S.runs += r; return r; }
function impact() {
  const R = S.res, q = S.q; if (!R || S.phase === 'over') return;
  if (S.ball && S.ball.u0 == null) { S.ball.u0 = 1; S.ball.ffT = T; S.ball.ffD = 1; }
  if (R.kind === 'hit') {
    const tr = TIER[R.tier], stop = R.tier === 4 ? 130 : 70, runs = advance(R.tier);
    S.combo++; S.best = Math.max(S.best, S.combo); S.nOK++; S.hits[R.tier]++; S.balls = 0;
    const pts = tr.pts + runs * 300 + S.combo * 20; S.score += pts;
    const dir = Math.random() < .5 ? -1 : 1, z = V.zone, t4 = R.tier === 4;
    const to = t4 ? { x: W * .5 + dir * W * rnd(.08, .26), y: Math.max(VH * .1, V.wallY - VH * .2) } : R.tier === 3 ? { x: W * .5 + dir * W * .36, y: V.wallY + (V.mound.y - V.wallY) * .12 } : R.tier === 2 ? { x: W * .5 + dir * W * .22, y: V.wallY + (V.mound.y - V.wallY) * .45 } : { x: V.mound.x + dir * W * .2, y: V.mound.y - (V.mound.y - V.wallY) * .1 };
    S.hit = { t0: T + stop, tier: R.tier, from: { x: z.x, y: z.y }, to, dur: [0, 850, 1050, 1250, 1750][R.tier], arc: [0, .05, .16, .22, .3][R.tier] * VH, at: T };
    S.phase = 'hit'; trail.length = 0; sparks(z.x, z.y, t4 ? 26 : 14, t4); cam.shake = t4 ? 14 : 7; flash(t4 ? .55 : .22); AU.crack(t4);
    if (S.ball) S.ball.dead = true;
    later(stop, () => { say(tr.ko, tr.cls, (runs ? runs + '점 득점!  ' : '') + '+' + fmtN(pts)); hud(); AU.good(R.tier); if (t4) { cam.tz = 1.07; cam.ty = VH * .05; AU.cheer(); } else if (runs) AU.cheer(.35); });
    if (t4) { later(stop + 1150, () => fireworks(to.x, to.y)); later(stop + 1400, () => fireworks(to.x - W * .2, to.y + VH * .05)); later(stop + 1600, () => fireworks(to.x + W * .2, to.y + VH * .03)); }
    later(stop + S.hit.dur + (t4 ? 550 : 150), () => { cam.tz = 1; cam.ty = 0; nextPitch(); });
  } else if (R.kind === 'ball') {
    S.combo++; S.best = Math.max(S.best, S.combo); S.nOK++; S.balls++; S.score += 80 + S.combo * 20; if (S.ball) S.ball.gone = T; S.phase = 'after'; AU.mitt();
    if (S.balls >= 4) { S.balls = 0; S.walks++; const runs = advance(1, true); S.score += 100 + runs * 300; say('볼넷!', 'ball', runs ? '밀어내기 ' + runs + '점!' : '걸어서 1루로'); AU.good(2); }
    else say('볼!', 'ball', '잘 참았어요  +' + (80 + S.combo * 20));
    hud(); later(1050, nextPitch);
  } else {
    S.combo = 0; S.outs++; S.balls = 0; if (S.ball) S.ball.gone = T; S.phase = 'after'; cam.shake = 4; AU.out(); if (R.swing !== false || true) AU.mitt();
    say('아웃!', 'out', R.why); hud(); later(S.outs >= 3 ? 1300 : 1250, nextPitch);
  }
}
function endInning() {
  S.phase = 'change'; $('qb').classList.add('out'); $('ans').innerHTML = ''; $('hint').innerHTML = '';
  if (S.inn >= INNINGS - 1) return band('경기 끝', '게임 셋!', '수고했어요', 1500, endGame);
  band(S.outs >= 3 ? '쓰리 아웃' : '타자 일순', '체인지!', (S.inn + 1) + '회 끝 · ' + S.runs + '점 득점', 1400, () => startInning(S.inn + 1));
}
function startInning(i) {
  S.inn = i; S.fmt = PLAN[i]; S.outs = 0; S.balls = 0; S.bases = [0, 0, 0]; S.bat = 0; S.swing = null; S.ball = null; S.hit = null;
  sceneKey = FMT[S.fmt].scene; layout(); hud(); S.phase = 'intro';
  band((i + 1) + '회 공격', FMT[S.fmt].ko, '구구단 · 계산 · 야구 상식', 1700, nextPitch);
}
function startGame() {
  AU.unlock(); queue = []; Object.assign(S, { outs: 0, balls: 0, bases: [0, 0, 0], runs: 0, score: 0, combo: 0, best: 0, nQ: 0, nOK: 0, bat: 0, hits: [0, 0, 0, 0, 0], walks: 0 });
  $('ov').hidden = true; $('ui').hidden = false; $('qb').classList.add('out'); startInning(0);
}
function endGame() {
  S.phase = 'over'; AU.fanfare(); AU.cheer(.5);
  const acc = S.nQ ? Math.round(S.nOK / S.nQ * 100) : 0, hi = Math.max(S.score, +(localStorage.getItem('dyq.proto.' + VAR) || 0)); try { localStorage.setItem('dyq.proto.' + VAR, hi); } catch (e) {}
  $('ov').innerHTML = `<div class="card"><span class="tag">${INFO.tag}</span><div class="rs">${fmtN(S.score)}<small> 점</small></div>
    <div class="grid"><div><small>득점</small><b>${S.runs}점</b></div><div><small>정답</small><b>${S.nOK} / ${S.nQ}</b></div><div><small>최고 연속</small><b>${S.best}</b></div></div>
    <div class="hits"><span>홈런 <b>${S.hits[4]}</b></span><span>3루타 <b>${S.hits[3]}</b></span><span>2루타 <b>${S.hits[2]}</b></span><span>안타 <b>${S.hits[1]}</b></span>${S.walks ? `<span>볼넷 <b>${S.walks}</b></span>` : ''}</div>
    <button class="go" data-act="start">다시 하기</button><button class="sec" data-act="title">처음 화면</button>
    <p class="note">정답률 ${acc}% · 이 기기 최고 ${fmtN(hi)}점<br>시안이라 팀 순위에는 올라가지 않아요</p></div>`;
  $('ov').hidden = false;
}
function showTitle() {
  S.phase = 'title'; queue = []; $('ui').hidden = true; $('band').hidden = true; S.ball = null; S.hit = null; S.swing = null; S.inn = 0; S.fmt = PLAN[0]; sceneKey = FMT[S.fmt].scene; layout();
  $('ov').innerHTML = `<div class="card"><span class="tag">${INFO.tag}</span><h1 class="logo">스피드<br>계산 타석</h1><p class="sub">${INFO.sub}</p>
    <ul class="how">${INFO.how.map((h, i) => `<li><i>${i + 1}</i><span>${h}</span></li>`).join('')}</ul>
    <button class="go" data-act="start">▶ 경기 시작</button>
    <p class="note">구구단 · 계산 · 야구 상식이 차례로 나와요<br>3회까지 · 틀리거나 늦으면 아웃</p>
    <nav class="vars"><small>다른 시안 해 보기</small>${[['a', 'A 고르기'], ['b', 'B 스윙 · 참기'], ['c', 'C 숫자판'], ['d', 'D 섞기']].map(([k, n]) => `<a href="?v=${k}"${k === VAR ? ' class="on"' : ''}>${n}</a>`).join('')}</nav></div>`;
  $('ov').hidden = false;
}
$('ov').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; if (b.dataset.act === 'start') startGame(); else showTitle(); });
$('bBack').addEventListener('click', () => { if (S.phase === 'title') history.length > 1 ? history.back() : location.href = '../'; else showTitle(); });
$('ans').addEventListener('pointerdown', e => { const b = e.target.closest('[data-v]'); if (!b) return; e.preventDefault(); b.classList.add('dn'); setTimeout(() => b.classList.remove('dn'), 120); answer(b.dataset.v, b); });
addEventListener('keydown', e => { const q = S.q; if (!q || S.lock) { if ((e.key === 'Enter' || e.key === ' ') && !$('ov').hidden) startGame(); return; }
  if (q.fmt === 'pick' && '123'.includes(e.key)) { const b = $('ans').children[+e.key - 1]; if (b) answer(b.dataset.v, b); }
  else if (q.fmt === 'ox') { const v = /^(o|ArrowLeft|1)$/i.test(e.key) ? 'o' : /^(x|ArrowRight|2)$/i.test(e.key) ? 'x' : ''; if (v) answer(v, $('ans').querySelector('.' + v)); }
  else if (q.fmt === 'pad') { if (/^\d$/.test(e.key)) answer(e.key); else if (e.key === 'Backspace') answer('del'); } });

// ---------- 그리기 ----------
function pitTile() { const n = PV.M.length; if (S.phase === 'windup') return Math.round(lerp(1, PV.ri, Math.pow(clamp((T - S.phaseT) / WIND, 0, 1), 1.25))); if (S.ball && (S.phase === 'flight' || S.phase === 'hit' || S.phase === 'after')) return Math.min(n - 1, PV.ri + Math.floor((DEMO === 'play' ? 700 : T - S.ball.rel) / 49)); return 0; }
function drawPitTile(i, a) { const im = IMG.pit; if (!im) return; const m = PV.M[i], s = V.pitH / 220; g.globalAlpha = a; g.drawImage(im, m[1], m[2], m[3], m[4], V.mound.x + m[5] * s, V.mound.y + m[6] * s, m[3] * s, m[4] * s); g.globalAlpha = 1; }
function drawPitcher() {
  const x = V.mound.x, y = V.mound.y, h = V.pitH;
  g.fillStyle = '#0007'; g.beginPath(); g.ellipse(x, y, h * .3, h * .05, 0, 0, 7); g.fill();
  const p = S.pitPrev, i = pitTile(); if (p && T - p.t < 240 && p.tile !== i) { const k = (T - p.t) / 240; drawPitTile(p.tile, 1 - k); drawPitTile(i, k); } else drawPitTile(i, 1);
}
function batNow() { const r = batPose(); return typeof r[0] === 'number' ? r[0] : SWF.idle; }
function batPose() {
  const sw = S.swing;
  if (sw && T >= sw.t) {
    const e = T - sw.t, L = sw.lead; if (e < L) return [lerp(Math.max(sw.from, SWF.load0), SWF.hit, Math.pow(e / L, 1.3)), null, 0];
    const f = e - L - sw.stop; if (f < 0) return [SWF.hit, null, 0];
    if (f < 150) return [lerp(SWF.hit, SWF.ext, easeOut(f / 150)), null, 0];
    if (f < 600) return [lerp(SWF.ext, SWF.end, easeOut((f - 150) / 450)), null, 0];
    const k = (f - 600 - (sw.miss ? 150 : 420)) / 360; return k <= 0 ? [SWF.end, null, 0] : k >= 1 ? [SWF.idle, null, 0] : [SWF.end, SWF.idle, smooth(k)];
  }
  if (S.ball && S.phase === 'flight') { const k = smooth(clamp((ballU() - .2) / .62, 0, 1)); return [k > 0 ? lerp(SWF.load0, SWF.load1, k) : SWF.idle, null, 0]; }
  if (S.ball && S.phase === 'after' && !sw) { const k = clamp((T - (S.ball.gone || T)) / 400, 0, 1); return [SWF.load1, SWF.idle, smooth(k)]; }
  return [SWF.idle, null, 0];
}
function drawPose(f, x, y, h, a) { const im = IMG.swing; if (!im) return; const m = swTile(f), s = h / SW_BODY; g.globalAlpha = a; g.drawImage(im, m[1], m[2], m[3], m[4], x + m[5] * s, y + m[6] * s, m[3] * s, m[4] * s); g.globalAlpha = 1; }
function drawBatter() {
  let h = V.batH; const x = V.batFoot.x, y = V.batFoot.y, [a, b, m] = batPose();
  if (!RM && !S.swing) h *= 1 + Math.sin(T / 560) * .004;
  g.fillStyle = '#0006'; g.beginPath(); g.ellipse(x + h * .02, y, h * .2, h * .035, 0, 0, 7); g.fill();
  if (b == null || m <= 0) drawPose(a, x, y, h, 1); else if (m >= 1) drawPose(b, x, y, h, 1); else { drawPose(a, x, y, h, Math.min(1, 2 * (1 - m))); drawPose(b, x, y, h, Math.min(1, 2 * m)); }
}
function drawFpBat() { // 타자 눈으로 보는 화면: 배트만 휘두름
  const sw = S.swing, im = IMG.bat; if (!sw || !im || T < sw.t) return;
  const e = T - sw.t, L = sw.lead, len = V.md * .78, z = V.zone, px = z.x + len * .74, py = z.y + len * .52, hitA = Math.atan2(z.y - py, z.x - px);
  let a, al = 1; const f = e - L - sw.stop;
  if (e < L) a = hitA + 1.9 * (1 - Math.pow(e / L, 1.2)); else if (f < 0) a = hitA; else { const k = clamp(f / 230, 0, 1); a = hitA - 2.3 * easeOut(k); al = 1 - clamp((f - 110) / 150, 0, 1); }
  if (al <= 0) return; const bh = len * 64 / 480 * 1.25;
  for (let i = 3; i >= 0; i--) { const aa = a + i * (e < L ? .16 : f > 0 ? -.13 : 0); g.save(); g.globalAlpha = al * (i ? .16 : 1); g.translate(px, py); g.rotate(aa); g.drawImage(im, 0, -bh / 2, len, bh); g.restore(); }
}
function ballPos(u) {
  const b = S.ball, uu = Math.max(0, u), d = Math.max(.6, 18.4 * (1 - uu) + 3), tt = (1 / d - 1 / 21.4) / (1 / 3 - 1 / 21.4), z = V.zone;
  const w = b.wide ? smooth(clamp((T - b.ffT) / b.ffD, 0, 1)) : 0, zx = z.x + w * V.md * .2, zy = z.y + w * V.md * .07;
  return { x: lerp(V.rel.x, zx, tt), y: lerp(V.rel.y, zy, tt) - Math.sin(Math.PI * Math.min(1, uu)) * V.md * .02 * (1 - tt), r: lerp(V.rFar, V.rNear, tt), tt, gy: lerp(V.mound.y, V.plate.y + V.rNear * .5, Math.min(1, tt)) };
}
function drawBall(x, y, r, rot, a = 1) { const im = IMG.ball; g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(rot); if (im) g.drawImage(im, -r, -r * im.height / im.width, r * 2, r * 2 * im.height / im.width); else { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); } g.restore(); }
function drawPitchBall() {
  const b = S.ball; if (!b || b.dead) return; const u = ballU(); if (u > 1.13) return;
  const p = ballPos(u), rot = (T - b.rel) / 55;
  g.fillStyle = `rgba(0,0,0,${.32 * clamp(p.tt, 0, 1)})`; g.beginPath(); g.ellipse(p.x, p.gy, p.r * 1.1, p.r * .3, 0, 0, 7); g.fill();
  if (!RM) for (let i = 3; i >= 1; i--) { const q = ballPos(u - i * .012 - (b.u0 != null ? i * .04 : 0)); drawBall(q.x, q.y, q.r, rot, .13 * (4 - i) / 3); }   // 잔상
  // 맞힐 자리 고리: 공이 가까워질수록 조여듦
  if (S.phase === 'flight' && b.u0 == null) { const k = clamp(1 - u, 0, 1), z = V.zone, R = V.rNear * (1.15 + k * 2.2); g.strokeStyle = `rgba(255,255,255,${.18 + .45 * (1 - k)})`; g.lineWidth = Math.max(1.5, V.md * .005); g.beginPath(); g.arc(z.x, z.y, R, 0, 7); g.stroke(); g.strokeStyle = 'rgba(255,209,92,.55)'; g.beginPath(); g.arc(z.x, z.y, V.rNear * 1.15, 0, 7); g.stroke(); }
  drawBall(p.x, p.y, p.r, rot);
}
function drawHit() {
  const h = S.hit; if (!h) return; const z = h.from;
  if (T < h.t0) { // 멈칫: 번쩍 + 찌그러진 공
    const k = (T - h.at) / (h.t0 - h.at), R = V.rNear * (2.4 + 2.8 * k) * (h.tier === 4 ? 1.3 : .85);
    g.save(); g.globalCompositeOperation = 'lighter'; g.translate(z.x, z.y);
    const gl = g.createRadialGradient(0, 0, 0, 0, 0, R); gl.addColorStop(0, `rgba(255,255,255,${.95 - .35 * k})`); gl.addColorStop(.35, h.tier === 4 ? 'rgba(255,214,90,.6)' : 'rgba(150,225,255,.45)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gl; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
    g.fillStyle = `rgba(255,255,255,${.9 - .5 * k})`; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 + .3, rr = i % 2 ? R * .22 : R * (i % 4 ? .75 : 1.15); g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); g.restore();
    g.save(); g.translate(z.x, z.y); g.rotate(-.5); g.scale(1 - .28 * (1 - k), 1 + .2 * (1 - k)); g.rotate(.5); drawBall(0, 0, V.rNear, T / 40); g.restore(); return;
  }
  const u = clamp((T - h.t0) / h.dur, 0, 1); if (u >= 1 && h.tier === 4) return;
  const e = easeOut(u), x = lerp(z.x, h.to.x, e), y = lerp(z.y, h.to.y, e) - Math.sin(Math.PI * Math.min(1, u * 1.05)) * h.arc * (h.tier === 1 ? Math.abs(Math.cos(u * 9)) : 1), r = lerp(V.rNear, Math.max(2.2, V.rFar * (h.tier === 4 ? 1.1 : 1.5)), Math.pow(e, .8));
  trail.push({ x, y, r }); if (trail.length > 16) trail.shift();
  g.save(); g.globalCompositeOperation = 'lighter';
  trail.forEach((p, i) => { const a = (i + 1) / trail.length; g.fillStyle = h.tier === 4 ? `rgba(255,200,70,${.3 * a})` : `rgba(255,255,255,${.2 * a})`; g.beginPath(); g.arc(p.x, p.y, p.r * (.5 + .7 * a), 0, 7); g.fill(); });
  if (h.tier === 4) { const gl = g.createRadialGradient(x, y, 0, x, y, r * 4.5); gl.addColorStop(0, 'rgba(255,220,120,.7)'); gl.addColorStop(1, 'rgba(255,180,40,0)'); g.fillStyle = gl; g.beginPath(); g.arc(x, y, r * 4.5, 0, 7); g.fill(); }
  g.restore();
  drawBall(x, y, r, T / 30, u > .92 ? (1 - u) / .08 : 1);
}
function sparks(x, y, n, gold) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), v = rnd(.15, .7) * V.md / 1000; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .1 * V.md / 1000, life: 0, max: rnd(260, 620), r: rnd(1.2, 3) * SC, col: gold ? (i % 3 ? '255,205,90' : '255,255,255') : '255,255,255', grav: .0012 * V.md / 400, line: true }); } }
function fireworks(x, y) { const cols = ['255,205,90', '255,110,130', '120,220,255', '190,255,150']; const c = cols[Math.floor(Math.random() * cols.length)]; for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283 + rnd(-.05, .05), v = rnd(.12, .34) * V.md / 1000; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: rnd(700, 1250), r: rnd(1.4, 2.8) * SC, col: i % 5 ? c : '255,255,255', grav: .00022 * V.md / 400, drag: .9985, line: true }); } AU.tone(90, .25, 'sine', .25, -40); AU.noise(.5, 2400, .6, .12); }
let flashA = 0; function flash(a) { flashA = Math.max(flashA, a); }
function drawParts(dt) {
  g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life += dt; if (p.life >= p.max) { parts.splice(i, 1); continue; }
    const ox = p.x, oy = p.y; p.vy += p.grav * dt; if (p.drag) { const d = Math.pow(p.drag, dt); p.vx *= d; p.vy *= d; } p.x += p.vx * dt; p.y += p.vy * dt;
    const a = 1 - p.life / p.max; g.strokeStyle = `rgba(${p.col},${a})`; g.lineWidth = p.r; g.beginPath(); g.moveTo(ox - p.vx * 18, oy - p.vy * 18); g.lineTo(p.x, p.y); g.stroke(); }
  g.restore();
}
function drawMotes(dt) { // 조명 속에 떠다니는 빛 알갱이
  if (RM) return; while (motes.length < 26) motes.push({ x: rnd(0, W), y: rnd(0, VH * .7), r: rnd(.8, 2.4) * SC, vx: rnd(-.006, .006), vy: rnd(-.01, -.002), ph: rnd(0, 6.28) });
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const m of motes) { m.x += m.vx * dt; m.y += m.vy * dt; if (m.y < -10) { m.y = VH * .7; m.x = rnd(0, W); } const a = .1 + .1 * Math.sin(T / 900 + m.ph); g.fillStyle = `rgba(255,244,214,${a})`; g.beginPath(); g.arc(m.x, m.y, m.r, 0, 7); g.fill(); }
  g.restore();
}
function draw(dt) {
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.fillStyle = '#05080f'; g.fillRect(0, 0, W, H); if (!V) return;
  const kz = Math.min(1, dt * .006); cam.z += (cam.tz - cam.z) * kz; cam.x += (cam.tx - cam.x) * kz; cam.y += (cam.ty - cam.y) * kz; cam.shake *= Math.pow(.86, dt / 16);
  const z = cam.z * (RM ? 1 : 1 + Math.sin(T / 3800) * .004), sx = RM ? 0 : rnd(-1, 1) * cam.shake, sy = RM ? 0 : rnd(-1, 1) * cam.shake;
  g.save(); g.translate(W / 2 + sx, VH * .6 + sy); g.scale(z, z); g.translate(-W / 2 + cam.x, -VH * .6 + cam.y);
  g.drawImage(V.im, V.ox, V.oy, V.iw, V.ih);
  if (V.mir) { for (const sgn of [-1, 1]) { g.save(); g.translate(sgn < 0 ? V.ox : V.ox + V.iw, 0); g.scale(-1, 1); g.drawImage(V.im, sgn < 0 ? 0 : -V.iw, V.oy, V.iw, V.ih); g.restore(); }
    const eg = g.createLinearGradient(0, 0, W, 0); eg.addColorStop(0, 'rgba(8,6,14,.72)'); eg.addColorStop(.26, 'rgba(8,6,14,0)'); eg.addColorStop(.74, 'rgba(8,6,14,0)'); eg.addColorStop(1, 'rgba(8,6,14,.72)'); g.fillStyle = eg; g.fillRect(-W * .1, 0, W * 1.2, VH + 40); }
  if (V.oy + V.ih < H) { g.fillStyle = '#0b0705'; g.fillRect(0, V.oy + V.ih - 1, W, H - V.oy - V.ih + 2); }
  drawMotes(dt);
  drawPitcher();
  if (V.fp) { drawPitchBall(); drawHit(); drawFpBat(); }
  else { drawBatter(); drawPitchBall(); drawHit(); }
  drawParts(dt);
  g.restore();
  // 화면 가장자리 어둡게 (사진과 글자가 잘 섞이게)
  const vg = g.createLinearGradient(0, 0, 0, VH * .34); vg.addColorStop(0, 'rgba(5,8,15,.62)'); vg.addColorStop(1, 'rgba(5,8,15,0)'); g.fillStyle = vg; g.fillRect(0, 0, W, VH * .34);
  if (flashA > .004) { $('flash').style.opacity = flashA.toFixed(3); flashA *= Math.pow(.8, dt / 16); } else if (flashA) { flashA = 0; $('flash').style.opacity = 0; }
}
function update() {
  for (let i = 0; i < queue.length; i++) if (queue[i].t <= T) { const f = queue[i].fn; queue.splice(i--, 1); f(); }
  if (DEMO === 'play') return;
  if (S.phase === 'windup' && T - S.phaseT >= WIND) release();
  if (S.phase === 'flight' && !S.res && ballU() >= 1) timeout();
  if ((S.phase === 'windup' || S.phase === 'flight') && S.q && !S.res) $('qb').style.setProperty('--p', (clamp((T - S.q.t0) / S.q.limit, 0, 1) * 100).toFixed(1) + '%');
}
function frame(now) {
  const dt = Math.min(50, now - (lastNow || now)); lastNow = now; T += dt;
  update(); draw(dt); requestAnimationFrame(frame);
}

// ---------- 시작 ----------
resize();
ready.then(() => {
  resize(); $('load').classList.add('off'); setTimeout(() => $('load').remove(), 500); showTitle(); requestAnimationFrame(frame);
  if (DEMO === 'play' || DEMO === 'result') {
    startGame(); queue = []; $('band').hidden = true;
    const inn = clamp(+(QS.get('inn') || 2), 1, 3) - 1; S.inn = inn; S.fmt = PLAN[inn]; sceneKey = FMT[S.fmt].scene; layout();
    Object.assign(S, { outs: 1, balls: S.fmt === 'ox' ? 2 : 0, bases: [1, 0, 1], runs: 3, score: 3480, combo: 4, best: 6, nQ: 11, nOK: 9, bat: +(QS.get('bat') || 1), hits: [0, 4, 2, 1, 2], walks: 0 }); hud();
    if (DEMO === 'result') return endGame();
    nextPitch(); S.phase = 'flight'; S.ball = { rel: T - 700, T: 2000, u0: null, aim: [0, 0] }; $('qb').style.setProperty('--p', '38%');
    if (S.q.fmt === 'pad' && S.q.ans.length > 1) { S.typed = S.q.ans[0]; drawSlots(); }
  }
});
// 자동 플레이 · 점검용
window.__q = { S, start: startGame, state: () => ({ phase: S.phase, inn: S.inn, fmt: S.fmt, outs: S.outs, score: S.score, runs: S.runs, nQ: S.nQ, nOK: S.nOK, q: S.q && { text: S.q.text, ans: S.q.ans, truth: S.q.truth, fmt: S.q.fmt, cat: S.q.cat }, lock: S.lock }),
  solve(ok = true) { const q = S.q; if (!q || S.lock) return false; if (q.fmt === 'pick') { const v = ok ? q.ans : q.choices.find(c => c !== q.ans); answer(v, [...$('ans').children].find(b => b.dataset.v === v)); } else if (q.fmt === 'ox') answer((q.truth === ok) ? 'o' : 'x'); else { const v = ok ? q.ans : String((+q.ans + 1) % Math.pow(10, q.ans.length)).padStart(q.ans.length, '0'); for (const ch of v) answer(ch); } return true; } };
})();
