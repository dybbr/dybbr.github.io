// [D45-01] 틀린 그림 찾기 — 그림 엔진 (games/spot/scene.js)
//   그림은 새로 그리지 않고 다른 게임의 그림(부캉이 · 너구리 · 강아지 · 고양이 · 토끼 · 야구 물건 · 구장 배경)을
//   그대로 불러와 코드로 장면을 짜 맞춤. 틀린 곳도 코드로 만듦: 숨기기 · 바꾸기 · 색 바꾸기 · 뒤집기 · 크기 · 더하기 · 전광판 숫자 · 깃발 한 칸
//   만든 틀린 곳은 두 그림을 실제로 그려 비교해서 "눈에 보이게 달라진 것"만 고름 (가려져 안 보이는 것은 버림)
//   쓰는 법: SPOT.scene(stage) → 장면, await SPOT.load(장면), SPOT.diffs(장면, 씨앗, 개수, 단계) → { b: 바뀐 장면, regs: 틀린 곳 }, SPOT.draw(ctx, 장면)
//   [D45-05] 🎨 일러스트 그림(CH 의 ill 장 · STAGES 의 ill)은 illu.js 가 그림 — 여기는 목록 · 차례(ORDER)만
//   게임(games/spot)과 시안(games/retro/spot.html)이 함께 씀 — 둘 다 games/ 아래 한 단계라서 그림 주소 ../xxx 가 같음
(function () {
  'use strict';
  const W = 720, H = 480;
  const mkRnd = s => { s = s >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const pick = (a, r) => a[Math.floor(r() * a.length)];
  const rng = (a, b, r) => a + (b - a) * r();

  // ---------- 그림 목록 ----------
  //   s: 파일, r: 큰 그림판 안 자리 [x, y, w, h], g: 서로 바꿔 끼울 무리, nf: 뒤집어도 티 안 남, nh: 색 바꾸기 안 함, k: c 캐릭터 · i 물건
  const CR = '../crossing/assets/', BK = '../bubble/assets/bk/', CA = '../catch/assets/', BR = '../brick/assets/', BI = '../blocks/assets/items/', BM = '../blocks/assets/mascot/', NB = '../numbase/assets/', STL = '../steal/assets/rivals.webp', DP = '../dash/assets/props.webp', DM = '../dash/assets/mascot.webp';
  const SPR = {
    // 부캉이 (표정 · 자세 무리 bk — 서 있는 그림끼리 바꿔 끼움)
    bkIdle: { s: CR + 'bk-idle.webp', g: 'bk', k: 'c' }, bkCheer: { s: CR + 'bk-cheer.webp', g: 'bk', k: 'c' }, bkHit: { s: CR + 'bk-hit.webp', g: 'bk', k: 'c' },
    bkMega: { s: CR + 'bk-mega.webp', g: 'bk', k: 'c' }, bkSad: { s: CR + 'bk-sad.webp', g: 'bk', k: 'c' }, bkWin: { s: CR + 'bk-win.webp', g: 'bk', k: 'c' },
    bkSide: { s: CR + 'bk-side.webp', g: 'bk2', k: 'c' }, bkBack: { s: CR + 'bk-back.webp', g: 'bk2', k: 'c' },
    bkThrow: { s: BK + 'throw.webp', g: 'bk', k: 'c' }, bkWindup: { s: BK + 'windup.webp', g: 'bk', k: 'c' }, bkSurp: { s: BK + 'surprise.webp', g: 'bk', k: 'c' },
    bkCatch: { s: CA + 'bk-catch.webp', g: 'bk', k: 'c' }, bkOuch: { s: CA + 'bk-ouch.webp', g: 'bk', k: 'c' }, bkPeek: { s: CA + 'bk-peek.webp', g: 'bk', k: 'c' },
    bkSwing: { s: BR + 'bk-swing.webp', g: 'bk3', k: 'c' }, bkHold: { s: BR + 'bk-hold.webp', g: 'bk3', k: 'c' }, bkHeart: { s: BM + 'heart.webp', g: 'bk', k: 'c' }, bkHorn: { s: BM + 'megaphone.webp', g: 'bk', k: 'c' },
    bkThink: { s: '../pzkit/assets/bk-think.webp', g: 'bk', k: 'c' },
    bkRun: { s: DM, r: [0, 0, 358, 418], g: 'bkr', k: 'c' }, bkRun2: { s: DM, r: [1028, 0, 360, 417], g: 'bkr', k: 'c' }, bkJump: { s: DM, r: [717, 422, 335, 441], g: 'bkr', k: 'c' },
    bkSlide: { s: DM, r: [0, 872, 420, 294], g: 'bks', k: 'c' }, bkDive: { s: DM, r: [424, 872, 509, 274], g: 'bks', k: 'c' },
    // 너구리 투수
    racIdle: { s: NB + 'rac-idle.webp', g: 'rac', k: 'c' }, racLaugh: { s: NB + 'rac-laugh.webp', g: 'rac', k: 'c' }, racShock: { s: NB + 'rac-shock.webp', g: 'rac', k: 'c' },
    // 상대 팀 (강아지 · 고양이 · 토끼)
    pup0: { s: STL, r: [0, 0, 350, 414], g: 'rv', k: 'c' }, pup2: { s: STL, r: [677, 0, 330, 387], g: 'rv', k: 'c' }, pup4: { s: STL, r: [1364, 0, 321, 399], g: 'rv', k: 'c' },
    cat0: { s: STL, r: [0, 418, 357, 407], g: 'rv', k: 'c' }, cat2: { s: STL, r: [692, 418, 351, 390], g: 'rv', k: 'c' }, cat4: { s: STL, r: [1406, 418, 331, 401], g: 'rv', k: 'c' },
    rab0: { s: STL, r: [355, 830, 319, 436], g: 'rv', k: 'c' }, rab2: { s: STL, r: [991, 830, 317, 420], g: 'rv', k: 'c' }, rab4: { s: STL, r: [1640, 830, 319, 431], g: 'rv', k: 'c' },
    catcher: { s: STL, r: [324, 1270, 355, 430], g: 'rvf', k: 'c' }, fielder: { s: STL, r: [683, 1270, 327, 390], g: 'rvf', k: 'c' }, tagger: { s: STL, r: [1014, 1270, 350, 330], g: 'rvf', k: 'c' },
    // 야구 물건
    ball: { s: BI + 'ball.webp', g: 'ball', k: 'i', nf: 1, nh: 1 }, gold: { s: BI + 'goldball.webp', g: 'ball', k: 'i', nf: 1 }, iron: { s: CA + 'iron.webp', g: 'ball', k: 'i', nf: 1, nh: 1 },
    bomb: { s: CA + 'bomb.webp', g: 'ball2', k: 'i' }, fire: { s: CA + 'fire.webp', g: 'ball2', k: 'i' },
    bat: { s: BI + 'bat.webp', g: 'bat', k: 'i' }, cap: { s: BI + 'cap.webp', g: 'hat', k: 'i' }, helmet: { s: BI + 'helmet.webp', g: 'hat', k: 'i' },
    glove: { s: BI + 'glove.webp', g: 'glv', k: 'i' }, glove0: { s: CA + 'glove0.webp', g: 'glv', k: 'i' }, glove1: { s: CA + 'glove1.webp', g: 'glv', k: 'i' },
    mitt0: { s: CA + 'mitt0.webp', g: 'mitt', k: 'i', nf: 1 }, mitt1: { s: CA + 'mitt1.webp', g: 'mitt', k: 'i', nf: 1 },
    medal: { s: BI + 'medal.webp', g: 'prize', k: 'i', nf: 1 }, trophy: { s: BI + 'trophy.webp', g: 'prize', k: 'i', nf: 1 },
    mega: { s: BI + 'megaphone.webp', g: 'mega', k: 'i' }, plate: { s: BI + 'plate.webp', g: 'base', k: 'i', nf: 1, nh: 1 }, base: { s: CR + 'base.webp', g: 'base', k: 'i', nf: 1, nh: 1 },
    clock: { s: CA + 'clock.webp', g: 'clk', k: 'i' }, cart: { s: CR + 'cart.webp', g: 'cart', k: 'i' },
    bucket: { s: DP, r: [275, 0, 204, 260], g: 'box', k: 'i' }, cooler: { s: DP, r: [483, 0, 312, 280], g: 'box', k: 'i' }, bag: { s: DP, r: [339, 284, 290, 250], g: 'box', k: 'i' },
    batrack: { s: DP, r: [0, 284, 335, 380], g: 'rack', k: 'i' }, machine: { s: DP, r: [0, 668, 265, 320], g: 'rack', k: 'i' }, hurdle: { s: DP, r: [799, 0, 387, 180], g: 'hurdle', k: 'i', nf: 1 },
    magnet: { s: DP, r: [1141, 284, 133, 150], g: 'tiny', k: 'i' }, bolt: { s: DP, r: [1278, 284, 111, 170], g: 'tiny', k: 'i' }
  };
  // 무리 안에서 바꿔 끼울 짝
  const GROUP = {};
  Object.keys(SPR).forEach(k => { const g = SPR[k].g; (GROUP[g] = GROUP[g] || []).push(k); });

  // ---------- 배경 ----------
  //   L: 층 [파일, 원본 자르기 x, y, w, h, 그릴 자리 y, h] (그릴 자리 x는 늘 0~720), hz: 땅이 시작하는 높이, dk: 어두운 그림(장식 색 밝게)
  const BG = {
    day: { L: [['../bubble/assets/bg/day.jpg', 0, 780, 1080, 720]], hz: 250 },
    day2: { L: [['../bubble/assets/bg/day.jpg', 0, 900, 1080, 720]], hz: 205 },
    out: { L: [['../catch/assets/a-bg-w.jpg', 120, 0, 1128, 752]], hz: 150 },
    out2: { L: [['../catch/assets/a-bg-w.jpg', 0, 30, 1080, 720]], hz: 125 },
    night3: { L: [['../blocks/assets/bg_w.jpg', 0, 0, 1530, 1020]], hz: 300, dk: 1 },
    plateN: { L: [['../catch/assets/b-bg-w.jpg', 120, 0, 1128, 752]], hz: 230, dk: 1 },
    night: { L: [['../bubble/assets/bg/night_w.jpg', 120, 0, 1357, 905]], hz: 335, dk: 1 },
    night2: { L: [['../blocks/assets/bg_w.jpg', 200, 30, 1530, 1020]], hz: 310, dk: 1 },
    nightP: { L: [['../bubble/assets/bg/night.jpg', 0, 1000, 1080, 720]], hz: 255, dk: 1 },
    fwW: { L: [['../homerun/assets/result_w.webp', 120, 0, 1357, 905]], hz: 335, dk: 1 },
    fwP: { L: [['../bubble/assets/bg/fireworks.jpg', 0, 380, 1080, 720]], hz: 330, dk: 1 },
    fwP2: { L: [['../bubble/assets/bg/fireworks.jpg', 0, 1000, 1080, 720]], hz: 245, dk: 1 },
    sunset: { L: [['../bubble/assets/bg/sunset.jpg', 0, 760, 1080, 720]], hz: 330 },
    sunset2: { L: [['../bubble/assets/bg/sunset.jpg', 0, 1110, 1080, 720]], hz: 245 },
    sunset3: { L: [['../brick/assets/bg-sunset.jpg', 0, 690, 752, 501]], hz: 300 },
    dusk: { L: [['../hr3d/assets/sky_dusk.jpg', 300, 0, 936, 400, 0, 300], ['../pento/assets/grass.jpg', 0, 0, 1280, 320, 300, 180]], hz: 300 },
    arcade: { L: [['../catch/assets/c-bg-w.jpg', 120, 0, 1128, 752]], hz: 280, dk: 1 },
    arcade2: { L: [['../bubble/assets/bg/arcade.jpg', 0, 560, 810, 540]], hz: 270, dk: 1 },
    walnut: { L: [['../pento/assets/walnut.jpg', 0, 0, 1024, 683]], hz: 0, dk: 1 },
    maple: { L: [['../pento/assets/maple.jpg', 0, 0, 512, 341]], hz: 0 },
    felt: { L: [['../pento/assets/felt.jpg', 0, 0, 512, 341]], hz: 0, dk: 1 },
    tray: { L: [['../pento/assets/tray.jpg', 0, 0, 512, 341]], hz: 0 }
  };

  // ---------- 그림 불러오기 ----------
  const IMG = {}, IV = {}, FR = {};
  function img(src) {
    if (!IMG[src]) IMG[src] = new Promise(res => { const i = new Image(); i.decoding = 'async'; i.onload = () => { IV[src] = i; res(i); }; i.onerror = () => res(null); i.src = src; });
    return IMG[src];
  }
  // 그림 한 장(큰 그림판이면 그 칸)을 작게 줄여 캔버스로 + 실제 그림이 있는 테두리(투명 빼고)
  async function frame(key) {
    if (FR[key]) return FR[key];
    const d = SPR[key], i = await img(d.s); if (!i) return null;
    const r = d.r || [0, 0, i.naturalWidth, i.naturalHeight], sc = Math.min(1, 300 / r[3]);
    const c = document.createElement('canvas'); c.width = Math.round(r[2] * sc); c.height = Math.round(r[3] * sc);
    const g = c.getContext('2d'); g.drawImage(i, r[0], r[1], r[2], r[3], 0, 0, c.width, c.height);
    let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
    try { const p = g.getImageData(0, 0, c.width, c.height).data;
      for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) if (p[(y * c.width + x) * 4 + 3] > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    } catch (e) { x0 = 0; y0 = 0; x1 = c.width; y1 = c.height; }
    if (x1 <= x0) { x0 = 0; y0 = 0; x1 = c.width; y1 = c.height; }
    FR[key] = { c, ar: c.width / c.height, tb: [x0 / c.width, y0 / c.height, (x1 + 2) / c.width, (y1 + 2) / c.height], hue: {} };
    return FR[key];
  }
  // 색 바꾼 그림 (CSS hue-rotate 와 같은 셈, 한 번 만들면 보관)
  function hued(f, deg) {
    if (!deg) return f.c; if (f.hue[deg]) return f.hue[deg];
    const c = document.createElement('canvas'); c.width = f.c.width; c.height = f.c.height; const g = c.getContext('2d'); g.drawImage(f.c, 0, 0);
    try {
      const im = g.getImageData(0, 0, c.width, c.height), p = im.data, a = deg * Math.PI / 180, co = Math.cos(a), si = Math.sin(a);
      const m = [.213 + co * .787 - si * .213, .715 - co * .715 - si * .715, .072 - co * .072 + si * .928, .213 - co * .213 + si * .143, .715 + co * .285 + si * .14, .072 - co * .072 - si * .283, .213 - co * .213 - si * .787, .715 - co * .715 + si * .715, .072 + co * .928 + si * .072];
      for (let i = 0; i < p.length; i += 4) { const r = p[i], gg = p[i + 1], b = p[i + 2]; p[i] = r * m[0] + gg * m[1] + b * m[2]; p[i + 1] = r * m[3] + gg * m[4] + b * m[5]; p[i + 2] = r * m[6] + gg * m[7] + b * m[8]; }
      g.putImageData(im, 0, 0);
    } catch (e) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'hsla(' + deg + ',90%,50%,.45)'; g.fillRect(0, 0, c.width, c.height); }
    return (f.hue[deg] = c);
  }
  // 장면에 필요한 그림을 모두 불러옴
  async function load(sc) {
    const keys = new Set(); (sc.o || []).forEach(o => { if (o.t === 's') { keys.add(o.k); (GROUP[SPR[o.k].g] || []).forEach(k => keys.add(k)); } });
    (sc.extra || []).forEach(k => keys.add(k));
    await Promise.all([...(BG[sc.bg] ? BG[sc.bg].L.map(l => img(l[0])) : []), ...[...keys].map(frame)]);
  }

  // ---------- 장식 (코드로 그림) ----------
  const COL = ['#ff3b6b', '#ffd23f', '#38e8ff', '#3fe07a', '#a77bff', '#ff8a1f', '#ffffff', '#3a8de0'];
  const otherCol = (c, r) => { const a = COL.filter(x => x !== c && !(c === '#ffffff' && x === '#ffd23f')); return pick(a, r); };
  const SEG = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
  function digit(g, n, x, y, s, c) {
    const L = s * .55, T = s * .14, sg = SEG[n % 10];
    const seg = { a: [x + T, y, L, T], b: [x + L + T, y + T, T, L], c: [x + L + T, y + L + T * 2, T, L], d: [x + T, y + (L + T) * 2, L, T], e: [x, y + L + T * 2, T, L], f: [x, y + T, T, L], g: [x + T, y + L + T, L, T] };
    g.fillStyle = c; for (const k of sg) { const q = seg[k]; g.fillRect(q[0], q[1], q[2], q[3]); }
  }
  function star(g, x, y, s, c) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? s * .42 : s; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.fill(); g.strokeStyle = '#0004'; g.lineWidth = 2; g.stroke(); }
  function heart(g, x, y, s, c) { g.fillStyle = c; g.beginPath(); g.moveTo(x, y + s * .9); g.bezierCurveTo(x - s * 1.3, y, x - s * .7, y - s * .9, x, y - s * .3); g.bezierCurveTo(x + s * .7, y - s * .9, x + s * 1.3, y, x, y + s * .9); g.fill(); g.fillStyle = '#ffffff66'; g.beginPath(); g.arc(x - s * .4, y - s * .25, s * .18, 0, 7); g.fill(); }
  const DECO = {
    cloud(g, o) { const s = o.s; g.fillStyle = o.c || '#ffffff'; g.globalAlpha = .92; [[0, 0, .5], [-.45, .12, .36], [.45, .12, .38], [.2, -.2, .36], [-.2, -.15, .32]].forEach(q => { g.beginPath(); g.arc(o.x + q[0] * s, o.y + q[1] * s, q[2] * s, 0, 7); g.fill(); }); g.globalAlpha = 1; },
    star(g, o) { star(g, o.x, o.y, o.s, o.c); },
    heart(g, o) { heart(g, o.x, o.y, o.s, o.c); },
    balloon(g, o) { const s = o.s; g.strokeStyle = '#ffffffaa'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(o.x, o.y + s * 1.2); g.quadraticCurveTo(o.x + s * .3, o.y + s * 1.9, o.x - s * .1, o.y + s * 2.6); g.stroke();
      g.fillStyle = o.c; g.beginPath(); g.ellipse(o.x, o.y, s * .82, s, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(o.x - s * .16, o.y + s * 1.12); g.lineTo(o.x + s * .16, o.y + s * 1.12); g.lineTo(o.x, o.y + s * .95); g.fill();
      g.fillStyle = '#ffffff70'; g.beginPath(); g.ellipse(o.x - s * .3, o.y - s * .38, s * .17, s * .3, -.5, 0, 7); g.fill(); },
    flag(g, o) { const s = o.s, d = o.fl ? -1 : 1; g.fillStyle = '#dfe4ee'; g.fillRect(o.x - 2, o.y - s * 1.6, 4, s * 1.6); g.fillStyle = o.c; g.beginPath(); g.moveTo(o.x + 2 * d, o.y - s * 1.6); g.lineTo(o.x + s * 1.1 * d, o.y - s * 1.3); g.lineTo(o.x + 2 * d, o.y - s); g.fill(); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(o.x, o.y - s * 1.62, 4, 0, 7); g.fill(); },
    sun(g, o) { const s = o.s; g.fillStyle = '#ffd23f'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.save(); g.translate(o.x, o.y); g.rotate(a); g.fillRect(-3, -s * 1.45, 6, s * .38); g.restore(); } g.beginPath(); g.arc(o.x, o.y, s, 0, 7); g.fill(); g.fillStyle = '#ff9d1f'; g.beginPath(); g.arc(o.x, o.y, s * .72, 0, 7); g.fill(); },
    moon(g, o) { const s = o.s; g.save(); g.beginPath(); g.arc(o.x, o.y, s, 0, 7); g.clip(); g.fillStyle = '#fff3b8'; g.beginPath(); g.rect(o.x - s, o.y - s, s * 2, s * 2); g.arc(o.x + s * .45 * (o.fl ? -1 : 1), o.y - s * .25, s * .85, 0, 7); g.fill('evenodd'); g.restore(); },
    fw(g, o) { const s = o.s; g.strokeStyle = o.c; g.lineWidth = 3; g.lineCap = 'round'; for (let i = 0; i < (o.n || 12); i++) { const a = i / (o.n || 12) * Math.PI * 2; g.beginPath(); g.moveTo(o.x + Math.cos(a) * s * .3, o.y + Math.sin(a) * s * .3); g.lineTo(o.x + Math.cos(a) * s, o.y + Math.sin(a) * s); g.stroke(); g.fillStyle = o.c; g.beginPath(); g.arc(o.x + Math.cos(a) * s * 1.12, o.y + Math.sin(a) * s * 1.12, 3, 0, 7); g.fill(); } },
    note(g, o) { const s = o.s; g.fillStyle = o.c; g.beginPath(); g.ellipse(o.x, o.y, s * .42, s * .3, -.4, 0, 7); g.fill(); g.fillRect(o.x + s * .3, o.y - s * 1.3, s * .14, s * 1.3); g.beginPath(); g.moveTo(o.x + s * .44, o.y - s * 1.3); g.quadraticCurveTo(o.x + s * 1.1, o.y - s * .9, o.x + s * .9, o.y - s * .4); g.lineTo(o.x + s * .44, o.y - s * .9); g.fill(); },
    board(g, o) { const w = 150, h = 74, x = o.x - w / 2, y = o.y - h / 2; g.fillStyle = '#0d1a2e'; g.fillRect(x - 5, y - 5, w + 10, h + 10); g.fillStyle = '#1d7a36'; g.fillRect(x, y, w, h); g.fillStyle = '#0a2814'; g.fillRect(x + 12, y + 10, 46, 54); g.fillRect(x + w - 58, y + 10, 46, 54);
      digit(g, o.d[0], x + 22, y + 15, 40, '#ffd23f'); digit(g, o.d[1], x + w - 48, y + 15, 40, '#ffd23f'); g.fillStyle = '#ffffff'; g.fillRect(x + w / 2 - 9, y + h / 2 - 2, 18, 5); g.fillStyle = '#5a6278'; g.fillRect(o.x - 4, y + h + 5, 8, 26); },
    bunt(g, o) { const n = o.cols.length, dx = o.w / n; g.strokeStyle = '#e8ecf4'; g.lineWidth = 2; g.beginPath(); g.moveTo(o.x, o.y); for (let i = 0; i <= n; i++) g.lineTo(o.x + i * dx, o.y + Math.sin(i / n * Math.PI) * 18); g.stroke();
      o.cols.forEach((c, i) => { const x0 = o.x + i * dx + 3, x1 = x0 + dx - 6, y0 = o.y + Math.sin((i + .5) / n * Math.PI) * 18; g.fillStyle = c; g.beginPath(); g.moveTo(x0, y0 - 2); g.lineTo(x1, y0 - 2); g.lineTo((x0 + x1) / 2, y0 + dx * .7); g.closePath(); g.fill(); }); },
    cone(g, o) { const s = o.s; g.fillStyle = o.c; g.beginPath(); g.moveTo(o.x - s * .45, o.y); g.lineTo(o.x + s * .45, o.y); g.lineTo(o.x + s * .1, o.y - s * 1.2); g.lineTo(o.x - s * .1, o.y - s * 1.2); g.fill(); g.fillStyle = '#fff'; g.fillRect(o.x - s * .3, o.y - s * .6, s * .6, s * .16); g.fillStyle = '#0005'; g.fillRect(o.x - s * .55, o.y - 3, s * 1.1, 5); }
  };
  // 장식의 테두리
  function dbox(o) {
    const s = o.s || 0;
    switch (o.t) {
      case 'cloud': return [o.x - s * .85, o.y - s * .55, o.x + s * .85, o.y + s * .55];
      case 'star': case 'heart': return [o.x - s, o.y - s, o.x + s, o.y + s];
      case 'balloon': return [o.x - s * .85, o.y - s, o.x + s * .85, o.y + s * 2.6];
      case 'flag': return o.fl ? [o.x - s * 1.1, o.y - s * 1.65, o.x + 4, o.y] : [o.x - 4, o.y - s * 1.65, o.x + s * 1.1, o.y];
      case 'sun': return [o.x - s * 1.45, o.y - s * 1.45, o.x + s * 1.45, o.y + s * 1.45];
      case 'moon': return [o.x - s, o.y - s, o.x + s, o.y + s];
      case 'fw': return [o.x - s * 1.15, o.y - s * 1.15, o.x + s * 1.15, o.y + s * 1.15];
      case 'note': return [o.x - s * .45, o.y - s * 1.3, o.x + s, o.y + s * .3];
      case 'board': return [o.x - 80, o.y - 42, o.x + 80, o.y + 68];
      case 'bunt': return [o.x, o.y - 2, o.x + o.w, o.y + 18 + o.w / o.cols.length * .7];
      case 'cone': return [o.x - s * .55, o.y - s * 1.2, o.x + s * .55, o.y + 3];
    }
    return [o.x - 10, o.y - 10, o.x + 10, o.y + 10];
  }
  // 그림(물건 · 캐릭터)의 테두리 — x, y 는 발바닥 가운데
  function sbox(o, tight) {
    const f = FR[o.k]; const ar = f ? f.ar : 1, h = o.h, w = h * ar, x0 = o.x - w / 2, y0 = o.y - h;
    if (!tight || !f) return [x0, y0, x0 + w, y0 + h];
    const t = f.tb, a = o.fl ? 1 - t[2] : t[0], b = o.fl ? 1 - t[0] : t[2];
    return [x0 + a * w, y0 + t[1] * h, x0 + b * w, y0 + t[3] * h];
  }
  const box = (o, tight = true) => o.t === 's' ? sbox(o, tight) : dbox(o);

  // ---------- 그리기 ----------
  function drawBg(g, sc) {
    const B = BG[sc.bg]; g.fillStyle = '#16203f'; g.fillRect(0, 0, W, H);
    if (!B) return;
    B.L.forEach(l => { const i = IV[l[0]]; if (i) g.drawImage(i, l[1], l[2], l[3], l[4], 0, l.length > 5 ? l[5] : 0, W, l.length > 5 ? l[6] : H); });
  }
  function draw(g, sc, opt) {
    g.save(); g.imageSmoothingQuality = 'high';
    drawBg(g, sc);
    for (const o of sc.o) {
      if (o.hide) continue;
      if (o.t === 's') {
        const f = FR[o.k]; if (!f) continue; const c = hued(f, o.hue || 0), w = o.h * f.ar;
        if (o.sh !== false && !sc.flat) { g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(o.x, o.y - 2, w * .36, Math.max(4, o.h * .05), 0, 0, 7); g.fill(); }
        if (o.fl) { g.save(); g.translate(o.x, 0); g.scale(-1, 1); g.drawImage(c, -w / 2, o.y - o.h, w, o.h); g.restore(); }
        else g.drawImage(c, o.x - w / 2, o.y - o.h, w, o.h);
      } else if (DECO[o.t]) DECO[o.t](g, o);
    }
    g.restore();
  }

  // ---------- 장면 만들기 ----------
  //   th: 테마 { ch: 캐릭터 후보, it: 물건 후보, sky: 하늘 장식 후보, nc: [최소, 최대] 캐릭터 수, ni: 물건 수, ns: 장식 수, board, bunt, flat(위에서 본 책상) }
  const area = b => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
  const inter = (a, b) => area([Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])]);
  const ARS = {}; // 그림 가로세로 비율 (불러오기 전 장면 짤 때 씀 — 대략값, 불러온 뒤에는 실제값)
  function arOf(k) { const f = FR[k]; if (f) return f.ar; const r = SPR[k].r; return ARS[k] || (r ? r[2] / r[3] : .85); }
  function scene(st) {
    const r = mkRnd(st.seed), th = st.th, B = BG[st.bg] || {}, hz = th.flat ? 0 : Math.min(B.hz, 400), o = [], put = [];
    const free = (b, lim) => b[0] > -10 && b[2] < W + 10 && put.every(q => inter(b, q) < lim * Math.min(area(b), area(q)));
    const sbx = (k, x, y, h) => { const w = h * arOf(k); return [x - w / 2, y - h, x + w / 2, y]; };
    // 하늘 장식
    if (!th.flat) {
      if (th.bunt && hz > 120) { const n = 13, cols = []; for (let i = 0; i < n; i++) cols.push(COL[(i + Math.floor(r() * 3)) % 6]); const b = { t: 'bunt', x: 14, y: 8, w: W - 28, cols }; o.push(b); put.push(dbox(b)); }
      if (th.board && hz > 200 && r() < .8) { const b = { t: 'board', x: rng(120, 600, r), y: Math.min(hz - 80, 170), d: [Math.floor(r() * 10), Math.floor(r() * 10)] }; if (free(dbox(b), .05)) { o.push(b); put.push(dbox(b)); } }
      const ns = Math.round(rng(th.ns[0], th.ns[1], r)), top = th.bunt ? 62 : 24, bot = Math.min(hz - 30, 330);
      for (let i = 0, tries = 0; i < ns && tries < 80; tries++) {
        const t = pick(th.sky, r), s = t === 'cloud' ? rng(44, 70, r) : t === 'sun' || t === 'moon' ? rng(28, 38, r) : t === 'fw' ? rng(40, 62, r) : t === 'balloon' ? rng(22, 30, r) : rng(20, 28, r);
        if ((t === 'sun' || t === 'moon') && o.some(q => q.t === t)) continue;
        const d = { t, x: rng(50, W - 50, r), y: rng(top + s, Math.max(top + s + 1, bot - s * (t === 'balloon' ? 2.6 : 1)), r), s, c: t === 'cloud' ? '#ffffff' : pick(t === 'fw' ? ['#ffd23f', '#ff3b6b', '#38e8ff', '#3fe07a', '#a77bff'] : COL.slice(0, 6), r), fl: r() < .5 };
        if (t === 'flag') d.y = Math.min(hz + 8, d.y + 60);
        const b = dbox(d); if (b[1] < 0 || !free(b, .02)) continue; o.push(d); put.push(b); i++;
      }
    }
    // 캐릭터 · 물건 (아래에 있을수록 앞 · 크게)
    const items = [], nc = Math.round(rng(th.nc[0], th.nc[1], r)), ni = Math.round(rng(th.ni[0], th.ni[1], r)), used = {};
    const ground = th.flat ? [40, H - 10] : [Math.max(hz + 60, 150), H - 8];
    const depth = y => (y - ground[0]) / Math.max(1, ground[1] - ground[0]);
    for (let i = 0, tries = 0; i < nc + ni && tries < 300; tries++) {
      const isC = i < nc, pool = isC ? th.ch : th.it, k = pick(pool, r);
      if ((used[k] || 0) >= (isC ? 1 : 2)) continue;
      const y = rng(ground[0], ground[1], r), dp = depth(y);
      const h = th.flat ? (isC ? rng(140, 190, r) : rng(70, 120, r)) * (SPR[k].k === 'c' ? 1 : (th.isz || 1)) : (isC ? (rng(118, 150, r) + dp * 70) * (th.csz || 1) : (rng(40, 58, r) + dp * 30) * (th.isz || 1)) * (SPR[k].hs || 1);
      const x = rng(50, W - 50, r), b = sbx(k, x, y, h);
      if (b[1] < (th.flat ? -20 : 8) || !free(b, isC ? .22 : th.pro ? .2 : .1)) continue;
      items.push({ t: 's', k, x, y, h, fl: r() < .5 }); put.push(b); used[k] = (used[k] || 0) + 1; i++;
    }
    items.sort((a, b) => a.y - b.y); o.push(...items);
    if (th.flat) o.forEach(q => q.sh = false);
    return { bg: st.bg, o, flat: !!th.flat, seed: st.seed, th, hz, extra: th.add || [] };
  }

  // ---------- 틀린 곳 만들기 ----------
  //   lv 1 쉬움(숨기기 · 바꾸기 · 색) · 2 보통(+ 뒤집기 · 더하기 · 깃발 한 칸) · 3 어려움(+ 크기 · 전광판 숫자 · 작은 장식)
  const clone = sc => Object.assign({}, sc, { o: sc.o.map(q => Object.assign({}, q, q.d ? { d: q.d.slice() } : {}, q.cols ? { cols: q.cols.slice() } : {})) });
  function ops(o, lv, sc) {
    const L = [];
    // 🔥 고수(lv 4): 통째로 사라지기 · 큰 색 바꾸기 대신 「살짝」 — 작은 물건, 살짝 다른 색 · 크기, 조금 옮기기, 표정만 바꾸기
    if (lv >= 4) {
      if (o.t === 's') {
        const d = SPR[o.k], gr = (GROUP[d.g] || []).filter(k => k !== o.k), small = o.h < 80 || d.k === 'i';
        if (small) L.push('hide');
        if (gr.length) L.push('swap');
        if (!d.nh) L.push('tint', 'tint');
        if (!d.nf) L.push('flip');
        L.push('size', 'move');
      } else {
        if (o.t !== 'bunt' && o.t !== 'board' && o.t !== 'cloud') L.push('hide', 'grow');
        if (o.c && o.t !== 'cloud') L.push('col');
        if (o.t === 'bunt') L.push('part', 'part', 'part');
        if (o.t === 'board') L.push('digit', 'digit');
        if (o.t === 'flag' || o.t === 'moon') L.push('flip');
        if (o.t === 'fw') L.push('rays');
      }
      return L;
    }
    if (o.t === 's') {
      const d = SPR[o.k], gr = (GROUP[d.g] || []).filter(k => k !== o.k);
      L.push('hide');
      if (gr.length) L.push('swap', 'swap');
      if (!d.nh) L.push('hue');
      if (lv >= 2 && !d.nf) L.push('flip');
      if (lv >= 3) L.push('size');
    } else {
      if (o.t !== 'bunt' && o.t !== 'board') L.push('hide');
      if (o.c && o.t !== 'cloud') L.push('col');
      if (o.t === 'bunt' && lv >= 2) L.push('part', 'part');
      if (o.t === 'board') L.push('digit', 'digit');
      if ((o.t === 'flag' || o.t === 'moon') && lv >= 2) L.push('flip');
      if (o.t === 'fw' && lv >= 3) L.push('rays');
    }
    return L;
  }
  function apply(o, op, r, sc) {
    // o 를 바꾸고, 바뀐 범위를 알려 줄 "다른 모습" 을 돌려줌
    switch (op) {
      case 'hide': o.hide = true; break;
      case 'swap': { const gr = GROUP[SPR[o.k].g].filter(k => k !== o.k); const nk = pick(gr, r); const ar0 = arOf(o.k), ar1 = arOf(nk); o.k = nk; o.h = o.h * Math.sqrt(ar0 / ar1); break; }
      case 'hue': o.hue = pick([60, 120, 180, 240, 300], r); break;
      case 'tint': o.hue = pick([35, 45, 55, 325, 315], r); break;
      case 'move': { const d = (r() < .5 ? -1 : 1) * rng(22, 34, r); o.x = Math.max(30, Math.min(W - 30, o.x + d)); break; }
      case 'grow': o.s *= r() < .5 ? .7 : 1.35; break;
      case 'flip': o.fl = !o.fl; break;
      case 'size': o.h *= sc && sc.th && sc.th.pro ? (o.h > 90 ? .84 : 1.22) : (o.h > 100 ? .74 : 1.35); break;
      case 'col': o.c = otherCol(o.c, r); break;
      case 'part': { const i = Math.floor(r() * o.cols.length); o.cols[i] = otherCol(o.cols[i], r); o.pi = i; break; }
      case 'digit': { const i = Math.floor(r() * 2); o.d[i] = (o.d[i] + 1 + Math.floor(r() * 8)) % 10; o.di = i; break; }
      case 'rays': o.n = (o.n || 12) === 12 ? 8 : 12; break;
    }
  }
  // 바뀐 부분만 감싸는 테두리 (깃발 줄 한 칸 · 전광판 숫자 한 자리)
  function partBox(o) {
    if (o.t === 'bunt' && o.pi != null) { const n = o.cols.length, dx = o.w / n, x0 = o.x + o.pi * dx, y0 = o.y + Math.sin((o.pi + .5) / n * Math.PI) * 18; return [x0, y0 - 4, x0 + dx, y0 + dx * .75]; }
    if (o.t === 'board' && o.di != null) { const x = o.x - 75 + (o.di ? 150 - 58 : 12); return [x, o.y - 27, x + 46, o.y + 27]; }
    return null;
  }
  // 새로 더할 물건 (빈 땅 · 빈 하늘)
  function addOne(sc, r, lv, taken) {
    const th = sc.th, flat = sc.flat, hz = sc.hz;
    for (let t = 0; t < 40; t++) {
      let o;
      if (!flat && r() < .45 && hz > 120) { const tp = pick(th.sky, r); const s = (tp === 'cloud' ? 46 : tp === 'fw' ? 44 : tp === 'balloon' ? 22 : 20) * (th.pro ? .75 : 1); if (tp === 'sun' || tp === 'moon') continue; o = { t: tp, x: rng(50, W - 50, r), y: rng(40, Math.min(hz - 40, 300), r), s, c: pick(COL.slice(0, 6), r), fl: r() < .5 }; }
      else { const k = pick(th.add || th.it, r); const y = flat ? rng(90, H - 12, r) : rng(Math.max(hz + 60, 160), H - 10, r); o = { t: 's', k, x: rng(50, W - 50, r), y, h: (flat ? rng(70, 100, r) : 44 + (y - hz) / (H - hz) * 30) * (th.pro ? .7 : 1), fl: r() < .5, sh: flat ? false : undefined }; }
      const b = box(o); if (b[1] < 4 || b[0] < 4 || b[2] > W - 4 || b[3] > H - 2) continue;
      if (sc.o.some(q => !q.hide && inter(box(q), b) > .04 * area(b))) continue;
      if (taken.some(q => inter(q, b) > 0)) continue;
      return o;
    }
    return null;
  }
  // 두 캔버스 안 한 범위에서 눈에 보이게 다른 점 수 (사이 2칸씩)
  function changed(a, b, bx) {
    const x0 = Math.max(0, Math.floor(bx[0] / 2)), y0 = Math.max(0, Math.floor(bx[1] / 2)), x1 = Math.min(W / 2, Math.ceil(bx[2] / 2)), y1 = Math.min(H / 2, Math.ceil(bx[3] / 2));
    if (x1 - x0 < 2 || y1 - y0 < 2) return [0, 1];
    const pa = a.getImageData(x0, y0, x1 - x0, y1 - y0).data, pb = b.getImageData(x0, y0, x1 - x0, y1 - y0).data; let n = 0, m = 0;
    for (let i = 0; i < pa.length; i += 8) { m++; if (Math.abs(pa[i] - pb[i]) + Math.abs(pa[i + 1] - pb[i + 1]) + Math.abs(pa[i + 2] - pb[i + 2]) > 90) n++; }
    return [n, m];
  }
  let cvA = null, cvB = null;
  function small() { const c = document.createElement('canvas'); c.width = W / 2; c.height = H / 2; const g = c.getContext('2d', { willReadFrequently: true }); g.scale(.5, .5); return g; }
  function pad(b, p) { return [b[0] - p, b[1] - p, b[2] + p, b[3] + p]; }
  function uni(a, b) { return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; }
  //   돌려줌: { b: 바뀐 장면, regs: [{ x0, y0, x1, y1, cx, cy, r, op, what }] }
  function diffs(sc, seed, n, lv) {
    const r = mkRnd(seed); cvA = cvA || small(); cvB = cvB || small();
    cvA.clearRect(0, 0, W, H); draw(cvA, sc);
    const b = clone(sc), regs = [], taken = [];
    const cand = []; sc.o.forEach((o, i) => ops(o, lv, sc).forEach(op => cand.push([i, op])));
    for (let i = 0; i < 3 + lv; i++) cand.push([-1, 'add']);
    // 섞되, 같은 종류만 몰리지 않게 (뽑은 종류는 뒤로)
    for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
    const usedOp = {}, usedObj = new Set();
    for (let pass = 0; pass < 2 && regs.length < n; pass++) for (const [i, op] of cand) {
      if (regs.length >= n) break;
      if (pass === 0 && (usedOp[op] || 0) >= (lv >= 4 && ['hide', 'add', 'swap', 'digit'].includes(op) ? 1 : Math.ceil(n / 3))) continue;
      if (i >= 0 && usedObj.has(i)) continue;
      const t = clone(b); let bx, add = null;
      if (op === 'add') { add = addOne(b, r, lv, taken); if (!add) continue; t.o.push(add); bx = box(add); }
      else { const o0 = t.o[i], before = box(o0); apply(o0, op, r, t); bx = partBox(o0) || (o0.hide ? before : uni(before, box(o0))); }
      bx = pad(bx, 4);
      if (taken.some(q => inter(pad(q, 10), bx) > 0)) continue;
      if (lv >= 4 && Math.max(bx[2] - bx[0], bx[3] - bx[1]) > (op === 'swap' ? 170 : 135)) continue;   // 고수: 큰 덩어리는 안 바꿈
      cvB.clearRect(0, 0, W, H); draw(cvB, t);
      // 지금까지 바뀐 장면 b(cvA) 와 견주어 이 한 가지 변화가 눈에 보이는지 — 한 점의 색 차이가 커야(90 넘게) 셈하므로 기기마다 그림이 조금 달라도 결과가 같음
      const [ch, m] = changed(cvA, cvB, bx), need = lv >= 4 ? Math.max(14, m * .045) : Math.max(lv >= 3 ? 26 : 40, m * (lv >= 3 ? .07 : .1));
      if (ch < need) continue;
      b.o = t.o; cvA.clearRect(0, 0, W, H); draw(cvA, b); if (add) usedObj.add(b.o.length - 1); else usedObj.add(i);
      usedOp[op] = (usedOp[op] || 0) + 1; taken.push(bx);
      const cx = (bx[0] + bx[2]) / 2, cy = (bx[1] + bx[3]) / 2, rr = Math.min(80, Math.max(26, Math.max(bx[2] - bx[0], bx[3] - bx[1]) / 2 + 4));
      regs.push({ x0: bx[0], y0: bx[1], x1: bx[2], y1: bx[3], cx, cy, r: rr, op });
    }
    return { b, regs };
  }
  // 누른 곳(720×480 좌표)이 틀린 곳인지 — 테두리를 조금 넓혀서 (손가락이 커도 되게)
  function hit(regs, x, y, pad0 = 16) {
    let best = -1, bd = 1e9;
    regs.forEach((g, i) => { if (g.got) return; const p = Math.max(pad0, 34 - Math.min(g.x1 - g.x0, g.y1 - g.y0) / 2);
      if (x >= g.x0 - p && x <= g.x1 + p && y >= g.y0 - p && y <= g.y1 + p) { const d = Math.hypot(x - g.cx, y - g.cy); if (d < bd) { bd = d; best = i; } } });
    return best;
  }

  // ---------- 테마 · 단계 ----------
  const BKS = ['bkIdle', 'bkCheer', 'bkHit', 'bkMega', 'bkSad', 'bkWin', 'bkThrow', 'bkWindup', 'bkSurp', 'bkCatch', 'bkOuch', 'bkPeek', 'bkHeart', 'bkHorn', 'bkThink', 'bkSwing', 'bkHold', 'bkSide'];
  const RVS = ['pup0', 'pup2', 'pup4', 'cat0', 'cat2', 'cat4', 'rab0', 'rab2', 'rab4', 'catcher', 'fielder', 'tagger'];
  const ITS = ['ball', 'gold', 'bat', 'cap', 'helmet', 'glove', 'glove0', 'glove1', 'mitt0', 'mitt1', 'medal', 'trophy', 'mega', 'base', 'bucket', 'cooler', 'bag', 'clock'];
  const TH = {
    day: { ch: [...BKS, ...RVS, 'racIdle', 'racLaugh', 'bkRun', 'bkJump'], it: ITS, sky: ['cloud', 'cloud', 'balloon', 'sun', 'balloon', 'star'], nc: [3, 4], ni: [3, 5], ns: [3, 5], board: 1, bunt: 1, add: ['ball', 'gold', 'cap', 'glove', 'bat', 'medal', 'base'] },
    locker: { flat: 1, ch: ['bkPeek', 'bkThink', 'bkHeart', 'bkSurp', 'racLaugh', 'cat2', 'pup2'], it: [...ITS, 'batrack', 'machine', 'magnet', 'bolt', 'bomb', 'fire', 'iron', 'plate', 'hurdle'], nc: [1, 2], ni: [8, 10], ns: [0, 0], isz: 1, add: ['ball', 'gold', 'cap', 'medal', 'magnet', 'bolt', 'clock', 'glove'] },
    dusk: { ch: [...BKS, ...RVS, 'racIdle', 'racShock', 'bkRun2'], it: ITS, sky: ['balloon', 'star', 'cloud', 'flag', 'heart', 'note'], nc: [3, 5], ni: [3, 5], ns: [4, 6], board: 1, bunt: 1, add: ['ball', 'gold', 'cap', 'glove0', 'mega', 'medal'] },
    night: { ch: [...BKS, ...RVS, 'racIdle', 'racLaugh', 'racShock', 'bkSlide', 'bkDive'], it: [...ITS, 'cart', 'machine', 'batrack'], sky: ['star', 'star', 'moon', 'balloon', 'flag', 'note', 'heart'], nc: [4, 5], ni: [4, 6], ns: [5, 7], board: 1, bunt: 0, add: ['ball', 'gold', 'helmet', 'glove', 'bat', 'clock', 'trophy'] },
    party: { ch: [...BKS, ...RVS, 'racLaugh', 'bkJump', 'bkRun'], it: [...ITS, 'bomb', 'fire', 'magnet', 'bolt'], sky: ['fw', 'fw', 'star', 'balloon', 'heart', 'note', 'moon'], nc: [4, 6], ni: [4, 6], ns: [6, 8], board: 1, bunt: 1, add: ['ball', 'gold', 'medal', 'trophy', 'mega', 'bolt', 'fire'] }
  };
  // 🔥 고수 테마: 더 빽빽하게, 물건은 더 작게
  TH.proDay = Object.assign({}, TH.dusk, { pro: 1, nc: [5, 6], ni: [7, 9], ns: [7, 9], isz: .8, csz: .78, sky: ['star', 'balloon', 'heart', 'note', 'flag', 'cloud', 'star'] });
  TH.proLocker = Object.assign({}, TH.locker, { pro: 1, nc: [2, 3], ni: [13, 15], isz: .78 });
  TH.proNight = Object.assign({}, TH.party, { pro: 1, nc: [5, 6], ni: [7, 9], ns: [8, 10], isz: .8, csz: .78 });
  // 장: 이름 · 테마 · 배경(돌아가며) · 틀린 곳 수 · 단계
  // [D45-06] 난이도 3단계 (도감 탭): 장마다 두 그림을 실제로 그려 "틀린 곳 한 곳에서 바뀐 점 수 · 크기"를 잰 값으로 나눔
  //   EASY   조립 그림 5장 — 한 곳에 약 4,600~5,600점 · 100px (물건이 통째로 바뀜)
  //   NORMAL 조립 고수 3장 — 약 1,600~2,700점 · 70~90px (살짝 다른 색 · 크기 · 조금 옮기기)
  //   HARD   🎨 일러스트 3장 — 약 430~850점 · 43~55px (그림 속 일부만)
  //   단계마다 첫 장은 처음부터 열림(고르는 난이도), 그 뒤는 같은 단계 앞 장에서 4그림이면 열림
  const MODES = [
    { id: 'easy', en: 'EASY', ko: '쉬움', desc: '물건이 통째로 바뀌어요 · 5~7곳' },
    { id: 'normal', en: 'NORMAL', ko: '보통', desc: '색 · 크기가 살짝, 조금 옮긴 물건 · 7~8곳' },
    { id: 'hard', en: 'HARD', ko: '어려움', desc: '그림 속 일부만 바뀌어요 · 🔍 크게 보기' }
  ];
  const CH = [
    { id: 'day', mode: 'easy', first: 1, name: '맑은 낮 구장', icon: '☀️', sub: '처음은 여기부터 · 5곳', th: 'day', bgs: ['day', 'out', 'day2', 'out2', 'day', 'out', 'day2', 'out2'], n: 5, lv: 1 },
    { id: 'locker', mode: 'easy', name: '라커룸 책상', icon: '🧺', sub: '물건이 가득 · 5곳', th: 'locker', bgs: ['walnut', 'maple', 'felt', 'tray', 'walnut', 'maple', 'felt', 'tray'], n: 5, lv: 2, need: 4 },
    { id: 'dusk', mode: 'easy', name: '노을 구장', icon: '🌇', sub: '조금 더 꼼꼼히 · 6곳', th: 'dusk', bgs: ['sunset2', 'dusk', 'sunset3', 'sunset', 'sunset2', 'dusk', 'sunset3', 'sunset'], n: 6, lv: 2, need: 4 },
    { id: 'night', mode: 'easy', name: '밤 경기', icon: '🌙', sub: '어두워도 찾을 수 있어 · 6곳', th: 'night', bgs: ['night', 'plateN', 'night2', 'nightP', 'night', 'plateN', 'night2', 'night3'], n: 6, lv: 3, need: 4 },
    { id: 'party', mode: 'easy', name: '불꽃 축제', icon: '🎆', sub: '7곳', th: 'party', bgs: ['fwW', 'fwP2', 'arcade', 'fwP', 'fwW', 'arcade2', 'fwP2', 'fwP'], n: 7, lv: 3, need: 4 },
    // NORMAL (예전 🔥 고수 조립 그림): 살짝 다른 색 · 크기 · 조금 옮기기 · 작은 물건 · 표정만
    { id: 'pro1', mode: 'normal', first: 1, name: '빽빽한 구장', icon: '🏟️', sub: '살짝 바뀐 곳 7곳', th: 'proDay', bgs: ['day', 'sunset2', 'out', 'sunset3', 'day2', 'dusk', 'out2', 'sunset'], n: 7, lv: 4, need: 4 },
    { id: 'pro2', mode: 'normal', name: '라커룸 대청소', icon: '🧹', sub: '물건 가득 · 살짝 바뀐 곳 8곳', th: 'proLocker', bgs: ['walnut', 'tray', 'maple', 'felt', 'walnut', 'tray', 'maple', 'felt'], n: 8, lv: 4, need: 4 },
    { id: 'pro3', mode: 'normal', name: '한밤의 축제', icon: '🌌', sub: '어둡고 빽빽 · 살짝 바뀐 곳 8곳', th: 'proNight', bgs: ['night', 'fwW', 'plateN', 'arcade', 'night2', 'fwP2', 'nightP', 'arcade2'], n: 8, lv: 4, need: 4 },
    // HARD [D45-05] 🎨 일러스트 그림 (illu.js): 다른 게임 표지 · 키아트 · 관중석 그림 한 장의 안쪽 일부를 고침
    { id: 'ia', mode: 'hard', first: 1, name: '부캉이 포스터', icon: '🎨', sub: '그림 속 일부만 바뀜 · 6곳', ill: ['ia1', 'ia2', 'ia3', 'ia4', 'ia5', 'ia6', 'ia7', 'ia8'], n: 6, lv: 2 },
    { id: 'ib', mode: 'hard', name: '포스터 가까이', icon: '🖼️', sub: '더 크게 · 더 꼼꼼히 · 7곳', ill: ['ib1', 'ib2', 'ib3', 'ib4', 'ib5', 'ib6', 'ib7', 'ib8'], n: 7, lv: 3, need: 4 },
    { id: 'ic', mode: 'hard', name: '관중석과 구장', icon: '🔥', sub: '아주 작은 곳 8곳 · 🔍 크게 보기', ill: ['ic1', 'ic2', 'ic3', 'ic4', 'ic5', 'ic6', 'ic7', 'ic8'], n: 8, lv: 4, need: 4 }
  ];
  const STAGES = [];
  CH.forEach((c, ci) => (c.ill || c.bgs).forEach((bg, i) => STAGES.push(c.ill ? { id: c.id + (i + 1), ch: ci, no: i + 1, ill: bg, seed: 7919 * (ci + 1) + 131 * (i + 1), n: c.n, lv: c.lv }
    : { id: c.id + (i + 1), ch: ci, no: i + 1, bg, th: TH[c.th], seed: 7919 * (ci + 1) + 131 * (i + 1), n: c.n, lv: c.lv })));
  // 도감 차례: EASY → NORMAL → HARD (「다음 ▶」도 이 차례)
  const MI = id => MODES.findIndex(m => m.id === id);
  const CH_ORDER = CH.map((c, i) => i).sort((a, b) => MI(CH[a].mode) - MI(CH[b].mode) || a - b);
  const ORDER = CH_ORDER.flatMap(ci => STAGES.filter(s => s.ch === ci));
  // 아무 씨앗으로 새 장면 (기록 도전 · 대결 — 그림이 끝없이)
  //   1판 🎨 부캉이 포스터 → 2판 조립 그림(노을 · 밤 · 불꽃) → 3판 🎨 포스터 가까이
  function randomStage(seed, k) {
    const r = mkRnd(seed * 31 + k * 7 + 1), id = k === 0 ? 'ia' : k === 2 ? 'ib' : pick(['dusk', 'night', 'party'], r), ci = CH.findIndex(c => c.id === id), c = CH[ci];
    if (c.ill) return { id: 'r' + seed + '_' + k, ch: ci, no: 0, ill: pick(c.ill, r), seed: (seed + k * 104729) >>> 0, n: c.n === 7 ? 7 : 6, lv: c.lv };
    return { id: 'r' + seed + '_' + k, ch: ci, no: 0, bg: pick(c.bgs, r), th: TH[c.th], seed: (seed + k * 104729) >>> 0, n: c.n, lv: c.lv };
  }

  window.SPOT = { W, H, SPR, BG, CH, MODES, TH, STAGES, ORDER, CH_ORDER, GROUP, mkRnd, scene, load, draw, diffs, hit, box, randomStage, frame, img };
})();
