// [D35-02] 숫자야구 추리왕 (games/numbase/game.js)
//   혼자: 너구리 투수가 숨긴 숫자 3개(1~9, 겹치지 않음)를 9이닝 안에 맞히기. 스트라이크 = 숫자 · 자리 다 맞음, 볼 = 숫자만, 아웃 = 하나도 없음
//   🤝 둘이면 1:1 진짜 숫자야구(서로 숫자를 숨기고 번갈아 맞히기), 셋 이상이면 같은 숫자를 누가 먼저 맞히나
//   점수(팀 순위): 이긴 판만 (10 - 이닝) × 1000 + 빨리 푼 보너스. 시험용 주소(?seed ?demo)는 팀 순위 제외 (rank.js)
(function () {
  'use strict';
  const IMG = n => `../pzkit/assets/n${n}.webp`;
  const LINES = {
    start: ['흐흐, 이번 숫자는 절대 못 맞힐걸?', '숫자 세 개 꽁꽁 숨겼지롱~', '9번 안에 맞혀 보시지!'],
    out: ['하하! 하나도 없지롱~', '완전 빗나갔어!', '아웃! 아웃!'],
    some: ['흠… 조금 맞았네?', '어쭈, 감이 좋은데?', '아직 멀었어~'],
    close: ['헉! 거의 다 왔잖아?!', '두… 두 개나?!', '으악, 들킬 것 같아!'],
    win: ['으아악! 들켰다!', '말도 안 돼…!'],
    lose: ['내가 이겼다~!', '다음에 또 도전해!']
  };
  const pick = (a, r = Math.random) => a[Math.floor(r() * a.length)];
  let S = null, rnd = PZ.mkRnd(PZ.seed());

  PZ.boot({ id: 'numbase', unit: '점', bg: { night: '../homerun/assets/arena_t.webp', day: '../catch/assets/b-bg-t.jpg' }, onBack });
  const ST = PZ.stage, $ = s => ST.querySelector(s);

  // ---------- 화면 틀 ----------
  function build() {
    const L = document.createElement('div'); L.className = 'pz-layer'; L.id = 'game';
    L.innerHTML = `<div class="pz-top"><button class="pz-ib" data-a="pause" aria-label="멈춤">‖</button><div class="tt"><small>NUMBER BASEBALL</small><b>숫자야구 추리왕</b></div>
        <div class="pz-chip"><small>이닝</small><b id="cInn">1회</b></div><div class="pz-chip"><small>시간</small><b id="cTime">0:00</b></div></div>
      <div class="scene"><div class="board pz-led"><div class="msg" id="msg"><span></span></div><div class="hid" id="hid"><i></i><i></i><i></i></div>
          <div class="cnt" id="cnt"><div class="s"><em>S</em><i></i><i></i></div><div class="b"><em>B</em><i></i><i></i><i></i></div><div class="o"><em>O</em><i></i></div></div></div>
        <div class="rac" id="rac"></div><div class="rival" id="rival"><b id="rvName">친구</b><small>내 숫자</small><div class="mine" id="mine"></div><small id="rvTurn"></small></div>
        <div class="tbar"><i id="tbar"></i></div></div>
      <div class="hist pz-glass" id="hist"><div class="col"><h4 id="h0">나</h4><div class="rows" id="rows0"></div></div><div class="col"><h4 id="h1">친구</h4><div class="rows" id="rows1"></div></div></div>
      <div class="pick" id="pick"><span></span><span></span><span></span></div>
      <div class="keys" id="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}" style="background-image:url(${IMG(n)})" aria-label="${n}"></button>`).join('')}</div>
      <div class="side"><button class="pz-btn del" id="bDel">⌫ 지우기</button><button class="pz-btn memo" id="bMemo">✏️ 메모</button><button class="pz-btn hot throw" id="bThrow">던지기!<small>⚾ 공 3개를 골라요</small></button></div>`;
    ST.insertBefore(L, $('.pz-fx'));
    $('#keys').addEventListener('click', e => { const b = e.target.closest('button'); if (b) key(+b.dataset.n); });
    $('#bDel').onclick = () => { if (!S || S.lock) return; if (S.sel.length) { S.sel.pop(); PZ.sfx.undo(); draw(); } };
    $('#bMemo').onclick = () => { if (!S) return; S.memo = !S.memo; PZ.sfx.tap(); draw(); if (S.memo) PZ.toast('톡 → ✕ 없음 · 한 번 더 → ◯ 있음', 1500); };
    $('#bThrow').onclick = () => S && (S.phase === 'hide' ? hideMine() : thr());
  }
  const game = () => $('#game');
  function say(t, run) { const m = $('#msg'); m.querySelector('span').textContent = t; m.classList.toggle('run', !!run || t.length > 15); }
  function racPose(p, hop) { const r = $('#rac'); r.classList.remove('shock', 'laugh'); if (p) r.classList.add(p); if (hop) { r.classList.remove('hop'); void r.offsetWidth; r.classList.add('hop'); } }
  function lamps(s, b, o) { ST.querySelectorAll('#cnt .s i').forEach((el, i) => el.classList.toggle('on', i < s)); ST.querySelectorAll('#cnt .b i').forEach((el, i) => el.classList.toggle('on', i < b)); ST.querySelector('#cnt .o i').classList.toggle('on', !!o); }

  // ---------- 새 판 ----------
  // mode: 'solo' | 'race'(셋 이상, 같은 숫자) | 'duel'(둘이서)
  function newGame(mode, seed) {
    if (!game()) build();
    rnd = PZ.mkRnd(seed || PZ.seed());
    const secret = PZ.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rnd).slice(0, 3);
    S = { mode, secret, tries: [], opp: [], sel: [], marks: {}, memo: false, t0: PZ.now(), over: false, lock: false, phase: mode === 'duel' ? 'hide' : 'play', turn: 0 };
    game().classList.toggle('duel', mode === 'duel'); game().classList.toggle('race', mode === 'race'); ST.classList.toggle('pz-oppside', mode === 'race');
    ST.querySelectorAll('#hid i').forEach(i => { i.className = ''; i.style.backgroundImage = ''; });
    lamps(0, 0, 0); racPose(''); $('#rows0').innerHTML = ''; $('#rows1').innerHTML = '';
    if (mode !== 'duel') { for (let k = 0; k < 9; k++) rowEmpty(k); say(pick(LINES.start), true); }
    else { $('#h0').textContent = '내가 맞히기'; $('#h1').textContent = '친구가 맞히기'; say('내 숫자 3개를 골라 숨겨요!', true); }
    draw(); PZ.awake(true);
    if (mode === 'race') PZ.race.prog(0, '1회');
  }
  // 솔로 기록판: 1~5회 왼쪽, 6~9회 오른쪽
  function rowEl(k) { return ST.querySelector(`.hist .r[data-k="${k}"]`); }
  function rowEmpty(k) { const c = $(k < 5 ? '#rows0' : '#rows1'); c.insertAdjacentHTML('beforeend', `<div class="r empty" data-k="${k}"><span class="n">${k + 1}</span><span class="g"></span><span class="res"></span></div>`); }
  function resHtml(t) { return t.s === 3 ? '<span class="hr">HOMERUN</span>' : t.s + t.b === 0 ? '<span class="out">OUT</span>' : '<span class="d ds"></span>'.repeat(t.s) + '<span class="d db"></span>'.repeat(t.b) + `<span class="t">${t.s}S ${t.b}B</span>`; }
  function fillRow(el, t, k) { el.className = 'r in'; el.innerHTML = `<span class="n">${k + 1}</span><span class="g">${t.g.map(n => `<i style="background-image:url(${IMG(n)})"></i>`).join('')}</span><span class="res">${t.skip ? '<span class="out">시간 초과</span>' : resHtml(t)}</span>`; }
  function duelRow(col, t, k) { const c = $('#rows' + col); const d = document.createElement('div'); c.append(d); fillRow(d, t, k); c.scrollTop = c.scrollHeight; }

  function draw() {
    if (!S) return;
    const sl = ST.querySelectorAll('#pick span'); sl.forEach((el, i) => { const n = S.sel[i]; el.className = n ? 'f' : ''; el.style.backgroundImage = n ? `url(${IMG(n)})` : ''; el.style.transform = ''; el.style.opacity = ''; });
    ST.querySelectorAll('#keys button').forEach(b => { const n = +b.dataset.n; b.classList.toggle('used', S.sel.includes(n)); b.classList.toggle('mx', S.marks[n] === 1); b.classList.toggle('mo', S.marks[n] === 2); });
    $('#keys').classList.toggle('memo', S.memo);
    const myTurn = S.mode !== 'duel' || S.phase === 'hide' || (S.phase === 'play' && isMyTurn());
    $('#keys').classList.toggle('off', S.over || S.lock || !myTurn);
    const m = $('#bMemo'); m.classList.toggle('on', S.memo); m.textContent = S.memo ? '✏️ 메모 끄기' : '✏️ 메모';
    const tb = $('#bThrow'); tb.classList.toggle('ready', S.sel.length === 3 && myTurn && !S.over);
    tb.innerHTML = S.phase === 'hide' ? '숨기기!<small>🤫 내 숫자 3개</small>' : `던지기!<small>${S.sel.length < 3 ? `⚾ ${3 - S.sel.length}개 더 골라요` : '⚾ 준비 완료!'}</small>`;
    tb.disabled = !myTurn || S.over;
    if (S.mode !== 'duel') {
      ST.querySelectorAll('.hist .r').forEach(r => r.classList.toggle('now', +r.dataset.k === S.tries.length && !S.over));
      $('#cInn').textContent = Math.min(9, S.tries.length + 1) + '회';
    } else $('#cInn').textContent = Math.min(9, S.tries.length + 1) + '회';
  }
  function key(n) {
    if (!S || S.over || S.lock) return;
    if (S.memo && S.phase !== 'hide') { S.marks[n] = ((S.marks[n] || 0) + 1) % 3; PZ.sfx.tap(); return draw(); }
    const i = S.sel.indexOf(n); if (i >= 0) { S.sel.splice(i, 1); PZ.sfx.undo(); return draw(); }
    if (S.sel.length >= 3) { PZ.shake($('#pick')); PZ.sfx.bad(); return; }
    S.sel.push(n); PZ.sfx.pick(); PZ.vib(8); draw(); emit('sel');
  }
  const judge = (sec, g) => { let s = 0, b = 0; g.forEach((n, i) => { if (sec[i] === n) s++; else if (sec.includes(n)) b++; }); return { s, b }; };

  // 고른 공이 전광판으로 날아가는 연출
  async function flyBalls(g) {
    const from = [...ST.querySelectorAll('#pick span')], to = [...ST.querySelectorAll('#hid i')];
    PZ.sfx.swish();
    from.forEach((el, i) => { const a = PZ.center(el), b = PZ.center(to[i]); const f = document.createElement('div'); f.className = 'fly'; f.style.backgroundImage = `url(${IMG(g[i])})`; f.style.left = a.x - 25 + 'px'; f.style.top = a.y - 25 + 'px'; ST.append(f); el.style.opacity = 0;
      requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transitionDelay = i * 60 + 'ms'; f.style.transform = `translate(${b.x - a.x}px, ${b.y - a.y}px) scale(.6)`; f.style.opacity = 0; })); setTimeout(() => f.remove(), 700); });
    await PZ.sleep(520); PZ.sfx.thud(); to.forEach(i => PZ.fx.sparks(PZ.center(i).x, PZ.center(i).y, 6, ['#38e8ff', '#fff']));
  }
  async function showResult(t) {
    lamps(0, 0, 0);
    if (t.s + t.b === 0) { await PZ.sleep(150); lamps(0, 0, 1); PZ.sfx.out(); return; }
    for (let i = 0; i < t.s; i++) { await PZ.sleep(170); lamps(i + 1, 0, 0); PZ.sfx.strike(); }
    for (let i = 0; i < t.b; i++) { await PZ.sleep(170); lamps(t.s, i + 1, 0); PZ.sfx.ball(); }
  }
  async function thr() {
    if (!S || S.over || S.lock || S.phase !== 'play') return;
    if (S.mode === 'duel' && !isMyTurn()) return;
    if (S.sel.length < 3) { PZ.toast('공 3개를 골라요', 900, true); PZ.sfx.bad(); PZ.shake($('#pick')); return; }
    const g = S.sel.slice(); S.lock = true; draw();
    if (S.mode === 'duel') { PZ.net.ses.send('g', { i: S.tries.length, d: g }); }
    const sec = S.mode === 'duel' ? S.oppSecret : S.secret;
    const t = Object.assign({ g }, judge(sec, g)); S.tries.push(t); S.sel = [];
    await flyBalls(g); draw();
    await showResult(t);
    const k = S.tries.length - 1;
    if (S.mode === 'duel') duelRow(0, t, k); else fillRow(rowEl(k), t, k);
    emit('thrown');
    if (S.mode !== 'duel') {
      if (t.s === 3) return win();
      racPose(t.s + t.b === 0 ? 'laugh' : t.s >= 2 ? 'shock' : '', true);
      say(pick(t.s + t.b === 0 ? LINES.out : t.s >= 2 ? LINES.close : LINES.some));
      PZ.toast(t.s + t.b === 0 ? 'OUT!' : `${t.s}S ${t.b}B`, 800, t.s + t.b === 0);
      if (S.mode === 'race') PZ.race.prog(S.tries.length / 9 * .95, `${S.tries.length + 1}회 · ${t.s}S${t.b}B`);
      if (S.tries.length >= 9) return lose();
      S.lock = false; draw(); return;
    }
    duelAfterMine(t);
  }
  async function revealSecret(sec, good) {
    const hs = [...ST.querySelectorAll('#hid i')];
    for (let i = 0; i < 3; i++) { await PZ.sleep(180); hs[i].style.backgroundImage = `url(${IMG(sec[i])})`; hs[i].classList.add('open'); if (good) { const c = PZ.center(hs[i]); PZ.burst(c.x, c.y, 110); PZ.fx.sparks(c.x, c.y, 14); PZ.sfx.coin(); } else PZ.sfx.tap(); }
  }
  async function win() {
    S.over = true; const n = S.tries.length, t = PZ.now() - S.t0; PZ.awake(false); draw();
    racPose('shock', true); say(pick(LINES.win)); lamps(3, 0, 0);
    await revealSecret(S.secret, true);
    PZ.banner('홈런!', `${n}이닝 만에 맞혔어요`, 1400); PZ.fx.confetti(); PZ.sfx.win(); PZ.cheer(); PZ.vib([40, 60, 40]);
    await PZ.sleep(1300);
    if (S.mode === 'race') { PZ.race.finish(n * 1e6 + Math.round(t), `${n}회 ${PZ.fmtT(t)}`); return; }
    const score = (10 - n) * 1000 + Math.max(0, 300 - Math.floor(t / 1000)) * 4, nb = PZ.best(score);
    PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/bk-win.webp)"></div><h2>🎉 홈런!</h2>
      <p>숨은 숫자 <b style="font:24px var(--nf);letter-spacing:6px;color:var(--gold)">${S.secret.join(' ')}</b></p><div class="big">${PZ.fmt(score)}점</div>
      <p>${n}이닝 · ${PZ.fmtT(t)}${nb ? ' · <b style="color:var(--gold)">최고 기록!</b>' : ''}<br><small style="color:var(--sub)">적은 이닝 · 빠른 시간일수록 점수가 커요</small></p>
      <div class="row"><button class="pz-btn ghost" data-a="home">처음 화면</button><button class="pz-btn hot" data-a="again">한 판 더</button></div>`);
    if (!S.tut) PZ.rank.submit(score);
  }
  async function lose() {
    S.over = true; const t = PZ.now() - S.t0; PZ.awake(false); draw();
    racPose('laugh', true); say(pick(LINES.lose)); await revealSecret(S.secret, false); PZ.sfx.lose();
    await PZ.sleep(900);
    if (S.mode === 'race') { PZ.race.finish(10 * 1e6 + Math.round(t), '9회 실패'); return; }
    PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/bk-sad.webp)"></div><h2>경기 끝!</h2><p>숨은 숫자는 <b style="font:24px var(--nf);letter-spacing:6px;color:var(--gold)">${S.secret.join(' ')}</b> 였어요.</p>
      <p>✏️ <b style="color:var(--ok)">메모</b>로 없는 숫자에 ✕, 있는 숫자에 ◯ 를 표시하면 훨씬 쉬워요!</p><div class="row"><button class="pz-btn ghost" data-a="home">처음 화면</button><button class="pz-btn hot" data-a="again">다시 도전</button></div>`);
  }

  // ---------- 🤝 둘이서: 진짜 숫자야구 ----------
  //   1) 각자 숫자 3개를 숨김('sec')  2) 방장부터 번갈아 상대 숫자 맞히기('g')
  //   먼저 던진 쪽이 맞혀도 같은 횟수만큼 상대에게 기회 → 둘 다 맞히면 무승부. 9번씩 던져도 못 맞히면 무승부
  const TURN_MS = 40000;
  const isMyTurn = () => S && S.mode === 'duel' && S.phase === 'play' && ((S.tries.length + S.opp.length) % 2 === 0) === S.first;
  function hideMine() {
    if (S.sel.length < 3) { PZ.toast('숨길 숫자 3개를 골라요', 1000, true); PZ.sfx.bad(); return; }
    S.mine = S.sel.slice(); S.sel = []; S.phase = 'wait'; PZ.net.ses.send('sec', { d: S.mine }); PZ.sfx.ok();
    $('#mine').innerHTML = S.mine.map(n => `<i style="background-image:url(${IMG(n)})"></i>`).join('');
    say('친구가 숫자를 숨기는 중…', true); draw(); duelGo();
  }
  function duelGo() {
    if (!S.mine || !S.oppSecret || S.phase === 'play') return;
    S.phase = 'play'; S.turnAt = PZ.now(); PZ.banner('플레이 볼!', S.first ? '내가 먼저 던져요' : '친구가 먼저 던져요', 1200); PZ.sfx.ok(); turnUi();
  }
  function turnUi() {
    const mine = isMyTurn(); S.turnAt = PZ.now(); S.lock = false;
    say(mine ? `내 차례! ${S.oppName}의 숫자를 맞혀요` : `${S.oppName} 차례… 내 숫자를 노리는 중`, true);
    $('#rvTurn').textContent = mine ? '⏳ 친구가 기다려요' : '🎯 친구가 던지는 중'; draw();
  }
  function duelAfterMine(t) {
    if (t.s === 3) S.myHit = S.tries.length;
    PZ.toast(t.s === 3 ? '홈런!' : t.s + t.b === 0 ? 'OUT!' : `${t.s}S ${t.b}B`, 800, t.s + t.b === 0);
    if (t.s === 3) { PZ.burst(180, 140, 160); PZ.fx.sparks(180, 140, 24); PZ.sfx.win(); }
    duelCheck() || turnUi();
  }
  function oppGuess(m) {
    if (!S || S.mode !== 'duel' || S.phase !== 'play' || isMyTurn() || !m || m.i !== S.opp.length) return;
    const g = Array.isArray(m.d) ? m.d.map(Number).filter(n => n >= 1 && n <= 9).slice(0, 3) : null;
    const t = g && g.length === 3 ? Object.assign({ g }, judge(S.mine, g)) : { g: [], s: 0, b: 0, skip: true };
    S.opp.push(t); duelRow(1, t, S.opp.length - 1);
    if (t.s === 3) { S.oppHit = S.opp.length; PZ.toast(`${S.oppName} 홈런! 내 숫자가 들켰어요`, 1300, true); PZ.sfx.out(); }
    else PZ.sfx.ball();
    duelCheck() || turnUi();
  }
  // 끝났나? (같은 횟수를 던진 뒤에만 판정)
  function duelCheck() {
    const a = S.tries.length, b = S.opp.length; if (a !== b) { if (!(S.myHit || S.oppHit)) return false; }
    const done = (a === b) && (S.myHit || S.oppHit || a >= 9);
    if (!done) return false;
    S.over = true; S.phase = 'end'; PZ.awake(false); draw();
    const res = S.myHit && S.oppHit ? 'draw' : S.myHit ? 'win' : S.oppHit ? 'lose' : 'draw';
    revealSecret(S.oppSecret, res === 'win');
    setTimeout(() => {
      const ses = PZ.net.ses; if (ses) ses.record(res === 'win');
      if (res === 'win') { PZ.fx.confetti(); PZ.sfx.win(); PZ.cheer(); } else if (res === 'lose') PZ.sfx.lose();
      PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/${res === 'win' ? 'bk-win' : res === 'lose' ? 'bk-sad' : 'bk-cheer'}.webp)"></div>
        <h2>${res === 'win' ? '🏆 이겼어요!' : res === 'lose' ? '아쉽게 졌어요' : '무승부!'}</h2>
        <p>${PZ.esc(S.oppName)}의 숫자 <b style="font:22px var(--nf);letter-spacing:5px;color:var(--gold)">${S.oppSecret.join(' ')}</b> · 내 숫자 <b style="font:22px var(--nf);letter-spacing:5px">${S.mine.join(' ')}</b></p>
        <p>나 ${S.myHit ? S.myHit + '번 만에 맞힘' : '못 맞힘'} · 친구 ${S.oppHit ? S.oppHit + '번 만에 맞힘' : '못 맞힘'}</p>
        <div class="row">${ses && ses.isHost ? '<button class="pz-btn hot" data-a="netAgain">한 판 더</button>' : '<button class="pz-btn ghost" disabled>방장이 「한 판 더」</button>'}<button class="pz-btn ghost" data-a="netLeave">나가기</button></div>`);
    }, 1300);
    return true;
  }
  function netOpen(code) {
    PZ.net.open({ title: '숫자야구 대결', min: 2, max: 6,
      rules: '둘이면 <b>진짜 숫자야구</b>: 서로 숫자 3개를 숨기고 번갈아 맞혀요. 셋 이상이면 같은 숨은 숫자를 누가 먼저 맞히나 겨뤄요.',
      setup: () => ({ seed: (Math.random() * 4294967295) >>> 0 }),
      onStart: ses => {
        const ps = ses.players.filter(p => !p.left);
        if (ps.length === 2) {
          newGame('duel', ses.setup.seed);
          const op = ps.find(p => !p.me); S.oppName = op ? op.name : '친구'; S.first = !!ses.isHost;
          $('#rvName').textContent = S.oppName; $('#h0').textContent = `나 ⚾ ${S.oppName} 숫자`; $('#h1').textContent = `${S.oppName} ⚾ 내 숫자`;
          ses.on('sec', m => { if (!S || S.mode !== 'duel' || S.oppSecret) return; const d = Array.isArray(m && m.d) ? m.d.map(Number) : []; if (d.length === 3 && new Set(d).size === 3 && d.every(n => n >= 1 && n <= 9)) { S.oppSecret = d; duelGo(); } });
          ses.on('g', m => oppGuess(m));
          ses.on('left', () => { if (S && S.mode === 'duel' && !S.over) { S.over = true; PZ.modal(`<h2>친구가 나갔어요</h2><p>대결이 끝났어요.</p><div class="row"><button class="pz-btn hot" data-a="netLeave">나가기</button></div>`); } });
          $('#mine').innerHTML = '<i style="background-image:url(../pzkit/assets/q.webp)"></i>'.repeat(3);
        } else { newGame('race', ses.setup.seed); PZ.race.start(ses); }
      },
      onLobby: () => { S = null; },
      onExit: () => { S = null; home(); }
    }, code);
  }

  // ---------- 첫 연습 (처음 한 번) ----------
  const W = {}; const emit = k => { const f = W[k]; if (f) { delete W[k]; f(); } }; const waitFor = k => new Promise(r => { W[k] = r; });
  async function tutorial() {
    newGame('solo', 7); S.tut = true; S.secret = [3, 7, 5];
    await PZ.coach('너구리 투수가 전광판 뒤에 <b>숫자 3개</b>를 숨겼어요. 1부터 9까지, 같은 숫자는 없어요.', { el: $('.board'), y: 236 });
    PZ.coach('아래 공에서 <b>숫자 3개</b>를 차례로 눌러요. 다시 누르면 빠져요.', { el: $('#keys'), y: 250, next: null, pad: 8 });
    while (S.sel.length < 3) await waitFor('sel');
    PZ.coach('좋아요! 이제 <b>던지기!</b>를 눌러요.', { el: $('#bThrow'), y: 250, next: null });
    await waitFor('thrown'); await PZ.sleep(300);
    await PZ.coach('<b>S(스트라이크)</b> = 숫자와 자리가 다 맞음<br><b>B(볼)</b> = 숫자는 있는데 자리가 다름<br><b>O(아웃)</b> = 하나도 없음', { el: $('#cnt'), y: 236 });
    await PZ.coach('<b>✏️ 메모</b>를 켜고 숫자를 누르면 ✕(없음) · ◯(있음) 표시가 돼요. 추리할 때 써 봐요!', { el: $('#bMemo'), y: 250 });
    await PZ.coach('9번 안에 <b>3S</b>를 만들면 홈런! 이제 진짜 경기를 시작해요.', { y: 300, next: '시작! ▶' });
    PZ.coachOff(); PZ.set('tut', 1); newGame('solo');
  }

  // ---------- 처음 화면 · 멈춤 ----------
  const HOW = ['너구리 투수가 <b>1~9 중 숫자 3개</b>를 숨겨요. 같은 숫자는 없어요.', '공 3개를 골라 <b>던지기!</b> 숫자와 자리가 맞으면 <b>S</b>, 숫자만 맞으면 <b>B</b>, 하나도 없으면 <b>OUT</b>.', '<b>9이닝</b> 안에 3S를 만들면 홈런! 적은 이닝일수록 점수가 커요.', '<b>✏️ 메모</b>로 ✕ · ◯ 를 표시하며 추리해요.', '🤝 <b>친구랑 대결</b>: 둘이면 서로 숫자를 숨기고 번갈아 맞히는 진짜 숫자야구!'];
  function home() {
    const g = game(); if (g) g.remove(); S = null; PZ.close(); PZ.coachOff(); PZ.awake(false); ST.classList.remove('pz-oppside'); PZ.race.bar();
    const b = PZ.get('best', 0);
    PZ.title({ key: 'assets/key.webp', en: 'NUMBER BASEBALL', ko: '숫자야구 추리왕', dayBg: true,
      desc: '너구리 투수가 숨긴 숫자 3개를<br>스트라이크 · 볼 힌트로 추리해요!', best: b ? `내 최고 기록 <b>${PZ.fmt(b)}</b>점` : '',
      onSolo: () => PZ.get('tut', 0) ? newGame('solo') : tutorial(), onVs: () => netOpen(''), onHow: () => PZ.how(HOW, () => { PZ.hideTitle(); tutorial(); }) });
  }
  PZ.on('again', () => { PZ.close(); newGame('solo'); });
  PZ.on('home', home);
  PZ.on('pause', () => { if (!S) return; PZ.modal(`<h2>잠깐 멈춤</h2><p>${S.mode === 'duel' ? '대결 중이에요. 나가면 대결이 끝나요.' : '숨은 숫자는 그대로예요.'}</p><div class="row"><button class="pz-btn ghost" data-a="${PZ.net.on() ? 'netLeave' : 'home'}">${PZ.net.on() ? '대결 나가기' : '처음 화면'}</button><button class="pz-btn hot" data-a="close" data-pause>계속하기</button></div>`); });
  function onBack() { if (PZ.isOpen()) { PZ.close(); return true; } if (S && !S.over) { PZ.ACT.pause(); return true; } if (!PZ.titleOn) { home(); return true; } return false; }

  // 대결 시간 막대 · 시계
  setInterval(() => {
    if (!S || !game()) return;
    if (!S.over && S.phase === 'play') $('#cTime').textContent = PZ.clock(PZ.now() - S.t0);
    if (S.mode === 'duel' && S.phase === 'play' && !S.over) {
      const left = TURN_MS - (PZ.now() - S.turnAt); $('#tbar').style.transform = `scaleX(${Math.max(0, left / TURN_MS)})`;
      if (left <= 0 && isMyTurn() && !S.lock) { S.lock = true; S.sel = []; PZ.net.ses.send('g', { i: S.tries.length, d: null }); const t = { g: [], s: 0, b: 0, skip: true }; S.tries.push(t); duelRow(0, t, S.tries.length - 1); PZ.toast('시간 초과!', 900, true); duelCheck() || turnUi(); }
    }
  }, 200);

  // ---------- 시작 ----------
  const room = window.DYNet && DYNet.roomFromUrl();
  if (PZ.demo) { PZ.hideTitle(); newGame('solo', 11); S.secret = [3, 7, 5]; const demo = async () => { for (const g of [[1, 2, 3], [4, 5, 6], [3, 5, 9], [3, 8, 5]]) { S.sel = g; await thr(); } S.marks = { 1: 1, 2: 1, 4: 1, 6: 1, 8: 1, 9: 1, 3: 2, 5: 2 }; S.sel = [3, 7]; draw(); }; demo(); }
  else { home(); if (room) setTimeout(() => netOpen(room), 300); }
  window.__nb = { get S() { return S; }, newGame, thr, key, judge };
})();
