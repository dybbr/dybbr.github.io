// [D53-09] 꼬마 구단주 3D 화면 (games/owner/view3d.js) — 카드 · 확률 · 작전은 game.js 그대로
//   구단 화면: 구장 위에 떠 있는 두께 있는 카드 + 카드에서 튀어나온 선수 피규어 (글자는 2D 그대로 또렷하게)
//   경기 화면: 같은 구장에 3D 투수 · 타자 · 주자 · 수비수. 상대는 강아지 · 고양이 · 토끼 · 너구리 팀
(function () {
  const D3 = window.D3, T = D3.T, X = window.__ow, PI = Math.PI, HC = ['#1d50d8', '#17a24a', '#8a2fd0', '#e07a14'];
  const ANI = { dog: ['dog', '#2b5fd0'], cat: ['cat', '#7a3fd0'], rab: ['rabbit', '#e0508a'], rac: ['raccoon', '#1c2f63'] };
  let P = null, bcy = null, bon = false, bt = 9, run0 = 0;
  const us = (a, o) => D3.char('kid', { hat: 'helmet', hatC: HC[a], jersey: '#d01d2c', sleeve: HC[a], logo: null, trim: '#ffffff', ...o }, { lo: 1 });
  const op = id => { const [k, c] = ANI[id] || ANI.dog; return D3.char(k, { hat: 'cap', hatC: c, brimC: c, jersey: c, sleeve: c, stripe: null, logo: null, chest: null, back: null }, { lo: 1 }); };
  const who = k => k[0] === 'u' ? us(+k[1]) : k[0] === 'f' ? D3.char('kid', { hat: 'cap', hatC: '#15171d', brimC: '#d01d2c', jersey: '#d01d2c', sleeve: '#d01d2c', logo: null }, { lo: 1 }) : op(k.slice(1));
  const key = e => { const m = /runner-(\d)/.exec(e.innerHTML); return m ? 'u' + m[1] : e.innerHTML ? 'o' + (X.S ? X.S.club.id : 'dog') : null; };
  const turn = (o, to, dt, k = 12) => { let a = to - (o.yw || 0); a = Math.atan2(Math.sin(a), Math.cos(a)); return o.yw = (o.yw || 0) + a * (1 - Math.exp(-k * dt)); };
  // 카드 판 (등급 색)
  const CARD = { r1: ['#f2f5fb', '#aab4ca', .1], r2: ['#c6eaff', '#4a9cec', .12], r3: ['#ffe88a', '#f0ac08', .2], r4: ['#ffc0e8', '#d04fa8', .2] };
  const cardM = k => D3.mat('ow_c' + k, { map: D3.ctex(128, 176, (c, w, h) => { const g = c.createLinearGradient(0, 0, w * .7, h); g.addColorStop(0, '#ffffff'); g.addColorStop(.3, CARD[k][0]); g.addColorStop(1, CARD[k][1]); c.fillStyle = g; c.fillRect(0, 0, w, h); const s = c.createRadialGradient(w / 2, h * .42, 4, w / 2, h * .42, w * .55); s.addColorStop(0, 'rgba(255,255,255,.75)'); s.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = s; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 5; for (let i = -3; i < 6; i++) { c.beginPath(); c.moveTo(i * 34, h); c.lineTo(i * 34 + 70, 0); c.stroke(); } }), roughness: .3, metalness: CARD[k][2], envMapIntensity: 1.1, emissive: '#ffffff', emissiveIntensity: .12 });
  const slab = k => { const g = new T.Group(), a = D3.mesh(D3.geo('ow_s', () => D3.faceUV(D3.extrude(D3.rrect(52, 72, 7), 5, 1), 52, 72)), cardM(k), 0, 0, 0), b = D3.mesh(D3.geo('ow_b', () => D3.extrude(D3.rrect(57, 77, 9), 4, 1.2)), D3.mat('ow_bm' + k, { color: k === 'r3' ? '#ffd23f' : k === 'r4' ? '#ff8ad0' : '#ffffff', metalness: k === 'r1' ? .1 : .6, roughness: .3 }), 0, 0, -3); g.add(a, b); return g; };
  function clubCards(G) {
    D3.mirror('#slots .oc', { parent: G, reuse: 0, key: e => { const m = /\br([1-4])\b/.exec(e.className), a = /runner-(\d)/.exec(e.innerHTML); return m && a ? 'r' + m[1] + a[1] : null; },
      make: k => { const g = slab(k.slice(0, 2)), c = us(+k[2]); c.scale.setScalar(44); c.position.set(0, -13, 8); c.play('idle'); g.add(c); g.c = c; g.n = Math.random() * 6; return g; },
      place(o, r, e, dt, first) { if (first) o.pop = 1; o.pop = Math.max(0, o.pop - dt * 2.6); const q = o.pop * o.pop; o.position.set(r.cx, -r.cy, 90 + q * 160); o.scale.setScalar(r.w / 56 * (1 + q * .12)); o.rotation.set(0, q * 1.2, 0); o.n += dt; o.c.rotation.y = Math.sin(o.n * .8) * .35; if (o.n > 7) { o.n = Math.random() * 2; o.c.play(['idle', 'wave', 'ready', 'cheer'][(Math.random() * 4) | 0]); } o.c.tick(dt); } });
  }
  function game() {
    const face = (o, x, y, tx, ty, dt, k) => turn(o, P.yaw(tx - x, ty - y), dt, k);
    D3.mirror('#fpos .fp', { parent: P.g, reuse: 0, key: e => e.classList.contains('us') ? 'f' : 'o' + X.S.club.id, make: k => { const o = who(k); o.play('ready'); return o; }, place(o, r, e, dt) { const x = parseFloat(e.style.left), y = parseFloat(e.style.top), S = X.S; o.play(bt < .7 && bcy && Math.hypot(bcy[0] - x, bcy[1] - y) < 46 ? 'catch' : 'ready'); o.tick(dt); P.stand(o, x, y + 14, 44, face(o, x, y, 180, 430, dt), { up: .3 }); } });
    D3.mirror('#mound', { parent: P.g, reuse: 0, key, make: who, place(o, r, e, dt) { if (bt < .6) o.play('pitch', { p: Math.min(1, .35 + bt * 1.6) }); else o.play('ready'); o.tick(dt); P.stand(o, 180, 338, 56, turn(o, 0, dt), { up: .3 }); } });
    D3.mirror('#bat', { parent: P.g, reuse: 0, key, make: k => { const o = who(k); o.b = D3.bat(.78); o.hold(o.b, 'R'); return o; }, place(o, r, e, dt) { o.play('swing', { p: bt < .13 ? 0 : bt < 1 ? Math.min(1, (bt - .13) * 3) : 0 }); o.tick(dt); P.stand(o, 142, 446, 68, turn(o, PI / 2 - .2, dt), { up: .3 }); } });
    D3.mirror('#runs .run', { parent: P.g, reuse: 0, key, make: who, place(o, r, e, dt, first) { const x = r.cx, y = r.y + r.h * .88, dx = first ? 0 : x - o.x0, dy = first ? 0 : y - o.y0; o.x0 = x; o.y0 = y; const mv = Math.hypot(dx, dy) > .05; if (mv) o.dir = P.yaw(dx, dy); else o.dir = x > 230 ? -.9 : x < 130 ? .9 : -.5; o.play(mv ? 'run' : 'ready'); o.tick(dt); P.stand(o, x, y + 2, 54, turn(o, o.dir, dt), { up: .3 }); } });
    D3.mirror('#ball', { parent: P.g, reuse: 0, make: () => D3.ball('white', 1), place(o, r, e, dt) { const op = +getComputedStyle(e).opacity; o.visible = op > .1; if (!o.visible) return; const h = 8 + Math.max(0, r.w / 14 - .9) * 60, a = P.at(r.cx, r.cy, h); o.position.set(a.x, h, a.z); o.scale.setScalar(r.w * .52 * a.k); o.rotation.x += dt * 16; } });
  }
  D3.pz({
    mood: 'night', noBack: true, game: '#game, #club',
    css: `& .ow.gm .fld, & .ow.club .fieldimg { display:none; } & .ow.gm .run > *, & .ow.gm .bat > *, & .ow.gm .mound > * { opacity:0; } & .ow.gm .ball { background:none; filter:none; }
      & .ow.gm .fp { background:none !important; box-shadow:none; color:#fff; text-shadow:0 1px 2px #000, 0 0 4px #000; transform:translateY(17px); } & #slots .oc { background:none; border-color:transparent; box-shadow:none; overflow:visible; } & #slots .oc .av { visibility:hidden; }
      & .ow.club .hint { color:#fff; text-shadow:0 1px 3px #000, 0 0 6px #000; } & #pzStage:has(.ow .tac.on) { box-shadow:0 100px 0 0 #04071af5; } & .ow.club .cbar .ghost, & .ow.gm .ff { background:#0b1236d0; }
      & #slots .oc > b { background:#ffffffc8; } & #slots .oc .no { text-shadow:0 0 3px #fff, 0 0 3px #fff; }`,
    build(G, el) { if (!P) P = D3.park({ home: [180, 430], b1: [290, 320], b2: [180, 210], b3: [70, 320], mood: 'night' }); G.add(P.g); P.use(true); bt = 9; bon = false; bcy = null; if (el.id === 'club') clubCards(G); else game(); },
    close() { P.use(false); }, busy: () => { const S = X.S; return !!(S && !S.over && !PZ.isOpen() && document.getElementById('game')); }, fit() { if (P) P.fit(); },
    init() { D3.photos(HC.map((c, i) => [`.av[style*="runner-${i}"]`, () => { const o = us(i); o.scale.setScalar(98); o.rotation.y = .7; o.play('run', { f: 1.2 }); return o.snap(); }])); },
    title(Q) { [['r2', 0, -6, 22, -30, -.16], ['r3', 1, 52, 30, 0, 0], ['r4', 2, 110, 22, -30, .16]].forEach(([k, a, x, y, z, rz], i) => { const o = slab(k), c = us(a); c.scale.setScalar(50); c.position.set(0, -14, 8); c.play(['wave', 'cheer', 'ready'][i]); o.add(c); o.scale.setScalar(1.12); o.position.set(x, y, z); o.rotation.set(-.08, -.1, -rz); o.tickT = (dt, t) => { o.position.y = y + Math.sin(t * 1.8 + i) * 4; c.tick(dt); }; Q.add(o); }); const t = D3.item('trophy'); t.scale.setScalar(26); t.position.set(56, -72, 60); t.tickT = (dt, q) => { t.rotation.y = q; }; Q.add(t); },
    frame(dt, t, el) {
      P.fit(); P.st.tick(dt); const S = X.S, b = el.querySelector('#ball'); if (!S || !b) return;
      const on = +getComputedStyle(b).opacity > .1; if (on && !bon) bt = 0; bon = on; bt += dt; if (on) { const r = D3.rect(b); bcy = [r.cx, r.cy]; } if (S.runs && S.runs[0] !== run0) { if (S.runs[0] > run0) P.st.cheer(1); run0 = S.runs[0]; }
    }
  });
})();
