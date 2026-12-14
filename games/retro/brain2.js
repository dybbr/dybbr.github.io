// [D39-01] 야구 · 두뇌 게임 시안 2탄 시제품 (games/retro/brain2.js) — 공통 퍼즐 틀 games/pzkit 위에 4가지
//   ?v=a 볼카운트 지킴이 (규칙 + 기억)   ?v=b 수비 판단왕 (상황 판단)   ?v=c 픽셀 그림 퍼즐 (논리)   ?v=d 공 바구니 정리 (계획)
//   시제품이라 순위 · 대결은 안 붙임 (고른 뒤 완성판에서 rank.js · net.js 연결). ?demo=1 · 2 캡처용 장면, ?seed=N 같은 판
(function () {
  'use strict';
  const QS = PZ.QS, VS = ['a', 'b', 'c', 'd'];
  const V = VS.includes(QS.get('v')) ? QS.get('v') : 'a';
  const INFO = {
    a: { en: 'COUNT KEEPER', ko: '볼카운트 지킴이', short: '볼카운트', icon: '⚾', genre: '규칙 + 기억력', hero: '../crossing/assets/bk-mega.webp',
      how: ['오늘은 내가 <b>전광판 담당</b>! 처음 카운트를 잘 기억해요.', '전광판이 꺼진 동안 <b>투구가 몇 개</b> 지나가요. 머릿속으로 세어요.', '끝나면 <b>볼 · 스트라이크 · 아웃</b> 불을 톡톡 켜서 맞혀요.', '함정 조심! <b>볼 4개 = 볼넷</b>, <b>스트라이크 3개 = 삼진</b>, <b>2스트라이크 뒤 파울은 그대로</b>.'],
      pro: ['지금 16개 게임에 없는 <b>「규칙 + 기억」</b> 게임', '아이들이 헷갈리는 <b>진짜 야구 규칙</b>(파울 · 볼넷 · 삼진 · 체인지)을 놀면서 익힘', '투구 수 · 빠르기로 <b>1학년부터 부모님까지</b> 난이도 조절', '틀리면 투구 순서를 다시 보여 줘서 <b>왜 틀렸는지</b> 바로 앎'],
      con: ['화면 움직임이 적어 액션 게임보다 덜 화려함 → 완성판에서 타자 · 응원 연출 추가', '규칙을 전혀 모르는 아이는 처음에 어려움 → 첫 연습에서 규칙 3가지부터'],
      vs: '모두 <b>같은 투구 순서</b>로 동시에! 맞힌 점수 순, 목숨 3개가 먼저 떨어지면 탈락하는 <b>서바이벌</b>.' },
    b: { en: 'WHERE TO THROW', ko: '수비 판단왕', short: '수비판단', icon: '🧤', genre: '상황 판단 · 야구 IQ', hero: '../catch/assets/bk-catch.webp',
      how: ['<b>아웃 수와 주자</b>를 먼저 봐요.', '공이 굴러가면, 공을 잡은 부캉이가 <b>어디로 던질지 베이스를 톡!</b> (5초)', '밀려서 꼭 가야 하는 주자는 <b>베이스만 밟아도 아웃</b>(포스 아웃). 가장 앞 주자를 노려요.', '<b>뜬공이 잡히면</b> 주자는 원래 베이스로 돌아가야 해요.'],
      pro: ['실제 경기에서 가장 많이 헷갈리는 <b>「어디로 던져?」</b>를 연습', '문제마다 짧은 설명이 붙어 <b>훈련 때 감독님 · 코치님이 같이</b> 써도 좋음', '정답이 여럿인 상황은 <b>최고 · 좋아요 · 아웃 하나</b>로 나눠 점수'],
      con: ['상황 문제를 사람이 만들고 <b>검수</b>해야 함 (지금 12문제)', '문제가 적으면 금방 외움 → 주자 · 아웃 · 타구 방향을 <b>자동 조합</b>하는 장치 필요'],
      vs: '같은 9문제를 동시에 → <b>정답 점수 + 빠르기</b> 순. 문제가 끝날 때마다 누가 어디로 던졌는지 같이 보기.' },
    c: { en: 'PIXEL LOGIC', ko: '픽셀 그림 퍼즐', short: '그림퍼즐', icon: '🎨', genre: '논리 퍼즐', hero: '../pzkit/assets/bk-think.webp',
      how: ['줄 옆 숫자는 그 줄에 <b>칠할 칸이 몇 개씩 이어지는지</b> 알려 줘요.', '<b>「3 1」</b>이면 3칸 이어서 칠하고, 한 칸 이상 띄고 1칸.', '확실한 칸부터 칠하고, 비워야 할 칸은 <b>✕ 표시</b>. 손가락으로 쭉 끌어도 돼요.', '다 칠하면 <b>야구 그림이 짠!</b> 틀린 칸을 칠하면 ❤ 하나 줄어요.'],
      pro: ['운 없이 <b>순수한 논리력</b>, 시간에 쫓기지 않는 차분한 게임 (지금은 시간 재는 게임이 많음)', '다 풀면 <b>야구 물건 그림</b>이 나와 모으는 재미 (도감)', '판을 계속 만들기 쉽고, 답이 하나뿐인지 <b>컴퓨터가 검사</b>'],
      con: ['처음엔 규칙 설명이 필요 (5×5 연습판으로 해결)', '10×10은 폰에서 칸이 작아 저학년은 실수 → 큰 칸 모드', '야구 맛은 그림뿐, 푸는 방식은 일반 퍼즐'],
      vs: '같은 판을 동시에 → <b>먼저 완성한 사람</b>이 1등. 틀린 칸은 +10초.' },
    d: { en: 'BALL SORT', ko: '공 바구니 정리', short: '공정리', icon: '🧺', genre: '계획 퍼즐', hero: '../crossing/assets/bk-cheer.webp',
      how: ['훈련 끝! 섞인 공을 <b>색깔별로 한 바구니씩</b> 정리해요.', '바구니를 톡 → 맨 위 공이 들려요. 다른 바구니를 톡 → 거기로 옮겨요.', '<b>빈 바구니</b>나 <b>맨 위가 같은 색</b>인 바구니에만 놓아요 (한 바구니에 4개까지).', '모든 바구니가 한 색이 되면 성공! 막히면 <b>↶ 되돌리기</b>.'],
      pro: ['규칙이 가장 쉬워 <b>1학년도 바로</b> 함', '몇 수 앞을 내다보는 <b>계획력</b>, 되돌리기로 실패 부담이 적음', '모든 판을 <b>컴퓨터가 먼저 풀어 보고</b> 냄 (못 푸는 판 없음)'],
      con: ['<b>야구 맛이 가장 약함</b> (색 야구공 · 훈련 정리 이야기 정도)', '비슷한 게임이 많아 새롭다는 느낌은 덜함'],
      vs: '같은 판을 동시에 → <b>적은 횟수 · 빠른 시간</b> 순.' }
  };
  const BG = { a: '../homerun/assets/arena_t.webp', b: '', c: '', d: '../catch/assets/b-bg-t.jpg' };
  PZ.boot({ id: 'brain2', storage: 'b2p', bg: { night: BG[V] }, onBack });
  const ST = PZ.stage, $ = s => ST.querySelector(s), $$ = s => [...ST.querySelectorAll(s)];
  const I = INFO[V];
  document.title = I.ko + ' (시안 ' + V.toUpperCase() + ') · 대연초 야구부 게임';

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
    document.getElementById('sideL').innerHTML = `<div class="card2"><h3>시안 고르기 (2탄)</h3><div class="tabs2">${VS.map(v => `<a href="?v=${v}" class="${v === V ? 'on' : ''}">${INFO[v].icon} ${v.toUpperCase()} ${INFO[v].short}</a>`).join('')}</div></div>
      <div class="card2"><h3>${I.icon} 하는 법 · ${I.genre}</h3><ul>${li(I.how)}</ul></div>`;
    document.getElementById('sideR').innerHTML = `<div class="card2"><h3>장점</h3><ul class="pro">${li(I.pro)}</ul></div><div class="card2"><h3>단점</h3><ul class="con">${li(I.con)}</ul></div><div class="card2"><h3>🤝 친구랑 대결 (완성판)</h3><p>${I.vs}</p></div>`;
  }
  function how(first) {
    PZ.modal(`<div class="hero" style="background-image:url(${I.hero})"></div><h2>${I.icon} ${I.ko}</h2><p style="color:var(--sub);margin:-2px 0 0">시안 ${V.toUpperCase()} · ${I.genre}</p>
      <ol class="gl">${I.how.map((x, i) => `<li><i>${i + 1}</i><span>${x}</span></li>`).join('')}</ol>
      <div class="row"><button class="pz-btn hot" data-a="${first ? 'go' : 'close'}">${first ? '▶ 시작' : '알겠어요!'}</button></div>`);
  }
  const chip = (id, v) => { const el = ST.querySelector('#' + id); if (el) el.textContent = v; };
  const pick = (w, r) => { let t = 0; for (const k in w) t += w[k]; let x = r() * t; for (const k in w) { x -= w[k]; if (x < 0) return k; } return Object.keys(w)[0]; };

  // =====================================================================
  // A · 볼카운트 지킴이 — 꺼진 전광판 대신 볼 · 스트라이크 · 아웃을 머릿속으로 세기
  // =====================================================================
  const A = (() => {
    const EV = {
      ball: { t: '볼!', s: '스트라이크 존을 벗어났어요', c: '#3fe07a', n: '볼' },
      strike: { t: '스트라이크!', s: '타자가 그냥 지켜봤어요', c: '#ffd23f', n: '스트라이크' },
      swing: { t: '헛스윙!', s: '방망이가 허공을 갈랐어요', c: '#ffd23f', n: '헛스윙' },
      foul: { t: '파울!', s: '공이 옆으로 튀어 나갔어요', c: '#ff9a3c', n: '파울' },
      hit: { t: '안타!', s: '타자는 1루로 · 다음 타자가 나와요', c: '#ff6fb0', n: '안타' },
      gout: { t: '땅볼 아웃!', s: '아웃 하나 · 다음 타자가 나와요', c: '#ff3b6b', n: '땅볼 아웃' },
      fout: { t: '뜬공 아웃!', s: '아웃 하나 · 다음 타자가 나와요', c: '#ff3b6b', n: '뜬공 아웃' }
    };
    const WHY = {
      walk: '<b>볼 4개 = 볼넷!</b> 타자는 1루로 걸어가고 볼 · 스트라이크는 0으로 돌아가요.',
      k: '<b>스트라이크 3개 = 삼진 아웃!</b> 아웃이 하나 늘고 볼 · 스트라이크는 0으로.',
      foul2: '<b>2스트라이크에서 파울</b>은 스트라이크가 안 늘어요. 그대로 2스트라이크!',
      change: '<b>아웃 3개 = 공수 교대(체인지)!</b> 아웃도 0으로 돌아가요.',
      next: '<b>안타나 아웃</b>이 나오면 다음 타자라서 볼 · 스트라이크는 0으로.'
    };
    let S = null;
    function apply(c0, e) {
      const c = { b: c0.b, s: c0.s, o: c0.o }, notes = [];
      const reset = () => { c.b = 0; c.s = 0; };
      const out = () => { c.o++; reset(); if (c.o >= 3) { c.o = 0; notes.push('change'); } };
      if (e === 'ball') { c.b++; if (c.b >= 4) { reset(); notes.push('walk'); } }
      else if (e === 'strike' || e === 'swing') { c.s++; if (c.s >= 3) { notes.push('k'); out(); } }
      else if (e === 'foul') { if (c.s < 2) c.s++; else notes.push('foul2'); }
      else if (e === 'hit') { reset(); notes.push('next'); }
      else { notes.push('next'); out(); }
      return [c, notes];
    }
    function gen(c, lvl, r) {
      const w = { ball: 30, strike: 17, swing: 12, foul: 15, hit: lvl > 2 ? 6 : 2, gout: lvl > 2 ? 6 : 2, fout: lvl > 3 ? 4 : 0 };
      if (c.s === 2) { w.foul += 18; w.swing += 3; }
      if (c.b === 3) w.ball += 12;
      return pick(w, r);
    }
    function build() {
      chrome([['점수', 'cScore', '0'], ['목숨', 'cLife', '❤❤❤']]);
      $('#game').insertAdjacentHTML('beforeend', `
        <div class="cb pz-led"><div class="hd"><b>전광판</b><span id="aMsg">준비</span></div>
          <div class="row b"><div class="k"><em>B</em><small>볼</small></div><div class="ls">${'<button class="lamp" data-r="b"></button>'.repeat(3)}</div></div>
          <div class="row s"><div class="k"><em>S</em><small>스트라이크</small></div><div class="ls">${'<button class="lamp" data-r="s"></button>'.repeat(2)}</div></div>
          <div class="row o"><div class="k"><em>O</em><small>아웃</small></div><div class="ls">${'<button class="lamp" data-r="o"></button>'.repeat(2)}</div></div></div>
        <div class="scene"><div class="pc" id="aPc">투구 <b>0</b></div><div class="lv" id="aLv">1번째 문제</div><div class="rac"></div><div class="fb"></div><div class="call"></div></div>
        <div class="say2" id="aSay"></div>
        <div class="acts"><button class="pz-btn ghost rs" data-a="aRe">↺ 처음</button><button class="pz-btn hot ok2" id="aOk" data-a="aOk" disabled>확인!</button></div>`);
      $$('.va .lamp').forEach(l => { const p = l.parentNode; l.dataset.k = [...p.children].indexOf(l); });
      $('.va .cb').addEventListener('click', e => {
        const l = e.target.closest('.lamp'); if (!l || !S || S.phase !== 'edit') return;
        const r = l.dataset.r, k = +l.dataset.k; S.inp[r] = S.inp[r] === k + 1 ? k : k + 1; PZ.sfx.pick(); PZ.vib(8); board(S.inp, 'edit');
      });
    }
    function board(c, mode, msg) {
      const cb = $('.va .cb'); cb.classList.toggle('off', mode === 'off'); cb.classList.toggle('edit', mode === 'edit');
      ['b', 's', 'o'].forEach(r => cb.querySelectorAll(`.row.${r} .lamp`).forEach((l, i) => { l.classList.toggle('on', !!c && i < c[r]); l.classList.remove('ok', 'ng'); }));
      if (msg != null) { const m = $('#aMsg'); m.textContent = msg; m.classList.toggle('go', mode === 'edit'); }
    }
    const say = t => { $('#aSay').innerHTML = t; };
    function pcDots(i, n) { $('#aPc').innerHTML = `투구 <b>${i}</b>/${n} ${Array.from({ length: n }, (_, k) => `<i class="${k < i ? 'on' : ''}"></i>`).join('')}`; }
    function chips() { chip('cScore', PZ.fmt(S.score)); chip('cLife', '❤'.repeat(Math.max(0, S.life)) + '♡'.repeat(Math.max(0, 3 - S.life))); }
    function start(seed) {
      S = { lvl: 0, score: 0, life: 3, streak: 0, best: 0, c: { b: 0, s: 0, o: 0 }, r: PZ.mkRnd(seed || PZ.seed()), phase: 'idle' };
      chips(); round();
    }
    async function round() {
      const s0 = S; S.lvl++; S.phase = 'show';
      const n = Math.min(8, 2 + Math.floor((S.lvl - 1) / 2)), gap = Math.max(760, 1500 - S.lvl * 70);
      $('#aLv').textContent = `${S.lvl}번째 문제`; pcDots(0, n);
      $('#aOk').disabled = true; $('#aOk').classList.remove('ready');
      board(S.c, 'show', '지금 카운트를 기억해요!'); say(`투구 <b style="color:var(--gold)">${n}개</b>를 잘 보고 전광판을 맞혀요`);
      PZ.sfx.coin();
      await PZ.sleep(1700); if (S !== s0) return;
      board(null, 'off', '전광판 꺼짐 · 머릿속으로 세어요'); say('잘 보세요!'); PZ.sfx.tick();
      await PZ.sleep(700); if (S !== s0) return;
      let c = { ...S.c }; const seq = [];
      for (let i = 0; i < n; i++) { const e = gen(c, S.lvl, S.r), [c2, notes] = apply(c, e); seq.push({ e, c: c2, notes }); c = c2; }
      for (let i = 0; i < n; i++) { await pitch(seq[i].e, gap); if (S !== s0) return; pcDots(i + 1, n); }
      S.ans = c; S.seq = seq; S.phase = 'edit'; S.inp = { b: 0, s: 0, o: 0 };
      board(S.inp, 'edit', '불을 톡톡 켜서 맞혀요!'); say('지금 <b style="color:var(--gold)">볼 · 스트라이크 · 아웃</b>은 몇 개?');
      $('#aOk').disabled = false; $('#aOk').classList.add('ready');
    }
    async function pitch(e, gap) {
      const rac = $('.va .rac'), fb = $('.va .fb'), call = $('.va .call'), E = EV[e];
      rac.className = 'rac'; void rac.offsetWidth; rac.classList.add('hop');
      await PZ.sleep(170);
      fb.style.setProperty('--dx', Math.round((Math.random() - .5) * 70) + 'px'); fb.classList.remove('go'); void fb.offsetWidth; fb.classList.add('go'); PZ.sfx.swish();
      await PZ.sleep(330);
      ({ ball: () => PZ.sfx.ball(), strike: () => PZ.sfx.strike(), swing: () => { PZ.noise(.15, .06, 2600); PZ.sfx.strike(); }, foul: () => { PZ.tone(900, .05, 'square', .05); PZ.noise(.1, .07, 1400); }, hit: () => { PZ.sfx.pop(); PZ.cheer(.22); }, gout: () => PZ.sfx.out(), fout: () => PZ.sfx.out() })[e]();
      rac.classList.toggle('laugh', /strike|swing|gout|fout/.test(e)); rac.classList.toggle('shock', e === 'hit');
      call.style.setProperty('--cc', E.c); call.style.animationDuration = Math.max(640, gap - 260) + 'ms';
      call.innerHTML = `<b>${E.t}</b><small>${E.s}</small>`; call.classList.remove('on'); void call.offsetWidth; call.classList.add('on');
      fb.classList.remove('go');
      await PZ.sleep(Math.max(440, gap - 500));
    }
    function confirm() {
      if (!S || S.phase !== 'edit') return;
      S.phase = 'judge'; const a = S.ans, p = S.inp, ok = a.b === p.b && a.s === p.s && a.o === p.o, n = S.seq.length;
      $('#aOk').classList.remove('ready'); $('#aOk').disabled = true;
      // 칸마다 맞음 · 틀림 표시
      ['b', 's', 'o'].forEach(r => $$(`.va .row.${r} .lamp`).forEach((l, i) => { const want = i < a[r], have = i < p[r]; if (want || have) l.classList.add(want === have ? 'ok' : 'ng'); }));
      const notes = [...new Set(S.seq.flatMap(x => x.notes))].filter(k => k !== 'next' || S.seq.length < 4);
      S.c = { ...a };
      if (ok) {
        S.streak++; S.best = Math.max(S.best, S.streak);
        const gain = n * 100 + (S.streak - 1) * 50; S.score += gain; chips();
        PZ.sfx.ok(); PZ.fx.confetti(40); PZ.banner('정확해요!', `+${PZ.fmt(gain)}점${S.streak > 1 ? ` · ${S.streak}연속` : ''}`, 1100);
        const trap = notes.find(k => k !== 'next');
        if (trap) setTimeout(() => PZ.toast({ walk: '볼넷 함정 통과!', k: '삼진 함정 통과!', foul2: '파울 함정 통과!', change: '체인지까지 완벽!' }[trap], 900), 1100);
        const s0 = S; setTimeout(() => { if (S === s0) round(); }, trap ? 2200 : 1500);
        return;
      }
      S.life--; S.streak = 0; chips(); PZ.sfx.bad(); PZ.vib([40, 40, 40]); PZ.shake($('.va .cb'));
      const cnt = c => `B${c.b} S${c.s} O${c.o}`;
      setTimeout(() => PZ.modal(`<h2>${S.life > 0 ? '앗, 아까워요!' : '경기 끝!'}</h2>
        <div class="ans"><span><em>정답</em>${cnt(a)}</span><span style="color:var(--hot)"><em>내 답</em>${cnt(p)}</span></div>
        <div class="seq">${S.seq.map(x => `<div class="${x.notes.some(k => k !== 'next') ? 't' : ''}"><b style="color:${EV[x.e].c}">${EV[x.e].n}</b><small>${cnt(x.c)}</small></div>`).join('')}</div>
        ${notes.map(k => `<div class="why">${WHY[k]}</div>`).join('') || '<div class="why">투구 하나하나를 천천히 떠올려 봐요. 노란 칸이 함정이었어요.</div>'}
        <div class="row"><button class="pz-btn hot" data-a="aNext">${S.life > 0 ? '다음 문제 ▶' : '결과 보기'}</button></div>`), 700);
    }
    function over() {
      PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/${S.score >= 3000 ? 'bk-win' : 'bk-cheer'}.webp)"></div><h2>경기 끝!</h2><div class="big">${PZ.fmt(S.score)}점</div>
        <p>${S.lvl - 1}문제 맞힘 · 가장 길게 <b style="color:var(--gold)">${S.best}연속</b></p><p style="font-size:13.5px;color:var(--sub)">문제가 갈수록 투구 수가 늘고 빨라져요 (최대 8개)</p>
        <div class="row"><button class="pz-btn hot" data-a="aRe">한 판 더</button></div>`);
    }
    PZ.on('aOk', confirm);
    PZ.on('aNext', () => { PZ.close(); if (S.life > 0) round(); else over(); });
    PZ.on('aRe', () => { PZ.close(); start(); });
    function demo() {
      S = { lvl: 3, score: 900, life: 2, streak: 2, best: 2, c: { b: 1, s: 1, o: 1 }, r: PZ.mkRnd(7), phase: 'show' }; chips();
      $('#aLv').textContent = '4번째 문제';
      if (PZ.demo === '2') {
        S.ans = { b: 0, s: 0, o: 2 }; S.inp = { b: 0, s: 2, o: 1 }; S.phase = 'edit';
        S.seq = [{ e: 'ball', c: { b: 2, s: 1, o: 1 }, notes: [] }, { e: 'swing', c: { b: 2, s: 2, o: 1 }, notes: [] }, { e: 'foul', c: { b: 2, s: 2, o: 1 }, notes: ['foul2'] }, { e: 'strike', c: { b: 0, s: 0, o: 2 }, notes: ['k'] }];
        pcDots(4, 4); board(S.inp, 'edit', '불을 톡톡 켜서 맞혀요!'); confirm();
        return;
      }
      pcDots(2, 4); board(null, 'off', '전광판 꺼짐 · 머릿속으로 세어요'); say('잘 보세요!');
      const call = $('.va .call'); call.style.setProperty('--cc', EV.foul.c); call.innerHTML = `<b>${EV.foul.t}</b><small>${EV.foul.s}</small>`; call.style.opacity = 1; call.style.transform = 'none';
      $('.va .rac').classList.add('laugh');
    }
    return { build, start, demo };
  })();

  // =====================================================================
  // B · 수비 판단왕 — 공을 잡은 부캉이가 어디로 던질지 베이스를 톡
  // =====================================================================
  const B = (() => {
    const BS = { 1: [290, 414], 2: [180, 304], 3: [70, 414], 4: [180, 524] };
    const BN = { 1: '1루', 2: '2루', 3: '3루', 4: '홈' };
    const POS = { p: [180, 424, '투수'], c: [180, 578, '포수'], '1b': [272, 366, '1루수'], '2b': [230, 320, '2루수'], ss: [130, 320, '유격수'], '3b': [88, 366, '3루수'], lf: [72, 232, '좌익수'], cf: [180, 190, '중견수'], rf: [288, 232, '우익수'] };
    const SHORT = { p: '투', c: '포', '1b': '1', '2b': '2', ss: '유', '3b': '3', lf: '좌', cf: '중', rf: '우' };
    const KN = { g: '땅볼!', f: '뜬공 잡았다!', l: '직선타 잡았다!', h: '앞 안타!' };
    const GR = { best: { t: '최고예요!', c: '#3fe07a', p: 300, e: '🌟' }, good: { t: '좋아요!', c: '#9be15d', p: 200, e: '👍' }, ok: { t: '아웃은 하나!', c: '#ffd23f', p: 100, e: '🙂' }, meh: { t: '아쉬워요', c: '#ff9a3c', p: 0, e: '😮' }, bad: { t: '거기가 아니에요', c: '#ff3b6b', p: 0, e: '😵' }, late: { t: '늦었어요!', c: '#ff3b6b', p: 0, e: '⏰' } };
    // 상황 12개 (r: [1루, 2루, 3루] 주자, k: g 땅볼 · f 뜬공 · l 직선타 · h 외야 안타)
    const SIT = [
      { o: 0, r: [0, 0, 0], k: 'g', to: 'ss', ans: { 1: 'best' }, why: '주자가 없으면 <b>타자만 잡으면 돼요.</b> 1루로 던져서 아웃!' },
      { o: 0, r: [1, 0, 0], k: 'g', to: 'ss', ans: { 2: 'best', 1: 'ok' }, why: '1루 주자는 타자에게 밀려 <b>2루로 꼭 가야 해요(포스)</b>. 2루를 먼저 밟으면 아웃, 1루까지 던지면 <b>더블 플레이!</b>' },
      { o: 1, r: [1, 0, 0], k: 'g', to: '2b', ans: { 2: 'best', 1: 'ok' }, why: '2루에서 1루 주자를 잡고 1루까지 던지면 <b>더블 플레이로 이닝 끝!</b> 1루만 잡으면 아웃은 하나예요.' },
      { o: 0, r: [1, 1, 0], k: 'g', to: '3b', ans: { 3: 'best', 2: 'good', 1: 'ok' }, why: '주자 1 · 2루면 2루 주자도 밀려서 3루로 가야 해요. 3루수는 <b>3루 베이스만 밟아도 아웃!</b> 가장 앞 주자를 잡아요.' },
      { o: 0, r: [1, 1, 1], k: 'g', to: 'p', ans: { 4: 'best', 1: 'ok', 2: 'ok', 3: 'ok' }, why: '만루면 모든 주자가 밀려요. <b>홈에서 포스 아웃</b>하면 점수를 막아요! 포수가 1루로 던지면 더블 플레이.' },
      { o: 0, r: [0, 1, 0], k: 'g', to: 'ss', ans: { 1: 'best', 3: 'meh' }, why: '1루가 비어 있으면 2루 주자는 <b>밀리지 않아요</b>. 3루로 던지면 몸에 태그해야 해서 어려워요. 확실한 <b>1루 아웃!</b>' },
      { o: 2, r: [1, 0, 0], k: 'g', to: 'ss', ans: { 2: 'best', 1: 'good' }, why: '2아웃이면 <b>어디서든 아웃 하나면 이닝 끝!</b> 유격수에게는 2루가 가까워서 더 안전해요.' },
      { o: 1, r: [0, 0, 1], k: 'f', to: 'cf', ans: { 4: 'best', 3: 'meh' }, why: '뜬공이 잡히면 3루 주자는 베이스를 다시 밟고(<b>태그업</b>) 홈으로 뛸 수 있어요. <b>홈으로 던져</b> 막아요!' },
      { o: 0, r: [1, 0, 0], k: 'l', to: '2b', ans: { 1: 'best' }, why: '공이 땅에 닿기 전에 잡히면 주자는 <b>원래 베이스로 돌아가야 해요.</b> 주자가 돌아가기 전에 1루로 던지면 더블 플레이!' },
      { o: 0, r: [0, 0, 0], k: 'h', to: 'lf', ans: { 2: 'best', 1: 'meh' }, why: '외야 안타면 타자는 2루까지 노려요. <b>한 베이스 앞(2루)</b>으로 던져 막아요!' },
      { o: 1, r: [1, 0, 0], k: 'h', to: 'rf', extra: true, ans: { 3: 'best', 2: 'good' }, why: '1루 주자가 <b>3루까지</b> 뛰어요. 가장 앞 주자가 가는 3루로! 2루로 던지면 타자만 막아요.' },
      { o: 2, r: [0, 1, 0], k: 'g', to: '3b', ans: { 1: 'best', 3: 'meh' }, why: '2루 주자는 밀려 가지 않아서 3루에서는 <b>태그</b>해야 해요. 1루로 던지면 <b>3아웃, 이닝 끝!</b>' }
    ];
    let S = null, raf = 0;
    const mid = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    function along(pts, d) { for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], L = Math.hypot(x1 - x0, y1 - y0); if (d <= L) return [x0 + (x1 - x0) * d / L, y0 + (y1 - y0) * d / L, x1 - x0, false]; d -= L; } const p = pts[pts.length - 1]; return [p[0], p[1], 0, true]; }
    function field() {
      const fair = 'M180 524 L-170 174 L530 174 Z';
      return `<svg class="fld" viewBox="0 0 360 640" aria-hidden="true"><defs>
        <pattern id="bGr" width="44" height="44" patternUnits="userSpaceOnUse" patternTransform="rotate(45 180 524)"><rect width="22" height="44" fill="#3d9a4b"/><rect x="22" width="22" height="44" fill="#46a957"/></pattern>
        <clipPath id="bFair"><path d="${fair}"/></clipPath><radialGradient id="bDirt" cx=".5" cy=".5" r=".5"><stop offset=".75" stop-color="#c98f5e"/><stop offset="1" stop-color="#b47a4a"/></radialGradient></defs>
        <rect width="360" height="640" fill="#0c1430"/><circle cx="180" cy="524" r="404" fill="url(#bGr)"/>
        <circle cx="180" cy="524" r="394" fill="none" stroke="#b98557" stroke-width="18" clip-path="url(#bFair)"/>
        <circle cx="180" cy="524" r="404" fill="none" stroke="#1d5a33" stroke-width="5"/>
        <circle cx="180" cy="430" r="152" fill="url(#bDirt)" clip-path="url(#bFair)"/>
        <path d="M180 502 L268 414 L180 326 L92 414 Z" fill="url(#bGr)"/>
        <circle cx="180" cy="424" r="15" fill="#c98f5e"/><rect x="174" y="422" width="12" height="3" fill="#fff"/>
        <circle cx="180" cy="526" r="30" fill="#c98f5e"/>
        <path d="M180 524 L-120 224 M180 524 L480 224" stroke="#fff" stroke-width="2.4" opacity=".9"/>
        <rect x="160" y="512" width="12" height="22" fill="none" stroke="#fff" stroke-width="1.5" opacity=".7"/><rect x="188" y="512" width="12" height="22" fill="none" stroke="#fff" stroke-width="1.5" opacity=".7"/>
        ${[1, 2, 3].map(b => `<rect x="${BS[b][0] - 7}" y="${BS[b][1] - 7}" width="14" height="14" fill="#fff" transform="rotate(45 ${BS[b][0]} ${BS[b][1]})" stroke="#9aa" stroke-width="1"/>`).join('')}
        <path d="M173 519 L187 519 L187 526 L180 531 L173 526 Z" fill="#fff"/></svg>`;
    }
    function build() {
      chrome([['점수', 'cScore', '0'], ['문제', 'cQ', '1/9']]);
      $('#game').insertAdjacentHTML('afterbegin', field());
      $('#game').insertAdjacentHTML('beforeend', `<div class="sit pz-glass"><div class="r" id="bR"></div><div class="mini" id="bMini"><i style="left:22px;top:12px"></i><i style="left:12px;top:2px"></i><i style="left:2px;top:12px"></i></div></div>
        <div class="tb2" id="bTb"><i></i></div><div class="ask" id="bAsk">어디로 던질까?</div>
        <div id="bPos"></div><div id="bRun"></div>
        ${[1, 2, 3, 4].map(b => `<button class="tgt" data-b="${b}" style="left:${BS[b][0]}px;top:${BS[b][1]}px" aria-label="${BN[b]}"><span>${BN[b]}</span></button>`).join('')}
        <div class="res pz-glass" id="bRes"></div>`);
      $$('.vb .tgt').forEach(t => t.addEventListener('pointerdown', e => { e.preventDefault(); throwTo(+t.dataset.b); }));
    }
    function setSit(s) {
      const rn = [1, 2, 3].filter(b => s.r[b - 1]);
      $('#bR').textContent = `${s.o}아웃 · ${rn.length === 3 ? '만루' : rn.length ? '주자 ' + rn.map(b => b + '').join(' · ') + '루' : '주자 없음'}`;
      $$('#bMini i').forEach((el, i) => el.classList.toggle('on', !!s.r[i]));
    }
    function start(seed) {
      const r = PZ.mkRnd(seed || PZ.seed());
      S = { list: PZ.shuffle(SIT.slice(), r).slice(0, 9), i: -1, score: 0, right: 0 };
      next();
    }
    function clear() {
      cancelAnimationFrame(raf); raf = 0;
      $('#bRun').innerHTML = ''; $('#bPos').innerHTML = ''; ST.querySelectorAll('.vb .bl').forEach(b => b.remove());
      $$('.vb .tgt').forEach(t => t.classList.remove('on', 'pick')); $('#bAsk').classList.remove('on'); $('#bTb').classList.remove('on'); $('#bRes').classList.remove('on');
    }
    function next() {
      clear(); S.i++;
      if (S.i >= S.list.length) return over();
      const s = S.list[S.i], s0 = S; S.cur = s; S.phase = 'watch'; S.t0 = PZ.now();
      chip('cQ', `${S.i + 1}/${S.list.length}`); chip('cScore', PZ.fmt(S.score)); setSit(s);
      // 수비수
      $('#bPos').innerHTML = Object.keys(POS).map(k => k === s.to ? `<div class="fd" id="bFd" style="left:${POS[k][0]}px;top:${POS[k][1]}px"><small>${POS[k][2]}</small></div>` : `<div class="pos" style="left:${POS[k][0]}px;top:${POS[k][1] - 10}px">${SHORT[k]}</div>`).join('');
      // 주자 (타자 + 누상)
      S.runs = plan(s);
      $('#bRun').innerHTML = S.runs.map((u, i) => `<div class="run" id="bU${i}" style="left:${u.pts[0][0]}px;top:${u.pts[0][1]}px;background-image:url(../crossing/assets/runner-${i % 4}.webp)"></div>`).join('');
      // 공
      const bl = document.createElement('div'); bl.className = 'bl'; bl.style.left = '180px'; bl.style.top = '520px'; $('#game').append(bl); S.ball = bl;
      S.hitAt = 900; S.fly = { from: [180, 516], to: [POS[s.to][0], POS[s.to][1] - 18], dur: { g: 700, f: 1250, l: 420, h: 900 }[s.k], h: { g: 0, f: 120, l: 16, h: 0 }[s.k] };
      setTimeout(() => { if (S === s0 && S.cur === s) { PZ.sfx.pop(); PZ.tone(1600, .04, 'square', .05); } }, S.hitAt);
      loop();
    }
    // 주자가 움직일 길
    function plan(s) {
      const R = [], occ = s.r, forced = [true, !!occ[0], !!(occ[0] && occ[1]), !!(occ[0] && occ[1] && occ[2])];
      if (s.k === 'g') R.push({ pts: [BS[4], BS[1]], sp: 50 });
      else if (s.k === 'h') R.push({ pts: [BS[4], BS[1], mid(BS[1], BS[2], .45)], sp: 56 });
      else R.push({ pts: [BS[4], mid(BS[4], BS[1], .35)], sp: 46, out: true });
      for (let b = 1; b <= 3; b++) if (occ[b - 1]) {
        const nx = b === 3 ? 4 : b + 1;
        if (s.k === 'g') R.push(forced[b] || s.o === 2 ? { pts: [BS[b], BS[nx]], sp: 50 } : { pts: [BS[b], mid(BS[b], BS[nx], .16)], sp: 26 });
        else if (s.k === 'h') R.push({ pts: b === 1 && s.extra ? [BS[1], BS[2], mid(BS[2], BS[3], .5)] : [BS[b], BS[nx]], sp: 56 });
        else if (s.k === 'f') R.push(b === 3 ? { pts: [BS[3], BS[4]], sp: 54, wait: 1250 } : { pts: [BS[b]], sp: 0 });
        else R.push({ pts: [mid(BS[1], BS[2], .42), BS[1]], sp: 30, wait: 420, back: true });
      }
      return R;
    }
    function loop() {
      const t = PZ.now() - S.t0, s = S.cur, run = S.phase !== 'done';
      if (run) S.runs.forEach((u, i) => {
        const el = document.getElementById('bU' + i); if (!el) return;
        const go = Math.max(0, t - S.hitAt - (u.wait || 0)), [x, y, dx, end] = along(u.pts, go * u.sp / 1000);
        el.style.left = x + 'px'; el.style.top = y + 'px';
        el.classList.toggle('go', go > 0 && !end && u.sp > 0); if (dx) el.classList.toggle('l', dx < 0);
        el.classList.toggle('out', !!u.out && go > 400);
      });
      // 타구
      const F = S.fly, k = Math.min(1, Math.max(0, (t - S.hitAt) / F.dur));
      if (S.phase === 'watch') {
        const x = F.from[0] + (F.to[0] - F.from[0]) * k, y = F.from[1] + (F.to[1] - F.from[1]) * k - Math.sin(Math.PI * k) * F.h;
        S.ball.style.left = x + 'px'; S.ball.style.top = y + 'px'; S.ball.style.transform = `scale(${1 + Math.sin(Math.PI * k) * F.h / 90})`;
        if (k >= 1) caught();
      } else if (S.phase === 'ask') {
        const left = 1 - (PZ.now() - S.askAt) / 5000; $('#bTb i').style.transform = `scaleX(${Math.max(0, left)})`;
        if (left <= 0 && !S.demo) throwTo(0);
      } else if (S.phase === 'throw') {
        const T = S.th, q = Math.min(1, (PZ.now() - T.at) / 360);
        S.ball.style.left = T.from[0] + (T.to[0] - T.from[0]) * q + 'px'; S.ball.style.top = T.from[1] + (T.to[1] - T.from[1]) * q - Math.sin(Math.PI * q) * 26 + 'px';
        if (q >= 1) judged();
      }
      raf = requestAnimationFrame(loop);
    }
    function caught() {
      S.phase = 'ask'; S.askAt = PZ.now(); S.ball.style.display = 'none';
      const fd = $('#bFd'); fd.classList.add('pop'); setTimeout(() => fd && fd.classList.remove('pop'), 220); PZ.sfx.thud();
      $('#bAsk').textContent = `${POS[S.cur.to][2]} ${KN[S.cur.k]} 어디로?`; $('#bAsk').classList.add('on'); $('#bTb').classList.add('on');
      $$('.vb .tgt').forEach(t => t.classList.add('on'));
    }
    function throwTo(b) {
      if (!S || S.phase !== 'ask') return;
      S.pickB = b; S.freezeT = PZ.now() - S.t0;
      $$('.vb .tgt').forEach(t => { t.classList.toggle('pick', +t.dataset.b === b); if (+t.dataset.b !== b) t.classList.remove('on'); });
      $('#bTb').classList.remove('on'); $('#bAsk').classList.remove('on');
      if (!b) return judged();
      PZ.sfx.swish(); S.phase = 'throw'; S.ball.style.display = ''; S.ball.style.transform = '';
      S.th = { from: [POS[S.cur.to][0], POS[S.cur.to][1] - 22], to: [BS[b][0], BS[b][1] - 6], at: PZ.now() };
    }
    function judged() {
      const s = S.cur, b = S.pickB, g = b ? s.ans[b] || 'bad' : 'late', G = GR[g], fast = b ? Math.max(0, 5000 - (PZ.now() - S.askAt)) : 0;
      S.phase = 'done';
      const gain = G.p ? G.p + Math.round(fast / 50) : 0; S.score += gain; if (g === 'best') S.right++;
      chip('cScore', PZ.fmt(S.score));
      if (g === 'best') { PZ.sfx.win(); PZ.fx.sparks(BS[b][0], BS[b][1], 24); } else if (G.p) PZ.sfx.ok(); else PZ.sfx.bad();
      const order = [1, 2, 3, 4].filter(x => s.ans[x]);
      $('#bRes').innerHTML = `<div class="gd"><b style="color:${G.c}">${G.e} ${G.t}</b><span>${gain ? '+' + gain : ''}</span></div><p>${b ? `<b>${BN[b]}</b>로 던졌어요. ` : ''}${s.why}</p>
        <div class="ch">${order.map(x => `<span class="${s.ans[x]} ${x === b ? 'me' : ''}">${BN[x]} ${GR[s.ans[x]].e} ${GR[s.ans[x]].t.replace('!', '')}</span>`).join('')}</div>
        <button class="pz-btn hot" data-a="bNext">${S.i + 1 < S.list.length ? '다음 상황 ▶' : '결과 보기'}</button>`;
      setTimeout(() => $('#bRes').classList.add('on'), 250);
    }
    function over() {
      PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/${S.right >= 6 ? 'bk-win' : 'bk-cheer'}.webp)"></div><h2>수비 끝!</h2><div class="big">${PZ.fmt(S.score)}점</div>
        <p>9문제 중 <b style="color:var(--gold)">최고 판단 ${S.right}번</b></p><p style="font-size:13.5px;color:var(--sub)">빨리 고를수록 점수가 조금 더 붙어요</p>
        <div class="row"><button class="pz-btn hot" data-a="bAgain">한 판 더</button></div>`);
    }
    PZ.on('bNext', next);
    PZ.on('bAgain', () => { PZ.close(); start(); });
    function demo() {
      S = { list: [SIT[3]], i: -1, score: 600, right: 2, demo: true }; next(); chip('cQ', '4/9');
      S.t0 -= 2350; S.hitAt = 900;
      setTimeout(() => { S.askAt = PZ.now() - 1800; }, 80);
    }
    return { build, start, demo };
  })();

  // =====================================================================
  // C · 픽셀 그림 퍼즐 — 줄 숫자를 보고 칸을 칠하면 야구 그림이 나옴
  //   판: 대문자 = 칠하는 칸, 소문자 = 비우는 칸(다 풀면 그 색으로 보임), . = 빈칸. 답이 하나뿐인지 미리 검사함
  // =====================================================================
  const C = (() => {
    const PUZ = [
      { name: '홈 플레이트', item: '../blocks/assets/items/plate.webp', pal: { W: '#f4f1e8' }, rows: ['WWWWW', 'WWWWW', 'WWWWW', '.WWW.', '..W..'] },
      { name: '야구공', item: '../blocks/assets/items/ball.webp', pal: { W: '#f8f6f0', r: '#e0283c' }, rows: ['..WWWWWW..', '.WWWWWWWW.', 'WrWWWWWWrW', 'WWrWWWWrWW', 'WWrWWWWrWW', 'WWrWWWWrWW', 'WWrWWWWrWW', 'WrWWWWWWrW', '.WWWWWWWW.', '..WWWWWW..'] },
      { name: '우승 트로피', item: '../blocks/assets/items/trophy.webp', pal: { Y: '#ffc21f', B: '#8a4b1f' }, rows: ['.YYYYYYYY.', 'Y.YYYYYY.Y', 'Y.YYYYYY.Y', '.YYYYYYYY.', '..YYYYYY..', '...YYYY...', '....YY....', '....YY....', '...BBBB...', '..BBBBBB..'] }
    ];
    let S = null;
    const clue = l => { const o = []; let r = 0; for (const c of l) { if (c) r++; else if (r) { o.push(r); r = 0; } } if (r) o.push(r); return o.length ? o : [0]; };
    function build() {
      chrome([['그림', 'cStg', '1/3'], ['시간', 'cTime', '0:00']]);
      $('#game').insertAdjacentHTML('beforeend', `<div class="stg" id="cName"></div><div class="won" id="cWon"></div><div class="pv" id="cPv"></div><div class="bd" id="cBd"></div>
        <div class="tools"><button class="pz-btn on" id="cFill" data-a="cMode" data-m="f">⬛ 칠하기</button><button class="pz-btn" id="cX" data-a="cMode" data-m="x">✕ 표시</button></div>
        <div class="hearts"><span>틀린 칸을 칠하면 바로 알려 줘요</span><b id="cHeart">❤❤❤</b></div>
        <div class="tip" id="cTip">숫자 = 그 줄에서 <b style="color:var(--gold)">이어 칠할 칸 수</b> · 숫자가 둘이면 사이에 빈칸이 하나 이상</div>`);
      PZ.on('cMode', b => { S.mode = b.dataset.m; $('#cFill').classList.toggle('on', S.mode === 'f'); $('#cX').classList.toggle('on', S.mode === 'x'); });
      setInterval(() => { if (S && !S.won && !S.demo) chip('cTime', PZ.clock(PZ.now() - S.t0)); }, 250);
    }
    function load(k) {
      const P = PUZ[k], R = P.rows.map(r => [...r].map(c => /[A-Z]/.test(c) ? 1 : 0)), H = R.length, W = R[0].length;
      S = { k, P, R, H, W, g: R.map(r => r.map(() => 0)), mode: S ? S.mode : 'f', life: 3, t0: PZ.now(), won: false, rc: R.map(clue), cc: [...Array(W)].map((_, x) => clue(R.map(r => r[x]))) };
      const CS = W <= 5 ? 46 : 28, mr = Math.max(...S.rc.map(c => c.length)), mc = Math.max(...S.cc.map(c => c.length));
      const LW = Math.max(40, mr * 17 + 10), TH = Math.max(40, mc * 15 + 8), gw = CS * W, gh = CS * H, ox = Math.round((360 - LW - gw) / 2), oy = W <= 5 ? 196 : 150;
      S.CS = CS; S.ox = ox + LW; S.oy = oy + TH;
      const bd = $('#cBd'); bd.style.left = '0'; bd.style.top = '0';
      bd.innerHTML = S.cc.map((c, x) => `<div class="cc" data-x="${x}" style="left:${S.ox + x * CS}px;top:${oy}px;width:${CS}px;height:${TH}px">${c.map(n => `<span>${n}</span>`).join('')}</div>`).join('')
        + S.rc.map((c, y) => `<div class="rc" data-y="${y}" style="left:${ox}px;top:${S.oy + y * CS}px;width:${LW}px;height:${CS}px">${c.map(n => `<span>${n}</span>`).join('')}</div>`).join('')
        + `<div class="grid" id="cGrid" style="left:${S.ox}px;top:${S.oy}px;grid-template-columns:repeat(${W},${CS}px);grid-auto-rows:${CS}px">${'<i></i>'.repeat(W * H)}${W > 5 ? `<div class="ln5" style="left:${5 * CS - 1}px;top:0;width:2px;height:${gh}px"></div><div class="ln5" style="top:${5 * CS - 1}px;left:0;height:2px;width:${gw}px"></div>` : ''}</div>`;
      $('#cPv').style.gridTemplateColumns = `repeat(${W},1fr)`; $('#cPv').innerHTML = '<i></i>'.repeat(W * H);
      $('#cName').innerHTML = `<small>그림 ${k + 1}</small><b>${W}×${H} · ???</b>`; $('#cWon').classList.remove('on');
      chip('cStg', `${k + 1}/${PUZ.length}`); heart(); bindGrid(); draw();
      $('#cTip').style.display = '';
    }
    function heart() { $('#cHeart').textContent = '❤'.repeat(Math.max(0, S.life)) + '♡'.repeat(Math.max(0, 3 - S.life)); }
    function bindGrid() {
      const gr = $('#cGrid'); let drag = null;
      const cell = e => { const p = PZ.local(e, gr), x = Math.floor(p.x / S.CS), y = Math.floor(p.y / S.CS); return x >= 0 && y >= 0 && x < S.W && y < S.H ? [x, y] : null; };
      gr.addEventListener('pointerdown', e => {
        if (S.won || S.life <= 0) return; const c = cell(e); if (!c) return; try { gr.setPointerCapture(e.pointerId); } catch (er) {}
        const cur = S.g[c[1]][c[0]], want = S.mode === 'f' ? 1 : 2;
        drag = { act: cur === want ? 0 : want, ax: null, x0: c[0], y0: c[1] }; act(c[0], c[1], drag.act);
      });
      gr.addEventListener('pointermove', e => {
        if (!drag) return; const c = cell(e); if (!c) return;
        if (drag.ax === null && (c[0] !== drag.x0 || c[1] !== drag.y0)) drag.ax = c[1] === drag.y0 ? 'x' : 'y';
        const x = drag.ax === 'y' ? drag.x0 : c[0], y = drag.ax === 'x' ? drag.y0 : c[1]; act(x, y, drag.act);
      });
      const up = () => { drag = null; }; gr.addEventListener('pointerup', up); gr.addEventListener('pointercancel', up);
    }
    // a: 0 지우기 · 1 칠하기 · 2 ✕ — 틀린 칸을 칠하면 바로 ✕(빨강) + 목숨 하나
    function act(x, y, a) {
      const cur = S.g[y][x]; if (cur === a || cur === 3) return;
      if (a === 1 && !S.R[y][x]) { S.g[y][x] = 3; S.life--; heart(); PZ.sfx.bad(); PZ.vib(30); PZ.shake($('#cGrid')); if (S.life <= 0) setTimeout(lost, 500); }
      else { S.g[y][x] = a; a === 1 ? PZ.sfx.step((x + y) % 8) : PZ.sfx.tap(); }
      draw(); check();
    }
    function draw() {
      const cells = $$('#cGrid > i'), pv = $$('#cPv i');
      S.g.forEach((r, y) => r.forEach((v, x) => { const el = cells[y * S.W + x]; el.className = v === 1 ? 'f' : v === 2 ? 'x' : v === 3 ? 'x bad' : ''; pv[y * S.W + x].className = v === 1 ? 'f' : ''; }));
      S.rc.forEach((c, y) => { const done = S.R[y].every((v, x) => !v || S.g[y][x] === 1); $(`.vc .rc[data-y="${y}"]`).classList.toggle('done', done); });
      S.cc.forEach((c, x) => { const done = S.R.every((r, y) => !r[x] || S.g[y][x] === 1); $(`.vc .cc[data-x="${x}"]`).classList.toggle('done', done); });
    }
    function check() {
      if (!S.R.every((r, y) => r.every((v, x) => !v || S.g[y][x] === 1))) return;
      S.won = true; const P = S.P, gr = $('#cGrid'), cells = $$('#cGrid > i');
      gr.classList.add('reveal'); $('#cTip').style.display = 'none';
      P.rows.forEach((r, y) => [...r].forEach((ch, x) => { const el = cells[y * S.W + x]; setTimeout(() => { el.className = ''; el.style.background = P.pal[ch] || '#0b1030'; }, (x + y) * 35); }));
      setTimeout(() => {
        PZ.sfx.win(); PZ.fx.confetti(70); $('#cWon').style.backgroundImage = `url(${P.item})`; $('#cWon').classList.add('on');
        $('#cName').innerHTML = `<small>그림 ${S.k + 1} 완성!</small><b>${P.name}</b>`;
        PZ.banner(`${P.name} 완성!`, `${PZ.fmtT(PZ.now() - S.t0)} · 목숨 ${S.life}개 남음`, 1500);
      }, (S.W + S.H) * 35 + 200);
      setTimeout(() => PZ.modal(`<div class="hero" style="background-image:url(${P.item})"></div><h2>${P.name} 완성!</h2><p>${PZ.fmtT(PZ.now() - S.t0)} · 틀린 칸 ${3 - S.life}개</p>
        <p style="font-size:13.5px;color:var(--sub)">완성판에서는 야구 물건 · 부캉이 그림 도감을 모아요 (스테이지 여러 판)</p>
        <div class="row">${S.k + 1 < PUZ.length ? '<button class="pz-btn hot" data-a="cNext">다음 그림 ▶</button>' : '<button class="pz-btn hot" data-a="cRe">처음 그림부터</button>'}</div>`), (S.W + S.H) * 35 + 1900);
    }
    function lost() { PZ.modal(`<h2>목숨이 다 떨어졌어요</h2><p>틀린 칸이 3개! 줄 숫자를 다시 천천히 세어 봐요.</p><div class="row"><button class="pz-btn hot" data-a="cRetry">이 그림 다시</button></div>`); }
    PZ.on('cNext', () => { PZ.close(); load(S.k + 1); });
    PZ.on('cRe', () => { PZ.close(); load(0); });
    PZ.on('cRetry', () => { PZ.close(); load(S.k); });
    function start() { load(0); }
    function demo() {
      load(1); S.demo = true; chip('cTime', '1:12');
      const fillRows = [3, 4, 5, 6, 0, 9];
      S.R.forEach((r, y) => r.forEach((v, x) => { if (v && (x >= 3 && x <= 6 || fillRows.includes(y) && x < 5)) S.g[y][x] = 1; else if (!v && (y === 0 || y === 9 || x === 2 && y > 2 && y < 7)) S.g[y][x] = 2; }));
      S.g[2][1] = 3; S.life = 2; heart(); draw();
    }
    return { build, start, demo };
  })();

  // =====================================================================
  // D · 공 바구니 정리 — 섞인 색 야구공을 한 색씩 바구니에 (모든 판은 먼저 풀어 보고 냄)
  // =====================================================================
  const D = (() => {
    const COL = ['red', 'blue', 'yellow', 'green', 'white', 'orange', 'purple'];
    const IMG = c => `../bubble/assets/balls/${COL[c]}.webp`;
    const CAP = 4, LV = [3, 4, 5, 6, 7];
    let S = null;
    // 깊이 우선으로 풀어 보기 (같은 모양은 다시 안 봄) → 풀이 순서 또는 null
    function solve(st, limit = 120000) {
      const seen = new Set(), path = []; let nodes = 0;
      const key = s => s.map(t => t.join('')).sort().join('|');
      const done = s => s.every(t => !t.length || (t.length === CAP && t.every(x => x === t[0])));
      const moves = s => {
        const out = [];
        for (let i = 0; i < s.length; i++) {
          const a = s[i]; if (!a.length) continue; const top = a[a.length - 1]; let run = 1; while (run < a.length && a[a.length - 1 - run] === top) run++;
          if (run === CAP) continue;
          for (let j = 0; j < s.length; j++) { if (i === j) continue; const b = s[j]; if (b.length >= CAP || (b.length && b[b.length - 1] !== top) || (!b.length && run === a.length)) continue; out.push([i, j, Math.min(run, CAP - b.length), b.length ? 0 : 1]); }
        }
        return out.sort((x, y) => x[3] - y[3]);
      };
      const dfs = s => {
        if (done(s)) return true; if (++nodes > limit) return false;
        const k = key(s); if (seen.has(k)) return false; seen.add(k);
        for (const [i, j, n] of moves(s)) { const t = s.map(x => x.slice()); for (let q = 0; q < n; q++) t[j].push(t[i].pop()); path.push([i, j]); if (dfs(t)) return true; path.pop(); }
        return false;
      };
      return dfs(st) ? path : null;
    }
    function gen(nc, r) {
      for (let t = 0; t < 80; t++) {
        const balls = []; for (let c = 0; c < nc; c++) for (let k = 0; k < CAP; k++) balls.push(c);
        PZ.shuffle(balls, r);
        const st = []; for (let i = 0; i < nc; i++) st.push(balls.slice(i * CAP, i * CAP + CAP)); st.push([], []);
        if (st.some(x => x.length === CAP && x.every(y => y === x[0]))) continue;
        const sol = solve(st); if (sol) return { st, sol };
      }
      return null;
    }
    function build() {
      chrome([['단계', 'cLv', '1/5'], ['옮긴 수', 'cMv', '0']]);
      $('#game').insertAdjacentHTML('beforeend', `<div class="bks" id="dBks"></div>
        <div class="say3" id="dSay">바구니를 톡 → 맨 위 공이 들려요. 다른 바구니를 톡!</div>
        <div class="acts2"><button class="pz-btn ghost" data-a="dUndo">되돌리기 <small>(<span id="dU">5</span>번)</small></button><button class="pz-btn ghost" data-a="dRe">처음부터</button></div>`);
      $('#dBks').addEventListener('pointerdown', e => { const b = e.target.closest('.bk'); if (b) { e.preventDefault(); tap(+b.dataset.i); } });
    }
    function load(lv, seed) {
      const r = PZ.mkRnd((seed || PZ.seed()) + lv * 7919), g = gen(LV[lv], r);
      S = { lv, st: g.st.map(x => x.slice()), init: g.st.map(x => x.slice()), par: g.sol.length, sel: -1, mv: 0, undo: [], undoLeft: 5, busy: false, won: false };
      chip('cLv', `${lv + 1}/${LV.length}`);
      layout(); render();
    }
    // 바구니가 6개 이상이면 두 줄 · 공을 조금 작게 (위로 들린 공 자리까지 화면 안에)
    function layout() {
      const n = S.st.length, two = n > 5, rows = two ? [Math.ceil(n / 2), Math.floor(n / 2)] : [n];
      const B = S.B = two ? 38 : 44, bw = B + 20, th = S.TH = CAP * B + 16, bh = S.BH = th + 8, gap = rows[0] >= 5 ? 6 : 10;
      S.pos = []; let i = 0;
      rows.forEach((cnt, ri) => { const tw = cnt * bw + (cnt - 1) * gap, x0 = (360 - tw) / 2, y = two ? 30 + ri * (bh + 42) : 90; for (let k = 0; k < cnt; k++) S.pos[i++] = [x0 + k * (bw + gap), y]; });
      $('#dBks').innerHTML = S.st.map((_, i) => `<button class="bk" data-i="${i}" style="left:${S.pos[i][0]}px;top:${S.pos[i][1]}px;width:${bw}px;height:${bh}px" aria-label="바구니 ${i + 1}"><div class="tub" style="height:${th}px"></div></button>`).join('');
    }
    const ballBottom = k => 8 + k * S.B;
    const topRun = a => { if (!a.length) return 0; let r = 1; while (r < a.length && a[a.length - 1 - r] === a[a.length - 1]) r++; return r; };
    const isDone = a => a.length === CAP && a.every(x => x === a[0]);
    function render() {
      $$('#dBks .bk').forEach((el, i) => {
        const a = S.st[i], run = i === S.sel ? topRun(a) : 0, lift = run ? S.BH - 2 - ballBottom(a.length - 1) : 0;
        el.classList.toggle('sel', i === S.sel); el.classList.toggle('done', isDone(a));
        el.querySelectorAll('.b').forEach(b => b.remove());
        a.forEach((c, k) => { const b = document.createElement('div'), up = k >= a.length - run; b.className = 'b' + (up ? ' up' : ''); b.style.backgroundImage = `url(${IMG(c)})`; b.style.bottom = (ballBottom(k) + (up ? lift : 0)) + 'px'; b.style.width = b.style.height = S.B + 'px'; b.style.left = '10px'; el.append(b); });
      });
      chip('cMv', S.mv); $('#dU').textContent = S.undoLeft;
    }
    async function tap(i) {
      if (!S || S.busy || S.won) return;
      const a = S.st[i];
      if (S.sel < 0) { if (!a.length || isDone(a)) { PZ.sfx.tap(); return; } S.sel = i; PZ.sfx.pick(); render(); return; }
      if (S.sel === i) { S.sel = -1; PZ.sfx.undo(); render(); return; }
      const from = S.st[S.sel], c = from[from.length - 1];
      if (a.length >= CAP || (a.length && a[a.length - 1] !== c)) { PZ.sfx.bad(); PZ.shake($$('#dBks .bk')[i]); $('#dSay').textContent = a.length >= CAP ? '꽉 찼어요 (4개까지)' : '맨 위가 같은 색일 때만 놓을 수 있어요'; return; }
      const n = Math.min(topRun(from), CAP - a.length), si = S.sel;
      S.undo.push(S.st.map(x => x.slice())); S.busy = true;
      // 날아가는 공
      const src = S.pos[si], dst = S.pos[i], bks = $('#dBks'), flies = [];
      for (let q = 0; q < n; q++) { const f = document.createElement('div'); f.className = 'fly2'; f.style.backgroundImage = `url(${IMG(c)})`; f.style.width = f.style.height = S.B + 'px'; f.style.left = src[0] + 10 + 'px'; f.style.top = src[1] + 2 - S.B + q * S.B + 'px'; bks.append(f); flies.push(f); }
      for (let q = 0; q < n; q++) from.pop(); S.sel = -1; render();
      PZ.sfx.swish();
      await PZ.sleep(20); flies.forEach((f, q) => { f.style.left = dst[0] + 10 + 'px'; f.style.top = dst[1] + 2 - S.B - (n - 1 - q) * S.B + 'px'; });
      await PZ.sleep(240);
      flies.forEach((f, q) => { f.style.top = dst[1] + S.BH - ballBottom(a.length + n - 1 - q) - S.B + 'px'; });
      await PZ.sleep(230);
      for (let q = 0; q < n; q++) a.push(c); flies.forEach(f => f.remove());
      S.mv++; S.busy = false; PZ.sfx.thud(); render();
      $('#dSay').textContent = isDone(a) ? '바구니 하나 정리 끝! ✔' : '좋아요! 계속 정리해요';
      if (isDone(a)) { PZ.sfx.coin(); const p = S.pos[i]; PZ.fx.sparks(p[0] + S.B / 2 + 10, p[1] + 120 + S.BH / 2, 16); }
      if (S.st.every(x => !x.length || isDone(x))) win();
    }
    function win() {
      S.won = true; PZ.sfx.win(); PZ.fx.confetti(80); PZ.cheer(.35);
      const stars = S.mv <= S.par ? 3 : S.mv <= S.par * 1.4 ? 2 : 1;
      setTimeout(() => PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/bk-win.webp)"></div><h2>정리 끝!</h2><div class="big">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
        <p>${S.mv}번 만에 정리 (컴퓨터 풀이 ${S.par}번)</p>
        <div class="row">${S.lv + 1 < LV.length ? '<button class="pz-btn hot" data-a="dNext">다음 단계 ▶</button>' : '<button class="pz-btn hot" data-a="dFirst">처음 단계부터</button>'}</div>`), 900);
    }
    PZ.on('dUndo', () => { if (!S || S.busy || S.won) return; if (!S.undo.length) return PZ.toast('되돌릴 게 없어요', 700); if (!S.undoLeft) return PZ.toast('되돌리기를 다 썼어요', 900, true); S.st = S.undo.pop(); S.undoLeft--; S.sel = -1; S.mv++; PZ.sfx.undo(); render(); });
    PZ.on('dRe', () => { if (!S || S.busy) return; S.st = S.init.map(x => x.slice()); S.sel = -1; S.mv = 0; S.undo = []; S.undoLeft = 5; S.won = false; PZ.sfx.swish(); render(); });
    PZ.on('dNext', () => { PZ.close(); load(S.lv + 1); });
    PZ.on('dFirst', () => { PZ.close(); load(0); });
    function start() { load(0); }
    function demo() { load(2, 4242); S.mv = 7; let t = 0; for (let i = 0; i < S.st.length && t < 1; i++) if (S.st[i].length) { S.sel = i; t++; } render(); }
    return { build, start, demo };
  })();

  // ---------- 시작 ----------
  const G = { a: A, b: B, c: C, d: D }[V];
  side(); G.build();
  PZ.on('how', () => how(false));
  PZ.on('go', () => { PZ.close(); G.start(); });
  if (PZ.demo) G.demo(); else how(true);
  function onBack() { if (PZ.isOpen()) { PZ.close(); return true; } return false; }
  window.__b2 = { V, A, B, C, D };
})();
