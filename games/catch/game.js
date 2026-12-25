/* [D14-01] 나이스 캐치! — 튀어나오는 공을 글러브로 잡는 오리지널 게임 (두더지 잡기 방식만 참고)
   서버 호출 없음(기록은 기기 저장). 팀 캐릭터·이름·색·음악은 config.js 에서 바꿈.
   모드: a 60초 캐치(구멍 9칸) · c 9이닝 도전(오락실 기계) — 하코 선택 「A + C 도전 모드」. config.js modes 로 보여 줄 모드·순서 조절.
   (b 포수 미트는 시안 때 만든 것으로, 주소에 ?v=b 를 붙이면 볼 수 있음) */
(() => {
'use strict';
const CFG = window.CATCH_CONFIG, RULE = CFG.rules, PTS = RULE.points;
const QS = new URLSearchParams(location.search);
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const LS = {
  get(k, d) { try { const v = localStorage.getItem(CFG.storagePrefix + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(CFG.storagePrefix + k, JSON.stringify(v)); } catch (e) {} },
};
const VIEWS = ['a', 'b', 'c'];
const MODES = CFG.preview ? VIEWS : (CFG.modes || ['a']).filter(v => VIEWS.includes(v));   // 타이틀에서 고를 수 있는 모드
// 지금 모드: 주소 ?v= > 지난번에 고른 것 > config defaultView
let VIEW = VIEWS.includes(QS.get('v')) ? QS.get('v') : MODES.includes(LS.get('mode', '')) ? LS.get('mode', '') : (VIEWS.includes(CFG.defaultView) ? CFG.defaultView : 'a');
const SHOT = QS.get('shot');                       // 시안 캡처용: play = 정해진 장면에서 멈춤, result = 결과 화면
document.body.classList.add('v' + VIEW);
const VIEW_INFO = {
  a: { name: '60초 캐치', tag: '60초 동안 많이 잡기', sub: '60초 동안 튀어나오는 공을 많이 잡아요!' },
  b: { name: '포수 미트', tag: '3번 놓치면 끝', sub: '포수가 되어 공을 받아요! 3번 놓치면 끝!' },
  c: { name: '9이닝 도전', tag: '이닝마다 목표 넘기', sub: '이닝마다 목표만큼 잡으면 다음 회로!' },
};

/* ---------- 무작위 (씨앗을 주면 같은 판이 나옴) ---------- */
let seed = QS.has('seed') ? +QS.get('seed') : (Date.now() & 0xfffffff), seed2 = 12345;
function rnd() { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
function rnd2() { seed2 = seed2 + 0x6D2B79F5 | 0; let t = Math.imul(seed2 ^ seed2 >>> 15, 1 | seed2); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const rr = (a, b) => a + (b - a) * rnd();
const easeOutBack = t => { const c = 1.9; t = clamp(t, 0, 1) - 1; return 1 + (c + 1) * t * t * t + c * t * t; };

/* ---------- 그림 불러오기 ---------- */
const IMG = {};
function loadImg(key, url) {
  return new Promise(res => { const i = new Image(); i.onload = () => { IMG[key] = i; res(); }; i.onerror = () => res(); i.src = url; });
}
function loadBg(v) { const P = CFG.photos[v]; return Promise.all([loadImg('bg_t_' + v, P.t), loadImg('bg_w_' + v, P.w)]); }
function loadAll() {
  const A = CFG.art, jobs = [];
  ['ball', 'gold', 'fire', 'iron', 'clock', 'bomb', 'mound', 'chrome', 'panel'].forEach(k => jobs.push(loadImg(k, A[k])));
  A.glove.forEach((u, i) => jobs.push(loadImg('glove' + i, u)));
  A.mitt.forEach((u, i) => jobs.push(loadImg('mitt' + i, u)));
  A.pitcher.forEach((u, i) => jobs.push(loadImg('pit' + i, u)));
  for (const [k, u] of Object.entries(CFG.sprites)) jobs.push(loadImg('bk_' + k, u));
  jobs.push(loadBg(VIEW));
  if (document.fonts && document.fonts.load) jobs.push(document.fonts.load('20px BRGame').catch(() => {}), document.fonts.load('20px CatchKo', '나이스').catch(() => {}));
  return Promise.all(jobs);
}

/* ---------- 소리 (코드로 만드는 효과음·음악) ---------- */
const AU = { ctx: null, master: null, sfxOn: LS.get('sfx', LS.get('snd', true)), bgmOn: LS.get('bgm', LS.get('snd', true)), vibOn: LS.get('vib', true), bgm: null, timer: 0, step: 0, next: 0, nbuf: null, playing: false, el: null };
function auInit() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  try {
    AU.ctx = new C();
    const comp = AU.ctx.createDynamicsCompressor(); comp.connect(AU.ctx.destination);
    AU.master = AU.ctx.createGain(); AU.master.gain.value = 0.9; AU.master.connect(comp);
    AU.bgm = AU.ctx.createGain(); AU.bgm.gain.value = AU.bgmOn ? 0.5 : 0; AU.bgm.connect(AU.master);
    const n = AU.ctx.sampleRate * 0.5, b = AU.ctx.createBuffer(1, n, AU.ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    AU.nbuf = b;
  } catch (e) { AU.ctx = null; }
}
function tone(f, dur, type, vol, at, f2, dest) {
  if (!AU.ctx) return;
  const t = AU.ctx.currentTime + (at || 0), o = AU.ctx.createOscillator(), g = AU.ctx.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest || AU.master); o.start(t); o.stop(t + dur + 0.03);
}
function noise(dur, vol, hp, at, dest) {
  if (!AU.ctx) return;
  const t = AU.ctx.currentTime + (at || 0), s = AU.ctx.createBufferSource(), g = AU.ctx.createGain(), f = AU.ctx.createBiquadFilter();
  s.buffer = AU.nbuf; f.type = 'highpass'; f.frequency.value = hp || 800;
  g.gain.setValueAtTime(vol || 0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest || AU.master); s.start(t); s.stop(t + dur + 0.02);
}
const N = s => 261.63 * Math.pow(2, s / 12);
const SFX = {
  pop() { tone(300, 0.09, 'sine', 0.13, 0, 640); },
  catch() { noise(0.07, 0.4, 700); tone(180, 0.11, 'triangle', 0.32, 0, 85); },
  perfect() { noise(0.07, 0.4, 700); tone(180, 0.11, 'triangle', 0.32, 0, 85); tone(N(19), 0.12, 'triangle', 0.14, 0.03); tone(N(24), 0.16, 'triangle', 0.14, 0.09); },
  gold() { [12, 16, 19, 24].forEach((s, i) => tone(N(s), 0.16, 'triangle', 0.16, i * 0.055)); },
  fire() { noise(0.22, 0.2, 2200); tone(260, 0.2, 'sawtooth', 0.09, 0, 760); },
  clank() { tone(950, 0.05, 'square', 0.1); tone(1420, 0.1, 'square', 0.07, 0.02); },
  wrong() { tone(170, 0.24, 'sawtooth', 0.18, 0, 88); },
  empty() { noise(0.05, 0.14, 380); },
  tick() { tone(1250, 0.04, 'square', 0.06); },
  miss() { tone(320, 0.26, 'triangle', 0.2, 0, 140); },
  fever() { [0, 4, 7, 12, 16, 19].forEach((s, i) => tone(N(12 + s), 0.12, 'square', 0.08, i * 0.05)); },
  clear() { [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => tone(N(12 + s), 0.17, 'triangle', 0.16, i * 0.09)); },
  over() { [7, 4, 0, -5].forEach((s, i) => tone(N(s), 0.3, 'triangle', 0.18, i * 0.2)); },
  start() { tone(N(16), 0.1, 'square', 0.09); tone(N(21), 0.22, 'square', 0.09, 0.12); },
  whoosh() { noise(0.16, 0.1, 1500); },
  boom() { noise(0.34, 0.5, 90); tone(140, 0.36, 'sawtooth', 0.3, 0, 38); tone(70, 0.4, 'sine', 0.3, 0.02, 30); },
  dodge() { tone(N(12), 0.07, 'triangle', 0.1); tone(N(19), 0.1, 'triangle', 0.1, 0.06); },
  clock() { [19, 24].forEach((s, i) => tone(N(s), 0.12, 'square', 0.09, i * 0.08)); },
};
function sfx(n) { if (AU.sfxOn && AU.ctx && !G.mute) SFX[n](); }
function vib(ms) { if (AU.vibOn && !G.mute && !G.bot && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} } }
// 배경 음악: 16분음표 걸음마다 베이스·가락·심벌을 예약
function bgmTick() {
  if (!AU.ctx || !AU.playing) return;
  const M = CFG.music, spb = 60 / M.bpm / 4 / (G.fever > 0 ? 1.12 : 1);
  while (AU.next < AU.ctx.currentTime + 0.12) {
    const at = Math.max(0, AU.next - AU.ctx.currentTime), st = AU.step, bar = Math.floor(st / 16) % M.roots.length, root = M.roots[bar];
    if (st % 4 === 0) tone(N(root - 24), spb * 3.2, 'triangle', 0.2, at, 0, AU.bgm);
    if (st % 8 === 4) noise(0.09, 0.1, 1800, at, AU.bgm);
    if (st % 2 === 0) noise(0.025, 0.035, 6000, at, AU.bgm);
    const ld = M.lead[(st >> 1) % M.lead.length];
    if (st % 2 === 0 && ld != null) tone(N(root + ld), spb * 1.6, 'square', 0.035, at, 0, AU.bgm);
    AU.next += spb; AU.step++;
  }
}
function bgmStart() {
  if (!AU.ctx) return;
  if (CFG.music.bgmUrl) { if (!AU.el) { AU.el = new Audio(CFG.music.bgmUrl); AU.el.loop = true; AU.el.volume = 0.5; } AU.el.muted = !AU.bgmOn; AU.el.play().catch(() => {}); return; }
  AU.playing = true; AU.step = 0; AU.next = AU.ctx.currentTime + 0.1; clearInterval(AU.timer); AU.timer = setInterval(bgmTick, 40);
}
function bgmStop() { AU.playing = false; clearInterval(AU.timer); if (AU.el) AU.el.pause(); }
// 설정: 효과음 · 배경 음악 · 진동을 따로 켜고 끔 (기기가 기억)
function setOpt(k, on) {
  AU[k + 'On'] = on; LS.set(k, on);
  if (k === 'bgm') { if (AU.bgm) AU.bgm.gain.value = on ? 0.5 : 0; if (AU.el) AU.el.muted = !on; }
  if (k === 'vib' && on) vib(30);
  drawOpts();
}
function drawOpts() { [['sfx', '#sSfx'], ['bgm', '#sBgm'], ['vib', '#sVib']].forEach(([k, id]) => { const el = $(id); el.classList.toggle('on', AU[k + 'On']); el.setAttribute('aria-pressed', AU[k + 'On']); }); }

/* ---------- 화면 배치 ---------- */
const cv = $('#cv'), ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1;
const L = { holes: [], hudB: 66, port: true };
const FONT = '"BRGame","CatchKo","Noto Sans KR",sans-serif';
function cover(img, ax, ay) { const s = Math.max(W / img.width, H / img.height), w = img.width * s, h = img.height * s; return { x: (W - w) * ax, y: (H - h) * ay, w, h }; }
function resize() {
  W = innerWidth; H = innerHeight; DPR = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  L.port = H >= W * 1.05;
  const hud = $('#hud'); L.hudB = hud.hidden ? 66 : Math.round(hud.getBoundingClientRect().bottom);
  L.bgImg = IMG[(L.port ? 'bg_t_' : 'bg_w_') + VIEW] || IMG['bg_t_' + VIEW] || IMG['bg_w_' + VIEW];
  ({ a: layA, b: layB, c: layC })[VIEW]();
}
// A: 잔디 위 흙 둔덕 9개 (뒤쪽 줄일수록 작게 = 멀리 보이게)
function layA() {
  const P = CFG.photos.a, HM = CFG.holeMeta.mound;
  L.bg = L.bgImg ? cover(L.bgImg, 0.5, 0) : null;
  const grass = L.bg ? L.bg.y + L.bg.h * (L.port ? P.grassT : P.grassW) : H * 0.25;
  const yT = Math.max(grass + H * 0.03, L.hudB + 10), yB = H - 12 - H * 0.02, SC = L.port ? [0.85, 0.93, 1] : [0.78, 0.89, 1];
  const low = !L.port && H < 520, xg = low ? 1.5 : 1.03;   // 가로로 든 휴대폰: 구멍을 조금 키우고 옆으로 넓게
  const base = Math.min(W * 0.97 / (xg * 2 + 1), (yB - yT) / (low ? 1.9 : 2.3), 270);
  const sz = base * (L.port ? 1.24 : 1.12);
  let y0 = yT + sz * SC[0] * 0.62, y2 = yB - sz * (HM.h / HM.w) * (1 - HM.cy) * 0.92;
  const maxGap = base * 1.6;
  if ((y2 - y0) / 2 > maxGap) { const mid = (y0 + y2) / 2 + H * 0.015; y0 = mid - maxGap; y2 = mid + maxGap; }
  const ys = [y0, y0 + (y2 - y0) * 0.47, y2];
  L.holes = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) L.holes.push({ x: W / 2 + (c - 1) * base * xg * SC[r], y: ys[r], s: sz * SC[r], row: r, kind: 'mound', gx: base * xg * SC[r] / 2, gy: (y2 - y0) / 4 });
}
// C: 오락실 기계 — 판 위에 크롬 구멍 8개 (3·2·3)
function layC() {
  const HM = CFG.holeMeta.chrome;
  L.bg = L.bgImg ? cover(L.bgImg, 0.5, 0.5) : null;
  const low = !L.port && H < 520;                    // 가로로 든 휴대폰: 간판·조작부를 빼고 판을 넓게
  const cw = low ? Math.min(W * 0.82, 700) : Math.min(W, Math.max(300, Math.min(640, (H - L.hudB) * 0.74)));
  document.body.style.setProperty('--cabw', Math.max(cw, Math.min(W, 430)) + 'px');
  L.cab = { x: (W - cw) / 2, w: cw };
  const mh = low ? 0 : clamp(cw * 0.105, 32, 58), top = L.hudB + (low ? 2 : 8), apron = low ? 12 : clamp(H * 0.1, 52, 104);
  const px = L.cab.x + cw * 0.045, pw = cw * 0.91, py = top + mh + (low ? 2 : 10), ph = H - py - apron;
  L.marq = { x: px, y: top, w: pw, h: mh }; L.panel = { x: px, y: py, w: pw, h: ph }; L.apron = { y: py + ph, h: apron };
  const s = Math.min(pw / 3.12, ph / 3 * 1.02), ys = [py + ph * 0.25, py + ph * 0.55, py + ph * 0.85];
  L.holes = [];
  [[1 / 6, 3 / 6, 5 / 6], [2 / 6, 4 / 6], [1 / 6, 3 / 6, 5 / 6]].forEach((cols, r) => cols.forEach(f => L.holes.push({ x: px + pw * f, y: ys[r], s, row: r, kind: 'chrome', gx: pw / 6, gy: ph * 0.15 })));
}
// B: 포수 시점 — 스트라이크 존 9칸, 그 위에 투수
function layB() {
  const P = CFG.photos.b, m = L.port ? P.moundT : P.moundW;
  L.bg = L.bgImg ? cover(L.bgImg, 0.5, 0.5) : null;
  L.mound = L.bg ? { x: L.bg.x + L.bg.w * m[0], y: L.bg.y + L.bg.h * m[1] } : { x: W / 2, y: H * 0.42 };
  L.mound.y = clamp(L.mound.y, L.hudB + H * 0.2, H * 0.5);
  L.pitH = clamp(H * 0.19, 110, 230);
  const zt = L.mound.y + H * 0.04, z = Math.min(W * 0.9, H - zt - 20, 600);
  L.zone = { x: W / 2 - z / 2, y: zt, s: z, c: z / 3 };
  L.holes = [];
}
const cellXY = i => ({ x: L.zone.x + L.zone.c * (i % 3 + 0.5), y: L.zone.y + L.zone.c * (Math.floor(i / 3) + 0.5) });

/* ---------- 게임 상태 ---------- */
const G = { on: false, over: true, paused: false, frozen: false, t: 0, ents: [], fx: [], gloves: [], pops: [], pitches: [], fever: 0, mute: false, bot: 0 };
const M = { x: -999, y: -999, on: false };          // 마우스 위치 (PC에서 글러브가 따라다님)
function reset() {
  Object.assign(G, {
    on: true, over: false, paused: false, frozen: false, t: 0, score: 0, combo: 0, best: 0, caught: 0, gold: 0, perfect: 0, taps: 0, hits: 0, bkHit: 0,
    ents: [], fx: [], gloves: [], pops: [], pitches: [], shake: 0, flash: 0, flashC: '#ff2e55', next: 1.0, lastHole: -1, fever: 0, feverFrom: 0, bot: 0, clocks: 0, tut: null, tipBk: false, bkN: 0, spawnN: 0, dodge: 0, pitchN: 0, bombN: 0, bombHit: 0, tipBomb: false, endT: 0, why: '',
    left: RULE.a.time, lastSec: 99,
    inn: 1, innT: RULE.c.innSec, innCaught: 0, rest: 0, reached: false,
    outs: 0, lv: 0, lvCnt: 0, nextPitch: 1.5, pend: null, pit: { pose: 0, until: 0 }, mitt: { cell: 4, t: -9, got: -9 }, topKm: 0,
  });
}
function mult() { return (G.combo >= 20 ? 3 : G.combo >= 10 ? 2 : G.combo >= 5 ? 1.5 : 1) * (G.fever > 0 ? 2 : 1); }
// 지금 난이도 (구멍 게임)
function diff() {
  if (VIEW === 'a') {
    const el = RULE.a.time - G.left, u = clamp(el / RULE.a.time, 0, 1);
    if (G.fever > 0) return { gap: 0.27, stay: 1.0, maxOn: 5, bk: 0, gold: 0.16, fire: 0, iron: 0, clock: 0 };
    return { gap: lerp(0.92, 0.4, u), stay: lerp(1.5, 0.82, u), maxOn: u < 0.22 ? 2 : u < 0.6 ? 3 : 4, bk: el > RULE.a.trapFrom ? RULE.a.trap : 0, gold: 0.06, fire: el > 20 ? 0.1 : 0, iron: 0, clock: el > 14 && G.clocks < 2 ? 0.035 : 0 };
  }
  const u = (G.inn - 1) / 8;
  return { gap: lerp(0.95, 0.4, u), stay: lerp(1.55, 0.8, u), maxOn: G.inn < 3 ? 2 : G.inn < 6 ? 3 : 4, bk: G.inn >= 2 ? RULE.c.trap : RULE.c.innSec - G.innT > 3 ? RULE.c.trap * 0.75 : 0, gold: 0.06, fire: G.inn >= 5 ? 0.09 : 0, iron: G.inn >= 3 ? 0.1 : 0, clock: 0 };
}
const live = e => e.st === 'live';
function entP(e) {                                  // 구멍 밖으로 얼마나 나왔나 (0~1)
  const t = G.t - e.t0;
  if (e.st === 'ouch') { const q = (G.t - e.ouchT - 0.7) / 0.2; return q <= 0 ? 1 : Math.max(0, 1 - q * q); }
  if (t < e.up) return easeOutBack(t / e.up);
  if (t < e.up + e.stay) return 1;
  const q = (t - e.up - e.stay) / e.down; return q >= 1 ? 0 : 1 - q * q;
}
function spawn() {
  const d = diff();
  if (G.ents.filter(live).length >= d.maxOn) return;
  const free = L.holes.map((h, i) => i).filter(i => i !== G.lastHole && !G.ents.some(e => e.h === i && e.st !== 'gone'));
  if (!free.length) return;
  const hi = free[Math.floor(rnd() * free.length)], r = rnd();
  let type = 'ball', acc = 0;
  for (const k of ['bk', 'gold', 'fire', 'iron', 'clock']) { acc += d[k]; if (r < acc) { type = k; break; } }
  G.spawnN++;
  if (d.bk > 0 && !G.bkN && G.spawnN >= 4) type = 'bk';            // 잡으면 안 되는 친구가 초반에 꼭 한 번은 나오게
  if (type === 'bk' && G.ents.some(e => e.type === 'bk' && e.st !== 'gone')) type = 'ball';
  if (type === 'clock') G.clocks++;
  const stay = d.stay * ({ fire: 0.6, gold: 0.82, bk: 1.1, iron: 1.75, clock: 0.9 }[type] || 1);
  G.ents.push({ h: hi, type, t0: G.t, up: 0.17, stay, down: 0.18, st: 'live', hp: type === 'iron' ? 3 : 1, hitT: -9, ouchT: 0 });
  G.lastHole = hi;
  const h = L.holes[hi]; puff(h.x, h.y, h.kind === 'mound' ? '#a9794a' : '#9ff6ff', 6, h.s * CFG.holeMeta[h.kind].rx);
  if (type === 'bk' && ++G.bkN <= 3) {                             // 처음 몇 번은 「잡지 마요!」 알려 주기
    G.pops.push({ x: h.x, y: h.y - h.s * CFG.holeMeta[h.kind].rx * 2.3, t0: G.t + 0.16, text: '잡지 마요!', color: '#ff8fa5', size: 1.05 });
    if (G.bkN === 1) toast(CFG.team.mascot + '는 우리 편! 톡 하지 말고 그냥 둬요');
  }
  sfx(type === 'fire' ? 'fire' : 'pop');
}
function holeAt(x, y) {
  let best = -1, bd = 1.25;
  L.holes.forEach((h, i) => { const dx = (x - h.x) / h.gx, dy = (y - (h.y - h.s * 0.14)) / h.gy, d = Math.hypot(dx, dy * 0.85); if (d < bd) { bd = d; best = i; } });
  return best;
}
function addScore(base, x, y, label, color) {
  const pts = Math.round(base * mult()); G.score += pts;
  G.pops.push({ x, y, t0: G.t, text: (label ? label + ' ' : '') + '+' + pts, color: color || '#fff', size: 1 });
  bump('#hScore');
}
function comboUp(x, y) {
  G.combo++; G.best = Math.max(G.best, G.combo);
  if (G.combo === 5 || G.combo === 10 || G.combo % 20 === 0) G.pops.push({ x, y, t0: G.t + 0.05, text: G.combo + '연속!', color: '#ffd23f', size: 1.25, up: 1.9 });
  if (VIEW === 'a' && G.fever <= 0 && G.combo - G.feverFrom >= RULE.a.feverAt) { G.fever = RULE.a.feverSec; big('FEVER!', G.net ? '점수 2배!' : '점수 2배 · 공이 쏟아져요', '#ff8a00'); sfx('fever'); vib([30, 40, 30]); G.next = G.t; }
  bump('#hRt');
}
function comboBreak() { G.combo = 0; G.feverFrom = 0; }
function tapHole(hi, x, y) {
  const h = L.holes[hi];
  const e = G.ents.find(e => e.h === hi && live(e) && entP(e) > 0.28);
  const HM = CFG.holeMeta[h.kind], rx = h.s * HM.rx, ry = h.s * HM.h / HM.w * HM.ry;
  const gx = h.x, gy = h.y + ry * 0.45 - rx * 1.84 * 0.42, gs = Math.min(h.s * 0.62, rx * 2.6);
  if (!e) { G.gloves.push({ x: gx, y: gy + gs * 0.2, s: gs, t0: G.t, kind: 'empty' }); comboBreak(); sfx('empty'); return; }
  if (e.type === 'bk') {
    e.st = 'ouch'; e.ouchT = G.t; G.bkHit++; comboBreak(); G.shake = 0.3; G.flash = 0.25; G.flashC = '#ff2e55'; sfx('wrong'); vib(70);
    G.gloves.push({ x: gx, y: gy, s: gs, t0: G.t, kind: 'bonk' });
    if (VIEW === 'a' && !G.net) { G.left = Math.max(0, G.left - 3); G.pops.push({ x: gx, y: gy - gs * 0.5, t0: G.t, text: '-3초', color: '#ff6b85', size: 1.2 }); }
    else if (G.net) { G.score = Math.max(0, G.score - NC.bkPenalty); G.pops.push({ x: gx, y: gy - gs * 0.5, t0: G.t, text: '-' + NC.bkPenalty, color: '#ff6b85', size: 1.2 }); }   // [D36-01] 대결은 시간이 모두 같아야 해서 점수로
    else { G.score = Math.max(0, G.score - 20); G.pops.push({ x: gx, y: gy - gs * 0.5, t0: G.t, text: '-20', color: '#ff6b85', size: 1.2 }); }
    if (!G.tipBk) { G.tipBk = true; toast('앗! ' + CFG.team.mascot + '는 우리 편이에요. 잡지 마요!'); }
    return;
  }
  G.hits++;
  if (e.type === 'iron' && --e.hp > 0) {
    e.hitT = G.t; e.stay += 0.25; sfx('clank'); G.gloves.push({ x: gx, y: gy, s: gs, t0: G.t, kind: 'bonk' });
    G.pops.push({ x: gx, y: gy - gs * 0.45, t0: G.t, text: '깡! ' + e.hp + '번 더', color: '#9fd8ff', size: 0.95 }); stars(gx, gy, '#bfe6ff', 5); return;
  }
  e.st = 'gone'; G.caught++; comboUp(gx, gy - gs * 0.4); vib(e.type === 'gold' ? [12, 40, 12] : 12);
  G.gloves.push({ x: gx, y: gy, s: gs, t0: G.t, kind: 'catch', ball: e.type });
  if (e.type === 'gold') { G.gold++; addScore(PTS.gold, gx, gy - gs * 0.5, '', '#ffd23f'); stars(gx, gy, '#ffd23f', 14); sfx('gold'); }
  else if (e.type === 'fire') { addScore(PTS.fire, gx, gy - gs * 0.5, '', '#ff9a3c'); stars(gx, gy, '#ff9a3c', 10); sfx('catch'); }
  else if (e.type === 'iron') { addScore(PTS.iron, gx, gy - gs * 0.5, '', '#9fd8ff'); stars(gx, gy, '#bfe6ff', 10); sfx('catch'); }
  else if (e.type === 'clock') { G.left += 5; G.pops.push({ x: gx, y: gy - gs * 0.5, t0: G.t, text: '+5초', color: '#7dffb0', size: 1.25 }); stars(gx, gy, '#7dffb0', 10); sfx('clock'); }
  else { addScore(PTS.ball, gx, gy - gs * 0.5); stars(gx, gy, '#ffffff', 6); sfx('catch'); }
  if (VIEW === 'c') {
    G.innCaught++;
    if (!G.reached && G.innCaught >= RULE.c.targets[G.inn - 1]) { G.reached = true; G.pops.push({ x: W / 2, y: L.panel.y + L.panel.h * 0.4, t0: G.t, text: '목표 달성!', color: '#7dffb0', size: 1.6 }); sfx('clock'); }
  }
}
function tapAt(x, y) {
  if (!G.on || G.over || G.paused || G.frozen) return;
  if (VIEW === 'b') return tapB(x, y);
  if (G.rest > 0) return;
  const hi = holeAt(x, y); if (hi < 0) return;
  G.taps++; tapHole(hi, x, y);
}

/* ---------- B: 포수 미트 ---------- */
function bDiff() {
  const lv = G.lv;
  return { T: Math.max(0.6, 1.4 - lv * 0.085), gap: Math.max(0.78, 1.75 - lv * 0.11), fire: lv >= 2 ? 0.13 : 0, curve: lv >= 1 ? 0.16 : 0, gold: 0.07, dbl: lv >= 4 ? 0.22 : 0 };
}
function makePitch() {
  const d = bDiff(), r = rnd(), RB = RULE.b, prev = G.pitches[G.pitches.length - 1]; let type = 'ball';
  if (r < d.fire) type = 'fire'; else if (r < d.fire + d.curve) type = 'curve'; else if (r < d.fire + d.curve + d.gold) type = 'gold';
  G.pitchN++;                                                      // 폭탄 공: 잡으면 아웃, 그냥 보내면 점수 (초반에 꼭 한 번은 나옴)
  if (G.pitchN > RB.bombFrom && !(prev && prev.type === 'bomb') && (rnd() < RB.bomb || (!G.bombN && G.pitchN >= RB.bombFrom + 2))) { type = 'bomb'; G.bombN++; }
  let cell = Math.floor(rnd() * 9), from = cell;
  if (G.pitches.length && G.pitches[G.pitches.length - 1].cell === cell) cell = from = (cell + 1 + Math.floor(rnd() * 8)) % 9;
  if (type === 'curve') { const nb = [cell - 1, cell + 1, cell - 3, cell + 3].filter(n => n >= 0 && n < 9 && (Math.abs(n - cell) === 3 || Math.floor(n / 3) === Math.floor(cell / 3))); from = nb[Math.floor(rnd() * nb.length)]; }
  const km = Math.round((58 + G.lv * 7) * (type === 'fire' ? 1.3 : type === 'curve' ? 0.9 : 1));
  return { type, cell, from, T: d.T * (type === 'fire' ? 0.72 : type === 'curve' ? 1.08 : type === 'bomb' ? 1.05 : 1), t0: 0, st: 'fly', km, n: G.bombN };
}
function pitchTarget(p, u) { const a = cellXY(p.from), b = cellXY(p.cell), k = clamp((u - 0.38) / 0.34, 0, 1), s = k * k * (3 - 2 * k); return { x: lerp(a.x, b.x, s), y: lerp(a.y, b.y, s) }; }
function updB(dt) {
  const d = bDiff();
  if (!G.pend && G.t >= G.nextPitch - 0.5) { G.pend = makePitch(); G.pit = { pose: 1, until: G.nextPitch }; }
  if (G.pend && G.t >= G.nextPitch) {
    const p = G.pend; p.t0 = G.t; G.pitches.push(p); G.pend = null; G.pit = { pose: 2, until: G.t + 0.32 }; sfx(p.type === 'fire' ? 'fire' : 'whoosh');
    if (p.type === 'bomb' && p.n <= 3) {
      const c = cellXY(p.cell); G.pops.push({ x: c.x, y: c.y - L.zone.c * 0.42, t0: G.t + 0.2, text: '잡지 마요!', color: '#ff8fa5', size: 1.05 });
      if (p.n === 1) toast('폭탄 공은 받지 말고 그냥 보내요!');
    }
    G.nextPitch = G.t + (rnd() < d.dbl ? 0.62 : d.gap * rr(0.9, 1.12));
  }
  if (G.pit.pose && G.t > G.pit.until && G.pit.pose === 2) G.pit = { pose: 0, until: 0 };
  for (const p of G.pitches) {
    if (p.st === 'fly' && p.type === 'bomb' && G.t > p.t0 + p.T + 0.17) {
      p.st = 'pass'; p.endT = G.t; G.dodge++; G.score += PTS.dodge; sfx('dodge');
      const c = cellXY(p.cell); G.pops.push({ x: c.x, y: c.y, t0: G.t, text: '잘 피했다! +' + PTS.dodge, color: '#7dffb0', size: 0.95 });
    }
    if (p.st === 'fly' && G.t > p.t0 + p.T + 0.17) {
      p.st = 'pass'; p.endT = G.t; G.outs++; comboBreak(); G.shake = 0.3; G.flash = 0.3; G.flashC = '#ff2e55'; sfx('miss');
      const c = cellXY(p.cell); G.pops.push({ x: c.x, y: c.y, t0: G.t, text: '놓쳤다!', color: '#ff6b85', size: 1.3 });
      if (G.outs >= RULE.b.outs) return end('outs');
    }
  }
  G.pitches = G.pitches.filter(p => p.st === 'fly' || G.t - p.endT < 0.45);
}
function tapB(x, y) {
  const z = L.zone, pad = z.c * 0.22;
  if (x < z.x - pad || x > z.x + z.s + pad || y < z.y - pad || y > z.y + z.s + pad) return;
  const cx = clamp(Math.floor((x - z.x) / z.c), 0, 2), cy = clamp(Math.floor((y - z.y) / z.c), 0, 2), cell = cy * 3 + cx;
  G.taps++; G.mitt.cell = cell; G.mitt.t = G.t;
  let p = null, err = 9;
  for (const q of G.pitches) { if (q.st !== 'fly' || q.cell !== cell) continue; const e = G.t - (q.t0 + q.T); if (e > -0.22 && e < 0.17 && Math.abs(e) < Math.abs(err)) { p = q; err = e; } }
  const c = cellXY(cell);
  if (!p) {
    const early = G.pitches.find(q => q.st === 'fly' && q.cell === cell);
    if (early && early.type !== 'bomb') G.pops.push({ x: c.x, y: c.y - z.c * 0.3, t0: G.t, text: '조금만 더 기다려요', color: '#cfe0ff', size: 0.8 });
    sfx('empty'); return;
  }
  if (p.type === 'bomb') {
    p.st = 'boom'; p.endT = G.t; G.outs++; G.bombHit++; comboBreak(); G.shake = 0.45; G.flash = 0.35; G.flashC = '#ff5a1f'; sfx('boom'); vib(120);
    stars(c.x, c.y, '#ff9a3c', 16); stars(c.x, c.y, '#ffe27a', 10); G.fx.push({ x: c.x, y: c.y, vx: 0, vy: 0, g: 0, t0: G.t, life: 0.42, size: z.c * 0.5, color: '#ff5a1f', kind: 'ring' });
    G.pops.push({ x: c.x, y: c.y - z.c * 0.3, t0: G.t, text: '펑! 아웃', color: '#ff6b85', size: 1.35 });
    if (!G.tipBomb) { G.tipBomb = true; toast('앗! 폭탄 공은 받으면 아웃이에요. 그냥 보내요!'); }
    if (G.outs >= RULE.b.outs) end('outs');
    return;
  }
  vib(12); p.st = 'caught'; p.endT = G.t; G.mitt.got = G.t; G.hits++; G.caught++; G.topKm = Math.max(G.topKm, p.km);
  const perfect = Math.abs(err) < 0.075; if (perfect) G.perfect++;
  comboUp(c.x, c.y - z.c * 0.42);
  let base = perfect ? PTS.perfect : PTS.good, label = perfect ? 'PERFECT' : 'NICE', col = perfect ? '#7dffb0' : '#fff';
  if (p.type === 'gold') { base += PTS.gold; G.gold++; col = '#ffd23f'; sfx('gold'); stars(c.x, c.y, '#ffd23f', 14); }
  else if (p.type === 'fire') { base *= 2; col = '#ff9a3c'; stars(c.x, c.y, '#ff9a3c', 12); sfx('perfect'); }
  else { stars(c.x, c.y, perfect ? '#7dffb0' : '#fff', perfect ? 10 : 6); sfx(perfect ? 'perfect' : 'catch'); }
  addScore(base, c.x, c.y - z.c * 0.3, label, col);
  G.pops.push({ x: c.x, y: c.y + z.c * 0.36, t0: G.t, text: p.km + 'km', color: '#9fd8ff', size: 0.8 });
  if (++G.lvCnt >= RULE.b.levelEvery) { G.lvCnt = 0; G.lv++; const heal = G.outs > 0; if (heal) G.outs--; big('구속 UP!', (58 + G.lv * 7) + 'km' + (heal ? ' · 아웃 하나 지움!' : ' 로 빨라져요'), '#36e6ff'); sfx('clock'); G.nextPitch = Math.max(G.nextPitch, G.t + 1.3); }
}

/* ---------- 매 순간 갱신 ---------- */
function update(dt) {
  G.t += dt;
  if (G.bot) botStep();
  if (VIEW === 'b') updB(dt);
  else {
    if (G.tut) tutUpdate();
    else if (VIEW === 'a') {
      G.left -= dt; if (G.fever > 0) { G.fever -= dt; if (G.fever <= 0) G.feverFrom = G.combo; }
      const sec = Math.ceil(G.left); if (sec !== G.lastSec) { G.lastSec = sec; if (sec <= 5 && sec > 0) sfx('tick'); }
      if (G.left <= 0) { G.left = 0; return end('time'); }
    } else if (G.rest > 0) {
      G.rest -= dt; if (G.rest <= 0) { G.next = G.t + 0.5; big(G.inn + '회', '목표 ' + RULE.c.targets[G.inn - 1] + '개', '#ff4fd8'); sfx('start'); }
    } else {
      G.innT -= dt;
      const sec = Math.ceil(G.innT); if (sec !== G.lastSec) { G.lastSec = sec; if (sec <= 3 && sec > 0) sfx('tick'); }
      if (G.innT <= 0) {
        if (G.innCaught < RULE.c.targets[G.inn - 1]) return end('fail');
        if (G.inn >= RULE.c.targets.length) return end('win');
        const bonus = G.inn * 50; G.score += bonus; big(G.inn + '회 클리어!', '보너스 +' + bonus, '#7dffb0'); sfx('clear');
        G.ents.forEach(e => { if (live(e)) { e.t0 = G.t - e.up - e.stay; } });
        G.inn++; G.innT = RULE.c.innSec; G.innCaught = 0; G.reached = false; G.rest = 2.3;
      }
    }
    if (G.net) netSpawn();   // [D36-01] 친구랑 60초 대결: 미리 정한 같은 판대로
    else if (!G.tut && !(VIEW === 'c' && G.rest > 0) && G.t >= G.next) { spawn(); const d = diff(); G.next = G.t + d.gap * rr(0.7, 1.25); }
    for (const e of G.ents) {
      if (e.st === 'live' && G.t - e.t0 > e.up + e.stay + e.down) {
        e.st = 'gone'; if (e.type === 'ball' || e.type === 'iron') comboBreak();
        if (e.type === 'bk') { const h = L.holes[e.h]; G.dodge++; G.score += PTS.dodge; G.pops.push({ x: h.x, y: h.y - h.s * 0.2, t0: G.t, text: '잘 참았어! +' + PTS.dodge, color: '#7dffb0', size: 0.85 }); sfx('dodge'); }
      }
      if (e.st === 'ouch' && G.t - e.ouchT > 0.92) e.st = 'gone';
    }
    G.ents = G.ents.filter(e => e.st !== 'gone');
  }
  G.fx = G.fx.filter(p => G.t - p.t0 < p.life);
  G.pops = G.pops.filter(p => G.t - p.t0 < 0.9);
  G.gloves = G.gloves.filter(g => G.t - g.t0 < 0.55);
  if (G.shake > 0) G.shake -= dt; if (G.flash > 0) G.flash -= dt;
}
function end(why) {
  G.over = true; G.why = why; G.endT = performance.now(); bgmStop(); wakeOff(); document.body.classList.remove('playing');
  if (why === 'win') { big('우승!', '9이닝을 모두 깼어요', '#ffd23f'); sfx('clear'); }
  else if (why === 'time') { big('경기 끝!', '', '#ffd23f'); sfx('clear'); }
  else if (why === 'outs') { big('쓰리 아웃!', '', '#ff2e88'); sfx('over'); }
  else { big('아쉬워요!', '목표까지 ' + (RULE.c.targets[G.inn - 1] - G.innCaught) + '개 모자랐어요', '#ff2e88'); sfx('over'); }
  if (G.net) return netFinish();   // [D36-01]
  setTimeout(showResult, SHOT ? 0 : 1300);
}


/* =====================================================================
   [D36-01] 친구랑 60초 대결 (폰 여러 대로 2~6명 · 연결과 대기실은 ../net.js 의 DYNet)
   방장이 정한 씨앗으로 「언제 · 어느 구멍에서 · 무엇이」 나올지 60초 치를 미리 정함 → 모든 폰에 똑같은 공이 똑같이 튀어나옴
   (누가 잡든 안 잡든 판이 바뀌지 않게: 시계 공 없음 · 피버는 점수 2배만 · 부캉이를 치면 -3초 대신 점수가 깎임)
   점수는 0.4초마다 주고받아 화면 위에 친구 점수 · 끝나면 모두 같은 순위표. 팀 순위와 기기 최고 기록에는 넣지 않음
   ===================================================================== */
const NC = Object.assign({ on: true, max: 6, bkPenalty: 30 }, CFG.net || {});
const NET_ON = !!window.DYNet && MODES.includes('a') && (NC.on === true || QS.has('vs') || QS.has('room'));
const netShown = () => NET_ON && window.DYNet.enabled();
function mul32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// 60초 치 판 만들기 — 혼자 할 때의 난이도 곡선(diff)과 같은 모양, 공이 잡혀도 안 잡혀도 같은 판
function netSched(sd) {
  const R = mul32(sd), Tm = RULE.a.time, out = [], busy = Array(9).fill(-1);
  let t = 1.0, last = -1, n = 0, bkN = 0;
  while (t < Tm - 0.3) {
    const u = clamp(t / Tm, 0, 1), d = { gap: lerp(0.92, 0.4, u), stay: lerp(1.5, 0.82, u), maxOn: u < 0.22 ? 2 : u < 0.6 ? 3 : 4, bk: t > RULE.a.trapFrom ? RULE.a.trap : 0, gold: 0.06, fire: t > 20 ? 0.1 : 0 };
    const on = out.filter(e => e.t + e.life > t);
    if (on.length < d.maxOn) {
      const free = []; for (let i = 0; i < 9; i++) if (i !== last && busy[i] <= t) free.push(i);
      if (free.length) {
        const h = free[Math.floor(R() * free.length)], r = R(); let type = 'ball', acc = 0;
        for (const k of ['bk', 'gold', 'fire']) { acc += d[k]; if (r < acc) { type = k; break; } }
        n++; if (d.bk > 0 && !bkN && n >= 4) type = 'bk';
        if (type === 'bk' && on.some(e => e.type === 'bk')) type = 'ball';
        if (type === 'bk') bkN++;
        const stay = d.stay * ({ fire: 0.6, gold: 0.82, bk: 1.1 }[type] || 1), life = 0.17 + stay + 0.18;
        out.push({ t: Math.round(t * 1000) / 1000, h, type, stay, life }); busy[h] = t + life + 1.0; last = h;
      }
    }
    t += d.gap * (0.7 + R() * 0.55);
  }
  return out;
}
function netSpawn() {
  const N = G.net; if (!N || !N.sched) return;
  while (N.i < N.sched.length && N.sched[N.i].t <= G.t) {
    const s = N.sched[N.i++], h = L.holes[s.h]; if (!h) continue;
    if (G.ents.some(e => e.h === s.h && e.st !== 'gone')) G.ents = G.ents.filter(e => e.h !== s.h);   // 드물게 같은 구멍이 겹치면 새 공을 보여 줌 (판은 모두 같게)
    G.ents.push({ h: s.h, type: s.type, t0: G.t, up: 0.17, stay: s.stay, down: 0.18, st: 'live', hp: 1, hitT: -9, ouchT: 0 });
    puff(h.x, h.y, '#a9794a', 6, h.s * CFG.holeMeta[h.kind].rx);
    if (s.type === 'bk' && ++G.bkN <= 2) { G.pops.push({ x: h.x, y: h.y - h.s * CFG.holeMeta[h.kind].rx * 2.3, t0: G.t + 0.16, text: '잡지 마요!', color: '#ff8fa5', size: 1.05 }); if (G.bkN === 1) toast(CFG.team.mascot + '는 우리 편! 톡 하면 -' + NC.bkPenalty + '점'); }
    sfx(s.type === 'fire' ? 'fire' : 'pop');
  }
}
function netOpen(code) {
  auInit();
  window.DYNet.lobby({
    game: 'catch', title: '나이스 캐치 60초 대결', icon: '🧤', min: 2, max: clamp(NC.max | 0 || 6, 2, 8), join: code, countText: '공이 나오면 톡!',
    rules: `모든 폰에 <b>똑같은 공</b>이 똑같은 구멍에서 튀어나와요. <b>60초</b> 동안 많이 잡은 사람이 우승! 황금공은 5배, 10연속이면 피버(점수 2배). ${esc(CFG.team.mascot)}를 치면 -${NC.bkPenalty}점이에요.`,
    setup: () => ({ seed: 1 + Math.floor(Math.random() * 2e9) }),
    onCount: () => { try { sfx('tick'); } catch (e) {} },
    onStart: netStart,
    onLobby: () => { G.net = null; toTitle(); },
    onExit: () => { G.net = null; toTitle(); },
  });
}
function netStart(ses) {
  if (VIEW !== 'a') setView('a');
  G.net = { ses, sched: netSched((ses.setup.seed >>> 0) || 1), i: 0, opp: {}, fin: {}, sendAt: 0, barAt: 0, done: false, shown: false, waitT: 0 };
  ses.players.forEach(p => { G.net.opp[p.id] = { s: 0, c: 0 }; });
  const mine = () => G.net && G.net.ses === ses;
  ses.on('s', (m, id) => { if (!mine() || !Array.isArray(m)) return; const o = G.net.opp[id] || (G.net.opp[id] = {}); o.s = Math.max(0, m[0] | 0); o.c = Math.max(0, m[1] | 0); });
  ses.on('f', (m, id) => { if (!mine() || !m) return; G.net.fin[id] = { s: Math.max(0, m.s | 0), c: m.c | 0, b: m.b | 0, g: m.g | 0 }; G.net.opp[id] = { s: G.net.fin[id].s, c: G.net.fin[id].c }; if (G.net.shown) netResult(); });
  ses.on('left', () => { if (mine() && G.net.shown) netResult(); });
  $('#netRes').hidden = true; $('#netAsk').hidden = true; $('#result').hidden = true;
  start('skip');
  $('#nbBar').hidden = false; netBar();
}
function netTick() {
  const N = G.net; if (!N) return; const now = performance.now();
  if (!N.done && G.on && !G.over && now - N.sendAt > 400) { N.sendAt = now; N.ses.send('s', [G.score, G.caught]); }
  if (now - N.barAt > 250) { N.barAt = now; netBar(); }
  if (N.shown && !N.final && now - N.waitT > 8000) { N.final = true; netResult(); }   // 끝났는데 소식이 없는 친구는 마지막 점수로
}
function netRows() {
  const N = G.net, me = N.ses.me;
  const rows = N.ses.players.map(p => { const f = p.id === me ? (N.done ? { s: G.score, c: G.caught } : null) : N.fin[p.id], o = p.id === me ? { s: G.score, c: G.caught } : (N.opp[p.id] || { s: 0, c: 0 });
    return { id: p.id, name: p.name, me: p.id === me, left: !!p.left, done: !!f, s: (f || o).s, c: (f || o).c }; });
  rows.sort((a, b) => b.s - a.s || b.c - a.c);
  rows.forEach(x => { x.rank = 1 + rows.filter(y => y.s > x.s || (y.s === x.s && y.c > x.c)).length; });
  return rows;
}
function netBar() {
  if (!G.net) return;
  $('#nbBar').innerHTML = netRows().map(x => `<span class="${x.me ? 'me' : ''}${x.left ? ' off' : ''}${x.rank === 1 ? ' top' : ''}"><i>${x.rank}</i>${esc(x.name)}<b>${x.s}</b></span>`).join('');
}
function netFinish() {
  const N = G.net; N.done = true; N.waitT = performance.now();
  N.ses.send('f', { s: G.score, c: G.caught, b: G.best, g: G.gold });
  setTimeout(() => { if (G.net === N) { N.shown = true; netResult(); } }, 1300);
}
function netResult() {
  const N = G.net; if (!N) return;
  const rows = netRows(), meRow = rows.find(x => x.me) || { rank: rows.length }, wait = rows.filter(x => !x.done && !x.left).length, final = !wait || N.final;
  const ties = rows.filter(x => x.rank === 1).length, won = final && meRow.rank === 1 && ties === 1 && rows.length > 1;
  if (final && !N.recorded) { N.recorded = true; N.ses.record(won); sfx(won ? 'clear' : 'over'); if (won) big('우승!', '', '#ffd23f'); }
  const medal = ['🥇', '🥈', '🥉'], host = N.ses.isHost, gone = N.ses.hostGone, rec = window.DYNet.record('catch') || { g: 0, w: 0 };
  $('#nHead').textContent = !final ? '친구 점수를 기다려요' : won ? '🏆 우승!' : meRow.rank === 1 ? '공동 1등!' : meRow.rank + '등';
  $('#nList').innerHTML = rows.map(x => `<li class="${x.me ? 'me' : ''}${x.left ? ' off' : ''}"><i>${!final ? '·' : x.rank <= 3 ? medal[x.rank - 1] : x.rank}</i><span>${esc(x.name)}${x.me ? '<em>나</em>' : ''}${x.left ? '<em class="o">나감</em>' : ''}</span><small>${x.done ? '잡은 공 ' + x.c : x.left ? '' : '아직 하는 중…'}</small><b>${x.s}</b></li>`).join('');
  $('#nMe').textContent = `잡은 공 ${G.caught} · 최고 연속 ${G.best} · 황금공 ${G.gold} · 대결 전적 ${rec.g}전 ${rec.w}승`;
  $('#nAgain').hidden = gone || !final; $('#nAgain').textContent = host ? '↻ 한 판 더' : '대기실로';
  $('#nNote').textContent = gone ? '방장이 나갔어요. 다시 하려면 방을 새로 만들어요.' : host ? '「한 판 더」를 누르면 모두 대기실로 모여요' : '방장이 「한 판 더」를 누르면 다시 시작해요';
  $('#netRes').hidden = false; $('#nbBar').hidden = true; $('#netAsk').hidden = true;
}
function netQuit() { const s = G.net && G.net.ses; $('#netAsk').hidden = true; if (s) s.leave(); else toTitle(); }

/* ---------- 반짝이·먼지 ---------- */
function puff(x, y, color, n, spread) { if (on3()) { D3.fx.dust(x, y, n, color, 40); return; } for (let i = 0; i < n; i++) { const side = Math.random() < 0.5 ? -1 : 1; G.fx.push({ x: x + side * spread * (0.7 + Math.random() * 0.5), y: y + (Math.random() - 0.3) * spread * 0.3, vx: side * (40 + Math.random() * 110), vy: -70 - Math.random() * 90, g: 480, t0: G.t, life: 0.35 + Math.random() * 0.2, size: Math.max(2, spread * (0.05 + Math.random() * 0.06)), color, kind: 'dot', a: 0.75 }); } }
function stars(x, y, color, n) { if (on3()) { D3.fx.sparks(x, y, n + 8, [color, '#ffffff'], 90); return; } for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 140 + Math.random() * 200; G.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 380, t0: G.t, life: 0.5 + Math.random() * 0.25, size: 5 + Math.random() * 6, color, kind: 'star', rot: Math.random() * 6 }); } G.fx.push({ x, y, vx: 0, vy: 0, g: 0, t0: G.t, life: 0.3, size: 30, color, kind: 'ring' }); }

/* ---------- 그리기 ---------- */
const on3 = () => !!(window.D3 && D3.on) && VIEW !== 'b';   // [D53-06] 3D 화면이면 구멍 · 공 · 글러브는 view3d.js 가 그림 (글자만 여기서)
function drawBg() {
  if (L.bg && L.bgImg) ctx.drawImage(L.bgImg, L.bg.x, L.bg.y, L.bg.w, L.bg.h); else { ctx.fillStyle = '#123'; ctx.fillRect(0, 0, W, H); }
}
function text(t, x, y, size, color, stroke, align) {
  ctx.font = '400 ' + Math.round(size) + 'px ' + FONT; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
  if (stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, size * 0.2); ctx.strokeStyle = stroke; ctx.strokeText(t, x, y); }
  ctx.fillStyle = color; ctx.fillText(t, x, y);
}
function entSprite(e) {
  if (e.type === 'bk') return IMG[e.st === 'ouch' ? 'bk_ouch' : 'bk_peek'];
  return IMG[e.type];
}
function drawHole(h, i) {
  const HM = CFG.holeMeta[h.kind], im = IMG[h.kind]; if (!im) return;
  const sw = h.s, sh = sw * HM.h / HM.w, rx = HM.rx * sw, ry = HM.ry * sh;
  if (h.kind === 'mound') { ctx.fillStyle = 'rgba(0,30,0,.28)'; ctx.beginPath(); ctx.ellipse(h.x, h.y + sh * (1 - HM.cy) * 0.62, sw * 0.5, sh * 0.26, 0, 0, 6.283); ctx.fill(); }
  ctx.drawImage(im, h.x - HM.cx * sw, h.y - HM.cy * sh, sw, sh);
  const e = G.ents.find(e => e.h === i && e.st !== 'gone'); if (!e) return;
  const p = entP(e), sp = entSprite(e); if (p <= 0.002 || !sp) return;
  const d = rx * 1.84;
  let w = d, sink = 0.1;
  if (e.type === 'bk') { w = rx * 2.5; sink = 0.12; } else if (e.type === 'fire') { w = d * 1.12; sink = 0.5; } else if (e.type === 'iron') w = d * 1.06; else if (e.type === 'clock') w = d * 0.92;
  let hh = w * sp.height / sp.width;
  const top1 = h.y + ry * 0.45 - hh * (1 - sink), top0 = h.y + ry + 3;
  const bob = e.st === 'live' ? Math.sin((G.t - e.t0) * 7) * sw * 0.008 : 0;
  let top = lerp(top0, top1, p) + bob, sx = 1, sy = 1, ox = 0;
  const ht = G.t - e.hitT; if (ht < 0.18) { sy = 1 - 0.22 * (1 - ht / 0.18); sx = 1 + 0.16 * (1 - ht / 0.18); }
  if (e.st === 'ouch') ox = Math.sin((G.t - e.ouchT) * 40) * sw * 0.02 * Math.max(0, 1 - (G.t - e.ouchT) / 0.5);
  if (e.type === 'gold') { ctx.save(); ctx.globalAlpha = 0.5 * p; const gr = ctx.createRadialGradient(h.x, top + hh / 2, 2, h.x, top + hh / 2, d); gr.addColorStop(0, '#fff6a8'); gr.addColorStop(1, 'rgba(255,220,80,0)'); ctx.fillStyle = gr; ctx.fillRect(h.x - d, top + hh / 2 - d, d * 2, d * 2); ctx.restore(); }
  ctx.save();
  ctx.beginPath(); ctx.moveTo(h.x - rx * 3, h.y - H); ctx.lineTo(h.x + rx * 3, h.y - H); ctx.lineTo(h.x + rx * 3, h.y); ctx.lineTo(h.x + rx, h.y);
  ctx.ellipse(h.x, h.y, rx, ry, 0, 0, Math.PI); ctx.lineTo(h.x - rx * 3, h.y); ctx.closePath(); ctx.clip();
  ctx.drawImage(sp, h.x - w * sx / 2 + ox, top + hh * (1 - sy), w * sx, hh * sy);
  ctx.restore();
  if (e.type === 'iron' && e.st === 'live' && p > 0.6) { for (let k = 0; k < 3; k++) { ctx.fillStyle = k < e.hp ? '#9fd8ff' : 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(h.x + (k - 1) * d * 0.2, top - d * 0.14, d * 0.065, 0, 6.283); ctx.fill(); } }
}
function ironDots(h, i) {   // 쇠공 남은 번 수
  const e = G.ents.find(e => e.h === i && e.st === 'live' && e.type === 'iron'); if (!e || entP(e) < 0.6) return; const d = CFG.holeMeta[h.kind].rx * h.s * 1.84;
  for (let k = 0; k < 3; k++) { ctx.fillStyle = k < e.hp ? '#9fd8ff' : 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(h.x + (k - 1) * d * 0.24, h.y - d * 1.0, d * 0.075, 0, 6.283); ctx.fill(); }
}
function drawGlove(g) {
  const dt = G.t - g.t0, set = VIEW === 'b' ? 'mitt' : 'glove';
  let im = IMG[set + '0'], sc = 1, oy = 0, al = 1, rot = -0.12;
  if (dt < 0.07) { const q = dt / 0.07; sc = lerp(1.4, 1, q); oy = lerp(-g.s * 0.55, 0, q); al = lerp(0.5, 1, q); }
  else if (g.kind === 'catch') {
    if (dt < 0.2) { im = IMG.glove1; sc = 1.06; } else { im = IMG.glove2; const q = (dt - 0.2) / 0.35; oy = -q * g.s * 0.7; al = 1 - Math.max(0, (q - 0.4) / 0.6); rot = -0.12 - q * 0.25; }
  } else { const q = (dt - 0.07) / 0.3; oy = -Math.sin(Math.min(1, q) * Math.PI) * g.s * 0.14; al = 1 - Math.max(0, (q - 0.5) * 2); }
  if (!im || al <= 0) return;
  const w = g.s * sc, hh = w * im.height / im.width;
  ctx.save(); ctx.globalAlpha = clamp(al, 0, 1); ctx.translate(g.x, g.y + oy); ctx.rotate(rot);
  if (g.kind === 'catch' && g.ball === 'gold' && dt < 0.3) { ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 26; }
  ctx.drawImage(im, -w / 2, -hh / 2, w, hh); ctx.restore();
}
function drawFx() {
  for (const p of G.fx) {
    const t = G.t - p.t0, q = t / p.life, x = p.x + p.vx * t, y = p.y + p.vy * t + 0.5 * p.g * t * t;
    ctx.globalAlpha = (1 - q) * (p.a || 1); ctx.fillStyle = p.color;
    if (p.kind === 'ring') { ctx.strokeStyle = p.color; ctx.lineWidth = 5 * (1 - q); ctx.beginPath(); ctx.arc(x, y, p.size * (0.6 + q * 2.2), 0, 6.283); ctx.stroke(); }
    else if (p.kind === 'star') { ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot + t * 6); const s = p.size * (1 - q * 0.5); ctx.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.42 : s, a = i * Math.PI / 4; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.restore(); }
    else { ctx.beginPath(); ctx.arc(x, y, p.size * (1 - q * 0.4), 0, 6.283); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}
function drawPops() {
  const u = Math.max(0.8, Math.min(W, 620) / 400);
  for (const p of G.pops) {
    const t = G.t - p.t0; if (t < 0) continue;
    const q = t / 0.9, sc = t < 0.1 ? lerp(0.4, 1.2, t / 0.1) : t < 0.18 ? lerp(1.2, 1, (t - 0.1) / 0.08) : 1;
    ctx.globalAlpha = q > 0.65 ? 1 - (q - 0.65) / 0.35 : 1;
    const fs = 22 * u * p.size * sc; ctx.font = '400 ' + Math.round(fs) + 'px ' + FONT; const hw = ctx.measureText(p.text).width / 2 + 8;
    text(p.text, clamp(p.x, hw, Math.max(hw, W - hw)), p.y - (q * 46 + (p.up || 0) * 22) * u, fs, p.color, '#10143c');
  }
  ctx.globalAlpha = 1;
}
function drawCabinet() {
  const c = L.cab, m = L.marq, p = L.panel, now = performance.now() / 1000;
  ctx.fillStyle = 'rgba(4,2,16,.5)'; ctx.fillRect(0, 0, W, H);
  // 몸통
  let g = ctx.createLinearGradient(c.x, 0, c.x + c.w, 0); g.addColorStop(0, '#0a0620'); g.addColorStop(0.08, '#241046'); g.addColorStop(0.5, '#1a0b36'); g.addColorStop(0.92, '#241046'); g.addColorStop(1, '#0a0620');
  ctx.fillStyle = g; ctx.fillRect(c.x, 0, c.w, H);
  ctx.save(); ctx.shadowColor = '#36e6ff'; ctx.shadowBlur = 16; ctx.strokeStyle = '#36e6ff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(c.x + 2, 0); ctx.lineTo(c.x + 2, H); ctx.moveTo(c.x + c.w - 2, 0); ctx.lineTo(c.x + c.w - 2, H); ctx.stroke(); ctx.restore();
  // 간판
  if (m.h > 10) {
  g = ctx.createLinearGradient(0, m.y, 0, m.y + m.h); g.addColorStop(0, '#ff4fd8'); g.addColorStop(1, '#7a1fd0');
  ctx.fillStyle = g; rrect(m.x, m.y, m.w, m.h, m.h * 0.3); ctx.fill();
  ctx.save(); ctx.shadowColor = '#fff'; ctx.shadowBlur = 12; text('★ ' + CFG.title.en + ' ★', m.x + m.w / 2, m.y + m.h * 0.54, m.h * 0.5, '#fff'); ctx.restore();
  const nb = Math.max(8, Math.round(m.w / 26));
  for (let i = 0; i < nb; i++) { const on = (i + Math.floor(now * 5)) % 3 === 0; ctx.fillStyle = on ? '#fff6a8' : '#7a4a9a'; if (on) { ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 10; } ctx.beginPath(); ctx.arc(m.x + m.w * (i + 0.5) / nb, m.y + 3, 2.6, 0, 6.283); ctx.arc(m.x + m.w * (i + 0.5) / nb, m.y + m.h - 3, 2.6, 0, 6.283); ctx.fill(); ctx.shadowBlur = 0; }
  }
  // 놀이판
  ctx.save(); rrect(p.x, p.y, p.w, p.h, 18); ctx.clip();
  const im = IMG.panel; if (im) { const s = Math.max(p.w / im.width, p.h / im.height); ctx.drawImage(im, p.x + (p.w - im.width * s) / 2, p.y + (p.h - im.height * s) / 2, im.width * s, im.height * s); }
  g = ctx.createRadialGradient(p.x + p.w / 2, p.y + p.h / 2, p.w * 0.25, p.x + p.w / 2, p.y + p.h / 2, Math.max(p.w, p.h) * 0.75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,10,30,.6)');
  ctx.fillStyle = g; ctx.fillRect(p.x, p.y, p.w, p.h);
  g = ctx.createLinearGradient(0, p.y, 0, p.y + p.h); g.addColorStop(0, 'rgba(0,0,20,.42)'); g.addColorStop(0.3, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(p.x, p.y, p.w, p.h);
  ctx.restore();
  g = ctx.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.h); g.addColorStop(0, '#f2f6ff'); g.addColorStop(0.3, '#7d879c'); g.addColorStop(0.55, '#e9eef8'); g.addColorStop(0.8, '#5b6477'); g.addColorStop(1, '#cfd6e6');
  ctx.strokeStyle = g; ctx.lineWidth = 6; rrect(p.x, p.y, p.w, p.h, 18); ctx.stroke();
  // 아래 조작부
  const ay = L.apron.y + 10, ah = L.apron.h - 14;
  if (ah > 30) {
    ctx.fillStyle = '#120826'; rrect(p.x, ay, p.w, ah, 12); ctx.fill(); ctx.strokeStyle = '#ff4fd866'; ctx.lineWidth = 1.5; ctx.stroke();
    const cy = ay + ah / 2;
    ctx.fillStyle = '#05030d'; rrect(p.x + p.w * 0.07, cy - ah * 0.28, p.w * 0.2, ah * 0.56, 6); ctx.fill(); ctx.strokeStyle = '#ffb000'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#ffb000'; ctx.fillRect(p.x + p.w * 0.165, cy - ah * 0.17, 3, ah * 0.34);
    ctx.globalAlpha = Math.floor(now * 2) % 2 ? 1 : 0.35; text('INSERT COIN', p.x + p.w * 0.52, cy, clamp(ah * 0.26, 11, 20), '#ffb000'); ctx.globalAlpha = 1;
    [['#ff2e55', 0.8], ['#36e6ff', 0.9]].forEach(([col, f]) => { const r = Math.min(ah * 0.28, p.w * 0.04); ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(p.x + p.w * f, cy + 2, r + 2, 0, 6.283); ctx.fill(); const bg = ctx.createRadialGradient(p.x + p.w * f - r * 0.3, cy - r * 0.3, 1, p.x + p.w * f, cy, r); bg.addColorStop(0, '#fff'); bg.addColorStop(0.3, col); bg.addColorStop(1, '#222'); ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(p.x + p.w * f, cy, r, 0, 6.283); ctx.fill(); });
  }
}
function rrect(x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function drawB() {
  const z = L.zone, c = z.c, m = L.mound;
  ctx.fillStyle = 'rgba(3,6,20,.22)'; ctx.fillRect(0, 0, W, H);
  // 투수
  const pose = G.on && !G.over ? G.pit.pose : 0, pim = IMG['pit' + pose] || IMG.pit0;
  if (pim) {
    const ph = L.pitH, pw = ph * pim.width / pim.height;
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(m.x, m.y + ph * 0.02, pw * 0.55, ph * 0.045, 0, 0, 6.283); ctx.fill();
    ctx.drawImage(pim, m.x - pw / 2, m.y + ph * 0.03 - ph, pw, ph);
  }
  // 스트라이크 존
  ctx.save();
  ctx.fillStyle = 'rgba(8,18,60,.34)'; rrect(z.x, z.y, z.s, z.s, 16); ctx.fill();
  const tg = {};
  for (const p of G.pitches) if (p.st === 'fly') { const u = (G.t - p.t0) / p.T; tg[u > 0.55 ? p.cell : p.from] = Math.max(tg[u > 0.55 ? p.cell : p.from] || 0, u); }
  const bombCell = {}; for (const p of G.pitches) if (p.st === 'fly' && p.type === 'bomb') bombCell[p.cell] = 1;
  for (const k in tg) { const i = +k, u = tg[k]; ctx.fillStyle = (bombCell[i] ? 'rgba(255,60,80,' : 'rgba(255,210,63,') + (0.1 + 0.2 * clamp(u, 0, 1)) + ')'; ctx.fillRect(z.x + (i % 3) * c + 3, z.y + Math.floor(i / 3) * c + 3, c - 6, c - 6); }
  ctx.shadowColor = '#36e6ff'; ctx.shadowBlur = 14; ctx.strokeStyle = 'rgba(120,235,255,.75)'; ctx.lineWidth = 2;
  ctx.beginPath(); for (let i = 1; i < 3; i++) { ctx.moveTo(z.x + c * i, z.y + 8); ctx.lineTo(z.x + c * i, z.y + z.s - 8); ctx.moveTo(z.x + 8, z.y + c * i); ctx.lineTo(z.x + z.s - 8, z.y + c * i); } ctx.stroke();
  ctx.strokeStyle = '#7df3ff'; ctx.lineWidth = 4; rrect(z.x, z.y, z.s, z.s, 16); ctx.stroke();
  ctx.restore();
  // 미트
  const mt = G.mitt, mc = cellXY(mt.cell), got = G.t - mt.got < 0.32, mim = IMG[got ? 'mitt1' : 'mitt0'];
  if (mim) { const dt = G.t - mt.t, sc = dt < 0.1 ? lerp(1.22, 1, dt / 0.1) : 1, w = c * 0.86 * sc, hh = w * mim.height / mim.width; ctx.globalAlpha = 0.96; ctx.drawImage(mim, mc.x - w / 2, mc.y - hh / 2, w, hh); ctx.globalAlpha = 1; }
  // 날아오는 공
  const R = { x: m.x + L.pitH * 0.1, y: m.y - L.pitH * 0.66 };
  for (const p of G.pitches) {
    const u = (G.t - p.t0) / p.T, T = pitchTarget(p, Math.min(u, 1));
    if (p.st === 'caught' || p.st === 'boom') continue;
    const bomb = p.type === 'bomb', im = IMG[bomb ? 'bomb' : p.type === 'gold' ? 'gold' : 'ball'], k = Math.pow(clamp(u, 0, 1), 1.9);
    let x = lerp(R.x, T.x, k), y = lerp(R.y, T.y, k) - Math.sin(clamp(u, 0, 1) * Math.PI) * c * 0.16, d = lerp(7, c * 0.58, k), al = 1;
    if (p.st === 'pass') { const q = (G.t - p.endT) / 0.45; d = c * 0.58 * (1 + q * 1.4); al = 1 - q; y += q * c * 0.5; }
    if (p.st === 'fly') {
      const win = G.t - (p.t0 + p.T) > -0.2, rad = lerp(c * 0.7, c * 0.3, clamp(u, 0, 1));
      ctx.strokeStyle = bomb ? '#ff4d6d' : win ? '#7dffb0' : (p.type === 'fire' ? '#ff9a3c' : p.type === 'curve' ? '#c9a1ff' : '#ffd23f'); ctx.lineWidth = win && !bomb ? 6 : 4; ctx.globalAlpha = 0.5 + 0.5 * clamp(u, 0, 1);
      if (bomb) ctx.setLineDash([c * 0.1, c * 0.07]);
      ctx.beginPath(); ctx.arc(T.x, T.y, rad, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
      if (bomb) { const xr = c * 0.2; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(T.x - xr, T.y - xr); ctx.lineTo(T.x + xr, T.y + xr); ctx.moveTo(T.x + xr, T.y - xr); ctx.lineTo(T.x - xr, T.y + xr); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    if (!im) continue;
    ctx.save(); ctx.globalAlpha = clamp(al, 0, 1);
    if (p.type === 'fire') { for (let i = 3; i >= 1; i--) { const kk = Math.pow(clamp(u - i * 0.035, 0, 1), 1.9); ctx.fillStyle = ['', 'rgba(255,220,90,.7)', 'rgba(255,140,40,.5)', 'rgba(255,60,20,.32)'][i]; ctx.beginPath(); ctx.arc(lerp(R.x, T.x, kk), lerp(R.y, T.y, kk) - Math.sin(clamp(u - i * 0.035, 0, 1) * Math.PI) * c * 0.16, d * (0.62 - i * 0.07), 0, 6.283); ctx.fill(); } ctx.shadowColor = '#ff7a1a'; ctx.shadowBlur = 24; }
    else if (p.type === 'gold') { ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 22; } else if (p.type === 'curve') { ctx.shadowColor = '#c9a1ff'; ctx.shadowBlur = 18; }
    if (bomb) { const bw = d * 1.2, bh = bw * im.height / im.width; ctx.shadowColor = '#ff3355'; ctx.shadowBlur = 20; ctx.translate(x, y); ctx.rotate(Math.sin(G.t * 9) * 0.22); ctx.drawImage(im, -bw / 2, -bh * 0.62, bw, bh); ctx.restore(); continue; }
    ctx.translate(x, y); ctx.rotate(G.t * 9); ctx.drawImage(im, -d / 2, -d / 2, d, d); ctx.restore();
  }
}
function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.save();
  if (G.shake > 0 && !G.frozen) ctx.translate((Math.random() - 0.5) * 14 * G.shake / 0.3, (Math.random() - 0.5) * 14 * G.shake / 0.3);
  if (on3()) { ctx.clearRect(-20, -20, W + 40, H + 40); L.holes.forEach(ironDots); if (G.tut) tutDraw(); }
  else if (drawBg(), VIEW === 'b') drawB();
  else {
    if (VIEW === 'c') drawCabinet();
    if (VIEW === 'a' && G.fever > 0) { const a = 0.16 + 0.08 * Math.sin(G.t * 12); const g = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.1, W / 2, H * 0.55, H * 0.8); g.addColorStop(0, 'rgba(255,200,60,0)'); g.addColorStop(1, 'rgba(255,90,0,' + (a + 0.25) + ')'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    L.holes.forEach(drawHole);
    if (G.tut) tutDraw();
    G.gloves.forEach(drawGlove);
    if (M.on && G.on && !G.over && !G.paused && IMG.glove0 && !G.gloves.some(g => G.t - g.t0 < 0.45)) { const hi = holeAt(M.x, M.y), s = (hi >= 0 ? L.holes[hi].s : L.holes[4].s) * 0.5, im = IMG.glove0; ctx.save(); ctx.globalAlpha = 0.92; ctx.translate(M.x, M.y); ctx.rotate(-0.12); ctx.drawImage(im, -s / 2, -s * im.height / im.width / 2, s, s * im.height / im.width); ctx.restore(); }
  }
  if (!on3()) drawFx();
  drawPops();
  if (VIEW === 'c' && G.on && G.rest > 0) { ctx.fillStyle = 'rgba(4,2,16,.45)'; rrect(L.panel.x, L.panel.y, L.panel.w, L.panel.h, 18); ctx.fill(); }
  ctx.restore();
  if (G.flash > 0) { ctx.globalAlpha = clamp(G.flash / 0.3, 0, 1) * 0.3; ctx.fillStyle = G.flashC; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
}

/* ---------- 점수판 ---------- */
const HUD = {};
function setTxt(id, v) { if (HUD[id] !== v) { HUD[id] = v; $(id).textContent = v; } }
function bump(id) { const el = $(id); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
function hud() {
  if (!G.on) return;
  setTxt('#hScore', String(G.score));
  const bar = $('#hBar'), hb = bar.parentNode;
  if (VIEW === 'a') {
    setTxt('#hMain', G.fever > 0 ? 'FEVER x2' : '남은 시간'); setTxt('#hSub', Math.ceil(G.left) + '초');
    bar.style.transform = 'scaleX(' + clamp(G.left / RULE.a.time, 0, 1) + ')'; hb.classList.toggle('low', G.left <= 10 && G.fever <= 0); hb.classList.toggle('fever', G.fever > 0);
    setTxt('#hRt', String(G.combo));
  } else if (VIEW === 'c') {
    setTxt('#hMain', G.inn + '회'); setTxt('#hSub', '목표 ' + Math.min(G.innCaught, 99) + ' / ' + RULE.c.targets[G.inn - 1]);
    bar.style.transform = 'scaleX(' + clamp(G.innT / RULE.c.innSec, 0, 1) + ')'; hb.classList.toggle('low', G.innT <= 5 && !G.reached);
    setTxt('#hRt', String(G.combo));
  } else {
    setTxt('#hMain', (58 + G.lv * 7) + 'km'); setTxt('#hSub', '잡은 공 ' + G.caught);
    bar.style.transform = 'scaleX(' + (G.lvCnt / RULE.b.levelEvery) + ')';
    const k = 'o' + G.outs; if (HUD.outs !== k) { HUD.outs = k; $('#hRt').innerHTML = '<span class="outs">' + [0, 1, 2].map(i => '<i class="' + (i < G.outs ? 'on' : '') + '"></i>').join('') + '</span>'; }
  }
}
let bigT = 0, toastT = 0;
function big(t, sub, color) {
  if (G.mute) return;
  const el = $('#big'); el.innerHTML = ''; const d = document.createElement('div'); d.style.setProperty('--c', color || '#36e6ff'); d.textContent = t;
  if (sub) { const s = document.createElement('small'); s.textContent = sub; d.appendChild(s); }
  el.appendChild(d); clearTimeout(bigT); bigT = setTimeout(() => { el.innerHTML = ''; }, 1300);
}
function toast(t) { if (G.mute) return; const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 2600); }

/* ---------- 화면 넘기기 ---------- */
// how: 'tut' = 연습 단계부터 / 'skip' = 바로 경기 / 없으면 그 모드를 처음 할 때만 연습 단계
function start(how) {
  if (how !== 'tut' && how !== 'skip') how = '';
  const tut = VIEW !== 'b' && !G.bot && (how === 'tut' || (!how && !LS.get('tut.' + VIEW, false)));
  auInit(); reset(); HUD.outs = null; closeTop(); guard(); wakeOn(); tutHide();
  $('#title').hidden = true; $('#result').hidden = true; $('#pause').hidden = true; $('#hud').hidden = false; $('#toast').hidden = true;
  $('#hRtL').textContent = VIEW === 'b' ? 'OUT' : '연속';
  document.body.classList.add('playing');
  resize(); hud();
  if (tut) { tutBegin(); sfx('start'); bgmStart(); return; }
  if (VIEW === 'c') { G.rest = 1.4; big('1회', '목표 ' + RULE.c.targets[0] + '개', '#ff4fd8'); } else big('플레이 볼!', VIEW === 'b' ? '고리가 줄어들 때 그 칸을 톡!' : '공이 나오면 톡!', VIEW === 'a' ? '#ff8a00' : '#36e6ff');
  sfx('start'); bgmStart();
}
function grade() {
  const s = G.score, T = { a: [3000, 1800, 1000, 500], b: [2500, 1500, 800, 300], c: [6000, 4000, 2000, 800] }[VIEW];
  return s >= T[0] ? 'S' : s >= T[1] ? 'A' : s >= T[2] ? 'B' : s >= T[3] ? 'C' : 'D';
}
function showResult() {
  const key = 'hi.' + VIEW, hi = LS.get(key, 0), isNew = G.score > hi && !G.bot;
  if (isNew) LS.set(key, G.score);
  const acc = G.taps ? Math.round(G.hits / G.taps * 100) : 0, g = grade();
  $('#rsRank').textContent = g; $('#rsScore').textContent = G.score; $('#rsNew').hidden = !isNew;
  $('#rsImg').src = CFG.sprites.proud;
  const set = (i, v, l) => { $('#rs' + i).textContent = v; $('#rs' + i + 'L').textContent = l; };
  if (VIEW === 'a') { $('#rsTitle').textContent = '경기 끝!'; set(1, G.caught, '잡은 공'); set(2, G.best, '최고 연속'); set(3, G.gold, '황금공'); set(4, acc + '%', '정확도'); }
  else if (VIEW === 'b') { $('#rsTitle').textContent = '쓰리 아웃!'; set(1, G.caught, '받은 공'); set(2, G.best, '최고 연속'); set(3, G.perfect, '퍼펙트'); set(4, (G.topKm || 58) + 'km', '최고 구속'); }
  else { $('#rsTitle').textContent = G.why === 'win' ? '9이닝 우승!' : G.inn + '회에서 끝!'; set(1, G.why === 'win' ? 9 : G.inn - 1, '깬 이닝'); set(2, G.caught, '잡은 공'); set(3, G.best, '최고 연속'); set(4, acc + '%', '정확도'); }
  // 이 기기 순위 (모드마다 5등까지)
  const rk = $('#rsRk'); rk.hidden = true; CUR.entry = null;
  if (!G.bot && window.DYRank) DYRank.submit({ score: G.score, mode: VIEW });   // [D16-01] 팀 순위 · 기기 순위 (rank.js)
  else if (!G.bot && G.score > 0) {
    const list = rankGet(VIEW), d = new Date(), ent = { s: G.score, n: LS.get('name', ''), g, d: (d.getMonth() + 1) + '.' + d.getDate() };
    list.push(ent); list.sort((x, y) => y.s - x.s); const pos = list.indexOf(ent); list.length = Math.min(list.length, RANK_MAX);
    if (pos < RANK_MAX) { LS.set('rank.' + VIEW, list); CUR.entry = ent; CUR.list = list; CUR.view = VIEW; rk.hidden = false; $('#rsRkT').textContent = '🏆 이 기기 ' + (pos + 1) + '등!'; $('#rsName').value = ent.n; }
  }
  const other = MODES.length > 1 && MODES.includes(VIEW) ? MODES[(MODES.indexOf(VIEW) + 1) % MODES.length] : null;
  $('#bOther').hidden = !other; if (other) { $('#bOther').textContent = VIEW_INFO[other].name + ' 하러 가기 ›'; $('#bOther').dataset.v = other; }
  $('#rsMsg').textContent = ({ S: '완벽해요! 진짜 수비 요정!', A: '나이스 캐치! 아주 잘했어요', B: '좋아요! 조금만 더 하면 A', C: '괜찮아요, 한 판 더 해 볼까요?', D: '처음엔 다 그래요. 다시 도전!' })[g];
  $('#result').hidden = false; $('#tHi').textContent = LS.get(key, 0);
}
function toTitle() {
  tutHide(); G.tut = null; G.net = null; $('#nbBar').hidden = true; $('#netRes').hidden = true; $('#netAsk').hidden = true;
  G.on = false; G.over = true; bgmStop(); wakeOff(); document.body.classList.remove('playing');
  $('#result').hidden = true; $('#pause').hidden = true; $('#hud').hidden = true; $('#big').innerHTML = ''; $('#title').hidden = false;
  $('#tHi').textContent = LS.get('hi.' + VIEW, 0);
}
function pause(on) {
  if (G.net) { if (on && !G.over) $('#netAsk').hidden = false; return; }   // [D36-01] 대결 중에는 멈추지 않음 → 나갈지 물어봄
  if (!G.on || G.over) return;
  G.paused = on; $('#pause').hidden = !on;
  if (on) { bgmStop(); wakeOff(); } else { auInit(); bgmStart(); wakeOn(); last = performance.now(); }
}

/* ---------- 순위 · 하는 법 · 설정 창 ---------- */
const RANK_MAX = 5, CUR = { entry: null, list: null, view: '' };
function rankGet(v) { const l = LS.get('rank.' + v, []); return Array.isArray(l) ? l.filter(e => e && typeof e.s === 'number').slice(0, RANK_MAX) : []; }
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function showRank(v) {
  v = MODES.includes(v) || VIEWS.includes(v) ? v : VIEW;
  const tabs = MODES.includes(v) ? MODES : [v];
  $('#rkTabs').hidden = tabs.length < 2;
  $('#rkTabs').innerHTML = tabs.map(m => '<button data-v="' + m + '" class="' + (m === v ? 'on' : '') + '">' + esc(VIEW_INFO[m].name) + '</button>').join('');
  $('#rkTabs').querySelectorAll('button').forEach(b => { b.onclick = () => showRank(b.dataset.v); });
  const list = CUR.entry && CUR.view === v ? CUR.list : rankGet(v);
  let h = '';
  for (let i = 0; i < RANK_MAX; i++) {
    const e = list[i];
    h += e ? '<li class="' + (e === CUR.entry ? 'me' : '') + '"><i>' + (i + 1) + '</i><b>' + esc(e.n || '선수') + '</b><em>' + esc(e.g || '') + '</em><strong>' + e.s + '</strong><span>' + esc(e.d || '') + '</span></li>'
      : '<li class="none"><i>' + (i + 1) + '</i><b>아직 없어요</b></li>';
  }
  $('#rkList').innerHTML = h;
  openTop('#rank');
}
function showHelp() {
  const A = CFG.art, S = CFG.sprites, m = CFG.team.mascot, R = RULE;
  const rows = {
    a: [[A.ball, '야구공', '구멍에서 나오면 톡! +' + PTS.ball + '점'], [A.gold, '황금공', '+' + PTS.gold + '점! 금방 숨어요'], [A.fire, '불꽃 강속구', '+' + PTS.fire + '점, 아주 빨리 숨어요'], [A.clock, '시계', '잡으면 시간이 5초 늘어요'],
      [S.peek, m + ' (잡지 마요!)', '우리 편이에요. 치면 3초가 깎이고, 안 치고 참으면 +' + PTS.dodge + '점', 1]],
    c: [[A.ball, '이닝 목표', R.c.innSec + '초 안에 목표 개수만큼 잡으면 다음 회로 넘어가요'], [A.iron, '쇠공', '3번 톡톡톡 쳐야 잡혀요. +' + PTS.iron + '점'], [A.gold, '황금공', '+' + PTS.gold + '점! 금방 숨어요'], [A.fire, '불꽃 강속구', '5회부터 나와요. +' + PTS.fire + '점'],
      [S.peek, m + ' (잡지 마요!)', '우리 편이에요. 치면 20점이 깎이고, 안 치고 참으면 +' + PTS.dodge + '점', 1]],
    b: [[A.mitt[0], '미트', '고리가 줄어들어 공과 만날 때 그 칸을 톡!'], [A.fire, '불꽃 강속구', '빨라요! 점수 2배'], [A.gold, '황금공', '+' + PTS.gold + '점'], [A.bomb, '폭탄 공 (받지 마요!)', '받으면 아웃, 그냥 보내면 +' + PTS.dodge + '점', 1]],
  }[VIEW];
  const tips = {
    a: [R.a.feverAt + '번 연속으로 잡으면 FEVER! ' + R.a.feverSec + '초 동안 점수 2배', '빈 구멍을 치거나 공을 놓치면 연속이 끊겨요', '5번 · 10번 · 20번 연속이면 점수가 1.5배 · 2배 · 3배'],
    c: ['이닝을 깨면 보너스 점수! 9회까지 모두 깨면 우승', '목표를 채워도 시간이 끝날 때까지 더 잡을 수 있어요', '빈 구멍을 치거나 공을 놓치면 연속이 끊겨요'],
    b: ['3번 놓치면 경기 끝', R.b.levelEvery + '개 받을 때마다 공이 빨라지고 아웃 하나가 지워져요'],
  }[VIEW];
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) tips.push('키보드 QWE · ASD · ZXC (또는 숫자판)로도 잡을 수 있어요');
  $('#hpTitle').textContent = '하는 법 · ' + VIEW_INFO[VIEW].name;
  $('#hpList').innerHTML = rows.map(r => '<div class="' + (r[3] ? 'no' : '') + '"><img src="' + r[0] + '" alt=""><p><b>' + esc(r[1]) + '</b>' + esc(r[2]) + '</p></div>').join('') + '<ul>' + tips.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>';
  openTop('#help');
}
const TOPS = ['#rank', '#help', '#sets'];

/* ---------- 튜토리얼: 처음 할 때 직접 해 보며 익히기 (모드마다 한 번, 설정·하는 법에서 다시) ---------- */
function tutSteps() {
  const m = CFG.team.mascot, S = [
    { type: 'ball', hole: 4, text: '구멍에서 공이 나오면 톡! 쳐서 잡아요' },
    { type: 'gold', hole: 2, text: '반짝이는 황금공은 +' + PTS.gold + '점! 톡!' },
  ];
  if (VIEW === 'c') S.push({ type: 'iron', hole: 3, text: '쇠공은 3번 톡톡톡 쳐야 잡혀요' });
  S.push({ type: 'bk', hole: VIEW === 'c' ? 7 : 6, stay: 2.6, text: m + '는 우리 편! 치지 말고 들어갈 때까지 기다려요' });
  S.push({ type: 'mix', text: '공만 골라서 잡아요! ' + m + '는 그냥 둬요' });
  return S;
}
function tutBegin() {
  G.tut = { i: 0, steps: tutSteps(), ents: [], next: G.t + 0.9, ouch: false, fin: 0 };
  $('#tut').hidden = false; $('#tutImg').src = CFG.sprites.peek;
  tutSay('연습해 봐요!', '천천히 따라 하면 돼요. 시간은 안 흘러요');
  big('연습', '조작을 익혀 봐요', '#7dffb0');
}
function tutSay(head, txt) { $('#tutStep').textContent = head; $('#tutTxt').textContent = txt; const el = $('#tut'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
function tutHide() { $('#tut').hidden = true; }
function tutPut(hole, type, stay) {
  const e = { h: hole, type, t0: G.t, up: 0.17, stay: stay || 99, down: 0.18, st: 'live', hp: type === 'iron' ? 3 : 1, hitT: -9, ouchT: 0, tut: 1 };
  G.ents.push(e); const h = L.holes[hole]; puff(h.x, h.y, h.kind === 'mound' ? '#a9794a' : '#9ff6ff', 6, h.s * CFG.holeMeta[h.kind].rx); sfx('pop');
  if (type === 'bk') G.pops.push({ x: h.x, y: h.y - h.s * CFG.holeMeta[h.kind].rx * 2.3, t0: G.t + 0.16, text: '참아요!', color: '#ff8fa5', size: 1.05 });
  return e;
}
function tutUpdate() {
  const T = G.tut, n = T.steps.length;
  if (T.fin) { if (G.t >= T.fin) { LS.set('tut.' + VIEW, true); tutHide(); start('skip'); } return; }
  if (T.i >= n) return;
  const s = T.steps[T.i];
  if (!T.ents.length) {
    if (G.t < T.next) return;
    T.ouch = false;
    if (s.type === 'mix') { const hs = VIEW === 'c' ? [0, 2, 6] : [0, 4, 8]; T.ents = [tutPut(hs[0], 'ball'), tutPut(hs[1], 'bk', 2.8), tutPut(hs[2], 'ball')]; }
    else T.ents = [tutPut(s.hole, s.type, s.stay)];
    tutSay((T.i + 1) + ' / ' + n, s.text); return;
  }
  if (T.ents.some(e => e.st === 'ouch')) T.ouch = true;
  if (!T.ents.every(e => e.st === 'gone' || !G.ents.includes(e))) return;
  T.ents = []; T.next = G.t + 1.1;
  if (T.ouch) { tutSay((T.i + 1) + ' / ' + n, '앗! ' + CFG.team.mascot + '는 치면 안 돼요. 한 번 더 해 봐요'); return; }
  T.i++; sfx('clock');
  if (T.i >= n) { tutSay('준비 완료!', '이제 진짜 경기를 시작해요'); big('준비 완료!', '진짜 경기 시작!', '#ffd23f'); sfx('clear'); T.fin = G.t + 1.6; }
  else tutSay('잘했어요! 👍', T.steps[T.i].text);
}
function tutDraw() {                                  // 칠 곳에 깜빡이는 고리 + 「톡!」
  const T = G.tut; if (!T || T.fin) return;
  for (const e of T.ents) {
    if (e.st !== 'live' || e.type === 'bk' || entP(e) < 0.9) continue;
    const h = L.holes[e.h], HM = CFG.holeMeta[h.kind], rx = h.s * HM.rx, q = (G.t * 1.6) % 1, cy = h.y - rx * 0.75;
    ctx.save(); ctx.strokeStyle = '#7dffb0'; ctx.lineWidth = 5; ctx.globalAlpha = 1 - q; ctx.beginPath(); ctx.arc(h.x, cy, rx * (1.1 + q * 0.7), 0, 6.283); ctx.stroke(); ctx.restore();
    text('톡!', h.x + rx * 1.35, cy - rx * 0.9 + Math.sin(G.t * 8) * 4, Math.max(22, rx * 0.6), '#7dffb0', '#10143c');
  }
}
function openTop(id) { TOPS.forEach(t => { $(t).hidden = t !== id; }); guard(); }
function closeTop() { let any = false; TOPS.forEach(t => { if (!$(t).hidden) { $(t).hidden = true; any = true; } }); return any; }

/* ---------- 뒤로 가기 = 멈춤 · 화면 꺼짐 방지 ---------- */
let guarded = false, wake = null;
function guard() { if (guarded) return; try { history.pushState({ catch: 1 }, ''); guarded = true; } catch (e) {} }
addEventListener('popstate', () => {
  guarded = false;
  if (closeTop()) { if (G.on || !$('#result').hidden) guard(); return; }
  if (G.net) { if (!G.over) $('#netAsk').hidden = false; guard(); return; }   // [D36-01]
  if (G.on && !G.over && !G.paused) { pause(true); guard(); return; }
  if (G.on && (G.paused || !$('#result').hidden)) toTitle();
});
function wakeOn() { try { if (navigator.wakeLock && !wake) navigator.wakeLock.request('screen').then(w => { wake = w; w.addEventListener('release', () => { if (wake === w) wake = null; }); }).catch(() => {}); } catch (e) {} }
function wakeOff() { try { if (wake) wake.release(); } catch (e) {} wake = null; }

/* ---------- 모드 바꾸기 (다시 불러오지 않고 그 자리에서) ---------- */
function setView(v) {
  if (!VIEWS.includes(v) || v === VIEW) return;
  document.body.classList.remove('v' + VIEW); VIEW = v; document.body.classList.add('v' + VIEW);
  if (MODES.includes(v)) LS.set('mode', v);
  for (const k in HUD) delete HUD[k];
  $('#hBar').parentNode.classList.remove('low', 'fever'); $('#hRt').textContent = '0';
  reset(); G.on = false; G.over = true; CUR.entry = null;
  if (!IMG['bg_t_' + v]) loadBg(v).then(resize);
  resize(); setupTitle();
}

/* ---------- 자동 플레이 (캡처·난이도 점검용) ---------- */
function botStep() {
  const sk = G.bot;
  if (VIEW === 'b') {
    for (const p of G.pitches) { if (p.st !== 'fly') continue; if (p.plan === undefined) p.plan = rnd2() < (p.type === 'bomb' ? (1 - sk) * 0.45 : sk) ? p.t0 + p.T + (rnd2() - 0.5) * 0.2 * (1.3 - sk) : null; if (p.plan != null && G.t >= p.plan) { p.plan = null; const c = cellXY(p.cell); tapB(c.x, c.y); } }
    return;
  }
  for (const e of G.ents) {
    if (!live(e)) continue;
    if (e.plan === undefined) { const react = 0.28 + rnd2() * 0.5 * (1.4 - sk); e.plan = e.type === 'bk' ? (rnd2() < (1 - sk) * 0.5 ? e.t0 + react : null) : (rnd2() < sk ? e.t0 + react : null); e.n = e.type === 'iron' ? 3 : 1; }
    if (e.plan != null && G.t >= e.plan && entP(e) > 0.3) { G.taps++; tapHole(e.h); if (--e.n > 0) e.plan = G.t + 0.16; else e.plan = null; }
  }
  if (rnd2() < (1 - sk) * 0.01) { G.taps++; tapHole(Math.floor(rnd2() * L.holes.length)); }
}
function sim(sec, skill, quiet) {
  G.bot = skill; G.mute = !!quiet;
  const end = G.t + sec; while (G.t < end && !G.over) update(1 / 60);
  G.mute = false;
}

// 시안 캡처용: 여러 가지 공이 한 화면에 보이는 장면을 차려 놓고 멈춤
function stage() {
  const put = (h, type, o) => G.ents.push(Object.assign({ h, type, t0: G.t - 0.6, up: 0.17, stay: 99, down: 0.18, st: 'live', hp: type === 'iron' ? 2 : 1, hitT: -9, ouchT: 0 }, o));
  G.mute = true;
  if (VIEW === 'a') {
    Object.assign(G, { left: 38.4, score: 860, combo: 6, best: 9, caught: 31 });
    put(0, 'ball'); put(2, 'bk'); put(4, 'gold'); put(6, 'fire'); put(5, 'ball'); G.taps++; tapHole(5); G.t += 0.13; put(8, 'ball', { t0: G.t - 0.075 });
  } else if (VIEW === 'c') {
    Object.assign(G, { inn: 4, innT: 11.2, innCaught: 6, score: 1380, combo: 4, best: 12, rest: 0 });
    put(0, 'ball'); put(2, 'bk'); put(3, 'iron'); put(5, 'gold'); put(7, 'ball'); G.taps++; tapHole(7); G.t += 0.13; put(1, 'ball', { t0: G.t - 0.075 });
  } else {
    Object.assign(G, { lv: 3, lvCnt: 3, score: 720, caught: 21, outs: 1, combo: 6, best: 9 });
    G.pitches.push({ type: 'ball', cell: 6, from: 6, T: 1, t0: G.t - 1.02, st: 'fly', km: 79 });
    const c = cellXY(6); tapB(c.x, c.y); G.t += 0.1;
    G.pitches.push({ type: 'fire', cell: 2, from: 2, T: 0.8, t0: G.t - 0.6, st: 'fly', km: 103 });
    G.pitches.push({ type: 'bomb', cell: 3, from: 3, T: 1, t0: G.t - 0.8, st: 'fly', km: 0, n: 9 });
    G.pit = { pose: 0, until: 0 }; G.nextPitch = G.t + 9;
  }
  G.mute = false; G.frozen = true;
}

/* ---------- 입력 ---------- */
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); auInit();
  const mouse = e.pointerType === 'mouse'; document.body.classList.toggle('mouse', mouse); M.on = mouse; M.x = e.clientX; M.y = e.clientY;
  tapAt(e.clientX, e.clientY);
});
cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { M.on = true; M.x = e.clientX; M.y = e.clientY; document.body.classList.add('mouse'); } });
cv.addEventListener('pointerleave', () => { M.on = false; });
cv.addEventListener('contextmenu', e => e.preventDefault());
const KEYSET = { a: 'qweasdzxc', b: 'qweasdzxc', c: 'qweadzxc' }, NUMSET = { a: '789456123', b: '789456123', c: '78946123' };
addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') { if (e.key === 'Enter') e.target.blur(); return; }
  if (e.key === 'Escape') { if (closeTop()) return; if (G.on && !G.over) pause(!G.paused); return; }
  if (TOPS.some(t => !$(t).hidden)) return;
  if (e.key === 'p') { if (G.on && !G.over) pause(!G.paused); return; }
  if ((e.key === 'Enter' || e.key === ' ') && !$('#title').hidden) { e.preventDefault(); if (!$('#bStart').classList.contains('wait')) start(); return; }
  if (e.repeat) return;
  let i = KEYSET[VIEW].indexOf(e.key.toLowerCase()); if (i < 0) i = NUMSET[VIEW].indexOf(e.key); if (i < 0) return;
  if (VIEW === 'b') { const c = cellXY(i); tapAt(c.x, c.y); } else if (G.on && !G.over && !G.paused && G.rest <= 0) { G.taps++; tapHole(i); }
});
$('#bStart').onclick = () => { if (!$('#bStart').classList.contains('wait')) start(); };
$('#bVs').onclick = () => { if (!$('#bStart').classList.contains('wait')) netOpen(); };   // [D36-01]
$('#nAgain').onclick = () => { if (G.net) G.net.ses.toLobby(); }; $('#nExit').onclick = $('#nLeave').onclick = netQuit; $('#nStay').onclick = () => { $('#netAsk').hidden = true; };
$('#bPause').onclick = () => pause(true);
$('#bResume').onclick = () => pause(false);
$('#bRetry').onclick = start; $('#bAgain').onclick = start;
$('#bQuit').onclick = toTitle; $('#bRsHome').onclick = toTitle;
$('#tSet').onclick = $('#bPSet').onclick = () => { auInit(); drawOpts(); clearArm(false); openTop('#sets'); };
$('#tRank').onclick = $('#bRsRank').onclick = () => window.DYRank ? DYRank.open({ mode: VIEW }) : showRank(VIEW);   // [D16-01]
if (window.DYRank) { DYRank.setup({ game: 'catch', modes: Object.fromEntries(MODES.map(v => [v, VIEW_INFO[v].name])), unit: '점' }); MODES.forEach(v => DYRank.importLocal(v, rankGet(v))); }
$('#tHelp').onclick = showHelp;
$('#bOther').onclick = () => { const v = $('#bOther').dataset.v; if (v) { setView(v); start(); } };
$('#sSfx').onclick = () => { auInit(); setOpt('sfx', !AU.sfxOn); if (AU.sfxOn) SFX.catch(); };
$('#sBgm').onclick = () => { auInit(); setOpt('bgm', !AU.bgmOn); };
$('#sVib').onclick = () => setOpt('vib', !AU.vibOn);
let clearT = 0;
function clearArm(on) { clearTimeout(clearT); const b = $('#sClear'); b.classList.toggle('arm', on); b.textContent = on ? '정말 지울까요? 한 번 더 누르면 지워져요' : '순위 · 최고 점수 지우기'; if (on) clearT = setTimeout(() => clearArm(false), 4000); }
$('#sTut').onclick = $('#hpTut').onclick = () => { if (VIEW === 'b') return; auInit(); start('tut'); };
$('#tutSkip').onclick = () => { LS.set('tut.' + VIEW, true); start('skip'); };
$('#sClear').onclick = () => {
  if (!$('#sClear').classList.contains('arm')) return clearArm(true);
  VIEWS.forEach(v => { try { localStorage.removeItem(CFG.storagePrefix + 'rank.' + v); localStorage.removeItem(CFG.storagePrefix + 'hi.' + v); } catch (e) {} });
  CUR.entry = null; $('#rsRk').hidden = true; $('#tHi').textContent = '0'; clearArm(false); $('#sClear').textContent = '지웠어요';
};
document.querySelectorAll('.ov.top').forEach(o => { o.addEventListener('click', e => { if (e.target === o || e.target.hasAttribute('data-close')) o.hidden = true; }); });
// 순위에 올릴 이름 (4글자까지, 기기가 기억)
$('#rsName').addEventListener('input', e => {
  if (e.isComposing) return;
  const n = Array.from(e.target.value.replace(/\s/g, '')).slice(0, 4).join(''); if (n !== e.target.value) e.target.value = n;
  saveName(n);
});
$('#rsName').addEventListener('compositionend', e => { const n = Array.from(e.target.value.replace(/\s/g, '')).slice(0, 4).join(''); e.target.value = n; saveName(n); });
function saveName(n) { LS.set('name', n); if (CUR.entry) { CUR.entry.n = n; LS.set('rank.' + CUR.view, CUR.list); } }
document.addEventListener('visibilitychange', () => { if (document.hidden && G.on && !G.over && !G.paused && !G.net) pause(true); });
addEventListener('pageshow', e => { if (e.persisted) guarded = false; });
addEventListener('resize', () => { resize(); titleBg(); }); addEventListener('orientationchange', () => setTimeout(resize, 200));

/* ---------- 타이틀 꾸미기 ---------- */
let titleWide = null;
function titleBg() {                                 // 가로 화면이면 가로 그림, 세로면 세로 그림
  const wide = matchMedia('(orientation:landscape) and (min-width:560px)').matches; if (wide === titleWide) return;
  titleWide = wide; $('.t-bg').style.backgroundImage = 'url(' + (wide ? CFG.photos.titleW : CFG.photos.titleT) + ')';
}
function setupTitle() {
  const A = CFG.art, S = CFG.sprites, info = VIEW_INFO[VIEW];
  $('#tEn').textContent = CFG.title.en; $('#tKo').textContent = CFG.title.ko; $('#tSub').textContent = MODES.length > 1 ? info.sub : CFG.title.sub;
  $('#tBack').href = CFG.backUrl; document.title = CFG.title.ko + ' · ' + CFG.team.name + ' 게임';
  titleBg();
  const HOW = {
    a: [[A.ball, '야구공', '톡! 하고 잡아요'], [A.gold, '황금공', '점수가 5배!'], [S.peek, CFG.team.mascot, '우리 편! 잡지 마요', 1]],
    b: [[A.mitt[0], '미트', '공이 오는 칸을 톡!'], [A.fire, '불꽃 강속구', '빨라요! 점수 2배'], [A.bomb, '폭탄 공', '받지 마요! 아웃', 1]],
    c: [[A.ball, '목표만큼', '20초 안에 잡아요'], [A.iron, '쇠공', '3번 톡톡톡!'], [S.peek, CFG.team.mascot, '우리 편! 잡지 마요', 1]],
  }[VIEW];
  $('#tHow').innerHTML = HOW.map(h => '<div class="' + (h[3] ? 'no' : '') + '"><img src="' + h[0] + '" alt=""><b>' + h[1] + '</b><span>' + h[2] + '</span></div>').join('');
  // 모드 고르기 (모드가 하나뿐이면 숨김)
  $('#tMode').hidden = MODES.length < 2;
  $('#tModeL').textContent = CFG.preview ? '시안 바꿔 보기' : '모드 고르기';
  $('#tModeBtns').innerHTML = MODES.map(v => '<button data-v="' + v + '" class="' + (v === VIEW ? 'on' : '') + '"><b>' + esc(VIEW_INFO[v].name) + '</b><small>' + esc(VIEW_INFO[v].tag) + '</small></button>').join('');
  $('#tModeBtns').querySelectorAll('button').forEach(b => { b.onclick = () => { auInit(); if (b.dataset.v !== VIEW) { setView(b.dataset.v); sfx('pop'); } }; });
  $('#tHi').textContent = LS.get('hi.' + VIEW, 0);
  $('#bVs').hidden = !netShown();
  drawOpts();
}

/* ---------- 시작 ---------- */
let last = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000); last = ts;
  if (G.on && !G.over && !G.paused && !G.frozen) update(dt);
  if (G.net) netTick();
  hud(); draw();
  requestAnimationFrame(frame);
}
setupTitle(); reset(); G.on = false; G.over = true;
$('#bStart').classList.add('wait');
loadAll().then(() => {
  $('#bStart').classList.remove('wait'); resize();
  if (SHOT === 'play' || SHOT === 'result' || SHOT === 'stage') {
    start(); $('#big').innerHTML = ''; bgmStop(); G.rest = 0;
    const skill = +(QS.get('skill') || 0.92);
    if (SHOT === 'stage') stage();
    else if (SHOT === 'result') { sim(9999, skill, true); }
    else {
      sim(+(QS.get('t') || 20), skill, true); G.bot = skill; G.mute = true;
      for (let i = 0; i < 1500 && !G.over; i++) {                         // 보기 좋은 순간(잡는 중 + 공 여러 개)까지 조금 더
        update(1 / 60);
        const ok = VIEW === 'b' ? G.pitches.some(p => p.st === 'fly' && (G.t - p.t0) / p.T > 0.62 && (G.t - p.t0) / p.T < 0.8) && G.pops.length > 0
          : G.gloves.some(g => g.kind === 'catch' && G.t - g.t0 > 0.09 && G.t - g.t0 < 0.17) && G.ents.filter(e => live(e) && entP(e) > 0.9).length >= 2 && G.rest <= 0;
        if (ok) break;
      }
      G.frozen = true; G.bot = 0; G.mute = false;
    }
  }
  requestAnimationFrame(ts => { last = ts; frame(ts); });
  if (netShown() && !SHOT) { const c = window.DYNet.roomFromUrl(); if (c) setTimeout(() => netOpen(c), 300); }   // [D36-01] QR(?room=1234)로 들어옴
});
// 다른 모드 배경은 뒤에서 미리 받아 둠
addEventListener('load', () => setTimeout(() => MODES.filter(v => v !== VIEW).forEach(v => loadBg(v)), 600));
window.__catch = { G, L, CFG, M, entP, holeAt, get W() { return W; }, get H() { return H; }, get ready() { return !!L.holes.length; }, sim, netOpen, netSched, start: how => start(how || 'skip'), tut: () => start('tut'), tapHole, grade, setView, showRank, showHelp, get VIEW() { return VIEW; } };
})();
