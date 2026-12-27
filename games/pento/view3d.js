// [D53-02] 싹쓸이 펜토미노 3D 화면 (games/pento/view3d.js) — 끌기 · 놓기 · 줄 지우기는 game.js 그대로
//   스킨 3가지: a 막내 장난감(반들반들한 플라스틱 판) · b 야구장(흙 판에 잔디 칸) · c 원목 보드게임. 한 칸 = 40
(function () {
  const D3 = window.D3, T = D3.T, P = window.__p, V = P.v3, U = 40, N = V.N, C = V.C, $ = id => document.getElementById(id);
  let root, table, frags = new Map(), mid = -1, skin = '', pool = [], used = 0, last = '', ghost;
  D3.host = () => { const L = P.L, r = $('pStage'); return { el: r, w: r.clientWidth, h: r.clientHeight, s: L.cell / L.dpr / U, ox: L.bx / L.dpr, oy: L.by / L.dpr }; };
  const u = v => v * U / P.L.cell, ux = x => u(x - P.L.bx), uy = y => u(y - P.L.by);
  const tx = (n, rep) => { const t = D3.tex('assets/' + n + '.jpg', { repeat: true }).clone(); t.repeat.set(rep, rep); t.needsUpdate = true; return t; };
  const lum = c => { const q = new T.Color(c).convertLinearToSRGB(); return q.r * .3 + q.g * .59 + q.b * .11; };
  // 조각 재질: 색 · 스킨별
  const mats = {}; function mat(ci, gray) { const k = V.theme + (gray ? 'g' : ci); if (mats[k]) return mats[k]; const c = gray ? '#9b9b9b' : V.T.colors[ci]; return mats[k] = V.theme === 'c' ? D3.mat('ptw' + k, { map: tx('maple', .3), color: new T.Color(c).multiplyScalar(1.12), roughness: .46, clearcoat: .35, clearcoatRoughness: .35 }, true) : D3.plastic(c, V.theme === 'a' ? { roughness: .26 } : {}); }
  const geos = {}; function geoOf(cells) { const k = cells.map(c => c.x + '.' + c.y).sort().join(' '); return geos[k] || (geos[k] = D3.poly(cells, U, V.theme === 'c' ? { d: 13, cush: 3.2, r: .1 } : { d: 13 })); }
  const deco = {}; function decal(ci) { const c = V.T.colors[ci], w = V.theme === 'c', k = V.theme + ci; return deco[k] || (deco[k] = new T.MeshStandardMaterial({ transparent: true, roughness: .6, map: D3.ctex(96, 96, g => { g.font = `900 74px "Arial Rounded MT Bold","Arial Black",${D3.F.num}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const s = C.LETTERS[ci], L = lum(c); g.fillStyle = w ? 'rgba(255,240,210,.4)' : 'rgba(255,255,255,.5)'; g.fillText(s, 50, 54); g.fillStyle = w ? 'rgba(58,30,12,.8)' : L > .6 ? 'rgba(60,45,0,.55)' : 'rgba(0,0,20,.5)'; g.fillText(s, 47, 50); }) })); }
  function dress(o, cells, ci, gray, x0 = 0, y0 = 0) {   // o = {g, m, d} 한 조각
    const loc = cells.map(c => ({ x: c.x - x0, y: c.y - y0 })), g = geoOf(loc); o.m.geometry = g; o.m.material = mat(ci, gray); const lk = cells.find(c => c.k === C.LETTER_K[C.LETTERS[ci]]); o.d.visible = !!lk && !gray; if (lk) { o.d.material = decal(ci); o.d.position.set((lk.x - x0 + .5) * U, -(lk.y - y0 + .5) * U, g.top + .25); }
  }
  const mk = () => { const g = new T.Group(), i = new T.Group(), m = D3.mesh(new T.BufferGeometry(), mat(0), 0, 0, 0), d = new T.Mesh(D3.geo('ptD', () => new T.PlaneGeometry(26, 26)), decal(0)); i.add(m, d); g.add(i); root.add(g); return { g, i, m, d }; };
  function build() {
    if (table) { D3.root.remove(table); } table = new T.Group(); D3.root.add(table); const L = P.L, th = V.theme, S = N * U, pd = u(L.pad), tr = L.tray, box = [[-pd, -pd, S + pd * 2, S + pd * 2, U * .42], [ux(tr.x), uy(tr.y), u(tr.w), u(tr.h), U * .42]];
    const floor = new T.Mesh(D3.geo('plane1', () => new T.PlaneGeometry(1, 1)), new T.MeshStandardMaterial({ map: th === 'b' ? D3.grassTex('day', [3, 3]) : tx(th === 'a' ? 'tray' : 'felt', 9), roughness: th === 'a' ? .5 : .95, color: th === 'b' ? '#c4d0b4' : '#ffffff' })); floor.scale.setScalar(2600); floor.position.set(S / 2, -S / 2, -26); floor.receiveShadow = true; table.add(floor);
    const wood = th === 'c' ? new T.MeshStandardMaterial({ map: tx('walnut', .006), roughness: .5 }) : th === 'b' ? new T.MeshStandardMaterial({ map: D3.dirtTex('day', [.004, .004]), roughness: .95, color: '#f4e6da' }) : D3.plastic('#eef0f2', { roughness: .3 }), rim = th === 'c' ? wood : th === 'b' ? D3.mat('ptRim', { color: '#fbf6ea', roughness: .6 }) : D3.plastic('#ffd23f', { roughness: .3 });
    box.forEach(([x, y, w, h, r]) => { const m = D3.mesh(D3.extrude(D3.rrect(w, h, r), 20, 3), wood, x + w / 2, -(y + h / 2), -15); table.add(m); const s = D3.rrect(w - 1, h - 1, r); s.holes.push(D3.rrect(w - pd * (th === 'c' ? 1.5 : 1.15), h - pd * (th === 'c' ? 1.5 : 1.15), r * .8)); table.add(D3.mesh(D3.extrude(s, th === 'c' ? 13 : 9, 1.8), rim, x + w / 2, -(y + h / 2), -1.5)); });
    const tg = D3.rbox(U * .92, U * .92, 8, 3.4, 2), tm = th === 'b' ? new T.MeshStandardMaterial({ map: tx('grass', .16), roughness: 1, color: '#e6ffd0' }) : th === 'c' ? new T.MeshStandardMaterial({ map: tx('walnut', .5), roughness: .6, color: '#8a6a50' }) : D3.plastic('#d9dee4', { roughness: .35 }), tiles = new T.InstancedMesh(tg, tm, N * N), m4 = new T.Matrix4(), col = new T.Color(); tiles.receiveShadow = true;
    for (let i = 0; i < N * N; i++) { const x = i % N, y = i / N | 0; tiles.setMatrixAt(i, m4.makeTranslation((x + .5) * U, -(y + .5) * U, -5)); tiles.setColorAt(i, col.set((x + y) % 2 ? (th === 'a' ? '#ffffff' : '#b4c2a6') : (th === 'a' ? '#eef1f5' : '#ffffff'))); } table.add(tiles);
  }
  function sync() {
    const seen = new Set(); V.fragments().forEach(f => { const k = f.ci + ':' + (V.gray ? 'g' : '') + f.cells.map(c => c.x + '.' + c.y).join(' '); seen.add(k); if (frags.has(k)) return; const o = mk(); let x0 = 99, y0 = 99; f.cells.forEach(c => { x0 = Math.min(x0, c.x); y0 = Math.min(y0, c.y); }); dress(o, f.cells, f.ci, V.gray, x0, y0); o.g.position.set(x0 * U, -y0 * U, 0); frags.set(k, o); if (frags.ready) D3.tween(.3, q => { o.g.position.z = 30 * (1 - D3.ease.bounce(q)); }); });
    for (const [k, o] of frags) if (!seen.has(k)) { frags.delete(k); root.remove(o.g); } frags.ready = true;
  }
  V.clear = (list, ox, oy) => {   // 지워지는 칸: 중심부터 차례로 튀어 올라 사라짐
    const one = geoOf([{ x: 0, y: 0 }]); list.forEach(c => { const o = D3.mesh(one, mat(c.ci)), g = new T.Group(); o.position.set(-U / 2, U / 2, 0); g.add(o); g.position.set((c.x + .5) * U, -(c.y + .5) * U, 0); root.add(g); const dl = (Math.abs(c.x - ox) + Math.abs(c.y - oy)) * .02, rx = (Math.random() - .5) * 9, ry = (Math.random() - .5) * 9, vx = (Math.random() - .5) * 90; let b = 0;
      D3.tween(.5, q => { if (!b && q > .2) { b = 1; D3.fx.sparks((c.x + .5) * U, (c.y + .5) * U, 3, [V.T.colors[c.ci], '#ffffff'], 30); } g.position.z = 170 * q; g.position.x = (c.x + .5) * U + vx * q; g.rotation.set(rx * q, ry * q, 0); g.scale.setScalar(q < .3 ? 1 + q * .6 : Math.max(.001, 1.18 * (1 - (q - .3) / .7))); }, () => root.remove(g), dl); });
  };
  function hero() {
    const im = document.querySelector('.pHero'); if (!im) return; if (im.dataset.d3 === V.theme) { if (im.s3 && !im.is3) { im.src = im.s3; im.is3 = 1; } return; } if (!im.dataset.d3) im.s2 = im.src; im.dataset.d3 = V.theme; const g = new T.Group(); V.HERO.forEach(h => { const cells = h[1].map(q => ({ x: q[0], y: q[1], k: q[2] })), o = { m: D3.mesh(new T.BufferGeometry(), mat(0)), d: new T.Mesh(D3.geo('ptD', () => new T.PlaneGeometry(26, 26)), decal(0)) }, p = new T.Group(); let x0 = 99, y0 = 99; cells.forEach(c => { x0 = Math.min(x0, c.x); y0 = Math.min(y0, c.y); }); dress(o, cells, C.LETTERS.indexOf(h[0]), false, x0, y0); p.add(o.m, o.d); p.position.set((x0 - 5) * U, (3 - y0) * U, 0); g.add(p); });
    const w = V.theme === 'c' ? '#5a3a24' : V.theme === 'b' ? '#a9633c' : '#eef0f2', f = D3.mesh(D3.extrude(D3.rrect(424, 264, 16), 22, 3), D3.mat('ptH' + w, { color: w, roughness: .7 }), 0, 0, -12); g.add(f); g.rotation.x = -.42; im.is3 = 1; im.src = im.s3 = D3.snap(g, { w: 720, h: 420, fov: 26, pos: [0, 0, 760], at: [0, -4, 0], bg: V.theme === 'b' ? '#3f8a36' : V.theme === 'c' ? '#22356b' : '#cfd6de' });
  }
  D3.view({
    css: `html.d3 #pBg, html.d3 #pMid { visibility:hidden; }`,
    init() { D3.mood('day'); D3.sun = { x: -.5, y: 1.05, z: 1.25, r: 430 }; root = new T.Group(); D3.root.add(root); ghost = {}; },
    off() { const im = document.querySelector('.pHero'); if (im && im.is3) { im.src = im.s2; im.is3 = 0; } },
    fit(L) { D3.eyeBase.y = L.cy + (L.w > L.h ? 380 : 560); if (root && P.L) build(); }   /* 눈을 아래쪽에 두어 조각 앞 옆면이 보이게 (판 자리는 그대로) */, busy: () => P.S.started && !P.S.paused && !P.S.over,
    frame(dt, t) {
      const L = P.L; if (!L) return; const key = [L.cell, L.W, L.H, V.theme].join(); if (key !== last) { const sk = last.split(',')[3] !== V.theme; last = key; if (sk) { for (const [k, o] of frags) root.remove(o.g); frags.clear(); frags.ready = false; Object.keys(geos).forEach(k => delete geos[k]); mid = -1; } D3.fit(); build(); }
      if (mid !== V.mid) { mid = V.mid; sync(); } hero();
      used = 0; for (const e of V.list) {
        const o = pool[used] || (pool[used] = mk()); used++; o.g.visible = true; const ks = e.p.cells.map(c => c.x + '.' + c.y).join(' ') + e.p.ci + (e.gray ? 'g' : '') + V.theme; if (o.k !== ks) { o.k = ks; dress(o, e.p.cells, e.p.ci, e.gray); } const z = C.size(e.p.cells); o.i.position.set(-z.w * U / 2, z.h * U / 2, 0);
        if (e.ghost) { o.g.position.set((e.gx + z.w / 2) * U, -(e.gy + z.h / 2) * U, -7); o.g.scale.set(1, 1, .8); o.g.rotation.set(0, 0, 0); o.vx = 0; continue; }
        const x = ux(e.cx), y = uy(e.cy), tz = e.lifted ? 46 : 0; o.z = o.id === e.p ? D3.damp(o.z, tz, 18, dt) : tz * .2; const vx = o.id === e.p ? (x - o.x) : 0, vy = o.id === e.p ? (y - o.y) : 0; o.vx = D3.damp(o.vx || 0, vx, 10, dt); o.vy = D3.damp(o.vy || 0, vy, 10, dt); o.x = x; o.y = y; o.id = e.p;
        const lift = o.z / 1150; o.g.position.set(x + (x - D3.L.cx - D3.ex) * -lift, -(y + (y - D3.L.cy - D3.ey) * -lift), o.z); o.g.scale.setScalar(e.k * (1 - lift)); o.g.rotation.set(D3.clamp(o.vy * .02, -.3, .3), D3.clamp(o.vx * .02, -.3, .3) + (e.lifted ? 0 : Math.sin(t * 1.4 + used) * .05), -e.ang);
      }
      for (let i = used; i < pool.length; i++) { pool[i].g.visible = false; pool[i].id = null; }
    }
  });
})();
