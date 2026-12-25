// [D53-01] 3D 야구장 (games/d3/world.js) — 단위 m. 홈플레이트가 원점, 가운데 담장이 -z 쪽
//   D3.stadium({ mood, live }) → 묶음 (tick(dt) · cheer(세기)). 관중은 한 번에 그리기(InstancedMesh)
//   D3.backdrop({ mood }) → 구장을 한 번만 그려 둔 배경(흐림 조절) : 판 게임 뒤에 깔아 가볍게
(function () {
  'use strict';
  const D3 = window.D3, T = D3.T, PI = Math.PI;
  const CX = 0, CZ = -24, RW = 42;       // 담장 원: 가운데 (0, -24) · 반지름 42 → 가운데 담장 66m
  D3.FIELD = { B: 20, CZ, RW }; const B = 20, H = B / Math.SQRT2;
  D3.BASES = { home: [0, 0], b1: [H, -H], b2: [0, -H * 2], b3: [-H, -H] };
  const SKY = { night: [['#060b2a', 0], ['#0f1d5c', .55], ['#31479e', .9], ['#5a6fc0', 1]], day: [['#1f78e0', 0], ['#5cb0fb', .55], ['#c9e9ff', .95], ['#eef9ff', 1]], dusk: [['#1c2068', 0], ['#7a3f92', .5], ['#e8708a', .8], ['#ffc27a', 1]] };
  const TINT = { night: { g1: '#2f8a35', g2: '#267a2e', d: '#a8663a' }, day: { g1: '#58b83e', g2: '#4aa636', d: '#c98a54' }, dusk: { g1: '#4a9a3c', g2: '#3f8a36', d: '#b87446' } };

  const noise = (g, W, H, n, cols, w, h, seed) => { const r = D3.rnd(seed); for (let i = 0; i < n; i++) { g.fillStyle = cols[(r() * cols.length) | 0]; g.fillRect(r() * W, r() * H, w * (.5 + r()), h * (.5 + r())); } };
  // 잔디: 깎은 줄무늬(두 방향) + 풀잎
  D3.grassTex = (m = 'night', rep = [1, 1]) => { const c = TINT[m] || TINT.night, t = D3.geo('gt' + m, () => D3.ctex(512, 512, (g, W, H) => { g.fillStyle = c.g1; g.fillRect(0, 0, W, H); g.fillStyle = c.g2; g.fillRect(0, 0, W / 2, H); g.fillStyle = 'rgba(255,255,255,.055)'; g.fillRect(0, 0, W, H / 2); noise(g, W, H, 9000, ['rgba(255,255,190,.09)', 'rgba(0,40,0,.13)', 'rgba(120,220,90,.10)'], 1.6, 6, 3); }, { repeat: true })).clone(); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); t.needsUpdate = true; return t; };
  D3.dirtTex = (m = 'night', rep = [1, 1]) => { const c = TINT[m] || TINT.night, t = D3.geo('dt' + m, () => D3.ctex(512, 512, (g, W, H) => { g.fillStyle = c.d; g.fillRect(0, 0, W, H); noise(g, W, H, 7000, ['rgba(255,220,170,.10)', 'rgba(70,30,10,.13)', 'rgba(255,240,210,.07)'], 3, 3, 9); noise(g, W, H, 60, ['rgba(80,40,15,.07)', 'rgba(255,225,180,.07)'], 90, 26, 4); }, { repeat: true })).clone(); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); t.needsUpdate = true; return t; };
  // 바닥 한 겹 (모양 → 눕힌 판). 겹치는 차례는 renderOrder 로 (깊이 싸움 없음)
  const uvWorld = (g, k) => { const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / k, p.getZ(i) / k); return g; };
  const flat = (shape, mat, y, ord, k = 10) => { const g = new T.ShapeGeometry(shape, 28); g.rotateX(-PI / 2); uvWorld(g, k); const m = new T.Mesh(g, mat); m.position.y = y; m.renderOrder = ord; m.receiveShadow = true; return m; };
  const ground = (tex, o = {}) => new T.MeshStandardMaterial({ map: tex, roughness: .95, metalness: 0, depthWrite: o.dw !== false, envMapIntensity: .5 });
  // 내야 그리기 (모양은 -y 가 앞이라 z 를 뒤집어 씀)
  D3.infield = (mood, o = {}) => {
    const g = new T.Group(), gm = ground(D3.grassTex(mood), { dw: false }), dm = ground(D3.dirtTex(mood), { dw: false }), wm = new T.MeshStandardMaterial({ color: '#fbfaf2', roughness: .9, depthWrite: false });
    const R0 = o.r || 90; g.add(flat((() => { const s = new T.Shape(); s.absarc(0, -CZ, R0, 0, PI * 2); return s; })(), gm, 0, -20));
    if (o.track !== false) { const s = new T.Shape(); s.absarc(0, -CZ, RW + .2, 0, PI * 2); const h = new T.Path(); h.absarc(0, -CZ, RW - 4.2, 0, PI * 2, true); s.holes.push(h); g.add(flat(s, dm, .005, -19)); }
    const mr = B * 1.06, my = H * .97, e = 1.6, s = new T.Shape(); s.moveTo(-e, -e * .6); s.lineTo(e, -e * .6); const q = (x) => { const dx = x, dy = x - my; return dx * dx + dy * dy - mr * mr; }; let lo = H, hi = B * 2; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; q(m) > 0 ? hi = m : lo = m; } const ex = lo + e, ey = lo - .2;
    s.lineTo(ex, ey); const a0 = Math.atan2(ey - my, ex); s.absarc(0, my, Math.hypot(ex, ey - my), a0, PI - a0, false); s.lineTo(-e, -e * .6); g.add(flat(s, dm, .01, -18));
    const inn = new T.Shape(), n = 1.7, r = 2.9; inn.moveTo(0, n * 1.6); inn.lineTo(H - n * 1.6, H); inn.lineTo(0, H * 2 - n * 1.6); inn.lineTo(-H + n * 1.6, H); inn.closePath(); g.add(flat(inn, gm, .015, -17));
    const circ = (x, y, rr) => { const c = new T.Shape(); c.absarc(x, y, rr, 0, PI * 2); return c; };
    for (const [x, y, rr] of [[0, 0, 4], [H, H, r], [0, H * 2, r], [-H, H, r]]) g.add(flat(circ(x, y, rr), dm, .02, -16));
    const line = (x0, y0, x1, y1, w = .14) => { const d = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / d * w, ny = (x1 - x0) / d * w; return flat(D3.shape([[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]]), wm, .03, -15); };
    const FE = RW * 1.02; g.add(line(.5, .5, FE * .93, FE * .93), line(-.5, .5, -FE * .93, FE * .93));
    for (const sx of [-1, 1]) { const x0 = sx * .75, x1 = sx * 2.0; g.add(line(x0, -.95, x0, 1.05, .05), line(x1, -.95, x1, 1.05, .05), line(x0, -.95, x1, -.95, .05), line(x0, 1.05, x1, 1.05, .05)); }
    const mound = new T.Mesh(D3.geo('w_mnd', () => { const q = new T.SphereGeometry(1, 32, 8, 0, PI * 2, 0, PI / 2); return q; }), ground(D3.dirtTex(mood, [2, 1]))); mound.scale.set(2.9, .34, 2.9); mound.position.set(0, 0, -H * .95); mound.receiveShadow = true; g.add(mound); g.mound = mound;
    const rub = D3.mesh(D3.rbox(1, .12, .28, .03), D3.mat('base#fbfaf5', { color: '#fbfaf5', roughness: .6 }), 0, .36, -H * .95); g.add(rub);
    if (o.bases !== false) { g.bases = {}; for (const [k, [x, z]] of Object.entries(D3.BASES)) { const b = k === 'home' ? D3.plate(1.0) : D3.base(1.1); if (k !== 'home') b.rotation.y = PI / 4; b.position.x = x; b.position.z = z; g.add(b); g.bases[k] = b; } }
    return g;
  };

  // 관중 한 명 (몸 + 머리, 점 색: 몸은 흰색 → 옷 색을 곱함, 머리는 살색)
  const fan = () => D3.geo('w_fan', () => D3.merge([[new T.SphereGeometry(1, 7, 5), D3.mtx(0, .42, 0, .4, .5, .28), '#ffffff'], [new T.SphereGeometry(1, 7, 5), D3.mtx(0, 1.12, 0, .27, .3, .27), '#ffcfa8'], [new T.SphereGeometry(1, 7, 4, 0, PI * 2, 0, PI / 2), D3.mtx(0, 1.16, 0, .3, .3, .3), '#26242c']]));
  const fanLo = () => D3.geo('w_fanL', () => D3.merge([[new T.LatheGeometry([[0, 0], [.24, .02], [.34, .5], [.31, .74], [.14, .88], [0, .9]].map(p => new T.Vector2(...p)), 7), D3.mtx(0, 0, 0, 1, 1, .78), '#ffffff'], [new T.SphereGeometry(1, 5, 3), D3.mtx(.36, .5, .08, .1, .26, .12, 0, 0, .25), '#ffffff'], [new T.SphereGeometry(1, 5, 3), D3.mtx(-.36, .5, .08, .1, .26, .12, 0, 0, -.25), '#ffffff'], [new T.SphereGeometry(1, 6, 4), D3.mtx(0, 1.14, 0, .3, .31, .29), '#ffcfa8'], [new T.SphereGeometry(1, 7, 2, 0, PI * 2, 0, PI / 2), D3.mtx(0, 1.2, -.02, .33, .3, .33), '#2b2730']]));
  const cheerU = { uT: { value: 0 }, uC: { value: .25 } };
  function crowd(rows, spacing, a0, a1, seed, lo) {
    const r = D3.rnd(seed), list = []; if (a0 == null) list.push(...rows); else for (const [rad, y] of rows) { const n = Math.floor(rad * (a1 - a0) / spacing); for (let i = 0; i < n; i++) if (r() > .1) { const a = a0 + (i + r() * .3) / n * (a1 - a0); list.push([Math.sin(a) * rad, y, -Math.cos(a) * rad, -a + (r() - .5) * .5, r()]); } }
    const mt = new T.MeshStandardMaterial({ vertexColors: true, roughness: .8, envMapIntensity: .5 }); mt.onBeforeCompile = s => { s.uniforms.uT = cheerU.uT; s.uniforms.uC = cheerU.uC; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT; uniform float uC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3; transformed.y += abs(sin(uT * (4.0 + fract(ph) * 3.0) + ph)) * uC * step(.35, fract(ph * 1.31));'); };
    const m = new T.InstancedMesh(lo ? fanLo() : fan(), mt, list.length), M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), c = new T.Color(), S = new T.Vector3(), COL = ['#e0202c', '#e0202c', '#e0202c', '#f4f4f6', '#1f56d8', '#ffc21f', '#15171d', '#ff7a9a', '#38b0e8', '#3fae5a'];
    list.forEach((l, i) => { M.compose(new T.Vector3(l[0], l[1], l[2]), q.setFromEuler(e.set(0, l[3], 0)), S.setScalar(.92 + l[4] * .25)); m.setMatrixAt(i, M); m.setColorAt(i, c.set(COL[(r() * COL.length) | 0]).multiplyScalar(.8 + r() * .3)); }); m.frustumCulled = !!lo; return m;
  }
  const ring = (pts, mat, a0, a1, seg = 96) => { const m = new T.Mesh(new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg, PI - a1, a1 - a0), mat); m.receiveShadow = true; return m; };   // a=0 이 가운데 담장(-z)
  const adTex = mood => D3.geo('w_ad' + mood, () => D3.ctex(2048, 96, (g, W, H) => { const it = [['대연초 야구부', '#c8182a', '#fff'], ['GO! 부캉이', '#1546c8', '#ffe14a'], ['DAEYEON', '#101a4a', '#fff'], ['홈런!', '#e88a00', '#fff'], ['BUSAN', '#0d6b3c', '#fff'], ['파이팅!', '#7a1fb0', '#ffe14a'], ['PLAY BALL', '#101a4a', '#7ff3ff'], ['부캉이와 홈까지', '#c8182a', '#fff']], w = W / it.length; it.forEach(([t, b, c], i) => { g.fillStyle = b; g.fillRect(i * w, 0, w + 1, H); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(i * w, 0, w, H * .4); g.font = `62px ${/[가-힣]/.test(t) ? D3.F.title : D3.F.num}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,.35)'; g.fillStyle = c; g.strokeText(t, (i + .5) * w, H / 2 + 5, w - 18); g.fillText(t, (i + .5) * w, H / 2 + 5, w - 18); }); }, { repeat: true }));

  D3.adTex = adTex;
  D3.skyTex = mood => D3.geo('w_sky' + mood, () => D3.ctex(1024, 512, (g, W, H) => {
    const q = g.createLinearGradient(0, 0, 0, H * .53); (SKY[mood] || SKY.night).forEach(([c, s]) => q.addColorStop(s, c)); g.fillStyle = q; g.fillRect(0, 0, W, H); const r = D3.rnd(11);
    if (mood !== 'day') for (let i = 0; i < 420; i++) { const y = r() * H * (mood === 'dusk' ? .25 : .45); g.fillStyle = `rgba(255,255,255,${(.25 + r() * .75) * (1 - y / (H * .5))})`; const s = r() < .06 ? 2 : 1; g.fillRect(r() * W, y, s, s); }
    const cloud = (x, y, s, a, c) => { for (let i = 0; i < 16; i++) { const px = x + (r() - .5) * s * 2.4, py = y + (r() - .5) * s * .5, rr = s * (.3 + r() * .4); const z = g.createRadialGradient(px, py, 0, px, py, rr); z.addColorStop(0, `rgba(${c},${a})`); z.addColorStop(1, `rgba(${c},0)`); g.fillStyle = z; g.fillRect(px - rr, py - rr, rr * 2, rr * 2); } };
    if (mood === 'day') for (let i = 0; i < 17; i++) cloud(r() * W, H * (.18 + r() * .27), 18 + r() * 34, .34, '255,255,255'); else for (let i = 0; i < 12; i++) cloud(r() * W, H * (.3 + r() * .18), 26 + r() * 30, .12, mood === 'dusk' ? '255,190,170' : '130,150,230');
  }));

  // ---------- 구장 전체 ----------
  D3.stadium = (o = {}) => {
    const mood = o.mood || D3.moodName, g = new T.Group(), arc = o.arc || 2.35, a0 = -arc, a1 = arc, q = o.q == null ? D3.Q : o.q, night = mood !== 'day';
    const sky = new T.Mesh(new T.SphereGeometry(320, 32, 20), new T.MeshBasicMaterial({ map: D3.skyTex(mood), side: T.BackSide, depthWrite: false, fog: false, toneMapped: false })); sky.rotation.y = .6; sky.renderOrder = -30; g.add(sky); g.sky = sky;
    if (o.field !== false) { g.field = D3.infield(mood, o); g.add(g.field); }
    const ringG = new T.Group(); ringG.position.set(CX, 0, CZ); g.add(ringG);
    // 담장 (광고) + 노란 테
    const wt = adTex(mood).clone(); wt.wrapS = T.RepeatWrapping; wt.repeat.set(Math.round(arc * 2), 1); wt.needsUpdate = true; const wall = new T.Mesh(new T.CylinderGeometry(RW, RW, 2.6, 120, 1, true, PI - a1, a1 - a0), new T.MeshStandardMaterial({ map: wt, side: T.BackSide, roughness: .5, emissive: '#ffffff', emissiveMap: wt, emissiveIntensity: night ? .22 : .05 })); wt.repeat.x *= -1; wall.position.y = 1.3; ringG.add(wall);
    ringG.add(ring([[RW - .12, 2.6], [RW - .12, 2.78], [RW + .3, 2.78], [RW + .3, 2.6]], D3.mat('w_yel', { color: '#ffc21f', roughness: .5, side: T.DoubleSide }), a0, a1));
    // 계단 관중석 1층 · 2층
    const con = D3.mat('w_con' + mood, { color: mood === 'day' ? '#9db2cc' : '#33457e', roughness: .85, side: T.DoubleSide }), dk = D3.mat('w_dk' + mood, { color: mood === 'day' ? '#4a6590' : '#18224e', roughness: .8, side: T.DoubleSide });
    const deck = (r0, y0, n, dr, dy) => { const p = [[r0, y0 - 1.2]], rows = []; for (let i = 0; i < n; i++) { const r = r0 + i * dr, y = y0 + i * dy; p.push([r, y], [r + dr, y]); rows.push([r + dr * .55, y]); } return [p, rows]; };
    const [p1, r1] = deck(RW + 1.2, 3.1, 10, 1.55, .95), [p2, r2] = deck(RW + 13.5, 15.6, 9, 1.55, 1.2); ringG.add(ring(p1, con, a0, a1), ring(p2, con, a0, a1), ring([[RW + 13.5, 14.0], [RW + 13.5, 15.4], [RW + 18, 15.4]], dk, a0, a1), ring([[RW + 17, 3], [RW + 17, 14.4]], dk, a0, a1));
    const rb = new T.Mesh(new T.CylinderGeometry(RW + 13.45, RW + 13.45, 1.25, 120, 1, true, PI - a1, a1 - a0), new T.MeshBasicMaterial({ color: night ? '#3f8dff' : '#2f6fd0', side: T.BackSide, map: wt, toneMapped: false })); rb.position.y = 14.72; ringG.add(rb);
    const roof = ring([[RW + 22, 31], [RW + 30, 33.5], [RW + 30, 34.2], [RW + 21.6, 31.5]], dk, a0, a1); ringG.add(roof);
    const sp = [2.6, 1.75, 1.3][q]; g.crowd = [crowd(r1, sp, a0, a1, 21), crowd(r2, sp * 1.08, a0, a1, 77)]; ringG.add(...g.crowd);
    // 전광판
    const sb = new T.Group(); sb.position.set(0, 27.5, -RW - 17); sb.add(D3.mesh(D3.rbox(38, 14, 2.4, .6), D3.mat('w_sb', { color: '#0c1230', roughness: .6 }), 0, 0, 0, false)); const scr = D3.panel(36, 12, (c, w, h) => { c.fillStyle = '#04081c'; c.fillRect(0, 0, w, h); const z = c.createLinearGradient(0, 0, w, 0); z.addColorStop(0, '#c8182a'); z.addColorStop(1, '#1546c8'); c.fillStyle = z; c.fillRect(0, 0, w, 3.4); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.font = `2.5px ${D3.F.title}`; c.fillText('대연초 야구부', w / 2, 1.85); c.font = `5.4px ${D3.F.num}`; c.fillStyle = '#ffd23f'; c.fillText(o.board || 'DAEYEON', w / 2, 7.2, w - 3); c.font = `1.6px ${D3.F.num}`; c.fillStyle = '#7ff3ff'; c.fillText('PLAY  BALL !', w / 2, 10.9); }, { k: 24, solid: true }); scr.position.z = 1.3; sb.add(scr); ringG.add(sb); g.screen = scr;
    // 조명탑
    const bulb = D3.geo('w_blb', () => D3.ctex(128, 96, (c, W, H) => { c.fillStyle = '#26304e'; c.fillRect(0, 0, W, H); for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) { const X = 11 + x * 21, Y = 12 + y * 24, z = c.createRadialGradient(X, Y, 1, X, Y, 11); z.addColorStop(0, '#fff'); z.addColorStop(.6, '#fff6d8'); z.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = z; c.fillRect(X - 11, Y - 12, 22, 24); } }));
    for (const a of [-1.55, -.95, -.42, .42, .95, 1.55]) { const x = Math.sin(a) * (RW + 33), z = -Math.cos(a) * (RW + 33), tw = new T.Group(); tw.position.set(x, 0, z); tw.rotation.y = -a; tw.add(D3.mesh(D3.geo('w_pol', () => new T.CylinderGeometry(.6, 1, 48, 8)), dk, 0, 24, 0, false)); const p = new T.Mesh(new T.PlaneGeometry(14, 10), new T.MeshBasicMaterial({ map: bulb, toneMapped: false, color: night ? '#ffffff' : '#aab4c8' })); p.position.set(0, 49, .6); p.rotation.x = .3; tw.add(p, D3.mesh(D3.rbox(14.6, 10.6, .8, .3), dk, 0, 49, -.1, false)); if (night) { const h = D3.halo(17, mood === 'dusk' ? '#ffd9a0' : '#e8f0ff', .85); h.position.set(0, 49, 9); tw.add(h); } ringG.add(tw); }
    g.cheer = v => { g.ch = Math.max(g.ch || 0, v); }; g.ch = 0; g.tick = dt => { cheerU.uT.value += dt; g.ch = Math.max(0, g.ch - dt * .45); cheerU.uC.value = .16 + Math.min(1, g.ch) * .75; };
    return g;
  };

  // ---------- 2D 그림 자리에 꼭 맞춘 구장 ----------
  //   D3.park({ home, b1, b2, b3 }) : 화면(무대 px)의 홈 · 1 · 2 · 3루 자리에 3D 구장을 맞춤 → 말 · 글자 · 누르는 자리는 2D 그대로
  //   멀리 갈수록 작아지는 그림이면 진짜 원근 카메라를 거꾸로 풀고(persp), 위에서 본 네모 그림이면 비스듬히 내려다본 바닥(th)
  //   .use(true/false) 카메라 켜기 · .stand(물건, x, y, 키px, 도는 각, {y 높이px, up}) · .at(x, y, 높이px)
  D3.park = ({ home, b1, b2, b3, mood = 'night', th = .95, eye = 5200, st: so = {} } = {}) => {
    const w = b1[0] - b3[0], m = (b1[1] + b3[1]) / 2, r = (home[1] - m) / (m - b2[1]), persp = r > 1.06, P = { persp }; let u, py = null;
    if (persp) { const z = 2 * H / (r - 1), A = (home[1] - m) * z * (z + H) / H; eye = w * (z + H) / (2 * H); u = eye / z; py = home[1] - A / z; th = 0; }
    const g = P.g = D3.slope(th, home[0], home[1]), st = P.st = D3.stadium({ mood, arc: 2.35, q: Math.max(0, D3.Q - 1), ...so }); g.add(st); if (!persp) st.crowd[1].visible = false; let key = '';
    P.eye = eye; P.use = on => { D3.setEye(on ? eye : 1150); if (persp) { if (P.sw == null) P.sw = [D3.sway, D3.tiltAmt]; D3.sway = P.sw[0] * (on ? .12 : 1); D3.tiltAmt = P.sw[1] * (on ? .12 : 1); } D3.eyeBase.x = on && persp ? home[0] : null; D3.eyeBase.y = on && persp ? py : null; if (on) P.fit(); };
    P.fit = () => { const L = D3.L, k = [L.cx, L.cy].join(); if (k === key) return; key = k; const h = g.at(home[0], home[1]); if (persp) st.scale.setScalar(u); else { const a = g.at(b1[0], m), b = g.at(b2[0], b2[1]); st.scale.set((a.x - h.x) / H, (a.x - h.x) / H, (h.z - b.z) / (2 * H)); } st.position.set(h.x, 0, h.z); };
    P.at = (x, y, up = 0) => g.at(x, y, up);
    P.stand = (o, x, y, h, yaw = 0, q = {}) => {
      if (!persp) return g.stand(o, x, y, h, yaw, q);
      const a = g.at(x, y, q.y || 0), t = Math.atan2(home[1] - py - (q.y || 0), eye - a.z); D3.stand(o, a.x, q.y || 0, a.z, t, q.up == null ? .3 : q.up, yaw, h * a.k, q.rx || 0, q.rz || 0); return a;
    };
    P.yaw = (dx, dy) => Math.atan2(dx, dy / (persp ? .7 : Math.sin(th))); return P;
  };

  // ---------- 옆으로 달리는 구장 ----------
  //   1 = 캐릭터 키. 달리는 줄이 z=0, 뒤로 풀밭 · 흙 · 담장 · 관중석 · 조명탑. .scroll(x) 로 끝없이 이어짐 (P 마다 되풀이)
  //   o: { grass: 뒤쪽 풀이 시작되는 자리, wall: 담장 자리, wallH, track: 담장 앞 흙길 폭, front: 앞쪽 풀이 시작되는 자리(없으면 흙), line: 흰 줄 자리(여러 개면 배열), decks: 관중석 층 수, only: 바닥 없이 담장 · 관중석만 }
  D3.strand = (o = {}) => {
    const mood = o.mood || D3.moodName, g = new T.Group(), R = new T.Group(), P = 34, A = -22, W = P + 44, cx = A + W / 2, q = D3.Q, zw = -(o.wall == null ? 10.5 : o.wall), night = mood !== 'day', cr = D3.rnd(5); g.add(R);
    const flat = (tex, w, z0, z1, y, u, m = {}) => { const t = tex.clone(); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(w / u, Math.abs(z1 - z0) / u); t.needsUpdate = true; const p = new T.Mesh(D3.geo('plane1', () => new T.PlaneGeometry(1, 1)), new T.MeshStandardMaterial({ map: t, roughness: .95, envMapIntensity: .5, polygonOffset: true, polygonOffsetFactor: -y * 100, polygonOffsetUnits: -y * 400, ...m })); p.rotation.x = -PI / 2; p.scale.set(w, Math.abs(z1 - z0), 1); p.position.set(cx, y, (z0 + z1) / 2); p.receiveShadow = true; R.add(p); return p; };
    const U = P / 14, gz = o.grass || -1.25; if (!o.only) flat(D3.dirtTex(mood), W, 11.5, gz - .4, 0, U); const tk = o.track == null ? 1.5 : o.track; if (!o.only) flat(D3.grassTex(mood), W, gz, zw + tk, .004, U * 3); if (tk) flat(D3.dirtTex(mood), W, zw + tk, zw - .1, .006, U); if (o.front != null) flat(D3.grassTex(mood), W, 11.5, o.front, .004, U * 3);
    for (const lz of [].concat(o.line == null ? -.72 : o.line)) { const ln = D3.mesh(D3.geo('plane1', () => 0), D3.mat('st_ln', { color: '#fffdf4', roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), cx, .008, lz, false); ln.rotation.x = -PI / 2; ln.scale.set(W, .1, 1); ln.receiveShadow = true; R.add(ln); }
    // 풀 끝 (도톰한 잔디 테)
    const bl = D3.many(D3.geo('st_bl', () => { const c = new T.ConeGeometry(.035, .16, 4); c.translate(0, .06, 0); return c; }), D3.mat('st_bl', { color: '#ffffff', roughness: .9 }), 900, false, true), nb = [260, 520, 860][q], BS = o.blade || 1; bl.begin(); for (let i = 0; i < nb; i++) { const x = A + (i + cr()) / nb * W; bl.put(x, 0, (o.front != null && i % 2 ? o.front : gz) + (cr() - .5) * .16, [1.2 * BS, (.8 + cr() * .7) * BS, 1.2 * BS], cr() * .5 - .1, cr() * 3, cr() * .5 - .25, ['#2f9a34', '#3fb03c', '#1f7d2b'][i % 3]); } bl.end(); bl.receiveShadow = true; R.add(bl);
    // 담장
    const WH = o.wallH || 2.1, wt = adTex(mood).clone(); wt.wrapS = T.RepeatWrapping; wt.repeat.set(W / P, 1); wt.offset.x = 0; wt.needsUpdate = true; const wall = new T.Mesh(D3.geo('plane1', () => 0), new T.MeshStandardMaterial({ map: wt, color: night ? '#aeb8d8' : '#ffffff', roughness: .5, emissive: '#ffffff', emissiveMap: wt, emissiveIntensity: night ? .16 : .05 })); wall.scale.set(W, WH, 1); wall.position.set(cx, WH / 2, zw); wall.receiveShadow = true; R.add(wall);
    const bx = (y, z, h, d, m) => { const b = D3.mesh(D3.geo('box1', () => new T.BoxGeometry(1, 1, 1)), m, cx, y, z, false); b.scale.set(W, h, d); b.receiveShadow = true; R.add(b); return b; };
    bx(WH + .06, zw, .12, .3, D3.mat('w_yel', { color: '#ffc21f', roughness: .5, side: T.DoubleSide })); const con = D3.mat('st_con' + mood, { color: night ? '#2b3a74' : '#9db2cc', roughness: .85 }), dk = D3.mat('st_dk' + mood, { color: night ? '#141d48' : '#4a6590', roughness: .8 });
    // 관중석 두 층
    const list = [], sp = [.8, .56, .46][q]; const deck = (z0, y0, n, dz, dy) => { for (let i = 0; i < n; i++) { const y = y0 + i * dy, z = z0 - i * dz; bx(y - dy / 2 - .3, z - dz / 2, dy + .6, dz, con); const k = Math.round(P / sp); const row = []; for (let j = 0; j < k; j++) if (cr() > .1) row.push([j * P / k + cr() * .25, cr() * .5 - .25, cr()]); for (let m = -1; m < 3; m++) for (const [x, a, r] of row) { const X = x + m * P; if (X > A && X < A + W) list.push([X, y, z - dz * .5, a, r]); } } };
    deck(zw - .4, WH + .05, 8, .5, .34); const z2 = zw - 4.6, y2 = WH + 3.9; const D2 = (o.decks || 2) > 1; if (D2) { bx(y2 - .1, z2 + .1, .5, .2, dk); bx(y2 - 1.2, z2 - .5, 1.9, .3, dk); deck(z2, y2 + .1, 6, .5, .42); }
    const neon = new T.Mesh(D3.geo('plane1', () => 0), new T.MeshBasicMaterial({ toneMapped: false, map: (() => { const t = D3.ctex(1024, 16, (c, w, h) => { ['#ff2ea6', '#36e6ff', '#ff2ea6', '#ffd23f'].forEach((k, i) => { c.fillStyle = k; c.fillRect(i * w / 4 + 6, 0, w / 4 - 12, h); }); }); t.wrapS = T.RepeatWrapping; t.repeat.set(W / P * 2, 1); return t; })() })); neon.scale.set(W, .13, 1); neon.position.set(cx, y2 - .02, z2 + .21); if (night && D2) R.add(neon);
    const z3 = D2 ? z2 - 3.4 : zw - 5, y3 = D2 ? y2 + 3.7 : WH + 2.9; bx(y3 - 1.6, z3 - .2, 3.6, .3, dk); if (D2) bx(y3 + .15, z3 + .9, .22, 3, dk);
    // 낮: 깃발 줄
    if (!night) { const fl = D3.many(D3.geo('st_fl', () => { const s = new T.Shape(); s.moveTo(-.24, 0); s.lineTo(.24, 0); s.lineTo(0, -.5); s.closePath(); return new T.ShapeGeometry(s); }), new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .7 }), 200, false, true); fl.begin(); const n = Math.round(W / .8); for (let i = 0; i < n && i < 200; i++) fl.put(A + i * W / n, -(y3 + .55 - Math.sin((i % 8) / 8 * PI) * .3), z3 + .1, 1, 0, 0, 0, ['#e8202e', '#ffd23f', '#ffffff', '#1f56d8'][i % 4]); fl.end(); R.add(fl); }
    const S = .5, CH = P / 6; for (let x = A; x < A + W; x += CH) { const cm = crowd(list.filter(l => l[0] >= x && l[0] < x + CH).map(l => [l[0] / S, l[1] / S, l[2] / S, l[3], l[4]]), 0, null, null, 9, true); cm.scale.setScalar(S); cm.computeBoundingSphere(); R.add(cm); }     // 토막으로 나눠 안 보이는 쪽은 안 그림
    // 조명탑
    const bulb = D3.geo('st_blb', () => D3.ctex(128, 96, (c, w, h) => { c.fillStyle = '#26304e'; c.fillRect(0, 0, w, h); for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) { const X = 11 + x * 21, Y = 16 + y * 32, z = c.createRadialGradient(X, Y, 1, X, Y, 12); z.addColorStop(0, '#fff'); z.addColorStop(.6, '#fff6d8'); z.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = z; c.fillRect(X - 12, Y - 13, 24, 26); } })), bm = new T.MeshBasicMaterial({ map: bulb, toneMapped: false, color: night ? '#fff' : '#aab4c8' }); g.lamps = [];
    for (let x = A - A % 8.5; x < A + W; x += 8.5) { const p = new T.Mesh(D3.geo('st_lp', () => new T.PlaneGeometry(2.4, 1.3)), bm); p.position.set(x, y3 + 2.9, z3); p.rotation.x = .2; const pole = D3.mesh(D3.geo('st_pl', () => new T.CylinderGeometry(.09, .14, 3, 8)), dk, x, y3 + 1.3, z3 - .1, false); R.add(p, pole); if (night) { const h = D3.halo(3.4, '#bcd8ff', .5); h.position.set(x, y3 + 2.9, z3 + .3); R.add(h); g.lamps.push(h); } }
    const sky = new T.Mesh(D3.geo('plane1', () => 0), new T.MeshBasicMaterial({ map: D3.skyTex(mood), fog: false, toneMapped: false, depthWrite: false })); sky.scale.set(150, 75, 1); sky.position.set(0, 4, -34); sky.renderOrder = -40; g.add(sky);
    g.scroll = x => { R.position.x = -(((x % P) + P) % P); }; g.scroll(0); g.P = P;
    g.cheer = v => { g.ch = Math.max(g.ch || 0, v); }; g.ch = 0; g.tick = dt => { cheerU.uT.value += dt; g.ch = Math.max(0, g.ch - dt * .45); cheerU.uC.value = .16 + Math.min(1, g.ch) * .75; }; return g;
  };

  // ---------- 홈플레이트 뒤 카메라 (타자 시점 게임: 퀴즈 · 홈런 한 방) ----------
  //   D3.plateCam({ arc }) : 2D 사진 위 자리 V { plate, mound, batFoot, batH, pitH } 에 꼭 맞는 원근 카메라 + 구장
  //   .fit(V) 자리 맞춤 · .look(f 배율, px, py) · .at(화면 x, y, 깊이, 벡터) · .put(물건, x, y, 반지름px, 깊이) · .D(tt) 투구 진행(0 손 ~ 1 존) → 깊이
  D3.plateCam = (o = {}) => {
    const U = 1.6, MD = H * .95, W = new T.Group(); D3.root.add(W); const P = { W, H: U, C: null }, cam = P.cam = D3.hcam(.3, 420).fxPlane(5); D3.scene.fog = new T.Fog('#0d1746', 36, 150); const st = P.st = D3.stadium({ mood: 'night', arc: 1.35, q: Math.max(0, D3.Q - 1), ...o }); W.add(st); let key = '', Z = null;
    P.fit = V => {
      const k = [V.batH, V.pitH, V.plate.x, V.plate.y, V.mound.x, V.mound.y].join(); if (k === key) return P.C; key = k; const r = (V.batFoot.y - V.mound.y) / (V.batH - V.pitH), h = r * U, py = V.mound.y - r * V.pitH, f = MD / (h * (1 / (V.mound.y - py) - 1 / (V.plate.y - py))), dp = f * h / (V.plate.y - py);
      const C = P.C = { h, py, px: V.mound.x, f, dp, db: f * h / (V.batFoot.y - py), dm: f * h / (V.mound.y - py) }; st.position.set((V.plate.x - C.px) * dp / f, 0, -dp); Z = { f, px: C.px, py }; return C;
    };
    P.look = (z, px, py) => { D3.cam = cam; Z = { f: P.C.f * z, px, py }; cam.look3(0, P.C.h, 0, Z.f, px, py); };
    P.at = (x, y, d, v, raw) => { const q = raw || Z; return v.set((x - q.px) * d / q.f, P.C.h - (y - q.py) * d / q.f, -d); };
    P.put = (ob, x, y, r, d, raw) => { P.at(x, y, d, ob.position, raw); ob.scale.setScalar(r * d / (raw || Z).f); };
    P.D = tt => 1 / (1 / P.C.dm + (1 / P.C.db - 1 / P.C.dm) * Math.min(1.15, tt));
    P.foot = (V, ob, w) => { const C = P.C, b = w === 'bat'; P.at(b ? V.batFoot.x - V.batH * .1 : V.mound.x, b ? V.batFoot.y : V.mound.y, b ? C.db : C.dm, ob.position, C); ob.position.y = b ? 0 : .3; };
    // 스윙 그림 번호(2D 연속 그림) → 3D 스윙 진행
    const PT = [[0, 0], [38, .02], [70, .2], [76, .4], [82, .47], [100, .62]]; P.swing = f => { if (typeof f !== 'number') return .62; for (let i = 1; i < PT.length; i++) if (f <= PT[i][0]) { const a = PT[i - 1], b = PT[i]; return a[1] + (b[1] - a[1]) * (f - a[0]) / (b[0] - a[0]); } return .62; };
    P.team = { bat: { jersey: '#e0202c', sleeve: '#15171d', hat: 'helmet', hatC: '#15171d', chest: null, back: ['17', '#ffffff', '#15171d'] }, pit: { jersey: '#1f56d8', sleeve: '#ffffff', hatC: '#1f56d8', brimC: '#ffffff', logo: ['A', '#ffffff', '#12306e'], trim: '#ffffff', belt: '#ffffff', chest: null } };
    P.batter = () => { const b = D3.char('kid', P.team.bat); b.hold(b.b = D3.bat(.82), 'R'); b.scale.setScalar(U * .82); b.rotation.y = PI / 2 + .28; W.add(b); return b; };
    P.pitcher = (ov = {}) => { const p = D3.char('kid', { ...P.team.pit, ...ov }), gl = D3.item('mitt'); gl.scale.setScalar(.16); gl.rotation.x = -.6; p.hold(gl, 'L'); p.hold(p.b = D3.ball('white', .07), 'R'); p.scale.setScalar(U); W.add(p); return p; };
    P.fielders = () => [[-7, -25, .3], [7.5, -26, -.3], [1.5, -52, 0]].map(([x, z, r]) => { const f = D3.char('kid', P.team.pit, { lo: 1 }); f.scale.setScalar(U); f.position.set(x, 0, z); f.rotation.y = r; f.play('ready'); st.add(f); return f; });
    return P;
  };

  // ---------- 한 번만 그려 두는 배경 ----------
  //   cam: { p: 눈 자리, l: 보는 곳, fov } (m). 게임 판 뒤 먼 곳(z)에 걸어 두면 폰을 기울일 때 판과 따로 움직여 깊이가 남
  const BK = {};
  D3.bake = (o = {}) => {
    const mood = o.mood || D3.moodName, C = o.cam || { p: [0, 7.5, 20], l: [0, 9.5, -40], fov: 58 }, W = o.w || (D3.Q > 1 ? 1024 : 768), H = o.h || Math.round(W * 1.5), key = mood + JSON.stringify(C) + W + H; if (BK[key]) return BK[key];
    const s = new T.Scene(), st = D3.stadium({ mood, ...o, q: Math.max(1, D3.Q) }), M = D3.MOOD[mood], cam = new T.PerspectiveCamera(C.fov, W / H, .2, 700); s.add(st); cam.position.set(...C.p); cam.lookAt(...C.l);
    const k = new T.DirectionalLight(M.key, M.ki * .85); k.position.set(-30, 60, 40); const h = new T.HemisphereLight(M.sky, M.grd, M.hi * 1.2); s.add(k, h); s.environment = D3.scene.environment; s.environmentIntensity = .6;
    const rt = new T.WebGLRenderTarget(W, H, { samples: D3.Q ? 4 : 0, colorSpace: T.SRGBColorSpace, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); const R = D3.R, sh = R.shadowMap.enabled; R.shadowMap.enabled = false;
    const old = R.getRenderTarget(), tm = R.toneMapping; cheerU.uT.value = 3; cheerU.uC.value = .3; R.setRenderTarget(rt); R.render(s, cam); R.setRenderTarget(old); R.shadowMap.enabled = sh; R.toneMapping = tm;
    st.traverse(x => { if (x.isInstancedMesh) x.dispose(); }); return BK[key] = rt.texture;
  };
  D3.backdrop = (o = {}) => {
    const z = o.z || -650, m = new T.Mesh(D3.geo('plane1', () => new T.PlaneGeometry(1, 1)), new T.ShaderMaterial({ depthWrite: false, uniforms: { t: { value: null }, uA: { value: 1 }, uB: { value: o.blur == null ? 1.6 : o.blur }, uD: { value: new T.Vector3(o.top == null ? .5 : o.top, o.mid == null ? .3 : o.mid, o.bot == null ? .62 : o.bot) }, uC: { value: new T.Color(o.tint || '#04071a') } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D t; uniform float uB, uA; uniform vec3 uD, uC; varying vec2 v;
        void main(){ vec2 u = v; if (uA > 1.) u.x = .5 + (v.x - .5) / uA; else u.y = .5 + (v.y - .5) * uA; vec2 px = uB / vec2(textureSize(t, 0)); vec3 c = vec3(0.); float w = 0.;
          for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) { float k = 1. / (1. + float(i * i + j * j)); c += texture(t, u + vec2(i, j) * px, uB * .6).rgb * k; w += k; } c /= w;
          float d = v.y > .5 ? mix(uD.y, uD.x, (v.y - .5) * 2.) : mix(uD.z, uD.y, v.y * 2.); c = mix(c, uC, d); gl_FragColor = vec4(c, 1.);
#include <colorspace_fragment>
        }` })); m.renderOrder = -50; m.frustumCulled = false;
    m.fit = () => { const L = D3.L, k = (D3.EYE - z) / D3.EYE, w = (L.x1 - L.x0) * k * 1.22, h = (L.y1 - L.y0) * k * 1.12; m.position.set(L.cx, -L.cy, z); m.scale.set(w, h, 1); const t = m.material.uniforms.t.value; if (t) { const im = t.image, ar = (im.width / im.height) / (w / h); m.material.uniforms.uA.value = ar > 1 ? ar : ar; } };
    m.mood = md => { m.material.uniforms.t.value = D3.bake({ ...o, mood: md }); m.fit(); }; m.mood(o.mood || D3.moodName); return m;
  };
})();
