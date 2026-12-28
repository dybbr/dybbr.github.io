// [D53-01] 게임 3D 공통 바탕 (games/d3x/d3.js) — 전역 D3. three.js(r187, ../vendor/three) 위
//   · 화면 맞춤 카메라: z=0 평면이 게임 화면 좌표(무대 px)와 꼭 맞음 → 누르는 자리 · 판정 자리는 2D 때와 똑같고, 앞뒤(z)만 진짜 입체
//     눈 자리를 옮겨도(폰 기울이기 · 살살 흔들림) z=0 은 안 움직임 (비스듬한 절두체 = off-axis)
//   · 거울(mirror): 게임이 그린 DOM 조각을 찾아 같은 자리에 3D 물건을 놓음. CSS 움직임까지 그대로 따라감
//   · 재질 · 물건: 진짜 실밥 야구공(색 바꾸기), 글러브, 배트, 베이스, 홈플레이트, 둥근 상자, 글자판
//   · 화질 3단계 자동 조절(느리면 내림), 가만히 있으면 덜 그림(발열), 너무 느린 폰은 2D 로 되돌림
(function () {
  'use strict';
  const T = window.THREE, QS = new URLSearchParams(location.search), DIR = window.D3BOOT.DIR;
  const HR = DIR + '../hr3d/assets/';
  const D3 = window.D3 = { T, DIR, AV: window.D3BOOT.AV, on: false, Q: 1, t: 0, dt: 0, ex: 0, ey: 0, views: [], timeScale: 1 };
  // 깨진 값(NaN · 음수 · 아주 큰 값)이 한 점이라도 나오면 번짐 · 흐림이 까만 네모로 키움 → 모든 재질의 맨 끝에서 한 번 거름
  T.ShaderChunk.opaque_fragment += '\n{ vec3 oc = gl_FragColor.rgb; gl_FragColor.rgb = all(greaterThan(oc, vec3(-.5))) ? min(oc, vec3(6e4)) : diffuseColor.rgb * .3; }\n';
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { return null; } };
  const clamp = D3.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  D3.lerp = (a, b, k) => a + (b - a) * k;
  D3.damp = (a, b, r, dt) => b + (a - b) * Math.exp(-r * dt);          // 부드럽게 따라가기 (프레임 수와 상관없이 같음)
  D3.ease = { out: k => 1 - Math.pow(1 - k, 3), inOut: k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, back: k => 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2), bounce: k => { const n = 7.5625, d = 2.75; return k < 1 / d ? n * k * k : k < 2 / d ? n * (k -= 1.5 / d) * k + .75 : k < 2.5 / d ? n * (k -= 2.25 / d) * k + .9375 : n * (k -= 2.625 / d) * k + .984375; } };
  D3.rnd = s => { s = s >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  D3.calm = calm;

  // ---------- 화질: 고르기 · 자동 조절은 pace.js(D3PACE). 모양 화질 Q(0~2)는 켤 때 정하고, 그리는 크기(칸)만 하는 도중에 바뀜 ----------
  const PC = window.D3PACE; D3.Q = PC.q; D3.AF = [1, 2, 4][D3.Q];      // AF = 비스듬한 바닥 그림을 또렷하게 하는 정도(비등방). 값이 비싸서 바닥에만
  // 장면을 그리는 배율(s)과 화면 배율(c). 장면은 작게 그리고 마무리 단계(post.js)가 또렷하게 키움
  const dims = () => { const a = Math.max(1, L.w * L.h), dev = Math.min(window.devicePixelRatio || 1, 3), l = PC.l, s = Math.min(dev, Math.sqrt(l.px / a)); PC.full = a * dev * dev; return { s, c: D3.Q && D3.post && l.fx > 2 ? Math.min(dev, Math.max(s, Math.min(s * 1.7, Math.sqrt(3.7e6 / a)))) : s }; };
  D3.FREEZE = QS.has('3dfreeze');       // 시험: 저절로 안 그림 → D3.step(초) 로 한 장씩

  // ---------- 켜기 ----------
  let EYE = 1150;                       // 눈까지 거리(무대 px). 클수록 원근이 약함
  D3.EYE = EYE; D3.setEye = v => { EYE = D3.EYE = v; };     // 위에서 비스듬히 내려다보는 판은 4000 쯤으로 (먼 줄도 크기가 비슷하게)
  D3.view = def => { D3.views.push(def); };
  D3.start = async () => {
    const cv = D3.cv = document.createElement('canvas'); cv.id = 'd3cv'; cv.setAttribute('aria-hidden', 'true');
    const R = D3.R = new T.WebGLRenderer({ canvas: cv, antialias: D3.Q < 1 || !D3.post, alpha: false, powerPreference: 'high-performance', stencil: false });
    R.toneMapping = T.NeutralToneMapping || T.ACESFilmicToneMapping; R.toneMappingExposure = 1.0; R.outputColorSpace = T.SRGBColorSpace;
    R.shadowMap.enabled = D3.Q > 0; R.shadowMap.type = T.PCFShadowMap;
    D3.scene = new T.Scene(); D3.cam = D3.pcam = new T.PerspectiveCamera(40, 1, 60, 9000);
    D3.root = new T.Group(); D3.scene.add(D3.root);
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); D3.stop(); });
    lights(); for (const v of D3.views) if (v.pre) await v.pre();
    await Promise.all([loadIM(), loadBall(), D3.Q && D3.loadGlove(), document.fonts && document.fonts.ready, D3.packs([...new Set([...(window.D3BOOT.chars || ['common', 'bukang']), 'props', ...(window.D3BOOT.more || [])].map(n => D3.Q || /_lo$/.test(n) ? n : n + '_lo'))])].filter(Boolean));
    D3.mood(D3.moodName || 'night');
    if (!D3.host) D3.host = () => ({ el: document.body, w: innerWidth, h: innerHeight, s: 1, ox: 0, oy: 0 });
    fit(); addEventListener('resize', fit);
    document.documentElement.classList.add('d3');
    const css = D3.views.map(v => v.css || '').join('\n'); D3.styleEl = document.createElement('style'); D3.styleEl.textContent = '#d3cv{position:absolute;left:0;top:0;display:block;pointer-events:none}' + css; document.head.append(D3.styleEl);
    D3.on = true;
    for (const v of D3.views) v.init && v.init();
    tilt();
    D3.fx.warm(); const gh = ghosts(); D3.enrich(D3.scene); try { if (D3.post && D3.post.on) R.setRenderTarget(D3.post.target()); R.compile(D3.scene, D3.cam); R.setRenderTarget(null); } catch (e) {}
    if (D3.FREEZE) D3.step(1 / 60); else { PC.calib(R.getContext(), () => D3.step(1 / 240)); D3.step(1 / 240); PC.reset(); next(); }
    D3.root.remove(gh);
    kit(); for (const v of D3.views) if (v.prep) D3.prep(...v.prep());
    window.dispatchEvent(new Event('d3on'));
  };
  D3.stop = () => {
    if (D3.dead) return; D3.dead = true; D3.on = false; halt();
    document.documentElement.classList.remove('d3'); D3.styleEl && D3.styleEl.remove(); D3.cv && D3.cv.remove();
    for (const v of D3.views) try { v.off && v.off(); } catch (e) {}
    window.dispatchEvent(new Event('d3off'));
    try { D3.R && D3.R.dispose(); } catch (e) {}
  };

  // 2D 로 잠깐 물러나기 ↔ 다시 3D (스위치): 만들어 둔 3D 는 그대로 두고 그리기만 멈춤 → 다시 켤 때 기다림 없음
  D3.sleep = () => { if (D3.dead || !D3.on) return; D3.on = false; halt(); document.documentElement.classList.remove('d3'); D3.styleEl.remove(); D3.cv.style.display = 'none'; for (const v of D3.views) try { v.off && v.off(); } catch (e) {} window.dispatchEvent(new Event('d3off')); };
  D3.resume = () => { if (D3.dead || D3.on) return; D3.on = true; document.head.append(D3.styleEl); document.documentElement.classList.add('d3'); D3.cv.style.display = 'block'; for (const v of D3.views) try { v.back && v.back(); } catch (e) {} fit(); PC.reset(); if (!D3.FREEZE) next(); else D3.step(1 / 60); D3.wake(2); window.dispatchEvent(new Event('d3on')); };

  // ---------- 화면 맞춤 ----------
  //   D3.host() → { el: 캔버스를 넣을 곳, w, h: 그 크기(css px), s: 무대 배율, ox, oy: 무대 왼쪽 위 자리 }
  const L = D3.L = { w: 0, h: 0, s: 1, ox: 0, oy: 0, x0: 0, y0: 0, x1: 360, y1: 640, cx: 180, cy: 320 };
  function fit() {
    const h = D3.host(); if (!h || !h.w || !h.h) return;
    if (D3.cv.parentNode !== h.el) h.el.prepend(D3.cv);
    Object.assign(L, { w: h.w, h: h.h, s: h.s, ox: h.ox, oy: h.oy });
    L.x0 = -L.ox / L.s; L.y0 = -L.oy / L.s; L.x1 = L.x0 + L.w / L.s; L.y1 = L.y0 + L.h / L.s; L.cx = (L.x0 + L.x1) / 2; L.cy = (L.y0 + L.y1) / 2;
    res(); D3.cv.style.width = L.w + 'px'; D3.cv.style.height = L.h + 'px';
    D3.wake(1.5); for (const v of D3.views) v.fit && v.fit(L);
  }
  function res() { if (!L.w) return; const d = dims(); PC.px = L.w * L.h * d.s * d.s; D3.R.setPixelRatio(d.c); D3.R.setSize(L.w, L.h, false); if (D3.post) { D3.post.k = d.s; D3.post.size(L.w * d.c, L.h * d.c, L.w * d.s, L.h * d.s, PC.l); } }
  PC.apply = res; PC.slow = () => window.D3BOOT.tooSlow(); D3.fit = fit;
  // 무대 좌표(px, 아래가 +) → 3D 자리. 3D 는 x 오른쪽 · y 위 · z 보는 사람 쪽
  D3.v = (x, y, z = 0, o) => (o || new T.Vector3()).set(x, -y, z);
  D3.eyeBase = { x: null, y: null };     // 눈 자리(무대 좌표). null = 화면 가운데
  function aim() {
    const c = D3.pcam, bx = D3.eyeBase.x == null ? L.cx : D3.eyeBase.x, by = D3.eyeBase.y == null ? L.cy : D3.eyeBase.y;
    const ex = bx + D3.ex, ey = -(by + D3.ey), n = 60, f = EYE + 7850, k = n / EYE;
    c.position.set(ex, ey, EYE); c.quaternion.identity(); c.near = n; c.far = f;
    c.projectionMatrix.makePerspective((L.x0 - ex) * k, (L.x1 - ex) * k, (-L.y0 - ey) * k, (-L.y1 - ey) * k, n, f, c.coordinateSystem, c.reversedDepth);
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.updateMatrixWorld();
    aimLight();
  }
  // 어떤 카메라든 3D 자리 → 무대 좌표 (점수 글자 · 효과 놓을 때)
  const _p = new T.Vector3();
  D3.toStage = (p, o = {}) => { _p.copy(p).project(D3.cam); o.x = L.x0 + (_p.x * .5 + .5) * (L.x1 - L.x0); o.y = L.y0 + (.5 - _p.y * .5) * (L.y1 - L.y0); o.z = _p.z; return o; };
  // 눕힌 바닥: 화면의 (x, y) 를 바닥 위 자리로. 놓인 물건은 화면에서 그 자리에 정확히 보임
  //   tilt = 바닥이 뒤로 누운 정도(도, 90 이면 수평), y0 = 바닥이 z=0 과 만나는 화면 높이
  D3.ground = ({ tilt = 62, y0 = 560 } = {}) => {
    const a = tilt * Math.PI / 180, up = new T.Vector3(0, Math.sin(a), Math.cos(a)), back = new T.Vector3(0, Math.cos(a), -Math.sin(a));
    const G = { up, back, tilt: a, y0, plane: new T.Plane() };
    const o = new T.Vector3(0, -y0, 0), e = new T.Vector3(), d = new T.Vector3();
    G.group = new T.Group(); G.group.position.copy(o); G.group.rotation.x = Math.PI / 2 - a;   // 이 묶음 안에서는 y=위, x=오른쪽, -z=뒤쪽
    //   화면 (x, y) → 묶음 안 자리 {x, z}, k = 그 자리에서 화면 1px 에 해당하는 크기
    G.at = (x, y, out) => {
      e.set(L.cx, -L.cy, EYE); d.set(x, -y, 0).sub(e); const den = d.dot(up), t = _p.copy(o).sub(e).dot(up) / den; const r = out || new T.Vector3();
      r.copy(e).addScaledVector(d, t).sub(o); const wx = r.x, wb = r.dot(back); r.set(wx, 0, -wb); r.k = t; return r;
    };
    G.put = (obj, x, y, lift = 0) => { const p = G.at(x, y, obj.position); obj.position.y = lift; return p.k; };
    return G;
  };

  // ---------- 빛 ----------
  let key, hemi, rim, rim2, fill;
  function lights() {
    key = D3.key = new T.DirectionalLight(0xffffff, 2.6); key.castShadow = true;
    const sh = key.shadow; sh.mapSize.set(D3.Q === 2 ? 2048 : 1024, D3.Q === 2 ? 2048 : 1024); sh.bias = -0.0006; sh.normalBias = 1.2; sh.radius = 3; sh.camera.near = 100; sh.camera.far = 3200;
    hemi = D3.hemi = new T.HemisphereLight(0xbfd4ff, 0x3b2a1c, .9); rim = D3.rim = new T.DirectionalLight(0x7fc8ff, 1.0); rim.castShadow = false;
    rim2 = D3.rim2 = new T.DirectionalLight(0xffffff, .8); fill = D3.fill = new T.DirectionalLight(0xffffff, .5); D3.scene.add(key, key.target, hemi, rim, rim.target, rim2, rim2.target, fill, fill.target);
  }
  // 지평선 카메라: 2D 게임의 「멀수록 작아지는 바닥」과 꼭 같은 카메라 (앞을 수평으로 봄, 지평선 자리 px,py · 초점거리 f 는 css px)
  //   cam.look3(x, y, z, f, px, py) 눈 자리(장면 단위) · cam.fxPlane(깊이) → 화면 px 로 부르는 D3.fx 를 그 깊이에 띄움
  D3.hcam = (near = .1, far = 400) => {
    const c = new T.PerspectiveCamera(50, 1, near, far), G = new T.Group(); D3.root.add(G); D3.cam = c; let dep = 4;
    c.look3 = (x, y, z, f, px = L.w / 2, py = L.h / 2, yaw = 0, roll = 0, pitch = 0) => {
      const k = near / f; c.position.set(x, y, z); c.rotation.set(pitch, yaw, roll, 'YXZ'); c.projectionMatrix.makePerspective(-px * k, (L.w - px) * k, py * k, -(L.h - py) * k, near, far, c.coordinateSystem, c.reversedDepth); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.updateMatrixWorld();
      const q = dep / f; G.scale.setScalar(q); G.rotation.copy(c.rotation); G.position.set(-px * q, py * q, -dep).applyQuaternion(c.quaternion).add(c.position);
    };
    c.fxPlane = d => { dep = d; D3.fx.to(G); return c; }; c.fxG = G; return c;
  };
  D3.sun = { x: -.45, y: 1.0, z: 1.25, r: 430 };                     // 빛 방향(무대 기준) · 그림자 범위
  function aimLight() {
    if (D3.freeLight) return; const S = D3.sun, cx = L.cx, cy = -L.cy, k = 1100 / Math.hypot(S.x, S.y, S.z);
    key.target.position.set(cx, cy, 0); key.position.set(cx + S.x * k, cy + S.y * k, S.z * k); key.target.updateMatrixWorld();
    const c = key.shadow.camera, r = Math.max(S.r, (L.y1 - L.y0) * .62); if (c.right !== r) { c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.updateProjectionMatrix(); }
    rims(cx, cy, 0, 500, 500, 700);
  }
  // 자유 카메라 장면(단위 m)일 때: 그림자 범위를 그 단위로
  D3.sceneLight = (pos, at, r, k = .05) => { D3.freeLight = true; key.position.set(...pos); key.target.position.set(...at); key.target.updateMatrixWorld(); const c = key.shadow.camera; c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = 1; c.far = Math.hypot(pos[0] - at[0], pos[1] - at[1], pos[2] - at[2]) * 2.2; c.updateProjectionMatrix(); key.shadow.normalBias = k; key.shadow.bias = -.0005; rims(at[0], at[1], at[2], 40, 34, 60); };
  D3.stageLight = () => { if (!D3.freeLight) return; D3.freeLight = false; const c = key.shadow.camera; c.near = 100; c.far = 3200; c.right = 0; key.shadow.normalBias = 1.2; key.shadow.bias = -.0006; aimLight(); };   // 다시 무대(px) 장면으로
  function rims(x, y, z, a, b, c) { rim.position.set(x + a, y + b, z - c); rim2.position.set(x - a * 1.2, y + b * .8, z - c * .8); fill.position.set(x + a * 1.1, y + b * .5, z + c * 1.1); for (const l of [rim, rim2, fill]) { l.target.position.set(x, y, z); l.target.updateMatrixWorld(); } }
  // 분위기: night 밤 경기(조명탑) · day 맑은 낮 · dusk 노을. 반사(환경) 그림도 같이 바꿈
  const MOOD = {
    night: { top: '#0a1440', mid: '#1b2f7a', hor: '#5a6fc0', gnd: '#1c2a1e', key: 0xfff1dc, ki: 3.1, sky: 0xa9c0ff, grd: 0x3a4a30, hi: .42, rim: 0x9fd0ff, ri: 2.4, r2: 0xffe2c0, fl: 0xdfe8ff, fi: .75, env: 1.0, pan: 14, fog: 0x0c1538, post: { exp: .98, bloom: .62, thr: 1.05, sat: 1.08, con: 1.06, vig: .42, tint: [1.0, .995, 1.0], shad: [.93, .97, 1.12] } },
    day: { top: '#2f86e8', mid: '#7fc2ff', hor: '#e6f5ff', gnd: '#7d8a6c', key: 0xfff0d6, ki: 4.2, sky: 0xcfe6ff, grd: 0x8a9a6a, hi: .55, rim: 0xffffff, ri: 1.1, r2: 0xfff2d8, fl: 0xe6f1ff, fi: .55, env: .95, pan: 6, fog: 0xbfe0fb, post: { exp: .84, bloom: .34, thr: 1.35, sat: 1.1, con: 1.05, vig: .22, tint: [1.02, 1, .97], shad: [.96, .98, 1.08] } },
    dusk: { top: '#2a2a7a', mid: '#b4508e', hor: '#ffb066', gnd: '#4a3a2a', key: 0xffd9b0, ki: 3.0, sky: 0xf4c0d6, grd: 0x5a4a34, hi: .45, rim: 0xff8a5a, ri: 2.8, r2: 0xff7ab8, fl: 0xc8b8ff, fi: .7, env: 1.0, pan: 9, fog: 0x7a3f58, post: { exp: .96, bloom: .66, thr: 1.0, sat: 1.1, con: 1.05, vig: .4, tint: [1.05, .985, .95], shad: [1.02, .93, 1.1] } }
  };
  D3.MOOD = MOOD; const ENV = {};
  D3.mood = name => {
    const M = MOOD[name] || MOOD.night, nm = MOOD[name] ? name : 'night'; if (D3.IM && D3.IM['env_' + nm] === undefined && D3.on) { Promise.all([D3.need('env_' + nm), D3.need('sky_' + nm)]).then(() => { delete ENV[nm]; if (D3.moodName === nm) D3.mood(nm); }); } D3.moodName = MOOD[name] ? name : 'night'; if (!key) return;
    key.color.set(M.key); key.intensity = M.ki; hemi.color.set(M.sky); hemi.groundColor.set(M.grd); hemi.intensity = M.hi; rim.color.set(M.rim); rim.intensity = M.ri; rim2.color.set(M.r2); rim2.intensity = M.ri * .7; fill.color.set(M.fl); fill.intensity = M.fi; if (D3.post) D3.post.set(M.post);
    D3.scene.environment = ENV[name] || (ENV[name] = envMap(M, name)); D3.scene.environmentIntensity = M.env; D3.scene.background = new T.Color(M.mid);
    for (const v of D3.views) v.mood && D3.on && v.mood(D3.moodName); D3.wake(1);
  };
  function envMap(M, name) {
    const im = D3.IM['env_' + name]; if (im) {                         // 광선 추적으로 찍은 구장 하늘(밝기 60배까지) → 헬멧 · 공 · 눈동자에 진짜 조명탑이 비침
      const w = im.width, h = im.height, px = D3.canvas(w, h, g => g.drawImage(im, 0, 0)).getContext('2d').getImageData(0, 0, w, h).data, F = new Uint16Array(w * h * 4), hf = T.DataUtils.toHalfFloat; const LUT = new Uint16Array(256); for (let i = 0; i < 256; i++) { const s = Math.pow(i / 255, 2.2); LUT[i] = hf(Math.min(60, s / Math.max(1e-3, 1 - s))); }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (y * w + x) * 4, b = ((h - 1 - y) * w + x) * 4; F[b] = LUT[px[a]]; F[b + 1] = LUT[px[a + 1]]; F[b + 2] = LUT[px[a + 2]]; F[b + 3] = hf(1); }
      const t = new T.DataTexture(F, w, h, T.RGBAFormat, T.HalfFloatType); t.mapping = T.EquirectangularReflectionMapping; t.minFilter = t.magFilter = T.LinearFilter; t.colorSpace = T.LinearSRGBColorSpace; t.needsUpdate = true; const G = new T.PMREMGenerator(D3.R), rt = G.fromEquirectangular(t); G.dispose(); t.dispose(); return rt.texture;
    }
    const s = new T.Scene(), g = new T.SphereGeometry(50, 24, 16), c = [M.top, M.mid, M.hor, M.gnd].map(x => new T.Color(x)), p = g.attributes.position, col = [];
    const q = new T.Color(); for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50; if (y < -.02) q.copy(c[3]); else if (y < .25) q.copy(c[2]).lerp(c[1], y / .25); else q.copy(c[1]).lerp(c[0], (y - .25) / .75); col.push(q.r, q.g, q.b); }
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); s.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
    const pg = new T.PlaneGeometry(1, 1), pm = new T.MeshBasicMaterial({ color: new T.Color(M.pan, M.pan * .96, M.pan * .9), side: T.DoubleSide });   // 조명탑 · 소프트박스 (반짝이는 반사)
    [[-26, 30, 24, 16, 9], [26, 30, 24, 16, 9], [0, 38, -12, 22, 8], [-36, 12, -10, 5, 18], [36, 12, -10, 5, 18]].forEach(([x, y, z, w, h]) => { const m = new T.Mesh(pg, pm); m.position.set(x, y, z); m.scale.set(w, h, 1); m.lookAt(0, 0, 0); s.add(m); });
    const G = new T.PMREMGenerator(D3.R), rt = G.fromScene(s, .03); G.dispose(); return rt.texture;
  }

  // ---------- 폰 기울이기 · 살살 흔들림 (z=0 은 안 움직임) ----------
  const tl = { x: 0, y: 0, bx: null, by: null }; D3.sway = 1; D3.tiltAmt = 1;
  function tilt() {
    if (calm) return;
    addEventListener('deviceorientation', e => {
      if (e.gamma == null) return; const g = clamp(e.gamma, -80, 80), b = clamp(e.beta, -80, 110);
      if (tl.bx == null) { tl.bx = g; tl.by = b; } tl.bx += (g - tl.bx) * .012; tl.by += (b - tl.by) * .012;   // 들고 있는 자세에 천천히 맞춤
      tl.x = clamp((g - tl.bx) / 18, -1, 1); tl.y = clamp((b - tl.by) / 18, -1, 1); if (Math.abs(tl.x) + Math.abs(tl.y) > .06) D3.wake(.4);
    });
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { tl.x = clamp((e.clientX / innerWidth - .5) * 1.6, -1, 1); tl.y = clamp((e.clientY / innerHeight - .5) * 1.2, -1, 1); D3.wake(.3); } });
  }
  function eye(dt) {
    const t = D3.t, k = calm ? 0 : 1, A = 150 * D3.tiltAmt, W = 26 * D3.sway;
    D3.ex = D3.damp(D3.ex, k * (tl.x * A + Math.sin(t * .42) * W), 4, dt); D3.ey = D3.damp(D3.ey, k * (tl.y * A * .7 + Math.sin(t * .31 + 1) * W * .6), 4, dt);
  }

  // ---------- 한 장 그리기 ----------
  let raf = 0, turn = 0, awakeT = 2, calmT = 20;
  D3.wake = s => { awakeT = Math.max(awakeT, s || .5); };
  addEventListener('pointerdown', () => { D3.wake(1.5); calmT = 20; }, true); addEventListener('pointermove', () => D3.wake(.5), true); addEventListener('keydown', () => D3.wake(1.5), true);
  D3.idleFps = 30;                      // 첫 화면처럼 아무 일 없을 때: 처음 20초(누를 때마다 다시)는 60장, 그 뒤엔 30장으로 쉬어 배터리를 아낌 (게임이 늘 움직이면 view.busy() 가 true)
  // 한 박자 안에서 3D 는 게임 시계보다 뒤에 그려야 방금 누른 것이 바로 보임 → 가끔(그리고 누를 때마다) 줄을 맨 뒤로 다시 섬
  const tail = new MessageChannel(); tail.port1.onmessage = () => { if (D3.on && !raf) raf = requestAnimationFrame(loop); };
  const next = () => { if (++turn % 60) raf = requestAnimationFrame(loop); else { raf = 0; tail.port2.postMessage(0); } }, halt = () => { cancelAnimationFrame(raf); raf = 0; };
  addEventListener('click', () => { if (D3.on && raf && !D3.FREEZE) { halt(); turn = 0; tail.port2.postMessage(0); } }, true);
  function loop(now) {
    next(); if (document.hidden) { PC.reset(); return; } let busy = awakeT > 0; for (let i = 0; !busy && i < D3.views.length; i++) { const v = D3.views[i]; if (v.busy && v.busy()) busy = true; }
    PC.idle = 1 / (calmT > 0 && D3.idleFps > 20 ? 60 : D3.idleFps); const dt = PC.tick(now, busy); if (!dt) return; awakeT -= dt; calmT -= dt; D3.step(dt); PC.mark(D3.R.getContext(), performance.now() - now);
  }
  // 화면을 나눠 그릴 때 자르는 칸(가위)을 마무리용 그림판에도 똑같이
  function split(R) { const t = D3.post.target(), k = D3.post.k, a = R.setScissorTest, b = R.setScissor; R.setScissorTest = v => { t.scissorTest = v; R.setRenderTarget(t); }; R.setScissor = (x, y, w, h) => { t.scissor.set(x * k, y * k, w * k, h * k); R.setRenderTarget(t); }; try { D3.draw(R); } finally { delete R.setScissorTest; delete R.setScissor; if (R.setScissorTest !== a) { R.setScissorTest = a; R.setScissor = b; } t.scissorTest = false; } }
  // 타격감: 치고 받고 터지는 순간 화면이 아주 짧게 번쩍 · 톡 당겨짐 (0.2초). 자리 · 판정과 상관없는 눈 효과
  let pk = 0; D3.punch = (k = .6) => { pk = Math.max(pk, Math.min(1, k)); D3.wake(.4); }; const PM = new T.Matrix4(), PI2 = new T.Matrix4();
  let enT = 0, inStep = false;
  D3.step = dt => { if (inStep) return; inStep = true; try { step(dt); } finally { inStep = false; } };      // 그리는 도중에 다시 부르면(사진 찍기) 건너뜀
  const step = dt => {
    if ((enT -= dt) < 0) { enT = .4; D3.enrich(D3.scene); }
    dt *= D3.timeScale; D3.dt = dt; D3.t += dt; eye(dt); aim();
    for (const v of D3.views) v.frame && v.frame(dt, D3.t);
    for (let i = 0; i < mirrors.length; i++) { if (mirrors[i].dead) mirrors.splice(i--, 1); else mirrors[i].tick(dt); } tweens(dt); FX.tick(dt);
    const c = D3.cam, hit = pk > .02; D3.pk = hit ? pk : 0; if (hit) { pk *= Math.exp(-11 * dt); if (!calm && !D3.draw) { const e = c.projectionMatrix.elements, z = 1 + pk * .016; PM.copy(c.projectionMatrix); PI2.copy(c.projectionMatrixInverse); e[0] *= z; e[8] *= z; e[5] *= z; e[9] *= z; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); } }
    if (D3.post && D3.post.on) D3.post.render(D3.draw ? split : R => R.render(D3.scene, D3.cam)); else if (D3.draw) D3.draw(D3.R); else D3.R.render(D3.scene, D3.cam);      // D3.draw = 화면을 나눠 그리는 게임(둘이서 대결)이 직접 그리기
    if (hit && !calm && !D3.draw) { c.projectionMatrix.copy(PM); c.projectionMatrixInverse.copy(PI2); }
  };

  // ---------- 짧은 움직임 ----------
  const TW = [];
  D3.tween = (dur, fn, done, delay = 0) => { const w = { t: -delay, dur, fn, done }; TW.push(w); D3.wake(dur + delay + .1); return w; };
  function tweens(dt) { for (let i = TW.length - 1; i >= 0; i--) { const w = TW[i]; w.t += dt; if (w.t < 0) continue; const k = Math.min(1, w.t / w.dur); w.fn(k); if (k >= 1) { TW.splice(i, 1); w.done && w.done(); } } }

  // ---------- 그림(텍스처) ----------
  D3.canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
  D3.ctex = (w, h, draw, o = {}) => { const t = new T.CanvasTexture(D3.canvas(w, h, draw)); t.colorSpace = o.data ? T.NoColorSpace : T.SRGBColorSpace; t.anisotropy = D3.Q > 1 ? 2 : 1; if (o.repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; } return t; };
  const TX = {};
  D3.tex = (url, o = {}) => TX[url] || (TX[url] = (() => { const t = new T.TextureLoader().load(url, () => D3.wake(.5)); t.colorSpace = o.data ? T.NoColorSpace : T.SRGBColorSpace; t.anisotropy = D3.Q > 1 ? 2 : 1; if (o.repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; } return t; })());
  const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  D3.img = img;
  D3.F = { title: '"PZTitle","Black Han Sans","PZText",sans-serif', text: '"PZText","Jua",sans-serif', num: '"PZNum","Russo One","PZTitle",sans-serif' };

  // ---------- 미리 받아 둘 그림: 결 · 관중 · 하늘 · 반사용 하늘(env) ----------
  D3.IM = {}; const IP = {}, need = n => IP[n] || (D3.IM[n] = null, IP[n] = img(DIR + 'assets/tex/' + n + '.webp?v=' + D3.AV).then(i => { D3.IM[n] = i; return i; }).catch(() => null)); D3.need = need;
  const loadIM = () => { const m = D3.moodName || 'night'; return Promise.all([...(D3.Q ? ['grass_n', 'dirt_n'] : []), 'grass', 'dirt', 'fans', 'sky_' + m, 'env_' + m, ...(window.D3BOOT.tex || [])].map(need)); };

  // ---------- 야구공: 진짜 가죽 · 실밥 그림에서 색만 바꿈 ----------
  let ballPx = null; const ballT = {}, ballM = {};
  async function loadBall() {
    try {
      const i = await img(HR + 'ball.jpg'), W = 512, H = 256; const c = D3.canvas(W, H, g => g.drawImage(i, 0, 0, W, H)); ballPx = c.getContext('2d').getImageData(0, 0, W, H);
    } catch (e) { ballPx = null; }
    D3.ballBump = D3.tex(HR + 'ball_h.jpg', { data: true });
  }
  function ballTex(base, seam) {
    const k = base + seam; if (ballT[k]) return ballT[k]; const b = new T.Color(base).convertLinearToSRGB(), s = new T.Color(seam).convertLinearToSRGB();
    return ballT[k] = D3.ctex(512, 256, (g, W, H) => {
      if (!ballPx) { g.fillStyle = base; g.fillRect(0, 0, W, H); return; } const o = g.createImageData(W, H), S = ballPx.data, D = o.data;
      for (let i = 0; i < S.length; i += 4) { const r = S[i], gb = (S[i + 1] + S[i + 2]) / 2, red = clamp((r - gb - 14) / 105, 0, 1), l = red > .5 ? 1 : Math.min(1.04, gb / 232); D[i] = 255 * (b.r * l * (1 - red) + s.r * red); D[i + 1] = 255 * (b.g * l * (1 - red) + s.g * red); D[i + 2] = 255 * (b.b * l * (1 - red) + s.b * red); D[i + 3] = 255; }
      g.putImageData(o, 0, 0);
    });
  }
  const PAL = D3.PAL = { white: ['#f6f2e8', '#d2202c'], red: ['#e8202e', '#ffffff'], blue: ['#1d62ee', '#ffffff'], yellow: ['#ffc814', '#ffffff'], green: ['#17a24a', '#ffffff'], orange: ['#ff7a14', '#ffffff'], purple: ['#8a35e0', '#ffffff'], pink: ['#ff5a9d', '#ffffff'], sky: ['#35b9f2', '#ffffff'], black: ['#5a6274', '#aab4c8'], gold: ['#ffcf3a', '#8a5200'] };
  D3.ballMat = name => {
    if (ballM[name]) return ballM[name]; const [b, s] = PAL[name] || [name, '#ffffff'];
    const o = { map: ballTex(b, s), bumpMap: D3.ballBump, bumpScale: 1.6, roughness: name === 'white' ? .5 : .32, metalness: 0 };
    let m; if (name === 'gold') m = new T.MeshStandardMaterial({ ...o, metalness: .62, roughness: .26, envMapIntensity: 1.5, emissive: '#7a4a00', emissiveIntensity: .42 }); else if (name === 'black') m = new T.MeshStandardMaterial({ ...o, metalness: .7, roughness: .38, envMapIntensity: 1.6 });
    else m = D3.Q > 1 ? new T.MeshPhysicalMaterial({ ...o, clearcoat: name === 'white' ? .25 : .8, clearcoatRoughness: .22 }) : new T.MeshStandardMaterial(o);
    return ballM[name] = m;
  };
  const GEO = D3.GEO = {}; const geo = D3.geo = (k, f) => GEO[k] || (GEO[k] = f());
  D3.ball = (name = 'white', r = 20) => { const m = new T.Mesh(geo('ball', () => new T.SphereGeometry(1, 40, 28)), D3.ballMat(name)); m.scale.setScalar(r); m.castShadow = m.receiveShadow = true; m.rotation.set(.5, -.6, .2); return m; };
  // 공 겉에 붙는 글자 (구면 조각). 묶음 안에 공과 함께 넣어 정면을 봄
  D3.ballLabel = (txt, o = {}) => {
    const a = .82, g = geo('blab', () => new T.SphereGeometry(1.014, 18, 18, Math.PI / 2 - a, a * 2, Math.PI / 2 - a, a * 2)), k = 'bl' + txt + (o.c || '') + (o.st || '') + (o.f || '');
    const mat = GEO[k] || (GEO[k] = new T.MeshStandardMaterial({ map: D3.ctex(128, 128, c => { c.font = `${o.px || (String(txt).length > 1 ? 74 : 96)}px ${o.f || D3.F.num}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; if (o.st) { c.lineWidth = 14; c.strokeStyle = o.st; c.strokeText(txt, 64, 68); } c.fillStyle = o.c || '#c81e2b'; c.fillText(txt, 64, 68); }), transparent: true, roughness: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    const m = new T.Mesh(g, mat); m.renderOrder = 2; return m;
  };

  // ---------- 모양 ----------
  // 둥근 상자 (모서리 반지름 r). 크기마다 한 번만 만듦
  D3.rbox = (w, h, d, r = 4, seg = 3) => geo(`rb${w}_${h}_${d}_${r}_${seg}`, () => {
    r = Math.min(r, w / 2, h / 2, d / 2); const n = seg * 2 + 1, g = new T.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, N = g.attributes.normal, u = g.attributes.uv, v = new T.Vector3(), c = new T.Vector3();
    const f = (q, half) => { const a = Math.round((q + .5) * n); return a <= seg ? [-half + r, -1 + a / seg] : [half - r, (a - seg - 1) / seg]; };   // 모서리 쪽으로 점을 몰아 둠
    for (let i = 0; i < p.count; i++) { const X = f(p.getX(i), w / 2), Y = f(p.getY(i), h / 2), Z = f(p.getZ(i), d / 2); c.set(X[0], Y[0], Z[0]);
      const ax = Math.abs(p.getX(i)) > .499 ? 0 : Math.abs(p.getY(i)) > .499 ? 1 : 2, q = [X[1], Y[1], Z[1]], tn = t => Math.tan(t * Math.PI / 4), e = [ax === 0 ? Math.sign(p.getX(i)) : tn(q[0]), ax === 1 ? Math.sign(p.getY(i)) : tn(q[1]), ax === 2 ? Math.sign(p.getZ(i)) : tn(q[2])];
      v.set(e[0], e[1], e[2]); const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i); if (Math.abs(nx) > .9) v.x = Math.sign(nx); else if (Math.abs(ny) > .9) v.y = Math.sign(ny); else if (Math.abs(nz) > .9) v.z = Math.sign(nz);
      v.normalize(); p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r); N.setXYZ(i, v.x, v.y, v.z);
      if (Math.abs(nz) > .9) u.setXY(i, p.getX(i) / w * Math.sign(nz) + .5, p.getY(i) / h + .5); else if (Math.abs(nx) > .9) u.setXY(i, p.getZ(i) / d + .5, p.getY(i) / h + .5); else u.setXY(i, p.getX(i) / w + .5, p.getZ(i) / d + .5); }
    return g;
  });
  D3.shape = (pts, holes) => { const s = new T.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; };
  D3.rrect = (w, h, r) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; r = Math.min(r, w / 2, h / 2); s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; };
  D3.extrude = (shape, d, bev = 2, o = {}) => { const g = new T.ExtrudeGeometry(shape, { depth: Math.max(.01, d - bev * 2), bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: o.bs == null ? bev : o.bs, bevelOffset: -(o.bs == null ? bev : o.bs), bevelSegments: o.seg || 3, curveSegments: o.cs || 10 }); g.translate(0, 0, bev - d / 2); return g; };
  // 앞면 그림을 쓰는 판 (카드 · 전광판): 앞면 uv 를 0~1 로 맞춤
  D3.faceUV = (g, w, h) => { const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return g; };
  const MT = {};
  D3.mat = (k, o, phys) => MT[k] || (MT[k] = phys && D3.Q > 1 ? new T.MeshPhysicalMaterial(o) : new T.MeshStandardMaterial((() => { const q = { ...o }; ['clearcoat', 'clearcoatRoughness', 'transmission', 'thickness', 'ior', 'sheen', 'sheenColor', 'sheenRoughness'].forEach(x => delete q[x]); return q; })()));
  D3.plastic = (c, o = {}) => D3.mat('pl' + c + JSON.stringify(o), { color: c, roughness: .34, metalness: 0, clearcoat: .7, clearcoatRoughness: .2, ...o }, true);
  D3.metal = (c = '#c9d3e0', o = {}) => D3.mat('mt' + c + JSON.stringify(o), { color: c, roughness: .28, metalness: .95, envMapIntensity: 1.35, ...o });
  D3.cloth = (c, o = {}) => D3.mat('cl' + c + JSON.stringify(o), { color: c, roughness: .85, metalness: 0, ...o });
  D3.glow = (c, i = 1.6, o = {}) => D3.mat('gl' + c + i + JSON.stringify(o), { color: '#000', emissive: c, emissiveIntensity: i, roughness: .5, ...o });
  D3.mesh = (g, m, x = 0, y = 0, z = 0, sh = true) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = !!sh; return o; };
  const woodTex = () => geo('woodT', () => D3.ctex(256, 256, (g, W, H) => { g.fillStyle = '#d8a05a'; g.fillRect(0, 0, W, H); const r = D3.rnd(5); for (let i = 0; i < 190; i++) { const x = r() * W, a = .04 + r() * .13; g.strokeStyle = r() > .4 ? `rgba(120,66,22,${a})` : `rgba(255,220,160,${a})`; g.lineWidth = .6 + r() * 2.4; g.beginPath(); for (let y = 0; y <= H; y += 16) g.lineTo(x + Math.sin(y / 46 + i) * 3 * r(), y); g.stroke(); } }, { repeat: true }));
  D3.wood = (tint = '#ffffff') => D3.mat('wd' + tint, { map: woodTex(), color: tint, roughness: .42, clearcoat: .5, clearcoatRoughness: .3 }, true);
  D3.woodTex = woodTex;
  // 배트: 손잡이 아래가 원점, +y 로 뻗음. 길이 1
  D3.bat = (len = 100, m) => { const g = new T.Group(), prof = [[0, 0], [.028, .002], [.034, .012], [.028, .028], [.016, .04], [.0145, .2], [.018, .38], [.027, .56], [.036, .74], [.0385, .88], [.037, .95], [.028, .985], [.012, .998], [0, 1]].map(p => new T.Vector2(p[0], p[1]));
    const b = D3.mesh(geo('bat', () => new T.LatheGeometry(prof, 22)), m || D3.wood()); const t = D3.mesh(geo('batTape', () => new T.CylinderGeometry(.0175, .0165, .2, 14)), D3.cloth('#23262f'), 0, .14, 0); g.add(b, t); g.scale.setScalar(len); return g; };
  // 베이스(흰 네모 쿠션) · 홈플레이트(오각). 눕혀 쓰는 것: y 가 위
  D3.base = (w = 30, c = '#fbfaf5') => { const m = D3.mesh(D3.partGeo('base' + c, [['props', 'base', [c, '#9aa0aa'], [.5, .22, .3]]]), D3.charMat()); m.scale.setScalar(w); m.position.y = w * .1; const g = new T.Group(); g.add(m); g.body = m; return g; };
  D3.plate = (w = 30, c = '#fbfaf5') => { const m = D3.mesh(D3.partGeo('plate' + c, [['props', 'plate', [c, '#1c1e24'], [.52, .15, .1]]]), D3.charMat()); m.scale.setScalar(w); return m; };
  D3.star = (r = 10, c = '#ffd23f') => { const m = D3.mesh(D3.partGeo('star' + c, [['props', 'star', [c], [.24, .5, 0]]]), D3.charMat(.62)); m.scale.setScalar(r); return m; };
  // 글러브 (홈런 더비 3D 의 모델). 다 받기 전에는 갈색 공 모양
  let gloveP = null; const gl = () => gloveP || (gloveP = new Promise((ok, no) => new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder).load(HR + 'glove.glb?v=1', g => ok(g.scene), null, no)));
  let gloveS = null; D3.loadGlove = () => gl().then(q => { gloveS = q; }).catch(() => {});
  D3.glove = (size = 60) => {
    const g = new T.Group(), put = s => { const c = s.clone(true), b = new T.Box3().setFromObject(c), z = b.getSize(new T.Vector3()), m = b.getCenter(new T.Vector3()), k = 1 / Math.max(z.x, z.y, z.z); c.position.sub(m).multiplyScalar(k); c.scale.multiplyScalar(k); c.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (D3.grain) D3.grain(o.material, 'leather', k * 1.9); } }); g.add(c); g.model = c; };
    if (gloveS) put(gloveS); else gl().then(s => { put(s); D3.wake(.5); }).catch(() => {}); g.scale.setScalar(size); return g; };
  D3.hasGlove = () => !!gloveS;
  // 바닥에 깔리는 동그란 그늘 (그림자 없는 화질 · 떠 있는 물건)
  D3.blob = (r = 20, a = .45) => { const m = new T.Mesh(geo('plane1', () => new T.PlaneGeometry(1, 1)), GEO.blobM || (GEO.blobM = new T.MeshBasicMaterial({ map: D3.ctex(64, 64, g => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(.5, 'rgba(0,0,0,.55)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false, opacity: .5 }))); m.scale.set(r * 2, r * 2, 1); m.renderOrder = 1; return m; };
  // 빛무리 (더하기 섞기)
  const haloT = () => geo('haloT', () => D3.ctex(128, 128, g => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 63); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.18, 'rgba(255,255,255,.62)'); q.addColorStop(.5, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }));
  // 흙먼지: 둥근 덩어리를 가장자리로 갈수록 · 결 따라 흩어지게
  D3.puffMat = (color, opacity = .7) => { const m = new T.MeshStandardMaterial({ color, roughness: 1, transparent: true, opacity, depthWrite: false }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPf=position*2.6+instanceMatrix[3].xyz*1.7;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPf;').replace('#include <opaque_fragment>', 'float pf=abs(dot(normalize(normal),normalize(vViewPosition))),pn=sin(vPf.x+sin(vPf.y*1.7))*sin(vPf.y*1.3+sin(vPf.z*1.9))*.5+.5;diffuseColor.a*=smoothstep(.12,1.,pf-pn*.22)*(.55+.45*pn);\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'puff'; return m; };
  D3.halo = (r = 60, c = '#ffd23f', a = .8) => { const m = new T.Sprite(new T.SpriteMaterial({ map: haloT(), color: c, transparent: true, opacity: a, blending: T.AdditiveBlending, depthWrite: false })); m.scale.set(r * 2, r * 2, 1); return m; };
  // 글자판: 그림 그려 넣은 판 (늘 앞을 봄). draw(ctx, w, h)
  D3.panel = (w, h, draw, o = {}) => { const k = o.k || 3, tx = D3.ctex(Math.round(w * k), Math.round(h * k), (g, W, H) => { g.scale(k, k); draw(g, w, h); }); const m = new T.Mesh(geo('plane1', () => new T.PlaneGeometry(1, 1)), o.lit ? new T.MeshStandardMaterial({ map: tx, transparent: !o.solid, roughness: .6 }) : new T.MeshBasicMaterial({ map: tx, transparent: !o.solid, depthWrite: !!o.solid, toneMapped: false })); m.scale.set(w, h, 1); m.redraw = d => { const c = tx.image, g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.scale(k, k); d(g, w, h); tx.needsUpdate = true; }; return m; };

  // ---------- 거울: DOM 조각 → 3D 물건 ----------
  //   D3.mirror('.bs .b', { root, key(el) → 모양 이름(null 이면 안 만듦), make(이름, el) → 3D 물건, place(물건, 자리 {x,y,w,h,cx,cy,o}, el, dt, 처음) })
  //   게임이 조각을 지우고 새로 그려도 같은 모양이면 가까운 물건을 이어 씀 → 움직임이 끊기지 않음
  const mirrors = [];
  D3.mirror = (sel, o) => {
    const live = new Map(), pool = {}, par = o.parent || D3.root, M = { live, tick, clear };
    function clear() { for (const [, ob] of live) drop(ob); live.clear(); }
    const drop = ob => { if (o.out) { ob.leaving = true; o.out(ob, () => { ob.leaving = false; put(ob); }); } else put(ob); };
    const put = ob => { ob.visible = false; (pool[ob.mk] || (pool[ob.mk] = [])).push(ob); };
    function tick(dt) {
      const st = stageEl(); if (!st) return; const els = (o.root ? (typeof o.root === 'function' ? o.root() : o.root) || { querySelectorAll: () => [] } : st).querySelectorAll(sel), seen = new Set(), fresh = [], S0 = st.getBoundingClientRect(), s = L.s;
      els.forEach(el => { const k = o.key ? o.key(el) : 'x'; if (k == null) return; const ob = live.get(el); if (ob && ob.mk === k) { seen.add(el); } else { if (ob) { live.delete(el); lost.push(ob); } fresh.push([el, k]); seen.add(el); } });
      for (const [el, ob] of live) if (!seen.has(el)) { live.delete(el); lost.push(ob); }
      for (const [el, k] of fresh) {
        const r = rect(el, S0, s); let best = -1, bd = (o.reuse == null ? 140 : o.reuse) ** 2; lost.forEach((ob, i) => { if (ob.mk !== k) return; const d = (ob.rx - r.cx) ** 2 + (ob.ry - r.cy) ** 2; if (d < bd) { bd = d; best = i; } });
        let ob, first = true; if (best >= 0) { ob = lost.splice(best, 1)[0]; first = false; } else { ob = (pool[k] || []).pop() || Object.assign(o.make(k, el), { mk: k }); if (!ob.parent) par.add(ob); ob.visible = true; }
        ob.first = first; live.set(el, ob);
      }
      lost.splice(0).forEach(drop);
      for (const [el, ob] of live) { const r = rect(el, S0, s); ob.rx = r.cx; ob.ry = r.cy; ob.visible = r.w > 0 && seen2(el); o.place(ob, r, el, dt, ob.first); ob.first = false; }
    }
    const lost = []; mirrors.push(M); return M;
  };
  const seen2 = el => el.checkVisibility ? el.checkVisibility({ visibilityProperty: true, checkVisibilityCSS: true }) : getComputedStyle(el).visibility !== 'hidden';   // 멈춤 때 판을 가리는 게임(visibility)도 따라감
  const stageEl = () => D3.stageEl || (window.PZ && PZ.stage) || document.body;
  const rect = D3.rect = (el, S0, s) => { S0 = S0 || stageEl().getBoundingClientRect(); s = s || L.s; const r = el.getBoundingClientRect(), x = (r.left - S0.left) / s, y = (r.top - S0.top) / s, w = r.width / s, h = r.height / s; return { x, y, w, h, cx: x + w / 2, cy: y + h / 2, o: 1 }; };
  // 첫 화면의 빈 자리: 위 글자(top)의 아래 끝 a ~ 아래 단추(bot)의 위 끝 b. 폰에서 단추가 캐릭터 얼굴을 가리지 않게 맞출 때 씀 (안 보이는 것은 건너뜀)
  D3.band = (top, bot) => { const q = s => [...document.querySelectorAll(s)].find(e => e.getClientRects().length), t = q(top), b = q(bot), u = t && rect(t), d = b ? rect(b) : { x: 0, y: L.h, w: L.w }, a = u ? u.y + u.h : 0; return { a, b: d.y, h: d.y - a, x: d.x, w: d.w }; };
  // 자리로 부드럽게: 처음이면 바로, 아니면 살짝 늦게 따라감
  D3.follow = (ob, x, y, z, dt, first, rate = 26) => { const p = ob.position; if (first) { p.set(x, -y, z); return; } p.x = D3.damp(p.x, x, rate, dt); p.y = D3.damp(p.y, -y, rate, dt); p.z = D3.damp(p.z, z, rate * .6, dt); };

  // ---------- 미리 만들기 ----------
  //   처음 보는 재질이 나오면 그 순간 셰이더(그림 그리는 작은 프로그램)를 새로 만드느라 멈칫함 → 첫 화면에서 쉬는 틈에 하나씩 만들어 둠
  //   D3.prep(() => 물체, …) 게임별로 「시작한 뒤에야 처음 나오는 것」을 더 넣을 수 있음
  const prepQ = []; let prepT = 0;
  const prepOne = () => {
    prepT = 0; if (D3.dead || !prepQ.length) return;
    if (D3.on && !document.hidden) { const R = D3.R, old = R.getRenderTarget(); try { const o = prepQ.shift()(); if (D3.post && D3.post.on) R.setRenderTarget(D3.post.target()); if (o) [].concat(o).forEach(q => R.compile(q, D3.cam, D3.scene)); } catch (e) { console.warn('[3D] 미리 만들기', e && e.message); } R.setRenderTarget(old); }
    prepT = setTimeout(prepOne, 50);
  };
  D3.prep = (...f) => { prepQ.push(...f); if (!prepT && !D3.FREEZE) prepT = setTimeout(prepOne, 600); }; D3.prepLeft = () => prepQ.length;
  //   큰 묶음(구장처럼 시작한 뒤에야 나오는 것): 첫 화면에서 쉬는 틈에 만들어 두고, 재질을 하나씩 나눠 준비 (한꺼번에 하면 첫 화면이 멈칫함)
  D3.prepBig = make => () => { const g = make(), seen = new Set(), l = []; g && g.traverse(o => { if (!o.material) return; const k = [].concat(o.material).map(m => m.uuid).join() + (o.isInstancedMesh ? 'i' + !!o.instanceColor : '') + (o.isSkinnedMesh ? 's' : ''); if (!seen.has(k)) { seen.add(k); l.push(o); } }); prepQ.unshift(...l.map(o => () => { const q = o.clone(false); q.material = o.material; return q; })); };
  // 그림자용 셰이더는 진짜로 그려야 만들어짐 → 보이지 않는 크기로 처음 몇 장에만 끼워 둠
  const ghosts = () => {
    const g = new T.Group(), b = new T.PlaneGeometry(1, 1), tx = D3.ctex(4, 4, () => {}), I = (m, c) => { const o = new T.InstancedMesh(b, m, 1); o.setMatrixAt(0, new T.Matrix4()); c && o.setColorAt(0, new T.Color('#fff')); return o; };
    for (const side of [T.FrontSide, T.DoubleSide]) for (const o of [{}, { map: tx }, { map: tx, alphaTest: .5 }]) { const m = new T.MeshBasicMaterial({ side, ...o }); g.add(new T.Mesh(b, m), I(m), I(m, 1)); }
    g.scale.setScalar(1e-5); g.traverse(o => { o.castShadow = true; o.frustumCulled = false; }); D3.root.add(g); return g;
  };
  function kit() {                      // 거의 모든 게임이 도중에 꺼내 쓰는 재질 묶음
    const g = new T.PlaneGeometry(1, 1), tx = D3.ctex(8, 8, () => {}), one = (m, k) => { const o = k ? new T.InstancedMesh(g, m, 1) : new T.Mesh(g, m); if (k > 1) o.setColorAt(0, new T.Color('#fff')); o.castShadow = o.receiveShadow = !m.isMeshBasicMaterial; return o; };
    const B = (o, ...k) => () => k.map(n => one(new T.MeshBasicMaterial({ toneMapped: false, ...o }), n)), S = (o, ...k) => () => k.map(n => one(new T.MeshStandardMaterial(o), n)), P = (o, ...k) => () => k.map(n => one(D3.mat('kit' + JSON.stringify(Object.keys(o)), { clearcoat: .7, ...o }, true), n)), D = { side: T.DoubleSide }, A = { transparent: true, depthWrite: false };
    D3.prep(() => D3.ball(), () => one(D3.ballMat('white'), 1), () => [one(D3.ballMat('gold'), 0), one(D3.ballMat('gold'), 1)], () => D3.hasGlove && D3.hasGlove() && D3.glove(1), () => D3.halo(), P({}, 0), P({}, 1), P({ map: tx }, 0), P({ map: tx }, 1), B({}, 0, 1), B({ vertexColors: true }, 0), B(A, 0, 1), B({ ...A, map: tx }, 0), B({ ...A, map: tx, ...D }, 0), B({ ...A, ...D }, 0), B({ toneMapped: true, ...A }, 0), S({}, 0, 1, 2), S({ vertexColors: true }, 0), () => one(D3.charMat(), 0), S({ map: tx }, 0, 2), S({ map: tx, ...A }, 0), S(A, 0), S({ map: tx, normalMap: tx }, 1, 2));
  }

  // ---------- 효과: 3D 색종이 · 불꽃 · 흙먼지 · 고리 ----------
  const FX = D3.fx = (() => {
    const COL = ['#ffd23f', '#ff3b6b', '#38e8ff', '#3fe07a', '#ffffff', '#ff8a1f', '#a77bff'].map(c => new T.Color(c)), N = 260, P = []; let conf, dots, bits, n = 0; const m4 = new T.Matrix4(), q = new T.Quaternion(), eu = new T.Euler(), sc = new T.Vector3(), ps = new T.Vector3(), cc = new T.Color();
    function mk() {
      if (conf) return; conf = new T.InstancedMesh(new T.PlaneGeometry(1, .55), new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .35, metalness: .25 }), N); dots = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({ toneMapped: false, transparent: true }), N);
      bits = new T.InstancedMesh(new T.BoxGeometry(1, .72, .86), new T.MeshStandardMaterial({ roughness: .4 }), N); bits.castShadow = true;
      for (const x of [conf, dots, bits]) { x.count = 0; x.frustumCulled = false; for (let i = 0; i < N; i++) x.setColorAt(i, COL[0]); (par || D3.root).add(x); }
    }
    let par = null;
    const add = p => { mk(); if (P.length > N * 1.6) P.shift(); P.push(Object.assign({ t: 0, life: 1, g: 0, drag: .97, rx: Math.random() * 6, ry: Math.random() * 6, rz: 0, vr: 6, k: 0, s: 4, c: COL[0], vz: 0, z: 30 }, p)); D3.wake(1); };
    const col = c => c instanceof T.Color ? c : new T.Color(c);
    return {
      COL, add, to(g) { par = g; if (conf) g.add(conf, dots, bits); },      // 다른 묶음(다른 단위 장면)에 띄우기
      // 처음 터지는 순간에 멈칫하지 않게: 보이지 않는 크기(0)로 한 번 그려 셰이더를 미리 만들어 둠
      warm() { mk(); sc.setScalar(0); for (const x of [conf, dots, bits]) { x.setMatrixAt(0, m4.compose(ps.set(0, 0, 0), q.identity(), sc)); x.instanceMatrix.needsUpdate = true; x.count = 1; } n = 1; },
      sparks(x, y, n = 18, cols, z = 30) { if (n > 7) D3.punch(.25 + Math.min(.6, n / 50)); for (let i = 0; i < n; i++) { const a = Math.random() * 7, b = Math.random() * 2 - 1, v = 160 + Math.random() * 330, r = Math.sqrt(1 - b * b); add({ x, y, z, vx: Math.cos(a) * r * v, vy: Math.sin(a) * r * v, vz: b * v * 1.3 + 60, g: 560, life: .45 + Math.random() * .45, s: 1.8 + Math.random() * 2.6, k: 1, c: col((cols || COL)[i % (cols || COL).length]) }); } },
      confetti(n = 90) { D3.punch(.7); for (let i = 0; i < n; i++) add({ x: L.cx + (Math.random() - .5) * 160, y: L.cy, z: 60 + Math.random() * 120, vx: (Math.random() - .5) * 640, vy: -380 - Math.random() * 520, vz: (Math.random() - .3) * 260, g: 780, drag: .965, life: 1.7 + Math.random() * 1.1, s: 7 + Math.random() * 6, k: 0, vr: 4 + Math.random() * 9, c: COL[i % COL.length] }); },
      dust(x, y, n = 8, c = '#d6a068', z = 10) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3; add({ x, y, z, vx: Math.cos(a) * (40 + Math.random() * 90), vy: -20 - Math.random() * 60, vz: Math.sin(a) * 90, g: 90, drag: .92, life: .4 + Math.random() * .35, s: 3 + Math.random() * 5, k: 1, a: .5, c: col(c) }); } },
      // 깨진 조각 (작은 상자)
      chunks(x, y, n = 8, c = '#ffffff', { z = 10, s = 5, v = 190, g = 720, life = .8 } = {}) { D3.punch(.35); const k = col(c); for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, w = v * (.35 + Math.random()); add({ x: x + (Math.random() - .5) * 14, y: y + (Math.random() - .5) * 8, z, vx: Math.cos(a) * w, vy: Math.sin(a) * w - 90, vz: 40 + Math.random() * 230, g, life: life * (.6 + Math.random() * .7), s: s * (.5 + Math.random() * .8), k: 2, vr: 5 + Math.random() * 12, c: k }); } },
      ring(x, y, c = '#ffd23f', z = 20) { D3.punch(.45); for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; add({ x, y, z, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, g: 0, drag: .93, life: .5, s: 3, k: 1, c: col(c) }); } },
      tick(dt) {
        if (!conf || (!P.length && !n)) return; let a = 0, b = 0, e = 0;
        for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; if ((p.t += dt) >= p.life) { P.splice(i, 1); continue; } const d = Math.pow(p.drag, dt * 60); p.vx *= d; p.vz *= d; p.vy = p.vy * d + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rx += p.vr * dt; p.ry += p.vr * .7 * dt; }
        for (const p of P) { const k = 1 - p.t / p.life, s = p.s * Math.min(1, k * 2.2); ps.set(p.x, -p.y, p.z); if (p.k === 2) { if (e >= N) continue; m4.compose(ps, q.setFromEuler(eu.set(p.rx, p.ry, 0)), sc.setScalar(s)); bits.setMatrixAt(e, m4); bits.setColorAt(e++, p.c); } else if (p.k) { if (b >= N) continue; m4.compose(ps, q.identity(), sc.setScalar(s)); dots.setMatrixAt(b, m4); dots.setColorAt(b++, p.c); } else { if (a >= N) continue; m4.compose(ps, q.setFromEuler(eu.set(p.rx, p.ry, 0)), sc.setScalar(s)); conf.setMatrixAt(a, m4); conf.setColorAt(a++, p.c); } }
        conf.count = a; dots.count = b; bits.count = e; n = a + b + e; for (const x of [conf, dots, bits]) { x.instanceMatrix.needsUpdate = true; x.instanceColor.needsUpdate = true; } if (n) D3.wake(.2);
      }
    };
  })();
})();
