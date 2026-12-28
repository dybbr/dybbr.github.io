// [D58-02] 릴레이 송구 3D 화면 (games/relay/view3d.js) — 판정 · 점수 · 차례는 game.js 그대로, 3D 는 보이는 것만
//   홈플레이트 둘레에 다섯 명이 둥글게 서고, 카메라는 내 캐릭터 등 뒤. 길이 단위 1 = 캐릭터 키 (구장 안에서는 U 미터)
//   2D 화면의 캐릭터 · 구장 그림도 이 파일의 캐릭터 · 구장을 dev/shoot.html 로 찍은 것이라 두 화면의 자리가 같음
(function () {
  'use strict';
  const D3 = window.D3, T = D3.T, PI = Math.PI, V = () => new T.Vector3(), UP = new T.Vector3(0, 1, 0), U = 1.45, Z0 = 1.2;      // Z0: 내가 서는 자리(홈플레이트 바로 뒤, m)
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), es = k => k * k * (3 - 2 * k), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

  // 까만 네모 막기: 아주 얇게 보이는 모서리 화소에서 색 · 재질 값이 삼각형 밖까지 늘어나거나 천 무늬 계산이 0 으로 나뉘면 깨진 값이 나오고, 흐림 효과가 그 한 점을 까만 네모로 번지게 함
  //   → 캐릭터 재질은 값을 0~1 로 묶고, 어느 재질이든 그래도 깨진 화소가 나오면 바탕색으로
  T.ShaderChunk.opaque_fragment += '\n{ vec3 oc = gl_FragColor.rgb; gl_FragColor.rgb = all(greaterThan(oc, vec3(-.5))) ? min(oc, vec3(6e4)) : diffuseColor.rgb * .3; }';
  const CM = D3.charMat, SAFE = new WeakSet(); D3.charMat = k => {
    const m = CM(k); if (SAFE.has(m)) return m; SAFE.add(m); const f = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      f.call(m, s, r); s.fragmentShader = s.fragmentShader.replace(/\bvPa\./g, 'ryPa.').replace('void main() {', 'void main() {\nvec4 ryPa=clamp(vPa,0.,1.);').replace('diffuseColor.rgb=kc*uTint;', 'diffuseColor.rgb=clamp(kc,0.,1.)*uTint;')
        .replace(/normal=normalize\((abs\(dt\)\*normal-gd\*\(length\(sX\)\/max\(length\(dFdx\(vBd\)\),1e-7\)\))\);/, 'vec3 nw=$1;float nl=dot(nw,nw);if(nl>1e-24&&nl<1e24)normal=nw/sqrt(nl);');
    }; return m;
  };

  // 미리 받을 친구 모델: 화질 2 는 자세한 것, 그 아래는 실제로 쓰는 가벼운 것(_lo) — 안 맞추면 첫 화면에 글러브만 먼저 떠 있음
  const BT = window.D3BOOT || {}; if (D3.Q < 2) BT.more = ['common_lo', ...(BT.more || []).map(n => n.replace(/(_lo)?$/, '_lo'))];

  // ---------- 동작 ----------
  //   팔은 손 자리로 정함: [손 x, y, z, 팔꿈치 x, y, z] (몸 기준, 키 = 1, +x 캐릭터의 왼쪽, +z 앞). 다리 · 몸은 d3x 의 자세를 씀
  const ARM = { std: {
    ready: { L: [.27, .36, .30, .32, .30, .10], R: [-.20, .34, .30, -.31, .29, .09] },
    reach: { L: [.40, .66, .22, .36, .47, .08], R: [-.34, .30, .18, -.33, .30, .02] },
    hold: { L: [.24, .40, .32, .33, .32, .12], R: [-.47, .60, -.02, -.36, .44, -.06] },
    cock: { L: [.18, .46, .36, .28, .38, .16], R: [-.45, .64, -.22, -.38, .46, -.12] },
    rel: { L: [.34, .30, .06, .34, .30, -.02], R: [-.30, .62, .38, -.30, .52, .16] },
    foll: { L: [.36, .28, -.02, .34, .30, -.04], R: [.02, .28, .36, -.20, .34, .22] } } };
  ARM.bukang = JSON.parse(JSON.stringify(ARM.std)); for (const k in ARM.bukang) for (const h of ['L', 'R']) { const a = ARM.bukang[k][h]; a[0] *= 1.06; a[1] -= .07; a[4] -= .08; }
  const REL = .55;                                                       // 던지기 동작에서 공이 손을 떠나는 순간
  const mitt = () => { if (D3.hasGlove && D3.hasGlove()) return D3.glove(.34); const m = D3.item('mitt'); m.scale.setScalar(.18); return m; };
  function actor(kind, lo) {
    const c = D3.char(kind, {}, { lo }), A = ARM[kind === 'bukang' ? 'bukang' : 'std'], gl = c.gl = mitt(), bl = c.bl = new T.Group();
    if (D3.Q < 2) gl.traverse(o => { o.castShadow = false; }); c.gs = c.hold(gl, 'L'); bl.position.set(0, -.05, .03); c.bs = c.hold(bl, 'R');
    for (const k of ['white', 'gold', 'hot']) { const m = D3.ball(k === 'hot' ? 'orange' : k, .075); m.visible = false; bl.add(m); bl[k] = m; }
    c.ball = k => { for (const n of ['white', 'gold', 'hot']) bl[n].visible = n === k; };
    c.act = (n, p = 0, o) => {
      let r = null;
      if (n === 'throw') { c.play('pitch', { p }); r = {}; for (const h of ['L', 'R']) r[h] = p < .35 ? mix(A.hold[h], A.cock[h], es(p / .35)) : p < REL ? mix(A.cock[h], A.rel[h], es((p - .35) / .2)) : mix(A.rel[h], A.foll[h], es(cl((p - REL) / .3))); }
      else if (n === 'ready') { c.play('ready'); r = A.ready; }
      else if (n === 'reach') { c.play('catch'); r = A.reach; }
      else if (n === 'hold') { c.play('idle'); r = A.hold; }
      else c.play(n, o);
      if (r) { c.flex(); c.reach = r; } else c.fx = null;
      return c;
    };
    return c;
  }
  const CAM = { E: 2, D: 3.5, F: 805, H: 190 };                          // 눈높이 · 나까지 거리(키) · 초점거리 · 지평선(무대 px) — game.js 의 CAM 과 같은 값
  const SEAT = [[0, 3.5], [-.89, 5.425], [-.55, 8.05], [.55, 8.05], [.89, 5.425]], YAW = [PI, .5, .2, -.2, -.5];
  const camZ = Z0 + CAM.D * U, at = (x, d, y = 0) => new T.Vector3(x * U, y * U, camZ - d * U);

  // ---------- 구장 ----------
  function stadium() {
    const st = D3.stadium({ mood: 'night', arc: 2.2, shafts: true });
    st.board.scale.setScalar(.34); st.board.position.set(0, 6.4, -41.2); st.board.rotation.x = 0;      // 전광판을 가운데 담장 위로 (팀 연속 숫자)
    return st;
  }
  const light = () => { D3.sceneLight([-7, 13, camZ + 4], [0, .6, camZ - 6 * U], 9, .02); if (D3.post) D3.post.dof = { z: 7.6, r: 15, max: .17 }; };

  // ---------- 공 ----------
  // 꼬리 띠: 지나온 자리를 잇는 빛 (점 두 줄, 가운데가 밝음)
  function strip(n) {
    const g = new T.BufferGeometry(), pos = new Float32Array(n * 6), al = new Float32Array(n * 2), ix = []; for (let i = 0; i < n - 1; i++) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('al', new T.BufferAttribute(al, 1)); g.setAttribute('sd', new T.BufferAttribute(new Float32Array(n * 2).map((_, i) => i % 2 ? 1 : -1), 1)); g.setIndex(ix);
    const m = new T.ShaderMaterial({ uniforms: { uC: { value: new T.Color() } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, toneMapped: false, vertexShader: 'attribute float al, sd; varying float vA, vS; void main(){ vA = al; vS = sd; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 uC; varying float vA, vS; void main(){ float e = max(0., 1. - vS * vS); gl_FragColor = vec4((uC * e + vec3(1.) * pow(e, 6.) * .7) * vA * e, 1.); }' });
    const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 6; o.visible = false; return { o, pos, al, n, c: m.uniforms.uC.value, g };
  }
  // 불꽃: 속은 하얗고 노랗게, 끝으로 갈수록 붉고 성기게. 공 뒤쪽 면만 그려서 공이 불에 덮이지 않음. 일렁이는 결은 화소마다 계산 (모양은 노히트 글러브의 불꽃과 같은 식)
  const uT = { value: 0 }, flameGeo = () => D3.geo('ry_flame', () => new T.LatheGeometry(new T.SplineCurve([[0, -.9], [.6, -.75], [1.02, -.1], [1, .55], [.72, 1.5], [.36, 2.5], [0, 3.3]].map(q => new T.Vector2(...q))).getPoints(24), 20));
  const flameMat = inner => new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, uniforms: { uT, uI: { value: inner } },
    vertexShader: 'uniform float uT; varying vec3 vN, vV; varying vec2 vU; void main(){ vec3 p = position; float h = clamp((p.y + .9) / 4.2, 0., 1.); p.x += sin(uT * 21. + h * 7.) * .22 * h * h; p.z += cos(uT * 17. + h * 8.) * .22 * h * h; vU = vec2(atan(position.z, position.x), h); vec4 q = modelViewMatrix * vec4(p, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-q.xyz); gl_Position = projectionMatrix * q; }',
    fragmentShader: 'uniform float uT, uI; varying vec3 vN, vV; varying vec2 vU; void main(){ float f = abs(dot(normalize(vN), normalize(vV))), h = vU.y, n = sin(vU.x * 3. + h * 11. - uT * 23.) * .5 + sin(vU.x * 5. - h * 17. + uT * 29.) * .5, a = smoothstep(.04, .8, f + n * .2 * (.35 + h)) * pow(max(0., 1. - h), .8) * smoothstep(0., .12, h); vec3 c = mix(vec3(1.5, .08, .01), vec3(2.1, .72, .06), clamp(a * 1.5 - h * .3, 0., 1.)); c = mix(c, vec3(2.6, 2.1, 1.), uI * smoothstep(.35, .95, a)); gl_FragColor = vec4(c * a * .9, a); }' });
  const R3 = .098 * U, flO = flameMat(0), flI = flameMat(1), DP = V(), D1 = V(), D2 = V(), DX = V(), DY = V(), MX = new T.Matrix4(), VP = new T.Vector4();
  // 불길: 2D 불공 그림에서 공만 지운 것(dev/blaze.py)을 공 바로 앞에 겹쳐 세움 → 불이 공을 핥으며 뒤로 뻗음. 늘 카메라를 보고, 앞뒤로 날 때는 꼬리가 짧아 보이게
  //   그림 크기 243×460, 공이 있던 자리는 가운데 (123, 100) · 반지름 98
  const fireMat = () => new T.MeshBasicMaterial({ map: D3.tex('assets/blaze.webp?v=1'), color: new T.Color(1.6, 1.3, 1.1), transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false });
  function blaze(o, d, eye, t, k = 1) {   // d: 꼬리 쪽 · eye: 카메라 (둘 다 공이 든 묶음의 좌표)
    const f = o.fire, n = DP.copy(eye).sub(o.p).normalize(); DY.copy(d).addScaledVector(n, -d.dot(n)); const L = DY.length(); if (L < .02) DY.copy(UP).addScaledVector(n, -n.y); DY.normalize().negate(); DX.crossVectors(DY, n); f.quaternion.setFromRotationMatrix(MX.makeBasis(DX, DY, n));
    const s = R3 / 98 * 1.26 * k, l = .66 + .6 * Math.min(1, L) + Math.sin(t * 37) * .06; f.scale.set(243 * s * (Math.floor(t * 13) % 2 ? 1 : -1) * (1 + Math.sin(t * 29) * .03), 460 * s * l, 1);
    f.position.copy(DY).multiplyScalar(-130 * s * l).addScaledVector(n, R3 * 1.03);
  }
  // 빛나는 공이 땅에 비추는 빛: 낮게 날수록 작고 진하게
  function pool(o, c, a, t, k = 1) { const m = o.pool, h = Math.max(0, o.p.y / k), w = (1.9 + h * 1.5) * k; m.visible = true; m.position.set(o.p.x, .028 * k, o.p.z); m.scale.set(w, w, 1); m.material.color.set(c); m.material.opacity = a * (1 + Math.sin(t * 23) * .08) / (1 + h * h * .7); }
  // 불티: 지나온 길에 흩어져 식어 가는 작은 불씨
  const EM = 26, emMat = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, uniforms: { uP: { value: 1 } }, vertexShader: 'attribute float al; uniform float uP; varying float vA; void main(){ vA = al; vec4 q = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * q; gl_PointSize = uP * (.35 + .65 * al) * projectionMatrix[1][1] / max(.1, -q.z); }', fragmentShader: 'varying float vA; void main(){ float e = max(0., 1. - length(gl_PointCoord - .5) * 2.); gl_FragColor = vec4(mix(vec3(1.6, .22, .02), vec3(2.6, 1.7, .5), vA) * e * e * vA * 1.6, 1.); }' });
  function embers() { const g = new T.BufferGeometry(), pos = new Float32Array(EM * 3), al = new Float32Array(EM); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('al', new T.BufferAttribute(al, 1)); const o = new T.Points(g, emMat()), q = { o, pos, al, g }; o.frustumCulled = false; o.renderOrder = 9; o.visible = false; o.onBeforeRender = R => { o.material.uniforms.uP.value = R.getCurrentViewport(VP).w * R3 * .3 * o.matrixWorld.getMaxScaleOnAxis(); }; return q; }
  function glint(q, path, u, F) {   // u: 지금 진행 · F: 나는 시간(초)
    q.o.visible = u > .03; if (!q.o.visible) return; const sn = i => { const x = Math.sin(i * 91.7 + 3.1) * 43758.5; return x - Math.floor(x); };
    for (let i = 0; i < EM; i++) { const life = .22 + sn(i) * .3, age = ((u * F + sn(i + 40) * 9) % life), v = u - age / F, k = age / life; if (v <= 0) { q.al[i] = 0; continue; } path(v, D1); const a = sn(i + 80) * 2 * PI, r = R3 * (.4 + 2.1 * k) * (.35 + sn(i + 120)); q.pos.set([D1.x + Math.cos(a) * r, D1.y + Math.sin(a) * r + R3 * 1.6 * k * k, D1.z + Math.sin(a * 2.3) * r * .6], i * 3); q.al[i] = (1 - k) * (1 - k * .4); }
    q.g.attributes.position.needsUpdate = q.g.attributes.al.needsUpdate = true;
  }
  // 꼬리를 공이 지나온 길에 맞춤: path(진행 0~1, 담을 곳) · u 지금 · st 점 사이 · eye 보는 자리
  function trail(q, path, u, st, eye) {
    q.o.visible = u > .01; if (u <= .01) return;
    for (let j = 0; j < q.n; j++) {
      const v = u - j * st, h = 1 - j / (q.n - 1); path(Math.max(0, v), D1); path(Math.max(0, v - .012), D2); D2.sub(D1); if (D2.lengthSq() < 1e-9) D2.set(0, 0, 1); D2.cross(DP.copy(eye).sub(D1)).normalize().multiplyScalar(R3 * (.25 + .8 * h));
      q.pos.set([D1.x + D2.x, D1.y + D2.y, D1.z + D2.z, D1.x - D2.x, D1.y - D2.y, D1.z - D2.z], j * 6); q.al[j * 2] = q.al[j * 2 + 1] = v < 0 ? 0 : h * h * .85;
    }
    q.g.attributes.position.needsUpdate = q.g.attributes.al.needsUpdate = true;
  }
  // 공 하나: 흰 공 · 황금공 · 불공 + 꼬리 + 불꽃 + 은은한 빛
  function ball() {
    const g = new T.Group(), o = { g, m: {}, tail: strip(18), p: V(), w0: V(), key: null }; for (const k of ['white', 'gold', 'hot']) { const m = D3.ball(k === 'hot' ? 'orange' : k, R3); m.visible = false; g.add(m); o.m[k] = m; }
    o.halo = D3.halo(R3 * 4.6, '#ffffff', .5); g.add(o.halo); o.fl = new T.Group(); for (const [i, s] of [[0, 1.5], [1, 1.14]]) { const f = new T.Mesh(flameGeo(), i ? flI : flO); f.scale.set(R3 * s, R3 * s * (i ? .8 : 1), R3 * s); f.renderOrder = 7 + i; o.fl.add(f); } g.add(o.fl); o.fire = new T.Mesh(D3.geo('plane1', () => new T.PlaneGeometry(1, 1)), fireMat()); o.fire.renderOrder = 8; o.fire.visible = false; g.add(o.fire); o.em = embers();
    o.pool = new T.Mesh(D3.geo('plane1', () => new T.PlaneGeometry(1, 1)), new T.MeshBasicMaterial({ map: o.halo.material.map, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, fog: false })); o.pool.rotation.x = -PI / 2; o.pool.renderOrder = 3; o.pool.visible = false; g.visible = false; return o;
  }
  D3.RLK = { actor, stadium, light, at, CAM, SEAT, YAW, U, camZ, REL, ARM, ball, strip, trail, blaze, uT, R3 };
  if (!window.RL) return;

  // ==================== 경기 화면 ====================
  const RL = window.RL, Q = D3.Q, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  let W = null, cam = null, fx = 0, cheer = 0, lastSk = 0;
  const cast = {}, a1 = V(), a2 = V(), a3 = V(), pt = V(), my = { hand: null, glove: null, screen: null };
  const who = k => cast[k] || (cast[k] = (() => { const c = actor(k, Q < 1 || (Q < 2 && k !== 'bukang') ? 1 : 0); c.scale.setScalar(U); c.yw = null; c.ball(''); if (k === 'raccoon') c.gl.visible = false; return c; })());

  // 던질 사람 발밑 고리 + 빛기둥
  function mark() {
    const g = new T.Group(), M = o => new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, side: T.DoubleSide, ...o });
    g.rg = new T.Mesh(D3.geo('ry_ring', () => new T.RingGeometry(.8, 1, 56).rotateX(-PI / 2)), M({ polygonOffset: true, polygonOffsetFactor: -4 })); g.rg.position.y = .02;
    g.pl = new T.Mesh(D3.geo('ry_pil', () => new T.CylinderGeometry(1, .82, 1, 40, 1, true).translate(0, .5, 0)), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, uniforms: { uC: { value: new T.Color() }, uA: { value: 1 } }, vertexShader: 'varying vec3 vN, vV; varying float vY; void main(){ vY = position.y; vec4 q = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-q.xyz); gl_Position = projectionMatrix * q; }', fragmentShader: 'uniform vec3 uC; uniform float uA; varying vec3 vN, vV; varying float vY; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uC * pow(f, 1.6) * pow(max(0., 1. - vY), 1.7) * uA * (gl_FrontFacing ? .28 : 2.7), 1.); }' }));      // 친구 앞쪽 면은 옅게(얼굴이 뿌옇지 않게), 뒤쪽 면은 진하게
    g.pl.renderOrder = 5; g.add(g.rg, g.pl); g.visible = false; g.k = 0; return g;
  }
  function world() {
    if (W) return W; W = new T.Group(); W.st = stadium(); W.add(W.st); W.men = new T.Group(); W.add(W.men); for (const k of ['bukang', 'dog', 'cat', 'rabbit', 'otter', 'raccoon']) { const c = who(k); if (!c.parent) W.men.add(c); if (k === 'raccoon') c.visible = false; }
    W.b = [ball(), ball()]; for (const b of W.b) W.add(b.g, b.tail.o, b.em.o, b.pool); W.mk = [mark(), mark()]; W.add(...W.mk);
    W.st.screen.material = W.st.screen.material.clone(); W.st.screen.material.map = null; W.st.screen.material.color.set('#04070f');      // 숫자는 game.js 가 이 자리에 겹쳐 그림(흐림 효과 없이 또렷하게)
    return W;
  }
  // 카메라: 2D 화면과 같은 자리 · 같은 원근(내 캐릭터 등 뒤). 공 쪽으로 아주 조금 고개를 돌림
  function look(dt) {
    const L = D3.L, s = L.s, k = D3.calm ? 0 : 1; if (D3.cam !== cam) { D3.cam = cam; cam.fxPlane(6); } fx = D3.damp(fx, tx, 3.2, dt);
    cam.look3(k * (D3.ex * .0022 + fx * .05), CAM.E * U + k * D3.ey * .0012, camZ, CAM.F * s, (180 - L.x0) * s, (CAM.H - L.y0) * s, k * -fx * .016, 0, 0); light();
  }
  let tx = 0;

  // 한 사람: game.js 의 동작 이름 → 3D 자세
  function man(id, c, dt) {
    const g = RL.G, now = RL.now(), a = RL.settle(id), e = now - a.t0, s = RL.spot(id), me = id === g.me, b = RL.BL.find(x => x && x.st === 'hold' && x.from === id), y0 = me ? PI : -s.x * .5; let sq = 0, to = null, run = null;
    c.position.copy(at(s.x, s.z)); c.visible = true;
    if (a.sw) { const w = a.sw, k = (now - w.t0) / w.T, n = SPOT(w, RL.SEAT[RL.seatNo(id)], Math.min(1, k + .08)); run = Math.atan2((n.x - s.x), -(n.z - s.z)); c.act('run', 0, { v: 17 }); }
    else if (a.p === 'throw') c.act('throw', .5 + Math.min(1, e / 340) * .5);
    else if (a.p === 'hold') { const left = b ? b.T - (now - b.t0) : 1e4; if (b && RL.isBot(id) && left < 210) c.act('throw', .35 * (1 - Math.max(0, left) / 210)); else if (me && RL.aim()) c.act('throw', .3); else c.act('hold'); }
    else if (a.p === 'reach' || a.p === 'got') { c.act('reach'); if (a.p === 'got') sq = Math.sin(Math.min(1, e / 170) * PI); }
    else if (a.p === 'cheer' || a.p === 'sad') c.act(a.p); else c.act('ready');
    // 몸 돌리기: 들고 있으면 던질 사람 쪽, 아니면 공 쪽을 봄
    if (b) { const q = RL.spot(me && RL.aim() || b.to); to = Math.atan2(q.x - s.x, -(q.z - s.z)); } else if (W.eye) to = Math.atan2(W.eye.x / U - s.x, (W.eye.z - camZ) / U + s.z);
    let y = y0; if (run != null) y = run; else if (to != null && a.p !== 'cheer' && a.p !== 'sad') y += cl(wrap(to - y0) * (b ? .75 : .5), -.62, .62); if (c.yw == null || Math.abs(wrap(y - c.yw)) > 3) c.yw = y; c.yw += wrap(y - c.yw) * (1 - Math.exp(-(run != null ? 26 : 10) * dt)); c.rotation.y = c.yw;
    c.look = me || run != null || to == null ? [0, 0] : [0, cl(wrap(to - c.yw) * .5, -.4, .4)]; c.scale.set(U * (1 + sq * .05), U * (1 - sq * .08), U * (1 + sq * .05)); c.tick(dt);
  }
  const SPOT = (w, s, k) => { const e = k * k * (3 - 2 * k), b = Math.sin(PI * k); return { x: w.x + (s.x - w.x) * e + b * w.bx, z: w.z + (s.z - w.z) * e + b * w.bz }; };
  const kindOf = id => RL.G.P[id].kind, handAt = (id, o) => who(kindOf(id)).bl.getWorldPosition(o), gloveAt = (id, o) => who(kindOf(id)).gl.getWorldPosition(o);

  function balls(dt, t) {
    const now = RL.now(), L = [0, 1]; W.eye = null; let n = 0;
    for (const i of L) {
      const o = W.b[i], b = RL.BL[i], on = !!b && b.st !== 'none'; o.g.visible = on; o.tail.o.visible = o.em.o.visible = o.pool.visible = false; if (!on) { o.key = null; continue; }
      const a = RL.A[b.from]; let vel = null; n++;
      if (b.st === 'hold') { handAt(b.from, o.p); const k = (now - a.t0) / 95; if (a.p === 'got') gloveAt(b.from, o.p); else if (a.p === 'hold' && a.was === 'got' && k < 1) { gloveAt(b.from, a1); o.p.lerpVectors(a1, o.p, es(cl(k))); o.p.y += Math.sin(PI * k) * .06 * U; } o.key = null; }
      else if (b.st === 'fly') {
        if (o.key !== b) { o.key = b; if (!o.has) handAt(b.from, o.p); o.w0.copy(o.p); handAt(b.from, a1); if (o.w0.distanceTo(a1) > .9) o.w0.copy(a1); }      // 손을 떠난 자리에서 출발
        const u = cl((now - b.t0) / b.F), path = (k, out) => { out.lerpVectors(o.w0, a2, k); out.y += b.arc * U * Math.sin(PI * k); return out; }; gloveAt(b.to, a2); path(u, o.p); o.tail.c.set(RL.ballCol(b)).multiplyScalar(b.k || RL.fever() || RL.tier() > 1 ? 1.5 : .8); vel = a3.copy(o.p); path(Math.max(0, u - .02), pt); vel.sub(pt); trail(o.tail, path, u, 13 / b.F, cam.position); if (b.k === 'hot' || RL.fever()) glint(o.em, path, u, b.F / 1000);
      } else { const w = RL.ballAt(b); if (w) o.p.copy(at(w.x, w.z, w.y)); o.key = b; }
      o.has = true; const hot = b.k === 'hot' || RL.fever(), k = b.k === 'gold' ? 'gold' : hot ? 'hot' : 'white'; for (const m in o.m) o.m[m].visible = m === k; const M = o.m[k]; o.g.position.copy(o.p);
      if (b.st === 'fly') { M.rotation.x -= dt * 17; M.rotation.z += dt * 5; } else if (b.st === 'drop') M.rotation.x += dt * 6;
      o.fl.visible = hot && b.st !== 'drop'; if (o.fl.visible) { const d = vel && vel.lengthSq() > 1e-7 ? vel.normalize().negate() : UP; o.fl.quaternion.setFromUnitVectors(UP, d); o.fl.scale.setScalar(b.st === 'hold' ? .8 : 1.05 + Math.sin(t * 31) * .05); blaze(o, d, cam.position, t, b.st === 'hold' ? .66 : 1); } o.fire.visible = o.fl.visible;
      o.halo.visible = k !== 'white' || RL.tier() > 1; o.halo.material.color.set(RL.ballCol(b)); o.halo.material.opacity = (hot ? .72 : .5) + Math.sin(t * 11) * .12; if (k !== 'white') pool(o, hot ? '#ff6a12' : '#ffc53a', hot ? .85 : .6, t, U); if (b.st !== 'drop' && !W.eye) W.eye = o.p;
    }
    for (const i of L) if (!W.b[i].g.visible) W.b[i].has = false;
    tx = W.eye ? cl(W.eye.x / U, -1.6, 1.6) : 0;
  }
  function marks(dt, t) {
    const g = RL.G, ids = [RL.hint() && RL.aim() !== RL.hint() ? RL.hint() : '', RL.aim()]; W.mk.forEach((m, i) => {
      const id = ids[i]; m.k = D3.damp(m.k, id ? 1 : 0, id ? 16 : 22, dt); m.visible = m.k > .03; if (id && g.P[id]) { const s = RL.spot(id); m.position.copy(at(s.x, s.z)); m.rg.material.color.set(RL.colOf(id)); m.pl.material.uniforms.uC.value.set(RL.colOf(id)); }
      if (!m.visible) return; const p = 1 + Math.sin(t * 9) * .05; m.rg.scale.set(.62 * U * p, 1, .62 * U * p); m.rg.material.opacity = m.k * (i ? 1 : .8); m.pl.scale.set(.56 * U, (i ? 2.1 : 1.6) * U * m.k, .56 * U); m.pl.material.uniforms.uA.value = m.k * (i ? 1.25 : .85);
    });
  }
  function raccoon(dt) {
    const R = RL.RC, c = who('raccoon'); c.visible = !!R; if (!R) { c.yw = null; return; } const q = RL.racAt(), now = RL.now(), hit = now - R.hit < 160, lt = now - (R.lt || 0) < 700; c.position.copy(at(q.x, q.z, Math.min(0, q.y)));
    if (R.out) { c.act('run', 0, { v: 18 }); c.yw = q.x < 0 ? -1.35 : 1.35; } else { c.act(hit ? 'hit' : lt ? 'cheer' : (now - R.t0) % 1500 < 800 ? 'wave' : 'cheer'); c.yw = -q.x * .32 + Math.sin(now / 210) * .12; } c.rotation.y = c.yw; const k = hit ? Math.sin((now - R.hit) / 160 * PI) : 0; c.scale.set(U * .97 * (1 + k * .1), U * .97 * (1 - k * .16), U * .97 * (1 + k * .1)); if (hit) c.position.x += Math.sin(now / 13) * .05; c.tick(dt);
  }
  // 겹쳐 놓는 것(이름표 · 고리 · 너구리 단추)의 자리는 이 카메라가 본 자리로
  RL.at = (x, y, z) => D3.toStage(at(x, z, y)); RL.glove = () => my.glove; RL.hand = () => my.hand; RL.screen = () => my.screen;

  // ==================== 첫 화면: 다섯 친구가 둥글게 서서 공을 이어 던짐 ====================
  //   자리 [캐릭터, x, z, 키(m), 몸 방향] · 던지는 차례는 별 모양(건너편으로 휙휙). 경기에 쓰는 캐릭터를 그대로 데려와 씀
  //   TW: 태블릿 가로처럼 넓은 화면에서는 친구들이 제목 양옆으로 크게 나와 섬(좁은 화면과 넓은 화면 사이는 폭에 맞춰 이어짐)
  //   TF: 화질 0 의 넓은 화면(카메라가 멀어 원근이 거의 없음 → 앞뒤로 겹치지 않게 옆으로 나란히)
  const TS = [['bukang', 0, .6, 1.62, .06], ['dog', -1.62, .3, 1.42, .34], ['rabbit', -1.13, -1.3, 1.5, .14], ['cat', 1.13, -1.3, 1.5, -.14], ['otter', 1.62, .3, 1.42, -.34]], TW = [[0, -.7, 2.2, .06], [-3.05, 2.9, 1.5, .52], [-2.85, -.2, 1.62, .32], [2.85, -.2, 1.62, -.32], [3.05, 2.9, 1.5, -.52]], TF = [[0, .5, 1.86, .06], [-3.35, 1, 1.46, .45], [-1.82, -.4, 1.56, .25], [1.82, -.4, 1.56, -.25], [3.35, 1, 1.46, -.45]], HOLD = .5, FLY = .78;
  function intro(P, g) {
    g.bk.visible = false; g.bk.tick = () => {}; const M = new T.Group(), b = ball(), eye = V(), h0 = V(), h1 = V(), men = TS.map(([k, x, z, s, y]) => { const c = who(k); c.visible = true; c.scale.setScalar(s); c.position.set(x, 0, z); c.rotation.y = c.yw = y; c.ball(''); c.act('ready'); M.add(c); return c; });
    M.scale.setScalar(75); M.position.y = -98; M.add(b.g, b.tail.o, b.em.o, b.pool); P.add(M); let i = 0, q = 0, n = 0, fly = 0; b.g.visible = true;
    const loc = (o, v) => M.worldToLocal(o.getWorldPosition(v)), path = (k, out) => { out.lerpVectors(h0, h1, k); out.y += (.95 + h0.distanceTo(h1) * .1) * (1 - .52 * wk) * Math.sin(PI * k); return out; };
    let wk = 0, was = 0; const pos = TS.map(s => s.slice()), spread = () => { const w = D3.L.w / D3.L.s; if (w === was) return; was = w; const k = wk = cl((w - 400) / 300), f = cl(w / 1025, .8, 1.25); TS.forEach((s, i) => { const v = (Q < 1 ? TF : TW)[i]; for (let j = 1; j < 5; j++) pos[i][j] = s[j] + (v[j - 1] * (j === 1 ? f : 1) - s[j]) * k; const c = men[i]; c.position.set(pos[i][1], 0, pos[i][2]); c.rotation.y = c.yw = pos[i][4]; }); };
    M.tickT = (dt, t) => {
      spread();
      if (D3.post && D3.post.dof) D3.post.dof.max = .32; uT.value += dt; q += dt; const j = (i + 2) % 5; M.updateWorldMatrix(true, true); let u = 0;
      if (!fly && q > HOLD) { fly = 1; q = 0; loc(men[i].bl, h0); } if (fly && q > FLY) { fly = 0; q = 0; i = j; n++; }
      const a = i, z = fly ? (a + 2) % 5 : -1; u = fly ? q / FLY : 0; if (fly) { loc(men[z].gl, h1); path(u, b.p); } else if (q < .1 && n) b.p.lerpVectors(loc(men[a].gl, D1), loc(men[a].bl, D2), q / .1); else loc(men[a].bl, b.p);
      const hot = n % 10 > 6, gold = !hot && n % 10 > 2 && n % 10 < 5; for (const k in b.m) b.m[k].visible = k === (hot ? 'hot' : gold ? 'gold' : 'white'); b.g.position.copy(b.p); b.tail.o.visible = b.em.o.visible = b.pool.visible = false; if (hot || gold) pool(b, hot ? '#ff6a12' : '#ffc53a', hot ? .85 : .6, t); if (fly) { b.m[hot ? 'hot' : gold ? 'gold' : 'white'].rotation.x -= dt * 17; b.tail.c.set(hot ? '#ff7a1f' : gold ? '#ffcf3f' : '#7fdcff').multiplyScalar(1.4); trail(b.tail, path, u, .02, M.worldToLocal(eye.copy(D3.cam.position))); if (hot) glint(b.em, path, u, FLY); }
      b.halo.visible = true; b.halo.material.color.set(hot ? '#ff7a1f' : gold ? '#ffcf3f' : '#8fdcff'); b.halo.material.opacity = .45; b.fl.visible = hot; if (hot) { const d = V().copy(b.p); if (fly) { path(Math.max(0, u - .03), D1); d.sub(D1).negate().normalize(); } else d.copy(UP); b.fl.quaternion.setFromUnitVectors(UP, d.lengthSq() ? d : UP); blaze(b, d.lengthSq() ? d : UP, M.worldToLocal(eye.copy(D3.cam.position)), t); } b.fire.visible = hot;
      men.forEach((c, k) => { const s = pos[k], to = k === a ? men[(a + 2) % 5].position : b.p, y = s[4] + cl(wrap(Math.atan2(to.x - s[1], to.z - s[2]) - s[4]), -.5, .5) * (k === a ? .7 : .45), past = (a - k + 5) % 5 === 3 && !fly; if (k === a) c.act('throw', fly ? .55 + Math.min(1, u * 2.2) * .45 : cl((q - .16) / (HOLD - .16)) * .55); else if (k === z) c.act('reach'); else if (past) c.act('cheer'); else c.act('ready'); c.yw += wrap(y - c.yw) * (1 - Math.exp(-7 * dt)); c.rotation.y = c.yw; const e = (k + 3) % 5 === a && !fly && q < .16 && n ? Math.sin(q / .16 * PI) : 0; c.scale.set(s[3] * (1 + e * .05), s[3] * (1 - e * .08), s[3] * (1 + e * .05)); c.look = [0, cl(wrap(Math.atan2(b.p.x - s[1], b.p.z - s[2]) - c.yw) * .4, -.35, .35)]; c.tick(dt); });
    };
  }

  D3.pz({
    mood: 'night', noBack: true, hero: 'bukang', title: intro,
    css: `& .ry-bg, & #ryCv { display:none; } & .pz-title { border-radius:0; box-shadow:none; overflow:visible; } & #pzStage:has(.pz-ov.on) { box-shadow:none; }`,
    prep: () => [D3.prepBig(world)],
    build(G) { cam = cam || D3.hcam(.1, 600); D3.cam = cam; cam.fxPlane(6); G.add(world()); for (const k in cast) { W.men.add(cast[k]); cast[k].yw = null; } W.b.forEach(b => { b.has = false; b.key = null; }); fx = tx = 0; look(1); },
    close() { D3.cam = D3.pcam; D3.fx.to(D3.root); D3.stageLight(); if (D3.post) D3.post.dof = null; my.hand = my.glove = null; },
    busy: () => !!(RL.G && !RL.G.over && !RL.frozen()),
    frame(dt, t) {
      const g = RL.G; if (!g || !W) return; if (RL.frozen()) dt = 0; if (PZ.titleOn) return; if (who('bukang').parent !== W.men) for (const k in cast) W.men.add(cast[k]); look(dt); uT.value += dt; const w = W.st;
      if (g.sk > lastSk) { if (g.sk % 10 === 0) { cheer = 1; D3.punch(.8); } else D3.punch(.3); } lastSk = g.sk; cheer = Math.max(RL.fever() ? .9 : 0, cheer - dt * .5); if (cheer > .02) w.cheer(cheer); w.tick(dt);
      for (const id of g.ring) man(id, who(kindOf(id)), dt || 1e-4); balls(dt, t); marks(dt, t); raccoon(dt || 1e-4);
      my.hand = D3.toStage(handAt(g.me, a1)); my.glove = D3.toStage(gloveAt(g.me, a1)); const sc = w.screen, p0 = D3.toStage(sc.localToWorld(a1.set(-.5, 0, 0))), p1 = D3.toStage(sc.localToWorld(a1.set(.5, 0, 0))); my.screen = { x: (p0.x + p1.x) / 2 - 180, y: (p0.y + p1.y) / 2 - 149.5, k: Math.hypot(p1.x - p0.x, p1.y - p0.y) / 152 };
    }
  });
})();
