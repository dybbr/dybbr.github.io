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
    const a = Math.abs(phi);
    if (a <= 45) return HR3P.fenceDist(F, phi);
    const k = [[45, F.line], [60, 60], [75, 36], [95, 26], [130, 20], [180, 17]];
    for (let i = 1; i < k.length; i++) if (a <= k[i][0]) { const f = (a - k[i - 1][0]) / (k[i][0] - k[i - 1][0]), s = f * f * (3 - 2 * f); return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * s; }
    return 17;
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

  // ---------- 땅 그림 (잔디 줄무늬 · 내야 흙 · 워닝 트랙) ----------
  //   그림 한 장이 x -110~110, z -132~20 을 덮음
  const GX0 = -110, GX1 = 110, GZ0 = -132, GZ1 = 20;
  function groundTexture(F, P, maxAniso) {
    const W = 2048, H = Math.round(W * (GZ1 - GZ0) / (GX1 - GX0));
    const c = canvas(W, H), g = c.getContext('2d');
    const sx = W / (GX1 - GX0), sz = H / (GZ1 - GZ0);
    const X = x => (x - GX0) * sx, Z = z => (z - GZ0) * sz;
    // 잔디 바탕
    g.fillStyle = P.grass; g.fillRect(0, 0, W, H);
    // 줄무늬: 두 파울선과 나란한 띠 → 다이아몬드 무늬
    g.save(); g.translate(X(0), Z(0));
    const stripe = (ang, w, col) => { g.save(); g.rotate(ang); g.fillStyle = col; for (let k = -40; k < 40; k += 2) g.fillRect(k * w * sx, -200 * sz, w * sx, 400 * sz); g.restore(); };
    stripe(45 * D2R, 4.6, P.grassA); stripe(-45 * D2R, 4.6, P.grassB);
    g.restore();
    // 큰 얼룩 · 작은 점 (자연스러움)
    const r = rngf(11);
    for (let i = 0; i < 260; i++) { const x = r() * W, y = r() * H, rr = 20 + r() * 90; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, r() < .5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,220,.035)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    const dirtPath = (fn) => { g.beginPath(); fn(); g.closePath(); };
    // 내야 흙: 마운드에서 29m 원 ∩ 페어 지역 부채꼴
    g.save();
    dirtPath(() => { g.moveTo(X(0), Z(0)); const [x1, z1] = polar(60, -45), [x2, z2] = polar(60, 45); g.lineTo(X(x1), Z(z1)); g.lineTo(X(0), Z(-80)); g.lineTo(X(x2), Z(z2)); });
    g.clip();
    g.fillStyle = P.dirt; g.beginPath(); g.arc(X(0), Z(-RUBBER), 28.96 * sx, 0, Math.PI * 2); g.fill();
    g.restore();
    // 안쪽 잔디 (네모 다이아몬드를 1.3m 안으로 줄임)
    const inset = 1.3, d = B45 - inset * Math.SQRT2;
    g.fillStyle = P.grass; g.beginPath(); g.moveTo(X(0), Z(-inset * Math.SQRT2)); g.lineTo(X(d), Z(-B45)); g.lineTo(X(0), Z(-2 * B45 + inset * Math.SQRT2)); g.lineTo(X(-d), Z(-B45)); g.closePath(); g.fill();
    g.save(); g.clip(); g.globalAlpha = 0.6; g.translate(X(0), Z(0)); g.rotate(45 * D2R); g.fillStyle = P.grassA; for (let k = -10; k < 10; k += 2) g.fillRect(k * 4.6 * sx, -60 * sz, 4.6 * sx, 120 * sz); g.restore();
    // 흙 동그라미: 홈(4m) · 마운드(2.74m) · 1·3루(3m) · 2루
    const circ = (x, z, rr, col) => { g.fillStyle = col || P.dirt; g.beginPath(); g.arc(X(x), Z(z), rr * sx, 0, Math.PI * 2); g.fill(); };
    circ(0, 0, 3.96); circ(0, -17.98, 2.74); circ(B45, -B45, 2.9); circ(-B45, -B45, 2.9);
    // 워닝 트랙
    g.save(); g.beginPath();
    for (let phi = -47; phi <= 47; phi += 1) { const [x, z] = polar(HR3P.fenceDist(F, Math.max(-45, Math.min(45, phi))) + 0.6, phi); phi === -47 ? g.moveTo(X(x), Z(z)) : g.lineTo(X(x), Z(z)); }
    for (let phi = 47; phi >= -47; phi -= 1) { const [x, z] = polar(HR3P.fenceDist(F, Math.max(-45, Math.min(45, phi))) - 4.6, phi); g.lineTo(X(x), Z(z)); }
    g.closePath(); g.fillStyle = P.track; g.fill(); g.restore();
    // 흙 결: 점점이
    const dots = (n, col, a) => { g.fillStyle = col; g.globalAlpha = a; for (let i = 0; i < n; i++) { const x = r() * W, y = r() * H; g.fillRect(x, y, 1 + r() * 1.5, 1 + r() * 1.5); } g.globalAlpha = 1; };
    dots(90000, '#000', 0.05); dots(60000, '#fff', 0.035);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = maxAniso; return t;
  }

  // 홈 근처 고해상도 덧그림 (카메라가 가까워서) — 10m × 10m
  function homeTexture(P, maxAniso) {
    const N = 1024, c = canvas(N, N), g = c.getContext('2d'), s = N / 10, r = rngf(5);
    const X = x => (x + 5) * s, Z = z => (z + 5) * s;
    const gr = g.createRadialGradient(X(0), Z(0), 3.7 * s, X(0), Z(0), 4.05 * s);
    gr.addColorStop(0, P.dirt); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, N, N);
    g.save(); g.beginPath(); g.arc(X(0), Z(0), 3.96 * s, 0, Math.PI * 2); g.clip();
    for (let i = 0; i < 26000; i++) { g.fillStyle = r() < .5 ? 'rgba(0,0,0,.10)' : 'rgba(255,240,220,.07)'; g.fillRect(r() * N, r() * N, 1 + r() * 2, 1 + r() * 2); }
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(60,30,10,.10)'; g.beginPath(); g.ellipse(X(-1 + r() * 2.4), Z(-0.6 + r() * 1.4), 6 + r() * 10, 3 + r() * 5, r() * 3, 0, 7); g.fill(); }
    g.restore();
    // 타석 · 포수석 선
    g.strokeStyle = 'rgba(255,255,255,.93)'; g.lineWidth = 0.076 * s;
    for (const sgn of [-1, 1]) g.strokeRect(X(sgn > 0 ? 0.366 : -1.586), Z(-0.914), 1.22 * s, 1.828 * s);
    g.beginPath(); g.moveTo(X(-0.55), Z(1.0)); g.lineTo(X(-0.55), Z(2.6)); g.lineTo(X(0.55), Z(2.6)); g.lineTo(X(0.55), Z(1.0)); g.stroke();
    // 발자국 (타석 흙이 파인 자국)
    for (const sgn of [-1, 1]) for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(40,20,8,.18)'; g.beginPath(); g.ellipse(X(sgn * (0.85 + r() * 0.35)), Z(-0.4 + r() * 0.8), 8 + r() * 6, 14 + r() * 6, 0.2, 0, 7); g.fill(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = maxAniso; return t;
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

  // ======================================================================
  function build(scene, renderer, opt) {
    const F = opt.F, P = LOOK[opt.look] || LOOK.night, team = opt.team;
    const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const root = new T.Group(); root.name = 'field'; scene.add(root);
    scene.fog = new T.FogExp2(P.fog, P.fogD);
    renderer.toneMappingExposure = P.exposure;
    root.add(skyDome(P));
    if (opt.look === 'night') root.add(stars());
    const clouds = P.clouds ? cloudLayer(9, P.clouds) : null; if (clouds) root.add(clouds);
    // 실사 하늘 (12-08: 힉스필드 구름 사진을 둘레에 감음 · 위쪽은 하늘색으로 스며듦). 못 받으면 그림 구름 그대로
    if (opt.look === 'night' || opt.look === 'dusk') new T.TextureLoader().load((opt.base || '') + `assets/sky_${opt.look}.jpg?v=1`, t => {
      t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.repeat.set(4, 1); t.anisotropy = 4;
      const ac = canvas(4, 256), ag = ac.getContext('2d'), gr = ag.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, '#000'); gr.addColorStop(0.32, '#fff'); gr.addColorStop(1, '#fff'); ag.fillStyle = gr; ag.fillRect(0, 0, 4, 256);
      const at = new T.CanvasTexture(ac);
      const band = new T.Mesh(new T.CylinderGeometry(820, 820, 620, 64, 1, true), new T.MeshBasicMaterial({ map: t, alphaMap: at, transparent: true, side: T.BackSide, depthWrite: false, fog: false, color: opt.look === 'night' ? 0xc8d0e0 : 0xffffff }));
      band.position.y = 250; band.renderOrder = -9; root.add(band); if (clouds) clouds.visible = false;
    }, undefined, () => {});

    // 빛
    const hemi = new T.HemisphereLight(P.hemi[0], P.hemi[1], P.hemi[2]); root.add(hemi);
    const key = new T.DirectionalLight(P.key[0], P.key[1]); key.position.set(...P.key[2]); key.target.position.set(0, 0, -10);
    key.castShadow = true; key.shadow.mapSize.set(opt.shadowSize || 2048, opt.shadowSize || 2048);
    const sc = key.shadow.camera; sc.left = -24; sc.right = 24; sc.top = 26; sc.bottom = -26; sc.near = 10; sc.far = 220; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
    root.add(key, key.target);
    const fill = new T.DirectionalLight(P.fill[0], P.fill[1]); fill.position.set(...P.fill[2]); root.add(fill);

    // 땅
    const gtex = groundTexture(F, P, aniso), nrm = detailNormal(21);
    nrm.repeat.set(220, 152);
    const gmat = new T.MeshStandardMaterial({ map: gtex, normalMap: nrm, normalScale: new T.Vector2(0.55, 0.55), roughness: 0.92, metalness: 0 });
    const gw = GX1 - GX0, gd = GZ1 - GZ0;
    const ground = new T.Mesh(new T.PlaneGeometry(gw, gd, 1, 1), gmat);
    ground.rotation.x = -Math.PI / 2; ground.position.set((GX0 + GX1) / 2, 0, (GZ0 + GZ1) / 2); ground.receiveShadow = true; root.add(ground);
    // 땅 바깥 (관중석 밑) — 그냥 어두운 바닥
    const outer = new T.Mesh(new T.CircleGeometry(600, 48), new T.MeshStandardMaterial({ color: P.grass, roughness: 1 }));
    outer.rotation.x = -Math.PI / 2; outer.position.y = -0.05; root.add(outer);
    // 홈 근처 고해상도
    const home = new T.Mesh(new T.PlaneGeometry(10, 10), new T.MeshStandardMaterial({ map: homeTexture(P, aniso), transparent: true, roughness: .95, normalMap: nrm, normalScale: new T.Vector2(.4, .4), depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    home.material.normalMap = nrm.clone(); home.material.normalMap.repeat.set(10, 10); home.material.normalMap.needsUpdate = true;
    home.rotation.x = -Math.PI / 2; home.position.y = 0.004; home.receiveShadow = true; root.add(home);

    // 선 (파울선) — 얇은 판
    const lineMat = new T.MeshStandardMaterial({ color: 0xf4f4f0, roughness: .8, polygonOffset: true, polygonOffsetFactor: -3 });
    for (const s of [-1, 1]) {
      const len = F.line + 0.3, ln = new T.Mesh(new T.PlaneGeometry(0.1, len - 1.2), lineMat);
      ln.rotation.x = -Math.PI / 2; ln.rotation.z = -s * 45 * D2R;
      const mid = (len + 1.2) / 2; ln.position.set(s * mid * Math.SQRT1_2, 0.006, -mid * Math.SQRT1_2); ln.receiveShadow = true; root.add(ln);
    }
    // 홈플레이트 · 베이스 · 투수판 · 마운드
    const white = new T.MeshStandardMaterial({ color: 0xf6f6f2, roughness: .55 });
    const ps = new T.Shape(); ps.moveTo(-0.216, -0.216); ps.lineTo(0.216, -0.216); ps.lineTo(0.216, 0); ps.lineTo(0, 0.216); ps.lineTo(-0.216, 0); ps.closePath();
    const plate = new T.Mesh(new T.ExtrudeGeometry(ps, { depth: 0.02, bevelEnabled: true, bevelThickness: .006, bevelSize: .008, bevelSegments: 1 }), white);
    plate.rotation.x = Math.PI / 2; plate.position.y = 0.02; plate.receiveShadow = true; root.add(plate);
    for (const [x, z] of [[B45, -B45], [0, -2 * B45], [-B45, -B45]]) { const b = new T.Mesh(new T.BoxGeometry(0.38, 0.08, 0.38), white); b.position.set(x, 0.04, z); b.rotation.y = Math.PI / 4; b.castShadow = true; b.receiveShadow = true; root.add(b); }
    const mound = new T.Mesh(new T.CylinderGeometry(1.0, 2.74, 0.254, 40, 1), new T.MeshStandardMaterial({ color: P.dirt, roughness: 1, normalMap: nrm }));
    mound.position.set(0, 0.127, -17.98); mound.receiveShadow = true; root.add(mound);
    const rub = new T.Mesh(new T.BoxGeometry(0.61, 0.04, 0.15), white); rub.position.set(0, 0.27, -RUBBER); root.add(rub);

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
    const capGeo = new T.BufferGeometry(), cp = [], ci = [];
    for (let i = 0; i <= NSEG; i++) { const phi = -45 + 90 * i / NSEG, d = HR3P.fenceDist(F, phi), [x0, z0] = polar(d, phi), [x1, z1] = polar(d + 0.4, phi); cp.push(x0, F.wall, z0, x1, F.wall, z1, x0, F.wall + 0.12, z0, x1, F.wall + 0.12, z1); if (i < NSEG) { const a = i * 4; ci.push(a + 2, a + 6, a + 3, a + 3, a + 6, a + 7, a, a + 4, a + 2, a + 2, a + 4, a + 6); } }
    capGeo.setAttribute('position', new T.Float32BufferAttribute(cp, 3)); capGeo.setIndex(ci); capGeo.computeVertexNormals();
    root.add(new T.Mesh(capGeo, new T.MeshStandardMaterial({ color: 0xffd400, emissive: 0x332a00, roughness: .5, side: T.DoubleSide })));
    // 파울 폴
    for (const s of [-1, 1]) { const [x, z] = polar(F.line + 0.2, s * 45); const pole = new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 22, 8), new T.MeshStandardMaterial({ color: 0xffd400, emissive: 0x443300 })); pole.position.set(x, 11, z); root.add(pole); }

    // 관중석: 담장(또는 파울 지역 벽) 뒤로 경사. 가운데(±9°)는 타자 눈 보호벽(검은 초록)
    const ctex = crowdTexture(P, 4);
    const crowdMat = new T.MeshStandardMaterial({ map: ctex, roughness: .9, emissive: new T.Color(opt.look === 'night' ? 0x2a2a2a : 0x000000), emissiveMap: ctex });
    const eyeMat = new T.MeshStandardMaterial({ color: 0x0b1a12, roughness: 1 });
    // 실사 사진 질감 (힉스필드로 만든 관중 · 생울타리 사진을 이음매 없이 이어 붙인 것). 못 받으면 그림 질감 그대로
    const TL = new T.TextureLoader(), photo = (u, fn) => TL.load(u, t => { t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; fn(t); }, undefined, () => {});
    photo((opt.base || '') + 'assets/crowd2.jpg?v=1', t => { crowdMat.map = t; crowdMat.emissiveMap = t; crowdMat.color.set(opt.look === 'dusk' ? 0xe6c8bc : 0xd6dae6); crowdMat.emissive.set(opt.look === 'night' ? 0x262626 : 0x141010); crowdMat.needsUpdate = true; });
    photo((opt.base || '') + 'assets/eye.jpg?v=1', t => { t.repeat.set(3, 5); eyeMat.map = t; eyeMat.color.set(0xb8c4b8); eyeMat.needsUpdate = true; });
    const DEPTH = 42, ROWS = 14;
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
    for (const [a, b] of [[-150, -11], [11, 150]]) { const m = new T.Mesh(standGeo(a, b, 1.5, F.wall), crowdMat); m.receiveShadow = false; root.add(m); }
    { // 가운데: 타자 눈 보호벽 (낮은 짙은 초록 비탈 + 나무 울타리 느낌)
      const pos = [], idx = [], uv = []; let k = 0;
      for (let phi = -11; phi <= 11.01; phi += 1, k++) { const d0 = bowlDist(F, phi) + 0.6, [x0, z0] = polar(d0, phi), [x1, z1] = polar(d0 + 14, phi); pos.push(x0, F.wall, z0, x1, F.wall + 7, z1); uv.push(k / 6, 0, k / 6, 1); if (k) { const i0 = (k - 1) * 2; idx.push(i0, i0 + 2, i0 + 1, i0 + 1, i0 + 2, i0 + 3); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const c = canvas(64, 64), x = c.getContext('2d'), r = rngf(8); x.fillStyle = '#0e2a18'; x.fillRect(0, 0, 64, 64); for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(${20 + r() * 30},${60 + r() * 50},${30 + r() * 20},.6)`; x.beginPath(); x.arc(r() * 64, r() * 64, 1 + r() * 3, 0, 7); x.fill(); }
      const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1, 3); t.colorSpace = T.SRGBColorSpace;
      eyeMat.map = t; eyeMat.color.set(0xffffff); root.add(new T.Mesh(g, eyeMat));
      // 옆 관중석 끝을 막는 벽
      for (const sg of [-1, 1]) { const phi = sg * 11, d0 = bowlDist(F, phi) + 0.6, [x0, z0] = polar(d0, phi), [x1, z1] = polar(d0 + DEPTH, phi); const sh = new T.Shape(); sh.moveTo(0, F.wall); sh.lineTo(DEPTH, F.wall + DEPTH * F.standSlope); sh.lineTo(DEPTH, F.wall + DEPTH * F.standSlope + 10); sh.lineTo(14, F.wall + 7); sh.lineTo(0, F.wall + 7); sh.closePath(); const m = new T.Mesh(new T.ShapeGeometry(sh), new T.MeshStandardMaterial({ color: opt.look === 'day' ? 0xb9c3d3 : 0x1a1f2c, side: T.DoubleSide, roughness: .9 })); m.position.set(x0, 0, z0); m.rotation.y = Math.atan2(-(x1 - x0), -(z1 - z0)) + Math.PI / 2; root.add(m); }
    }
    // 홈 뒤 관중석 (±150~180)
    { const m = new T.Mesh(standGeo(150, 210, 2, 1.4), crowdMat); root.add(m); }
    // 파울 지역 낮은 벽 (45°~180°)
    const fw = (s) => { const pos = [], idx = []; let k = 0; for (let a = 45; a <= 180; a += 2.5, k++) { const [x, z] = polar(bowlDist(F, a), s * a); pos.push(x, 0, z, x, 1.4, z); if (k) { const i0 = (k - 1) * 2; idx.push(i0, i0 + 2, i0 + 1, i0 + 1, i0 + 2, i0 + 3); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return new T.Mesh(g, new T.MeshStandardMaterial({ color: P.wall, roughness: .8, side: T.DoubleSide })); };
    root.add(fw(-1), fw(1));
    // 지붕 띠 (관중석 끝 위)
    { const pos = [], idx = []; let k = 0; for (let phi = -150; phi <= 210; phi += 3, k++) { const d = bowlDist(F, phi) + DEPTH + 0.6, h = F.wall + DEPTH * F.standSlope, [x0, z0] = polar(d - 8, phi), [x1, z1] = polar(d + 2, phi); pos.push(x0, h + 9, z0, x1, h + 10, z1); if (k) { const i0 = (k - 1) * 2; idx.push(i0, i0 + 2, i0 + 1, i0 + 1, i0 + 2, i0 + 3); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const roof = new T.Mesh(g, new T.MeshStandardMaterial({ color: opt.look === 'day' ? 0xe8edf5 : 0x1a1f2c, roughness: .7, side: T.DoubleSide })); root.add(roof);
      // 관중석 뒤 벽
      const pos2 = [], uv2 = [], idx2 = []; k = 0; let arc2 = 0, prev = null; for (let phi = -150; phi <= 210; phi += 3, k++) { const d = bowlDist(F, phi) + DEPTH + 0.6, h = F.wall + DEPTH * F.standSlope, [x, z] = polar(d, phi); if (prev) arc2 += Math.hypot(x - prev[0], z - prev[1]); prev = [x, z]; pos2.push(x, h, z, x, h + 10, z); uv2.push(arc2 / 64, 0, arc2 / 64, 1); if (k) { const i0 = (k - 1) * 2; idx2.push(i0, i0 + 2, i0 + 1, i0 + 1, i0 + 2, i0 + 3); } }
      const g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.Float32BufferAttribute(pos2, 3)); g2.setAttribute('uv', new T.Float32BufferAttribute(uv2, 2)); g2.setIndex(idx2); g2.computeVertexNormals();
      const ft = facadeTex(opt.look, team);
      root.add(new T.Mesh(g2, new T.MeshStandardMaterial({ map: ft, emissiveMap: ft, emissive: new T.Color(opt.look === 'day' ? 0x000000 : 0xffffff), emissiveIntensity: opt.look === 'night' ? 0.9 : 0.6, color: 0xffffff, roughness: .85, side: T.DoubleSide })));
    }
    // 홈 뒤 그물
    { const c = canvas(64, 64), g = c.getContext('2d'); g.strokeStyle = 'rgba(30,30,30,.55)'; g.lineWidth = 2; g.strokeRect(0, 0, 64, 64); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(220, 60);
      const net = new T.Mesh(new T.CylinderGeometry(17, 17, 9, 40, 1, true, -Math.PI * 0.38, Math.PI * 0.76), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: T.DoubleSide }));
      net.position.y = 5.9; root.add(net); }

    // 조명탑
    const glows = [];
    if (P.lights || opt.look === 'day') {
      for (const phi of [-118, -72, -32, 32, 72, 118]) {
        const d = bowlDist(F, phi) + DEPTH + 6, [x, z] = polar(d, phi), h = F.wall + DEPTH * F.standSlope + 26;
        const pole = new T.Mesh(new T.CylinderGeometry(0.6, 1.0, h, 8), new T.MeshStandardMaterial({ color: 0x3b414e, roughness: .6, metalness: .5 })); pole.position.set(x, h / 2, z); root.add(pole);
        const panel = new T.Group(); panel.position.set(x, h + 3, z); panel.lookAt(0, 0, -30); root.add(panel);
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
      for (let i = 0; i < n; i++) { let phi = -140 + r() * 280; if (Math.abs(phi) < 10) phi += 20; const dd = bowlDist(F, phi) + 3 + r() * (DEPTH - 6), [x, z] = polar(dd, phi); pos.set([x, F.wall + (dd - bowlDist(F, phi)) * F.standSlope + 1, z], i * 3); }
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
      if (flashes) { const c = flashes.geometry.attributes.color; for (let i = 0; i < c.count; i++) { const on = Math.random() < (0.004 + excite * 0.06) ? 1 : c.getX(i) * 0.82; c.setXYZ(i, on, on, on); } c.needsUpdate = true; }
      for (const g of glows) g.material.opacity = 0.85 + Math.sin(tAcc * 7 + g.id) * 0.04;
    }
    { // 가운데 외야 대형 전광판 (실제 구장처럼 타자 눈 보호벽 위·뒤). 왼쪽 전광판과 같은 화면을 보여 줌
      const d = bowlDist(F, 0) + 0.6 + 17, [x, z] = polar(d, 0), y0 = F.wall + 7.5;
      const scr = new T.Mesh(new T.PlaneGeometry(26, 14.6), board.mesh.material); scr.position.set(x, y0 + 7.4, z); scr.lookAt(0, y0 + 2, 0); root.add(scr);
      const fr = new T.Mesh(new T.BoxGeometry(28.2, 16.8, 1.5), new T.MeshStandardMaterial({ color: 0x14161c, roughness: .6, metalness: .3 })); fr.position.set(0, 0, -0.85); scr.add(fr);
      const base = new T.Mesh(new T.BoxGeometry(40, y0 + 0.4, 6), new T.MeshStandardMaterial({ color: opt.look === 'dusk' ? 0x2a2026 : 0x101319, roughness: .9 })); base.position.set(x, (y0 + 0.4) / 2, z + 3); root.add(base);
    }
    return { root, key, hemi, fill, board, update, look: opt.look, P, bowlDist: phi => bowlDist(F, phi), glowTex };
  }

  window.HR3F = { build, LOOK, glowTex, polar };
})();
