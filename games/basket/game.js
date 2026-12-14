// [D39-05] 공 바구니 정리 (games/basket/game.js)
//   훈련 끝! 섞인 색 야구공을 한 색씩 바구니에 정리해요. 바구니를 톡 → 맨 위 공이 들리고, 다른 바구니를 톡 → 옮겨요
//   빈 바구니나 맨 위가 같은 색인 바구니에만 놓을 수 있어요 (한 바구니에 4개까지)
//   🧺 단계 30판(3색 → 7색, levels.js 에 미리 풀어 보고 저장). 별 = 컴퓨터 풀이(par)와 비교 − 힌트. 되돌리기 5번
//   ⏱ 3판 기록 도전(팀 순위): 4색 · 5색 · 6색 한 판씩. 점수 = 6000 − 걸린 초 × 10 − 옮긴 수 × 20 (최소 100)
//   🤝 친구랑 대결: 같은 3판(같은 씨앗)으로 기록 도전, 점수 순. 시험용 주소(?seed ?demo)는 팀 순위 제외 (rank.js)
(function () {
  'use strict';
  const COL = ['red', 'blue', 'yellow', 'green', 'white', 'orange', 'purple'];
  const IMG = c => `../bubble/assets/balls/${COL[c]}.webp`;
  const CAP = 4, UNDO = 5, LV = window.BASKET_LV;
  const STG = LV.stages.map(s => ({ nc: s.nc, par: s.par, st: s.st.map(t => [...t].map(Number)) }));
  const CHS = [3, 4, 5, 6, 7].map(nc => ({ nc, idx: STG.map((s, i) => s.nc === nc ? i : -1).filter(i => i >= 0) }));
  let S = null;

  PZ.boot({ id: 'basket', unit: '점', bg: { night: '../catch/assets/b-bg-t.jpg' }, onBack });
  const ST = PZ.stage, $ = s => ST.querySelector(s), $$ = s => [...ST.querySelectorAll(s)];
  const stars = () => PZ.get('st', {});
  const unlocked = (i, a) => i === 0 || (a[i - 1] | 0) > 0 || (a[i] | 0) > 0;

  // ---------- 규칙 · 풀이 ----------
  const topRun = a => { if (!a.length) return 0; let r = 1; while (r < a.length && a[a.length - 1 - r] === a[a.length - 1]) r++; return r; };
  const isDone = a => a.length === CAP && a.every(x => x === a[0]);
  const allDone = st => st.every(x => !x.length || isDone(x));
  function movesOf(s) {
    const out = [];
    for (let i = 0; i < s.length; i++) {
      const a = s[i]; if (!a.length) continue; const top = a[a.length - 1], run = topRun(a); if (run === CAP) continue;
      let empty = false;
      for (let j = 0; j < s.length; j++) { if (i === j) continue; const b = s[j]; if (b.length >= CAP || (b.length && b[b.length - 1] !== top) || (!b.length && run === a.length)) continue; if (!b.length) { if (empty) continue; empty = true; } out.push([i, j, Math.min(run, CAP - b.length), b.length ? 0 : 1]); }
    }
    return out.sort((x, y) => x[3] - y[3]);
  }
  // 💡 힌트용: 지금 모양에서 끝까지 가는 길 (못 찾으면 null). keys[j] = j번째 수 앞의 모양
  const skey = s => s.map(t => t.join(',')).join('|');
  function solvePath(st, limit = 40000) {
    const seen = new Set(), ckey = s => s.map(t => t.join('')).sort().join('|'), path = []; let nodes = 0;
    const dfs = s => { if (allDone(s)) return true; if (++nodes > limit) return false; const k = ckey(s); if (seen.has(k)) return false; seen.add(k);
      for (const m of movesOf(s)) { const t = s.map(x => x.slice()); for (let q = 0; q < m[2]; q++) t[m[1]].push(t[m[0]].pop()); path.push(m); if (dfs(t)) return true; path.pop(); } return false; };
    if (!dfs(st.map(x => x.slice()))) return null;
    const keys = []; let cur = st.map(x => x.slice());
    for (const m of path) { keys.push(skey(cur)); for (let q = 0; q < m[2]; q++) cur[m[1]].push(cur[m[0]].pop()); }
    return { moves: path, keys };
  }
  // 힌트를 여러 번 눌러도 같은 길을 따라가게 (다시 풀면 길이 바뀌어 빙빙 돌 수 있어서)
  function nextHint() {
    const k = skey(S.st); let i = S.hp ? S.hp.keys.indexOf(k) : -1;
    if (i < 0) { S.hp = solvePath(S.st); i = S.hp ? 0 : -1; }
    return i < 0 ? null : S.hp.moves[i];
  }

  // ---------- 화면 틀 ----------
  function build() {
    const L = document.createElement('div'); L.className = 'pz-layer bs'; L.id = 'game';
    L.innerHTML = `<div class="pz-top"><button class="pz-ib" data-a="pause" aria-label="멈춤">‖</button><div class="tt"><small>BALL SORT</small><b>공 바구니 정리</b></div>
        <div class="pz-chip"><small id="cLvK">단계</small><b id="cLv">1</b></div><div class="pz-chip"><small id="cMvK">옮긴 수</small><b id="cMv">0</b></div></div>
      <div class="lvn" id="bLvn"></div><div class="bks" id="bBks"></div>
      <div class="say3" id="bSay">바구니를 톡 → 맨 위 공이 들려요. 다른 바구니를 톡!</div>
      <div class="acts2"><button class="pz-btn ghost" data-a="bUndo" id="bUndoB">되돌리기 <small id="bU"></small></button><button class="pz-btn ghost" data-a="bRe">처음부터</button><button class="pz-btn ghost hn" data-a="bHint" id="bHintB" aria-label="힌트">💡</button></div>`;
    ST.insertBefore(L, $('.pz-fx'));
    $('#bBks').addEventListener('pointerdown', e => { const b = e.target.closest('.bk'); if (b) { e.preventDefault(); tap(+b.dataset.i); } });
  }
  const game = () => $('#game');
  const chip = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  const say = t => { $('#bSay').textContent = t; };

  function load(lvObj, label) {
    Object.assign(S, { st: lvObj.st.map(x => x.slice()), init: lvObj.st.map(x => x.slice()), par: lvObj.par, nc: lvObj.nc, sel: -1, undo: [], busy: false, won: false, hints: 0, hp: null });
    if (S.mode === 'stage') { S.mv = 0; S.undoLeft = UNDO; }
    $('#bLvn').innerHTML = label;
    layout(); render(); say('바구니를 톡 → 맨 위 공이 들려요. 다른 바구니를 톡!');
    $('#bHintB').style.display = S.mode === 'stage' ? '' : 'none';
  }
  // 바구니가 6개 이상이면 두 줄 · 공을 조금 작게 (위로 들린 공 자리까지 화면 안에)
  function layout() {
    const n = S.st.length, two = n > 5, rows = two ? [Math.ceil(n / 2), Math.floor(n / 2)] : [n];
    const B = S.B = two ? 38 : 44, bw = B + 20, th = CAP * B + 16, bh = S.BH = th + 8, gap = rows[0] >= 5 ? 6 : 10;
    S.pos = []; let i = 0;
    rows.forEach((cnt, ri) => { const tw = cnt * bw + (cnt - 1) * gap, x0 = (360 - tw) / 2, y = two ? 30 + ri * (bh + 42) : 90; for (let k = 0; k < cnt; k++) S.pos[i++] = [x0 + k * (bw + gap), y]; });
    $('#bBks').innerHTML = S.st.map((_, i) => `<button class="bk" data-i="${i}" style="left:${S.pos[i][0]}px;top:${S.pos[i][1]}px;width:${bw}px;height:${bh}px" aria-label="바구니 ${i + 1}"><div class="tub" style="height:${th}px"></div></button>`).join('');
  }
  const ballBottom = k => 8 + k * S.B;
  function render() {
    $$('#bBks .bk').forEach((el, i) => {
      const a = S.st[i], run = i === S.sel ? topRun(a) : 0, lift = run ? S.BH - 2 - ballBottom(a.length - 1) : 0;
      el.classList.toggle('sel', i === S.sel); el.classList.toggle('done', isDone(a));
      el.querySelectorAll('.b').forEach(b => b.remove());
      a.forEach((c, k) => { const b = document.createElement('div'), up = k >= a.length - run; b.className = 'b' + (up ? ' up' : ''); b.style.backgroundImage = `url(${IMG(c)})`; b.style.bottom = (ballBottom(k) + (up ? lift : 0)) + 'px'; b.style.width = b.style.height = S.B + 'px'; b.style.left = '10px'; el.append(b); });
    });
    chip('cMv', S.mv);
    $('#bU').textContent = S.mode === 'stage' ? `(${S.undoLeft}번)` : '(+1수)';
  }
  async function tap(i) {
    if (!S || S.busy || S.won || S.over || S.pauseAt) return;
    const a = S.st[i];
    if (S.sel < 0) { if (!a.length || isDone(a)) { PZ.sfx.tap(); return; } S.sel = i; PZ.sfx.pick(); render(); emit('pick'); return; }
    if (S.sel === i) { S.sel = -1; PZ.sfx.undo(); render(); return; }
    const from = S.st[S.sel], c = from[from.length - 1];
    if (a.length >= CAP || (a.length && a[a.length - 1] !== c)) { PZ.sfx.bad(); PZ.shake($$('#bBks .bk')[i]); say(a.length >= CAP ? '꽉 찼어요 (4개까지)' : '맨 위가 같은 색일 때만 놓을 수 있어요'); return; }
    const n = Math.min(topRun(from), CAP - a.length), si = S.sel, s0 = S;
    S.undo.push(S.st.map(x => x.slice())); S.busy = true;
    const src = S.pos[si], dst = S.pos[i], bks = $('#bBks'), flies = [];
    for (let q = 0; q < n; q++) { const f = document.createElement('div'); f.className = 'fly2'; f.style.backgroundImage = `url(${IMG(c)})`; f.style.width = f.style.height = S.B + 'px'; f.style.left = src[0] + 10 + 'px'; f.style.top = src[1] + 2 - S.B + q * S.B + 'px'; bks.append(f); flies.push(f); }
    for (let q = 0; q < n; q++) from.pop(); S.sel = -1; render();
    PZ.sfx.swish();
    await PZ.sleep(20); flies.forEach((f, q) => { f.style.left = dst[0] + 10 + 'px'; f.style.top = dst[1] + 2 - S.B - (n - 1 - q) * S.B + 'px'; });
    await PZ.sleep(240);
    flies.forEach((f, q) => { f.style.top = dst[1] + S.BH - ballBottom(a.length + n - 1 - q) - S.B + 'px'; });
    await PZ.sleep(230);
    flies.forEach(f => f.remove()); if (S !== s0) return;
    for (let q = 0; q < n; q++) a.push(c);
    S.mv++; S.busy = false; PZ.sfx.thud(); render();
    say(isDone(a) ? '바구니 하나 정리 끝! ✔' : '좋아요! 계속 정리해요');
    if (isDone(a)) { PZ.sfx.coin(); const p = S.pos[i]; PZ.fx.sparks(p[0] + S.B / 2 + 10, p[1] + 112 + S.BH / 2, 16); }
    emit('move');
    if (allDone(S.st)) win();
  }
  PZ.on('bUndo', () => {
    if (!S || S.busy || S.won || S.over) return;
    if (!S.undo.length) return PZ.toast('되돌릴 게 없어요', 700);
    if (S.mode === 'stage' && !S.undoLeft) return PZ.toast('되돌리기를 다 썼어요', 900, true);
    S.st = S.undo.pop(); if (S.mode === 'stage') S.undoLeft--; S.sel = -1; S.mv++; PZ.sfx.undo(); render();
  });
  PZ.on('bRe', () => {
    if (!S || S.busy || S.won || S.over) return;
    S.st = S.init.map(x => x.slice()); S.sel = -1; S.undo = [];
    if (S.mode === 'stage') { S.mv = 0; S.undoLeft = UNDO; }
    PZ.sfx.swish(); render(); say('처음 모양으로 돌아왔어요');
  });
  PZ.on('bHint', () => {
    if (!S || S.mode !== 'stage' || S.busy || S.won || S.over) return;
    const m = nextHint();
    if (!m) { PZ.toast('여기서는 길이 안 보여요 · 되돌리기나 처음부터!', 1500, true); PZ.sfx.bad(); return; }
    S.hints++; S.sel = -1; render(); PZ.sfx.coin();
    const els = $$('#bBks .bk'); [m[0], m[1]].forEach(k => { els[k].classList.remove('hint'); void els[k].offsetWidth; els[k].classList.add('hint'); });
    setTimeout(() => els.forEach(e => e.classList.remove('hint')), 1900);
    say(`💡 ${m[0] + 1}번 바구니 → ${m[1] + 1}번 바구니`);
  });

  // ---------- 🧺 단계 고르기 ----------
  const sel = () => $('#bsSel');
  function closeSel() { const el = sel(); if (el) el.remove(); }
  function select(focus) {
    const g = game(); if (g) g.remove(); S = null; PZ.close(); PZ.coachOff(); PZ.awake(false); PZ.hideTitle(); closeSel(); PZ.race.bar();
    const a = stars(), tot = STG.reduce((t, _, i) => t + (a[i] | 0), 0), clr = STG.filter((_, i) => a[i] > 0).length;
    let cur = STG.findIndex((s, i) => !(a[i] > 0) && unlocked(i, a)); if (cur < 0) cur = STG.length - 1; if (focus != null) cur = focus;
    const L = document.createElement('div'); L.className = 'pz-layer bs-sel'; L.id = 'bsSel';
    L.innerHTML = `<div class="pz-top"><button class="pz-ib" data-a="selBack" aria-label="처음 화면">‹</button><div class="tt"><small>STAGE SELECT</small><b>단계 고르기</b></div>
        <div class="pz-chip"><small>깬 판</small><b>${clr}/${STG.length}</b></div><div class="pz-chip"><small>별</small><b>★${tot}</b></div></div>
      <div class="sc">${CHS.map(C => { const got = C.idx.reduce((t, i) => t + (a[i] | 0), 0);
        return `<div class="ch pz-glass"><div class="hd"><div class="dots">${Array.from({ length: C.nc }, (_, c) => `<i style="background-image:url(${IMG(c)})"></i>`).join('')}</div><div><b>${C.nc}색</b><small>바구니 ${C.nc + 2}개</small></div><span>★ ${got}<small>/${C.idx.length * 3}</small></span></div>
          <div class="g">${C.idx.map(i => { const v = a[i] | 0, op = unlocked(i, a);
            return `<button class="s${v ? ' clr' : ''}${!op ? ' lock' : ''}${i === cur ? ' cur' : ''}" data-a="selGo" data-i="${i}"><b>${op ? i + 1 : '🔒'}</b><i>${op ? [0, 1, 2].map(k => k < v ? '★' : '☆').join('') : ''}</i></button>`; }).join('')}</div></div>`; }).join('')}
      <p class="foot">한 판을 깨면 다음 판이 열려요. 별은 이 기기에만 저장돼요.</p></div>
      <div class="bot"><button class="pz-btn cy" data-a="selRush">⏱ 3판 기록 도전 <small>팀 순위</small></button></div>`;
    ST.insertBefore(L, $('.pz-fx'));
    const f = L.querySelector(`.s[data-i="${cur}"]`), sc = L.querySelector('.sc');
    if (f) sc.scrollTop = Math.max(0, f.offsetTop - 200);
  }
  PZ.on('selBack', () => home());
  PZ.on('selGo', b => {
    const i = +b.dataset.i;
    if (!unlocked(i, stars())) { PZ.toast('앞 판을 먼저 깨요', 1100, true); PZ.sfx.bad(); return; }
    closeSel(); stage(i);
  });
  PZ.on('selRush', () => { closeSel(); rush('solo'); });

  // ---------- 단계 한 판 ----------
  function stage(i) {
    if (!game()) build();
    game().classList.remove('net');
    S = { mode: 'stage', si: i, mv: 0, undoLeft: UNDO, t0: PZ.now(), over: false, pauseAt: 0 };
    load(STG[i], `<b>${i + 1}단계</b>${STG[i].nc}색 · 컴퓨터는 ${STG[i].par}수`);
    chip('cLvK', '단계'); chip('cLv', `${i + 1}`); chip('cMvK', '옮긴 수');
    PZ.awake(true);
    return S;
  }
  function win() {
    S.won = true; PZ.sfx.win(); PZ.fx.confetti(80); PZ.cheer(.35);
    const s0 = S;
    if (S.mode !== 'stage') { prog(true); setTimeout(() => { if (S === s0) rushNext(); }, 1000); return; }
    S.over = true; PZ.awake(false); emit('win');
    const base = S.mv <= S.par ? 3 : S.mv <= Math.ceil(S.par * 1.4) ? 2 : 1, v = Math.max(1, base - S.hints), a = stars(), prev = a[S.si] | 0;
    if (v > prev) { a[S.si] = v; PZ.set('st', a); }
    const nx = S.si + 1 < STG.length ? S.si + 1 : -1;
    setTimeout(() => { if (S !== s0) return; PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/bk-win.webp)"></div><h2>${S.si + 1}단계 정리 끝!</h2><div class="stars">${'★'.repeat(v)}${'☆'.repeat(3 - v)}</div>
      <p>${S.mv}수 만에 정리 (컴퓨터 ${S.par}수)${S.hints ? ` · 힌트 ${S.hints}번` : ''}</p>
      <p style="font-size:13.5px;color:var(--sub)">★★★ 컴퓨터만큼 · ★★ 1.4배까지 · 힌트를 쓰면 별 하나 줄어요</p>
      <div class="row"><button class="pz-btn ghost" data-a="toSel">단계</button>${nx >= 0 ? '<button class="pz-btn hot" data-a="stNext">다음 단계 ▶</button>' : '<button class="pz-btn hot" data-a="stRetry">다시 하기</button>'}</div>`); }, 900);
  }
  PZ.on('toSel', () => select(S && S.mode === 'stage' ? S.si : null));
  PZ.on('stRetry', () => { if (S && S.si != null) { PZ.close(); stage(S.si); } });
  PZ.on('stNext', () => { if (S && S.si != null) { PZ.close(); stage(S.si + 1); } });

  // ---------- ⏱ 3판 기록 도전 (혼자 · 대결) ----------
  function rushList(seed) { const r = PZ.mkRnd(seed); return [4, 5, 6].map(nc => { const L = LV.rush[nc], g = L[Math.floor(r() * L.length)]; return { nc, par: g.par, st: g.st.map(t => [...t].map(Number)) }; }); }
  function rush(mode, seed) {
    if (!game()) build();
    game().classList.toggle('net', mode === 'race');
    S = { mode, list: rushList(seed || PZ.seed()), k: 0, mv: 0, t0: PZ.now(), over: false, pauseAt: 0 };
    chip('cLvK', '판'); chip('cMvK', '옮긴 수');
    rushLoad(); PZ.awake(true); prog(true);
    if (mode === 'solo') PZ.banner('기록 도전!', '4색 · 5색 · 6색 세 판', 1100);
  }
  function rushLoad() { const L = S.list[S.k]; load(L, `<b>${S.k + 1}/3판</b>${L.nc}색 · 빨리 · 적게 옮길수록 높은 점수`); chip('cLv', `${S.k + 1}/3`); }
  function rushNext() { if (S.k + 1 < S.list.length) { S.k++; rushLoad(); prog(true); PZ.banner(`${S.k + 1}번째 판`, `${S.nc}색`, 900); return; } rushEnd(); }
  const rushScore = () => Math.max(100, 6000 - Math.round((PZ.now() - S.t0) / 1000) * 10 - S.mv * 20);
  function rushEnd() {
    if (S.over) return; S.over = true; PZ.awake(false);
    const sc = rushScore(), t = PZ.now() - S.t0;
    if (S.mode === 'race') { PZ.race.finish(-sc, `${PZ.fmt(sc)}점 · ${PZ.clock(t)}`); return; }
    const nb = PZ.best(sc); if (nb) { PZ.fx.confetti(); PZ.cheer(.4); PZ.sfx.win(); }
    PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/bk-win.webp)"></div><h2>3판 정리 끝!</h2><div class="big">${PZ.fmt(sc)}점</div>
      <p>${PZ.fmtT(t)} · ${S.mv}수${nb ? '<br><b style="color:var(--gold)">🎉 최고 기록!</b>' : ''}</p>
      <p style="font-size:13.5px;color:var(--sub)">점수 = 6000 − 걸린 초 × 10 − 옮긴 수 × 20</p>
      <div class="row"><button class="pz-btn ghost" data-a="toSel">단계</button><button class="pz-btn hot" data-a="again">한 판 더</button></div>`);
    PZ.rank.submit(sc);
  }
  PZ.on('again', () => { PZ.close(); rush('solo'); });

  // ---------- 🤝 친구랑 대결 ----------
  function prog(force) { if (!S || S.mode !== 'race') return; const f = S.k + (S.won ? 1 : 0); PZ.race.prog(Math.min(.99, f / 3), `${f}/3판 · ${S.mv}수`, { m: S.mv }, force); }
  function netOpen(code) {
    PZ.net.open({ title: '공 정리 대결', min: 2, max: 6,
      rules: '모두 <b>같은 3판</b>(4색 · 5색 · 6색)! <b>빨리, 적게 옮길수록</b> 점수가 커요. 되돌리기는 1수로 쳐요. <b>점수가 높은 사람</b>이 1등.',
      setup: () => ({ seed: (Math.random() * 4294967295) >>> 0 }),
      onStart: ses => { rush('race', ses.setup.seed); PZ.race.start(ses); prog(true); },
      onLobby: () => { S = null; },
      onExit: () => { S = null; home(); } }, code);
  }

  // ---------- 첫 연습 (처음 한 번) ----------
  const W = {}; const emit = k => { const f = W[k]; if (f) { delete W[k]; f(); } }; const waitFor = k => new Promise(r => { W[k] = r; });
  async function tutorial() {
    const s0 = stage(0); S.tut = true;
    await PZ.coach('훈련 끝! 섞인 공을 <b>같은 색끼리</b> 한 바구니에 4개씩 모아요.', { el: $('#bBks'), y: 400 }); if (S !== s0) return;
    PZ.coach('바구니를 <b>톡</b> 누르면 맨 위 공이 들려요. 아무 바구니나 눌러 봐요!', { y: 400, next: null });
    await waitFor('pick'); if (S !== s0) return;
    PZ.coach('이제 <b>빈 바구니</b>나 <b>맨 위가 같은 색</b>인 바구니를 톡! 공이 옮겨 가요.', { y: 400, next: null });
    await waitFor('move'); if (S !== s0) return;
    PZ.coachOff(); await PZ.sleep(300);
    await PZ.coach('잘했어요! 같은 색이 위에 여러 개면 <b>한 번에</b> 옮겨져요. 막히면 <b>되돌리기</b>나 <b>💡 힌트</b>! 다 정리해 볼까요?', { y: 400, next: '해 볼래요 ▶' }); if (S !== s0) return;
    PZ.coachOff();
    await waitFor('win'); if (S !== s0) return;
    PZ.set('tut', 1);
  }

  // ---------- 처음 화면 · 멈춤 ----------
  const HOW = ['훈련 끝! 섞인 색 야구공을 <b>한 색씩</b> 한 바구니에 4개 모아요.', '바구니를 <b>톡</b> → 맨 위 공이 들리고, 다른 바구니를 <b>톡</b> → 옮겨요.', '<b>빈 바구니</b>나 <b>맨 위가 같은 색</b>인 바구니에만 놓아요 (4개까지).', '막히면 되돌리기(5번) · 처음부터 · 💡 힌트. 컴퓨터보다 적게 옮기면 ★★★', '⏱ <b>3판 기록 도전</b>으로 팀 순위, 🤝 친구랑은 같은 3판으로 대결!'];
  function home() {
    const g = game(); if (g) g.remove(); closeSel(); S = null; PZ.close(); PZ.coachOff(); PZ.awake(false); PZ.race.bar();
    const b = PZ.get('best', 0), a = stars(), clr = STG.filter((_, i) => a[i] > 0).length;
    PZ.title({ key: 'assets/key.webp', en: 'BALL SORT', ko: '공 바구니 정리',
      desc: '섞인 색 야구공을<br><b>같은 색끼리</b> 바구니에 정리해요', best: b || clr ? `깬 단계 ${clr}/${STG.length}${b ? ` · 기록 도전 <b>${PZ.fmt(b)}</b>점` : ''}` : '',
      onSolo: () => PZ.get('tut', 0) ? select() : tutorial(), onVs: () => netOpen(''), onHow: () => PZ.how(HOW, () => { PZ.hideTitle(); tutorial(); }) });
  }
  PZ.on('home', home);
  PZ.on('pause', () => {
    if (!S) return; const net = PZ.net.on();
    if (!net && !S.over && !S.pauseAt) S.pauseAt = PZ.now();
    PZ.modal(`<h2>잠깐 멈춤</h2><p>${net ? '대결 중이에요. 나가면 대결이 끝나요.' : '시간도 같이 멈췄어요.'}</p><div class="row"><button class="pz-btn ghost" data-a="${net ? 'netLeave' : S.mode === 'stage' ? 'toSel' : 'home'}">${net ? '대결 나가기' : S.mode === 'stage' ? '단계' : '처음 화면'}</button><button class="pz-btn hot" data-a="resume">계속하기</button></div>`);
  });
  PZ.on('resume', () => { PZ.close(); if (S && S.pauseAt) { S.t0 += PZ.now() - S.pauseAt; S.pauseAt = 0; } });
  function onBack() {
    if (PZ.isOpen()) { if (S && S.pauseAt) PZ.ACT.resume(); else PZ.close(); return true; }
    if (S && !S.over && !S.tut && S.mode !== 'stage') { PZ.ACT.pause(); return true; }
    if (S && S.mode === 'stage') { select(S.si); return true; }
    if (sel()) { home(); return true; }
    if (!PZ.titleOn) { home(); return true; }
    return false;
  }

  // ---------- 시작 ----------
  const room = window.DYNet && DYNet.roomFromUrl();
  if (PZ.demo === '3') { PZ.hideTitle(); const a = {}; for (let i = 0; i < 12; i++) a[i] = 3 - (i % 4 === 3 ? 1 : 0); PZ.set('st', a); select(); }
  else if (PZ.demo) { PZ.hideTitle(); stage(PZ.demo === '2' ? 24 : 12); S.mv = 7; chip('cMv', 7); S.sel = S.st.findIndex(x => x.length); render(); }
  else { home(); if (room) setTimeout(() => netOpen(room), 300); }
  window.__bs = { get S() { return S; }, STG, LV, tap, solvePath, nextHint, stage, rush, select };
})();
