// [D45-05] 일러스트 틀린 곳 고르기 (브라우저에서 돌림) — dev/mine.html
//   그림마다 후보 수천 곳을 실제로 고쳐 보고, 달라진 점 수(cnt)와 이음매(seam)로 고름 → window.__out = { 그림id: [[법, x, y, r, a, b, cnt, 등급], …] }
//   달라진 점 = 한 점의 RGB 차이 합이 75 넘는 점. 등급: 0 잘 보임(≥1600점) · 1 보통(500~) · 2 작음(110~, 고수용)
(function () {
  const { W, H, PICS, base, applyTo, mkRnd } = ILLU;
  const Q = new URLSearchParams(location.search), ONLY = Q.get('pic');
  let N = +(Q.get('n') || 5000), KEEP = +(Q.get('keep') || 64);

  function mine(p, A, opt) {
    if (opt) { N = opt.n || N; KEEP = opt.keep || KEEP; }
    const r = mkRnd(9001 + p.id.split('').reduce((s, ch) => s * 31 + ch.charCodeAt(0), 7));
    const B = new Uint8ClampedArray(A), out = [];
    // 결(세밀함) 지도: 밝기 차이 |가로| + |세로|. 하늘 · 잔디처럼 밋밋한 곳은 낮음
    const lum = (P, i) => P[i] * .3 + P[i + 1] * .59 + P[i + 2] * .11;
    const grad = (P, x, y) => { const i = (y * W + x) * 4; return Math.abs(lum(P, i) - lum(P, i + 4)) + Math.abs(lum(P, i) - lum(P, i + W * 4)); };
    const px = (x, y) => { x = Math.max(0, Math.min(W - 1, Math.round(x))); y = Math.max(0, Math.min(H - 1, Math.round(y))); return (y * W + x) * 4; };
    const seamOf = (x, y, rr, sx, sy) => { let s = 0; const f = Math.max(3, rr * .28), rad = rr - f * .5; for (let k = 0; k < 32; k++) { const t = k / 32 * Math.PI * 2, ca = Math.cos(t) * rad, sa = Math.sin(t) * rad, i = px(x + ca, y + sa), j = px(sx + ca, sy + sa); s += Math.abs(A[i] - A[j]) + Math.abs(A[i + 1] - A[j + 1]) + Math.abs(A[i + 2] - A[j + 2]); } return s / 32; };
    for (let n = 0; n < N; n++) {
      const u = r(), op = u < .45 ? 0 : u < .67 ? 1 : u < .78 ? 2 : u < .91 ? 3 : 4;
      const rr = Math.round(12 + Math.pow(r(), 1.3) * 34), x = Math.round(rr + 8 + r() * (W - 2 * rr - 16)), y = Math.round(rr + 8 + r() * (H - 2 * rr - 16));
      let a = 0, b = 0, seam = 0;
      if (op === 0) {
        let best = null;
        for (let t = 0; t < 14; t++) {
          const ang = r() * Math.PI * 2, d = rr * (r() < .3 ? .45 + r() * .4 : 1.5 + r() * 3.5), sx = Math.round(x + Math.cos(ang) * d), sy = Math.round(y + Math.sin(ang) * d);
          if (sx < rr + 2 || sy < rr + 2 || sx > W - rr - 2 || sy > H - rr - 2) continue;
          const s = seamOf(x, y, rr, sx, sy); if (!best || s < best[0]) best = [s, sx, sy];
        }
        if (!best) continue; [seam, a, b] = best;
        if (seam > 80) continue;
      } else if (op === 1) a = Math.round(70 + r() * 220);
      else if (op === 3) a = [130, 136, 74, 80][Math.floor(r() * 4)];
      const e = [op, x, y, rr, a, b];
      applyTo(A, B, e);
      // 바뀐 점 세기 · 결 재기 + 되돌리기
      let cnt = 0, area = 0, gA = 0, gB = 0, gn = 0; const f = Math.max(3, rr * .28), x0 = Math.max(0, x - rr), x1 = Math.min(W - 2, x + rr), y0 = Math.max(0, y - rr), y1 = Math.min(H - 2, y + rr);
      for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) { const d = Math.hypot(xx - x, yy - y); if (d < rr) area++; if (d < rr - f) { gA += grad(A, xx, yy); gB += grad(B, xx, yy); gn++; } const i = (yy * W + xx) * 4; if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 75) cnt++; }
      // 테두리: 고친 자리의 둥근 선이 드러나는지 (밋밋한 곳에 동그란 얼룩이 생기면 버림)
      let rc = 0, rg = 0; for (let k = 0; k < 48; k++) { const t = k / 48 * Math.PI * 2, xx = Math.round(x + Math.cos(t) * (rr - f * .8)), yy = Math.round(y + Math.sin(t) * (rr - f * .8)); if (xx < 0 || yy < 0 || xx > W - 2 || yy > H - 2) continue; const i = (yy * W + xx) * 4; rg += grad(A, xx, yy); if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 75) rc++; }
      for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) { const i = (yy * W + xx) * 4; B[i] = A[i]; B[i + 1] = A[i + 1]; B[i + 2] = A[i + 2]; }
      if (cnt < 110 || cnt / area < .14) continue;
      const det = Math.max(gA, gB) / Math.max(1, gn), ringDet = rg / 48, ringFrac = rc / 48;
      if (det < 9) continue;                                   // 밋밋한 곳(하늘 · 잔디 한가운데)은 안 고침
      if (ringDet < 9 && ringFrac > .25) continue;              // 밋밋한 곳 둘레에 동그란 선이 생기면 안 됨
      if (ringFrac > .7) continue;
      if (op === 1 && ringFrac > .12) continue;                // 색: 물건 하나가 통째로 바뀌게 (반쪽만 색이 바뀌면 얼룩처럼 보임)
      const tier = cnt >= 1600 ? 0 : cnt >= 500 ? 1 : 2;
      out.push({ e: [op, x, y, rr, a, b, cnt, tier], q: -seam * .6 - (op === 1 ? 6 : 0) + r() * 30 });
    }
    // 고르기: 법마다 몫을 정해(옮겨 덮기가 가장 자연스러워 많이) 점수 순으로, 거의 같은 자리는 하나만, 등급도 고루
    out.sort((u, v) => v.q - u.q);
    const QUOTA = [.34, .2, .16, .18, .12], keep = [];
    for (let op = 0; op < 5; op++) {
      const want = Math.round(KEEP * QUOTA[op]), perTier = [0, 0, 0]; let got = 0;
      for (const o of out) {
        const e = o.e; if (e[0] !== op) continue; if (got >= want) break;
        if (perTier[e[7]] >= want * .45) continue;
        if (keep.some(k => Math.hypot(k[1] - e[1], k[2] - e[2]) < Math.max(k[3], e[3]) * .9)) continue;
        keep.push(e); perTier[e[7]]++; got++;
      }
    }
    return keep;
  }

  window.MINE = { mine };
  if (!document.getElementById('out')) return;
  (async () => {
    const res = {}, el = document.getElementById('out');
    for (const p of PICS) {
      if (ONLY && p.id !== ONLY) continue;
      const c = await base(p, '../../'), A = c.getContext('2d').getImageData(0, 0, W, H).data;
      const t0 = performance.now(); res[p.id] = mine(p, A);
      const tiers = [0, 0, 0]; res[p.id].forEach(e => tiers[e[7]]++);
      el.insertAdjacentHTML('beforeend', `<div>${p.id} ${res[p.id].length}곳 (등급 ${tiers.join('/')}) ${Math.round(performance.now() - t0)}ms</div>`);
    }
    window.__out = res; window.__done = true;
  })();
})();
