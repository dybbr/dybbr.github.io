// 타이틀 인트로 '나이트 게임 킥오프' — 밤 야구장, 조명탑, 로고 등장, 전광판 띠. Canvas 2D만.
const cv = document.getElementById('tcv'), g = cv.getContext('2d');
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const TAU = Math.PI * 2;
const clamp = v => Math.min(1, Math.max(0, v));
const easeOut = v => 1 - (1 - v) ** 3;

let W = 0, H = 0, dots = [], heads = [], logo, shine, tmp;
let active = false, leaving = 0, start = 0, skip = 0, ticker = '', cb = null;
// [D6-04] 실사 배경: assets/bg/title_<스타일>_<w|t>.jpg (가로 화면 w, 세로 화면 t). 시안 확인 ?tbg=night|dusk|school, ?tbg=0 이면 예전 그림
const TBG = new URLSearchParams(location.search).get('tbg') ?? (new URLSearchParams(location.search).get('photo') === '0' ? '0' : 'night'); // 하코 선택: 밤 프로야구장
const photos = {};
const photo = () => { if (!TBG || TBG === '0') return null; const k = W > H ? 'w' : 't'; if (!(k in photos)) { const im = new Image(); im.src = `assets/bg/title_${TBG}_${k}.jpg`; photos[k] = im; } const im = photos[k]; return im.complete && im.naturalWidth ? im : null; };
function drawPhoto(im, t, L) { // 화면을 덮게 맞추고 아주 천천히 다가감(20초 왕복) + 조명 깜빡임 + 글자 자리 어둡게
  const z = 1.04 + (RM.matches ? 0 : 0.04 * (0.5 - 0.5 * Math.cos(t * TAU / 20))), s = Math.max(W / im.naturalWidth, H / im.naturalHeight) * z;
  const w = im.naturalWidth * s, h = im.naturalHeight * s;
  g.drawImage(im, (W - w) / 2, (H - h) * 0.45, w, h);
  g.fillStyle = `rgba(0,4,16,${0.42 - 0.12 * Math.min(L, 1)})`; g.fillRect(0, 0, W, H);
  const top = g.createLinearGradient(0, 0, 0, H * 0.55); top.addColorStop(0, 'rgba(0,3,14,.55)'); top.addColorStop(1, 'rgba(0,3,14,0)');
  g.fillStyle = top; g.fillRect(0, 0, W, H * 0.55);
}

function resize() {
  const d = Math.min(2, devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  cv.width = W * d; cv.height = H * d;
  g.setTransform(d, 0, 0, d, 0, 0);
  dots = Array.from({ length: Math.round(W / 4) }, () => ({ x: Math.random(), y: Math.random(), p: Math.random() * TAU, f: 0.6 + Math.random() * 2.4, c: Math.random() < 0.75 ? '#fff6e0' : '#a8dcff' }));
  heads = Array.from({ length: Math.round(W / 7) }, () => 2 + Math.random() * 4);
  makeLogo(d);
}

// 금속 글자는 미리 그려 두고, 빛 줄기는 같은 모양의 흰 글자에 띠 마스크를 씌워 얹는다
function makeLogo(d) {
  const fs = Math.min(W * 0.075, 104), font = `900 ${fs}px Impact,"Arial Black",sans-serif`;
  g.font = font;
  const tw = g.measureText('BASETALK RUNNER').width + 20, th = fs * 1.3;
  const mk = () => { const c = document.createElement('canvas'); c.width = tw * d; c.height = th * d; const x = c.getContext('2d'); x.scale(d, d); x.font = font; x.textBaseline = 'middle'; return [c, x]; };
  let x;
  [logo, x] = mk();
  const mg = x.createLinearGradient(0, th * 0.12, 0, th * 0.88);
  [[0, '#ffffff'], [0.38, '#c3ccd8'], [0.5, '#4a5263'], [0.56, '#8d97a8'], [0.8, '#e9eef5'], [1, '#7c8596']].forEach(([o, c]) => mg.addColorStop(o, c));
  x.lineWidth = fs * 0.07; x.strokeStyle = '#0a0e1c'; x.strokeText('BASETALK RUNNER', 10, th / 2);
  x.fillStyle = mg; x.fillText('BASETALK RUNNER', 10, th / 2);
  x.lineWidth = 1.2; x.strokeStyle = 'rgba(255,255,255,.55)'; x.strokeText('BASETALK RUNNER', 10, th / 2);
  [shine, x] = mk();
  x.fillStyle = '#fff'; x.fillText('BASETALK RUNNER', 10, th / 2);
  [tmp] = mk();
  logo.w = tw; logo.h = th;
}

function drawTowers(t, L) {
  const s = W / 1400, still = RM.matches;
  const towers = [[0.07, 0.1], [0.26, 0.17], [0.74, 0.17], [0.93, 0.1]];
  g.save();
  g.globalCompositeOperation = 'lighter';
  towers.forEach(([fx, fy], i) => {
    const x = fx * W, y = fy * H, sway = still ? 0 : Math.sin(t * 0.35 + i * 1.7) * 0.09;
    // 빛줄기
    const tx = W / 2 + (x - W / 2) * 0.15 + Math.sin(sway) * W * 0.6, spread = W * 0.16;
    const bg = g.createLinearGradient(x, y, tx, H);
    bg.addColorStop(0, `rgba(220,235,255,${0.2 * L})`); bg.addColorStop(1, 'rgba(160,200,255,0)');
    g.fillStyle = bg;
    g.beginPath(); g.moveTo(x - 30 * s, y); g.lineTo(x + 30 * s, y); g.lineTo(tx + spread, H); g.lineTo(tx - spread, H); g.fill();
    // 광원 번짐
    const r = 230 * s * (0.9 + 0.1 * Math.sin(t * 2 + i));
    const gl = g.createRadialGradient(x, y, 0, x, y, r);
    gl.addColorStop(0, `rgba(255,255,255,${0.9 * L})`); gl.addColorStop(0.15, `rgba(200,225,255,${0.45 * L})`); gl.addColorStop(1, 'rgba(60,110,255,0)');
    g.fillStyle = gl; g.fillRect(x - r, y - r, r * 2, r * 2);
    // 렌즈 플레어: 가로 줄 + 화면 가운데로 이어지는 원들
    g.fillStyle = `rgba(150,200,255,${0.18 * L})`; g.fillRect(x - 260 * s, y - 1.5, 520 * s, 3);
    [[0.45, 18, '120,180,255'], [0.8, 34, '255,120,200'], [1.25, 12, '255,220,140']].forEach(([k, rr, c]) => {
      const fx2 = x + (W / 2 - x) * k, fy2 = y + (H * 0.45 - y) * k;
      g.fillStyle = `rgba(${c},${0.07 * L})`; g.beginPath(); g.arc(fx2, fy2, rr * s * 2, 0, TAU); g.fill();
    });
  });
  g.restore();
  // 조명탑 구조물과 램프 판
  towers.forEach(([fx, fy]) => {
    const x = fx * W, y = fy * H, bw = 80 * s, bh = 36 * s;
    g.fillStyle = '#04060d'; g.fillRect(x - 3 * s, y + bh / 2, 6 * s, H * 0.55 - y);
    g.fillRect(x - bw / 2 - 4, y - bh / 2 - 4, bw + 8, bh + 8);
    for (let c = 0; c < 5; c++) for (let rI = 0; rI < 2; rI++) {
      g.fillStyle = L > 0 ? `rgba(255,255,245,${0.6 + 0.4 * L})` : '#1a1f2e';
      g.fillRect(x - bw / 2 + c * bw / 5 + 2, y - bh / 2 + rI * bh / 2 + 2, bw / 5 - 4, bh / 2 - 4);
    }
  });
}

function drawStands(t) {
  const yS = H * 0.52, yF = H * 0.74, top = x => yS - H * 0.07 * ((x - W / 2) / (W / 2)) ** 2;
  const sg = g.createLinearGradient(0, yS - H * 0.07, 0, yF);
  sg.addColorStop(0, '#0b0f1e'); sg.addColorStop(1, '#03040a');
  g.fillStyle = sg;
  g.beginPath(); g.moveTo(0, yF);
  heads.forEach((r, i) => { const x = (i / (heads.length - 1)) * W; g.lineTo(x, top(x) - r); });
  g.lineTo(W, yF); g.fill();
  g.strokeStyle = 'rgba(120,140,200,.08)'; g.lineWidth = 1;
  for (let k = 1; k < 5; k++) { g.beginPath(); for (let x = 0; x <= W; x += 20) { const y = top(x) + (yF - top(x)) * k / 5; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  // 휴대폰 불빛
  const still = RM.matches;
  for (const d of dots) {
    const x = d.x * W, ty = top(x), y = ty + 6 + d.y * (yF - ty - 10);
    const a = still ? 0.5 : clamp(Math.sin(t * d.f + d.p) * 1.6 - 0.4);
    if (a <= 0) continue;
    g.globalAlpha = a; g.fillStyle = d.c; g.fillRect(x, y, 1.6, 1.6);
  }
  g.globalAlpha = 1;
  return yF;
}

function drawField(yF, L) {
  const fg = g.createLinearGradient(0, yF, 0, H);
  fg.addColorStop(0, '#0d3318'); fg.addColorStop(1, '#1f6a2f');
  g.fillStyle = fg; g.fillRect(0, yF, W, H - yF);
  // 원근 잔디 줄무늬 (세로 줄 × 가로 띠 = 체크 깎기)
  g.fillStyle = 'rgba(255,255,255,.05)';
  for (let k = -14; k < 14; k += 2) {
    const b0 = W / 2 + k * W / 9, b1 = b0 + W / 9, r = 0.3;
    g.beginPath(); g.moveTo(W / 2 + (b0 - W / 2) * r, yF); g.lineTo(W / 2 + (b1 - W / 2) * r, yF); g.lineTo(b1, H); g.lineTo(b0, H); g.fill();
  }
  g.fillStyle = 'rgba(0,0,0,.08)';
  for (let j = 0; j < 8; j += 2) { const a = yF + (H - yF) * (j / 8) ** 1.6, b = yF + (H - yF) * ((j + 1) / 8) ** 1.6; g.fillRect(0, a, W, b - a); }
  const pg = g.createRadialGradient(W / 2, yF + (H - yF) * 0.4, 0, W / 2, yF + (H - yF) * 0.4, W * 0.55);
  pg.addColorStop(0, `rgba(210,255,200,${0.16 * L})`); pg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = pg; g.fillRect(0, yF, W, H - yF);
}

function drawFogVignette(t) {
  for (let i = 0; i < 3; i++) {
    const x = ((W * (0.2 + 0.35 * i) + (RM.matches ? 0 : t * 12 * (i + 1))) % (W * 1.4)) - W * 0.2, y = H * (0.66 + 0.05 * i), r = W * 0.35;
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, 'rgba(150,175,230,.07)'); f.addColorStop(1, 'rgba(150,175,230,0)');
    g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const v = g.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.35, W / 2, H * 0.45, Math.max(W, H) * 0.8);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.75)');
  g.fillStyle = v; g.fillRect(0, 0, W, H);
}

function drawEmblem(t, cx, cy, R) {
  const e = clamp((t - 0.7) / 0.7);
  if (!e) return;
  g.save();
  g.translate(cx, cy);
  g.globalAlpha = e;
  const sc = 0.5 + 0.5 * easeOut(e);
  g.scale(sc * Math.cos((1 - easeOut(e)) * Math.PI * 3), sc); // 세로축으로 돌며 등장
  const halo = g.createRadialGradient(0, 0, R * 0.3, 0, 0, R * 1.8);
  halo.addColorStop(0, 'rgba(54,230,255,.25)'); halo.addColorStop(1, 'rgba(54,230,255,0)');
  g.fillStyle = halo; g.fillRect(-R * 2, -R * 2, R * 4, R * 4);
  g.rotate(Math.PI / 4);
  const mg = g.createLinearGradient(-R, -R, R, R);
  mg.addColorStop(0, '#f4f7fb'); mg.addColorStop(0.45, '#7d8799'); mg.addColorStop(0.55, '#2c3242'); mg.addColorStop(1, '#d9e0ea');
  const a = R * 0.72;
  g.fillStyle = 'rgba(8,14,40,.85)'; g.fillRect(-a, -a, a * 2, a * 2);
  g.lineWidth = R * 0.12; g.strokeStyle = mg; g.strokeRect(-a, -a, a * 2, a * 2);
  g.lineWidth = 2; g.strokeStyle = '#36E6FF'; g.strokeRect(-a * 0.72, -a * 0.72, a * 1.44, a * 1.44);
  g.fillStyle = '#fff'; // 베이스 4개
  for (const [bx, by] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.fillRect(bx * a - R * 0.08, by * a - R * 0.08, R * 0.16, R * 0.16);
  g.rotate(-Math.PI / 4);
  const br = R * 0.32; // 가운데 공
  const bgr = g.createRadialGradient(-br * 0.3, -br * 0.3, br * 0.1, 0, 0, br);
  bgr.addColorStop(0, '#ffffff'); bgr.addColorStop(1, '#b8c0cc');
  g.fillStyle = bgr; g.beginPath(); g.arc(0, 0, br, 0, TAU); g.fill();
  g.strokeStyle = '#c8323c'; g.lineWidth = 1.6;
  g.beginPath(); g.arc(-br * 1.35, 0, br, -0.75, 0.75); g.stroke();
  g.beginPath(); g.arc(br * 1.35, 0, br, Math.PI - 0.75, Math.PI + 0.75); g.stroke();
  g.restore();
}

function drawLogo(t, cx, y) {
  const s = clamp((t - 1.2) / 0.7);
  if (!s) return;
  const x0 = cx - logo.w / 2, y0 = y - logo.h / 2, band = 90;
  // 드러남: 빛 줄기가 지나간 자리까지만 보임. 다 드러난 뒤엔 4초마다 한 번씩 다시 훑음
  const sweep = s < 1 ? s : RM.matches ? 2 : ((t - 1.9) % 4) / 1.1;
  const sx = -band + sweep * (logo.w + band * 2);
  g.save();
  if (s < 1) { g.beginPath(); g.rect(x0, y0 - 10, sx, logo.h + 20); g.clip(); }
  g.shadowColor = 'rgba(54,230,255,.45)'; g.shadowBlur = 24;
  g.drawImage(logo, x0, y0, logo.w, logo.h);
  g.restore();
  if (sweep <= 1.2) {
    const x = tmp.getContext('2d');
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, tmp.width, tmp.height);
    x.globalCompositeOperation = 'source-over'; x.drawImage(shine, 0, 0);
    x.globalCompositeOperation = 'destination-in';
    const k = tmp.width / logo.w, bx = sx * k, bw = band * k;
    const bgd = x.createLinearGradient(bx - bw, 0, bx + bw, tmp.height * 0.4);
    bgd.addColorStop(0, 'rgba(255,255,255,0)'); bgd.addColorStop(0.5, 'rgba(255,255,255,.95)'); bgd.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = bgd; x.fillRect(0, 0, tmp.width, tmp.height);
    x.restore();
    g.save(); g.globalCompositeOperation = 'lighter'; g.drawImage(tmp, x0, y0, logo.w, logo.h); g.restore();
  }
}

function drawTicker(t) {
  const h = 44, y = H - h;
  g.fillStyle = 'rgba(2,3,8,.82)'; g.fillRect(0, y, W, h);
  g.fillStyle = '#36E6FF'; g.globalAlpha = 0.6; g.fillRect(0, y, W, 2); g.globalAlpha = 1;
  g.font = '700 20px "Malgun Gothic",sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
  const tw = g.measureText(ticker).width + 120;
  g.fillStyle = '#FFB830'; g.shadowColor = '#FF8A00'; g.shadowBlur = 8;
  if (RM.matches) { g.textAlign = 'center'; g.fillText(ticker, W / 2, y + h / 2 + 1); }
  else for (let x = W - ((t * 90) % tw); x < W; x += tw) g.fillText(ticker, x, y + h / 2 + 1);
  g.shadowBlur = 0;
  g.fillStyle = 'rgba(0,0,0,.35)'; // 전광판 LED 격자
  for (let x = 0; x < W; x += 3) g.fillRect(x, y + 2, 1, h);
  for (let yy = y + 2; yy < H; yy += 3) g.fillRect(0, yy, W, 1);
  g.textBaseline = 'alphabetic';
}

function frame(now) {
  if (!active) return;
  if (innerWidth !== W || innerHeight !== H) resize(); // 숨은 창(폭 0)에서 시작해도 살아나게
  if (!W || !H) return requestAnimationFrame(frame);
  const t = Math.max(0, (now - start) / 1000 + skip);
  const on = t >= 0.4, L = on ? 1 + (RM.matches ? 0 : 0.5 * Math.exp(-(t - 0.4) * 4)) : 0;
  const sky = g.createLinearGradient(0, 0, 0, H * 0.6);
  sky.addColorStop(0, '#02030a'); sky.addColorStop(1, '#0a1230');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const im = photo();
  if (im) drawPhoto(im, t, L);
  else { drawTowers(t, Math.min(L, 1.4)); drawField(drawStands(t), Math.min(L, 1)); }
  drawFogVignette(t);
  if (!on) { g.fillStyle = 'rgba(0,0,0,.82)'; g.fillRect(0, 0, W, H); }

  const R = Math.min(W, H) * 0.085, cy = H * 0.24;
  drawEmblem(t, W / 2, cy, R);
  const ly = cy + R * 1.35 + logo.h / 2;
  drawLogo(t, W / 2, ly);
  g.textAlign = 'center';
  const sub = clamp((t - 1.9) / 0.5);
  if (sub) {
    g.globalAlpha = sub;
    g.fillStyle = '#fff'; g.font = `900 ${Math.round(Math.min(W * 0.03, 34))}px "Malgun Gothic",sans-serif`;
    g.shadowColor = '#000'; g.shadowBlur = 10;
    g.fillText('베이스톡 러너', W / 2, ly + logo.h * 0.8);
    g.fillStyle = '#b8c3e6'; g.font = '600 16px "Malgun Gothic",sans-serif';
    g.fillText('대연초 야구부 응원곡 리듬 게임', W / 2, ly + logo.h * 0.8 + 30);
    g.shadowBlur = 0; g.globalAlpha = 1;
  }
  const pe = clamp((t - 2.4) / 0.4), py = Math.min(H - 84, Math.max(H * 0.66, ly + logo.h * 0.8 + 30 + 52)); // [D6-01] 가로로 넓은 화면에서 부제목과 겹치지 않게
  if (pe) { // 120BPM(0.5초) 박자에 맞춰 숨쉬듯
    const breath = RM.matches ? 1 : 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(t * TAU * 2));
    g.globalAlpha = pe * breath;
    g.fillStyle = '#FFD23F'; g.shadowColor = '#FF2E88'; g.shadowBlur = 18;
    const mob = /[?&]m(&|=|$)/.test(location.search); // 폰 모드: 키보드 안내 없이, 글자는 화면 폭에 맞춰 크게
    g.font = `900 ${Math.round(Math.min(W * (mob ? 0.075 : 0.034), 38))}px Impact,"Arial Black",sans-serif`;
    g.fillText(mob ? 'TOUCH START' : 'PRESS ENTER', W / 2, py);
    g.shadowBlur = 0; g.fillStyle = '#e8ecff'; g.font = '600 15px "Malgun Gothic",sans-serif';
    g.fillText(mob ? '화면을 터치하세요' : '아무 키나 누르세요 · 클릭/터치도 돼요', W / 2, py + 28);
    g.globalAlpha = 1;
  }
  drawTicker(t);
  // 조명 켜지는 '쾅' 플래시, 나갈 때 번쩍임
  let flash = on && !RM.matches ? clamp(1 - (t - 0.4) / 0.35) : 0;
  if (leaving) flash = Math.max(flash, (RM.matches ? 0.3 : 0.9) * clamp(1 - (now - leaving) / 350));
  if (flash) { g.fillStyle = `rgba(235,245,255,${flash})`; g.fillRect(0, 0, W, H); }
  requestAnimationFrame(frame);
}

// 타구음(딱) + 함성: 전부 Web Audio 합성
function kickoffSound(ctx) {
  const t = ctx.currentTime, sr = ctx.sampleRate;
  const noise = sec => { const b = ctx.createBuffer(1, sr * sec, sr), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
  const out = ctx.createGain(); out.gain.value = 0.8; out.connect(ctx.destination);
  const crack = ctx.createBufferSource(), cf = ctx.createBiquadFilter(), cg = ctx.createGain();
  crack.buffer = noise(0.08); cf.type = 'bandpass'; cf.frequency.value = 2600; cf.Q.value = 1.2;
  cg.gain.setValueAtTime(1.4, t); cg.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
  crack.connect(cf).connect(cg).connect(out); crack.start(t);
  const o = ctx.createOscillator(), og = ctx.createGain();
  o.frequency.setValueAtTime(1900, t); o.frequency.exponentialRampToValueAtTime(500, t + 0.05);
  og.gain.setValueAtTime(0.5, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
  o.connect(og).connect(out); o.start(t); o.stop(t + 0.07);
  const crowd = ctx.createBufferSource(), f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), wg = ctx.createGain();
  crowd.buffer = noise(2.2); f1.type = 'bandpass'; f1.frequency.value = 650; f1.Q.value = 0.6; f2.type = 'lowpass'; f2.frequency.value = 2400;
  wg.gain.setValueAtTime(0.0001, t + 0.03); wg.gain.exponentialRampToValueAtTime(0.5, t + 0.35); wg.gain.exponentialRampToValueAtTime(0.001, t + 2.1);
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 6; lg.gain.value = 0.12;
  lfo.connect(lg).connect(wg.gain); lfo.start(t); lfo.stop(t + 2.2);
  crowd.connect(f1).connect(f2).connect(wg).connect(out); crowd.start(t + 0.03);
}

function go() {
  if (!active || leaving) return;
  leaving = performance.now();
  const ctx = cb.unlock(); // 사용자 입력 안에서 오디오 잠금 해제
  if (ctx) kickoffSound(ctx);
  setTimeout(() => { active = false; cb.done(); }, 350);
}

addEventListener('keydown', e => { if (active && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); go(); } }, true);
cv.addEventListener('pointerdown', go);

// full=true: 처음 들어올 때 전체 연출. false: 로고만 짧게.
export function startTitle({ full, tickerText, unlock, done }) {
  cb = { unlock, done };
  ticker = tickerText;
  resize();
  active = true; leaving = 0;
  skip = RM.matches ? 3 : full ? 0 : 1.15;
  start = performance.now();
  requestAnimationFrame(frame);
}
