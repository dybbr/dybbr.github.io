// [D9-01] 야구 블록 퍼즐 — 서버 없이 이 폴더만으로 도는 독립 게임. 팀 이름·캐릭터·색은 config.js 에서 바꿈.
// 규칙 3가지(시안): ?v=a 더블 플레이(두 칸 블록·3개 붙으면 팡) / ?v=b 트로피 합체(줄 골라 떨어뜨려 합치기) / ?v=c 체인지 업(옆으로 밀어 3개 나란히)
(() => {
'use strict';
const CFG = window.BLOCKS_CONFIG || {};
const QS = new URLSearchParams(location.search);
const MODE = ['a', 'b', 'c'].includes(QS.get('v')) ? QS.get('v') : (CFG.defaultMode || 'a');
const $ = id => document.getElementById(id);
const PRE = (CFG.storage || 'blocks.') + MODE + '.';
const store = {
  get(k, d) { try { const v = localStorage.getItem(PRE + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(PRE + k, JSON.stringify(v)); } catch (e) { } },
};
// 난수 (?seed= 로 고정 가능: 캡처·시험용)
let seed = (+QS.get('seed') || (Date.now() & 0x7fffffff)) >>> 0;
const rand = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rnd = n => Math.floor(rand() * n);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const FONT = '"BRGame","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
const C_MAIN = (CFG.colors && CFG.colors.main) || '#36e6ff', C_ACC = (CFG.colors && CFG.colors.accent) || '#ff2e88', C_GOLD = (CFG.colors && CFG.colors.gold) || '#ffd23f';

const META = {
  a: { en: 'DOUBLE PLAY', ko: '더블 플레이', lv: '이닝',
    how: ['두 칸 블록을 <b>옮기고 돌려서</b> 쌓아요', '같은 그림 <b>3개</b>가 붙으면 팡!', '연달아 터지면 <b>2루타 · 3루타 · 홈런</b>!'],
    help: '<h4>조작</h4><kbd>←</kbd> <kbd>→</kbd> 옮기기<br><kbd>↑</kbd> 돌리기<br><kbd>↓</kbd> 빨리 내리기<br><kbd>Space</kbd> 한 번에 뚝<br><b>화면</b>: 끌어서 옮기고, 톡 누르면 돌아가요' },
  b: { en: 'TROPHY MERGE', ko: '트로피 합체', lv: '최고 단계',
    how: ['떨어뜨릴 <b>줄을 눌러요</b>', '같은 그림끼리 붙으면 <b>합체해서 한 단계 위로</b>', '공 → 글러브 → 배트 … <b>트로피</b>까지 키워요'],
    help: '<h4>조작</h4><b>줄을 누르면</b> 그 줄로 떨어져요<br><kbd>←</kbd> <kbd>→</kbd> 줄 고르기<br><kbd>Space</kbd> 떨어뜨리기<br>시간 막대가 다 닳으면 저절로 떨어져요' },
  c: { en: 'CHANGE UP', ko: '체인지 업', lv: '빠르기',
    how: ['블록을 <b>옆으로 밀어서</b> 자리를 바꿔요', '가로나 세로로 <b>3개</b>가 나란히 되면 팡!', '블록이 <b>맨 위에 닿기 전에</b> 지워요'],
    help: '<h4>조작</h4><b>블록을 잡고 옆으로</b> 밀어요<br><kbd>←↑↓→</kbd> 칸 고르기<br><kbd>Space</kbd> 좌우 바꾸기<br><kbd>Shift</kbd> 줄 올리기' },
};
const M = META[MODE];

// ---------- 화면 요소 ----------
const cv = $('cv'), ctx = cv.getContext('2d'), cvN = $('cvNext'), ctxN = cvN.getContext('2d');
let COLS = 6, ROWS = 12, VROWS = 12, cell = 40, dpr = 1, W = 240, H = 480;
let grid = [], uid = 0;
let state = 'title'; // title | play | pause | over
let score = 0, best = store.get('best', 0), level = 1, cleared = 0, playT = 0;
const fx = { parts: [], texts: [], banner: null, shake: 0, fw: [] };
const input = { soft: false, held: 0, heldT: 0, raise: false };
const POP = 0.34;
const mk = t => ({ t, oy: 0, vy: 0, ox: 0, sq: 0, bump: 0, pt: 0, pd: POP, id: ++uid });
const bgImg = new Image();

function newGrid() { grid = []; for (let r = 0; r < ROWS; r++) grid.push(new Array(COLS).fill(null)); }
function eachBlock(fn) { for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const b = grid[r][c]; if (b) fn(b, r, c); } }
function busy() { for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const b = grid[r][c]; if (b && (b.oy > 0 || b.pt > 0 || b.mg)) return true; } return false; }
function gravity(cols) {
  let moved = false;
  for (let c = 0; c < COLS; c++) {
    if (cols && !cols.includes(c)) continue;
    let w = ROWS - 1;
    for (let r = ROWS - 1; r >= 0; r--) {
      const b = grid[r][c]; if (!b) continue;
      if (b.pt > 0) { w = r - 1; continue; }            // 터지는 중인 블록은 아직 받침대
      if (r !== w) { grid[w][c] = b; grid[r][c] = null; b.oy += (w - r); b.fell = true; moved = true; }
      w--;
    }
  }
  return moved;
}
function updBlocks(dt) {
  const out = { landed: 0, removed: [] };
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const b = grid[r][c]; if (!b) continue;
    if (b.oy > 0) { b.vy = Math.min(b.vy + 70 * dt, 34); b.oy -= b.vy * dt; if (b.oy <= 0) { b.oy = 0; b.vy = 0; b.sq = 1; out.landed++; } }
    if (b.ox) { const s = Math.sign(b.ox); b.ox -= s * 13 * dt; if (Math.sign(b.ox) !== s) b.ox = 0; }
    if (b.sq > 0) b.sq = Math.max(0, b.sq - dt * 6);
    if (b.bump > 0) b.bump = Math.max(0, b.bump - dt * 3.5);
    if (b.pt > 0) { b.pt -= dt; if (b.pt <= 0) { grid[r][c] = null; b.r = r; b.c = c; out.removed.push(b); burst((c + 0.5) * cell, yOf(r) + cell / 2, BlockArt.color(b.t), 7); } }
  }
  return out;
}
let yOf = r => r * cell;

// ---------- 효과 ----------
function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) { const a = rand() * Math.PI * 2, v = (1.5 + rand() * 4) * cell; fx.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - cell * 2, t: 0, life: 0.35 + rand() * 0.4, color: rand() < 0.3 ? '#ffffff' : color, s: (0.07 + rand() * 0.13) * cell, star: rand() < 0.35 }); }
  if (fx.parts.length > 420) fx.parts.splice(0, fx.parts.length - 420);
}
function floatText(x, y, text, color, size) { fx.texts.push({ x: clamp(x, cell * 1.2, W - cell * 1.2), y, text, color: color || '#fff', t: 0, size: size || 0.5 }); }
function banner(text, sub, color, dur) { fx.banner = { text, sub, color: color || C_GOLD, t: 0, dur: dur || 1.25 }; }
function fireworks(n) { for (let i = 0; i < n; i++) fx.fw.push({ t: i * 0.16, x: (0.15 + rand() * 0.7) * W, y: (0.12 + rand() * 0.45) * H, color: [C_MAIN, C_ACC, C_GOLD, '#7dff8a'][i % 4] }); }
function fxUpdate(dt) {
  for (const p of fx.parts) { p.t += dt; p.vy += cell * 16 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  fx.parts = fx.parts.filter(p => p.t < p.life);
  for (const t of fx.texts) t.t += dt; fx.texts = fx.texts.filter(t => t.t < 0.9);
  if (fx.banner) { fx.banner.t += dt; if (fx.banner.t >= fx.banner.dur) fx.banner = null; }
  for (const f of fx.fw) { f.t -= dt; if (f.t <= 0 && !f.done) { f.done = true; burst(f.x, f.y, f.color, 26); } }
  fx.fw = fx.fw.filter(f => !f.done);
  if (fx.shake > 0) fx.shake = Math.max(0, fx.shake - dt * 2.4);
}

// ---------- 점수판 ----------
const hud = { score: -1, best: -1, lv: '' };
const fmt = n => n.toLocaleString('en-US');
function addScore(n) { score += Math.round(n); if (score > best) { best = score; hud.newBest = true; } }
function hudUpdate() {
  if (hud.score !== score) { hud.score = score; $('vScore').textContent = fmt(score); }
  if (hud.best !== best) { hud.best = best; $('vBest').textContent = fmt(best); }
  const lv = mode.lvText(); if (hud.lv !== lv) { hud.lv = lv; $('vLv').textContent = lv; }
}
let mascT = 0;
function masc(kind, text, ms) {
  const m = CFG.mascot || {}; const src = m[kind] || m.normal; if (!src) return;
  const img = $('mImg'); if (img.getAttribute('src') !== src) img.src = src;
  $('mTxt').textContent = text; $('masc').classList.add('show');
  clearTimeout(mascT); mascT = setTimeout(() => { $('masc').classList.remove('show'); if (m.normal) img.src = m.normal; $('mTxt').textContent = M.idle || '파이팅!'; }, ms || 1700);
}

// ---------- 그리기 공통 ----------
function tile(t, x, y, s, o) {
  o = o || {}; const sc = o.sc == null ? 1 : o.sc, sx = (o.sx || 1) * sc, sy = (o.sy || 1) * sc;
  const w = s * sx, h = s * sy, sp = BlockArt.sprite(t, s * dpr);
  const dx = x + (s - w) / 2, dy = o.bottom ? y + s - h : y + (s - h) / 2;
  if (o.al != null) ctx.globalAlpha = o.al;
  ctx.drawImage(sp, dx, dy, w, h);
  if (o.flash) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = o.flash; ctx.drawImage(sp, dx, dy, w, h); ctx.globalCompositeOperation = 'source-over'; }
  ctx.globalAlpha = 1;
}
function drawBlocks() {
  eachBlock((b, r, c) => {
    let x = (c + b.ox) * cell, y = yOf(r - b.oy); const o = {};
    if (b.mg) { const k = b.mg.t * b.mg.t; x += (b.mg.c - c) * cell * k; y += (b.mg.r - r) * cell * k; o.sc = 1 - 0.3 * k; }
    if (b.pt > 0) { const p = 1 - b.pt / b.pd; if (p < 0.4) { o.sc = 1 + 0.2 * (p / 0.4); o.flash = 0.75 * (1 - p / 0.4) + 0.15; } else { const q = (p - 0.4) / 0.6; o.sc = 1.2 * (1 - q * q); o.al = 1 - q * 0.5; } }
    else if (b.sq > 0) { const k = Math.sin(b.sq * Math.PI) * 0.15; o.sy = 1 - k; o.sx = 1 + k * 0.55; o.bottom = true; }
    if (b.bump > 0) { o.sc = (o.sc || 1) * (1 + 0.38 * Math.sin(b.bump * Math.PI)); o.flash = b.bump * 0.5; }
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
function fitSize(s, size, maxW) { ctx.font = '900 ' + size + 'px ' + FONT; const w = ctx.measureText(s).width; return w > maxW ? size * maxW / w : size; }
function star(x, y, r) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); ctx.fill(); }
function drawBoardBg() {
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
}
function drawFx() {
  for (const p of fx.parts) { const k = 1 - p.t / p.life; ctx.globalAlpha = Math.min(1, k * 1.6); ctx.fillStyle = p.color; if (p.star) star(p.x, p.y, p.s * 0.9); else { ctx.beginPath(); ctx.arc(p.x, p.y, p.s * 0.5 * (0.5 + k * 0.5), 0, 7); ctx.fill(); } }
  ctx.globalAlpha = 1;
  for (const t of fx.texts) { const k = t.t / 0.9; ctx.globalAlpha = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1; const sc = k < 0.12 ? 0.6 + 0.4 * (k / 0.12) : 1; txt(t.text, t.x, t.y - k * cell * 1.1, cell * t.size * sc, t.color, { stroke: '#0a0620', sw: cell * t.size * 0.24 }); }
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
    if (b.sub) txt(b.sub, 0, cell * 0.66, fitSize(b.sub, cell * 0.44, W * 0.8), '#fff', { w: 800, stroke: '#14061f', sw: cell * 0.12 });
    ctx.restore(); ctx.globalAlpha = 1;
  }
}

// =====================================================================
// A안: 더블 플레이 — 두 칸 블록이 떨어지고, 같은 그림 3개가 붙으면 팡. 연쇄 = 안타·2루타·3루타·홈런
// =====================================================================
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const A = {
  setup() { COLS = 6; ROWS = 14; VROWS = 12; yOf = r => (r - 2) * cell; M.idle = '3개 붙이면 팡!'; },
  lvText() { return level + '회'; },
  reset() { this.kinds = 4; this.next = [this.pair(), this.pair()]; this.p = null; this.phase = 'spawn'; this.spawnT = 0.35; this.chain = 0; this.maxChain = 0; this.bases = [0, 0, 0]; this.runs = 0; this.mbox(); },
  pair() { return [1 + rnd(this.kinds), 1 + rnd(this.kinds)]; },
  speed() { return Math.min(8, 0.9 + (level - 1) * 0.32); },
  can(c, r, rot) { const c2 = c + DX[rot], r2 = r + DY[rot]; return c >= 0 && c < COLS && r >= 0 && r < ROWS && c2 >= 0 && c2 < COLS && r2 >= 0 && r2 < ROWS && !grid[r][c] && !grid[r2][c2]; },
  spawn() {
    if (grid[2][2] || grid[1][2]) return gameOver();
    const n = this.next.shift(); this.next.push(this.pair());
    this.p = { a: n[0], b: n[1], c: 2, r: 2, rot: 0, frac: 0, lockT: 0, resets: 0, vrot: 0, pox: 0 };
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
    p.frac = 0; addScore(d * 2); SFX.play('drop'); this.lock();
  },
  cells(p) { return [{ c: p.c, r: p.r, t: p.a }, { c: p.c + DX[p.rot], r: p.r + DY[p.rot], t: p.b }]; },
  lock() {
    const p = this.p; for (const q of this.cells(p)) { const b = mk(q.t); b.sq = 1; grid[q.r][q.c] = b; }
    this.p = null; input.soft = false; SFX.play('land'); gravity(); this.chain = 0; this.phase = 'fall';
  },
  groups() {
    const seen = new Set(), out = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const b = grid[r][c]; if (!b || seen.has(b.id)) continue;
      const g = [], st = [[r, c]]; seen.add(b.id);
      while (st.length) { const [y, x] = st.pop(); g.push({ b: grid[y][x], r: y, c: x }); for (let k = 0; k < 4; k++) { const yy = y + DY[k], xx = x + DX[k]; if (yy < 0 || yy >= ROWS || xx < 0 || xx >= COLS) continue; const n = grid[yy][xx]; if (n && n.t === b.t && !seen.has(n.id)) { seen.add(n.id); st.push([yy, xx]); } } }
      if (g.length >= 3) out.push(g);
    }
    return out;
  },
  update(dt) {
    const res = updBlocks(dt);
    if (res.landed && this.phase === 'fall') SFX.play('land');
    if (this.phase === 'spawn') { this.spawnT -= dt; if (this.spawnT <= 0) this.spawn(); }
    else if (this.phase === 'control') this.piece(dt);
    else if (this.phase === 'fall') {
      if (busy()) return;
      const gs = this.groups();
      if (gs.length) {
        this.chain++; this.maxChain = Math.max(this.maxChain, this.chain); let n = 0, sx = 0, sy = 0;
        for (const g of gs) for (const q of g) { q.b.pt = q.b.pd = POP; n++; sx += q.c + 0.5; sy += q.r; }
        const mult = [0, 1, 3, 6, 10, 15, 21][Math.min(this.chain, 6)], gain = (n * 10 + (n - 3) * 10) * mult;
        addScore(gain); cleared += n; floatText(sx / n * cell, yOf(sy / n), '+' + gain, this.chain > 1 ? C_GOLD : '#fff', this.chain > 1 ? 0.62 : 0.5);
        SFX.play('pop', this.chain); if (this.chain >= 2) { fx.shake = Math.min(1, 0.25 * this.chain); banner(this.chain + '연쇄!', ['', '', '2루타 코스', '3루타 코스', '홈런 코스'][Math.min(this.chain, 4)], this.chain >= 4 ? C_ACC : C_GOLD, 0.9); }
        this.phase = 'pop';
      } else this.endChain();
    } else if (this.phase === 'pop') { if (!busy()) { gravity(); this.phase = 'fall'; } }
  },
  endChain() {
    if (this.chain > 0) this.hit(this.chain);
    const lv = 1 + Math.floor(cleared / 25);
    if (lv > level) { level = lv; SFX.play('level'); if (!fx.banner) banner(level + '회 시작!', level > 9 ? '연장전 · 더 빨라져요' : '조금 더 빨라져요', C_MAIN, 1.1); }
    this.kinds = level >= 3 ? 5 : 4;
    this.phase = 'spawn'; this.spawnT = 0.1;
  },
  hit(n) {   // 연쇄 수 = 몇 루타. 주자를 움직여 득점을 센다
    const h = Math.min(n, 4), nb = [0, 0, 0]; let runs = 0;
    for (let i = 2; i >= 0; i--) if (this.bases[i]) { if (i + h >= 3) runs++; else nb[i + h] = 1; }
    if (h >= 4) runs++; else nb[h - 1] = 1;
    this.bases = nb; this.runs += runs;
    const nm = ['', '안타!', '2루타!', '3루타!', '홈런!!'][h];
    if (h >= 4) { banner('홈런!!', runs + '점 득점 · +' + fmt(runs * 300), C_ACC, 1.7); fireworks(6); fx.shake = 1; SFX.play('homer'); masc('wow', '홈런이다~!!', 2400); }
    else if (h >= 2) { banner(nm, runs ? runs + '점 득점 · +' + fmt(runs * 300) : '주자 나갔다!', C_GOLD, 1.2); SFX.play('run'); masc('happy', '나이스 ' + nm, 1800); }
    else { floatText(W / 2, H * 0.3, runs ? '안타! ' + runs + '점 득점' : '안타!', runs ? C_GOLD : '#bfe9ff', 0.5); if (runs) { SFX.play('run'); masc('happy', '득점~!'); } else masc('normal', '안타! 좋아요'); }
    if (runs) { addScore(runs * 300); const m = $('mbox'); m.classList.remove('flash'); void m.offsetWidth; m.classList.add('flash'); }
    this.mbox();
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
  },
  ghost(p) {   // 지금 놓으면 어디에 떨어질지
    let r = p.r; while (this.can(p.c, r + 1, p.rot)) r++;
    const cs = this.cells({ a: p.a, b: p.b, c: p.c, r, rot: p.rot }).sort((x, y) => y.r - x.r), used = {};
    return cs.map(q => { let rr = q.r; while (rr + 1 < ROWS && !grid[rr + 1][q.c] && !(used[q.c] === rr + 1)) rr++; used[q.c] = rr; return { c: q.c, r: rr, t: q.t }; });
  },
  draw() {
    drawBlocks();
    const p = this.p; if (!p) return;
    for (const q of this.ghost(p)) { const x = q.c * cell, y = yOf(q.r), m = cell * 0.1; ctx.globalAlpha = 0.22; tile(q.t, x, y, cell, { al: 0.22 }); ctx.strokeStyle = BlockArt.color(q.t); ctx.lineWidth = 2; ctx.globalAlpha = 0.8; ctx.setLineDash([cell * 0.14, cell * 0.1]); ctx.strokeRect(x + m, y + m, cell - m * 2, cell - m * 2); ctx.setLineDash([]); ctx.globalAlpha = 1; }
    const px = (p.c + p.pox) * cell, py = yOf(p.r + p.frac);
    const sx = px + Math.sin(p.vrot) * cell, sy = py - Math.cos(p.vrot) * cell;
    tile(p.b, sx, sy, cell); tile(p.a, px, py, cell);
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.55 + 0.35 * Math.sin(playT * 8)) + ')'; ctx.lineWidth = Math.max(2, cell * 0.06);
    const m = cell * 0.06, r = cell * 0.2; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(px + m, py + m, cell - m * 2, cell - m * 2, r) : ctx.rect(px + m, py + m, cell - m * 2, cell - m * 2); ctx.stroke();
  },
  drawNext(g, s) {   // 다음 블록 2쌍
    const w = s * 2 + 10; cvN.width = w * dpr; cvN.height = s * 2 * dpr; cvN.style.width = w + 'px'; cvN.style.height = s * 2 + 'px';
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, s * 2);
    this.next.forEach((n, i) => { g.globalAlpha = i ? 0.6 : 1; const x = i * (s + 10); g.drawImage(BlockArt.sprite(n[1], s * dpr), x, 0, s, s); g.drawImage(BlockArt.sprite(n[0], s * dpr), x, s, s, s); });
    g.globalAlpha = 1;
  },
  pad() {
    return '<div class="grp"><button class="ab cy" data-k="L" aria-label="왼쪽">' + ICO.left + '</button><button class="ab cy" data-k="R" aria-label="오른쪽">' + ICO.right + '</button></div>' +
      '<div class="grp"><button class="ab ye" data-k="down" aria-label="빨리 내리기"><span>' + ICO.down + '<small>내리기</small></span></button><button class="ab pk" data-k="rot" aria-label="돌리기"><span>' + ICO.rot + '<small>돌리기</small></span></button></div>';
  },
  key(k, down) {
    if (k === 'L' || k === 'R') { if (down) { const d = k === 'L' ? -1 : 1; this.move(d); input.held = d; input.heldT = 0.19; } else if (input.held === (k === 'L' ? -1 : 1)) input.held = 0; }
    else if (k === 'rot') { if (down) this.rotate(); }
    else if (k === 'down') input.soft = down;
    else if (k === 'drop') { if (down) this.hardDrop(); }
  },
  pointer(type, x, y, e) {
    const now = performance.now();
    if (type === 'down') { this.g = { x0: x, y0: y, t0: now, c0: this.p ? this.p.c : 0, moved: false, id: this.p ? this.p.a + ':' + cleared : '' }; return; }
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
  stat() { return ['득점', this.runs + '점']; },
  stat2() { return ['최고 연쇄', this.maxChain + '연쇄']; },
};

// =====================================================================
// B안: 트로피 합체 — 줄을 골라 떨어뜨리고, 같은 그림끼리 붙으면 합쳐져 한 단계 위로
// =====================================================================
const B = {
  setup() { COLS = 5; ROWS = 7; VROWS = 8; yOf = r => (r + 1) * cell; M.idle = '같은 그림끼리 합체!'; },
  lvText() { return this.maxTier + '단계'; },
  reset() { this.maxTier = 1; this.cur = { t: 1, c: 2, x: 2 }; this.nextT = this.rt(); this.cur.t = this.rt(); this.phase = 'aim'; this.timer = this.T(); this.chain = 0; this.maxChain = 0; this.wins = 0; this.active = []; this.newTier = 0; this.mbox(); drawNext(); },
  T() { return Math.max(3, 8 - Math.max(0, this.maxTier - 3) * 0.6); },
  rt() { const w = [6, 4, 2]; if (this.maxTier >= 6) w.push(1); let s = w.reduce((a, b) => a + b, 0), k = rand() * s; for (let i = 0; i < w.length; i++) { k -= w[i]; if (k < 0) return i + 1; } return 1; },
  top(c) { for (let r = ROWS - 1; r >= 0; r--) if (!grid[r][c]) return r; return -1; },
  valid(c, t) { return this.top(c) >= 0 || (grid[0][c].t === t && t < 8); },
  setCol(c) { c = clamp(c, 0, COLS - 1); if (this.cur && this.phase === 'aim' && c !== this.cur.c) { this.cur.c = c; SFX.play('move'); } },
  drop() {
    if (this.phase !== 'aim') return; const c = this.cur.c, t = this.cur.t;
    if (!this.valid(c, t)) { SFX.play('bad'); fx.shake = 0.3; floatText((c + 0.5) * cell, cell * 1.6, '꽉 찼어요', '#ff8a8a', 0.4); return; }
    const r = this.top(c); this.chain = 0; this.newTier = 0;
    if (r >= 0) { const b = mk(t); grid[r][c] = b; b.oy = r + 1; b.vy = 16; this.active = [b]; SFX.play('drop'); }
    else { const b = grid[0][c]; this.chain = 1; this.up(b, 2, (c + 0.5) * cell, yOf(0) + cell / 2); this.active = [b]; }
    this.cur = null; this.phase = 'fall';
  },
  pos() { const m = new Map(); eachBlock((b, r, c) => m.set(b.id, [r, c])); return m; },
  flood(r, c) { const b = grid[r][c], seen = new Set([b.id]), g = [], st = [[r, c]]; while (st.length) { const [y, x] = st.pop(); g.push({ b: grid[y][x], r: y, c: x }); for (let k = 0; k < 4; k++) { const yy = y + DY[k], xx = x + DX[k]; if (yy < 0 || yy >= ROWS || xx < 0 || xx >= COLS) continue; const n = grid[yy][xx]; if (n && n.t === b.t && !seen.has(n.id)) { seen.add(n.id); st.push([yy, xx]); } } } return g; },
  up(b, n, x, y) {   // b 를 한 단계 올림 (n = 합쳐진 개수)
    b.t++; b.bump = 1;
    const gain = 10 * Math.pow(2, b.t - 1) * (n - 1) * this.chain; addScore(gain); cleared += n;
    burst(x, y, BlockArt.color(b.t), 14); floatText(x, y - cell * 0.4, '+' + fmt(gain), this.chain > 1 ? C_GOLD : '#fff', this.chain > 1 ? 0.5 : 0.42);
    if (b.t > this.maxTier) { this.maxTier = b.t; this.newTier = b.t; SFX.play('level'); banner(BlockArt.name(b.t) + ' 등장!', b.t + '단계 달성', b.t >= 7 ? C_GOLD : C_MAIN, 1.2); masc(b.t >= 7 ? 'wow' : 'happy', BlockArt.name(b.t) + '다!', 1900); this.mbox(); if (b.t >= 8) fireworks(5); }
    else SFX.play('merge', this.chain + b.t - 1);
    this.maxChain = Math.max(this.maxChain, this.chain);
  },
  update(dt) {
    const res = updBlocks(dt); if (res.landed) SFX.play('land');
    if (this.phase === 'aim') {
      const cu = this.cur; cu.x += (cu.c - cu.x) * Math.min(1, dt * 22);
      this.timer -= dt;
      if (this.timer <= 0) { if (!this.valid(cu.c, cu.t)) { let bestC = -1; for (let d = 1; d < COLS && bestC < 0; d++) for (const c of [cu.c - d, cu.c + d]) if (c >= 0 && c < COLS && this.valid(c, cu.t)) { bestC = c; break; } if (bestC >= 0) cu.c = bestC; } this.drop(); }
    } else if (this.phase === 'fall') {
      if (busy()) return;
      const pos = this.pos(); let found = null;
      const act = this.active.filter(b => pos.has(b.id)).sort((x, y) => pos.get(y.id)[0] - pos.get(x.id)[0]);
      for (const b of act) { const [r, c] = pos.get(b.id), g = this.flood(r, c); if (g.length >= 2) { found = { b, r, c, g }; break; } }
      if (!found) return this.endTurn();
      for (const q of found.g) if (q.b !== found.b) q.b.mg = { r: found.r, c: found.c, t: 0 };
      this.mTarget = found; this.phase = 'merge';
    } else if (this.phase === 'merge') {
      let done = true; const f = this.mTarget;
      for (const q of f.g) if (q.b.mg) { q.b.mg.t += dt / 0.17; if (q.b.mg.t < 1) done = false; }
      if (!done) return;
      for (const q of f.g) if (q.b !== f.b) grid[q.r][q.c] = null;
      this.chain++; const x = (f.c + 0.5) * cell, y = yOf(f.r) + cell / 2;
      if (f.b.t >= 8) {   // 트로피끼리 합체 = 우승! 둘레까지 싹 정리
        grid[f.r][f.c] = null; this.wins++; addScore(5000); cleared += f.g.length;
        for (let rr = f.r - 1; rr <= f.r + 1; rr++) for (let cc = f.c - 1; cc <= f.c + 1; cc++) { const n = grid[rr] && grid[rr][cc]; if (n) { n.pt = n.pd = POP; } }
        burst(x, y, C_GOLD, 40); fireworks(7); fx.shake = 1; banner('우승!!', '트로피 합체 +5,000', C_ACC, 1.8); SFX.play('homer'); masc('wow', '우승이다~!!', 2600);
        this.active = [];
      } else { this.up(f.b, f.g.length, x, y); this.active = [f.b]; }
      this.phase = 'settle';
    } else if (this.phase === 'settle') {
      if (busy()) return;
      gravity(); eachBlock(b => { if (b.fell) { b.fell = false; this.active.push(b); } });
      if (!this.active.length) eachBlock(b => this.active.push(b));
      this.phase = 'fall';
    }
  },
  endTurn() {
    if (this.chain >= 2 && !this.newTier) { banner(this.chain + '연속 합체!', '', C_GOLD, 0.9); masc('happy', '연속 합체!'); }
    eachBlock(b => { b.fell = false; });
    const c = this.lastC == null ? 2 : this.lastC;
    this.cur = { t: this.nextT, c, x: c }; this.nextT = this.rt(); this.timer = this.T(); this.phase = 'aim'; drawNext();
    let ok = false; for (let i = 0; i < COLS; i++) if (this.valid(i, this.cur.t)) ok = true;
    if (!ok) gameOver();
  },
  mbox() {
    const m = $('mbox'); let h = '<div class="lad">';
    for (let t = 1; t <= 8; t++) h += (t > 1 ? '<em>›</em>' : '') + '<i class="' + (t <= this.maxTier ? 'on' : '') + (t === this.maxTier ? ' top' : '') + '" style="background-image:url(' + (CFG.icons || 'assets/items/') + BlockArt.TILE[t].key + '.webp)" title="' + BlockArt.name(t) + '"></i>';
    m.innerHTML = h + '</div>';
  },
  draw() {
    // 발사대 줄
    ctx.fillStyle = 'rgba(10,16,48,.82)'; ctx.fillRect(0, 0, W, cell);
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(0, cell - 2, W, 2);
    const cu = this.cur;
    if (cu && this.phase === 'aim') {
      const ok = this.valid(cu.c, cu.t), r = this.top(cu.c);
      const g = ctx.createLinearGradient(0, cell, 0, H); g.addColorStop(0, ok ? 'rgba(54,230,255,.26)' : 'rgba(255,70,70,.3)'); g.addColorStop(1, 'rgba(54,230,255,0)');
      ctx.fillStyle = g; ctx.fillRect(cu.c * cell, cell, cell, H - cell);
      if (r >= 0) { tile(cu.t, cu.c * cell, yOf(r), cell, { al: 0.28 }); }
    }
    drawBlocks();
    if (cu && this.phase === 'aim') {
      const k = clamp(this.timer / this.T(), 0, 1);
      ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(0, 0, W, 5);
      ctx.fillStyle = k < 0.3 ? '#ff5a5a' : C_GOLD; ctx.fillRect(0, 0, W * k, 5);
      const bob = Math.sin(playT * 5) * cell * 0.03;
      tile(cu.t, cu.x * cell, cell * 0.04 + bob, cell, { sc: 0.94 });
      ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.85; const ax = (cu.x + 0.5) * cell, ay = cell * 1.02; ctx.beginPath(); ctx.moveTo(ax - cell * 0.13, ay); ctx.lineTo(ax + cell * 0.13, ay); ctx.lineTo(ax, ay + cell * 0.14); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
    }
  },
  drawNext(g, s) {
    cvN.width = s * dpr; cvN.height = s * dpr; cvN.style.width = cvN.style.height = s + 'px';
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, s, s); g.drawImage(BlockArt.sprite(this.nextT, s * dpr), 0, 0, s, s);
  },
  nextSize(wide) { return wide ? 84 : 44; },
  pad() { return '<div class="hint">떨어뜨릴 <b>줄을 눌러요</b> · 같은 그림끼리 <b>합체!</b></div>'; },
  key(k, down) { if (!down || !this.cur) return; if (k === 'L') this.setCol(this.cur.c - 1); else if (k === 'R') this.setCol(this.cur.c + 1); else if (k === 'drop' || k === 'down' || k === 'rot') { this.lastC = this.cur.c; this.drop(); } },
  pointer(type, x, y) {
    if (!this.cur || this.phase !== 'aim') { if (type === 'down') this.pend = true; return; }
    const c = clamp(Math.floor(x / cell), 0, COLS - 1);
    if (type === 'down') { this.pend = false; this.aiming = true; this.setCol(c); }
    else if (type === 'move') { if (this.aiming) this.setCol(c); }
    else if (this.aiming) { this.aiming = false; this.setCol(c); this.lastC = this.cur.c; this.drop(); }
  },
  stat() { return ['최고 단계', BlockArt.name(this.maxTier)]; },
  stat2() { return ['최고 연속', this.maxChain + '연속']; },
};

// =====================================================================
// C안: 체인지 업 — 아래에서 줄이 올라오고, 블록을 옆으로 밀어 3개 나란히 만들면 팡
// =====================================================================
const C = {
  setup() { COLS = 6; ROWS = 11; VROWS = 11; yOf = r => (r - this.rise) * cell; this.rise = 0; M.idle = '옆으로 밀어서 3개!'; },
  lvText() { return 'Lv.' + level; },
  reset() {
    this.kinds = 5; this.rise = 0; this.dangerT = 0; this.grab = null; this.cur = null; this.maxChain = 0; this.stopT = 0;
    for (let r = ROWS - 5; r < ROWS; r++) for (let c = 0; c < COLS; c++) grid[r][c] = mk(this.pick(r, c, grid));
    this.incoming = this.genRow(); this.mbox();
  },
  pick(r, c, g) { for (let i = 0; i < 20; i++) { const t = 1 + rnd(this.kinds); const l1 = c > 0 && g[r][c - 1], l2 = c > 1 && g[r][c - 2], u1 = r > 0 && g[r - 1][c], u2 = r > 1 && g[r - 2][c]; if (l1 && l2 && l1.t === t && l2.t === t) continue; if (u1 && u2 && u1.t === t && u2.t === t) continue; return t; } return 1 + rnd(this.kinds); },
  genRow() { const row = []; for (let c = 0; c < COLS; c++) { for (let i = 0; i < 20; i++) { const t = 1 + rnd(this.kinds); if (c > 1 && row[c - 1] === t && row[c - 2] === t) continue; const u1 = grid[ROWS - 1][c], u2 = grid[ROWS - 2][c]; if (u1 && u2 && u1.t === t && u2.t === t) continue; row[c] = t; break; } if (!row[c]) row[c] = 1 + rnd(this.kinds); } return row; },
  speed() { return Math.min(0.7, 0.085 + (level - 1) * 0.028); },
  stable(b) { return !b || (b.oy === 0 && !(b.pt > 0) && Math.abs(b.ox) < 0.35); },
  swap(r, c, d) {
    const c2 = c + d; if (c2 < 0 || c2 >= COLS || r < 0 || r >= ROWS) return false;
    const a = grid[r][c], b = grid[r][c2]; if (!a || !this.stable(a) || !this.stable(b)) return false;
    if (!b) for (let rr = 0; rr < ROWS; rr++) { const n = grid[rr][c2]; if (n && n.oy > 0) return false; }
    grid[r][c] = b; grid[r][c2] = a; a.ox = -d; if (b) b.ox = d; a.ch = 0; if (b) b.ch = 0;
    SFX.play('swap'); gravity([c, c2]); eachBlock(n => { n.fell = false; }); return true;
  },
  matches() {
    const ok = b => b && b.oy === 0 && !(b.pt > 0) && b.ox === 0, set = new Map();
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const b = grid[r][c]; if (!ok(b)) continue;
      if (c + 2 < COLS) { const b1 = grid[r][c + 1], b2 = grid[r][c + 2]; if (ok(b1) && ok(b2) && b1.t === b.t && b2.t === b.t) [[b, r, c], [b1, r, c + 1], [b2, r, c + 2]].forEach(q => set.set(q[0].id, q)); }
      if (r + 2 < ROWS) { const b1 = grid[r + 1][c], b2 = grid[r + 2][c]; if (ok(b1) && ok(b2) && b1.t === b.t && b2.t === b.t) [[b, r, c], [b1, r + 1, c], [b2, r + 2, c]].forEach(q => set.set(q[0].id, q)); }
    }
    return [...set.values()];
  },
  update(dt) {
    const res = updBlocks(dt); if (res.landed) SFX.play('land');
    if (res.removed.length) {
      const n = Math.max(...res.removed.map(b => b.chn || 1));
      gravity(); eachBlock(b => { if (b.fell) { b.fell = false; b.ch = n + 1; } });
    }
    const ms = this.matches();
    if (ms.length) {
      const n = Math.max(1, ...ms.map(q => q[0].ch || 0)); let sx = 0, sy = 0;
      for (const [b, r, c] of ms) { b.pt = b.pd = 0.42; b.chn = n; sx += c + 0.5; sy += r; if (this.grab && this.grab.b === b) this.grab = null; }
      const k = ms.length, gain = (k * 10 + (k - 3) * 15) * [0, 1, 3, 6, 10, 15, 21][Math.min(n, 6)];
      addScore(gain); cleared += k; this.maxChain = Math.max(this.maxChain, n); this.stopT = 0.5 + 0.25 * n;
      floatText(sx / k * cell, yOf(sy / k), '+' + gain, n > 1 ? C_GOLD : '#fff', n > 1 ? 0.6 : 0.48); SFX.play('pop', n);
      if (n >= 2) { banner(n + '연쇄!', ['', '', '나이스!', '대단해요!', '완벽해요!!'][Math.min(n, 4)], n >= 4 ? C_ACC : C_GOLD, 0.9); fx.shake = Math.min(1, 0.25 * n); masc(n >= 4 ? 'wow' : 'happy', n + '연쇄!'); if (n >= 4) fireworks(5); }
      else if (k >= 5) { banner(k + '개 한 번에!', '', C_MAIN, 0.8); masc('happy', '한 번에 ' + k + '개!'); }
      this.mbox();
      const lv = 1 + Math.floor(cleared / 30); if (lv > level) { level = lv; SFX.play('level'); if (level === 5) this.kinds = 6; }
    }
    eachBlock(b => { if (b.ch && b.oy === 0 && b.ox === 0 && !(b.pt > 0)) b.ch = 0; });
    if (this.grab && (this.grab.b.oy > 0 || this.grab.b.pt > 0)) this.grab = null;
    // 줄 올라오기 (터지는 동안은 잠깐 멈춤)
    let popping = false; eachBlock(b => { if (b.pt > 0) popping = true; });
    if (this.stopT > 0) this.stopT -= dt;
    const top = grid[0].some(Boolean);
    if (top) { this.dangerT += popping ? 0 : dt; if (this.dangerT > 2.2 && !busy()) return gameOver(); }
    else {
      this.dangerT = 0;
      if (input.raise && !popping) { this.rise += 7 * dt; this.stopT = 0; }
      else if (!popping && this.stopT <= 0) this.rise += this.speed() * dt;
      if (this.rise >= 1) {
        this.rise -= 1; if (!input.raise) this.rise = Math.min(this.rise, 0.2);
        for (let r = 0; r < ROWS - 1; r++) grid[r] = grid[r + 1];
        grid[ROWS - 1] = this.incoming.map(t => mk(t)); this.incoming = this.genRow();
        if (this.grab) this.grab.r--; if (this.cur) this.cur.r = Math.max(0, this.cur.r - 1);
        if (input.raise) addScore(5);
      }
    }
    let hi = ROWS; for (let r = 0; r < ROWS; r++) if (grid[r].some(Boolean)) { hi = r; break; }
    const dg = hi <= 1; if (dg !== this.dg) { this.dg = dg; $('frame').classList.toggle('danger', dg); if (dg) { SFX.play('warn'); masc('wow', '위험해요! 얼른!', 1500); } }
  },
  mbox() { $('mbox').innerHTML = '<div class="run">최고 연쇄<b>' + this.maxChain + '</b></div>'; },
  draw() {
    drawBlocks();
    // 다음에 올라올 줄 (어둡게)
    const y = yOf(ROWS);
    if (y < H) { this.incoming.forEach((t, c) => tile(t, c * cell, y, cell)); ctx.fillStyle = 'rgba(6,10,34,.62)'; ctx.fillRect(0, y, W, H - y); }
    if (this.grab) { const g = this.grab, x = (g.c + g.b.ox) * cell, yy = yOf(g.r); ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(2, cell * 0.08); ctx.shadowColor = C_MAIN; ctx.shadowBlur = 12; ctx.strokeRect(x + 2, yy + 2, cell - 4, cell - 4); ctx.shadowBlur = 0; }
    if (this.cur) { const x = this.cur.c * cell, yy = yOf(this.cur.r); ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(2, cell * 0.07); ctx.shadowColor = C_ACC; ctx.shadowBlur = 10; ctx.strokeRect(x + 2, yy + 2, cell * 2 - 4, cell - 4); ctx.shadowBlur = 0; }
    if (this.dangerT > 0) { ctx.fillStyle = 'rgba(255,50,50,' + (0.18 + 0.16 * Math.sin(playT * 14)) + ')'; ctx.fillRect(0, 0, W, cell); txt('위험!', W / 2, cell * 0.5, cell * 0.5, '#fff', { stroke: '#7a0000' }); }
  },
  drawNext() { },
  pad() { return '<button class="wide" data-k="raise">▲ 줄 올리기 (점수 +)</button>'; },
  key(k, down) {
    if (k === 'raise') { input.raise = down; return; }
    if (!down) return;
    if (!this.cur) { this.cur = { r: ROWS - 3, c: 2 }; return; }
    const cu = this.cur;
    if (k === 'L') cu.c = Math.max(0, cu.c - 1); else if (k === 'R') cu.c = Math.min(COLS - 2, cu.c + 1); else if (k === 'up') cu.r = Math.max(0, cu.r - 1); else if (k === 'down') cu.r = Math.min(ROWS - 1, cu.r + 1);
    else if (k === 'drop' || k === 'rot') { if (grid[cu.r][cu.c]) this.swap(cu.r, cu.c, 1); else this.swap(cu.r, cu.c + 1, -1); }
  },
  pointer(type, x, y) {
    if (type === 'down') {
      const c = Math.floor(x / cell), r = Math.floor(y / cell + this.rise); this.cur = null;
      const b = grid[r] && grid[r][c]; if (b && this.stable(b)) this.grab = { b, r, c };
    } else if (type === 'move') {
      const g = this.grab; if (!g) return; let guard = 6;
      while (guard--) { const d = x / cell - (g.c + 0.5); if (Math.abs(d) < 0.55) break; const s = Math.sign(d); if (!this.swap(g.r, g.c, s)) break; g.c += s; if (g.b.oy > 0) { this.grab = null; break; } }
    } else this.grab = null;
  },
  nextSize() { return 0; },
  stat() { return ['최고 연쇄', this.maxChain + '연쇄']; },
  stat2() { return ['지운 블록', cleared + '개']; },
};

const mode = { a: A, b: B, c: C }[MODE];
const ICO = {
  left: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M15.5 4.5 7 12l8.5 7.5z"/></svg>',
  right: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8.5 4.5 17 12l-8.5 7.5z"/></svg>',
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
  else if (m.parentNode !== pd) { if (MODE === 'a') pd.insertBefore(m, pd.children[1] || null); else { pd.insertBefore(m, pd.firstChild); pd.classList.add('edge'); } }
  const pc = matchMedia('(min-width:1000px) and (orientation:landscape)').matches, pad = wide() ? 12 : 8;
  wr.style.minWidth = '';
  const r = wr.getBoundingClientRect(), availW = pc ? innerWidth - 2 * 220 - 2 * 24 - 2 * 24 : r.width;   // PC: 양옆 점수판 자리를 빼고 판을 높이에 맞춰 크게
  dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  cell = Math.max(14, Math.floor(Math.min((availW - pad) / COLS, (r.height - pad) / VROWS)));
  if (pc) wr.style.minWidth = (cell * COLS + pad) + 'px';
  W = cell * COLS; H = cell * VROWS;
  cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  drawNext(); draw();
}
function drawNext() {
  const s = mode.nextSize ? mode.nextSize(wide()) : (wide() ? 46 : 22);
  $('nextBox').style.display = s ? '' : 'none'; if (s) mode.drawNext(ctxN, s);
}

// ---------- 흐름 ----------
function draw() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.save();
  if (fx.shake > 0) { const a = fx.shake * cell * 0.12; ctx.translate((Math.random() - 0.5) * a, (Math.random() - 0.5) * a); }
  drawBoardBg(); mode.draw(); drawFx();
  ctx.restore();
}
let last = 0, frozen = false;
function loop(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts;
  if (!frozen) { if (state === 'play') { playT += dt; mode.update(dt); hudUpdate(); } if (state === 'play' || state === 'over') fxUpdate(dt); draw(); }
  requestAnimationFrame(loop);
}
function start() {
  score = 0; level = 1; cleared = 0; playT = 0; hud.newBest = false; fx.parts = []; fx.texts = []; fx.banner = null; fx.fw = []; input.soft = false; input.held = 0; input.raise = false;
  newGrid(); mode.reset(); state = 'play'; $('ov').classList.remove('show'); $('ov').innerHTML = ''; $('frame').classList.remove('danger'); hudUpdate(); drawNext();
  SFX.unlock(); SFX.play('start'); masc('normal', '플레이 볼!', 1500);
}
function gameOver() {
  if (state !== 'play') return; state = 'over'; SFX.play('over'); store.set('best', best); $('frame').classList.remove('danger');
  setTimeout(() => { if (state === 'over') showOver(); }, 700);
}
function pause() { if (state !== 'play') return; state = 'pause'; showPause(); }
function resume() { if (state !== 'pause') return; state = 'play'; $('ov').classList.remove('show'); $('ov').innerHTML = ''; last = performance.now(); }

const home = CFG.home || { href: '../', label: '게임 모음' };
const mImg = k => (CFG.mascot && CFG.mascot[k]) ? '<img class="mas" src="' + CFG.mascot[k] + '" alt="">' : '';
function showTitle() {
  $('ov').innerHTML = '<div class="card">' + mImg('normal') + '<div class="en">' + M.en + '</div><h1>' + M.ko + '</h1><p class="sub">' + ((CFG.team && CFG.team.name) || '') + ' 블록 퍼즐</p>' +
    '<ul class="how">' + M.how.map((h, i) => '<li><i>' + (i + 1) + '</i><span>' + h + '</span></li>').join('') + '</ul>' +
    '<button class="go" id="bGo">▶ START</button><a class="go2" href="' + home.href + '">' + home.label + '으로</a></div>';
  $('ov').classList.add('show'); $('bGo').onclick = start;
}
function showPause() {
  $('ov').innerHTML = '<div class="card"><div class="en">PAUSE</div><h1>잠깐 멈춤</h1><p class="sub">준비되면 이어서 해요</p><button class="go" id="bGo">▶ 이어서 하기</button><button class="go2" id="bRe">처음부터 다시</button><a class="go2" href="' + home.href + '">' + home.label + '으로</a></div>';
  $('ov').classList.add('show'); $('bGo').onclick = resume; $('bRe').onclick = start;
}
function showOver() {
  const s1 = mode.stat(), s2 = mode.stat2();
  $('ov').innerHTML = '<div class="card">' + mImg(hud.newBest ? 'happy' : 'wow') + '<div class="en">GAME SET</div><h1>경기 끝!</h1>' + (hud.newBest ? '<div class="rec">★ 새 최고 기록!</div>' : '') +
    '<div class="res"><div class="big"><span>SCORE</span><b>' + fmt(score) + '</b></div><div><span>최고 기록</span><b>' + fmt(best) + '</b></div><div><span>' + M.lv + '</span><b>' + mode.lvText() + '</b></div><div><span>' + s1[0] + '</span><b>' + s1[1] + '</b></div><div><span>' + s2[0] + '</span><b>' + s2[1] + '</b></div></div>' +
    '<button class="go" id="bGo">▶ 다시 하기</button><a class="go2" href="' + home.href + '">' + home.label + '으로</a><p class="team">' + ((CFG.team && CFG.team.name) || '') + '</p></div>';
  $('ov').classList.add('show'); $('bGo').onclick = start;
}

// ---------- 입력 ----------
const KEYS = { ArrowLeft: 'L', ArrowRight: 'R', ArrowUp: MODE === 'c' ? 'up' : 'rot', ArrowDown: 'down', ' ': 'drop', Enter: 'drop', z: 'rot', x: 'rot', Z: 'rot', X: 'rot', Shift: 'raise' };
addEventListener('keydown', e => {
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { if (state === 'play') pause(); else if (state === 'pause') resume(); return; }
  if (state !== 'play') { if ((e.key === 'Enter' || e.key === ' ') && $('bGo')) { e.preventDefault(); $('bGo').click(); } return; }
  const k = KEYS[e.key]; if (!k) return; e.preventDefault(); if (e.repeat && k !== 'L' && k !== 'R') return; if (e.repeat) return; mode.key(k, true);
});
addEventListener('keyup', e => { const k = KEYS[e.key]; if (k && state === 'play') mode.key(k, false); else if (k === 'down') input.soft = false; });
function ptr(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (H / r.height)]; }
cv.addEventListener('pointerdown', e => { if (state !== 'play') return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) { } const [x, y] = ptr(e); mode.pointer('down', x, y, e); });
cv.addEventListener('pointermove', e => { if (state !== 'play') return; const [x, y] = ptr(e); mode.pointer('move', x, y, e); });
const pup = e => { if (state !== 'play') return; const [x, y] = ptr(e); mode.pointer('up', x, y, e); };
cv.addEventListener('pointerup', pup); cv.addEventListener('pointercancel', pup);
function bindPad() {
  $('pad').innerHTML = mode.pad();
  $('pad').querySelectorAll('[data-k]').forEach(b => {
    const k = b.dataset.k;
    const dn = e => { e.preventDefault(); b.classList.add('dn'); if (state === 'play') mode.key(k, true); };
    const up = e => { b.classList.remove('dn'); if (state === 'play') mode.key(k, false); else { input.soft = false; input.raise = false; input.held = 0; } };
    b.addEventListener('pointerdown', dn); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
    b.addEventListener('contextmenu', e => e.preventDefault());
  });
}
document.addEventListener('contextmenu', e => { if (e.target.closest('#stage')) e.preventDefault(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
$('bPause').onclick = () => { if (state === 'play') pause(); else if (state === 'pause') resume(); };
function sndIcon() { $('bSnd').innerHTML = SFX.on ? ICO.sndOn : ICO.sndOff; }
$('bSnd').onclick = () => { SFX.on = !SFX.on; try { localStorage.setItem((CFG.storage || 'blocks.') + 'snd', SFX.on ? '1' : '0'); } catch (e) { } sndIcon(); };

// ---------- 시작 ----------
function init() {
  const c = CFG.colors || {}, rs = document.documentElement.style;
  if (c.bg) rs.setProperty('--bg', c.bg); if (c.ink) rs.setProperty('--ink', c.ink); if (c.sub) rs.setProperty('--sub', c.sub); if (c.main) rs.setProperty('--cy', c.main); if (c.accent) rs.setProperty('--pk', c.accent); if (c.gold) rs.setProperty('--ye', c.gold);
  const tall = matchMedia('(orientation:portrait)').matches, bg = CFG.bg || {};
  const src = (tall ? bg.tall : bg.wide) || bg.wide || bg.tall; if (src) { $('bgph').style.backgroundImage = 'url(' + src + ')'; }
  if (bg.tall || bg.wide) bgImg.src = bg.tall || bg.wide;
  document.body.classList.add('m-' + MODE);
  $('tEn').textContent = M.en; $('tKo').textContent = M.ko; $('lLv').textContent = M.lv; document.title = M.ko + ' · ' + ((CFG.team && CFG.team.name) || '블록 퍼즐');
  $('lnkHome').href = home.href; $('lblHome').textContent = wide() ? home.label : '';
  $('help').innerHTML = M.help;
  try { SFX.on = localStorage.getItem((CFG.storage || 'blocks.') + 'snd') !== '0'; } catch (e) { } sndIcon();
  if (CFG.mascot && CFG.mascot.normal) { $('mImg').src = CFG.mascot.normal; $('mTxt').textContent = '파이팅!'; } else $('masc').style.display = 'none';
  mode.setup(); newGrid(); mode.reset(); bindPad(); hudUpdate();
  const fonts = document.fonts ? Promise.race([document.fonts.load('20px BRGame'), new Promise(r => setTimeout(r, 1500))]) : Promise.resolve();
  Promise.all([BlockArt.load(), fonts]).then(() => {
    resize(); addEventListener('resize', resize); if (window.ResizeObserver) new ResizeObserver(resize).observe($('boardWrap'));
    if (QS.has('demo')) demo(); else showTitle();
    requestAnimationFrame(loop);
  });
}

// ---------- 캡처·시험용 (?demo): 게임 중간 장면을 그대로 만들어 멈춰 둠 ----------
function demo() {
  const put = rows => { newGrid(); rows.forEach((row, i) => { const r = ROWS - rows.length + i; [...row].forEach((ch, c) => { if (ch !== '.') grid[r][c] = mk(+ch); }); }); };
  state = 'play'; $('ov').classList.remove('show'); frozen = true; playT = 0.4;
  if (MODE === 'a') {
    put(['...5..', '..35..', '.133.4', '2112.4', '221544', '312255', '335114', '114332']);
    score = 12480; level = 3; cleared = 61; A.kinds = 5; A.bases = [1, 0, 1]; A.runs = 4; A.maxChain = 3; A.next = [[4, 1], [2, 5]];
    A.p = { a: 3, b: 1, c: 3, r: 4, rot: 0, frac: 0.4, lockT: 0, resets: 0, vrot: 0, pox: 0 }; A.phase = 'control'; A.mbox();
    if (QS.get('demo') === '2') { A.p = null; [[11, 0], [11, 1], [12, 0], [12, 1]].forEach(([r, c]) => { const b = grid[r] && grid[r][c]; if (b) { b.pt = POP * 0.72; b.pd = POP; } }); fx.banner = { text: '3연쇄!', sub: '3루타 코스', color: C_GOLD, t: 0.35, dur: 0.9 }; floatText(W * 0.2, H * 0.72, '+480', C_GOLD, 0.62); fx.texts[0].t = 0.2; burst(W * 0.2, H * 0.78, BlockArt.color(1), 14); burst(W * 0.6, H * 0.5, C_GOLD, 10); fxUpdate(0.12); fx.banner.t = 0.35; }
  } else if (MODE === 'b') {
    put(['....2', '1...3', '32.14', '45213', '56432']);
    score = 8640; B.maxTier = 6; B.cur = { t: 2, c: 1, x: 1 }; B.nextT = 1; B.timer = B.T() * 0.62; B.phase = 'aim'; B.maxChain = 3; B.mbox();
    if (QS.get('demo') === '2') { fx.banner = { text: '응원 나팔 등장!', sub: '6단계 달성', color: C_MAIN, t: 0.4, dur: 1.2 }; burst(W * 0.3, H * 0.8, C_GOLD, 16); fxUpdate(0.1); fx.banner.t = 0.4; }
  } else {
    put(['..4...', '.341..', '2315.4', '123514', '451232', '215343', '342151']);
    score = 6230; level = 3; cleared = 64; C.rise = 0.45; C.maxChain = 3; C.incoming = [2, 5, 1, 4, 3, 2]; C.grab = { b: grid[ROWS - 4][3], r: ROWS - 4, c: 3 }; C.mbox();
    if (QS.get('demo') === '2') { [[ROWS - 2, 1], [ROWS - 3, 1], [ROWS - 4, 1]].forEach(([r, c]) => { const b = grid[r][c]; b.t = 1; b.pt = 0.42 * 0.7; b.pd = 0.42; }); C.grab = null; fx.banner = { text: '2연쇄!', sub: '나이스!', color: C_GOLD, t: 0.35, dur: 0.9 }; floatText(W * 0.25, H * 0.7, '+90', C_GOLD, 0.6); fx.texts[0].t = 0.2; burst(W * 0.25, H * 0.75, BlockArt.color(1), 14); fxUpdate(0.1); fx.banner.t = 0.35; }
  }
  best = Math.max(best, 15200); hud.score = -1; hudUpdate(); drawNext(); draw();
  masc('happy', MODE === 'a' ? '나이스 2루타!' : MODE === 'b' ? '연속 합체!' : '3연쇄!', 600000);
}
window.__blocks = { get state() { return state; }, mode, start, demo, draw, resize, get grid() { return grid; }, step(dt) { mode.update(dt); fxUpdate(dt); hudUpdate(); draw(); }, set frozen(v) { frozen = v; } };
init();
})();
