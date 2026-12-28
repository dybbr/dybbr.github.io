// [D53-01] 3D 야구 물건 (games/d3x/props.js) — 헬멧 · 모자 · 확성기 · 메달 · 트로피 · 작은 글러브 · 폭탄 · 시계 · 하트 · 자석 · 불꽃 · 동전 …
//   D3.item('helmet', { c }) → 반지름 1 안에 들어가는 묶음, 앞이 +z. 한 물건 = 그리기 1~3번 (점마다 색)
(function () {
  'use strict';
  const D3 = window.D3, T = D3.T, G = D3.geo, M = D3.mtx, PI = Math.PI;
  // 잔결: 그림 없이 물건 자리로 계산한 가죽 주름 · 천 결을 살짝 돋움 (멀어서 안 보일 만하면 저절로 사라짐). k = 물건 크기 배율
  D3.grain = (m, kind = 'leather', k = 1) => {
    if (!m || m.userData.grain || !D3.Q || !m.isMeshStandardMaterial) return m; m.userData.grain = kind; const old = m.onBeforeCompile, key = m.customProgramCacheKey;
    m.onBeforeCompile = (s, r) => {
      old && old.call(m, s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGp=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vGp; float gH(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float gN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(gH(i), gH(i + vec3(1,0,0)), f.x), mix(gH(i + vec3(0,1,0)), gH(i + vec3(1,1,0)), f.x), f.y), mix(mix(gH(i + vec3(0,0,1)), gH(i + vec3(1,0,1)), f.x), mix(gH(i + vec3(0,1,1)), gH(i + vec3(1,1,1)), f.x), f.y), f.z); }
float gF(vec3 p){ ${kind === 'cloth' ? 'vec3 a = abs(fract(p) - .5); return (a.x + a.y + a.z) * .9 + gN(p * .23) * .5;' : 'float a = abs(gN(p) - .5) * 2.; return smoothstep(0., .34, a) + gN(p * 2.7) * .35 + gN(p * .16) * .9;'} }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 gp = vGp * ${(((kind === 'cloth' ? 34 : 46) * k)).toFixed(4)}, gx = dFdx(gp), gy = dFdy(gp); float gw = 1. - smoothstep(.35, 1.1, max(length(gx), length(gy))); if (gw > .02) { float h0 = gF(gp); vec2 dh = vec2(gF(gp + gx) - h0, gF(gp + gy) - h0) * ${kind === 'cloth' ? '.30' : '.2'} * gw; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1) * faceDirection, px = max(length(gx), length(gy)); vec3 gd = sign(dt) * (dh.x * r1 + dh.y * r2) * (length(sx) / max(px, 1e-5)); vec3 nX = abs(dt) * normal - gd; float nL = dot(nX, nX); if (nL > 1e-24 && nL < 1e24) normal = nX / sqrt(nL); } }`); };   // 길이 0 이면 원래 방향 그대로 (NaN → 까만 네모 막기)
    m.customProgramCacheKey = () => (key ? key.call(m) : '') + 'gr' + kind + k.toFixed(3); m.needsUpdate = true; return m;
  };
  const sph = (a = 20, b = 14) => G(`p_s${a}_${b}`, () => new T.SphereGeometry(1, a, b)), cyl = (t, b, n = 24) => G(`p_c${t}_${b}_${n}`, () => new T.CylinderGeometry(t, b, 1, n)), tor = (r, n = 40, a = PI * 2) => G(`p_t${r}_${n}_${a}`, () => new T.TorusGeometry(1, r, 12, n, a)), lat = (k, p, n = 36) => G('p_l' + k, () => new T.LatheGeometry(p.map(q => new T.Vector2(q[0], q[1])), n));
  const GL = () => D3.mat('ch_gloss', { vertexColors: true, roughness: .36, clearcoat: .55, clearcoatRoughness: .25 }, true), CL = () => D3.grain(D3.mat('ch_cloth', { vertexColors: true, roughness: .78 }), 'cloth'), MTL = () => D3.mat('p_metal', { vertexColors: true, metalness: .8, roughness: .25, envMapIntensity: 1.5 });
  const mesh = (k, list, m) => { const o = new T.Mesh(G('pm_' + k, () => D3.merge(list())), m); o.castShadow = o.receiveShadow = true; return o; }, grp = (...a) => { const g = new T.Group(); g.add(...a); return g; };
  const part = (k, l, metal) => { const o = new T.Mesh(D3.partGeo('i_' + k, l), D3.charMat(metal)); o.castShadow = o.receiveShadow = true; return o; };
  // 불꽃: 안쪽은 노랗고 테두리 · 끝은 붉게, 저절로 일렁임 (빛이 번지는 밝기)
  const FL = { value: 0 }, flameM = () => D3.geo('p_flm', () => new T.ShaderMaterial({ uniforms: { uT: FL }, vertexShader: 'uniform float uT; varying vec3 vN, vV; varying float vY; void main(){ vec3 p = position; float k = smoothstep(-.7, 1., p.y); p.x += (sin(uT * 9. + p.y * 5.) * .1 + sin(uT * 15. + p.y * 9.) * .04) * k; p.z += cos(uT * 8. + p.y * 6.) * .06 * k; p.y += sin(uT * 12. + p.x * 7.) * .07 * k; vY = position.y; vec4 q = modelViewMatrix * vec4(p, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-q.xyz); gl_Position = projectionMatrix * q; }',
    fragmentShader: 'varying vec3 vN, vV; varying float vY; void main(){ float f = pow(clamp(dot(normalize(vN), normalize(vV)), 0., 1.), 1.5), h = clamp((vY + .9) / 1.9, 0., 1.), a = clamp(f * 1.35 - h * .55, 0., 1.); vec3 c = mix(vec3(1.15, .05, .01), vec3(1.5, .24, .015), smoothstep(0., .42, a)); c = mix(c, vec3(1.7, .72, .05), smoothstep(.36, .8, a)); c = mix(c, vec3(1.9, 1.35, .42), smoothstep(.78, 1.05, a)); gl_FragColor = vec4(c, 1.); }' }));
  const flameMesh = s => { const o = new T.Mesh(D3.partGeo('i_fire', [['props', 'fire', ['#ffffff'], [.5, 0, 0]]]), flameM()); o.scale.setScalar(s); o.onBeforeRender = () => { FL.value = D3.t; }; return o; };
  const BUILD = {
    ball: o => D3.ball(o.c || 'white', .86), goldball: () => D3.ball('gold', .9),
    bat: () => { const b = D3.bat(2.3), g = grp(b); b.scale.x = b.scale.z = 3.5; b.position.set(.72, -.86, 0); b.rotation.z = .72; return g; },
    plate: o => { const g = grp(D3.plate(1.7, o.c)); g.children[0].rotation.x = PI / 2 - .12; return g; }, base: () => { const b = D3.base(1.5); b.rotation.x = PI / 2 - .5; b.rotation.y = .5; return grp(b); },
    star: o => D3.star(.95, o.c || '#ffd23f'),
    // 아래는 dev/sculpt/props.py 로 빚은 모양 + 부캉이와 같은 재질
    helmet: o => { const c = o.c || '#1b2f8f'; return part('hel' + c, [['common', 'helmet', [c, o.s || c], 'gloss', M(0, -2.16, -.05, 2.72)]]); },
    cap: o => { const c = o.c || '#15171d', b = o.b || '#e0202c'; return part('cap' + c + b, [['common', 'cap', [c, c, b], 'cap', M(0, -2.42, -.2, 2.72)]]); },
    megaphone: () => { const m = part('meg', [['props', 'megaphone', ['#fff6e2', '#e8202e'], [.3, .8, 0]]]); m.rotation.set(.35, 0, -.85); return grp(m); },
    medal: o => grp(part('med' + (o.c || ''), [['props', 'medal', [o.c || '#d99a12', '#ffd75a'], [.3, .2, 0]]], .88), part('medr', [['props', 'ribbon', ['#e8202e', '#fff4e0'], 'cloth']])),
    trophy: () => { const g = grp(part('tro', [['props', 'trophy', ['#ffc83a'], [.2, .4, 0]]], .92), part('trob', [['props', 'trophyB', ['#1d2028', '#e8b83a'], [.24, .8, 0]]])), s = D3.star(.2, '#fff0b0'); s.position.set(0, .4, .5); g.add(s); return g; },
    // 작은 글러브 (가벼움): 손가락 넷 + 엄지 + 그물 + 손바닥
    mitt: o => D3.hasGlove && D3.hasGlove() ? grp(D3.glove(1.9)) : mesh('mit' + (o.c || ''), () => { const c = o.c || '#a8562a', d = o.d || '#7a3a18', L = [[sph(), M(0, -.24, 0, .66, .6, .34), c], [sph(), M(.02, -.2, .16, .4, .36, .22), d]]; [[-.5, .2, .42, .24], [-.22, .4, .5, .1], [.08, .44, .52, -.04], [.36, .32, .46, -.18]].forEach(([x, y, l, r]) => L.push([G('p_fg' + l, () => new T.CapsuleGeometry(.145, l, 6, 12)), M(x, y, 0, 1, 1, 1.15, .22, 0, r), c])); L.push([G('p_thb', () => new T.CapsuleGeometry(.17, .42, 6, 12)), M(.7, -.1, .06, 1, 1, 1, .2, 0, -.6), c]); for (let i = 0; i < 3; i++) L.push([cyl(.03, .03, 8), M(.58, .22 + i * .1, .06, 1, .34, 1, 0, 0, 1.2), '#f0d8a8']); L.push([cyl(.36, .3, 20), M(0, -.78, 0, 1.2, .26, .8), d]); return L; }, CL()),
    bomb: () => { const g = grp(part('bmb', [['props', 'bomb', ['#1c2030', '#8b95a8', '#d8b070'], [.24, .9, 0]]])), f = flameMesh(.26); f.position.set(.84, 1.12, 0); g.add(f, D3.halo(.42, '#ff9a1f', .55)); g.children[2].position.copy(f.position); g.fire = f; return g; },
    fire: () => grp(flameMesh(1)),
    heart: o => part('hrt' + (o.c || ''), [['props', 'heart', [o.c || '#ff2f55'], [.22, 1, 0]]]), bolt: () => part('blt', [['props', 'bolt', ['#ffc21a'], [.24, .9, 0]]]),
    coin: () => part('coi', [['props', 'coin', ['#e0a01a', '#ffdc62'], [.24, .3, 0]]], .9),
    clock: () => { const g = grp(part('clk', [['props', 'clock', ['#e8202e', '#d5dce8', '#ffffff'], [.24, .9, 0]]])), f = D3.panel(1.17, 1.17, (c, w, h) => { c.fillStyle = '#fffdf6'; c.beginPath(); c.arc(.585, .585, .585, 0, 7); c.fill(); c.strokeStyle = '#23262f'; c.lineCap = 'round'; for (let i = 0; i < 60; i++) { const a = i * PI / 30, b = i % 5 ? .53 : .46; c.lineWidth = i % 5 ? .012 : .045; c.beginPath(); c.moveTo(.585 + Math.cos(a) * b, .585 + Math.sin(a) * b); c.lineTo(.585 + Math.cos(a) * .545, .585 + Math.sin(a) * .545); c.stroke(); } c.lineWidth = .075; c.beginPath(); c.moveTo(.585, .585); c.lineTo(.585, .24); c.moveTo(.585, .585); c.lineTo(.84, .7); c.stroke(); c.fillStyle = '#e8202e'; c.beginPath(); c.arc(.585, .585, .06, 0, 7); c.fill(); }, { k: 200, lit: true }); f.position.set(0, -.1, .135); g.add(f); return g; },
    magnet: () => part('mag', [['props', 'magnet', ['#e8202e', '#e8edf5'], [.26, .8, 0]]]),
    // 철망 바구니에 가득한 공
    basket: () => { const g = mesh('bsk', () => { const L = [], R = y => .58 + (y + .72) * .22; for (let i = 0; i < 6; i++) { const y = -.72 + i * .25, r = R(y); L.push([tor(i === 5 ? .075 : i ? .022 : .04, 48), M(0, y, 0, r, r, 1, PI / 2), '#c9d3e0']); } for (let i = 0; i < 22; i++) { const a = i / 22 * PI * 2; L.push([cyl(.016, .016, 6), M(Math.cos(a) * .717, -.1, Math.sin(a) * .717, 1, 1.29, 1, Math.sin(a) * .216, 0, -Math.cos(a) * .216), '#c9d3e0']); } for (const s of [1, -1]) L.push([tor(.16, 20, PI), M(s * .87, .5, 0, .17, .17, 1, 0, PI / 2, 0), '#e8202e']); return L; }, MTL()), o = grp(g); [[-.3, .5, .15], [.3, .52, .12], [0, .66, -.18], [.02, .5, .42], [-.3, .4, -.32], [.34, .4, -.3], [-.34, 0, .28], [.3, -.02, .32], [0, .04, -.4], [0, -.45, .24], [-.28, -.45, -.16], [.3, -.45, -.14]].forEach((p, i) => { const b = D3.ball('white', .275); b.position.set(...p); b.rotation.set(i, i * 2, 0); o.add(b); }); return o; },
    cone: () => part('cne', [['props', 'cone', ['#ff6a10', '#f7f9ff'], [.38, .35, 0]]]),
    cooler: () => part('clr', [['props', 'cooler', ['#ff5f0a', '#fbfaf4', '#e8202e'], [.36, .5, 0]]]),
    hurdle: () => part('hdl', [['props', 'hurdle', ['#ffc21f', '#fbfaf4', '#e8202e', '#23262f'], [.3, .7, 0]]]),
    batrack: () => { const g = grp(part('rck', [['props', 'batrack', ['#a5642e'], [.5, .3, 0]]])); for (let i = 0; i < 4; i++) { const b = D3.bat(1.7); b.position.set(-.57 + i * .38, 1.02, .06); b.rotation.x = PI; g.add(b); } return g; },
    bag: () => part('bag', [['props', 'bag', ['#1f3f9c', '#e8202e', '#12193a'], 'cloth']])
  };
  D3.item = (k, o = {}) => { const g = new T.Group(), b = (BUILD[k] || BUILD.ball)(o); g.add(b); g.kind = k; g.body = b; return g; };
  D3.ITEMS = Object.keys(BUILD);
  // 전체 화면 게임(캔버스): 3D 캔버스를 뒤에 깔고, stage(누르는 판) 좌표에 맞춤. s() = 무대 1칸이 몇 css px 인지
  D3.page = o => { D3.stageEl = o.stage; D3.host = () => { const r = o.stage.getBoundingClientRect(), p = (o.el || document.body), q = o.el ? p.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight }; return { el: p, w: q.width, h: q.height, s: o.s(), ox: r.left - q.left + (o.dx || 0), oy: r.top - q.top + (o.dy || 0) }; }; };
  // 같은 모양 여러 개를 한 번에 그리기: b.begin() → b.put(x,y,z,r,[도는 각 x,y,z]) → b.end(). 색은 b.put(..., 색)
  D3.many = (geo, mat, max = 160, sh = true, tint) => {
    const o = new T.InstancedMesh(geo, mat, max), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s = new T.Vector3(), v = new T.Vector3(), c = new T.Color(); o.count = 0; o.frustumCulled = false; o.castShadow = o.receiveShadow = !!sh; if (tint) for (let i = 0; i < max; i++) o.setColorAt(i, c.set('#ffffff')); let n = 0;
    o.begin = () => { n = 0; }; o.put = (x, y, z, r, rx = 0, ry = 0, rz = 0, col) => { if (n >= max) return; if (r.length) s.set(r[0], r[1], r[2]); else s.setScalar(r); m.compose(v.set(x, -y, z), q.setFromEuler(e.set(rx, ry, rz)), s); o.setMatrixAt(n, m); if (tint) o.setColorAt(n, c.set(col || '#ffffff')); n++; };
    o.putM = M => { if (n < max) o.setMatrixAt(n++, M); };
    o.end = () => { o.count = n; o.instanceMatrix.needsUpdate = true; if (tint) o.instanceColor.needsUpdate = true; }; return o;
  };
  // 바닥을 높은 데서 내려다보는 장면(hcam)에서 물건이 위아래로 늘어나 보이지 않게 세우기
  //   th = 그 자리를 내려다보는 각도, up = 보이고 싶은 각도(0 = 앞에서 본 것처럼, th = 진짜 그대로). s = 크기(수 또는 [x,y,z])
  // 비스듬히 내려다보는 바닥(D3.slope): th = 내려다보는 각도, (ox, oy) = 기준 자리(무대 px). 안쪽 좌표는 x 오른쪽 · y 바닥 위 · z 앞, 단위 px
  //   g.at(sx, sy, y) → 화면 자리 (sx, sy) 에 보이는 바닥(높이 y) 점 { x, z, k }. k 를 크기에 곱하면 화면에서 딱 그 px 크기
  const SM = new T.Matrix4(), SE = new T.Euler();
  D3.slope = (th, ox, oy) => {
    const g = new T.Group(), E = new T.Vector3(), P = new T.Vector3(), N = new T.Vector3(), O = new T.Vector3(), B0 = new T.Vector3(); g.set = (a, x, y) => { th = a; g.rotation.x = a; g.position.copy(B0.set(x, -y, 0)); g.scale.setScalar(1); }; g.set(th, ox, oy);
    g.push = s => { const L = D3.L; E.set(D3.eyeBase.x == null ? L.cx : D3.eyeBase.x, -(D3.eyeBase.y == null ? L.cy : D3.eyeBase.y), D3.EYE); g.position.copy(B0).multiplyScalar(s).addScaledVector(E, 1 - s); g.scale.setScalar(s); };      // 화면에 보이는 자리는 그대로 두고 바닥 전체를 뒤로 밀기 (앞쪽 단추 · 캐릭터가 바닥 · 관중에 안 가리게)
    g.at = (sx, sy, y = 0) => { const L = D3.L, bx = D3.eyeBase.x == null ? L.cx : D3.eyeBase.x, by = D3.eyeBase.y == null ? L.cy : D3.eyeBase.y; E.set(bx, -by, D3.EYE); P.set(sx, -sy, 0).sub(E); N.set(0, Math.cos(th), Math.sin(th)); O.copy(B0).addScaledVector(N, y); const t = (N.dot(O) - N.dot(E)) / N.dot(P); P.multiplyScalar(t).add(E); const k = (D3.EYE - P.z) / D3.EYE, w = P.clone(); P.sub(B0); const c = Math.cos(th), s = Math.sin(th); return { x: P.x, z: -P.y * s + P.z * c, k, w }; };
    // 세우기: 바닥 높이 y, 발이 화면 (sx, sy), 키 h px. up = 보이고 싶은 각도(0 = 앞모습), 숨은 바닥 기울기만큼 눕혀서 화면에선 똑바로
    g.stand = (o, sx, sy, h, yaw = 0, { y = 0, up = .5, rx = 0, rz = 0, sx: wx = 1, sy: wy = 1 } = {}) => { const q = g.at(sx, sy, y), s = h * q.k; o.matrixAutoUpdate = false; o.matrix.makeTranslation(q.x, y, q.z).multiply(SM.makeRotationX(up - th)).multiply(SM.makeRotationFromEuler(SE.set(rx, yaw, rz, 'YXZ'))).multiply(SM.makeScale(s * wx, s * wy, s * wx)); o.matrixWorldNeedsUpdate = true; return q; };
    return g;
  };
  const M1 = new T.Matrix4(), M2 = new T.Matrix4(), E1 = new T.Euler();
  D3.standM = (out, x, y, z, th, up, yaw = 0, s = 1, rx = 0, rz = 0) => { out.makeTranslation(x, y, z).multiply(M1.makeRotationX(-th)).multiply(M1.makeScale(1, Math.cos(th), 1)).multiply(M1.makeRotationX(up)).multiply(M2.makeRotationFromEuler(E1.set(rx, yaw, rz, 'YXZ'))); return out.multiply(s.length ? M1.makeScale(s[0], s[1], s[2]) : M1.makeScale(s, s, s)); };
  D3.stand = (o, ...a) => { o.matrixAutoUpdate = false; D3.standM(o.matrix, ...a); o.matrixWorldNeedsUpdate = true; return o; };
  D3.balls = (name, max) => D3.many(D3.geo('ballLo', () => new T.SphereGeometry(1, 28, 20)), D3.ballMat(name), max);
  // 네모 칸을 이어 붙인 조각 (펜토미노 · 테트로미노). cells=[{x,y}] , u=한 칸 크기. 바닥 z=0, 칸마다 볼록한 윗면
  D3.poly = (cells, u = 40, { d = 9, r = .16, gap = .035, cush = 5, bev = 1.6 } = {}) => {
    const has = new Set(cells.map(c => c.x + ',' + c.y)), H = (x, y) => has.has(x + ',' + y), out = new Map(), add = (a, b) => { const k = a.join(); (out.get(k) || out.set(k, []).get(k)).push(b); };
    for (const { x, y } of cells) { if (!H(x, y - 1)) add([x, y], [x + 1, y]); if (!H(x + 1, y)) add([x + 1, y], [x + 1, y + 1]); if (!H(x, y + 1)) add([x + 1, y + 1], [x, y + 1]); if (!H(x - 1, y)) add([x, y + 1], [x, y]); }   // 바깥 테를 한 방향으로
    const loops = []; while (out.size) { let k = out.keys().next().value, p = k.split(',').map(Number), dir = null; const lp = []; for (;;) { const l = out.get(k); if (!l) break; let i = 0; if (l.length > 1 && dir) { const right = [-dir[1], dir[0]]; i = Math.max(0, l.findIndex(q => q[0] - p[0] === right[0] && q[1] - p[1] === right[1])); } const q = l.splice(i, 1)[0]; if (!l.length) out.delete(k); const nd = [q[0] - p[0], q[1] - p[1]]; if (!dir || nd[0] !== dir[0] || nd[1] !== dir[1]) lp.push(p); dir = nd; p = q; k = q.join(); } if (lp.length > 1) { const a = lp[0], z = lp[lp.length - 1], b = lp[1]; if ((a[0] === z[0] && a[0] === b[0]) || (a[1] === z[1] && a[1] === b[1])) lp.shift(); } loops.push(lp); }
    const path = (lp, S) => { const n = lp.length, V = lp.map((p, i) => { const a = lp[(i + n - 1) % n], b = lp[(i + 1) % n], d1 = [Math.sign(p[0] - a[0]), Math.sign(p[1] - a[1])], d2 = [Math.sign(b[0] - p[0]), Math.sign(b[1] - p[1])], n1 = [-d1[1], d1[0]], n2 = [-d2[1], d2[0]]; return { x: (p[0] + (n1[0] + n2[0]) * gap) * u, y: -(p[1] + (n1[1] + n2[1]) * gap) * u, d1, d2, r: (d1[0] * d2[1] - d1[1] * d2[0] > 0 ? r : r * .35) * u }; });
      V.forEach((v, i) => { const s = [v.x - v.d1[0] * v.r, v.y + v.d1[1] * v.r], e = [v.x + v.d2[0] * v.r, v.y - v.d2[1] * v.r]; i ? S.lineTo(...s) : S.moveTo(...s); S.quadraticCurveTo(v.x, v.y, ...e); }); S.closePath(); return S; };
    const area = lp => { let a = 0; lp.forEach((p, i) => { const q = lp[(i + 1) % lp.length]; a += p[0] * q[1] - q[0] * p[1]; }); return a; }, shapes = loops.filter(l => area(l) > 0).map(l => ({ l, s: path(l, new T.Shape()) }));
    const inside = (p, lp) => { let c = false; for (let i = 0, j = lp.length - 1; i < lp.length; j = i++) { const a = lp[i], b = lp[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }; loops.filter(l => area(l) < 0).forEach(l => { const m = [l[0][0] + .01, l[0][1] + .01], o = shapes.find(q => inside(m, q.l)) || shapes[0]; o && o.s.holes.push(path(l, new T.Path())); });
    const I = [], cu = D3.rbox(u * .86, u * .86, cush * 2, Math.min(u * .14, cush * .98), 3); shapes.forEach(q => I.push([D3.extrude(q.s, d, bev, { cs: 5 }), D3.mtx(0, 0, d / 2), '#fff'])); cells.forEach(c => I.push([cu, D3.mtx((c.x + .5) * u, -(c.y + .5) * u, d - cush * .25), '#fff']));
    const g = D3.merge(I); I.forEach(q => { if (q[0] !== cu) q[0].dispose(); }); const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / u; uv[i * 2 + 1] = p.getY(i) / u; } g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.deleteAttribute('color'); g.top = d + cush * .75; return g;
  };
  // 3D 물건 묶음을 그림 한 장으로 (창 안 설명 그림). bg = 바탕색
  D3.snap = (ob, { w = 640, h = 360, fov = 30, pos = [0, -120, 700], at = [0, 0, 0], bg = '#dfe8f7', r = 300, type = 'image/png' } = {}) => {
    const s = new T.Scene(), c = new T.PerspectiveCamera(fov, w / h, 10, 5000), k = new T.DirectionalLight(0xfff3dc, 2.4), R = D3.R; s.background = !bg ? null : bg.isTexture ? bg : new T.Color(bg); s.environment = D3.scene.environment; s.environmentIntensity = D3.scene.environmentIntensity; k.castShadow = R.shadowMap.enabled; k.position.set(at[0] - 260, at[1] + 420, 600); k.target.position.set(...at); Object.assign(k.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 50, far: 2000 }); k.shadow.mapSize.set(1024, 1024); k.shadow.normalBias = 1; k.shadow.radius = 3;
    s.add(ob, k, k.target, new T.HemisphereLight(0xcfe0ff, 0x6a5a48, 1.0)); c.position.set(...pos); c.lookAt(...at); R.setPixelRatio(1); R.setSize(w, h, false); let u = '';
    try {
      if (bg) { R.render(s, c); u = D3.cv.toDataURL(type, .9); }
      else {   // 뒤가 비치는 사진: 검은 바탕 · 흰 바탕으로 두 번 찍어 투명한 정도를 계산
        const P = ['#000000', '#ffffff'].map(b => { s.background = new T.Color(b); R.render(s, c); return D3.canvas(w, h, g => g.drawImage(D3.cv, 0, 0, w, h)).getContext('2d'); }), A = P[0].getImageData(0, 0, w, h), B = P[1].getImageData(0, 0, w, h).data, d = A.data;
        for (let i = 0; i < d.length; i += 4) { const al = 255 - Math.max(0, B[i + 1] - d[i + 1]); if (al > 0) for (let j = 0; j < 3; j++) d[i + j] = Math.min(255, d[i + j] * 255 / al); d[i + 3] = al; }
        P[0].putImageData(A, 0, 0); u = P[0].canvas.toDataURL('image/png');
      }
    } catch (e) {}
    s.remove(ob); k.shadow.map && k.shadow.map.dispose(); D3.fit(); if (D3.on) D3.step(1e-4); return u;
  };
  // 창(카드 · 결과) 안의 2D 그림도 3D 로 찍은 사진으로: D3.photos([[선택자, () => 물건, 옵션]]) — 한가할 때 한 장씩
  D3.photos = list => { const go = () => { if (!list.length) return; if (!D3.on) { addEventListener('d3on', () => setTimeout(go, 900), { once: true }); return; } const l = list.shift(), [sel, mk, o = {}] = l, g = mk(), u = D3.snap(g, { w: 160, h: 200, bg: null, fov: 20, pos: [0, 60, 330], at: [0, 47, 0], ...o }); if (u) { const st = document.createElement('style'); st.textContent = o.img ? `html.d3 ${sel} { content:url(${u}); }` : `html.d3 ${sel} { background:url(${u}) ${o.css || "center bottom/contain"} no-repeat !important; }`; document.head.append(st); } setTimeout(go, 160); }; setTimeout(go, 900); };
  // 숫자 공 (반지름 1): 'n' 보통 · 'x' 꺼진 공 · 'q' 숨긴 공
  D3.numBall = (v, kind = 'n') => {
    const g = new T.Group(), q = kind === 'q', x = kind === 'x', b = D3.ball(q ? 'blue' : x ? 'black' : v >= 7 ? 'gold' : 'white', 1); b.rotation.set(.18, .72, 1.25); g.add(b); g.b = b;
    g.l = D3.ballLabel(q ? '?' : v, q ? { c: '#ffe14a', st: '#10205e' } : x ? { c: '#8b95b5', st: '#1a2036' } : { c: v >= 7 ? '#8a1220' : '#d0182a', st: '#ffffff' }); g.add(g.l); if (q) { g.h = D3.halo(1.7, '#38e8ff', .5); g.h.position.z = -.5; g.add(g.h); } return g;
  };
  // 전광판 전구 (반지름 1): .set(켜짐)
  D3.bulb = c => {
    const g = new T.Group(), a = D3.mesh(D3.geo('p_blr', () => new T.TorusGeometry(1.08, .2, 10, 32)), D3.metal('#6a7396'), 0, 0, 0), k = new T.Color(c), m = D3.mat('p_blb', { roughness: .18, clearcoat: 1, emissiveIntensity: 0 }, true).clone(), d = D3.mesh(D3.geo('p_bld', () => new T.SphereGeometry(1, 28, 14, 0, PI * 2, 0, PI / 2).rotateX(PI / 2)), m), h = D3.halo(2.6, c, .75);
    m.color.copy(k).multiplyScalar(.16); m.emissive.set(c); d.scale.z = .7; h.position.z = .9; h.visible = false; g.add(a, d, h); g.on = null; g.set = on => { if (on === g.on) return g; g.on = on; m.emissiveIntensity = on ? 1.5 : 0; m.color.copy(k).multiplyScalar(on ? 1 : .16); h.visible = on; return g; }; return g;
  };
  // 3D 숫자 · 물건이 톡 튀는 도우미
  D3.pulse = (o, to = 1.2, dur = .28) => { const s = o.scale.x; D3.tween(dur, k => o.scale.setScalar(s * (1 + (to - 1) * Math.sin(k * Math.PI))), () => o.scale.setScalar(s)); };
  // 판 게임의 뒤판: 두꺼운 네온 테 + 어두운 유리
  D3.slab = (x, y, w, h, o = {}) => {
    const g = new T.Group(), d = o.d || 16; g.position.set(x + w / 2, -(y + h / 2), o.z == null ? -26 : o.z); const pad = o.pad == null ? 8 : o.pad, W = w + pad * 2, H = h + pad * 2, r = o.r || 18;
    const m = D3.mesh(D3.extrude(D3.rrect(W, H, r), d, 3), D3.mat('sl' + (o.c || '') + (o.rough || ''), { color: o.c || '#121a4e', roughness: o.rough || .42, metalness: .15 })); g.add(m); g.body = m;
    const s = D3.rrect(W + 5, H + 5, r + 2.5), hole = D3.rrect(W - 5, H - 5, Math.max(2, r - 2.5)); s.holes.push(hole); const f = D3.mesh(D3.extrude(s, d + 9, 2.4), o.frame || D3.metal('#8fa4d8', { roughness: .32 }), 0, 0, 3.5); g.add(f); g.frame = f; return g;
  };
})();
