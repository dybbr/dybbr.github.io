// [D31-01] 싹쓸이 펜토미노 — 그림 (조각 · 판을 코드로 실사처럼 그리기)
//   · 조각: 칸마다 이어 붙인 한 덩어리 (모서리 둥글게 · 두께 · 그림자 · 칸 사이 홈 · 돋을새김 글자)
//   · 판: 사진 질감(assets/*.jpg) 위에 홈 · 테두리를 그려 넣음
//   · 테마 a 막내 장난감(노란 플라스틱 · 흰 판) / b 야구장(잔디 · 흙 · 12색) / c 원목 보드게임(호두나무 · 색 입힌 나무)
window.PentoArt = (function () {
  'use strict';
  const LETTERS = 'FILNPTUVWXYZ';
  const THEMES = {
    a: {
      id: 'a', ko: '막내 장난감', kind: 'plastic', imgs: { tray: 'tray.jpg', walnut: 'walnut.jpg' },
      colors: LETTERS.split('').map(() => '#f7c70f'), wall: .09, gloss: .9, round: .11,
      ui: { ink: '#3b3320', sub: '#857a5c', panel: 'rgba(255,255,255,.72)', line: 'rgba(120,105,60,.25)', accent: '#e8a800', accentInk: '#3b2a00', ghost: '255,190,0', glow: '255,170,0', dark: false }
    },
    b: {
      id: 'b', ko: '야구장', kind: 'plastic', imgs: { grass: 'grass.jpg', dirt: 'dirt.jpg' },
      //        F          I          L          N          P          T          U          V          W          X          Y          Z
      colors: ['#e5383b', '#1d6fe0', '#f58a1f', '#8e4de0', '#f7c70f', '#18b6c9', '#ef5fa7', '#22335f', '#7ac143', '#fafafa', '#b0703c', '#12a37a'],
      wall: .1, gloss: 1.25, round: .13,
      ui: { ink: '#ffffff', sub: '#d6efc4', panel: 'rgba(8,40,14,.62)', line: 'rgba(255,255,255,.22)', accent: '#ffd23f', accentInk: '#3b2a00', ghost: '255,255,255', glow: '255,235,120', dark: true }
    },
    c: {
      id: 'c', ko: '원목 보드게임', kind: 'wood', imgs: { walnut: 'walnut.jpg', maple: 'maple.jpg', felt: 'felt.jpg' },
      colors: ['#d9675b', '#5b8fd0', '#e7a34a', '#9a7fc9', '#edd073', '#63b7b0', '#e29ab2', '#566a8c', '#9cc177', '#f3ead8', '#b98a5e', '#5fa587'],
      wall: .11, gloss: 0, round: .07,
      ui: { ink: '#fff6e6', sub: '#c9b99c', panel: 'rgba(30,18,10,.6)', line: 'rgba(255,240,210,.2)', accent: '#f0c060', accentInk: '#3b2a00', ghost: '255,240,210', glow: '255,215,140', dark: true }
    }
  };
  const IMG = {};
  function load(theme, base) {
    const T = THEMES[theme]; const jobs = [];
    Object.keys(T.imgs).forEach(k => {
      if (IMG[k]) return;
      jobs.push(new Promise(res => { const im = new Image(); im.onload = () => { IMG[k] = im; res(); }; im.onerror = () => res(); im.src = (base || 'assets/') + T.imgs[k]; }));
    });
    return Promise.all(jobs);
  }
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  function hex(c) { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function shade(c, k) { const [r, g, b] = hex(c); const f = v => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k)))); return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')'; }
  function lum(c) { const [r, g, b] = hex(c); return (r * .299 + g * .587 + b * .114) / 255; }

  let NOISE = null;
  function noise() {
    if (NOISE) return NOISE;
    const c = mk(96, 96), x = c.getContext('2d'), d = x.createImageData(96, 96);
    let s = 12345; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < d.data.length; i += 4) { const v = rnd() < .5 ? 0 : 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = Math.floor(rnd() * 26); }
    x.putImageData(d, 0, 0); return (NOISE = c);
  }

  // 조각 윤곽 (칸들의 합집합, 바깥 볼록한 모서리만 둥글게)
  function silPath(ctx, cells, s, x0, y0, r) {
    const has = {}; cells.forEach(c => { has[c.x + ',' + c.y] = 1; });
    cells.forEach(c => {
      const x = x0 + c.x * s, y = y0 + c.y * s;
      const n = has[c.x + ',' + (c.y - 1)], so = has[c.x + ',' + (c.y + 1)], w = has[(c.x - 1) + ',' + c.y], e = has[(c.x + 1) + ',' + c.y];
      const tl = !n && !w ? r : 0, tr = !n && !e ? r : 0, br = !so && !e ? r : 0, bl = !so && !w ? r : 0;
      // 이웃 칸과는 0.5px 겹쳐서 실금이 안 보이게
      const x1 = x - (w ? .5 : 0), y1 = y - (n ? .5 : 0), x2 = x + s + (e ? .5 : 0), y2 = y + s + (so ? .5 : 0);
      ctx.moveTo(x1 + tl, y1); ctx.lineTo(x2 - tr, y1); if (tr) ctx.arcTo(x2, y1, x2, y1 + tr, tr);
      ctx.lineTo(x2, y2 - br); if (br) ctx.arcTo(x2, y2, x2 - br, y2, br);
      ctx.lineTo(x1 + bl, y2); if (bl) ctx.arcTo(x1, y2, x1, y2 - bl, bl);
      ctx.lineTo(x1, y1 + tl); if (tl) ctx.arcTo(x1, y1, x1 + tl, y1, tl);
      ctx.closePath();
    });
  }
  function bbox(cells) { let x0 = 99, y0 = 99, x1 = -99, y1 = -99; cells.forEach(c => { x0 = Math.min(x0, c.x); y0 = Math.min(y0, c.y); x1 = Math.max(x1, c.x); y1 = Math.max(y1, c.y); }); return { x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }; }

  // 조각(또는 판 위에 남은 덩어리) 한 개 그리기 → { face, under, m, w, h } : m = 여백(px). 놓을 자리는 부르는 쪽이 bbox 로 계산
  //   cells: [{x,y,k}]  k = 원래 조각 안에서 몇 번째 칸인지 (글자 · 동그란 자국 위치가 안 바뀌게)
  const CACHE = new Map();
  function fragment(theme, cells, s, style) {
    const T = THEMES[theme];
    const bb = bbox(cells), m = Math.ceil(s * .42), W = bb.w * s + m * 2, H = bb.h * s + m * 2;
    const loc = cells.map(c => ({ x: c.x - bb.x0, y: c.y - bb.y0, k: c.k }));
    const key = theme + '|' + s + '|' + style.ci + '|' + (style.gray ? 1 : 0) + '|' + loc.map(c => c.x + ',' + c.y + ',' + c.k).join(';');
    let hit = CACHE.get(key); if (hit) { CACHE.delete(key); CACHE.set(key, hit); return hit; }
    const r = s * T.round, col = style.gray ? (T.kind === 'wood' ? '#9a948c' : '#a9a9a9') : T.colors[style.ci], L = lum(col);
    // 가림판 (윤곽 안쪽만 불투명)
    const mask = mk(W, H), mx = mask.getContext('2d'); mx.fillStyle = '#000'; mx.beginPath(); silPath(mx, loc, s, m, m, r); mx.fill();
    const inv = mk(W, H), ix = inv.getContext('2d'); ix.fillStyle = '#000'; ix.fillRect(0, 0, W, H); ix.globalCompositeOperation = 'destination-out'; ix.drawImage(mask, 0, 0);
    const has = {}; loc.forEach(c => { has[c.x + ',' + c.y] = 1; });

    // ---- 윗면 ----
    const face = mk(W, H), f = face.getContext('2d');
    if (T.kind === 'wood' && IMG.maple) {
      // 나뭇결 + 색 입히기(곱하기)
      const sc = s / 150, ox = (style.ci * 97) % 300, oy = (style.ci * 53) % 300;
      f.save(); f.scale(sc, sc); f.translate(-ox, -oy); f.fillStyle = f.createPattern(IMG.maple, 'repeat'); f.fillRect(ox, oy, W / sc, H / sc); f.restore();
      f.globalCompositeOperation = 'multiply'; f.fillStyle = col; f.fillRect(0, 0, W, H);
      f.globalCompositeOperation = 'source-over';
      loc.forEach((c, i) => {   // 나무 토막마다 밝기가 조금씩 다름
        const v = (((c.k * 37 + style.ci * 11) % 7) - 3) / 3 * .05; f.fillStyle = v > 0 ? 'rgba(255,255,255,' + v + ')' : 'rgba(0,0,0,' + (-v) + ')'; f.fillRect(m + c.x * s, m + c.y * s, s, s);
      });
    } else {
      f.fillStyle = col; f.fillRect(0, 0, W, H);
      const g = f.createLinearGradient(m, m, m + bb.w * s * .6, m + bb.h * s); g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.10)');
      f.fillStyle = g; f.fillRect(0, 0, W, H);
    }
    // 칸마다 볼록한 느낌 + 칸 사이 홈
    loc.forEach(c => {
      const x = m + c.x * s, y = m + c.y * s;
      if (T.kind === 'plastic') {
        let g = f.createRadialGradient(x + s * .36, y + s * .3, 0, x + s * .36, y + s * .3, s * .8);
        g.addColorStop(0, 'rgba(255,255,255,' + (.2 * T.gloss) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)'); f.fillStyle = g; f.fillRect(x, y, s, s);
        g = f.createRadialGradient(x + s * .95, y + s, 0, x + s * .95, y + s, s * .75);
        g.addColorStop(0, 'rgba(0,0,0,.10)'); g.addColorStop(1, 'rgba(0,0,0,0)'); f.fillStyle = g; f.fillRect(x, y, s, s);
        if (T.gloss > 1) {   // 반짝이는 윗부분 (사탕 같은 광택)
          const gx = x + s * .12, gy = y + s * .1, gw = s * .76, gh = s * .34, rr = s * .12;
          g = f.createLinearGradient(0, gy, 0, gy + gh); g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(1, 'rgba(255,255,255,.02)');
          f.fillStyle = g; f.beginPath(); f.moveTo(gx + rr, gy); f.arcTo(gx + gw, gy, gx + gw, gy + gh, rr); f.arcTo(gx + gw, gy + gh, gx, gy + gh, rr * 2.2); f.arcTo(gx, gy + gh, gx, gy, rr * 2.2); f.arcTo(gx, gy, gx + gw, gy, rr); f.fill();
        }
      }
      const lw = Math.max(1, s * (T.kind === 'wood' ? .028 : .022));
      if (has[(c.x + 1) + ',' + c.y]) { f.fillStyle = 'rgba(0,0,0,' + (T.kind === 'wood' ? .42 : .3) + ')'; f.fillRect(x + s - lw, y, lw, s); f.fillStyle = 'rgba(255,255,255,' + (T.kind === 'wood' ? .22 : .38) + ')'; f.fillRect(x + s, y, lw, s); }
      if (has[c.x + ',' + (c.y + 1)]) { f.fillStyle = 'rgba(0,0,0,' + (T.kind === 'wood' ? .42 : .3) + ')'; f.fillRect(x, y + s - lw, s, lw); f.fillStyle = 'rgba(255,255,255,' + (T.kind === 'wood' ? .22 : .38) + ')'; f.fillRect(x, y + s, s, lw); }
    });
    // 글자 · 동그란 자국 (살짝 눌린 새김)
    const fs = s * .5;
    loc.forEach(c => {
      const cx = m + c.x * s + s / 2, cy = m + c.y * s + s / 2;
      if (c.k === style.lk && !style.gray) {
        const ch = LETTERS[style.ci]; f.font = '900 ' + fs + 'px "Arial Rounded MT Bold","Arial Black","Helvetica Neue",Arial,sans-serif'; f.textAlign = 'center'; f.textBaseline = 'middle';
        const d = Math.max(1, s * .022);
        if (T.kind === 'wood') { f.fillStyle = 'rgba(60,30,10,.62)'; f.fillText(ch, cx, cy + fs * .04); }   // 불로 지진 글자
        else {
          f.fillStyle = 'rgba(255,255,255,' + (L > .8 ? .9 : .45) + ')'; f.fillText(ch, cx + d, cy + fs * .04 + d);
          f.fillStyle = 'rgba(0,0,0,' + (L > .6 ? .32 : .45) + ')'; f.fillText(ch, cx - d * .6, cy + fs * .04 - d * .6);
          f.fillStyle = L > .6 ? shade(col, -.1) : shade(col, -.22); f.fillText(ch, cx, cy + fs * .04);
        }
      } else if (theme === 'a' && (c.k * 5 + style.ci * 3) % 4 === 0) {   // 진짜 장난감에 있는 동그란 사출 자국
        const rr = s * .15, d = Math.max(1, s * .02);
        f.lineWidth = Math.max(1, s * .02); f.strokeStyle = 'rgba(255,255,255,.4)'; f.beginPath(); f.arc(cx + d, cy + d, rr, 0, 7); f.stroke();
        f.strokeStyle = 'rgba(120,80,0,.28)'; f.beginPath(); f.arc(cx, cy, rr, 0, 7); f.stroke();
      }
    });
    // 한 덩어리로 보이게 비스듬한 빛줄기
    if (T.gloss) {
      const g = f.createLinearGradient(m, m + bb.h * s, m + bb.w * s, m); g.addColorStop(.3, 'rgba(255,255,255,0)'); g.addColorStop(.47, 'rgba(255,255,255,' + (.11 * T.gloss) + ')'); g.addColorStop(.56, 'rgba(255,255,255,0)');
      f.fillStyle = g; f.fillRect(0, 0, W, H);
    }
    // 가장자리 모따기: 왼쪽 위는 밝게, 오른쪽 아래는 어둡게 (윤곽 바깥 판의 그림자를 안쪽으로 드리움)
    const bev = s * (T.kind === 'wood' ? .05 : .06);
    f.save(); f.shadowBlur = bev * 1.1; f.shadowColor = 'rgba(255,255,255,' + (T.kind === 'wood' ? .6 : (L > .8 ? 1 : .8)) + ')'; f.shadowOffsetX = bev; f.shadowOffsetY = bev; f.drawImage(inv, 0, 0); f.restore();
    f.save(); f.shadowBlur = bev * 1.2; f.shadowColor = 'rgba(0,0,0,' + (L > .8 ? .3 : .42) + ')'; f.shadowOffsetX = -bev; f.shadowOffsetY = -bev * 1.1; f.drawImage(inv, 0, 0); f.restore();
    // 아주 고운 알갱이
    f.globalAlpha = T.kind === 'wood' ? .5 : .32; f.fillStyle = f.createPattern(noise(), 'repeat'); f.fillRect(0, 0, W, H); f.globalAlpha = 1;
    f.globalCompositeOperation = 'destination-in'; f.drawImage(mask, 0, 0); f.globalCompositeOperation = 'source-over';

    // ---- 아래 (바닥 그림자 + 옆면 두께) ----
    const under = mk(W, H), u = under.getContext('2d'), t = Math.max(1, Math.round(s * T.wall)), BIG = 10000;
    u.save(); u.shadowColor = 'rgba(0,0,0,.38)'; u.shadowBlur = s * .2; u.shadowOffsetX = s * .05 + BIG; u.shadowOffsetY = s * .13 + t; u.drawImage(mask, -BIG, 0); u.restore();
    u.save(); u.shadowColor = 'rgba(0,0,0,.5)'; u.shadowBlur = s * .05; u.shadowOffsetX = s * .012 + BIG; u.shadowOffsetY = s * .03 + t; u.drawImage(mask, -BIG, 0); u.restore();
    const wall = mk(W, H), wx = wall.getContext('2d');
    wx.drawImage(mask, 0, t); for (let i = 1; i < t; i++) wx.drawImage(mask, 0, i);
    wx.globalCompositeOperation = 'source-in';
    const wc = T.kind === 'wood' ? shade(col, -.42) : shade(col, -.3);
    wx.fillStyle = wc; wx.fillRect(0, 0, W, H);
    wx.globalCompositeOperation = 'source-atop';
    loc.forEach(c => { if (has[c.x + ',' + (c.y + 1)]) return; const x = m + c.x * s, y = m + c.y * s + s - r; const g = wx.createLinearGradient(0, y, 0, y + r + t); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.28)'); wx.fillStyle = g; wx.fillRect(x - 1, y, s + 2, r + t + 1); });
    u.drawImage(wall, 0, 0);

    hit = { face, under, m, w: W, h: H };
    CACHE.set(key, hit); if (CACHE.size > 260) CACHE.delete(CACHE.keys().next().value);
    return hit;
  }
  // 조각 하나를 한 장으로 (받침대 · 끌 때 쓰는 그림)
  function sprite(theme, cells, s, style) {
    const fr = fragment(theme, cells, s, style);
    if (!fr.one) { const c = mk(fr.w, fr.h), x = c.getContext('2d'); x.drawImage(fr.under, 0, 0); x.drawImage(fr.face, 0, 0); fr.one = c; }
    return fr;
  }

  // ---------- 판 ----------
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function tile(ctx, img, x, y, w, h, scale, ox, oy) {
    if (!img) return; ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(x - (ox || 0), y - (oy || 0)); ctx.scale(scale, scale);
    ctx.fillStyle = ctx.createPattern(img, 'repeat'); ctx.fillRect((ox || 0) / scale, (oy || 0) / scale, w / scale + 2, h / scale + 2); ctx.restore();
  }
  function cover(ctx, img, W, H) { if (!img) return; const k = Math.max(W / img.width, H / img.height), w = img.width * k, h = img.height * k; ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h); }
  // 안으로 파인 홈 (왼쪽 위 안쪽에 그림자, 오른쪽 아래에 밝은 턱)
  function well(ctx, x, y, w, h, r, o) {
    ctx.save(); rr(ctx, x, y, w, h, r); ctx.clip();
    if (o.fill) { ctx.fillStyle = o.fill; ctx.fillRect(x, y, w, h); }
    ctx.lineWidth = o.d * 2; ctx.shadowColor = o.shadow; ctx.shadowBlur = o.d * 1.6; ctx.shadowOffsetX = o.d * .7; ctx.shadowOffsetY = o.d * .9;
    ctx.strokeStyle = 'rgba(0,0,0,.9)'; rr(ctx, x - o.d, y - o.d, w + o.d * 2, h + o.d * 2, r + o.d); ctx.stroke();
    ctx.restore();
    if (o.rim) { ctx.save(); ctx.lineWidth = Math.max(1, o.d * .35); ctx.strokeStyle = o.rim; rr(ctx, x - .5, y - .5, w + 1.5, h + 1.5, r + 1); ctx.stroke(); ctx.restore(); }
  }
  // 화면 전체 바탕 + 판 + 조각 받침대. L = { W,H, bx,by,cell,N, pad, tray:{x,y,w,h}, dpr }
  function board(ctx, theme, L) {
    const s = L.cell, N = L.N, d = L.dpr, P = L.pad, bx = L.bx, by = L.by, S = s * N, tr = L.tray;
    ctx.clearRect(0, 0, L.W, L.H);
    if (theme === 'a') {
      // 흰 유아 식탁 판 (하코 사진 질감) + 아래 나무 테
      tile(ctx, IMG.tray, 0, 0, L.W, L.H, s / 150);
      let g = ctx.createRadialGradient(L.W / 2, L.H * .45, Math.min(L.W, L.H) * .3, L.W / 2, L.H * .45, Math.max(L.W, L.H) * .8); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(70,80,95,.24)'); ctx.fillStyle = g; ctx.fillRect(0, 0, L.W, L.H);
      // 판: 얕게 파인 큰 자리 + 칸마다 홈
      well(ctx, bx - P, by - P, S + P * 2, S + P * 2, s * .3, { fill: 'rgba(90,100,115,.07)', shadow: 'rgba(40,50,70,.5)', d: s * .09, rim: 'rgba(255,255,255,.95)' });
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) well(ctx, bx + x * s + s * .045, by + y * s + s * .045, s * .91, s * .91, s * .13, { fill: 'rgba(80,95,115,.075)', shadow: 'rgba(40,50,70,.42)', d: s * .05, rim: 'rgba(255,255,255,.85)' });
      well(ctx, tr.x, tr.y, tr.w, tr.h, s * .3, { fill: 'rgba(90,100,115,.06)', shadow: 'rgba(40,50,70,.42)', d: s * .08, rim: 'rgba(255,255,255,.95)' });
    } else if (theme === 'b') {
      cover(ctx, IMG.grass, L.W, L.H);
      let g = ctx.createLinearGradient(0, 0, 0, L.H); g.addColorStop(0, 'rgba(0,25,5,.62)'); g.addColorStop(.22, 'rgba(0,25,5,.18)'); g.addColorStop(.8, 'rgba(0,25,5,.2)'); g.addColorStop(1, 'rgba(0,25,5,.55)'); ctx.fillStyle = g; ctx.fillRect(0, 0, L.W, L.H);
      // 흙 내야 + 분필 선
      const X = bx - P, Y = by - P, Wd = S + P * 2;
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = s * .5; ctx.shadowOffsetY = s * .12; rr(ctx, X, Y, Wd, Wd, s * .42); ctx.fillStyle = '#a55a32'; ctx.fill(); ctx.restore();
      ctx.save(); rr(ctx, X, Y, Wd, Wd, s * .42); ctx.clip(); tile(ctx, IMG.dirt, X, Y, Wd, Wd, s / 110);
      g = ctx.createLinearGradient(X, Y, X + Wd, Y + Wd); g.addColorStop(0, 'rgba(255,220,180,.16)'); g.addColorStop(1, 'rgba(60,20,0,.22)'); ctx.fillStyle = g; ctx.fillRect(X, Y, Wd, Wd); ctx.restore();
      ctx.save(); ctx.lineWidth = Math.max(1.5, s * .045); ctx.strokeStyle = 'rgba(255,255,255,.85)'; rr(ctx, X + P * .32, Y + P * .32, Wd - P * .64, Wd - P * .64, s * .3); ctx.stroke(); ctx.restore();
      // 잔디 칸 (깎은 무늬가 바둑판처럼 번갈아)
      const gi = IMG.grass;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const cx = bx + x * s + s * .04, cy = by + y * s + s * .04, cw = s * .92;
        ctx.save(); rr(ctx, cx, cy, cw, cw, s * .14); ctx.clip();
        if (gi) { const k = gi.width / (S * 1.6); ctx.drawImage(gi, gi.width * .19 + x * s * k, gi.height * .1 + y * s * k, cw * k, cw * k, cx, cy, cw, cw); } else { ctx.fillStyle = '#3d8f2c'; ctx.fillRect(cx, cy, cw, cw); }
        ctx.fillStyle = (x + y) % 2 ? 'rgba(0,30,0,.2)' : 'rgba(255,255,200,.07)'; ctx.fillRect(cx, cy, cw, cw);
        ctx.restore();
        well(ctx, cx, cy, cw, cw, s * .14, { shadow: 'rgba(0,20,0,.75)', d: s * .055, rim: 'rgba(255,225,190,.3)' });
      }
      // 조각 받침대 = 더그아웃 앞 흙
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = s * .4; ctx.shadowOffsetY = s * .1; rr(ctx, tr.x, tr.y, tr.w, tr.h, s * .42); ctx.fillStyle = '#a55a32'; ctx.fill(); ctx.restore();
      ctx.save(); rr(ctx, tr.x, tr.y, tr.w, tr.h, s * .42); ctx.clip(); tile(ctx, IMG.dirt, tr.x, tr.y, tr.w, tr.h, s / 110, 40, 90); ctx.fillStyle = 'rgba(40,12,0,.2)'; ctx.fillRect(tr.x, tr.y, tr.w, tr.h); ctx.restore();
      ctx.save(); ctx.lineWidth = Math.max(1.5, s * .04); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.setLineDash([s * .3, s * .22]); rr(ctx, tr.x + P * .32, tr.y + P * .32, tr.w - P * .64, tr.h - P * .64, s * .3); ctx.stroke(); ctx.restore();
    } else {
      // 남색 펠트 위 호두나무 판
      tile(ctx, IMG.felt, 0, 0, L.W, L.H, s / 130);
      let g = ctx.createRadialGradient(L.W / 2, L.H * .45, Math.min(L.W, L.H) * .25, L.W / 2, L.H * .45, Math.max(L.W, L.H) * .75); g.addColorStop(0, 'rgba(120,150,255,.10)'); g.addColorStop(1, 'rgba(0,0,10,.5)'); ctx.fillStyle = g; ctx.fillRect(0, 0, L.W, L.H);
      const plank = (X, Y, Wd, Hd, ox) => {
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = s * .55; ctx.shadowOffsetX = s * .06; ctx.shadowOffsetY = s * .2; rr(ctx, X, Y, Wd, Hd, s * .34); ctx.fillStyle = '#4a2a17'; ctx.fill(); ctx.restore();
        ctx.save(); rr(ctx, X, Y, Wd, Hd, s * .34); ctx.clip();
        if (IMG.walnut) { const k = Math.max(Wd, Hd) / (IMG.walnut.width * .62); ctx.drawImage(IMG.walnut, ox, ox * .6, Wd / k, Hd / k, X, Y, Wd, Hd); }
        const gg = ctx.createLinearGradient(X, Y, X + Wd * .7, Y + Hd); gg.addColorStop(0, 'rgba(255,220,170,.16)'); gg.addColorStop(.5, 'rgba(255,220,170,0)'); gg.addColorStop(1, 'rgba(0,0,0,.25)'); ctx.fillStyle = gg; ctx.fillRect(X, Y, Wd, Hd);
        // 판 가장자리 모따기
        ctx.lineWidth = s * .12; ctx.shadowBlur = s * .06; ctx.shadowColor = 'rgba(255,225,180,.7)'; ctx.shadowOffsetX = s * .05; ctx.shadowOffsetY = s * .05; ctx.strokeStyle = '#000'; rr(ctx, X - s * .06, Y - s * .06, Wd + s * .12, Hd + s * .12, s * .4); ctx.stroke();
        ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowOffsetX = -s * .05; ctx.shadowOffsetY = -s * .06; ctx.stroke();
        ctx.restore();
      };
      plank(bx - P, by - P, S + P * 2, S + P * 2, 60);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) well(ctx, bx + x * s + s * .04, by + y * s + s * .04, s * .92, s * .92, s * .1, { fill: 'rgba(20,8,0,.34)', shadow: 'rgba(0,0,0,.8)', d: s * .06, rim: 'rgba(255,215,160,.28)' });
      plank(tr.x, tr.y, tr.w, tr.h, 300);
      well(ctx, tr.x + P * .55, tr.y + P * .55, tr.w - P * 1.1, tr.h - P * 1.1, s * .24, { fill: 'rgba(20,8,0,.3)', shadow: 'rgba(0,0,0,.75)', d: s * .07, rim: 'rgba(255,215,160,.26)' });
    }
  }
  return { THEMES, LETTERS, load, fragment, sprite, board, bbox, rr, shade, clear() { CACHE.clear(); } };
})();
