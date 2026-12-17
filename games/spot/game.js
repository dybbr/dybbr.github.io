// [D45-02] 틀린 그림 찾기 (games/spot/game.js) — 공통 퍼즐 틀 games/pzkit + 그림 엔진 scene.js
//   [D45-06] 도감은 EASY(조립 5장) · NORMAL(조립 고수 3장) · HARD(🎨 일러스트 3장) 탭. 단계마다 첫 장은 열림
//   [D45-05] 🎨 일러스트 그림 24장(illu.js, 도감 맨 위 · 처음부터 열림): 표지 · 키아트 · 관중석 그림 한 장의 안쪽 일부를 고침
//      부캉이 포스터(6곳) → 포스터 가까이(7곳) → 🔥 고수 · 관중석과 구장(8곳, 아주 작음). 기록 도전 · 대결 1 · 3판도 일러스트
//   📖 조립 그림 64장: 5장(맑은 낮 · 라커룸 책상 · 노을 · 밤 · 불꽃 축제) × 8그림. 다른 곳 5 → 6 → 7곳.
//      + 🔥 고수 3장 × 8그림(불꽃 축제에서 4그림 → 고수 1 → 2 → 3 차례로 열림): 살짝 다른 색 · 크기 · 조금 옮기기 · 작은 물건 · 깃발 한 칸, 7 · 8곳. 🔍 크게 보기(2배, 끌어서 이동)
//      같은 그림도 다시 하면 다른 곳이 바뀜. 앞 장에서 4그림을 모으면 다음 장이 열림.
//      별 = 3 − (헛누름 3번마다 1) − 힌트, 최소 1. 시간 제한 없음.
//   ⏱ 3판 기록 도전(팀 순위): 매번 새로 짠 그림 3장, 3분. 헛누름 −3초. 점수 = 찾은 곳 × 100 + (다 찾으면) 남은 초 × 10
//   🤝 친구랑 대결: 같은 씨앗 → 같은 그림 · 같은 틀린 곳으로 기록 도전, 점수 순
//   👫 마주 보고 둘이: 폰 한 대를 식탁에 눕혀 놓고, 위 그림은 상대 쪽으로 뒤집혀서. 먼저 3곳 찾으면 승 (순위 없음)
//   시험: ?demo=1 찾는 중 · 2 다 찾음 창 · 3 도감 · 4 둘이, ?seed=N, ?net=local, window.__sp
(function () {
  'use strict';
  const STAGES = SPOT.STAGES, ORDER = SPOT.ORDER, CH = SPOT.CH, W = SPOT.W, H = SPOT.H, PW = 344, PH = 229, K = PW / W;
  const RUSH_SEC = 180, PEN = 3000, DUO_WIN = 3;
  let S = null;

  PZ.boot({ id: 'spot', unit: '점', bg: { night: '../bubble/assets/bg/night.jpg' }, onBack });
  const ST = PZ.stage, $ = s => ST.querySelector(s), $$ = s => [...ST.querySelectorAll(s)];
  const stars = () => PZ.get('st', {});
  const chCleared = (ci, a) => STAGES.filter(s => s.ch === ci && a[s.id] > 0).length;
  // [D45-06] EASY · NORMAL · HARD 단계마다 첫 장은 열림, 그 뒤는 같은 단계 앞 장에서 4그림 → 다음 장. 이미 한 장은 계속 열림
  const prevCh = ci => { const o = SPOT.CH_ORDER, k = o.indexOf(ci); return k > 0 && CH[o[k - 1]].mode === CH[ci].mode ? o[k - 1] : -1; };
  const chOpen = (ci, a) => !!CH[ci].first || chCleared(ci, a) > 0 || (prevCh(ci) >= 0 && chCleared(prevCh(ci), a) >= (CH[ci].need || 4));
  const MODES = SPOT.MODES, modeOf = st => MODES.find(m => m.id === CH[st.ch].mode) || MODES[0];   // 앞 장에서 4그림 → 다음 장 (🔥 고수도 불꽃 축제 다음으로 이어짐). 이미 한 장은 계속 열림
  const chip = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  const dots = (n, k) => '<i class="on"></i>'.repeat(k) + '<i></i>'.repeat(Math.max(0, n - k));

  // ---------- 그림 한 장 (344×229 자리에 720×480 캔버스) ----------
  //   (그림 위에 「원래 그림 · 다른 곳 찾기」 글자를 얹었더니 그림을 가려서 없앰 — 위 · 아래 어느 쪽을 눌러도 되므로 구분이 필요 없음)
  function pic(parent, top, cls) {
    const el = document.createElement('div'); el.className = 'pic ' + (cls || ''); el.style.top = top + 'px';
    el.innerHTML = `<div class="vw"><canvas width="${W}" height="${H}"></canvas></div><div class="load"><i></i>그림 준비 중…</div>`;
    parent.append(el); return el;
  }
  function clearPic(el) { el.querySelectorAll('.ring, .hintc, .miss, .freeze').forEach(e => e.remove()); if (!el.querySelector('.load')) el.insertAdjacentHTML('beforeend', '<div class="load"><i></i>그림 준비 중…</div>'); }
  function paint(el, sc) { const g = el.querySelector('canvas').getContext('2d'); if (sc instanceof HTMLCanvasElement) g.drawImage(sc, 0, 0); else SPOT.draw(g, sc); const l = el.querySelector('.load'); if (l) l.remove(); }
  const toPic = (e, el, rot) => { const p = PZ.local(e, el); let x = p.x, y = p.y; if (rot) { x = PW - x; y = PH - y; } else if (Z.on) { x = Z.x + x / Z.s; y = Z.y + y / Z.s; } return { x: x / K, y: y / K, px: x, py: y }; };
  // ---------- 🔍 크게 보기: 두 그림을 같이 2배로, 끌어서 같이 움직임 (누르기는 손을 뗄 때) ----------
  const Z = { on: false, s: 2, x: 0, y: 0 };
  function zoomApply() {
    Z.x = Math.max(0, Math.min(PW - PW / Z.s, Z.x)); Z.y = Math.max(0, Math.min(PH - PH / Z.s, Z.y));
    [P1, P2].forEach(el => { if (!el) return; vw(el).style.transform = Z.on ? `scale(${Z.s}) translate(${-Z.x}px, ${-Z.y}px)` : ''; el.classList.toggle('zoom', Z.on); });
    const b = document.getElementById('sZoom'); if (b) { b.innerHTML = Z.on ? '🔍 작게' : '🔍 크게'; b.classList.toggle('on', Z.on); }
  }
  function zoomSet(on, cx, cy) { Z.on = on; if (on) { Z.x = (cx == null ? PW / 2 : cx) - PW / Z.s / 2; Z.y = (cy == null ? PH / 2 : cy) - PH / Z.s / 2; } zoomApply(); }
  PZ.on('sZoom', () => { zoomSet(!Z.on); PZ.sfx.pick(); });
  let drag = null;
  function bindPic(el) {
    el.addEventListener('pointerdown', e => { if (!Z.on) return tap(e, el); drag = { x: e.clientX, y: e.clientY, zx: Z.x, zy: Z.y, mv: false }; try { el.setPointerCapture(e.pointerId); } catch (er) {} });
    el.addEventListener('pointermove', e => { if (!drag) return; const s = PZ.scale || 1, dx = (e.clientX - drag.x) / s, dy = (e.clientY - drag.y) / s; if (!drag.mv && Math.hypot(dx, dy) > 8) drag.mv = true; if (drag.mv) { Z.x = drag.zx - dx / Z.s; Z.y = drag.zy - dy / Z.s; zoomApply(); } });
    el.addEventListener('pointerup', e => { const d = drag; drag = null; if (d && !d.mv) tap(e, el); });
    el.addEventListener('pointercancel', () => { drag = null; });
  }
  const vw = el => el.querySelector('.vw') || el;
  function ring(el, g, cls) { const r = document.createElement('div'); r.className = 'ring ' + (cls || ''); const R = g.r * K; Object.assign(r.style, { left: g.cx * K - R + 'px', top: g.cy * K - R + 'px', width: R * 2 + 'px', height: R * 2 + 'px' }); vw(el).append(r); }
  function miss(el, x, y) { const m = document.createElement('div'); m.className = 'miss'; m.textContent = '✕'; m.style.left = x + 'px'; m.style.top = y + 'px'; vw(el).append(m); setTimeout(() => m.remove(), 1000); }
  // 힌트: 틀린 곳 "근처"를 점선 원으로 (정확한 자리는 살짝 비켜서)
  function hintAt(el, g, seed) { const r = document.createElement('div'); r.className = 'hintc'; const R = Math.max(44, g.r * 1.5) * K, q = PZ.mkRnd(seed), ox = (q() - .5) * R * .7, oy = (q() - .5) * R * .5; Object.assign(r.style, { left: g.cx * K + ox - R + 'px', top: g.cy * K + oy - R + 'px', width: R * 2 + 'px', height: R * 2 + 'px' }); vw(el).append(r); setTimeout(() => r.remove(), 2400); }
  // 장면 짜기 → 그림 불러오기 → (불러온 그림의 실제 비율로) 다시 짜기 → 틀린 곳
  //   🎨 일러스트 그림(st.ill): 원본 한 장 → 미리 골라 둔 곳 중 씨앗으로 뽑아 고침 (sc · b 가 캔버스)
  async function makeStage(st, seed) {
    if (st.ill) { const a = await ILLU.base(st.ill), e = ILLU.pick(st.ill, seed, st.n, st.lv); return { sc: a, b: ILLU.render(a, e), regs: ILLU.regsOf(e) }; }
    let sc = SPOT.scene(st); await SPOT.load(sc); sc = SPOT.scene(st); await SPOT.load(sc); const d = SPOT.diffs(sc, seed, st.n, st.lv); return { sc, b: d.b, regs: d.regs }; }

  // ---------- 화면 틀 (혼자 · 기록 도전 · 대결) ----------
  let P1 = null, P2 = null;
  function build() {
    const L = document.createElement('div'); L.className = 'pz-layer sp'; L.id = 'game';
    L.innerHTML = `<div class="pz-top"><button class="pz-ib" data-a="pause" aria-label="멈춤">‖</button><div class="tt"><small>SPOT THE DIFFERENCE</small><b>틀린 그림 찾기</b></div>
        <div class="pz-chip"><small>찾은 곳</small><b id="cF">0/5</b></div><div class="pz-chip"><small id="cTk">시간</small><b id="cT">0:00</b></div></div>
      <div class="info"><span id="sName"></span><div class="dots" id="sDots"></div></div>
      <div class="tbar" id="sBar"><i></i></div>
      <div class="tools"><button class="pz-btn ghost" id="sHint" data-a="sHint">💡 힌트 <small>별 −1</small></button><button class="pz-btn ghost" id="sZoom" data-a="sZoom">🔍 크게</button><button class="pz-btn ghost" id="sSkip" data-a="sSkip">🔄 다른 곳</button></div>
      <div class="tip" id="sTip">위 · 아래 그림에서 <b>다른 곳</b>을 찾아 톡! 어느 그림을 눌러도 돼요</div>
      <div class="res" id="sRes"></div><button class="pz-btn hot sp-back" data-a="stCard">🏆 결과 다시 보기</button>`;
    ST.insertBefore(L, $('.pz-fx'));
    P1 = pic(L, 86); P2 = pic(L, 323);
    [P1, P2].forEach(bindPic);
  }
  const game = () => $('#game');
  setInterval(() => {
    if (!S || S.over || S.pauseAt || S.demo || !S.t0 || S.mode === 'duo' || (S.mode !== 'stage' && (S.loading || S.won))) return;
    if (S.mode === 'stage') { if (!S.won) chip('cT', PZ.clock(PZ.now() - S.t0)); return; }
    const left = RUSH_SEC * 1000 - (PZ.now() - S.t0 + S.pen); chip('cT', PZ.clock(left));
    const b = $('#sBar i'); if (b) b.style.transform = `scaleX(${Math.max(0, left / (RUSH_SEC * 1000))})`;
    if (left <= 0) rushEnd(false);
  }, 200);

  // 한 장 깔기 (모든 모드 공통)
  async function load(st, seed) {
    const s0 = S; S.loading = true; S.st = st; S.regs = null; S.won = false; if (Z.on) zoomSet(false);
    clearPic(P1); clearPic(P2);
    const c = CH[st.ch];
    const md = modeOf(st); $('#sName').innerHTML = `<em class="md ${md.id}">${md.en}</em>` + (S.mode === 'stage' ? `${c.icon} <b>${c.name}</b> · ${st.no}번` : `${c.icon} <b>${S.k + 1}/3판</b> · ${c.name}`);
    $('#sDots').innerHTML = dots(st.n, 0); chip('cF', `0/${st.n}`);
    const g = await makeStage(st, seed); if (S !== s0) return false;
    Object.assign(S, g, { loading: false });
    paint(P1, g.sc); paint(P2, g.b); $('#sDots').innerHTML = dots(g.regs.length, 0); chip('cF', `0/${g.regs.length}`);
    if (S.mode === 'stage') S.t0 = PZ.now(); else if (!S.t0) S.t0 = PZ.now(); else if (S.loadAt) { S.pen -= PZ.now() - S.loadAt; S.loadAt = 0; }   // 기록 도전: 다 찾은 뒤 · 그림 불러오는 동안은 시간 안 감
    return true;
  }
  function tap(e, el) {
    if (!S || !S.regs || S.won || S.over || S.pauseAt || S.mode === 'duo') return;
    const p = toPic(e, el), k = SPOT.hit(S.regs, p.x, p.y);
    if (k >= 0) found(k, el);
    else { S.miss++; miss(el, p.px, p.py); PZ.sfx.bad(); PZ.vib(30);
      if (S.mode !== 'stage') { S.pen += PEN; PZ.toast('−3초', 600, true); }
      else if (S.miss % 3 === 0) PZ.toast('헛누름 3번 → 별 하나 줄어요', 1100, true);
      emit('miss'); }
  }
  function found(k, el) {
    const g = S.regs[k]; g.got = true; ring(P1, g); ring(P2, g); PZ.sfx.ok(); PZ.vib(15);
    if (!Z.on) PZ.fx.sparks(el.offsetLeft + g.cx * K, el.offsetTop + g.cy * K, 14);
    const n = S.regs.filter(r => r.got).length; $('#sDots').innerHTML = dots(S.regs.length, n); chip('cF', `${n}/${S.regs.length}`);
    if (S.mode !== 'stage') { S.found++; prog(); }
    emit('found');
    if (n === S.regs.length) { S.won = true; const s0 = S; PZ.sfx.win(); PZ.fx.confetti(60); if (Z.on) zoomSet(false);
      if (S.mode === 'stage') setTimeout(() => { if (S === s0) stageClear(); }, 900);
      else { S.loadAt = PZ.now() + 1100; setTimeout(() => { if (S === s0) rushNext(); }, 1100); } }
  }
  // 💡 힌트 (도감만): 아직 못 찾은 곳 근처를 점선 원으로
  PZ.on('sHint', () => {
    if (!S || S.mode !== 'stage' || !S.regs || S.won || S.pauseAt) return;
    const left = S.regs.filter(r => !r.got); if (!left.length) return;
    const g = left[S.hints % left.length]; S.hints++; hintAt(P1, g, S.hints); hintAt(P2, g, S.hints); if (Z.on) zoomSet(true, g.cx * K, g.cy * K); PZ.sfx.coin(); PZ.toast('💡 이 근처를 잘 봐요', 1000);
  });
  // 🔄 이 그림 그대로, 틀린 곳만 새로 (도감)
  PZ.on('sSkip', () => { if (!S || S.mode !== 'stage' || S.loading) return; stage(S.st); });

  // ---------- 📖 그림 도감 ----------
  const THUMB = {};
  async function thumb(st) {
    if (THUMB[st.id]) return THUMB[st.id];
    if (st.ill) { const a = await ILLU.base(st.ill), c = document.createElement('canvas'); c.width = 180; c.height = 120; c.getContext('2d').drawImage(a, 0, 0, 180, 120); return (THUMB[st.id] = c); }
    let sc = SPOT.scene(st); await SPOT.load(sc); sc = SPOT.scene(st);
    const c = document.createElement('canvas'); c.width = 180; c.height = 120; const g = c.getContext('2d'); g.scale(.25, .25); SPOT.draw(g, sc);
    return (THUMB[st.id] = c);
  }
  const sel = () => $('#spSel');
  function closeSel() { const el = sel(); if (el) el.remove(); }
  function select(focus) {
    const g = game(); if (g) g.style.display = 'none'; const d = $('#duo'); if (d) d.remove();
    S = null; PZ.close(); PZ.coachOff(); PZ.awake(false); PZ.hideTitle(); closeSel(); PZ.race.bar();
    const a = stars(), got = STAGES.filter(s => a[s.id] > 0).length, tot = STAGES.reduce((t, s) => t + (a[s.id] | 0), 0);
    let mode = focus ? modeOf(focus).id : PZ.get('mode', '') || 'easy'; if (!MODES.some(m => m.id === mode)) mode = 'easy';
    const inMode = ORDER.filter(s => CH[s.ch].mode === mode);
    let cur = inMode.find(s => !(a[s.id] > 0) && chOpen(s.ch, a)); if (focus) cur = focus;
    const L = document.createElement('div'); L.className = 'pz-layer sp-sel ' + mode; L.id = 'spSel';
    L.innerHTML = `<div class="pz-top"><button class="pz-ib" data-a="selBack" aria-label="처음 화면">‹</button><div class="tt"><small>PICTURE BOOK</small><b>그림 도감</b></div>
        <div class="pz-chip"><small>찾은 그림</small><b>${got}/${STAGES.length}</b></div><div class="pz-chip"><small>별</small><b>★${tot}</b></div></div>
      <div class="tabs">${MODES.map(m => { const ss = ORDER.filter(s => CH[s.ch].mode === m.id); return `<button class="tab ${m.id}${m.id === mode ? ' on' : ''}" data-a="selMode" data-m="${m.id}"><b>${m.en}</b><small>${m.ko} · ${ss.filter(s => a[s.id] > 0).length}/${ss.length}</small></button>`; }).join('')}</div>
      <div class="sc"><p class="mdesc">${MODES.find(m => m.id === mode).desc}</p>${SPOT.CH_ORDER.filter(ci => CH[ci].mode === mode).map(ci => { const C = CH[ci], open = chOpen(ci, a), n = chCleared(ci, a);
        return `<div class="ch pz-glass${open ? '' : ' lock'}"><div class="hd"><i>${C.icon}</i><div><b>${C.name}</b><small>${open ? C.sub : `앞 장에서 ${C.need || 4}그림을 찾으면 열려요`}</small></div><span>${n}<small>/8</small></span></div>
          <div class="g">${STAGES.filter(s => s.ch === ci).map(s => { const v = a[s.id] | 0;
            return `<button class="s${open ? '' : ' lock'}${s === cur ? ' cur' : ''}" data-a="selGo" data-id="${s.id}"><div class="th">${open ? '' : '<b>🔒</b>'}</div><em>${s.no}</em><i class="st">${v ? '★'.repeat(v) + '☆'.repeat(3 - v) : ''}</i></button>`; }).join('')}</div></div>`; }).join('')}
      <p class="foot">별은 이 기기에만 저장돼요. 같은 그림도 다시 하면 <b>다른 곳</b>이 바뀌어요</p></div>
      <div class="bot"><button class="pz-btn cy" data-a="selRush">⏱ 기록 도전 <small>팀 순위</small></button><button class="pz-btn gold" data-a="selDuo">👫 둘이서</button></div>`;
    ST.insertBefore(L, $('.pz-fx'));
    const f = cur && L.querySelector(`.s[data-id="${cur.id}"]`), sc = L.querySelector('.sc');
    if (f) sc.scrollTop = Math.max(0, f.closest('.ch').offsetTop - 60);
    // 열린 장만 작은 그림을 그림 (잠긴 장은 그림을 안 불러와서 가볍게)
    (async () => { for (const b of L.querySelectorAll('.s:not(.lock)')) { const st = STAGES.find(s => s.id === b.dataset.id), c = await thumb(st); if (!sel()) return; const t = b.querySelector('.th'); const k = document.createElement('canvas'); k.width = 180; k.height = 120; k.getContext('2d').drawImage(c, 0, 0); t.append(k); } if (PZ.demo === '3') document.title = 'done'; })();
  }
  PZ.on('selBack', () => home());
  PZ.on('selMode', b => { PZ.set('mode', b.dataset.m); PZ.sfx.pick(); select(); });
  PZ.on('selGo', b => {
    const st = STAGES.find(s => s.id === b.dataset.id); if (!st) return;
    if (!chOpen(st.ch, stars())) { PZ.toast(`앞 장에서 ${CH[st.ch].need || 4}그림을 먼저 찾아요`, 1300, true); PZ.sfx.bad(); return; }
    closeSel(); stage(st);
  });
  PZ.on('selRush', () => { closeSel(); rush('solo'); });
  PZ.on('selDuo', () => { closeSel(); duo(); });

  // ---------- 그림 한 판 (도감) ----------
  function show(mode) {
    if (!game()) build(); const g = game(); g.style.display = ''; g.className = 'pz-layer sp ' + mode; $('#sRes').innerHTML = '';
    P1.style.visibility = ''; P2.style.visibility = '';   // [D45-07] 멈춤 창에서 「도감 · 처음 화면」으로 나가면 숨긴 그림이 그대로 남아, 다음 그림이 배경만 보이던 것
    const st = mode === 'stage';
    $('#sHint').style.display = st ? '' : 'none'; $('#sSkip').style.display = st ? '' : 'none'; if (Z.on) zoomSet(false); $('#sBar').style.display = st ? 'none' : '';
    chip('cTk', st ? '시간' : '남은 시간'); chip('cT', st ? '0:00' : PZ.clock(RUSH_SEC * 1000)); $('#sBar i').style.transform = '';
    const race = mode.includes('race'); P1.style.top = race ? '102px' : '86px'; P2.style.top = race ? '337px' : '323px';
    $('#sTip').innerHTML = st ? '위 · 아래 그림에서 <b>다른 곳</b>을 찾아 톡! 어느 그림을 눌러도 돼요' : '헛누름은 <b>−3초</b> · 3장을 3분 안에! · 🔍 크게 보면 끌어서 움직여요';
  }
  function stage(st, seed) {
    show('stage');
    S = { mode: 'stage', st, miss: 0, hints: 0, over: false, pauseAt: 0, t0: 0 };
    load(st, seed || PZ.seed()); PZ.awake(true);
    return S;
  }
  function stageClear() {
    const st = S.st, v = Math.max(1, 3 - Math.floor(S.miss / 3) - S.hints), a = stars(), prev = a[st.id] | 0;
    S.over = true; PZ.awake(false);
    if (v > prev) { a[st.id] = v; PZ.set('st', a); }
    const i = ORDER.indexOf(st), nx = ORDER[i + 1], open = nx && chOpen(nx.ch, a), newCh = nx && nx.ch !== st.ch && open && !chOpen(nx.ch, Object.assign({}, a, { [st.id]: prev }));
    const unlock = !newCh && STAGES.some(s => s.ch > st.ch && chOpen(s.ch, a) && !chOpen(s.ch, Object.assign({}, a, { [st.id]: prev }))) ? STAGES.find(s => s.ch > st.ch && chOpen(s.ch, a) && !chOpen(s.ch, Object.assign({}, a, { [st.id]: prev }))) : null;
    const nc = newCh ? nx.ch : unlock ? unlock.ch : -1;
    const extra = `${!prev ? '<b>📖 도감에 새 그림!</b>' : ''}${nc >= 0 ? `<b>🔓 ${CH[nc].icon} ${CH[nc].name}이 열렸어요!</b>` : ''}`;
    const sum = `${PZ.fmtT(PZ.now() - S.t0)} · 헛누름 ${S.miss}번${S.hints ? ` · 힌트 ${S.hints}번` : ''}`;
    const btns = `<button class="pz-btn ghost" data-a="toSel">도감</button><button class="pz-btn ghost" data-a="stRetry">다시</button>${open ? '<button class="pz-btn hot" data-a="stNext">다음 ▶</button>' : ''}`;
    const card = peek => `${peek ? '<button class="sp-peek" data-a="stPeek">👀 그림 보기</button>' : ''}<div class="hero" style="background-image:url(../crossing/assets/bk-win.webp)"></div><h2>${S.regs.length}곳 다 찾았어요!</h2><div class="stars">${'★'.repeat(v)}${'☆'.repeat(3 - v)}</div>
      <p>${sum}${extra ? '<br>' + extra.replace(/<b>/g, '<b style="color:var(--gold)">').replace('</b><b', '</b><br><b') : ''}</p>
      <div class="row">${btns}</div>
      <p style="font-size:12.5px;color:var(--sub);margin-top:8px">「다시」 하면 같은 그림에서 <b style="color:var(--gold)">다른 곳</b>이 바뀌어요</p>`;
    // [D39-01] 다 찾은 뒤 결과 창이 그림을 가리던 것 — 시안 A 아래 띠 · B 그림 보기 버튼 · C 잠깐 크게 → 아래 띠로 접힘 (?rv=A|B|C, 시안 비교용)
    const bar = () => {
      const R = $('#sRes'); R.innerHTML = `<div class="rt"><b>${S.regs.length}곳 다 찾았어요!</b><span class="st">${'★'.repeat(v)}${'☆'.repeat(3 - v)}</span><small>${sum}</small></div>
        <div class="row">${btns.replace('>다시<', '>다시 <small>다른 곳</small><')}</div>`;
      game().classList.add('done'); if (extra) $('#sName').innerHTML = `<span class="ex">${extra}</span>`;
    };
    const rv = (PZ.QS.get('rv') || 'C').toUpperCase();
    if (rv === 'A') { bar(); PZ.banner(`${S.regs.length}곳 다 찾았어요!`, '★'.repeat(v), 1300); return; }
    if (rv === 'B') { S.card = card(true); PZ.modal(S.card); return; }
    PZ.modal(card(false)); S.fold = setTimeout(() => fold(), 1800);
    function fold() { const ov = $('.pz-ov'); if (!ov.classList.contains('on') || S.mode !== 'stage' || !S.over) return; clearTimeout(S.fold); ov.classList.add('fold'); bar(); setTimeout(() => { ov.classList.remove('on'); setTimeout(() => ov.classList.remove('fold'), 250); }, 380); }
    S.foldNow = fold;
  }
  ST.addEventListener('click', e => { if (e.target.classList && e.target.classList.contains('pz-ov') && S && S.foldNow) S.foldNow(); });   // [D39-01] 어두운 바깥을 누르면 바로 접힘
  PZ.on('stPeek', () => { PZ.close(); game().classList.add('peek'); });
  PZ.on('stCard', () => { game().classList.remove('peek'); if (S && S.card) PZ.modal(S.card); });
  PZ.on('toSel', () => select(S && S.st && S.mode === 'stage' ? S.st : null));
  PZ.on('stRetry', () => { if (S && S.st) { PZ.close(); stage(S.st); } });
  PZ.on('stNext', () => { if (!S || !S.st) return; const nx = ORDER[ORDER.indexOf(S.st) + 1]; PZ.close(); if (nx) stage(nx); else select(); });

  // ---------- ⏱ 3판 기록 도전 (혼자 · 대결) ----------
  function rush(mode, seed) {
    show(mode === 'race' ? 'rush race' : 'rush');
    seed = seed || PZ.seed();
    S = { mode, seed, k: 0, list: [0, 1, 2].map(k => SPOT.randomStage(seed, k)), found: 0, miss: 0, pen: 0, t0: 0, over: false, pauseAt: 0 };
    S.total = S.list.reduce((t, s) => t + s.n, 0);
    load(S.list[0], seed + 11).then(ok => { if (ok && mode === 'solo') PZ.banner('기록 도전!', '그림 3장 · 3분', 1100); prog(true); });
    PZ.awake(true);
    return S;
  }
  function rushNext() {
    if (S.over) return;
    if (S.k + 1 < S.list.length) { S.k++; const s0 = S; load(S.list[S.k], S.seed + 11 + S.k).then(ok => { if (ok && S === s0) PZ.banner(`${S.k + 1}번째 그림`, `다른 곳 ${S.regs.length}개`, 900); }); return; }
    rushEnd(true);
  }
  function rushScore(all) { const left = RUSH_SEC * 1000 - (PZ.now() - S.t0 + S.pen); return S.found * 100 + (all ? Math.max(0, Math.round(left / 1000)) * 10 : 0); }
  function rushEnd(all) {
    if (!S || S.over) return; S.over = true; PZ.awake(false);
    const sc = rushScore(all), t = PZ.now() - S.t0 + S.pen;
    if (S.mode === 'race') { prog(true); PZ.race.finish(-sc, `${PZ.fmt(sc)}점 · ${S.found}곳`); return; }
    const nb = PZ.best(sc); if (nb) { PZ.fx.confetti(); PZ.cheer(.4); PZ.sfx.win(); } else if (!all) PZ.sfx.lose();
    PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/${all ? 'bk-win' : 'bk-cheer'}.webp)"></div><h2>${all ? '3장 다 찾았어요!' : '시간 끝!'}</h2><div class="big">${PZ.fmt(sc)}점</div>
      <p>찾은 곳 ${S.found}/${S.total}${all ? ` · ${PZ.fmtT(t)}` : ''} · 헛누름 ${S.miss}번${nb ? '<br><b style="color:var(--gold)">🎉 최고 기록!</b>' : ''}</p>
      <p style="font-size:13.5px;color:var(--sub)">점수 = 찾은 곳 × 100 + (다 찾으면) 남은 초 × 10</p>
      <div class="row"><button class="pz-btn ghost" data-a="toSel">도감</button><button class="pz-btn hot" data-a="again">한 판 더</button></div>`);
    PZ.rank.submit(sc);
  }
  PZ.on('again', () => { PZ.close(); rush('solo'); });

  // ---------- 🤝 친구랑 대결 ----------
  function prog(force) { if (!S || S.mode !== 'race') return; PZ.race.prog(Math.min(.99, S.found / S.total), `${S.found}곳 · ${S.k + 1}/3장`, { s: S.found }, force); }
  function netOpen(code) {
    PZ.net.open({ title: '틀린 그림 대결', min: 2, max: 6,
      rules: '모두 <b>같은 그림 3장 · 같은 틀린 곳</b>! 3분 안에 빨리 찾아요. 헛누름은 −3초. <b>점수가 높은 사람</b>이 1등.',
      setup: () => ({ seed: (Math.random() * 4294967295) >>> 0 }),
      onStart: ses => { rush('race', ses.setup.seed); PZ.race.start(ses); prog(true); },
      onLobby: () => { S = null; },
      onExit: () => { S = null; home(); } }, code);
  }

  // ---------- 👫 마주 보고 둘이 (폰 한 대) ----------
  let D1 = null, D2 = null;
  function duo(seed) {
    const g = game(); if (g) g.style.display = 'none'; closeSel(); PZ.hideTitle(); PZ.close();
    let L = $('#duo');
    if (!L) {
      L = document.createElement('div'); L.className = 'pz-layer sp-duo'; L.id = 'duo';
      L.innerHTML = `<div class="who top">🔵 파랑 쪽 — 이 그림에서 다른 곳을 톡!</div>
        <div class="mid"><button class="pz-ib" data-a="duoExit" aria-label="나가기">✕</button><div class="sc bl p2s">파랑 <b id="dS2">0</b></div><div class="dots" id="dDots"></div><div class="sc r">빨강 <b id="dS1">0</b></div><button class="pz-ib" data-a="duoHelp" aria-label="하는 법">?</button></div>
        <div class="who bot">🔴 빨강 쪽 — 이 그림에서 다른 곳을 톡!</div>`;
      ST.insertBefore(L, $('.pz-fx'));
      D2 = pic(L, 36, 'p2'); D1 = pic(L, 355, '');
      D2.addEventListener('pointerdown', e => duoTap(e, D2, 1)); D1.addEventListener('pointerdown', e => duoTap(e, D1, 0));
    }
    seed = seed || PZ.seed();
    const st = SPOT.randomStage(seed, Math.floor(PZ.mkRnd(seed)() * 3)); st.n = 5;
    S = { mode: 'duo', sc2: [0, 0], fz: [0, 0], won: false, over: false, st, seed }; const s0 = S;
    clearPic(D1); clearPic(D2); chip('dS1', 0); chip('dS2', 0); $('#dDots').innerHTML = dots(5, 0);
    makeStage(st, seed + 5).then(g2 => { if (S !== s0) return; Object.assign(S, g2); paint(D2, g2.sc); paint(D1, g2.b); $('#dDots').innerHTML = dots(g2.regs.length, 0); });
    PZ.awake(true);
    return S;
  }
  function duoTap(e, el, who) {
    if (!S || S.mode !== 'duo' || !S.regs || S.won) return; if (PZ.now() < S.fz[who]) return;
    const p = toPic(e, el, who === 1), k = SPOT.hit(S.regs, p.x, p.y);
    if (k >= 0) {
      const g = S.regs[k]; g.got = true; S.sc2[who]++; ring(D1, g, who ? 'b' : 'r'); ring(D2, g, who ? 'b' : 'r'); PZ.sfx.ok(); PZ.vib(15);
      chip('dS1', S.sc2[0]); chip('dS2', S.sc2[1]); $('#dDots').innerHTML = dots(S.regs.length, S.regs.filter(r => r.got).length);
      if (S.sc2[who] >= DUO_WIN || S.regs.every(r => r.got)) { S.won = true; duoEnd(); }
    } else {
      miss(el, p.px, p.py); PZ.sfx.bad(); PZ.vib(30); S.fz[who] = PZ.now() + 2000;
      const f = document.createElement('div'); f.className = 'freeze'; f.innerHTML = '<b>2초 쉬어요</b>'; el.append(f); setTimeout(() => f.remove(), 2000);
    }
  }
  function duoEnd() {
    const w = S.sc2[0] === S.sc2[1] ? -1 : S.sc2[0] > S.sc2[1] ? 0 : 1; PZ.sfx.win(); PZ.fx.confetti(80); PZ.cheer(.4); PZ.awake(false);
    const name = ['🔴 빨강', '🔵 파랑'];
    setTimeout(() => PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/bk-win.webp)"></div><h2>${w < 0 ? '비겼어요!' : name[w] + ' 승리!'}</h2><div class="big">${S.sc2[0]} : ${S.sc2[1]}</div>
      <p>빨강 ${S.sc2[0]}곳 · 파랑 ${S.sc2[1]}곳</p><div class="row"><button class="pz-btn ghost" data-a="duoExit">나가기</button><button class="pz-btn hot" data-a="duoAgain">한 판 더</button></div>`), 700);
  }
  const DUO_HOW = ['폰을 <b>식탁에 눕혀 놓고 마주 앉아요</b>. 위 그림은 파랑, 아래 그림은 빨강 차지!', '<b>내 쪽 그림</b>에서 상대 그림과 <b>다른 곳</b>을 먼저 톡하면 1점.', '틀리게 누르면 <b>2초 동안</b> 못 눌러요.', '5곳 중 <b>3곳을 먼저</b> 찾으면 이겨요!'];
  PZ.on('duoAgain', () => { PZ.close(); duo(); });
  PZ.on('duoExit', () => { PZ.close(); const d = $('#duo'); if (d) d.remove(); S = null; select(); });
  PZ.on('duoHelp', () => PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/bk-cheer.webp)"></div><h2>👫 마주 보고 둘이</h2><div class="pz-how">${DUO_HOW.map((s, i) => `<div class="st"><i>${i + 1}</i><p>${s}</p></div>`).join('')}</div><div class="row"><button class="pz-btn hot" data-a="close">알겠어요!</button></div>`));

  // ---------- 첫 연습 (처음 한 번) ----------
  const WT = {}; const emit = k => { const f = WT[k]; if (f) { delete WT[k]; f(); } }; const waitFor = k => new Promise(r => { WT[k] = r; });
  async function tutorial() {
    const s0 = stage(ORDER[0], 20261214); S.tut = true;
    while (S === s0 && !S.regs) await PZ.sleep(100); if (S !== s0) return;
    await PZ.coach(`위는 <b>원래 그림</b>, 아래는 <b>몇 군데가 바뀐 그림</b>이에요. 다른 곳이 <b>${S.regs.length}개</b> 숨어 있어요!`, { el: P2, y: 400, pad: 2, round: 14 }); if (S !== s0) return;
    const g = S.regs[0]; hintAt(P1, g, 1); hintAt(P2, g, 1);
    PZ.coach('점선 동그라미 근처를 잘 봐요. 다른 곳을 찾으면 <b>어느 그림이든</b> 톡!', { y: 20, next: null });
    while (S === s0 && !S.regs.some(r => r.got)) await waitFor('found'); if (S !== s0) return;
    PZ.coachOff(); await PZ.sleep(500);
    await PZ.coach('찾았어요! 노란 동그라미가 생겼죠? 남은 곳도 찾아봐요. 막히면 <b>💡 힌트</b>(별이 하나 줄어요).', { y: 20 }); if (S !== s0) return;
    PZ.coachOff(); PZ.set('tut', 1);
  }

  // ---------- 처음 화면 · 멈춤 ----------
  const HOW = ['위 · 아래 두 그림에서 <b>다른 곳</b>을 찾아 톡! 어느 그림을 눌러도 돼요.', '📖 도감 88장은 <b>EASY · NORMAL · HARD</b> 3단계 — 단계마다 첫 장은 바로 열리고, 앞 장에서 4그림을 찾으면 다음 장이 열려요.', '<b>EASY</b> 물건이 통째로 바뀜 · <b>NORMAL</b> 살짝 다른 색 · 크기, 조금 옮긴 물건 · <b>HARD</b> 🎨 일러스트 그림 속 일부만 (지워지거나 · 하나 더 · 색 · 뒤집기 · 크기).', '같은 그림도 다시 하면 <b>다른 곳</b>이 바뀌어요. 마구 누르면 별이 줄어요. 막히면 <b>💡 힌트</b>, 작은 곳은 <b>🔍 크게</b> 보고 끌어서 움직여요.', '⏱ <b>3판 기록 도전</b>으로 팀 순위, 🤝 친구랑 같은 그림 대결, 👫 폰 한 대로 마주 보고 둘이!'];
  function home() {
    const g = game(); if (g) g.style.display = 'none'; const d = $('#duo'); if (d) d.remove(); closeSel(); S = null; PZ.close(); PZ.coachOff(); PZ.awake(false); PZ.race.bar();
    const b = PZ.get('best', 0), a = stars(), got = STAGES.filter(s => a[s.id] > 0).length;
    PZ.title({ key: 'assets/key.webp', en: 'SPOT THE DIFFERENCE', ko: '틀린 그림 찾기',
      desc: '그림 <b>88장</b> · EASY · NORMAL · HARD<br>위아래 그림에서 다른 곳을 찾아 톡', best: b || got ? `도감 ${got}/${STAGES.length}${b ? ` · 기록 도전 <b>${PZ.fmt(b)}</b>점` : ''}` : '',
      onSolo: () => PZ.get('tut', 0) ? select() : tutorial(), onVs: () => netOpen(''), onHow: () => PZ.how(HOW, () => { PZ.hideTitle(); tutorial(); }) });
  }
  PZ.on('home', home);
  PZ.on('pause', () => {
    if (!S || S.mode === 'duo') return; const net = PZ.net.on();   // 둘이서는 시간이 없어 멈춤 없음 (앱 전환 때 멈춤 창이 뜨지 않게)
    if (!net && !S.over && !S.pauseAt) S.pauseAt = PZ.now();
    PZ.modal(`<h2>잠깐 멈춤</h2><p>${net ? '대결 중이에요. 나가면 대결이 끝나요.' : '시간도 같이 멈췄어요.'}</p><div class="row"><button class="pz-btn ghost" data-a="${net ? 'netLeave' : S.mode === 'stage' ? 'toSel' : 'home'}">${net ? '대결 나가기' : S.mode === 'stage' ? '도감' : '처음 화면'}</button><button class="pz-btn hot" data-a="resume">계속하기</button></div>`);
    if (!net) { P1.style.visibility = 'hidden'; P2.style.visibility = 'hidden'; }
  });
  PZ.on('resume', () => { PZ.close(); if (S && S.pauseAt) { if (S.mode === 'stage') S.t0 += PZ.now() - S.pauseAt; else S.pen -= PZ.now() - S.pauseAt; S.pauseAt = 0; } if (P1) { P1.style.visibility = ''; P2.style.visibility = ''; } });
  function onBack() {
    if (PZ.isOpen()) { if (S && S.pauseAt) PZ.ACT.resume(); else PZ.close(); return true; }
    if (S && S.mode === 'duo') { PZ.ACT.duoExit(); return true; }
    if (S && !S.over && !S.tut && S.mode !== 'stage') { PZ.ACT.pause(); return true; }
    if (S && S.mode === 'stage') { select(S.st); return true; }
    if (sel()) { home(); return true; }
    if (!PZ.titleOn) { home(); return true; }
    return false;
  }

  // ---------- 시작 ----------
  const room = window.DYNet && DYNet.roomFromUrl();
  async function demo() {
    PZ.hideTitle();
    if (PZ.demo === '3') { const a = {}; STAGES.slice(0, 11).forEach((s, i) => { a[s.id] = 3 - (i % 4 === 3 ? 1 : 0); }); PZ.set('st', a); select(); return; }
    if (PZ.demo === '4') { const s = duo(41); while (!s.regs) await PZ.sleep(100); const g = s.regs; [[0, 0], [1, 1], [2, 0]].forEach(([i, w]) => { g[i].got = true; ring(D1, g[i], w ? 'b' : 'r'); ring(D2, g[i], w ? 'b' : 'r'); }); chip('dS1', 2); chip('dS2', 1); $('#dDots').innerHTML = dots(g.length, 3); document.title = 'done'; return; }
    const s = stage(STAGES[+(PZ.QS.get('i') || 0)], 11); S.demo = true; while (!s.regs) await PZ.sleep(100);
    if (PZ.demo === '2') { s.regs.forEach(g => { g.got = true; ring(P1, g); ring(P2, g); }); $('#sDots').innerHTML = dots(s.regs.length, s.regs.length); chip('cF', `${s.regs.length}/${s.regs.length}`); s.t0 = PZ.now() - 41000; s.miss = 1; s.won = true; stageClear(); }
    else { s.regs.slice(0, 2).forEach(g => { g.got = true; ring(P1, g); ring(P2, g); }); $('#sDots').innerHTML = dots(s.regs.length, 2); chip('cF', `2/${s.regs.length}`); chip('cT', '0:24'); }
    document.title = 'done';
  }
  if (PZ.demo) demo(); else { home(); if (room) setTimeout(() => netOpen(room), 300); }
  window.__sp = { get S() { return S; }, STAGES, CH, stage, rush, duo, select, found, SPOT };
})();
