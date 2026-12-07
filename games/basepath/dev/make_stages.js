// [D38-01] 주루 한붓그리기 스테이지 만들기 (개발용 · 사이트에서는 안 읽음)
//   node games/basepath/dev/make_stages.js  →  games/basepath/stages.js 를 새로 씀 (같은 씨앗이면 늘 같은 결과)
//   1) 모양(잔디로 깎은 칸) + 장애물(물웅덩이 · 정비 카트)을 놓고 모든 칸을 한 번씩 지나는 길(정답 길)을 찾음
//   2) 정답 길의 0 · ¼ · ½ · ¾ · 끝 = 타석 · 1 · 2 · 3루 · 홈 (게임 board() 와 같은 규칙)
//   3) 풀이 수(같은 출발 · 같은 베이스 순서로 홈인하는 길이 몇 개인지)와 '헤매는 정도'(사람처럼 아무 길이나 가 보다 막히면 되돌아오는 횟수)로 난이도 점수
//   4) 챕터마다 쉬움 → 어려움 차례로 줄 세움. 검증은 dev/verify_stages.js
'use strict';
const fs = require('fs'), path = require('path');

const mkRnd = s => { s = s >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function nbr(n, i) { const x = i % n, y = (i / n) | 0, o = []; if (x > 0) o.push(i - 1); if (x < n - 1) o.push(i + 1); if (y > 0) o.push(i - n); if (y < n - 1) o.push(i + n); return o; }
// game.js viable() 와 같은 것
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
function hamPath(n, free, r) {
  const N = n * n, cnt = free.filter(Boolean).length, col = i => ((i % n) + ((i / n) | 0)) % 2;
  let blk = 0; for (let i = 0; i < N; i++) if (free[i] && !col(i)) blk++;
  const wht = cnt - blk; if (Math.abs(blk - wht) > 1) return null;
  const starts = []; for (let i = 0; i < N; i++) if (free[i] && (blk === wht || (blk > wht) === !col(i))) starts.push(i);
  for (let t = 0; t < 12; t++) {
    const vis = new Uint8Array(N), p = []; let steps = 0;
    const deg = i => nbr(n, i).filter(j => free[j] && !vis[j]).length;
    const go = i => {
      if (++steps > 20000) return false;
      vis[i] = 1; p.push(i); if (p.length === cnt) return true;
      if (viable(n, free, vis, i, -1)) {
        // 늘 '갈 데 적은 칸 먼저'만 하면 뱀처럼 단조로운 길만 나옴 → 가끔 섞음
        const c = shuffle(nbr(n, i).filter(j => free[j] && !vis[j]), r);
        if (r() < .7) c.sort((a, b) => deg(a) - deg(b));
        for (const j of c) if (go(j)) return true;
      }
      vis[i] = 0; p.pop(); return false;
    };
    if (go(starts[Math.floor(r() * starts.length)])) return p;
  }
  return null;
}
const cps = p => { const L = p.length; return [0, Math.round(L * .25), Math.round(L * .5), Math.round(L * .75), L - 1].map(k => p[k]); };

// 풀이 세기: 타석에서 출발, 베이스는 차례대로, 홈은 맨 끝 (game.js solve() 와 같은 규칙)
function countSols(n, free, cp, cap, budget) {
  const N = n * n, total = free.filter(Boolean).length, vis = new Uint8Array(N), home = cp[4];
  let sols = 0, nodes = 0, nc = 1, len = 1;
  vis[cp[0]] = 1;
  const go = head => {
    if (++nodes > budget || sols >= cap) return;
    if (len === total) { sols++; return; }
    for (const j of nbr(n, head)) {
      if (!free[j] || vis[j]) continue;
      const ci = cp.indexOf(j);
      if (ci >= 0 && ci !== nc) continue;
      if (j === home && len + 1 < total) continue;
      vis[j] = 1; len++; const pn = nc; if (ci >= 0) nc++;
      if (viable(n, free, vis, j, home)) go(j);
      vis[j] = 0; len--; nc = pn;
      if (sols >= cap || nodes > budget) return;
    }
  };
  go(cp[0]);
  return { sols, full: sols < cap && nodes <= budget };
}
// 헤매는 정도: 막다른 길 알림(viable)이 켜진 채로, 사람처럼 아무 쪽이나 가 보다가 막히면 한 칸씩 되돌아오는 횟수 (방향 순서 여러 개 평균)
function wander(n, free, cp, r, tries, cap) {
  const N = n * n, total = free.filter(Boolean).length, home = cp[4];
  let sum = 0;
  for (let t = 0; t < tries; t++) {
    const vis = new Uint8Array(N); let back = 0, nc = 1, len = 1; vis[cp[0]] = 1;
    const go = head => {
      if (back > cap) return true;
      if (len === total) return true;
      for (const j of shuffle(nbr(n, head), r)) {
        if (!free[j] || vis[j]) continue;
        const ci = cp.indexOf(j);
        if (ci >= 0 && ci !== nc) continue;
        if (j === home && len + 1 < total) continue;
        vis[j] = 1; len++; const pn = nc; if (ci >= 0) nc++;
        if (viable(n, free, vis, j, home) && go(j)) return true;
        vis[j] = 0; len--; nc = pn; back++;
      }
      return false;
    };
    go(cp[0]); sum += Math.min(back, cap);
  }
  return sum / tries;
}

// ---------- 모양 (잔디로 깎는 칸) ----------
const SHAPES = {
  full: () => [],
  corner1: n => [0, n - 1, n * (n - 1), n * n - 1],                                         // 네 모서리 한 칸씩
  diamond: n => { const o = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = Math.min(x, n - 1 - x) + Math.min(y, n - 1 - y); if (k < Math.floor(n / 2) - 1) o.push(y * n + x); } return o; },   // 야구장 다이아몬드
  cross: n => { const k = n >= 7 ? 2 : 1, o = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if ((x < k || x >= n - k) && (y < k || y >= n - k)) o.push(y * n + x); return o; },
  hole: n => { const c = Math.floor(n / 2), o = n % 2 ? [c * n + c] : [(c - 1) * n + c - 1, (c - 1) * n + c, c * n + c - 1, c * n + c]; return o; },   // 가운데 투수 마운드
  notchL: n => { const k = Math.floor(n / 2), o = []; for (let y = 0; y < k; y++) for (let x = n - k; x < n; x++) o.push(y * n + x); return o; },        // ㄴ자
  notchU: n => { const o = [], a = Math.floor((n - 1) / 2), b = Math.ceil((n - 1) / 2), d = Math.floor(n / 2); for (let y = 0; y < d; y++) for (let x = a; x <= b; x++) o.push(y * n + x); return o; },   // U자
  steps: n => { const o = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (x + y < Math.floor(n / 2) - 0 && x + y < n - 3) o.push(y * n + x); return o; },   // 계단(한쪽 모서리 깎기)
  ring: n => { const o = []; for (let y = 2; y < n - 2; y++) for (let x = 2; x < n - 2; x++) o.push(y * n + x); return o; },            // 가운데가 빈 고리 (7×7 이상)
};

function makeCand(n, shape, obs, r) {
  const N = n * n, cut = new Set(SHAPES[shape](n));
  for (let t = 0; t < 40; t++) {
    const free = Array.from({ length: N }, (_, i) => !cut.has(i)), m = Array.from({ length: N }, (_, i) => cut.has(i) ? 'x' : '.');
    let ok = true;
    for (let k = 0; k < obs; k++) {
      let i, g = 0; do { i = Math.floor(r() * N); } while (!free[i] && ++g < 80);
      if (!free[i]) { ok = false; break; }
      free[i] = false; m[i] = r() < .5 ? 'p' : 'c';
    }
    if (!ok) continue;
    const p = hamPath(n, free, r); if (!p) continue;
    return { n, shape, obs, free, m: m.join(''), path: p };
  }
  return null;
}
// 8가지로 돌리고 뒤집어도 같은 판이면 한 번만
function canon(c) {
  const n = c.n, cp = cps(c.path), keys = [];
  for (let t = 0; t < 8; t++) {
    const f = i => { let x = i % n, y = (i / n) | 0; if (t & 1) x = n - 1 - x; if (t & 2) y = n - 1 - y; if (t & 4) [x, y] = [y, x]; return y * n + x; };
    const m = new Array(n * n); for (let i = 0; i < n * n; i++) m[f(i)] = c.m[i] === '.' ? '.' : 'o';
    keys.push(n + ':' + m.join('') + ':' + cp.map(f).join(','));
  }
  return keys.sort()[0];
}

// ---------- 챕터 · 묶음 ----------
//   묶음 { n, k: 몇 판, obs: [최소, 최대], sh: 모양들, q: [쉬움 쪽 0 ~ 어려움 쪽 1] 후보 중 어디서 고를지 }
const CHAPTERS = [
  { name: '새싹 리그', icon: '🌱', sub: '4×4 · 5×5 몸풀기', groups: [
    { n: 4, k: 6, obs: [0, 1], sh: ['full', 'corner1'], q: [0, .7] },
    { n: 5, k: 14, obs: [0, 1], sh: ['full', 'full', 'corner1', 'hole'], q: [0, .6] } ] },
  { name: '동네 리그', icon: '🏘️', sub: '5×5 장애물 · 6×6', groups: [
    { n: 5, k: 8, obs: [1, 3], sh: ['full', 'corner1', 'notchU', 'hole'], q: [.3, 1] },
    { n: 6, k: 12, obs: [0, 2], sh: ['full', 'full', 'corner1', 'hole'], q: [0, .6] } ] },
  { name: '학교 대항전', icon: '🏫', sub: '6×6 여러 모양', groups: [
    { n: 6, k: 20, obs: [1, 4], sh: ['full', 'corner1', 'cross', 'hole', 'notchL', 'notchU', 'steps'], q: [.2, 1] } ] },
  { name: '지역 대회', icon: '🏟️', sub: '7×7 다이아몬드 · 고리', groups: [
    { n: 7, k: 20, obs: [1, 4], sh: ['full', 'corner1', 'diamond', 'cross', 'hole', 'notchL', 'notchU', 'ring', 'steps'], q: [0, .8] } ] },
  { name: '전국 대회', icon: '🏆', sub: '7×7 · 8×8 최강 코스', groups: [
    { n: 7, k: 8, obs: [3, 6], sh: ['full', 'corner1', 'cross', 'hole', 'notchL', 'ring'], q: [.6, 1] },
    { n: 8, k: 12, obs: [2, 6], sh: ['full', 'corner1', 'diamond', 'cross', 'hole', 'notchL', 'notchU', 'ring', 'steps'], q: [.3, 1] } ] },
];

const r = mkRnd(20261208), seen = new Set(), out = [];
let ci = 0;
for (const C of CHAPTERS) {
  const ch = [];
  for (const G of C.groups) {
    const pool = [], want = G.k * 6;
    let guard = 0;
    while (pool.length < want && guard++ < want * 20) {
      const sh = G.sh[Math.floor(r() * G.sh.length)];
      if (sh === 'ring' && G.n < 7) continue;
      const obs = G.obs[0] + Math.floor(r() * (G.obs[1] - G.obs[0] + 1));
      const c = makeCand(G.n, sh, obs, r); if (!c) continue;
      const key = canon(c); if (seen.has(key)) continue;
      const cp = cps(c.path), cnt = countSols(c.n, c.free, cp, 3000, 4e6);
      if (cnt.sols < 1) throw new Error('풀이 0개 — 생기면 안 됨');
      c.sols = cnt.sols; c.full = cnt.full;
      c.wan = wander(c.n, c.free, cp, r, 12, 4000);
      c.cells = c.free.filter(Boolean).length;
      // 난이도 점수: 헤매는 정도가 주인공, 풀이가 적을수록(정답이 하나뿐일수록) 조금 더 어렵게
      c.diff = Math.log2(1 + c.wan) * 10 - Math.log2(c.sols) * 1.5 + c.cells * .15;
      seen.add(key); pool.push(c);
    }
    pool.sort((a, b) => a.diff - b.diff);
    const pick = [];
    for (let k = 0; k < G.k; k++) {
      const q = G.q[0] + (G.q[1] - G.q[0]) * (G.k === 1 ? 0 : k / (G.k - 1));
      let idx = Math.round(q * (pool.length - 1));
      while (pick.includes(pool[idx]) && idx < pool.length - 1) idx++;
      while (pick.includes(pool[idx]) && idx > 0) idx--;
      pick.push(pool[idx]);
    }
    pick.sort((a, b) => a.diff - b.diff);
    ch.push(...pick);
    process.stderr.write(`ch${ci + 1} ${G.n}×${G.n}: 후보 ${pool.length} → ${G.k}판, 난이도 ${pick[0].diff.toFixed(1)} ~ ${pick[pick.length - 1].diff.toFixed(1)}\n`);
  }
  ch.forEach(c => { c.ch = ci; out.push(c); });
  ci++;
}

// ---------- 쓰기 ----------
//   m: 칸 n×n 글자 ('.' 길 · 'p' 물웅덩이 · 'c' 정비 카트 · 'x' 잔디 = 판 밖), s: 정답 길 출발 칸, d: 정답 길 (U D L R)
const enc = c => { let d = ''; for (let k = 1; k < c.path.length; k++) { const a = c.path[k - 1], b = c.path[k]; d += b === a + 1 ? 'R' : b === a - 1 ? 'L' : b === a + c.n ? 'D' : 'U'; } return d; };
let js = `// [D38-01] 주루 한붓그리기 스테이지 ${out.length}판 — dev/make_stages.js 가 만든 파일 (손으로 고치지 말고 다시 만들기)\n`;
js += `//   m: 칸 n×n ('.' 길 · 'p' 물웅덩이 · 'c' 정비 카트 · 'x' 잔디=판 밖), s: 정답 길 출발 칸, d: 정답 길(U D L R), k: 풀이 수(3000 = 3000개 이상), w: 헤매는 정도\n`;
js += `//   검증: node games/basepath/dev/verify_stages.js\n`;
js += `window.BP_CH = ${JSON.stringify(CHAPTERS.map(C => ({ name: C.name, icon: C.icon, sub: C.sub })))};\n`;
js += 'window.BP_STAGES = [\n' + out.map((c, i) => `  { c: ${c.ch}, n: ${c.n}, m: '${c.m}', s: ${c.path[0]}, d: '${enc(c)}', k: ${c.sols}, w: ${Math.round(c.wan)} },   // ${i + 1} ${c.shape}${c.obs ? ' 장애물' + c.obs : ''}`).join('\n') + '\n];\n';
fs.writeFileSync(path.join(__dirname, '..', 'stages.js'), js);
process.stderr.write(`stages.js ${out.length}판, ${(js.length / 1024).toFixed(1)}KB\n`);
out.forEach((c, i) => process.stderr.write(`${String(i + 1).padStart(3)} ch${c.ch + 1} ${c.n}×${c.n} ${c.shape.padEnd(7)} obs${c.obs} 칸${c.cells} 풀이${c.full ? '' : '≥'}${c.sols} 헤맴${c.wan.toFixed(0)} 점수${c.diff.toFixed(1)}\n`));
