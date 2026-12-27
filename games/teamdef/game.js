// [D42-02] 내 자리 지키기 (games/teamdef/game.js) — 팀 협동 미션: 가족이 각자 폰으로 수비 위치 하나씩
//   방장이 「가족이랑 함께」로 방(4자리 번호 · QR)을 만들면 2~5명이 각자 폰으로 들어와 유격수 · 2루수 · 1루수 · 3루수 · 투수를 맡아요.
//   빈 자리는 🤖 로봇 수비수가 채워서 혼자서도(「혼자 연습」) 할 수 있어요. 점수는 모두 함께 받는 팀 점수.
//   한 타자: 투수가 던지기 → 타구가 한 수비수에게 → 그 사람이 타이밍 맞춰 「잡기」 → 땅볼이면 주자가 가는 베이스를 골라 던지기
//     → 그 베이스를 맡은 사람이 「받기」 → 주자보다 빠르면 아웃 (2루 · 3루 · 홈에서 잡으면 1루로 더블 플레이 기회)
//   3이닝(이닝마다 아웃 3개) 동안 실점을 막아요. 한 이닝에 4점을 주면 그 이닝은 끝.
//   연결: ../net.js (폰끼리 직접, 우리 서버 호출 0번). 방장 폰이 심판(경기 진행 · 판정)이고, 각자 폰은 자기 타이밍만 재서 알려 줌
//     → 인터넷이 조금 느려도 「잡기 · 받기」 타이밍은 내 폰 화면 기준이라 공정해요.
(function () {
  'use strict';
  const INN = 3, MERCY = 4;
  const ORDER = ['SS', '2B', '1B', '3B', 'P'];   // 들어온 순서대로 맡는 자리 (바쁜 자리부터)
  const POS = {
    SS: { ko: '유격수', s: '유', x: 140, y: 268 }, '2B': { ko: '2루수', s: '2', x: 222, y: 268 }, '1B': { ko: '1루수', s: '1', x: 252, y: 320 },
    '3B': { ko: '3루수', s: '3', x: 108, y: 320 }, P: { ko: '투수', s: '투', x: 180, y: 346 }, C: { ko: '포수', s: '포', x: 180, y: 452 }
  };
  const BASE = { 1: { x: 266, y: 337, ko: '1루' }, 2: { x: 180, y: 278, ko: '2루' }, 3: { x: 93, y: 337, ko: '3루' }, 4: { x: 180, y: 435, ko: '홈' } };
  const HOME = { x: 180, y: 432 };
  const COL = ['#ffb020', '#2f7bff', '#ff5aa5', '#29c46a', '#a77bff'];
  const KIND = { g: { ko: '땅볼', o: '을', T: 1300 }, f: { ko: '뜬공', o: '을', T: 1700 }, l: { ko: '직선타', o: '를', T: 850 }, b: { ko: '번트', o: '를', T: 950 } };
  const RUN = { 1: 4600, 2: 4400, 3: 4400, 4: 4600 };   // 공을 친 뒤 주자가 그 베이스에 닿는 시간 (아이들 기준으로 넉넉히)
  const WIN = { great: 140, ok: 360 };                     // 잡기 · 받기 판정 (ms)
  let G = null;   // 모두가 보는 경기 모습
  let H = null;   // 방장만: 진행 · 판정
  const DBG = [];  // 시험용: 송구 판정 기록 (window.__td.dbg)

  PZ.boot({ id: 'teamdef', unit: '점', bg: { night: '../homerun/assets/diamond_t.webp' }, onBack });
  const ST = PZ.stage, $ = s => ST.querySelector(s);
  const ses = () => PZ.net.ses;

  // ---------- 화면 틀 ----------
  function build() {
    const L = document.createElement('div'); L.className = 'pz-layer'; L.id = 'game';
    L.innerHTML = `<div class="f-bg"></div><svg class="f-svg" width="360" height="640" id="fSvg"></svg>
      <div class="f-run" data-b="1"></div><div class="f-run" data-b="2"></div><div class="f-run" data-b="3"></div><div class="f-run bat" id="fBat"></div>
      ${Object.keys(POS).map(k => `<div class="f-pos" data-p="${k}" style="left:${POS[k].x}px;top:${POS[k].y}px"><i>${POS[k].s}</i><small></small></div>`).join('')}
      <div class="f-shadow" id="fSh"></div><div class="f-ball" id="fBall"></div>
      <div class="pz-top"><button class="pz-ib" data-a="pause" aria-label="멈춤">‖</button><div class="tt"><small>ALL-FIELD DEFENSE</small><b id="tTitle">내 자리 지키기</b></div>
        <div class="pz-chip"><small>이닝</small><b id="tInn">1회</b></div><div class="pz-chip"><small>아웃</small><b id="tOut">○○○</b></div></div>
      <div class="t-team" id="tTeam"></div>
      <div class="t-score">실점 <b id="tRun">0</b> · 팀 점수 <b id="tScore">0</b></div>
      <div class="t-alert" id="tAlert"></div>
      <div class="t-act" id="tAct"></div>`;
    ST.insertBefore(L, $('.pz-fx'));
    $('#tAct').addEventListener('pointerdown', e => { const b = e.target.closest('[data-t]'); if (!b || b.disabled) return; e.preventDefault(); tap(b.dataset.t, b); });
  }
  const me = () => G && G.me;
  const myPos = () => G ? Object.keys(G.assign).find(k => G.assign[k] === G.me) || '' : '';
  const nameOf = pos => { const id = G.assign[pos]; if (!id) return '로봇'; return id === G.me ? '나' : (G.names[id] || '친구'); };
  const who = pos => `${POS[pos].ko}(${nameOf(pos)})`;

  // ---------- 그리기 ----------
  function render() {
    if (!G || !$('#game')) return;
    $('#tInn').textContent = Math.min(G.inn, INN) + '회';
    $('#tOut').textContent = '●'.repeat(G.outs) + '○'.repeat(Math.max(0, 3 - G.outs));
    $('#tRun').textContent = G.runs;
    $('#tScore').textContent = PZ.fmt(G.score);
    for (const b of [1, 2, 3]) { const el = $(`.f-run[data-b="${b}"]`); el.classList.toggle('on', !!G.bases[b - 1]); el.style.left = BASE[b].x + 'px'; el.style.top = BASE[b].y + 'px'; }
    const mp = myPos();
    for (const k in POS) {
      const el = $(`.f-pos[data-p="${k}"]`), id = G.assign[k], i = id ? G.order.indexOf(id) : -1;
      el.classList.toggle('bot', !id); el.classList.toggle('me', k === mp);
      el.style.setProperty('--c', i >= 0 ? COL[i % COL.length] : '#6b7390');
      el.querySelector('i').textContent = id ? POS[k].s : '🤖';
      el.querySelector('small').textContent = k === 'C' ? '' : nameOf(k);
    }
    $('#tTeam').innerHTML = ORDER.map(k => { const id = G.assign[k], i = id ? G.order.indexOf(id) : -1; return `<span class="${k === mp ? 'me' : ''}"><i style="background:${i >= 0 ? COL[i % COL.length] : '#6b7390'}"></i>${id ? PZ.esc(nameOf(k)) : '🤖'} ${POS[k].ko}</span>`; }).join('');
  }
  const act = html => { $('#tAct').innerHTML = html; };
  const wait = t => act(`<div class="t-wait">${t}</div>`);
  let alertT = 0;
  function alert(t, ms = 1400, cls = '') { const el = $('#tAlert'); el.innerHTML = t; el.className = 't-alert on ' + cls; clearTimeout(alertT); alertT = setTimeout(() => { el.className = 't-alert'; }, ms); }
  function lines(list) {   // 주자가 달려가는 길 (점선)
    $('#fSvg').innerHTML = (list || []).map(b => { const a = b === 1 ? HOME : BASE[b - 1], z = BASE[b]; return `<line x1="${a.x}" y1="${a.y}" x2="${z.x}" y2="${z.y}" class="go"/><circle cx="${z.x}" cy="${z.y}" r="13" class="go"/>`; }).join('');
  }

  // ---------- 공 움직임 (내 폰 화면 기준) ----------
  let anim = null;
  function fly(from, to, T, arc, then) {
    const ball = $('#fBall'), sh = $('#fSh'), t0 = PZ.now(); anim = { t0 };
    const a0 = anim;
    ball.classList.add('on'); sh.classList.add('on');
    (function f() {
      if (anim !== a0 || !$('#game')) return;
      const k = Math.min(1.25, (PZ.now() - t0) / T), kk = Math.min(1, k);
      const x = from.x + (to.x - from.x) * kk, y = from.y + (to.y - from.y) * kk, h = arc * Math.sin(Math.PI * kk);
      ball.style.transform = `translate(${x - 9}px,${y - 9 - h}px) scale(${1 + h / 90})`; sh.style.transform = `translate(${x - 8}px,${y - 3}px)`;
      if (k < 1.25) requestAnimationFrame(f); else if (then) then();
    })();
  }
  const ballOff = () => { anim = null; $('#fBall').classList.remove('on'); $('#fSh').classList.remove('on'); };

  // ---------- 타이밍 고리 ----------
  //   T ms 뒤에 공이 도착 → 그때 맞춰 누르기. 결과는 cb(q) (0 놓침 · 1 잡음 · 2 나이스)
  let ring = null;
  function timing(label, icon, T, cb, hot) {
    const t0 = PZ.now(), r = { t0, T, cb, done: false };
    ring = r;
    act(`<button class="t-big ${hot || ''}" data-t="ring"><span class="t-ring"><u id="tRing"></u><b>${icon}</b></span><em>${label}</em></button>`);
    (function f() {
      if (ring !== r || r.done) return;
      const e = PZ.now() - t0, k = Math.max(0, 1 - e / T), el = $('#tRing');
      if (el) { el.style.transform = `scale(${1 + k * 1.6})`; el.style.opacity = e > T + WIN.ok ? .2 : 1; el.classList.toggle('ok', Math.abs(e - T) < WIN.ok); }
      if (e > T + WIN.ok + 80) return judge(0);
      requestAnimationFrame(f);
    })();
    function judge(q) { if (r.done) return; r.done = true; ring = null; cb(q); }
    r.judge = judge;
  }
  function tap(t, b) {
    if (t === 'ring' && ring && !ring.done) {
      const d = PZ.now() - ring.t0 - ring.T, ad = Math.abs(d), q = ad <= WIN.great ? 2 : ad <= WIN.ok ? 1 : 0;
      if (!q) PZ.toast(d < 0 ? '너무 빨라요!' : '조금 늦었어요!', 900, true);
      PZ.vib(q ? 25 : 60); ring.judge(q); return;
    }
    PZ.sfx.tap();
    if (t === 'pitch') { act(''); toHost('pi', { n: G.n }); }
    else if (t.startsWith('b')) { act(''); lines(null); toHost('tb', { n: G.n, base: +t.slice(1) }); }
    else if (t === 'dp') { act(''); toHost('dt', { n: G.n }); }
  }

  // ---------- 주고받기 ----------
  //   방장 → 모두: st(경기 모습) · pr(투구 차례) · pt(투구) · hb(타구) · ch(던질 곳 고르기) · th(송구) · dp(더블 플레이 기회) · rs(결과) · end
  //   각자 → 방장: pi(던지기) · ca(잡기 결과) · tb(던질 베이스) · rc(받기 결과) · dt(더블 플레이 던지기)
  const TO_ALL = ['st', 'pr', 'pt', 'hb', 'ch', 'th', 'dp', 'rs', 'end'], TO_HOST = ['pi', 'ca', 'tb', 'rc', 'dt'];
  function bcast(k, d) { const s = ses(); if (s) s.send(k, d); recv(k, d); }
  function toHost(k, d) { if (G.host) hostRecv(k, d, G.me); else { const s = ses(); if (s) s.send(k, d); } }
  function wire(s) {
    TO_ALL.forEach(k => s.on(k, (d, id) => { if (!G || G.host || id !== G.hostId) return; recv(k, d); }));
    TO_HOST.forEach(k => s.on(k, (d, id) => { if (G && G.host) hostRecv(k, d, id); }));
    s.on('left', id => {
      if (!G) return;
      if (G.host) { for (const k in G.assign) if (G.assign[k] === id) { G.assign[k] = null; PZ.toast(`${G.names[id] || '친구'}가 나가서 🤖 로봇이 맡아요`, 1600); } syncSt(); hostKick(); }
      else if (id === G.hostId && !G.over) { G.over = true; PZ.modal(`<h2>방장이 나갔어요</h2><p>경기를 이어 갈 수 없어요.</p><div class="row"><button class="pz-btn hot" data-a="netLeave">나가기</button></div>`); }
    });
  }

  // ---------- 받은 것 보여 주기 (모두 · 방장 포함) ----------
  function recv(k, d) {
    if (!G) return;
    if (k === 'st') { Object.assign(G, d); render(); return; }
    if (d.n != null) G.n = d.n;
    const mp = myPos();
    if (k === 'pr') {
      ballOff(); lines(null); $('#fBat').classList.add('on');
      if (d.who === G.me) { act(`<button class="t-big hot" data-t="pitch"><span class="t-ring"><b>⚾</b></span><em>던지기!</em></button>`); alert('⚾ 내가 던질 차례!', 1400, 'me'); }
      else wait(d.who ? `${who('P')}가 던질 차례예요` : '🤖 투수가 던져요…');
    } else if (k === 'pt') {
      wait('타자가 쳐요!'); fly(POS.P, HOME, 520, 8, null); PZ.sfx.swish();
    } else if (k === 'hb') {
      const to = POS[d.to], K = KIND[d.kind]; PZ.sfx.thud(); PZ.tone(220, .08, 'square', .05);
      fly(HOME, to, d.T, d.kind === 'f' ? 120 : d.kind === 'l' ? 14 : d.kind === 'b' ? 6 : 22, null);
      if (d.to === mp) {
        alert(`⚡ 내 쪽으로 ${K.ko}!`, 1400, 'me'); PZ.vib(40);
        timing('꾹! 잡기', '🧤', d.T, q => { if (q) { PZ.sfx.ok(); wait('잡았다!'); } else { PZ.sfx.bad(); wait('앗, 놓쳤어요…'); } toHost('ca', { n: d.n, q }); }, 'hot');
      } else wait(`${who(d.to)}에게 ${K.ko}!`);
    } else if (k === 'ch') {
      lines(d.forced);
      if (d.who === G.me) {
        alert('달리는 주자가 가는 베이스로!', 1600, 'me');
        act(`<div class="t-q">어디로 던질까?</div><div class="t-bases">${[1, 2, 3, 4].map(b => { const rc = cover(b, d.from); return `<button class="t-base" data-t="b${b}"><b>${BASE[b].ko}</b><small>${rc === 'C' ? '🤖 포수' : PZ.esc(nameOf(rc))}</small></button>`; }).join('')}</div>`);
      } else wait(`${who(d.from)}가 던질 곳을 골라요`);
    } else if (k === 'th') {
      lines(null); const from = d.fb ? BASE[d.fb] : POS[d.from], to = BASE[d.base];
      fly(from, to, d.T, 16, null); PZ.sfx.swish();
      if (d.rcv === mp) {
        alert(`공이 와요! ${BASE[d.base].ko}에서 받기`, 1300, 'me');
        timing('받기!', '✋', d.T, q => { if (q) PZ.sfx.pick(); wait(q ? '받았다!' : '앗…'); toHost('rc', { n: d.n, q }); }, 'cy');
      } else wait(`${BASE[d.base].ko}로 송구!`);
    } else if (k === 'dp') {
      if (d.who === G.me) { alert('1루로 던지면 더블 플레이!', 1400, 'me'); act(`<button class="t-big gold" data-t="dp"><span class="t-ring"><b>⚡</b></span><em>1루로 던지기!</em></button>`); }
      else wait(`${who(d.at)} 더블 플레이 도전!`);
    } else if (k === 'rs') {
      if (ring) { ring.done = true; ring = null; }
      $('#fBat').classList.remove('on'); lines(null);
      PZ.banner(d.t, d.s || '', 1300);
      if (d.good) { PZ.sfx.coin(); if (d.big) { PZ.fx.confetti(60); PZ.cheer(.35); } } else PZ.sfx.bad();
      if (d.great) PZ.fx.sparks(180, 300, 20);
      wait(d.s || '');
    } else if (k === 'end') {
      over(d);
    }
  }
  function cover(b, fielded) { return b === 1 ? (fielded === '1B' ? 'P' : '1B') : b === 2 ? (fielded === '2B' ? 'SS' : '2B') : b === 3 ? (fielded === '3B' ? 'SS' : '3B') : 'C'; }

  // ---------- 방장: 진행 · 판정 ----------
  function later(ms, f) { const h0 = H; const t = setTimeout(() => { if (H === h0 && G && !G.over) f(); }, ms); H.tm.push(t); }
  function syncSt() { const { inn, outs, runs, innRuns, bases, score, assign, names, order, hostId, stats } = G; bcast('st', { inn, outs, runs, innRuns, bases, score, assign, names, order, hostId, stats }); }
  const human = pos => !!G.assign[pos];
  const forcedOf = b => { const f = [1]; if (b[0]) { f.push(2); if (b[1]) { f.push(3); if (b[2]) f.push(4); } } return f; };
  function forced(b) { const nb = b.slice(); let runs = 0; if (b[0]) { if (b[1]) { if (b[2]) runs = 1; nb[2] = 1; } nb[1] = 1; } nb[0] = 1; return { b: nb, runs }; }
  function hostStart() {
    H = { rnd: PZ.mkRnd(G.seed), tm: [], n: 0, play: null };
    syncSt(); later(1600, next);
  }
  function hostKick() {   // 나간 사람 차례였으면 로봇이 이어서
    const p = H && H.play; if (!p) return;
    if (p.stage === 'pitch' && !human('P')) hPitch(p.n);
    if (p.stage === 'catch' && !human(p.to)) hCatch(p.n, 1);
    if (p.stage === 'choose' && !human(p.to)) hThrow(p.n, robotBase());
    if (p.stage === 'throw' && !human(p.rcv)) hRecv(p.n, 1);
    if (p.stage === 'dp' && !human(p.at)) hDP(p.n);
  }
  function next() {
    if (G.over) return;
    if (G.inn > INN) return hEnd();
    const n = ++H.n; H.play = { n, stage: 'pitch' }; G.n = n;
    bcast('pr', { n, who: G.assign.P || null });
    later(human('P') ? 8000 : 1300, () => hPitch(n));
  }
  function hPitch(n) {
    const p = H.play; if (!p || p.n !== n || p.stage !== 'pitch') return; p.stage = 'pitching';
    bcast('pt', { n });
    later(650, () => {
      const r = H.rnd();
      if (r < .1) return result({ t: '삼진 아웃!', s: '투수가 잡아냈어요', good: 1, outs: 1 });
      if (r < .16) { const f = forced(G.bases); return result({ t: '볼넷', s: '타자가 1루로 걸어가요', bases: f.b, runs: f.runs }); }
      hHit(n);
    });
  }
  function hHit(n) {
    const p = H.play, r = H.rnd;
    // 사람이 맡은 자리로 더 자주 (혼자 연습이면 내 자리로 아주 자주)
    const w = ORDER.map(k => human(k) ? (G.solo ? 5 : 3) : 1);
    let x = r() * w.reduce((a, b) => a + b, 0), to = ORDER[ORDER.length - 1]; for (let i = 0; i < ORDER.length; i++) { x -= w[i]; if (x < 0) { to = ORDER[i]; break; } }
    const kr = r(), kind = to === 'P' ? (kr < .5 ? 'b' : kr < .8 ? 'g' : 'l') : kr < .62 ? 'g' : kr < .86 ? 'f' : 'l';
    const T = Math.round(KIND[kind].T * (.92 + r() * .16));
    Object.assign(p, { stage: 'catch', to, kind, T, t0: PZ.now() });
    bcast('hb', { n, to, kind, T });
    if (human(to)) later(T + 2200, () => hCatch(n, 0));
    else later(T, () => hCatch(n, botQ(.82)));
  }
  const botQ = pr => H.rnd() < pr ? (H.rnd() < .3 ? 2 : 1) : 0;
  function robotBase() { const f = forcedOf(G.bases), lead = f[f.length - 1]; return H.rnd() < .5 ? lead : 1; }
  function hCatch(n, q) {
    const p = H.play; if (!p || p.n !== n || p.stage !== 'catch') return; p.stage = 'caught'; p.q = q;
    if (q === 2) { G.score += 50; G.stats.great++; }
    if (!q) {
      const b = G.bases, dbl = p.kind === 'f';
      const runs = dbl ? b[1] + b[2] : b[2], nb = dbl ? [0, 1, b[0]] : [1, b[0], b[1]];
      return result({ t: dbl ? '2루타…' : '안타…', s: `${who(p.to)}가 놓쳤어요`, bases: nb, runs });
    }
    if (p.kind === 'f' || p.kind === 'l') return result({ t: q === 2 ? '나이스 캐치!' : '아웃!', s: `${who(p.to)}가 ${KIND[p.kind].ko}${KIND[p.kind].o} 잡았어요`, good: 1, outs: 1, great: q === 2, big: q === 2 });
    const f = forcedOf(G.bases);
    if (human(p.to)) { p.stage = 'choose'; bcast('ch', { n, who: G.assign[p.to], from: p.to, forced: f }); later(4500, () => hThrow(n, 1, true)); }
    else { p.stage = 'choose'; bcast('ch', { n, who: null, from: p.to, forced: f }); later(450, () => hThrow(n, robotBase())); }
  }
  function hThrow(n, base, slow) {
    const p = H.play; if (!p || p.n !== n || p.stage !== 'choose') return; p.stage = 'throw';
    p.base = base; p.rcv = cover(base, p.to); p.slow = slow;
    const a = POS[p.to], z = BASE[base], T = Math.round(420 + Math.hypot(a.x - z.x, a.y - z.y) * 3);
    bcast('th', { n, from: p.to, base, T, rcv: p.rcv });
    if (human(p.rcv)) later(T + 2200, () => hRecv(n, 0)); else later(T, () => hRecv(n, H.rnd() < .95 ? 1 : 0));
  }
  function hRecv(n, q) {
    const p = H.play; if (!p || p.n !== n || p.stage !== 'throw') return; p.stage = 'done';
    const el = PZ.now() - p.t0, b = G.bases, fl = forcedOf(b), base = p.base, f = forced(b);
    DBG.push({ n, base, el: Math.round(el), q, slow: !!p.slow, to: p.to, rcv: p.rcv, fl: fl.join('') });
    if (!fl.includes(base)) return result({ t: '세이프…', s: `${BASE[base].ko}로는 주자가 안 달려요. 주자가 가는 곳으로!`, bases: f.b, runs: f.runs });
    if (!q) return result({ t: '세이프…', s: `${BASE[base].ko}에서 공을 놓쳤어요`, bases: f.b, runs: f.runs });
    if (el > RUN[base] || p.slow) return result({ t: '세이프…', s: '주자가 조금 더 빨랐어요', bases: f.b, runs: f.runs });
    // 아웃! (그 베이스로 달리던 주자)
    const nb = f.b.slice(); let runs = f.runs; if (base <= 3) nb[base - 1] = 0; else runs = Math.max(0, runs - 1);
    const lead = base > 1 && base === fl[fl.length - 1];
    if (base !== 1 && G.outs < 2) {   // 더블 플레이 기회: 받은 사람이 1루로
      G.outs++; G.score += 100 + (lead ? 50 : 0); G.bases = nb; G.runsPending = runs;
      p.at = p.rcv; p.stage = 'dp'; p.rcv = null; syncSt();
      bcast('rs', { t: `${BASE[base].ko} 아웃!`, s: '이제 1루로!', good: 1 });
      if (human(p.at)) { bcast('dp', { n, who: G.assign[p.at], at: p.at }); later(2600, () => hDP(n, true)); }
      else later(500, () => hDP(n, H.rnd() > .55));
      return;
    }
    result({ t: base === 1 ? '아웃!' : `${BASE[base].ko} 아웃!`, s: lead ? '앞선 주자를 잡았어요 +50' : '주자보다 빨랐어요', good: 1, outs: 1, bases: nb, runs, bonus: lead ? 50 : 0, big: lead });
  }
  function hDP(n, skip) {
    const p = H.play; if (!p || p.n !== n || p.stage !== 'dp') return;
    if (skip) { p.stage = 'done'; return result({ t: '아웃 하나!', s: '타자는 1루에서 살았어요', runs: G.runsPending, bases: G.bases, good: 1 }); }
    const fb = p.base; p.stage = 'dpthrow'; p.base = 1; p.rcv = cover(1, p.to);
    const a = BASE[fb], z = BASE[1], T = Math.round(420 + Math.hypot(a.x - z.x, a.y - z.y) * 3);
    bcast('th', { n, from: p.at, fb, base: 1, T, rcv: p.rcv });
    const fin = q => { if (p.stage !== 'dpthrow') return; p.stage = 'done'; const el = PZ.now() - p.t0;
      if (q && el < RUN[1] + 1600) { const nb = G.bases.slice(); nb[0] = 0; G.stats.dp++; result({ t: '더블 플레이!!', s: '한 번에 아웃 2개! +300', good: 1, outs: 1, bases: nb, runs: G.runsPending, bonus: 300, big: 1, great: 1 }); }
      else result({ t: '아웃 하나!', s: '타자는 1루에서 살았어요', runs: G.runsPending, bases: G.bases, good: 1 }); };
    p.dpFin = fin;
    if (human(p.rcv)) later(T + 2200, () => fin(0)); else later(T, () => fin(H.rnd() < .95 ? 1 : 0));
  }
  function hostRecv(k, d, id) {
    const p = H && H.play; if (!p || !d || d.n !== p.n) return;
    if (k === 'pi' && id === G.assign.P) hPitch(p.n);
    else if (k === 'ca' && id === G.assign[p.to]) hCatch(p.n, Math.max(0, Math.min(2, d.q | 0)));
    else if (k === 'tb' && id === G.assign[p.to] && [1, 2, 3, 4].includes(d.base)) hThrow(p.n, d.base);
    else if (k === 'rc' && p.stage === 'throw' && id === G.assign[p.rcv]) hRecv(p.n, d.q | 0);
    else if (k === 'rc' && p.stage === 'dpthrow' && id === G.assign[p.rcv]) p.dpFin(d.q | 0);
    else if (k === 'dt' && p.stage === 'dp' && id === G.assign[p.at]) hDP(p.n);
  }
  // 한 타자 끝 → 점수 · 아웃 · 주자 반영
  function result(o) {
    const p = H.play; if (p) p.stage = 'done';
    G.outs += o.outs || 0;
    if (o.bases) G.bases = o.bases;
    let runs = o.runs || 0; if (G.outs >= 3) runs = 0;
    G.runs += runs; G.innRuns += runs;
    G.score += (o.outs ? 100 : 0) + (o.bonus || 0) - runs * 150; G.score = Math.max(0, G.score);
    if (o.outs) G.stats.outs += o.outs;
    const s = o.s + (runs ? ` · ${runs}점 줬어요` : '');
    syncSt(); bcast('rs', { t: o.t, s, good: o.good, big: o.big, great: o.great });
    let change = '';
    if (G.outs >= 3) change = `쓰리 아웃! ${G.inn}회 막았어요`;
    else if (G.innRuns >= MERCY) change = `${G.inn}회 끝 (한 이닝 ${MERCY}점까지)`;
    if (change) later(1700, () => { G.inn++; G.outs = 0; G.bases = [0, 0, 0]; G.innRuns = 0; syncSt(); bcast('rs', { t: G.inn > INN ? '경기 끝!' : change, s: G.inn > INN ? '' : `이제 ${G.inn}회`, good: 1 }); later(1700, next); });
    else later(1900, next);
  }
  function hEnd() {
    const stars = G.runs === 0 ? 3 : G.runs <= 2 ? 2 : 1;
    if (G.runs === 0) G.score += 1000;
    syncSt(); bcast('end', { score: G.score, runs: G.runs, stars, stats: G.stats });
  }

  // ---------- 새 경기 ----------
  function newGame(o) {
    if (!$('#game')) build();
    G = Object.assign({ inn: 1, outs: 0, runs: 0, innRuns: 0, bases: [0, 0, 0], score: 0, n: 0, over: false, stats: { outs: 0, great: 0, dp: 0 } }, o);
    $('#game').classList.toggle('net', !G.solo);
    render(); wait('곧 경기가 시작돼요!'); PZ.awake(true);
    const mp = myPos();
    PZ.banner('플레이 볼!', mp ? `내 자리: ${POS[mp].ko}` : '', 1500);
    if (G.host) hostStart();
  }
  function solo() {
    stopGame(); const id = 'me';
    newGame({ solo: true, host: true, me: id, hostId: id, seed: PZ.seed(), order: [id], names: { [id]: '나' }, assign: assignOf([id]) });
  }
  function assignOf(ids) { const a = { SS: null, '2B': null, '1B': null, '3B': null, P: null, C: null }; ids.slice(0, ORDER.length).forEach((id, i) => { a[ORDER[i]] = id; }); return a; }
  function stopGame() { if (H) H.tm.forEach(clearTimeout); H = null; G = null; ring = null; anim = null; const g = $('#game'); if (g) g.remove(); PZ.close(); PZ.coachOff(); }

  // ---------- 끝 ----------
  function over(d) {
    if (!G || G.over) return; G.over = true; PZ.awake(false); ballOff();
    const s = ses(), st = '★'.repeat(d.stars) + '☆'.repeat(3 - d.stars), n = G.order.length;
    if (d.stars >= 2) { PZ.sfx.win(); PZ.fx.confetti(); PZ.cheer(.5); } else PZ.sfx.lose();
    if (s) s.record(d.stars >= 2);
    const nb = PZ.best(d.score);
    PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/${d.stars >= 2 ? 'bk-win' : 'bk-cheer'}.webp)"></div><h2>${d.runs === 0 ? '🏆 완봉 수비!' : '경기 끝!'}</h2>
      <div class="t-stars">${st}</div><div class="big">${PZ.fmt(d.score)}점</div>
      <div class="g-res"><div><small>실점</small><b>${d.runs}점</b></div><div><small>잡은 아웃</small><b>${d.stats.outs}</b></div><div><small>나이스 캐치</small><b>${d.stats.great}</b></div><div><small>더블 플레이</small><b>${d.stats.dp}</b></div></div>
      <p style="font-size:14px;color:var(--sub)">${n > 1 ? `${n}명이 함께 막았어요` : '혼자 연습 · 가족을 불러 「가족이랑 함께」 해 보세요'}${nb ? '<br><b style="color:var(--gold)">🎉 우리 팀 최고 기록!</b>' : ''}</p>
      <div class="row">${s ? (s.isHost ? '<button class="pz-btn hot" data-a="netAgain">한 판 더</button>' : '<button class="pz-btn ghost" disabled>방장이 「한 판 더」</button>') + '<button class="pz-btn ghost" data-a="netLeave">나가기</button>' : '<button class="pz-btn ghost" data-a="home">처음 화면</button><button class="pz-btn hot" data-a="again">한 판 더</button>'}</div>`);
    PZ.rank.submit(d.score);
  }

  // ---------- 🤝 가족이랑 함께 ----------
  function netOpen(code) {
    PZ.net.open({ title: '내 자리 지키기 · 팀 협동', min: 2, max: 5,
      rules: '각자 <b>수비 위치 하나</b>를 맡아요(들어온 순서: 유격수 → 2루수 → 1루수 → 3루수 → 투수). 빈 자리는 🤖 로봇이 맡아요. <b>모두 함께 받는 팀 점수</b>예요!',
      setup: () => ({ seed: (Math.random() * 4294967295) >>> 0 }),
      onStart: s => {
        stopGame();
        const ps = s.players.filter(p => !p.left), ids = ps.map(p => p.id), names = {}; ps.forEach(p => { names[p.id] = p.name; });
        const host = ps.find(p => p.host);
        wire(s);
        newGame({ solo: false, host: s.isHost, me: s.me, hostId: host ? host.id : '', seed: s.setup.seed, order: ids, names, assign: assignOf(ids) });
      },
      onLobby: () => stopGame(),
      onExit: () => home() }, code);
  }

  // ---------- 첫 연습 ----------
  async function tutorial() {
    solo(); const g0 = G; H.tm.forEach(clearTimeout); H.tm = [];
    wait('');
    const at = p => $(`.f-pos[data-p="${p}"]`);
    await PZ.coach('나는 <b>유격수</b>! 동그라미가 내 자리예요. 빈 자리는 🤖 로봇이 맡아요.', { el: at('SS'), y: 120, round: 30, pad: 10 });
    if (G !== g0) return;
    await PZ.coach('공이 내 쪽으로 오면 아래에 큰 버튼이 나와요. 고리가 <b>작아져 딱 맞을 때</b> 꾹 누르면 잡아요!', { y: 120 });
    if (G !== g0) return;
    await PZ.coach('땅볼을 잡으면 <b>던질 베이스</b>를 골라요. 점선은 주자가 달려가는 길! <b>주자가 가는 곳</b>으로 던져야 아웃이에요.', { y: 120 });
    if (G !== g0) return;
    await PZ.coach('공을 받는 사람도 타이밍 맞춰 <b>받기</b>! 3이닝 동안 점수를 적게 주면 별 ★★★. 가족과 하면 더 재밌어요!', { y: 120, next: '시작! ▶' });
    if (G !== g0) return;
    PZ.coachOff(); PZ.set('tut', 1); solo();
  }

  // ---------- 처음 화면 · 멈춤 ----------
  const HOW = ['가족이 <b>각자 폰</b>으로 들어와 수비 위치 하나씩 맡아요. 빈 자리는 🤖 로봇.', '공이 내 쪽으로 오면 고리가 작아질 때 맞춰 <b>꾹! 잡기</b>.', '땅볼은 <b>주자가 달려가는 베이스</b>를 골라 던져요. 점선이 주자의 길이에요.', '공을 받는 사람도 타이밍 맞춰 <b>받기</b>! 주자보다 빠르면 아웃. 2루 · 3루 · 홈에서 잡으면 <b>더블 플레이</b> 기회!', '3이닝 동안 실점을 막아요. 0점이면 <b>완봉 ★★★</b>. 같은 와이파이에는 폰 한 대만, 나머지는 5G·LTE가 잘 돼요.'];
  function home() {
    stopGame(); PZ.awake(false);
    const b = PZ.get('best', 0);
    PZ.title({ key: 'assets/key.webp', en: 'ALL-FIELD DEFENSE', ko: '내 자리 지키기',
      desc: '가족이 각자 폰으로 <b>수비 위치 하나씩</b>!<br>함께 잡고 던져서 너구리 팀을 막아요', best: b ? `우리 팀 최고 <b>${PZ.fmt(b)}</b>점` : '',
      onSolo: () => PZ.get('tut', 0) ? solo() : tutorial(), onVs: () => netOpen(''), onHow: () => PZ.how(HOW, () => { PZ.hideTitle(); tutorial(); }) });
    const t = $('.pz-title'); if (t) { const a = t.querySelector('[data-a="solo"]'), v = t.querySelector('[data-a="vs"]'); if (a) a.textContent = '▶ 혼자 연습 (로봇과)'; if (v) v.textContent = '👨‍👩‍👧 가족이랑 함께'; }
  }
  PZ.on('again', () => solo());
  PZ.on('home', home);
  PZ.on('pause', () => {
    if (!G || G.over) return; const net = !!ses();
    PZ.modal(`<h2>${net ? '경기 중' : '잠깐 멈춤'}</h2><p>${net ? '함께하는 경기는 멈출 수 없어요. 나가면 내 자리는 🤖 로봇이 맡아요.' : '경기는 멈추지 않고 흘러가요. 처음 화면으로 갈까요?'}</p>
      <div class="row"><button class="pz-btn ghost" data-a="${net ? 'netLeave' : 'home'}">${net ? '경기 나가기' : '처음 화면'}</button><button class="pz-btn hot" data-a="close" data-pause>계속하기</button></div>`);
  });
  function onBack() {
    if (PZ.isOpen()) { if (!(G && G.over)) PZ.close(); return true; }
    if (G && !G.over) { PZ.ACT.pause(); return true; }
    if (!PZ.titleOn) { home(); return true; }
    return false;
  }

  // ---------- 시작 ----------
  const room = window.DYNet && DYNet.roomFromUrl();
  if (PZ.demo) {
    PZ.hideTitle();
    const ids = ['me', 'a', 'b'];
    stopGame(); newGame({ solo: false, host: false, me: 'me', hostId: 'a', seed: 1, order: ['a', 'me', 'b'], names: { me: '나', a: '아빠', b: '엄마' }, assign: { SS: 'me', '2B': 'b', '1B': 'a', '3B': null, P: null, C: null } });
    Object.assign(G, { inn: 2, outs: 1, runs: 1, bases: [1, 0, 0], score: 1350, n: 5 }); render(); PZ.banner('', '', 1);
    if (PZ.demo === '1') recv('hb', { n: 5, to: 'SS', kind: 'g', T: 2600 });
    else if (PZ.demo === '2') { recv('ch', { n: 5, who: 'me', from: 'SS', forced: [1, 2] }); }
    else if (PZ.demo === '3') { G.order = ids; over({ score: 3150, runs: 0, stars: 3, stats: { outs: 9, great: 4, dp: 1 } }); }
    void ids;
  } else { home(); if (room) setTimeout(() => netOpen(room), 300); }
  window.__td = { dbg: DBG, get G() { return G; }, get H() { return H; }, recv, solo, tap, forced, forcedOf };
})();
