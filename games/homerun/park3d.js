// [D56] 홈런 한 방 — 실사 야구장 (전역 HRPARK). 땅 · 담장 · 더그아웃 · 전광판은 3D 홈런 더비의 구장(../hr3d/field.js, 읽기만 함)을 쓰고
//   여기서 새로 만드는 것: 계단식 관중석 + 한 사람씩 서 있는 관중(assets/crowd.webp) · LED 띠 · 조명탑 빛줄기 · 그림자 지는 조명 2개 ·
//   구장을 그대로 찍어 만든 반사 그림(헬멧 · 배트에 비침) · 잔디 잎 · 흙 알갱이
//   자리: 홈 (0,0,0) · 투수판 z = -18.44 · 1루 +X, 1 = 1m
(function () {
  'use strict';
  const T = window.THREE, PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, sst = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const DEPTH = 42, N = 48, BLOCK = 8.5, AF = () => window.D3 && D3.Q > 1 ? 4 : 2;      // AF = 비스듬한 바닥 그림을 또렷하게 하는 정도(비등방)
  // ---------- 분위기 (config.js 의 look 또는 주소 ?look=) ----------
  //   key = 홈 뒤 조명(타자 등을 비춤) · rim = 외야 조명(선수 가장자리를 빛나게) · hemi = 하늘빛 · crowd = 관중석 밝기 · post = 색 보정
  const LOOK = {
    night: { base: 'night', park: 'normal', key: ['#fff3e2', 2.9, [26, 44, 40]], rim: ['#cfe2ff', 4.8, [-46, 40, -62]], hemi: ['#9db8ff', '#2c2418', .5], env: .75, fog: ['#0d1630', .0019], crowd: [.62, .8], sky: 1.15, bulb: 15, beam: .13, tint: '#ffffff',
      post: { exp: 1.24, bloom: .2, streak: .2, th: 1.15, vig: .42, sat: 1.08, con: .22, lift: [.004, .008, .02], gain: [1.02, 1, 1] } },
    dusk: { base: 'dusk', park: 'normal', key: ['#fff0e0', 2.5, [26, 40, 40]], rim: ['#ffb27a', 4.4, [-62, 22, -56]], hemi: ['#a9aee0', '#30281f', .85], env: .9, fog: ['#5a3a44', .0021], crowd: [.6, .8], sky: 1.25, bulb: 20, beam: .035, tint: '#ffe3cc',
      post: { exp: 1.0, bloom: .2, streak: .12, th: 1.2, vig: .4, sat: .96, con: .22, lift: [.014, .008, .02], gain: [.97, 1, 1.04] } },
    day: { base: 'day', park: 'normal', key: ['#fff4e0', 4.6, [-34, 62, 30]], rim: ['#dfeaff', 1.2, [40, 40, -60]], hemi: ['#bcd8ff', '#6a5a40', 1.35], env: .8, fog: ['#b8d2ec', .0009], crowd: [1.7, 1.3], sky: 1.1, bulb: 0, beam: 0, tint: '#ffffff',
      post: { exp: .86, bloom: .1, streak: .03, th: 1.8, vig: .3, sat: 1.1, con: .25, lift: [.0, .004, .01], gain: [1, 1, 1] } },
    dome: { base: 'night', park: 'dome', key: ['#f6f7ff', 3.0, [20, 52, 34]], rim: ['#e2ecff', 2.8, [-40, 50, -58]], hemi: ['#d5e0ff', '#3a342c', .95], env: .85, fog: ['#232a3a', .0016], crowd: [.7, .7], sky: 1, bulb: 26, beam: .03, tint: '#ffffff',
      post: { exp: 1.0, bloom: .18, streak: .1, th: 1.15, vig: .36, sat: 1.05, con: .2, lift: [.006, .008, .014], gain: [1, 1, 1.01] } },
  };
  const rngf = s => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
  const ctex = (w, h, f, o = {}) => { const t = new T.CanvasTexture(cv(w, h, f)); t.colorSpace = o.data ? T.NoColorSpace : T.SRGBColorSpace; t.anisotropy = o.an || AF(); if (o.rep !== false) t.wrapS = t.wrapT = T.RepeatWrapping; return t; };

  // ---------- 관중석 (한 단씩 진짜 계단 · 의자 줄 · 통로) ----------
  //   가로 그림 한 장 = 한 구역 8.5m(의자 16개 + 통로), 세로 = 위쪽 반은 의자가 보이는 앞면, 아래 반은 발 딛는 바닥
  const seatTex = day => ctex(1024, 128, (g, W, H) => {
    const r = rngf(5); g.fillStyle = day ? '#8b9097' : '#5d636e'; g.fillRect(0, 0, W, H); for (let i = 0; i < 2600; i++) { g.fillStyle = r() < .5 ? 'rgba(0,0,0,.06)' : 'rgba(255,255,255,.05)'; g.fillRect(r() * W, r() * H, 1 + r() * 7, 1 + r() * 2); }
    const ai = W * .06, sw = (W - ai) / 16; for (let i = 0; i < 16; i++) { const x = ai + i * sw, k = .9 + r() * .2, c = [17 * k, 30 * k, 74 * k]; const gr = g.createLinearGradient(0, 4, 0, 60); gr.addColorStop(0, `rgb(${c[0] * 1.7 | 0},${c[1] * 1.6 | 0},${Math.min(255, c[2] * 1.45) | 0})`); gr.addColorStop(.35, `rgb(${c.map(v => v | 0)})`); gr.addColorStop(1, `rgb(${c.map(v => v * .4 | 0)})`); g.fillStyle = gr; g.beginPath(); g.roundRect(x + 5, 6, sw - 10, 50, 9); g.fill(); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x + 10, 9, sw - 20, 3); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x + 7, 38, sw - 14, 3); }
    g.fillStyle = day ? '#9a9ea5' : '#4a4f5a'; g.fillRect(0, 0, ai, H); g.fillStyle = '#8a7a20'; g.fillRect(6, 58, ai - 12, 4); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(ai, 64, W - ai, 10);
  });
  function stands(P, H, F, look) {
    const lo = -11, hi = 11, root = new T.Group(), top = F.wall + DEPTH * F.standSlope, dug = [95, 120], BD = H.bowlDist;
    const h0 = phi => { let a = Math.abs(phi); if (a > 180) a = 360 - a; if (a > dug[0] - 4 && a < dug[1] + 4) return F.wall; return a <= 45 ? F.wall : lerp(F.wall, 1.4, sst(45, 60, a) * (1 - sst(dug[0] - 14, dug[0] - 4, a) * (1 - sst(dug[1] + 4, dug[1] + 14, a)))); };
    const cols = []; let arc = 0, px, pz; for (let phi = hi; phi <= 360 + hi + 1e-6; phi += (phi >= 360 + lo - 1e-6 ? 1.375 : 1.5)) { if (phi > 348 && phi < 349) phi = 349; const d = BD(phi > 180 ? phi - 360 : phi) + .6, [x, z] = window.HR3F.polar(d, phi); if (cols.length) arc += Math.hypot(x - px, z - pz); px = x; pz = z; cols.push({ phi, d, arc, h: h0(phi > 180 ? phi - 360 : phi), s: Math.sin(phi * PI / 180), c: -Math.cos(phi * PI / 180) }); }
    const rowD = DEPTH / N, hAt = (c, j) => c.h + (top - c.h) * j / N, MID = 22, RIB = 1.7, mid = cols.findIndex(c => c.phi > 360 + lo - .1);   // MID 줄 위에 LED 띠(높이 RIB). 가운데(백스크린 위)는 위층만
    const up = j => j >= MID ? RIB : 0;
    const mat = new T.MeshStandardMaterial({ map: seatTex(look === 'day'), roughness: .85, envMapIntensity: .5 });
    const secs = []; const per = 8; for (let a = 0; a + 1 < cols.length; a = a < mid && a + per > mid ? mid : a + per) {
      const b = a < mid ? Math.min(mid, a + per) : Math.min(cols.length - 1, a + per), j0 = a >= mid ? MID : 0, pos = [], uv = [], nor = [], idx = []; const quad = (p, q, r, s, n, u0, u1, v0, v1) => { const i = pos.length / 3; pos.push(...p, ...q, ...r, ...s); for (let k = 0; k < 4; k++) nor.push(...n); uv.push(u0, v0, u1, v0, u0, v1, u1, v1); idx.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); };
      for (let k = a; k < b; k++) { const c = cols[k], e = cols[k + 1], u0 = c.arc / BLOCK, u1 = e.arc / BLOCK, nx = -(c.s + e.s) / 2, nz = -(c.c + e.c) / 2, at = (q, dd, y) => [q.s * (q.d + dd), y, q.c * (q.d + dd)];
        for (let j = j0; j < N; j++) { const d0 = j * rowD, d1 = d0 + rowD, y0c = hAt(c, j) + up(j), y0e = hAt(e, j) + up(j), y1c = hAt(c, j + 1) + (j + 1 === MID ? 0 : up(j + 1)), y1e = hAt(e, j + 1) + (j + 1 === MID ? 0 : up(j + 1));
          quad(at(c, d0, y0c), at(e, d0, y0e), at(c, d1, y0c), at(e, d1, y0e), [0, 1, 0], u0, u1, .02, .48); if (j < N - 1) quad(at(c, d1, y0c), at(e, d1, y0e), at(c, d1, y1c), at(e, d1, y1e), [nx, .15, nz], u0, u1, .5, .98); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); mat.side = T.DoubleSide; const m = new T.Mesh(g, mat); root.add(m); secs.push({ a, b, m, j0 });
    }
    // LED 띠 (관중석 한가운데를 한 바퀴)
    const pos = [], uv = [], idx = [], ku = Math.round(arc / 40) / arc; cols.forEach((c, k) => { const d = c.d + MID * rowD - .06, y = hAt(c, MID); pos.push(c.s * d, y - .02, c.c * d, c.s * d, y + RIB, c.c * d); uv.push(c.arc * ku, 0, c.arc * ku, 1); if (k) { const i = k * 2 - 2; idx.push(i, i + 2, i + 1, i + 1, i + 2, i + 3); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const led = P.led = ledTex(), rib = new T.Mesh(g, new T.MeshBasicMaterial({ map: led.t, side: T.DoubleSide, color: new T.Color(...(look === 'day' ? [1.1, 1.1, 1.1] : [2.6, 2.6, 2.6])) })); root.add(rib); P.rib = rib;
    // 가운데 아래 벽 · 옆 끝 벽 (백스크린 뒤가 비어 보이지 않게)
    const wm = new T.MeshStandardMaterial({ color: look === 'day' ? 0x8d97a6 : 0x20283a, roughness: .9, side: T.DoubleSide }), wp = [], wi = []; cols.slice(mid).forEach((c, k) => { const d = c.d + MID * rowD - .1; wp.push(c.s * d, 0, c.c * d, c.s * d, hAt(c, MID), c.c * d); if (k) { const i = k * 2 - 2; wi.push(i, i + 2, i + 1, i + 1, i + 2, i + 3); } });
    for (const c of [cols[0], cols[mid]]) { const i = wp.length / 3, D = MID * rowD; for (const [q, y] of [[0, 0], [D, 0], [0, F.wall], [D, hAt(c, MID)]]) wp.push(c.s * (c.d + q), y, c.c * (c.d + q)); wi.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); }
    const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wp, 3)); wg.setIndex(wi); wg.computeVertexNormals(); root.add(new T.Mesh(wg, wm));
    return { root, cols, secs, rowD, hAt, up, MID };
  }
  function ledTex() {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 96; const g = c.getContext('2d'), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.anisotropy = AF(); let key = '';
    const draw = (words, bg, ink) => { const k = words.join() + bg + ink; if (k === key) return; key = k; const W = c.width, H = c.height, gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, bg[0]); gr.addColorStop(.5, bg[1]); gr.addColorStop(1, bg[0]); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.textBaseline = 'middle'; g.textAlign = 'center'; const n = words.length, ff = z => { g.font = `900 ${z}px "Russo One",HRGame,"Noto Sans KR",sans-serif`; }; ff(72); { const m = Math.max(...words.map(w => g.measureText(w).width)); ff(Math.min(72, 72 * (W / n - 70) / m)); } words.forEach((w, i) => { const x = (i + .5) * W / n; g.fillStyle = ink; g.fillText(w, x, H / 2 + 4); g.fillStyle = '#ffffff66'; g.fillRect((i + 1) * W / n - 3, 18, 6, H - 36); });
      g.fillStyle = 'rgba(0,0,0,.42)'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1.4); for (let x = 0; x < W; x += 4) g.fillRect(x, 0, 1.2, H); t.needsUpdate = true; };
    draw(['DAEYEON BASEBALL', 'HOMERUN DERBY'], ['#8e1230', '#17309a'], '#ffffff'); return { t, draw };
  }

  // ---------- 관중 (한 사람 = 판 한 장, 자세 5가지를 신나는 정도에 따라 바꿈) ----------
  const CV = `
attribute vec3 iP; attribute vec4 iA; attribute vec3 iC; uniform float uT, uE, uNear; uniform vec3 uCam, uHot; varying vec2 vU; varying vec3 vT, vN; varying float vH, vD, vZ;
void main(){
  float th = iA.y, r2 = iA.z, hot = uHot.z > 0. ? uHot.z * exp(-dot(iP.xz - uHot.xy, iP.xz - uHot.xy) / 260.) : 0., e = clamp(uE + hot, 0., 1.);
  float st = step(th * .92 + .06, e), pose = st > .5 ? 2. + floor(fract(r2 * 7.31) * 3.) : step(r2, .1 + e * 1.2); float hh = st > .5 ? 2.3 : 1.42, ww = st > .5 ? 1.2 : .9;
  float ph = th * 40., bob = st * abs(sin(uT * (4.6 + r2 * 2.4) + ph)) * .16 * e + (1. - st) * sin(uT * 1.3 + ph) * .012, sway = sin(uT * (2. + r2 * 1.6) + ph) * (.015 + .07 * st * e);
  vec3 tc = uCam - iP; tc.y = 0.; tc = normalize(tc); vec3 rt = vec3(tc.z, 0., -tc.x); float s = iA.w * .3 + .85; vec3 q = iP + rt * (position.x * ww + sway * position.y) * s + vec3(0., position.y * hh * s + bob, 0.);
  float fx = fract(r2 * 13.7) > .5 ? 1. : -1.; vU = vec2((iA.x * 255. + .5 + position.x * ww / 1.2 * fx) / 16., 1. - (pose + 1. - position.y * hh / 2.3) / 5.);
  vT = iC; vN = normalize(tc + rt * position.x * 1.7 + vec3(0., .35, 0.)); vH = position.y * hh; vec4 mv = viewMatrix * vec4(q, 1.); vZ = -mv.z; vD = th * mix(1.25, .1, smoothstep(9., 27., iP.y)); gl_Position = projectionMatrix * mv; }`;
  const CF = `
uniform sampler2D tM; uniform vec3 uAmb, uK, uKd, uR, uRd, uFog, uTint; uniform float uFd; varying vec2 vU; varying vec3 vT, vN; varying float vH, vD, vZ;
void main(){ vec4 c = texture2D(tM, vU); float a = c.a; 
#ifdef A2C
  a = clamp((a - .42) / max(fwidth(a), 1e-3) + .5, 0., 1.); if (a < .02) discard;
#else
  if (a < .45) discard; a = 1.;
#endif
  vec3 q = c.rgb / max(c.a, .02); float mx = max(q.r, max(q.g, q.b)), sat = (mx - min(q.r, min(q.g, q.b))) / max(mx, .01), m = (1. - smoothstep(.12, .3, sat)) * smoothstep(.03, .12, mx);
  q = mix(q * 1.5, q * vT * 1.75, m); vec3 n = normalize(vN); float oc = mix(.28, 1., smoothstep(.1, 1.15, vH)); vec3 L = uAmb * oc + uK * max(0., dot(n, uKd)) * oc + uR * pow(max(0., dot(n, uRd) * .6 + .4), 2.) * .5;
  q *= L * uTint * (.62 + .62 * vD); float f = 1. - exp(-uFd * uFd * vZ * vZ); gl_FragColor = vec4(mix(q, uFog, f), a); }`;
  const PAL = [['#c8102e', 34], ['#e9e9ea', 22], ['#17244f', 13], ['#15161b', 9], ['#ffcf2e', 5], ['#8a1020', 7], ['#3a6fd8', 5], ['#9aa2b0', 5]], PT = []; PAL.forEach(([c, n]) => { for (let i = 0; i < n; i++) PT.push(new T.Color(c)); });
  function crowd(S, base, Q, K, R) {
    const r = rngf(77), quad = new T.BufferGeometry(); quad.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, -.5, 1, 0, .5, 1, 0], 3)); quad.setIndex([0, 1, 2, 2, 1, 3]);
    const tex = new T.TextureLoader().load(base + 'assets/crowd.webp?v=2'); tex.colorSpace = T.SRGBColorSpace; tex.premultiplyAlpha = true; tex.anisotropy = 1;
    const dir = v => new T.Vector3(...v).normalize(), col = (c, k) => { const q = new T.Color(c); return new T.Vector3(q.r * k, q.g * k, q.b * k); };
    const u = { tM: { value: tex }, uT: { value: 0 }, uE: { value: .1 }, uNear: { value: 0 }, uCam: { value: new T.Vector3() }, uHot: { value: new T.Vector3() }, uAmb: { value: col(K.hemi[0], K.crowd[0]) }, uK: { value: col(K.rim[0], K.crowd[1] * 1.1) }, uKd: { value: new T.Vector3(0, .8, 0) }, uR: { value: col(K.key[0], K.crowd[1]) }, uRd: { value: dir(K.key[2]) }, uFog: { value: new T.Color(K.fog[0]) }, uFd: { value: K.fog[1] }, uTint: { value: new T.Color(K.tint) } };
    const a2c = Q > 0, m = new T.ShaderMaterial({ vertexShader: CV, fragmentShader: CF, uniforms: u, defines: a2c ? { A2C: 1 } : {}, alphaToCoverage: a2c, side: T.DoubleSide, toneMapped: false }), g0 = new T.Group(); let n = 0;
    for (const s of S.secs) {
      const P = [], A = [], C = [], c0 = S.cols[s.a], c1 = S.cols[s.b], L = c1.arc - c0.arc;
      for (let j = s.j0; j < N; j++) for (let q = Math.ceil(c0.arc / .52); q * .52 < c1.arc; q++) {
        const arc = q * .52, u = (arc / BLOCK) % 1; if (u < .075 || j === S.MID - 1 || j === N - 1) continue; const full = .93 - .25 * Math.max(0, Math.sin(arc * .043 + j * .13) * Math.sin(arc * .017 + 2)); if (r() > full) continue;
        let k = s.a; while (k < s.b - 1 && S.cols[k + 1].arc < arc) k++; const a = S.cols[k], b = S.cols[k + 1], f = (arc - a.arc) / (b.arc - a.arc), rad = (.42 + r() * .16) * S.rowD + j * S.rowD, sx = lerp(a.s, b.s, f), cz = lerp(a.c, b.c, f), d = lerp(a.d, b.d, f) + rad;
        P.push(sx * d + (r() - .5) * .08, lerp(S.hAt(a, j), S.hAt(b, j), f) + S.up(j), cz * d); const fan = Math.sin(arc * .02 + 1) > -.55 ? r() : .3 + r() * .7, c = fan < .34 ? PT[0] : PT[(r() * PT.length) | 0], b2 = .8 + r() * .35;
        A.push((r() * 16 | 0), r() * 255, r() * 255, r() * 255); C.push(c.r * b2, c.g * b2, c.b * b2); n++;
      }
      const g = new T.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('iP', new T.InstancedBufferAttribute(new Float32Array(P), 3)); g.setAttribute('iA', new T.InstancedBufferAttribute(new Uint8Array(A), 4, true)); g.setAttribute('iC', new T.InstancedBufferAttribute(new Float32Array(C), 3)); g.instanceCount = P.length / 3;
      const bx = new T.Box3().setFromArray(P); bx.max.y += 2.6; g.boundingSphere = bx.getBoundingSphere(new T.Sphere()); g.boundingBox = bx; const o = new T.Mesh(g, m); g0.add(o); void L;
    }
    void R; return { root: g0, u, n };
  }

  // ---------- 잔디 잎 · 흙 알갱이 (카메라가 낮아서 결이 옆으로 보임) ----------
  function turf(Q, K, grass) {
    const r = rngf(9), g0 = new T.Group(), n = Q > 1 ? 15000 : Q > 0 ? 7000 : 0; if (!n) return g0; const pos = [], idx = [], tip = []; for (let i = 0; i < 5; i++) { const a = i * 2.4, o = .012 * i, x = Math.cos(a) * o, z = Math.sin(a) * o, w = .0045, l = .022 + .016 * ((i * 7) % 5) / 5, dx = Math.cos(a * 1.7) * .014, k = pos.length / 3; pos.push(x - w, 0, z, x + w, 0, z, x + dx, l, z + .004); tip.push(0, 0, 1); idx.push(k, k + 1, k + 2); }
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('tip', new T.Float32BufferAttribute(tip, 1)); g.setIndex(idx); const P = [], B45 = 27.43 * Math.SQRT1_2;
    while (P.length < n * 4) { const z = -4 - Math.pow(r(), 1.5) * 13, x = (r() - .5) * (6 + -z * 1.25); if (Math.hypot(x, z) < 4.02 || Math.hypot(x, z + 17.98) < 2.8 || Math.abs(x) + Math.abs(z + B45) > B45 - 1.9) continue; P.push(x, z, r() * 6.28, .7 + r() * .8); }
    g.setAttribute('iB', new T.InstancedBufferAttribute(new Float32Array(P), 4)); g.instanceCount = n; g.boundingSphere = new T.Sphere(new T.Vector3(0, 0, -10), 14);
    const m = new T.MeshStandardMaterial({ color: grass, roughness: .8, side: T.DoubleSide, envMapIntensity: .4 }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iB; attribute float tip; varying float vTip; varying vec2 vW2;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(vec3(sin(iB.z) * .25, 1., cos(iB.z) * .25));').replace('#include <begin_vertex>', 'float cs = cos(iB.z), sn = sin(iB.z); vec3 transformed = vec3(position.x * cs - position.z * sn, position.y * iB.w, position.x * sn + position.z * cs) + vec3(iB.x, .0, iB.y); vTip = tip; vW2 = iB.xy;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTip; varying vec2 vW2;').replace('#include <color_fragment>', 'diffuseColor.rgb *= mix(.5, 1.35, vTip) * (1. + .17 * sign(sin(3.14159265 * vW2.x / 5.4)));').replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz + vec3(0., 0., .25)); vec3 nonPerturbedNormal = normal;').replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.directSpecular *= .15; reflectedLight.indirectSpecular *= .3;'); };
    const o = new T.Mesh(g, m); o.receiveShadow = true; g0.add(o);
    const pm = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshStandardMaterial({ color: '#8d5a3a', roughness: 1 }), Q > 1 ? 1500 : 600), mm = new T.Matrix4(), qq = new T.Quaternion(), ee = new T.Euler(), cc = new T.Color(); for (let i = 0; i < pm.count; i++) { const a = r() * 6.28, d = .35 + Math.pow(r(), .7) * 3.4, s = .0025 + Math.pow(r(), 4) * .009; mm.compose(new T.Vector3(Math.cos(a) * d, s * .3, Math.sin(a) * d), qq.setFromEuler(ee.set(r() * 6, r() * 6, r() * 6)), new T.Vector3(s, s * .7, s)); pm.setMatrixAt(i, mm); pm.setColorAt(i, cc.setScalar(.7 + r() * .6)); } pm.castShadow = false; pm.receiveShadow = true; g0.add(pm); return g0;
  }

  // 잔디: 깎은 줄무늬를 또렷하게 · 조명이 모이는 안쪽은 밝고 외야는 조금 어둡게 (눈이 타석과 마운드로 가게)
  function ground(m) {
    const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.uniforms.uGStripe.value = .62; s.uniforms.uGBump.value = .9; s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n{ float r = length((vGW.xz - vec2(0., -26.)) * vec2(.9, .8)); vec3 d = diffuseColor.rgb; float gk = smoothstep(.0, .03, d.g - d.r), bx = sin(3.14159265 * vGW.x / 5.4), bs = clamp(bx / (fwidth(bx) * 1.5 + 1e-3), -1., 1.); d = mix(d, vec3(d.g * .5, d.g * .8, d.g * .19) * (1. + .17 * bs), gk); diffuseColor.rgb = d * mix(1.12, .5, smoothstep(14., 100., r)); }'); }; m.customProgramCacheKey = () => 'hr-ground'; m.needsUpdate = true;
  }
  // 흙 · 잔디 · 분필은 번들거리지 않게 (낮은 카메라에서 조명 반대편이 안개 낀 듯 하얘지는 것 막기)
  function matte(m, key) { const f = m.onBeforeCompile; m.onBeforeCompile = s => { f && f(s); s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.directSpecular *= .12; reflectedLight.indirectSpecular *= .35;'); }; m.customProgramCacheKey = () => 'hr-matte' + key; m.needsUpdate = true; }
  // ---------- 빛줄기 (조명탑에서 구장으로 퍼지는 뿌연 빛) ----------
  function beams(tw, K) {
    const g0 = new T.Group(); if (!K.beam) return g0; const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, toneMapped: false, uniforms: { uC: { value: new T.Color(K.rim[0]).multiplyScalar(K.beam) }, uK: { value: 1 } }, vertexShader: 'varying float vL; varying vec3 vN, vV; void main(){ vL = 1. - uv.y; vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform vec3 uC; uniform float uK; varying float vL; varying vec3 vN, vV; void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 2.2), l = pow(1. - vL, 2.4) * smoothstep(0., .02, vL); gl_FragColor = vec4(uC * e * l * uK, 1.); }' });
    for (const p of tw) { const L = 95, g = new T.CylinderGeometry(4.5, 26, L, 28, 1, true); g.translate(0, -L / 2, 0); g.rotateX(-PI / 2); const o = new T.Mesh(g, m); o.position.copy(p); o.lookAt(p.x * .1, 0, p.z * .15 - 24); o.renderOrder = 8; g0.add(o); } g0.userData.m = m; return g0;
  }

  // 조명탑 (타석에서 바로 보이는 자리 2개를 더 세움): 철골 기둥 + 전구판 40개
  function tower(H, F, phi, up = 0) {
    const d = H.bowlDist(phi) + DEPTH + 5, [x, z] = window.HR3F.polar(d, phi), h = F.wall + DEPTH * F.standSlope + 17 + up, g = new T.Group(), M = new T.MeshStandardMaterial({ color: 0x59606e, roughness: .55, metalness: .6 }), bar = (a, b, r) => { const o = new T.Mesh(new T.CylinderGeometry(r, r, a.distanceTo(b), 6), M); o.position.copy(a).add(b).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()); g.add(o); }, V = (a, b, c) => new T.Vector3(a, b, c);
    g.position.set(x, 0, z); g.lookAt(0, 0, 0); for (const [a, b] of [[-1.6, -1.2], [1.6, -1.2], [-1.6, 1.2], [1.6, 1.2]]) bar(V(a * 1.4, 18, b * 1.4), V(a, h, b), .16); for (let y = 24, k = 0; y < h - 2; y += 3.2, k++) { const s = k % 2 ? 1 : -1; for (const b of [-1.4, 1.4]) { bar(V(-1.9 * s, y, b), V(1.9 * s, y + 3.2, b), .08); bar(V(-1.9, y, b), V(1.9, y, b), .08); } }
    const pn = new T.Group(); pn.position.set(x, h + 3, z); pn.lookAt(0, 0, -30); pn.add(new T.Mesh(new T.BoxGeometry(15, 7.4, .7), new T.MeshStandardMaterial({ color: 0x1c1f27, roughness: .5, metalness: .4 }))); const b = new T.InstancedMesh(new T.CircleGeometry(.55, 14), new T.MeshBasicMaterial({ color: 0xffffff, fog: false }), 40), m = new T.Matrix4(); for (let i = 0; i < 40; i++) b.setMatrixAt(i, m.makeTranslation(-6.3 + (i % 10) * 1.4, -2.4 + Math.floor(i / 10) * 1.6, .42)); pn.add(b);
    const sp = new T.Sprite(new T.SpriteMaterial({ map: H.glowTex(), color: 0xfff4dd, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); sp.scale.set(58, 40, 1); sp.position.z = 2; pn.add(sp); H.root.add(g, pn); return [g, pn];
  }

  // 낮 하늘: 그림 구름 대신 셰이더로 만든 뭉게구름
  function sky(H) {
    H.root.traverse(m => { if (m.isMesh && m.geometry.type === 'CylinderGeometry' && m.geometry.parameters.radiusTop === 800) m.visible = false; });
    const o = new T.Mesh(new T.SphereGeometry(880, 48, 24, 0, PI * 2, 0, PI * .55), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, toneMapped: false, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 vP;
float h(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
float fb(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 6; i++) { s += a * n(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
void main(){ vec3 d = normalize(vP); float y = max(d.y, 0.); vec3 c = mix(vec3(.52, .72, .95), vec3(.09, .26, .68), pow(smoothstep(0., .75, y), .7)); vec2 q = d.xz / (y + .16) * 1.5 + 3.; float f = fb(q), g = fb(q + vec2(.10, -.14)), a = smoothstep(.47, .74, f), l = clamp(.72 + (f - g) * 3.2, .35, 1.15); c = mix(c, vec3(1.25, 1.24, 1.22) * l + vec3(0., .02, .06), a * smoothstep(.02, .16, y) * .96); gl_FragColor = vec4(c * 1.15, 1.); }` })); o.renderOrder = -8; o.frustumCulled = false; return o;
  }

  // ---------- 모으기 ----------
  window.HRPARK = {
    LOOK,
    async build(o) {
      const { R, base, look } = o, K = LOOK[look] || LOOK.night, F = { line: 98, center: 122, wall: 3, standSlope: .55 }, hb = base + '../hr3d/', scene = new T.Scene(), P = { scene, K, F, look };
      window.HR3F.parkPhys(K.park, F); const TL = T.TextureLoader.prototype, load0 = TL.load, jobs = [];     // 예전 관중 사진(crowd2.jpg)은 안 씀 → 받지 않음. 나머지는 다 받을 때까지 기다림
      TL.load = function (u, ok, pr, no) { if (/crowd2?\.jpg/.test(u)) return new T.Texture(); let done; jobs.push(new Promise(q => { done = q; })); return load0.call(this, u, t => { ok && ok(t); done(); }, pr, e => { no && no(e); done(); }); };
      let H; const lk = { ...window.HR3F.LOOK[K.base] }; try { H = window.HR3F.build(scene, R, { F, look: K.base, team: o.team, park: K.park, shadowSize: 1024, base: hb }); } finally { TL.load = load0; } void lk; P.H = H;
      // 사진 한 장짜리 관중석 빼기 → 계단 + 한 사람씩
      const use = new Map(); H.root.traverse(m => { if (m.isMesh && m.material.emissiveMap && m.material.emissiveMap === m.material.map) use.set(m.material, (use.get(m.material) || 0) + 1); }); const cm = [...use].filter(([m, n]) => n >= 3 && m.roughness === .9).map(e => e[0]); const kill = []; H.root.traverse(m => { if (m.isMesh && cm.includes(m.material)) kill.push(m); }); kill.forEach(m => { m.removeFromParent(); m.geometry.dispose(); });
      const S = P.S = stands(P, H, F, look); scene.add(S.root); const C = P.C = crowd(S, base, o.Q, K, R); scene.add(C.root);
      // 빛: 원래 것 끄고 새로
      H.key.visible = H.fill.visible = H.hemi.visible = false; H.key.castShadow = false; const hemi = new T.HemisphereLight(K.hemi[0], K.hemi[1], K.hemi[2]); scene.add(hemi); P.hemi = hemi;
      const sun = (d, sz, cast) => { const l = new T.DirectionalLight(d[0], d[1]); l.position.set(...d[2]); l.userData.off = new T.Vector3(...d[2]); l.castShadow = cast; l.shadow.mapSize.set(sz, sz); const c = l.shadow.camera; c.left = -9; c.right = 9; c.top = 14; c.bottom = -14; c.near = 5; c.far = 160; l.shadow.bias = -.0003; l.shadow.normalBias = .012; l.shadow.radius = 2.2; scene.add(l, l.target); return l; };
      const ss = o.Q > 1 ? 2048 : 1024; P.key = sun(K.key, ss, true); P.rim = sun(K.rim, ss, true); P.aim = (x, z, r) => { for (const l of [P.key, P.rim]) { l.target.position.set(x, .6, z); l.position.copy(l.userData.off).multiplyScalar(1).add(l.target.position); const c = l.shadow.camera; if (c.right !== r) { c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.updateProjectionMatrix(); } } }; P.aim(0, -8, 12);
      scene.fog = new T.FogExp2(K.fog[0], K.fog[1]);
      P.wide = []; P.tall = []; if (K.park === 'normal') { P.wide.push(...tower(H, F, -18.5), ...tower(H, F, 18.5)); P.tall.push(...tower(H, F, -6.6, 8), ...tower(H, F, 6.6, 8)); P.tall.forEach(o => { o.visible = false; }); }    // 가로 화면용 · 세로 화면용(시야가 좁아 가운데로)
      H.board.mesh.visible = false;    // 왼쪽 위에 잘려 보이던 전광판은 끄고 가운데 것만
      if (look === 'day') scene.add(sky(H));
      { const rm = []; H.root.traverse(m => { if (m.isMesh && m.geometry.type === 'ShapeGeometry') rm.push(m); }); rm.forEach(m => m.removeFromParent()); }
      H.root.traverse(m => { if (m.isMesh && m.material.emissiveMap && m.material.emissiveIntensity > .5) m.material.emissiveIntensity *= 1.5; });
      // 조명탑 전구 · 번짐: 진짜로 눈부시게
      const tw = []; H.root.traverse(m => { if (m.isInstancedMesh && m.count === 40) { m.material.color.setScalar(K.bulb || .8); m.material.toneMapped = false; tw.push(m.parent.position.clone()); } if (m.isSprite) { m.material.color.multiplyScalar(K.bulb ? .3 : 0); m.scale.multiplyScalar(1.1); } if (m.isPoints && m.material.vertexColors) { m.material.color.setScalar(5); m.material.toneMapped = false; } });
      const vis = tw.filter(p => p.z < -90); scene.add(P.beam = beams(vis, K)); P.towers = tw;
      // 잔디 색 · 흙
      const done = new Set();
      H.root.traverse(m => { if (m.isMesh && m.geometry.type === 'PlaneGeometry' && m.geometry.parameters.width === 220) { m.material.roughness = .82; ground(m.material); matte(m.material, 'ground'); } else if (m.isMesh && !done.has(m.material) && m.material.isMeshStandardMaterial && m.material.roughness > .85) { done.add(m.material); matte(m.material, Object.prototype.hasOwnProperty.call(m.material, 'onBeforeCompile') ? 'detail' : 'plain'); } if (m.isMesh && m.material.envMapIntensity === 1 && m.material.roughness > .85) m.material.envMapIntensity = .4; });
      const gc = new T.Color(window.HR3F.LOOK[K.base].grass), gg = gc.g; scene.add(P.turf = turf(o.Q, K, gc.setRGB(gg * .5, gg * .8, gg * .19).multiplyScalar(1.15)));
      H.root.traverse(m => { if (m.isMesh) { m.updateMatrixWorld(true); if (m.material.map && H.board && m.material === H.board.mesh.material) { m.material.color.setScalar(look === 'day' ? 1.1 : 2.3); m.material.toneMapped = false; } } });
      await Promise.all(jobs); H.root.traverse(m => { if (m.isMesh && m.material.map && m.material.map.image && /eye\.jpg/.test(m.material.map.image.src || '')) m.material.color.setRGB(1.5, 1.7, 1.4); });
      // 구장을 그대로 찍어 반사 그림으로 (헬멧 · 배트 · 땀에 조명탑과 관중석이 비침)
      P.capture = () => { const rt = new T.WebGLCubeRenderTarget(o.Q > 1 ? 256 : 128, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), cc = new T.CubeCamera(.3, 900, rt); cc.position.set(-.4, 1.4, -.6); scene.add(cc); const old = scene.environment; const tm = R.toneMapping; R.toneMapping = T.NoToneMapping; C.u.uCam.value.copy(cc.position); cc.update(R, scene); R.toneMapping = tm; cc.removeFromParent(); const pm = new T.PMREMGenerator(R), e = pm.fromCubemap(rt.texture); scene.environment = e.texture; scene.environmentIntensity = K.env; if (old) old.dispose(); pm.dispose(); rt.dispose(); };
      let ex = .1; P.excite = .08; P.shape = tall => { P.wide.forEach(o => { o.visible = !tall; }); P.tall.forEach(o => { o.visible = tall; }); if (P.beam.children.length) P.beam.children.forEach(o => { const a = Math.abs(Math.atan2(o.position.x, -o.position.z)) * 180 / PI; o.visible = a > 25 || (a < 12) === tall; }); }; P.hot = (x, z, k) => C.u.uHot.value.set(x, z, k);
      P.update = (dt, t, cam) => { ex += (P.excite - ex) * (1 - Math.exp(-dt * (P.excite > ex ? 4 : .9))); C.u.uE.value = ex; C.u.uT.value = t; C.u.uCam.value.copy(cam.position); H.update(dt, ex); P.led.t.offset.x = (t * .035) % 1; if (P.beam.userData.m) P.beam.userData.m.uniforms.uK.value = 1 + Math.sin(t * .7) * .04; };
      return P;
    }
  };
})();
