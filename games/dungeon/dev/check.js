// [D58-06] 주루 던전 점검: 오늘의 시즌 판이 모두 풀리는지 · 규칙이 지켜지는지 · 난이도가 알맞은지 (화면 없이 logic.js 만 씀)
//   node games/dungeon/dev/check.js 20261228 30        2026-12-28 부터 30일치 「오늘의 시즌」(하루 8경기 + 도전 7경기) 판 점검
//   node games/dungeon/dev/check.js bots 60            봇 세 명이 60시즌씩 해 본 결과 (난이도를 고친 뒤 비교)
const L = require('../logic.js'), { N, WALL, BASE, DOOR } = L;

// ---------- 판 점검 ----------
//   정답 길(도구 없이)을 규칙대로 다시 걸어서 한 번도 아웃되지 않고 홈인하는지, 걷는 동안 수비수가 규칙을 어기지 않는지
function board(seed, w, hot) {
  const B = L.gen(seed, w, hot), bad = [], cnt = v => B.c.filter(q => q === v).length;
  if (cnt(BASE) !== 4 || new Set(B.b).size !== 4) bad.push('베이스가 4개가 아님');
  if (B.door ? cnt(DOOR) !== 2 : cnt(DOOR)) bad.push('문이 짝이 아님');
  if (B.items.some((k, i) => k && (B.c[i] === WALL || B.c[i] === BASE))) bad.push('아이템이 벽 · 베이스 위에 있음');
  if (B.par !== B.sol.length) bad.push('기준 걸음이 정답 길과 다름');
  const G = L.start(B, { tools: { slide: 0, ice: 0, dash: 0 } });
  B.sol.forEach((a, n) => {
    if (G.over) return bad.push(`정답 길이 ${n}걸음에서 끝나 버림`); const red = G.f.filter(f => f.it && !f.off).flatMap(f => f.it.cells), ev = L.act(G, a);
    if (ev[0].e === 'no') bad.push(`${n + 1}번째 걸음이 막힘 (${ev[0].why})`); if (G.outs) bad.push(`${n + 1}번째 걸음에서 아웃`);
    const on = G.f.filter(f => !f.off).map(f => f.i); if (new Set(on).size !== on.length) bad.push('수비수 둘이 같은 칸'); if (on.some(i => B.c[i] === WALL || B.c[i] === BASE)) bad.push('수비수가 벽 · 베이스 위');
    if (!G.over && ev.some(e => e.e === 'foes' && e.mv.some(m => !red.includes(m.to) && m.to !== m.from))) bad.push('수비수가 빨간 칸으로 알려 주지 않은 곳에 감');
  });
  if (G.over !== 1) bad.push('정답 길 끝에서 홈인이 아님'); return { bad: [...new Set(bad)], B };
}
function days(from, n) {
  let boards = 0, miss = 0, slow = 0; const out = Array.from({ length: 9 }, () => []), d = new Date(Math.floor(from / 10000), Math.floor(from / 100) % 100 - 1, from % 100);
  for (let k = 0; k < n; k++, d.setDate(d.getDate() + 1)) {
    const seed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
    for (let w = 1; w <= 8; w++) for (const hot of w > 1 ? [0, 1] : [0]) { const t = Date.now(), r = board(seed, w, hot); slow = Math.max(slow, Date.now() - t); boards++; if (!hot) out[w].push(r.B.hard); if (r.bad.length) { miss++; console.log(`✗ ${seed} ${w}경기${hot ? ' 도전' : ''}: ${r.bad.join(' · ')}`); } }
  }
  console.log(`${n}일 · 판 ${boards}개 · 문제 ${miss}개 · 가장 오래 걸린 판 ${slow}ms`);
  console.log('한 수 앞만 보는 봇의 평균 아웃 (1 → 8경기):', out.slice(1).map(a => (a.reduce((p, q) => p + q, 0) / a.length).toFixed(1)).join(' · ')); return miss;
}

// ---------- 봇으로 난이도 재기 ----------
//   e = 빨간 칸을 못 보고 움직일 확률, cap = 머릿속으로 몇 수까지 길을 찾아보는지 (0 이면 한 수 앞만)
function person(G, rnd, e, cap) {
  if (!cap) return L.kid(G, rnd, e, true); const wd = G.wd[G.next % 4], GO = [0, 1, 2, 3];
  if (rnd() < e) { const o = GO.filter(d => !L.peek(G, d).block).sort((a, b) => wd[L.peek(G, a).to] - wd[L.peek(G, b).to]); if (o.length) return { t: 'go', d: o[0] }; }
  const r = L.route(G, cap); if (r) return r.path[0];
  for (const t of ['ice', 'dash']) if (G.tools[t] > 0 && !G.dbl && !G.frz && rnd() < .5) { const h = L.copy(G); L.act(h, { t }); if (L.route(h, cap)) return { t }; }
  if (G.tools.slide > 0) { let b = null, bv = wd[G.p] - 1; for (const d of GO) { const h = L.copy(G), ev = L.act(h, { t: 'slide', d }); if (ev[0].e === 'no' || h.outs > G.outs) continue; const v = h.seg > G.seg || h.over === 1 ? -1 : wd[h.p]; if (v < bv) { bv = v; b = d; } } if (b != null) return { t: 'slide', d: b }; }
  return L.kid(G, rnd, 0, true);
}
function bots(n) {
  const CARD = ['dash', 'slide', 'ice', 'helm', 'lead', 'vault', 'guts', 'x', 'y', 'z'];      // x · y · z = 점수 카드처럼 길 찾기에 도움이 안 되는 것
  for (const [name, e, cap] of [['한 수 앞만 봄', .06, 0], ['조금 내다봄', .08, 40], ['잘 내다봄', .03, 200]]) {
    const end = new Array(10).fill(0); let steps = 0, par = 0;
    for (let s = 1; s <= n; s++) {
      const seed = 3000 + s, rnd = L.mk(seed * 77 + 5), R = {}, q = k => R[k] || 0; let w = 1;
      for (; w <= 8; w++) {
        const B = L.gen(seed, w), G = L.start(B, { tools: { slide: 2 + q('slide'), ice: 1 + q('ice'), dash: 1 + q('dash') }, sh: q('helm'), lead: q('lead'), vault: q('vault'), max: 3 + q('guts') });
        for (let t = 0; !G.over && t < 220; t++) L.act(G, person(G, rnd, e, cap)); steps += G.steps; par += B.par; if (G.over !== 1) break;
        const k = CARD.filter(() => rnd() < .4)[0] || 'x'; R[k] = q(k) + 1;
      }
      end[w]++;
    }
    console.log(`${name.padEnd(9)} 우승 ${(end[9] / n * 100).toFixed(0)}% · 끝난 경기 1~8: ${end.slice(1, 9).join(' ')} · 걸음/기준 ${(steps / par).toFixed(2)}`);
  }
}

const [a, b] = process.argv.slice(2);
if (a === 'bots') bots(+b || 60); else process.exitCode = days(+a || 20270101, +b || 30) ? 1 : 0;
