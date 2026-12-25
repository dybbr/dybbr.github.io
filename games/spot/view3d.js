// [D53-26] 틀린 그림 찾기 3D 화면 (games/spot/view3d.js) — 그림 · 틀린 곳 · 판정 · 별은 game.js 그대로
//   두 그림은 눈으로 비교하는 놀이라 예전 그대로 또렷한 평면. 그 둘레의 액자 · 단추 · 찾은 표시 · 구장 · 첫 화면을 3D 로
(function () {
  const D3 = window.D3, T = D3.T, PI = Math.PI, X = window.__sp, cls = (e, c) => e.classList.contains(c), FX = { ...PZ.fx };
  const gold = () => D3.metal('#ffc94a', { roughness: .24 }), wood = c => D3.wood(c || '#a86a3a');
  // 액자 (안쪽 w × h, 가운데 원점): 나무 테 + 금줄 + 네 귀퉁이 금 단추
  function frame(w, h, c) {
    const g = new T.Group(), ring = (a, b, r) => { const s = D3.rrect(w + a, h + a, r + a / 2); s.holes.push(D3.rrect(w + b, h + b, r + b / 2)); return s; };
    g.w = D3.mesh(D3.extrude(ring(15, -6, 12), 26, 3.4, { seg: 4 }), c ? D3.plastic(c, { roughness: .35 }) : wood(), 0, 0, -8); g.l = D3.mesh(D3.extrude(ring(5, -4, 12), 30, 1.6), gold(), 0, 0, -7); g.add(g.w, g.l, D3.mesh(D3.extrude(D3.rrect(w, h, 10), 6, 1), D3.mat('sp_bk', { color: '#101a44', roughness: .8 }), 0, 0, -22));
    for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const b = D3.mesh(D3.geo('sp_nb', () => new T.SphereGeometry(4.6, 20, 12)), gold(), x * (w / 2 + .5), y * (h / 2 + .5), 6); g.add(b); } return g;
  }
  // 돋보기: 가운데 = 알, 손잡이는 오른쪽 아래
  function lens(r = 40) {
    const g = new T.Group(); g.add(D3.mesh(D3.geo('sp_lr', () => new T.TorusGeometry(1, .13, 14, 56)), gold()), new T.Mesh(D3.geo('sp_lg', () => new T.SphereGeometry(1, 36, 18)), new T.MeshPhysicalMaterial({ color: '#dff4ff', transparent: true, opacity: .28, roughness: .05, clearcoat: 1, depthWrite: false })));
    g.children[1].scale.z = .18; const h = new T.Group(); h.add(D3.mesh(D3.geo('sp_lh', () => new T.CapsuleGeometry(.15, 1.0, 8, 18)), D3.plastic('#e8303e'), 0, -1.86, 0), D3.mesh(D3.geo('sp_ln', () => new T.CylinderGeometry(.12, .12, .3, 16)), gold(), 0, -1.2, 0)); h.rotation.z = .72; g.add(h); g.scale.setScalar(r); return g;
  }
  const keys = (sel, col, o = {}) => D3.mirror(sel, {
    reuse: 0, key: e => e.offsetWidth + '_' + e.offsetHeight, make: (k, e) => D3.mesh(D3.extrude(D3.rrect(e.offsetWidth, e.offsetHeight, o.r || 16), 20, 4.5, { seg: 4 }), D3.plastic('#3345b0'), 0, 0, 0),
    place(b, r, e, dt) { b.position.set(r.cx, -r.cy, D3.damp(b.position.z, e.matches(':active') ? -18 : -9, 26, dt)); const c = col(e); if (b.c !== c) { b.c = c; b.material = D3.plastic(c, { roughness: .36 }); } }
  });
  const btn = e => cls(e, 'hot') ? '#ff3b6b' : cls(e, 'gold') ? '#ffc21f' : cls(e, 'cy') ? '#22b8dc' : cls(e, 'on') ? '#2fd0ee' : '#3345b0';
  // 찾은 곳 동그라미 · 힌트: 그림 위에 얹어야 해서 3D 로 찍은 사진을 씀
  const ringPic = c => () => { const g = new T.Group(); g.add(D3.mesh(new T.TorusGeometry(47, 8.6, 18, 72), D3.mat('sp_rg' + c, { color: c, metalness: .5, roughness: .22, emissive: c, emissiveIntensity: .35, envMapIntensity: 1.5 }))); return g; };
  const dashPic = () => { const g = new T.Group(); for (let i = 0; i < 12; i++) { const a = D3.mesh(D3.geo('sp_da', () => new T.TorusGeometry(49, 6, 12, 8, PI / 9)), D3.plastic('#ffffff')); a.rotation.z = i * PI / 6; g.add(a); } return g; };
  D3.pz({
    game: '#duo, #spSel, #game:not([style*="display: none"])', back: { top: .5, mid: .22, bot: .44 },
    css: `& .pic, & .sp.done .pic, & .pic.zoom { box-shadow:none; } & .dots i { background:none !important; box-shadow:none !important; } & .sp .tbar { background:none; } & .sp .tbar i { opacity:0; }
      & .sp .tools .pz-btn, & .sp .res .pz-btn, & .sp-sel .bot .pz-btn, & .sp-sel .tab { background:none !important; box-shadow:none !important; } & .sp-duo .sc { background:none; box-shadow:none; } & .ring, & .hintc { border-color:transparent; box-shadow:0 0 0 1px #0006, 0 0 10px #0005; } & .sp .tip, & .sp-duo .who, & .sp .info, & .sp .res .rt small { color:#fff; text-shadow:0 1px 3px #000, 0 0 6px #000; }`,
    init() {   // 그림(DOM) 위에서 튀는 불꽃은 예전 것이 보여야 함
      PZ.fx.sparks = FX.sparks; PZ.fx.ring = FX.ring; const o = { w: 220, h: 220, fov: 20, pos: [0, 0, 330], at: [0, 0, 0], css: 'center/100% 100%' }; D3.photos([['.ring', ringPic('#ffc81f'), o], ['.ring.b', ringPic('#22c8f0'), o], ['.ring.r', ringPic('#ff3b6b'), o], ['.hintc', dashPic, o]]);
    },
    busy: () => !!X.S,
    build(G, el) {
      D3.mirror('.pic', { reuse: 0, key: e => el.id === 'duo' ? (cls(e, 'p2') ? '#2f8bff' : '#ff3b6b') : 'w', make: k => { const g = frame(344, 229, k === 'w' ? null : k); g.h = D3.halo(230, '#ffd23f', .55); g.h.position.z = -40; g.add(g.h); return g; }, place(o, r, e) { o.position.set(r.cx, -r.cy, 0); const dn = el.classList.contains('done'); o.h.visible = dn; if (o.mk === 'w') o.w.material = cls(e, 'zoom') ? D3.plastic('#2fd0ee') : wood(); } });
      D3.mirror('.dots i', { reuse: 0, make: () => { const g = new T.Group(); g.a = D3.star(8.4, '#ffc81f'); g.b = D3.mesh(D3.geo('sp_sk', () => new T.TorusGeometry(6, 1.3, 10, 28)), D3.metal('#8fa4d8')); g.add(g.a, g.b); return g; }, place(o, r, e, dt, first) { const on = cls(e, 'on'); if (on && o.on === false) D3.pulse(o, 1.8, .4); o.on = on; o.a.visible = on; o.b.visible = !on; o.position.set(r.cx, -r.cy, 8); o.a.rotation.y = Math.sin(D3.t * 1.8 + r.cx * .05) * .6; } });
      D3.mirror('.sp .tbar', { reuse: 0, make: () => { const g = new T.Group(); g.t = D3.mesh(D3.geo('sp_tt', () => new T.CylinderGeometry(2.6, 2.6, 344, 12).rotateZ(PI / 2)), D3.mat('sp_tr', { color: '#0a0f2c', roughness: .5 }), 172, 0, 0); g.f = D3.mesh(D3.geo('sp_tf', () => new T.CylinderGeometry(3.2, 3.2, 1, 14).rotateZ(PI / 2)), g.m = new T.MeshStandardMaterial({ color: '#3fe07a', emissive: '#3fe07a', emissiveIntensity: .8 })); g.add(g.t, g.f); return g; }, place(o, r, e) { const m = new DOMMatrix(getComputedStyle(e.firstChild).transform).a, w = Math.max(.5, 344 * m); o.position.set(r.x, -r.cy, 8); o.f.scale.x = w; o.f.position.x = w / 2; const c = m > .5 ? '#3fe07a' : m > .2 ? '#ffd23f' : '#ff3b6b'; if (o.c !== c) { o.c = c; o.m.color.set(c); o.m.emissive.set(c); } } });
      keys('.sp .tools .pz-btn', btn); keys('.sp .res .pz-btn', btn); keys('.sp-sel .bot .pz-btn', btn); keys('.sp-sel .tab', e => !cls(e, 'on') ? '#26306e' : cls(e, 'easy') ? '#1fae58' : cls(e, 'normal') ? '#ef8a14' : '#d8305f', { r: 12 }); keys('.sp-duo .sc', e => cls(e, 'bl') ? '#143a78' : '#6a1636', { r: 12 });
    },
    title(P) {
      const mk = (x, y, z, ry, u) => { const g = frame(150, 100), i = new T.Mesh(D3.geo('plane1', () => new T.PlaneGeometry(1, 1)), new T.MeshBasicMaterial({ map: D3.tex(u), toneMapped: false })); i.scale.set(148, 98, 1); i.position.z = -4; g.add(i); g.scale.setScalar(.92); g.position.set(x, y, z); g.rotation.y = ry; P.add(g); return g; }, put = (g, o, x, y) => { o.position.set(x, y, 6); g.add(o); };
      const A = mk(62, 72, -30, -.12, '../bubble/assets/bg/day.jpg'), B = mk(76, -32, 26, -.2, '../bubble/assets/bg/day.jpg'); put(A, D3.ball('red', 11), -44, 14); put(A, D3.star(11), 8, 22); put(A, D3.ball('white', 11), 46, -26); put(B, D3.ball('red', 11), -44, 14); put(B, D3.star(11, '#38c8ff'), 8, 22); put(B, D3.ball('white', 11), 46, -26); const l = lens(30); l.position.set(20, -20, 84); l.tickT = (dt, t) => { l.position.x = 48 + Math.sin(t * .9) * 34; l.position.y = -18 + Math.sin(t * 1.4) * 14; }; P.add(l);
    }
  });
})();
