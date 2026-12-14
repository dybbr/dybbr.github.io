// [D42-03] 단계 검사 · 별 자리 정하기 (node games/roll/dev/check.js [번호…])
//   design.js 의 단계마다: ① 판자 없이 안 풀리는지 ② 판자 N개로 풀리는지(무작위 탐색) ③ 찾은 풀이 길에 별 3개 → ../levels.js 로 씀
const P = require('../phys.js'), D = require('./design.js'), fs = require('fs');
let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const only = process.argv.slice(2).map(Number), TRIES = +(process.env.TRIES || 40000);
const out = [];
D.forEach((lv, i) => {
  if (only.length && !only.includes(i + 1)) { out.push(lv); return; }
  const none = P.sim(lv, []);
  let wins = 0, best = null; const all = [];
  for (let k = 0; k < TRIES; k++) {
    const bs = []; for (let j = 0; j < lv.boards; j++) { const cx = 24 + rnd() * 312, cy = 50 + rnd() * 390, a = (rnd() - .5) * Math.PI * .95; bs.push(P.board(cx, cy, a).concat([6]).map((v, q) => q < 4 ? Math.round(v) : v)); }
    // 공 바로 옆 · 미트 안에는 판자를 못 놓음
    if (bs.some(s => near(s, lv.ball, 30) || near(s, lv.goal, 30) || [s[0], s[2]].some(x => x < 6 || x > 354) || [s[1], s[3]].some(y => y < 6 || y > 460))) continue;
    const r = P.sim(lv, bs);
    if (r.win) { wins++; if (all.length < 400) { let m = bs; for (let j = m.length - 1; j >= 0 && m.length > 1; j--) { const t2 = m.filter((_, q) => q !== j); if (P.sim(lv, t2).win) m = t2; } all.push({ bs: m, t: P.sim(lv, m).t }); } }
  }
  all.sort((a, b) => a.t - b.t); best = all[Math.floor(all.length * .4)] || null;  // 너무 돌아가지도, 너무 쉽지도 않은 풀이
  let st = lv.st, rate = wins / TRIES;
  if (best && !lv.st) {
    const r = P.sim(lv, best.bs, { path: true }), path = r.path, L = [0];
    for (let j = 1; j < path.length; j++) L.push(L[j - 1] + Math.hypot(path[j][0] - path[j - 1][0], path[j][1] - path[j - 1][1]));
    const tot = L[L.length - 1], at = f => path[L.findIndex(x => x >= tot * f)].map(Math.round);
    st = [at(.3), at(.55), at(.8)];
  }
  const sol = best ? best.bs.map(s => s.slice(0, 4)) : lv.sol;
  const chk = sol ? P.sim(Object.assign({}, lv, { st }), sol.map(s => s.concat([6]))) : {};
  const minB = all.length ? Math.min(...all.map(a => a.bs.length)) : '-';
  console.log(`${String(i + 1).padStart(2)} ${lv.n.padEnd(10)} 판자${lv.boards}(최소 ${minB}) 판자없이:${none.win ? '풀림!!' : none.why}  풀이율 ${(rate * 100).toFixed(3)}%  풀이 별 ${chk.stars}/3 ${chk.win ? 'OK' : 'NG'}`);
  out.push(Object.assign({}, lv, { st, sol }));
});
function near(s, p, d) { const dx = s[2] - s[0], dy = s[3] - s[1], L2 = dx * dx + dy * dy; let k = ((p[0] - s[0]) * dx + (p[1] - s[1]) * dy) / L2; k = Math.max(0, Math.min(1, k)); return Math.hypot(p[0] - s[0] - dx * k, p[1] - s[1] - dy * k) < d; }
if (process.env.WRITE) {
  const body = out.map(l => '    ' + JSON.stringify({ n: l.n, ball: l.ball, w: l.w, goal: l.goal, boards: l.boards, ink: l.ink || Math.round(l.boards * 104 * 1.8), st: l.st, sol: l.sol, tip: l.tip })).join(',\n');
  fs.writeFileSync(__dirname + '/../levels.js', `// [D42-03] 데굴데굴 미트 단계 — dev/check.js 가 dev/design.js 를 검사해서 만든 파일 (손으로 고치지 말고 design.js 를 고친 뒤 WRITE=1 node dev/check.js)\n//   ball 출발 · w 고정 벽([x1,y1,x2,y2,'b'=고무]) · goal 미트 · boards 판자 수 · ink 선 길이 · st 별(풀이 길 위) · sol 풀이(💡 힌트)\n(function (root) {\n  const L = [\n${body}\n  ];\n  root.ROLL_LEVELS = L; if (typeof module !== 'undefined') module.exports = L;\n})(typeof window !== 'undefined' ? window : globalThis);\n`);
  console.log('levels.js 씀');
}
