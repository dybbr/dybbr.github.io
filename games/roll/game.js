// [D44-03] 데굴데굴 미트 (games/roll/game.js) — 투수가 놓은 공을 포수 미트까지 굴려 보내는 물리 퍼즐
//   🪵 판자 모드: 판자를 끌어다 놓고 ⟲ ⟳ 로 기울이기 · ✏️ 선 모드: 손가락으로 길을 그림(잉크 제한). 같은 15단계를 두 모드로
//   별 = 풀이 길 위 별 3개 중 모은 수(💡 힌트를 보면 최대 2). 단계는 levels.js(dev/check.js 가 모두 풀리는지 검사)
//   ⏱ 3단계 기록 도전(팀 순위): 쉬움 · 보통 · 어려움 한 단계씩. 점수 = 단계마다 500 + 별 × 100, 다 풀면 + 남은 시간(4분에서) × 5
//   🤝 친구랑 대결: 같은 3단계(같은 씨앗 · 같은 모드)로 기록 도전, 점수 순. 시험용 주소(?seed ?demo)는 팀 순위 제외 (rank.js)
(function () {
  'use strict';
  const P = window.RollPhys, LV = window.ROLL_LEVELS, CW = P.CW, CH = P.CH, R = P.R, BL = P.BL;
  const RUSH_SEC = 240, MODES = { a: { ko: '판자 놓기', icon: '🪵', sub: '판자를 놓고 기울여요' }, b: { ko: '선 그리기', icon: '✏️', sub: '손가락으로 길을 그려요' } };
  PZ.boot({ id: 'roll', unit: '점', bg: { night: '../homerun/assets/diamond_t.webp' }, onBack });
  const ST = PZ.stage, $ = s => ST.querySelector(s);
  const chip = (id, v) => { const el = ST.querySelector('#' + id); if (el) el.textContent = v; };
  const stars = () => PZ.get('st', { a: {}, b: {} });
  const mode = () => PZ.get('mode', 'a');
  const cleared = (i, a) => a.a[i] != null || a.b[i] != null;   // 값: 별 1~3, 별 없이 통과 = -1
  const open = (i, a) => i === 0 || cleared(i - 1, a) || cleared(i, a);
  let S = null, F = null, raf = 0;

  // ---------- 그림 ----------
  const IMG = {};
  [['ball', '../crossing/assets/ball.webp'], ['m0', '../catch/assets/mitt0.webp'], ['m1', '../catch/assets/mitt1.webp']].forEach(([k, u]) => { const i = new Image(); i.src = u; IMG[k] = i; });
  const ok = i => i && i.complete && i.naturalWidth;
  function line(ctx, s) { ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); ctx.stroke(); }
  function drawWall(ctx, s) {
    ctx.lineCap = 'round';
    if (s[4] === 'b') { ctx.strokeStyle = '#5a3a00'; ctx.lineWidth = 15; line(ctx, s); ctx.strokeStyle = '#ffc21f'; ctx.lineWidth = 11; line(ctx, s); ctx.strokeStyle = '#fff3a0'; ctx.lineWidth = 3; ctx.save(); ctx.translate(0, -2.5); line(ctx, s); ctx.restore(); return; }
    ctx.strokeStyle = '#1c2233'; ctx.lineWidth = 13; line(ctx, s); ctx.strokeStyle = '#8f9bb3'; ctx.lineWidth = 9; line(ctx, s); ctx.strokeStyle = '#d6deec'; ctx.lineWidth = 2; ctx.save(); ctx.translate(0, -2); line(ctx, s); ctx.restore();
  }
  function drawBoard(ctx, s, sel, ghost) {
    ctx.lineCap = 'round';
    if (ghost) { ctx.save(); ctx.setLineDash([7, 6]); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 10; ctx.globalAlpha = .75; line(ctx, s); ctx.restore(); return; }
    if (sel) { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 22; ctx.globalAlpha = .4; line(ctx, s); ctx.globalAlpha = 1; }
    ctx.strokeStyle = '#4a2a0c'; ctx.lineWidth = 14; line(ctx, s); ctx.strokeStyle = '#d9954a'; ctx.lineWidth = 10; line(ctx, s); ctx.strokeStyle = '#f7c98d'; ctx.lineWidth = 2.5; ctx.save(); ctx.translate(0, -2.5); line(ctx, s); ctx.restore();
    if (sel) { ctx.fillStyle = '#ffd23f'; [[s[0], s[1]], [s[2], s[3]]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); }); }
  }
  function drawInk(ctx, l) { if (l.length < 2) return; ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; ctx.shadowColor = '#38e8ff'; ctx.shadowBlur = 10; ctx.strokeStyle = '#e9fbff'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(l[0][0], l[0][1]); l.forEach(p => ctx.lineTo(p[0], p[1])); ctx.stroke(); ctx.restore(); }
  function drawStar(ctx, x, y, r, t) { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 2) * .25); ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 12; ctx.fillStyle = '#ffd23f'; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * .45 : r; ctx.lineTo(Math.cos(a) * k, Math.sin(a) * k); } ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = '#a86a00'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore(); }
  function drawBall(ctx, b, trail) {
    if (trail) { trail.forEach((p, i) => { ctx.globalAlpha = i / trail.length * .35; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p[0], p[1], R * (.4 + i / trail.length * .5), 0, 7); ctx.fill(); }); ctx.globalAlpha = 1; }
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot); ctx.shadowColor = '#0009'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
    if (ok(IMG.ball)) ctx.drawImage(IMG.ball, -R - 1, -R - 1, R * 2 + 2, R * 2 + 2); else { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  function drawMitt(ctx, g, full) { const im = full ? IMG.m1 : IMG.m0; if (ok(im)) { ctx.save(); ctx.shadowColor = '#000a'; ctx.shadowBlur = 10; ctx.drawImage(im, g[0] - 40, g[1] - 30, 80, 78); ctx.restore(); } }

  // ---------- 화면 틀 ----------
  function build(m) {
    const old = $('#game'); if (old) old.remove();
    const L = document.createElement('div'); L.className = 'pz-layer rl'; L.id = 'game';
    L.innerHTML = `<div class="pz-top"><button class="pz-ib" data-a="pause" aria-label="멈춤">‖</button><div class="tt"><small>ROLL TO THE MITT · ${MODES[m].icon} ${MODES[m].ko}</small><b id="cName">데굴데굴 미트</b></div>
        <div class="pz-chip"><small id="cLvK">단계</small><b id="cLv">1</b></div><div class="pz-chip"><small>별</small><b id="cSt">0/3</b></div></div>
      <div class="fld"><canvas></canvas></div><div class="say" id="say"></div>
      <div class="bar">${m === 'a'
        ? '<div class="tray" id="tray"><small>판자</small><i></i><b id="trayN">1</b></div><button class="pz-btn ghost sq" data-a="rotL" id="rotL" aria-label="왼쪽으로 돌리기">⟲</button><button class="pz-btn ghost sq" data-a="rotR" id="rotR" aria-label="오른쪽으로 돌리기">⟳</button>'
        : '<div class="ink"><small id="inkT">잉크</small><i><u id="inkU"></u></i></div><button class="pz-btn ghost sq" data-a="undo" id="undoB" aria-label="마지막 선 지우기">↶</button>'}
        <button class="pz-btn hot go" data-a="play" id="play">▶ 굴리기</button></div>
      <div class="foot"><button data-a="hint" id="hintB">💡 힌트</button><span id="foot"></span><button data-a="clear" id="clrB">🗑 다 치우기</button></div>`;
    ST.insertBefore(L, $('.pz-fx'));
    const el = L.querySelector('.fld'), cv = el.querySelector('canvas'), dpr = Math.min(3, (devicePixelRatio || 1) * (PZ.scale || 1));
    cv.width = CW * dpr; cv.height = CH * dpr; F = { el, cv, ctx: cv.getContext('2d'), dpr };
    input(m);
  }
  const game = () => $('#game');

  // ---------- 한 단계 ----------
  function load(i, o) {
    const m = (o && o.m) || mode();
    if (!game() || game().dataset.m !== m) { build(m); game().dataset.m = m; }
    game().classList.toggle('net', !!(S && S.mode === 'race') || !!(o && o.race));
    const lv = LV[i];
    const keep = o && o.keep && S ? S : null;
    S = Object.assign(keep || {}, { i, lv, m, boards: [], lines: [], cur: null, sel: -1, run: false, done: false, hinted: false, ghost: 0, over: false });
    if (!keep) Object.assign(S, { mode: (o && o.mode) || 'stage', t0: PZ.now(), pauseAt: 0 });
    reset(); chip('cLv', S.mode === 'stage' ? i + 1 : `${S.k + 1}/3`); $('#cLvK').textContent = S.mode === 'stage' ? '단계' : '기록 도전';
    $('#cName').textContent = `${i + 1}. ${lv.n}`;
    say(lv.tip ? `${lv.tip}` : ''); hud();
    run();
  }
  function reset() { S.b = { x: S.lv.ball[0], y: S.lv.ball[1], vx: 0, vy: 0, rot: 0 }; S.run = false; S.got = new Set(); S.trail = []; S.inT = 0; S.still = 0; S.done = false; S.W = null; const p = $('#play'); if (p) { p.textContent = '▶ 굴리기'; p.classList.add('hot'); p.classList.remove('cy'); } }
  let sayT = 0;
  const say = (h, ms = 3800) => { const el = $('#say'); if (!el) return; el.innerHTML = h; el.style.opacity = 1; clearTimeout(sayT); sayT = setTimeout(() => { el.style.opacity = 0; }, ms); };   // 공 출발 자리를 가리지 않게 잠깐만
  function inkUsed() { const len = l => { let L = 0; for (let i = 1; i < l.length; i++) L += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); return L; }; return S.lines.reduce((a, l) => a + len(l), 0) + (S.cur ? len(S.cur) : 0); }
  function hud() {
    if (!S) return; chip('cSt', `${S.got.size}/3`);
    if (S.m === 'a') { const left = S.lv.boards - S.boards.length; $('#trayN').textContent = left; $('#tray').classList.toggle('empty', !left); $('#rotL').disabled = $('#rotR').disabled = S.sel < 0 || S.run; $('#foot').textContent = `판자 ${S.lv.boards}개까지`; }
    else { const k = Math.max(0, 1 - inkUsed() / S.lv.ink); $('#inkU').style.transform = `scaleX(${k})`; $('#inkT').textContent = `잉크 ${Math.round(k * 100)}% 남음`; $('#undoB').disabled = S.run || !S.lines.length; $('#foot').textContent = ''; }
    $('#hintB').disabled = S.run || S.mode !== 'stage'; $('#clrB').disabled = S.run;
  }
  function walls() { const w = P.walls(S.lv); S.boards.forEach(s => w.push([...s, 6])); S.lines.forEach(l => { for (let i = 1; i < l.length; i++) w.push([l[i - 1][0], l[i - 1][1], l[i][0], l[i][1], 6]); }); return w; }   // 선도 판자와 같은 두께로 계산 (판자 풀이가 곧은 선 풀이)
  function tick(dt) {
    if (!S || !S.run || S.done || S.pauseAt) return false;
    if (!S.W) S.W = walls();
    P.step(S.b, S.W, null); const b = S.b;
    if (b.boing) { PZ.tone(520, .12, 'sine', .07, 500); b.boing = 0; b.hit = 0; }
    if (b.hit) { if (b.hit > 260) PZ.sfx.thud(); b.hit = 0; }
    S.lv.st.forEach((s, i) => { if (!S.got.has(i) && Math.hypot(b.x - s[0], b.y - s[1]) < R + 12) { S.got.add(i); PZ.sfx.coin(); PZ.fx.sparks(s[0], s[1] + 54, 14); hud(); } });
    if (P.inCup(b, S.lv.goal)) { if ((S.inT += dt) > .25) { S.done = true; PZ.vib(30); clear(); return false; } } else S.inT = 0;
    if (b.y > CH + 40 || b.x < -40 || b.x > CW + 40) { fail('공이 밖으로 나갔어요'); return false; }
    if (Math.hypot(b.vx, b.vy) < 6) { if ((S.still += dt) > 1.5) { fail('공이 멈췄어요'); return false; } } else S.still = 0;
    if ((S.tc = (S.tc || 0) + 1) % 6 === 0) { S.trail.push([b.x, b.y]); if (S.trail.length > 12) S.trail.shift(); }
  }
  function fail(t) { S.done = true; PZ.sfx.bad(); PZ.toast(t, 1000, true); const s0 = S; setTimeout(() => { if (S === s0 && S.done && !S.over) { reset(); hud(); } }, 1000); }
  function draw(t) {
    if (!F || !S) return; const ctx = F.ctx;
    if (window.D3 && D3.on) { if (!F.off) { F.off = true; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, F.cv.width, F.cv.height); } return; } F.off = false;   // [D53] 3D 화면이 켜져 있으면 view3d.js 가 그림
    ctx.setTransform(F.dpr, 0, 0, F.dpr, 0, 0); ctx.clearRect(0, 0, CW, CH);
    const g = ctx.createLinearGradient(0, 0, 0, CH); g.addColorStop(0, '#0a1440d9'); g.addColorStop(1, '#06102ee6'); ctx.fillStyle = g; ctx.fillRect(0, 0, CW, CH);
    ctx.strokeStyle = '#ffffff0d'; ctx.lineWidth = 1; ctx.beginPath(); for (let x = 0; x <= CW; x += 24) { ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, CH); } for (let y = 0; y <= CH; y += 24) { ctx.moveTo(0, y + .5); ctx.lineTo(CW, y + .5); } ctx.stroke();
    S.lv.w.forEach(s => drawWall(ctx, s));
    if (S.ghost > PZ.now()) S.lv.sol.forEach(s => drawBoard(ctx, s, false, true));
    S.lines.concat(S.cur ? [S.cur] : []).forEach(l => drawInk(ctx, l));
    S.boards.forEach((s, i) => drawBoard(ctx, s, i === S.sel && !S.run));
    if (!S.run) { ctx.save(); ctx.strokeStyle = '#ffffff88'; ctx.setLineDash([4, 4]); ctx.lineDashOffset = -t * 20; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(S.lv.ball[0], S.lv.ball[1], R + 6, 0, 7); ctx.stroke(); ctx.restore(); }
    S.lv.st.forEach((s, i) => { if (!S.got.has(i)) drawStar(ctx, s[0], s[1], 12, t + i); });
    drawMitt(ctx, S.lv.goal, S.done && S.inT > 0);
    drawBall(ctx, S.b, S.run ? S.trail : null);
  }
  function run() {
    cancelAnimationFrame(raf); let last = PZ.now(), acc = 0;
    const f = () => { const n = PZ.now(); acc = Math.min(.1, acc + (n - last) / 1000); last = n; let k = 0; while (acc >= P.DT && k++ < 40) { if (tick(P.DT) === false) { acc = 0; break; } acc -= P.DT; } draw(n / 1000); if (S && S.mode !== 'stage' && !S.over && !S.pauseAt && (S.tk = (S.tk || 0) + 1) % 15 === 0) chip('cSt', `${S.got.size}/3 · ${PZ.clock(PZ.now() - S.t0)}`); raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; }

  // ---------- 손가락 ----------
  function dSeg(x, y, s) { const dx = s[2] - s[0], dy = s[3] - s[1], L2 = dx * dx + dy * dy || 1; let k = ((x - s[0]) * dx + (y - s[1]) * dy) / L2; k = Math.max(0, Math.min(1, k)); return Math.hypot(x - s[0] - dx * k, y - s[1] - dy * k); }
  // 화면 좌표 → 경기장 좌표 (대결 때는 경기장을 조금 줄여 보여 주므로 실제 크기로 나눔)
  function fpos(e, el) { const r = el.getBoundingClientRect(); return { x: (e.clientX - r.left) * CW / r.width, y: (e.clientY - r.top) * CH / r.height }; }
  function nearBall(x, y) { return Math.hypot(x - S.lv.ball[0], y - S.lv.ball[1]) < 30; }
  function input(m) {
    const el = F.el; let drag = null;
    const L = e => fpos(e, el);
    el.addEventListener('pointerdown', e => {
      if (!S || S.run || S.over) return; e.preventDefault(); el.setPointerCapture(e.pointerId); const p = L(e);
      if (m === 'a') {
        let best = -1, bd = 24; S.boards.forEach((s, i) => { const d = dSeg(p.x, p.y, s); if (d < bd) { bd = d; best = i; } });
        S.sel = best; if (best >= 0) { drag = { i: best, x: p.x, y: p.y }; PZ.sfx.pick(); } hud(); emit('act');
      } else {
        if (nearBall(p.x, p.y)) return PZ.toast('공 바로 옆은 그릴 수 없어요', 900, true);
        if (inkUsed() >= S.lv.ink) return PZ.toast('잉크를 다 썼어요 · ↶ 로 지워요', 1000, true);
        S.cur = [[p.x, p.y]];
      }
    });
    el.addEventListener('pointermove', e => {
      if (!S) return; const p = L(e);
      if (drag) { const s = S.boards[drag.i], dx = p.x - drag.x, dy = p.y - drag.y; s[0] += dx; s[2] += dx; s[1] += dy; s[3] += dy; drag.x = p.x; drag.y = p.y; $('#tray').classList.toggle('drop', p.y > CH); }
      if (S.cur) { const l = S.cur[S.cur.length - 1]; if (Math.hypot(p.x - l[0], p.y - l[1]) > 7 && inkUsed() < S.lv.ink && !nearBall(p.x, p.y)) { S.cur.push([p.x, p.y]); hud(); } }
    });
    const up = () => {
      if (drag) { const s = S.boards[drag.i]; if ((s[1] + s[3]) / 2 > CH) { S.boards.splice(drag.i, 1); S.sel = -1; PZ.sfx.undo(); } drag = null; $('#tray').classList.remove('drop'); hud(); emit('act'); }
      if (S && S.cur) { if (S.cur.length > 1) { S.lines.push(S.cur); PZ.sfx.pick(); } S.cur = null; hud(); emit('act'); }
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    if (m === 'a') {
      $('#tray').addEventListener('pointerdown', e => {
        if (!S || S.run || S.over) return; e.preventDefault();
        if (S.boards.length >= S.lv.boards) return PZ.toast('판자를 다 썼어요 · 판자를 아래로 끌면 돌아와요', 1300, true);
        const s = [0, 0, 0, 0]; S.boards.push(s); S.sel = S.boards.length - 1; PZ.sfx.pick();
        const mv = ev => { const p = fpos(ev, el), a = -.3; s[0] = p.x - Math.cos(a) * BL / 2; s[1] = p.y - 44 - Math.sin(a) * BL / 2; s[2] = p.x + Math.cos(a) * BL / 2; s[3] = p.y - 44 + Math.sin(a) * BL / 2; };
        mv(e); hud();
        const end = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); if (S && (s[1] + s[3]) / 2 > CH - 8) { S.boards.splice(S.boards.indexOf(s), 1); S.sel = -1; } hud(); emit('act'); };
        addEventListener('pointermove', mv); addEventListener('pointerup', end); addEventListener('pointercancel', end);
      });
    }
  }
  function rot(a) { if (!S || S.sel < 0 || S.run) return; const s = S.boards[S.sel], cx = (s[0] + s[2]) / 2, cy = (s[1] + s[3]) / 2, ang = Math.atan2(s[3] - s[1], s[2] - s[0]) + a; Object.assign(s, P.board(cx, cy, ang)); emit('act'); }
  PZ.on('rotL', () => rot(-Math.PI / 12)); PZ.on('rotR', () => rot(Math.PI / 12));
  PZ.on('undo', () => { if (!S || S.run) return; S.lines.pop(); hud(); });
  PZ.on('clear', () => { if (!S || S.run) return; S.boards = []; S.lines = []; S.sel = -1; hud(); });
  PZ.on('hint', () => {
    if (!S || S.run || S.mode !== 'stage') return;
    if (!S.hinted) { S.hinted = true; PZ.toast('💡 노란 점선 자리! (별은 최대 2개)', 1500); } else PZ.toast('💡 한 번 더 보여 줄게요', 900);
    S.ghost = PZ.now() + 3200;
  });
  PZ.on('play', b => {
    if (!S || S.over) return;
    if (S.run) { reset(); hud(); return; }
    S.run = true; S.sel = -1; S.W = null; say('', 0); b.textContent = '■ 멈추기'; b.classList.remove('hot'); b.classList.add('cy'); PZ.sfx.swish(); hud(); emit('play');
  });
  addEventListener('keydown', e => {
    if (!S || PZ.isOpen() || PZ.titleOn) return;
    if (e.key === 'q' || e.key === 'Q') rot(-Math.PI / 12); else if (e.key === 'e' || e.key === 'E') rot(Math.PI / 12);
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); PZ.ACT.play($('#play')); }
  });

  // ---------- 성공 ----------
  function clear() {
    const v = S.hinted ? Math.min(2, S.got.size) : S.got.size;
    PZ.sfx.win(); PZ.fx.confetti(70);
    if (S.mode !== 'stage') return rushClear(v);
    S.over = true; const a = stars(), prev = a[S.m][S.i] | 0, first = !cleared(S.i, a);
    const nv = Math.max(prev, v); a[S.m][S.i] = nv > 0 ? nv : -1;
    PZ.set('st', a); if (S.tut) PZ.set('tut', 1);
    const nx = S.i + 1 < LV.length;
    setTimeout(() => PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/bk-win.webp)"></div><h2>미트에 쏙!</h2><div class="stars">${'★'.repeat(v)}${'☆'.repeat(3 - v)}</div>
      <p>${S.i + 1}단계 「${PZ.esc(S.lv.n)}」 · ${S.m === 'a' ? `판자 ${S.boards.length}개` : `잉크 ${Math.round(inkUsed() / S.lv.ink * 100)}%`}${S.hinted ? ' · 💡 힌트' : ''}${first && nx ? `<br><b style="color:var(--gold)">🔓 ${S.i + 2}단계가 열렸어요!</b>` : ''}${v < 3 ? '<br><span style="font-size:14px;color:var(--sub)">별 3개를 다 지나가는 길을 찾아봐요</span>' : ''}</p>
      <div class="row"><button class="pz-btn ghost" data-a="toSel">단계</button><button class="pz-btn ghost" data-a="retry">다시</button>${nx ? '<button class="pz-btn hot" data-a="next">다음 ▶</button>' : ''}</div>`), 650);
  }
  PZ.on('retry', () => { PZ.close(); if (!S) return; const keep = { b: S.boards.map(s => s.slice()), l: S.lines.map(l => l.slice()) }; load(S.i); S.boards = keep.b; S.lines = keep.l; hud(); });
  PZ.on('next', () => { PZ.close(); if (S) load(S.i + 1); });

  // ---------- 🗺️ 단계 고르기 ----------
  const sel = () => $('#rlSel');
  function closeSel() { const el = sel(); if (el) el.remove(); }
  function select() {
    const g = game(); if (g) g.remove(); stop(); S = null; PZ.close(); PZ.coachOff(); PZ.awake(false); PZ.hideTitle(); closeSel(); PZ.race.bar();
    const a = stars(), m = mode(), tot = ['a', 'b'].reduce((t, k) => t + Object.values(a[k]).reduce((u, v) => u + Math.max(0, v), 0), 0);
    let cur = LV.findIndex((_, i) => open(i, a) && !((a[m][i] | 0) > 0 || a[m][i] === -1)); if (cur < 0) cur = 0;
    const L = document.createElement('div'); L.className = 'pz-layer rl-sel'; L.id = 'rlSel';
    L.innerHTML = `<div class="pz-top"><button class="pz-ib" data-a="selBack" aria-label="처음 화면">‹</button><div class="tt"><small>ROLL TO THE MITT</small><b>단계 고르기</b></div><div class="pz-chip"><small>모은 별</small><b>★${tot}</b></div></div>
      <div class="sc"><div class="mode">${['a', 'b'].map(k => `<button class="${k === m ? 'on' : ''}" data-a="selMode" data-m="${k}">${MODES[k].icon} ${MODES[k].ko}<small>${MODES[k].sub}</small></button>`).join('')}</div>
        <div class="g">${LV.map((lv, i) => { const o = open(i, a), v = a[m][i] | 0;
          return `<button class="s${o ? '' : ' lock'}${i === cur ? ' cur' : ''}" data-a="selGo" data-i="${i}"><b>${i + 1}</b><em>${PZ.esc(lv.n)}</em><i>${v > 0 ? '★'.repeat(v) + '☆'.repeat(3 - v) : v === -1 ? '☆☆☆' : o ? '' : ''}</i></button>`; }).join('')}</div>
        <p class="note">앞 단계를 판자 · 선 어느 쪽으로든 풀면 다음 단계가 열려요.<br>별은 두 모드에 따로 모여요 (이 기기에만 저장).</p></div>
      <div class="bot"><button class="pz-btn cy" data-a="selRush">⏱ 3단계 기록 도전 <small>팀 순위</small></button></div>`;
    ST.insertBefore(L, $('.pz-fx'));
    const f = L.querySelector(`.s[data-i="${cur}"]`), sc = L.querySelector('.sc'); if (f) sc.scrollTop = Math.max(0, f.offsetTop - 260);
  }
  PZ.on('selBack', () => home());
  PZ.on('selMode', b => { PZ.set('mode', b.dataset.m); select(); });
  PZ.on('selGo', b => { const i = +b.dataset.i; if (!open(i, stars())) { PZ.sfx.bad(); return PZ.toast('앞 단계를 먼저 풀어요', 1100, true); } closeSel(); load(i, { mode: 'stage' }); PZ.awake(true); });
  PZ.on('selRush', () => { closeSel(); rush('solo'); });
  PZ.on('toSel', () => select());

  // ---------- ⏱ 3단계 기록 도전 (혼자 · 대결) ----------
  function rushList(seed) { const r = PZ.mkRnd(seed); return [[0, 5], [5, 10], [10, 15]].map(([a, b]) => a + Math.floor(r() * (b - a))); }
  function rush(md, seed, m) {
    if (m) PZ.set('mode', m);
    S = { mode: md, list: rushList(seed || PZ.seed()), k: 0, sc: 0, st: 0, t0: PZ.now(), pauseAt: 0 };
    load(S.list[0], { keep: true, race: md === 'race' }); PZ.awake(true); prog(true);
    if (md === 'solo') PZ.banner('기록 도전!', `${MODES[S.m].icon} ${MODES[S.m].ko} · 쉬움 · 보통 · 어려움`, 1300);
  }
  function rushClear(v) {
    S.sc += 500 + v * 100; S.st += v; S.over = true;
    setTimeout(() => { if (!S || S.mode === 'stage') return; if (S.k + 1 < S.list.length) { S.k++; load(S.list[S.k], { keep: true }); prog(true); PZ.banner(`${S.k + 1}번째 단계`, ['쉬움', '보통', '어려움'][S.k], 900); } else rushEnd(true); }, 900);
    prog(true);
  }
  function rushEnd(all) {
    if (!S || S.ended) return; S.ended = S.over = true; PZ.awake(false);
    const t = PZ.now() - S.t0, sc = S.sc + (all ? Math.max(0, Math.round(RUSH_SEC - t / 1000)) * 5 : 0);
    if (S.mode === 'race') { PZ.race.finish(-sc, `${PZ.fmt(sc)}점 · ${all ? PZ.clock(t) : `${S.k}단계`}`); return; }
    const nb = PZ.best(sc); if (nb) { PZ.fx.confetti(); PZ.cheer(.4); }
    PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/${all ? 'bk-win' : 'bk-cheer'}.webp)"></div><h2>${all ? '3단계 완주!' : '기록 도전 끝'}</h2><div class="big">${PZ.fmt(sc)}점</div>
      <p>${all ? `${PZ.fmtT(t)} · 별 ${S.st}개` : `${S.k}단계 완주`}${nb ? '<br><b style="color:var(--gold)">🎉 최고 기록!</b>' : ''}</p>
      <p style="font-size:13.5px;color:var(--sub)">점수 = 단계마다 500 + 별 × 100, 다 풀면 + 남은 시간(4분에서) × 5</p>
      <div class="row"><button class="pz-btn ghost" data-a="toSel">단계</button><button class="pz-btn hot" data-a="again">한 판 더</button></div>`);
    PZ.rank.submit(sc);
  }
  PZ.on('again', () => { PZ.close(); rush('solo'); });
  function prog(force) { if (!S || S.mode !== 'race') return; const f = S.k + (S.over ? 1 : 0); PZ.race.prog(Math.min(.99, f / 3), `${f}/3단계 ★${S.st}`, { s: S.sc }, force); }

  // ---------- 🤝 친구랑 대결 ----------
  function netOpen(code) {
    PZ.net.open({ title: '데굴데굴 미트 대결', min: 2, max: 6,
      rules: `모두 <b>같은 3단계</b>를 방장이 고른 모드(${MODES[mode()].icon} ${MODES[mode()].ko})로! 미트에 빨리, 별을 많이 모을수록 점수가 커요. <b>점수가 높은 사람</b>이 1등.`,
      setup: () => ({ seed: (Math.random() * 4294967295) >>> 0, m: mode() }),
      onStart: ses => { rush('race', ses.setup.seed, ses.setup.m === 'b' ? 'b' : 'a'); PZ.race.start(ses); prog(true); },
      onLobby: () => { stop(); S = null; },
      onExit: () => { S = null; home(); } }, code);
  }

  // ---------- 첫 연습 (처음 한 번, 판자 모드 1단계) ----------
  const W = {}; const emit = k => { const f = W[k]; if (f) { delete W[k]; f(); } }; const waitFor = k => new Promise(r => { W[k] = r; });
  async function until(fn, s0, k = 'act') { while (S === s0 && !fn()) await waitFor(k); return S === s0; }
  async function tutorial() {
    PZ.set('mode', 'a'); load(0, { mode: 'stage' }); const s0 = S; S.tut = true;
    await PZ.coach('투수가 놓은 공을 <b>포수 미트</b>까지 굴려 보내요! 공은 오른쪽으로 날아가요.', { y: 330 }); if (S !== s0) return;
    PZ.coach('아래 <b>판자 칸</b>을 꾹 눌러 경기장으로 <b>끌어다 놓아요</b>.', { el: $('#tray'), y: 330, next: null });
    if (!await until(() => S.boards.length > 0, s0)) return;
    PZ.coachOff(); await PZ.sleep(300);
    PZ.coach('판자를 끌어 옮기고 <b>⟲ ⟳</b>로 기울여요. 공이 판자에 맞고 <b>왼쪽 미트</b>로 가게! 다 되면 <b>▶ 굴리기</b>.', { el: $('.bar'), y: 300, next: null });
    if (!await until(() => S.run, s0, 'play')) return;
    PZ.coachOff();
  }

  // ---------- 처음 화면 · 멈춤 ----------
  const HOW = ['투수가 놓은 공을 <b>포수 미트</b>까지 굴려 보내요.', '🪵 <b>판자 모드</b>: 아래 판자 칸에서 끌어다 놓고 ⟲ ⟳로 기울여요. 판자를 아래로 끌면 돌아와요.', '✏️ <b>선 모드</b>: 손가락으로 길을 그려요. 잉크는 정해져 있어요.', '<b>▶ 굴리기</b>! 안 되면 ■ 멈추고 고쳐요. 가는 길의 <b>별 3개</b>를 모으면 ★★★', '💡 힌트는 정답 자리를 잠깐 보여 줘요(별 최대 2). ⏱ 기록 도전으로 팀 순위, 🤝 친구와 같은 단계 대결!'];
  function home() {
    const g = game(); if (g) g.remove(); stop(); closeSel(); S = null; PZ.close(); PZ.coachOff(); PZ.awake(false); PZ.race.bar();
    const b = PZ.get('best', 0), a = stars(), n = LV.filter((_, i) => cleared(i, a)).length;
    PZ.title({ key: 'assets/key.webp', en: 'ROLL TO THE MITT', ko: '데굴데굴 미트',
      desc: '판자를 놓거나 선을 그려<br>공을 <b>포수 미트</b>까지 굴려요! 물리 퍼즐', best: n || b ? `${n}/${LV.length}단계${b ? ` · 기록 도전 <b>${PZ.fmt(b)}</b>점` : ''}` : '',
      onSolo: () => PZ.get('tut', 0) ? select() : (PZ.hideTitle(), tutorial()), onVs: () => netOpen(''), onHow: () => PZ.how(HOW, () => { PZ.hideTitle(); tutorial(); }) });
  }
  PZ.on('home', home);
  PZ.on('pause', () => {
    if (!S) return; const net = PZ.net.on();
    if (!net && !S.pauseAt) S.pauseAt = PZ.now();
    PZ.modal(`<h2>잠깐 멈춤</h2><p>${net ? '대결 중이에요. 나가면 대결이 끝나요.' : S.mode === 'stage' ? '공도 같이 멈췄어요.' : '시간도 같이 멈췄어요.'}</p><div class="row"><button class="pz-btn ghost" data-a="${net ? 'netLeave' : S.mode === 'stage' ? 'toSel' : 'rushQuit'}">${net ? '대결 나가기' : S.mode === 'stage' ? '단계' : '그만하기'}</button><button class="pz-btn hot" data-a="resume">계속하기</button></div>`);
  });
  PZ.on('resume', () => { PZ.close(); if (S && S.pauseAt) { S.t0 += PZ.now() - S.pauseAt; S.pauseAt = 0; } });
  PZ.on('rushQuit', () => { PZ.close(); if (S) { S.pauseAt = 0; rushEnd(false); } });
  function onBack() {
    if (PZ.isOpen()) { if (S && S.pauseAt) PZ.ACT.resume(); else PZ.close(); return true; }
    if (S && S.mode !== 'stage' && !S.ended) { PZ.ACT.pause(); return true; }
    if (S && S.mode === 'stage') { select(); return true; }
    if (sel()) { home(); return true; }
    if (!PZ.titleOn) { home(); return true; }
    return false;
  }

  // ---------- 시작 ----------
  const room = window.DYNet && DYNet.roomFromUrl();
  if (PZ.demo === '3') { PZ.hideTitle(); PZ.set('st', { a: { 0: 3, 1: 2, 2: 3, 3: 1, 4: 2 }, b: { 0: 3, 1: 3 } }); PZ.set('mode', 'a'); select(); }
  else if (PZ.demo) {
    PZ.hideTitle(); const m = PZ.demo === '2' ? 'b' : 'a', i = PZ.demo === '2' ? 5 : 2; PZ.set('mode', m); load(i, { mode: 'stage' });
    if (m === 'a') { S.boards = S.lv.sol.map(s => s.slice()); S.sel = 0; }
    else S.lines = S.lv.sol.map(s => { const o = []; for (let k = 0; k <= 8; k++) o.push([s[0] + (s[2] - s[0]) * k / 8, s[1] + (s[3] - s[1]) * k / 8 + Math.sin(k / 8 * Math.PI) * 5]); return o; });
    S.run = true; S.W = walls(); for (let k = 0; k < 240 * 1.0; k++) { P.step(S.b, S.W, null); S.lv.st.forEach((s, q) => { if (Math.hypot(S.b.x - s[0], S.b.y - s[1]) < R + 12) S.got.add(q); }); if (k % 6 === 0) { S.trail.push([S.b.x, S.b.y]); if (S.trail.length > 12) S.trail.shift(); } }
    S.done = true; hud(); const pb = $('#play'); pb.textContent = '■ 멈추기'; pb.classList.replace('hot', 'cy');
  } else { home(); if (room) setTimeout(() => netOpen(room), 300); }
  window.__rl = { get S() { return S; }, LV, P, load, select, rush, walls };
})();
