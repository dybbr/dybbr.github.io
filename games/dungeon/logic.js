// [D58-01] 주루 던전 규칙 (games/dungeon/logic.js) — 화면 없이 판 · 수비수 · 도구 · 점수만. 2D · 3D 화면과 봇 시험(dev/check.js)이 모두 이 파일을 씀
//   판 6×8칸. 내가 한 번 움직이면(한 턴) 수비수도 한 번 움직임. 수비수가 다음에 갈 칸은 늘 미리 정해져 있음(= 빨간 칸, f.it.cells)
//   · 턴이 끝날 때 빨간 칸에 서 있으면 아웃. 베이스 위는 언제나 세이프. 수비수가 서 있는 칸으로는 못 감
//   · 홈 → 1루 → 2루 → 3루 → 홈 = 1점 = 경기 승리. 한 경기에서 3아웃이면 시즌 끝
//   같은 씨앗이면 어느 기기에서나 같은 판이 나와야 하므로 난수는 mk() 만, 계산은 정수 · 사칙연산만 씀
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.DGL = make(); })(this, function () {
  'use strict';
  const W = 6, H = 8, N = W * H, UP = 0, RIGHT = 1, DOWN = 2, LEFT = 3;
  const FLOOR = 0, WALL = 1, WET = 2, DOOR = 3, BASE = 4;
  const X = i => i % W, Y = i => (i - i % W) / W, at = (x, y) => y * W + x;
  // 이웃 칸 (없으면 -1)
  const NB = Array.from({ length: N }, (_, i) => [Y(i) > 0 ? i - W : -1, X(i) < W - 1 ? i + 1 : -1, Y(i) < H - 1 ? i + W : -1, X(i) > 0 ? i - 1 : -1]);
  const mk = s => { s = s >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const mix = (a, b) => { let h = (a ^ Math.imul(b + 0x9e37, 0x85ebca6b)) >>> 0; h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35) >>> 0; h = Math.imul(h ^ (h >>> 13), 0x27d4eb2f) >>> 0; return (h ^ (h >>> 16)) >>> 0; };

  // ---------- 수비수 ----------
  //   dog 왔다 갔다 · rac 쫓아옴(두 번 움직이고 한 번 쉼) · cat 같은 줄에 서면 3칸 덮침 · rab 두 턴에 한 번 2칸 깡충 · cat2(포수) 세 턴에 한 번 송구 · boss 너구리 감독
  const KIND = {
    dog: { rest: 0 }, rac: { run: 2 }, cat: { len: 3 }, rab: {}, pit: { every: 3 }, boss: { run: 3 }
  };
  // f = { k 종류, i 지금 칸, h 처음 칸, d 방향, c 박자, off 밖으로 날아간 남은 턴, z 자는 중, it 다음에 할 일 { to, cells, t }, n 이 구간에서 아슬아슬을 준 적 }
  const line = (G, i, d, max, stop) => { const a = []; for (let j = NB[i][d], n = 0; j >= 0 && n < max && G.c[j] !== WALL && G.c[j] !== BASE && !(stop && stop(j)); j = NB[j][d], n++) a.push(j); return a; };

  // 모든 수비수의 다음 할 일을 정함 (순서대로 자리를 맡아 두 명이 같은 칸에 가지 않게)
  function plan(G) {
    const occ = G.occ, res = G.res; occ.fill(0); res.fill(0);
    for (const f of G.f) if (!f.off) occ[f.i] = 1;
    const free = j => j >= 0 && G.c[j] !== WALL && G.c[j] !== BASE && !occ[j] && !res[j], safe = G.c[G.p] === BASE;
    for (const f of G.f) {
      f.it = null; if (f.off || f.z || f.s || G.frz) continue;
      const it = think(G, f, free, safe); if (it) { f.it = it; if (it.to !== f.i) res[it.to] = 1; }
    }
  }
  // 가장 가까워지는 옆 칸 (긴 쪽을 먼저 줄임 → 움직임이 읽기 쉬움)
  function toward(G, f, goal, free) {
    const D = G.D[goal]; if (!D) return -1; const dx = X(goal) - X(f.i), dy = Y(goal) - Y(f.i), h = dx > 0 ? RIGHT : LEFT, v = dy > 0 ? DOWN : UP, o = Math.abs(dx) > Math.abs(dy) ? [h, v, (v + 2) % 4, (h + 2) % 4] : [v, h, (h + 2) % 4, (v + 2) % 4];
    let b = -1, bd = D[f.i]; for (const d of o) { const j = NB[f.i][d]; if (j >= 0 && D[j] < bd && (free(j) || (j === goal && j === G.p && !G.res[j]))) { bd = D[j]; b = d; } } return b;
  }
  function think(G, f, free, safe) {
    const step = d => ({ to: NB[f.i][d], cells: [NB[f.i][d]], t: 'go', d });
    const home = () => { if (f.i === f.h) return null; const d = toward(G, f, f.h, free); if (d < 0) return null; f.d = d; return step(d); };
    if (f.k === 'dog') { for (let k = 0; k < 2; k++) { if (free(NB[f.i][f.d])) return step(f.d); f.d = (f.d + 2) % 4; } return null; }
    if (f.k === 'pit') { f.c = (f.c + 1) % KIND.pit.every; if (f.c !== KIND.pit.every - 1) return null; return { to: f.i, cells: line(G, f.i, f.d, 9), t: 'ball', d: f.d }; }
    if (f.k === 'rac' || f.k === 'boss') {
      const K = KIND[f.k]; if (safe) { f.c = 0; return home(); }
      if (f.c >= K.run) { f.c = 0; if (f.k === 'rac') return null; const cs = []; for (let d = 0; d < 4; d++) for (const j of line(G, f.i, d, 2)) cs.push(j); return { to: f.i, cells: cs, t: 'roar', d: f.d }; }
      f.c++; const d = toward(G, f, G.p, free); if (d < 0) return null; f.d = d; return step(d);
    }
    if (f.k === 'cat') {
      if (f.c > 0) { f.c--; return null; } if (safe) return home();
      const dx = X(G.p) - X(f.i), dy = Y(G.p) - Y(f.i); if (dx && dy) return null; const d = dx > 0 ? RIGHT : dx < 0 ? LEFT : dy > 0 ? DOWN : UP; f.d = d;
      const L = line(G, f.i, d, KIND.cat.len, j => G.occ[j] || G.res[j]); if (!L.includes(G.p)) return null; f.c = 1; return { to: L[L.length - 1], cells: L, t: 'leap', d };
    }
    if (f.k === 'rab') {
      if (f.c > 0) { f.c--; return null; } const goal = safe ? f.h : G.p; if (goal === f.i) return null; const D = G.D[goal]; let b = -1, bd = 99, bj = -1;
      for (let d = 0; d < 4; d++) { const a = NB[f.i][d], j = a < 0 ? -1 : NB[a][d]; if (!free(j)) continue; const v = D[j]; if (v < bd) { bd = v; b = d; bj = j; } }
      if (b < 0 || (safe && bd >= D[f.i])) return null; f.d = b; f.c = 1; return { to: bj, cells: [bj], t: 'hop', d: b };
    }
    return null;
  }

  // ---------- 판 상태 ----------
  // 모든 칸 사이의 걸음 수 (벽 · 베이스는 수비수가 못 지나감. 베이스에서 나가는 길은 있음)
  function dists(c) {
    const D = [], q = new Int8Array(N);
    for (let s = 0; s < N; s++) {
      if (c[s] === WALL) { D.push(null); continue; }
      const a = new Uint8Array(N).fill(99); a[s] = 0; let h = 0, t = 0; q[t++] = s;
      while (h < t) { const i = q[h++]; if (i !== s && c[i] === BASE) continue; for (let d = 0; d < 4; d++) { const j = NB[i][d]; if (j >= 0 && c[j] !== WALL && a[j] === 99) { a[j] = a[i] + 1; q[t++] = j; } } }
      D.push(a);
    }
    return D;
  }
  // 내 걸음 수 (목표 칸까지. 젖은 바닥 · 문은 빼고 셈 → 길잡이 봇과 답 찾기의 어림값)
  function walk(c, goal, door) {
    const a = new Uint8Array(N).fill(99), q = [goal]; a[goal] = 0;
    for (let h = 0; h < q.length; h++) { const i = q[h]; for (let d = 0; d < 4; d++) { const j = NB[i][d]; if (j >= 0 && c[j] !== WALL && a[j] === 99) { a[j] = a[i] + 1; q.push(j); } } if (door && door.includes(i)) { const j = door[0] === i ? door[1] : door[0]; if (a[j] === 99) { a[j] = a[i]; q.push(j); } } }
    return a;
  }
  function start(B, o) {                                   // 판(B) → 새 경기 상태
    const G = { w: B.w, c: B.c, b: B.b, door: B.door, D: B.D, wd: B.wd, par: B.par, occ: new Uint8Array(N), res: new Uint8Array(N), p: B.b[0], at: 0, next: 1, steps: 0, turn: 0, outs: 0, max: 3, frz: 0, dbl: 0, sh: 0, vault: 0, lead: 0, iceT: 2, mag: 0, brave: 0,
      tools: { slide: 2, ice: 1, dash: 1 }, items: B.items.slice(), f: B.f.map(f => ({ ...f, h: f.i, h0: f.c, hd: f.d, off: 0, z: 0, s: 0, n: 0, it: null })), near: 0, gold: 0, ko: 0, over: 0, seg: 0 };
    if (o) Object.assign(G, o); for (let k = 0, n = G.nap || 0; k < G.f.length && n > 0; k++) { const f = G.f[(k + B.nap0) % G.f.length]; if (f.k !== 'boss') { f.z = 1; n--; } }
    plan(G); return G;
  }
  function copy(G) { return { ...G, f: G.f.map(f => ({ ...f })), occ: new Uint8Array(N), res: new Uint8Array(N), tools: { ...G.tools }, items: G.items.slice() }; }
  const foeAt = (G, i) => { for (const f of G.f) if (!f.off && f.i === i) return f; return null; };
  // 이 턴이 끝날 때 그 칸에 서 있으면 잡는 수비수들
  const danger = (G, i) => { if (G.frz || G.c[i] === BASE) return []; return G.f.filter(f => f.it && !f.off && f.it.cells.includes(i)); };
  const back = (G, i) => G.door ? (G.door[0] === i ? G.door[1] : G.door[1] === i ? G.door[0] : -1) : -1;

  // d 쪽으로 움직이면 어디에 서는지 (판은 그대로) → { path 지나는 칸, to, door, vault, block 막은 까닭 }
  function peek(G, d) {
    const n = NB[G.p][d]; if (n < 0) return { block: 'edge' };
    if (G.c[n] === WALL) { const m = NB[n][d]; if (G.vault > 0 && m >= 0 && G.c[m] !== WALL && !foeAt(G, m)) return { path: [m], to: m, vault: 1, over: n }; return { block: 'wall', cell: n }; }
    if (foeAt(G, n)) return { block: 'foe', cell: n };
    const path = [n]; let i = n; while (G.c[i] === WET) { const j = NB[i][d]; if (j < 0 || G.c[j] === WALL || foeAt(G, j)) break; path.push(i = j); }
    const r = { path, to: i, wet: path.length > 1 }; if (G.c[i] === DOOR) { const j = back(G, i); if (j >= 0 && !foeAt(G, j)) { r.door = [i, j]; r.to = j; } } return r;
  }
  // 슬라이딩: 벽 · 판 끝 · 베이스까지 쭉. 지나는 길의 수비수는 날려 버림
  function glide(G, d) {
    const path = [], hit = []; let i = G.p; for (let j = NB[i][d]; j >= 0 && G.c[j] !== WALL; j = NB[j][d]) { path.push(i = j); const f = foeAt(G, j); if (f && f.k === 'boss') { path.pop(); i = path.length ? path[path.length - 1] : G.p; hit.push(f); break; } if (f) hit.push(f); if (G.c[j] === BASE) break; }
    return path.length || hit.length ? { path, to: i, hit } : { block: 'wall' };
  }

  // ---------- 한 턴 ----------
  // a = { t:'go'|'slide', d } · { t:'wait' } · { t:'ice' } · { t:'dash' } → 일어난 일 목록(화면이 차례로 보여 줌). 못 하는 일이면 [{ e:'no', why }]
  function act(G, a) {
    if (G.over) return []; const ev = [];
    if (a.t === 'ice') { if (G.tools.ice < 1 || G.frz) return [{ e: 'no', why: 'tool' }]; G.tools.ice--; G.frz = G.iceT; plan(G); return [{ e: 'ice', n: G.frz }]; }
    if (a.t === 'dash') { if (G.tools.dash < 1 || G.dbl) return [{ e: 'no', why: 'tool' }]; G.tools.dash--; G.dbl = 1; return [{ e: 'dash' }]; }
    const was = danger(G, G.p), onb = G.c[G.p] === BASE; let m = null;
    if (a.t === 'go') { m = peek(G, a.d); if (m.block) return [{ e: 'no', why: m.block, d: a.d, cell: m.cell }]; if (m.vault) G.vault--; ev.push({ e: 'go', d: a.d, path: m.path, wet: m.wet, vault: m.vault, over: m.over, from: G.p }); if (m.door) ev.push({ e: 'door', from: m.door[0], to: m.door[1] }); }
    else if (a.t === 'slide') { if (G.tools.slide < 1) return [{ e: 'no', why: 'tool' }]; m = glide(G, a.d); if (m.block) return [{ e: 'no', why: 'wall', d: a.d }]; G.tools.slide--; for (const f of m.hit) knock(G, f); G.ko += m.hit.length; ev.push({ e: 'slide', d: a.d, path: m.path, from: G.p, hit: m.hit.map(f => G.f.indexOf(f)) }); }
    else ev.push({ e: 'wait' });
    G.steps++; if (m) { G.p = m.to; for (const j of m.path) take(G, j, ev); take(G, m.to, ev); }
    if (G.mag) for (let r = 1; r <= G.mag; r++) for (let j = 0; j < N; j++) if (G.items[j] && Math.abs(X(j) - X(G.p)) + Math.abs(Y(j) - Y(G.p)) === r) take(G, j, ev, 1);
    // 베이스
    if (G.c[G.p] === BASE && m) {
      const n = G.b.indexOf(G.p);
      if (n === G.next % 4) { G.at = n; G.next++; G.seg++; for (const f of G.f) { f.n = 0; if (f.k === 'boss') { f.s = 2; f.it = null; } } if (n === 0) { G.over = 1; ev.push({ e: 'home' }); return ev; } ev.push({ e: 'safe', n }); }
      else ev.push({ e: 'base', n });
    }
    // 아슬아슬: 빨간 칸에서 빠져나옴 (수비수마다 한 구간에 한 번)
    if (m && a.t === 'go' && !onb && was.length && !G.dbl) { let k = 0; for (const f of was) if (!f.n && !danger(G, G.p).includes(f)) { f.n = 1; k++; } if (k) { G.near += k; ev.push({ e: 'near', n: k }); if (G.brave && Math.floor(G.near / 3) > Math.floor((G.near - k) / 3)) { const g = ['slide', 'ice', 'dash'][Math.floor(G.near / 3 - 1) % 3]; G.tools[g]++; ev.push({ e: 'gift', k: g }); } } }
    if (G.dbl && a.t !== 'wait') { if (G.dbl === 1) { G.dbl = 2; ev.push({ e: 'free' }); return ev; } G.dbl = 0; } else if (G.dbl) G.dbl = 0;
    if (onb && m && G.c[G.p] !== BASE && G.lead) { G.frz = Math.max(G.frz, G.lead + 1); ev.push({ e: 'lead', n: G.lead }); }
    foes(G, ev); return ev;
  }
  function take(G, j, ev, pull) { const k = G.items[j]; if (!k) return; G.items[j] = ''; if (k === 'gold') G.gold++; else G.tools[k]++; ev.push({ e: 'item', k, i: j, pull }); }
  function knock(G, f) { f.it = null; if (f.k === 'boss') f.s = 2; else f.off = 5; }
  function foes(G, ev) {
    G.turn++;
    if (G.frz) { G.frz--; if (!G.frz) { plan(G); ev.push({ e: 'thaw' }); } else ev.push({ e: 'hold', n: G.frz }); return; }
    const hit = danger(G, G.p), mv = [];
    if (hit.length && G.sh > 0) { G.sh--; for (const f of hit) knock(G, f); ev.push({ e: 'shield', by: hit.map(f => G.f.indexOf(f)) }); }
    else if (hit.length) {
      G.outs++; const by = G.f.indexOf(hit[0]); ev.push({ e: 'foes', mv: G.f.map((f, k) => f.it && !f.off ? { k, t: f.it.t, from: f.i, to: f.it.to, cells: f.it.cells, d: f.it.d } : null).filter(Boolean), tag: by });
      if (G.outs >= G.max) { G.over = 2; ev.push({ e: 'out', by, last: 1 }); return; }
      G.p = G.b[G.at]; G.dbl = 0; for (const f of G.f) { f.i = f.h; f.c = f.h0; f.d = f.hd; f.off = 0; f.s = 0; f.n = 0; } plan(G); ev.push({ e: 'out', by, to: G.p }); return;
    }
    G.f.forEach((f, k) => {
      if (f.off) { if (--f.off === 0) { if (f.h === G.p || foeAt2(G, f)) f.off = 1; else { f.i = f.h; f.c = f.h0; f.d = f.hd; ev.push({ e: 'back', k }); } } return; }
      if (f.s) { f.s--; return; }
      if (f.it) { mv.push({ k, t: f.it.t, from: f.i, to: f.it.to, cells: f.it.cells, d: f.it.d }); f.i = f.it.to; }
    });
    if (mv.length) ev.push({ e: 'foes', mv }); plan(G);
  }
  const foeAt2 = (G, f) => G.f.some(o => o !== f && !o.off && (o.i === f.h || (o.it && o.it.to === f.h)));

  // 망원경: 내가 이 자리에 그대로 있으면 수비수가 다음다음에 갈 칸
  function foresee(G) { const g = copy(G); g.outs = -99; g.sh = 0; const p = g.p; foes(g, []); if (g.p !== p) return []; const s = new Set(); for (const f of g.f) if (f.it && !f.off) f.it.cells.forEach(i => s.add(i)); return [...s]; }

  // ---------- 답 찾기 (도구 없이 갈 수 있는지 · 기준 걸음) ----------
  const key = G => { let s = String.fromCharCode(G.p + 1); for (const f of G.f) s += String.fromCharCode(f.i + 1, f.d * 16 + f.c + 1 + f.s * 64 + f.off * 256); return s; };
  const GO = [{ t: 'go', d: 0 }, { t: 'go', d: 1 }, { t: 'go', d: 2 }, { t: 'go', d: 3 }, { t: 'wait' }];
  // 다음 베이스까지 아웃 없이 가는 가장 짧은 길. cap 을 넘으면 포기 → null
  function route(G0, cap) {
    const goal = G0.b[G0.next % 4], wd = G0.wd[G0.next % 4], s0 = wd[G0.p]; let n = 0;
    for (let slack = 0; slack <= 9; slack += slack < 3 ? 1 : 2) {
      let L = [{ g: G0, a: null, up: null }]; const seen = new Set([key(G0)]);
      for (let dep = 1; dep <= s0 + slack && L.length; dep++) {
        const M = [];
        for (const q of L) for (const a of GO) {
          if (a.t === 'wait' && dep + wd[q.g.p] > s0 + slack) continue; const g = copy(q.g), ev = act(g, a); if (ev[0].e === 'no' || g.outs > q.g.outs) continue;
          if (++n > cap) return null; if (g.over || g.seg > G0.seg) { const path = [a]; for (let u = q; u.a; u = u.up) path.unshift(u.a); return { g, path }; }
          if (dep + wd[g.p] > s0 + slack) continue; const k = key(g); if (seen.has(k)) continue; seen.add(k); M.push({ g, a, up: q });
        }
        L = M;
      }
    }
    return null;
  }
  //   한 바퀴 전체의 답. slack 이 있으면 어느 베이스에서든(수비수가 제자리로 돌아간 뒤 새로 출발해도) 곧장 가는 길보다 slack 걸음 안에 갈 수 있는 판만 통과
  function solve(B, slack) {
    const no = { tools: { slide: 0, ice: 0, dash: 0 } }; let G = start(B, no), path = [];
    if (slack != null) for (let s = 0; s < 4; s++) { const g = start(B, { ...no, p: B.b[s], at: s, next: s + 1 }), r = route(g, 3000); if (!r || r.path.length > B.wd[(s + 1) % 4][B.b[s]] + slack) return null; }
    for (let s = 0; s < 4; s++) { const r = route(G, 6000); if (!r) return null; path = path.concat(r.path); G = r.g; } return path;
  }

  // ---------- 봇 (난이도 재기) ----------
  //   한 수 앞만 보는 어린이: 빨간 칸은 대체로 피하고(e = 못 볼 확률) 베이스에 가까워지는 쪽으로 감
  function kid(G, rnd, e, tools) {
    const wd = G.wd[G.next % 4], red = i => danger(G, i).length > 0; let best = null, bv = 1e9;
    for (let d = 0; d < 4; d++) { const m = peek(G, d); if (m.block) continue; if (red(m.to) && rnd() >= e) continue; const v = wd[m.to] + rnd() * 1.4; if (v < bv) { bv = v; best = { t: 'go', d }; } }
    if (!red(G.p)) { const v = wd[G.p] + (G.c[G.p] === BASE ? .8 : 1.1) + rnd() * 1.4; if (v < bv) { bv = v; best = { t: 'wait' }; } }
    if (!best && tools) { if (G.tools.ice > 0 && rnd() < .7) return { t: 'ice' }; if (G.tools.slide > 0 && rnd() < .7) { const o = [0, 1, 2, 3].map(d => ({ d, m: glide(G, d) })).filter(q => !q.m.block && !danger(G, q.m.to).some(f => !q.m.hit.includes(f))); if (o.length) return { t: 'slide', d: o[Math.floor(rnd() * o.length)].d }; } if (G.tools.dash > 0 && !G.dbl) return { t: 'dash' }; }
    return best || { t: 'wait' };
  }
  // 여러 번 시켜 보고 한 바퀴에 평균 몇 번 아웃되는지
  function trial(B, n, seed, e) {
    let o = 0; const rnd = mk(seed); for (let k = 0; k < n; k++) { const G = start(B, { max: 99, tools: { slide: 0, ice: 0, dash: 0 } }); for (let t = 0; t < 140 && !G.over && G.outs < 6; t++) act(G, kid(G, rnd, e)); o += G.outs; } return o / n;
  }

  // ---------- 판 만들기 ----------
  //   f: 나올 수 있는 수비수 묶음 · wall 벽 수 · wet 젖은 칸 · door 문 · out 한 수 앞만 보는 봇의 평균 아웃(난이도) 범위 · slack 곧장 가는 길보다 더 걸어도 되는 걸음
  //   plus: 🔥 도전 경기에서 한 명 더 나올 수 있는 수비수 (1경기는 도전 없음)
  const LV = [null,
    { f: [['dog', 'dog'], ['dog', 'dog', 'dog']], wall: [7, 9], wet: 0, door: 0, out: [.1, .6], slack: 2 },
    { f: [['rac', 'dog'], ['rac', 'dog', 'dog']], plus: ['rac', 'dog'], wall: [7, 9], wet: 0, door: 0, out: [.35, 1], slack: 3 },
    { f: [['cat', 'cat', 'dog'], ['cat', 'dog', 'dog'], ['cat', 'cat', 'rac']], plus: ['rac', 'cat'], wall: [6, 8], wet: 4, door: 0, out: [.6, 1.3], slack: 3 },
    { f: [['rac', 'cat', 'dog'], ['rac', 'cat', 'cat'], ['rac', 'rac', 'dog']], plus: ['rac', 'cat', 'dog'], wall: [6, 9], wet: 5, door: 0, out: [.9, 1.7], slack: 4 },
    { f: [['rab', 'dog', 'dog', 'cat'], ['rab', 'rab', 'dog'], ['rab', 'rab', 'cat']], plus: ['rac', 'cat', 'rab'], wall: [7, 9], wet: 0, door: 1, out: [1.2, 2.1], slack: 5 },
    { f: [['pit', 'pit', 'rac', 'dog'], ['pit', 'rab', 'dog', 'cat'], ['pit', 'pit', 'cat', 'dog']], plus: ['rac', 'rab', 'pit'], wall: [6, 9], wet: 0, door: 1, out: [1.6, 2.6], slack: 6 },
    { f: [['rac', 'cat', 'rab', 'dog', 'pit'], ['rac', 'rac', 'pit', 'dog'], ['rac', 'rab', 'rab', 'pit']], plus: ['rac', 'cat', 'rab'], wall: [6, 8], wet: 3, door: 1, out: [2, 3.2], slack: 7 },
    { f: [['boss', 'dog', 'pit', 'cat'], ['boss', 'rac', 'dog', 'pit'], ['boss', 'rab', 'pit', 'dog']], plus: ['rac', 'cat', 'rab'], wall: [6, 8], wet: 3, door: 1, out: [2.4, 4], slack: 8 }];
  function draft(r, L, w, hot) {
    const int = (a, b) => a + Math.floor(r() * (b - a + 1)), pick = a => a[Math.floor(r() * a.length)], c = new Uint8Array(N);
    const b = [at(int(2, 3), 7), at(int(4, 5), int(3, 5)), at(int(1, 4), int(0, 1)), at(int(0, 1), int(2, 5))]; b.forEach(i => { c[i] = BASE; });
    const near = i => b.some(j => NB[j].includes(i)), open = () => { let s = -1; for (let i = 0; i < N; i++) if (c[i] !== WALL) { s = i; break; } const v = new Uint8Array(N), q = [s]; v[s] = 1; for (let h = 0; h < q.length; h++) for (const j of NB[q[h]]) if (j >= 0 && !v[j] && c[j] !== WALL) { v[j] = 1; q.push(j); } let n = 0; for (let i = 0; i < N; i++) if (c[i] !== WALL) n++; return q.length === n; };
    // 벽: 절반쯤은 좌우 대칭 (그린 듯한 모양)
    const sym = r() < .6, want = int(L.wall[0], L.wall[1]); let n = 0;
    for (let t = 0; t < 120 && n < want; t++) {
      const i = int(0, N - 1), g = sym && n + 1 < want ? [i, at(W - 1 - X(i), Y(i))] : [i]; if (g.some(j => c[j] !== FLOOR) || g[0] === g[1]) continue;
      if (g.some(j => near(j) && r() < .7)) continue; g.forEach(j => { c[j] = WALL; });
      const big = g.some(j => [[0, 1], [1, 2], [2, 3], [3, 0]].some(([p, q]) => { const u = NB[j][p], v = NB[j][q]; return u >= 0 && v >= 0 && c[u] === WALL && c[v] === WALL && c[NB[u][q]] === WALL; }));
      if (big || !open() || b.some(j => NB[j].filter(k => k >= 0 && c[k] !== WALL).length < 2)) { g.forEach(j => { c[j] = FLOOR; }); continue; } n += g.length;
    }
    if (n < L.wall[0]) return null;
    const floor = f => { const a = []; for (let i = 0; i < N; i++) if (c[i] === FLOOR && (!f || f(i))) a.push(i); return a; }, far = (i, j) => Math.abs(X(i) - X(j)) + Math.abs(Y(i) - Y(j));
    // 젖은 바닥 (2~3칸씩 이어서)
    for (let k = 0, t = 0; k < L.wet && t < 40; t++) { const i = pick(floor(j => !near(j))), d = int(0, 3); for (let j = i, m = 0; m < 3 && k < L.wet && j >= 0 && c[j] === FLOOR; j = NB[j][d], m++) { c[j] = WET; k++; } }
    let door = null; if (L.door) { const a = pick(floor(i => !near(i))), z = pick(floor(i => !near(i) && far(i, a) >= 5)); if (a == null || z == null) return null; door = [a, z]; c[a] = c[z] = DOOR; }
    // 수비수
    const f = [], used = new Set(), okF = i => !used.has(i) && far(i, b[0]) >= 3 && !near(i);
    const team = pick(L.f).slice(); for (let k = 0; hot && k < (w < 4 ? 1 : 2) && team.length < 6; k++) team.push(pick(L.plus));
    for (const k of team) {
      let g = null;
      if (k === 'dog') { const a = []; for (const i of floor(okF)) for (const d of [UP, RIGHT]) { let m = 1; for (const q of [d, d + 2]) for (let j = NB[i][q]; j >= 0 && (c[j] === FLOOR || c[j] === WET); j = NB[j][q]) m++; if (m >= 3) a.push({ i, d: r() < .5 ? d : d + 2, m }); } if (a.length) { g = pick(a); if (g.m < 4) g = pick(a); } }
      else if (k === 'pit') { const a = []; for (const i of floor(okF)) for (let d = 0; d < 4; d++) { let m = 0; for (let j = NB[i][d]; j >= 0 && c[j] !== WALL && c[j] !== BASE; j = NB[j][d]) m++; if (m >= 4 && (NB[i][(d + 2) % 4] < 0 || c[NB[i][(d + 2) % 4]] === WALL)) a.push({ i, d }); } if (a.length) g = pick(a); }
      else { const a = floor(i => okF(i) && (k !== 'boss' || far(i, b[0]) >= 5)); if (a.length) g = { i: pick(a), d: int(0, 3) }; }
      if (!g) return null; used.add(g.i); f.push({ k, i: g.i, d: g.d % 4, c: k === 'pit' ? int(0, 2) : 0 });
    }
    // 아이템: 금공은 벽 구석 · 수비수 가까이처럼 조금 돌아가야 하는 곳, 도구 하나
    const items = new Array(N).fill(''), wd = b.map(j => walk(c, j, door)), dtr = i => { let m = 99; for (let s = 0; s < 4; s++) m = Math.min(m, wd[s][i] + wd[(s + 1) % 4][i] - wd[(s + 1) % 4][b[s]]); return m; };
    const spots = floor(i => !used.has(i) && !near(i)).map(i => ({ i, v: dtr(i) + r() * 1.5 })).sort((p, q) => q.v - p.v); for (let k = 0; k < (w < 3 ? 2 : 3) && spots.length; k++) items[spots.splice(Math.floor(r() * Math.min(5, spots.length)), 1)[0].i] = 'gold'; if (spots.length) items[spots.splice(Math.floor(r() * spots.length), 1)[0].i] = pick(['slide', 'ice', 'dash']);
    return { w, c, b, door, f, items, wd, D: dists(c), par: 0, nap0: int(0, 5) };
  }
  const rig = B => Object.assign(B, { D: dists(B.c), wd: B.b.map(j => walk(B.c, j, B.door)) });      // 손으로 만든 판(첫 연습)에 거리 표를 붙임
  // 씨앗 + 몇 경기(+ 도전) → 판. 풀 수 있고(도구 없이) 난이도가 알맞은 것이 나올 때까지 다시 만듦
  function gen(seed, w, hot, tries) {
    const L = LV[w], r = mk(mix(seed, w * 7919 + (hot ? 131 : 0))), lo = L.out[0] * (hot ? 1.5 : 1), hi = L.out[1] * (hot ? 2 : 1), sl = L.slack + (hot ? 3 : 0); let best = null, be = 1e9;
    for (let t = 0; t < (tries || 60); t++) {
      const B = draft(r, L, w, hot); if (!B) continue; const q = trial(B, 10, 1 + t, .02), e = q < lo ? lo - q : q > hi ? q - hi : 0; if (e >= be) continue;
      const s = solve(B, sl); if (!s) continue; B.par = s.length; B.sol = s; B.hard = q; B.hot = hot ? 1 : 0; best = B; be = e; if (!e) break;
    }
    return best || gen(mix(seed, 1), w, hot, 200);
  }

  return { rig, W, H, N, NB, X, Y, at, FLOOR, WALL, WET, DOOR, BASE, KIND, LV, mk, mix, gen, draft, solve, route, trial, kid, start, copy, act, plan, peek, glide, danger, foresee, foeAt, key };
});
