// [D53-19] 홈런 한 방 3D 화면 (games/homerun/view3d.js) — 투구 · 타이밍 판정 · 거리 · 점수는 game.js 그대로 (3D 홈런 더비 games/hr3d 와는 다른 게임)
//   타자 시점 구장을 진짜 원근으로, 홈런이면 카메라 4컷(타격 · 타자 · 타구 추적 · 관중석)도 3D 로
(function () {
  const D3 = window.D3, T = D3.T, PI = Math.PI, X = window.HR3; let P, W, st, bat, pit, fd, ball, gold, tr = [], halo, spk, cc, key = '', lastK = '', hist = [], ps = '';
  const SKIN = { rOver: {}, lOver: { jersey: '#0f8a5a', hatC: '#0f8a5a' }, fire: { jersey: '#d8480f', hatC: '#d8480f' }, side: { jersey: '#6a35c8', hatC: '#6a35c8' }, lSide: { jersey: '#b52a6a', hatC: '#b52a6a' }, under: { jersey: '#20262f', hatC: '#20262f' }, knuck: { jersey: '#1f8fb8', hatC: '#1f8fb8' } }, PS = {};
  D3.page({ stage: document.body, s: () => 1 });
  D3.view({
    css: 'body > #d3cv { position:fixed !important; inset:0; }',
    pre() { D3.moodName = 'night'; },
    init() {
      D3.mood('night'); P = D3.plateCam({ arc: 2 }); W = P.W; st = P.st; bat = P.batter(); fd = P.fielders(); ball = D3.ball('white', 1); gold = D3.ball('gold', 1); W.add(ball, gold); halo = D3.halo(1, '#ffc846', .7); W.add(halo); spk = D3.halo(1, '#ffffff', 1); W.add(spk); for (let i = 0; i < 14; i++) { const h = D3.halo(1, '#ffc846', .5 * (1 - i / 14)); W.add(h); tr.push(h); }
      cc = new T.PerspectiveCamera(46, 1, .1, 420);
    },
    busy: () => !X.S.paused,
    frame(dt, t) {
      const V = X.V; if (!V) return; const S = X.S, C = P.fit(V), c = X.cam, n = X.now(), w = X.W, h = X.H, B = X.B, ci = X.cine; if (S.paused) dt = 0; P.look(c.z, (C.px - w / 2) * c.z + w / 2 + c.x + (c.sx || 0), (C.py - h / 2) * c.z + h / 2 + c.y + (c.sy || 0)); D3.sceneLight([-9, 18, 6], [0, 0, -C.db - 6], 14, .03);
      st.tick(dt); for (const o of fd) o.tick(dt); if ((S.fever || S.hit && S.hit.res === 'hr' && S.hit.landed) && st.ch < .5) st.cheer(.8);
      // 투수 (종류마다 옷 색 · 왼손 · 옆으로 · 밑으로)
      const pk = S.pt || 'rOver', pt = X.PITCHERS[pk]; if (pk !== ps) { if (pit) pit.visible = false; ps = pk; pit = PS[pk] || (PS[pk] = P.pitcher(SKIN[pk])); pit.visible = true; if (pt.lefty) pit.scale.x = -Math.abs(pit.scale.x); }
      const rel = S.ball && S.ball.rel, p = S.phase === 'windup' ? .55 * Math.pow(D3.clamp((n - S.phaseT) / X.PV_WIND, 0, 1), 1.25) : S.on && rel && S.phase !== 'wait' && S.phase !== 'intro' && n - rel < 1000 ? .55 + .45 * D3.clamp((n - rel) / 480, 0, 1) : -1;
      if (p >= 0) pit.play('pitch', { p }); else pit.play(S.phase === 'hit' && S.hit.res === 'hr' ? 'sad' : 'ready'); pit.b.visible = p < .55; P.foot(V, pit); pit.tick(dt); const ln = p > .1 ? Math.sin(D3.clamp((p - .1) / .75, 0, 1) * PI) : 0; pit.rotation.z = -ln * ({ side: .42, under: .78 }[pt.pv] || 0) * (pt.lefty ? -1 : 1);
      // 타자
      const [a, b, m] = X.batPose(n), look = b === 'batF' && m > .4, q = b == null ? P.swing(a) : P.swing(a) + (P.swing(b) - P.swing(a)) * m; P.foot(V, bat, 'bat'); bat.position.x -= .12; bat.rotation.y = PI / 2 + .28;
      // 공: 2D 가 그리려던 화면 자리 그대로
      const H = S.phase === 'hit' ? S.hit : null; ball.visible = gold.visible = halo.visible = spk.visible = false; for (const o of tr) o.visible = false;
      if (ci) { cine(ci, H, V, C, dt, n, q); return; } lastK = ''; bat.play(look ? 'cheer' : 'swing', look ? undefined : { p: q }); bat.tick(dt); D3.cam = P.cam;
      if (B) { const k = B.r0 / V.rNear, d = H && n >= H.t0 ? 1 / (1 / 74 + (1 / C.db - 1 / 74) * Math.min(1, k)) : P.D(D3.clamp((B.r0 - V.rFar) / (V.rNear - V.rFar), 0, 1.1)), g = S.ball && S.ball.gold, o = g ? gold : ball; o.visible = true; P.put(o, B.x, B.y, B.r, d); o.rotation.set(.5 + B.rot * .9, -.6, .2 + B.rot * .35); if (g || H && H.res === 'hr' && n >= H.t0) { halo.visible = true; P.put(halo, B.x, B.y, B.r * 5, d + .1); halo.material.opacity = .6; } }
    }
  });
  // ---------- 홈런 카메라 4컷 ----------
  const v = new T.Vector3(), v2 = new T.Vector3();
  function cine(ci, h, V, C, dt, n, q) {
    const u = ci.u, L = D3.L, a = h.ang * PI / 180, dir = v2.set(Math.sin(a), 0, -Math.cos(a)), hx = st.position.x, hz = st.position.z, bx = bat.position.x, bz = bat.position.z, wall = 24 * Math.cos(a) + Math.sqrt(42 * 42 - Math.pow(24 * Math.sin(a), 2)), R = wall + 5 + D3.clamp((h.dist - h.fenceD) / 40, 0, 1) * 8, Yl = 4.2 + (R - wall - 1.2) * .61;
    const at = k => v.set(hx + dir.x * R * k, 1.1 * (1 - k) + Yl * k + 4 * 17 * k * (1 - k), hz + dir.z * R * k), g = S0().ball && S0().ball.gold ? gold : ball; cc.aspect = L.w / L.h; const tall = L.w < L.h, cut = (f, px, py, pz, lx, ly, lz) => { cc.fov = tall ? f * 1.25 : f; cc.updateProjectionMatrix(); cc.position.set(px, py, pz); cc.lookAt(lx, ly, lz); D3.cam = cc; };
    const first = ci.k !== lastK; if (first) { lastK = ci.k; hist.length = 0; if (ci.k === 'land') st.cheer(1); } const e = D3.ease.inOut(u); let bp = null, r = .1;
    if (ci.k === 'hit') {          // 느린 타격: 포수 쪽 낮은 자리에서 옆으로 돌며
      bat.play('swing', { p: .36 + .26 * D3.ease.out(u) }); const cx = bx + .95, cy = .95, cz = bz - .35, k = Math.pow(u, 1.4) * 2.6; bp = v.set(cx + dir.x * k, cy + k * .5, cz + dir.z * k); r = .1; const w = 1.0 - e * .5; cut(40, bx + .5 + Math.sin(w) * 3.4, .75 + e * .25, bz + Math.cos(w) * 3.4, bx + .5, .85 + e * .2, bz - .3);
      spk.visible = u < .5; spk.position.set(cx, cy, cz); spk.scale.setScalar(.6 + u * 3.4); spk.material.opacity = 1 - u * 2;
    } else if (ci.k === 'hero') {  // 타구를 바라보는 타자: 앞에서 천천히 다가감
      bat.play(u < .45 ? 'swing' : 'cheer', u < .45 ? { p: .62 } : undefined); const w = 2.5 - e * .5; cut(36, bx + Math.sin(w) * (3.4 - e * .7), .62, bz + Math.cos(w) * (3.4 - e * .7), bx, .84, bz);
    } else if (ci.k === 'fly') {   // 공 뒤를 따라가며
      bat.play('cheer'); const k = .16 + .66 * u; at(k); const x = v.x, y = v.y, z = v.z; cut(52, x - dir.x * (3.6 - e * 1.2) + dir.z * .8, y - .55 + e * 1.1, z - dir.z * (3.6 - e * 1.2) - dir.x * .8, x + dir.x * 6, y - e * 1.2, z + dir.z * 6); bp = v.set(x, y, z); r = .16;
    } else {                       // 관중석: 담장 앞에서 떨어지는 공을 맞이함
      bat.play('cheer'); const k = Math.min(1, .72 + .28 * Math.min(1, u / .62)); at(k); const x = v.x, y = v.y + (u > .62 ? Math.abs(Math.sin((u - .62) * 16)) * (1 - u) * 2.4 : 0), z = v.z; bp = v.set(x, y, z); r = .24; const X0 = hx + dir.x * R, Z0 = hz + dir.z * R, s = Math.sign(h.ang || 1); cut(50, X0 - dir.x * (17 - e * 4) - dir.z * 5 * s, Yl + 2.2 - e * .8, Z0 - dir.z * (17 - e * 4) + dir.x * 5 * s, X0, Yl + 1.6 * (1 - e), Z0);
      spk.visible = u > .6 && u < .95; spk.position.set(X0, Yl + .3, Z0); spk.scale.setScalar(1 + (u - .6) * 22); spk.material.opacity = 1 - (u - .6) / .35;
    }
    bat.tick(dt);
    if (bp) { g.visible = halo.visible = true; g.position.copy(bp); g.scale.setScalar(r); g.rotation.x -= dt * 22; g.rotation.z += dt * 5; halo.position.copy(bp); halo.scale.setScalar(r * 7); halo.material.opacity = .55; hist.unshift(bp.clone()); if (hist.length > 15) hist.pop(); tr.forEach((o, i) => { const q = hist[i + 1]; o.visible = !!q && !(ci.k === 'land' && u > .62); if (o.visible) { o.position.copy(q); o.scale.setScalar(r * (3.6 - i * .17)); } }); }
    void n; void q; void C; void V;
  }
  const S0 = () => X.S;
})();
