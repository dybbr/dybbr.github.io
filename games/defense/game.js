// [D39-03] 수비 판단왕 (games/defense/game.js)
//   공을 잡은 부캉이가 어디로 던질지 베이스를 톡! 아웃 수 · 주자 · 타구(땅볼 · 뜬공 · 직선타 · 안타)를 보고 5초 안에 골라요.
//   한 판 9문제 = 기본 3 · 포스와 더블 플레이 3 · 뜬공 · 직선타 · 안타 3 (상황 31개에서 뽑음). 문제마다 설명이 붙어요.
//   점수(팀 순위) = 최고 300 · 좋아요 200 · 괜찮아요 100 + 빨리 고른 만큼 최대 100. 연속 최고 판단이면 +50씩 (최대 +200)
//   🤝 친구랑 대결: 모두 같은 9문제(같은 씨앗), 점수 순. 시험용 주소(?seed ?demo)는 팀 순위 제외 (rank.js)
(function () {
  'use strict';
  const BS = { 0: [180, 524], 1: [290, 414], 2: [180, 304], 3: [70, 414], 4: [180, 524] };
  const BN = { 1: '1루', 2: '2루', 3: '3루', 4: '홈' };
  const RO = b => BN[b] + (b === 4 ? '으로' : '로');
  const POS = { p: [180, 424, '투수'], c: [180, 578, '포수'], '1b': [272, 366, '1루수'], '2b': [230, 320, '2루수'], ss: [130, 320, '유격수'], '3b': [88, 366, '3루수'], lf: [72, 232, '좌익수'], cf: [180, 190, '중견수'], rf: [288, 232, '우익수'] };
  const SHORT = { p: '투', c: '포', '1b': '1', '2b': '2', ss: '유', '3b': '3', lf: '좌', cf: '중', rf: '우' };
  const KN = { g: '땅볼!', f: '뜬공 잡았다!', l: '직선타 잡았다!', h: '앞 안타!' };
  const GR = { best: { t: '최고예요!', c: '#3fe07a', p: 300, e: '🌟' }, good: { t: '좋아요!', c: '#9be15d', p: 200, e: '👍' }, ok: { t: '괜찮아요', c: '#ffd23f', p: 100, e: '🙂' }, meh: { t: '아쉬워요', c: '#ff9a3c', p: 0, e: '😮' }, bad: { t: '거기가 아니에요', c: '#ff3b6b', p: 0, e: '😵' }, late: { t: '늦었어요!', c: '#ff3b6b', p: 0, e: '⏰' } };
  const ASK_MS = 5000, N_Q = 9;
  // 상황 (lv 1 기본 · 2 포스와 더블 플레이 · 3 뜬공 · 직선타 · 안타)
  //   o 아웃, r [1루, 2루, 3루] 주자, k g 땅볼 · f 뜬공 · l 직선타 · h 외야 안타, to 공 잡은 수비수, ans { 베이스: 등급 }
  //   주자 움직임: bat 타자 목표(1.4 = 1루 돌아 2루 쪽), mv { 처음 베이스: 목표 }, tag [태그업하는 주자 베이스]
  const SIT = [
    { lv: 1, o: 0, r: [0, 0, 0], k: 'g', to: 'ss', ans: { 1: 'best' }, why: '주자가 없으면 <b>타자만 잡으면 돼요.</b> 1루로 던져서 아웃!' },
    { lv: 1, o: 1, r: [0, 0, 0], k: 'g', to: '3b', ans: { 1: 'best' }, why: '3루수 땅볼도 주자가 없으면 <b>1루!</b> 멀어도 1루로 정확하게 던져요.' },
    { lv: 1, o: 0, r: [0, 0, 0], k: 'g', to: '2b', ans: { 1: 'best' }, why: '2루수는 1루가 가까워요. 주자가 없으니 침착하게 <b>1루로!</b>' },
    { lv: 1, o: 2, r: [0, 0, 0], k: 'g', to: 'p', ans: { 1: 'best' }, why: '투수 앞 땅볼도 주자가 없으면 <b>1루!</b> 1루로 던지면 3아웃, 이닝 끝!' },
    { lv: 1, o: 0, r: [0, 0, 0], k: 'h', to: 'lf', bat: 1.4, ans: { 2: 'best', 1: 'meh' }, why: '외야 안타면 타자는 <b>2루까지</b> 노려요. 한 베이스 앞(2루)으로 던져 막아요! 1루로 던지면 타자가 2루로 가요.' },
    { lv: 1, o: 1, r: [0, 0, 0], k: 'h', to: 'rf', bat: 1.4, ans: { 2: 'best', 1: 'meh' }, why: '우익수 앞 안타! 타자가 1루를 돌아 2루를 노려요. <b>2루로</b> 던져서 1루에 묶어 둬요.' },
    { lv: 1, o: 2, r: [1, 0, 0], k: 'g', to: 'ss', ans: { 2: 'best', 1: 'good' }, why: '2아웃이면 <b>어디서든 아웃 하나면 이닝 끝!</b> 유격수에게는 2루가 가까워서 더 안전해요.' },
    { lv: 1, o: 0, r: [1, 0, 0], k: 'g', to: 'ss', ans: { 2: 'best', 1: 'ok' }, why: '1루 주자는 타자에게 밀려 <b>2루로 꼭 가야 해요(포스)</b>. 2루를 먼저 밟으면 아웃, 1루까지 던지면 <b>더블 플레이!</b>' },
    { lv: 2, o: 1, r: [1, 0, 0], k: 'g', to: '2b', ans: { 2: 'best', 1: 'ok' }, why: '2루에서 1루 주자를 잡고 1루까지 던지면 <b>더블 플레이로 이닝 끝!</b> 1루만 잡으면 아웃은 하나예요.' },
    { lv: 2, o: 0, r: [1, 0, 0], k: 'g', to: 'p', ans: { 2: 'best', 1: 'ok' }, why: '투수 앞 땅볼, 주자 1루면 <b>2루 먼저!</b> 유격수가 받아 1루로 던지면 더블 플레이.' },
    { lv: 2, o: 0, r: [1, 0, 0], k: 'g', to: '1b', ans: { 2: 'best', 1: 'good' }, why: '1루수 땅볼, 주자 1루! <b>2루로 던져 앞 주자</b>를 잡고 다시 1루에서 받으면 더블 플레이. 1루만 밟으면 아웃 하나.' },
    { lv: 2, o: 0, r: [1, 1, 0], k: 'g', to: '3b', ans: { 3: 'best', 2: 'good', 1: 'ok' }, why: '주자 1 · 2루면 2루 주자도 밀려서 3루로 가야 해요. 3루수는 <b>3루 베이스만 밟아도 아웃!</b> 가장 앞 주자를 잡아요.' },
    { lv: 2, o: 1, r: [1, 1, 0], k: 'g', to: 'ss', ans: { 2: 'best', 3: 'good', 1: 'ok' }, why: '유격수에게는 2루가 가장 가까워요. <b>2루 → 1루 더블 플레이</b>로 이닝 끝! 3루도 포스라 아웃이 돼요.' },
    { lv: 2, o: 2, r: [1, 1, 0], k: 'g', to: '2b', ans: { 2: 'best', 1: 'best', 3: 'ok' }, why: '2아웃이면 <b>아웃 하나면 끝!</b> 2루수에게는 2루나 1루가 가깝고 안전해요. 3루는 멀어서 위험해요.' },
    { lv: 2, o: 0, r: [1, 1, 1], k: 'g', to: 'p', ans: { 4: 'best', 1: 'ok', 2: 'ok', 3: 'ok' }, why: '만루면 모든 주자가 밀려요. <b>홈에서 포스 아웃</b>하면 점수를 막아요! 포수가 1루로 던지면 더블 플레이.' },
    { lv: 2, o: 1, r: [1, 1, 1], k: 'g', to: '3b', ans: { 4: 'best', 3: 'good', 2: 'ok', 1: 'ok' }, why: '1아웃 만루! <b>홈에서 포스 아웃</b>하면 점수를 막아요. 3루를 밟고 1루로 던지는 더블 플레이도 좋아요.' },
    { lv: 2, o: 2, r: [1, 1, 1], k: 'g', to: '3b', ans: { 3: 'best', 4: 'good', 2: 'good', 1: 'good' }, why: '2아웃 만루! 아웃 하나면 끝이니 <b>가장 가까운 3루 베이스</b>를 밟으면 바로 이닝 끝!' },
    { lv: 2, o: 0, r: [0, 1, 0], k: 'g', to: 'ss', ans: { 1: 'best', 3: 'meh' }, why: '1루가 비어 있으면 2루 주자는 <b>밀리지 않아요</b>. 3루로 던지면 몸에 태그해야 해서 어려워요. 확실한 <b>1루 아웃!</b>' },
    { lv: 2, o: 2, r: [0, 1, 0], k: 'g', to: '3b', ans: { 1: 'best', 3: 'meh' }, why: '2루 주자는 밀려 가지 않아서 3루에서는 <b>태그</b>해야 해요. 1루로 던지면 <b>3아웃, 이닝 끝!</b>' },
    { lv: 3, o: 1, r: [0, 0, 1], k: 'f', to: 'cf', tag: [3], ans: { 4: 'best', 3: 'meh' }, why: '뜬공이 잡히면 3루 주자는 베이스를 다시 밟고(<b>태그업</b>) 홈으로 뛸 수 있어요. <b>홈으로 던져</b> 막아요!' },
    { lv: 3, o: 1, r: [1, 0, 1], k: 'f', to: 'lf', tag: [3], ans: { 4: 'best', 2: 'ok' }, why: '3루 주자가 <b>태그업</b>해서 홈으로! 점수를 막으려면 <b>홈으로</b> 던져요. 1루 주자는 그다음이에요.' },
    { lv: 3, o: 0, r: [0, 1, 0], k: 'f', to: 'rf', tag: [2], ans: { 3: 'best', 2: 'meh' }, why: '우익수 뜬공이 잡히면 2루 주자가 <b>태그업해서 3루로</b> 뛰어요. 우익수에게서 3루는 멀어 주자가 잘 노려요. <b>3루로</b> 던져 막아요!' },
    { lv: 3, o: 0, r: [1, 0, 0], k: 'f', to: 'cf', ans: { 2: 'best', 1: 'good' }, why: '뜬공을 잡으면 1루 주자는 1루로 돌아가요. <b>다음 베이스(2루)</b>로 던져 주자가 못 가게 막아요.' },
    { lv: 3, o: 0, r: [1, 0, 0], k: 'l', to: '2b', ans: { 1: 'best' }, why: '공이 땅에 닿기 전에 잡히면 주자는 <b>원래 베이스로 돌아가야 해요.</b> 주자가 돌아가기 전에 1루로 던지면 더블 플레이!' },
    { lv: 3, o: 0, r: [0, 1, 0], k: 'l', to: 'ss', ans: { 2: 'best' }, why: '직선타를 잡으면 2루 주자는 <b>2루로 돌아가야 해요.</b> 유격수는 2루가 바로 옆! 2루를 밟으면 더블 플레이.' },
    { lv: 3, o: 1, r: [0, 0, 1], k: 'l', to: '3b', ans: { 3: 'best' }, why: '3루 주자가 홈으로 뛰려다 직선타가 잡혔어요. <b>3루를 밟으면</b> 주자보다 먼저 → 더블 플레이로 이닝 끝!' },
    { lv: 3, o: 1, r: [1, 0, 0], k: 'h', to: 'rf', mv: { 1: 2.5 }, ans: { 3: 'best', 2: 'good' }, why: '1루 주자가 <b>3루까지</b> 뛰어요. 가장 앞 주자가 가는 3루로! 2루로 던지면 타자만 막아요.' },
    { lv: 3, o: 0, r: [0, 1, 0], k: 'h', to: 'cf', mv: { 2: 3.6 }, ans: { 4: 'best', 2: 'ok', 3: 'meh' }, why: '2루 주자가 안타 때 <b>홈까지</b> 노려요. 점수를 막으려면 <b>홈으로!</b>' },
    { lv: 3, o: 2, r: [0, 1, 0], k: 'h', to: 'lf', mv: { 2: 3.6 }, ans: { 4: 'best', 2: 'ok' }, why: '2아웃이면 주자는 <b>치자마자</b> 뛰어요. 2루 주자가 홈까지! <b>홈으로</b> 던져 점수를 막아요.' },
    { lv: 3, o: 1, r: [1, 1, 0], k: 'h', to: 'cf', mv: { 1: 2.5, 2: 3.6 }, ans: { 4: 'best', 3: 'good', 2: 'ok' }, why: '2루 주자는 홈까지, 1루 주자는 3루를 노려요. <b>가장 앞 주자</b>가 가는 홈으로!' },
    { lv: 3, o: 0, r: [1, 0, 1], k: 'g', to: 'ss', ans: { 2: 'best', 1: 'ok', 4: 'meh' }, why: '3루 주자는 밀리지 않아서 홈은 <b>태그 승부</b>라 어려워요. <b>2루 → 1루 더블 플레이</b>로 아웃 2개! (1점을 줘도 큰 이득)' }
  ];
  let S = null, raf = 0;

  PZ.boot({ id: 'defense', unit: '점', bg: {}, onBack });
  const ST = PZ.stage, $ = s => ST.querySelector(s), $$ = s => [...ST.querySelectorAll(s)];
  const mid = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const P = b => BS[b];
  // from(정수 베이스, 0 = 타석) → to(소수면 다음 베이스 쪽으로 그만큼)
  function route(from, to) { const pts = [P(from)]; let b = from; while (b + 1 <= to) { b++; pts.push(P(b)); } if (to > b) pts.push(mid(P(b), P(b + 1), to - b)); return pts; }
  function along(pts, d) { for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], L = Math.hypot(x1 - x0, y1 - y0); if (d <= L) return [x0 + (x1 - x0) * d / L, y0 + (y1 - y0) * d / L, x1 - x0, false]; d -= L; } const p = pts[pts.length - 1]; return [p[0], p[1], 0, true]; }

  // ---------- 구장 ----------
  function field() {
    const fair = 'M180 524 L-170 174 L530 174 Z';
    return `<svg class="fld" viewBox="0 0 360 640" aria-hidden="true"><defs>
      <pattern id="dGr" width="44" height="44" patternUnits="userSpaceOnUse" patternTransform="rotate(45 180 524)"><rect width="22" height="44" fill="#3d9a4b"/><rect x="22" width="22" height="44" fill="#46a957"/></pattern>
      <clipPath id="dFair"><path d="${fair}"/></clipPath><radialGradient id="dDirt" cx=".5" cy=".5" r=".5"><stop offset=".75" stop-color="#c98f5e"/><stop offset="1" stop-color="#b47a4a"/></radialGradient>
      <linearGradient id="dSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050a20"/><stop offset="1" stop-color="#14204e"/></linearGradient></defs>
      <rect width="360" height="640" fill="url(#dSky)"/><circle cx="180" cy="524" r="404" fill="url(#dGr)"/>
      <circle cx="180" cy="524" r="394" fill="none" stroke="#b98557" stroke-width="18" clip-path="url(#dFair)"/>
      <circle cx="180" cy="524" r="404" fill="none" stroke="#1d5a33" stroke-width="5"/>
      <circle cx="180" cy="430" r="152" fill="url(#dDirt)" clip-path="url(#dFair)"/>
      <path d="M180 502 L268 414 L180 326 L92 414 Z" fill="url(#dGr)"/>
      <circle cx="180" cy="424" r="15" fill="#c98f5e"/><rect x="174" y="422" width="12" height="3" fill="#fff"/>
      <circle cx="180" cy="526" r="30" fill="#c98f5e"/>
      <path d="M180 524 L-120 224 M180 524 L480 224" stroke="#fff" stroke-width="2.4" opacity=".9"/>
      <rect x="160" y="512" width="12" height="22" fill="none" stroke="#fff" stroke-width="1.5" opacity=".7"/><rect x="188" y="512" width="12" height="22" fill="none" stroke="#fff" stroke-width="1.5" opacity=".7"/>
      ${[1, 2, 3].map(b => `<rect x="${BS[b][0] - 7}" y="${BS[b][1] - 7}" width="14" height="14" fill="#fff" transform="rotate(45 ${BS[b][0]} ${BS[b][1]})" stroke="#9aa" stroke-width="1"/>`).join('')}
      <path d="M173 519 L187 519 L187 526 L180 531 L173 526 Z" fill="#fff"/></svg>`;
  }
  function build() {
    const L = document.createElement('div'); L.className = 'pz-layer df'; L.id = 'game';
    L.innerHTML = field() + `<div class="pz-top"><button class="pz-ib" data-a="pause" aria-label="멈춤">‖</button><div class="tt"><small>WHERE TO THROW</small><b>수비 판단왕</b></div>
        <div class="pz-chip"><small>점수</small><b id="cScore">0</b></div><div class="pz-chip"><small>문제</small><b id="cQ">1/9</b></div></div>
      <div class="sit pz-glass"><div class="r" id="dR"></div><div class="ol" id="dO">아웃 <i></i><i></i></div><div class="mini" id="dMini"><i style="left:22px;top:12px"></i><i style="left:12px;top:2px"></i><i style="left:2px;top:12px"></i></div></div>
      <div class="tb2" id="dTb"><i></i></div><div class="ask" id="dAsk">어디로 던질까?</div>
      <div id="dPos"></div><div id="dRun"></div>
      ${[1, 2, 3, 4].map(b => `<button class="tgt" data-b="${b}" style="left:${BS[b][0]}px;top:${BS[b][1]}px" aria-label="${RO(b)} 던지기"><span>${BN[b]}</span></button>`).join('')}
      <div class="res pz-glass" id="dRes"></div>`;
    ST.insertBefore(L, $('.pz-fx'));
    $$('#game .tgt').forEach(t => t.addEventListener('pointerdown', e => { e.preventDefault(); throwTo(+t.dataset.b); }));
  }
  const game = () => $('#game');
  const chip = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  function setSit(s) {
    const rn = [1, 2, 3].filter(b => s.r[b - 1]);
    $('#dR').textContent = `${s.o}아웃 · ${rn.length === 3 ? '만루' : rn.length ? '주자 ' + rn.join(' · ') + '루' : '주자 없음'}`;
    $$('#dO i').forEach((el, i) => el.classList.toggle('on', i < s.o));
    $$('#dMini i').forEach((el, i) => el.classList.toggle('on', !!s.r[i]));
  }

  // ---------- 새 판 ----------
  // 9문제: 단계마다 3개씩 (같은 씨앗이면 같은 문제)
  function pick(rnd) { const out = []; for (const lv of [1, 2, 3]) out.push(...PZ.shuffle(SIT.filter(s => s.lv === lv), rnd).slice(0, 3)); return out; }
  function newGame(mode, seed, list) {
    if (!game()) build();
    clear();
    S = { mode, list: list || pick(PZ.mkRnd(seed || PZ.seed())), i: -1, score: 0, right: 0, streak: 0, log: [], phase: 'idle', over: false, pauseAt: 0 };
    game().classList.toggle('net', mode === 'race');
    chip('cScore', '0'); chip('cQ', `1/${S.list.length}`);
    PZ.awake(true);
  }
  function play(mode, seed) { newGame(mode, seed); PZ.banner('수비 위치로!', '공을 잡으면 베이스를 톡', 1000); const s0 = S; setTimeout(() => { if (S === s0) next(); }, 1100); }
  function clear() {
    cancelAnimationFrame(raf); raf = 0;
    if (!game()) return;
    $('#dRun').innerHTML = ''; $('#dPos').innerHTML = ''; $$('#game .bl').forEach(b => b.remove());
    $$('#game .tgt').forEach(t => t.classList.remove('on', 'pick')); $('#dAsk').classList.remove('on'); $('#dTb').classList.remove('on'); $('#dRes').classList.remove('on');
  }
  function next() {
    if (!S || S.over) return;
    clear(); S.i++;
    if (S.i >= S.list.length) return end();
    const s = S.list[S.i]; S.cur = s; S.phase = 'watch'; S.t0 = PZ.now(); if (S.pauseAt) S.pauseAt = S.t0; S.askAt = 0;   // [D49] 멈춤 중이면 멈춤을 이어감 (전엔 첫 문제가 멈춤 창 뒤에서 흘러가 「늦음」이 됐음)
    chip('cQ', S.tut ? '연습' : `${S.i + 1}/${S.list.length}`); chip('cScore', PZ.fmt(S.score)); setSit(s);
    $('#dPos').innerHTML = Object.keys(POS).map(k => k === s.to ? `<div class="fd" id="dFd" style="left:${POS[k][0]}px;top:${POS[k][1]}px"><small>${POS[k][2]}</small></div>` : `<div class="pos" style="left:${POS[k][0]}px;top:${POS[k][1] - 10}px">${SHORT[k]}</div>`).join('');
    S.runs = plan(s);
    $('#dRun').innerHTML = S.runs.map((u, i) => `<div class="run" id="dU${i}" style="left:${u.pts[0][0]}px;top:${u.pts[0][1]}px;background-image:url(../crossing/assets/runner-${i % 4}.webp)"></div>`).join('');
    const bl = document.createElement('div'); bl.className = 'bl'; bl.style.left = '180px'; bl.style.top = '520px'; game().append(bl); S.ball = bl;
    S.hitAt = 900; S.hitDone = false;
    S.fly = { from: [180, 516], to: [POS[s.to][0], POS[s.to][1] - 18], dur: { g: 700, f: 1250, l: 420, h: 900 }[s.k], h: { g: 0, f: 120, l: 16, h: 0 }[s.k] };
    prog();
    if (!raf) loop();
  }
  // 주자가 움직일 길
  function plan(s) {
    const R = [], occ = s.r, forced = [true, !!occ[0], !!(occ[0] && occ[1]), !!(occ[0] && occ[1] && occ[2])], catchAt = { f: 1250, l: 420 }[s.k] || 0;
    if (s.k === 'g') R.push({ pts: route(0, 1), sp: 50 });
    else if (s.k === 'h') R.push({ pts: route(0, s.bat || 1), sp: 56 });
    else R.push({ pts: route(0, .35), sp: 46, out: true });
    for (let b = 1; b <= 3; b++) if (occ[b - 1]) {
      const nx = b + 1;
      if (s.k === 'g') R.push(forced[b] || s.o === 2 ? { pts: route(b, nx), sp: 50 } : { pts: route(b, b + .16), sp: 26 });
      else if (s.k === 'h') R.push({ pts: route(b, (s.mv && s.mv[b]) || nx), sp: 56 });
      else if (s.k === 'f') R.push((s.tag || []).includes(b) ? { pts: route(b, nx), sp: 54, wait: catchAt } : { pts: [P(b)], sp: 0 });
      else R.push({ pts: [mid(P(b), P(nx), .42), P(b)], sp: 34, wait: catchAt });
    }
    return R;
  }
  function loop() {
    raf = requestAnimationFrame(loop);
    if (!S || S.pauseAt || !S.cur) return;
    const t = PZ.now() - S.t0;
    if (S.phase !== 'done') S.runs.forEach((u, i) => {
      const el = document.getElementById('dU' + i); if (!el) return;
      const go = Math.max(0, t - S.hitAt - (u.wait || 0)), [x, y, dx, end] = along(u.pts, go * u.sp / 1000);
      el.style.left = x + 'px'; el.style.top = y + 'px';
      el.classList.toggle('go', go > 0 && !end && u.sp > 0); if (dx) el.classList.toggle('l', dx < 0);
      el.classList.toggle('out', !!u.out && go > 400);
    });
    if (!S.hitDone && t >= S.hitAt) { S.hitDone = true; PZ.sfx.pop(); PZ.tone(1600, .04, 'square', .05); }
    const F = S.fly, k = Math.min(1, Math.max(0, (t - S.hitAt) / F.dur));
    if (S.phase === 'watch') {
      const x = F.from[0] + (F.to[0] - F.from[0]) * k, y = F.from[1] + (F.to[1] - F.from[1]) * k - Math.sin(Math.PI * k) * F.h;
      S.ball.style.left = x + 'px'; S.ball.style.top = y + 'px'; S.ball.style.transform = `scale(${1 + Math.sin(Math.PI * k) * F.h / 90})`;
      if (k >= 1) caught();
    } else if (S.phase === 'ask') {
      const left = 1 - (PZ.now() - S.askAt) / ASK_MS;
      if (!S.tut) $('#dTb i').style.transform = `scaleX(${Math.max(0, left)})`;
      if (left <= 0 && !S.tut && !S.demo) throwTo(0);
    } else if (S.phase === 'throw') {
      const T = S.th, q = Math.min(1, (PZ.now() - T.at) / 360);
      S.ball.style.left = T.from[0] + (T.to[0] - T.from[0]) * q + 'px'; S.ball.style.top = T.from[1] + (T.to[1] - T.from[1]) * q - Math.sin(Math.PI * q) * 26 + 'px';
      if (q >= 1) judged();
    }
  }
  function caught() {
    S.phase = 'ask'; S.askAt = PZ.now(); S.ball.style.display = 'none';
    const fd = $('#dFd'); fd.classList.add('pop'); setTimeout(() => fd && fd.classList.remove('pop'), 220); PZ.sfx.thud(); PZ.vib(10);
    $('#dAsk').textContent = `${POS[S.cur.to][2]} ${KN[S.cur.k]} 어디로?`; $('#dAsk').classList.add('on');
    if (!S.tut) { $('#dTb i').style.transform = 'scaleX(1)'; $('#dTb').classList.add('on'); }
    $$('#game .tgt').forEach(t => t.classList.add('on'));
    emit('ask');
  }
  function throwTo(b) {
    if (!S || S.phase !== 'ask' || S.pauseAt) return;
    S.pickB = b; S.pickMs = PZ.now() - S.askAt;
    $$('#game .tgt').forEach(t => { t.classList.toggle('pick', +t.dataset.b === b); if (+t.dataset.b !== b) t.classList.remove('on'); });
    $('#dTb').classList.remove('on'); $('#dAsk').classList.remove('on');
    if (!b) return judged();
    PZ.sfx.swish(); S.phase = 'throw'; S.ball.style.display = ''; S.ball.style.transform = '';
    S.th = { from: [POS[S.cur.to][0], POS[S.cur.to][1] - 22], to: [BS[b][0], BS[b][1] - 6], at: PZ.now() };
  }
  function judged() {
    const s = S.cur, b = S.pickB, g = b ? s.ans[b] || 'bad' : 'late', G = GR[g];
    const fast = b && G.p ? Math.round(Math.max(0, ASK_MS - S.pickMs) / 50) : 0;
    S.phase = 'done';
    if (g === 'best') S.streak++; else S.streak = 0;
    const bonus = g === 'best' && S.streak > 1 ? Math.min(200, (S.streak - 1) * 50) : 0;
    const gain = S.tut ? 0 : G.p ? G.p + fast + bonus : 0;
    S.score += gain; if (g === 'best') S.right++;
    S.log.push({ g, b });
    chip('cScore', PZ.fmt(S.score));
    if (g === 'best') { PZ.sfx.win(); PZ.fx.sparks(BS[b][0], BS[b][1], 24); PZ.vib(15); } else if (G.p) PZ.sfx.ok(); else { PZ.sfx.bad(); PZ.vib([30, 30, 30]); }
    const order = [1, 2, 3, 4].filter(x => s.ans[x]).sort((x, y) => GR[s.ans[y]].p - GR[s.ans[x]].p);
    const last = S.i + 1 >= S.list.length;
    $('#dRes').innerHTML = `<div class="gd"><b style="color:${G.c}">${G.e} ${G.t}</b><span>${gain ? '+' + gain : ''}</span></div>
      <p>${b ? `<b>${RO(b)}</b> 던졌어요. ` : '5초가 지났어요. '}${s.why}</p>
      <div class="ch">${order.map(x => `<span class="${s.ans[x]} ${x === b ? 'me' : ''}">${BN[x]} ${GR[s.ans[x]].e} ${GR[s.ans[x]].t.replace('!', '')}</span>`).join('')}</div>
      ${S.tut ? '' : `<button class="pz-btn hot" data-a="dNext">${last ? '결과 보기' : '다음 상황 ▶'}</button>`}`;
    setTimeout(() => { if (game()) $('#dRes').classList.add('on'); }, 250);
    prog(true);
    emit('judged', g);
  }
  PZ.on('dNext', () => { if (S && S.phase === 'done' && !S.pauseAt) next(); });

  // ---------- 끝 ----------
  function end() {
    S.over = true; S.phase = 'over'; PZ.awake(false); cancelAnimationFrame(raf); raf = 0;
    if (S.mode === 'race') { PZ.race.finish(-S.score, `${PZ.fmt(S.score)}점 · 🌟${S.right}`); return; }
    const nb = PZ.best(S.score);
    if (nb) { PZ.fx.confetti(); PZ.cheer(.4); PZ.sfx.win(); } else PZ.sfx.alarm();
    PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/${S.right >= 6 ? 'bk-win' : 'bk-cheer'}.webp)"></div><h2>수비 끝!</h2><div class="big">${PZ.fmt(S.score)}점</div>
      <p>${S.list.length}문제 중 <b style="color:var(--gold)">최고 판단 ${S.right}번</b>${nb ? '<br><b style="color:var(--gold)">🎉 최고 기록!</b>' : ''}</p>
      <div class="rv">${S.list.map((s, i) => { const L = S.log[i] || { g: 'late' }; return `<div class="${L.g}"><b>${GR[L.g].e}</b>${s.o}아웃 ${KN[s.k].replace(/ ?잡았다| ?!/g, '').replace('앞 ', '')}</div>`; }).join('')}</div>
      <div class="row"><button class="pz-btn ghost" data-a="home">처음 화면</button><button class="pz-btn hot" data-a="again">한 판 더</button></div>`);
    PZ.rank.submit(S.score);
  }

  // ---------- 🤝 친구랑 대결 ----------
  function prog(force) { if (!S || S.mode !== 'race') return; const done = S.i + (S.phase === 'done' ? 1 : 0); PZ.race.prog(Math.min(.99, done / S.list.length), `${PZ.fmt(S.score)}점 🌟${S.right}`, { s: S.score }, force); }
  function netOpen(code) {
    PZ.net.open({ title: '수비 판단 대결', min: 2, max: 6,
      rules: '모두 <b>같은 9문제</b>! 공을 잡으면 5초 안에 베이스를 톡. 최고 판단일수록, 빨리 고를수록 점수가 커요. <b>점수가 높은 사람</b>이 1등.',
      setup: () => ({ seed: (Math.random() * 4294967295) >>> 0 }),
      onStart: ses => { newGame('race', ses.setup.seed); PZ.race.start(ses); prog(true); const s0 = S; setTimeout(() => { if (S === s0) next(); }, 400); },
      onLobby: () => { S = null; clear(); },
      onExit: () => { S = null; home(); } }, code);
  }

  // ---------- 첫 연습 (처음 한 번) ----------
  const W = {}; const emit = (k, v) => { const f = W[k]; if (f) { delete W[k]; f(v); } }; const waitFor = k => new Promise(r => { W[k] = r; });
  // 연습 문제: 최고 판단이 나올 때까지 같은 상황을 다시
  async function practice(s, s0, hint) {
    for (;;) {
      S.list = [s]; S.i = -1; const asked = waitFor('ask'); next(); await asked; if (S !== s0) return false;
      await PZ.coach('공을 잡았어요! 반짝이는 베이스 중 <b>던질 곳을 톡!</b> (연습이라 시간 제한 없어요)', { y: 168, next: null });
      const g = await waitFor('judged'); PZ.coachOff(); if (S !== s0) return false;
      await PZ.sleep(900); if (S !== s0) return false;
      if (g === 'best') return true;
      await PZ.coach(`아까워요! ${hint} 다시 해 볼까요?`, { y: 168, next: '다시 ▶' }); PZ.coachOff(); if (S !== s0) return false;
    }
  }
  async function tutorial() {
    newGame('solo', 7, []); S.tut = true; const s0 = S;
    setSit(SIT[0]); chip('cQ', '연습');
    await PZ.coach('오늘은 내가 <b>수비 대장</b>! 먼저 <b>아웃 수와 주자</b>를 봐요.', { el: $('.sit'), y: 168 }); if (S !== s0) return;
    await PZ.coach('타자가 공을 치면 부캉이가 잡아요. 그다음 <b>어디로 던질지</b> 베이스를 톡! 실제 경기에서는 <b>5초</b> 안에 골라야 해요.', { y: 168, next: '해 볼래요 ▶' }); if (S !== s0) return;
    PZ.coachOff();
    if (!await practice(SIT[0], s0, '주자가 없으면 <b>타자가 가는 1루</b>로 던지면 돼요.')) return;
    await PZ.coach('정답! 이번엔 <b>1루에 주자</b>가 있어요. 타자가 1루로 오니 1루 주자는 <b>2루로 밀려 가야 해요</b>. 이걸 <b>포스</b>라고 해요.', { y: 168 }); if (S !== s0) return;
    await PZ.coach('밀려 가는 주자는 <b>베이스만 먼저 밟아도 아웃!</b> 가장 앞 주자를 잡아 봐요.', { y: 168, next: '해 볼래요 ▶' }); if (S !== s0) return;
    PZ.coachOff();
    if (!await practice(SIT[7], s0, '1루 주자가 밀려 가는 <b>2루</b>가 먼저예요.')) return;
    await PZ.coach('완벽해요! 뜬공 · 직선타 · 안타 때는 또 달라요. 문제마다 <b>왜 거기인지</b> 설명이 나와요. 9문제 시작!', { y: 168, next: '시작! ▶' }); if (S !== s0) return;
    PZ.coachOff(); PZ.set('tut', 1); play('solo');
  }

  // ---------- 처음 화면 · 멈춤 ----------
  const HOW = ['먼저 <b>아웃 수와 주자</b>를 봐요.', '타자가 친 공을 부캉이가 잡으면 <b>5초 안에 던질 베이스를 톡!</b>', '밀려서 꼭 가야 하는 주자(<b>포스</b>)는 베이스만 밟아도 아웃. 가장 앞 주자부터!', '뜬공 · 직선타가 잡히면 주자는 <b>원래 베이스로</b> 돌아가야 해요. 3루 주자는 태그업해서 홈을 노려요.', '최고 판단일수록 · 빨리 고를수록 점수가 커요. 🤝 친구랑은 같은 9문제로 대결!'];
  function home() {
    clear(); const g = game(); if (g) g.remove(); S = null; PZ.close(); PZ.coachOff(); PZ.awake(false); PZ.race.bar();
    const b = PZ.get('best', 0);
    PZ.title({ key: 'assets/key.webp', en: 'WHERE TO THROW', ko: '수비 판단왕',
      desc: '공을 잡았다! 어디로 던질까?<br><b>아웃 · 주자</b>를 보고 베이스를 톡!', best: b ? `내 최고 기록 <b>${PZ.fmt(b)}</b>점` : '',
      onSolo: () => PZ.get('tut', 0) ? play('solo') : tutorial(), onVs: () => netOpen(''), onHow: () => PZ.how(HOW, () => { PZ.hideTitle(); tutorial(); }) });
  }
  PZ.on('again', () => { PZ.close(); play('solo'); });
  PZ.on('home', home);
  PZ.on('pause', () => {
    if (!S) return; const net = PZ.net.on();
    if (!net && !S.over && !S.pauseAt) S.pauseAt = PZ.now();
    PZ.modal(`<h2>잠깐 멈춤</h2><p>${net ? '대결 중이에요. 나가면 대결이 끝나요.' : '공과 주자도 같이 멈췄어요.'}</p><div class="row"><button class="pz-btn ghost" data-a="${net ? 'netLeave' : 'home'}">${net ? '대결 나가기' : '처음 화면'}</button><button class="pz-btn hot" data-a="resume">계속하기</button></div>`);
  });
  PZ.on('resume', () => {
    PZ.close();
    if (S && S.pauseAt) { const d = PZ.now() - S.pauseAt; S.t0 += d; if (S.askAt) S.askAt += d; if (S.th) S.th.at += d; S.pauseAt = 0; }
  });
  function onBack() {
    if (PZ.isOpen()) { if (S && S.pauseAt) PZ.ACT.resume(); else PZ.close(); return true; }
    if (S && !S.over && !S.tut) { PZ.ACT.pause(); return true; }
    if (!PZ.titleOn) { home(); return true; }
    return false;
  }

  // ---------- 시작 ----------
  const room = window.DYNet && DYNet.roomFromUrl();
  if (PZ.demo) {
    PZ.hideTitle(); newGame('solo', 7, [SIT[11]]); S.demo = true; S.score = 1450; S.right = 3; next(); chip('cQ', '4/9'); chip('cScore', PZ.fmt(S.score));
    S.t0 -= 2350;
    if (PZ.demo === '2') setTimeout(() => { S.pickB = 0; throwTo(3); }, 200);   // 결과 설명
    else setTimeout(() => { S.askAt = PZ.now() - 1800; }, 80);                  // 고르는 중
  } else { home(); if (room) setTimeout(() => netOpen(room), 300); }
  window.__df = { get S() { return S; }, SIT, GR, plan, newGame, next, throwTo };
})();
