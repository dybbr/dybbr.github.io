// [D53-14] 볼카운트 지킴이 3D 화면 (games/count/view3d.js) — 문제 · 판정 · 누르는 자리는 game.js 그대로
//   두꺼운 전광판에 진짜 전구가 켜지고, 너구리 투수가 마운드에서 나를 향해 던짐
(function () {
  const D3 = window.D3, T = D3.T, PI = Math.PI; let slab = null, key = '', pt = 9, was = false;
  D3.pz({
    back: { top: .5, mid: .18, bot: .45 },
    css: `& .cb { background:none; box-shadow:none; } & .lamp { background:none !important; } & .lamp:not(.ok):not(.ng) { box-shadow:none; } & .cb.off .lamp::after { color:#ffffff66; z-index:2; } & .rac, & .fb { background:none; filter:none; }`,
    build(G) {
      slab = null; key = ''; pt = 9;
      D3.mirror('.cb .lamp', { reuse: 0, key: e => /\b([bso])\b/.exec(e.closest('.row').className.replace('row', ''))[1], make: k => D3.bulb({ s: '#ffc81f', b: '#2fd86c', o: '#ff2f5e' }[k]), place(o, r, e, dt) { const p = e.matches(':active'); o.position.set(r.cx, -r.cy, p ? -18 : -12); o.scale.setScalar(r.w * .4); if (o.on !== e.classList.contains('on')) D3.wake(.4); o.set(e.classList.contains('on')); } });
      D3.mirror('#rac', { make: () => { const c = D3.char('raccoon'); c.b = D3.ball('white', .09); c.hold(c.b, 'R'); return c; }, place(o, r, e, dt) { const c = e.classList; if (pt < .45) o.play('pitch', { p: Math.min(1, .35 + pt * 1.9) }); else o.play(c.contains('laugh') ? 'cheer' : c.contains('shock') ? 'hit' : 'ready'); o.b.visible = pt > .9 || pt < .06; o.tick(dt); o.scale.setScalar(r.h * .92); o.position.set(180, -(r.y + r.h - 2), -30); } });
      D3.mirror('.fb', { make: () => D3.ball('white', 1), place(o, r, e, dt) { const on = e.classList.contains('go') && +getComputedStyle(e).opacity > .1; o.visible = on; if (!on) return; const k = D3.clamp((r.w / 26 - .5) / 1.4, 0, 1); o.scale.setScalar(r.w * .5 * (1 - k * .16)); o.position.set(r.cx, -r.cy, k * 170); o.position.x = 180 + (r.cx - 180) * (1 - k * .14); o.rotation.x -= dt * 24; D3.wake(.2); } });
      const m = new T.Group(), d = new T.Mesh(D3.geo('ck_m', () => new T.SphereGeometry(1, 56, 14, 0, PI * 2, 0, PI / 2)), new T.MeshStandardMaterial({ map: D3.dirtTex('night', [5, 2]), roughness: 1 })); d.scale.set(120, 26, 70); d.receiveShadow = true; m.add(d, D3.mesh(D3.rbox(40, 5, 10, 2, 2), D3.mat('gl_rub', { color: '#ffffff', roughness: .5 }), 0, 25, 14)); m.rotation.x = .22; G.add(m); G.md = m;
    },
    title(P) { ['s', 'b', 'o'].forEach((k, i) => { const b = D3.bulb({ s: '#ffc81f', b: '#2fd86c', o: '#ff2f5e' }[k]); b.scale.setScalar(22); b.position.set(24 + i * 56, 52, 20); b.tickT = (dt, t) => b.set(((t * 1.6) | 0) % 4 > i); P.add(b); }); const s = D3.mesh(D3.rbox(176, 66, 14, 12, 3), D3.mat('ck_t', { color: '#0a0d22', roughness: .4, metalness: .2 }), 80, 52, 4); P.add(s); const r = D3.char('raccoon'); r.scale.setScalar(122); r.position.set(86, -98, 10); r.rotation.y = -.35; r.play('cheer'); r.tickT = dt => r.tick(dt); P.add(r); },
    frame(dt, t, el, G) {
      const c = el.querySelector('.cb'), r = D3.rect(c), k = [r.x | 0, r.y | 0, r.w | 0, r.h | 0].join(); if (k !== key) { key = k; if (slab) G.remove(slab); slab = D3.slab(r.x + 7, r.y + 7, r.w - 14, r.h - 14, { c: '#090b1e', z: -46, d: 26, r: 16, frame: D3.metal('#5a6488', { roughness: .36 }) }); G.add(slab); }
      const q = D3.rect(el.querySelector('#rac')); G.md.position.set(180, -(q.y + q.h + 20), -44); const fb = el.querySelector('.fb'), go = fb.classList.contains('go') && +getComputedStyle(fb).opacity > .1; if (go && !was) pt = 0; was = go; pt += dt; if (pt < 1) D3.wake(.2);
    }
  });
})();
