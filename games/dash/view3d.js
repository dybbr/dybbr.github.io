// [D53-04] 베이스 대시 3D 화면 (games/dash/view3d.js) — 달리기 · 부딪힘 · 점수는 src/game.js 그대로
//   달리는 줄(z=0)이 2D 와 같은 자리 · 같은 크기. 1 = 캐릭터 키(게임 안 160칸)
(function () {
  const D3 = window.D3, T = D3.T, PI = Math.PI, U = 160, $ = id => document.getElementById(id);
  let X, W, st, hero, balls, golds, halos = [], bases = [], liners = [], mag, glow, spot = [], up = 0; const pool = {}, use = new Map();
  D3.host = () => { const v = $('view'); return { el: v, w: v.clientWidth, h: v.clientHeight, s: 1, ox: 0, oy: 0 }; };
  // ---------- 물건 ----------
  const box = (w, h, d, r = .02) => D3.rbox(w, h, d, r, 2), cy = (a, b, h, n = 18) => D3.geo(`dc${a}_${b}_${h}_${n}`, () => new T.CylinderGeometry(a, b, h, n)), GL = c => D3.plastic(c), WD = () => D3.mat('d_wood', { color: '#a5642e', roughness: .6 }), ME = () => D3.metal('#cfd8e3'), DK = () => D3.mat('d_dk', { color: '#23262f', roughness: .6 }), m = (g, ma, x = 0, y = 0, z = 0) => D3.mesh(g, ma, x, y, z);
  // 물건을 폭 w · 높이 h (게임 칸)에 맞추고 바닥에 놓기
  const fit = (o, w, h, d = 1) => { const g = new T.Group(), b = new T.Box3().setFromObject(o), s = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3()), k = new T.Group(); o.position.sub(c); o.position.y += s.y / 2; k.add(o); k.scale.set(w / U / s.x, h / U / s.y, (w / U / s.x + h / U / s.y) / 2 * d); g.add(k); return g; };
  const MK = {
    glove() { const g = new T.Group(), k = D3.item('mitt'); k.scale.setScalar(.42); k.rotation.x = -.22; g.add(k); const b = D3.ball('white', .11); b.position.set(.02, -.08, .16); g.add(b); return fit(g, 112, 104); },
    bucket() { return fit(D3.item('basket'), 92, 112); },
    bag() { const g = new T.Group(), b = D3.item('bag'), h = D3.item('helmet', { c: '#e0202c' }); b.scale.set(.62, .62, .62); h.scale.setScalar(.36); h.position.set(-.05, .4, 0); h.rotation.y = -.7; g.add(b, h); return fit(g, 124, 96); },
    hurdle() { return fit(D3.item('hurdle'), 150, 80, 1.1); },
    cooler() { const g = new T.Group(), c = D3.item('cooler'); c.scale.setScalar(.36); c.position.y = .6; g.add(c, m(box(1, .07, .42), WD(), 0, .28, 0)); for (const x of [-.4, .4]) for (const z of [-.13, .13]) { const l = m(box(.08, .28, .07), WD(), x, .14, z); l.rotation.z = -x * .3; g.add(l); } g.add(m(box(.8, .05, .05), WD(), 0, .14, 0)); return fit(g, 140, 126); },
    batrack() { return fit(D3.item('batrack'), 168, 206, .9); },
    machine() { const g = new T.Group(), b = GL('#1f4fc0'), s = ME(), k = DK(); for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2 + .5, l = m(cy(.03, .04, .74, 10), s, Math.sin(a) * .22, .33, Math.cos(a) * .22); l.rotation.set(-Math.cos(a) * .55, 0, Math.sin(a) * .55); g.add(l, m(D3.geo('d_ft', () => new T.SphereGeometry(.055, 12, 8)), k, Math.sin(a) * .42, .05, Math.cos(a) * .42)); } g.add(m(cy(.09, .11, .16), b, 0, .68, 0), m(box(.46, .3, .22, .06), b, -.02, .88, 0)); const br = m(cy(.1, .1, .5, 20), s, -.38, .92, 0); br.rotation.z = PI / 2; g.add(br); const mo = m(D3.geo('d_mz', () => new T.TorusGeometry(.1, .025, 10, 24).rotateY(PI / 2)), k, -.63, .92, 0); g.add(mo); D3.fuse(g); const wh = new T.Group(); wh.add(m(D3.geo('d_tr', () => new T.TorusGeometry(.24, .085, 14, 32)), k), m(D3.geo('d_rm', () => new T.CylinderGeometry(.18, .18, .1, 28).rotateX(PI / 2)), s), m(cy(.05, .05, .16), b)); for (let i = 0; i < 5; i++) { const q = m(box(.04, .32, .12, .01), b); q.rotation.z = i * PI / 5; wh.add(q); } wh.position.set(.2, 1.0, .06); g.add(wh); const o = fit(g, 150, 180, 1); o.wh = wh; return o; },
  };
  const take = (e, k, mk) => { let o = use.get(e); if (!o) { const l = pool[k] || (pool[k] = []); o = l.pop(); if (!o) { o = mk(); o.k = k; W.add(o); } o.visible = true; use.set(e, o); } o.live = true; return o; };
  const beamT = () => D3.geo('d_bm', () => D3.ctex(32, 128, (c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(255,255,255,.9)'); c.fillStyle = q; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'destination-in'; const r = c.createLinearGradient(0, 0, w, 0); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(.5, '#000'); r.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = r; c.fillRect(0, 0, w, h); }));
  const mkBase = home => () => { const g = new T.Group(), b = home ? D3.plate(.86) : D3.base(.78); b.rotation.y = home ? 0 : .5; g.add(b); const mt = g.bm = new T.MeshBasicMaterial({ map: beamT(), color: home ? '#ffd23f' : '#36e6ff', transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, toneMapped: false }); for (const r of [0, PI / 2]) { const p = new T.Mesh(D3.geo('plane1', () => new T.PlaneGeometry(1, 1)), mt); p.scale.set(.9, 2.1, 1); p.position.y = 1.05; p.rotation.y = r + .4; g.add(p); } const r = g.rg = new T.Mesh(D3.geo('d_rg', () => new T.RingGeometry(.52, .6, 48).rotateX(-PI / 2)), new T.MeshBasicMaterial({ color: home ? '#ffd23f' : '#36e6ff', transparent: true, depthWrite: false, toneMapped: false })); r.position.y = .02; g.add(r); return g; };
  const mkPow = k => () => { const g = new T.Group(), o = D3.item(k); o.scale.setScalar(.2); g.add(D3.halo(.62, '#ffd23f', .75), o); const r = m(D3.geo('d_pr', () => new T.TorusGeometry(.31, .018, 8, 40)), D3.glow('#ffe9a0', 1.6)); g.add(r); g.o = o; g.r = r; return g; };
  const mkLiner = () => { const g = new T.Group(), b = D3.ball('white', 1); g.b = b; g.add(b); g.t = []; for (let i = 1; i < 9; i++) { const h = D3.halo(1.5 - i * .11, i < 3 ? '#ffffff' : '#ff4a6a', .7 - i * .07); h.position.x = i * .62; g.add(h); g.t.push(h); } return g; };

  D3.view({
    css: '#view { isolation:isolate; } #view > #d3cv { position:absolute !important; left:0; top:0; z-index:-1; } html.d3 #title { background:linear-gradient(180deg, #01133ac0 0, #01133a70 30%, #01133a00 48%, #01133a00 60%, #01133a90 78%, #01133ad0 100%); } html.d3 #title::after { display:none; }',
    init() {
      X = window.__dashV; D3.mood('night'); W = new T.Group(); D3.root.add(W); D3.scene.fog = new T.Fog('#0a1440', 1500, 9000);
      st = D3.strand({ mood: 'night', wall: 9.6, wallH: 1.3, track: 1.3, front: 1.35 }); W.add(st); hero = D3.char('bukang'); W.add(hero); balls = D3.balls('white', 40); golds = D3.balls('gold', 12); W.add(balls, golds);
      mag = m(D3.geo('d_mg', () => new T.TorusGeometry(1, .02, 8, 60)), D3.glow('#ff5a6e', 1.8)); mag.castShadow = false; glow = D3.halo(2.1, '#ffd23f', .7); W.add(mag, glow);
      for (const [x, c] of [[-3, '#36e6ff'], [0, '#ff2e88'], [3, '#ffd23f']]) { const p = new T.Mesh(D3.geo('d_cone', () => { const g = new T.ConeGeometry(1, 1, 24, 1, true); g.translate(0, -.5, 0); return g; }), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .16, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, toneMapped: false, fog: false })); p.position.set(x * 2.2, 11.5, -13); p.scale.set(2.2, 15, 2.2); p.visible = false; W.add(p); spot.push(p); }
    },
    busy: () => X.ui !== 'pause',
    frame(dt, t) {
      const R = X.R, g = X.g; if (!g) return; const S = R.s * R.zoom * U, cam = R.camX || 0; W.scale.setScalar(S);
      if (X.ui === 'title') { const b = D3.rect(document.getElementById('btnStart')), x = R.rx * R.zoom; if (b.h && x > b.x - S * .5 && x < b.x + b.w + S * .5) up = Math.max(0, R.gy + 8 - b.y); } else up = up < .5 ? 0 : D3.damp(up, 0, 9, dt);   // 첫 화면: 단추가 부캉이 다리를 가리면 그만큼 위로
      const gy = R.gy - up; W.position.set(R.rx * R.zoom + (R.shx || 0), -(gy + (R.shy || 0)), 0);
      D3.eyeBase.y = gy - S * 1.12; D3.eyeBase.x = R.W / 2; D3.scene.fog.near = S * 14; D3.scene.fog.far = S * 46; if (D3.post) D3.post.dof = { z: D3.EYE, r: S * 3.4, max: .3 };      // 눈높이를 부캉이 머리께로 낮춰 뒤 관중석이 크게 보임
      st.scroll(cam / U); st.tick(dt); const fv = g.feverT > 0; spot.forEach((p, i) => { p.visible = fv; p.rotation.z = Math.sin(t * 1.7 + i * 2) * .5; p.rotation.x = .35; }); if (fv && st.ch < .5) st.cheer(1);
      const lx = -(R.rx * R.zoom + 200) / S, rx = (R.W - R.rx * R.zoom) / S + 1.4, gt = R.t; let nh = 0; for (const o of use.values()) o.live = false; balls.begin(); golds.begin();
      for (const e of g.ents) {
        if (e.gone) continue; const x = (e.x - cam) / U; if (x < lx) continue; if (x > rx) { if (e.type !== 'liner') break; continue; }
        if (e.type === 'obs') { const o = take(e, e.name, MK[e.name]), f = e.fly; o.position.set(x, e.y / U, 0); o.rotation.set(0, f ? 0 : -.28, f ? -f.rot : 0); if (o.wh) o.wh.rotation.z = t * 12; }
        else if (e.type === 'base') { const h = e.no === 4, o = take(e, h ? 'home' : 'base', mkBase(h)); o.position.set(x, 0, 0); o.bm.opacity = e.done ? .16 : .5 + .16 * Math.sin(gt * 6); o.rg.material.opacity = e.done ? .2 : .9; o.rg.scale.setScalar(1 + .12 * Math.sin(gt * 6)); }
        else if (e.type === 'ball') { const y = (e.y + Math.sin(gt * 5 + e.ph) * 5) / U; (e.gold ? golds : balls).put(x, -y, 0, e.r / U, gt * 2 + e.ph, gt * 1.3, .3); if (e.gold) { const h = halos[nh] || (W.add(halos[nh] = D3.halo(1, '#ffd23f', .8)), halos[nh]); nh++; h.visible = true; h.position.set(x, y, -.05); h.scale.setScalar(e.r / U * 5.6); } }
        else if (e.type === 'power') { const o = take(e, 'p' + e.kind, mkPow(e.kind)); o.position.set(x, (e.y + Math.sin(gt * 3) * 10) / U, 0); o.o.rotation.y = Math.sin(t * 2) * .7; o.r.rotation.set(t * 1.2, t * 1.7, 0); }
        else if (e.type === 'liner') { const o = take(e, 'liner', mkLiner); o.position.set(x, e.y / U, 0); o.scale.setScalar(e.r / U); o.b.rotation.z = (e.rot || 0) + t * 20; for (const h of o.t) h.visible = !!e.live; }
      }
      balls.end(); golds.end(); for (let i = nh; i < halos.length; i++) halos[i].visible = false; for (const [e, o] of use) if (!o.live) { o.visible = false; pool[o.k].push(o); use.delete(e); }
      // 부캉이
      const n = R.frame(g, X.ui === 'title' || X.ui === 'howto' ? 'demo' : X.ui === 'result' ? 'result' : 'play'); let ry = PI / 2 - .78, y = g.y / U, rz = 0;
      if (n === 'idle') { hero.play('ready'); ry = .55; } else if (n === 'win') { hero.play('cheer'); ry = .2; } else if (n === 'hit') hero.play('hit'); else if (n === 'dive') hero.play('dive'); else if (n === 'slide') hero.play('slide'); else if (n[0] === 'j') { hero.play('jump'); rz = D3.clamp(g.vy / 1500, -.4, .4); if (g.jumps >= 2) rz -= (1 - Math.min(1, Math.max(0, (g.airT || 0) * 0))) * 0; } else hero.play('run', { f: g.runPhase / 6 * PI * 2 });
      const q = R.squash || 0, sc = 1.06; hero.position.set(0, y, 0); hero.ry = hero.ry == null ? ry : D3.damp(hero.ry, ry, 12, dt); hero.rotation.set(0, hero.ry, rz); hero.scale.set(sc * (1 + q * .1), sc * (1 - q * .12), sc * (1 + q * .1)); hero.tick(dt); hero.visible = !(g.invT > 0 && g.dashT === 0 && g.state === 'play' && !g.demo && Math.floor(t * 16) % 2);
      const bo = g.dashT > 0 || fv; glow.visible = bo; glow.material.opacity = g.dashT > 0 ? .8 : .45; glow.position.set(0, y + .5, -.3); mag.visible = g.magnetT > 0; mag.position.set(0, y + .48, 0); mag.scale.setScalar(.75 + (t * .5) % .28); mag.rotation.y = Math.sin(t * 3) * .3;
      if (bo && g.state === 'play' && Math.random() < dt * 40) { const [px, py] = R.px3(g.px - 40, g.y + 40 + Math.random() * 90); D3.fx.add({ x: px, y: py, z: 0, vx: -260 - Math.random() * 200, vy: 0, g: 0, life: .45, s: 3.5, k: 1, c: D3.fx.COL[fv ? Math.random() * 6 | 0 : 0] }); }
    }
  });
})();
