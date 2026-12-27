// [D7-01] 홈런 더비 — 날아오는 공을 타이밍 맞춰 치는 오락실 게임 (서버 없음, 기록은 기기 저장)
//   팀 정보(이름·캐릭터·응원가·색)는 config.js 의 window.HR_CONFIG 만 읽음 → 베이스톡 등 다른 팀에 그대로 이식
//   시안: ?v=a 타자 시점(한 번 톡) · ?v=b 응원가 리듬 타격 · ?v=c 위에서 보기(꾹 눌러 힘 모으기)
//   확인용: ?auto 자동 플레이, ?diff=easy|normal (시험용, 순위 제외) — [D7-09] 게임은 모두 어려움 한 가지(팀 순위 공정)
(() => {
'use strict';
const CFG = window.HR_CONFIG || {};
const QS = new URLSearchParams(location.search);
const MODE = ['a', 'b', 'c'].includes(QS.get('v')) ? QS.get('v') : (CFG.mode || 'a');
const AUTO = QS.has('auto');
const $ = id => document.getElementById(id);
const cv = $('cv'), g = cv.getContext('2d');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
let FROZEN = null; // 확인용 캡처: 시간 멈춤
const now = () => FROZEN ?? performance.now();
const fmt = n => Math.round(n).toLocaleString('en-US');
const SP = (CFG.storagePrefix || 'hr.') + MODE + '.';
const store = {
  get(k, d) { try { const v = localStorage.getItem(SP + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(SP + k, JSON.stringify(v)); } catch {} },
};
const on3 = () => !!(window.D3 && D3.on);   // [D53] 3D 화면이 켜져 있으면 구장 · 선수 · 공은 view3d.js 가 그리고, 여기서는 글자 · 고리 · 불꽃만
let redo = false; for (const k of ['d3on', 'd3off']) addEventListener(k, () => { redo = true; });
let B3 = null;                                // 이번 장면에서 2D 가 공을 그리려던 화면 자리 → 3D 공이 그대로 씀
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- 팀 색 → CSS ----------
{ const c = CFG.colors || {}, r = document.documentElement.style;
  if (c.main) r.setProperty('--pk', c.main); if (c.sub) r.setProperty('--cy', c.sub); if (c.gold) r.setProperty('--ye', c.gold); }
const COL = { pk: CFG.colors?.main || '#ff2e88', cy: CFG.colors?.sub || '#36e6ff', ye: CFG.colors?.gold || '#ffd23f' };

// ---------- 그림 ----------
// [D7-07] 투수 던지는 동작: 힉스필드 영상(초록 배경) → 연속 그림. [영상 프레임, 아틀라스 x, y, 너비, 높이, 발 기준 x, y] (세트 자세 몸 높이 220px 기준), rel = 공 놓는 프레임
const PV = {
  over: { rel: 84, M: [[0,0,0,69,220,-34.1,-220.0],[18,71,0,69,218,-33.3,-220.0],[20,142,0,69,217,-32.4,-220.0],[22,213,0,69,217,-30.7,-220.0],[24,284,0,72,217,-30.7,-220.0],[26,358,0,75,215,-30.7,-220.0],[28,435,0,76,214,-31.6,-220.0],[30,513,0,83,215,-39.3,-220.0],[32,598,0,84,214,-42.7,-219.1],[34,684,0,86,214,-50.4,-218.3],[36,772,0,88,216,-57.3,-218.3],[38,862,0,87,214,-59.0,-218.3],[40,951,0,71,214,-55.6,-217.4],[42,1024,0,64,214,-57.3,-218.3],[44,1090,0,75,214,-68.4,-218.3],[46,1167,0,85,214,-78.7,-218.3],[48,1254,0,93,214,-87.3,-218.3],[50,1349,0,90,212,-84.7,-217.4],[52,1441,0,78,212,-72.7,-218.3],[54,1521,0,73,212,-67.6,-218.3],[56,1596,0,73,210,-66.7,-216.6],[58,1671,0,71,208,-65.0,-214.0],[60,1744,0,81,204,-74.4,-209.7],[62,1827,0,97,199,-90.7,-204.6],[64,1926,0,110,192,-102.7,-196.0],[66,0,222,112,187,-103.6,-190.8],[68,114,222,114,186,-103.6,-187.4],[70,230,222,125,195,-111.3,-185.7],[72,357,222,119,199,-104.5,-184.0],[74,478,222,100,209,-83.0,-185.7],[76,580,222,66,211,-55.6,-188.3],[78,648,222,84,216,-53.0,-189.1],[80,734,222,101,216,-67.6,-184.0],[82,837,222,87,250,-55.6,-218.3],[84,926,222,100,199,-61.6,-166.8],[86,1028,222,113,196,-68.4,-163.4],[88,1143,222,137,191,-87.3,-159.1],[90,1282,222,162,190,-107.9,-157.4],[92,1446,222,188,190,-131.0,-158.2],[94,1636,222,200,196,-142.2,-164.2],[96,1838,222,203,202,-147.3,-170.3],[98,0,474,198,208,-143.9,-176.3],[100,200,474,176,214,-123.3,-182.3],[102,378,474,143,220,-92.5,-187.4],[104,523,474,97,221,-48.7,-190.8],[106,622,474,104,226,-48.7,-194.3],[108,728,474,123,230,-47.9,-197.7],[110,853,474,129,233,-47.9,-201.1],[112,984,474,120,235,-47.0,-202.8],[114,1106,474,107,237,-46.1,-204.6],[116,1215,474,93,238,-45.3,-205.4]] },
  side: { rel: 98, M: [[0,0,0,69,220,-34.1,-220.0],[18,71,0,69,218,-33.3,-220.0],[20,142,0,69,217,-32.4,-220.0],[22,213,0,69,217,-30.7,-220.0],[24,284,0,72,217,-30.7,-220.0],[26,358,0,75,215,-30.7,-220.0],[28,435,0,76,214,-31.6,-220.0],[30,513,0,83,215,-39.3,-220.0],[32,598,0,84,214,-42.7,-219.1],[34,684,0,86,214,-50.4,-218.3],[36,772,0,88,216,-57.3,-218.3],[38,862,0,87,214,-59.0,-218.3],[40,951,0,71,214,-55.6,-217.4],[42,1024,0,64,214,-57.3,-218.3],[44,1090,0,75,214,-68.4,-218.3],[46,1167,0,85,214,-78.7,-218.3],[48,1254,0,93,214,-87.3,-218.3],[50,1349,0,93,213,-86.4,-217.4],[52,1444,0,90,213,-83.9,-217.4],[54,1536,0,87,214,-81.3,-218.3],[56,1625,0,84,214,-77.9,-218.3],[58,1711,0,80,213,-73.6,-217.4],[60,1793,0,76,214,-69.3,-217.4],[62,1871,0,73,214,-65.0,-217.4],[64,1946,0,72,214,-62.4,-217.4],[66,0,222,73,214,-62.4,-217.4],[68,75,222,77,213,-65.0,-216.6],[70,154,222,85,211,-71.0,-214.9],[72,241,222,93,208,-78.7,-213.1],[74,336,222,105,203,-86.4,-209.7],[76,443,222,112,199,-92.5,-207.1],[78,557,222,118,193,-96.7,-202.8],[80,677,222,127,190,-101.0,-198.6],[82,806,222,136,192,-101.0,-193.4],[84,944,222,147,190,-95.5,-189.1],[86,1093,222,147,187,-83.0,-184.8],[88,1242,222,156,185,-83.9,-182.3],[90,1400,222,154,184,-78.7,-179.7],[92,1556,222,145,176,-69.3,-178.8],[94,1703,222,124,160,-54.7,-178.8],[96,1829,222,143,203,-87.7,-189.6],[98,0,438,169,188,-123.3,-176.7],[100,171,438,99,185,-52.1,-182.3],[102,272,438,104,183,-53.9,-182.3],[104,378,438,117,180,-61.6,-182.3],[106,497,438,130,178,-71.0,-182.3],[108,629,438,137,178,-77.0,-183.1],[110,768,438,140,177,-79.6,-184.0],[112,910,438,138,178,-78.7,-185.7],[114,1050,438,136,178,-75.3,-187.4],[116,1188,438,134,178,-73.6,-189.1],[118,1324,438,131,178,-70.2,-190.0],[120,1457,438,130,178,-69.3,-190.0],[122,1589,438,130,179,-69.3,-190.8],[124,1721,438,130,179,-69.3,-190.8],[126,1853,438,130,179,-69.3,-190.8],[128,0,628,131,179,-70.2,-190.8]] },
  under: { rel: 97, M: [[0,0,0,69,220,-34.1,-220.0],[18,71,0,69,218,-33.3,-220.0],[20,142,0,69,217,-32.4,-220.0],[22,213,0,69,217,-30.7,-220.0],[24,284,0,72,217,-30.7,-220.0],[26,358,0,75,215,-30.7,-220.0],[28,435,0,76,214,-31.6,-220.0],[30,513,0,83,215,-39.3,-220.0],[32,598,0,84,214,-42.7,-219.1],[34,684,0,86,214,-50.4,-218.3],[36,772,0,88,216,-57.3,-218.3],[38,862,0,87,214,-59.0,-218.3],[40,951,0,71,214,-55.6,-217.4],[42,1024,0,64,214,-57.3,-218.3],[44,1090,0,75,214,-68.4,-218.3],[46,1167,0,85,214,-78.7,-218.3],[48,1254,0,93,214,-87.3,-218.3],[50,1349,0,93,213,-86.4,-217.4],[52,1444,0,91,213,-84.7,-217.4],[54,1537,0,87,214,-81.3,-218.3],[56,1626,0,81,214,-75.3,-218.3],[58,1709,0,76,214,-69.3,-217.4],[60,1787,0,71,213,-63.3,-217.4],[62,1860,0,66,213,-58.1,-217.4],[64,1928,0,64,213,-55.6,-217.0],[66,0,222,63,212,-54.7,-216.6],[68,65,222,63,212,-53.9,-216.6],[70,130,222,61,211,-50.4,-215.7],[72,193,222,63,210,-51.3,-214.0],[74,258,222,69,207,-55.6,-210.6],[76,329,222,86,202,-69.3,-205.4],[78,417,222,105,195,-87.3,-198.6],[80,524,222,124,188,-103.6,-191.7],[82,650,222,136,184,-110.5,-184.8],[84,788,222,138,181,-101.0,-178.0],[86,928,222,122,176,-74.4,-170.3],[88,1052,222,106,175,-55.6,-165.1],[90,1160,222,88,176,-56.4,-178.0],[92,1250,222,88,203,-50.4,-181.4],[94,1340,222,112,181,-59.9,-159.1],[96,1454,222,149,172,-92.5,-153.1],[98,1605,222,87,160,-34.1,-144.5],[100,1694,222,109,153,-59.0,-141.1],[102,1805,222,120,152,-69.3,-143.7],[104,1927,222,118,154,-69.3,-148.8],[106,0,436,116,155,-67.6,-151.4],[108,118,436,112,155,-64.1,-153.1],[110,232,436,106,155,-59.9,-154.0],[112,340,436,106,155,-59.9,-154.8],[114,448,436,106,155,-60.7,-154.8],[116,556,436,108,155,-61.6,-155.7],[118,666,436,109,155,-62.4,-155.7],[120,777,436,108,156,-61.6,-156.5],[122,887,436,107,156,-60.7,-156.5],[124,996,436,106,156,-59.9,-156.5],[126,1104,436,105,156,-58.1,-156.5],[128,1211,436,105,157,-58.1,-157.4]] },
};
const PV_BODY = 220, PV_WIND = 1050, PV_FPS = 24 * 1.7; // 와인드업 시간(ms), 팔로스루 재생 속도
for (const k in PV) { const v = PV[k]; v.ri = v.M.findIndex(m => m[0] >= v.rel); }
const SPR = { // 실사 선수 그림(힉스필드) — ax·ay = 발 가운데, body = 몸 높이(px)
  batF: { ax: 148.5, ay: 681.9, body: 600 }, // 홈런 뒤 타구 바라보기 (스윙은 assets/swing.webp 연속 그림)
};
const IMG = {};
const loadImg = (k, src) => new Promise(res => { const i = new Image(); i.onload = () => { IMG[k] = i; res(i); }; i.onerror = () => res(null); i.src = src; });
const BG = MODE === 'c' ? 'diamond' : 'arena';
const ready = Promise.all([
  loadImg('bg_w', `assets/${BG}_w.webp`), loadImg('bg_t', `assets/${BG}_t.webp`),
  ...Object.keys(SPR).map(k => loadImg(k, `assets/${k}.webp?v=2`)), loadImg('swing', 'assets/swing.webp?v=3'), ...Object.keys(PV).map(k => loadImg('pv_' + k, `assets/pv_${k}.webp?v=2`)),
  CFG.mascot?.wow ? loadImg('mWow', CFG.mascot.wow) : 0, CFG.mascot?.cheer ? loadImg('mCheer', CFG.mascot.cheer) : 0,
]);
// 공 그림 (미리 그려 두고 크기만 바꿔 씀)
const BALL = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const gr = x.createRadialGradient(46, 40, 4, 64, 64, 64); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.55, '#f3f1ea'); gr.addColorStop(.9, '#c9c3b2'); gr.addColorStop(1, '#9d978a');
  x.fillStyle = gr; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill();
  x.save(); x.beginPath(); x.arc(64, 64, 60, 0, 7); x.clip();
  x.strokeStyle = '#d42a3c'; x.lineWidth = 5; x.setLineDash([6, 6]);
  x.beginPath(); x.arc(-14, 64, 62, -.8, .8); x.stroke(); x.beginPath(); x.arc(142, 64, 62, Math.PI - .8, Math.PI + .8); x.stroke();
  x.restore(); return c;
})();

// ---------- 화면 크기 ----------
let W = 0, H = 0, DPR = 1, PORT = true, V = null;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; PORT = W / H < 1.05;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  layout(); hcLoad();
}
// 사진 위 위치 (사진 가로·세로 비율 0~1). w = 가로 사진, t = 세로 사진
const SCN = {
  arena: { w: { plate: [.499, .905], mound: [.5, .692], wall: .645, stands: .47 }, t: { plate: [.5, .878], mound: [.5, .74], wall: .672, stands: .58 } },
  diamond: { w: { plate: [.5, .905], mound: [.5, .633], fence: [[.147, .267], [.3, .175], [.5, .14], [.7, .175], [.857, .267]] },
             t: { plate: [.5, .776], mound: [.5, .633], fence: [[.014, .424], [.2, .335], [.5, .302], [.8, .335], [.986, .424]] } },
};
function fit(im, focus, target) { // 화면을 꽉 채우되, focus 점이 target 자리에 오게 (넘치는 쪽은 잘림)
  const s = Math.max(W / im.width, H / im.height), iw = im.width * s, ih = im.height * s;
  const ox = clamp(W * target[0] - focus[0] * iw, W - iw, 0), oy = clamp(H * target[1] - focus[1] * ih, H - ih, 0);
  return { s, ox, oy, iw, ih, P: (u, v) => ({ x: ox + u * iw, y: oy + v * ih }) };
}
function layout() {
  const im = PORT ? IMG.bg_t : IMG.bg_w; if (!im) return;
  const sc = SCN[BG][PORT ? 't' : 'w'];
  const f = fit(im, sc.plate, [.5, MODE === 'b' ? (PORT ? .66 : .7) : (PORT ? .87 : .9)]);
  const md = Math.min(W, H);
  V = { im, f, sc, md, plate: f.P(...sc.plate), mound: f.P(...sc.mound) };
  if (BG === 'arena') { V.wallY = f.P(0, sc.wall).y; V.standY = f.P(0, sc.stands).y; }
  else V.fence = sc.fence.map(p => f.P(...p));
  // 타자·투수 크기
  V.batH = H * (PORT ? .4 : .5) * (MODE === 'b' ? .8 : 1);
  V.pitH = (V.plate.y - V.mound.y) * (PORT ? .55 : .5);
  V.batFoot = { x: V.plate.x - V.batH * (PORT ? .3 : .42), y: V.plate.y + V.batH * .08 };
  V.zone = { x: V.batFoot.x + V.batH * SW_HIT[0], y: V.batFoot.y + V.batH * SW_HIT[1] }; // 영상의 맞는 순간 배트 한가운데
  V.rNear = md * (PORT ? .055 : .05); V.rFar = V.rNear * .09;
  if (MODE === 'c') { V.rBall = md * .016; V.zone = { x: V.plate.x, y: V.plate.y - md * .01 }; }
  if (MODE === 'b') { V.laneY = H * (PORT ? .84 : .85); V.laneH = md * (PORT ? .15 : .13); V.hitX = W * (PORT ? .22 : .28); V.speed = W * (PORT ? .62 : .42);
    V.batFoot = { x: V.hitX - V.batH * .28, y: V.laneY - V.laneH * .5 }; V.zone = { x: V.hitX, y: V.laneY }; }
}
addEventListener('resize', resize);

// ---------- 소리 (효과음은 코드로 만듦: 알루미늄 배트 「깡」, 관중 함성은 사이트 효과음) ----------
let ac = null, master = null, crowdBuf = null, noiseBuf = null;
function audio() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ac = new AC({ latencyHint: 'interactive' }); master = ac.createGain(); master.gain.value = .9; master.connect(ac.destination);
    if (CFG.sfx?.crowd) fetch(CFG.sfx.crowd).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(b => { crowdBuf = b; }).catch(() => {});
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  return ac;
}
function noise() { if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return noiseBuf; }
function env(gn, t, a, peak, d) { gn.gain.setValueAtTime(.0001, t); gn.gain.exponentialRampToValueAtTime(peak, t + a); gn.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
function tone(type, f, t, a, peak, d, f2) { const o = ac.createOscillator(), gn = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + d); env(gn, t, a, peak, d); o.connect(gn).connect(master); o.start(t); o.stop(t + a + d + .05); }
function nz(t, type, freq, q, peak, d, f2) { const n = ac.createBufferSource(), fl = ac.createBiquadFilter(), gn = ac.createGain(); n.buffer = noise(); fl.type = type; fl.frequency.setValueAtTime(freq, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + d); fl.Q.value = q; env(gn, t, .003, peak, d); n.connect(fl).connect(gn).connect(master); n.start(t); n.stop(t + d + .05); }
const SFX = {
  crack(p = 1) { if (!audio()) return; const t = ac.currentTime; nz(t, 'highpass', 1600, .7, .9 * p, .07); tone('triangle', 520, t, .002, .5 * p, .1, 150); tone('sine', 1840, t, .001, .22 * p, .45); tone('sine', 2710, t, .001, .1 * p, .3); tone('sine', 3620, t, .001, .05 * p, .2); },
  whoosh() { if (!audio()) return; const t = ac.currentTime; nz(t, 'bandpass', 500, 1.2, .35, .26, 1800); },
  mitt() { if (!audio()) return; const t = ac.currentTime; nz(t, 'lowpass', 700, .8, .7, .07); tone('sine', 110, t, .002, .5, .09, 60); },
  coin() { if (!audio()) return; const t = ac.currentTime; tone('square', 988, t, .002, .09, .07); tone('square', 1319, t + .075, .002, .09, .32); },
  tick(hi) { if (!audio()) return; tone('square', hi ? 1320 : 880, ac.currentTime, .002, .07, .08); },
  fanfare(big) { if (!audio()) return; const t = ac.currentTime + .05, n = big ? [523, 659, 784, 1047, 1319] : [523, 659, 784, 1047]; n.forEach((f, i) => tone('square', f, t + i * .075, .003, .055, .12)); tone('square', n[n.length - 1], t + n.length * .075, .003, .06, .45); tone('triangle', n[n.length - 1] / 2, t + n.length * .075, .003, .12, .5); },
  out() { if (!audio()) return; const t = ac.currentTime; tone('square', 392, t, .003, .06, .12); tone('square', 262, t + .13, .003, .06, .3); },
  crowd(v = 1) {
    if (!audio()) return; const t = ac.currentTime;
    if (crowdBuf) { const s = ac.createBufferSource(), gn = ac.createGain(); s.buffer = crowdBuf; gn.gain.setValueAtTime(.0001, t); gn.gain.exponentialRampToValueAtTime(.75 * v, t + .15); gn.gain.setValueAtTime(.75 * v, t + 1.4); gn.gain.exponentialRampToValueAtTime(.0001, t + 3); s.connect(gn).connect(master); s.start(t); s.stop(t + 3.1); }
    else nz(t, 'bandpass', 900, .5, .35 * v, 1.8);
  },
};
const vib = ms => { if (opt.vib && navigator.vibrate) try { navigator.vibrate(ms); } catch {} };

// ---------- 배경 응원가 (A·C: 그냥 흘려 틀기 / B: 박자 맞춰 정확히) ----------
let songIds = null;
async function songList() { if (songIds) return songIds; try { songIds = await (await fetch(CFG.music.index)).json(); } catch { songIds = []; } return songIds; }
const metaCache = {};
async function songMeta(id) { if (metaCache[id]) return metaCache[id]; try { const m = await (await fetch(CFG.music.meta(id))).json(); m.id = id; metaCache[id] = m; return m; } catch { return null; } }
let bgmEl = null;
async function bgmStart() {
  if (!opt.bgm || !CFG.music) return;
  const ids = (await songList()).filter(i => /_entry$|_long$/.test(i)); if (!ids.length) return;
  const m = await songMeta(pick(ids)); if (!m?.audioUrl) return;
  bgmEl = new Audio(m.audioUrl); bgmEl.loop = true; bgmEl.volume = .32; bgmEl.preload = 'auto';
  bgmEl.addEventListener('loadedmetadata', () => { try { bgmEl.currentTime = Math.max(0, (m.highlightStartSec || 30) - 8); } catch {} }, { once: true });
  bgmEl.play().then(() => { if (S.on) text(`♪ ${m.title}`, W / 2, H * .2, { size: .36, c1: '#fff', c2: '#0000', dur: 3200, rise: 0, sub: `${m.player} 응원가` }); }).catch(() => {});
}
function bgmStop() { if (bgmEl) { bgmEl.pause(); bgmEl.src = ''; bgmEl = null; } }
function bgmDuck(v) { if (bgmEl) bgmEl.volume = v; }

// ---------- 설정 ----------
const opt = { diff: QS.get('diff') || 'hard', bgm: store.get('bgm', true), vib: store.get('vib', true), song: store.get('song', null) };
const OUTS = 3; // [D7-05] 3스트라이크 = 아웃 = 경기 끝 (하코 12-03, 처음엔 아웃 10개). 화면엔 스트라이크 3칸
const WIN = { easy: { P: 60, G: 110, O: 170, F: 260 }, normal: { P: 45, G: 85, O: 135, F: 220 }, hard: { P: 35, G: 65, O: 105, F: 180 } }; // ms: 퍼펙트·그레이트·굿·파울
const SPEED = { easy: 1.3, normal: 1, hard: .8 };
// [D7-06] 메이저리그 구종 — v: 구속(km/h, 메이저 평균), bx·by: 꺾이는 양(+bx = 투수 글러브 쪽), ex: 클수록 늦게 꺾임, hump: 처음에 떠오름, wob: 너클 흔들림, spin: 공 회전
const PITCH = {
  four:    { ko: '포심', v: 152, bx: 0, by: -.015, ex: 1.6, spin: 1.3 },
  two:     { ko: '투심', v: 149, bx: -.055, by: .03, ex: 2.3, spin: 1.2 },
  sinker:  { ko: '싱커', v: 148, bx: -.045, by: .075, ex: 2.4, spin: 1.2 },
  cutter:  { ko: '커터', v: 145, bx: .045, by: .01, ex: 3.2, spin: 1.2 },
  slider:  { ko: '슬라이더', v: 138, bx: .1, by: .045, ex: 2.8, spin: 1.1 },
  curve:   { ko: '커브', v: 127, bx: .045, by: .15, ex: 2, hump: .05, spin: .9 },
  kcurve:  { ko: '너클커브', v: 132, bx: .035, by: .17, ex: 3.3, hump: .035, spin: 1 },
  change:  { ko: '체인지업', v: 136, bx: -.035, by: .07, ex: 2.6, spin: .7 },
  cchange: { ko: '서클체인지업', v: 134, bx: -.075, by: .075, ex: 2.6, spin: .7 },
  fork:    { ko: '포크', v: 136, bx: 0, by: .16, ex: 3.6, spin: .35 },
  knuckle: { ko: '너클볼', v: 120, bx: 0, by: .04, ex: 2, wob: .045, spin: .06 },
  eephus:  { ko: '아리랑볼', v: 88, bx: 0, by: -.02, ex: 1, lob: true, spin: .5 },
};
// 투수 — pv: 던지는 영상 연속 그림(오버스로·사이드암·언더핸드), rx·ry: 공을 놓는 손 위치(발 기준, 몸 높이 = 1), velo: 구속 배율, lefty: 좌우 뒤집기, arm: 팔 각도에 따른 꺾임 보정(가로·세로)
const PITCHERS = {
  rOver: { ko: '우완 오버스로', pv: 'over', rx: -.15, ry: .84, velo: 1, arm: [1, 1], mix: { four: 4, two: 2, slider: 2, curve: 2, change: 2, fork: 1 } },
  lOver: { ko: '좌완 오버스로', pv: 'over', rx: -.15, ry: .84, velo: .98, lefty: true, arm: [1, 1], mix: { four: 4, cutter: 2, curve: 2, kcurve: 1, cchange: 3, slider: 1 } },
  fire:  { ko: '우완 파이어볼러', pv: 'over', rx: -.15, ry: .86, velo: 1.06, arm: [.9, 1.1], mix: { four: 6, slider: 3, fork: 2, kcurve: 1 } },
  side:  { ko: '우완 사이드암', pv: 'side', rx: -.32, ry: .7, velo: .95, arm: [1.5, .7], mix: { two: 3, sinker: 3, slider: 3, change: 1, four: 2 } },
  lSide: { ko: '좌완 사이드암', pv: 'side', rx: -.32, ry: .7, velo: .93, lefty: true, arm: [1.5, .7], mix: { sinker: 3, slider: 3, cchange: 2, four: 2 } },
  under: { ko: '우완 언더핸드', pv: 'under', rx: -.29, ry: .23, velo: .86, rise: .06, arm: [1.2, .6], mix: { four: 3, sinker: 3, curve: 2, change: 2 } },
  knuck: { ko: '너클볼러', pv: 'over', rx: -.15, ry: .82, velo: .9, arm: [1, 1], mix: { knuckle: 6, four: 2, curve: 1 } },
};
// 난이도 시안(시안 비교용 ?dz=a|b|c, 기본 c) — win: 판정 구간 배율, spread: 구종 사이 속도 차이 배율, brk: 꺾임 배율, jit: 같은 구종 속도 흔들림, roster: 나오는 투수
const DZ_SET = {
  a: { ko: 'A 판정 섬세하게', easy: { win: .85, spread: .45, brk: .7, jit: 0 }, normal: { win: .68, spread: .5, brk: .8, jit: 0 }, hard: { win: .52, spread: .55, brk: .9, jit: .01 } },
  b: { ko: 'B 속도·변화 크게', easy: { win: 1, spread: 1.1, brk: 1.1, jit: .02 }, normal: { win: 1, spread: 1.55, brk: 1.4, jit: .04 }, hard: { win: 1, spread: 1.9, brk: 1.7, jit: .06 } },
  c: { ko: 'C 섞은 안', easy: { win: 1, spread: .75, brk: .85, jit: .01 }, normal: { win: .85, spread: 1.15, brk: 1.15, jit: .025 }, hard: { win: .72, spread: 1.45, brk: 1.35, jit: .04 } },
};
const DZ = DZ_SET[QS.get('dz')] ? QS.get('dz') : (CFG.dz || 'c');
const ROSTER = { easy: ['rOver', 'lOver', 'side'], normal: ['rOver', 'lOver', 'fire', 'side', 'under'], hard: ['rOver', 'lOver', 'fire', 'side', 'lSide', 'under', 'knuck'] };
const EASY_OK = { four: 1, two: 1, sinker: 1, change: 1, curve: 1, slider: 1, eephus: 1 }; // 쉬움에 나오는 구종
const PIT_EVERY = 3; // 공 3개마다 투수 교체
// [D7-10] 원 안 터치 · 공 위치 여러 곳 · 볼 · 실투 (하코 12-04) — 시안 ?tz=a 도착 지점 원 / b 공 따라가는 원 / c 정타 원(가운데일수록 멀리), off = 예전(아무 데나 톡, 공은 가운데만)
//   기본값은 config.js 의 tz (없으면 off). 볼은 안 치면 「볼」, 4개면 볼넷 → 스트라이크 1개 지움. 실투 = 한가운데로 밋밋하게 들어오는 공.
const TZ = ['a', 'b', 'c', 'off'].includes(QS.get('tz')) ? QS.get('tz') : (CFG.tz || 'off'); // 대연초 = b (12-04 하코 선택)
const LOC = MODE === 'a' && TZ !== 'off';
const BALLS = 4;
// 오늘의 투구: 같은 날(한국 날짜)엔 누구나 n번째 공이 똑같음 → 팀 순위 공정. 자정에 바뀜. 연습·자동 플레이는 제외
const DAY = (() => { const d = new Date(Date.now() + 9 * 3600e3); return d.getUTCFullYear() * 1e4 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); })();
function seeded(n) { let a = (VS ? VS.seed : DU ? DU.seed : DAY) * 1000 + n; a = Math.imul(a ^ a >>> 16, 0x85ebca6b); a = Math.imul(a ^ a >>> 13, 0xc2b2ae35); a ^= a >>> 16; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const ZW = 3.1, ZH = 3.8; // 스트라이크 존 반 너비·반 높이 (공 반지름 단위, drawZone 과 같음)
function pickLoc(R, first) { // 공이 들어올 자리 (존 가운데 기준, 공 반지름 단위)
  const r = R(), u = (a, b) => a + R() * (b - a), i3 = () => Math.min(2, Math.floor(R() * 3)) - 1;
  if (first) return { loc: 'str', aim: [u(-1, 1), u(-1.2, 1.2)] };
  if (r < .12) return { loc: 'mis', aim: [u(-.6, .6), u(-.7, .7)] }; // 실투: 한가운데
  if (r < .42) { const side = Math.floor(R() * 4), o = u(1.6, 3); // 볼: 존 밖으로 공 1.6~3개
    return { loc: 'ball', aim: side < 2 ? [(side ? 1 : -1) * (ZW + o), u(-ZH, ZH)] : [u(-ZW, ZW), (side === 2 ? -1 : 1) * (ZH + o)] }; }
  return { loc: 'str', aim: [i3() * ZW * .66 + u(-.6, .6), i3() * ZH * .66 + u(-.7, .7)] }; // 스트라이크: 9칸 중 한 곳
}
function dzv() { return DZ_SET[DZ][S.tut ? 'easy' : opt.diff]; }
function pickW(o, R = Math.random) { let sum = 0; for (const k in o) sum += o[k]; let r = R() * sum; for (const k in o) { r -= o[k]; if (r <= 0) return k; } return Object.keys(o)[0]; }
function pickPitch(pt, lv, R) {
  const m = { ...PITCHERS[pt].mix };
  if (lv === 'easy') { for (const k in m) if (!EASY_OK[k]) delete m[k]; m.four = (m.four || 0) + 3; m.eephus = 1; }
  if (lv === 'normal' && pt !== 'knuck') m.eephus = .5;
  return pickW(m, R);
}

// ---------- 게임 상태 ----------
const S = { on: false, paused: false };
let DU = null; // [D32-04] 투수 vs 타자 중이면 { ses, seed, half, n, role: 'bat'|'pit', h: 볼카운트, P: [두 사람] } — 아니면 null
let VS = null; // [D32-02] 친구랑 대결 중이면 { ses, seed, n, P: { id: { name, score, hr, n, done, left, me } } } — 아니면 null
const FX = []; // 글자·불꽃·파편
const fireworks = [];
let DT = 1, lastFrame = 0;
let flash = 0, shake = 0, cam = { z: 1, x: 0, y: 0, tz: 1, tx: 0, ty: 0 };

function newGame() {
  Object.assign(S, { on: true, paused: false, t0: now(), score: 0, hr: 0, hits: 0, outs: 0, combo: 0, maxCombo: 0, fever: false, longest: 0, total: 0, pitches: 0, pt: null, ptNew: 0,
    phase: 'intro', phaseT: now(), balls: 0, ball: null, swing: null, hit: null, spray: [], judge: { P: 0, G: 0, O: 0, M: 0 }, bgmTitle: '', ended: false, charge: null, rec: null });
  FX.length = 0; fireworks.length = 0; cam = { z: 1, x: 0, y: 0, tz: 1, tx: 0, ty: 0 };
  $('hud').hidden = false; $('hComboBox').hidden = MODE !== 'b' && false; hudOuts(); hud();
  $('pitchInfo').hidden = true; $('gauge').hidden = MODE !== 'c'; $('lyric').hidden = MODE !== 'b'; $('prog').hidden = MODE !== 'b';
  $('hOutL').textContent = DU ? 'COUNT' : VS ? 'PITCH' : MODE === 'b' ? 'LIFE' : 'STRIKE';
  hint(MODE === 'a' ? (LOC ? '공이 들어오는 동그라미 안을 딱 맞게 톡! 볼은 참기' : '공이 동그라미에 딱 맞을 때 화면을 톡!') : MODE === 'c' ? '꾹 눌러 힘을 모으고, 공이 오면 손을 떼세요' : '공이 동그라미에 닿을 때 화면을 톡!');
  text('PLAY BALL!', W / 2, H * .42, { size: 1.1, c1: '#fff', c2: COL.cy, dur: 1300 });
  SFX.tick(); setTimeout(() => SFX.tick(true), 500);
}
function hint(s) { const h = $('hint'); if (!s) { h.hidden = true; return; } h.textContent = s; h.hidden = false; }
function hudOuts() {
  const o = $('hOuts');
  if (DU) { const h = DU.h, dots = (n, v, c) => Array.from({ length: n }, (_, i) => `<i class="${c}${i < v ? ' on' : ''}"></i>`).join(''); o.innerHTML = `<u>B</u>${dots(BALLS - 1, h.b, 'b')}<u>S</u>${dots(2, h.s, '')}<span class="sep"></span><em>타석 ${Math.min(h.ab + 1, DU_AB)}/${DU_AB}</em>`; return; }
  if (VS) { o.innerHTML = `<b style="font-size:16px">${Math.min(S.pitches, VS.n)}/${VS.n}</b>`; return; }
  if (MODE === 'b') { o.innerHTML = `<b style="font-size:16px">${Math.round(S.life ?? 100)}</b>`; return; }
  o.innerHTML = Array.from({ length: OUTS }, (_, i) => `<i class="${i < S.outs ? 'on' : ''}"></i>`).join('') + (LOC && !S.tut ? '<span class="sep"></span>' + Array.from({ length: BALLS - 1 }, (_, i) => `<i class="b${i < (S.balls || 0) ? ' on' : ''}"></i>`).join('') : '');
}
function hud() {
  $('hScore').textContent = fmt(S.score); $('hHr').textContent = MODE === 'b' ? fmt(S.judge.P) : S.hr; $('hCombo').textContent = S.combo;
}

// ---------- 효과 ----------
function text(s, x, y, o = {}) { if (o.tag) for (let i = FX.length - 1; i >= 0; i--) if (FX[i].tag === o.tag) FX.splice(i, 1); FX.push({ tag: o.tag, k: 'text', s, x, y, t0: now(), dur: o.dur || 1100, size: o.size || 1, c1: o.c1 || '#fff', c2: o.c2 || COL.pk, sub: o.sub, rise: o.rise ?? 30 }); }
function burst(x, y, n, colors, sp = 1, life = 1100, grav = .25, tw = false) {
  if (FX.length > 900) n = Math.min(n, 12);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = (tw ? .85 + Math.random() * .15 : Math.random() * .7 + .3) * sp * V.md * .0065;
    FX.push({ k: 'spark', x, y, px: x, py: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t0: now(), dur: life * rnd(.6, 1), c: pick(colors), r: V.md * rnd(.003, .006), grav, tw }); }
}
function firework(x, y, big) {
  const pal = pick([[COL.ye, '#fff6c2', '#ffb347'], [COL.pk, '#ffc2e0', '#fff'], [COL.cy, '#c8f7ff', '#fff'], ['#8dff7a', '#fff', COL.ye]]);
  fireworks.push({ x, y, sy: y + H * .35, t0: now(), boom: false, pal, big });
}
function popMascot(kind) { // 팀 캐릭터가 화면 구석에서 쏙
  const im = kind === 'wow' ? IMG.mWow : IMG.mCheer; if (!im) return;
  FX.push({ k: 'mascot', im, t0: now(), dur: 1700 });
}

// ---------- 입력 ----------
let downAt = 0;
function onDown(e) {
  if (!S.on || S.paused || S.ended) return;
  if (e.target.closest && e.target.closest('button,a,input,label')) return;
  if (DU && DU.role === 'pit') return; // 투수는 방망이를 휘두르지 않음
  e.preventDefault && e.preventDefault(); audio();
  const t = e.timeStamp && e.timeStamp > 1e3 ? e.timeStamp : now();
  if (S.phase === 'hit' && S.hit?.cine && !S.hit.landed) return cineSkip(S.hit, t); // [D7-08] 홈런 장면 톡 → 건너뛰기
  if (MODE === 'c') return chargeStart(t);
  swing(t, e.clientX != null ? { x: e.clientX, y: e.clientY } : lastPtr);
}
let lastPtr = null; addEventListener('pointermove', e => { if (e.pointerType === 'mouse') lastPtr = { x: e.clientX, y: e.clientY }; }); // PC: 스페이스 바는 마우스가 있는 자리로
function onUp(e) {
  if (!S.on || S.paused || MODE !== 'c' || !S.charge) return;
  swing(e.timeStamp && e.timeStamp > 1e3 ? e.timeStamp : now());
}
addEventListener('pointerdown', onDown, { passive: false });
addEventListener('pointerup', onUp); addEventListener('pointercancel', onUp);
addEventListener('keydown', e => {
  if (e.repeat) return;
  if (e.code === 'Space' || e.code === 'Enter') { if (!S.on && $('title').classList.contains('on')) return $('tStart').click(); onDown({ timeStamp: e.timeStamp, target: document.body }); e.preventDefault(); }
  if (e.code === 'Escape' && S.on) pause(true);
});
addEventListener('keyup', e => { if (e.code === 'Space' || e.code === 'Enter') onUp({ timeStamp: e.timeStamp }); });
addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden && S.on && !S.ended) pause(true); });

function chargeStart(t) { if (S.charge || S.swing) return; S.charge = { t0: t }; }
const CHARGE_MS = 650;
function chargePow(t) { return S.charge ? clamp((t - S.charge.t0) / CHARGE_MS, 0, 1) : 0; }

// ---------- 공통 판정 ----------
function judgeMs(d, w) { const a = Math.abs(d); return a <= w.P ? 'P' : a <= w.G ? 'G' : a <= w.O ? 'O' : a <= w.F ? 'F' : 'M'; }
function earlyLate(d) { const a = Math.abs(d); if (a < 18) return '딱 맞음!'; return d < 0 ? `조금 빨라요 ${Math.round(a)}ms` : `조금 늦어요 ${Math.round(a)}ms`; }

// ================= A·C: 투구 → 타격 =================
function nextPitch() {
  S.pitches++; if (VS) hudOuts(); const lv = opt.diff, z = dzv();
  const R = VS || (LOC && !S.tut && !AUTO) ? seeded(S.pitches) : Math.random, rr = (a, b) => a + R() * (b - a); // [D7-10] 오늘의 투구
  if (S.tut || !S.pt) S.pt = 'rOver';
  else if ((S.pitches - 1) % PIT_EVERY === 0 && S.pitches > 1) { const RS = ROSTER[lv].filter(k => k !== S.pt); S.pt = RS[Math.floor(R() * RS.length)]; S.ptNew = now(); } // 투수 교체
  const P = PITCHERS[S.pt];
  const k = S.tut || S.pitches <= 2 ? 'four' : pickPitch(S.pt, lv, R);
  const ramp = S.tut ? 1 : Math.max(.8, 1 - Math.floor(S.pitches / 6) * .035);
  const gold = !S.tut && S.pitches % 6 === 0; // 6번째 공마다 골든볼 (홈런이면 점수 2배 + 스트라이크 1개 지움)
  const L = LOC ? pickLoc(R, S.tut || S.pitches <= 2 || gold) : { loc: 'str', aim: [rr(-.025, .025), rr(-.02, .02)] }; // 골든볼은 늘 스트라이크
  // 구속 → 걸리는 시간: 포심 152km/h = 기준 0.95초(보통). 구종 사이 차이는 spread 로 키우거나 줄임
  const rel = PITCH.four.v / (PITCH[k].v * P.velo), jit = 1 + (R() * 2 - 1) * z.jit;
  const T = .95 * (1 + (rel - 1) * (PITCH[k].lob ? 1 : z.spread)) * jit * (S.tut ? 1.45 : SPEED[lv]) * ramp * 1000 * (L.loc === 'mis' ? 1.06 : 1); // 연습은 아주 느린 직구 · 실투는 살짝 느림
  const kmh = Math.round(PITCH[k].v * P.velo * (2 - jit) * (L.loc === 'mis' ? .96 : 1) + rr(-1.5, 1.5));
  S.ball = { k, pt: S.pt, T, kmh, rel: 0, arrive: 0, spin: 0, seed: rr(0, 6.28), aim: L.aim, loc: L.loc, gold };
  if (S.swing) { const p = batPose(now()), k = p[2] >= .5 && p[1] != null ? p[1] : p[0]; S.rec = k === SWF.idle ? null : { k, t: now() }; } // 스윙 끝 자세 → 타격 자세로 스르륵
  S.phase = 'wait'; S.phaseT = now(); S.waitMs = rr(450, 950) + (S.ptNew && now() - S.ptNew < 50 ? 900 : 0); S.swing = null; S.hit = null; S.charge = null;
  if (S.ptNew && now() - S.ptNew < 50) text('투수 교체!', W / 2, H * .3, { size: .55, c1: '#fff', c2: COL.cy, dur: 1500, sub: P.ko, rise: 0 });
}
function releaseBall() {
  const b = S.ball; b.rel = now(); b.arrive = b.rel + b.T; S.phase = 'flight'; S.phaseT = now();
  const pi = $('pitchInfo'); pi.innerHTML = `<b>${b.kmh}km/h</b>${b.gold ? '★ 골든볼 · ' : ''}${PITCH[b.k].ko}<small>${PITCHERS[b.pt].ko}</small>`; pi.hidden = !!S.tut || !!(DU && DU.role === 'bat'); if (b.gold) SFX.tick(true); // 대결의 타자에게는 구종을 미리 알려 주지 않음
  if (AUTO && !(DU && DU.role === 'pit')) { const err = rnd(-25, 25); if (MODE === 'c') setTimeout(() => chargeStart(b.arrive - 700 + err), Math.max(0, b.T - 700));
    if (!(LOC && b.loc === 'ball' && Math.random() < .75)) setTimeout(() => { const e = ballPosA(LOC && TZ === 'b' ? clamp((b.arrive + err - b.rel) / b.T, 0, 1.02) : 1), q = Math.max(V.rNear * 1.25, 24) * rnd(0, .8), a = rnd(0, 6.28); swing(b.arrive + err, { x: e.x + Math.cos(a) * q, y: e.y + Math.sin(a) * q, world: true }); }, b.T + err); }
}
function tapTarget(t) { // [D7-10] 맞혀야 할 동그라미: a·c = 공이 도착할 자리, b = 지금 공 자리
  const b = S.ball; return ballPosA(TZ === 'b' ? clamp((t - b.rel) / b.T, 0, 1.02) : 1);
}
const ringR = () => Math.max(V.rNear * 1.25, 24); // 동그라미 반지름(px) — 손가락으로 누를 수 있게 최소 24px
function toWorld(pos) { return pos.world ? pos : { x: (pos.x - W / 2 - cam.x) / cam.z + W / 2, y: (pos.y - H / 2 - cam.y) / cam.z + H / 2 }; }
function swing(t, pos) {
  if (MODE === 'b') return rhythmTap(t);
  if (S.swing) return;
  const pow = MODE === 'c' ? Math.max(.12, chargePow(t)) : 1; S.charge = null;
  { const p = batPose(t); S.swing = { t, pow, from: p[2] >= .5 && p[1] != null ? p[1] : p[0] }; S.rec = null; } SFX.whoosh();
  if (S.phase !== 'flight') { S.swing.dry = true; return; } // 공 오기 전 헛스윙 = 연습 스윙(벌칙 없음)
  const b = S.ball, d = t - b.arrive;
  const w = { ...WIN[S.tut ? 'easy' : opt.diff] }; { const m = S.tut ? 1 : dzv().win; for (const k in w) w[k] *= m; } // [D7-06] 난이도 시안별 판정 구간
  if (MODE === 'c') { const m = lerp(1.4, .85, pow); for (const k in w) w[k] *= m; }
  let j = judgeMs(d, w), q = null;
  if (LOC && j !== 'M') { // [D7-10] 동그라미 안을 눌렀나
    const wp = pos ? toWorld(pos) : null, e = tapTarget(t), Rr = ringR() * 1.35, dd = wp ? Math.hypot(wp.x - e.x, wp.y - e.y) / Rr : 9;
    if (wp) FX.push({ k: 'ring', x: wp.x, y: wp.y, t0: now(), dur: 280, c: dd <= 1 ? COL.ye : '#ff5c7a' });
    if (dd > 1.7) { S.swing.miss = true; S.swing.d = d; S.swing.off = true; if (DU) duSw(0); return; } // 동그라미 밖 → 헛스윙
    if (dd > 1) j = 'F'; // 동그라미 가장자리 밖 → 빗맞아 파울
    else if (TZ === 'c') q = dd < .45 ? { m: 1.04, tag: '정타!' } : { m: lerp(1, .74, (dd - .45) / .55), tag: dd > .8 ? '빗맞음' : '' }; // 가운데일수록 멀리
  }
  if (j === 'M') { S.swing.miss = true; S.swing.d = d; if (LOC && pos) { const wp = toWorld(pos); FX.push({ k: 'ring', x: wp.x, y: wp.y, t0: now(), dur: 280, c: '#ff5c7a' }); } if (DU) duSw(0); return; } // 헛스윙 → 공이 지나가면 스트라이크
  b.hitAt = t; contact(j, d, w, pow, q);
}
function contact(j, d, w, pow, q, fix) { // fix = 대결에서 투수 폰이 타자 폰의 결과(거리·방향)를 그대로 따라 그릴 때
  const b = S.ball; S.phase = 'hit'; S.phaseT = now();
  const dir = fix ? 0 : clamp(d / w.O, -1.3, 1.3); // 빠르면 왼쪽(당겨치기), 늦으면 오른쪽
  let dist, ang;
  if (fix) { dist = fix.dist; ang = fix.ang; }
  else if (j === 'F') { ang = Math.sign(d || 1) * rnd(50, 62); dist = rnd(45, 80); }
  else { ang = clamp(dir * 38 + rnd(-5, 5), -44, 44); dist = j === 'P' ? rnd(128, 142) : j === 'G' ? rnd(110, 126) : rnd(70, 96); }
  if (!fix) {
  if (MODE === 'c') dist *= lerp(.62, 1.12, pow);
  if (S.fever && j !== 'F') dist *= 1.06;
  if (j !== 'F' && q) dist *= q.m;
  if (j !== 'F' && b.loc === 'ball') dist *= DU ? .7 : .9; // 나쁜 공을 치면 덜 날아감 (대결에서는 더 — 투수의 유인구가 통하게)
  if (j !== 'F' && b.loc === 'mis') dist += 6; // 실투는 놓치지 말 것
  }
  const fenceD = 98 + 24 * Math.cos(ang * Math.PI / 90); // 파울라인 98m, 가운데 122m
  const res = j === 'F' ? 'foul' : dist > fenceD ? 'hr' : 'hitOK';
  // 손맛: 톡 → (배트가 돌아 나오는 56ms) → 맞는 순간 멈칫(hit-stop) → 공이 튀어 나감
  const tap = S.swing.t, lead = MODE === 'a' ? SWING.lead : 0, stop = MODE !== 'a' || RM ? 0 : j === 'P' ? 110 : res === 'hr' ? 85 : j === 'F' ? 30 : 55;
  let from = { ...V.zone };
  if (MODE === 'a') { const p = ballPosA(clamp((tap + lead - b.rel) / b.T, 0, 1.02)), E = LOC ? ballPosA(1) : V.zone; from = { x: lerp(p.x, E.x, .35), y: lerp(p.y, E.y, .35), r: p.r }; }
  if (q && q.tag) text(q.tag, from.x, from.y - V.rNear * 2.6, { size: .45, c1: q.tag === '정타!' ? COL.ye : '#fff', c2: q.tag === '정타!' ? COL.pk : '#8aa0ff', dur: 800, rise: 20 });
  S.swing.stop = stop;
  S.hit = { j, d, dist, ang, res, impact: tap + lead, t0: tap + lead + stop, stop, fenceD, from, trail: [] };
  S.phaseT = S.hit.t0;
  if (res === 'hr') S.hit.cine = cineNew(S.hit);
  S.judge[j === 'F' ? 'M' : j]++;
  SFX.crack(res === 'hr' ? 1 : .7);
  S.hit.gold = b.gold; S.hit.mis = b.loc === 'mis';
  bgmDuck(.12);
  const sub = earlyLate(d);
  if (res === 'foul' && S.tut) { tutCoach('파울! ' + (d < 0 ? '조금 빨랐어요. 공을 조금 더 기다려요' : '조금 늦었어요. 동그라미가 작아지면 바로 톡'), 'warn'); text('FOUL', V.zone.x, V.zone.y - V.md * .12, { c1: '#fff', c2: '#8aa0ff' }); }
  else if (res === 'foul') { text('FOUL', V.zone.x, V.zone.y - V.md * .12, { c1: '#fff', c2: '#8aa0ff', sub: `파울 · ${sub}` }); S.combo = 0; }
  // 결과 글자·점수는 공이 떨어질 때(landHit)
  hud(); if (DU && !fix) duSw(1);
}
function impactFX() { // 배트 그림이 공에 닿는 바로 그 순간: 번쩍·흔들림·진동·파편
  const h = S.hit; h.fx = true; const x = h.from.x, y = h.from.y;
  vib(h.res === 'hr' ? [25, 30, 45] : 15);
  if (h.j === 'P') { flash = 1; shake = 13; } else if (h.res === 'hr') shake = 8; else shake = Math.max(shake, h.j === 'F' ? 2 : 4);
  if (!RM) cam.z += h.j === 'P' ? .05 : h.res === 'hr' ? .035 : .015; // 화면이 순간 쿵 하고 당겨짐
  burst(x, y, h.j === 'P' ? 26 : 12, ['#fff', COL.ye, COL.cy], 1.3, 420, .1); FX.push({ k: 'ring', x, y, t0: now(), dur: 320, c: '#fff' });
}
function landHit() {
  const h = S.hit; if (h.landed) return; h.landed = true;
  if (S.tut) return tutHit(h);
  const lx = h.land?.x ?? W / 2, ly = h.land?.y ?? H * .4;
  if (h.res === 'hr') {
    S.hr++; S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo); S.longest = Math.max(S.longest, h.dist); S.total += h.dist;
    if (S.combo >= 3 && !S.fever) { S.fever = true; text('FEVER!', W / 2, H * .3, { size: 1.2, c1: COL.ye, c2: COL.pk, dur: 1500, sub: '연속 홈런! 점수 1.5배' }); }
    const pts = h.dist * 10 * (1 + Math.min(S.combo - 1, 10) * .1) * (S.fever ? 1.5 : 1) * (h.gold ? 2 : 1);
    S.score += pts;
    if (h.gold) { if (S.outs > 0) { S.outs--; hudOuts(); } text('GOLDEN BALL!', W / 2, H * .36 - V.md * .16, { size: .55, c1: '#fff6c2', c2: '#ffb300', dur: 1700, sub: VS ? '점수 2배!' : '점수 2배 · 스트라이크 1개 지움', rise: 0 }); }
    const big = h.dist >= 135;
    if (MODE === 'a') for (let i = 0; i < (big ? 70 : 40); i++) FX.push({ k: 'bulb', x: rnd(0, W), y: rnd(V.standY - H * .09, V.wallY - H * .01), t0: now() + rnd(0, 1500), dur: 170, r: V.md * rnd(.004, .009) }); // 관중석 카메라 플래시
    text(big ? 'BIG HOMERUN!' : 'HOMERUN!', W / 2, H * .36, { size: big ? 1.15 : 1, c1: COL.ye, c2: COL.pk, dur: 1700, sub: `${Math.round(h.dist)}m · +${fmt(pts)}` });
    for (let i = 0; i < (big ? 5 : 3); i++) setTimeout(() => firework(lx + rnd(-.25, .25) * W, ly - rnd(.05, .25) * H, big), i * 230);
    burst(lx, ly, 40, [COL.ye, '#fff', COL.pk], 1.2);
    SFX.fanfare(big); SFX.crowd(big ? 1 : .8); popMascot(big ? 'wow' : 'cheer');
  } else if (h.res === 'hitOK') {
    S.hits++; S.combo = 0; S.fever = false; S.score += 300;
    text('HIT!', lx, ly - V.md * .08, { c1: '#fff', c2: COL.cy, sub: `안타 · ${Math.round(h.dist)}m · ${earlyLate(h.d)}` });
    SFX.crowd(.35);
  }
  if (h.res !== 'foul') S.spray.push({ x: h.landU, y: h.landV, r: h.res, d: h.dist, ang: h.ang });
  if (h.res === 'hr' && (h.j !== 'P' || h.mis)) text(h.mis ? '실투를 놓치지 않았어요!' : earlyLate(h.d), W / 2, H * .36 + V.md * .2, { size: .42, c1: '#fff', c2: '#0000', dur: 1400, rise: 0 });
  hud(); vsSend(); if (DU) duLanded(h);
}
function callBall() { // [D7-10] 볼을 잘 골라냄
  if (DU) return duBall();
  S.balls = (S.balls || 0) + 1; SFX.mitt(); hudOuts();
  if (S.balls >= BALLS) { S.balls = 0; const had = S.outs > 0; if (had) S.outs--; else S.score += 200; hudOuts(); hud(); SFX.tick(true);
    text('볼넷!', W / 2, H * .4, { c1: '#fff', c2: '#2ee07a', sub: had ? '잘 골라냈어요 · 스트라이크 1개 지움' : '잘 골라냈어요 · +200', size: .9 }); vsSend(); return; }
  text('BALL', W / 2, H * .4, { c1: '#fff', c2: '#2ee07a', sub: `잘 참았어요 · ${S.balls}볼`, size: .8 });
  vsSend();
}
function strikeOut(kind) {
  if (S.tut) return tutMiss(kind);
  if (VS) return vsStrike(kind);
  if (DU) return duStrike(kind);
  S.outs++; S.combo = 0; S.fever = false; S.judge.M++; hudOuts(); hud(); SFX.mitt(); setTimeout(SFX.out, 120); vib(60);
  text(S.outs >= OUTS ? 'STRIKE OUT!' : kind === 'look' ? 'STRIKE!' : 'SWING & MISS', W / 2, H * .4, { c1: '#fff', c2: '#ff3b5c', sub: (kind === 'look' ? (LOC && S.ball?.loc !== 'ball' ? '스트라이크 존에 들어왔어요' : '안 쳤어요') : S.swing?.off ? '동그라미 밖을 눌렀어요' : LOC && S.ball?.loc === 'ball' && S.swing ? '볼에 방망이가 나갔어요' : S.swing && S.swing.d < 0 ? '너무 빨랐어요' : '너무 늦었어요') + ` · ${S.outs} 스트라이크`, size: kind === 'look' ? 1 : .8 });
  shake = 4;
  if (S.outs === OUTS - 1) setTimeout(() => S.on && !S.ended && text('LAST CHANCE', W / 2, H * .3, { size: .7, c1: COL.ye, c2: '#ff3b5c', sub: `투 스트라이크! 마지막 기회`, dur: 1300 }), 1150); // 투아웃 긴장감
}
function stepPitch(t) {
  const el = t - S.phaseT;
  if (DU) duStep(t);
  if (S.phase === 'intro' && el > 1400) { if (DU) { duReady(); if (!bgmEl) bgmStart(); } else { nextPitch(); bgmStart(); } }
  else if (S.phase === 'wait' && el > S.waitMs) { S.phase = 'windup'; S.phaseT = t; }
  else if (S.phase === 'windup' && el > (MODE === 'a' ? PV_WIND : 700)) releaseBall();
  else if (S.phase === 'flight') {
    const b = S.ball;
    if (DU && DU.role === 'pit') { if (t > b.arrive + 220) duPitEnd(t); } // 투수 폰: 타자 폰의 판정을 기다렸다가 그대로 보여 줌
    else if (t > b.arrive + (MODE === 'c' ? 260 : 220)) { if (LOC && b.loc === 'ball' && (!S.swing || S.swing.dry)) callBall(); else strikeOut(S.swing && !S.swing.dry ? 'miss' : 'look'); S.phase = 'after'; S.phaseT = t; $('pitchInfo').hidden = true; }
  } else if (S.phase === 'hit') {
    const h = S.hit, dur = h.res === 'hr' ? (h.cine ? h.cine.len - h.stop : 1900) : h.res === 'foul' ? 1000 : 1300;
    if (!h.fx && t >= h.impact) impactFX();
    if (el > dur && !h.landed) { if (h.cine) cineEnd(h); landHit(); }
    if (el > dur + (h.res === 'hr' ? 1300 : 700)) { S.phase = 'after'; S.phaseT = t; $('pitchInfo').hidden = true; cam.tz = 1; cam.tx = 0; cam.ty = 0; bgmDuck(.32); }
  } else if (S.phase === 'after' && el > 650) {
    if (DU) return duAfter();
    if (S.pitches >= 3) hint('');
    if (S.tut && S.tut.ok >= TUT_GOAL) return tutDone();
    if (VS ? S.pitches >= VS.n : S.outs >= OUTS) return endGame();
    nextPitch();
  }
}

// ---------- A: 타자 시점 그리기 ----------
function ballPosA(u) { // u: 0(손 떠남)~1(존 도착), 원근감 있게
  const b = S.ball, d = 18.4 * (1 - u) + 3, tt = (1 / d - 1 / 21.4) / (1 / 3 - 1 / 21.4);
  const P = PITCHERS[b.pt || 'rOver'], sx = P.lefty ? -1 : 1, p = PITCH[b.k], z0 = S.tut ? { brk: 1 } : dzv(), z = b.loc === 'mis' ? { brk: z0.brk * .35 } : z0; // 실투는 덜 꺾임
  const R = { x: V.mound.x + P.rx * sx * V.pitH, y: V.mound.y - P.ry * V.pitH };
  const Z = LOC ? { x: V.zone.x + b.aim[0] * V.rNear, y: V.zone.y + b.aim[1] * V.rNear } : { x: V.zone.x + b.aim[0] * V.md, y: V.zone.y + b.aim[1] * V.md }, uu = Math.max(0, u), e = Math.pow(uu, p.ex);
  // 꺾임은 실제 공처럼 '똑바른 길에서 벗어난 양'(e - u, 처음과 끝은 0)을 거리만큼 원근 크기(3/d)로 그림 → 마지막에 동그라미로 꺾여 들어옴
  const sc = 3 / d * 1.1, Bx = p.bx * sx * P.arm[0] * z.brk * V.md, By = p.by * P.arm[1] * z.brk * V.md;
  let x = lerp(R.x, Z.x, tt) + Bx * (e - uu) * sc, y = lerp(R.y, Z.y, tt) + By * (e - uu) * sc;
  if (p.hump) y -= p.hump * z.brk * V.md * Math.sin(Math.PI * Math.min(1, uu)) * sc * .6;
  if (P.rise && !p.lob) y -= P.rise * V.md * Math.sin(Math.PI * Math.min(1, uu)) * sc * (p.by < .05 ? 1 : .4); // 언더핸드: 밑에서 떠오르는 공
  if (p.wob) { const q = uu * (1 - uu) * 2 * z.brk * sc; x += Math.sin(uu * 11 + b.seed) * p.wob * V.md * q; y += Math.sin(uu * 8.3 + b.seed * 1.7) * p.wob * .8 * V.md * q; }
  if (p.lob) y -= Math.sin(Math.PI * u) * V.md * .18;
  return { x, y, r: lerp(V.rFar, V.rNear, tt), tt, gy: lerp(V.mound.y, V.plate.y + V.rNear, tt) };
}
function drawSprite(k, x, y, h, flip, alpha = 1) {
  if (on3()) return;
  const im = IMG[k], m = SPR[k]; if (!im) return;
  const s = h / m.body; g.save(); g.globalAlpha = alpha; g.translate(x, y); if (flip) g.scale(-1, 1);
  g.drawImage(im, -m.ax * s, -m.ay * s, im.width * s, im.height * s); g.restore();
}
// ---------- 타자 동작: 힉스필드 스윙 영상(초록 배경)을 잘라 만든 연속 그림 54장 ----------
// assets/swing.webp 한 장에 모아 두고, 시간에 따라 영상 프레임 번호로 골라 그림 (영상 1초 = 24장)
const SWING = { lead: 60 }; // 톡 → 맞는 순간 그림까지 (ms)
const SW_META = [[0,0,0,270,560,-124.4,-560.9],[38,272,0,318,588,-110.2,-589.3],[40,592,0,306,597,-88.9,-598.2],[42,900,0,279,603,-60.4,-603.6],[44,1181,0,256,608,-37.3,-608.9],[46,1439,0,254,610,-35.6,-610.7],[48,1695,0,254,608,-35.6,-608.9],[50,0,612,256,604,-37.3,-605.3],[52,258,612,258,599,-37.3,-600.0],[54,518,612,260,587,-39.1,-587.6],[56,780,612,284,569,-64.0,-569.8],[58,1066,612,311,553,-97.8,-553.8],[60,1379,612,327,537,-124.4,-537.8],[62,1708,612,318,532,-131.6,-532.4],[64,0,1218,299,532,-135.1,-532.4],[66,301,1218,272,539,-135.1,-541.3],[68,575,1218,254,524,-135.1,-543.1],[70,831,1218,240,500,-135.1,-532.4],[71,1073,1218,244,482,-135.1,-514.7],[72,1319,1218,245,468,-133.3,-500.4],[73,1566,1218,247,469,-133.3,-504.0],[74,0,1759,249,473,-135.1,-507.6],[75,251,1759,407,476,-147.6,-511.1],[76,660,1759,466,480,-167.1,-512.9],[77,1128,1759,434,484,-177.8,-514.7],[78,1564,1759,279,487,-181.3,-516.4],[79,0,2248,233,492,-183.1,-520.0],[80,235,2248,244,492,-184.9,-520.0],[81,481,2248,302,492,-236.4,-520.0],[82,785,2248,361,517,-288.0,-544.9],[83,1148,2248,414,544,-334.2,-571.6],[84,1564,2248,457,558,-371.6,-585.8],[85,0,2808,526,560,-392.9,-587.6],[86,528,2808,528,548,-373.3,-575.1],[87,1058,2808,471,526,-309.3,-553.8],[88,1531,2808,396,498,-232.9,-525.3],[89,0,3370,327,494,-163.6,-521.8],[90,329,3370,292,498,-128.0,-525.3],[91,623,3370,288,503,-124.4,-528.9],[92,913,3370,288,503,-126.2,-528.9],[93,1203,3370,290,505,-128.0,-530.7],[94,1495,3370,293,505,-131.6,-530.7],[95,0,3877,293,505,-131.6,-530.7],[96,295,3877,295,505,-129.8,-530.7],[97,592,3877,297,507,-129.8,-532.4],[98,891,3877,299,507,-129.8,-532.4],[99,1192,3877,300,508,-129.8,-534.2],[100,1494,3877,300,508,-129.8,-534.2],[103,0,4387,300,514,-129.8,-539.6],[106,302,4387,302,523,-131.6,-548.4],[109,606,4387,299,528,-129.8,-553.8],[112,907,4387,293,530,-129.8,-555.6],[115,1202,4387,293,532,-131.6,-557.3],[118,1497,4387,293,532,-131.6,-557.3]]; // [영상 프레임, 아틀라스 x, y, 너비, 높이, 발 기준 x, y] (몸 높이 480px 기준)
const SW_BODY = 480, SWF = { idle: 0, load0: 38, load1: 70, hit: 76, ext: 82, end: 100 }; // 자세·준비 시작·준비 끝·맞는 순간·빠른 팔로스루 끝·끝
const SW_HIT = [0.533, -0.624]; // 맞는 순간 배트 한가운데 (발 기준, 몸 높이 = 1)
const SW_IDX = {}; SW_META.forEach((m, i) => SW_IDX[m[0]] = i);
const SW_NUMS = SW_META.map(m => m[0]);
function swTile(f) { // 가장 가까운 프레임
  let best = 0, d = 1e9; for (let i = 0; i < SW_NUMS.length; i++) { const e = Math.abs(SW_NUMS[i] - f); if (e < d) { d = e; best = i; } } return SW_META[best];
}
const smooth = k => k * k * (3 - 2 * k);
const easeOut = k => 1 - Math.pow(1 - k, 2.2);
function batPose(t) { // [앞 그림, 뒤 그림, 섞는 비율] — 숫자 = 영상 프레임, 글자 = 따로 만든 그림(batF)
  const sw = S.swing;
  if (!sw) {
    const r = S.rec; if (r) { const k = (t - r.t) / 360; if (k < 1) return [r.k, SWF.idle, smooth(clamp(k, 0, 1))]; S.rec = null; }
    // 공이 날아오면 발을 들며 준비 (영상의 준비 동작 구간을 공 거리에 맞춰 재생)
    if (MODE === 'a' && S.on && S.ball && S.phase === 'flight') { const k = smooth(clamp(((t - S.ball.rel) / S.ball.T - .2) / .62, 0, 1)); return [k > 0 ? lerp(SWF.load0, SWF.load1, k) : SWF.idle, null, 0]; }
    return [SWF.idle, null, 0];
  }
  const e = t - sw.t, L = SWING.lead, from = typeof sw.from === 'number' ? sw.from : SWF.idle;
  if (e < L) return [lerp(Math.max(from, SWF.load0), SWF.hit, Math.pow(clamp(e / L, 0, 1), 1.3)), null, 0];
  const f = e - L - (sw.stop || 0);
  if (f < 0) return [SWF.hit, null, 0]; // 멈칫
  if (f < 150) return [lerp(SWF.hit, SWF.ext, easeOut(f / 150)), null, 0];
  if (f < 600) return [lerp(SWF.ext, SWF.end, easeOut((f - 150) / 450)), null, 0];
  if (S.hit && S.hit.res === 'hr') { const k = (f - 800) / 380; return k <= 0 ? [SWF.end, null, 0] : [SWF.end, 'batF', smooth(Math.min(1, k))]; } // 홈런: 날아가는 공을 바라봄
  const hold = MODE === 'b' ? 100 : sw.dry ? 250 : 420, k = (f - 600 - hold) / 360;
  return k <= 0 ? [SWF.end, null, 0] : k >= 1 ? [SWF.idle, null, 0] : [SWF.end, SWF.idle, smooth(k)];
}
function drawPoseItem(it, x, y, h, alpha) {
  if (on3()) return;
  if (typeof it === 'string') return drawSprite(it, x, y, h, false, alpha);
  const im = IMG.swing; if (!im) return; const m = swTile(it), s = h / SW_BODY;
  g.save(); g.globalAlpha = alpha; g.drawImage(im, m[1], m[2], m[3], m[4], x + m[5] * s, y + m[6] * s, m[3] * s, m[4] * s); g.restore();
}
function drawBatter(t, x, y, h, alpha = 1) {
  const [a, b, m] = batPose(t), sw = S.swing;
  if (!RM) { if (!sw && !S.rec) h *= 1 + Math.sin(t / 560) * .004; // 숨 쉬듯 살짝
    else if (S.hit && t >= S.hit.impact && t < S.hit.t0) x += Math.sin(t * 1.9) * h * .005; } // 멈칫하는 동안 부르르
  if (b == null || m <= 0) drawPoseItem(a, x, y, h, alpha);
  else if (m >= 1) drawPoseItem(b, x, y, h, alpha);
  else { drawPoseItem(a, x, y, h, alpha * Math.min(1, 2 * (1 - m))); drawPoseItem(b, x, y, h, alpha * Math.min(1, 2 * m)); }
}
function pitTile(t) { // 지금 보여 줄 투수 그림 번호
  const v = PV[PITCHERS[S.pt || 'rOver'].pv], n = v.M.length;
  if (S.phase === 'windup') { const k = clamp((t - S.phaseT) / PV_WIND, 0, 1); return Math.round(lerp(1, v.ri, Math.pow(k, 1.25))); }
  if (S.ball && S.ball.rel && S.phase !== 'wait' && S.phase !== 'intro') return Math.min(n - 1, v.ri + Math.floor((t - S.ball.rel) / (2000 / PV_FPS)));
  return 0;
}
function drawPitcher(t, x, y, h, flip) {
  if (on3()) return;
  const P = PITCHERS[S.pt || 'rOver'], v = PV[P.pv], im = IMG['pv_' + P.pv]; if (!im) return;
  const m = v.M[pitTile(t)], s = h / PV_BODY, w = m[3] * s, hh = m[4] * s;
  g.save(); g.translate(x, y); if (flip) g.scale(-1, 1);
  g.drawImage(im, m[1], m[2], m[3], m[4], m[5] * s, m[6] * s, w, hh); g.restore();
}
function drawA(t) {
  // 투수
  if (!on3()) { g.save(); const mg = g.createRadialGradient(V.mound.x, V.mound.y, 0, V.mound.x, V.mound.y, V.pitH * .9); mg.addColorStop(0, '#7a4a2ccc'); mg.addColorStop(.6, '#5a341f88'); mg.addColorStop(1, '#5a341f00');
  g.fillStyle = mg; g.beginPath(); g.ellipse(V.mound.x, V.mound.y, V.pitH * .9, V.pitH * .14, 0, 0, 7); g.fill(); g.fillStyle = '#0007'; g.beginPath(); g.ellipse(V.mound.x, V.mound.y, V.pitH * .3, V.pitH * .05, 0, 0, 7); g.fill(); g.restore(); }
  drawPitcher(t, V.mound.x, V.mound.y, V.pitH, PITCHERS[S.pt || 'rOver'].lefty);
  if (opt.zone !== false && !(S.phase === 'hit' && S.hit?.cine && !S.hit.landed)) drawZone(t); // 홈런 카메라 중엔 존 숨김
  // 날아오는 공 (그림자 → 공)
  const b = S.ball, hh = S.phase === 'hit' ? S.hit : null;
  if (hh && t < hh.t0) { // 맞기 직전(공이 계속 옴) → 맞는 순간 멈칫(공이 찌그러지며 번쩍)
    drawBatter(t, V.batFoot.x, V.batFoot.y, V.batH);
    if (t < hh.impact) { const p = ballPosA(Math.min(1.02, (t - b.rel) / b.T)), k = clamp((hh.impact - t) / SWING.lead, 0, 1); drawBall(lerp(hh.from.x, p.x, k), lerp(hh.from.y, p.y, k), p.r, t / 40, b.gold ? '#ffc400' : null); }
    else {
      const k = hh.stop ? (t - hh.impact) / hh.stop : 1, r = hh.from.r || V.rNear, big = hh.j === 'P' ? 1.25 : hh.res === 'hr' ? 1.05 : .75, R = r * (2.2 + 2.6 * k) * big;
      g.save(); g.globalCompositeOperation = 'lighter'; g.translate(hh.from.x, hh.from.y);
      const gl = g.createRadialGradient(0, 0, 0, 0, 0, R); gl.addColorStop(0, `rgba(255,255,255,${.95 - .35 * k})`); gl.addColorStop(.35, hh.res === 'hr' ? 'rgba(255,214,90,.55)' : 'rgba(150,225,255,.45)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gl; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
      g.fillStyle = `rgba(255,255,255,${.9 - .5 * k})`; g.beginPath(); // 뾰족한 충돌 별
      for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 + .3, rr = i % 2 ? R * .22 : R * (i % 4 ? .75 : 1.15); g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      g.closePath(); g.fill(); g.restore();
      g.save(); g.translate(hh.from.x + rnd(-1, 1) * r * .08, hh.from.y + rnd(-1, 1) * r * .08); g.rotate(-.5); g.scale(1 - .28 * (1 - k), 1 + .2 * (1 - k)); g.rotate(.5); drawBall(0, 0, r, t / 40, null); g.restore();
    }
    return;
  }
  if (b && (S.phase === 'flight' || (S.phase === 'after' && !S.hit))) {
    const u = (t - b.rel) / b.T;
    if (u < 1.08) { // 1.08 을 넘으면 공이 카메라(포수) 뒤로 지나감
      const p = ballPosA(u);
      if (!on3()) { g.save(); g.globalAlpha = .35 * p.tt; g.fillStyle = '#000'; g.beginPath(); g.ellipse(p.x, p.gy, p.r * 1.1, p.r * .3, 0, 0, 7); g.fill(); g.restore(); }
      if (TRACE) drawTrace(u);
      drawRingA(t, u, p);
      drawBatter(t, V.batFoot.x, V.batFoot.y, V.batH);
      drawBall(p.x, p.y, p.r, (t - b.rel) / 40 * (PITCH[b.k].spin ?? 1), b.gold ? '#ffc400' : null); if (b.gold && !on3()) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .45; g.fillStyle = '#ffc400'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); g.restore(); }
      return;
    }
  }
  drawBatter(t, V.batFoot.x, V.batFoot.y, V.batH);
  if (S.phase === 'hit') drawHitA(t);
}
const TRACE = QS.has('trace'); // 시안 캡처용: 공이 지나갈 길을 점선으로
const TCOL = ['#ff5a7a', '#ffd23f', '#36e6ff', '#8dff6a', '#c28bff', '#ff9a3c', '#ffffff', '#5ab0ff', '#ff7ad9', '#b6ff3c', '#ffb3b3', '#9fe'];
function drawTraceAll() { // ?trace=all: 이 투수의 모든 구종 길을 한꺼번에
  const b = S.ball, k0 = b.k, a0 = b.aim; b.aim = [0, 0]; let i = 0; g.save(); g.lineWidth = Math.max(2, V.md * .005); g.font = `700 ${Math.round(V.md * .026)}px sans-serif`; g.textAlign = 'left';
  for (const k of Object.keys(PITCH)) { if (k === 'eephus') continue; b.k = k; const c = TCOL[i++ % TCOL.length]; g.strokeStyle = c; g.beginPath(); for (let j = 0; j <= 40; j++) { const q = ballPosA(j / 40); j ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); } g.stroke(); g.fillStyle = c; g.fillText(PITCH[k].ko, V.zone.x + V.md * .2, V.zone.y - V.md * .22 + i * V.md * .03); }
  b.k = k0; b.aim = a0; g.restore();
}
function drawTrace(u) { if (QS.get('trace') === 'all') return drawTraceAll(); g.save(); g.strokeStyle = '#ffffffaa'; g.lineWidth = Math.max(2, V.md * .004); g.setLineDash([6, 6]); g.beginPath(); for (let i = 0; i <= 40; i++) { const q = ballPosA(i / 40); i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); } g.stroke(); g.restore(); }
function drawZone(t) { // [D7-06] 스트라이크 존 테두리 (하코 12-03) — 공이 가까워질수록 또렷하게
  if (!S.on) return;
  const b = S.ball, u = b && S.phase === 'flight' ? clamp((t - b.rel) / b.T, 0, 1) : 0, r = V.rNear, w = r * 6.2, h = r * 7.6, x = V.zone.x - w / 2, y = V.zone.y - h / 2;
  const a = .32 + .4 * smooth(clamp((u - .4) / .5, 0, 1)), c = Math.min(w, h) * .2;
  g.save(); g.globalAlpha = a; g.fillStyle = '#ffffff10'; g.fillRect(x, y, w, h);
  g.strokeStyle = '#ffffff88'; g.lineWidth = Math.max(1, V.md * .002); g.setLineDash([4, 5]);
  for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(x + w * i / 3, y); g.lineTo(x + w * i / 3, y + h); g.moveTo(x, y + h * i / 3); g.lineTo(x + w, y + h * i / 3); g.stroke(); }
  g.setLineDash([]); g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.5, V.md * .003); g.strokeRect(x, y, w, h);
  g.strokeStyle = COL.cy; g.shadowColor = COL.cy; g.shadowBlur = 8; g.lineWidth = Math.max(3, V.md * .006); g.beginPath();
  for (const [px, py, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) { g.moveTo(px + dx * c, py); g.lineTo(px, py); g.lineTo(px, py + dy * c); }
  g.stroke(); g.restore();
}
function drawRingA(t, u, p) {
  if (S.tut && !S.swing && t > S.ball.arrive - 200 && t < S.ball.arrive + 80) { const e = ballPosA(1), k = 1 - Math.min(1, Math.abs(t - S.ball.arrive) / 200); text('지금 톡!', e.x, e.y - V.rNear * 2.4, { tag: 'tutNow', size: .5 + .15 * k, c1: '#fff', c2: COL.pk, dur: 260, rise: 0 }); }
  const lead = LOC && TZ === 'b' ? .8 : .62; if (u < 1 - lead || u > 1.05) return;
  const end = LOC && TZ === 'b' ? p : ballPosA(1), k = clamp((1 - u) / lead, 0, 1), R0 = LOC ? ringR() : V.rNear * 1.25;
  if (LOC) { g.save(); g.fillStyle = `rgba(255,255,255,${.07 + .1 * (1 - k)})`; g.beginPath(); g.arc(end.x, end.y, R0 * 1.35, 0, 7); g.fill(); // 누를 수 있는 곳
    if (TZ === 'c') { g.fillStyle = `rgba(255,210,63,${.18 + .3 * (1 - k)})`; g.beginPath(); g.arc(end.x, end.y, R0 * 1.35 * .45, 0, 7); g.fill(); g.strokeStyle = '#ffd23faa'; g.lineWidth = 1.5; g.stroke(); } // 정타 자리
    g.restore(); }
  g.save(); g.lineWidth = Math.max(2, V.md * .006);
  g.strokeStyle = '#ffffffcc'; g.setLineDash([V.md * .012, V.md * .01]); g.beginPath(); g.arc(end.x, end.y, R0, 0, 7); g.stroke(); g.setLineDash([]);
  const col = k > .5 ? COL.cy : k > .2 ? COL.ye : COL.pk;
  g.strokeStyle = col; g.shadowColor = col; g.shadowBlur = 14; g.globalAlpha = 1 - k * .5; g.lineWidth = Math.max(3, V.md * .01);
  g.beginPath(); g.arc(end.x, end.y, R0 * (1 + 2.4 * k), 0, 7); g.stroke(); g.restore();
}
function drawBall(x, y, r, rot, glow) {
  if (on3()) { const m = g.getTransform(); B3 = { x: (m.a * x + m.c * y + m.e) / DPR, y: (m.b * x + m.d * y + m.f) / DPR, r: r * Math.hypot(m.a, m.b) / DPR, r0: r, rot, glow }; return; }
  g.save(); g.translate(x, y); g.rotate(rot);
  if (glow) { g.shadowColor = glow; g.shadowBlur = r * 3; }
  g.drawImage(BALL, -r, -r, r * 2, r * 2); g.restore();
}
function drawHitA(t) {
  const h = S.hit, el = t - h.t0, dur = h.res === 'hr' ? 1900 : h.res === 'foul' ? 1000 : 1300, u = clamp(el / dur, 0, 1);
  const dirx = Math.sin(h.ang * Math.PI / 180);
  hitLand(h);
  const arc = h.res === 'hr' ? H * .62 : h.res === 'foul' ? H * .3 : H * .2;
  const e = 1 - Math.pow(1 - u, 2);
  const x = lerp(h.from.x, h.land.x, e), y = lerp(h.from.y, h.land.y, u) - arc * Math.sin(Math.PI * Math.min(1, u * 1.08)) * (1 - u * .15);
  const r = Math.max(V.md * .004, lerp((h.from.r || V.rNear) * .95, V.rFar * .55, Math.pow(u, .45)));
  h.trail.push({ x, y }); if (h.trail.length > 18) h.trail.shift(); h.cur = { x, y, r };
  if (u < 1) {
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 1; i < h.trail.length; i++) { const a = i / h.trail.length; g.strokeStyle = h.res === 'hr' ? `rgba(255,210,63,${a * .7})` : `rgba(160,220,255,${a * .5})`; g.lineWidth = r * 1.6 * a + 1; g.beginPath(); g.moveTo(h.trail[i - 1].x, h.trail[i - 1].y); g.lineTo(h.trail[i].x, h.trail[i].y); g.stroke(); }
    g.restore();
    drawBall(x, y, r, t / 25, h.res === 'hr' ? COL.ye : null);
  }
  // 거리 숫자
  if (h.res !== 'foul' && u < 1) { const m = Math.round(h.dist * e); bigNum(`${m}m`, x, y - V.md * .06, V.md * .05); }
}
// ---------- [D7-08] 홈런 카메라 연출 (하코 12-03: 여러 앵글 · 타격 순간 확대 · 카메라 전환 → 전부 실사 영상 컷) ----------
// 힉스필드 실사 슬로모션 영상을 프레임 격자(assets/hc/<컷>_<p|s|l>.webp, 가로 4칸)로 넣고 캔버스에 이어 그림.
//   p = 휴대폰 세로(432×768) · s = 태블릿·정사각(600×600) · l = 가로 화면(768×432) — 화면 비율에 맞는 한 벌만 불러옴
// 시안: ?hc=a 중계 3컷 / b 타격 순간만 / c 시네마틱 4컷 / off 예전 고정 카메라 (config.js 의 hc 로 기본값)
// 홈런 장면 중 화면을 톡 하면 바로 건너뜀. 연습 중·움직임 줄이기 설정·그림을 아직 못 받았으면 예전처럼 고정 카메라.
const HC = ['a', 'b', 'c', 'off'].includes(QS.get('hc')) ? QS.get('hc') : (CFG.hc || 'off'); // 기본값은 config.js 의 hc (대연초 = c 시네마틱, 12-03 하코 선택)
const HCV = { hit: 16, hero: 12, fly: 16, land: 12 }; // 컷마다 프레임 수
const HC_SIZE = { p: [432, 768], s: [600, 600], l: [768, 432] };
const HC_CUTS = {
  a: [['hit', 1000, '슈퍼 슬로모션'], ['fly', 1150, '타구 추적'], ['land', 1150, '외야 관중석']],
  b: [['hit', 1100, 'SUPER SLOW'], ['game', 1500, '']],
  c: [['hit', 1100, 'SUPER SLOW'], ['hero', 950, ''], ['fly', 1200, ''], ['land', 1250, '']],
};
let HSET = 'p';
function hcLoad() { // 화면 비율에 맞는 프레임 묶음 불러오기 (게임 시작 뒤 뒤에서 조용히)
  HSET = W / H < .62 ? 'p' : W / H < 1.3 ? 's' : 'l';
  if (MODE !== 'a' || HC === 'off' || RM) return;
  for (const [k] of HC_CUTS[HC]) { const id = `hc_${k}_${HSET}`; if (k !== 'game' && !IMG[id] && !hcLoad.req[id]) { hcLoad.req[id] = 1; loadImg(id, `assets/hc/${k}_${HSET}.webp?v=1`); } }
}
hcLoad.req = {};
function hitLand(h) { // 공이 떨어질 자리 (A 화면 기준) — 처음 한 번 정함
  if (h.land) return;
  const dirx = Math.sin(h.ang * Math.PI / 180);
  const ly = h.res === 'hr' ? V.standY + rnd(-.04, .03) * H : h.res === 'foul' ? V.wallY + V.md * .02 : lerp(V.wallY, V.plate.y, .25);
  h.land = { x: W / 2 + dirx * W * (h.res === 'foul' ? .7 : .46), y: ly };
  h.landU = .5 + dirx * .5 * (h.dist / 140); h.landV = h.dist / 140;
  if (h.res === 'hr') { cam.tz = 1.14; cam.tx = (W / 2 - h.land.x) * .4; cam.ty = (H * .45 - h.land.y) * .35; }
}
function cineNew(h) {
  if (MODE !== 'a' || S.tut || RM || HC === 'off' || VS || DU) return null;
  if (!on3() && HC_CUTS[HC].some(([k]) => k !== 'game' && !IMG[`hc_${k}_${HSET}`])) return null; // 그림이 아직 없으면 예전 화면으로
  let len = 0;
  const cuts = HC_CUTS[HC].map(([k, d, label]) => { const c = { k, s: len, d, label }; len += d; return c; });
  hint(''); // 아래 안내 글은 잠시 숨김 (자막·레터박스와 겹치지 않게)
  return { cuts, len, hc: HC, set: HSET, ci: null, ct: 0, flip: h.ang < -10 }; // 왼쪽으로 간 타구는 날아가는·떨어지는 장면을 좌우로 뒤집음
}
function cineSkip(h, t) { if (h.cine && t > h.impact + 250) h.cine.len = Math.max(0, t - h.impact); }
function cineEnd(h) { hitLand(h); if (h.cine) { h.cine.done = true; flash = Math.max(flash, h.cine.hc === 'c' ? .2 : .4); } }
function drawClip(key, set, k, flip, zoom, sx, sy) { // 프레임 사이를 겹쳐 이어서 부드럽게
  const im = IMG[`hc_${key}_${set}`], n = HCV[key], [fw, fh] = HC_SIZE[set]; if (!im) return;
  const f = clamp(k, 0, 1) * (n - 1), i = Math.floor(f), a = f - i;
  const s = Math.max(W / fw, H / fh) * zoom, dw = fw * s, dh = fh * s, dx = (W - dw) / 2 + sx, dy = (H - dh) / 2 + sy;
  g.save(); g.imageSmoothingQuality = 'high'; if (flip) { g.translate(W, 0); g.scale(-1, 1); }
  const d = j => g.drawImage(im, (j % 4) * fw + .5, Math.floor(j / 4) * fh + .5, fw - 1, fh - 1, dx, dy, dw, dh);
  d(i); if (a > .02 && i + 1 < n) { g.globalAlpha = a; d(i + 1); }
  g.restore();
}
function drawCine(t, c, sx, sy) {
  const h = S.hit, ce = t - h.impact;
  let i = c.cuts.findIndex(q => ce < q.s + q.d); if (i < 0) i = c.cuts.length - 1;
  const cut = c.cuts[i], k = clamp((ce - cut.s) / cut.d, 0, 1);
  if (c.ci !== i) { // 컷이 바뀌는 순간
    if (c.hc !== 'c' || c.ci == null) flash = Math.max(flash, c.ci == null ? .75 : .4);
    if (cut.k === 'land') SFX.crowd(.7);
    c.ci = i; c.ct = t;
  }
  hitLand(h);
  if (cut.k === 'game') { // B안: 타격 컷 뒤엔 원래 화면에서 공이 날아감 (비행 시간을 이 컷 길이에 맞춤)
    const tw = h.t0 + (ce - cut.s) * 1900 / cut.d;
    g.save(); g.translate(W / 2 + cam.x + sx, H / 2 + cam.y + sy); g.scale(cam.z, cam.z); g.translate(-W / 2, -H / 2);
    drawBg(); drawA(tw); drawFireworks(t); drawFX(t, true); g.restore(); return;
  }
  c.v3 = { k: cut.k, u: k, ce };
  if (!on3()) { g.fillStyle = '#05070d'; g.fillRect(0, 0, W, H); }
  if (!on3()) drawClip(cut.k, c.set, k, c.flip && (cut.k === 'fly' || cut.k === 'land'), 1.04 + .05 * k, sx, sy);
  const vg = g.createRadialGradient(W / 2, H / 2, V.md * .35, W / 2, H / 2, Math.max(W, H) * .78); vg.addColorStop(0, '#0000'); vg.addColorStop(1, '#0008'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  if (cut.k === 'fly' || cut.k === 'land') { // 비거리 숫자
    const m = cut.k === 'fly' ? Math.round(h.dist * lerp(.15, .97, k)) : Math.round(h.dist), x = PORT ? W / 2 : W * .84, y = H * (PORT ? .8 : .7), sz = V.md * (cut.k === 'land' ? .1 : .085);
    g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${sz * .3}px "Noto Sans KR", sans-serif`; g.lineWidth = 4; g.strokeStyle = '#000b'; g.strokeText('비거리', x, y - sz * .72); g.fillStyle = COL.ye; g.fillText('비거리', x, y - sz * .72); g.restore();
    bigNum(`${m}m`, x, y, sz);
  }
}
function cineOverlay(t, c) { // 방송 자막·레터박스·건너뛰기 안내 (화면 고정)
  const h = S.hit, ce = t - h.impact, cut = c.cuts[c.ci ?? 0]; if (!cut || cut.k === 'game') return;
  const fs = Math.max(12, Math.min(18, V.md * .032)), top = Math.max(64, H * .085);
  g.save(); g.textBaseline = 'middle';
  if (c.hc === 'c') { // 시네마틱: 위아래 검은 띠 + 컷마다 짧게 암전
    const bh = H * (PORT ? .09 : .11) * smooth(clamp(ce / 220, 0, 1)); g.fillStyle = '#000'; g.fillRect(0, 0, W, bh); g.fillRect(0, H - bh, W, bh);
    const dip = clamp(1 - (t - c.ct) / 170, 0, 1); if (c.ci > 0 && dip > 0) { g.fillStyle = `rgba(0,0,0,${dip})`; g.fillRect(0, 0, W, H); }
    g.font = `900 ${fs * 1.05}px HRGame, sans-serif`; g.fillStyle = COL.ye; g.textAlign = 'left'; g.fillText(cut.label || 'HOMERUN CAM', 16, H - bh / 2);
    g.textAlign = 'right'; g.fillStyle = '#fffa'; g.font = `700 ${fs * .8}px "Noto Sans KR", sans-serif`; g.fillText('톡 하면 건너뛰기', W - 16, H - bh / 2);
  } else {
    const label = c.hc === 'a' ? `CAM ${c.ci + 1} · ${cut.label}` : cut.label;
    if (label) { g.font = `800 ${fs}px "Noto Sans KR", sans-serif`; const tw = g.measureText(label).width, x = 14, y = top + fs;
      g.fillStyle = '#000a'; g.beginPath(); g.roundRect(x, y - fs * .95, tw + fs * 2.4, fs * 1.9, fs * .5); g.fill();
      g.fillStyle = Math.sin(t / 160) > 0 ? '#ff3b5c' : '#ff3b5c55'; g.beginPath(); g.arc(x + fs * .9, y, fs * .32, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(label, x + fs * 1.6, y); }
    g.font = `700 ${fs * .8}px "Noto Sans KR", sans-serif`; g.textAlign = 'right'; g.fillStyle = '#fffb'; g.fillText('톡 하면 건너뛰기', W - 14, H - fs * 2.2);
  }
  g.restore();
}
function bigNum(s, x, y, sz) {
  g.save(); g.font = `${sz}px HRGame, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = sz * .14; g.strokeStyle = '#000a'; g.strokeText(s, x, y); g.fillStyle = '#fff'; g.fillText(s, x, y); g.restore();
}

// ---------- C: 위에서 보기 그리기 ----------
function fencePt(ang) { // ang: -45(왼쪽 파울라인) ~ 45(오른쪽)
  const f = V.fence, s = clamp((ang + 45) / 90, 0, 1) * (f.length - 1), i = Math.min(f.length - 2, Math.floor(s)), k = s - i;
  return { x: lerp(f[i].x, f[i + 1].x, k), y: lerp(f[i].y, f[i + 1].y, k) };
}
function fieldPt(ang, frac) { // 홈에서 ang 방향으로 펜스까지 frac 만큼
  const a = clamp(ang, -60, 60), F = fencePt(clamp(a, -45, 45)), P = V.plate;
  let x = lerp(P.x, F.x, frac), y = lerp(P.y, F.y, frac);
  if (Math.abs(a) > 45) { const ex = (Math.abs(a) - 45) / 45; x += Math.sign(a) * ex * V.md * .5 * frac; y += ex * V.md * .2 * frac; }
  return { x, y };
}
function drawC(t) {
  // 지금까지 친 공 자리 (스프레이 차트)
  for (const s of S.spray) { const p = fieldPt(s.ang, s.d / (98 + 24 * Math.cos(s.ang * Math.PI / 90))); g.save(); g.fillStyle = s.r === 'hr' ? COL.ye : COL.cy; g.shadowColor = g.fillStyle; g.shadowBlur = 8; g.globalAlpha = .85; g.beginPath(); g.arc(p.x, p.y, V.md * .009, 0, 7); g.fill(); g.restore(); }
  const P = V.plate, M = V.mound, r = V.rBall;
  // 투수·타자 (위에서 본 모습: 어깨·모자·글러브)
  const topMan = (x, y, sc, rot, glove) => { g.save(); g.translate(x, y); g.rotate(rot); g.shadowColor = '#000a'; g.shadowBlur = r * 1.5; g.shadowOffsetY = r * .4;
    g.fillStyle = '#b81e2a'; g.beginPath(); g.ellipse(0, 0, r * 2.3 * sc, r * 1.25 * sc, 0, 0, 7); g.fill(); g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.fillStyle = '#1b1b1f'; g.beginPath(); g.ellipse(-r * 2 * sc, 0, r * .55 * sc, r * .9 * sc, 0, 0, 7); g.ellipse(r * 2 * sc, 0, r * .55 * sc, r * .9 * sc, 0, 0, 7); g.fill();
    const hg = g.createRadialGradient(-r * .3 * sc, -r * .3 * sc, r * .1, 0, 0, r * 1.05 * sc); hg.addColorStop(0, '#4a4a55'); hg.addColorStop(1, '#0c0c10'); g.fillStyle = hg; g.beginPath(); g.arc(0, 0, r * 1.02 * sc, 0, 7); g.fill();
    g.fillStyle = '#0c0c10'; g.beginPath(); g.ellipse(0, -r * 1.05 * sc, r * .7 * sc, r * .45 * sc, 0, Math.PI, 0); g.fill();
    if (glove) { g.fillStyle = '#5a3a22'; g.beginPath(); g.arc(-r * 2.4 * sc, -r * .9 * sc, r * .75 * sc, 0, 7); g.fill(); }
    g.restore(); };
  const ph = S.phase === 'windup' ? 1 + .12 * Math.sin((t - S.phaseT) / 70) : 1;
  topMan(M.x, M.y - r * .6, ph, Math.PI, true);
  // 타자 + 배트 (홈 왼쪽 = 오른손 타자)
  const piv = { x: P.x - r * 4.2, y: P.y + r * .6 };
  let ba = -2.4; const sw = S.swing;
  if (sw) { const e = clamp((t - sw.t) / 130, 0, 1); ba = lerp(-2.4, .9, 1 - Math.pow(1 - e, 3)); if (t - sw.t > 900 && S.phase !== 'hit') ba = -2.4; }
  if (S.charge) ba = -2.4 - chargePow(t) * .5 + Math.sin(t / 30) * .03 * chargePow(t);
  g.save(); g.translate(piv.x, piv.y);
  g.restore(); topMan(piv.x - r * .9, piv.y, 1, -Math.PI / 2 + (sw && t - sw.t < 900 ? .5 : 0), false); g.save(); g.translate(piv.x, piv.y);
  g.rotate(ba); const pw = S.charge ? chargePow(t) : 0;
  if (pw > .1) { g.shadowColor = pw >= 1 ? COL.pk : COL.ye; g.shadowBlur = 20 * pw; }
  const L = r * 7.5, gr = g.createLinearGradient(0, 0, L, 0); gr.addColorStop(0, '#222'); gr.addColorStop(.35, '#9aa3b5'); gr.addColorStop(1, '#e8edf7');
  g.fillStyle = gr; g.beginPath(); g.moveTo(0, -r * .25); g.lineTo(L, -r * .55); g.arc(L, 0, r * .55, -Math.PI / 2, Math.PI / 2); g.lineTo(0, r * .25); g.closePath(); g.fill(); g.restore();
  // 날아오는 공
  const b = S.ball;
  if (b && (S.phase === 'flight' || (S.phase === 'after' && !S.hit))) {
    const u = (t - b.rel) / b.T; const p = PITCH[b.k];
    if (u < 1.3) {
      const x = lerp(M.x, P.x, u) + p.bx * V.md * .5 * Math.sin(Math.PI * Math.min(u, 1) * .5) * Math.min(u, 1), y = lerp(M.y, P.y, u);
      const hgt = p.lob ? Math.sin(Math.PI * Math.min(u, 1)) * V.md * .1 : V.md * .012;
      // 링
      if (u > .38 && u < 1.05) { const k = clamp((1 - u) / .62, 0, 1), R0 = r * 2.6; g.save(); g.lineWidth = Math.max(2, V.md * .005); g.strokeStyle = '#ffffffcc'; g.setLineDash([5, 5]); g.beginPath(); g.arc(P.x, P.y, R0, 0, 7); g.stroke(); g.setLineDash([]); const col = k > .5 ? COL.cy : k > .2 ? COL.ye : COL.pk; g.strokeStyle = col; g.shadowColor = col; g.shadowBlur = 12; g.lineWidth = Math.max(3, V.md * .008); g.beginPath(); g.arc(P.x, P.y, R0 * (1 + 2.6 * k), 0, 7); g.stroke(); g.restore(); }
      g.save(); g.globalAlpha = .4; g.fillStyle = '#000'; g.beginPath(); g.ellipse(x, y, r, r * .5, 0, 0, 7); g.fill(); g.restore();
      drawBall(x, y - hgt, r * (1 + hgt / V.md * 3), t / 40);
    }
  }
  if (S.phase === 'hit') drawHitC(t);
}
function drawHitC(t) {
  const h = S.hit, dur = h.res === 'hr' ? 1900 : h.res === 'foul' ? 1000 : 1300, u = clamp((t - h.t0) / dur, 0, 1);
  const frac = Math.min(1.38, h.dist / h.fenceD);
  if (!h.land) { h.land = fieldPt(h.ang, frac); h.landU = h.ang; h.landV = frac; if (h.res === 'hr') { cam.tz = 1.1; cam.tx = (W / 2 - h.land.x) * .3; cam.ty = (H / 2 - h.land.y) * .3; } }
  const e = u, gp = { x: lerp(V.plate.x, h.land.x, e), y: lerp(V.plate.y, h.land.y, e) };
  const hgt = Math.sin(Math.PI * u) * V.md * (h.res === 'hr' ? .32 : .18);
  h.trail.push({ x: gp.x, y: gp.y - hgt }); if (h.trail.length > 22) h.trail.shift();
  if (u < 1) {
    g.save(); g.globalAlpha = .35; g.fillStyle = '#000'; g.beginPath(); g.ellipse(gp.x, gp.y, V.rBall, V.rBall * .5, 0, 0, 7); g.fill(); g.restore();
    g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 1; i < h.trail.length; i++) { const a = i / h.trail.length; g.strokeStyle = h.res === 'hr' ? `rgba(255,210,63,${a * .8})` : `rgba(160,220,255,${a * .6})`; g.lineWidth = V.rBall * 1.4 * a + 1; g.beginPath(); g.moveTo(h.trail[i - 1].x, h.trail[i - 1].y); g.lineTo(h.trail[i].x, h.trail[i].y); g.stroke(); } g.restore();
    drawBall(gp.x, gp.y - hgt, V.rBall * (1 + hgt / V.md * 4), t / 25, h.res === 'hr' ? COL.ye : null);
    if (h.res !== 'foul') bigNum(`${Math.round(h.dist * e)}m`, gp.x, gp.y - hgt - V.md * .05, V.md * .045);
  } else if (!h.marked) { h.marked = true; }
}

// ================= B: 응원가 리듬 타격 =================
const RB = { song: null, buf: null, notes: [], src: null, startAt: 0, lat: 0, off: 0, next: 0, lrc: [], dur: 0, fallback: false, flights: [] };
function rbTime() { return ac ? (ac.currentTime - RB.startAt) - RB.lat : 0; } // 초
async function rbLoad(id) {
  const ld = $('loading'); ld.classList.add('on'); $('ldMsg').textContent = '응원가 받는 중…'; $('ldBar').style.width = '5%';
  const m = await songMeta(id); RB.song = m;
  const lv = opt.diff === 'hard' ? 'normal' : 'easy', gap = { easy: 620, normal: 400, hard: 300 }[opt.diff];
  let notes = [];
  try { const ch = await (await fetch(CFG.music.chart(id, lv))).json(); const ts = [...new Set(ch.notes.map(n => n.t))].sort((a, b) => a - b); let last = -1e9; for (const t of ts) if (t - last >= gap) { notes.push(t); last = t; } } catch {}
  RB.notes = notes.map(t => ({ t: t / 1000, done: false }));
  try { const txt = await (await fetch(CFG.music.lyrics(id))).text(); RB.lrc = parseLrc(txt); } catch { RB.lrc = []; }
  audio(); RB.buf = null; RB.fallback = false;
  try {
    let ab = null, cache = null, hitc = null;
    try { cache = 'caches' in window ? await caches.open('hr-audio-v1') : null; hitc = cache && await cache.match(m.audioUrl); } catch { cache = null; }
    if (hitc) ab = await hitc.arrayBuffer();
    else {
      const r = await fetch(m.audioUrl); if (!r.ok || !r.body) throw new Error('audio ' + r.status); const total = +r.headers.get('content-length') || m.sizeBytes || 3e6; const rd = r.body.getReader(); const parts = []; let got = 0;
      for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; $('ldBar').style.width = Math.min(98, got / total * 100) + '%'; }
      const blob = new Blob(parts, { type: 'audio/mpeg' }); ab = await blob.arrayBuffer(); if (cache) cache.put(m.audioUrl, new Response(blob)).catch(() => {});
    }
    RB.buf = await ac.decodeAudioData(ab);
  } catch { RB.fallback = true; }
  RB.dur = RB.buf ? RB.buf.duration : (RB.notes.at(-1)?.t || 60) + 2;
  let off = 0; for (const k of CFG.music.offsetKeys || []) { try { const v = localStorage.getItem(k); if (v !== null) { off = +JSON.parse(v) || 0; break; } } catch {} }
  RB.off = off / 1000; RB.lat = ac ? (ac.outputLatency || ac.baseLatency || 0) : 0;
  ld.classList.remove('on');
}
function parseLrc(txt) {
  const out = [];
  for (const line of txt.split(/\r?\n/)) { const m = /^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/.exec(line); if (!m) continue; const t = +m[1] * 60 + +m[2]; const words = []; const re = /<(\d+):(\d+(?:\.\d+)?)>([^<]*)/g; let w; while ((w = re.exec(m[3]))) words.push({ t: +w[1] * 60 + +w[2], s: w[3] });
    const plain = m[3].replace(/<[^>]+>/g, ''); out.push({ t, s: plain, words }); }
  return out;
}
function rbStart() {
  S.life = 100; hudOuts();
  const t0 = ac.currentTime + 1.2; RB.startAt = t0; RB.next = 0; RB.flights = [];
  if (RB.buf) { RB.src = ac.createBufferSource(); RB.src.buffer = RB.buf; RB.src.connect(master); RB.src.start(t0); RB.src.onended = () => { if (S.on && !S.ended && rbTime() > RB.dur - .5) endGame(); }; }
  else { text('응원가를 못 받아서 박자 소리로 해요', W / 2, H * .5, { size: .45, dur: 2500, c2: '#0000', rise: 0 }); RB.notes.forEach(n => tone('square', 880, t0 + n.t, .002, .05, .05)); }
  S.phase = 'play';
}
function rhythmTap(ts) {
  if (S.phase !== 'play') return;
  const st = rbTime() - (now() - ts) / 1000 - RB.off; S.swing = { t: now() }; SFX.whoosh();
  let best = null, bd = 1e9; for (let i = RB.next; i < RB.notes.length && RB.notes[i].t < st + .4; i++) { const n = RB.notes[i]; if (n.done) continue; const d = Math.abs(n.t - st); if (d < bd) { bd = d; best = n; } }
  if (!best || bd > .16) return; // 근처에 공 없으면 그냥 빈 스윙(벌칙 없음)
  const w = { P: .055, G: .1, O: .16 }, d = (st - best.t) * 1000; best.done = true;
  const j = bd <= w.P ? 'P' : bd <= w.G ? 'G' : 'O'; rbJudge(j, d);
}
function rbJudge(j, d) {
  const N = RB.notes.length || 1; S.judge[j]++;
  if (j === 'M') { S.combo = 0; S.life = Math.max(0, S.life - 8); SFX.mitt(); text('OUT', W / 2, V.laneY - V.laneH * 1.25, { size: .6, c1: '#fff', c2: '#ff3b5c', dur: 600, rise: 20, tag: 'jd' }); hudOuts(); hud(); if (S.life <= 0) endGame(); return; }
  S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo); S.life = Math.min(100, S.life + (j === 'P' ? 2 : 1)); hudOuts();
  S.score += 1e6 / N * (j === 'P' ? 1 : j === 'G' ? .7 : .4);
  const lbl = { P: ['HOMERUN', COL.ye, COL.pk], G: ['HIT', '#fff', COL.cy], O: ['BUNT', '#fff', '#7dff9a'] }[j];
  text(lbl[0], W / 2, V.laneY - V.laneH * 1.25, { size: .62, c1: lbl[1], c2: lbl[2], dur: 600, rise: 20, tag: 'jd' });
  SFX.crack(j === 'P' ? .9 : .6); if (j === 'P') vib(12);
  burst(V.hitX, V.laneY, j === 'P' ? 18 : 10, [lbl[1], lbl[2], '#fff'], .8, 600);
  if (RB.flights.length < 8) RB.flights.push({ t0: now(), j, x: V.hitX, y: V.laneY - V.laneH * .2, tx: rnd(.25, .9) * W, ty: (j === 'P' ? rnd(.2, .34) : rnd(.38, .5)) * H, trail: [] });
  if (S.combo > 0 && S.combo % 20 === 0) { text(`${S.combo} COMBO!`, W / 2, H * .3, { size: .8, c1: COL.ye, c2: COL.pk, dur: 1200 }); SFX.crowd(.6); popMascot('cheer'); }
  hud();
}
function stepRhythm() {
  if (S.phase === 'intro' && now() - S.phaseT > 300) { S.phase = 'wait'; rbStart(); }
  if (S.phase !== 'play') return;
  const st = rbTime() - RB.off;
  if (AUTO) for (let i = RB.next; i < RB.notes.length && RB.notes[i].t <= st + .01; i++) if (!RB.notes[i].done) rhythmTap(now());
  while (RB.next < RB.notes.length && (RB.notes[RB.next].done || RB.notes[RB.next].t < st - .16)) { const n = RB.notes[RB.next]; if (!n.done) { n.done = true; rbJudge('M', 0); } RB.next++; }
  $('prog').firstElementChild.style.width = clamp(st / RB.dur * 100, 0, 100) + '%';
  // 가사 한 줄 (지난 단어는 노랗게)
  let li = -1; for (let i = 0; i < RB.lrc.length; i++) if (RB.lrc[i].t <= st + .1) li = i; else break;
  const L = RB.lrc[li]; const key = li + ':' + (L ? L.words.filter(w => w.t <= st).length : 0);
  if (key !== RB.lyKey) { RB.lyKey = key; $('lyric').innerHTML = L ? (L.words.length ? L.words.map(w => w.t <= st ? `<em>${esc(w.s)}</em>` : esc(w.s)).join('') : esc(L.s)) : ''; }
  if (!RB.buf && st > RB.dur) endGame();
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function drawB(t) {
  const st = S.phase === 'play' ? rbTime() - RB.off : -1, y = V.laneY, lh = V.laneH;
  // 타자
  drawBatter(t, V.batFoot.x, V.batFoot.y + lh * .1, V.batH);
  // 날아가는 공들
  RB.flights = RB.flights.filter(f => {
    const u = (t - f.t0) / (f.j === 'P' ? 1100 : 800); if (u >= 1) { if (f.j === 'P') firework(f.tx, f.ty, false); return false; }
    const x = lerp(f.x, f.tx, 1 - Math.pow(1 - u, 2)), yy = lerp(f.y, f.ty, u) - Math.sin(Math.PI * u) * H * .25, r = lerp(lh * .2, lh * .05, u);
    f.trail.push({ x, y: yy }); if (f.trail.length > 10) f.trail.shift();
    g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 1; i < f.trail.length; i++) { const a = i / f.trail.length; g.strokeStyle = f.j === 'P' ? `rgba(255,210,63,${a * .7})` : `rgba(140,220,255,${a * .5})`; g.lineWidth = r * a * 1.5 + 1; g.beginPath(); g.moveTo(f.trail[i - 1].x, f.trail[i - 1].y); g.lineTo(f.trail[i].x, f.trail[i].y); g.stroke(); } g.restore();
    drawBall(x, yy, r, t / 30, f.j === 'P' ? COL.ye : null); return true;
  });
  // 레인 (유리판 + 네온 선)
  g.save();
  const top = y - lh / 2; const gr = g.createLinearGradient(0, top, 0, top + lh); gr.addColorStop(0, '#0a1036e6'); gr.addColorStop(1, '#050820f2');
  g.fillStyle = gr; g.fillRect(0, top, W, lh);
  g.shadowColor = COL.cy; g.shadowBlur = 12; g.strokeStyle = COL.cy; g.lineWidth = 2; g.beginPath(); g.moveTo(0, top); g.lineTo(W, top); g.stroke();
  g.shadowColor = COL.pk; g.strokeStyle = COL.pk; g.beginPath(); g.moveTo(0, top + lh); g.lineTo(W, top + lh); g.stroke(); g.shadowBlur = 0;
  // 박자 줄
  const bpm = RB.song?.measuredBpm || RB.song?.bpm || 120, beat = 60 / bpm, fb = RB.song?.firstBeatSec || 0;
  if (st > -2) { const k0 = Math.ceil((st - fb) / beat - 1); for (let k = k0; ; k++) { const bt = fb + k * beat, x = V.hitX + (bt - st) * V.speed; if (x > W) break; if (x < 0) continue; g.strokeStyle = k % 4 === 0 ? '#ffffff38' : '#ffffff14'; g.lineWidth = k % 4 === 0 ? 2 : 1; g.beginPath(); g.moveTo(x, top + 4); g.lineTo(x, top + lh - 4); g.stroke(); } }
  // 타격 동그라미
  const pulse = st > 0 ? 1 - ((st - fb) / beat % 1) : 0;
  g.strokeStyle = '#fff'; g.lineWidth = 3; g.shadowColor = COL.ye; g.shadowBlur = 10 + 10 * pulse; g.beginPath(); g.arc(V.hitX, y, lh * .36, 0, 7); g.stroke();
  g.globalAlpha = .18 + .2 * pulse; g.fillStyle = COL.ye; g.fill(); g.globalAlpha = 1; g.shadowBlur = 0;
  // 공 (노트)
  for (let i = RB.next; i < RB.notes.length; i++) { const n = RB.notes[i]; if (n.done) continue; const x = V.hitX + (n.t - st) * V.speed; if (x > W + lh) break; if (x < -lh) continue; drawBall(x, y, lh * .27, -(n.t - st) * 8); }
  g.restore();
  // 콤보
  if (S.combo >= 5) { g.save(); g.textAlign = 'center'; g.font = `${V.md * .12}px HRGame, sans-serif`; g.fillStyle = '#ffffffd0'; g.shadowColor = COL.pk; g.shadowBlur = 20; g.fillText(S.combo, W / 2, H * (PORT ? .28 : .3)); g.font = `${V.md * .035}px HRGame, sans-serif`; g.fillText('COMBO', W / 2, H * (PORT ? .28 : .3) + V.md * .05); g.restore(); }
}

// ---------- 그리기 공통 ----------
function drawBg() {
  const f = V.f; if (!on3()) g.drawImage(V.im, f.ox, f.oy, f.iw, f.ih);
  if (!on3()) { const vg = g.createRadialGradient(W / 2, H * .55, V.md * .3, W / 2, H * .55, Math.max(W, H) * .8); vg.addColorStop(0, '#0000'); vg.addColorStop(1, '#000a'); g.fillStyle = vg; g.fillRect(0, 0, W, H); } // 3D 는 화면 마무리(fx3d.js)가 가장자리를 어둡게 함
  if (S.fever) { g.save(); g.globalAlpha = (.12 + .08 * Math.sin(now() / 120)) * (on3() ? .3 : 1); g.fillStyle = COL.ye; g.globalCompositeOperation = 'overlay'; g.fillRect(0, 0, W, H); g.restore(); }
}
function drawFireworks(t) {
  for (let i = fireworks.length - 1; i >= 0; i--) {
    const f = fireworks[i], e = t - f.t0;
    if (!f.boom) { const u = e / 500; if (u >= 1) { f.boom = true; burst(f.x, f.y, f.big ? 90 : 60, f.pal, f.big ? 2.4 : 1.8, 1500, .08, true); FX.push({ k: 'glow', x: f.x, y: f.y, t0: t, dur: 380, c: f.pal[0] }); FX.push({ k: 'ring', x: f.x, y: f.y, t0: t, dur: 500, c: f.pal[0] }); }
      else { const y = lerp(f.sy, f.y, 1 - Math.pow(1 - u, 2)); g.save(); g.fillStyle = '#fff7'; g.beginPath(); g.arc(f.x, y, V.md * .004, 0, 7); g.fill(); g.restore(); } }
    else fireworks.splice(i, 1);
  }
}
function drawFX(t, world) {
  for (let i = FX.length - 1; i >= 0; i--) {
    const f = FX[i], e = t - f.t0, u = e / f.dur; if (u >= 1) { FX.splice(i, 1); continue; }
    if (world !== (f.k === 'spark' || f.k === 'ring' || f.k === 'glow' || f.k === 'bulb')) continue;
    if (e < 0) continue;
    if (f.k === 'bulb') { const a = Math.sin(Math.PI * u), rg = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 3); rg.addColorStop(0, `rgba(255,255,255,${a})`); rg.addColorStop(.3, `rgba(200,230,255,${a * .5})`); rg.addColorStop(1, 'rgba(200,230,255,0)'); g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = rg; g.fillRect(f.x - f.r * 3, f.y - f.r * 3, f.r * 6, f.r * 6); g.restore(); continue; }
    if (f.k === 'spark') { f.px = f.x; f.py = f.y; f.x += f.vx * DT; f.y += f.vy * DT; f.vy += f.grav * V.md * .0004 * DT; const dr = Math.pow(.985, DT); f.vx *= dr; f.vy *= dr;
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = (1 - u) * (f.tw ? .6 + .4 * Math.sin(e / 30 + i) : 1); g.strokeStyle = f.c; g.lineWidth = f.r * 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(f.px, f.py); g.lineTo(f.x, f.y); g.stroke(); g.restore(); }
    else if (f.k === 'glow') { const rg = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, V.md * .22); rg.addColorStop(0, f.c); rg.addColorStop(1, '#0000'); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = (1 - u) * .55; g.fillStyle = rg; g.fillRect(f.x - V.md * .22, f.y - V.md * .22, V.md * .44, V.md * .44); g.restore(); }
    else if (f.k === 'ring') { g.save(); g.globalAlpha = 1 - u; g.strokeStyle = f.c; g.lineWidth = 3; g.beginPath(); g.arc(f.x, f.y, V.md * .2 * u, 0, 7); g.stroke(); g.restore(); }
    else if (f.k === 'text') drawText(f, e, u);
    else if (f.k === 'mascot') { const im = f.im, s = V.md * (PORT ? .3 : .26), inn = Math.min(1, e / 220), out = u > .8 ? (u - .8) / .2 : 0, x = W - s * .95 + s * (1 - inn) + s * out, y = H - s * (MODE === 'b' ? 1.85 : 1.15);
      g.save(); g.translate(x, y); g.rotate(-.12 + Math.sin(e / 90) * .05); g.drawImage(im, 0, 0, s, s); g.restore(); }
  }
}
function drawText(f, e, u) {
  const pop = e < 160 ? 1.6 - .6 * (e / 160) : 1, a = u > .75 ? 1 - (u - .75) / .25 : 1;
  const sz = V.md * .13 * f.size * pop, y = f.y - f.rise * u;
  g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.textBaseline = 'middle'; g.translate(f.x, y); g.transform(1, 0, -.12, 1, 0, 0);
  g.font = `${sz}px HRGame, "Noto Sans KR", sans-serif`;
  const tw = g.measureText(f.s).width, fit = Math.min(1, (W * .92) / tw); g.scale(fit, fit);
  const gr = g.createLinearGradient(0, -sz / 2, 0, sz / 2); gr.addColorStop(0, '#fff'); gr.addColorStop(.45, f.c1); gr.addColorStop(1, f.c2 === '#0000' ? f.c1 : f.c2);
  if (f.c2 !== '#0000') { g.shadowColor = f.c2; g.shadowBlur = sz * .35; }
  g.lineWidth = sz * .1; g.strokeStyle = '#0b0420'; g.strokeText(f.s, 0, 0); g.fillStyle = gr; g.fillText(f.s, 0, 0);
  if (f.sub) { const ss = Math.max(14, sz * .26), sy = sz * .56 + ss * .85; g.shadowBlur = 0; g.font = `800 ${ss}px "Noto Sans KR", sans-serif`; g.lineWidth = 4; g.strokeStyle = '#000c'; g.strokeText(f.sub, 0, sy); g.fillStyle = '#fff'; g.fillText(f.sub, 0, sy); }
  g.restore();
}
function frame() {
  requestAnimationFrame(frame);
  if (!V) return;
  const t = S.paused ? S.pauseAt : now(); DT = clamp((t - lastFrame) / 16.67, 0, 3); lastFrame = t;
  if (S.paused && !redo) return; // 일시정지: 마지막 그림 그대로 (3D 가 켜지거나 꺼지면 한 번만 다시 그림)
  redo = false;
  if (S.on && !S.ended && !S.paused) { if (MODE === 'b') stepRhythm(); else stepPitch(t); }
  g.setTransform(DPR, 0, 0, DPR, 0, 0); B3 = null; if (on3()) g.clearRect(0, 0, W, H);
  { const k = 1 - Math.pow(.94, DT); cam.z = lerp(cam.z, cam.tz, k); cam.x = lerp(cam.x, cam.tx, k); cam.y = lerp(cam.y, cam.ty, k); }
  const sx = shake ? rnd(-shake, shake) : 0, sy = shake ? rnd(-shake, shake) : 0; shake *= Math.pow(.86, DT); if (shake < .4) shake = 0;
  cam.sx = sx; cam.sy = sy; const cine = MODE === 'a' && S.on && S.phase === 'hit' && S.hit && S.hit.cine && !S.hit.landed && t >= S.hit.impact ? S.hit.cine : null; // [D7-08] 홈런 카메라
  if (cine) drawCine(t, cine, sx, sy); else {
  g.save(); g.translate(W / 2 + cam.x + sx, H / 2 + cam.y + sy); g.scale(cam.z, cam.z); g.translate(-W / 2, -H / 2);
  drawBg();
  if (S.on) { if (MODE === 'a') drawA(t); else if (MODE === 'c') drawC(t); else drawB(t); }
  else if (MODE !== 'c') drawPoseItem(SWF.idle, V.batFoot.x, V.batFoot.y, V.batH, .95);
  drawFireworks(t); drawFX(t, true);
  g.restore(); }
  drawFX(t, false);
  if (cine) cineOverlay(t, cine);
  if (MODE === 'c' && S.on) { const p = S.charge ? chargePow(t) : 0; $('gauge').firstElementChild.style.height = p * 100 + '%'; }
  if (flash > 0) { g.fillStyle = `rgba(255,255,255,${flash * .55})`; g.fillRect(0, 0, W, H); flash = Math.max(0, flash - .12 * DT); }
}

// ---------- 끝·결과 ----------
function endGame() {
  if (S.ended) return; S.ended = true; hint('');
  text('GAME SET', W / 2, H * .42, { size: 1.1, c1: '#fff', c2: COL.cy, dur: 1600, rise: 0 });
  SFX.fanfare(false);
  if (VS) vsSend(true);
  setTimeout(() => { bgmStop(); if (RB.src) try { RB.src.onended = null; RB.src.stop(); } catch {} if (VS) vsFinish(); else showResult(); }, 1700);
}
function rankOf() {
  if (MODE === 'b') { const s = S.score; return s >= 990000 ? 'SSS' : s >= 950000 ? 'S' : s >= 900000 ? 'A' : s >= 800000 ? 'B' : s >= 650000 ? 'C' : 'D'; }
  const h = S.hr; return h >= 12 ? 'SSS' : h >= 8 ? 'S' : h >= 5 ? 'A' : h >= 3 ? 'B' : h >= 1 ? 'C' : 'D'; // 3스트라이크 기준
}
function showResult() {
  S.on = false; keepAwake(false); $('hud').hidden = true; $('pitchInfo').hidden = true; $('gauge').hidden = true; $('lyric').hidden = true; $('prog').hidden = true;
  const rk = rankOf(), key = MODE === 'b' ? `best.${RB.song?.id}.${opt.diff}` : `best3.${opt.diff}`, best = store.get(key, null); // 3스트라이크 기록은 예전 아웃 10개 기록과 따로
  const isNew = S.score > 0 && (!best || S.score > best.score);
  if (isNew) store.set(key, { score: Math.round(S.score), hr: S.hr, rank: rk, at: new Date().toISOString().slice(0, 10) });
  $('rRank').textContent = rk; $('rNew').hidden = !isNew; $('rScore').textContent = fmt(S.score);
  const cell = (a, b) => `<div><small>${a}</small><b>${b}</b></div>`;
  $('rGrid').innerHTML = MODE === 'b'
    ? cell('HOMERUN', S.judge.P) + cell('HIT', S.judge.G) + cell('BUNT', S.judge.O) + cell('OUT', S.judge.M) + cell('MAX COMBO', S.maxCombo) + cell('곡', esc(RB.song ? RB.song.title : '-'))
    : cell('홈런', S.hr + '개') + cell('최장 비거리', Math.round(S.longest) + 'm') + cell('총 비거리', fmt(S.total) + 'm') + cell('최대 연속 홈런', S.maxCombo) + cell('안타', S.hits) + cell('던진 공', S.pitches);
  const tk = key.replace(/^best3?\./, m => m === 'best3.' ? 'top3.' : 'top.'), me = { score: Math.round(S.score), hr: S.hr, rank: rk, at: new Date().toISOString().slice(5, 10).replace('-', '/') };
  const top = [...store.get(tk, []), me].sort((a, b) => b.score - a.score).slice(0, 5); store.set(tk, top);
  $('rBest').innerHTML = `<b>이 기기 TOP 5</b>` + top.map((r, i) => `<span class="${r === me ? 'me' : ''}"><i>${i + 1}</i><em>${fmt(r.score)}</em><u>${MODE === 'b' ? r.rank : `홈런 ${r.hr}`}</u><s>${esc(r.at)}</s></span>`).join('');
  const sp = $('rSpray'); sp.hidden = MODE !== 'c'; if (MODE === 'c') drawSpray(sp);
  $('result').classList.add('on'); if (isNew) { SFX.crowd(.7); for (let i = 0; i < 4; i++) setTimeout(() => firework(rnd(.2, .8) * W, rnd(.15, .4) * H, true), i * 300); }
  window.HR_EVT = 'result';
  if (window.DYRank && !S.tut) DYRank.submit({ score: Math.round(S.score), mode: MODE + '-' + opt.diff });   // [D16-01] 팀 순위
}
function drawSpray(c) { // 타구 지도: 홈 아래 가운데, 펜스(122m)는 반지름의 78%
  const x = c.getContext('2d'), w = c.width, h = c.height, P = { x: w / 2, y: h - 10 }, R = h - 16, F = R * .78;
  x.clearRect(0, 0, w, h); x.fillStyle = '#0d3b1f'; x.beginPath(); x.moveTo(P.x, P.y); x.arc(P.x, P.y, R, -Math.PI * .75, -Math.PI * .25); x.closePath(); x.fill();
  x.fillStyle = '#14522b'; x.beginPath(); x.moveTo(P.x, P.y); x.arc(P.x, P.y, F, -Math.PI * .75, -Math.PI * .25); x.closePath(); x.fill();
  x.strokeStyle = '#ffd23f99'; x.lineWidth = 2; x.beginPath(); x.arc(P.x, P.y, F, -Math.PI * .75, -Math.PI * .25); x.stroke();
  x.strokeStyle = '#ffffffaa'; x.beginPath(); x.moveTo(P.x, P.y); x.lineTo(P.x - R * .707, P.y - R * .707); x.moveTo(P.x, P.y); x.lineTo(P.x + R * .707, P.y - R * .707); x.stroke();
  x.font = '12px HRGame, sans-serif'; x.fillStyle = '#ffffffaa'; x.textAlign = 'center'; x.fillText('122m', P.x, P.y - F - 4);
  for (const s of S.spray) { const a = (s.ang - 90) * Math.PI / 180, d = Math.min(R - 4, s.d / 122 * F); x.fillStyle = s.r === 'hr' ? COL.ye : COL.cy; x.shadowColor = x.fillStyle; x.shadowBlur = 6; x.beginPath(); x.arc(P.x + Math.cos(a) * d, P.y + Math.sin(a) * d, 4.5, 0, 7); x.fill(); x.shadowBlur = 0; }
}
function pause(on) {
  if (DU) return; // 대결은 멈출 수 없음
  if (!S.on || S.ended) return; if (on) S.pauseAt = now(); S.paused = on; $('pause').classList.toggle('on', on);
  if (MODE === 'b' && ac) on ? ac.suspend() : ac.resume();
  if (bgmEl) on ? bgmEl.pause() : bgmEl.play().catch(() => {});
  if (!on) { const d = now() - S.pauseAt; for (const f of FX) f.t0 += d; for (const f of fireworks) f.t0 += d; for (const f of RB.flights) f.t0 += d; if (S.swing) S.swing.t += d; if (S.rec) S.rec.t += d;
    if (MODE !== 'b') { S.phaseT += d; if (S.ball) { S.ball.rel += d; S.ball.arrive += d; } if (S.hit) { S.hit.t0 += d; S.hit.impact += d; } if (S.charge) S.charge = null; } }
  keepAwake(!on);
}

// 화면 꺼짐 방지 + 휴대폰 뒤로 가기 = 일시정지 (게임 중 실수로 나가지 않게)
let wake = null;
async function keepAwake(on) { try { if (on && navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); else if (!on && wake) { await wake.release(); wake = null; } } catch {} }
addEventListener('popstate', () => {
  if (VS || DU) { try { history.pushState({ hr: 1 }, ''); } catch {} vsAsk(!$('vsAsk').classList.contains('on')); }
  else if (S.on && !S.ended) { try { history.pushState({ hr: 1 }, ''); } catch {} S.paused ? $('pQuit').click() : pause(true); }
  else if ($('result').classList.contains('on')) $('rTitle').click();
  else if ($('tut').classList.contains('on')) { $('tut').classList.remove('on'); $('title').classList.add('on'); }
});

// ---------- 타이틀 ----------
const HOW = {
  a: `타석 뒤에서 보는 진짜 홈런 한 방!<br>공이 <b>동그라미에 딱 맞을 때</b> ${LOC ? (matchMedia('(pointer:coarse)').matches ? '<b>동그라미 안</b>을 톡' : '<b>동그라미 안</b>을 클릭') + '. 존 밖 볼은 참으면 볼, 4볼이면 스트라이크 1개 지움' : matchMedia('(pointer:coarse)').matches ? '화면 아무 데나 톡' : '스페이스 바나 마우스 클릭'}. <b>3스트라이크</b>면 삼진 아웃, 끝!`,
  b: '응원가 박자에 맞춰 공이 와요!<br>공이 <b>왼쪽 동그라미에 닿을 때</b> 톡. 리듬게임처럼 콤보를 이어 가요.',
  c: '야구장을 위에서 내려다봐요!<br><b>꾹 눌러 힘을 모으고</b> 공이 오면 손을 떼요. 빠르면 왼쪽, 늦으면 오른쪽으로 날아가요.',
};
function titleInit() {
  document.body.classList.add('m' + MODE);
  $('tTeam').textContent = (CFG.team?.en || '') + (MODE === 'b' ? ' · RHYTHM' : '');
  $('tKo').textContent = `${CFG.team?.short || ''} 홈런 한 방`;
  $('tHow').innerHTML = HOW[MODE];
  if (CFG.mascot?.cheer) $('tMascot').src = CFG.mascot.cheer;
  $('tHome').href = CFG.home || '../'; if (CFG.home === 'back') $('tHome').onclick = e => { e.preventDefault(); history.back(); };
  $('tBgm').checked = opt.bgm; $('tBgm').onchange = e => { opt.bgm = e.target.checked; store.set('bgm', opt.bgm); };
  $('tVib').checked = opt.vib; $('tVib').onchange = e => { opt.vib = e.target.checked; store.set('vib', opt.vib); };
  if (MODE === 'b') { $('tBgm').parentElement.hidden = true; songCards(); }
  showBest();
  $('tStart').onclick = start;
  if (window.DYRank) {   // [D16-01] 🏆 순위 버튼 (타이틀 · 결과)
    const mk = (cls, after) => { const b = document.createElement('button'); b.className = cls; b.textContent = '🏆 순위'; b.onclick = () => DYRank.open({ mode: MODE + '-' + opt.diff }); after.insertAdjacentElement('afterend', b); };
    mk('sub', $('tStart')); mk('sub', $('rAgain'));
    DYRank.setup({ game: 'homerun', modes: { [MODE + '-hard']: '' }, unit: '점' });
  }
  if (MODE === 'a') { $('tPractice').hidden = false; $('tPractice').onclick = practice; }
  vsInit(); duInit();
  $('rAgain').onclick = () => { $('result').classList.remove('on'); start(); };
  $('rTitle').onclick = () => { $('result').classList.remove('on'); $('title').classList.add('on'); showBest(); };
  $('hBack').onclick = () => VS || DU ? vsAsk(true) : pause(true);
  $('pResume').onclick = () => pause(false);
  $('pQuit').onclick = () => { if (S.tut) { S.tut = null; tutCoach(''); $('hud').classList.remove('tut'); } $('pause').classList.remove('on'); S.on = false; S.ended = true; S.paused = false; keepAwake(false); bgmStop(); if (RB.src) try { RB.src.onended = null; RB.src.stop(); } catch {} $('hud').hidden = true; ['pitchInfo', 'gauge', 'lyric', 'prog', 'hint'].forEach(i => $(i).hidden = true); FX.length = 0; $('title').classList.add('on'); showBest(); };
}
function showBest() {
  const b = MODE === 'b' ? (opt.song ? store.get(`best.${opt.song}.${opt.diff}`, null) : null) : store.get(`best3.${opt.diff}`, null);
  $('tBest').innerHTML = b ? `최고 기록 <b>${fmt(b.score)}</b> · ${b.rank}${MODE !== 'b' ? ` · 홈런 ${b.hr}개` : ''}` : '아직 기록이 없어요. 첫 홈런을 쳐 봐요!';
}
async function songCards(reroll) {
  const box = $('tSongs'); box.hidden = false; box.innerHTML = '<button class="shuf" disabled>곡 불러오는 중…</button>';
  const ids = (await songList()).filter(i => /_entry$|_ex\d$/.test(i)); if (!ids.length) { box.innerHTML = '<button class="shuf" disabled>곡 목록을 못 불러왔어요</button>'; return; }
  let pickIds = []; const pool = [...ids];
  if (opt.song && ids.includes(opt.song) && !reroll) pickIds.push(opt.song);
  while (pickIds.length < 6 && pool.length) { const i = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; if (!pickIds.includes(i)) pickIds.push(i); }
  const ms = (await Promise.all(pickIds.map(songMeta))).filter(Boolean);
  if (!opt.song || !ms.find(m => m.id === opt.song)) opt.song = ms[0]?.id;
  box.innerHTML = ms.map(m => `<button data-id="${m.id}" class="${m.id === opt.song ? 'sel' : ''}"><b>${esc(m.title)}</b><span>${esc(m.player)} · ${m.grade}학년 · ${Math.round(m.measuredBpm || m.bpm)}BPM</span></button>`).join('') + '<button class="shuf" id="tShuf">🔀 다른 곡 보기</button>';
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'tShuf') return songCards(true); opt.song = b.dataset.id; store.set('song', opt.song); box.querySelectorAll('button[data-id]').forEach(x => x.classList.toggle('sel', x === b)); showBest(); SFX.tick(); };
  showBest();
}
// ---------- 연습(튜토리얼): 처음 한 번 자동, 타이틀에서 다시 하기 ----------
const TUT_GOAL = 3; // 공 3개를 앞으로 쳐 내면 연습 끝
const tutSeen = () => !!store.get('tut', false);
function tutCard(step) { // 0: 시작 안내, 1: 연습 끝 안내
  const c = $('tutCard'), touch = matchMedia('(pointer:coarse)').matches, tap = LOC ? (touch ? '<b>동그라미 안</b>을 톡' : '<b>동그라미 안</b>을 클릭') : touch ? '화면 아무 데나 <b>톡</b>' : '<b>스페이스 바</b>나 <b>클릭</b>';
  c.innerHTML = step === 0 ? `<small>PRACTICE</small><h2>연습해 볼까요?</h2>
    <ol><li><i class="tR"></i><span>공이 날아오면 <b>동그라미</b>가 점점 작아져요.</span></li>
    <li><i class="tD"></i><span>작아진 동그라미가 <b>하얀 점선에 딱 겹칠 때</b> ${tap}!</span></li>
    <li><i class="tB"></i><span>빠르면 왼쪽, 늦으면 오른쪽으로 날아가요. <b>공 ${TUT_GOAL}개</b>만 쳐 보면 끝!</span></li></ol>
    <div class="tBtns"><button class="sub" id="tutSkip">건너뛰기</button><button class="go" id="tutGo">연습 시작</button></div>`
  : `<small>READY</small><h2>잘했어요!</h2>
    <ol><li><i class="tF"></i><span><b>홈런 3번 연속</b>이면 FEVER! 점수 1.5배.</span></li>
    <li><i class="tG"></i><span><b>금색 공</b>은 홈런이면 점수 2배 + 스트라이크 1개 지움.</span></li>
    <li><i class="tO"></i><span>헛스윙·안 치면 스트라이크. <b>3스트라이크</b>면 삼진 아웃, 끝! (파울은 괜찮아요)${LOC ? ' 존 밖 <b>볼</b>은 참으면 OK, 4볼이면 스트라이크 1개 지움.' : ''}</span></li></ol>
    <div class="tBtns"><button class="sub" id="tutAgain">다시 연습</button><button class="go" id="tutPlay">진짜 시작</button></div>`;
  $('tut').classList.add('on');
  const q = id => c.querySelector('#' + id);
  if (step === 0) { q('tutGo').onclick = () => { $('tut').classList.remove('on'); tutBegin(); }; q('tutSkip').onclick = () => { $('tut').classList.remove('on'); store.set('tut', true); realStart(); }; }
  else { q('tutAgain').onclick = () => { $('tut').classList.remove('on'); tutBegin(); }; q('tutPlay').onclick = () => { $('tut').classList.remove('on'); realStart(); }; }
}
function tutCoach(s, kind) { const b = $('tutBar'); b.hidden = !s; b.innerHTML = s ? `<b>연습 ${Math.min(S.tut?.ok || 0, TUT_GOAL)}/${TUT_GOAL}</b>${s}` : ''; b.className = kind || ''; }
function tutBegin() {
  keepAwake(true); newGame(); S.tut = { ok: 0, tries: 0 }; S.phaseT = now(); hint('');
  $('hud').classList.add('tut'); tutCoach('공을 잘 보다가 <b>동그라미가 점선에 겹칠 때</b> 톡!');
  window.HR_EVT = 'tut';
}
function tutMiss(kind) {
  const t = S.tut; t.tries++; SFX.mitt(); vib(30);
  const early = S.swing && S.swing.d < 0;
  text(kind === 'look' ? '다시 해 봐요' : early ? '조금 빨라요' : '조금 늦어요', W / 2, H * .4, { c1: '#fff', c2: '#ff3b5c', size: .7 });
  tutCoach(kind === 'look' ? '공이 오면 <b>동그라미가 점선에 겹칠 때</b> 톡! 빨간 글자 「지금 톡!」을 보세요' : early ? '너무 빨리 쳤어요. <b>동그라미가 점선까지 작아질 때</b>까지 기다려요' : '조금 늦었어요. 동그라미가 <b>점선에 닿자마자</b> 톡!', 'warn');
}
function tutHit(h) {
  const t = S.tut; t.ok++; t.tries++;
  const great = h.j === 'P' || h.res === 'hr';
  text(h.res === 'hr' ? 'HOMERUN!' : great ? 'GREAT!' : 'NICE!', W / 2, H * .36, { size: h.res === 'hr' ? 1 : .8, c1: COL.ye, c2: COL.pk, sub: earlyLate(h.d) });
  if (h.res === 'hr') { SFX.fanfare(false); SFX.crowd(.6); for (let i = 0; i < 2; i++) setTimeout(() => firework(h.land?.x ?? W / 2, (h.land?.y ?? H * .4) - H * .1, false), i * 250); } else SFX.crowd(.35);
  tutCoach(t.ok >= TUT_GOAL ? '좋아요! 연습 끝' : t.ok === 1 ? '맞혔어요! 이번엔 <b>더 딱 맞게</b> 쳐서 홈런을 노려 봐요' : '한 개만 더!', 'good');
}
function tutDone() {
  store.set('tut', true); S.on = false; S.ended = true; S.tut = null; keepAwake(false); bgmStop();
  $('hud').hidden = true; $('hud').classList.remove('tut'); tutCoach(''); $('pitchInfo').hidden = true; hint('');
  tutCard(1); window.HR_EVT = 'tutDone';
}

// ================= [D32-02] 친구랑 대결 (홈런 더비 대결) =================
//   방장이 정한 씨앗으로 모두에게 똑같은 공 VS.n 개. 맞았는지는 각자 폰이 판정하고 점수만 주고받음 → 느린 폰도 공평
//   스트라이크로 끝나지 않고 모두 같은 개수를 침. 팀 순위·기기 최고 기록에는 넣지 않음(대결 전적만 기기에 따로)
//   연결·대기실은 ../net.js (DYNet). 점수판 자리 시안: ?vb=a 위 띠 / b 옆 목록 / c 아래 띠 (기본 config.js vb)
const VS_ON = MODE === 'a' && !!window.DYNet && (CFG.vs === true || QS.has('vs') || QS.has('room'));
const VB = ['a', 'b', 'c'].includes(QS.get('vb')) ? QS.get('vb') : (CFG.vb || 'a');
const VS_N = 10;
function vsInit() {
  if (!VS_ON || !DYNet.enabled()) return;
  document.body.classList.add('vb-' + VB);
  const b = $('tVs'); b.hidden = false; b.onclick = () => vsOpen('');
  $('vsLeave').onclick = () => vsQuit(); $('vsStay').onclick = () => vsAsk(false);
  $('vsAgain').onclick = () => { const s = (VS || DU || {}).ses; if (s) s.toLobby(); }; $('vsExit').onclick = () => vsQuit();
  const c = QS.get('vg') === 'duel' ? '' : DYNet.roomFromUrl(); if (c) setTimeout(() => vsOpen(c), 300); // QR 로 들어옴 (투수 vs 타자 방은 duInit 이 엶)
}
function vsOpen(code) {
  audio();
  DYNet.lobby({
    game: 'homerun', title: '홈런 더비 대결', icon: '⚾', min: 2, max: 6, join: code, countText: '모두 같은 공이 와요!',
    rules: `모두에게 <b>똑같은 공 ${VS_N}개</b>가 와요. 점수가 가장 높은 사람이 이겨요. 스트라이크를 당해도 끝나지 않아요.`,
    setup: () => ({ seed: 1 + Math.floor(Math.random() * 2e6), n: VS_N }),
    onCount: n => { try { SFX.tick(n === 1); } catch {} },
    onStart: vsStart,
    onLobby: () => { vsClean(); $('title').classList.remove('on'); },
    onExit: () => { vsClean(); VS = null; DU = null; $('title').classList.add('on'); showBest(); },
  });
}
function vsStart(ses) {
  vsClean();
  VS = { ses, seed: (ses.setup.seed >>> 0) || 1, n: clamp(ses.setup.n | 0 || VS_N, 3, 30), P: {}, over: false, key: '' };
  for (const p of ses.players) VS.P[p.id] = { id: p.id, name: p.name, me: p.me, score: 0, hr: 0, n: 0, best: 0, done: false, left: p.left };
  ses.on('s', (d, id) => { const p = VS && VS.P[id]; if (!p || !d || p.me) return;
    p.score = clamp(+d.score || 0, 0, 9e6); p.hr = clamp(d.hr | 0, 0, 99); p.n = clamp(d.n | 0, 0, VS.n); p.best = clamp(+d.best || 0, 0, 200); if (d.done) p.done = true; vsBar(); if (VS.over) vsResult(); });
  ses.on('left', id => { const p = VS && VS.P[id]; if (p) { p.left = true; vsBar(); if (VS.over) vsResult(); } });
  S.tut = null; tutCoach(''); $('hud').classList.remove('tut'); $('title').classList.remove('on'); $('result').classList.remove('on');
  if (document.documentElement.requestFullscreen && matchMedia('(pointer:coarse)').matches) document.documentElement.requestFullscreen().catch(() => {});
  try { if (!history.state || !history.state.hr) history.pushState({ hr: 1 }, ''); } catch {}
  keepAwake(true); newGame(); S.phaseT = now(); hint('똑같은 공 ' + VS.n + '개! 동그라미 안을 딱 맞게 톡'); window.HR_EVT = 'vsplay';
  $('vsBar').hidden = false; vsBar();
}
function vsMe() { return VS && Object.values(VS.P).find(p => p.me); }
function vsSend(done) {
  if (!VS) return; const me = vsMe(); if (!me) return;
  me.score = Math.round(S.score); me.hr = S.hr; me.n = Math.min(S.pitches, VS.n); me.best = Math.round(S.longest); if (done) me.done = true;
  const k = [me.score, me.hr, me.n, me.done].join('|'); if (k === VS.key) return; VS.key = k;
  VS.ses.send('s', { score: me.score, hr: me.hr, n: me.n, best: me.best, done: me.done });
  vsBar();
}
function vsStrike(kind) { // 대결: 스트라이크를 당해도 끝나지 않음 (연속 홈런만 끊김)
  S.combo = 0; S.fever = false; S.judge.M++; S.vsK = (S.vsK || 0) + 1; hud(); SFX.mitt(); vib(40); shake = 3;
  text(kind === 'look' ? 'STRIKE!' : 'SWING & MISS', W / 2, H * .4, { c1: '#fff', c2: '#ff3b5c', size: .85, sub: kind === 'look' ? (S.ball?.loc !== 'ball' ? '스트라이크 존에 들어왔어요' : '안 쳤어요') : S.swing?.off ? '동그라미 밖을 눌렀어요' : S.ball?.loc === 'ball' && S.swing ? '볼에 방망이가 나갔어요' : S.swing && S.swing.d < 0 ? '너무 빨랐어요' : '너무 늦었어요' });
  vsSend();
}
function vsOrder() { return Object.values(VS.P).sort((a, b) => b.score - a.score || b.hr - a.hr || b.best - a.best || (a.name < b.name ? -1 : 1)); }
function vsBar() { // 경기 중 점수판 (모두의 점수·몇 번째 공)
  if (!VS) return; const el = $('vsBar');
  el.innerHTML = vsOrder().map((p, i) => `<li class="${p.me ? 'me' : ''}${p.left ? ' left' : ''}${p.done ? ' done' : ''}"><i>${i + 1}</i><span>${esc(p.name)}</span><b>${fmt(p.score)}</b><small>${p.left ? '나감' : p.done ? '끝' : p.n + '/' + VS.n}</small></li>`).join('');
}
function vsAsk(on) { if (!VS && !DU) return; $('vsAsk').classList.toggle('on', !!on); } // 대결은 멈출 수 없어서 「나갈까요?」만 물음 (경기는 계속 흐름)
function vsClean() { // 화면만 정리 (연결은 그대로)
  S.on = false; S.ended = true; S.paused = false; keepAwake(false); bgmStop(); FX.length = 0;
  $('hud').hidden = true; ['pitchInfo', 'gauge', 'lyric', 'prog', 'hint', 'vsBar'].forEach(i => $(i).hidden = true);
  ['vsRes', 'vsAsk', 'pause'].forEach(i => $(i).classList.remove('on')); $('duPick').hidden = true; $('vsBar').className = '';
}
function vsQuit() { const s = (VS && VS.ses) || (DU && DU.ses); vsClean(); VS = null; DU = null; if (s) s.leave(); else { $('title').classList.add('on'); showBest(); } }
function vsFinish() { // 내 공을 다 침 → 시상대 (다른 친구가 끝날 때까지 기다리며 실시간으로 바뀜)
  if (!VS) return; VS.over = true; VS.t1 = now(); S.on = false; keepAwake(false);
  $('hud').hidden = true; $('pitchInfo').hidden = true; $('vsBar').hidden = true; $('vsAsk').classList.remove('on');
  $('vsRes').classList.add('on'); window.HR_EVT = 'vsresult'; vsResult();
  const t = setInterval(() => { if (!VS || !VS.over) return clearInterval(t); vsResult(); }, 1000);
}
function vsResult() {
  if (!VS || !VS.over) return;
  const L = vsOrder(), wait = L.filter(p => !p.done && !p.left), slow = now() - VS.t1 > 90000; // 1분 30초 넘게 안 끝난 친구는 기다리지 않음
  const fin = !wait.length || slow, me = vsMe(), rank = L.indexOf(me) + 1, medal = ['🥇', '🥈', '🥉'];
  $('vsHead').textContent = fin && rank === 1 && L.length > 1 ? 'YOU WIN!' : 'GAME SET';
  $('vsMsg').textContent = fin ? (rank === 1 ? '1등! 오늘의 홈런왕이에요' : `${rank}등이에요. 한 판 더 해 볼까요?`) : `친구가 치는 중이에요… (${wait.map(p => p.name).join(', ')})`;
  $('vsList').innerHTML = L.map((p, i) => `<li class="${p.me ? 'me' : ''}${p.left ? ' left' : ''}"><i>${fin && i < 3 ? medal[i] : i + 1}</i><span>${esc(p.name)}</span><b>${fmt(p.score)}</b><small>홈런 ${p.hr}${p.best ? ' · ' + p.best + 'm' : ''}${p.left ? ' · 나감' : p.done ? '' : ' · ' + p.n + '/' + VS.n}</small></li>`).join('');
  const host = VS.ses.isHost, gone = VS.ses.hostGone;
  $('vsAgain').hidden = gone; $('vsAgain').disabled = host && !fin; $('vsAgain').textContent = host ? '한 판 더' : '대기실로';
  $('vsNote').textContent = gone ? '방장이 나갔어요. 다시 하려면 방을 새로 만들어요.' : host ? (fin ? '「한 판 더」를 누르면 모두 대기실로 모여요' : '모두 끝나면 다시 할 수 있어요') : '방장이 「한 판 더」를 누르면 다시 시작해요';
  if (fin && !VS.saved) { VS.saved = true; VS.ses.record(rank === 1 && L.length > 1);
    if (rank === 1) { SFX.fanfare(true); SFX.crowd(.8); for (let i = 0; i < 4; i++) setTimeout(() => firework(rnd(.2, .8) * W, rnd(.15, .4) * H, true), i * 300); } }
}

// ================= [D32-04] 투수 vs 타자 (1:1) =================
//   둘이서 투수와 타자를 번갈아 함. 투수는 구종과 자리를 골라 던지고, 타자는 홈런 한 방 그대로 침. 한 사람이 DU_AB 타석(삼진·볼넷·안타·홈런이면 한 타석 끝)을 치면 공수 교대, 점수가 높은 쪽이 승리
//   공 개수로 끊지 않는 까닭: 투수가 볼만 던져 시간을 보내는 꼼수를 막으려고 (볼넷은 타자 +DU_WALK 점, 볼을 건드리면 멀리 안 나감)
//   타자 폰이 판정과 점수를 맡음(타격은 손맛이 중요해서 타자 폰에서 바로 판정). 투수 폰은 같은 공을 0.25초 늦게 따라 그리며 타자의 스윙·결과를 받아 보여 줌
//   주고받는 것: pitch(구종·자리) → sw(스윙) → res(결과·볼카운트·점수). 팀 순위·기기 최고 기록에는 넣지 않음. 투수 화면 시안: ?vp=a 한 화면+던지기 버튼 / b 큰 표적판 바로 던지기 / c 두 단계 큰 카드
const DU_ON = MODE === 'a' && LOC && !!window.DYNet && (CFG.duel === true || QS.has('vs') || QS.get('vg') === 'duel');
const DUP = ['a', 'b', 'c'].includes(QS.get('vp')) ? QS.get('vp') : (['a', 'b', 'c'].includes(CFG.vp) ? CFG.vp : 'a');
const DU_KINDS = { four: ['직구', '곧고 가장 빠른 공'], slider: ['슬라이더', '옆으로 휘는 공'], curve: ['커브', '크게 떨어지는 공'], change: ['체인지업', '느리게 가라앉는 공'], fork: ['포크', '끝에서 뚝 떨어지는 공'], eephus: ['아리랑볼', '아주 느린 높은 공'] };
const DU_AB = clamp(CFG.duelAB | 0 || 5, 2, 9), DU_WALK = 800, DU_MAXP = 45, DU_CLOCK = 12; // 타석 수 · 볼넷 점수 · 공 개수 안전 한도(파울이 끝없이 이어질 때) · 고르는 시간(초)
const duBat = () => (DU.first + DU.half) % 2; // 지금 타자 (DU.P 의 번호)
function duInit() {
  if (!DU_ON || !DYNet.enabled()) return;
  document.body.classList.add('vp-' + DUP, 'vb-' + VB);
  $('vsLeave').onclick = () => vsQuit(); $('vsStay').onclick = () => vsAsk(false); $('vsAgain').onclick = () => { const s = (VS || DU || {}).ses; if (s) s.toLobby(); }; $('vsExit').onclick = () => vsQuit();
  const b = $('tDuel'); b.hidden = false; b.onclick = () => duOpen('');
  $('dpKinds').innerHTML = Object.keys(DU_KINDS).map(k => `<button type="button" data-k="${k}"><b>${DU_KINDS[k][0]}</b><i>${PITCH[k].v}km/h</i><small>${DU_KINDS[k][1]}</small></button>`).join('');
  let pad = ''; const nm = ['맨 왼쪽', '왼쪽', '가운데', '오른쪽', '맨 오른쪽'], ny = ['맨 위', '위', '가운데', '아래', '맨 아래'];
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const inn = Math.abs(x) <= 1 && Math.abs(y) <= 1; pad += `<button type="button" data-x="${x}" data-y="${y}" class="${inn ? 'in' : 'out'}" aria-label="${ny[y + 2]} ${nm[x + 2]} ${inn ? '스트라이크' : '볼'}"></button>`; }
  $('dpPad').innerHTML = pad;
  $('dpKinds').onclick = e => { const k = e.target.closest('button'); if (!k || !DU) return; DU.sel.k = k.dataset.k; if (DUP === 'c') DU.sel.step = 2; SFX.tick(); duPanelDraw(); };
  $('dpPad').onclick = e => { const c = e.target.closest('button'); if (!c || !DU) return; DU.sel.cell = [+c.dataset.x, +c.dataset.y]; if (DUP === 'a') { SFX.tick(); duPanelDraw(); } else duThrow(); };
  $('dpGo').onclick = () => duThrow(); $('dpBack').onclick = () => { if (DU) { DU.sel.step = 1; duPanelDraw(); } };
  if (QS.get('vg') === 'duel') { const c = DYNet.roomFromUrl(); if (c) setTimeout(() => duOpen(c), 300); } // QR 로 들어옴
}
function duOpen(code) {
  audio();
  DYNet.lobby({
    game: 'homerun-duel', title: '투수 vs 타자', icon: '⚾', min: 2, max: 2, join: code, query: 'vg=duel', countText: '한 명은 투수, 한 명은 타자!',
    rules: `둘이서 <b>투수와 타자</b>를 번갈아 해요. 투수는 구종과 자리를 골라 던지고, 타자는 홈런 한 방처럼 쳐요. <b>${DU_AB}타석</b>씩 치고 점수가 높은 사람이 이겨요. 볼 4개면 볼넷 +${DU_WALK}점!`,
    setup: () => ({ seed: 1 + Math.floor(Math.random() * 2e6), first: Math.random() < .5 ? 0 : 1 }),
    onCount: n => { try { SFX.tick(n === 1); } catch {} },
    onStart: duStart,
    onLobby: () => { duPanel(false); vsClean(); DU = null; $('title').classList.remove('on'); },
    onExit: () => { duPanel(false); vsClean(); DU = null; $('title').classList.add('on'); showBest(); },
  });
}
function duStart(ses) {
  vsClean(); duPanel(false);
  const ps = ses.players.slice(0, 2); if (ps.length < 2) return ses.leave();
  DU = { ses, seed: (ses.setup.seed >>> 0) || 1, first: ses.setup.first ? 1 : 0, half: 0, n: 0, st: 'intro', role: 'bat', h: { s: 0, b: 0, o: 0, ab: 0 }, res: null, swq: null, early: null, over: false, pickT: 0,
    sel: { k: 'four', cell: [0, 0], step: 1 }, P: ps.map(p => ({ id: p.id, name: p.name, me: p.me, score: 0, hr: 0, k: 0, done: false, left: p.left })) };
  DU.mi = Math.max(0, DU.P.findIndex(p => p.me));
  ses.on('pitch', m => duOnPitch(m));
  ses.on('sw', m => { if (DU && DU.role === 'pit' && m && m.h === DU.half && m.n === DU.n) DU.swq = m; });
  ses.on('res', m => { if (DU && DU.role === 'pit' && m && m.h === DU.half && m.n === DU.n) DU.res = m; });
  ses.on('left', id => { const p = DU && DU.P.find(x => x.id === id); if (!p || p.left) return; p.left = true; duFinish(true); });
  S.tut = null; tutCoach(''); $('hud').classList.remove('tut'); $('title').classList.remove('on'); $('result').classList.remove('on');
  if (document.documentElement.requestFullscreen && matchMedia('(pointer:coarse)').matches) document.documentElement.requestFullscreen().catch(() => {});
  try { if (!history.state || !history.state.hr) history.pushState({ hr: 1 }, ''); } catch {}
  keepAwake(true); window.HR_EVT = 'duel'; duHalfStart(0);
}
function duHalfStart(h) { // 한 사람의 공격 시작 (0 = 먼저 공격, 1 = 공수 교대 뒤)
  if (!DU || DU.over) return;
  DU.half = h; DU.role = duBat() === DU.mi ? 'bat' : 'pit'; DU.n = 0; DU.h = { s: 0, b: 0, o: 0, ab: 0 }; DU.res = null; DU.swq = null; DU.st = 'intro'; DU.sel = { k: 'four', cell: [0, 0], step: 1 };
  newGame(); S.phaseT = now(); $('vsBar').hidden = false; $('vsBar').className = 'du'; duBar();
  text(DU.role === 'bat' ? '내가 타자!' : '내가 투수!', W / 2, H * .28, { size: .8, c1: COL.ye, c2: COL.pk, dur: 1900, rise: 0, sub: DU.role === 'bat' ? '투수가 고른 공을 쳐요' : '구종과 자리를 골라 던져요' });
  hint(DU.role === 'bat' ? '투수가 고른 공이 와요. 동그라미 안을 딱 맞게 톡!' : '');
}
function duReady() { // 다음 공: 투수는 고르고, 타자는 기다림
  if (S.swing) { const p = batPose(now()), k = p[2] >= .5 && p[1] != null ? p[1] : p[0]; S.rec = k === SWF.idle ? null : { k, t: now() }; }
  S.phase = 'idle'; S.phaseT = now(); S.ball = null; S.swing = null; S.hit = null; S.charge = null;
  DU.st = 'pick'; DU.pickT = now(); DU.res = null; DU.swq = null;
  const e = DU.early; if (e && DU.role === 'bat' && e.h === DU.half && e.n === DU.n + 1) { DU.early = null; return duPitch(e); }
  if (DU.role === 'pit') { duPanel(true); if (AUTO) setTimeout(() => duThrow(true), 700); } else hint('투수가 공을 고르는 중…');
}
function duPanel(on) {
  const el = $('duPick'); el.hidden = !on; if (!on || !DU) return;
  DU.sel.step = 1; duPanelDraw();
}
function duPanelDraw() {
  const s = DU.sel, el = $('duPick'); el.dataset.step = s.step;
  $('dpTitle').textContent = DUP === 'c' ? (s.step === 1 ? '① 어떤 공을 던질까요?' : `② ${DU_KINDS[s.k][0]} · 어디로 던질까요?`) : DUP === 'b' ? '구종을 고르고, 자리를 누르면 바로 던져요' : '구종과 자리를 고르고 「던지기!」';
  for (const b of $('dpKinds').children) b.classList.toggle('on', b.dataset.k === s.k);
  for (const b of $('dpPad').children) b.classList.toggle('on', DUP === 'a' && +b.dataset.x === s.cell[0] && +b.dataset.y === s.cell[1]);
}
function duMake(k, cell) { // 던질 공 정하기 — 고른 칸 안에서 조금 흔들리고, 스트라이크는 가끔(8%) 한가운데로 몰리는 실투
  const n = DU.n + 1, R = seeded(DU.half * 100 + n), u = (a, b) => a + R() * (b - a), [cx, cy] = cell, inn = Math.abs(cx) <= 1 && Math.abs(cy) <= 1, r2 = v => Math.round(v * 100) / 100;
  let loc = inn ? 'str' : 'ball', aim;
  if (inn && R() < .08) { loc = 'mis'; aim = [u(-.6, .6), u(-.7, .7)]; }
  else aim = [Math.abs(cx) === 2 ? Math.sign(cx) * (ZW + u(1.6, 2.6)) : cx * ZW * .66 + u(-.6, .6), Math.abs(cy) === 2 ? Math.sign(cy) * (ZH + u(1.6, 2.6)) : cy * ZH * .66 + u(-.7, .7)];
  return { h: DU.half, n, k: DU_KINDS[k] ? k : 'four', loc, aim: [r2(aim[0]), r2(aim[1])], jit: r2(1 + (R() * 2 - 1) * dzv().jit), sd: r2(u(0, 6.28)), kv: r2(u(-1.5, 1.5)) };
}
function duThrow(auto) {
  if (!DU || DU.role !== 'pit' || DU.st !== 'pick' || DU.over) return;
  const ks = Object.keys(DU_KINDS), m = auto === true ? duMake(pick(ks), [Math.floor(rnd(-2, 3)), Math.floor(rnd(-2, 3))]) : duMake(DU.sel.k, DU.sel.cell);
  DU.st = 'sent'; duPanel(false); SFX.tick(true); DU.ses.send('pitch', m);
  setTimeout(() => { if (DU && !DU.over && DU.half === m.h) duPitch(m); }, 250); // 타자 폰이 받는 시간만큼 늦게 따라 그림
}
function duOnPitch(m) {
  if (!DU || !m || DU.over) return;
  if (m.h === DU.half + 1 || (m.h === DU.half && DU.role === 'bat' && DU.st !== 'pick' && m.n === DU.n + 1)) { DU.early = m; return; } // 내 폰이 아직 정리 중 → 준비되면 씀
  if (m.h !== DU.half || m.n !== DU.n + 1) return;
  if (DU.role === 'pit') { if (!m.auto || DU.st !== 'pick') return; duPanel(false); DU.st = 'sent'; } // 타자 폰이 대신 던져 줌 (내가 너무 오래 조용했음)
  duPitch(m);
}
function duPitch(m) { // 두 폰 모두: 정해진 공을 던지기 시작
  if (!DU || DU.over || !S.on || m.n !== DU.n + 1) return;
  DU.n = m.n; DU.st = 'fly'; DU.res = null; DU.swq = null; hint(''); S.pitches = m.n; S.pt = 'rOver';
  const P = PITCHERS[S.pt], k = DU_KINDS[m.k] ? m.k : 'four', z = dzv(), loc = ['str', 'ball', 'mis'].includes(m.loc) ? m.loc : 'str', a = Array.isArray(m.aim) ? m.aim : [0, 0];
  const rel = PITCH.four.v / (PITCH[k].v * P.velo), jit = clamp(+m.jit || 1, .9, 1.1);
  const T = .95 * (1 + (rel - 1) * (PITCH[k].lob ? 1 : z.spread)) * jit * SPEED[opt.diff] * 1000 * (loc === 'mis' ? 1.06 : 1);
  const kmh = Math.round(PITCH[k].v * P.velo * (2 - jit) * (loc === 'mis' ? .96 : 1) + clamp(+m.kv || 0, -2, 2));
  if (S.swing) { const p = batPose(now()), f = p[2] >= .5 && p[1] != null ? p[1] : p[0]; S.rec = f === SWF.idle ? null : { k: f, t: now() }; }
  S.ball = { k, pt: S.pt, T, kmh, rel: 0, arrive: 0, spin: 0, seed: +m.sd || 0, aim: [clamp(+a[0] || 0, -7, 7), clamp(+a[1] || 0, -8, 8)], loc, gold: false };
  S.phase = 'wait'; S.phaseT = now(); S.waitMs = 350; S.swing = null; S.hit = null; S.charge = null; hudOuts(); duBar();
  if (DU.role === 'pit' && loc === 'mis') setTimeout(() => DU && text('앗, 실투!', W / 2, H * .3, { size: .6, c1: '#fff', c2: '#ff3b5c', dur: 1300, rise: 0, sub: '공이 한가운데로 몰렸어요' }), 1400);
}
function duSw(hit) { // 타자 폰: 스윙을 투수 폰에 알림 (공 도착 시각 기준 몇 ms 에 휘둘렀나)
  if (!DU || DU.role !== 'bat' || !S.ball || !S.swing) return; const sw = S.swing, h = S.hit, off = Math.round(sw.t - S.ball.arrive);
  DU.ses.send('sw', hit && h ? { h: DU.half, n: DU.n, off, hit: 1, j: h.j, d: Math.round(h.d), dist: Math.round(h.dist * 10) / 10, ang: Math.round(h.ang * 10) / 10 } : { h: DU.half, n: DU.n, off, hit: 0, d: Math.round(sw.d || 0), o: sw.off ? 1 : 0 });
}
function duPlaySw(q, t) { // 투수 폰: 타자의 스윙을 그대로 따라 함
  const b = S.ball, p = batPose(t); S.swing = { t, pow: 1, from: p[2] >= .5 && p[1] != null ? p[1] : p[0] }; S.rec = null; SFX.whoosh();
  if (q.hit) { b.hitAt = t; contact(['P', 'G', 'O', 'F'].includes(q.j) ? q.j : 'O', clamp(+q.d || 0, -400, 400), null, 1, null, { dist: clamp(+q.dist || 60, 20, 170), ang: clamp(+q.ang || 0, -65, 65) }); }
  else { S.swing.miss = true; S.swing.d = +q.d || 0; S.swing.off = !!q.o; }
}
function duStep(t) { // 매 장면: 투구 시계 · 투수 폰에서 스윙 따라 하기
  if (DU.over) return;
  if (DU.st === 'pick') {
    const left = DU_CLOCK - (t - DU.pickT) / 1000;
    if (DU.role === 'pit') { $('dpClock').textContent = Math.max(0, Math.ceil(left)); if (left <= 0) duThrow(true); }
    else if (left < -6) { const m = duMake(pick(Object.keys(DU_KINDS)), [Math.floor(rnd(-1, 2)), Math.floor(rnd(-1, 2))]); m.auto = 1; DU.ses.send('pitch', m); duPitch(m); } // 투수 폰이 조용함 → 타자 폰이 대신 던져 줌
  }
  const q = DU.swq, b = S.ball;
  if (q && DU.role === 'pit' && S.phase === 'flight' && b && t >= b.arrive + q.off) { DU.swq = null; duPlaySw(q, t); }
}
function duPitEnd(t) { // 투수 폰: 공이 지나감 → 타자 폰의 판정을 받아 그대로 보여 줌
  const b = S.ball, r = DU.res;
  if (DU.swq) { const q = DU.swq; DU.swq = null; return duPlaySw(q, t); } // 조금 늦게 도착한 스윙
  if (!r && t < b.arrive + 5000) return; // 판정을 기다림
  if (r && r.r === 'b') callBall(); else if (!r || r.r === 'k') strikeOut(r && r.kind === 'look' ? 'look' : S.swing ? 'miss' : 'look');
  S.phase = 'after'; S.phaseT = t; $('pitchInfo').hidden = true;
}
function duStrike(kind) {
  const h = DU.h, pit = DU.role === 'pit'; h.s++; S.combo = 0; S.fever = false; S.judge.M++; SFX.mitt(); vib(40); shake = 3;
  const so = h.s >= 3; if (so) { h.o++; h.ab++; h.s = 0; h.b = 0; DU.P[1 - duBat()].k++; setTimeout(SFX.out, 120); }
  const why = kind === 'look' ? '스트라이크 존에 들어왔어요' : S.swing?.off ? '동그라미 밖을 눌렀어요' : S.ball?.loc === 'ball' ? '볼에 방망이가 나갔어요' : S.swing && S.swing.d < 0 ? '너무 빨랐어요' : '너무 늦었어요';
  text(so ? 'STRIKE OUT!' : kind === 'look' ? 'STRIKE!' : 'SWING & MISS', W / 2, H * .4, { c1: '#fff', c2: '#ff3b5c', size: so ? 1 : .85, sub: so ? (pit ? '삼진을 잡았어요!' : `삼진 · ${PITCH[S.ball?.k]?.ko || ''}에 당했어요`) : pit ? `${h.s} 스트라이크` : `${why} · ${h.s} 스트라이크` });
  hudOuts(); hud(); duRes('k', kind);
}
function duBall() {
  const h = DU.h, pit = DU.role === 'pit'; h.b++; SFX.mitt();
  if (h.b >= BALLS) { h.b = 0; h.s = 0; h.ab++; S.score += DU_WALK; SFX.tick(true); text('볼넷!', W / 2, H * .4, { c1: '#fff', c2: '#2ee07a', size: .9, sub: pit ? `볼 네 개 · 타자 +${DU_WALK}` : `잘 골라냈어요 · +${DU_WALK}` }); }
  else text('BALL', W / 2, H * .4, { c1: '#fff', c2: '#2ee07a', size: .8, sub: pit ? `${h.b}볼` : `잘 참았어요 · ${h.b}볼` });
  hudOuts(); hud(); duRes('b');
}
function duLanded(hh) { const h = DU.h; if (hh.res === 'foul') { if (h.s < 2) h.s++; } else { h.s = 0; h.b = 0; h.ab++; } hudOuts(); duRes('h'); } // 파울은 2스트라이크 전까지만 스트라이크 · 안타·홈런이면 타석 끝
function duRes(r, kind) { // 타자 폰이 결과와 지금 점수·볼카운트를 보냄 (투수 폰은 이 값으로 맞춤)
  const bi = duBat(), p = DU.P[bi]; p.score = Math.round(S.score); p.hr = S.hr; duBar();
  if (DU.role === 'bat') DU.ses.send('res', { h: DU.half, n: DU.n, r, kind, st: { s: DU.h.s, b: DU.h.b, o: DU.h.o, ab: DU.h.ab, score: p.score, hr: p.hr, k: DU.P[1 - bi].k } });
}
function duAfter() { // 공 하나가 끝남 → 다음 공 또는 공수 교대
  if (DU.role === 'pit') {
    const r = DU.res; if (!r && now() - S.phaseT < 6000) return; // 타자 폰의 결과를 기다림
    if (r && r.st) { const st = r.st, bi = duBat(); DU.h = { s: clamp(st.s | 0, 0, 2), b: clamp(st.b | 0, 0, 3), o: clamp(st.o | 0, 0, DU_AB), ab: clamp(st.ab | 0, 0, DU_AB) }; S.score = clamp(+st.score || 0, 0, 9e6); S.hr = clamp(st.hr | 0, 0, 99); DU.P[bi].score = Math.round(S.score); DU.P[bi].hr = S.hr; DU.P[1 - bi].k = clamp(st.k | 0, 0, 99); hudOuts(); hud(); }
  }
  duBar();
  if (DU.h.ab >= DU_AB || DU.n >= DU_MAXP) return duHalfEnd();
  duReady();
}
function duHalfEnd() {
  const bi = duBat(), p = DU.P[bi]; p.score = Math.round(S.score); p.hr = S.hr; p.done = true; duBar();
  S.phase = 'swap'; S.phaseT = now(); DU.st = 'swap'; hint(''); duPanel(false); bgmDuck(.32);
  if (DU.half === 0) { text('공수 교대!', W / 2, H * .4, { size: 1, c1: '#fff', c2: COL.cy, dur: 2600, rise: 0, sub: `${DU.P[1 - bi].name} 타석 · ${fmt(p.score)}점을 넘어라` }); SFX.fanfare(false); setTimeout(() => DU && duHalfStart(1), 2900); }
  else { S.ended = true; text('GAME SET', W / 2, H * .42, { size: 1.1, c1: '#fff', c2: COL.cy, dur: 1600, rise: 0 }); SFX.fanfare(false); setTimeout(() => DU && duFinish(false), 1700); }
}
function duBar() { // 두 사람 점수판 (누가 타자·투수인지, 아웃·몇 번째 공)
  if (!DU) return; const bi = duBat();
  $('vsBar').innerHTML = DU.P.map((p, i) => `<li class="${p.me ? 'me' : ''}${p.left ? ' left' : ''}${i === bi ? ' bat' : ''}"><i>${i === bi ? '타' : '투'}</i><span>${esc(p.name)}</span><b>${fmt(i === bi && !p.done ? S.score : p.score)}</b><small>${p.left ? '나감' : i === bi ? (p.done ? '공격 끝' : `공격 중 · 타석 ${Math.min(DU.h.ab + 1, DU_AB)}/${DU_AB}`) : p.done ? '공격 끝 · 지금 투수' : '투수 · 다음에 공격'}</small></li>`).join('');
}
function duFinish(left) { // 시상대 (친구가 나가면 거기서 끝)
  if (!DU) return; const first = !DU.over; if (first) DU.endLeft = !!left; const any = !!left; left = DU.endLeft; DU.over = true; S.on = false; S.ended = true; keepAwake(false); bgmStop(); duPanel(false);
  $('hud').hidden = true; ['pitchInfo', 'hint', 'vsBar'].forEach(i => $(i).hidden = true); $('vsAsk').classList.remove('on');
  if (!left && DU.half === 1) { const p = DU.P[duBat()]; p.score = Math.round(S.score); p.hr = S.hr; }
  const me = DU.P[DU.mi], ot = DU.P[1 - DU.mi], draw = me.score === ot.score, win = me.score > ot.score, L = [me, ot].sort((a, b) => b.score - a.score);
  $('vsHead').textContent = left ? 'GAME SET' : draw ? 'DRAW' : win ? 'YOU WIN!' : 'YOU LOSE';
  $('vsMsg').textContent = left ? '친구가 나가서 여기까지예요.' : draw ? '비겼어요! 한 판 더 해 볼까요?' : win ? '이겼어요! 오늘의 에이스예요' : '아쉽게 졌어요. 한 판 더 해 볼까요?';
  $('vsList').innerHTML = L.map((p, i) => `<li class="${p.me ? 'me' : ''}${p.left ? ' left' : ''}"><i>${left || draw ? '-' : i ? 2 : '🥇'}</i><span>${esc(p.name)}</span><b>${fmt(p.score)}</b><small>홈런 ${p.hr} · 잡은 삼진 ${p.k}${p.left ? ' · 나감' : ''}</small></li>`).join('');
  const host = DU.ses.isHost, gone = DU.ses.hostGone || left || any || DU.P.some(p => p.left);
  $('vsAgain').hidden = !!gone; $('vsAgain').disabled = false; $('vsAgain').textContent = host ? '한 판 더' : '대기실로';
  $('vsNote').textContent = gone ? '다시 하려면 방을 새로 만들어요.' : host ? '「한 판 더」를 누르면 대기실로 모여요' : '방장이 「한 판 더」를 누르면 다시 시작해요';
  $('vsRes').classList.add('on'); window.HR_EVT = 'duelresult';
  if (first && !left) { DU.ses.record(win); if (win) { SFX.fanfare(true); SFX.crowd(.8); for (let i = 0; i < 4; i++) setTimeout(() => firework(rnd(.2, .8) * W, rnd(.15, .4) * H, true), i * 300); } }
}

let credit = store.get('credit', 0);
async function start() {
  if (MODE === 'a' && (!tutSeen() || QS.has('tut')) && !AUTO) { // 처음 한 번은 연습부터
    audio(); $('title').classList.remove('on');
    try { if (!history.state || !history.state.hr) history.pushState({ hr: 1 }, ''); } catch {}
    return tutCard(0);
  }
  return realStart();
}
function practice() { audio(); $('title').classList.remove('on'); try { if (!history.state || !history.state.hr) history.pushState({ hr: 1 }, ''); } catch {} tutCard(0); }
async function realStart() {
  S.tut = null; tutCoach(''); $('hud').classList.remove('tut');
  audio(); SFX.coin(); credit = (credit + 1) % 100; store.set('credit', credit); $('credit').textContent = String(credit).padStart(2, '0');
  $('title').classList.remove('on');
  if (MODE === 'b') { if (!opt.song) return $('title').classList.add('on'); await rbLoad(opt.song); }
  if (document.documentElement.requestFullscreen && matchMedia('(pointer:coarse)').matches) document.documentElement.requestFullscreen().catch(() => {});
  try { if (!history.state || !history.state.hr) history.pushState({ hr: 1 }, ''); } catch {}
  keepAwake(true); newGame(); S.phaseT = now(); window.HR_EVT = 'play';
}

// ---------- 시작 ----------
$('credit').textContent = String(credit).padStart(2, '0');
titleInit();
ready.then(() => { resize(); requestAnimationFrame(frame); if (AUTO && QS.has('go')) start(); });
window.HR3 = { S, batPose, PV_WIND, PITCHERS, get V() { return V; }, get cam() { return cam; }, get W() { return W; }, get H() { return H; }, get B() { return B3; }, now: () => S.paused ? S.pauseAt : now(), get cine() { return S.on && S.phase === 'hit' && S.hit && S.hit.cine && !S.hit.landed && HR3.now() >= S.hit.impact ? S.hit.cine.v3 : null; } }; window.D3WAIT = ready; if (MODE !== 'a') window.D3NO = 1;
// 확인용 훅 (캡처)
window.HR = { S, PITCH, PITCHERS, DZ, get V() { return V; }, start, practice, tutDone: () => tutDone(), MODE, end: () => endGame(), at: ms => { FROZEN = ms; }, tap: (t, pos) => swing(t ?? now(), pos), target: t => tapTarget(t), ringR: () => ringR(), TZ, DAY, get VS() { return VS; }, get DU() { return DU; }, duThrow: (k, x, y) => { if (!DU) return; if (k) { DU.sel.k = k; DU.sel.cell = [x | 0, y | 0]; } duThrow(k ? undefined : true); }, freeze: on => { FROZEN = on ? performance.now() : null; if (on) { flash = 0; shake = 0; } } };
})();
