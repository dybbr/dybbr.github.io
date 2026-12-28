// [D53-01] 게임 3D 화면 켜기 (games/d3x/boot.js)
//   게임은 예전 그대로(2D) 먼저 뜨고, 3D 묶음(three.js + d3 + 게임별 view3d.js)을 뒤에서 받아 준비되면 갈아 끼움
//   판정 · 점수 · 저장 · 순위는 게임 쪽 코드 그대로. 3D 는 「보이는 것」만 맡음 → 3D 를 끄면 언제든 예전 화면
//   쓰는 법: <script src="../d3x/boot.js?v=1" data-view="view3d.js?v=1"></script>  (게임 스크립트 뒤)
//   게임 준비가 늦게 끝나면 boot.js 앞에서 window.D3WAIT = Promise 를 만들어 두기 (그때까지 기다렸다 켬)
//   주소: ?3d=0 끄기 · ?3d=1 켜기 · ?3dq=0|1|2 화질 고정(자동 조절 안 함)
(function () {
  'use strict';
  const V = '4', AV = '3', me = document.currentScript, DIR = me.src.replace(/boot\.js.*$/, ''), QS = new URLSearchParams(location.search);
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const B = window.D3BOOT = { DIR, V, AV, on: false, ready: null, more: (me.dataset.chars || '').split(' ').filter(Boolean) };   // data-chars="dog kid_lo": 화면이 바뀌기 전에 미리 받을 친구 모델
  // 2D · 3D 고르기와 저장은 ../sw3d.js (window.SW3D). 없으면(예전 시안 · 확인용 화면) 주소의 ?3d= 만 봄
  const W = window.SW3D; B.pref = () => (W ? W.mode() === '3' : QS.get('3d') !== '0') ? 'on' : 'off';
  let g2 = null; B.can = () => { if (g2 == null) try { const c = document.createElement('canvas'), g = c.getContext('webgl2', { failIfMajorPerformanceCaveat: QS.get('3d') !== '1' && !QS.get('3dq') }); g2 = !!g; const i = g && g.getExtension('WEBGL_debug_renderer_info'); B.gpu = g ? String(g.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : g.RENDERER)) : ''; const l = g && g.getExtension('WEBGL_lose_context'); l && l.loseContext(); } catch (e) { g2 = false; } return g2; };
  if (window.D3NO) return;                               // D3NO = 이 화면은 3D 를 안 씀 (예전 시안 등)
  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.async = false; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.append(s); });
  const list = [DIR + '../vendor/three/three.min.js?v=r187', DIR + 'pace.js?v=' + V, DIR + 'd3.js?v=' + V, DIR + 'post.js?v=' + V, DIR + 'world.js?v=' + V, DIR + 'chars.js?v=' + V, DIR + 'props.js?v=' + V];
  if (window.PZ) list.push(DIR + 'pz3.js?v=' + V);
  (me.dataset.view || '').split(/\s+/).filter(Boolean).forEach(v => list.push(v));
  const say = st => W && W.set(st);
  const begin = () => B.ready || (B.ready = (say('load'), Promise.all([...list.map(load), window.D3WAIT])).then(() => window.D3.start()).then(() => { say(''); if (B.pref() !== 'on') window.D3.sleep(); }).catch(e => { B.on = false; say('no'); console.warn('[3D] 못 켬 → 2D 로 계속', (e && (e.stack || e.message)) || e); window.D3 && D3.stop && D3.stop(); }));
  B.show = () => { B.on = true; if (window.D3 && D3.dead) { location.reload(); return; } if (window.D3 && D3.R) D3.resume(); else begin(); };      // 2D → 3D: 처음이면 받아서, 아니면 바로
  B.hide = () => { B.on = false; if (window.D3 && D3.on) D3.sleep(); };                                                                          // 3D → 2D: 그리기를 완전히 멈춤 (예전 화면 그대로의 속도)
  B.tooSlow = () => { if (W) W.save('2'); B.hide(); window.dispatchEvent(new Event('d3slow')); };
  if (B.pref() !== 'on' || !B.can()) return; B.show();
})();
