// [D57-02] 3D 속도 지킴이 (games/d3x/pace.js) — 전역 D3PACE. games/d3x(28가지) · games/d3(홈런 한 방)가 같이 씀
//   1) 그래픽 칩 이름으로 모양 화질(0~2)을 고르고, 켤 때 몇 장을 실제로 그려 시간을 잰 뒤 이 기기에 맞는 크기에서 시작
//   2) 화면 주사율(60 · 90 · 120번)에 딱 맞춘 간격으로 그림. 120번 화면에서 여유가 있으면 120장, 아니면 고르게 60장
//   3) 밀리면 0.5초 안에 「그리는 크기」부터 한 칸 줄이고, 여유가 생기면 되돌림. 크기를 줄여도 그대로면(다른 일이 느린 것) 흐리게 하지 않음
//   4) 가장 작은 크기에서도 초당 20장이 안 되면 그때만 2D 로. 한 번 느렸다고 계속 흐린 화면으로 두지 않음(기록은 7일)
//   시험: ?3dq=0|1|2 모양 화질 고정(자동 조절 끔) · ?3dlv=0~6 크기 칸 고정 · ?3dfps 왼쪽 아래에 초당 장 수 · 칸 · 그래픽 칩 이름 표시
(function () {
  'use strict';
  const QS = new URLSearchParams(location.search), FIXQ = QS.get('3dq'), FIXL = QS.get('3dlv'), FIX = FIXQ != null || FIXL != null, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  // 크기 칸: px 장면을 그리는 화소 수 · s 가장자리 다듬기(표본 수) · fx 3 전부 / 2 반사 짧게 / 1 구석 그늘만 / 0 빛 번짐만
  const LAD = [{ px: 2.3e6, s: 4, fx: 3 }, { px: 1.85e6, s: 4, fx: 3 }, { px: 1.5e6, s: 4, fx: 3 }, { px: 1.2e6, s: 4, fx: 3 }, { px: .95e6, s: 2, fx: 2 }, { px: .75e6, s: 2, fx: 1 }, { px: .56e6, s: 2, fx: 0 }], END = LAD.length - 1, FAST = 3;   // FAST = 초당 120장을 노려볼 수 있는 가장 작은 칸

  // ---------- 그래픽 칩 → [모양 화질, 시작 칸] ----------
  function chip(s) {
    let m; if (/swiftshader|llvmpipe|basic render|software/i.test(s)) return [0, 6];
    if ((m = /adreno\D*(\d{3})/i.exec(s))) { const n = +m[1]; return n >= 740 ? [2, 1] : n >= 725 ? [2, 2] : n >= 720 ? [1, 3] : n >= 700 ? [1, 4] : n >= 650 ? [2, 3] : n >= 640 ? [1, 3] : n >= 612 ? [1, 5] : n >= 530 && n < 600 ? [1, 5] : [0, 5]; }
    if (/immortalis/i.test(s)) return [2, 1]; if ((m = /mali-g(\d+)/i.exec(s))) { const n = +m[1]; return n === 710 || n === 715 || n === 720 || n === 725 ? [2, 2] : n === 77 || n === 78 ? [2, 3] : n === 76 ? [1, 3] : n === 71 || n === 72 || n === 68 || n > 600 ? [1, 4] : n === 57 ? [1, 5] : [0, 5]; } if (/mali-[t4]/i.test(s)) return [0, 6];
    if ((m = /xclipse\D*(\d+)/i.exec(s))) return +m[1] >= 900 ? [2, 2] : [1, 3]; if (/apple/i.test(s)) return [2, 2]; if (/powervr/i.test(s)) return /b[xg]m|bxt|b-series/i.test(s) ? [1, 5] : [0, 5];
    if (/nvidia|geforce|rtx|quadro|radeon rx|radeon pro/i.test(s)) return [2, 0]; if (/radeon|amd|iris|arc/i.test(s)) return [2, 2]; if (/intel/i.test(s)) return [1, 4];
    const mem = navigator.deviceMemory || 4, co = navigator.hardwareConcurrency || 4; return mem >= 6 && co >= 8 ? [2, 3] : mem <= 2 ? [0, 5] : [1, 4];
  }
  const KEY = 'dy3d.q3', DAY = 864e5; let keep = null; try { keep = JSON.parse(localStorage.getItem(KEY)); if (keep && Date.now() - keep.t > 7 * DAY) keep = null; localStorage.removeItem('dy3d.q'); } catch (e) {}
  const [cq, cl] = chip((window.D3BOOT && window.D3BOOT.gpu) || ''), q = FIXQ != null ? clamp(+FIXQ | 0, 0, 2) : Math.min(cq, keep ? keep.q : 2);
  const P = window.D3PACE = { q, lv: FIXL != null ? clamp(+FIXL | 0, 0, END) : FIXQ != null ? [4, 3, 1][q] : keep ? Math.max(cl, 4) : cl, top: cl > 0 && !FIX ? Math.max(0, cl - 1) : 0, L: LAD, V: 1 / 60, n: 1, fast: false, idle: 1 / 30, px: 0, log: [], apply() {}, slow() {}, get l() { return LAD[P.lv]; } };

  // ---------- 그릴 차례 ----------
  let last = 0, lastV = 0, win = [], skip = 40, good = 0, need = 4, m0 = 0, stuck = 0, hold = 0, holdK = 15, low = 0, mid = 0, huge = 0, lN = 0, lW = 0, runs = false, upAt = 0, ban = 0, banK = 1, gl = null, fence = null, hN = 0, hO = 0, head = 0, cw = [], shown = 0; const dv = [];
  const est = i => P.cal ? (P.cal.base + P.cal.k * Math.min(LAD[i].px, P.full || 9e9)) * (P.cal.f || 1) : 99, pick = ms => { for (let i = P.top; i <= END; i++) if (est(i) <= ms) return i; return END + 1; };   // 처음 잰 값으로 어림한 한 장 시간(ms) · 그 안에 드는 가장 큰 칸
  P.reset = () => { last = lastV = performance.now(); win.length = 0; dv.length = 0; skip = 24; };
  const beatOf = now => { const v = now - lastV; lastV = now; if (v > 2 && v < 60) { dv.push(v); if (dv.length >= 40) { dv.sort((a, b) => a - b); const x = Math.max(1 / 240, dv[10] / 1000); if (x < P.V * .95 || x > P.V * 1.4 && x < .018 && dv[30] < dv[10] * 1.1) P.V = x; dv.length = 0; } } };   // 화면 주사율(1/60 · 1/90 · 1/120초). 태블릿은 가만히 두면 120 → 60번으로 스스로 낮추기도 함
  const probe = now => { if (runs) return; beatOf(now); requestAnimationFrame(probe); }; requestAnimationFrame(probe);      // 3D 묶음을 받는 동안 주사율을 미리 재 둠
  P.tick = (now, busy) => {                              // 지금 그릴 차례면 지난 시간(초), 아니면 0
    runs = true; beatOf(now);
    if (fence) { hN++; if (gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED) hO++; gl.deleteSync(fence); fence = null; if (hN >= 60) { head = hO / hN; hN = hO = 0; } }
    P.n = P.fast ? 1 : Math.max(1, Math.floor(1 / P.V / 58)); const beat = P.n * P.V, dt = (now - last) / 1000; if (dt < (busy ? beat : Math.max(P.idle, beat)) - P.V * .5) return 0;
    last = now; if (busy) gauge(dt, now); else win.length = 0; return Math.min(dt, .05);
  };
  // 한 장을 다 부탁한 뒤: ms = 이번 박자에 스크립트가 쓴 시간. 120번 화면에서는 반 박자 안에 다 그렸는지 신호도 달아 둠 → 여유를 알 수 있음
  P.mark = (g, ms) => { shown++; if (FIX) return; if (cw.push(ms) > 60) cw.shift(); if (P.V > .0095 || P.fast) return; gl = g; if (g.fenceSync && !fence) fence = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); };
  P.go = lv => { lv = clamp(lv, P.top, END); if (lv === P.lv) return false; P.lv = lv; P.log.push(lv); skip = 10; win.length = 0; head = hN = hO = lN = lW = 0; P.apply(); return true; };
  function gauge(dt, now) {
    if (FIX) return; if (dt > .5) { if (++huge >= 5) P.slow(); return; } huge = 0; if (skip > 0) { skip--; return; } if (hold > 0) { hold -= dt; return; } win.push(dt); if (win.length < 30) return;
    const s = win.slice().sort((a, b) => a - b), med = s[15], sum = s.reduce((a, b) => a + b, 0), over = x => s.filter(v => v > x).length / 30; win.length = 0;
    if (P.V > .0095) P.fast = false;
    else if (P.fast) {                                   // 120장으로 그리는 중: 자꾸 놓치면 한 칸 줄여 보고, 그래도 안 되면 60장으로 (다음 시도는 점점 늦게)
      if (over(P.V * 1.6) > .12 && (P.lv >= FAST || !P.go(P.lv + 1))) { P.fast = false; ban = now + 2e4 * banK; banK = Math.min(64, banK * 4); if (P.cal) P.cal.f = (P.cal.f || 1) * 1.3; skip = 6; }
      return;
    } else if (now > ban) {                              // 120번 화면에서 여유가 있으면 고르게 120장
      const j = pick(8); if (j <= FAST || head > .97 && P.lv <= FAST) { P.fast = true; good = 0; skip = 6; if (j <= FAST) P.go(j); return; }
    }
    const late = over(.0205); mid = late > .1 ? mid + 1 : 0; lN += late; const drip = ++lW >= 8 && lN / lW > .05 && est(P.lv) > 800 * P.n * P.V && P.cal; if (lW >= 8) lN = lW = 0;      // drip = 1초에 두어 장씩 꾸준히 놓침
    if (late > .25 || mid > 1 || drip) {
      good = mid = 0; if (now - upAt < 8000) need = Math.min(240, need * 4); const js = cw.slice().sort((a, b) => a - b)[cw.length >> 1] || 0; if (m0 && js > 11 && med > m0 * .93) stuck++; else stuck = 0; m0 = med;
      if (stuck >= 2) { stuck = 0; m0 = 0; hold = holdK; holdK = Math.min(900, holdK * 4); P.go(P.lv - 2); return; }       // 두 번 줄여도 그대로이고 스크립트가 오래 걸림 → 그림 크기 탓이 아님
      if (P.go(P.lv + (med > .032 ? 2 : 1))) return; if (med > .03) { P.keep(Math.max(0, q - 1)); if (med > .05 && ++low >= 4) P.slow(); }
      return;
    }
    low = stuck = m0 = 0; if (late > .07) { good = 0; return; } good += sum;
    if (good > (P.n > 1 ? head > .97 ? 2 : need * 2 : need) && P.lv > P.top && (P.n > 1 && head > .97 || !P.cal || est(P.lv - 1) <= 1000 * P.n * P.V)) { good = 0; if (P.go(P.lv - 1)) upAt = now; }
  }
  // ---------- 작게 그린 장면을 또렷하게 키우기: 부드러운 곡선(캣멀-롬) 보간 + 잔 무늬 되살리기, 이웃 칸 밝기를 넘지 않게 눌러 번쩍임을 막음 ----------
  P.UP = `uniform sampler2D tC;uniform vec2 uS;uniform float uK;varying vec2 v;
    void main(){vec2 d=1./uS,p=v*uS-.5,f=fract(p),b=(floor(p)+.5)*d,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,m=b+d*w2/w,l=b-d,h=b+2.*d;
      vec4 q=vec4(texture2D(tC,m).rgb,1.)*w.x*w.y+vec4(texture2D(tC,vec2(m.x,l.y)).rgb,1.)*w.x*w0.y+vec4(texture2D(tC,vec2(l.x,m.y)).rgb,1.)*w0.x*w.y+vec4(texture2D(tC,vec2(h.x,m.y)).rgb,1.)*w3.x*w.y+vec4(texture2D(tC,vec2(m.x,h.y)).rgb,1.)*w.x*w3.y;vec3 c=q.rgb/q.a;
      vec3 e=texture2D(tC,b).rgb,r=texture2D(tC,b+vec2(d.x,0.)).rgb,t=texture2D(tC,b+vec2(0.,d.y)).rgb,x=texture2D(tC,b+d).rgb,mn=min(min(e,r),min(t,x)),mx=max(max(e,r),max(t,x)),lo=mix(mix(e,r,f.x),mix(t,x,f.x),f.y),av=(e+r+t+x)*.25;
      c+=(c-lo)*uK+(lo-av)*uK*.5;gl_FragColor=vec4(clamp(c,mn,mx),1.);}`;
  P.keep = v => { try { if (q > 0 && v < q) localStorage.setItem(KEY, JSON.stringify({ q: v, t: Date.now() })); } catch (e) {} };
  if (QS.has('3dfps')) { const d = document.createElement('pre'); d.style.cssText = 'position:fixed;left:6px;bottom:6px;margin:0;z-index:99999;padding:5px 9px;border-radius:9px;background:#000c;color:#8dffb8;font:13px/1.35 monospace;pointer-events:none;white-space:pre-wrap;max-width:70vw'; document.body.append(d); setInterval(() => { d.textContent = `초당 ${shown}장 · 크기 칸 ${P.lv}(${(P.px / 1e6).toFixed(1)}M) · 모양 ${q} · 화면 ${Math.round(1 / P.V)}Hz${P.fast ? ' 빠르게' : ''}\n${(window.D3BOOT && window.D3BOOT.gpu) || ''}${P.cal ? '\n처음 잰 시간 ' + P.cal.a + ' / ' + P.cal.c + 'ms' : ''}`; shown = 0; }, 1000); }
  // ---------- 켤 때 한 번 재 보기: 두 크기로 그려 본 시간에서 알맞은 칸을 고름 (0.1~0.4초) ----------
  P.calib = (g, draw) => {
    if (FIX) return null; const b = new Uint8Array(4), one = () => { const t = performance.now(); draw(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, b); return performance.now() - t; }, set = lv => { P.lv = lv; P.apply(); return P.px; };
    const best = n => { one(); let m = 1e9; for (let i = 0; i < n; i++) m = Math.min(m, one()); return m; }, A = P.lv, C = Math.min(END, A + 3), pa = P.px || set(A); one(); if (one() > 160 && one() > 160) { set(END); return null; } one();
    const a = best(4), pc = set(C), c = best(3), k = pa - pc > 5e4 ? Math.max(0, a - c) / (pa - pc) : 0, base = a - k * pa; if (!pa) { set(A); return null; } P.cal = { a: +a.toFixed(1), c: +c.toFixed(1), base, k, pa, pc }; const f = P.V < .0095 ? pick(8) : 99; set(f <= FAST ? f : Math.min(END, pick(Math.min(12.5, Math.max(1, Math.floor(1 / P.V / 58)) * P.V * 920)))); return P.cal;
  };
})();
