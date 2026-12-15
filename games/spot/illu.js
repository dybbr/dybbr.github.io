// [D45-05] 틀린 그림 찾기 — 🎨 일러스트 그림 엔진 (games/spot/illu.js)
//   다른 게임의 표지 · 키아트 · 구장 · 관중석 그림 한 장을 통째로 쓰고, 그 "안쪽"을 픽셀 단위로 살짝 고쳐 틀린 곳을 만듦
//   (조립 그림 scene.js 는 물건을 놓고 빼는 방식이라 단조롭고 쉬웠음 → 실제 틀린 그림 찾기 앱처럼 빽빽한 그림 속 일부만 바꿈)
//   고치는 법 5가지 — 모두 둥근 자리(가장자리는 부드럽게 섞음) 안에서만:
//     0 옮겨 덮기(clone): 옆 자리 그림을 가져와 덮음 → 물건이 사라지거나 · 하나 더 생기거나 · 조금 옮겨진 것처럼
//     1 색(hue): 색이 진한 부분만 색상을 돌림 (회색 · 하양은 그대로)
//     2 뒤집기(flip): 그 자리만 좌우로 뒤집음
//     3 크기(grow): 그 자리만 크게(또는 작게)
//     4 위아래(vflip): 그 자리만 위아래로 뒤집음
//   어디를 어떻게 고칠지는 미리 골라 둠: dev/mine.html 이 그림마다 수천 군데를 실제로 고쳐 보고
//   "눈에 보이게 달라지고, 이음매가 덜 티 나는" 곳만 골라 illu-spots.js 에 적어 둠 → 게임에서는 씨앗으로 그중 몇 개를 뽑기만 함
//   (그래서 친구랑 대결 때 두 폰의 틀린 곳이 늘 같음)
//   쓰는 법: ILLU.PICS, await ILLU.base(pic) → 720×480 캔버스, ILLU.pick(pic, 씨앗, 개수, 단계) → 고칠 곳들, ILLU.render(원본, 고칠 곳들) → 바뀐 캔버스
(function () {
  'use strict';
  const W = 720, H = 480;
  const mkRnd = s => { s = s >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

  // ---------- 그림 목록 ----------
  //   s: 파일(games/ 기준), c: [가운데 x, 가운데 y (0~1), 높이 비율] — 가로 = 높이 × 1.5 로 잘라 720×480
  const PICS = [
    // 부캉이 포스터
    { id: 'ia1', s: 'catch/assets/title-w.jpg', c: [.62, .5, 1] },
    { id: 'ia2', s: 'crossing/assets/title-w.jpg', c: [.5, .5, 1] },
    { id: 'ia3', s: 'bubble/assets/bg/keyart_w.jpg', c: [.58, .5, 1] },
    { id: 'ia4', s: 'brick/assets/cover.jpg', c: [.45, .5, 1] },
    { id: 'ia5', s: 'steal/assets/title-w.webp', c: [.55, .5, 1] },
    { id: 'ia6', s: 'numbase/assets/key.webp', c: [.5, .5, 1] },
    { id: 'ia7', s: 'sumball/assets/key.webp', c: [.5, .5, 1] },
    { id: 'ia8', s: 'basepath/assets/key.webp', c: [.45, .5, 1] },
    // 포스터 가까이 (세로 그림 · 확대)
    { id: 'ib1', s: 'steal/assets/title-t.webp', c: [.5, .55, .36] },
    { id: 'ib2', s: 'crossing/assets/title-t.jpg', c: [.5, .52, .38] },
    { id: 'ib3', s: 'catch/assets/title-t.jpg', c: [.5, .45, .37] },
    { id: 'ib4', s: 'bubble/assets/bg/keyart.jpg', c: [.5, .38, .36] },
    { id: 'ib5', s: 'blocks/assets/cover.jpg', c: [.62, .45, .8] },
    { id: 'ib6', s: 'glove/assets/key.webp', c: [.5, .55, .85] },
    { id: 'ib7', s: 'crossing/assets/title-w.jpg', c: [.3, .55, .66] },
    { id: 'ib8', s: 'steal/assets/title-w.webp', c: [.3, .6, .62] },
    // 🔥 고수 · 관중석과 구장
    { id: 'ic1', s: 'hr3d/assets/crowd2.jpg', c: [.5, .5, 1] },
    { id: 'ic2', s: 'homerun/assets/result_w.webp', c: [.5, .42, .8] },
    { id: 'ic3', s: 'dash/assets/bg-stands.webp', c: [.3, .5, 1] },
    { id: 'ic4', s: 'hr3d/assets/crowd.jpg', c: [.5, .5, 1] },
    { id: 'ic5', s: 'steal/assets/bg-stands.webp', c: [.6, .5, 1] },
    { id: 'ic6', s: 'bubble/assets/bg/fireworks.jpg', c: [.5, .2, .3] },
    { id: 'ic7', s: 'homerun/assets/diamond_w.webp', c: [.5, .55, 1] },
    { id: 'ic8', s: 'basepath/assets/bg-day.jpg', c: [.5, .7, .4] }
  ];
  const BYID = {}; PICS.forEach(p => { BYID[p.id] = p; });

  // ---------- 원본 (720×480) ----------
  const IMG = {}, BASE = {};
  function img(src) {
    if (!IMG[src]) IMG[src] = new Promise(res => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
    return IMG[src];
  }
  function canvas() { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }
  // root: games/ 까지의 주소 (게임은 '../', 시안 · 개발 페이지는 알맞게)
  async function base(p, root) {
    p = typeof p === 'string' ? BYID[p] : p; const key = p.id;
    if (BASE[key]) return BASE[key];
    const i = await img((root == null ? '../' : root) + p.s); const c = canvas(); const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#16203f'; g.fillRect(0, 0, W, H);
    if (i) {
      const iw0 = i.naturalWidth, ih0 = i.naturalHeight; let ih = p.c[2] * ih0, iw = ih * 1.5; if (iw > iw0) { iw = iw0; ih = iw / 1.5; }
      const sx = Math.max(0, Math.min(iw0 - iw, p.c[0] * iw0 - iw / 2)), sy = Math.max(0, Math.min(ih0 - ih, p.c[1] * ih0 - ih / 2));
      g.imageSmoothingQuality = 'high'; g.drawImage(i, sx, sy, iw, ih, 0, 0, W, H);
    }
    BASE[key] = c; return c;
  }

  // ---------- 고치기 ----------
  //   한 곳 = [법, x, y, r, a, b, 크기점수, 등급] — 법 0 옮겨 덮기(a, b = 가져올 자리) · 1 색(a = 각도) · 2 뒤집기 · 3 크기(a = 배율 × 100) · 4 위아래
  function hueM(deg) {
    const a = deg * Math.PI / 180, co = Math.cos(a), si = Math.sin(a);
    return [.213 + co * .787 - si * .213, .715 - co * .715 - si * .715, .072 - co * .072 + si * .928, .213 - co * .213 + si * .143, .715 + co * .285 + si * .14, .072 - co * .072 - si * .283, .213 - co * .213 - si * .787, .715 - co * .715 + si * .715, .072 + co * .928 + si * .072];
  }
  // A: 원본 픽셀(720×480 RGBA), B: 고칠 픽셀 — e 한 곳을 B 에 써 넣음 (읽기는 늘 A 에서)
  function applyTo(A, B, e) {
    const [op, x, y, r, a, b] = e, f = Math.max(3, r * .28), x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(W - 1, Math.ceil(x + r)), y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(H - 1, Math.ceil(y + r));
    const M = op === 1 ? hueM(a) : null, s = op === 3 ? a / 100 : 1;
    for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
      const d = Math.hypot(px - x, py - y); if (d >= r) continue;
      let m = d <= r - f ? 1 : (r - d) / f; const i = (py * W + px) * 4;
      let R, G, Bl;
      if (op === 1) {
        const r0 = A[i], g0 = A[i + 1], b0 = A[i + 2], mx = Math.max(r0, g0, b0), mn = Math.min(r0, g0, b0), sat = mx ? (mx - mn) / mx : 0;
        m *= Math.max(0, Math.min(1, (sat - .18) / .22)) * Math.max(0, Math.min(1, (mx - 40) / 50));
        R = r0 * M[0] + g0 * M[1] + b0 * M[2]; G = r0 * M[3] + g0 * M[4] + b0 * M[5]; Bl = r0 * M[6] + g0 * M[7] + b0 * M[8];
      } else {
        let sx, sy;
        if (op === 0) { sx = px + a - x; sy = py + b - y; }
        else if (op === 2) { sx = 2 * x - px; sy = py; }
        else if (op === 4) { sx = px; sy = 2 * y - py; }
        else { sx = x + (px - x) / s; sy = y + (py - y) / s; }
        sx = Math.max(0, Math.min(W - 1.001, sx)); sy = Math.max(0, Math.min(H - 1.001, sy));
        const ix = Math.floor(sx), iy = Math.floor(sy), fx = sx - ix, fy = sy - iy, j = (iy * W + ix) * 4, j2 = j + W * 4;
        R = (A[j] * (1 - fx) + A[j + 4] * fx) * (1 - fy) + (A[j2] * (1 - fx) + A[j2 + 4] * fx) * fy;
        G = (A[j + 1] * (1 - fx) + A[j + 5] * fx) * (1 - fy) + (A[j2 + 1] * (1 - fx) + A[j2 + 5] * fx) * fy;
        Bl = (A[j + 2] * (1 - fx) + A[j + 6] * fx) * (1 - fy) + (A[j2 + 2] * (1 - fx) + A[j2 + 6] * fx) * fy;
      }
      B[i] = A[i] + (R - A[i]) * m; B[i + 1] = A[i + 1] + (G - A[i + 1]) * m; B[i + 2] = A[i + 2] + (Bl - A[i + 2]) * m;
    }
  }
  // 원본 캔버스 + 고칠 곳들 → 새 캔버스
  function render(src, edits) {
    const c = canvas(), g = c.getContext('2d'), sg = src.getContext('2d', { willReadFrequently: true });
    const A = sg.getImageData(0, 0, W, H), Bi = g.createImageData(W, H); Bi.data.set(A.data);
    edits.forEach(e => applyTo(A.data, Bi.data, e)); g.putImageData(Bi, 0, 0); return c;
  }

  // ---------- 뽑기 ----------
  //   등급 0 잘 보임 · 1 보통 · 2 작음(고수). 단계(lv) 1~4 마다 등급 비율이 다름
  const MIX = { 1: [.55, .45, 0], 2: [.25, .6, .15], 3: [.1, .55, .35], 4: [0, .3, .7] };
  function pick(p, seed, n, lv) {
    p = typeof p === 'string' ? BYID[p] : p;
    const all = (window.ILLU_SPOTS && ILLU_SPOTS[p.id]) || [], r = mkRnd(seed * 7 + 3), mix = MIX[lv] || MIX[2];
    // 등급 무게로 점수 → 섞기 (같은 씨앗이면 같은 결과)
    const cand = all.map(e => ({ e, k: Math.pow(r(), 1 / Math.max(.02, mix[e[7]] || .02)) })).sort((u, v) => v.k - u.k).map(u => u.e);
    const out = [], usedOp = {}, cap = Math.ceil(n / 3) + (lv >= 4 ? 1 : 0);
    for (let pass = 0; pass < 2 && out.length < n; pass++) for (const e of cand) {
      if (out.length >= n) break; if (out.includes(e)) continue;
      if (pass === 0 && (usedOp[e[0]] || 0) >= cap) continue;
      if (out.some(q => Math.hypot(q[1] - e[1], q[2] - e[2]) < q[3] + e[3] + 18)) continue;
      if (e[0] === 0 && out.some(q => q[0] === 0 && Math.hypot(q[4] - e[1], q[5] - e[2]) < q[3] + e[3])) continue;   // 가져온 자리가 다른 틀린 곳이면 안 됨
      if (e[0] === 0 && out.some(q => Math.hypot(e[4] - q[1], e[5] - q[2]) < q[3] + e[3])) continue;
      out.push(e); usedOp[e[0]] = (usedOp[e[0]] || 0) + 1;
    }
    return out;
  }
  const OPN = ['clone', 'hue', 'flip', 'grow', 'vflip'];
  // 틀린 곳(누를 자리) — scene.js 의 regs 와 같은 꼴
  const regsOf = edits => edits.map(e => { const [op, x, y, r] = e; return { x0: x - r, y0: y - r, x1: x + r, y1: y + r, cx: x, cy: y, r: Math.min(80, Math.max(26, r + 4)), op: OPN[op] }; });

  window.ILLU = { W, H, PICS, BYID, base, render, applyTo, pick, regsOf, mkRnd, hueM, OPN, img };
})();
