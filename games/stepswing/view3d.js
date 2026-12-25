// [D53-22] 스텝 & 스윙 3D 화면 (games/stepswing/view3d.js) — 악보 · 판정 · 누르는 자리는 game.js · beatkit 그대로
//   두 줄 레일 위로 진짜 운동화와 야구공이 굴러와 고리에 닿을 때 부캉이가 발을 내딛고 방망이를 휘두름
(function () {
  const D3 = window.D3, T = D3.T, PI = Math.PI, HX = 112, Y = [304, 232], PAIR = 700, C = ['#6fb2ff', '#ff6a76']; let S = null, sw = 9, st = 9, was = false, hopE = false, lp = [0, 0];
  const pool = g => { const all = {}, use = {}; return { begin() { for (const k in use) use[k] = 0; }, get(k, f) { const A = all[k] || (all[k] = []), i = use[k] = use[k] || 0; use[k]++; let o = A[i]; if (!o) { o = A[i] = f(); g.add(o); } o.visible = true; return o; }, end() { for (const k in all) for (let i = use[k] || 0; i < all[k].length; i++) all[k][i].visible = false; } }; };
  // 운동화 (폭 약 2)
  const shoeG = () => D3.geo('ss_sh', () => {
    const side = new T.Shape(); side.moveTo(-1, -.25); side.lineTo(-1, .62); side.quadraticCurveTo(-.78, .5, -.55, .56); side.quadraticCurveTo(-.3, .6, -.12, .66); side.quadraticCurveTo(.05, .2, .55, .1); side.quadraticCurveTo(1.05, .04, 1.05, -.25); side.closePath(); const up = D3.extrude(side, .78, .13, { seg: 4, cs: 14 }), so = D3.extrude((() => { const s = new T.Shape(); s.moveTo(-1.06, -.48); s.lineTo(1.0, -.48); s.quadraticCurveTo(1.2, -.4, 1.14, -.2); s.lineTo(-1.08, -.2); s.closePath(); return s; })(), .86, .07), bx = D3.geo('box1', () => new T.BoxGeometry(1, 1, 1)), L = [[up, D3.mtx(0, 0, 0), '#2c6bff'], [so, D3.mtx(0, 0, 0), '#ffffff'], [new T.CylinderGeometry(.3, .3, .1, 18), D3.mtx(-.56, .6, 0, 1, 1, .9), '#16245a']];
    for (let i = 0; i < 3; i++) L.push([bx, D3.mtx(.02 + i * .17, .46 - i * .13, 0, .07, .07, .5, 0, 0, -.7), '#ffffff']); for (const z of [-.42, .42]) L.push([bx, D3.mtx(-.42, .1, z, .6, .1, .04, 0, 0, .5), '#ffd23f'], [bx, D3.mtx(-.2, .06, z, .6, .1, .04, 0, 0, .5), '#ffd23f']); return D3.merge(L);
  });
  const shoe = () => D3.mesh(shoeG(), D3.mat('ss_shm', { vertexColors: true, roughness: .42, clearcoat: .5, clearcoatRoughness: .3 }, true));
  const cap = () => D3.geo('ss_cp', () => new T.CapsuleGeometry(1, 1, 8, 18).rotateZ(PI / 2));
  function tail(o, x1, x2, y, r) { const w = Math.max(.1, x2 - x1); o.a.scale.set(1, r, r); o.a.children[0].scale.set(w, 1, 1); o.a.children[0].position.x = w / 2; o.a.children[2].position.x = w; o.a.children[1].scale.x = o.a.children[2].scale.x = r; o.position.set(x1, -y, -4); }
  const tube = m => { const o = new T.Group(), a = o.a = new T.Group(), c = D3.mesh(D3.geo('ss_cy', () => new T.CylinderGeometry(1, 1, 1, 24).rotateZ(PI / 2)), m), s = () => D3.mesh(D3.geo('ss_sp', () => new T.SphereGeometry(1, 22, 14)), m); a.add(c, s(), s()); o.add(a); return o; };
  function make() {
    const g = new T.Group(); S = { g };
    S.rail = [0, 1].map(l => { const o = new T.Group(), b = D3.mesh(D3.rbox(430, 54, 16, 7, 3), D3.mat('ss_r' + l, { color: l ? '#5a1220' : '#12275e', roughness: .34, metalness: .2, clearcoat: .6 }, true), 0, 0, 0), e = [-1, 1].map(s => D3.mesh(D3.rbox(430, 4.5, 26, 2, 2), D3.mat('ss_e' + l, { color: C[l], emissive: C[l], emissiveIntensity: .75, roughness: .3 }), 0, s * 27, 3)); o.add(b, ...e); o.position.set(HX - 32 + 215, -Y[l], -30); g.add(o); return o; });
    S.bar = D3.many(D3.geo('box1', () => new T.BoxGeometry(1, 1, 1)), D3.mat('ss_bt', { color: '#ffffff', transparent: true, opacity: .16, roughness: .4 }), 20, false); g.add(S.bar);
    S.tg = [0, 1].map(l => { const o = new T.Group(), r = D3.mesh(D3.geo('ss_tr', () => new T.TorusGeometry(24, 3.6, 14, 56)), D3.mat('ss_tm' + l, { color: C[l], emissive: C[l], emissiveIntensity: .8, roughness: .25, metalness: .3 })), d = D3.mesh(D3.geo('ss_td', () => new T.CylinderGeometry(23, 23, 4, 40).rotateX(PI / 2)), new T.MeshStandardMaterial({ color: '#0c1230', roughness: .25, metalness: .3, emissive: C[l], emissiveIntensity: 0 }), 0, 0, -6), h = D3.halo(1, C[l], .8); h.position.z = 14; o.add(r, d, h); o.r = r; o.d = d; o.h = h; o.position.set(HX, -Y[l], -14); g.add(o); return o; });
    S.n = pool(g); S.h = pool(g); return g;
  }
  D3.pz({
    mood: 'night', back: { top: .62, mid: .42, bot: .66 }, game: '.bk-play:not([style*="none"])',
    css: `& .ss-bk { background:none; filter:none; } & .ss-pad { background:none; border-color:transparent; box-shadow:none !important; transform:none; filter:none; } & .ss-pad i { visibility:hidden; } & .ss-pad b, & .ss-pad small { text-shadow:0 1px 3px #000a; }`,
    build(G) {
      if (!S) make(); G.add(S.g); sw = st = 9; was = false; hopE = false;
      D3.mirror('.ss-bk', { reuse: 0, make: () => { const c = D3.char('bukang'); c.b = D3.bat(.82); c.hold(c.b, 'R'); return c; }, place(o, r, e, dt) { const s = e.classList.contains('sw'); if (s && !was) sw = 0; was = s; sw += dt; st += dt; const u = st < .3 ? Math.sin(st / .3 * PI) : 0; o.play('swing', { p: sw < .55 ? Math.min(1, .3 + sw * 2.8) : D3.clamp(1 - (sw - .55) * 5, 0, 1) }); o.tick(dt); o.scale.setScalar(116); o.position.set(44 + u * 12, -330 + u * 7, 10); o.rotation.set(0, PI / 2 - .55, -u * .06); } });
      D3.mirror('.ss-pad', { reuse: 0, key: e => e.classList.contains('st') ? '0' : '1', make: k => { const l = +k, g = new T.Group(), b = D3.mesh(D3.geo('ss_pb', () => D3.rbox(160, 146, 34, 17, 5)), D3.mat('ss_pb' + l, { color: l ? '#c81f2e' : '#1d55dc', emissive: C[l], emissiveIntensity: 0, roughness: .3, clearcoat: .8 }, true)), q = l ? D3.ball('white', 25) : shoe(); if (!l) q.scale.setScalar(27); q.position.set(0, 24, 36); g.add(b, q); g.q = q; g.b = b; g.p = 0; return g; },
        place(o, r, e, dt) { const on = e.classList.contains('on'), l = +o.mk; o.p = D3.damp(o.p, on ? 1 : 0, on ? 60 : 15, dt); o.position.set(r.cx, -r.cy - o.p * 3, -10 - o.p * 18); o.scale.set(r.w / 160, r.h / 146, 1); o.b.material.emissiveIntensity = o.p * .55; o.q.position.z = 36 + o.p * 16; if (l) o.q.rotation.y += dt * (.8 + o.p * 14); else { o.q.rotation.y = -.45 + o.p * .3; o.q.rotation.z = -o.p * .3; } } });
    },
    busy: () => { const G = BK.G(); return !!(G && G.P && !G.paused); },
    title(Q) { const a = shoe(), b = D3.ball('white', 30), c = D3.bat(150); a.scale.setScalar(36); a.position.set(24, 0, 34); b.position.set(100, 26, 20); c.position.set(20, 46, -4); c.rotation.z = -1.0; a.tickT = (dt, t) => { a.rotation.y = -.5 + Math.sin(t) * .3; a.position.y = 0 + Math.abs(Math.sin(t * 3)) * 9; }; b.tickT = (dt, t) => { b.rotation.x -= dt * 2.4; b.position.y = 26 + Math.abs(Math.sin(t * 3 + 1.5)) * 9; }; Q.add(a, b, c); },
    frame(dt) {
      const G = BK.G(); if (!G || !G.P) return; if (G.paused) dt = 0; const now = BK.now(), A = 1500 / G.speed, Pl = G.P, sp = (380 - HX) / A, X = t => HX + (t - now) * sp, beat = 60000 / G.bpm;
      [0, 1].forEach(l => { const on = !!G.held[l] || now - (G.flash[l] || -1e9) < 110; if (on && lp[l] < .1 && !l) st = 0; lp[l] = D3.damp(lp[l], on ? 1 : 0, on ? 70 : 14, dt); const o = S.tg[l], p = lp[l]; o.r.material.emissiveIntensity = .8 + p * 1.6; o.d.material.emissiveIntensity = p * .8; o.scale.setScalar(1 + p * .12); o.h.scale.setScalar(50 + p * 70); o.h.material.opacity = p * .7; });
      S.bar.begin(); for (let b = Math.ceil(now / beat); ; b++) { const x = X(b * beat); if (x > 400) break; for (const y of Y) S.bar.put(x, y, -20, [2.4, 50, 3]); } S.bar.end();
      S.n.begin(); S.h.begin();
      for (const h of G.hits) { const u = (now - h.at) / 300; if (u < 0 || u > 1) continue; const k = h.j === 'homerun' ? '#ffd23f' : '#ffffff', o = S.h.get(k, () => D3.mesh(D3.geo('z9_rg', () => new T.TorusGeometry(1, .06, 10, 56)), new T.MeshBasicMaterial({ color: k, toneMapped: false, transparent: true }), 0, 0, 0, false)); o.position.set(HX, -Y[h.lane], 6 + u * 60); o.scale.setScalar(26 + u * 26); o.material.opacity = 1 - u; }
      const vis = []; for (const q of Pl.notes) { if (X(q.t) > 440) break; const hd = Pl.holding[q.lane] === q; if (q.result && !hd) continue; if (X(q.t + (q.len || 0)) < HX - 60 && !hd) continue; vis.push(q); }
      for (let i = 0; i < vis.length; i++) { const a = vis[i]; if (a.lane !== 0 || a.result) continue; const b = vis.find(x => x.lane === 1 && !x.result && x.t > a.t && x.t - a.t <= PAIR); if (!b || vis.some(x => x.lane === 0 && x.t > a.t && x.t < b.t)) continue; const x1 = X(a.t), y1 = Y[0] - 16, x2 = X(b.t), y2 = Y[1] + 16, o = S.n.get('pair', () => D3.mesh(D3.geo('z9_t', () => new T.CylinderGeometry(1, 1, 1, 14)), D3.glow('#ffd23f', 1.3), 0, 0, 0, false)); o.position.set((x1 + x2) / 2, -(y1 + y2) / 2, -4); o.scale.set(2, Math.hypot(x2 - x1, y2 - y1), 2); o.rotation.z = -Math.atan2(x2 - x1, y1 - y2); }
      for (const q of vis) {
        const l = q.lane, hd = Pl.holding[l] === q, x = hd ? HX : X(q.t), f = x < HX - 10 && !hd ? Math.max(.01, 1 - (HX - 10 - x) / 40) : 1;
        if (q.len) { const x2 = Math.min(440, X(q.t + q.len)); if (x2 > x) { const o = S.n.get('t' + l, () => tube(D3.mat('ss_tl' + l, { color: l ? '#ffc21f' : '#5fa6ff', emissive: l ? '#ffb000' : '#3f86ff', emissiveIntensity: .45, roughness: .25, clearcoat: .7 }, true))); tail(o, x, x2, Y[l], 11); if (l && x2 - x > 56) { const lb = S.n.get('fs', () => { const m = D3.panel(52, 16, (g, W, H) => { g.font = `12px ${D3.F.title}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#3a2600'; g.fillText('풀스윙', W / 2, H / 2 + 1); }, { k: 4 }); return m; }); lb.position.set(Math.min(x2 - 28, x + 48), -Y[l], 9); } } }
        if (l) { const o = S.n.get('ball', () => { const g = new T.Group(); g.b = D3.ball('white', 1); g.r = D3.mesh(D3.geo('ss_br', () => new T.TorusGeometry(1.16, .1, 8, 40)), D3.glow('#ff3b4c', 1.2), 0, 0, 0, false); g.add(g.b, g.r); return g; }); o.position.set(x, -Y[l], 8); o.scale.setScalar(16.5 * f); o.b.rotation.set(.3, .4, -x / 17); }
        else { const o = S.n.get('shoe', shoe); const hop = Math.abs(Math.sin(x / 26)); o.position.set(x - 1, -Y[l] + 1 + hop * 5, 10); o.scale.setScalar(17 * f); o.rotation.set(.12, .35 + PI, hop * .16); }
      }
      S.n.end(); S.h.end();
    }
  });
})();
