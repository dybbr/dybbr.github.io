// [D53-23] 응원 리듬왕 플레이 화면 3D (basetalk-runner/game/view3d.js) — 악보 · 판정 · 배속 · 노트가 내려오는 자리는 main.js · engine.js 그대로
//   밤 구장에 떠 있는 두께 있는 레인 위로 진짜 야구공 · 캡슐 노트가 굴러 내려오고, 아래 건반은 누르면 눌림
//   스킨: 더그아웃(4 · 5키 초록) · 아레나(6키 파랑) · 다이아몬드(8키 흙 레인, 위로 갈수록 모임 = PX 그대로)
(function () {
  const D3 = window.D3, T = D3.T, PI = Math.PI, $ = id => document.getElementById(id); let S = null, key = '', skey = '', bd = null, bk = null, lastJ = null, jt = 9, on = false;
  const SK = {
    dugout: { floor: '#0c2417', blue: '#174a2c', wall: '#5f8a70', glow: '#ffb000', note: '#3fcf6c', beam: ['#ffe9b0', '#7cf09a'], keyW: '#f2f0e6', keyB: '#1f8a48', body: '#0b1c13' },
    arena: { floor: '#0a1030', blue: '#16307e', wall: '#36e6ff', glow: '#36e6ff', note: '#2f6bff', beam: ['#ffffff', '#5c8cff'], keyW: '#f4f8ff', keyB: '#1f5bff', body: '#070b20' },
    diamond: { floor: '#a86c3e', blue: '#8a5530', wall: '#f4f7ff', glow: '#ffffff', note: '#3f86ff', beam: ['#ffd23f', '#ffd23f'], keyW: '#f4f7ff', keyB: '#2f6df0', body: '#0a1230' }
  };
  const X = () => window.BR3, playing = () => X() && X().G && $('play').classList.contains('on');
  D3.stageEl = document.body;
  D3.host = () => { const c = $('cv'), w = c.clientWidth, h = c.clientHeight; return { el: $('play'), w, h, s: (h || 1) / X().H, ox: 0, oy: 0 }; };
  const quadG = (x0, x1, y0, y1, d, taper) => { const PX = X().PX, a = taper ? PX(x0, y0) : x0, b = taper ? PX(x1, y0) : x1, c = taper ? PX(x1, y1) : x1, e = taper ? PX(x0, y1) : x0, s = D3.shape([[e, -y1], [c, -y1], [b, -y0], [a, -y0]]), g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); return g; };
  const add = (g, m, z, sh = true) => { const o = new T.Mesh(g, m); o.position.z = z; o.receiveShadow = sh; S.lane.add(o); S.own.push(g); return o; };
  const pool = g => { const all = {}, use = {}; return { begin() { for (const k in use) use[k] = 0; }, get(k, f) { const A = all[k] || (all[k] = []), i = use[k] = use[k] || 0; use[k]++; let o = A[i]; if (!o) { o = A[i] = f(); g.add(o); } o.visible = true; return o; }, end() { for (const k in all) for (let i = use[k] || 0; i < all[k].length; i++) all[k][i].visible = false; } }; };
  // 캡슐 (가운데 0, 폭 w · 반지름 r 을 자유롭게): 가운데 원통 + 양 끝 반구
  const capsule = (m, st) => { const g = new T.Group(), c = D3.mesh(D3.geo('br_cy', () => new T.CylinderGeometry(1, 1, 1, 22).rotateZ(PI / 2)), m), sp = () => D3.mesh(D3.geo('br_sp', () => new T.SphereGeometry(1, 22, 14)), m), a = sp(), b = sp(); g.add(c, a, b); if (st) { g.st = [-1, 1].map(s => { const t = D3.mesh(D3.geo('br_st', () => new T.TorusGeometry(1.01, .05, 6, 24).rotateY(PI / 2)), D3.mat('br_red', { color: '#d2202c', roughness: .6 }), 0, 0, 0, false); g.add(t); return t; }); } g.set = (w, r) => { const h = Math.max(.1, w / 2 - r); c.scale.set(h * 2, r, r); a.scale.setScalar(r); b.scale.setScalar(r); a.position.x = -h; b.position.x = h; if (g.st) g.st.forEach((t, i) => { t.position.x = (i ? 1 : -1) * h * .72; t.scale.setScalar(r); }); }; return g; };
  const noteM = (c, e = .3, o = {}) => D3.mat('br_n' + c + e, { color: c, roughness: .26, emissive: c, emissiveIntensity: e, clearcoat: .8, clearcoatRoughness: .2, ...o }, true);
  function build() {
    const x = X(), L = x.L, H = x.H, JY = x.JY, K = SK[L.SKIN] || SK.arena, dm = L.SKIN === 'diamond', n = L.KEYS.length; if (S) { S.own.forEach(g => g.dispose()); D3.root.remove(S.g); }
    S = { g: new T.Group(), lane: new T.Group(), own: [], K, dm, beam: [], keys: [], p: Array(n).fill(0) }; D3.root.add(S.g); S.g.add(S.lane);
    // 두꺼운 받침 + 레인 바닥
    add(quadG(L.PL - 9, L.PR + 9, -80, JY, 26, dm), D3.mat('br_bd' + L.SKIN, { color: K.body, roughness: .4, metalness: .3 }), -58);
    const W2 = i => L.COLORS[i] === x.WHITE, fm = w => { const k = 'br_f' + L.SKIN + w; return D3.mat(k, dm ? { map: D3.dirtTex('night', [.006, .006]), color: w ? '#e2b48a' : '#b98a64', roughness: 1 } : { color: w ? K.floor : K.blue, roughness: .3, metalness: .25, clearcoat: .6, clearcoatRoughness: .25, envMapIntensity: .45 }, !dm); };
    for (let l = 0; l < n; l++) { const a = L.LANE_X[l], b = a + L.LANE_W[l]; add(quadG(a, b, -80, JY, 6, dm), fm(W2(l)), -37); const bm = new T.Mesh(quadG(a + 2, b - 2, JY - 230, JY, .1, dm), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(K.beam[W2(l) ? 0 : 1]) }, a: { value: 0 }, y0: { value: -JY }, h: { value: 230 } }, vertexShader: 'varying float v; uniform float y0,h; void main(){ v=(position.y-y0)/h; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float v; uniform vec3 c; uniform float a; void main(){ gl_FragColor=vec4(c, a*pow(1.-v,1.8)); }' })); bm.position.z = -29; S.own.push(bm.geometry); S.lane.add(bm); S.beam.push(bm); }
    // 레인 사이 줄 · 양옆 벽 · 왼손 오른손 분리대
    const sep = D3.mat('br_s' + L.SKIN, { color: dm ? '#fffdf6' : '#8fa8c8', emissive: dm ? '#ffffff' : K.wall, emissiveIntensity: dm ? .1 : .12, roughness: .4, metalness: .4 }), wall = D3.mat('br_w' + L.SKIN, { color: K.wall, emissive: K.wall, emissiveIntensity: L.SKIN === 'arena' ? .8 : .28, roughness: .3, metalness: .5 });
    const xs = new Set(); for (let l = 1; l < n; l++) xs.add(L.LANE_X[l]); xs.forEach(q => { if (L.gap && Math.abs(q - L.GX - L.gap) < 1) return; add(quadG(q - 1.1, q + 1.1, -80, JY, 4, dm), sep, -32); }); add(quadG(L.PL - 9, L.PL - 2, -80, JY, 30, dm), wall, -36); add(quadG(L.PR + 2, L.PR + 9, -80, JY, 30, dm), wall, -36); if (L.gap) add(quadG(L.GX + 2, L.GX + L.gap - 2, -80, H + 30, 16, dm), D3.mat('br_d' + L.SKIN, { color: K.body, roughness: .3, metalness: .5 }), -34);
    // 판정선
    S.jm = D3.glow(K.glow, 1.6).clone(); const jb = (a, b) => { const o = D3.mesh(D3.geo('br_jl', () => new T.CylinderGeometry(1, 1, 1, 14).rotateZ(PI / 2)), S.jm, (a + b) / 2, -JY, -20, false); o.scale.set(b - a, 3.4, 3.4); S.lane.add(o); }; jb(L.PL - 2, L.GX); if (L.gap) jb(L.GX + L.gap, L.PR + 2);
    // 건반 받침 + 건반
    S.lane.add(D3.mesh(D3.rbox(L.PR - L.PL + 18, H - JY + 60, 20, 6, 2), D3.mat('br_bd' + L.SKIN, {}), (L.PL + L.PR) / 2, -(JY + 6 + (H - JY + 60) / 2), -64));
    for (let l = 0; l < n; l++) { const b = x.keyBox(l), w = W2(l), o = D3.mesh(D3.rbox(b.w, b.h, 34, 9, 4), D3.mat('br_k' + L.SKIN + (w ? 'w' : 'b'), { color: w ? K.keyW : K.keyB, roughness: .3, clearcoat: .8, clearcoatRoughness: .18 }, true).clone(), b.x, -(b.y + b.h / 2), 0); o.material.emissive.set(w ? K.glow : K.beam[1]); o.material.emissiveIntensity = 0; o.z0 = -30 + (b.up ? 8 : 0); S.lane.add(o); S.keys.push(o); }
    if (dm) { const p = D3.plate((L.gap || 30) + 18); p.rotation.x = PI / 2; p.position.set(L.gap ? L.GX + L.gap / 2 : (L.PL + L.PR) / 2, -(JY + 20), -14); S.lane.add(p); }
    S.n = pool(S.g); S.halo = L.KEYS.map((_, l) => { const h = D3.halo(1, K.beam[W2(l) ? 0 : 1], 0); h.position.set(L.LANE_X[l] + L.LANE_W[l] / 2, -JY, -8); S.g.add(h); return h; });
    // 왼쪽 빈자리에서 응원하는 부캉이
    if (L.PL > 44) { if (!bk) { bk = D3.char('bukang', {}, { lo: 1 }); } bk.scale.setScalar(Math.min(96, L.PL * 1.45)); bk.position.set(L.PL / 2 - 4, -(JY + 6), -10); bk.rotation.y = .5; S.g.add(bk); S.bk = bk; } else S.bk = null;
  }
  function place() { const c = $('cv'); D3.cv.style.left = c.offsetLeft + 'px'; D3.cv.style.top = c.offsetTop + 'px'; D3.cv.style.borderRadius = getComputedStyle(c).borderRadius; }
  D3.view({
    css: 'html.d3 #cv { position:relative; } html.d3 #play #d3cv { z-index:0; }',
    pre() { D3.moodName = 'night'; D3.sway = .35; D3.tiltAmt = .5; },
    init() { bd = D3.backdrop({ top: .34, mid: .1, bot: .5 }); D3.root.add(bd); D3.draw = R => { if (on) R.render(D3.scene, D3.cam); }; },
    fit() { if (bd) bd.fit(); if (X()) { D3.eyeBase.y = X().JY * .72; D3.eyeBase.x = null; } }, busy: () => playing() && !X().G.paused,
    frame(dt) {
      on = playing(); if (!on) return; const x = X(), G = x.G, c = x.cv, k = [c.clientWidth, c.clientHeight, x.H, c.offsetLeft, c.offsetTop].join(); if (!c.clientWidth) { on = false; return; } if (k !== key) { key = k; skey = ''; D3.fit(); place(); }
      const L = x.L, sk = L.SKIN + L.KEYS.length + '_' + x.H; if (sk !== skey) { skey = sk; build(); D3.R.compile(D3.scene, D3.cam); } D3.cv.style.filter = c.style.filter; D3.cv.style.transform = c.style.transform; if (G.paused || G.now3 == null) dt = 0;
      const now = G.now3 || 0, JY = x.JY, beat = 60000 / G.chart.bpm, bp = ((now % beat) + beat) % beat / beat, pu = now > 0 ? Math.max(0, 1 - bp * 3) : 0, fever = G.P.combo >= x.FEVER_COMBO && !G.deadAt; S.jm.emissiveIntensity = 1.3 + pu * 1.1; S.jm.emissive.set(fever ? '#ff8a1f' : S.K.glow); D3.rim.color.set(fever ? '#ff4fae' : '#66c4ff'); D3.rim.intensity = fever ? 2 + pu * 2 : 1.5;
      for (let l = 0; l < L.KEYS.length; l++) { const p = S.p[l] = D3.damp(S.p[l], G.pressed[l] ? 1 : 0, G.pressed[l] ? 75 : 16, dt || .001), o = S.keys[l]; o.position.z = o.z0 - p * 16; o.material.emissiveIntensity = p * .55; S.beam[l].material.uniforms.a.value = p * .55; S.halo[l].material.opacity = p * .6; S.halo[l].scale.setScalar(L.LANE_W[l] * (1 + p * .8)); }
      if (S.bk) { if (G.last && G.last !== lastJ) { lastJ = G.last; jt = 0; } jt += dt; const j = lastJ && (lastJ.judgment || lastJ.j); S.bk.play(G.deadAt ? 'sad' : jt < .5 && j === 'out' ? 'hit' : fever || jt < .45 && j === 'homerun' ? 'cheer' : Math.floor(now / beat / 4) % 2 ? 'wave' : 'idle'); S.bk.tick(dt); S.bk.position.y = -(JY + 6) + Math.sin(Math.min(1, bp * 2) * PI) * 5; }
      // 노트
      S.n.begin(); const kn = L.SKIN === 'arena' && L.KEYS.length === 6, v = G.vhs, NY = t => x.noteY(t, now, v, JY), at = (o, l, y, z) => { const a = S.dm ? x.PX(L.LANE_X[l] + L.LANE_W[l] / 2, y) : L.LANE_X[l] + L.LANE_W[l] / 2; o.position.set(a, -y, z); return S.dm ? x.persp(y) : 1; };
      const one = (l, y, end) => {
        const w = L.COLORS[l] === x.WHITE, sh = L.SHAPE[l], W = L.LANE_W[l]; let o, s;
        if (kn) { o = S.n.get('bar' + W + w + (end ? 'e' : ''), () => D3.mesh(D3.rbox(W - 6, 17, 16, 5, 3), noteM(w ? '#f6f9ff' : '#2f6bff', w ? .12 : .5))); s = at(o, l, y, -16); o.scale.setScalar(end ? .86 : 1); return; }
        if (w && sh === 'ball' && !end) { o = S.n.get('ball', () => D3.ball('white', 1)); const r = Math.min(W * .3, 24); s = at(o, l, y, -28 + r); o.scale.setScalar(r * s); o.rotation.set(y / r * .55 + .4, .3, .2); return; }
        const gold = S.dm && sh === 'thick', col = gold ? '#ffc92e' : w ? '#f7f3e8' : S.K.note; o = S.n.get('cap' + col, () => capsule(noteM(col, w && !gold ? .08 : .42), w && !gold)); const r = (sh === 'thin' ? 8 : 11) * (end ? .8 : 1); s = at(o, l, y, -28 + r); o.set((W - 12) * s * (end ? .8 : 1), r * s);
      };
      for (const q of G.P.notes) {
        const l = q.lane, hd = G.P.holding[l] === q; if (q.result && !hd) { if (q.broken && q.t + q.len > now) tail(l, Math.max(-40, NY(q.t + q.len)), JY, 'x', .4); continue; }
        let y = NY(q.t); if (y < -40) break; if (hd) y = JY; if (q.len) { const ty = NY(q.t + q.len); tail(l, Math.max(-60, ty), y, hd ? 'h' : 'n', kn ? .66 : L.SHAPE[l] === 'thin' ? .35 : .5); if (ty > -40) one(l, ty, true); } one(l, y);
      }
      S.n.end();
      function tail(l, y0, y1, k, f) { if (y1 <= y0) return; const w = L.COLORS[l] === x.WHITE, col = k === 'x' ? '#7a8090' : S.dm && L.SHAPE[l] === 'thick' ? '#ffc92e' : w ? '#fff2cf' : S.K.note, o = S.n.get('t' + col + k, () => D3.mesh(D3.geo('br_tl', () => { const e = new T.ExtrudeGeometry(D3.rrect(1, 1, .32), { depth: 1, bevelEnabled: false, curveSegments: 5 }); e.translate(0, 0, -.5); e.rotateX(PI / 2); return e; }), new T.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: k === 'h' ? 1.1 : k === 'x' ? .05 : .28, roughness: .3, transparent: true, opacity: k === 'x' ? .4 : k === 'h' ? .95 : .72 }))), a = at(o, l, y0, 0), xa = o.position.x, b = at(o, l, y1, 0), xb = o.position.x; o.position.set((xa + xb) / 2, -(y0 + y1) / 2, -26); o.rotation.z = Math.atan2(xb - xa, y1 - y0); o.scale.set(L.LANE_W[l] * f * (a + b) / 2, Math.hypot(y1 - y0, xb - xa), 8); }
    }
  });
})();
