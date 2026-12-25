// [D53-18] 계산하는 타자 3D 화면 (games/quiz/view3d.js) — 문제 · 정답 · 공이 오는 시간 · 점수는 game.js 그대로
//   사진 위 자리(홈 · 마운드 · 타자 크기)에 꼭 맞춘 진짜 원근 카메라 → 공과 고리가 2D 때와 같은 자리에 보임
(function () {
  const D3 = window.D3, T = D3.T, PI = Math.PI, X = window.__q3, H = 1.6; let W, st, cam, bat, pit, fd = [], ball, tr = [], ring, ring2, hot, C = {}, key = '';
  const MD = 20 / Math.SQRT2 * .95;                                       // 구장 모델의 홈 → 투수판 거리(m)
  function calc(V) {
    const r = (V.batFoot.y - V.mound.y) / (V.batH - V.pitH), h = r * H, py = V.mound.y - r * V.pitH, f = MD / (h * (1 / (V.mound.y - py) - 1 / (V.plate.y - py))), dp = f * h / (V.plate.y - py);
    C = { h, py, px: V.mound.x, f, dp, db: f * h / (V.batFoot.y - py), dm: f * h / (V.mound.y - py) }; st.position.set((V.plate.x - C.px) * dp / f, 0, -dp); return C;
  }
  const at = (x, y, d, o) => o.set((x - C.px) * d / C.f, C.h - (y - C.py) * d / C.f, -d);   // 화면 자리 + 깊이 → 3D 자리
  const PT = [[0, 0], [38, .02], [70, .2], [76, .4], [82, .47], [100, .62]], pOf = f => { for (let i = 1; i < PT.length; i++) if (f <= PT[i][0]) { const a = PT[i - 1], b = PT[i]; return a[1] + (b[1] - a[1]) * (f - a[0]) / (b[0] - a[0]); } return .62; };
  D3.page({ stage: document.body, s: () => 1 });
  D3.view({
    css: 'body > #d3cv { position:fixed !important; inset:0; } html.d3 #cv { background:none; }',
    pre() { D3.moodName = 'night'; },
    init() {
      D3.mood('night'); W = new T.Group(); D3.root.add(W); cam = D3.hcam(.3, 420).fxPlane(5); D3.scene.fog = new T.Fog('#0d1746', 36, 150); st = D3.stadium({ mood: 'night', arc: 1.35, q: Math.max(0, D3.Q - 1) }); W.add(st);
      const U = { jersey: '#e0202c', sleeve: '#15171d', hat: 'helmet', hatC: '#15171d', chest: null, back: ['17', '#ffffff', '#15171d'] }, V = { jersey: '#1f56d8', sleeve: '#ffffff', hatC: '#1f56d8', brimC: '#ffffff', logo: ['P', '#ffffff', '#12306e'], trim: '#ffffff', belt: '#ffffff', chest: ['PITCHER', '#ffffff', '#12306e'] };
      bat = D3.char('kid', U); bat.hold(bat.b = D3.bat(.82), 'R'); bat.scale.setScalar(H * .82); W.add(bat); pit = D3.char('kid', V); const gl = D3.item('mitt'); gl.scale.setScalar(.16); gl.rotation.x = -.6; pit.hold(gl, 'L'); pit.b = D3.ball('white', .07); pit.hold(pit.b, 'R'); pit.scale.setScalar(H); W.add(pit);
      fd = [[-7, -25, .3], [7.5, -26, -.3], [1.5, -52, 0]].map(([x, z, r]) => { const o = D3.char('kid', { ...V, chest: null }, { lo: 1 }); o.scale.setScalar(H); o.position.set(x, 0, z); o.rotation.y = r; o.play('ready'); st.add(o); return o; });
      ball = D3.ball('white', 1); W.add(ball); for (let i = 0; i < 12; i++) { const h = D3.halo(1, '#ffffff', .3); h.visible = false; W.add(h); tr.push(h); } hot = D3.halo(1, '#ffd23f', .9); hot.visible = false; W.add(hot);
      const rg = (c, w) => { const m = new T.Mesh(D3.geo('qz_r' + w, () => new T.TorusGeometry(1, w, 8, 60)), new T.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, depthTest: false, toneMapped: false })); m.renderOrder = 9; W.add(m); return m; }; ring = rg('#ffffff', .035); ring2 = rg('#ffd15c', .03);
    },
    busy: () => !X.S.paused,
    frame(dt, t) {
      const V = X.V; if (!V) return; const S = X.S, now = X.T, c = X.cam, k = [V.batH, V.pitH, V.plate.x, V.mound.x, V.mound.y].join(); if (k !== key) { key = k; calc(V); }
      const z = c.z, w = X.W, vh = X.VH, q = x => (x - w / 2 + c.x) * z + w / 2 + c.sx, r = y => (y - vh * .6 + c.y) * z + vh * .6 + c.sy; cam.look3(0, C.h, 0, C.f * z, q(C.px), r(C.py)); D3.sceneLight([-9, 18, 6], [0, 0, -C.db - 6], 14, .03);
      if (S.paused) dt = 0; st.tick(dt); if (S.hit && S.hit.tier === 4 && st.ch < .5) st.cheer(1); for (const o of fd) o.tick(dt);
      // 투수
      const P = S.phase === 'windup' ? .55 * Math.pow(D3.clamp((now - S.phaseT) / X.WIND, 0, 1), 1.25) : S.ball && now - S.ball.rel < 900 ? .55 + .45 * D3.clamp((now - S.ball.rel) / 480, 0, 1) : -1; if (P >= 0) pit.play('pitch', { p: P }); else pit.play(S.res && S.res.kind === 'hit' ? 'sad' : 'ready'); pit.b.visible = !S.ball && !S.hit; pit.tick(dt); at(V.mound.x, V.mound.y, C.dm, pit.position); pit.position.y = .3; pit.rotation.y = 0;
      // 타자
      const [a, b, m] = X.batPose(), p = b == null ? pOf(a) : pOf(a) + (pOf(b) - pOf(a)) * m; bat.play('swing', { p }); bat.tick(dt); at(V.batFoot.x - V.batH * .1, V.batFoot.y, C.db, bat.position); bat.position.y = 0; bat.rotation.y = PI / 2 + .28;
      // 공 · 맞힐 자리 고리
      const B = S.ball, h = S.hit, u = B && !B.dead ? X.ballU() : 9; ball.visible = hot.visible = false; for (const o of tr) o.visible = false; const put = (x, y, R, d, o = ball) => { at(x, y, d, o.position); o.scale.setScalar(R * d / C.f); };
      const D = tt => 1 / (1 / C.dm + (1 / C.db - 1 / C.dm) * Math.min(1.15, tt)), on = S.phase === 'flight' && B && B.u0 == null && u <= 1.13; ring.visible = ring2.visible = on;
      if (u <= 1.13) { const s = X.ballPos(u); put(s.x, s.y, s.r, D(s.tt)); ball.visible = true; ball.rotation.x = (now - B.rel) / 55; for (let i = 0; i < 4; i++) { const g = X.ballPos(u - (i + 1) * .012 - (B.u0 != null ? (i + 1) * .04 : 0)); put(g.x, g.y, g.r * 2.2, D(g.tt), tr[i]); tr[i].material.color.set('#ffffff'); tr[i].material.opacity = .22 - i * .05; tr[i].visible = true; } }
      if (on) { const k2 = D3.clamp(1 - u, 0, 1); put(V.zone.x, V.zone.y, V.rNear * (1.15 + k2 * 2.2), C.db - .5, ring); put(V.zone.x, V.zone.y, V.rNear * 1.15, C.db - .5, ring2); ring.material.opacity = .3 + .55 * (1 - k2); ring2.material.opacity = .85; }
      if (h) {
        if (now < h.t0) { const g = (now - h.at) / (h.t0 - h.at); put(h.from.x, h.from.y, V.rNear, C.db); ball.scale.x *= .75 + .25 * g; ball.visible = hot.visible = true; hot.material.color.set(h.tier === 4 ? '#ffd23f' : '#bfe9ff'); hot.material.opacity = 1 - .4 * g; put(h.from.x, h.from.y, V.rNear * (3 + 4 * g) * (h.tier === 4 ? 1.4 : 1) * 2, C.db - .3, hot); }
        else { const uu = D3.clamp((now - h.t0) / h.dur, 0, 1); if (!(uu >= 1 && h.tier === 4)) { const pos = v => { const e = 1 - Math.pow(1 - v, 3), y = h.from.y + (h.to.y - h.from.y) * e - Math.sin(PI * Math.min(1, v * 1.05)) * h.arc * (h.tier === 1 ? Math.abs(Math.cos(v * 9)) : 1), far = Math.max(2.2, V.rFar * (h.tier === 4 ? 1.1 : 1.5)); return [h.from.x + (h.to.x - h.from.x) * e, y, V.rNear + (far - V.rNear) * Math.pow(e, .8), 1 / (1 / C.db + (1 / [0, 24, 50, 60, 76][h.tier] - 1 / C.db) * e)]; };
          const s = pos(uu); put(...s); ball.visible = uu < .98 || h.tier !== 4; ball.rotation.x = now / 30; if (uu < 1) tr.forEach((o, i) => { const v = uu - (i + 1) * .016; if (v < 0) return; const g = pos(v); put(g[0], g[1], g[2] * (2.6 - i * .12), g[3], o); o.material.color.set(h.tier === 4 ? '#ffc846' : '#ffffff'); o.material.opacity = (h.tier === 4 ? .5 : .32) * (1 - i / 12); o.visible = true; }); } }
      }
    }
  });
})();
