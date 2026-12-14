// [D42-01] 그림 사인 맞히기 시안 4가지 (games/retro/sketch.js) — 공통 퍼즐 틀 games/pzkit 위에
//   ?v=a 돌려 그리기 (폰 한 대를 가족 · 팀이 돌려 가며)   ?v=b 그림 대결 (폰 여러 대, 완성판은 net.js)
//   ?v=c 부캉이가 그려요 (혼자, 컴퓨터 그림 빨리 맞히기)   ?v=d 사인 따라 그리기 (혼자, 기억해서 그리면 컴퓨터가 채점)
//   시제품이라 순위 · 대결 서버는 안 붙임. B의 친구 대답은 흉내. ?demo=1 · 2 캡처용 장면, ?seed=N 같은 판
(function () {
  'use strict';
  const QS = PZ.QS, VS = ['a', 'b', 'c', 'd'];
  const V = VS.includes(QS.get('v')) ? QS.get('v') : 'a';
  const INFO = {
    a: { en: 'PASS & DRAW', ko: '돌려 그리기', short: '돌려그리기', icon: '📱', genre: '폰 한 대 · 가족 · 팀', hero: '../crossing/assets/bk-mega.webp',
      how: ['두 팀으로 나눠요. 차례인 팀에서 <b>그릴 사람 한 명</b>만 화면을 봐요.', '제시어 3개 중 하나를 골라요. <b>어려울수록 점수가 커요</b> (1 · 2 · 3점).', '45초 동안 그리면 <b>같은 팀이 소리 내어</b> 맞혀요. <b>글자 · 숫자 쓰기는 반칙!</b>', '맞히면 그린 사람이 <b>「맞혔다!」</b>를 톡. 폰을 다음 팀에 넘겨요.'],
      pro: ['<b>폰 한 대</b>면 끝 — 와이파이 · 로그인 · 서버 없이 바로', '유아는 쉬운 그림, 어른은 「도루 · 번트」 같은 <b>작전 사인</b> → 온 가족이 같이', '맞혔는지는 <b>사람이 판정</b>해서 그림 판정이 애매할 일이 없음', '규칙이 가장 단순해 첫 화면에서 바로 이해'],
      con: ['혼자서는 못 함 (순위 · 기록 없음)', '그린 사람이 「맞혔다」를 정직하게 눌러야 함', '팀 점수판이 폰 안에만 있음'],
      vs: '이 시안은 원래 한 폰으로 하는 <b>팀 대결</b>. 완성판에서 「이긴 팀」 사진 저장 정도만 추가.' },
    b: { en: 'LIVE DRAW', ko: '그림 대결', short: '그림대결', icon: '🤝', genre: '폰 여러 대 · 실시간', hero: '../crossing/assets/bk-cheer.webp',
      how: ['2~6명이 같은 방에 들어와요. 한 명씩 돌아가며 <b>그리는 사람</b>이 돼요.', '그리는 사람의 선이 <b>모두의 폰에 바로</b> 그려져요.', '나머지는 <b>4개 보기 중 정답</b>을 톡! (글자 수 힌트가 하나씩 열려요)', '<b>빨리 맞힐수록</b> 점수가 크고, 그린 사람도 맞힌 사람 수만큼 점수.'],
      pro: ['사이트의 <b>🤝 친구랑 대결(net.js)</b>과 그대로 이어짐', '맞히기는 4개 보기라 <b>판정이 자동</b>, 다툼 없음', '멀리 사는 친척 · 다른 반 친구와도 가능', '그린 사람도 점수를 받아 <b>잘 그리려는 동기</b>'],
      con: ['여럿이 <b>동시에 접속</b>해야 함 (사람이 모이지 않으면 못 함)', '선을 실시간으로 보내야 해서 <b>통신량이 다른 대결보다 큼</b> (점을 줄여 보내는 장치 필요)', '보기 4개가 있으면 그림 실력보다 눈치로 맞힐 때가 있음'],
      vs: '이 시안 자체가 대결. 혼자 하기는 C(부캉이가 그려요)를 같이 넣으면 됨.' },
    c: { en: 'OWL DRAWS', ko: '부캉이가 그려요', short: '부캉이그림', icon: '🦉', genre: '혼자 · 순발력', hero: '../crossing/assets/bk-idle.webp',
      how: ['부캉이가 스케치북에 <b>한 줄씩</b> 그림을 그려요.', '무슨 그림인지 알겠으면 <b>4개 보기 중 하나를 톡!</b>', '<b>빨리 맞힐수록</b> 점수가 커요 (100점부터 줄어요).', '틀리면 그 보기는 꺼지고 점수가 반으로. 10문제 합계로 순위!'],
      pro: ['<b>혼자서도</b> 하고 팀 순위(rank.js)에 바로 올릴 수 있음', '그림은 미리 만든 것이라 <b>판정이 정확</b>', '그림이 그려지는 걸 보는 재미 + 순발력', '유아도 보기를 그림처럼 보고 맞힐 수 있음 (목소리로 읽어 주기 가능)'],
      con: ['그림을 <b>사람이 미리 그려 둬야</b> 함 (지금 16개 → 완성판 40개 이상 필요)', '같은 그림이 반복되면 외워서 맞힘 → 그리는 순서를 섞는 장치 필요', '「내가 그리는」 재미는 없음'],
      vs: '같은 10문제를 동시에 → <b>점수 합</b> 순. 누가 몇 번째 줄에서 맞혔는지 비교.' },
    d: { en: 'TRACE THE SIGN', ko: '사인 따라 그리기', short: '따라그리기', icon: '✍️', genre: '혼자 · 기억 + 손', hero: '../crossing/assets/bk-mega.webp',
      how: ['감독님이 <b>사인 모양</b>을 잠깐 보여 줘요. 잘 기억해요!', '사인이 사라지면 <b>기억해서 똑같이</b> 그려요. 크기 · 위치는 상관없어요.', '컴퓨터가 <b>몇 % 닮았는지</b> 채점해요. 85% 이상이면 ★★★', '단계가 오를수록 사인이 <b>복잡해지고</b> 보여 주는 시간이 짧아져요.'],
      pro: ['<b>컴퓨터가 채점</b>해서 판정 다툼 없음, 혼자 · 순위 모두 가능', '동그라미 · 세모부터 시작 → <b>유아 손 연습</b>에도 좋음', '그림 실력이 아니라 <b>기억 + 손</b>이라 어른 · 아이 차이가 적음', '사인 모양은 선 몇 개라 <b>계속 늘리기 쉬움</b>'],
      con: ['「맞히기」가 아니라 「따라 그리기」라 원래 아이디어와 조금 다름', '채점이 모양만 보고 <b>그리는 순서는 안 봄</b> (일부러 그렇게 함)', '사인 모양이 단순해 그림 그리는 재미는 A · B보다 적음'],
      vs: '같은 사인을 동시에 그리고 <b>닮은 % 합</b> 순. 끝나면 모두의 그림을 나란히 보기.' }
  };
  PZ.boot({ id: 'sketch', storage: 'skp', bg: { night: '../homerun/assets/arena_t.webp' }, onBack });
  const ST = PZ.stage, $ = s => ST.querySelector(s), $$ = s => [...ST.querySelectorAll(s)];
  const I = INFO[V];
  document.title = I.ko + ' (그림 사인 시안 ' + V.toUpperCase() + ') · 대연초 야구부 게임';

  // =====================================================================
  // 그림 사전 — 100×100 칸에 선(점 목록) 여러 개. 그리는 순서 = 선 순서
  // =====================================================================
  const arc = (cx, cy, r, a0, a1, n) => { n = n || Math.max(8, Math.round(Math.abs(a1 - a0) / 10)); const o = []; for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return o; };
  const circ = (cx, cy, r) => arc(cx, cy, r, -90, 270, 36);
  const pl = (...a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
  const starP = (cx, cy, R, r) => { const o = []; for (let i = 0; i <= 10; i++) { const a = (-90 + i * 36) * Math.PI / 180, k = i % 2 ? r : R; o.push([cx + Math.cos(a) * k, cy + Math.sin(a) * k]); } return o; };
  const DR = {
    ball: { ko: '야구공', c: '물건', lv: 1, s: [circ(50, 50, 36), arc(8, 50, 30, -50, 50), arc(92, 50, 30, 130, 230)] },
    bat: { ko: '방망이', c: '물건', lv: 1, s: [pl(18, 86, 22, 80, 60, 30, 66, 22, 74, 17, 81, 21, 83, 29, 78, 37, 28, 86, 22, 90, 18, 86), pl(12, 84, 22, 94)] },
    cap: { ko: '야구 모자', c: '물건', lv: 1, s: [arc(50, 62, 30, 180, 360), pl(20, 62, 90, 62, 96, 70, 76, 73, 20, 69, 20, 62), pl(50, 32, 50, 62), circ(50, 30, 3)] },
    plate: { ko: '홈 플레이트', c: '물건', lv: 1, s: [pl(24, 28, 76, 28, 76, 54, 50, 80, 24, 54, 24, 28)] },
    flag: { ko: '우승 깃발', c: '물건', lv: 1, s: [pl(26, 92, 26, 8), pl(26, 10, 84, 26, 26, 44), starP(46, 27, 8, 3.5)] },
    medal: { ko: '금메달', c: '물건', lv: 1, s: [pl(32, 8, 50, 42, 68, 8), circ(50, 64, 22), pl(44, 58, 51, 52, 51, 74)] },
    star: { ko: '별', c: '물건', lv: 1, s: [starP(50, 52, 40, 17)] },
    glove: { ko: '글러브', c: '물건', lv: 2, s: [pl(34, 92, 26, 70, 13, 58, 10, 48, 16, 43, 29, 52, 28, 30, 32, 20, 38, 19, 42, 28, 43, 17, 48, 11, 54, 13, 56, 23, 58, 15, 64, 14, 67, 22, 67, 32, 73, 28, 79, 31, 78, 40, 72, 62, 66, 78, 62, 92, 34, 92), pl(29, 52, 36, 58, 42, 60), pl(34, 84, 63, 84)] },
    trophy: { ko: '트로피', c: '물건', lv: 2, s: [pl(30, 16, 70, 16, 68, 38, 60, 50, 50, 54, 40, 50, 32, 38, 30, 16), arc(30, 27, 10, 90, 270), arc(70, 27, 10, -90, 90), pl(50, 54, 50, 70), pl(36, 70, 64, 70, 67, 86, 33, 86, 36, 70)] },
    helmet: { ko: '헬멧', c: '물건', lv: 2, s: [arc(48, 60, 32, 180, 360), pl(16, 60, 16, 74, 36, 76, 42, 62), pl(80, 60, 95, 62, 93, 69, 80, 67), circ(32, 66, 5)] },
    board: { ko: '전광판', c: '물건', lv: 2, s: [pl(12, 22, 88, 22, 88, 74, 12, 74, 12, 22), circ(26, 38, 4), circ(38, 38, 4), circ(26, 56, 4), circ(38, 56, 4), pl(56, 34, 78, 34, 78, 62, 56, 62, 56, 34), pl(30, 74, 30, 92), pl(70, 74, 70, 92)] },
    shoe: { ko: '야구화', c: '물건', lv: 2, s: [pl(10, 54, 38, 54, 50, 40, 60, 40, 66, 50, 90, 58, 92, 70, 10, 70, 10, 54), pl(16, 70, 16, 78), pl(32, 70, 32, 78), pl(52, 70, 52, 78), pl(74, 70, 74, 78), pl(48, 46, 56, 54), pl(54, 42, 62, 50)] },
    diamond: { ko: '야구장', c: '물건', lv: 2, s: [pl(50, 12, 88, 50, 50, 88, 12, 50, 50, 12), circ(50, 50, 6), pl(50, 88, 4, 42), pl(50, 88, 96, 42)] },
    steal: { ko: '도루', c: '작전', lv: 3, s: [pl(62, 58, 84, 58, 84, 80, 62, 80, 62, 58), pl(10, 69, 50, 69), pl(40, 59, 52, 69, 40, 79), pl(16, 52, 34, 52), pl(20, 86, 38, 86)] },
    bunt: { ko: '번트', c: '작전', lv: 3, s: [pl(14, 56, 80, 50, 82, 58, 16, 64, 14, 56), circ(48, 30, 9), pl(48, 41, 48, 46), pl(40, 40, 36, 46), pl(56, 40, 60, 46)] },
    homerun: { ko: '홈런', c: '작전', lv: 3, s: [pl(8, 92, 20, 62, 36, 38, 54, 24, 72, 20), circ(80, 22, 6), pl(56, 66, 96, 66), pl(62, 66, 62, 90), pl(76, 66, 76, 90), pl(90, 66, 90, 90)] }
  };
  const KEYS = Object.keys(DR);
  // 사람이 그리는 단어(그림 없이) — A 돌려 그리기 제시어
  const WORDS = {
    1: ['야구공', '방망이', '야구 모자', '홈 플레이트', '우승 깃발', '금메달', '별', '응원봉', '물병', '호루라기'],
    2: ['글러브', '트로피', '헬멧', '전광판', '야구화', '야구장', '포수 마스크', '심판', '관중석', '버스'],
    3: ['도루', '번트', '홈런', '삼진', '슬라이딩', '만루', '끝내기 안타', '희생 플라이', '헹가래', '파울']
  };

  // =====================================================================
  // 스케치북 — 내가 그리기 · 그림 다시 그리기(재생)
  // =====================================================================
  function Pad(top, h) {
    const el = document.createElement('div'); el.className = 'pad'; el.style.top = top + 'px'; el.style.height = h + 'px';
    el.innerHTML = '<canvas></canvas><div class="pen">✏️</div>';
    $('#game').append(el);
    const cv = el.querySelector('canvas'), ctx = cv.getContext('2d'), pen = el.querySelector('.pen');
    const W = 336, H = h, dpr = Math.min(3, (devicePixelRatio || 1) * (PZ.scale || 1));
    cv.width = W * dpr; cv.height = H * dpr;
    const U = Math.min(W, H) * .86 / 100, OX = (W - 100 * U) / 2, OY = (H - 100 * U) / 2;
    const P = { el, cv, ctx, W, H, U, strokes: [], live: [], color: '#15204f', size: 6, on: false, onStroke: null, ink: 0 };
    P.toPx = ([x, y]) => [OX + x * U, OY + y * U];
    function line(pts, col, w, a) {
      if (!pts.length) return; ctx.globalAlpha = a == null ? 1 : a; ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (pts.length === 1) { ctx.beginPath(); ctx.arc(pts[0][0], pts[0][1], w / 2, 0, 7); ctx.fill(); ctx.globalAlpha = 1; return; }
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my); }
      const l = pts[pts.length - 1]; ctx.lineTo(l[0], l[1]); ctx.stroke(); ctx.globalAlpha = 1;
    }
    P.line = line;
    P.render = (extra) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      for (const s of P.strokes) line(s.p, s.c, s.w);
      for (const s of P.live) line(s.p, s.c, s.w);
      if (extra) extra(ctx);
    };
    P.clear = () => { P.strokes = []; P.live = []; P.ink = 0; P.render(); };
    P.undo = () => { P.strokes.pop(); P.render(); };
    // 내가 그리기
    let cur = null;
    el.addEventListener('pointerdown', e => {
      if (!P.on) return; e.preventDefault(); el.setPointerCapture(e.pointerId);
      const p = PZ.local(e, el); cur = { p: [[p.x, p.y]], c: P.color, w: P.size }; P.strokes.push(cur); P.render(); pen.style.left = p.x + 'px'; pen.style.top = p.y + 'px'; pen.classList.add('on');
    });
    el.addEventListener('pointermove', e => {
      if (!cur) return; const p = PZ.local(e, el), l = cur.p[cur.p.length - 1], d = Math.hypot(p.x - l[0], p.y - l[1]);
      if (d < 1.5) return; cur.p.push([p.x, p.y]); P.ink += d; P.render(); pen.style.left = p.x + 'px'; pen.style.top = p.y + 'px';
    });
    const up = () => { if (!cur) return; const s = cur; cur = null; pen.classList.remove('on'); P.onStroke && P.onStroke(s); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    // 그림 다시 그리기: 사전 그림(100칸) → 화면 점, 사람 손처럼 살짝 흔들기
    P.prep = (key, r, shake) => DR[key].s.map(st => {
      const pts = resample(st, 2.2).map(([x, y], i, a) => { const k = shake ? (Math.sin(i * .7 + r() * 6) * .9 + (r() - .5) * .8) * shake : 0; return P.toPx([x + k, y + k * .6]); });
      return { p: pts, c: P.color, w: P.size };
    });
    // 진행도 0~1 만큼 그리기 (선 길이 기준)
    P.partial = (strokes, t) => {
      const tot = strokes.reduce((a, s) => a + len(s.p), 0); let left = tot * t; const out = [];
      for (const s of strokes) { const L = len(s.p); if (left <= 0) break; if (left >= L) { out.push(s); left -= L; continue; } out.push({ ...s, p: cut(s.p, left) }); left = 0; }
      P.live = out; P.render();
      const last = out[out.length - 1]; if (last && t < 1) { const q = last.p[last.p.length - 1]; pen.style.left = q[0] + 'px'; pen.style.top = q[1] + 'px'; pen.classList.add('on'); } else pen.classList.remove('on');
    };
    P.prep2 = list => list.map(st => ({ p: resample(st, 2).map(P.toPx), c: P.color, w: P.size }));
    P.cover = html => { let c = el.querySelector('.cover'); if (!html) { if (c) c.remove(); return; } if (!c) { c = document.createElement('div'); c.className = 'cover'; el.append(c); } c.innerHTML = html; };
    P.render();
    return P;
  }
  function len(p) { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return L; }
  function cut(p, L) { const o = [p[0]]; for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (L >= d) { o.push(p[i]); L -= d; } else { const k = L / d; o.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k]); break; } } return o; }
  function resample(p, step) { const o = [p[0]]; let carry = 0; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = step - carry; while (t <= d) { o.push([a[0] + (b[0] - a[0]) * t / d, a[1] + (b[1] - a[1]) * t / d]); t += step; } carry = d - (t - step); } const l = p[p.length - 1], q = o[o.length - 1]; if (Math.hypot(l[0] - q[0], l[1] - q[1]) > .01) o.push(l); return o; }

  // ---------- 공통 틀 ----------
  function chrome(chips) {
    const L = document.createElement('div'); L.className = 'pz-layer v' + V; L.id = 'game';
    L.innerHTML = `<div class="pz-top"><a class="pz-ib" href="../" aria-label="게임 목록">‹</a><div class="tt"><small>${I.en} · 시안 ${V.toUpperCase()}</small><b>${I.ko}</b></div>${chips.map(([k, id, v]) => `<div class="pz-chip"><small>${k}</small><b id="${id}">${v}</b></div>`).join('')}</div>
      <div class="sw">${VS.map(v => `<a href="?v=${v}" class="${v === V ? 'on' : ''}">${v.toUpperCase()} ${INFO[v].short}</a>`).join('')}<button data-a="how" aria-label="하는 법">?</button></div>`;
    ST.insertBefore(L, $('.pz-fx'));
    return L;
  }
  function side() {
    const li = a => a.map(x => `<li>${x}</li>`).join('');
    document.getElementById('sideL').innerHTML = `<div class="card2"><h3>그림 사인 맞히기 · 시안 고르기</h3><div class="tabs2">${VS.map(v => `<a href="?v=${v}" class="${v === V ? 'on' : ''}">${INFO[v].icon} ${v.toUpperCase()} ${INFO[v].short}</a>`).join('')}</div></div>
      <div class="card2"><h3>${I.icon} 하는 법 · ${I.genre}</h3><ul>${li(I.how)}</ul></div>`;
    document.getElementById('sideR').innerHTML = `<div class="card2"><h3>장점</h3><ul class="pro">${li(I.pro)}</ul></div><div class="card2"><h3>단점</h3><ul class="con">${li(I.con)}</ul></div><div class="card2"><h3>🤝 대결 · 순위 (완성판)</h3><p>${I.vs}</p></div>`;
  }
  function how(first) {
    PZ.modal(`<div class="hero" style="background-image:url(${I.hero})"></div><h2>${I.icon} ${I.ko}</h2><p style="color:var(--sub);margin:-2px 0 0">시안 ${V.toUpperCase()} · ${I.genre}</p>
      <ol class="gl">${I.how.map((x, i) => `<li><i>${i + 1}</i><span>${x}</span></li>`).join('')}</ol>
      <div class="row"><button class="pz-btn hot" data-a="${first ? 'go' : 'close'}">${first ? '▶ 시작' : '알겠어요!'}</button></div>`);
  }
  const chip = (id, v) => { const el = ST.querySelector('#' + id); if (el) el.textContent = v; };
  const COLS = ['#15204f', '#e0284f', '#1b7fe0', '#14a04a'];
  function tools(P, top, extra) {
    const el = document.createElement('div'); el.className = 'tools'; el.style.top = top + 'px';
    el.innerHTML = COLS.map((c, i) => `<button class="cl ${i ? '' : 'on'}" style="background:${c}" data-c="${c}" aria-label="색"></button>`).join('') + '<span class="sp"></span><button class="pz-btn ghost" data-t="undo">↶ 되돌리기</button><button class="pz-btn ghost" data-t="clr">🗑</button>' + (extra || '');
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; PZ.sfx.tap();
      if (b.dataset.c) { P.color = b.dataset.c; el.querySelectorAll('.cl').forEach(x => x.classList.toggle('on', x === b)); }
      else if (b.dataset.t === 'undo') P.undo(); else if (b.dataset.t === 'clr') P.clear();
    });
    $('#game').append(el); return el;
  }
  function tbar(top) { const el = document.createElement('div'); el.className = 'tbar'; el.style.top = top + 'px'; el.innerHTML = '<i></i>'; $('#game').append(el); return k => { el.firstChild.style.transform = `scaleX(${Math.max(0, Math.min(1, k))})`; }; }
  function loop(f) { let id = 0, on = true; const t0 = PZ.now(); const step = () => { if (!on) return; if (f(PZ.now() - t0) === false) return; id = requestAnimationFrame(step); }; id = requestAnimationFrame(step); return () => { on = false; cancelAnimationFrame(id); }; }
  function choices(r, key, n = 4) {
    const same = PZ.shuffle(KEYS.filter(k => k !== key && DR[k].c === DR[key].c), r), other = PZ.shuffle(KEYS.filter(k => k !== key && DR[k].c !== DR[key].c), r);
    return PZ.shuffle([key, ...same.slice(0, 2), ...other].slice(0, n), r);
  }

  // =====================================================================
  // A · 돌려 그리기 — 폰 한 대, 두 팀, 사람이 판정
  // =====================================================================
  const A = (() => {
    let S = null, P = null, setT = null, stop = null;
    const TEAM = [{ n: '빨강팀', c: '#ff3b6b' }, { n: '파랑팀', c: '#38e8ff' }];
    const LIMIT = 45000, ROUNDS = 4;
    function build() {
      chrome([['라운드', 'aRd', '1/4'], ['남은 시간', 'aTm', '45']]);
      $('#game').insertAdjacentHTML('beforeend', `<div class="teams">${TEAM.map((t, i) => `<div id="aT${i}" style="--tc:${t.c}"><i style="background:${t.c}"></i><span>${t.n}</span><b>0</b></div>`).join('')}</div>`);
      P = Pad(150, 318); setT = tbar(474); tools(P, 488);
      $('#game').insertAdjacentHTML('beforeend', `<div class="hint" id="aHint" style="top:540px"></div><div class="big2" style="top:568px"><button class="pz-btn ghost" data-a="aGive" style="flex:.6">✖ 넘기기</button><button class="pz-btn hot" data-a="aGot" id="aGot">✔ 맞혔다!</button></div>`);
    }
    function score() { TEAM.forEach((t, i) => { const d = $('#aT' + i); d.querySelector('b').textContent = S.sc[i]; d.classList.toggle('on', i === S.turn); }); chip('aRd', `${Math.min(ROUNDS, S.rd)}/${ROUNDS}`); }
    function start(seed) { S = { r: PZ.mkRnd(seed || PZ.seed()), sc: [0, 0], turn: 0, rd: 1, used: new Set(), phase: 'cover' }; cover(); }
    function cover() {
      stop && stop(); S.phase = 'cover'; P.on = false; P.clear(); setT(1); chip('aTm', '45'); score();
      const t = TEAM[S.turn];
      P.cover(`<b style="color:${t.c}">${t.n} 차례!</b><p><b style="font:inherit;color:#fff">그릴 사람 한 명</b>만 화면을 보고<br>나머지는 눈을 감아요 🙈</p><button class="pz-btn hot" data-a="aPeek" style="margin-top:10px;width:220px">제시어 보기</button>`);
      $('#aHint').innerHTML = '맞힐 사람은 <b>소리 내어</b> 외쳐요!';
    }
    PZ.on('aPeek', () => {
      const pick = lv => { const a = WORDS[lv].filter(w => !S.used.has(w)); return a[Math.floor(S.r() * a.length)]; };
      S.opts = [1, 2, 3].map(lv => ({ lv, w: pick(lv) }));
      PZ.modal(`<h2>무엇을 그릴까요?</h2><p>하나를 고르면 바로 45초 시작!</p><div class="word3">${S.opts.map((o, i) => `<button data-a="aPick" data-i="${i}">${PZ.esc(o.w)} <em>${['', '쉬움', '보통', '작전 · 어려움'][o.lv]}</em><small>${'⚾'.repeat(o.lv)} ${o.lv}점</small></button>`).join('')}</div>
        <p style="font-size:13.5px;color:var(--sub);margin-top:10px">글자 · 숫자를 쓰면 반칙이에요!</p>`);
    });
    PZ.on('aPick', b => { const o = S.opts[+b.dataset.i]; S.word = o; S.used.add(o.w); PZ.close(); draw(); });
    function draw() {
      S.phase = 'draw'; P.cover(''); P.on = true; P.clear(); PZ.sfx.coin();
      $('#aHint').innerHTML = `그리는 중: <b>${PZ.esc(S.word.w)}</b> (${S.word.lv}점) · 팀이 외쳐요!`;
      stop = loop(ms => { const left = LIMIT - ms; setT(left / LIMIT); chip('aTm', Math.ceil(left / 1000)); if (left < 10000 && Math.ceil(left / 1000) !== S.lastT) { S.lastT = Math.ceil(left / 1000); PZ.sfx.tick(); } if (left <= 0) { end(false, true); return false; } });
    }
    function end(ok, timeUp) {
      if (S.phase !== 'draw') return; stop && stop(); S.phase = 'end'; P.on = false;
      const t = TEAM[S.turn];
      if (ok) { S.sc[S.turn] += S.word.lv; PZ.sfx.win(); PZ.fx.confetti(60); PZ.banner(`+${S.word.lv}점!`, `${t.n}이 「${S.word.w}」를 맞혔어요`, 1500); }
      else { PZ.sfx.lose(); PZ.banner(timeUp ? '시간 끝!' : '넘겼어요', `정답은 「${S.word.w}」`, 1500); }
      score();
      setTimeout(() => {
        if (S.turn === 1) S.rd++;
        S.turn = 1 - S.turn;
        if (S.rd > ROUNDS) return result();
        PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/bk-cheer.webp)"></div><h2>폰을 넘겨요!</h2><p><b style="color:${TEAM[S.turn].c}">${TEAM[S.turn].n}</b>에게 폰을 주세요</p><div class="row"><button class="pz-btn hot" data-a="aNext">받았어요</button></div>`);
      }, 1600);
    }
    PZ.on('aNext', () => { PZ.close(); cover(); });
    PZ.on('aGot', () => S && end(true));
    PZ.on('aGive', () => S && end(false));
    function result() {
      const w = S.sc[0] === S.sc[1] ? -1 : S.sc[0] > S.sc[1] ? 0 : 1;
      PZ.fx.confetti(); PZ.cheer(.4);
      PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/bk-win.webp)"></div><h2>${w < 0 ? '비겼어요!' : TEAM[w].n + ' 승리!'}</h2><div class="big">${S.sc[0]} : ${S.sc[1]}</div><div class="row"><button class="pz-btn hot" data-a="go">한 판 더</button></div>`);
    }
    function demo(n) {
      start(77);
      if (n == 2) { S.sc = [3, 2]; S.rd = 3; score(); ST.querySelector('[data-a="aPeek"]').click(); return; }
      S.sc = [3, 2]; S.rd = 3; S.word = { w: '야구 모자', lv: 1 }; S.used.add('야구 모자'); draw(); stop();
      setT(.58); chip('aTm', '26'); P.color = COLS[1];
      const r = PZ.mkRnd(5); P.strokes = P.prep('cap', r, 1.4).map((s, i) => ({ ...s, c: i === 1 ? COLS[2] : COLS[1] }));
      P.strokes.push(...P.prep('ball', r, 1.2).map(s => ({ ...s, p: s.p.map(([x, y]) => [x * .32 + 214, y * .32 + 186]), c: COLS[0], w: 4 })));
      P.render(); score();
    }
    return { build, start, demo };
  })();

  // =====================================================================
  // B · 그림 대결 — 폰 여러 대 (시제품은 친구 대답 흉내)
  // =====================================================================
  const B = (() => {
    let S = null, P = null, setT = null, stop = null, tmr = [];
    const PL = ['나', '1루수', '2루수', '3루수'];
    const LIMIT = 30000;
    function build() {
      chrome([['라운드', 'bRd', '1/4'], ['남은 시간', 'bTm', '30']]);
      $('#game').insertAdjacentHTML('beforeend', `<div class="pls" id="bPls"></div>`);
      P = Pad(150, 266); setT = tbar(422);
      $('#game').insertAdjacentHTML('beforeend', `<div class="feed" id="bFeed" style="top:330px"></div><div class="cho4" id="bLet" style="top:438px"></div><div class="cho" id="bCho" style="top:486px"></div><div class="hint" id="bHint" style="top:612px"></div>`);
    }
    function pls() { $('#bPls').innerHTML = PL.map((n, i) => `<div class="${i === 0 ? 'me' : ''} ${i === S.drawer ? 'dr' : ''} ${S.got.has(i) ? 'ok' : ''}"><b>${n}</b><span>${S.sc[i]}</span></div>`).join(''); }
    function feed(t, ok) { const f = $('#bFeed'); const d = document.createElement('div'); d.className = ok ? 'ok' : ''; d.textContent = t; f.append(d); while (f.children.length > 3) f.firstChild.remove(); }
    function clearT() { tmr.forEach(clearTimeout); tmr = []; stop && stop(); }
    function start(seed) { S = { r: PZ.mkRnd(seed || PZ.seed()), sc: [0, 0, 0, 0], rd: 0, got: new Set(), drawer: 1 }; next(); }
    function next() {
      clearT(); S.rd++; S.got = new Set(); $('#bFeed').innerHTML = ''; chip('bRd', `${S.rd}/4`);
      if (S.rd > 4) return result();
      S.drawer = S.rd === 2 ? 0 : S.rd === 1 ? 1 : S.rd; pls();
      S.key = KEYS[Math.floor(S.r() * KEYS.length)];
      if (S.drawer === 0) myTurn(); else guessTurn();
    }
    function letters(k) { const w = DR[S.key].ko.replace(/ /g, ''); $('#bLet').innerHTML = [...w].map((c, i) => `<i class="${i < k ? '' : 'blank'}">${i < k ? c : '?'}</i>`).join(''); }
    function guessTurn() {
      P.on = false; P.clear(); P.cover('');
      const strokes = P.prep(S.key, S.r, 1.6).map((s, i) => ({ ...s, c: COLS[(i + S.rd) % 3] }));
      const opts = choices(S.r, S.key);
      $('#bCho').style.display = ''; $('#bCho').innerHTML = opts.map(k => `<button class="pz-btn cy" data-a="bAns" data-k="${k}">${DR[k].ko}</button>`).join('');
      $('#bHint').innerHTML = `<b>${PL[S.drawer]}</b>가 그리는 중 · 빨리 맞힐수록 점수 UP`; letters(0);
      const n = DR[S.key].ko.replace(/ /g, '').length;
      stop = loop(ms => { const k = Math.min(1, ms / (LIMIT * .55)); P.partial(strokes, k); setT(1 - ms / LIMIT); chip('bTm', Math.max(0, Math.ceil((LIMIT - ms) / 1000))); letters(Math.min(n - 1, Math.floor(ms / 9000))); if (ms >= LIMIT) { reveal(); return false; } });
      // 친구 흉내: 틀린 대답 → 누군가 정답
      const others = [1, 2, 3].filter(i => i !== S.drawer), wrong = opts.filter(k => k !== S.key);
      tmr.push(setTimeout(() => feed(`${PL[others[0]]}: ${DR[wrong[0]].ko}?`), 3500));
      tmr.push(setTimeout(() => { S.got.add(others[1]); S.sc[others[1]] += 7; S.sc[S.drawer] += 3; pls(); feed(`${PL[others[1]]} 정답! 🎉`, true); PZ.sfx.coin(); }, 7800));
      S.t0 = PZ.now(); S.phase = 'guess';
    }
    PZ.on('bAns', b => {
      if (!S || S.phase !== 'guess') return;
      if (b.dataset.k === S.key) {
        const pt = Math.max(2, Math.round(10 - (PZ.now() - S.t0) / 3000)); S.sc[0] += pt; S.sc[S.drawer] += 3; S.got.add(0); pls(); b.classList.add('ok'); PZ.sfx.ok(); PZ.fx.sparks(180, 540); PZ.pop(180, 500, '+' + pt); feed(`나 정답! +${pt}`, true);
        S.phase = 'wait'; $$('#bCho .pz-btn').forEach(x => x.disabled = x !== b);
        tmr.push(setTimeout(reveal, 1800));
      } else { b.classList.add('ng'); b.disabled = true; PZ.sfx.bad(); PZ.shake(b); }
    });
    function reveal() { clearT(); S.phase = 'end'; P.partial(P.prep(S.key, PZ.mkRnd(1), 0), 1); letters(99); PZ.banner(`정답: ${DR[S.key].ko}`, `${S.got.size}명이 맞혔어요`, 1400); tmr.push(setTimeout(next, 1800)); }
    function myTurn() {
      P.cover(''); P.clear(); P.on = true; $('#bCho').style.display = 'none'; $('#bLet').innerHTML = '';
      $('#bHint').innerHTML = `내 차례! <b>「${DR[S.key].ko}」</b>를 그려요 · 친구들 폰에 바로 보여요`;
      let shown = 0; S.phase = 'draw';
      P.onStroke = () => { shown++; if (shown === 2) feed(`2루수: ${DR[KEYS[(KEYS.indexOf(S.key) + 3) % KEYS.length]].ko}?`); if (shown === 3) { S.got.add(1); S.sc[1] += 8; S.sc[0] += 3; pls(); feed('1루수 정답! 🎉', true); PZ.sfx.coin(); } if (shown === 5) { S.got.add(3); S.sc[3] += 5; S.sc[0] += 3; pls(); feed('3루수 정답! 🎉', true); PZ.sfx.coin(); tmr.push(setTimeout(reveal, 1200)); } };
      stop = loop(ms => { setT(1 - ms / LIMIT); chip('bTm', Math.max(0, Math.ceil((LIMIT - ms) / 1000))); if (ms >= LIMIT) { reveal(); return false; } });
    }
    function result() {
      const rank = PL.map((n, i) => ({ n, s: S.sc[i], me: i === 0 })).sort((a, b) => b.s - a.s);
      PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/bk-win.webp)"></div><h2>대결 끝!</h2><ol>${rank.map((p, i) => `<li class="${p.me ? 'me' : ''}"><em>${i + 1}</em><span>${p.n}</span><b>${p.s}점</b></li>`).join('')}</ol><div class="row"><button class="pz-btn hot" data-a="go">한 판 더</button></div>`);
    }
    function demo(n) {
      start(31); clearT();
      if (n == 2) { S.rd = 1; next(); clearT(); P.on = true; P.color = COLS[1]; const r = PZ.mkRnd(9); P.strokes = P.prep('trophy', r, 1.3).slice(0, 4).map(s => ({ ...s, c: COLS[1] })); P.render(); S.got.add(1); S.sc = [6, 8, 3, 0]; pls(); feed('2루수: 컵?'); feed('1루수 정답! 🎉', true); setT(.64); chip('bTm', '19'); return; }
      S.key = 'glove'; S.drawer = 2; S.sc = [7, 10, 4, 3]; S.got = new Set([3]); pls(); guessTurn(); clearT();
      P.partial(P.prep('glove', PZ.mkRnd(4), 1.6).map((s, i) => ({ ...s, c: COLS[i % 3 + 1] })), .62); setT(.55); chip('bTm', '17'); letters(1);
      feed('1루수: 손?'); feed('3루수 정답! 🎉', true); $$('#bCho .pz-btn')[0].classList.add('ng');
    }
    return { build, start, demo };
  })();

  // =====================================================================
  // C · 부캉이가 그려요 — 혼자, 빨리 맞히기
  // =====================================================================
  const C = (() => {
    let S = null, P = null, setT = null, stop = null;
    const N = 10;
    function build() {
      chrome([['점수', 'cSc', '0'], ['문제', 'cQ', '1/10']]);
      $('#game').insertAdjacentHTML('beforeend', `<div class="qn" id="cQn"><b>1번째 그림</b>무엇일까요?</div><div class="pts" id="cPts">100<small>지금 맞히면</small></div><div class="owl" id="cOwl" style="top:88px"></div>`);
      P = Pad(150, 310); setT = tbar(466);
      $('#game').insertAdjacentHTML('beforeend', `<div class="cho" id="cCho" style="top:486px"></div><div class="hint" id="cHint" style="top:612px"></div>`);
    }
    function start(seed) { S = { r: PZ.mkRnd(seed || PZ.seed()), q: 0, sc: 0, hits: 0 }; S.list = PZ.shuffle(KEYS.slice(), S.r).sort((a, b) => DR[a].lv - DR[b].lv).slice(0, 16); S.list = PZ.shuffle(S.list.slice(0, N), S.r).sort((a, b) => DR[a].lv - DR[b].lv); ask(); }
    function ask() {
      stop && stop(); if (S.q >= N) return result();
      const key = S.list[S.q]; S.key = key; S.half = 0; S.phase = 'q';
      chip('cQ', `${S.q + 1}/${N}`); $('#cQn').innerHTML = `<b>${S.q + 1}번째 그림</b>${['', '쉬움', '보통', '작전 사인!'][DR[key].lv]}`;
      const strokes = P.prep(key, S.r, .8).map(s => ({ ...s, c: '#15204f' })), dur = 5200 + DR[key].lv * 1300;
      $('#cCho').innerHTML = choices(S.r, key).map(k => `<button class="pz-btn" data-a="cAns" data-k="${k}">${DR[k].ko}</button>`).join('');
      $('#cOwl').className = 'owl draw'; $('#cHint').textContent = '알겠으면 바로 톡!';
      stop = loop(ms => { const k = ms / dur; P.partial(strokes, Math.min(1, k)); S.pt = Math.round(Math.max(20, 100 - 80 * Math.min(1, k)) / (S.half ? 2 : 1)); setT(1 - Math.min(1, ms / (dur + 3000))); $('#cPts').innerHTML = `${S.pt}<small>지금 맞히면</small>`; if (k >= 1) $('#cOwl').className = 'owl'; if (ms > dur + 3000) { miss(); return false; } });
    }
    PZ.on('cAns', b => {
      if (!S || S.phase !== 'q') return;
      if (b.dataset.k === S.key) { stop(); S.phase = 'done'; S.sc += S.pt; S.hits++; chip('cSc', S.sc); b.classList.add('ok'); PZ.sfx.ok(); PZ.fx.sparks(b.offsetLeft + 80, 520); PZ.pop(180, 430, '+' + S.pt); $('#cOwl').className = 'owl win'; P.partial(P.prep(S.key, PZ.mkRnd(1), .8), 1); setTimeout(() => { S.q++; ask(); }, 1100); }
      else { b.classList.add('ng'); b.disabled = true; S.half = 1; PZ.sfx.bad(); PZ.shake(b); PZ.toast('땡! 점수 반으로', 700, true); }
    });
    function miss() { S.phase = 'done'; $('#cOwl').className = 'owl sad'; PZ.toast(`정답: ${DR[S.key].ko}`, 1100, true); $$('#cCho .pz-btn').forEach(x => { if (x.dataset.k === S.key) x.classList.add('ok'); }); setTimeout(() => { S.q++; ask(); }, 1400); }
    function result() {
      const best = PZ.best(S.sc); PZ.sfx.win(); PZ.fx.confetti();
      PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/bk-win.webp)"></div><h2>${S.hits}/${N} 맞혔어요!</h2><div class="big">${PZ.fmt(S.sc)}점</div><p>${best ? '🎉 내 최고 기록!' : '내 최고 ' + PZ.fmt(PZ.get('best', 0)) + '점'}</p><div class="row"><button class="pz-btn hot" data-a="go">다시 하기</button></div>`);
    }
    function demo() { start(12); stop(); S.q = 3; S.sc = 248; chip('cSc', 248); chip('cQ', '4/10'); S.key = 'trophy'; $('#cQn').innerHTML = '<b>4번째 그림</b>보통'; $('#cCho').innerHTML = choices(PZ.mkRnd(3), 'trophy').map(k => `<button class="pz-btn" data-k="${k}">${DR[k].ko}</button>`).join(''); P.partial(P.prep('trophy', PZ.mkRnd(2), .8).map(s => ({ ...s, c: '#15204f' })), .56); setT(.6); $('#cPts').innerHTML = '64<small>지금 맞히면</small>'; $('#cOwl').className = 'owl draw'; $('#cHint').textContent = '알겠으면 바로 톡!'; }
    return { build, start, demo };
  })();

  // =====================================================================
  // D · 사인 따라 그리기 — 기억해서 그리면 컴퓨터가 닮은 % 채점
  // =====================================================================
  const D = (() => {
    let S = null, P = null, setT = null, stop = null;
    const SH = [
      { n: '동그라미', s: [circ(50, 50, 38)] },
      { n: '세모', s: [pl(50, 12, 90, 84, 10, 84, 50, 12)] },
      { n: '번개', s: [pl(62, 6, 30, 52, 56, 52, 36, 94)] },
      { n: '하트', s: [pl(50, 88, 14, 52, 10, 34, 18, 18, 34, 14, 50, 30, 66, 14, 82, 18, 90, 34, 86, 52, 50, 88)] },
      { n: '물결', s: [pl(6, 50, 18, 32, 30, 50, 42, 68, 54, 50, 66, 32, 78, 50, 90, 68, 96, 58)] },
      { n: '별', s: [pl(50, 8, 74, 88, 10, 38, 90, 38, 26, 88, 50, 8)] },
      { n: '승리의 V', s: [pl(14, 14, 50, 88, 86, 14), pl(36, 40, 64, 40)] },
      { n: '홈 화살표', s: [pl(10, 50, 82, 50), pl(62, 28, 86, 50, 62, 72), circ(20, 22, 8)] },
      { n: '감독 사인 ㄹ', s: [pl(16, 14, 84, 14, 84, 46, 16, 46, 16, 84, 86, 84)] },
      { n: '다이아몬드', s: [pl(50, 8, 90, 50, 50, 92, 10, 50, 50, 8), circ(50, 50, 8)] }
    ];
    function build() {
      chrome([['단계', 'dLv', '1'], ['별', 'dSt', '0']]);
      $('#game').insertAdjacentHTML('beforeend', `<div class="dlv"><div class="cap"></div><p id="dSay">감독님 사인을 <b>잘 보세요!</b></p></div>`);
      P = Pad(146, 300); setT = tbar(452);
      $('#game').insertAdjacentHTML('beforeend', `<div class="meter" id="dM" style="top:468px"><div class="pc">--<small>%</small></div><p><b>준비</b>사인이 나오면 잘 기억해요</p></div><div class="big2" style="top:562px"><button class="pz-btn ghost" data-a="dClr" style="flex:.55">🗑 다시</button><button class="pz-btn hot" data-a="dOk" id="dOk">다 그렸어요!</button></div>`);
    }
    function start() { S = { lv: 0, stars: 0 }; show(); }
    async function show() {
      stop && stop(); const sh = SH[S.lv % SH.length], s0 = S; S.phase = 'show'; chip('dLv', S.lv + 1);
      P.on = false; P.clear(); P.cover('');
      $('#dSay').innerHTML = `${S.lv + 1}단계 · 사인 <b>「${sh.n}」</b>을 잘 보세요!`; meter(null, '보는 중', '사인이 곧 사라져요');
      const strokes = P.prep2(sh.s), see = Math.max(900, 2400 - S.lv * 150);
      await new Promise(res => { stop = loop(ms => { P.partial(strokes, Math.min(1, ms / 1000)); setT(1 - ms / (1000 + see)); if (ms > 1000 + see) { res(); return false; } }); });
      if (S !== s0) return;
      P.clear(); P.on = true; S.phase = 'draw'; PZ.sfx.swish();
      $('#dSay').innerHTML = '사라졌어요! <b>기억해서 똑같이</b> 그려요'; meter(null, '그리는 중', '크기 · 위치는 상관없어요'); setT(0);
    }
    function meter(p, t, s) { $('#dM').innerHTML = `<div class="pc">${p == null ? '--' : p}<small>%</small></div><p><b>${t}</b>${s}</p>`; }
    PZ.on('dClr', () => { if (S && S.phase === 'draw') P.clear(); });
    PZ.on('dOk', () => {
      if (!S) return; if (S.phase === 'done') { S.lv++; return show(); }
      if (S.phase !== 'draw') return; if (P.ink < 40) return PZ.toast('조금 더 그려요', 800, true);
      const sh = SH[S.lv % SH.length], user = P.strokes.map(s => s.p), tpl = P.prep2(sh.s).map(s => s.p);
      const pct = match(user, tpl), st = pct >= 85 ? 3 : pct >= 70 ? 2 : pct >= 50 ? 1 : 0;
      S.stars += st; chip('dSt', S.stars); S.phase = 'done'; P.on = false;
      overlay(user, tpl);
      meter(pct, `${'★'.repeat(st)}${'☆'.repeat(3 - st)}`, st >= 2 ? '아주 비슷해요!' : st ? '조금 달라요' : '다시 도전!');
      if (st >= 2) { PZ.sfx.win(); PZ.fx.confetti(40); } else if (st) PZ.sfx.ok(); else PZ.sfx.bad();
      $('#dSay').innerHTML = '초록 선이 <b>진짜 사인</b>이에요'; $('#dOk').textContent = '다음 단계 ▶';
    });
    // 내 그림 위에 진짜 사인을 크기 · 위치를 맞춰 초록으로 겹쳐 보여 줌
    function overlay(user, tpl) {
      const nu = norm(user), bu = nu.box, nt = norm(tpl);
      P.render(ctx => { for (const s of nt.strokes) P.line(s.map(([x, y]) => [bu.cx + x * bu.s, bu.cy + y * bu.s]), '#14a04a', 7, .45); });
    }
    // 점 구름 비교: 둘 다 같은 개수로 고르게 뽑아 크기 · 위치를 맞춘 뒤, 서로 가장 가까운 점까지 평균 거리
    function cloud(strokes, n) { const tot = strokes.reduce((a, s) => a + len(s), 0) || 1, o = []; for (const s of strokes) { const k = Math.max(2, Math.round(n * len(s) / tot)); const r = resample(s, Math.max(.5, len(s) / (k - 1))); o.push(...r); } return o; }
    function norm(strokes) {
      const pts = strokes.flat(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      const s = Math.max(x1 - x0, y1 - y0) || 1, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      return { strokes: strokes.map(st => st.map(([x, y]) => [(x - cx) / s, (y - cy) / s])), box: { s, cx, cy } };
    }
    function match(a, b) {
      const A1 = cloud(norm(a).strokes, 96), B1 = cloud(norm(b).strokes, 96);
      const near = (p, Q) => { let m = 1e9; for (const q of Q) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
      const d1 = A1.reduce((t, p) => t + near(p, B1), 0) / A1.length, d2 = B1.reduce((t, p) => t + near(p, A1), 0) / B1.length, d = Math.max(d1, d2);
      return Math.max(0, Math.min(100, Math.round(100 * (1 - (d - .025) / .16))));
    }
    function demo(n) {
      start(); stop(); S.lv = 3; S.stars = 7; chip('dLv', 4); chip('dSt', 7);
      if (n == 2) { P.partial(P.prep2(SH[3].s), 1); $('#dSay').innerHTML = '4단계 · 사인 <b>「하트」</b>을 잘 보세요!'; meter(null, '보는 중', '사인이 곧 사라져요'); setT(.4); return; }
      P.cover(''); P.on = true; S.phase = 'draw';
      const r = PZ.mkRnd(8); P.strokes = SH[3].s.map(st => ({ p: resample(st, 2).map(([x, y], i) => [60 + x * 2.2 + Math.sin(i * .3) * 3 + (r() - .5) * 2, 52 + y * 2.2 + Math.cos(i * .25) * 3]), c: COLS[0], w: 6 })); P.ink = 500;
      ST.querySelector('#dOk').click();
    }
    return { build, start, demo, match, SH };
  })();
  // ---------- 시작 ----------
  const G = { a: A, b: B, c: C, d: D }[V];
  side(); G.build();
  PZ.on('how', () => how(false));
  PZ.on('go', () => { PZ.close(); G.start(); });
  if (PZ.demo) G.demo(PZ.demo); else how(true);
  function onBack() { if (PZ.isOpen()) { PZ.close(); return true; } return false; }
  window.__sk = { V, A, B, C, D, DR };
})();
