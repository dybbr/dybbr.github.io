// [D39-02] 볼카운트 지킴이 (games/count/game.js)
//   오늘은 내가 전광판 담당! 처음 카운트를 보고, 전광판이 꺼진 동안 지나가는 투구를 머릿속으로 세어
//   볼(B) · 스트라이크(S) · 아웃(O) 불을 맞게 켜요. 함정: 볼 4개 = 볼넷, 스트라이크 3개 = 삼진, 2스트라이크 뒤 파울은 그대로, 아웃 3개 = 체인지
//   갈수록 투구가 늘고(2 → 8개) 빨라지고, 새 함정이 하나씩 나옴 (3번째 안타 · 아웃, 5번째 몸에 맞는 공, 7번째 번트 파울, 9번째 파울 팁)
//   틀리면 ❤ 하나 (3개). 점수(팀 순위) = 맞힌 문제마다 투구 수 × 100 + 연속 보너스 + 빨리 답한 보너스
//   🤝 친구랑 대결: 모두 같은 투구 순서(같은 씨앗)로 10문제 서바이벌, 점수 순. 시험용 주소(?seed ?demo)는 팀 순위 제외 (rank.js)
(function () {
  'use strict';
  const EV = {
    ball: { t: '볼!', s: '스트라이크 존을 벗어났어요', c: '#3fe07a', n: '볼' },
    strike: { t: '스트라이크!', s: '타자가 그냥 지켜봤어요', c: '#ffd23f', n: '스트라이크' },
    swing: { t: '헛스윙!', s: '방망이가 허공을 갈랐어요', c: '#ffd23f', n: '헛스윙' },
    foul: { t: '파울!', s: '공이 옆으로 튀어 나갔어요', c: '#ff9a3c', n: '파울' },
    hit: { t: '안타!', s: '타자는 1루로 · 다음 타자가 나와요', c: '#ff6fb0', n: '안타' },
    gout: { t: '땅볼 아웃!', s: '아웃 하나 · 다음 타자가 나와요', c: '#ff3b6b', n: '땅볼 아웃' },
    fout: { t: '뜬공 아웃!', s: '아웃 하나 · 다음 타자가 나와요', c: '#ff3b6b', n: '뜬공 아웃' },
    hbp: { t: '몸에 맞는 공!', s: '타자는 1루로 · 다음 타자가 나와요', c: '#38e8ff', n: '몸에 맞는 공' },
    bunt: { t: '번트 파울!', s: '번트 댄 공이 파울이 됐어요', c: '#c38bff', n: '번트 파울' },
    tip: { t: '파울 팁!', s: '스친 공을 포수가 바로 잡았어요', c: '#c38bff', n: '파울 팁' }
  };
  const WHY = {
    walk: '<b>볼 4개 = 볼넷!</b> 타자는 1루로 걸어가고 볼 · 스트라이크는 0으로 돌아가요.',
    k: '<b>스트라이크 3개 = 삼진 아웃!</b> 아웃이 하나 늘고 볼 · 스트라이크는 0으로.',
    foul2: '<b>2스트라이크에서 파울</b>은 스트라이크가 안 늘어요. 그대로 2스트라이크!',
    bunt2: '<b>2스트라이크에서 번트 파울</b>은 그냥 파울과 달라요. 스트라이크가 되어 <b>삼진!</b>',
    tip3: '<b>파울 팁</b>(포수가 바로 잡은 파울)은 스트라이크예요. 2스트라이크였다면 <b>삼진!</b>',
    change: '<b>아웃 3개 = 공수 교대(체인지)!</b> 아웃도 0으로 돌아가요.',
    next: '<b>안타 · 아웃 · 몸에 맞는 공</b>이 나오면 다음 타자라서 볼 · 스트라이크는 0으로.'
  };
  const PASS = { walk: '볼넷 함정 통과!', k: '삼진 함정 통과!', foul2: '파울 함정 통과!', bunt2: '번트 함정 통과!', tip3: '파울 팁 함정 통과!', change: '체인지까지 완벽!' };
  // 새 함정이 나오는 문제 번호
  const UNLOCK = [
    { r: 3, key: 'next', ev: 'hit', t: '안타 · 아웃 등장!', p: '<b>안타</b>나 <b>아웃</b>이 나오면 다음 타자가 나와요. 볼 · 스트라이크는 <b>0</b>으로! 아웃이면 O 불이 하나 늘어요.' },
    { r: 5, key: 'hbp', ev: 'hbp', t: '몸에 맞는 공 등장!', p: '공이 타자 몸에 맞으면 타자는 <b>1루로 걸어가요</b>. 다음 타자라서 볼 · 스트라이크는 <b>0</b>으로.' },
    { r: 7, key: 'bunt', ev: 'bunt', t: '번트 파울 등장!', p: '번트 파울은 파울처럼 스트라이크가 늘어요. 그런데 <b>2스트라이크에서도 스트라이크</b>라서 <b>삼진!</b> (그냥 파울과 달라요)' },
    { r: 9, key: 'tip', ev: 'tip', t: '파울 팁 등장!', p: '방망이에 스친 공을 포수가 바로 잡으면 <b>파울 팁</b> = 스트라이크! <b>2스트라이크면 삼진</b>이에요.' }
  ];
  const RACE_N = 10;
  const pitchesOf = r => r >= 14 ? 8 : Math.min(7, 2 + Math.floor((r - 1) / 2));   // 2 2 3 3 4 4 5 5 6 6 7 7 7 8 …
  const gapOf = r => Math.max(700, 1500 - (r - 1) * 60);
  const cnt = c => `B${c.b} S${c.s} O${c.o}`;
  const same = (a, b) => a.b === b.b && a.s === b.s && a.o === b.o;
  let S = null;

  PZ.boot({ id: 'count', unit: '점', bg: { night: '../homerun/assets/arena_t.webp' }, onBack });
  const ST = PZ.stage, $ = s => ST.querySelector(s), $$ = s => [...ST.querySelectorAll(s)];

  // ---------- 규칙 ----------
  function apply(c0, e) {
    const c = { b: c0.b, s: c0.s, o: c0.o }, notes = [];
    const reset = () => { c.b = 0; c.s = 0; };
    const out = () => { c.o++; reset(); if (c.o >= 3) { c.o = 0; notes.push('change'); } };
    const strike = why => { c.s++; if (c.s >= 3) { if (why) notes.push(why); notes.push('k'); out(); } };
    if (e === 'ball') { c.b++; if (c.b >= 4) { reset(); notes.push('walk'); } }
    else if (e === 'strike' || e === 'swing') strike();
    else if (e === 'foul') { if (c.s < 2) c.s++; else notes.push('foul2'); }
    else if (e === 'bunt') strike(c0.s === 2 ? 'bunt2' : '');
    else if (e === 'tip') strike(c0.s === 2 ? 'tip3' : '');
    else if (e === 'hit' || e === 'hbp') { reset(); notes.push('next'); }
    else { notes.push('next'); out(); }
    return [c, notes];
  }
  function gen(c, r, rnd) {
    const w = { ball: 28, strike: 16, swing: 12, foul: 14 };
    if (r >= 3) Object.assign(w, { hit: 5, gout: 5, fout: 4 });
    if (r >= 5) w.hbp = 2;
    if (r >= 7) w.bunt = 3;
    if (r >= 9) w.tip = 3;
    if (c.s === 2) { w.foul += 16; w.swing += 3; if (w.bunt) w.bunt += 5; if (w.tip) w.tip += 4; }
    if (c.b === 3) w.ball += 12;
    if (c.o === 2 && w.gout) { w.gout += 2; w.fout += 2; }
    let t = 0; for (const k in w) t += w[k]; let x = rnd() * t;
    for (const k in w) { x -= w[k]; if (x < 0) return k; }
    return 'ball';
  }
  function genSeq(c, r, n, rnd) {
    const seq = []; for (let i = 0; i < n; i++) { const e = gen(c, r, rnd), [c2, notes] = apply(c, e); seq.push({ e, c: c2, notes }); c = c2; }
    return seq;
  }

  // ---------- 화면 틀 ----------
  function build() {
    const L = document.createElement('div'); L.className = 'pz-layer'; L.id = 'game';
    const lamps = (r, n, ko) => Array.from({ length: n }, (_, k) => `<button class="lamp" data-r="${r}" data-k="${k}" aria-label="${ko} ${k + 1}"></button>`).join('');
    L.innerHTML = `<div class="pz-top"><button class="pz-ib" data-a="pause" aria-label="멈춤">‖</button><div class="tt"><small>COUNT KEEPER</small><b>볼카운트 지킴이</b></div>
        <div class="pz-chip"><small>점수</small><b id="cScore">0</b></div><div class="pz-chip"><small>목숨</small><b id="cLife">❤❤❤</b></div></div>
      <div class="cb pz-led" id="cb"><div class="hd"><b>전광판</b><span id="cMsg">준비</span></div>
        <div class="row b"><div class="k"><em>B</em><small>볼</small></div><div class="ls">${lamps('b', 3, '볼')}</div></div>
        <div class="row s"><div class="k"><em>S</em><small>스트라이크</small></div><div class="ls">${lamps('s', 2, '스트라이크')}</div></div>
        <div class="row o"><div class="k"><em>O</em><small>아웃</small></div><div class="ls">${lamps('o', 2, '아웃')}</div></div></div>
      <div class="scene"><div class="pc" id="cPc">투구 <b>0</b></div><div class="lv" id="cLv"></div><div class="rac" id="rac"></div><div class="fb" id="fb"></div><div class="call" id="call"></div></div>
      <div class="say2" id="cSay"></div>
      <div class="acts"><button class="pz-btn ghost clr" id="bClr">모두 끄기</button><button class="pz-btn hot ok2" id="bOk" disabled>확인!</button></div>`;
    ST.insertBefore(L, $('.pz-fx'));
    $('#cb').addEventListener('click', e => {
      const l = e.target.closest('.lamp'); if (!l || !S || S.phase !== 'edit' || S.pauseAt) return;
      const r = l.dataset.r, k = +l.dataset.k; S.inp[r] = S.inp[r] === k + 1 ? k : k + 1; PZ.sfx.pick(); PZ.vib(8); board(S.inp, 'edit');
    });
    $('#bClr').onclick = () => { if (!S || S.phase !== 'edit') return; S.inp = { b: 0, s: 0, o: 0 }; PZ.sfx.undo(); board(S.inp, 'edit'); };
    $('#bOk').onclick = () => confirm();
  }
  const game = () => $('#game');
  function board(c, mode, msg) {
    const cb = $('#cb'); cb.classList.toggle('off', mode === 'off'); cb.classList.toggle('edit', mode === 'edit');
    ['b', 's', 'o'].forEach(r => cb.querySelectorAll(`.row.${r} .lamp`).forEach((l, i) => { l.classList.toggle('on', !!c && i < c[r]); l.classList.remove('ok', 'ng'); }));
    if (msg != null) { const m = $('#cMsg'); m.textContent = msg; m.classList.toggle('go', mode === 'edit'); }
  }
  const say = t => { $('#cSay').innerHTML = t; };
  function pcDots(i, n) { $('#cPc').innerHTML = `투구 <b>${i}</b>/${n} ${Array.from({ length: n }, (_, k) => `<i class="${k < i ? 'on' : ''}"></i>`).join('')}`; }
  function chips() { $('#cScore').textContent = PZ.fmt(S.score); $('#cLife').textContent = '❤'.repeat(Math.max(0, S.life)) + '♡'.repeat(Math.max(0, 3 - S.life)); }
  function okBtn(on) { const b = $('#bOk'); b.disabled = !on; b.classList.toggle('ready', on); $('#bClr').disabled = !on; }
  // 멈춤을 빼고 ms 만큼 기다림 → 판이 바뀌었으면 false
  async function wait(ms, s0) { let t = 0; while (t < ms) { await PZ.sleep(40); if (S !== s0) return false; if (!S.pauseAt) t += 40; } return true; }

  // ---------- 새 판 ----------
  // mode: 'solo' | 'race'(친구랑 대결)
  function newGame(mode, seed) {
    if (!game()) build();
    S = { mode, r: 0, score: 0, life: 3, streak: 0, best: 0, right: 0, c: { b: 0, s: 0, o: 0 }, rnd: PZ.mkRnd(seed || PZ.seed()), phase: 'idle', over: false, pauseAt: 0, pauseSum: 0 };
    game().classList.toggle('net', mode === 'race'); game().classList.remove('hold');
    $('#rac').className = 'rac'; $('#call').className = 'call'; okBtn(false);
    chips(); board(S.c, 'show', '준비'); say(''); pcDots(0, 2); $('#cLv').innerHTML = '';
    PZ.awake(true);
  }
  function play(mode, seed) { newGame(mode, seed); PZ.banner('플레이 볼!', '전광판을 지켜라', 900); const s0 = S; setTimeout(() => { if (S === s0) round(); }, 1000); }

  async function round(preset) {
    const s0 = S; S.r++; S.phase = 'show';
    const r = S.r, n = preset ? preset.length : pitchesOf(r), gap = S.tut ? 1700 : gapOf(r);
    const U = !S.tut && UNLOCK.find(u => u.r === r);
    if (U) { await newRule(U); if (S !== s0) return; }
    $('#cLv').innerHTML = S.tut ? '<b>연습</b>' : S.mode === 'race' ? `<b>${r}</b>/${RACE_N}번째` : `<b>${r}</b>번째 문제`;
    pcDots(0, n); okBtn(false); $('#rac').className = 'rac';
    board(S.c, 'show', '지금 카운트를 기억해요!'); say(`투구 <b>${n}개</b>를 잘 보고 전광판을 맞혀요`); PZ.sfx.coin();
    if (!await wait(S.tut ? 2200 : 1700, s0)) return;
    board(null, 'off', '전광판 꺼짐 · 머릿속으로 세어요'); say('잘 보세요!'); PZ.sfx.tick();
    if (!await wait(650, s0)) return;
    const seq = preset || genSeq(S.c, r, n, S.rnd);
    for (let i = 0; i < seq.length; i++) { if (!await pitch(seq[i].e, gap, s0)) return; pcDots(i + 1, n); }
    S.ans = seq.length ? seq[seq.length - 1].c : { ...S.c }; S.start = { ...S.c }; S.seq = seq;
    S.phase = 'edit'; S.inp = { b: 0, s: 0, o: 0 }; S.askAt = PZ.now(); S.pauseSum = 0;
    board(S.inp, 'edit', '불을 톡톡 켜서 맞혀요!'); say('지금 <b>볼 · 스트라이크 · 아웃</b>은 몇 개?'); okBtn(true);
    emit('ask');
  }
  async function pitch(e, gap, s0) {
    const rac = $('#rac'), fb = $('#fb'), call = $('#call'), E = EV[e];
    rac.className = 'rac'; void rac.offsetWidth; rac.classList.add('hop');
    if (!await wait(170, s0)) return false;
    fb.style.setProperty('--dx', Math.round((Math.random() - .5) * 70) + 'px'); fb.classList.remove('go'); void fb.offsetWidth; fb.classList.add('go'); PZ.sfx.swish();
    if (!await wait(330, s0)) return false;
    sound(e);
    rac.classList.toggle('laugh', /strike|swing|gout|fout|tip/.test(e)); rac.classList.toggle('shock', e === 'hit' || e === 'hbp');
    call.style.setProperty('--cc', E.c); call.style.animationDuration = Math.max(640, gap - 260) + 'ms';
    call.innerHTML = `<b>${E.t}</b><small>${E.s}</small>`; call.classList.remove('on', 'hold'); void call.offsetWidth; call.classList.add('on');
    fb.classList.remove('go');
    return wait(Math.max(440, gap - 500), s0);
  }
  function sound(e) {
    ({ ball: () => PZ.sfx.ball(), strike: () => PZ.sfx.strike(), swing: () => { PZ.noise(.15, .06, 2600); PZ.sfx.strike(); }, foul: () => { PZ.tone(900, .05, 'square', .05); PZ.noise(.1, .07, 1400); },
      hit: () => { PZ.sfx.pop(); PZ.cheer(.22); }, gout: () => PZ.sfx.out(), fout: () => PZ.sfx.out(), hbp: () => { PZ.sfx.thud(); PZ.tone(300, .12, 'triangle', .06, -80); },
      bunt: () => { PZ.tone(700, .04, 'square', .04); PZ.noise(.08, .05, 1800); }, tip: () => { PZ.tone(1300, .04, 'square', .04); PZ.sfx.thud(); } })[e]();
  }
  // 새 함정 소개: 이 기기에서 처음이면 창으로 자세히, 아니면 띠로만
  function newRule(U) {
    const seen = PZ.get('rules', {});
    if (seen[U.key]) { PZ.banner('새 함정', U.t.replace(' 등장!', ''), 1300); return PZ.sleep(1400); }
    seen[U.key] = 1; PZ.set('rules', seen);
    const E = EV[U.ev];
    return new Promise(res => {
      PZ.sfx.coin();
      PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/bk-mega.webp)"></div><h2>${U.t}</h2><div class="rule" style="--cc:${E.c}"><b>${E.t}</b></div><p style="margin-top:12px">${U.p}</p><div class="row"><button class="pz-btn hot" data-a="ruleOk">알겠어요! ▶</button></div>`);
      PZ.on('ruleOk', () => { PZ.close(); res(); });
    });
  }

  // ---------- 답 확인 ----------
  function confirm() {
    if (!S || S.phase !== 'edit' || S.pauseAt) return;
    S.phase = 'judge'; okBtn(false);
    const a = S.ans, p = S.inp, ok = same(a, p), n = S.seq.length;
    ['b', 's', 'o'].forEach(r => $$(`#cb .row.${r} .lamp`).forEach((l, i) => { const want = i < a[r], have = i < p[r]; if (want || have) l.classList.add(want === have ? 'ok' : 'ng'); }));
    const traps = [...new Set(S.seq.flatMap(x => x.notes))].filter(k => k !== 'next');
    S.c = { ...a };
    if (S.tut) { if (ok) { PZ.sfx.ok(); PZ.fx.confetti(40); } else { PZ.sfx.bad(); PZ.shake($('#cb')); } emit(ok ? 'right' : 'wrong'); return; }
    if (ok) {
      S.streak++; S.best = Math.max(S.best, S.streak); S.right++;
      const quick = PZ.now() - S.askAt - S.pauseSum < 5000 ? 50 : 0, gain = n * 100 + Math.min(5, S.streak - 1) * 50 + quick;
      S.score += gain; chips();
      PZ.sfx.ok(); PZ.vib(15); PZ.fx.confetti(40);
      PZ.banner('정확해요!', `+${PZ.fmt(gain)}점${S.streak > 1 ? ` · ${S.streak}연속` : ''}${quick ? ' · 빨리 답함' : ''}`, 1100);
      if (traps.length) setTimeout(() => PZ.toast(PASS[traps[0]], 900), 1100);
      say(traps.length ? '함정까지 정확해요!' : '좋아요!');
      prog(true);
      const s0 = S; wait(traps.length ? 2200 : 1500, s0).then(ok => { if (ok) after(); });   // [D49] 멈춤 중엔 기다림 (setTimeout 이면 멈춤 창 뒤에서 다음 문제가 시작됐음)
      return;
    }
    S.life--; S.streak = 0; chips(); PZ.sfx.bad(); PZ.vib([40, 40, 40]); PZ.shake($('#cb'));
    say('앗, 아까워요!'); prog(true);
    const s0 = S;
    // [D49] 멈춤 창이 떠 있으면 풀릴 때까지 기다렸다가 설명 창 (전엔 설명 창이 멈춤 창을 덮어써서, 「다음 문제」 뒤 게임이 멈춘 채 굳었음)
    wait(700, s0).then(ok => { if (ok) PZ.modal(explain(a, p, traps) + `<div class="row"><button class="pz-btn hot" data-a="cNext">${S.life > 0 && !(S.mode === 'race' && S.r >= RACE_N) ? '다음 문제 ▶' : '결과 보기'}</button></div>`); });
  }
  // 정답 · 내 답 · 투구마다 카운트 · 함정 설명
  function explain(a, p, traps) {
    return `<h2>${S.life > 0 ? '앗, 아까워요!' : '목숨을 다 썼어요'}</h2>
      <div class="ans"><span><em>정답</em>${cnt(a)}</span><span style="color:var(--hot)"><em>내 답</em>${cnt(p)}</span></div>
      <div class="seq"><div class="st"><b>시작</b><small>${cnt(S.start)}</small></div>${S.seq.map(x => `<div class="${x.notes.some(k => k !== 'next') ? 't' : ''}"><b style="color:${EV[x.e].c}">${EV[x.e].n}</b><small>${cnt(x.c)}</small></div>`).join('')}</div>
      ${traps.map(k => `<div class="why">${WHY[k]}</div>`).join('') || `<div class="why">${S.seq.some(x => x.notes.includes('next')) ? WHY.next : '투구 하나하나를 천천히 떠올려 봐요. 처음 카운트부터 하나씩 더해요.'}</div>`}`;
  }
  function after() {
    if (!S || S.over) return;
    if (S.life <= 0 || (S.mode === 'race' && S.r >= RACE_N)) return end();
    round();
  }
  PZ.on('cNext', () => { PZ.close(); after(); });

  // ---------- 끝 ----------
  function end() {
    const s0 = S; S.over = true; S.phase = 'over'; okBtn(false); PZ.awake(false);
    if (S.mode === 'race') { PZ.race.finish(-S.score, `${PZ.fmt(S.score)}점 · ${S.right}문제`); return; }
    PZ.sfx.alarm(); PZ.banner('경기 끝!', `${PZ.fmt(S.score)}점`, 1200);
    setTimeout(() => {
      if (S !== s0) return;
      const nb = PZ.best(S.score); if (nb) { PZ.fx.confetti(); PZ.cheer(.4); PZ.sfx.win(); }
      PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/${S.score >= 4000 ? 'bk-win' : 'bk-cheer'}.webp)"></div><h2>경기 끝!</h2><div class="big">${PZ.fmt(S.score)}점</div>
        <p>${S.right}문제 맞힘 · 가장 길게 <b style="color:var(--gold)">${S.best}연속</b>${nb ? '<br><b style="color:var(--gold)">🎉 최고 기록!</b>' : ''}</p>
        <p style="font-size:13.5px;color:var(--sub)">갈수록 투구가 늘고(최대 8개) 빨라져요. 새 함정은 3 · 5 · 7 · 9번째 문제에서 나와요.</p>
        <div class="row"><button class="pz-btn ghost" data-a="home">처음 화면</button><button class="pz-btn hot" data-a="again">한 판 더</button></div>`);
      PZ.rank.submit(S.score);
    }, 1300);
  }

  // ---------- 🤝 친구랑 대결 ----------
  function prog(force) { if (!S || S.mode !== 'race') return; PZ.race.prog(Math.min(.99, S.r / RACE_N), `${PZ.fmt(S.score)}점 ${'❤'.repeat(Math.max(0, S.life))}`, { s: S.score }, force); }
  function netOpen(code) {
    PZ.net.open({ title: '볼카운트 서바이벌', min: 2, max: 6,
      rules: '모두 <b>같은 투구</b>로 10문제! 맞히면 점수, 틀리면 ❤ 하나. ❤ 3개를 다 잃으면 거기서 끝이에요. <b>점수가 높은 사람</b>이 1등.',
      setup: () => ({ seed: (Math.random() * 4294967295) >>> 0 }),
      onStart: ses => { newGame('race', ses.setup.seed); PZ.race.start(ses); prog(true); const s0 = S; setTimeout(() => { if (S === s0) round(); }, 400); },
      onLobby: () => { S = null; },
      onExit: () => { S = null; home(); } }, code);
  }

  // ---------- 첫 연습 (처음 한 번) ----------
  const W = {}; const emit = k => { const f = W[k]; if (f) { delete W[k]; f(); } }; const waitFor = k => new Promise(r => { W[k] = r; });
  // 답을 맞힐 때까지 (틀리면 귀띔하고 다시)
  async function untilRight(s0, hint) {
    for (;;) {
      const res = await Promise.race([waitFor('right').then(() => 1), waitFor('wrong').then(() => 0)]);
      delete W.right; delete W.wrong;
      if (S !== s0) return false;
      if (res) return true;
      await PZ.coach(`아까워요! ${hint} 다시 켜 볼까요?`, { el: $('#cb'), y: 430, next: '다시 ▶' }); PZ.coachOff();
      if (S !== s0) return false;
      S.phase = 'edit'; S.inp = { b: 0, s: 0, o: 0 }; board(S.inp, 'edit', '불을 톡톡 켜서 맞혀요!'); okBtn(true);
    }
  }
  async function showPitch(e, c, s0) { if (!await pitch(e, 1500, s0)) return false; S.c = c; board(c, 'show', '전광판 켜짐'); PZ.sfx.tick(); return wait(500, s0); }
  async function tutorial() {
    newGame('solo', 7); S.tut = true; const s0 = S;
    $('#cLv').innerHTML = '<b>연습</b>'; pcDots(0, 2); board(S.c, 'show', '연습');
    await PZ.coach('오늘은 내가 <b>전광판 담당</b>! 투구를 보고 <b>볼(B) · 스트라이크(S) · 아웃(O)</b> 불을 켜요.', { el: $('#cb'), y: 400 });
    if (S !== s0) return; PZ.coachOff();
    if (!await showPitch('ball', { b: 1, s: 0, o: 0 }, s0)) return;
    if (!await showPitch('swing', { b: 1, s: 1, o: 0 }, s0)) return;
    await PZ.coach('<b>볼</b>이면 B 불, <b>스트라이크 · 헛스윙 · 파울</b>이면 S 불이 하나씩 켜져요.', { el: $('#cb'), y: 400 });
    await PZ.coach('이제 전광판이 <b>꺼져요</b>. 투구 2개를 보고 <b>머릿속으로</b> 세어 보세요!', { y: 400, next: '좋아요 ▶' });
    if (S !== s0) return; PZ.coachOff();
    S.c = { b: 1, s: 1, o: 0 };
    const p1 = genFixed(S.c, ['ball', 'foul']);
    const waitAsk = waitFor('ask'); round(p1); await waitAsk; if (S !== s0) return;
    PZ.coach('불을 <b>톡톡</b> 눌러 지금 카운트를 켜고 <b>확인!</b>', { y: 392, next: null });
    if (!await untilRight(s0, '볼 하나, 파울 하나 → <b>볼 2 · 스트라이크 2</b>예요.')) return;
    PZ.coachOff(); await PZ.sleep(700);
    await PZ.coach('정답! 이제 <b>함정 3가지</b>를 알려 줄게요.', { y: 400 });
    await PZ.coach('① <b>볼 4개 = 볼넷!</b> 타자는 1루로 걸어가고 볼 · 스트라이크는 <b>0</b>으로.', { y: 400 });
    await PZ.coach('② <b>스트라이크 3개 = 삼진!</b> 아웃이 하나 늘고 볼 · 스트라이크는 0. 아웃 3개면 <b>체인지</b>, 아웃도 0.', { el: $('#cb .row.o'), y: 400 });
    await PZ.coach('③ <b>2스트라이크에서 파울</b>은 스트라이크가 안 늘어요. 그대로 2스트라이크!', { el: $('#cb .row.s'), y: 400, next: '해 볼래요 ▶' });
    if (S !== s0) return; PZ.coachOff();
    const p2 = genFixed(S.c, ['foul', 'ball', 'ball']);
    const waitAsk2 = waitFor('ask'); round(p2); await waitAsk2; if (S !== s0) return;
    PZ.coach('2스트라이크 파울, 그리고 볼이 두 개… 지금은?', { y: 392, next: null });
    if (!await untilRight(s0, '파울은 그대로, 볼이 4개가 되면 <b>볼넷</b> → 모두 0이에요.')) return;
    PZ.coachOff(); await PZ.sleep(700);
    await PZ.coach('완벽해요! 틀리면 <b>❤ 하나</b>가 줄고, 3번 틀리면 경기 끝. 갈수록 투구가 늘고 빨라지고, <b>새 함정</b>도 나와요!', { y: 400, next: '시작! ▶' });
    if (S !== s0) return;
    PZ.coachOff(); PZ.set('tut', 1); play('solo');
  }
  function genFixed(c, es) { const seq = []; for (const e of es) { const [c2, notes] = apply(c, e); seq.push({ e, c: c2, notes }); c = c2; } return seq; }

  // ---------- 처음 화면 · 멈춤 ----------
  const HOW = ['오늘은 내가 <b>전광판 담당</b>! 처음 카운트를 잘 기억해요.', '전광판이 꺼진 동안 <b>투구가 몇 개</b> 지나가요. 머릿속으로 세어요.', '끝나면 <b>볼 · 스트라이크 · 아웃</b> 불을 톡톡 켜고 <b>확인!</b> 틀리면 ❤ 하나.', '함정! <b>볼 4개 = 볼넷</b>, <b>스트라이크 3개 = 삼진</b>, <b>2스트라이크 파울은 그대로</b>, <b>아웃 3개 = 체인지</b>.', '🤝 <b>친구랑 대결</b>: 같은 투구로 10문제 서바이벌!'];
  function home() {
    const g = game(); if (g) g.remove(); S = null; PZ.close(); PZ.coachOff(); PZ.awake(false); PZ.race.bar();
    const b = PZ.get('best', 0);
    PZ.title({ key: 'assets/key.webp', en: 'COUNT KEEPER', ko: '볼카운트 지킴이',
      desc: '전광판이 꺼졌다! 투구를 보고<br><b>볼 · 스트라이크 · 아웃</b>을 머릿속으로 세어요', best: b ? `내 최고 기록 <b>${PZ.fmt(b)}</b>점` : '',
      onSolo: () => PZ.get('tut', 0) ? play('solo') : tutorial(), onVs: () => netOpen(''), onHow: () => PZ.how(HOW, () => { PZ.hideTitle(); tutorial(); }) });
  }
  PZ.on('again', () => { PZ.close(); play('solo'); });
  PZ.on('home', home);
  PZ.on('pause', () => {
    if (!S) return; const net = PZ.net.on();
    if (!net && !S.over && !S.pauseAt) { S.pauseAt = PZ.now(); game().classList.add('hold'); }   // [D49] hold: 던지는 공 · 판정 글자 움직임도 같이 멈춤 (전엔 멈춤 창 뒤에서 판정이 지나가 버려 그 공을 놓쳤음)
    PZ.modal(`<h2>잠깐 멈춤</h2><p>${net ? '대결 중이에요. 나가면 대결이 끝나요.' : '투구도 같이 멈췄어요.'}</p><div class="row"><button class="pz-btn ghost" data-a="${net ? 'netLeave' : 'home'}">${net ? '대결 나가기' : '처음 화면'}</button><button class="pz-btn hot" data-a="resume">계속하기</button></div>`);
  });
  PZ.on('resume', () => { PZ.close(); if (S && S.pauseAt) { S.pauseSum += PZ.now() - S.pauseAt; S.pauseAt = 0; } const g = game(); if (g) g.classList.remove('hold'); });
  function onBack() {
    if (PZ.isOpen()) { if (S && S.pauseAt) PZ.ACT.resume(); else if (!S || S.phase !== 'judge') PZ.close(); return true; }
    if (S && !S.over && !S.tut) { PZ.ACT.pause(); return true; }
    if (!PZ.titleOn) { home(); return true; }
    return false;
  }

  // ---------- 시작 ----------
  const room = window.DYNet && DYNet.roomFromUrl();
  if (PZ.demo) {
    PZ.hideTitle(); newGame('solo', 7); S.r = 4; S.score = 1450; S.life = 2; S.streak = 3; chips(); $('#cLv').innerHTML = '<b>4</b>번째 문제';
    if (PZ.demo === '2') {   // 틀렸을 때 설명 창
      S.start = { b: 1, s: 1, o: 1 }; S.seq = genFixed(S.start, ['ball', 'swing', 'foul', 'strike']); S.ans = S.seq[3].c; S.inp = { b: 2, s: 2, o: 1 }; S.phase = 'edit'; S.askAt = PZ.now();
      pcDots(4, 4); board(S.inp, 'edit'); confirm();
    } else if (PZ.demo === '3') {   // 답하는 중
      S.phase = 'edit'; S.ans = { b: 3, s: 2, o: 1 }; S.inp = { b: 3, s: 1, o: 1 }; S.seq = []; S.askAt = PZ.now(); pcDots(4, 4); board(S.inp, 'edit', '불을 톡톡 켜서 맞혀요!'); say('지금 <b>볼 · 스트라이크 · 아웃</b>은 몇 개?'); okBtn(true);
    } else {   // 투구 보는 중
      pcDots(2, 4); board(null, 'off', '전광판 꺼짐 · 머릿속으로 세어요'); say('잘 보세요!');
      const call = $('#call'); call.style.setProperty('--cc', EV.foul.c); call.innerHTML = `<b>${EV.foul.t}</b><small>${EV.foul.s}</small>`; call.classList.add('hold'); $('#rac').classList.add('laugh');
    }
  } else { home(); if (room) setTimeout(() => netOpen(room), 300); }
  window.__ck = { get S() { return S; }, apply, gen, genSeq, newGame, round, confirm };
})();
