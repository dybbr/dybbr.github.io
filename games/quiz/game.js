// [D25-02] 스피드 계산 타석 — 완성판 (하코 선택: 시안 A 「세 개 중 고르기」)
//   투수가 던지는 동안 전광판 문제(구구단 · 사칙연산 · 야구 상식)를 풀고 정답 공을 톡! 빨리 맞힐수록 안타 → 2루타 → 3루타 → 홈런
//   · 모두 같은 규칙: 난이도 선택 없음, 이닝 · 타순이 갈수록 공이 빨라지고 문제가 어려워짐 (config.js 는 모두에게 같은 값)
//   · 실사 그림은 다른 게임 것을 그대로 불러 씀 (고치지 않음): 홈런 더비 투수 · 타자 · 야간 구장, 나이스 캐치 야구공
//   · 팀 순위: ../rank.js (게임 id quiz, 모드 a) · 시험용 주소(?seed= ?demo= …) 판은 팀 순위 제외
//   · 시험용: ?seed=N 같은 문제 · ?demo=play|result 차려 놓은 장면 · window.__q (자동 플레이)
//   · 시안 4가지는 proto.html?v=a|b|c|d 에 그대로 남아 있음
(() => {
'use strict';
const CFG = Object.assign({ cats: ['gugu', 'calc', 'base'], innings: 3, batters: 9, time: 1, hideTrivia: [], addTrivia: [], mode: 'a', modeKo: '3이닝' }, window.QUIZ_CONFIG || {});
const QD = window.QUIZ_DATA, QS = new URLSearchParams(location.search);
const DEMO = QS.get('demo') || '';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
const CATS = (Array.isArray(CFG.cats) ? CFG.cats : []).filter(c => ['gugu', 'calc', 'base'].includes(c)); if (!CATS.length) CATS.push('gugu', 'calc', 'base');
const INNINGS = clamp(Math.round(+CFG.innings) || 3, 1, 9), MAXBAT = clamp(Math.round(+CFG.batters) || 9, 3, 15), TSCALE = clamp(+CFG.time || 1, .6, 1.6);
const MODE = String(CFG.mode || 'a');
QD.configure(CFG);
if (QS.get('seed') || DEMO) QD.setSeed(+QS.get('seed') || 7);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);
const smooth = k => k * k * (3 - 2 * k), easeOut = k => 1 - Math.pow(1 - k, 2.2), easeIn = k => k * k;
const rnd = (a, b) => a + Math.random() * (b - a);
const fmtN = n => Number(n).toLocaleString('ko-KR');
const CAT_KO = { gugu: '구구단', calc: '계산', base: '야구 상식' };

// ---------- 기기 저장 (소리 · 진동 · 최고 기록) ----------
const LS = {
  get(k, d) { try { const v = localStorage.getItem('dyq.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('dyq.' + k, JSON.stringify(v)); } catch (e) {} }
};
const OPT = Object.assign({ sfx: true, crowd: true, vib: true }, LS.get('opt', {}));

// ---------- 규칙 ----------
const PITCH = { base: 5600, min: 2700, step: 330 };        // 공이 날아오는 시간 (ms): 타순마다 step 만큼, 이닝마다 450 빨라짐
const EXTRA = { gugu: 0, calc: 800, base: 1900 };          // 읽는 시간 더하기 (종류마다 모두 같음)
const TIER = [null, { ko: '안타!', pts: 100, cls: 'h1' }, { ko: '2루타!', pts: 200, cls: 'h2' }, { ko: '3루타!', pts: 300, cls: 'h3' }, { ko: '홈런!', pts: 500, cls: 'hr' }];
const WIND = 950, FF = 190;
// 등급 (점수 기준, 3이닝 · 9타자 기준으로 맞춤)
const GRADES = [['S', 20000, '전광판의 지배자!'], ['A', 13000, '클린업 트리오급!'], ['B', 7500, '든든한 주전 타자!'], ['C', 3500, '좋은 스윙이에요!'], ['D', 0, '연습하면 금방 늘어요!']];
const gradeOf = s => { const k = Math.max(.34, INNINGS / 3 * MAXBAT / 9); return GRADES.find(g => s >= g[1] * k) || GRADES[GRADES.length - 1]; };

// ---------- 그림 ----------
const A_H = '../homerun/assets/', A_C = '../catch/assets/';
// 사진 위 자리 (가로 · 세로 비율 0~1): plate 홈, mound 투수판, wall 담장 높이, pit 투수 크기, zoom 확대
const SCN = { w: { src: A_H + 'arena_w.webp', plate: [.499, .905], mound: [.5, .692], wall: .645, pit: .56, zoom: 1.1 }, t: { src: A_H + 'arena_t.webp', plate: [.5, .878], mound: [.5, .74], wall: .672, pit: .66, zoom: 1.45 } };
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
const ready = Promise.all([
  loadImg('bg_w', SCN.w.src), loadImg('bg_t', SCN.t.src),
  loadImg('pit', A_H + 'pv_over.webp?v=2'), loadImg('swing', A_H + 'swing.webp?v=3'), loadImg('ball', A_C + 'ball.webp'),
  document.fonts ? Promise.race([document.fonts.load('20px "QZ Round"').catch(() => 0), new Promise(r => setTimeout(r, 2500))]) : 0
]);

// ---------- 화면 ----------
const cv = $('cv'), g = cv.getContext('2d');
let W = 0, H = 0, VH = 0, DPR = 1, PORT = true, SC = 1, V = null;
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
  const sc = SCN[PORT ? 't' : 'w'], im = IMG[PORT ? 'bg_t' : 'bg_w']; if (!im) return;
  const s0 = Math.max(W / im.width, VH / im.height) * (sc.zoom || 1), iw = im.width * s0, ih = im.height * s0;
  const ox = clamp(W * (PORT ? .57 : .5) - sc.plate[0] * iw, W - iw, 0), oy = clamp(VH * .9 - sc.plate[1] * ih, VH - ih, 0);
  const P = (u, v) => ({ x: ox + u * iw, y: oy + v * ih });
  V = { im, ox, oy, iw, ih, plate: P(...sc.plate), mound: P(...sc.mound), wallY: oy + sc.wall * ih, md: Math.min(W, VH) };
  V.pitH = (V.plate.y - V.mound.y) * sc.pit;
  V.batH = VH * (PORT ? .43 : .54);
  V.batFoot = { x: V.plate.x - V.batH * (PORT ? .4 : .42), y: V.plate.y + V.batH * .08 };
  V.zone = { x: V.batFoot.x + V.batH * SW_HIT[0], y: V.batFoot.y + V.batH * SW_HIT[1] }; V.rNear = V.md * .056;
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
  tone(f, d = .1, type = 'sine', vol = .12, slide = 0, at = 0) { const c = this.ctx; if (!c || !OPT.sfx) return; const t = c.currentTime + at, o = c.createOscillator(), v = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(v).connect(this.bus); o.start(t); o.stop(t + d + .02); },
  noise(d, freq, q, vol, type = 'bandpass', at = 0) { const c = this.ctx; if (!c || !OPT.sfx) return; if (!this.nz) { this.nz = c.createBuffer(1, c.sampleRate, c.sampleRate); const a = this.nz.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
    const t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), v = c.createGain(); s.buffer = this.nz; f.type = type; f.frequency.value = freq; f.Q.value = q; v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(f).connect(v).connect(this.bus); s.start(t, Math.random() * .5, d + .05); },
  crack(big) { this.noise(.07, 2600, 1.2, big ? .9 : .6); this.tone(big ? 1250 : 1050, .09, 'triangle', .35, -500); this.tone(190, .12, 'sine', .3, -90); },
  whoosh() { this.noise(.28, 900, .8, .12); },
  mitt() { this.noise(.08, 380, 1, .5, 'lowpass'); this.tone(120, .1, 'sine', .3, -50); },
  out() { this.tone(210, .22, 'sawtooth', .1, -90); this.tone(140, .3, 'sawtooth', .1, -60, .16); },
  good(tier) { [660, 880, 1100, 1320].slice(0, tier).forEach((f, i) => this.tone(f, .14, 'triangle', .13, 0, i * .07)); },
  tick() { this.tone(900, .04, 'square', .04); },
  cheer(vol = .7) { const c = this.ctx; if (!c || !OPT.crowd) return; if (this.crowd) { const s = c.createBufferSource(), v = c.createGain(); s.buffer = this.crowd; v.gain.value = vol; s.connect(v).connect(this.bus); s.start(0, 0, 3.2); v.gain.setValueAtTime(vol, c.currentTime + 2.2); v.gain.linearRampToValueAtTime(0, c.currentTime + 3.2); } else if (OPT.sfx) this.noise(1.4, 1100, .5, .25); },
  fanfare() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, .22, 'triangle', .14, 0, i * .12)); }
};
function vib(p) { if (OPT.vib && !DEMO && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } }
let wake = null;
function wakeOn() { try { if (navigator.wakeLock && !wake) navigator.wakeLock.request('screen').then(w => { wake = w; w.addEventListener('release', () => { if (wake === w) wake = null; }); }).catch(() => {}); } catch (e) {} }
function wakeOff() { try { if (wake) wake.release(); } catch (e) {} wake = null; }

// ---------- 상태 ----------
const S = { phase: 'title', inn: 0, outs: 0, bases: [0, 0, 0], runs: 0, score: 0, combo: 0, best: 0, nQ: 0, nOK: 0, bat: 0, hits: [0, 0, 0, 0, 0], miss: [], innRuns: [],
  q: null, ball: null, swing: null, hit: null, res: null, lock: true, phaseT: 0, pitPrev: null, paused: false, quick: false };
let T = 0, lastNow = 0, queue = [];
const later = (ms, fn) => queue.push({ t: T + ms, fn });
const cam = { z: 1, x: 0, y: 0, tz: 1, tx: 0, ty: 0, shake: 0 };
const parts = [], motes = [], trail = [];
const inGame = () => !['title', 'over'].includes(S.phase);

// ---------- 위쪽 점수판 ----------
function hud() {
  if (NB) { $('hInn').textContent = Math.max(1, NB.r + 1) + '번'; $('hFmt').textContent = NB.list.length + '문제'; }   // [D36-01]
  else { $('hInn').textContent = (S.inn + 1) + '회'; $('hFmt').textContent = INNINGS + '회까지'; }
  ['b1', 'b2', 'b3'].forEach((id, i) => $(id).classList.toggle('on', !!S.bases[i]));
  document.querySelectorAll('.cnt .row.o i').forEach((el, i) => el.classList.toggle('on', i < S.outs));
  $('hRun').textContent = S.runs; $('hScore').textContent = fmtN(S.score);
}
let sayTm = 0;
function say(big, cls, small) { const el = $('say'); el.className = cls || ''; el.innerHTML = `<b>${big}</b>` + (small ? `<small>${small}</small>` : ''); clearTimeout(sayTm); sayTm = setTimeout(() => { el.innerHTML = ''; }, cls === 'hr' ? 1900 : 1150); }
function band(small, title, desc, ms, fn) { const b = $('band'); $('bandS').textContent = small; $('bandT').textContent = title; $('bandD').textContent = desc; b.className = ''; b.hidden = false; later(ms - 300, () => { b.className = 'bye'; }); later(ms, () => { b.hidden = true; fn && fn(); }); }

// ---------- 문제 띄우기 ----------
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function showQ(q) {
  const qb = $('qb'); qb.classList.add('out'); void qb.offsetWidth; qb.classList.remove('out');
  $('qCat').textContent = q.catKo; $('qCat').className = 'cat ' + q.cat; $('qNo').textContent = S.bat + '번 타자';
  const c = $('qCombo'); c.hidden = S.combo < 2; if (S.combo >= 2) { c.textContent = S.combo + '연속!'; }
  const qt = $('qText'); qt.className = 'qtext' + (q.wordy ? ' w' : ''); qt.textContent = q.text;
  const a = $('ans'); a.className = 'pick' + (q.wordy ? ' w' : '');
  a.innerHTML = q.choices.map((ch, i) => `<button class="ab" style="--i:${i}" data-v="${esc(ch)}"><em>${i + 1}</em>${esc(ch)}</button>`).join('');
}

// ---------- 한 타석 ----------
function nextPitch() {
  if (NB || S.phase === 'over' || S.phase === 'title') return;   // [D36-01] 대결 중에는 nbRound 가 다음 문제를 냄
  if (S.outs >= 3 || S.bat >= MAXBAT) return endInning();
  const cat = CATS[S.bat % CATS.length]; S.bat++; S.nQ++;
  const q = S.q = QD.make('pick', cat, Math.min(3, S.inn + 1));
  q.flight = Math.round((Math.max(PITCH.min, PITCH.base - PITCH.step * (S.bat - 1) - 450 * Math.min(S.inn, 2)) + EXTRA[cat]) * TSCALE); q.limit = WIND + q.flight; q.t0 = T;
  S.pitPrev = { tile: pitTile(), t: T }; S.phase = 'windup'; S.phaseT = T; S.ball = null; S.hit = null; S.res = null; S.lock = false; S.quick = false;
  if (S.swing && T - S.swing.t > 900) S.swing = null;
  showQ(q); AU.tick();
}
function release() { S.phase = 'flight'; S.ball = { rel: T, T: S.quick ? FF : S.q.flight, u0: null }; AU.whoosh(); }
function ballU() { const b = S.ball; if (!b) return 0; if (DEMO === 'play') return +(QS.get('u') || .9); if (b.u0 != null) return b.u0 + (1 - b.u0) * easeIn(clamp((T - b.ffT) / b.ffD, 0, 1)) + (b.gone ? clamp((T - b.gone) / 130, 0, 1) * .14 : 0); return (T - b.rel) / b.T; }

function answer(val, el) {
  if (S.paused || S.lock || !S.q || (S.phase !== 'windup' && S.phase !== 'flight')) return;
  const q = S.q; AU.unlock();
  if (NB) return nbAnswer(val, el, q);   // [D36-01] 친구랑 퀴즈 배틀
  const ok = val === q.ans;
  [...$('ans').children].forEach(b => { if (b.dataset.v === q.ans) b.classList.add('right'); else if (b === el) b.classList.add('wrong'); else b.classList.add('dim'); });
  if (!ok) S.miss.push({ cat: q.cat, text: q.text, ans: q.ans, mine: val });
  const k = clamp((T - q.t0) / q.limit, 0, 1);
  resolve(ok ? { kind: 'hit', tier: k < .3 ? 4 : k < .5 ? 3 : k < .7 ? 2 : 1 } : { kind: 'out', why: '헛스윙!' });
}
function timeout() {
  const q = S.q; S.lock = true; $('ans').classList.add('lock');
  [...$('ans').children].forEach(b => b.classList.add(b.dataset.v === q.ans ? 'right' : 'dim'));
  S.miss.push({ cat: q.cat, text: q.text, ans: q.ans, mine: '' });
  S.res = { kind: 'out', swing: false, why: '시간 초과!' }; impact();
}
function resolve(R) {
  S.lock = true; S.res = R; $('ans').classList.add('lock');
  let wait = FF;
  if (S.phase === 'windup') { const left = 120; S.phaseT = T - WIND + left; S.quick = true; wait = left + FF; }
  else { const b = S.ball; b.u0 = ballU(); b.ffT = T; b.ffD = FF; }
  if (R.swing !== false) S.swing = { t: T + wait - FF, lead: FF, from: batNow(), stop: R.kind === 'hit' ? (R.tier === 4 ? 130 : 70) : 0, miss: R.kind === 'out' };
  later(wait, impact);
}
function advance(n) { const b = S.bases; let r = 0;
  for (let i = 2; i >= 0; i--) if (b[i]) { b[i] = 0; if (i + n >= 3) r++; else b[i + n] = 1; } if (n >= 4) r++; else b[n - 1] = 1;
  S.runs += r; S.innRuns[S.inn] = (S.innRuns[S.inn] || 0) + r; return r; }
function impact() {
  const R = S.res; if (!R || !inGame()) return;
  if (S.ball && S.ball.u0 == null) { S.ball.u0 = 1; S.ball.ffT = T; S.ball.ffD = 1; }
  if (R.kind === 'hit') {
    const tr = TIER[R.tier], stop = R.tier === 4 ? 130 : 70, runs = advance(R.tier);
    S.combo++; S.best = Math.max(S.best, S.combo); S.nOK++; S.hits[R.tier]++;
    const pts = tr.pts + runs * 300 + (NB ? 0 : S.combo * 20); if (!NB) S.score += pts;   // [D36-01] 대결 점수는 방장이 계산해 보내 줌 (같은 식)
    const dir = Math.random() < .5 ? -1 : 1, z = V.zone, t4 = R.tier === 4;
    const to = t4 ? { x: W * .5 + dir * W * rnd(.08, .26), y: Math.max(VH * .1, V.wallY - VH * .2) } : R.tier === 3 ? { x: W * .5 + dir * W * .36, y: V.wallY + (V.mound.y - V.wallY) * .12 } : R.tier === 2 ? { x: W * .5 + dir * W * .22, y: V.wallY + (V.mound.y - V.wallY) * .45 } : { x: V.mound.x + dir * W * .2, y: V.mound.y - (V.mound.y - V.wallY) * .1 };
    S.hit = { t0: T + stop, tier: R.tier, from: { x: z.x, y: z.y }, to, dur: [0, 850, 1050, 1250, 1750][R.tier], arc: [0, .05, .16, .22, .3][R.tier] * VH, at: T };
    S.phase = 'hit'; trail.length = 0; sparks(z.x, z.y, t4 ? 26 : 14, t4); cam.shake = t4 ? 14 : 7; flash(t4 ? .55 : .22); AU.crack(t4); vib(t4 ? [30, 40, 60] : 25);
    if (S.ball) S.ball.dead = true;
    later(stop, () => { say(tr.ko, tr.cls, NB ? `${(R.ms / 1000).toFixed(2)}초 · 제일 빨랐어요!  +${fmtN(pts)}` : (runs ? runs + '점 득점!  ' : '') + '+' + fmtN(pts)); hud(); AU.good(R.tier); if (t4) { cam.tz = 1.07; cam.ty = VH * .05; AU.cheer(); } else if (runs) AU.cheer(.35); });
    if (t4) { later(stop + 1150, () => fireworks(to.x, to.y)); later(stop + 1400, () => fireworks(to.x - W * .2, to.y + VH * .05)); later(stop + 1600, () => fireworks(to.x + W * .2, to.y + VH * .03)); }
    later(stop + S.hit.dur + (t4 ? 550 : 150), () => { cam.tz = 1; cam.ty = 0; nextPitch(); });
  } else {
    S.combo = 0; if (!NB) S.outs++; if (S.ball) S.ball.gone = T; S.phase = 'after'; cam.shake = 4; AU.out(); AU.mitt(); vib([60, 50, 60]);
    if (NB) { say(R.big, 'out', R.why); hud(); return; }   // [D36-01] 대결: 아웃 없음, 누가 쳤는지 보여 줌
    say('아웃!', 'out', R.why + '  정답 ' + S.q.ans); hud(); later(S.outs >= 3 ? 1400 : 1350, nextPitch);
  }
}
function endInning() {
  S.phase = 'change'; $('qb').classList.add('out'); $('ans').innerHTML = '';
  if (S.inn >= INNINGS - 1) return band('경기 끝', '게임 셋!', '오늘 ' + S.runs + '점 냈어요', 1500, endGame);
  band(S.outs >= 3 ? '쓰리 아웃' : '타자 일순', '체인지!', (S.inn + 1) + '회 끝 · ' + (S.innRuns[S.inn] || 0) + '점', 1400, () => startInning(S.inn + 1));
}
function startInning(i) {
  S.inn = i; S.outs = 0; S.bases = [0, 0, 0]; S.bat = 0; S.swing = null; S.ball = null; S.hit = null; S.innRuns[i] = 0;
  hud(); S.phase = 'intro';
  band((i + 1) + '회 공격', i === INNINGS - 1 ? '마지막 이닝!' : i ? '공이 더 빨라져요' : '플레이 볼!', CATS.map(c => CAT_KO[c]).join(' · '), 1700, nextPitch);
}
function startGame() {
  if (NB) return;
  AU.unlock(); wakeOn(); queue = []; S.paused = false;
  Object.assign(S, { outs: 0, bases: [0, 0, 0], runs: 0, score: 0, combo: 0, best: 0, nQ: 0, nOK: 0, bat: 0, hits: [0, 0, 0, 0, 0], miss: [], innRuns: [] });
  showScr(null); $('ui').hidden = false; $('qb').classList.add('out'); $('say').innerHTML = ''; startInning(0);
}

// ---------- 창 (타이틀 · 결과 · 멈춤 · 설정) ----------
function showScr(html, cls) { const o = $('ov'); if (html == null) { o.hidden = true; o.innerHTML = ''; return; } o.className = cls || ''; o.innerHTML = html; o.hidden = false; o.scrollTop = 0; }
const hiScore = () => +LS.get('hi.' + MODE, 0) || 0;
function showTitle() {
  S.phase = 'title'; S.paused = false; queue = []; $('ui').hidden = true; $('nbBar').hidden = true; $('band').hidden = true; S.ball = null; S.hit = null; S.swing = null; S.q = null; S.inn = 0; layout(); wakeOff();
  const hi = hiScore();
  showScr(`<div class="qcard title">
    <div class="t-top"><a class="pill" href="../">‹ 게임 모음</a><button class="pill ic" data-act="set" aria-label="설정">⚙</button></div>
    <small class="en">SPEED QUIZ AT BAT</small><h1 class="logo">계산하는<br>타자</h1><p class="qsub">정답 공을 골라 쳐라!</p>
    <ul class="how"><li><i>1</i><span>투수가 던지면 <b>전광판에 문제</b>가 떠요</span></li><li><i>2</i><span>아래 공 3개 중 <b>정답</b>을 톡</span></li><li><i>3</i><span><b>빨리</b> 맞힐수록 안타 → 2루타 → 홈런</span></li></ul>
    <button class="qgo" data-act="start">▶ 경기 시작</button>
    <div class="t-row"><button class="qsec" data-act="rank">🏆 순위</button><button class="qsec" data-act="help">❓ 자세한 규칙</button></div>
    ${netShown() ? '<button class="qvs" data-act="vs">🤝 친구랑 퀴즈 배틀<small>폰 여러 대로 2~' + NC.max + '명 · 먼저 맞힌 사람이 안타</small></button>' : ''}
    <p class="qnote">${CATS.map(c => CAT_KO[c]).join(' · ')}이 차례로 나와요 · ${INNINGS}회까지<br>틀리거나 늦으면 아웃 · 쓰리 아웃이면 체인지${hi ? `<br>이 기기 최고 <b>${fmtN(hi)}점</b>` : ''}</p></div>`, 'title');
}
function showHelp() {
  showScr(`<div class="qcard help"><h2>자세한 규칙</h2>
    <dl>
      <dt>⚾ 문제</dt><dd>타순마다 ${CATS.map(c => CAT_KO[c]).join(' → ')} 차례로 나와요. 이닝이 갈수록 계산이 조금씩 어려워져요.</dd>
      <dt>⏱ 빠르기</dt><dd>전광판 아래 띠에서 공이 움직여요. <b>홈런 칸</b>에서 맞히면 홈런, 늦을수록 3루타 · 2루타 · 안타. 끝까지 못 고르면 아웃이에요.</dd>
      <dt>🏃 득점</dt><dd>주자가 홈에 들어오면 1점마다 +300점. 연속으로 맞히면 보너스가 커져요.</dd>
      <dt>🔁 체인지</dt><dd>쓰리 아웃이거나 ${MAXBAT}명이 다 치면 다음 이닝. 이닝이 바뀔 때마다 공이 빨라져요. ${INNINGS}회가 끝나면 경기 끝!</dd>
      <dt>🏆 순위</dt><dd>로그인하면 팀 순위에 올라가요. 모두 같은 규칙이라 아이 · 부모 누구나 같은 조건으로 겨뤄요.</dd>
      <dt>⌨ PC</dt><dd>키보드 1 · 2 · 3 으로도 고를 수 있어요.</dd>
    </dl><button class="qgo" data-act="title">알겠어요</button></div>`);
}
function showSet() {
  const row = (k, ic, t, d) => `<button class="tg${OPT[k] ? ' on' : ''}" data-opt="${k}"><span>${ic}</span><b>${t}<small>${d}</small></b><i></i></button>`;
  showScr(`<div class="qcard set"><h2>설정</h2>${row('sfx', '🔊', '효과음', '배트 · 정답 · 아웃 소리')}${row('crowd', '📣', '관중 함성', '홈런 · 득점 때 함성')}${row('vib', '📳', '진동', '맞히거나 아웃일 때 (휴대폰)')}
    <p class="qnote">점수에 영향을 주는 설정은 없어요 · 모두 같은 조건</p><button class="qgo" data-act="title">닫기</button></div>`);
}
function pause(auto) {
  if (NB) { if (!auto) nbAsk(); return; }   // [D36-01] 대결 중에는 멈추지 않음 (친구들이 기다림) → 나갈지 물어봄
  if (!inGame() || S.paused) return; S.paused = true; wakeOff();
  showScr(`<div class="qcard pause"><h2>잠깐 멈춤</h2><p class="qsub">${S.inn + 1}회 · ${S.outs}아웃 · ${fmtN(S.score)}점</p>
    <button class="qgo" data-act="resume">▶ 계속하기</button><button class="qsec" data-act="quit">그만하고 처음 화면으로</button>${auto ? '<p class="qnote">화면을 벗어나서 멈췄어요</p>' : ''}</div>`);
}
function resume() { if (!S.paused) return; showScr(null); S.paused = false; lastNow = 0; wakeOn(); AU.unlock(); }
function endGame() {
  S.phase = 'over'; AU.fanfare(); AU.cheer(.5); wakeOff(); $('ui').hidden = true;
  const acc = S.nQ ? Math.round(S.nOK / S.nQ * 100) : 0, prev = hiScore(), hi = Math.max(S.score, prev), gr = gradeOf(S.score);
  if (!DEMO && S.score > prev) LS.set('hi.' + MODE, S.score);
  const miss = S.miss.slice(-8).map(m => `<li><em class="cat ${m.cat}">${CAT_KO[m.cat]}</em><span>${esc(m.text.replace(' = ?', ''))}</span><b>${esc(m.ans)}</b>${m.mine ? `<s>${esc(m.mine)}</s>` : '<s class="late">시간 초과</s>'}</li>`).join('');
  showScr(`<div class="qcard result"><small class="en">GAME SET</small>
    <div class="rtop"><div class="grade g${gr[0]}">${gr[0]}</div><div><div class="qrs">${fmtN(S.score)}<small> 점</small></div><p class="gtx">${gr[2]}</p></div></div>
    ${!DEMO && S.score > prev && prev > 0 ? '<p class="newhi">🎉 이 기기 최고 기록!</p>' : ''}
    <div class="sb">${Array.from({ length: INNINGS }, (_, i) => `<span><small>${i + 1}회</small><b>${S.innRuns[i] || 0}</b></span>`).join('')}<span class="t"><small>합계</small><b>${S.runs}</b></span></div>
    <div class="qgrid"><div><small>정답</small><b>${S.nOK} / ${S.nQ}</b></div><div><small>정답률</small><b>${acc}%</b></div><div><small>최고 연속</small><b>${S.best}</b></div></div>
    <div class="qhits"><span>홈런 <b>${S.hits[4]}</b></span><span>3루타 <b>${S.hits[3]}</b></span><span>2루타 <b>${S.hits[2]}</b></span><span>안타 <b>${S.hits[1]}</b></span></div>
    ${miss ? `<details class="miss"><summary>틀린 문제 다시 보기 (${S.miss.length})</summary><ul>${miss}</ul></details>` : '<p class="perfect">틀린 문제 없음! 완벽해요</p>'}
    <button class="qgo" data-act="start">다시 하기</button><div class="t-row"><button class="qsec" data-act="rank">🏆 순위</button><button class="qsec" data-act="title">처음 화면</button></div>
    <p class="qnote">이 기기 최고 ${fmtN(hi)}점</p></div>`, 'result');
  if (!DEMO && window.DYRank) setTimeout(() => DYRank.submit({ score: S.score, mode: MODE }), 900);   // 팀 순위 · 기기 순위 (rank.js)
}
function openRank() { if (window.DYRank) DYRank.open({ mode: MODE }); }
$('ov').addEventListener('click', e => {
  const t = e.target.closest('[data-opt]'); if (t) { const k = t.dataset.opt; OPT[k] = !OPT[k]; LS.set('opt', OPT); t.classList.toggle('on', OPT[k]); AU.unlock(); if (k === 'vib' && OPT.vib) vib(40); if (k === 'sfx' && OPT.sfx) AU.good(2); return; }
  const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
  if (a === 'start') startGame(); else if (a === 'title') showTitle(); else if (a === 'help') showHelp(); else if (a === 'set') showSet(); else if (a === 'rank') openRank();
  else if (a === 'resume') resume(); else if (a === 'quit') showTitle();
  else if (a === 'vs') netOpen(); else if (a === 'nbagain') { if (NB) NB.ses.toLobby(); } else if (a === 'nbquit') nbQuit(); else if (a === 'nbstay') { if (NB && !NB.over) showScr(null); }
});
$('bBack').addEventListener('click', () => pause(false));
document.addEventListener('visibilitychange', () => { if (document.hidden && inGame()) pause(true); });
$('ans').addEventListener('pointerdown', e => { const b = e.target.closest('[data-v]'); if (!b) return; e.preventDefault(); b.classList.add('dn'); setTimeout(() => b.classList.remove('dn'), 120); answer(b.dataset.v, b); });
addEventListener('keydown', e => {
  if (S.paused) { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); resume(); } return; }
  if (inGame() && e.key === 'Escape') return pause(false);
  const q = S.q; if (!q || S.lock || !inGame()) { if ((e.key === 'Enter' || e.key === ' ') && !$('ov').hidden && $('ov').querySelector('[data-act="start"]') && !document.querySelector('.dyr:not([hidden])')) { e.preventDefault(); startGame(); } return; }
  if ('123'.includes(e.key)) { const b = $('ans').children[+e.key - 1]; if (b) answer(b.dataset.v, b); }
});

// =====================================================================
// [D36-01] 친구랑 퀴즈 배틀 (폰 여러 대로 2~6명 · 연결과 대기실은 ../net.js 의 DYNet)
//   방장이 정한 씨앗으로 모든 폰에 같은 문제가 같은 순서로 · 같은 순간에 뜸
//   각자 폰이 「문제가 뜬 뒤 몇 초 만에 눌렀나」를 재서 방장에게 보냄 → 정답 중 가장 빠른 사람이 안타 (연결이 느려도 공평)
//   방장 폰이 판정하고 점수표를 모두에게 보냄 · 한 사람당 한 번만 고를 수 있음 · 팀 순위와 기기 최고 기록에는 넣지 않음
// =====================================================================
const NC = Object.assign({ on: true, rounds: 10, max: 6 }, CFG.net || {});
const NET_ON = !!window.DYNet && (NC.on === true || QS.has('vs') || QS.has('room'));
const netShown = () => NET_ON && window.DYNet.enabled();
let NB = null;   // 배틀 중이면 { ses, list, r, sc, hits, base, got, mine, res, over }
const tierOf = k => k < .3 ? 4 : k < .5 ? 3 : k < .7 ? 2 : 1;
const nbName = id => { const p = NB && NB.ses.players.find(x => x.id === id); return p ? p.name : '친구'; };
function netOpen(code) {
  AU.unlock();
  window.DYNet.lobby({
    game: 'quiz', title: '친구랑 퀴즈 배틀', icon: '🧠', min: 2, max: clamp(NC.max | 0 || 6, 2, 8), join: code, countText: '전광판을 잘 봐요!',
    rules: `<b>같은 문제</b>가 모든 폰에 동시에 떠요. 정답을 <b>가장 먼저</b> 누른 사람만 안타! 빠를수록 홈런이에요. 한 문제에 한 번만 고를 수 있어요. ${NC.rounds}문제 뒤 점수가 가장 높은 사람이 우승.`,
    setup: () => ({ seed: 1 + Math.floor(Math.random() * 2e9), n: NC.rounds }),
    onCount: () => AU.tick(),
    onStart: netStart,
    onLobby: () => { NB = null; showTitle(); },
    onExit: () => { NB = null; showTitle(); }
  });
}
function netStart(ses) {
  const N = clamp(ses.setup.n | 0 || NC.rounds, 5, 20);
  QD.setSeed((ses.setup.seed >>> 0) || 1);
  const list = []; for (let i = 0; i < N; i++) list.push(QD.make('pick', CATS[i % CATS.length], Math.min(3, 1 + Math.floor(i * 3 / N))));
  QD.setSeed(0);
  NB = { ses, list, myOk: 0, r: -1, sc: {}, hits: {}, base: {}, got: {}, mine: null, res: null, over: false, deadline: 0 };
  ses.players.forEach(p => { NB.sc[p.id] = 0; NB.hits[p.id] = 0; NB.base[p.id] = [0, 0, 0]; });
  const mine = () => NB && NB.ses === ses;
  ses.on('a', (m, id) => { if (mine() && ses.isHost && m) nbGot(id, m); });
  ses.on('res', (m, id) => { if (mine() && !ses.isHost && m) nbRes(m); });
  ses.on('left', id => { if (!mine()) return; nbBar(); if (ses.isHost) nbCheck(); else if (ses.hostGone && !NB.over) nbEnd(true); });
  AU.unlock(); wakeOn(); queue = []; S.paused = false;
  Object.assign(S, { inn: 0, outs: 0, bases: [0, 0, 0], runs: 0, score: 0, combo: 0, best: 0, nQ: 0, nOK: 0, bat: 0, hits: [0, 0, 0, 0, 0], miss: [], innRuns: [0], swing: null, ball: null, hit: null, res: null });
  showScr(null); $('ui').hidden = false; $('qb').classList.add('out'); $('say').innerHTML = ''; $('nbBar').hidden = false; hud(); nbBar(); S.phase = 'intro';
  band('친구랑 퀴즈 배틀', '플레이 볼!', `${N}문제 · 먼저 맞힌 사람이 안타`, 1700, () => nbRound(0));
}
function nbRound(i) {
  if (!NB || NB.over || i <= NB.r) return;
  NB.r = i; NB.got = {}; NB.mine = null; NB.res = null;
  const q = S.q = NB.list[i];
  q.flight = Math.round((Math.max(PITCH.min, PITCH.base - 500 - 170 * i) + EXTRA[q.cat]) * TSCALE); q.limit = WIND + q.flight; q.t0 = T;
  S.bat = i + 1; S.nQ = i + 1;
  S.pitPrev = { tile: pitTile(), t: T }; S.phase = 'windup'; S.phaseT = T; S.ball = null; S.hit = null; S.res = null; S.lock = false; S.quick = false;
  if (S.swing && T - S.swing.t > 900) S.swing = null;
  showQ(q); $('qNo').textContent = `${i + 1} / ${NB.list.length}번 문제`; $('qCombo').hidden = true; hud(); AU.tick();
  if (NB.ses.isHost) NB.deadline = T + q.limit + 1500;   // 못 고른 친구는 이만큼 기다린 뒤 판정
}
function nbAnswer(val, el, q) {
  const ok = val === q.ans, ms = Math.max(1, Math.round(T - q.t0));
  S.lock = true; $('ans').classList.add('lock');
  [...$('ans').children].forEach(b => b.classList.add(b === el ? (ok ? 'right' : 'wrong') : 'dim'));
  if (!ok) S.miss.push({ cat: q.cat, text: q.text, ans: q.ans, mine: val }); else NB.myOk++;
  NB.mine = { r: NB.r, ok, ms };
  say(ok ? '정답!' : '땡!', ok ? 'h1' : 'out', ok ? `${(ms / 1000).toFixed(2)}초 · 친구들을 기다려요` : '이번 공은 놓쳤어요');
  vib(ok ? 25 : [40, 40, 40]); if (ok) AU.good(1); else AU.out();
  nbSend(NB.mine);
}
function nbSend(m) { if (NB.ses.isHost) nbGot(NB.ses.me, m); else NB.ses.send('a', m); }
function nbUpdate() {
  if (!NB || NB.over) return;
  const b = S.ball;
  if (b && NB.mine && b.u0 == null && !S.res) { b.u0 = Math.min(.97, ballU()); b.ffT = T; b.ffD = 9000; }   // 다 고르고 판정 기다리는 동안 공이 아주 천천히
  if (S.phase === 'flight' && !S.res && !NB.mine && ballU() >= 1) {   // 못 고름
    S.lock = true; $('ans').classList.add('lock'); [...$('ans').children].forEach(x => x.classList.add('dim'));
    S.miss.push({ cat: S.q.cat, text: S.q.text, ans: S.q.ans, mine: '' });
    NB.mine = { r: NB.r, ok: false, ms: null }; if (b) b.gone = T; S.phase = 'after'; AU.mitt(); say('시간 초과!', 'out', '판정을 기다려요'); nbSend(NB.mine);
  }
  if (NB.ses.isHost && !NB.res && NB.deadline && T > NB.deadline) nbDecide();
}
function nbGot(id, m) {   // 방장만
  if (!NB || NB.res || m.r !== NB.r || NB.got[id]) return;
  NB.got[id] = { ok: !!m.ok, ms: m.ok && m.ms > 0 && m.ms < 60000 ? m.ms | 0 : null };
  nbCheck();
}
function nbCheck() {
  if (!NB || !NB.ses.isHost || NB.res || NB.r < 0) return;
  if (NB.ses.players.every(p => p.left || NB.got[p.id])) nbDecide();
}
function nbAdv(b, n) { let r = 0; for (let i = 2; i >= 0; i--) if (b[i]) { b[i] = 0; if (i + n >= 3) r++; else b[i + n] = 1; } if (n >= 4) r++; else b[n - 1] = 1; return r; }
function nbDecide() {   // 방장만: 정답 중 가장 빠른 사람이 안타
  const q = S.q; let win = null, best = 1e9;
  for (const id in NB.got) { const a = NB.got[id]; if (a.ok && a.ms != null && a.ms < best) { best = a.ms; win = id; } }
  const tier = win ? tierOf(best / q.limit) : 0;
  if (win) { if (!NB.base[win]) NB.base[win] = [0, 0, 0]; const runs = nbAdv(NB.base[win], tier); NB.sc[win] = (NB.sc[win] || 0) + TIER[tier].pts + runs * 300; NB.hits[win] = (NB.hits[win] || 0) + 1; }
  const res = { r: NB.r, win, tier, ms: win ? best : 0, got: NB.got, sc: NB.sc, hits: NB.hits };
  NB.ses.send('res', res); nbRes(res);
}
function nbRes(m) {
  if (!NB || NB.over) return;
  if (m.r > NB.r) nbRound(m.r);          // 이 폰이 뒤처졌으면 그 문제로 건너뜀
  if (m.r !== NB.r || NB.res) return;
  NB.res = m; NB.sc = m.sc || NB.sc; NB.hits = m.hits || NB.hits;
  const me = NB.ses.me, q = S.q, my = (m.got || {})[me], t4 = TIER[m.tier];
  [...$('ans').children].forEach(b => { if (b.dataset.v === q.ans) { b.classList.remove('dim'); b.classList.add('right'); } });
  S.lock = true; $('ans').classList.add('lock');
  if (m.win === me) { S.score = NB.sc[me] || 0; resolve({ kind: 'hit', tier: m.tier, ms: m.ms }); }
  else {
    const late = my && my.ok && my.ms != null && m.win ? `  나는 ${(my.ms / 1000).toFixed(2)}초 · ${((my.ms - m.ms) / 1000).toFixed(2)}초 늦었어요` : '';
    const R = m.win ? { kind: 'out', big: `${nbName(m.win)} ${t4.ko}`, why: `정답 ${q.ans} · ${(m.ms / 1000).toFixed(2)}초${late}` } : { kind: 'out', big: '아무도 못 쳤어요', why: '정답 ' + q.ans };
    if (my && my.ok) R.swing = false;      // 맞혔지만 늦음 → 방망이를 내지 않고 지켜봄
    if (S.phase === 'after' || !S.ball && S.phase !== 'windup') { S.res = R; impact(); } else resolve(R);
    if (m.win && my && my.ok) AU.tick();
  }
  nbBar(m.win);
  const last = m.r >= NB.list.length - 1;
  later(m.tier === 4 && m.win === me ? 3000 : 2700, () => { if (!NB || NB.over) return; if (last) nbEnd(false); else nbRound(m.r + 1); });
}
function nbRows() {   // 점수 → 안타 수 순. 둘 다 같으면 같은 등수
  const rows = NB.ses.players.map(p => ({ id: p.id, name: p.name, me: !!p.me, left: !!p.left, sc: NB.sc[p.id] || 0, hits: NB.hits[p.id] || 0 }))
    .sort((a, b) => b.sc - a.sc || b.hits - a.hits || (a.left - b.left));
  rows.forEach(x => { x.rank = 1 + rows.filter(y => y.sc > x.sc || (y.sc === x.sc && y.hits > x.hits)).length; });
  return rows;
}
function nbBar(hot) {
  if (!NB) return; const rows = nbRows();
  $('nbBar').innerHTML = rows.map(x => `<span class="${x.me ? 'me' : ''}${x.left ? ' off' : ''}${x.id === hot ? ' hot' : ''}${x.rank === 1 ? ' top' : ''}"><i>${x.rank}</i>${esc(x.name)}<b>${fmtN(x.sc)}</b></span>`).join('');
}
function nbEnd(hostGone) {
  if (!NB || NB.over) return; NB.over = true; queue = []; S.phase = 'over'; S.ball = null; S.hit = null; wakeOff(); $('ui').hidden = true; $('nbBar').hidden = true;
  const rows = nbRows(), meRow = rows.find(x => x.me) || { rank: rows.length }, me = meRow.rank, ties = rows.filter(x => x.rank === 1).length, won = !hostGone && me === 1 && ties === 1 && rows[0].sc > 0;
  NB.ses.record(won); AU.fanfare(); if (won) AU.cheer(.6);
  const medal = ['🥇', '🥈', '🥉'], host = NB.ses.isHost, gone = hostGone || NB.ses.hostGone;
  showScr(`<div class="qcard result nbres"><small class="en">QUIZ BATTLE</small><h2>${hostGone ? '방장이 나갔어요' : won ? '🏆 우승!' : me === 1 ? '공동 1등!' : me + '등'}</h2>
    <ol class="nbl">${rows.map(x => `<li class="${x.me ? 'me' : ''}${x.left ? ' off' : ''}"><i>${x.rank <= 3 ? medal[x.rank - 1] : x.rank}</i><span>${esc(x.name)}${x.me ? '<em>나</em>' : ''}${x.left ? '<em class="o">나감</em>' : ''}</span><small>안타 ${x.hits}</small><b>${fmtN(x.sc)}</b></li>`).join('')}</ol>
    <p class="qnote">내 정답 ${NB.myOk} / ${NB.list.length} · 이 기기 대결 전적 ${(window.DYNet.record('quiz') || {}).g || 0}전 ${(window.DYNet.record('quiz') || {}).w || 0}승</p>
    ${gone ? '' : `<button class="qgo" data-act="nbagain">${host ? '한 판 더 (모두 대기실로)' : '대기실로'}</button>`}
    <button class="qsec" data-act="nbquit">대결 나가기</button>
    <p class="qnote">${gone ? '다시 하려면 방을 새로 만들어요' : host ? '「한 판 더」를 누르면 모두 대기실로 모여요' : '방장이 「한 판 더」를 누르면 다시 시작해요'}</p></div>`, 'result');
}
function nbAsk() { if (!NB || NB.over) return; showScr(`<div class="qcard pause"><h2>대결에서 나갈까요?</h2><p class="qsub">나가도 친구들은 계속해요</p><button class="qgo" data-act="nbstay">▶ 계속하기</button><button class="qsec" data-act="nbquit">나가기</button></div>`); }
function nbQuit() { const s = NB && NB.ses; $('nbBar').hidden = true; if (s) s.leave(); else showTitle(); }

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
function ballPos(u) {
  const uu = Math.max(0, u), d = Math.max(.6, 18.4 * (1 - uu) + 3), tt = (1 / d - 1 / 21.4) / (1 / 3 - 1 / 21.4), z = V.zone;
  return { x: lerp(V.rel.x, z.x, tt), y: lerp(V.rel.y, z.y, tt) - Math.sin(Math.PI * Math.min(1, uu)) * V.md * .02 * (1 - tt), r: lerp(V.rFar, V.rNear, tt), tt, gy: lerp(V.mound.y, V.plate.y + V.rNear * .5, Math.min(1, tt)) };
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
function sparks(x, y, n, gold) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), v = rnd(.15, .7) * V.md / 1000; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .1 * V.md / 1000, life: 0, max: rnd(260, 620), r: rnd(1.2, 3) * SC, col: gold ? (i % 3 ? '255,205,90' : '255,255,255') : '255,255,255', grav: .0012 * V.md / 400 }); } }
function fireworks(x, y) { const cols = ['255,205,90', '255,110,130', '120,220,255', '190,255,150']; const c = cols[Math.floor(Math.random() * cols.length)]; for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283 + rnd(-.05, .05), v = rnd(.12, .34) * V.md / 1000; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: rnd(700, 1250), r: rnd(1.4, 2.8) * SC, col: i % 5 ? c : '255,255,255', grav: .00022 * V.md / 400, drag: .9985 }); } AU.tone(90, .25, 'sine', .25, -40); AU.noise(.5, 2400, .6, .12); }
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
  const d3 = !!(window.D3 && D3.on);   // [D53] 3D 화면이 켜져 있으면 구장 · 선수 · 공은 view3d.js 가 그리고, 여기서는 반짝이만
  if (d3) { cam.sx = sx; cam.sy = sy; g.clearRect(0, 0, W, H); }
  g.save(); g.translate(W / 2 + sx, VH * .6 + sy); g.scale(z, z); g.translate(-W / 2 + cam.x, -VH * .6 + cam.y);
  if (!d3) g.drawImage(V.im, V.ox, V.oy, V.iw, V.ih);
  if (!d3 && V.oy + V.ih < H) { g.fillStyle = '#0b0705'; g.fillRect(0, V.oy + V.ih - 1, W, H - V.oy - V.ih + 2); }
  drawMotes(dt); if (!d3) { drawPitcher(); drawBatter(); drawPitchBall(); drawHit(); } drawParts(dt);
  g.restore();
  // 화면 가장자리 어둡게 (사진과 글자가 잘 섞이게)
  const vg = g.createLinearGradient(0, 0, 0, VH * .34); vg.addColorStop(0, 'rgba(5,8,15,.62)'); vg.addColorStop(1, 'rgba(5,8,15,0)'); g.fillStyle = vg; g.fillRect(0, 0, W, VH * .34);
  if (flashA > .004) { $('flash').style.opacity = flashA.toFixed(3); flashA *= Math.pow(.8, dt / 16); } else if (flashA) { flashA = 0; $('flash').style.opacity = 0; }
}
function update() {
  for (let i = 0; i < queue.length; i++) if (queue[i].t <= T) { const f = queue[i].fn; queue.splice(i--, 1); f(); }
  if (DEMO === 'play') return;
  if (S.phase === 'windup' && T - S.phaseT >= WIND) release();
  if (NB) nbUpdate();   // [D36-01]
  else if (S.phase === 'flight' && !S.res && ballU() >= 1) timeout();
  if ((S.phase === 'windup' || S.phase === 'flight') && S.q && !S.res) $('qb').style.setProperty('--p', (clamp((T - S.q.t0) / S.q.limit, 0, 1) * 100).toFixed(1) + '%');
}
function frame(now) {
  const dt = Math.min(50, now - (lastNow || now)); lastNow = now;
  if (!S.paused) { T += dt; update(); draw(dt); }
  requestAnimationFrame(frame);
}

// ---------- 시작 ----------
resize(); window.D3WAIT = ready; for (const k of ['d3on', 'd3off']) addEventListener(k, () => { if (S.paused) draw(0); });
if (window.DYRank) DYRank.setup({ game: 'quiz', modes: { [MODE]: CFG.modeKo || '3이닝' }, unit: '점' });
ready.then(() => {
  resize(); $('load').classList.add('off'); setTimeout(() => $('load').remove(), 500); showTitle(); requestAnimationFrame(frame);
  if (DEMO === 'play' || DEMO === 'result') {
    startGame(); queue = []; $('band').hidden = true;
    const inn = clamp(+(QS.get('inn') || 2), 1, INNINGS) - 1; S.inn = inn;
    Object.assign(S, { outs: 1, bases: [1, 0, 1], runs: 5, score: 9480, combo: 4, best: 7, nQ: 17, nOK: 14, bat: +(QS.get('bat') || 1), hits: [0, 5, 3, 2, 4], innRuns: [2, 3, 0].slice(0, inn + 1),
      miss: [{ cat: 'gugu', text: '7 × 8 = ?', ans: '56', mine: '54' }, { cat: 'base', text: '야구공의 빨간 실밥은 몇 땀일까요?', ans: '108땀', mine: '' }, { cat: 'calc', text: '72 ÷ 8 = ?', ans: '9', mine: '8' }] }); hud();
    if (DEMO === 'result') return endGame();
    nextPitch(); S.phase = 'flight'; S.ball = { rel: T - 700, T: 2000, u0: null }; $('qb').style.setProperty('--p', '38%');
  }  if (netShown() && !DEMO) { const c = window.DYNet.roomFromUrl(); if (c) setTimeout(() => netOpen(c), 300); }   // [D36-01] QR(?room=1234)로 들어옴
});
// 자동 플레이 · 점검용
window.__q3 = { S, cam, WIND, ballU, ballPos, batPose, get V() { return V; }, get T() { return T; }, get W() { return W; }, get VH() { return VH; } };
window.__q = { S, get NB() { return NB; }, netOpen, start: startGame, pause, resume, state: () => ({ phase: S.phase, inn: S.inn, outs: S.outs, score: S.score, runs: S.runs, nQ: S.nQ, nOK: S.nOK, paused: S.paused, q: S.q && { text: S.q.text, ans: S.q.ans, cat: S.q.cat, choices: S.q.choices }, lock: S.lock }),
  solve(ok = true) { const q = S.q; if (!q || S.lock) return false; const v = ok ? q.ans : q.choices.find(c => c !== q.ans); answer(v, [...$('ans').children].find(b => b.dataset.v === v)); return true; } };
})();
