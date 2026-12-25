// [D53-21] 스윙 존 9 3D 화면 (games/zone9/view3d.js) — 악보 · 판정 · 칸 자리는 game.js · beatkit 그대로
//   너구리 투수가 던진 공이 진짜 멀리서 날아와 유리 스트라이크 존의 칸에 꽂힘. 고리가 공에 맞는 순간은 2D 와 같은 때
(function () {
  const D3 = window.D3, T = D3.T, PI = Math.PI, GX = 24, GY = 134, CW = 104, KIND = { white: '#ffffff', gold: '#ffd23f', sky: '#38e8ff' };
  const cell = c => [GX + (c % 3) * CW + CW / 2, GY + Math.floor(c / 3) * CW + CW / 2]; let S = null, bt = 9, bk = null, lastSw = false, FR;
  const eye = () => [D3.L.cx + D3.ex, D3.L.cy + D3.ey, D3.EYE];
  // 화면 (x, y) 에 보이면서 깊이 z 에 있는 자리. k 를 곱하면 화면 px 크기
  const at = (o, x, y, z) => { const e = eye(), k = (e[2] - z) / e[2]; o.position.set(e[0] + (x - e[0]) * k, -(e[1] + (y - e[1]) * k), z); return k; };
  const pool = g => { const all = {}, use = {}; return { begin() { for (const k in use) use[k] = 0; }, get(k, f) { const A = all[k] || (all[k] = []), i = use[k] = use[k] || 0; use[k]++; let o = A[i]; if (!o) { o = A[i] = f(); g.add(o); } o.visible = true; return o; }, end() { for (const k in all) for (let i = use[k] || 0; i < all[k].length; i++) all[k][i].visible = false; } }; };
  const ring = c => { const m = D3.mesh(D3.geo('z9_rg', () => new T.TorusGeometry(1, .045, 10, 64)), new T.MeshBasicMaterial({ color: c, toneMapped: false, transparent: true }), 0, 0, 0, false); return m; };
  const arcs = []; for (let i = 0; i <= 24; i++) arcs.push(null); const arc = i => arcs[i] || (arcs[i] = (() => { const g = new T.TorusGeometry(1, .13, 10, Math.max(3, i * 3), Math.max(.01, i / 24 * PI * 2)); g.rotateZ(PI / 2 - i / 24 * PI * 2); return g; })());
  function make() {
    const g = new T.Group(); S = { g }; const X = GX + CW * 1.5, Y = GY + CW * 1.5, W = CW * 3;
    S.dim = new T.Mesh(D3.geo('plane1', () => new T.PlaneGeometry(1, 1)), new T.MeshBasicMaterial({ color: '#050a22', transparent: true, opacity: .66, depthWrite: false })); S.dim.scale.set(W, W, 1); S.dim.position.set(X, -Y, -30); S.dim.renderOrder = 1; g.add(S.dim);
    S.cells = Array.from({ length: 9 }, (_, i) => { const [x, y] = cell(i), o = D3.mesh(D3.geo('z9_c', () => D3.extrude(D3.rrect(CW - 5, CW - 5, 9), 6, 2)), new T.MeshStandardMaterial({ color: '#9fc4ff', emissive: '#ffd23f', emissiveIntensity: 0, transparent: true, opacity: .1, roughness: .08, metalness: .1, envMapIntensity: 1.6, depthWrite: false }), x, -y, -8, false); o.receiveShadow = false; o.renderOrder = 2; g.add(o); o.p = 0; return o; });
    const tube = (x, y, len, v, r, m) => { const o = D3.mesh(D3.geo('z9_t', () => new T.CylinderGeometry(1, 1, 1, 14)), m, x, -y, 0, false); o.scale.set(r, len, r); if (!v) o.rotation.z = PI / 2; g.add(o); return o; }, thin = D3.mat('z9_th', { color: '#dfe9ff', emissive: '#a9c8ff', emissiveIntensity: .35, roughness: .3, metalness: .4 }); FR = D3.glow('#bfe9ff', 1.5).clone();
    [1, 2].forEach(i => { tube(GX + CW * i, Y, W, true, 1.3, thin); tube(X, GY + CW * i, W, false, 1.3, thin); }); [[GX, Y, 1], [GX + W, Y, 1], [X, GY, 0], [X, GY + W, 0]].forEach(([x, y, v]) => tube(x, y, W, v, 3, FR)); [[GX, GY], [GX + W, GY], [GX, GY + W], [GX + W, GY + W]].forEach(([x, y]) => { const c = D3.mesh(D3.geo('z9_k', () => new T.SphereGeometry(1, 20, 14)), D3.metal('#e6eefc'), x, -y, 0, false); c.scale.setScalar(6.5); g.add(c); });
    S.pit = D3.char('raccoon'); S.pb = D3.ball('white', .09); S.pit.hold(S.pb, 'R'); S.md = D3.mesh(D3.geo('ck_m', () => new T.SphereGeometry(1, 56, 14, 0, PI * 2, 0, PI / 2)), new T.MeshStandardMaterial({ map: D3.dirtTex('night', [5, 2]), roughness: 1 })); S.md.castShadow = false; g.add(S.pit, S.md); S.n = pool(g); S.h = pool(g); return g;
  }
  D3.pz({
    mood: 'night', back: { top: .62, mid: .3, bot: .66 }, game: '.bk-play:not([style*="none"])',
    css: '& .z9-bk { background:none; filter:none; }',
    build(G) {
      if (!S) make(); G.add(S.g); bt = 9;
      D3.mirror('.z9-bk', { reuse: 0, make: () => { const c = D3.char('bukang'); c.b = D3.bat(.8); c.hold(c.b, 'R'); return c; }, place(o, r, e, dt) { const sw = e.classList.contains('sw'); if (sw && !lastSw) bt = 0; lastSw = sw; bt += dt; o.play('swing', { p: bt < .7 ? Math.min(1, .3 + bt * 2.6) : D3.clamp(1 - (bt - .7) * 4, 0, 1) }); o.tick(dt); o.scale.setScalar(108); o.position.set(302, -584, 26); o.rotation.y = -PI / 2 + .75; } });
    },
    busy: () => { const G = BK.G(); return !!(G && G.P && !G.paused); },
    title(Q) { const m = D3.glow('#bfe9ff', 1.4), g = new T.Group(), t = (x, y, v, r) => { const o = D3.mesh(D3.geo('z9_t', () => new T.CylinderGeometry(1, 1, 1, 14)), m, x, y, 0, false); o.scale.set(r, 132, r); if (!v) o.rotation.z = PI / 2; g.add(o); }; for (let i = 0; i < 4; i++) { const r = i % 3 ? 1 : 2.4; t(-66 + i * 44, 0, 1, r); t(0, -66 + i * 44, 0, r); } g.position.set(66, 34, 0); g.rotation.y = -.22; Q.add(g); [['white', -44, 44], ['gold', 44, 0], ['sky', 0, -44]].forEach(([k, x, y], i) => { const b = D3.ball(k, 17); b.tickT = (dt, q) => { const u = ((q * .5 + i / 3) % 1), z = D3.ease.out(Math.min(1, u * 1.5)); b.position.set(66 + x * z, 34 + y * z, -160 + z * 170); b.scale.setScalar(6 + 13 * z); b.rotation.x -= dt * 9; }; Q.add(b); }); },
    frame(dt) {
      const G = BK.G(); if (!G || !G.P) return; if (G.paused) dt = 0; const now = BK.now(), A = 1000 / G.speed, Pl = G.P, beat = 60000 / G.bpm, bp = ((now % beat) + beat) % beat / beat, pu = now > 0 ? Math.max(0, 1 - bp * 3) : 0; FR.emissiveIntensity = 1.2 + pu * 1.4;
      S.cells.forEach((c, i) => { const on = !!G.held[i] || now - (G.flash[i] || -1e9) < 110; c.p = D3.damp(c.p, on ? 1 : 0, on ? 70 : 14, dt); c.material.opacity = .09 + c.p * .4; c.material.emissiveIntensity = c.p * .9; c.position.z = -8 - c.p * 12; });
      // 투수: 다음 공이 나오는 때에 맞춰 던지는 몸짓
      let nx = null; for (const q of Pl.notes) { if (q.t - A > now - 260) { nx = q; break; } } const w = nx ? (nx.t - A - now) / 1000 : 9; S.pit.play(w < .55 ? 'pitch' : 'ready', { p: w >= 0 ? .55 * (1 - w / .55) : Math.min(1, .55 - w * 1.7) }); S.pb.visible = w > 0; S.pit.tick(dt); const pz = -900, k = at(S.pit, 180, 398, pz); S.pit.scale.setScalar(84 * k); at(S.md, 180, 408, pz); S.md.scale.set(74 * k, 13 * k, 60 * k);
      S.n.begin(); S.h.begin();
      for (const h of G.hits) { const u = (now - h.at) / 260; if (u < 0 || u > 1) continue; const [x, y] = cell(h.lane), o = S.h.get(h.j === 'homerun' ? 'g' : 'b', () => { const c = h.j === 'homerun' ? '#ffe27a' : '#96e6ff', m = D3.halo(1, c, 1); return m; }); o.position.set(x, -y, 40); o.scale.set(70 + u * 90, 70 + u * 90, 1); o.material.opacity = (1 - u) * .85; const r = S.h.get('r' + (h.j === 'homerun' ? 'g' : 'b'), () => ring(h.j === 'homerun' ? '#ffd23f' : '#ffffff')); r.position.set(x, -y, 10 + u * 60); r.scale.setScalar(30 + u * 34); r.material.opacity = 1 - u; }
      for (const q of Pl.notes) {
        if (q.t - now > A) break; const hd = Pl.holding[q.lane] === q; if (q.result && !hd) continue; if (q.t + (q.len || 0) < now - 200 && !hd) continue;
        const [cx, cy] = cell(q.lane), p = hd ? 1 : 1 - (q.t - now) / A, k = q.len ? 'sky' : q.gold ? 'gold' : 'white', u = Math.min(1, p), br = 8 + 24 * u, late = Math.max(0, p - 1), v = late ? Math.max(0, 1 - late * 5) : 1; if (v <= 0) continue;
        const o = S.n.get('b' + k, () => { const g = new T.Group(); g.b = D3.ball(k, 1); g.add(g.b); if (k !== 'white') g.add(D3.halo(2.1, KIND[k], .55)); return g; }), z = -860 * Math.pow(1 - u, 1.25) + late * 260, e = Math.min(1, u * 2.6), kk = at(o, 180 + (cx - 180) * (.35 + .65 * e), 330 + (cy - 330) * (.35 + .65 * e), z); o.scale.setScalar(br * kk * v); o.b.rotation.x -= dt * 16; o.b.rotation.z = .3;
        if (!hd) { const r = S.n.get('r' + k, () => ring(KIND[k])); r.position.set(cx, -cy, 2); r.scale.setScalar(br + 40 * Math.max(0, 1 - p) + 2); r.material.opacity = Math.min(1, p * 4) * v; }
        if (q.len) { const lf = D3.clamp((q.t + q.len - now) / q.len, 0, 1), a = S.n.get('arc', () => D3.mesh(arc(24), D3.glow('#38e8ff', 1.5), 0, 0, 0, false)); a.geometry = arc(Math.max(1, Math.round((hd ? lf : 1) * 24))); a.position.set(cx, -cy, 6); a.scale.setScalar(br + 9); }
      }
      S.n.end(); S.h.end();
    }
  });
})();
