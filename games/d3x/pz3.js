// [D53-01] pzkit 게임을 3D 로 (games/d3x/pz3.js) — 무대(PZ.stage) 뒤에 3D 캔버스를 깔고 배경 · 효과 · 첫 화면을 3D 로
//   게임별 view3d.js 는 D3.pz({ ... }) 한 번:
//     css      3D 때 감출 2D 조각 (.d3 로 시작하게 자동으로 붙임: '&' = html.d3)
//     game     게임 화면이 떠 있는지 확인할 선택자 (기본 '#game')
//     prep() 첫 화면에서 쉬는 틈에 미리 만들 것들 [함수, …] (D3.prepBig(() => 구장)) · build(G) 게임 화면이 새로 뜰 때마다. G(묶음)에 물건을 넣음 → 화면이 닫히면 통째로 치움
//     frame(dt, t, el, G)
//     title(G) 첫 화면 디오라마에 놓을 물건 (가운데 0,0 · 폭 약 320 · 높이 230). 없으면 부캉이만
//     back     배경 설정 (D3.backdrop 옵션) · 또는 false
(function () {
  'use strict';
  const D3 = window.D3, T = D3.T, PZ = window.PZ;
  D3.stageEl = PZ.stage;
  D3.host = () => { const w = innerWidth, h = innerHeight, s = PZ.scale; return { el: PZ.scr.parentNode, w, h, s, ox: (w - 360 * s) / 2, oy: (h - 640 * s) / 2 }; };      // 태블릿 · PC 에서도 화면 전체가 구장
  const BASE = `
    html.d3 #pzScr { overflow:visible; border-radius:0; box-shadow:none; } html.d3 #pzStage { background:none; } html.d3 .pz-bg { display:none; }
    html.d3 .pz-title { background:none; } html.d3ti #game, html.d3ti #pzStage > .pz-top { visibility:hidden; }
    html.d3 #pzStage { transition:box-shadow .2s; } html.d3 #pzStage:has(.pz-ov.on) { box-shadow:0 0 0 100vmax #02040fcc; }
    html.d3 .pz-title .key { background-image:none !important; } html.d3 .pz-title .key::after { display:none; }
    html.d3 .pz-title .logo::before { content:""; position:absolute; z-index:-1; inset:-26px 0 -30px; background:radial-gradient(closest-side,#060a24d0,#060a24ae 50%,#060a2400); }
    html.d3 .pz-title :is(.logo p,.best) { text-shadow:0 1px 2px #000b, 0 0 8px #0009; } html.d3 .pz-title .opts button { background:#060a2485; }      /* 흙 · 잔디 위에서도 작은 글씨가 읽히게 */
    html.d3 :is(.bs-sel,.px-sel,.rl-sel,.sp-sel) .sc { background:#060a24c4; border-radius:16px; } html.d3 :is(.bs-sel,.px-sel,.rl-sel,.sp-sel) .lock { opacity:.72; }      /* 단계 고르기: 뒤의 관중석이 글씨를 가리지 않게 */
    html.d3 .pz-top { background:linear-gradient(180deg,#05081ecc,#05081e55 70%,#05081e00); }
    @media (min-aspect-ratio:2/3) { html.d3 .pz-top { background:#0a1034b0; border-radius:0 0 18px 18px; box-shadow:0 6px 24px #0006, inset 0 0 0 1px #ffffff14; } }`;
  let V = null, bd = null, cur = null, G = null, TG = null, tiOn = false;

  D3.pz = def => { V = def; };
  const moodOf = () => PZ.isNight() || !(PZ.cfg.bg || {}).day ? (V && V.mood) || 'night' : (V && V.moodDay) || 'day';
  D3.view({
    get css() { return BASE + '\n' + ((V && V.css) || '').replace(/&/g, 'html.d3'); },
    pre() { D3.moodName = moodOf(); window.D3BOOT.tex = ['bg_' + D3.moodName]; },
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
    prep: () => V && V.prep ? V.prep() : [],
    frame(dt, t) {
      const el = PZ.stage.querySelector((V && V.game) || '#game'), ti = PZ.stage.querySelector('.pz-title');
      if (el !== cur) { if (G) { V && V.close && V.close(G); D3.root.remove(G); clearMirrors(); G = null; } cur = el; if (el) { G = new T.Group(); D3.root.add(G); D3.G = G; mirrorsOf(() => V && V.build && V.build(G, el)); } D3.wake(1); }
      if (tiOn !== !!ti) { tiOn = !!ti; document.documentElement.classList.toggle('d3ti', tiOn); } if (G) G.visible = !tiOn;   // 첫 화면 뒤에 지난 판이 비치지 않게
      if (el && G && V && V.frame) V.frame(dt, t, el, G);
      if (ti && !TG) { TG = title(); D3.root.add(TG); } if (!ti && TG) { TG.off(); D3.root.remove(TG); TG = null; }
      if (TG) TG.tick(dt, t);
      if (bd) { bd.visible = ti ? !(TG && D3.Q > 0) : !(V && V.noBack && el); const u = bd.material.uniforms.uD.value, B = (V && V.back) || {}; if (ti) u.set(.25, .72, .99); else u.set(B.top == null ? .34 : B.top, B.mid == null ? .2 : B.mid, B.bot == null ? .5 : B.bot); }
    }
  });
  // 게임 화면마다 새로 만드는 거울은 화면이 닫힐 때 같이 비움
  let MS = []; const mk = D3.mirror;
  function mirrorsOf(f) { D3.mirror = (s, o) => { const m = mk(s, { parent: G, ...o }); MS.push(m); return m; }; try { f(); } finally { D3.mirror = mk; } }
  function clearMirrors() { MS.forEach(m => { m.clear(); m.dead = true; m.tick = () => {}; }); MS = []; }

  // ---------- 첫 화면: 살아 있는 야구장 한가운데 선 부캉이 + 게임 물건 ----------
  const PX = 1 / 75; let SC = null, scMood = '';      // 게임 물건은 px 단위 → 75px = 1m
  function title() {
    const g = new T.Group(), P = new T.Group(), live = D3.Q > 0, bk = D3.char((V && V.hero) || 'bukang'); bk.scale.setScalar(150); bk.position.set(-84, -98, 40); bk.rotation.y = .32; bk.play('wave'); P.add(bk); g.bk = bk; if (V && V.title) V.title(P, g); g.add(P); let n = 0;
    const act = dt => { bk.tick(dt); if ((n += dt) > 5) { n = 0; const a = ['wave', 'cheer', 'idle']; bk.play(a[(a.indexOf(bk.now) + 1) % 3]); } };
    if (!live) { const L = D3.L; g.position.set(180, -(L.y0 + (262 - L.y0) * .5 - 1), 0); P.rotation.x = .16; g.tick = (dt, t) => { P.rotation.y = Math.sin(t * .5) * .13; act(dt); P.children.forEach(o => o.tickT && o.tickT(dt, t)); }; g.off = () => {}; return g; }
    const md = D3.moodName, was = D3.cam; if (!SC) { SC = new T.Group(); D3.root.add(SC); SC.cam = D3.hcam(.1, 600); } else D3.cam = SC.cam; if (scMood !== md) { if (SC.st) SC.remove(SC.st); SC.add(SC.st = D3.stadium({ mood: md, arc: 2.0, shafts: true })); scMood = md; } SC.visible = true; SC.cam.fxPlane(6); const cam = SC.cam;
    P.scale.setScalar(PX); P.position.set(0, 98 * PX, -1.5);
    g.tick = (dt, t) => {
      const L = D3.L, s = L.s, wide = L.w / L.h > .8, D = 7.4, zm = wide ? 1.12 : 1, f = 75 * s * D * zm, px = (180 - L.x0) * s, py = (L.y0 + (262 - L.y0) * .5 - 1 - L.y0) * s, a = D3.calm ? 0 : Math.sin(t * .23) * .16, ey = 1.45 + (D3.calm ? 0 : Math.sin(t * .31) * .12), R0 = D - 1.5 + 1.5;
      cam.look3(Math.sin(a) * R0 + D3.ex * .002, ey, -1.5 + Math.cos(a) * R0, f, px, py, a, 0, -(ey - 1.28) / D); D3.sceneLight([-6, 12, 9], [0, 1, -1.5], 5.5, .02); if (D3.post) D3.post.dof = { z: D, r: 3.2, max: .55 };
      SC.st.tick(dt); act(dt); if (bk.now === 'cheer') SC.st.cheer(.8); P.children.forEach(o => o.tickT && o.tickT(dt, t));
    };
    g.off = () => { SC.visible = false; D3.cam = was === SC.cam ? D3.pcam : was; D3.fx.to(D3.root); D3.stageLight(); if (D3.post) D3.post.dof = null; };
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
