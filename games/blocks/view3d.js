// [D53-02] 더블 플레이 3D 화면 (games/blocks/view3d.js) — 떨어지기 · 돌리기 · 터지기는 game.js 그대로
//   블록 = 둥근 플라스틱 상자 + 앞에 박힌 3D 야구 물건. 같은 그림이 붙으면 사이가 이어짐
(function () {
  const D3 = window.D3, T = D3.T, B = window.__blocks.v3, U = 56, $ = id => document.getElementById(id);
  const KEY = [null, 'ball', 'mitt', 'bat', 'helmet', 'plate', 'megaphone', 'medal', 'trophy', 'goldball'], OPT = { helmet: { c: '#0f4fb8' } };
  const live = new Map(), pool = {}; let G, slab, back, ghosts = [], links, sel, cellSeen = 0, halo;
  function block(t) {
    const p = (pool[t] || (pool[t] = [])).pop(); if (p) { p.visible = true; return p; }
    const g = new T.Group(), c = t === B.GOLD ? '#ffcf3a' : B.color(t), m = t === B.GOLD ? D3.metal('#ffcf3a', { metalness: .7, emissive: '#8a5200', emissiveIntensity: .35 }) : D3.plastic(c), b = D3.mesh(D3.rbox(52, 52, 34, 10, 4), m, 0, 0, 0);
    const pit = new T.Mesh(D3.geo('blPit', () => new T.CircleGeometry(20.5, 36)), D3.mat('blPit' + c, { color: new T.Color(c).multiplyScalar(.34), roughness: .55 })); pit.position.z = 17.2; pit.receiveShadow = true;
    const it = D3.item(KEY[t], OPT[KEY[t]]); it.scale.setScalar(t === 3 ? 21 : t === 2 ? 23 : 21); it.position.z = 24; g.add(b, pit, it); g.it = it; g.t = t; G.add(g); return g;
  }
  const free = o => { o.visible = false; pool[o.t].push(o); };
  D3.page({ stage: $('cv'), el: $('stage'), s: () => B.cell / U });
  D3.view({
    css: `#stage { isolation:isolate; } #d3cv { z-index:-1; } html.d3 .bgph, html.d3 .bgfx { display:none; } html.d3 .frame { background:none; box-shadow:none; } html.d3 .frame canvas { background:none; } html.d3 .frame.danger { animation:none; }`,
    init() {
      G = new T.Group(); D3.root.add(G); back = D3.backdrop({ mid: .32, bot: .5 }); D3.root.add(back);
      slab = D3.slab(0, 0, 336, 672, { c: '#0b1140', z: -32, d: 14, r: 16, frame: D3.glow('#4a7dff', .9) }); G.add(slab);
      const col = new T.Mesh(D3.geo('plane1', () => new T.PlaneGeometry(1, 1)), new T.MeshStandardMaterial({ map: D3.ctex(384, 768, (g, W, H) => { for (let y = 0; y < 12; y++) for (let x = 0; x < 6; x++) { g.fillStyle = (x + y) % 2 ? '#121a58' : '#0e154a'; g.fillRect(x * 64, y * 64, 64, 64); } }), roughness: .6 })); col.scale.set(336, 672, 1); col.position.set(168, -336, -24.5); col.receiveShadow = true; G.add(col);
      links = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ roughness: .4 }), 130); links.count = 0; links.frustumCulled = false; links.castShadow = true; links.setColorAt(0, new T.Color()); G.add(links);
      const ring = () => new T.Mesh(D3.geo('blRing', () => { const s = D3.rrect(54, 54, 11); s.holes.push(D3.rrect(47, 47, 8)); return new T.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false }); }), new T.MeshBasicMaterial({ transparent: true, toneMapped: false })); for (let i = 0; i < 2; i++) { const r = ring(); G.add(r); ghosts.push(r); } sel = ring(); G.add(sel); halo = D3.halo(80, '#ffd23f', .6); G.add(halo);
    },
    prep: () => KEY.map((k, t) => () => { if (!k) return null; const o = block(t); free(o); return o; }),      // 블록 9가지를 첫 화면에서 미리 만들어 둠
    fit() { back && back.fit(); }, mood(m) { back && back.mood(m); }, busy: () => window.__blocks.state === 'play',
    frame(dt, t) {
      if (cellSeen !== B.cell) { cellSeen = B.cell; D3.fit(); }
      const g = B.grid, seen = new Set(), m4 = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color(); let n = 0;
      const put = (id, k, x, y, z, sx, sy, sc, spin) => { let o = live.get(id); if (o && o.t !== k) { live.delete(id); free(o); o = null; } if (!o) { o = block(k); o.it.rotation.set(.12, 0, 0); live.set(id, o); } seen.add(id); o.position.set(x, -y, z); o.scale.set(sx * sc, sy * sc, sc); o.it.rotation.y = spin; return o; };
      for (let r = 0; r < B.ROWS; r++) for (let k = 0; k < B.COLS; k++) {
        const b = g[r] && g[r][k]; if (!b) continue; let y = (r - 2 - b.oy) * U + U / 2; const x = (k + .5) * U; if (y < -U) continue; let sc = 1, z = 0, sx = 1, sy = 1, sp = Math.sin(t * 1.3 + k * .9 + r * .7) * .22;
        if (b.pt > 0) { const p = D3.clamp(1 - b.pt / B.POP, 0, 1); sc = p < .4 ? 1 + .22 * p / .4 : 1.22 * (1 - ((p - .4) / .6) ** 2) + .001; z = p * 60; sp = p * 9; } else if (b.sq > 0) { const w = Math.sin(b.sq * Math.PI) * .16; sy = 1 - w; sx = 1 + w * .55; y += U * w * .5; }
        put(b.id, b.t, x, y, z, sx, sy, sc, sp);
        const still = v => v && v.oy <= 0 && !(v.pt > 0) && v.t !== B.GOLD; if (r >= 2 && still(b)) { const rt = k + 1 < B.COLS && g[r][k + 1], dn = r + 1 < B.ROWS && g[r + 1][k]; const add = (px, py, w, h) => { m4.compose(new T.Vector3(px, -py, -2), q.identity(), new T.Vector3(w, h, 26)); links.setMatrixAt(n, m4); links.setColorAt(n++, c.set(B.color(b.t))); }; if (still(rt) && rt.t === b.t) add(x + U / 2, y, 18, 38); if (still(dn) && dn.t === b.t) add(x, y + U / 2, 38, 18); }
      }
      links.count = n; links.instanceMatrix.needsUpdate = true; if (links.instanceColor) links.instanceColor.needsUpdate = true;
      const p = B.p, gh = p ? B.ghost() : []; ghosts.forEach((o, i) => { const w = gh[i]; o.visible = !!w; if (w) { o.position.set((w.c + .5) * U, -((w.r - 2) * U + U / 2), -18); o.material.color.set(w.t === B.GOLD ? '#ffd23f' : B.color(w.t)); o.material.opacity = .85; } });
      sel.visible = !!p; halo.visible = !!p && p.a === B.GOLD;
      if (p) { const x = (p.c + p.pox + .5) * U, y = (p.r + p.frac - 2) * U + U / 2; put('pa', p.a, x, y, 26, 1, 1, 1, Math.sin(t * 2.2) * .35); put('pb', p.b, x + Math.sin(p.vrot) * U, y - Math.cos(p.vrot) * U, 26, 1, 1, 1, Math.sin(t * 2.2 + 1) * .35); sel.position.set(x, -y, 42); sel.material.opacity = .5 + .35 * Math.sin(t * 8); halo.position.set(x, -y, 10); }
      for (const [id, o] of live) if (!seen.has(id)) { live.delete(id); free(o); }
      G.position.set((Math.random() - .5) * B.shake * 9, (Math.random() - .5) * B.shake * 9, 0); slab.frame.material = B.dng && Math.sin(t * 12) > 0 ? D3.glow('#ff3b4b', 2) : D3.glow('#4a7dff', .9);
    }
  });
})();
