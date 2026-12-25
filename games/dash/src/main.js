// [D11-01] 베이스 대시 — 시작·화면 전환·조작·저장
import { Game, K } from './game.js';
import { Renderer, fitProps, fmt } from './render.js';
import { Sound } from './audio.js';

const QS = new URLSearchParams(location.search);
const BUILD = window.DASH_BUILD || 'dev';
const $ = id => document.getElementById(id);

// 조작 방식: a = 원터치(톡 점프 · [D36-02] 아래로 쓸면 슬라이딩) · b = 2버튼(점프+슬라이딩) · c = 가로 화면 + 쓸어 넘기기
const DEFAULT_VARIANT = 'a';
const V = ['a', 'b', 'c'].includes(QS.get('v')) ? QS.get('v') : DEFAULT_VARIANT;
const TOUCH = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;

let tut = null;   // [D11-02] 튜토리얼 진행 상태 (null = 보통 게임)
let cfg, R, snd, game, demo, ui = 'load', last = 0, slowT = 0, slowV = 1, overShown = false, readyBeeps = 0, rot = false;
const store = {
  get(k, d) { try { const v = localStorage.getItem(cfg.storagePrefix + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(cfg.storagePrefix + k, JSON.stringify(v)); } catch (e) {} },
};

function loadImg(src) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('그림을 못 불러옴: ' + src)); i.src = src; }); }

async function boot() {
  const cfgUrl = new URL('config.js?v=' + BUILD, location.href).href;   // 설정 파일은 묶음에 넣지 않고 따로 읽음 (팀마다 바꿔 끼우기)
  cfg = (await import(/* @vite-ignore */ cfgUrl)).default;
  const bar = $('loadBar'); let done = 0;
  const step = p => p.then(v => { bar.style.width = (++done / 7 * 100) + '%'; return v; });
  const a = cfg.assets, q = '?v=' + BUILD;
  const [atlas, mascot, props, stands, wall, ground] = await Promise.all([
    step(fetch(a.atlas + q).then(r => r.json())), step(loadImg(a.mascot + q)), step(loadImg(a.props + q)),
    step(loadImg(a.stands + q)), step(loadImg(a.wall + q)), step(loadImg(a.ground + q)),
    step(Promise.race([document.fonts ? Promise.all([document.fonts.load('20px DashNum'), document.fonts.load('20px DashKo', '가')]) : 0, new Promise(r => setTimeout(r, 2500))])),
  ]);
  fitProps(atlas);
  R = new Renderer($('cv'), { atlas, mascot, props, stands, wall, ground }, cfg);
  snd = new Sound(cfg);
  snd.on = store.get('sound', true);
  R.best = store.get('best', 0);

  // 글자 채우기 (설정 파일에서)
  document.title = `${cfg.title.ko} · ${cfg.title.en}`;
  $('tEn').textContent = cfg.title.en; $('tKo').textContent = cfg.title.ko; $('tTag').textContent = cfg.title.tagline;
  $('tCredit').textContent = `CREDIT ∞ · 1P · ${cfg.team.name}`;
  $('deckTeam').textContent = cfg.team.name;
  $('btnExit').href = $('btnExit2').href = cfg.links.exit;
  $('tBlink').textContent = TOUCH ? 'TOUCH START' : 'PRESS SPACE';
  const stage = $('stage');
  stage.classList.add('v-' + V); if (TOUCH) stage.classList.add('touch');
  R.hint = TOUCH ? hintText() : '';
  R.diveHint = TOUCH ? '지금 터치!' : '지금 눌러!';
  $('keys').innerHTML = (V === 'a' ? [['SPACE', '점프 (공중에서 한 번 더)'], ['↓', '슬라이딩']] : V === 'c' ? [['↑', '점프'], ['↓', '슬라이딩'], ['ESC', '멈춤']] : [['SPACE', '점프'], ['↓', '슬라이딩'], ['ESC', '멈춤']]).map(k => `<span><kbd>${k[0]}</kbd>${k[1]}</span>`).join('');
  buildHow();
  bind();
  layout();
  addEventListener('resize', layout);
  addEventListener('orientationchange', () => setTimeout(layout, 200));
  document.addEventListener('visibilitychange', () => { if (document.hidden && ui === 'play') pause(); });
  toTitle();
  $('loading').remove();
  last = performance.now();
  requestAnimationFrame(frame);
  window.__dashV = { R, V, get g() { return ui === 'title' || ui === 'howto' ? demo : game; }, get ui() { return ui; }, set ui(v) { ui = v; }, get game() { return game; }, start, frame };   // [D53-04] 3D 화면(view3d.js)이 읽는 곳
  window.dash3 && window.dash3();
  if (QS.has('debug')) window.__dash = { get game() { return game; }, get demo() { return demo; }, R, snd, start, layout, cfg, K, showResult, set ui(v) { ui = v; }, get ui() { return ui; } };
}

const SWIPE_PX = () => Math.max(18, Math.min(34, innerHeight * 0.028));   // [D36-02] 이만큼 아래로 움직이면 쓸기
function hintText() {
  if (V === 'a') return TOUCH ? '톡 = 점프 (공중에서 한 번 더) · 아래로 쓸면 슬라이딩' : '스페이스 = 점프 · ↓ = 슬라이딩';
  if (V === 'c') return TOUCH ? '위로 쓸면 점프 · 아래로 쓸면 슬라이딩' : '↑ 점프 · ↓ 슬라이딩';
  return TOUCH ? '점프 버튼 · 슬라이딩 버튼' : '스페이스 = 점프 · ↓ = 슬라이딩';
}
function buildHow() {
  const J = V === 'a' ? (TOUCH ? '화면 아무 곳이나 터치' : '스페이스 또는 마우스 누르기') : V === 'c' ? (TOUCH ? '화면을 위로 쓸기 (톡 눌러도 점프)' : '↑ 또는 스페이스') : (TOUCH ? '빨간 점프 버튼 (화면을 눌러도 점프)' : '스페이스 또는 ↑');
  const S = V === 'c' || V === 'a' ? (TOUCH ? '화면을 아래로 쓱 쓸기' : '↓') : (TOUCH ? '파란 슬라이딩 버튼' : '↓');
  const rows = [
    ['점프', `${J}. 공중에서 한 번 더 누르면 2단 점프!`],
    ['슬라이딩', `${S}. 머리 높이로 날아오는 공은 슬라이딩으로 피해요.${V === 'a' ? ' 점프로 넘어도 돼요. 위아래 두 줄로 오면 슬라이딩만!' : ''}`],
    ['베이스', '베이스 바로 앞 「지금 터치!」 때 누르면 몸을 던져서 PERFECT!'],
    ['아웃', '장애물에 부딪히면 1아웃. 3아웃이면 게임 끝!'],
    ['득점', '1루·2루·3루를 돌아 홈에 들어오면 1득점. 점점 빨라져요.'],
    ['피버', '야구공을 모으면 FEVER! 점수가 2배가 돼요.'],
  ];
  $('howList').innerHTML = rows.map(r => `<li><b>${r[0]}</b><span>${r[1]}</span></li>`).join('');
}

// ---------- 화면 크기 맞추기 ----------
function layout() {
  const stage = $('stage'), vw = innerWidth, vh = innerHeight;
  let W = vw, H = vh;
  rot = V === 'c' && TOUCH && vh > vw * 1.1;      // C안: 세로로 들고 있으면 화면을 눕혀서 보여 줌
  if (rot) { W = vh; H = vw; }
  stage.classList.toggle('rot', rot);
  stage.style.width = W + 'px'; stage.style.height = H + 'px';
  stage.style.setProperty('--W', W + 'px'); stage.style.setProperty('--H', H + 'px');
  const portrait = H > W * 1.05;
  stage.classList.toggle('portrait', portrait); stage.classList.toggle('landscape', !portrait);
  stage.classList.toggle('short', H < 480);
  const uiS = Math.max(1, Math.min(1.6, W / 400, H / 720));
  stage.style.setProperty('--ui', uiS);
  const view = $('view'), cw = view.clientWidth, ch = view.clientHeight;
  let dpr = Math.min(devicePixelRatio || 1, 2);
  const maxPx = 2.4e6; if (cw * ch * dpr * dpr > maxPx) dpr = Math.sqrt(maxPx / (cw * ch));
  const cs = getComputedStyle(document.documentElement);
  const inset = n => rot ? 0 : (parseFloat(cs.getPropertyValue(n)) || 0);
  const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);visibility:hidden';
  document.body.appendChild(probe); const ps = getComputedStyle(probe);
  const sa = rot ? { t: 0, r: 0, b: 0, l: 0 } : { t: parseFloat(ps.paddingTop) || 0, r: parseFloat(ps.paddingRight) || 0, b: parseFloat(ps.paddingBottom) || 0, l: parseFloat(ps.paddingLeft) || 0 };
  probe.remove();
  const deck = V === 'b' && portrait;
  R.resize(cw, ch, dpr, {
    groundFrac: portrait ? (ui === 'title' ? 0.58 : deck ? 0.8 : V === 'a' ? 0.78 : 0.74) : (ui === 'title' ? 0.64 : ch < 480 ? 0.8 : 0.78),   // 첫 화면(세로)은 달리는 모습이 버튼 위로 보이게
    runnerFrac: portrait ? 0.2 : 0.2,
    safeTop: sa.t, safeLeft: sa.l, safeRight: sa.r, safeBottom: deck ? 0 : sa.b, hudRightGap: 50 * uiS,
  });
}

// ---------- 화면 전환 ----------
function show(id) { for (const s of ['title', 'pause', 'result', 'howto']) $(s).classList.toggle('on', s === id); }
function toTitle() {
  ui = 'title'; show('title');
  tut = null; tutUI(null); R.hint = TOUCH ? hintText() : '';
  $('stage').classList.remove('playing', 'tutoring');
  demo = new Game({ canSlide: true }); demo.state = 'play'; demo.speed = 380; demo.demo = demo.god = true;
  R.showHud = false; R.banner = null;
  $('tBest').textContent = fmt(store.get('best', 0));
  layout();
  soundLabel();
  if (snd.ctx) { snd.stopMusic(); }
}
function start(e, force) {
  snd.unlock(); snd.setOn(snd.on);
  if (!force && !store.get('tut', 0)) return startTut();
  tut = null; tutUI(null);
  game = new Game({ canSlide: true });
  ui = 'play'; show(null); overShown = false; readyBeeps = 0; slowT = 0;
  layout();
  $('stage').classList.add('playing'); $('stage').classList.remove('tutoring'); R.hint = TOUCH ? hintText() : '';
  R.showHud = true; R.parts.length = 0; R.pops.length = 0; R.best = store.get('best', 0);
  R.say('READY', { dur: 1.9, colB: '#9ff3ff', glow: '#36e6ff', sub: `${game.inning}회 · ${cfg.team.mascot} 출발 준비` });
  snd.stopMusic(); snd.setTempo(cfg.music.bpm || 152); snd.fever = false;
  store.set('plays', store.get('plays', 0) + 1);
  // 손가락 화면: 전체 화면으로. C안은 가로로 고정해 보고, 안 되는 기기(아이폰 등)는 화면을 눕혀 그림
  if (TOUCH) { try { const el = document.documentElement, fs = el.requestFullscreen || el.webkitRequestFullscreen; if (fs) { const p = fs.call(el); if (p && p.then) p.then(() => { if (V === 'c' && screen.orientation && screen.orientation.lock) return screen.orientation.lock('landscape'); }).catch(() => {}); } } catch (e) {} }
}
// ---------- [D11-02] 튜토리얼: 멈춘 화면에서 직접 따라 하기 ----------
const TAPW = () => TOUCH ? '화면을 톡!' : '스페이스!';
const SLIDEW = () => V === 'b' ? (TOUCH ? '파란 버튼!' : '↓ 키!') : (TOUCH ? '아래로 쓱 쓸기!' : '↓ 키!');
function startTut() {
  snd.unlock(); snd.setOn(snd.on);
  game = new Game({ canSlide: true, tutorial: true });
  game.god = true; game.state = 'play';
  tut = { step: 0, frozen: false, t: 0, hold: 0, done: 0, msgT: 0 };
  ui = 'play'; show(null); overShown = false; slowT = 0;
  $('stage').classList.add('playing', 'tutoring');
  R.showHud = false; R.hint = ''; R.parts.length = 0; R.pops.length = 0; R.banner = null;
  snd.stopMusic(); snd.setTempo((cfg.music.bpm || 152) - 20); snd.startMusic(); snd.duck(0.35);
  tutUI(`${cfg.team.mascot}가 1루까지 달려요. 장애물이 오면 멈춰서 알려 줄게요!`, false, 2.6);
}
function tutUI(text, frozen, dur) {
  const box = $('tut');
  if (!text) { box.classList.remove('on', 'frozen'); return; }
  box.classList.add('on'); box.classList.toggle('frozen', !!frozen);
  box.classList.toggle('swipe', !!frozen && !!tut && tut.next === 8 && V !== 'b' && TOUCH);   // [D36-02] 아래로 쓸기 손가락 그림
  $('tutMsg').innerHTML = text;
  if (tut) tut.msgT = dur || 0;
  const n = tut ? [1, 1, 2, 2, 4, 4, 5, 3, 3][Math.min(8, tut.step)] : 1;   // [D36-02] 7·8 = 날아오는 공 슬라이딩 (3번째)
  $('tutStep').textContent = `연습 ${n} / 5`;
}
// 다음 장애물·베이스를 보고 멈출 때를 고른다
function tutTick(g, dt) {
  if (tut.hold > 0) { tut.hold -= dt; g.holdJump = true; if (tut.hold <= 0) g.releaseJump(); }
  if (tut.msgT > 0) { tut.msgT -= dt; if (tut.msgT <= 0 && !tut.frozen && tut.step < 5) tutUI(null); }
  if (tut.frozen) return;
  const obs = n => g.ents.find(e => e.type === 'obs' && e.name === n);
  const freeze = (msg, next) => { tut.frozen = true; tut.next = next; g.bufT = 0; tutUI(msg, true); snd.play('count'); };
  if (tut.step === 0) {
    const o = obs('glove'); if (!o) return;
    const d = o.x - g.px;
    if (o.x + o.hw < g.px - 30) { tut.step = 2; return; }         // 먼저 뛰어서 넘었으면 다음으로
    if (g.onGround && d < g.speed * 0.36 + o.hw) freeze(`<b>${TAPW()}</b> 점프해서 넘어요`, 1);
  } else if (tut.step === 1) {
    const o = obs('glove'); if (o && o.x + o.hw < g.px - 30) { tut.step = 2; tutUI('좋아요! 공은 지나가면 저절로 모여요', false, 1.8); }
  } else if (tut.step === 2) {
    const o = obs('batrack'); if (!o) return;
    const d = o.x - g.px;
    if (o.x + o.hw < g.px - 30) { tut.step = 7; return; }
    if (g.onGround && d < g.speed * 0.36 + o.hw) freeze(`높은 장애물! 먼저 <b>${TAPW()}</b>`, 3);
  } else if (tut.step === 3) {
    const o = obs('batrack');
    if (!o || o.x + o.hw < g.px - 30) { tut.step = 7; tutUI('2단 점프 성공!', false, 1.6); return; }
    if (!g.onGround && g.jumps === 1 && g.vy < 250) freeze(`공중에서 <b>한 번 더 ${TAPW()}</b><br><small>2단 점프</small>`, 31);
  } else if (tut.step === 7) {   // [D36-02] 날아오는 공: 아래로 쓸어 슬라이딩
    const l = g.ents.find(e => e.type === 'liner' && !e.gone); if (!l) { tut.step = 4; return; }
    if (l.live && l.x < g.px - 40) { tut.step = 4; return; }
    if (l.live && g.onGround && !g.sliding && (l.x - g.px) / (g.speed - l.vx) < 0.42) freeze(`공이 날아와요! <b>${SLIDEW()}</b><br><small>슬라이딩으로 피해요</small>`, 8);
  } else if (tut.step === 8) {
    const l = g.ents.find(e => e.type === 'liner');
    if (!l || l.gone || l.x < g.px - 40) { tut.step = 4; tutUI(g.sliding ? '나이스 슬라이딩!' : '좋아요! 점프로 넘어도 돼요', false, 1.4); }
  } else if (tut.step === 4) {
    const b = g.baseEnt; if (!b || b.done) return;
    const d = b.x - g.px;
    if (d < 230 && d > 70 && g.y < 90 && g.diveT === 0) freeze(`베이스 바로 앞! <b>${TAPW()}</b><br><small>몸을 던지면 PERFECT</small>`, 5);
  } else if (tut.step === 6) {
    tut.t += dt;
    if (tut.t > 2.8 && tut.done === 0) { tut.done = 1; tutUI(`장애물에 <b>3번</b> 부딪히면 쓰리 아웃!<br><small>1루·2루·3루를 돌아 홈에 오면 1득점</small>`, false, 3); }
    if (tut.t > 5.9 && tut.done === 1) { tut.done = 2; tutUI(null); R.say('준비 완료!', { dur: 1.3, colB: '#ffd23f', glow: '#ff2e88', sub: '이제 진짜 경기!' }); snd.play('perfect'); store.set('tut', 1); }
    if (tut.t > 7.3 && tut.done === 2) { tut.done = 3; start(null, true); }
  }
}
// 멈춘 동안 누르면 다시 달린다
function tutInput() {
  if (!tut || !tut.frozen) return;
  tut.frozen = false; tut.hold = 0.22;
  const nx = tut.next;
  if (nx === 31) tut.step = 7; else tut.step = nx;
  if (nx === 1) tutUI('좋아요!', false, 0.9); else if (nx === 3) tutUI(null); else tutUI(null);
  last = performance.now();
}
function tutBase(e) {
  if (!tut || tut.step >= 6) return;
  tut.step = 6; tut.t = 0; tut.done = 0;
  tutUI(`${e.perfect ? 'PERFECT! ' : ''}공을 많이 모으면 <b>FEVER</b>, 점수 2배!`, false, 3);
}
function skipTut() { store.set('tut', 1); start(null, true); }

function pause() { if (ui !== 'play' || game.state === 'over') return; ui = 'pause'; show('pause'); snd.duck(0.12); soundLabel(); }
function resume() { ui = 'play'; show(null); snd.duck(0.5); last = performance.now(); }
function soundLabel() { for (const id of ['btnSound', 'btnSound2']) $(id).textContent = snd.on ? '소리 켬' : '소리 끔'; }
function toggleSound() { snd.unlock(); snd.setOn(!snd.on); store.set('sound', snd.on); soundLabel(); snd.play('click'); }

function showResult() {
  ui = 'result'; show('result');
  $('stage').classList.remove('playing');
  snd.stopMusic();
  const g = game, score = Math.floor(g.score);
  const best = store.get('best', 0), isNew = score > best;
  if (isNew) store.set('best', score);
  const rank = cfg.ranks.find(r => score >= r[1])[0];
  $('rRank').textContent = rank; $('rRank').parentNode.className = 'rk ' + rank.toLowerCase();
  $('rNew').classList.toggle('on', isNew);
  $('rRuns').textContent = g.runs; $('rBases').textContent = g.bases; $('rPerf').textContent = g.perfects; $('rBalls').textContent = g.balls; $('rCombo').textContent = g.maxCombo;
  const el = $('rScore'), t0 = performance.now();
  const tick = () => { const p = Math.min(1, (performance.now() - t0) / 900); el.textContent = fmt(score * (1 - Math.pow(1 - p, 3))); if (p < 1 && ui === 'result') requestAnimationFrame(tick); };
  tick();
  snd.play('rank');
  if (rank === 'S' || rank === 'A' || isNew) R.confetti(70);
  if (window.DYRank && !tut) window.DYRank.submit({ score });   // [D16-01] 팀 순위 (../rank.js)
}

// ---------- 게임에서 생긴 일 → 소리·연출 ----------
function onEvents(g, real) {
  for (const e of g.events) {
    if (!real) { if (['jump', 'jump2', 'land', 'step', 'slide', 'ball', 'dive'].includes(e.type)) R.onEvent(e, g); continue; }
    R.onEvent(e, g);
    switch (e.type) {
      case 'jump': case 'jump2': case 'land': case 'slide': case 'dive': case 'smash': case 'near': case 'liner': case 'power': snd.play(e.type, e); break;
      case 'ball': snd.play(e.gold ? 'gold' : 'ball', e); break;
      case 'go': snd.play('go'); snd.startMusic(); R.say('PLAY BALL!', { dur: 1.0, colB: '#ffd23f', glow: '#ff2e88' }); break;
      case 'out': snd.play('out'); slow(0.3, 0.25); if (navigator.vibrate) navigator.vibrate(60); break;
      case 'base': snd.play(e.perfect ? 'perfect' : 'base'); if (e.perfect) slow(0.2, 0.5); if (tut) tutBase(e); break;
      case 'home': snd.play('home'); slow(0.4, 0.4); snd.setTempo(Math.min(184, (cfg.music.bpm || 152) + (g.inning) * 4)); break;
      case 'fever': snd.play('fever'); snd.fever = true; break;
      case 'feverEnd': snd.fever = false; break;
      case 'over': snd.play('over'); snd.duck(0.15); slow(0.6, 0.3); break;
    }
  }
  g.events.length = 0;
}
function slow(sec, v) { slowT = sec; slowV = v; }

// 타이틀 뒤에서 혼자 뛰는 시범 플레이
function demoAI(g) {
  if (g.diveT > 0) return;
  let next = null;
  for (const e of g.ents) { if (e.gone || e.x < g.px - 20) continue; if (e.type === 'obs' || e.type === 'liner') { next = e; break; } if (e.x - g.px > 900) break; }
  const b = g.baseEnt;
  if (b && !b.done && b.x - g.px < 200 && b.x - g.px > 60) { g.pressJump(); g.releaseJump(); return; }
  if (!next) return;
  const d = next.x - g.px;
  if (next.type === 'liner') { const tt = d / (g.speed - next.vx); if (next.live && g.onGround && !g.sliding) { if (g.canSlide) { if (tt < 0.26) g.pressSlide(true); } else if (tt < 0.36) g.pressJump(); } return; }
  const lead = g.speed * 0.36 + next.hw;
  if (g.onGround && d < lead && d > 0) { g.pressJump(); }
  else if (!g.onGround && next.h > 150 && g.jumps === 1 && g.vy < 250 && d < next.hw + 160) { g.pressJump(); }
}

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.034, (now - last) / 1000); last = now;
  if (dt <= 0) return;
  if (ui === 'title' || ui === 'howto') {
    demoAI(demo); demo.update(dt); onEvents(demo, false);
    R.draw(demo, dt, 'demo');
  } else if (ui === 'play') {
    let gdt = dt;
    if (slowT > 0) { slowT -= dt; gdt *= slowV; }
    const g = game;
    if (tut) { tutTick(g, dt); if (tut && tut.frozen) { if (g.bufT > 0 || g.diveT > 0 || (tut.next === 8 && g.sliding)) tutInput(); else { R.draw(g, dt * 0.15, 'play'); return; } } }
    if (g.state === 'ready') { const n = g.readyT < 0.3 ? 0 : g.readyT < 1.0 ? 1 : g.readyT < 1.7 ? 2 : 3; if (n > readyBeeps) { readyBeeps = n; snd.play('count'); } }
    g.update(gdt); onEvents(g, true);
    R.draw(g, gdt, 'play');
    if (g.state === 'over' && g.overT > 1.5 && !overShown) { overShown = true; showResult(); }
  } else if (ui === 'pause') {
    R.draw(game, 0, 'play');
  } else if (ui === 'result') {
    game.update(dt); game.events.length = 0;
    R.draw(game, dt, 'result');
  }
}

// ---------- 조작 ----------
function bind() {
  const stage = $('stage'), view = $('view');
  const tap = (id, fn) => $(id).addEventListener('click', e => { e.stopPropagation(); snd.unlock(); snd.play('click'); fn(e); });
  tap('btnStart', () => start()); tap('btnRetry', () => start());
  tap('btnTut', startTut); tap('btnHowTut', startTut); tap('btnTutSkip', skipTut);
  $('btnTutSkip').addEventListener('pointerdown', e => e.stopPropagation()); tap('btnHow', () => { ui = 'howto'; show('howto'); }); tap('btnHowOk', () => { ui = 'title'; show('title'); });
  tap('btnSound', toggleSound); tap('btnSound2', toggleSound); tap('btnPause', pause); tap('btnResume', resume); tap('btnQuit', toTitle); tap('btnTitle', toTitle);
  if (window.DYRank) { window.DYRank.setup({ game: 'dash', unit: '점' }); tap('btnRank', () => window.DYRank.open()); tap('btnRank2', () => window.DYRank.open()); } else { $('btnRank').hidden = true; $('btnRank2').hidden = true; }   // [D16-01]
  for (const id of ['btnPause', 'btnStart', 'btnRetry']) $(id).addEventListener('pointerdown', e => e.stopPropagation());

  // 키보드
  addEventListener('keydown', e => {
    if (e.repeat) { if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); return; }
    const jump = ['Space', 'ArrowUp', 'KeyW', 'KeyX'].includes(e.code), slide = ['ArrowDown', 'KeyS', 'KeyZ'].includes(e.code);
    if (jump || slide) e.preventDefault();
    if (ui === 'title' && (jump || e.code === 'Enter')) return start();
    if (tut && e.code === 'Escape' && ui === 'play') return skipTut();
    if (ui === 'result' && e.code === 'Enter') return start();
    if (ui === 'howto' && (e.code === 'Enter' || e.code === 'Escape')) { ui = 'title'; show('title'); return; }
    if (e.code === 'Escape' || e.code === 'KeyP') { if (ui === 'play') pause(); else if (ui === 'pause') resume(); return; }
    if (ui !== 'play') return;
    if (jump) game.pressJump(); else if (slide) game.pressSlide(false);
  });
  addEventListener('keyup', e => {
    if (ui !== 'play') return;
    if (['Space', 'ArrowUp', 'KeyW', 'KeyX'].includes(e.code)) game.releaseJump();
    if (['ArrowDown', 'KeyS', 'KeyZ'].includes(e.code)) game.releaseSlide();
  });

  // 화면 터치
  const pts = new Map();
  view.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    e.preventDefault(); snd.unlock();
    if (ui !== 'play') return;
    try { view.setPointerCapture(e.pointerId); } catch (err) {}
    if (V === 'c') pts.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), fired: false });
    else { pts.set(e.pointerId, { jump: true, x: e.clientX, y: e.clientY, t: performance.now(), fired: false }); game.pressJump(); }
  });
  view.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p || p.fired || ui !== 'play' || V === 'b') return;
    // 눕힌 화면에서는 손가락 방향도 돌려서 읽는다
    const dy = rot ? -(e.clientX - p.x) : (e.clientY - p.y);
    if (V === 'a') { if (dy > SWIPE_PX() && performance.now() - p.t < 450) { p.fired = true; p.jump = false; game.swipeSlide(); } return; }   // [D36-02] 톡 = 점프, 아래로 쓱 = 슬라이딩
    if (dy < -22) { p.fired = true; game.pressJump(); }
    else if (dy > 22) { p.fired = true; game.pressSlide(true); }
  });
  const up = e => {
    const p = pts.get(e.pointerId); if (!p) return; pts.delete(e.pointerId);
    if (ui !== 'play') return;
    if (V === 'c') { if (!p.fired && performance.now() - p.t < 400) game.pressJump(); }
    else if (p.jump) game.releaseJump();
  };
  view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);

  // 버튼 (조작판·가로 화면 버튼)
  const hold = (id, down, upf) => {
    const el = $(id);
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); snd.unlock(); el.classList.add('on'); try { el.setPointerCapture(e.pointerId); } catch (err) {} if (ui === 'play') down(); });
    const u = e => { el.classList.remove('on'); if (ui === 'play') upf(); };
    el.addEventListener('pointerup', u); el.addEventListener('pointercancel', u);
  };
  for (const id of ['deckJump', 'padJump']) hold(id, () => game.pressJump(), () => game.releaseJump());
  for (const id of ['deckSlide', 'padSlide']) hold(id, () => game.pressSlide(false), () => game.releaseSlide());

  // 길게 눌러 뜨는 메뉴·확대·당겨서 새로고침 막기
  for (const ev of ['contextmenu', 'gesturestart', 'dblclick', 'selectstart']) stage.addEventListener(ev, e => e.preventDefault());
  document.addEventListener('touchmove', e => { if (!e.target.closest('.panel')) e.preventDefault(); }, { passive: false });
  // 뒤로 가기: 게임 중에는 멈춤 화면으로
  history.pushState({ dash: 1 }, '');
  addEventListener('popstate', () => {
    if (ui === 'play') { pause(); history.pushState({ dash: 1 }, ''); }
    else if (ui === 'pause' || ui === 'result' || ui === 'howto') { toTitle(); history.pushState({ dash: 1 }, ''); }
    else location.href = cfg.links.exit;
  });
}

boot().catch(err => { console.error(err); const l = $('loading'); if (l) l.firstElementChild.textContent = '불러오지 못했어요. 새로고침해 주세요.'; });
