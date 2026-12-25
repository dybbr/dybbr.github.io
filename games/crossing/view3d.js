// [D53-03] 부캉이 홈인! 3D 화면 (games/crossing/view3d.js) — 줄 · 부딪힘 · 점수는 game.js 그대로
//   한 칸 = 1. 카메라는 2D 의 「입체 구장」 원근과 꼭 같음 (먼 줄 자리 · 크기까지)
(function () {
  const D3 = window.D3, T = D3.T, X = window.__crossing, V = X.v3, PI = Math.PI, $ = id => document.getElementById(id);
  const TEAM = ['#1d50d8', '#17a24a', '#8a2fd0', '#e07a14'], FOG = '#0a1238';
  const BM = new T.Matrix4(); let cam, root, rows = new Map(), back, bk, ring, shield, balls, runners = [], carts = [], fast = [], items = new Map(), light = 0, title, seedOf;
  D3.host = () => ({ el: document.body, w: innerWidth, h: innerHeight, s: 1, ox: 0, oy: 0 });
  const texOf = new WeakMap(), tex = c => { let t = texOf.get(c); if (!t) { t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; texOf.set(c, t); } return t; };
  const LOW = new Set(['run', 'ball', 'cart', 'fast', 'home']);   // 한 단 낮은 흙 길
  const plane = () => D3.geo('plane1', () => new T.PlaneGeometry(1, 1)), box = () => D3.geo('box1', () => new T.BoxGeometry(1, 1, 1));
  function mkRow(r, G, L) {
    const row = V.rowAt(r), o = new T.Group(), n = L.cols + 2 * L.M, ty = row.type; if (ty === 'void') return o; o.position.set(0, 0, -(r + .5));
    if (ty === 'wall') {   // 바깥 담장: 광고판 + 노란 테
      const t = D3.adTex('night').clone(); t.wrapS = T.RepeatWrapping; t.repeat.set(n / 16, 1); t.needsUpdate = true; const w = new T.Mesh(box(), new T.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .3, roughness: .5 })); w.scale.set(n, 1.25, .2); w.position.set(0, .62, .3); const y = new T.Mesh(box(), D3.mat('cyel', { color: '#ffc21f', roughness: .5 })); y.scale.set(n, .1, .26); y.position.set(0, 1.28, .3); o.add(w, y); return o;
    }
    if (ty === 'under') { const w = new T.Mesh(box(), D3.mat('cund', { color: '#0d1540', roughness: .6 })); w.scale.set(n, 1, 1); w.position.y = -.62; const g = new T.Mesh(box(), D3.glow('#36e6ff', .9)); g.scale.set(n, .035, .035); g.position.set(0, -.1, .5); o.add(w, g); return o; }
    const h = LOW.has(ty) ? -.09 : 0, m = new T.Mesh(plane(), new T.MeshStandardMaterial({ map: tex(V.strip(row, ((r % 2) + 2) % 2, true)), roughness: ty === 'fast' ? .55 : .95, envMapIntensity: .5 })); m.rotation.x = -PI / 2; m.scale.set(n, 1, 1); m.position.y = h; m.receiveShadow = true; o.add(m); o.h = h;
    if (!h) for (const z of [-.5, .5]) { const e = new T.Mesh(plane(), D3.mat('cedge', { color: '#1e6a2a', roughness: 1, side: T.DoubleSide })); e.scale.set(n, .09, 1); e.position.set(0, -.045, z); o.add(e); }
    if (ty === 'fast' || ty === 'home' || ty === 'base') { const g = o.lit = new T.Mesh(plane(), new T.MeshBasicMaterial({ color: ty === 'fast' ? '#ff3c5a' : ty === 'home' ? '#ff2e88' : '#36e6ff', transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })); g.rotation.x = -PI / 2; g.scale.set(ty === 'fast' ? n : L.cols, 1, 1); g.position.y = h + .012; o.add(g); }
    if (ty === 'base' || (ty === 'start' && row.label !== 'START')) { const b = D3.base(.86); b.position.y = h; b.rotation.y = 0; o.add(b); o.base = b; }
    if (ty === 'home') { const b = D3.plate(.96); b.position.y = h; b.rotation.y = 0; o.add(b); }
    if (ty === 'fast') { const w = o.warn = new T.Group(), c = D3.mesh(D3.geo('cwarn', () => { const g = D3.extrude(D3.shape([[0, .34], [.34, -.26], [-.34, -.26]]), .09, .03); return g; }), D3.glow('#ffd23f', .9)), e = D3.panel(.2, .4, (q, a, b) => { q.fillStyle = '#1a1300'; q.fillRect(.075, .03, .05, .22); q.fillRect(.075, .29, .05, .05); }, { k: 200 }); e.position.set(0, -.03, .06); w.add(c, e); w.position.set((row.dir > 0 ? .5 : L.cols - .5) - L.cols / 2, h + .45, 0); o.add(w); }
    return o;
  }
  function cart() {   // 땅 고르는 차 (앞에 큰 쇠 롤러)
    const g = new T.Group(), Y = D3.plastic('#ffb514'), K = D3.mat('ctire', { color: '#23262e', roughness: .85 }), M = D3.metal('#d5dbe4'), D = D3.mat('cdk', { color: '#2b303c', roughness: .6 }), b = (w, h, d, x, y, z, m, r = .04) => { const q = D3.mesh(D3.rbox(w, h, d, r, 2), m, x, y, z); g.add(q); return q; }, cyl = (r, w, x, y, z, m) => { const q = D3.mesh(D3.geo('cc' + r + w, () => new T.CylinderGeometry(r, r, w, 24).rotateX(PI / 2)), m, x, y, z); g.add(q); return q; };
    b(.9, .16, .56, -.12, .33, 0, Y); b(.44, .3, .5, .2, .5, 0, Y, .07); b(.34, .12, .5, -.28, .46, 0, D); b(.1, .34, .48, -.46, .6, 0, D); b(.42, .22, .6, -.56, .46, 0, Y); for (const z of [-.2, .2]) b(.05, .74, .05, -.5, .86, z, D, .02); b(.05, .05, .45, -.5, 1.22, 0, D, .02); const lamp = D3.mesh(D3.geo('clamp', () => new T.CylinderGeometry(.06, .07, .1, 14)), D3.glow('#ff8a1e', 2.4), -.5, 1.3, 0, false); g.add(lamp);
    g.w = [cyl(.27, .16, -.48, .27, .3, K), cyl(.27, .16, -.48, .27, -.3, K), cyl(.17, .14, .14, .17, .28, K), cyl(.17, .14, .14, .17, -.28, K)]; for (const [x, y, z, r] of [[-.48, .27, .385, .12], [.14, .17, .355, .08]]) cyl(r, .02, x, y, z, Y); g.roll = cyl(.3, .62, .62, .3, 0, M); for (const z of [-.34, .34]) b(.42, .08, .04, .48, .36, z, Y, .02); const hl = D3.halo(.3, '#fff0b0', .8); hl.position.set(.46, .56, 0); g.add(hl);
    const d = D3.char('kid', { hatC: '#17803a', brimC: '#17803a', jersey: '#17803a', sleeve: '#17803a', logo: null, pants: '#b98a52' }, { lo: 1 }); d.scale.setScalar(.72); d.position.set(-.22, .36, 0); d.rotation.y = PI / 2; d.play('reach'); g.add(d); g.d = d; D3.fuse(g, [g.roll, ...g.w]); root.add(g); return g;
  }
  const runner = i => { const c = TEAM[i % 4], o = D3.char('kid', { hat: 'helmet', hatC: c, jersey: c, sleeve: c, logo: null, trim: '#ffffff' }, { lo: 1 }); o.team = i; o.lockFace = true; o.scale.setScalar(1); root.add(o); return o; };
  const flame = () => { const g = new T.Group(), b = D3.ball('white', .2); g.add(b); g.b = b; g.t = []; for (let i = 0; i < 9; i++) { const h = D3.halo(.42 * (1 - i / 11), i % 2 ? '#38a8ff' : '#9fe4ff', .75 * (1 - i / 10)); g.add(h); g.t.push(h); } root.add(g); return g; };
  function clearRows() { for (const [, o] of rows) { root.remove(o); o.traverse(q => { if (q.material && q.material.transparent && q === o.lit) q.material.dispose(); }); } rows.clear(); for (const [, o] of items) root.remove(o); items.clear(); }
  // 첫 화면: 부캉이가 이쪽으로 달려옴
  function mkTitle() {
    const g = new T.Group(), dirt = new T.Mesh(plane(), new T.MeshStandardMaterial({ map: D3.dirtTex('night', [8, 8]), roughness: .95 })); dirt.rotation.x = -PI / 2; dirt.scale.setScalar(34); dirt.receiveShadow = true; g.add(dirt); const line = new T.Mesh(plane(), D3.mat('cl', { color: '#fff', roughness: .9 })); line.rotation.x = -PI / 2; line.scale.set(.16, 30, 1); line.position.set(.95, .01, -10); line.receiveShadow = true; g.add(line);
    const h = D3.char('bukang'); h.scale.setScalar(1.9); h.position.set(-.05, 0, -1.2); h.play('run', { v: 9 }); g.h = h; g.add(h); g.f = [[-1.7, -3.6, 0], [1.75, -4.1, 1], [-1.2, -6.4, 3], [1.1, -6.9, 2]].map(([x, z, t]) => { const o = D3.char('kid', { hat: 'helmet', hatC: TEAM[t], jersey: TEAM[t], sleeve: TEAM[t], logo: null }, { lo: 1 }); o.scale.setScalar(1.35); o.position.set(x, 0, z); o.play('run', { v: 10 + t }); g.add(o); return o; });
    const b = D3.base(.8); b.position.set(1.15, 0, -.5); b.rotation.y = .5; g.add(b); g.balls = [[-1.5, 2.6, -2.5], [1.5, 3.3, -3.4], [.6, 3.9, -6]].map(p => { const o = D3.ball('white', .16); o.position.set(...p); o.p = p; g.add(o); return o; }); D3.root.add(g); return g;
  }
  D3.view({
    css: `body { isolation:isolate; } #d3cv { position:fixed !important; z-index:-1; } html.d3 .t-bg { background:linear-gradient(rgba(5,8,34,.5), rgba(5,8,34,0) 34%, rgba(5,8,34,0) 60%, rgba(5,8,34,.75)) !important; }`,
    init() {
      D3.mood('night'); root = new T.Group(); D3.root.add(root); cam = D3.hcam(.1, 120).fxPlane(5); D3.scene.fog = new T.Fog(FOG, 12, 19.5);
      back = D3.backdrop({ cam: { p: [0, 3, -8], l: [0, 19.5, -58], fov: 42 }, blur: .7, top: .12, mid: .2, bot: .96, tint: FOG }); back.fit = () => {}; back.material.uniforms.uA.value = .62; D3.root.add(back);
      bk = D3.char('bukang'); root.add(bk); ring = D3.mesh(D3.geo('cring', () => new T.TorusGeometry(.44, .03, 8, 48).rotateX(PI / 2)), D3.glow('#36e6ff', 2.2), 0, 0, 0, false); root.add(ring);
      shield = new T.Mesh(D3.geo('cshd', () => new T.SphereGeometry(.78, 32, 20)), new T.MeshPhysicalMaterial({ color: '#7fe9ff', transparent: true, opacity: .2, roughness: .05, metalness: 0, clearcoat: 1, depthWrite: false, emissive: '#1fa8ff', emissiveIntensity: .35 })); root.add(shield);
      balls = D3.balls('white', 40); root.add(balls); title = mkTitle();
    },
    busy: () => !!X.G && X.G.state !== 'pause' && X.G.state !== 'over', mood() {},
    frame(dt, t) {
      const G = X.G, L = X.L; title.visible = !G; root.visible = !!G;
      if (!G) {
        const w = D3.L.w, h = D3.L.h, f = h * .92; cam.look3(Math.sin(t * .4) * .16, 1.5, 4.2, f, w / 2, h * .5); D3.scene.fog.near = 9; D3.scene.fog.far = 24; const bw = Math.max(38, w / f * 28.2 * 1.3), bh = bw * .667; back.position.set(0, bh / 2 - 1.2, -24); back.scale.set(bw, bh, 1); back.material.uniforms.uA.value = 1; D3.sceneLight([-3, 8, 6], [0, 0, -2], 8, .02);
        title.h.position.y = 0; title.h.tick(dt); title.h.rotation.y = Math.sin(t * .7) * .12; title.f.forEach((o, i) => { o.position.x += Math.sin(t * 1.1 + i * 2) * .002; o.tick(dt); }); title.balls.forEach((o, i) => { o.position.y = o.p[1] + Math.sin(t * 1.3 + i * 2) * .3; o.rotation.x = t * 2 + i; }); return;
      }
      // 카메라: 2D 투영과 똑같이
      const f = L.S0 * L.z0, eh = (L.by - L.hy) / L.S0, cy = V.cam.y, sh = G.shake > 0 ? G.shake * 16 : 0; cam.look3(0, eh, L.z0 - cy, f, L.cx + (Math.random() - .5) * sh, L.hy + (Math.random() - .5) * sh);
      D3.scene.fog.near = L.z0 + L.far * .86; D3.scene.fog.far = L.z0 + L.far + 1.8; const dF = L.z0 + L.far + 3.5, dz = Math.min(dF, L.z0 + G.rows.length + 1.4 - cy), kz = D3.clamp((dF - dz) / 7, 0, 1), bh = D3.lerp(9.6, (eh + L.hy / f * dz) * 1.05 + 1.4, kz), wd = Math.max(2.5 * L.cx / f * dz, bh * 1.5, 20 * dz / dF); back.position.set(0, bh / 2 - 1.4, L.z0 - cy - dz); back.scale.set(wd, bh, 1); back.material.uniforms.uA.value = Math.min(1, 1.5 * bh / wd);
      D3.sceneLight([-6, 13, -cy + 5], [0, 0, -cy - 4], 11, .02);
      if (seedOf !== G.rows) { clearRows(); seedOf = G.rows; }
      const r0 = Math.floor(cy) - 2, r1 = Math.min(G.rows.length, Math.floor(cy + L.far + 1)); for (const [r, o] of rows) if (r < r0 || r > r1) { rows.delete(r); root.remove(o); }
      let nr = 0, nc = 0, nf = 0; const TH = wy => Math.atan2(eh, L.z0 + wy - cy), UP = .5; const seen = new Set(), xMin = -L.M - 2, xMax = G.cols + L.M + 2, H2 = G.cols / 2; balls.begin();
      for (let r = r0; r <= r1; r++) {
        let o = rows.get(r); if (!o) { o = mkRow(r, G, L); rows.set(r, o); root.add(o); } const row = V.rowAt(r); if (r < 0 || r >= G.rows.length) continue; const th = TH(r + .5), up = Math.min(th, UP), h = LOW.has(row.type) ? -.09 : 0;
        if (o.lit) { if (row.type === 'fast') { const fs = V.fastState(row, G.t); o.lit.material.opacity = fs.phase === 'warn' ? .2 + .4 * Math.abs(Math.sin(G.t * 16)) : fs.phase === 'pass' ? .28 : 0; o.warn.visible = fs.phase === 'warn'; o.warn.scale.setScalar(1 + .14 * Math.sin(G.t * 16)); if (fs.phase === 'pass') { const q = fast[nf] || (fast[nf] = flame()); nf++; q.visible = true; D3.stand(q, fs.hx - row.dir * .45 - H2, h + .42, -(r + .5), th, 0); q.b.rotation.set(0, 0, -row.dir * t * 30); q.t.forEach((a, i) => { a.position.set(-row.dir * (.05 + i * .2), Math.sin(t * 40 + i) * .03, .02); }); } } else o.lit.material.opacity = row.done ? 0 : .16 + .12 * Math.sin(G.t * 4); }
        for (const it of row.items) if (!it.got) { let q = items.get(it); if (!q) { q = new T.Group(); const m = it.type === 'gold' ? D3.item('goldball') : D3.item('mitt'); m.scale.setScalar(it.type === 'gold' ? .24 : .42); const a = D3.halo(.62, it.type === 'gold' ? '#ffd23f' : '#36e6ff', .6); q.add(m, a); q.m = m; root.add(q); items.set(it, q); } seen.add(it); D3.stand(q, it.col + .5 - H2, h + .42 + .06 * Math.sin(G.t * 4 + it.col), -(r + .45), th, .15); q.m.rotation.y = Math.sin(t * 1.8) * .7; }
        if (!row.dir || row.type === 'fast') continue;
        for (const ob of row.obs) { const base = V.obsX(row, ob, G.t); for (let k = -2; k <= 2; k++) { const ox = base + k * row.span, cx = ox + ob.len / 2; if (cx < xMin || cx > xMax) continue; const x = cx - H2, z = -(r + .5);
          if (row.type === 'run') { let q = runners[nr]; if (q && q.team !== row.team) { const j = runners.findIndex((c, i) => i > nr && c.team === row.team); if (j > 0) { runners[nr] = runners[j]; runners[j] = q; q = runners[nr]; } else { root.remove(q); q = null; } } if (!q) { q = runners[nr] = runner(row.team); } nr++; q.visible = true; D3.stand(q, x, h, z, th, up * .8, row.dir * (PI / 2 - .42), 1.3); q.play('run', { v: 6 + row.speed * 2.6 }); q.tick(dt); }
          else if (row.type === 'ball') { D3.standM(BM, cx - H2, h + .23 + .06 * Math.abs(Math.sin(ox * 2.4 + ob.ph)), z, th, 0, 0, .23, 0, -ox / .23 % 6.283); balls.putM(BM); }
          else { const q = carts[nc] || (carts[nc] = cart()); nc++; q.visible = true; D3.stand(q, x - row.dir * .06, h + Math.sin(t * 40) * .004, z, th, up, row.dir > 0 ? -.22 : PI + .22, 1.06); const a = -ox * row.dir; q.roll.rotation.z = a / .3; q.w[0].rotation.z = q.w[1].rotation.z = a / .27; q.w[2].rotation.z = q.w[3].rotation.z = a / .17; }
        } }
      }
      balls.end(); for (let i = nr; i < runners.length; i++) runners[i].visible = false; for (let i = nc; i < carts.length; i++) carts[i].visible = false; for (let i = nf; i < fast.length; i++) fast[i].visible = false; for (const [it, q] of items) if (!seen.has(it)) { items.delete(it); root.remove(q); }
      // 부캉이
      const p = G.p, e = V.ease(p.hop), px = D3.lerp(p.fc, p.col, e) + .5 - H2, pr = D3.lerp(p.fr, p.row, e), hA = LOW.has(V.rowAt(p.fr).type) ? -.09 : 0, hB = LOW.has(V.rowAt(p.row).type) ? -.09 : 0, gy = D3.lerp(hA, hB, e); let y = gy, rot = 0, rx = 0, rz = 0; const hop = p.hop < 1 ? Math.sin(PI * e) : 0;
      if (G.state === 'out') { const k = G.st; y = gy + Math.max(0, 1.6 * k - 1.9 * k * k) * 1.4; rx = k * 9; bk.play('hit'); bk.visible = k < 1.24; }
      else { bk.visible = !(p.inv > 0 && p.inv < 90 && Math.floor(G.t * 14) % 2); if (p.pose === 'slide') { bk.play('slide'); rot = PI; } else if (p.pose === 'win') bk.play('cheer'); else { if (p.hop < 1) bk.play('jump'); else if (p.idle > 1.6) bk.play('idle'); else bk.play('ready'); y += hop * .36; rot = p.idle > 1.6 && p.hop >= 1 ? 0 : p.face === 'up' ? PI : p.face === 'left' ? -PI / 2 : p.face === 'right' ? PI / 2 : 0; } }
      let d = rot - (bk.r || 0); d = Math.atan2(Math.sin(d), Math.cos(d)); bk.r = (bk.r || 0) + d * (1 - Math.exp(-22 * dt)); const land = p.land > 0 && p.hop >= 1 ? .1 : 0, S = 1.42, sx = S * (1 + land * .8 - hop * .05), th = TH(pr + .5); D3.stand(bk, px, y, -(pr + .5), th, Math.min(th, UP), bk.r, [sx, S * (1 - land + hop * .08), sx], rx); bk.tick(dt);
      ring.position.set(px, gy + .02, -(pr + .5)); ring.scale.z = .6; ring.visible = G.state !== 'out'; shield.visible = !!p.shield && G.state !== 'out'; D3.stand(shield, px, y + .5, -(pr + .5), th, 0, 0, 1.06 + Math.sin(t * 6) * .03);
    }
  });
})();
