// [D44-03] 데굴데굴 미트 물리 (games/roll/phys.js) — 공 하나 vs 선분(두께 · 튐) · 상자. 라이브러리 없이, 1/240초씩.
//   게임(game.js)과 단계 검사(dev/check.js, node)가 같이 씀 → 검사에서 풀린 단계는 게임에서도 똑같이 풀림
(function (root) {
  'use strict';
  const CW = 360, CH = 466, R = 11, G = 1100, E = .28, DT = 1 / 240, BL = 104;
  function push(b, qx, qy, rr, bounce) {
    let nx = b.x - qx, ny = b.y - qy; const d2 = nx * nx + ny * ny; if (d2 >= rr * rr) return false;
    const d = Math.sqrt(d2) || .001; nx /= d; ny /= d;
    b.x = qx + nx * rr; b.y = qy + ny * rr;
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) { const e = bounce || E; b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; if (-vn > 160) b.hit = Math.max(b.hit || 0, -vn); if (bounce > .6 && -vn > 60) b.boing = 1; }
    const tx = -ny, ty = nx, vt = b.vx * tx + b.vy * ty; b.vx -= vt * tx * .0016; b.vy -= vt * ty * .0016;
    return true;
  }
  function seg(b, s) {
    const ax = s[0], ay = s[1], dx = s[2] - ax, dy = s[3] - ay, L2 = dx * dx + dy * dy || 1;
    let k = ((b.x - ax) * dx + (b.y - ay) * dy) / L2; k = k < 0 ? 0 : k > 1 ? 1 : k;
    return push(b, ax + dx * k, ay + dy * k, R + (s[4] || 5), s[5]);
  }
  function box(b, x, y, w, h) {
    const qx = Math.max(x, Math.min(b.x, x + w)), qy = Math.max(y, Math.min(b.y, y + h));
    if (qx === b.x && qy === b.y) { const d = [b.x - x, x + w - b.x, b.y - y, y + h - b.y], m = Math.min(...d); if (m === d[0]) b.x = x - R; else if (m === d[1]) b.x = x + w + R; else if (m === d[2]) b.y = y - R; else b.y = y + h + R; return true; }
    return push(b, qx, qy, R, 0);
  }
  function step(b, w, bx, gx, gy) {
    if (gx == null) { gx = 0; gy = 1; }
    b.vx += G * gx * DT; b.vy += G * gy * DT;
    const sp = Math.hypot(b.vx, b.vy); if (sp > 1300) { b.vx *= 1300 / sp; b.vy *= 1300 / sp; }
    b.x += b.vx * DT; b.y += b.vy * DT;
    for (let it = 0; it < 2; it++) { for (const s of w) seg(b, s); if (bx) for (const q of bx) box(b, q[0], q[1], q[2], q[3]); }
    b.rot += (b.vx * DT) / R;
  }
  // 미트(골) 컵: 왼쪽 · 오른쪽 · 바닥 벽
  const cup = g => [[g[0] - 36, g[1] - 18, g[0] - 27, g[1] + 24, 4], [g[0] + 36, g[1] - 18, g[0] + 27, g[1] + 24, 4], [g[0] - 28, g[1] + 26, g[0] + 28, g[1] + 26, 4]];
  const inCup = (b, g) => Math.abs(b.x - g[0]) < 26 && b.y > g[1] - 16 && b.y < g[1] + 28;
  // 단계의 고정 벽: [x1,y1,x2,y2, 'b'(통통 튀는 고무)]
  const walls = lv => lv.w.map(s => s[4] === 'b' ? [s[0], s[1], s[2], s[3], 6, .92] : [s[0], s[1], s[2], s[3], 5]).concat(cup(lv.goal));
  // 판자: 가운데 · 각도 → 선분
  const board = (cx, cy, a) => [cx - Math.cos(a) * BL / 2, cy - Math.sin(a) * BL / 2, cx + Math.cos(a) * BL / 2, cy + Math.sin(a) * BL / 2];
  // 끝까지 굴려 보기 → { win, why, stars, t, path }
  function sim(lv, extra, opt) {
    opt = opt || {};
    const b = { x: lv.ball[0], y: lv.ball[1], vx: 0, vy: 0, rot: 0 }, w = walls(lv).concat(extra || []);
    const got = new Set(), path = opt.path ? [] : null; let t = 0, still = 0, inT = 0;
    for (; t < (opt.max || 12); t += DT) {
      step(b, w, null); if (path) path.push([b.x, b.y]);
      (lv.st || []).forEach((s, i) => { if (Math.hypot(b.x - s[0], b.y - s[1]) < R + 12) got.add(i); });
      if (inCup(b, lv.goal)) { if ((inT += DT) > .25) return { win: true, stars: got.size, t, path }; } else inT = 0;
      if (b.y > CH + 40 || b.x < -40 || b.x > CW + 40) return { win: false, why: 'out', stars: got.size, t, path };
      if (Math.hypot(b.vx, b.vy) < 6) { if ((still += DT) > 1.5) return { win: false, why: 'stuck', stars: got.size, t, path }; } else still = 0;
    }
    return { win: false, why: 'time', stars: got.size, t, path };
  }
  const P = { CW, CH, R, G, DT, BL, step, seg, box, cup, inCup, walls, board, sim };
  root.RollPhys = P; if (typeof module !== 'undefined') module.exports = P;
})(typeof window !== 'undefined' ? window : globalThis);
