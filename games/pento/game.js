// [D31-01] 싹쓸이 펜토미노 — 게임 (끌어 놓기 · 톡 돌리기 · 줄 지우기 · 점수 · 창)
//   · 규칙은 core.js, 그림은 art.js, 소리는 sfx.js, 설정(슈퍼관리자 옵션)은 config.js
//   · 시안 고르는 동안: ?v=a|b|c 화면 모양 · ?n=10|12|14 판 칸 수 (config.proto 가 true 일 때만)
//   · 시험용: ?seed=N 같은 조각 차례 · ?demo=play|drag|over 차려 놓은 장면 · window.__p (자동 플레이) → 이런 판은 저장 · 팀 순위 제외
(function () {
  'use strict';
  const C = window.PentoCore, A = window.PentoArt, Sfx = window.PentoSfx, CFG = window.PENTO_CONFIG || {};
  const QS = new URLSearchParams(location.search);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const PROTO = !!CFG.proto;
  const QV = QS.get('v'), QN = parseInt(QS.get('n'), 10);
  const P = 'dyp.';
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(P + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(P + k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(P + k); } catch (e) {} }
  };
  // 환경설정에서 고르는 것: 스킨 · 판 칸 수 · 효과음 묶음 (고를 수 있는 목록과 처음 값은 config.js = 슈퍼관리자 옵션)
  const listOf = (v, all, ok) => { const a = (Array.isArray(v) && v.length ? v : all).filter(ok); return a.length ? a : [all[0]]; };
  const pickOf = (list, want, def) => list.indexOf(want) >= 0 ? want : list.indexOf(def) >= 0 ? def : list[0];
  const SKINS = listOf(CFG.skins, ['a', 'b', 'c'], k => !!A.THEMES[k]);
  const SIZES = listOf((CFG.sizes || []).map(n => n | 0), [10, 12, 14], n => n >= 8 && n <= 14);
  const SOUNDS = listOf(CFG.sounds, Object.keys(Sfx.PACKS), k => !!Sfx.PACKS[k]);
  const SKIN_KO = { a: '막내 장난감', b: '야구장', c: '원목' }, SND_DEF = { a: 'toy', b: 'ball', c: 'wood' };
  const SIZE_SUB = { 8: '아주 짧은 판', 10: '큼직 · 짧은 판', 12: '넉넉하게', 14: '촘촘 · 긴 판' };
  let THEME = PROTO && A.THEMES[QV] ? QV : pickOf(SKINS, LS.get('skin', ''), CFG.theme);
  let T = A.THEMES[THEME];
  const N = PROTO && QN ? clamp(QN, 8, 14) : pickOf(SIZES, LS.get('size', 0), CFG.size | 0);
  const SEED = QS.get('seed'), DEMO = QS.get('demo');
  const TEST = !!(SEED || DEMO) || (PROTO && (QV || QN));   // 저장 · 순위에서 빼는 판
  const R = SEED || DEMO ? C.rng(+SEED || 7) : Math.random;
  const MODE = 'n' + N;                               // 팀 순위는 칸 수마다 따로 (공평하게)
  const SAVEK = 'save' + (N === 10 ? '' : N);         // 하던 판도 칸 수마다 따로 저장
  const curSound = () => pickOf(SOUNDS, LS.get('sfx', ''), SND_DEF[THEME]);
  const $ = id => document.getElementById(id);
  const fmt = n => Number(n || 0).toLocaleString('ko-KR');
  const now = () => performance.now();
  const BESTK = 'best' + (N === 10 ? '' : N);

  const bg = $('pBg'), mid = $('pMid'), top = $('pTop'), stage = $('pStage');
  const B = bg.getContext('2d'), M = mid.getContext('2d'), X = top.getContext('2d');
  const ov = $('pOv'), hud = $('pHud'), callEl = $('pCall'), coachEl = $('pCoach'), toastEl = $('pToast');

  // ---------- 상태 ----------
  const S = {
    started: false, over: false, paused: false,
    board: C.empty(N), tray: [null, null, null], bag: [], setNo: 1, used: [],
    score: 0, shown: 0, best: LS.get(BESTK, 0), placed: 0, lines: 0, streak: 0, left: 0, maxStreak: 0,
    runs: 0, bases: [0, 0, 0], uid: 0, sets: 0, hr: 0, perfect: 0, newBest: false
  };
  let L = null;                 // 화면 배치 (기기 픽셀)
  let drag = null, press = null;
  const anims = [];             // 화면 효과 (지워지는 칸 · 알갱이 · 점수 글자 …)
  let tut = LS.get('tut', 0);   // 0·1 연습 안 함 → 2 연습 마침(또는 건너뜀)
  let prac = 0, pracT = null, pracRot = false, pracT0 = 0;   // 처음 하는 사람 연습 단계 (0 = 연습 아님)
  let grayT = 0;

  // ---------- 화면 배치 ----------
  const PADK = .32, TRAYK = 3.65;
  function safe() {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.appendChild(d); const cs = getComputedStyle(d);
    const r = { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 }; d.remove(); return r;
  }
  function layout() {
    const W = window.innerWidth, H = window.innerHeight, sa = safe();
    const D = Math.max(1, Math.min(window.devicePixelRatio || 1, 3, Math.sqrt(3.6e6 / (W * H))));
    const land = W >= H * 1.18;
    const UK = 34 * 10 / N;      // 글자 크기 기준 (판 전체 폭으로 맞춤)
    let cell, u, hudCss;
    if (!land) {
      const availW = W - 12 - sa.l - sa.r; cell = availW / (N + 2 * PADK);
      for (let i = 0; i < 4; i++) { u = clamp(cell / UK, .8, 1.7); const availH = H - sa.t - sa.b - (92 * u + 6) - 16; cell = Math.min(availW / (N + 2 * PADK), availH / (N + 2 * PADK + TRAYK * N / 10), 76 * 10 / N); }
      u = clamp(cell / UK, .8, 1.7);
    } else {
      const HUDK = 4.3 * N / 10, TRW = 3.7 * N / 10;
      cell = Math.min((H - 20 - sa.t - sa.b) / (N + 2 * PADK), (W - 20 - 28 - sa.l - sa.r) / (N + 2 * PADK + TRW + HUDK), 76 * 10 / N);
      u = clamp(cell / (40 * 10 / N), .78, 1.5);
    }
    const s = Math.max(8, Math.floor(cell * D)), Pd = Math.round(s * PADK), Sd = s * N, panel = Sd + 2 * Pd, g = Math.round(8 * D);
    const qd = s * N / 10;       // 판 폭의 1/10 — 받침대 · 글자는 판 칸 수가 늘어도 이 크기 그대로 (손가락으로 잡기 쉽게)
    let px, py, tray, ts;
    if (!land) {
      const hudH = Math.round((92 * u + 6) * D), trayH = Math.round(TRAYK * qd);
      const free = H * D - (sa.t + sa.b) * D - hudH - panel - g - trayH - g;
      px = Math.round((W * D - panel) / 2); py = Math.round(sa.t * D + hudH + Math.max(0, free) * .45);
      tray = { x: px, y: py + panel + g, w: panel, h: trayH, dir: 'row' };
      ts = Math.min(.64 * N / 10, (tray.w / 3 - .25 * qd) / (5 * s), (tray.h - .3 * qd) / (5 * s));
      hudCss = { x: px / D, y: py / D - (92 * u + 6), w: panel / D, h: 92 * u };
    } else {
      const hudW = Math.round(4.3 * N / 10 * s), trayW = Math.round(3.7 * N / 10 * s), gg = Math.round(14 * D), total = hudW + gg + panel + gg + trayW;
      const x0 = Math.round((W * D - total) / 2); px = x0 + hudW + gg; py = Math.round((H * D - panel) / 2 + (sa.t - sa.b) * D / 2);
      tray = { x: px + panel + gg, y: py, w: trayW, h: panel, dir: 'col' };
      ts = Math.min(.64 * N / 10, (tray.w - .5 * qd) / (5 * s), (tray.h / 3 - .2 * qd) / (5 * s));
      hudCss = { x: x0 / D, y: py / D, w: hudW / D, h: panel / D };
    }
    const bottom = py + panel;
    const gap = clamp(H * D - 6 * D - (bottom - Pd + .3 * s), .35 * qd, 1.3 * qd);
    const cellChanged = !L || L.cell !== s;
    L = { W: Math.round(W * D), H: Math.round(H * D), dpr: D, cell: s, N, pad: Pd, bx: px + Pd, by: py + Pd, S: Sd, panel, px, py, tray, ts, land, gap, u };
    [bg, mid, top].forEach(c => { if (c.width !== L.W || c.height !== L.H) { c.width = L.W; c.height = L.H; } });
    if (cellChanged) A.clear();
    const st = document.documentElement.style;
    st.setProperty('--u', u.toFixed(3)); st.setProperty('--hx', hudCss.x + 'px'); st.setProperty('--hy', hudCss.y + 'px'); st.setProperty('--hw', hudCss.w + 'px'); st.setProperty('--hh', hudCss.h + 'px');
    st.setProperty('--bx', px / D + 'px'); st.setProperty('--by', py / D + 'px'); st.setProperty('--bs', panel / D + 'px');
    document.body.classList.toggle('pLand', land);
    coachEl.style.top = (land ? (py + panel) / D - 46 * u : tray.y / D - 30 * u) + 'px';
    coachEl.style.left = (land ? (px + panel / 2) / D : W / 2) + 'px';
    A.board(B, THEME, L); drawMid();
  }
  function slotRect(i) {
    const t = L.tray;
    return t.dir === 'row' ? { x: t.x + t.w * i / 3, y: t.y, w: t.w / 3, h: t.h } : { x: t.x, y: t.y + t.h * i / 3, w: t.w, h: t.h / 3 };
  }
  function slotAt(x, y) {
    const t = L.tray, m = L.cell * .4;
    if (x < t.x - m || y < t.y - m || x > t.x + t.w + m || y > t.y + t.h + m) return -1;
    return clamp(Math.floor(t.dir === 'row' ? (x - t.x) / (t.w / 3) : (y - t.y) / (t.h / 3)), 0, 2);
  }

  // ---------- 조각 ----------
  function mkPiece(ch, cells, born) { return { ch, ci: C.LETTERS.indexOf(ch), cells: cells || C.spawn(ch, R), lk: C.LETTER_K[ch], born: born || 0, rotT: 0, fitNow: true, fitAny: true, hidden: false }; }
  function refill() {
    const t = now();
    for (let i = 0; i < 3; i++) { if (!S.bag.length) S.bag = C.bag(R); S.tray[i] = mkPiece(S.bag.pop(), null, t + i * 80); }
    checkFits();
  }
  function checkFits() {
    S.tray.forEach(p => { if (!p) return; p.fitNow = C.canPlace(S.board, N, p.cells); p.fitAny = p.fitNow || (CFG.rotate !== false && C.canPlaceAny(S.board, N, p.cells)); });
  }
  function rotatePiece(p) {
    if (CFG.rotate === false) return false;
    const before = C.key(p.cells); p.cells = C.rot(p.cells);
    if (C.key(p.cells) === before) return false;      // X 조각은 돌려도 그대로
    p.rotT = now(); return true;
  }
  function rotateSlot(i) {
    const p = S.tray[i]; if (!p || p.hidden) return;
    if (rotatePiece(p)) { Sfx.play('rot'); Sfx.vib(8); checkFits(); if (prac) { pracRot = true; pracT0 = now(); coach(); } save(); }
    else { Sfx.play('tap'); p.rotT = now() - 60; }
  }

  // ---------- 판 그리기 (놓인 조각) ----------
  function fragments() {
    const seen = new Uint8Array(N * N), out = [];
    for (let i = 0; i < N * N; i++) {
      const c0 = S.board[i]; if (!c0 || seen[i]) continue;
      const cells = [], st = [i]; seen[i] = 1;
      while (st.length) {
        const j = st.pop(), x = j % N, y = (j / N) | 0; cells.push({ x, y, k: S.board[j].k });
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(d => { const X2 = x + d[0], Y2 = y + d[1]; if (X2 < 0 || Y2 < 0 || X2 >= N || Y2 >= N) return; const q = Y2 * N + X2; if (!seen[q] && S.board[q] && S.board[q].id === c0.id) { seen[q] = 1; st.push(q); } });
      }
      out.push({ cells, ci: c0.ci });
    }
    return out;
  }
  // [D53-02] 3D 화면이면 판 · 조각 · 터지는 칸은 view3d.js 가 그림 (미리보기 테 · 글자 · 손가락만 여기서). V3.list = 이번 장에 그릴 조각들
  const on3 = () => !!(window.D3 && D3.on), V3 = { mid: 0, list: [], clear: null, N, C, fragments: () => fragments(), drawTop: t => drawTop(t), get HERO() { return HERO; }, get theme() { return THEME; }, get T() { return T; }, get gray() { return !!(S.over && grayT); } };
  function drawMid() {
    V3.mid++; if (!L) return; M.clearRect(0, 0, L.W, L.H); if (on3()) return;
    const s = L.cell, gray = S.over && grayT;
    const list = fragments().map(f => { const bb = A.bbox(f.cells), fr = A.fragment(THEME, f.cells, s, { ci: f.ci, lk: C.LETTER_K[C.LETTERS[f.ci]], gray }); return { fr, x: L.bx + bb.x0 * s - fr.m, y: L.by + bb.y0 * s - fr.m }; });
    list.forEach(o => M.drawImage(o.fr.under, o.x, o.y));
    list.forEach(o => M.drawImage(o.fr.face, o.x, o.y));
  }

  // ---------- 위 캔버스 (받침대 조각 · 끄는 조각 · 미리보기 · 효과) ----------
  const ease = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const back = t => { t = clamp(t, 0, 1); const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  function spriteOf(p, gray) { return A.sprite(THEME, p.cells, L.cell, { ci: p.ci, lk: p.lk, gray }); }
  function liftShadow(sp) {
    if (sp.lift) return sp.lift; const c = document.createElement('canvas'); c.width = sp.w; c.height = sp.h; const x = c.getContext('2d');
    x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = L.cell * .28; x.shadowOffsetX = 10000; x.drawImage(sp.face, -10000, 0); return (sp.lift = c);
  }
  function drawPiece(p, cx, cy, k, alpha, ang, gray, lifted) {
    if (on3()) { V3.list.push({ p, cx, cy, k, ang, gray, lifted }); return; }
    const sp = spriteOf(p, gray), z = C.size(p.cells), w = z.w * L.cell, h = z.h * L.cell;
    X.save(); X.translate(cx, cy); if (ang) X.rotate(ang); X.scale(k, k); X.globalAlpha = alpha;
    if (lifted) { X.globalAlpha = alpha * .6; X.drawImage(liftShadow(sp), -w / 2 - sp.m + L.cell * .16, -h / 2 - sp.m + L.cell * .42); X.globalAlpha = alpha; }
    X.drawImage(sp.one, -w / 2 - sp.m, -h / 2 - sp.m);
    X.restore();
  }
  function rotBadge(cx, cy, r, a, strong) {
    X.save(); X.translate(cx, cy); X.globalAlpha = a;
    X.fillStyle = strong ? T.ui.accent : 'rgba(255,255,255,.92)'; X.shadowColor = 'rgba(0,0,0,.35)'; X.shadowBlur = r * .5; X.shadowOffsetY = r * .12;
    X.beginPath(); X.arc(0, 0, r, 0, 7); X.fill(); X.shadowColor = 'transparent';
    const col = strong ? T.ui.accentInk : '#3a4252', R2 = r * .46, a0 = -2.5, a1 = 1.1;   // 시계 방향 둥근 화살표
    X.strokeStyle = col; X.fillStyle = col; X.lineWidth = r * .2; X.lineCap = 'round';
    X.beginPath(); X.arc(0, 0, R2, a0, a1); X.stroke();
    const ex = Math.cos(a1) * R2, ey = Math.sin(a1) * R2, tx = -Math.sin(a1), ty = Math.cos(a1), nx = Math.cos(a1), ny = Math.sin(a1), hh = r * .42, hw = r * .34;
    X.beginPath(); X.moveTo(ex + tx * hh, ey + ty * hh); X.lineTo(ex + nx * hw, ey + ny * hw); X.lineTo(ex - nx * hw, ey - ny * hw); X.closePath(); X.fill();
    X.restore();
  }
  function drawTop(t) {
    X.clearRect(0, 0, L.W, L.H); V3.list.length = 0;
    const s = L.cell;
    // 놓을 자리 미리보기 + 지워질 줄
    if (drag && drag.snap) {
      const sn = drag.snap, pulse = .5 + .5 * Math.sin(t / 130);
      X.save();
      const glow = (x, y, w, h) => { A.rr(X, x + s * .03, y + s * .03, w - s * .06, h - s * .06, s * .16); X.fillStyle = 'rgba(' + T.ui.glow + ',' + (.26 + .16 * pulse) + ')'; X.fill(); X.lineWidth = Math.max(2, s * .07); X.strokeStyle = 'rgba(255,255,255,' + (.75 + .25 * pulse) + ')'; X.stroke(); };
      sn.lines.rows.forEach(r => glow(L.bx, L.by + r * s, L.S, s));
      sn.lines.cols.forEach(c => glow(L.bx + c * s, L.by, s, L.S));
      X.restore();
      const sp = !on3() && spriteOf(drag.p); if (!sp) V3.list.push({ p: drag.p, ghost: 1, gx: sn.gx, gy: sn.gy });
      if (sp) X.save(), X.globalAlpha = .5, X.drawImage(sp.face, L.bx + sn.gx * s - sp.m, L.by + sn.gy * s - sp.m), X.restore();
      X.save(); X.lineWidth = Math.max(1.5, s * .05); X.strokeStyle = 'rgba(' + T.ui.ghost + ',.95)'; X.beginPath();
      drag.p.cells.forEach(c => { const x = L.bx + (sn.gx + c.x) * s, y = L.by + (sn.gy + c.y) * s; X.rect(x + s * .06, y + s * .06, s * .88, s * .88); }); X.stroke(); X.restore();
    }
    // 받침대 조각
    for (let i = 0; i < 3; i++) {
      const p = S.tray[i]; if (!p || p.hidden || (drag && drag.p === p)) continue;
      const r = slotRect(i), cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      let k = L.ts; if (t < p.born) continue; k *= back((t - p.born) / 260);
      const rt = (t - p.rotT) / 150, ang = rt < 1 ? -(1 - ease(rt)) * Math.PI / 2 : 0;
      const dead = S.started && !p.fitAny;
      if (press && press.i === i) k *= 1.06;
      drawPiece(p, cx, cy, k, dead ? .55 : 1, ang, dead);
      if (CFG.rotate !== false && p.ch !== 'X' && !dead && S.started && !S.over) {
        const need = !p.fitNow, br = s * (N / 10) * (need ? .34 : .25), a = need ? 1 : .8, bob = need ? 1 + .12 * Math.sin(t / 160) : 1;
        rotBadge(r.x + r.w - br * 1.25, r.y + br * 1.25, br * bob, a, need);
      }
    }
    // 효과
    for (let i = anims.length - 1; i >= 0; i--) { const a = anims[i]; if (t < a.t0) continue; const q = (t - a.t0) / a.dur; if (q >= 1) { anims.splice(i, 1); if (a.done) a.done(); continue; } a.draw(q, t); }
    // 끄는 조각
    if (drag) {
      const d = drag, q = ease((t - d.t0) / 110);
      d.x += (d.tx - d.x) * Math.min(1, .55 + q * .45); d.y += (d.ty - d.y) * Math.min(1, .55 + q * .45);
      const k = L.ts + (1.04 - L.ts) * q, rt = (t - d.p.rotT) / 150, ang = rt < 1 ? -(1 - ease(rt)) * Math.PI / 2 : 0;
      drawPiece(d.p, d.x, d.y, k, d.snap ? .9 : 1, ang, false, true);
    }
    if (drag && drag.fake && drag.touch) {   // 캡처용 손가락 표시
      const rr = s * (N / 10) * .5; X.save(); X.fillStyle = 'rgba(255,255,255,.55)'; X.strokeStyle = 'rgba(0,0,0,.5)'; X.lineWidth = Math.max(2, s * .06); X.beginPath(); X.arc(drag.px, drag.py + rr * .2, rr, 0, 7); X.fill(); X.stroke(); X.restore();
    }
    // 연습: 놓을 빈칸 반짝임 + 손가락 시범 (톡 치기 → 끌어 놓기)
    if (prac && pracT && S.started && !S.paused && S.tray[1] && !S.tray[1].hidden) {
      const pt2 = pracT, pulse = .5 + .5 * Math.sin(t / 170), needRot = pt2.rot && !pracRot;
      if (!(drag && drag.snap)) {
        X.save(); X.lineWidth = Math.max(2, s * .08); X.strokeStyle = 'rgba(255,255,255,' + (.55 + .45 * pulse) + ')'; X.fillStyle = 'rgba(' + T.ui.glow + ',' + (.16 + .2 * pulse) + ')';
        pt2.cells.forEach(c => { A.rr(X, L.bx + c[0] * s + s * .08, L.by + c[1] * s + s * .08, s * .84, s * .84, s * .16); X.fill(); X.stroke(); }); X.restore();
      }
      if (!drag && t > S.tray[1].born + 400) {
        const r = slotRect(1), sx = r.x + r.w / 2, sy = r.y + r.h / 2, qd = s * (N / 10), rr0 = qd * .34;
        let fx = sx, fy = sy, a = 1, rr = rr0;
        if (needRot) { const q = ((t - pracT0) % 1100) / 1100; rr = rr0 * (q < .25 ? 1.35 - q * 1.4 : q < .4 ? 1 + (q - .25) * 2.3 : 1.35); a = q < .1 ? q / .1 : 1; }   // 톡 톡
        else {
          const q = ((t - pracT0) % 2400) / 2400, e = ease(clamp((q - .18) / .5, 0, 1)), xs = pt2.cells.map(c => c[0]), ys = pt2.cells.map(c => c[1]);
          const tx = L.bx + (Math.min.apply(0, xs) + Math.max.apply(0, xs) + 1) / 2 * s, ty = L.by + (Math.min.apply(0, ys) + Math.max.apply(0, ys) + 1) / 2 * s;
          fx = sx + (tx - sx) * e; fy = sy + (ty - sy) * e; a = q < .1 ? q / .1 : q > .82 ? Math.max(0, (1 - q) / .18) : 1; rr = rr0 * (q < .18 ? 1.25 - q : 1);
        }
        X.save(); X.globalAlpha = a * .9; X.fillStyle = 'rgba(255,255,255,.92)'; X.strokeStyle = 'rgba(0,0,0,.45)'; X.lineWidth = Math.max(2, s * .05); X.shadowColor = 'rgba(0,0,0,.4)'; X.shadowBlur = s * .3;
        X.beginPath(); X.arc(fx, fy + qd * .42, rr, 0, 7); X.fill(); X.stroke(); X.restore();
      }
    }
  }

  // ---------- 효과 만들기 ----------
  function popText(text, x, y, size, color, dur) {
    anims.push({ t0: now(), dur: dur || 900, draw(q) {
      const a = q < .15 ? q / .15 : q > .7 ? (1 - q) / .3 : 1, yy = y - ease(q) * L.cell * (N / 10) * 1.1, sc = q < .15 ? .6 + q / .15 * .5 : 1.1 - Math.min(.1, (q - .15));
      X.save(); X.globalAlpha = clamp(a, 0, 1); X.translate(x, yy); X.scale(sc, sc); X.font = '400 ' + size + 'px "PT Title","Black Han Sans",sans-serif'; X.textAlign = 'center'; X.textBaseline = 'middle';
      X.lineJoin = 'round'; X.lineWidth = size * .22; X.strokeStyle = 'rgba(0,0,0,.6)'; X.strokeText(text, 0, 0); X.fillStyle = color || '#fff'; X.fillText(text, 0, 0); X.restore();
    } });
  }
  function burst(x, y, col, n, pow) {
    if (on3()) return;
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * 6.283, v = (Math.random() * .7 + .3) * pow, vx = Math.cos(ang) * v, vy = Math.sin(ang) * v - pow * .5, sz = L.cell * (.08 + Math.random() * .12), rot = Math.random() * 6;
      anims.push({ t0: now(), dur: 520 + Math.random() * 260, draw(q) {
        const px = x + vx * q, py = y + vy * q + pow * 1.3 * q * q;
        X.save(); X.globalAlpha = 1 - q * q; X.translate(px, py); X.rotate(rot + q * 6); X.fillStyle = col; X.fillRect(-sz / 2, -sz / 2, sz, sz); X.fillStyle = 'rgba(255,255,255,.5)'; X.fillRect(-sz / 2, -sz / 2, sz, sz * .35); X.restore();
      } });
    }
  }
  function flashCells(cells, gx, gy) {
    const s = L.cell;
    anims.push({ t0: now(), dur: 240, draw(q) {
      X.save(); X.globalAlpha = (1 - q) * .75; X.fillStyle = '#fff';
      cells.forEach(c => { A.rr(X, L.bx + (gx + c.x) * s - s * .06 * q, L.by + (gy + c.y) * s - s * .06 * q, s + s * .12 * q, s + s * .12 * q, s * .16); X.fill(); }); X.restore();
    } });
  }
  function clearAnim(list, ox, oy) {
    const s = L.cell, t = now(); if (on3() && V3.clear) { V3.clear(list, ox, oy); return; }
    list.forEach(c => {
      const dist = Math.abs(c.x - ox) + Math.abs(c.y - oy), fr = A.fragment(THEME, [{ x: 0, y: 0, k: 9 }], s, { ci: c.ci, lk: -1 });
      const x = L.bx + c.x * s, y = L.by + c.y * s, spin = (Math.random() - .5) * 1.2, col = T.colors[c.ci];
      anims.push({ t0: t + dist * 20, dur: 400, draw(q) {
        if (!this.b && q > .28) { this.b = 1; burst(x + s / 2, y + s / 2, col, 3, s * 1.5); }
        const k = q < .28 ? 1 + q * .5 : Math.max(0, 1.14 * (1 - (q - .28) / .72)), a = q < .28 ? 1 : 1 - (q - .28) / .72;
        X.save(); X.translate(x + s / 2, y + s / 2 - (q > .28 ? (q - .28) * s * .4 : 0)); X.rotate(q > .28 ? spin * (q - .28) : 0); X.scale(k, k); X.globalAlpha = clamp(a, 0, 1);
        X.drawImage(fr.under, -s / 2 - fr.m, -s / 2 - fr.m); X.drawImage(fr.face, -s / 2 - fr.m, -s / 2 - fr.m);
        if (q < .28) { X.globalAlpha = q / .28 * .85; X.fillStyle = '#fff'; A.rr(X, -s / 2, -s / 2, s, s, s * .14); X.fill(); }
        X.restore();
      } });
      // 아직 안 터진 칸은 제자리에 그대로 보이게
      if (dist) anims.push({ t0: t, dur: dist * 20, draw() { X.drawImage(fr.under, x - fr.m, y - fr.m); X.drawImage(fr.face, x - fr.m, y - fr.m); } });
    });
  }
  function sweepAnim(rows, cols) {
    const s = L.cell;
    anims.push({ t0: now(), dur: 420, draw(q) {
      X.save(); X.globalAlpha = (1 - q) * .8; X.fillStyle = 'rgba(' + T.ui.glow + ',1)';
      rows.forEach(r => { const h = s * (1 - q * .7); A.rr(X, L.bx - s * .2 * q, L.by + r * s + (s - h) / 2, L.S + s * .4 * q, h, h / 2); X.fill(); });
      cols.forEach(c => { const w = s * (1 - q * .7); A.rr(X, L.bx + c * s + (s - w) / 2, L.by - s * .2 * q, w, L.S + s * .4 * q, w / 2); X.fill(); });
      X.restore();
    } });
  }
  function call(big, small, lv) {
    const d = document.createElement('div'); d.className = 'pC h' + lv; d.innerHTML = '<b>' + big + '</b>' + (small ? '<span>' + small + '</span>' : '');
    callEl.appendChild(d); setTimeout(() => d.remove(), 1200);
  }
  function shake() { stage.classList.remove('pShake'); void stage.offsetWidth; stage.classList.add('pShake'); }
  let toastTm = 0;
  function toast(msg) { toastEl.textContent = msg; toastEl.hidden = false; clearTimeout(toastTm); toastTm = setTimeout(() => { toastEl.hidden = true; }, 2200); }

  // ---------- 점수판 ----------
  const chips = $('pChips');
  chips.innerHTML = C.LETTERS.split('').map(ch => '<i data-c="' + ch + '">' + ch + '</i>').join('');
  function hudAll() {
    $('pBestV').textContent = fmt(prac ? S.best : Math.max(S.best, S.score));
    $('pRuns').textContent = S.runs;
    ['pB1', 'pB2', 'pB3'].forEach((id, i) => $(id).classList.toggle('on', !!S.bases[i]));
    $('pSetNo').textContent = S.setNo + '세트';
    chips.querySelectorAll('i').forEach(el => el.classList.toggle('on', S.used.indexOf(el.dataset.c) >= 0));
    const st = $('pStreak'); if (S.streak >= 2) { st.textContent = '연속 ' + S.streak + '안타'; st.hidden = false; } else st.hidden = true;
  }
  function tickScore() {
    if (S.shown === S.score) return; const d = S.score - S.shown; S.shown += Math.abs(d) < 3 ? d : Math.round(d * .22) || Math.sign(d);
    $('pScoreV').textContent = fmt(S.shown);
  }
  function bump() { const el = $('pScoreV'); el.classList.remove('pBump'); void el.offsetWidth; el.classList.add('pBump'); }

  // ---------- 놓기 · 줄 지우기 ----------
  function advance(nb) {
    let runs = 0; const b = S.bases;
    for (let i = 2; i >= 0; i--) if (b[i]) { b[i] = 0; if (i + nb >= 3) runs++; else b[i + nb] = 1; }
    if (nb >= 4) runs++; else b[nb - 1] = 1;
    return runs;
  }
  function commit(slot, gx, gy, quiet) {
    const p = S.tray[slot], s = L.cell, id = ++S.uid;
    p.cells.forEach(c => { S.board[(gy + c.y) * N + gx + c.x] = { id, ci: p.ci, k: c.k }; });
    S.tray[slot] = null; S.placed++; S.score += CFG.placePts || 10;
    if (S.used.indexOf(p.ch) < 0) S.used.push(p.ch);
    if (!quiet) { flashCells(p.cells, gx, gy); const el = chips.querySelector('[data-c="' + p.ch + '"]'); if (el) { el.classList.remove('pJust'); void el.offsetWidth; el.classList.add('pJust'); } }
    const z = C.size(p.cells), ox = gx + (z.w - 1) / 2, oy = gy + (z.h - 1) / 2;
    const ln = C.fullLines(S.board, N), n = ln.rows.length + ln.cols.length;
    if (n) {
      const kill = {}; ln.rows.forEach(r => { for (let x = 0; x < N; x++) kill[r * N + x] = 1; }); ln.cols.forEach(c => { for (let y = 0; y < N; y++) kill[y * N + c] = 1; });
      const list = Object.keys(kill).map(i => ({ x: i % N, y: (i / N) | 0, ci: S.board[i].ci }));
      Object.keys(kill).forEach(i => { S.board[i] = null; });
      S.lines += n; S.streak++; S.left = CFG.streakWindow || 3; S.maxStreak = Math.max(S.maxStreak, S.streak);
      const mult = Math.min(CFG.streakMax || 4, 1 + .5 * (S.streak - 1)), nb = Math.min(4, n), runs = advance(nb), full = nb === 4 && runs === 4;
      let pts = Math.round((CFG.linePts || 100) * n * (n + 1) / 2 * mult) + runs * (CFG.runPts || 300);
      S.runs += runs; if (nb === 4) S.hr++;
      const perfect = S.board.every(c => !c);
      if (perfect) { pts += CFG.perfectPts || 2000; S.perfect++; }
      S.score += pts;
      if (!quiet) {
        clearAnim(list, Math.round(ox), Math.round(oy)); sweepAnim(ln.rows, ln.cols);
        const cx = L.bx + (ox + .5) * s, cy = L.by + (oy + .5) * s;
        popText('+' + fmt(pts), clamp(cx, L.bx + s * 1.5, L.bx + L.S - s * 1.5), clamp(cy, L.by + s, L.by + L.S - s), Math.round(s * (N / 10) * (.62 + nb * .08)), T.ui.accent, 1000);
        const names = ['', '안타!', '2루타!', '3루타!', full ? '만루 홈런!' : '홈런!'];
        call(perfect ? '퍼펙트 싹쓸이!' : names[nb], (runs ? runs + '점 득점' : '') + (S.streak >= 2 ? (runs ? ' · ' : '') + '연속 ' + S.streak + '안타 ×' + mult : ''), perfect ? 4 : nb);
        if (perfect) { Sfx.play('fanfare'); Sfx.vib([30, 40, 30, 40, 60]); } else { Sfx.play('clear', n, S.streak); Sfx.vib(nb >= 3 ? [25, 30, 45] : 22); }
        if (nb >= 3 || perfect) shake();
        if ((nb === 4 || perfect) && CFG.cheer !== false) Sfx.cheer(.5);
        bump();
      }
    } else {
      if (S.streak && --S.left <= 0) S.streak = 0;
      if (!quiet) { Sfx.play('place'); Sfx.vib(12); }
    }
    if (prac) { drawMid(); hudAll(); pracAfter(n); return; }   // 연습: 세트 · 다음 조각 · 끝 판정 없이 다음 단계로
    // 12조각 한 세트 완주
    if (S.used.length >= 12) {
      S.sets++; S.setNo++; S.score += CFG.setPts || 500; S.used = [];
      if (!quiet) { setTimeout(() => { call(S.sets + '세트 완주!', '+' + fmt(CFG.setPts || 500), 2); Sfx.play('set'); hudAll(); }, n ? 900 : 150); }
    }
    if (S.tray.every(q => !q)) refill(); else checkFits();
    if (S.score > S.best && !S.newBest && S.best > 0 && !quiet) { S.newBest = true; toast('🎉 내 최고 기록을 넘었어요!'); Sfx.play('record'); }
    drawMid(); hudAll();
    if (!S.tray.some(q => q && q.fitAny)) { S.over = true; if (!quiet) setTimeout(gameOver, n ? 900 : 450); }
    save();
  }

  // ---------- 끌기 ----------
  function pt(e) { return { x: e.clientX * L.dpr, y: e.clientY * L.dpr }; }
  function startDrag(pr, x, y) {
    const p = S.tray[pr.i]; if (!p) { press = null; return; }
    const r = slotRect(pr.i);
    drag = { p, slot: pr.i, pid: pr.pid, touch: pr.touch, x: r.x + r.w / 2, y: r.y + r.h / 2, tx: 0, ty: 0, t0: now(), snap: null, moved: 0, sx: pr.x, sy: pr.y };
    press = null; Sfx.play('pick'); Sfx.vib(6); moveDrag(x, y);
  }
  function moveDrag(x, y) {
    const d = drag, s = L.cell, z = C.size(d.p.cells), h = z.h * s;
    d.moved = Math.max(d.moved, Math.hypot(x - d.sx, y - d.sy));
    d.px = x; d.py = y; d.tx = x; d.ty = d.touch ? y - h / 2 - L.gap : y;
    // 자석: 가장 가까운 놓을 수 있는 자리
    const fx = (d.tx - z.w * s / 2 - L.bx) / s, fy = (d.ty - h / 2 - L.by) / s;
    let best = null, bd = 1e9;
    const x0 = Math.round(fx), y0 = Math.round(fy);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const gx = x0 + dx, gy = y0 + dy; if (!C.fits(S.board, N, d.p.cells, gx, gy)) continue;
      let dist = Math.hypot(gx - fx, gy - fy); if (d.snap && d.snap.gx === gx && d.snap.gy === gy) dist -= .18;   // 지금 자리에 조금 더 붙어 있게
      if (dist < bd) { bd = dist; best = { gx, gy }; }
    }
    if (best && bd <= .82) {
      if (!d.snap || d.snap.gx !== best.gx || d.snap.gy !== best.gy) { best.lines = C.fullLines(S.board, N, d.p.cells, best.gx, best.gy); d.snap = best; if (best.lines.rows.length + best.lines.cols.length) Sfx.vib(5); }
    } else d.snap = null;
  }
  function endDrag(cancel) {
    const d = drag; if (!d) return; drag = null;
    if (!cancel && d.snap) { commit(d.slot, d.snap.gx, d.snap.gy); return; }
    const tap = !cancel && d.moved < 9 * L.dpr && now() - d.t0 < 500;
    // 제자리로 돌아가기
    const r = slotRect(d.slot), p = d.p, fx = d.x, fy = d.y; p.hidden = true;
    anims.push({ t0: now(), dur: 170, draw(q) { const e = ease(q); drawPiece(p, fx + (r.x + r.w / 2 - fx) * e, fy + (r.y + r.h / 2 - fy) * e, 1.04 + (L.ts - 1.04) * e, 1, 0, false, q < .6); }, done() { p.hidden = false; } });
    if (tap) rotateSlot(d.slot); else if (!cancel) { const over = d.tx > L.bx - L.cell && d.tx < L.bx + L.S + L.cell && d.ty > L.by - L.cell && d.ty < L.by + L.S + L.cell; Sfx.play(over ? 'bad' : 'back'); }
  }
  function rotateDrag() {
    if (!drag) return; if (rotatePiece(drag.p)) { Sfx.play('rot'); Sfx.vib(8); checkFits(); drag.snap = null; moveDrag(drag.px, drag.py); if (prac) { pracRot = true; pracT0 = now(); coach(); } }
  }
  const playable = () => S.started && !S.over && !S.paused && ov.hidden;
  top.addEventListener('pointerdown', e => {
    Sfx.unlock(); if (!playable()) return; const q = pt(e);
    if (drag) { if (e.pointerId !== drag.pid) rotateDrag(); return; }
    const i = slotAt(q.x, q.y); if (i < 0 || !S.tray[i] || S.tray[i].hidden) return;
    if (e.pointerType === 'mouse' && e.button === 2) { rotateSlot(i); return; }
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    press = { i, x: q.x, y: q.y, t: now(), pid: e.pointerId, touch: e.pointerType !== 'mouse' };
    try { top.setPointerCapture(e.pointerId); } catch (er) {}
    e.preventDefault();
  });
  top.addEventListener('pointermove', e => {
    if (!L) return; const q = pt(e);
    if (drag && e.pointerId === drag.pid) { moveDrag(q.x, q.y); e.preventDefault(); }
    else if (press && e.pointerId === press.pid && Math.hypot(q.x - press.x, q.y - press.y) > (press.touch ? 7 : 4) * L.dpr) startDrag(press, q.x, q.y);
    else if (!drag && !press && e.pointerType === 'mouse') top.style.cursor = playable() && slotAt(q.x, q.y) >= 0 && S.tray[slotAt(q.x, q.y)] ? 'grab' : 'default';
  });
  const up = e => {
    if (drag && e.pointerId === drag.pid) endDrag(e.type === 'pointercancel');
    else if (press && e.pointerId === press.pid) { const i = press.i; press = null; if (e.type !== 'pointercancel') rotateSlot(i); }
  };
  top.addEventListener('pointerup', up); top.addEventListener('pointercancel', up);
  top.addEventListener('contextmenu', e => { e.preventDefault(); if (drag) rotateDrag(); });
  top.addEventListener('wheel', e => { if (drag) { rotateDrag(); e.preventDefault(); } else if (playable() && L) { const q = pt(e), i = slotAt(q.x, q.y); if (i >= 0) rotateSlot(i); } }, { passive: false });
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { if (!ov.hidden && S.paused) resume(); else if (playable()) pause(); return; }
    if (!playable()) return;
    if (e.key === 'r' || e.key === 'R' || e.key === ' ') { if (drag) rotateDrag(); e.preventDefault(); }
    else if (e.key >= '1' && e.key <= '3') rotateSlot(+e.key - 1);
  });

  // ---------- 저장 (이어서 하기) ----------
  function save() {
    if (TEST || prac) return; if (S.over || !S.started) { LS.del(SAVEK); return; }
    LS.set(SAVEK, { v: 1, n: N, b: S.board.map(c => c ? [c.id, c.ci, c.k] : 0), t: S.tray.map(p => p ? { ch: p.ch, c: p.cells.map(c => [c.x, c.y, c.k]) } : 0), bag: S.bag, setNo: S.setNo, used: S.used,
      score: S.score, placed: S.placed, lines: S.lines, streak: S.streak, left: S.left, maxStreak: S.maxStreak, runs: S.runs, bases: S.bases, uid: S.uid, sets: S.sets, hr: S.hr, perfect: S.perfect });
  }
  function loadSave() {
    if (TEST) return false; const d = LS.get(SAVEK, null);
    if (!d || d.v !== 1 || d.n !== N || !Array.isArray(d.b) || d.b.length !== N * N) return false;
    try {
      S.board = d.b.map(c => c ? { id: c[0], ci: c[1], k: c[2] } : null);
      S.tray = d.t.map(p => p ? mkPiece(p.ch, p.c.map(c => ({ x: c[0], y: c[1], k: c[2] }))) : null);
      S.bag = d.bag || []; S.setNo = d.setNo || 1; S.used = d.used || [];
      ['score', 'placed', 'lines', 'streak', 'left', 'maxStreak', 'runs', 'uid', 'sets', 'hr', 'perfect'].forEach(k => { S[k] = d[k] || 0; });
      S.bases = d.bases || [0, 0, 0]; S.shown = S.score; S.newBest = S.score > S.best;
      if (S.tray.every(p => !p)) return false;
      checkFits(); return S.tray.some(p => p && p.fitAny);
    } catch (e) { return false; }
  }
  const hasSave = () => { if (TEST) return false; const d = LS.get(SAVEK, null); return !!(d && d.v === 1 && d.n === N && d.score > 0); };

  // ---------- 시작 · 끝 ----------
  function reset() {
    S.board = C.empty(N); S.tray = [null, null, null]; S.bag = []; S.setNo = 1; S.used = [];
    S.score = S.shown = S.placed = S.lines = S.streak = S.left = S.maxStreak = S.runs = S.uid = S.sets = S.hr = S.perfect = 0; S.bases = [0, 0, 0];
    S.over = false; S.paused = false; S.newBest = false; grayT = 0; anims.length = 0; drag = press = null;
  }
  function start(cont) {
    Sfx.unlock(); closeOv(); prac = 0; pracT = null;
    if (!(cont && loadSave())) { reset(); refill(); }
    S.over = false; S.started = true; hud.hidden = false; $('pScoreV').textContent = fmt(S.shown);
    S.tray.forEach((p, i) => { if (p) p.born = now() + i * 80; });
    drawMid(); hudAll(); coach(); save();
    try { if (!history.state || !history.state.pg) history.pushState({ pg: 1 }, ''); } catch (e) {}
  }
  function coach() {
    if (!prac || !S.started || !pracT) { coachEl.hidden = true; return; }
    const st = PRAC[prac - 1];
    coachEl.innerHTML = '<b>' + prac + ' / ' + PRAC.length + '</b><span>' + (st.rot && pracRot ? st.say2 : st.say) + '</span><button type="button" id="pSkip">건너뛰기</button>';
    coachEl.hidden = false;
  }

  // ---------- 처음 하는 사람 연습 (3단계 · 점수와 팀 순위에 안 들어감 · 하던 판 저장은 건드리지 않음) ----------
  const PRAC = [
    { say: '조각을 끌어서 빈칸에 놓아요', ch: 'I', cells: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]] },
    { say: '조각을 톡 쳐서 돌려요', say2: '이제 빈칸으로 끌어요', rot: true, ch: 'I', cells: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]] },
    { say: '두 줄을 한 번에 지워 봐요', ch: 'P', cells: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]] }
  ];
  function pracSetup(step) {
    reset(); prac = step; pracRot = false; pracT0 = now(); S.started = true; hud.hidden = false;
    const st = PRAC[step - 1], gap = {}, tg = [];
    const hole = (x, y) => { gap[y * N + x] = 1; tg.push([x, y]); };
    let lines;   // 채워 둘 줄: ['r', 줄] 또는 ['c', 칸]
    if (step === 1) { const r = N - 4, c0 = (N - 5) >> 1; for (let i = 0; i < 5; i++) hole(c0 + i, r); lines = [['r', r]]; }
    else if (step === 2) { const c = N >> 1, r0 = (N - 5) >> 1; for (let i = 0; i < 5; i++) hole(c, r0 + i); lines = [['c', c]]; }
    else { const r = N - 5, c1 = (N >> 1) - 1; hole(c1, r); hole(c1 + 1, r); hole(c1, r + 1); hole(c1 + 1, r + 1); hole(c1, r + 2); lines = [['r', r], ['r', r + 1]]; }
    lines.forEach((ln, li) => { let run = 0, id = 0, ci = 0;
      for (let i = 0; i < N; i++) { const x = ln[0] === 'r' ? i : ln[1], y = ln[0] === 'r' ? ln[1] : i, j = y * N + x;
        if (gap[j]) { run = 0; continue; }
        if (!run || run >= 3 + ((i + li) & 1)) { run = 0; id = ++S.uid; ci = (id * 5 + step * 3 + li * 2) % 12; }
        S.board[j] = { id, ci, k: 5 }; run++; } });
    pracT = { cells: tg, rot: !!st.rot };
    S.tray = [null, mkPiece(st.ch, st.cells.map((q, i) => ({ x: q[0], y: q[1], k: i })), now() + 120), null];
    checkFits(); $('pScoreV').textContent = '0'; drawMid(); hudAll(); coach();
  }
  function pracStart() {
    Sfx.unlock(); closeOv(); pracSetup(1);
    try { if (!history.state || !history.state.pg) history.pushState({ pg: 1 }, ''); } catch (e) {}
  }
  function pracAfter(n) {
    const step = prac; pracT = null; coachEl.hidden = true;
    setTimeout(() => {
      if (prac !== step || pracT) return;                 // 그 사이 건너뛰었거나 나감
      if (!n) { toast('반짝이는 빈칸에 딱 맞게 놓아 봐요'); pracSetup(step); }
      else if (step < PRAC.length) pracSetup(step + 1);
      else pracDone();
    }, n ? 1250 : 550);
  }
  function pracEnd() { prac = 0; pracT = null; coachEl.hidden = true; if (tut < 2) { tut = 2; LS.set('tut', 2); } }
  function pracDone() {
    pracEnd(); reset(); S.started = false; hud.hidden = true; drawMid(); Sfx.play('set');
    const sv = hasSave();
    openOv('<span class="pTag">NICE PLAY</span><h2>연습 끝! 잘했어요</h2>' +
      '<p>이제 조각이 3개씩 나와요.<br>놓을 곳이 없어지면 경기가 끝나요.</p>' +
      '<div class="pPts"><div>안타<small>1줄</small></div><div>2루타<small>2줄</small></div><div>3루타<small>3줄</small></div><div>홈런<small>4줄 이상</small></div></div>' +
      '<div class="pBtns">' + (sv ? '<button class="pB pMain" data-a="cont">하던 판 이어서 하기</button>' : '<button class="pB pMain" data-a="new">경기 시작</button>') + '</div>' +
      '<div class="pBtns two"><button class="pB pSubB" data-a="prac">한 번 더 연습</button><button class="pB pSubB" data-a="title">처음 화면</button></div>');
  }
  function pracSkip() { const sv = hasSave(); pracEnd(); if (sv) { reset(); S.started = false; hud.hidden = true; drawMid(); showTitle(); } else start(false); }
  coachEl.addEventListener('click', e => { if (e.target.closest('#pSkip')) { Sfx.play('tap'); pracSkip(); } });
  function grade(sc) { const g = (CFG.gradesBySize && CFG.gradesBySize[N]) || CFG.grades || {}; return sc >= (g.S || 30000) ? 'S' : sc >= (g.A || 15000) ? 'A' : sc >= (g.B || 7000) ? 'B' : sc >= (g.C || 3000) ? 'C' : 'D'; }
  function gameOver() {
    S.over = true; coachEl.hidden = true; drag = press = null; Sfx.play('over'); Sfx.vib([40, 60, 40]);
    grayT = 1; drawMid();
    const rec = S.score > S.best; if (rec) { S.best = S.score; LS.set(BESTK, S.best); }
    LS.del(SAVEK);
    if (!TEST && window.DYRank && !PROTO) setTimeout(() => { try { window.DYRank.submit({ score: S.score, mode: MODE }); } catch (e) {} }, 900);
    setTimeout(() => showResult(rec), 1100);
  }

  // ---------- 창 ----------
  function openOv(html) { ov.innerHTML = '<div class="pCard">' + html + '</div>'; ov.hidden = false; ov.scrollTop = 0; }
  function closeOv() { ov.hidden = true; ov.innerHTML = ''; }
  let heroUrl = '';
  const HERO = [['P', [[0, 0, 0], [1, 0, 1], [0, 1, 2], [1, 1, 3], [0, 2, 4]]], ['L', [[5, 0, 0], [4, 0, 1], [3, 0, 2], [2, 0, 3], [2, 1, 4]]], ['F', [[7, 1, 0], [7, 2, 1], [6, 0, 2], [6, 1, 3], [5, 1, 4]]], ['T', [[7, 0, 0], [8, 0, 1], [9, 0, 2], [8, 1, 3], [8, 2, 4]]], ['W', [[5, 3, 0], [5, 2, 1], [4, 2, 2], [4, 1, 3], [3, 1, 4]]], ['I', [[9, 1, 0], [9, 2, 1], [9, 3, 2], [9, 4, 3], [9, 5, 4]]], ['U', [[2, 2, 0], [2, 4, 1], [1, 2, 2], [1, 3, 3], [1, 4, 4]]], ['X', [[3, 2, 0], [2, 3, 1], [3, 3, 2], [4, 3, 3], [3, 4, 4]]], ['Z', [[8, 4, 0], [8, 3, 1], [7, 3, 2], [6, 3, 3], [6, 2, 4]]], ['V', [[0, 3, 0], [0, 4, 1], [0, 5, 2], [1, 5, 3], [2, 5, 4]]], ['N', [[6, 4, 0], [5, 4, 1], [4, 5, 2], [4, 4, 3], [3, 5, 4]]], ['Y', [[8, 5, 0], [7, 4, 1], [7, 5, 2], [6, 5, 3], [5, 5, 4]]]];
  function hero() {   // 12조각이 딱 맞게 들어찬 그림 (6×10)
    if (heroUrl) return heroUrl; const s = 64, m = 30, c = document.createElement('canvas'); c.width = 10 * s + m * 2; c.height = 6 * s + m * 2 + 8; const x = c.getContext('2d');
    const list = HERO.map(h => { const cells = h[1].map(q => ({ x: q[0], y: q[1], k: q[2] })), bb = A.bbox(cells), ci = C.LETTERS.indexOf(h[0]), fr = A.fragment(THEME, cells, s, { ci, lk: C.LETTER_K[h[0]] }); return { fr, x: m + bb.x0 * s - fr.m, y: m + bb.y0 * s - fr.m }; });
    list.forEach(o => x.drawImage(o.fr.under, o.x, o.y)); list.forEach(o => x.drawImage(o.fr.face, o.x, o.y));
    try { heroUrl = c.toDataURL('image/png'); } catch (e) { heroUrl = ''; } A.clear(); return heroUrl;
  }
  function protoBox() {
    if (!PROTO) return '';
    const q = (v, n) => '?v=' + v + '&n=' + n, names = { a: ['A 막내 장난감', '노란 조각'], b: ['B 야구장', '잔디 · 12색'], c: ['C 원목', '나무 조각'] };
    return '<div class="pProto"><small>시안 고르기 — 화면 모양</small><div>' + ['a', 'b', 'c'].map(v => '<a href="' + q(v, N) + '" class="' + (v === THEME ? 'on' : '') + '">' + names[v][0] + '<small>' + names[v][1] + '</small></a>').join('') + '</div>' +
      '<small style="margin-top:10px">시안 고르기 — 판 칸 수</small><div>' + [[10, '10칸', '기본'], [12, '12칸', '넉넉하게'], [14, '14칸', '아주 촘촘']].map(o => '<a href="' + q(THEME, o[0]) + '" class="' + (o[0] === N ? 'on' : '') + '">' + o[1] + '<small>' + o[2] + '</small></a>').join('') + '</div></div>';
  }
  function showTitle() {
    const sv = hasSave(), h = hero();
    openOv('<span class="pTag">PENTO SWEEP</span><h1>싹쓸이 <em>펜토미노</em></h1>' + (h ? '<img class="pHero" alt="펜토미노 12조각" src="' + h + '">' : '') +
      '<p>12가지 조각을 끌어다 놓고<br>가로 · 세로 줄을 채워 싹쓸이!</p>' +
      '<div class="pBtns">' + (sv ? '<button class="pB pMain" data-a="cont">이어서 하기<small>' + fmt(LS.get(SAVEK, {}).score) + '점에서 계속</small></button><button class="pB" data-a="new">처음부터 새로</button>' : '<button class="pB pMain" data-a="new">시작하기</button>') + '</div>' +
      '<div class="pBtns two"><button class="pB pSubB" data-a="how">놀이 방법</button>' + (PROTO ? '<button class="pB pSubB" data-a="hub">게임 모음</button>' : '<button class="pB pSubB" data-a="rank">🏆 순위</button>') + '</div>' +
      '<div class="pBtns"><button class="pB pSubB pSetB" data-a="set">⚙ 환경설정<small>' + SKIN_KO[THEME] + ' 스킨 · ' + N + '칸 · ' + Sfx.PACKS[curSound()][0] + ' 소리</small></button></div>' +
      (S.best ? '<p>내 최고 기록 (' + N + '칸) <b style="color:#e2281f">' + fmt(S.best) + '점</b></p>' : '') + protoBox());
  }
  // 환경설정: 스킨 · 판 칸 수 · 효과음 묶음 · 소리/진동 켜기 (점수에 유리한 설정은 없음. 칸 수는 순위를 따로 냄)
  let setBack = 'title';
  function showSet(backTo) {
    setBack = backTo || 'title'; const snd = curSound();
    const opt = (a, v, on, inner) => '<button data-a="' + a + '" data-v="' + v + '" class="' + (on ? 'on' : '') + '">' + inner + '</button>';
    openOv('<h2>환경설정</h2>' +
      (SKINS.length > 1 ? '<div class="pSetH">스킨</div><div class="pOpt pSkins">' + SKINS.map(v => opt('skin', v, v === THEME, '<img alt="" src="assets/skin-' + v + '.webp?v=1"><b>' + SKIN_KO[v] + '</b>')).join('') + '</div>' : '') +
      (SIZES.length > 1 ? '<div class="pSetH">판 칸 수<small>칸 수마다 순위 · 하던 판이 따로예요</small></div><div class="pOpt">' + SIZES.map(n => opt('size', n, n === N, '<b>' + n + '칸</b><small>' + (SIZE_SUB[n] || '') + '</small>')).join('') + '</div>' : '') +
      (SOUNDS.length > 1 ? '<div class="pSetH">효과음<small>누르면 들려요</small></div><div class="pOpt pSnds">' + SOUNDS.map(v => opt('sfx', v, v === snd, '<b>' + Sfx.PACKS[v][0] + '</b><small>' + Sfx.PACKS[v][1] + '</small>')).join('') + '</div>' : '') +
      '<div class="pTgl"><button data-a="snd" class="' + (Sfx.isOn() ? 'on' : '') + '">소리 ' + (Sfx.isOn() ? '켜짐' : '꺼짐') + '</button><button data-a="vib" class="' + (Sfx.isVib() ? 'on' : '') + '">진동 ' + (Sfx.isVib() ? '켜짐' : '꺼짐') + '</button></div>' +
      '<div class="pBtns"><button class="pB" data-a="setok">닫기</button></div>');
  }
  function skinVars() {
    const st = document.documentElement.style, ui = T.ui;
    st.setProperty('--ink', ui.ink); st.setProperty('--sub', ui.sub); st.setProperty('--panel', ui.panel); st.setProperty('--line', ui.line); st.setProperty('--accent', ui.accent); st.setProperty('--accentInk', ui.accentInk);
    const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = THEME === 'a' ? '#e9e9e6' : THEME === 'c' ? '#0e1a3a' : '#0b1a10';
    Sfx.setPack(curSound());
  }
  function applySkin(v) {   // 화면을 새로 열지 않고 바로 바꿈 (하던 판 그대로)
    if (!A.THEMES[v] || v === THEME) return;
    document.body.classList.remove('th-' + THEME); THEME = v; T = A.THEMES[v]; document.body.classList.add('th-' + v);
    skinVars(); heroUrl = '';
    A.load(v).then(() => { if (THEME !== v) return; A.clear(); if (L) layout(); });
  }
  function showHow(backTo) {
    openOv('<h2>놀이 방법</h2><div class="pHow">' +
      '<div><i>1</i><p style="margin:0"><b>끌어서 놓기</b><span>아래 조각을 누른 채 판으로 끌어요. 조각이 손가락 위로 떠서 잘 보여요.</span></p></div>' +
      '<div><i>2</i><p style="margin:0"><b>톡 치면 돌아가요</b><span>조각을 한 번 톡 치면 90도 돌아요. 노란 화살표가 뜨면 돌려야 들어가요.</span></p></div>' +
      '<div><i>3</i><p style="margin:0"><b>줄을 채우면 싹쓸이</b><span>가로나 세로 한 줄이 꽉 차면 사라져요. 놓을 곳이 없으면 끝나요.</span></p></div></div>' +
      '<div class="pPts"><div>안타<small>1줄</small></div><div>2루타<small>2줄</small></div><div>3루타<small>3줄</small></div><div>홈런<small>4줄 이상</small></div></div>' +
      '<p>한 번에 여러 줄, 연속으로 지우면 점수가 커져요.<br>주자가 홈에 들어오면 득점 보너스!</p>' +
      '<div class="pBtns' + (backTo === 'pause' ? '' : ' two') + '">' + (backTo === 'pause' ? '' : '<button class="pB pSubB" data-a="prac">연습해 보기</button>') + '<button class="pB" data-a="' + (backTo || 'title') + '">알겠어요</button></div>');
  }
  function pause() {
    if (!S.started || S.over) return; if (drag) endDrag(true); press = null; S.paused = true;
    if (prac) { openOv('<h2>연습 중이에요</h2><p>연습은 점수와 순위에 들어가지 않아요</p><div class="pBtns"><button class="pB pMain" data-a="resume">계속 연습하기</button><button class="pB pSubB" data-a="skip">연습 건너뛰기</button></div><a class="pLink" data-a="hub">게임 모음으로 나가기</a>'); return; }
    openOv('<h2>잠깐 멈춤</h2><p>지금 ' + fmt(S.score) + '점 · 판은 그대로 저장돼요</p>' +
      '<div class="pBtns"><button class="pB pMain" data-a="resume">계속하기</button><button class="pB pSubB" data-a="how2">놀이 방법</button><button class="pB pSubB" data-a="restart">처음부터 다시</button></div>' +
      '<div class="pBtns"><button class="pB pSubB pSetB" data-a="set2">⚙ 환경설정<small>스킨 · 판 칸 수 · 효과음</small></button></div>' +
      '<a class="pLink" data-a="hub">게임 모음으로 나가기</a>');
  }
  function resume() { S.paused = false; closeOv(); }
  function showResult(rec) {
    const g = grade(S.score);
    openOv('<span class="pTag">GAME SET</span><h2>더 놓을 자리가 없어요</h2>' +
      '<div class="pRes"><div class="pGrade g' + g + '">' + g + '</div><div class="pResS"><small>점수</small><b>' + fmt(S.score) + '</b>' + (rec ? '<span class="pNew">내 최고 기록!</span>' : '<small>내 최고 ' + fmt(S.best) + '</small>') + '</div></div>' +
      '<div class="pStats"><div><b>' + S.placed + '</b><small>놓은 조각</small></div><div><b>' + S.lines + '</b><small>지운 줄</small></div><div><b>' + S.runs + '</b><small>득점</small></div><div><b>' + S.maxStreak + '</b><small>최고 연속</small></div></div>' +
      '<div class="pBtns"><button class="pB pMain" data-a="new">다시 하기</button></div>' +
      '<div class="pBtns two">' + (PROTO ? '<button class="pB pSubB" data-a="title">시안 바꾸기</button>' : '<button class="pB pSubB" data-a="rank">🏆 순위</button>') + '<button class="pB pSubB" data-a="hub">게임 모음</button></div>');
  }
  ov.addEventListener('click', e => {
    const el = e.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a; Sfx.unlock(); Sfx.play('tap');
    if (a === 'new') { if (tut < 2 && !DEMO && !SEED && !hasSave()) pracStart(); else { LS.del(SAVEK); start(false); } }
    else if (a === 'prac') pracStart();
    else if (a === 'cont') start(true);
    else if (a === 'how') showHow('title'); else if (a === 'how2') showHow('pause');
    else if (a === 'title') { if (prac) { pracEnd(); reset(); drawMid(); } S.started = false; hud.hidden = true; showTitle(); }
    else if (a === 'pause') pause();
    else if (a === 'resume') resume();
    else if (a === 'skip') { S.paused = false; closeOv(); pracSkip(); }
    else if (a === 'restart') { LS.del(SAVEK); start(false); }
    else if (a === 'snd') { Sfx.setOn(!Sfx.isOn()); LS.set('snd', Sfx.isOn()); el.classList.toggle('on', Sfx.isOn()); el.textContent = '소리 ' + (Sfx.isOn() ? '켜짐' : '꺼짐'); Sfx.play('tap'); }
    else if (a === 'vib') { Sfx.setVib(!Sfx.isVib()); LS.set('vib', Sfx.isVib()); el.classList.toggle('on', Sfx.isVib()); el.textContent = '진동 ' + (Sfx.isVib() ? '켜짐' : '꺼짐'); Sfx.vib(20); }
    else if (a === 'set') showSet('title'); else if (a === 'set2') showSet('pause');
    else if (a === 'setok') { if (setBack === 'pause' && S.started && !S.over) pause(); else showTitle(); }
    else if (a === 'skin' || a === 'sfx' || a === 'size') {
      const v = el.dataset.v, mark = () => { el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); };
      if (a === 'skin') { LS.set('skin', v); applySkin(v); mark(); const cs = curSound(); ov.querySelectorAll('[data-a="sfx"]').forEach(b => b.classList.toggle('on', b.dataset.v === cs)); }   // 효과음을 따로 안 골랐으면 스킨에 맞는 소리로 따라감
      else if (a === 'sfx') {
        LS.set('sfx', v); Sfx.setPack(v); mark();
        if (!Sfx.isOn()) { Sfx.setOn(true); LS.set('snd', true); const b = ov.querySelector('[data-a="snd"]'); if (b) { b.classList.add('on'); b.textContent = '소리 켜짐'; } }
        Sfx.unlock(); Sfx.demo();
      } else if (+v !== N) { save(); LS.set('size', +v); mark(); try { location.replace(location.pathname); } catch (er) { location.reload(); } }   // 칸 수는 화면을 새로 열어 바꿈 (하던 판은 칸 수별로 저장돼 있음)
    }
    else if (a === 'rank') { if (window.DYRank) window.DYRank.open({ mode: MODE }); }
    else if (a === 'hub') { save(); location.href = '../'; }
  });
  $('pPause').addEventListener('click', () => { Sfx.unlock(); Sfx.play('tap'); pause(); });
  window.addEventListener('popstate', () => {
    if (S.started && !S.over && ov.hidden) { pause(); try { history.pushState({ pg: 1 }, ''); } catch (e) {} }
    else if (!ov.hidden && S.paused) { resume(); try { history.pushState({ pg: 1 }, ''); } catch (e) {} }
    else location.href = '../';
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (drag && !drag.fake) endDrag(true); press = null; save(); } });
  window.addEventListener('blur', () => { if (drag && !drag.fake) endDrag(true); press = null; });

  // ---------- 돌리기 ----------
  function frame(t) {
    if (L) {
      if (press && t - press.t > 240 && playable()) startDrag(press, press.x, press.y);
      tickScore(); drawTop(t);
    }
    requestAnimationFrame(frame);
  }
  let rsT = 0;
  window.addEventListener('resize', () => { clearTimeout(rsT); rsT = setTimeout(() => { const fk = drag && drag.fake ? drag.touch : null; if (fk !== null) drag = null; else if (drag) endDrag(true); layout(); if (fk !== null) fakeDrag(fk); }, 80); });
  window.addEventListener('orientationchange', () => setTimeout(layout, 250));

  // 시험용 자동 플레이 (욕심쟁이: 줄을 많이 지우고 빈칸을 덜 남기는 자리)
  function botMove() {
    let best = null, bs = -1e9;
    S.tray.forEach((p, i) => {
      if (!p) return;
      C.rots(p.cells).forEach((cs, ri) => { const z = C.size(cs);
        for (let y = 0; y <= N - z.h; y++) for (let x = 0; x <= N - z.w; x++) {
          if (!C.fits(S.board, N, cs, x, y)) continue;
          const ln = C.fullLines(S.board, N, cs, x, y), add = {}; cs.forEach(c => { add[(y + c.y) * N + x + c.x] = 1; });
          const occ = j => { const X2 = j % N, Y2 = (j / N) | 0; if (ln.rows.indexOf(Y2) >= 0 || ln.cols.indexOf(X2) >= 0) return false; return !!(S.board[j] || add[j]); };
          let sc = (ln.rows.length + ln.cols.length) * 6 + R() * .01;
          for (let j = 0; j < N * N; j++) { const X2 = j % N, Y2 = (j / N) | 0, o = occ(j); if (o) sc -= 1; else { let nb = 0; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(d => { const a = X2 + d[0], b = Y2 + d[1]; if (a < 0 || b < 0 || a >= N || b >= N || occ(b * N + a)) nb++; }); if (nb >= 3) sc -= (nb - 2) * 3; }
            if (X2 < N - 1 && o !== occ(j + 1)) sc -= .5; if (Y2 < N - 1 && o !== occ(j + N)) sc -= .5; }
          if (sc > bs) { bs = sc; best = { i, ri, x, y }; }
        } });
    });
    return best;
  }
  function bot(n, quiet) {
    let c = 0;
    while (c < n && !S.over) { const m = botMove(); if (!m) break; const p = S.tray[m.i]; p.cells = C.rots(p.cells)[m.ri]; commit(m.i, m.x, m.y, quiet !== false); c++; }
    S.shown = S.score; $('pScoreV').textContent = fmt(S.score); drawMid(); hudAll(); return c;
  }
  function fakeDrag(touch) {   // 줄을 지우는 자리가 나올 때까지 두고, 그 조각을 끌고 있는 모습으로 멈춤
    for (let guard = 0; guard < 400 && !S.over; guard++) {
      const m = botMove(); if (!m) break; const p = S.tray[m.i], cs = C.rots(p.cells)[m.ri], ln = C.fullLines(S.board, N, cs, m.x, m.y);
      if (S.placed >= (+QS.get('k') || Math.round(14 * N * N / 100)) && ln.rows.length + ln.cols.length && S.tray.filter(q => q).length >= 2) {
        p.cells = cs; const z = C.size(cs), s = L.cell, cx = L.bx + (m.x + z.w / 2) * s + s * .22, cy = L.by + (m.y + z.h / 2) * s - s * .2;
        drag = { p, slot: m.i, pid: -1, touch, fake: true, x: cx, y: cy, tx: cx, ty: cy, px: cx, py: touch ? cy + z.h * s / 2 + L.gap : cy, t0: now() - 500, snap: { gx: m.x, gy: m.y, lines: ln }, moved: 99, sx: 0, sy: 0 };
        break;
      }
      p.cells = cs; commit(m.i, m.x, m.y, true);
    }
    S.shown = S.score; $('pScoreV').textContent = fmt(S.score); drawMid(); hudAll();
  }
  function dropFake() { if (drag && drag.snap) { const d = drag; drag = null; commit(d.slot, d.snap.gx, d.snap.gy); } }
  ['d3on', 'd3off'].forEach(k => window.addEventListener(k, () => drawMid()));
  window.__p = { v3: V3, S, fakeDrag, dropFake, get L() { return L; }, start, pracStart, pracSetup, get prac() { return prac; }, get pracT() { return pracT; }, bot, botMove, commit, rotateSlot, pause, resume, gameOver, slotRect, layout, showTitle, showHow, showSet, applySkin, SKINS, SIZES, SOUNDS, state: () => ({ score: S.score, placed: S.placed, lines: S.lines, over: S.over, tray: S.tray.map(p => p && p.ch), theme: THEME, n: N, mode: MODE, snd: Sfx.pack() }) };

  // ---------- 준비 ----------
  (function init() {
    document.body.classList.add('th-' + THEME);
    try { if (window.matchMedia('(hover:hover) and (pointer:fine)').matches) document.body.classList.add('pFine'); } catch (e) {}
    Sfx.setOn(LS.get('snd', true)); Sfx.setVib(LS.get('vib', true)); skinVars();
    if (window.DYRank && !PROTO) { try { const ms = {}; SIZES.forEach(n => { ms['n' + n] = n + '칸'; }); window.DYRank.setup({ game: 'pento', modes: ms, unit: '점' }); } catch (e) {} }
    const fonts = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('20px "PT Title"'), document.fonts.load('20px "PT Round"')]).catch(() => {}) : Promise.resolve();
    Promise.all([A.load(THEME), Promise.race([fonts, new Promise(r => setTimeout(r, 1500))])]).then(() => {
      layout(); requestAnimationFrame(frame);
      $('pLoad').classList.add('off'); setTimeout(() => { $('pLoad').hidden = true; }, 400);
      if (DEMO) {
        start(false);
        if (DEMO === 'over') { bot(9999); S.over = true; gameOver(); }
        else if (DEMO === 'drag' || DEMO === 'touch') fakeDrag(DEMO === 'touch');
        else bot(+QS.get('k') || Math.round(16 * N * N / 100));
      } else showTitle();
      window.__ready = true;
    });
  })();
})();
