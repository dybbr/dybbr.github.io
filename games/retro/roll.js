// [D42-02] 물리 퍼즐(공 굴리기) 시안 4가지 (games/retro/roll.js) — 공통 퍼즐 틀 games/pzkit 위에
//   ?v=a 판자 놓기 (판자를 끌어다 놓고 돌려서 길 만들기)   ?v=b 선 그리기 (손가락으로 길 그리기, 잉크 제한)
//   ?v=c 기울이기 (경기장을 좌우로 기울여 공을 홈 플레이트에 멈추기)   ?v=d 흙벽돌 빼기 (톡 눌러 부수면 공이 굴러감)
//   물리 계산은 라이브러리 없이 이 파일에서 직접 (공 하나 + 벽 · 판자 · 벽돌). 1/240초씩 나눠 계산해 폰에서도 가벼움.
//   ?lv=N 단계, ?demo=1 · 2 캡처용 장면. window.__rl.sim(...) 으로 풀이 검사
(function () {
  'use strict';
  const QS = PZ.QS, VS = ['a', 'b', 'c', 'd'];
  const V = VS.includes(QS.get('v')) ? QS.get('v') : 'a';
  const INFO = {
    a: { en: 'PLANK BUILDER', ko: '판자 놓기', short: '판자놓기', icon: '🪵', genre: '배치 퍼즐', hero: '../crossing/assets/bk-idle.webp',
      how: ['투수가 놓은 공이 <b>포수 미트</b>까지 굴러가게 길을 만들어요.', '아래 <b>판자 칸</b>에서 판자를 끌어다 놓아요. 놓은 판자도 끌어서 옮겨요.', '<b>⟲ ⟳</b>로 판자 기울기를 바꾸고, <b>▶ 굴리기</b>!', '가는 길의 <b>별 3개</b>를 다 모으면 ★★★. 안 되면 ■ 멈추고 고쳐요.'],
      pro: ['정답이 여러 개 → <b>내 방법</b>으로 푸는 재미, 실패해도 판자만 고치면 됨', '판자 개수 · 기울기가 정해져 있어 <b>단계를 만들기 쉽고</b> 정답 검사도 컴퓨터로', '공이 굴러가는 걸 지켜보는 <b>「됐다!」 순간</b>이 큼', '폰 성능을 거의 안 탐 (공 1개만 계산)'],
      con: ['판자 끌기 · 돌리기가 <b>유아에겐 조금 어려움</b> (돌리기 버튼 필요)', '속도감은 없음 — 생각하는 게임', '단계마다 사람이 만들어야 함 (완성판 30단계 목표)'],
      vs: '같은 단계를 동시에 → <b>먼저 미트에 넣은 사람</b> 1등. 별 개수로 동점 가르기.' },
    b: { en: 'DRAW THE PATH', ko: '선 그리기', short: '선그리기', icon: '✏️', genre: '그리기 퍼즐', hero: '../crossing/assets/bk-mega.webp',
      how: ['손가락으로 <b>선을 그리면</b> 공이 굴러갈 길이 돼요.', '잉크는 정해져 있어요. <b>짧게 그릴수록</b> 별이 더 커요.', '<b>▶ 굴리기</b>를 누르면 공이 떨어져요.', '미트에 들어가면 성공! 별도 모아요. <b>↶</b>로 마지막 선 지우기.'],
      pro: ['설명이 거의 필요 없을 만큼 <b>가장 직관적</b> — 유아도 쭉 그으면 됨', '정답이 무궁무진, 엉뚱한 풀이도 통함', 'A(판자 놓기)와 <b>같은 단계</b>를 그대로 씀 → 만들 양 절반', '잉크를 적게 쓴 순위로 <b>「누가 더 짧게?」</b> 겨루기 좋음'],
      con: ['너무 쉽게 풀리는 단계가 생김 → 잉크 · 그리기 금지 구역으로 조절', '선을 공 위에 바로 그으면 이상하게 튐 → 공 근처는 그리기 막음', '손가락이 화면을 가려 정밀하게 그리기 어려움'],
      vs: '같은 단계를 동시에 → <b>성공 + 잉크 적게 쓴 순</b>. 끝나면 모두의 선을 겹쳐 보기.' },
    c: { en: 'TILT THE FIELD', ko: '기울이기', short: '기울이기', icon: '📐', genre: '조작 · 균형', hero: '../catch/assets/bk-catch.webp',
      how: ['경기장 전체를 <b>◀ ▶ 꾹 누르기</b>(또는 폰 기울이기)로 기울여요.', '공이 굴러 내려가 <b>홈 플레이트 위에 멈추면</b> 성공!', '<b>빨간 아웃 줄</b>에 닿으면 아웃. 너무 빠르면 지나쳐요.', '별을 모으고 <b>빨리 들어올수록</b> 기록이 좋아요.'],
      pro: ['버튼 2개뿐이라 <b>조작이 가장 쉬움</b>, 폰 기울이기도 됨', '시간 기록이라 <b>팀 순위(rank.js)</b>에 바로 연결', '실시간 조작이라 4가지 중 <b>가장 손맛</b>이 있음'],
      con: ['퍼즐보다 <b>손 조작 게임</b>에 가까움 (원래 「판자 놓기」 아이디어와 다름)', '폰 기울이기는 아이폰에서 <b>허락 창</b>이 한 번 뜸', '화면 전체가 돌아가 <b>어지러울</b> 수 있음 → 최대 30도로 제한'],
      vs: '같은 단계를 동시에 → <b>빠른 시간</b> 순. 아웃되면 처음 자리에서 다시 (시간은 계속).' },
    d: { en: 'BREAK THE BLOCKS', ko: '흙벽돌 빼기', short: '벽돌빼기', icon: '🧱', genre: '순서 퍼즐', hero: '../crossing/assets/bk-hit.webp',
      how: ['공이 <b>흙벽돌</b> 위에 올라가 있어요. 벽돌을 톡 누르면 부서져요.', '<b>쇠벽돌</b>은 안 부서져요. 공은 늘 아래로 굴러요.', '어느 벽돌을 <b>어떤 순서</b>로 부술지 생각해서 공을 미트로!', '<b>적게 눌러서</b> 넣을수록 ★이 많아요. 막히면 ↺ 처음부터.'],
      pro: ['한 번 <b>톡</b>이 전부라 유아 · 어르신도 바로 함', '「무엇을 먼저?」 <b>순서를 생각</b>하는 진짜 퍼즐 맛', '판자 · 선보다 <b>단계 만들기가 쉽고</b> 결과가 늘 같아 공정함'],
      con: ['정답이 거의 하나라 <b>자유도는 A · B보다 낮음</b>', '벽돌이 떠 있는 모양이라 <b>물리 느낌은 약함</b> (벽돌은 안 떨어짐)', '단계가 쉬우면 금방 끝남 → 함정 벽돌 · 시간 차 장치 필요'],
      vs: '같은 단계를 동시에 → <b>적게 누른 순, 같으면 빠른 순</b>.' }
  };
  PZ.boot({ id: 'roll', storage: 'rlp', bg: { night: '../homerun/assets/diamond_t.webp' }, onBack });
  const ST = PZ.stage, $ = s => ST.querySelector(s), $$ = s => [...ST.querySelectorAll(s)];
  const I = INFO[V];
  document.title = I.ko + ' (공 굴리기 시안 ' + V.toUpperCase() + ') · 대연초 야구부 게임';
  const CW = 360, CH = 466, R = 11;

  // =====================================================================
  // 단계 — 좌표는 경기장(360×466) 기준. w: 쇠 벽 [x1,y1,x2,y2], goal: 미트 가운데, st: 별
  // =====================================================================
  const LV_AB = [
    { n: '첫 굴리기', ball: [56, 30], w: [[16, 62, 150, 104]], goal: [70, 404], st: [[184, 103], [172, 191], [81, 291]], boards: 1, ink: 200 },
    { n: '지그재그', ball: [306, 30], w: [[350, 64, 236, 98], [150, 210, 150, 330]], goal: [62, 404], st: [[187, 120], [78, 174], [40, 309]], boards: 2, ink: 280 },
    { n: '담장 넘기', ball: [44, 30], w: [[10, 62, 118, 112], [200, 120, 200, 466]], goal: [298, 404], st: [[161, 104], [257, 153], [288, 282]], boards: 1, ink: 200 }
  ];
  const LV_C = [
    { n: '세 층 내려가기', ball: [40, 96], w: [[10, 130, 262, 130], [98, 250, 350, 250], [10, 370, 262, 370]], goal: [178, 370], out: [[214, 370, 262, 370]], st: [[160, 112], [230, 232], [80, 352]] },
    { n: '좁은 길', ball: [320, 96], w: [[100, 130, 350, 130], [10, 222, 220, 222], [10, 222, 10, 190], [140, 318, 350, 318], [10, 410, 300, 410]], goal: [110, 410], out: [[10, 410, 62, 410], [300, 318, 350, 318]], st: [[230, 112], [90, 204], [240, 300]] }
  ];
  const LV_D = [
    { n: '톡 하고 데굴', ball: [96, 108], w: [[30, 290, 270, 372], [20, 150, 20, 290]], blocks: [[66, 120, 64, 26, 'd'], [196, 300, 26, 48, 'd'], [140, 200, 70, 26, 'i']], goal: [304, 404], par: 2 },
    { n: '두 층 내려가기', ball: [264, 80], w: [[340, 210, 120, 270], [36, 320, 240, 390], [20, 200, 20, 320]], blocks: [[236, 92, 60, 24, 'd'], [60, 252, 60, 24, 'd'], [40, 276, 24, 44, 'd'], [150, 120, 26, 56, 'i']], goal: [296, 412], par: 2 }
  ];

  // =====================================================================
  // 물리 — 공 하나 vs 선분(두께 있음) · 상자
  // =====================================================================
  const Phys = (() => {
    const G = 1100, E = .28, DT = 1 / 240;
    function segHit(b, s) {
      const ax = s[0], ay = s[1], bx = s[2], by = s[3], t = s[4] || 5, dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
      let k = ((b.x - ax) * dx + (b.y - ay) * dy) / L2; k = k < 0 ? 0 : k > 1 ? 1 : k;
      const qx = ax + dx * k, qy = ay + dy * k; return push(b, qx, qy, R + t, s[5]);
    }
    function boxHit(b, x, y, w, h) {
      const qx = Math.max(x, Math.min(b.x, x + w)), qy = Math.max(y, Math.min(b.y, y + h));
      if (qx === b.x && qy === b.y) { // 공 가운데가 상자 안 (거의 없음): 가까운 면으로
        const d = [b.x - x, x + w - b.x, b.y - y, y + h - b.y], m = Math.min(...d);
        if (m === d[0]) b.x = x - R; else if (m === d[1]) b.x = x + w + R; else if (m === d[2]) b.y = y - R; else b.y = y + h + R; return true;
      }
      return push(b, qx, qy, R, 0);
    }
    function push(b, qx, qy, rr, bounce) {
      let nx = b.x - qx, ny = b.y - qy; const d2 = nx * nx + ny * ny; if (d2 >= rr * rr) return false;
      const d = Math.sqrt(d2) || .001; nx /= d; ny /= d;
      b.x = qx + nx * rr; b.y = qy + ny * rr;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) { const e = bounce || E; b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; if (-vn > 160) b.hit = Math.max(b.hit || 0, -vn); }
      // 구름 마찰 (아주 조금)
      const tx = -ny, ty = nx, vt = b.vx * tx + b.vy * ty; b.vx -= vt * tx * .0016; b.vy -= vt * ty * .0016;
      b.ground = true; return true;
    }
    // w: 선분 목록 [x1,y1,x2,y2,두께,튐], bx: 상자 목록 [x,y,w,h], gx,gy: 중력 방향
    function step(b, w, bx, gx = 0, gy = 1) {
      b.ground = false; b.vx += G * gx * DT; b.vy += G * gy * DT;
      const sp = Math.hypot(b.vx, b.vy); if (sp > 1300) { b.vx *= 1300 / sp; b.vy *= 1300 / sp; }
      b.x += b.vx * DT; b.y += b.vy * DT;
      for (let it = 0; it < 2; it++) { for (const s of w) segHit(b, s); for (const q of bx) boxHit(b, q[0], q[1], q[2], q[3]); }
      b.rot += (b.vx * DT) / R;
    }
    // 미트(골) 컵 벽: 왼쪽 · 오른쪽 · 바닥
    const cup = ([x, y]) => [[x - 36, y - 18, x - 27, y + 24, 4], [x + 36, y - 18, x + 27, y + 24, 4], [x - 28, y + 26, x + 28, y + 26, 4]];
    const inCup = (b, [x, y]) => Math.abs(b.x - x) < 26 && b.y > y - 16 && b.y < y + 28;
    return { step, cup, inCup, DT };
  })();

  // 판을 끝까지 돌려 보기 (풀이 검사 · 시제품 확인용): 결과 { win, stars, t }
  function sim(lv, extra, opt = {}) {
    const b = { x: lv.ball[0], y: lv.ball[1], vx: 0, vy: 0, rot: 0 }, w = lv.w.map(s => [...s, 5]).concat(Phys.cup(lv.goal), extra || []);
    const got = new Set(); let t = 0, still = 0, inT = 0;
    for (; t < (opt.max || 12); t += Phys.DT) {
      Phys.step(b, w, []);
      (lv.st || []).forEach((s, i) => { if (Math.hypot(b.x - s[0], b.y - s[1]) < R + 12) got.add(i); });
      if (Phys.inCup(b, lv.goal)) { if ((inT += Phys.DT) > .25) return { win: true, stars: got.size, t, b }; } else inT = 0;
      if (b.y > CH + 40 || b.x < -40 || b.x > CW + 40) return { win: false, why: 'out', stars: got.size, t, b };
      if (Math.hypot(b.vx, b.vy) < 6) { if ((still += Phys.DT) > 1.5) return { win: false, why: 'stuck', stars: got.size, t, b }; } else still = 0;
    }
    return { win: false, why: 'time', stars: got.size, t, b };
  }

  // =====================================================================
  // 그리기
  // =====================================================================
  const IMG = {}; ['../crossing/assets/ball.webp', '../catch/assets/mitt0.webp', '../catch/assets/mitt1.webp', '../crossing/assets/plate.webp', '../crossing/assets/t-dirt.jpg'].forEach(u => { const i = new Image(); i.src = u; i.onload = () => F && F.draw && F.draw(); IMG[u.split('/').pop().split('.')[0]] = i; });
  let F = null;
  function field() {
    const el = document.createElement('div'); el.className = 'fld'; el.innerHTML = '<canvas></canvas>'; $('#game').append(el);
    const cv = el.querySelector('canvas'), ctx = cv.getContext('2d'), dpr = Math.min(3, (devicePixelRatio || 1) * (PZ.scale || 1));
    cv.width = CW * dpr; cv.height = CH * dpr;
    F = { el, cv, ctx, dpr }; return F;
  }
  function bg(ctx) {
    ctx.setTransform(F.dpr, 0, 0, F.dpr, 0, 0); ctx.clearRect(0, 0, CW, CH);
    const g = ctx.createLinearGradient(0, 0, 0, CH); g.addColorStop(0, '#0a1440d9'); g.addColorStop(1, '#06102ee6'); ctx.fillStyle = g; ctx.fillRect(0, 0, CW, CH);
    ctx.strokeStyle = '#ffffff0d'; ctx.lineWidth = 1; ctx.beginPath(); for (let x = 0; x <= CW; x += 24) { ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, CH); } for (let y = 0; y <= CH; y += 24) { ctx.moveTo(0, y + .5); ctx.lineTo(CW, y + .5); } ctx.stroke();
  }
  function seg(ctx, s, kind, sel) {
    ctx.lineCap = 'round';
    if (kind === 'iron') { ctx.strokeStyle = '#1c2233'; ctx.lineWidth = 13; line(ctx, s); ctx.strokeStyle = '#8f9bb3'; ctx.lineWidth = 9; line(ctx, s); ctx.strokeStyle = '#d6deec'; ctx.lineWidth = 2; ctx.save(); ctx.translate(0, -2); line(ctx, s); ctx.restore(); }
    else if (kind === 'board') { if (sel) { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 20; ctx.globalAlpha = .45; line(ctx, s); ctx.globalAlpha = 1; } ctx.strokeStyle = '#4a2a0c'; ctx.lineWidth = 14; line(ctx, s); ctx.strokeStyle = '#d9954a'; ctx.lineWidth = 10; line(ctx, s); ctx.strokeStyle = '#f7c98d'; ctx.lineWidth = 2.5; ctx.save(); ctx.translate(0, -2.5); line(ctx, s); ctx.restore(); if (sel) { ctx.fillStyle = '#ffd23f'; [[s[0], s[1]], [s[2], s[3]]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); }); } }
    else if (kind === 'out') { ctx.strokeStyle = '#ff3b6b'; ctx.lineWidth = 9; ctx.setLineDash([8, 6]); line(ctx, s); ctx.setLineDash([]); ctx.shadowColor = '#ff3b6b'; ctx.shadowBlur = 10; ctx.lineWidth = 3; line(ctx, s); ctx.shadowBlur = 0; }
  }
  function line(ctx, s) { ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); ctx.stroke(); }
  function star(ctx, x, y, r, t) { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 2) * .25); ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 12; ctx.fillStyle = '#ffd23f'; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * .45 : r; ctx.lineTo(Math.cos(a) * k, Math.sin(a) * k); } ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = '#a86a00'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore(); }
  function ball(ctx, b, trail) {
    if (trail) { trail.forEach((p, i) => { ctx.globalAlpha = i / trail.length * .35; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p[0], p[1], R * (.4 + i / trail.length * .5), 0, 7); ctx.fill(); }); ctx.globalAlpha = 1; }
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot); ctx.shadowColor = '#0009'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
    if (IMG.ball.complete && IMG.ball.naturalWidth) ctx.drawImage(IMG.ball, -R - 1, -R - 1, R * 2 + 2, R * 2 + 2); else { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  function mitt(ctx, [x, y], full) { const im = full ? IMG.mitt1 : IMG.mitt0; if (im.complete && im.naturalWidth) { ctx.save(); ctx.shadowColor = '#000a'; ctx.shadowBlur = 10; ctx.drawImage(im, x - 40, y - 30, 80, 78); ctx.restore(); } }
  function start(ctx, [x, y], t) { ctx.save(); ctx.strokeStyle = '#ffffff88'; ctx.setLineDash([4, 4]); ctx.lineDashOffset = -t * 20; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, R + 6, 0, 7); ctx.stroke(); ctx.restore(); }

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
    document.getElementById('sideL').innerHTML = `<div class="card2"><h3>공 굴리기 퍼즐 · 시안 고르기</h3><div class="tabs2">${VS.map(v => `<a href="?v=${v}" class="${v === V ? 'on' : ''}">${INFO[v].icon} ${v.toUpperCase()} ${INFO[v].short}</a>`).join('')}</div></div>
      <div class="card2"><h3>${I.icon} 하는 법 · ${I.genre}</h3><ul>${li(I.how)}</ul></div>`;
    document.getElementById('sideR').innerHTML = `<div class="card2"><h3>장점</h3><ul class="pro">${li(I.pro)}</ul></div><div class="card2"><h3>단점</h3><ul class="con">${li(I.con)}</ul></div><div class="card2"><h3>🤝 대결 · 순위 (완성판)</h3><p>${I.vs}</p></div>`;
  }
  function how(first) {
    PZ.modal(`<div class="hero" style="background-image:url(${I.hero})"></div><h2>${I.icon} ${I.ko}</h2><p style="color:var(--sub);margin:-2px 0 0">시안 ${V.toUpperCase()} · ${I.genre}</p>
      <ol class="gl">${I.how.map((x, i) => `<li><i>${i + 1}</i><span>${x}</span></li>`).join('')}</ol>
      <div class="row"><button class="pz-btn hot" data-a="${first ? 'go' : 'close'}">${first ? '▶ 시작' : '알겠어요!'}</button></div>`);
  }
  const chip = (id, v) => { const el = ST.querySelector('#' + id); if (el) el.textContent = v; };
  const say = h => { $('#say').innerHTML = h; };
  function win(stars, sub, next) {
    PZ.sfx.win(); PZ.fx.confetti(80); PZ.cheer(.35);
    setTimeout(() => PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/bk-win.webp)"></div><h2>미트에 쏙!</h2><div class="big">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div><p>${sub}</p>
      <div class="row"><button class="pz-btn ghost" data-a="again">다시</button><button class="pz-btn hot" data-a="next">${next ? '다음 단계 ▶' : '처음 단계부터'}</button></div>`), 700);
  }
  // 그리기 · 돌리기 반복 (게임마다 tick)
  let raf = 0, last = 0, acc = 0;
  function run(tick) { cancelAnimationFrame(raf); last = PZ.now(); acc = 0; const f = () => { const n = PZ.now(); acc = Math.min(.1, acc + (n - last) / 1000); last = n; let k = 0; while (acc >= Phys.DT && k++ < 40) { if (tick(Phys.DT) === false) { acc = 0; break; } acc -= Phys.DT; } G.draw(n / 1000); raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); }

  // =====================================================================
  // A 판자 놓기 · B 선 그리기 — 같은 단계, 길 만드는 방법만 다름
  // =====================================================================
  const AB = (() => {
    let S = null;
    const BL = 104; // 판자 길이
    function build() {
      chrome([['단계', 'lv', '1/3'], ['별', 'stc', '0/3']]); field();
      $('#game').insertAdjacentHTML('beforeend', `<div class="say" id="say"></div>` + (V === 'a'
        ? `<div class="bar"><div class="tray" id="tray"><small>판자</small><i></i><b id="trayN">1</b></div><button class="pz-btn ghost sq" data-a="rotL" id="rotL">⟲</button><button class="pz-btn ghost sq" data-a="rotR" id="rotR">⟳</button><button class="pz-btn hot go" data-a="play" id="play">▶ 굴리기</button></div>`
        : `<div class="bar"><div class="ink"><small id="inkT">잉크</small><i><u id="inkU"></u></i></div><button class="pz-btn ghost sq" data-a="undo">↶</button><button class="pz-btn hot go" data-a="play" id="play" style="flex:.9">▶ 굴리기</button></div>`));
      input();
    }
    function load(n) {
      const lv = LV_AB[(n + LV_AB.length) % LV_AB.length];
      S = { n: (n + LV_AB.length) % LV_AB.length, lv, boards: [], lines: [], cur: null, sel: -1, run: false, b: null, got: new Set(), trail: [] };
      reset(); chip('lv', `${S.n + 1}/${LV_AB.length}`); hud();
      say(V === 'a' ? `${S.n + 1}단계 「${lv.n}」 · 판자 <b>${lv.boards}개</b>로 미트까지!` : `${S.n + 1}단계 「${lv.n}」 · <b>선을 그려</b> 미트까지 길을 만들어요`);
      run(tick);
    }
    function reset() { S.b = { x: S.lv.ball[0], y: S.lv.ball[1], vx: 0, vy: 0, rot: 0 }; S.run = false; S.got = new Set(); S.trail = []; S.inT = 0; S.still = 0; S.done = false; const p = $('#play'); if (p) { p.textContent = '▶ 굴리기'; p.classList.add('hot'); p.classList.remove('cy'); } hud(); }
    function walls() { const w = S.lv.w.map(s => [...s, 5]).concat(Phys.cup(S.lv.goal)); S.boards.forEach(s => w.push([...s, 6])); S.lines.forEach(l => { for (let i = 1; i < l.length; i++) w.push([l[i - 1][0], l[i - 1][1], l[i][0], l[i][1], 3.5]); }); return w; }
    function inkUsed() { return S.lines.reduce((a, l) => { let L = 0; for (let i = 1; i < l.length; i++) L += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); return a + L; }, 0) + (S.cur ? len(S.cur) : 0); }
    function len(l) { let L = 0; for (let i = 1; i < l.length; i++) L += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); return L; }
    function hud() {
      chip('stc', `${S.got.size}/3`);
      if (V === 'a') { const left = S.lv.boards - S.boards.length; $('#trayN').textContent = left; $('#tray').classList.toggle('empty', !left); $('#rotL').disabled = $('#rotR').disabled = S.sel < 0 || S.run; }
      else { const u = inkUsed(), k = Math.max(0, 1 - u / S.lv.ink); $('#inkU').style.transform = `scaleX(${k})`; $('#inkT').textContent = `잉크 ${Math.round(k * 100)}% 남음`; }
    }
    let W = null;
    function tick(dt) {
      if (!S || !S.run || S.done) return false;
      if (!W) W = walls();
      Phys.step(S.b, W, []); const b = S.b;
      if (b.hit) { if (b.hit > 260) PZ.sfx.thud(); b.hit = 0; }
      S.lv.st.forEach((s, i) => { if (!S.got.has(i) && Math.hypot(b.x - s[0], b.y - s[1]) < R + 12) { S.got.add(i); PZ.sfx.coin(); PZ.fx.sparks(s[0], s[1] + 90, 14); hud(); } });
      if (Phys.inCup(b, S.lv.goal)) { if ((S.inT += dt) > .25) { S.done = true; PZ.vib(30); const nx = S.n + 1 < LV_AB.length; win(S.got.size, V === 'b' ? `잉크 ${Math.round(inkUsed())} 사용` : `판자 ${S.boards.length}개 사용`, nx); return false; } } else S.inT = 0;
      if (b.y > CH + 40 || b.x < -40 || b.x > CW + 40) { fail('공이 떨어졌어요'); return false; }
      if (Math.hypot(b.vx, b.vy) < 6) { if ((S.still += dt) > 1.5) { fail('공이 멈췄어요'); return false; } } else S.still = 0;
      if ((S.tc = (S.tc || 0) + 1) % 6 === 0) { S.trail.push([b.x, b.y]); if (S.trail.length > 12) S.trail.shift(); }
    }
    function fail(t) { S.done = true; PZ.sfx.bad(); PZ.toast(t, 1100, true); setTimeout(() => { if (S.done) { reset(); run(tick); } }, 1100); }
    function draw(t) {
      if (!F || !S) return; const ctx = F.ctx; bg(ctx);
      S.lv.w.forEach(s => seg(ctx, s, 'iron'));
      S.lines.concat(S.cur ? [S.cur] : []).forEach(l => { if (l.length < 2) return; ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; ctx.shadowColor = '#38e8ff'; ctx.shadowBlur = 10; ctx.strokeStyle = '#e9fbff'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(l[0][0], l[0][1]); l.forEach(p => ctx.lineTo(p[0], p[1])); ctx.stroke(); ctx.restore(); });
      S.boards.forEach((s, i) => seg(ctx, s, 'board', i === S.sel && !S.run));
      if (!S.run) start(ctx, S.lv.ball, t);
      S.lv.st.forEach((s, i) => { if (!S.got.has(i)) star(ctx, s[0], s[1], 12, t + i); });
      mitt(ctx, S.lv.goal, S.done && S.inT > 0);
      ball(ctx, S.b, S.run ? S.trail : null);
    }
    function input() {
      const el = F.el; let drag = null;
      const P = e => PZ.local(e, el);
      el.addEventListener('pointerdown', e => {
        if (!S || S.run) return; e.preventDefault(); el.setPointerCapture(e.pointerId); const p = P(e);
        if (V === 'a') {
          let best = -1, bd = 22; S.boards.forEach((s, i) => { const d = dSeg(p.x, p.y, s); if (d < bd) { bd = d; best = i; } });
          S.sel = best; if (best >= 0) { drag = { i: best, x: p.x, y: p.y }; PZ.sfx.pick(); } hud();
        } else {
          if (Math.hypot(p.x - S.lv.ball[0], p.y - S.lv.ball[1]) < 34) return PZ.toast('공 바로 옆은 안 돼요', 800, true);
          if (inkUsed() >= S.lv.ink) return PZ.toast('잉크를 다 썼어요', 800, true);
          S.cur = [[p.x, p.y]];
        }
      });
      el.addEventListener('pointermove', e => {
        const p = P(e);
        if (drag) { const s = S.boards[drag.i], dx = p.x - drag.x, dy = p.y - drag.y; s[0] += dx; s[2] += dx; s[1] += dy; s[3] += dy; drag.x = p.x; drag.y = p.y; }
        if (S && S.cur) { const l = S.cur[S.cur.length - 1]; if (Math.hypot(p.x - l[0], p.y - l[1]) > 7 && inkUsed() < S.lv.ink) { S.cur.push([p.x, p.y]); hud(); } }
      });
      const up = () => { drag = null; if (S && S.cur) { if (S.cur.length > 1) { S.lines.push(S.cur); PZ.sfx.pick(); } S.cur = null; hud(); } };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
      if (V === 'a') {
        // 판자 칸에서 끌어 오기
        const tray = $('#tray');
        tray.addEventListener('pointerdown', e => {
          if (!S || S.run || S.boards.length >= S.lv.boards) return; e.preventDefault();
          const s = [0, 0, 0, 0]; S.boards.push(s); S.sel = S.boards.length - 1; PZ.sfx.pick();
          const mv = ev => { const p = PZ.local(ev, el), a = -.35; s[0] = p.x - Math.cos(a) * BL / 2; s[1] = p.y - 40 - Math.sin(a) * BL / 2; s[2] = p.x + Math.cos(a) * BL / 2; s[3] = p.y - 40 + Math.sin(a) * BL / 2; };
          mv(e); hud();
          const end = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', end); if (s[1] > CH - 10 && s[3] > CH - 10) { S.boards.pop(); S.sel = -1; } hud(); };
          addEventListener('pointermove', mv); addEventListener('pointerup', end);
        });
      }
    }
    function dSeg(x, y, s) { const dx = s[2] - s[0], dy = s[3] - s[1], L2 = dx * dx + dy * dy || 1; let k = ((x - s[0]) * dx + (y - s[1]) * dy) / L2; k = Math.max(0, Math.min(1, k)); return Math.hypot(x - s[0] - dx * k, y - s[1] - dy * k); }
    function rot(a) { if (S.sel < 0 || S.run) return; const s = S.boards[S.sel], cx = (s[0] + s[2]) / 2, cy = (s[1] + s[3]) / 2, ang = Math.atan2(s[3] - s[1], s[2] - s[0]) + a; s[0] = cx - Math.cos(ang) * BL / 2; s[1] = cy - Math.sin(ang) * BL / 2; s[2] = cx + Math.cos(ang) * BL / 2; s[3] = cy + Math.sin(ang) * BL / 2; }
    PZ.on('rotL', () => rot(-Math.PI / 12)); PZ.on('rotR', () => rot(Math.PI / 12));
    PZ.on('undo', () => { if (!S || S.run) return; S.lines.pop(); hud(); });
    PZ.on('play', b => { if (!S) return; if (S.run) { reset(); run(tick); return; } W = null; S.run = true; S.sel = -1; b.textContent = '■ 멈추기'; b.classList.remove('hot'); b.classList.add('cy'); hud(); run(tick); });
    PZ.on('again', () => { PZ.close(); reset(); run(tick); });
    PZ.on('next', () => { PZ.close(); load(S.n + 1); });
    function begin() { load(+(QS.get('lv') || 1) - 1); }
    // 풀이 (시제품 확인용)
    const SOL = [[[162, 220, 252, 168]], [[110, 159, 214, 166], [82, 115, 180, 82]], [[118, 128, 222, 125]]];
    function demo(n) {
      load(n == 2 ? 1 : 0);
      if (V === 'a') { S.boards = SOL[S.n].map(s => s.slice()); S.sel = 0; }
      else S.lines = SOL[S.n].map(s => { const o = []; for (let i = 0; i <= 8; i++) o.push([s[0] + (s[2] - s[0]) * i / 8, s[1] + (s[3] - s[1]) * i / 8 + Math.sin(i / 8 * Math.PI) * 6]); return o; });
      hud();
      if (n == 1) { // 굴러가는 중간 장면
        W = null; S.run = true; W = walls(); for (let i = 0; i < 240 * 1.1; i++) { Phys.step(S.b, W, []); S.lv.st.forEach((s, k) => { if (Math.hypot(S.b.x - s[0], S.b.y - s[1]) < R + 12) S.got.add(k); }); if (i % 6 === 0) { S.trail.push([S.b.x, S.b.y]); if (S.trail.length > 12) S.trail.shift(); } }
        S.done = true; hud(); $('#play').textContent = '■ 멈추기'; $('#play').classList.replace('hot', 'cy');
      }
    }
    return { build, start: begin, demo, draw, SOL, get S() { return S; } };
  })();

  // =====================================================================
  // C 기울이기 — 경기장을 기울이면 중력이 옆으로
  // =====================================================================
  const C = (() => {
    let S = null; const MAX = .52;
    function build() {
      chrome([['단계', 'lv', '1/2'], ['시간', 'tm', '0.0']]); field();
      $('#game').insertAdjacentHTML('beforeend', `<div class="say" id="say"></div><button class="tilt" id="tilt" data-a="tilt">📱 폰 기울이기</button>
        <div class="bar"><button class="pz-btn cy hold" id="hl">◀</button><div class="mid">별<b id="stc">0/3</b></div><button class="pz-btn cy hold" id="hr">▶</button></div>`);
      const hold = (el, d) => { const on = e => { e.preventDefault(); S && (S.key = d); el.classList.add('on'); }, off = () => { if (S && S.key === d) S.key = 0; el.classList.remove('on'); }; el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', off); };
      hold($('#hl'), -1); hold($('#hr'), 1);
      addEventListener('keydown', e => { if (!S) return; if (e.key === 'ArrowLeft') S.key = -1; if (e.key === 'ArrowRight') S.key = 1; });
      addEventListener('keyup', e => { if (S && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) S.key = 0; });
    }
    function load(n) {
      const lv = LV_C[(n + LV_C.length) % LV_C.length];
      S = { n: (n + LV_C.length) % LV_C.length, lv, a: 0, key: 0, t: 0, got: new Set(), trail: [], on: 0 };
      S.W = lv.w.map(s => [...s, 5]).concat([[6, 0, 6, CH, 4], [354, 0, 354, CH, 4], [0, CH - 4, CW, CH - 4, 4], [0, 4, CW, 4, 4]]);
      put(); chip('lv', `${S.n + 1}/${LV_C.length}`); chip('stc', '0/3');
      say(`${S.n + 1}단계 「${lv.n}」 · 공을 <b>홈 플레이트 위에 멈춰요</b>`); run(tick);
    }
    function put() { S.b = { x: S.lv.ball[0], y: S.lv.ball[1], vx: 0, vy: 0, rot: 0 }; S.trail = []; S.on = 0; }
    function tick(dt) {
      if (!S || S.done) return false;
      const want = S.tiltA != null ? S.tiltA : S.key * MAX; S.a += Math.max(-dt * 1.4, Math.min(dt * 1.4, (S.key || S.tiltA != null ? want : S.a) - S.a));
      Phys.step(S.b, S.W, [], Math.sin(S.a), Math.cos(S.a)); const b = S.b; S.t += dt;
      if ((S.tc = (S.tc || 0) + 1) % 30 === 0) chip('tm', S.t.toFixed(1));
      if (b.hit) { if (b.hit > 260) PZ.sfx.thud(); b.hit = 0; }
      S.lv.st.forEach((s, i) => { if (!S.got.has(i) && Math.hypot(b.x - s[0], b.y - s[1]) < R + 12) { S.got.add(i); PZ.sfx.coin(); chip('stc', `${S.got.size}/3`); } });
      for (const o of S.lv.out) { const dx = o[2] - o[0], dy = o[3] - o[1], L2 = dx * dx + dy * dy; let k = ((b.x - o[0]) * dx + (b.y - o[1]) * dy) / L2; k = Math.max(0, Math.min(1, k)); if (Math.hypot(b.x - o[0] - dx * k, b.y - o[1] - dy * k) < R + 7) { PZ.sfx.out(); PZ.toast('아웃! 처음 자리로', 900, true); put(); return; } }
      const g = S.lv.goal; if (Math.abs(b.x - g[0]) < 22 && Math.abs(b.y - (g[1] - 16)) < 8 && Math.hypot(b.vx, b.vy) < 70) { if ((S.on += dt) > .45) { S.done = true; win(S.got.size, `${S.t.toFixed(1)}초 만에 홈인!`, S.n + 1 < LV_C.length); return false; } } else S.on = 0;
      if ((S.tc % 6) === 0) { S.trail.push([b.x, b.y]); if (S.trail.length > 10) S.trail.shift(); }
    }
    function draw(t) {
      if (!F || !S) return; const ctx = F.ctx; bg(ctx);
      const ca = Math.cos(S.a), sa = Math.abs(Math.sin(S.a)), zf = Math.max(.74, Math.min(1, CW / (CW * ca + CH * sa), CH / (CW * sa + CH * ca)));
      ctx.save(); ctx.translate(CW / 2, CH / 2); ctx.rotate(S.a); ctx.scale(zf, zf); ctx.translate(-CW / 2, -CH / 2);
      ctx.strokeStyle = '#ffffff40'; ctx.lineWidth = 4; ctx.strokeRect(6, 4, CW - 12, CH - 8);
      S.lv.w.forEach(s => seg(ctx, s, 'iron')); S.lv.out.forEach(s => seg(ctx, s, 'out'));
      const g = S.lv.goal; if (IMG.plate.complete) { ctx.save(); ctx.globalAlpha = .95; ctx.drawImage(IMG.plate, g[0] - 26, g[1] - 26, 52, 22); ctx.restore(); }
      ctx.strokeStyle = S.on > 0 ? '#3fe07a' : '#ffd23f88'; ctx.setLineDash([4, 4]); ctx.lineWidth = 2; ctx.strokeRect(g[0] - 26, g[1] - 44, 52, 38); ctx.setLineDash([]);
      S.lv.st.forEach((s, i) => { if (!S.got.has(i)) star(ctx, s[0], s[1], 11, t + i); });
      ball(ctx, S.b, S.trail);
      ctx.restore();
      // 기울기 표시
      ctx.fillStyle = '#000a'; ctx.fillRect(CW / 2 - 60, CH - 22, 120, 14); ctx.fillStyle = '#ffd23f'; ctx.fillRect(CW / 2 - 2 + (S.a / MAX) * 56, CH - 22, 4, 14);
    }
    PZ.on('tilt', b => {
      const go = () => { addEventListener('deviceorientation', e => { if (e.gamma == null || !S) return; S.tiltA = Math.max(-MAX, Math.min(MAX, e.gamma * Math.PI / 180)); }); b.classList.add('on'); b.textContent = '📱 기울이기 켜짐'; };
      try { if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) DeviceOrientationEvent.requestPermission().then(r => r === 'granted' ? go() : PZ.toast('허락이 필요해요', 1000, true)); else go(); } catch (e) { PZ.toast('이 기기는 안 돼요', 1000, true); }
    });
    PZ.on('again', () => { PZ.close(); load(S.n); });
    PZ.on('next', () => { PZ.close(); load(S.n + 1); });
    function demo(n) { load(n == 2 ? 1 : 0); S.done = true; S.a = .32; S.b = { x: 300, y: 228, vx: 120, vy: 0, rot: 2 }; S.got = new Set([0]); chip('stc', '1/3'); chip('tm', '6.4'); S.t = 6.4; S.trail = [[250, 116], [268, 118], [284, 130], [292, 150], [298, 175], [300, 200]]; $('#hr').classList.add('on'); }
    return { build, start: () => load(+(QS.get('lv') || 1) - 1), demo, draw, get S() { return S; } };
  })();

  // =====================================================================
  // D 흙벽돌 빼기 — 톡 눌러 부수기
  // =====================================================================
  const D = (() => {
    let S = null;
    function build() {
      chrome([['단계', 'lv', '1/2'], ['목표', 'par', '2번']]); field();
      $('#game').insertAdjacentHTML('beforeend', `<div class="say" id="say"></div><div class="bar"><div class="taps"><span>누른 횟수</span><b id="tp">0</b><span>목표 <em id="pr">2</em>번</span></div><button class="pz-btn ghost" data-a="dRe" style="width:110px;font-size:18px">↺ 처음부터</button></div>`);
      F.el.addEventListener('pointerdown', e => {
        if (!S || S.done) return; const p = PZ.local(e, F.el);
        const i = S.bx.findIndex(q => p.x >= q[0] - 6 && p.x <= q[0] + q[2] + 6 && p.y >= q[1] - 6 && p.y <= q[1] + q[3] + 6);
        if (i < 0) return; const q = S.bx[i];
        if (q[4] === 'i') { PZ.sfx.bad(); PZ.toast('쇠벽돌은 안 부서져요', 800, true); return; }
        S.bx.splice(i, 1); S.taps++; $('#tp').textContent = S.taps; PZ.sfx.pop(); PZ.fx.dust(q[0] + q[2] / 2, q[1] + q[3] / 2 + 90, 12); PZ.fx.sparks(q[0] + q[2] / 2, q[1] + q[3] / 2 + 90, 8, ['#d6a068', '#8a5220', '#fff']); PZ.vib(12);
      });
    }
    function load(n) {
      const lv = LV_D[(n + LV_D.length) % LV_D.length];
      S = { n: (n + LV_D.length) % LV_D.length, lv, bx: lv.blocks.map(q => q.slice()), taps: 0, done: false, inT: 0, trail: [] };
      S.b = { x: lv.ball[0], y: lv.ball[1], vx: 0, vy: 0, rot: 0 };
      S.W = lv.w.map(s => [...s, 5]).concat(Phys.cup(lv.goal));
      chip('lv', `${S.n + 1}/${LV_D.length}`); chip('par', lv.par + '번'); $('#pr').textContent = lv.par; $('#tp').textContent = 0;
      say(`${S.n + 1}단계 「${lv.n}」 · <b>흙벽돌</b>을 톡! 공을 미트로`); run(tick);
    }
    function tick(dt) {
      if (!S || S.done) return false;
      Phys.step(S.b, S.W, S.bx); const b = S.b;
      if (b.hit) { if (b.hit > 260) PZ.sfx.thud(); b.hit = 0; }
      if (Phys.inCup(b, S.lv.goal)) { if ((S.inT += dt) > .25) { S.done = true; const st = S.taps <= S.lv.par ? 3 : S.taps <= S.lv.par + 1 ? 2 : 1; win(st, `${S.taps}번 눌러서 성공 (목표 ${S.lv.par}번)`, S.n + 1 < LV_D.length); return false; } } else S.inT = 0;
      if (b.y > CH + 40 || b.x < -40 || b.x > CW + 40) { S.done = true; PZ.sfx.bad(); PZ.toast('공이 떨어졌어요', 1000, true); setTimeout(() => load(S.n), 1100); return false; }
      if (((S.tc = (S.tc || 0) + 1) % 6) === 0 && Math.hypot(b.vx, b.vy) > 30) { S.trail.push([b.x, b.y]); if (S.trail.length > 10) S.trail.shift(); }
    }
    function draw(t) {
      if (!F || !S) return; const ctx = F.ctx; bg(ctx);
      S.lv.w.forEach(s => seg(ctx, s, 'iron'));
      for (const q of S.bx) {
        ctx.save();
        if (q[4] === 'd') { if (IMG['t-dirt'].complete) { ctx.fillStyle = ctx.createPattern(IMG['t-dirt'], 'repeat'); } else ctx.fillStyle = '#b06a32'; ctx.fillRect(q[0], q[1], q[2], q[3]); ctx.strokeStyle = '#4a2a0c'; ctx.lineWidth = 2.5; ctx.strokeRect(q[0] + 1, q[1] + 1, q[2] - 2, q[3] - 2); ctx.strokeStyle = '#f5c08a88'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(q[0] + 4, q[1] + 4); ctx.lineTo(q[0] + q[2] - 4, q[1] + 4); ctx.stroke(); ctx.fillStyle = '#ffffffcc'; ctx.font = '13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalAlpha = .5 + Math.sin(t * 4) * .3; ctx.fillText('톡', q[0] + q[2] / 2, q[1] + q[3] / 2); }
        else { const g = ctx.createLinearGradient(q[0], q[1], q[0], q[1] + q[3]); g.addColorStop(0, '#c9d2e2'); g.addColorStop(1, '#5d6a82'); ctx.fillStyle = g; ctx.fillRect(q[0], q[1], q[2], q[3]); ctx.strokeStyle = '#1c2233'; ctx.lineWidth = 2.5; ctx.strokeRect(q[0] + 1, q[1] + 1, q[2] - 2, q[3] - 2); ctx.fillStyle = '#2a3346'; [[4, 4], [q[2] - 4, 4], [4, q[3] - 4], [q[2] - 4, q[3] - 4]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(q[0] + x, q[1] + y, 2, 0, 7); ctx.fill(); }); }
        ctx.restore();
      }
      mitt(ctx, S.lv.goal, S.done && S.inT > 0); ball(ctx, S.b, S.trail);
    }
    PZ.on('dRe', () => S && load(S.n));
    PZ.on('again', () => { PZ.close(); load(S.n); });
    PZ.on('next', () => { PZ.close(); load(S.n + 1); });
    function demo(n) { load(n == 2 ? 1 : 0); if (n != 2) { S.bx.splice(0, 1); S.taps = 1; $('#tp').textContent = 1; for (let i = 0; i < 240 * .9; i++) { Phys.step(S.b, S.W, S.bx); if (i % 6 === 0) { S.trail.push([S.b.x, S.b.y]); if (S.trail.length > 10) S.trail.shift(); } } S.done = true; } }
    return { build, start: () => load(+(QS.get('lv') || 1) - 1), demo, draw, get S() { return S; } };
  })();

  // ---------- 시작 ----------
  const G = { a: AB, b: AB, c: C, d: D }[V];
  side(); G.build();
  PZ.on('how', () => how(false));
  PZ.on('go', () => { PZ.close(); G.start(); });
  if (PZ.demo) { G.demo(PZ.demo); G.draw(0); setTimeout(() => G.draw(.3), 400); } else { how(true); }
  function onBack() { if (PZ.isOpen()) { PZ.close(); return true; } return false; }
  window.__rl = { V, AB, C, D, Phys, sim, LV_AB, LV_C, LV_D };
})();
