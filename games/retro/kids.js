// [D40-01] 3~4세 유아 미니게임 시안 (games/retro/kids.js) — 공통 퍼즐 틀 games/pzkit 위에 5가지
//   ?v=a 공 톡톡 (톡 · 숫자)   ?v=b 색깔 바구니 (색 이름)   ?v=c 부캉이 까꿍 (찾기 · 기억)   ?v=d 뻥! 홈런 (타이밍)   ?v=e 그림자 짝꿍 (모양 · 낱말)
//   유아용 원칙: 글을 못 읽어도 되게 그림 · 목소리(폰의 읽어 주기 목소리), 큰 터치, 실패 · 시간 제한 · 점수 · 순위 없음
//   ?demo=1 · 2 캡처용 장면 (시작 화면 건너뜀)
(function () {
  'use strict';
  const QS = PZ.QS, VS = ['a', 'b', 'c', 'd', 'e'];
  const V = VS.includes(QS.get('v')) ? QS.get('v') : 'a';
  const IT = '../blocks/assets/items/', BL = '../bubble/assets/balls/', CR = '../crossing/assets/', RC = '../numbase/assets/';
  const INFO = {
    a: { en: 'BALL POP', ko: '공 톡톡', short: '공톡톡', icon: '🎈', age: '만 3세부터', skill: '톡 한 번 · 숫자 세기', hero: CR + 'bk-cheer.webp',
      how: ['둥실둥실 떠오르는 색 야구공을 <b>톡</b> 치면 뽁!', '공을 칠 때마다 부캉이 목소리로 <b>하나, 둘, 셋…</b>', '<b>열 개</b>를 채우면 부캉이가 나와 춤을 춰요. 끝없이 놀 수 있어요.'],
      pro: ['<b>가장 쉬움</b>: 화면에 큰 공을 톡 한 번 (공 둘레를 넉넉히 봐줌)', '<b>실패가 아예 없음</b>, 놓친 공은 하늘로 날아갈 뿐', '<b>하나~열 숫자 세기</b> 소리, 공 색마다 다른 음(도레미)', '두 살 동생도 따라 할 수 있음'],
      con: ['목표가 약해 <b>오래 하진 않음</b> (3~5분 놀이)', '배우는 건 숫자 · 색 정도'] },
    b: { en: 'COLOR BASKET', ko: '색깔 바구니', short: '바구니', icon: '🧺', age: '만 3세부터', skill: '끌기 또는 톡 · 색 이름', hero: CR + 'bk-win.webp',
      how: ['부캉이가 <b>"빨간 공! 빨간 바구니에 쏙!"</b> 하고 말해 줘요.', '공을 <b>손가락으로 끌어</b> 같은 색 바구니에 넣어요. <b>바구니만 톡</b> 해도 돼요.', '틀리면 공이 통 돌아오고 <b>맞는 바구니가 반짝</b>. 공 6개를 넣으면 바구니가 하나 늘어요 (2 → 3 → 4개).'],
      pro: ['<b>빨강 · 파랑 · 노랑 · 초록</b> 이름을 소리로 배움', '바구니 2 → 3 → 4개로 <b>천천히 어려워짐</b>', '끌기가 서툰 3세는 <b>바구니만 톡</b> 해도 됨', '틀려도 혼내는 소리 없이 정답 바구니가 반짝'],
      con: ['색을 구분하기 어려운 아이(색약)는 힘듦 → 완성판에서 바구니에 <b>모양 표시</b>(★ ● ▲ ■)도', '공 바구니 정리(초등용)와 소재가 비슷'] },
    c: { en: 'PEEK-A-BOO', ko: '부캉이 까꿍', short: '까꿍', icon: '🙈', age: '만 3세부터', skill: '톡 · 찾기 · 기억', hero: '../catch/assets/bk-peek.webp',
      how: ['부캉이가 모자 · 헬멧 · 글러브 뒤에 <b>쏙 숨어요</b>. 어디로 가는지 잘 봐요.', '<b>"부캉이 어디 있지?"</b> 하면 물건을 톡! 들어 올려 봐요.', '찾으면 <b>"까꿍!"</b> 빈 곳엔 너구리가 메롱. 마지막 단계는 물건이 <b>천천히 섞여요</b>.'],
      pro: ['이 나이가 <b>제일 좋아하는 까꿍 놀이</b>', '숨는 곳을 눈으로 따라가며 <b>기억력 · 집중력</b>', '빈 곳엔 너구리가 메롱 → <b>웃음 포인트</b>, 틀려도 재미', '3개 → 4개 → 섞기로 <b>4세에게도 도전</b>'],
      con: ['한 판이 짧아 <b>비슷한 장면이 반복</b>', '섞기 단계는 3세에게 어려울 수 있음 (첫 단계만 놀아도 됨)'] },
    d: { en: 'TAP HOMERUN', ko: '뻥! 홈런', short: '홈런', icon: '⚾', age: '만 4세부터', skill: '타이밍 톡 · 야구', hero: '../brick/assets/bk-swing.webp',
      how: ['너구리가 공을 <b>천천히</b> 던져요.', '공이 가까이 오면 <b>화면 아무 데나 톡!</b> 부캉이가 뻥 쳐요.', '<b>홈런!</b> 불꽃이 펑펑. 두 번 놓치면 공이 더 느려지고 <b>"지금!"</b> 동그라미가 떠요.'],
      pro: ['<b>야구부 앱다운 야구 놀이</b>, 형 · 누나처럼 홈런', '공이 느리고 <b>치는 범위가 넓음</b> (헛스윙해도 또 칠 수 있음)', '두 번 놓치면 <b>저절로 쉬워짐</b> (느린 공 + 지금! 표시)', '불꽃 · 응원 소리로 가장 신남'],
      con: ['타이밍 놀이라 <b>3세는 우연히 맞히는 정도</b>', '초등용 「홈런 한 방」과 소재가 같음'] },
    e: { en: 'SHADOW MATCH', ko: '그림자 짝꿍', short: '그림자', icon: '🧩', age: '만 3~4세', skill: '끌기 또는 톡 · 모양 · 낱말', hero: CR + 'bk-idle.webp',
      how: ['위 선반에 야구 물건 <b>그림자</b>가 있어요.', '아래 물건을 <b>끌어서</b> 같은 모양 그림자에 놓아요. 물건 톡 → 그림자 톡도 돼요.', '맞히면 부캉이가 <b>"모자!" "글러브!"</b> 하고 이름을 알려 줘요. 3개 → 4개.'],
      pro: ['<b>모양 구분 + 야구 물건 이름</b>(모자 · 글러브 · 헬멧 · 방망이 …)을 소리로', '차분한 놀이라 <b>잠들기 전</b>에도 좋음', '물건 9가지라 <b>매번 다른 짝</b>', '틀려도 물건이 제자리로 돌아오고 맞는 그림자가 흔들'],
      con: ['화려함은 덜함', '물건 이름을 처음 듣는 아이는 <b>그림만 보고</b> 맞힘 (그래도 놀이는 됨)'] }
  };
  const BG = { a: '../bubble/assets/bg/day.jpg', b: '../catch/assets/a-bg-t.jpg', c: '../catch/assets/a-bg-t.jpg', d: '../bubble/assets/bg/day.jpg', e: '../catch/assets/a-bg-t.jpg' };
  const CLS = { a: 'va', b: 'vb', c: 'vc2', d: 'vd2', e: 've' };
  PZ.boot({ id: 'kids', storage: 'kdp', bg: { night: BG[V] }, onBack });
  const ST = PZ.stage, $ = s => ST.querySelector(s), $$ = s => [...ST.querySelectorAll(s)];
  ST.classList.add('kids');
  const I = INFO[V], DEMO = PZ.demo;
  document.title = I.ko + ' (유아 시안 ' + V.toUpperCase() + ') · 대연초 야구부 게임';
  const R = Math.random, rint = (a, b) => a + Math.floor(R() * (b - a + 1)), pickOne = a => a[Math.floor(R() * a.length)];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const at = e => PZ.local(e, ST);

  // ---------- 목소리 (폰의 읽어 주기 목소리 · 없으면 말풍선만) ----------
  const said = [];
  const TTS = (() => {
    const ok = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window; let voice = null;
    const pick = () => { try { voice = speechSynthesis.getVoices().find(v => /^ko([-_]|$)/i.test(v.lang)) || null; } catch (e) {} };
    if (ok) { pick(); try { speechSynthesis.addEventListener('voiceschanged', pick); } catch (e) {} }
    return t => {
      said.push(t);
      if (!ok || !PZ.opt('snd', true)) return;
      try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; if (voice) u.voice = voice; u.rate = 1; u.pitch = 1.35; speechSynthesis.speak(u); } catch (e) {}
    };
  })();
  let sayT = 0;
  function say(t, o = {}) {
    const el = $('#kSay'); if (!el) return;
    if (!o.nobub) { el.innerHTML = o.html || PZ.esc(t); el.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => el.classList.remove('on'), o.ms || Math.max(1500, t.length * 150)); }
    if (!o.mute) TTS(t);
  }
  const NOTE = [523, 587, 659, 784, 880, 1046, 1175];
  const chime = i => { PZ.tone(NOTE[i % 7], .16, 'triangle', .09); PZ.tone(NOTE[i % 7] * 2, .1, 'sine', .03, 0, .04); };
  const yay = () => [0, 2, 4, 5].forEach((n, i) => PZ.tone(NOTE[n] * (n > 4 ? 1 : 1), .14, 'triangle', .08, 0, i * .09));
  const boing = () => { PZ.tone(330, .22, 'sine', .1, -160); PZ.tone(250, .18, 'sine', .06, 120, .14); };
  function twinkle(p) { PZ.fx.sparks(p.x, p.y, 8, ['#fff', '#ffd23f', '#8fd3ff']); PZ.tone(1320 + R() * 400, .05, 'sine', .04); }

  // ---------- 공통 틀 ----------
  function chrome() {
    const L = document.createElement('div'); L.className = 'pz-layer ' + CLS[V]; L.id = 'game';
    L.innerHTML = `<div class="pz-top"><button class="k-home" id="kHome" aria-label="길게 누르면 나가요">🏠<svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="22"/></svg></button><div class="tt"><small>${I.en} · 유아 시안 ${V.toUpperCase()}</small><b>${I.icon} ${I.ko}</b></div></div>
      <div class="sw">${VS.map(v => `<a href="?v=${v}" class="${v === V ? 'on' : ''}">${v.toUpperCase()} ${INFO[v].short}</a>`).join('')}<button data-a="how" aria-label="하는 법">?</button></div>
      <div class="pz-layer" id="kF"></div><div class="k-say" id="kSay"></div><div class="k-party" id="kParty"></div>`;
    ST.insertBefore(L, $('.pz-fx'));
    // 🏠 나가기는 어른이 길게 (1.2초) — 아이가 톡 쳐서 나가지 않게
    const h = $('#kHome'); let t = 0;
    const stop = () => { clearTimeout(t); h.classList.remove('hold'); };
    h.addEventListener('pointerdown', e => { e.stopPropagation(); h.classList.add('hold'); t = setTimeout(() => { location.href = '../'; }, 1200); });
    h.addEventListener('pointerup', () => { if (h.classList.contains('hold')) { stop(); say('어른이 길게 누르면 나가요', { mute: true }); } });
    h.addEventListener('pointerleave', stop); h.addEventListener('pointercancel', stop);
    return $('#kF');
  }
  function stars(n, on) { let el = $('.k-stars'); if (!el) { el = document.createElement('div'); el.className = 'k-stars'; $('#game').append(el); } el.innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i < on ? 'on' : ''}">⭐</i>`).join(''); }
  function party(img, line) {
    const p = $('#kParty'); p.style.backgroundImage = `url(${img})`;
    p.classList.remove('on', 'dance'); void p.offsetWidth; p.classList.add('on', 'dance');
    PZ.fx.confetti(110); PZ.sfx.win(); PZ.cheer(.3); PZ.vib([30, 40, 30]);
    if (line) say(line);
    setTimeout(() => p.classList.remove('on', 'dance'), 2700);
  }
  function finger(a, b) {
    const f = document.createElement('div'); f.className = 'k-finger'; f.textContent = '👆';
    f.style.left = a.x + 'px'; f.style.top = a.y + 'px'; $('#game').append(f);
    requestAnimationFrame(() => requestAnimationFrame(() => { f.style.left = b.x + 'px'; f.style.top = b.y + 'px'; }));
    setTimeout(() => { f.style.opacity = 0; }, 1500); setTimeout(() => f.remove(), 1800);
  }
  function start(go) {
    if (DEMO) { go(); return; }
    const s = document.createElement('div'); s.className = 'k-start';
    s.innerHTML = `<div class="pic" style="background-image:url(${I.hero})"></div><h1>${I.ko}</h1><p>${I.skill}</p><button class="go" aria-label="시작"></button><div class="age">👶 ${I.age} · 화면 아무 데나 톡!</div>`;
    ST.append(s);
    // 소리 · 목소리는 손가락을 뗄 때(click) 켜져야 폰에서 막히지 않음
    s.addEventListener('click', () => { s.remove(); PZ.sfx.ok(); go(); }, { once: true });
  }
  function side() {
    const li = a => a.map(x => `<li>${x}</li>`).join('');
    document.getElementById('sideL').innerHTML = `<div class="card2"><h3>유아 시안 고르기</h3><div class="tabs2">${VS.map(v => `<a href="?v=${v}" class="${v === V ? 'on' : ''}">${INFO[v].icon} ${v.toUpperCase()} ${INFO[v].ko}</a>`).join('')}</div></div>
      <div class="card2"><h3>${I.icon} 노는 법 · ${I.age}</h3><ul>${li(I.how)}</ul></div>
      <div class="card2"><h3>5가지 모두 같은 약속</h3><ul><li>글 없이 <b>그림 · 목소리</b></li><li>손가락보다 큰 <b>큰 터치</b></li><li><b>실패 · 시간 제한 · 점수 · 순위 없음</b></li><li>🏠 나가기는 <b>어른이 길게</b> 눌러야</li></ul></div>`;
    document.getElementById('sideR').innerHTML = `<div class="card2"><h3>장점</h3><ul class="pro">${li(I.pro)}</ul></div><div class="card2"><h3>단점</h3><ul class="con">${li(I.con)}</ul></div>`;
  }
  function how() {
    PZ.modal(`<div class="hero" style="background-image:url(${I.hero})"></div><h2>${I.icon} ${I.ko}</h2><p style="color:var(--sub);margin:-2px 0 0">유아 시안 ${V.toUpperCase()} · ${I.age} · ${I.skill}</p>
      <ol class="gl">${I.how.map((x, i) => `<li><i>${i + 1}</i><span>${x}</span></li>`).join('')}</ol>
      <p style="font-size:13.5px;color:var(--sub)">🏠 나가기는 1초 넘게 꾹 눌러요 (아이가 실수로 나가지 않게)</p>
      <div class="row"><button class="pz-btn hot" data-a="close">알겠어요!</button></div>`);
  }
  PZ.on('how', how);

  // =====================================================================
  // A · 공 톡톡 — 떠오르는 색 공을 톡 → 뽁 + 숫자 세기, 10개마다 부캉이 춤
  // =====================================================================
  function A() {
    const F = chrome(), L = $('#game');
    L.insertAdjacentHTML('beforeend', `<div class="dots">${'<i></i>'.repeat(10)}</div><div class="cnt"><b id="aN"></b></div>`);
    const COL = [['red', '#ff3b4b'], ['orange', '#ff8a1f'], ['yellow', '#ffd23f'], ['green', '#2fc35a'], ['blue', '#2f6bff'], ['purple', '#a24bff']];
    const NUM = ['하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
    const S = A.S = { balls: [], n: 0, busy: false, next: 0, last: PZ.now(), pops: 0 };
    function spawn(y) {
      const gold = R() < .08, ci = rint(0, 5), r = gold ? 50 : rint(48, 58);
      const b = { x0: rint(70, 290), y: y == null ? 640 + r : y, r, v: rint(55, 80), ph: R() * 6, w: .9 + R() * .8, amp: rint(10, 24), ci, gold, x: 0 };
      b.el = document.createElement('div'); b.el.className = 'ball';
      b.el.style.cssText = `width:${r * 2}px;height:${r * 2}px;background-image:url(${gold ? CR + 'gold.webp' : BL + COL[ci][0] + '.webp'})`;
      F.append(b.el); S.balls.push(b); place(b); return b;
    }
    function place(b) { b.x = b.x0 + Math.sin(b.ph) * b.amp; b.el.style.transform = `translate(${b.x - b.r}px,${b.y - b.r}px)`; }
    function loop(now) {
      const dt = Math.min(.05, (now - S.last) / 1000); S.last = now;
      for (const b of S.balls) { b.y -= b.v * dt; b.ph += dt * b.w; place(b); }
      S.balls = S.balls.filter(b => { if (b.y < 40 - b.r) { b.el.remove(); return false; } return true; });
      if (now > S.next && S.balls.length < 6) { spawn(); S.next = now + rint(650, 1100); }
      requestAnimationFrame(loop);
    }
    function pop(b) {
      S.balls.splice(S.balls.indexOf(b), 1); b.el.remove(); S.pops++;
      const c = b.gold ? '#ffd23f' : COL[b.ci][1];
      PZ.burst(b.x, b.y, b.r * 2.6); PZ.fx.sparks(b.x, b.y, b.gold ? 40 : 22, [c, '#fff', '#ffd23f']);
      PZ.noise(.07, .06, 1800); chime(b.gold ? 6 : b.ci); if (b.gold) PZ.sfx.coin(); PZ.vib(15);
      if (S.busy) return;
      S.n++; const i = S.n - 1;
      const d = $$('.va .dots i')[i]; d.classList.add('on'); d.style.backgroundImage = `url(${b.gold ? CR + 'gold.webp' : BL + COL[b.ci][0] + '.webp'})`;
      const N = $('#aN'); N.textContent = S.n; N.classList.remove('bump'); void N.offsetWidth; N.classList.add('bump');
      if (S.n < 10) { say(NUM[i], { nobub: true }); return; }
      S.busy = true; say('열! 우와, 최고야!'); party(CR + 'bk-cheer.webp');
      for (let k = 0; k < 4; k++) setTimeout(() => spawn().v = 120, k * 120);
      setTimeout(() => { S.n = 0; S.busy = false; N.textContent = ''; $$('.va .dots i').forEach(x => { x.classList.remove('on'); x.style.backgroundImage = ''; }); }, 2800);
    }
    F.addEventListener('pointerdown', e => {
      const p = at(e); let best = null, bd = 1e9;
      for (const b of S.balls) { const d = Math.hypot(b.x - p.x, b.y - p.y); if (d < b.r + 26 && d < bd) { bd = d; best = b; } }
      if (best) pop(best); else twinkle(p);
    });
    start(() => {
      for (let k = 0; k < 4; k++) spawn(260 + k * 95);
      requestAnimationFrame(loop);
      if (DEMO === '1') { [3, 5, 4, 1, 2].forEach(ci => { const b = spawn(500); b.ci = ci; pop(b); }); $('#kSay').classList.remove('on'); }
      if (DEMO === '2') { for (let k = 0; k < 10; k++) { const b = spawn(400); pop(b); } }
      if (!DEMO) say('공을 톡 쳐 봐!');
    });
  }

  // =====================================================================
  // B · 색깔 바구니 — 공을 같은 색 바구니에 (끌기 또는 바구니 톡)
  // =====================================================================
  function B() {
    const F = chrome();
    const C = { red: ['빨간', '#ff4d5e'], blue: ['파란', '#3d7bff'], yellow: ['노란', '#ffc61a'], green: ['초록', '#2fbf5a'] };
    const ORDER = ['red', 'blue', 'yellow', 'green'], PER = 6, HOME = { x: 180, y: 300 };
    const S = B.S = { lv: 2, n: 0, cur: null, busy: true, bks: [], hist: [], idle: 0, ball: null };
    function lay() {
      F.innerHTML = ''; S.bks = [];
      const n = S.lv, W = n === 2 ? 128 : n === 3 ? 100 : 78, g = n === 2 ? 40 : n === 3 ? 16 : 8, x0 = (360 - (n * W + (n - 1) * g)) / 2;
      ORDER.slice(0, n).forEach((k, i) => {
        const b = document.createElement('button'); b.className = 'bk'; b.dataset.k = k;
        b.style.cssText = `left:${x0 + i * (W + g)}px;width:${W}px;--c:${C[k][1]}`;
        const tg = W < 90 ? 46 : 56;
        b.innerHTML = `<div class="tub"><div class="tag" style="width:${tg}px;height:${tg}px;margin-left:${-tg / 2}px;background-image:url(${BL + k}.webp)"></div></div><div class="in"></div><div class="rim"></div>`;
        b.addEventListener('pointerdown', e => { e.stopPropagation(); if (!S.drag) choose(b); });
        F.append(b); S.bks.push({ el: b, k, x: x0 + i * (W + g) + W / 2, w: W });
      });
      const bb = document.createElement('div'); bb.className = 'bb'; F.append(bb); S.ball = bb;
      bb.addEventListener('pointerdown', down);
      stars(PER, S.n);
    }
    const setBall = (x, y) => { S.ball.style.left = x + 'px'; S.ball.style.top = y + 'px'; };
    function next() {
      const ks = ORDER.slice(0, S.lv); let k;
      do { k = pickOne(ks); } while (S.hist.length >= 2 && S.hist.slice(-2).every(h => h === k));
      S.hist.push(k); S.cur = k;
      const bb = S.ball; bb.className = 'bb'; bb.style.transform = 'scale(.2)'; bb.style.display = ''; bb.style.backgroundImage = `url(${BL + k}.webp)`; setBall(HOME.x, HOME.y);
      requestAnimationFrame(() => { bb.classList.add('fly'); bb.style.transform = ''; setTimeout(() => { bb.className = 'bb idle'; S.busy = false; }, 380); });
      PZ.tone(660, .08, 'triangle', .06, 300);
      say(`${C[k][0]} 공! ${C[k][0]} 바구니에 쏙!`, { html: `<img src="${BL + k}.webp"> → 🧺 ${C[k][0]} 바구니에 쏙!` });
      clearTimeout(S.idle); S.idle = setTimeout(hint, 7000);
    }
    function hint() { if (S.busy) return; const b = S.bks.find(x => x.k === S.cur); b.el.classList.add('glow'); finger({ x: HOME.x, y: HOME.y }, { x: b.x, y: 520 }); setTimeout(() => b.el.classList.remove('glow'), 1800); S.idle = setTimeout(hint, 8000); }
    function down(e) {
      if (S.busy) return; e.stopPropagation(); e.preventDefault();
      const bb = S.ball; bb.setPointerCapture(e.pointerId); const p0 = at(e);
      S.drag = { p0, moved: false }; bb.className = 'bb drag';
      const mv = ev => { const p = at(ev); if (Math.hypot(p.x - p0.x, p.y - p0.y) > 8) S.drag.moved = true; setBall(HOME.x + p.x - p0.x, HOME.y + p.y - p0.y); };
      const up = ev => {
        bb.removeEventListener('pointermove', mv); bb.removeEventListener('pointerup', up); bb.removeEventListener('pointercancel', up);
        const p = at(ev), x = HOME.x + p.x - p0.x, y = HOME.y + p.y - p0.y, moved = S.drag.moved; S.drag = null;
        const hit = S.bks.find(b => Math.abs(x - b.x) < b.w / 2 + 14 && y > 440);
        if (hit) { choose(hit.el, { x, y }); return; }
        bb.className = 'bb fly'; setBall(HOME.x, HOME.y); setTimeout(() => { if (!S.busy) bb.className = 'bb idle'; }, 400);
        if (!moved) say(`${C[S.cur][0]} 공!`, { html: `<img src="${BL + S.cur}.webp"> ${C[S.cur][0]} 공!` });
      };
      bb.addEventListener('pointermove', mv); bb.addEventListener('pointerup', up); bb.addEventListener('pointercancel', up);
    }
    function choose(el, from) {
      if (S.busy || !S.cur) return; S.busy = true; clearTimeout(S.idle);
      const b = S.bks.find(x => x.el === el), bb = S.ball;
      if (from) setBall(from.x, from.y);
      bb.className = 'bb fly';
      if (b.k === S.cur) {
        setBall(b.x, 500); bb.style.transform = 'scale(.35)';
        setTimeout(() => {
          bb.style.display = 'none';
          const inn = el.querySelector('.in'), m = document.createElement('img'); m.src = BL + b.k + '.webp';
          const cnt = inn.children.length; m.style.left = (8 + (cnt * 23) % Math.max(10, b.w - 50)) + 'px'; m.style.bottom = (Math.floor(cnt / 3) * 6) + 'px'; inn.append(m);
          el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop');
          PZ.fx.sparks(b.x, 480, 26, [C[b.k][1], '#fff', '#ffd23f']); yay(); PZ.vib(20);
          S.n++; stars(PER, S.n);
          say(`${pickOne(['딩동댕!', '잘했어!', '맞았어!'])} ${C[b.k][0]}색!`);
          setTimeout(() => {
            if (S.n < PER) { next(); return; }
            party(CR + 'bk-win.webp', '다 넣었다! 최고야!');
            setTimeout(() => { S.lv = S.lv >= 4 ? 4 : S.lv + 1; S.n = 0; lay(); setTimeout(next, 300); }, 2800);
          }, 800);
        }, 380);
      } else {
        const tx = HOME.x + (b.x - HOME.x) * .6, ty = HOME.y + (470 - HOME.y) * .6;
        setBall(tx, ty);
        setTimeout(() => { boing(); el.classList.remove('wig'); void el.offsetWidth; el.classList.add('wig'); setBall(HOME.x, HOME.y); }, 380);
        const good = S.bks.find(x => x.k === S.cur);
        setTimeout(() => { good.el.classList.add('glow'); say(`이건 ${C[S.cur][0]} 공이야!`, { html: `이건 <img src="${BL + S.cur}.webp"> ${C[S.cur][0]} 공이야!` }); }, 500);
        setTimeout(() => { good.el.classList.remove('glow'); bb.className = 'bb idle'; S.busy = false; S.idle = setTimeout(hint, 7000); }, 1500);
      }
    }
    F.addEventListener('pointerdown', e => twinkle(at(e)));
    lay();
    start(() => {
      if (DEMO === '2') { S.lv = 3; S.n = 4; lay(); S.bks.forEach((b, i) => { for (let k = 0; k < [2, 1, 1][i]; k++) { const m = document.createElement('img'); m.src = BL + b.k + '.webp'; m.style.left = (8 + k * 23) + 'px'; m.style.bottom = '0px'; b.el.querySelector('.in').append(m); } }); }
      setTimeout(next, DEMO ? 0 : 400);
      if (DEMO === '2') setTimeout(() => { S.busy = false; choose(S.bks.find(b => b.k !== S.cur).el); }, 600);
    });
  }

  // =====================================================================
  // C · 부캉이 까꿍 — 숨는 걸 보고 물건을 톡, 빈 곳엔 너구리 메롱
  // =====================================================================
  function C() {
    const F = chrome();
    const OBJ = ['cap', 'helmet', 'glove', 'trophy'];
    const POS = { 1: [[84, 350], [276, 350], [180, 505]], 2: [[96, 345], [264, 345], [96, 510], [264, 510]], 3: [[70, 430], [180, 430], [290, 430]] };
    const PER = 3;
    const S = C.S = { lv: 1, n: 0, busy: true, objs: [], hide: -1, idle: 0, miss: 0 };
    F.innerHTML = `<div class="bk2" id="cB"></div><div class="peek" id="cP"></div>`;
    const bk = $('#cB'), pk = $('#cP');
    const setP = (el, p) => { el.style.left = p[0] + 'px'; el.style.top = p[1] + 'px'; };
    function lay() {
      $$('.vc2 .obj, .vc2 .shadow').forEach(x => x.remove()); S.objs = [];
      const ps = POS[S.lv], kinds = PZ.shuffle(OBJ.slice(), R).slice(0, ps.length);
      ps.forEach((p, i) => {
        const sh = document.createElement('div'); sh.className = 'shadow'; setP(sh, p); F.append(sh);
        const o = document.createElement('button'); o.className = 'obj'; o.style.backgroundImage = `url(${IT + kinds[i]}.webp)`; setP(o, p);
        o.addEventListener('pointerdown', e => { e.stopPropagation(); tap(i); });
        F.append(o); S.objs.push({ el: o, sh, p: p.slice() });
      });
      stars(PER, S.n);
    }
    async function round() {
      S.busy = true; S.miss = 0; clearTimeout(S.idle);
      S.hide = rint(0, S.objs.length - 1);
      bk.style.transition = 'none'; bk.style.backgroundImage = `url(${CR}bk-idle.webp)`; bk.style.opacity = 1; bk.style.transform = 'scale(.3)'; bk.style.zIndex = 35; setP(bk, [180, 205]);
      void bk.offsetWidth; bk.style.transition = '';
      bk.style.transform = 'none';
      say('부캉이가 숨는대! 잘 봐!'); PZ.tone(523, .1, 'triangle', .07); PZ.tone(784, .14, 'triangle', .07, 0, .1);
      await wait(DEMO ? 300 : 1500);
      const o = S.objs[S.hide];
      bk.style.zIndex = 20; setP(bk, o.p); bk.style.transform = 'scale(.5)'; PZ.sfx.swish();
      await wait(750); bk.style.opacity = 0; o.el.classList.add('wig'); setTimeout(() => o.el.classList.remove('wig'), 1100); PZ.tone(880, .06, 'sine', .05);
      await wait(900);
      if (S.lv === 3) {
        for (let k = 0; k < 2; k++) {
          let a = rint(0, 2), b = rint(0, 1); if (b >= a) b++;
          const A2 = S.objs[a], B2 = S.objs[b], t = A2.p; A2.p = B2.p; B2.p = t;
          [A2, B2].forEach(x => { setP(x.el, x.p); setP(x.sh, x.p); });
          PZ.sfx.swish(); await wait(900);
        }
      }
      say('부캉이 어디 있지?'); S.busy = false;
      S.idle = setTimeout(hint, 7000);
    }
    function hint() { if (S.busy) return; const o = S.objs[S.hide]; o.el.classList.add('wig'); PZ.tone(1046, .06, 'square', .03); PZ.tone(1318, .06, 'square', .03, 0, .1); setTimeout(() => o.el.classList.remove('wig'), 1100); S.idle = setTimeout(hint, 6000); }
    async function tap(i) {
      if (S.busy) return; S.busy = true; clearTimeout(S.idle);
      const o = S.objs[i]; o.el.classList.add('up'); PZ.tone(600, .1, 'triangle', .06, 400);
      setP(pk, o.p);
      if (i === S.hide) {
        pk.style.backgroundImage = `url(../catch/assets/bk-peek.webp)`; pk.style.width = pk.style.height = '130px'; pk.style.marginLeft = '-65px';
        pk.classList.add('on'); say('까꿍! 찾았다!');
        PZ.fx.sparks(o.p[0], o.p[1] - 20, 34); yay(); PZ.vib([20, 30, 20]);
        S.n++; stars(PER, S.n);
        await wait(1900);
        pk.classList.remove('on'); o.el.classList.remove('up');
        if (S.n >= PER) {
          party(CR + 'bk-win.webp', '다 찾았다! 최고야!'); await wait(2900);
          S.lv = S.lv >= 3 ? 3 : S.lv + 1; S.n = 0; lay();
        }
        await wait(300); round();
      } else {
        const rac = S.miss++ % 2 === 0;
        pk.style.backgroundImage = `url(${rac ? RC + 'rac-laugh.webp' : CR + 'ball.webp'})`; pk.style.width = pk.style.height = rac ? '150px' : '80px'; pk.style.marginLeft = rac ? '-75px' : '-40px';
        pk.classList.add('on'); boing();
        say(rac ? '너구리였네! 메롱~' : '여긴 공이네!');
        await wait(1100);
        pk.classList.remove('on'); o.el.classList.remove('up');
        await wait(250); S.busy = false; S.idle = setTimeout(hint, 6000);
      }
    }
    F.addEventListener('pointerdown', e => twinkle(at(e)));
    lay();
    start(async () => {
      if (DEMO === '2') { S.lv = 2; lay(); }
      await round();
      if (DEMO === '1') { $('#kSay').classList.add('on'); }
      if (DEMO === '2') { tap(S.hide); }
    });
  }

  // =====================================================================
  // D · 뻥! 홈런 — 너구리가 천천히 던진 공이 오면 화면 아무 데나 톡
  // =====================================================================
  function D() {
    const F = chrome(), L = $('#game');
    L.insertAdjacentHTML('beforeend', `<div class="pit" id="dP"></div><div class="ring" id="dR"></div><div class="ball2" id="dB"></div><div class="bat" id="dK"></div><div class="arc" id="dA"></div><div class="hr" id="dH">홈런!</div><div class="tap">공이 오면 화면을 톡!</div>`);
    const P0 = { x: 182, y: 300, s: .12 }, P1 = { x: 222, y: 520, s: 1.2 }, PER = 5;
    const S = D.S = { st: 'idle', p: 0, t0: 0, T: 1900, hit0: .55, miss: 0, n: 0, swingAt: 0, help: false };
    const pit = $('#dP'), ball = $('#dB'), bat = $('#dK'), ring = $('#dR'), hr = $('#dH');
    pit.style.backgroundImage = `url(${RC}rac-idle.webp)`; bat.style.backgroundImage = `url(../brick/assets/bk-swing.webp)`;
    ball.style.display = 'none'; ring.style.left = P1.x + 'px'; ring.style.top = P1.y + 'px';
    const lerp = (a, b, k) => a + (b - a) * k;
    function put(x, y, s, r = 0) { ball.style.transform = `translate(${x}px,${y}px) scale(${s}) rotate(${r}deg)`; }
    async function pitch() {
      S.st = 'wind'; pit.style.backgroundImage = `url(${RC}rac-laugh.webp)`;
      S.help = S.miss >= 2; S.T = S.help ? 2700 : 1900; S.hit0 = S.help ? .45 : .55;
      ring.classList.toggle('on', S.help); ring.classList.remove('now');
      await wait(DEMO ? 100 : 750);
      pit.style.backgroundImage = `url(${RC}rac-idle.webp)`; PZ.sfx.swish();
      S.st = 'fly'; S.t0 = PZ.now(); ball.style.display = ''; put(P0.x, P0.y, P0.s);
      requestAnimationFrame(fly);
    }
    function fly(now) {
      if (S.st !== 'fly') return;
      const p = S.p = Math.min(1.15, (now - S.t0) / S.T), k = Math.pow(Math.min(p, 1.15), 1.5);
      put(lerp(P0.x, P1.x, k), lerp(P0.y, P1.y, k), lerp(P0.s, P1.s, Math.pow(p, 1.7)), p * 400);
      if (S.help && p >= S.hit0) ring.classList.add('now');
      if (p >= 1.15) { pass(); return; }
      requestAnimationFrame(fly);
    }
    function swing() {
      const now = PZ.now(); if (now - S.swingAt < 260) return; S.swingAt = now;
      bat.classList.remove('sw'); void bat.offsetWidth; bat.classList.add('sw');
      const a = $('#dA'); a.classList.remove('on'); void a.offsetWidth; a.classList.add('on');
      PZ.noise(.14, .06, 2600);
      if (S.st === 'fly' && S.p >= S.hit0) hit();
    }
    function hit() {
      S.st = 'hit'; S.miss = 0; ring.classList.remove('on', 'now');
      const k = Math.pow(Math.min(S.p, 1), 1.5), x0 = lerp(P0.x, P1.x, k), y0 = lerp(P0.y, P1.y, k), s0 = lerp(P0.s, P1.s, Math.pow(S.p, 1.7));
      const x1 = 180 + rint(-90, 90), t0 = PZ.now();
      PZ.tone(150, .12, 'square', .1, -60); PZ.noise(.1, .1, 900); PZ.fx.sparks(x0, y0, 30, ['#fff', '#ffd23f', '#ff8a1f']); PZ.vib(40);
      (function up(now) {
        const t = Math.min(1, (now - t0) / 1100);
        put(lerp(x0, x1, t), lerp(y0, -40, 1 - Math.pow(1 - t, 2)), lerp(s0, .12, t), t * 900);
        if (t < 1) requestAnimationFrame(up); else ball.style.display = 'none';
      })(t0);
      setTimeout(() => {
        PZ.cheer(.4); hr.classList.add('on'); say('뻥! 홈런!');
        [[90, 150], [270, 130], [180, 90]].forEach(([x, y], i) => setTimeout(() => { PZ.fx.sparks(x, y, 40); PZ.fx.ring(x, y, ['#ffd23f', '#ff3b6b', '#38e8ff'][i]); PZ.noise(.2, .06, 400); }, i * 220));
        S.n++; stars(PER, S.n);
      }, 650);
      setTimeout(() => {
        hr.classList.remove('on');
        if (S.n >= PER) { party(CR + 'bk-win.webp', '홈런왕! 최고야!'); setTimeout(() => { S.n = 0; stars(PER, 0); pitch(); }, 3000); }
        else pitch();
      }, 2300);
    }
    function pass() {
      S.st = 'pass'; ball.style.display = 'none'; S.miss++;
      PZ.tone(120, .1, 'sine', .12, -30); PZ.noise(.05, .06, 300);
      say(S.miss >= 2 ? '천천히 던져 줄게! 공이 오면 톡!' : '괜찮아! 다시!');
      setTimeout(pitch, 1400);
    }
    F.addEventListener('pointerdown', e => { e.preventDefault(); swing(); });
    stars(PER, 0);
    start(() => {
      if (DEMO === '1') { S.miss = 2; pitch(); setTimeout(() => { S.st = 'demo'; }, 100 + 2700 * .62); return; }
      if (DEMO === '2') { S.n = 2; stars(PER, 2); pitch(); setTimeout(swing, 100 + 1900 * .7); setTimeout(() => { S.st = 'demo'; }, 1500); return; }
      say('공이 오면 톡!'); setTimeout(pitch, 900);
    });
  }

  // =====================================================================
  // E · 그림자 짝꿍 — 야구 물건을 같은 모양 그림자에 (끌기 또는 톡 → 톡)
  // =====================================================================
  function E() {
    const F = chrome();
    F.innerHTML = `<div class="shelf"></div><div class="floor"></div>`;
    const NM = { ball: '야구공', bat: '방망이', cap: '모자', glove: '글러브', helmet: '헬멧', trophy: '트로피', medal: '메달', megaphone: '확성기', plate: '홈 베이스' };
    const POS = { 3: { sh: [[70, 255], [180, 255], [290, 255]], it: [[70, 505], [180, 505], [290, 505]], sz: 96 },
      4: { sh: [[110, 200], [250, 200], [110, 312], [250, 312]], it: [[100, 455], [260, 455], [100, 560], [260, 560]], sz: 92 } };
    const S = E.S = { r: 0, sh: [], it: [], sel: null, busy: false, done: 0, idle: 0 };
    function pickSet(n) {
      let ks;
      do { ks = PZ.shuffle(Object.keys(NM), R).slice(0, n); } while (ks.includes('cap') && ks.includes('helmet'));
      return ks;
    }
    function round() {
      $$('.ve .sh, .ve .it').forEach(x => x.remove()); S.sel = null; S.done = 0; S.busy = false;
      const n = S.r < 2 ? 3 : 4, L = POS[n], ks = pickSet(n), order = PZ.shuffle(ks.slice(), R);
      S.sh = ks.map((k, i) => { const el = document.createElement('div'); el.className = 'sh'; place(el, L.sh[i], L.sz); el.style.backgroundImage = `url(${IT + k}.webp)`; F.append(el); el.addEventListener('pointerdown', e => { e.stopPropagation(); if (S.sel) tryMatch(S.sel, sh); }); const sh = { el, k, p: L.sh[i] }; return sh; });
      S.it = order.map((k, i) => { const el = document.createElement('button'); el.className = 'it'; place(el, L.it[i], L.sz); el.style.backgroundImage = `url(${IT + k}.webp)`; F.append(el); const it = { el, k, home: L.it[i], sz: L.sz }; el.addEventListener('pointerdown', e => down(e, it)); return it; });
      stars(n, 0);
      clearTimeout(S.idle); S.idle = setTimeout(hint, 9000);
    }
    function place(el, p, sz) { el.style.left = (p[0] - sz / 2) + 'px'; el.style.top = (p[1] - sz / 2) + 'px'; el.style.width = el.style.height = sz + 'px'; }
    function hint() { const it = S.it.find(x => !x.ok); if (!it || S.busy) return; const sh = S.sh.find(s => s.k === it.k); finger({ x: it.home[0], y: it.home[1] }, { x: sh.p[0], y: sh.p[1] }); S.idle = setTimeout(hint, 9000); }
    function down(e, it) {
      e.stopPropagation(); e.preventDefault(); if (S.busy || it.ok) return;
      clearTimeout(S.idle);
      const el = it.el, p0 = at(e); el.setPointerCapture(e.pointerId); let moved = false;
      const mv = ev => { const p = at(ev); if (!moved && Math.hypot(p.x - p0.x, p.y - p0.y) > 10) { moved = true; el.classList.remove('back', 'sel'); el.classList.add('drag'); } if (moved) place(el, [it.home[0] + p.x - p0.x, it.home[1] + p.y - p0.y], it.sz); };
      const up = ev => {
        el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
        el.classList.remove('drag');
        if (!moved) { // 톡 → 고르기 (그다음 그림자를 톡)
          $$('.ve .it.sel').forEach(x => x.classList.remove('sel')); el.classList.add('sel'); S.sel = it;
          PZ.tone(880, .06, 'triangle', .06); say(NM[it.k] + '!'); return;
        }
        const p = at(ev), x = it.home[0] + p.x - p0.x, y = it.home[1] + p.y - p0.y;
        let best = null, bd = 1e9; for (const s of S.sh) { if (s.ok) continue; const d = Math.hypot(s.p[0] - x, s.p[1] - y); if (d < bd) { bd = d; best = s; } }
        if (best && bd < 80) tryMatch(it, best); else goBack(it);
      };
      el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    }
    function goBack(it) { it.el.classList.add('back'); place(it.el, it.home, it.sz); setTimeout(() => it.el.classList.remove('back'), 360); }
    function tryMatch(it, sh) {
      it.el.classList.remove('sel'); S.sel = null;
      if (it.k === sh.k) {
        it.ok = sh.ok = true; it.el.classList.add('back'); place(it.el, sh.p, it.sz);
        setTimeout(() => { it.el.classList.add('done'); sh.el.classList.add('done'); PZ.fx.sparks(sh.p[0], sh.p[1], 26); }, 340);
        chime(S.done + 2); PZ.tone(NOTE[(S.done + 4) % 7], .16, 'triangle', .07, 0, .1); PZ.vib(20);
        S.done++; stars(S.sh.length, S.done);
        say(`${NM[it.k]}!`, { html: `<img src="${IT + it.k}.webp"> ${NM[it.k]}!` });
        if (S.done >= S.sh.length) { S.busy = true; setTimeout(() => party(CR + 'bk-cheer.webp', '다 찾았다! 최고야!'), 700); setTimeout(() => { S.r++; round(); }, 3600); }
        else S.idle = setTimeout(hint, 9000);
      } else {
        goBack(it); boing();
        const good = S.sh.find(s => s.k === it.k); good.el.classList.remove('wig'); void good.el.offsetWidth; good.el.classList.add('wig');
        say(`${NM[it.k]} 그림자는 어디 있을까?`);
        S.idle = setTimeout(hint, 9000);
      }
    }
    F.addEventListener('pointerdown', e => twinkle(at(e)));
    start(() => {
      round();
      if (DEMO === '1') { const it = S.it[0], sh = S.sh.find(s => s.k === it.k); tryMatch(it, sh); setTimeout(() => { const i2 = S.it.find(x => !x.ok); place(i2.el, [i2.home[0] + 30, i2.home[1] - 120], i2.sz); i2.el.classList.add('drag'); }, 500); }
      if (DEMO === '2') { S.it.forEach(it => tryMatch(it, S.sh.find(s => s.k === it.k))); }
      if (!DEMO) say('같은 모양을 찾아 줘!');
    });
  }

  function onBack() { if (PZ.isOpen()) { PZ.close(); return true; } return false; }
  side();
  ({ a: A, b: B, c: C, d: D, e: E })[V]();
  window.__kd = { V, said, A, B, C, D, E };
})();
