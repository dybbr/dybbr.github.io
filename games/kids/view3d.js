// [D53-24] 꼬마 놀이터 3D 화면 (games/kids/view3d.js) — 놀이 10가지의 규칙 · 누르는 자리 · 목소리 · 단계는 game.js 그대로
//   놀이터(고르는 화면) + 아기 놀이 5 + 형님 놀이 5. 2D 조각(DOM)을 거울처럼 따라가는 3D 물건을 놓음
//   숫자 · 말풍선 · 이름 글자는 또렷하게 읽혀야 해서 예전 글자를 그대로 위에 둠
(function () {
  const D3 = window.D3, T = D3.T, PI = Math.PI, K = window.__kd;
  const now = () => D3.t;
  const cls = (e, c) => e.classList.contains(c), css = e => getComputedStyle(e);
  // 물건 하나 (반지름 1): 그림 주소 → 3D
  const BALLS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'];
  const kindOf = u => { const m = /([a-z-]+)\.webp/.exec(u || ''); return m ? m[1] : null; };
  const isBall = k => BALLS.includes(k) || k === 'gold' || k === 'goldball' || k === 'ball';
  const POSE = { cap: [.42, -.62, .06], helmet: [.3, .7, -.04] };   // 챙이 잘 보이게 돌려 놓음
  function thing(k) { const g = new T.Group(); let b; if (isBall(k)) { b = D3.ball(k === 'ball' ? 'white' : k === 'goldball' ? 'gold' : k, .96); g.round = true; } else { b = D3.item(k === 'glove' ? 'mitt' : k); b.scale.setScalar(k === 'plate' ? 1.05 : k === 'cap' || k === 'helmet' ? 1.06 : .98); if (POSE[k]) b.rotation.set(...POSE[k]); } g.add(b); g.b = b; g.kind = k; return g; }
  // DOM 조각의 크기 · 기울기 (흔들림 · 튀어 오름 애니메이션을 그대로 따라감)
  function shape(e) { const t = css(e).transform; if (!t || t === 'none') return { s: 1, a: 0 }; const m = new DOMMatrix(t); return { s: Math.hypot(m.a, m.b), a: Math.atan2(m.b, m.a) }; }
  const sit = (o, r, z, k, a = 0) => { o.position.set(r.cx, -r.cy, z); o.scale.setScalar(Math.max(.01, k)); o.rotation.z = -a; };
  const sway = (o, t, i = 0) => { if (o.round) o.b.rotation.set(.5 + Math.sin(t * .8 + i) * .16, -.6 + Math.sin(t * .6 + i * 1.7) * .3, .2); else o.rotation.y = Math.sin(t * 1.1 + i) * .22; };
  const white = () => D3.plastic('#ffffff', { roughness: .42 }), gold = () => D3.glow('#ffc21f', 1.1);
  const face = (p, c) => { if (p.now3 !== c) { p.now3 = c; p.material = typeof c === 'string' ? D3.plastic(c, { roughness: .42 }) : c; } };
  // 두꺼운 판 (크기마다 한 번) — z0 이 앞면
  const board = (x, y, w, h, o = {}) => { const g = new T.Group(), d = o.d || 16, b = D3.mesh(D3.extrude(D3.rrect(w, h, o.r || 24), d, 3), o.mat || white(), 0, 0, -d / 2); g.add(b); if (o.rim) { const s = D3.rrect(w + 8, h + 8, (o.r || 24) + 4); s.holes.push(D3.rrect(w - 6, h - 6, (o.r || 24) - 3)); g.add(D3.mesh(D3.extrude(s, d + 10, 2.6), o.rim, 0, 0, -d / 2 + 4)); } g.position.set(x + w / 2, -(y + h / 2), o.z == null ? -22 : o.z); return g; };
  const turf = (r = 1) => D3.mat('kd_turf' + r, { map: (() => { const t = D3.tex('../crossing/assets/t-grass.jpg', { repeat: true }).clone(); t.repeat.set(.008 * r, .008 * r); t.needsUpdate = true; return t; })(), color: new T.Color(1.7, 1.75, 1.35), roughness: .95 });
  const wood = () => D3.wood('#ffe2b0');
  // 누르는 단추: 두툼한 판. 누르면 들어가고, 정답은 초록 · 반짝은 노랑
  const keyMirror = (sel, o = {}) => D3.mirror(sel, {
    reuse: 0, key: e => e.offsetWidth + '_' + e.offsetHeight, make: (k, e) => { const g = new T.Group(), w = e.offsetWidth, h = e.offsetHeight; g.p = D3.mesh(D3.extrude(D3.rrect(w, h, o.r || 20), 22, 5, { seg: 4 }), white(), 0, 0, -11); g.h = D3.halo(Math.max(w, h) * .9, '#ffd23f', .7); g.h.position.z = -24; g.add(g.p, g.h); return g; },
    place(b, r, e, dt) { const q = shape(e), dn = e.matches(':active'); b.position.set(r.cx, -r.cy, D3.damp(b.position.z || 0, dn ? -12 : 0, 24, dt)); b.rotation.z = -q.a; b.scale.setScalar(q.s); const gl = cls(e, 'glow'); b.h.visible = gl; if (gl) D3.wake(.3); face(b.p, o.color ? o.color(e) : cls(e, 'yes') ? '#2fd86c' : gl ? '#ffe89a' : '#ffffff'); }
  });
  const bukang = (k, lo) => D3.char(k === 'raccoon' ? 'raccoon' : 'bukang', undefined, lo ? { lo: 1 } : undefined);

  // ---------- 모든 화면이 같이 쓰는 것: 별 · 축하 · 처음 화면 ----------
  function common() {
    D3.mirror('.k-stars i', { reuse: 0, make: () => { const g = new T.Group(); g.a = D3.star(1, '#ffc81f'); g.z = D3.mesh(g.a.geometry, D3.mat('kd_st0', { color: '#8fa4c8', roughness: .6, transparent: true, opacity: .75 })); g.a.castShadow = g.z.castShadow = false; g.add(g.a, g.z); return g; }, place(o, r, e, dt) { const on = cls(e, 'on'); o.a.visible = on; o.z.visible = !on; sit(o, r, 20, 13.5 * shape(e).s); o.rotation.y = on ? Math.sin(now() * 1.8 + r.cx * .03) * .6 : 0; } });
    D3.mirror('#kParty.on', { reuse: 0, key: e => /rac-/.test(e.style.backgroundImage) ? 'raccoon' : 'bukang', make: k => { const c = bukang(k); c.play('cheer'); return c; }, place(o, r, e, dt) { const m = new DOMMatrix(css(e).transform), q = shape(e); o.visible = +css(e).opacity > .05; o.tick(dt); o.scale.setScalar(205 * q.s); o.position.set(180, -628 - m.f, 130); o.rotation.z = -q.a * .8; D3.wake(.3); } });
    D3.mirror('.k-start .pic', { reuse: 0, key: e => e.closest('.k-start').querySelector('.zz') ? 'rest' : /rac-/.test(e.style.backgroundImage) ? 'raccoon' : 'bukang', make: k => { const g = new T.Group(), c = g.c = bukang(k), d = D3.mesh(D3.geo('kd_st', () => new T.CylinderGeometry(.62, .66, .07, 56)), D3.plastic('#ffffff'), 0, -.04, 0), r = D3.mesh(D3.geo('kd_sr', () => new T.TorusGeometry(.64, .018, 10, 64).rotateX(PI / 2)), gold(), 0, 0, 0, false); g.add(c, d, r); c.play(k === 'rest' ? 'idle' : 'wave'); return g; }, place(o, r, e, dt) { o.c.tick(dt); o.scale.setScalar(178); o.position.set(180, -(r.y + r.h - 14), 60); o.rotation.set(.12, Math.sin(now() * .7) * .3, 0); } });
  }

  // ---------- 놀이터: 놀이 그림을 작은 3D 디오라마로 ----------
  const TILE = {
    pop(g) { [['red', -34, -12, 21], ['blue', 22, 16, 18], ['yellow', 44, -24, 15]].forEach(([k, x, y, r], i) => { const b = thing(k); b.scale.setScalar(r); b.position.set(x, y, 20); g.add(b); b.tk = t => { b.position.y = y + Math.sin(t * 1.6 + i * 2) * 5; sway(b, t, i); }; }); },
    basket(g) { const b = bucket(70, 48, '#ff4d5e'), r = thing('red'); b.position.set(0, -14, 10); r.scale.setScalar(16); g.add(b, r); r.tk = t => { r.position.set(0, 24 + Math.abs(Math.sin(t * 2.2)) * 10, 22); sway(r, t); }; },
    peek(g) { const c = bukang('bukang', 1), q = thing('cap'); c.scale.setScalar(74); c.play('wave'); g.add(c); q.scale.setScalar(29); q.position.set(0, -20, 40); g.add(q); c.tk = (t, dt) => { c.tick(dt); c.position.set(0, -44 + Math.max(0, Math.sin(t * 1.3)) * 15, 0); }; },
    homerun(g) { const c = bukang('bukang', 1), b = thing('ball'); c.hold(D3.bat(.8), 'R'); c.scale.setScalar(76); c.position.set(-20, -44, 0); c.rotation.y = .5; b.scale.setScalar(12); g.add(c, b); c.tk = (t, dt) => { const p = t % 2.4; c.play('swing', { p: D3.clamp((p - .7) * 2.6, 0, 1) }); c.tick(dt); const k = p < .9 ? 0 : Math.min(1, (p - .9) * 1.6); b.position.set(p < .9 ? 74 - p * 50 : 29 + k * 34, p < .9 ? -6 : -6 + k * 40, 24 + k * 20); b.visible = k < 1; b.b.rotation.x -= dt * 9; }; },
    shadow(g) { const a = thing('mitt'), b = dark('mitt'); a.scale.setScalar(33); b.scale.setScalar(33); a.position.set(-24, -2, 26); b.position.set(30, 6, 4); g.add(a, b); a.tk = t => { a.position.x = -24 + (Math.sin(t * 1.2) + 1) * 6; sway(a, t); }; },
    cards(g) { const a = card(46, 62, null), b = card(46, 62, 'mitt'); a.position.set(-29, 0, 14); a.rotation.z = .1; b.position.set(27, 0, 14); b.b.visible = false; b.tk = t => { b.rotation.set(0, PI + Math.sin(t * 1.1) * .5, 0); }; g.add(a, b); },
    howmany(g) { [[-48, -18], [-26, 16], [-4, -18]].forEach(([x, y], i) => { const b = thing('red'); b.scale.setScalar(20); b.position.set(x, y, 20); g.add(b); b.tk = t => sway(b, t, i); }); },
    jigsaw(g) { const C = ['#ff5a7a', '#ffc81f', '#35b9f2', '#2fbf5a']; for (let i = 0; i < 4; i++) { const x = i % 2, y = i >> 1, m = D3.mesh(D3.extrude(piece(x, y, 2, 2, 40, 40), 10, 2), D3.plastic(C[i])); m.position.set(-40 + x * 40, 40 - y * 40, 12); g.add(m); if (i === 3) m.tk = t => { const k = (Math.sin(t * 1.4) + 1) / 2; m.position.set(k * 14, -k * 6, 12 + k * 26); m.rotation.z = -k * .16; }; } },
    pattern(g) { ['red', 'blue', 'red'].forEach((k, i) => { const b = thing(k); b.scale.setScalar(18); b.position.set(-52 + i * 37, 0, 18); g.add(b); b.tk = t => { b.position.y = Math.max(0, Math.sin(t * 3 - i * 1.1)) * 8; sway(b, t, i); }; }); },
    dots(g) { const p = [[0, -34], [46, 0], [0, 34], [-46, 0]]; p.forEach(([x, y], i) => { if (i < 3) g.add(rod(x, y, p[i + 1][0], p[i + 1][1], 3, D3.plastic('#ff3b6b'), 14)); const n = coin(11, '#ffffff', '#2f6bff'); n.position.set(x, y, 20); g.add(n); const s = D3.panel(18, 18, (c, w) => { c.font = `15px ${D3.F.num}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#0b2a7a'; c.fillText(i + 1, w / 2, w / 2 + 1); }); s.position.set(x, y, 28); g.add(s); n.tk = t => { const u = 1 + Math.max(0, Math.sin(t * 2.4 - i * .9)) * .16; n.scale.setScalar(u); }; }); }
  };
  function hub(G) {
    D3.mirror('.hub .hero .bk', { make: () => { const c = bukang('bukang'); c.play('wave'); return c; }, place(o, r, e, dt) { o.tick(dt); o.scale.setScalar(112); o.position.set(66, -(r.y + 118), 30); o.rotation.y = .28; } });
    D3.mirror('.hub .grp button', { reuse: 0, make: (k, e) => { const g = new T.Group(); g.add(g.p = D3.mesh(D3.extrude(D3.rrect(e.offsetWidth, 50, 16), 18, 4), white(), 0, 0, -9)); return g; }, place(o, r, e, dt) { const on = cls(e, 'on'); o.position.set(r.cx, -r.cy, on ? 6 : -6); face(o.p, on ? (e.dataset.r === 'big' ? '#2f6bff' : '#ff3b6b') : '#ffffff'); } });
    D3.mirror('.hub .tile', { reuse: 0, key: e => e.dataset.g, make: (k, e) => {
      const g = new T.Group(), w = e.offsetWidth, h = e.offsetHeight, c = e.style.getPropertyValue('--c').trim(); g.add(D3.mesh(D3.extrude(D3.rrect(w, h, 24), 22, 6, { seg: 4 }), D3.plastic(c, { roughness: .4 }), 0, 0, -11)); const s = new T.Group(); s.position.y = 16; s.scale.setScalar(.92); g.add(s); (TILE[k] || (() => {}))(s); g.s = s; return g;
    }, place(o, r, e, dt) { const q = r.w / e.offsetWidth, dn = e.matches(':active'); o.position.set(r.cx, -r.cy, dn ? -10 : 0); o.scale.setScalar(q); o.s.children.forEach(c => c.tk && c.tk(now(), dt)); } });
  }

  // ---------- 🎈 공 톡톡 ----------
  function pop() {
    D3.mirror('.g-pop .ball', { reuse: 0, key: e => kindOf(e.style.backgroundImage), make: k => { const g = thing(k); if (k === 'gold') { const h = D3.halo(1.7, '#ffd23f', .6); h.position.z = -1; g.add(h); } const s = D3.mesh(D3.geo('kd_str', () => D3.sweep([[0, -1, 0], [.1, -1.35, 0], [-.08, -1.75, 0], [.04, -2.1, 0]], [.016, .016, .016, .006], 14, 6)), D3.mat('kd_str', { color: '#ffffff', roughness: .7 }), 0, 0, 0, false); g.s = s; g.add(s); g.i = Math.random() * 9; return g; }, place(o, r) { sit(o, r, 0, r.w * .48); sway(o, now(), o.i); o.s.rotation.z = Math.sin(now() * 1.7 + o.i) * .1; } });
    D3.mirror('.g-pop .dots i', { reuse: 0, key: e => kindOf(e.style.backgroundImage) || 'off', make: k => k === 'off' ? D3.mesh(D3.geo('kd_sock', () => new T.TorusGeometry(.86, .13, 10, 36)), white()) : thing(k), place(o, r, e) { sit(o, r, 10, 12 * shape(e).s); if (o.round) sway(o, now(), r.cx); } });
  }

  // ---------- 🧺 색깔 바구니 ----------
  // 앞으로 살짝 기울여 속이 보이는 통. 원점 = 몸통 가운데
  function bucket(w, h, c) {
    const g = new T.Group(), R = w / 2, L = [[R * .74, -h / 2], [R * .8, -h / 2 + 3], [R * .97, h / 2], [R * .9, h / 2], [R * .7, -h / 2 + 8], [0, -h / 2 + 8]].map(p => new T.Vector2(p[0], p[1])), I = new T.Group(); I.scale.z = .62; I.rotation.x = .34;
    const m = D3.plastic(c); m.side = T.DoubleSide; I.add(D3.mesh(D3.geo(`kd_bk${w}_${h}`, () => new T.LatheGeometry(L, 44)), m), D3.mesh(D3.geo('kd_rm' + w, () => new T.TorusGeometry(R * .97, Math.max(3, w * .045), 12, 52).rotateX(PI / 2)), white(), 0, h / 2, 0));
    for (let i = 0; i < 2; i++) I.add(D3.mesh(D3.geo(`kd_rb${w}_${i}`, () => new T.TorusGeometry(R * (.82 + i * .1), 1.8, 8, 48).rotateX(PI / 2)), white(), 0, -h * .26 + i * h * .46, 0)); g.add(I); g.I = I; return g;
  }
  function basket(G) {
    D3.mirror('.g-basket .bk', { reuse: 0, key: e => e.offsetWidth + e.style.getPropertyValue('--c').trim(), make: (k, e) => { const g = new T.Group(), w = e.offsetWidth; g.b = bucket(w, 112, e.style.getPropertyValue('--c').trim()); g.h = D3.halo(110, '#ffffff', .85); g.h.position.z = -60; const tg = kindOf(e.querySelector('.tag').style.backgroundImage), t = D3.ball(tg, w < 90 ? 21 : 26); t.position.set(0, -8, w * .36); g.t = t; g.add(g.b, g.h, t); return g; }, place(o, r, e) { const q = shape(e); o.position.set(r.cx, -(e.offsetTop + 94) - new DOMMatrix(css(e).transform).f, 0); o.rotation.z = -q.a; o.h.visible = cls(e, 'glow'); } });
    D3.mirror('.g-basket .in img', { reuse: 0, key: e => kindOf(e.src), make: k => thing(k), place(o, r, e) { const b = e.closest('.bk'), w = b.offsetWidth, n = [...e.parentNode.children].indexOf(e), c = b.offsetLeft + w / 2, cols = w > 110 ? 3 : 2, col = n % cols, row = Math.floor(n / cols); const x = (col - (cols - 1) / 2) * w * .27 + (row % 2 ? w * .06 : 0); o.position.set(c + x, -(b.offsetTop + 44 - row * 7) - new DOMMatrix(css(b).transform).f, 6 - row * 9); o.scale.setScalar(Math.min(17, w * .17)); } });
    D3.mirror('.g-basket .bb', { reuse: 0, key: e => e.style.display === 'none' ? null : kindOf(e.style.backgroundImage), make: k => thing(k), place(o, r, e, dt) { const q = shape(e); sit(o, r, 60, 57 * q.s, q.a); sway(o, now()); if (!cls(e, 'idle')) D3.wake(.2); } });
  }

  // ---------- 🙈 부캉이 까꿍 ----------
  function peek(G) {
    D3.mirror('.g-peek .shadow', { reuse: 0, make: () => { const g = new T.Group(), c = D3.mesh(D3.geo('kd_ped', () => new T.CylinderGeometry(58, 62, 12, 56)), D3.plastic('#ffffff')), t = D3.mesh(D3.geo('kd_pet', () => new T.CylinderGeometry(53, 53, 2, 56)), D3.plastic('#3fb85a', { roughness: .8 }), 0, 6.4, 0); g.add(c, t); g.rotation.x = .3; return g; }, place(o, r) { o.position.set(r.cx, -r.cy - 4, -22); } });
    D3.mirror('.g-peek .obj', { reuse: 0, key: e => kindOf(e.style.backgroundImage), make: k => { const g = thing(k); g.i = Math.random() * 6; return g; }, place(o, r, e) { const q = shape(e); sit(o, r, 22, 57, q.a); if (!cls(e, 'wig') && !cls(e, 'up')) sway(o, now(), o.i); } });
    D3.mirror('#cB', { make: () => bukang('bukang'), place(o, r, e, dt) { const s = css(e), q = shape(e), z = +s.zIndex > 30; o.visible = +s.opacity > .3 && !!e.style.backgroundImage; o.play(z ? 'wave' : 'run'); o.tick(dt); o.scale.setScalar(142 * q.s); o.position.set(r.cx, -(r.cy + 70 * q.s), z ? 44 : -34); if (o.visible) D3.wake(.2); } });
    D3.mirror('#cP', { reuse: 0, key: e => { const k = kindOf(e.style.backgroundImage); return !k ? null : /rac/.test(k) ? 'raccoon' : k === 'ball' ? 'ball' : 'bukang'; }, make: k => k === 'ball' ? thing('ball') : bukang(k), place(o, r, e, dt) { const s = shape(e).s, op = +css(e).opacity; o.visible = op > .15; if (o.round) { sit(o, r, 6, 36 * s); sway(o, now()); return; } o.play('cheer'); o.tick(dt); o.scale.setScalar((o.mk === 'raccoon' ? 122 : 116) * s); const y = r.cy + r.h / 2; o.position.set(r.cx, -y - 4, 12); if (o.visible) D3.wake(.2); } });
  }

  // ---------- ⚾ 뻥! 홈런 ----------
  function homer(G) {
    const S = () => K.Homer.S || {}, md = new T.Mesh(D3.geo('ck_m', () => new T.SphereGeometry(1, 56, 14, 0, PI * 2, 0, PI / 2)), new T.MeshStandardMaterial({ map: D3.dirtTex('day', [5, 2]), roughness: 1 })); md.scale.set(70, 16, 40); md.position.set(182, -334, -40); md.rotation.x = .2; md.receiveShadow = true;
    const pl = D3.plate(92); pl.position.set(222, -606, -20); pl.rotation.x = .62; const bx = new T.Mesh(D3.geo('ck_m'), md.material); bx.scale.set(250, 26, 120); bx.position.set(180, -650, -60); bx.rotation.x = .3; bx.receiveShadow = true; G.add(md, pl, bx);
    D3.mirror('#dP', { make: () => { const c = bukang('raccoon'); c.b = D3.ball('white', .09); c.hold(c.b, 'R'); return c; }, place(o, r, e, dt) { const w = S().st === 'wind', f = S().st === 'fly'; o.b.visible = !f || S().p < .02; if (w) o.play('pitch', { p: o.w = Math.min(.55, (o.w || 0) + dt * .75) }); else if (f && S().p < .3) o.play('pitch', { p: Math.min(1, .55 + S().p * 3) }); else { o.w = 0; o.play(S().st === 'hit' ? 'hit' : 'idle'); } o.tick(dt); o.scale.setScalar(94); o.position.set(182, -326, -30); } });
    D3.mirror('#dK', { make: () => { const c = bukang('bukang'); c.hold(D3.bat(.86), 'R'); return c; }, place(o, r, e, dt) { const u = (performance.now() - S().swingAt) / 1000, on = S().swingAt && u < .75; if (S().st === 'hit' && u > .75 && u < 2.6) o.play('cheer'); else o.play('swing', { p: on ? Math.min(1, u / .3) : 0 }); if (on) D3.wake(.3); o.tick(dt); o.scale.setScalar(214); o.position.set(100, -632, 10); o.rotation.y = PI / 2 + .25; } });
    D3.mirror('#dB', { make: () => thing('ball'), place(o, r, e, dt) { const m = new DOMMatrix(css(e).transform), s = Math.hypot(m.a, m.b); o.position.set(m.e, -m.f, 30); o.scale.setScalar(Math.max(1, 47 * s)); if (e.style.display !== 'none') { o.b.rotation.x += dt * 7; o.b.rotation.y += dt * 2; D3.wake(.2); } } });
    D3.mirror('#dR', { make: () => { const g = new T.Group(); g.m = []; for (let i = 0; i < 10; i++) { const a = D3.mesh(D3.geo('kd_arc', () => new T.TorusGeometry(72, 4.5, 10, 10, PI / 7)), white(), 0, 0, 0, false); a.rotation.z = i * PI / 5; g.add(a); g.m.push(a); } g.f = D3.mesh(D3.geo('kd_ring', () => new T.TorusGeometry(72, 6, 12, 72)), D3.glow('#ffd23f', 1.8), 0, 0, 0, false); g.h = D3.halo(120, '#ffd23f', .6); g.add(g.f, g.h); return g; }, place(o, r, e, dt) { const on = cls(e, 'on'), now = cls(e, 'now'); o.visible = on; o.m.forEach(a => a.visible = !now); o.f.visible = o.h.visible = now; o.position.set(222, -520, 14); o.scale.setScalar(shape(e).s); o.rotation.z -= dt * .5; if (on) D3.wake(.2); } });
  }

  // ---------- 🧩 그림자 짝꿍 ----------
  const shade = () => D3.mat('kd_sh', { color: '#3a4668', roughness: .95 });
  function dark(k) { const g = thing(k); g.traverse(o => { if (o.isMesh) { o.material = shade(); o.castShadow = false; } }); const f = new T.Group(); f.add(g); f.scale.z = .06; const o = new T.Group(); o.add(f); return o; }   // 판에 납작하게 붙은 그림자
  function shadow(G) {
    G.add(board(14, 140, 332, 230, { r: 26, rim: wood(), z: -26, mat: D3.mat('kd_wall', { color: '#dfeefc', roughness: .8 }) }), board(14, 400, 332, 210, { r: 26, rim: wood(), z: -26, mat: turf() }));
    D3.mirror('.g-shadow .sh', { reuse: 0, key: e => kindOf(e.style.backgroundImage) + (cls(e, 'done') ? '+' : '-'), make: k => (k.endsWith('+') ? thing : dark)(k.slice(0, -1)), place(o, r, e) { const on = cls(e, 'done'); sit(o, { cx: e.offsetLeft + e.offsetWidth / 2, cy: e.offsetTop + e.offsetHeight / 2 }, on ? 12 : -22, e.offsetWidth * .46, shape(e).a); if (on) sway(o, now(), r.cx); } });
    D3.mirror('.g-shadow .it', { reuse: 0, key: e => cls(e, 'done') ? null : kindOf(e.style.backgroundImage), make: k => { const g = new T.Group(), t = thing(k); g.t = t; g.h = D3.halo(1.6, '#ffd23f', .9); g.h.position.z = -.7; g.add(t, g.h); return g; }, place(o, r, e) { const q = shape(e), up = cls(e, 'drag') || cls(e, 'back'); sit(o, r, up ? 46 : 12, e.offsetWidth * .47 * q.s); o.h.visible = cls(e, 'sel'); sway(o.t, now(), e.offsetWidth + r.cx * .02); } });
  }

  // ---------- 🃏 짝꿍 카드 ----------
  function card(w, h, k) {
    const g = new T.Group(), r = Math.min(16, w * .16), s = Math.min(w, h), blue = D3.plastic('#2f63e0'), f = D3.rrect(w, h, r); f.holes.push(D3.rrect(w - 9, h - 9, r - 3)); g.add(D3.mesh(D3.extrude(D3.rrect(w - 3, h - 3, r), 6, 1.4), blue));
    const rim = D3.extrude(f, 9, 1.6); g.add(D3.mesh(rim, white())); const b = new T.Group(); b.add(D3.ball('white', s * .23)); b.scale.z = .5; b.position.z = 5; g.b = b; g.add(b);
    for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const q = D3.star(s * .075, '#ffd23f'); q.position.set(x * (w / 2 - s * .17), y * (h / 2 - s * .17), 4); g.add(q); }
    const fc = D3.mesh(D3.extrude(D3.rrect(w - 9, h - 9, r - 3), 2, .5), white(), 0, 0, -3.4); g.add(fc); g.rim = D3.mesh(rim, D3.plastic('#ffd23f'), 0, 0, -1); g.add(g.rim);
    if (k) { const t = g.t = new T.Group(), o = thing(k); t.add(o); t.scale.setScalar(s * .36); t.position.z = -s * .2; t.rotation.y = PI; g.add(t); g.o = o; } return g;
  }
  function cards() {
    D3.mirror('.g-cards .cd', { reuse: 0, key: e => e.offsetWidth + '_' + e.offsetHeight + '_' + kindOf(e.querySelector('.f').style.backgroundImage), make: (k, e) => { const g = new T.Group(), w = e.offsetWidth, h = e.offsetHeight; g.c = card(w, h, k.split('_')[2]); g.h = D3.halo(Math.max(w, h) * .85, '#3fe07a', .8); g.h.position.z = -30; g.add(g.c, g.h); return g; }, place(o, r, e, dt) {
      const m = new DOMMatrix(css(e.firstElementChild).transform), a = Math.atan2(-m.m13, m.m11), up = Math.abs(Math.sin(a)), f = new DOMMatrix(css(e).transform); o.position.set(e.offsetLeft + e.offsetWidth / 2, -(e.offsetTop + e.offsetHeight / 2) - f.f, up * 46); o.scale.setScalar(Math.hypot(f.a, f.b)); o.c.rotation.y = Math.abs(a) < .001 ? 0 : a; const ok = cls(e, 'ok'); o.h.visible = ok; if (o.c.t) o.c.t.visible = Math.abs(a) > .6; o.c.b.visible = Math.abs(a) < 1.6;   // 뒷면 공이 앞면으로 비쳐 나오지 않게
     
      o.c.rim.material = ok ? D3.glow('#2fd86c', .9) : D3.plastic('#ffd23f'); if (o.c.o) sway(o.c.o, now(), r.cx); if (up > .01) D3.wake(.2);
    } });
  }

  // ---------- 🔢 몇 개일까? ----------
  function howmany(G) {
    G.add(board(14, 128, 332, 318, { r: 26, rim: wood(), z: -26, mat: turf() }));
    D3.mirror('.g-howmany .ob', { reuse: 0, key: e => kindOf(e.style.backgroundImage), make: k => thing(k), place(o, r, e) { const q = shape(e), y = q.s; sit(o, r, 8 + (cls(e, 'on') ? 8 : 0), 32 * y, q.a); sway(o, now(), e.offsetLeft); } });
    keyMirror('.g-howmany .ans button');
  }

  // ---------- 🧩 조각 퍼즐: 진짜 퍼즐처럼 볼록 · 오목하게 물리는 조각 ----------
  // 왼쪽 위가 (0,0), 아래로 -y. 볼록 · 오목은 칸 자리로 정해져서 옆 조각과 꼭 맞음
  function piece(i, j, c, r, w, h) {
    const s = new T.Shape(), n = Math.min(w, h) * .115, sg = (a, b) => (a * 7 + b * 5) % 2 ? 1 : -1; let x = 0, y = 0; s.moveTo(0, 0);
    const edge = (tx, ty, k) => { const dx = tx - x, dy = ty - y, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = uy, ny = -ux, P = (a, b) => [x + ux * a + nx * b * k, y + uy * a + ny * b * k]; if (k) { const m = L / 2, p = P(m - n * .55, 0), a = P(m - n * 1.5, n * 1.0), b = P(m - n * 1.1, n * 2.1), t = P(m, n * 2.1), a2 = P(m + n * 1.1, n * 2.1), b2 = P(m + n * 1.5, n * 1.0), q = P(m + n * .55, 0); s.lineTo(...p); s.bezierCurveTo(...a, ...b, ...t); s.bezierCurveTo(...a2, ...b2, ...q); } s.lineTo(tx, ty); x = tx; y = ty; };
    edge(0, -h, i > 0 ? sg(i - 1, j) : 0); edge(w, -h, j < r - 1 ? sg(i, j + 1) : 0); edge(w, 0, i < c - 1 ? -sg(i, j) : 0); edge(0, 0, j > 0 ? -sg(i, j) : 0); return s;
  }
  const cap = (geo, x0, y0) => { const p = geo.attributes.position, uv = geo.attributes.uv; for (let q = 0; q < p.count; q++) uv.setXY(q, (x0 + p.getX(q)) / 300, 1 - (y0 - p.getY(q)) / 300); uv.needsUpdate = true; return geo; };
  const pics = {};
  const picT = u => pics[u] || (pics[u] = (() => { const t = new T.TextureLoader().load(u, () => D3.wake(.5)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; })());
  const urlOf = e => (/url\("?([^")]+)"?\)/.exec(e.style.backgroundImage) || [])[1];
  function jigsaw(G) {
    const S = () => K.Jigsaw.S; G.add(board(30, 128, 300, 300, { r: 6, rim: wood(), z: -10, d: 14, mat: D3.mat('kd_jb', { color: '#eaf4ff', roughness: .85 }) }), board(10, 446, 340, 178, { r: 22, rim: wood(), z: -26, mat: D3.mat('kd_tray', { color: '#3c8f58', roughness: .9 }) })); const h = G.hl = D3.halo(250, '#ffd23f', .8); h.position.set(180, -278, -40); G.add(h);
    const gh = G.gh = new T.Mesh(D3.geo('plane1', () => new T.PlaneGeometry(1, 1)), new T.MeshBasicMaterial({ transparent: true, opacity: .24 })); gh.scale.set(300, 300, 1); gh.position.set(180, -278, -9); G.add(gh);
    const cr = () => { const s = S().slots, w = S().pw, h = S().ph; return [Math.round(300 / w), Math.round(300 / h), w, h, s]; };
    D3.mirror('.g-jigsaw .slot', { reuse: 0, key: e => [...e.parentNode.querySelectorAll('.slot')].indexOf(e) + '_' + e.offsetWidth + '_' + e.offsetHeight, make: k => { const [c, r, w, h] = cr(), n = +k.split('_')[0], s = piece(n % c, Math.floor(n / c), c, r, w, h), g = new T.Group(), l = new T.LineLoop(new T.BufferGeometry().setFromPoints(s.getPoints(8)), new T.LineBasicMaterial({ color: '#5a7ab8', transparent: true, opacity: .7 })); g.f = new T.Mesh(new T.ShapeGeometry(s, 8), D3.mat('kd_slg', { color: '#ffd23f', emissive: '#ffb400', emissiveIntensity: .8, transparent: true, opacity: .75 })); g.f.position.z = .3; l.position.z = .6; g.add(l, g.f); return g; }, place(o, r, e) { o.position.set(30 + e.offsetLeft, -(128 + e.offsetTop), -8.6); o.f.visible = cls(e, 'glow'); } });
    D3.mirror('.g-jigsaw .pc', { reuse: 0, key: e => { const p = S().pcs.find(q => q.el === e); return p ? 'p_' + p.k + '_' + e.offsetWidth + '_' + e.offsetHeight + '_' + S().pic : null; }, make: (k, e) => {
      const [c, r, w, h] = cr(), n = +k.split('_')[1], i = n % c, j = Math.floor(n / c), geo = cap(D3.extrude(piece(i, j, c, r, w, h), 12, 1.6, { bs: 1, cs: 8 }), i * w, j * h), g = new T.Group(); const m = D3.mesh(geo, [new T.MeshStandardMaterial({ map: picT(urlOf(e)), roughness: .42 }), D3.mat('kd_cb', { color: '#e9c48a', roughness: .8 })]); g.m = m; g.add(m); g.o = new T.Mesh(geo, D3.glow('#ffd23f', 1.4)); g.o.scale.set(1.05, 1.05, .8); g.o.position.set(-w * .025, h * .025, -2); g.add(g.o); return g;
    }, place(o, r, e, dt) { const m = new DOMMatrix(css(e).transform), ok = cls(e, 'ok') && !cls(e, 'back'), dg = cls(e, 'drag'); o.scale.setScalar(m.a); o.position.set(m.e, -m.f, D3.damp(o.position.z || 0, ok ? -3 : dg ? 34 : cls(e, 'back') ? 20 : 4, 18, dt)); o.o.visible = cls(e, 'sel'); if (dg || cls(e, 'back')) D3.wake(.3); } });
  }

  // ---------- 🎵 다음은 뭘까? ----------
  function pattern(G) {
    G.add(board(8, 186, 344, 132, { r: 24, rim: wood(), z: -30, mat: D3.mat('kd_wall', { color: '#dfeefc', roughness: .8 }) }), D3.mesh(D3.rbox(326, 8, 30, 3), wood(), 180, -286, -16));
    D3.mirror('.g-pattern .row i', { reuse: 0, key: e => cls(e, 'q') && !cls(e, 'fill') ? 'q' : kindOf(e.style.backgroundImage), make: k => { if (k !== 'q') return thing(k); const g = new T.Group(), s = D3.rrect(2, 2, .5); s.holes.push(D3.rrect(1.56, 1.56, .3)); g.add(D3.mesh(D3.geo('kd_qb', () => D3.extrude(s, .5, .08)), D3.plastic('#ff3b6b')), D3.mesh(D3.geo('kd_qf', () => D3.extrude(D3.rrect(1.8, 1.8, .4), .16, .03)), white(), 0, 0, -.1)); g.q = 1; return g; }, place(o, r, e) { const q = shape(e), hl = cls(e, 'hl'); sit(o, r, hl ? 22 : 4, e.offsetWidth * .47 * q.s, q.a); if (!o.q) sway(o, hl ? now() * 4 : now(), r.cx); } });
    keyMirror('.g-pattern .ans button');
    D3.mirror('.g-pattern .ans button', { reuse: 0, key: e => kindOf(e.style.backgroundImage), make: k => thing(k), place(o, r, e) { const q = shape(e); sit(o, r, e.matches(':active') ? 8 : 24, e.offsetWidth * .3 * q.s, q.a); sway(o, now(), r.cx); } });
  }

  // ---------- ✏️ 숫자 잇기 ----------
  function rod(x1, y1, x2, y2, r, mat, z = 0) { const L = Math.hypot(x2 - x1, y2 - y1) || .01, m = D3.mesh(D3.geo('kd_rod', () => new T.CylinderGeometry(1, 1, 1, 14)), mat); m.scale.set(r, L, r); m.position.set((x1 + x2) / 2, (y1 + y2) / 2, z); m.rotation.z = Math.atan2(y2 - y1, x2 - x1) - PI / 2; return m; }
  function coin(r, c, e) { const g = new T.Group(); g.f = D3.mesh(D3.geo('kd_cn', () => new T.CylinderGeometry(.9, .9, .34, 40).rotateX(PI / 2)), D3.plastic(c)); g.e = D3.mesh(D3.geo('kd_ce', () => new T.TorusGeometry(.9, .13, 12, 44)), D3.plastic(e)); const i = new T.Group(); i.scale.setScalar(r); i.add(g.f, g.e); g.add(i); return g; }
  function dots(G) {
    G.add(board(20, 128, 320, 320, { r: 26, rim: wood(), z: -24, mat: D3.mat('kd_wall', { color: '#dfeefc', roughness: .8 }) })); let fig = null, was = null;
    const bd = () => D3.stageEl.querySelector('.g-dots .board');
    D3.mirror('.g-dots .lns line, .g-dots .tmp', { reuse: 0, key: e => cls(e, 'tmp') ? 't' : 'l', make: k => { const g = new T.Group(); g.m = rod(0, 0, 1, 1, 5, D3.plastic(k === 't' ? '#ffa9c0' : '#ff3b6b')); const c = D3.geo('kd_end', () => new T.SphereGeometry(5, 16, 12)); g.a = D3.mesh(c, g.m.material); g.b = D3.mesh(c, g.m.material); g.add(g.m, g.a, g.b); return g; }, place(o, r, e) { o.visible = e.style.display !== 'none'; const v = ['x1', 'y1', 'x2', 'y2'].map(k => +e.getAttribute(k)), x1 = 20 + v[0], y1 = -128 - v[1], x2 = 20 + v[2], y2 = -128 - v[3], L = Math.hypot(x2 - x1, y2 - y1) || .01; o.m.scale.set(5, L, 5); o.m.position.set((x1 + x2) / 2, (y1 + y2) / 2, -8); o.m.rotation.z = Math.atan2(y2 - y1, x2 - x1) - PI / 2; o.a.position.set(x1, y1, -8); o.b.position.set(x2, y2, -8); } });
    D3.mirror('.g-dots .dt', { reuse: 0, make: () => { const g = coin(26, '#ffffff', '#2f6bff'); g.h = D3.halo(46, '#ffd23f', .9); g.h.position.z = -8; g.add(g.h); return g; }, place(o, r, e) { const q = shape(e), dn = cls(e, 'done'), nx = cls(e, 'nx'), fin = cls(bd(), 'fin'); o.visible = !fin; o.position.set(r.cx, -r.cy, dn ? -2 : 2); o.scale.setScalar(q.s); o.rotation.z = -q.a; face(o.f, dn ? '#2f6bff' : '#ffffff'); face(o.e, nx ? '#ffc21f' : dn ? '#ffffff' : '#2f6bff'); o.h.visible = nx; if (nx) D3.wake(.3); } });
    // 다 이으면 그림이 진짜 물건으로 떠오름
    G.fig = dt => {
      const s = (K.Dots.S || {}).sh, on = !!bd() && cls(bd(), 'fin'); if (on && was !== s) { if (fig) G.remove(fig); was = s; fig = new T.Group(); const P = s.p.map(([x, y]) => [x - 160, 160 - y]);
        if (s.img) { const b = D3.ball('white', 118); fig.add(b); fig.spin = b; } else { const m = D3.mesh(D3.extrude(D3.shape(P), 26, 6, { seg: 4, bs: 2 }), s.bases ? turf() : s.ko === '별' ? D3.mat('kd_star', { color: '#ffc81f', metalness: .5, roughness: .28, emissive: '#ffae1f', emissiveIntensity: .2 }) : white()); fig.add(m); }
        if (s.bases) { const d = D3.mesh(D3.extrude(D3.rrect(92, 92, 8), 6, 2), D3.mat('kd_dirt', { color: '#c98a50', roughness: .95 }), 0, 0, 12); d.rotation.z = PI / 4; fig.add(d); P.forEach(([x, y], i) => { const b = i ? D3.base(24) : D3.plate(28); b.rotation.x = PI / 2; if (i) b.rotation.y = PI / 4; const q = new T.Group(); q.add(b); q.position.set(x * .86, y * .86, 14); fig.add(q); }); const mo = D3.mesh(D3.geo('kd_mo', () => new T.SphereGeometry(16, 28, 12)), D3.mat('kd_dirt', {}), 0, 0, 14); mo.scale.z = .35; fig.add(mo); }
        fig.position.set(180, -288, -20); fig.scale.setScalar(.8); fig.k = 0; G.add(fig); D3.wake(1); }
      if (!on && fig) { G.remove(fig); fig = null; was = null; }
      if (fig) { fig.k = Math.min(1, fig.k + dt * 1.6); const e = D3.ease.out(fig.k); fig.position.z = -20 + e * 60; fig.scale.setScalar(.8 + e * .14); fig.rotation.set(-.16 * e, Math.sin(now() * 1.1) * .34 * e, 0); if (fig.spin) fig.spin.rotation.y += dt * .6; D3.wake(.2); }
    };
  }

  const SCREEN = { hub, pop, basket, peek, homerun: homer, shadow, cards, howmany, jigsaw, pattern, dots };
  D3.pz({
    mood: 'day', back: { top: .5, mid: .34, bot: .6 },
    css: `& body { background:#8fd3ff; } & #pzStage.kids { background:none; } & .kids .pz-top { background:linear-gradient(180deg,#0a2a6ad9,#0a2a6a66 70%,#0a2a6a00); }
      & #pzStage:has(.k-start) #game { visibility:hidden; } & .k-start { background:linear-gradient(180deg,#ffffff22,#ffffff00 60%); } & .k-start .pic { background:none !important; filter:none; } & .k-start p { color:#0b2a7a; text-shadow:0 0 6px #fff, 0 0 12px #fff; }
      & .k-stars i { font-size:0; filter:none; } & #kParty { background:none !important; }
      & .hub .hero .bk { background:none; } & .hub .grp button { background:none !important; box-shadow:none !important; } & .hub .tile { background:none; box-shadow:none; overflow:visible; } & .hub .tile .pic { background:none !important; } & .hub .tile .pic > .shd, & .hub .tile .pic > .mb, & .hub .tile .pic > svg { display:none; }
      & .g-pop .ball, & .g-pop .dots i { background:none !important; filter:none; box-shadow:none; } & .g-pop .ball::after { display:none; }
      & .g-basket .bk .tub { background:none; box-shadow:none !important; overflow:visible; } & .g-basket .bk .tub::before, & .g-basket .bk .rim { display:none; } & .g-basket .bk .tag, & .g-basket .bb { background:none !important; filter:none; } & .g-basket .bk .in img { opacity:0; }
      & .g-peek .obj, & .g-peek .bk2, & .g-peek .peek, & .g-peek .shadow { background:none !important; filter:none; }
      & .g-homerun .pit, & .g-homerun .bat, & .g-homerun .ball2 { background:none !important; } & .g-homerun .ring { border-color:transparent !important; box-shadow:none !important; }
      & .g-shadow .shelf, & .g-shadow .floor, & .g-shadow .sh, & .g-shadow .it { background:none !important; box-shadow:none; filter:none; }
      & .g-cards .cd .f, & .g-cards .cd .b { background:none !important; box-shadow:none !important; }
      & .g-howmany .fieldb, & .g-howmany .ob, & .g-howmany .ans button { background:none !important; box-shadow:none !important; filter:none; }
      & .g-jigsaw .board, & .g-jigsaw .tray, & .g-jigsaw .pc, & .g-jigsaw .slot { background:none !important; box-shadow:none !important; } & .g-jigsaw .ghost { visibility:hidden; }
      & .g-pattern .row, & .g-pattern .row i, & .g-pattern .ans button { background:none !important; box-shadow:none !important; }
      & .g-dots .board, & .g-dots .dt, & .g-dots .rev { background:none !important; box-shadow:none !important; } & .g-dots svg { opacity:0; } & .g-dots .board.fin .dt { opacity:0; } .g-dots .board.fin .dt { opacity:0; } & #pzStage:has(#kParty.on) .g-dots .name { opacity:0; }`,
    busy: () => !!(K.cur || document.querySelector('.hub')),
    build(G, el) { const S = G.S = new T.Group(); G.add(S); common(); (SCREEN[cls(el, 'hub') ? 'hub' : K.cur] || (() => {}))(S); },   // S = 움직이지 않는 판 (첫 톡 전에는 감춤)
    frame(dt, t, el, G) {
      const S = G.S; S.visible = !document.querySelector('.k-start'); if (S.fig) S.fig(dt);
      if (S.gh) { const g = el.querySelector('.ghost'), b = el.querySelector('.board'), u = g && urlOf(g), dn = !!b && cls(b, 'done'); if (u && S.gu !== u) { S.gu = u; S.gh.material.map = picT(u); S.gh.material.needsUpdate = true; } S.gh.visible = !!u && !dn; S.hl.visible = dn; if (dn) D3.wake(.3); }
    }
  });
})();
