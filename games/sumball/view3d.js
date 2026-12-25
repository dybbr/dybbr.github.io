// [D53-02] 전광판 합 만들기 3D 화면 (games/sumball/view3d.js) — 규칙 · 누르는 자리는 game.js 그대로
//   숫자 공 = 실밥 야구공 + 튀어나온 숫자, 쇠공 = 무거운 쇳덩이, 이은 길 = 빛나는 관
(function () {
  const D3 = window.D3, T = D3.T;
  const RB = ['#ff3b6b', '#ffd23f', '#3fe07a', '#38e8ff', '#a77bff'];
  function numBall(v, kind) {
    const g = new T.Group(), b = D3.ball(kind === 'iron' ? 'black' : v >= 7 ? 'gold' : 'white', 1); b.rotation.set(.18, .72, 1.25); g.add(b); g.b = b;
    if (kind !== 'iron') { const l = D3.ballLabel(v, { c: v >= 7 ? '#8a1220' : '#d0182a', st: '#ffffff' }); g.add(l); g.l = l; }
    if (kind === 'g') { const r = new T.Mesh(D3.geo('sbRing', () => { const q = new T.TorusGeometry(1.13, .085, 12, 60), p = q.attributes.position, c = [], a = new T.Color(), b2 = new T.Color(); for (let i = 0; i < p.count; i++) { const k = ((Math.atan2(p.getY(i), p.getX(i)) / Math.PI / 2 + 1) % 1) * 5, j = k | 0; a.set(RB[j]).lerp(b2.set(RB[(j + 1) % 5]), k - j); c.push(a.r, a.g, a.b); } q.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return q; }), D3.geo('sbRingM', () => new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }))); g.add(r); g.ring = r; const s = D3.star(.3, '#ff3b9b'); s.position.set(.74, .74, .7); g.add(s); g.star = s; }
    const h = D3.halo(1.75, '#ffd23f', 0); h.position.z = -.4; g.add(h); g.h = h; const sr = new T.Mesh(D3.geo('sbSel', () => new T.TorusGeometry(1.1, .075, 10, 48)), new T.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false })); sr.position.z = .1; sr.visible = false; g.add(sr); g.sr = sr; return g;
  }
  let tube = null, tubeK = '';
  D3.pz({
    css: `& .sb { background:none; box-shadow:none; overflow:visible; } & .sb .ball, & .sb svg { opacity:0 !important; } & .flyI { opacity:0 !important; }`,
    back: { mid: .25 },
    build(G, el) {
      const by = el.classList.contains('net') ? 194 : 170; G.slab = D3.slab(12, by, 336, 336, { c: '#17205c', z: -34 }); G.add(G.slab); tube = null; tubeK = '';
      const tray = D3.geo('sbDish', () => new T.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2)), im = new T.InstancedMesh(tray, D3.mat('sbDishM', { color: '#0c1238', roughness: .5 }), 36), m = new T.Matrix4(); for (let i = 0; i < 36; i++) im.setMatrixAt(i, m.compose(new T.Vector3(12 + (i % 6 + .5) * 56, -(by + ((i / 6 | 0) + .5) * 56), -27), new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2, 0, 0)), new T.Vector3(25, 2.2, 25))); im.receiveShadow = true; G.add(im); G.tray = im; G.by = by;
      D3.mirror('.sb .ball', {
        key: e => e.dataset.k, reuse: 0, make: k => numBall(+k.slice(1) || 0, k === 'iron' ? 'iron' : k[0]),
        out: (o, done) => { const s = o.scale.x, iron = o.mk === 'iron'; D3.tween(.22, k => { o.scale.setScalar(s * (iron ? 1 - k : 1 + k * .5) * (1 - k * k)); o.position.z = 10 + k * 120; }, done); },
        place: (o, r, e, dt, first) => {
          const c = e.classList, sel = c.contains('sel'), hn = c.contains('hnt'), hit = el.classList.contains('hit'), over = el.classList.contains('over'), y0 = o.position.y; if (c.contains('gone') || c.contains('crack')) { D3.wake(.3); o.position.z += dt * 420; o.scale.multiplyScalar(1 + dt * 2.2); return; }
          D3.follow(o, r.cx, r.cy, sel ? 26 : 0, dt, first, 30); const R = o.mk === 'iron' ? 25 : 24.5, s = R * (sel ? 1.12 : hn ? 1.05 + Math.sin(D3.t * 8) * .06 : 1); o.scale.setScalar(first ? s : D3.damp(o.scale.x, s, 20, dt));
          const dy = o.position.y - y0; if (o.l) { o.rotation.x = D3.damp(o.rotation.x, D3.clamp(-dy * .06, -.9, .9), 14, dt); } if (c.contains('spin')) { o.sp = 1; c.remove('spin'); } if (o.sp > 0) { o.sp -= dt * 2.4; o.rotation.y = Math.max(0, o.sp) ** 2 * 9; D3.wake(.2); }
          o.h.material.opacity = D3.damp(o.h.material.opacity, sel ? .75 : hn ? .4 : 0, 16, dt); o.sr.visible = sel; if (sel) { const c3 = hit ? '#3fe07a' : over ? '#ff3b6b' : '#ffd23f'; o.h.material.color.set(c3); o.sr.material.color.set(c3); }
          if (o.ring) { o.ring.rotation.z -= dt * 3; o.star.rotation.y += dt * 3; D3.wake(.1); } if (Math.abs(dy) > .2) D3.wake(.3);
        }
      });
    },
    frame(dt, t, el, G) {
      const by = el.classList.contains('net') ? 194 : 170; if (by !== G.by) { const d = G.by - by; G.slab.position.y += d; G.tray.position.y += d; G.by = by; }
      const pl = el.querySelector('.sb svg .ln'), p = pl ? pl.getAttribute('points') : '', hit = el.classList.contains('hit'), over = el.classList.contains('over'), k = p + hit + over; const th = el.querySelector('.sb.thump'); if (th) { G.slab.position.z = -34 - 8 * Math.abs(Math.sin(t * 16)); } else G.slab.position.z = -34;
      if (k === tubeK) return; tubeK = k; if (tube) { G.remove(tube); tube.geometry.dispose(); tube = null; } const pts = p.split(' ').filter(Boolean).map(s => s.split(',').map(Number)); if (pts.length < 2) return;
      const cp = new T.CurvePath(); for (let i = 1; i < pts.length; i++) cp.add(new T.LineCurve3(new T.Vector3(12 + pts[i - 1][0], -(by + pts[i - 1][1]), 12), new T.Vector3(12 + pts[i][0], -(by + pts[i][1]), 12))); tube = new T.Mesh(new T.TubeGeometry(cp, pts.length * 10, 9, 10), D3.glow(hit ? '#3fe07a' : over ? '#ff3b6b' : '#ffd23f', 2.2)); G.add(tube);
    },
    title(P) { const B = [[30, 44, 2], [112, 44, 3], [112, -36, 4], [30, -36, 5]]; B.forEach(([x, y, v], i) => { const b = numBall(v, 'n'); b.scale.setScalar(33); b.position.set(x, y, 40); b.tickT = (dt, t) => { b.position.z = 40 + Math.sin(t * 2 + i) * 6; b.rotation.y = Math.sin(t * 1.4 + i) * .25; }; P.add(b); }); const cp = new T.CurvePath(); [[0, 1], [1, 2], [2, 3]].forEach(([a, b]) => cp.add(new T.LineCurve3(new T.Vector3(B[a][0], B[a][1], 30), new T.Vector3(B[b][0], B[b][1], 30)))); P.add(new T.Mesh(new T.TubeGeometry(cp, 40, 8, 10), D3.glow('#ffd23f', 2))); }
  });
})();
