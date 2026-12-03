// [D11-01] 베이스 대시 — 시작·화면 전환·조작·저장
import { Game, K } from './game.js';
import { Renderer, fitProps, fmt } from './render.js';
import { Sound } from './audio.js';

const QS = new URLSearchParams(location.search);
const BUILD = window.DASH_BUILD || 'dev';
const $ = id => document.getElementById(id);

// 조작 방식: a = 원터치(점프만) · b = 2버튼(점프+슬라이딩) · c = 가로 화면 + 쓸어 넘기기
const DEFAULT_VARIANT = 'a';
const V = ['a', 'b', 'c'].includes(QS.get('v')) ? QS.get('v') : DEFAULT_VARIANT;
const TOUCH = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;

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
  $('keys').innerHTML = (V === 'a' ? [['SPACE', '점프 (공중에서 한 번 더)']] : V === 'c' ? [['↑', '점프'], ['↓', '슬라이딩'], ['ESC', '멈춤']] : [['SPACE', '점프'], ['↓', '슬라이딩'], ['ESC', '멈춤']]).map(k => `<span><kbd>${k[0]}</kbd>${k[1]}</span>`).join('');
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
  if (QS.has('debug')) window.__dash = { get game() { return game; }, get demo() { return demo; }, R, snd, start, layout, cfg, K, showResult, set ui(v) { ui = v; }, get ui() { return ui; } };
}

function hintText() {
  if (V === 'a') return TOUCH ? '화면을 터치하면 점프! 공중에서 한 번 더!' : '스페이스 = 점프 · 공중에서 한 번 더!';
  if (V === 'c') return TOUCH ? '위로 쓸면 점프 · 아래로 쓸면 슬라이딩' : '↑ 점프 · ↓ 슬라이딩';
  return TOUCH ? '점프 버튼 · 슬라이딩 버튼' : '스페이스 = 점프 · ↓ = 슬라이딩';
}
function buildHow() {
  const J = V === 'a' ? (TOUCH ? '화면 아무 곳이나 터치' : '스페이스 또는 마우스 누르기') : V === 'c' ? (TOUCH ? '화면을 위로 쓸기 (톡 눌러도 점프)' : '↑ 또는 스페이스') : (TOUCH ? '빨간 점프 버튼 (화면을 눌러도 점프)' : '스페이스 또는 ↑');
  const S = V === 'c' ? (TOUCH ? '화면을 아래로 쓸기' : '↓') : (TOUCH ? '파란 슬라이딩 버튼' : '↓');
  const rows = [
    ['점프', `${J}. 공중에서 한 번 더 누르면 2단 점프!`],
    V !== 'a' ? ['슬라이딩', `${S}. 머리 높이로 날아오는 공은 슬라이딩으로 피해요.`] : ['날아오는 공', '머리 높이로 오는 공은 점프로 넘어요.'],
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
  $('stage').classList.remove('playing');
  demo = new Game({ canSlide: V !== 'a' }); demo.state = 'play'; demo.speed = 380; demo.demo = demo.god = true;
  R.showHud = false; R.banner = null;
  $('tBest').textContent = fmt(store.get('best', 0));
  layout();
  soundLabel();
  if (snd.ctx) { snd.stopMusic(); }
}
function start() {
  snd.unlock(); snd.setOn(snd.on);
  game = new Game({ canSlide: V !== 'a' });
  ui = 'play'; show(null); overShown = false; readyBeeps = 0; slowT = 0;
  layout();
  $('stage').classList.add('playing');
  R.showHud = true; R.parts.length = 0; R.pops.length = 0; R.best = store.get('best', 0);
  R.say('READY', { dur: 1.9, colB: '#9ff3ff', glow: '#36e6ff', sub: `${game.inning}회 · ${cfg.team.mascot} 출발 준비` });
  snd.stopMusic(); snd.setTempo(cfg.music.bpm || 152); snd.fever = false;
  store.set('plays', store.get('plays', 0) + 1);
  // 손가락 화면: 전체 화면으로. C안은 가로로 고정해 보고, 안 되는 기기(아이폰 등)는 화면을 눕혀 그림
  if (TOUCH) { try { const el = document.documentElement, fs = el.requestFullscreen || el.webkitRequestFullscreen; if (fs) { const p = fs.call(el); if (p && p.then) p.then(() => { if (V === 'c' && screen.orientation && screen.orientation.lock) return screen.orientation.lock('landscape'); }).catch(() => {}); } } catch (e) {} }
}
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
      case 'base': snd.play(e.perfect ? 'perfect' : 'base'); if (e.perfect) slow(0.2, 0.5); break;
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
  tap('btnStart', start); tap('btnRetry', start); tap('btnHow', () => { ui = 'howto'; show('howto'); }); tap('btnHowOk', () => { ui = 'title'; show('title'); });
  tap('btnSound', toggleSound); tap('btnSound2', toggleSound); tap('btnPause', pause); tap('btnResume', resume); tap('btnQuit', toTitle); tap('btnTitle', toTitle);
  for (const id of ['btnPause', 'btnStart', 'btnRetry']) $(id).addEventListener('pointerdown', e => e.stopPropagation());

  // 키보드
  addEventListener('keydown', e => {
    if (e.repeat) { if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); return; }
    const jump = ['Space', 'ArrowUp', 'KeyW', 'KeyX'].includes(e.code), slide = ['ArrowDown', 'KeyS', 'KeyZ'].includes(e.code);
    if (jump || slide) e.preventDefault();
    if (ui === 'title' && (jump || e.code === 'Enter')) return start();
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
    else { pts.set(e.pointerId, { jump: true }); game.pressJump(); }
  });
  view.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p || V !== 'c' || p.fired || ui !== 'play') return;
    // 눕힌 화면에서는 손가락 방향도 돌려서 읽는다
    const dy = rot ? -(e.clientX - p.x) : (e.clientY - p.y);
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
