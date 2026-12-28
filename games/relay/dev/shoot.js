// [D58-02] 2D 화면용 그림 찍기 (dev/shoot.html?3d=1&3dfreeze&3dq=2&3dlv=0) — 찍는 순서는 dev/shoot.mjs
//   사람 없는 구장(B)과 사람 있는 구장(C), 하얗게 칠한 사람(가림판 α)을 찍어 F = (C − (1−α)B) / α 로 배경만 지움 → 구장 조명을 그대로 받은 캐릭터 그림
(function () {
  const D3 = window.D3, T = D3.T, K = D3.RLK, C = K.CAM; D3.sway = 0; D3.moodName = 'night';
  let st, cam; const cast = {}; const white = new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, fog: false, clippingPlanes: [new T.Plane(new T.Vector3(0, 1, 0), -.004)] });      // 땅속으로 들어간 꼬리 · 발끝은 잘라 냄
  // 무대의 (cx, cy) 를 가운데 두고 z 배로 당겨 보기
  const view = (cx, cy, z) => { const s = z; cam.look3(0, C.E * K.U, K.camZ, C.F * s, innerWidth / 2 + (180 - cx) * s, innerHeight / 2 + (C.H - cy) * s, 0, 0, 0); };
  const px = () => { const c = document.createElement('canvas'); c.width = D3.cv.width; c.height = D3.cv.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(D3.cv, 0, 0); return g.getImageData(0, 0, c.width, c.height); };
  const stagePt = (v, cx, cy, z) => { const p = v.clone().project(cam); return [(p.x * .5 + .5) * innerWidth / z + cx - innerWidth / 2 / z, (.5 - p.y * .5) * innerHeight / z + cy - innerHeight / 2 / z]; };
  const S = window.SHOOT = {
    ready: false,
    who(kind) { if (!cast[kind]) { const c = cast[kind] = K.actor(kind); c.scale.setScalar(K.U); c.visible = false; D3.root.add(c); } return cast[kind]; },
    async load(kinds) { await document.fonts.ready; await Promise.all(kinds.map(k => S.who(k).ready)); for (let i = 0; i < 4; i++) D3.step(1 / 60); },
    // 캐릭터 한 장: seat 0(나, 등) · 1(왼쪽 옆) …, yaw 도는 각, act 동작, p 진행, t 그 동작의 시각(흔들림)
    shot({ kind, seat = 1, yaw, act = 'ready', p = 0, t = .3, z = 3, cx, cy, dof = 0, ball = '', up, only }) {
      const c = S.who(kind), [x, d] = K.SEAT[seat]; for (const k in cast) cast[k].visible = false;
      c.position.copy(K.at(x, d)); c.rotation.y = yaw == null ? K.YAW[seat] : yaw; c.gl.visible = kind !== 'raccoon'; c.act(act, p, act === 'run' ? { f: t } : undefined); c.snap(); const rl = c.J.legL.parent; if (up != null) for (let i = 0, k = 0; i < 400; i++) { c.tick(.008); const y = rl.position.y; if (up ? y > .166 : y < .006) { if (++k > (up ? 1 : 1)) break; } }
      c.ball(ball); if (c.eye !== undefined && act !== 'cheer' && act !== 'sad' && act !== 'hit') c.face('open', 'smile'); c.tick(0);
      const f = [180 + x * C.F / d, C.H + C.E * C.F / d], h = C.F / d; cx = cx == null ? f[0] : cx; cy = cy == null ? f[1] - h * .55 : cy; view(cx, cy, z);
      K.light(); if (!dof && D3.post) D3.post.dof = null; D3.key.target.updateMatrixWorld();
      if (only) { const { H, GL } = S.hands(c), rel = q => { const s = stagePt(q, cx, cy, z); return [+((s[0] - f[0]) / h).toFixed(3), +((s[1] - f[1]) / h).toFixed(3)]; }; cam.updateMatrixWorld(); return { ball: rel(H), glove: rel(GL) }; }      // 그림은 두고 손 자리만 다시 잴 때
      const step = () => { const tk = c.tick; c.tick = () => {}; D3.step(1e-4); D3.step(1e-4); c.tick = tk; };
      step(); const B = px(); c.visible = true; step(); const Cc = px();
      // 가림판: 두 배 크기로 찍어 줄여서 가장자리를 부드럽게
      const R = D3.R, sc = D3.scene, keep = [sc.background, sc.fog, sc.environment], vis = []; sc.traverse(o => { if (o.isMesh || o.isPoints || o.isSprite) { let q = o, mine = false; while (q) { if (q === c) mine = true; q = q.parent; } if (!mine && o.visible) { vis.push(o); o.visible = false; } } });
      sc.background = new T.Color(0); sc.fog = null; sc.overrideMaterial = white; const pr = R.getPixelRatio(), sz = R.getSize(new T.Vector2()), rt = R.getRenderTarget(); R.setRenderTarget(null); R.localClippingEnabled = true; R.setPixelRatio(1); R.setSize(B.width * 2, B.height * 2, false); R.setClearColor(0, 1); R.clear(); R.render(sc, cam);
      const mc = document.createElement('canvas'); mc.width = B.width; mc.height = B.height; const mg = mc.getContext('2d', { willReadFrequently: true }); mg.imageSmoothingQuality = 'high'; mg.drawImage(D3.cv, 0, 0, B.width, B.height); const M = mg.getImageData(0, 0, B.width, B.height).data;
      sc.overrideMaterial = null; [sc.background, sc.fog, sc.environment] = keep; vis.forEach(o => { o.visible = true; }); R.setPixelRatio(pr); R.setSize(sz.x, sz.y, false); R.setRenderTarget(rt); D3.fit();
      const o = Cc.data, b = B.data; for (let i = 0; i < o.length; i += 4) { const a = M[i] / 255; if (a < .004) { o[i] = o[i + 1] = o[i + 2] = o[i + 3] = 0; continue; } for (let j = 0; j < 3; j++) o[i + j] = Math.max(0, Math.min(255, (o[i + j] - (1 - a) * b[i + j]) / a)); o[i + 3] = Math.round(a * 255); }
      const cc = document.createElement('canvas'); cc.width = B.width; cc.height = B.height; cc.getContext('2d').putImageData(Cc, 0, 0);
      const { H, GL } = S.hands(c); view(cx, cy, z);
      const rel = q => { const s = stagePt(q, cx, cy, z); return [+((s[0] - f[0]) / h).toFixed(3), +((s[1] - f[1]) / h).toFixed(3)]; };      // 발 자리 기준, 키 = 1
      c.visible = false; return { url: cc.toDataURL('image/png'), z, w: B.width, h: B.height, cx, cy, foot: f, unit: h, pr: B.width / innerWidth, ball: rel(H), glove: rel(GL) };
    },
    // 공 쥔 손 · 글러브 한가운데(공이 들어가는 자리)
    hands(c) { c.updateWorldMatrix(true, true); return { H: c.bl.getWorldPosition(new T.Vector3()), GL: new T.Box3().setFromObject(c.gl).getCenter(new T.Vector3()) }; },
    // 구장만 (무대 x0~x0+w, y0~y0+h)
    field(cx, cy, z) { S.off(); for (const k in cast) cast[k].visible = false; view(cx, cy, z); K.light(); for (let i = 0; i < 4; i++) D3.step(1 / 60); return D3.cv.toDataURL('image/png'); },
    off() { if (S.kg) S.kg.visible = false; },
    // 첫 화면 · 목록 그림: 부캉이가 던진 불공이 화면 앞으로 튀어나오고, 지나온 빛줄기가 친구들 글러브를 하나씩 이음
    //   o = { x, y, z 눈, f 초점거리(높이의 몇 배), yaw, pitch, px, py 가운데 자리(0~1) }
    key(o) { return KEY({ x: 0, y: .8, z: 3.1, f: 1, pitch: .02, py: .485, ball: [-.63, 1.4, 1.4], r: 1.15, ...o }); }
  };
  function KEY(o) {
    const V = (x, y, z) => new T.Vector3(x, y, z); for (const k in cast) cast[k].visible = false; if (S.kg) D3.root.remove(S.kg); const g = S.kg = new T.Group(); D3.root.add(g);
    // [캐릭터, x, z, 키, 방향, 동작, 진행, 뛴 높이]
    const MEN = [['rabbit', -1.4, -2.9, 1.45, .25, 'cheer', 0, .45], ['cat', 1.66, -2.9, 1.45, -.3, 'cheer'], ['dog', -1.95, -.8, 1.45, .5, 'cheer'], ['otter', 1.95, -.8, 1.45, -.5, 'cheer'], ['bukang', .18, 0, 1.68, -.16, 'throw', .56]];
    const men = (o.men || MEN).map(([k, x, z, s, y, a, p, up]) => { const c = S.who(k); c.visible = true; c.scale.setScalar(s); c.position.set(x, up || 0, z); c.rotation.set(0, y, 0); c.ball(''); c.gl.visible = true; c.act(a, p || 0); if (k === 'bukang') { c.flex(); c.reach = o.arm || { R: [-.56, .66, .2, -.44, .5, .06], L: [.44, .4, .2, .4, .32, .04] }; c.face('open', 'smile'); c.rotation.z = .08; } c.snap(); for (let i = 0; i < (a === 'cheer' ? 26 : 1); i++) c.tick(.008); return c; }); D3.root.updateMatrixWorld(true);
    const W = Object.fromEntries((o.men || MEN).map((m, i) => [m[0], men[i]])), gl = k => W[k].gl.getWorldPosition(V()), hd = W.bukang.bl.getWorldPosition(V()), end = V(...(o.ball || [1.05, 1.5, 2.5]));
    // 이어지는 빛줄기: 토끼 → 수달 → 강아지 → 고양이 → 부캉이 → 앞으로
    const hop = (a, b, h, n = 14) => { const L = []; for (let i = 0; i < n; i++) { const k = i / n; L.push(a.clone().lerp(b, k).add(V(0, Math.sin(Math.PI * k) * h, 0))); } return L; }, pts = [...hop(gl('rabbit'), gl('otter'), 1.3), ...hop(gl('otter'), gl('dog'), 1.0), ...hop(gl('dog'), gl('cat'), 1.25), ...hop(gl('cat'), hd, .8), ...hop(hd, end, .28, 16), end];
    const cv = new T.CatmullRomCurve3(pts, false, 'centripetal'), N = 260, tail = K.strip(N), eye = V(o.x, o.y, o.z), P = [], c0 = new T.Color('#3fd8ff'), c1 = new T.Color('#ffb52e'); for (let i = 0; i < N; i++) P.push(cv.getPoint(1 - i / (N - 1)));
    P.forEach((p, i) => { const d = P[Math.max(0, i - 1)].clone().sub(P[Math.min(N - 1, i + 1)]), w = d.cross(eye.clone().sub(p)).normalize().multiplyScalar(K.R3 * (i < 60 ? 1.05 - i * .006 : .69 + Math.min(.6, (i - 60) * .01))); tail.pos.set([p.x + w.x, p.y + w.y, p.z + w.z, p.x - w.x, p.y - w.y, p.z - w.z], i * 6); tail.al[i * 2] = tail.al[i * 2 + 1] = i < 46 ? .9 - .5 * i / 46 : i < 60 ? .4 - (i - 46) * .024 : Math.min(.85, .06 + (i - 60) * .017) - .25 * i / N; });
    tail.c.copy(c1).multiplyScalar(1.15); tail.o.visible = true; g.add(tail.o); const t2 = K.strip(N); t2.pos.set(tail.pos); t2.al.set(tail.al); for (let i = 0; i < N; i++) { const k = Math.min(1, Math.max(0, (i - 40) / 60)); t2.al[i * 2] = t2.al[i * 2 + 1] = tail.al[i * 2] * k; tail.al[i * 2] = tail.al[i * 2 + 1] = tail.al[i * 2] * (1 - k); } t2.c.copy(c0).multiplyScalar(1.5); t2.o.visible = true; g.add(t2.o);
    const b = K.ball(), k = o.r || 1.5; b.m.hot.visible = true; b.m.hot.rotation.set(.5, .4, .3); b.g.visible = b.halo.visible = b.fl.visible = true; b.halo.material.color.set('#ff8a2a'); b.halo.material.opacity = .55; b.g.scale.setScalar(k); b.g.position.copy(end); b.fl.scale.set(1, o.len || 1.5, 1); b.fl.quaternion.setFromUnitVectors(V(0, 1, 0), P[14].clone().sub(P[0]).normalize()); g.add(b.g);
    // 불티 · 불빛
    let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 70; i++) { const q = P[Math.floor(rnd() * 46)], r = .06 + rnd() * .34, a = rnd() * 6.28, e = D3.halo(K.R3 * (.16 + rnd() * .34), i % 3 ? '#ffae3a' : '#fff0b0', .95); e.position.copy(q).add(V(Math.cos(a) * r, Math.sin(a) * r, (rnd() - .5) * .3)); g.add(e); }
    const pl = new T.PointLight('#ff8a30', o.glow == null ? 5 : o.glow, 5, 1.6); pl.position.copy(end).lerp(hd, .25); g.add(pl);
    const w = innerWidth, h = innerHeight; cam.look3(o.x, o.y, o.z, o.f * h, w * (o.px || .5), h * (o.py || .5), o.yaw || 0, 0, o.pitch || 0); D3.sceneLight(o.sun || [-6, 11, 9], [0, 1, -1], 7, .02); if (D3.post) { D3.post.dof = { z: o.z + .2, r: 5, max: .3 }; } K.uT.value = o.t || .31; st.cheer(1); for (let i = 0; i < 6; i++) D3.step(1 / 60);
    return D3.cv.toDataURL('image/png');
  }
  D3.view({ init() { st = K.stadium(); D3.root.add(st); S.st = st; cam = D3.hcam(.1, 600); S.cam = cam; view(180, 320, 1); K.light(); S.ready = true; }, frame(dt) { st.tick(dt); } });
})();
