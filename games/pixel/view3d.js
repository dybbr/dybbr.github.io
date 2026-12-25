// [D53-13] 픽셀 그림 퍼즐 3D 화면 (games/pixel/view3d.js) — 칠하기 · 판정은 game.js 그대로
//   칸 = 하얀 타일, 칠하면 블록이 솟음. 다 풀면 블록 그림이 입체로 일어나 천천히 돎
(function () {
  const D3 = window.D3, T = D3.T, X = window.__px; let st = [], cur = null, tilt = 0, c1 = new T.Color();
  D3.pz({
    css: `& .px .grid { background:none; box-shadow:none; } & .px .grid i { background:transparent !important; box-shadow:none; } & .px .grid i.hint { animation:none; } & .px .grid.reveal .ln5 { display:none; } & #pzStage:has(.px-sel) { box-shadow:0 100px 0 0 #04071a90, 0 -100px 0 0 #04071a90; } & .px-sel { background:#04071a90; }`,
    back: { top: .7, mid: .76, bot: .8 },
    build(G) { cur = null; tilt = 0; G.w = new T.Group(); G.add(G.w); G.b = D3.many(D3.geo('px_b', () => D3.rbox(1, 1, 1, .1, 3)), D3.mat('px_m', { roughness: .38 }), 420, true, true); G.w.add(G.b); },
    title(P) { const A = ['..WWWW..', '.WRWWRW.', 'WRWWWWRW', 'WRWWWWRW', 'WWRWWRWW', 'WWRWWRWW', '.WRWWRW.', '..WWWW..'], m = D3.many(D3.geo('px_b', () => D3.rbox(1, 1, 1, .1, 3)), D3.mat('px_m', { roughness: .38 }), 64, true, true), g = new T.Group(); m.begin(); A.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.') m.put((x - 3.5) * 17, (y - 3.5) * 17, 0, [16.4, 16.4, c === 'R' ? 30 : 22], 0, 0, 0, c === 'R' ? '#e02a3c' : '#ffffff'); })); m.end(); g.add(m); g.position.set(74, -6, 24); g.tickT = (dt, t) => { g.rotation.set(-.12, Math.sin(t * .9) * .5, 0); }; P.add(g); },
    frame(dt, t, el, G) {
      const S = X.S, gr = el.querySelector('#pGrid'); if (!S || !gr || !S.g) return; const show = getComputedStyle(gr).visibility !== 'hidden'; G.visible = G.visible && show; if (!show) return;
      const cells = gr.querySelectorAll(':scope > i'), n = S.W * S.H; if (cells.length < n) return; const q = D3.rect(gr), cs = q.w / S.W, rv = gr.classList.contains('reveal');
      if (cur !== S.g) { cur = S.g; st = Array.from({ length: n }, () => ({ h: 0, w: 0, c: null })); G.t0 = t; if (G.sl) G.w.remove(G.sl); G.sl = D3.slab(-q.w / 2, -q.h / 2, q.w, q.h, { z: -30, d: 18, pad: 3, r: 7, c: '#0b1030' }); G.sl.position.set(0, 0, -30); G.w.add(G.sl); }
      tilt = D3.damp(tilt, rv ? 1 : 0, 2.2, dt); if (rv) D3.wake(.2); G.w.position.set(q.cx, -q.cy, tilt * 24); G.w.rotation.set(-tilt * .5, tilt * Math.sin(t * .9) * .5, 0); G.w.scale.setScalar(1 - tilt * .12);
      G.b.begin(); for (let i = 0; i < n; i++) {
        const e = cells[i], s = st[i], x = i % S.W, y = i / S.W | 0, v = S.g[y][x], bg = rv ? e.style.background || e.style.backgroundColor : ''; let to = v === 1 ? .62 : v === 3 ? .1 : .16, col = v === 1 ? '#2a3a9c' : v === 3 ? '#ffb3bf' : (x / 5 | 0) + (y / 5 | 0) & 1 ? '#dfe6f6' : '#f4f7ff';
        if (rv && bg) { c1.set(bg); const dark = c1.r + c1.g + c1.b < .06; col = '#' + c1.getHexString(); to = dark ? .12 : .95; } else if (rv && v !== 1) { to = .12; col = '#c8d0e6'; }
        if (e.classList.contains('hint')) { col = Math.sin(t * 12) > 0 ? '#ffd23f' : col; D3.wake(.1); }
        const w = D3.ease.out(D3.clamp((t - G.t0 - (x + y) * .02) / .35, 0, 1)); if (s.c !== col) { s.c = col; if (!rv && v === 1) s.v = 5; } s.v = (s.v || 0) + ((to - s.h) * 260 - (s.v || 0) * 22) * Math.min(dt, .03); s.h += s.v * Math.min(dt, .03); if (Math.abs(s.v) > .02 || w < 1) D3.wake(.2);
        const h = Math.max(.06, s.h) * cs; G.b.put((x + .5) * cs - q.w / 2, (y + .5) * cs - q.h / 2, -20 + h / 2, [(cs - 1.2) * w, (cs - 1.2) * w, h], 0, 0, 0, col);
      } G.b.end();
    }
  });
})();
