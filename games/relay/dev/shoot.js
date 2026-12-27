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
    field(cx, cy, z) { for (const k in cast) cast[k].visible = false; view(cx, cy, z); K.light(); for (let i = 0; i < 4; i++) D3.step(1 / 60); return D3.cv.toDataURL('image/png'); }
  };
  D3.view({ init() { st = K.stadium(); D3.root.add(st); S.st = st; cam = D3.hcam(.1, 600); S.cam = cam; view(180, 320, 1); K.light(); S.ready = true; }, frame(dt) { st.tick(dt); } });
})();
