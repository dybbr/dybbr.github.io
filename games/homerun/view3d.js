// [D56] 홈런 한 방 3D 화면 — 실사 야간 중계판 (투구 · 타이밍 판정 · 거리 · 점수는 game.js 그대로, 여기는 「보이는 것」만)
//   구장 = park3d.js(HRPARK) · 선수 = 3D 홈런 더비의 실사 선수(../hr3d/rig.js, 읽기만 함) · 화면 마무리 = fx3d.js(HRFX)
//   화면 자리 맞추기: game.js 가 정한 2D 자리(V: 홈 · 마운드 · 타자 키 · 투수 키)에서 카메라 높이 · 거리 · 화각을 거꾸로 계산
(function () {
  'use strict';
  const D3 = window.D3, T = D3.T, PI = Math.PI, X = window.HR3, QS = new URLSearchParams(location.search), CFG = window.HR_CONFIG || {}, BASE = '', HB = '../hr3d/assets/';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, sst = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const LK = window.HRPARK.LOOK, LOOK = LK[QS.get('look')] ? QS.get('look') : LK[CFG.look] ? CFG.look : 'night';
  const UB = 1.36, RUB = 18.44;                                  // 타격 자세 키(m) · 투수판까지
  const TEAM = { jersey: '#c8102e', sleeve: '#111111', pants: '#eceef2', helmet: '#0c0c10', number: '#ffffff', numberEdge: '#111111' };
  const RIVAL = { rOver: '#1c3f94', lOver: '#0b6b45', fire: '#e2500c', side: '#5b2ea6', lSide: '#a3215f', under: '#23272e', knuck: '#0f7f9e' };   // 투수 종류마다 상대 팀 옷 색
  let P, SC, cam, fx, bat, pit, crew = [], blob, ball, gold, hand, halo, flare, trail, sw, dust, conf, C = {}, F = {}, uJ, Q = D3.Q, scale = 1, pk = '', lu = 0, luT = 0, cut = '', lastCine = 0, bkey = '', tm = 0, post;
  const v = V3(), v2 = V3(), v3 = V3(), bw = V3(), CP = V3(), q0 = new T.Quaternion();

  D3.page({ stage: document.body, s: () => 1 });
  D3.view({
    css: 'body > #d3cv { position:fixed !important; inset:0; }',
    // 받을 것 · 만들 것을 다 끝낸 뒤에 화면을 갈아 끼움 (그동안은 예전 화면)
    async pre() {
      const face = (n, u) => { const f = new FontFace(n, `url(${u})`); return f.load().then(() => document.fonts.add(f)).catch(() => {}); }, R3 = window.HR3R;
      const [bg, pg, gl, mo] = await Promise.all([R3.load(HB + 'batter.glb?v=3'), R3.load(HB + 'pitcher.glb?v=3'), R3.load(HB + 'glove.glb?v=1').catch(() => null), fetch(HB + 'mocap.json?v=1').then(r => r.json()), face('Russo One', 'assets/russo-one-latin.woff2'), face('HR3Game', 'assets/russo-one-latin.woff2')]);
      if (gl) R3.setGlove(gl); R3.setMocap(mo); const R = D3.R; R.shadowMap.enabled = true;
      P = await window.HRPARK.build({ R, base: BASE, look: LOOK, Q, team: { name: (CFG.team || {}).name || '대연초 야구부', short: (CFG.team || {}).short || '대연초', en: (CFG.team || {}).en || 'DAEYEON' } }); SC = P.scene; post = P.K.post;
      cam = new T.PerspectiveCamera(40, 1, .1, 1400); F.cam = cam; C.cam = new T.PerspectiveCamera(40, 1, .06, 1400);
      players(bg, pg); things(); fx = window.HRFX(R); if (!fx.ok) throw new Error('HDR 화면을 못 쓰는 폰');
      for (const o of [bat.mirror, pit.mirror, ...crew.map(c => c.f.mirror)]) o.visible = false; P.capture(); for (const o of [bat.mirror, pit.mirror, ...crew.map(c => c.f.mirror)]) o.visible = true;
      D3.draw = draw; await new Promise(r => setTimeout(r, 0));
    },
    init() { fx.warm(SC, cam); },          // 홈런 순간에 멈칫하지 않게 셰이더를 미리 만들어 둠
    fit() { size(); },
    quality(q) { Q = q; scale = 1; lower(); size(); },
    busy: () => X.S.on && !X.S.paused,
    frame, off() { D3.draw = null; }
  });

  // ---------- 화면 크기: 화질마다 그리는 화소 수를 정해 두고, 느려지면 화소부터 조금씩 줄임 (모양 · 빛은 그대로) ----------
  const CAP = [1.0e6, 1.9e6, 3.3e6];
  function size() { const L = D3.L; if (!fx || !L.w) return; let d = Math.min(window.devicePixelRatio || 1, 2); const n = L.w * L.h * d * d, c = CAP[Q] * scale; if (n > c) d *= Math.sqrt(c / n); const R = D3.R; R.setPixelRatio(d); R.setSize(L.w, L.h, false); fx.size(Math.floor(L.w * d), Math.floor(L.h * d), Q); }
  function lower() {
    D3.R.shadowMap.enabled = Q > 0; if (P.key) { P.key.castShadow = Q > 0; P.rim.castShadow = Q > 1; } P.turf.visible = Q > 0;
    const m = P.C.root.children[0].material; if (Q === 0) { delete m.defines.A2C; m.alphaToCoverage = false; } P.C.root.children.forEach(o => { const g = o.geometry; g.userData.n = g.userData.n || g.instanceCount; g.instanceCount = Q > 0 ? g.userData.n : Math.floor(g.userData.n * .6); });
    SC.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); crew.forEach((c, i) => { c.f.mirror.visible = Q > 0 || i < 4; });
  }
  const gt = []; let gl = 0;
  function pace() { if (D3.FREEZE || QS.get('3dq') != null) return; const n = performance.now(), d = n - gl; gl = n; if (d > 200 || d <= 0) return; gt.push(d); if (gt.length < 45) return; gt.sort((a, b) => a - b); const m = gt[22]; gt.length = 0; if (m > 21 && scale > .5) { scale *= .8; size(); } }

  // ---------- 선수 ----------
  function tintRed(mat) {                                          // 빨간 유니폼 · 모자만 다른 색으로 (살 · 흰 바지 · 검은 신발은 그대로)
    mat.onBeforeCompile = s => { s.uniforms.uJ = uJ; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uJ;').replace('#include <map_fragment>', '#include <map_fragment>\n{ vec3 d = diffuseColor.rgb; float k = smoothstep(.34, .16, max(d.g, d.b) / max(d.r, .001)) * smoothstep(.015, .05, d.r); diffuseColor.rgb = mix(d, uJ * (d.r / .42 + .04), k); }'); };
    mat.customProgramCacheKey = () => 'hr-rival'; return mat;
  }
  function players(bg, pg) {
    const R3 = window.HR3R; uJ = { value: new T.Color(RIVAL.rOver) };
    bat = new R3.Batter(bg, { look: 'real', C: TEAM, no: 7, hand: 'R' }); bat.lag = .06; bat.box = { x: .06, z: 0 }; bat.place(); SC.add(bat.mirror); bat.moInit(); bat.pose('stance', 0);
    pit = new R3.Pitcher(pg, { look: 'real', C: TEAM, no: 11, hand: 'R' }); const rm = tintRed(pit.skin.material = pit.skin.material.clone()); SC.add(pit.mirror); clipRig(pit);
    const at = [[9.5, -38, 4], [-10.5, -37.5, 6], [6.5, -103, 8], [-31, -84, 9], [32, -82, 21], [19.5, -26.5, 3], [-19.5, -26.5, 5]];
    for (const [x, z, no] of at) { const f = new R3.Fielder(pg, { look: 'real', C: TEAM, no, hand: 'R', clips: bg.animations, at: V3(x, 0, z), shadow: false }); f.skin.material = rm; f.face(0, 0); f.place(); f.ready(0, 1); SC.add(f.mirror); crew.push({ f, x, z, up: 0 }); }
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.7)'); gr.addColorStop(.5, 'rgba(0,0,0,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const bm = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), geo = new T.PlaneGeometry(1, 1).rotateX(-PI / 2); for (const [x, z] of at) for (const [dx, dz] of [[.35, .5], [-.4, .35]]) { const o = new T.Mesh(geo, bm); o.position.set(x + dx * .6, .012, z + dz); o.scale.set(.9, 1, 1.7); o.rotation.y = dx * 1.4; o.renderOrder = 3; SC.add(o); }
    // 겉감: 천은 살짝 보송하게, 금속 배트 · 헬멧은 구장이 비치게
    for (const p of [bat, pit]) { const m = p.skin.material; m.roughness = .95; m.metalness = 0; m.normalScale && m.normalScale.set(1.25, 1.25); m.needsUpdate = true; } bat.bat.traverse(o => { if (o.isMesh && o.material.metalness > .5) { o.material.metalness = .92; o.material.roughness = .2; } });
  }
  // 투구 동작을 시각으로 바로 꺼내 쓰기 (게임 시계 = 공 놓는 순간에 정확히 맞춤)
  function clipRig(p) {
    const clip = p.clip, S = clip.tracks.map(tr => { const n = T.PropertyBinding.parseTrackName(tr.name), b = p.bones[n.nodeName], o = b && b[n.propertyName]; return o && o.fromArray ? { o, it: tr.createInterpolant() } : null; }).filter(Boolean); p.stopClip();
    p.at = t => { for (const s of S) s.o.fromArray(s.it.evaluate(t)); if (p.handK) p.bones.LeftHand.scale.setScalar(p.handK); p.model.updateMatrixWorld(true); }; p.dur = clip.duration - .02; p.keep = null; p.w = 1;
    p.snap = () => { p.keep = p.skin.skeleton.bones.map(b => [b.quaternion.clone(), b.position.clone()]); p.w = 0; };
  }
  function pitcher(S, n, dt, t) {
    const kind = S.pt || 'rOver', D = X.PITCHERS[kind]; if (kind !== pk) { pk = kind; uJ.value.set(RIVAL[kind] || RIVAL.rOver); if (pit.mirrored !== !!D.lefty) pit.setMirror(!!D.lefty); }
    const rel = S.ball && S.ball.rel; let a = -1; if (S.phase === 'windup') a = lerp(.08, pit.relT, Math.pow(clamp((n - S.phaseT) / X.PV_WIND, 0, 1), 1.12)); else if (S.on && rel && S.phase !== 'wait' && S.phase !== 'intro') { a = pit.relT + (n - rel) / 1000; if (a > pit.dur) a = -1; }
    if (a >= 0) { pit.at(a); pit.act = a; if (D.pv !== 'over') { const k = sst(pit.relT - .5, pit.relT - .08, a) * (1 - sst(pit.relT + .2, pit.relT + .75, a)), g = (D.pv === 'under' ? 1.12 : .55) * k, ax = V3(1, 0, 0), B = pit.bones; pit.rotM(B.Spine02, ax, g * .6); pit.model.updateMatrixWorld(true); pit.rotM(B.Spine01, ax, g * .4); pit.model.updateMatrixWorld(true); pit.rotM(B.Head, ax, -g * .75); pit.model.updateMatrixWorld(true); } return a; }
    if (pit.act >= 0) { pit.snap(); pit.act = -1; } pit.at(.08); pit.rotM(pit.bones.Spine01, V3(1, 0, 0), Math.sin(t * 1.7) * .02); pit.rotM(pit.bones.Head, V3(0, 1, 0), Math.sin(t * .45) * .08);
    if (pit.keep) { pit.w += dt / .5; if (pit.w >= 1) pit.keep = null; else { const w = sst(0, 1, pit.w); pit.skin.skeleton.bones.forEach((b, i) => { const s = pit.keep[i]; q0.copy(b.quaternion); b.quaternion.slerpQuaternions(s[0], q0, w); v.copy(b.position); b.position.lerpVectors(s[1], v, w); }); } } pit.model.updateMatrixWorld(true); return -1;
  }
  // 타자: 공이 오면 다리를 들어 내딛고, 톡 하면 0.06초 뒤 배트가 공 자리에 정확히 닿음 → 끝까지 돌리고 → 제자리
  function batter(S, n, dt) {
    const m = bat.mo, s = S.swing; bat.idleT = (bat.idleT || 0) + dt; let hot = 0; const back = w => { const f = bat.moBlend(bat.moSample('swing', m.fin), bat.moSample('idle', bat.idleT, true), w); bat.moApply(f, null, .5 * w); };
    if (s) {
      const e = n - s.t, L = 60, stop = s.stop || 0, f = e - L - stop; if (e < L) { bat.loadM = lu; bat.pose('swing', e / 1000, CP); hot = e / L; } else if (f < 0) { bat.loadM = lu; bat.pose('swing', .06, CP); hot = 1; } else if (f < 620) { bat.loadM = lu; bat.pose('swing', .06 + f / 1000, CP); hot = f < 170 ? 1 - f / 170 : 0; }
      else { const hr = S.hit && S.hit.res === 'hr', h = hr ? 1300 : s.dry ? 250 : 420; back(sst(0, 1, (f - 620 - h) / 420)); } luT = 0; if (f > 0) lu = 0; return hot;
    }
    if (S.rec) { const k = (n - S.rec.t) / 360; if (k < 1) { back(sst(0, 1, k)); lu = 0; return 0; } }
    if (S.on && S.ball && S.phase === 'flight') { lu = m.land * sst(0, .86, (n - S.ball.rel) / S.ball.T); luT = 1; } else if (luT > 0) luT = Math.max(0, luT - dt * 2.2);
    if (luT > 0 && lu > .001) { const f = bat.moBlend(bat.moSample('idle', bat.idleT, true), bat.moSample('swing', lu), sst(0, .25, lu) * sst(0, 1, luT)); bat.moApply(f, null, .6); bat.loadM = lu; } else { lu = 0; bat.pose('stance', 0); }
    return 0;
  }

  // ---------- 공 · 꼬리 · 배트 궤적 · 불꽃 · 색종이 ----------
  function strip(n, col, side) { // 이어진 띠 (점 두 줄). a = 밝기
    const g = new T.BufferGeometry(), pos = new Float32Array(n * 6), al = new Float32Array(n * 2), idx = []; for (let i = 0; i < n - 1; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('al', new T.BufferAttribute(al, 1)); g.setAttribute('sd', new T.BufferAttribute(new Float32Array(n * 2).map((_, i) => side ? 0 : i % 2 ? 1 : -1), 1)); g.setIndex(idx); const u = { uC: { value: new T.Color(col) } }, m = new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, toneMapped: false, vertexShader: 'attribute float al, sd; varying float vA, vS; void main(){ vA = al; vS = sd; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 uC; varying float vA, vS; void main(){ float e = 1. - vS * vS; gl_FragColor = vec4(uC * vA * e * e, 1.); }' });
    const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 9; o.visible = false; SC.add(o); return { o, pos, al, n, u, g };
  }
  function things() {
    const TL = new T.TextureLoader(), bt = TL.load(HB + 'ball.jpg?v=1'), bh = TL.load(HB + 'ball_h.jpg?v=1'); bt.colorSpace = T.SRGBColorSpace; bt.anisotropy = 4; const geo = new T.SphereGeometry(1, 48, 32);
    const mk = o => { const b = new T.Mesh(geo, new T.MeshPhysicalMaterial(o)); b.castShadow = true; b.visible = false; SC.add(b); return b; }; ball = mk({ map: bt, bumpMap: bh, bumpScale: 1.4, roughness: .48, clearcoat: .25, clearcoatRoughness: .3, emissive: '#ffffff', emissiveMap: bt, emissiveIntensity: .22 }); gold = mk({ map: bt, color: '#ffc02a', bumpMap: bh, bumpScale: 1.4, metalness: .85, roughness: .24, emissive: '#ff9a00', emissiveIntensity: .7 }); hand = mk({ map: bt, roughness: .5 }); hand.scale.setScalar(.04);
    const sp = (c, k) => { const s = new T.Sprite(new T.SpriteMaterial({ map: P.H.glowTex(), color: new T.Color(c).multiplyScalar(k), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })); s.visible = false; s.renderOrder = 10; SC.add(s); return s; }; halo = sp('#ffb43c', 1.1); flare = sp('#fff1d0', 5);
    trail = strip(26, '#ffffff'); sw = strip(15, '#dfeaff', true); trail.h = []; dust = parts(90, false); conf = parts(700, true);
  }
  function parts(n, paper) { // 흙먼지 · 불티(점) / 색종이
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, -.5, .5, 0, .5, .5, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); const p = new Float32Array(n * 3), vl = new Float32Array(n * 4), c = new Float32Array(n * 3); g.setAttribute('iP', new T.InstancedBufferAttribute(p, 3)); g.setAttribute('iV', new T.InstancedBufferAttribute(vl, 4)); g.setAttribute('iC', new T.InstancedBufferAttribute(c, 3)); g.instanceCount = n;
    const u = { uT: { value: 0 }, uG: { value: paper ? 1.1 : 9.8 }, uL: { value: paper ? 6 : .7 }, uS: { value: paper ? .13 : .02 } }, m = new T.ShaderMaterial({ uniforms: u, transparent: !paper, depthWrite: paper, blending: paper ? T.NoBlending : T.AdditiveBlending, side: T.DoubleSide, toneMapped: false,
      vertexShader: `attribute vec3 iP, iC; attribute vec4 iV; uniform float uT, uG, uL, uS; varying vec3 vC; varying float vA; varying vec2 vQ; void main(){ float t = uT, k = clamp(t / uL, 0., 1.), dr = ${paper ? '(1. - exp(-t * 1.6)) / 1.6' : '(1. - exp(-t * 3.)) / 3.'}; vec3 p = iP + iV.xyz * dr; p.y -= ${paper ? 'uG * max(0., t - .4)' : '.5 * uG * t * t'}; p.x += ${paper ? 'sin(t * 2.4 + iV.w * 40.) * .35' : '0.'}; vQ = position.xy; vA = 1. - k; vec4 mv = viewMatrix * vec4(p, 1.); ${paper ? 'float a = t * (4. + iV.w * 7.) + iV.w * 30.; vec3 o = vec3(position.x * cos(a), position.y * .6, position.x * sin(a)); mv.xyz += o * uS * (.7 + iV.w); vC = iC * (.45 + .9 * abs(cos(a + .6)));' : 'vec3 w = (viewMatrix * vec4(iV.xyz * exp(-t * 3.) - vec3(0., uG * t, 0.), 0.)).xyz; vec2 d = normalize(w.xy + 1e-4); mv.xy += (d * position.y * (.6 + length(w.xy) * .35) + vec2(-d.y, d.x) * position.x * .35) * uS * (.4 + iV.w); vC = iC;'} gl_Position = projectionMatrix * mv; if (t < 0. || k >= 1.) gl_Position = vec4(2., 2., 2., 1.); }`,
      fragmentShader: `varying vec3 vC; varying float vA; varying vec2 vQ; void main(){ ${paper ? 'gl_FragColor = vec4(vC, 1.);' : 'float a = smoothstep(.5, .1, length(vQ)) * vA; gl_FragColor = vec4(vC * a, 1.);'} }` });
    const o = new T.Mesh(g, m); o.frustumCulled = false; o.visible = false; o.renderOrder = 11; SC.add(o); const col = new T.Color();
    return { o, u, t: 99, go(x, y, z, f) { for (let i = 0; i < n; i++) { const r = f(i); p.set([x + r.p[0], y + r.p[1], z + r.p[2]], i * 3); vl.set([...r.v, Math.random()], i * 4); col.set(r.c); c.set([col.r * r.k, col.g * r.k, col.b * r.k], i * 3); } for (const k of ['iP', 'iV', 'iC']) g.attributes[k].needsUpdate = true; this.t = 0; }, tick(dt) { this.t += dt; u.uT.value = this.t; o.visible = this.t < u.uL.value; } };
  }
  const RN = Math.random, SPARK = d => () => ({ p: [0, 0, 0], v: [(d.x * .8 + (RN() - .5) * 1.7) * 7, (.3 + RN() * .9) * 5, (d.z * .8 + (RN() - .5) * 1.7) * 7], c: RN() < .6 ? '#ffc060' : '#fff0d0', k: 3 }), PAPER = ['#ff2e4e', '#ffd23f', '#36c6ff', '#ffffff', '#ff7ad9', '#7dff8a'];
  // 꼬리: 지난 자리를 이어 카메라를 보는 띠로
  function tail(h, wid, gain, col, eye, near) {
    const n = Math.min(h.length, trail.n); trail.o.visible = n > 2; if (n < 3) return; trail.u.uC.value.set(col); for (let i = 0; i < trail.n; i++) { const a = h[Math.min(i, n - 1)], b = h[Math.min(i + 1, n - 1)], c = h[Math.max(0, Math.min(i, n - 1) - 1)]; v.copy(c).sub(b); v2.copy(eye).sub(a); v.cross(v2).normalize(); const k = i / (n - 1), nr = sst(1.5, 9, a.distanceTo(eye)), w = wid(a) * (1 - k * .75) * .85; trail.pos.set([a.x + v.x * w, a.y + v.y * w, a.z + v.z * w, a.x - v.x * w, a.y - v.y * w, a.z - v.z * w], i * 6); const al = i >= n ? 0 : Math.pow(1 - k, 1.8) * gain * Math.min(1, i / 2) * (near ? nr : 1); trail.al[i * 2] = trail.al[i * 2 + 1] = al; } trail.g.attributes.position.needsUpdate = trail.g.attributes.al.needsUpdate = true;
  }
  // 배트가 지나간 자리 (빠른 스윙의 잔상): 지난 순간들의 배트를 다시 계산해 이어 붙임
  function swoosh(hot, s0, gain) {
    sw.o.visible = hot > .02; if (!sw.o.visible) return; const span = .038, n = sw.n; for (let i = 0; i < n; i++) { bat.pose('swing', Math.max(0, s0 - span * i / (n - 1)), CP); const K = bat.cur.K, D = bat.cur.D; bat.model.localToWorld(v.copy(K).addScaledVector(D, .3)); bat.model.localToWorld(v2.copy(K).addScaledVector(D, .77)); sw.pos.set([v.x, v.y, v.z, v2.x, v2.y, v2.z], i * 6); const a = Math.pow(1 - i / (n - 1), 1.6) * hot * gain; sw.al[i * 2] = a * .12; sw.al[i * 2 + 1] = a; }
    sw.g.attributes.position.needsUpdate = sw.g.attributes.al.needsUpdate = true; bat.pose('swing', s0, CP);
  }

  // ---------- 카메라: 2D 화면 자리에서 거꾸로 계산 ----------
  function fitCam(V, H) { const k = [V.plate.x, V.plate.y, V.mound.y, V.batH, V.pitH, H].join(); if (C.key === k) return C; C.key = k; const r = V.batH / V.pitH, dp = RUB / (r - 1), f = V.batH * dp / UB, a = f / dp, b = f / (dp + RUB); C.h = (V.plate.y - V.mound.y - .25 * b) / (a - b); C.dp = dp; C.f = f; C.py = V.plate.y - a * C.h; C.px = V.plate.x; const tall = X.W < X.H; P.shape(tall); bat.box.x = tall ? .3 : .08; bat.place(); return C; }   // 세로 화면은 시야가 좁아 타자를 홈 쪽으로 조금 붙임
  function gameCam(c, w, h) { const z = c.z, f = F.f = C.f * z, px = F.px = (C.px - w / 2) * z + w / 2 + c.x + (c.sx || 0), py = F.py = (C.py - h / 2) * z + h / 2 + c.y + (c.sy || 0), n = .1; F.h = C.h; F.dp = C.dp; cam.position.set(0, C.h, C.dp); cam.quaternion.identity(); cam.near = n; cam.far = 1400; const k = n / f; cam.projectionMatrix.makePerspective(-px * k, (w - px) * k, py * k, -(h - py) * k, n, 1400, cam.coordinateSystem, cam.reversedDepth); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld(); F.cam = cam; }
  const ray = (x, y, d, o) => o.set((x - F.px) / F.f * d, F.h - (y - F.py) / F.f * d, F.dp - d), ray0 = (x, y, d, o) => o.set((x - C.px) / C.f * d, C.h - (y - C.py) / C.f * d, C.dp - d);
  function contact(S, V) { const h = S.hit, a = h && h.from ? h.from : V.zone; ray0(a.x, a.y, C.dp + .24, CP); CP.set(clamp(CP.x, -.3, .42), clamp(CP.y, .42, 1.22), -.24); CP.copy(bat.toModel(CP)); if (F.cs !== S.swing) { F.cs = S.swing; bat.loadM = lu; bat.pose('swing', .06, CP); F.cw = bat.sweetWorld(); } }   // cw = 배트 한가운데가 실제로 지나는 자리

  // ---------- 한 장 ----------
  function frame(dt, t) {
    const V = X.V, S = X.S; if (!V || !P) return; pace(); D3.idleFps = S.paused ? 5 : 30; if (S.paused) dt = 0; tm += dt; const n = X.now(), w = X.W, h = X.H, B = X.B, ci = X.cine; fitCam(V, h); gameCam(X.cam, w, h); F.dof = 0; F.focus = 6; F.vig = .1; F.fade = 1;
    for (const o of [ball, gold, hand, halo, flare, trail.o, sw.o]) o.visible = false; dust.tick(dt); conf.tick(dt); const H = S.phase === 'hit' ? S.hit : null, hr = H && H.res === 'hr';
    P.excite = !S.on ? .1 : hr && n > H.t0 ? 1 : S.fever ? .55 : H ? .3 : S.phase === 'flight' ? .2 : .1; if (!ci) P.hot(0, 0, 0); board(S, H, n, t);
    // 야수는 한 장에 두 명씩만 새로 계산
    for (let i = 0; i < 2; i++) { const c = crew[F.ci = ((F.ci || 0) + 1) % crew.length]; if (H && n > H.t0 && H.res !== 'foul') { c.f.stand(tm, 0); c.f.yaw += clamp(Math.atan2(Math.sin(Math.atan2(Math.sin(H.ang * PI / 180) * 160 - c.x, -Math.cos(H.ang * PI / 180) * 160 - c.z) - c.f.yaw), Math.cos(Math.atan2(Math.sin(H.ang * PI / 180) * 160 - c.x, -Math.cos(H.ang * PI / 180) * 160 - c.z) - c.f.yaw)), -.2, .2); } else { c.f.face(0, 0, .2); c.f.ready(tm, S.on && (S.phase === 'windup' || S.phase === 'flight') ? 1 : .55); } c.f.place(); }
    const pa = pitcher(S, n, dt, tm); if (S.swing || H) contact(S, V); if (ci) { cine(ci, S.hit, dt, n, t); return; } cut = '';
    // 공
    const b = S.ball, isG = b && b.gold; let eye = null;
    if (B) {
      const o = isG ? gold : ball; let d, r; if (H && n >= H.t0) { const k = clamp((B.r0 / V.rNear - .05) / .95, 0, 1); d = 1 / lerp(1 / 126, 1 / (C.dp + .24), k); } else { const k = (B.r0 - V.rFar) / (V.rNear - V.rFar); d = 1 / clamp(lerp(1 / (C.dp + RUB - 1.75), 1 / (C.dp + .24), k), 1 / 60, 1 / (C.dp * .34)); }
      ray(B.x, B.y, d, o.position); r = B.r / F.f * d; const u = b && b.rel && !H ? (n - b.rel) / 90 : 1; if (u < 1 && u >= 0) { grip(v); o.position.lerp(v, 1 - sst(0, 1, u)); r = lerp(.045, r, sst(0, 1, u)); }
      o.visible = true; o.scale.setScalar(r); o.rotation.set(.5 + B.rot * .9, -.6, .2 + B.rot * .35); eye = o.position; if (F.tb !== b || H && F.th !== H) { F.tb = b; if (H) F.th = H; trail.h.length = 0; } if (dt > 0) { const q = o.position.clone(); q.r = r; trail.h.unshift(q); if (trail.h.length > 24) trail.h.pop(); }
      const on = hr && n >= H.t0; tail(trail.h, a => a.r * (on ? 1 : .8), on ? 1.7 : isG ? 1.1 : .16, on ? '#ffb648' : isG ? '#ffae2a' : '#dfe8ff', cam.position); if (isG || on) { halo.visible = true; halo.position.copy(o.position); halo.scale.setScalar(r * (on ? 9 : 5.5)); }
      if (H && F.fl !== H && n >= H.impact) { F.fl = H; const a = H.ang * PI / 180; dust.go(o.position.x, o.position.y, o.position.z, SPARK({ x: Math.sin(a), z: -Math.cos(a) })); } if (H && n >= H.impact && n < H.impact + 260) { const k = (n - H.impact) / 260; flare.visible = true; flare.position.copy(F.cw); flare.scale.setScalar((hr ? 2.4 : 1.3) * (.5 + k)); flare.material.opacity = Math.pow(1 - k, 2); }
    } else { trail.h.length = 0; if (S.phase === 'windup' && pa >= 0) { hand.visible = true; grip(hand.position); } }
    bat.look3 = eye && eye.z < 0 ? bat.toModel(v3.copy(eye)) : bat.toModel(v3.set(.1, 1.55, -RUB)); const hot = batter(S, n, dt); if (hot > .02 && S.swing) { const e = n - S.swing.t, st = S.swing.stop || 0, s0 = e < 60 ? e / 1000 : e < 60 + st ? .06 : (e - st) / 1000; swoosh(hot, s0, hr ? .9 : .5); }
    if (!S.on) beauty(t, w, h);         // 첫 화면 · 결과 화면
    P.aim(0, -7.5, 12.5); P.update(dt, tm, F.cam);
  }
  const grip = o => { pit.handWorld(o); pit.bones.RightForeArm.getWorldPosition(v2); return o.add(v2.sub(o).normalize().multiplyScalar(-.085)); };   // 손목 뼈 → 손가락 끝
  // 타석 앞에서 천천히 움직이는 카메라 (뒤 배경은 흐리게)
  function beauty(t, w, h) {
    const a = Math.sin(t * .09) * .22, c = C.cam, tall = w < h; v.set(lerp(1.9, 2.3, .5 + a) + a * 2, .62 + a * .25, -3.5 - a); v2.set(tall ? -.72 : -1.55, tall ? 1.0 : 1.05, 0);
    c.aspect = w / h; c.fov = tall ? 46 : 31; c.near = .1; c.far = 1400; c.updateProjectionMatrix(); c.position.copy(v); c.lookAt(v2); c.updateMatrixWorld(); F.cam = c; F.dof = 1; F.focus = v.distanceTo(v3.set(-.75, 1, 0)); F.vig = .35;
  }
  // 전광판 · LED 띠: 진짜 점수
  function board(S, H, n) {
    const hr = H && H.res === 'hr' && n >= H.t0, k = !S.on ? 'T' : hr ? 'H' + S.hr + (Math.floor(n / 220) % 2) : [S.score, S.hr, S.outs, S.fever ? 1 : 0].join(); if (k === bkey) return; bkey = k; const en = (CFG.team || {}).en || 'DAEYEON', B = P.H.board;
    if (!S.on) { B.draw({ big: 'PLAY BALL', sub: (CFG.team || {}).name || '', foot: 'HOMERUN DERBY' }); P.led.draw([en + ' BASEBALL', 'HOMERUN DERBY'], ['#8e1230', '#17309a'], '#ffffff'); } else if (hr) { B.draw({ title: en + ' HOMERUN DERBY', big: 'HOMERUN!', sub: Math.round(H.dist) + ' m', foot: 'No.' + (S.hr + (H.landed ? 0 : 1)), subCol: n / 220 % 2 < 1 ? '#ffd23f' : '#36e6ff' }); P.led.draw(['HOMERUN!', 'HOMERUN!', 'HOMERUN!', 'HOMERUN!'], n / 220 % 2 < 1 ? ['#b3123a', '#ff5a1f'] : ['#ff5a1f', '#b3123a'], '#fff3c4'); }
    else { B.draw({ title: en + ' HOMERUN DERBY', big: String(S.score || 0), sub: 'HOMERUN ' + (S.hr || 0), foot: 'OUT ' + (S.outs || 0) }); P.led.draw(S.fever ? ['FEVER TIME', 'FEVER TIME', 'FEVER TIME'] : [en + ' BASEBALL', 'HOMERUN DERBY', 'LET\'S GO ' + en], S.fever ? ['#7a3a00', '#ffae00'] : ['#8e1230', '#17309a'], '#ffffff'); }
  }

  // ---------- 홈런 카메라 4컷 ----------
  function cine(ci, H, dt, n, t) {
    const u = ci.u, w = X.W, h = X.H, tall = w < h, ang = Math.abs(H.ang) < 14.5 ? (H.ang < 0 ? -14.5 : 14.5) + H.ang * .3 : H.ang, a = ang * PI / 180, dx = Math.sin(a), dz = -Math.cos(a), c = C.cam, first = ci.k !== cut, e = sst(0, 1, u), cw = F.cw, g = S0().ball && S0().ball.gold, o = g ? gold : ball; if (first) { cut = ci.k; trail.h.length = 0; }
    const shot = (fov, foc, dof, vig) => { c.aspect = w / h; c.fov = tall ? fov * 1.3 : fov; c.near = .06; c.far = 1400; c.updateProjectionMatrix(); c.position.copy(v); c.lookAt(v2); c.updateMatrixWorld(); F.cam = c; F.focus = foc == null ? v.distanceTo(v2) : foc; F.dof = dof; F.vig = vig == null ? .3 : vig; };
    // 진짜 거리의 타구 길: 홈 → 관중석 (한가운데는 관중이 없는 백스크린이라 바로 옆 관중석으로)
    const fd = P.H.bowlDist(ang), deep = clamp(2.5 + (H.dist - (H.fenceD || 100)) * .5, 2.5, 26), RD = fd + .6 + deep, Yl = 3 + deep * .55 + 1, at = (k, q) => q.set(dx * RD * k, lerp(1, Yl, k) + 4 * 30 * k * (1 - k), dz * RD * k); let bp = null, r = .04;
    bat.look3 = bat.toModel(v3.set(dx * 60, 26, dz * 60));
    if (ci.k === 'hit') {               // 아주 느리게: 공이 배트에 맞아 튀어 나가는 순간을 낮은 자리에서 돌며
      const s = .06 - .010 + .05 * Math.pow(u, 1.25), out = Math.max(0, s - .06); bat.look3 = bat.toModel(cw); bat.loadM = bat.mo.land; bat.pose('swing', s, CP); swoosh(.8, s, .16); const k = out * 24; bp = v3.set(cw.x + dx * (k + .075), cw.y + k * .42 + .01, cw.z + dz * (k + .075)).clone(); if (out <= 0) bp.set(cw.x, cw.y + (.06 - s) * .5, cw.z - .075 - (.06 - s) * 9); r = .042;
      const w0 = lerp(.42, -.5, e), R = lerp(2.5, 2.15, e); v.set(-.25 + Math.cos(w0) * R, lerp(.7, .6, e), -.1 - Math.sin(w0) * R); v2.set(lerp(-.25, -.2, e), lerp(.95, 1.06, e), lerp(-.1, -.3, e)); shot(38, null, .8); P.aim(-.4, -.5, 3.2);
      if (out > 0 && !F.sp) { F.sp = 1; dust.go(cw.x, cw.y, cw.z, SPARK({ x: dx, z: dz })); } if (first) F.sp = 0; if (dust.t < 1) dust.t -= dt * .8; flare.visible = out > 0 && out < .03; flare.position.copy(cw); flare.scale.setScalar(.22 + out * 10); flare.material.opacity = Math.pow(1 - clamp(out / .03, 0, 1), 1.5);
    } else if (ci.k === 'hero') {       // 타구를 바라보는 타자 (뒤로는 관중석과 조명)
      bat.loadM = bat.mo.land; bat.pose('swing', .06 + .16 + .34 * sst(0, .7, u), CP); const w0 = lerp(1.95, 1.62, e), R = lerp(3.1, 2.5, e); v.set(-.72 + Math.cos(w0) * R, lerp(.5, .62, e), -Math.sin(w0) * R); v2.set(-.66, 1.12, .02); shot(34, null, 1); P.aim(-.6, 0, 3.2);
    } else if (ci.k === 'fly') {        // 공을 바싹 따라가며 관중석으로
      const k = lerp(.12, .8, u); at(k, v3); bp = v3.clone(); r = .13; at(k - .055 + e * .018, v); v.x += -dz * 1.1 * (H.ang < 0 ? -1 : 1); v.z += dx * 1.1 * (H.ang < 0 ? -1 : 1); v.y -= lerp(1.4, -.6, e); at(Math.min(1, k + .14), v2); v2.y -= e * 3; v2.lerp(bp, .45); shot(54, 200, 0); P.aim(0, -8, 13); F.focus = v.distanceTo(bp);
    } else {                            // 관중석: 다 일어나 손을 뻗는 자리로 공이 떨어짐
      const k = Math.min(1, lerp(.84, 1, u / .6)); at(k, v3); if (u > .6) v3.y += Math.abs(Math.sin((u - .6) * 14)) * (1 - u) * 3; bp = v3.clone(); r = .14; const X0 = dx * RD, Z0 = dz * RD, s = H.ang < 0 ? 1 : -1; P.hot(X0, Z0, 1); v.set(X0 - dx * lerp(27, 21, e) + dz * 7 * s, Yl + lerp(4.6, 2.6, e), Z0 - dz * lerp(27, 21, e) - dx * 7 * s); v2.set(X0, Yl + lerp(1.8, .9, e), Z0); shot(40, null, .55); P.aim(0, -8, 13);
      if (first) F.cf = 0; if (u > .56 && !F.cf) { F.cf = 1; conf.go(X0, Yl, Z0, () => { const q = RN() * 6.28, d = RN() * 9; return { p: [Math.cos(q) * d, RN() * 3, Math.sin(q) * d], v: [(RN() - .5) * 9, 5 + RN() * 11, (RN() - .5) * 9], c: PAPER[(RN() * 6) | 0], k: 1.4 }; }); } if (u > .6) { const q = (u - .6) / .3; flare.visible = q < 1; flare.position.set(X0, Yl + .4, Z0).addScaledVector(v.clone().sub(v3).normalize(), 1.5); flare.scale.setScalar(2 + q * 9); flare.material.opacity = Math.pow(1 - clamp(q, 0, 1), 2) * .8; }
    }
    if (bp) { o.visible = true; o.position.copy(bp); o.scale.setScalar(r); o.rotation.x -= dt * 30; o.rotation.z += dt * 6; if (dt > 0) { trail.h.unshift(bp.clone()); if (trail.h.length > 24) trail.h.pop(); } if (ci.k !== 'hit') { tail(trail.h, () => r * 1.1, 1.6, '#ffb648', c.position, true); halo.visible = !(ci.k === 'land' && u > .6); halo.position.copy(bp); halo.scale.setScalar(r * 9); } }
    P.update(dt, tm, c); void t;
  }
  const S0 = () => X.S;
  const kd = V3();
  function draw() { kd.copy(P.K.rim[2] ? v.set(...P.K.rim[2]) : v).normalize(); fx.render(SC, F.cam, { ...post, light: kd, dof: F.dof, focus: F.focus, range: F.focus * .16, blur: 15, vig: F.vig, t: tm, contact: Q > 1 ? .8 : 0 }); }
  window.HRV = { get P() { return P; }, get bat() { return bat; }, get pit() { return pit; }, get cam() { return F.cam; }, get fx() { return fx; }, C, F, get post() { return post; }, crew };
})();
