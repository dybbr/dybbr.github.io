// [D9-01] 야구 블록 퍼즐 「더블 플레이」 — 서버 없이 이 폴더만으로 도는 독립 게임. 팀 이름·캐릭터·색·음악은 config.js 에서 바꿈.
// 규칙: 두 칸 블록을 옮기고 돌려 쌓는다 → 같은 그림 3개가 붙으면 팡 → 연달아 터지면 2루타·3루타·홈런 → 주자가 들어오면 득점, 득점이 쌓이면 황금공.
(() => {
'use strict';
const CFG = window.BLOCKS_CONFIG || {};
const QS = new URLSearchParams(location.search);
const $ = id => document.getElementById(id);
const ROOT = CFG.storage || 'blocks.', PRE = ROOT + 'a.';
const store = {
  get(k, d) { try { const v = localStorage.getItem(PRE + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(PRE + k, JSON.stringify(v)); } catch (e) { } },
};
const flag = { get(k, d) { try { const v = localStorage.getItem(ROOT + k); return v == null ? d : v !== '0'; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(ROOT + k, v ? '1' : '0'); } catch (e) { } } };
// 난수 (?seed= 로 고정 가능: 캡처·시험용)
let seed = (+QS.get('seed') || (Date.now() & 0x7fffffff)) >>> 0;
const rand = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rnd = n => Math.floor(rand() * n);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const FONT = '"BRGame","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
const C_MAIN = (CFG.colors && CFG.colors.main) || '#36e6ff', C_ACC = (CFG.colors && CFG.colors.accent) || '#ff2e88', C_GOLD = (CFG.colors && CFG.colors.gold) || '#ffd23f';
const T = Object.assign({ en: 'DOUBLE PLAY', ko: '더블 플레이', sub: '블록 퍼즐' }, CFG.title);
const TEAM = (CFG.team && CFG.team.name) || '';
// 다음 블록 보기 모양 (D9-02 시안): a 큰 NEXT 카드 / b 판 안 미리보기 / c 판 옆 대기석 줄. ?nx= 로 바꿔 볼 수 있음
const NX = ['a', 'b', 'c'].includes(QS.get('nx')) ? QS.get('nx') : (CFG.nextStyle || '0');
const GOLD = 9, GOLD_EVERY = CFG.rules && CFG.rules.goldEvery != null ? +CFG.rules.goldEvery : 4;
const HELP = '<h4>조작</h4><b>끌기</b> 옮기기 · <b>톡</b> 돌리기<br><b>아래로 휙</b> 한 번에 뚝<br><b>천천히 끌어내리기</b> 빨리 내리기<br><span class="kb"><kbd>←</kbd> <kbd>→</kbd> 옮기기 <kbd>↑</kbd> 돌리기 <kbd>Space</kbd> 뚝</span>';

// 난이도: 올스타 하나 (D9-03, 팀 순위 공정하게). 그림 가짓수와 떨어지는 빠르기
const DIFFS = [
  // [D9-03] 팀 순위를 공정하게: 난이도 고르기 없이 가장 어려운 올스타 하나로 (순위 칸 이름 'allstar' 유지)
  { id: 'allstar', ko: '올스타', en: 'ALL-STAR', tip: '모두 같은 조건 · 팀 순위 도전', kinds: [5, 6], kindsAt: 5, sp: 1.4, spK: 0.42, c: C_ACC },
];
const bestOf = id => store.get('best.' + id, 0);
let diff = DIFFS[0];
const GRADES = [[20000, 'S', '전설의 4번 타자'], [10000, 'A', '올스타 선수'], [4000, 'B', '든든한 주전'], [0, 'C', '떠오르는 유망주']];

// ---------- 화면 요소 ----------
const cv = $('cv'), ctx = cv.getContext('2d'), cvN = $('cvNext'), ctxN = cvN.getContext('2d');
const COLS = 6, ROWS = 14, VROWS = 12;   // 위 2줄은 보이지 않는 대기 줄
let cell = 40, dpr = 1, W = 240, H = 480;
let grid = [], uid = 0;
let state = 'title'; // title | play | pause | over
let practice = null; // 연습 모드일 때 { i: 단계 }
let score = 0, best = bestOf(diff.id), level = 1, cleared = 0, playT = 0;
const fx = { parts: [], texts: [], beams: [], banner: null, shake: 0, flash: 0, fw: [] };
const input = { soft: false, held: 0, heldT: 0 };
const POP = 0.34;
const mk = t => ({ t, oy: 0, vy: 0, sq: 0, pt: 0, id: ++uid });
const bgImg = new Image();
const yOf = r => (r - 2) * cell;

function newGrid() { grid = []; for (let r = 0; r < ROWS; r++) grid.push(new Array(COLS).fill(null)); }
function eachBlock(fn) { for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const b = grid[r][c]; if (b) fn(b, r, c); } }
function busy() { for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const b = grid[r][c]; if (b && (b.oy > 0 || b.pt > 0)) return true; } return false; }
function isEmpty() { for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (grid[r][c]) return false; return true; }
function put(rows) { newGrid(); rows.forEach((row, i) => { const r = ROWS - rows.length + i; [...row].forEach((ch, c) => { if (ch !== '.') grid[r][c] = mk(+ch); }); }); }
function gravity() {
  let moved = false;
  for (let c = 0; c < COLS; c++) {
    let w = ROWS - 1;
    for (let r = ROWS - 1; r >= 0; r--) {
      const b = grid[r][c]; if (!b) continue;
      if (b.pt > 0) { w = r - 1; continue; }            // 터지는 중인 블록은 아직 받침대
      if (r !== w) { grid[w][c] = b; grid[r][c] = null; b.oy += (w - r); moved = true; }
      w--;
    }
  }
  return moved;
}
function updBlocks(dt) {
  let landed = 0;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const b = grid[r][c]; if (!b) continue;
    if (b.oy > 0) { b.vy = Math.min(b.vy + 70 * dt, 34); b.oy -= b.vy * dt; if (b.oy <= 0) { b.oy = 0; b.vy = 0; b.sq = 1; landed++; } }
    if (b.sq > 0) b.sq = Math.max(0, b.sq - dt * 6);
    if (b.pt > 0) { b.pt -= dt; if (b.pt <= 0) { grid[r][c] = null; burst((c + 0.5) * cell, yOf(r) + cell / 2, b.t === GOLD ? C_GOLD : BlockArt.color(b.t), 7); } }
  }
  return landed;
}

// ---------- 효과 ----------
const on3 = () => !!(window.D3 && D3.on);   // [D53-02] 3D 화면이면 판 · 블록 · 불꽃은 view3d.js 가 그림 (글자 · 손가락 안내만 여기서)
function burst(x, y, color, n) {
  if (on3()) { const u = 56 / cell; D3.fx.sparks(x * u, y * u, Math.min(n, 16), [color, color, '#ffffff'], 40); return; }
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = (1.5 + Math.random() * 4) * cell; fx.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - cell * 2, t: 0, life: 0.35 + Math.random() * 0.4, color: Math.random() < 0.3 ? '#ffffff' : color, s: (0.07 + Math.random() * 0.13) * cell, star: Math.random() < 0.35 }); }
  if (fx.parts.length > 420) fx.parts.splice(0, fx.parts.length - 420);
}
function floatText(x, y, text, color, size) { fx.texts.push({ x, y, text, color: color || '#fff', t: 0, size: size || 0.5 }); }
function banner(text, sub, color, dur) { fx.banner = { text, sub, color: color || C_GOLD, t: 0, dur: dur || 1.25 }; }
function fireworks(n) { for (let i = 0; i < n; i++) fx.fw.push({ t: i * 0.16, x: (0.15 + Math.random() * 0.7) * W, y: (0.12 + Math.random() * 0.45) * H, color: [C_MAIN, C_ACC, C_GOLD, '#7dff8a'][i % 4] }); }
function fxUpdate(dt) {
  for (const p of fx.parts) { p.t += dt; p.vy += cell * 16 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  fx.parts = fx.parts.filter(p => p.t < p.life);
  for (const t of fx.texts) t.t += dt; fx.texts = fx.texts.filter(t => t.t < 0.9);
  for (const b of fx.beams) b.t += dt; fx.beams = fx.beams.filter(b => b.t < 0.38);
  if (fx.banner) { fx.banner.t += dt; if (fx.banner.t >= fx.banner.dur) fx.banner = null; }
  for (const f of fx.fw) { f.t -= dt; if (f.t <= 0 && !f.done) { f.done = true; burst(f.x, f.y, f.color, 26); } }
  fx.fw = fx.fw.filter(f => !f.done);
  if (fx.shake > 0) fx.shake = Math.max(0, fx.shake - dt * 2.4);
  if (fx.flash > 0) fx.flash = Math.max(0, fx.flash - dt * 2.2);
}

// ---------- 점수판 ----------
const hud = { score: -1, best: -1, lv: '' };
const fmt = n => n.toLocaleString('en-US');
function addScore(n) { score += Math.round(n); if (!practice && score > best) { best = score; hud.newBest = true; } }
function saveBest() { if (!practice && best > bestOf(diff.id)) store.set('best.' + diff.id, best); }
function hudUpdate() {
  if (hud.score !== score) { hud.score = score; $('vScore').textContent = fmt(score); }
  if (hud.best !== best) { hud.best = best; $('vBest').textContent = fmt(best); }
  if (NX === 'a') { const t = practice ? '연습' : level + '회'; if (hud.lv2 !== t) { hud.lv2 = t; $('vLv2').textContent = t; } }
  const lv = practice ? '연습' : level + '회'; if (hud.lv !== lv) { hud.lv = lv; $('vLv').textContent = lv; }
}
let mascT = 0;
function masc(kind, text, ms) {
  const m = CFG.mascot || {}; const src = m[kind] || m.normal; if (!src) return;
  const img = $('mImg'); if (img.getAttribute('src') !== src) img.src = src;
  $('mTxt').textContent = text; $('say').textContent = text; $('ttl').classList.add('saying'); const mc = $('masc'); mc.classList.remove('show'); void mc.offsetWidth; mc.classList.add('show');
  clearTimeout(mascT); mascT = setTimeout(() => { mc.classList.remove('show'); $('ttl').classList.remove('saying'); if (m.normal) img.src = m.normal; $('mTxt').textContent = '3개 붙이면 팡!'; }, ms || 1700);
}
function setTip(html) { const t = $('tip'); t.innerHTML = html || ''; t.classList.toggle('show', !!html); }

// ---------- 그리기 공통 ----------
function tile(t, x, y, s, o) {
  if (on3()) return;
  o = o || {}; const sc = o.sc == null ? 1 : o.sc, sx = (o.sx || 1) * sc, sy = (o.sy || 1) * sc;
  const w = s * sx, h = s * sy, sp = BlockArt.sprite(t, s * dpr);
  const dx = x + (s - w) / 2, dy = o.bottom ? y + s - h : y + (s - h) / 2;
  if (o.al != null) ctx.globalAlpha = o.al;
  ctx.drawImage(sp, dx, dy, w, h);
  if (o.flash) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = o.flash; ctx.drawImage(sp, dx, dy, w, h); ctx.globalCompositeOperation = 'source-over'; }
  ctx.globalAlpha = 1;
}
const still = b => b && b.oy <= 0 && !(b.pt > 0) && b.t !== GOLD;
function drawLinks() {   // 같은 그림이 붙어 있으면 한 덩어리처럼 이어 보이게 (하나 더 붙이면 터진다는 표시)
  ctx.globalAlpha = 0.9;
  for (let r = 2; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const b = grid[r][c]; if (!still(b)) continue;
    const x = c * cell, y = yOf(r), rt = c + 1 < COLS && grid[r][c + 1], dn = r + 1 < ROWS && grid[r + 1][c];
    ctx.fillStyle = BlockArt.color(b.t);
    if (still(rt) && rt.t === b.t) ctx.fillRect(x + cell * 0.5, y + cell * 0.1, cell, cell * 0.8);
    if (still(dn) && dn.t === b.t) ctx.fillRect(x + cell * 0.1, y + cell * 0.5, cell * 0.8, cell);
  }
  ctx.globalAlpha = 1;
}
function drawBlocks() {
  if (on3()) return;
  drawLinks();
  eachBlock((b, r, c) => {
    const x = c * cell, y = yOf(r - b.oy), o = {};
    if (b.pt > 0) { const p = clamp(1 - b.pt / POP, 0, 1); if (b.pt > POP) { o.flash = 0.25; } else if (p < 0.4) { o.sc = 1 + 0.2 * (p / 0.4); o.flash = 0.75 * (1 - p / 0.4) + 0.15; } else { const q = (p - 0.4) / 0.6; o.sc = 1.2 * (1 - q * q); o.al = 1 - q * 0.5; } }
    else if (b.sq > 0) { const k = Math.sin(b.sq * Math.PI) * 0.15; o.sy = 1 - k; o.sx = 1 + k * 0.55; o.bottom = true; }
    if (y > H || y < -cell * 1.5) return;
    tile(b.t, x, y, cell, o);
  });
}
function txt(s, x, y, size, color, o) {
  o = o || {}; ctx.font = (o.w || 900) + ' ' + size + 'px ' + FONT; ctx.textAlign = o.al || 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  if (o.stroke) { ctx.lineWidth = o.sw || size * 0.2; ctx.strokeStyle = o.stroke; ctx.strokeText(s, x, y); }
  if (o.glow) { ctx.shadowColor = o.glow; ctx.shadowBlur = size * 0.6; }
  ctx.fillStyle = color; ctx.fillText(s, x, y); ctx.shadowBlur = 0;
}
function fitSize(s, size, maxW, w) { ctx.font = (w || 900) + ' ' + size + 'px ' + FONT; const tw = ctx.measureText(s).width; return tw > maxW ? size * maxW / tw : size; }
function star(x, y, r) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); ctx.fill(); }
function rrect(x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
function drawBoardBg() {
  if (on3()) { ctx.clearRect(-20, -20, W + 40, H + 40); return; }
  ctx.fillStyle = '#060a22'; ctx.fillRect(0, 0, W, H);
  if (bgImg.complete && bgImg.naturalWidth) {   // 판 안쪽에도 밤 야구장이 살짝 비치게
    const k = Math.max(W / bgImg.naturalWidth, H / bgImg.naturalHeight), w = bgImg.naturalWidth * k, h = bgImg.naturalHeight * k;
    ctx.globalAlpha = 0.34; ctx.drawImage(bgImg, (W - w) / 2, H - h, w, h); ctx.globalAlpha = 1;
  }
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(6,10,34,.55)'); g.addColorStop(1, 'rgba(6,10,34,.25)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,.028)'; for (let c = 1; c < COLS; c += 2) ctx.fillRect(c * cell, 0, cell, H);
  ctx.strokeStyle = 'rgba(140,160,255,.07)'; ctx.lineWidth = 1; ctx.beginPath();
  for (let c = 1; c < COLS; c++) { ctx.moveTo(c * cell + 0.5, 0); ctx.lineTo(c * cell + 0.5, H); }
  ctx.stroke();
  if (G.dng) { const a = 0.1 + 0.08 * Math.sin(playT * 9), dg = ctx.createLinearGradient(0, 0, 0, cell * 4); dg.addColorStop(0, 'rgba(255,50,60,' + (a + 0.2) + ')'); dg.addColorStop(1, 'rgba(255,50,60,0)'); ctx.fillStyle = dg; ctx.fillRect(0, 0, W, cell * 4); }
}
function drawFx() {
  for (const b of fx.beams) { const k = 1 - b.t / 0.38; ctx.globalAlpha = k; ctx.strokeStyle = '#fff6c4'; ctx.lineWidth = cell * 0.12 * k + 1; ctx.shadowColor = C_GOLD; ctx.shadowBlur = cell * 0.4; ctx.beginPath(); ctx.moveTo(b.x0, b.y0); ctx.lineTo(b.x1, b.y1); ctx.stroke(); ctx.shadowBlur = 0; }
  for (const p of fx.parts) { const k = 1 - p.t / p.life; ctx.globalAlpha = Math.min(1, k * 1.6); ctx.fillStyle = p.color; if (p.star) star(p.x, p.y, p.s * 0.9); else { ctx.beginPath(); ctx.arc(p.x, p.y, p.s * 0.5 * (0.5 + k * 0.5), 0, 7); ctx.fill(); } }
  ctx.globalAlpha = 1;
  if (fx.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (fx.flash * 0.4) + ')'; ctx.fillRect(0, 0, W, H); }
  for (const t of fx.texts) { const k = t.t / 0.9; ctx.globalAlpha = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1; const sc = k < 0.12 ? 0.6 + 0.4 * (k / 0.12) : 1, size = fitSize(t.text, cell * t.size, W * 0.92); ctx.font = '900 ' + size + 'px ' + FONT; const hw = ctx.measureText(t.text).width / 2 + 4; txt(t.text, clamp(t.x, hw, W - hw), t.y - k * cell * 1.1, size * sc, t.color, { stroke: '#0a0620', sw: size * 0.24 }); }
  ctx.globalAlpha = 1;
  const b = fx.banner;
  if (b) {
    const p = b.t / b.dur, e = p < 0.14 ? p / 0.14 : 1, sc = p < 0.14 ? 0.3 + 0.7 * (1 - Math.pow(1 - e, 3)) * 1.08 : 1 + 0.04 * Math.sin(b.t * 14) * (1 - p), al = p > 0.78 ? 1 - (p - 0.78) / 0.22 : 1;
    const cy = H * 0.36, bh = cell * (b.sub ? 2.3 : 1.7);
    ctx.globalAlpha = al * Math.min(1, e * 1.4);
    const g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(5,8,24,0)'); g.addColorStop(0.18, 'rgba(5,8,24,.86)'); g.addColorStop(0.82, 'rgba(5,8,24,.86)'); g.addColorStop(1, 'rgba(5,8,24,0)');
    ctx.fillStyle = g; ctx.fillRect(0, cy - bh / 2, W, bh);
    ctx.fillStyle = b.color; ctx.fillRect(W * 0.1, cy - bh / 2, W * 0.8, 2); ctx.fillRect(W * 0.1, cy + bh / 2 - 2, W * 0.8, 2);
    ctx.save(); ctx.translate(W / 2, cy); ctx.scale(sc, sc);
    const size = fitSize(b.text, cell * 1.12, W * 0.86), ty = b.sub ? -cell * 0.3 : 0;
    const tg = ctx.createLinearGradient(0, ty - size / 2, 0, ty + size / 2); tg.addColorStop(0.25, '#ffffff'); tg.addColorStop(1, b.color);
    txt(b.text, 0, ty, size, tg, { stroke: '#14061f', sw: size * 0.22, glow: b.color });
    if (b.sub) txt(b.sub, 0, cell * 0.66, fitSize(b.sub, cell * 0.44, W * 0.8, 800), '#fff', { w: 800, stroke: '#14061f', sw: cell * 0.12 });
    ctx.restore(); ctx.globalAlpha = 1;
  }
}

// ---------- 조작 연습(튜토리얼): 손가락 그림을 따라 4단계 (틀리면 같은 단계를 다시) ----------
// 처음 들어오면 저절로 시작, 시작 화면·멈춤 화면에서 언제든 다시 볼 수 있음
const TUT = [
  { tip: '<b>끌어서 옮기기</b> 화면에 손가락을 대고 옆으로 끌어 <b>야구공 옆</b>에 놓아요. 3개가 붙으면 팡!', rows: ['11....'], pair: [1, 2], target: [[2, 13], [2, 12]], hand: 'drag', start: 4, goal: g => g.chain >= 1, miss: '야구공 바로 옆 칸에 놓아 봐요' },
  { tip: '<b>톡 눌러 돌리기</b> 화면을 톡 누르면 블록이 돌아가요. <b>눕혀서</b> 글러브는 글러브 옆, 배트는 배트 옆!', rows: ['22..33'], pair: [2, 3], target: [[2, 13], [3, 13]], hand: 'tap', start: 2, goal: () => isEmpty(), miss: '톡 눌러서 눕혀 봐요' },
  { tip: '<b>아래로 휙 떨어뜨리기</b> 손가락을 아래로 휙 쓸면 한 번에 뚝! 천천히 끌어내리면 빨리 내려가요.', rows: ['33....'], pair: [3, 4], target: [[2, 13], [2, 12]], hand: 'swipe', start: 2, slow: 0.25, goal: g => g.chain >= 1 && g.tutDrop, miss: '아래로 휙 쓸어 보세요' },
  { tip: '<b>연쇄</b> 야구공을 붙이면 위의 글러브가 떨어져 또 팡! 연달아 터지면 <b>2루타</b>예요.', rows: ['.2....', '21....', '21....'], pair: [1, 4], target: [[2, 13], [2, 12]], hand: 'drag', start: 4, goal: g => g.chain >= 2, miss: '야구공 옆에 놓아 봐요' },
];
function drawHand(x, y, press) {   // 손가락 안내 (동그라미 + 손끝)
  const r = cell * 0.5;
  ctx.save(); ctx.globalAlpha = 0.92;
  if (press) { ctx.strokeStyle = 'rgba(255,255,255,' + (1 - press) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r * (1 + press * 1.4), 0, 7); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.arc(x, y, r * (press ? 0.8 : 1), 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#14061f'; ctx.lineWidth = Math.max(2, cell * 0.06);
  ctx.beginPath(); ctx.ellipse(x, y + r * 0.05, r * 0.36, r * 0.46, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x - r * 0.36, y + r * 0.05, r * 0.72, r * 1.5, r * 0.3); else ctx.rect(x - r * 0.36, y + r * 0.05, r * 0.72, r * 1.5); ctx.fill(); ctx.stroke();
  ctx.restore();
}

// =====================================================================
// 더블 플레이 규칙
// =====================================================================
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const G = {
  reset() { this.kinds = diff.kinds[0]; this.next = [this.pair(), this.pair()]; this.p = null; this.phase = 'spawn'; this.spawnT = 0.9; this.chain = 0; this.maxChain = 0; this.bases = [0, 0, 0]; this.runs = 0; this.homers = 0; this.goldAt = GOLD_EVERY; this.dng = false; this.dngT = 0; this.after = null; this.mbox(); },
  pair() { return practice ? TUT[practice.i].pair.slice() : [1 + rnd(this.kinds), 1 + rnd(this.kinds)]; },
  speed() { return practice ? (TUT[practice.i].slow || 0.45) : Math.min(8, diff.sp + (level - 1) * diff.spK); },
  can(c, r, rot) { const c2 = c + DX[rot], r2 = r + DY[rot]; return c >= 0 && c < COLS && r >= 0 && r < ROWS && c2 >= 0 && c2 < COLS && r2 >= 0 && r2 < ROWS && !grid[r][c] && !grid[r2][c2]; },
  spawn() {
    if (grid[2][2] || grid[1][2]) return gameOver();
    const n = this.next.shift(); this.next.push(this.pair());
    this.p = { a: n[0], b: n[1], c: practice ? TUT[practice.i].start : 2, r: practice ? 5 : 2, rot: 0, frac: 0, lockT: 0, resets: 0, vrot: 0, pox: 0 };
    this.phase = 'control'; drawNext();
  },
  touchLock() { const p = this.p; if (p.lockT > 0 && p.resets < 10) { p.lockT = 0; p.resets++; } },
  move(d) {
    const p = this.p; if (!p || this.phase !== 'control') return false;
    if (!this.can(p.c + d, p.r, p.rot)) return false;
    if (p.frac > 0 && !this.can(p.c + d, p.r + 1, p.rot)) p.frac = 0;
    p.c += d; p.pox = -d * 0.6; this.touchLock(); SFX.play('move'); return true;
  },
  rotate() {
    const p = this.p; if (!p || this.phase !== 'control') return;
    const nr = (p.rot + 1) % 4, tries = [[0, 0, nr]];
    if (nr === 1) tries.push([-1, 0, nr]); if (nr === 3) tries.push([1, 0, nr]); if (nr === 2) tries.push([0, -1, nr]);
    const fl = (p.rot + 2) % 4; tries.push([0, 0, fl]); if (fl === 2) tries.push([0, -1, fl]); if (fl === 0) tries.push([0, 1, fl]);
    for (const [dc, dr, rot] of tries) {
      if (this.can(p.c + dc, p.r + dr, rot)) {
        p.c += dc; p.r += dr; if (dr) p.frac = 0; p.rot = rot;
        if (p.frac > 0 && !this.can(p.c, p.r + 1, p.rot)) p.frac = 0;
        this.touchLock(); SFX.play('rot'); return;
      }
    }
  },
  hardDrop() {
    const p = this.p; if (!p || this.phase !== 'control') return;
    let d = 0; while (this.can(p.c, p.r + 1, p.rot)) { p.r++; d++; }
    p.frac = 0; addScore(d * 2); SFX.play('drop'); if (practice && d >= 2) this.tutDrop = true; this.lock();
  },
  cells(p) { return [{ c: p.c, r: p.r, t: p.a }, { c: p.c + DX[p.rot], r: p.r + DY[p.rot], t: p.b }]; },
  lock() {
    const p = this.p; for (const q of this.cells(p)) { const b = mk(q.t); b.sq = 1; grid[q.r][q.c] = b; }
    this.p = null; input.soft = false; SFX.play('land'); gravity(); this.chain = 0; this.phase = 'fall';
  },
  groups() {
    const seen = new Set(), out = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const b = grid[r][c]; if (!b || b.t === GOLD || seen.has(b.id)) continue;
      const g = [], st = [[r, c]]; seen.add(b.id);
      while (st.length) { const [y, x] = st.pop(); g.push({ b: grid[y][x], r: y, c: x }); for (let k = 0; k < 4; k++) { const yy = y + DY[k], xx = x + DX[k]; if (yy < 0 || yy >= ROWS || xx < 0 || xx >= COLS) continue; const n = grid[yy][xx]; if (n && n.t === b.t && !seen.has(n.id)) { seen.add(n.id); st.push([yy, xx]); } } }
      if (g.length >= 3) out.push(g);
    }
    return out;
  },
  mult() { return [0, 1, 3, 6, 10, 15, 21][Math.min(this.chain, 6)]; },
  // 황금공: 바로 아래(없으면 옆·위)에 닿은 그림을 판 전체에서 지운다
  goldType(r, c, look) { for (const [dr, dc] of [[1, 0], [0, -1], [0, 1], [-1, 0]]) { const t = look(r + dr, c + dc); if (t && t !== GOLD) return t; } return 0; },
  fireGold() {
    const gl = []; eachBlock((b, r, c) => { if (b.t === GOLD && !(b.pt > 0)) gl.push({ b, r, c }); });
    if (!gl.length) return false;
    this.chain++; this.maxChain = Math.max(this.maxChain, this.chain); let n = 0, name = '';
    for (const q of gl) {
      const gx = (q.c + 0.5) * cell, gy = yOf(q.r) + cell / 2, tt = this.goldType(q.r, q.c, (r, c) => (r >= 0 && r < ROWS && c >= 0 && c < COLS && grid[r][c] && !(grid[r][c].pt > 0)) ? grid[r][c].t : 0);
      q.b.pt = POP + 0.12; n++; burst(gx, gy, C_GOLD, 22);
      if (tt) { name = name || BlockArt.name(tt); eachBlock((b, r, c) => { if (b.t === tt && !(b.pt > 0)) { b.pt = POP + 0.1 + (Math.abs(r - q.r) + Math.abs(c - q.c)) * 0.025; n++; fx.beams.push({ x0: gx, y0: gy, x1: (c + 0.5) * cell, y1: yOf(r) + cell / 2, t: 0 }); } }); }
    }
    const gain = n * 20 * this.mult(); addScore(gain); cleared += n; floatText(W / 2, H * 0.56, '+' + fmt(gain), C_GOLD, 0.66);
    banner('황금공!', name ? name + ' 전부 팡!' : '반짝!', C_GOLD, 1.1); fx.flash = 0.7; fx.shake = 0.7; SFX.play('gold'); masc('wow', '황금공이다!', 1800);
    this.phase = 'pop'; return true;
  },
  wait(t, fn) { this.phase = 'wait'; this.waitT = t; this.after = fn; },
  update(dt) {
    if (updBlocks(dt) && this.phase === 'fall') SFX.play('land');
    this.danger(dt);
    if (this.phase === 'spawn') { this.spawnT -= dt; if (this.spawnT <= 0) this.spawn(); }
    else if (this.phase === 'control') this.piece(dt);
    else if (this.phase === 'fall') {
      if (busy()) return;
      if (this.fireGold()) return;
      const gs = this.groups();
      if (gs.length) {
        this.chain++; this.maxChain = Math.max(this.maxChain, this.chain); let n = 0, sx = 0, sy = 0;
        for (const g of gs) for (const q of g) { q.b.pt = POP; n++; sx += q.c + 0.5; sy += q.r; }
        const gain = (n * 10 + (n - 3) * 10) * this.mult();
        addScore(gain); cleared += n; floatText(sx / n * cell, yOf(sy / n), '+' + fmt(gain), this.chain > 1 ? C_GOLD : '#fff', this.chain > 1 ? 0.62 : 0.5);
        SFX.play('pop', this.chain); if (this.chain >= 2) { fx.shake = Math.min(1, 0.25 * this.chain); banner(this.chain + '연쇄!', ['', '', '2루타 코스', '3루타 코스', '홈런 코스'][Math.min(this.chain, 4)], this.chain >= 4 ? C_ACC : C_GOLD, 0.9); }
        this.phase = 'pop';
      } else this.endChain();
    } else if (this.phase === 'pop') { if (!busy()) { gravity(); this.phase = 'fall'; } }
    else if (this.phase === 'wait') { this.waitT -= dt; if (this.waitT <= 0) { const f = this.after; this.after = null; this.phase = 'spawn'; this.spawnT = 0.3; if (f) f(); } }
  },
  endChain() {
    if (this.chain > 0) this.hit(this.chain);
    if (practice) return this.tutCheck();
    if (this.chain > 0 && isEmpty()) { addScore(1000); floatText(W / 2, H * 0.56, '싹쓸이! +1,000', C_MAIN, 0.6); fireworks(4); SFX.play('clear'); }
    const lv = 1 + Math.floor(cleared / 25);
    if (lv > level) { level = lv; SFX.play('level'); SFX.tempo(bpm()); if (!fx.banner) banner(level + '회 시작!', level > 9 ? '연장전 · 더 빨라져요' : '조금 더 빨라져요', C_MAIN, 1.1); }
    this.kinds = level >= diff.kindsAt ? diff.kinds[1] : diff.kinds[0];
    this.phase = 'spawn'; this.spawnT = 0.1;
  },
  hit(n) {   // 연쇄 수 = 몇 루타. 주자를 움직여 득점을 센다
    const h = Math.min(n, 4), nb = [0, 0, 0]; let runs = 0;
    for (let i = 2; i >= 0; i--) if (this.bases[i]) { if (i + h >= 3) runs++; else nb[i + h] = 1; }
    if (h >= 4) { runs++; this.homers++; } else nb[h - 1] = 1;
    this.bases = nb; this.runs += runs;
    const nm = ['', '안타!', '2루타!', '3루타!', '홈런!!'][h];
    if (h >= 4) { banner('홈런!!', runs + '점 득점 · +' + fmt(runs * 300), C_ACC, 1.7); fireworks(6); fx.shake = 1; fx.flash = 0.8; SFX.play('homer'); masc('wow', '홈런이다~!!', 2400); }
    else if (h >= 2) { banner(nm, runs ? runs + '점 득점 · +' + fmt(runs * 300) : '주자 나갔다!', C_GOLD, 1.2); SFX.play('run'); masc('happy', '나이스 ' + nm, 1800); }
    else { floatText(W / 2, H * 0.3, runs ? '안타! ' + runs + '점 득점' : '안타!', runs ? C_GOLD : '#bfe9ff', 0.5); if (runs) { SFX.play('run'); masc('happy', '득점~!'); } else masc('normal', '안타! 좋아요'); }
    if (runs) { addScore(runs * 300); const m = $('mbox'); m.classList.remove('flash'); void m.offsetWidth; m.classList.add('flash'); }
    this.mbox();
    if (!practice && GOLD_EVERY > 0) while (this.runs >= this.goldAt) { this.goldAt += GOLD_EVERY; this.giveGold(); }
  },
  giveGold() {   // 득점 보상: 다음에 나올 블록의 아래 칸이 황금공으로 바뀐다
    const n = this.next.find(p => p[0] !== GOLD); if (!n) return;
    n[0] = GOLD; drawNext(); const nb = $('nextBox'); nb.classList.remove('gold'); void nb.offsetWidth; nb.classList.add('gold');
    setTimeout(() => { if (state === 'play') { SFX.play('gift'); masc('happy', '황금공 받았다!', 2200); } }, 650);
  },
  danger(dt) {   // 블록이 꼭대기 가까이 쌓이면 빨간 경고
    let top = ROWS; for (let c = 0; c < COLS && top > 2; c++) for (let r = 0; r < top; r++) { const b = grid[r][c]; if (b && b.oy <= 0) { top = r; break; } }
    const d = !practice && top <= 5;
    if (d !== this.dng) { this.dng = d; $('frame').classList.toggle('danger', d); if (d) masc('wow', '위험! 얼른 지워요', 1600); }
    if (d) { this.dngT -= dt; if (this.dngT <= 0) { this.dngT = 0.9; SFX.play('warn'); } }
  },
  tutSetup(i) {
    practice.i = i; practice.t0 = playT; const s = TUT[i]; put(s.rows); this.bases = [0, 0, 0]; this.mbox(); this.next = [s.pair.slice(), s.pair.slice()]; this.p = null; this.chain = 0; this.tutDrop = false; this.phase = 'spawn'; this.spawnT = 0.5;
    setTip('<i>조작 연습 ' + (i + 1) + '/' + TUT.length + '</i>' + s.tip + '<button class="skip" id="bSkip">건너뛰기</button>'); $('bSkip').onclick = e => { e.stopPropagation(); tutDone(true); }; drawNext();
  },
  tutCheck() {
    const i = practice.i, last = i >= TUT.length - 1;
    if (TUT[i].goal(this)) {
      SFX.play('ok'); fireworks(2); masc('happy', '잘했어요!', 1500);
      setTimeout(() => { if (practice && state === 'play') banner('잘했어요!', last ? '연습 끝!' : '다음 연습으로 가요', C_GOLD, 1.1); }, fx.banner ? 900 : 0);
      this.wait(last ? 2.3 : 2.1, () => { if (last) tutDone(); else this.tutSetup(i + 1); });
    } else { SFX.play('bad'); masc('normal', '괜찮아요! ' + (TUT[i].miss || '다시 해 봐요'), 2200); this.wait(1.2, () => this.tutSetup(i)); }
  },
  mbox() {
    const m = $('mbox');
    if (!m.firstChild) m.innerHTML = '<svg class="dia" viewBox="0 0 48 48" aria-hidden="true"><path class="ln" d="M24 41 41 24 24 7 7 24Z"/><rect class="base" id="b2" x="19" y="2" width="10" height="10" rx="1.5" transform="rotate(45 24 7)"/><rect class="base" id="b3" x="2" y="19" width="10" height="10" rx="1.5" transform="rotate(45 7 24)"/><rect class="base" id="b1" x="36" y="19" width="10" height="10" rx="1.5" transform="rotate(45 41 24)"/><path class="home" d="M20 38h8v4l-4 4-4-4z"/></svg><div class="run">득점<b id="vRun">0</b></div>';
    ['b1', 'b2', 'b3'].forEach((id, i) => $(id).classList.toggle('on', !!this.bases[i]));
    $('vRun').textContent = this.runs;
  },
  piece(dt) {
    const p = this.p;
    if (input.held) { input.heldT -= dt; if (input.heldT <= 0) { this.move(input.held); input.heldT = 0.055; } }
    const spd = input.soft ? Math.max(22, this.speed() * 4) : this.speed();
    if (this.can(p.c, p.r + 1, p.rot)) {
      p.frac += spd * dt; p.lockT = 0;
      while (p.frac >= 1) { if (this.can(p.c, p.r + 1, p.rot)) { p.r++; p.frac -= 1; if (input.soft) addScore(1); } else { p.frac = 0; break; } }
      if (!this.can(p.c, p.r + 1, p.rot)) p.frac = 0;
    } else { p.frac = 0; p.lockT += dt; if (p.lockT > (input.soft ? 0.07 : 0.5)) return this.lock(); }
    if (p.pox) { const s = Math.sign(p.pox); p.pox -= s * 9 * dt; if (Math.sign(p.pox) !== s) p.pox = 0; }
    const target = p.rot * Math.PI / 2; let d = target - p.vrot; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    p.vrot += clamp(d, -22 * dt, 22 * dt);
    if (p.a === GOLD && Math.random() < dt * 14) fx.parts.push({ x: (p.c + 0.2 + Math.random() * 0.6) * cell, y: yOf(p.r + p.frac) + Math.random() * cell, vx: 0, vy: -cell * 3, t: 0, life: 0.5, color: Math.random() < 0.5 ? '#ffffff' : C_GOLD, s: cell * 0.14, star: true });
  },
  ghost(p) {   // 지금 놓으면 어디에 떨어질지
    let r = p.r; while (this.can(p.c, r + 1, p.rot)) r++;
    const cs = this.cells({ a: p.a, b: p.b, c: p.c, r, rot: p.rot }).sort((x, y) => y.r - x.r), used = {};
    return cs.map(q => { let rr = q.r; while (rr + 1 < ROWS && !grid[rr + 1][q.c] && !(used[q.c] === rr + 1)) rr++; used[q.c] = rr; return { c: q.c, r: rr, t: q.t }; });
  },
  draw() {
    drawBlocks();
    const p = this.p; if (!p) return;
    const pulse = 0.55 + 0.35 * Math.sin(playT * 8), gh = this.ghost(p);
    if (practice) {   // 연습: 놓을 자리를 금색 칸과 화살표로 알려 줌
      const tg = TUT[practice.i].target, k = 0.5 + 0.5 * Math.sin(playT * 6); let ty = H;
      ctx.lineWidth = Math.max(2, cell * 0.08); ctx.strokeStyle = C_GOLD; ctx.fillStyle = 'rgba(255,210,63,' + (0.12 + 0.14 * k) + ')'; ctx.shadowColor = C_GOLD; ctx.shadowBlur = cell * 0.35 * k;
      for (const [c, r] of tg) { const m = cell * 0.05; rrect(c * cell + m, yOf(r) + m, cell - m * 2, cell - m * 2, cell * 0.2); ctx.fill(); ctx.stroke(); ty = Math.min(ty, yOf(r)); }
      ctx.shadowBlur = 0; const ax = (tg[0][0] + tg[tg.length - 1][0] + 1) / 2 * cell, ay = ty - cell * (0.55 + 0.18 * k);
      ctx.fillStyle = C_GOLD; ctx.beginPath(); ctx.moveTo(ax - cell * 0.26, ay - cell * 0.3); ctx.lineTo(ax + cell * 0.26, ay - cell * 0.3); ctx.lineTo(ax, ay + cell * 0.08); ctx.closePath(); ctx.fill();
      txt('여기!', ax, ay - cell * 0.56, cell * 0.4, '#fff', { stroke: '#14061f', sw: cell * 0.12 });
      const st = TUT[practice.i], T0 = (playT - (practice.t0 || 0)) % 1.8, hx = (p.c + 0.5) * cell, hy = yOf(p.r + p.frac) + cell * 1.6;
      if (st.hand === 'drag' && p.c !== tg[0][0]) { const k2 = clamp(T0 / 1.2, 0, 1), e = k2 * k2 * (3 - 2 * k2), tx = (tg[0][0] + 0.5) * cell; ctx.globalAlpha = 0.5; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, hy); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; if (T0 < 1.5) drawHand(hx + (tx - hx) * e, hy, 0); }
      else if (st.hand === 'tap' && p.rot % 2 === 0) { const pr = T0 < 0.5 ? T0 / 0.5 : 0; drawHand(W / 2, H * 0.55, pr); txt('톡!', W / 2, H * 0.55 - cell * 0.9, cell * 0.45, '#fff', { stroke: '#14061f', sw: cell * 0.12 }); }
      else if (st.hand === 'swipe' && p.c === tg[0][0]) { const k2 = clamp(T0 / 0.7, 0, 1); ctx.globalAlpha = 0.5; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(W / 2, H * 0.3); ctx.lineTo(W / 2, H * 0.62); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; if (T0 < 1.1) drawHand(W / 2, H * 0.3 + H * 0.32 * k2 * k2, 0); txt('휙!', W / 2 + cell * 0.9, H * 0.46, cell * 0.45, '#fff', { stroke: '#14061f', sw: cell * 0.12 }); }
      else if (st.hand === 'swipe') { const k2 = clamp(T0 / 1.2, 0, 1), e = k2 * k2 * (3 - 2 * k2), tx = (tg[0][0] + 0.5) * cell; if (T0 < 1.5) drawHand(hx + (tx - hx) * e, hy, 0); }
    }
    for (const q of gh) { const x = q.c * cell, y = yOf(q.r), m = cell * 0.1; tile(q.t, x, y, cell, { al: 0.22 }); ctx.strokeStyle = q.t === GOLD ? C_GOLD : BlockArt.color(q.t); ctx.lineWidth = 2; ctx.globalAlpha = 0.8; ctx.setLineDash([cell * 0.14, cell * 0.1]); ctx.strokeRect(x + m, y + m, cell - m * 2, cell - m * 2); ctx.setLineDash([]); ctx.globalAlpha = 1; }
    if (p.a === GOLD) {   // 황금공이 닿으면 지워질 그림을 미리 반짝여 보여 줌
      const q = gh.find(g => g.t === GOLD), tt = this.goldType(q.r, q.c, (r, c) => { const o = gh.find(g => g.r === r && g.c === c); return o ? o.t : (r >= 0 && r < ROWS && c >= 0 && c < COLS && grid[r][c]) ? grid[r][c].t : 0; });
      if (tt) { ctx.strokeStyle = 'rgba(255,246,196,' + pulse + ')'; ctx.lineWidth = Math.max(2, cell * 0.08); ctx.shadowColor = C_GOLD; ctx.shadowBlur = cell * 0.3; eachBlock((b, r, c) => { if (b.t === tt && r >= 2) { const m = cell * 0.05; rrect(c * cell + m, yOf(r) + m, cell - m * 2, cell - m * 2, cell * 0.2); ctx.stroke(); } }); ctx.shadowBlur = 0; }
    }
    const px = (p.c + p.pox) * cell, py = yOf(p.r + p.frac);
    const sx = px + Math.sin(p.vrot) * cell, sy = py - Math.cos(p.vrot) * cell;
    if (p.a === GOLD) { const gx = px + cell / 2, gy = py + cell / 2, rg = ctx.createRadialGradient(gx, gy, cell * 0.2, gx, gy, cell * 1.15); rg.addColorStop(0, 'rgba(255,220,90,' + (0.4 + 0.25 * pulse) + ')'); rg.addColorStop(1, 'rgba(255,220,90,0)'); ctx.fillStyle = rg; ctx.fillRect(gx - cell * 1.2, gy - cell * 1.2, cell * 2.4, cell * 2.4); }
    tile(p.b, sx, sy, cell); tile(p.a, px, py, cell);
    ctx.strokeStyle = 'rgba(255,255,255,' + pulse + ')'; ctx.lineWidth = Math.max(2, cell * 0.06);
    const m = cell * 0.06; rrect(px + m, py + m, cell - m * 2, cell - m * 2, cell * 0.2); ctx.stroke();
  },
  drawNext(g, s, s2, dir) {   // 다음 블록 2쌍: 바로 다음(s 크기) + 그다음(s2 크기). dir: row 가로로 / col 세로로
    s2 = s2 || s; dir = dir || 'row'; const gap = NX === '0' ? 10 : Math.round(s * 0.34), fr = NX !== '0' ? Math.max(3, s * 0.12) : 0;
    const w = dir === 'row' ? fr * 2 + s + gap + s2 : fr * 2 + s, h = dir === 'row' ? fr * 2 + s * 2 : fr * 2 + s * 2 + gap + s2 * 2;
    cvN.width = Math.round(w * dpr); cvN.height = Math.round(h * dpr); cvN.style.width = w + 'px'; cvN.style.height = h + 'px';
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    if (fr) {   // 바로 다음 쌍을 금색 테두리로 강조
      const t = playT, a = 0.55 + 0.3 * Math.sin(t * 5); g.save(); g.shadowColor = C_GOLD; g.shadowBlur = fr * 2.2; g.strokeStyle = 'rgba(255,210,63,' + a + ')'; g.lineWidth = Math.max(2, fr * 0.55);
      g.beginPath(); if (g.roundRect) g.roundRect(fr * 0.45, fr * 0.45, s + fr * 1.1, s * 2 + fr * 1.1, fr * 1.4); else g.rect(fr * 0.45, fr * 0.45, s + fr * 1.1, s * 2 + fr * 1.1); g.stroke(); g.restore();
    }
    this.next.forEach((n, i) => {
      const z = i ? s2 : s; let x = fr, y = fr;
      if (i) { if (dir === 'row') { x = fr + s + gap; y = fr + s * 2 - s2 * 2; } else { x = fr + (s - s2) / 2; y = fr + s * 2 + gap; } }
      g.globalAlpha = i ? (NX === '0' ? 0.6 : 0.75) : 1;
      g.drawImage(BlockArt.sprite(n[1], z * dpr), x, y, z, z); g.drawImage(BlockArt.sprite(n[0], z * dpr), x, y + z, z, z);
    });
    g.globalAlpha = 1;
  },
  drawInBoard() {   // B안: 판 오른쪽 위 구석에 반투명 미리보기
    const s = Math.round(cell * 0.62), s2 = Math.round(cell * 0.44), pd = cell * 0.14, w = pd * 3 + s + s2, h = pd * 2 + s * 2 + cell * 0.3, x = W - w - cell * 0.12, y = cell * 0.12;
    let near = false; for (let r = 2; r < 5; r++) for (let c = 4; c < COLS; c++) if (grid[r][c]) near = true;
    if (this.p && this.p.c >= 4 && this.p.r < 6) near = true;
    ctx.save(); ctx.globalAlpha = near ? 0.35 : 0.95;
    ctx.fillStyle = 'rgba(6,10,34,.78)'; rrect(x, y, w, h, cell * 0.2); ctx.fill(); ctx.strokeStyle = C_ACC; ctx.lineWidth = 2; ctx.stroke();
    txt('NEXT', x + w / 2, y + cell * 0.2, cell * 0.24, C_ACC, { w: 400 });
    const n = this.next, by = y + cell * 0.36;
    ctx.drawImage(BlockArt.sprite(n[0][1], s * dpr), x + pd, by, s, s); ctx.drawImage(BlockArt.sprite(n[0][0], s * dpr), x + pd, by + s, s, s);
    ctx.globalAlpha *= 0.7; ctx.drawImage(BlockArt.sprite(n[1][1], s2 * dpr), x + pd * 2 + s, by + s * 2 - s2 * 2, s2, s2); ctx.drawImage(BlockArt.sprite(n[1][0], s2 * dpr), x + pd * 2 + s, by + s * 2 - s2, s2, s2);
    ctx.restore();
  },
  key(k, down) {
    if (k === 'L' || k === 'R') { if (down) { const d = k === 'L' ? -1 : 1; this.move(d); input.held = d; input.heldT = 0.19; } else if (input.held === (k === 'L' ? -1 : 1)) input.held = 0; }
    else if (k === 'rot') { if (down) this.rotate(); }
    else if (k === 'down') input.soft = down;
    else if (k === 'drop') { if (down) this.hardDrop(); }
  },
  pointer(type, x, y) {
    const now = performance.now();
    if (type === 'down') { this.g = { x0: x, y0: y, t0: now, c0: this.p ? this.p.c : 0, moved: false }; return; }
    const g = this.g; if (!g) return;
    if (type === 'move') {
      const dx = x - g.x0, dy = y - g.y0;
      if (Math.abs(dx) > 10 || Math.abs(dy) > 10) g.moved = true;
      if (!this.p || g.dropped) return;
      if (dy > cell * 1.25 && Math.abs(dy) > Math.abs(dx) * 1.4) { if (now - g.t0 < 320) { g.dropped = true; this.hardDrop(); } else input.soft = true; return; }
      const target = clamp(g.c0 + Math.round(dx / (cell * 0.9)), 0, COLS - 1); let guard = 8;
      while (this.p && this.p.c !== target && guard--) if (!this.move(Math.sign(target - this.p.c))) break;
    } else { input.soft = false; if (!g.moved && now - g.t0 < 350) this.rotate(); this.g = null; }
  },
};

const ICO = {
  left: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M15.5 4.5 7 12l8.5 7.5z"/></svg>',
  right: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8.5 4.5 17 12l-8.5 7.5z"/></svg>',
  drop: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4.5 5.5 12 13l7.5-7.5z"/><rect x="4" y="16" width="16" height="3.2" rx="1.2"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4.5 8.5 12 17l7.5-8.5z"/></svg>',
  rot: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12a7 7 0 1 1-2.2-5.1"/><path d="M19.5 3.5v4.5H15"/></svg>',
  sndOn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11"/></svg>',
  sndOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
};

// ---------- 화면 크기 ----------
function wide() { return matchMedia('(min-width:700px)').matches; }
function resize() {
  const m = $('masc'), wr = $('boardWrap'), pr = document.querySelector('.pR'), pd = $('pad');
  if (wide()) { if (m.parentNode !== pr) pr.insertBefore(m, $('help')); }
  else if (m.parentNode !== pr) pr.appendChild(m);
  const pc = matchMedia('(min-width:1000px) and (orientation:landscape)').matches, pad = wide() ? 12 : 8;
  wr.style.minWidth = '';
  const rail = NX === 'c' ? (wide() ? 86 : 54) : 0;
  const r = wr.getBoundingClientRect(), availW = (pc ? innerWidth - 2 * 220 - 2 * 24 - 2 * 24 : r.width) - rail;   // PC: 양옆 점수판 자리를 빼고 판을 높이에 맞춰 크게
  dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  cell = Math.max(14, Math.floor(Math.min((availW - pad) / COLS, (r.height - pad) / VROWS)));
  if (pc) wr.style.minWidth = (cell * COLS + pad + rail) + 'px';
  W = cell * COLS; H = cell * VROWS;
  cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  $('tip').style.fontSize = clamp(cell * 0.3, 12.5, 22) + 'px';
  drawNext(); draw();
}
function drawNext() {
  if (NX === 'a') G.drawNext(ctxN, wide() ? 62 : 30, wide() ? 40 : 21, 'row');
  else if (NX === 'c') G.drawNext(ctxN, wide() ? Math.min(54, cell * 0.8) : Math.min(36, cell * 0.68), wide() ? Math.min(36, cell * 0.54) : Math.min(24, cell * 0.46), 'col');
  else if (NX === 'b') return;
  else G.drawNext(ctxN, wide() ? 46 : 22);
}
let nxT = 0;

// ---------- 흐름 ----------
function draw() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.save();
  if (fx.shake > 0) { const a = fx.shake * cell * 0.12; ctx.translate((Math.random() - 0.5) * a, (Math.random() - 0.5) * a); }
  drawBoardBg(); G.draw(); if (NX === 'b' && state !== 'title') G.drawInBoard();
  if (state === 'over') { ctx.fillStyle = 'rgba(5,8,24,.45)'; ctx.fillRect(0, 0, W, H); }
  drawFx();
  ctx.restore();
}
let last = 0, frozen = false;
function loop(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts;
  if (!frozen) { if (state === 'play') { playT += dt; G.update(dt); hudUpdate(); if (NX === 'a' || NX === 'c') { nxT += dt; if (nxT > 0.1) { nxT = 0; drawNext(); } } } if (state === 'play' || state === 'over') fxUpdate(dt); draw(); }
  requestAnimationFrame(loop);
}
const bpm = () => practice ? 126 : Math.min(176, 136 + (level - 1) * 4);
let wl = null;
function wake(on) {   // 게임 중에는 화면이 꺼지지 않게
  try {
    if (on) { if (!wl && navigator.wakeLock) navigator.wakeLock.request('screen').then(l => { wl = l; l.addEventListener('release', () => { if (wl === l) wl = null; }); }).catch(() => { }); }
    else if (wl) { wl.release().catch(() => { }); wl = null; }
  } catch (e) { wl = null; }
}
let trapped = false;   // 휴대폰 뒤로 가기 버튼: 게임 중이면 나가지 않고 잠깐 멈춤
function trap() { if (trapped) return; try { history.pushState({ blocks: 1 }, ''); trapped = true; } catch (e) { } }
addEventListener('popstate', () => { const was = trapped; trapped = false; if (state === 'play') { pause(); trap(); } else if (was) history.back(); });
function hideOv() { $('ov').classList.remove('show'); $('ov').innerHTML = ''; }
function start(d, prac) {
  saveBest();
  if (d) { diff = d; store.set('diff', d.id); }
  practice = prac ? { i: 0 } : null;
  best = bestOf(diff.id); score = 0; level = 1; cleared = 0; playT = 0; hud.newBest = false;
  fx.parts = []; fx.texts = []; fx.beams = []; fx.banner = null; fx.fw = []; fx.flash = 0; fx.shake = 0; input.soft = false; input.held = 0;
  newGrid(); G.reset(); state = 'play'; hideOv(); $('frame').classList.remove('danger'); setTip('');
  if (practice) G.tutSetup(0); else { banner('PLAY BALL!', diff.ko + ' · 1회 시작', C_MAIN, 1.2); store.set('played', 1); }
  hudUpdate(); drawNext(); last = performance.now();
  SFX.unlock(); SFX.play('start'); SFX.tempo(bpm()); SFX.musicStart(true); masc('normal', practice ? '같이 연습해요!' : '플레이 볼!', 1500); trap(); wake(true);
}
function gameOver() {
  if (state !== 'play') return; state = 'over'; saveBest(); SFX.musicStop(); SFX.play('over'); wake(false); $('frame').classList.remove('danger');
  G.p = null; fx.shake = 0.8; banner('GAME SET', '경기 끝!', C_ACC, 1.5);
  if (typeof CFG.onResult === 'function') { try { CFG.onResult({ score, best, newBest: !!hud.newBest, diff: diff.id, inning: level, runs: G.runs, maxChain: G.maxChain, homers: G.homers }); } catch (e) { } }
  setTimeout(() => { if (state === 'over') { showOver(); if (window.DYRank && !practice) DYRank.submit({ score, mode: diff.id }); } }, 1300);   // [D16-01] 팀 순위
}
function tutDone(skip) { store.set('tut', 1); practice = null; state = 'title'; setTip(''); SFX.musicStop(); wake(false); newGrid(); G.reset(); score = 0; hudUpdate(); drawNext(); showTitle(skip ? '' : 'done'); }
function pause() { if (state !== 'play') return; state = 'pause'; SFX.musicStop(); wake(false); input.soft = false; input.held = 0; showPause(); }
function resume() { if (state !== 'pause') return; state = 'play'; hideOv(); last = performance.now(); SFX.musicStart(); wake(true); trap(); }
function toTitle() { saveBest(); practice = null; SFX.musicStop(); wake(false); $('frame').classList.remove('danger'); newGrid(); G.reset(); score = 0; level = 1; best = bestOf(diff.id); fx.banner = null; hudUpdate(); drawNext(); showTitle(); draw(); }

// ---------- 덮는 화면 (시작·멈춤·결과) ----------
const home = CFG.home || { href: '../', label: '게임 모음' };
const mImg = k => (CFG.mascot && CFG.mascot[k]) ? '<img class="mas" src="' + CFG.mascot[k] + '" alt="">' : '';
function showOv(html, focusSel) { const ov = $('ov'); ov.innerHTML = html; ov.classList.add('show'); ov.scrollTop = 0; const f = focusSel && ov.querySelector(focusSel); if (f) try { f.focus({ preventScroll: true }); } catch (e) { } }
function showTitle(kind) {
  state = 'title'; setTip('');
  const done = kind === 'done', first = !done && !store.get('tut', 0) && !store.get('played', 0);
  const dfs = DIFFS.map(d => '<button class="df' + (d === diff ? ' cur' : '') + '" data-d="' + d.id + '" style="--dc:' + d.c + '"><b>' + d.ko + '<small>' + d.en + '</small></b><span>' + d.tip + '</span><em>BEST <i>' + fmt(bestOf(d.id)) + '</i></em></button>').join('');
  const tut = '<button class="' + (first ? 'go' : 'go2') + '" id="bTut">' + (first ? '▶ 조작 연습부터 (1분)' : '👆 조작 연습 다시 보기 (1분)') + '</button>';
  showOv('<div class="card">' + mImg(done ? 'happy' : 'normal') + '<div class="en">' + T.en + '</div><h1>' + T.ko + '</h1><p class="sub">' + (done ? '연습 끝! 이제 진짜 경기를 해 볼까요?' : TEAM + ' ' + T.sub) + '</p>' +
    (first ? tut : '') + '<p class="pick">누르면 바로 시작해요</p><div class="diffs">' + dfs + '</div>' + (first || done ? '' : tut) +
    '<p class="rule">같은 그림 <b>3개</b>를 붙이면 팡!<br>연달아 터지면 <b>2루타 · 3루타 · 홈런</b></p>' + (window.DYRank ? '<button class="go2" id="bRank">🏆 순위</button>' : '') + '<a class="go2" href="' + home.href + '">' + home.label + '으로</a></div>', first ? '#bTut' : '.df.cur');
  $('ov').querySelectorAll('.df').forEach(b => { b.onclick = () => { SFX.unlock(); SFX.play('sel'); start(DIFFS.find(d => d.id === b.dataset.d)); }; });
  if ($('bTut')) $('bTut').onclick = () => start(null, true);
  if ($('bRank')) $('bRank').onclick = () => DYRank.open({ mode: diff.id });
}
const onoff = v => v ? '<b class="on">켜짐</b>' : '<b>꺼짐</b>';
function showPause() {
  showOv('<div class="card"><div class="en">PAUSE</div><h1>잠깐 멈춤</h1><p class="sub">준비되면 이어서 해요</p><button class="go" id="bGo">▶ 이어서 하기</button>' +
    '<div class="tgs"><button class="tg" id="tgM">음악 ' + onoff(SFX.music) + '</button><button class="tg" id="tgS">효과음 ' + onoff(SFX.sfx) + '</button></div>' +
    '<button class="go2" id="bRe">처음부터 다시</button>' + (practice ? '' : '<button class="go2" id="bHow">👆 조작 연습 다시 보기</button>') + '<button class="go2" id="bTitle">' + (practice ? '연습 그만하기' : '처음 화면으로') + '</button><a class="go2" href="' + home.href + '">' + home.label + '으로</a></div>', '#bGo');
  $('bGo').onclick = resume; $('bRe').onclick = () => start(null, !!practice); $('bTitle').onclick = toTitle; if ($('bHow')) $('bHow').onclick = () => start(null, true);
  $('tgM').onclick = () => { SFX.music = !SFX.music; flag.set('bgm', SFX.music); $('tgM').innerHTML = '음악 ' + onoff(SFX.music); };
  $('tgS').onclick = () => { SFX.sfx = !SFX.sfx; flag.set('sfx', SFX.sfx); $('tgS').innerHTML = '효과음 ' + onoff(SFX.sfx); SFX.play('sel'); };
}
function showOver() {
  const gr = GRADES.find(g => score >= g[0]), nb = !!hud.newBest;
  showOv('<div class="card over"><div class="en">GAME SET · ' + diff.en + '</div>' +
    '<div class="grade g' + gr[1] + '" id="grade">' + mImg(nb || gr[1] === 'S' || gr[1] === 'A' ? 'happy' : 'normal') + '<b>' + gr[1] + '</b><span>' + gr[2] + '</span></div>' +
    '<div class="recw">' + (nb ? '<div class="rec" id="rec">★ 새 최고 기록!</div>' : '') + '</div>' +
    '<div class="res"><div class="big"><span>SCORE</span><b id="rScore">0</b></div><div><span>최고 기록</span><b>' + fmt(best) + '</b></div><div><span>이닝</span><b>' + level + '회</b></div><div><span>득점</span><b>' + G.runs + '점</b></div><div><span>최고 연쇄</span><b>' + G.maxChain + '연쇄</b></div><div class="w2"><span>홈런</span><b>' + G.homers + '개</b></div></div>' +
    '<button class="go" id="bGo">▶ 다시 하기</button>' + (window.DYRank ? '<button class="go2" id="bRank">🏆 순위</button>' : '') + '<button class="go2" id="bTitle">처음 화면으로</button><a class="go2" href="' + home.href + '">' + home.label + '으로</a><p class="team">' + TEAM + '</p></div>', '#bGo');
  $('bGo').onclick = () => start(); $('bTitle').onclick = toTitle; if ($('bRank')) $('bRank').onclick = () => DYRank.open({ mode: diff.id });
  const el = $('rScore'), t0 = performance.now(), dur = score > 0 ? 900 : 1; let lastTick = 0;   // 점수가 주르륵 올라간 뒤 등급 도장
  (function tick(now) {
    if (!el.isConnected) return;
    const k = Math.min(1, (now - t0) / dur); el.textContent = fmt(Math.round(score * (1 - Math.pow(1 - k, 3))));
    if (k < 1) { if (now - lastTick > 70) { lastTick = now; SFX.play('tick'); } requestAnimationFrame(tick); }
    else { $('grade').classList.add('in'); SFX.play('grade'); if (nb) setTimeout(() => { if (el.isConnected) { $('rec').classList.add('in'); SFX.play('ok'); } }, 450); }
  })(t0);
}

// ---------- 입력 ----------
const KEYS = { ArrowLeft: 'L', ArrowRight: 'R', ArrowUp: 'rot', ArrowDown: 'down', ' ': 'drop', Enter: 'drop', z: 'rot', x: 'rot', Z: 'rot', X: 'rot' };
addEventListener('keydown', e => {
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { if (state === 'play') pause(); else if (state === 'pause') resume(); return; }
  if (state !== 'play') {   // 덮는 화면: 방향키로 버튼 고르고 Enter
    const els = [...$('ov').querySelectorAll('button, a')]; if (!els.length) return;
    const i = els.indexOf(document.activeElement), d = (e.key === 'ArrowDown' || e.key === 'ArrowRight') ? 1 : (e.key === 'ArrowUp' || e.key === 'ArrowLeft') ? -1 : 0;
    if (d) { e.preventDefault(); els[(i + d + els.length) % els.length].focus(); SFX.play('tick'); }
    else if ((e.key === 'Enter' || e.key === ' ') && i < 0) { e.preventDefault(); (els.find(b => b.id === 'bGo' || b.classList.contains('cur')) || els[0]).click(); }
    return;
  }
  const k = KEYS[e.key]; if (!k) return; e.preventDefault(); if (e.repeat) return; G.key(k, true);
});
addEventListener('keyup', e => { const k = KEYS[e.key]; if (k && state === 'play') G.key(k, false); else if (k === 'down') input.soft = false; else if (k === 'L' || k === 'R') input.held = 0; });
function ptr(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (H / r.height)]; }
// 터치만으로 조작: 판과 그 둘레, 아래 안내 줄 어디를 만져도 됨 (끌기 = 옮기기, 톡 = 돌리기, 아래로 휙 = 뚝, 천천히 끌어내리기 = 빨리 내리기)
let pid = null;
const touchZones = [$('boardWrap'), $('pad')];
touchZones.forEach(z => {
  z.addEventListener('pointerdown', e => { if (state !== 'play' || pid !== null || e.target.closest('button')) return; e.preventDefault(); pid = e.pointerId; try { z.setPointerCapture(e.pointerId); } catch (x) { } const [x, y] = ptr(e); G.pointer('down', x, y); });
  z.addEventListener('pointermove', e => { if (state !== 'play' || e.pointerId !== pid) return; const [x, y] = ptr(e); G.pointer('move', x, y); });
  const up = e => { if (e.pointerId !== pid) return; pid = null; if (state !== 'play') { input.soft = false; return; } const [x, y] = ptr(e); G.pointer('up', x, y); };
  z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up);
});
// 기기에 따라 자동: 손가락 화면(휴대폰·태블릿)은 버튼 없이 터치 안내만, 마우스 화면(PC)은 누르는 버튼 + 키 안내
const mqFine = matchMedia('(hover:hover) and (pointer:fine)');
function bindPad() {
  const pd = $('pad'), fine = mqFine.matches; document.body.classList.toggle('fine', fine);
  if (!fine) { pd.innerHTML = '<div class="gest"><span><b>↔</b> 끌어서 옮기기</span><span><b>●</b> 톡 돌리기</span><span><b>↓</b> 휙 떨어뜨리기</span></div>'; return; }
  const B = (k, cls, ico, t, key) => '<button class="ab ' + cls + '" data-k="' + k + '" aria-label="' + t + '">' + ico + '<small>' + t + '</small><kbd>' + key + '</kbd></button>';
  pd.innerHTML = '<div class="grp">' + B('L', 'cy', ICO.left, '왼쪽', '←') + B('R', 'cy', ICO.right, '오른쪽', '→') + '</div><div class="grp">' + B('rot', 'pk', ICO.rot, '돌리기', '↑') + B('down', 'ye', ICO.down, '내리기', '↓') + B('drop', 'ye', ICO.drop, '뚝', 'Space') + '</div>';
  pd.querySelectorAll('[data-k]').forEach(b => {
    const k = b.dataset.k;
    const dn = e => { e.preventDefault(); b.classList.add('dn'); if (state === 'play') G.key(k, true); };
    const up = () => { if (!b.classList.contains('dn')) return; b.classList.remove('dn'); if (state === 'play') G.key(k, false); else { input.soft = false; input.held = 0; } };
    b.addEventListener('pointerdown', dn); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
  });
}
try { mqFine.addEventListener('change', () => { bindPad(); resize(); }); } catch (e) { }
document.addEventListener('contextmenu', e => { if (e.target.closest('#stage')) e.preventDefault(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { saveBest(); pause(); } });
addEventListener('pagehide', saveBest);
try { matchMedia('(orientation:landscape) and (max-height:480px)').addEventListener('change', e => { if (e.matches) pause(); }); } catch (e) { }
$('bPause').onclick = () => { if (state === 'play') pause(); else if (state === 'pause') resume(); };
function sndIcon() { $('bSnd').innerHTML = SFX.on ? ICO.sndOn : ICO.sndOff; $('bSnd').setAttribute('aria-pressed', SFX.on ? 'true' : 'false'); }
$('bSnd').onclick = () => { SFX.on = !SFX.on; flag.set('snd', SFX.on); sndIcon(); if (SFX.on && state === 'play') SFX.musicStart(); };

// ---------- 시작 ----------
function init() {
  const c = CFG.colors || {}, rs = document.documentElement.style;
  if (c.bg) rs.setProperty('--bg', c.bg); if (c.ink) rs.setProperty('--ink', c.ink); if (c.sub) rs.setProperty('--sub', c.sub); if (c.main) rs.setProperty('--cy', c.main); if (c.accent) rs.setProperty('--pk', c.accent); if (c.gold) rs.setProperty('--ye', c.gold);
  const tall = matchMedia('(orientation:portrait)').matches, bg = CFG.bg || {};
  const src = (tall ? bg.tall : bg.wide) || bg.wide || bg.tall; if (src) { $('bgph').style.backgroundImage = 'url(' + src + ')'; }
  if (bg.tall || bg.wide) bgImg.src = bg.tall || bg.wide;
  $('tEn').textContent = T.en; $('tKo').textContent = T.ko; $('lLv').textContent = '이닝'; document.title = T.ko + ' · ' + (TEAM || T.sub);
  $('lnkHome').href = home.href; $('lblHome').textContent = wide() ? home.label : '';
  $('help').innerHTML = HELP;
  SFX.on = flag.get('snd', true); SFX.music = flag.get('bgm', true); SFX.sfx = flag.get('sfx', true); sndIcon();
  if (CFG.mascot && CFG.mascot.normal) { $('mImg').src = CFG.mascot.normal; $('mTxt').textContent = '파이팅!'; } else $('masc').style.display = 'none';
  document.body.classList.add('nx-' + NX);
  if (NX === 'c') { const nb = $('nextBox'); nb.querySelector('span').insertAdjacentHTML('afterend', ''); $('boardWrap').appendChild(nb); nb.insertAdjacentHTML('beforeend', '<small>그다음</small>'); }
  newGrid(); bindPad(); G.reset(); hudUpdate();
  const fonts = document.fonts ? Promise.race([document.fonts.load('20px BRGame'), new Promise(r => setTimeout(r, 1500))]) : Promise.resolve();
  Promise.all([BlockArt.load(), fonts]).then(() => {
    resize(); addEventListener('resize', resize); if (window.ResizeObserver) new ResizeObserver(resize).observe($('boardWrap'));
    if (QS.has('demo')) demo(); else if (!store.get('tut', 0) && !store.get('played', 0) && !QS.has('notut')) { showTitle(); start(null, true); } else showTitle();
    requestAnimationFrame(loop);
  });
}

// ---------- 캡처·시험용 (?demo=1|2|3): 게임 중간 장면을 그대로 만들어 멈춰 둠 ----------
function demo() {
  const d = QS.get('demo');
  state = 'play'; hideOv(); frozen = true; playT = 0.4;
  put(['...5..', '..35..', '.133.4', '2112.4', '221544', '312255', '335114', '114332']);
  score = 12480; level = 3; cleared = 61; G.kinds = 5; G.bases = [1, 0, 1]; G.runs = 4; G.maxChain = 3; G.next = [[4, 1], [2, 5]];
  G.p = { a: 3, b: 1, c: 3, r: 4, rot: 0, frac: 0.4, lockT: 0, resets: 0, vrot: 0, pox: 0 }; G.phase = 'control'; G.mbox();
  if (d === '2') { G.p = null; [[11, 0], [11, 1], [12, 0], [12, 1]].forEach(([r, c]) => { const b = grid[r] && grid[r][c]; if (b) b.pt = POP * 0.72; }); fx.banner = { text: '3연쇄!', sub: '3루타 코스', color: C_GOLD, t: 0.35, dur: 0.9 }; floatText(W * 0.2, H * 0.72, '+480', C_GOLD, 0.62); fx.texts[0].t = 0.2; burst(W * 0.2, H * 0.78, BlockArt.color(1), 14); burst(W * 0.6, H * 0.5, C_GOLD, 10); fxUpdate(0.12); fx.banner.t = 0.35; }
  if (d === '3') { G.p = { a: GOLD, b: 2, c: 4, r: 4, rot: 0, frac: 0.3, lockT: 0, resets: 0, vrot: 0, pox: 0 }; G.next = [[1, 3], [2, 5]]; G.runs = 8; G.bases = [0, 1, 0]; G.mbox(); }
  best = Math.max(best, 15200); hud.score = -1; hudUpdate(); drawNext(); draw();
  masc('happy', d === '3' ? '황금공 받았다!' : '나이스 2루타!', 600000);
}
window.__blocks = { v3: { get p() { return G.p; }, ghost: () => G.p ? G.ghost(G.p) : [], get cell() { return cell; }, get W() { return W; }, get H() { return H; }, get grid() { return grid; }, get playT() { return playT; }, get dng() { return G.dng; }, get shake() { return fx.shake; }, get practice() { return !!practice; }, ROWS, COLS, GOLD, POP, color: t => BlockArt.color(t) }, get state() { return state; }, G, DIFFS, start, pause, demo, draw, resize, showTitle, showOver, put, get grid() { return grid; }, get score() { return score; }, set score(v) { score = v; }, step(dt) { G.update(dt); fxUpdate(dt); hudUpdate(); draw(); }, set frozen(v) { frozen = v; }, over() { gameOver(); } };
init();
['d3on', 'd3off'].forEach(k => addEventListener(k, () => draw()));
// [D16-01] 팀 순위 공통 모듈 (../rank.js)
if (window.DYRank) DYRank.setup({ game: 'blocks', modes: Object.fromEntries(DIFFS.map(d => [d.id, d.ko])), unit: '점' });
})();
