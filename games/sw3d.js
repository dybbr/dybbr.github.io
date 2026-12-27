// [D57-01] 2D ↔ 3D 전환 (games/sw3d.js) — 모든 게임 첫 화면 · 멈춤 창에 같은 스위치. 누르면 새로 고침 없이 그 자리에서 바뀜
//   2D = 예전 화면(가볍고 빠름) · 3D = 새 화면. 조작 · 판정 · 점수 · 순위는 어느 쪽이든 같음
//   쓰는 법: boot.js 바로 앞에 <script src="../sw3d.js?v=2" data-at="after:#bStart; after:#bResume"></script>
//     data-at = 스위치를 놓을 자리: before: 앞 · after: 뒤 · afterrow: 그 단추가 든 줄의 뒤 · in: 안 · sm: 안에 작게. pzkit 게임은 안 적어도 됨
//   저장: dy3d.g = {"게임": "2"|"3"} 게임마다 고른 것 · dy3d.all = "2"|"3" 게임 모음에서 한꺼번에 고른 것 · 둘 다 없으면 DEF
(function () {
  'use strict';
  const DEF = '2';                                       // 아무것도 안 골랐을 때 처음 화면
  const me = document.currentScript, QS = new URLSearchParams(location.search), PATH = location.pathname;
  const ID = /basetalk-runner\//.test(PATH) ? 'runner' : (/games\/([^/]+)\//.exec(PATH) || [])[1] || '';
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const per = () => { try { return JSON.parse(get('dy3d.g')) || {}; } catch (e) { return {}; } };
  const S = window.SW3D = { id: ID, DEF, state: '' };    // state: '' · 'load' 받는 중 · 'no' 이 기기는 못 켬
  let cur = QS.get('3d') === '1' ? '3' : QS.get('3d') === '0' ? '2' : null;
  S.saved = () => per()[ID] || get('dy3d.all') || (get('dy3d') === 'off' ? '2' : DEF);
  S.mode = () => cur || S.saved();
  S.all = () => get('dy3d.all') || (get('dy3d') === 'off' ? '2' : DEF);
  S.setAll = m => { set('dy3d.all', m); for (const k of ['dy3d.g', 'dy3d', 'dy3d.slow', 'dy3d.q']) set(k, null); };
  S.save = m => { const g = per(); g[ID] = m; set('dy3d.g', JSON.stringify(g)); cur = m; paint(); };
  S.go = m => {                                          // 스위치를 누름
    const B = window.D3BOOT; if (m === S.mode() && !(m === '3' && S.state === '')) return; if (m === '3' && B && !B.can()) { S.set('no'); return; }
    S.save(m); if (B) m === '3' ? B.show() : B.hide(); paint();
  };
  S.set = st => { S.state = st; paint(); };
  // 3D 가 이 기기에서 너무 버거워 저절로 2D 로 물러났을 때 한 번 알려 줌
  addEventListener('d3slow', () => { const d = document.createElement('div'); d.className = 'sw3d-say'; d.setAttribute('role', 'status'); d.textContent = '3D 가 버벅여서 2D 로 바꿨어요'; document.body.append(d); setTimeout(() => d.remove(), 2600); });

  // ---------- 모양 ----------
  const CSS = `.sw3d{all:unset;box-sizing:border-box;display:flex;align-items:stretch;gap:3px;width:max-content;max-width:100%;margin:8px auto;padding:3px;border-radius:99px;background:#050a24cc;box-shadow:inset 0 0 0 1.5px #ffffff38,0 3px 10px #0005;position:relative;z-index:3;flex:none;font-family:system-ui,-apple-system,'Apple SD Gothic Neo','Noto Sans KR',sans-serif;letter-spacing:0;pointer-events:auto;visibility:visible}
    .sw3d button{all:unset;box-sizing:border-box;font-family:inherit;display:flex;align-items:center;justify-content:center;gap:5px;min-width:104px;min-height:38px;padding:0 13px;border-radius:99px;color:#c6d0f2;font-size:14px;line-height:1.1;font-weight:700;white-space:nowrap;cursor:pointer;text-align:center;-webkit-tap-highlight-color:transparent}
    .sw3d button b,.sw3d button span{all:unset;color:inherit} .sw3d button b{font-size:16px;font-weight:800;letter-spacing:.02em}
    .sw3d button.on{background:#ffd23f;color:#1a1400;box-shadow:0 2px 8px #0006}
    .sw3d button.on[data-m="3"]{background:linear-gradient(90deg,#36e6ff,#7aa8ff);color:#04122e}
    .sw3d button:focus-visible{outline:3px solid #fff;outline-offset:1px}
    .sw3d button.no{opacity:.5} .sw3d .ld{animation:sw3d 1s linear infinite;display:inline-block} @keyframes sw3d{to{transform:rotate(1turn)}}
    .sw3d-say{position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:9999;padding:12px 18px;border-radius:14px;background:#050a24ee;color:#fff;font-size:16px;font-weight:700;white-space:nowrap;font-family:system-ui,-apple-system,'Apple SD Gothic Neo','Noto Sans KR',sans-serif;box-shadow:0 6px 20px #0008;pointer-events:none}
    .sw3d.sm{margin:0 0 0 auto;align-self:center} .sw3d.sm button{min-width:52px;min-height:36px;padding:0 10px} .sw3d.sm span{display:none}
    @media (max-height:480px){.sw3d{margin:3px auto;padding:2px} .sw3d button{min-width:56px;min-height:32px;padding:0 10px} .sw3d button span{display:none}}   /* 가로로 눕힌 폰: 작게 */
    .pz-ov:not(.on) .sw3d{visibility:hidden;pointer-events:none}      /* 닫힌 창(투명하게만 숨김) 속 스위치가 안 보이는 채로 눌리지 않게 */
    @media (prefers-reduced-motion:reduce){.sw3d .ld{animation:none}}`;
  const label = (m, st) => m === '2' ? '<b>2D</b><span>빠르게</span>' : st === 'load' ? '<b><i class="ld">◌</i> 3D</b><span>여는 중</span>' : st === 'no' ? '<b>3D</b><span>안 되는 기기</span>' : '<b>3D</b><span>실감 나게</span>';
  const make = sm => { const d = document.createElement('div'); d.className = 'sw3d' + (sm ? ' sm' : ''); d.setAttribute('role', 'group'); d.setAttribute('aria-label', '화면 고르기'); d.innerHTML = '<button type="button" data-m="2"></button><button type="button" data-m="3"></button>';
    for (const k of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup']) d.addEventListener(k, e => e.stopPropagation(), { passive: true });      // 화면을 누르면 시작하는 게임이 많음 → 스위치 누르기는 새어 나가지 않게
    d.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); const b = e.target.closest('button'); if (b) S.go(b.dataset.m); }); return d; };
  function paint() { const m = S.mode(); document.querySelectorAll('.sw3d button').forEach(b => { const on = b.dataset.m === m, t = label(b.dataset.m, S.state), k = t + on; if (b.k === k) return; b.k = k; b.innerHTML = t; b.classList.toggle('on', on); b.classList.toggle('no', b.dataset.m === '3' && S.state === 'no'); b.setAttribute('aria-pressed', on); }); }
  // ---------- 자리 ----------
  const AT = ((me && me.dataset.at) || 'before:.pz-title .opts; afterrow:.pz-ov.on [data-a="resume"], .pz-ov.on [data-pause]').split(';').map(s => { const i = s.indexOf(':'); return [s.slice(0, i).trim(), s.slice(i + 1).trim()]; });
  function mount() {
    let n = 0; for (const [w, q] of AT) for (const a of document.querySelectorAll(q)) { const e = w === 'afterrow' ? a.closest('.row, .gorow') || a : a, p = e.parentNode; if (!p) continue; if (w === 'in' || w === 'sm') { if (e.querySelector(':scope > .sw3d')) continue; e.append(make(w === 'sm')); } else { if (p.querySelector(':scope > .sw3d')) continue; p.insertBefore(make(), w === 'before' ? e : e.nextSibling); } n++; }
    if (n) paint();
  }
  S.mount = mount; const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  if (!ID) return;                                       // 게임 모음(games/index.html)은 모양과 저장만 씀
  let last = 0, tm = 0; const run = () => { last = performance.now(); tm = 0; mount(); };
  new MutationObserver(() => { if (tm) return; const w = 150 - (performance.now() - last); if (w <= 0) run(); else tm = setTimeout(run, w); }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
  run();
})();
