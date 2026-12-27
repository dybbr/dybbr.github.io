// [D58-02] 릴레이 송구 3D 화면 (games/relay/view3d.js) — 판정 · 점수 · 차례는 game.js 그대로, 3D 는 보이는 것만
//   홈플레이트 둘레에 다섯 명이 둥글게 서고, 카메라는 내 캐릭터 등 뒤. 길이 단위 1 = 캐릭터 키 (구장 안에서는 U 미터)
//   2D 화면의 캐릭터 · 구장 그림도 이 파일의 캐릭터 · 구장을 dev/shoot.html 로 찍은 것이라 두 화면의 자리가 같음
(function () {
  'use strict';
  const D3 = window.D3, T = D3.T, PI = Math.PI, U = 1.45, Z0 = 1.2;      // Z0: 내가 서는 자리(홈플레이트 바로 뒤, m)
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), es = k => k * k * (3 - 2 * k), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

  // ---------- 동작 ----------
  //   팔은 손 자리로 정함: [손 x, y, z, 팔꿈치 x, y, z] (몸 기준, 키 = 1, +x 캐릭터의 왼쪽, +z 앞). 다리 · 몸은 d3x 의 자세를 씀
  const ARM = { std: {
    ready: { L: [.27, .36, .30, .32, .30, .10], R: [-.20, .34, .30, -.31, .29, .09] },
    reach: { L: [.40, .66, .22, .36, .47, .08], R: [-.34, .30, .18, -.33, .30, .02] },
    hold: { L: [.24, .40, .32, .33, .32, .12], R: [-.47, .60, -.02, -.36, .44, -.06] },
    cock: { L: [.18, .46, .36, .28, .38, .16], R: [-.45, .64, -.22, -.38, .46, -.12] },
    rel: { L: [.34, .30, .06, .34, .30, -.02], R: [-.30, .62, .38, -.30, .52, .16] },
    foll: { L: [.36, .28, -.02, .34, .30, -.04], R: [.02, .28, .36, -.20, .34, .22] } } };
  ARM.bukang = JSON.parse(JSON.stringify(ARM.std)); for (const k in ARM.bukang) for (const h of ['L', 'R']) { const a = ARM.bukang[k][h]; a[0] *= 1.06; a[1] -= .07; a[4] -= .08; }
  const REL = .55;                                                       // 던지기 동작에서 공이 손을 떠나는 순간
  const mitt = () => { if (D3.hasGlove && D3.hasGlove()) return D3.glove(.34); const m = D3.item('mitt'); m.scale.setScalar(.18); return m; };
  function actor(kind, lo) {
    const c = D3.char(kind, {}, { lo }), A = ARM[kind === 'bukang' ? 'bukang' : 'std'], gl = c.gl = mitt(), bl = c.bl = new T.Group();
    c.gs = c.hold(gl, 'L'); bl.position.set(0, -.05, .03); c.bs = c.hold(bl, 'R');
    for (const k of ['white', 'gold', 'hot']) { const m = D3.ball(k === 'hot' ? 'orange' : k, .075); m.visible = false; bl.add(m); bl[k] = m; }
    c.ball = k => { for (const n of ['white', 'gold', 'hot']) bl[n].visible = n === k; };
    c.act = (n, p = 0, o) => {
      let r = null;
      if (n === 'throw') { c.play('pitch', { p }); r = {}; for (const h of ['L', 'R']) r[h] = p < .35 ? mix(A.hold[h], A.cock[h], es(p / .35)) : p < REL ? mix(A.cock[h], A.rel[h], es((p - .35) / .2)) : mix(A.rel[h], A.foll[h], es(cl((p - REL) / .3))); }
      else if (n === 'ready') { c.play('ready'); r = A.ready; }
      else if (n === 'reach') { c.play('catch'); r = A.reach; }
      else if (n === 'hold') { c.play('idle'); r = A.hold; }
      else c.play(n, o);
      if (r) { c.flex(); c.reach = r; } else c.fx = null;
      return c;
    };
    return c;
  }
  const CAM = { E: 2, D: 3.5, F: 805, H: 190 };                          // 눈높이 · 나까지 거리(키) · 초점거리 · 지평선(무대 px) — game.js 의 CAM 과 같은 값
  const SEAT = [[0, 3.5], [-.89, 5.425], [-.55, 8.05], [.55, 8.05], [.89, 5.425]], YAW = [PI, .5, .2, -.2, -.5];
  const camZ = Z0 + CAM.D * U, at = (x, d, y = 0) => new T.Vector3(x * U, y * U, camZ - d * U);

  // ---------- 구장 ----------
  function stadium() {
    const st = D3.stadium({ mood: 'night', arc: 2.2, shafts: true });
    st.board.scale.setScalar(.34); st.board.position.set(0, 6.4, -41.2); st.board.rotation.x = 0;      // 전광판을 가운데 담장 위로 (팀 연속 숫자)
    return st;
  }
  const light = () => { D3.sceneLight([-7, 13, camZ + 4], [0, .6, camZ - 6 * U], 9, .02); if (D3.post) D3.post.dof = { z: 7.6, r: 15, max: .5 }; };
  D3.RLK = { actor, stadium, light, at, CAM, SEAT, YAW, U, camZ, REL, ARM };
  if (!window.RL) return;
})();
