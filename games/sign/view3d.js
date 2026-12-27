// [D53-15] 사인 기억왕 3D 화면 (games/sign/view3d.js) — 사인 순서 · 판정 · 버튼은 index.html 그대로
//   감독 부캉이가 진짜 팔을 굽혀 모자 · 코 · 귀 · 가슴 · 팔 · 박수. 버튼 그림도 같은 3D 로 찍은 사진
(function () {
  const D3 = window.D3, T = D3.T, PI = Math.PI, $ = id => document.getElementById(id), X = window.__sign, G = $('game');
  // 손 x,y,z · 팔꿈치 x,y,z (부캉이 키 = 1, 부캉이의 오른손 = 화면 왼쪽)
  const SIG = {
    cap: { R: [-.25, .765, .28, -.45, .47, .17], ring: [-.2, .79, .34], look: [0, .06] },
    nose: { R: [-.075, .55, .365, -.37, .31, .32], ring: [-.02, .565, .42] },
    ear: { R: [-.395, .6, .03, -.44, .38, .04], ring: [-.37, .62, .1], look: [0, .1] },
    chest: { R: [-.01, .245, .275, -.35, .17, .21], ring: [0, .26, .33] },
    arm: { R: [.12, .18, .3, -.27, .14, .24], L: [-.02, .2, .26, .35, .15, .17], ring: [.09, .2, .37] },
    clap: { R: [-.05, .295, .33, -.33, .17, .2], L: [.05, .295, .33, .33, .17, .2], ring: [0, .32, .4], face: 1 }
  };
  let bk, ring, halo, bd, A, W, cur = '', pt = 0; const KH = 2;      // 부캉이 키 2m
  const set = (c, k) => { const s = SIG[k]; c.reach = s ? { R: s.R, L: s.L } : null; c.look = s && s.look || null; c.face('open', s && s.face ? 'smile' : 'flat'); };
  const mk = () => { const c = D3.char('bukang'); c.lockFace = 1; c.flex(); return c; };
  D3.page({ stage: G, s: () => G.clientWidth / 360 });
  D3.view({
    css: `body { isolation:isolate; } #d3cv { position:fixed !important; z-index:-1; } html.d3 #game { background:none; } html.d3 .vign { background:linear-gradient(180deg, #0006 0%, #0000 18%, #0000 60%, #0008 100%); } html.d3 .bg, html.d3 .coach img, html.d3 .glow { visibility:hidden; } html.d3 .pad button .th { opacity:1; }`,
    pre() { D3.moodName = 'night'; },
    init() {
      // 1루 쪽 코치석: 하얀 줄로 그린 네모 안에 감독 부캉이. 뒤로 불 켜진 구장
      A = D3.arena({ mood: 'night', arc: 2, at: [0, 0, 1.5] }); if (!A.live) { bd = D3.backdrop({ mid: .3 }); D3.root.add(bd); } W = A.P; A.show(true); bk = mk(); bk.scale.setScalar(KH); W.add(bk); set(bk, '');
      ring = new T.Mesh(D3.geo('sg_r', () => new T.TorusGeometry(.13, .009, 10, 48)), D3.glow('#ffd23f', 2.4)); halo = D3.halo(.24 * KH, '#ffd23f', .55); W.add(ring, halo);
      // 버튼 사진 (사인마다 한 장, 손이 닿는 곳이 잘 보이게)
      const shot = mk(); shot.b = 1; const ks = Object.keys(SIG); D3.photos(ks.map((k, i) => [`.pad button[data-i="${i}"] .th`, () => { set(shot, k); shot.reach = SIG[k]; shot.scale.setScalar(100); shot.rotation.y = 0; shot.play('idle'); shot.snap(); return shot; }, { w: 300, h: 220, bg: '#16265e', fov: 20, pos: [0, k === 'cap' || k === 'nose' || k === 'ear' ? 68 : 44, 250], at: [0, k === 'cap' || k === 'nose' || k === 'ear' ? 64 : 38, 0], css: 'center/cover' }]));
    },
    fit() { if (bd) bd.fit(); },
    frame(dt, t) {
      const k = X.pose3, r = D3.rect($('coach')); if (k !== cur) { cur = k; pt = 0; set(bk, k); D3.wake(.8); } pt += dt;
      if (k === 'clap') { const q = .05 + Math.abs(Math.cos(t * 9)) * .06; bk.reach = { R: [-q, .295, .33, -.33, .17, .2], L: [q, .295, .33, .33, .17, .2] }; D3.wake(.2); }
      A.aim(dt, { x: 180, y: r.y + r.h * .9 - r.h * .72 * .55, h: KH * .55, k: r.h * .72 / KH, sway: .1 }); bk.tick(dt); bk.position.y = 0;
      const s = SIG[k], a = s ? D3.clamp(pt / .16, 0, 1) : 0; ring.visible = halo.visible = !!s; if (s) { const q = 1.7 - .7 * D3.ease.out(a); for (const o of [ring, halo]) o.position.set(...s.ring).multiplyScalar(KH); ring.scale.setScalar(KH * q * (1 + Math.sin(t * 9) * .04)); halo.material.opacity = .5 * a; }
    }
  });
})();
