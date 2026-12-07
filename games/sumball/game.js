// [D35-02] 전광판 합 만들기 (games/sumball/game.js)
//   전광판의 목표 숫자가 되도록 이웃한 숫자 공(대각선 OK)을 손가락으로 이어요. 60초 동안 점수 많이!
//   점수 = 이은 공 수² × 10 × 콤보(최대 5) · 무지개 공이 들어가면 ×2 + 2초 (7·8·9 금색 공과 헷갈리지 않게 '무지개') · 쇠공은 못 잇지만 옆에서 합을 만들면 깨짐(+50)
//   혼자: 20 · 32 · 42 · 51초에 쇠공이 하나씩 떨어짐
//   🤝 친구랑 대결: 모두 같은 판으로 60초. 4개 이상 이으면 1등 친구 판에 쇠공(방해 공)을 떨어뜨림 (4개 1 · 5개 2 · 6개+ 3, 콤보 3 이상 +1)
//   점수(팀 순위): 60초 점수 그대로. 시험용 주소(?seed ?demo)는 팀 순위 제외
(function () {
  'use strict';
  const IMG = n => `../pzkit/assets/n${n}.webp`;
  const COLS = 6, CS = 56, N = 36, TIME = 60000, COMBO_MS = 3500, MAX_IRON = 8;
  const W8 = [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 6, 6, 7, 8, 9];
  const IRON_AT = [20000, 32000, 42000, 51000];
  let S = null, rnd = PZ.mkRnd(PZ.seed()), uid = 0;

  PZ.boot({ id: 'sumball', unit: '점', bg: { night: '../homerun/assets/arena_t.webp', day: '../catch/assets/b-bg-t.jpg' }, onBack });
  const ST = PZ.stage, $ = s => ST.querySelector(s);

  // ---------- 화면 틀 ----------
  function build() {
    const L = document.createElement('div'); L.className = 'pz-layer'; L.id = 'game';
    L.innerHTML = `<div class="pz-top"><button class="pz-ib" data-a="pause" aria-label="멈춤">‖</button><div class="tt"><small>SCOREBOARD SUM</small><b>전광판 합 만들기</b></div>
        <div class="pz-chip"><small>점수</small><b id="cScore">0</b></div><div class="pz-chip"><small>남은 시간</small><b id="cTime">60</b></div></div>
      <div class="sb-led pz-led"><div class="tg"><small>목표 숫자</small><b class="lv" id="tg">10</b></div><div class="sm" id="smBox"><small>지금 합</small><b id="sm">0</b><em id="smN">공을 이어요</em></div><div class="cb"><small>콤보</small><b id="cb" class="off">x1</b><em id="cbT">빨리 또 만들면 ↑</em></div></div>
      <div class="sb-tb" id="tb"><i id="tbar"></i></div>
      <div class="sb" id="sb"><svg width="336" height="336"><polyline class="gl" points=""/><polyline class="ln" points=""/></svg></div>
      <div class="sb-acts"><button class="pz-btn cy" id="bShuf">🔀 섞기<small>−3초</small></button><div class="lg pz-glass"><span><i class="rbi"></i>무지개 공: 점수 ×2 · +2초</span><span><i style="background-image:url(../pzkit/assets/iron.webp)"></i>쇠공: 옆에서 합 만들면 깨짐</span></div></div>
      <div class="sb-tip">이웃한 공을 이어요 (대각선 OK) · 길게 이을수록 점수가 훨씬 커요!</div>`;
    ST.insertBefore(L, $('.pz-fx'));
    const sb = $('#sb');
    sb.addEventListener('pointerdown', e => {
      if (!live()) return; const i = at(e, .5); if (i < 0) return;
      if (S.grid[i].iron) { PZ.toast('쇠공은 못 이어요', 700, true); PZ.sfx.bad(); return; }
      try { sb.setPointerCapture(e.pointerId); } catch (er) {}
      S.path = [i]; S.drag = true; PZ.sfx.pick(); hintOff(); draw();
    });
    sb.addEventListener('pointermove', e => { if (!live() || !S.drag) return; const i = at(e, .38); if (i >= 0) step(i); });
    const up = () => { if (S && S.drag) { S.drag = false; release(); } };
    sb.addEventListener('pointerup', up); sb.addEventListener('pointercancel', up);
    $('#bShuf').onclick = () => { if (!live()) return; S.pen += 3000; PZ.pop(300, 40, '−3초', '#ff9db3'); reshuffle(); PZ.toast('🔀 섞기!', 600); PZ.sfx.swish(); };
  }
  const game = () => $('#game');
  const live = () => S && !S.over && !S.pauseAt;
  const BY = () => (S && S.mode === 'race' ? 194 : 170);
  const xy = i => [12 + (i % COLS) * CS + CS / 2, BY() + ((i / COLS) | 0) * CS + CS / 2];
  const nb8 = i => { const x = i % COLS, y = (i / COLS) | 0, o = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if ((dx || dy) && X >= 0 && Y >= 0 && X < COLS && Y < COLS) o.push(Y * COLS + X); } return o; };
  function at(e, rad) { const p = PZ.local(e, $('#sb')), x = p.x / CS, y = p.y / CS, cx = Math.floor(x), cy = Math.floor(y); if (cx < 0 || cy < 0 || cx >= COLS || cy >= COLS) return -1; if (Math.hypot(x - cx - .5, y - cy - .5) > rad) return -1; return cy * COLS + cx; }
  const sum = () => S.path.reduce((a, i) => a + S.grid[i].v, 0);
  const elapsed = () => (S.pauseAt || PZ.now()) - S.t0 + S.pen;
  const newBall = () => { const g = rnd() < .035 && (!S || S.grid.filter(c => c && c.gold).length < 2); return { id: ++uid, v: W8[Math.floor(rnd() * W8.length)], gold: g, drop: true }; };

  // ---------- 새 판 ----------
  // mode: 'solo' | 'race'(친구랑 대결)   preset: 첫 연습용 고정 판 (-1 = 쇠공)
  function newGame(mode, seed, preset) {
    if (!game()) build();
    rnd = PZ.mkRnd(seed || PZ.seed());
    S = { mode, grid: [], target: 0, path: [], score: 0, combo: 0, lastAt: -1e9, t0: PZ.now(), pen: 0, over: false, drag: false, clears: 0, longest: 0, golds: 0, broke: 0, ironI: 0, lastClear: PZ.now(), hint: false, lowSec: 0, sent: 0, got: 0 };
    game().classList.toggle('net', mode === 'race');
    $('#sb').querySelectorAll('.ball').forEach(b => b.remove());
    S.grid = preset ? preset.map(v => v < 0 ? { id: ++uid, v: 0, iron: true, drop: true } : { id: ++uid, v, gold: false, drop: true }) : Array.from({ length: N }, newBall);
    S.target = preset ? 10 : nextTarget();
    if (!preset) ensure(true);
    layout(); draw(); PZ.awake(true);
  }
  function nextTarget() {
    const e = S.tut ? 0 : elapsed(), lo = e < 20000 ? 8 : e < 40000 ? 9 : 10, hi = e < 20000 ? 11 : e < 40000 ? 13 : 15;
    let t; do { t = lo + Math.floor(rnd() * (hi - lo + 1)); } while (t === S.target);
    return t;
  }
  // 목표를 만들 수 있는 길 하나 찾기 (최대 6개) — 없으면 null
  function find(target) {
    const g = S.grid, vis = new Uint8Array(N), P = [];
    const go = (i, s) => { if (s === target && P.length >= 2) return true; if (s >= target || P.length >= 6) return false;
      for (const j of nb8(i)) { if (vis[j] || g[j].iron) continue; vis[j] = 1; P.push(j); if (go(j, s + g[j].v)) return true; P.pop(); vis[j] = 0; } return false; };
    for (let i = 0; i < N; i++) { if (g[i].iron) continue; vis.fill(0); vis[i] = 1; P.length = 0; P.push(i); if (go(i, g[i].v)) return P.slice(); }
    return null;
  }
  function ensure(quiet) { for (let t = 0; t < 60 && !find(S.target); t++) S.grid.forEach(c => { if (!c.iron) c.v = W8[Math.floor(rnd() * W8.length)]; }); if (!quiet) layout(); }
  function reshuffle() { let gc = 0; S.grid.forEach(c => { if (!c.iron) { c.v = W8[Math.floor(rnd() * W8.length)]; c.gold = gc < 2 && rnd() < .035; if (c.gold) gc++; c.spin = true; } }); ensure(true); S.path = []; hintOff(); layout(); draw(); }

  function layout() {
    const sb = $('#sb'), keep = new Set();
    S.grid.forEach((c, i) => {
      keep.add(String(c.id));
      const x = (i % COLS) * CS, y = ((i / COLS) | 0) * CS;
      let el = sb.querySelector(`.ball[data-id="${c.id}"]`);
      if (!el) { el = document.createElement('div'); el.className = 'ball'; el.dataset.id = c.id; el.innerHTML = '<i></i>'; el.style.transition = 'none'; el.style.opacity = 0; el.style.transform = `translate(${x}px, ${y - (c.iron ? 260 : 150)}px)`; sb.append(el); void el.offsetWidth; el.style.transition = ''; }
      el.style.opacity = 1; el.style.transform = `translate(${x}px, ${y}px)`;
      const k = c.iron ? 'iron' : (c.gold ? 'g' : 'n') + c.v;
      if (el.dataset.k !== k) { el.dataset.k = k; el.classList.toggle('iron', !!c.iron); el.classList.toggle('gold', !!c.gold && !c.iron); el.firstChild.style.backgroundImage = c.iron ? '' : `url(${IMG(c.v)})`; const st = el.querySelector('s'); if (c.gold && !c.iron) { if (!st) el.insertAdjacentHTML('beforeend', '<s>★</s>'); } else if (st) st.remove(); }
      if (c.spin) { c.spin = false; el.classList.remove('spin'); void el.offsetWidth; el.classList.add('spin'); }
      c.drop = false;
    });
    sb.querySelectorAll('.ball').forEach(el => { if (!keep.has(el.dataset.id)) el.remove(); });
    const tg = $('#tg'); if (tg.textContent !== String(S.target)) { tg.textContent = S.target; tg.classList.remove('flip'); void tg.offsetWidth; tg.classList.add('flip'); }
  }
  function draw() {
    if (!S) return;
    const s = sum(), P = S.path, hit = P.length >= 2 && s === S.target, over = s > S.target;
    $('#sm').textContent = s; $('#smN').textContent = P.length ? `공 ${P.length}개` : '공을 이어요';
    game().classList.toggle('hit', hit); game().classList.toggle('over', over);
    $('#smBox').classList.toggle('hit', hit); $('#smBox').classList.toggle('over', over);
    const sel = new Set(P.map(i => String(S.grid[i].id)));
    ST.querySelectorAll('#sb .ball').forEach(el => el.classList.toggle('sel', sel.has(el.dataset.id)));
    const pts = P.map(i => [(i % COLS) * CS + CS / 2, ((i / COLS) | 0) * CS + CS / 2].join(',')).join(' ');
    ST.querySelectorAll('#sb polyline').forEach(l => l.setAttribute('points', pts));
    $('#cScore').textContent = PZ.fmt(S.score);
    const on = S.combo > 1 && PZ.now() - S.lastAt < COMBO_MS, cb = $('#cb');
    cb.textContent = 'x' + (on ? Math.min(5, S.combo) : 1); cb.classList.toggle('off', !on); $('#cbT').textContent = on ? `점수 ×${Math.min(5, S.combo)}` : '빨리 또 만들면 ↑';
  }

  // ---------- 잇기 ----------
  function step(i) {
    const P = S.path, last = P[P.length - 1]; if (i === last) return;
    if (P.length > 1 && i === P[P.length - 2]) { P.pop(); PZ.sfx.undo(); return draw(); }
    if (P.includes(i) || S.grid[i].iron) return;
    if (!nb8(last).includes(i)) return;
    P.push(i); PZ.sfx.chain(Math.min(P.length, 9)); PZ.vib(5); draw();
  }
  function release() {
    const P = S.path, s = sum();
    if (P.length >= 2 && s === S.target) return clear(P.slice());
    if (P.length >= 2) { PZ.sfx.bad(); PZ.shake($('#smBox')); PZ.toast(s < S.target ? `${S.target - s} 모자라요` : `${s - S.target} 넘쳤어요`, 650, true); }
    S.path = []; draw();
  }
  function clear(P) {
    const t = PZ.now(), L = P.length;
    S.combo = t - S.lastAt < COMBO_MS ? S.combo + 1 : 1; S.lastAt = t; S.lastClear = t; S.hint = false;
    const mult = Math.min(5, S.combo), gold = P.some(i => S.grid[i].gold);
    const brk = new Set(); P.forEach(i => nb8(i).forEach(j => { if (S.grid[j].iron) brk.add(j); }));
    const gain = L * L * 10 * mult * (gold ? 2 : 1) + brk.size * 50;
    S.score += gain; S.clears++; S.longest = Math.max(S.longest, L); S.broke += brk.size;
    if (gold) { S.golds++; S.pen = Math.max(S.pen - 2000, -(PZ.now() - S.t0)); }
    const [x, y] = xy(P[P.length - 1]);
    PZ.pop(x, y - 8, '+' + PZ.fmt(gain), gold ? '#ffe27a' : undefined);
    P.forEach((i, k) => { const [px, py] = xy(i); setTimeout(() => PZ.fx.sparks(px, py, 7, gold ? ['#ff3b6b', '#ffd23f', '#3fe07a', '#38e8ff', '#a77bff'] : null), k * 35); });
    brk.forEach(j => { const [px, py] = xy(j); PZ.fx.sparks(px, py, 12, ['#c8d0dc', '#fff', '#7a8494']); });
    PZ.sfx.ok(); PZ.vib(15); if (brk.size) PZ.sfx.pop();
    if (L >= 6) { PZ.banner('만루 홈런!', `${L}개 연결 · +${PZ.fmt(gain)}점`, 1000); PZ.burst(x, y, 190); PZ.cheer(.4); PZ.sfx.win(); }
    else if (L >= 5) { PZ.banner('홈런!', `${L}개 연결 · +${PZ.fmt(gain)}점`, 900); PZ.burst(x, y, 150); PZ.sfx.win(); }
    else if (L >= 4) { PZ.toast('3루타!', 600); PZ.burst(x, y, 110); }
    else if (mult >= 3) PZ.toast(`콤보 x${mult}!`, 600);
    if (gold) setTimeout(() => PZ.pop(x, y - 40, '무지개 공! ×2 · +2초', '#9ff7ff'), 150);
    if (brk.size) setTimeout(() => PZ.toast(`쇠공 ${brk.size}개 깼다!`, 700), 250);
    const sb = $('#sb');
    P.forEach(i => { const el = sb.querySelector(`.ball[data-id="${S.grid[i].id}"]`); if (el) el.classList.add('gone'); });
    brk.forEach(j => { const el = sb.querySelector(`.ball[data-id="${S.grid[j].id}"]`); if (el) el.classList.add('crack'); });
    const gone = new Set(P); brk.forEach(j => gone.add(j));
    S.path = []; draw();
    if (S.mode === 'race') { attack(L, mult); prog(true); }
    const s0 = S;
    setTimeout(() => { if (S !== s0) return; fall(gone); S.target = nextTarget(); ensure(true); layout(); draw(); }, 230);
    emit('clear');
  }
  function fall(gone) {
    for (let x = 0; x < COLS; x++) {
      const col = []; for (let y = COLS - 1; y >= 0; y--) { const i = y * COLS + x; if (!gone.has(i)) col.push(S.grid[i]); }
      let k = 0; for (let y = COLS - 1; y >= 0; y--) S.grid[y * COLS + x] = k < col.length ? col[k++] : newBall();
    }
  }

  // ---------- 쇠공 (방해 공) ----------
  function addIron(n, who) {
    const has = S.grid.filter(c => c.iron).length; n = Math.min(n, MAX_IRON - has); if (n <= 0) return;
    const busy = new Set(S.path), cand = []; S.grid.forEach((c, i) => { if (!c.iron && !busy.has(i)) cand.push(i); });
    for (let k = 0; k < n && cand.length; k++) { const j = cand.splice(Math.floor(Math.random() * cand.length), 1)[0]; S.grid[j] = { id: ++uid, v: 0, iron: true, drop: true }; }
    ensure(true); layout(); draw();
    setTimeout(() => { const sb = $('#sb'); if (!sb) return; PZ.sfx.thud(); PZ.vib([30, 30, 30]); sb.classList.remove('thump'); void sb.offsetWidth; sb.classList.add('thump'); }, 330);
    PZ.toast(who ? `${who}의 방해 공 ${n}개!` : '⚠ 쇠공이 떨어졌어요!', 1000, true);
  }
  function attack(L, mult) {
    const ses = PZ.net.ses; if (!ses) return;
    const n = (L >= 6 ? 3 : L >= 5 ? 2 : L >= 4 ? 1 : 0) + (L >= 3 && mult >= 3 ? 1 : 0); if (!n) return;
    // 아직 하는 중인 친구 가운데 점수가 가장 높은 친구에게
    const R = PZ.race.R, foes = ses.players.filter(p => !p.me && !p.left && !R.fin[p.id]); if (!foes.length) return;
    const sc = p => (R.prog[p.id] && R.prog[p.id].x && +R.prog[p.id].x.s) || 0;
    const to = foes.sort((a, b) => sc(b) - sc(a))[0];
    ses.send('atk', { n, to: to.id, from: ses.me }); S.sent += n;
    // 날아가는 쇠공
    for (let k = 0; k < n; k++) { const f = document.createElement('div'); f.className = 'flyI'; f.style.left = 160 + k * 14 + 'px'; f.style.top = '320px'; ST.append(f); requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transitionDelay = k * 80 + 'ms'; f.style.transform = `translate(${60 - k * 30}px, -270px) scale(.6)`; f.style.opacity = 0; })); setTimeout(() => f.remove(), 1100); }
    setTimeout(() => PZ.toast(`${to.name}에게 방해 공 ${n}개!`, 900), 300);
  }

  // ---------- 🤝 친구랑 대결 ----------
  function prog(force) { if (!S || S.mode !== 'race') return; PZ.race.prog(Math.min(.99, elapsed() / TIME), PZ.fmt(S.score) + '점', { s: S.score }, force); }
  function netOpen(code) {
    PZ.net.open({ title: '합 만들기 대결', min: 2, max: 6,
      rules: '모두 <b>같은 판</b>으로 60초! 공을 <b>4개 이상</b> 이으면 1등 친구 판에 <b>쇠공(방해 공)</b>이 떨어져요. 쇠공 옆에서 합을 만들면 깨져요.',
      setup: () => ({ seed: (Math.random() * 4294967295) >>> 0 }),
      onStart: ses => {
        newGame('race', ses.setup.seed); PZ.race.start(ses);
        ses.on('atk', (m, id) => { if (!S || S.over || S.mode !== 'race' || !m || m.to !== ses.me) return; const p = ses.players.find(q => q.id === id); S.got += +m.n || 0; addIron(Math.min(4, Math.max(1, +m.n || 1)), p ? p.name : '친구'); });
        prog(true);
      },
      onLobby: () => { S = null; },
      onExit: () => { S = null; home(); } }, code);
  }

  // ---------- 시간 · 끝 ----------
  let lastProg = 0;
  setInterval(() => {
    if (!S || !game()) return;
    if (S.tut || S.demo) return;
    if (S.over || S.pauseAt) return;
    const left = TIME - elapsed(), sec = Math.max(0, Math.ceil(left / 1000));
    $('#cTime').textContent = sec; $('#tbar').style.transform = `scaleX(${Math.max(0, Math.min(1, left / TIME))})`;
    $('#tb').classList.toggle('low', left < 10000);
    if (left < 10000 && sec !== S.lowSec && sec > 0) { S.lowSec = sec; PZ.sfx.tick(); }
    if (S.mode === 'solo' && S.ironI < IRON_AT.length && elapsed() >= IRON_AT[S.ironI]) { S.ironI++; addIron(1, null); }
    // 오래 못 찾으면 살짝 알려 줌
    if (!S.hint && !S.drag && PZ.now() - S.lastClear > 8000) { const p = find(S.target); if (p) { S.hint = true; p.slice(0, 2).forEach(i => { const el = $(`#sb .ball[data-id="${S.grid[i].id}"]`); if (el) el.classList.add('hnt'); }); } }
    if (PZ.now() - S.lastAt > COMBO_MS && S.combo > 1) { S.combo = 0; draw(); }
    if (S.mode === 'race' && PZ.now() - lastProg > 1000) { lastProg = PZ.now(); prog(); }
    if (left <= 0) end();
  }, 100);
  function hintOff() { ST.querySelectorAll('#sb .ball.hnt').forEach(el => el.classList.remove('hnt')); }
  function end() {
    const s0 = S; S.over = true; S.drag = false; S.path = []; draw(); hintOff(); PZ.awake(false); PZ.sfx.alarm();
    PZ.banner('경기 끝!', `${PZ.fmt(S.score)}점`, 1200);
    setTimeout(() => {
      if (S !== s0) return;
      if (S.mode === 'race') { PZ.race.finish(-S.score, PZ.fmt(S.score) + '점'); return; }
      const nb = PZ.best(S.score); if (nb) { PZ.fx.confetti(); PZ.cheer(.4); PZ.sfx.win(); }
      PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/${S.score >= 3000 ? 'bk-win' : 'bk-cheer'}.webp)"></div><h2>⏱ 경기 끝!</h2><div class="big">${PZ.fmt(S.score)}점</div>
        <p>${S.clears}번 맞힘 · 가장 길게 <b style="color:var(--gold)">${S.longest}개</b>${S.golds ? ` · 무지개 공 ${S.golds}번` : ''}${S.broke ? ` · 쇠공 ${S.broke}개 깸` : ''}${nb ? '<br><b style="color:var(--gold)">🎉 최고 기록!</b>' : ''}</p>
        <p style="font-size:13.5px;color:var(--sub)">4개 이상 길게 이으면 점수가 훨씬 커요 (4개 160점 · 5개 250점 · 6개 360점 × 콤보)</p>
        <div class="row"><button class="pz-btn ghost" data-a="home">처음 화면</button><button class="pz-btn hot" data-a="again">한 판 더</button></div>`);
      PZ.rank.submit(S.score);
    }, 1300);
  }

  // ---------- 첫 연습 (처음 한 번) ----------
  const W = {}; const emit = k => { const f = W[k]; if (f) { delete W[k]; f(); } }; const waitFor = k => new Promise(r => { W[k] = r; });
  const TUT = [2, 5, 1, 3, 2, 4, 3, 4, 6, 2, 5, 1, 1, 2, 3, 4, 1, 3, 5, 3, 2, -1, 2, 6, 4, 1, 3, 2, 5, 2, 2, 6, 1, 3, 1, 4];
  async function tutorial() {
    newGame('solo', 99, TUT); S.tut = true; S.grid[14].gold = true; layout(); draw();
    $('#cTime').textContent = '60'; $('#tbar').style.transform = 'scaleX(1)';
    const s0 = S;
    await PZ.coach('전광판의 <b>목표 숫자</b>를 만들어요. 지금은 <b>10</b>!', { el: $('.sb-led .tg'), y: 512 });
    PZ.coach('이웃한 공을 <b>손가락으로 쭉 이어서</b> 더해요. 대각선도 돼요! 예를 들어 <b>4 + 6</b>', { el: $('#sb'), y: 512, next: null });
    await waitFor('clear'); if (S !== s0) return;
    await PZ.sleep(500);
    await PZ.coach('잘했어요! <b>길게 이을수록</b> 점수가 훨씬 커요. 4개는 3루타, 5개는 홈런! 빨리 또 만들면 <b>콤보</b>.', { y: 512 });
    await PZ.coach('반짝이는 <b>무지개 공</b>이 들어가면 점수 ×2 · +2초! <b>쇠공</b>은 못 잇지만 옆에서 합을 만들면 깨져요.', { el: $('.sb-acts .lg'), y: 360 });
    await PZ.coach('60초 동안 최대한 많이! 준비됐나요?', { y: 300, next: '시작! ▶' });
    if (S !== s0) return;
    PZ.coachOff(); PZ.set('tut', 1); newGame('solo'); PZ.banner('플레이 볼!', '60초', 900);
  }

  // ---------- 처음 화면 · 멈춤 ----------
  const HOW = ['전광판의 <b>목표 숫자</b>가 되도록 이웃한 숫자 공을 손가락으로 이어요. 대각선도 돼요!', '<b>길게 이을수록</b> 점수가 커요 (공 수 × 공 수 × 10). 빨리 또 만들면 <b>콤보</b> 최대 ×5.', '<b>무지개 공</b>은 점수 ×2 · +2초. <b>쇠공</b>은 못 이어요. 옆에서 합을 만들면 깨져요.', '60초 끝! 막히면 <b>🔀 섞기</b> (−3초).', '🤝 <b>친구랑 대결</b>: 4개 이상 이으면 1등 친구 판에 <b>방해 공</b>이 떨어져요!'];
  function home() {
    const g = game(); if (g) g.remove(); S = null; PZ.close(); PZ.coachOff(); PZ.awake(false); PZ.race.bar();
    const b = PZ.get('best', 0);
    PZ.title({ key: 'assets/key.webp', en: 'SCOREBOARD SUM', ko: '전광판 합 만들기', dayBg: true,
      desc: '이웃한 숫자 공을 이어 <b>목표 숫자</b>를 만들어요!<br>길게 이을수록 점수 쑥쑥 · 60초 승부', best: b ? `내 최고 기록 <b>${PZ.fmt(b)}</b>점` : '',
      onSolo: () => { if (PZ.get('tut', 0)) { newGame('solo'); PZ.banner('플레이 볼!', '60초', 900); } else tutorial(); }, onVs: () => netOpen(''), onHow: () => PZ.how(HOW, () => { PZ.hideTitle(); tutorial(); }) });
  }
  PZ.on('again', () => { PZ.close(); newGame('solo'); PZ.banner('플레이 볼!', '60초', 900); });
  PZ.on('home', home);
  PZ.on('pause', () => {
    if (!S) return; const net = PZ.net.on();
    if (!net && !S.over && !S.pauseAt) { S.pauseAt = PZ.now(); S.drag = false; S.path = []; draw(); $('#sb').style.visibility = 'hidden'; }
    PZ.modal(`<h2>잠깐 멈춤</h2><p>${net ? '대결 중이에요. 나가면 대결이 끝나요.' : '시계도 같이 멈췄어요.'}</p><div class="row"><button class="pz-btn ghost" data-a="${net ? 'netLeave' : 'home'}">${net ? '대결 나가기' : '처음 화면'}</button><button class="pz-btn hot" data-a="resume">계속하기</button></div>`);
  });
  PZ.on('resume', () => { PZ.close(); if (S && S.pauseAt) { const d = PZ.now() - S.pauseAt; S.t0 += d; S.lastAt += d; S.lastClear += d; S.pauseAt = 0; $('#sb').style.visibility = ''; } });
  function onBack() { if (PZ.isOpen()) { if (S && S.pauseAt) PZ.ACT.resume(); else PZ.close(); return true; } if (S && !S.over && !S.tut) { PZ.ACT.pause(); return true; } if (!PZ.titleOn) { home(); return true; } return false; }

  // ---------- 시작 ----------
  const room = window.DYNet && DYNet.roomFromUrl();
  if (PZ.demo) {
    PZ.hideTitle(); newGame('solo', 4242); S.demo = true; S.target = 12;
    [[14, 4], [15, 3], [21, 2], [20, 3]].forEach(([i, v]) => { S.grid[i] = { id: ++uid, v, gold: false }; });
    S.grid[9] = { id: ++uid, v: 5, gold: true }; S.grid[27] = { id: ++uid, v: 0, iron: true };
    layout(); S.path = [14, 15, 21, 20]; S.score = 1840; S.combo = 3; S.lastAt = PZ.now() + 1e6; draw();
    $('#cTime').textContent = '37'; $('#tbar').style.transform = 'scaleX(.62)';
  } else { home(); if (room) setTimeout(() => netOpen(room), 300); }
  window.__sb = { get S() { return S; }, newGame, find, clear, addIron, layout, draw };
})();
