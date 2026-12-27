// [D43-02] 노림수 대결 (games/readpitch/game.js) — 9이닝 카드 배틀 · 투타 수 싸움
//   공격 때는 노림수 카드(🔥 직구 노려! · 🌀 변화구 노려! · 👀 기다려!), 수비 때는 공 카드(🔥 직구 · 🌀 변화구 · 🎯 유인구)를
//   손에 든 3장 중에서 몰래 골라 상대와 동시에 뒤집어요. 노림수가 맞으면 장타, 속으면 아웃. 가위바위보 + 야구 수 싸움.
//   덱: 공격 12장 · 수비 12장, 쓴 카드는 버린 더미로 → 상대가 아직 쥔 카드를 세면 다음 공이 보여요.
//   덱 키우기: 이길 때마다 ⭐ 특별 카드가 열려 덱에 들어가요 (커트! · 강속구 · 한가운데 노려! · 너클볼)
//   혼자: 멍멍 → 야옹 → 깡총 → 너구리 클럽(버릇이 다름) · 3이닝 / 9이닝. 🤝 둘이면 진짜 1:1 (방장이 먼저 공격), 셋 이상이면 같은 상대와 점수 차 경쟁
//   점수(팀 순위, 3이닝 · 9이닝 따로) = 이기면 1000 + 상대 단계 × 100 + 내 점수 × 100 + 점수 차 × 50
//   시험: ?demo=1 고르기 · 2 뒤집기 결과 · 3 경기 끝 · ?seed=N · ?auto, window.__rp
(function () {
  'use strict';
  // ---------- 카드 ----------
  const BAT = {
    F: { ic: '🔥', t: '직구 노려!', d: '직구면 장타<br>변화구엔 헛스윙', c: 'red' },
    C: { ic: '🌀', t: '변화구 노려!', d: '변화구면 안타<br>직구엔 늦어요', c: 'blu' },
    W: { ic: '👀', t: '기다려!', d: '유인구면 볼넷<br>스트라이크면 삼진', c: 'grn' },
    X: { ic: '✂️', t: '커트!', d: '파울로 버티고<br>한 번 더 승부', c: 'sp', sp: 1 },
    M: { ic: '🎯', t: '한가운데 노려!', d: '직구 · 변화구 모두 장타<br>유인구엔 꼼짝없이 삼진', c: 'sp', sp: 1 }
  };
  const PIT = {
    F: { ic: '🔥', t: '직구', d: '빠르고 곧은 공<br>기다리면 스트라이크', c: 'red' },
    C: { ic: '🌀', t: '변화구', d: '휘어지는 공<br>직구 노림을 속여요', c: 'blu' },
    B: { ic: '🎯', t: '유인구', d: '존 밖으로 빠지는 공<br>치면 땅볼 · 기다리면 볼넷', c: 'grn' },
    H: { ic: '⚡', t: '강속구', d: '아주 빠른 직구<br>노려도 단타뿐', c: 'sp', sp: 1 },
    K: { ic: '🦋', t: '너클볼', d: '어디로 갈지 몰라요<br>반은 아웃 · 반은 출루', c: 'sp', sp: 1 }
  };
  // 결과 확률 [노림수][공]
  const KN = { GO: .55, '1B': .25, BB: .2 };
  const T = {
    F: { F: { HR: .35, '2B': .45, '1B': .2 }, C: { K: .8, '1B': .2 }, B: { GO: .7, '1B': .3 }, H: { '1B': .6, FO: .4 }, K: KN },
    C: { F: { GO: .6, '1B': .4 }, C: { '1B': .6, '2B': .3, HR: .1 }, B: { GO: .7, '1B': .3 }, H: { K: 1 }, K: KN },
    W: { F: { K: .85, BB: .15 }, C: { K: .7, BB: .3 }, B: { BB: 1 }, H: { K: .9, BB: .1 }, K: { K: .4, BB: .6 } },
    M: { F: { HR: .5, '2B': .5 }, C: { '2B': .4, '1B': .6 }, B: { K: 1 }, H: { '1B': 1 }, K: KN },
    X: { F: { FL: 1 }, C: { FL: 1 }, B: { FL: 1 }, H: { FL: 1 }, K: { FL: 1 } }
  };
  const SAY = { FF: '노림수 적중!', FC: '헛스윙!', FB: '유인구에 속았다!', FH: '공이 너무 빨라!', CF: '한 박자 늦었다!', CC: '노림수 적중!', CB: '유인구에 속았다!', CH: '강속구에 꼼짝 못 함!',
    WF: '한가운데 스트라이크!', WC: '휘어 들어온 스트라이크!', WB: '볼을 골라냈다!', WH: '강속구 스트라이크!', MF: '한가운데 적중!', MC: '한가운데 적중!', MB: '유인구에 헛스윙!', MH: '강속구를 받아쳤다!' };
  const EVT = { K: '삼진 아웃', GO: '땅볼 아웃', FO: '뜬공 아웃', BB: '볼넷', '1B': '안타!', '2B': '2루타!', HR: '홈런!!!', FL: '파울! 다시 승부' };
  const VAL = { HR: 1.5, '2B': .85, '1B': .5, BB: .35, K: -.3, GO: -.28, FO: -.28, FL: 0 };
  const BASE_BAT = ['F', 'F', 'F', 'F', 'F', 'C', 'C', 'C', 'C', 'W', 'W', 'W'];
  const BASE_PIT = ['F', 'F', 'F', 'F', 'F', 'C', 'C', 'C', 'C', 'B', 'B', 'B'];
  // 이길 때마다 열리는 특별 카드 (이긴 수)
  const UNLOCK = [{ w: 1, side: 'bat', c: 'X' }, { w: 2, side: 'pit', c: 'H' }, { w: 4, side: 'bat', c: 'M' }, { w: 6, side: 'pit', c: 'K' }];
  // 상대 클럽: 버릇(공 · 노림수 비율)과 머리(내 버릇을 읽는 정도)
  const AT = { puppy0: [0, 0, 350, 414], cat0: [0, 418, 357, 407], rabbit0: [355, 830, 319, 436] };
  const CLUB = [
    { id: 'dog', ko: '멍멍 클럽', em: '🐶', fr: 'puppy0', lv: 1, iq: .15, pit: { F: 1, C: 1, B: 1 }, bat: { F: 1, C: 1, W: 1 }, tip: '아무거나 막 던져요' },
    { id: 'cat', ko: '야옹 클럽', em: '🐱', fr: 'cat0', lv: 2, iq: .35, pit: { F: .7, C: 1.8, B: .8 }, bat: { F: .8, C: 1.6, W: .8 }, tip: '변화구를 좋아해요' },
    { id: 'rab', ko: '깡총 클럽', em: '🐰', fr: 'rabbit0', lv: 3, iq: .55, pit: { F: .8, C: .8, B: 1.7 }, bat: { F: .9, C: .8, W: 1.6 }, tip: '유인구 · 기다리기 작전' },
    { id: 'rac', ko: '너구리 클럽', em: '🦝', img: '../numbase/assets/rac-idle.webp', lv: 4, iq: .8, pit: { F: 1.7, C: 1, B: .8 }, bat: { F: 1.5, C: 1, W: .8 }, tip: '직구를 자주 던져요 · 머리가 좋아요' }
  ];
  const HAND = 3, PICK_MS = 15000;
  let S = null;

  PZ.boot({ id: 'readpitch', unit: '점', bg: { night: '../catch/assets/b-bg-t.jpg' }, onBack });
  if (window.DYRank) DYRank.setup({ game: 'readpitch', modes: { a: '3이닝', b: '9이닝' }, unit: '점' });
  const ST = PZ.stage, $ = s => ST.querySelector(s), $$ = s => [...ST.querySelectorAll(s)];
  const wins = () => PZ.get('wins', 0);
  const unlocked = side => UNLOCK.filter(u => u.side === side && wins() >= u.w).map(u => u.c);
  function animal(club, h) {
    if (club.img) return `<i class="an" style="width:${Math.round(h * .62)}px;height:${h}px;background:url(${club.img}) center bottom/contain no-repeat"></i>`;
    const [x, y, w, hh] = AT[club.fr], s = h / hh;
    return `<i class="an" style="width:${Math.round(w * s)}px;height:${h}px;background:url(../steal/assets/rivals.webp) ${-x * s}px ${-y * s}px/${2019 * s}px ${1700 * s}px no-repeat"></i>`;
  }

  // ---------- 덱 ----------
  function mkDeck(base, extra, R) { return { all: base.concat(extra || []), draw: PZ.shuffle(base.concat(extra || []), R), hand: [], used: [] }; }
  function fill(d, R) { while (d.hand.length < HAND) { if (!d.draw.length) { d.draw = PZ.shuffle(d.used, R); d.used = []; d.shuf = true; if (!d.draw.length) break; } d.hand.push(d.draw.pop()); } }
  function play(d, i) { const c = d.hand.splice(i, 1)[0]; d.used.push(c); return c; }
  // 상대가 아직 안 쓴 카드 (덱 + 손) 개수
  function left(d) { const o = {}; for (const c of d.draw.concat(d.hand)) o[c] = (o[c] || 0) + 1; return o; }
  // 상대의 「아직 안 쓴 카드」는 공개 정보: 전체 − 이번 판에 뒤집힌 카드
  function leftPublic(all, seen) { const o = {}; for (const c of all) o[c] = (o[c] || 0) + 1; for (const c of seen) if (o[c]) o[c]--; return o; }

  // ---------- 판정 ----------
  function resolve(b, p, R) { const t = T[b][p]; let r = R(); for (const k in t) { if ((r -= t[k]) < 0) return k; } return Object.keys(t).pop(); }
  const ev = (b, p) => { let v = 0; const t = T[b][p]; for (const k in t) v += t[k] * VAL[k]; return v; };

  // ---------- 컴퓨터 ----------
  //   손에 든 카드 중에서: 버릇(클럽마다) × 내 최근 버릇을 읽은 기대값
  function aiPick(hand, role, club, hist, R) {
    const mine = role === 'pit' ? ['F', 'C', 'W'] : ['F', 'C', 'B'];
    const cnt = { F: 1, C: 1, W: 1, B: 1 }; hist.slice(-8).forEach(c => { if (cnt[c] != null) cnt[c] += 1; });
    const tot = mine.reduce((a, c) => a + cnt[c], 0);
    const ws = hand.map(c => {
      let e = 0; for (const m of mine) e += (cnt[m] / tot) * (role === 'pit' ? -ev(m, c) : ev(c, m));
      const bias = (role === 'pit' ? club.pit : club.bat)[c] || 1.1;
      return Math.max(.02, bias * Math.exp(e * club.iq * 6));
    });
    let r = R() * ws.reduce((a, b) => a + b, 0); for (let i = 0; i < ws.length; i++) { if ((r -= ws[i]) < 0) return i; } return 0;
  }

  // ---------- 새 판 ----------
  //   mode: solo · duel(1:1) · race(셋 이상, 같은 상대) / inn: 3 · 9
  function newGame(mode, o) {
    clearGame();
    const seed = o.seed || PZ.seed(), club = o.club || CLUB[0];
    // 대결은 덱 섞기를 기기마다 따로 (같은 씨앗이면 상대 손을 짐작할 수 있음) · 결과 계산만 같은 씨앗
    const R = mode === 'duel' ? PZ.mkRnd((Math.random() * 4294967295) >>> 0) : PZ.mkRnd(seed);
    const solo = mode !== 'duel';
    S = { mode, inn: o.inn || 3, club, seed, R, Rres: PZ.mkRnd(seed ^ 0x5bd1e995), n: 0,
      top: true, meBatFirst: mode === 'duel' ? !!o.host : false, outs: 0, bases: [0, 0, 0], runs: [0, 0], line: [[], []], hits: [0, 0], i: 1,
      me: { bat: mkDeck(BASE_BAT, solo && mode === 'solo' ? unlocked('bat') : [], R), pit: mkDeck(BASE_PIT, solo && mode === 'solo' ? unlocked('pit') : [], R) },
      op: { bat: mkDeck(BASE_BAT, [], R), pit: mkDeck(BASE_PIT, [], R), seenBat: [], seenPit: [], dnBat: BASE_BAT.length - HAND, dnPit: BASE_PIT.length - HAND },
      hist: { bat: [], pit: [] }, last: '', sel: -1, phase: 'idle', over: false, opName: o.opName || club.ko, oppPick: null, myPick: null, read: 0, pa: 0 };
    // 혼자 · 경쟁: 컴퓨터 클럽이 늘 먼저 공격(초), 나는 말 공격
    build();
    PZ.awake(true);
    if (mode === 'race') { PZ.race.start(PZ.net.ses); prog(true); }
    PZ.banner('PLAY BALL!', `${S.opName}와 ${S.inn}이닝 · ${myBat() ? '내가 먼저 공격' : '내가 먼저 수비'}`, 1300);
    const s0 = S; setTimeout(() => { if (S === s0) turn(); }, 1350);
  }
  // 지금 내가 공격하나 (초 = 먼저 공격하는 쪽)
  const myBat = () => S.top === S.meBatFirst;
  const myIdx = () => 0, opIdx = () => 1;   // runs[0] 나 · [1] 상대
  function build() {
    const el = document.createElement('div'); el.className = 'pz-layer rp' + (S.mode === 'race' ? ' net' : ''); el.id = 'game';
    el.innerHTML = `<div class="pz-top"><button class="pz-ib" data-a="pause" aria-label="멈춤">‖</button><div class="tt"><small>READ THE PITCH</small><b>노림수 대결</b></div>
        <div class="pz-chip"><small>나</small><b id="cMe">0</b></div><div class="pz-chip op"><small>${PZ.esc(S.opName).slice(0, 6)}</small><b id="cOp">0</b></div></div>
      <div class="ln pz-glass"><span id="lInn">1회초</span><span class="ol" id="lOut">아웃 <i></i><i></i></span><span class="mini" id="lMini"><i style="left:22px;top:11px"></i><i style="left:12px;top:1px"></i><i style="left:2px;top:11px"></i></span><span class="dots" id="lDots"></span></div>
      <div class="pit" id="pit"></div><div class="bat" id="bat"></div>
      <div class="oslot" id="oslot"><div class="card back">?</div><span id="oSay">고르는 중…</span></div>
      <div class="info" id="info"></div>
      <div class="ask" id="ask"></div>
      <div class="hand" id="hand"></div>
      <button class="pz-btn gold go" id="go" data-a="flip" disabled>뒤집기! <small id="tmr"></small></button>
      <div class="rv" id="rv"><div class="pair"><div class="fl" id="rvMe"></div><b>VS</b><div class="fl" id="rvOp"></div></div><div class="out" id="rvOut"><b></b><small></small></div></div>`;
    ST.insertBefore(el, $('.pz-fx'));
    $('#hand').addEventListener('click', e => { const b = e.target.closest('.card'); if (!b || S.phase !== 'pick') return; selCard(+b.dataset.i); });
  }
  function cardEl(c, role, i) {
    const d = (role === 'bat' ? BAT : PIT)[c];
    return `<button class="card ${d.c}" ${i != null ? `data-i="${i}"` : ''}><span class="ic">${d.ic}</span><b>${d.t}</b><small>${d.d}</small>${d.sp ? '<em>⭐ 특별</em>' : ''}</button>`;
  }
  function drawTop() {
    $('#cMe').textContent = S.runs[0]; $('#cOp').textContent = S.runs[1];
    $('#lInn').textContent = `${S.i}회${S.top ? '초' : '말'} · ${myBat() ? '내 공격' : '내 수비'}`;
    $$('#lOut i').forEach((e, k) => e.classList.toggle('on', k < S.outs));
    $$('#lMini i').forEach((e, k) => e.classList.toggle('on', !!S.bases[k]));
    $('#lDots').innerHTML = Array.from({ length: S.inn }, (_, k) => { const a = S.line[0][k], b = S.line[1][k]; const done = a != null && b != null; return `<i class="${done ? (a > b ? 'w' : a < b ? 'l' : 'd') : k === S.i - 1 ? 'n' : ''}" title="${k + 1}회"></i>`; }).join('');
  }
  function drawPlayers() {
    const op = animal(S.club, 150), opB = animal(S.club, 118);
    if (S.mode === 'duel') {
      $('#pit').innerHTML = myBat() ? `<i class="an duo" style="background-image:url(../brick/assets/bk-windup.webp);filter:hue-rotate(160deg) drop-shadow(0 8px 10px #000c)"></i>` : `<i class="an duo" style="background-image:url(../brick/assets/bk-windup.webp)"></i>`;
      $('#bat').innerHTML = myBat() ? `<i class="an duo s" style="background-image:url(../brick/assets/bk-hold.webp)"></i>` : `<i class="an duo s" style="background-image:url(../brick/assets/bk-hold.webp);filter:hue-rotate(160deg) drop-shadow(0 6px 8px #000c)"></i>`;
    } else {
      $('#pit').innerHTML = myBat() ? op : `<i class="an duo" style="background-image:url(../brick/assets/bk-windup.webp)"></i>`;
      $('#bat').innerHTML = myBat() ? `<i class="an duo s" style="background-image:url(../brick/assets/bk-hold.webp)"></i>` : opB;
    }
  }
  function drawInfo() {
    const role = myBat() ? 'bat' : 'pit', opRole = myBat() ? 'pit' : 'bat';
    const D = opRole === 'pit' ? PIT : BAT;
    const lp = S.mode === 'duel' ? leftPublic(S.op[opRole].all, S.op['seen' + (opRole === 'pit' ? 'Pit' : 'Bat')]) : left(S.op[opRole]);
    const keys = opRole === 'pit' ? ['F', 'C', 'B'] : ['F', 'C', 'W'];
    $('#info').innerHTML = `<span>${S.last ? '지난 공: <b>' + S.last + '</b>' : '첫 승부!'}</span>${S.mode !== 'duel' ? `<span>버릇: <b>${S.club.tip}</b></span>` : ''}
      <span class="lp">상대가 아직 쥔 카드 ${keys.map(k => `<em class="${D[k].c}">${D[k].ic}${lp[k] || 0}</em>`).join('')}</span>`;
    void role;
  }
  // 한 번의 승부: 둘 다 카드를 고르면 뒤집기
  function turn() {
    if (!S || S.over) return;
    const role = myBat() ? 'bat' : 'pit', d = S.me[role];
    fill(d, S.R); if (d.shuf) { d.shuf = false; PZ.toast('덱을 다시 섞었어요', 900); }
    const od = S.op[myBat() ? 'pit' : 'bat']; fill(od, S.R);
    S.phase = 'pick'; S.sel = -1; S.myPick = null; S.oppPick = null; S.pickAt = PZ.now(); S.n++;
    drawTop(); drawPlayers(); drawInfo();
    $('#ask').innerHTML = myBat() ? '어떤 공을 <b>노릴까?</b>' : '무슨 공을 <b>던질까?</b>';
    $('#hand').innerHTML = d.hand.map((c, i) => cardEl(c, role, i)).join('');
    $('#go').disabled = true; $('#oslot').classList.remove('ready'); $('#oSay').textContent = '고르는 중…';
    $('#rv').classList.remove('on');
    // 컴퓨터는 1 ~ 2.5초 생각
    if (S.mode !== 'duel') { const s0 = S, n = S.n; setTimeout(() => { if (S !== s0 || S.n !== n || S.phase === 'idle' || S.oppPick) return; const i = aiPick(od.hand, myBat() ? 'pit' : 'bat', S.club, S.hist[myBat() ? 'bat' : 'pit'], S.R); S.oppPick = play(od, i); oppReady(); }, S.fast ? 20 : 900 + S.R() * 1500); }
    else if (S.pending && S.pending[S.n]) { S.oppPick = S.pending[S.n]; delete S.pending[S.n]; oppReady(); }
    if (PZ.QS.has('auto')) setTimeout(() => { if (S && S.phase === 'pick') { selCard(Math.floor(Math.random() * d.hand.length)); PZ.ACT.flip(); } }, S.fast ? 30 : 200);
    if (S.tut && !S.tutDone) tutorial2();
    prog();
  }
  function oppReady() { $('#oslot').classList.add('ready'); $('#oSay').textContent = '골랐어요!'; PZ.sfx.tick(); maybeReveal(); }
  function selCard(i) {
    if (S.phase !== 'pick') return;
    S.sel = i; PZ.sfx.pick();
    $$('#hand .card').forEach((b, k) => b.classList.toggle('sel', k === i));
    $('#go').disabled = false;
    emit('sel');
  }
  PZ.on('flip', () => {
    if (!S || S.phase !== 'pick' || S.sel < 0) return;
    const role = myBat() ? 'bat' : 'pit';
    S.myPick = play(S.me[role], S.sel); S.phase = 'wait'; S.hist[role].push(S.myPick);
    $('#hand').innerHTML = S.me[role].hand.map((c, i) => cardEl(c, role, i)).join('');
    $$('#hand .card').forEach(b => b.classList.add('dim'));
    $('#go').disabled = true;
    if (S.mode === 'duel') PZ.net.ses.send('pk', { n: S.n, c: S.myPick });
    emit('flip');
    maybeReveal();
  });
  function maybeReveal() { if (S && S.phase === 'wait' && S.myPick && S.oppPick) reveal(); else if (S && S.phase === 'wait') $('#ask').innerHTML = '상대를 <b>기다려요…</b>'; }
  async function reveal() {
    const s0 = S; S.phase = 'show';
    const b = myBat() ? S.myPick : S.oppPick, p = myBat() ? S.oppPick : S.myPick;
    // 상대가 낸 카드 기록 (대결: 상대 덱이 다 돌아 다시 섞이는 때를 똑같이 세어 「아직 쥔 카드」를 맞춤)
    const RK = myBat() ? 'Pit' : 'Bat'; S.op['seen' + RK].push(S.oppPick);
    if (S.op['dn' + RK] === 0) { S.op['dn' + RK] = S.op['seen' + RK].length; S.op['seen' + RK] = []; }
    S.op['dn' + RK]--;
    // 같은 판 · 같은 카드면 같은 결과 (대결은 둘 다 같은 씨앗으로 계산)
    const R = S.mode === 'duel' ? PZ.mkRnd((S.seed + S.n * 7919) >>> 0) : S.Rres;
    const e = resolve(b, p, R);
    const myRole = myBat() ? 'bat' : 'pit';
    $('#rvMe').innerHTML = `<small>나</small>${cardEl(S.myPick, myRole)}`; $('#rvOp').innerHTML = `<small>${PZ.esc(S.opName).slice(0, 6)}</small>${cardEl(S.oppPick, myRole === 'bat' ? 'pit' : 'bat')}`;
    const good = myBat() ? VAL[e] > 0 : VAL[e] < 0;
    const out = $('#rvOut'); out.className = 'out ' + (e === 'FL' ? '' : good ? 'good' : 'bad');
    out.querySelector('b').textContent = EVT[e]; out.querySelector('small').textContent = SAY[b + p] || (e === 'FL' ? '커트로 버텼어요' : '');
    $('#rv').classList.add('on'); PZ.sfx.swish();
    await PZ.sleep(S.fast ? 50 : 520); if (S !== s0) return;
    $('#rv').classList.add('flip'); PZ.sfx.pop();
    await PZ.sleep(S.fast ? 50 : 450); if (S !== s0) return;
    $('#rv').classList.add('res');
    if (good) { PZ.sfx.win(); PZ.fx.sparks(180, 300, 22); if (myBat() && /HR|2B/.test(e)) PZ.fx.confetti(50); } else if (e !== 'FL') PZ.sfx.bad(); else PZ.sfx.tap();
    if (e === 'HR') { PZ.burst(180, 250, 180); if (myBat()) PZ.cheer(.4); PZ.vib(40); }
    if ((b === 'F' && p === 'F') || (b === 'C' && p === 'C') || (b === 'M' && (p === 'F' || p === 'C'))) { if (myBat()) S.read++; }
    S.last = `${PIT[p].ic}${PIT[p].t}`;
    apply(e);
    drawTop();
    await PZ.sleep(S.fast ? 80 : 1500); if (S !== s0) return;
    $('#rv').classList.remove('on', 'flip', 'res');
    S.phase = 'idle';
    if (S.tutHold) { await S.tutHold; S.tutHold = null; if (S !== s0) return; }
    if (S.outs >= 3) { await sideChange(); if (S !== s0 || S.over) return; }
    else if (walkoff()) { end(); return; }
    turn();
  }
  // 결과 적용 (주자 · 점수 · 아웃)
  function apply(e) {
    S.pa++;
    const k = myBat() ? 0 : 1, B = S.bases; let n = 0;
    if (e === 'FL') return;
    if (e === 'K' || e === 'GO' || e === 'FO') { S.outs++; return; }
    if (e === 'BB') { if (B[0]) { if (B[1]) { if (B[2]) n++; B[2] = 1; } B[1] = 1; } B[0] = 1; }
    else if (e === '1B') { n += B[2]; const r2 = B[1] && S.Rres() < .5; n += r2 ? 1 : 0; S.bases = [1, B[0], B[1] && !r2 ? 1 : 0]; S.hits[k]++; }
    else if (e === '2B') { n += B[2] + B[1]; S.bases = [0, 1, B[0]]; S.hits[k]++; }
    else if (e === 'HR') { n += B[0] + B[1] + B[2] + 1; S.bases = [0, 0, 0]; S.hits[k]++; }
    if (n) { S.runs[k] += n; S.line[k][S.i - 1] = (S.line[k][S.i - 1] || 0) + n; PZ.pop(180, 360, `+${n}점`, k ? '#ff8a8a' : '#ffd23f'); if (!k) PZ.sfx.coin(); }
  }
  const walkoff = () => !S.top && S.i >= S.inn && myBat() !== null && (S.meBatFirst ? S.runs[1] > S.runs[0] : S.runs[0] > S.runs[1]);
  async function sideChange() {
    const k = myBat() ? 0 : 1; if (S.line[k][S.i - 1] == null) S.line[k][S.i - 1] = 0;
    S.outs = 0; S.bases = [0, 0, 0];
    const lastInn = S.i >= S.inn;
    // 마지막 이닝 초가 끝났는데 말 공격 팀이 이미 앞서면 끝
    const homeIdx = S.meBatFirst ? 1 : 0, awayIdx = 1 - homeIdx;
    if (S.top && lastInn && S.runs[homeIdx] > S.runs[awayIdx]) { end(); return; }
    if (!S.top && lastInn) { if (S.runs[0] !== S.runs[1] || S.i >= S.inn + 3) { end(); return; } }
    if (S.top) S.top = false; else { S.top = true; S.i++; }
    drawTop();
    if (!S.fast) { PZ.banner(`${S.i}회${S.top ? '초' : '말'}`, myBat() ? '내 공격! 노림수 카드로' : '내 수비! 공 카드로', 900); await PZ.sleep(1000); }
  }

  // ---------- 끝 ----------
  function end() {
    if (S.over) return; S.over = true; S.phase = 'over'; PZ.awake(false); drawTop();
    const me = S.runs[0], op = S.runs[1], diff = me - op, win = diff > 0, draw = !diff;
    if (S.mode === 'race') { PZ.race.finish(-(diff * 100 + me), `${me}:${op} ${win ? '승' : draw ? '무' : '패'}`); return; }
    if (S.mode === 'duel') {
      const ses = PZ.net.ses; if (ses) ses.record(win);
      if (win) { PZ.sfx.win(); PZ.fx.confetti(); PZ.cheer(); } else PZ.sfx.lose();
      PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/${win ? 'bk-win' : draw ? 'bk-cheer' : 'bk-sad'}.webp)"></div><h2>${win ? '🏆 이겼어요!' : draw ? '비겼어요!' : '아쉽게 졌어요'}</h2>
        <div class="big">${me} : ${op}</div><p>${PZ.esc(S.opName)}와 ${S.inn}이닝 · 노림수 적중 ${S.read}번</p>
        <div class="row">${ses && ses.isHost ? '<button class="pz-btn hot" data-a="netAgain">한 판 더</button>' : '<button class="pz-btn ghost" disabled>방장이 「한 판 더」</button>'}<button class="pz-btn ghost" data-a="netLeave">나가기</button></div>`);
      return;
    }
    if (S.tut) PZ.set('tut', 1);
    const pts = win ? 1000 + S.club.lv * 100 + me * 100 + diff * 50 : me * 100;
    let opened = '';
    if (win) {
      const w0 = wins(); PZ.set('wins', w0 + 1);
      const u = UNLOCK.find(x => x.w === w0 + 1); if (u) { const d = (u.side === 'bat' ? BAT : PIT)[u.c]; opened = `<div class="unl"><div class="card ${d.c}"><span class="ic">${d.ic}</span><b>${d.t}</b><small>${d.d}</small><em>⭐ 특별</em></div><p>⭐ 새 카드 <b>${d.t}</b>가 ${u.side === 'bat' ? '공격' : '수비'} 덱에 들어왔어요!</p></div>`; }
      const beat = PZ.get('beat', 0); if (S.club.lv > beat) PZ.set('beat', S.club.lv);
    }
    const key = 'best' + S.inn, nb = pts > PZ.get(key, 0); if (nb) PZ.set(key, pts);
    if (win) { PZ.sfx.win(); PZ.fx.confetti(); PZ.cheer(.45); } else PZ.sfx.lose();
    const nextClub = win && S.club.lv < 4 ? CLUB[S.club.lv] : null;
    PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/${win ? 'bk-win' : draw ? 'bk-cheer' : 'bk-sad'}.webp)"></div>
      <h2>${win ? '🏆 이겼어요!' : draw ? '비겼어요!' : '아쉽게 졌어요'}</h2><div class="big">${me} : ${op}</div>
      <p>${S.club.ko} · ${S.inn}이닝 · 노림수 적중 <b style="color:var(--gold)">${S.read}번</b>${pts ? ` · <b style="color:var(--gold)">${PZ.fmt(pts)}점</b>` : ''}${nb && pts ? ' · 🎉 최고 기록!' : ''}</p>${opened}
      ${nextClub ? `<p style="font-size:14px">다음 상대 <b style="color:var(--gold)">${nextClub.em} ${nextClub.ko}</b>가 열렸어요!</p>` : ''}
      <div class="row"><button class="pz-btn ghost" data-a="home">처음 화면</button><button class="pz-btn hot" data-a="again">${nextClub ? '다음 상대 ▶' : '한 판 더'}</button></div>`);
    S.nextClub = nextClub;
    if (pts > 0 && !PZ.demo && window.DYRank) setTimeout(() => DYRank.submit({ score: Math.round(pts), mode: S.inn === 9 ? 'b' : 'a' }), 1200);
  }

  // ---------- 상대 · 이닝 고르기 ----------
  function choose() {
    const beat = PZ.get('beat', 0), inn = PZ.get('inn', 3);
    PZ.modal(`<h2>상대 고르기</h2><div class="clubs">${CLUB.map((c, i) => { const lock = c.lv > beat + 1; return `<button class="cl ${lock ? 'lock' : ''}" data-ci="${i}" ${lock ? 'disabled' : ''}><span>${animal(c, 54)}</span><div><b>${c.em} ${c.ko}</b><small>${lock ? '🔒 앞 클럽을 이기면 열려요' : '버릇: ' + c.tip}</small></div><em>${'★'.repeat(c.lv)}</em></button>`; }).join('')}</div>
      <div class="inns"><button data-inn="3" class="${inn === 3 ? 'on' : ''}">⚡ 3이닝 <small>5분</small></button><button data-inn="9" class="${inn === 9 ? 'on' : ''}">⚾ 9이닝 <small>정식</small></button></div>
      <p style="font-size:12.5px;color:var(--sub);margin-top:8px">⭐ 특별 카드 ${UNLOCK.filter(u => wins() >= u.w).length}/${UNLOCK.length} · 이긴 경기 ${wins()}</p><div class="row"><button class="pz-btn ghost" data-a="close">닫기</button></div>`, 'pick');
    $$('.pz-card .inns button').forEach(b => b.addEventListener('click', () => { PZ.set('inn', +b.dataset.inn); $$('.pz-card .inns button').forEach(x => x.classList.toggle('on', x === b)); PZ.sfx.tap(); }));
    $$('.pz-card .cl').forEach(b => b.addEventListener('click', () => { PZ.close(); PZ.hideTitle(); PZ.sfx.ok(); newGame('solo', { club: CLUB[+b.dataset.ci], inn: PZ.get('inn', 3) }); }));
  }
  PZ.on('again', () => { const c = S && (S.nextClub || S.club), inn = S ? S.inn : 3; PZ.close(); newGame('solo', { club: c || CLUB[0], inn }); });
  PZ.on('rule', () => showRule());
  function showRule() {
    const row = b => `<tr><th>${BAT[b].ic} ${BAT[b].t.replace('!', '')}</th>${['F', 'C', 'B'].map(p => { const v = ev(b, p); return `<td class="${v > .3 ? 'g' : v > 0 ? 'y' : 'r'}">${{ FF: '장타', FC: '헛스윙', FB: '땅볼', CF: '늦음', CC: '안타', CB: '땅볼', WF: '삼진', WC: '삼진', WB: '볼넷' }[b + p]}</td>`; }).join('')}</tr>`;
    PZ.modal(`<h2>수 싸움 표</h2><table class="rt"><tr><th></th><th>🔥 직구</th><th>🌀 변화구</th><th>🎯 유인구</th></tr>${['F', 'C', 'W'].map(row).join('')}</table>
      <p style="font-size:14px">왼쪽은 타자의 노림수, 위는 투수의 공. <b style="color:var(--ok)">초록</b>은 타자에게 좋아요. 정답은 없어요 · <b style="color:var(--gold)">상대가 아직 쥔 카드</b>와 버릇을 보고 수를 읽어요!</p>
      <div class="row"><button class="pz-btn hot" data-a="close">알겠어요!</button></div>`);
  }

  // ---------- 🤝 친구랑 대결 ----------
  function prog(force) { if (!S || S.mode !== 'race') return; PZ.race.prog(Math.min(.99, ((S.i - 1) * 2 + (S.top ? 0 : 1)) / (S.inn * 2)), `${S.i}회 ${S.runs[0]}:${S.runs[1]}`, { d: S.runs[0] - S.runs[1] }, force); }
  function netOpen(code) {
    PZ.net.open({ title: '노림수 대결', min: 2, max: 6,
      rules: '둘이면 <b>진짜 1:1 수 싸움</b>(3이닝, 방장이 먼저 공격). 셋 이상이면 모두 같은 너구리 클럽과 붙어 <b>점수 차</b>로 겨뤄요.',
      setup: () => ({ seed: (Math.random() * 4294967295) >>> 0 }),
      onStart: ses => {
        const ps = ses.players.filter(p => !p.left);
        if (ps.length === 2) {
          const op = ps.find(p => !p.me);
          newGame('duel', { seed: ses.setup.seed, inn: 3, host: !!ses.isHost, opName: op ? op.name : '친구', club: CLUB[0] });
          S.pending = {};
          ses.on('pk', m => { if (!S || S.mode !== 'duel' || !m || !(m.c in BAT || m.c in PIT)) return; if (m.n === S.n && (S.phase === 'pick' || S.phase === 'wait') && !S.oppPick) { S.oppPick = m.c; oppReady(); } else if (m.n > S.n || (m.n === S.n && S.phase === 'idle')) S.pending[m.n] = m.c; });
          ses.on('left', () => { if (S && S.mode === 'duel' && !S.over) { S.over = true; PZ.modal(`<h2>친구가 나갔어요</h2><p>대결이 끝났어요.</p><div class="row"><button class="pz-btn hot" data-a="netLeave">나가기</button></div>`); } });
        } else newGame('race', { seed: ses.setup.seed, inn: 3, club: CLUB[3] });
      },
      onLobby: () => { clearGame(); S = null; },
      onExit: () => { S = null; home(); } }, code);
  }
  // 대결: 15초 안에 안 고르면 손에서 아무거나
  setInterval(() => {
    if (!S || S.mode !== 'duel' || S.phase !== 'pick' || PZ.isOpen()) { const t = $('#tmr'); if (t) t.textContent = ''; return; }
    const lft = PICK_MS - (PZ.now() - S.pickAt); const t = $('#tmr'); if (t) t.textContent = '⏱ ' + Math.max(0, Math.ceil(lft / 1000));
    if (lft <= 0) { if (S.sel < 0) selCard(Math.floor(Math.random() * S.me[myBat() ? 'bat' : 'pit'].hand.length)); PZ.ACT.flip(); }
  }, 250);

  // ---------- 첫 연습 ----------
  const W = {}; const emit = k => { const f = W[k]; if (f) { delete W[k]; f(); } }; const waitFor = k => new Promise(r => { W[k] = r; });
  async function tutorial2() {
    S.tutDone = true; const s0 = S;
    await PZ.coach('내 수비부터! 아래 <b>공 카드 3장</b> 중 하나를 몰래 골라요. 상대 타자도 동시에 <b>노림수 카드</b>를 골라요.', { el: $('#hand'), y: 150 }); if (S !== s0) return;
    await PZ.coach('타자가 <b>직구를 노리는데 변화구</b>가 오면 헛스윙! 반대로 노린 공이 오면 장타예요. <b>상대가 아직 쥔 카드</b>와 버릇을 보고 수를 읽어요.', { el: $('#info'), y: 150 }); if (S !== s0) return;
    PZ.coach('카드를 톡 고르고 <b>뒤집기!</b>', { el: $('#hand'), y: 150, next: null });
    await waitFor('sel'); if (S !== s0) return;
    PZ.coach('좋아요! 이제 <b>뒤집기!</b>', { el: $('#go'), y: 150, next: null });
    await waitFor('flip'); PZ.coachOff();
  }
  async function tutorial() { S = null; newGame('solo', { club: CLUB[0], inn: 3 }); S.tut = true; }

  // ---------- 처음 화면 · 멈춤 ----------
  const HOW = ['내 공격 때는 <b>노림수 카드</b>(직구 노려! · 변화구 노려! · 기다려!), 수비 때는 <b>공 카드</b>(직구 · 변화구 · 유인구)를 몰래 골라요.', '둘이 동시에 <b>뒤집기!</b> 노림수가 맞으면 장타, 속으면 헛스윙 · 땅볼. 유인구는 기다리면 볼넷이에요.', '손에는 3장뿐 · 쓴 카드는 덱이 다 돌 때까지 안 와요. <b>상대가 아직 쥔 카드</b>를 세면 다음 공이 보여요!', '클럽마다 <b>버릇</b>이 달라요. 이기면 다음 클럽과 ⭐ <b>특별 카드</b>(커트! · 강속구 · 한가운데 노려! · 너클볼)가 열려요.', '🤝 친구 한 명이면 진짜 1:1 수 싸움, 셋 이상이면 같은 상대와 점수 차 대결!'];
  function clearGame() { const g = $('#game'); if (g) g.remove(); PZ.coachOff(); }
  function home() {
    clearGame(); S = null; PZ.close(); PZ.awake(false); PZ.race.bar();
    const b3 = PZ.get('best3', 0), b9 = PZ.get('best9', 0);
    PZ.title({ key: 'assets/key.webp', en: 'READ THE PITCH', ko: '노림수 대결',
      desc: '공 카드 vs 노림수 카드!<br>동시에 뒤집어 <b>수 싸움</b>으로 이겨요', best: b3 || b9 ? `최고 기록 3이닝 <b>${PZ.fmt(b3)}</b> · 9이닝 <b>${PZ.fmt(b9)}</b>` : `⭐ 특별 카드 ${UNLOCK.filter(u => wins() >= u.w).length}/${UNLOCK.length}`,
      onSolo: () => PZ.get('tut', 0) ? (PZ.titleOn = true, choose()) : tutorial(), onVs: () => netOpen(''), onHow: () => PZ.how(HOW, () => { PZ.hideTitle(); tutorial(); }) });
    // 「혼자 하기」는 상대 고르기 창을 띄우므로 첫 화면을 그 뒤에 지움
    PZ.on('solo', () => { if (!PZ.get('tut', 0)) { PZ.hideTitle(); tutorial(); } else choose(); });
    PZ.on('rank', () => { if (window.DYRank) DYRank.open({ mode: PZ.get('inn', 3) === 9 ? 'b' : 'a' }); else PZ.toast('순위는 게임 사이트에서 볼 수 있어요', 1500); });
    const o = $('.pz-title .opts'); if (o) { const r = document.createElement('button'); r.dataset.a = 'rule'; r.textContent = '📋 수 싸움 표'; o.insertBefore(r, o.lastChild); }
  }
  PZ.on('home', home);
  PZ.on('pause', () => {
    if (!S) return; const net = PZ.net.on();
    PZ.modal(`<h2>잠깐 멈춤</h2><p>${net ? '대결 중이에요. 나가면 대결이 끝나요.' : '나가면 이 경기는 기록되지 않아요.'}</p>
      <div class="row"><button class="pz-btn ghost" data-a="rule">📋 수 싸움 표</button></div>
      <div class="row"><button class="pz-btn ghost" data-a="${net ? 'netLeave' : 'home'}">${net ? '대결 나가기' : '처음 화면'}</button><button class="pz-btn hot" data-a="close" data-pause>계속하기</button></div>`);
  });
  function onBack() {
    if (PZ.isOpen()) { PZ.close(); return true; }
    if (S && !S.over) { PZ.ACT.pause(); return true; }
    if (!PZ.titleOn) { home(); return true; }
    return false;
  }

  // ---------- 시작 ----------
  const room = window.DYNet && DYNet.roomFromUrl();
  if (PZ.demo) {
    PZ.hideTitle(); PZ.set('tut', 1);
    newGame('solo', { club: CLUB[3], inn: 3, seed: 7 });
    const s0 = S;
    setTimeout(() => {
      if (S !== s0) return;
      Object.assign(S, { i: 2, top: false, outs: 1, bases: [1, 0, 0], runs: [2, 2], line: [[1, 1], [2]], last: '🔥직구' });
      S.me.bat.hand = ['F', 'C', 'W']; S.me.bat.draw = S.me.bat.draw.filter((c, i) => i > 2);
      S.phase = 'idle'; turn(); S.op.pit.used.push('F', 'F', 'C');
      if (PZ.demo === '1') setTimeout(() => selCard(1), 300);
      if (PZ.demo === '2') setTimeout(() => { S.Rres = () => .2; selCard(1); S.oppPick = 'C'; S.op.pit.hand.pop(); oppReady(); PZ.ACT.flip(); }, 300);
      if (PZ.demo === '3') setTimeout(() => { S.runs = [5, 3]; S.read = 4; S.line = [[1, 1, 3], [2, 0, 1]]; end(); }, 300);
    }, 1500);
  } else { home(); if (room) setTimeout(() => netOpen(room), 300); }
  window.__rp = { get S() { return S; }, T, ev, aiPick, resolve, CLUB, newGame, choose };
})();
