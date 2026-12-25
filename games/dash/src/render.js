// [D11-01] 베이스 대시 — 화면 그리기 (배경 3겹 + 캐릭터 + 효과 + 점수판)
import { K, PROPS } from './game.js';

export const FONT = '"DashNum","DashKo","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif';
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const on3 = () => !!(window.D3 && window.D3.on);   // [D53-04] 3D 화면이면 구장 · 캐릭터 · 물건은 view3d.js 가 그림 (글자 · 점수판만 여기서)
const rnd = (a, b) => a + Math.random() * (b - a);
const easeOutBack = t => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
export const fmt = n => Math.floor(n).toLocaleString('en-US');

function glowSprite(size, stops) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) gr.addColorStop(o, col);
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  return c;
}

export class Renderer {
  constructor(canvas, A, cfg) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.A = A; this.cfg = cfg;
    this.parts = []; this.pops = []; this.banner = null; this.twinkles = []; this.lines = [];
    this.shake = 0; this.flash = 0; this.flashCol = '#fff'; this.t = 0; this.zoom = 1;
    this.squash = 0; this.trail = [];
    this.best = 0; this.showHud = true; this.hint = '';
    this.glowW = glowSprite(128, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(210,235,255,.55)'], [1, 'rgba(160,200,255,0)']]);
    this.glowG = glowSprite(128, [[0, 'rgba(255,240,170,1)'], [0.3, 'rgba(255,200,60,.5)'], [1, 'rgba(255,160,0,0)']]);
    this.glowC = glowSprite(128, [[0, 'rgba(160,250,255,.9)'], [0.4, 'rgba(54,230,255,.35)'], [1, 'rgba(54,230,255,0)']]);
    this.glowP = glowSprite(128, [[0, 'rgba(255,170,210,.9)'], [0.4, 'rgba(255,46,136,.35)'], [1, 'rgba(255,46,136,0)']]);
    for (let i = 0; i < 46; i++) this.twinkles.push({ fx: Math.random() * 2, band: i % 2, fy: Math.random(), t0: Math.random() * 3, dur: rnd(0.25, 0.9), col: i % 5 });
    this.skyStars = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), r: rnd(0.5, 1.4), p: Math.random() * 6 }));
  }

  // W·H = 화면(css px). opt: groundFrac(바닥 높이 비율), runnerFrac(캐릭터 가로 자리), insets
  resize(W, H, dpr, opt) {
    this.W = W; this.H = H; this.dpr = dpr; this.opt = opt;
    this.cv.width = Math.round(W * dpr); this.cv.height = Math.round(H * dpr);
    this.cv.style.width = W + 'px'; this.cv.style.height = H + 'px';
    const s = this.s = clamp(Math.min(W / 620, H / 660), 0.42, 1.5);
    this.gy = Math.round(H * opt.groundFrac);
    this.rx = W * opt.runnerFrac;
    this.hs = clamp(Math.min(W / 390, H / 520), 0.8, 1.9);
    const Hup = this.gy / s;                         // 바닥 위로 보이는 높이(칸)
    this.k = clamp((Hup - 150) / 800, 0.42, 0.92);    // 먼 배경(담장·관중석) 크기
    this.buildLayers();
    const vg = this.ctx.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.35, W / 2, H * 0.55, Math.max(W, H) * 0.8);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,12,.55)');
    this.vignette = vg;
  }

  buildLayers() {
    const { s, dpr, k, A, cfg } = this;
    const mk = (img, uW, uH, post) => {
      let pw = Math.round(uW * s * dpr), ph = Math.round(uH * s * dpr);
      const sc = Math.min(1, 1800 / pw);
      pw = Math.max(8, Math.round(pw * sc)); ph = Math.max(8, Math.round(ph * sc));
      const c = document.createElement('canvas'); c.width = pw * 2; c.height = ph;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0, pw, ph);
      g.save(); g.translate(pw * 2, 0); g.scale(-1, 1); g.drawImage(img, 0, 0, pw, ph); g.restore();
      if (post) post(g, pw, ph);
      return { c, uW: uW * 2, uH };
    };
    // 가까운 바닥(흙길): 위쪽 풀은 살짝 투명하게 풀어 먼 풀밭과 이어지게
    this.Lground = mk(A.ground, 1229, 440, (g, pw, ph) => {
      const fade = g.createLinearGradient(0, 0, 0, ph * 0.07);
      fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = fade; g.fillRect(0, 0, pw * 2, ph * 0.07);
      g.globalCompositeOperation = 'source-over';
    });
    // 담장: 팀 글자를 네온으로
    this.Lwall = mk(A.wall, 1229 * k, 355 * k, (g, pw, ph) => {
      const ads = cfg.wallAds || [];
      const fs = ph * 0.26;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let i = 0; i < 4 && ads.length; i++) {
        const ad = ads[i % ads.length];
        const x = pw * (0.25 + 0.5 * i), y = ph * 0.4;
        g.font = `${fs}px ${FONT}`;
        const tw = Math.min(g.measureText(ad.text).width, pw * 0.42);
        g.save();
        g.shadowColor = ad.glow; g.shadowBlur = fs * 0.5;
        g.fillStyle = ad.glow; g.globalAlpha = 0.55; g.fillText(ad.text, x, y, pw * 0.42);
        g.globalAlpha = 1; g.shadowBlur = fs * 0.18; g.fillStyle = ad.color; g.fillText(ad.text, x, y, pw * 0.42);
        g.restore();
        g.fillStyle = ad.glow; g.globalAlpha = 0.8;
        g.fillRect(x - tw / 2, y + fs * 0.62, tw, Math.max(1, fs * 0.05));
        g.globalAlpha = 1;
      }
    });
    this.Lstands = mk(A.stands, 1229 * k, 527 * k);
  }

  // ---------- 효과 넣기 ----------
  px3(x, y) { return [this.X(x) * this.zoom, this.gy - y * this.s * this.zoom]; }
  dust(x, y, n, sp = 1) {
    if (on3()) { window.D3.fx.dust(...this.px3(x, y), Math.ceil(n * 1.3), '#d9a37a'); return; }
    for (let i = 0; i < n; i++) this.parts.push({ k: 'dust', x: x + rnd(-14, 14), y: y + rnd(0, 10), vx: rnd(-160, 40) * sp, vy: rnd(20, 130) * sp, r: rnd(7, 15), life: 0, dur: rnd(0.3, 0.6) });
  }
  burst(x, y, n, col, sp = 1) {
    if (on3()) { window.D3.fx.sparks(...this.px3(x, y), n, [col, '#ffffff']); return; }
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = rnd(140, 420) * sp; this.parts.push({ k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 120, r: rnd(2.5, 5), life: 0, dur: rnd(0.3, 0.6), col }); }
  }
  ring(x, y, col) { if (on3()) { window.D3.fx.ring(...this.px3(x, y), col); return; } this.parts.push({ k: 'ring', x, y, vx: 0, vy: 0, r: 20, life: 0, dur: 0.35, col }); }
  stars(x, y, n) {
    if (on3()) { window.D3.fx.sparks(...this.px3(x, y), n * 3, ['#ffd23f', '#ffffff', '#ff2e88']); return; }
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + rnd(-1.2, 1.2), v = rnd(260, 520); this.parts.push({ k: 'star', x, y, vx: Math.cos(a) * v, vy: -Math.sin(a) * v, r: rnd(9, 16), life: 0, dur: rnd(0.5, 0.9), rot: Math.random() * 6, col: ['#ffd23f', '#fff', '#ff2e88'][i % 3] }); }
  }
  confetti(n) {
    if (on3()) { window.D3.fx.confetti(n); return; }
    const cols = ['#ff2e88', '#36e6ff', '#ffd23f', '#ffffff', '#7CFF6B'];
    for (let i = 0; i < n; i++) this.parts.push({ k: 'conf', scr: true, x: Math.random() * this.W, y: -20 - Math.random() * this.H * 0.4, vx: rnd(-60, 60), vy: rnd(160, 380), r: rnd(5, 10), life: 0, dur: rnd(1.6, 2.8), rot: Math.random() * 6, vr: rnd(-8, 8), col: cols[i % cols.length] });
  }
  pop(text, x, y, col = '#fff', size = 22) { this.pops.push({ text, x, y, col, size, life: 0, dur: 0.8 }); }
  say(text, opt = {}) { this.banner = Object.assign({ text, t: 0, dur: 1.2, colA: '#fff', colB: '#9ff3ff', glow: '#36e6ff', sub: '' }, opt); }
  crowdFlash(n = 26) { for (let i = 0; i < n; i++) { const t = this.twinkles[(Math.random() * this.twinkles.length) | 0]; t.t0 = this.t + Math.random() * 0.5; t.dur = rnd(0.12, 0.3); t.big = true; } }
  kick(amount) { this.shake = Math.max(this.shake, amount); }
  blink(col = '#fff', a = 0.5) { this.flash = a; this.flashCol = col; }

  // 게임에서 생긴 일 → 효과
  onEvent(e, g) {
    const fy = 0;
    switch (e.type) {
      case 'jump': this.dust(g.px - 10, fy, 5); this.squash = -0.5; break;
      case 'jump2': this.ring(g.px, g.y + 40, '#9ff3ff'); this.burst(g.px, g.y + 30, 8, '#9ff3ff', 0.6); this.squash = -0.6; break;
      case 'land': this.dust(g.px, fy, 7, 1.2); this.squash = 1; break;
      case 'step': if (Math.random() < 0.6) this.dust(g.px - 26, fy, 1, 0.6); break;
      case 'slide': this.dust(g.px + 10, fy, 9, 1.3); break;
      case 'dive': this.dust(g.px, fy, 10, 1.4); this.ring(g.px, 40, '#ffd23f'); break;
      case 'ball': this.burst(e.x, e.y, e.gold ? 14 : 5, e.gold ? '#ffd23f' : '#ffffff', e.gold ? 1 : 0.6);
        if (e.gold || e.pts >= 50) this.pop('+' + e.pts, e.x, e.y + 30, e.gold ? '#ffd23f' : '#9ff3ff', e.gold ? 26 : 18); break;
      case 'power': this.ring(e.x, e.y, '#ffd23f'); this.burst(e.x, e.y, 18, '#ffd23f'); this.blink('#fff7c0', 0.35);
        this.pop(e.kind === 'magnet' ? '자석!' : '번개 대시!', e.x, e.y + 60, '#ffd23f', 28); break;
      case 'smash': this.stars(e.x, e.y, 6); this.kick(8); this.pop('+50', e.x, e.y + 50, '#ffd23f', 20); break;
      case 'near': this.pop('아슬아슬 +50', e.x, e.y + 40, '#7CFF6B', 18); break;
      case 'out': this.stars(e.x, e.y, 9); this.kick(18); this.blink('#ff2040', 0.4);
        this.say('OUT!', { colA: '#fff', colB: '#ff8aa0', glow: '#ff2040', sub: e.n >= 3 ? '쓰리 아웃' : e.n + ' 아웃', dur: 1.0 }); break;
      case 'base': this.crowdFlash(); this.ring(e.x, 20, e.perfect ? '#ffd23f' : '#9ff3ff'); this.burst(e.x, 30, e.perfect ? 26 : 12, e.perfect ? '#ffd23f' : '#ffffff');
        if (e.no !== 4) this.say(e.perfect ? 'PERFECT!' : 'SAFE!', { colA: '#fff', colB: e.perfect ? '#ffd23f' : '#9ff3ff', glow: e.perfect ? '#ff9d00' : '#36e6ff', sub: e.no + '루 +' + e.pts, dur: 0.9 });
        break;
      case 'home': this.confetti(90); this.crowdFlash(46); this.blink('#fff', 0.5); this.kick(10);
        this.say('HOME IN!', { colA: '#fff', colB: '#ffd23f', glow: '#ff2e88', sub: e.runs + '득점 +' + fmt(e.bonus), dur: 1.6 }); break;
      case 'fever': this.blink('#ff7bd0', 0.5); this.crowdFlash(46);
        this.say('FEVER!!', { colA: '#fff', colB: '#ff7bd0', glow: '#ff2e88', sub: '점수 2배', dur: 1.2 }); break;
      case 'liner': break;
    }
  }

  // ---------- 그리기 ----------
  X(wx) { return (wx - this.camX) * this.s + this.rx; }
  Y(wy) { return this.gy - wy * this.s; }

  draw(g, dt, uiState) {
    const { ctx, W, H, dpr, s } = this;
    this.t += dt;
    const t = this.t;
    this.camX = g.px;
    // 빨라지면 조금 멀리서 보기 (세로 화면에서 앞이 잘 보이게)
    const needW = 620 + clamp(g.speed - 400, 0, 320) * 0.55;
    const zt = Math.min(1, (W / s) / needW);
    this.zoom += (zt - this.zoom) * Math.min(1, dt * 2);
    const z = this.zoom;
    this.shake = Math.max(0, this.shake - dt * 60);
    const shx = this.shake ? rnd(-1, 1) * this.shake : 0, shy = this.shake ? rnd(-1, 1) * this.shake * 0.6 : 0;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const v3 = on3(); this.shx = shx; this.shy = shy;
    if (v3) ctx.clearRect(0, 0, W, H); else { ctx.fillStyle = this.cfg.colors.night; ctx.fillRect(0, 0, W, H); }
    // 세계: 바닥 왼쪽 아래를 기준으로 줌
    ctx.setTransform(dpr * z, 0, 0, dpr * z, shx * dpr, (this.gy * (1 - z) + shy) * dpr);
    const VW = W / z, top = -(this.gy * (1 - z)) / z;      // 줌 뒤 보이는 범위
    this.VW = VW;
    const fever = g.feverT > 0;

    if (v3) this.labels(g, t); else {
    this.sky(top, VW, fever);
    const k = this.k;
    const yWallTop = this.gy - (150 + 355 * k) * s;
    const yStandsTop = yWallTop + 14 * k * s - 527 * k * s;
    this.layer(this.Lstands, 0.12, yStandsTop, VW);
    this.standsFx(yStandsTop, VW, fever, g);
    this.layer(this.Lwall, 0.35, yWallTop, VW);
    this.layer(this.Lground, 1, this.gy - 180 * s, VW);
    // 바닥 아래 남는 곳
    const gb = this.gy + 260 * s;
    if (gb < H / z + 40) { ctx.fillStyle = '#1b0d06'; ctx.fillRect(0, gb - 1, VW, H / z - gb + 60); }

    this.entities(g, t, false);
    this.runner(g, dt, t, uiState);
    this.entities(g, t, true);
    this.particles(dt, false);
    }
    this.popups(dt);
    if (fever || g.dashT > 0) this.speedLines(dt, VW, fever);

    // 화면 고정 요소
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!v3) this.particles(dt, true);
    ctx.fillStyle = this.vignette; ctx.fillRect(0, 0, W, H);
    if (fever) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `hsla(${(t * 90) % 360},100%,60%,.07)`; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over'; }
    if (this.flash > 0) { ctx.globalAlpha = this.flash; ctx.fillStyle = this.flashCol; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; this.flash = Math.max(0, this.flash - dt * 2.2); }
    if (this.showHud) this.hud(g, t);
    this.bannerDraw(dt);
  }

  sky(top, VW, fever) {
    const { ctx, t } = this;
    const h = this.gy - top;
    for (const st of this.skyStars) {
      const y = top + st.y * h * 0.45;
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(t * 1.3 + st.p);
      ctx.fillStyle = '#cfe0ff';
      ctx.fillRect(st.x * VW, y, st.r, st.r);
    }
    ctx.globalAlpha = 1;
  }

  layer(L, par, yTop, VW) {
    const { ctx, s } = this;
    const w = L.uW * s, h = L.uH * s;
    const off = ((this.camX * par * s) % w + w) % w;
    for (let x = -off; x < VW; x += w) ctx.drawImage(L.c, Math.floor(x), Math.floor(yTop), Math.ceil(w) + 1, Math.ceil(h) + 1);
  }

  // 조명탑 불빛·관중석 반짝임·피버 조명
  standsFx(yTop, VW, fever, g) {
    const { ctx, s, t, cfg } = this;
    const L = this.Lstands, w = L.uW * s, h = L.uH * s, half = w / 2;
    const off = ((this.camX * 0.12 * s) % w + w) % w;
    ctx.globalCompositeOperation = 'lighter';
    const R = h * 0.26;
    for (let x0 = -off; x0 < VW; x0 += w) {
      for (let m = 0; m < 2; m++) for (const fx of cfg.lights.xs) {
        const x = x0 + (m ? (2 - fx) : fx) * half, y = yTop + cfg.lights.y * h;
        if (x < -R || x > VW + R) continue;
        ctx.globalAlpha = 0.34 + 0.08 * Math.sin(t * 2.1 + x * 0.01) + (fever ? 0.2 : 0);
        ctx.drawImage(this.glowW, x - R, y - R, R * 2, R * 2);
        if (fever) {
          // 피버: 조명탑에서 색 조명이 흔들림
          const a = Math.sin(t * 2.4 + x * 0.006) * 0.5;
          const col = (Math.floor(x / half + 100) % 2) ? '54,230,255' : '255,46,136';
          const len = h * 1.5;
          const gr = ctx.createLinearGradient(x, y, x + Math.sin(a) * len, y + Math.cos(a) * len);
          gr.addColorStop(0, `rgba(${col},.5)`); gr.addColorStop(1, `rgba(${col},0)`);
          ctx.globalAlpha = 1; ctx.fillStyle = gr;
          ctx.beginPath(); ctx.moveTo(x, y);
          ctx.lineTo(x + Math.sin(a - 0.13) * len, y + Math.cos(a - 0.13) * len);
          ctx.lineTo(x + Math.sin(a + 0.13) * len, y + Math.cos(a + 0.13) * len);
          ctx.closePath(); ctx.fill();
        }
      }
      // 관중석 반짝임 (휴대폰 불빛·카메라 플래시)
      for (const tw of this.twinkles) {
        let p = (t - tw.t0) / tw.dur;
        if (p > 1) { tw.t0 = t + Math.random() * (fever ? 0.6 : 2.5); tw.dur = rnd(0.25, 0.9); tw.fx = Math.random() * 2; tw.fy = Math.random(); tw.big = false; continue; }
        if (p < 0) continue;
        const x = x0 + tw.fx * half;
        if (x < -20 || x > VW + 20) continue;
        const y = yTop + h * (tw.band ? lerp(0.80, 0.93, tw.fy) : lerp(0.57, 0.66, tw.fy));
        const r = (tw.big ? 13 : 7) * this.k * s * (0.6 + Math.sin(p * Math.PI) * 0.8);
        ctx.globalAlpha = Math.sin(p * Math.PI) * (tw.big ? 1 : 0.8);
        ctx.drawImage(tw.big ? this.glowW : (tw.col === 0 ? this.glowP : tw.col === 1 ? this.glowC : this.glowW), x - r, y - r, r * 2, r * 2);
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  prop(name, x, y, hU, alpha = 1, rot = 0) {
    const { ctx, s, A } = this;
    const m = A.atlas.props[name];
    const dh = hU * s, dw = dh * m[2] / m[3];
    if (rot) { ctx.save(); ctx.translate(x, y - dh / 2); ctx.rotate(rot); ctx.drawImage(A.props, m[0], m[1], m[2], m[3], -dw / 2, -dh / 2, dw, dh); ctx.restore(); }
    else ctx.drawImage(A.props, m[0], m[1], m[2], m[3], x - dw / 2, y - dh, dw, dh);
  }
  shadow(x, wU, a = 0.38) {
    const { ctx, s } = this;
    ctx.fillStyle = `rgba(20,6,0,${a})`;
    ctx.beginPath(); ctx.ellipse(x, this.gy + 3 * s, wU * s / 2, wU * s * 0.11, 0, 0, TAU); ctx.fill();
  }

  entities(g, t, front) {
    const { ctx, s } = this;
    const VW = this.VW;
    for (const e of g.ents) {
      if (e.gone) continue;
      const x = this.X(e.x);
      if (x < -200 * s) continue;
      if (x > VW + 260 * s) { if (e.type !== 'liner') break; }
      const isFront = e.type === 'ball' || e.type === 'power' || e.type === 'liner';
      if (isFront !== front) continue;
      if (e.type === 'obs') {
        if (!e.fly) this.shadow(x, e.w * 0.95);
        this.prop(e.name, x, this.Y(e.y), e.h, 1, e.fly ? e.fly.rot : 0);
      } else if (e.type === 'base') {
        this.baseDraw(e, x, g, t);
      } else if (e.type === 'ball') {
        const y = this.Y(e.y + Math.sin(t * 5 + e.ph) * 5);
        const r = e.r * s;
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = e.gold ? 0.75 : 0.32;
        ctx.drawImage(e.gold ? this.glowG : this.glowW, x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        this.prop(e.gold ? 'gold' : 'ball', x, y + r, e.r * 2);
      } else if (e.type === 'power') {
        const y = this.Y(e.y + Math.sin(t * 3) * 10);
        const r = 54 * s;
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.8;
        ctx.drawImage(this.glowG, x - r * 1.5, y - r * 1.5, r * 3, r * 3);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = '#ffe9a0'; ctx.lineWidth = 3 * s; ctx.setLineDash([10 * s, 8 * s]); ctx.lineDashOffset = -t * 40;
        ctx.beginPath(); ctx.arc(x, y, r * 0.86, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        this.prop(e.kind, x, y + 32 * s, 64);
      } else if (e.type === 'liner') {
        const y = this.Y(e.y), r = e.r * s;
        if (e.live) {
          if (x > VW - 10) {
            // 화면 밖에서 날아오는 중: 경고
            this.linerWarn(y, VW, t);
          }
          const gr = ctx.createLinearGradient(x, y, x + 190 * s, y);
          gr.addColorStop(0, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,60,90,0)');
          ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(x, y - r * 0.8); ctx.lineTo(x + 190 * s, y); ctx.lineTo(x, y + r * 0.8); ctx.closePath(); ctx.fill();
        }
        this.prop('ball', x, y + r, e.r * 2, 1, e.rot);
      }
    }
  }

  baseDraw(e, x, g, t) {
    const { ctx, s } = this;
    // 베이스 위 빛 기둥
    const col = e.no === 4 ? '255,210,63' : '54,230,255';
    const bw = 70 * s, bh = 330 * s;
    const gr = ctx.createLinearGradient(0, this.gy - bh, 0, this.gy);
    gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(1, `rgba(${col},${e.done ? 0.12 : 0.34 + 0.1 * Math.sin(t * 6)})`);
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gr; ctx.fillRect(x - bw / 2, this.gy - bh, bw, bh); ctx.globalCompositeOperation = 'source-over';
    this.shadow(x, 120, 0.3);
    this.prop('base', x, this.gy + 10 * s, 40);
    this.baseText(e, x, g, t);
  }
  baseText(e, x, g, t) {
    const { s } = this, d = e.x - g.px, bh = 330 * s, col = e.no === 4 ? '255,210,63' : '54,230,255';
    if (!e.done) {
      const label = e.no === 4 ? 'HOME' : e.no + '루';
      this.text(label, x, this.gy - bh - 6 * s, 30 * s, '#fff', 'center', `rgb(${col})`);
      if (d > 40 && d < 330 && g.state === 'play') {
        const p = 0.5 + 0.5 * Math.sin(t * 16);
        this.text(this.diveHint || '지금 터치!', x - 150 * s, this.gy - 215 * s - p * 8 * s, 26 * s, '#ffd23f', 'center', '#ff2e88');
      }
    }
  }

  // 3D 화면일 때 물건에 붙는 글자 · 경고만
  labels(g, t) {
    const { ctx, s, VW } = this;
    for (const e of g.ents) {
      if (e.gone) continue; const x = this.X(e.x); if (x < -200 * s) continue; if (x > VW + 260 * s && e.type !== 'liner') break;
      if (e.type === 'base') this.baseText(e, x, g, t); else if (e.type === 'liner' && e.live && x > VW - 10) this.linerWarn(this.Y(e.y), VW, t);
    }
  }
  linerWarn(y, VW, t) {
    const { ctx, s } = this;
    const a = 0.5 + 0.5 * Math.sin(t * 22);
    ctx.globalAlpha = 0.5 + a * 0.5;
    ctx.fillStyle = '#ff2040'; ctx.beginPath(); ctx.moveTo(VW - 6, y); ctx.lineTo(VW - 34 * s - 6, y - 22 * s); ctx.lineTo(VW - 34 * s - 6, y + 22 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `${26 * s}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('!', VW - 56 * s, y);
    ctx.globalAlpha = 1;
  }

  frame(g, uiState) {
    if (uiState === 'title') return 'idle';
    if (uiState === 'result') return g.runs > 0 ? 'win' : 'idle';
    if (g.state === 'ready') return 'idle';
    if (g.hitT > 0 || (g.state === 'over' && !g.onGround)) return 'hit';
    if (g.state === 'over') return 'hit';
    if (g.diveT > 0) return 'dive';
    if (g.sliding) return 'slide';
    if (!g.onGround) return g.vy > 420 ? 'jump1' : g.vy > -380 ? 'jump2' : 'jump3';
    return 'run' + ((g.runPhase | 0) % 6);
  }

  runner(g, dt, t, uiState) {
    const { ctx, s, A, cfg } = this;
    const name = this.frame(g, uiState);
    const m = A.atlas.mascot[name];
    const sc = cfg.mascotScale * s;
    const x = this.X(g.px);
    let y = this.Y(g.y);
    if (name === 'idle' || name === 'win') y -= Math.abs(Math.sin(t * 3.2)) * 7 * s;
    this.squash += (0 - this.squash) * Math.min(1, dt * 14);
    const sq = this.squash;
    const sx = 1 + sq * 0.1, sy = 1 - sq * 0.12;
    // 그림자
    const sh = clamp(1 - g.y / 420, 0.35, 1);
    this.shadow(x, (name === 'slide' || name === 'dive' ? 190 : 120) * sh, 0.42 * sh);
    // 잔상 (번개 대시·피버)
    const boost = g.dashT > 0 || g.feverT > 0;
    if (boost) { this.trail.push({ y: g.y, name }); if (this.trail.length > 5) this.trail.shift(); } else this.trail.length = 0;
    const put = (mm, px, py, a) => {
      ctx.globalAlpha = a;
      ctx.drawImage(A.mascot, mm[0], mm[1], mm[2], mm[3], px - mm[4] * sc * sx, py - mm[5] * sc * sy, mm[2] * sc * sx, mm[3] * sc * sy);
    };
    for (let i = 0; i < this.trail.length - 1; i++) {
      const tr = this.trail[i], n = this.trail.length - 1 - i;
      put(A.atlas.mascot[tr.name], x - n * 26 * s, this.Y(tr.y), 0.09 + 0.05 * i);
    }
    let a = 1;
    if (g.invT > 0 && g.dashT === 0 && g.state === 'play' && !g.demo) a = (Math.floor(t * 16) % 2) ? 0.35 : 0.9;
    if (g.dashT > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55; const r = 150 * s; ctx.drawImage(this.glowG, x - r, y - 80 * s - r, r * 2, r * 2); ctx.globalCompositeOperation = 'source-over'; }
    put(m, x, y, a);
    ctx.globalAlpha = 1;
    // 자석 표시
    if (g.magnetT > 0) {
      ctx.strokeStyle = `rgba(255,90,110,${0.35 + 0.25 * Math.sin(t * 10)})`; ctx.lineWidth = 3 * s;
      ctx.beginPath(); ctx.arc(x, y - 76 * s, (120 + (t * 80) % 40) * s, 0, TAU); ctx.stroke();
    }
  }

  particles(dt, scr) {
    const { ctx, s } = this;
    for (const p of this.parts) {
      if (!!p.scr !== scr) continue;
      p.life += dt;
      const f = p.life / p.dur;
      if (f >= 1) { p.dead = true; continue; }
      if (scr) { p.x += p.vx * dt; p.y += p.vy * dt; p.rot += (p.vr || 0) * dt; }
      else { p.x += p.vx * dt; p.y += p.vy * dt; if (p.k !== 'dust' && p.k !== 'ring') p.vy -= 900 * dt; }
      const x = scr ? p.x : this.X(p.x), y = scr ? p.y : this.Y(p.y);
      if (p.k === 'dust') {
        ctx.globalAlpha = (1 - f) * 0.5; ctx.fillStyle = '#d9a37a';
        ctx.beginPath(); ctx.arc(x, y, p.r * (0.6 + f * 1.6) * s, 0, TAU); ctx.fill();
      } else if (p.k === 'spark') {
        ctx.globalAlpha = 1 - f; ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.arc(x, y, p.r * (1 - f * 0.6) * s, 0, TAU); ctx.fill();
      } else if (p.k === 'ring') {
        ctx.globalAlpha = 1 - f; ctx.strokeStyle = p.col; ctx.lineWidth = 5 * s * (1 - f);
        ctx.beginPath(); ctx.ellipse(x, y, (p.r + f * 110) * s, (p.r + f * 110) * s * 0.5, 0, 0, TAU); ctx.stroke();
      } else if (p.k === 'star') {
        ctx.globalAlpha = 1 - f * f; ctx.fillStyle = p.col;
        this.starPath(x, y, p.r * s, p.rot + f * 6); ctx.fill();
      } else if (p.k === 'conf') {
        ctx.globalAlpha = f > 0.8 ? (1 - f) * 5 : 1; ctx.fillStyle = p.col;
        ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot); ctx.fillRect(-p.r, -p.r * 0.4 * Math.cos(p.rot * 2), p.r * 2, p.r * 0.8); ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    if (scr) this.parts = this.parts.filter(p => !p.dead);
  }
  starPath(x, y, r, rot) {
    const { ctx } = this;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = rot + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath();
  }

  speedLines(dt, VW, fever) {
    const { ctx, s, t } = this;
    if (this.lines.length < 14) this.lines.push({ x: VW + Math.random() * 200, y: this.gy - rnd(20, 520) * s, l: rnd(120, 360) * s, v: rnd(1400, 2400) * s });
    ctx.lineCap = 'round';
    for (const l of this.lines) {
      l.x -= l.v * dt;
      ctx.strokeStyle = fever ? `hsla(${(t * 200 + l.y) % 360},100%,75%,.5)` : 'rgba(255,240,180,.5)';
      ctx.lineWidth = 3 * s;
      ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(l.x + l.l, l.y); ctx.stroke();
    }
    this.lines = this.lines.filter(l => l.x + l.l > -20);
  }

  text(str, x, y, size, col, align = 'left', glow, stroke = 'rgba(4,8,30,.9)') {
    const { ctx } = this;
    ctx.font = `${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = size * 0.5; }
    if (stroke) { ctx.lineWidth = Math.max(2, size * 0.18); ctx.strokeStyle = stroke; ctx.strokeText(str, x, y); }
    ctx.fillStyle = col; ctx.fillText(str, x, y);
    ctx.shadowBlur = 0;
  }

  popups(dt) {
    const { ctx, s } = this;
    for (const p of this.pops) {
      p.life += dt; const f = p.life / p.dur;
      if (f >= 1) continue;
      const sc = f < 0.15 ? easeOutBack(f / 0.15) : 1;
      ctx.globalAlpha = f > 0.6 ? (1 - f) / 0.4 : 1;
      this.text(p.text, this.X(p.x), this.Y(p.y + f * 70), p.size * s * sc, p.col, 'center');
    }
    ctx.globalAlpha = 1;
    this.pops = this.pops.filter(p => p.life < p.dur);
  }

  // 가운데 크게 뜨는 글자 (오락실 느낌: 기울인 굵은 글자 + 띠)
  bannerDraw(dt) {
    const b = this.banner; if (!b) return;
    const { ctx, W, H } = this;
    b.t += dt; const f = b.t / b.dur;
    if (f >= 1) { this.banner = null; return; }
    const cy = b.y != null ? b.y * H : Math.min(this.gy * 0.42, H * 0.36);
    const size = Math.min(W * 0.2, 96 * this.hs) * (b.scale || 1);
    const tin = Math.min(1, f / 0.16), tout = f > 0.8 ? (f - 0.8) / 0.2 : 0;
    const sc = lerp(2.4, 1, easeOutBack(tin));
    const alpha = tin * (1 - tout);
    // 띠
    ctx.globalAlpha = alpha * 0.72;
    const bh = size * 1.25 * Math.min(1, tin * 1.5);
    const gr = ctx.createLinearGradient(0, 0, W, 0);
    gr.addColorStop(0, 'rgba(4,8,30,0)'); gr.addColorStop(0.2, 'rgba(4,8,30,1)'); gr.addColorStop(0.8, 'rgba(4,8,30,1)'); gr.addColorStop(1, 'rgba(4,8,30,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, cy - bh / 2, W, bh);
    ctx.globalAlpha = alpha;
    const lg = ctx.createLinearGradient(0, 0, W, 0);
    lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, b.glow); lg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = lg; ctx.fillRect(0, cy - bh / 2 - 2, W, 2); ctx.fillRect(0, cy + bh / 2, W, 2);
    // 글자
    ctx.save();
    ctx.translate(W / 2 + tout * W * 0.5, cy + size * 0.34);
    ctx.transform(1, 0, -0.16, 1, 0, 0);
    ctx.scale(sc, sc);
    ctx.font = `${size}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    const mw = W * 0.9 / sc;
    ctx.shadowColor = b.glow; ctx.shadowBlur = size * 0.35;
    ctx.lineWidth = size * 0.16; ctx.strokeStyle = '#04081e'; ctx.strokeText(b.text, 0, 0, mw);
    ctx.shadowBlur = 0;
    ctx.lineWidth = size * 0.07; ctx.strokeStyle = b.glow; ctx.strokeText(b.text, 0, 0, mw);
    const tg = ctx.createLinearGradient(0, -size * 0.8, 0, 0);
    tg.addColorStop(0, b.colA); tg.addColorStop(1, b.colB);
    ctx.fillStyle = tg; ctx.fillText(b.text, 0, 0, mw);
    ctx.restore();
    if (b.sub) {
      ctx.globalAlpha = alpha * Math.min(1, Math.max(0, (f - 0.1) / 0.1));
      this.text(b.sub, W / 2, cy + bh / 2 + size * 0.42, size * 0.3, '#fff', 'center', b.glow);
    }
    ctx.globalAlpha = 1;
  }

  // ---------- 점수판 ----------
  hud(g, t) {
    const { ctx, W, hs, opt } = this;
    const top = (opt.safeTop || 0) + 8 * hs, L = (opt.safeLeft || 0) + 12 * hs, R = W - (opt.safeRight || 0) - 12 * hs - (opt.hudRightGap || 0);
    // 위쪽 어두운 띠
    const gr = ctx.createLinearGradient(0, 0, 0, top + 92 * hs);
    gr.addColorStop(0, 'rgba(2,6,26,.8)'); gr.addColorStop(1, 'rgba(2,6,26,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, top + 92 * hs);

    // 점수
    this.text('SCORE', L, top + 12 * hs, 11 * hs, '#36e6ff', 'left', null, null);
    this.text(fmt(g.score), L, top + 40 * hs, 28 * hs, '#fff', 'left', '#36e6ff');
    this.text('BEST ' + fmt(Math.max(this.best, g.score)), L, top + 56 * hs, 10.5 * hs, '#9fb0e8', 'left', null, null);
    if (g.combo >= 5) {
      const pulse = 1 + 0.08 * Math.sin(t * 14);
      this.text(g.combo + ' COMBO', L, top + 80 * hs, 15 * hs * pulse, '#ffd23f', 'left', '#ff9d00');
      if (g.mult > 1) this.text('×' + g.mult, L + 100 * hs, top + 80 * hs, 17 * hs, '#ff7bd0', 'left', '#ff2e88');
    }

    // 가운데: 회 · 다이아몬드 · 득점
    const pw = 132 * hs, ph = 50 * hs, cx = W / 2, px = cx - pw / 2, py = top;
    ctx.fillStyle = 'rgba(6,12,44,.78)'; this.rr(px, py, pw, ph, 12 * hs); ctx.fill();
    ctx.strokeStyle = g.feverT > 0 ? `hsl(${(t * 240) % 360},100%,70%)` : 'rgba(54,230,255,.55)'; ctx.lineWidth = 1.5 * hs; ctx.stroke();
    this.text(g.inning + '회', px + 26 * hs, py + 24 * hs, 15 * hs, '#fff', 'center', null, null);
    this.text('INNING', px + 26 * hs, py + 39 * hs, 7.5 * hs, '#9fb0e8', 'center', null, null);
    this.text(String(g.runs), px + pw - 24 * hs, py + 26 * hs, 20 * hs, '#ffd23f', 'center', null, null);
    this.text('득점', px + pw - 24 * hs, py + 40 * hs, 8.5 * hs, '#9fb0e8', 'center', null, null);
    this.diamond(cx, py + ph / 2 + 1 * hs, 15 * hs, g, t);
    // 피버 게이지
    const fw = pw, fh = 6 * hs, fy = py + ph + 6 * hs;
    ctx.fillStyle = 'rgba(6,12,44,.78)'; this.rr(px, fy, fw, fh, fh / 2); ctx.fill();
    const fv = g.feverT > 0 ? g.feverT / K.FEVER_T : g.fever / K.FEVER_MAX;
    if (fv > 0) {
      const fg = ctx.createLinearGradient(px, 0, px + fw, 0);
      fg.addColorStop(0, '#36e6ff'); fg.addColorStop(0.6, '#ff2e88'); fg.addColorStop(1, '#ffd23f');
      ctx.fillStyle = fg; this.rr(px, fy, Math.max(fh, fw * fv), fh, fh / 2); ctx.fill();
    }
    this.text(g.feverT > 0 ? 'FEVER!!' : 'FEVER', cx, fy + fh + 11 * hs, 8.5 * hs, g.feverT > 0 ? '#ffd23f' : '#9fb0e8', 'center', null, null);

    // 아웃 램프 (좁은 화면에서는 멈춤 버튼 아래 둘째 줄)
    const narrow = W < 560;
    const lr = 7 * hs, gap = 19 * hs;
    const OR = narrow ? W - (opt.safeRight || 0) - 12 * hs : R, oy = narrow ? top + 68 * hs : top + 25 * hs;
    this.text('OUT', OR - gap * 3 - 6 * hs, oy + 4 * hs, 11 * hs, '#ff8aa0', 'right', null, 'rgba(4,8,30,.9)');
    for (let i = 0; i < 3; i++) {
      const x = OR - gap * (2 - i) - lr, y = oy, on = i < g.outs;
      if (on) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.9; ctx.drawImage(this.glowP, x - lr * 3, y - lr * 3, lr * 6, lr * 6); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
      ctx.fillStyle = on ? '#ff2040' : 'rgba(60,20,40,.9)'; ctx.beginPath(); ctx.arc(x, y, lr, 0, TAU); ctx.fill();
      ctx.strokeStyle = on ? '#ffc0cc' : 'rgba(255,138,160,.5)'; ctx.lineWidth = 1.5 * hs; ctx.stroke();
    }
    // 아이템 남은 시간
    let ix = OR - 18 * hs; const iy = narrow ? top + 106 * hs : top + 66 * hs;
    for (const [name, v, max] of [['magnet', g.magnetT, K.MAGNET_T], ['bolt', g.dashT, K.DASH_T]]) {
      if (v <= 0) continue;
      ctx.fillStyle = 'rgba(6,12,44,.78)'; ctx.beginPath(); ctx.arc(ix, iy, 17 * hs, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3 * hs; ctx.beginPath(); ctx.arc(ix, iy, 17 * hs, -Math.PI / 2, -Math.PI / 2 + TAU * v / max); ctx.stroke();
      const m = this.A.atlas.props[name], dh = 22 * hs, dw = dh * m[2] / m[3];
      ctx.drawImage(this.A.props, m[0], m[1], m[2], m[3], ix - dw / 2, iy - dh / 2, dw, dh);
      ix -= 42 * hs;
    }
    // 조작 안내 (처음 몇 초)
    if (this.hint && g.state === 'play' && g.dist < 1500) {
      ctx.globalAlpha = clamp(1 - (g.dist - 1100) / 400, 0, 1);
      this.text(this.hint, W / 2, this.H - (opt.safeBottom || 0) - 22 * hs, 15 * hs, '#fff', 'center', '#36e6ff');
      ctx.globalAlpha = 1;
    }
  }

  // 작은 다이아몬드: 밟은 베이스에 불, 달리는 위치에 점
  diamond(cx, cy, r, g, t) {
    const { ctx } = this;
    const P = [[cx, cy + r], [cx + r, cy], [cx, cy - r], [cx - r, cy]]; // 홈, 1루, 2루, 3루
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = Math.max(1, r * 0.1);
    ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.stroke();
    const at = g.baseNo % 4;
    for (let i = 0; i < 4; i++) {
      const on = i > 0 && i <= at;
      ctx.fillStyle = i === 0 ? '#fff' : on ? '#ffd23f' : 'rgba(255,255,255,.28)';
      const q = r * 0.2;
      ctx.save(); ctx.translate(P[i][0], P[i][1]); ctx.rotate(Math.PI / 4); ctx.fillRect(-q, -q, q * 2, q * 2); ctx.restore();
    }
    const a = P[at], b = P[(at + 1) % 4], f = g.legProgress;
    const x = lerp(a[0], b[0], f), y = lerp(a[1], b[1], f);
    ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(this.glowP, x - r * 0.7, y - r * 0.7, r * 1.4, r * 1.4); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#ff2e88'; ctx.beginPath(); ctx.arc(x, y, r * 0.2, 0, TAU); ctx.fill();
  }

  rr(x, y, w, h, r) {
    const { ctx } = this;
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
}

// 장애물 가로 크기를 그림 비율에 맞춘다 (충돌 판정과 그림이 어긋나지 않게)
export function fitProps(atlas) {
  for (const n in PROPS) { const m = atlas.props[n]; if (m) PROPS[n].w = PROPS[n].h * m[2] / m[3]; }
}
