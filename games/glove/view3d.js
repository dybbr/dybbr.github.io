// [D53-07] 글러브 서바이벌 3D 화면 (games/glove/view3d.js) — 움직임 · 판정 · 점수는 game.js 그대로
//   위에서 비스듬히 내려다본 밤 구장(D3.slope). 공 · 글러브 · 부캉이가 보이는 자리는 2D 와 똑같은 px
(function () {
  const D3 = window.D3, T = D3.T, X = window.__gl, EK = X.EK, PI = Math.PI, TH = .98, SN = Math.sin(TH), W3 = 360;
  const RING = { iron: '#5c6b8c', fire: '#ff7a1a', big: '#ff4a4a', gold: '#ffd23f' };
  let g = null, M = null, bk, boss, orb = [], bat, golds = [], seen = new WeakSet(), hd = 1, bang = 0, shk = 0;
  const m4 = new T.Matrix4(), c1 = new T.Color();
  const plane = () => D3.geo('plane1', () => new T.PlaneGeometry(1, 1));
  const flat = () => D3.geo('gl_flat', () => new T.PlaneGeometry(1, 1).rotateX(-PI / 2));
  const ringG = () => D3.geo('gl_ring', () => new T.RingGeometry(.93, 1, 72).rotateX(-PI / 2));
  const flameG = () => D3.geo('gl_flame', () => { const p = [[0, 0], [.55, .12], [.86, .5], [.8, .95], [.5, 1.7], [.22, 2.4], [0, 2.9]]; return new T.LatheGeometry(new T.SplineCurve(p.map(q => new T.Vector2(...q))).getPoints(20), 18); });

  function field() {   // 야구장 바닥: 깎은 잔디 · 흙 마운드 · 흰 줄 · 담장
    const o = new T.Group(), a = g.at(180, 50), b = g.at(180, 720), D = b.z - a.z, W = 1500, gt = D3.grassTex('night').clone(); gt.wrapS = gt.wrapT = T.RepeatWrapping; gt.repeat.set(W / 230, D / 230); gt.needsUpdate = true;
    const gr = new T.Mesh(flat(), new T.MeshStandardMaterial({ map: gt, color: '#a9b4b8', roughness: .95, envMapIntensity: .4 })); gr.scale.set(W, 1, D); gr.position.set(a.x, 0, (a.z + b.z) / 2); gr.receiveShadow = true; o.add(gr);
    const c = g.at(180, 380), disc = (r, y, ma) => { const q = new T.Mesh(D3.geo('gl_disc', () => new T.CircleGeometry(1, 64).rotateX(-PI / 2)), ma); q.scale.set(r * c.k, 1, r * c.k / SN); q.position.set(c.x, y, c.z); q.receiveShadow = true; o.add(q); return q; };
    const mound = new T.Mesh(D3.geo('gl_mound', () => new T.SphereGeometry(1, 48, 12, 0, PI * 2, 0, PI / 2)), new T.MeshStandardMaterial({ map: D3.dirtTex('night', [6, 3]), roughness: 1, envMapIntensity: .3 })); mound.scale.set(38 * c.k, 5, 38 * c.k / SN); mound.position.set(c.x, -.6, c.z); mound.receiveShadow = true; o.add(mound);
    o.add(D3.mesh(D3.rbox(22, 3, 6, 1, 2), D3.mat('gl_rub', { color: '#ffffff', roughness: .5 }), c.x, 5, c.z)); const li = new T.Mesh(D3.geo('gl_line', () => new T.RingGeometry(.955, 1, 96).rotateX(-PI / 2)), new T.MeshStandardMaterial({ color: '#ffffff', roughness: .9, transparent: true, opacity: .5, polygonOffset: true, polygonOffsetFactor: -2 })); li.scale.set(74 * c.k, 1, 74 * c.k / SN); li.position.set(c.x, .5, c.z); li.receiveShadow = true; o.add(li);
    const st = D3.strand({ mood: 'night', wall: 0, track: 1.6, grass: -20, line: [], decks: 1, wallH: 1.3, blade: .01, only: 1 }); st.scale.setScalar(46); st.position.set(a.x - 6 * 46, 0, a.z); st.scroll(2.4); o.add(st); o.st = st; return o;
  }
  // 불꽃 꼬리: 속은 하얗고 노랗게, 끝으로 갈수록 붉고 성기게 (일렁이는 결은 화소마다 계산)
  const flT = { value: 0 }, trailM = out => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: flT, uO: { value: out } }, vertexShader: 'uniform float uT; varying vec3 vN, vV; varying vec2 vU; varying float vS; void main(){ vec3 p = position; float h = p.y / 2.9; vS = instanceMatrix[3][0] * .37 + instanceMatrix[3][2] * .21; p.x += sin(uT * 19. + h * 7. + vS) * .16 * h; p.z += cos(uT * 16. + h * 8. + vS) * .16 * h; vU = vec2(atan(position.z, position.x), h); vec4 q = modelViewMatrix * instanceMatrix * vec4(p, 1.); vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = normalize(-q.xyz); gl_Position = projectionMatrix * q; }',
    fragmentShader: 'uniform float uT, uO; varying vec3 vN, vV; varying vec2 vU; varying float vS; void main(){ float f = abs(dot(normalize(vN), normalize(vV))), h = vU.y, n = sin(vU.x * 3. + h * 9. - uT * 21. + vS) * .5 + sin(vU.x * 5. - h * 15. + uT * 27. + vS * 2.) * .5, a = smoothstep(.05, .75, f + n * .16 * (.4 + h)) * pow(1. - h, .85) * smoothstep(-.02, .1, h); vec3 c = mix(vec3(1.4, .07, .01), vec3(1.9, .62, .05), clamp(a * 1.5 - h * .3, 0., 1.)); c = mix(c, vec3(2.4, 1.9, .9), (1. - uO) * smoothstep(.35, .95, a)); gl_FragColor = vec4(c * a * (uO > .5 ? .85 : 1.), a); }' });

  function make() {
    M = {}; const o = new T.Group(); o.f = field(); o.add(o.f);
    const add = (k, q) => { M[k] = q; o.add(q); return q; }, ico = D3.geo('gl_ico', () => new T.SphereGeometry(1, 20, 14));
    add('iron', D3.balls('black', 150)); add('fire', D3.many(ico, D3.ballMat('white'), 80)); add('shot', D3.balls('white', 40));
    add('big', D3.many(D3.geo('gl_bomb', () => D3.merge([[new T.SphereGeometry(1, 32, 22), D3.mtx(0, 0, 0), '#23283a'], [new T.CylinderGeometry(.26, .3, .24, 20), D3.mtx(0, 1.02, 0), '#69718a'], [new T.TorusGeometry(.27, .05, 8, 20).rotateX(PI / 2), D3.mtx(0, 1.12, 0), '#8f98b4'], [new T.CylinderGeometry(.05, .05, .44, 8), D3.mtx(.07, 1.3, 0, 1, 1, 1, 0, 0, -.3), '#d8c39a']])), D3.mat('gl_bm', { vertexColors: true, roughness: .24, metalness: .45, envMapIntensity: 1.3 }), 40, true));
    add('fl1', D3.many(flameG(), trailM(1), 80, false)); add('fl2', D3.many(flameG(), trailM(0), 80, false));
    M.fl1.renderOrder = 3; M.fl2.renderOrder = 4;
    add('star', D3.many(D3.star(1).geometry, D3.mat('gl_st', { color: '#ffcf30', metalness: .55, roughness: .28, emissive: '#d88400', emissiveIntensity: .55 }), 240, true)); add('spark', D3.many(ico, new T.MeshBasicMaterial({ color: '#fff3b0', toneMapped: false }), 40, false));
    add('dash', D3.many(flat(), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .85, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3 }), 260, false, true));
    add('ring', D3.many(ringG(), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, toneMapped: false, side: T.DoubleSide }), 60, false, true)); M.ring.renderOrder = 8;
    add('aura', D3.many(ringG(), new T.MeshBasicMaterial({ color: '#7fe3ff', transparent: true, opacity: .35, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 }), 2, false));
    bk = D3.char('bukang'); o.add(bk); boss = D3.char('raccoon'); boss.visible = false; o.add(boss); boss.hb = D3.ball('orange', .1); boss.hold(boss.hb, 'R');
    bat = new T.Group(); const b = D3.bat(62); b.rotation.z = -PI / 2; b.position.x = 0; bat.add(b); o.add(bat); orb = []; for (let i = 0; i < 6; i++) { const q = new T.Group(), a = new T.Group(), gl = D3.glove(42); a.add(gl); q.add(a); q.a = a; q.visible = false; o.add(q); orb.push(q); }
    golds = []; for (let i = 0; i < 3; i++) { const q = new T.Group(); q.b = D3.ball('gold', 15); q.add(q.b, D3.halo(34, '#ffd23f', .7)); q.visible = false; o.add(q); golds.push(q); } return o;
  }
  let world = null;

  D3.pz({
    mood: 'night', noBack: true,
    init() { g = D3.slope(TH, 180, 780); },
    build(G) { D3.setEye(3600); G.add(g); if (!world) { world = make(); g.add(world); } bang = shk = 0; for (const b of [bk, boss]) b.snap(); },
    close() { D3.setEye(1150); },
    busy: () => { const S = X.S; return !!(S && !S.paused && !S.over && !PZ.isOpen()); },
    title(P) { const b = [['mitt', 26, 62, 36, 32], ['mitt', 118, 30, 30, 28], ['mitt', 26, -46, 70, 30]]; b.forEach(([k, x, y, z, s], i) => { const o = new T.Group(); o.add(D3.glove(s * 1.9)); o.position.set(x, y, z); o.tickT = (dt, t) => { o.rotation.y = Math.sin(t * 1.4 + i * 2) * .5; o.position.y = y + Math.sin(t * 2 + i) * 5; }; P.add(o); }); const r = D3.char('raccoon'); r.scale.setScalar(118); r.position.set(104, -98, -10); r.rotation.y = -.5; r.play('pitch'); r.tickT = dt => r.tick(dt); P.add(r); const f = D3.ball('orange', 13); f.position.set(66, -58, 70); f.add(D3.halo(2.4, '#ff7a1a', .8)); f.tickT = (dt, t) => { f.rotation.x = t * 5; }; P.add(f); },
    frame(dt, t, el, G) {
      const S = X.S; if (!S) return; flT.value = t; const P = S.p, run = !S.paused && !S.over && !PZ.isOpen(), rt = S.time; if (D3.EYE !== 3600) D3.setEye(3600);
      for (const k in M) M[k].begin();
      // 별
      for (const s of S.st) { const q = g.at(s.x, s.y, 7), r = (s.v >= 5 ? 12 : s.v >= 2 ? 10 : 8) * (1 + Math.sin(s.t * 8 + s.x) * .1) * q.k, hop = Math.max(0, 1 - s.t * 3); M.star.put(q.x, -(7 + Math.sin(Math.min(1, s.t * 3) * PI) * 14 * (hop > 0 ? 1 : 0)), q.z, r, -.75, Math.sin(s.t * 3 + s.x) * .9, 0); }
      let gi = 0, bs = null;
      for (const e of S.en) {
        const d = EK[e.k]; if (e.k === 'boss') { bs = e; continue; }
        const r = e.k === 'fire' ? d.sz / 2 : d.sz / 2 * 1.02, q = g.at(e.x, e.y, r), R = r * q.k * (e.hit > 0 ? 1.12 : 1);
        if (e.k === 'iron') { const a = Math.atan2(P.y - e.y, P.x - e.x); M.iron.put(q.x, -r, q.z, R, Math.sin(a) * e.life * 3 + e.x * .01, 0, -Math.cos(a) * e.life * 3); }
        else if (e.k === 'fire') {
          M.fire.put(q.x, -r, q.z, R * .98, e.life * 9, 0, e.life * 4);
          for (const [m, w, l] of [[M.fl1, 1.22, 1.12], [M.fl2, .84, .86]]) { m4.makeTranslation(q.x, r, q.z); const up = 1 + Math.sin(t * 22 + e.x + w * 9) * .12; M4a.makeRotationY(-e.ang); M4b.makeRotationZ(PI / 2 - .16); m4.multiply(M4a).multiply(M4b).multiply(M4c.makeScale(R * w, R * l * up, R * w)).multiply(M4d.makeTranslation(0, .12, 0)); m.putM(m4); }
          if (e.warn > 0) { const c = Math.cos(e.ang), s = Math.sin(e.ang), al = .35 + .65 * Math.abs(Math.sin(e.warn * 14)); for (let i = 0; i < 30; i++) { const u = 16 + i * 14, x = e.x + c * u, y = e.y + s * u; if (x < -40 || x > 400 || y < 60 || y > 680) continue; const w = g.at(x, y); M4a.makeTranslation(w.x, .8, w.z); M4b.makeRotationY(-Math.atan2(s / SN, c)); M4a.multiply(M4b).multiply(M4c.makeScale(8 * w.k * Math.hypot(c, s / SN), 1, 4 * w.k)); M.dash.putM(M4a); M.dash.setColorAt && dashC.push(c1.setRGB(1, .2 + .15 * al, .12).multiplyScalar(.5 + al).getHex()); } }
        } else if (e.k === 'big') { M.big.put(q.x, -r, q.z, R * .98, -.35 + Math.sin(e.life * 2) * .16, e.life * .6, Math.sin(e.life * 1.5) * .22); const f = 1 + Math.sin(t * 30 + e.x) * .3; M.spark.put(q.x + R * .22, -(r + R * 1.42), q.z + R * .45, R * .13 * f); }
        else if (e.k === 'gold' && golds[gi]) { const o = golds[gi++]; o.visible = true; o.position.set(q.x, r + 3 + Math.abs(Math.sin(e.life * 5)) * 7, q.z); o.b.rotation.set(e.life * 3, e.life * 2, 0); }
      }
      for (let i = gi; i < golds.length; i++) golds[i].visible = false;
      for (const s of S.sh) { const q = g.at(s.x, s.y, 14); M.shot.put(q.x, -14, q.z, 7.6 * q.k, rt * 20, 0, rt * 9); }
      const cols = []; for (const m of S.bm) {
        const k = m.t / m.life, q = g.at(m.x, m.y, 3), R = m.r * (.5 + .5 * k) * q.k; M.ring.put(q.x, -3, q.z, [R, 1, R / SN], 0, 0, 0, `rgb(${m.c.split(',').map(v => Math.round(v * (1 - k) * .9)).join()})`);
        if (!seen.has(m)) { seen.add(m); if (m.c === '255,80,90') shk = 1; else if (m.c !== '255,220,120' && D3.fx) D3.fx.sparks(m.x, m.y, 5, m.c === '255,140,40' ? ['#ff8a2e', '#ffd23f'] : ['#dfe8ff', '#8fa2cc', '#ffd23f'], 40); }
      }
      // 부캉이
      const hurt = P.hurt > 0, blink = P.inv > 0 && Math.floor(P.inv * 12) % 2, mv = X.mv || 0, dx = P.x - (bk.px == null ? P.x : bk.px), dy = P.y - (bk.py == null ? P.y : bk.py), sp = dt > 0 ? Math.hypot(dx, dy) / dt : 0; bk.px = P.x; bk.py = P.y;
      bk.visible = !blink; bk.sp = D3.damp(bk.sp || 0, run ? sp : 0, 12, dt); const want = bk.sp > 14 ? Math.atan2(dx, dy) : 0; if (bk.sp <= 14 || Math.hypot(dx, dy) > .05) { let a = want - (bk.yw || 0); a = Math.atan2(Math.sin(a), Math.cos(a)); bk.yw = (bk.yw || 0) + a * (1 - Math.exp(-12 * dt)); }
      const sw = S.swgA > 0 ? 1 - S.swgA / .3 : -1; if (S.over) bk.play(P.hp > 0 ? 'cheer' : 'sad'); else if (hurt) bk.play('hit'); else if (bk.sp > 14) bk.play('run', { rate: .9 }); else bk.play('catch'); bk.tick(dt);
      g.stand(bk, P.x, P.y + 29, 76, (bk.yw || 0) + (sw >= 0 ? sw * PI * 2 : 0), { up: .3 });
      { const o = X.ORB[S.ab.orbit || 0]; if (o) { const q = g.at(P.x, P.y, 1); M.aura.put(q.x, -1, q.z, [o.r * q.k, 1, o.r * q.k / SN]); }
        for (let i = 0; i < 6; i++) { const q = orb[i]; if (!o || i >= o.n) { q.visible = false; continue; } q.visible = true; const a = S.orbA + i * PI * 2 / o.n, bob = 16 + Math.sin(t * 6 + i * 2) * 2; g.stand(q, P.x + Math.cos(a) * o.r, P.y + Math.sin(a) * o.r, 1, 0, { y: bob, up: .2 }); q.a.rotation.set(0, Math.sin(t * 5 + i) * .25, -a - PI / 2); } }
      bat.visible = sw >= 0; if (sw >= 0) { const R = X.SWG[S.ab.swing].r, a = -PI / 2 + sw * PI * 2, q = g.at(P.x, P.y, 26); bat.position.set(q.x, 26, q.z); bat.scale.set(q.k, q.k, q.k / SN); bat.rotation.y = -a; bat.children[0].position.x = R * .35; }
      // 결승 감독
      boss.visible = !!bs; if (bs) { boss.play(bs.hit > 0 ? 'hit' : run && Math.sin(bs.life * 2.4) > .55 ? 'pitch' : 'ready'); boss.tick(dt); g.stand(boss, bs.x, bs.y + 50, 122, D3.clamp((P.x - bs.x) / 160, -1, 1) * .8, { up: .22 }); }
      for (const k in M) M[k].end();
      if (dashC.length) { dashC.forEach((h, i) => M.dash.setColorAt(i, c1.setHex(h))); M.dash.instanceColor.needsUpdate = true; dashC.length = 0; }
      world.f.st.tick(dt); shk = Math.max(0, shk - dt * 3); world.position.set((Math.random() - .5) * shk * 10, 0, (Math.random() - .5) * shk * 10);
    }
  });
  const M4a = new T.Matrix4(), M4b = new T.Matrix4(), M4c = new T.Matrix4(), M4d = new T.Matrix4(), dashC = [];
})();
