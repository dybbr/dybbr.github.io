// [D13-01] 벽돌 홈런 — 대연초 야구부 벽돌 깨기 (서버 호출 없음, 점수는 기기에만 저장)
// 하코 선택(12-03): B 풀스윙 = 끌어서 이동 + 손을 떼면 스윙. 9이닝, 아이템 6종, 기기 순위, 등급.
// 고르지 않은 방식도 남겨 둠: ?v=a 나이트 게임(스윙 없음) · ?v=c 연속 투구(밀어서 조준)
// 시험용: ?auto (자동 플레이) · ?seed=숫자 · window.__brick
// [D36-03] 🤝 친구랑 같은 판 대결: 폰 여러 대(2~6명)가 똑같은 벽돌판 · 아이템 · 출발 각도로 3분 점수 대결 (../net.js)
(function () {
'use strict';
const CFG = window.BRICK_CONFIG || {};
const QS = new URLSearchParams(location.search);
const V = ['a', 'b', 'c'].includes(QS.get('v')) ? QS.get('v') : (CFG.variant || 'a');
const AUTO = QS.has('auto');
const PFX = CFG.storagePrefix || 'brick.';
const store = {
  get(k, d) { try { const v = localStorage.getItem(PFX + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(PFX + k, JSON.stringify(v)); } catch (e) {} },
};
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2, DEG = Math.PI / 180;
let seed = (+QS.get('seed') || (Date.now() & 0x7fffffff)) >>> 0;
function rnd() { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const pick = a => a[Math.floor(rnd() * a.length)];

// ───────── 시안별 글자 ─────────
const VAR = {
  a: { tag: '시안 A', name: '나이트 게임', sub: '정통 배트 벽돌 깨기', stage: 'INNING', outs: 'OUT',
    how: [['👆', '화면 아무 곳이나 좌우로 끌면 배트가 움직여요'], ['@ball', '공을 튕겨 벽돌을 모두 깨면 다음 이닝'], ['@multi', '떨어지는 아이템을 배트로 받으세요'], ['@life', '공을 놓치면 아웃, 한 이닝에 쓰리 아웃이면 끝. 9회까지 도전!']] },
  b: { tag: '시안 B', name: '풀스윙', sub: '타이밍 맞춰 스윙하는 벽돌 깨기', stage: 'INNING', outs: 'OUT',
    how: [['👆', '화면을 좌우로 끌어 배트를 공 아래로 옮겨요'], ['@bat', '공이 노란 칸에 들어올 때 손을 떼면 스윙! 딱 맞으면 벽돌을 뚫는 홈런 타구'], ['@fire', '정타를 모으면 FEVER, 떨어지는 아이템은 배트로 받아요'], ['@life', '공을 놓치면 아웃, 한 이닝에 쓰리 아웃이면 끝. 9회까지 도전!']] },
  c: { tag: '시안 C', name: '연속 투구', sub: '밀어서 조준하는 숫자 벽돌 깨기', stage: 'ROUND', outs: 'BALL',
    how: [['👇', '화면을 아래로 당겨 방향을 잡고 손을 떼면 투구'], ['#7', '벽돌 숫자만큼 맞혀야 깨져요'], ['@ball', '초록 공을 맞히면 다음부터 공이 하나 늘어요'], ['@brick', '벽돌이 부캉이까지 내려오면 끝']] },
}[V];
const TITLE = CFG.title || { en: 'BRICK HOMERUN', ko: '벽돌 홈런' };
const TEAM = CFG.team || {};
const MAIN = V === (CFG.variant || 'a');   // 기본 방식인지 (다른 방식은 ?v= 로만 열림)
const CHIP = MAIN ? (TEAM.name || VAR.name) : VAR.tag + ' · ' + VAR.name;

// ───────── 그림 ─────────
const IMG = {};
function load(key, src) { if (!src) return; const im = new Image(); im.decoding = 'async'; im.src = src; IMG[key] = im; im.onload = () => { if (key === 'brick') SPR_CACHE = {}; }; }
const ok = im => im && im.complete && im.naturalWidth > 0;
const A = CFG.art || {}, CH = CFG.character || {};
['a', 'b', 'c'].forEach(k => { if (V === 'c' ? k === 'c' : true) load('bg_' + k, (CFG.backgrounds || {})[k]); });
// 3이닝마다 배경이 바뀜: 풀스윙은 노을 → 밤 → 외야 담장
const BG_ORDER = V === 'c' ? ['c'] : V === 'a' ? ['a', 'b', 'c'] : ['b', 'a', 'c'];
const bgKey = () => BG_ORDER[Math.floor((Math.max(1, G.stage) - 1) / 3) % BG_ORDER.length];
load('ball', A.ball); load('bat', A.bat); load('brick', A.brick); load('hard', A.hard); load('gold', A.gold); load('bomb', A.bomb); load('steel', A.steel);
Object.keys(A.items || {}).forEach(k => load('i_' + k, A.items[k]));
load('hold', CH.hold); load('windup', CH.windup); load('throw', CH.throw);
const BCOL = CFG.brickColors || ['#ff4b5c', '#ff8a2a', '#ffd23f', '#35d06f', '#36c8ff', '#4d6bff', '#b45cff'];
let SPR_CACHE = {};
function tinted(color) {   // 흰 가죽 벽돌에 색 입히기
  if (SPR_CACHE[color]) return SPR_CACHE[color];
  const c = document.createElement('canvas'); c.width = 192; c.height = 100; const x = c.getContext('2d');
  if (ok(IMG.brick)) {
    x.drawImage(IMG.brick, 0, 0, 192, 100);
    x.globalCompositeOperation = 'multiply'; x.fillStyle = color; x.fillRect(0, 0, 192, 100);
    x.globalCompositeOperation = 'destination-in'; x.drawImage(IMG.brick, 0, 0, 192, 100);
    x.globalCompositeOperation = 'source-atop';
    const g = x.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(.42, 'rgba(255,255,255,.04)'); g.addColorStop(1, 'rgba(0,0,30,.22)');
    x.fillStyle = g; x.fillRect(0, 0, 192, 100);
  } else {
    x.fillStyle = color; rr(x, 3, 3, 186, 94, 20); x.fill();
    const g = x.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, 'rgba(255,255,255,.4)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.25)');
    x.fillStyle = g; rr(x, 3, 3, 186, 94, 20); x.fill();
  }
  if (ok(IMG.brick)) SPR_CACHE[color] = c;
  return c;
}
function rr(x, l, t, w, h, r) { x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath(); }

// ───────── 소리 (파일 없이 코드로 만든 효과음·음악) ─────────
const AU = {
  ctx: null, on: store.get('snd', true), sfx: store.get('sfx', true), bgm: store.get('bgm', true), _m: false, out: null, bgmT: 0, step: 0, timer: 0, el: null,
  unlock() {
    if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.out = this.ctx.createGain(); this.out.gain.value = this.on ? 1 : 0; this.out.connect(this.ctx.destination); } catch (e) { return; } }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  },
  set(on) { this.on = on; store.set('snd', on); if (this.out) this.out.gain.value = on ? 1 : 0; if (this.el) this.el.muted = !on || !this.bgm; document.body.classList.toggle('mute', !on); },
  flip(k) { this[k] = !this[k]; store.set(k, this[k]); if (this.el) this.el.muted = !this.on || !this.bgm; },
  tone(f, d, type, vol, to, delay) {
    if (!this.ctx || !this.on || (this._m ? !this.bgm : !this.sfx)) return; const c = this.ctx, t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || .2, t + .008); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + d + .02);
  },
  noise(d, vol, hp, delay) {
    if (!this.ctx || !this.on || (this._m ? !this.bgm : !this.sfx)) return; const c = this.ctx, t = c.currentTime + (delay || 0), n = Math.floor(c.sampleRate * d), buf = c.createBuffer(1, n, c.sampleRate), a = buf.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp || 800; g.gain.value = vol || .2;
    s.buffer = buf; s.connect(f); f.connect(g); g.connect(this.out); s.start(t);
  },
  // 배경 음악: 8분음표 16칸짜리 4마디를 되풀이
  bgmStart() {
    if (!this.ctx || this.timer) return;
    if (CFG.music && CFG.music.bgm) { if (!this.el) { this.el = new Audio(CFG.music.bgm); this.el.loop = true; this.el.volume = CFG.music.volume || .5; } this.el.muted = !this.on || !this.bgm; this.el.play().catch(() => {}); return; }
    this.bgmT = this.ctx.currentTime + .1; this.step = 0;
    this.timer = setInterval(() => this.bgmTick(), 40);
  },
  bgmStop() { if (this.timer) { clearInterval(this.timer); this.timer = 0; } if (this.el) this.el.pause(); },
  bgmTick() {
    if (!this.ctx || !this.on || !this.bgm) { if (this.ctx) this.bgmT = this.ctx.currentTime + .1; return; }
    this._m = true;
    const bpm = V === 'a' ? 132 : V === 'b' ? 124 : 112, st = 60 / bpm / 2, c = this.ctx;
    const roots = V === 'c' ? [0, 5, -3, 2] : [0, -4, 3, -2], lead = V === 'b' ? [12, 15, 19, 15, 12, 7, 10, 7] : [0, 7, 12, 7, 15, 12, 7, 12];
    while (this.bgmT < c.currentTime + .15) {
      const s = this.step % 64, bar = Math.floor(s / 16), i = s % 16, t = this.bgmT - c.currentTime, root = 110 * Math.pow(2, roots[bar] / 12), v = (CFG.music && CFG.music.volume || .5);
      if (i % 4 === 0) this.tone(120, .13, 'sine', .22 * v, 42, t);                       // 큰북
      if (i % 4 === 2) this.noise(.05, .05 * v, 6000, t);                                  // 하이햇
      if (i % 8 === 4) this.noise(.11, .08 * v, 1800, t);                                  // 작은북
      if (i % 2 === 0) this.tone(root, st * .9, 'triangle', .13 * v, 0, t);                // 베이스
      if (i % 2 === 0 || i === 7 || i === 13) this.tone(root * 4 * Math.pow(2, lead[(i >> 1) % 8] / 12), st * .8, 'square', .028 * v, 0, t);
      this.bgmT += st; this.step++;
    }
    this._m = false;
  },
};
const SFX = {
  bat() { AU.tone(190, .09, 'triangle', .3, 90); AU.noise(.03, .12, 2500); },
  crack(p) { AU.noise(.07, .3, 1500); AU.tone(300, .16, 'square', .16, 110); AU.tone(p ? 660 : 520, .3, 'triangle', .2, p ? 1320 : 780, .03); },
  brick(n) { AU.tone(440 * Math.pow(2, Math.min(n, 14) / 12), .09, 'square', .09); AU.noise(.04, .08, 3000); },
  tick(n) { AU.tone(600 + (n % 12) * 40, .04, 'square', .045); },
  hard() { AU.tone(980, .08, 'square', .07, 700); },
  steel() { AU.tone(1500, .06, 'square', .05, 1100); },
  wall() { AU.tone(240, .04, 'sine', .1); },
  item() { [0, 4, 7, 12].forEach((s, i) => AU.tone(660 * Math.pow(2, s / 12), .09, 'square', .08, 0, i * .05)); },
  boom() { AU.noise(.3, .35, 200); AU.tone(110, .3, 'sine', .3, 40); },
  out() { [0, -3, -7].forEach((s, i) => AU.tone(330 * Math.pow(2, s / 12), .16, 'sawtooth', .09, 0, i * .13)); },
  clear() { [0, 4, 7, 12, 16].forEach((s, i) => AU.tone(523 * Math.pow(2, s / 12), .16, 'square', .09, 0, i * .09)); },
  over() { [0, -2, -5, -9, -12].forEach((s, i) => AU.tone(392 * Math.pow(2, s / 12), .22, 'triangle', .14, 0, i * .17)); },
  whiff() { AU.noise(.09, .08, 900); },
  throw() { AU.noise(.05, .07, 2000); AU.tone(500, .05, 'sine', .05, 800); },
  plus() { AU.tone(880, .07, 'square', .08); AU.tone(1320, .1, 'square', .08, 0, .06); },
  fever() { [0, 3, 7, 10, 12, 15, 19].forEach((s, i) => AU.tone(440 * Math.pow(2, s / 12), .1, 'sawtooth', .07, 0, i * .045)); },
};

// ───────── 화면 크기 ─────────
const W = 360; let H = 640, scale = 1, dpr = 1;
const cv = $('cv'), ctx = cv.getContext('2d'), scr = $('screen'), app = $('app'), ov = $('ov');
function resize() {
  const vw = innerWidth, vh = innerHeight, side = vw >= 900 && vw / vh > 1.15;
  document.body.classList.toggle('wide', side);
  const nb = $('nbBar'), top = ($('top').offsetHeight || 52) + (nb && !nb.hidden ? nb.offsetHeight : 0), availH = vh - top;
  let w = Math.min(vw, availH * (360 / 548), 760); const h = Math.min(availH, w * (800 / 360));
  w = Math.floor(w);
  app.style.width = w + 'px'; scr.style.width = w + 'px'; scr.style.height = Math.floor(h) + 'px';
  H = Math.round(360 * h / w); scale = w / 360; dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  document.documentElement.style.setProperty('--u', (w / 360) + 'px');
}

// ───────── 게임 상태 ─────────
const OUTS = (CFG.rules && CFG.rules.outs) || 3;
const G = {
  state: 'title', t: 0, score: 0, best: store.get('best.' + V, 0), stage: 1, outs: 0, speed: 270,
  balls: [], bricks: [], items: [], parts: [], pops: [], left: 0, rally: 0,
  bat: { x: W / 2, hw: 40, vx: 0, sw: -1, lift: 0, bump: 0, px: W / 2 },
  eff: { big: 0, fire: 0, slow: 0, glove: 0 }, fever: 0, feverT: 0,
  shake: 0, hitstop: 0, flash: 0, banner: null, clearT: 0, idle: 0, newBest: false,
  c: { n: 1, pend: 0, lx: W / 2, nlx: null, aim: null, queue: 0, qt: 0, ang: 0, fly: 0, shift: 0, throwT: 0, flying: 0 },
};
const batY = () => H - 118, floorY = () => H - 90;
const BASE_HW = V === 'b' ? 43 : 40;

// 벽돌 판 (가로 8칸): 1~7 색 벽돌, H 단단한 벽돌, G 황금, B 폭죽, S 강철, . 빈칸
const STAGES = [
  ['11111111', '2G2222G2', '33333333', '444BB444'],
  ['...BB...', '..1111..', '.22GG22.', '33333333', '.44HH44.', '..5555..', '...66...'],
  ['1.1.1.1.', '.2.2.2.2', '3.3.3.3.', 'SS.GG.SS', '5.5.5.5.', '.6.6.6.6', '7B7..7B7'],
  ['HHHHHHHH', 'H1G11G1H', 'H222222H', 'H3B33B3H', 'H444444H', '.SS..SS.'],
  ['SHHHHHHS', '1G1BB1G1', '22222222', '3H3333H3', '44G44G44', '5555B555', '66666666', 'S.S..S.S'],
  ['1......1', '22....22', '333..333', '4G4HH4G4', '.555555.', '..6BB6..', '...77...'],
  ['12121212', '.S.GG.S.', '34343434', 'H.H..H.H', '56565656', '.SB..BS.', '71717171'],
  ['HHHHHHHH', '1G1HH1G1', '22222222', 'S3S33S3S', '44B44B44', '55555555', 'H6H66H6H', '.S....S.'],
  ['GHHHHHHG', 'HH1BB1HH', '22222222', 'S33HH33S', '44444444', '5H5BB5H5', '66666666', 'S7S77S7S', '.H.HH.H.'],
];
const STAGE_NAME = ['플레이 볼!', '다이아몬드', '지그재그', '철벽 수비', '전광판', '독수리 날개', '바둑판', '성벽', '결승전'];
const LAST = STAGES.length;   // 9회까지 깨면 경기 끝
const AB = { cols: 8, mx: 5, gap: 2.5, top: 40, ch: 23.5 };
const abTop = () => Math.round(40 + Math.max(0, H - 600) * .42);   // 화면이 길면 벽돌을 조금 내려 공이 오가는 시간을 맞춤
const baseSpeed = n => Math.min(450, 326 + (n - 1) * 13);
const CC = { cols: 7, mx: 4, gap: 3, top: 8, rows: 13 };
const cCh = () => clamp((floorY() - 30 - CC.top) / CC.rows, 28, 54);   // 줄 수는 어느 화면이든 같게 (난이도가 화면 크기에 따라 달라지지 않게)

function loadStage(n) {
  const pat = STAGES[(n - 1) % STAGES.length], cw = (W - AB.mx * 2 + AB.gap) / AB.cols;
  G.bricks = []; G.left = 0; G.items = [];
  pat.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch === '.') return;
    const k = { x: AB.mx + c * cw, y: abTop() + r * AB.ch, w: cw - AB.gap, h: AB.ch - AB.gap, r, c, hp: 1, type: 'n', color: BCOL[(r + (n - 1)) % BCOL.length], flash: 0, born: G.t + r * .05 + c * .02 };
    if (ch === 'H') { k.type = 'hard'; k.hp = 2; } else if (ch === 'G') k.type = 'gold'; else if (ch === 'B') k.type = 'bomb'; else if (ch === 'S') k.type = 'steel'; else k.color = BCOL[(+ch - 1) % BCOL.length];
    if (k.type !== 'steel') G.left++;
    G.bricks.push(k);
  }));
  G.speed = baseSpeed(n); G.total = G.left;
  if (G.net) netItems(n);   // [D36-03] 대결: 어느 벽돌에서 무슨 아이템이 나올지 모든 폰이 같게
}
function newBall(x, y, ang) { return { x, y, r: 6.5, vx: Math.sin(ang), vy: -Math.cos(ang), boost: 1, pierce: 0, power: null, batT: -9, trail: [], rot: 0, stuck: 0 }; }
function toReady() {
  G.breakT = G.t; G.state = 'ready'; G.balls = [newBall(G.bat.x, batY() - 14, 0)]; G.eff.big = G.eff.fire = G.eff.slow = 0; G.items = []; G.rally = 0; G.idle = 0;
  G.banner = { txt: '손을 떼면 출발!', sub: G.stage + '회 · ' + (STAGE_NAME[(G.stage - 1) % LAST] || ''), t: 0, hold: true };
}
// [D13-02] 처음 한 번 조작 연습(튜토리얼): 끌기 → 떼서 출발 → 떼서 스윙 → 홈런 타구. 공을 놓쳐도 아웃 없음.
const TUT_STEPS = V === 'b' ? ['drag', 'launch', 'swing', 'homer'] : ['drag', 'launch', 'catch'];
const TUT_TXT = {
  drag: ['화면을 좌우로 끌어 보세요', '노란 자리까지 배트를 옮겨요'],
  launch: ['손을 떼면 공이 출발!', '화면을 눌렀다가 떼 보세요'],
  swing: ['공이 노란 칸에 오면 손 떼기!', '배트로 공 밑에 가서 기다렸다가 떼면 스윙'],
  homer: ['이번엔 홈런 타구!', '공이 배트에 거의 닿을 때 떼면 벽돌을 뚫어요'],
  catch: ['공을 배트로 받아 보세요', '공이 떨어지는 곳으로 배트를 끌어요'],
};
function tutNeeded() { return V !== 'c' && !AUTO && !store.get('tut.' + V, 0); }
function startTut() {
  startGame(true);
  G.tut = { i: 0, t: 0, tx: [W * .26, W * .74], ok: 0, tries: 0 };
  G.bricks = []; G.left = 0;
  const cw = (W - AB.mx * 2 + AB.gap) / AB.cols;
  for (let r = 0; r < 2; r++) for (let c = 0; c < AB.cols; c++) { G.bricks.push({ x: AB.mx + c * cw, y: abTop() + (r + 1) * AB.ch, w: cw - AB.gap, h: AB.ch - AB.gap, r, c, hp: 1, type: 'n', color: BCOL[(r * 2 + c) % BCOL.length], flash: 0, born: G.t }); G.left++; }
  G.banner = null; $('btnSkip').hidden = false; hud();
}
function tutStep() { return G.tut ? TUT_STEPS[G.tut.i] : null; }
function tutNext() {
  const T = G.tut; if (!T) return; T.i++; T.t = 0; T.tries = 0; SFX.item(); G.flash = .25;
  pop(W / 2, batY() - 150, T.i >= TUT_STEPS.length ? '' : '잘했어요!', '#7dffb0', 22, 1);
  if (T.i >= TUT_STEPS.length) endTut(true);
}
function endTut(done) {
  if (!G.tut) return; store.set('tut.' + V, 1); $('btnSkip').hidden = true;
  if (done) { G.tut.end = 1; G.banner = { txt: '준비 끝!', sub: '이제 1회 시작', t: 0 }; G.balls = []; G.state = 'clear'; G.clearT = 0; G.won = true; timers.push({ t: G.t + 1.6, fn: () => { G.tut = null; startGame(); } }); }
  else { G.tut = null; startGame(); }
}
function startGame(tutor) {
  if (tutor !== true && !G.net && tutNeeded()) return startTut();
  G.tut = null; $('btnSkip').hidden = true;
  AU.unlock(); AU.bgmStart();
  Object.assign(G, { score: 0, stage: 1, outs: 0, parts: [], pops: [], items: [], fever: 0, feverT: 0, newBest: false, shake: 0, hitstop: 0, won: false, totalOuts: 0, homers: 0, rankAt: -1 });
  timers.length = 0; trap(); keepAwake(true);
  G.eff = { big: 0, fire: 0, slow: 0, glove: 0 }; G.bat.x = W / 2; G.bat.hw = BASE_HW;
  ov.className = 'ov'; ov.innerHTML = '';
  if (V === 'c') { Object.assign(G.c, { n: 1, pend: 0, lx: W / 2, nlx: null, aim: null, queue: 0, fly: 0, shift: 0, flying: 0 }); G.bricks = []; G.balls = []; cSpawnRow(); G.state = 'aim'; G.banner = { txt: '아래로 당겨서 조준!', sub: 'ROUND 1', t: 0, hold: true }; }
  else { loadStage(1); toReady(); }
  hud();
}
function addScore(n) { if (G.tut || (G.net && G.net.done)) return; G.score += n; if (G.score > G.best && !G.net) { G.best = G.score; G.newBest = true; } hudDirty = true; }
function pop(x, y, txt, col, size, life) { const hw = String(txt).length * (size || 15) * .56 + 6; G.pops.push({ x: clamp(x, hw, W - hw), y: Math.max(16, y), txt, col: col || '#fff', size: size || 15, t: 0, life: life || .9 }); }
window.D3NO = V === 'c';
const on3 = () => !!(window.D3 && D3.on);   // [D53-02] 3D 화면이면 벽돌 · 공 · 배트 · 파편은 view3d.js 가 그림 (글자 · 안내 · 스윙 칸만 여기서)
function burst(x, y, col, n, sp) {
  if (on3()) D3.fx.chunks(x, y, Math.min(n, 9), col, { s: 6, v: sp || 120 });
  for (let i = 0; i < n; i++) { const a = rnd() * TAU, s = (sp || 120) * (.4 + rnd()); G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, g: 320, t: 0, life: .45 + rnd() * .4, col, sz: 2 + rnd() * 3.5, rot: rnd() * TAU, vr: (rnd() - .5) * 14, sq: true }); }
}
function spark(x, y, col, n) { if (on3()) D3.fx.sparks(x, y, n, [col, '#ffffff'], 16); for (let i = 0; i < n; i++) { const a = rnd() * TAU, s = 60 + rnd() * 160; G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 0, t: 0, life: .2 + rnd() * .25, col, sz: 1.5 + rnd() * 2 }); } }
function ring(x, y, col, r) { if (on3() && r > 30) D3.fx.ring(x, y, col, 20); G.parts.push({ x, y, vx: 0, vy: 0, g: 0, t: 0, life: .35, col, ring: r || 26 }); }

// ───────── 벽돌 맞히기 ─────────
const RALLY = ['', '', '2루타!', '3루타!', '홈런!'];
function damage(k, b) {
  k.flash = 1;
  if (k.type === 'steel') { SFX.steel(); spark(b.x, b.y, '#dfe8ff', 4); return; }
  k.hp--;
  if (V === 'c') { addScore(1); SFX.tick(k.hp); }
  if (k.hp <= 0) breakBrick(k, b); else if (V !== 'c') { SFX.hard(); spark(b.x, b.y, '#fff', 5); }
}
function breakBrick(k, b, chain) {
  if (k.dead) return; k.dead = true; G.left--; G.breakT = G.t;
  const cx = k.x + k.w / 2, cy = k.y + k.h / 2, col = V === 'c' ? cColor({ hp: k.max, dbl: k.dbl }) : k.type === 'gold' ? '#ffd23f' : k.type === 'hard' ? '#cfd8ea' : k.type === 'bomb' ? '#ff7a2a' : (k.color || '#fff');
  burst(cx, cy, col, V === 'c' ? 7 : 9, 150); ring(cx, cy, col, 22);
  if (V === 'c') { addScore(10); SFX.brick(4); G.shake = Math.max(G.shake, 2); return; }
  G.rally++;
  const pts = 10 * Math.min(G.rally, 8) * (k.type === 'gold' ? 3 : 1);
  addScore(pts); SFX.brick(G.rally);
  const lab = G.t - (G.labT || -9) > .22; if (lab && V === 'a' && G.rally >= 2 && G.rally <= 8) G.labT = G.t;
  if (lab && V === 'a' && G.rally >= 2 && G.rally <= 4) pop(cx, cy - 6, RALLY[G.rally], G.rally === 4 ? '#ffd23f' : '#fff', G.rally === 4 ? 22 : 16, 1);
  else if (lab && V === 'a' && G.rally === 8) pop(cx, cy - 6, '만루 홈런!', '#ff5fa8', 24, 1.2);
  else pop(cx, cy, '+' + pts, col, 11, .6);
  if (G.rally >= 4) G.shake = Math.max(G.shake, 3);
  if (k.type === 'bomb') { SFX.boom(); G.shake = 9; G.flash = .5; ring(cx, cy, '#ffd23f', 70); setTimeoutG(() => G.bricks.forEach(o => { if (!o.dead && o.type !== 'steel' && Math.abs(o.r - k.r) <= 1 && Math.abs(o.c - k.c) <= 1) breakBrick(o, b, true); }), 70); }
  if (G.net ? (k.item && (k.type === 'gold' || (!chain && G.items.length < 3))) : (k.type === 'gold' || (!chain && rnd() < ITEM_P && G.items.length < 3))) dropItem(cx, cy, k.type === 'gold', G.net && k.item);
  if (V === 'b' && k.type === 'gold') addFever(.2);
}
const timers = [];
function setTimeoutG(fn, ms) { timers.push({ t: G.t + ms / 1000, fn }); }   // 게임 시간으로 도는 타이머 (멈춤·빨리 감기에도 맞음)
const ITEM_NAME = { glove: '글러브 받침!', multi: '공 3개!', fire: '불꽃 강속구!', big: '빅 배트!', slow: '체인지업!', life: '아웃 하나 지움!' };
const ITEM_BAG = ['multi', 'multi', 'multi', 'big', 'big', 'big', 'fire', 'fire', 'glove', 'glove', 'slow', 'slow', 'life'], ITEM_P = V === 'a' ? .17 : .11;
function dropItem(x, y, gold, fixed) {
  let type = fixed || pick(ITEM_BAG); if (type === 'life' && G.outs === 0) type = 'multi'; if (type === 'glove' && G.eff.glove) type = 'multi';
  G.items.push({ x, y, type, t: 0 });
}
function takeItem(it) {
  SFX.item(); pop(G.bat.x, batY() - 26, ITEM_NAME[it.type], '#ffd23f', 17, 1.1); ring(it.x, batY(), '#ffd23f', 34); addScore(50);
  if (it.type === 'big') G.eff.big = 14; else if (it.type === 'fire') G.eff.fire = 7; else if (it.type === 'slow') G.eff.slow = 8; else if (it.type === 'glove') G.eff.glove = 1;
  else if (it.type === 'life') { G.outs = Math.max(0, G.outs - 1); hudDirty = true; }
  else if (it.type === 'multi') { const add = []; G.balls.forEach(b => { if (G.balls.length + add.length >= 12) return; const a = Math.atan2(b.vx, -b.vy); [-.42, .42].forEach(d => { const n = newBall(b.x, b.y, a + d); n.batT = b.batT; add.push(n); }); }); G.balls.push(...add); }
}
function addFever(v) { if (G.feverT > 0) return; G.fever = Math.min(1, G.fever + v); if (G.fever >= 1) { G.fever = 0; G.feverT = 8; SFX.fever(); G.flash = .5; G.banner = { txt: 'FEVER!', sub: '모든 타구가 홈런', t: 0 }; } }

function hitBricks(b, px, py) {
  for (let i = 0; i < G.bricks.length; i++) {
    const k = G.bricks[i]; if (k.dead || k.pick) continue;
    if (b.x + b.r < k.x || b.x - b.r > k.x + k.w || b.y + b.r < k.y || b.y - b.r > k.y + k.h) continue;
    const nx = clamp(b.x, k.x, k.x + k.w), ny = clamp(b.y, k.y, k.y + k.h), dx = b.x - nx, dy = b.y - ny;
    if (dx * dx + dy * dy > b.r * b.r) continue;
    const through = V !== 'c' && k.type !== 'steel' && (b.pierce > 0 || G.eff.fire > 0);
    damage(k, b); b.stuck = 0;
    if (through) { if (k.dead && b.pierce > 0 && b.pierce < 90) b.pierce--; if (!k.dead) { /* 단단한 벽돌은 한 번 더 */ k.hp = 0; breakBrick(k, b); } continue; }
    if (k.type === 'steel' && b.pierce) { b.pierce = 0; b.boost = 1; b.power = null; }
    const outX = px < k.x || px > k.x + k.w, outY = py < k.y || py > k.y + k.h;
    if (outX && !outY) { b.vx = Math.abs(b.vx) * (px < k.x ? -1 : 1); b.x = px < k.x ? k.x - b.r - .01 : k.x + k.w + b.r + .01; }
    else if (outY && !outX) { b.vy = Math.abs(b.vy) * (py < k.y ? -1 : 1); b.y = py < k.y ? k.y - b.r - .01 : k.y + k.h + b.r + .01; }
    else if (Math.abs(dx) > Math.abs(dy)) b.vx = Math.abs(b.vx) * (dx > 0 ? 1 : -1);
    else b.vy = Math.abs(b.vy) * (dy > 0 ? 1 : (dy < 0 ? -1 : (b.vy > 0 ? -1 : 1)));
    return true;
  }
  return false;
}

// ───────── 시안 A·B: 배트로 튕기기 ─────────
function setDir(b, ang) { b.vx = Math.sin(ang); b.vy = -Math.cos(ang); }
function batBounce(b) {
  const bat = G.bat, rel = clamp((b.x - bat.x) / bat.hw, -1, 1);
  const ang = clamp(rel * 58 * DEG + clamp(bat.vx / 900, -1, 1) * 9 * DEG, -68 * DEG, 68 * DEG);
  setDir(b, ang); b.y = batY() - 7 - b.r; b.batT = G.t; b.stuck = 0; G.rally = 0;
  if (b.pierce) { b.pierce = 0; b.boost = 1; b.power = null; }
  G.speed = Math.min(G.speed + 3, baseSpeed(G.stage) + 120);
  bat.bump = 1; SFX.bat(); spark(b.x, batY() - 7, '#fff', 4);
  if (G.tut && tutStep() === 'catch') tutNext();
  if (V === 'b' && G.feverT > 0) powerHit(b, 'perfect', true);
}
function powerHit(b, j, quiet) {
  const bat = G.bat, rel = clamp((b.x - bat.x) / bat.hw, -1, 1), p = j === 'perfect';
  setDir(b, rel * 52 * DEG); b.boost = p ? 1.65 : 1.3; b.pierce = p ? 99 : 2; b.power = j; b.batT = G.t; b.stuck = 0; G.rally = 0;
  SFX.crack(p); ring(b.x, b.y, p ? '#ffd23f' : '#fff', p ? 46 : 30); spark(b.x, b.y, p ? '#ffd23f' : '#fff', p ? 16 : 8);
  if (p) G.homers++;
  if (G.tut && !quiet) { const k = tutStep(); if (k === 'swing') { if (p) G.tut.i++; tutNext(); } else if (k === 'homer') { if (p) tutNext(); else pop(W / 2, batY() - 150, '아까워요! 조금 더 기다렸다 떼기', '#fff', 15, 1.4); } }
  if (!quiet) { swingsDone++; if (swingsDone <= 6) store.set('sw', swingsDone); G.hitstop = p ? .085 : .04; G.shake = p ? 8 : 4; pop(b.x, b.y - 22, p ? '홈런 타구!' : '안타!', p ? '#ffd23f' : '#fff', p ? 23 : 17, 1); addFever(p ? .34 : .1); addScore(p ? 30 : 10); }
}
function swing() {
  const bat = G.bat; if (G.state !== 'play' || (bat.sw >= 0 && bat.sw < .26)) return;
  bat.sw = 0; bat.lift = 12; let hit = false;
  G.balls.forEach(b => {
    if (Math.abs(b.x - bat.x) > bat.hw + b.r + 7) return;
    const gap = (batY() - 7) - (b.y + b.r); let j = null;
    if (b.vy > 0 && gap >= -9 && gap <= 24) j = 'perfect'; else if (b.vy > 0 && gap > 24 && gap <= 62) j = 'good'; else if (b.vy < 0 && G.t - b.batT < .1 && !b.power) j = 'good';
    if (j) { hit = true; bat.lift = Math.max(bat.lift, clamp(gap, 12, 62)); powerHit(b, j); }
  });
  if (!hit) SFX.whiff();
}
function launch() {
  if (G.state !== 'ready') return; const b = G.balls[0]; if (!b) return;
  if (G.tut) { const k = tutStep(); if (k === 'drag' || (k === 'launch' && G.tut.t < .5)) return; if (k === 'launch') tutNext(); }
  const R = G.net ? mul32((G.net.seed + G.stage * 7919 + (G.net.ln++) * 104729) >>> 0) : rnd;   // [D36-03] 대결: n회 m번째 출발은 모든 폰이 같은 각도
  setDir(b, (R() < .5 ? -1 : 1) * (12 + R() * 16) * DEG); G.breakT = G.t; G.state = 'play'; G.banner = null; SFX.bat(); G.bat.bump = 1;
  if (V === 'b') { G.bat.sw = 0; G.bat.lift = 12; }
}
function out() {
  if (G.tut) return;
  G.outs++; G.totalOuts++; G.items = []; G.eff.big = G.eff.fire = G.eff.slow = 0; G.eff.glove = 0; SFX.out(); G.shake = 8; hudDirty = true;
  if (G.outs >= OUTS) return G.net ? netSide() : gameOver();   // [D36-03] 대결은 쓰리 아웃이면 공수 교대
  pop(W / 2, batY() - 60, ['', '원 아웃!', '투 아웃!'][G.outs] || 'OUT!', '#ff5a6e', 26, 1.3); toReady();
}
function stageClear() {
  G.state = 'clear'; G.clearT = 0; G.balls = []; G.items = []; SFX.clear(); const bonus = 300 * G.stage; addScore(bonus);
  const last = G.stage >= LAST;
  G.banner = { txt: last ? '경기 끝! 승리!' : G.stage + '회 끝!', sub: '보너스 +' + bonus, t: 0, hold: true };
  for (let i = 0; i < (last ? 12 : 5); i++) setTimeoutG(() => { burst(40 + rnd() * (W - 80), 80 + rnd() * 200, pick(BCOL), 16, 220); }, i * 180);
  if (last) { G.won = true; const b2 = Math.max(0, 9 * OUTS - G.totalOuts) * 200; setTimeoutG(() => { addScore(b2); pop(W / 2, batY() - 170, '아웃 아낀 보너스 +' + b2, '#ffd23f', 17, 1.6); SFX.fever(); }, 900); setTimeoutG(gameOver, 2300); }
}
function grade() { const sc = G.score; if (V === 'c') return G.stage >= 40 ? 'S' : G.stage >= 25 ? 'A' : G.stage >= 12 ? 'B' : 'C'; return (G.won && sc >= GRADE.S) ? 'S' : sc >= GRADE.A ? 'A' : sc >= GRADE.B ? 'B' : 'C'; }
const GRADE = { S: 38000, A: 22000, B: 8000 };   // S 는 9회 완주 + 38,000점 (자동 플레이 점검 기준: 완주하면 3만 3천~4만 1천점)
function gameOver() {
  if (G.net) return netFinish(G.won ? 'win' : 'out');   // [D36-03] 대결은 순위표로 (팀 순위 · 기기 기록에 안 넣음)
  if (G.state === 'over') return;
  G.state = 'over'; G.balls = []; G.banner = null; if (G.won) SFX.clear(); else SFX.over(); AU.bgmStop(); store.set('best.' + V, G.best); $('btnRecall').hidden = true; keepAwake(false);
  // 기기 순위 (5위까지)
  const list = store.get('rank.' + V, []); G.rankAt = -1;
  if (G.score > 0 && !window.DYRank) { const e = { n: store.get('name', (TEAM.mascot || '부캉이').slice(0, 3)), s: G.score, st: G.stage, w: G.won ? 1 : 0, g: grade() }; let i = list.findIndex(r => G.score > r.s); if (i < 0) i = list.length; if (i < 5) { list.splice(i, 0, e); list.length = Math.min(5, list.length); G.rankAt = i; store.set('rank.' + V, list); } }
  if (typeof CFG.onResult === 'function') { try { CFG.onResult({ variant: V, score: G.score, stage: G.stage, won: G.won, grade: grade() }); } catch (e) {} }
  setTimeoutG(() => { showResult(); if (window.DYRank) DYRank.submit({ score: G.score, mode: V }); }, G.won ? 500 : 900);   // [D16-01] 팀 순위
}

function stepAB(dt) {
  const bat = G.bat, by = batY();
  if (keys.dir) bat.x += keys.dir * 430 * dt;
  if (AUTO || botOn) botAB(dt);
  bat.hw = lerp(bat.hw, G.eff.big > 0 ? BASE_HW * 1.5 : BASE_HW, Math.min(1, dt * 10));
  bat.x = clamp(bat.x, bat.hw + 2, W - bat.hw - 2);
  bat.vx = lerp(bat.vx, (bat.x - bat.px) / dt, .35); bat.px = bat.x;
  bat.bump = Math.max(0, bat.bump - dt * 7);
  if (bat.sw >= 0) { bat.sw += dt; if (bat.sw > .3) bat.sw = -1; }
  ['big', 'fire', 'slow'].forEach(k => { if (G.eff[k] > 0) G.eff[k] = Math.max(0, G.eff[k] - dt); });
  if (G.feverT > 0) G.feverT = Math.max(0, G.feverT - dt);
  if (G.tut) { const T = G.tut; T.t += dt; if (tutStep() === 'drag' && Math.abs(bat.x - T.tx[T.ok]) < 16) { T.ok++; SFX.wall(); if (T.ok >= T.tx.length) tutNext(); } }
  if (G.state === 'ready') { const b = G.balls[0]; if (b) { b.x = bat.x; b.y = by - 7 - b.r; b.trail.length = 0; } return; }
  if (G.state === 'clear' && G.tut) return;
  if (G.state === 'clear') { G.clearT += dt; if (G.clearT > 1.9 && !G.won) { G.stage++; G.outs = 0; loadStage(G.stage); toReady(); hudDirty = true; } return; }
  if (G.state !== 'play') return;
  const base = G.speed * (G.eff.slow > 0 ? .72 : 1) * (G.tut ? .62 : 1);
  for (const b of G.balls) {
    const v = base * b.boost; let len = Math.hypot(b.vx, b.vy) || 1; b.vx = b.vx / len * v; b.vy = b.vy / len * v;
    if (Math.abs(b.vy) < v * .2) { b.vy = (b.vy < 0 ? -1 : 1) * v * .2; }
    b.stuck += dt; if (b.stuck > 9) { b.stuck = 0; setDir(b, (rnd() - .5) * 1.6); b.vy = Math.abs(b.vy) * (b.y < by - 80 ? 1 : -1); continue; }
    const steps = Math.max(1, Math.ceil(v * dt / 4)), sdt = dt / steps;
    for (let s = 0; s < steps && !b.dead; s++) {
      const px = b.x, py = b.y; b.x += b.vx * sdt; b.y += b.vy * sdt;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); SFX.wall(); } else if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx); SFX.wall(); }
      if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy); SFX.wall(); if (b.pierce) { b.pierce = 0; b.boost = 1; b.power = null; } }
      if (b.vy > 0 && b.y + b.r >= by - 7 && b.y + b.r <= by + 9 && Math.abs(b.x - bat.x) <= bat.hw + b.r * .8) batBounce(b);
      hitBricks(b, px, py);
      if (b.y > H - 40 && b.vy > 0 && G.eff.glove) { G.eff.glove = 0; b.vy = -Math.abs(b.vy); SFX.item(); ring(b.x, H - 40, '#7fd0ff', 40); pop(b.x, H - 64, '글러브 세이브!', '#7fd0ff', 16, 1); }
      if (b.y - b.r > H - 22) { if (G.tut) { b.y = H - 22 + b.r; b.vy = -Math.abs(b.vy); b.pierce = 0; b.boost = 1; b.power = null; if (G.t - (G.tut.miss || 0) > 1.2) { G.tut.miss = G.t; pop(W / 2, batY() - 150, '괜찮아요, 다시!', '#fff', 17, 1); } } else b.dead = true; }
    }
    b.rot += dt * 9; b.trail.push(b.x, b.y); if (b.trail.length > 24) b.trail.splice(0, 2);
  }
  if (G.balls.some(b => b.dead)) G.balls = G.balls.filter(b => !b.dead);
  for (const it of G.items) {
    it.t += dt; it.y += 105 * dt;
    if (it.y > by - 16 && it.y < by + 14 && Math.abs(it.x - bat.x) < bat.hw + 12) { it.dead = true; takeItem(it); } else if (it.y > H + 20) it.dead = true;
  }
  if (G.items.some(i => i.dead)) G.items = G.items.filter(i => !i.dead);
  if (G.left <= 0 && G.tut) { G.bricks.forEach(k => { k.hp = 1; k.dead = false; k.born = G.t; }); G.left = G.bricks.length; }
  if (G.left <= 0) return stageClear();
  if (!G.balls.length) return out();
  if (!G.tut && G.t - (G.breakT || 0) > 8 && !G.items.length) { const R = G.net ? mul32((G.net.seed + G.stage * 31337 + (G.net.fb++) * 7777) >>> 0) : rnd; G.breakT = G.t - 2; G.items.push({ x: 40 + R() * (W - 80), y: abTop() - 20, type: G.eff.fire > 0 || R() < .5 ? 'multi' : 'fire', t: 0 }); }
}
let botOn = false, botOff = 0, botNext = 0, swingsDone = store.get('sw', 0);
const botCfg = { err: 0, swing: 1, tb: null };   // 시험용: err = 배트 위치 오차(표준편차), swing = 스윙할 확률
function botAB(dt) {
  const bat = G.bat, by = batY();
  if (G.state === 'ready') { G.idle += dt; if (G.idle > .5) launch(); return; }
  let tb = null; for (const b of G.balls) if (b.vy > 0 && (!tb || b.y > tb.y)) tb = b;
  let tx = W / 2;
  if (tb) {
    const tt = (by - 7 - tb.r - tb.y) / tb.vy; let x = tb.x + tb.vx * tt; const span = W - 2 * tb.r; x -= tb.r; x = ((x % (2 * span)) + 2 * span) % (2 * span); if (x > span) x = 2 * span - x; x += tb.r;
    if (G.t > botNext) { botOff = (rnd() - .5) * 1.5 * bat.hw; botNext = G.t + 1.2; }
    if (botCfg.tb !== tb) { botCfg.tb = tb; botCfg.e = botCfg.err ? (rnd() + rnd() + rnd() - 1.5) * 2 * botCfg.err : 0; botCfg.sw = rnd() < botCfg.swing; botCfg.gap = botCfg.err ? 2 + rnd() * 50 : 16; }
    tx = x - botOff + botCfg.e;
    if (V === 'b' && botCfg.sw) { const gap = (by - 7) - (tb.y + tb.r); if (gap < botCfg.gap && gap > 2 && Math.abs(tb.x - bat.x) < bat.hw) swing(); }
  } else { const it = G.items[0]; if (it) tx = it.x; }
  const d = tx - bat.x, m = 640 * dt; bat.x += clamp(d, -m, m);
}

// ───────── 시안 C: 밀어서 조준, 연속 투구 ─────────
function cColor(k) { const q = k.hp / Math.max(1, G.stage); return q > 1 ? '#5a7dff' : q > .75 ? '#c85bff' : q > .5 ? '#ff5470' : q > .25 ? '#ff9a3c' : '#ffe14d'; }
function cCell() { return (W - CC.mx * 2 + CC.gap) / CC.cols; }
function cRowY(r) { return CC.top + r * cCh(); }
function cMaxRow() { return CC.rows; }
function cSpawnRow() {
  const cw = cCell(), turn = G.stage, cells = [...Array(CC.cols).keys()].sort(() => rnd() - .5);
  const nb = turn < 3 ? 2 + Math.floor(rnd() * 2) : 2 + Math.floor(rnd() * 4);
  cells.forEach((c, i) => {
    const base = { x: CC.mx + c * cw, y: cRowY(1), w: cw - CC.gap, h: cCh() - CC.gap, r: 1, c, flash: 0, drop: 1 };
    if (i < nb) { const dbl = turn > 3 && rnd() < .14; G.bricks.push(Object.assign(base, { type: 'n', hp: dbl ? turn * 2 : turn, max: turn, dbl })); }
    else if (i === nb) G.bricks.push(Object.assign(base, { pick: true, type: 'plus' }));
  });
}
function cShoot() {
  const c = G.c; if (G.state !== 'aim' || c.aim == null) return;
  c.ang = c.aim; c.aim = null; c.queue = c.n; c.qt = 0; c.fly = 0; c.nlx = null; c.flying = 0; c.throwT = .01; G.state = 'fly'; G.banner = null; G.rally = 0;
}
function cEndTurn() {
  const c = G.c; G.balls = []; c.queue = 0; G.state = 'shift'; c.shift = 0; if (c.nlx != null) c.lx = c.nlx; $('btnRecall').hidden = true;
  if (c.pend) { pop(c.lx, floorY() - 26, '공 +' + c.pend, '#7dff9a', 16, 1); c.n += c.pend; c.pend = 0; }
  G.stage++; hudDirty = true;
  G.bricks = G.bricks.filter(k => !k.dead); G.bricks.forEach(k => { k.r++; k.drop = 1; }); cSpawnRow();
}
function stepC(dt) {
  const c = G.c, fy = floorY();
  if (AUTO || botOn) botC(dt);
  if (c.throwT > 0) { c.throwT += dt; if (c.throwT > .5 && !c.queue) c.throwT = 0; }
  for (const k of G.bricks) { if (k.drop > 0) k.drop = Math.max(0, k.drop - dt * 4.5); k.h = cCh() - CC.gap; k.y = cRowY(k.r) - k.drop * k.drop * cCh(); }
  if (G.state === 'shift') {
    c.shift += dt;
    if (c.shift > .3) {
      const mr = cMaxRow(); G.bricks = G.bricks.filter(k => !(k.pick && k.r >= mr));
      if (G.bricks.some(k => !k.pick && k.r >= mr)) return gameOver();
      G.state = 'aim'; G.idle = 0;
    }
    return;
  }
  if (G.state !== 'fly') return;
  c.fly += dt; const mul = c.fly > 10 ? 3 : c.fly > 5 ? 2 : 1; $('btnRecall').hidden = c.fly < 4;
  const sdtAll = dt * mul;
  if (c.queue > 0) { c.qt -= sdtAll; while (c.queue > 0 && c.qt <= 0) { const b = newBall(c.lx, fy - 7, c.ang); b.r = 5.5; G.balls.push(b); c.queue--; c.flying++; c.qt += .06; SFX.throw(); } }
  const v = 600;
  for (const b of G.balls) {
    if (b.dead) continue;
    const len = Math.hypot(b.vx, b.vy) || 1; b.vx = b.vx / len * v; b.vy = b.vy / len * v;
    if (Math.abs(b.vy) < v * .06) b.vy = (b.vy < 0 ? -1 : 1) * v * .06;
    const steps = Math.max(1, Math.ceil(v * sdtAll / 4)), sdt = sdtAll / steps;
    for (let s = 0; s < steps && !b.dead; s++) {
      const px = b.x, py = b.y; b.x += b.vx * sdt; b.y += b.vy * sdt;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); } else if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx); }
      if (b.y < b.r + 2) { b.y = b.r + 2; b.vy = Math.abs(b.vy); }
      hitBricks(b, px, py);
      for (const k of G.bricks) if (k.pick && !k.dead && Math.hypot(b.x - (k.x + k.w / 2), b.y - (k.y + k.h / 2)) < b.r + 11) { k.dead = true; c.pend++; SFX.plus(); ring(k.x + k.w / 2, k.y + k.h / 2, '#7dff9a', 26); pop(k.x + k.w / 2, k.y, '+1', '#7dff9a', 15, .7); }
      if (b.vy > 0 && b.y >= fy - b.r) { b.dead = true; c.flying--; if (c.nlx == null) c.nlx = clamp(b.x, 22, W - 22); }
    }
    b.trail.push(b.x, b.y); if (b.trail.length > 10) b.trail.splice(0, 2);
  }
  if (c.queue === 0 && G.balls.every(b => b.dead)) cEndTurn();
}
function cGuide(ang) {   // 조준 점선: 벽에 한 번 튕긴 곳까지
  const pts = []; let x = G.c.lx, y = floorY() - 7, dx = Math.sin(ang), dy = -Math.cos(ang), bounces = 0;
  for (let i = 0; i < 400 && bounces < 2; i++) {
    x += dx * 4; y += dy * 4;
    if (x < 5.5) { x = 5.5; dx = -dx; bounces++; } else if (x > W - 5.5) { x = W - 5.5; dx = -dx; bounces++; }
    if (y < 8) break;
    let hit = false; for (const k of G.bricks) if (!k.dead && !k.pick && x > k.x - 5 && x < k.x + k.w + 5 && y > k.y - 5 && y < k.y + k.h + 5) { hit = true; break; }
    if (i % 4 === 3) pts.push(x, y);
    if (hit) break;
  }
  return pts;
}
function botC(dt) {
  if (G.state !== 'aim') return; G.idle += dt; if (G.idle < .45) return;
  const t = G.bricks.filter(k => !k.pick && !k.dead).sort((a, b) => b.r - a.r)[0];
  let ang = (rnd() - .5) * 2.4; if (t && rnd() < .6) ang = Math.atan2(t.x + t.w / 2 - G.c.lx, floorY() - (t.y + t.h)) + (rnd() - .5) * .5;
  G.c.aim = clamp(ang, -78 * DEG, 78 * DEG); cShoot();
}

// ───────── 한 걸음 ─────────
function step(dt) {
  G.t += dt;
  for (let i = timers.length - 1; i >= 0; i--) if (timers[i].t <= G.t) { const f = timers[i].fn; timers.splice(i, 1); f(); }
  if (G.state !== 'title' && G.state !== 'pause') { if (V === 'c') { if (G.state !== 'over') stepC(dt); } else if (G.state !== 'over') stepAB(dt); }
  for (const k of G.bricks) if (k.flash > 0) k.flash = Math.max(0, k.flash - dt * 6);
  for (const p of G.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt; if (p.vr) p.rot += p.vr * dt; }
  if (G.parts.length) G.parts = G.parts.filter(p => p.t < p.life);
  for (const p of G.pops) p.t += dt; if (G.pops.length) G.pops = G.pops.filter(p => p.t < p.life);
  G.shake = Math.max(0, G.shake - dt * 28); G.flash = Math.max(0, G.flash - dt * 2.5);
  if (G.banner) { G.banner.t += dt; if (!G.banner.hold && G.banner.t > 1.5) G.banner = null; }
  if (G.bat.lift > 0 && G.bat.sw < 0) G.bat.lift = 0;
}

// ───────── 그리기 ─────────
const FONT = '"BHS","Black Han Sans","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif', NUM = '"Russo One","BHS",sans-serif';
function text(t, x, y, size, fill, stroke, font, sw) {
  ctx.font = size + 'px ' + (font || FONT); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (stroke) { ctx.lineWidth = sw || Math.max(3, size * .22); ctx.lineJoin = 'round'; ctx.strokeStyle = stroke; ctx.strokeText(t, x, y); }
  ctx.fillStyle = fill; ctx.fillText(t, x, y);
}
function drawBg() {
  const key = G.state === 'title' ? BG_ORDER[0] : bgKey(), im = IMG['bg_' + key];
  if (ok(im)) { const s = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s; ctx.drawImage(im, (W - w) / 2, H - h, w, h); }
  else { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#050a24'); g.addColorStop(1, '#16305a'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (key === 'a') { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(3,6,26,.5)'); g.addColorStop(.6, 'rgba(3,6,26,.12)'); g.addColorStop(1, 'rgba(3,6,26,.42)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  else if (key === 'b') { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(30,8,60,.38)'); g.addColorStop(.55, 'rgba(30,8,60,.06)'); g.addColorStop(1, 'rgba(20,6,30,.4)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  else { ctx.fillStyle = 'rgba(0,12,8,.3)'; ctx.fillRect(0, 0, W, H); }
}
function drawBrick(k) {
  let x = k.x, y = k.y, w = k.w, h = k.h, sc = 1;
  if (k.born && G.t < k.born + .25) { const t = clamp((G.t - k.born) / .25, 0, 1); if (t <= 0) return; sc = .5 + .5 * (1 - Math.pow(1 - t, 3)); ctx.globalAlpha = t; }
  if (k.flash > 0) sc *= 1 + k.flash * .06;
  const cx = x + w / 2, cy = y + h / 2; w *= sc; h *= sc; x = cx - w / 2; y = cy - h / 2;
  if (k.pick) {   // 공 +1
    const r = 10 + Math.sin(G.t * 5 + k.c) * 1.2; ctx.beginPath(); ctx.arc(cx, cy, r + 3, 0, TAU); ctx.strokeStyle = 'rgba(125,255,154,.9)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fillStyle = 'rgba(40,200,90,.35)'; ctx.fill();
    if (ok(IMG.ball)) ctx.drawImage(IMG.ball, cx - 8, cy - 8, 16, 16); text('+1', cx + 12, cy - 11, 10, '#7dff9a', '#073', NUM, 2.5);
    ctx.globalAlpha = 1; return;
  }
  ctx.fillStyle = 'rgba(0,0,10,.32)'; rr(ctx, x + 1, y + 2.5, w, h, 5); ctx.fill();
  let im = null;
  if (V === 'c') im = tinted(cColor(k));
  else if (k.type === 'n') im = tinted(k.color); else im = IMG[k.type];
  if (im && (im.getContext || ok(im))) ctx.drawImage(im, x, y, w, h); else { ctx.fillStyle = k.color || '#889'; rr(ctx, x, y, w, h, 5); ctx.fill(); }
  if (k.type === 'hard' && k.hp === 1) { ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x + w * .3, y + 2); ctx.lineTo(x + w * .45, y + h * .5); ctx.lineTo(x + w * .36, y + h * .62); ctx.lineTo(x + w * .55, y + h - 2); ctx.moveTo(x + w * .45, y + h * .5); ctx.lineTo(x + w * .7, y + h * .35); ctx.stroke(); }
  if (V === 'c') text(String(k.hp), cx, cy + .5, k.hp > 99 ? 14 : 17, '#fff', 'rgba(20,10,40,.85)', NUM, 3.5);
  if (k.flash > 0) { ctx.globalAlpha = k.flash * .7; ctx.fillStyle = '#fff'; rr(ctx, x, y, w, h, 5); ctx.fill(); }
  ctx.globalAlpha = 1;
}
function drawBall(b, glow) {
  const fire = G.eff.fire > 0 || b.power === 'perfect', tr = b.trail, n = tr.length / 2;
  for (let i = 0; i < n; i++) { const a = (i + 1) / n; ctx.globalAlpha = a * (fire ? .5 : .28); ctx.fillStyle = fire ? (i % 2 ? '#ffb02e' : '#ff5a2e') : b.power ? '#fff3a8' : glow; ctx.beginPath(); ctx.arc(tr[i * 2], tr[i * 2 + 1], b.r * (.35 + a * (fire ? .95 : .7)), 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 1;
  if (fire) { const g = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, b.r * 2.6); g.addColorStop(0, 'rgba(255,200,60,.85)'); g.addColorStop(1, 'rgba(255,80,20,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 2.6, 0, TAU); ctx.fill(); }
  if (ok(IMG.ball)) { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot || 0); ctx.drawImage(IMG.ball, -b.r - 1, -b.r - 1, b.r * 2 + 2, b.r * 2 + 2); ctx.restore(); }
  else { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill(); }
}
function drawBat() {
  const bat = G.bat, by = batY(), sw = bat.sw, lift = sw >= 0 ? Math.sin(Math.PI * clamp(sw / .22, 0, 1)) * bat.lift : 0, y = by + bat.bump * 3 - lift;
  const hold = IMG.hold, hh = 74, hw2 = ok(hold) ? hold.naturalWidth / hold.naturalHeight * hh : 44;
  // 그림자
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(bat.x, by + hh - 2, 24 - lift * .12, 5, 0, 0, TAU); ctx.fill();
  if (ok(hold)) { const st = 1 + lift / 150 - bat.bump * .04; ctx.drawImage(hold, bat.x - hw2 / 2, y - 3 - (st - 1) * 6, hw2, hh * st); }
  const fever = G.feverT > 0, big = G.eff.big > 0, w = bat.hw * 2 + 6, h = 15;
  if (fever || big || G.eff.fire > 0) { ctx.save(); ctx.shadowColor = fever || G.eff.fire > 0 ? '#ff7a1e' : '#ffe14d'; ctx.shadowBlur = 16; ctx.fillStyle = fever ? 'rgba(255,140,40,.55)' : 'rgba(255,225,77,.4)'; rr(ctx, bat.x - w / 2, y - h / 2, w, h, 7); ctx.fill(); ctx.restore(); }
  if (sw >= 0 && sw < .16 && V === 'b') { ctx.globalAlpha = (1 - sw / .16) * .55; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(bat.x, y - 2, bat.hw + 8, 10 + lift * .35, 0, Math.PI, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  if (ok(IMG.bat)) ctx.drawImage(IMG.bat, bat.x - w / 2, y - h / 2, w, h); else { ctx.fillStyle = '#e2b171'; rr(ctx, bat.x - w / 2, y - 6, w, 12, 6); ctx.fill(); }
}
function drawPitcher() {
  const c = G.c, fy = floorY(), im = c.throwT > 0 ? IMG.throw : IMG.windup, hh = 74;
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(c.lx, fy + hh + 2, 24, 5, 0, 0, TAU); ctx.fill();
  if (ok(im)) { const w = im.naturalWidth / im.naturalHeight * hh; ctx.drawImage(im, c.lx - w / 2, fy + 6, w, hh); }
  if (G.state === 'aim' || G.state === 'shift') { if (ok(IMG.ball)) ctx.drawImage(IMG.ball, c.lx - 6.5, fy - 13.5, 13, 13); }
  text('×' + (G.state === 'fly' ? c.queue + c.flying : c.n), c.lx + 34, fy + 20, 15, '#fff', 'rgba(0,20,10,.8)', NUM, 3.5);
}
function chip(x, y, key, left, max) {
  ctx.fillStyle = 'rgba(4,8,30,.6)'; ctx.beginPath(); ctx.arc(x, y, 13, 0, TAU); ctx.fill();
  if (ok(IMG['i_' + key])) ctx.drawImage(IMG['i_' + key], x - 11, y - 11, 22, 22);
  if (max) { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 13, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(left / max, 0, 1)); ctx.stroke(); }
}
function render() {
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
  ctx.save();
  if (G.shake > .2) ctx.translate((Math.random() - .5) * G.shake, (Math.random() - .5) * G.shake);
  if (on3()) ctx.clearRect(-20, -20, W + 40, H + 40); else drawBg();
  const playing = G.state !== 'title';
  if (V === 'c') {
    const fy = floorY(); ctx.fillStyle = 'rgba(0,0,0,.34)'; ctx.fillRect(0, fy, W, H - fy);
    ctx.strokeStyle = 'rgba(255,225,77,.9)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.moveTo(0, fy + 1); ctx.lineTo(W, fy + 1); ctx.stroke(); ctx.setLineDash([]);
    const dy = cRowY(cMaxRow()); ctx.strokeStyle = 'rgba(255,90,110,.55)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.moveTo(0, dy); ctx.lineTo(W, dy); ctx.stroke(); ctx.setLineDash([]);
  }
  if (playing) {
    const d3 = on3(); if (!d3) for (const k of G.bricks) if (!k.dead) drawBrick(k);
    if (!d3) for (const it of G.items) { const y = it.y + Math.sin(it.t * 6) * 1.5; ctx.fillStyle = 'rgba(255,225,77,.25)'; ctx.beginPath(); ctx.arc(it.x, y, 16, 0, TAU); ctx.fill(); if (ok(IMG['i_' + it.type])) ctx.drawImage(IMG['i_' + it.type], it.x - 13, y - 13, 26, 26); }
    if (V !== 'c') {
      if (G.eff.glove && !d3) { const y = H - 40; ctx.strokeStyle = 'rgba(127,208,255,.9)'; ctx.lineWidth = 3; ctx.shadowColor = '#36c8ff'; ctx.shadowBlur = 10; ctx.beginPath(); ctx.moveTo(6, y); ctx.lineTo(W - 6, y); ctx.stroke(); ctx.shadowBlur = 0; if (ok(IMG.i_glove)) for (let i = 0; i < 5; i++) ctx.drawImage(IMG.i_glove, 24 + i * 72 - 9, y - 9, 18, 18); }
      if (V === 'b' && G.state === 'play') { const bat = G.bat, by = batY(), hot = G.balls.some(b => b.vy > 0 && Math.abs(b.x - bat.x) < bat.hw + 12 && (by - 7) - (b.y + b.r) < 24 && (by - 7) - (b.y + b.r) > -9); ctx.fillStyle = hot ? 'rgba(255,210,63,.42)' : 'rgba(255,255,255,.1)'; rr(ctx, bat.x - bat.hw - 6, by - 7 - 37, bat.hw * 2 + 12, 37, 9); ctx.fill(); ctx.strokeStyle = hot ? 'rgba(255,225,77,.95)' : 'rgba(255,255,255,.28)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]); rr(ctx, bat.x - bat.hw - 6, by - 7 - 37, bat.hw * 2 + 12, 37, 9); ctx.stroke(); ctx.setLineDash([]); if ((swingsDone < 5 || G.tut) && !AUTO) { if (hot) text('지금 손 떼기!', clamp(bat.x, 62, W - 62), by - 60, 18, '#ffe14d', 'rgba(20,6,30,.92)'); else if (G.stage === 1 && !G.tut && !G.pops.some(p => p.size >= 17 && p.y > by - 130)) text('공이 여기 올 때 손 떼기', clamp(bat.x, 84, W - 84), by - 58, 12.5, 'rgba(255,255,255,.92)', 'rgba(20,6,30,.85)'); } }
      if (!d3) drawBat();
      if (!d3) for (const b of G.balls) drawBall(b, V === 'a' ? '#7fe9ff' : '#fff');
      // 켜진 아이템·피버
      let cx = 20; const cy = H - 18;
      if (G.eff.big > 0) { chip(cx, cy, 'big', G.eff.big, 14); cx += 32; } if (G.eff.fire > 0) { chip(cx, cy, 'fire', G.eff.fire, 7); cx += 32; } if (G.eff.slow > 0) { chip(cx, cy, 'slow', G.eff.slow, 8); cx += 32; } if (G.eff.glove) { chip(cx, cy, 'glove'); cx += 32; }
      if (V === 'b') {
        const gw = 150, gx = W - gw - 14, gy = H - 24, f = G.feverT > 0 ? G.feverT / 8 : G.fever;
        ctx.fillStyle = 'rgba(4,8,30,.62)'; rr(ctx, gx - 4, gy - 4, gw + 8, 16, 8); ctx.fill();
        const g = ctx.createLinearGradient(gx, 0, gx + gw, 0); g.addColorStop(0, '#ffd23f'); g.addColorStop(1, '#ff4b2e'); ctx.fillStyle = g; if (f > .01) { rr(ctx, gx, gy, Math.max(8, gw * f), 8, 4); ctx.fill(); }
        text(G.feverT > 0 ? 'FEVER!' : 'FEVER', gx + gw / 2, gy - 12, 11, G.feverT > 0 ? '#ffd23f' : '#fff', 'rgba(20,6,30,.8)', NUM, 3);
      }
    } else {
      drawPitcher();
      if (G.state === 'aim' && G.c.aim != null) { const p = cGuide(G.c.aim); for (let i = 0; i < p.length; i += 2) { ctx.globalAlpha = 1 - i / p.length * .7; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p[i], p[i + 1], 2.6, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; }
      for (const b of G.balls) if (!b.dead) drawBall(b, '#eaffea');
    }
    if (!d3) for (const p of G.parts) {
      const a = 1 - p.t / p.life;
      if (p.ring) { ctx.globalAlpha = a; ctx.strokeStyle = p.col; ctx.lineWidth = 3 * a + .5; ctx.beginPath(); ctx.arc(p.x, p.y, p.ring * (1 - a * a) + 4, 0, TAU); ctx.stroke(); }
      else if (p.sq) { ctx.globalAlpha = Math.min(1, a * 1.6); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.col; ctx.fillRect(-p.sz, -p.sz * .6, p.sz * 2, p.sz * 1.2); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(-p.sz, -p.sz * .6, p.sz * 2, p.sz * .4); ctx.restore(); }
      else { ctx.globalAlpha = a; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.sz * a + .4, 0, TAU); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    for (const p of G.pops) { const t = p.t / p.life, s = t < .15 ? .5 + t / .15 * .7 : 1.2 - Math.min(1, (t - .15) / .15) * .2; ctx.globalAlpha = t > .7 ? (1 - t) / .3 : 1; text(p.txt, p.x, p.y - t * 22, p.size * s, p.col, 'rgba(8,8,30,.9)'); }
    ctx.globalAlpha = 1;
    if (G.banner) {
      const b = G.banner, s = b.t < .18 ? .6 + b.t / .18 * .5 : 1.1 - Math.min(1, (b.t - .18) / .12) * .1, y = V === 'c' ? floorY() - 150 : batY() - 120, blink = b.hold ? .75 + Math.sin(G.t * 5) * .25 : 1;
      if (b.sub) text(b.sub, W / 2, y - 30, 15, '#ffd23f', 'rgba(8,8,30,.9)', NUM);
      ctx.globalAlpha = blink; text(b.txt, W / 2, y, 27 * s, '#fff', 'rgba(8,8,30,.92)'); ctx.globalAlpha = 1;
    }
    if (G.tut && !G.tut.end) drawTut();
    if (G.feverT > 0) { ctx.strokeStyle = 'rgba(255,170,40,' + (.4 + Math.sin(G.t * 12) * .2) + ')'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, W - 6, H - 6); }
  }
  if (G.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + G.flash * .5 + ')'; ctx.fillRect(-10, -10, W + 20, H + 20); }
  ctx.restore();
}

function drawTut() {
  const T = G.tut, k = tutStep(), tx = TUT_TXT[k]; if (!tx) return;
  const by = batY(), top = abTop() + 3 * AB.ch + 12, pw = W - 36, ph = 78, a = Math.min(1, T.t * 4);
  ctx.globalAlpha = a; ctx.fillStyle = 'rgba(12,10,40,.86)'; rr(ctx, 18, top, pw, ph, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,63,.85)'; ctx.lineWidth = 2; rr(ctx, 18, top, pw, ph, 16); ctx.stroke();
  text('연습 ' + (T.i + 1) + ' / ' + TUT_STEPS.length, W / 2, top + 15, 12, '#ffd23f', null, NUM);
  text(tx[0], W / 2, top + 39, 21, '#fff', 'rgba(8,8,30,.9)');
  text(tx[1], W / 2, top + 62, 12.5, 'rgba(255,255,255,.85)');
  ctx.globalAlpha = 1;
  const pulse = .5 + Math.sin(G.t * 6) * .5, bat = G.bat;
  if (k === 'drag') {
    const x = T.tx[T.ok]; ctx.setLineDash([6, 5]); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,225,77,' + (.55 + pulse * .45) + ')';
    rr(ctx, x - bat.hw, by - 14, bat.hw * 2, 18, 9); ctx.stroke(); ctx.setLineDash([]);
    const dir = x > bat.x ? 1 : -1, ax = bat.x + dir * (bat.hw + 18 + pulse * 10);
    text(dir > 0 ? '▶' : '◀', ax, by - 5, 22, '#ffe14d', 'rgba(8,8,30,.9)');
    text('여기까지', x, by + 26, 13, '#ffe14d', 'rgba(8,8,30,.9)');
  } else if (k === 'launch') {
    const y = by - 60 - pulse * 8; text('손 떼기', bat.x, y, 17, '#ffe14d', 'rgba(8,8,30,.9)'); text('▲', bat.x, y + 20, 14, '#ffe14d', 'rgba(8,8,30,.9)');
  }
}

// ───────── 위쪽 점수판 ─────────
let hudDirty = true;
function hud() {
  hudDirty = false;
  $('uiStage').textContent = V === 'c' ? G.stage : G.stage + '회';
  $('uiScore').textContent = G.score.toLocaleString();
  if (G.net) { const s = G.net.sec; $('lbBest').textContent = 'TIME'; $('uiBest').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); $('uiBest').parentNode.classList.toggle('warn', s <= 10); }
  else { $('lbBest').textContent = 'BEST'; $('uiBest').textContent = G.best.toLocaleString(); $('uiBest').parentNode.classList.remove('warn'); }
  if (V === 'c') $('uiOuts').innerHTML = '<b>×' + G.c.n + '</b>';
  else $('uiOuts').innerHTML = Array.from({ length: OUTS }, (_, i) => '<i class="' + (i < G.outs ? 'on' : '') + '"></i>').join('');
}

// ───────── 화면 위 창 (첫 화면·멈춤·결과) ─────────
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function howIcon(k) { if (k[0] === '#') return '<i class="num">' + k.slice(1) + '</i>'; if (k[0] !== '@') return '<i>' + k + '</i>'; const n = k.slice(1), src = n === 'ball' ? A.ball : n === 'bat' ? A.bat : n === 'brick' ? A.bomb : (A.items || {})[n]; return '<i><img src="' + esc(src || '') + '" alt=""></i>'; }
function howHtml() { return '<ul class="how">' + VAR.how.map(h => '<li>' + howIcon(h[0]) + '<span>' + esc(h[1]) + '</span></li>').join('') + '</ul>'; }
function showTitle() {
  G.state = 'title'; ov.className = 'ov show title';
  ov.innerHTML = '<div class="tt"><span class="chipv">' + esc(CHIP) + '</span><h1><small>' + esc(TITLE.en) + '</small>' + esc(TITLE.ko) + '</h1><p class="subt">' + esc(MAIN ? (CFG.subtitle || VAR.sub) : VAR.sub) + '</p></div>'
    + '<img class="hero" src="' + esc(CH.swing || '') + '" alt="">'
    + '<div class="card">' + howHtml() + (netShown() ? '<div class="gorow"><button class="go" data-act="start">▶ 게임 시작</button><button class="vsb" data-act="vs">🤝 친구랑 대결<small>2~6명 · 같은 판</small></button></div>' : '<button class="go" data-act="start">▶ 게임 시작</button>') + '<div class="bestl">최고 점수 <b>' + G.best.toLocaleString() + '</b>' + (window.DYRank || store.get('rank.' + V, []).length ? '<button class="lnk" data-act="rank">순위 보기</button>' : '') + (V !== 'c' ? '<button class="lnk" data-act="tut">조작 연습</button>' : '') + '</div></div>';
}
function rankHtml(hi) {
  const list = store.get('rank.' + V, []);
  if (!list.length) return '<p class="norank">아직 기록이 없어요. 첫 기록의 주인공이 되어 보세요!</p>';
  return '<ol class="rank">' + list.map((r, i) => '<li' + (i === hi ? ' class="me"' : '') + '><i>' + (i + 1) + '</i><b>' + esc(r.n) + '</b><em>' + (V === 'c' ? 'R' + r.st : (r.w ? '완주' : r.st + '회')) + '</em><span>' + Number(r.s).toLocaleString() + '</span></li>').join('') + '</ol>';
}
function showRank() { ov.className = 'ov show dim'; ov.innerHTML = '<div class="card mid"><h2>이 기기 순위</h2>' + rankHtml(-1) + '<button class="sec" data-act="title">돌아가기</button></div>'; }
function showPause() {
  if (G.net) return netAsk(true);   // [D36-03] 대결 중에는 멈추지 않음 → 나갈지 물어봄
  if (['title', 'over', 'pause'].includes(G.state)) return; G.prev = G.state; G.state = 'pause'; keepAwake(false); pauseHtml();
}
function pauseHtml() {
  ov.className = 'ov show dim';
  ov.innerHTML = '<div class="card mid"><h2>잠깐 멈춤</h2><button class="go" data-act="resume">▶ 계속하기</button><div class="tog"><button class="sec' + (AU.sfx ? ' on' : '') + '" data-act="sfx">효과음 ' + (AU.sfx ? '켜짐' : '꺼짐') + '</button><button class="sec' + (AU.bgm ? ' on' : '') + '" data-act="bgm">배경 음악 ' + (AU.bgm ? '켜짐' : '꺼짐') + '</button></div><button class="sec" data-act="restart">처음부터 다시</button>' + (V !== 'c' ? '<button class="sec" data-act="tut">조작 연습 다시 하기</button>' : '') + '<a class="sec" href="' + esc(CFG.homeUrl || '../') + '">게임 모음으로 나가기</a>' + howHtml() + '</div>';
}
function resume() { if (G.state !== 'pause') return; G.state = G.prev; ov.className = 'ov'; ov.innerHTML = ''; last = 0; trap(); keepAwake(true); }
function showResult() {
  ov.className = 'ov show dim';
  const nb = G.newBest && G.score > 0, g = grade(), at = G.rankAt, head = G.won ? '9회 완주! 승리!' : nb ? '신기록!' : '게임 끝';
  ov.innerHTML = '<div class="card mid res"><div class="rtop"><img class="rb" src="' + esc((G.won || nb) ? (CH.cheer || CH.win) : CH.sad || '') + '" alt=""><div><h2>' + head + '</h2><div class="score"><small>SCORE</small><b>' + G.score.toLocaleString() + '</b></div></div><div class="grade g' + g + '"><small>등급</small><b>' + g + '</b></div></div>'
    + '<div class="row"><span>' + (V === 'c' ? 'ROUND ' + G.stage : (G.won ? '9회 완주' : G.stage + '회까지')) + '</span>' + (V === 'c' ? '<span>공 ' + G.c.n + '개</span>' : '<span>홈런 타구 ' + G.homers + '개</span>') + '<span>최고 ' + G.best.toLocaleString() + '</span></div>'
    + (at >= 0 ? '<label class="nm"><span>' + (at + 1) + '위! 별명(3글자)</span><input id="nmIn" maxlength="3" autocomplete="off" value="' + esc(store.get('name', (TEAM.mascot || '부캉이').slice(0, 3))) + '"></label>' : '')
    + (window.DYRank ? '<button class="sec" data-act="rank">🏆 순위 보기</button>' : '<div id="rankBox">' + rankHtml(at) + '</div>')
    + '<button class="go" data-act="start">↻ 다시 하기</button><a class="sec" href="' + esc(CFG.homeUrl || '../') + '">게임 모음으로 나가기</a></div>';
  const inp = $('nmIn');
  if (inp) inp.addEventListener('input', () => { const v = [...inp.value.trim()].slice(0, 3).join('') || (TEAM.mascot || '부캉이').slice(0, 3), list = store.get('rank.' + V, []); if (list[at]) { list[at].n = v; store.set('rank.' + V, list); store.set('name', v); $('rankBox').innerHTML = rankHtml(at); } });
}
ov.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act; if (a === 'start' || a === 'restart') startGame(); else if (a === 'resume') resume(); else if (a === 'sfx' || a === 'bgm') { AU.unlock(); AU.flip(a); pauseHtml(); } else if (a === 'rank') { if (window.DYRank) DYRank.open({ mode: V }); else showRank(); } else if (a === 'title') showTitle(); else if (a === 'tut') startTut();
  else if (a === 'vs') netOpen(); else if (a === 'nagain') { if (G.net) G.net.ses.toLobby(); } else if (a === 'nquit') netQuit(); });

/* ─────────────────────────────────────────────────────────────────────
   [D36-03] 🤝 친구랑 같은 판 대결 (폰 여러 대로 2~6명 · 연결과 대기실은 ../net.js 의 DYNet)
   방장이 정한 씨앗(seed)으로 「어느 벽돌에서 무슨 아이템이 나올지 · n회 m번째 출발 각도 · 공이 오래 안 맞을 때 주는 아이템」을 정함
   → 벽돌 배치(STAGES)는 원래 같으므로 모든 폰이 똑같은 판. 각자 자기 폰에서 치고, 정해진 시간(기본 3분)이 끝나면 모두 같은 순간에 끝
   쓰리 아웃이면 공수 교대(보너스 없이 다음 이닝) · 9회를 다 끝내면 먼저 끝 · 점수는 0.4초마다 주고받아 위에 친구 점수·이닝·남은 벽돌
   팀 순위(DYRank)와 기기 최고 기록에는 넣지 않음 · 대결 중에는 멈춤 없음(나갈지만 물어봄)
   ───────────────────────────────────────────────────────────────────── */
const NC = Object.assign({ on: true, max: 6, time: 180 }, CFG.net || {});
const NET_ON = !!window.DYNet && MAIN && V !== 'c' && (NC.on === true || QS.has('vs') || QS.has('room'));
function netShown() { return NET_ON && window.DYNet.enabled(); }
function mul32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function netItems(n) {   // 벽돌마다 숫자 두 개씩: 아이템이 나올지 · 무엇이 나올지 (깨는 순서와 상관없이 같은 벽돌은 같은 아이템)
  const R = mul32((G.net.seed ^ Math.imul(n, 0x9E3779B1)) >>> 0); G.net.ln = 0; G.net.fb = 0;
  G.bricks.forEach(k => { const a = R(), b = R(); k.item = k.type === 'steel' ? null : (k.type === 'gold' || a < ITEM_P) ? ITEM_BAG[Math.floor(b * ITEM_BAG.length)] : null; });
}
function netOpen(code) {
  AU.unlock();
  window.DYNet.lobby({
    game: 'brick', title: '벽돌 홈런 같은 판 대결', icon: '🧱', min: 2, max: clamp(NC.max | 0 || 6, 2, 8), join: code, countText: '손을 떼면 출발!',
    rules: '모든 폰에 <b>똑같은 벽돌판</b>과 <b>똑같은 아이템</b>이 나와요. <b>' + Math.round(NC.time / 60 * 10) / 10 + '분</b> 동안 점수가 가장 높은 사람이 우승! 쓰리 아웃이면 공수 교대(보너스 없이 다음 이닝), 9회를 다 깨면 완주 보너스를 받아요.',
    setup: () => ({ seed: 1 + Math.floor(Math.random() * 2e9), time: clamp(NC.time | 0 || 180, 30, 600) }),
    onCount: () => { try { SFX.tick(0); } catch (e) {} },
    onStart: netStart,
    onLobby: netReset,
    onExit: netReset,
  });
}
function netStart(ses) {
  const time = clamp((ses.setup.time | 0) || 180, 30, 600);
  G.net = { ses, seed: (ses.setup.seed >>> 0) || 1, time, endAt: performance.now() + time * 1000, sec: time, ln: 0, fb: 0, opp: {}, fin: {}, sendAt: 0, barAt: 0, done: false, shown: false, waitT: 0, html: '' };
  ses.players.forEach(p => { G.net.opp[p.id] = { s: 0, st: 1, o: 0, p: 0, h: 0 }; });
  const mine = () => G.net && G.net.ses === ses;
  ses.on('s', (m, id) => { if (!mine() || !Array.isArray(m)) return; G.net.opp[id] = { s: Math.max(0, m[0] | 0), st: clamp(m[1] | 0, 1, LAST), o: clamp(m[2] | 0, 0, OUTS), p: clamp(m[3] | 0, 0, 100), h: Math.max(0, m[4] | 0) }; });
  ses.on('f', (m, id) => { if (!mine() || !m) return; const f = G.net.fin[id] = { s: Math.max(0, m.s | 0), st: clamp(m.st | 0, 1, LAST), h: Math.max(0, m.h | 0), w: m.w ? 1 : 0 }; G.net.opp[id] = Object.assign({}, G.net.opp[id], f); if (G.net.shown) netResult(); });
  ses.on('left', () => { if (mine()) { netBar(); if (G.net.shown) netResult(); } });
  netAsk(false); $('nbBar').hidden = false; netBar(); resize();
  startGame(true);   // 튜토리얼 없이 바로 1회
  G.banner = { txt: '손을 떼면 출발!', sub: Math.round(time / 60 * 10) / 10 + '분 대결 · 1회 플레이 볼!', t: 0, hold: true };
  hud();
}
const netProg = () => G.total ? Math.round(100 * (1 - G.left / G.total)) : 0;
function netTick() {
  const N = G.net; if (!N) return; const now = performance.now();
  if (!N.done && now >= N.endAt) netFinish('time');
  const sec = Math.max(0, Math.ceil((N.endAt - now) / 1000));
  if (sec !== N.sec) { N.sec = sec; hudDirty = true; if (!N.done && sec <= 10 && sec > 0) { AU.tone(sec <= 3 ? 1046 : 784, .08, 'square', .07); if (sec === 10) pop(W / 2, batY() - 190, '10초 남았어요!', '#ff8fa5', 20, 1.4); } }
  if (!N.done && now - N.sendAt > 400) { N.sendAt = now; N.ses.send('s', [G.score, G.stage, G.outs, netProg(), G.homers]); }
  if (now - N.barAt > 250) { N.barAt = now; netBar(); if (N.shown && !N.final) netResult(); }
  if (N.shown && !N.final && now > Math.max(N.endAt, N.waitT) + 8000) { N.final = true; netResult(); }   // 끝났는데 소식이 없는 친구는 마지막 점수로
}
function netRows() {
  const N = G.net, me = N.ses.me;
  const rows = N.ses.players.map(p => {
    const isMe = p.id === me, live = isMe ? { s: G.score, st: G.stage, o: G.outs, p: netProg(), h: G.homers } : (N.opp[p.id] || { s: 0, st: 1, o: 0, p: 0, h: 0 });
    const f = isMe ? (N.done ? { s: G.score, st: G.stage, h: G.homers, w: G.won ? 1 : 0 } : null) : N.fin[p.id], v = f || live;
    return { id: p.id, name: p.name, me: isMe, left: !!p.left, done: !!f, s: v.s, st: v.st, o: live.o, p: live.p, h: v.h, w: f ? f.w : 0 };
  });
  rows.sort((a, b) => b.s - a.s || b.st - a.st);
  rows.forEach(x => { x.rank = 1 + rows.filter(y => y.s > x.s || (y.s === x.s && y.st > x.st)).length; });
  return rows;
}
function netBar() {
  const N = G.net, el = $('nbBar'); if (!N || !el) return;
  const rows = netRows(); el.style.setProperty('--c', Math.min(3, rows.length));
  el.innerHTML = rows.map(x => '<span class="' + (x.me ? 'me' : '') + (x.left ? ' off' : '') + (x.rank === 1 && rows.length > 1 ? ' top' : '') + '"><i>' + x.rank + '</i><em>' + esc(x.name) + '</em><b>' + x.s.toLocaleString() + '</b><small>' + (x.left ? '나감' : x.done ? (x.w ? '완주' : '끝') : x.st + '회') + '</small><u style="width:' + (x.done ? 100 : x.p) + '%"></u></span>').join('');
}
function netSide() {   // 쓰리 아웃 → 공수 교대 (보너스 없이 다음 이닝, 9회면 끝)
  if (G.stage >= LAST) return netFinish('out');
  G.state = 'clear'; G.clearT = 0; G.balls = []; G.items = []; hudDirty = true;
  G.banner = { txt: '쓰리 아웃!', sub: '공수 교대 · ' + (G.stage + 1) + '회로', t: 0, hold: true };
}
function netFinish(why) {
  const N = G.net; if (!N || N.done) return;
  N.done = true; N.why = why; N.waitT = performance.now();
  G.state = 'over'; G.balls = []; G.items = []; $('btnRecall').hidden = true; AU.bgmStop();
  if (why === 'time') { SFX.over(); G.banner = { txt: '경기 끝!', sub: '시간 종료', t: 0, hold: true }; }
  else if (why === 'out') { SFX.over(); G.banner = { txt: '9회 끝!', sub: '친구들을 기다려요', t: 0, hold: true }; }
  N.ses.send('f', { s: G.score, st: G.stage, h: G.homers, w: G.won ? 1 : 0 }); netBar();
  setTimeout(() => { if (G.net === N) { N.shown = true; netResult(); } }, why === 'time' ? 1400 : 1000);
}
function netResult() {
  const N = G.net; if (!N) return;
  const rows = netRows(), meRow = rows.find(x => x.me) || { rank: rows.length }, wait = rows.filter(x => !x.done && !x.left).length, final = !wait || !!N.final;
  const ties = rows.filter(x => x.rank === 1).length, won = final && meRow.rank === 1 && ties === 1 && rows.length > 1;
  if (final && !N.recorded) { N.recorded = true; N.ses.record(won); keepAwake(false); if (won) { SFX.clear(); G.flash = .4; } }
  const medal = ['🥇', '🥈', '🥉'], host = N.ses.isHost, gone = N.ses.hostGone, rec = window.DYNet.record('brick') || { g: 0, w: 0 }, left = Math.max(0, Math.ceil((N.endAt - performance.now()) / 1000));
  const head = !final ? '친구들을 기다려요' : won ? '🏆 우승!' : meRow.rank === 1 ? '공동 1등!' : meRow.rank + '등';
  const html = '<div class="card mid nres"><small class="nsm">BRICK HOMERUN BATTLE</small><h2>' + head + '</h2>'
    + (!final ? '<p class="nwait">남은 시간 ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') + ' · 친구 점수가 계속 바뀌어요</p>' : '')
    + '<ol class="rank nl">' + rows.map(x => '<li class="' + (x.me ? 'me' : '') + (x.left ? ' off' : '') + '"><i>' + (!final ? x.rank : x.rank <= 3 ? medal[x.rank - 1] : x.rank) + '</i><b>' + esc(x.name) + (x.me ? '<small>나</small>' : '') + '</b><em>' + (x.left ? '나감' : !x.done ? x.st + '회 하는 중…' : (x.w ? '9회 완주' : x.st + '회까지') + ' · 홈런 ' + x.h) + '</em><span>' + x.s.toLocaleString() + '</span></li>').join('') + '</ol>'
    + '<p class="nme">홈런 타구 ' + G.homers + '개 · ' + (G.won ? '9회 완주' : G.stage + '회까지') + ' · 대결 전적 ' + rec.g + '전 ' + rec.w + '승</p>'
    + (final && !gone ? '<button class="go" data-act="nagain">' + (host ? '↻ 한 판 더' : '대기실로') + '</button>' : '')
    + '<button class="sec" data-act="nquit">대결 나가기</button>'
    + '<p class="nnote">' + (gone ? '방장이 나갔어요. 다시 하려면 방을 새로 만들어요.' : !final ? '모두 끝나면 순위가 정해져요' : host ? '「한 판 더」를 누르면 모두 대기실로 모여요' : '방장이 「한 판 더」를 누르면 다시 시작해요') + '</p></div>';
  if (html === N.html && ov.classList.contains('show')) return;   // 같으면 그대로 (버튼을 누르는 중에 다시 그리지 않게)
  N.html = html; ov.className = 'ov show dim'; ov.innerHTML = html; netAsk(false); G.banner = null;
}
function netAsk(on) {
  const el = $('netAsk'); if (!el) return;
  if (on && G.net && !G.net.shown) { el.className = 'ov show dim ask'; el.innerHTML = '<div class="card mid"><h2>대결에서 나갈까요?</h2><p class="nnote">나가도 친구들은 계속해요. 대결 중에는 멈출 수 없어요.</p><button class="go" data-a="stay">▶ 계속하기</button><button class="sec" data-a="leave">나가기</button></div>'; }
  else { el.className = 'ov'; el.innerHTML = ''; }
}
function netQuit() { const s = G.net && G.net.ses; netAsk(false); if (s) s.leave(); else netReset(); }
function netReset() {   // 대기실로 돌아오거나 나갔을 때 게임 화면 정리
  G.net = null; netAsk(false); $('nbBar').hidden = true; $('nbBar').innerHTML = ''; resize();
  G.balls = []; G.items = []; G.bricks = []; G.banner = null; timers.length = 0; AU.bgmStop(); keepAwake(false); $('btnRecall').hidden = true;
  showTitle(); hud();
}
$('netAsk').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'stay') netAsk(false); else netQuit(); });

// ───────── 조작 ─────────
const keys = { dir: 0, l: false, r: false };
let ptr = null;
function local(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
function action() { if (V === 'c') return; if (G.state === 'ready') launch(); else if (V === 'b') swing(); }
scr.addEventListener('pointerdown', e => {
  AU.unlock(); if (e.target.closest('.ov.show') || e.target.closest('.recall') || e.target.closest('.skip')) return;
  const p = local(e); e.preventDefault();
  if (V === 'c') { if (G.state === 'aim') ptr = { id: e.pointerId, sx: p.x, sy: p.y, mouse: e.pointerType === 'mouse' }; cAim(p); return; }
  if (!ptr) ptr = { id: e.pointerId, sx: p.x, bx: G.bat.x, mouse: e.pointerType === 'mouse' };
  try { scr.setPointerCapture(e.pointerId); } catch (er) {}
});
function cAim(p) {
  if (!ptr || G.state !== 'aim') return; const c = G.c; let vx, vy;
  if (ptr.mouse) { vx = p.x - c.lx; vy = p.y - (floorY() - 7); } else { vx = ptr.sx - p.x; vy = ptr.sy - p.y; if (Math.hypot(vx, vy) < 14) { c.aim = null; return; } }
  if (vy > -4) { c.aim = null; return; }
  c.aim = clamp(Math.atan2(vx, -vy), -80 * DEG, 80 * DEG);
}
scr.addEventListener('pointermove', e => {
  const p = local(e);
  if (V === 'c') { if (ptr && e.pointerId === ptr.id) cAim(p); return; }
  if (G.state !== 'ready' && G.state !== 'play') return;
  if (e.pointerType === 'mouse') { G.bat.x = p.x; return; }
  if (ptr && e.pointerId === ptr.id) G.bat.x = clamp(ptr.bx + (p.x - ptr.sx) * 1.25, 0, W);
});
function up(e) {
  if (e.target.closest && (e.target.closest('.ov.show') || e.target.closest('.recall') || e.target.closest('.skip'))) return;
  if (V === 'c') { if (ptr && e.pointerId === ptr.id) { ptr = null; cShoot(); } return; }
  if (ptr && e.pointerId === ptr.id) ptr = null;
  if (e.type === 'pointerup') action();
}
scr.addEventListener('pointerup', up); scr.addEventListener('pointercancel', up);
scr.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft' || e.key === 'a') keys.l = true; else if (e.key === 'ArrowRight' || e.key === 'd') keys.r = true;
  else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowUp') { e.preventDefault(); if (G.state === 'title' || G.state === 'over') { if (ov.querySelector('[data-act=start]')) startGame(); } else if (G.state === 'pause') resume(); else action(); }
  else if (e.key === 'Escape' || e.key === 'p') { if (G.state === 'pause') resume(); else showPause(); }
  keys.dir = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
});
addEventListener('keyup', e => { if (e.key === 'ArrowLeft' || e.key === 'a') keys.l = false; else if (e.key === 'ArrowRight' || e.key === 'd') keys.r = false; keys.dir = (keys.r ? 1 : 0) - (keys.l ? 1 : 0); });
$('btnPause').onclick = () => { if (G.state === 'pause') resume(); else showPause(); };
$('btnSnd').onclick = () => { AU.unlock(); AU.set(!AU.on); };
$('btnRecall').onclick = () => { if (G.state === 'fly') { G.balls.forEach(b => b.dead = true); G.c.queue = 0; G.c.flying = 0; if (G.c.nlx == null) G.c.nlx = G.c.lx; cEndTurn(); } };
$('btnHome').href = CFG.homeUrl || '../';
$('btnSkip').onclick = () => endTut(false);
document.addEventListener('visibilitychange', () => { if (document.hidden) showPause(); else if (wantAwake) keepAwake(true); });
let wl = null, wantAwake = false, trapped = false;
function keepAwake(on) { wantAwake = on; try { if (on) { if (!wl && navigator.wakeLock) navigator.wakeLock.request('screen').then(l => { wl = l; l.addEventListener('release', () => { if (wl === l) wl = null; }); }).catch(() => {}); } else if (wl) { wl.release().catch(() => {}); wl = null; } } catch (e) {} }
function trap() { if (trapped) return; try { history.pushState({ brick: 1 }, ''); trapped = true; } catch (e) {} }
addEventListener('popstate', () => { const was = trapped; trapped = false; if (G.net) { netAsk(true); trap(); return; } if (!['title', 'over', 'pause'].includes(G.state)) { showPause(); trap(); } else if (G.state === 'pause') { resume(); } else if (was) history.back(); });
addEventListener('resize', () => { resize(); render(); });

// ───────── PC 양옆 안내 ─────────
function sideInfo() {
  $('infoL').innerHTML = '<div class="logo"><small>' + esc(TITLE.en) + '</small><b>' + esc(TITLE.ko) + '</b><span>' + esc(CHIP) + '</span></div><img src="' + esc(CH.swing || '') + '" alt="">';
  const items = V !== 'c' ? [['multi', '공 3개'], ['big', '빅 배트'], ['fire', '불꽃 강속구'], ['glove', '글러브 받침'], ['slow', '체인지업'], ['life', '아웃 지움']] : [];
  $('infoR').innerHTML = '<div class="pcard"><h3>놀이 방법</h3>' + howHtml() + '<p class="kb">' + (V === 'c' ? 'PC: 마우스로 방향을 가리키고 클릭' : V === 'b' ? 'PC: 마우스로 움직이고 클릭 또는 스페이스 = 스윙' : 'PC: 마우스 또는 ← → 로 움직이기') + '</p></div>'
    + (items.length ? '<div class="pcard"><h3>아이템</h3><div class="il">' + items.map(i => '<div><img src="' + esc((A.items || {})[i[0]] || '') + '" alt=""><span>' + i[1] + '</span></div>').join('') + '</div></div>' : '');
}

// ───────── 돌리기 ─────────
let last = 0, frozen = false;
function frame(ts) {
  requestAnimationFrame(frame); if (frozen) return;
  let dt = last ? (ts - last) / 1000 : 0; last = ts; if (dt > .05) dt = .05;
  if (G.state !== 'pause' && dt > 0) { if (G.hitstop > 0) G.hitstop -= dt; else step(dt); }
  if (G.net) netTick();
  if (hudDirty) hud();
  render();
}
document.body.classList.add('v' + V); document.body.classList.toggle('mute', !AU.on);
$('lbStage').textContent = VAR.stage; $('lbOuts').textContent = VAR.outs;
const bgUrl = (CFG.backgrounds || {})[BG_ORDER[0]]; if (bgUrl) { $('bg').style.backgroundImage = 'url(' + bgUrl + ')'; document.documentElement.style.setProperty('--bgimg', 'url(' + bgUrl + ')'); }
document.title = TITLE.en + ' · ' + TITLE.ko;
resize(); sideInfo(); showTitle(); hud();
if (document.fonts && document.fonts.load) { document.fonts.load('20px BHS').catch(() => {}); document.fonts.load('20px "Russo One"').catch(() => {}); }
requestAnimationFrame(frame);
if (AUTO) setTimeout(startGame, 400);
if (netShown() && !AUTO) { const c = window.DYNet.roomFromUrl(); if (c) setTimeout(() => netOpen(c), 300); }   // [D36-03] QR(?room=1234)로 들어옴
// 시험용 손잡이
window.__brick = { v3: { W, get H() { return H; }, get scale() { return scale; }, batY, bgKey: () => G.state === 'title' ? BG_ORDER[0] : bgKey() }, G, V, start: startGame, step, render, hud, sim(sec, bot) { botOn = bot !== false; const n = Math.round(sec * 120); for (let i = 0; i < n; i++) step(1 / 120); botOn = false; hud(); render(); }, freeze(v) { frozen = v !== false; if (frozen) render(); }, swing, launch, showResult, showPause, take(type) { takeItem({ type, x: G.bat.x }); }, botCfg, grade, stageClear, bot(v) { botOn = v !== false; }, netOpen, netStart, mul32 };
// [D16-01] 팀 순위 공통 모듈 (../rank.js)
if (window.DYRank) { DYRank.setup({ game: 'brick', modes: { [V]: '' }, unit: '점' }); DYRank.importLocal(V, store.get('rank.' + V, [])); }
})();
