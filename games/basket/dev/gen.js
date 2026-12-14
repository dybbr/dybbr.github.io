// 공 바구니 정리 판 만들기 (미리 풀어 보고 저장): node gen.js > levels.json
const CAP = 4;
function rnd(s) { s = s >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const key = s => s.map(t => t.join('')).sort().join('|');
const done = s => s.every(t => !t.length || (t.length === CAP && t.every(x => x === t[0])));
function moves(s) {
  const out = [];
  for (let i = 0; i < s.length; i++) {
    const a = s[i]; if (!a.length) continue; const top = a[a.length - 1]; let run = 1; while (run < a.length && a[a.length - 1 - run] === top) run++;
    if (run === CAP) continue;
    let emptyDone = false;
    for (let j = 0; j < s.length; j++) { if (i === j) continue; const b = s[j]; if (b.length >= CAP || (b.length && b[b.length - 1] !== top) || (!b.length && run === a.length)) continue; if (!b.length) { if (emptyDone) continue; emptyDone = true; } out.push([i, j, Math.min(run, CAP - b.length), b.length ? 0 : 1]); }
  }
  return out;
}
const apply = (s, [i, j, n]) => { const t = s.map(x => x.slice()); for (let q = 0; q < n; q++) t[j].push(t[i].pop()); return t; };
function bfs(st, limit) {
  const seen = new Map([[key(st), null]]); let q = [st], n = 0;
  while (q.length) { const nq = []; for (const s of q) { if (done(s)) { let d = 0, k = key(s); while (seen.get(k)) { d++; k = seen.get(k); } return d; } for (const m of moves(s)) { const t = apply(s, m), k = key(t); if (seen.has(k)) continue; seen.set(k, key(s)); nq.push(t); if (++n > limit) return null; } } q = nq; }
  return null;
}
function dfs(st, r, limit) {
  const seen = new Set(); let nodes = 0, best = null; const path = [];
  const go = s => { if (done(s)) return true; if (++nodes > limit) return false; const k = key(s); if (seen.has(k)) return false; seen.add(k);
    const ms = moves(s).map(m => [m, (m[3] ? 1 : 0) + r() * .9]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
    for (const m of ms) { path.push(m); if (go(apply(s, m))) return true; path.pop(); } return false; };
  return go(st) ? path.length : null;
}
function par(st, nc) {
  if (nc <= 5) { const b = bfs(st, 1500000); if (b != null) return b; }
  let best = null; for (let t = 0; t < 40; t++) { const d = dfs(st, rnd(t * 99 + 7), 200000); if (d != null && (best == null || d < best)) best = d; } return best;
}
function gen(nc, seed, minPar) {
  const r = rnd(seed);
  for (let t = 0; t < 400; t++) {
    const balls = []; for (let c = 0; c < nc; c++) for (let k = 0; k < CAP; k++) balls.push(c);
    shuffle(balls, r);
    const st = []; for (let i = 0; i < nc; i++) st.push(balls.slice(i * CAP, i * CAP + CAP)); st.push([], []);
    if (st.some(x => x.length === CAP && x.every(y => y === x[0]))) continue;
    // 맨 위 공들이 다 같은 색으로 이어지는 쉬운 판 빼기
    const p = par(st, nc); if (p == null || p < minPar) continue;
    return { st: st.map(x => x.join('')), par: p };
  }
  throw new Error('gen fail ' + nc);
}
const plan = [3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 7, 7, 7, 7, 7, 7, 7];
const minP = { 3: 5, 4: 8, 5: 11, 6: 14, 7: 17 };
const out = { stages: [], rush: { 4: [], 5: [], 6: [] } };
plan.forEach((nc, i) => { const g = gen(nc, 1000 + i * 7919, minP[nc] + Math.floor((plan.indexOf(nc) === i ? 0 : 1))); out.stages.push(Object.assign({ nc }, g)); process.stderr.write(`stage ${i + 1} ${nc}색 par ${g.par}\n`); });
for (const nc of [4, 5, 6]) for (let k = 0; k < 8; k++) { const g = gen(nc, 50000 + nc * 1000 + k * 37, minP[nc]); out.rush[nc].push(g); process.stderr.write(`rush ${nc} #${k} par ${g.par}\n`); }
console.log(JSON.stringify(out));
