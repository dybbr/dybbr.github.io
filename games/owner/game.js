// [D43-01] 꼬마 구단주 (games/owner/game.js) — 운영 시뮬 · 작전 감독
//   ① 구단: 선수 카드(가상 선수 · 별명과 등번호만)를 9자리에 놓아 라인업을 짜요. 자리에 맞는 선수면 수비가 좋아져요.
//   ② 경기: 9이닝이 저절로 흘러가고, 찬스 · 위기 때만 감독이 작전 카드 3장 중 하나를 골라요 (강공 · 스퀴즈 · 도루 · 대타 · 고의4구 · 투수 교체 …)
//   ③ 끝나면 카드 선물(하루 3번) → 선수단이 자라요. 시즌 8경기(멍멍 · 야옹 · 깡총 · 너구리 클럽 두 바퀴)
//   점수(팀 순위) = 이기면 500 + 우리 점수 × 30 + 점수 차 × 20 + 작전 성공 × 100. 🤝 친구랑 대결: 같은 선수단 · 같은 상대, 점수 차 순
//   시험: ?demo=1 구단 · 2 작전 고르기 · 3 경기 끝 카드 선물 · ?seed=N, window.__ow
(function () {
  'use strict';
  // ---------- 바탕 자료 ----------
  const POS = ['p', 'c', '1b', '2b', 'ss', '3b', 'lf', 'cf', 'rf'];
  const PN = { p: '투수', c: '포수', '1b': '1루수', '2b': '2루수', ss: '유격수', '3b': '3루수', lf: '좌익수', cf: '중견수', rf: '우익수' };
  const PS = { p: '투', c: '포', '1b': '1루', '2b': '2루', ss: '유격', '3b': '3루', lf: '좌익', cf: '중견', rf: '우익' };
  // 구단 화면: 9자리 카드 가운데
  const SLOT = { cf: [180, 160], lf: [68, 196], rf: [292, 196], ss: [124, 270], '2b': [236, 270], '3b': [62, 350], '1b': [298, 350], p: [180, 352], c: [180, 440] };
  // 비슷한 자리 (어울림 반쯤)
  const NEAR = { ss: ['2b', '3b'], '2b': ['ss', '1b'], '3b': ['ss', '1b'], '1b': ['3b', '2b'], lf: ['cf', 'rf'], rf: ['cf', 'lf'], cf: ['lf', 'rf'], c: ['1b'], p: [] };
  const NICK = ['번개', '대포', '철벽', '날쌘', '쏙쏙', '쭉쭉', '든든', '꾀돌이', '쌩쌩', '새싹', '뚝딱', '씽씽', '바람', '천둥', '콩콩', '반짝', '뿜뿜', '슝슝', '딱딱', '불꽃', '무쇠', '다람', '별빛', '단단', '쑥쑥', '우뚝', '똑딱', '휙휙', '강철', '해님', '방긋', '으쓱', '토실', '씩씩', '팡팡', '쿵쿵', '살금', '총총', '빙글', '불끈'];
  const RAR = { 1: { t: '일반', c: 'r1' }, 2: { t: '고급', c: 'r2' }, 3: { t: '희귀', c: 'r3' }, 4: { t: '전설', c: 'r4' } };
  // 상대 클럽 (그림: 연타! 도루왕 라이벌 · 숫자야구 너구리)
  const AT = { puppy0: [0, 0, 350, 414], cat0: [0, 418, 357, 407], rabbit0: [355, 830, 319, 436] };
  const CLUB = [
    { id: 'dog', ko: '멍멍 클럽', em: '🐶', fr: 'puppy0', lv: 1 },
    { id: 'cat', ko: '야옹 클럽', em: '🐱', fr: 'cat0', lv: 2 },
    { id: 'rab', ko: '깡총 클럽', em: '🐰', fr: 'rabbit0', lv: 3 },
    { id: 'rac', ko: '너구리 클럽', em: '🦝', img: '../numbase/assets/rac-idle.webp', lv: 4 }
  ];
  const SEASON_N = 8, GIFT_N = 3, ROSTER_MAX = 30;
  // 경기 화면 베이스 (수비 판단왕 구장을 94px 위로)
  const BS = { 0: [180, 430], 1: [290, 320], 2: [180, 210], 3: [70, 320], 4: [180, 430] };
  const FPOS = { p: [180, 330], c: [180, 470], '1b': [272, 272], '2b': [230, 226], ss: [130, 226], '3b': [88, 272], lf: [72, 150], cf: [180, 120], rf: [288, 150] };

  let S = null;       // 경기 상태
  let L = null;       // 구단 화면 상태
  let rnd = Math.random;

  PZ.boot({ id: 'owner', unit: '점', bg: {}, onBack });
  const ST = PZ.stage, $ = s => ST.querySelector(s), $$ = s => [...ST.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pct = p => Math.round(clamp(p, 0, 1) * 100) + '%';
  const stars = n => '★'.repeat(clamp(Math.round(n), 1, 5));
  const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };

  // ---------- 그림 ----------
  // 우리 선수: 부캉이 홈인! 주자 그림(네 가지 헬멧 색) 첫 칸
  const runBg = k => `background:url(../crossing/assets/runner-${k}.webp) 0 0/400% 100% no-repeat`;
  // 상대: 라이벌 그림판에서 한 칸 잘라 보이기 (그림 파일은 그대로)
  function animal(club, h) {
    if (club.img) return `<i class="an" style="width:${Math.round(h * .62)}px;height:${h}px;background:url(${club.img}) center bottom/contain no-repeat"></i>`;
    const [x, y, w, hh] = AT[club.fr], s = h / hh;
    return `<i class="an" style="width:${Math.round(w * s)}px;height:${h}px;background:url(../steal/assets/rivals.webp) ${-x * s}px ${-y * s}px/${2019 * s}px ${1700 * s}px no-repeat"></i>`;
  }

  // ---------- 선수 카드 ----------
  //   { id, n 별명, no 등번호, pos 주 자리, r 등급 1~4, a 그림 0~3, pow 힘, con 정확, spd 발, def 수비, pit 구위(투수) }
  function mkCard(R, r, pos, used) {
    const nick = (() => { for (let i = 0; i < 40; i++) { const n = NICK[Math.floor(R() * NICK.length)]; if (!used || !used.has(n)) { used && used.add(n); return n; } } return NICK[Math.floor(R() * NICK.length)]; })();
    pos = pos || POS[Math.floor(R() * POS.length)];
    const base = 1 + r * .55, st = k => clamp(Math.round(base + (R() * 2.2 - .9) + (k || 0)), 1, 5);
    const c = { id: Math.floor(R() * 1e9).toString(36) + Date.now().toString(36).slice(-3), n: nick, no: 1 + Math.floor(R() * 60), pos, r, a: Math.floor(R() * 4),
      pow: st(/1b|3b|lf|rf|c/.test(pos) ? .7 : 0), con: st(), spd: st(/ss|2b|cf/.test(pos) ? .7 : 0), def: st(/ss|2b|cf|c/.test(pos) ? .6 : 0), pit: 1 };
    if (pos === 'p') { c.pit = clamp(Math.round(1.6 + r * .8 + R() * 1.1), 2, 5); c.pow = clamp(c.pow - 1, 1, 5); c.con = clamp(c.con - 1, 1, 5); }
    return c;
  }
  function starter() {
    const R = PZ.mkRnd(20261214), used = new Set();
    const list = POS.map((p, i) => mkCard(R, i === 7 ? 3 : i % 3 ? 1 : 2, p, used));
    list.push(mkCard(R, 1, 'p', used), mkCard(R, 2, 'ss', used), mkCard(R, 1, 'lf', used));
    list.forEach((c, i) => { c.id = 'st' + i; });
    return list;
  }
  const roster = () => PZ.get('roster', null) || (() => { const r = starter(); PZ.set('roster', r); return r; })();
  const byId = (list, id) => list.find(c => c.id === id);
  function fit(c, pos) { if (!c) return 0; if (c.pos === pos) return 2; if ((NEAR[pos] || []).includes(c.pos)) return 1; return 0; }
  const effDef = (c, pos) => clamp(c.def - (fit(c, pos) === 2 ? 0 : fit(c, pos) === 1 ? 1 : 2), 1, 5);
  // 자동 배치: 자리마다 가장 잘 맞는 선수 (투수 → 포수 → 내야 → 외야 순)
  function autoLineup(list) {
    // 모든 (선수, 자리) 짝에 점수를 매기고 큰 것부터: 딱 맞는 자리가 먼저, 그다음 능력
    const pairs = [];
    for (const pos of POS) for (const c of list) {
      const v = pos === 'p' ? (c.pos === 'p' ? 100 : 0) + c.pit * 4 : fit(c, pos) * 10 + c.pow + c.con + c.spd * .6 + effDef(c, pos) * 1.2 - (c.pos === 'p' ? 40 : 0);
      pairs.push([v, pos, c.id]);
    }
    pairs.sort((a, b) => b[0] - a[0]);
    const lu = {}, taken = new Set();
    for (const [, pos, id] of pairs) { if (lu[pos] || taken.has(id)) continue; lu[pos] = id; taken.add(id); }
    return lu;
  }
  function lineup(list) {
    let lu = PZ.get('lineup', null); list = list || roster();
    if (!lu || POS.some(p => !byId(list, lu[p])) || new Set(POS.map(p => lu[p])).size < 9) { lu = autoLineup(list); PZ.set('lineup', lu); }
    return lu;
  }
  // 타순: 1 · 2번은 정확 + 발, 3 · 4 · 5번은 힘, 나머지 차례로
  function order(lu, list) {
    const ps = POS.filter(p => p !== 'p').map(p => ({ pos: p, c: byId(list, lu[p]) })).filter(x => x.c);
    const pick = f => { ps.sort((a, b) => f(b.c) - f(a.c)); return ps.shift(); };
    const o = [];
    o[0] = pick(c => c.con * 2 + c.spd * 2); o[1] = pick(c => c.con * 2 + c.spd); o[3] = pick(c => c.pow * 3 + c.con); o[2] = pick(c => c.pow * 2 + c.con * 2); o[4] = pick(c => c.pow * 2 + c.con);
    for (let i = 5; i < 8; i++) o[i] = pick(c => c.con + c.pow);
    const p = byId(list, lu.p); o[8] = { pos: 'p', c: p };
    return o;
  }
  function power(lu, list) {
    let s = 0; for (const pos of POS) { const c = byId(list, lu[pos]); if (!c) continue; s += pos === 'p' ? c.pit * 9 : c.pow * 2 + c.con * 2 + c.spd + effDef(c, pos) * 2; }
    return Math.round(s * 1.6);
  }
  // 상대 클럽 선수단 (단계 lv · 두 번째 바퀴는 조금 더 셈)
  function oppTeam(club, lv, R) {
    const used = new Set(), list = POS.map(p => mkCard(R, clamp(Math.round(lv * .55 + R() * .7 - .2), 1, 4), p, used));
    list.forEach((c, i) => { c.n = club.ko.replace(' 클럽', ''); c.no = i + 1; });
    const lu = {}; POS.forEach((p, i) => { lu[p] = list[i].id; });
    return { list, lu, ord: order(lu, list), pow: power(lu, list) };
  }

  // ---------- 카드 그리기 ----------
  function cardHtml(c, o = {}) {
    if (!c) return `<div class="oc empty ${o.cls || ''}"><b>＋</b><small>비었어요</small></div>`;
    const f = o.pos ? fit(c, o.pos) : 2;
    return `<div class="oc ${RAR[c.r].c} ${o.cls || ''}" data-id="${c.id}"><i class="no">${c.no}</i><em class="rs">${'★'.repeat(c.r)}</em>
      <div class="av" style="${runBg(c.a)}"></div><b>${PZ.esc(c.n)}</b>
      ${o.stats ? `<div class="sx"><span>힘<u>${c.pow}</u></span><span>정<u>${c.con}</u></span><span>발<u>${c.spd}</u></span><span>${c.pos === 'p' ? '구' : '수'}<u>${c.pos === 'p' ? c.pit : c.def}</u></span></div>` : ''}
      <small class="ps ${o.pos ? 'f' + f : ''}">${PS[c.pos]}</small></div>`;
  }

  // ================= ① 구단 (라인업) =================
  function seasonState() { let s = PZ.get('season', null); if (!s) { s = { no: 1, g: 0, w: 0, l: 0, seed: (Math.random() * 1e9) >>> 0 }; PZ.set('season', s); } return s; }
  function nextClub(s) { const i = s.g % 4, round = Math.floor(s.g / 4); const c = CLUB[i]; return { club: c, lv: c.lv + round * .8 + (s.no - 1) * .4 }; }
  function giftLeft() { const g = PZ.get('gift', { d: 0, n: 0 }); return g.d === today() ? Math.max(0, GIFT_N - g.n) : GIFT_N; }
  function useGift() { const g = PZ.get('gift', { d: 0, n: 0 }); PZ.set('gift', g.d === today() ? { d: g.d, n: g.n + 1 } : { d: today(), n: 1 }); }

  function buildClub() {
    clearLayers();
    const list = roster(), lu = lineup(list), s = seasonState(), nx = nextClub(s);
    const opp = oppTeam(nx.club, nx.lv, PZ.mkRnd(s.seed + s.g * 7919));
    L = { list, lu, s, nx, opp };
    const el = document.createElement('div'); el.className = 'pz-layer ow club'; el.id = 'club';
    el.innerHTML = `<div class="fieldimg"></div>
      <div class="pz-top"><button class="pz-ib" data-a="home" aria-label="처음 화면">‹</button><div class="tt"><small>LITTLE OWNER</small><b>꼬마 구단주</b></div>
        <div class="pz-chip"><small>시즌 ${s.no}</small><b>${s.w}승 ${s.l}패</b></div><div class="pz-chip"><small>팀 힘</small><b id="cPow">0</b></div></div>
      <div class="vs pz-glass">${animal(nx.club, 36)}<div><small>오늘 상대 · ${s.g + 1}/${SEASON_N}경기</small><b>${nx.club.ko}</b></div><span>상대 힘 <b>${opp.pow}</b></span></div>
      <div id="slots"></div>
      <div class="hint">카드를 톡 → 선수 바꾸기 · <span class="g">초록</span> 딱 맞는 자리</div>
      <div class="cbar"><button class="pz-btn ghost" data-a="cards">🃏 내 카드 <b>${list.length}</b></button><button class="pz-btn ghost" data-a="auto">✨ 자동 배치</button></div>
      <button class="pz-btn gold play" data-a="play">⚾ 경기 시작 <small>${giftLeft() ? `이기면 카드 선물 · 오늘 ${giftLeft()}번` : '오늘 선물은 끝 · 경기는 계속 돼요'}</small></button>`;
    ST.insertBefore(el, $('.pz-fx'));
    drawSlots();
  }
  function drawSlots() {
    if (!L) return;
    const box = $('#slots'), ord = order(L.lu, L.list);
    box.innerHTML = POS.map(pos => { const c = byId(L.list, L.lu[pos]), o = ord.findIndex(x => x && x.c && x.c.id === (c && c.id)); const [x, y] = SLOT[pos];
      return `<button class="slot" data-pos="${pos}" style="left:${x}px;top:${y}px" aria-label="${PN[pos]}">${cardHtml(c, { pos })}<span class="pl">${pos === 'p' ? '투수' : (o + 1) + '번 · ' + PS[pos]}</span></button>`; }).join('');
    $$('#slots .slot').forEach(b => b.addEventListener('click', () => { PZ.sfx.tap(); sheet(b.dataset.pos); }));
    const pw = power(L.lu, L.list); $('#cPow').textContent = pw;
  }
  // 아래에서 올라오는 카드 고르기 판
  function sheet(pos, cb) {
    const list = L ? L.list : roster(), lu = L ? L.lu : lineup(list);
    const where = {}; POS.forEach(p => { where[lu[p]] = p; });
    const cur = pos && pos !== '*' ? lu[pos] : null;
    const sorted = list.slice().sort((a, b) => pos && pos !== '*' ? (fit(b, pos) - fit(a, pos)) * 10 + (pos === 'p' ? b.pit - a.pit : (b.pow + b.con + b.spd + b.def) - (a.pow + a.con + a.spd + a.def)) : b.r - a.r);
    let el = $('.sheet'); if (el) el.remove();
    el = document.createElement('div'); el.className = 'sheet pz-glass';
    el.innerHTML = `<div class="sh"><b>${cb ? '누구와 바꿀까요?' : pos === '*' ? '내 카드 ' + list.length + '장' : PN[pos] + ' 고르기'}</b><button class="pz-ib" data-x="1" aria-label="닫기">✕</button></div>
      <div class="grid">${sorted.map(c => `<button class="pick ${c.id === cur ? 'cur' : ''}" data-id="${c.id}">${cardHtml(c, { pos: pos !== '*' ? pos : '', stats: 1 })}<span class="wh">${where[c.id] ? (c.id === cur ? '지금 여기' : PS[where[c.id]] + ' 뛰는 중') : '후보'}</span></button>`).join('')}</div>`;
    ST.insertBefore(el, $('.pz-fx'));
    requestAnimationFrame(() => el.classList.add('on'));
    const close = () => { el.classList.remove('on'); setTimeout(() => el.remove(), 250); };
    el.querySelector('[data-x]').onclick = () => { PZ.sfx.tap(); close(); if (cb) cb(null); };
    el.querySelectorAll('.pick').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.id; PZ.sfx.pick();
      if (cb) { close(); cb(id); return; }
      if (pos === '*') return;
      const from = where[id];
      if (from) L.lu[from] = L.lu[pos];   // 다른 자리에서 뛰던 선수면 서로 바꿈
      L.lu[pos] = id; PZ.set('lineup', L.lu); close(); drawSlots();
      const c = byId(L.list, id), f = fit(c, pos);
      PZ.toast(f === 2 ? '딱 맞는 자리!' : f === 1 ? '비슷한 자리 · 수비 −1' : '낯선 자리 · 수비 −2', 900, f === 0);
      emit('slot');
    }));
  }
  PZ.on('auto', () => { if (!L) return; L.lu = autoLineup(L.list); PZ.set('lineup', L.lu); drawSlots(); PZ.sfx.ok(); PZ.toast('자동 배치 완료!'); });
  PZ.on('cards', () => sheet('*'));
  PZ.on('play', () => { if (!L) return; startGame('solo'); });

  // ================= ② 경기 =================
  //   타석 하나의 결과 확률 (투수 구위 · 타자 힘 / 정확, 우리 수비)
  function probs(b, pit, def, m = {}) {
    let k = clamp(.17 + .035 * (pit - b.con) + (m.k || 0), .05, .45);
    let bb = clamp(.10 + .015 * (3 - pit) + (m.bb || 0), .03, .3);
    let hit = clamp(.28 + .03 * (b.con - pit) - .015 * (def - 3) + (m.hit || 0), .08, .55);
    let out = Math.max(.1, 1 - k - bb - hit); const tot = k + bb + hit + out; k /= tot; bb /= tot; hit /= tot; out /= tot;
    const hr = (.03 + .035 * (b.pow - 1)) * (m.hr || 1), t3 = .02 + .01 * b.spd, d2 = (.15 + .03 * b.pow) * (m.d2 || 1), s1 = Math.max(.2, 1 - hr - t3 - d2), hs = hr + t3 + d2 + s1;
    return { K: k, BB: bb, HR: hit * hr / hs, '3B': hit * t3 / hs, '2B': hit * d2 / hs, '1B': hit * s1 / hs, GO: out * .55, FO: out * .45, hit, xbh: hit * (hr + t3 + d2) / hs };
  }
  function roll(P) { let r = S.R(); for (const k of ['K', 'BB', 'HR', '3B', '2B', '1B', 'GO']) { if ((r -= P[k]) < 0) return k; } return 'FO'; }

  function startGame(mode, seed) {
    clearLayers();
    let list, lu, club, lv, s0;
    if (mode === 'race') {
      // 대결: 모두 같은 선수단 · 같은 상대
      const R = PZ.mkRnd(seed), used = new Set();
      list = POS.map((p, i) => mkCard(R, 1 + (i % 3 === 0 ? 1 : 0) + (i === 4 ? 1 : 0), p, used)); list.push(mkCard(R, 2, 'p', used), mkCard(R, 2, 'cf', used), mkCard(R, 1, '2b', used));
      lu = autoLineup(list); club = CLUB[seed % 4]; lv = 2.4; s0 = seed;
    } else {
      list = L.list; lu = L.lu; club = L.nx.club; lv = L.nx.lv; s0 = L.s.seed + L.s.g * 7919;
    }
    const opp = oppTeam(club, lv, PZ.mkRnd(s0));
    const ord = order(lu, list), bench = list.filter(c => !POS.some(p => lu[p] === c.id));
    S = { mode, club, list, lu, bench, us: { ord, i: 0, pit: byId(list, lu.p), bf: 0, def: POS.filter(p => p !== 'p').reduce((a, p) => a + effDef(byId(list, lu[p]), p), 0) / 8, relief: true },
      op: { ord: opp.ord, i: 0, pit: byId(opp.list, opp.lu.p), bf: 0, def: POS.filter(p => p !== 'p').reduce((a, p) => a + byId(opp.list, opp.lu[p]).def, 0) / 8, relief: false },
      R: PZ.mkRnd(mode === 'race' ? seed * 31 + 7 : PZ.seed()), inn: 1, top: true, outs: 0, bases: [null, null, null], line: [[], []], runs: [0, 0], hits: [0, 0],
      dec: 0, decOk: 0, pend: null, fast: false, over: false, pauseAt: 0, feed: [], tut: !PZ.get('tutG', 0) && mode === 'solo' };
    buildGame();
    PZ.awake(true);
    if (mode === 'race') { PZ.race.start(PZ.net.ses); prog(true); }
    PZ.banner('PLAY BALL!', `${club.ko}와 9이닝 · 우리는 말 공격`, 1300);
    setTimeout(() => loop(S), 1400);
  }
  function field() {
    const fair = 'M180 430 L-170 80 L530 80 Z';
    return `<svg class="fld" viewBox="0 0 360 640" aria-hidden="true"><defs>
      <pattern id="oGr" width="44" height="44" patternUnits="userSpaceOnUse" patternTransform="rotate(45 180 430)"><rect width="22" height="44" fill="#3d9a4b"/><rect x="22" width="22" height="44" fill="#46a957"/></pattern>
      <clipPath id="oFair"><path d="${fair}"/></clipPath><radialGradient id="oDirt" cx=".5" cy=".5" r=".5"><stop offset=".75" stop-color="#c98f5e"/><stop offset="1" stop-color="#b47a4a"/></radialGradient>
      <linearGradient id="oSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050a20"/><stop offset="1" stop-color="#14204e"/></linearGradient></defs>
      <rect width="360" height="640" fill="url(#oSky)"/><circle cx="180" cy="430" r="404" fill="url(#oGr)"/>
      <circle cx="180" cy="430" r="394" fill="none" stroke="#b98557" stroke-width="18" clip-path="url(#oFair)"/>
      <circle cx="180" cy="336" r="152" fill="url(#oDirt)" clip-path="url(#oFair)"/>
      <path d="M180 408 L268 320 L180 232 L92 320 Z" fill="url(#oGr)"/>
      <circle cx="180" cy="330" r="15" fill="#c98f5e"/><rect x="174" y="328" width="12" height="3" fill="#fff"/>
      <circle cx="180" cy="432" r="30" fill="#c98f5e"/>
      <path d="M180 430 L-120 130 M180 430 L480 130" stroke="#fff" stroke-width="2.4" opacity=".9"/>
      ${[1, 2, 3].map(b => `<rect x="${BS[b][0] - 7}" y="${BS[b][1] - 7}" width="14" height="14" fill="#fff" transform="rotate(45 ${BS[b][0]} ${BS[b][1]})" stroke="#9aa" stroke-width="1"/>`).join('')}
      <path d="M173 425 L187 425 L187 432 L180 437 L173 432 Z" fill="#fff"/></svg>`;
  }
  function buildGame() {
    const el = document.createElement('div'); el.className = 'pz-layer ow gm' + (S.mode === 'race' ? ' net' : ''); el.id = 'game';
    el.innerHTML = field() + `<div class="pz-top"><button class="pz-ib" data-a="pause" aria-label="멈춤">‖</button><div class="tt"><small>LITTLE OWNER · vs ${S.club.em}</small><b>${S.club.ko}전</b></div>
        <div class="pz-chip"><small>작전</small><b id="cDec">0/0</b></div><div class="pz-chip"><small>이닝</small><b id="cInn">1회초</b></div></div>
      <div class="sb pz-glass" id="sb"></div>
      <div class="feed" id="feed"></div>
      <div id="fpos"></div><div id="runs"></div>
      <div class="bat" id="bat"></div><div class="mound" id="mound"></div>
      <div class="ball" id="ball"></div>
      <div class="ol" id="ol">아웃 <i></i><i></i></div>
      <div class="mu pz-glass" id="mu"></div>
      <button class="pz-btn ghost ff" id="ff" data-a="fast">⏩ 빠르게</button>
      <div class="tac" id="tac"></div>`;
    ST.insertBefore(el, $('.pz-fx'));
    drawBoard(); drawField(); drawMatch();
  }
  const half = () => S.top ? 1 : 0;   // 0 우리(말) · 1 상대(초)
  const bat = () => S.top ? S.op : S.us;
  const fieldT = () => S.top ? S.us : S.op;
  const nowBatter = () => { const t = bat(); return t.ord[t.i % 9]; };
  const effPit = t => clamp(t.pit.pit - Math.floor(t.bf / 12) * .5, 1, 5);
  function drawBoard() {
    const n = Math.max(9, S.inn), cells = (row, k) => Array.from({ length: 9 }, (_, i) => { const v = S.line[k][i], now = S.inn === i + 1 && half() === k && !S.over; return `<td class="${now ? 'now' : ''}">${v == null ? (now ? '·' : '') : v}</td>`; }).join('');
    $('#sb').innerHTML = `<table><tr><td></td>${Array.from({ length: 9 }, (_, i) => `<td>${i + 1}</td>`).join('')}<td class="R">점</td><td class="H">안타</td></tr>
      <tr><td>${S.club.em} ${S.club.ko.replace(' 클럽', '')}</td>${cells(0, 1)}<td class="R">${S.runs[1]}</td><td class="H">${S.hits[1]}</td></tr>
      <tr><td>🦈 우리</td>${cells(0, 0)}<td class="R">${S.runs[0]}</td><td class="H">${S.hits[0]}</td></tr></table>`;
    chipSet('cInn', `${S.inn}회${S.top ? '초' : '말'}`); chipSet('cDec', `${S.decOk}/${S.dec}`);
    $$('#ol i').forEach((e, i) => e.classList.toggle('on', i < S.outs));
    void n;
  }
  const chipSet = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  function drawField() {
    const ft = fieldT();
    $('#fpos').innerHTML = POS.filter(p => p !== 'p').map(p => `<i class="fp ${S.top ? 'us' : 'op'}" style="left:${FPOS[p][0]}px;top:${FPOS[p][1]}px">${S.top ? PS[p][0] : ''}</i>`).join('');
    void ft;
    const b = nowBatter();
    $('#bat').innerHTML = S.top ? animal(S.club, 62) : `<i class="rn big" style="${runBg(b.c.a)}"></i>`;
    $('#mound').innerHTML = S.top ? `<i class="rn" style="${runBg(S.us.pit.a)};transform:scaleX(-1)"></i>` : animal(S.club, 50);
    drawRunners();
  }
  function drawRunners() {
    $('#runs').innerHTML = S.bases.map((r, i) => r ? `<div class="run" style="left:${BS[i + 1][0]}px;top:${BS[i + 1][1]}px">${S.top ? animal(S.club, 40) : `<i class="rn" style="${runBg(r.a)}"></i>`}</div>` : '').join('');
  }
  function drawMatch() {
    const b = nowBatter(), ft = fieldT(), p = ft.pit, ep = effPit(ft), tired = Math.floor(ft.bf / 12);
    const bc = S.top ? `${S.club.ko.replace(' 클럽', '')} ${bat().i % 9 + 1}번` : `${bat().i % 9 + 1}번 ${PZ.esc(b.c.n)}`;
    const pc = S.top ? `${PZ.esc(p.n)} <small>구${ep}</small>` : `${S.club.ko.replace(' 클럽', '')} 투수 <small>구${ep}</small>`;
    $('#mu').innerHTML = `<div class="who"><small>타자</small><b>${bc}</b><span>힘${b.c.pow} · 정${b.c.con} · 발${b.c.spd}</span></div><div class="vsx">VS</div>
      <div class="who r"><small>투수 ${'●'.repeat(Math.min(3, tired))}${'○'.repeat(Math.max(0, 3 - tired))}</small><b>${pc}</b><span>${S.top ? (S.us.relief && S.bench.some(c => c.pos === 'p') ? '불펜 준비됨' : '불펜 없음') : S.club.ko}</span></div>`;
  }
  function say(t, cls) {
    S.feed.push({ t, cls }); if (S.feed.length > 3) S.feed.shift();
    $('#feed').innerHTML = S.feed.map(f => `<p class="${f.cls || ''}">${f.t}</p>`).join('');
  }

  // 흐름: 타석 하나씩, 찬스 · 위기면 멈추고 작전 카드
  async function loop(s0) {
    while (S === s0 && !S.over) {
      if (S.pauseAt || PZ.isOpen()) { await PZ.sleep(150); continue; }
      const d = needDecision();
      if (d) { const ok = await decide(d, s0); if (S !== s0) return; if (!ok) continue; }
      else await plate({}, s0);
      if (S !== s0) return;
      if (S.outs >= 3) await sideChange(s0);
      else if (!S.top && S.inn >= 9 && S.runs[0] > S.runs[1]) { await endGame(true); return; }
      await PZ.sleep(S.fast ? 60 : 520);
    }
  }
  // 작전 순간: 우리 공격 득점권(1 · 2아웃 이하) · 상대 공격 득점권(5회부터) · 한 경기 최대 4번
  function needDecision() {
    if (S.pend) { const p = S.pend; S.pend = null; return p; }
    if (S.dec >= 4 || S.decAt === key()) return null;
    const risp = S.bases[1] || S.bases[2], anyOn = S.bases.some(Boolean);
    const late = S.inn >= 7 && S.dec < 2;
    if (!S.top && S.outs < 2 && (risp || (late && anyOn)) && (S.inn >= 2 || S.tut)) return 'chance';
    if (S.top && S.outs < 2 && S.inn >= 5 && (risp || (late && anyOn))) return 'pinch';
    return null;
  }
  const key = () => `${S.inn}${S.top}${S.outs}${S.bases.map(Boolean).join('')}`;
  // 작전 카드 만들기
  function tactics(kind) {
    const b = nowBatter().c, t = bat(), ft = fieldT(), ep = effPit(ft), list = [];
    const r1 = S.bases[0], r2 = S.bases[1], r3 = S.bases[2];
    if (kind === 'chance') {
      const P0 = probs(b, ep, ft.def, { hr: 1.9, d2: 1.3, k: .07, hit: -.02 }), P1 = probs(b, ep, ft.def, { k: -.08, hit: .05, hr: .3, d2: .6 });
      list.push({ id: 'big', ic: '💥', t: '강공', d: '크게 치기 · 장타 ' + pct(P0.xbh), p: P0.hit, c: 'red' });
      if (r3 && S.outs < 2) list.push({ id: 'squeeze', ic: '🤏', t: '스퀴즈', d: '번트로 3루 주자 홈인', p: clamp(.5 + .06 * (b.con - 3) + .05 * (r3.spd - 3), .25, .88), c: 'blu' });
      else if (r1 && !r2 && r1.spd >= 3) list.push({ id: 'steal', ic: '💨', t: '도루', d: `1루 ${PZ.esc(r1.n)}(발${r1.spd}) → 2루`, p: clamp(.3 + .1 * r1.spd, .3, .85), c: 'org' });
      else if (r2 && !r3 && r2.spd >= 4) list.push({ id: 'steal3', ic: '💨', t: '3루 도루', d: `2루 ${PZ.esc(r2.n)}(발${r2.spd}) → 3루`, p: clamp(.2 + .1 * r2.spd, .3, .75), c: 'org' });
      else if ((r1 || r2) && S.outs < 2) list.push({ id: 'bunt', ic: '🤏', t: '보내기 번트', d: '주자를 한 칸씩 앞으로', p: clamp(.7 + .05 * (b.con - 3), .4, .9), c: 'blu' });
      const ph = S.bench.filter(c => c.pos !== 'p' && !c.used).sort((x, y) => (y.con + y.pow) - (x.con + x.pow))[0];
      if (ph && ph.con + ph.pow > b.con + b.pow) list.push({ id: 'ph', ic: '🔁', t: '대타', d: `후보 ${PZ.esc(ph.n)} · 힘${ph.pow} 정${ph.con}`, p: probs(ph, ep, ft.def).hit, c: 'pur', ph });
      else list.push({ id: 'short', ic: '🏏', t: '짧게 치기', d: '삼진 줄이고 안타 노림', p: P1.hit, c: 'grn' });
      if (list.length < 3) list.push({ id: 'short', ic: '🏏', t: '짧게 치기', d: '삼진 줄이고 안타 노림', p: P1.hit, c: 'grn' });
    } else {
      const P = probs(b, ep, S.us.def);
      list.push({ id: 'face', ic: '🔥', t: '정면 승부', d: '그대로 던지기 · 아웃 ' + pct(P.K + P.GO + P.FO), p: P.K + P.GO + P.FO, c: 'red' });
      const relief = S.us.relief && S.bench.filter(c => c.pos === 'p').sort((x, y) => y.pit - x.pit)[0];
      if (relief && (relief.pit > ep || ft.bf >= 18)) list.push({ id: 'relief', ic: '🔄', t: '투수 교체', d: `${PZ.esc(relief.n)} 구${relief.pit} · 힘이 남아 있음`, p: probs(b, relief.pit, S.us.def).K + probs(b, relief.pit, S.us.def).GO + probs(b, relief.pit, S.us.def).FO, c: 'blu', relief });
      if (!r1 && (r2 || r3)) { const nb = t.ord[(t.i + 1) % 9].c; list.push({ id: 'ibb', ic: '🚶', t: '고의4구', d: `걸러 보내고 다음 타자(정${nb.con} 힘${nb.pow})`, p: probs(nb, ep, S.us.def).K + probs(nb, ep, S.us.def).GO + probs(nb, ep, S.us.def).FO, c: 'pur' }); }
      if (r3 && S.outs < 2 && list.length < 3) list.push({ id: 'infield', ic: '🧤', t: '전진 수비', d: '땅볼이면 홈에서 아웃 · 안타는 조금 늘어요', p: P.GO * .9, c: 'grn' });
      if (list.length < 3) list.push({ id: 'careful', ic: '🎯', t: '유인구 승부', d: '볼넷이 늘지만 장타를 막아요', p: probs(b, ep, S.us.def, { bb: .07, hr: .4, d2: .6, hit: -.03 }).K + .45, c: 'grn' });
    }
    return list.slice(0, 3);
  }
  function decide(kind, s0) {
    return new Promise(async res => {
      S.dec++; S.decAt = key(); const list = tactics(kind), b = nowBatter();
      drawBoard();
      PZ.sfx.alarm(); PZ.vib(30);
      const who = kind === 'chance' ? `${bat().i % 9 + 1}번 ${PZ.esc(b.c.n)}` : `${S.club.ko.replace(' 클럽', '')} ${bat().i % 9 + 1}번`;
      const sit = `${S.outs}아웃 · ${baseText()} · ${S.runs[0] === S.runs[1] ? '동점' : S.runs[0] > S.runs[1] ? (S.runs[0] - S.runs[1]) + '점 앞섬' : (S.runs[1] - S.runs[0]) + '점 뒤짐'}`;
      const tac = $('#tac');
      tac.innerHTML = `<div class="hd ${kind}"><b>${kind === 'chance' ? '찬스!' : '위기!'}</b><span>${sit}</span></div>
        <div class="coach"><i></i><p>감독님, ${who} ${kind === 'chance' ? '타석이에요' : '타자예요'}. <b>어떻게 할까요?</b></p></div>
        <div class="cards3">${list.map((t, i) => `<button class="tc ${t.c}" data-i="${i}"><span class="ic">${t.ic}</span><b>${t.t}</b><small>${t.d}</small><i class="pb"><u style="width:${pct(t.p)}"></u></i><em>${pct(t.p)}</em></button>`).join('')}</div>`;
      tac.classList.add('on'); $('#game').classList.add('deciding');
      if (S.tut && !S.tutShown) { S.tutShown = true; setTimeout(() => { if (S === s0) PZ.coach('<b>작전 시간!</b> 카드 아래 숫자는 성공할 가능성이에요. 높다고 늘 좋은 건 아니에요 · 점수가 많이 나는 작전도 있어요!', { y: 140, next: '알겠어요 ▶' }).then(() => PZ.coachOff()); }, 350); }
      if (S.mode === 'race') prog(true);
      if (PZ.QS.has('auto')) setTimeout(() => { const bs = tac.querySelectorAll('.tc'); if (bs.length && S === s0) bs[Math.floor(Math.random() * bs.length)].click(); }, 120);
      tac.querySelectorAll('.tc').forEach(btn => btn.addEventListener('click', async () => {
        if (PZ.isOpen()) return;
        PZ.coachOff(); PZ.sfx.pick(); const t = list[+btn.dataset.i];
        tac.classList.remove('on'); $('#game').classList.remove('deciding');
        say(`🧢 감독 작전: <b>${t.t}</b>`, 'tac');
        const before = S.runs.slice(), half0 = half(), s1 = S;
        S.watch = { kind, t: t.t, before, half: half0 };
        await runTactic(t, s0);
        if (S !== s1) return;
        res(true);
      }, { once: true }));
    });
  }
  // 작전 결과는 그 이닝이 끝날 때 판단 (찬스 = 1점이라도 · 위기 = 무실점)
  function judgeWatch() {
    const w = S.watch; if (!w) return; S.watch = null;
    const k = w.half, got = S.runs[k] - w.before[k];
    const ok = w.kind === 'chance' ? got > 0 : got === 0;
    if (ok) { S.decOk++; PZ.sfx.win(); PZ.fx.sparks(180, 300, 26); PZ.banner('작전 성공!', `${w.t} · ${w.kind === 'chance' ? got + '점 냈어요' : '무실점으로 막았어요'}`, 1300); }
    else PZ.banner('작전 실패…', `${w.t} · ${w.kind === 'chance' ? '점수를 못 냈어요' : got + '점 줬어요'}`, 1200);
    drawBoard();
  }
  async function runTactic(t, s0) {
    const b = nowBatter();
    if (t.id === 'big') return plate({ hr: 1.9, d2: 1.3, k: .07, hit: -.02 }, s0);
    if (t.id === 'short') return plate({ k: -.08, hit: .05, hr: .3, d2: .6 }, s0);
    if (t.id === 'face') return plate({}, s0);
    if (t.id === 'careful') return plate({ bb: .07, hr: .4, d2: .6, hit: -.03 }, s0);
    if (t.id === 'infield') { S.infield = true; await plate({ hit: .04 }, s0); S.infield = false; return; }
    if (t.id === 'ph') {
      const ph = t.ph; ph.used = true; const old = b.c; b.c = ph;
      say(`🔁 대타! ${PZ.esc(old.n)} 대신 <b>${PZ.esc(ph.n)}</b>`); drawField(); drawMatch(); PZ.sfx.ok(); await PZ.sleep(S.fast ? 200 : 700);
      return plate({}, s0);
    }
    if (t.id === 'relief') {
      S.us.pit = t.relief; S.us.bf = 0; S.us.relief = false;
      say(`🔄 투수 교체! <b>${PZ.esc(t.relief.n)}</b> 등판`); drawField(); drawMatch(); PZ.sfx.ok(); await PZ.sleep(S.fast ? 200 : 700);
      return plate({}, s0);
    }
    if (t.id === 'ibb') {
      say(`🚶 고의4구 · ${S.club.ko.replace(' 클럽', '')} ${bat().i % 9 + 1}번 1루로`); advance('BB', nowBatter().c); bat().i++; drawRunners(); drawMatch(); await PZ.sleep(S.fast ? 200 : 800);
      return plate({}, s0);
    }
    if (t.id === 'steal' || t.id === 'steal3') {
      const from = t.id === 'steal' ? 0 : 1, r = S.bases[from], ok = S.R() < t.p;
      await moveRunner(from + 1, from + 2, r);
      if (ok) { S.bases[from + 1] = r; S.bases[from] = null; say(`💨 도루 성공! ${PZ.esc(r.n)} ${from + 2}루까지`, 'good'); PZ.sfx.ok(); PZ.fx.dust(BS[from + 2][0], BS[from + 2][1]); }
      else { S.bases[from] = null; S.outs++; say(`💨 도루 실패… ${PZ.esc(r.n)} 아웃`, 'bad'); PZ.sfx.out(); }
      drawRunners(); drawBoard(); await PZ.sleep(S.fast ? 200 : 700);
      if (S.outs >= 3) return;
      return plate({}, s0);
    }
    if (t.id === 'squeeze' || t.id === 'bunt') {
      const ok = S.R() < t.p; bat().i++; S.bunt = true;
      if (t.id === 'squeeze') {
        if (ok) { const r3 = S.bases[2]; S.bases[2] = null; S.outs++; shiftRunners(1); score(1, r3); say(`🤏 스퀴즈 성공! ${PZ.esc(r3.n)} 홈인`, 'good'); }
        else { const r3 = S.bases[2]; S.bases[2] = S.bases[1]; S.bases[1] = S.bases[0]; S.bases[0] = b.c; S.outs++; say(`🤏 스퀴즈 실패… ${PZ.esc(r3.n)} 홈에서 아웃`, 'bad'); PZ.sfx.out(); }
      } else {
        if (ok) { S.outs++; shiftRunners(1); say('🤏 보내기 번트 성공! 주자 한 칸씩', 'good'); PZ.sfx.ok(); }
        else { const lead = S.bases[2] ? 2 : S.bases[1] ? 1 : 0; S.bases[lead] = null; shiftRunners(1); S.bases[0] = b.c; S.outs++; say('🤏 번트 실패… 앞 주자 아웃', 'bad'); PZ.sfx.out(); }
      }
      S.bunt = false; drawRunners(); drawBoard(); drawMatch(); await PZ.sleep(S.fast ? 200 : 800);
    }
  }
  function baseText() { const on = [1, 2, 3].filter(i => S.bases[i - 1]); return on.length === 3 ? '만루' : on.length ? on.join(' · ') + '루' : '주자 없음'; }
  // 주자 모두 n칸 (홈에 닿으면 점수)
  function shiftRunners(n) { for (let i = 2; i >= 0; i--) { const r = S.bases[i]; if (!r) continue; S.bases[i] = null; if (i + n >= 3) score(1, r); else S.bases[i + n] = r; } }
  function score(n, who) {
    const k = half(); S.runs[k] += n; S.line[k][S.inn - 1] = (S.line[k][S.inn - 1] || 0) + n;
    PZ.pop(180, 400, `+${n}점`, k ? '#ff8a8a' : '#ffd23f'); if (!k) { PZ.sfx.coin(); PZ.fx.sparks(180, 430, 14); } else PZ.sfx.bad();
    void who; drawBoard();
  }
  // 안타 · 볼넷 때 주자 진루 (발 빠르면 한 칸 더)
  function advance(ev, bc) {
    const B = S.bases, R = S.R;
    if (ev === 'BB') { if (B[0]) { if (B[1]) { if (B[2]) score(1, B[2]); B[2] = B[1]; } B[1] = B[0]; } B[0] = bc; return; }
    if (ev === 'HR') { const n = B.filter(Boolean).length + 1; S.bases = [null, null, null]; score(n); return; }
    if (ev === '3B') { const n = B.filter(Boolean).length; S.bases = [null, null, bc]; if (n) score(n); return; }
    if (ev === '2B') { let n = 0; if (B[2]) n++; if (B[1]) n++; let r1 = null; if (B[0]) { if (R() < .4 + .1 * (B[0].spd - 3)) n++; else r1 = B[0]; } S.bases = [null, bc, r1]; if (n) score(n); return; }
    // 1B
    let n = 0; if (B[2]) n++; let r3 = null, r2 = null;
    if (B[1]) { if (R() < .5 + .1 * (B[1].spd - 3)) n++; else r3 = B[1]; }
    if (B[0]) { if (!r3 && R() < .2 + .07 * (B[0].spd - 3)) r3 = B[0]; else r2 = B[0]; }
    S.bases = [bc, r2, r3]; if (n) score(n);
  }
  const EVT = { K: '삼진', BB: '볼넷', '1B': '안타!', '2B': '2루타!', '3B': '3루타!!', HR: '홈런!!!', GO: '땅볼 아웃', FO: '뜬공 아웃' };
  async function plate(m, s0) {
    const t = bat(), ft = fieldT(), b = nowBatter(), ep = effPit(ft);
    drawField(); drawMatch();
    await PZ.sleep(S.fast ? 40 : 380); if (S !== s0) return;
    const P = probs(b.c, ep, ft.def, m), ev = roll(P);
    ft.bf++; t.i++;
    const who = S.top ? `${S.club.ko.replace(' 클럽', '')} ${(t.i - 1) % 9 + 1}번` : `${(t.i - 1) % 9 + 1}번 ${PZ.esc(b.c.n)}`;
    const r0 = S.runs[half()];
    await ballFx(ev);
    if (S !== s0) return;
    if (ev === 'K') { S.outs++; PZ.sfx.strike(); }
    else if (ev === 'GO') {
      S.outs++; PZ.sfx.out();
      // 1루 주자 있고 2아웃 전이면 병살 가능
      if (S.bases[0] && S.outs < 3 && S.R() < .28 - .04 * (S.bases[0].spd - 3)) { S.outs++; S.bases[0] = null; say(`${who} · <b>병살타</b>…`, S.top ? 'good' : 'bad'); }
      else if (S.outs < 3 && S.bases[2] && S.infield) {
        // 전진 수비: 3루 주자를 홈에서 잡고 타자는 1루로 (아웃은 하나)
        const B = S.bases; S.bases = [b.c, B[0], B[1]]; say('🧤 전진 수비! 3루 주자 홈에서 아웃', 'good');
      } else if (S.outs < 3) {
        if (S.bases[2] && S.R() < .55) { const r = S.bases[2]; S.bases[2] = null; score(1, r); }
        if (S.bases[1] && !S.bases[2]) { S.bases[2] = S.bases[1]; S.bases[1] = null; }
        if (S.bases[0] && !S.bases[1]) { S.bases[1] = S.bases[0]; S.bases[0] = null; }
      }
    } else if (ev === 'FO') {
      S.outs++; PZ.sfx.out();
      if (S.outs < 3 && S.bases[2] && S.R() < .45 + .08 * (S.bases[2].spd - 3)) { const r = S.bases[2]; S.bases[2] = null; score(1, r); say('희생 뜬공 · 3루 주자 홈인'); }
    } else {
      advance(ev, b.c); if (ev !== 'BB') S.hits[half()]++;
      if (ev === 'HR') { PZ.burst(180, 260, 180); PZ.vib(40); if (!S.top) { PZ.fx.confetti(60); PZ.cheer(.4); } }
      else if (ev !== 'BB') PZ.sfx.ok(); else PZ.sfx.ball();
    }
    const got = S.runs[half()] - r0;
    const good = (ev === 'K' || ev === 'GO' || ev === 'FO') ? S.top : !S.top;
    say(`${who} · <b>${EVT[ev]}</b>${got ? ` ${got}점` : ''}`, good ? 'good' : 'bad');
    drawRunners(); drawBoard(); drawMatch();
    prog();
  }
  async function ballFx(ev) {
    if (S.fast) return;
    const bl = $('#ball'); if (!bl) return;
    const to = { K: [180, 440], BB: [205, 440], GO: [130 + S.R() * 100, 250], FO: [80 + S.R() * 200, 120], '1B': [100 + S.R() * 160, 170], '2B': [S.R() < .5 ? 40 : 320, 120], '3B': [S.R() < .5 ? 20 : 340, 90], HR: [100 + S.R() * 160, -30] }[ev];
    bl.style.transition = 'none'; bl.style.left = '180px'; bl.style.top = '335px'; bl.style.opacity = 1; bl.style.transform = 'scale(.7)'; void bl.offsetWidth;
    bl.style.transition = 'left .22s linear, top .22s linear, transform .22s'; bl.style.left = '180px'; bl.style.top = '425px'; bl.style.transform = 'scale(1)';
    await PZ.sleep(230); if (ev === 'K' || ev === 'BB') { bl.style.opacity = 0; return; }
    PZ.sfx.thud();
    bl.style.transition = `left .45s ease-out, top .45s ease-out, transform .45s`; bl.style.left = to[0] + 'px'; bl.style.top = to[1] + 'px'; bl.style.transform = ev === 'FO' || ev === 'HR' ? 'scale(1.6)' : 'scale(.9)';
    await PZ.sleep(460); bl.style.opacity = 0;
  }
  async function moveRunner(fromB, toB, r) {
    if (S.fast) return;
    const el = [...$$('#runs .run')].find(e => +e.style.left.replace('px', '') === BS[fromB][0] && +e.style.top.replace('px', '') === BS[fromB][1]);
    if (!el) return; el.style.transition = 'left .5s linear, top .5s linear'; el.style.left = BS[toB][0] + 'px'; el.style.top = BS[toB][1] + 'px'; await PZ.sleep(520); void r;
  }
  async function sideChange(s0) {
    judgeWatch();
    const k = half(); if (S.line[k][S.inn - 1] == null) S.line[k][S.inn - 1] = 0;
    S.outs = 0; S.bases = [null, null, null];
    // 9회초가 끝났는데 우리가 앞서면 끝 · 9회말 이후 끝
    if (S.top && S.inn >= 9 && S.runs[0] > S.runs[1]) { await endGame(true); return; }
    if (!S.top && S.inn >= 9) { if (S.runs[0] !== S.runs[1] || S.inn >= 10) { await endGame(S.runs[0] > S.runs[1]); return; } }
    if (S.top) S.top = false; else { S.top = true; S.inn++; }
    drawBoard(); drawField(); drawMatch();
    if (!S.fast) { PZ.banner(`${S.inn}회${S.top ? '초' : '말'}`, S.top ? `${S.club.ko} 공격 · 우리 수비` : '우리 공격!', 900); await PZ.sleep(1000); }
    if (S !== s0) return;
  }
  PZ.on('fast', b => { if (!S) return; S.fast = !S.fast; b.classList.toggle('on', S.fast); b.textContent = S.fast ? '▶ 보통 빠르기' : '⏩ 빠르게'; });

  // ---------- 경기 끝 ----------
  async function endGame(win) {
    if (S.over) return; S.over = true; judgeWatch(); PZ.awake(false); drawBoard();
    const diff = S.runs[0] - S.runs[1], draw = diff === 0;
    win = diff > 0;
    const pts = (win ? 500 : 0) + S.runs[0] * 30 + Math.max(0, diff) * 20 + S.decOk * 100, s0 = S;
    await PZ.sleep(600); if (S !== s0) return;   // [D49] 그 사이 「구단으로」 나가면 S 가 비어 오류 · 나간 경기가 시즌에 기록되던 것
    if (S.mode === 'race') { PZ.race.finish(-(diff * 1000 + S.runs[0] * 10 + S.decOk), `${S.runs[0]}:${S.runs[1]} ${win ? '승' : draw ? '무' : '패'} · 작전${S.decOk}`); return; }
    if (S.tut) PZ.set('tutG', 1);
    const s = seasonState(); s.g++; if (win) s.w++; else if (!draw) s.l++;
    let fin = '';
    if (s.g >= SEASON_N) { fin = `<p class="sf">🏁 시즌 ${s.no} 끝! <b>${s.w}승 ${s.l}패</b>${s.w >= 6 ? ' · 🏆 우승!' : s.w >= 4 ? ' · 좋은 시즌!' : ''}<br>다음 시즌은 상대가 조금 더 세져요.</p>`; PZ.set('lastSeason', { no: s.no, w: s.w, l: s.l }); Object.assign(s, { no: s.no + 1, g: 0, w: 0, l: 0, seed: (Math.random() * 1e9) >>> 0 }); }
    PZ.set('season', s);
    const nb = PZ.best(pts);
    if (win) { PZ.sfx.win(); PZ.fx.confetti(); PZ.cheer(.45); } else PZ.sfx.lose();
    const gift = giftLeft() > 0;
    PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/${win ? 'bk-win' : draw ? 'bk-cheer' : 'bk-sad'}.webp)"></div>
      <h2>${win ? '🏆 이겼어요!' : draw ? '비겼어요!' : '아쉽게 졌어요'}</h2>
      <div class="big">${S.runs[0]} : ${S.runs[1]}</div>
      <p>작전 성공 <b style="color:var(--gold)">${S.decOk}/${S.dec}</b> · 안타 ${S.hits[0]}개 · <b style="color:var(--gold)">${PZ.fmt(pts)}점</b>${nb ? ' · 🎉 최고 기록!' : ''}</p>${fin}
      <div class="row">${gift ? `<button class="pz-btn gold" data-a="gift">🎁 카드 선물 받기</button>` : `<button class="pz-btn ghost" data-a="home">처음 화면</button><button class="pz-btn hot" data-a="toClub">구단으로</button>`}</div>
      ${gift ? '' : '<p style="font-size:13px;color:var(--sub)">오늘 카드 선물은 다 받았어요. 내일 또 3번!</p>'}`);
    PZ.rank.submit(pts);
    S.win = win;
  }
  // 카드 선물: 3장 중 1장 (이기면 더 좋은 카드가 잘 나와요)
  PZ.on('gift', () => {
    if (!S) return; useGift();
    const R = PZ.mkRnd((Math.random() * 1e9) >>> 0), list = roster(), used = new Set(list.map(c => c.n));
    const rr = () => { const x = R() + (S.win ? .25 : 0); return x > 1.12 ? 4 : x > .9 ? 3 : x > .5 ? 2 : 1; };
    const need = POS.filter(p => list.filter(c => c.pos === p).length < 2);
    const three = [0, 1, 2].map(i => mkCard(R, rr(), i === 0 && need.length ? need[Math.floor(R() * need.length)] : null, used));
    S.gift = three;
    PZ.modal(`<h2>🎁 카드 한 장 고르기</h2><p>마음에 드는 선수를 톡!</p><div class="g3">${three.map((c, i) => `<button class="gp" data-gi="${i}">${cardHtml(c, { stats: 1 })}<span>${PN[c.pos]} · ${RAR[c.r].t}</span></button>`).join('')}</div>
      <p style="font-size:13px;color:var(--sub)">내 카드 ${list.length}장 / 최대 ${ROSTER_MAX}장</p>`, 'giftc');
    $$('.giftc .gp').forEach(b => b.addEventListener('click', () => takeGift(S.gift[+b.dataset.gi])));
  });
  function takeGift(c) {
    const list = roster(); PZ.sfx.win(); PZ.fx.sparks(180, 320, 30);
    const done = () => { PZ.set('roster', list); PZ.modal(`<div class="g1">${cardHtml(c, { stats: 1 })}</div><h2>${PZ.esc(c.n)} 입단!</h2><p>${PN[c.pos]} · ${RAR[c.r].t} 카드가 우리 구단에 왔어요.</p><div class="row"><button class="pz-btn ghost" data-a="home">처음 화면</button><button class="pz-btn hot" data-a="toClub">구단으로</button></div>`); };
    if (list.length < ROSTER_MAX) { list.push(c); done(); return; }
    PZ.close(); L = { list, lu: lineup(list) };
    sheet('*', id => { if (!id) { PZ.ACT.toClub(); return; } const i = list.findIndex(x => x.id === id); const lu = lineup(list); const p = POS.find(q => lu[q] === id); list.splice(i, 1, c); if (p) { lu[p] = c.id; PZ.set('lineup', lu); } done(); });
  }
  PZ.on('toClub', () => { PZ.close(); S = null; buildClub(); });

  // ---------- 🤝 친구랑 대결 ----------
  function prog(force) { if (!S || S.mode !== 'race') return; const p = Math.min(.99, ((S.inn - 1) * 2 + (S.top ? 0 : 1)) / 18); PZ.race.prog(p, `${S.inn}회 ${S.runs[0]}:${S.runs[1]}`, { d: S.runs[0] - S.runs[1] }, force); }
  function netOpen(code) {
    PZ.net.open({ title: '꼬마 구단주 대결', min: 2, max: 6,
      rules: '모두 <b>같은 선수단 · 같은 상대</b>로 9이닝! 찬스 · 위기 때 고르는 <b>작전</b>만 달라요. <b>점수 차가 큰 사람</b>이 1등.',
      setup: () => ({ seed: (Math.random() * 4294967295) >>> 0 }),
      onStart: ses => { startGame('race', ses.setup.seed); },
      onLobby: () => { S = null; clearLayers(); },
      onExit: () => { S = null; home(); } }, code);
  }

  // ---------- 첫 연습 ----------
  const W = {}; const emit = (k, v) => { const f = W[k]; if (f) { delete W[k]; f(v); } }; const waitFor = k => new Promise(r => { W[k] = r; });
  async function tutorial() {
    buildClub();
    await PZ.coach('오늘부터 내가 <b>구단주 겸 감독</b>! 선수 카드 9장이 자리마다 서 있어요.', { el: $('#slots'), y: 470, pad: 2 });
    PZ.coach('카드를 <b>톡</b> 누르면 다른 선수로 바꿀 수 있어요. <b>중견수</b> 카드를 눌러 볼까요?', { el: $(`.slot[data-pos="cf"]`), y: 470, next: null });
    const t0 = setInterval(() => { if ($('.sheet.on')) { PZ.coachOff(); clearInterval(t0); } }, 150);
    await waitFor('slot'); clearInterval(t0);
    await PZ.coach('잘했어요! <b>초록 글자</b>는 딱 맞는 자리, 빨간 글자는 낯선 자리라 수비가 약해져요. 모르겠으면 <b>✨ 자동 배치</b>!', { el: $('.cbar'), y: 400 });
    await PZ.coach('경기는 저절로 흘러가요. <b>찬스 · 위기</b> 때만 감독이 작전을 골라요. 이기면 <b>새 선수 카드</b>를 선물로 받아요!', { el: $('.play'), y: 400, next: '경기 시작! ▶' });
    PZ.coachOff(); PZ.set('tut', 1); startGame('solo');
  }

  // ---------- 처음 화면 · 멈춤 ----------
  const HOW = ['선수 카드를 <b>톡</b> 눌러 9자리 라인업을 짜요. <b>초록 글자</b> = 딱 맞는 자리.', '<b>⚾ 경기 시작</b>을 누르면 9이닝이 저절로 흘러가요.', '<b>찬스 · 위기</b>가 오면 작전 카드 3장 중 하나! 강공 · 스퀴즈 · 도루 · 대타 · 고의4구 · 투수 교체', '작전 뒤 그 이닝에 점수를 내면(막으면) <b>작전 성공</b>. 이기면 <b>카드 선물</b>(하루 3번)', '시즌은 8경기 · 이기기 + 점수 + 작전 성공이 팀 순위 점수예요. 🤝 친구랑은 같은 선수단으로 대결!'];
  function clearLayers() { ['#club', '#game', '.sheet'].forEach(s => { const e = $(s); if (e) e.remove(); }); PZ.coachOff(); }
  function home() {
    clearLayers(); S = null; L = null; PZ.close(); PZ.awake(false); PZ.race.bar();
    const b = PZ.get('best', 0), s = seasonState();
    PZ.title({ key: 'assets/key.webp', en: 'LITTLE OWNER', ko: '꼬마 구단주',
      desc: '선수 카드로 라인업을 짜고<br><b>찬스 · 위기</b> 때 작전을 골라 이겨요!', best: `시즌 ${s.no} · <b>${s.w}승 ${s.l}패</b>${b ? ` · 최고 <b>${PZ.fmt(b)}</b>점` : ''}`,
      onSolo: () => PZ.get('tut', 0) ? buildClub() : tutorial(), onVs: () => netOpen(''), onHow: () => PZ.how(HOW, () => { PZ.hideTitle(); tutorial(); }) });
    const m = $('.pz-title .main'); if (m) m.textContent = '⚾ 내 구단으로';
  }
  PZ.on('home', home);
  PZ.on('pause', () => {
    if (!S) return; const net = PZ.net.on();
    if (!net && !S.over && !S.pauseAt) S.pauseAt = PZ.now();
    PZ.modal(`<h2>잠깐 멈춤</h2><p>${net ? '대결 중이에요. 나가면 대결이 끝나요.' : '경기도 같이 멈췄어요. 나가면 이 경기는 기록되지 않아요.'}</p><div class="row"><button class="pz-btn ghost" data-a="${net ? 'netLeave' : 'quitGame'}">${net ? '대결 나가기' : '구단으로'}</button><button class="pz-btn hot" data-a="resume">계속하기</button></div>`);
  });
  PZ.on('quitGame', () => { PZ.close(); S = null; buildClub(); });
  PZ.on('resume', () => { PZ.close(); if (S) S.pauseAt = 0; });
  function onBack() {
    if ($('.sheet.on')) { $('.sheet [data-x]').click(); return true; }
    if (PZ.isOpen()) { if (S && S.pauseAt) PZ.ACT.resume(); else PZ.close(); return true; }
    if (S && !S.over) { PZ.ACT.pause(); return true; }
    if (!PZ.titleOn) { home(); return true; }
    return false;
  }

  // ---------- 시작 ----------
  const room = window.DYNet && DYNet.roomFromUrl();
  if (PZ.demo) {
    PZ.hideTitle(); PZ.set('tut', 1); PZ.set('tutG', 1);
    if (PZ.demo === '1') buildClub();
    else {
      buildClub(); startGame('solo'); S.fast = true;
      if (PZ.demo === '2') { Object.assign(S, { inn: 7, top: false, outs: 1, runs: [2, 3], hits: [6, 7], line: [[0, 0, 1, 0, 1, 0], [0, 1, 0, 2, 0, 0, 0]] }); S.bases = [null, S.us.ord[3].c, S.us.ord[4].c]; S.us.i = 5; S.feed = []; say('7회말 · 3번 ' + PZ.esc(S.us.ord[2].c.n) + ' · <b>삼진</b>', 'bad'); say('4번 ' + PZ.esc(S.us.ord[3].c.n) + ' · <b>볼넷</b>', 'good'); say('5번 ' + PZ.esc(S.us.ord[4].c.n) + ' · <b>2루타!</b>', 'good'); S.fast = false; S.over = true; drawBoard(); drawField(); drawMatch(); setTimeout(() => { S.over = false; S.dec = 1; S.decOk = 1; decide('chance', S); }, 1500); }
      if (PZ.demo === '3') { setTimeout(() => { S.over = false; Object.assign(S, { inn: 9, runs: [5, 3], hits: [9, 6], decOk: 2, dec: 3, line: [[0, 0, 1, 0, 2, 0, 1, 1, null], [0, 1, 0, 2, 0, 0, 0, 0, 0]] }); S.over = false; endGame(true).then(() => setTimeout(() => PZ.ACT.gift(), 900)); }, 1500); S.over = true; }
    }
  } else { home(); if (room) setTimeout(() => netOpen(room), 300); }
  window.__ow = { get S() { return S; }, get L() { return L; }, probs, roster, lineup, order, power, autoLineup, mkCard, oppTeam, tactics, starter };
})();
