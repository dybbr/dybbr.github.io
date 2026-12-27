// [D53-05] 연타! 도루왕 3D 화면 (games/steal/view3d.js) — 달리기 · 판정 · 기록은 game.js 그대로
//   game.js 가 「무엇을 어디에」(V3)를 적어 주면 그대로 3D 로 그림. 둘이서 대결은 화면 반씩 두 번 그림
(function () {
  const D3 = window.D3, T = D3.T, PI = Math.PI, U = .8, KIND = { bk: 'bukang', puppy: 'dog', cat: 'cat', rabbit: 'rabbit' };
  let X, W, st, cam, dust, ball, trail = [], zone, fin, startL, signs = [], bases = [], field, title, last = []; const pool = {};
  D3.host = () => { const v = document.getElementById('stage'); return { el: v, w: v.clientWidth, h: v.clientHeight, s: 1, ox: 0, oy: 0 }; };
  const plane = () => D3.geo('plane1', () => new T.PlaneGeometry(1, 1)), m = (g, ma, x = 0, y = 0, z = 0) => D3.mesh(g, ma, x, y, z);
  const decal = (o, i = 1) => new T.MeshStandardMaterial({ roughness: .8, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 - i * 2, polygonOffsetUnits: -16 - i * 8, ...o });
  const flat = (ma, w, d, y = .012) => { const o = new T.Mesh(plane(), ma); o.rotation.x = -PI / 2; o.scale.set(w, d, 1); o.position.y = y; o.receiveShadow = true; return o; };
  const checker = (a, b) => D3.geo(`s_ck${a}_${b}`, () => { const t = D3.ctex(a * 16, b * 16, (c) => { for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { c.fillStyle = (i + j) & 1 ? '#15171d' : '#ffffff'; c.fillRect(i * 16, j * 16, 16, 16); } }); t.magFilter = T.NearestFilter; return t; });
  const char = (who, i) => { const l = pool[who] || (pool[who] = []); if (!l[i]) { const o = l[i] = D3.char(KIND[who] || 'kid'); o.ring = new T.Mesh(D3.geo('s_rg', () => new T.RingGeometry(.4, .48, 40).rotateX(-PI / 2)), new T.MeshBasicMaterial({ transparent: true, depthWrite: false })); W.add(o, o.ring); } return l[i]; };
  function mkSign(label) { const g = new T.Group(); g.add(m(D3.geo('s_ps', () => new T.CylinderGeometry(.025, .025, .5, 8)), D3.mat('s_nv', { color: '#0b2240', roughness: .5 }), 0, .25, 0), m(D3.rbox(.92, .46, .06, .05, 3), D3.mat('s_nv', {}), 0, .66, 0), m(D3.rbox(.86, .4, .07, .04, 3), D3.mat('s_wh', { color: '#ffffff', roughness: .5 }), 0, .66, 0)); const t = D3.panel(.8, .34, (c, w, h) => { c.fillStyle = '#0b2240'; c.font = `900 .26px ${D3.F.num || 'sans-serif'}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, w / 2, h / 2 + .01, w); }, { k: 160 }); t.position.set(0, .66, .041); g.add(t); return g; }
  const sg = {}; const sign = (label, i) => { const l = sg[label] || (sg[label] = []); return l[i] || (W.add(l[i] = mkSign(label)), l[i]); };
  function pose(o, r, dt) {
    const go = r.v > .3; let ry = PI / 2 - .8;
    if (r.pose === 'run' && go) o.play('run', { f: r.phase / 6 * PI * 2 }); else if (r.pose === 'dive') o.play('dive'); else if (r.pose === 'safe') { o.play('cheer'); ry = .25; } else if (r.pose === 'out') { o.play('sad'); ry = .3; } else if (r.fin != null && r.who !== 'bk') { o.play('cheer'); ry = .5; } else { o.play('ready'); ry = PI / 2 - .75; }
    const d = ry - (o.ry == null ? ry : o.ry); o.ry = (o.ry == null ? ry : o.ry) + d * (1 - Math.exp(-12 * dt)); o.rotation.y = o.ry; o.tick(dt);
  }
  function mkTitle() { const g = new T.Group(); g.h = D3.char('bukang'); g.r = ['dog', 'cat', 'rabbit'].map(k => D3.char(k)); g.add(g.h, ...g.r); g.b = D3.ball('white', .12); g.add(g.b); g.t = []; for (let i = 1; i < 6; i++) { const h = D3.halo(.34 - i * .03, '#ffffff', .5 - i * .07); g.add(h); g.t.push(h); } return g; }

  function setup(v, dt, t) {
    const { o, q } = v, cx = X0 => (X0 - o.cam) * U; st.scroll(o.cam * U + 9);
    let ns = 0; for (const s of last) s.visible = false; last.length = 0;
    if (o.marks) { const cnt = {}; for (let k = o.marks.from; k <= o.marks.to; k += o.marks.every) { const x = cx(k); if (Math.abs(x) > 14) continue; const lb = o.marks.label ? o.marks.label(k) : k + 'm', s = sign(lb, cnt[lb] = (cnt[lb] == null ? -1 : cnt[lb]) + 1); s.visible = true; s.position.set(x, 0, -7.05); last.push(s); } }
    zone.visible = !!o.zone; if (o.zone) { const z = q.z(o.zone.ly), w1 = (o.zone.to - o.zone.from) * U, w2 = (o.zone.pt - o.zone.pf) * U; zone.a.scale.set(w1, 1.1, 1); zone.a.position.set(cx((o.zone.from + o.zone.to) / 2), .012, z); zone.a.material.map.repeat.x = w1 / 1.1; zone.a.material.map.offset.x = -(t * 1.1 % 1); zone.g.scale.set(w2, 1.1, 1); zone.g.position.set(cx((o.zone.pf + o.zone.pt) / 2), .014, z); zone.g.material.opacity = .72 + .2 * Math.sin(t * 8); }
    startL.visible = o.start != null; if (o.start != null) startL.position.x = cx(o.start);
    fin.visible = o.finish != null; if (o.finish != null) { fin.position.x = cx(o.finish); fin.f.forEach((f, i) => { f.rotation.y = Math.sin(t * 5 + i) * .3; }); }
    bases.forEach(b => { b.visible = false; }); (o.bases || []).forEach((b, i) => { const e = bases[i] || (W.add(bases[i] = D3.base(.95)), bases[i]); e.rotation.y = .6; e.visible = true; e.position.set(cx(b.x), 0, q.z(b.ly) - .05); });
    field.visible = !!o.fielder; if (o.fielder) { const tag = o.fielder.pose === 'tag'; field.play(tag ? 'dive' : 'catch'); field.position.set(cx(o.fielder.x) + (tag ? .35 : .15), tag ? -.12 : 0, q.z(o.fielder.ly) - .1); field.rotation.y = -PI / 2 + .55; field.tick(dt); }
    for (const k in pool) for (const c of pool[k]) if (c) c.visible = c.ring.visible = false; const n = {};
    for (const e of o.ents) { const i = n[e.r.who] = (n[e.r.who] == null ? -1 : n[e.r.who]) + 1, c = char(e.r.who, i), x = cx(e.r.x); if (Math.abs(x) > 16) continue; c.visible = true; c.scale.setScalar(1.12); c.position.set(x, 0, q.z(e.ly)); pose(c, e.r, dt); if (e.ring) { c.ring.visible = true; c.ring.material.color.set(e.ring); c.ring.position.set(x, .02, q.z(e.ly)); } }
    dust.begin(); for (const p of X.parts) { const k = p.life / p.max, e = o.ents.find(e => e.ly === p.ly); if (!e) continue; dust.put(cx(p.x), p.oy * 1.6 - .04, q.z(p.ly) + .15, p.r * 1.5 * (.7 + k * .9) * Math.min(1, (1 - k) * 2.4)); } dust.end();
    ball.visible = !!o.ball; trail.forEach((h, i) => { h.visible = !!o.ball; }); if (o.ball) { const x = cx(o.ball.x), y = o.ball.h * .95, z = q.z(o.ball.ly) - .1; ball.position.set(x, y, z); ball.rotation.z = -t * 24; trail.forEach((h, i) => h.position.set(x - (i + 1) * .16, y + i * .004, z)); }
  }
  function look(v) { const { q, vw, vh, rot, x0, y0 } = v; cam.look3(0, q.h, 12, q.f, rot ? x0 + vw - q.px : x0 + q.px, rot ? y0 + vh - q.py : y0 + q.py, 0, rot ? PI : 0); }
  D3.view({
    css: '#stage { isolation:isolate; } #stage > #d3cv { position:absolute !important; left:0; top:0; z-index:-1; } html.d3 #title { background:none !important; } html.d3 .mhead { text-shadow:0 1px 2px #061430, 0 0 5px #061430, 0 0 10px #061430, 0 0 16px #061430; } html.d3 #title .art::after { background:linear-gradient(180deg, #0b224000 44%, #0b2240a0 54%, #0b224090 78%, #0b2240b0 100%); } @media (orientation:landscape) { html.d3 #title .art::after { background:radial-gradient(ellipse 34% 52% at 50% 78%, #0b2240b8 40%, #0b224000 100%); } } html.d3 #tArt { background:linear-gradient(rgba(11,34,90,.5), rgba(11,34,90,0) 30%, rgba(11,34,90,0) 60%, rgba(11,34,90,.45)) !important; }',
    init() {
      X = window.__steal3; D3.mood('day'); W = new T.Group(); D3.root.add(W); cam = D3.hcam(.2, 90).fxPlane(9); D3.scene.fog = new T.Fog('#bfe0fb', 26, 70);
      st = D3.strand({ mood: 'day', grass: -7.45, wall: 12.5, track: 1.2, wallH: 1.15, front: 1.1, line: [-6.7, -4.95, -2.95, -.95], decks: 2, blade: .6 }); W.add(st);
      dust = D3.many(D3.geo('s_dst', () => new T.IcosahedronGeometry(1, 3)), D3.puffMat('#dcb48c', .8), 170, false); W.add(dust);
      ball = D3.ball('white', .12); W.add(ball); for (let i = 0; i < 6; i++) { const h = D3.halo(.42 - i * .05, '#ffffff', .6 - i * .08); W.add(h); trail.push(h); }
      const at = D3.ctex(64, 64, c => { c.fillStyle = 'rgba(255,210,63,.55)'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#fff'; c.lineWidth = 9; c.beginPath(); c.moveTo(18, 8); c.lineTo(42, 32); c.lineTo(18, 56); c.stroke(); }); at.wrapS = T.RepeatWrapping;
      zone = new T.Group(); zone.a = flat(decal({ map: at }), 1, 1); zone.g = flat(decal({ color: '#3cdc6e', emissive: '#1fae4a', emissiveIntensity: .5 }, 2), 1, 1, .014); zone.add(zone.a, zone.g); W.add(zone);
      startL = flat(decal({ color: '#ffffff' }), .12, 7.9); startL.position.z = -2.95; W.add(startL);
      fin = new T.Group(); const fl = flat(decal({ map: checker(3, 36) }, 2), .6, 7.9); fl.position.set(.3, .013, -2.95); fin.add(fl); fin.f = []; for (const z of [-7, 1.1]) { const h = z > 0 ? 1.7 : 1.5, p = m(D3.geo('s_pl', () => new T.CylinderGeometry(.03, .035, 1, 10)), D3.mat('s_wh', { color: '#ffffff', roughness: .5 }), .3, h / 2, z); p.scale.y = h; const f = new T.Group(), c = new T.Mesh(D3.geo('s_fg', () => { const g = new T.PlaneGeometry(.62, .42, 8, 1); g.translate(.31, 0, 0); const a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 9) * .05); g.computeVertexNormals(); return g; }), new T.MeshStandardMaterial({ map: checker(6, 4), side: T.DoubleSide, roughness: .7 })); c.castShadow = true; f.add(c); f.position.set(.3, h - .24, z); fin.add(p, f, m(D3.geo('s_kb', () => new T.SphereGeometry(.05, 12, 8)), D3.mat('s_gd', { color: '#ffc21f', roughness: .3 }), .3, h + .03, z)); fin.f.push(f); } W.add(fin);
      field = D3.char('dog', { hat: 'cap', hatC: '#2b5fd0', brimC: '#2b5fd0', stripe: null }); field.scale.setScalar(1.08); W.add(field); const gl = D3.item('mitt'); gl.scale.setScalar(.2); gl.rotation.x = -.6; field.hold(gl, 'L'); title = mkTitle(); D3.root.add(title);
    },
    busy: () => !X.paused,
    frame(dt, t) {
      const L = D3.L, tt = !X.playing; title.visible = tt; D3.sceneLight([-7, 15, 9], [1, 0, -3], 11, .02); st.tick(dt); D3.draw = null;
      if (tt) {   // 첫 화면: 부캉이와 상대 선수들이 달려옴
        W.visible = true; for (const o of W.children) o.visible = o === st; st.scroll(t * 5.5); const w = L.w, h = L.h, wide = w > h, bd = wide ? null : D3.band('#title .logo', '#tMhead, #tModes, #tStarts'), ch = wide ? h * .4 : Math.min(h * .3, w * .62, Math.max(110, (bd.h + 34) / .72)); cam.look3(0, 1.6, 12, 12 * ch, w * .5, wide ? h * .3 : Math.min(h * .08, bd.b - 1.16 * ch));   // 폰: 목이 「경기 방식 고르기」 위로 오게
        if (D3.post) D3.post.dof = { z: 12, r: 5, max: .35 }; const wx = wide ? w / h / .4 : 0;
        title.h.play('run', { v: 13 }); title.h.position.set(wide ? -wx * .32 : .05, 0, 0); title.h.rotation.y = .75 + Math.sin(t * .8) * .1; title.h.scale.setScalar(1.12); title.h.tick(dt); title.r.forEach((o, i) => { o.play('run', { v: 12 + i }); o.position.set((wide ? [wx * .3, wx * .4, wx * .49][i] : [-1.15, -.55, 1.25][i]) + Math.sin(t * .9 + i * 2) * .18, 0, wide ? [-.4, -2.2, -1.2][i] : [-2.6, -4.6, -3.4][i]); o.rotation.y = .85; o.tick(dt); });
        title.b.position.set((wide ? -wx * .12 : -1.1) + Math.sin(t * 1.4) * .1, 1.5 + Math.sin(t * 2) * .05, -.5); title.b.rotation.z = -t * 14; title.t.forEach((h, i) => h.position.set(title.b.position.x - (i + 1) * .13, title.b.position.y - (i + 1) * .01, -.5)); return;
      }
      if (D3.post) D3.post.dof = { z: 12, r: 9.5, max: .3 }; for (const o of W.children) o.visible = true; const vs = X.views; if (!vs.length) return;
      if (vs.length === 1) { setup(vs[0], dt, t); look(vs[0]); return; }
      // 둘이서 대결: 반쪽씩
      let d = dt; D3.draw = R => { R.setScissorTest(true); R.autoClear = false; R.clear(); for (const v of vs) { setup(v, d, t); d = 0; look(v); W.updateMatrixWorld(true); R.setScissor(v.x0, L.h - v.y0 - v.vh, v.vw, v.vh); R.render(D3.scene, D3.cam); R.clearDepth(); } R.setScissorTest(false); R.autoClear = true; };
    }
  });
})();
