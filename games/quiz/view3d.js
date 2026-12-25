// [D53-18] 계산하는 타자 3D 화면 (games/quiz/view3d.js) — 문제 · 정답 · 공이 오는 시간 · 점수는 game.js 그대로
//   사진 위 자리(홈 · 마운드 · 타자 크기)에 꼭 맞춘 진짜 원근 카메라 → 공과 고리가 2D 때와 같은 자리에 보임
(function () {
  const D3 = window.D3, T = D3.T, PI = Math.PI, X = window.__q3; let P, W, st, bat, pit, fd = [], ball, tr = [], ring, ring2, hot;
  D3.page({ stage: document.body, s: () => 1 });
  D3.view({
    css: 'body > #d3cv { position:fixed !important; inset:0; } html.d3 #cv { background:none; }',
    pre() { D3.moodName = 'night'; },
    init() {
      D3.mood('night'); P = D3.plateCam(); W = P.W; st = P.st; bat = P.batter(); pit = P.pitcher(); fd = P.fielders();
      ball = D3.ball('white', 1); W.add(ball); for (let i = 0; i < 12; i++) { const h = D3.halo(1, '#ffffff', .3); h.visible = false; W.add(h); tr.push(h); } hot = D3.halo(1, '#ffd23f', .9); hot.visible = false; W.add(hot);
      const rg = (c, w) => { const m = new T.Mesh(D3.geo('qz_r' + w, () => new T.TorusGeometry(1, w, 8, 60)), new T.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, depthTest: false, toneMapped: false })); m.renderOrder = 9; W.add(m); return m; }; ring = rg('#ffffff', .035); ring2 = rg('#ffd15c', .03);
    },
    busy: () => !X.S.paused,
    frame(dt, t) {
      const V = X.V; if (!V) return; const S = X.S, now = X.T, c = X.cam, C = P.fit(V), z = c.z, w = X.W, vh = X.VH; P.look(z, (C.px - w / 2 + c.x) * z + w / 2 + c.sx, (C.py - vh * .6 + c.y) * z + vh * .6 + c.sy); D3.sceneLight([-9, 18, 6], [0, 0, -C.db - 6], 14, .03);
      if (S.paused) dt = 0; st.tick(dt); if (S.hit && S.hit.tier === 4 && st.ch < .5) st.cheer(1); for (const o of fd) o.tick(dt);
      // 투수
      const p0 = S.phase === 'windup' ? .55 * Math.pow(D3.clamp((now - S.phaseT) / X.WIND, 0, 1), 1.25) : S.ball && now - S.ball.rel < 900 ? .55 + .45 * D3.clamp((now - S.ball.rel) / 480, 0, 1) : -1; if (p0 >= 0) pit.play('pitch', { p: p0 }); else pit.play(S.res && S.res.kind === 'hit' ? 'sad' : 'ready'); pit.b.visible = !S.ball && !S.hit; pit.tick(dt); P.foot(V, pit);
      // 타자
      const [a, b, m] = X.batPose(), p = b == null ? P.swing(a) : P.swing(a) + (P.swing(b) - P.swing(a)) * m; bat.play('swing', { p }); bat.tick(dt); P.foot(V, bat, 'bat');
      // 공 · 맞힐 자리 고리
      const B = S.ball, h = S.hit, u = B && !B.dead ? X.ballU() : 9; ball.visible = hot.visible = false; for (const o of tr) o.visible = false; const put = (x, y, R, d, o = ball) => P.put(o, x, y, R, d, C);
      const D = P.D, on = S.phase === 'flight' && B && B.u0 == null && u <= 1.13; ring.visible = ring2.visible = on;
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
