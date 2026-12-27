// [D53-02] 벽돌 홈런 3D 화면 (games/brick/view3d.js) — 공 튀기 · 스윙 · 벽돌 판정은 game.js 그대로
//   벽돌 = 두께 있는 둥근 가죽/쇠/황금 벽돌(종류마다 한 번에 그림), 깨지면 조각이 튀어나옴. 부캉이가 배트를 머리 위로 받침
(function () {
  const D3 = window.D3, T = D3.T, X = window.__brick, V = X.v3, G = X.G, W = V.W, $ = id => document.getElementById(id);
  let root, back, B = {}, ball, trail, halos = [], bat, bk, items = new Map(), net, last = '', hero, big = 1, bigM, rails, A;
  const MOOD = { a: 'night', b: 'dusk', c: 'day' }, IT = { glove: ['mitt', 13], multi: ['ball', 10], fire: ['fire', 14], big: ['bat', 15], slow: ['clock', 12], life: ['heart', 13] };
  D3.page({ stage: $('cv'), s: () => V.scale });      // 캔버스는 화면 전체: 태블릿 양옆까지 구장
  const seam = (base, st, o = {}) => D3.ctex(256, 128, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); g.strokeStyle = st; g.lineWidth = o.lw || 8; g.lineCap = 'round'; g.setLineDash([15, 15]); g.strokeRect(24, 24, w - 48, h - 48); g.setLineDash([]); o.f && o.f(g, w, h); });
  const face = (map, o) => new T.MeshStandardMaterial({ map, roughness: .42, ...o });
  function geo() { return D3.geo('brk', () => { const g = D3.rbox(1.0001, .5001, .6001, .07, 3).clone(), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) + .5, p.getY(i) * 2 + .5); return g; }); }
  D3.view({
    css: `body { isolation:isolate; } #d3cv { position:fixed !important; z-index:-1; } html.d3 .bg { display:none; } html.d3 .app { box-shadow:none; } html.d3 .field, html.d3 .screen { background:none; } html.d3 .top { background:linear-gradient(#0b1236ee, #070b24cc); }
      html.d3 .ov.title { background:linear-gradient(rgba(4,6,24,.45), rgba(4,6,24,0) 34%, rgba(4,6,24,0) 55%, rgba(4,6,24,.6) 86%); } html.d3 .ov.title .hero { visibility:hidden; animation:none; }`,
    init() {
      root = new T.Group(); D3.root.add(root); back = D3.backdrop({ mid: .3, bot: .55 }); D3.root.add(back); D3.mood(MOOD[V.bgKey()]);
      const wall = new T.Mesh(D3.geo('plane1', () => new T.PlaneGeometry(1, 1)), new T.MeshStandardMaterial({ color: '#0a1038', transparent: true, opacity: .34, roughness: .6 })); wall.scale.set(W + 40, 900, 1); wall.position.set(W / 2, -360, -26); wall.receiveShadow = true; root.add(wall);
      rails = []; for (const x of [-2.6, W + 2.6]) { const a = D3.mesh(D3.geo('bkRail', () => new T.CapsuleGeometry(3, 1000, 4, 12)), D3.metal('#aab8dc'), x, -400, 4), b = D3.mesh(D3.geo('bkTube', () => new T.CapsuleGeometry(1.2, 1000, 4, 8)), D3.glow('#ffb02e', 2), x < 0 ? .8 : W - .8, -400, 8, false); root.add(a, b); }
      root.add(D3.mesh(D3.geo('bkTop', () => new T.CapsuleGeometry(3, W, 4, 12).rotateZ(Math.PI / 2)), D3.metal('#aab8dc'), W / 2, 2.4, 4));
      const g = geo(), dots = (c1, c2) => (q, w, h) => { for (const x of [30, w - 30]) for (const y of [30, h - 30]) { q.fillStyle = c1; q.beginPath(); q.arc(x, y, 9, 0, 7); q.fill(); q.fillStyle = c2; q.beginPath(); q.arc(x - 2, y - 3, 5, 0, 7); q.fill(); } };
      const mt = { n: face(seam('#ffffff', 'rgba(255,255,255,1)', { f: (q, w, h) => { q.globalCompositeOperation = 'multiply'; q.strokeStyle = 'rgba(0,0,0,.22)'; q.lineWidth = 3; q.lineWidth = 12; q.strokeRect(5, 5, w - 10, h - 10); } }), { roughness: .34 }),
        hard: face(seam('#b9c3d8', 'rgba(255,255,255,0)', { f: dots('#7c879f', '#e9eefa') }), { metalness: .75, roughness: .32, envMapIntensity: 1.4 }), gold: face(seam('#ffcf3a', '#fff3b0'), { metalness: .7, roughness: .24, emissive: '#8a5200', emissiveIntensity: .35, envMapIntensity: 1.5 }),
        bomb: face(seam('#e2352b', '#ffd23f', { f: (q, w, h) => { q.fillStyle = '#ffd23f'; q.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? 16 : 38; q.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } q.fill(); q.fillStyle = '#fff'; q.beginPath(); q.arc(w / 2, h / 2, 9, 0, 7); q.fill(); } }), { emissive: '#ff3a10', emissiveIntensity: .3 }), steel: face(seam('#4a5266', 'rgba(255,255,255,0)', { f: (q, w, h) => { q.fillStyle = 'rgba(255,255,255,.13)'; for (let x = -h; x < w; x += 44) { q.beginPath(); q.moveTo(x, h); q.lineTo(x + 22, h); q.lineTo(x + 22 + h, 0); q.lineTo(x + h, 0); q.fill(); } dots('#242a38', '#98a4bd')(q, w, h); } }), { metalness: .85, roughness: .38 }) };
      for (const k in mt) { B[k] = D3.many(g, mt[k], 90, true, true); root.add(B[k]); }
      ball = D3.balls('white', 24); trail = D3.many(D3.geo('icoS', () => new T.IcosahedronGeometry(1, 2)), new T.MeshBasicMaterial({ transparent: true, opacity: .34, toneMapped: false, depthWrite: false, blending: T.AdditiveBlending }), 160, false, true); root.add(ball, trail);
      bat = new T.Group(); const b = D3.bat(100); b.rotation.z = -Math.PI / 2; b.position.x = -50; bat.add(b); root.add(bat); bigM = D3.halo(60, '#ffb02e', .5); root.add(bigM);
      bk = D3.char('bukang'); root.add(bk);
      net = new T.Group(); for (let i = 0; i < 5; i++) { const m = D3.item('mitt'); m.scale.setScalar(12); m.position.set(24 + i * 78, 0, 4); net.add(m); } net.add(D3.mesh(D3.geo('bkNet', () => new T.CapsuleGeometry(1.6, W - 12, 4, 8).rotateZ(Math.PI / 2)), D3.glow('#7fd0ff', 2), W / 2, 0, 0, false)); root.add(net);
    },
    fit(L) { D3.eyeBase.y = L.cy + 330; back && back.fit(); }   /* 벽돌 앞면이 z=0 → 맞는 자리는 그대로, 눈을 낮춰 아랫면이 보임 */, mood(m) { back && back.mood(m); }, busy: () => G.state === 'play' || G.state === 'ready',
    frame(dt, t) {
      const key = [V.scale, V.H, innerWidth].join(); if (key !== last) { last = key; D3.fit(); } const md = MOOD[V.bgKey()]; if (md !== D3.moodName) D3.mood(md);
      const play = G.state !== 'title', H = V.H, by = V.batY();
      for (const k in B) B[k].begin();
      if (play) for (const k of G.bricks) { if (k.dead) continue; let sc = 1, z = 0; if (k.born && G.t < k.born + .25) { const q = D3.clamp((G.t - k.born) / .25, 0, 1); if (q <= 0) continue; sc = .4 + .6 * D3.ease.back(q); z = (1 - q) * 160; } const f = k.flash; sc *= 1 + f * .06; const o = B[k.type] || B.n, crack = k.type === 'hard' && k.hp === 1; o.put(k.x + k.w / 2, k.y + k.h / 2, z - 20 - f * 9, [k.w * sc, k.h * 2 * sc, 64 * sc], f * .3 + (crack ? .1 : 0), crack ? .16 : 0, crack ? .035 : 0, f > .4 ? '#ffffff' : k.type === 'n' ? k.color : crack ? '#ffb7a0' : '#ffffff'); }
      for (const k in B) B[k].end();
      ball.begin(); trail.begin(); let hi = 0; const fire = G.eff.fire > 0;
      if (play) for (const b of G.balls) { const f = fire || b.power === 'perfect', tr = b.trail, n = tr.length / 2; ball.put(b.x, b.y, 4, b.r * 1.08, b.rot * .8, b.rot, .3); for (let i = 0; i < n; i++) { const a = (i + 1) / n; trail.put(tr[i * 2], tr[i * 2 + 1], 2, b.r * (.35 + a * (f ? .95 : .6)), 0, 0, 0, f ? (i % 2 ? '#ffb02e' : '#ff5a2e') : b.power ? '#fff3a8' : '#8fb4ff'); }
        if (f) { const h = halos[hi] || (halos[hi] = (() => { const q = D3.halo(26, '#ff8a2e', .95); root.add(q); return q; })()); hi++; h.visible = true; h.position.set(b.x, -b.y, 6); h.scale.setScalar(46 + Math.sin(t * 20 + hi) * 6); } }
      for (let i = hi; i < halos.length; i++) halos[i].visible = false; ball.end(); trail.end();
      // 배트와 부캉이
      const bt = G.bat, sw = bt.sw, q = sw >= 0 ? Math.sin(Math.PI * D3.clamp(sw / .22, 0, 1)) : 0, lift = q * bt.lift, y = by + bt.bump * 3 - lift; bat.visible = bk.visible = play; const wk = bt.hw * 2 + 6; big = D3.damp(big, wk / 100, 14, dt);
      bat.position.set(bt.x, -y, 6); bat.scale.set(big, 1.05 + (G.eff.big > 0 ? .25 : 0), 1.05 + (G.eff.big > 0 ? .25 : 0)); bat.rotation.set(sw >= 0 ? -D3.clamp(sw / .22, 0, 1) * Math.PI * 2 : t * .6, 0, D3.clamp(-bt.vx * .0004, -.12, .12));
      const fv = G.feverT > 0; bigM.visible = play && (fv || G.eff.big > 0 || fire); bigM.position.set(bt.x, -y, -4); bigM.scale.set(wk * 1.5, 54 + Math.sin(t * 14) * 8, 1); bigM.material.color.set(fv || fire ? '#ff7a1e' : '#ffe14d');
      const hh = 72; bk.scale.setScalar(hh); bk.position.set(bt.x, -(by + 78 - lift * .55), -4); if (G.state === 'clear' || G.state === 'win') bk.play('cheer'); else if (G.state === 'over' || G.state === 'out') bk.play('sad'); else bk.play('hold', { lean: D3.clamp(bt.vx * .004, -1, 1), up: lift * .002 }); bk.rotation.y = D3.clamp(bt.vx * .0016, -.5, .5); bk.tick(dt);
      // 아이템
      for (const it of G.items) { let o = items.get(it); if (!o) { const [k, r] = IT[it.type] || ['star', 12]; o = new T.Group(); const m = D3.item(k); m.scale.setScalar(r); o.add(m, D3.halo(24, '#ffe14d', .4)); o.m = m; if (it.type === 'multi') { m.scale.setScalar(8); for (const d of [-1, 1]) { const e = D3.item('ball'); e.scale.setScalar(7); e.position.set(d * 9, 7, -3); o.add(e); } } root.add(o); items.set(it, o); } o.position.set(it.x, -(it.y + Math.sin(it.t * 6) * 1.5), 14); o.m.rotation.y = Math.sin(t * 3 + it.x) * .8; }
      for (const [it, o] of items) if (!G.items.includes(it)) { items.delete(it); root.remove(o); }
      net.visible = play && !!G.eff.glove; net.position.y = -(H - 40);
      const S = G.shake > .2 ? G.shake : 0; root.position.set((Math.random() - .5) * S, (Math.random() - .5) * S, 0);
      // 첫 화면: 불 켜진 구장 타석에서 부캉이가 배트를 휘두름
      const im = !play && document.querySelector('.ov.title .hero'), r = im && D3.rect(im); if (r && r.h > 8) { if (!hero) { A = D3.arena({ mood: 'dusk' }); hero = D3.char('bukang'); hero.scale.setScalar(2); hero.hold(D3.bat(.86), 'R'); A.P.add(hero); }
        A.show(true); root.visible = back.visible = false; if (!A.live) back.visible = true; const bd = D3.band('.ov.title .subt', '.ov.title .card'), k = Math.min(Math.max(60, r.h * .98) / 2, Math.max(34, (bd.h + 14) / 1.2)), ov = r.x < bd.x + bd.w && r.x + r.w > bd.x; A.aim(dt, { x: r.cx, y: Math.min(r.y + r.h - k * 1.05, ov ? bd.b - .2 * k : 1e4), h: 1.05, k }); hero.rotation.y = .25; const c = t % 3.2; hero.play('swing', { p: c < 1.1 ? c / 1.1 : c < 2 ? 1 : 0 }); hero.tick(dt); } else { if (A) A.show(false); root.visible = back.visible = true; }
    }
  });
  let shot = 0; addEventListener('d3on', () => { X.render(); if (!shot && innerWidth > 900 && (shot = 1)) D3.photos([['#infoL img', () => { const g = new T.Group(), c = D3.char('bukang'); c.scale.setScalar(200); c.play('cheer'); for (let i = 0; i < 40; i++) c.tick(1 / 30); c.rotation.y = .3; g.add(c); return g; }, { img: 1, w: 480, h: 480, fov: 24, pos: [0, 130, 560], at: [0, 112, 0] }]]); });
})();
