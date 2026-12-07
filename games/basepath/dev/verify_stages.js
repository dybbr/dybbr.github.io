// [D38-01] 주루 한붓그리기 스테이지 검증 (개발용)
//   node games/basepath/dev/verify_stages.js
//   1) 정답 길을 처음부터 끝까지 다시 걸어 봄: 판 안 · 이웃 칸으로만 · 장애물/잔디 안 밟기 · 모든 길 칸을 딱 한 번씩 → 통과하면 '풀 수 있는 판'이 증명됨
//   2) 게임의 💡 힌트 풀이기(game.js solve 와 같은 규칙 · 같은 한도 120,000)가 처음 · ⅓ · ⅔ 지점에서 길을 찾는지
//   3) 같은 판(돌리고 뒤집은 것 포함)이 두 번 나오지 않는지, 챕터마다 크기가 줄지 않는지
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'stages.js'), 'utf8'), ctx);
const ST = ctx.window.BP_STAGES, CH = ctx.window.BP_CH;
function nbr(n, i) { const x = i % n, y = (i / n) | 0, o = []; if (x > 0) o.push(i - 1); if (x < n - 1) o.push(i + 1); if (y > 0) o.push(i - n); if (y < n - 1) o.push(i + n); return o; }
function viable(n, free, vis, head, home) {
  const N = n * n; let rem = 0, s = -1, dead = 0;
  for (let i = 0; i < N; i++) {
    if (!free[i] || vis[i]) continue; rem++; if (s < 0) s = i;
    let d = 0; for (const j of nbr(n, i)) if ((free[j] && !vis[j]) || j === head) d++;
    if (d === 0) return false;
    if (d === 1 && (home >= 0 ? i !== home : ++dead > 1)) return false;
  }
  if (!rem) return true;
  if (head >= 0 && !nbr(n, head).some(j => free[j] && !vis[j])) return false;
  const seen = new Uint8Array(N), st = [s]; seen[s] = 1; let c = 1;
  while (st.length) { const i = st.pop(); for (const j of nbr(n, i)) if (free[j] && !vis[j] && !seen[j]) { seen[j] = 1; c++; st.push(j); } }
  return c === rem;
}
function solve(b, P0, limit) {
  const n = b.n, vis = new Uint8Array(n * n), P = P0.slice(), home = b.cps[4], order = b.cps;
  P.forEach(i => { vis[i] = 1; });
  let nc = b.cps.findIndex(c => !vis[c]), nodes = 0;
  const go = head => {
    if (++nodes > limit) throw 0;
    if (P.length === b.total) return true;
    for (const j of nbr(n, head)) {
      if (!b.free[j] || vis[j]) continue;
      const ci = order.indexOf(j);
      if (ci >= 0 && ci !== nc) continue;
      if (j === home && P.length + 1 < b.total) continue;
      vis[j] = 1; P.push(j); const pn = nc; if (ci >= 0) nc++;
      if (viable(n, b.free, vis, j, home) && go(j)) return true;
      vis[j] = 0; P.pop(); nc = pn;
    }
    return false;
  };
  try { const h = P[P.length - 1]; return viable(n, b.free, vis, h, home) && go(h) ? { P, nodes } : null; } catch (e) { return { lim: true, nodes }; }
}
let bad = 0, hintSlow = 0, worst = 0; const keys = new Set(); let lastN = 0, lastC = -1;
const fail = (i, m) => { bad++; console.log(`✗ ${i + 1}: ${m}`); };
ST.forEach((s, i) => {
  const n = s.n, N = n * n;
  if (s.m.length !== N || /[^.pcx]/.test(s.m)) return fail(i, '칸 글자 이상');
  const free = [...s.m].map(ch => ch === '.'), total = free.filter(Boolean).length;
  const p = [s.s]; let cur = s.s;
  for (const d of s.d) {
    const x = cur % n, y = (cur / n) | 0;
    if ((d === 'L' && x === 0) || (d === 'R' && x === n - 1) || (d === 'U' && y === 0) || (d === 'D' && y === n - 1)) return fail(i, '판 밖으로 나감');
    cur += d === 'R' ? 1 : d === 'L' ? -1 : d === 'D' ? n : -n; p.push(cur);
  }
  if (p.some(c => !free[c])) return fail(i, '장애물/잔디를 밟음');
  if (new Set(p).size !== p.length) return fail(i, '같은 칸을 두 번 밟음');
  if (p.length !== total) return fail(i, `빈칸이 남음 (${p.length}/${total})`);
  const L = p.length, cps = [0, Math.round(L * .25), Math.round(L * .5), Math.round(L * .75), L - 1].map(k => p[k]);
  if (new Set(cps).size !== 5) return fail(i, '베이스가 겹침');
  // 힌트 풀이기
  const b = { n, free, total, cps };
  for (const f of [0, 1 / 3, 2 / 3]) {
    const pre = p.slice(0, Math.max(1, Math.round(L * f))), r = solve(b, pre, 120000);
    if (!r) return fail(i, `힌트가 ${Math.round(f * 100)}% 지점에서 길이 없다고 함`);
    if (r.lim) { hintSlow++; console.log(`△ ${i + 1} (${n}×${n}): 힌트 풀이기 한도 넘음 @${Math.round(f * 100)}%`); }
    else worst = Math.max(worst, r.nodes);
  }
  // 같은 판 두 번 없음
  let ks = [];
  for (let t = 0; t < 8; t++) {
    const fm = j => { let x = j % n, y = (j / n) | 0; if (t & 1) x = n - 1 - x; if (t & 2) y = n - 1 - y; if (t & 4) [x, y] = [y, x]; return y * n + x; };
    const m = new Array(N); for (let j = 0; j < N; j++) m[fm(j)] = free[j] ? '.' : 'o';
    ks.push(n + ':' + m.join('') + ':' + cps.map(fm).join(','));
  }
  const k = ks.sort()[0]; if (keys.has(k)) return fail(i, '같은 판이 또 있음'); keys.add(k);
  if (s.c < lastC || s.c > lastC + 1 || !CH[s.c]) return fail(i, '챕터 차례 이상');
  if (s.c === lastC && n < lastN) return fail(i, '챕터 안에서 판이 작아짐');
  lastC = s.c; lastN = n;
});
console.log(`\n${ST.length}판 · 챕터 ${CH.length}개 — ${bad ? '✗ 문제 ' + bad + '개' : '✓ 모두 풀 수 있음 (정답 길 재생 검증)'} · 힌트 한도 넘음 ${hintSlow}번 · 힌트 최대 ${worst.toLocaleString()}노드`);
process.exit(bad ? 1 : 0);
