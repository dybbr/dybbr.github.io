// [D39-04] 픽셀 그림 퍼즐 (games/pixel/game.js)
//   줄 옆 숫자 = 그 줄에서 이어 칠할 칸 수. 칠하기 · ✕ 표시로 칸을 채우면 야구 그림이 나와요 (네모 로직 방식의 논리 퍼즐)
//   🖼️ 그림 도감 22판: 5×5 연습 6 · 8×8 8 · 10×10 8. 틀린 칸 3개면 다시. 별 = 3 − 틀린 칸 − 힌트 (최소 1)
//   ⏱ 3판 기록 도전(팀 순위): 5×5 · 8×8 · 10×10 한 판씩, ❤ 5개. 점수 = 칸 수 × 10 + 남은 시간(300초에서) × 10 + 남은 ❤ × 200
//   🤝 친구랑 대결: 같은 3판(같은 씨앗)으로 기록 도전, 점수 순. 시험용 주소(?seed ?demo)는 팀 순위 제외 (rank.js)
(function () {
  'use strict';
  // 판: 대문자 = 칠하는 칸, 소문자 = 비우는 칸(다 풀면 그 색으로 보임), . = 빈칸. 모두 답이 하나뿐 · 줄 풀이만으로 풀림 (dev 검사)
  const PAL = { W: '#f4f1e8', w: '#ffffff', r: '#e0283c', R: '#e8344a', Y: '#ffc21f', y: '#fff3a0', B: '#8a4b1f', N: '#23306e', G: '#3b4252', g: '#3fe07a' };
  const CH = [
    { name: '5×5 연습 그림', icon: '🌱', sub: '처음은 여기부터', list: [
      { id: 'plate', name: '홈 플레이트', rows: ['WWWWW', 'WWWWW', 'WWWWW', '.WWW.', '..W..'] },
      { id: 'ball5', name: '야구공', rows: ['.WWW.', 'WrWrW', 'WrWrW', 'WrWrW', '.WWW.'] },
      { id: 'heart', name: '응원 하트', pal: { R: '#ff3b6b' }, rows: ['.R.R.', 'RRRRR', 'RRRRR', '.RRR.', '..R..'] },
      { id: 'base', name: '베이스', rows: ['..W..', '.WWW.', 'WWWWW', '.WWW.', '..W..'] },
      { id: 'flag5', name: '깃발', rows: ['BRRR.', 'BRRRR', 'BRR..', 'B....', 'B....'] },
      { id: 'star5', name: '별', rows: ['..Y..', 'YYYYY', '.YYY.', '.Y.Y.', 'Y...Y'] }] },
    { name: '8×8 그림', icon: '⚾', sub: '조금 더 크게', need: 3, list: [
      { id: 'cap', name: '야구 모자', rows: ['...WW...', '..NNNN..', '.NNNNNN.', 'NNNNNNNN', 'NNNNNNNN', 'NNNNNNNN', '.YYYYYY.', '........'] },
      { id: 'cup8', name: '트로피', rows: ['YYYYYYYY', 'Y.YYYY.Y', 'Y.YYYY.Y', '.YYYYYY.', '..YYYY..', '...YY...', '..BBBB..', '.BBBBBB.'] },
      { id: 'shoe', name: '야구화', pal: { B: '#2a2f45' }, rows: ['........', '.WW.....', '.WWW....', '.WWWW...', '.WWWWWW.', 'WWWWWWWW', 'BBBBBBBB', '.B.B.B.B'] },
      { id: 'medal', name: '메달', rows: ['RR....RR', '.RR..RR.', '..RRRR..', '...RR...', '..YYYY..', '.YYYYYY.', '.YYYYYY.', '..YYYY..'] },
      { id: 'dlogo', name: 'D 로고', pal: { N: '#d01d4c' }, rows: ['NNNNNN..', 'NNNNNNN.', 'NN...NNN', 'NN....NN', 'NN....NN', 'NN...NNN', 'NNNNNNN.', 'NNNNNN..'] },
      { id: 'crown', name: '왕관', rows: ['Y..YY..Y', 'YY.YY.YY', 'YYYYYYYY', 'YRYYYYRY', 'YYYYYYYY', '.YYYYYY.', 'BBBBBBBB', '........'] },
      { id: 'fin', name: '부캉이 지느러미', pal: { B: '#3a8ee6', w: '#7fd3ff' }, rows: ['........', '.....B..', '....BB..', '...BBB..', '..BBBB..', '.BBBBBB.', 'BBBBBBBB', '.w..w..w'] },
      { id: 'light', name: '야구장 조명', rows: ['WWWWWWWW', 'WyWyWyWy', 'WWWWWWWW', '...GG...', '...GG...', '...GG...', '..GGGG..', '.GGGGGG.'] }] },
    { name: '10×10 그림', icon: '🏆', sub: '도전! 큰 그림', need: 4, list: [
      { id: 'ball10', name: '큰 야구공', rows: ['..WWWWWW..', '.WWWWWWWW.', 'WrWWWWWWrW', 'WWrWWWWrWW', 'WWrWWWWrWW', 'WWrWWWWrWW', 'WWrWWWWrWW', 'WrWWWWWWrW', '.WWWWWWWW.', '..WWWWWW..'] },
      { id: 'cup10', name: '우승 트로피', rows: ['.YYYYYYYY.', 'Y.YYYYYY.Y', 'Y.YYYYYY.Y', '.YYYYYYYY.', '..YYYYYY..', '...YYYY...', '....YY....', '....YY....', '...BBBB...', '..BBBBBB..'] },
      { id: 'glove', name: '글러브', pal: { B: '#b8662a' }, rows: ['..B.B.B...', '.BB.B.B.B.', '.BB.B.B.B.', '.BBBBBBBB.', 'B.BBBBBBB.', 'BBBBBBBBB.', '.BBBBBBBB.', '..BBBBBB..', '...BBBB...', '..........'] },
      { id: 'helmet', name: '타자 헬멧', rows: ['...NNNNN..', '..NNNNNNN.', '.NNNNNNNNN', '.NNNNNNNNN', 'NNNNNNNNNN', 'NNNN.NNNNN', 'NNN...NNNN', 'NNN...NYYY', 'NN.....YYY', '..........'] },
      { id: 'batball', name: '배트와 공', pal: { B: '#c9874a' }, rows: ['........BB', '.......BBB', '......BBB.', '.....BBB..', '....BBB...', '...BBB....', '.GGBB.....', 'GGG..WWW..', 'GG..WWWWW.', '.....WWW..'] },
      { id: 'star10', name: '큰 별', rows: ['....YY....', '...YYYY...', '...YYYY...', 'YYYYYYYYYY', '.YYYYYYYY.', '..YYYYYY..', '..YYYYYY..', '.YYY..YYY.', '.YY....YY.', 'YY......YY'] },
      { id: 'board', name: '전광판', rows: ['NNNNNNNNNN', 'NggNyyNrrN', 'NggNyyNrrN', 'NNNNNNNNNN', 'NwwwwwwwwN', 'NwwwwwwwwN', 'NNNNNNNNNN', '...NNNN...', '...NNNN...', '..NNNNNN..'] },
      { id: 'flag10', name: '응원 깃발', rows: ['BRRRRRRR..', 'BRRRRRRRR.', 'BRRwwRRRRR', 'BRRwwRRRR.', 'BRRRRRRR..', 'BRRRRR....', 'BRR.......', 'B.........', 'B.........', 'BB........'] }] }
  ];
  const ALL = CH.flatMap((c, ci) => c.list.map(p => Object.assign(p, { ch: ci })));
  const RUSH_LIFE = 5, RUSH_SEC = 300;
  const clue = l => { const o = []; let r = 0; for (const c of l) { if (c) r++; else if (r) { o.push(r); r = 0; } } if (r) o.push(r); return o.length ? o : [0]; };
  const col = (p, ch) => (p.pal && p.pal[ch]) || PAL[ch] || '#0b1030';
  // 그림 작게 (도감 · 완성 창)
  const art = (p, cls) => `<div class="pa ${cls || ''}" style="grid-template-columns:repeat(${p.rows[0].length},1fr)">${p.rows.map(r => [...r].map(ch => `<i style="background:${ch === '.' ? 'transparent' : col(p, ch)}"></i>`).join('')).join('')}</div>`;
  let S = null;

  PZ.boot({ id: 'pixel', unit: '점', bg: {}, onBack });
  const ST = PZ.stage, $ = s => ST.querySelector(s), $$ = s => [...ST.querySelectorAll(s)];
  const stars = () => PZ.get('st', {});
  const chCleared = (ci, a) => CH[ci].list.filter(p => a[p.id] > 0).length;
  const chOpen = (ci, a) => ci === 0 || chCleared(ci - 1, a) >= CH[ci].need;

  // ---------- 화면 틀 ----------
  function build() {
    const L = document.createElement('div'); L.className = 'pz-layer px'; L.id = 'game';
    L.innerHTML = `<div class="pz-top"><button class="pz-ib" data-a="pause" aria-label="멈춤">‖</button><div class="tt"><small>PIXEL LOGIC</small><b>픽셀 그림 퍼즐</b></div>
        <div class="pz-chip"><small id="cStgK">그림</small><b id="cStg">1</b></div><div class="pz-chip"><small>시간</small><b id="cTime">0:00</b></div></div>
      <div class="stg" id="pName"></div><div class="pv" id="pPv"></div><div class="bd" id="pBd"></div>
      <div class="tools"><button class="pz-btn on" id="pFill" data-a="pMode" data-m="f">⬛ 칠하기</button><button class="pz-btn" id="pX" data-a="pMode" data-m="x">✕ 표시</button><button class="pz-btn ghost hn" id="pHint" data-a="pHint" aria-label="힌트">💡</button></div>
      <div class="hearts"><span id="pHs">틀린 칸을 칠하면 바로 알려 줘요</span><b id="pHeart">❤❤❤</b></div>
      <div class="tip" id="pTip">숫자 = 그 줄에서 <b>이어 칠할 칸 수</b> · 숫자가 둘이면 사이에 빈칸이 하나 이상</div>`;
    ST.insertBefore(L, $('.pz-fx'));
    PZ.on('pMode', b => { if (!S) return; S.tool = b.dataset.m; tools(); PZ.sfx.pick(); });
    PZ.on('pHint', hint);
  }
  const game = () => $('#game');
  const chip = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  function tools() { $('#pFill').classList.toggle('on', S.tool === 'f'); $('#pX').classList.toggle('on', S.tool === 'x'); }
  setInterval(() => { if (S && !S.over && !S.pauseAt && !S.demo && S.t0) chip('cTime', S.mode === 'stage' ? PZ.clock(PZ.now() - S.t0) : PZ.clock(Math.max(0, RUSH_SEC * 1000 - (PZ.now() - S.t0)))); }, 250);

  // ---------- 판 하나 깔기 ----------
  function load(p) {
    const R = p.rows.map(r => [...r].map(c => /[A-Z]/.test(c) ? 1 : 0)), H = R.length, W = R[0].length;
    Object.assign(S, { p, R, H, W, g: R.map(r => r.map(() => 0)), won: false, miss: 0, hints: 0, rc: R.map(clue), cc: [...Array(W)].map((_, x) => clue(R.map(r => r[x]))) });
    if (S.mode === 'stage') S.life = 3;
    const CS = W <= 5 ? 46 : W <= 8 ? 34 : 28, fs = W <= 5 ? 17 : 13, mr = Math.max(...S.rc.map(c => c.length)), mc = Math.max(...S.cc.map(c => c.length));
    const LW = Math.max(40, mr * (fs + 4) + 10), TH = Math.max(40, mc * (fs + 2) + 8), gw = CS * W, gh = CS * H;
    const ox = Math.max(4, Math.round((360 - LW - gw) / 2)), top = (game().classList.contains('net') ? 150 : 120), oy = Math.round(top + (470 - top - TH - gh) / 2);
    S.CS = CS; S.ox = ox + LW; S.oy = oy + TH;
    const bd = $('#pBd'); bd.classList.toggle('big', W <= 5);
    bd.innerHTML = S.cc.map((c, x) => `<div class="cc" data-x="${x}" style="left:${S.ox + x * CS}px;top:${oy}px;width:${CS}px;height:${TH}px">${c.map(n => `<span>${n}</span>`).join('')}</div>`).join('')
      + S.rc.map((c, y) => `<div class="rc" data-y="${y}" style="left:${ox}px;top:${S.oy + y * CS}px;width:${LW}px;height:${CS}px">${c.map(n => `<span>${n}</span>`).join('')}</div>`).join('')
      + `<div class="grid" id="pGrid" style="left:${S.ox}px;top:${S.oy}px;grid-template-columns:repeat(${W},${CS}px);grid-auto-rows:${CS}px">${'<i></i>'.repeat(W * H)}${W > 5 ? `<div class="ln5" style="left:${5 * CS - 1}px;top:0;width:2px;height:${gh}px"></div><div class="ln5" style="top:${5 * CS - 1}px;left:0;height:2px;width:${gw}px"></div>` : ''}</div>`;
    $('#pPv').style.gridTemplateColumns = `repeat(${W},1fr)`; $('#pPv').innerHTML = '<i></i>'.repeat(W * H);
    $('#pName').innerHTML = S.mode === 'stage' ? `<small>${CH[p.ch].name} · ${CH[p.ch].list.indexOf(p) + 1}번</small><b>${W}×${H} · ???</b>` : `<small>기록 도전 ${S.k + 1}/3</small><b>${W}×${H} · ???</b>`;
    chip('cStgK', S.mode === 'stage' ? '그림' : '판'); chip('cStg', S.mode === 'stage' ? `${ALL.indexOf(p) + 1}` : `${S.k + 1}/3`);
    $('#pHint').disabled = S.mode !== 'stage'; $('#pHint').style.display = S.mode === 'stage' ? '' : 'none';
    $('#pHs').textContent = S.mode === 'stage' ? '틀린 칸을 칠하면 바로 알려 줘요' : `❤ ${RUSH_LIFE}개로 3판 · 남은 ❤도 점수`;
    $('#pTip').style.display = '';
    heart(); bindGrid(); draw();
  }
  function heart() { const n = S.mode === 'stage' ? 3 : RUSH_LIFE; $('#pHeart').textContent = '❤'.repeat(Math.max(0, S.life)) + '♡'.repeat(Math.max(0, n - S.life)); }
  function bindGrid() {
    const gr = $('#pGrid'); let drag = null;
    const cell = e => { const p = PZ.local(e, gr), x = Math.floor(p.x / S.CS), y = Math.floor(p.y / S.CS); return x >= 0 && y >= 0 && x < S.W && y < S.H ? [x, y] : null; };
    const hl = c => { $$('#pBd .hl').forEach(e => e.classList.remove('hl')); if (c) { const r = $(`#pBd .rc[data-y="${c[1]}"]`), k = $(`#pBd .cc[data-x="${c[0]}"]`); r && r.classList.add('hl'); k && k.classList.add('hl'); } };
    gr.addEventListener('pointerdown', e => {
      if (!S || S.won || S.over || S.life <= 0 || S.pauseAt) return; const c = cell(e); if (!c) return; try { gr.setPointerCapture(e.pointerId); } catch (er) {}
      const cur = S.g[c[1]][c[0]], want = S.tool === 'f' ? 1 : 2;
      if (want === 1 && cur === 2) { PZ.toast('✕ 칸이에요 · ✕ 표시로 지우고 칠해요', 1100); PZ.sfx.undo(); }
      drag = { act: cur === want ? 0 : want, ax: null, x0: c[0], y0: c[1] }; hl(c); act(c[0], c[1], drag.act);
    });
    gr.addEventListener('pointermove', e => {
      if (!drag || !S || S.won) return; const c = cell(e); if (!c) return;
      if (drag.ax === null && (c[0] !== drag.x0 || c[1] !== drag.y0)) drag.ax = c[1] === drag.y0 ? 'x' : 'y';
      const x = drag.ax === 'y' ? drag.x0 : c[0], y = drag.ax === 'x' ? drag.y0 : c[1]; hl([x, y]); act(x, y, drag.act);
    });
    const up = () => { drag = null; hl(null); }; gr.addEventListener('pointerup', up); gr.addEventListener('pointercancel', up);
  }
  // a: 0 지우기 · 1 칠하기 · 2 ✕ — 틀린 칸을 칠하면 바로 ✕(빨강) + ❤ 하나. 칠한 칸(1)은 지울 수 없음(정답이라서)
  function act(x, y, a) {
    if (!S || S.won || S.life <= 0) return;
    const cur = S.g[y][x]; if (cur === a || cur === 3 || cur === 1 || a === 1 && cur === 2) return;
    if (a === 1 && !S.R[y][x]) {
      S.g[y][x] = 3; S.life--; S.miss++; heart(); PZ.sfx.bad(); PZ.vib(30); PZ.shake($('#pGrid'));
      if (S.life <= 0) { const s0 = S; setTimeout(() => { if (S === s0) lost(); }, 500); }
    } else if (a === 2 && cur === 0 || a === 0 && cur === 2) { S.g[y][x] = a; PZ.sfx.tap(); }
    else if (a === 1) { S.g[y][x] = 1; PZ.sfx.step((x + y) % 8); }
    else return;
    autoX(); draw(); emit('act'); check();
  }
  // 줄에 칠할 칸을 다 칠했으면 나머지 칸에 ✕ 자동 표시
  function autoX() {
    for (let y = 0; y < S.H; y++) if (S.R[y].every((v, x) => !v || S.g[y][x] === 1)) for (let x = 0; x < S.W; x++) if (S.g[y][x] === 0) S.g[y][x] = 2;
    for (let x = 0; x < S.W; x++) if (S.R.every((r, y) => !r[x] || S.g[y][x] === 1)) for (let y = 0; y < S.H; y++) if (S.g[y][x] === 0) S.g[y][x] = 2;
  }
  function draw() {
    const cells = $$('#pGrid > i'), pv = $$('#pPv i');
    S.g.forEach((r, y) => r.forEach((v, x) => { const el = cells[y * S.W + x]; el.className = v === 1 ? 'f' : v === 2 ? 'x' : v === 3 ? 'x bad' : ''; pv[y * S.W + x].className = v === 1 ? 'f' : ''; }));
    S.rc.forEach((c, y) => { $(`#pBd .rc[data-y="${y}"]`).classList.toggle('done', S.R[y].every((v, x) => !v || S.g[y][x] === 1)); });
    S.cc.forEach((c, x) => { $(`#pBd .cc[data-x="${x}"]`).classList.toggle('done', S.R.every((r, y) => !r[x] || S.g[y][x] === 1)); });
  }
  // 💡 힌트: 아직 안 칠한 정답 칸 하나를 칠해 줌 (별 하나 줄어듦)
  function hint() {
    if (!S || S.mode !== 'stage' || S.won || S.over || S.pauseAt) return;
    const left = []; S.R.forEach((r, y) => r.forEach((v, x) => { if (v && S.g[y][x] !== 1) left.push([x, y]); }));
    if (!left.length) return;
    const [x, y] = left[Math.floor(Math.random() * left.length)];
    S.hints++; S.g[y][x] = 1; autoX(); draw(); PZ.sfx.coin();
    const el = $$('#pGrid > i')[y * S.W + x]; el.classList.add('hint'); setTimeout(() => el.classList.remove('hint'), 1600);
    PZ.toast(`💡 ${y + 1}번째 줄 · ${x + 1}번째 칸`, 1100);
    check();
  }
  function check() {
    if (!S.R.every((r, y) => r.every((v, x) => !v || S.g[y][x] === 1))) return;
    S.won = true; const p = S.p, gr = $('#pGrid'), cells = $$('#pGrid > i'), s0 = S, D = (S.W + S.H) * 35;
    gr.classList.add('reveal'); $('#pTip').style.display = 'none';
    p.rows.forEach((r, y) => [...r].forEach((ch, x) => { const el = cells[y * S.W + x]; setTimeout(() => { el.className = ''; el.style.background = ch === '.' ? '#0b1030' : col(p, ch); }, (x + y) * 35); }));
    setTimeout(() => { if (S !== s0) return; PZ.sfx.win(); PZ.fx.confetti(60); $('#pName').innerHTML = `<small>완성!</small><b>${p.name}</b>`; }, D + 200);
    if (S.mode === 'stage') setTimeout(() => { if (S === s0) stageClear(); }, D + 1300);
    else { S.done += S.W * S.H * 10; prog(true); setTimeout(() => { if (S === s0) rushNext(); }, D + 1100); }
  }

  // ---------- 🖼️ 그림 도감 ----------
  const sel = () => $('#pxSel');
  function closeSel() { const el = sel(); if (el) el.remove(); }
  function select(focus) {
    const g = game(); if (g) g.remove(); S = null; PZ.close(); PZ.coachOff(); PZ.awake(false); PZ.hideTitle(); closeSel(); PZ.race.bar();
    const a = stars(), got = ALL.filter(p => a[p.id] > 0).length, tot = ALL.reduce((t, p) => t + (a[p.id] | 0), 0);
    let cur = ALL.find(p => !(a[p.id] > 0) && chOpen(p.ch, a)); if (focus) cur = focus;
    const L = document.createElement('div'); L.className = 'pz-layer px-sel'; L.id = 'pxSel';
    L.innerHTML = `<div class="pz-top"><button class="pz-ib" data-a="selBack" aria-label="처음 화면">‹</button><div class="tt"><small>PICTURE BOOK</small><b>그림 도감</b></div>
        <div class="pz-chip"><small>모은 그림</small><b>${got}/${ALL.length}</b></div><div class="pz-chip"><small>별</small><b>★${tot}</b></div></div>
      <div class="sc">${CH.map((C, ci) => { const open = chOpen(ci, a), n = chCleared(ci, a);
        return `<div class="ch pz-glass${open ? '' : ' lock'}"><div class="hd"><i>${C.icon}</i><div><b>${C.name}</b><small>${open ? C.sub : `앞 그림 ${CH[ci].need}개를 모으면 열려요`}</small></div><span>${n}<small>/${C.list.length}</small></span></div>
          <div class="g">${C.list.map(p => { const v = a[p.id] | 0;
            return `<button class="s${!open ? ' lock' : ''}${p === cur ? ' cur' : ''}" data-a="selGo" data-id="${p.id}">${v ? art(p) : `<div class="q">${open ? '?' : '🔒'}</div>`}<em>${v ? p.name : `${p.rows[0].length}×${p.rows.length}`}</em><i class="st">${v ? '★'.repeat(v) + '☆'.repeat(3 - v) : ''}</i></button>`; }).join('')}</div></div>`; }).join('')}
      <p class="foot">별은 이 기기에만 저장돼요. 틀린 칸 · 힌트 없이 풀면 ★★★</p></div>
      <div class="bot"><button class="pz-btn cy" data-a="selRush">⏱ 3판 기록 도전 <small>팀 순위</small></button></div>`;
    ST.insertBefore(L, $('.pz-fx'));
    const f = cur && L.querySelector(`.s[data-id="${cur.id}"]`), sc = L.querySelector('.sc');
    if (f) sc.scrollTop = Math.max(0, f.offsetTop - 200);
  }
  PZ.on('selBack', () => home());
  PZ.on('selGo', b => {
    const p = ALL.find(q => q.id === b.dataset.id); if (!p) return;
    if (!chOpen(p.ch, stars())) { PZ.toast(`앞 그림 ${CH[p.ch].need}개를 먼저 모아요`, 1200, true); PZ.sfx.bad(); return; }
    closeSel(); stage(p);
  });
  PZ.on('selRush', () => { closeSel(); rush('solo'); });

  // ---------- 그림 한 판 (도감) ----------
  function stage(p) {
    if (!game()) build();
    game().classList.remove('net');
    S = { mode: 'stage', tool: 'f', life: 3, t0: PZ.now(), over: false, pauseAt: 0 };
    load(p); tools(); PZ.awake(true);
    return S;
  }
  function stageClear() {
    const p = S.p, v = Math.max(1, 3 - S.miss - S.hints), a = stars(), prev = a[p.id] | 0, firstAll = !(prev > 0);
    S.over = true; PZ.awake(false);
    if (v > prev) { a[p.id] = v; PZ.set('st', a); }
    const i = ALL.indexOf(p), nx = ALL[i + 1], open = nx && chOpen(nx.ch, a), newCh = nx && nx.ch !== p.ch && open && !chOpen(nx.ch, Object.assign({}, a, { [p.id]: prev }));
    PZ.modal(`${art(p, 'big')}<h2>${p.name} 완성!</h2><div class="stars">${'★'.repeat(v)}${'☆'.repeat(3 - v)}</div>
      <p>${PZ.fmtT(PZ.now() - S.t0)} · 틀린 칸 ${S.miss}개${S.hints ? ` · 힌트 ${S.hints}번` : ''}${firstAll ? '<br><b style="color:var(--gold)">🖼️ 도감에 새 그림!</b>' : ''}${newCh ? `<br><b style="color:var(--gold)">🔓 ${CH[nx.ch].name}이 열렸어요!</b>` : ''}</p>
      <div class="row"><button class="pz-btn ghost" data-a="toSel">도감</button>${open ? '<button class="pz-btn hot" data-a="stNext">다음 그림 ▶</button>' : '<button class="pz-btn hot" data-a="stRetry">다시 풀기</button>'}</div>`);
  }
  function lost() {
    if (S.mode !== 'stage') return rushEnd(false);
    S.over = true; PZ.awake(false); PZ.sfx.lose();
    PZ.modal(`<h2>틀린 칸이 3개!</h2><p>줄 숫자를 다시 천천히 세어 봐요.<br>헷갈리면 <b style="color:var(--gold)">💡 힌트</b>를 써도 돼요.</p><div class="row"><button class="pz-btn ghost" data-a="toSel">도감</button><button class="pz-btn hot" data-a="stRetry">이 그림 다시</button></div>`);
  }
  PZ.on('toSel', () => select(S && S.p));
  PZ.on('stRetry', () => { if (S && S.p) { PZ.close(); stage(S.p); } });
  PZ.on('stNext', () => { if (!S || !S.p) return; const nx = ALL[ALL.indexOf(S.p) + 1]; PZ.close(); if (nx) stage(nx); else select(); });

  // ---------- ⏱ 3판 기록 도전 (혼자 · 대결) ----------
  function rushList(seed) { const r = PZ.mkRnd(seed); return CH.map(c => c.list[Math.floor(r() * c.list.length)]); }
  function rush(mode, seed) {
    if (!game()) build();
    game().classList.toggle('net', mode === 'race');
    S = { mode, list: rushList(seed || PZ.seed()), k: 0, tool: 'f', life: RUSH_LIFE, done: 0, t0: PZ.now(), over: false, pauseAt: 0 };
    load(S.list[0]); tools(); PZ.awake(true); prog(true);
    if (mode === 'solo') PZ.banner('기록 도전!', '5×5 · 8×8 · 10×10 세 판', 1100);
  }
  function rushNext() {
    if (S.k + 1 < S.list.length) { S.k++; load(S.list[S.k]); prog(true); PZ.banner(`${S.k + 1}번째 판`, `${S.W}×${S.H}`, 900); return; }
    rushEnd(true);
  }
  function rushScore(all) { const sec = (PZ.now() - S.t0) / 1000; return S.done + (all ? Math.max(0, Math.round(RUSH_SEC - sec)) * 10 + Math.max(0, S.life) * 200 : 0); }
  function rushEnd(all) {
    if (S.over) return; S.over = true; PZ.awake(false);
    const sc = rushScore(all), t = PZ.now() - S.t0;
    if (S.mode === 'race') { PZ.race.finish(-sc, `${PZ.fmt(sc)}점 · ${all ? PZ.clock(t) : `${S.k}판`}`); return; }
    const nb = PZ.best(sc); if (nb) { PZ.fx.confetti(); PZ.cheer(.4); PZ.sfx.win(); } else if (!all) PZ.sfx.lose();
    PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/${all ? 'bk-win' : 'bk-cheer'}.webp)"></div><h2>${all ? '3판 완성!' : '❤를 다 썼어요'}</h2><div class="big">${PZ.fmt(sc)}점</div>
      <p>${all ? `${PZ.fmtT(t)} · 남은 ❤ ${S.life}개` : `${S.k}판 완성`}${nb ? '<br><b style="color:var(--gold)">🎉 최고 기록!</b>' : ''}</p>
      <p style="font-size:13.5px;color:var(--sub)">점수 = 칸 수 × 10 + 남은 시간(5분에서) × 10 + 남은 ❤ × 200</p>
      <div class="row"><button class="pz-btn ghost" data-a="toSel">도감</button><button class="pz-btn hot" data-a="again">한 판 더</button></div>`);
    PZ.rank.submit(sc);
  }
  PZ.on('again', () => { PZ.close(); rush('solo'); });

  // ---------- 🤝 친구랑 대결 ----------
  function prog(force) { if (!S || S.mode !== 'race') return; const f = S.k + (S.won ? 1 : 0); PZ.race.prog(Math.min(.99, f / 3), `${f}/3판 ${'❤'.repeat(Math.max(0, S.life))}`, { s: S.done }, force); }
  function netOpen(code) {
    PZ.net.open({ title: '그림 퍼즐 대결', min: 2, max: 6,
      rules: '모두 <b>같은 3판</b>(5×5 · 8×8 · 10×10)! ❤ 5개를 나눠 써요. 빨리, 덜 틀리고 풀수록 점수가 커요. <b>점수가 높은 사람</b>이 1등.',
      setup: () => ({ seed: (Math.random() * 4294967295) >>> 0 }),
      onStart: ses => { rush('race', ses.setup.seed); PZ.race.start(ses); prog(true); },
      onLobby: () => { S = null; },
      onExit: () => { S = null; home(); } }, code);
  }

  // ---------- 첫 연습 (처음 한 번) ----------
  const W = {}; const emit = k => { const f = W[k]; if (f) { delete W[k]; f(); } }; const waitFor = k => new Promise(r => { W[k] = r; });
  async function until(fn, s0) { while (S === s0 && !fn()) await waitFor('act'); return S === s0; }
  async function tutorial() {
    const s0 = stage(CH[0].list[0]); S.tut = true;
    await PZ.coach('숫자를 보고 칸을 칠하면 <b>야구 그림</b>이 나와요! 줄 옆 숫자는 <b>이어서 칠할 칸 수</b>예요.', { el: $('#pBd .rc[data-y="0"]'), y: 56 }); if (S !== s0) return;
    PZ.coach('맨 위 줄은 <b>5</b> → 다섯 칸 모두! 손가락으로 <b>쭉 끌어</b> 칠해 봐요.', { y: 56, next: null });
    if (!await until(() => S.g[0].every(v => v === 1), s0)) return;
    PZ.coachOff(); await PZ.sleep(400);
    await PZ.coach('잘했어요! 2번째 · 3번째 줄도 <b>5</b>예요. 똑같이 칠해요.', { y: 56, next: null });
    if (!await until(() => [1, 2].every(y => S.g[y].every(v => v === 1)), s0)) return;
    PZ.coachOff(); await PZ.sleep(300);
    await PZ.coach('위 숫자는 <b>세로줄</b>이에요. 양쪽 끝 세로줄은 <b>3</b>이라 벌써 다 찼어요(숫자가 흐려지고 남은 칸에 ✕). 그래서 4번째 줄 <b>3</b>은 <b>가운데 3칸!</b>', { el: $('#pBd .rc[data-y="3"]'), y: 56 }); if (S !== s0) return;
    PZ.coach('안 칠할 칸은 <b>✕ 표시</b>로 막아 둘 수 있어요. 틀린 칸을 칠하면 ❤ 하나! 끝까지 칠해 볼까요?', { y: 56, next: null });
    if (!await until(() => S.won, s0)) return;
    PZ.coachOff(); PZ.set('tut', 1);
  }

  // ---------- 처음 화면 · 멈춤 ----------
  const HOW = ['줄 옆(가로) · 위(세로) 숫자 = 그 줄에서 <b>이어서 칠할 칸 수</b>.', '「3 1」이면 3칸 칠하고, 한 칸 이상 띄고 1칸.', '안 칠할 칸은 <b>✕ 표시</b>. 손가락으로 쭉 끌어도 돼요. 다 칠한 줄은 숫자가 흐려지고 나머지 칸에 ✕가 자동으로.', '다 칠하면 야구 그림이 짠! 틀린 칸 3개면 다시. 막히면 <b>💡 힌트</b>(별 하나 줄어요).', '⏱ <b>3판 기록 도전</b>으로 팀 순위, 🤝 친구랑은 같은 3판으로 대결!'];
  function home() {
    const g = game(); if (g) g.remove(); closeSel(); S = null; PZ.close(); PZ.coachOff(); PZ.awake(false); PZ.race.bar();
    const b = PZ.get('best', 0), a = stars(), got = ALL.filter(p => a[p.id] > 0).length;
    PZ.title({ key: 'assets/key.webp', en: 'PIXEL LOGIC', ko: '픽셀 그림 퍼즐',
      desc: '숫자를 보고 칸을 칠하면<br><b>야구 그림</b>이 짠! 시간 걱정 없는 논리 퍼즐', best: b || got ? `도감 ${got}/${ALL.length}${b ? ` · 기록 도전 <b>${PZ.fmt(b)}</b>점` : ''}` : '',
      onSolo: () => PZ.get('tut', 0) ? select() : tutorial(), onVs: () => netOpen(''), onHow: () => PZ.how(HOW, () => { PZ.hideTitle(); tutorial(); }) });
  }
  PZ.on('home', home);
  PZ.on('pause', () => {
    if (!S) return; const net = PZ.net.on();
    if (!net && !S.over && !S.pauseAt) S.pauseAt = PZ.now();
    PZ.modal(`<h2>잠깐 멈춤</h2><p>${net ? '대결 중이에요. 나가면 대결이 끝나요.' : '시간도 같이 멈췄어요.'}</p><div class="row"><button class="pz-btn ghost" data-a="${net ? 'netLeave' : S.mode === 'stage' ? 'toSel' : 'home'}">${net ? '대결 나가기' : S.mode === 'stage' ? '도감' : '처음 화면'}</button><button class="pz-btn hot" data-a="resume">계속하기</button></div>`);
    if (!net) $('#pGrid').style.visibility = 'hidden';
  });
  PZ.on('resume', () => { PZ.close(); if (S && S.pauseAt) { S.t0 += PZ.now() - S.pauseAt; S.pauseAt = 0; } const g = $('#pGrid'); if (g) g.style.visibility = ''; });
  function onBack() {
    if (PZ.isOpen()) { if (S && S.pauseAt) PZ.ACT.resume(); else PZ.close(); return true; }
    if (S && !S.over && !S.tut && S.mode !== 'stage') { PZ.ACT.pause(); return true; }
    if (S && S.mode === 'stage') { select(S.p); return true; }
    if (sel()) { home(); return true; }
    if (!PZ.titleOn) { home(); return true; }
    return false;
  }

  // ---------- 시작 ----------
  const room = window.DYNet && DYNet.roomFromUrl();
  if (PZ.demo === '3') { PZ.hideTitle(); const a = {}; ALL.slice(0, 9).forEach((p, i) => { a[p.id] = 3 - (i % 3 === 2 ? 1 : 0); }); PZ.set('st', a); select(); }
  else if (PZ.demo) {
    PZ.hideTitle(); stage(PZ.demo === '2' ? CH[1].list[4] : CH[2].list[0]); S.demo = true; chip('cTime', '1:12');
    if (PZ.demo === '2') { S.R.forEach((r, y) => r.forEach((v, x) => { if (v) S.g[y][x] = 1; })); S.g[0][0] = 0; draw(); setTimeout(() => act(0, 0, 1), 300); }
    else { const fillRows = [3, 4, 5, 6, 0, 9]; S.R.forEach((r, y) => r.forEach((v, x) => { if (v && (x >= 3 && x <= 6 || fillRows.includes(y) && x < 5)) S.g[y][x] = 1; })); S.g[2][1] = 3; S.life = 2; S.miss = 1; autoX(); heart(); draw(); }
  } else { home(); if (room) setTimeout(() => netOpen(room), 300); }
  window.__px = { get S() { return S; }, ALL, CH, act, select, stage, rush, check };
})();
