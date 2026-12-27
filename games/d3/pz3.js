// [D53-01] pzkit 게임을 3D 로 (games/d3/pz3.js) — 무대(PZ.stage) 뒤에 3D 캔버스를 깔고 배경 · 효과 · 첫 화면을 3D 로
//   게임별 view3d.js 는 D3.pz({ ... }) 한 번:
//     css      3D 때 감출 2D 조각 (.d3 로 시작하게 자동으로 붙임: '&' = html.d3)
//     game     게임 화면이 떠 있는지 확인할 선택자 (기본 '#game')
//     build(G) 게임 화면이 새로 뜰 때마다. G(묶음)에 물건을 넣음 → 화면이 닫히면 통째로 치움
//     frame(dt, t, el, G)
//     title(G) 첫 화면 디오라마에 놓을 물건 (가운데 0,0 · 폭 약 320 · 높이 230). 없으면 부캉이만
//     back     배경 설정 (D3.backdrop 옵션) · 또는 false
(function () {
  'use strict';
  const D3 = window.D3, T = D3.T, PZ = window.PZ;
  D3.stageEl = PZ.stage;
  D3.host = () => { const e = PZ.scr, w = parseFloat(e.style.width) || e.clientWidth, h = parseFloat(e.style.height) || e.clientHeight, s = PZ.scale; return { el: e, w, h, s, ox: (w - 360 * s) / 2, oy: (h - 640 * s) / 2 }; };
  const BASE = `
    html.d3 #pzStage { background:none; } html.d3 .pz-bg { display:none; }
    html.d3 .pz-title { background:none; } html.d3ti #game, html.d3ti #pzStage > .pz-top { visibility:hidden; }
    html.d3 #pzStage { transition:box-shadow .2s; } html.d3 #pzStage:has(.pz-ov.on) { box-shadow:0 0 0 100vmax #02040fcc; }
    html.d3 .pz-title .key { background-image:none !important; } html.d3 .pz-title .key::after { display:none; }
    html.d3 .pz-top { background:linear-gradient(180deg,#05081ecc,#05081e55 70%,#05081e00); }`;
  let V = null, bd = null, cur = null, G = null, TG = null, tiOn = false;

  D3.pz = def => { V = def; };
  const moodOf = () => PZ.isNight() || !(PZ.cfg.bg || {}).day ? (V && V.mood) || 'night' : (V && V.moodDay) || 'day';
  D3.view({
    get css() { return BASE + '\n' + ((V && V.css) || '').replace(/&/g, 'html.d3'); },
    pre() { D3.moodName = moodOf(); D3.mood(D3.moodName); },
    init() {
      if (!V || V.back !== false) { bd = D3.backdrop({ ...(V && V.back) }); D3.root.add(bd); D3.bd = bd; }
      const ab = PZ.applyBg; PZ.applyBg = () => { ab(); if (!D3.on) return; D3.mood(moodOf()); };
      wrapFx(); if (V && V.init) V.init();
    },
    mood(m) { if (bd) bd.mood(m); if (V && V.onMood) V.onMood(m); },
    fit() { if (bd) bd.fit(); if (V && V.fit) V.fit(D3.L); },
    off() { document.documentElement.classList.remove('d3ti'); tiOn = null; if (PZ.applyBg) PZ.applyBg(); },
    back() { D3.mood(moodOf()); if (G && V && V.back2) V.back2(); },
    busy() { return V && V.busy ? V.busy() : false; },
    frame(dt, t) {
      const el = PZ.stage.querySelector((V && V.game) || '#game'), ti = PZ.stage.querySelector('.pz-title');
      if (el !== cur) { if (G) { V && V.close && V.close(G); D3.root.remove(G); clearMirrors(); G = null; } cur = el; if (el) { G = new T.Group(); D3.root.add(G); D3.G = G; mirrorsOf(() => V && V.build && V.build(G, el)); } D3.wake(1); }
      if (tiOn !== !!ti) { tiOn = !!ti; document.documentElement.classList.toggle('d3ti', tiOn); } if (G) G.visible = !tiOn;   // 첫 화면 뒤에 지난 판이 비치지 않게
      if (el && G && V && V.frame) V.frame(dt, t, el, G);
      if (ti && !TG) { TG = title(); D3.root.add(TG); } if (!ti && TG) { D3.root.remove(TG); TG = null; }
      if (TG) TG.tick(dt, t);
      if (bd) { bd.visible = !(V && V.noBack && el) || !!ti; const u = bd.material.uniforms.uD.value, B = (V && V.back) || {}; if (ti) u.set(.25, .72, .99); else u.set(B.top == null ? .5 : B.top, B.mid == null ? .3 : B.mid, B.bot == null ? .66 : B.bot); }
    }
  });
  // 게임 화면마다 새로 만드는 거울은 화면이 닫힐 때 같이 비움
  let MS = []; const mk = D3.mirror;
  function mirrorsOf(f) { D3.mirror = (s, o) => { const m = mk(s, { parent: G, ...o }); MS.push(m); return m; }; try { f(); } finally { D3.mirror = mk; } }
  function clearMirrors() { MS.forEach(m => { m.clear(); m.dead = true; m.tick = () => {}; }); MS = []; }

  // ---------- 첫 화면 디오라마: 부캉이 + 게임 물건, 살살 도는 무대 ----------
  function title() {
    const g = new T.Group(), sp = new T.Group(), P = new T.Group(); g.add(sp); sp.add(P); const L = D3.L; g.position.set(180, -(L.y0 + (262 - L.y0) * .5 + 12), 0);
    const bk = D3.char((V && V.hero) || 'bukang'); bk.scale.setScalar(150); bk.position.set(-84, -98, 40); bk.rotation.y = .32; bk.play('wave'); P.add(bk); g.bk = bk;
    const disc = new T.Mesh(new T.CylinderGeometry(170, 178, 14, 64), D3.mat('t_disc', { color: '#b8733f', roughness: .9 })); disc.position.y = -106; disc.receiveShadow = true; const rim = new T.Mesh(new T.TorusGeometry(174, 3, 10, 80), D3.glow('#ffd23f', 1.2)); rim.rotation.x = Math.PI / 2; rim.position.y = -99; P.add(disc, rim);
    P.rotation.x = .16; if (V && V.title) V.title(P, g); let n = 0;
    g.tick = (dt, t) => { P.rotation.y = Math.sin(t * .5) * .13; bk.tick(dt); if ((n += dt) > 5) { n = 0; const a = ['wave', 'cheer', 'idle']; bk.play(a[(a.indexOf(bk.now) + 1) % 3]); } P.children.forEach(o => o.tickT && o.tickT(dt, t)); };
    return g;
  }

  // ---------- 효과: 창이 안 떠 있으면 3D, 창 위에는 예전 2D 색종이 ----------
  function wrapFx() {
    const F = PZ.fx, O = { ...F }, on = () => D3.on && !PZ.isOpen();
    F.sparks = (x, y, n, c) => on() ? D3.fx.sparks(x, y, n, c) : O.sparks(x, y, n, c);
    F.confetti = n => { if (on()) D3.fx.confetti(n); O.confetti(on() ? Math.round((n || 90) * .3) : n); };
    F.dust = (x, y, n, c) => on() ? D3.fx.dust(x, y, n) : O.dust(x, y, n, c);
    F.ring = (x, y, c) => on() ? D3.fx.ring(x, y, c) : O.ring(x, y, c);
  }
})();
