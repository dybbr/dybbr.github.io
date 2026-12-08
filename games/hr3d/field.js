// [D37-01] 홈런 더비 3D — 야구장 만들기 (그림 파일 없이 코드로 그림: 잔디 줄무늬 · 흙 · 선 · 담장 · 관중석 · 조명탑 · 전광판)
//   좌표는 phys.js 와 같음: 홈 = (0,0,0), 투수 = (0,0,-18.44), 1루 = +X
//   look: 'night'(A 실사 야간) · 'day'(B 카툰 낮) · 'dusk'(C 해질녘)
(function () {
  'use strict';
  const T = THREE;
  const D2R = Math.PI / 180;
  const polar = (r, phi) => [r * Math.sin(phi * D2R), -r * Math.cos(phi * D2R)];   // φ: 0 = 가운데, + = 오른쪽(1루)
  const BASE = 27.43, B45 = BASE * Math.SQRT1_2, RUBBER = 18.44;

  function rngf(seed) { let s = seed >>> 0 || 7; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  // 관중석이 시작하는 거리 (φ 도): 페어 지역은 담장, 파울 지역은 선에서 15~20m 바깥, 홈 뒤는 17m
  function bowlDist(F, phi) {
    let a = Math.abs(phi); if (a > 180) a = 360 - a;
    if (a <= 45) return HR3P.fenceDist(F, phi);
    const k = [[45, F.line], [60, 60], [75, 36], [95, 26], [130, 20], [180, 17]];
    for (let i = 1; i < k.length; i++) if (a <= k[i][0]) { const f = (a - k[i - 1][0]) / (k[i][0] - k[i - 1][0]), s = f * f * (3 - 2 * f); return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * s; }
    return 17;
  }

  // ---------- 구장 3종 (12-08 하코 요청): 일반 · 돔 · 바다 ----------
  const DEPTH = 42, ROWS = 14;                                  // 관중석 깊이 · 줄 수
  const DOME = { ax: 0, az: -55, apex: 62 };                     // 돔 지붕 꼭대기 (홈 기준 x · z, 높이 62m = 도쿄돔 수준). 높이 뜬 공이 가끔 맞음
  const SEA = { a: -11, b: 47, wa: 11, deck: 7, y: -1.6 };       // 바다: φ a~b 는 땅 대신 물, wa~b 는 담장 뒤 산책 데크 + 바다 (공이 빠지는 곳)
  const rimTop = F => F.wall + DEPTH * F.standSlope + 10;        // 관중석 뒷벽 꼭대기 = 돔 가장자리 높이
  //   지붕 단면: 가장자리(관중석 뒷벽 꼭대기, 울퉁불퉁한 관중석 모양)에서 위로 갈수록 둥근 모양으로 바뀌며 꼭대기까지 (타원 단면)
  //   꼭짓점 = A + 방향 × cosθ × R(θ), 높이 = 가장자리 + H × sinθ, R(θ) = 관중석 거리 D → 매끈한 거리 Ds 로 차츰
  const domeW = th => { const u = th / (Math.PI / 2); return u * u * (3 - 2 * u); };
  function domeTable(F) {
    if (F._dome) return F._dome;
    const pts = [];
    for (let phi = -150; phi < 210; phi += 2) { const [x, z] = polar(bowlDist(F, phi) + DEPTH + 2.6, phi); pts.push({ phi, x, z, psi: Math.atan2(x - DOME.ax, z - DOME.az), D: Math.hypot(x - DOME.ax, z - DOME.az) }); }
    const N = pts.length, Dm = pts.reduce((a, e) => a + e.D, 0) / N;
    pts.forEach((e, i) => { let s = 0; for (let k = -10; k <= 10; k++) s += pts[(i + k + N) % N].D; e.Ds = 0.45 * s / 21 + 0.55 * Dm; });
    return (F._dome = { pts, tab: pts.slice().sort((a, b) => a.psi - b.psi), rim: rimTop(F) });
  }
  function domeRoofAt(F, x, z) {
    const D0 = domeTable(F), tab = D0.tab, psi = Math.atan2(x - DOME.ax, z - DOME.az), d = Math.hypot(x - DOME.ax, z - DOME.az);
    const i = tab.findIndex(e => e.psi > psi), a = tab[i <= 0 ? tab.length - 1 : i - 1], b = tab[i <= 0 ? 0 : i];
    let pa = a.psi, pb = b.psi, q = psi; if (pb < pa) { pb += 2 * Math.PI; if (q < pa) q += 2 * Math.PI; }
    const f = pb > pa ? (q - pa) / (pb - pa) : 0, D = a.D + (b.D - a.D) * f, Ds = a.Ds + (b.Ds - a.Ds) * f;
    if (d >= D) return D0.rim;
    let lo = 0, hi = Math.PI / 2; for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2, w = domeW(m); if (Math.cos(m) * (D + (Ds - D) * w) > d) lo = m; else hi = m; }
    return D0.rim + (DOME.apex - D0.rim) * Math.sin((lo + hi) / 2);
  }
  // 물리(phys.js batted)에 구장 모양 알려 주기: roof(x,z) = 지붕 높이, surf(φ,r,담장거리) = 담장 너머 바닥 높이(바다는 물 높이)
  //   일반 구장은 아무것도 안 붙임 → 예전과 똑같이 계산 (팀 순위 공정)
  function parkPhys(park, F) {
    F.park = park;
    if (park === 'dome') F.roof = (x, z) => domeRoofAt(F, x, z) - 0.06;
    if (park === 'sea') F.surf = (phi, r, fd) => (phi >= SEA.wa && phi <= SEA.b) ? (r < fd + SEA.deck ? 0.04 : SEA.y + 0.04) : null;
    return F;
  }

  // ---------- 잔디 결 (작은 노멀맵, 촘촘히 반복) ----------
  function detailNormal(seed) {
    const N = 256, c = canvas(N, N), g = c.getContext('2d'), r = rngf(seed);
    const h = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) h[i] = r();
    for (let pass = 0; pass < 2; pass++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; h[i] = (h[i] * 2 + h[y * N + (x + 1) % N] + h[((y + 1) % N) * N + x]) / 4; }
    const im = g.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
      const nx = -dx * 6, ny = -dy * 6, nz = 1, l = Math.hypot(nx, ny, nz);
      im.data[i * 4] = (nx / l * 0.5 + 0.5) * 255; im.data[i * 4 + 1] = (ny / l * 0.5 + 0.5) * 255; im.data[i * 4 + 2] = (nz / l * 0.5 + 0.5) * 255; im.data[i * 4 + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }

  // ---------- 땅 그림 (잔디 · 내야 흙 · 워닝 트랙의 색과 큰 무늬) ----------
  //   그림 한 장이 x -110~110, z -132~20 을 덮음. 같은 모양을 '어느 땅인지' 그림(mask: 빨강 = 흙, 초록 = 워닝 트랙)에도 그림
  //   → 셰이더가 mask 를 보고 가까이서 보이는 실사 결(잔디 잎 · 흙 알갱이 · 자갈)을 얹음 (groundDetail)
  //   잔디 깎은 줄무늬는 셰이더가 그림 (보는 방향에 따라 밝고 어두운 줄이 바뀜)
  const GX0 = -110, GX1 = 110, GZ0 = -132, GZ1 = 20;
  function groundTexture(F, P, maxAniso, sea) {
    const W = 2048, H = Math.round(W * (GZ1 - GZ0) / (GX1 - GX0));
    const c = canvas(W, H), g = c.getContext('2d');
    const MW = 1024, MH = Math.round(H * MW / W), mc = canvas(MW, MH), mg = mc.getContext('2d');
    mg.fillStyle = '#000'; mg.fillRect(0, 0, MW, MH); mg.scale(MW / W, MH / H);
    const sx = W / (GX1 - GX0), sz = H / (GZ1 - GZ0);
    const X = x => (x - GX0) * sx, Z = z => (z - GZ0) * sz;
    const r = rngf(11);
    // 같은 모양을 두 그림에: col = 색 그림, mcol = mask (없으면 색 그림만)
    const both = (path, col, mcol, clip) => { for (const [ctx, cc] of [[g, col], [mg, mcol]]) { if (!cc) continue; ctx.save(); if (clip) { ctx.beginPath(); clip(ctx); ctx.clip(); } ctx.fillStyle = cc; ctx.beginPath(); path(ctx); ctx.fill(); ctx.restore(); } };
    const blob = (x, y, rr, col) => { const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); };
    // 잔디 바탕 + 크고 작은 얼룩 (물 준 곳 · 마른 곳)
    g.fillStyle = P.grass; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 420; i++) { const rr = (12 + r() * 110) * (i < 60 ? 2.2 : 1); blob(r() * W, r() * H, rr, r() < .55 ? `rgba(0,20,0,${.04 + r() * .05})` : `rgba(255,255,200,${.025 + r() * .035})`); }
    // 잔 알갱이 (10~30cm): 중간 거리에서 잔디가 매끈한 판처럼 보이지 않게
    for (let i = 0; i < 160000; i++) { const v = r(); g.fillStyle = v < .45 ? 'rgba(0,25,0,.09)' : v < .8 ? 'rgba(200,230,120,.06)' : 'rgba(20,60,40,.08)'; g.fillRect(r() * W, r() * H, 1 + r() * 2.2, 1 + r() * 2.2); }
    // 수비수가 서는 자리 · 내야 가장자리 잔디가 닳아 살짝 누런 곳
    for (const [rr, ph, n] of [[88, -30, 26], [96, 0, 26], [88, 30, 26], [38, -20, 14], [38, 22, 14], [36, -38, 10], [36, 38, 10]]) for (let i = 0; i < n; i++) {
      const [x, z] = polar(rr + (r() - .5) * 9, ph + (r() - .5) * 9); blob(X(x), Z(z), (0.6 + r() * 1.8) * sx, `rgba(170,150,70,${.05 + r() * .06})`);
    }
    // 내야 흙: 마운드에서 29m 원 ∩ 페어 지역 부채꼴
    const wedge = ctx => { ctx.moveTo(X(0), Z(0)); const [x1, z1] = polar(60, -45), [x2, z2] = polar(60, 45); ctx.lineTo(X(x1), Z(z1)); ctx.lineTo(X(0), Z(-80)); ctx.lineTo(X(x2), Z(z2)); ctx.closePath(); };
    const arcIn = ctx => ctx.arc(X(0), Z(-RUBBER), 28.96 * sx, 0, Math.PI * 2);
    both(arcIn, P.dirt, '#f00', wedge);
    // 흙 가장자리 = 물 뿌려 조금 짙음 (잔디와 닿는 띠)
    g.save(); g.beginPath(); wedge(g); g.clip(); g.beginPath(); arcIn(g); g.clip();
    { const gr = g.createRadialGradient(X(0), Z(-RUBBER), 25.2 * sx, X(0), Z(-RUBBER), 28.96 * sx); gr.addColorStop(0, 'rgba(60,25,10,0)'); gr.addColorStop(1, 'rgba(60,25,10,.22)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    // 흙 고르기(드래그) 자국: 마운드 둘레 동심원 · 아주 옅게
    g.lineWidth = 0.18 * sx;
    for (let k = 0; k < 34; k++) { const rr = 9 + k * 0.62; g.strokeStyle = k % 2 ? 'rgba(255,230,200,.05)' : 'rgba(40,15,0,.06)'; g.beginPath(); g.arc(X(0), Z(-RUBBER), rr * sx, 0, Math.PI * 2); g.stroke(); }
    // 베이스 사이 주로(달리는 길) — 밟혀서 밝고 단단해 보임 · 유격수/2루수 자리 스파이크 자국
    g.lineCap = 'round';
    for (const [a, b] of [[[B45, -B45], [0, -2 * B45]], [[0, -2 * B45], [-B45, -B45]]]) { g.strokeStyle = 'rgba(255,225,190,.09)'; g.lineWidth = 1.1 * sx; g.beginPath(); g.moveTo(X(a[0]), Z(a[1])); g.lineTo(X(b[0]), Z(b[1])); g.stroke(); }
    for (const [x0, z0, n] of [[-9, -34, 60], [9, -34, 60], [B45 - 1, -B45 - 2.5, 40], [-B45 + 1, -B45 - 2.5, 40], [0, -2 * B45 + 2, 40]]) for (let i = 0; i < n; i++) {
      g.fillStyle = r() < .6 ? 'rgba(50,20,5,.13)' : 'rgba(255,230,200,.07)'; g.beginPath(); g.ellipse(X(x0 + (r() - .5) * 5), Z(z0 + (r() - .5) * 4), (0.08 + r() * 0.1) * sx, (0.14 + r() * 0.12) * sx, r() * 3, 0, 7); g.fill();
    }
    g.restore();
    // 안쪽 잔디 (네모 다이아몬드를 1.3m 안으로 줄임)
    const inset = 1.3, d = B45 - inset * Math.SQRT2;
    const dia = ctx => { ctx.moveTo(X(0), Z(-inset * Math.SQRT2)); ctx.lineTo(X(d), Z(-B45)); ctx.lineTo(X(0), Z(-2 * B45 + inset * Math.SQRT2)); ctx.lineTo(X(-d), Z(-B45)); ctx.closePath(); };
    both(dia, P.grass, '#000');
    g.save(); g.beginPath(); dia(g); g.clip(); for (let i = 0; i < 40; i++) blob(X((r() - .5) * 30), Z(-B45 + (r() - .5) * 30), (1 + r() * 5) * sx, r() < .5 ? 'rgba(0,20,0,.06)' : 'rgba(255,255,200,.04)'); g.restore();
    // 흙 동그라미: 홈(4m) · 마운드(2.74m) · 1·3루(2.9m)
    const circ = (x, z, rr) => both(ctx => ctx.arc(X(x), Z(z), rr * sx, 0, Math.PI * 2), P.dirt, '#f00');
    circ(0, 0, 3.96); circ(0, -17.98, 2.74); circ(B45, -B45, 2.9); circ(-B45, -B45, 2.9);
    // 워닝 트랙
    const trackPath = ctx => {
      for (let phi = -47; phi <= 47; phi += 1) { const [x, z] = polar(HR3P.fenceDist(F, Math.max(-45, Math.min(45, phi))) + 0.6, phi); phi === -47 ? ctx.moveTo(X(x), Z(z)) : ctx.lineTo(X(x), Z(z)); }
      for (let phi = 47; phi >= -47; phi -= 1) { const [x, z] = polar(HR3P.fenceDist(F, Math.max(-45, Math.min(45, phi))) - 4.6, phi); ctx.lineTo(X(x), Z(z)); }
      ctx.closePath();
    };
    both(trackPath, P.track, '#0f0');
    g.save(); g.beginPath(); trackPath(g); g.clip(); for (let i = 0; i < 260; i++) { const ph = (r() - .5) * 92, [x, z] = polar(HR3P.fenceDist(F, Math.max(-45, Math.min(45, ph))) - 2 + (r() - .5) * 4, ph); blob(X(x), Z(z), (0.8 + r() * 3) * sx, r() < .5 ? 'rgba(0,0,0,.08)' : 'rgba(255,220,190,.05)'); } g.restore();
    // 흙 · 트랙 잔 알갱이 (mask 가 흙인 곳만)
    { const gc = canvas(W, H), gg = gc.getContext('2d'); gg.drawImage(mc, 0, 0, W, H);
      const md = gg.getImageData(0, 0, W, H).data;
      for (let i = 0; i < 120000; i++) { const x = (r() * W) | 0, y = (r() * H) | 0, k = (y * W + x) * 4; if (md[k] < 128 && md[k + 1] < 128) continue; g.fillStyle = r() < .55 ? 'rgba(40,15,0,.10)' : 'rgba(255,235,205,.07)'; g.fillRect(x, y, 1 + r() * 1.6, 1 + r() * 1.6); } }
    if (sea) { // 바다 구장: 담장 바로 뒤부터 땅을 도려냄 (투명 → 아래 바다가 보임)
      g.globalCompositeOperation = 'destination-out'; g.beginPath();
      for (let phi = SEA.a; phi <= SEA.b + 1e-6; phi += 0.5) { const [x, z] = polar(HR3P.fenceDist(F, Math.min(45, phi)) + 0.4, phi); phi === SEA.a ? g.moveTo(X(x), Z(z)) : g.lineTo(X(x), Z(z)); }
      for (let phi = SEA.b; phi >= SEA.a - 1e-6; phi -= 1) { const [x, z] = polar(420, phi); g.lineTo(X(x), Z(z)); }
      g.closePath(); g.fill();
      // 관중석 바깥 땅도 비움 (바다 쪽 카메라에서 구장 밖 잔디가 떠 보이지 않게, 아래 어두운 땅이 보임)
      g.beginPath(); g.rect(0, 0, W, H); for (let phi = -180; phi <= 180; phi += 2) { const [x, z] = polar(bowlDist(F, phi) + 3, phi); phi === -180 ? g.moveTo(X(x), Z(z)) : g.lineTo(X(x), Z(z)); } g.closePath();
      g.fill('evenodd'); g.globalCompositeOperation = 'source-over';
    }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = maxAniso;
    const m = new T.CanvasTexture(mc); m.colorSpace = T.NoColorSpace;
    return { map: t, mask: m };
  }

  // ---------- 실사 바닥 결 (12-08 7차) ----------
  //   사진 타일 3장(잔디 잎 · 내야 흙 · 워닝 트랙 자갈, 힉스필드 → dev/make_ground_tex.py)은 '평균 대비 밝기 비율'(0.5 = 그대로)
  //   → 큰 그림의 색은 그대로 두고 결만 곱함. 두 크기로 겹쳐 반복 무늬를 감추고, 결의 밝기로 살짝 울퉁불퉁(빛 받는 면)도 줌
  const GD = { tGr: { value: null }, tCl: { value: null }, tTr: { value: null } };
  function loadGroundDetail(base, aniso) {
    const ph = new T.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); ph.needsUpdate = true;
    for (const [k, f] of [['tGr', 'grass'], ['tCl', 'clay'], ['tTr', 'track']]) {
      GD[k].value = ph;
      new T.TextureLoader().load(base + `assets/ground_${f}.jpg?v=1`, t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = aniso; t.colorSpace = T.NoColorSpace; GD[k].value = t; }, undefined, () => {});
    }
  }
  // o: { mask, w: [잔디, 흙, 트랙] (mask 없을 때), stripe: 줄무늬 세기, amt: 결 세기, bump: 울퉁불퉁 세기 }
  function groundDetail(mat, o) {
    const U = Object.assign({}, GD, {
      tGMask: { value: o.mask || GD.tCl.value }, uGMaskOn: { value: o.mask ? 1 : 0 }, uGMx: { value: new T.Vector4(GX0, GZ0, 1 / (GX1 - GX0), 1 / (GZ1 - GZ0)) }, uGInf: { value: o.inf ? 1 : 0 },
      uGW: { value: new T.Vector3(...(o.w || [1, 0, 0])) }, uGStripe: { value: o.stripe || 0 }, uGAmt: { value: o.amt == null ? 1 : o.amt }, uGBump: { value: o.bump || 0 },
    });
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vGW;
uniform sampler2D tGr, tCl, tTr, tGMask; uniform float uGMaskOn, uGStripe, uGAmt, uGBump, uGInf; uniform vec4 uGMx; uniform vec3 uGW;
float gdH;
// 12-08 마무리: 내야 흙 모양을 수식으로 (음수 = 흙 안) — 그림(10cm 한 칸)으로는 잔디 경계가 뭉개져서, 가까이서도 칼로 자른 듯 또렷하게
//   (마운드 중심 29m 원 ∩ 페어 지역) − 안쪽 잔디 다이아몬드 ∪ 홈 · 마운드 · 1 · 3루 흙 동그라미  (groundTexture 와 같은 모양)
float gdHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gdNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gdHash(i), gdHash(i + vec2(1.0, 0.0)), f.x), mix(gdHash(i + vec2(0.0, 1.0)), gdHash(i + vec2(1.0, 1.0)), f.x), f.y); }
float gdInf(vec2 p) {
  float d = max(length(p - vec2(0.0, -${RUBBER.toFixed(4)})) - 28.96, (abs(p.x) + p.y) * 0.70710678);
  vec2 q = vec2(p.x, p.y + ${B45.toFixed(4)});
  d = max(d, -(max(abs(q.x + q.y), abs(q.y - q.x)) * 0.70710678 - ${((B45 - 1.3 * Math.SQRT2) * Math.SQRT1_2).toFixed(4)}));
  d = min(d, length(p) - 3.96); d = min(d, length(p - vec2(0.0, -17.98)) - 2.74);
  d = min(d, length(p - vec2(${B45.toFixed(4)}, -${B45.toFixed(4)})) - 2.9); d = min(d, length(p - vec2(-${B45.toFixed(4)}, -${B45.toFixed(4)})) - 2.9);
  return d;
}
// 같은 사진을 세 크기(가까이 · 중간 · 멀리)로 돌려 겹쳐 곱함 → 반복이 안 보이고, 멀리서도 잔디 뭉치 · 흙 얼룩 결이 남음
vec3 gdT(sampler2D t, vec2 p, vec3 s, vec2 k) {
  const mat2 R1 = mat2(0.8, 0.6, -0.6, 0.8), R2 = mat2(-0.28, 0.96, -0.96, -0.28);
  return texture2D(t, p * s.x).rgb * 2.0 * mix(vec3(1.0), texture2D(t, R1 * p * s.y + 0.37).rgb * 2.0, k.x) * mix(vec3(1.0), texture2D(t, R2 * p * s.z + 0.71).rgb * 2.0, k.y);
}
vec3 gdPerturb(vec3 sp, vec3 sn, vec2 dH, float fd) {
  vec3 sX = normalize(dFdx(sp)), sY = normalize(dFdy(sp));
  vec3 R1 = cross(sY, sn), R2 = cross(sn, sX); float det = dot(sX, R1) * fd;
  return normalize(abs(det) * sn - sign(det) * (dH.x * R1 + dH.y * R2));
}`)
        .replace('#include <map_fragment>', `#include <map_fragment>
{
  vec2 wp = vGW.xz;
  vec2 mk = smoothstep(0.3, 0.7, texture2D(tGMask, vec2((wp.x - uGMx.x) * uGMx.z, 1.0 - (wp.y - uGMx.y) * uGMx.w)).rg);
  vec3 wt = mix(uGW, vec3(max(0.0, 1.0 - mk.r - mk.g), mk.r, mk.g), uGMaskOn);
#ifdef USE_MAP
  if (uGInf > 0.5 && abs(wp.x) < 46.0 && wp.y > -52.0 && wp.y < 8.0) {
    float d = gdInf(wp) + (gdNoise(wp * 6.0) - 0.5) * 0.035 + (gdNoise(wp * 23.0) - 0.5) * 0.012;   // 잔디 끝이 들쭉날쭉
    if (abs(d) < 0.45) {
      vec2 e = vec2(0.05, 0.0), gn = normalize(vec2(gdInf(wp + e.xy) - gdInf(wp - e.xy), gdInf(wp + e.yx) - gdInf(wp - e.yx)) + 1e-5);
      // 경계에서 30cm 떨어진 곳의 색(잔디 쪽 · 흙 쪽)을 가져와 또렷하게 나눔
      vec2 pg = wp + gn * 0.32, pd = wp - gn * 0.32;
      vec3 cg = texture2D(map, vec2((pg.x - uGMx.x) * uGMx.z, 1.0 - (pg.y - uGMx.y) * uGMx.w)).rgb;
      vec3 cd = texture2D(map, vec2((pd.x - uGMx.x) * uGMx.z, 1.0 - (pd.y - uGMx.y) * uGMx.w)).rgb;
      float aa = fwidth(d) * 0.8 + 0.003, k = 1.0 - smoothstep(-aa, aa, d);   // 1 = 흙
      float lip = k * (1.0 - smoothstep(0.0, 0.07, -d)), tuft = (1.0 - k) * (1.0 - smoothstep(0.0, 0.05, d));
      diffuseColor.rgb = mix(cg * (1.0 + 0.1 * tuft), cd * (1.0 - 0.32 * lip), k);   // 흙 쪽 끝 = 잔디 턱 그늘 · 잔디 끝 = 살짝 밝음
      wt = mix(wt, vec3(1.0 - k, k, 0.0), 1.0 - smoothstep(0.3, 0.45, abs(d)));
    }
  }
#endif
  vec3 det = wt.x * gdT(tGr, wp, vec3(1.55, 0.29, 0.055), vec2(0.6, 0.55)) + wt.y * gdT(tCl, wp, vec3(0.62, 0.15, 0.035), vec2(0.5, 0.4)) + wt.z * gdT(tTr, wp, vec3(1.05, 0.21, 0.05), vec2(0.5, 0.4));
  gdH = dot(det, vec3(0.3, 0.59, 0.11));
  diffuseColor.rgb *= mix(vec3(1.0), det, uGAmt);
  vec2 vd = normalize(wp - cameraPosition.xz + vec2(1e-3));
  float a1 = sin(3.14159265 * (wp.x + wp.y) * 0.15372), a2 = sin(3.14159265 * (wp.x - wp.y) * 0.15372);
  float s1 = clamp(a1 / (fwidth(a1) * 1.5 + 1e-3), -1.0, 1.0), s2 = clamp(a2 / (fwidth(a2) * 1.5 + 1e-3), -1.0, 1.0);
  float k1 = 0.45 + 0.55 * dot(vd, vec2(-0.7071, -0.7071)), k2 = 0.45 + 0.55 * dot(vd, vec2(0.7071, -0.7071));
  diffuseColor.rgb *= 1.0 + uGStripe * wt.x * (s1 * k1 - s2 * k2) * 0.5;
}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  vec2 dH = vec2(dFdx(gdH), dFdy(gdH)) * uGBump * (1.0 - smoothstep(5.0, 40.0, distance(cameraPosition, vGW)));
  normal = gdPerturb(-vViewPosition, normal, dH, faceDirection);
}`);
    };
    mat.customProgramCacheKey = () => 'hr3-ground';
    return mat;
  }

  // ---------- 분필 (12-08 마무리): 페인트처럼 매끈한 흰 띠 → 가루가 뭉치고 흩어진 분필 선 ----------
  //   chalkStroke: 캔버스에 분필 선 긋기 (알갱이 · 옆으로 흩어진 가루 · 군데군데 옅음). w = 선 굵기(px)
  function chalkStroke(g, x1, y1, x2, y2, w, r, k) {
    const L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L, nx = -uy, ny = ux, n = Math.ceil(L * w * 0.55 * (k || 1));
    g.save(); g.lineCap = 'butt'; g.strokeStyle = 'rgba(250,250,246,.5)'; g.lineWidth = w * 0.86; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    for (let i = 0; i < n; i++) { const t = r() * L, inC = r() < 0.84, o = inC ? (r() - .5) * w : (r() < .5 ? -1 : 1) * (w / 2 + r() * w * 0.55), a = inC ? 0.25 + r() * 0.5 : 0.06 + r() * 0.16;
      g.fillStyle = `rgba(252,252,248,${a})`; const sz = 0.6 + r() * w * 0.16; g.fillRect(x1 + ux * t + nx * o - sz / 2, y1 + uy * t + ny * o - sz / 2, sz, sz); }
    g.restore();
  }
  function chalkTex() {   // 파울선 · 코치 박스용 (가로 64 = 0.14m: 가운데 0.1m 분필 + 양옆 가루, 세로 1024 = 3m 반복)
    const W = 64, H = 1024, c = canvas(W, H), g = c.getContext('2d'), r = rngf(17);
    chalkStroke(g, W / 2, -8, W / 2, H + 8, 46, r, 1.6);
    g.globalCompositeOperation = 'destination-out';   // 밟히고 닳아 옅은 곳
    for (let i = 0; i < 7; i++) { const y = r() * H, rr = 10 + r() * 30, gr = g.createRadialGradient(W / 2 + (r() - .5) * 34, y, 0, W / 2, y, rr); gr.addColorStop(0, `rgba(0,0,0,${0.15 + r() * 0.3})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, y - rr, W, rr * 2); }
    g.globalCompositeOperation = 'source-over';
    const t = new T.CanvasTexture(c); t.wrapS = T.ClampToEdgeWrapping; t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.colorSpace = T.SRGBColorSpace; return t;
  }
  // 흰 판(홈플레이트 · 투수판) 위 흙먼지: 가장자리일수록 많고, 스파이크로 끌린 자국
  function dustTex(seed) {
    const N = 256, c = canvas(N, N), g = c.getContext('2d'), r = rngf(seed);
    g.fillStyle = '#f7f7f3'; g.fillRect(0, 0, N, N);
    { const gr = g.createRadialGradient(N / 2, N / 2, N * 0.18, N / 2, N / 2, N * 0.72); gr.addColorStop(0, 'rgba(190,140,100,0)'); gr.addColorStop(1, 'rgba(190,140,100,.16)'); g.fillStyle = gr; g.fillRect(0, 0, N, N); }   // 가장자리 흙 막
    for (let i = 0; i < 14000; i++) { const x = r() * N, y = r() * N, e = Math.min(x, y, N - x, N - y) / (N / 2); if (r() > Math.pow(1 - e, 2.6) * 0.9 + 0.06) continue;
      g.fillStyle = `rgba(${150 + r() * 40 | 0},${88 + r() * 30 | 0},${52 + r() * 20 | 0},${0.07 + r() * 0.22})`; g.fillRect(x, y, 1 + r() * 3, 1 + r() * 3); }
    g.lineCap = 'round'; for (let i = 0; i < 7; i++) { const x = r() * N, y = r() * N, a = r() * 6.28, l = 20 + r() * 60; g.strokeStyle = `rgba(140,90,55,${0.06 + r() * 0.08})`; g.lineWidth = 1 + r() * 2.5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5 + 6, y + Math.sin(a) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.03})`; g.fillRect(r() * N, r() * N, 1, 1); }   // 고무 결
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  // 파인 자국 (발 구멍 · 착지 자리): 가운데 짙고 축축 · 둘레는 파낸 흙이 쌓여 밝음 · 흙덩이
  function digHole(g, x, y, rx, ry, rot, r, deep) {
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, ry / rx);
    let gr = g.createRadialGradient(0, 0, rx * 0.75, 0, 0, rx * 1.45); gr.addColorStop(0, 'rgba(255,225,190,0)'); gr.addColorStop(0.5, `rgba(255,225,190,${0.16 * deep})`); gr.addColorStop(1, 'rgba(255,225,190,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx * 1.45, 0, 7); g.fill();
    gr = g.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, `rgba(70,28,10,${0.5 * deep})`); gr.addColorStop(0.6, `rgba(90,40,15,${0.34 * deep})`); gr.addColorStop(1, 'rgba(90,40,15,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, 7); g.fill();
    g.restore();
    for (let i = 0; i < 34 * deep; i++) { const a = r() * 6.28, d = (0.9 + r() * 0.7) * rx; g.fillStyle = r() < .5 ? 'rgba(255,230,200,.26)' : 'rgba(60,25,8,.24)'; g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * ry / rx, 1 + r() * 3.2, 1 + r() * 2.4, r() * 3, 0, 7); g.fill(); }
  }

  // 홈 근처 고해상도 덧그림 (카메라가 가까워서) — 10m × 10m, 1cm = 1칸
  //   12-08 마무리: 동그라미 끝은 땅 셰이더가 칼처럼 또렷하게(gdInf) → 여기선 안쪽만. 분필 선 · 타자 발 구멍 · 지워진 선 · 포수 자리
  function homeTexture(P, maxAniso) {
    const N = 1024, c = canvas(N, N), g = c.getContext('2d'), s = N / 10, r = rngf(5);
    const X = x => (x + 5) * s, Z = z => (z + 5) * s;
    g.fillStyle = P.dirt; g.beginPath(); g.arc(X(0), Z(0), 3.93 * s, 0, Math.PI * 2); g.fill();
    g.save(); g.beginPath(); g.arc(X(0), Z(0), 3.93 * s, 0, Math.PI * 2); g.clip();
    { const gr = g.createRadialGradient(X(0), Z(0), 3.2 * s, X(0), Z(0), 3.95 * s); gr.addColorStop(0, 'rgba(60,25,10,0)'); gr.addColorStop(1, 'rgba(60,25,10,.16)'); g.fillStyle = gr; g.fillRect(0, 0, N, N); }   // 가장자리는 물 뿌려 조금 짙음
    for (let i = 0; i < 30000; i++) { g.fillStyle = r() < .5 ? 'rgba(0,0,0,.09)' : 'rgba(255,240,220,.06)'; g.fillRect(r() * N, r() * N, 1 + r() * 2, 1 + r() * 2); }
    // 갈퀴로 고른 결 (홈 둘레 둥글게, 아주 옅게)
    g.lineWidth = 2; for (let k = 0; k < 40; k++) { const rr = (1.0 + k * 0.07) * s; g.strokeStyle = k % 2 ? 'rgba(255,230,200,.045)' : 'rgba(40,15,0,.05)'; g.beginPath(); g.arc(X(0), Z(0.2), rr, Math.PI * 0.15, Math.PI * 0.85, true); g.stroke(); }
    // 홈플레이트 둘레: 밟혀 단단하고 조금 짙음
    { const gr = g.createRadialGradient(X(0), Z(0), 0.2 * s, X(0), Z(0), 0.75 * s); gr.addColorStop(0, 'rgba(70,30,10,.16)'); gr.addColorStop(1, 'rgba(70,30,10,0)'); g.fillStyle = gr; g.fillRect(0, 0, N, N); }
    // 분필 선: 타석 2개(1.22 × 1.83m, 판에서 15cm) · 포수석
    const W = 0.076 * s;
    for (const sgn of [-1, 1]) { const x0 = sgn > 0 ? 0.366 : -1.586, x1 = x0 + 1.22, z0 = -0.914, z1 = 0.914;
      chalkStroke(g, X(x0), Z(z0), X(x1), Z(z0), W, r); chalkStroke(g, X(x0), Z(z1), X(x1), Z(z1), W, r); chalkStroke(g, X(x0), Z(z0), X(x0), Z(z1), W, r); chalkStroke(g, X(x1), Z(z0), X(x1), Z(z1), W, r); }
    chalkStroke(g, X(-0.55), Z(1.0), X(-0.55), Z(2.6), W, r); chalkStroke(g, X(-0.55), Z(2.6), X(0.55), Z(2.6), W, r); chalkStroke(g, X(0.55), Z(2.6), X(0.55), Z(1.0), W, r);
    // 발 구멍: 오른손 타자 타석(왼쪽)이 더 깊게 — 뒷발(포수 쪽) · 앞발 디딤 자리, 왼손 타석도 조금
    for (const [x, z, rx, ry, rot, dp] of [[-0.98, 0.34, 0.2, 0.13, 0.3, 1], [-0.92, -0.52, 0.22, 0.13, -0.2, 0.85], [-1.05, -0.05, 0.16, 0.1, 0, 0.35], [0.98, 0.34, 0.18, 0.12, -0.3, 0.6], [0.92, -0.5, 0.2, 0.12, 0.2, 0.5]])
      digHole(g, X(x), Z(z), rx * s, ry * s, rot, r, dp);
    // 타석 선이 발에 밟혀 지워짐 (흙색으로 덮음): 안쪽 선 앞쪽 · 뒤쪽 선
    for (const [x, z, rr, a] of [[-0.366, -0.4, 0.2, 0.75], [-0.366, 0.3, 0.16, 0.6], [-1.0, 0.914, 0.22, 0.55], [-0.9, -0.914, 0.18, 0.5], [0.366, -0.35, 0.14, 0.45], [1.0, 0.914, 0.15, 0.4], [-0.2, 1.0, 0.25, 0.35], [0.25, 1.0, 0.2, 0.3]]) {
      const gr = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), rr * s); gr.addColorStop(0, `rgba(${parseInt(P.dirt.slice(1, 3), 16)},${parseInt(P.dirt.slice(3, 5), 16)},${parseInt(P.dirt.slice(5, 7), 16)},${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, N, N);
      for (let i = 0; i < 60; i++) { const ang = r() * 6.28, d = r() * rr * s; g.fillStyle = r() < .5 ? 'rgba(80,35,12,.18)' : 'rgba(255,228,195,.12)'; g.fillRect(X(x) + Math.cos(ang) * d, Z(z) + Math.sin(ang) * d, 1 + r() * 3, 1 + r() * 3); }
    }
    // 포수 발자국 (쪼그려 앉는 자리)
    for (const sgn of [-1, 1]) digHole(g, X(sgn * 0.3), Z(1.55), 0.13 * s, 0.09 * s, 0, r, 0.45);
    g.restore();
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = maxAniso; return t;
  }
  // 마운드 그림 (위에서 본 5.48m 정사각형을 마운드에 바로 씌움): 투수판 앞 디딤 구멍 · 앞발 착지 구멍 · 끌린 자국 · 갈퀴 결
  function moundTexture(P) {
    const N = 512, c = canvas(N, N), g = c.getContext('2d'), s = N / 5.48, r = rngf(23), X = x => (x + 2.74) * s, Z = z => (z + 2.74) * s;
    g.fillStyle = P.dirt; g.fillRect(0, 0, N, N);
    { const gr = g.createRadialGradient(X(0), Z(-0.2), 0.3 * s, X(0), Z(0), 2.74 * s); gr.addColorStop(0, 'rgba(255,215,180,.10)'); gr.addColorStop(0.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(60,25,8,.18)'); g.fillStyle = gr; g.fillRect(0, 0, N, N); }   // 꼭대기는 밝게 다진 흙 · 둘레는 짙게
    for (let i = 0; i < 16000; i++) { g.fillStyle = r() < .5 ? 'rgba(0,0,0,.08)' : 'rgba(255,240,220,.06)'; g.fillRect(r() * N, r() * N, 1 + r() * 1.6, 1 + r() * 1.6); }
    g.lineWidth = 1.2; for (let k = 0; k < 22; k++) { const rr = (1.0 + k * 0.08) * s; g.strokeStyle = k % 2 ? 'rgba(255,230,200,.05)' : 'rgba(40,15,0,.05)'; g.beginPath(); g.arc(X(0), Z(0), rr, 0, 7); g.stroke(); }
    // 투수판(로컬 z = -0.46) 앞 디딤 구멍 · 앞발 착지 자리(홈 쪽 1.1m) · 그 사이 끌린 자국
    digHole(g, X(0.08), Z(-0.28), 0.16 * s, 0.1 * s, 0, r, 0.9); digHole(g, X(-0.06), Z(1.08), 0.24 * s, 0.15 * s, 0.1, r, 1); digHole(g, X(0.18), Z(1.25), 0.14 * s, 0.09 * s, 0.4, r, 0.4);
    g.lineCap = 'round'; for (let i = 0; i < 5; i++) { g.strokeStyle = `rgba(70,30,10,${0.08 + r() * 0.08})`; g.lineWidth = 3 + r() * 4; g.beginPath(); g.moveTo(X(0.12 + (r() - .5) * 0.1), Z(-0.2)); g.quadraticCurveTo(X(0.1 + (r() - .5) * 0.2), Z(0.4), X(0.02 + (r() - .5) * 0.2), Z(0.85)); g.stroke(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }

  // ---------- 담장 광고판 그림 ----------
  function wallTexture(F, P, team) {
    const c = canvas(4096, 128), g = c.getContext('2d');
    g.fillStyle = P.wall; g.fillRect(0, 0, 4096, 128);
    const ads = [`${team.en} BASEBALL`, `${team.short} 야구부`, 'HOMERUN DERBY', '⚾ 파이팅!', `${team.en}`, '홈런 한 방!', 'SINCE 2026', `${team.short} 홈런왕`];
    const n = 16, w = 4096 / n;
    for (let i = 0; i < n; i++) {
      const x = i * w; g.fillStyle = i % 2 ? P.ad1 : P.ad2; g.fillRect(x + 4, 14, w - 8, 72);
      g.fillStyle = i % 2 ? P.adInk1 : P.adInk2; g.font = '900 38px "Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ads[i % ads.length], x + w / 2, 52, w - 24);
    }
    // 거리 표시 (아래 칸)
    g.fillStyle = '#fff'; g.font = '900 34px sans-serif'; g.textAlign = 'center';
    const marks = [[-45, F.line], [-22, Math.round(HR3P.fenceDist(F, -22))], [0, F.center], [22, Math.round(HR3P.fenceDist(F, 22))], [45, F.line]];
    for (const [phi, m] of marks) { const u = (phi + 45) / 90; g.fillText(m + 'm', Math.min(4060, Math.max(36, u * 4096)), 108); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  }

  // ---------- 관중 그림 (반복) ----------
  function crowdTexture(P, seed) {
    const W = 1024, H = 512, c = canvas(W, H), g = c.getContext('2d'), r = rngf(seed);
    g.fillStyle = P.seat; g.fillRect(0, 0, W, H);
    const rows = 12, cols = 32, rw = H / rows, cw = W / cols;
    for (let y = 0; y < rows; y++) {
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y * rw + rw * .78, W, rw * .22);
      for (let x = 0; x < cols; x++) {
        const px = x * cw + (y % 2) * cw * .5, py = y * rw;
        if (r() < P.full) {
          const shirt = P.shirts[(r() * P.shirts.length) | 0];
          g.fillStyle = shirt; g.fillRect(px + cw * .18, py + rw * .38, cw * .64, rw * .5);
          g.fillStyle = P.skins[(r() * P.skins.length) | 0]; g.beginPath(); g.arc(px + cw * .5, py + rw * .3, cw * .2, 0, 7); g.fill();
          if (r() < .3) { g.fillStyle = r() < .5 ? '#111' : shirt; g.fillRect(px + cw * .28, py + rw * .1, cw * .44, rw * .12); }
          if (r() < .12) { g.fillStyle = '#ffe9a0'; g.fillRect(px + cw * .72, py + rw * .05, cw * .12, rw * .32); } // 응원 막대
        } else { g.fillStyle = P.seat2; g.fillRect(px + cw * .15, py + rw * .45, cw * .7, rw * .35); }
      }
    }
    // 대비를 줄여 멀리서 「잡음」처럼 보이지 않게
    g.globalCompositeOperation = 'source-over'; g.fillStyle = P.crowdTint || 'rgba(20,24,48,.35)'; g.fillRect(0, 0, W, H);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
  }

  // ---------- 관중석 뒤 벽: 콘크리트 판 + 스카이박스 창(불빛) + LED 띠 전광판 ----------
  function facadeTex(look, team) {
    const W = 2048, H = 320, c = canvas(W, H), g = c.getContext('2d'), r = rngf(21), lit = look !== 'day';
    g.fillStyle = lit ? '#161a24' : '#9aa6b8'; g.fillRect(0, 0, W, H);
    // 콘크리트 판 줄눈 · 얼룩
    for (let x = 0; x < W; x += 128) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, 0, 3, H); }
    for (let i = 0; i < 600; i++) { g.fillStyle = `rgba(${r() > .5 ? '255,255,255' : '0,0,0'},.04)`; g.fillRect(r() * W, r() * H, 6 + r() * 30, 2 + r() * 8); }
    // LED 띠 (아래쪽): 팀 색 + 글자
    const ly = 18, lh = 46; g.fillStyle = '#05070c'; g.fillRect(0, ly - 4, W, lh + 8);
    const words = [`${(team && team.en) || 'DAEYEON'} BASEBALL`, 'HOMERUN DERBY', '대연초 야구부', 'GO! GO! DAEYEON', '홈런 한 방!'];
    let x = 10; g.font = '900 34px "Russo One","Noto Sans KR",sans-serif'; g.textBaseline = 'middle';
    for (let i = 0; x < W; i++) { const w = words[i % words.length], tw = g.measureText(w).width + 60; const bg = i % 2 ? '#c8102e' : '#0b2a6b'; g.fillStyle = bg; g.fillRect(x, ly, tw - 8, lh); g.fillStyle = i % 2 ? '#fff' : '#ffd23f'; g.fillText(w, x + 26, ly + lh / 2 + 1); x += tw; }
    // LED 점 무늬 (가까이서 LED 처럼)
    g.fillStyle = 'rgba(0,0,0,.28)'; for (let yy = ly; yy < ly + lh; yy += 3) g.fillRect(0, yy, W, 1); for (let xx = 0; xx < W; xx += 3) g.fillRect(xx, ly, 1, lh);
    // 스카이박스 창 두 줄 (밤 · 해 질 녘엔 따뜻한 불빛)
    for (const [wy, wh] of [[110, 70], [210, 60]]) for (let xx = 8; xx < W - 40; xx += 64) {
      const on = r() < (lit ? 0.78 : 0.0), warm = r();
      g.fillStyle = lit ? (on ? `rgb(${230 + warm * 25},${170 + warm * 50},${90 + warm * 60})` : '#20283a') : '#5c6b82'; g.fillRect(xx, wy, 54, wh);
      if (lit && on) { g.fillStyle = 'rgba(40,20,10,.55)'; for (let p = 0; p < 3; p++) if (r() < .6) { const px = xx + 6 + r() * 40; g.fillRect(px, wy + wh * .45, 8, wh * .55); g.beginPath(); g.arc(px + 4, wy + wh * .38, 5, 0, 7); g.fill(); } }
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(xx, wy, 54, 4); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(xx + 26, wy, 2, wh);
    }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.anisotropy = 8; return t;
  }

  // ---------- 하늘 ----------
  function skyDome(P) {
    const geo = new T.SphereGeometry(900, 32, 16);
    const mat = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new T.Color(P.skyTop) }, mid: { value: new T.Color(P.skyMid) }, hor: { value: new T.Color(P.skyHor) }, sun: { value: new T.Vector3(...(P.sunDir || [0, 1, 0])).normalize() }, sunCol: { value: new T.Color(P.sunGlow || '#000') } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top, mid, hor, sun, sunCol; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0.18 ? mix(mid, top, smoothstep(0.18, 0.75, h)) : mix(hor, mid, smoothstep(-0.02, 0.18, h)); float s = max(dot(vP, sun), 0.0); c += sunCol * (pow(s, 64.0) * 1.5 + pow(s, 6.0) * 0.35); gl_FragColor = vec4(c, 1.0); }',
    });
    const m = new T.Mesh(geo, mat); m.renderOrder = -10; m.frustumCulled = false; return m;
  }
  function stars() {
    const n = 900, pos = new Float32Array(n * 3), r = rngf(3);
    for (let i = 0; i < n; i++) { const th = r() * Math.PI * 2, y = 0.25 + r() * 0.75, rr = Math.sqrt(1 - y * y); pos.set([Math.cos(th) * rr * 850, y * 850, Math.sin(th) * rr * 850], i * 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
    return new T.Points(g, new T.PointsMaterial({ color: 0xcfd8ff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: .7 }));
  }
  function cloudLayer(seed, col) {
    const c = canvas(1024, 256), g = c.getContext('2d'), r = rngf(seed);
    for (let i = 0; i < 90; i++) { const x = r() * 1024, y = 60 + r() * 140, rr = 20 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, col + 'aa'); gr.addColorStop(1, col + '00'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rr * 2.2, rr, 0, 0, 7); g.fill(); }
    const t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace;
    const m = new T.Mesh(new T.CylinderGeometry(800, 800, 260, 48, 1, true), new T.MeshBasicMaterial({ map: t, transparent: true, side: T.BackSide, depthWrite: false, fog: false }));
    t.repeat.set(3, 1); m.position.y = 150; m.renderOrder = -9; return m;
  }

  // 빛 번짐 그림 (조명 · 불꽃)
  let _glow;
  function glowTex() {
    if (_glow) return _glow;
    const c = canvas(128, 128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.18, 'rgba(255,250,235,.75)'); gr.addColorStop(.45, 'rgba(200,220,255,.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); _glow = new T.CanvasTexture(c); return _glow;
  }

  // ---------- 색 묶음 ----------
  const LOOK = {
    night: { grass: '#2f7a2c', grassA: 'rgba(255,255,255,.075)', grassB: 'rgba(0,0,0,.075)', dirt: '#9a6040', track: '#7d4c33', wall: '#0f3b2c', ad1: '#0c2a6b', ad2: '#7a0f1f', adInk1: '#ffe27a', adInk2: '#ffffff', seat: '#1d2c5a', seat2: '#24376e', full: .82,
      shirts: ['#c8102e', '#c8102e', '#ffffff', '#1b2a55', '#111', '#e8e8e8', '#ffd23f', '#3a6fd8', '#c8102e', '#7a1020'], skins: ['#f1c9a5', '#e0b08a', '#c98f68', '#2b2018'],
      skyTop: '#02040c', skyMid: '#0a1430', skyHor: '#26365e', fog: '#0b1430', fogD: 0.0021, exposure: 1.0,
      hemi: ['#a9c2ff', '#1a2a14', 0.55], key: ['#fff6e8', 2.6, [30, 70, 45]], fill: ['#bcd0ff', 0.9, [-40, 55, -70]], env: 0.55, lights: true },
    day: { grass: '#4fae3a', grassA: 'rgba(255,255,255,.10)', grassB: 'rgba(0,0,0,.06)', dirt: '#c98b5a', track: '#b97a4c', wall: '#1f6b3a', ad1: '#1f57d6', ad2: '#ff5a5a', adInk1: '#fff', adInk2: '#fff', seat: '#3a7bd5', seat2: '#4c8ae0', full: .7, crowdTint: 'rgba(60,110,200,.25)',
      shirts: ['#ff4757', '#ffa502', '#2ed573', '#1e90ff', '#ffffff', '#ff6b81', '#eccc68', '#c8102e', '#5352ed'], skins: ['#ffd9b8', '#f1c9a5', '#e0b08a'],
      skyTop: '#2f7de1', skyMid: '#6fb6ff', skyHor: '#d9f0ff', sunDir: [-0.4, 0.75, 0.3], sunGlow: '#fff6d8', fog: '#cfe8ff', fogD: 0.0016, exposure: 1.05,
      hemi: ['#ffffff', '#5a7a3a', 1.1], key: ['#fff2d6', 3.2, [-50, 90, 35]], fill: ['#cfe3ff', 0.5, [40, 40, -60]], env: 0.7, lights: false, clouds: '#ffffff' },
    dusk: { grass: '#3f8a30', grassA: 'rgba(255,240,200,.08)', grassB: 'rgba(0,0,0,.08)', dirt: '#a8653e', track: '#8a5233', wall: '#123d2b', ad1: '#1b2350', ad2: '#8a1424', adInk1: '#ffcf6a', adInk2: '#fff', seat: '#2a2f55', seat2: '#353b6a', full: .78, crowdTint: 'rgba(40,20,50,.35)',
      shirts: ['#c8102e', '#ffffff', '#1b2a55', '#ffd23f', '#e8e8e8', '#111', '#c8102e'], skins: ['#f1c9a5', '#e0b08a', '#c98f68'],
      skyTop: '#1b1f4a', skyMid: '#6a3f78', skyHor: '#ff9a52', sunDir: [0.85, 0.08, -0.45], sunGlow: '#ffb070', fog: '#7a5a78', fogD: 0.0022, exposure: 1.0,
      hemi: ['#ffc7a0', '#2a2a40', 0.75], key: ['#ffb37a', 2.8, [140, 26, -60]], fill: ['#8da2ff', 0.7, [-60, 50, 40]], env: 0.6, lights: true, clouds: '#ffb98a' },
  };

  // ---------- 전광판 ----------
  function makeBoard(P, team) {
    const c = canvas(1024, 576), g = c.getContext('2d');
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
    const mesh = new T.Mesh(new T.PlaneGeometry(32, 18), new T.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false }));
    const frame = new T.Mesh(new T.BoxGeometry(34, 20, 1.2), new T.MeshStandardMaterial({ color: 0x15171d, roughness: .6, metalness: .3 }));
    frame.position.z = -0.65; mesh.add(frame);
    const draw = (o) => {
      g.fillStyle = '#05070c'; g.fillRect(0, 0, 1024, 576);
      // LED 점무늬
      g.fillStyle = 'rgba(255,255,255,.025)'; for (let y = 0; y < 576; y += 6) g.fillRect(0, y, 1024, 2);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#ffd23f'; g.font = '900 64px "HR3Game","Noto Sans KR",sans-serif'; g.fillText(o.title || `${team.en} HOMERUN DERBY`, 512, 70);
      g.fillStyle = '#ffffff'; g.font = '900 170px "HR3Game",sans-serif'; g.fillText(o.big || '', 512, 250);
      g.fillStyle = o.subCol || '#36e6ff'; g.font = '800 58px "HR3Game","Noto Sans KR",sans-serif'; g.fillText(o.sub || '', 512, 400);
      g.fillStyle = '#ff6b8a'; g.font = '800 44px "HR3Game","Noto Sans KR",sans-serif'; g.fillText(o.foot || '', 512, 500);
      tex.needsUpdate = true;
    };
    draw({ big: 'PLAY BALL', sub: team.name });
    return { mesh, draw };
  }

  // ---------- 효과: 물보라 · 지붕 먼지 (12-08 구장 3종) ----------
  function makeFx(root) {
    const list = [];
    function burst(pos, o) {
      const n = o.n, p = new Float32Array(n * 3), vel = [];
      for (let i = 0; i < n; i++) { p.set([pos.x, pos.y, pos.z], i * 3); const a = Math.random() * Math.PI * 2, s = o.spread * (0.25 + Math.random() * 0.75); vel.push([Math.cos(a) * s, o.up * (0.45 + Math.random() * 0.75), Math.sin(a) * s]); }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(p, 3));
      const m = new T.Points(geo, new T.PointsMaterial({ color: o.col, size: o.size, map: glowTex(), transparent: true, depthWrite: false, blending: o.add ? T.AdditiveBlending : T.NormalBlending, opacity: o.op || 1 }));
      m.frustumCulled = false; root.add(m); list.push({ m, vel, t: 0, life: o.life, g: o.g, floor: o.floor == null ? -99 : o.floor, op: o.op || 1 });
    }
    function ring(pos, col, r1, life, delay) {
      const m = new T.Mesh(new T.RingGeometry(0.8, 1, 48), new T.MeshBasicMaterial({ color: col, transparent: true, depthWrite: false, side: T.DoubleSide, opacity: 0 }));
      m.rotation.x = -Math.PI / 2; m.position.copy(pos); m.scale.setScalar(0.01); root.add(m); list.push({ ring: m, t: -(delay || 0), life, r1 });
    }
    return {
      splash(x, z) { const p = new T.Vector3(x, SEA.y + 0.06, z);
        burst(p, { n: 150, col: 0xe8f6ff, up: 8, spread: 3.2, g: 13, life: 1.7, size: 0.85, floor: SEA.y });
        burst(p, { n: 70, col: 0xffffff, up: 15, spread: 0.9, g: 15, life: 1.9, size: 1.0, floor: SEA.y });
        burst(p, { n: 4, col: 0xffffff, up: 0.5, spread: 0.2, g: 0, life: 0.5, size: 7, add: true });
        ring(p, 0xdff3ff, 5, 1.7, 0); ring(p, 0xbfe6ff, 8, 2.6, 0.25); ring(p, 0xffffff, 2.6, 1.0, 0.05); },
      puff(x, y, z) { const p = new T.Vector3(x, y - 0.4, z);
        burst(p, { n: 70, col: 0xe9e3d2, up: -2.5, spread: 4.5, g: 3, life: 2.4, size: 2.4, op: 0.85 });
        burst(p, { n: 4, col: 0xffffff, up: 0, spread: 0.1, g: 0, life: 0.45, size: 16, add: true }); },
      update(dt) {
        for (let i = list.length - 1; i >= 0; i--) { const e = list[i]; e.t += dt; const k = Math.max(0, e.t) / e.life;
          if (e.ring) { e.ring.scale.setScalar(0.2 + e.r1 * Math.pow(k, 0.55)); e.ring.material.opacity = e.t < 0 ? 0 : (1 - k) * 0.85; }
          else { const a = e.m.geometry.attributes.position; for (let j = 0; j < a.count; j++) { const v = e.vel[j]; v[1] -= e.g * dt; let y = a.getY(j) + v[1] * dt; if (y < e.floor) { y = e.floor; v[0] *= 0.5; v[1] = 0; v[2] *= 0.5; } a.setXYZ(j, a.getX(j) + v[0] * dt, y, a.getZ(j) + v[2] * dt); } a.needsUpdate = true; e.m.material.opacity = e.op * (1 - k * k); }
          if (k >= 1) { const o = e.ring || e.m; root.remove(o); o.geometry.dispose(); o.material.dispose(); list.splice(i, 1); }
        }
      },
    };
  }

  // ---------- 돔 구장: 관중석 뒷벽 위에서 솟는 둥근 지붕 + 케이블 + 링 조명 + 천장 전광판 ----------
  function buildDome(root, F, P, opt, board) {
    const D = domeTable(F), N = D.pts.length, M = 26, rim = D.rim, AX = DOME.ax, AZ = DOME.az, H = DOME.apex - rim;
    const at = (e, th, dy) => { const R = e.Ds ? (e.D + (e.Ds - e.D) * domeW(th)) / e.D : 1, k = Math.cos(th) * R; return new T.Vector3(AX + (e.x - AX) * k, rim + H * Math.sin(th) + (dy || 0), AZ + (e.z - AZ) * k); };
    // 지붕 막(하얀 천) 그림: 칸마다 가운데가 볼록 밝고 가장자리가 어두움 + 케이블 줄
    const c = canvas(256, 1024), g = c.getContext('2d'), dusk = opt.look === 'dusk';
    const vg = g.createLinearGradient(0, 0, 0, 1024); vg.addColorStop(0, dusk ? '#efe2d6' : '#e4e7ee'); vg.addColorStop(0.55, dusk ? '#cdbcb0' : '#b9bfcb'); vg.addColorStop(1, dusk ? '#6d5a58' : '#525a6a');
    g.fillStyle = vg; g.fillRect(0, 0, 256, 1024);
    const hg = g.createLinearGradient(0, 0, 256, 0); hg.addColorStop(0, 'rgba(0,0,0,.28)'); hg.addColorStop(0.18, 'rgba(0,0,0,0)'); hg.addColorStop(0.5, 'rgba(255,255,255,.10)'); hg.addColorStop(0.82, 'rgba(0,0,0,0)'); hg.addColorStop(1, 'rgba(0,0,0,.28)');
    g.fillStyle = hg; g.fillRect(0, 0, 256, 1024);
    g.fillStyle = 'rgba(40,44,54,.85)'; g.fillRect(0, 0, 5, 1024);
    for (let k = 1; k < 9; k++) { const y = 1024 - k * 1024 / 9; g.fillStyle = 'rgba(40,44,54,.7)'; g.fillRect(0, y - 2, 256, 4); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, y + 2, 256, 2); }
    const r = rngf(31); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '255,255,255'},.03)`; g.fillRect(r() * 256, r() * 1024, 2 + r() * 8, 1 + r() * 3); }
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.wrapS = T.RepeatWrapping; tex.anisotropy = 8;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) { const e = D.pts[i % N]; for (let j = 0; j <= M; j++) { const v = at(e, (j / M) * Math.PI / 2); pos.push(v.x, v.y, v.z); uv.push(i / N * 30, j / M); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = (i + 1) * (M + 1) + j; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const roof = new T.Mesh(geo, new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide })); roof.name = 'domeRoof'; root.add(roof);
    // 지붕 띠 아래 둘레 LED 리본
    { const c2 = canvas(1024, 64), x = c2.getContext('2d'); x.fillStyle = '#05070c'; x.fillRect(0, 0, 1024, 64); x.font = '900 40px "Russo One","Noto Sans KR",sans-serif'; x.textBaseline = 'middle';
      ['DAEYEON DOME', '대연초 야구부', 'HOMERUN DERBY', 'GO! DAEYEON'].forEach((w, i) => { x.fillStyle = i % 2 ? '#ffd23f' : '#36e6ff'; x.fillText(w, 14 + i * 256, 34, 240); });
      const t2 = new T.CanvasTexture(c2); t2.colorSpace = T.SRGBColorSpace; t2.wrapS = T.RepeatWrapping;
      const p2 = [], u2 = [], i2 = []; let arc = 0, prev = null;
      for (let i = 0; i <= N; i++) { const e = D.pts[i % N], a = at(e, 0.05, -0.5), b = at(e, 0.05, 1.6); if (prev) arc += prev.distanceTo(a); prev = a; p2.push(a.x, a.y, a.z, b.x, b.y, b.z); u2.push(arc / 34, 0, arc / 34, 1); if (i) { const q = (i - 1) * 2; i2.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
      const g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.Float32BufferAttribute(p2, 3)); g2.setAttribute('uv', new T.Float32BufferAttribute(u2, 2)); g2.setIndex(i2);
      root.add(new T.Mesh(g2, new T.MeshBasicMaterial({ map: t2, side: T.DoubleSide, toneMapped: false }))); }
    // 링 조명 두 줄: 쇠 통로(트러스) + 조명등 + 빛 번짐
    const truss = new T.MeshStandardMaterial({ color: 0x3a3f4a, roughness: .5, metalness: .7 });
    const lamp = new T.MeshBasicMaterial({ color: 0xfff8e6, toneMapped: false });
    const glowPts = [], fixtures = [];
    for (const [th, every] of [[0.36, 3], [0.92, 4]]) {
      // 관중석 모양을 따라가면 울퉁불퉁 → 둘레 거리를 앞뒤로 평균 내어 매끈하게
      const ring = []; for (let i = 0; i < N; i += 2) { let sx = 0, sz = 0, n = 0; for (let k = -12; k <= 12; k++) { const e = D.pts[(i + k + N) % N]; sx += e.x; sz += e.z; n++; } const e0 = D.pts[i], ex = sx / n, ez = sz / n, dd = Math.hypot(ex - AX, ez - AZ), d0 = Math.hypot(e0.x - AX, e0.z - AZ); const v = at({ x: AX + (e0.x - AX) * dd / d0, z: AZ + (e0.z - AZ) * dd / d0 }, th, 0); v.y = domeRoofAt(F, v.x, v.z) - 3; ring.push(v); }
      root.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(ring, true), 360, 0.42, 6, true), truss));
      const ring2 = ring.map(v => v.clone().add(new T.Vector3(0, -1.1, 0))); root.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(ring2, true), 360, 0.22, 5, true), truss));
      for (let i = 0; i < ring.length; i += every) { const v = ring[i].clone(); v.y -= 1.6; fixtures.push(v); glowPts.push(v.x, v.y - 0.3, v.z); }
    }
    const fm = new T.InstancedMesh(new T.BoxGeometry(1.7, 0.45, 1.1), lamp, fixtures.length), m4 = new T.Matrix4();
    fixtures.forEach((v, i) => { m4.makeTranslation(v.x, v.y, v.z); fm.setMatrixAt(i, m4); }); root.add(fm);
    const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(glowPts, 3));
    const glow = new T.Points(gg, new T.PointsMaterial({ color: 0xfff1d6, size: 9, map: glowTex(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.85 }));
    root.add(glow);
    // 천장에 매달린 4면 전광판 (가운데 전광판과 같은 화면)
    const hub = new T.Group(); hub.position.set(AX, DOME.apex - 9, AZ); hub.scale.setScalar(0.8); root.add(hub);
    hub.add(new T.Mesh(new T.BoxGeometry(17, 10, 17), new T.MeshStandardMaterial({ color: 0x14161c, roughness: .6, metalness: .3 })));
    for (let k = 0; k < 4; k++) { const s = new T.Mesh(new T.PlaneGeometry(15.4, 8.66), board.mesh.material); const a = k * Math.PI / 2; s.position.set(Math.sin(a) * 8.56, 0.2, Math.cos(a) * 8.56); s.rotation.y = a; hub.add(s); }
    { const led = new T.Mesh(new T.CylinderGeometry(10.5, 10.5, 1.1, 48, 1, true), new T.MeshBasicMaterial({ color: 0xff2e88, toneMapped: false, side: T.DoubleSide })); led.position.y = -5.8; hub.add(led);
      const led2 = led.clone(); led2.material = new T.MeshBasicMaterial({ color: 0x36e6ff, toneMapped: false, side: T.DoubleSide }); led2.position.y = 5.8; hub.add(led2);
      for (const [cx, cz] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) { const top = (domeRoofAt(F, AX + cx, AZ + cz) - hub.position.y) / 0.8, w = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, top - 5, 5), truss); w.position.set(cx, 5 + (top - 5) / 2, cz); hub.add(w); } }
    return { update(dt, t) { glow.material.opacity = 0.8 + Math.sin(t * 5) * 0.03; } };
  }

  // ---------- 바다 구장: 담장 뒤 산책 데크 · 난간 · 가로등 · 방파제 · 바다 · 먼 도시 · 다리 · 카약 ----------
  function waterNormal() {
    const N = 256, h = new Float32Array(N * N), r = rngf(77), waves = [];
    for (let k = 0; k < 14; k++) { const kx = Math.round((r() - .5) * 12), ky = Math.round((r() - .5) * 12) || 1; waves.push([kx, ky, r() * 6.28, 1 / Math.hypot(kx, ky)]); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0; for (const [kx, ky, ph, a] of waves) v += Math.sin((kx * x + ky * y) / N * 6.2832 + ph) * a; h[y * N + x] = v; }
    const c = canvas(N, N), g = c.getContext('2d'), im = g.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
      const nx = -dx * 9, ny = -dy * 9, l = Math.hypot(nx, ny, 1); im.data[i * 4] = (nx / l * .5 + .5) * 255; im.data[i * 4 + 1] = (ny / l * .5 + .5) * 255; im.data[i * 4 + 2] = (1 / l * .5 + .5) * 255; im.data[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }
  function buildSea(root, F, P, opt, towerPos, fx) {
    const look = opt.look, lit = look !== 'day', r = rngf(55);
    const fdAt = phi => HR3P.fenceDist(F, Math.min(45, phi));
    const M = (c, ro = .8, me = 0, ex) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: ro, metalness: me }, ex || {}));
    // 바다
    const WC = { night: ['#03101f', '#1f3d6b', '#ffe2b0'], dusk: ['#121733', '#6e5486', '#ffb46a'], day: ['#0f4a72', '#9fd2ff', '#fff4d6'] }[look] || ['#03101f', '#1f3d6b', '#ffe2b0'];
    const sun = new T.Vector3(...(look === 'dusk' ? LOOK.dusk.sunDir : look === 'day' ? LOOK.day.sunDir : [0.55, 0.12, -0.83])).normalize();
    const lp = towerPos.slice().sort((a, b) => Math.hypot(a.x - 60, a.z + 90) - Math.hypot(b.x - 60, b.z + 90));
    const wmat = new T.ShaderMaterial({ fog: false,
      uniforms: { time: { value: 0 }, nrm: { value: waterNormal() }, deep: { value: new T.Color(WC[0]) }, sky: { value: new T.Color(WC[1]) }, sunCol: { value: new T.Color(WC[2]).multiplyScalar(look === 'night' ? 0.35 : 1) }, sun: { value: sun },
        lp0: { value: lp[0] || new T.Vector3(0, -999, 0) }, lp1: { value: lp[1] || new T.Vector3(0, -999, 0) }, lpk: { value: lit ? 1 : 0 }, fogCol: { value: new T.Color(P.fog) }, fogD: { value: P.fogD } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float time, fogD, lpk; uniform sampler2D nrm; uniform vec3 deep, sky, sunCol, sun, fogCol, lp0, lp1; varying vec3 vW;
        vec3 Nm(vec2 p){ return texture2D(nrm, p).xyz * 2.0 - 1.0; }
        void main(){
          vec2 p = vW.xz;
          vec3 a = Nm(p * 0.021 + vec2(time * 0.006, time * 0.004)), b = Nm(p * 0.067 + vec2(-time * 0.013, time * 0.009)), c = Nm(p * 0.19 + vec2(time * 0.026, -time * 0.021));
          vec3 n = normalize(vec3((a.x + b.x * 0.7 + c.x * 0.45) * 0.42, 1.0, (a.y + b.y * 0.7 + c.y * 0.45) * 0.42));
          vec3 V = cameraPosition - vW; float dist = length(V); V /= dist;
          float fr = 0.03 + 0.97 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
          vec3 R = reflect(-V, n);
          vec3 col = mix(deep, sky * (0.55 + 0.45 * smoothstep(-0.05, 0.35, R.y)), clamp(fr * 1.15, 0.0, 1.0));
          float s = max(dot(R, sun), 0.0); col += sunCol * (pow(s, 220.0) * 2.4 + pow(s, 14.0) * 0.16);
          float g0 = max(dot(R, normalize(lp0 - vW)), 0.0), g1 = max(dot(R, normalize(lp1 - vW)), 0.0);
          col += vec3(1.0, 0.94, 0.82) * (pow(g0, 260.0) + pow(g1, 260.0)) * 1.4 * lpk + vec3(1.0, 0.9, 0.75) * (pow(g0, 24.0) + pow(g1, 24.0)) * 0.05 * lpk;
          float f = 1.0 - exp(-fogD * fogD * dist * dist);
          gl_FragColor = vec4(mix(col, fogCol, f), 1.0);
        }` });
    const water = new T.Mesh(new T.PlaneGeometry(2600, 2600), wmat); water.rotation.x = -Math.PI / 2; water.position.set(0, SEA.y, -300); water.name = 'sea'; root.add(water);
    // 산책 데크 (나무 판자) — 담장 바로 뒤 φ wa~b
    { const c = canvas(256, 256), g = c.getContext('2d'); g.fillStyle = '#7a5434'; g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 32) { g.fillStyle = `hsl(28,${30 + r() * 12}%,${26 + r() * 10}%)`; g.fillRect(0, y, 256, 30); g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, y + 30, 256, 2); for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(r() * 256, y + r() * 30, 10 + r() * 40, 1); } const cut = r() * 256; g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(cut, y, 2, 30); }
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8;
      const pos = [], uv = [], idx = []; let k = 0;
      for (let phi = SEA.wa; phi <= SEA.b + 1e-6; phi += 1, k++) { const fd = fdAt(phi); for (const rr of [fd + 0.3, fd + SEA.deck]) { const [x, z] = polar(rr, phi); pos.push(x, 0.03, z); uv.push(x / 4, z / 4); } if (k) { const q = (k - 1) * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
      const g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g2.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g2.setIndex(idx); g2.computeVertexNormals();
      const deck = new T.Mesh(g2, M(0xffffff, .85, 0, { map: t, side: T.DoubleSide })); deck.receiveShadow = true; root.add(deck); }
    // 방파제 벽 (데크 끝 ~ 물 아래) + 젖은 아랫부분
    { const c = canvas(256, 128), g = c.getContext('2d'); g.fillStyle = '#8b8d90'; g.fillRect(0, 0, 256, 128); for (let y = 0; y < 128; y += 32) for (let x = (y / 32) % 2 * 32; x < 256; x += 64) { g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; g.strokeRect(x, y, 64, 32); }
      const wet = g.createLinearGradient(0, 60, 0, 128); wet.addColorStop(0, 'rgba(10,30,30,0)'); wet.addColorStop(1, 'rgba(10,30,30,.8)'); g.fillStyle = wet; g.fillRect(0, 0, 256, 128);
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping;
      const pos = [], uv = [], idx = []; let k = 0, arc = 0, prev = null;
      for (let phi = SEA.wa; phi <= SEA.b + 1e-6; phi += 1, k++) { const [x, z] = polar(fdAt(phi) + SEA.deck, phi); if (prev) arc += Math.hypot(x - prev[0], z - prev[1]); prev = [x, z]; pos.push(x, 0.04, z, x, SEA.y - 2.5, z); uv.push(arc / 6, 1, arc / 6, 0); if (k) { const q = (k - 1) * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
      const g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g2.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g2.setIndex(idx); g2.computeVertexNormals();
      root.add(new T.Mesh(g2, M(0xffffff, .95, 0, { map: t, side: T.DoubleSide }))); }
    // 난간 (기둥 + 위 · 가운데 손잡이) + 가로등
    const rail = M(0x1f3a30, .45, .6), ptsTop = [], ptsMid = [], posts = [];
    for (let phi = SEA.wa; phi <= SEA.b + 1e-6; phi += 0.5) { const [x, z] = polar(fdAt(phi) + SEA.deck - 0.18, phi); ptsTop.push(new T.Vector3(x, 1.1, z)); ptsMid.push(new T.Vector3(x, 0.58, z)); }
    for (const [pts, rad] of [[ptsTop, 0.045], [ptsMid, 0.025]]) root.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), pts.length * 2, rad, 6, false), rail));
    for (let i = 0; i < ptsTop.length; i += 3) posts.push(ptsTop[i]);
    { const pm = new T.InstancedMesh(new T.CylinderGeometry(0.035, 0.035, 1.1, 6), rail, posts.length), m4 = new T.Matrix4(); posts.forEach((v, i) => { m4.makeTranslation(v.x, 0.58, v.z); pm.setMatrixAt(i, m4); }); root.add(pm); }
    const lamps = []; for (let i = 6; i < ptsTop.length; i += 14) lamps.push(ptsTop[i]);
    { const pm = new T.InstancedMesh(new T.CylinderGeometry(0.07, 0.1, 4.4, 8), rail, lamps.length), hm = new T.InstancedMesh(new T.SphereGeometry(0.26, 12, 8), new T.MeshBasicMaterial({ color: lit ? 0xffe2a8 : 0xf4f4f0, toneMapped: !lit }), lamps.length), m4 = new T.Matrix4();
      lamps.forEach((v, i) => { m4.makeTranslation(v.x, 2.2, v.z); pm.setMatrixAt(i, m4); m4.makeTranslation(v.x, 4.5, v.z); hm.setMatrixAt(i, m4); }); root.add(pm, hm);
      if (lit) { const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(lamps.flatMap(v => [v.x, 4.5, v.z]), 3)); root.add(new T.Points(gg, new T.PointsMaterial({ color: 0xffd79a, size: 3.2, map: glowTex(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.9 }))); } }
    // 먼 바닷가: 땅 띠 + 건물(밤엔 창문 불빛) + 뒷산
    const SH = 430;
    { const land = new T.Mesh(new T.RingGeometry(SH - 10, 900, 48, 1, (90 - SEA.b - 30) * D2R, (SEA.b - SEA.a + 60) * D2R), M(look === 'day' ? 0x5d7a4a : 0x141a1c, 1)); land.rotation.x = -Math.PI / 2; land.position.y = 0.2; root.add(land);
      // 건물 벽은 어두운 유리 · 줄눈 그림, 밤 창문 불빛은 따로 점으로 → 멀리서 검은 실루엣 + 반짝이는 불빛
      const wc = canvas(128, 128), wg = wc.getContext('2d');
      wg.fillStyle = look === 'day' ? '#8e9aa8' : '#0c1018'; wg.fillRect(0, 0, 128, 128);
      for (let y = 3; y < 128; y += 8) { wg.fillStyle = look === 'day' ? 'rgba(0,0,0,.18)' : 'rgba(255,255,255,.04)'; wg.fillRect(0, y + 6, 128, 1);
        for (let x = 3; x < 128; x += 8) { wg.fillStyle = look === 'day' ? '#6b7a8e' : '#121826'; wg.fillRect(x, y, 5, 5); } }
      const wt = new T.CanvasTexture(wc); wt.colorSpace = T.SRGBColorSpace; wt.wrapS = wt.wrapT = T.RepeatWrapping;
      const pos = [], nor = [], uv = [], idx = [];
      const addBox = (cx, cz, w, h, d, yaw) => { const b = new T.BoxGeometry(w, h, d); b.rotateY(yaw); b.translate(cx, h / 2, cz); const p = b.attributes.position, n = b.attributes.normal, u = b.attributes.uv, o = pos.length / 3;
        for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); const face = (i / 4) | 0, sx = face < 2 ? d : w; uv.push(u.getX(i) * sx / 6, u.getY(i) * h / 6); }
        const ix = b.index; for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + o); };
      const cl = [], cc = [], warm = new T.Color(0xffc870), cool = new T.Color(0xbcd8ff), red = new T.Color(0xff4a3a);
      for (let i = 0; i < 80; i++) { const phi = SEA.a + 2 + r() * (SEA.b - SEA.a + 8), rr = SH + 30 + r() * 70, [x, z] = polar(rr, phi), tall = r() < 0.16, w = 10 + r() * 16, h = tall ? 40 + r() * 45 : 8 + r() * 22, d = 10 + r() * 14; addBox(x, z, w, h, d, -phi * D2R);
        if (lit) { // 밤 창문 불빛: 구장 쪽 벽면에 점점이 (멀리서도 반짝이는 점으로 보이게 점으로 그림)
          const hx = -Math.sin(phi * D2R), hz = Math.cos(phi * D2R), tx = Math.cos(phi * D2R), tz = Math.sin(phi * D2R), n = Math.round(w * h / 55);
          for (let k = 0; k < n; k++) { const u = (r() - .5) * w * 0.9, v = 2 + r() * (h - 3); cl.push(x + hx * (d / 2 + 0.3) + tx * u, v, z + hz * (d / 2 + 0.3) + tz * u); const c = r() < .72 ? warm : cool; cc.push(c.r, c.g, c.b); }
          if (tall) { cl.push(x, h + 1.2, z); cc.push(red.r, red.g, red.b); } } }
      const g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g2.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g2.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g2.setIndex(idx);
      root.add(new T.Mesh(g2, M(0xffffff, 1, 0, { map: wt, envMapIntensity: 0.1 })));
      if (cl.length) { const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(cl, 3)); lg.setAttribute('color', new T.Float32BufferAttribute(cc, 3));
        root.add(new T.Points(lg, new T.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: look === 'night' ? 0.95 : 0.75, depthWrite: false }))); }
      const hp = [], hi = []; let k = 0; for (let phi = SEA.a - 30; phi <= SEA.b + 30; phi += 2, k++) { const [x, z] = polar(620, phi), hh = 30 + 40 * Math.abs(Math.sin(phi * 0.07)) + r() * 14; hp.push(x, 0, z, x, hh, z); if (k) { const q = (k - 1) * 2; hi.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
      const g3 = new T.BufferGeometry(); g3.setAttribute('position', new T.Float32BufferAttribute(hp, 3)); g3.setIndex(hi); g3.computeVertexNormals();
      root.add(new T.Mesh(g3, new T.MeshBasicMaterial({ color: look === 'day' ? 0x6f8aa6 : look === 'dusk' ? 0x3a2c48 : 0x0a1020, side: T.DoubleSide }))); }
    // 현수교 (멀리 오른쪽): 주탑 2 · 상판 · 주케이블 · 행어 · 밤 조명
    { const [ax, az] = polar(345, -4), [bx, bz] = polar(265, 54), A = new T.Vector3(ax, 0, az), B = new T.Vector3(bx, 0, bz), L = A.distanceTo(B), dir = B.clone().sub(A).normalize(), nrmv = new T.Vector3(-dir.z, 0, dir.x);
      const DY = 17, TT = 74, bm = M(look === 'day' ? 0xc0392b : 0x5a6470, .5, .4), P0 = f => A.clone().lerp(B, f);
      const deckM = new T.Mesh(new T.BoxGeometry(L, 1.6, 11), bm); deckM.position.copy(P0(0.5)).setY(DY); deckM.rotation.y = -Math.atan2(dir.z, dir.x); root.add(deckM);
      const towers = [0.27, 0.73];
      for (const f of towers) { const c = P0(f); for (const s of [-1, 1]) { const leg = new T.Mesh(new T.BoxGeometry(2.2, TT - SEA.y, 2.2), bm); leg.position.copy(c).addScaledVector(nrmv, s * 6).setY((TT + SEA.y) / 2); root.add(leg); }
        for (const y of [DY + 14, TT - 8, TT - 1]) { const bb = new T.Mesh(new T.BoxGeometry(2, 2, 12), bm); bb.position.copy(c).setY(y); bb.rotation.y = deckM.rotation.y; root.add(bb); } }
      const cable = (s) => { const pts = []; for (let i = 0; i <= 80; i++) { const f = i / 80; let y; if (f < towers[0]) { const u = f / towers[0]; y = DY + 3 + (TT - DY - 3) * u * u; } else if (f > towers[1]) { const u = (1 - f) / (1 - towers[1]); y = DY + 3 + (TT - DY - 3) * u * u; } else { const u = (f - .5) / (towers[1] - .5); y = DY + 4 + (TT - DY - 4) * u * u; } pts.push(P0(f).addScaledVector(nrmv, s * 6).setY(y)); } return pts; };
      const lights = [];
      for (const s of [-1, 1]) { const pts = cable(s); root.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 160, 0.45, 5, false), bm));
        const hp = []; for (let i = 2; i < pts.length - 1; i += 2) { const p = pts[i]; hp.push(p.x, p.y, p.z, p.x, DY, p.z); if (i % 4 === 0) lights.push(p.x, p.y, p.z); }
        const hg = new T.BufferGeometry(); hg.setAttribute('position', new T.Float32BufferAttribute(hp, 3)); root.add(new T.LineSegments(hg, new T.LineBasicMaterial({ color: look === 'day' ? 0x8a2a20 : 0x3a4250 }))); }
      for (let i = 0; i <= 40; i++) { const p = P0(i / 40); for (const s of [-1, 1]) { const q = p.clone().addScaledVector(nrmv, s * 5.5); lights.push(q.x, DY + 1, q.z); } }
      if (lit) { const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(lights, 3)); root.add(new T.Points(lg, new T.PointsMaterial({ color: look === 'dusk' ? 0xffd9a0 : 0xdfeaff, size: 2.6, map: glowTex(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.95 }))); } }
    // 카약 · 보트 (실제 바다 구장 장외 홈런 공을 기다리는 카약처럼)
    const boats = [], hullCols = [0xff5a1f, 0xffd23f, 0xc8102e, 0x2ec4b6, 0x3a6fd8, 0xff2e88];
    const skin = M(0xe0b08a, .8), vest = M(0xff7a00, .7), paddle = M(0x222222, .5);
    for (let i = 0; i < 7; i++) { const phi = SEA.wa + 4 + r() * (SEA.b - SEA.wa - 6), rr = fdAt(phi) + SEA.deck + 9 + r() * 40, [x, z] = polar(rr, phi), g = new T.Group();
      const hull = new T.Mesh(new T.SphereGeometry(0.5, 14, 8), M(hullCols[i % hullCols.length], .45)); hull.scale.set(0.62, 0.32, 3.6); g.add(hull);
      const body = new T.Mesh(new T.CylinderGeometry(0.16, 0.2, 0.55, 8), vest); body.position.y = 0.38; g.add(body);
      const head = new T.Mesh(new T.SphereGeometry(0.12, 10, 8), skin); head.position.y = 0.76; g.add(head);
      const pd = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 2.2, 5), paddle); pd.rotation.z = Math.PI / 2 - 0.25; pd.position.y = 0.5; g.add(pd);
      for (const s of [-1, 1]) { const bl = new T.Mesh(new T.BoxGeometry(0.06, 0.32, 0.16), paddle); bl.position.set(s * 1.06, 0.5 + s * 0.27, 0); bl.rotation.z = -0.25; g.add(bl); }
      g.position.set(x, SEA.y, z); g.rotation.y = r() * Math.PI * 2; root.add(g); boats.push({ g, ph: r() * 6, pd, k: 1 }); }
    for (let i = 0; i < 3; i++) { const phi = SEA.a + 8 + r() * (SEA.b - SEA.a - 6), rr = 190 + r() * 110, [x, z] = polar(rr, phi), g = new T.Group();
      const hull = new T.Mesh(new T.SphereGeometry(1, 14, 8), M(0xf2f2f2, .5)); hull.scale.set(1.6, 0.7, 5.2); g.add(hull);
      const mast = new T.Mesh(new T.CylinderGeometry(0.08, 0.1, 11, 6), M(0xcccccc, .4, .6)); mast.position.y = 5.8; g.add(mast);
      const sh = new T.Shape(); sh.moveTo(0, 0.9); sh.lineTo(0, 10.8); sh.lineTo(-3.6, 1.2); sh.closePath();
      const sail = new T.Mesh(new T.ShapeGeometry(sh), M(0xfafafa, .9, 0, { side: T.DoubleSide, emissive: new T.Color(lit ? 0x222222 : 0) })); sail.rotation.y = Math.PI / 2; sail.position.y = 0.2; g.add(sail);
      if (lit) { const tip = new T.Mesh(new T.SphereGeometry(0.18, 8, 6), new T.MeshBasicMaterial({ color: 0xff3030, toneMapped: false })); tip.position.y = 11.4; g.add(tip); }
      g.position.set(x, SEA.y, z); g.rotation.y = r() * Math.PI * 2; root.add(g); boats.push({ g, ph: r() * 6, k: 0.6 }); }
    return {
      update(dt, t) {
        wmat.uniforms.time.value = t;
        for (const b of boats) { b.g.position.y = SEA.y + 0.02 + Math.sin(t * 1.4 + b.ph) * 0.07 * b.k; b.g.rotation.z = Math.sin(t * 1.1 + b.ph) * 0.05 * b.k; b.g.rotation.x = Math.sin(t * 0.9 + b.ph * 2) * 0.03; if (b.pd) b.pd.rotation.x = Math.sin(t * 2.2 + b.ph) * 0.5; }
      },
    };
  }

  // ======================================================================
  function build(scene, renderer, opt) {
    const F = opt.F, P = LOOK[opt.look] || LOOK.night, team = opt.team;
    const park = opt.park || 'normal', DOMED = park === 'dome', SEAP = park === 'sea';
    const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const root = new T.Group(); root.name = 'field'; scene.add(root);
    const DFOG = opt.look === 'dusk' ? '#2c2630' : '#1a1d26';   // 돔 안 공기 (실내 안개)
    scene.fog = new T.FogExp2(DOMED ? DFOG : P.fog, DOMED ? 0.0017 : P.fogD);
    if (DOMED) scene.background = new T.Color(DFOG);
    renderer.toneMappingExposure = P.exposure;
    if (!DOMED) root.add(skyDome(P));
    if (opt.look === 'night' && !DOMED) root.add(stars());
    const clouds = P.clouds && !DOMED ? cloudLayer(9, P.clouds) : null; if (clouds) root.add(clouds);
    // 실사 하늘 (12-08: 힉스필드 구름 사진을 둘레에 감음 · 위쪽은 하늘색으로 스며듦). 못 받으면 그림 구름 그대로
    if ((opt.look === 'night' || opt.look === 'dusk') && !DOMED) new T.TextureLoader().load((opt.base || '') + `assets/sky_${opt.look}.jpg?v=1`, t => {
      t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.repeat.set(4, 1); t.anisotropy = 4;
      const ac = canvas(4, 256), ag = ac.getContext('2d'), gr = ag.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, '#000'); gr.addColorStop(0.32, '#fff'); gr.addColorStop(1, '#fff'); ag.fillStyle = gr; ag.fillRect(0, 0, 4, 256);
      const at = new T.CanvasTexture(ac);
      const band = new T.Mesh(new T.CylinderGeometry(820, 820, 620, 64, 1, true), new T.MeshBasicMaterial({ map: t, alphaMap: at, transparent: true, side: T.BackSide, depthWrite: false, fog: false, color: opt.look === 'night' ? 0xc8d0e0 : 0xffffff }));
      band.position.y = 250; band.renderOrder = -9; root.add(band); if (clouds) clouds.visible = false;
    }, undefined, () => {});

    // 빛
    const hemi = new T.HemisphereLight(P.hemi[0], P.hemi[1], P.hemi[2] * (DOMED ? 1.3 : 1)); root.add(hemi);
    const key = new T.DirectionalLight(P.key[0], P.key[1]); key.position.set(...P.key[2]); key.target.position.set(0, 0, -10);
    key.castShadow = true; key.shadow.mapSize.set(opt.shadowSize || 2048, opt.shadowSize || 2048);
    const sc = key.shadow.camera; sc.left = -24; sc.right = 24; sc.top = 26; sc.bottom = -26; sc.near = 10; sc.far = 220; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
    root.add(key, key.target);
    const fill = new T.DirectionalLight(P.fill[0], P.fill[1]); fill.position.set(...P.fill[2]); root.add(fill);

    // 땅
    const gt = groundTexture(F, P, aniso, SEAP), nrm = detailNormal(21);
    loadGroundDetail(opt.base || '', aniso);
    nrm.repeat.set(220, 152);
    const gmat = groundDetail(new T.MeshStandardMaterial({ map: gt.map, normalMap: nrm, normalScale: new T.Vector2(0.3, 0.3), roughness: 0.92, metalness: 0, alphaTest: SEAP ? 0.5 : 0 }),
      { mask: gt.mask, stripe: opt.look === 'day' ? 0.36 : 0.32, amt: 0.9, bump: 0.55, inf: true });
    const gw = GX1 - GX0, gd = GZ1 - GZ0;
    const ground = new T.Mesh(new T.PlaneGeometry(gw, gd, 1, 1), gmat);
    ground.rotation.x = -Math.PI / 2; ground.position.set((GX0 + GX1) / 2, 0, (GZ0 + GZ1) / 2); ground.receiveShadow = true; root.add(ground);
    // 땅 바깥 (관중석 밑) — 그냥 어두운 바닥
    //   바다 구장은 바다 쪽 부채꼴(φ SEA.a~b)을 비움 (원 각도 θ = 90° − φ)
    const outer = new T.Mesh(SEAP ? new T.CircleGeometry(600, 64, (90 - SEA.a) * D2R, (360 - (SEA.b - SEA.a)) * D2R) : new T.CircleGeometry(600, 48), new T.MeshStandardMaterial({ color: SEAP ? (opt.look === 'day' ? 0x6d7466 : 0x14181c) : P.grass, roughness: 1 }));
    outer.rotation.x = -Math.PI / 2; outer.position.y = -0.05; root.add(outer);
    // 홈 근처 고해상도
    const home = new T.Mesh(new T.PlaneGeometry(10, 10), groundDetail(new T.MeshStandardMaterial({ map: homeTexture(P, aniso), transparent: true, roughness: .95, normalMap: nrm, normalScale: new T.Vector2(.25, .25), depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), { w: [0, 1, 0], amt: 0.9, bump: 0.55 }));
    home.material.normalMap = nrm.clone(); home.material.normalMap.repeat.set(10, 10); home.material.normalMap.needsUpdate = true;
    home.rotation.x = -Math.PI / 2; home.position.y = 0.004; home.receiveShadow = true; home.renderOrder = 1; root.add(home);

    // 선 (파울선) — 12-08 마무리: 페인트 띠 → 분필 가루 질감(chalkTex, 3m 마다 반복 · 군데군데 닳음). 타석 앞 모서리(1.3m)부터
    const chalkT = chalkTex();
    const chalkGeo = (w, L) => { const g = new T.PlaneGeometry(w, L), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * L / 3); return g; };
    const lineMat = new T.MeshStandardMaterial({ map: chalkT, transparent: true, depthWrite: false, roughness: .95, polygonOffset: true, polygonOffsetFactor: -3 });
    for (const s of [-1, 1]) {
      const len = F.line + 0.3, ln = new T.Mesh(chalkGeo(0.14, len - 1.3), lineMat);
      ln.rotation.x = -Math.PI / 2; ln.rotation.z = -s * 45 * D2R;
      const mid = (len + 1.3) / 2; ln.position.set(s * mid * Math.SQRT1_2, 0.006, -mid * Math.SQRT1_2); ln.receiveShadow = true; ln.renderOrder = 2; root.add(ln);
    }
    // 홈플레이트 · 베이스 · 투수판 · 마운드
    const white = new T.MeshStandardMaterial({ color: 0xf6f6f2, roughness: .55 });
    // 12-08 마무리: 흰 판에 흙먼지 · 스파이크 자국 (ExtrudeGeometry 윗면 UV = 미터 좌표 → 판 크기로 나눠 0~1)
    const dusty = (seed, size, rough) => { const t = dustTex(seed); if (size) { t.repeat.set(1 / size, 1 / size); t.offset.set(0.5, 0.5); } return new T.MeshStandardMaterial({ map: t, roughness: rough }); };
    const ps = new T.Shape(); ps.moveTo(-0.216, -0.216); ps.lineTo(0.216, -0.216); ps.lineTo(0.216, 0); ps.lineTo(0, 0.216); ps.lineTo(-0.216, 0); ps.closePath();
    const plate = new T.Mesh(new T.ExtrudeGeometry(ps, { depth: 0.02, bevelEnabled: true, bevelThickness: .006, bevelSize: .008, bevelSegments: 1 }), dusty(31, 0.448, .55));
    plate.rotation.x = Math.PI / 2; plate.position.y = 0.02; plate.receiveShadow = true; root.add(plate);
    // 12-08 디테일: 베이스는 둥근 모서리 + 고무 밑판, 홈플레이트는 검은 테두리, 마운드는 둥근 언덕, 로진백
    { const rs = new T.Shape(), h = 0.19, r = 0.03; rs.moveTo(-h + r, -h); rs.lineTo(h - r, -h); rs.quadraticCurveTo(h, -h, h, -h + r); rs.lineTo(h, h - r); rs.quadraticCurveTo(h, h, h - r, h); rs.lineTo(-h + r, h); rs.quadraticCurveTo(-h, h, -h, h - r); rs.lineTo(-h, -h + r); rs.quadraticCurveTo(-h, -h, -h + r, -h);
      const bg = new T.ExtrudeGeometry(rs, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 3, curveSegments: 6 }); bg.rotateX(-Math.PI / 2);
      const rub = new T.MeshStandardMaterial({ color: 0x1b1d22, roughness: .9 }), bw = dusty(33, 0.416, .45);
      for (const [x, z] of [[B45, -B45], [0, -2 * B45], [-B45, -B45]]) { const b = new T.Mesh(bg, bw); b.position.set(x, 0.022, z); b.rotation.y = Math.PI / 4; b.castShadow = true; b.receiveShadow = true; root.add(b);
        const pad = new T.Mesh(new T.BoxGeometry(0.42, 0.024, 0.42), rub); pad.position.set(x, 0.012, z); pad.rotation.y = Math.PI / 4; root.add(pad); }
      const edge = new T.Mesh(new T.ExtrudeGeometry(ps, { depth: 0.012, bevelEnabled: false }), rub); edge.scale.set(1.08, 1.08, 1); edge.rotation.x = Math.PI / 2; edge.position.y = 0.012; root.add(edge); }
    const mprof = [[0, 0.254], [0.62, 0.252], [1.0, 0.23], [1.5, 0.165], [2.0, 0.09], [2.45, 0.03], [2.74, 0.0]].map(p => new T.Vector2(p[0], p[1]));
    // 12-08 마무리: 위에서 내려다본 그림(moundTexture: 디딤 · 착지 구멍, 끌린 자국)을 그대로 씌우려고 UV 를 평면 좌표로
    const mgeo = new T.LatheGeometry(mprof.reverse(), 48), mpos = mgeo.attributes.position, muv = mgeo.attributes.uv;
    for (let i = 0; i < mpos.count; i++) muv.setXY(i, (mpos.getX(i) + 2.74) / 5.48, 1 - (mpos.getZ(i) + 2.74) / 5.48);
    const mn = nrm.clone(); mn.repeat.set(5.48, 5.48); mn.needsUpdate = true;
    const mound = new T.Mesh(mgeo, groundDetail(new T.MeshStandardMaterial({ map: moundTexture(P), roughness: 1, normalMap: mn, normalScale: new T.Vector2(.3, .3), side: T.DoubleSide }), { w: [0, 1, 0], amt: 0.9, bump: 0.55 }));
    mound.position.set(0, 0.004, -17.98); mound.receiveShadow = true; root.add(mound);
    { const bag = new T.Mesh(new T.SphereGeometry(0.06, 14, 10), new T.MeshStandardMaterial({ color: 0xece8dc, roughness: .95 })); bag.scale.set(1.2, 0.45, 0.85); bag.position.set(0.55, 0.205, -19.3); bag.castShadow = true; root.add(bag);
      const knot = new T.Mesh(new T.SphereGeometry(0.018, 8, 6), bag.material); knot.position.set(0.6, 0.235, -19.3); root.add(knot); }
    const rub = new T.Mesh(new T.BoxGeometry(0.61, 0.04, 0.15), dusty(37, 0, .6)); rub.position.set(0, 0.27, -RUBBER); root.add(rub);

    // 담장 (페어 지역) — 광고판 그림, 위에 노란 줄
    const wtex = wallTexture(F, P, team);
    const wallGeo = new T.BufferGeometry(), wp = [], wu = [], wi = [];
    const NSEG = 90;
    for (let i = 0; i <= NSEG; i++) {
      const phi = -45 + 90 * i / NSEG, [x, z] = polar(HR3P.fenceDist(F, phi), phi);
      wp.push(x, 0, z, x, F.wall, z); wu.push(i / NSEG, 0, i / NSEG, 1);
      if (i < NSEG) { const a = i * 2; wi.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    wallGeo.setAttribute('position', new T.Float32BufferAttribute(wp, 3)); wallGeo.setAttribute('uv', new T.Float32BufferAttribute(wu, 2)); wallGeo.setIndex(wi); wallGeo.computeVertexNormals();
    const wall = new T.Mesh(wallGeo, new T.MeshStandardMaterial({ map: wtex, emissiveMap: wtex, emissive: new T.Color(opt.look === 'day' ? 0x000000 : 0x555555), roughness: .7, side: T.DoubleSide }));
    wall.receiveShadow = true; root.add(wall);
    { // 담장 뒷면 (바다 구장 데크에서 보임): 광고가 거꾸로 비치지 않게 민무늬 판을 0.2m 뒤에
      const bp = [], bi = []; for (let i = 0; i <= NSEG; i++) { const phi = -45 + 90 * i / NSEG, [x, z] = polar(HR3P.fenceDist(F, phi) + 0.2, phi); bp.push(x, 0, z, x, F.wall + 0.1, z); if (i < NSEG) { const a = i * 2; bi.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
      const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(bp, 3)); bg.setIndex(bi); bg.computeVertexNormals();
      root.add(new T.Mesh(bg, new T.MeshStandardMaterial({ color: opt.look === 'day' ? 0x2c5a3c : 0x13251d, roughness: .9, side: T.DoubleSide }))); }
    const capGeo = new T.BufferGeometry(), cp = [], ci = [];
    for (let i = 0; i <= NSEG; i++) { const phi = -45 + 90 * i / NSEG, d = HR3P.fenceDist(F, phi), [x0, z0] = polar(d, phi), [x1, z1] = polar(d + 0.4, phi); cp.push(x0, F.wall, z0, x1, F.wall, z1, x0, F.wall + 0.12, z0, x1, F.wall + 0.12, z1); if (i < NSEG) { const a = i * 4; ci.push(a + 2, a + 6, a + 3, a + 3, a + 6, a + 7, a, a + 4, a + 2, a + 2, a + 4, a + 6); } }
    capGeo.setAttribute('position', new T.Float32BufferAttribute(cp, 3)); capGeo.setIndex(ci); capGeo.computeVertexNormals();
    root.add(new T.Mesh(capGeo, new T.MeshStandardMaterial({ color: 0xffd400, emissive: 0x332a00, roughness: .5, side: T.DoubleSide })));
    // 파울 폴
    { const yel = new T.MeshStandardMaterial({ color: 0xffd400, emissive: 0x443300, roughness: .5 });
      const wc = canvas(64, 64), wg = wc.getContext('2d'); wg.strokeStyle = 'rgba(255,220,40,.9)'; wg.lineWidth = 3; for (let i = -64; i < 128; i += 16) { wg.beginPath(); wg.moveTo(i, 0); wg.lineTo(i + 64, 64); wg.moveTo(i + 64, 0); wg.lineTo(i, 64); wg.stroke(); }
      const wt = new T.CanvasTexture(wc); wt.wrapS = wt.wrapT = T.RepeatWrapping; wt.repeat.set(2, 30);
      const wm = new T.MeshStandardMaterial({ map: wt, transparent: true, alphaTest: 0.2, side: T.DoubleSide, emissive: 0x332800, emissiveMap: wt });
      for (const s of [-1, 1]) { const [x, z] = polar(F.line + 0.2, s * 45); const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = -s * 45 * D2R; root.add(g);
        const pole = new T.Mesh(new T.CylinderGeometry(0.14, 0.16, 24, 10), yel); pole.position.y = 12; g.add(pole);
        // 날개 그물 (페어 쪽): 담장 위부터 꼭대기까지
        const wing = new T.Mesh(new T.PlaneGeometry(0.9, 24 - F.wall), wm); wing.position.set(-s * 0.55, F.wall + (24 - F.wall) / 2, 0); g.add(wing);
        for (const yy of [F.wall, 24]) { const bar = new T.Mesh(new T.BoxGeometry(1.0, 0.08, 0.08), yel); bar.position.set(-s * 0.55, yy, 0); g.add(bar); }
        const edge = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 24 - F.wall, 6), yel); edge.position.set(-s * 1.0, F.wall + (24 - F.wall) / 2, 0); g.add(edge);
        const cap = new T.Mesh(new T.SphereGeometry(0.2, 10, 8), yel); cap.position.y = 24.1; g.add(cap); } }
    // 대기 타석 원 (양쪽) · 코치 박스 (1 · 3루 옆 분필 선)
    { const oc = canvas(256, 256), og2 = oc.getContext('2d'); og2.fillStyle = P.dirt; og2.beginPath(); og2.arc(128, 128, 124, 0, 7); og2.fill();
      og2.strokeStyle = '#f4f4f0'; og2.lineWidth = 6; og2.beginPath(); og2.arc(128, 128, 121, 0, 7); og2.stroke();
      og2.fillStyle = 'rgba(200,16,46,.85)'; og2.font = '900 70px "Russo One","Arial Black",sans-serif'; og2.textAlign = 'center'; og2.textBaseline = 'middle'; og2.fillText('DY', 128, 132);
      const ot = new T.CanvasTexture(oc); ot.colorSpace = T.SRGBColorSpace;
      for (const s of [-1, 1]) { const [x, z] = polar(11.5, s * 118); const c = new T.Mesh(new T.CircleGeometry(0.76, 40), new T.MeshStandardMaterial({ map: ot, transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 })); c.rotation.x = -Math.PI / 2; c.position.set(x, 0.006, z); c.receiveShadow = true; root.add(c); }
      const seg = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), m = new T.Mesh(chalkGeo(0.11, L), lineMat); m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(dx, -dz); m.position.set((a[0] + b[0]) / 2, 0.006, (a[1] + b[1]) / 2); m.renderOrder = 2; root.add(m); };
      for (const s of [-1, 1]) { const u = [s * Math.SQRT1_2, -Math.SQRT1_2], n = [s * Math.SQRT1_2, Math.SQRT1_2];   // u = 선 방향, n = 바깥
        const P0 = (t, o) => [u[0] * t + n[0] * o, u[1] * t + n[1] * o], t0 = BASE - 6.1, t1 = BASE + 0.6, o0 = 4.57, o1 = 4.57 + 3.05;
        seg(P0(t0, o0), P0(t1, o0)); seg(P0(t0, o1), P0(t1, o1)); seg(P0(t0, o0), P0(t0, o1)); }
    }

    // 관중석: 담장(또는 파울 지역 벽) 뒤로 경사. 가운데(±9°)는 타자 눈 보호벽(검은 초록)
    const ctex = crowdTexture(P, 4);
    const crowdMat = new T.MeshStandardMaterial({ map: ctex, roughness: .9, emissive: new T.Color(opt.look === 'night' ? 0x2a2a2a : 0x000000), emissiveMap: ctex });
    const eyeMat = new T.MeshStandardMaterial({ color: 0x0b1a12, roughness: 1 });
    // 실사 사진 질감 (힉스필드로 만든 관중 · 생울타리 사진을 이음매 없이 이어 붙인 것). 못 받으면 그림 질감 그대로
    const TL = new T.TextureLoader(), photo = (u, fn) => TL.load(u, t => { t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; fn(t); }, undefined, () => {});
    photo((opt.base || '') + 'assets/crowd2.jpg?v=1', t => { crowdMat.map = t; crowdMat.emissiveMap = t; crowdMat.color.set(opt.look === 'dusk' ? 0xe6c8bc : 0xd6dae6); crowdMat.emissive.set(opt.look === 'night' ? 0x262626 : 0x141010); crowdMat.needsUpdate = true; });
    photo((opt.base || '') + 'assets/eye.jpg?v=1', t => { t.repeat.set(3, 5); eyeMat.map = t; eyeMat.color.set(0xb8c4b8); eyeMat.needsUpdate = true; });
    const standGeo = (phiA, phiB, step, h0) => {
      const pos = [], uv = [], idx = []; let col = 0, arc = 0;
      for (let phi = phiA, k = 0; phi <= phiB + 1e-6; phi += step, k++) {
        const d0 = bowlDist(F, phi) + 0.6;
        const [xa, za] = polar(d0, phi);
        if (k > 0) { const [xp, zp] = polar(bowlDist(F, phi - step) + 0.6, phi - step); arc += Math.hypot(xa - xp, za - zp); }
        for (let j = 0; j <= ROWS; j++) { const dd = d0 + DEPTH * j / ROWS, [x, z] = polar(dd, phi); pos.push(x, h0 + (dd - d0) * F.standSlope, z); uv.push(arc / 8.5, j / ROWS * (DEPTH / 8.5)); /* 사진 한 장 = 한 구역(통로~통로) 약 8.5m */ }
        if (k > 0) for (let j = 0; j < ROWS; j++) { const a = (col - 1) * (ROWS + 1) + j, b = col * (ROWS + 1) + j; idx.push(a, b, a + 1, a + 1, b, b + 1); }
        col++;
      }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); return geo;
    };
    for (const [a, b] of [[-150, -11], [SEAP ? SEA.b : 11, 150]]) { const m = new T.Mesh(standGeo(a, b, 1.5, F.wall), crowdMat); m.receiveShadow = false; root.add(m); }
    // 옆 끝 막는 벽: phi 자리에서 바깥으로 [거리, 높이] 점들
    const sideWall = (phi, pts, mat) => { const d0 = bowlDist(F, phi) + 0.6, [x0, z0] = polar(d0, phi), [x1, z1] = polar(d0 + DEPTH, phi); const sh = new T.Shape(); pts.forEach(([u, y], i) => i ? sh.lineTo(u, y) : sh.moveTo(u, y)); sh.closePath(); const m = new T.Mesh(new T.ShapeGeometry(sh), mat); m.position.set(x0, 0, z0); m.rotation.y = Math.atan2(-(x1 - x0), -(z1 - z0)) + Math.PI / 2; root.add(m); return m; };
    { // 가운데: 타자 눈 보호벽 (낮은 짙은 초록 비탈 + 나무 울타리 느낌)
      const pos = [], idx = [], uv = []; let k = 0;
      for (let phi = -11; phi <= 11.01; phi += 1, k++) { const d0 = bowlDist(F, phi) + 0.6, [x0, z0] = polar(d0, phi), [x1, z1] = polar(d0 + 14, phi); pos.push(x0, F.wall, z0, x1, F.wall + 7, z1); uv.push(k / 6, 0, k / 6, 1); if (k) { const i0 = (k - 1) * 2; idx.push(i0, i0 + 2, i0 + 1, i0 + 1, i0 + 2, i0 + 3); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const c = canvas(64, 64), x = c.getContext('2d'), r = rngf(8); x.fillStyle = '#0e2a18'; x.fillRect(0, 0, 64, 64); for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(${20 + r() * 30},${60 + r() * 50},${30 + r() * 20},.6)`; x.beginPath(); x.arc(r() * 64, r() * 64, 1 + r() * 3, 0, 7); x.fill(); }
      const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1, 3); t.colorSpace = T.SRGBColorSpace;
      eyeMat.map = t; eyeMat.color.set(0xffffff); root.add(new T.Mesh(g, eyeMat));
      // 옆 관중석 끝을 막는 벽
      const swM = new T.MeshStandardMaterial({ color: opt.look === 'day' ? 0xb9c3d3 : 0x1a1f2c, side: T.DoubleSide, roughness: .9 }), TOP = F.wall + DEPTH * F.standSlope + 10;
      for (const sg of [-1, 1]) {
        if (SEAP && sg > 0) sideWall(11, [[0, SEA.y - 2], [14, SEA.y - 2], [14, F.wall + 7], [0, F.wall]], swM);   // 바다 쪽: 보호벽 언덕 옆면만
        else sideWall(sg * 11, [[0, F.wall], [DEPTH, F.wall + DEPTH * F.standSlope], [DEPTH + 2.6, TOP], [14, F.wall + 7], [0, F.wall + 7]], swM);
      }
      if (SEAP) { // 바다 구장: 오른쪽 관중석 끝(φ 47) 벽 · 보호벽 언덕 뒷벽
        { // 바다 쪽으로 드러나는 오른쪽 관중석 옆벽: 콘크리트 층 + 큰 팀 현수막 + 층마다 불빛
          const c = canvas(512, 512), x = c.getContext('2d'), lit = opt.look !== 'day', rr = rngf(13); x.fillStyle = lit ? '#1c212c' : '#a7afbb'; x.fillRect(0, 0, 512, 512);
          for (let y = 0; y < 512; y += 64) { x.fillStyle = lit ? '#262d3a' : '#8e97a5'; x.fillRect(0, y, 512, 8); for (let i = 0; i < 26; i++) if (lit && rr() < .5) { x.fillStyle = 'rgba(255,214,150,.75)'; x.fillRect(i * 20 + 4, y + 14, 8, 3); } }
          x.fillStyle = '#c8102e'; x.fillRect(150, 150, 300, 200); x.fillStyle = '#0b2a6b'; x.fillRect(150, 330, 300, 20);
          x.fillStyle = '#fff'; x.font = '900 86px "Russo One","Arial Black",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('DY', 300, 222); x.font = '900 34px "Russo One","Arial Black",sans-serif'; x.fillText('DAEYEON', 300, 290);
          const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.repeat.set(-1 / 48, 1 / 46); t.offset.set(1, -(SEA.y - 2) / 46);   // 바다 쪽(뒷면)에서 글자가 바로 보이게 좌우 뒤집음
          const m = sideWall(SEA.b, [[0, SEA.y - 2], [DEPTH + 2.6, SEA.y - 2], [DEPTH + 2.6, TOP], [0, F.wall]], new T.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: new T.Color(lit ? 0x555555 : 0), side: T.DoubleSide, roughness: .9 }));
          m.material.map.wrapS = m.material.map.wrapT = T.ClampToEdgeWrapping; }
        const pos = [], idx = []; let k = 0; for (let phi = -11; phi <= 11.01; phi += 1, k++) { const [x, z] = polar(bowlDist(F, phi) + 14.6, phi); pos.push(x, SEA.y - 2, z, x, F.wall + 7, z); if (k) { const i0 = (k - 1) * 2; idx.push(i0, i0 + 2, i0 + 1, i0 + 1, i0 + 2, i0 + 3); } }
        const g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g2.setIndex(idx); g2.computeVertexNormals(); root.add(new T.Mesh(g2, swM));
      }
    }
    // 홈 뒤 관중석 (±150~180)
    { const m = new T.Mesh(standGeo(150, 210, 2, 1.4), crowdMat); root.add(m); }
    // 파울 지역 낮은 벽 (45°~180°)
    const fw = (s, a0, a1) => { const pos = [], idx = []; let k = 0; for (let a = a0; a <= a1 + 1e-6; a += 2.5, k++) { const [x, z] = polar(bowlDist(F, a), s * a); pos.push(x, 0, z, x, 1.4, z); if (k) { const i0 = (k - 1) * 2; idx.push(i0, i0 + 2, i0 + 1, i0 + 1, i0 + 2, i0 + 3); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return new T.Mesh(g, new T.MeshStandardMaterial({ color: P.wall, roughness: .8, side: T.DoubleSide })); };
    // 12-08 더그아웃 (1 · 3루 쪽): 낮은 벽에 구멍을 내고 반쯤 땅에 묻힌 방 + 지붕 · 난간 · 벤치 · 배트 걸이 · 헬멧 · 물통
    const DUG = [97.5, 117.5], dugouts = [];
    for (const s of [-1, 1]) { root.add(fw(s, 45, DUG[0]), fw(s, DUG[1], 180)); dugouts.push(makeDugout(s)); }
    function makeDugout(s) {
      const [x0, z0] = polar(bowlDist(F, DUG[0]), s * DUG[0]), [x1, z1] = polar(bowlDist(F, DUG[1]), s * DUG[1]);
      const W = Math.hypot(x1 - x0, z1 - z0), D = 2.8, g = new T.Group();
      g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
      // 앞(+z)이 구장 쪽을 보게
      const ax = (x1 - x0) / W, az = (z1 - z0) / W; let nx = -az, nz = ax; if (nx * -g.position.x + nz * (-10 - g.position.z) < 0) { nx = -nx; nz = -nz; }
      g.rotation.y = Math.atan2(nx, nz); root.add(g);
      const day = opt.look === 'day';
      const M = (c, r = .8, m = 0) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
      const wallM = M(day ? 0x2a4a7a : 0x18243c), conc = M(0x6d6f73, .95), roofM = M(day ? 0x1d3355 : 0x101828, .6), metal = M(0x9aa3ad, .35, .8), pad = M(0x0f5a34, .7);
      const box = (w, h, d, m, x, y, z) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
      const FL = 0;   // 땅 높이 더그아웃 (땅 그림이 구멍을 못 내서)
      box(W, 0.1, D, conc, 0, FL - 0.05, -D / 2);                               // 바닥
      // 뒷벽: 팀 그림
      { const c = canvas(1024, 256), x = c.getContext('2d'); x.fillStyle = day ? '#2a4a7a' : '#18243c'; x.fillRect(0, 0, 1024, 256);
        x.fillStyle = '#c8102e'; x.fillRect(0, 200, 1024, 18); x.fillStyle = '#fff'; x.font = '900 120px "Russo One","Arial Black",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(team.en || 'DAEYEON', 512, 110);
        x.font = '800 34px "Noto Sans KR",sans-serif'; x.fillStyle = '#ffd23f'; x.fillText(s > 0 ? 'HOME  ·  홈 더그아웃' : 'VISITOR  ·  원정 더그아웃', 512, 182);
        const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
        const bw = new T.Mesh(new T.PlaneGeometry(W, 2.3), new T.MeshStandardMaterial({ map: t, roughness: .8 })); bw.position.set(0, FL + 1.15, -D + 0.01); g.add(bw); }
      box(W, 2.3, 0.2, wallM, 0, FL + 1.15, -D - 0.1);
      for (const sx of [-1, 1]) box(0.2, 2.3, D, wallM, sx * (W / 2 + 0.1), FL + 1.15, -D / 2);
      const roofY = FL + 2.3; box(W + 0.5, 0.18, D + 0.6, roofM, 0, roofY, -D / 2 + 0.3);
      // 지붕 앞 띠 (팀 글자 + 불빛 줄)
      { const c = canvas(1024, 64), x = c.getContext('2d'); x.fillStyle = '#c8102e'; x.fillRect(0, 0, 1024, 64); x.fillStyle = '#fff'; x.font = '900 40px "Russo One","Arial Black",sans-serif'; x.textBaseline = 'middle';
        for (let i = 0; i < 4; i++) x.fillText(i % 2 ? '대연초 야구부' : 'DAEYEON', 20 + i * 256, 34); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
        const f = new T.Mesh(new T.PlaneGeometry(W + 0.5, 0.36), new T.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: new T.Color(day ? 0 : 0x777777), roughness: .6 })); f.position.set(0, roofY - 0.02, 0.61); g.add(f);
        const led = new T.Mesh(new T.PlaneGeometry(W, 0.05), new T.MeshBasicMaterial({ color: 0xfff1d0 })); led.rotation.x = Math.PI / 2; led.position.set(0, roofY - 0.1, -0.2); g.add(led); }
      // 앞 낮은 벽(땅 높이까지) + 위 쿠션 + 난간
      box(W, -FL + 0.12, 0.25, conc, 0, (FL + 0.12) / 2, 0.05);
      box(W, 0.1, 0.32, pad, 0, 0.17, 0.05);
      const railY = 1.0; { const r = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, W - 0.2, 10), metal); r.rotation.z = Math.PI / 2; r.position.set(0, railY, -0.05); g.add(r);
        const r2 = r.clone(); r2.position.y = 0.6; g.add(r2);
        for (let i = 0; i <= 5; i++) { const p = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, railY - 0.2, 8), metal); p.position.set(-W / 2 + 0.2 + (W - 0.4) * i / 5, 0.2 + (railY - 0.2) / 2, -0.05); g.add(p); } }
      // 벤치 · 다리
      box(W - 0.8, 0.07, 0.42, M(0x8a5a32, .7), 0, FL + 0.45, -D + 0.38); for (let i = 0; i < 4; i++) box(0.06, 0.45, 0.35, metal, -W / 2 + 0.6 + (W - 1.2) * i / 3, FL + 0.22, -D + 0.38);
      // 배트 걸이 + 배트 · 헬멧 선반 + 헬멧 · 물통
      const rx = -s * (W / 2 - 0.7); box(0.9, 0.06, 0.12, metal, rx, FL + 0.9, -D + 0.12);
      for (let i = 0; i < 6; i++) { const b = new T.Mesh(new T.CylinderGeometry(0.016, 0.03, 0.8, 8), M(i % 3 ? 0x1a1a1a : 0xb0b6bf, .3, .7)); b.position.set(rx - 0.35 + i * 0.14, FL + 0.48, -D + 0.16); b.rotation.x = -0.12; g.add(b); }
      box(1.2, 0.05, 0.3, metal, -rx, FL + 1.55, -D + 0.17);
      for (let i = 0; i < 5; i++) { const h = new T.Mesh(new T.SphereGeometry(0.12, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), new T.MeshPhysicalMaterial({ color: 0x0c0c10, roughness: .3, clearcoat: 1 })); h.position.set(-rx - 0.48 + i * 0.24, FL + 1.6, -D + 0.18); g.add(h); }
      { const cool = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 0.5, 18), M(0xff7a1a, .5)); cool.position.set(s * (W / 2 - 0.45), FL + 0.6, -0.6); g.add(cool); const lid = new T.Mesh(new T.CylinderGeometry(0.21, 0.21, 0.06, 18), M(0xffffff, .5)); lid.position.set(s * (W / 2 - 0.45), FL + 0.88, -0.6); g.add(lid);
        const st = new T.Mesh(new T.BoxGeometry(0.4, 0.35, 0.4), M(0x2a2a2a)); st.position.set(s * (W / 2 - 0.45), FL + 0.18, -0.6); g.add(st); }
      // 계단 (구장으로 올라가는)
      for (let i = 0; i < 3; i++) box(0.9, 0.25, 0.3, conc, s * (W / 2 - 0.55), FL + 0.125 + i * 0.25, -0.35 - i * 0.3);
      g.updateMatrixWorld(true);
      return { g, W, D, floor: FL, spots: [-W * 0.18, W * 0.1, W * 0.3].map(xx => g.localToWorld(new T.Vector3(xx, FL, -0.55))), yaw: g.rotation.y };
    }
    // 지붕 띠 (관중석 끝 위)
    const LA = SEAP ? SEA.b : -150, LB = SEAP ? SEA.a + 360 : 210;   // 바다 구장은 바다 쪽을 비움
    { const pos = [], idx = []; let k = 0; for (let phi = LA; phi <= LB + 1e-6; phi += 3, k++) { const d = bowlDist(F, phi) + DEPTH + 0.6, h = F.wall + DEPTH * F.standSlope, [x0, z0] = polar(d - 8, phi), [x1, z1] = polar(d + 2, phi); pos.push(x0, h + 9, z0, x1, h + 10, z1); if (k) { const i0 = (k - 1) * 2; idx.push(i0, i0 + 2, i0 + 1, i0 + 1, i0 + 2, i0 + 3); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const roof = new T.Mesh(g, new T.MeshStandardMaterial({ color: opt.look === 'day' ? 0xe8edf5 : 0x1a1f2c, roughness: .7, side: T.DoubleSide })); root.add(roof);
      // 관중석 뒤 벽
      const pos2 = [], uv2 = [], idx2 = []; k = 0; let arc2 = 0, prev = null; for (let phi = LA; phi <= LB + 1e-6; phi += 3, k++) { const d = bowlDist(F, phi) + DEPTH + 0.6, h = F.wall + DEPTH * F.standSlope, [x, z] = polar(d, phi); if (prev) arc2 += Math.hypot(x - prev[0], z - prev[1]); prev = [x, z]; pos2.push(x, h, z, x, h + 10, z); uv2.push(arc2 / 64, 0, arc2 / 64, 1); if (k) { const i0 = (k - 1) * 2; idx2.push(i0, i0 + 2, i0 + 1, i0 + 1, i0 + 2, i0 + 3); } }
      const g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.Float32BufferAttribute(pos2, 3)); g2.setAttribute('uv', new T.Float32BufferAttribute(uv2, 2)); g2.setIndex(idx2); g2.computeVertexNormals();
      const ft = facadeTex(opt.look, team);
      root.add(new T.Mesh(g2, new T.MeshStandardMaterial({ map: ft, emissiveMap: ft, emissive: new T.Color(opt.look === 'day' ? 0x000000 : 0xffffff), emissiveIntensity: opt.look === 'night' ? 0.9 : 0.6, color: 0xffffff, roughness: .85, side: T.DoubleSide })));
    }
    // 홈 뒤 그물
    { const c = canvas(64, 64), g = c.getContext('2d'); g.strokeStyle = 'rgba(30,30,30,.55)'; g.lineWidth = 2; g.strokeRect(0, 0, 64, 64); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(220, 60);
      const net = new T.Mesh(new T.CylinderGeometry(17, 17, 9, 40, 1, true, -Math.PI * 0.38, Math.PI * 0.76), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: T.DoubleSide }));
      net.position.y = 5.9; root.add(net);
      const pm = new T.MeshStandardMaterial({ color: 0x2b2f38, roughness: .5, metalness: .6 });
      for (let i = 0; i <= 6; i++) { const a = -Math.PI * 0.38 + Math.PI * 0.76 * i / 6, x = 17 * Math.sin(a), z = 17 * Math.cos(a); const post = new T.Mesh(new T.CylinderGeometry(0.11, 0.14, 10.6, 8), pm); post.position.set(x, 5.3, z); root.add(post); }
      const top = new T.Mesh(new T.TorusGeometry(17, 0.06, 4, 48, Math.PI * 0.76), pm); top.rotation.x = Math.PI / 2; const tg = new T.Group(); tg.rotation.y = -Math.PI * 0.12; tg.position.y = 10.4; tg.add(top); root.add(tg); }

    // 조명탑
    const glows = [], towerPos = [];
    if ((P.lights || opt.look === 'day') && !DOMED) {
      for (const phi of SEAP ? [-118, -72, -32, 58, 88, 125] : [-118, -72, -32, 32, 72, 118]) {
        const d = bowlDist(F, phi) + DEPTH + 6, [x, z] = polar(d, phi), h = F.wall + DEPTH * F.standSlope + 26;
        const pole = new T.Mesh(new T.CylinderGeometry(0.6, 1.0, h, 8), new T.MeshStandardMaterial({ color: 0x3b414e, roughness: .6, metalness: .5 })); pole.position.set(x, h / 2, z); root.add(pole);
        const panel = new T.Group(); panel.position.set(x, h + 3, z); panel.lookAt(0, 0, -30); root.add(panel); towerPos.push(panel.position.clone());
        const frame = new T.Mesh(new T.BoxGeometry(14, 7, 0.8), new T.MeshStandardMaterial({ color: 0x23262e, roughness: .5, metalness: .4 })); panel.add(frame);
        const bulbs = new T.InstancedMesh(new T.PlaneGeometry(1.4, 1.1), new T.MeshBasicMaterial({ color: P.lights ? 0xffffff : 0xcfd6e0, toneMapped: !P.lights, fog: false }), 40);
        const m4 = new T.Matrix4(); let n = 0; for (let yy = 0; yy < 4; yy++) for (let xx = 0; xx < 10; xx++) { m4.makeTranslation(-6.3 + xx * 1.4, -2.4 + yy * 1.6, 0.45); bulbs.setMatrixAt(n++, m4); }
        panel.add(bulbs);
        if (P.lights) { const sp = new T.Sprite(new T.SpriteMaterial({ map: glowTex(), color: 0xfff4dd, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); sp.scale.set(60, 40, 1); sp.position.set(0, 0, 2); panel.add(sp); glows.push(sp); }
      }
    }

    // 전광판 (가운데 관중석 위)
    const board = makeBoard(P, team);
    { // 왼쪽-가운데 관중석 위 (투수 바로 뒤를 가리지 않게)
      const phi = -27, d = bowlDist(F, phi) + DEPTH * 0.82, [x, z] = polar(d, phi), h = F.wall + DEPTH * 0.82 * F.standSlope + 13;
      board.mesh.position.set(x, h, z); board.mesh.lookAt(0, h * 0.35, 0); root.add(board.mesh);
      for (const sx of [-10, 10]) { const leg = new T.Mesh(new T.BoxGeometry(1.2, 16, 1.2), new T.MeshStandardMaterial({ color: 0x2a2f3a, roughness: .7 })); leg.position.set(sx, -16, -1); board.mesh.add(leg); }
    }
    // 카메라 플래시 (밤) — 관중석에 반짝
    let flashes = null;
    if (opt.look !== 'day') {
      const n = 60, pos = new Float32Array(n * 3), r = rngf(17);
      for (let i = 0; i < n; i++) { let phi = -140 + r() * 280; if (Math.abs(phi) < 10) phi += 20; if (SEAP && phi > SEA.a - 3 && phi < SEA.b + 3) phi = SEA.b + 4 + r() * 90; const dd = bowlDist(F, phi) + 3 + r() * (DEPTH - 6), [x, z] = polar(dd, phi); pos.set([x, F.wall + (dd - bowlDist(F, phi)) * F.standSlope + 1, z], i * 3); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
      g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3), 3));
      flashes = new T.Points(g, new T.PointsMaterial({ size: 3.5, vertexColors: true, map: glowTex(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, sizeAttenuation: false }));
      root.add(flashes);
    }

    const env = new T.PMREMGenerator(renderer);
    scene.environment = env.fromScene(new T.RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = P.env;

    let tAcc = 0;
    function update(dt, excite) {
      tAcc += dt;
      fx.update(dt); if (parkObj) parkObj.update(dt, tAcc);
      if (flashes) { const c = flashes.geometry.attributes.color; for (let i = 0; i < c.count; i++) { const on = Math.random() < (0.004 + excite * 0.06) ? 1 : c.getX(i) * 0.82; c.setXYZ(i, on, on, on); } c.needsUpdate = true; }
      for (const g of glows) g.material.opacity = 0.85 + Math.sin(tAcc * 7 + g.id) * 0.04;
    }
    { // 가운데 외야 대형 전광판 (실제 구장처럼 타자 눈 보호벽 위·뒤). 왼쪽 전광판과 같은 화면을 보여 줌
      const d = bowlDist(F, 0) + 0.6 + 17, [x, z] = polar(d, 0), y0 = F.wall + 7.5;
      const scr = new T.Mesh(new T.PlaneGeometry(26, 14.6), board.mesh.material); scr.position.set(x, y0 + 7.4, z); scr.lookAt(0, y0 + 2, 0); root.add(scr);
      const fr = new T.Mesh(new T.BoxGeometry(28.2, 16.8, 1.5), new T.MeshStandardMaterial({ color: 0x14161c, roughness: .6, metalness: .3 })); fr.position.set(0, 0, -0.85); scr.add(fr);
      const by = SEAP ? SEA.y - 2 : 0, base = new T.Mesh(new T.BoxGeometry(40, y0 + 0.4 - by, 6), new T.MeshStandardMaterial({ color: opt.look === 'dusk' ? 0x2a2026 : 0x101319, roughness: .9 })); base.position.set(x, (y0 + 0.4 + by) / 2, z + 3); root.add(base);
    }
    const fx = makeFx(root);
    const parkObj = DOMED ? buildDome(root, F, P, opt, board) : SEAP ? buildSea(root, F, P, opt, towerPos, fx) : null;
    return { root, key, hemi, fill, board, update, look: opt.look, P, bowlDist: phi => bowlDist(F, phi), glowTex, dugouts, park,
      splash: (x, z) => fx.splash(x, z), puff: (x, y, z) => fx.puff(x, y, z) };
  }

  window.HR3F = { build, LOOK, glowTex, polar, parkPhys, domeRoofAt, SEA, DOME };
})();
