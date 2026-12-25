// [D53-25] 그림 사인 맞히기 3D 화면 (games/doodle/view3d.js) — 문제 · 점수 · 시간 · 그리기 판정은 game.js 그대로
//   진짜 스프링 스케치북 위에 3D 연필이 두툼한 물감 선을 그림. 선이 바뀔 때(P.rev)만 다시 만듦
(function () {
  const D3 = window.D3, T = D3.T, PI = Math.PI, X = window.__dd, cls = (e, c) => e.classList.contains(c), css = e => getComputedStyle(e);
  const MAX = 2200, white = () => D3.plastic('#ffffff', { roughness: .45 });
  const grid = h => D3.ctex(672, h * 2, (g, W, H) => { g.fillStyle = '#fffdf4'; g.fillRect(0, 0, W, H); g.strokeStyle = '#dbe5f5'; g.lineWidth = 2; g.beginPath(); for (let x = 0; x < W; x += 48) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = 0; y < H; y += 48) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); });
  // 스케치북: 두꺼운 표지 + 종이 묶음 + 스프링. 원점 = 왼쪽 위, 종이 앞면 z = 0
  function book(w, h) {
    const g = new T.Group(), cx = w / 2, cy = -h / 2, cv = D3.mesh(D3.extrude(D3.rrect(w + 14, h + 14, 12), 9, 3), D3.plastic('#e8303e', { roughness: .5 }), cx, cy, -19); g.add(cv);
    for (let i = 0; i < 3; i++) g.add(D3.mesh(D3.extrude(D3.rrect(w - 1 + i * .5, h - 1, 8), 4, .8), D3.mat('dd_pp' + (i % 2), { color: i % 2 ? '#e6dcc2' : '#fffaf0', roughness: .9 }), cx + (2 - i) * .8, cy - (2 - i) * 1.4, -12.6 + i * 4));
    const p = new T.Mesh(D3.geo('dd_pg' + w + '_' + h, () => { const s = new T.ShapeGeometry(D3.rrect(w - 1, h - 1, 8), 6), q = s.attributes.position, u = s.attributes.uv; for (let i = 0; i < q.count; i++) u.setXY(i, q.getX(i) / w + .5, q.getY(i) / h + .5); return s; }), new T.MeshStandardMaterial({ map: grid(h), roughness: .92 })); p.position.set(cx, cy, 0); p.receiveShadow = true; g.add(p);
    const n = Math.floor(w / 21), o = D3.many(D3.geo('dd_sp', () => new T.TorusGeometry(8, 1.5, 8, 22)), D3.metal('#d6deee'), n * 2), d = D3.many(D3.geo('dd_hole', () => new T.CircleGeometry(2.6, 14)), D3.mat('dd_hole', { color: '#5a4630', roughness: 1 }), n * 2, false); o.begin(); d.begin();
    for (let i = 0; i < n; i++) for (const k of [-2.6, 2.6]) { const x = 12 + i * ((w - 24) / (n - 1)) + k; o.put(x, 1, -4, [1, 1, 1], 0, PI / 2 - .12, 0); d.put(x, 7.5, .3, 1); } o.end(); d.end(); g.add(o, d); return g;
  }
  // 연필: 심 끝이 원점, 몸은 오른쪽 위 앞으로
  function pencil(L = 118) {
    const g = new T.Group(), i = new T.Group(), hex = D3.geo('dd_px', () => new T.CylinderGeometry(6, 6, 1, 6)), b = D3.mesh(hex, D3.plastic('#ffc21f'), 0, 18 + (L - 34) / 2, 0); b.scale.y = L - 34;
    i.add(b, D3.mesh(D3.geo('dd_pc', () => new T.CylinderGeometry(6, 1.7, 14, 6)), D3.mat('dd_pw', { color: '#f0c890', roughness: .7 }), 0, 11, 0), D3.mesh(D3.geo('dd_pt', () => new T.ConeGeometry(1.8, 5, 12).rotateX(PI)), g.tip = new T.MeshStandardMaterial({ color: '#15204f', roughness: .5 }), 0, 2.4, 0), D3.mesh(D3.geo('dd_pf', () => new T.CylinderGeometry(6.3, 6.3, 8, 20)), D3.metal('#c9d3e0'), 0, L - 12, 0), D3.mesh(D3.geo('dd_pe', () => new T.CapsuleGeometry(5.6, 5, 6, 18)), D3.plastic('#ff7a9a', { roughness: .6 }), 0, L - 4, 0));
    i.rotation.set(.62, 0, -.62); g.add(i); g.i = i; return g;
  }
  // 두툼한 선: 이은 자리마다 둥근 마디. 같은 묶음 하나로 한꺼번에 그림
  function ink() {
    const m = () => new T.MeshStandardMaterial({ roughness: .34, metalness: .02 }), g = new T.Group(), a = D3.many(D3.geo('dd_rod', () => new T.CylinderGeometry(1, 1, 1, 9, 1, true)), m(), MAX, true, true), b = D3.many(D3.geo('dd_dot', () => new T.SphereGeometry(1, 10, 7)), m(), MAX, true, true); g.add(a, b);
    g.draw = list => { a.begin(); b.begin(); for (const s of list) { const r = s.w / 2, o = s.p, p = o.map((q, i) => i && i < o.length - 1 ? [(o[i - 1][0] + q[0] * 2 + o[i + 1][0]) / 4, (o[i - 1][1] + q[1] * 2 + o[i + 1][1]) / 4] : q); let l = null; const c = s.c === '#15204f' ? '#1d2f7a' : s.c; for (let i = 0; i < p.length; i++) { const q = p[i]; if (l && i < p.length - 1 && Math.hypot(q[0] - l[0], q[1] - l[1]) < 3.4) continue; if (l) { const dx = q[0] - l[0], dy = q[1] - l[1], L = Math.hypot(dx, dy); if (L > .01) a.put((q[0] + l[0]) / 2, (q[1] + l[1]) / 2, r * .45, [r, L, r], 0, 0, Math.atan2(-dy, dx) - PI / 2, c); } b.put(q[0], q[1], r * .45, r, 0, 0, 0, c); l = q; } } a.end(); b.end(); };
    return g;
  }
  const keys = (sel, col, o = {}) => D3.mirror(sel, {
    reuse: 0, key: e => e.offsetWidth + '_' + e.offsetHeight, make: (k, e) => { const w = e.offsetWidth, h = e.offsetHeight, m = D3.mesh(D3.extrude(D3.rrect(w, h, Math.min(16, h / 2)), 20, 4.5, { seg: 4 }), D3.plastic('#3345b0'), 0, 0, 0); return m; },
    place(b, r, e, dt) { const dn = e.matches(':active') && !e.disabled; b.position.set(r.cx, -r.cy, D3.damp(b.position.z, dn ? -18 : -9, 26, dt)); const c = col(e); if (b.c !== c) { b.c = c; b.material = D3.plastic(c, { roughness: .36 }); } }
  });
  let rev = -1, pad = null, tip = '';
  D3.pz({
    back: { top: .5, mid: .24, bot: .5 },
    css: `& .pad { background:none; box-shadow:none; overflow:visible; } & .pad::before, & .pad::after { display:none; } & .pad canvas, & .pad .pen { opacity:0 !important; } & .pad .cover { border-radius:12px; inset:0; }
      & .owl { background:none !important; filter:none; } & .cho .pz-btn, & .big2 .pz-btn, & .tools .pz-btn { background:none !important; box-shadow:none !important; } & .tools .cl { background:none !important; box-shadow:none !important; } & .tbar { background:none; box-shadow:none; } & .tbar i { opacity:0; }
      & .teams div { background:none; box-shadow:none !important; } & .teams div i { opacity:0; }`,
    busy: () => !!X.S,
    build(G) {
      rev = -1; tip = '';
      D3.mirror('.pad', { reuse: 0, key: e => 'h' + e.offsetHeight, make: k => { const h = +k.slice(1), g = new T.Group(); g.add(book(336, h), g.ink = ink(), g.pen = pencil()); g.pen.k = 0; g.pen.visible = false; return g; }, place(o, r, e, dt) {
        pad = o; const P = X.P, p = e.querySelector('.pen'), on = cls(p, 'on'); o.position.set(r.x, -r.y, 0); if (P && P.rev !== rev) { rev = P.rev; o.ink.draw([...P.strokes, ...P.live]); D3.wake(.3); }
        const n = o.pen; n.k = D3.damp(n.k, on ? 1 : 0, 14, dt); n.visible = n.k > .04; const x = parseFloat(p.style.left) || 0, y = parseFloat(p.style.top) || 0; n.position.set(x, -y, 3 + (1 - n.k) * 60); n.scale.setScalar(.6 + n.k * .4); n.i.rotation.z = -.62 + Math.sin(D3.t * 17) * (on ? .05 : 0); n.i.rotation.x = .62 + Math.sin(D3.t * 13) * (on ? .04 : 0); if (on || n.visible) D3.wake(.2);
        const l = P && (P.live[P.live.length - 1] || P.strokes[P.strokes.length - 1]), c = (l && l.c) || (P && P.color); if (c && c !== tip) { tip = c; n.tip.color.set(c); }
      } });
      D3.mirror('.owl', { make: () => D3.char('bukang'), place(o, r, e, dt) { const w = cls(e, 'win'), s = cls(e, 'sad'), d = cls(e, 'draw'); o.play(w ? 'cheer' : s ? 'sad' : d ? 'think' : 'wave'); o.tick(dt); o.scale.setScalar(104); o.rotation.y = -.35; o.rotation.z = d ? Math.sin(D3.t * 6) * .04 : 0; o.position.set(312, -(e.offsetTop + 99), 26); } });
      keys('.cho .pz-btn', e => cls(e, 'ok') ? '#1fb85a' : cls(e, 'ng') ? '#a83048' : '#3345b0'); keys('.big2 .pz-btn', e => cls(e, 'hot') ? (e.disabled ? '#7a3a4c' : '#ff3b6b') : '#3345b0'); keys('.tools .pz-btn', e => cls(e, 'on') ? '#ffc21f' : '#3345b0');
      D3.mirror('.tools .cl', { reuse: 0, key: e => e.dataset.c, make: k => { const g = new T.Group(); g.r = D3.mesh(D3.geo('dd_pr', () => new T.TorusGeometry(18, 3.4, 12, 44)), white()); const c = D3.mesh(D3.geo('dd_pd', () => new T.SphereGeometry(17, 32, 16)), D3.plastic(k === '#15204f' ? '#1d2f7a' : k, { roughness: .2 })); c.scale.z = .42; g.add(g.r, c); return g; }, place(o, r, e) { const on = cls(e, 'on'); o.position.set(r.cx, -r.cy, on ? 8 : -4); o.scale.setScalar(r.w / 40); o.r.material = on ? D3.glow('#ffc21f', 1.2) : white(); } });
      D3.mirror('.tbar', { reuse: 0, make: () => { const g = new T.Group(), cap = D3.geo('dd_tb', () => new T.CapsuleGeometry(1, 1, 8, 16).rotateZ(PI / 2)); g.t = D3.mesh(D3.extrude(D3.rrect(340, 12, 6), 8, 2), D3.mat('dd_tr', { color: '#0a0f2c', roughness: .5 }), 168, 0, -6); g.f = D3.mesh(D3.geo('dd_tf', () => new T.CylinderGeometry(1, 1, 1, 18).rotateZ(PI / 2)), g.m = new T.MeshStandardMaterial({ color: '#3fe07a', emissive: '#3fe07a', emissiveIntensity: .5, roughness: .3 })); g.e = D3.mesh(D3.geo('dd_te', () => new T.SphereGeometry(1, 16, 12)), g.m); g.b = D3.mesh(g.e.geometry, g.m); g.e.scale.setScalar(4.4); g.b.scale.setScalar(4.4); g.add(g.t, g.f, g.e, g.b); return g; }, place(o, r, e) { const k = Math.max(.001, e.firstChild.getBoundingClientRect().width / Math.max(1, e.getBoundingClientRect().width)), w = 328 * k; o.position.set(r.x, -r.cy, 0); o.f.scale.set(w, 4.4, 4.4); o.f.position.x = 4 + w / 2; o.b.position.x = 4; o.e.position.x = 4 + w; const c = k > .5 ? '#3fe07a' : k > .22 ? '#ffd23f' : '#ff3b6b'; if (o.c !== c) { o.c = c; o.m.color.set(c); o.m.emissive.set(c); } } });
      D3.mirror('.teams > div', { reuse: 0, key: e => e.offsetWidth + e.style.getPropertyValue('--tc').trim(), make: (k, e) => { const g = new T.Group(), c = e.style.getPropertyValue('--tc').trim(), w = e.offsetWidth; g.p = D3.mesh(D3.extrude(D3.rrect(w, 44, 13), 14, 3.5), D3.plastic('#141c50'), 0, 0, -10); const s = D3.rrect(w + 5, 49, 15); s.holes.push(D3.rrect(w - 4, 40, 11)); g.r = D3.mesh(D3.extrude(s, 18, 2), D3.glow(c, 1.1), 0, 0, -9); const b = D3.mesh(D3.geo('dd_te', () => new T.SphereGeometry(1, 16, 12)), D3.plastic(c), -w / 2 + 16, 0, 2); b.scale.setScalar(7.5); g.add(g.p, g.r, b); return g; }, place(o, r, e) { const on = cls(e, 'on'); o.position.set(r.cx, -r.cy, on ? 8 : -4); o.r.visible = on; } });
    },
    title(P) { const b = book(150, 128), k = pencil(120), n = ink(); b.add(n); b.position.set(2, 42, 6); b.rotation.set(-.12, -.18, 0); const L = X.DR.cap.s.map((q, i) => ({ p: q.map(([x, y]) => [30 + x * .9, 22 + y * .9]), c: ['#e0284f', '#1b7fe0', '#ff8a14', '#14a04a'][i % 4], w: 5 })); n.draw(L); k.position.set(132, -90, 4); b.add(k); b.tickT = (dt, t) => { k.position.x = 118 + Math.sin(t * 5) * 14; k.position.y = -89 + Math.sin(t * 9) * 2; }; P.add(b); }
  });
})();
