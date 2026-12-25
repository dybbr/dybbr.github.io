// [D53-11] 숫자야구 추리왕 3D 화면 (games/numbase/view3d.js) — 추리 · 판정 · 누르는 자리는 game.js 그대로
//   두꺼운 전광판에 전구와 숨긴 공 3개, 공 받침에서 숫자 공을 꺼내 던짐. 너구리 투수도 3D
(function () {
  const D3 = window.D3, T = D3.T, PI = Math.PI, num = u => { const m = /n(\d)\.webp/.exec(u || ''); return m ? +m[1] : 0; };
  const back = (sel, o) => ({ sel, o });
  let slabs = [];
  const fitSlab = (el, G) => { for (const s of slabs) { const e = el.querySelector(s.sel); if (!e) continue; const r = D3.rect(e), k = [r.x | 0, r.y | 0, r.w | 0, r.h | 0].join(); if (k === s.k) continue; s.k = k; if (s.g) G.remove(s.g); s.g = D3.slab(r.x + 6, r.y + 6, r.w - 12, r.h - 12, s.o); G.add(s.g); } };
  D3.pz({
    css: `& .board { background:none; box-shadow:none; } & .board .hid i, & .rac, & .hist .r .g i, & .fly { background-image:none !important; filter:none !important; } & .board .cnt i { background:none !important; box-shadow:none !important; } & .hist { background:none; box-shadow:none; }
      & .pick span.f, & .keys button { background-image:none !important; filter:none; } & .keys button.used { opacity:1; } & .pick span { box-shadow:none; background-color:transparent; } & .hist .r { background:#ffffff12; }`,
    back: { mid: .3 },
    build(G) {
      slabs = [back('.board', { c: '#07091a', z: -40, d: 22, r: 14, frame: D3.metal('#5a6488', { roughness: .4 }) }), back('.hist', { c: '#131c58', z: -40, d: 14, r: 14, pad: 5 })];
      const dish = D3.mat('nb_d', { color: '#0b1138', roughness: .55 }), rim = D3.metal('#8fa4d8', { roughness: .3 }), sock = () => { const g = new T.Group(), a = new T.Mesh(D3.geo('nb_s', () => new T.CircleGeometry(1, 40)), dish), b = D3.mesh(D3.geo('nb_r', () => new T.TorusGeometry(1.03, .07, 10, 44)), rim); a.receiveShadow = true; g.add(a, b); return g; };
      for (const [s, r, z] of [['#pick span', 25, -22], ['#keys button', 28, -24]]) D3.mirror(s, { reuse: 0, make: sock, place(o, q) { o.position.set(q.cx, -q.cy, z); o.scale.setScalar(r); } });
      const R = (o, r, dt) => { o.rotation.x = D3.damp(o.rotation.x, 0, 9, dt); };
      D3.mirror('#keys button', { reuse: 0, key: e => { const c = e.classList; return e.dataset.n + (c.contains('mx') || c.contains('used') ? 'x' : 'n') + (c.contains('used') ? 'u' : ''); }, make: k => D3.numBall(+k[0], k[1]), place(o, r, e, dt, first) { if (first) { o.rotation.x = -1.6; o.position.z = 40; } const u = o.mk[2] === 'u', p = e.matches(':active'); o.position.set(r.cx, -r.cy, D3.damp(o.position.z, u ? -24 : p ? -10 : 0, 14, dt)); o.scale.setScalar(u ? 20 : 26.5); const off = e.parentNode.classList.contains('off'); o.rotation.y = off || u ? 0 : Math.sin(D3.t * 1.1 + r.cx * .03 + r.cy) * .16; o.rotation.z = e.parentNode.classList.contains('memo') ? Math.sin(D3.t * 9 + r.cx) * .12 : 0; R(o, r, dt); if (Math.abs(o.rotation.x) > .02) D3.wake(.2); } });
      D3.mirror('#pick span', { reuse: 0, key: e => e.classList.contains('f') && e.style.opacity !== '0' ? String(num(e.getAttribute('style'))) : null, make: k => D3.numBall(+k), out: (o, d) => { d(); }, place(o, r, e, dt, first) { if (first) { o.position.z = 90; o.rotation.x = -4; D3.wake(.6); } o.position.set(r.cx, -r.cy, D3.damp(o.position.z, 0, 12, dt)); o.scale.setScalar(24); R(o, r, dt); } });
      D3.mirror('.board .hid i', { reuse: 0, key: e => { const n = num(e.getAttribute('style')); return n ? 'n' + n : 'q'; }, make: k => D3.numBall(k === 'q' ? 0 : +k[1], k === 'q' ? 'q' : 'n'), place(o, r, e, dt, first) { if (first && o.mk !== 'q') { o.rotation.y = -6.5; D3.wake(1.2); } o.position.set(r.cx, -r.cy, 14); o.scale.setScalar(o.mk === 'q' ? 27 : 29); o.rotation.y = o.mk === 'q' ? Math.sin(D3.t * 1.3 + r.cx) * .35 : D3.damp(o.rotation.y, 0, 5, dt); } });
      D3.mirror('.board .cnt i', { reuse: 0, key: e => e.parentNode.className[0], make: k => D3.bulb({ s: '#ffc81f', b: '#2fd86c', o: '#ff2f5e' }[k]), place(o, r, e) { o.position.set(r.cx, -r.cy, -12); o.scale.setScalar(7); o.set(e.classList.contains('on')); } });
      D3.mirror('.hist .r .g i', { reuse: 0, key: e => String(num(e.getAttribute('style'))), make: k => D3.numBall(+k), place(o, r, e, dt, first) { if (first) { o.rotation.x = -3; D3.wake(.6); } o.position.set(r.cx, -r.cy, -8); o.scale.setScalar(r.w * .47); R(o, r, dt); } });
      D3.mirror('.fly', { reuse: 0, root: () => PZ.stage, key: e => String(num(e.getAttribute('style'))), make: k => D3.numBall(+k), place(o, r, e, dt, first) { if (first) o.y0 = r.cy; const k = D3.clamp((o.y0 - r.cy) / 300, 0, 1); o.position.set(r.cx, -r.cy, 30 + Math.sin(k * PI) * 170); o.scale.setScalar(24 + k * 3); o.rotation.x -= dt * 26; D3.wake(.3); } });
      D3.mirror('#rac', { reuse: 0, make: () => { const c = D3.char('raccoon'); c.scale.setScalar(150); c.bl = D3.ball('white', .085); c.hold(c.bl, 'R'); return c; }, place(o, r, e, dt) { const c = e.classList, p = c.contains('shock') ? 'hit' : c.contains('laugh') ? 'cheer' : PZ.stage.querySelector('.fly') ? 'think' : 'idle'; o.play(p); o.bl.visible = p === 'idle'; o.tick(dt); o.position.set(r.cx, -(r.y + r.h - 6), 10); o.rotation.y = -.35 + Math.sin(D3.t * .6) * .1; } });
      G.disc = new T.Mesh(D3.geo('nb_m', () => new T.CylinderGeometry(54, 62, 12, 48)), D3.mat('nb_md', { map: D3.dirtTex('night', [3, 1]), roughness: 1 })); G.disc.receiveShadow = true; G.add(G.disc);
    },
    busy: () => { const S = window.__nb.S; return !!(S && S.lock); },
    title(P) { [['3', 30, 28, 34, 0], ['7', 112, 34, 34, 1], ['0', 70, -40, 36, 2]].forEach(([n, x, y, r, i]) => { const b = D3.numBall(+n, n === '0' ? 'q' : 'n'); b.scale.setScalar(r); b.position.set(x, y, 40); b.tickT = (dt, t) => { b.position.y = y + Math.sin(t * 1.9 + i * 2) * 6; b.rotation.y = Math.sin(t * 1.2 + i) * .4; }; P.add(b); }); },
    frame(dt, t, el, G) { fitSlab(el, G); const r = el.querySelector('#rac'), q = r && D3.rect(r), on = q && q.w > 0; G.disc.visible = !!on; if (on) { G.disc.position.set(q.cx, -(q.y + q.h + 1), -20); G.disc.rotation.x = .2; } }
  });
})();
