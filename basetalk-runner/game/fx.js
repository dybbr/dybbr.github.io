// 판정 이펙트 (BR-엔진-09): 입자 풀(최대 300, 재사용)·충격파 링·섬광·야구공 실밥·먼지·레인 붉은 번쩍·동시치기 빛줄기
// 판정 글자(금속 금/은/회색/빨강 + 빛 훑기 + ±ms), 콤보 마일스톤 테두리 훑기·배너. Canvas 2D만.
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const TAU = Math.PI * 2, MAX = 300;
const pool = Array.from({ length: MAX }, () => ({ life: 0 }));
let cursor = 0, rings = [], flashes = [], seams = [], lanes = [], beams = [], balls = [], flares = [];

export function resetFx() { pool.forEach(p => (p.life = 0)); rings = []; flashes = []; seams = []; lanes = []; beams = []; balls = []; flares = []; }

// 빈 칸을 돌려 쓰고, 꽉 차면 가장 오래된 칸을 덮어씀 → 동시 최대 300개, 할당 없음
function spawn(x, y, vx, vy, life, color, size, grav, drag, trail) {
  const p = pool[cursor]; cursor = (cursor + 1) % MAX;
  Object.assign(p, { x, y, vx, vy, life, max: life, color, size, grav, drag, trail });
}
const col = (o, a, t) => (o.hue != null ? `hsla(${(o.hue + t * 0.5) % 360},100%,${o.li || 66}%,${a})` : `rgba(${o.color},${a})`);
let low = false; // 저사양 폰: 입자 줄임 (main.js가 FPS를 보고 켬)
export const setFxLow = v => (low = v);
const count = n => Math.max(1, Math.round(n * (RM.matches || low ? 0.3 : 1)));

// lv: HOMERUN 강도 1~5 (연속 HOMERUN·피버로 상승), dir: 공이 날아갈 방향 (-1 왼쪽 / 1 오른쪽)
export function judgeFx(judgment, x, y, laneX, laneW, t, lv = 1, dir = 1, fever = false) {
  if (judgment === 'homerun') {
    const h0 = (t * 0.5) % 360, li = 58 + 3 * lv; // 무지개 시작 색, lv 클수록 밝게
    if (fever) lanes.push({ x: laneX, w: laneW, at: t, dur: 300, rainbow: true, lv });
    // 배트에 맞는 순간: 납작한 섬광 + 판정선 따라 가로 빛줄기 + 납작한 충격파 (위로 퍼지지 않게)
    flashes.push({ x, y, r: 44 + 8 * lv, color: '255,255,255', at: t, dur: 120, sy: 0.5 }, { x, y, r: 56 + 12 * lv, hue: h0, li, at: t, dur: 240, sy: 0.45 });
    flares.push({ x, y, at: t, dur: 220, w: 120 + 45 * lv, lv, hue: h0 });
    rings.push({ x, y, hue: h0, li, at: t, dur: 240, r0: 12, r1: 44 + 9 * lv, w: 5, sy: 0.45 });
    if (lv >= 2) rings.push({ x, y, hue: h0 + 120, li, at: t + 40, dur: 240, r0: 10, r1: 60 + 12 * lv, w: 3, sy: 0.4 });
    if (lv >= 4) rings.push({ x, y, hue: h0 + 240, li, at: t + 70, dur: 220, r0: 8, r1: 74 + 12 * lv, w: 2, sy: 0.35 });
    seams.push({ x, y, at: t, dur: 260, rot: Math.random() * TAU });
    balls.push({ x, y, dir, at: t, dur: 280, lv }); // 맞은 공이 궤적을 그리며 옆으로 날아감
    for (let i = 0, n = count(12 + 6 * lv); i < n; i++) { // 불꽃: 옆으로 낮게, 0.3초 안에 사그라듦
      const a = (Math.random() < 0.65 ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI : 0)) + (Math.random() - 0.5) * 0.9 - (Math.random() * 0.35) * (dir > 0 ? 1 : -1), v = 3 + Math.random() * (3 + lv);
      spawn(x, y, Math.cos(a) * v, Math.sin(a) * v * 0.5 - Math.random() * 1.2, 160 + Math.random() * 130, `hsl(${(h0 + i * 360 / n) % 360},100%,${li + 6}%)`, 1.4 + Math.random() * 1.6, 0.28, 0.93, true);
    }
  } else if (judgment === 'hit') {
    flashes.push({ x, y, r: 50, color: '54,230,255', at: t, dur: 150 });
    rings.push({ x, y, color: '120,240,255', at: t, dur: 320, r0: 12, r1: 60, w: 4 });
    for (let i = 0, n = count(10); i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 2 + Math.random() * 3.5;
      spawn(x, y, Math.cos(a) * v, Math.sin(a) * v, 300 + Math.random() * 200, i % 2 ? '#36E6FF' : '#E8FDFF', 1.4 + Math.random(), 0.12, 0.95, true);
    }
  } else if (judgment === 'bunt') {
    for (let i = 0, n = count(8); i < n; i++) {
      const a = Math.random() * TAU, v = 0.4 + Math.random() * 1.2;
      spawn(x + (Math.random() - 0.5) * 20, y, Math.cos(a) * v, Math.sin(a) * v * 0.4 - 0.4, 450 + Math.random() * 250, 'rgba(230,230,230,.55)', 4 + Math.random() * 5, -0.005, 0.97, false);
    }
  } else if (judgment === 'out') {
    lanes.push({ x: laneX, w: laneW, at: t, dur: 260 });
  }
}

// 롱노트 홀드 중: 판정선에서 작은 불꽃이 계속 튐 (낮게·짧게, 위 레인 시야 유지)
export function holdSpark(x, y, w) {
  for (let i = 0; i < count(2); i++) spawn(x + (Math.random() - 0.5) * w * 0.6, y, (Math.random() - 0.5) * 2.4, -1 - Math.random() * 2.6, 170 + Math.random() * 110, ['#FFE27A', '#FFFFFF', '#FFB347'][i % 3], 1.1 + Math.random() * 0.8, 0.24, 0.94, true);
}
// 롱노트 끝: 성공이면 짧은 마무리 섬광·링 (실패는 몸통 회색으로 따로 표시)
export function holdEndFx(x, y, t, ok) {
  if (!ok) return;
  flashes.push({ x, y, r: 42, color: '255,250,220', at: t, dur: 170, sy: 0.6 });
  rings.push({ x, y, color: '255,225,140', at: t, dur: 220, r0: 10, r1: 42, w: 4, sy: 0.5 });
}

// 틱(롱노트 홀드): 작은 불티 2개 + 작은 펄스 링
export function tickFx(x, y, t) {
  if (t != null) rings.push({ x, y, color: '255,240,180', at: t, dur: 150, r0: 6, r1: 22, w: 2, sy: 0.5 });
  for (let i = 0; i < count(2); i++) spawn(x + (Math.random() - 0.5) * 16, y, (Math.random() - 0.5) * 1.5, -1.5 - Math.random() * 2, 260, '#FFD23F', 1.3, 0.08, 0.96, true);
}

// 동시치기 성공: 레인 사이를 잇는 빛줄기
export function chordFx(x1, x2, y, t) { beams.push({ x1, x2, y, at: t, dur: 320 }); }

export function drawFx(g, t, dt, H) {
  const k16 = Math.min(3, dt / 16.7);
  g.save();
  g.globalCompositeOperation = 'lighter';
  // OUT: 레인이 잠깐 붉게
  lanes = lanes.filter(l => t - l.at < l.dur);
  for (const l of lanes) {
    if (l.rainbow) {
      const a = (1 - (t - l.at) / l.dur) * (0.18 + 0.04 * l.lv), lg = g.createLinearGradient(0, 0, 0, H);
      for (let s = 0; s <= 8; s++) lg.addColorStop(s / 8, `hsla(${(t * 0.6 + s * 45) % 360},100%,62%,${a * (0.15 + 0.85 * (s / 8) ** 2)})`);
      g.fillStyle = lg; g.fillRect(l.x, 0, l.w, H);
      continue;
    }
    const a = 1 - (t - l.at) / l.dur, lg = g.createLinearGradient(0, 0, 0, H);
    lg.addColorStop(0, 'rgba(255,0,40,0)'); lg.addColorStop(0.8, `rgba(255,20,50,${0.5 * a})`); lg.addColorStop(1, `rgba(255,20,50,${0.2 * a})`);
    g.fillStyle = lg; g.fillRect(l.x, 0, l.w, H);
  }
  // 섬광
  flashes = flashes.filter(f => t - f.at < f.dur);
  for (const f of flashes) {
    const a = 1 - (t - f.at) / f.dur, rg = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r), sy = f.sy || 1;
    rg.addColorStop(0, col(f, 0.95 * a, t)); rg.addColorStop(1, col(f, 0, t));
    g.save(); g.translate(f.x, f.y); g.scale(1, sy); g.translate(-f.x, -f.y);
    g.fillStyle = rg; g.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2); g.restore();
  }
  // 충격파 링
  rings = rings.filter(r => t - r.at < r.dur);
  for (const r of rings) {
    const k = (t - r.at) / r.dur;
    if (k < 0) continue;
    g.strokeStyle = col(r, 1 - k, t); g.lineWidth = r.w * (1 - k) + 0.5;
    const rr = r.r0 + (r.r1 - r.r0) * (1 - (1 - k) ** 2);
    g.beginPath(); g.ellipse(r.x, r.y, rr, rr * (r.sy || 1), 0, 0, TAU); g.stroke();
  }
  // 동시치기 빛줄기
  beams = beams.filter(b => t - b.at < b.dur);
  for (const b of beams) {
    const a = 1 - (t - b.at) / b.dur, bg = g.createLinearGradient(0, b.y - 10, 0, b.y + 10);
    bg.addColorStop(0, 'rgba(255,240,180,0)'); bg.addColorStop(0.5, `rgba(255,245,200,${0.9 * a})`); bg.addColorStop(1, 'rgba(255,240,180,0)');
    g.fillStyle = bg; g.fillRect(b.x1, b.y - 10, b.x2 - b.x1, 20);
  }
  // 판정선 따라 가로 빛줄기 (아나모픽 플레어)
  flares = flares.filter(f => t - f.at < f.dur);
  for (const f of flares) {
    const k = (t - f.at) / f.dur, a = (1 - k) ** 1.5, w = f.w * (0.6 + 0.4 * k), h = 3 + f.lv;
    const fg = g.createLinearGradient(f.x - w, 0, f.x + w, 0);
    for (let s = 0; s <= 6; s++) fg.addColorStop(s / 6, `hsla(${(f.hue + t * 0.5 + s * 60) % 360},100%,70%,${a * Math.sin(Math.PI * s / 6) ** 0.6})`);
    g.fillStyle = fg; g.fillRect(f.x - w, f.y - h / 2, w * 2, h);
    g.fillStyle = `rgba(255,255,255,${0.7 * a})`; g.fillRect(f.x - w * 0.25, f.y - 1, w * 0.5, 2); // 가운데 흰 심
  }
  // 맞은 공: 판정선 근처에서 낮은 포물선으로 레인 바깥쪽으로 날아감 (금빛 궤적)
  balls = balls.filter(b => t - b.at < b.dur);
  for (const b of balls) {
    const k = (t - b.at) / b.dur, dist = 150 + 45 * b.lv, hgt = 26 + 6 * b.lv;
    const pos = q => { const e = 1 - (1 - Math.max(0, q)) ** 2; return [b.x + b.dir * dist * e, b.y - hgt * Math.sin(Math.PI * Math.min(1, e * 0.95))]; };
    for (let i = 0; i < 6; i++) {
      const [x0, y0] = pos(k - (i + 1) * 0.05), [x1, y1] = pos(k - i * 0.05);
      g.strokeStyle = `hsla(${(t * 0.5 + i * 50) % 360},100%,65%,${(1 - i / 6) * (1 - k)})`; g.lineWidth = (4 + b.lv) * (1 - i / 7);
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    }
    const [bx, by] = pos(k), r = 7 * (1 - 0.35 * k);
    g.globalAlpha = 1 - k ** 3;
    const bg = g.createRadialGradient(bx - r * 0.3, by - r * 0.3, 0.5, bx, by, r);
    bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, '#c9c9c0');
    g.fillStyle = bg; g.beginPath(); g.arc(bx, by, r, 0, TAU); g.fill();
    g.globalAlpha = 1;
  }
  // 입자 (잔상 = 속도 방향 꼬리)
  g.lineCap = 'round';
  for (const p of pool) {
    if (p.life <= 0) continue;
    p.life -= dt;
    p.vx *= p.drag ** k16; p.vy = p.vy * p.drag ** k16 + p.grav * k16;
    p.x += p.vx * k16; p.y += p.vy * k16;
    const a = Math.max(0, p.life / p.max);
    if (p.trail) {
      g.strokeStyle = p.color; g.globalAlpha = a; g.lineWidth = p.size;
      g.beginPath(); g.moveTo(p.x - p.vx * 3, p.y - p.vy * 3); g.lineTo(p.x, p.y); g.stroke();
    } else {
      g.globalAlpha = a * 0.8; g.fillStyle = p.color;
      g.beginPath(); g.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, TAU); g.fill();
    }
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  // 야구공 실밥 무늬 원: 회전하며 커지고 사라짐
  seams = seams.filter(s => t - s.at < s.dur);
  for (const s of seams) {
    const k = (t - s.at) / s.dur, r = 16 + 22 * k;
    g.save(); g.translate(s.x, s.y); g.rotate(s.rot + k * 4);
    g.globalAlpha = 1 - k; g.strokeStyle = '#ffffff'; g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
    g.strokeStyle = '#e8404c'; g.lineWidth = 1.6;
    for (const side of [-1, 1]) {
      g.beginPath(); g.arc(side * r * 1.25, 0, r * 0.9, side > 0 ? Math.PI - 0.8 : -0.8, side > 0 ? Math.PI + 0.8 : 0.8); g.stroke();
      for (let i = -2; i <= 2; i++) { // 실밥 바늘땀
        const an = (side > 0 ? Math.PI : 0) + i * 0.3, cx = side * r * 1.25 + Math.cos(an) * r * 0.9, cy = Math.sin(an) * r * 0.9;
        g.beginPath(); g.moveTo(cx - 2.5, cy - 2); g.lineTo(cx + 2.5, cy + 2); g.stroke();
      }
    }
    g.restore();
  }
  g.restore();
}

// ---------- 판정 글자 ----------
const STYLE = {
  homerun: { stops: [[0, '#fffbe0'], [0.35, '#ffe066'], [0.55, '#b8820f'], [0.75, '#ffe48a'], [1, '#8a5e00']], glow: 'rgba(255,200,60,.9)', sweep: true },
  hit: { stops: [[0, '#ffffff'], [0.4, '#d5dbe4'], [0.58, '#6f7886'], [0.8, '#e9edf3'], [1, '#8a93a1']], glow: 'rgba(120,230,255,.7)', sweep: true },
  bunt: { stops: [[0, '#c9ced8'], [1, '#7d8496']], glow: 'rgba(0,0,0,0)', sweep: false },
  out: { stops: [[0, '#ff7a9c'], [0.5, '#ff2e55'], [1, '#a3001e']], glow: 'rgba(255,0,40,.8)', sweep: false },
};
const NAME = { homerun: 'HOMERUN', hit: 'HIT', bunt: 'BUNT', out: 'OUT' };
const tc = document.createElement('canvas'), tx = tc.getContext('2d');
tc.width = 420; tc.height = 90;

// last = { judgment, at, delta? }, showMs = ±ms 표시 여부
export function drawJudge(g, last, t, cx, cy, showMs) {
  const st = STYLE[last.judgment], age = t - last.at, hr = last.judgment === 'homerun', life = 620;
  if (!st || age > life) return;
  const rm = RM.matches, pop = Math.min(1, age / 150);
  const scale = rm ? 1 : 1.35 - 0.35 * (1 - (1 - pop) ** 3), rise = rm ? 0 : -16 * Math.sin(Math.min(1, age / 260) * Math.PI);
  const shake = last.judgment === 'out' && !rm && age < 240 ? Math.sin(age / 18) * 5 * (1 - age / 240) : 0;
  // 오프스크린에 그라디언트 글자 + 빛 훑기
  tx.clearRect(0, 0, tc.width, tc.height);
  tx.font = '900 56px Impact,"Arial Black",sans-serif'; tx.textAlign = 'center'; tx.textBaseline = 'middle';
  let gr;
  if (hr) { // 무지개가 글자를 따라 흐름
    gr = tx.createLinearGradient(60, 0, tc.width - 60, 0);
    for (let s = 0; s <= 6; s++) gr.addColorStop(s / 6, `hsl(${(t * 0.4 + s * 60) % 360},100%,62%)`);
  } else { gr = tx.createLinearGradient(0, 18, 0, 72); st.stops.forEach(([o, c]) => gr.addColorStop(o, c)); }
  tx.fillStyle = gr; tx.fillText(NAME[last.judgment], tc.width / 2, tc.height / 2);
  if (hr) { tx.globalCompositeOperation = 'source-atop'; const hl = tx.createLinearGradient(0, 20, 0, 70); hl.addColorStop(0, 'rgba(255,255,255,.55)'); hl.addColorStop(0.45, 'rgba(255,255,255,0)'); hl.addColorStop(1, 'rgba(0,0,0,.25)'); tx.fillStyle = hl; tx.fillRect(0, 0, tc.width, tc.height); tx.globalCompositeOperation = 'source-over'; } // 금속 광택
  tx.lineWidth = 1.5; tx.strokeStyle = 'rgba(0,0,0,.45)'; tx.strokeText(NAME[last.judgment], tc.width / 2, tc.height / 2);
  const sweepDur = 450;
  if (st.sweep && !rm && age < sweepDur) {
    const sx = -60 + (age / sweepDur) * (tc.width + 120), sg = tx.createLinearGradient(sx - 40, 0, sx + 40, tc.height);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,.95)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    tx.globalCompositeOperation = 'source-atop'; tx.fillStyle = sg; tx.fillRect(0, 0, tc.width, tc.height); tx.globalCompositeOperation = 'source-over';
  }
  g.save();
  g.globalAlpha = age > 450 ? 1 - (age - 450) / 170 : 1;
  g.translate(cx + shake, cy + rise); g.scale(scale, scale);
  g.shadowColor = hr ? `hsla(${(t * 0.4) % 360},100%,60%,.9)` : st.glow; g.shadowBlur = 22;
  g.drawImage(tc, -tc.width / 2, -tc.height / 2);
  g.restore();
  // ±ms: 빠름 FAST 파랑 / 느림 SLOW 주황
  if (showMs && last.delta != null && last.judgment !== 'out' && age < life) {
    const d = Math.round(last.delta), fast = d < 0;
    g.font = '700 15px Consolas,"Malgun Gothic",monospace'; g.textAlign = 'center';
    g.fillStyle = d === 0 ? '#e8ecff' : fast ? '#5ab4ff' : '#ff9d4d';
    g.fillText(d === 0 ? '±0ms' : `${fast ? 'FAST' : 'SLOW'} ${d > 0 ? '+' : ''}${d}ms`, cx, cy + 40);
  }
}

// 콤보 마일스톤: 화면 테두리를 빛이 훑고 'N COMBO!' 배너
export function drawMilestone(g, m, t, W, H) {
  const age = t - m.at;
  if (age > 1400) return;
  const rm = RM.matches, per = 2 * (W + H);
  g.save();
  if (!rm && age < 900) {
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = 'rgba(255,220,120,.95)'; g.lineWidth = 6; g.shadowColor = '#FFD23F'; g.shadowBlur = 18;
    g.setLineDash([per * 0.18, per * 0.32]); g.lineDashOffset = -per * (age / 900);
    g.strokeRect(3, 3, W - 6, H - 6);
    g.setLineDash([]);
    g.globalCompositeOperation = 'source-over';
  }
  const k = Math.min(1, age / 220), out = age > 1100 ? (age - 1100) / 300 : 0;
  g.globalAlpha = 1 - out; g.shadowBlur = 0;
  const by = 150, bx = rm ? W / 2 : W / 2 - (1 - k) ** 2 * W * 0.6; // 왼쪽에서 미끄러져 들어옴
  const bg = g.createLinearGradient(0, by - 30, 0, by + 30);
  bg.addColorStop(0, 'rgba(255,46,136,.0)'); bg.addColorStop(0.5, 'rgba(40,10,60,.85)'); bg.addColorStop(1, 'rgba(255,46,136,0)');
  g.fillStyle = bg; g.fillRect(0, by - 32, W, 64);
  g.font = '900 46px Impact,"Arial Black",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const tg = g.createLinearGradient(0, by - 24, 0, by + 24);
  tg.addColorStop(0, '#fffbe0'); tg.addColorStop(0.5, '#FFD23F'); tg.addColorStop(1, '#ff8a00');
  g.fillStyle = tg; g.shadowColor = '#FF2E88'; g.shadowBlur = 20;
  g.fillText(`${m.n} COMBO!`, bx, by);
  g.restore();
  g.textBaseline = 'alphabetic';
}
