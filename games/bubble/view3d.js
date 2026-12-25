// [D53-02] 야구공 팡팡 3D 화면 (games/bubble/view3d.js) — 던지기 · 붙기 · 터지기 판정은 game.js 그대로
//   공은 색마다 한 번에 그림(InstancedMesh). 던지는 자리 = 마운드 + 부캉이, 천장 = 내려오는 전광판 받침
(function () {
  const D3 = window.D3, T = D3.T, X = window.__bubble, B = X.v3, G = X.G, W = B.W, R = B.R, $ = id => document.getElementById(id);
  let root, back, balls, glow, top, stripes, dash, dashM, bk, plate, arrow, nextRing, halo, fire, trail, last = '';
  D3.page({ stage: $('cv'), s: () => B.SC });
  const BK = { idle: ['idle'], cheer: ['cheer'], win: ['cheer'], sad: ['sad'], surprise: ['hit'], throw: ['pitch', { p: .8 }], windup: ['pitch', { p: .3 }] };
  D3.view({
    css: `body { isolation:isolate; } #d3cv { position:fixed; z-index:-1; } html.d3 .bg { display:none; } html.d3 .screen, html.d3[data-v] .screen { box-shadow:none; background:none; } html.d3 .pn.title { background:linear-gradient(rgba(5,8,30,.45), rgba(5,8,30,0) 34%, rgba(5,8,30,0) 52%, rgba(5,8,30,.6))!important; } html.d3 .dock { background:linear-gradient(#070b2200, #070b22cc 30%); }`,
    init() {
      root = new T.Group(); D3.root.add(root); back = D3.backdrop({ mid: .42, bot: .75 }); D3.root.add(back);
      const wall = new T.Mesh(D3.geo('plane1', () => new T.PlaneGeometry(1, 1)), new T.MeshStandardMaterial({ color: '#0d1550', transparent: true, opacity: .55, roughness: .55 })); wall.scale.set(W + 6, B.DEAD_Y + 60, 1); wall.position.set(W / 2, -(B.DEAD_Y - 60) / 2, -34); wall.receiveShadow = true; root.add(wall);
      for (const x of [-3.5, W + 3.5]) { const r = D3.mesh(D3.geo('bbRail', () => new T.CapsuleGeometry(3.2, 900, 4, 12)), D3.metal('#8fa4d8'), x, -380, 2); const g = D3.mesh(D3.geo('bbTube', () => new T.CapsuleGeometry(1.5, 900, 4, 8)), D3.glow('#36e6ff', 2.4), x < 0 ? 0.4 : W - .4, -380, 6, false); root.add(r, g); }
      balls = B.BALLS.map(b => { const m = D3.balls(b.id, 150); root.add(m); return m; });
      top = D3.mesh(D3.rbox(W + 8, 200, 62, 8, 3), D3.plastic('#1b2766', { roughness: .4 })); root.add(top); stripes = D3.mesh(D3.geo('bbStripe', () => new T.BoxGeometry(W + 6, 9, 64)), new T.MeshStandardMaterial({ map: D3.ctex(512, 16, (g, w, h) => { g.fillStyle = '#ffd23f'; g.fillRect(0, 0, w, h); g.fillStyle = '#14183a'; for (let x = -16; x < w; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, h); g.lineTo(x + 32, 0); g.lineTo(x + 16, 0); g.fill(); } }), roughness: .5 })); root.add(stripes);
      dashM = new T.MeshBasicMaterial({ color: '#ff4664', transparent: true, toneMapped: false }); dash = new T.InstancedMesh(D3.geo('bbDash', () => new T.CapsuleGeometry(1.5, 9, 3, 8).rotateZ(Math.PI / 2)), dashM, 20); const m = new T.Matrix4(); for (let i = 0; i < 20; i++) dash.setMatrixAt(i, m.makeTranslation(12 + i * 17.7, -B.DEAD_Y, 2)); root.add(dash);
      // 던지는 자리
      plate = new T.Group(); const mound = D3.mesh(D3.geo('bbMound', () => { const g = new T.SphereGeometry(1, 48, 12, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, .24, .62); return g; }), new T.MeshStandardMaterial({ map: D3.dirtTex ? D3.dirtTex() : null, color: '#d8a070', roughness: .95 })); mound.scale.setScalar(74); mound.position.y = -R - 26; const tee = D3.mesh(D3.geo('bbTee', () => new T.CylinderGeometry(15, 20, 9, 40)), D3.metal('#c9d6f5'), 0, -R - 5, 0), tg = D3.mesh(D3.geo('bbTeeG', () => new T.TorusGeometry(16, 2, 10, 48).rotateX(Math.PI / 2)), D3.glow('#36e6ff', 2.4), 0, -R - 1, 0, false); plate.add(mound, tee, tg); root.add(plate);
      arrow = D3.mesh(D3.extrude(D3.shape([[0, 10], [8, -4], [0, -.5], [-8, -4]]), 5, 1.2), D3.glow('#dff8ff', 1.1)); root.add(arrow);
      nextRing = D3.mesh(D3.geo('bbNext', () => new T.TorusGeometry(19, 2.2, 12, 48)), D3.metal('#8fa4d8')); const pit = D3.mesh(D3.geo('bbNextP', () => new T.CircleGeometry(19, 40)), D3.mat('bbPit', { color: '#0a1140', roughness: .6 }), 0, 0, -8); nextRing.add(pit); root.add(nextRing);
      halo = D3.halo(44, '#ffffff', .5); fire = D3.halo(58, '#ff7a1e', .9); root.add(halo, fire);
      trail = D3.many(D3.geo('icoS', () => new T.IcosahedronGeometry(1, 2)), new T.MeshBasicMaterial({ transparent: true, opacity: .3, toneMapped: false, depthWrite: false, blending: T.AdditiveBlending }), 40, false, true); root.add(trail);
      bk = D3.char('bukang'); root.add(bk);
    },
    fit() { back && back.fit(); }, mood(m) { back && back.mood(m); }, busy: () => G.state === 'play',
    frame(dt, t) {
      const key = B.SC + '|' + B.H + '|' + innerWidth; if (key !== last) { last = key; D3.fit(); }
      for (const b of balls) b.begin();
      const put = (c, x, y, z, k, rx, ry, rz) => { if (balls[c]) balls[c].put(x, y, z, R * k, rx, ry, rz); }, low = G.danger && G.state === 'play';
      B.eachBall((b, r, c) => { let x = X.cellX(r, c) + b.ox, y = X.cellY(r) + G.shift + b.oy; if (low) x += Math.sin(t * 34 + c * 2) * .7; const p = Math.sin(b.pop * Math.PI); put(b.c, x, y, p * 14, 1 + p * .14, .5 + Math.sin(t * .8 + c) * .12, -.6 + Math.sin(t * .6 + r * 1.3 + c * .7) * .22, .2 + (r * 7 + c * 13) % 6); });
      const title = G.state === 'title';   // 첫 화면: 공 무리 앞에서 부캉이가 던짐
      if (title) for (let i = 0; i < 26; i++) { const row = i < 9 ? 0 : i < 17 ? 1 : 2, k = row === 0 ? i : row === 1 ? i - 9 : i - 17, x = 20 + k * 40 + (row === 1 ? 20 : 0), y = 206 + row * 35, dx = x - W / 2, d = Math.abs(dx) / 180; put((i * 5 + row * 3) % balls.length, x, y + Math.sin(t * 2 + i) * 2, -10 - (1 - d) * 46, 1, .5 + t * .3, t * .5 + i, i); }
      for (const p of G.pops) put(p.c, p.x, p.y, 10, 1.08 + Math.sin(t * 40 + p.i) * .07, .5, t * 9, .2);
      for (const f of G.falls) put(f.c, f.x, f.y, 26, 1, f.rot * 1.3, f.rot, 0);
      const dx = Math.sin(G.ang), dy = -Math.cos(G.ang), sling = B.CTRL() === 'sling', cx = title ? W / 2 + 66 : sling ? B.LX - dx * G.pull * .55 : B.LX, cy = title ? 214 : sling ? B.LY - dy * G.pull * .55 : B.LY + (1 - G.reload) * 14, on = !title && G.cur >= 0 && !G.shot, col = (B.BALLS[G.cur] || {}).glow || '#fff';
      if (on) put(G.cur, cx, cy, 8, .6 + .4 * G.reload, .5, -.6 + t * .7, .2);
      if (G.next >= 0 && !title) put(G.next, B.LX - 86, B.LY + 16, 8, .74, .5, -.6 + t * .5, .2);
      if (title && balls[4]) { const q = (t % 2.4) / 2.4, f = D3.clamp((q - .5) / .3, 0, 1); if (q > .1 && q < .85) balls[4].put(W / 2 + 46 + f * 60 + (q < .5 ? 20 : 0), 212 + f * 40, 60 + f * 520, R * .62, t * 12, 0, 0); }
      trail.begin(); if (G.shot) { const s = G.shot; put(s.c, s.x, s.y, 14, 1, -t * 16 * Math.cos(G.ang), t * 16 * dx, .2); const c = s.fire ? '#ff7a1e' : (B.BALLS[s.c] || {}).glow; s.trail.forEach(([x, y], i) => trail.put(x, y, 6, R * (s.fire ? 1.3 : .8) * (i + 1) / s.trail.length, 0, 0, 0, c)); halo.position.set(s.x, -s.y, 4); halo.material.color.set(c); halo.visible = true; } else { halo.visible = on && !G.fire; halo.position.set(cx, -cy, -4); halo.material.color.set(col); }
      trail.end(); for (const b of balls) b.end();
      fire.visible = !!G.fire && (on || !!G.shot); if (fire.visible) { const s = G.shot || { x: cx, y: cy }; fire.position.set(s.x, -s.y, 6); fire.scale.setScalar(116 + Math.sin(t * 18) * 12); if (on && Math.random() < dt * 30) D3.fx.add({ x: cx + (Math.random() - .5) * 22, y: cy, z: 14, vx: (Math.random() - .5) * 40, vy: -90 - Math.random() * 60, vz: 20, life: .45, s: 2 + Math.random() * 3, k: 1, c: D3.fx.COL[Math.random() < .5 ? 5 : 0] }); }
      const ceil = B.ceilY() + G.shift * (G.mode === 'endless' ? 0 : 1); top.position.set(W / 2, 100 - ceil, 0); stripes.visible = G.ceil > 0; stripes.position.set(W / 2, 6 - ceil, 0);
      const pulse = G.danger ? .55 + .45 * Math.sin(t * 10) : .55; dashM.opacity = pulse; dash.scale.z = 1;
      plate.visible = !sling && !title; nextRing.visible = !title; plate.position.set(B.LX, -B.LY, 0); arrow.visible = !sling && G.state === 'play'; arrow.position.set(B.LX + dx * 38, -(B.LY + dy * 38), 14); arrow.rotation.z = -G.ang;
      nextRing.position.set(B.LX - 86, -(B.LY + 16), 0);
      const bh = D3.clamp(B.H - B.DEAD_Y - 24, 96, 132), a = BK[G.bk] || BK.idle; bk.scale.setScalar(bh); bk.position.set(W - 12 - bh * .36, -(B.H - 8), 10); bk.rotation.y = -.35 + D3.clamp(G.ang, -1, 1) * .3; bk.play(a[0], a[1]); if (title) { const q = (t % 2.4) / 2.4; bk.scale.setScalar(142); bk.position.set(W / 2, -306, 34); bk.rotation.y = -.15; bk.play('pitch', { p: D3.clamp(q / .8, 0, 1) }); } bk.tick(dt);
      root.position.set((Math.random() - .5) * (G.shake > 0 ? G.shake * 18 : 0), (Math.random() - .5) * (G.shake > 0 ? G.shake * 18 : 0), 0);
    }
  });
  ['d3on', 'd3off'].forEach(k => addEventListener(k, () => B.render()));
})();
