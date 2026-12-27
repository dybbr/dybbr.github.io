// [D53-01] 게임 3D 화면 켜기 (games/d3x/boot.js)
//   게임은 예전 그대로(2D) 먼저 뜨고, 3D 묶음(three.js + d3 + 게임별 view3d.js)을 뒤에서 받아 준비되면 갈아 끼움
//   판정 · 점수 · 저장 · 순위는 게임 쪽 코드 그대로. 3D 는 「보이는 것」만 맡음 → 3D 를 끄면 언제든 예전 화면
//   쓰는 법: <script src="../d3x/boot.js?v=1" data-view="view3d.js?v=1"></script>  (게임 스크립트 뒤)
//   게임 준비가 늦게 끝나면 boot.js 앞에서 window.D3WAIT = Promise 를 만들어 두기 (그때까지 기다렸다 켬)
//   주소: ?3d=0 끄기 · ?3d=1 켜기 · ?3dq=0|1|2 화질 고정(자동 조절 안 함)
(function () {
  'use strict';
  const V = '1', me = document.currentScript, DIR = me.src.replace(/boot\.js.*$/, ''), QS = new URLSearchParams(location.search);
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const B = window.D3BOOT = { DIR, V, on: false, ready: null, more: (me.dataset.chars || '').split(' ').filter(Boolean) };   // data-chars="dog kid_lo": 화면이 바뀌기 전에 미리 받을 친구 모델
  // 저장: dy3d = 'off' (직접 끔) · dy3d.slow = 날짜(느린 폰이라 자동으로 끔, 30일 뒤 다시 시도)
  B.pref = () => QS.get('3d') === '0' ? 'off' : QS.get('3d') === '1' ? 'on' : get('dy3d') === 'off' ? 'off' : Date.now() - (+get('dy3d.slow') || 0) < 30 * 864e5 ? 'slow' : 'on';
  B.setPref = on => { set('dy3d', on ? null : 'off'); if (on) { set('dy3d.slow', null); set('dy3d.q', null); } };
  B.markSlow = () => set('dy3d.slow', String(Date.now()));
  function gl2() { try { const c = document.createElement('canvas'), g = c.getContext('webgl2', { failIfMajorPerformanceCaveat: QS.get('3d') !== '1' && !QS.get('3dq') }); if (!g) return false; const l = g.getExtension('WEBGL_lose_context'); l && l.loseContext(); return true; } catch (e) { return false; } }
  // 첫 화면(pzkit) 아래 단추 줄에 「🧊 3D 켜짐 / 꺼짐」. 누르면 바꾸고 새로 고침
  function btn() { const o = document.querySelector('.pz-title .opts'); if (!o || o.querySelector('.o3d')) return; const on = B.pref() === 'on', b = document.createElement('button'); b.className = 'o3d'; b.type = 'button'; b.textContent = on ? '🧊 3D 켜짐' : '🧊 3D 꺼짐'; b.onclick = e => { e.stopPropagation(); B.setPref(!on); location.reload(); }; o.style.flexWrap = 'wrap'; o.append(b); }
  if (window.PZ && PZ.title && !window.D3NO) { const t = PZ.title; PZ.title = function () { const r = t.apply(this, arguments); btn(); return r; }; btn(); }
  if (window.D3NO || B.pref() !== 'on' || !gl2()) return;      // D3NO = 이 화면은 3D 를 안 씀 (예전 시안 등)
  B.on = true;
  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.async = false; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.append(s); });
  const list = [DIR + '../vendor/three/three.min.js?v=r187', DIR + 'd3.js?v=' + V, DIR + 'post.js?v=' + V, DIR + 'world.js?v=' + V, DIR + 'chars.js?v=' + V, DIR + 'props.js?v=' + V];
  if (window.PZ) list.push(DIR + 'pz3.js?v=' + V);
  (me.dataset.view || '').split(/\s+/).filter(Boolean).forEach(v => list.push(v));
  B.ready = Promise.all([...list.map(load), window.D3WAIT]).then(() => window.D3.start()).catch(e => { B.on = false; console.warn('[3D] 못 켬 → 2D 로 계속', (e && (e.stack || e.message)) || e); window.D3 && D3.stop && D3.stop(); });
})();
