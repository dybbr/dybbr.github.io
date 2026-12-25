// [D53-15] 사인 기억왕 3D 화면 (games/sign/view3d.js) — 사인 순서 · 판정 · 버튼은 index.html 그대로
//   감독 부캉이가 진짜 팔을 굽혀 모자 · 코 · 귀 · 가슴 · 팔 · 박수. 버튼 그림도 같은 3D 로 찍은 사진
(function () {
  const D3 = window.D3, T = D3.T, PI = Math.PI, $ = id => document.getElementById(id), X = window.__sign, G = $('game');
  // 손 x,y,z · 팔꿈치 x,y,z (부캉이 키 = 1, 부캉이의 오른손 = 화면 왼쪽)
  const SIG = {
    cap: { R: [-.245, .775, .27, -.56, .5, .16], ring: [-.2, .8, .33], look: [0, .06] },
    nose: { R: [-.075, .575, .345, -.42, .36, .34], ring: [-.02, .6, .4] },
    ear: { R: [-.385, .625, .05, -.52, .4, .02], ring: [-.37, .66, .12], look: [0, .1] },
    chest: { R: [-.01, .345, .25, -.42, .24, .2], ring: [0, .35, .32] },
    arm: { R: [.1, .235, .285, -.34, .2, .2], L: [-.03, .285, .235, .42, .22, .16], ring: [.08, .25, .36] },
    clap: { R: [-.05, .43, .3, -.38, .2, .2], L: [.05, .43, .3, .38, .2, .2], ring: [0, .46, .36], face: 1 }
  };
  let bk, ring, halo, bd, W, cur = '', pt = 0;
  const set = (c, k) => { const s = SIG[k]; c.reach = s ? { R: s.R, L: s.L } : null; c.look = s && s.look || null; c.face('open', s && s.face ? 'smile' : 'flat'); };
  const mk = () => { const c = D3.char('bukang'); c.lockFace = 1; c.flex(); return c; };
  D3.page({ stage: G, el: G, s: () => G.clientWidth / 360 });
  D3.view({
    css: `html.d3 .bg, html.d3 .coach img, html.d3 .glow { visibility:hidden; } html.d3 .pad button .th { opacity:1; }`,
    pre() { D3.moodName = 'night'; },
    init() {
      bd = D3.backdrop({ top: .34, mid: .2, bot: .3, blur: 1.8, cam: { p: [0, 4.2, 16], l: [0, 9.4, -40], fov: 56 } }); D3.root.add(bd);
      W = new T.Group(); D3.root.add(W); bk = mk(); W.add(bk); set(bk, ''); 
      const d = new T.Mesh(D3.geo('sg_d', () => new T.CylinderGeometry(.62, .66, .05, 56)), new T.MeshStandardMaterial({ map: D3.dirtTex('night', [2, 2]), roughness: 1 })); d.position.y = -.03; d.receiveShadow = true; const e = new T.Mesh(D3.geo('sg_e', () => new T.TorusGeometry(.64, .014, 10, 80)), D3.glow('#ffd23f', 1.2)); e.rotation.x = PI / 2; W.add(d, e);
      ring = new T.Mesh(D3.geo('sg_r', () => new T.TorusGeometry(.13, .009, 10, 48)), D3.glow('#ffd23f', 2.4)); halo = D3.halo(.24, '#ffd23f', .55); W.add(ring, halo);
      // 버튼 사진 (사인마다 한 장, 손이 닿는 곳이 잘 보이게)
      const shot = mk(); shot.b = 1; const ks = Object.keys(SIG); D3.photos(ks.map((k, i) => [`.pad button[data-i="${i}"] .th`, () => { set(shot, k); shot.reach = SIG[k]; shot.scale.setScalar(100); shot.rotation.y = 0; shot.play('idle'); shot.snap(); return shot; }, { w: 300, h: 220, bg: '#16265e', fov: 20, pos: [0, k === 'cap' || k === 'nose' || k === 'ear' ? 66 : 48, 250], at: [0, k === 'cap' || k === 'nose' || k === 'ear' ? 62 : 44, 0], css: 'center/cover' }]));
    },
    fit() { if (bd) bd.fit(); },
    frame(dt, t) {
      const k = X.pose3, r = D3.rect($('coach')); if (k !== cur) { cur = k; pt = 0; set(bk, k); D3.wake(.8); } pt += dt;
      if (k === 'clap') { const q = .05 + Math.abs(Math.cos(t * 9)) * .06; bk.reach = { R: [-q, .43, .3, -.38, .2, .2], L: [q, .43, .3, .38, .2, .2] }; D3.wake(.2); }
      W.position.set(180, -(r.y + r.h * .9), 0); W.scale.setScalar(r.h * .72); bk.tick(dt); bk.position.y = 0;
      const s = SIG[k], a = s ? D3.clamp(pt / .16, 0, 1) : 0; ring.visible = halo.visible = !!s; if (s) { const q = 1.7 - .7 * D3.ease.out(a); for (const o of [ring, halo]) o.position.set(...s.ring); ring.scale.setScalar(q * (1 + Math.sin(t * 9) * .04)); halo.material.opacity = .5 * a; }
    }
  });
})();
