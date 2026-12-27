// [D15-01] 연타! 도루왕 (TURBO STEAL) — 게임 본체
// 화면 3가지: a 도루 대결(공과 시합) / b 달리기 대회(4명 경주) / c 둘이서 대결(한 화면 반씩)
// 팀 이름·캐릭터·색·난이도는 config.js 한 곳에서 바꾼다. 서버 호출 없음, 기록은 기기에만 저장.
const QS = new URLSearchParams(location.search);
const BUILD = window.STEAL_BUILD || 'dev';
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const vib = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* 진동이 없는 기기 */ } };
const FK = '"SK","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
const FE = '"SG","SK","Noto Sans KR",sans-serif';
const FB = '"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif';

boot().catch(e => { console.error(e); const l = $('loading'); if (l) l.firstElementChild.textContent = '불러오지 못했어요. 새로고침 해 주세요.'; });

async function boot() {
  const C = (await import('./config.js?v=' + BUILD)).default;
  const { Sound } = await import('./sound.js?v=' + BUILD);
  const T = C.tune;
  const stage = $('stage'), cv = $('cv'), g = cv.getContext('2d');
  const store = {
    get(k, d) { try { const v = localStorage.getItem(C.storagePrefix + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(C.storagePrefix + k, JSON.stringify(v)); } catch (e) { /* 저장 못 해도 게임은 계속 */ } },
  };
  const snd = new Sound(C);
  snd.on = store.get('sound', true);

  // ---------- 그림 불러오기 ----------
  const bar = $('loadBar'); let done = 0;
  const srcs = { hero: C.assets.hero, rivals: C.assets.rivals, props: C.assets.props, stands: C.assets.stands, ground: C.assets.ground };
  const names = Object.keys(srcs);
  const I = {};
  const tick = () => { done++; if (bar) bar.style.width = Math.round(done / (names.length + 2) * 100) + '%'; };
  const loadImg = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('그림 못 받음: ' + src)); im.src = src + '?v=' + BUILD; });
  const [atlas] = await Promise.all([
    fetch(C.assets.atlas + '?v=' + BUILD).then(r => r.json()).then(j => { tick(); return j; }),
    ...names.map(n => loadImg(srcs[n]).then(im => { I[n] = im; tick(); })),
    (document.fonts ? Promise.all([document.fonts.load('20px "SK"', '연타도루왕'), document.fonts.load('20px "SG"', 'A0')]).catch(() => { }) : Promise.resolve()).then(tick),
  ]);
  const SHEET = { bk: I.hero, rv: I.rivals, pr: I.props };

  function spr(sheet, name, x, y, sc, flip) {
    const a = atlas[sheet][name]; if (!a) return;
    if (flip) { g.save(); g.translate(x, y); g.scale(-1, 1); g.drawImage(SHEET[sheet], a[0], a[1], a[2], a[3], -a[4] * sc, -a[5] * sc, a[2] * sc, a[3] * sc); g.restore(); }
    else g.drawImage(SHEET[sheet], a[0], a[1], a[2], a[3], x - a[4] * sc, y - a[5] * sc, a[2] * sc, a[3] * sc);
  }

  // ---------- 화면 크기 ----------
  let W = 0, H = 0, DPR = 1, wide = false, VR = { w: 0, h: 0 }, U = 1, SAT = 0;
  // 경기 방식: 주소 ?v= > 지난번에 고른 것 > 설정의 defaultView 순서
  const VS = (C.modes && C.modes.length ? C.modes : ['a', 'b', 'c']).filter(k => ['a', 'b', 'c'].includes(k));
  const pickV = v => (VS.includes(v) ? v : null);
  let V = pickV(QS.get('v')) || pickV(store.get('mode', null)) || pickV(C.defaultView) || VS[0];
  let playing = false, paused = false, clock = 0;
  let S = null;            // 지금 판의 상태
  let mode = null;         // 지금 화면의 규칙 묶음
  let parts = [], conf = [], shake = 0;
  const touchDev = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;

  function layout() {
    W = stage.clientWidth; H = stage.clientHeight; DPR = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    wide = W > H * 1.05;
    stage.classList.toggle('wide', wide); stage.classList.toggle('tall', !wide);
    let deck = 0;
    if (!wide && playing) { if (V === 'a') deck = clamp(H * 0.3, 170, 290); else if (V === 'b') deck = clamp(H * 0.24, 130, 240); }
    stage.style.setProperty('--deck', deck + 'px');
    VR = { w: W, h: H - deck };
    U = clamp(Math.min(W, H) / 400, 0.8, 1.9);
    const pr = document.createElement('div'); pr.style.cssText = 'position:fixed;top:0;height:env(safe-area-inset-top);width:1px;visibility:hidden'; document.body.appendChild(pr); SAT = pr.offsetHeight || 0; pr.remove();
    $('tArt').style.backgroundImage = `url(${wide ? C.assets.titleWide : C.assets.titleTall}?v=${BUILD})`;
  }
  addEventListener('resize', layout); addEventListener('orientationchange', () => setTimeout(layout, 200));

  // ---------- 달리는 선수 ----------
  class Runner {
    constructor(o) { Object.assign(this, { who: 'bk', name: '', human: false, x: 0, v: 0, last: null, taps: [], tapCount: 0, phase: Math.random() * 6, pose: 'run', top: 0, topTps: 0, freeze: 0, fin: null, kick: 0, vmax: 5, delay: 0, wob: Math.random() * 9 }, o); }
    tap(btn, alt) {
      if (this.freeze > 0 || this.fin != null) return false;
      let m = 1; if (alt) m = (this.last === null || btn !== this.last) ? 1 : T.sameBtn;
      this.last = btn; this.v = Math.min(T.vmax, this.v + T.acc * m); this.taps.push(clock); this.tapCount++; this.kick = 1;
      return m === 1;
    }
    step(dt) {
      this.freeze = Math.max(0, this.freeze - dt); this.kick = Math.max(0, this.kick - dt * 8);
      if (this.human) { this.v *= Math.exp(-T.drag * dt); if (this.v < 0.05) this.v = 0; }
      else if (this.delay > 0) this.delay -= dt;
      else { this.wob += dt; const tg = this.vmax * (1 + 0.05 * Math.sin(this.wob * 2.3)); this.v += (tg - this.v) * Math.min(1, dt / 0.7); }
      this.x += this.v * dt; this.phase += this.v * dt * 2.3; this.top = Math.max(this.top, this.v);
      while (this.taps.length && this.taps[0] < clock - 1) this.taps.shift();
      this.topTps = Math.max(this.topTps, this.taps.length);
    }
    get tps() { return this.taps.length; }
    get kmh() { return this.v * 3.6; }
  }
  const heroNew = o => new Runner(Object.assign({ who: 'bk', name: C.team.mascot, human: true }, o));
  const rivalNew = (i, o) => new Runner(Object.assign({ who: C.rivals[i].id, name: C.rivals[i].name, color: C.rivals[i].color }, o));

  // [D53-05] 3D 화면: 구장 · 선수 · 공은 view3d.js 가 그림. 여기서는 무엇을 그릴지(V3)만 적어 두고 글자만 얹음
  const on3 = () => !!(window.D3 && window.D3.on);
  let V3 = [];
  // 3D 카메라 자리: 앞줄 캐릭터 크기(ch) · 자리(anchor)를 2D 와 같게. 1 = 캐릭터 키, 앞줄 z=0, ly 1 = 13칸 깊이
  function geo3(vw, vh, o) {
    const front = o.ents.reduce((m, e) => Math.max(m, e.ly), 0), gy = vh * o.gf, y0 = gy + front * (vh - gy), py = vh * 0.03, f = 12 * o.ch, h = (y0 - py) / o.ch, px = vw * o.anchor, z = ly => (ly - front) * 13, k = ly => 12 / (12 - z(ly));
    return { f, px, py, h, z, k, front, P: (x, ly, y = 0) => [px + (x - o.cam) * 0.8 * o.ch * k(ly), py + (h - y) * o.ch * k(ly)] };
  }
  function drawRunner(r, sx, sy, sc, mark, tag, ring) {
    g.fillStyle = 'rgba(20,10,0,.28)'; g.beginPath(); g.ellipse(sx, sy + 2 * sc, 150 * sc, 34 * sc, 0, 0, 7); g.fill();
    if (ring) { g.strokeStyle = ring; g.lineWidth = Math.max(2.5, 16 * sc); g.beginPath(); g.ellipse(sx, sy + 2 * sc, 150 * sc, 34 * sc, 0, 0, 7); g.stroke(); }   // [D32-03] 친구 자리 색
    const bob = r.pose === 'run' && r.v > 0.3 ? 0 : Math.sin(clock * 5 + r.wob) * 3 * sc;
    if (r.who === 'bk') {
      if (r.pose === 'run') spr('bk', 'run' + (Math.floor(r.phase) % 6), sx, sy, sc);
      else if (r.pose === 'dive') spr('bk', 'dive', sx + 40 * sc, sy + 14 * sc, sc);
      else spr('bk', r.pose, sx, sy + bob, sc);
    } else {
      const fr = r.pose === 'run' && r.v > 0.3 ? Math.floor(r.phase) % 6 : 1;
      spr('rv', r.who + fr, sx, sy + (r.v > 0.3 ? 0 : bob), sc);
    }
    runnerTag(sx, sy, sc, mark, tag);
  }
  function runnerTag(sx, sy, sc, mark, tag) {
    if (mark) {
      const my = sy - 455 * sc - 6 * U + Math.sin(clock * 6) * 3 * U;
      g.fillStyle = C.colors.gold; g.strokeStyle = C.colors.ink; g.lineWidth = 2.5 * U; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(sx - 9 * U, my - 12 * U); g.lineTo(sx + 9 * U, my - 12 * U); g.lineTo(sx, my); g.closePath(); g.stroke(); g.fill();
      txt(mark, sx, my - 24 * U, 15 * U, FK, '#fff', C.colors.ink, 4 * U);
    }
    if (tag) {   // [D32-03] 친구 이름표 (이름은 어떤 글자든 올 수 있어 기본 글꼴로)
      const fs = clamp(46 * sc, 10.5 * U, 15 * U), ty = sy - 455 * sc - fs * 0.9;
      g.font = `900 ${fs}px ${FB}`; const tw = g.measureText(tag.t).width + fs * 1.1;
      rr(sx - tw / 2, ty - fs * 0.8, tw, fs * 1.6, fs * 0.8); g.fillStyle = tag.c; g.fill(); g.lineWidth = 1.5 * U; g.strokeStyle = '#fff'; g.stroke();
      txt(tag.t, sx, ty + 1, fs, FB, '#fff');
    }
  }

  // ---------- 글자 · 도형 도우미 ----------
  function txt(s, x, y, size, font, fill, stroke, sw, align) {
    g.font = `900 ${size}px ${font}`; g.textAlign = align || 'center'; g.textBaseline = 'middle';
    if (stroke) { g.lineJoin = 'round'; g.lineWidth = sw; g.strokeStyle = stroke; g.strokeText(s, x, y); }
    g.fillStyle = fill; g.fillText(s, x, y);
  }
  function rr(x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
  function tile(img, off, sy, sH, dw, dh, dy, vw) {
    const per = dw * 2; off = ((off % per) + per) % per;
    let i = Math.floor(off / dw), x = -(off - i * dw); const w = Math.ceil(dw) + 1;
    for (; x < vw; x += dw, i++) {
      const dx = Math.round(x);
      if (i & 1) { g.save(); g.translate(dx + w, dy); g.scale(-1, 1); g.drawImage(img, 0, sy, img.width, sH, 0, 0, w, dh); g.restore(); }
      else g.drawImage(img, 0, sy, img.width, sH, dx, dy, w, dh);
    }
  }

  // 큰 알림 글자 (준비… / 달려! / 세이프!)
  const BAN = { wait: ['#ffffff', '#0b2240'], go: ['#ffd23f', '#b3101a'], good: ['#ffe14d', '#0b7a3a'], bad: ['#ffffff', '#b3101a'], info: ['#ffffff', '#17407c'] };
  const mkBan = (text, sub, kind, dur) => ({ text, sub, kind: kind || 'info', t0: clock, dur: dur || 99 });
  function drawBan(b, cx, cy, u) {
    if (!b) return; const t = clock - b.t0; if (t > b.dur) return;
    const k = Math.min(1, t / 0.18), e = 1 + 2.2 * Math.pow(1 - k, 2) * (k < 1 ? 1 : 0), fade = b.dur < 90 ? clamp((b.dur - t) / 0.25, 0, 1) : 1;
    const col = BAN[b.kind]; const pulse = b.kind === 'wait' ? 1 + Math.sin(t * 7) * 0.03 : 1;
    g.save(); g.globalAlpha = fade * Math.min(1, k * 1.5); g.translate(cx, cy); g.scale(e * pulse, e * pulse);
    const size = Math.min(74 * u, (VRW * 0.9) / Math.max(2.2, b.text.length * 0.92));
    txt(b.text, 0, 0, size, FK, col[0], col[1], size * 0.2);
    if (b.sub) txt(b.sub, 0, size * 0.82, Math.max(13, size * 0.3), FK, '#fff', '#0b2240', Math.max(4, size * 0.09));
    g.restore();
  }
  let VRW = 400;   // 지금 그리고 있는 화면 조각의 너비 (알림 글자 크기에 씀)

  // ---------- 먼지 · 색종이 ----------
  function dust(x, ly, n, big) {
    for (let i = 0; i < n; i++) parts.push({ x: x + rnd(-0.25, 0.1), ly, oy: rnd(-0.02, 0.05), vx: rnd(-2.4, -0.4) * (big ? 1.6 : 1), vy: rnd(-0.5, -0.1) * (big ? 1.8 : 1), r: rnd(0.05, 0.11) * (big ? 1.7 : 1), life: 0, max: rnd(0.35, 0.7) * (big ? 1.4 : 1) });
    if (parts.length > 160) parts.splice(0, parts.length - 160);
  }
  function confetti(n, x0, y0, w, h) {
    if (on3() && !(V === 'c' && S && S.duo)) { window.D3.fx.confetti(Math.round(n * 1.4)); return; }
    const cols = [C.colors.team, C.colors.gold, '#fff', '#36c5ff', '#7be07b'];
    for (let i = 0; i < n; i++) conf.push({ x: x0 + Math.random() * w, y: y0 - Math.random() * h * 0.3, vx: rnd(-60, 60), vy: rnd(60, 260), r: rnd(4, 9) * U, c: cols[i % cols.length], a: Math.random() * 7, life: 0, max: rnd(1.4, 2.6), yMax: y0 + h });
  }

  // ---------- 경기장 한 조각 그리기 (모든 화면 공통) ----------
  // o: { gf 땅이 시작되는 높이 비율, ch 캐릭터 키(px), anchor, cam, lines[], band[위,아래], start, finish, marks, bases[], zone, ents[], ball, fielder, speed }
  function drawView(vw, vh, o) {
    VRW = vw;
    if (on3()) {
      const q = geo3(vw, vh, o), m = g.getTransform(), rot = m.a < 0; V3.push({ o, q, vw, vh, rot, x0: rot ? m.e / DPR - vw : m.e / DPR, y0: rot ? m.f / DPR - vh : m.f / DPR });
      const sc = o.ch / 400;
      if (o.bases) for (const b of o.bases) if (b.name) { const [x, y] = q.P(b.x, b.ly); if (x > -200 && x < vw + 200) txt(b.name, x, y + o.ch * 0.25, o.ch * 0.16, FK, '#fff', '#0b2240', 4 * U); }
      if (o.zone) { const [a, y] = q.P(o.zone.pf, o.zone.ly), [b] = q.P(o.zone.pt, o.zone.ly); if (b - a > 30) txt('슬라이딩!', (a + b) / 2, y + o.ch * 0.2, Math.min(o.ch * 0.15, (b - a) * 0.2), FK, '#fff', '#0b7a3a', 4 * U); }
      for (const e of o.ents) { const [x, y] = q.P(e.r.x, e.ly); if ((e.mark || e.tag) && x > -o.ch * 1.5 && x < vw + o.ch * 1.5) runnerTag(x, y, sc * q.k(e.ly), e.mark, e.tag); }
      speedLines(vw, vh, o.speed); return { X: (x, ly) => q.P(x, ly == null ? q.front : ly)[0], Y: ly => q.P(0, ly)[1], ppm: o.ch / 1.25 };
    }
    const gy = Math.round(vh * o.gf), GH = vh - gy, ch = o.ch, ppm = ch / 1.25, ax = vw * o.anchor;
    const X = x => (x - o.cam) * ppm + ax, Y = ly => gy + ly * GH, sc = ch / 400;
    // 관중석 + 담장
    const st = I.stands, cut = 0.05, sh = gy + 2, sw = st.width * (sh / (st.height * (1 - cut)));
    tile(st, o.cam * ppm * 0.28 + (o.cheer || 0), st.height * cut, st.height * (1 - cut), sw, sh, 0, vw);
    // 땅
    const gr = I.ground; tile(gr, o.cam * ppm - ax, 0, gr.height, gr.width * (GH / gr.height), GH, gy, vw);
    const sg = g.createLinearGradient(0, gy - 2, 0, gy + GH * 0.1); sg.addColorStop(0, 'rgba(0,30,10,.45)'); sg.addColorStop(1, 'rgba(0,30,10,0)'); g.fillStyle = sg; g.fillRect(0, gy - 2, vw, GH * 0.1);
    const bt = Y(o.band[0]), bb = Y(o.band[1]);
    // 줄 (레인)
    if (o.lines) { g.fillStyle = 'rgba(255,255,255,.9)'; for (const ly of o.lines) g.fillRect(0, Y(ly) - 1.5 * U, vw, 3 * U); }
    // 거리 표지
    if (o.marks) for (let m = o.marks.from; m <= o.marks.to; m += o.marks.every) {
      const x = X(m); if (x < -60 || x > vw + 60) continue;
      const bw = clamp(ch * 0.42, 40, 104), bh = bw * 0.5, by = bt - bh - 4 * U;
      g.fillStyle = '#0b2240'; g.fillRect(x - 1.5 * U, by + bh - 2, 3 * U, 8 * U);
      rr(x - bw / 2, by, bw, bh, 5 * U); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2 * U; g.strokeStyle = '#0b2240'; g.stroke();
      txt((o.marks.label ? o.marks.label(m) : m + 'm'), x, by + bh / 2 + 1, bh * 0.58, FE, '#0b2240');
    }
    // 슬라이딩 구역 (A 방식)
    if (o.zone) {
      const zy = Y(o.zone.ly), zh = ch * 0.2, x1 = X(o.zone.from), x2 = X(o.zone.to), p1 = X(o.zone.pf), p2 = X(o.zone.pt);
      g.save(); g.beginPath(); g.rect(x1, zy - zh * 0.9, x2 - x1, zh * 1.5); g.clip();
      g.fillStyle = 'rgba(255,210,63,.42)'; g.fillRect(x1, zy - zh * 0.9, x2 - x1, zh * 1.5);
      g.fillStyle = 'rgba(60,220,110,.6)'; g.fillRect(p1, zy - zh * 0.9, p2 - p1, zh * 1.5);
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 5 * U; g.lineJoin = 'miter';
      const stp = ppm * 0.7, sh2 = ((clock * ppm * 1.2) % stp);
      for (let x = x1 - stp + sh2; x < x2; x += stp) { g.beginPath(); g.moveTo(x, zy - zh * 0.7); g.lineTo(x + zh * 0.6, zy - zh * 0.15); g.lineTo(x, zy + zh * 0.4); g.stroke(); }
      g.restore();
      if (p2 - p1 > 30) txt('슬라이딩!', (p1 + p2) / 2, zy + zh * 0.95, Math.min(ch * 0.15, (p2 - p1) * 0.2), FK, '#fff', '#0b7a3a', 4 * U);
    }
    // 출발선 · 결승선
    if (o.start != null) { const x = X(o.start); g.fillStyle = '#fff'; g.fillRect(x - ppm * 0.06, bt, ppm * 0.12, bb - bt); }
    if (o.finish != null) {
      const x = X(o.finish), cw = ppm * 0.22, n = Math.max(6, Math.round((bb - bt) / cw));
      for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) & 1 ? '#111' : '#fff'; g.fillRect(x + j * cw, bt + i * (bb - bt) / n, cw + 0.5, (bb - bt) / n + 0.5); }
      for (const py of [bt, bb]) {   // 깃발 두 개
        const ph = ch * (py === bt ? 0.95 : 1.15); g.fillStyle = '#e9eef7'; g.fillRect(x + cw - 2 * U, py - ph, 4 * U, ph);
        const fw = ch * 0.34, fh = ch * 0.22, wv = Math.sin(clock * 6 + py) * 3 * U;
        for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { g.fillStyle = (i + j) & 1 ? '#111' : '#fff'; g.fillRect(x + cw + 2 * U + i * fw / 4, py - ph + j * fh / 3 + wv * (i / 4), fw / 4 + 0.5, fh / 3 + 0.5); }
      }
    }
    // 베이스
    if (o.bases) for (const b of o.bases) { const x = X(b.x); if (x > -200 && x < vw + 200) { spr('pr', 'base', x, Y(b.ly) + ch * 0.06, sc * 0.95); if (b.name) txt(b.name, x, Y(b.ly) + ch * 0.25, ch * 0.16, FK, '#fff', '#0b2240', 4 * U); } }
    // 수비수 (A 방식)
    if (o.fielder) { const f = o.fielder; g.fillStyle = 'rgba(20,10,0,.28)'; g.beginPath(); g.ellipse(X(f.x), Y(f.ly) + 2, 120 * sc, 28 * sc, 0, 0, 7); g.fill(); spr('rv', f.pose, X(f.x), Y(f.ly), sc * 0.98); }
    // 선수들 (뒤쪽 줄부터)
    const es = o.ents.slice().sort((a, b) => a.ly - b.ly);
    for (const e of es) {
      const sx = X(e.r.x); if (sx < -ch * 1.5 || sx > vw + ch * 1.5) continue;
      for (const p of parts) if (p.ly === e.ly) { const k = p.life / p.max; g.fillStyle = `rgba(214,168,128,${0.55 * (1 - k)})`; g.beginPath(); g.arc(X(p.x), Y(p.ly) + p.oy * ch, p.r * ch * (0.6 + k * 1.3), 0, 7); g.fill(); }
      drawRunner(e.r, sx, Y(e.ly), sc * e.ds, e.mark, e.tag, e.ring);
    }
    // 공 (A 방식)
    if (o.ball) { const b = o.ball, bx = X(b.x), by = Y(b.ly) - b.h * ch; for (let i = 1; i <= 4; i++) { g.fillStyle = `rgba(255,255,255,${0.16 * (5 - i) / 4})`; g.beginPath(); g.arc(bx - i * ch * 0.14, by + i * ch * 0.004, ch * 0.07 * (1 - i * 0.12), 0, 7); g.fill(); } spr('pr', 'ball', bx, by + ch * 0.085, sc * 0.5); }
    speedLines(vw, vh, o.speed);
    return { X, Y, gy, GH, ppm };
  }
  // 빠를 때 속도선
  function speedLines(vw, vh, speed) {
    const f = clamp((speed - 0.5) / 0.4, 0, 1);
    if (f > 0) { g.strokeStyle = '#fff'; g.lineCap = 'round'; for (let i = 0; i < 12; i++) { const ln = (60 + hash(i) * 120) * U, y = hash(i + 40) * vh * 0.92 + vh * 0.04, x = vw + ln - ((clock * (900 + hash(i + 9) * 700) * U + hash(i + 3) * vw * 2) % (vw + ln * 2)); g.globalAlpha = f * (0.25 + hash(i + 7) * 0.35); g.lineWidth = (2 + hash(i + 5) * 3) * U; g.beginPath(); g.moveTo(x, y); g.lineTo(x + ln, y); g.stroke(); } g.globalAlpha = 1; }
  }

  // 속도 막대 (연타 속도)
  function gauge(x, y, w, h, r, label) {
    const f = clamp(r.v / T.vmax, 0, 1);
    rr(x, y, w, h, h / 2); g.fillStyle = 'rgba(11,34,64,.82)'; g.fill(); g.lineWidth = 2 * U; g.strokeStyle = '#fff'; g.stroke();
    const pad = 4 * U, iw = w - pad * 2 - h * 2.6, n = 14, cw = iw / n;
    for (let i = 0; i < n; i++) { const on = i < Math.round(f * n); const hue = 130 - i / (n - 1) * 130; g.fillStyle = on ? `hsl(${hue},95%,55%)` : 'rgba(255,255,255,.16)'; rr(x + pad + h * 0.25 + i * cw, y + pad, cw - 2 * U, h - pad * 2, 3 * U); g.fill(); }
    txt(Math.round(r.kmh) + '', x + w - h * 1.55, y + h / 2 + 1, h * 0.62, FE, f > 0.8 ? '#ffd23f' : '#fff', null, 0, 'right');
    txt('km/h', x + w - h * 0.3, y + h / 2 + 2, h * 0.32, FE, '#cfe0ff', null, 0, 'right');
    if (label) txt(label, x + 6 * U, y - 9 * U, 12 * U, FB, '#fff', '#0b2240', 3 * U, 'left');
  }
  function topShade(vw, h) { const gd = g.createLinearGradient(0, 0, 0, h); gd.addColorStop(0, 'rgba(11,34,64,.75)'); gd.addColorStop(1, 'rgba(11,34,64,0)'); g.fillStyle = gd; g.fillRect(0, 0, vw, h); }
  function pill(s, cx, cy, size, bg, fg) { g.font = `900 ${size}px ${FK}`; const w = g.measureText(s).width + size * 1.3; rr(cx - w / 2, cy - size * 0.85, w, size * 1.7, size * 0.85); g.fillStyle = bg; g.fill(); g.lineWidth = 2 * U; g.strokeStyle = '#fff'; g.stroke(); txt(s, cx, cy + 1, size, FK, fg); return w; }

  // =====================================================================
  // A 방식: 도루 대결
  // =====================================================================
  const LA = 0.6;   // A 방식에서 달리는 줄 높이
  const MA = {
    key: 'a',
    start() { S = { score: 0, outs: 0, steals: 0, runs: 0, level: 0, baseIdx: 0, best: 0, topV: 0, topTps: 0, perfects: 0 }; this.attempt(); },
    attempt() {
      const a = C.a;
      S.hero = heroNew({ x: a.lead, pose: 'ready' });
      S.st = 'ready'; S.t = 0; S.wait = rnd(1.6, 3.6); S.warn = 0; S.tRun = 0; S.slid = false; S.bonus = 0; S.q = null; S.prog = 0; S.fpose = 'field'; S.early = false;
      S.Tball = Math.max(a.minT, a.baseT - S.level * a.stepT);
      if (TUT) { S.wait = 2.4; S.Tball = 60; }   // 연습: 신호는 늘 같은 때, 공은 아주 느리게 (아웃 없음)
      S.ban = mkBan('준비…', TUT ? '연습 · 신호를 기다려요' : a.bases[S.baseIdx] + ' 도루 · 신호를 기다려요', 'wait');
      S.cam = a.lead; snd.duck(0.1); syncDeck();
    },
    tap(btn) {
      if (S.st === 'ready') {
        if (S.t < 0.8) return;
        if (TUT) { snd.play('foul'); S.t = 0; S.wait = 2.2; S.ban = mkBan('아직이야!', '「달려!」가 뜬 뒤에 눌러요', 'bad', 1.1); S.ban2 = mkBan('준비…', '연습 · 신호를 기다려요', 'wait'); tutNote('early'); return; }
        S.warn++; snd.play('foul');
        if (S.warn >= 2) { S.st = 'judge'; S.jt = 0; S.safe = false; S.pick = true; S.outs++; S.hero.pose = 'out'; S.ban = mkBan('견제 아웃!', '신호보다 먼저 뛰었어요', 'bad'); snd.play('out'); shake = 0.3; }
        else { S.t = 0; S.wait = rnd(1.4, 3.2); S.ban = mkBan('아직이야!', '한 번 더 먼저 뛰면 견제 아웃', 'bad', 1.1); S.ban2 = mkBan('준비…', C.a.bases[S.baseIdx] + ' 도루 · 신호를 기다려요', 'wait'); }
      } else if (S.st === 'run') { const ok = S.hero.tap(btn, true); snd.play(ok ? (btn === 'L' ? 'tapL' : 'tapR') : 'tapX', { v: S.hero.v }); syncDeck(); }
    },
    slide() {
      if (S.st !== 'run' || S.slid) return;
      const a = C.a, rem = a.dist - S.hero.x;
      S.slid = true;
      if (rem > a.slideZone && TUT) { S.slid = false; S.ban = mkBan('아직!', '노란 구역에 들어가면 눌러요', 'bad', 0.9); snd.play('foul'); return; }
      if (rem > a.slideZone) { S.hero.v *= 0.35; S.q = 'early'; S.ban = mkBan('너무 빨라!', '노란 구역에서 눌러요', 'bad', 0.9); snd.play('foul'); syncDeck(); return; }
      const perfect = rem >= a.perfect[0] && rem <= a.perfect[1];
      S.q = perfect ? 'perfect' : 'good'; S.bonus = perfect ? a.bonusPerfect : a.bonusGood; if (perfect) S.perfects++;
      S.st = 'slide'; S.sv = Math.max(S.hero.v, 4.2) * (perfect ? 1.12 : 1); S.hero.pose = 'dive'; snd.play('slide'); vib(40); dust(S.hero.x, LA, 14, true); shake = 0.2; syncDeck();
    },
    arrive() {
      const a = C.a, h = S.hero, tEff = S.tRun - S.bonus, diff = S.Tball - tEff;
      S.st = 'judge'; S.jt = 0; S.safe = diff >= 0; S.diff = diff; h.v = 0; h.x = a.dist - 0.35; S.pick = false;
      S.topV = Math.max(S.topV, h.top); S.topTps = Math.max(S.topTps, h.topTps);
      dust(h.x, LA, 18, true); shake = 0.35;
      const sec = Math.abs(diff).toFixed(2);
      if (S.safe) {
        const home = S.baseIdx === 2, pts = (300 + Math.min(1200, Math.round(diff * 1500)) + (S.q === 'perfect' ? 300 : 0)) * (home ? 2 : 1);
        S.score += pts; S.steals++; S.level++; S.best = Math.max(S.best, diff); S.pts = pts;
        if (home) S.runs++;
        S.ban = mkBan(home ? '홈 스틸!' : '세이프!', `${sec}초 빨랐어요  +${pts}`, 'good'); snd.play(home ? 'home' : 'safe'); confetti(home ? 70 : 36, 0, 0, VR.w, VR.h);
      } else { S.outs++; S.ban = mkBan('아웃!', `${sec}초 늦었어요`, 'bad'); snd.play('out'); vib(120); }
    },
    update(dt) {
      const a = C.a, h = S.hero;
      S.t += dt;
      if (S.st === 'ready') {
        if (S.ban2 && clock - S.ban.t0 > S.ban.dur) { S.ban = S.ban2; S.ban.t0 = clock; S.ban2 = null; }
        if (S.t >= S.wait) { S.st = 'run'; S.tRun = 0; h.pose = 'run'; S.ban = mkBan('달려!', '', 'go', 0.8); snd.play('go'); vib(30); snd.duck(0.5); syncDeck(); }
      } else if (S.st === 'run' || S.st === 'slide') {
        S.tRun += dt;
        if (S.st === 'run') { const px = h.x; h.step(dt); if (h.v > 2 && Math.floor(h.x * 1.6) !== Math.floor(px * 1.6)) dust(h.x - 0.2, LA, 2); if (h.x >= a.dist - 0.35) this.arrive(); else if (S.tRun > S.Tball + 1.3) { S.st = 'judge'; S.jt = 0; S.safe = false; S.diff = -(S.tRun - S.Tball); S.outs++; h.v = 0; S.pick = false; S.topV = Math.max(S.topV, h.top); S.topTps = Math.max(S.topTps, h.topTps); S.ban = mkBan('아웃!', '공이 먼저 왔어요', 'bad'); snd.play('out'); } }
        else { S.sv = Math.max(2.4, S.sv - 1.5 * dt); h.x += S.sv * dt; h.v = S.sv; if (Math.random() < dt * 30) dust(h.x - 0.4, LA, 1, true); if (h.x >= a.dist - 0.35) this.arrive(); }
        S.prog = clamp((S.tRun - a.pitchT) / (S.Tball - a.pitchT), 0, 1);
        if (S.prog >= 1 && S.fpose !== 'tag') { S.fpose = 'tag'; snd.play('catch'); }
        syncDeck();
      } else if (S.st === 'judge') {
        S.jt += dt;
        if (!S.pick) { S.prog = Math.min(1, S.prog + dt * 3.2); if (S.prog >= 1 && S.fpose !== 'tag') { S.fpose = 'tag'; snd.play('catch'); } }
        if (S.jt > 0.55 && !S.pick && h.pose !== 'safe' && h.pose !== 'out') h.pose = S.safe ? 'safe' : 'out';
        if (TUT && S.jt > 2.0) return tutEnd();
        if (S.jt > (S.safe ? 2.3 : 2.1)) {
          if (S.outs >= a.outs) return finishA();
          if (S.safe) { S.baseIdx++; if (S.baseIdx > 2) S.baseIdx = 0; }
          this.attempt();
        }
      }
      const tgt = h.x + (S.st === 'run' ? clamp(h.v / T.vmax, 0, 1) * 0.6 : 0); S.cam += (tgt - S.cam) * Math.min(1, dt * 8);
    },
    draw() {
      const a = C.a, h = S.hero, vw = VR.w, vh = VR.h;
      const ch = Math.min(vh * 0.3, vw * (wide ? 0.2 : 0.31));
      const running = S.st === 'run' || S.st === 'slide';
      const ball = (running || S.st === 'judge') && S.prog > 0 && S.prog < 1 ? { x: lerp(a.dist - 34, a.dist + 0.75, S.prog), ly: LA, h: lerp(1.7, 0.55, S.prog) + Math.sin(S.prog * Math.PI) * 0.35 } : null;
      drawView(vw, vh, {
        gf: 0.5, ch, anchor: wide ? 0.3 : 0.27, cam: S.cam, band: [0.17, 0.78], cheer: 0,
        marks: { from: 5, to: a.dist - 5, every: 5, label: m => (a.dist - m) + 'm' },
        zone: { ly: LA, from: a.dist - a.slideZone, to: a.dist - 0.3, pf: a.dist - a.perfect[1], pt: a.dist - a.perfect[0] },
        bases: [{ x: 0, ly: LA, name: '' }, { x: a.dist, ly: LA, name: a.bases[S.baseIdx] }],
        fielder: { x: a.dist + 1.05, ly: LA - 0.02, pose: S.fpose },
        ents: [{ r: h, ly: LA, ds: 1 }], ball, speed: running ? h.v / T.vmax : 0,
      });
      // ---- 위쪽 정보 ----
      const top = SAT + 6 * U; topShade(vw, top + 96 * U);
      txt('SCORE', 14 * U, top + 9 * U, 11 * U, FE, '#cfe0ff', null, 0, 'left');
      txt(S.score.toLocaleString(), 14 * U, top + 28 * U, 24 * U, FE, '#fff', '#0b2240', 4 * U, 'left');
      pill(vw < 480 ? `${a.bases[S.baseIdx]} 도루` : `${a.bases[S.baseIdx]} 도루 · ${S.steals + 1}번째`, vw / 2, top + 20 * U, 13.5 * U, C.colors.team, '#fff');
      const ox = vw - 62 - 22 * U; txt('OUT', ox - 44 * U, top + 20 * U, 12 * U, FE, '#fff', '#0b2240', 3 * U, 'right');
      for (let i = 0; i < a.outs; i++) { g.beginPath(); g.arc(ox - 30 * U + i * 20 * U, top + 20 * U, 7.5 * U, 0, 7); g.fillStyle = i < S.outs ? '#ff3b47' : 'rgba(255,255,255,.25)'; g.fill(); g.lineWidth = 2 * U; g.strokeStyle = '#fff'; g.stroke(); }
      // ---- 누가 먼저? (나 vs 공) ----
      const rx0 = 18 * U, rx1 = vw - 18 * U, ry = top + 60 * U, rw = rx1 - rx0;
      rr(rx0 - 6 * U, ry - 11 * U, rw + 12 * U, 22 * U, 11 * U); g.fillStyle = 'rgba(11,34,64,.82)'; g.fill(); g.lineWidth = 2 * U; g.strokeStyle = '#fff'; g.stroke();
      const run = a.dist - a.lead, zx = rx0 + rw * (1 - a.slideZone / run) * 0.94;
      g.fillStyle = 'rgba(255,210,63,.6)'; g.fillRect(zx, ry - 5 * U, rx0 + rw * 0.94 - zx, 10 * U);
      g.save(); g.translate(rx0 + rw * 0.94 + 9 * U, ry); g.rotate(Math.PI / 4); g.fillStyle = '#fff'; g.fillRect(-7 * U, -7 * U, 14 * U, 14 * U); g.restore();
      const hx = rx0 + rw * 0.94 * clamp((h.x - a.lead) / (run - 0.35), 0, 1), bx = rx0 + rw * 0.94 * S.prog;
      if (running || S.st === 'judge') { g.beginPath(); g.arc(bx, ry, 8 * U, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2 * U; g.strokeStyle = '#c0182a'; g.stroke(); txt('공', bx, ry + 20 * U, 11 * U, FB, '#fff', '#0b2240', 3 * U); }
      g.beginPath(); g.arc(hx, ry, 9.5 * U, 0, 7); g.fillStyle = C.colors.team; g.fill(); g.lineWidth = 2.5 * U; g.strokeStyle = '#fff'; g.stroke(); txt('나', hx, ry + 1, 10.5 * U, FB, '#fff');
      // ---- 포수 알림 ----
      if (!S.pick) {
        const cr = 26 * U, cx = 20 * U + cr, cy = ry + 30 * U + cr, thr = running && S.tRun > a.pitchT;
        g.save(); g.beginPath(); g.arc(cx, cy, cr, 0, 7); g.fillStyle = thr ? '#ffe9ea' : '#eaf2ff'; g.fill(); g.clip(); spr('rv', 'catcher', cx - 2 * U, cy + cr * 1.75, cr / 150); g.restore();
        g.beginPath(); g.arc(cx, cy, cr, 0, 7); g.lineWidth = 3 * U; g.strokeStyle = thr ? '#ff3b47' : '#fff'; g.stroke();
        const msg = S.st === 'ready' ? '투수 눈치 보는 중…' : running ? (thr ? '포수가 던졌다!' : '투수가 던졌다!') : '';
        if (msg) txt(msg, cx + cr + 8 * U, cy, 12.5 * U, FB, '#fff', '#0b2240', 3.5 * U, 'left');
      }
      // ---- 속도 막대 ----
      const gw = wide ? Math.min(vw * 0.4, 330 * U) : Math.min(vw - 28 * U, 330 * U), gh = 26 * U;
      if (wide) gauge(vw - gw - 18 * U, ry + 40 * U, gw, gh, h, `연타 ${h.tps}번/초`);
      else gauge((vw - gw) / 2, vh - gh - 10 * U, gw, gh, h, `연타 ${h.tps}번/초`);
      drawBan(S.ban, vw / 2, vh * 0.36, U);
      if (wide && !touchDev && S.st === 'ready') txt('키보드: ← → 번갈아 누르기 · 스페이스 = 슬라이딩', vw / 2, vh * 0.36 + 80 * U, 13 * U, FB, '#fff', '#0b2240', 4 * U);
    },
  };
  function syncDeck() {
    if (V !== 'a' || !S) return; const a = C.a, h = S.hero;
    const hot = S.st === 'run' && !S.slid && a.dist - h.x <= a.slideZone;
    $('bS').classList.toggle('hot', hot);
    $('bL').classList.toggle('next', S.st === 'run' && h.last !== 'L'); $('bR').classList.toggle('next', S.st === 'run' && h.last === 'L');
  }
  function finishA() {
    const rank = (C.ranks.find(r => S.score >= r[1]) || C.ranks[C.ranks.length - 1])[0];
    const best = store.get('best.a', 0), rec = S.score > best; if (rec) store.set('best.a', S.score);
    showResult({ head: 'GAME SET', rank, rankSub: 'RANK', label: 'SCORE', score: S.score.toLocaleString(), rec, win: S.score >= 3500,
      stats: [['도루 성공', S.steals + '번'], ['득점', S.runs + '점'], ['최고 속도', Math.round(S.topV * 3.6) + 'km/h'], ['최고 연타', S.topTps + '번/초'], ['딱 좋은 슬라이딩', S.perfects + '번'], ['가장 여유', S.best.toFixed(2) + '초']] });
    if (window.DYRank && !TUT) window.DYRank.submit({ score: S.score, mode: 'a' });   // [D16-01] 팀 순위 (../rank.js) — 도루 대결만 (달리기 대회는 시간 기록, 대결은 승패)
  }

  // =====================================================================
  // B 방식: 달리기 대회 (4명 경주)
  // =====================================================================
  const LB = [0.265, 0.415, 0.565, 0.725], DB = [0.74, 0.82, 0.91, 1];
  const MB = {
    key: 'b',
    start() { S = { round: 0, fouls: 0, bestT: null, topV: 0, topTps: 0, medal: null, lastRank: 0, lastT: 0 }; this.round(); },
    round() {
      const rd = C.b.rounds[S.round];
      S.hero = heroNew({ pose: 'ready' });
      S.rv = (TUT ? [3.0, 3.3, 3.6] : rd.speeds).map((v, i) => rivalNew(i, { vmax: v * rnd(0.97, 1.03), delay: rnd(0.12, 0.38), pose: 'idle' }));
      S.all = [...S.rv, S.hero];
      S.st = 'onmark'; S.t = 0; S.wait = rnd(1.0, 2.3); S.ct = 0; S.order = []; S.cam = 0;
      if (TUT) S.wait = 1.8;
      S.ban = mkBan('제자리에', TUT ? '연습 경주 · 기록은 안 남아요' : `${rd.name} · ${rd.pass === 1 ? '1등을 해야 금메달' : rd.pass + '등 안에 들면 통과'}`, 'wait'); snd.duck(0.1);
    },
    tap() {
      if (S.st === 'set' && TUT) { snd.play('foul'); S.st = 'onmark'; S.t = -0.9; S.wait = 1.8; S.ban = mkBan('부정 출발!', '「땅!」 소리가 난 뒤에 눌러요', 'bad'); tutNote('early'); return; }
      if (S.st === 'set') {
        S.fouls++; snd.play('foul');
        if (S.fouls >= C.b.fouls) { S.st = 'dq'; S.t = 0; S.hero.pose = 'out'; S.ban = mkBan('실격!', '부정 출발 두 번', 'bad'); snd.play('out'); }
        else { S.st = 'onmark'; S.t = -0.9; S.wait = rnd(1.0, 2.3); S.ban = mkBan('부정 출발!', '「땅!」 소리가 난 뒤에 눌러요', 'bad'); }
      } else if (S.st === 'run') { S.hero.tap(0, false); snd.play('tapL', { v: S.hero.v }); padFx(); }
    },
    update(dt) {
      const d = C.b.dist, h = S.hero; S.t += dt;
      if (S.st === 'onmark') { if (S.t >= 1.2) { S.st = 'set'; S.t = 0; S.ban = mkBan('준비…', '', 'wait'); snd.play('count'); } else if (S.t >= 0 && S.ban.kind === 'bad') S.ban = mkBan('제자리에', '다시 준비해요', 'wait'); }
      else if (S.st === 'set') { if (S.t >= S.wait) { S.st = 'run'; S.ct = 0; S.all.forEach(r => { r.pose = 'run'; }); S.ban = mkBan('땅!', '', 'go', 0.7); snd.play('go'); vib(30); snd.duck(0.5); } }
      else if (S.st === 'run' || S.st === 'finish') {
        S.ct += dt;
        for (const r of S.all) {
          if (r.fin != null) { r.v = Math.max(0, r.v - dt * 6); r.x += r.v * dt; r.phase += r.v * dt * 2.3; continue; }
          const px = r.x; r.step(dt);
          if (r.v > 2 && Math.floor(r.x * 1.4) !== Math.floor(px * 1.4)) dust(r.x - 0.2, LB[S.all.indexOf(r)], 1);
          if (r.x >= d) { r.fin = S.ct - (r.x - d) / Math.max(0.1, r.v); S.order.push(r); if (r === h) this.heroDone(); }
        }
        if (S.st === 'run' && S.ct > 40) { h.fin = S.ct; S.order.push(h); this.heroDone(); }
        if (S.st === 'finish') { S.ft += dt; if (S.ft > 3.6) this.next(); }
      } else if (S.st === 'dq') { if (S.t > 2.2) finishB('실격'); }
      const tgt = h.x + (S.st === 'run' ? 0.8 : 0); S.cam += (tgt - S.cam) * Math.min(1, dt * 8);
    },
    heroDone() {
      const h = S.hero, rd = C.b.rounds[S.round], rank = S.order.indexOf(h) + 1, last = S.round === C.b.rounds.length - 1;
      S.st = 'finish'; S.ft = 0; S.lastRank = rank; S.lastT = h.fin; S.topV = Math.max(S.topV, h.top); S.topTps = Math.max(S.topTps, h.topTps);
      if (S.bestT == null || h.fin < S.bestT) S.bestT = h.fin;
      S.pass = rank <= rd.pass; h.pose = S.pass || (last && rank <= 3) ? 'safe' : 'out';
      const tt = h.fin.toFixed(2) + '초';
      if (last) { S.medal = rank; S.ban = mkBan(rank === 1 ? '금메달!' : rank === 2 ? '은메달!' : rank === 3 ? '동메달!' : '4등', tt, rank <= 3 ? 'good' : 'bad'); }
      else S.ban = mkBan(S.pass ? `${rank}등 통과!` : `${rank}등 탈락`, tt, S.pass ? 'good' : 'bad');
      if (S.pass || (last && rank <= 3)) { snd.play(rank === 1 ? 'home' : 'safe'); confetti(rank === 1 ? 70 : 36, 0, 0, VR.w, VR.h); } else snd.play('out');
    },
    next() {
      if (TUT) return tutEnd();
      const last = S.round === C.b.rounds.length - 1;
      if (last) return finishB(['', '금메달', '은메달', '동메달', '4등'][S.medal]);
      if (!S.pass) return finishB(C.b.rounds[S.round].name + ' 탈락');
      S.round++; this.round();
    },
    draw() {
      const d = C.b.dist, h = S.hero, vw = VR.w, vh = VR.h, rd = C.b.rounds[S.round];
      const ch = Math.min(vh * 0.27, vw * (wide ? 0.17 : 0.27));
      const running = S.st === 'run';
      drawView(vw, vh, {
        gf: 0.42, ch, anchor: wide ? 0.3 : 0.3, cam: S.cam, band: [0.17, 0.79], lines: [0.34, 0.49, 0.64],
        marks: { from: 10, to: d - 10, every: 10 }, start: 0, finish: d,
        ents: S.all.map((r, i) => ({ r, ly: LB[i], ds: DB[i], mark: r === h ? '나' : null })), speed: running ? h.v / T.vmax : 0,
      });
      const top = SAT + 6 * U; topShade(vw, top + 84 * U);
      pill(TUT ? '연습' : rd.name, 16 * U + 30 * U, top + 20 * U, 13.5 * U, C.colors.team, '#fff');
      const tm = S.st === 'finish' ? h.fin : (S.st === 'run' ? S.ct : 0);
      txt(tm.toFixed(2), vw / 2 + 4 * U, top + 24 * U, 34 * U, FE, '#fff', '#0b2240', 5 * U);
      txt('초', vw / 2 + 4 * U + 58 * U, top + 30 * U, 14 * U, FK, '#fff', '#0b2240', 3 * U);
      if (S.fouls) txt(`부정 출발 ${S.fouls}/${C.b.fouls}`, 16 * U, top + 46 * U, 12 * U, FB, '#ffd23f', '#0b2240', 3 * U, 'left');
      // 순위 막대: 네 명이 어디쯤인지
      const rx0 = 18 * U, rx1 = vw - 18 * U, ry = top + 66 * U, rw = rx1 - rx0;
      rr(rx0 - 6 * U, ry - 9 * U, rw + 12 * U, 18 * U, 9 * U); g.fillStyle = 'rgba(11,34,64,.82)'; g.fill(); g.lineWidth = 2 * U; g.strokeStyle = '#fff'; g.stroke();
      for (const r of S.rv) { g.beginPath(); g.arc(rx0 + rw * clamp(r.x / d, 0, 1), ry, 6 * U, 0, 7); g.fillStyle = r.color; g.fill(); g.lineWidth = 1.5 * U; g.strokeStyle = '#fff'; g.stroke(); }
      g.beginPath(); g.arc(rx0 + rw * clamp(h.x / d, 0, 1), ry, 9 * U, 0, 7); g.fillStyle = C.colors.team; g.fill(); g.lineWidth = 2.5 * U; g.strokeStyle = '#fff'; g.stroke(); txt('나', rx0 + rw * clamp(h.x / d, 0, 1), ry + 1, 10 * U, FB, '#fff');
      if (running) { const rank = 1 + S.rv.filter(r => r.x > h.x).length; txt(rank + '등', vw - 62 - 10 * U, top + 22 * U, 24 * U, FK, rank === 1 ? '#ffd23f' : '#fff', '#0b2240', 5 * U, 'right'); }
      const gw = Math.min(vw - 28 * U, 330 * U), gh = 26 * U;
      gauge((vw - gw) / 2, vh - gh - 10 * U, gw, gh, h, `연타 ${h.tps}번/초`);
      // 결과판
      if (S.st === 'finish' && S.ft > 0.9) {
        const rows = S.order.slice(), pw = Math.min(vw - 40 * U, 300 * U), rh = 30 * U, ph = rh * 4 + 20 * U, px = (vw - pw) / 2, py = vh * 0.37;
        g.globalAlpha = clamp((S.ft - 0.9) / 0.25, 0, 1);
        rr(px, py, pw, ph, 16 * U); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3 * U; g.strokeStyle = '#0b2240'; g.stroke();
        for (let i = 0; i < 4; i++) {
          const r = rows[i], y = py + 10 * U + rh * (i + 0.5);
          if (r === h) { rr(px + 6 * U, y - rh / 2 + 2, pw - 12 * U, rh - 4, 8 * U); g.fillStyle = '#ffe9a8'; g.fill(); }
          txt((i + 1) + '', px + 24 * U, y + 1, 18 * U, FE, i === 0 ? '#e8232e' : '#0b2240');
          txt(r ? r.name : '…', px + 48 * U, y + 1, 16 * U, FK, '#0b2240', null, 0, 'left');
          txt(r ? r.fin.toFixed(2) + '초' : '달리는 중', px + pw - 16 * U, y + 1, 15 * U, FE, '#0b2240', null, 0, 'right');
        }
        g.globalAlpha = 1;
      }
      drawBan(S.ban, vw / 2, vh * (S.st === 'finish' ? 0.23 : 0.34), U);
      if (wide && !touchDev && (S.st === 'onmark' || S.st === 'set')) txt('키보드: 스페이스(또는 아무 글자)를 다다다닥', vw / 2, vh * 0.34 + 80 * U, 13 * U, FB, '#fff', '#0b2240', 4 * U);
      if (wide && touchDev && running && h.x < 6) txt('화면 아무 데나 다다다닥!', vw / 2, vh * 0.34 + 70 * U, 15 * U, FK, '#fff', '#0b2240', 4 * U);
    },
  };
  function padFx() { const p = $('pad'); p.classList.add('on'); clearTimeout(padFx.t); padFx.t = setTimeout(() => p.classList.remove('on'), 60); }
  function finishB(title) {
    const best = store.get('best.b', null), rec = S.bestT != null && (best == null || S.bestT < best); if (rec) store.set('best.b', S.bestT);
    showResult({ head: '달리기 대회', rank: title, rankSub: '', label: `${C.b.dist}m 최고 기록`, score: S.bestT != null ? S.bestT.toFixed(2) + '초' : '-', rec, win: S.medal && S.medal <= 3,
      stats: [['마지막 순위', S.lastRank ? S.lastRank + '등' : '-'], ['최고 속도', Math.round(S.topV * 3.6) + 'km/h'], ['최고 연타', S.topTps + '번/초'], ['올라간 곳', C.b.rounds[S.round].name]] });
  }

  // =====================================================================
  // C 방식: 둘이서 대결 (한 화면 반씩) / 혼자 연습 (컴퓨터와)
  // =====================================================================
  const MC = {
    key: 'c',
    start(opt) { S = { duo: !!(opt && opt.duo), w: [0, 0], round: 0, lv: store.get('c.lv', 0), tps: [0, 0], topV: [0, 0] }; stage.classList.toggle('duo', S.duo); this.round(); },
    round() {
      S.round++;
      const cpuV = C.c.cpu[Math.min(S.lv, C.c.cpu.length - 1)];
      S.p = [heroNew({ pose: 'ready' }), rivalNew(0, S.duo ? { human: true, pose: 'idle' } : { vmax: cpuV * rnd(0.97, 1.03), delay: rnd(0.12, 0.34), pose: 'idle' })];
      S.st = 'onmark'; S.t = 0; S.wait = TUT ? 3.0 : rnd(1.2, 2.8); S.ct = 0; S.cam = [0, 0]; S.pen = [false, false]; S.winner = -1;
      if (TUT && !S.duo) S.p[1].vmax = 3.6;
      const sub = TUT ? '연습 판 · 「땅!」 하면 연타' : `${S.round}번째 판 · 「땅!」 하면 연타`;
      S.ban = [mkBan('준비…', sub, 'wait'), mkBan('준비…', sub, 'wait')]; snd.duck(0.1);
    },
    tap(pi) {
      if (!S.duo) pi = 0;
      if (S.st === 'onmark' && S.t > 0.9 && S.t < S.wait && TUT) { snd.play('foul'); S.ban[pi] = mkBan('아직이야!', '「땅!」 뒤에 눌러요', 'bad', 1); tutNote('early'); return; }
      if (S.st === 'onmark' && S.t > 0.9 && S.t < S.wait) { if (!S.pen[pi]) { S.pen[pi] = true; snd.play('foul'); S.ban[pi] = mkBan('부정 출발!', `${C.c.penalty}초 늦게 출발해요`, 'bad'); } }
      else if (S.st === 'run') { S.p[pi].tap(0, false); snd.play(pi ? 'tapR' : 'tapL', { v: S.p[pi].v }); }
    },
    update(dt) {
      const d = C.c.dist; S.t += dt;
      if (S.st === 'onmark') {
        if (S.t >= S.wait) { S.st = 'run'; S.p.forEach((r, i) => { r.pose = 'run'; if (S.pen[i]) r.freeze = C.c.penalty; S.ban[i] = S.pen[i] ? mkBan('벌칙!', '잠깐 기다려요', 'bad', C.c.penalty) : mkBan('땅!', '', 'go', 0.7); }); snd.play('go'); snd.duck(0.5); }
      } else if (S.st === 'run') {
        S.ct += dt;
        S.p.forEach((r, i) => { const px = r.x; r.step(dt); if (r.v > 2 && Math.floor(r.x * 1.4) !== Math.floor(px * 1.4)) dust(r.x - 0.2, i ? 0.4 : 0.68, 1); });
        const fin = S.p.map(r => r.x >= d);
        if (fin[0] || fin[1]) {
          const wi = fin[0] && fin[1] ? (S.p[0].x >= S.p[1].x ? 0 : 1) : (fin[0] ? 0 : 1);
          S.winner = wi; S.w[wi]++; S.st = 'finish'; S.ft = 0; S.time = S.ct;
          S.p.forEach((r, i) => { r.fin = S.ct; S.tps[i] = Math.max(S.tps[i], r.topTps); S.topV[i] = Math.max(S.topV[i], r.top); S.ban[i] = i === wi ? mkBan('이겼다!', S.ct.toFixed(2) + '초', 'good') : mkBan('졌다…', '다음 판에 다시!', 'bad'); });
          S.p[0].pose = wi === 0 ? 'safe' : 'out';
          snd.play(wi === 0 || S.duo ? 'safe' : 'out'); confetti(40, 0, 0, W, H);
        }
      } else if (S.st === 'finish') {
        S.ft += dt; S.p.forEach(r => { r.v = Math.max(0, r.v - dt * 7); r.x += r.v * dt; r.phase += r.v * dt * 2.3; });
        if (TUT && S.ft > 2.4) return tutEnd();
        if (S.ft > 2.8) { if (S.w[0] >= C.c.wins || S.w[1] >= C.c.wins) finishC(); else this.round(); }
      }
      S.p.forEach((r, i) => { S.cam[i] += (r.x + (S.st === 'run' ? 0.8 : 0) - S.cam[i]) * Math.min(1, dt * 8); });
    },
    view(pi, vw, vh) {
      const d = C.c.dist, me = S.p[pi], ot = S.p[1 - pi];
      const ch = Math.min(vh * 0.36, vw * (vw > vh * 1.2 ? 0.2 : 0.3));
      drawView(vw, vh, {
        gf: 0.44, ch, anchor: 0.3, cam: S.cam[pi], band: [0.17, 0.79], lines: [0.5], marks: { from: 10, to: d - 10, every: 10 }, start: 0, finish: d,
        ents: [{ r: ot, ly: 0.4, ds: 0.86, mark: null }, { r: me, ly: 0.68, ds: 1, mark: S.duo ? (pi ? '2P' : '1P') : '나' }], speed: S.st === 'run' ? me.v / T.vmax : 0,
      });
      const top = (pi === 0 && !S.duo ? SAT : 0) + 6 * U, pd = 40; topShade(vw, top + 70 * U);
      // 별 (이긴 판)
      for (let k = 0; k < 2; k++) for (let i = 0; i < C.c.wins; i++) { const who = k ? 1 - pi : pi, x = k ? vw - pd - 20 * U - i * 22 * U : pd + 20 * U + i * 22 * U; txt('★', x, top + 16 * U, 20 * U, FB, i < S.w[who] ? '#ffd23f' : 'rgba(255,255,255,.3)', '#0b2240', 3 * U); }
      txt(me.name, pd + 14 * U, top + 38 * U, 12 * U, FB, '#fff', '#0b2240', 3 * U, 'left'); txt(ot.name, vw - pd - 14 * U, top + 38 * U, 12 * U, FB, '#fff', '#0b2240', 3 * U, 'right');
      // 둘 사이 거리 막대
      const rx0 = pd + 70 * U, rx1 = vw - pd - 70 * U, ry = top + 16 * U, rw = rx1 - rx0;
      rr(rx0 - 6 * U, ry - 9 * U, rw + 12 * U, 18 * U, 9 * U); g.fillStyle = 'rgba(11,34,64,.82)'; g.fill(); g.lineWidth = 2 * U; g.strokeStyle = '#fff'; g.stroke();
      g.beginPath(); g.arc(rx0 + rw * clamp(ot.x / d, 0, 1), ry, 6 * U, 0, 7); g.fillStyle = ot.who === 'bk' ? C.colors.team : C.colors.rival; g.fill(); g.lineWidth = 1.5 * U; g.strokeStyle = '#fff'; g.stroke();
      g.beginPath(); g.arc(rx0 + rw * clamp(me.x / d, 0, 1), ry, 9 * U, 0, 7); g.fillStyle = me.who === 'bk' ? C.colors.team : C.colors.rival; g.fill(); g.lineWidth = 2.5 * U; g.strokeStyle = '#ffd23f'; g.stroke();
      const gw = Math.min(vw - 28 * U, 300 * U), gh = 24 * U;
      gauge((vw - gw) / 2, vh - gh - 8 * U, gw, gh, me, `연타 ${me.tps}번/초`);
      if (S.st === 'run' && me.x < 5 && me.freeze <= 0) txt(S.duo ? '내 쪽 화면을 다다다닥!' : '화면 아무 데나 다다다닥!', vw / 2, vh * 0.3 + 54 * U, 15 * U, FK, '#fff', '#0b2240', 4 * U);
      drawBan(S.ban[pi], vw / 2, vh * 0.3, U * (S.duo ? 0.85 : 1));
    },
    draw() {
      if (!S.duo) return this.view(0, VR.w, VR.h);
      if (wide) {   // 가로: 왼쪽 1P, 오른쪽 2P
        const hw = Math.floor(W / 2);
        g.save(); g.beginPath(); g.rect(0, 0, hw, H); g.clip(); this.view(0, hw, H); g.restore();
        g.save(); g.translate(hw, 0); g.beginPath(); g.rect(0, 0, W - hw, H); g.clip(); this.view(1, W - hw, H); g.restore();
        g.fillStyle = '#0b2240'; g.fillRect(hw - 3, 0, 6, H); g.fillStyle = C.colors.gold; g.fillRect(hw - 1, 0, 2, H);
      } else {      // 세로: 아래 1P, 위 2P (마주 앉아서, 위쪽은 거꾸로)
        const hh = Math.floor(H / 2);
        g.save(); g.translate(0, hh); g.beginPath(); g.rect(0, 0, W, H - hh); g.clip(); this.view(0, W, H - hh); g.restore();
        g.save(); g.translate(W, hh); g.rotate(Math.PI); g.beginPath(); g.rect(0, 0, W, hh); g.clip(); this.view(1, W, hh); g.restore();
        g.fillStyle = '#0b2240'; g.fillRect(0, hh - 3, W, 6); g.fillStyle = C.colors.gold; g.fillRect(0, hh - 1, W, 2);
      }
    },
  };
  function finishC() {
    const win = S.w[0] >= C.c.wins;
    if (!S.duo && win) store.set('c.lv', Math.min(S.lv + 1, C.c.cpu.length - 1));
    const who = S.duo ? (win ? '1P ' + C.team.mascot : '2P ' + C.rivals[0].name) : (win ? C.team.mascot : C.rivals[0].name);
    showResult({ head: who + ' 승리!', rank: `${S.w[0]} : ${S.w[1]}`, rankSub: '', label: S.duo ? '둘이서 대결' : `컴퓨터 ${S.lv + 1}단계`, score: win || S.duo ? 'WIN' : 'LOSE', rec: false, win: win || S.duo,
      stats: S.duo ? [['1P 최고 연타', S.tps[0] + '번/초'], ['2P 최고 연타', S.tps[1] + '번/초'], ['1P 최고 속도', Math.round(S.topV[0] * 3.6) + 'km/h'], ['2P 최고 속도', Math.round(S.topV[1] * 3.6) + 'km/h']]
        : [['최고 연타', S.tps[0] + '번/초'], ['최고 속도', Math.round(S.topV[0] * 3.6) + 'km/h'], ['다음 상대', win ? (S.lv + 1 < C.c.cpu.length ? '더 빨라져요' : '끝판왕') : '같은 단계']] });
  }

  // =====================================================================
  // [D32-03] 친구랑 달리기 (폰 여러 대로 2~4명 · 연결과 대기실은 ../net.js 의 DYNet)
  //   방장이 정한 씨앗으로 「땅!」 순간과 빈 레인 컴퓨터가 모든 폰에서 똑같음. 달리기는 각자 폰이 계산하고 위치·기록만 주고받음
  //   기록은 각자 폰이 잰 시간이라 연결이 느려도 공평 · 1초에 인정하는 연타 수 한도(net.tapCap) · 팀 순위와 기기 최고 기록에는 넣지 않음
  //   친구 모습 시안: ?vc=a 나만 부캉이 / b 사람은 모두 부캉이 · 컴퓨터는 동물 / c 자리마다 캐릭터 (기본 config.js net.look)
  // =====================================================================
  const NC = Object.assign({ on: false, look: 'b', dist: 40, max: 4, cpu: [4.4, 5.6], tapCap: 13, penalty: 0.7 }, C.net || {});
  const NET_ON = !!window.DYNet && VS.includes('b') && (NC.on === true || QS.has('vs') || QS.has('room'));
  const LOOK = ['a', 'b', 'c'].includes(QS.get('vc')) ? QS.get('vc') : (['a', 'b', 'c'].includes(NC.look) ? NC.look : 'b');
  const LCOL = [C.colors.team, '#2f5bff', '#1c9c4a', '#8a3ffc'];   // 들어온 순서마다 이름표 색 (모든 폰에서 같음)
  const netShown = () => NET_ON && window.DYNet.enabled();
  let NET = null;   // 친구랑 달리기 중이면 { ses, seed, dist }
  const mul32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // 한도만큼 가장 빨리 눌렀을 때 걸리는 시간 — 이보다 훨씬 빠른 기록이 오면 「기록 이상」
  function netMinT(d) { let x = 0, v = 0, t = 0, acc = 1; const h = 1 / 240; while (x < d && t < 60) { acc += h * NC.tapCap; while (acc >= 1) { acc -= 1; v = Math.min(T.vmax, v + T.acc); } v *= Math.exp(-T.drag * h); x += v * h; t += h; } return t; }
  const coast = (r, dt) => { r.v = Math.max(0, r.v - dt * 6); r.x += r.v * dt; r.phase += r.v * dt * 2.3; };
  const netClosed = s => s.r.fin != null || s.dq || s.left || s.dnf || s.sus;
  const MN = {
    key: 'n',
    start() {
      const R = mul32(NET.seed), ps = NET.ses.players.slice(0, 4), d = NET.dist;
      const wait = 1.0 + R() * 1.3;
      const slots = ps.map((p, i) => ({ i, id: p.id, name: p.name, me: !!p.me, cpu: false, left: !!p.left, col: LCOL[i] }));
      for (let i = slots.length; i < 4; i++) slots.push({ i, id: 'cpu' + i, cpu: true, me: false, left: false, col: '#5b6b86' });
      let ai = 0; const rv = C.rivals;
      for (const s of slots) {
        const who = LOOK === 'c' ? (s.i === 0 ? 'bk' : rv[(s.i - 1) % rv.length].id) : LOOK === 'a' ? (s.me ? 'bk' : rv[ai++ % rv.length].id) : (s.cpu ? rv[ai++ % rv.length].id : 'bk');
        const o = { who, human: s.me, x: 0, pose: who === 'bk' ? 'ready' : 'idle', rx: 0, rv: 0, rt: 0, simT: 0 };
        if (s.cpu) { s.name = (rv.find(r => r.id === who) || rv[0]).name; Object.assign(o, { vmax: lerp(NC.cpu[0], NC.cpu[1], R()), delay: 0.12 + R() * 0.26, wob: R() * 9 }); }
        o.name = s.name; s.r = new Runner(o);
      }
      const me = slots.find(s => s.me) || slots[0];
      S = { st: 'onmark', slots, me, hero: me.r, lane: [...slots.filter(s => s !== me), me], humans: ps.length, t0: performance.now(), gunT: 1.2 + wait, gunAt: 0, ct: 0,
        foul: 0, foulAt: 0, dq: false, meDone: false, ft: 0, cam: 0, sendAt: 0, minT: netMinT(d), capped: 0, endAt: 0, tt: [] };
      S.ban = mkBan('제자리에', `${d}m · 「땅!」 하면 다다다닥`, 'wait'); snd.duck(0.1);
    },
    tap() {
      const h = S.hero; if (S.dq || S.meDone) return;
      if (S.st === 'set') {   // 「준비…」 때 먼저 누름 = 부정 출발 (한 번은 늦게 출발하는 벌칙, 두 번이면 이번 판 실격)
        const el = (performance.now() - S.t0) / 1000;
        if (!S.foul) { S.foul = 1; S.foulAt = el; S.me.foul = 1; snd.play('foul'); vib(60); S.ban = mkBan('부정 출발!', `${NC.penalty}초 늦게 출발해요`, 'bad'); NET.ses.send('x', { k: 'foul' }); }
        else if (el - S.foulAt > 0.8) { S.foul = 2; S.dq = S.me.dq = true; S.meDone = true; h.pose = 'out'; snd.play('out'); vib(120); S.ban = mkBan('실격!', '부정 출발 두 번', 'bad'); NET.ses.send('x', { k: 'dq' }); }
      } else if (S.st === 'run') {
        if (h.freeze > 0) return;
        S.tt.push(performance.now());
        if (h.taps.length >= NC.tapCap) { S.capped++; return; }   // 1초에 인정하는 연타 수 한도 (자동 연타 막기)
        h.tap(0, false); snd.play('tapL', { v: h.v }); padFx();
      }
    },
    update(dt) {
      const now = performance.now(), el = (now - S.t0) / 1000, d = NET.dist, h = S.hero, ses = NET.ses;
      if (S.st === 'onmark' && el >= 1.2) { S.st = 'set'; S.ban = mkBan('준비…', '', 'wait'); snd.play('count'); }
      if (S.st === 'set' && el >= S.gunT) {
        S.st = 'run'; S.gunAt = S.t0 + S.gunT * 1000;
        for (const s of S.slots) if (!s.dq && !s.left) s.r.pose = 'run';
        if (S.foul && !S.dq) h.freeze = NC.penalty;
        if (!S.dq) S.ban = S.foul ? mkBan('벌칙!', '잠깐 기다려요', 'bad', NC.penalty) : mkBan('땅!', '', 'go', 0.7);
        snd.play('go'); vib(30); snd.duck(0.5);
      }
      if (S.st === 'run') {
        const ct = (now - S.gunAt) / 1000; S.ct = ct;
        if (!S.meDone) {   // 나: 실제 시간으로 계산 (화면이 느린 폰도 같은 속도)
          let rem = Math.min(dt, ct);
          while (rem > 1e-6) {
            const st = Math.min(rem, 1 / 60), px = h.x; h.step(st); rem -= st;
            if (h.v > 2 && Math.floor(h.x * 1.4) !== Math.floor(px * 1.4)) dust(h.x - 0.2, LB[3], 1);
            if (h.x >= d) { h.fin = Math.max(0.01, ct - rem - (h.x - d) / Math.max(0.1, h.v)); break; }
          }
          if (h.fin != null) this.meDone();
          else if (ct > 30) { S.me.dnf = true; ses.send('x', { k: 'dnf' }); this.meDone(); }
          else if (now - S.sendAt > 100) { S.sendAt = now; ses.send('p', [Math.round(h.x * 100) / 100, Math.round(h.v * 100) / 100]); }
        } else { if (!S.dq) coast(h, dt); S.ft += dt; }
        S.lane.forEach((s, li) => {
          const r = s.r; if (s.me || s.dq) return;
          if (r.fin != null || s.left || s.dnf) return coast(r, dt);
          if (s.cpu) {   // 컴퓨터: 정해진 간격으로만 계산 → 모든 폰에서 같은 기록
            const H = 1 / 120; while (r.simT + H <= ct) { r.step(H); r.simT += H; if (r.x >= d) { r.fin = r.simT - (r.x - d) / Math.max(0.1, r.v); break; } }
          } else {       // 친구: 받은 위치를 부드럽게 따라감
            const fresh = now - r.rt < 700, age = Math.min(0.35, (now - r.rt) / 1000), pred = Math.min(d + 0.4, r.rx + (fresh ? r.rv * age : 0));
            const mv = Math.max(0, (pred - r.x) * Math.min(1, dt * 10)); r.x += mv; r.phase += mv * 2.3; r.v += ((fresh ? r.rv : 0) - r.v) * Math.min(1, dt * 8); r.top = Math.max(r.top, r.v);
          }
          if (r.v > 2 && Math.random() < dt * 6) dust(r.x - 0.2, LB[li], 1);
        });
        const open = S.slots.filter(s => !netClosed(s));
        if (!S.endAt && (!open.length || ct > 33 || (S.meDone && S.ft > 15))) S.endAt = now;
        if (S.endAt && now - S.endAt > 1700) return netResult();
      }
      let tgt = h.x + (S.st === 'run' && !S.meDone ? 0.8 : 0);
      if (S.dq) tgt = Math.min(d, Math.max(...S.slots.filter(s => s !== S.me).map(s => s.r.x)));   // 실격이면 앞선 친구를 따라가며 구경
      S.cam += (tgt - S.cam) * Math.min(1, dt * 8);
    },
    meDone() {
      const h = S.hero; S.meDone = true; S.ft = 0;
      if (h.fin != null) {
        const rank = 1 + S.slots.filter(s => s !== S.me && s.r.fin != null && s.r.fin < h.fin).length;
        // 연타 간격이 기계처럼 똑같으면(자동 연타 앱) 기록으로 치지 않음 — 사람 손은 간격이 수십 ms 씩 들쭉날쭉함
        const tt = S.tt; if (tt.length >= 30) { let m = 0, q = 0; const n = tt.length - 1; for (let i = 1; i <= n; i++) m += tt[i] - tt[i - 1]; m /= n; for (let i = 1; i <= n; i++) q += (tt[i] - tt[i - 1] - m) ** 2; if (Math.sqrt(q / n) < 4) S.me.sus = true; }
        h.pose = 'safe'; NET.ses.send('f', { t: Math.round(h.fin * 1000) / 1000, n: h.tapCount, tps: h.topTps, a: S.me.sus ? 1 : 0 });
        S.ban = mkBan('골인!', h.fin.toFixed(2) + '초', 'good'); snd.play(rank === 1 ? 'home' : 'safe'); vib(40); confetti(rank === 1 ? 70 : 36, 0, 0, VR.w, VR.h);
      } else { h.pose = 'out'; S.ban = mkBan('시간 끝!', '끝까지 못 달렸어요', 'bad'); snd.play('out'); }
    },
    draw() {
      const d = NET.dist, h = S.hero, vw = VR.w, vh = VR.h;
      const ch = Math.min(vh * 0.27, vw * (wide ? 0.17 : 0.27));
      const running = S.st === 'run' && !S.meDone;
      const vv = drawView(vw, vh, {
        gf: 0.42, ch, anchor: 0.3, cam: S.cam, band: [0.17, 0.79], lines: [0.34, 0.49, 0.64],
        marks: { from: 10, to: d - 10, every: 10 }, start: 0, finish: d,
        ents: S.lane.map((s, i) => ({ r: s.r, ly: LB[i], ds: DB[i], mark: s.me ? '나' : null, ring: s.cpu ? null : s.col,
          tag: s.me ? null : { t: s.left ? '나감' : s.dq ? '실격' : s.cpu ? '컴퓨터' : s.name, c: s.left || s.dq ? '#8a93a6' : s.col } })), speed: running ? h.v / T.vmax : 0,
      });
      // 화면 밖에 있는 친구: 그 줄 가장자리에 「이름 · 몇 m 앞/뒤」
      if (S.st === 'run') S.lane.forEach((s, i) => {
        if (s.me || s.left) return; const sx = vv.X(s.r.x, LB[i]), gap = Math.round(Math.abs(Math.min(s.r.x, d) - Math.min(h.x, d)));
        if ((sx > -ch * 0.25 && sx < vw + ch * 0.25) || gap < 1) return;
        const left = sx < 0, fs = 11.5 * U, label = (s.cpu ? '컴퓨터' : s.name) + ' ' + gap + 'm', y = vv.Y(LB[i]) - ch * 0.3 * DB[i];
        g.font = `900 ${fs}px ${FB}`; const tw = g.measureText(label).width + fs * 2.1, x0 = left ? 5 * U : vw - 5 * U - tw;
        rr(x0, y - fs * 0.85, tw, fs * 1.7, fs * 0.85); g.fillStyle = s.col; g.fill(); g.lineWidth = 1.5 * U; g.strokeStyle = '#fff'; g.stroke();
        txt(label, x0 + (left ? fs * 1.45 : fs * 0.6), y + 1, fs, FB, '#fff', null, 0, 'left');
        const ax = left ? x0 + fs * 0.55 : x0 + tw - fs * 0.55, k = left ? 1 : -1; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(ax - k * fs * 0.3, y); g.lineTo(ax + k * fs * 0.3, y - fs * 0.38); g.lineTo(ax + k * fs * 0.3, y + fs * 0.38); g.closePath(); g.fill();
      });
      const top = SAT + 6 * U; topShade(vw, top + 84 * U);
      pill(`${S.humans}명 달리기`, 16 * U + 44 * U, top + 20 * U, 13.5 * U, C.colors.team, '#fff');
      const tm = h.fin != null ? h.fin : (S.st === 'run' ? Math.min(S.ct, 99) : 0);
      txt(tm.toFixed(2), vw / 2 + 4 * U, top + 24 * U, 34 * U, FE, '#fff', '#0b2240', 5 * U);
      txt('초', vw / 2 + 4 * U + 58 * U, top + 30 * U, 14 * U, FK, '#fff', '#0b2240', 3 * U);
      if (S.foul === 1 && !S.meDone) txt(`부정 출발 · ${NC.penalty}초 벌칙`, 16 * U, top + 46 * U, 12 * U, FB, '#ffd23f', '#0b2240', 3 * U, 'left');
      // 순위 막대: 네 명이 어디쯤인지 (색 = 이름표 색)
      const rx0 = 18 * U, rx1 = vw - 18 * U, ry = top + 66 * U, rw = rx1 - rx0;
      rr(rx0 - 6 * U, ry - 9 * U, rw + 12 * U, 18 * U, 9 * U); g.fillStyle = 'rgba(11,34,64,.82)'; g.fill(); g.lineWidth = 2 * U; g.strokeStyle = '#fff'; g.stroke();
      for (const s of S.slots) if (!s.me) { g.beginPath(); g.arc(rx0 + rw * clamp(s.r.x / d, 0, 1), ry, 6 * U, 0, 7); g.fillStyle = s.col; g.fill(); g.lineWidth = 1.5 * U; g.strokeStyle = '#fff'; g.stroke(); }
      const mx = rx0 + rw * clamp(h.x / d, 0, 1); g.beginPath(); g.arc(mx, ry, 9 * U, 0, 7); g.fillStyle = S.me.col; g.fill(); g.lineWidth = 2.5 * U; g.strokeStyle = '#fff'; g.stroke(); txt('나', mx, ry + 1, 10 * U, FB, '#fff');
      if (running) { const rank = 1 + S.slots.filter(s => s !== S.me && s.r.x > h.x).length; txt(rank + '등', vw - 62 - 10 * U, top + 22 * U, 24 * U, FK, rank === 1 ? '#ffd23f' : '#fff', '#0b2240', 5 * U, 'right'); }
      const gw = Math.min(vw - 28 * U, 330 * U), gh = 26 * U;
      gauge((vw - gw) / 2, vh - gh - 10 * U, gw, gh, h, `연타 ${h.tps}번/초`);
      // 내가 끝난 뒤: 친구들이 들어오는 대로 바뀌는 순위판
      if (S.meDone && S.ft > 0.9) {
        const rows = netRows(false), pw = Math.min(vw - 40 * U, 310 * U), rh = 30 * U, ph = rh * 4 + 20 * U, px = (vw - pw) / 2, py = vh * 0.37;
        g.globalAlpha = clamp((S.ft - 0.9) / 0.25, 0, 1);
        rr(px, py, pw, ph, 16 * U); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3 * U; g.strokeStyle = '#0b2240'; g.stroke();
        rows.forEach((x, i) => {
          const y = py + 10 * U + rh * (i + 0.5);
          if (x.s.me) { rr(px + 6 * U, y - rh / 2 + 2, pw - 12 * U, rh - 4, 8 * U); g.fillStyle = '#ffe9a8'; g.fill(); }
          txt(x.k === 0 ? (i + 1) + '' : '-', px + 22 * U, y + 1, 18 * U, FE, i === 0 && x.k === 0 ? '#e8232e' : '#0b2240');
          g.beginPath(); g.arc(px + 42 * U, y, 5 * U, 0, 7); g.fillStyle = x.s.col; g.fill();
          txt(x.s.name, px + 54 * U, y + 1, 15 * U, FB, '#0b2240', null, 0, 'left');
          txt(x.k === 0 ? x.t.toFixed(2) + '초' : NST[x.k], px + pw - 16 * U, y + 1, x.k === 0 ? 15 * U : 13 * U, x.k === 0 ? FE : FB, x.k === 0 ? '#0b2240' : '#5b6b86', null, 0, 'right');
        });
        g.globalAlpha = 1;
      }
      drawBan(S.ban, vw / 2, vh * (S.meDone && S.st === 'run' ? 0.23 : 0.34), U);
      if (wide && !touchDev && (S.st === 'onmark' || S.st === 'set')) txt('키보드: 스페이스(또는 아무 글자)를 다다다닥', vw / 2, vh * 0.34 + 80 * U, 13 * U, FB, '#fff', '#0b2240', 4 * U);
      if (wide && touchDev && running && h.x < 6) txt('화면 아무 데나 다다다닥!', vw / 2, vh * 0.34 + 70 * U, 15 * U, FK, '#fff', '#0b2240', 4 * U);
    },
  };
  // 순위: 들어온 사람(시간 빠른 순) → 달리는 중 → 완주 못함 → 기록 이상 → 실격 → 나감
  const NST = ['', '달리는 중', '완주 못함', '기록 이상', '실격', '나감'];
  function netRows(final) {
    const rows = S.slots.map(s => { const r = s.r; const k = s.dq ? 4 : s.sus ? 3 : r.fin != null ? 0 : s.left ? 5 : (s.dnf || final) ? 2 : 1; return { s, k, t: r.fin, x: r.x }; });
    return rows.sort((a, b) => a.k - b.k || (a.k === 0 ? a.t - b.t : b.x - a.x) || a.s.i - b.s.i);
  }
  const escH = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function netResult() {   // 모두 끝남 → 시상대 (늦게 온 기록이 있으면 다시 그림)
    if (!NET || !S || !S.slots) return;
    const first = !S.over; S.over = true; paused = true; $('netAsk').classList.remove('on');
    const rows = netRows(true), me = S.me, rank = rows.findIndex(x => x.s === me) + 1, ok = rows[rank - 1].k === 0, medal = ['🥇', '🥈', '🥉'];
    $('nHead').textContent = ok && rank === 1 ? 'YOU WIN!' : 'FINISH';
    $('nMsg').textContent = S.dq ? '부정 출발 두 번으로 이번 판은 실격이에요. 「땅!」을 기다렸다가 눌러요' : me.sus ? '연타 간격이 기계처럼 똑같아서 이번 기록은 빼요. 손으로 다다다닥!' : !ok ? '끝까지 못 달렸어요. 한 판 더 해 볼까요?' : rank === 1 ? `1등! ${me.r.fin.toFixed(2)}초로 가장 빨랐어요` : `${rank}등 · ${me.r.fin.toFixed(2)}초. 한 판 더 해 볼까요?`;
    $('nList').innerHTML = rows.map((x, i) => `<li class="${x.s.me ? 'me' : ''}${x.k ? ' off' : ''}"><i>${x.k === 0 ? (i < 3 ? medal[i] : i + 1) : '-'}</i><u style="background:${x.s.col}"></u><span>${escH(x.s.name)}${x.s.me ? '<em>나</em>' : ''}</span><b>${x.k === 0 ? x.t.toFixed(2) + '초' : NST[x.k]}</b><small>${x.s.cpu ? '컴퓨터' : (x.s.me ? S.hero.topTps : x.s.tps) ? '연타 ' + (x.s.me ? S.hero.topTps : x.s.tps) + '번/초' : ''}</small></li>`).join('');
    const host = NET.ses.isHost, gone = NET.ses.hostGone;
    $('nAgain').hidden = gone; $('nAgain').firstChild.nodeValue = host ? '한 판 더' : '대기실로';
    $('nNote').textContent = gone ? '방장이 나갔어요. 다시 하려면 방을 새로 만들어요.' : host ? '「한 판 더」를 누르면 모두 대기실로 모여요' : '방장이 「한 판 더」를 누르면 다시 시작해요';
    if (first) { NET.ses.record(ok && rank === 1 && S.humans > 1); show('netRes'); snd.duck(0.5); snd.play(ok && rank <= 3 ? 'rank' : 'over'); if (ok && rank === 1) confetti(70, 0, 0, W, H); }
  }
  function netOpen(code) {
    snd.unlock();
    window.DYNet.lobby({
      game: 'steal', title: '도루왕 친구랑 달리기', icon: '🏃', min: 2, max: clamp(NC.max | 0 || 4, 2, 4), join: code, countText: '「땅!」 하면 다다다닥!',
      rules: `<b>${NC.dist}m 달리기</b>를 폰 여러 대로 같이 해요. 「땅!」 소리가 나면 화면 아무 데나 다다다닥! 빈 자리는 컴퓨터가 달려요. 「준비…」 때 먼저 누르면 부정 출발이에요.`,
      setup: () => ({ seed: 1 + Math.floor(Math.random() * 2e6), dist: NC.dist }),
      onCount: n => { try { snd.play('click'); } catch (e) { /* 소리 없이도 계속 */ } },
      onStart: netStart,
      onLobby: () => { NET = null; toTitle(); },
      onExit: () => { NET = null; toTitle(); },
    });
  }
  function netStart(ses) {
    if (V !== 'b') setVariant('b');
    NET = { ses, seed: (ses.setup.seed >>> 0) || 1, dist: clamp(+ses.setup.dist || NC.dist, 20, 100) };
    snd.unlock(); snd.startMusic(); parts = []; conf = []; clock = 0; paused = false; tutStop();
    mode = MN; stage.classList.remove('duo'); show(null); $('netAsk').classList.remove('on'); setPlaying(true); MN.start(); layout();
    const slot = id => (NET && S && S.slots ? S.slots.find(s => s.id === id && !s.cpu && !s.me) : null);
    ses.on('p', (m, id) => { const s = slot(id); if (!s || !Array.isArray(m) || s.r.fin != null || s.dq) return; const x = +m[0], v = +m[1]; if (!(x >= 0) || !(v >= 0)) return;
      const r = s.r; r.rx = Math.max(r.rx, Math.min(x, NET.dist + 1, T.vmax * (S.ct + 0.5))); r.rv = Math.min(v, T.vmax); r.rt = performance.now(); });
    ses.on('f', (m, id) => { const s = slot(id); if (!s || !m || s.r.fin != null || s.dq || s.sus) return; const t = +m.t; if (!(t > 0) || t > 60) return;
      s.tps = clamp(m.tps | 0, 0, 99); if (t < S.minT * 0.93 || m.a) s.sus = true; else s.r.fin = t;   // 한도로도 못 낼 만큼 빠르면 「기록 이상」
      s.r.rx = NET.dist + 0.6; s.r.x = Math.max(s.r.x, NET.dist); s.r.v = Math.max(s.r.v, 3); if (s.r.who === 'bk') s.r.pose = 'safe'; if (S.over) netResult(); });
    ses.on('x', (m, id) => { const s = slot(id); if (!s || !m) return; if (m.k === 'foul') s.foul = 1; else if (m.k === 'dq') { s.dq = true; if (s.r.who === 'bk') s.r.pose = 'out'; } else if (m.k === 'dnf') s.dnf = true; if (S.over) netResult(); });
    ses.on('left', id => { const s = slot(id); if (s) { s.left = true; if (S.over) netResult(); } });
  }
  function netQuit() { const s = NET && NET.ses; $('netAsk').classList.remove('on'); if (s) s.leave(); else { NET = null; toTitle(); } }
  const startsOf = v => (v === 'b' && netShown() ? [...INFO.b.starts, ['친구랑 달리기', '폰 여러 대로 2~4명', 'net']] : INFO[v].starts);

  const MODES = { a: MA, b: MB, c: MC };

  // ---------- 화면 겹침 (첫 화면 · 결과 · 방법) ----------
  const INFO = {
    a: { name: '도루 대결', tag: 'STEAL', desc: '양손으로 왼발·오른발을 번갈아 다다다닥! 포수가 던진 공보다 먼저 베이스에 닿으면 세이프.', starts: [['게임 시작', '', null]],
      how: ['「준비…」가 떠 있을 때는 기다려요. 먼저 누르면 견제에 걸려요.', '「달려!」가 뜨면 왼발·오른발 버튼을 번갈아 빠르게 눌러요.', '노란 구역에 들어오면 슬라이딩 버튼! 초록 칸에서 누르면 가장 빨라요.', '공보다 먼저 닿으면 세이프. 2루, 3루, 홈까지 훔치면 1점!', '아웃 세 번이면 끝나요.', '처음 하면 연습부터 해요. 아래 「연습 다시 하기」로 언제든 다시!'] },
    b: { name: '달리기 대회', tag: 'RACE', desc: '화면 아무 데나 다다다닥! 멍멍이·야옹이·깡총이와 40m 달리기. 예선, 준결승, 결승까지.', starts: [['대회 시작', '', null]],
      how: ['「제자리에 → 준비… → 땅!」 순서로 시작해요.', '「땅!」이 뜨면 화면 아무 데나 빠르게 눌러요. 두 손을 써도 돼요.', '「준비…」 때 먼저 누르면 부정 출발. 두 번이면 실격이에요.', '예선과 준결승은 2등 안에 들면 통과, 결승은 메달 색깔 대결!', '내 최고 기록(초)이 이 휴대폰에 남아요.', '처음 하면 연습 경주부터 해요. 아래 「연습 다시 하기」로 언제든 다시!'] },
    c: { name: '둘이서 대결', tag: '2P VS', desc: '휴대폰 하나를 가운데 두고 마주 앉아 연타 대결! 3판 2선승. 혼자면 컴퓨터와 연습.', starts: [['둘이서 대결', '한 화면을 반씩', { duo: true }], ['혼자 연습', '컴퓨터와', { duo: false }]],
      how: ['휴대폰을 가운데 놓고 마주 앉아요. 아래쪽이 1P, 위쪽이 2P.', '「땅!」이 뜨면 자기 쪽 화면을 빠르게 눌러요.', '먼저 누르면 부정 출발, 0.7초 늦게 출발하는 벌칙!', '먼저 두 판을 이기면 승리.', '혼자 할 때는 이길 때마다 컴퓨터가 빨라져요.', '처음 하면 연습 판부터 해요. 「연습 다시 하기」는 혼자 연습으로 해요.'] },
  };
  const ovs = ['title', 'pause', 'result', 'howto', 'netRes'];
  const show = id => ovs.forEach(o => $(o).classList.toggle('on', o === id));
  function setPlaying(v) { playing = v; stage.classList.toggle('playing', v); layout(); }
  function setVariant(v) {
    V = v; mode = MODES[v];
    stage.classList.remove('mode-a', 'mode-b', 'mode-c'); stage.classList.add('mode-' + v);
    const inf = INFO[v];
    $('tModes').innerHTML = VS.map(k => `<button data-v="${k}" class="${k === v ? 'cur' : ''}" aria-pressed="${k === v}"><small>${INFO[k].tag}</small>${INFO[k].name}</button>`).join('');
    $('tModes').hidden = $('tMhead').hidden = VS.length < 2;
    store.set('mode', v);
    $('tDesc').textContent = inf.desc;
    $('tStarts').innerHTML = startsOf(v).map((s, i) => `<button class="start${i ? ' alt' : ''}${s[2] === 'net' ? ' net' : ''}" data-i="${i}">${s[0]}${s[1] ? `<small>${s[1]}</small>` : ''}</button>`).join('');   // [D32-03] 달리기 대회에 「친구랑 달리기」
    const ba = store.get('best.a', 0), bb = store.get('best.b', null), lv = store.get('c.lv', 0);
    $('tBest').textContent = v === 'a' ? (ba ? `BEST ${ba.toLocaleString()}` : '') : v === 'b' ? (bb != null ? `BEST ${bb.toFixed(2)}초` : '') : `컴퓨터 ${lv + 1}단계`;
    $('howList').innerHTML = inf.how.map((s, i) => `<li><i>${i + 1}</i><span>${s}</span></li>`).join('');
    // 고른 방식은 위에서 기기에 기억함. 주소에 ?v= 가 남아 있으면 rank.js 가 시험용 주소로 보고 팀 순위에 안 올리므로 지움 (?debug · ?dev 같은 시험용 꼬리는 그대로 둠)
    try { const u = new URL(location.href); if (u.searchParams.has('v')) { u.searchParams.delete('v'); history.replaceState(history.state, '', u); } } catch (e) { /* 주소를 못 바꿔도 괜찮음 */ }
    layout();
  }
  let lastOpt = null;
  // how: 'auto' = 이 방식을 처음 하면 연습부터, 'tut' = 연습 다시 하기, 'real' = 바로 진짜 경기
  function startGame(opt, how = 'auto') {
    lastOpt = opt; snd.unlock(); snd.startMusic(); parts = []; conf = []; clock = 0; paused = false;
    const tut = how === 'tut' || (how === 'auto' && C.tutorial !== false && !store.get('tut.' + V, false));
    TUT = tut ? { v: V, opt, i: 0, et: 0, ts: 1, steps: tutSteps(V, opt) } : null;
    stage.classList.remove('duo'); show(null); setPlaying(true); mode.start(opt); layout(); tutDraw();
  }

  // ---------- 연습 (처음 한 번 · 「게임 방법」에서 다시) ----------
  // 단계마다 할 일을 띄우고, 그 동작을 실제로 해야 다음 단계로. 연습 중에는 아웃 · 실격 · 기록이 없음
  let TUT = null;
  function tutSteps(v, opt) {
    const near = () => S.st === 'run' && !S.slid && C.a.dist - S.hero.x <= C.a.slideZone;
    if (v === 'a') return [
      { t: '「준비…」 동안은 기다려요', s: '먼저 누르면 견제에 걸려요. 「달려!」가 뜰 때까지 참기!', done: () => S.st === 'run' },
      { t: '왼발 · 오른발 번갈아 다다다닥!', s: '빨간 왼발, 파란 오른발을 번갈아 눌러요. 같은 쪽만 누르면 느려요' + (touchDev ? '' : ' (키보드 ← →)'), hl: ['bL', 'bR'], done: () => S.hero.v >= 6 || near() || S.st !== 'run' },
      { t: '노란 구역! 지금 슬라이딩!', s: '가운데 슬라이딩 버튼. 초록 칸에서 누르면 가장 빨라요' + (touchDev ? '' : ' (키보드 스페이스)'), hl: ['bS'], slow: near, done: () => S.st === 'slide' || S.st === 'judge' },
      { t: '세이프! 연습 끝', s: '이제 진짜 경기예요. 포수가 던진 공보다 먼저 닿으세요!' },
    ];
    if (v === 'b') return [
      { t: '「제자리에 → 준비…」 동안은 기다려요', s: '「땅!」 소리가 나면 시작. 먼저 누르면 부정 출발이에요', done: () => S.st === 'run' },
      { t: '화면 아무 데나 다다다닥!', s: '두 손가락으로 번갈아 두드리면 더 빨라요', hl: ['pad'], done: () => S.st !== 'run' },
      { t: '골인! 연습 끝', s: '진짜 대회는 예선 → 준결승 → 결승. 2등 안에 들어야 올라가요' },
    ];
    const duo = !!(opt && opt.duo);
    return [
      duo ? { t: '아래쪽은 1P, 위쪽은 2P', s: '「땅!」 할 때까지 기다렸다가 자기 쪽 화면만 눌러요', done: () => S.st === 'run' }
          : { t: '「땅!」 할 때까지 기다려요', s: '먼저 누르면 부정 출발, 늦게 출발하는 벌칙이에요', done: () => S.st === 'run' },
      { t: duo ? '자기 쪽 화면을 다다다닥!' : '화면 아무 데나 다다다닥!', s: '먼저 30m 들어오는 쪽이 이겨요', done: () => S.st !== 'run' },
      { t: '연습 끝!', s: duo ? '진짜 대결은 먼저 두 판 이기면 승리' : '이길 때마다 컴퓨터가 빨라져요' },
    ];
  }
  function tutDraw() {
    const on = !!TUT; stage.classList.toggle('tut', on);
    ['bL', 'bR', 'bS', 'pad'].forEach(id => $(id).classList.remove('tut-hl'));
    if (!on) return;
    const st = TUT.steps[TUT.i], n = TUT.steps.length;
    for (const k of ['', '2']) {
      $('cStep' + k).textContent = TUT.i < n - 1 ? `연습 ${TUT.i + 1} / ${n - 1}` : '연습 끝';
      $('cT' + k).textContent = st.t; $('cS' + k).textContent = st.s;
    }
    (st.hl || []).forEach(id => $(id).classList.add('tut-hl'));
    $('coach').classList.remove('pop'); void $('coach').offsetWidth; $('coach').classList.add('pop');
  }
  function tutNote(kind) { if (TUT && kind === 'early') { vib(60); } }
  function tutTick(dt) {
    if (!TUT || !S) return 1;
    const st = TUT.steps[TUT.i];
    if (st.done && st.done()) { TUT.i = Math.min(TUT.i + 1, TUT.steps.length - 1); snd.play('click'); tutDraw(); }
    const want = st.slow && st.slow() ? 0.3 : 1; TUT.ts += (want - TUT.ts) * Math.min(1, dt * 10);
    return TUT.ts;
  }
  function tutEnd() {
    if (!TUT) return;
    const { v, opt } = TUT; store.set('tut.' + v, true); TUT = null; tutDraw();
    if (V === v) startGame(opt, 'real');
  }
  function tutStop() { TUT = null; tutDraw(); }
  function toTitle() { tutStop(); $('netAsk').classList.remove('on'); S = null; setPlaying(false); stage.classList.remove('duo'); setVariant(V); show('title'); snd.duck(0.5); demoInit(); }
  function showResult(r) {
    setPlaying(true); paused = true; S.over = true;
    $('rHead').textContent = r.head; $('rRank').textContent = r.rank; $('rRankSub').textContent = r.rankSub || '';
    $('rRank').style.fontSize = String(r.rank).length > 4 ? '40px' : String(r.rank).length > 2 ? '54px' : '';
    $('rScoreLabel').textContent = r.label; $('rScore').textContent = r.score; $('rNew').classList.toggle('on', !!r.rec);
    $('rStats').innerHTML = r.stats.map(s => `<div><dt>${s[0]}</dt><dd>${s[1]}</dd></div>`).join('');
    show('result'); snd.duck(0.5); snd.play(r.win ? 'rank' : 'over');
  }
  const soundLabel = () => { const t = snd.on ? '소리 켬' : '소리 끔'; $('btnSound').textContent = t; $('btnSound2').textContent = t; };
  const toggleSound = () => { snd.unlock(); snd.setOn(!snd.on); store.set('sound', snd.on); soundLabel(); if (snd.on) snd.startMusic(); };
  function pause(v) { if (NET) { if (playing && S && !S.over) $('netAsk').classList.toggle('on'); return; }   // [D32-03] 친구랑 달리기는 멈출 수 없어 「나갈까요?」만 물음
    if (!playing || (S && S.over)) return; paused = v; show(v ? 'pause' : null); if (v) snd.duck(0.15); else snd.duck(S && (S.st === 'run' || S.st === 'slide') ? 0.5 : 0.1); }

  // 첫 화면 뒤에서 혼자 달리는 장면
  let demo = null;
  function demoInit() { demo = { hero: heroNew({ pose: 'run', human: false, vmax: 6.4, x: 0 }), cam: 0 }; }

  // ---------- 누르기 ----------
  const press = (el, fn) => el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); snd.unlock(); if (!paused && S && !S.over) fn(); el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 70); });
  press($('bL'), () => MA.tap('L')); press($('bR'), () => MA.tap('R')); press($('bS'), () => MA.slide());
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); snd.unlock(); if (!playing || paused || !S || S.over) return;
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (V === 'a') MA.tap(x < W / 2 ? 'L' : 'R'); else if (V === 'b') (NET ? MN : MB).tap(); else MC.tap(S.duo ? (wide ? (x < W / 2 ? 0 : 1) : (y < H / 2 ? 1 : 0)) : 0);
  });
  $('pad').addEventListener('pointerdown', e => e.preventDefault());
  stage.addEventListener('contextmenu', e => e.preventDefault());
  const KL = ['ArrowLeft', 'KeyA', 'KeyF', 'KeyZ'], KR = ['ArrowRight', 'KeyD', 'KeyJ', 'KeyX'], KS = ['Space', 'ArrowUp', 'ArrowDown', 'KeyS', 'Enter'];
  const K2 = ['KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', 'ShiftRight', 'KeyM', 'KeyN', 'Numpad0', 'NumpadEnter'];
  addEventListener('keydown', e => {
    if (e.repeat) return;
    if (e.code === 'Escape' || e.code === 'KeyP') { if (playing) pause(!paused); return; }
    if (!playing || paused || !S || S.over) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    snd.unlock();
    if (V === 'a') { if (KL.includes(e.code)) MA.tap('L'); else if (KR.includes(e.code)) MA.tap('R'); else if (KS.includes(e.code)) MA.slide(); }
    else if (V === 'b') (NET ? MN : MB).tap();
    else MC.tap(S.duo && K2.includes(e.code) ? 1 : 0);
  });
  $('tModes').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { snd.unlock(); snd.play('click'); setVariant(b.dataset.v); } });
  $('tStarts').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const o = startsOf(V)[+b.dataset.i][2]; if (o === 'net') netOpen(''); else startGame(o); });
  $('btnHow').onclick = () => { snd.unlock(); snd.play('click'); show('howto'); };
  $('btnHowOk').onclick = () => { snd.play('click'); show(playing ? (paused ? 'pause' : null) : 'title'); };
  // 연습 다시 하기: 둘이서 대결은 혼자 연습으로 (게임 중이면 지금 하던 방식 그대로)
  $('btnTut').onclick = () => { snd.unlock(); snd.play('click'); const o = playing && lastOpt !== undefined ? lastOpt : (V === 'c' ? { duo: false } : null); startGame(o, 'tut'); };
  $('btnHow2').onclick = () => { snd.play('click'); show('howto'); };
  $('cSkip').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); snd.play('click'); tutEnd(); });
  $('btnSound').onclick = toggleSound; $('btnSound2').onclick = toggleSound;
  $('btnPause').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); pause(true); });
  $('btnResume').onclick = () => pause(false);
  $('btnQuit').onclick = toTitle; $('btnTitle').onclick = toTitle;
  if (window.DYRank) { window.DYRank.setup({ game: 'steal', modes: { a: '도루 대결' }, unit: '점' }); $('btnRank').onclick = $('btnRank2').onclick = () => window.DYRank.open({ mode: 'a' }); } else { $('btnRank').hidden = true; $('btnRank2').hidden = true; }   // [D16-01]
  $('btnRetry').onclick = () => startGame(lastOpt);
  $('nAgain').onclick = () => NET && NET.ses.toLobby(); $('nExit').onclick = $('nLeave').onclick = netQuit; $('nStay').onclick = () => $('netAsk').classList.remove('on');   // [D32-03]
  $('btnExit').href = C.links.exit; $('btnExit2').href = C.links.exit;
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing && !paused && !NET) pause(true); });

  // ---------- 매 장면 ----------
  let lastT = performance.now();
  function frame(now) {
    const dt = Math.min(NET ? 0.25 : 0.05, (now - lastT) / 1000); lastT = now;   // 친구랑 달리기는 실제 시간 그대로 (느린 폰이 느린 화면으로 이득 보지 않게)
    g.setTransform(DPR, 0, 0, DPR, 0, 0); V3 = []; if (on3()) g.clearRect(0, 0, W, H);
    if (playing && S) {
      if (!paused) {
        clock += dt; const ts = tutTick(dt); mode.update(dt * ts);
        for (const p of parts) { p.life += dt; p.x += p.vx * dt * 0.4; p.oy += p.vy * dt; }
        parts = parts.filter(p => p.life < p.max);
        shake = Math.max(0, shake - dt);
        const hv = V === 'c' ? Math.max(S.p[0].v, S.p[1].v) : S.hero.v; snd.crowdLevel(clamp(hv / T.vmax, 0, 1));
      }
      g.save(); if (shake > 0) g.translate(rnd(-1, 1) * shake * 22 * U, rnd(-1, 1) * shake * 14 * U);
      mode.draw(); g.restore();
    } else if (demo) {   // 첫 화면 뒤 (그림이 가려서 거의 안 보이지만, 그림을 못 받았을 때 대신 보임)
      clock += dt; demo.hero.step(dt); demo.cam = demo.hero.x;
      drawView(W, H, { gf: 0.5, ch: Math.min(H * 0.3, W * 0.3), anchor: 0.35, cam: demo.cam, band: [0.17, 0.78], ents: [{ r: demo.hero, ly: LA, ds: 1 }], speed: 0 });
    }
    // 색종이 (맨 위)
    if (conf.length) { for (const c of conf) { c.life += dt; c.x += c.vx * dt; c.y += c.vy * dt; c.a += dt * 6; g.save(); g.translate(c.x, c.y); g.rotate(c.a); g.globalAlpha = clamp((c.max - c.life) / 0.4, 0, 1); g.fillStyle = c.c; g.fillRect(-c.r / 2, -c.r / 4, c.r, c.r / 2); g.restore(); } conf = conf.filter(c => c.life < c.max && c.y < c.yMax + 40); }
    requestAnimationFrame(frame);
  }

  // ---------- 시작 ----------
  $('tEn').textContent = C.title.en; $('tKo').innerHTML = C.title.ko.replace('!', '<em>!</em>'); $('tTag').textContent = C.title.tagline;
  $('tCredit').textContent = `${C.team.name} · 그림과 소리는 이 게임을 위해 새로 만들었어요`;
  document.title = `${C.title.ko} · ${C.title.en}`;
  soundLabel(); setVariant(V); demoInit(); show('title'); layout();
  $('loading').remove();
  window.__steal3 = { get views() { return V3; }, get parts() { return parts; }, get playing() { return playing; }, get paused() { return paused; }, get S() { return S; }, get V() { return V; }, get W() { return W; }, get H() { return H; }, get clock() { return clock; }, C };   // [D53-05] view3d.js 가 읽는 곳
  requestAnimationFrame(frame); window.steal3 && window.steal3();
  if (netShown()) { const c = window.DYNet.roomFromUrl(); if (c) { if (V !== 'b') setVariant('b'); setTimeout(() => netOpen(c), 300); } }   // [D32-03] QR(?room=1234)로 들어옴

  if (QS.has('debug')) {
    let auto = null;
    window.__steal = {
      get S() { return S; }, get V() { return V; }, get TUT() { return TUT; }, C, start: (o, how) => startGame(o, how || 'real'), tutEnd, setVariant, toTitle, pause, MA, MB, MC, MN, get NET() { return NET; }, netOpen, LOOK,
      // 자동 연타 (시험·캡처용): rate = 초당 횟수, opt.slide = 슬라이딩 거리, opt.p2 = 2P 속도
      auto(rate, opt = {}) {
        clearInterval(auto); let k = 0, acc = 0, acc2 = 0, last = performance.now(), thr = 1;
        auto = setInterval(() => {
          const now = performance.now(), dt = (now - last) / 1000; last = now; if (!S || S.over || paused) return;
          acc += dt * rate; acc2 += dt * (opt.p2 || 0);
          const run = S.st === 'run';
          while (acc >= thr) { acc -= thr; thr = opt.robot ? 1 : 0.6 + Math.random() * 0.8; if (!run) continue; if (V === 'a') MA.tap(k++ & 1 ? 'L' : 'R'); else if (V === 'b') (NET ? MN : MB).tap(); else MC.tap(0); }
          while (acc2 >= 1) { acc2 -= 1; if (run && V === 'c') MC.tap(1); }
          if (V === 'a' && run && !S.slid && C.a.dist - S.hero.x <= (opt.slide || 2.8)) MA.slide();
        }, 8);
      },
      stop() { clearInterval(auto); },
    };
  }
}
