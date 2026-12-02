// 곡 선택 배경: songs/<id>/bg.mp4가 있으면 루프 영상, 없으면 BPM에 맞춰 움직이는 절차적 배경(Canvas).
const cv = document.getElementById('bgc'), g = cv.getContext('2d'), vid = document.getElementById('bgv');
const sel = document.getElementById('select');
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const hasVideo = new Map(); // id → true/false (한 번 확인한 결과)
let on = false, bpm = 120, hue = 220, hueT = 220, W = 0, H = 0, parts = [], curId = null, t0 = performance.now();

// 장르 → 배경 색조 (록 빨강, 피아노·발라드 파랑, 박수·응원가 노랑, 그 밖은 글자로 정함)
export const genreHue = s => /피아노|발라드/.test(s) ? 215 : /록|rock/i.test(s) ? 350 : /박수|스톰프|응원/.test(s) ? 45
  : [...s].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;

const PHOTO = new URLSearchParams(location.search).get('photo') !== '0', photos = {};
const photo = () => { if (!PHOTO) return null; const k = W > H ? 'w' : 't'; let im = photos[k]; if (!im) { im = photos[k] = new Image(); im.src = `assets/bg/select_${k}.jpg`; } return im.complete && im.naturalWidth ? im : null; };

function resize() {
  W = innerWidth; H = innerHeight;
  cv.width = W; cv.height = H;
  parts = Array.from({ length: 90 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 20 + Math.random() * 60, r: 0.8 + Math.random() * 2.2, p: Math.random() * 6.28 }));
}

function draw(t) {
  const beat = t * bpm / 60, ph = beat % 1, horizon = H * 0.66;
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, `hsl(${hue},55%,9%)`); bg.addColorStop(1, `hsl(${hue},70%,3%)`);
  const im = photo();
  if (im) { // [D6-04] 실사 배경: 아주 천천히 다가가는 사진 위에 곡 장르 색을 반투명하게
    const z = 1.03 + (RM.matches ? 0 : 0.03 * (0.5 - 0.5 * Math.cos(t * Math.PI / 12))), k = Math.max(W / im.naturalWidth, H / im.naturalHeight) * z;
    g.drawImage(im, (W - im.naturalWidth * k) / 2, (H - im.naturalHeight * k) / 2, im.naturalWidth * k, im.naturalHeight * k);
    g.globalAlpha = 0.6;
  }
  g.fillStyle = bg; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
  g.save(); g.globalCompositeOperation = 'lighter';
  // 경기장 조명 스윕: 8박에 한 번 왕복
  for (const side of [-1, 1]) {
    const x = W / 2 + side * W * 0.48, a = Math.sin(beat * Math.PI / 4 + (side > 0 ? 1.3 : 0)) * 0.5;
    const tx = W / 2 + side * -W * 0.15 + Math.sin(a) * W * 0.7;
    const lg = g.createLinearGradient(x, 0, tx, H);
    lg.addColorStop(0, `hsla(${hue},90%,80%,.22)`); lg.addColorStop(1, `hsla(${hue},90%,60%,0)`);
    g.fillStyle = lg;
    g.beginPath(); g.moveTo(x - 20, -10); g.lineTo(x + 20, -10); g.lineTo(tx + W * 0.13, H); g.lineTo(tx - W * 0.13, H); g.fill();
  }
  // 박자마다 바닥에서 번지는 빛
  const pr = g.createRadialGradient(W / 2, horizon, 0, W / 2, horizon, W * 0.6);
  pr.addColorStop(0, `hsla(${hue},100%,65%,${0.22 * (1 - ph) ** 2})`); pr.addColorStop(1, 'hsla(0,0%,0%,0)');
  g.fillStyle = pr; g.fillRect(0, 0, W, H);
  // 빛 입자
  for (const p of parts) {
    const y = ((p.y - t * p.v) % H + H) % H, a = 0.35 + 0.35 * Math.sin(t * 2 + p.p);
    g.fillStyle = `hsla(${hue + 30},100%,78%,${a})`;
    g.beginPath(); g.arc(p.x + Math.sin(t + p.p) * 10, y, p.r, 0, 6.28); g.fill();
  }
  g.restore();
  if (im) return; // 사진에는 진짜 잔디가 있어 그림 잔디는 생략
  // 잔디 원근 스크롤 (2박에 한 칸 다가옴)
  const gg = g.createLinearGradient(0, horizon, 0, H);
  gg.addColorStop(0, 'hsl(140,45%,6%)'); gg.addColorStop(1, 'hsl(135,55%,16%)');
  g.fillStyle = gg; g.fillRect(0, horizon, W, H - horizon);
  g.strokeStyle = 'hsla(130,70%,55%,.18)'; g.lineWidth = 1;
  const sc = (beat / 2) % 1;
  for (let i = 0; i < 12; i++) {
    const z = (i + sc) / 12, y = horizon + (H - horizon) * z * z;
    g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
  }
  for (let k = -10; k <= 10; k++) {
    g.beginPath(); g.moveTo(W / 2 + k * W * 0.03, horizon); g.lineTo(W / 2 + k * W * 0.16, H); g.stroke();
  }
}

function loop(now) {
  if (!on) return;
  hue += ((hueT - hue + 540) % 360 - 180) * 0.05; // 가까운 쪽으로 부드럽게
  sel.style.setProperty('--hue', hue.toFixed(1));
  if (innerWidth !== W || innerHeight !== H) resize();
  if (!vid.classList.contains('on') && W) draw((now - t0) / 1000);
  if (!RM.matches) requestAnimationFrame(loop);
}

export function bgStart() {
  if (on) return;
  on = true;
  if (vid.classList.contains('on') && !RM.matches) vid.play().catch(() => {});
  requestAnimationFrame(loop);
}

export function bgStop() { on = false; vid.pause(); }

export function bgSong(song, songBpm) {
  bpm = songBpm || song.bpm;
  hueT = genreHue(song.genre);
  if (RM.matches) hue = hueT;
  if (curId !== song.id) {
    curId = song.id;
    vid.classList.remove('on');
    if (hasVideo.get(song.id) !== false) {
      vid.src = `../songs/${song.id}/bg.mp4`;
      vid.onloadeddata = () => { hasVideo.set(song.id, true); if (curId === song.id) { vid.classList.add('on'); if (on && !RM.matches) vid.play().catch(() => {}); } };
      vid.onerror = () => { hasVideo.set(song.id, false); };
    } else vid.removeAttribute('src');
  }
  if (RM.matches && on) requestAnimationFrame(loop); // 움직임 줄이기: 바뀔 때만 한 번 그림
}
