// [D45-01] 틀린 그림 찾기 시안 4가지 (games/retro/spot.js) — 공통 퍼즐 틀 games/pzkit + 그림 엔진 games/spot/scene.js
//   ?v=a 위아래 두 그림 (혼자 · 도감 40장)   ?v=b 마주 보고 둘이 (폰 한 대를 식탁에 놓고)
//   ?v=c 9칸 중 다른 하나 (혼자 · 60초 스피드)   ?v=d 숨은 그림 찾기 (한 장을 크게)
//   시제품이라 순위 · 대결 서버는 안 붙임. ?demo=1 캡처용 장면, ?seed=N 같은 판
(function () {
  'use strict';
  const SST = SPOT.STAGES.filter(s => !s.ill);   // 시안은 조립 그림만 ([D45-05] 일러스트 그림은 games/spot 에서만)
  const QS = PZ.QS, VS = ['a', 'b', 'c', 'd'];
  const V = VS.includes(QS.get('v')) ? QS.get('v') : 'a';
  const INFO = {
    a: { en: 'SPOT THE DIFFERENCE', ko: '위아래 두 그림', short: '위아래', icon: '🔍', genre: '혼자 · 도감 40장', hero: '../crossing/assets/bk-idle.webp',
      how: ['위 · 아래 두 그림에서 <b>다른 곳</b>을 찾아 톡! 어느 그림을 눌러도 돼요.', '맞히면 두 그림에 <b>노란 동그라미</b>. 5곳(뒤로 갈수록 6 · 7곳)을 다 찾으면 끝!', '아무 데나 마구 누르면 별이 줄어요. 막히면 <b>💡 힌트</b>.', '5장 × 8그림 = <b>40장 도감</b>. 같은 그림도 다시 하면 <b>다른 곳이 바뀌어요</b>.'],
      pro: ['누구나 아는 <b>가장 익숙한 방식</b> — 설명 없이 바로', '그림 40장 + 다시 할 때마다 틀린 곳이 새로 → <b>그림이 끝없이</b>', '도감 · 별 3개 모으기로 <b>오래 할 거리</b>', '⏱ 기록 도전(팀 순위) · 🤝 같은 그림 대결로 바로 이어짐'],
      con: ['폰 세로 화면에서 그림이 <b>가로 344px로 작음</b> (작은 물건은 찾기 어려움 → 작은 것은 안 바꾸게 함)', '두 그림을 번갈아 보느라 <b>눈이 바쁨</b>', '틀린 곳을 코드가 만들어서 가끔 「너무 쉬운 곳」(캐릭터 색 통째로)이 나옴'],
      vs: '완성판: ⏱ <b>3판 기록 도전</b> 팀 순위 + 🤝 <b>같은 그림 · 같은 틀린 곳</b>으로 누가 먼저 다 찾나.' },
    b: { en: 'FACE TO FACE', ko: '마주 보고 둘이', short: '마주보기', icon: '👫', genre: '폰 한 대 · 둘이', hero: '../crossing/assets/bk-cheer.webp',
      how: ['폰을 <b>식탁에 눕혀 놓고 마주 앉아요</b>. 위쪽 그림은 상대 쪽으로 뒤집혀 있어요.', '<b>내 쪽 그림</b>에서 상대 그림과 다른 곳을 먼저 톡하면 1점!', '틀리게 누르면 <b>2초 동안 못 눌러요</b>.', '5곳 중 <b>3곳을 먼저</b> 찾은 사람이 이겨요.'],
      pro: ['<b>폰 한 대</b>로 부모 · 아이, 형제끼리 바로 대결 — 와이파이 · 로그인 필요 없음', '상대 그림이 <b>거꾸로 보여서</b> 어른도 쉽지 않음 → 아이와 실력이 비슷해짐', '그림 엔진이 A와 같아서 <b>추가 품이 적음</b> (A에 모드 하나로 붙이기 좋음)'],
      con: ['혼자서는 못 함 (순위 · 기록 없음)', '폰 화면이 작으면 둘이 들여다보기 비좁음 → <b>태블릿이 제일 좋음</b>', '거꾸로 된 그림 비교가 <b>유아에게는 어려움</b>'],
      vs: '이 시안 자체가 같은 폰 대결. 완성판에서는 A의 한 모드(「👫 마주 보고 둘이」)로 넣기를 추천.' },
    c: { en: 'ODD ONE OUT', ko: '9칸 중 다른 하나', short: '9칸스피드', icon: '⚡', genre: '혼자 · 60초 스피드', hero: '../crossing/assets/bk-mega.webp',
      how: ['같아 보이는 그림 9장 중 <b>하나만 달라요</b>. 그걸 빨리 톡!', '맞히면 다음 판, 틀리면 <b>3초가 깎여요</b>.', '갈수록 다른 점이 <b>작아져요</b>: 다른 자세 → 다른 색 → 좌우 뒤집기 → 살짝 다른 색 · 크기.', '60초 동안 몇 판을 맞히나! (팀 순위)'],
      pro: ['한 판이 <b>1~3초</b>라 짧은 시간에 여러 번 — 쉬는 시간용', '그림이 크게(카드 한 장 104px) 보여 <b>유아도</b> 쉬움', '순위 경쟁에 딱 맞음 (맞힌 수 = 점수, 다툼 없음)'],
      con: ['「장면 속에서 찾는」 틀린 그림 찾기 느낌은 약함', '캐릭터 한 장씩이라 <b>그림 구경하는 재미는 적음</b>', '빨리 하다 보면 막 누르기 → 틀리면 3초 깎기로 막음'],
      vs: '같은 60초 · 같은 순서 카드로 동시에 → <b>맞힌 수</b> 순.' },
    d: { en: 'HIDDEN PICTURE', ko: '숨은 그림 찾기', short: '숨은그림', icon: '🕵️', genre: '혼자 · 한 장 크게', hero: '../catch/assets/bk-peek.webp',
      how: ['관중석이 꽉 찬 <b>큰 그림 한 장</b>! 그 속에 숨은 것들을 찾아요.', '아래 칸에 <b>찾을 것과 개수</b>가 나와요 (황금공 3개 · 너구리 2마리 …).', '찾으면 톡! 아래 칸 숫자가 줄어요. 다 찾으면 끝.', '못 찾겠으면 💡 힌트로 <b>어디쯤인지</b> 알려 줘요.'],
      pro: ['그림 한 장을 <b>화면 가득(344×470)</b> 크게 → 폰에서 보기 편함', '찾을 것이 <b>그림으로</b> 나와 글 몰라도 됨 (유아 OK)', '두 그림 비교보다 <b>눈이 덜 피곤</b>'],
      con: ['「틀린 그림」이 아니라 <b>숨은 그림</b> 놀이 — 원래 요청과 조금 다름', '복잡한 그림이 필요해 관중 사진 위에 물건을 흩뿌림 → <b>그림 수는 A보다 단조로움</b>', '작은 것을 찾다 보면 화면을 확대하고 싶어짐'],
      vs: '같은 그림 · 같은 숨은 곳으로 동시에 → <b>다 찾은 시간</b> 순.' }
  };
  const I = INFO[V];
  PZ.boot({ id: 'spotp', storage: 'spp', bg: { night: '../bubble/assets/bg/night.jpg' }, onBack });
  const ST = PZ.stage, $ = s => ST.querySelector(s), $$ = s => [...ST.querySelectorAll(s)];
  const W = SPOT.W, H = SPOT.H, PW = 344, K = PW / W;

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
    document.getElementById('sideL').innerHTML = `<div class="card2"><h3>틀린 그림 찾기 · 시안 고르기</h3><div class="tabs2">${VS.map(v => `<a href="?v=${v}" class="${v === V ? 'on' : ''}">${INFO[v].icon} ${v.toUpperCase()} ${INFO[v].short}</a>`).join('')}</div></div>
      <div class="card2"><h3>${I.icon} 하는 법 · ${I.genre}</h3><ul>${li(I.how)}</ul></div>`;
    document.getElementById('sideR').innerHTML = `<div class="card2"><h3>장점</h3><ul class="pro">${li(I.pro)}</ul></div><div class="card2"><h3>단점</h3><ul class="con">${li(I.con)}</ul></div><div class="card2"><h3>🤝 대결 · 순위 (완성판)</h3><p>${I.vs}</p></div>`;
  }
  function how(first) {
    PZ.modal(`<div class="hero" style="background-image:url(${I.hero})"></div><h2>${I.icon} ${I.ko}</h2><p style="color:var(--sub);margin:-2px 0 0">시안 ${V.toUpperCase()} · ${I.genre}</p>
      <ol class="gl">${I.how.map((x, i) => `<li><i>${i + 1}</i><span>${x}</span></li>`).join('')}</ol>
      <div class="row"><button class="pz-btn hot" data-a="${first ? 'go' : 'close'}">${first ? '▶ 시작' : '알겠어요!'}</button></div>`);
  }
  const chip = (id, v) => { const el = ST.querySelector('#' + id); if (el) el.textContent = v; };
  // 그림 한 장 (344×229 자리에 720×480 캔버스)
  function pic(top, cls, tag) {
    const el = document.createElement('div'); el.className = 'pic ' + (cls || ''); el.style.top = top + 'px';
    el.innerHTML = `<canvas width="${W}" height="${H}"></canvas>${tag ? `<span class="tag">${tag}</span>` : ''}<div class="load">그림 준비 중…</div>`;
    $('#game').append(el); return el;
  }
  const paint = (el, sc) => { SPOT.draw(el.querySelector('canvas').getContext('2d'), sc); const l = el.querySelector('.load'); if (l) l.remove(); };
  const toPic = (e, el, rot) => { const p = PZ.local(e, el); let x = p.x, y = p.y; if (rot) { x = PW - x; y = 229 - y; } return { x: x / K, y: y / K, px: x, py: y }; };
  function ring(el, g, cls) { const r = document.createElement('div'); r.className = 'ring ' + (cls || ''); const R = g.r * K; Object.assign(r.style, { left: g.cx * K - R + 'px', top: g.cy * K - R + 'px', width: R * 2 + 'px', height: R * 2 + 'px' }); el.append(r); }
  function miss(el, x, y) { const m = document.createElement('div'); m.className = 'miss'; m.textContent = '✕'; m.style.left = x + 'px'; m.style.top = y + 'px'; el.append(m); setTimeout(() => m.remove(), 1000); }
  function hintAt(el, g) { const r = document.createElement('div'); r.className = 'hintc'; const R = Math.max(40, g.r * 1.5) * K, ox = (PZ.mkRnd(g.cx | 0)() - .5) * R * .6; Object.assign(r.style, { left: g.cx * K + ox - R + 'px', top: g.cy * K - R + 'px', width: R * 2 + 'px', height: R * 2 + 'px' }); el.append(r); setTimeout(() => r.remove(), 2100); }
  const dots = (n, k) => '<i class="on"></i>'.repeat(k) + '<i></i>'.repeat(Math.max(0, n - k));
  async function makeStage(st, seed) { let sc = SPOT.scene(st); await SPOT.load(sc); sc = SPOT.scene(st); await SPOT.load(sc); const d = SPOT.diffs(sc, seed, st.n, st.lv); return { sc, b: d.b, regs: d.regs }; }

  // =====================================================================
  // A · 위아래 두 그림 — 혼자, 도감 40장
  // =====================================================================
  const A = (() => {
    let S = null, p1, p2, tm = 0;
    function build() {
      chrome([['찾은 곳', 'cF', '0/5'], ['시간', 'cT', '0:00']]);
      $('#game').insertAdjacentHTML('beforeend', `<div class="info"><span id="aName"></span><div class="dots" id="aDots"></div></div><div class="vs">▲ ORIGINAL · ▼ FIND</div>
        <div class="bar2" style="top:592px"><button class="pz-btn sm ghost" data-a="aBook">📖 도감</button><button class="pz-btn ghost sm" data-a="aHint">💡 힌트</button><button class="pz-btn hot" data-a="aNext">다음 그림 ▶</button></div>`);
      p1 = pic(120, '', '원래 그림'); p2 = pic(360, '', '다른 곳 찾기');
      [p1, p2].forEach(el => el.addEventListener('pointerdown', e => tap(e, el)));
      PZ.on('aHint', hint); PZ.on('aNext', () => go((S ? S.i : -1) + 1)); PZ.on('aBook', book);
      setInterval(() => { if (S && !S.won && S.t0) chip('cT', PZ.clock(PZ.now() - S.t0)); }, 250);
    }
    async function go(i, seed) {
      i = (i + SST.length) % SST.length; const st = SST[i], my = {};
      S = my; $$('.ring, .hintc, .book').forEach(e => e.remove());
      const c = SPOT.CH[st.ch]; $('#aName').innerHTML = `${c.icon} <b>${c.name}</b> · ${st.no}번`; $('#aDots').innerHTML = dots(st.n, 0); chip('cF', `0/${st.n}`);
      const g = await makeStage(st, seed || PZ.seed()); if (S !== my) return;
      Object.assign(S, g, { i, st, t0: PZ.now(), miss: 0, hints: 0, won: false });
      paint(p1, g.sc); paint(p2, g.b);
      return S;
    }
    function tap(e, el) {
      if (!S || !S.regs || S.won) return; const p = toPic(e, el), k = SPOT.hit(S.regs, p.x, p.y);
      if (k >= 0) { const g = S.regs[k]; g.got = true; ring(p1, g); ring(p2, g); PZ.sfx.ok(); PZ.vib(15);
        const c = PZ.center(el); PZ.fx.sparks(el.offsetLeft + g.cx * K, el.offsetTop + g.cy * K, 14);
        const n = S.regs.filter(r => r.got).length; $('#aDots').innerHTML = dots(S.regs.length, n); chip('cF', `${n}/${S.regs.length}`);
        if (n === S.regs.length) win(); }
      else { S.miss++; miss(el, p.px, p.py); PZ.sfx.bad(); PZ.vib(30); }
    }
    function hint() { if (!S || !S.regs || S.won) return; const g = S.regs.find(r => !r.got); if (!g) return; S.hints++; hintAt(p1, g); hintAt(p2, g); PZ.sfx.coin(); PZ.toast('💡 이 근처예요', 900); }
    function win() {
      S.won = true; const v = Math.max(1, 3 - Math.floor(S.miss / 3) - S.hints); PZ.sfx.win(); PZ.fx.confetti(70);
      setTimeout(() => PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/bk-win.webp)"></div><h2>다 찾았어요!</h2><div class="big" style="color:var(--gold)">${'★'.repeat(v)}${'☆'.repeat(3 - v)}</div>
        <p>${PZ.fmtT(PZ.now() - S.t0)} · 헛누름 ${S.miss}번${S.hints ? ` · 힌트 ${S.hints}번` : ''}<br><span style="font-size:13px;color:var(--sub)">같은 그림도 다시 하면 다른 곳이 바뀌어요</span></p>
        <div class="row"><button class="pz-btn ghost" data-a="aAgain">이 그림 다시</button><button class="pz-btn hot" data-a="aNext2">다음 그림 ▶</button></div>`), 900);
    }
    PZ.on('aAgain', () => { PZ.close(); go(S.i); }); PZ.on('aNext2', () => { PZ.close(); go(S.i + 1); });
    // 📖 도감: 40장 작은 그림
    async function book() {
      if ($('.book')) { $('.book').remove(); return; }
      const el = document.createElement('div'); el.className = 'book';
      el.innerHTML = SPOT.CH.map((c, ci) => c.ill ? '' : `<div class="ch">${c.icon} ${c.name}<small>${c.sub}</small></div><div class="g">${SST.filter(s => s.ch === ci).map(s => `<button data-a="aPick" data-i="${SST.indexOf(s)}"><canvas width="180" height="120"></canvas><em>${s.no}</em><i>${ci < 2 ? '★★★' : ci < 3 ? '★★☆' : ''}</i></button>`).join('')}</div>`).join('');
      $('#game').append(el);
      for (const b of el.querySelectorAll('button')) { const st = SST[+b.dataset.i]; let sc = SPOT.scene(st); await SPOT.load(sc); sc = SPOT.scene(st); const g = b.querySelector('canvas').getContext('2d'); g.scale(.25, .25); SPOT.draw(g, sc); }
      document.title = 'book';
    }
    PZ.on('aPick', b => { $('.book').remove(); go(+b.dataset.i); });
    async function demo(n) {
      build(); const s = await go(+(QS.get('i') || 0), 11);
      if (n === '2') { book(); return; }
      s.regs.slice(0, 2).forEach(g => { g.got = true; ring(p1, g); ring(p2, g); }); $('#aDots').innerHTML = dots(s.regs.length, 2); chip('cF', `2/${s.regs.length}`); chip('cT', '0:24'); s.t0 = 0;
      document.title = 'done';
    }
    return { build, start: () => go(0), demo };
  })();

  // =====================================================================
  // B · 마주 보고 둘이 — 폰 한 대, 위 그림은 뒤집혀서 상대 쪽
  // =====================================================================
  const B = (() => {
    let S = null, pT, pB;
    const NEED = 3;
    function build() {
      chrome([['라운드', 'cR', '1']]);
      $('#game').insertAdjacentHTML('beforeend', `<div class="who top" style="top:90px">▲ 파랑 쪽 — 내 그림에서 다른 곳을 톡!</div>
        <div class="mid"><div class="sc bl p2s">파랑 <b id="bS2">0</b></div><div class="dots" id="bDots"></div><div class="sc r">빨강 <b id="bS1">0</b></div></div>
        <div class="who" style="top:619px">▼ 빨강 쪽 — 내 그림에서 다른 곳을 톡!</div>`);
      pT = pic(112, 'p2'); pB = pic(389, '');
      pT.addEventListener('pointerdown', e => tap(e, pT, 1)); pB.addEventListener('pointerdown', e => tap(e, pB, 0));
    }
    async function start(seed) {
      const st = SPOT.randomStage(seed || PZ.seed(), 1); st.n = 5;
      const my = {}; S = my; $$('.ring, .freeze').forEach(e => e.remove()); chip('bS1', 0); chip('bS2', 0);
      const g = await makeStage(st, (seed || 7) + 3); if (S !== my) return;
      Object.assign(S, g, { sc2: [0, 0], fz: [0, 0], won: false }); $('#bDots').innerHTML = dots(g.regs.length, 0);
      paint(pT, g.sc); paint(pB, g.b); return S;
    }
    function tap(e, el, who) {
      if (!S || !S.regs || S.won) return; if (PZ.now() < S.fz[who]) return;
      const p = toPic(e, el, who === 1), k = SPOT.hit(S.regs, p.x, p.y);
      if (k >= 0) { const g = S.regs[k]; g.got = true; S.sc2[who]++; ring(pT, g, who ? 'b' : 'r'); ring(pB, g, who ? 'b' : 'r'); PZ.sfx.ok();
        chip('bS1', S.sc2[0]); chip('bS2', S.sc2[1]); $('#bDots').innerHTML = dots(S.regs.length, S.regs.filter(r => r.got).length);
        if (S.sc2[who] >= NEED || S.regs.every(r => r.got)) { S.won = true; const w = S.sc2[0] >= S.sc2[1] ? 0 : 1; PZ.sfx.win(); PZ.fx.confetti(70);
          setTimeout(() => PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/bk-win.webp)"></div><h2>${w ? '파랑' : '빨강'} 승리!</h2><div class="big">${S.sc2[0]} : ${S.sc2[1]}</div><p>빨강 ${S.sc2[0]}곳 · 파랑 ${S.sc2[1]}곳</p><div class="row"><button class="pz-btn hot" data-a="bAgain">한 판 더</button></div>`), 700); } }
      else { miss(el, p.px, p.py); PZ.sfx.bad(); S.fz[who] = PZ.now() + 2000; const f = document.createElement('div'); f.className = 'freeze'; f.textContent = '2초 쉬어요'; el.append(f); setTimeout(() => f.remove(), 2000); }
    }
    PZ.on('bAgain', () => { PZ.close(); start(); });
    async function demo() { build(); const s = await start(5); const g = s.regs; g[0].got = g[1].got = g[2].got = true; ring(pT, g[0], 'r'); ring(pB, g[0], 'r'); ring(pT, g[1], 'b'); ring(pB, g[1], 'b'); ring(pT, g[2], 'r'); ring(pB, g[2], 'r'); chip('bS1', 2); chip('bS2', 1); $('#bDots').innerHTML = dots(g.length, 3); document.title = 'done'; }
    return { build, start, demo };
  })();

  // =====================================================================
  // C · 9칸 중 다른 하나 — 60초 스피드
  // =====================================================================
  const C = (() => {
    let S = null, tick = 0;
    const POOL = ['bkIdle', 'bkCheer', 'bkWin', 'bkHit', 'bkMega', 'bkSad', 'bkThrow', 'bkCatch', 'bkSurp', 'bkHeart', 'racIdle', 'racLaugh', 'pup0', 'cat0', 'rab0', 'catcher', 'fielder', 'glove1', 'cap', 'helmet', 'trophy', 'mega', 'bat', 'medal'];
    const LV = [['swap', '다른 자세 · 다른 물건'], ['hue', '다른 색'], ['flip', '좌우 뒤집기'], ['hue2', '살짝 다른 색'], ['size', '살짝 다른 크기']];
    function build() {
      chrome([['맞힌 수', 'cN', '0'], ['남은 시간', 'cT', '60']]);
      $('#game').insertAdjacentHTML('beforeend', `<div class="tbar" style="top:92px"><i id="cBar" style="width:100%"></i></div><div class="info" style="top:104px"><span>지금 단계</span><span id="cLv"></span></div>
        <div class="q" id="cQ">9장 중 <b>하나만</b> 달라요!</div><div class="grid9" id="cG">${'<button><canvas width="208" height="208"></canvas></button>'.repeat(9)}</div>
        <div class="lvl"><span>틀리면 <b>−3초</b></span><span id="cBest">최고 기록 <b>${PZ.get('cbest', 0)}</b>판</span></div>`);
      $$('#cG button').forEach((b, i) => b.addEventListener('pointerdown', () => pick(i)));
    }
    async function card(cv, k, o) {
      const f = await SPOT.frame(k); const g = cv.getContext('2d'); g.clearRect(0, 0, 208, 208); if (!f) return;
      let h = 170 * (o.size || 1), w = h * f.ar; if (w > 180 * (o.size || 1)) { w = 180 * (o.size || 1); h = w / f.ar; }
      const c = o.hue ? hue(f, o.hue) : f.c; g.save(); g.translate(104, 104); if (o.fl) g.scale(-1, 1); g.drawImage(c, -w / 2, -h / 2, w, h); g.restore();
    }
    function hue(f, d) { const c = document.createElement('canvas'); c.width = f.c.width; c.height = f.c.height; const g = c.getContext('2d'); g.filter = `hue-rotate(${d}deg)`; g.drawImage(f.c, 0, 0); return c; }
    async function round() {
      const r = S.r, lv = Math.min(LV.length - 1, Math.floor(S.n / 4)), op = LV[lv][0];
      let k = POOL[Math.floor(r() * POOL.length)]; const gr = SPOT.GROUP[SPOT.SPR[k].g].filter(x => x !== k);
      if (op === 'swap' && !gr.length) k = 'bkIdle';
      const base = { fl: r() < .5 }, odd = Object.assign({}, base), odd9 = Math.floor(r() * 9); let k2 = k;
      if (op === 'swap') k2 = pick2(SPOT.GROUP[SPOT.SPR[k].g].filter(x => x !== k), r); else if (op === 'hue') odd.hue = 120 + Math.floor(r() * 3) * 60; else if (op === 'flip') odd.fl = !base.fl; else if (op === 'hue2') odd.hue = 40; else odd.size = .86;
      S.odd = odd9; $('#cLv').textContent = `${lv + 1}단계 · ${LV[lv][1]}`;
      const cvs = $$('#cG canvas'); $$('#cG button').forEach(b => b.className = '');
      await Promise.all(cvs.map((cv, i) => card(cv, i === odd9 ? k2 : k, i === odd9 ? odd : base)));
    }
    const pick2 = (a, r) => a[Math.floor(r() * a.length)];
    function start(seed) {
      S = { r: PZ.mkRnd(seed || PZ.seed()), n: 0, t0: PZ.now(), pen: 0, over: false }; chip('cN', 0); round();
      clearInterval(tick); tick = setInterval(() => { if (!S || S.over) return; const left = 60 - (PZ.now() - S.t0 + S.pen) / 1000; chip('cT', Math.max(0, Math.ceil(left))); $('#cBar').style.width = Math.max(0, left / 60 * 100) + '%'; if (left <= 0) end(); }, 100);
    }
    function pick(i) {
      if (!S || S.over) return; const b = $$('#cG button')[i];
      if (i === S.odd) { S.n++; chip('cN', S.n); b.classList.add('ok'); PZ.sfx.ok(); setTimeout(round, 220); }
      else { S.pen += 3000; b.classList.add('no'); PZ.sfx.bad(); PZ.toast('−3초', 600, true); $$('#cG button')[S.odd].classList.add('ok'); setTimeout(round, 500); }
    }
    function end() { S.over = true; const nb = S.n > PZ.get('cbest', 0); if (nb) PZ.set('cbest', S.n); PZ.sfx.win();
      PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/bk-cheer.webp)"></div><h2>시간 끝!</h2><div class="big">${S.n}판</div><p>${nb ? '🎉 최고 기록!' : `최고 기록 ${PZ.get('cbest', 0)}판`}</p><div class="row"><button class="pz-btn hot" data-a="cAgain">한 판 더</button></div>`); }
    PZ.on('cAgain', () => { PZ.close(); start(); });
    async function demo() { build(); start(9); S.n = 9; chip('cN', 9); await round(); S.over = true; clearInterval(tick); chip('cT', 34); $('#cBar').style.width = '57%'; document.title = 'done'; }
    return { build, start, demo };
  })();

  // =====================================================================
  // D · 숨은 그림 찾기 — 한 장을 크게 (관중석 속에 숨은 것 찾기)
  // =====================================================================
  const D = (() => {
    let S = null, pel, cv;
    const DH = 984;   // 그림 720 × 984 (344 × 470 으로 보임)
    const CLUT = ['bkIdle', 'bkCheer', 'bkWin', 'bkHit', 'bkMega', 'bkSurp', 'bkHeart', 'bkCatch', 'pup0', 'pup2', 'cat0', 'cat2', 'rab0', 'rab2', 'fielder', 'catcher', 'ball', 'cap', 'helmet', 'glove', 'mega', 'bat', 'medal', 'bucket', 'cooler', 'bag', 'clock', 'base', 'trophy', 'mitt1'];
    const TG = [['gold', '황금공'], ['racLaugh', '너구리'], ['bolt', '번개'], ['magnet', '자석'], ['fire', '불꽃공'], ['bkThink', '갸웃 부캉이']];
    function build() {
      chrome([['찾은 것', 'dF', '0/6'], ['시간', 'dT', '0:00']]);
      pel = document.createElement('div'); pel.className = 'pic tall'; pel.innerHTML = `<canvas width="720" height="${DH}"></canvas><div class="load">그림 준비 중…</div>`; $('#game').append(pel); cv = pel.querySelector('canvas');
      $('#game').insertAdjacentHTML('beforeend', '<div class="find" id="dFind"></div>');
      pel.addEventListener('pointerdown', tap);
      setInterval(() => { if (S && !S.won && S.t0) chip('dT', PZ.clock(PZ.now() - S.t0)); }, 250);
    }
    async function start(seed) {
      const r = PZ.mkRnd(seed || PZ.seed()), tg = PZ.shuffle(TG.slice(), r).slice(0, 3), cnt = [3, 2, 1];
      const keys = [...CLUT, ...tg.map(t => t[0])]; await Promise.all(keys.map(SPOT.frame)); const crowd = await SPOT.img('../hr3d/assets/crowd2.jpg'), sky = await SPOT.img('../bubble/assets/bg/night.jpg');
      const o = [];
      for (let i = 0; i < 70; i++) { const k = CLUT[Math.floor(r() * CLUT.length)], f = SPOT.frame && await SPOT.frame(k), h = 70 + r() * 60; o.push({ k, x: 30 + r() * 660, y: 230 + r() * (DH - 210), h, fl: r() < .5, rot: (r() - .5) * .5 }); }
      const T = []; tg.forEach((t, j) => { for (let n = 0; n < cnt[j]; n++) { const h = 54 + r() * 18; T.push({ k: t[0], x: 50 + r() * 620, y: 320 + r() * (DH - 330), h, fl: r() < .5, rot: (r() - .5) * .6, tg: j }); } });
      // 숨은 것은 잡동사니 사이 어딘가 (일부가 가려지게)
      const all = o.concat(T).sort((a, b) => a.y - b.y);
      for (const t of T) { const i = all.indexOf(t), j = Math.min(all.length - 1, i + 2 + Math.floor(r() * 3)); all.splice(i, 1); all.splice(j, 0, t); }
      S = { r, tg, cnt, T, got: tg.map(() => 0), t0: PZ.now(), won: false };
      const g = cv.getContext('2d'); g.drawImage(sky, 0, 980, 1080, 520, 0, 0, 720, 340); g.drawImage(crowd, 0, 0, 1024, 900, -40, 250, 800, 760); g.fillStyle = '#0003'; g.fillRect(0, 250, 720, DH);
      for (const q of all) { const f = await SPOT.frame(q.k); const w = q.h * f.ar; g.save(); g.translate(q.x, q.y - q.h / 2); g.rotate(q.rot); if (q.fl) g.scale(-1, 1); g.drawImage(f.c, -w / 2, -q.h / 2, w, q.h); g.restore(); q.cx = q.x; q.cy = q.y - q.h / 2; q.r = Math.max(30, q.h * .55); }
      pel.querySelector('.load') && pel.querySelector('.load').remove();
      $('#dFind').innerHTML = tg.map((t, j) => `<div data-j="${j}"><canvas width="80" height="80"></canvas><b id="dc${j}">0/${cnt[j]}</b></div>`).join('');
      $$('#dFind canvas').forEach((c, j) => { const f = SPOT.frame && null; SPOT.frame(tg[j][0]).then(f => { const g2 = c.getContext('2d'), h = 70, w = h * f.ar; g2.drawImage(f.c, 40 - Math.min(w, 76) / 2, 5, Math.min(w, 76), Math.min(w, 76) / f.ar); }); });
      chip('dF', `0/${T.length}`); return S;
    }
    function tap(e) {
      if (!S || S.won) return; const p = PZ.local(e, pel), x = p.x / K, y = p.y / K;
      const t = S.T.find(q => !q.got && Math.hypot(q.cx - x, q.cy - y) < q.r + 10);
      if (t) { t.got = true; S.got[t.tg]++; ringD(t); PZ.sfx.ok(); $(`#dc${t.tg}`).textContent = `${S.got[t.tg]}/${S.cnt[t.tg]}`; if (S.got[t.tg] >= S.cnt[t.tg]) $(`#dFind [data-j="${t.tg}"]`).classList.add('done');
        const n = S.T.filter(q => q.got).length; chip('dF', `${n}/${S.T.length}`);
        if (n === S.T.length) { S.won = true; PZ.sfx.win(); PZ.fx.confetti(70); setTimeout(() => PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/bk-win.webp)"></div><h2>다 찾았어요!</h2><p>${PZ.fmtT(PZ.now() - S.t0)}</p><div class="row"><button class="pz-btn hot" data-a="dAgain">다른 그림</button></div>`), 700); } }
      else { miss(pel, p.x, p.y); PZ.sfx.bad(); }
    }
    function ringD(t) { const r = document.createElement('div'); r.className = 'ring'; const R = t.r * K; Object.assign(r.style, { left: t.cx * K - R + 'px', top: t.cy * K - R + 'px', width: R * 2 + 'px', height: R * 2 + 'px' }); pel.append(r); }
    PZ.on('dAgain', () => { PZ.close(); $$('.vd .ring').forEach(e => e.remove()); start(); });
    async function demo() { build(); const s = await start(21); [0, 3, 5].forEach(i => { const t = s.T[i]; if (!t) return; t.got = true; s.got[t.tg]++; ringD(t); }); s.tg.forEach((t, j) => { $(`#dc${j}`).textContent = `${s.got[j]}/${s.cnt[j]}`; }); chip('dF', `3/${s.T.length}`); chip('dT', '0:41'); s.won = true; document.title = 'done'; }
    return { build, start, demo };
  })();

  // ---------- 시작 ----------
  const G = { a: A, b: B, c: C, d: D }[V];
  side();
  PZ.on('how', () => how(false));
  PZ.on('go', () => { PZ.close(); G.start(); });
  if (PZ.demo) G.demo(PZ.demo); else { G.build(); how(true); }
  function onBack() { if (PZ.isOpen()) { PZ.close(); return true; } return false; }
  window.__sp = { V, A, B, C, D, get SPOT() { return SPOT; } };
})();
