// [D31-01] 싹쓸이 펜토미노 — 규칙 (그림 · 화면과 따로, 시험하기 쉽게)
//   · 조각: 펜토미노 12가지 F I L N P T U V W X Y Z (칸 5개짜리 전부)
//   · 12조각 한 세트를 섞어서 차례로 나눠 줌 (한 세트가 끝나야 같은 조각이 또 나옴 → 운이 덜 탐)
//   · 방향: 나올 때 뒤집힌 모양까지 무작위, 플레이어는 톡 쳐서 90도씩 돌림
window.PentoCore = (function () {
  'use strict';
  const LETTERS = 'FILNPTUVWXYZ';
  const SHAPES = {
    F: [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]], I: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], L: [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3]],
    N: [[1, 0], [1, 1], [0, 2], [1, 2], [0, 3]], P: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]], T: [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]],
    U: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]], V: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], W: [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]],
    X: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]], Y: [[1, 0], [0, 1], [1, 1], [1, 2], [1, 3]], Z: [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2]]
  };
  // 글자를 새길 칸 (원래 모양에서 몇 번째 칸)
  const LETTER_K = { F: 3, I: 0, L: 0, N: 0, P: 0, T: 1, U: 3, V: 0, W: 2, X: 2, Y: 2, Z: 2 };
  // 칸: {x,y,k} k = 원래 조각의 몇 번째 칸인지
  const base = ch => SHAPES[ch].map((p, k) => ({ x: p[0], y: p[1], k }));
  function norm(cs) { let mx = 99, my = 99; cs.forEach(c => { mx = Math.min(mx, c.x); my = Math.min(my, c.y); }); return cs.map(c => ({ x: c.x - mx, y: c.y - my, k: c.k })); }
  const rot = cs => norm(cs.map(c => ({ x: -c.y, y: c.x, k: c.k })));      // 시계 방향 90도
  const flip = cs => norm(cs.map(c => ({ x: -c.x, y: c.y, k: c.k })));
  const key = cs => cs.map(c => c.x + ',' + c.y).sort().join(';');
  const size = cs => { let w = 0, h = 0; cs.forEach(c => { w = Math.max(w, c.x + 1); h = Math.max(h, c.y + 1); }); return { w, h }; };
  // 돌려서 나오는 서로 다른 모양들 (1 · 2 · 4가지)
  function rots(cs) { const out = [], seen = {}; let a = cs; for (let i = 0; i < 4; i++) { const k = key(a); if (!seen[k]) { seen[k] = 1; out.push(a); } a = rot(a); } return out; }

  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // 판: N×N, 칸마다 null 또는 { id(조각 번호), ci(글자 번호), k }
  const empty = N => new Array(N * N).fill(null);
  function fits(b, N, cs, x, y) { for (let i = 0; i < cs.length; i++) { const X = x + cs[i].x, Y = y + cs[i].y; if (X < 0 || Y < 0 || X >= N || Y >= N || b[Y * N + X]) return false; } return true; }
  function canPlace(b, N, cs) { const z = size(cs); for (let y = 0; y <= N - z.h; y++) for (let x = 0; x <= N - z.w; x++) if (fits(b, N, cs, x, y)) return true; return false; }
  function canPlaceAny(b, N, cs) { return rots(cs).some(r => canPlace(b, N, r)); }
  // 놓으면 가득 차는 줄 (판은 안 바꿈)
  function fullLines(b, N, cs, x, y) {
    const add = {}; if (cs) cs.forEach(c => { add[(y + c.y) * N + x + c.x] = 1; });
    const rows = [], cols = [];
    for (let i = 0; i < N; i++) { let r = true, c = true; for (let j = 0; j < N; j++) { if (!b[i * N + j] && !add[i * N + j]) r = false; if (!b[j * N + i] && !add[j * N + i]) c = false; } if (r) rows.push(i); if (c) cols.push(i); }
    return { rows, cols };
  }
  function bag(R) { const a = LETTERS.split(''); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  // 새 조각 모양: 뒤집기 · 방향 무작위
  function spawn(ch, R) { let cs = base(ch); if (R() < .5) cs = flip(cs); const n = Math.floor(R() * 4); for (let i = 0; i < n; i++) cs = rot(cs); return cs; }
  return { LETTERS, SHAPES, LETTER_K, base, norm, rot, flip, key, size, rots, rng, empty, fits, canPlace, canPlaceAny, fullLines, bag, spawn };
})();
