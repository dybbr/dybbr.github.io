// [D35-02] 주루 한붓그리기 (games/basepath/game.js)
//   ⚾ 타석에서 출발해 1루 → 2루 → 3루 → 홈 차례로, 장애물을 뺀 모든 칸을 딱 한 번씩 밟는 길 그리기
//   한 경기 = 3판 (5×5 → 6×6 장애물 2개 → 7×7 장애물 3개). 판은 시드로 만들어서 같은 시드면 누구나 같은 판
//   🤝 친구랑 대결(고스트 레이스): 모두 같은 3판을 동시에 — 친구의 부캉이 그림자가 내 판 위를 달림
//   점수(팀 순위): 3,000 + 빠른 보너스 (240초보다 1초 빠를 때마다 40점). 💡 힌트는 +10초. 시험용 주소(?seed ?demo)는 팀 순위 제외
//   [D38-01] 🗺️ 스테이지 100판 (stages.js · 챕터 5개, 쉬움 → 어려움): 별 3개 = 홈인 · 힌트 없이 · 목표 시간 안. 진행은 이 기기에 저장, 팀 순위와는 따로
//     판은 dev/make_stages.js 가 미리 만들고 dev/verify_stages.js 가 모두 풀 수 있는지 검증. 시험: ?st=번호 (그 스테이지 바로 열기)
(function () {
  'use strict';
  const A = '../crossing/assets/';
  const BOARDS = [{ n: 5, obs: 0 }, { n: 6, obs: 2 }, { n: 7, obs: 3 }];
  const LAB = ['타석', '1루', '2루', '3루', '홈'];
  const HINT_MS = 10000, PAR = 240, TOP = 102;
  const GH_COL = ['#ff3b6b', '#22b8e8', '#2fbf62', '#9a6bff', '#ff8a1f', '#e0a800'];
  const STG = window.BP_STAGES || [], CH = window.BP_CH || [], OPEN_AHEAD = 3;
  let S = null, rnd = PZ.mkRnd(PZ.seed());

  PZ.boot({ id: 'basepath', unit: '점', bg: { night: '../homerun/assets/arena_t.webp', day: 'assets/bg-day.jpg', def: 'day' }, onBack });
  const ST = PZ.stage, $ = s => ST.querySelector(s);

  // ---------- 판 만들기 ----------
  //   장애물을 먼저 놓고, 남은 칸을 모두 한 번씩 지나는 길(정답 길)을 찾음 → 그 길의 0 · ¼ · ½ · ¾ · 끝 자리가 타석 · 1 · 2 · 3루 · 홈
  function nbr(n, i) { const x = i % n, y = (i / n) | 0, o = []; if (x > 0) o.push(i - 1); if (x < n - 1) o.push(i + 1); if (y > 0) o.push(i - n); if (y < n - 1) o.push(i + n); return o; }
  // 남은 칸으로 끝까지 갈 수 있나? (남은 칸이 한 덩어리인지 + 막다른 칸이 없는지) — 힌트 · 「칸이 갈라졌어요」 알림이 같이 씀
  function viable(n, free, vis, head, home) {
    //   home < 0 (정답 길 만들 때): 끝 칸을 모르니 막다른 칸 하나까지는 괜찮음
    const N = n * n; let rem = 0, s = -1, dead = 0;
    for (let i = 0; i < N; i++) {
      if (!free[i] || vis[i]) continue; rem++; if (s < 0) s = i;
      let d = 0; for (const j of nbr(n, i)) if ((free[j] && !vis[j]) || j === head) d++;
      if (d === 0) return false;
      if (d === 1 && (home >= 0 ? i !== home : ++dead > 1)) return false;
    }
    if (!rem) return true;
    if (head >= 0 && !nbr(n, head).some(j => free[j] && !vis[j])) return false;
    const seen = new Uint8Array(N), st = [s]; seen[s] = 1; let c = 1;
    while (st.length) { const i = st.pop(); for (const j of nbr(n, i)) if (free[j] && !vis[j] && !seen[j]) { seen[j] = 1; c++; st.push(j); } }
    return c === rem;
  }
  function hamPath(n, free, r) {
    const N = n * n, cnt = free.filter(Boolean).length, col = i => ((i % n) + ((i / n) | 0)) % 2;
    let blk = 0; for (let i = 0; i < N; i++) if (free[i] && !col(i)) blk++;
    const wht = cnt - blk; if (Math.abs(blk - wht) > 1) return null;
    const starts = []; for (let i = 0; i < N; i++) if (free[i] && (blk === wht || (blk > wht) === !col(i))) starts.push(i);
    for (let t = 0; t < 30; t++) {
      const vis = new Uint8Array(N), path = []; let steps = 0;
      const deg = i => nbr(n, i).filter(j => free[j] && !vis[j]).length;
      const go = i => {
        if (++steps > 15000) return false;
        vis[i] = 1; path.push(i); if (path.length === cnt) return true;
        if (viable(n, free, vis, i, -1)) {
          const c = PZ.shuffle(nbr(n, i).filter(j => free[j] && !vis[j]), r).sort((a, b) => deg(a) - deg(b));
          for (const j of c) if (go(j)) return true;
        }
        vis[i] = 0; path.pop(); return false;
      };
      if (go(starts[Math.floor(r() * starts.length)])) return path;
    }
    return null;
  }
  function gen(B, r) {
    const n = B.n, N = n * n;
    for (let t = 0; t < 120; t++) {
      const free = new Array(N).fill(true), obs = {};
      for (let k = 0; k < B.obs; k++) { let i, g = 0; do { i = Math.floor(r() * N); } while (!free[i] && ++g < 60); free[i] = false; obs[i] = r() < .5 ? 'pud' : 'cart'; }
      const path = hamPath(n, free, r); if (path) return { n, free, obs, path };
    }
    return gen({ n, obs: 0 }, r);
  }
  // 첫 연습 판 (4×4)
  const TUT = { n: 4, free: new Array(16).fill(true), obs: {}, path: [12, 8, 4, 0, 1, 5, 9, 13, 14, 10, 6, 2, 3, 7, 11, 15] };

  // ---------- 🗺️ 스테이지 ----------
  //   stages.js 한 줄 → 판 ('.' 길 · 'p' 물웅덩이 · 'c' 정비 카트 · 'x' 잔디=판 밖, 정답 길은 출발 칸 + U D L R)
  const OBS = { p: 'pud', c: 'cart', x: 'out' };
  function stageBoard(si) {
    const s = STG[si], n = s.n, free = [], obs = {};
    for (let i = 0; i < n * n; i++) { const ch = s.m[i]; free.push(ch === '.'); if (ch !== '.') obs[i] = OBS[ch]; }
    const path = [s.s]; let c = s.s;
    for (const d of s.d) { c += d === 'R' ? 1 : d === 'L' ? -1 : d === 'D' ? n : -n; path.push(c); }
    return { n, free, obs, path };
  }
  // 목표 시간(초): 칸 수 + 헤매기 쉬운 정도로, 넉넉하게 5초 단위
  const parOf = si => { const s = STG[si], cells = s.m.split('').filter(c => c === '.').length; return Math.round((15 + cells * 1.5 + 12 * Math.log2(1 + s.w)) / 5) * 5; };
  const stars = () => { const a = PZ.get('st', []); return Array.isArray(a) ? a : []; };
  const starSum = a => a.reduce((t, v) => t + (v | 0), 0);
  const cleared = a => a.filter(v => v > 0).length;
  // 앞의 3판 가운데 하나라도 깼으면 열림 (한 판에 막혀도 계속 갈 수 있게)
  const unlocked = (si, a) => si < OPEN_AHEAD || [1, 2, 3].some(k => (a[si - k] | 0) > 0);
  const chOf = si => CH[STG[si].c] || { name: '', icon: '' };
  const chRange = c => { const r = []; STG.forEach((s, i) => { if (s.c === c) r.push(i); }); return r; };

  // ---------- 화면 틀 ----------
  function build() {
    const L = document.createElement('div'); L.className = 'pz-layer'; L.id = 'game';
    L.innerHTML = `<div class="pz-top"><button class="pz-ib" data-a="pause" aria-label="멈춤">‖</button><div class="tt"><small>BASE RUNNING PUZZLE</small><b>주루 한붓그리기</b></div>
        <div class="pz-chip"><small>칸</small><b id="cCnt">0/25</b></div><div class="pz-chip"><small>시간</small><b id="cTime">0:00</b></div></div>
      <div class="bp-strip" id="strip"></div>
      <div class="pb" id="pb"></div>
      <div class="goal pz-glass" id="goal"></div>
      <div class="acts"><button class="pz-btn ghost" id="bUndo">↶ 뒤로</button><button class="pz-btn ghost" id="bClr">↺ 처음부터</button><button class="pz-btn gold hint" id="bHint">💡 힌트<small>+10초</small></button></div>
      <div class="tip" id="tip">⚾ 타석을 누른 채로 끌어서 길을 그려요.<br>길 위의 칸을 누르면 거기까지 되돌아가요.</div>`;
    ST.insertBefore(L, $('.pz-fx'));
    const pb = $('#pb');
    pb.addEventListener('pointerdown', e => {
      if (!live()) return; const b = S.b, i = cellAt(e, .75); if (i < 0) return;
      try { pb.setPointerCapture(e.pointerId); } catch (er) {}
      if (!b.path.length) { if (i === b.cps[0].cell) { b.path = [i]; b.drag = true; PZ.sfx.pick(); PZ.vib(8); draw(); prog(); emit('draw'); } else bump(i, '⚾ 타석에서 출발해요'); return; }
      const k = b.path.indexOf(i);
      if (k >= 0) { if (k < b.path.length - 1) { b.path.length = k + 1; PZ.sfx.undo(); draw(); prog(); } b.drag = true; draw(); return; }
      if (adj(i, b.path[b.path.length - 1])) { b.drag = true; step(i); return; }
      bump(i, '길 끝에서 이어 그려요');
    });
    pb.addEventListener('pointermove', e => { if (!live() || !S.b.drag) return; const i = cellAt(e, .46); if (i >= 0) stepTo(i); });
    const up = () => { if (S && S.b && S.b.drag) { S.b.drag = false; draw(); } };
    pb.addEventListener('pointerup', up); pb.addEventListener('pointercancel', up);
    $('#bUndo').onclick = () => { if (!live() || !S.b.path.length) return; S.b.path.pop(); PZ.sfx.undo(); draw(); prog(); };
    $('#bClr').onclick = () => { if (!live() || !S.b.path.length) return; S.b.path = []; PZ.sfx.undo(); draw(); prog(); };
    $('#bHint').onclick = hint;
  }
  const game = () => $('#game');
  const live = () => S && S.b && !S.b.done && !S.over && !S.lock && !S.pauseAt;
  const adj = (a, b) => { const n = S.b.n; return Math.abs(a - b) === n || (Math.abs(a - b) === 1 && ((a / n) | 0) === ((b / n) | 0)); };
  const ctr = i => { const b = S.b; return [6 + (i % b.n) * b.cs + b.cs / 2, 6 + ((i / b.n) | 0) * b.cs + b.cs / 2]; };
  const stageXY = i => { const [x, y] = ctr(i); return [(360 - S.b.W) / 2 + x, TOP + y]; };
  const cellEl = i => $(`#pb .c[data-i="${i}"]`);
  function cellAt(e, rad) { const b = S.b, p = PZ.local(e, $('#pb')), x = (p.x - 6) / b.cs, y = (p.y - 6) / b.cs, cx = Math.floor(x), cy = Math.floor(y); if (cx < 0 || cy < 0 || cx >= b.n || cy >= b.n) return -1; if (Math.hypot(x - cx - .5, y - cy - .5) > rad) return -1; return cy * b.n + cx; }
  const nextCp = () => S.b.cps.find(c => !S.b.path.includes(c.cell));

  // ---------- 새 경기 · 새 판 ----------
  // mode: 'solo' | 'race'(친구랑 대결)
  function newGame(mode, seed) {
    if (!game()) build();
    rnd = PZ.mkRnd(seed || PZ.seed());
    S = { mode, boards: BOARDS.map(B => gen(B, rnd)), bi: 0, t0: PZ.now(), pen: 0, hints: 0, over: false, lock: false, ghosts: {}, gEl: {} };
    game().classList.toggle('net', mode === 'race'); hintLab('+10초');
    PZ.awake(true); board(0);
    PZ.banner('1판', '5×5 · 모든 칸을 한 번씩!', 1000);
  }
  const hintLab = t => { const s = $('#bHint small'); if (s) s.textContent = t; };
  // 🗺️ 스테이지 한 판
  function newStage(si) {
    closeSel(); PZ.close();
    if (!game()) build(); game().classList.remove('net'); hintLab('별 −1');
    const g = stageBoard(si), C = chOf(si);
    S = { mode: 'stage', si, par: parOf(si), boards: [g], bi: 0, t0: PZ.now(), pen: 0, hints: 0, over: false, lock: false, ghosts: {}, gEl: {} };
    PZ.awake(true); board(0, g);
    PZ.banner(`스테이지 ${si + 1}`, `${C.icon} ${C.name} · ${g.n}×${g.n}`, 1100);
  }
  function board(bi, g) {
    S.bi = bi; g = g || S.boards[bi];
    const n = g.n, L = g.path.length, cs = Math.floor(324 / n), W = cs * n + 12;
    const ks = [0, Math.round(L * .25), Math.round(L * .5), Math.round(L * .75), L - 1];
    const b = S.b = { n, cs, W, free: g.free, obs: g.obs, sol: g.path, total: L, cps: ks.map((k, j) => ({ cell: g.path[k], j, lab: LAB[j] })), cpAt: {}, path: [], drag: false, done: false, dir: 1 };
    b.cps.forEach(c => { b.cpAt[c.cell] = c; });
    S.gEl = {};
    const pb = $('#pb'); pb.style.width = pb.style.height = W + 'px'; pb.style.left = (360 - W) / 2 + 'px';
    let h = '';
    for (let i = 0; i < n * n; i++) {
      const x = i % n, y = (i / n) | 0, c = b.cpAt[i], o = g.obs[i];
      if (o === 'out') continue;   // 잔디(판 밖): 칸을 안 그림 → 바탕 잔디가 보임
      const cls = 'c' + (c ? ' cp' + (c.j === 0 ? ' st' : c.j === 4 ? ' home' : '') : '') + (o ? ' obs ' + o : '');
      const inner = !c ? (o === 'cart' ? '<i></i>' : '')
        : c.j === 0 ? '<span class="lab">출발</span>'
        : `<span class="bs" style="background-image:url(${A}${c.j === 4 ? 'plate' : 'base'}.webp)"></span><span class="lab">${c.j === 4 ? '홈' : c.j}</span>`;
      h += `<div class="${cls}" data-i="${i}" style="left:${6 + x * cs + 2}px;top:${6 + y * cs + 2}px;width:${cs - 4}px;height:${cs - 4}px;background-position:${-(x * 37 + y * 11) % 150}px ${-(y * 53 + x * 7) % 150}px;animation-delay:${(x + y) * 24}ms">${inner}</div>`;
    }
    h += `<svg width="${W}" height="${W}"><polyline class="gl" stroke-width="${Math.round(cs * .46)}" points=""/><polyline class="ln" stroke-width="${Math.round(cs * .2)}" points=""/><polyline class="an" stroke-width="${Math.max(3, Math.round(cs * .09))}" points=""/></svg>`;
    h += `<div class="run idle" style="width:${Math.round(cs * 1.08)}px;height:${Math.round(cs * 1.3)}px"><span class="sw">💦</span></div>`;
    pb.innerHTML = h; pb.classList.remove('enter'); void pb.offsetWidth; pb.classList.add('enter');
    setTimeout(() => pb.classList.remove('enter'), 1000);
    strip(); draw(); ghosts(); prog(true);
  }
  function strip() {
    const el = $('#strip'); if (!el || !S) return;
    if (S.mode === 'stage') {
      el.innerHTML = `<div class="now sg"><b>${S.si + 1}</b>스테이지</div><div class="${S.tLost ? 'lost' : ''}">★ <b>${PZ.clock(S.par * 1000)}</b> 안에</div><div class="${S.hints ? 'lost' : ''}">★ 힌트 없이</div>`;
      return;
    }
    el.innerHTML = S.tut ? '<div class="now"><b>연습</b> 4×4</div>' : BOARDS.map((B, i) => `<div class="${i < S.bi ? 'ok' : i === S.bi ? 'now' : ''}"><b>${i < S.bi ? '✔' : i + 1 + '판'}</b>${B.n}×${B.n}</div>`).join('');
  }
  function draw() {
    if (!S || !S.b) return;
    const b = S.b, P = b.path, inP = new Set(P), nx = nextCp();
    const pts = P.map(i => ctr(i).join(',')).join(' ');
    ST.querySelectorAll('#pb polyline').forEach(l => l.setAttribute('points', pts));
    ST.querySelectorAll('#pb .c').forEach(c => { const i = +c.dataset.i; c.classList.toggle('on', inP.has(i)); c.classList.toggle('nx', !!nx && nx.cell === i && !b.done && P.length > 0); });
    const head = P.length ? P[P.length - 1] : b.cps[0].cell, [x, y] = ctr(head), r = $('#pb .run');
    r.style.left = x + 'px'; r.style.top = y + 'px'; r.classList.toggle('l', b.dir < 0); r.classList.toggle('idle', !b.drag && !b.done);
    let split = false;
    if (P.length && !b.done) { const vis = new Uint8Array(b.n * b.n); P.forEach(i => { vis[i] = 1; }); split = !viable(b.n, b.free, vis, head, b.cps[4].cell); }
    r.classList.toggle('stuck', split);
    $('#cCnt').textContent = `${P.length}/${b.total}`;
    const g = $('#goal'); g.classList.toggle('warn', split);
    const left = b.total - P.length;
    g.innerHTML = b.done || !nx ? `<i style="background-image:url(${A}plate.webp)"></i><b>홈인!</b>`
      : split ? '<i style="background-image:url(../pzkit/assets/bk-think.webp)"></i>길이 막혔어요! <b>↶ 되돌아가요</b>'
      : !P.length ? `<i style="background-image:url(${A}ball.webp)"></i><b>⚾ 타석</b>에서 출발!`
      : nx.j === 4 ? `<i style="background-image:url(${A}plate.webp)"></i>${left > 1 ? `빈칸 <b>${left - 1}</b>개 지나 ` : ''}<b>홈</b>으로!`
      : `<i style="background-image:url(${A}base.webp)"></i>다음 목표 <b>${nx.lab}</b><span style="color:var(--sub);font-size:14px">· 남은 칸 ${left}</span>`;
    $('#bUndo').disabled = $('#bClr').disabled = !P.length || b.done;
    $('#bHint').disabled = b.done || S.over;
  }

  // ---------- 길 그리기 ----------
  function bump(i, msg) { PZ.toast(msg, 1000, true); PZ.sfx.bad(); PZ.vib(30); const c = cellEl(i); if (c) { c.classList.remove('bad'); void c.offsetWidth; c.classList.add('bad'); } }
  function stepTo(i) {
    const b = S.b, P = b.path, last = P[P.length - 1]; if (i === last) return;
    const k = P.indexOf(i);
    if (k >= 0) { if (k >= P.length - 4) { P.length = k + 1; PZ.sfx.undo(); draw(); prog(); } return; }
    if (adj(i, last)) { step(i); return; }
    // 빨리 끌어서 칸을 건너뛰었으면 (같은 줄 3칸까지) 사이 칸을 차례로 밟음
    const n = b.n, lx = last % n, ly = (last / n) | 0, x = i % n, y = (i / n) | 0;
    if ((lx === x || ly === y) && Math.abs(lx - x) + Math.abs(ly - y) <= 3) {
      const d = Math.sign(x - lx) + Math.sign(y - ly) * n; let c = last;
      while (c !== i) { c += d; if (!step(c)) break; }
    }
  }
  function step(i) {
    const b = S.b, P = b.path, last = P[P.length - 1];
    if (i === last || !adj(i, last)) return false;
    if (P.length > 1 && i === P[P.length - 2]) { P.pop(); PZ.sfx.undo(); draw(); prog(); return true; }
    if (!b.free[i]) { bump(i, b.obs[i] === 'cart' ? '정비 카트가 막고 있어요' : b.obs[i] === 'out' ? '잔디밭은 못 들어가요' : '물웅덩이는 못 지나가요'); b.drag = false; return false; }
    if (P.includes(i)) return false;
    const c = b.cpAt[i];
    if (c) {
      const nx = nextCp();
      if (c !== nx) { bump(i, c.j === 0 ? '타석으로는 못 돌아가요' : `${nx.lab}부터 가야 해요`); b.drag = false; return false; }
      if (c.j === 4 && P.length + 1 < b.total) { bump(i, `빈칸 ${b.total - P.length - 1}개가 남았어요`); b.drag = false; return false; }
    }
    const n = b.n; if (i % n !== last % n) b.dir = i % n > last % n ? 1 : -1;
    P.push(i); clearHint();
    const [x, y] = stageXY(i);
    if (c) { PZ.sfx.ok(); PZ.vib(15); PZ.burst(x, y, b.cs * 2.2); PZ.fx.sparks(x, y, 16); if (c.j < 4) PZ.pop(x, y - b.cs * .6, c.lab + ' 터치!'); }
    else { PZ.sfx.step(P.length % 12); PZ.fx.dust(x, y + b.cs * .25, 4); }
    draw(); prog(); emit('step');
    if (P.length === b.total) homeIn();
    return true;
  }
  async function homeIn() {
    const s0 = S, b = S.b; b.done = true; b.drag = false; S.lock = true; clearHint();
    $('#pb .run').classList.add('slide'); draw();
    const [x, y] = stageXY(b.cps[4].cell);
    PZ.burst(x, y, 170); PZ.fx.sparks(x, y, 30); PZ.fx.confetti(50); PZ.sfx.win(); PZ.cheer(.35); PZ.vib([30, 40, 30]);
    if (S.tut) { emit('done'); return; }
    if (S.mode === 'stage') { S.over = true; S.tEnd = PZ.now() - S.t0; PZ.awake(false); await PZ.sleep(900); if (S === s0) stageClear(); return; }
    prog(true);
    PZ.banner('홈인!', S.bi < 2 ? `${S.bi + 1}판 성공! 다음은 ${BOARDS[S.bi + 1].n}×${BOARDS[S.bi + 1].n}` : '3판 모두 성공!', 1300);
    await PZ.sleep(1500); if (S !== s0 || S.over) return;
    if (S.bi < 2) { S.lock = false; board(S.bi + 1); const B = BOARDS[S.bi]; PZ.banner(`${S.bi + 1}판`, `${B.n}×${B.n}` + (B.obs ? ` · 물웅덩이 · 카트 ${B.obs}개 피하기` : ''), 1200); return; }
    finish();
  }
  function finish() {
    S.over = true; PZ.awake(false);
    const t = PZ.now() - S.t0 + S.pen;
    if (S.mode === 'race') { PZ.race.finish(Math.round(t), PZ.fmtT(t)); return; }
    const bonus = Math.max(0, Math.round((PAR - t / 1000) * 40)), score = 3000 + bonus, nb = PZ.best(score);
    PZ.modal(`<div class="hero" style="background-image:url(${A}bk-win.webp)"></div><h2>🏃 3판 모두 홈인!</h2><div class="big">${PZ.fmt(score)}점</div>
      <p>기록 <b style="font:20px var(--nf);color:var(--gold)">${PZ.fmtT(t)}</b>${S.hints ? ` <small style="color:var(--sub)">(힌트 ${S.hints}번 +${S.hints * 10}초)</small>` : ''}${nb ? '<br><b style="color:var(--gold)">🎉 최고 기록!</b>' : ''}</p>
      <p style="font-size:13.5px;color:var(--sub)">기본 3,000 + 빠른 보너스 ${PZ.fmt(bonus)} · 4분보다 1초 빠를 때마다 40점</p>
      <div class="row"><button class="pz-btn ghost" data-a="home">처음 화면</button><button class="pz-btn hot" data-a="again">한 판 더</button></div>`);
    PZ.rank.submit(score);
  }

  // ---------- 🗺️ 스테이지 성공 ----------
  function stageClear() {
    const si = S.si, t = S.tEnd, a = stars(), old = a[si] | 0;
    const okT = t <= S.par * 1000, okH = !S.hints, st = 1 + okT + okH;
    while (a.length <= si) a.push(0);
    a[si] = Math.max(old, st); PZ.set('st', a);
    const C = chOf(si), last = si === STG.length - 1, chEnd = !last && STG[si + 1].c !== STG[si].c;
    const nx = !last && unlocked(si + 1, a);
    const msg = last ? `🏆 <b>${STG.length}판</b> 모두 홈인! 진짜 주루왕!`
      : chEnd ? `🎉 <b>${C.name}</b> 끝! 다음은 <b>${CH[STG[si + 1].c].icon} ${CH[STG[si + 1].c].name}</b>`
      : st < 3 ? '별 3개에 다시 도전해 봐요!' : '완벽해요! 다음 스테이지로!';
    PZ.modal(`<div class="hero" style="background-image:url(${A}bk-win.webp)"></div><h2>스테이지 ${si + 1} 홈인!</h2>
      <div class="bp-stars">${[0, 1, 2].map(k => `<i class="${k < st ? 'on' : ''}" style="animation-delay:${.15 + k * .25}s">★</i>`).join('')}</div>
      <ul class="bp-conds"><li class="ok">✔ 홈인</li><li class="${okH ? 'ok' : ''}">${okH ? '✔' : '✕'} 힌트 없이${S.hints ? ` <small>(${S.hints}번 씀)</small>` : ''}</li><li class="${okT ? 'ok' : ''}">${okT ? '✔' : '✕'} ${PZ.clock(S.par * 1000)} 안에 <small>(${PZ.fmtT(t)})</small></li></ul>
      <p style="font-size:15px">${msg}${old && st > old ? '<br><b style="color:var(--gold)">별이 늘었어요!</b>' : ''}</p>
      <div class="row"><button class="pz-btn ghost" data-a="stList">목록</button><button class="pz-btn ghost" data-a="stRetry">↺ 다시</button>${nx ? '<button class="pz-btn hot" data-a="stNext">다음 ▶</button>' : ''}</div>`);
    for (let k = 0; k < st; k++) setTimeout(() => PZ.sfx.coin(), 150 + k * 250);
  }
  PZ.on('stList', () => { PZ.close(); select(S && S.si); });
  PZ.on('stRetry', () => { if (S && S.si != null) newStage(S.si); });
  PZ.on('stNext', () => { if (S && S.si != null && S.si + 1 < STG.length) newStage(S.si + 1); });

  // ---------- 🗺️ 스테이지 고르기 ----------
  const sel = () => $('#bpSel');
  function closeSel() { const el = sel(); if (el) el.remove(); }
  function select(focus) {
    const g = game(); if (g) g.remove(); S = null; PZ.close(); PZ.coachOff(); PZ.awake(false); PZ.hideTitle(); closeSel();
    const a = stars(), tot = starSum(a);
    // 처음 열 판: 열린 판 가운데 아직 안 깬 첫 판
    let cur = STG.findIndex((s, i) => !(a[i] > 0) && unlocked(i, a)); if (cur < 0) cur = STG.length - 1;
    const L = document.createElement('div'); L.className = 'pz-layer bp-sel'; L.id = 'bpSel';
    L.innerHTML = `<div class="pz-top"><button class="pz-ib" data-a="selBack" aria-label="처음 화면">‹</button><div class="tt"><small>STAGE SELECT</small><b>스테이지 고르기</b></div>
        <div class="pz-chip"><small>깬 판</small><b>${cleared(a)}/${STG.length}</b></div><div class="pz-chip"><small>별</small><b>★${tot}</b></div></div>
      <div class="sc">${CH.map((C, c) => {
        const r = chRange(c), got = r.reduce((t, i) => t + (a[i] | 0), 0), open = unlocked(r[0], a), n0 = STG[r[0]].n, n1 = STG[r[r.length - 1]].n;
        return `<div class="ch pz-glass${open ? '' : ' lock'}"><div class="hd"><i>${C.icon}</i><div><b>${c + 1}. ${C.name}</b><small>${C.sub} · ${r[0] + 1}~${r[r.length - 1] + 1}</small></div><span>★ ${got}<small>/${r.length * 3}</small></span></div>
          <div class="g">${r.map(i => { const v = a[i] | 0, op = unlocked(i, a);
            return `<button class="s${v ? ' clr' : ''}${!op ? ' lock' : ''}${i === cur ? ' cur' : ''}" data-a="selGo" data-i="${i}"><b>${op ? i + 1 : '🔒'}</b><i>${op ? [0, 1, 2].map(k => k < v ? '★' : '☆').join('') : ''}</i></button>`; }).join('')}</div></div>`;
      }).join('')}
      <p class="foot">앞의 3판 가운데 하나만 깨도 다음 판이 열려요. 별은 이 기기에만 저장돼요.</p></div>
      <div class="bot"><button class="pz-btn cy" data-a="selRush">⏱ 3판 기록 도전 <small>팀 순위</small></button></div>`;
    ST.insertBefore(L, $('.pz-fx'));
    const f = L.querySelector(`.s[data-i="${focus != null ? focus : cur}"]`), sc = L.querySelector('.sc');
    if (f) sc.scrollTop = Math.max(0, f.offsetTop - 150);
  }
  PZ.on('selBack', () => home());
  PZ.on('selGo', b => {
    const i = +b.dataset.i;
    if (!unlocked(i, stars())) { PZ.toast('앞의 판을 먼저 깨요', 1100, true); PZ.sfx.bad(); return; }
    newStage(i);
  });
  PZ.on('selRush', () => { closeSel(); newGame('solo'); });

  // ---------- 💡 힌트 ----------
  //   지금 길에서 끝까지 가는 길을 찾아 다음 3칸을 깜빡여 줌. 지금 길로는 안 되면 정답 길과 같은 데까지 되돌림
  function solve(b, P0, limit) {
    const n = b.n, vis = new Uint8Array(n * n), P = P0.slice(), home = b.cps[4].cell, order = b.cps.map(c => c.cell);
    P.forEach(i => { vis[i] = 1; });
    let nc = b.cps.findIndex(c => !vis[c.cell]), nodes = 0;
    const go = head => {
      if (++nodes > limit) throw 0;
      if (P.length === b.total) return true;
      for (const j of nbr(n, head)) {
        if (!b.free[j] || vis[j]) continue;
        const ci = order.indexOf(j);
        if (ci >= 0 && ci !== nc) continue;
        if (j === home && P.length + 1 < b.total) continue;
        vis[j] = 1; P.push(j); const pn = nc; if (ci >= 0) nc++;
        if (viable(n, b.free, vis, j, home) && go(j)) return true;
        vis[j] = 0; P.pop(); nc = pn;
      }
      return false;
    };
    try { const h = P[P.length - 1]; return viable(n, b.free, vis, h, home) && go(h) ? P : null; } catch (e) { return null; }
  }
  let hintT = 0;
  function clearHint() { clearTimeout(hintT); ST.querySelectorAll('#pb .c.hint').forEach(c => { c.classList.remove('hint'); c.removeAttribute('data-h'); }); }
  function hint() {
    if (!live()) return;
    const b = S.b, P = b.path; let seq = null;
    if (S.mode === 'stage') { if (!S.hints) PZ.pop(318, 70, '★ −1', '#ff9db3'); S.hints++; strip(); }
    else if (!S.tut) { S.pen += HINT_MS; S.hints++; PZ.pop(318, 70, '+10초', '#ff9db3'); }
    if (!P.length) seq = b.sol.slice(0, 3);
    else { const r = solve(b, P, 120000); if (r) seq = r.slice(P.length, P.length + 3); }
    if (!seq) {
      let k = 0; while (k < P.length && P[k] === b.sol[k]) k++;
      b.path = b.sol.slice(0, Math.max(1, k)); PZ.toast('이 길로는 홈인 못 해요! 되돌렸어요', 1500, true); PZ.sfx.undo();
      seq = b.sol.slice(b.path.length, b.path.length + 3); draw(); prog();
    } else PZ.sfx.coin();
    clearHint(); seq.forEach((i, k) => { const c = cellEl(i); if (c) { c.classList.add('hint'); c.dataset.h = k + 1; } });
    hintT = setTimeout(clearHint, 3200);
    emit('hint');
  }

  // ---------- 🤝 친구랑 대결: 고스트 레이스 ----------
  function prog(force) {
    if (!S || S.mode !== 'race' || !S.b || S.tut) return;
    const b = S.b, P = b.path, f = b.done ? 1 : P.length / b.total;
    PZ.race.prog((S.bi + f) / 3, `${S.bi + 1}판 ${Math.round(f * 100)}%`, { b: S.bi, c: P.length ? P[P.length - 1] : -1 }, force);
  }
  function ghosts() {
    const pb = $('#pb'), ses = PZ.net.ses; if (!pb || !S || !S.b || !ses) return;
    const seen = {};
    ses.players.forEach((p, k) => {
      if (p.me) return; const g = S.ghosts[p.id], ok = !p.left && g && g.b === S.bi && g.c >= 0 && g.c < S.b.n * S.b.n;
      let el = S.gEl[p.id];
      if (!ok) { if (el) el.style.display = 'none'; return; }
      if (!el || !el.isConnected) { el = S.gEl[p.id] = document.createElement('div'); el.className = 'gh'; el.style.setProperty('--gc', GH_COL[k % GH_COL.length]); el.style.width = Math.round(S.b.cs * .9) + 'px'; el.style.height = Math.round(S.b.cs * 1.08) + 'px'; el.innerHTML = `<i></i><b>${PZ.esc(String(p.name || '?').slice(0, 3))}</b>`; pb.append(el); }
      const [x, y] = ctr(g.c); el.style.display = ''; el.style.left = x + 'px'; el.style.top = y + 'px'; seen[p.id] = 1;
    });
  }
  function netOpen(code) {
    PZ.net.open({ title: '주루 레이스', min: 2, max: 6,
      rules: '모두 <b>같은 3판</b>을 동시에 풀어요. 친구 부캉이의 <b>그림자</b>가 내 판 위를 달려요! 3판을 먼저 홈인하면 1등 (💡 힌트는 +10초).',
      setup: () => ({ seed: (Math.random() * 4294967295) >>> 0 }),
      onStart: ses => { newGame('race', ses.setup.seed); PZ.race.start(ses, (k, id, m) => { if (k === 'p' && S && m && m.x) { S.ghosts[id] = { b: +m.x.b, c: +m.x.c }; ghosts(); } }); prog(true); },
      onLobby: () => { S = null; },
      onExit: () => { S = null; home(); } }, code);
  }

  // ---------- 첫 연습 (처음 한 번) ----------
  //   [D38-01] 고침: 설명(「다음」)을 누르기 전에 미리 그리거나 홈까지 먼저 가 버리면 다음으로 안 넘어가던 것
  //   → 「무슨 일이 일어날 때까지」가 아니라 「판이 그 상태가 될 때까지」 기다림 (이미 지났으면 바로 넘어감)
  let wake = []; const emit = () => { const w = wake; wake = []; w.forEach(f => f()); };
  const until = (s0, ok) => new Promise(res => { const chk = () => { if (S !== s0 || ok()) res(); else wake.push(chk); }; chk(); });
  async function tutorial() {
    closeSel(); if (!game()) build(); game().classList.remove('net'); hintLab('+10초');
    S = { mode: 'solo', boards: [], bi: 0, t0: PZ.now(), pen: 0, hints: 0, over: false, lock: false, tut: true, ghosts: {}, gEl: {} };
    board(0, TUT); const s0 = S, b = S.b;
    const drawn = () => b.path.length > 0, at1 = () => b.path.includes(b.cps[1].cell), done = () => b.done;
    // 설명 두 개: 「다음」을 누르거나, 그 사이 먼저 그리기 시작하면 넘어감
    for (const t of ['부캉이가 <b>⚾ 타석</b>에서 출발해 <b>1루 → 2루 → 3루 → 홈</b> 차례로 달려요.', '규칙은 하나! <b>모든 칸을 딱 한 번씩</b> 밟아야 홈인할 수 있어요.']) {
      if (drawn()) break;
      await Promise.race([PZ.coach(t, { el: $('#pb'), y: 448 }), until(s0, drawn)]); if (S !== s0) return;
    }
    if (!drawn()) { PZ.coach('<b>타석</b>을 누른 채로 손가락을 <b>쭉 끌어서</b> 길을 그려요.', { el: cellEl(TUT.path[0]), y: 448, next: null, pad: 4 }); await until(s0, drawn); if (S !== s0) return; }
    if (!at1() && !done()) { PZ.coach('좋아요! 그대로 이어서 <b>1루</b>까지 가 봐요. 손을 떼도 길 끝에서 다시 이어 그릴 수 있어요.', { el: $('#pb'), y: 448, next: null }); await until(s0, at1); if (S !== s0) return; }
    if (!done()) { PZ.coach('1루 터치! 이제 <b>빈칸을 모두 밟으며</b> 2루 → 3루 → 홈까지! 막히면 <b>💡 힌트</b> (연습은 공짜)', { el: $('#pb'), y: 448, next: null }); await until(s0, done); if (S !== s0) return; }
    PZ.coachOff(); await PZ.sleep(600); if (S !== s0) return;
    await PZ.coach(`홈인! 이제 <b>스테이지 ${STG.length}판</b>에 도전해요. 쉬운 판부터 차근차근! 힌트 없이 · 목표 시간 안에 깨면 <b>★ 3개</b>!`, { y: 300, next: '스테이지로 ▶' });
    if (S !== s0) return;
    PZ.coachOff(); PZ.set('tut', 1); select(0);
  }

  // ---------- 처음 화면 · 멈춤 ----------
  const HOW = ['⚾ <b>타석</b>에서 출발해 <b>1루 → 2루 → 3루 → 홈</b> 차례로 달려요.', '<b>모든 칸을 딱 한 번씩</b> 밟아야 홈인! 물웅덩이 · 정비 카트 칸은 못 지나가요.', '타석을 누른 채로 <b>끌어서</b> 길을 그려요. 길 위의 칸을 누르면 거기까지 되돌아가요.', `🗺️ <b>스테이지 ${STG.length}판</b>: 쉬운 판부터 차례로! 힌트 없이 · 목표 시간 안에 깨면 <b>★ 3개</b>.`, '⏱ <b>3판 기록 도전</b>(5×5 → 6×6 → 7×7)은 빨리 끝낼수록 점수가 커지고 팀 순위에 올라가요. 💡 힌트는 +10초.', '🤝 <b>친구랑 대결</b>: 같은 판을 동시에! 친구 그림자를 보며 먼저 홈인하기.'];
  function home() {
    const g = game(); if (g) g.remove(); closeSel(); S = null; PZ.close(); PZ.coachOff(); PZ.awake(false); PZ.race.bar();
    const b = PZ.get('best', 0), a = stars();
    PZ.title({ key: 'assets/key.webp', en: 'BASE RUNNING PUZZLE', ko: '주루 한붓그리기', dayBg: true,
      desc: '부캉이가 <b>모든 칸을 한 번씩</b> 밟으며<br>1루 → 2루 → 3루 → 홈까지 달려요!', best: cleared(a) || b ? [cleared(a) ? `스테이지 <b>${cleared(a)}</b>/${STG.length} · <b>★${starSum(a)}</b>` : '', b ? `기록 도전 <b>${PZ.fmt(b)}</b>점` : ''].filter(Boolean).join(' · ') : '',
      onSolo: () => PZ.get('tut', 0) ? select() : tutorial(), onVs: () => netOpen(''), onHow: () => PZ.how(HOW, () => { PZ.hideTitle(); tutorial(); }) });
    const sb = $('.pz-title [data-a="solo"]'); if (sb) sb.textContent = '▶ 스테이지 도전';
  }
  PZ.on('again', () => { PZ.close(); newGame('solo'); });
  PZ.on('home', home);
  PZ.on('pause', () => {
    if (!S) return; const net = PZ.net.on();
    if (!net && !S.over && !S.pauseAt) { S.pauseAt = PZ.now(); $('#pb').style.visibility = 'hidden'; }
    const stg = S.mode === 'stage';
    PZ.modal(`<h2>잠깐 멈춤</h2><p>${net ? '대결 중이에요. 나가면 대결이 끝나요.' : '시계도 같이 멈췄어요.'}</p><div class="row"><button class="pz-btn ghost" data-a="${net ? 'netLeave' : stg ? 'stList' : 'home'}">${net ? '대결 나가기' : stg ? '스테이지 목록' : '처음 화면'}</button><button class="pz-btn hot" data-a="resume">계속하기</button></div>`);
  });
  PZ.on('resume', () => { PZ.close(); if (S && S.pauseAt) { S.t0 += PZ.now() - S.pauseAt; S.pauseAt = 0; $('#pb').style.visibility = ''; } });
  function onBack() { if (PZ.isOpen()) { if (S && S.pauseAt) PZ.ACT.resume(); else PZ.close(); return true; } if (S && !S.over && !S.tut) { PZ.ACT.pause(); return true; } if (S && S.mode === 'stage') { select(S.si); return true; } if (!PZ.titleOn) { home(); return true; } return false; }

  setInterval(() => {
    if (!(S && S.b && !S.over && !S.pauseAt && !S.tut && game())) return;
    const t = PZ.now() - S.t0 + S.pen; $('#cTime').textContent = PZ.clock(t);
    if (S.mode === 'stage' && !S.tLost && t > S.par * 1000) { S.tLost = true; strip(); }
  }, 200);

  // ---------- 시작 ----------
  const room = window.DYNet && DYNet.roomFromUrl();
  const st0 = +PZ.QS.get('st') | 0;
  if (st0 >= 1 && st0 <= STG.length) { PZ.hideTitle(); newStage(st0 - 1); }
  else if (PZ.demo === 'sel') select();
  else if (PZ.demo) { PZ.hideTitle(); newGame('solo', 20251207); board(1); S.b.path = S.b.sol.slice(0, Math.round(S.b.total * .55)); S.b.dir = 1; draw(); }
  else { home(); if (room) setTimeout(() => netOpen(room), 300); }
  window.__bp = { get S() { return S; }, newGame, board, step, solve, gen, hint, viable, STG, CH, newStage, select, stageBoard, parOf };
})();
